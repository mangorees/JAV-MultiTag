#!/usr/bin/env node
/**
 * verify_no_tdz.js —— 「初始化器引用自身绑定」（TDZ）常驻门（编号 087）
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ ⚠️ 能力边界（先读这段，再看下面）                                          │
 * │                                                                          │
 * │ 本门**只覆盖一类**缺陷：`const|let|var X = <init>` 的 `<init>` 内部读取了  │
 * │ 正在初始化的 `X` 自身。                                                  │
 * │                                                                          │
 * │ 本门**不覆盖**「声明之前就使用」（同一作用域里先用了、后声明）。           │
 * │   例：`section("…" + WHITELIST.length); const WHITELIST = […];`           │
 * │   → 本门 0 命中，运行即抛 ReferenceError。**这不是漏了，是划界。**        │
 * │   理由见报告 087 §7.3：做对它需要完整作用域树 + 形参表 + 提升规则；        │
 * │   任何保守近似都会产生只能靠白名单消掉的误报，而本项目禁止用白名单压误报。 │
 * │   实测依据：朴素判据在真实仓库扫出的 5 条「声明前使用」100% 是形参误报。   │
 * │                                                                          │
 * │ 同样不覆盖：跨函数/跨块初始化顺序、class 字段与静态块顺序、eval 与         │
 * │   new Function 内代码、动态属性 obj[k]、解构声明（src 当前 0 处）、        │
 * │   多声明符中的非首个绑定。完整清单见报告 087 §7.2。                       │
 * │                                                                          │
 * │ 所以：遇到「不是有 TDZ 门吗，怎么没抓到」时，先确认它属于上面哪一类。      │
 * │ 若属于盲区，请不要改本门去迁就，也不要加白名单 —— 另立一道门。            │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * ============================================================================
 * 为什么需要这道门（写进报告开头的那句话）
 * ============================================================================
 *   `node --check` 只做**语法**检查；`const x = …x…` 是完全合法的语法。
 *   TDZ（Temporal Dead Zone）是**运行时**错误：初始化器执行时，该绑定尚在 TDZ 中，
 *   任何读取都抛 `ReferenceError: Cannot access 'x' before initialization`。
 *   ⇒ 静态语法门对这类缺陷结构性失明。
 *   本仓库至今没有任何一项门禁覆盖「初始化器引用自身绑定」这一类（20 项门禁全数不覆盖）。
 *
 * ============================================================================
 * 已发生的三起同类真缺陷（全部逃过了当时的全部门禁）
 * ============================================================================
 *   1) ui-eng 写的 `const $ = opt.jq || (hasJQuery() ? (typeof $ === "function" ? $ : jQuery) : null)`
 *      （曾位于 src 的列表页主链与另一处）——`const $` 的初始化器引用 `$` 自身。
 *      真实运行**不传 jq** 时必然抛 ReferenceError；而门禁一直传 `{jq: $}` 走 `||` 短路，
 *      所以从没暴露。抓出它的是业务回归测试，不是任何静态门。
 *   2) src `openWaitCheckWindows()` 内的
 *      `const settings = opt.settings && typeof opt.settings === "object" ? settings : {};`
 *      同文件另三处（`const s = settings && …`）写法都是对的，只有这一处左边也写成了 `settings`。
 *      实测抛 `ReferenceError: Cannot access 'settings' before initialization`，而 `node --check` exit 0。
 *      更糟：该函数没有任何门禁覆盖。
 *   3) reviewer2 自查时把 `section("…" + WHITELIST.length …)` 写在 `const WHITELIST` **之前**
 *      ——同类（声明前使用），`--check` 0，实跑才炸。
 *
 * ============================================================================
 * 本脚本做什么
 * ============================================================================
 *   纯静态文本分析：读真实 src（不执行、不用 vm、不建 DOM stub、不联网、不写文件），
 *   词法掩码 → 提取 `const|let|var <name> = <init>` → **正确切出初始化器边界** →
 *   在边界内找**同名裸标识符**（排除 `obj.name` 属性访问、字符串/模板串文本、对象字面量键名位置、
 *   多声明符的后续声明符、同名嵌套重声明之后的引用）。
 *
 *   为什么「边界」是本题的主要工作量：朴素的「截到行尾」实现会在真实 src 上产生 4 条疑似命中，
 *   其中 3 条是**同一行内后续语句**误伤（`const s = ctx.settings || {}; const root = s.serverUrl || …`
 *   的第二个 `s`）、1 条是 `const it = list[i]` 后面紧跟 `out[i] = await checkDuplicate(it…)` 的 `it`。
 *   正确做法是：从 `=` 起逐字符扫描，维护 () [] {} 深度，**深度 0 处的 `;` 或换行才终止**，
 *   字符串/模板/正则已被掩码成空格（所以其中的 `;` 不会误终止），括号内的 `;` 因深度 > 0 不终止；
 *   深度 0 的 `,` 若后接「标识符 =」或 `{`/`[`（多声明符 / 解构声明符）也终止。
 *   **本脚本不使用任何名字白名单来压误报。**
 *
 * ============================================================================
 * 证据：这类 bug 现在真的会被抓住（不是「我认为有门」）
 * ============================================================================
 *   MUT4 实测（%TEMP% 副本，仓库零改动；先 `--check` exit 0 再 grep 确认变异落地）：
 *     注入 ui-eng 当年的那个形态
 *       `const jqProbe = opt.jq || (typeof jqProbe === "function" ? jqProbe : null);`
 *     → 本门 exit 1，T-2 报 1 条。**当年它逃过了全部 20 项门禁，现在红。**
 *   对照 MUT2/MUT3（`const aa = opt.aa;` / `const s2 = opt; const y2 = s2.y;`）均 exit 0，
 *   说明门是精准咬合而非大面积误报。
 *
 *   自证设计上的一个要点（推广给后续所有带自证的门）：
 *     `buggy ≠ fixed` 只能证明「有差异」，**证不了「fixed 是对的」**。
 *     故 S 组每条 fixture 里同时放一条**真 TDZ**，要求 buggy 与 fixed 在
 *     「真命中」上都必须是 1（输出里的「真命中保持=1」列）。
 *     否则「把实现改坏到什么都不报」也会满足「两者不同」这个条件。
 *
 * ============================================================================
 * 用法
 * ============================================================================
 *   node tests/verify_no_tdz.js                      # 常规（真实 src，常态跑，无 gate 开关）
 *   JAVMT_SRC=<绝对路径副本> node tests/verify_no_tdz.js   # 对副本跑（MUT / 负对照用）
 *   JAVMT_TDZ_BUG=a|b|c node tests/verify_no_tdz.js  # **故障注入**：主扫描改用已知 buggy 实现，
 *                                                    # 仅用于演示「当年的实现为什么漏/误」，绝不用于收口
 *   退出码：0 = 无 FAIL；1 = 至少一条 FAIL。
 *
 * ============================================================================
 * 三条纪律（源自 083 的教训）
 * ============================================================================
 *   纪律 1：先 `node --check` exit 0（本脚本自己也要过），再谈结论。
 *   纪律 2：变异必须证明「真的落地」（MUT 组由外部脚本 grep 计数断言），不响的红绿不算证据。
 *   纪律 3：**实现自证（S 组）常驻**——每个已知 bug 保留一条 `__buggy` 复现路径，断言
 *           「buggy 给出已知错误答案、fixed 给出正确答案，两者必须不同」。
 *           083 的第 4 个 bug（`matchAll` 用 `String.match` 不返回捕获组，字段静默全变 `?`，门照样 PASS）
 *           证明了：**「断言失败」与「探针取错样本」长得一模一样**。所以自证是必需品。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const SRC_PATH =
  process.env.JAVMT_SRC || path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");
const BUG = String(process.env.JAVMT_TDZ_BUG || "").trim();

// ============================================================================
// 断言框架
// ============================================================================
let passCount = 0;
let failCount = 0;
let warnCount = 0;
const failures = [];

function pass(id, name, detail) {
  passCount++;
  console.log("[PASS] " + id + " " + name + (detail ? " | " + detail : ""));
}
function fail(id, name, detail) {
  failCount++;
  failures.push({ id: id, name: name, detail: detail || "" });
  console.log("[FAIL] " + id + " " + name + (detail ? " | " + detail : ""));
}
function warn(id, name, detail) {
  warnCount++;
  console.log("[WARN] " + id + " " + name + (detail ? " | " + detail : ""));
}
function section(title) {
  console.log("");
  console.log("=".repeat(78));
  console.log(title);
  console.log("=".repeat(78));
}
function info(line) {
  console.log("       " + line);
}

// ============================================================================
// 词法层：把「代码」以外的字符涂成空格（长度不变、行号不变）
// ----------------------------------------------------------------------------
// 掩码对象：行注释 / 块注释 / 单双引号字符串 / 模板串的**字面量部分** / 正则字面量。
// 模板串 `${ … }` 内的表达式按**代码**保留（`const t = `${t}`;` 是真 TDZ，必须能抓到）。
// bugInject === "b" → 故意不掩码字符串与模板串（复现「字符串里的同名被算命中」）。
// ============================================================================
const REGEX_PREV_CHARS = "(,=:[!&|?{};+-*/%<>~^";
const REGEX_PREV_WORDS = [
  "return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
  "case", "do", "else", "yield", "await",
];

function maskCode(text, bugInject) {
  const n = text.length;
  const out = new Array(n);
  for (let k = 0; k < n; k++) out[k] = text[k];
  const keepStrings = bugInject === "b";

  function blank(from, to) {
    for (let k = from; k < to && k < n; k++) {
      if (text[k] !== "\n" && text[k] !== "\r") out[k] = " ";
    }
  }
  /** 跳过单双引号字符串，返回闭合引号之后的下标；keepStrings 时不涂。 */
  function skipString(start) {
    const quote = text[start];
    let k = start + 1;
    while (k < n) {
      if (text[k] === "\\") { k += 2; continue; }
      if (text[k] === quote) { k++; break; }
      if (text[k] === "\n") break; // 未闭合，容错
      k++;
    }
    if (!keepStrings) blank(start, k);
    return k;
  }
  /** 跳过模板串整体（含 `${}` 内的代码保留），返回闭合反引号之后的下标。 */
  function scanTemplate(start) {
    let k = start + 1;
    let litStart = start;
    while (k < n) {
      if (text[k] === "\\") { k += 2; continue; }
      if (text[k] === "`") { k++; break; }
      if (text[k] === "$" && text[k + 1] === "{") {
        if (!keepStrings) blank(litStart, k);
        let depth = 1;
        let j = k + 2;
        while (j < n && depth > 0) {
          const ch = text[j];
          if (ch === "\\") { j += 2; continue; }
          if (ch === '"' || ch === "'") { j = skipString(j); continue; }
          if (ch === "`") { j = scanTemplate(j); continue; }
          if (ch === "{") depth++;
          else if (ch === "}") { depth--; if (depth === 0) { j++; break; } }
          j++;
        }
        litStart = j;
        k = j;
        continue;
      }
      k++;
    }
    if (!keepStrings) blank(litStart, k);
    return k;
  }
  /** 正则字面量：转义、字符类 […]，到闭合 `/` 与 flags。 */
  function scanRegex(start) {
    let k = start + 1;
    let inClass = false;
    while (k < n) {
      const c = text[k];
      if (c === "\\") { k += 2; continue; }
      if (c === "\n") break; // 未闭合，容错
      if (c === "[") inClass = true;
      else if (c === "]") inClass = false;
      else if (c === "/" && !inClass) { k++; break; }
      k++;
    }
    while (k < n && /[a-z]/i.test(text[k])) k++;
    blank(start, k);
    return k;
  }

  let i = 0;
  let prevSig = "";
  while (i < n) {
    const c = text[i];
    const c2 = text[i + 1];
    if (c === "/" && c2 === "/") {
      let j = i;
      while (j < n && text[j] !== "\n") j++;
      blank(i, j);
      i = j;
      continue;
    }
    if (c === "/" && c2 === "*") {
      let j = i + 2;
      while (j < n && !(text[j] === "*" && text[j + 1] === "/")) j++;
      j = Math.min(n, j + 2);
      blank(i, j);
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      i = skipString(i);
      prevSig = '"';
      continue;
    }
    if (c === "`") {
      i = scanTemplate(i);
      prevSig = "`";
      continue;
    }
    if (c === "/" && isRegexStart(prevSig, text, i)) {
      i = scanRegex(i);
      prevSig = "/re/";
      continue;
    }
    if (!/\s/.test(c)) prevSig = c;
    i++;
  }
  return out.join("");
}

function isRegexStart(prevSig, text, i) {
  if (prevSig === "") return true;
  if (prevSig === "/re/") return false;
  if (prevSig === '"' || prevSig === "`") return false;
  if (REGEX_PREV_CHARS.indexOf(prevSig) >= 0) return true;
  if (/[A-Za-z_$]/.test(prevSig)) {
    // 前一个记号是标识符：只有它是关键字（return/typeof/…）时 `/` 才是正则起点
    let j = i - 1;
    while (j >= 0 && /\s/.test(text[j])) j--;
    let k = j;
    while (k >= 0 && /[A-Za-z0-9_$]/.test(text[k])) k--;
    const word = text.slice(k + 1, j + 1);
    return REGEX_PREV_WORDS.indexOf(word) >= 0;
  }
  return false;
}

// ============================================================================
// 行号工具
// ============================================================================
function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return starts;
}
function lineOf(lineStarts, idx) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= idx) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

// ============================================================================
// 初始化器边界（本题核心）
// ----------------------------------------------------------------------------
// 从 `=` 之后开始逐字符扫描（在**掩码文本**上，因此字符串/注释/正则已是空格）：
//   · 维护 () [] {} 深度
//   · 深度 0 处遇 `;` → 终止
//   · 深度 0 处遇换行 → 若上一代码字符是「可续行」的运算符/开括号则继续，否则终止（ASI）
//   · 深度 0 处遇 `,`，若后接「标识符 =」或 `{` / `[` → 终止（多声明符 / 解构声明符）
// 返回 { from, to } —— 初始化器在掩码文本中的 [from, to) 区间。
// ============================================================================
const CONT_CHARS = "+-*/%,?:=&|^<>~!([{.";

function scanInitializer(masked, start, bugMode) {
  const n = masked.length;

  // 故障注入 a：朴素实现——以行尾为界，不理分号、不理括号、不理字符串（复现 captain 一次性脚本）
  if (bugMode === "a") {
    let j = start;
    while (j < n && masked[j] !== "\n") j++;
    let from = start;
    while (from < j && /\s/.test(masked[from])) from++;
    return { from: from, to: j };
  }

  // 跳过前导空白（含换行：「const x =\n    expr;」很常见）
  let i = start;
  while (i < n && /\s/.test(masked[i])) i++;
  const from = i;
  let depth = 0;
  let lastCode = "=";

  while (i < n) {
    const c = masked[i];
    if (c === "(" || c === "[" || c === "{") {
      depth++;
      lastCode = c;
      i++;
      continue;
    }
    if (c === ")" || c === "]" || c === "}") {
      depth--;
      i++;
      if (depth < 0) return { from: from, to: i };
      lastCode = c;
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (depth <= 0 && CONT_CHARS.indexOf(lastCode) < 0) return { from: from, to: i };
      i++;
      continue;
    }
    if (c === ";") {
      if (depth <= 0) return { from: from, to: i };
      i++;
      continue;
    }
    if (c === "," && depth <= 0) {
      let j = i + 1;
      while (j < n && /\s/.test(masked[j])) j++;
      if (/[A-Za-z_$]/.test(masked[j] || "")) {
        let k = j;
        while (k < n && /[A-Za-z0-9_$]/.test(masked[k])) k++;
        while (k < n && /\s/.test(masked[k])) k++;
        if (masked[k] === "=") return { from: from, to: i }; // `const a = 1, b = a;`
      } else if (masked[j] === "{" || masked[j] === "[") {
        return { from: from, to: i }; // `const a = 1, { b } = o;`
      }
      i++;
      continue;
    }
    if (!/\s/.test(c)) lastCode = c;
    i++;
  }
  return { from: from, to: n };
}

// ============================================================================
// 延迟执行区（deferred body）掩码
// ----------------------------------------------------------------------------
// TDZ 的本质是「初始化器**求值**时读取尚未初始化的绑定」。函数体是**延迟求值**的：
//     const fn = function () { return fn(); };   // 合法
//     const fn = () => fn();                     // 合法
//     const fn = (function () { return fn; })();  // 立即执行 ⇒ 真 TDZ
// 若不区分，这道门会在合法的递归/自引用函数闭包上误红 —— 误报是常驻门被关掉的头号原因。
// 判定规则（保守）：
//   · `{…}` 直接跟在 `)` 或 `=>` 之后 ⇒ 视为函数体/方法体；**除非紧跟 `(` 调用**
//     （含 `})()` 这种「分组后立即调用」形态）
//   · `=>` 后的表达式体 ⇒ 同样延迟，除非紧跟调用
// 未识别的构造（如 getter、class 字段）一律**不掩码**（宁可误报，交给报告 §6 的边界清单）。
// ============================================================================
function computeDeferredMask(seg) {
  const L = seg.length;
  const mask = new Array(L);
  for (let k = 0; k < L; k++) mask[k] = false;

  function mark(from, to) {
    for (let k = from; k < to && k < L; k++) mask[k] = true;
  }
  function nextNonSpace(j) {
    while (j < L && /\s/.test(seg[j])) j++;
    return j;
  }
  function prevNonSpace(j) {
    while (j >= 0 && /\s/.test(seg[j])) j--;
    return j;
  }
  function matchBrace(open) {
    let d = 0;
    for (let k = open; k < L; k++) {
      if (seg[k] === "{") d++;
      else if (seg[k] === "}") { d--; if (d === 0) return k; }
    }
    return L - 1;
  }
  function matchParenBackward(close) {
    let d = 0;
    for (let k = close; k >= 0; k--) {
      if (seg[k] === ")") d++;
      else if (seg[k] === "(") { d--; if (d === 0) return k; }
    }
    return 0;
  }
  function matchParenForward(open) {
    let d = 0;
    for (let k = open; k < L; k++) {
      if (seg[k] === "(") d++;
      else if (seg[k] === ")") { d--; if (d === 0) return k; }
    }
    return L - 1;
  }
  /** `closeOrEnd` 之后是否紧跟调用（含 `})()` 这种分组后立即调用）。 */
  function isInvoked(closeOrEnd) {
    let j = nextNonSpace(closeOrEnd + 1);
    if (seg[j] === "(") return true;
    if (seg[j] === ")") {
      const k = nextNonSpace(j + 1);
      if (seg[k] === "(") return true;
    }
    return false;
  }
  /** 表达式体（箭头函数的无花括号形态）的结束位置。 */
  function exprEnd(start) {
    let d = 0;
    let k = start;
    while (k < L) {
      const c = seg[k];
      if (c === "(" || c === "[" || c === "{") d++;
      else if (c === ")" || c === "]" || c === "}") { if (d === 0) return k; d--; }
      else if (d === 0 && (c === "," || c === ";")) return k;
      k++;
    }
    return k;
  }

  // ---- 1) `function` 形态：参数表 + 函数体整体视为延迟执行区（含参数名遮蔽） ----
  const fnRe = /\bfunction\b/g;
  let fm;
  while ((fm = fnRe.exec(seg)) !== null) {
    let j = nextNonSpace(fm.index + 8);
    // 可选函数名
    if (/[A-Za-z_$]/.test(seg[j] || "")) {
      while (j < L && /[A-Za-z0-9_$]/.test(seg[j])) j++;
      j = nextNonSpace(j);
    }
    if (seg[j] !== "(") continue;
    const paramsClose = matchParenForward(j);
    const bodyOpen = nextNonSpace(paramsClose + 1);
    if (seg[bodyOpen] !== "{") {
      // 形如 `function (a)` 的非法/异常形态：至少掩掉参数表
      if (!isInvoked(paramsClose)) mark(j, paramsClose + 1);
      continue;
    }
    const bodyClose = matchBrace(bodyOpen);
    if (!isInvoked(bodyClose)) mark(fm.index, bodyClose + 1);
  }

  // ---- 2) `=>` 形态：参数部分 + 体（花括号块或表达式）整体视为延迟执行区 ----
  let i = 0;
  while (i < L) {
    if (seg[i] === "=" && seg[i + 1] === ">") {
      // 参数起点：回退一个 `(...)` 或单个标识符
      const arrowAt = i;
      const back = prevNonSpace(arrowAt - 1);
      let paramStart = arrowAt;
      if (seg[back] === ")") paramStart = matchParenBackward(back);
      else {
        let k = back;
        while (k >= 0 && /[A-Za-z0-9_$]/.test(seg[k])) k--;
        paramStart = k + 1;
      }
      const j = nextNonSpace(arrowAt + 2);
      let end;
      if (seg[j] === "{") end = matchBrace(j);
      else end = exprEnd(j);
      if (!isInvoked(end)) mark(paramStart, end + 1);
      i = end + 1;
      continue;
    }
    i++;
  }

  // ---- 3) 兜底：非 `function`/`=>` 而来、但紧跟 `)` 的 `{…}`（方法体 / 回调体） ----
  i = 0;
  while (i < L) {
    if (seg[i] === "{") {
      let p = prevNonSpace(i - 1);
      if (p >= 0 && seg[p] === ")") {
        const close = matchBrace(i);
        if (!isInvoked(close)) mark(i, close + 1);
        i = close + 1;
        continue;
      }
    }
    i++;
  }
  return mask;
}

// ============================================================================
// 声明扫描 + 同名裸标识符判定
// ============================================================================
const DECL_RE = /\b(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g;

function escRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 扫描一段源码，返回 { hits, declCount }。
 * hit = { line, col, kind, name, text, reason }
 * 仅 const / let 命中计入 FAIL（var 无 TDZ，见 T-2 的 WARN 处理）。
 */
function scanTdz(text, options) {
  const opt = options || {};
  const bugMode = opt.bug || "";
  const masked = maskCode(text, bugMode);
  const lineStarts = buildLineStarts(text);
  const rawLines = text.split("\n");
  const hits = [];
  let declCount = 0;

  DECL_RE.lastIndex = 0;
  let m;
  while ((m = DECL_RE.exec(masked)) !== null) {
    const kind = m[1];
    const name = m[2];
    if (!name) continue;
    declCount++;

    const kindLen = kind.length;
    const nameRel = m[0].indexOf(name, kindLen);
    if (nameRel < 0) continue;
    const nameIdx = m.index + nameRel;
    const initStart = m.index + m[0].length; // `=` 之后

    const span = scanInitializer(masked, initStart, bugMode);
    if (span.to <= span.from) continue;
    const slice = masked.slice(span.from, span.to);
    // 延迟执行区：初始化器里的函数体/箭头函数体（未被立即调用）= 不是 TDZ
    const deferred = bugMode === "d" ? null : computeDeferredMask(slice);

    // 同名**嵌套重声明**（保守处理）：初始化器里若出现 `const|let|var <name> =`，其后的同名引用
    // 可能指向内层绑定而非本绑定 —— 一律不计（宁可漏报，不误报）。
    const nestedRe = new RegExp("\\b(?:const|let|var)\\s+" + escRe(name) + "\\b");
    const nested = nestedRe.exec(slice);
    const nestedAt = nested ? nested.index : -1;

    const selfRe = new RegExp("(?<![\\w$])" + escRe(name) + "(?![\\w$])", "g");
    let s;
    while ((s = selfRe.exec(slice)) !== null) {
      const rel = s.index;
      if (nestedAt >= 0 && rel > nestedAt) continue;

      const abs = span.from + rel;
      const inDeferred = deferred ? deferred[rel] === true : false;

      // 排除 1：属性访问 `obj.name` / `obj?.name`
      if (bugMode !== "c") {
        let p = abs - 1;
        while (p >= 0 && (masked[p] === " " || masked[p] === "\t" || masked[p] === "\r" || masked[p] === "\n")) p--;
        if (p >= 0 && masked[p] === ".") continue;
      }

      // 排除 2：对象字面量的键名位置 `{ name: … }` / `, name: …`
      const afterMatch = abs + name.length;
      let q = afterMatch;
      while (q < masked.length && (masked[q] === " " || masked[q] === "\t")) q++;
      if (masked[q] === ":" && masked[q + 1] !== ":") {
        let p2 = abs - 1;
        while (p2 >= 0 && /\s/.test(masked[p2])) p2--;
        if (p2 >= 0 && (masked[p2] === "{" || masked[p2] === ",")) continue;
      }

      const ln = lineOf(lineStarts, abs);
      const col = abs - lineStarts[ln - 1] + 1;
      hits.push({
        line: ln,
        col: col,
        kind: kind,
        name: name,
        text: String(rawLines[ln - 1] || "").trim(),
        deferred: inDeferred,
        reason: inDeferred
          ? "出现在延迟执行区（函数体/箭头函数），求值时绑定已完成初始化 → 不是 TDZ"
          : kind === "var"
            ? "var 无 TDZ（合法但几乎必然是笔误）"
            : "初始化器读取自身绑定 → 运行时 ReferenceError",
      });
    }
  }
  return { hits: hits, declCount: declCount, masked: masked };
}

function constLetHits(result) {
  return result.hits.filter(function (h) { return h.kind !== "var" && !h.deferred; });
}
function deferredHits(result) {
  return result.hits.filter(function (h) { return h.deferred; });
}

function dumpHits(title, hits) {
  if (!hits.length) {
    info(title + "：0 条");
    return;
  }
  info(title + "：" + hits.length + " 条");
  hits.forEach(function (h, i) {
    info("  " + (i + 1) + ". L" + h.line + ":" + h.col + " [" + h.kind + " " + h.name + "] " + h.text);
  });
}

// ============================================================================
// 主流程
// ============================================================================
section("verify_no_tdz.js —— TDZ（初始化器引用自身绑定）常驻门（编号 087）");
info("src = " + SRC_PATH);
if (BUG) {
  console.log("");
  console.log("!!! 警告：JAVMT_TDZ_BUG=" + BUG + " —— 主扫描正在使用已知 buggy 实现，");
  console.log("!!! 本输出仅用于演示当年的误判/漏判，**不可用于收口**。");
}

if (!fs.existsSync(SRC_PATH)) {
  console.error("[FATAL] 找不到 src：" + SRC_PATH);
  process.exit(2);
}

const rawBytes = fs.readFileSync(SRC_PATH);
const srcText = rawBytes.toString("utf8");
const srcBytes = rawBytes.length;
const srcSha = require("crypto").createHash("sha256").update(rawBytes).digest("hex").toUpperCase();
const srcLines = srcText.split("\n").length;

info("字节 = " + srcBytes + " / 行 = " + srcLines + " / sha256 = " + srcSha);
// 换行符实测（任务单说本仓库是 CRLF，实测以本行输出为准 —— 见报告 §1）
let crlf = 0;
let loneLf = 0;
for (let i = 0; i < rawBytes.length; i++) {
  if (rawBytes[i] === 10) { if (i > 0 && rawBytes[i - 1] === 13) crlf++; else loneLf++; }
}
info("换行符实测：CRLF = " + crlf + " / 单个 LF = " + loneLf +
  "（扫描器对两种都兼容：行号按 \\n 计，\\r 当空白）");

// ---------------------------------------------------------------------------
section("T 组：真实 src 扫描结果");
// ---------------------------------------------------------------------------
const result = scanTdz(srcText, { bug: BUG });

info("被扫描的 `const|let|var <name> = …` 声明数 = " + result.declCount);

// T-0：反「探针取错样本」护栏 —— 声明数必须量级合理。
//      若掩码或声明正则写错，declCount 会掉到 0/个位数，而命中数同样为 0 ⇒ 假绿。
//      基线：2026-11-22 08:15:39 的 src（163841 B / 3263 行）实测 521 条；阈值取 400 留足余量，
//      但它只是「扫描确实跑起来了」的下限，不是覆盖率承诺。
if (result.declCount >= 400) {
  pass("T-0", "探针取到足量样本（防「0 声明 ⇒ 0 命中」假绿）", "declCount=" + result.declCount + " ≥ 400");
} else {
  fail("T-0", "探针取到的样本过少，扫描很可能没生效",
    "实际 declCount=" + result.declCount + "，期望 ≥ 400；请先查掩码/声明正则");
}

// T-1：掩码不改变长度（否则行号/列号全错）
if (result.masked.length === srcText.length) {
  pass("T-1", "掩码等长（行号列号可信）", "len=" + result.masked.length);
} else {
  fail("T-1", "掩码改变了文本长度，行号不可信",
    "期望 " + srcText.length + "，实际 " + result.masked.length);
}

const realHits = constLetHits(result);
const varHits = result.hits.filter(function (h) { return h.kind === "var"; });

console.log("");
dumpHits("const/let 命中（真 TDZ）", realHits);

// T-2：核心断言
if (realHits.length === 0) {
  pass("T-2", "真实 src 无「初始化器引用自身绑定」", "const/let 命中 0 条");
} else {
  fail("T-2", "真实 src 存在「初始化器引用自身绑定」",
    "const/let 命中 " + realHits.length + " 条：" +
    realHits.map(function (h) { return "L" + h.line + ":" + h.col + " [" + h.name + "]"; }).join("，"));
}

// T-3：var 分支只警告（`var x = x` 合法，值是 undefined，不抛错）
if (varHits.length === 0) {
  pass("T-3", "无 `var x = x` 形态（合法但通常是笔误）", "命中 0 条");
} else {
  warn("T-3", "存在 `var x = x` 形态（不抛错，但几乎必然是笔误）",
    varHits.map(function (h) { return "L" + h.line + ":" + h.col; }).join("，"));
}

// T-5：延迟执行区命中只记录不判红（合法的自引用函数闭包很多）
const deferred = deferredHits(result);
if (deferred.length === 0) {
  pass("T-5", "无「延迟执行区自引用」（函数体/箭头函数体内的同名）", "命中 0 条");
} else {
  console.log("");
  dumpHits("延迟执行区命中（不判红，仅记录）", deferred);
  pass("T-5", "延迟执行区自引用已与真 TDZ 分离",
    deferred.length + " 条归入「非 TDZ」，不计入 T-2");
}

// T-4：本门的**分辨力**——在真实数据上，朴素实现（buggy a）必须比正确实现多报。
//      若两者相等，说明这道门其实没有真正处理「初始化器边界」，随时可能退化成 buggy 版。
if (!BUG) {
  const naive = constLetHits(scanTdz(srcText, { bug: "a" }));
  if (naive.length > realHits.length) {
    pass("T-4", "边界处理确有分辨力（朴素实现多报，本实现不误报）",
      "朴素(截到行尾)=" + naive.length + " 条 / 本实现=" + realHits.length + " 条");
  } else {
    fail("T-4", "边界处理没有分辨力，本门可能已退化",
      "朴素实现 " + naive.length + " 条 vs 本实现 " + realHits.length + " 条（期望朴素 > 本实现）");
  }
  console.log("");
  dumpHits("（对照）朴素实现「截到行尾」的误报", naive);
} else {
  info("T-4 跳过：JAVMT_TDZ_BUG 生效时不比较");
}

// ---------------------------------------------------------------------------
section("F 组：负对照（内置 fixture，必须长绿）");
// ---------------------------------------------------------------------------
// 每条 fixture 断言「本实现给出的命中数」，覆盖任务单要求的三组 + 补充形态。
const FIXTURES = [
  {
    id: "F-1", name: "注入 `const tdzz = tdzz;` → 必须命中 1 条",
    code: "function f() {\n    const tdzz = tdzz;\n}\n",
    expect: 1,
  },
  {
    id: "F-2", name: "`const a = obj.a;`（属性访问，同名）→ 必须 0 条",
    code: "function f(obj) {\n    const a = obj.a;\n}\n",
    expect: 0,
  },
  {
    id: "F-3", name: "`const s2 = x; const y = s2.z;`（同名在后一句）→ 必须 0 条",
    code: "function f(x) {\n    const s2 = x; const y = s2.z;\n}\n",
    expect: 0,
  },
  {
    id: "F-4", name: "`const s = ctx.settings || {}; const root = s.serverUrl || \"x\";`（同句后续语句）→ 必须 0 条",
    code: "function f(ctx) {\n    const s = ctx.settings || {}; const root = s.serverUrl || \"http://127.0.0.1:8096\";\n}\n",
    expect: 0,
  },
  {
    id: "F-5", name: "`const it = list[i]; out[i] = await dup(it);`（同句后续调用）→ 必须 0 条",
    code: "async function f(list, out) {\n    const it = list[0]; out[0] = await dup(it);\n}\n",
    expect: 0,
  },
  {
    id: "F-6", name: "字符串里的同名 → 必须 0 条（`const q = \"q\";`）",
    code: "function f() {\n    const q = \"q\";\n}\n",
    expect: 0,
  },
  {
    id: "F-7", name: "对象字面量键名位置同名 → 只计值侧 1 条（`const foo = { foo: foo };`）",
    code: "function f() {\n    const foo = { foo: foo };\n}\n",
    expect: 1,
  },
  {
    id: "F-8", name: "多声明符 `const a1 = 1, b1 = a1;` → 必须 0 条（a1 已在前面初始化）",
    code: "function f() {\n    const a1 = 1, b1 = a1;\n}\n",
    expect: 0,
  },
  {
    id: "F-9", name: "模板串插值里的同名是真 TDZ（`const t1 = `${t1}`;`）→ 必须 1 条",
    code: "function f() {\n    const t1 = `${t1}`;\n}\n",
    expect: 1,
  },
  {
    id: "F-10", name: "括号内的分号不得终止初始化器（`const g = f(a;b)` 实为跨行对象）→ 0 条",
    code: "function f() {\n    const g = ({\n        a: 1;\n    });\n}\n",
    expect: 0,
  },
  {
    id: "F-11", name: "`var v1 = v1;` 不是 TDZ（合法）→ 计入 hits 但 kind=var（1 条 var）",
    code: "function f() {\n    var v1 = v1;\n}\n",
    expectVar: 1,
  },
  {
    id: "F-12",
    name: "`const fn = function () { return fn(); };`（函数体延迟执行）→ 必须 0 条",
    code: "function f() {\n    const fn = function () { return fn(); };\n}\n",
    expect: 0,
  },
  {
    id: "F-13",
    name: "`const fn = (() => fn)();`（箭头函数**立即调用**）→ 必须 1 条（真 TDZ）",
    code: "function f() {\n    const fn = (() => fn)();\n}\n",
    expect: 1,
  },
  {
    id: "F-14",
    name: "`const fn = () => fn;`（箭头函数表达式体，延迟）→ 必须 0 条",
    code: "function f() {\n    const fn = () => fn;\n}\n",
    expect: 0,
  },
  {
    id: "F-15",
    name: "`const x = arr.map(x => x * 2);`（回调形参遮蔽同名）→ 必须 0 条",
    code: "function f(arr) {\n    const x = arr.map(x => x * 2);\n}\n",
    expect: 0,
  },
  {
    id: "F-16",
    name: "`const y = list.map(function (y) { return y; });`（函数表达式形参遮蔽）→ 必须 0 条",
    code: "function f(list) {\n    const y = list.map(function (y) { return y; });\n}\n",
    expect: 0,
  },
  {
    id: "F-17",
    name: "`const z = (function () { return z; })();`（函数立即执行）→ 必须 1 条（真 TDZ）",
    code: "function f() {\n    const z = (function () { return z; })();\n}\n",
    expect: 1,
  },
];

FIXTURES.forEach(function (fx) {
  const r = scanTdz(fx.code, {});
  if (Object.prototype.hasOwnProperty.call(fx, "expectVar")) {
    const vs = r.hits.filter(function (h) { return h.kind === "var"; });
    const cs = constLetHits(r);
    if (vs.length === fx.expectVar && cs.length === 0) {
      pass(fx.id, fx.name, "var 命中 " + vs.length + " 条，const/let 命中 0 条");
    } else {
      fail(fx.id, fx.name,
        "期望 var=" + fx.expectVar + " / const-let=0，实际 var=" + vs.length + " / const-let=" + cs.length);
    }
    return;
  }
  const got = constLetHits(r).length;
  if (got === fx.expect) {
    pass(fx.id, fx.name, "命中 " + got + " 条");
  } else {
    fail(fx.id, fx.name, "期望命中 " + fx.expect + " 条，实际 " + got + " 条");
  }
});

// ---------------------------------------------------------------------------
section("S 组：实现自证（buggy 与 fixed 必须给出不同答案）");
// ---------------------------------------------------------------------------
// 三个已知 bug 各保留一条复现路径。任何一条 S 失败，说明本门已经不可信。
const S_CASES = [
  {
    id: "S-1",
    bug: "a",
    name: "bug a（以行尾为界，不理分号/括号/字符串）→ 把同句后续语句误判为命中",
    code: "function f(ctx) {\n    const s = ctx.settings || {}; const root = s.serverUrl || \"x\";\n}\n",
    expectBuggy: 1,
    expectFixed: 0,
  },
  {
    id: "S-2",
    bug: "a",
    name: "bug a 第二形态（`const it = list[i]` 后紧跟使用）→ 误判命中",
    code: "async function f(list) {\n    const it = list[0]; await dup(it);\n}\n",
    expectBuggy: 1,
    expectFixed: 0,
  },
  {
    id: "S-3",
    bug: "b",
    name: "bug b（不掩码字符串）→ 字符串里的同名被算命中",
    code: "function f() {\n    const q3 = \"q3\";\n}\n",
    expectBuggy: 1,
    expectFixed: 0,
  },
  {
    id: "S-4",
    bug: "c",
    name: "bug c（不排除属性访问）→ `obj.name` 被算命中",
    code: "function f(obj) {\n    const a4 = obj.a4;\n}\n",
    expectBuggy: 1,
    expectFixed: 0,
  },
];

S_CASES.forEach(function (cs) {
  const buggy = constLetHits(scanTdz(cs.code, { bug: cs.bug })).length;
  const fixed = constLetHits(scanTdz(cs.code, {})).length;
  // 除了「两条路径不同」，还要求**真命中不被 fixed 顺手抹掉**
  const keep = constLetHits(scanTdz("function f() {\n    const keepMe = keepMe;\n}\n", {})).length;
  const ok = buggy === cs.expectBuggy && fixed === cs.expectFixed && keep === 1;
  const detail = "buggy=" + buggy + "（期望 " + cs.expectBuggy + "） fixed=" + fixed +
    "（期望 " + cs.expectFixed + "） 真命中保持=" + keep + "（期望 1）";
  if (ok) pass(cs.id, cs.name, detail);
  else fail(cs.id, cs.name, detail);
});

// S-0：在**真实 src 数据**上做同一对照（比 fixture 更有说服力）
{
  const buggyOnReal = constLetHits(scanTdz(srcText, { bug: "a" })).length;
  const fixedOnReal = realHits.length;
  if (buggyOnReal > fixedOnReal) {
    pass("S-0", "真实 src 上「朴素实现」比「本实现」多报（当年那 4 条疑似命中就是这样来的）",
      "朴素=" + buggyOnReal + " 条 / 本实现=" + fixedOnReal + " 条");
  } else {
    fail("S-0", "真实 src 上两种实现无差别，本门的自证不成立",
      "朴素=" + buggyOnReal + " 条 / 本实现=" + fixedOnReal + " 条（期望朴素 > 本实现）");
  }
}

// ---------------------------------------------------------------------------
section("== 结果 ==");
// ---------------------------------------------------------------------------
console.log("通过： " + passCount + " 项");
console.log("失败： " + failCount + " 项");
console.log("警告： " + warnCount + " 项");
if (failCount > 0) {
  console.log("");
  console.log("失败明细：");
  failures.forEach(function (f, i) {
    console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + " -> " + f.detail);
  });
  console.log("");
  console.log("结论：FAIL。TDZ 是运行时错误，`node --check` 查不出来 —— 必须修，不能加到白名单里。");
  process.exit(1);
}
console.log("");
console.log("结论：PASS。真实 src 无「初始化器引用自身绑定」。");
process.exit(0);
