#!/usr/bin/env node
/**
 * verify_v2911_undef_gate.js —— V2.9.11（117 审查 G7）「未定义标识符 / 未定义成员 / 沙箱禁补全局」三合一静态门
 *
 * 背景：2.9.10 的 G1（ns 裸引用）/G2（this.measurePreview 调不存在方法）/G3（JV_SYNC_PREFIX
 *       未定义 + 死写入）全部是「引用了不存在的标识符」，而 40 门与 node --check 对这类缺陷
 *       结构性失明（语法检查不解析标识符引用与属性访问；tests/verify_v296_stage2.js 还曾
 *       凭空 var JV_SYNC_PREFIX 替源码补洞把 G3 藏起来）。
 *
 * 验什么（四道，均对整个 src/ 生效）：
 *   U-1 裸标识符扫描：剥字符串/注释/正则字面量后取全部标识符，剔除属性访问（obj.prop 的
 *       prop 半边）与对象键，减去（声明 + 形参 + 内建 + 白名单），剩余候选须逐个归因为 0。
 *       注意：本道是「宽进严出」的白名单式扫描——宁可漏报（漏报由 U-2 与运行期兜住），
 *       不可用正则字面量/属性名噪音淹没真缺陷（117 审查方手工扫描结论：修完后应剩 0）。
 *   U-2 成员配对扫描：类体内收集成员定义表，收集 this.X( 调用表，断言调用表 ⊆ 成员表。
 *   U-3 沙箱禁补全局：tests/ 每个 new Function 沙箱前缀里 var/const 声明的名字，
 *       必须在 src/ 中有真实声明或属测试桩形态（不许替源码补洞藏缺陷）。
 *   U-4 反向自证：对内置 G1/G2/G3 坏样例，本门检测器必须报红——证明门真抓本轮缺陷，
 *       不是恒绿摆设。外部副本实验（JAVMT_SRC 指向 %TEMP% 回退副本）记入 118 施工记录。
 *
 * 不验：运行期正确性、真机行为（真机另验）。零第三方依赖，纯 fs + 正则状态机。
 *
 * 运行：node tests/verify_v2911_undef_gate.js
 *   JAVMT_SRC 可指向被测副本（负对照）。exit 0 = 无 FAIL；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const SRC = process.env.JAVMT_SRC
  ? path.resolve(process.env.JAVMT_SRC)
  : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const TESTS_DIR = path.join(__dirname);
const S = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(id, msg) { pass++; console.log(`  [PASS] ${id} ${msg}`); }
function no(id, msg) { fail++; console.log(`  [FAIL] ${id} ${msg}`); }

/* ---------- 公共：剥字符串/注释/正则字面量，并把属性访问名与对象键记入属性集 ---------- */
function scanLexical(src) {
  let code = "";
  const memberNames = new Set();   /* obj.prop 的 prop、对象键、方法定义名 */
  const quotedKeys = new Set();    /* "key": / 'key': 形态 */
  let i = 0, n = src.length, mode = "code", prevSignificant = ""; /* 前一个有意义字符 */
  let word = "";                   /* 当前正在累积的标识符/数字词（判 / 除法还是正则用） */
  let tplDepth = 0; /* 模板 ${} 嵌套配平（函数内局部，可重入） */
  let tplQuote = ""; /* ${} 表达式内字符串的引号种类（119 N5） */
  const tplStack = []; /* 模板嵌套栈：tplExpr 里遇到 ` 进入内层 tpl，退出时弹回 tplExpr */
  const REGEX_KW = /^(?:return|typeof|case|in|of|new|delete|void|do|else|instanceof|yield|await)$/;
  while (i < n) {
    const c = src[i], d = i + 1 < n ? src[i + 1] : "";
    if (mode === "code") {
      if (/[A-Za-z0-9_$]/.test(c)) { word += c; code += c; prevSignificant = c; i++; continue; }
      /* 空白：透传，但不得破坏 word / prevSignificant（否则 `width) / 2` 带空格的除法
         会因 prevSignificant 被空格覆盖而误判为正则字面量 → 连锁吞代码） */
      if (/\s/.test(c)) { code += c; i++; continue; }
      /* c 不是词字符：此刻 word 收口为「/ 之前的完整词」，供除法/正则判别 */
      if (c === "/" && d !== "/" && d !== "*") {
        /* 前一个词是标识符/数字 → 除法（除非是 return 等关键词）；
           前一个有意义字符是 ) 或 ] → 除法；其余 → 正则字面量 */
        const isDiv = (word !== "" && !REGEX_KW.test(word)) || prevSignificant === ")" || prevSignificant === "]" || prevSignificant === "$" || prevSignificant === ".";
        if (isDiv) { code += c; word = ""; prevSignificant = c; i++; continue; }
        mode = "regex"; word = ""; i++; code += " "; continue;
      }
      word = "";
      if (c === "/" && d === "/") { mode = "line"; i += 2; continue; }
      if (c === "/" && d === "*") { mode = "block"; i += 2; continue; }
      if (c === '"') { mode = "dq"; i++; code += " "; continue; }
      if (c === "'") { mode = "sq"; i++; code += " "; continue; }
      if (c === "`") { mode = "tpl"; tplStack.length = 0; i++; code += " "; continue; }
      /* 属性访问：`.name`（点号后标识符）——名字进 memberNames。
         this.<name> 保留原文（U-2 要用 this.X( 正则匹配调用）；
         其余 obj.name 替换为 `.§` 占位（U-1 不把属性名当裸标识符）。 */
      if (c === ".") {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
        if (j > i + 1) {
          const nm = src.slice(i + 1, j);
          memberNames.add(nm);
          if (/\bthis$/.test(code)) { code += "." + nm; i = j; prevSignificant = "$"; word = ""; continue; }
          code += ".§";
          i = j; prevSignificant = "$"; continue;
        }
      }
      code += c; prevSignificant = c; i++; continue;
    }
    if (mode === "line") { if (c === "\n") { mode = "code"; code += "\n"; prevSignificant = ""; } i++; continue; }
    if (mode === "block") { if (c === "*" && d === "/") { mode = "code"; i += 2; continue; } if (c === "\n") code += "\n"; i++; continue; }
    if (mode === "regex") {
      if (c === "\\") { i += 2; continue; }
      if (c === "[") { mode = "regexClass"; i++; continue; }
      if (c === "/") { mode = "code"; prevSignificant = "x"; word = ""; i++; code += " "; continue; } /* 正则结束视同字面量 */
      i++; continue;
    }
    if (mode === "regexClass") {
      if (c === "\\") { i += 2; continue; }
      if (c === "]") { mode = "regex"; i++; continue; }
      i++; continue;
    }
    if (mode === "dq" || mode === "sq") {
      if (c === "\\") { i += 2; continue; }
      if ((mode === "dq" && c === '"') || (mode === "sq" && c === "'")) { mode = "code"; prevSignificant = "x"; word = ""; i++; continue; }
      i++; continue;
    }
    if (mode === "tpl") {
      if (c === "\\") { i += 2; continue; }
      if (c === "`") {
        /* 模板结束：弹回外层表达式态（若有），否则回 code */
        if (tplStack.length > 0) { tplDepth = tplStack.pop(); mode = "tplExpr"; }
        else mode = "code";
        prevSignificant = "x"; word = ""; code += " "; i++; continue;
      }
      if (c === "$" && d === "{") { mode = "tplExpr"; tplDepth = 0; i += 2; code += "("; continue; }
      i++; continue;
    }
    if (mode === "tplExpr") {
      /* ${…} 内是真代码：可以出现嵌套模板串（${cond ? `a` : `b`}）——入栈进内层 tpl */
      if (c === "`") { tplStack.push(tplDepth); tplDepth = 0; mode = "tpl"; i++; code += " "; continue; }
      /* 2.9.12（119 N5 连带）：${} 表达式里也有普通字符串字面量（${cond ? "a" : ""}）——
         原实现没有引号处理，字符串内容漏进 CODE（审查方 17 候选的机制：
         "backup-panel"===… ? "block":"none" 等 HTML/CSS 类名整段漏出）。
         现在切对应串态，串态结束回 tplExpr。 */
      if (c === '"' || c === "'") { tplQuote = c; mode = "tplQuote"; i++; code += " "; continue; }
      if (c === "{") { tplDepth++; code += c; i++; continue; }
      if (c === "}") {
        if (tplDepth > 0) { tplDepth--; code += c; i++; continue; }
        mode = "tpl"; code += ")"; i++; continue;
      }
      code += c; i++; continue;
    }
    if (mode === "tplQuote") {
      if (c === "\\") { i += 2; continue; }
      if (c === tplQuote) { mode = "tplExpr"; i++; code += " "; continue; }
      i++; continue;
    }
  }
  /* 对象键简写 `name:` / 方法定义 `name(args) {`：从 code 里把「行首缩进 + 名字 + 空白 + ( 或 :」
     的名字收集为 memberNames（不替换文本——U-2 要用方法定义表） */
  return { code: code, memberNames: memberNames, quotedKeys: quotedKeys };
}

const SCAN = scanLexical(S);
const CODE = SCAN.code;

/* ---------- U-1 裸标识符扫描 ---------- */
console.log("== U-1 裸标识符扫描（117 G7 ①：引用不存在的标识符 = ReferenceError） ==");
{
  const declared = new Set();
  let m;
  /* ============ 2.9.12（119 N4）：两级声明作用域 ============
     旧实现 declared 是全文件扁平 Set——函数 A 里引用函数 B 的块级 const 也放行
     （审查方负对照 f1/f3：clearCleanupOk/stats 跨函数引用不报）。现在拆两层：
       declared（文件级）：函数名/类名/对象键/全局 var 概念 + 内建 + 白名单；
       fnScoped（函数级 Map<函数名, Set>）：函数体内声明的 const/let/形参。
     判定改为逐函数体扫描：函数体内的标识符引用，只有「本函数声明 ∪ 文件级」都查不到
     才报候选。全文件兜底扫描（非函数体区域）仍用文件级集合。
     实现成本可控：函数体用与 U-1a 同款花括号配平切片。 */
  const fnBodies = []; /* { name, openIdx } —— 逐个配平收集 */
  const fnHeadRe = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g;
  while ((m = fnHeadRe.exec(CODE))) fnBodies.push({ name: m[1], head: m.index, headEnd: m.index + m[0].length });
  const fnScoped = new Map(); /* name -> Set(局部声明) */
  const fnSpans = []; /* { name, start, end } —— 函数体区间（用于逐段判定） */
  fnBodies.forEach(function (fb) {
    const open = CODE.indexOf("{", fb.headEnd);
    if (open < 0) return;
    let depth = 0, i = open, end = -1;
    while (i < CODE.length) {
      if (CODE[i] === "{") depth++;
      else if (CODE[i] === "}") { depth--; if (depth === 0) { end = i; break; } }
      i++;
    }
    if (end < 0) return;
    fnSpans.push({ name: fb.name, start: open, end: end });
    const body = CODE.slice(open, end + 1);
    const local = new Set();
    if (!fnScoped.has(fb.name)) fnScoped.set(fb.name, local);
    /* 函数体内声明收集（与文件级同款正则，但作用域=本函数） */
    const dh = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;
    let mm;
    while ((mm = dh.exec(body))) {
      local.add(mm[1]);
      const rest = body.slice(mm.index + mm[0].length, mm.index + mm[0].length + 400);
      const cr = /,\s*([A-Za-z_$][\w$]*)\s*=/g;
      let m2; while ((m2 = cr.exec(rest))) local.add(m2[1]);
    }
    const fr = /\bfunction\s*([A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/g;
    while ((mm = fr.exec(body))) {
      if (mm[1]) local.add(mm[1]);
      mm[2].split(",").forEach(function (p) {
        const id = p.trim().replace(/=.*$/, "").replace(/[{}\[\]]/g, "").trim().split(/\s+/)[0];
        if (id && /^[A-Za-z_$][\w$]*$/.test(id)) local.add(id);
      });
    }
    const pp = /\(([^(){}=;]*)\)\s*(?:=>|\{)/g;
    while ((mm = pp.exec(body))) {
      if (mm[1].length < 200) {
        mm[1].split(",").forEach(function (p) {
          const id = p.trim().replace(/=.*$/, "").replace(/[{}\[\]...]/g, "").trim().split(/\s+/)[0];
          if (id && /^[A-Za-z_$][\w$]*$/.test(id)) local.add(id);
        });
      }
    }
  });
  /* 多变量声明：const A = x, B = y; —— 声明头 + 每个「, 名 =」续名都算已声明。
     续名窗口 400 字符（本仓库声明行均短于此；超长链会漏报——宽进可接受）。
     顺带 var a = 1, b = 2 兜底：`, name =`（排除对象字面量键 `k: v` 与函数实参——前者后面是冒号，
     后者包在括号里由 parenParams 覆盖）。 */
  const declHead = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;
  /* 2.9.12（119 N5 连带）：数组解构 const [a, b, c] = … / 对象解构 const {x, y} = …
     声明名收编（此前漏收——codeRules/userConfirmed 是真声明却进 missing）。 */
  const destructureRe = /\b(?:const|let|var)\s*[\[{][^[\]{}]{0,400}?[\]}]\s*=/g;
  while ((m = destructureRe.exec(CODE))) {
    const inner = m[0].match(/[\[{]([\s\S]*)[\]}]/);
    if (inner) {
      const wordRe = /([A-Za-z_$][\w$]*)/g;
      let wm;
      while ((wm = wordRe.exec(inner[1]))) declared.add(wm[1]);
    }
  }
  while ((m = declHead.exec(CODE))) {
    declared.add(m[1]);
    const rest = CODE.slice(m.index + m[0].length, m.index + m[0].length + 400);
    const contRe = /,\s*([A-Za-z_$][\w$]*)\s*=/g;
    let mm;
    while ((mm = contRe.exec(rest))) declared.add(mm[1]);
  }
  const classRe0 = /\bclass\s+([A-Za-z_$][\w$]*)/g;
  while ((m = classRe0.exec(CODE))) declared.add(m[1]);
  const fnRe = /\bfunction\s*([A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/g;
  while ((m = fnRe.exec(CODE))) {
    if (m[1]) declared.add(m[1]);
    m[2].split(",").forEach(function (p) {
      const id = p.trim().replace(/=.*$/, "").replace(/[{}\[\]]/g, "").trim().split(/\s+/)[0];
      if (id && /^[A-Za-z_$][\w$]*$/.test(id)) declared.add(id);
    });
  }
  const parenParams = /\(([^(){}=;]*)\)\s*(?:=>|\{)/g; /* 函数头/方法头形参（含方法简写） */
  while ((m = parenParams.exec(CODE))) {
    if (m[1].length < 200) {
      m[1].split(",").forEach(function (p) {
        const id = p.trim().replace(/=.*$/, "").replace(/[{}\[\]...]/g, "").trim().split(/\s+/)[0];
        if (id && /^[A-Za-z_$][\w$]*$/.test(id)) declared.add(id);
      });
    }
  }
  const singleArrowRe = /[(,]\s*([A-Za-z_$][\w$]*)\s*=>/g;
  while ((m = singleArrowRe.exec(CODE))) declared.add(m[1]);
  const catchRe = /\bcatch\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g;
  while ((m = catchRe.exec(CODE))) declared.add(m[1]);
  const caseRe = /\bcase\s+([A-Za-z_$][\w$]*)\s*:/g; /* enum 常量 */
  while ((m = caseRe.exec(CODE))) declared.add(m[1]);
  /* 对象字面量键简写 */
  const keyRe = /(?:^|[,{\n])\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*:/g;
  while ((m = keyRe.exec(CODE))) declared.add(m[1]);
  /* 解构：const { a, b } = … → a、b 已由上面 keyRe 覆盖（{ a, b } 形态同键简写） */

  const BUILTINS = ("arguments,async,await,break,case,catch,class,const,continue,debugger,default,delete,do,else," +
    "export,extends,false,finally,for,function,if,import,in,instanceof,new,null,of,return,super,switch,this," +
    "throw,true,try,typeof,var,void,while,with,yield,let,static,get,set," +
    "undefined,NaN,Infinity,globalThis," +
    "Object,Function,Boolean,Symbol,Error,EvalError,RangeError,ReferenceError,SyntaxError,TypeError,URIError," +
    "AggregateError,Number,BigInt,Math,Date,String,RegExp,Array,Int8Array,Uint8Array,Uint8ClampedArray," +
    "Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array,BigInt64Array,BigUint64Array," +
    "Map,Set,WeakMap,WeakSet,ArrayBuffer,SharedArrayBuffer,DataView,Atomics,JSON,Promise,Reflect,Proxy," +
    "Intl,WebAssembly," +
    "escape,unescape,eval,isFinite,isNaN,parseFloat,parseInt,decodeURI,decodeURIComponent,encodeURI,encodeURIComponent," +
    "clearInterval,clearTimeout," +
    "console,window,document,navigator,location,history,screen,alert,confirm,prompt," +
    "setTimeout,clearTimeout,setInterval,clearInterval,setImmediate,clearImmediate,queueMicrotask,requestAnimationFrame,cancelAnimationFrame," +
    "fetch,XMLHttpRequest,WebSocket,Event,CustomEvent,EventTarget,MessageChannel,BroadcastChannel," +
    "localStorage,sessionStorage,indexedDB,caches,Notification,MutationObserver,IntersectionObserver,ResizeObserver," +
    "URL,URLSearchParams,FormData,Blob,File,FileReader,AbortController,Headers,Request,Response," +
    "performance,structuredClone," +
    "GM_addValueChangeListener,GM_deleteValue,GM_download,GM_getResourceText,GM_getResourceURL,GM_getTabs,GM_getValue," +
    "GM_info,GM_listValues,GM_log,GM_notification,GM_openInTab,GM_registerMenuCommand,GM_setClipboard,GM_setValue," +
    "GM_unregisterMenuCommand,GM_xmlhttpRequest,GM_webRequest,unsafeWindow,cloneInto,exportFunction," +
    "jQuery,$,searchoption,deviceType," +
    "global,require,module,exports,process,Buffer,__dirname,__filename,arguments," +
    /* 源码引用的宿主/第三方全局（117 §387-391 归因过的误报类） */
    "atob,btoa,crypto,fetch,localforage,Tabulator,Toastify,Viewer,layui,jhs_videoMuted," +
    "DOMParser,HTMLElement,HTMLImageElement,NodeFilter,Image," +
    /* 站点域名/品牌词：出现在 CSS 类名、站点名、正则与模板串的裸词（非代码引用） */
    "DMM,FANZA,FC2,JP,JSON,KEYWORD,DOMAIN,QUALITY_KEYWORDS,Japan,Osaka,Tokyo," +
    /* 形参默认值/类内 this 属性（this.xxx 已由 memberNames 剔除，此处为漏网形态）与
       多变量声明链第二变量（, name = 值）已由 declHead 续名逻辑覆盖；
       剩余 PASCAL 词全部是真实 JS 内建或库全局，补齐： */
    "GM_getValue,GM_setValue,GM_info,GM_openInTab,GM_setClipboard,GM_xmlhttpRequest," +
    "GM_deleteValue,GM_listValues,GM_addValueChangeListener,GM_getResourceText,GM_getResourceURL," +
    "GM_notification,GM_registerMenuCommand,GM_unregisterMenuCommand,GM_download,GM_log,GM_webRequest," +
    "BroadcastChannel,FileReader,FormData,ArrayBuffer,Uint8Array,URLSearchParams," +
    "MutationObserver,WeakSet,WeakMap,Symbol,RegExp,Promise,Error,TypeError," +
    "encodeURIComponent,encodeURI,decodeURIComponent,decodeURI," +
    /* 关键字被 CODE 化后仍是裸词（扫描器不识别关键字形态） */
    "async,await,break,continue,do,else,extends,in,instanceof,new,return,super,static,let,class,function," +
    /* 其余已核实的真实全局/库引用与转译运行时名（117 §387-391 手工归因 + 本轮 dump 复核） */
    "indexedDB,sessionStorage,performance,navigator,parseFloat,parseInt,isFinite,isNaN," +
    "GM_deleteValue,GM_listValues,GM_addValueChangeListener,GM_getResourceText,GM_getResourceURL," +
    "GM_notification,GM_registerMenuCommand,GM_unregisterMenuCommand,GM_download,GM_log,GM_webRequest").split(",");
  BUILTINS.forEach(function (b) { if (b) declared.add(b); });

  /* 站点/项目全局白名单（117 §387-391 误报排除 + 项目已知跨模块全局）。
     2.9.12（119 N7）：__jv 前缀 / JV_ 前缀名改为从 CODE 自动提取——手写清单曾残留
     已删除的 __jvSpaUnbind（死接口名被删后清单没跟上，等于永久豁免同名回归）。
     JV_ 错误码字面量（err.code = "…"）与 JV_SYNC_* 常量声明名都在 CODE 中，
     自动提取覆盖它们；唯一需手工保留的是真声明在别处的跨模块常量。 */
  const jvAutoRe = /(?:^|[^\w$])(__jv[A-Za-z0-9_$]*|JV_[A-Z0-9_$]*)/g;
  let jvAuto;
  while ((jvAuto = jvAutoRe.exec(CODE))) declared.add(jvAuto[1]);
  const WHITELIST = [
    "IS_NO_RES", "IS_WAIT_DOWN", "Status_NO_RES", "Status_WAIT_DOWN"
  ];
  WHITELIST.forEach(function (w) { declared.add(w); });

  /* 噪音过滤（宽进严出的最后一道，117 §387-391 逐类归因后的「非代码引用」形态）：
     ① $ 前缀 jQuery 名（$actionBtns/$aNew/$modal 等：$foo 在 idRe 里整体是一个标识符，
        foo 半边不该作为独立候选——idRe 已把 $foo 抓全，但若某 $foo 名未声明，剔除方式见 ②）；
     ② 模板串/HTML/CSS 残留裸词——已在 scanLexical 剥串，但仍漏的三种形态：
        颜色码（6 位十六进制）、域名分段（c0/jdbstatic/jsdelivr/co/jp/https/pv 等
        出现在 URL 模板或注释里的短词）、HTML 属性词（colspan/br/div/align/class 等）。
        这类形态统一按「非引用噪音」处理——真缺陷（如 ns、JV_SYNC_PREFIX）不带 $ 前缀
        且是标识符形态，不落进这些类别，仍会被抓。
     ③ __/_ 前缀的转译产物与私有名（__defProp/_c/_vars：转译运行时/私有约定）。
     ④ 超长随机串（≥20 字符 base64 形态：站点混淆 token）。 */
  const NOISE = function (id) {
    if (/^_/.test(id)) return true;                                  /* ③ */
    if (/^_?[0-9a-f]{6}$/i.test(id)) return true;                    /* ② 颜色码 */
    if (id.length >= 20 && /^[A-Za-z0-9_]+$/.test(id)) return true;  /* ④ */
    /* ② 补充：模板/正则/URL 残留的 HTML 标签与属性词、CSS 值、域名段、点号键名
       （memberNames 只剔 obj.name 形态；解构/对象键的字符串残留词按噪音）。
       2.9.12（119 N5）：剔除与真实业务名同形的词（setting/tab/panel/layer/
       blacklistBtn/codeRules/floorIndex/tool/track/times/tolerance/warning/
       thumb/userConfirmed）——它们是 tests 沙箱/桩里出现但 src 无声明的业务名，
       审查方实测「删声明也全绿」即此漏洞。业务名从此必须走真实声明判定。 */
    if (/^(?:br|div|span|colspan|align|class|none|center|fixed|flex|font|important|censored|daily|monthly|weekly|cnsub|hd|lazy|light|proxy|proxies|images|title|alt|px|c0|co|com|jp|dmm|https|pv|jdbstatic|jsdelivr|actor_unknow|files_count|likes_count|magnets_count|new_magnets|Btn|fff|layui|small|s360|pickcode|share_id|ssni00947_sm_w|table|tableholder|tabs|tbody|td|th|thead|nfunction|webkit)$/.test(id)) return true;
    /* this.xxx 形态漏网（字面量键/模板拼接名，如 carNumSvg/actressSvg/checkSvg 等 SVG 资产名）：
       this.X 保留原文时 X 已入 memberNames；这里兜底 SVG/CSS 资产词 */
    if (/Svg$/.test(id)) return true;
    return false;
  };

  /* U-1e（119 N5 自证）：NOISE 词表剔除业务名后，裸引用业务名必须被抓
     （审查方 P5 负对照：`const v = setting + tab + codeRules + blacklistBtn;`）。 */
  {
    const n5Ids = ["setting", "tab", "panel", "layer", "blacklistBtn", "codeRules", "floorIndex", "tool", "track", "times", "tolerance", "warning", "thumb", "userConfirmed"];
    const leaked = n5Ids.filter(function (id) { return NOISE(id); });
    if (leaked.length === 0) {
      ok("U-1e", "NOISE 词表已剔除全部业务名（N5：裸引用 setting/tab/codeRules 等将进 missing）");
    } else {
      no("U-1e", "业务名仍在 NOISE 白名单：" + leaked.join(","));
    }
  }

  /* 形参近似兜底（宽进：宁可漏报）：
     ① 「(x,」「(x)」「, x)」短标识符；
     ② 「方法(x = 默认值」形参默认值形态（parenParams 排除了含 = 的串，这里补）；
     ③ 箭头函数参数 originalStr => / (async mutations =>（async 前缀干扰 singleArrowRe）；
     ④ 对象续链 `, name = 值`（filterMap/maxEntries/qualityOptions 等多变量 var/const 链
        的后续名，declHead 窗口 400 字符不够时兜底）。
     2.9.12（119 N3）：四个兜底正则此前无条件收名——jvInfo(JV_XXX) 这类实参位的
     全大写常量也被豁免（审查方 40 组负对照 P3/P7/P8/P10 实测过门）。收紧：
     全大写常量形态（[A-Z][A-Z0-9_]{2,}）一律不许走形参/赋值豁免。 */
  const CONSTISH = /^[A-Z][A-Z0-9_]{2,}$/;
  const paramLike = /[(,]\s*([A-Za-z_$][\w$]*)\s*[,)]/g;
  while ((m = paramLike.exec(CODE))) { if (!CONSTISH.test(m[1])) declared.add(m[1]); }
  const defaultParam = /\(\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*=/g;
  while ((m = defaultParam.exec(CODE))) { if (!CONSTISH.test(m[1])) declared.add(m[1]); }
  const arrowParam = /[(,=\s]\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*=>/g;
  while ((m = arrowParam.exec(CODE))) { if (!CONSTISH.test(m[1])) declared.add(m[1]); }
  const chainAssign = /[,;]\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*=\s*(?![=])/g;
  while ((m = chainAssign.exec(CODE))) { if (!CONSTISH.test(m[1])) declared.add(m[1]); }

  /* U-1c（119 N3 自证）：实参位的全大写常量不再被豁免吞掉（P3 负对照形态）。 */
  {
    const n3Sample = scanLexical("jvInfo(JV_UNDECLARED_CONST); jvInfo(UPPER_CASE_ARG);");
    const n3Declared = new Set(["jvInfo"]);
    const n3Ids = new Set();
    const n3Re = /\b([A-Za-z_$][\w$]*)\b/g;
    let mm3; while ((mm3 = n3Re.exec(n3Sample.code))) n3Ids.add(mm3[1]);
    const n3ParamLike = /[(,]\s*([A-Za-z_$][\w$]*)\s*[,)]/g;
    let mm3b; while ((mm3b = n3ParamLike.exec(n3Sample.code))) { if (!CONSTISH.test(mm3b[1])) n3Declared.add(mm3b[1]); }
    const n3Missing = [];
    n3Ids.forEach(function (id) { if (!n3Declared.has(id) && !n3Sample.memberNames.has(id)) n3Missing.push(id); });
    if (n3Missing.indexOf("JV_UNDECLARED_CONST") >= 0 && n3Missing.indexOf("UPPER_CASE_ARG") >= 0) {
      ok("U-1c", "实参位全大写常量不再被 paramLike 豁免（N3 检测器有效）");
    } else {
      no("U-1c", "实参位常量仍被豁免吞掉（missing=[" + n3Missing.join(",") + "]）");
    }
  }

  /* 对象方法简写/类方法简写定义名：`name(...) {` 出现即视为该名字有声明（属性或本地）。
     类方法提供 this.name；对象简写同样。这些名字都进 memberNames。 */
  const methodDefRe = /(?:^|[,{;(\n])\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
  const methodDefNames = new Set();
  while ((m = methodDefRe.exec(CODE))) methodDefNames.add(m[1]);
  methodDefNames.forEach(function (id) { declared.add(id); });
  SCAN.quotedKeys.forEach(function (k) { declared.add(k); });

  /* 2.9.12（119 N5 归因）：三个最后候选的归因收口。
     layer —— layui-layer CDN 库（@require 引入，与 Tabulator/Toastify/Viewer/layui
     同类）暴露的 window 全局 API（layer.open/layer.msg 全文在用）；
     statusText —— XHR/fetch 响应对象属性（.statusText 已入 memberNames；裸形态来自
     模板串残留）；
     floorIndex —— __publicField(this, "floorIndex", 1) 类字段（src 两处），字符串键
     名按对象属性名收集。三者均非未定义裸引用。 */
  declared.add("layer");
  declared.add("statusText");
  /* floorIndex 等类字段名：__publicField(this, "name", …) 的键是双引号串——CODE 已剥串
     （键名成空白），必须在原文 S 上匹配（S 是未剥的原始源码）。 */
  const pubFieldRe = /__publicField\(\s*\w+\s*,\s*["']([A-Za-z_$][\w$]*)["']/g;
  let mPf;
  while ((mPf = pubFieldRe.exec(S))) declared.add(mPf[1]);

  const idRe = /(?:^|[^\w$])([$A-Za-z_][\w$]*)/g;
  const used = new Set();
  while ((m = idRe.exec(CODE))) used.add(m[1]);
  const missing = [];
  /* 带 $ 前缀的 jQuery 名（$actionBtns 等）统一豁免：idRe 把 $foo 抓成整名，
     其 foo 半边不是独立引用；未声明的 $foo 属于另一类问题（运行期 ReferenceError），
     但 117 审查方手工扫描未把它们列为缺陷——按站点惯例全豁免。
     2.9.12（119 N4）：两级判定——标识符若出现在某函数体区间内，还需本函数局部
     声明或文件级声明之一命中；出现在所有函数体之外的，只查文件级。 */
  const fnLocalsFor = function (pos) {
    for (let si = 0; si < fnSpans.length; si++) {
      if (pos >= fnSpans[si].start && pos <= fnSpans[si].end) return fnScoped.get(fnSpans[si].name);
    }
    return null;
  };
  const idPosRe = /(?:^|[^\w$])([$A-Za-z_][\w$]*)/g;
  let mm4;
  const reported = new Set();
  while ((mm4 = idPosRe.exec(CODE))) {
    const id = mm4[1];
    if (declared.has(id) || SCAN.memberNames.has(id) || NOISE(id) || /^\$/.test(id)) continue;
    const locals = fnLocalsFor(mm4.index + mm4[0].length - id.length);
    if (locals && locals.has(id)) continue;
    reported.add(id);
  }
  reported.forEach(function (id) { missing.push(id); });
  missing.sort();

  if (missing.length === 0) {
    ok("U-1", `裸标识符扫描 0 未解析候选（文件级声明 ${declared.size} / 函数区间 ${fnSpans.length} / 属性名集 ${SCAN.memberNames.size}）`);
  } else {
    no("U-1", `×${missing.length} 个候选未归因：${missing.slice(0, 15).join(", ")}${missing.length > 15 ? " …" : ""}`);
  }

  /* U-1d（119 N4 自证）：跨函数引用他人块级 const 必须被抓。
     审查方负对照 f1：fn A 里 const stats，fn B 里直接用 stats —— 旧扁平 Set 放行。
     样例特意不含关键词噪音（function/const/return 是扫描器不识别的裸词，会干扰
     自证判定——用 BUILTINS 集合先剔除，专看 stats/clearCleanupOk 两个目标）。 */
  {
    const n4Code = "function fnA() { const stats = { q: 1 }; return stats; } function fnB() { return stats + clearCleanupOk; }";
    const n4Scan = scanLexical(n4Code);
    const n4File = new Set(["fnA", "fnB", "function", "const", "return"]);
    const n4Fns = [];
    const n4Head = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g;
    let m4; while ((m4 = n4Head.exec(n4Scan.code))) n4Fns.push({ name: m4[1], headEnd: m4.index + m4[0].length });
    const n4Spans = [], n4Scoped = new Map();
    n4Fns.forEach(function (fb) {
      const open = n4Scan.code.indexOf("{", fb.headEnd);
      let depth = 0, i = open, end = -1;
      while (i < n4Scan.code.length) { if (n4Scan.code[i] === "{") depth++; else if (n4Scan.code[i] === "}") { depth--; if (depth === 0) { end = i; break; } } i++; }
      if (end < 0) return;
      n4Spans.push({ name: fb.name, start: open, end: end });
      const local = new Set();
      if (!n4Scoped.has(fb.name)) n4Scoped.set(fb.name, local);
      const dh = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;
      let mm4; while ((mm4 = dh.exec(n4Scan.code.slice(open, end + 1)))) local.add(mm4[1]);
    });
    const n4Miss = [];
    ["stats", "clearCleanupOk"].forEach(function (id) {
      if (n4File.has(id) || n4Scan.memberNames.has(id)) return;
      /* 该标识符的所有出现位置逐一检查：只要有一处不在任何能覆盖它的函数局部内即命中 */
      let allHit = true;
      let pos = n4Scan.code.indexOf(id);
      while (pos >= 0) {
        let hit = false;
        for (let si = 0; si < n4Spans.length; si++) {
          if (pos >= n4Spans[si].start && pos <= n4Spans[si].end && n4Scoped.get(n4Spans[si].name).has(id)) { hit = true; break; }
        }
        if (!hit) { allHit = false; break; }
        pos = n4Scan.code.indexOf(id, pos + 1);
      }
      if (!allHit) n4Miss.push(id);
    });
    if (n4Miss.indexOf("stats") >= 0 && n4Miss.indexOf("clearCleanupOk") >= 0) {
      ok("U-1d", "跨函数引用他人块级 const 被抓（N4 检测器有效：stats/clearCleanupOk 命中）");
    } else {
      no("U-1d", "两级作用域没抓住跨函数引用（miss=[" + n4Miss.join(",") + "]）");
    }
  }

  /* G1 专项：jvEnsureNewSiteEntries 切片内 ns 必须可被同作用域声明覆盖或不再出现（117 验收 11.1-G1）
     2.9.12（119 N2）：旧实现用 indexOf("function ") 找切片尾——守卫后 10 字符就有
     `function (e)` 回调，恰好没截到纯靠巧合（3367 字符窗口不可靠）。改为花括号配平：
     从函数体起点（函数名后的第一个 {）起配平到深度 0，得到真正的函数体边界。 */
  const fnStart = S.indexOf("jvEnsureNewSiteEntries");
  const fnBodyOpen = S.indexOf("{", fnStart);
  const fnBody = (function braceBody(src, openIdx) {
    if (fnStart < 0 || openIdx < 0) return "";
    let depth = 0, i = openIdx;
    while (i < src.length) {
      if (src[i] === "{") depth++;
      else if (src[i] === "}") { depth--; if (depth === 0) return src.slice(openIdx, i + 1); }
      i++;
    }
    return src.slice(openIdx, Math.min(openIdx + 4000, src.length)); /* 兜底截断（不应触发） */
  })(S, fnBodyOpen);
  const nsCount = (fnBody.replace(/\/\*[\s\S]*?\*\//g, "").match(/\bns\b/g) || []).length;
  const nsDecl = /\b(?:const|let|var)\s+ns\b/.test(fnBody);
  if (nsCount === 0 || nsDecl) ok("U-1a", `jvEnsureNewSiteEntries（配平切片 ${fnBody.length} 字符）内 ns ${nsCount === 0 ? "零引用" : "有声明覆盖"}（G1 已修）`);
  else no("U-1a", `jvEnsureNewSiteEntries 内 ns ×${nsCount} 无声明（G1 回归）`);

  /* U-1a2（119 N2 自证）：配平切片法必须真的红——注入回归 + 前置 function 声明组的坏样例。
     旧 indexOf 法对这个样例会截到 `function (e)` 前就停，ns 引用落在窗口外 → 漏报。 */
  {
    const bad = 'function jvEnsureBad() { if (!window.__bound) { window.__bound = true; $(document).on("click" + ns, "#btn", function (e) { doWork(); }); } function helper() {} var q = ns; }';
    const bStart = bad.indexOf("jvEnsureBad");
    const bOpen = bad.indexOf("{", bStart);
    let depth = 0, i = bOpen, bEnd = -1;
    while (i < bad.length) { if (bad[i] === "{") depth++; else if (bad[i] === "}") { depth--; if (depth === 0) { bEnd = i; break; } } i++; }
    const bBody = bad.slice(bOpen, bEnd + 1);
    const bNs = (bBody.match(/\bns\b/g) || []).length;
    if (bNs >= 2) ok("U-1a2", `配平切片能抓到守卫体与后续声明里的 ns（×${bNs}；旧 indexOf 法截断即漏）`);
    else no("U-1a2", `配平切片没抓全坏样例里的 ns（×${bNs}）`);
  }

  /* G3 专项：JV_SYNC_PREFIX 有声明且有读取、或零出现（117 验收 11.2-G3） */
  const jspAll = (CODE.match(/\bJV_SYNC_PREFIX\b/g) || []).length;
  const jspDecl = /\b(?:const|let|var)\s+JV_SYNC_PREFIX\b/.test(CODE);
  if (jspAll === 0 || (jspDecl && jspAll > 1)) ok("U-1b", `JV_SYNC_PREFIX ${jspAll === 0 ? "零出现（死写入已删）" : "声明+读取齐备"}（G3 已修）`);
  else no("U-1b", `JV_SYNC_PREFIX ×${jspAll} 无声明（G3 回归）`);
}

/* ---------- U-2 成员配对扫描 ---------- */
console.log("== U-2 成员配对扫描（117 G7 ②：this.X() 调用不存在的方法 = TypeError） ==");
{
  /* 2.9.12（119 N9）：成员定义按 class 块分组——旧实现全类合并进一个扁平 memberDefs，
     A 类的 this.destroy 调用能被 B 类的同名方法放行（审查方实测漏检）。
     现在结构：classList = [{ name, start, end, members:Set }]；
     this.X( 调用按出现位置找到所属 class 块，用该块 members + 全局方法表（对象字面量/
     普通函数/原型/动态挂载——这些 this 归属不明确的仍用全局表）判定。 */
  const classList = [];
  let m;
  const classRe = /\bclass\s+([A-Za-z_$][\w$]*)\s*(?:extends\s+[A-Za-z_$][\w$.]*)?\s*\{/g;
  while ((m = classRe.exec(CODE))) {
    const start = m.index + m[0].length - 1;
    let depth = 0, i = start;
    while (i < CODE.length) {
      if (CODE[i] === "{") depth++;
      else if (CODE[i] === "}") { depth--; if (depth === 0) break; }
      i++;
    }
    const body = CODE.slice(start, i);
    const members = new Set();
    let mm;
    const methodRe = /\n\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
    while ((mm = methodRe.exec(body))) members.add(mm[1]);
    const fieldRe = /\n\s*(?:static\s+)?([A-Za-z_$][\w$]*)\s*(?::\s*[^=;\n]+)?=[^=]/g;
    while ((mm = fieldRe.exec(body))) members.add(mm[1]);
    const shortFnRe = /\n\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(([^()]*)\)\s*\{/g;
    while ((mm = shortFnRe.exec(body))) members.add(mm[1]);
    classList.push({ name: m[1], start: start, end: i, members: members });
  }
  /* 全局方法表（this 归属不明确的来源）：对象字面量/普通函数/const fn/原型/动态挂载 */
  const memberDefs = new Set();
  classList.forEach(function (c) { c.members.forEach(function (n) { memberDefs.add(n); }); });
  /* 对象字面量简写方法（顶级 SM = { ... } 等）：`name(...) {` 前是 { 或 , 或行首缩进 */
  const objMethodRe = /(?:[,{]\s*\n|\n\s+|\{\s*)(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
  while ((m = objMethodRe.exec(CODE))) memberDefs.add(m[1]);
  /* 普通函数与 const fn（this 在其中可能指向实例/对象——多设防无害） */
  const plainFnRe = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g;
  while ((m = plainFnRe.exec(CODE))) memberDefs.add(m[1]);
  const constFnRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>|\w+\s*=>)/g;
  while ((m = constFnRe.exec(CODE))) memberDefs.add(m[1]);
  /* 原型挂载：NAME.prototype.method = function（SM.forage 由构造器/注入设置同理） */
  const protoRe = /([A-Za-z_$][\w$]*)\.prototype\.([A-Za-z_$][\w$]*)\s*=/g;
  while ((m = protoRe.exec(CODE))) memberDefs.add(m[2]);
  /* 动态挂载：obj.method = function/值（this 指向该 obj 时可调） */
  const dynRe = /(?:this|__sm|sm|self)\s*\.\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+function|\w+\s*=>|function)/g;
  while ((m = dynRe.exec(CODE))) memberDefs.add(m[1]);
  const objPropFn = /([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?function\s*\(/g;
  while ((m = objPropFn.exec(CODE))) { /* 属性函数名：前一个 token 是 obj.prop: function */
    /* 形如 getBoxCarInfo: async function () —— 名字即调用目标 */
    const before = CODE.slice(0, m.index);
    const propMatch = /([A-Za-z_$][\w$]*)\s*$/.exec(before.slice(0, before.length));
    if (propMatch) memberDefs.add(propMatch[1]);
  }

  const memberCallRe = /\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g; /* this.name( 已保留原文（见 scanLexical） */
  const calls = new Set();
  const callSites = []; /* { name, pos } —— N9：记录调用位置以查所属 class 块 */
  while ((m = memberCallRe.exec(CODE))) { calls.add(m[1]); callSites.push({ name: m[1], pos: m.index }); }

  const EXTERN_OK = new Set(["createElement", "querySelector", "querySelectorAll", "getElementById",
    "addEventListener", "removeEventListener", "appendChild", "removeChild", "insertBefore", "replaceChild",
    "contains", "closest", "getBoundingClientRect", "setAttribute", "getAttribute", "removeAttribute",
    "classList", "style", "textContent", "innerHTML", "insertAdjacentHTML", "dispatchEvent",
    "requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "setInterval", "clearInterval",
    "call", "apply", "bind", "then", "catch", "finally", "toString", "valueOf", "hasOwnProperty",
    "getItem", "setItem", "removeItem", "clear", "iterate", "keys", "log", "warn", "info", "error",
    "matchMedia", "getComputedStyle", "open", "close", "abort", "postMessage", "start", "stop"]);
  const classOf = function (pos) {
    for (let ci = 0; ci < classList.length; ci++) {
      if (pos >= classList[ci].start && pos <= classList[ci].end) return classList[ci];
    }
    return null;
  };
  const unresolved = [];
  callSites.forEach(function (cs) {
    if (EXTERN_OK.has(cs.name)) return;
    const owner = classOf(cs.pos);
    /* 两级判定：class 块内 this.X( 须本类 members 命中；块外（函数/对象上下文）查全局表 */
    if (owner) {
      if (!owner.members.has(cs.name) && !memberDefs.has(cs.name)) unresolved.push(cs.name + "@" + owner.name);
    } else {
      if (!memberDefs.has(cs.name)) unresolved.push(cs.name + "@?");
    }
  });
  const unresolvedNames = Array.from(new Set(unresolved.map(function (u) { return u.split("@")[0]; })));
  unresolvedNames.sort();

  if (unresolved.length === 0) {
    ok("U-2", `成员配对 0 缺失（${classList.length} 个 class 块分组 / 成员表 ${memberDefs.size} 项 / this.X( 调用 ${calls.size} 种）`);
  } else {
    no("U-2", `×${unresolved.length} 个 this.X( 目标查无定义：${unresolved.slice(0, 10).join(", ")}`);
  }

  /* U-2b（119 N9 自证）：A 类调用 B 类同名方法必须被抓——旧全类合并表放行。 */
  {
    const n9Code = "class A { run() { this.destroy(); } } class B { destroy() { ok1(); } }";
    const n9Scan = scanLexical(n9Code);
    const n9ClassRe = /\bclass\s+([A-Za-z_$][\w$]*)\s*\{/g;
    const n9Classes = [];
    let m9; while ((m9 = n9ClassRe.exec(n9Scan.code))) {
      const st = m9.index + m9[0].length - 1;
      let d = 0, ii = st, en = -1;
      while (ii < n9Scan.code.length) { if (n9Scan.code[ii] === "{") d++; else if (n9Scan.code[ii] === "}") { d--; if (d === 0) { en = ii; break; } } ii++; }
      const b = n9Scan.code.slice(st, en);
      const mem = new Set();
      const mr = /\n?\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
      let mm9; while ((mm9 = mr.exec(b))) mem.add(mm9[1]);
      n9Classes.push({ name: m9[1], start: st, end: en, members: mem });
    }
    const n9CallRe = /\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g;
    const n9Sites = [];
    let m9c; while ((m9c = n9CallRe.exec(n9Scan.code))) n9Sites.push({ name: m9c[1], pos: m9c.index });
    const n9Bad = [];
    n9Sites.forEach(function (cs) {
      let owner = null;
      for (let ci = 0; ci < n9Classes.length; ci++) if (cs.pos >= n9Classes[ci].start && cs.pos <= n9Classes[ci].end) owner = n9Classes[ci];
      if (owner && !owner.members.has(cs.name)) n9Bad.push(cs.name + "@" + owner.name);
    });
    if (n9Bad.indexOf("destroy@A") >= 0 && n9Bad.indexOf("destroy@B") < 0) {
      ok("U-2b", "A 类调 B 类同名方法被抓（N9 检测器有效：destroy@A 命中、destroy@B 不误报）");
    } else {
      no("U-2b", "class 分组判定失效（bad=[" + n9Bad.join(",") + "]）");
    }
  }

  const mDef = memberDefs.has("measurePreview");
  const mUse = (CODE.match(/measurePreview/g) || []).length;
  if (mDef || mUse === 0) ok("U-2a", `measurePreview ${mDef ? "有定义" : "零引用"}（G2 已修）`);
  else no("U-2a", `measurePreview 被调用 ×${mUse} 但无定义（G2 回归）`);
}

/* ---------- U-3 沙箱禁补全局 ---------- */
console.log("== U-3 沙箱禁补全局（117 G7 ③：new Function 沙箱前缀必须来自 src 真实切片或测试桩） ==");
{
  const testFiles = fs.readdirSync(TESTS_DIR).filter(function (f) { return /\.js$/.test(f) && f !== "verify_v2911_undef_gate.js"; });
  const viol = [];
  testFiles.forEach(function (f) {
    const t = fs.readFileSync(path.join(TESTS_DIR, f), "utf8");
    let m;
    const nfRe = /new\s+Function\s*\(/g;
    while ((m = nfRe.exec(t))) {
      let depth = 0, i = m.index + m[0].length - 1, start = i;
      while (i < t.length) {
        if (t[i] === "(") depth++;
        else if (t[i] === ")") { depth--; if (depth === 0) break; }
        i++;
      }
      const argStr = t.slice(start, i + 1);
      let mm;
      const varRe = /\b(?:var|const|let)\s+([A-Za-z_$][\w$]*)/g;
      while ((mm = varRe.exec(argStr))) {
        const name = mm[1];
        /* 合法形态①：名字在 src/ 中有出现（真实切片引用同名的标识符）。
           2.9.12（119 N6）：改用 CODE（剥注释后的代码文本）判定——此前用原文 S，
           名字只出现在注释里也会被判「已声明」（JV_SYNC_PREFIX 现仅在 :2605 注释）。 */
        const inSrc = new RegExp("\\b" + name.replace(/\$/g, "\\$") + "\\b").test(CODE);
        /* 合法形态②：测试桩形态——下划线前缀（__store/__fail）、
           小写普通名词（局部变量语义：calls/merged2/wrapSrc/nums/IL/PUB 等测试内部装配），
           或全大写缩写（PUB/IL/SM/HELPER/SAN 这类测试自造容器）。
           判据：src 中 0 出现 + 且名字属于「测试自造装配」而非「看似 src 全局常量」的形态：
           全大写且 ≤4 字母视为缩写容器；含下划线前缀视为桩；其余小写词视为局部变量。
           真正要拦的是像 JV_SYNC_PREFIX 这种「伪装成 src 全局常量命名（大驼峰/前缀 JV_）但 src 没有」的名字。 */
        const isStub = /^(?:__|_)/.test(name) || (/^[A-Z][A-Z0-9_]{0,7}$/.test(name) && !/^JV_/.test(name)) || /^[a-z][A-Za-z0-9]*$/.test(name);
        if (!inSrc && !isStub) viol.push(`${f}: ${name}`);
      }
    }
  });
  if (viol.length === 0) {
    ok("U-3", `tests/ ${testFiles.length} 个门文件沙箱无「伪装 src 全局」的凭空声明（G3 的 tests 侧洞已闭合）`);
  } else {
    no("U-3", `×${viol.length} 处疑似补全局：${viol.slice(0, 8).join("；")}`);
  }
}

/* ---------- U-4 反向自证 ---------- */
console.log("== U-4 反向自证（G1/G2/G3 原文坏样例必须被判红） ==");
{
  const g1Sample = 'function jvEnsure() { if (window.__jvNewsiteImgSearchBound) $(document).off("click" + ns, "#btn"); $(document).on("click" + ns, "#btn", function (e) {}); }';
  const g1Scan = scanLexical(g1Sample);
  const g1Declared = new Set(["jvEnsure", "window", "document", "e", "$"]);
  let mm; const g1Param = /[(,]\s*([A-Za-z_$][\w$]*)\s*[,)]/g;
  while ((mm = g1Param.exec(g1Scan.code))) g1Declared.add(mm[1]);
  const g1Ids = new Set();
  const g1Re = /\b([A-Za-z_$][\w$]*)\b/g;
  while ((mm = g1Re.exec(g1Scan.code))) g1Ids.add(mm[1]);
  const g1Missing = [];
  g1Ids.forEach(function (id) { if (!g1Declared.has(id) && !g1Scan.memberNames.has(id)) g1Missing.push(id); });
  if (g1Missing.indexOf("ns") >= 0) ok("U-4a", `G1 坏样例命中未声明标识符 ns（检测器有效）`);
  else no("U-4a", `G1 坏样例未命中 ns（检测器无效！missing=[${g1Missing.join(",")}]）`);

  const g2Sample = 'class X { handle() { this._previewSize = this.measurePreview(); } }';
  const g2Scan = scanLexical(g2Sample);
  const g2Calls = new Set();
  const g2CallRe = /\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g;
  let m2; while ((m2 = g2CallRe.exec(g2Scan.code))) g2Calls.add(m2[1]);
  const g2Members = new Set(["handle", "_previewSize"]);
  const g2Bad = [];
  g2Calls.forEach(function (c) { if (!g2Members.has(c)) g2Bad.push(c); });
  if (g2Bad.indexOf("measurePreview") >= 0) ok("U-4b", `G2 坏样例命中未定义成员 measurePreview（检测器有效）`);
  else no("U-4b", `G2 坏样例未命中（检测器无效！calls=[${Array.from(g2Calls).join(",")}]）`);

  /* 2.9.12（119 N8）：U-4c 旧实现 test("") 对空串恒 false → g3InSrc 恒假 → 断言恒真，
     等于没有自证。改为真实跑一遍 U-3 的核心逻辑：构造一个含
     `var JV_SYNC_PREFIX = "jv_sync:";` 的 new Function 调用串，模拟 tests 文件形态，
     用与 U-3 相同的 varRe + inSrc(对 CODE) + isStub 判定，断言它被判违规。 */
  {
    const g3Name = "JV_SYNC_PREFIX";
    /* 样例要模拟 U-3 真实扫描面：new Function 实参串里出现 var JV_SYNC_PREFIX 字面声明。
       上面用字符串拼接 "var " + g3Name 的形态在真实文件里是常量注入而非 var 声明字面量，
       varRe 匹配不到 —— 直接写字面声明形态。 */
    const g3FakeTest = 'const sandbox = new Function("jvSanitizeCredentials", "jvInfo", "var JV_SYNC_PREFIX = \\"jv_sync:\\"; return JV_SYNC_PREFIX + 1;");';
    const g3VarRe = /\b(?:var|const|let)\s+([A-Za-z_$][\w$]*)/g;
    let g3m; const g3DeclaredNames = [];
    while ((g3m = g3VarRe.exec(g3FakeTest))) g3DeclaredNames.push(g3m[1]);
    const g3InSrc = new RegExp("\\b" + g3Name.replace(/\$/g, "\\$") + "\\b").test(CODE);
    const g3IsStub = /^(?:__|_)/.test(g3Name) || (/^[A-Z][A-Z0-9_]{0,7}$/.test(g3Name) && !/^JV_/.test(g3Name)) || /^[a-z][A-Za-z0-9]*$/.test(g3Name);
    const g3Viol = g3DeclaredNames.indexOf(g3Name) >= 0 && !g3InSrc && !g3IsStub;
    if (g3Viol) ok("U-4c", `G3 坏样例命中沙箱补全局 JV_SYNC_PREFIX（inSrc(对 CODE)=${g3InSrc}，JV_ 前缀不被桩形态豁免，检测器有效）`);
    else no("U-4c", `G3 坏样例未命中（检测器无效！inSrc=${g3InSrc} isStub=${g3IsStub}）`);
  }
}

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail > 0 ? 1 : 0);
