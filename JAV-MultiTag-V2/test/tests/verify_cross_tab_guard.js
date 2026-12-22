/* tests/verify_cross_tab_guard.js —— 批次1「斩环六项」静态门（gate 自建，t4 / attempt 641ee693）
 *
 * 定位：锁**语义**，不锁字形。
 *   守卫的本质是「document.hidden 判定 → 隐藏期跳过重活」，不是只认某一种 if 写法；
 *   合并窗口的本质是「清旧定时器 + 设新定时器成对 + flush 时清标记」，不是只认 300 这个字面量；
 *   入口短路的本质是「隐藏时提前返回」，写成 return undefined / return null / 反向 if(!hidden){重活}
 *   都可以，门按语义等价判定。
 *   → 因此 implementer 用「独立函数 + Promise 链」「flag + 定时器」「反向早退」等等价写法，本门都放行；
 *     门只抓「守卫没写 / 写错位置 / 隐藏期偷偷跑重活 / 暂存了却没人消费」这类语义走样。
 *
 * 依据：notes/V0.01/079 §3.1 六项 + 任务卡 t4 七条必须覆盖 + 组长 m（版本裁定 / 语义门裁定）。
 *
 * 用法：
 *   node tests/verify_cross_tab_guard.js              正向（对真实 src），exit 0=全 PASS，1=有 FAIL，2=定位失败
 *   node tests/verify_cross_tab_guard.js --neg        负向（对真实 src 删守卫，要求先全绿）
 *   node tests/verify_cross_tab_guard.js --fixture    自证（内存夹具，三种等价写法都必须全绿 + 变异必须变红）
 *   node tests/verify_cross_tab_guard.js --list       只列断言标题
 *
 * 只读 src、零第三方依赖、不写任何文件；静态门不替代真机（notes/V0.01/079 §4.3）。
 */
"use strict";
const fs = require("fs");
const path = require("path");

const DEFAULT_SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
/* --src=<path> / JV_GATE_SRC：对指定实现跑同一套断言（用于对沙箱实现、变异体做交叉验证。
   默认永远是仓内 src/，这样「未施工 src 如实红」的口径不会被参数悄悄绕过）。 */
function pickSrc() {
  var argv = process.argv.slice(2);
  for (var i = 0; i < argv.length; i++) {
    if (argv[i].indexOf("--src=") === 0) {
      var v = argv[i].slice(6);
      return path.isAbsolute(v) ? v : path.resolve(process.cwd(), v);
    }
  }
  return process.env.JV_GATE_SRC ? path.resolve(process.env.JV_GATE_SRC) : DEFAULT_SRC;
}
const SRC = pickSrc();
const RAW = fs.readFileSync(SRC, "utf8");
const BT = "\u0060";

/* ============================ 通用源码工具 ============================ */

function skipNoise(t, i) {
  var c = t[i];
  if (c === "/" && t[i + 1] === "/") { var e = t.indexOf("\n", i); return e < 0 ? t.length : e; }
  if (c === "/" && t[i + 1] === "*") { var e2 = t.indexOf("*/", i + 2); return e2 < 0 ? t.length : e2 + 2; }
  return i;
}
function skipString(t, i) {
  var q = t[i], j = i + 1;
  while (j < t.length) {
    if (t[j] === "\\") { j += 2; continue; }
    if (t[j] === q) return j + 1;
    j++;
  }
  return j;
}
function braceEnd(t, open) {
  var depth = 0, i = open, n = t.length;
  while (i < n) {
    var c = t[i];
    if (c === "/" && (t[i + 1] === "/" || t[i + 1] === "*")) { i = skipNoise(t, i); continue; }
    if (c === '"' || c === "'" || c === BT) { i = skipString(t, i); continue; }
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return i; }
    i++;
  }
  return -1;
}
function parenEnd(t, open) {
  var depth = 0, i = open, n = t.length;
  while (i < n) {
    var c = t[i];
    if (c === "/" && (t[i + 1] === "/" || t[i + 1] === "*")) { i = skipNoise(t, i); continue; }
    if (c === '"' || c === "'" || c === BT) { i = skipString(t, i); continue; }
    if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return i; }
    i++;
  }
  return -1;
}
/* 语句结束位置（不含）：顶层 ; 或闭合括号 */
function statementEnd(t, i) {
  var depth = 0, j = i, n = t.length;
  while (j < n) {
    var c = t[j];
    if (c === "/" && (t[j + 1] === "/" || t[j + 1] === "*")) { j = skipNoise(t, j); continue; }
    if (c === '"' || c === "'" || c === BT) { j = skipString(t, j); continue; }
    if (c === "{" || c === "(" || c === "[") depth++;
    else if (c === "}" || c === ")" || c === "]") { if (depth === 0) return j; depth--; }
    else if (c === ";" && depth === 0) return j;
    j++;
  }
  return j;
}
function lineNo(t, idx) { var n = 1; for (var i = 0; i < idx && i < t.length; i++) if (t.charCodeAt(i) === 10) n++; return n; }

function fnRange(t, name) {
  var re = new RegExp("(?:^|[^\\w$.])((?:async\\s+)?function\\s+" + name + "\\s*\\()", "m");
  var m = re.exec(t);
  if (!m) return null;
  var start = m.index + (m[0].length - m[1].length);
  var pOpen = t.indexOf("(", start), pEnd = parenEnd(t, pOpen);
  if (pEnd < 0) return null;
  var bOpen = t.indexOf("{", pEnd), bEnd = braceEnd(t, bOpen);
  if (bOpen < 0 || bEnd < 0) return null;
  return { start: start, bodyStart: bOpen, bodyEnd: bEnd, end: bEnd + 1, text: t.slice(start, bEnd + 1), body: t.slice(bOpen + 1, bEnd) };
}
/* 224 批 A-1（2026-12-13）：jvRescan 在 test.9 拆成「外壳单飞闸 + jvRescanCore 原函数体」，
   项⑥ 的隐藏期降频逻辑原样搬进 Core。本门只锁语义（全量兜底扫描在 hidden 期放宽间隔），
   不锁外壳改名，故统一从本函数取「真正的扫描函数体」：优先 Core，找不到再回退旧名。 */
function scanRange(t) {
  return fnRange(t, "jvRescanCore") || fnRange(t, "jvRescan");
}
/* 紧跟 idx 的「函数表达式 / 箭头函数」函数体（只在紧邻位置找，绝不向后全文搜索，
   否则会误把文件里更靠后的某个 function 当成处理器体） */
function fnAt(t, idx) {
  var i = idx;
  while (i < t.length && /[\s,(]/.test(t[i])) i++;
  var rest = t.slice(i);
  var m = /^(?:async\s+)?function\s*[A-Za-z_$]*\s*\(/.exec(rest);
  if (m) {
    var pOpen = i + m[0].length - 1, pEnd = parenEnd(t, pOpen);
    if (pEnd < 0) return null;
    var bOpen = t.indexOf("{", pEnd), bEnd = braceEnd(t, bOpen);
    if (bOpen > 0 && bEnd > bOpen) return { start: i, bodyStart: bOpen, bodyEnd: bEnd, end: bEnd + 1, body: t.slice(bOpen + 1, bEnd) };
    return null;
  }
  var arrow = /^(?:async\s*)?(?:\([^()]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{/.exec(rest);
  if (arrow) {
    var b0 = i + arrow[0].length - 1, b1 = braceEnd(t, b0);
    if (b1 > b0) return { start: i, bodyStart: b0, bodyEnd: b1, end: b1 + 1, body: t.slice(b0 + 1, b1) };
  }
  return null;
}

/* if 语句两支：cond / thenArm / elseArm（{...} 与单语句都支持） */
function arms(t, ifStart) {
  var pOpen = t.indexOf("(", ifStart);
  if (pOpen < 0) return null;
  var pEnd = parenEnd(t, pOpen);
  if (pEnd < 0) return null;
  var cond = t.slice(pOpen + 1, pEnd);
  var j = pEnd + 1;
  while (j < t.length && /\s/.test(t[j])) j++;
  var tS, tE, tA;
  if (t[j] === "{") { var b = braceEnd(t, j); if (b < 0) return null; tS = j; tE = b + 1; tA = t.slice(j + 1, b); }
  else { var e = statementEnd(t, j); tS = j; tE = e + 1; tA = t.slice(j, e); }
  var k = tE;
  while (k < t.length && /\s/.test(t[k])) k++;
  var eA = null;
  if (t.startsWith("else", k)) {
    var m2 = k + 4;
    while (m2 < t.length && /\s/.test(t[m2])) m2++;
    if (t[m2] === "{") { var b2 = braceEnd(t, m2); eA = t.slice(m2 + 1, b2); }
    else { var e2 = statementEnd(t, m2); eA = t.slice(m2, e2); }
  }
  return { cond: cond, thenArm: tA, elseArm: eA, thenStart: tS, thenEnd: tE };
}

var HIDDEN_RE = /(^|[^!])document\s*\.\s*hidden|document\s*\.\s*visibilityState\s*===?\s*["']hidden["']|document\s*\.\s*visibilityState\s*!==?\s*["']visible["']/;
var VISIBLE_RE = /!\s*document\s*\.\s*hidden|["']visible["']\s*===?\s*document\s*\.\s*visibilityState|document\s*\.\s*visibilityState\s*===?\s*["']visible["']/;
/* 条件语义分类：把「隐藏」与「可见」两种写法归一，不锁具体比较符 */
function classifyCond(cond) {
  var c = String(cond || "").replace(/\s+/g, "");
  if (/^!\(?document\.hidden\)?$/.test(c) || /(["'])visible\1===?document\.visibilityState/.test(c) || /document\.visibilityState===?(["'])visible\1/.test(c)) return "visible";
  if (/(^|[^!])document\.hidden/.test(c) || /document\.visibilityState===?(["'])hidden\1/.test(c) || /document\.visibilityState!==?(["'])visible\1/.test(c)) return "hidden";
  return "other";
}

/* 枚举 [start,end) 内所有 if 分支，返回 {at, kind:"then"|"else", cond, arm, armStart, armEnd} */
function ifBranchesIn(t, start, end) {
  var out = [], i = start;
  while (i < end) {
    var c = t[i];
    if (c === "/" && (t[i + 1] === "/" || t[i + 1] === "*")) { i = skipNoise(t, i); continue; }
    if (c === '"' || c === "'" || c === BT) { i = skipString(t, i); continue; }
    if (t.startsWith("if", i) && !/[\w$]/.test(t[i - 1] || "") && !/[\w$]/.test(t[i + 2] || "")) {
      var a = arms(t, i);
      if (a) {
        out.push({ at: i, kind: "then", cond: a.cond, arm: a.thenArm, armStart: a.thenStart, armEnd: a.thenEnd });
        if (a.elseArm !== null) out.push({ at: i, kind: "else", cond: a.cond, arm: a.elseArm, armStart: a.thenEnd, armEnd: a.thenEnd + 1 });
        i = a.thenStart > i ? a.thenStart : i + 1;
        continue;
      }
    }
    i++;
  }
  return out;
}

function hasExit(arm) { return /(^|[^\w$.])(return|continue|break)\b/.test(arm || ""); }

/* 隐藏侧分支：三种等价写法都认
     a) if (document.hidden) { 暂存; return; }      —— 早退式
     b) if (document.hidden) { 暂存 } else { 重活 }  —— 分支跳过式
     c) if (!document.hidden) { 重活 } else { 暂存 } —— 反向式（隐藏侧 = else）
   返回隐藏侧那一支，供「隐藏期不许跑重活」的切片断言使用。 */
function hiddenSide(t, start, end) {
  var bs = ifBranchesIn(t, start, end);
  for (var i = 0; i < bs.length; i++) {
    var b = bs[i];
    if (b.kind === "then" && classifyCond(b.cond) === "hidden") return b;
  }
  for (var j = 0; j < bs.length; j++) {
    var c = bs[j];
    if (c.kind === "else" && classifyCond(c.cond) === "visible") return { kind: "else", cond: c.cond, arm: c.arm, at: c.at, armStart: c.armStart, armEnd: c.armEnd };
  }
  return null;
}
/* 所有隐藏侧区间（剥掉后仍应保留重活主路径） */
function hiddenRanges(t, start, end) {
  var out = [], bs = ifBranchesIn(t, start, end);
  bs.forEach(function (b) {
    if (b.kind === "then" && classifyCond(b.cond) === "hidden") out.push([b.armStart, b.armEnd]);
    if (b.kind === "else" && classifyCond(b.cond) === "visible") out.push([b.armStart, b.armEnd]);
  });
  return out;
}
function blankRanges(t, ranges) {
  var arr = t.split("");
  ranges.forEach(function (r) {
    for (var i = r[0]; i < Math.min(r[1], arr.length); i++) if (arr[i] !== "\n") arr[i] = " ";
  });
  return arr.join("");
}

/* 剥注释（保持长度与换行不变，索引可直接复用）：判断「有没有某个行为」时，
   注释里出现关键字不算数。t11 复核发现 E3/D6/D3 用 indexOf 时没剥注释，
   实现里写一句含 "doFilter" 的注释就能蒙混 —— 属形状锁，已统一改用本函数。 */
function stripComments(t) {
  var out = t.split(""), i = 0, n = t.length, k;
  while (i < n) {
    var c = t[i];
    if (c === "/" && t[i + 1] === "/") {
      var e = t.indexOf("\n", i); if (e < 0) e = n;
      for (k = i; k < e; k++) out[k] = " ";
      i = e; continue;
    }
    if (c === "/" && t[i + 1] === "*") {
      var e2 = t.indexOf("*/", i + 2); e2 = e2 < 0 ? n : e2 + 2;
      for (k = i; k < e2; k++) if (out[k] !== "\n") out[k] = " ";
      i = e2; continue;
    }
    if (c === '"' || c === "'" || c === BT) { i = skipString(t, i); continue; }
    i++;
  }
  return out.join("");
}
/* 语义判定一律用它：先剥注释再找关键字 */
function nc(s) { return stripComments(String(s || "")); }

function countRe(t, re) { return (t.match(re) || []).length; }

/* 常量数值表：const NAME = 数字 */
function constTable(t) {
  var map = {}, re = /const\s+([A-Za-z_$][\w$]*)\s*=\s*(\d+)\s*;/g, m;
  while ((m = re.exec(t))) map[m[1]] = parseInt(m[2], 10);
  return map;
}
function parseMs(expr, tbl) {
  if (!expr) return -1;
  var m = /(\d+)/.exec(expr);
  if (m) return parseInt(m[1], 10);
  var id = /[A-Za-z_$][\w$]*/.exec(expr);
  if (id && tbl && tbl[id[0]] !== undefined) return tbl[id[0]];
  return -1;
}

/* 广播接收端整体 */
function receiverRange(t) {
  var re = /new\s+BroadcastChannel\(\s*["']jhs-channel["']\s*\)\s*\.\s*addEventListener\(\s*["']message["']/;
  var m = re.exec(t);
  if (!m) return null;
  var f = fnAt(t, m.index + m[0].length);
  return f ? { start: m.index, bodyStart: f.bodyStart, body: f.body, text: t.slice(m.index, f.end) } : null;
}

/* visibilitychange 处理器（含「注册的是具名函数」的反解引用） */
function visibilityHandlers(t) {
  var out = [], re = /addEventListener\(\s*["']visibilitychange["']/gi, m;
  while ((m = re.exec(t))) {
    var after = t.slice(m.index, m.index + 400);
    var named = /["'][^"']*["']\s*,\s*([A-Za-z_$][\w$]*)\s*[,)]/.exec(after);
    var body = null, bodyStart = -1;
    if (named) { var fr = fnRange(t, named[1]); if (fr) { body = fr.body; bodyStart = fr.bodyStart; } }
    if (body === null) {
      var f = fnAt(t, m.index + m[0].length);
      if (f) { body = f.body; bodyStart = f.bodyStart; }
    }
    if (body !== null) out.push({ at: m.index, line: lineNo(t, m.index), body: body, bodyStart: bodyStart });
  }
  return out;
}

/* 名字解析：某段代码里**直接调用**（name(...)）的本文件具名函数。
   注意：这里只收「直接调用」——把函数名当参数传出去（setTimeout(fn, 300)）不算，
   那条路径由 indirect 判定单独负责；否则「A 被调用 → A 的重活算作 B 的证据」
   会把「B 的调用被删」误判为通过（t10 的 L8 漏洞就是这么漏的）。 */
function calledFnBodies(t, seg) {
  var names = {}, re = /(?:^|[^\w$.\]'"])([A-Za-z_$][\w$]*)\s*\(/g, m;
  while ((m = re.exec(seg))) names[m[1]] = 1;
  var bodies = [];
  Object.keys(names).forEach(function (n) {
    var fr = fnRange(t, n);
    if (fr) bodies.push({ name: n, body: fr.body });
  });
  return bodies;
}
/* 某段代码「可达」的本文件函数：直接调用 + 作为回调传出去（setTimeout(fn, 300) / .then(fn)）。
   项③ 的 flush 用这条：回调被定时器/微任务真正执行，算数。项① 的补跑判定不许用它，
   因为「传出去的回调」不等于「切回处理器真的走了补跑那条路」（t10 L8）。 */
function reachableFnBodies(t, seg) {
  var names = {}, m;
  var re1 = /(?:^|[^\w$.\]'"])([A-Za-z_$][\w$]*)\s*\(/g;
  while ((m = re1.exec(seg))) names[m[1]] = 1;
  var re2 = /(?:^|[^\w$.])([A-Za-z_$][\w$]*)(?=\s*[,)])/g;
  while ((m = re2.exec(seg))) names[m[1]] = 1;
  var out = [];
  Object.keys(names).forEach(function (n) { var fr = fnRange(t, n); if (fr) out.push({ name: n, body: fr.body, start: fr.bodyStart + 1 }); });
  return out;
}
/* 定时器回调体：从 doFilter 位置向前找最近的 setTimeout/setInterval 内联回调块。
   用于判定「清句柄」到底发生在**这不是 one 次定时任务的回调里**，而不是别处的排队前清理。 */
function timerCallbackAround(t, absIdx, lowerBound) {
  var from = absIdx, tries = 0;
  while (tries < 6) {
    tries++;
    var re = /(?:setTimeout|setInterval)\s*\(/g, best = -1, m;
    re.lastIndex = lowerBound;
    while ((m = re.exec(t)) && m.index < absIdx) best = m.index;
    if (best < 0 || best < lowerBound) return null;
    var braceOpen = -1, j = best;
    var fnM = /(?:function\s*[A-Za-z_$]*|\((?=[^)]*\)\s*=>))/.exec(t.slice(best));
    var arrow = t.indexOf("=>", best);
    if (fnM && fnM.index < 400) {
      braceOpen = t.indexOf("{", best + fnM.index);
    } else if (arrow > 0 && arrow < absIdx) {
      braceOpen = t.indexOf("{", arrow);
    }
    if (braceOpen > 0 && braceOpen < absIdx) {
      var bEnd = braceEnd(t, braceOpen);
      if (bEnd > absIdx) return { start: braceOpen + 1, end: bEnd };
    }
    from = best;
    absIdx = best;
  }
  return null;
}
/* 某段代码里**直接调用**了哪些本文件具名函数（只返回名字） */
function directCalls(t, seg) {
  var out = [], re = /(?:^|[^\w$.\]'"])([A-Za-z_$][\w$]*)\s*\(/g, m;
  while ((m = re.exec(seg))) { if (fnRange(t, m[1])) out.push(m[1]); }
  return out;
}
/* 某段代码里**直接调用**且函数体满足 pred 的函数（默认 pred = 写库） */
function directCallWriters(t, seg, pred) {
  /* V2.9.4 返工（审查方阻断3）：远端合并与补跑不再各处裸写 setItem，改调 jvReplaceCarListCore
     （写库 + revision bump + 缓存回填 + 跨 origin 失效统一在一处）。写库判据因此扩成三个入口之一。 */
var p = pred || function (body) { return /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(body); };
  var hits = [];
  directCalls(t, seg).forEach(function (n) {
    var fr = fnRange(t, n);
    if (fr && p(fr.body)) hits.push({ name: n, body: fr.body });
  });
  return hits;
}
/* 该段文本里是否**读取**了某变量（出现但后面紧跟 = 的是纯写入/定义，不算读） */
function hasRead(text, name) {
  if (!name) return false;
  var esc = name.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var re = new RegExp("(^|[^\\w$.])" + esc + "(?![\\w$])(?!\\s*=(?!=))", "g");
  return re.test(text);
}
/* 变量/字段「被真正读取」的位置：排除纯写入与定义处，用来断言「置了标记却没人读」（t10 L11） */
function consumerSites(t, name, excludeRanges) {
  var esc = name.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var re = new RegExp(esc, "g"), sites = [], m;
  while ((m = re.exec(t))) {
    var idx = m.index, skipped = false;
    (excludeRanges || []).forEach(function (r) { if (idx >= r[0] && idx < r[1]) skipped = true; });
    if (skipped) continue;
    var rest = t.slice(idx + name.length);
    if (/^\s*(\+\+|--)/.test(rest)) { sites.push({ idx: idx, read: true }); continue; }
    if (/^\s*=(?!=)/.test(rest)) {
      var stmtEnd = statementEnd(t, idx);
      var stmt = t.slice(idx + name.length, stmtEnd);
      sites.push({ idx: idx, read: stmt.indexOf(name) >= 0 });
      continue;
    }
    var before = t.slice(Math.max(0, idx - 24), idx);
    var inCond = /(if|while|for|return)\s*\(?\s*$/.test(before) || /[!&|?:]\s*$/.test(before);
    sites.push({ idx: idx, read: inCond || true });
  }
  return sites;
}

/* DUP 区块（切片白名单边界） */
function dupBlock(t) {
  var s = t.indexOf("// ===== V2-EMBY-DUP-START =====");
  var e = t.indexOf("// ===== V2-EMBY-DUP-END =====");
  if (s < 0 || e < 0) return null;
  return { start: s, end: e, text: t.slice(s, e) };
}

/* 外部具名函数集合（区块内定义之外的所有顶层 function 声明） */
function externalFnNames(t, block) {
  var set = {}, re = /(?:^|\n)(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g, m;
  while ((m = re.exec(t))) {
    if (block && m.index >= block.start && m.index < block.end) continue;
    set[m[1]] = 1;
  }
  return set;
}

var JS_BUILTINS = {};
("Object Array String Number Boolean Math JSON Date RegExp Error TypeError Promise Map Set WeakMap WeakSet Symbol BigInt Proxy Reflect Intl console setTimeout clearTimeout setInterval clearInterval queueMicrotask requestAnimationFrame cancelAnimationFrame encodeURIComponent decodeURIComponent encodeURI decodeURI parseInt parseFloat isNaN isFinite String URL URLSearchParams fetch Blob TextEncoder TextDecoder AbortController structuredClone parseInt await typeof void").split(" ").forEach(function (k) { JS_BUILTINS[k] = 1; });

/* ============================ 断言套件 ============================ */

/* ---- 空判守卫的公共识别器（放在模块作用域：runSuite 的 B8c 与 benchMutations 的变异定位共用同一套，
       不许写第二份实现 —— t13 的教训就是变异器和断言各写一套，导致合写形态下定位失败却静默跳过）。 ---- */
function varAliases(head, stash) {
  var escE = stash.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var names = [stash];
  var aliasRe = new RegExp("(?:const|let|var)?\\s*([A-Za-z_$][\\w$]*)\\s*=\\s*" + escE + "\\b", "g"), am;
  while ((am = aliasRe.exec(head))) if (names.indexOf(am[1]) < 0) names.push(am[1]);
  return names;
}
/* 空判守卫按「结构与支配关系」判定，不用「附近有 return」这种距离启发式（t13：那种写法会把
   别的分支里的 return 借来，`if (!ch) { }` 这种空块化也能蒙过去）。
   判据三条：
     ① 存在「裸空判」守卫：条件里的 x 被**直接**判空（!x / x == null / x === undefined），
        且该分支**真的退出**（分支体内有 return/continue/throw，或紧跟单语句 return，或三元早退）；
        `!Object.keys(x).length` / `x.length === 0` 属「内容判空」，它自己就要先解引用 x，不算裸空判。
     ② 该守卫必须出现在**每一个解引用点之前**（Object.xxx(x)、x.prop、x[…]、for(k in x)），
        否则「守卫要保护的那个解引用自己没被保护」（暂存为 null 时直接 TypeError）。
     ③ 反向写法 `if (x && …) { … }` 视为对该分支体内部的保护（分支体外的解引用仍需 ①）。 */
function bareNullCond(cond, nm) {
  var e = nm.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  /* || 链上只要有一个直接判空的分句，短路语义下就是安全的 */
  var parts = String(cond).split("||");
  for (var i = 0; i < parts.length; i++) {
    var c = parts[i].trim();
    if (new RegExp("^!\\s*" + e + "$").test(c)) return true;
    if (new RegExp("^" + e + "\\s*={2,3}\\s*(?:null|undefined)$").test(c)) return true;
    if (new RegExp("^(?:null|undefined)\\s*={2,3}\\s*" + e + "$").test(c)) return true;
  }
  return false;
}
function exitsIn(text) {
  /* 分支体里必须有真正的退出语句；纯注释/空块/赋值/log 都不算（注释已被 nc 剥掉） */
  return /(^|[^\w$.])(return|continue|throw)\b/.test(nc(text));
}
function derefSites(body, nm) {
  var e = nm.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var src = nc(body), out = [], m;
  var res = [
    new RegExp("Object\\.[A-Za-z_$][\\w$]*\\s*\\(\\s*" + e + "\\s*[,)]", "g"),
    new RegExp("(^|[^\\w$.])" + e + "\\s*\\.", "g"),
    new RegExp("(^|[^\\w$.])" + e + "\\s*\\[", "g"),
    new RegExp("for\\s*\\([^)]*\\b(?:in|of)\\s+" + e + "\\b", "g")
  ];
  res.forEach(function (re) { while ((m = re.exec(src))) out.push(m.index); });
  return out.sort(function (a, b) { return a - b; });
}
function guardInfo(body, nm) {
  var src = nc(body), bs = ifBranchesIn(src, 0, src.length), bare = [], bodies = [], conds = [];
  bs.forEach(function (b) {
    if (b.kind !== "then") return;
    var isBare = bareNullCond(b.cond, nm);
    var rev = new RegExp("(^|[^\\w$.])" + nm.replace(/[.*+?^()|[\]\\]/g, "\\$&") + "\\s*&&").test(b.cond);
    if (isBare && exitsIn(b.arm)) {
      bare.push(b.armEnd);
      /* 条件自身的短路保护：if (!x || !Object.keys(x).length) return; 里，
         Object.keys(x) 这次解引用就在同一条件的 || 后面，被 !x 短路护住 —— 不能算「未保护」。 */
      var pOpen = src.indexOf("(", b.at), pEnd = pOpen >= 0 ? parenEnd(src, pOpen) : -1;
      if (pEnd > 0) conds.push([pOpen + 1, pEnd]);
    }
    if (rev) bodies.push([b.armStart, b.armEnd]);
  });
  /* 三元早退：return !x ? undefined : … —— 同一语句内完成判空 + 退出 */
  var e = nm.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var tri = new RegExp("return\\s+!\\s*" + e + "\\s*\\?", "g"), tm;
  while ((tm = tri.exec(src))) bare.push(tm.index + tm[0].length);
  return { bare: bare.sort(function (a, b) { return a - b; }), blocks: bodies, conds: conds };
}
function hasEmptyGuard(body, stash) {
  if (!stash) return false;
  var names = varAliases(nc(body).slice(0, 800), stash);
  for (var i = 0; i < names.length; i++) {
    var nm = names[i];
    var g = guardInfo(body, nm);
    if (!g.bare.length) continue;
    var ds = derefSites(body, nm);
    var allOk = ds.every(function (d) {
      if (g.bare.some(function (p) { return p <= d; })) return true;
      if (g.conds.some(function (r2) { return d > r2[0] && d < r2[1]; })) return true;
      return g.blocks.some(function (r2) { return d > r2[0] && d < r2[1]; });
    });
    if (allOk) return true;
  }
  return false;
}

function runSuite(t) {
  var results = [], pass = 0, fail = 0, info = [];
  function A(name, cond, extra) {
    var ok = !!cond;
    results.push({ name: name, ok: ok, extra: extra || "" });
    if (ok) pass++; else fail++;
  }
  function I(label, val) { info.push(label + "=" + val); }

  var fnS = fnRange(t, "jvSyncOnRemote");
  var fnA = fnRange(t, "jvSyncApplyPending");
  var fnC = fnRange(t, "jvCheckEmbyItem");
  var fnR = fnRange(t, "jvCheckEmbyItemRaw");
  var fnScan = scanRange(t);
  var rx = receiverRange(t);
  var vhs = visibilityHandlers(t);
  var tbl = constTable(t);

  /* ---------- A 护栏：既有能力不回归（批次1 是纯加法，这些一个都不许动坏） ---------- */
  A("A1 JV_FULL_SCAN_MIN_MS 常量仍为 2000", /const\s+JV_FULL_SCAN_MIN_MS\s*=\s*2000\s*;/.test(t));
  A("A2 JV_FULL_SCAN_MIN_MS 定义唯一", countRe(t, /const\s+JV_FULL_SCAN_MIN_MS\s*=/g) === 1, "x" + countRe(t, /const\s+JV_FULL_SCAN_MIN_MS\s*=/g));
  A("A3 发送端 window.refresh 仍广播 type=refresh", /window\.refresh\s*=\s*function\s*\([^)]*\)\s*\{[\s\S]{0,200}?type:\s*["']refresh["']/.test(t));
  /* V2.9.5 返修（审查方 105 §3）：delta 触发点已从「setItem_fn 包装」收敛到 `jvSetItemCore`。
     原断言锁死的是包装里那一行，正是「一次收藏发两次 delta」的来源，故改判 core。
     守的东西不变：car_list 落库后必须有且只有一处触发同步。 */
  A("A4 car_list 落库后仍触发 jvSyncOnWrite（唯一发布点在 core）",
    /if \(!__o\.noSync\) \{[\s\S]{0,200}?jvSyncOnWrite\(data\)/.test(t) &&
    (t.match(/jvSyncOnWrite\(data\)/g) || []).length === 1);
  A("A5 GM 值监听仍调用 jvSyncOnRemote", countRe(t, /jvSyncOnRemote\(newV\)/g) >= 1, "x" + countRe(t, /jvSyncOnRemote\(newV\)/g));
  A("A6 jvSyncOnRemote 定义唯一可定位", !!fnS && countRe(t, /(?:async\s+)?function\s+jvSyncOnRemote\s*\(/g) === 1);
  A("A7 jvCheckEmbyItemRaw 仍走 jvEmbyPickItem（V2.5.4 判定层不回归）", !!fnR && /jvEmbyPickItem\s*\(/.test(fnR.text));
  A("A8 jvCheckEmbyItem 仍保留 jvEmbyOnceRun 单飞", !!fnC && /jvEmbyOnceRun\s*\(/.test(fnC.text));

  /* ---------- B 项① jvSyncOnRemote：隐藏期不得跑重活，且要暂存下来 ---------- */
  var sB = fnS ? fnS.body : "";
  var sExit = fnS ? hiddenSide(t, fnS.bodyStart, fnS.bodyEnd) : null;
  A("B1 项① jvSyncOnRemote 有隐藏期早退判定（document.hidden / visibilityState）", !!sExit,
    sExit ? "" : "未找到 hidden 早退分支");
  if (sExit) {
    var sRest = blankRanges(t.slice(fnS.bodyStart, fnS.bodyEnd), hiddenRanges(t, fnS.bodyStart, fnS.bodyEnd));
    A("B2 项① 隐藏分支之外的代码仍含真实处理路径（不是整函数被短路）",
      /forage\.setItem|jvApplyDeltaToList/.test(sRest));
    A("B3 项① 隐藏期不拉库：hidden 分支内无 storageManager.getCarList",
      sExit.arm.indexOf("getCarList") < 0);
    A("B4 项① 隐藏期不写库：hidden 分支内无 forage.setItem / setItem_fn",
      sExit.arm.indexOf("forage.setItem") < 0 && sExit.arm.indexOf("setItem_fn") < 0);
    A("B5 项① 隐藏期不广播：hidden 分支内无 window.refresh",
      sExit.arm.indexOf("window.refresh") < 0);
    var asg = /(?:__jv[A-Za-z_$]*|[A-Za-z_$][\w$]*)\s*=(?!=)/.exec(sExit.arm);
    var stashArm = sExit.arm.replace(/\breturn\b[^;]*;?/g, "");
    A("B6 项① 隐藏分支内有暂存写入（把 delta 留下来，不是丢弃）", !!asg, asg ? norm(asg[0]) : "无赋值");
    var stashName = null;
    if (asg) { var nm = /([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(asg[0]); stashName = nm ? nm[1] : null; }
    var stashRead = stashName ? countRe(t, new RegExp("\\b" + stashName.replace(/\$/g, "\\$") + "\\b", "g")) : 0;
    A("B6b 项① 暂存变量确被消费（全文出现 ≥3 次：定义 + 写 + 读）", stashRead >= 3, (stashName || "?") + " x" + stashRead);
    A("B6c 项① 暂存为合并语义（Object.assign / 展开 / 合并函数 / 逐 key 累加之一）",
      /Object\.assign|\.\.\.|jvMergeStatus|push\(|\[[^\]]*\]\s*=/.test(sExit.arm));
  } else {
    ["B2 项① 隐藏分支之外的代码仍含真实处理路径（不是整函数被短路）", "B3 项① 隐藏期不拉库：hidden 分支内无 storageManager.getCarList",
     "B4 项① 隐藏期不写库：hidden 分支内无 forage.setItem / setItem_fn", "B5 项① 隐藏期不广播：hidden 分支内无 window.refresh",
     "B6 项① 隐藏分支内有暂存写入（把 delta 留下来，不是丢弃）", "B6b 项① 暂存变量确被消费（全文出现 ≥3 次：定义 + 写 + 读）",
     "B6c 项① 暂存为合并语义（Object.assign / 展开 / 合并函数 / 逐 key 累加之一）"].forEach(function (n) { A(n, false, "无 hidden 分支"); });
  }
  /* ---- 补跑（项①）：判据是「暂存变量被真正读回并落库」+「切回处理器真的碰到这条路径」 ---- */
  var candidateSegs = [];
  if (fnA) candidateSegs.push({ name: "jvSyncApplyPending", body: fnA.body });
  vhs.forEach(function (h) {
    candidateSegs.push({ name: "(visibilitychange handler)", body: h.body });
    calledFnBodies(t, h.body).forEach(function (b) { candidateSegs.push({ name: b.name, body: b.body }); });
  });
  var consumers = stashName ? candidateSegs.filter(function (s) {
    return hasRead(s.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(s.body);
  }) : [];
  A("B7 项① 存在「读回暂存 delta 并落库」的补跑体（函数或内联，任一实现均可）", consumers.length >= 1,
    consumers.map(function (s) { return s.name; }).join(",") || ("无消费体 stash=" + (stashName || "?")));
  /* ---- B7b 行为集：补跑体必须与 jvSyncOnRemote 正常路径「行为对齐」，用集合断言而不是逐条文本匹配 ---- */
  /* 六个行为槽：读库 / 写库 / 镜像更新 / 清缓存 / 广播重绘 / 暂存清空 */
  var BEHAVIORS = [
    { k: "read", re: /getCarList\s*\(/ },
    { k: "write", re: /forage\.setItem\s*\(|setItem_fn\s*\(|jvReplaceCarListCore\s*\(/ },
    { k: "mirror", re: /__jvSyncMirror/ },
    { k: "cache", re: /clean_cacheCarList/ },
    { k: "broadcast", re: /window\.refresh\s*\(|\brefresh\s*&&\s*refresh|senderChannel\.postMessage/ },
    { k: "clearStash", re: null }
  ];
  function behaviorSet(body, stash) {
    var got = [];
    BEHAVIORS.forEach(function (b) {
      if (b.k === "clearStash") {
        if (!stash) return;
        var esc = stash.replace(/[.*+?^()|[\]\\]/g, "\\$&");
        if (new RegExp(esc + "\\s*=\\s*(?:null|undefined|0|\{\})").test(body)) got.push(b.k);
        return;
      }
      if (b.re && b.re.test(body)) got.push(b.k);
    });
    return got;
  }
  /* 与正常路径对齐：正常路径 = jvSyncOnRemote 去掉隐藏分支后的体（若它就是消费体本身则取同函数） */
  var normalBody = "";
  if (fnS) {
    var nExit = hiddenSide(t, fnS.bodyStart, fnS.bodyEnd);
    normalBody = nExit ? blankRanges(fnS.body, hiddenRanges(t, fnS.bodyStart, fnS.bodyEnd)) : fnS.body;
  }
  var normalSet = behaviorSet(normalBody, stashName);
  var bestConsumer = { name: "", body: "", set: [] }, bestScore = -1, bestMiss = [];
  consumers.forEach(function (c) {
    var s = behaviorSet(c.body, stashName);
    var aligned = normalSet.filter(function (k) { return s.indexOf(k) >= 0; });
    var miss = normalSet.filter(function (k) { return s.indexOf(k) < 0; });
    if (aligned.length > bestScore) { bestScore = aligned.length; bestConsumer = { name: c.name, body: c.body, set: s }; bestMiss = miss; }
  });
  A("B7b 项① 补跑体行为集必须与正常路径对齐：缺项 ≤0（正常路径有读库/写库/镜像/清缓存/广播，补跑体一个都不许少）",
    consumers.length >= 1 && normalSet.length >= 3 && bestMiss.length === 0,
    "正常路径行为=" + normalSet.join("/") + " | 补跑体(" + (bestConsumer.name || "?") + ")=" + bestConsumer.set.join("/") + (bestMiss.length ? " | 缺:" + bestMiss.join(",") : ""));
  A("B7c 项① 补跑体必须包含「广播重绘」行为（写库后不广播 = 跨站同步形同虚设）",
    consumers.length >= 1 && bestConsumer.set.indexOf("broadcast") >= 0,
    "补跑体行为=" + (bestConsumer.set.join("/") || "无"));
  A("B8 项① 补跑体落库后同步镜像/缓存（__jvSyncMirror 或 clean_cacheCarList）",
    consumers.some(function (s) { return /__jvSyncMirror|clean_cacheCarList/.test(s.body); }));
  /* ---- B8b 暂存变量在补跑体内「读后清空」：读点与置空点都要在同一补跑体内 ---- */
  var stashOk = consumers.some(function (c) {
    if (!stashName) return false;
    var escS = stashName.replace(/[.*+?^()|[\]\\]/g, "\\$&");
    var readRe = new RegExp("(^|[^\\w$.])" + escS + "(?![\\w$])(?!\\s*=(?!=))");
    var clearRe2 = new RegExp("(^|[^\\w$.])" + escS + "\\s*=\\s*(?:null|undefined|0)");
    return readRe.test(c.body) && clearRe2.test(c.body);
  });
  A("B8b 项① 暂存变量在补跑体内「读取后置空」（读点 + 清空点在同一补跑体，否则每次切回重放同一批 delta）",
    stashOk, stashName ? (stashName + " 读+清 同体=" + stashOk) : "无暂存变量");
  /* ---- B8c 空判早退：无暂存时不跑完整写库流程（return / return undefined / 三元早退 均可） ---- */
  /* 空判可以写在原变量上，也可以先起局部别名（const ch = __jvPendingRemoteDelta; if(!ch) return;）。
     两种写法语义相同，门都认 —— 判据是「取到暂存的那一格之后有没有立即空判早退」。 */
  /* 「无暂存即早退」的判定按语义，不按写法。必须认得下面这些等价形态：
       if (!x) return;                                   ← 单条件早退
       if (!x) { …; return; }                            ← 块内早退
       if (!x || !Object.keys(x).length) return;          ← 复合条件合写（|| 连接）
       if (!x) { return; } else { … }                     ← if/else
       if (x && x.length) { … }                           ← 反向：正向条件包裹
       return !x ? undefined : …;                         ← 三元早退
     判据只有两条：① 该变量（或其局部别名）在入口附近被判「空」；② 判空后跟着早退。
     不再要求「判空」和「早退」在同一个 if 头里、也不要求中间没有别的条件。 */
  var emptyGuard = consumers.some(function (c) { return hasEmptyGuard(c.body, stashName); });
  A("B8c 项① 补跑体入口有「无暂存即早退」守卫（if(!x) return / 判空 return / 三元早退 均可）",
    emptyGuard, stashName ? (stashName + " 空判=" + emptyGuard) : "无暂存变量");
  /* B9 只看「切回处理器自己有没有触达补跑路径」：直接读暂存，或直接调用一个读暂存并落库的函数。
     不许用「处理器调用了任意写库函数」充数 —— 那是项③的重活，不是项①的补跑（t10 L8）。 */
  var b9hit = [];
  var b9ok = vhs.some(function (h) {
    if (stashName && hasRead(h.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(h.body)) { b9hit.push("inline"); return true; }
    return directCalls(t, h.body).some(function (n) {
      var fr = fnRange(t, n);
      if (!fr || !stashName) return false;
      var ok2 = hasRead(fr.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(fr.body);
      if (ok2) b9hit.push(n);
      return ok2;
    });
  });
  A("B9 项① visibilitychange 处理器真的触达补跑路径（直接读暂存 或 直接调用读暂存并落库的函数）",
    vhs.length >= 1 && b9ok,
    "handler x" + vhs.length + (b9hit.length ? " 触达:" + b9hit.join(",") : " 未触达补跑"));
  A("B10 项① visibilitychange 处理器内有隐藏/可见条件门（防止切回时反向触发重活）",
    vhs.length >= 1 && vhs.some(function (h) {
      var hs = hiddenSide(t, h.bodyStart, h.bodyStart + h.body.length);
      if (hs) return true;
      return ifBranchesIn(t, h.bodyStart, h.bodyStart + h.body.length).some(function (b) { return classifyCond(b.cond) !== "other"; });
    }));

  /* ---------- C 项② 广播接收端：隐藏期不跑 doFilter/重绘 ---------- */
  var rB = rx ? rx.body : "";
  /* 接收端「重活体」：内联部分 + 它调用的本文件具名函数（允许把 flush 抽成独立函数） */
  var flushSegs = [];
  if (rx) {
    flushSegs.push({ name: "接收端内联", body: rB, start: (rx.bodyStart || 0) + 1 });
    reachableFnBodies(t, rB).forEach(function (b) { flushSegs.push({ name: b.name, body: b.body, start: b.start }); });
  }
  var flush = flushSegs.filter(function (s) { return /doFilter/.test(s.body); });
  A("C1 项② 广播接收端可定位", !!rx);
  A("C2 项② 接收端仍保留 refresh 分支", /["']refresh["']/.test(rB));
  var rExit = rx ? hiddenSide(t, rx.bodyStart || 0, (rx.bodyStart || 0) + rB.length) : null;
  A("C3 项② 接收端 refresh 分支有隐藏期早退（hidden 判定 + 跳过）", !!rExit);
  if (rExit) {
    var rRest = blankRanges(rB, hiddenRanges(t, rx.bodyStart || 0, (rx.bodyStart || 0) + rB.length));
    A("C4 项② 隐藏分支内不跑 doFilter（剥注释后判定）", nc(rExit.arm).indexOf("doFilter") < 0);
    A("C5 项② 隐藏分支内不跑 setData / showNewVideoCount / loadData",
      !/setData|showNewVideoCount|loadData/.test(rExit.arm));
    var mark = /([A-Za-z_$][\w$.]*)\s*=\s*(?:true|1|!!1|!0)/.exec(rExit.arm);
    A("C6 项② 隐藏分支内至少留下一个「待补刷」标记", !!mark, mark ? norm(mark[0]) : "无标记");
    var markName = null, markSites = [], markReset = null;
    if (mark) {
      markName = mark[1].split(".").pop();
      /* 标记必须①在置位之外被**读取**（消费者存在），且②被复位（否则永远为真/永远不清）。
         只数出现次数不够 —— 「置了没人读」与「读了不清」都是真行为缺陷（t10 L11）。 */
      markSites = consumerSites(t, markName, [[rx.bodyStart + 1, rx.bodyStart + 1 + rExit.arm.length]]);
      var readSites = markSites.filter(function (s) { return s.read; });
      markReset = readSites.length > 0;
      A("C6b 项② 待补刷标记被真读取（置位处之外存在消费者，不是只写不读）", readSites.length >= 1,
        markName + " 读点 x" + readSites.length + "/共" + markSites.length);
      /* L16：只在**切回处理器（或其可达函数）内**找复位点。全局任意位置 = false 不算 —— 
         那可能是另一条无关路径；判据是「切回这条路上真的把标记清了」。 */
      var escM = markName.replace(/[.*+?^()|[\]\\]/g, "\\$&");
      /* 允许带属性前缀（window.__jvRefreshWhileHidden = false 与裸名等价） */
      var resetReGlobal = new RegExp("(^|[^\\w$])(?:[A-Za-z_$][\\w$]*\\.)*" + escM + "\\s*=\\s*(?:false|0|null|!1|!0|void 0)");
      var resetInVisibility = vhs.some(function (h) {
        if (resetReGlobal.test(h.body)) return true;
        return reachableFnBodies(t, h.body).some(function (b) { return resetReGlobal.test(b.body); });
      });
      A("C6c 项② 待补刷标记在「切回处理器（或其可达函数）内」被复位（否则置位后永不清、切回永不补跑）",
        resetInVisibility, markName + (resetInVisibility ? " 切回路径内含复位" : " 切回路径内无复位"));
    } else {
      A("C6b 项② 待补刷标记被真读取（置位处之外存在消费者，不是只写不读）", false, "无标记");
      A("C6c 项② 待补刷标记会被复位（切回补跑后清除，否则永远不再补跑）", false, "无标记");
    }
    A("C7 项② 仅在本页可见时跑重活（剥掉隐藏分支后仍保留 doFilter 主路径：接收端内联或独立 flush）",
      /doFilter/.test(rRest) || /doFilter/.test(rB) || flush.length >= 1);
  } else {
    ["C4 项② 隐藏分支内不跑 doFilter", "C5 项② 隐藏分支内不跑 setData / showNewVideoCount / loadData",
     "C6 项② 隐藏分支内至少留下一个「待补刷」标记", "C6b 项② 待补刷标记被真读取（置位处之外存在消费者，不是只写不读）", "C6c 项② 待补刷标记会被复位（切回补跑后清除，否则永远不再补跑）",
     "C7 项② 仅在本页可见时跑重活（去掉 hidden 分支后仍保留 doFilter 主路径）"].forEach(function (n) { A(n, false, "无 hidden 分支"); });
  }
  var rxDoFilter = (rB.match(/doFilter/g) || []).length;
  A("C8 项② 接收端直接重活调用集中（doFilter ≤ 2 处，防止逐条广播各跑一次）", rxDoFilter <= 2, "x" + rxDoFilter);

  /* ---------- D 项③ 接收端合并窗口（清旧 + 设新成对 + flush 清标记） ---------- */
  var timerSeg = (rx ? [rB] : []).concat(flushSegs.map(function (s) { return s.body; }))
    .filter(function (s) { return /(clearTimeout|clearInterval)\s*\(/.test(s) && /(setTimeout|setInterval)\s*\(/.test(s); });
  A("D1 项③ 合并窗口：清旧 + 设新成对（接收端或其 flush 函数内，允许抽成独立函数）", timerSeg.length >= 1);
  var winMs = -1;
  if (timerSeg.length) {
    var winM = /(?:setTimeout|setInterval)\s*\(\s*[^,]{0,200},\s*([^)]{1,40})\)/.exec(timerSeg[0]);
    if (winM) winMs = parseMs(winM[1], tbl);
  }
  I("合并窗口 ms", winMs);
  A("D2 项③ 合并窗口落在可解释区间（50–5000ms；不锁 300 字面量）", winMs < 0 || (winMs >= 50 && winMs <= 5000), "ms=" + winMs);
  A("D3 项③ flush 体覆盖 doFilter（内联或独立函数）", flush.length >= 1, flush.map(function (s) { return s.name; }).join(",") || "无");
  A("D4 项③ flush 体覆盖历史/新片重绘（setData 或 showNewVideoCount/loadData）",
    flush.some(function (s) { return /setData|showNewVideoCount|loadData/.test(s.body); }));
  /* D5 要求「句柄本身」被清，而不是「随便哪个变量 = null」。
     先找出定时器句柄名（_refreshPending / 任意 xxxPending），再要求在 flush 体或设新定时器之前出现「该句柄 = null/0/undefined」。
     这样「删掉 flush 首行 _refreshPending = null」会红，而「接收端别处某个变量 = null」不会顶包（t10 L12）。 */
  var handleNames = {};
  timerSeg.forEach(function (s) {
    var re = /([A-Za-z_$][\w$]*)\s*=\s*(?:setTimeout|setInterval)\s*\(/g, m;
    while ((m = re.exec(s))) handleNames[m[1]] = 1;
  });
  var handleList = Object.keys(handleNames);
  var handleClearedIn = [];
  handleList.forEach(function (hn) {
    var esc2 = hn.replace(/[.*+?^()|[\]\\]/g, "\\$&");
    var clr = new RegExp("(?:(?:clearTimeout|clearInterval)\\s*\\(\\s*" + esc2 + "\\s*\\)|" + esc2 + "\\s*=\\s*(?:null|0|undefined)\\s*[;,)])");
    flushSegs.forEach(function (s) { if (clr.test(s.body)) handleClearedIn.push(s.name + ":" + hn); });
    timerSeg.forEach(function (s) { if (clr.test(s)) handleClearedIn.push("timer:" + hn); });
  });
  A("D5 项③ 定时器句柄本身被清（clearTimeout(句柄) 或 句柄 = null/0，flush 体内也算）",
    handleList.length >= 1 && handleClearedIn.length >= 1,
    handleList.length ? ("句柄:" + handleList.join(",") + " 清理点:" + handleClearedIn.slice(0, 4).join(",")) : "未识别句柄");
  /* D6：清句柄必须发生在「真正跑重活的那段代码」里，且在重活之前。
     判据按语义而非字形：从 doFilter 位置向前找最近的定时器回调块（内联 function/箭头），
     该块内若没有任何 clearTimeout(句柄)/句柄=null，就说明这个一次性任务的句柄没被清 —— 无论
     「清句柄」写成了独立函数首行、try 里第一句、还是内联 callback 头顶（t10 L12）。 */
  var d6detail = "未识别句柄";
  var d6ok = false;
  if (handleList.length && flush.length) {
    var hEsc = handleList[0].replace(/[.*+?^()|[\]\\]/g, "\\$&");
    var clearRe = new RegExp("(?:(?:clearTimeout|clearInterval)\\s*\\(\\s*" + hEsc + "|" + hEsc + "\\s*=\\s*(?:null|0|undefined))");
    flush.forEach(function (s) {
      if (d6ok) return;
      /* 同样剥注释：注释里出现 doFilter / clearTimeout 都不算真实行为（组长 v4 变体暴露） */
      var segText = nc(s.body);
      var dfRel = segText.indexOf("doFilter");
      if (dfRel < 0) return;
      var absDf = (s.start || 0) + dfRel;
      if (clearRe.test(segText)) {
        /* 段内确有清句柄：要求它出现在 doFilter 之前 */
        var firstClear = segText.search(clearRe);
        if (firstClear >= 0 && firstClear < dfRel) { d6ok = true; d6detail = s.name + " 段内前置清理"; return; }
      }
      /* 段内没有前置清理：看 doFilter 所在的那个定时器回调块里有没有（回调可能是内联的） */
      var cb = timerCallbackAround(t, absDf, 0);
      if (cb) {
        var cbBody = t.slice(cb.start, cb.end);
        if (clearRe.test(cbBody)) { d6ok = true; d6detail = s.name + " 定时器回调内清理"; return; }
      }
      d6detail = s.name + " 无前置清理";
    });
  }
  A("D6 项③ 跑重活之前就清定时器句柄（段内前置 / 定时器回调内均认，不看具体写法）", d6ok, d6detail);

  /* ---------- E 项④ getBean("ListPagePlugin") 判空 ---------- */
  var lpSeg = null, lpDecl = null;
  flushSegs.forEach(function (s) {
    if (lpSeg) return;
    var d = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]{0,120}?getBean\(\s*["']ListPagePlugin["']\s*\)/.exec(s.body);
    if (d) { lpSeg = s.body; lpDecl = d; }
  });
  var lpBody = lpSeg || "";
  A("E1 项④ getBean(ListPagePlugin) 结果有具名变量（接收端内或其 flush 函数内均认）", !!lpDecl);
  var lpName = lpDecl ? lpDecl[1] : "listPagePlugin";
  var lpNullRe = new RegExp("if\\s*\\(\\s*!\\s*" + lpName + "\\s*(\\)|\\s*&&)");
  var lpNull = lpNullRe.exec(lpBody);
  A("E2 项④ 有判空（if(!" + lpName + ") 或 if(!" + lpName + " && ...)）", !!lpNull);
  /* 位置比较必须在「剥注释后」的文本上做 —— 否则注释里写一句含 doFilter 的话就把判空顺序蒙过去
     （indices 保持不变，剥注释只是把注释字符换成空格，所以 lpNull.index 仍可直接比）。 */
  A("E3 项④ 判空早于 doFilter 调用（剥注释后比较，注释不算调用）",
    !!lpNull && nc(lpBody).indexOf("doFilter") > lpNull.index,
    lpNull ? ("guard@" + lpNull.index + " doFilter@" + nc(lpBody).indexOf("doFilter")) : "");
  var guardStmt = "";
  if (lpNull) { var gEnd = statementEnd(lpBody, lpNull.index); guardStmt = lpBody.slice(lpNull.index, gEnd + 1); }
  A("E4 项④ 判空分支直接 return（消除 undefined.doFilter 抛 TypeError）", /return\b/.test(guardStmt), norm(guardStmt).slice(0, 90));
  A("E5 项④ doFilter 仍只经该变量调用且调用点 ≤2", countRe(lpBody, new RegExp(lpName.replace(/\$/g, "\\$") + "\\.doFilter\\s*\\(", "g")) <= 2,
    "x" + countRe(lpBody, new RegExp(lpName.replace(/\$/g, "\\$") + "\\.doFilter\\s*\\(", "g")));

  /* ---------- F 项⑤ jvCheckEmbyItem 入口短路（raw 不得短路） ---------- */
  var cB = fnC ? fnC.body : "";
  var cExit = fnC ? hiddenSide(t, fnC.bodyStart, fnC.bodyEnd) : null;
  A("F1 项⑤ jvCheckEmbyItem 可定位且定义唯一", !!fnC && countRe(t, /async function jvCheckEmbyItem\s*\(/g) === 1);
  A("F2 项⑤ 函数体内有隐藏期早退", !!cExit);
  A("F3 项⑤ 早退发生在 jvEmbyOnceRun 之前（入口短路，不是事后丢弃）",
    !!cExit && !!fnC && cB.indexOf("jvEmbyOnceRun") > cExit.at - fnC.bodyStart);
  A("F4 项⑤ 隐藏时返回「通道不可用」语义（return / return undefined / return void 0；不得返回 null/false）",
    !!cExit && /return\s*(undefined|void\s+0)?\s*;?\s*$/.test(String(cExit.arm).trim()), cExit ? norm(cExit.arm).slice(0, 90) : "");
  A("F5 项⑤ jvCheckEmbyItemRaw 内不得有 hidden 短路（绕过路径保持原样）", !!fnR && !HIDDEN_RE.test(fnR.body));
  var ceCalls = countRe(t, /(?:await\s+)?jvCheckEmbyItem\s*\(/g);
  A("F6 项⑤ jvCheckEmbyItem 调用点 ≥3（批量段 + 高亮链，未被错误收编）", ceCalls >= 3, "x" + ceCalls);
  A("F7 项⑤ 隐藏期不静默丢结果：hidden 分支内不得写状态/缓存",
    !!cExit && !/cache|statusMap|hasDown|setItem/.test(cExit.arm));

  /* ---------- G 项⑥ 全量兜底扫描 hidden 降频 ---------- */
  var gB = fnScan ? fnScan.body : "";
  A("G1 项⑥ jvRescan 可定位", !!fnScan);
  var gExit = fnScan ? hiddenSide(t, fnScan.bodyStart, fnScan.bodyEnd) : null;
  var gHiddenMs = -1, gVisibleMs = -1;
  var tri = /document\s*\.\s*hidden\s*\?\s*([^:]{1,60}):\s*([^;,)]{1,60})/.exec(gB);
  if (tri) { gHiddenMs = parseMs(tri[1], tbl); gVisibleMs = parseMs(tri[2], tbl); }
  if (gExit) {
    var hm = /(\d+)/.exec(gExit.arm) || /(\d{4,})/.exec(gExit.cond);
    if (hm) gHiddenMs = parseInt(hm[1], 10);
    if (gHiddenMs < 5000) { var hm2 = /(\d{4,})/.exec(gExit.cond); if (hm2) gHiddenMs = parseInt(hm2[1], 10); }
    var vm2 = /JV_FULL_SCAN_MIN_MS/.test(gB) ? tbl["JV_FULL_SCAN_MIN_MS"] : -1; if (vm2 > 0) gVisibleMs = vm2;
  }
  I("扫描间隔 隐藏/可见 ms", gHiddenMs + "/" + gVisibleMs);
  A("G2 项⑥ 存在隐藏期降频判定（三元或 if 分支，任一写法）", !!tri || !!gExit);
  A("G3 项⑥ 隐藏期间隔显著放宽（≥5000ms，且 ≥ 可见间隔）", gHiddenMs >= 5000 && (gVisibleMs < 0 || gHiddenMs > gVisibleMs), "hidden=" + gHiddenMs);
  A("G4 项⑥ 可见期仍用 JV_FULL_SCAN_MIN_MS（未把可见间隔也改死）", /JV_FULL_SCAN_MIN_MS/.test(gB) || gVisibleMs === 2000);
  A("G5 项⑥ jvLastFullScanAt 赋值仍在（≥2 处，增量/全量两条路都在）", countRe(gB, /jvLastFullScanAt\s*=/g) >= 2, "x" + countRe(gB, /jvLastFullScanAt\s*=/g));

  /* ---------- H 项⑦ 切片白名单：新增代码只依赖区块内符号 + window.__jvCarCode ---------- */
  var blk = dupBlock(t);
  A("H1 项⑦ DUP 区块边界完整（沙箱切片白名单前提）", !!blk);
  if (blk && fnC) {
    var inBlock = fnC.start >= blk.start && fnC.end <= blk.end;
    A("H2 项⑦ jvCheckEmbyItem 位于 DUP 区块内（沙箱白名单生效对象）", inBlock);
    var ext = externalFnNames(t, blk);
    var calls = {}, cre = /(?:^|[^\w$.\]'"])([A-Za-z_$][\w$]*)\s*\(/g, cm;
    while ((cm = cre.exec(cB))) calls[cm[1]] = 1;
    var bad = Object.keys(calls).filter(function (n) { return ext[n] && !JS_BUILTINS[n]; });
    A("H3 项⑦ 区块内新增代码不调用区块外具名函数（否则沙箱 ReferenceError 被 try/catch 吞成假绿）",
      bad.length === 0, bad.length ? "外部调用:" + bad.join(",") : "");
    var winRefs = Object.keys(calls).filter(function (n) { return /^__jv/.test(n); });
    A("H4 项⑦ 需要跨区块能力时走 window.__jvCarCode 导出（不直接引区块外符号）",
      winRefs.length === 0 || /window\.__jvCarCode|window\.__jv[A-Za-z]+/.test(cB), winRefs.join(",") || "-");
  } else {
    ["H2 项⑦ jvCheckEmbyItem 位于 DUP 区块内（沙箱白名单生效对象）",
     "H3 项⑦ 区块内新增代码不调用区块外具名函数（否则沙箱 ReferenceError 被 try/catch 吞成假绿）",
     "H4 项⑦ 需要跨区块能力时走 window.__jvCarCode 导出（不直接引区块外符号）"].forEach(function (n) { A(n, false, "区块或函数缺失"); });
  }

  /* ---------- I 全局一致性 ---------- */
  A("I1 隐藏期守卫总数 ≥3（项①①⑤⑥ 各就位）",
    countRe(t, /document\s*\.\s*hidden/g) >= 3, "x" + countRe(t, /document\s*\.\s*hidden/g));
  A("I2 visibilitychange 监听 ≥1 处", vhs.length >= 1, "x" + vhs.length);
  A("I3 jvSyncOnRemote 仍被 GM 监听与启动各调用一次（配对 ≥2）", countRe(t, /jvSyncOnRemote\(/g) >= 2, "x" + countRe(t, /jvSyncOnRemote\(/g));
  var compileBad = "";
  ["jvSyncOnRemote", "jvCheckEmbyItem", "jvRescan"].forEach(function (n) {
    var r = fnRange(t, n);
    if (!r) { compileBad += n + ":missing "; return; }
    try { new Function("return (" + r.text + ");"); } catch (e) { compileBad += n + ":" + e.message.slice(0, 50) + " "; }
  });
  A("I4 触点函数切片均可被 JS 编译（括号/字符串未破损）", compileBad === "", compileBad);
  A("I5 全文件仍是可解析单文件（UserScript 头完整）", t.indexOf("// ==UserScript==") >= 0);
  A("I6 @version 形状完好（只锁形状不锁值：t7 统一升 V2.6.0 亦放行）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

  /* ---------- J 项② 补跑只一次（收敛期多次广播不得逐条补跑） ---------- */
  /* J2 不许写死符号名（t11 复核发现：原先硬编码 __jvRefresh|_refreshPending 与 jvSyncApplyPending，
     把待补刷标记/补跑函数改名就会误红 —— 那是锁字形，不是锁语义）。
     改成：把「本轮实际识别到的」标记名（markName）、定时器句柄（handleList）、暂存变量（stashName）
     作为动态词表，看处理器是否被其中任一门控 —— 名字换了也不影响。 */
  var gateNames = [].concat(handleList || [], markName ? [markName] : [], stashName ? [stashName] : []);
  function refersTo(body, nm) {
    if (!nm) return false;
    var esc = nm.replace(/[.*+?^()|[\]\\]/g, "\\$&");
    return new RegExp("(^|[^\\w$.])" + esc + "(?![\\w$])").test(body);
  }
  var jStats = vhs.map(function (h) {
    var direct = (h.body.match(/doFilter\s*\(/g) || []).length;
    var viaFns = calledFnBodies(t, h.body).filter(function (b) { return /doFilter\s*\(/.test(b.body); });
    var gateHit = gateNames.some(function (nm) { return refersTo(h.body, nm); });
    if (!gateHit) {
      /* 也认「调用了某个带 pending 守卫/定时器配对的函数」 */
      gateHit = reachableFnBodies(t, h.body).some(function (b) {
        return /(?:clearTimeout|clearInterval)\s*\(/.test(b.body) || gateNames.some(function (nm) { return refersTo(b.body, nm); });
      });
    }
    return { direct: direct, viaFns: viaFns.map(function (b) { return b.name; }), hasRefreshGate: gateHit };
  });
  A("J1 项② 切回补跑只一次：visibilitychange 处理器内 doFilter 调用 ≤1 处（不逐条广播各补一次）",
    vhs.length >= 1 && jStats.every(function (s) { return s.direct <= 1; }),
    vhs.length ? "每处理器 doFilter x" + jStats.map(function (s) { return s.direct; }).join(",") : "无处理器");
  A("J2 项② 切回补跑为一次性收敛：处理器被「一次性标记 / 定时器句柄 / 暂存变量」之一门控（按实识别到的名字判，不写死符号）",
    vhs.length >= 1 && jStats.some(function (s) { return s.hasRefreshGate; }),
    vhs.length ? ("门控词表=" + gateNames.join(",") + " 命中=" + jStats.map(function (s) { return s.hasRefreshGate; }).join(",")) : "无处理器");

  return { pass: pass, fail: fail, results: results, info: info };
}

function norm(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
/* 断言名匹配：允许「预期名」与「实际名」互为包含（只差措辞差异时不误报门自身失效） */
/* 断言名匹配：以断言编号（如 "D1" / "B6b" / "E2"）为准，措辞变化不算门失效 */
function assertId(name) { var m = /^([A-Z]\d+[a-z]?)\b/.exec(norm(name)); return m ? m[1] : norm(name); }
function nameMatch(actual, expect) { return assertId(actual) === assertId(expect); }
function expectFailed(names, expect) {
  return expect.every(function (n) { return names.some(function (a) { return nameMatch(a, n); }); });
}

/* ============================ 组长变异体（L1–L14） ============================ */
/* 来源：组长在 t4 完成后独立对 batch1 沙箱实现做的变异测试。
   kind:"catch" = 门必须变红；kind:"pass" = 门必须继续放行（区间语义，不许收紧成字面量锁）。
   全部按**语义定位**（hidden 侧分支 / 定时器句柄 / getBean 判空 / 直接调用关系），不依赖具体文本形状。 */
function handleOf(t, seg, tbl) {
  var re = /([A-Za-z_$][\w$]*)\s*=\s*(?:setTimeout|setInterval)\s*\(/g, m;
  while ((m = re.exec(seg))) return m[1];
  return null;
}
function delayExprOf(t, seg) {
  var m = /(?:setTimeout|setInterval)\s*\(\s*[^,]{0,200},\s*([^)]{1,40})\)/.exec(seg);
  return m ? m[1].trim() : null;
}
/* 改窗口延时：两种最自然的写法都要支持，否则「施工者写裸数字 → 变异装置失效」。
   a) 具名常量：setTimeout(fn, JV_REFRESH_MERGE_MS) + const JV_REFRESH_MERGE_MS = 300;
   b) 裸数字：  setTimeout(fn, 300)                                        ← 个别变体曾在此失效
   返回改写后的全文；无法改写返回 null（调用方据此判「变异未生效」）。 */
/* 用法：setDelay(t, seg, segOff, delayExpr, newMs)
   seg/segOff 限定「只改这一段里的那个 setTimeout」—— 早前在整个文件里 replace 第一处，
   会误改文件里别处的 300，导致变异实际没落在接收端窗口上（组长 v2 表里 L3 漏抓就是这么来的）。 */
function setDelay(t, seg, segOff, delayExpr, newMs) {
  if (!delayExpr) return null;
  var expr = String(delayExpr).trim();
  if (/^\d+$/.test(expr)) {
    if (expr === String(newMs)) return null;                       // 改后与改前相同 = 没变化
    if (typeof seg !== "string") return null;
    var reNum = new RegExp("((?:setTimeout|setInterval)\\s*\\(\\s*[^,]{0,200},\\s*)" + expr + "(\\s*\\))");
    if (!reNum.test(seg)) return null;
    var next = seg.replace(reNum, function (_, a, b) { return a + String(newMs) + b; });
    if (next === seg) return null;
    return spliceRange(t, segOff, segOff + seg.length, next);
  }
  var id = /^([A-Za-z_$][\w$]*)$/.exec(expr);
  if (!id) return null;
  var re = new RegExp("(const\\s+" + id[1] + "\\s*=\\s*)(\\d+)", "");
  if (!re.test(t)) return null;
  var out = t.replace(re, function (_, a, b) {
    return (b === String(newMs)) ? _ : a + String(newMs);
  });
  return out === t ? null : out;
}
function benchMutations(t) {
  var list = [];
  var fnS = fnRange(t, "jvSyncOnRemote");
  var fnC = fnRange(t, "jvCheckEmbyItem");
  var fnScan = scanRange(t);
  var rx = receiverRange(t);
  var vhs = visibilityHandlers(t);
  var tbl = constTable(t);
  var rB = rx ? rx.body : "";
  var rOff = rx ? (rx.bodyStart || 0) + 1 : 0;
  var stashName = null;
  if (fnS) { var sEx = hiddenSide(t, fnS.bodyStart, fnS.bodyEnd); if (sEx) { var am = /([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(sEx.arm); if (am) stashName = am[1]; } }
  var flushSegs = [];
  if (rx) { flushSegs.push({ name: "接收端内联", body: rB }); reachableFnBodies(t, rB).forEach(function (b) { flushSegs.push({ name: b.name, body: b.body }); }); }
  function push(id, kind, expect, fn, note) { list.push({ id: id, kind: kind, expect: expect, run: fn, note: note || "" }); }

  /* ---- L1 删接收端隐藏早退 ---- */
  if (rx) {
    var rEx = hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length);
    if (rEx) push("L1 删接收端隐藏期早退（后台照跑 doFilter）", "catch", ["C3"],
      function () { return spliceRange(t, rEx.at, rEx.armEnd, "/* L1 */"); });
  }
  /* ---- L2 删合并窗口「清旧 + 设新」对 ---- */
  if (rx && /clearTimeout|clearInterval/.test(rB)) push("L2 删合并窗口清旧定时器（逐条广播各跑一次）", "catch", ["D1"],
    function () {
      var next = rB.replace(/if\s*\([^)]*\)\s*\{\s*clearTimeout\s*\([^)]*\)\s*;?\s*[^}]*\}?/, ";");
      if (next === rB) next = rB.replace(/clearTimeout\s*\([^)]*\)\s*;?/g, ";");
      if (next === rB) return null;
      return spliceRange(t, rOff, rOff + rB.length, next);
    });
  /* ---- L3 / L10 合并窗口改 99999ms（抓）/ 500ms（放行） ---- */
  if (rx) {
    var dExp = delayExprOf(t, rB);
    if (dExp) {
      push("L3 合并窗口改 99999ms（超出区间）", "catch", ["D2"], function () { return setDelay(t, rB, rOff, dExp, 99999); });
      push("L10 合并窗口改 500ms（区间内等价调参，应继续放行）", "pass", [], function () { return setDelay(t, rB, rOff, dExp, 500); });
      push("L15 合并窗口改 250ms（区间内等价调参，应继续放行）", "pass", [], function () { return setDelay(t, rB, rOff, dExp, 250); });
    }
  }
  /* ---- L4 / L9 隐藏扫描改 2000ms（抓）/ 10000ms（放行） ---- */
  if (fnScan) {
    var tri = /document\s*\.\s*hidden\s*\?\s*([^:]{1,60}):\s*([^;,)]{1,60})/.exec(fnScan.body);
    var gEx = hiddenSide(t, fnScan.bodyStart, fnScan.bodyEnd);
    if (tri) {
      var hidTok = tri[1].trim(), vidTok = tri[2].trim();
      push("L4 隐藏扫描间隔改回 2000ms（等于可见期，等于没降频）", "catch", ["G3"],
        function () {
          var seg2 = fnScan.body;
          var n2 = seg2.replace(/document\s*\.\s*hidden\s*\?\s*[^:]{1,60}:\s*[^;,)]{1,60}/, "document.hidden ? 2000 : " + vidTok);
          if (n2 === seg2) return null;
          return spliceRange(t, fnScan.bodyStart + 1, fnScan.bodyEnd, n2);
        });
      push("L9 隐藏扫描间隔改 10000ms（仍显著大于可见期，应继续放行）", "pass", [],
        function () {
          var seg3 = fnScan.body;
          var n3 = seg3.replace(/document\s*\.\s*hidden\s*\?\s*[^:]{1,60}:\s*[^;,)]{1,60}/, "document.hidden ? 10000 : " + vidTok);
          if (n3 === seg3) return null;
          return spliceRange(t, fnScan.bodyStart + 1, fnScan.bodyEnd, n3);
        });
    } else if (gEx) {
      var num = /(\d{4,})/.exec(gEx.cond) || /(\d{4,})/.exec(gEx.arm);
      if (num) {
        push("L4 隐藏扫描间隔改回 2000ms", "catch", ["G3"],
          function () {
            var seg4 = fnScan.body;
            var n4 = seg4.replace(num[1], "2000");
            if (n4 === seg4) return null;
            return spliceRange(t, fnScan.bodyStart + 1, fnScan.bodyEnd, n4);
          });
        push("L9 隐藏扫描间隔改 10000ms（应继续放行）", "pass", [],
          function () {
            var seg5 = fnScan.body;
            var n5 = seg5.replace(num[1], "10000");
            if (n5 === seg5) return null;
            return spliceRange(t, fnScan.bodyStart + 1, fnScan.bodyEnd, n5);
          });
      }
    }
  }
  /* ---- L5 删 ListPagePlugin 判空 ---- */
  var lpSeg = null, lpName = null;
  flushSegs.forEach(function (s) {
    if (lpSeg) return;
    var d = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]{0,120}?getBean\(\s*["']ListPagePlugin["']\s*\)/.exec(s.body);
    if (d) { lpSeg = s; lpName = d[1]; }
  });
  if (lpSeg && lpName) {
    var guardRe = new RegExp("if\\s*\\(\\s*!\\s*" + lpName + "\\s*(\\)|\\s*&&)");
    if (guardRe.test(lpSeg.body)) push("L5 删 ListPagePlugin 判空（非列表站 await undefined.doFilter 抛 TypeError）", "catch", ["E2"],
      function () {
        var mm = guardRe.exec(lpSeg.body);
        if (!mm) return null;
        var gEnd = statementEnd(lpSeg.body, mm.index);
        var n6 = lpSeg.body.slice(0, mm.index) + ";" + lpSeg.body.slice(gEnd + 1);
        return replaceSeg(t, lpSeg, n6);
      });
  }
  /* ---- L6 删 EMBY 入口 hidden 短路 ---- */
  if (fnC) {
    var cEx = hiddenSide(t, fnC.bodyStart, fnC.bodyEnd);
    if (cEx) push("L6 删 jvCheckEmbyItem 入口短路（后台照发 EMBY 请求）", "catch", ["F2"],
      function () { return spliceRange(t, cEx.at, cEx.armEnd, "/* L6 */"); });
  }
  /* ---- L7 删 GM 暂存守卫 ---- */
  if (fnS) {
    var sEx2 = hiddenSide(t, fnS.bodyStart, fnS.bodyEnd);
    if (sEx2) push("L7 删 jvSyncOnRemote 隐藏期暂存守卫（隐藏标签照做整库深拷+写盘+再广播）", "catch", ["B1"],
      function () { return spliceRange(t, sEx2.at, sEx2.armEnd, "/* L7 */"); });
  }
  /* ---- L8 删 visibilitychange 里「读回暂存并落库」的调用 ---- */
  if (vhs.length && stashName) {
    var hitFn = null;
    vhs.forEach(function (h) {
      if (hitFn) return;
      directCalls(t, h.body).forEach(function (n) {
        if (hitFn) return;
        var fr = fnRange(t, n);
        if (fr && hasRead(fr.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(fr.body)) hitFn = n;
      });
    });
    if (hitFn) push("L8 删 visibilitychange 里的 " + hitFn + "() 补跑调用（隐藏期暂存永不回放，数据丢）", "catch", ["B9"],
      function () {
        var n7 = t;
        var removed = false;
        var re8 = new RegExp("(?:await\\s+)?" + hitFn + "\\s*\\(\\s*\\)\\s*;", "g");
        n7 = n7.replace(re8, function () { removed = true; return "/* L8 */"; });
        return removed ? n7 : null;
      });
  }
  /* ---- L11 删 visibilitychange 里「待补刷标记」消费块 ---- */
  if (vhs.length && rx) {
    var rEx2 = hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length);
    var mFlag = rEx2 ? /([A-Za-z_$][\w$.]*)\s*=\s*(?:true|1|!!1|!0)/.exec(rEx2.arm) : null;
    if (mFlag) {
      var flagName = mFlag[1].split(".").pop();
      push("L11 删 visibilitychange 里的 " + flagName + " 消费块（标记永不清，切回永不补跑）", "catch", ["C6b"],
        function () {
          var out = null;
          vhs.forEach(function (h) {
            if (out) return;
            var bs = ifBranchesIn(t, h.bodyStart, h.bodyStart + h.body.length);
            for (var i = 0; i < bs.length; i++) {
              var b = bs[i];
              if (b.kind === "then" && b.cond.indexOf(flagName) >= 0) {
                /* 从 if 起点删到整块闭合：armEnd 指向 } 或语句末尾，向后找到结构闭合处 */
                var st = b.at, en = b.armEnd;
                var close = t.indexOf("}", en);
                if (close < 0) return;
                out = t.slice(0, st) + "/* L11 */" + t.slice(close + 1);
                return;
              }
            }
          });
          return out;
        });
    }
  }
  /* ---- L12 删 flush 首行的句柄清理 ---- */
  var hnd = handleOf(t, rB, tbl);
  if (hnd && flushSegs.length) {
    push("L12 删 flush 首行的 " + hnd + " = null（句柄永不清）", "catch", ["D6"],
      function () {
        var target = null;
        /* 只改「真正跑重活的 flush 体」，与 D6 的口径对齐：删接收端排队前的清句不足以构成 L12 */
        var scope = flushSegs.filter(function (s) { return /doFilter/.test(s.body); });
        scope.forEach(function (s) { if (!target && new RegExp(hnd + "\\s*=\\s*(?:null|0|undefined)\\s*;").test(s.body)) target = s; });
        if (!target) return null;
        var esc = new RegExp(hnd + "\\s*=\\s*(?:null|0|undefined)\\s*;");
        var n9 = target.body.replace(esc, "/* L12 */");
        if (n9 === target.body) return null;
        return replaceSeg(t, target, n9);
      });
  }
  /* ---- L13 删 visibilitychange 处理器内的 hidden 门 ---- */
  if (vhs.length) {
    var vhGate = null;
    vhs.forEach(function (h) { if (!vhGate) vhGate = hiddenSide(t, h.bodyStart, h.bodyStart + h.body.length); });
    if (vhGate) push("L13 删 visibilitychange 内的 hidden 门（隐藏切换时也触发补跑）", "catch", ["B10"],
      function () { return spliceRange(t, vhGate.at, vhGate.armEnd, "/* L13 */"); });
  }
  /* ---- L14 接收端隐藏分支不再置待补刷标记 ---- */
  if (rx) {
    var rEx3 = hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length);
    if (rEx3) {
      var mFlag2 = /([A-Za-z_$][\w$.]*)\s*=\s*(?:true|1|!!1|!0)/.exec(rEx3.arm);
      if (mFlag2) push("L14 接收端隐藏分支不再置 " + mFlag2[1].split(".").pop() + " 标记（切回无标记可补）", "catch", ["C6"],
        function () {
          var n10 = rEx3.arm.replace(/[^;{}\n]*=\s*(?:true|1|!!1|!0)\s*;?/, ";");
          if (n10 === rEx3.arm) return null;
          return spliceRange(t, rEx3.armStart, rEx3.armEnd, n10);
        });
    }
  }
  /* ---- 第三轮：项① GM 暂存/补跑链（L16–L22） ---- */
  /* 补跑体 = 名字形如 ApplyPending 的具名函数，或「读暂存 + 落库」的具名函数 */
  var applyFn = null, applyBody = null;
  (function () {
    var cand = [];
    (t.match(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g) || []).forEach(function (s) {
      var nm = /function\s+([A-Za-z_$][\w$]*)/.exec(s);
      if (nm) cand.push(nm[1]);
    });
    /* 先按名字认（ApplyPending/Staged/Hidden），再按行为认，但**排除 jvSyncOnRemote 自身**，
       否则会把「正常路径」当成补跑体去变异（那样变异的是错的对象）。 */
    cand.forEach(function (n) {
      if (applyFn) return;
      if (!/Apply(Pending|Staged|Hidden)/i.test(n)) return;
      var fr9 = fnRange(t, n);
      if (fr9) { applyFn = n; applyBody = fr9.body; }
    });
    if (!applyFn) cand.forEach(function (n) {
      if (applyFn || n === "jvSyncOnRemote") return;
      var fr10 = fnRange(t, n);
      if (!fr10) return;
      if (stashName && hasRead(fr10.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(fr10.body)) { applyFn = n; applyBody = fr10.body; }
    });
  })();
  if (stashName && applyBody) {
    var escSt = stashName.replace(/[.*+?^()|[\]\\]/g, "\\$&");
    /* 空判可能写在暂存变量本身，也可能写在局部别名上（const ch = __jvPendingRemoteDelta; if (!ch) return;）。
       L19/L23/L24 都按「实际被守护的那个名字」定位，否则在别名写法上变异会静默跳过（t13 发现）。 */
    /* 用与 B8c **同一套**结构识别（ifBranchesIn + bareNullCond + exitsIn），不另写一份正则。
       t13 教训：变异器按「单 if 头里的裸空判」定位，遇到合写 if (!ch || !Object.keys(ch).length) return;
       就定位失败 —— 而失败被当成「跳过」，分母静默缩水（假绿）。
       现在改为：在补跑体里枚举所有 if 分支，凡是「判空且退出」的分支都算候选守卫，
       不论它是单条件、|| 合写、块式、还是别名写法。 */
    var guardBranches = findGuardBranches(applyBody, stashName);
    /* 变异器要动的那个分支：优先「裸空判」（L23/L24 针对它），没有就退到「内容判空」 */
    var gb = guardBranches.filter(function (x) { return x.bare; })[0] || guardBranches[0] || null;
    var guardName = gb ? gb.name : stashName;
    var spliceBody = function (start, end, repl) {
      return replaceSeg(t, { name: applyFn, body: applyBody },
        applyBody.slice(0, start) + repl + applyBody.slice(end));
    };
    /* L19：整条空判（不论单条件 / || 合写 / 块式）删掉 */
    if (gb) push("L19 删补跑体入口的空判早退（无暂存也跑完整写库流程，空转）", "catch", ["B8c"],
      function () { return spliceBody(gb.start, gb.end, ""); });
    /* L23：判空还在，但分支体空块化 —— 不退出等于没守 */
    if (gb) push("L23 空判被空块化（if (!x) { } —— 不退出等于没守）", "catch", ["B8c"],
      function () { return spliceBody(gb.start, gb.end, "if (" + gb.cond + ") { }"); });
    /* L24：只删「裸空判」那一半，保留内容判空 —— 
       单条件形态直接删整条；|| 合写形态把裸判空那个分句摘掉、保留其余分句。 */
    if (gb && gb.bare) push("L24 只删 null 守卫、留 Object.keys(x)（解引用自己没被保护，null 时 TypeError）", "catch", ["B8c"],
      function () {
        var parts = String(gb.cond).split("||");
        var kept = parts.filter(function (c2) { return !bareNullCond(c2, gb.name); });
        if (kept.length === parts.length) return null;          // 摘不掉 = 形态不符
        if (!kept.length) return spliceBody(gb.start, gb.end, "");  // 没有别的分句可留 → 等于全删
        return spliceBody(gb.start, gb.end, "if (" + kept.join(" || ") + ") " + gb.arm);
      });
    /* L18 删暂存清空 */
    var gClear = new RegExp("(^|[^\\w$.])" + escSt + "\\s*=\\s*(?:null|undefined|0)\\s*;");
    if (gClear.test(applyBody)) push("L18 删补跑体内的 " + stashName + " = null（暂存不清空，每次切回重放同一批 delta）", "catch", ["B8b"],
      function () {
        var nb2 = applyBody.replace(gClear, "$1/* L18 */");
        if (nb2 === applyBody) return null;
        return replaceSeg(t, { name: applyFn, body: applyBody }, nb2);
      });
  }
  if (applyBody && /window\.refresh/.test(applyBody)) push("L21 删补跑体内的 window.refresh（写库后不广播，跨站同步形同虚设）", "catch", ["B7c"],
    function () {
      var nb3 = applyBody.replace(/[^;\n]*window\.refresh[^;\n]*;?/g, "/* L21 */");
      if (nb3 === applyBody) return null;
      return replaceSeg(t, { name: applyFn, body: applyBody }, nb3);
    });
  if (applyBody && /clean_cacheCarList/.test(applyBody)) push("L22 删补跑体内的 clean_cacheCarList（写后不清缓存，列表读旧）", "catch", ["B7b"],
    function () {
      var nb4 = applyBody.replace(/[^;\n]*clean_cacheCarList[^;\n]*;?/g, "/* L22 */");
      if (nb4 === applyBody) return null;
      return replaceSeg(t, { name: applyFn, body: applyBody }, nb4);
    });
  if (applyBody && /__jvSyncMirror/.test(applyBody)) push("L20 删补跑体内的 __jvSyncMirror 更新（镜像不同步，下轮合并基线错）", "catch", ["B7b"],
    function () {
      var nb5 = applyBody.replace(/[^;\n]*__jvSyncMirror[^;\n]*;?/g, "/* L20 */");
      if (nb5 === applyBody) return null;
      return replaceSeg(t, { name: applyFn, body: applyBody }, nb5);
    });
  /* L16 切回标记复位缺失：删掉 visibilitychange（或其可达函数）内对该标记的复位语句 */
  if (vhs.length && rx) {
    var rExL16 = hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length);
    var mFL = rExL16 ? /([A-Za-z_$][\w$.]*)\s*=\s*(?:true|1|!!1|!0)/.exec(rExL16.arm) : null;
    if (mFL) {
      var fname = mFL[1].split(".").pop();
      var escF = fname.replace(/[.*+?^()|[\]\\]/g, "\\$&");
      var resetAny = new RegExp("(^|[^\\w$])(?:[A-Za-z_$][\\w$]*\\.)*" + escF + "\\s*=\\s*(?:false|0|null|!1|!0|void 0)");
      var hitVh = false;
      vhs.forEach(function (h) { if (!hitVh && (resetAny.test(h.body) || reachableFnBodies(t, h.body).some(function (b) { return resetAny.test(b.body); }))) hitVh = true; });
      if (hitVh) push("L16 删 visibilitychange 内对 " + fname + " 的复位（标记置位后永不清，切回只补跑一次就再也不补）", "catch", ["C6c"],
        function () {
          var out16 = null;
          vhs.forEach(function (h) {
            if (out16) return;
            if (resetAny.test(h.body)) {
              var nb16 = h.body.replace(new RegExp("(^|[^\\w$])(?:[A-Za-z_$][\\w$]*\\.)*" + escF + "\\s*=\\s*(?:false|0|null|!1|!0|void 0)\\s*;?"), "$1/* L16 */");
              if (nb16 !== h.body) {
                var offH = h.bodyStart + 1;
                out16 = spliceRange(t, offH, offH + h.body.length, nb16);
                return;
              }
            }
            var fnHit = reachableFnBodies(t, h.body).filter(function (b) { return resetAny.test(b.body); })[0];
            if (fnHit) {
              var frH = fnRange(t, fnHit.name);
              if (frH) {
                var nbF = frH.body.replace(new RegExp("(^|[^\\w$])(?:[A-Za-z_$][\\w$]*\\.)*" + escF + "\\s*=\\s*(?:false|0|null|!1|!0|void 0)\\s*;?"), "$1/* L16 */");
                if (nbF !== frH.body) out16 = spliceRange(t, frH.bodyStart + 1, frH.bodyEnd, nbF);
              }
            }
          });
          return out16;
        });
    }
  }
  /* L17 合并窗口 3000ms（区间内，必须继续放行） */
  if (rx) {
    var dExp2 = delayExprOf(t, rB);
    if (dExp2) push("L17 合并窗口改 3000ms（区间内等价调参，应继续放行）", "pass", [], function () { return setDelay(t, rB, rOff, dExp2, 3000); });
  }
  return list;
}
/* 期望变异体清单：按「该基底上存在的破坏点」逐条列 id。
   用途是 --neg 的**分母对账** —— 某个变异体因定位逻辑失效而根本没生成时，
   实际 id 集合会小于这份清单，必须判失败（t13：合写形态下 L19/L23/L24 静默消失、分母缩水成假绿）。 */
benchMutations.requiredIds = function (t) {
  var ids = [];
  var fnS = fnRange(t, "jvSyncOnRemote");
  var fnC = fnRange(t, "jvCheckEmbyItem");
  var fnScan = scanRange(t);
  var rx = receiverRange(t);
  var vhs = visibilityHandlers(t);
  var rB = rx ? rx.body : "";
  var rOff2 = rx ? (rx.bodyStart || 0) + 1 : 0;

  if (rx && hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length)) ids.push("L1");
  if (rx && /clearTimeout|clearInterval/.test(rB)) ids.push("L2");
  if (rx && delayExprOf(t, rB)) ids.push("L3", "L10", "L15");
  if (fnScan) {
    var tri = /document\s*\.\s*hidden\s*\?\s*([^:]{1,60}):\s*([^;,)]{1,60})/.exec(fnScan.body);
    var gEx = hiddenSide(t, fnScan.bodyStart, fnScan.bodyEnd);
    if (tri) ids.push("L4", "L9");
    else if (gEx) { var num = /(\d{4,})/.exec(gEx.cond) || /(\d{4,})/.exec(gEx.arm); if (num) ids.push("L4", "L9"); }
  }
  var flushSegs = [];
  if (rx) { flushSegs.push({ name: "接收端内联", body: rB }); reachableFnBodies(t, rB).forEach(function (b) { flushSegs.push({ name: b.name, body: b.body }); }); }
  var lpSeg = null, lpName = null;
  flushSegs.forEach(function (s) {
    if (lpSeg) return;
    var d = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]{0,120}?getBean\(\s*["']ListPagePlugin["']\s*\)/.exec(s.body);
    if (d) { lpSeg = s; lpName = d[1]; }
  });
  if (lpSeg && new RegExp("if\\s*\\(\\s*!\\s*" + lpName + "\\s*(\\)|\\s*&&)").test(lpSeg.body)) ids.push("L5");
  if (fnC && hiddenSide(t, fnC.bodyStart, fnC.bodyEnd)) ids.push("L6");
  var stashName = null;
  if (fnS) { var sEx = hiddenSide(t, fnS.bodyStart, fnS.bodyEnd); if (sEx) { var am = /([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(sEx.arm); if (am) stashName = am[1]; ids.push("L7"); } }
  var hitFn = null;
  vhs.forEach(function (h) {
    if (hitFn) return;
    directCalls(t, h.body).forEach(function (nm) {
      if (hitFn) return;
      var fr = fnRange(t, nm);
      if (fr && stashName && hasRead(fr.body, stashName) && /forage\.setItem|setItem_fn|jvReplaceCarListCore/.test(fr.body)) hitFn = nm;
    });
  });
  if (hitFn) ids.push("L8");
  var rEx2 = rx ? hiddenSide(t, rx.bodyStart, rx.bodyStart + rB.length) : null;
  var mFlagArm = rEx2 ? /([A-Za-z_$][\w$.]*)\s*=\s*(?:true|1|!!1|!0)/.exec(rEx2.arm) : null;
  if (vhs.length && mFlagArm) ids.push("L11");
  var hnd = handleOf(t, rB, {});
  if (hnd && flushSegs.some(function (s) { return /doFilter/.test(s.body) && new RegExp(hnd + "\\s*=\\s*(?:null|0|undefined)\\s*;").test(s.body); })) ids.push("L12");
  var vhGate = null;
  vhs.forEach(function (h) { if (!vhGate) vhGate = hiddenSide(t, h.bodyStart, h.bodyStart + h.body.length); });
  if (vhGate) ids.push("L13");
  if (mFlagArm) ids.push("L14");
  if (vhs.length && mFlagArm) {
    var escF = mFlagArm[1].split(".").pop().replace(/[.*+?^()|[\]\\]/g, "\\$&");
    var resetAny = new RegExp("(^|[^\\w$])(?:[A-Za-z_$][\\w$]*\\.)*" + escF + "\\s*=\\s*(?:false|0|null|!1|!0|void 0)");
    if (vhs.some(function (h) { return resetAny.test(h.body) || reachableFnBodies(t, h.body).some(function (x) { return resetAny.test(x.body); }); })) ids.push("L16");
  }
  if (rx && delayExprOf(t, rB)) ids.push("L17");
  var applyBody = null;
  (function () {
    var cand = (t.match(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g) || []).map(function (s2) { var m2 = /function\s+([A-Za-z_$][\w$]*)/.exec(s2); return m2 ? m2[1] : ""; });
    cand.forEach(function (nm) {
      if (applyBody || !nm) return;
      if (!/Apply(Pending|Staged|Hidden)/i.test(nm)) return;
      var fr = fnRange(t, nm); if (fr) applyBody = fr.body;
    });
  })();
  if (applyBody) {
    if (stashName) {
      var gbs = findGuardBranches(applyBody, stashName);
      if (gbs.length) ids.push("L19", "L23", "L24");
      var escSt2 = stashName.replace(/[.*+?^()|[\]\\]/g, "\\$&");
      if (new RegExp("(^|[^\\w$.])" + escSt2 + "\\s*=\\s*(?:null|undefined|0)\\s*;").test(applyBody)) ids.push("L18");
    }
    if (/window\.refresh/.test(applyBody)) ids.push("L21");
    if (/clean_cacheCarList/.test(applyBody)) ids.push("L22");
    if (/__jvSyncMirror/.test(applyBody)) ids.push("L20");
  }
  return ids;
};
/* 内容判空（Object.keys(x).length / x.length）—— 与 B8c 同一套识别，供 expectedCount 复用 */
function stripCompare(cond, nm) {
  var e = nm.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  return new RegExp("!\\s*(?:Object\\.[A-Za-z_$][\\w$]*\\s*\\([^()]{0,80}?" + e + "[^()]{0,80}?\\)|[A-Za-z_$][\\w$]*)\\s*\\.\\s*length").test(cond);
}
function findGuardBranches(body, stash) {
  if (!stash) return [];
  var out = [], src = nc(body), bs = ifBranchesIn(src, 0, src.length);
  var escE = stash.replace(/[.*+?^()|[\]\\]/g, "\\$&");
  var names = [stash];
  var aliasRe = new RegExp("(?:const|let|var)?\\s*([A-Za-z_$][\\w$]*)\\s*=\\s*" + escE + "\\b", "g"), am;
  while ((am = aliasRe.exec(body))) if (names.indexOf(am[1]) < 0) names.push(am[1]);
  bs.forEach(function (b) {
    if (b.kind !== "then" || !exitsIn(b.arm)) return;
    names.forEach(function (nm) {
      if (bareNullCond(b.cond, nm)) out.push({ at: b.at, cond: b.cond, arm: b.arm, name: nm, bare: true, start: b.at, end: b.armEnd });
      else if (stripCompare(b.cond, nm)) out.push({ at: b.at, cond: b.cond, arm: b.arm, name: nm, bare: false, start: b.at, end: b.armEnd });
    });
  });
  return out;
}
/* 用新文本替换某个 flush 段（段来自 flushSegs，需重新定位） */
function replaceSeg(t, seg, newBody) {
  if (!seg) return null;
  if (seg.name === "接收端内联") {
    var rx2 = receiverRange(t);
    if (!rx2) return null;
    var off = (rx2.bodyStart || 0) + 1;
    return spliceRange(t, off, off + rx2.body.length, newBody);
  }
  var fr = fnRange(t, seg.name);
  if (!fr) return null;
  return spliceRange(t, fr.bodyStart + 1, fr.bodyEnd, newBody);
}

/* ============================ 变异（负向自证） ============================ */

function spliceRange(t, start, end, repl) { return t.slice(0, start) + repl + t.slice(end); }

function mutations(t) {
  var list = [];
  var fnS = fnRange(t, "jvSyncOnRemote");
  var fnC = fnRange(t, "jvCheckEmbyItem");
  var fnR = fnRange(t, "jvCheckEmbyItemRaw");
  var fnScan = scanRange(t);
  var rx = receiverRange(t);

  function push(id, expect, fn) { list.push({ id: id, expect: expect, run: fn }); }

  if (fnS) {
    var sExit = hiddenSide(t, fnS.bodyStart, fnS.bodyEnd);
    if (sExit) {
      push("M1 项① jvSyncOnRemote 隐藏期不再早退（整段放开）",
        ["B1 项① jvSyncOnRemote 有隐藏期早退判定（document.hidden / visibilityState）"],
        function () { return spliceRange(t, sExit.at, sExit.armEnd, "/* hidden guard removed */"); });
      push("M1b 项① 隐藏分支里偷偷跑重活（拉库 + 写库 + 广播）",
        ["B3 项① 隐藏期不拉库：hidden 分支内无 storageManager.getCarList",
         "B4 项① 隐藏期不写库：hidden 分支内无 forage.setItem / setItem_fn",
         "B5 项① 隐藏期不广播：hidden 分支内无 window.refresh"],
        function () {
          var inj = " await storageManager.getCarList(); await storageManager.forage.setItem(storageManager.car_list_key, []); window.refresh && window.refresh(); ";
          return t.slice(0, sExit.armStart + 1) + inj + t.slice(sExit.armStart + 1);
        });
      var asg = /([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(sExit.arm);
      if (asg) {
        push("M1c 项① 守卫还在但不再暂存 delta（隐藏期静默丢更新）",
          ["B6 项① 隐藏分支内有暂存写入（把 delta 留下来，不是丢弃）"],
          function () {
            var seg = t.slice(sExit.armStart, sExit.armEnd);
            var next = seg.replace(/[^;{}\n]*=(?!=)[^;{}]*;?/g, ";");
            if (next === seg) return null;
            return t.slice(0, sExit.armStart) + next + t.slice(sExit.armEnd);
          });
      }
    }
  }
  var vhs = visibilityHandlers(t);
  if (vhs.length) {
    push("M2 项① 摘掉 visibilitychange 监听（切回补跑断线）",
      ["B9 项① visibilitychange 监听存在且会触发补跑处理（直接调用或调用写库函数）"],
      function () {
        var at = t.indexOf("visibilitychange");
        if (at < 0) return null;
        return t.slice(0, at) + "visibilitychange_x" + t.slice(at + "visibilitychange".length);
      });
  }
  if (rx) {
    var rExit = hiddenSide(t, rx.bodyStart || 0, (rx.bodyStart || 0) + rx.body.length);
    if (rExit) {
      push("M3 项② 删接收端隐藏期早退（后台照跑 doFilter）",
        ["C3 项② 接收端 refresh 分支有隐藏期早退（hidden 判定 + 跳过）"],
        function () { return spliceRange(t, rExit.at, rExit.armEnd, "/* guard removed */"); });
      push("M3b 项② 隐藏分支里偷偷跑重绘",
        ["C4 项② 隐藏分支内不跑 doFilter"],
        function () { return t.slice(0, rExit.armStart + 1) + " await listPagePlugin.doFilter(); " + t.slice(rExit.armStart + 1); });
    }
    push("M4 项③ 删清旧定时器（窗口不再合并，逐条广播各跑一次）",
      ["D1 项③ 合并窗口：清旧 + 设新成对"],
      function () {
        var seg = rx.body, off = (rx.bodyStart || 0) + 1;
        var next = seg.replace(/if\s*\([^)]*\)\s*clearTimeout\s*\([^)]*\)\s*;?/, ";").replace(/clearTimeout\s*\([^)]*\)\s*;?/g, ";");
        if (next === seg) return null;
        return t.slice(0, off) + next + t.slice(off + seg.length);
      });
    var lpDecl = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;]{0,120}?getBean\(\s*["']ListPagePlugin["']\s*\)/.exec(rx.body);
    if (lpDecl) {
      var lpName = lpDecl[1];
      push("M5 项④ 删 ListPagePlugin 判空（非列表站 await undefined.doFilter 抛 TypeError）",
        ["E2 项④ 有判空（if(!" + lpName + ") 或 if(!" + lpName + " && ...)"],
        function () {
          var seg = rx.body, off = (rx.bodyStart || 0) + 1;
          var re = new RegExp("if\\s*\\(\\s*!\\s*" + lpName.replace(/\$/g, "\\$") + "\\s*(\\)|\\s*&&)");
          var mm = re.exec(seg);
          if (!mm) return null;
          var gEnd = statementEnd(seg, mm.index);
          return t.slice(0, off) + seg.slice(0, mm.index) + ";" + seg.slice(gEnd + 1) + t.slice(off + seg.length);
        });
    }
  }
  if (fnC) {
    var cExit = hiddenSide(t, fnC.bodyStart, fnC.bodyEnd);
    if (cExit) push("M6 项⑤ 删 jvCheckEmbyItem 入口短路（后台照发 EMBY 请求）",
      ["F2 项⑤ 函数体内有隐藏期早退"],
      function () { return spliceRange(t, cExit.at, cExit.armEnd, "/* entry guard removed */"); });
  }
  if (fnR) {
    push("M7 项⑤ 反向：给 jvCheckEmbyItemRaw 也加 hidden 短路（绕过路径被污染）",
      ["F5 项⑤ jvCheckEmbyItemRaw 内不得有 hidden 短路（绕过路径保持原样）"],
      function () { return t.slice(0, fnR.bodyStart + 1) + " if (document.hidden) return undefined; " + t.slice(fnR.bodyStart + 1); });
  }
  if (fnScan) {
    var tri = /document\s*\.\s*hidden\s*\?\s*([^:]{1,60}):\s*([^;,)]{1,60})/.exec(fnScan.body);
    if (tri) {
      push("M8 项⑥ 删扫描降频三元（隐藏期也按 2s 全量扫）",
        ["G2 项⑥ 存在隐藏期降频判定（三元或 if 分支，任一写法）"],
        function () { return t.slice(0, fnScan.bodyStart + 1) + fnScan.body.replace(tri[0], "2 === 2") + t.slice(fnScan.bodyEnd); });
      push("M8b 项⑥ 降频幅度不够（隐藏期只放大到 3000ms）",
        ["G3 项⑥ 隐藏期间隔显著放宽（≥5000ms，且 ≥ 可见间隔）"],
        function () {
          var seg = fnScan.body;
          var next = seg.replace(/document\s*\.\s*hidden\s*\?\s*[^:]{1,60}:\s*[^;,)]{1,60}/, "document.hidden ? 3000 : 2000");
          if (next === seg) return null;
          return t.slice(0, fnScan.bodyStart + 1) + next + t.slice(fnScan.bodyEnd);
        });
    }
  }
  return list;
}

/* ============================ 输出 ============================ */

function printSuite(res, quiet) {
  var cur = "";
  res.results.forEach(function (r) {
    var sec = r.name.slice(0, 1);
    if (sec !== cur) { if (!quiet) console.log("--- " + sec + " ---"); cur = sec; }
    if (!r.ok || !quiet) console.log((r.ok ? "  PASS " : "  FAIL ") + r.name + (r.extra ? "  | " + r.extra : ""));
  });
  if (res.info && res.info.length) console.log("  INFO " + res.info.join("  "));
}

function itemSummary(res) {
  var map = {};
  res.results.forEach(function (r) {
    var k = r.name.slice(0, 1);
    map[k] = map[k] || { pass: 0, fail: 0 };
    if (r.ok) map[k].pass++; else map[k].fail++;
  });
  return map;
}

function summarize(res, title) {
  console.log("=== " + title + " ===");
  var m = itemSummary(res);
  Object.keys(m).sort().forEach(function (k) { console.log("  " + k + " 段: PASS " + m[k].pass + " / FAIL " + m[k].fail); });
  res.results.filter(function (r) { return !r.ok; }).forEach(function (r) { console.log("  FAIL " + r.name + (r.extra ? "  | " + r.extra : "")); });
  console.log("pass=" + res.pass + " fail=" + res.fail);
}

function main() {
  var argv = process.argv.slice(2);
  if (argv.indexOf("--list") >= 0) {
    runSuite(RAW).results.forEach(function (r) { console.log(r.name); });
    return process.exit(0);
  }
  var useFixture = argv.indexOf("--fixture") >= 0 || process.env.JV_GATE_FIXTURE === "1";
  var neg = argv.indexOf("--neg") >= 0 || process.env.JV_GATE_NEG === "1";
  var bench = argv.indexOf("--bench") >= 0 || process.env.JV_GATE_BENCH === "1";

  /* --bench：跑组长 L1–L15 变异体（对 --src 指定的实现，默认仓内 src）。
     catch 组必须变红，pass 组必须继续放行 —— 区间语义与调用关系两道都要照章执行。 */
  if (bench) {
    console.log("=== 组长变异体 L1–L15（对 " + SRC + "）===");
    var base = runSuite(RAW);
    console.log("基线：pass=" + base.pass + " fail=" + base.fail + (base.fail === 0 ? "（全绿，可做变异对照）" : "（非全绿：以下 catch 组结论仅供诊断）"));
    var bm = benchMutations(RAW);
    var bOk = 0, bBad = 0, bSkip = 0;
    bm.forEach(function (mu) {
      var mut = null;
      try { mut = mu.run(); } catch (e) { mut = null; }
      if (mut === null || mut === RAW) { console.log("  SKIP " + mu.id + "  | 当前实现无可变异点（沙箱/施工后才有）"); bSkip++; return; }
      var r = runSuite(mut);
      var names = r.results.filter(function (x) { return !x.ok; }).map(function (x) { return x.name; });
      if (mu.kind === "pass") {
        if (r.fail === 0) { console.log("  PASS " + mu.id + "  → 仍全绿（fail=0），区间语义未被收紧"); bOk++; }
        else { console.log("  FAIL " + mu.id + "  → 误红 fail=" + r.fail + "（门把等价调参判成违规）"); bBad++; }
      } else {
        var hit = expectFailed(names, mu.expect);
        if (r.fail > 0 && hit) { console.log("  PASS " + mu.id + "  → 被抓 fail=" + r.fail); bOk++; }
        else { console.log("  FAIL " + mu.id + "  → 漏放 fail=" + r.fail + (hit ? "" : "（预期断言未红：" + mu.expect.join("/") + "）")); bBad++; }
      }
    });
    console.log("=== RESULT ===");
    console.log("变异体=" + bm.length + " 通过=" + bOk + " 失败=" + bBad + " 跳过=" + bSkip);
    process.exit(bBad ? 1 : 0);
  }

  if (useFixture) {
    /* 装置局限告警（只加输出，不动断言）：夹具内部把 SRC 写死成 tests/../src/JAV-MultiTag-V2.user.js，
       **完全不读 --src**。同时传两者时，用户会以为在验 --src 指定的实现，实际验的是仓内 src。 */
    var srcArg = argv.filter(function (a) { return a.indexOf("--src=") === 0; })[0] || (process.env.JV_GATE_SRC ? "JV_GATE_SRC=" + process.env.JV_GATE_SRC : null);
    if (srcArg) {
      console.log("注意：--fixture 不使用 --src，夹具总是基于 tests/../src/JAV-MultiTag-V2.user.js 合成");
      console.log("      （本次传入了 " + srcArg + "，该参数在 --fixture 模式下被忽略）");
    }
    var fixtures = null;
    try { fixtures = require("./_fixture_cross_tab_guard.js"); }
    catch (e) { fixtures = null; }
    if (!fixtures) {
      console.log("=== 无法自证：夹具缺失 ===");
      console.log("  tests/_fixture_cross_tab_guard.js 不在（该文件按仓库约定 tests/_* 被 .gitignore 忽略）。");
      console.log("  说明：正向模式（不带 --fixture）不依赖夹具；自证模式需要夹具在场。");
      console.log("  这是 SKIP，不是 PASS。自证未执行，不得据此宣称门有效。");
      process.exit(2);
    }
    var bad = 0;
    console.log("=== 自证 1/2：三种等价写法都必须全绿（反误红）===");
    ["A", "B", "C"].forEach(function (v) {
      var T = fixtures.build(v);
      var r = runSuite(T);
      summarize(r, "夹具 " + v + "（" + fixtures.describe(v) + "）");
      if (r.fail > 0) bad++;
    });
    console.log("=== 自证 2/2：在夹具 A 上删守卫必须变红（有牙齿）===");
    var fa = fixtures.build("A");
    var muts = mutations(fa);
    var okC = 0, badC = 0;
    muts.forEach(function (mu) {
      var mut = null;
      try { mut = mu.run(); } catch (e) { mut = null; }
      if (mut === null || mut === fa) { console.log("  FAIL " + mu.id + "  | 变异未生效"); badC++; return; }
      var r2 = runSuite(mut);
      var names = r2.results.filter(function (x) { return !x.ok; }).map(function (x) { return x.name; });
      var all = expectFailed(names, mu.expect);
      if (r2.fail > 0 && all) { console.log("  PASS " + mu.id + "  → fail=" + r2.fail); okC++; }
      else { console.log("  FAIL " + mu.id + "  → fail=" + r2.fail + (all ? "" : "，预期未红：" + mu.expect.filter(function (n) { return !names.some(function (a) { return nameMatch(a, n); }); }).join(" / "))); badC++; }
    });
    console.log("=== RESULT ===");
    console.log("夹具 ×3 全绿=" + (bad === 0 ? "是" : "否(" + bad + " 个红)") + "；变异通过=" + okC + " 失败=" + badC);
    console.log("pass=" + (3 - bad + okC) + " fail=" + (bad + badC));
    process.exit(bad + badC ? 1 : 0);
  }

  if (neg) {
    console.log("=== 负向自证：在真实 src 上删守卫，门必须变红 ===");
    var base = runSuite(RAW);
    if (base.fail > 0) {
      console.log("  前提不成立：当前 src 正向已有 " + base.fail + " 条 FAIL，无法做「删守卫才变红」对照。");
      console.log("  （施工前属正常；施工后必须先全绿再跑本模式）");
      process.exit(2);
    }
    console.log("  正向前提：pass=" + base.pass + " fail=0");
    var ms = mutations(RAW).concat(benchMutations(RAW).map(function (m) {
      return { id: "[" + m.kind + "] " + m.id, expect: m.expect, run: m.run, kind: m.kind };
    }));
    /* 期望清单：按「该基底上应有的破坏点」列 id，再与实际生成的 id 对账 ——
       某个变异体因定位逻辑失效而根本没生成时，分母会缩水（这正是 t13 的假绿来源）。 */
    var requiredIds = benchMutations.requiredIds ? benchMutations.requiredIds(RAW) : null;
    var actualIds = benchMutations(RAW).map(function (m) { return m.id.split(" ")[0]; });
    var okN = 0, badN = 0, skippedN = 0, skippedIds = [];
    ms.forEach(function (mu) {
      var mut = null, locFail = false;
      try { mut = mu.run(); } catch (e) { locFail = true; }
      /* 装置纪律（t13）：**定位失败 = 失败，不允许静默跳过**。
         早前「跳过」不计数，导致分母缩水、`--neg` 打出满分假绿（L19/L23/L24 在合写形态下根本没跑）。 */
      if (locFail || mut === null || mut === RAW) {
        console.log("  FAIL " + mu.id + "  | 变异定位失败 / 未生效（计入失败，不算跳过）");
        badN++; skippedN++; skippedIds.push(mu.id.split(" ")[0]);
        return;
      }
      var r3 = runSuite(mut);
      var nm = r3.results.filter(function (x) { return !x.ok; }).map(function (x) { return x.name; });
      var all2 = mu.kind === "pass" ? true : expectFailed(nm, mu.expect);
      if (mu.kind === "pass") {
        if (r3.fail === 0) { console.log("  PASS " + mu.id + "  → 仍全绿（区间语义未被收紧）"); okN++; }
        else { console.log("  FAIL " + mu.id + "  → 误红 fail=" + r3.fail); badN++; }
        return;
      }
      if (r3.fail > 0 && all2) { console.log("  PASS " + mu.id + "  → fail=" + r3.fail); okN++; }
      else { console.log("  FAIL " + mu.id + "  → fail=" + r3.fail + (all2 ? "" : "，预期未红：" + mu.expect.filter(function (n) { return !nm.some(function (a) { return nameMatch(a, n); }); }).join(" / "))); badN++; }
    });
    console.log("=== RESULT ===");
    /* 分母对账：应有 vs 实有，缺一个就是「静默跳过」，判失败 */
    var missing = [];
    if (requiredIds) requiredIds.forEach(function (id) { if (actualIds.indexOf(id) < 0) missing.push(id); });
    var executedN = ms.length - skippedN;
    /* 三数必须同时出现（组长口径）：总数 / 实际执行数 / 跳过数。
       本门把「定位失败」视同「跳过」的一种 —— 但**计入失败**，不允许静默跳过。 */
    console.log("变异体总数=" + ms.length + "  实际执行数=" + executedN + "  跳过数=" + skippedN + "  通过=" + okN + "  失败=" + badN);
    if (requiredIds) console.log("分母对账：应有 " + requiredIds.length + " 个 / 实有 " + actualIds.length + " 个" + (missing.length ? " / 缺失 " + missing.join(",") : " / 无缺失"));
    if (missing.length) {
      console.log("⚠️  告警：本基底上应生成但**未生成**的变异体：" + missing.join(",") + " —— 分母缩水，本次 --neg 结论作废。");
      badN++;
    }
    if (skippedN > 0) console.log("⚠️  告警：有 " + skippedN + " 个变异体**定位失败**（" + skippedIds.join(",") + "）—— 分母已失真，本次 --neg 结论作废，先修变异器定位。");
    console.log("变异数=" + ms.length + " 通过=" + okN + " 失败=" + badN);
    process.exit(badN ? 1 : 0);
  }

  console.log("=== verify_cross_tab_guard.js（批次1 斩环六项，语义门）===");
  console.log("src: " + SRC + "  行数=" + RAW.split("\n").length);
  var res = runSuite(RAW);
  printSuite(res, false);
  console.log("=== RESULT ===");
  var mm = itemSummary(res);
  Object.keys(mm).sort().forEach(function (k) { console.log("  " + k + " 段: PASS " + mm[k].pass + " / FAIL " + mm[k].fail); });
  console.log("pass=" + res.pass + " fail=" + res.fail);
  var hid = countRe(RAW, /document\s*\.\s*hidden/g), vis = countRe(RAW, /visibilitychange/g);
  console.log("事实核对：document.hidden x" + hid + "，visibilitychange x" + vis);
  console.log(res.fail === 0 ? "结论：六项语义全部到位（真机判据另见 notes/V0.01/079 §4.3，本门不替代）"
    : "结论：" + res.fail + " 条语义断言未达标 —— 对应批次1 项未施工或施工走样");
  process.exit(res.fail ? 1 : 0);
}

if (require.main === module) main();
module.exports = { runSuite: runSuite, mutations: mutations, benchMutations: benchMutations, fnRange: fnRange, receiverRange: receiverRange };
