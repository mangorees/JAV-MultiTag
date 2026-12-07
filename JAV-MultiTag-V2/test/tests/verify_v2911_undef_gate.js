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
        /* 2.9.13（121 M3 连带，真正的扫描器 bug）：`...name`（rest 形参/展开）的第三个点
           之前是两个点，不是成员访问——旧实现把它当 obj.name 换成 `...§`，rest 形参名从 CODE
           消失：addLog(..., ...optionalParams) 的声明被吞，而 :8561 的 `extraParams = optionalParams`
           就成了「未声明裸引用」候选。同理数字字面量 `1.5` 也不会走到这里（数字在 word 分支）。
           规则：点前一个字符仍是 `.` → 是展开语法的一部分，原样透传。 */
        if (i > 0 && src[i - 1] === ".") { code += c; prevSignificant = c; i++; continue; }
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
    "throw,true,try,typeof,var,void,while,with,yield,let,static,get,set,constructor," +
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
    /* 175-D6：跨站库快照的 gzip 编解码走浏览器内置 Web 流对象；缺失时 encode 回落 enc=raw（探针已覆盖回落）。 */
    "CompressionStream,DecompressionStream,TextEncoder,TextDecoder," +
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

  /* 噪音过滤（宽进严出的最后一道）——2.9.13（121 M3）整段重写：
     旧词表 ~60 词里 40+ 是 src 真实出现过的普通变量/字段/类名（tableholder/jdbstatic/
     ssni00947_sm_w/title/images/table/tabs/Btn/files_count/likes_count/pickcode/share_id…），
     审查方实测：它们「只在词表里」而 src 无对应声明，等于「删声明也全绿」的永久豁免。
     还有两条无条件结构豁免（≥20 字符、/Svg$/）同样能把真缺陷放掉。
     现在只保留**纯 HTML/CSS 属性词**（这些词在 HTML 模板串里被 scanLexical 当作标签名/属性名
     漏进 CODE，不是因为引用）：br/div/span/colspan/align/font/important/center/fixed/flex/none。
     其余一律走真实声明判定：src 里出现过的词必须有真实声明位置（或语法规则：window.X=、
     typeof 守卫、@require、rest 形参、.member、__publicField、$ 前缀）。
     颜色码（6 位十六进制）保留——它是 CSS 值不是标识符引用；_ 前缀保留——转译产物/私有约定。 */
  const NOISE = function (id) {
    if (/^_/.test(id)) return true;                                  /* 转译/私有 */
    if (/^_?[0-9a-f]{6}$/i.test(id)) return true;                    /* CSS 颜色码 */
    if (/^(?:br|div|span|colspan|align|font|important|center|fixed|flex|none)$/.test(id)) return true; /* 纯 HTML/CSS */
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

  /* U-1f（121 M2/M3 负对照）：三条被删的结构豁免各自放掉过的坏形态，现在必须被抓。
     ① M2：裸用 destroy —— src 里有 obj.destroy（memberNames 含 destroy），旧 `SCAN.memberNames.has(id)`
        短路放行；现在 memberNames 条件已删，裸 destroy 必报，this.destroy() 不报（成员访问）。
     ② M3-a：≥20 字符长名 —— 旧无条件豁免，现在必报。
     ③ M3-b：Svg$ 后缀名 —— 旧 /Svg$/ 无条件豁免，现在必报。
     ④ M3-c：旧词表里的真词 tableholder/jdbstatic/ssni00947_sm_w —— 旧词表豁免，现在必报。
     判定复用主流程（把坏样例当 CODE 跑同一套 idPosRe + NOISE + 规则），不是另写一套。 */
  {
    const probe = function (src) {
      const sc = scanLexical(src);
      const out = [];
      const re = /(?:^|[^\w$])([$A-Za-z_][\w$]*)/g;
      let mm;
      while ((mm = re.exec(sc.code))) {
        const id = mm[1];
        const lead = mm[0].length > id.length ? mm[0].charAt(0) : "";
        if (lead === ".") continue;
        if (NOISE(id) || /^\$/.test(id)) continue;
        out.push(id);
      }
      return out;
    };
    const r1 = probe("function fnX() { return destroy; }");
    const r1b = probe("function fnY() { this.destroy(); }");
    const r2 = probe("const u = abcdefghij0123456789XY;");
    const r3 = probe("const w = zzzSvg;");
    const r4 = probe("const v = tableholder + jdbstatic + ssni00947_sm_w;");
    const r5 = probe("function __probeC() { return destroy + saveList + toastr; }");
    const has = function (arr, id) { return arr.indexOf(id) >= 0; };
    if (has(r1, "destroy") && !has(r1b, "destroy")) ok("U-1f-M2", "裸 destroy 报、this.destroy() 不报（成员访问按语法剔除，memberNames 短路已删）");
    else no("U-1f-M2", "M2 坏样例判定失真（裸=" + r1.join(",") + " 成员=" + r1b.join(",") + "）");
    if (has(r2, "abcdefghij0123456789XY")) ok("U-1f-M3a", "≥20 字符长名不再豁免");
    else no("U-1f-M3a", "长度豁免仍在");
    if (has(r3, "zzzSvg")) ok("U-1f-M3b", "Svg$ 后缀不再豁免");
    else no("U-1f-M3b", "Svg$ 豁免仍在");
    if (has(r4, "tableholder") && has(r4, "jdbstatic") && has(r4, "ssni00947_sm_w")) ok("U-1f-M3c", "旧词表真词（tableholder/jdbstatic/ssni00947_sm_w）不再豁免");
    else no("U-1f-M3c", "词表仍豁免真词（probe=" + r4.join(",") + "）");
    if (has(r5, "destroy") && has(r5, "saveList") && has(r5, "toastr")) ok("U-1f-pB", "121 pB_member 坏样例 destroy/saveList/toastr 全报");
    else no("U-1f-pB", "121 pB_member 放行（probe=" + r5.join(",") + "）");
    /* U-1g（123 N-1 负对照）：定义位跳过必须按**名字精确下标**，不能按后视形状。
       旧 `^\s*\([^()]*\)\s*\{` 对 `return zzzE10(a)\n{ … }` 会把裸调用 zzzE10 误认成方法定义头而漏报。
       这里用与主循环同款的 methodDefPos 判定跑一遍坏样例与好样例。 */
    {
      const defPosOf = function (src) {
        const sc = scanLexical(src);
        const pos = new Set();
        const re = /(?:^|[,{;(\n])\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
        let mm;
        while ((mm = re.exec(sc.code))) pos.add(mm.index + mm[0].indexOf(mm[1]));
        return { code: sc.code, pos: pos };
      };
      const badDef = defPosOf("function __qE() { return zzzE10(a)\n{ var q = 1; } }");
      const goodDef = defPosOf("const objQ = { closeShow() { return 1; } };");
      const badPos = badDef.code.indexOf("zzzE10");
      const goodPos = goodDef.code.indexOf("closeShow");
      const badSkipped = badDef.pos.has(badPos);
      const goodSkipped = goodDef.pos.has(goodPos);
      if (!badSkipped && goodSkipped) ok("U-1g", "定义位按精确下标判定（裸调用 zzzE10 不再被后视形状吞掉 / 方法定义头 closeShow 仍跳过）");
      else no("U-1g", `定义位判定失真（zzzE10 skipped=${badSkipped}，closeShow skipped=${goodSkipped}）`);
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
  /* 123 N-1：定义位判定需要**名字的精确位置**，不能靠后视形状。 */
  const methodDefPos = new Set();
  while ((m = methodDefRe.exec(CODE))) {
    methodDefNames.add(m[1]);
    methodDefPos.add(m.index + m[0].indexOf(m[1]));
  }
  /* 2.9.13（121 M2 同根漏洞）：方法名不再进**文件级** declared——那是「某类有 destroy() 方法 →
     任何位置裸用 destroy 都放行」的另一种 memberNames 形态（审查方 pB_member 坏样例
     `return destroy + saveList + toastr` 里 destroy 正是从这里漏掉）。
     方法名是**类作用域**声明：只在所在类体内生效，且只对非 this. 形态（this.destroy 已按
     成员访问剔除）。类体用与 U-2 同款花括号配平切出（classList 在 U-2 块里，这里独立算）。 */
  const classSpans = []; /* { name, start, end, members:Set } */
  {
    const clsHead = /\bclass\s*(?:([A-Za-z_$][\w$]*)\s*)?(?:extends\s+([A-Za-z_$][\w$.]*)[\w$.]*)?\s*\{/g;
    let cm, anonSeq = 0;
    while ((cm = clsHead.exec(CODE))) {
      /* 2.9.13：也认匿名类 `window.X = class {` / `let X = class {`（gmHttp :5871、若干 IIFE 内类）——
         旧正则要求 class 后跟名字，匿名类的方法（gmRequest/post/postForm…）就没有类作用域 */
      const open = cm.index + cm[0].length - 1;
      let depth = 0, k = open, close = -1;
      while (k < CODE.length) {
        if (CODE[k] === "{") depth++;
        else if (CODE[k] === "}") { depth--; if (depth === 0) { close = k; break; } }
        k++;
      }
      if (close < 0) continue;
      classSpans.push({ name: cm[1] || ("__anon$" + (++anonSeq)), parent: cm[2] || null, start: open, end: close, members: new Set() });
    }
  }
  const classOfPos = function (pos) {
    /* 取最内层类（嵌套类少见，但取最小包含区间最稳妥） */
    let best = null;
    for (let ci = 0; ci < classSpans.length; ci++) {
      const c = classSpans[ci];
      if (pos >= c.start && pos <= c.end && (!best || (c.end - c.start) < (best.end - best.start))) best = c;
    }
    return best;
  };
  {
    /* 把每个方法定义名归入其所在类的 members（按定义位置找类） */
    let mm5;
    const mdRe2 = /(?:^|[,{;(\n])\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
    while ((mm5 = mdRe2.exec(CODE))) {
      const defPos = mm5.index + mm5[0].length;
      const cls = classOfPos(defPos);
      if (cls) cls.members.add(mm5[1]);
    }
  }
  const classScopedResolve = function (id, pos) {
    let cls = classOfPos(pos);
    while (cls) {
      if (cls.members.has(id)) return true;
      /* 继承链：父类方法沿 extends 传递（父类在本文件内时） */
      const parent = cls.parent;
      if (!parent) break;
      const pcl = classSpans.filter(function (c) { return c.name === parent; })[0];
      if (!pcl) break;
      cls = pcl;
    }
    return false;
  };
  SCAN.quotedKeys.forEach(function (k) { declared.add(k); });

  /* 2.9.13（121 M3 连带）：旧版这里手写 declared.add("layer") / declared.add("statusText")——
     审查方 M3 明令「词表只留纯 HTML/CSS 属性词，src 出现过的词改自动提取」。改为三条语法规则：
     ① \/window.X = …\u/ \u/unsafeWindow.X = …\u（含链式 unsafeWindow.X = window.X = …）是显式全局声明：
        gmHttp(:5871)/utils(:3512)/showImageViewer(:8168)/isFc2Page(:20903) 全是这种形态——
        本脚本设计上 window 挂载后裸读，是合法 JS，按语法识别而不是按名字豁免。
     ② typeof X !== "undefined" && X（clog :3526）是显式存在性守卫，裸读合法。
     ③ @require 引入的 CDN 库暴露的 window 全局（layer/lodash 等）：从元数据块文件名自动提取，
        不手写名字。 */
  const winDeclRe = /\b(?:unsafeWindow|window)\.\s*([A-Za-z_$][\w$]*)\s*=[^=]/g;
  let mWd;
  while ((mWd = winDeclRe.exec(S))) declared.add(mWd[1]);
  const typeofGuardRe = /typeof\s+([A-Za-z_$][\w$]*)\s*!==?\s*["']undefined["']/g;
  let mTg;
  while ((mTg = typeofGuardRe.exec(S))) declared.add(mTg[1]);
  const requireRe = /\/\/\s*@require\s+(\S+)/g;
  let mRq;
  while ((mRq = requireRe.exec(S))) {
    const base = mRq[1].split("/").pop().split("?")[0].replace(/\.min\.js$/, "").replace(/\.js$/, "");
    if (base) {
      declared.add(base);
      declared.add(base.replace(/[-_](\w)/g, function (_, c) { return c.toUpperCase(); }));
      declared.add(base.replace(/[-_](\w)/g, function (_, c) { return c.toUpperCase(); }).replace(/^(\w)/, function (c) { return c.toUpperCase(); }));
    }
  }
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
    /* 2.9.13（121 M2/M3 连带）：属性访问 `.name` / `this.name` 在语法上不是裸引用——
       idPosRe 的前导字符若是 `.`，就是成员访问。这是语法规则不是词表豁免：
       scanLexical 已把 obj.name 换成 `.§`，只有 this.X 保留原文（U-2 要用），
       所以这条实际只对 this.X 生效。旧实现用 SCAN.memberNames.has(id) 在**任何位置**
       放行同名裸词（`return destroy;` 只要某处有 obj.destroy 就被放行），那才是漏洞。 */
    const lead = mm4[0].length > id.length ? mm4[0].charAt(0) : "";
    if (lead === ".") continue;
    if (declared.has(id) || NOISE(id) || /^\$/.test(id)) continue;
    /* 2.9.13（121 M2/M3 归因收口）：**定义位不是引用**——标识符后面紧跟 \((…\)\s*\{ 的，
       是函数/方法/对象字面量方法定义头（closeShow@toast 对象字面量、各插件 handle() 等都从这里
       漏出）。if/for/while/switch/catch 后面也会跟 )\s*{ 但它们全是关键字（BUILTINS）。
       这是语法规则，与 U-2 的 methodDefRe/objMethodRe 同口径，不是词表。 */
    /* 123 N-1：旧实现用后视形状 `^\s*\([^()]*\)\s*\{` 猜定义位——合法 JS
       `function __qE() { return zzzE10(a)\n{ var q = 1; } }` 里 return 后跟 `(a)` 再换行接块，
       裸调用 zzzE10 被当成方法定义头漏报。改为查 methodDefPos（定义名精确下标）。 */
    const idPos = mm4.index + mm4[0].length - id.length;
    if (methodDefPos.has(idPos)) continue;
    const locals = fnLocalsFor(idPos);
    if (locals && locals.has(id)) continue;
    if (classScopedResolve(id, idPos)) continue;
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
     this.X( 调用按出现位置找到所属 class 块。
     2.9.13（121 M4）：主判定抽成 jvUnresolvedMemberCalls(CODE)，主流程与自证共用同一段代码。
     类内调用**只认本类 members**——旧判定 `!owner.members.has && !memberDefs.has` 的
     memberDefs 是全类成员并集，跨类调用永远放行（N9 自证当时是自己重写的逻辑，没调主判定）。
     memberDefs 只用于块外（函数/对象上下文）的 this 归属不明确这一种情况。 */
  const EXTERN_OK = new Set(["createElement", "querySelector", "querySelectorAll", "getElementById",
    "addEventListener", "removeEventListener", "appendChild", "removeChild", "insertBefore", "replaceChild",
    "contains", "closest", "getBoundingClientRect", "setAttribute", "getAttribute", "removeAttribute",
    "classList", "style", "textContent", "innerHTML", "insertAdjacentHTML", "dispatchEvent",
    "requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "setInterval", "clearInterval",
    "call", "apply", "bind", "then", "catch", "finally", "toString", "valueOf", "hasOwnProperty",
    "getItem", "setItem", "removeItem", "clear", "iterate", "keys", "log", "warn", "info", "error",
    "matchMedia", "getComputedStyle", "open", "close", "abort", "postMessage", "start", "stop"]);

  function jvUnresolvedMemberCalls(code) {
    let m;
    const classList = [];
    /* 123 N-2：旧 classRe 只认具名类——src:5871 `new class {`（gmHttp）、src:8232
       `window.ImageHoverPreview = class {` 的匿名类体落不进 classList，其 this.X() 全走全局并集放行。
       改为类名可选，匿名类记 __anon$N（与 U-1 的 clsHead 同口径）。 */
    const classRe = /\bclass\s*(?:([A-Za-z_$][\w$]*)\s*)?(?:extends\s+([A-Za-z_$][\w$]*)[\w$.]*)?\s*\{/g;
    let anonSeq = 0;
    while ((m = classRe.exec(code))) {
      if (!m[1]) m[1] = "__anon$" + (++anonSeq);
      const start = m.index + m[0].length - 1;
      let depth = 0, i = start;
      while (i < code.length) {
        if (code[i] === "{") depth++;
        else if (code[i] === "}") { depth--; if (depth === 0) break; }
        i++;
      }
      const body = code.slice(start, i);
      const members = new Set();
      let mm;
      /* 123 N-3：三条正则旧以 `\n` 开头——单行类体 `class A extends B { run() { this.bar(); } }`
         （父类方法）收不到成员而假红。改以 `^|[{;}\n]` 起头（与 U-1 的 methodDefRe 同口径）。 */
      const methodRe = /(?:^|[{;}])\s*(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
      while ((mm = methodRe.exec(body))) members.add(mm[1]);
      const fieldRe = /(?:^|[{;}])\s*(?:static\s+)?([A-Za-z_$][\w$]*)\s*(?::\s*[^=;\n]+)?=[^=]/g;
      while ((mm = fieldRe.exec(body))) members.add(mm[1]);
      const shortFnRe = /(?:^|[{;}])\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(([^()]*)\)\s*\{/g;
      while ((mm = shortFnRe.exec(body))) members.add(mm[1]);
      /* 123 N-2：匿名类（gmHttp :5871、ImageHoverPreview :8232）在 constructor 里以
         `this._cancelMoveFrame = function…` / 箭头函数动态挂方法（src:8253/:8258），须归入本类 members。 */
      const dynInClass = /\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+function|function|\((?:[^()]*)\)\s*=>|\w+\s*=>)/g;
      while ((mm = dynInClass.exec(body))) members.add(mm[1]);
      classList.push({ name: m[1], parent: m[2] || null, start: start, end: i, members: members });
    }
    /* 2.9.13（121 M4 首次全量跑红的归因结果）：164 处全是 *Plugin 子类调 BasePlugin 的方法
       （getBean/getSelector/getPageInfo/getBoxCarInfo…，定义在 BasePlugin :8936-9106）。
       继承链在**本文件内**，按 121 §4.3「含继承链不在本文件时的显式白名单」——在文件内的
       就不该走白名单，必须解析 extends。父类成员沿链传递并入子类 members（带环保护）。
       父类不在本文件（如 extends HTMLElement）时 parent 找不到 → 不并入，调用走原判定。 */
    const byName = new Map();
    classList.forEach(function (c) { byName.set(c.name, c); });
    function closureOf(c, seen) {
      if (seen.has(c.name)) return;
      seen.add(c.name);
      if (c.parent && byName.has(c.parent)) {
        closureOf(byName.get(c.parent), seen);
        byName.get(c.parent).members.forEach(function (n) { c.members.add(n); });
      }
    }
    classList.forEach(function (c) { closureOf(c, new Set()); });
    /* 全局方法表（this 归属不明确的来源）：对象字面量/普通函数/const fn/原型/动态挂载 */
    const memberDefs = new Set();
    const objMethodRe = /(?:[,{]\s*\n|\n\s+|\{\s*)(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^()]*\)\s*\{/g;
    while ((m = objMethodRe.exec(code))) memberDefs.add(m[1]);
    const plainFnRe = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g;
    while ((m = plainFnRe.exec(code))) memberDefs.add(m[1]);
    const constFnRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function|\([^)]*\)\s*=>|\w+\s*=>)/g;
    while ((m = constFnRe.exec(code))) memberDefs.add(m[1]);
    const protoRe = /([A-Za-z_$][\w$]*)\.prototype\.([A-Za-z_$][\w$]*)\s*=/g;
    while ((m = protoRe.exec(code))) memberDefs.add(m[2]);
    const dynRe = /(?:this|__sm|sm|self)\s*\.\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+function|\w+\s*=>|function)/g;
    while ((m = dynRe.exec(code))) memberDefs.add(m[1]);
    const objPropFn = /([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?function\s*\(/g;
    while ((m = objPropFn.exec(code))) memberDefs.add(m[1]);

    const memberCallRe = /\bthis\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g;
    const callSites = [];
    const callNames = new Set();
    while ((m = memberCallRe.exec(code))) { callNames.add(m[1]); callSites.push({ name: m[1], pos: m.index }); }
    const classOf = function (pos) {
      for (let ci = 0; ci < classList.length; ci++) if (pos >= classList[ci].start && pos <= classList[ci].end) return classList[ci];
      return null;
    };
    const unresolved = [];
    callSites.forEach(function (cs) {
      if (EXTERN_OK.has(cs.name)) return;
      const owner = classOf(cs.pos);
      if (owner) {
        if (!owner.members.has(cs.name)) unresolved.push(cs.name + "@" + owner.name);
      } else if (!memberDefs.has(cs.name)) {
        unresolved.push(cs.name + "@?");
      }
    });
    return { unresolved: unresolved, classList: classList, memberDefs: memberDefs, callNames: callNames };
  }

  const U2 = jvUnresolvedMemberCalls(CODE);
  const unresolved = U2.unresolved;
  const unresolvedNames = Array.from(new Set(unresolved.map(function (u) { return u.split("@")[0]; })));
  unresolvedNames.sort();

  if (unresolved.length === 0) {
    ok("U-2", `成员配对 0 缺失（${U2.classList.length} 个 class 块分组 / 全局表 ${U2.memberDefs.size} 项 / this.X( 调用 ${U2.callNames.size} 种）`);
  } else {
    no("U-2", `×${unresolved.length} 个 this.X( 目标查无定义：${unresolved.slice(0, 10).join(", ")}`);
  }

  /* U-2b（119 N9 自证 → 121 M4 改为调用主判定）：A 类调用 B 类同名方法必须被抓。
     121 实测 pC_crossclass 副本全绿——旧自证自写 n9Classes 判定，主判定一字未动。 */
  {
    const n9 = jvUnresolvedMemberCalls("class A { run() { this.destroy(); } } class B { destroy() { ok1(); } }");
    if (n9.unresolved.indexOf("destroy@A") >= 0 && n9.unresolved.indexOf("destroy@B") < 0) {
      ok("U-2b", "A 类调 B 类同名方法被抓（主判定：destroy@A 命中、destroy@B 不误报）");
    } else {
      no("U-2b", "主判定 class 分组失效（unresolved=[" + n9.unresolved.join(",") + "]）");
    }
  }
  /* U-2c（121 M4 审查方原样坏样例）：`class __ProbeA1 { run1() { this.zzMethod(); } } class __ProbeB1 { zzMethod() { return 1; } }` */
  {
    const p = jvUnresolvedMemberCalls("class __ProbeA1 { run1() { this.zzMethod(); } } class __ProbeB1 { zzMethod() { return 1; } }");
    if (p.unresolved.indexOf("zzMethod@__ProbeA1") >= 0) ok("U-2c", "121 pC_crossclass 坏样例被主判定抓红（zzMethod@__ProbeA1）");
    else no("U-2c", "121 pC_crossclass 坏样例放行（unresolved=[" + p.unresolved.join(",") + "]）");
  }
  /* U-2d：主判定仍保留对 G2 回归的判别力（HEAD 副本场景：this.measurePreview() 无定义） */
  {
    const g = jvUnresolvedMemberCalls("class X { handle() { this._previewSize = this.measurePreview(); } }");
    if (g.unresolved.indexOf("measurePreview@X") >= 0) ok("U-2d", "G2 形态 this.measurePreview() 仍被主判定抓红");
    else no("U-2d", "G2 形态放行（unresolved=[" + g.unresolved.join(",") + "]）");
  }
  /* U-2e（121 M4 extends 解析的负对照）：extends 并入父类成员后，子类调「父类也没有」的方法仍必须红；
     兄弟类同名方法不得经继承并入（A extends Base，B 有 foo，A 调 this.foo() 必红）。 */
  {
    const e = jvUnresolvedMemberCalls("class Base {\n  bar() {}\n}\nclass A extends Base {\n  run() { this.bar(); this.foo(); }\n}\nclass B {\n  foo() {}\n}");
    if (e.unresolved.indexOf("foo@A") >= 0 && e.unresolved.indexOf("bar@A") < 0) ok("U-2e", "extends 并入父类成员（bar@A 放行）但兄弟类同名不放行（foo@A 红）");
    else no("U-2e", "extends 解析口子过宽或失效（unresolved=[" + e.unresolved.join(",") + "]）");
  }
  /* U-2f（123 N-2 自证）：匿名类 `new class { … }` 内 this.X() 必须按类作用域判定——
     同名方法定义在**别的类**里不得放行；constructor 内 this.x = 箭头函数 动态挂载须被认作本类成员。 */
  {
    const n2 = jvUnresolvedMemberCalls("window.__probeN2 = new class { constructor() { this.boundEnter = (e) => e; } run2() { this.boundEnter(1); this.zzOnlyInOther(); } };\nclass __ProbeN2Host { zzOnlyInOther() { return 1; } }");
    const u = n2.unresolved.map(function (s) { return s.replace(/@__anon\$\d+$/, "@__anon$"); });
    if (u.indexOf("zzOnlyInOther@__anon$") >= 0 && u.indexOf("boundEnter@__anon$") < 0) ok("U-2f", "匿名类按类作用域判定（zzOnlyInOther 红 / 动态挂载 boundEnter 放行）");
    else no("U-2f", "匿名类判定失效（unresolved=[" + u.join(",") + "]）");
  }
  /* U-2g（123 N-3 自证）：单行类体的父类方法调用不得假红；父类没有的方法仍红。 */
  {
    const p4 = jvUnresolvedMemberCalls("class __ProbeBase4 { bar4() {} } class __ProbeA4 extends __ProbeBase4 { run() { this.bar4(); this.no4(); } }");
    if (p4.unresolved.indexOf("bar4@__ProbeA4") < 0 && p4.unresolved.indexOf("no4@__ProbeA4") >= 0) ok("U-2g", "单行类体父类方法不假红（bar4 放行）且未定义方法仍红（no4）");
    else no("U-2g", "单行类体成员收集失效（unresolved=[" + p4.unresolved.join(",") + "]）");
  }

  const mDef = U2.memberDefs.has("measurePreview") || U2.classList.some(function (c) { return c.members.has("measurePreview"); });
  const mUse = (CODE.match(/measurePreview/g) || []).length;
  if (mDef || mUse === 0) ok("U-2a", `measurePreview ${mDef ? "有定义" : "零引用"}（G2 已修）`);
  else no("U-2a", `measurePreview 被调用 ×${mUse} 但无定义（G2 回归）`);
}

/* ---------- U-3 沙箱禁补全局 ---------- */
console.log("== U-3 沙箱禁补全局（117 G7 ③：new Function 沙箱前缀必须来自 src 真实切片或测试桩） ==");
{
  /* 123 N-5：旧实现扫 __dirname 下任意 .js（含 tests/_* 冻结副本与 dump 文件，104 个 9.58MB）。
     只扫门文件 verify_*.js，与全量门运行器同口径。 */
  const testFiles = fs.readdirSync(TESTS_DIR).filter(function (f) { return /^verify_.*\.js$/.test(f) && f !== "verify_v2911_undef_gate.js"; });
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
        /* 123 N-5：旧 isStub 第三分支 `/^[a-z][A-Za-z0-9]*$/` 让任何全小写名（如 `jvSyncMerge` 伪装的
           `jvsync`) 直接豁免——口子过宽。改为：全小写名**仅在测试文件自身有 const/let/var/function
           声明**时才算局部变量；否则不豁免。下划线桩与非 JV_ 全大写缩写的判据不变。 */
        const declaredInTest = new RegExp("\\b(?:const|let|var|function)\\s+" + name.replace(/\$/g, "\\$") + "\\b").test(t);
        const isStub = /^(?:__|_)/.test(name) || (/^[A-Z][A-Z0-9_]{0,7}$/.test(name) && !/^JV_/.test(name)) || (/^[a-z][A-Za-z0-9]*$/.test(name) && declaredInTest);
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
    const g3DeclaredInTest = /\b(?:const|let|var|function)\s+JV_SYNC_PREFIX\b/.test(g3FakeTest);
    const g3IsStub = /^(?:__|_)/.test(g3Name) || (/^[A-Z][A-Z0-9_]{0,7}$/.test(g3Name) && !/^JV_/.test(g3Name)) || (/^[a-z][A-Za-z0-9]*$/.test(g3Name) && g3DeclaredInTest);
    const g3Viol = g3DeclaredNames.indexOf(g3Name) >= 0 && !g3InSrc && !g3IsStub;
    if (g3Viol) ok("U-4c", `G3 坏样例命中沙箱补全局 JV_SYNC_PREFIX（inSrc(对 CODE)=${g3InSrc}，JV_ 前缀不被桩形态豁免，检测器有效）`);
    else no("U-4c", `G3 坏样例未命中（检测器无效！inSrc=${g3InSrc} isStub=${g3IsStub}）`);
  }
}

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail > 0 ? 1 : 0);
