#!/usr/bin/env node
/**
 * verify_api_surface.js —— 对外出口（api 表面）契约门禁
 *
 * 背景（t51/065 §2.6 D2）：
 *   Phase 1 的 6 个门禁脚本全部只验「段内静态特征」，不验「对外出口是否真的挂上了」。
 *   结果 `Z19_SIX_STATE_API` 定义了 9 个符号、注释声称「t11 在 Z13 bootstrap 的 api 里挂载」，
 *   但 bootstrap 的 api 对象里**根本没有 sixState 键** —— 6 个门禁全绿，出口全断。
 *   本脚本把「对外出口」变成可断言的契约：静态解析 api 对象字面量 → 与声明清单双向对账
 *   → 再对每个 `*_API` 常量做符号级可达性断言。
 *
 * 性质：只读。不执行源码（不用 vm、不建 DOM stub），纯静态解析；不联网；不写任何文件。
 *       零第三方依赖，只用 node 内置 fs / path。
 *
 * 用法：
 *   node tests/verify_api_surface.js                                        # 默认（planned 项 SKIP）
 *   JAVMT_SRC=<绝对路径副本> node tests/verify_api_surface.js                # 对副本跑（负对照用）
 *   JAVMT_API_SURFACE_STRICT=1 node tests/verify_api_surface.js             # planned 项也 FAIL（收口态）
 *   JAVMT_API_ALLOW_EXTRA=1 node tests/verify_api_surface.js                # 未声明新增键降级为 WARN
 *
 * 退出码：0 = 无 FAIL（允许 SKIP / WARN）；1 = 至少一条 FAIL。
 *
 * 设计要点（为什么这么写）：
 *   1) 声明清单（DECLARED）**硬编码在脚本里**、每条带出处，不从源码反推 —— 否则源码少一个键，
 *      清单也少一个键，门禁永远绿（正是 D2 的成因）。
 *   2) 双向断言：声明有实现无 → FAIL；实现有声明无 → 默认 FAIL（`JAVMT_API_ALLOW_EXTRA=1` 降 WARN）。
 *   3) 常量符号级：`*_API` 常量既校验「键集合 ≡ 期望清单」（防漏挂/漏写符号），
 *      也校验「每个键能通过 api.<挂载组>.<键> 到达」（防定义了挂不上）。
 *   4) 解析器必须容忍真实写法：`xxx: xxx,` 简写、`Object.freeze({...})`、嵌套对象、函数表达式体、
 *      字符串/模板串/注释/正则字面量里的括号。
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SRC_PATH =
  process.env.JAVMT_SRC ||
  path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");
const STRICT = process.env.JAVMT_API_SURFACE_STRICT === "1";
const ALLOW_EXTRA = process.env.JAVMT_API_ALLOW_EXTRA === "1";

// ============================================================================
// 断言框架
// ============================================================================
let passCount = 0;
let failCount = 0;
let skipCount = 0;
let warnCount = 0;
const failures = [];

function pass(id, name, detail) {
  passCount++;
  console.log(`[PASS] ${id} ${name}${detail ? " | " + detail : ""}`);
}
function fail(id, name, detail) {
  failCount++;
  failures.push({ id, name, detail: detail || "" });
  console.log(`[FAIL] ${id} ${name}${detail ? " | " + detail : ""}`);
}
function skip(id, name, reason) {
  skipCount++;
  console.log(`[SKIP] ${id} ${name} | 原因=${reason}`);
}
function warn(id, name, detail) {
  warnCount++;
  console.log(`[WARN] ${id} ${name}${detail ? " | " + detail : ""}`);
}
function section(title) {
  console.log("");
  console.log("=".repeat(78));
  console.log(title);
  console.log("=".repeat(78));
}

// ============================================================================
// 词法工具：在字符串 / 模板串 / 注释 / 正则字面量里不数括号
// ============================================================================
const REGEX_PREV_CHARS = "(,=:[!&|?{};+-*/%<>~^";

function skipLineComment(t, i) {
  while (i < t.length && t[i] !== "\n") i++;
  return i;
}
function skipBlockComment(t, i) {
  i += 2;
  while (i < t.length && !(t[i] === "*" && t[i + 1] === "/")) i++;
  return Math.min(i + 2, t.length);
}
function skipQuoted(t, i, quote) {
  i++;
  while (i < t.length) {
    if (t[i] === "\\") {
      i += 2;
      continue;
    }
    if (t[i] === quote) return i + 1;
    i++;
  }
  return i;
}
function skipTemplate(t, i) {
  i++;
  while (i < t.length) {
    if (t[i] === "\\") {
      i += 2;
      continue;
    }
    if (t[i] === "`") return i + 1;
    if (t[i] === "$" && t[i + 1] === "{") {
      // ${ ... } 里是代码：递归找配对的右花括号
      const r = matchBrace(t, i + 1);
      i = r === -1 ? t.length : r + 1;
      continue;
    }
    i++;
  }
  return i;
}
function skipRegex(t, i) {
  i++;
  let inClass = false;
  while (i < t.length) {
    const c = t[i];
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) {
      i++;
      // 跳过 flags
      while (i < t.length && /[a-z]/i.test(t[i])) i++;
      return i;
    } else if (c === "\n") {
      return i; // 不是正则（避免死循环）
    }
    i++;
  }
  return i;
}
function prevSignificant(t, i) {
  for (let k = i - 1; k >= 0; k--) {
    const c = t[k];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") continue;
    return c;
  }
  return "";
}

/** 从 i 处的 '{' 找到配对的 '}'，返回其下标（找不到返回 -1）。字符串/注释/正则/模板一律跳过。 */
function matchBrace(t, i) {
  if (t[i] !== "{") return -1;
  let depth = 0;
  while (i < t.length) {
    const c = t[i];
    if (c === "{") {
      depth++;
      i++;
    } else if (c === "}") {
      depth--;
      i++;
      if (depth === 0) return i - 1;
    } else if (c === "'" || c === '"') {
      i = skipQuoted(t, i, c);
    } else if (c === "`") {
      i = skipTemplate(t, i);
    } else if (c === "/" && t[i + 1] === "/") {
      i = skipLineComment(t, i);
    } else if (c === "/" && t[i + 1] === "*") {
      i = skipBlockComment(t, i);
    } else if (c === "/" && REGEX_PREV_CHARS.indexOf(prevSignificant(t, i)) !== -1) {
      i = skipRegex(t, i);
    } else {
      i++;
    }
  }
  return -1;
}

// ============================================================================
// 解析器：对象字面量 → 顶层条目
// ============================================================================
const lineStarts = [];
function buildLineIndex(text) {
  lineStarts.length = 0;
  lineStarts.push(0);
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") lineStarts.push(i + 1);
}
function lineOf(idx) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= idx) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** 在 body 里按顶层逗号切分条目：[{raw, start, end}] */
function splitTopLevel(text, start, end) {
  const parts = [];
  let segStart = start;
  let i = start;
  let depth = 0;
  while (i < end) {
    const c = text[i];
    if (c === "'" || c === '"') {
      i = skipQuoted(text, i, c);
      continue;
    }
    if (c === "`") {
      i = skipTemplate(text, i);
      continue;
    }
    if (c === "/" && text[i + 1] === "/") {
      i = skipLineComment(text, i);
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      i = skipBlockComment(text, i);
      continue;
    }
    if (c === "/" && REGEX_PREV_CHARS.indexOf(prevSignificant(text, i)) !== -1) {
      i = skipRegex(text, i);
      continue;
    }
    if (c === "{" || c === "[" || c === "(") {
      depth++;
      i++;
      continue;
    }
    if (c === "}" || c === "]" || c === ")") {
      depth--;
      i++;
      continue;
    }
    if (c === "," && depth === 0) {
      parts.push({ start: segStart, end: i });
      segStart = i + 1;
      i++;
      continue;
    }
    i++;
  }
  if (segStart < end) parts.push({ start: segStart, end });
  return parts.map(function (p) {
    // 去掉首尾空白与注释残留
    let s = p.start;
    let e = p.end;
    while (s < e && /\s/.test(text[s])) s++;
    while (e > s && /\s/.test(text[e - 1])) e--;
    return { raw: text.slice(s, e), start: s, end: e };
  }).filter(function (p) { return p.raw.length > 0; });
}

/** 拆一个条目为 {key, valueRaw, valueStart}；无法识别（spread / 计算键）返回 key=null 并记 form */
function parseEntry(raw) {
  // get / set / async / *
  let s = raw.replace(/^\/\/[^\n]*\n/g, "").replace(/^\/\*[\s\S]*?\*\//g, "").trim();
  const mGet = /^(?:get|set|async)\s+([A-Za-z_$][\w$]*)\s*\(/.exec(s);
  if (mGet) return { key: mGet[1], form: "accessor/method", valueRaw: "" };
  const mMethod = /^([A-Za-z_$][\w$]*)\s*\(/.exec(s);
  if (mMethod) return { key: mMethod[1], form: "method", valueRaw: "" };
  const mSpread = /^\.\.\./.exec(s);
  if (mSpread) return { key: null, form: "spread", valueRaw: s };
  const mComputed = /^\[/.exec(s);
  if (mComputed) return { key: null, form: "computed", valueRaw: s };
  // 'key': value  /  "key": value  /  key: value
  let key = null;
  let rest = "";
  if (s[0] === "'" || s[0] === '"') {
    const q = s[0];
    let i = 1;
    while (i < s.length && s[i] !== q) i += s[i] === "\\" ? 2 : 1;
    key = s.slice(1, i);
    rest = s.slice(i + 1).trim();
  } else {
    const m = /^([A-Za-z_$][\w$]*)/.exec(s);
    if (!m) return { key: null, form: "unparsed", valueRaw: s };
    key = m[1];
    rest = s.slice(m[0].length).trim();
    // `{ a, b }` 简写：标识符后面直接是逗号结束（splitTopLevel 已切掉逗号 → rest 为空）
    if (rest === "") return { key, form: "shorthand", valueRaw: key };
    if (rest[0] !== ":") return { key: null, form: "unparsed", valueRaw: s };
  }
  if (rest[0] === ":") rest = rest.slice(1).trim();
  return { key, form: "kv", valueRaw: rest };
}

/** 解析对象字面量正文 → 条目数组（含子键递归） */
function parseObjectBody(text, braceStart, depthGuard) {
  depthGuard = depthGuard || 0;
  const braceEnd = matchBrace(text, braceStart);
  if (braceEnd === -1) return null;
  const entries = splitTopLevel(text, braceStart + 1, braceEnd).map(function (p) {
    const parsed = parseEntry(p.raw);
    parsed.line = lineOf(p.start);
    parsed.start = p.start; // 绝对下标：子对象解析要用
    parsed.end = p.end;
    parsed.rawRaw = p.raw;
    return parsed;
  });
  return { braceStart, braceEnd, entries };
}

/** 取某个值表达式的「子键」：对象字面量 / Object.freeze({...}) / 指向已知对象常量的标识符 */
function childrenOfValue(text, valueRaw, valueAbsStart, resolveIdent, depthGuard) {
  depthGuard = depthGuard || 0;
  if (depthGuard > 6 || !valueRaw) return null;
  let v = valueRaw.trim();
  let offset = 0;
  // Object.freeze({ ... }) / Object.seal(...) / Object.freeze(IDENT)
  const mFreeze = /^Object\s*\.\s*(freeze|seal)\s*\(\s*/.exec(v);
  if (mFreeze) {
    offset = mFreeze[0].length;
    v = v.slice(offset);
    // `Object.freeze(<标识符>)` 形态：剥掉与 mFreeze 左括号配对的尾部右括号，
    // 否则 `IDENT)` 不匹配裸标识符正则 → 子键解析失败 → C3 误红。
    // 只对非 `{` 开头的值做（对象字面量内部可能含右括号，不能盲剥）。
    if (v[0] !== "{") {
      const close = v.lastIndexOf(")");
      if (close >= 0 && v.slice(close + 1).trim() === "") v = v.slice(0, close);
    }
  }
  if (v[0] === "{") {
    const sub = parseObjectBody(text, valueAbsStart + offset, depthGuard + 1);
    return sub ? { kind: "object", entries: sub.entries } : null;
  }
  // 裸标识符 → 常量引用
  const mIdent = /^([A-Za-z_$][\w$]*)$/.exec(v);
  if (mIdent && resolveIdent) {
    const target = resolveIdent(mIdent[1]);
    if (target) return { kind: "ident", ident: mIdent[1], entries: target.entries, line: target.line };
  }
  return null;
}

// ============================================================================
// 步骤 1：读源码
// ============================================================================
section("0. 被检对象");
if (!fs.existsSync(SRC_PATH)) {
  console.error(`[FATAL] 源码不存在：${SRC_PATH}`);
  process.exit(1);
}
const text = fs.readFileSync(SRC_PATH, "utf8");
buildLineIndex(text);
const bytes = Buffer.byteLength(text, "utf8");
const lines = text.split("\n").length;
console.log(`路径：${SRC_PATH}`);
console.log(`大小：${bytes} B / ${lines} 行（按 \\n 切分，含末尾换行产生的最后一项）`);

// ============================================================================
// 步骤 2：解析所有 `const XXX_API = Object.freeze({...})` 常量
// ============================================================================
const constantObjects = Object.create(null);
{
  const re = /const\s+([A-Za-z_$][\w$]*)\s*=\s*(Object\s*\.\s*(?:freeze|seal)\s*\(\s*)?\{/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const name = m[1];
    const braceIdx = m.index + m[0].length - 1;
    const parsed = parseObjectBody(text, braceIdx);
    if (!parsed) continue;
    constantObjects[name] = {
      name,
      line: lineOf(m.index),
      braceStart: braceIdx,
      entries: parsed.entries,
      keys: parsed.entries.filter(function (e) { return e.key; }).map(function (e) { return e.key; })
    };
  }
}

// ============================================================================
// 步骤 3：定位 bootstrap 里的 `const api = { ... }` 并建树
// ============================================================================
section("1. 解析 api 对象字面量（静态，不执行）");

let apiNode = null;
{
  const m = /const\s+api\s*=\s*\{/.exec(text);
  if (!m) {
    fail("A0", "定位 api 对象字面量", "源码里找不到 `const api = {`");
  } else {
    const braceIdx = m.index + m[0].length - 1;
    const top = parseObjectBody(text, braceIdx);
    if (!top) {
      fail("A0", "定位 api 对象字面量", "花括号不配对（词法扫描失败）");
    } else {
      pass("A0", "定位 api 对象字面量", `L${lineOf(m.index)}，顶层 ${top.entries.length} 个条目`);

      function resolveIdent(name) {
        return constantObjects[name] || null;
      }

      function buildNode(parsed, name, depth) {
        depth = depth || 0;
        const node = { name, line: parsed.line || lineOf(parsed.braceStart), children: [], form: parsed.form };
        for (const e of parsed.entries) {
          if (!e.key) {
            node.children.push({ name: `<${e.form}>`, line: e.line, children: [], opaque: true });
            continue;
          }
          const item = { name: e.key, line: e.line, children: [], form: e.form, valueRaw: e.valueRaw };
          if (depth < 6 && e.valueRaw) {
            // rawRaw 经 splitTopLevel 修剪，末尾恰为 valueRaw → 绝对值起点可反推
            const valueAbs = e.end - e.valueRaw.length;
            const child = childrenOfValue(text, e.valueRaw, valueAbs, resolveIdent, depth);
            if (child && child.entries) {
              item.identRef = child.kind === "ident" ? child.ident : undefined;
              const sub = buildNode(
                { entries: child.entries, line: e.line, braceStart: valueAbs, form: child.kind },
                e.key,
                depth + 1
              );
              item.children = sub.children;
            }
          }
          node.children.push(item);
        }
        return node;
      }

      apiNode = buildNode(top, "api");
      // 打印树
      function dump(node, indent) {
        for (const c of node.children) {
          console.log(`${"  ".repeat(indent)}${c.name}  (L${c.line}${c.identRef ? ", ← " + c.identRef : ""})`);
          if (c.children.length) dump(c, indent + 1);
        }
      }
      dump(apiNode, 1);
    }
  }
}

/** 把树摊平成路径集合：Map<path, node> */
const apiPaths = new Map();
function flatten(node, prefix) {
  for (const c of node.children) {
    const p = prefix + "." + c.name;
    apiPaths.set(p, c);
    if (c.children.length) flatten(c, p);
  }
}
if (apiNode) flatten(apiNode, "api");

// ============================================================================
// 步骤 4：声明清单（硬编码 + 出处）+ 双向对账
// ============================================================================
section("2. 声明清单与出处（硬编码，不从源码反推）");

/**
 * kind:
 *   leaf    —— 应当存在的叶子键
 *   group   —— 应当存在的命名空间；children 为其子键全集
 *   planned —— 设计已定但尚未落码；默认 SKIP，STRICT 下 FAIL
 * constant —— 该组的键来自某个 `*_API` 常量（children 由 EXPECTED_CONST_KEYS 校验）
 */
const DECLARED = [
  { path: "api.version", kind: "leaf", src: "src L1538" },
  { path: "api.site", kind: "group", children: ["list", "active", "selectors"], src: "src L1539" },
  { path: "api.pageFlags", kind: "leaf", src: "src L1540" },
  {
    path: "api.car",
    kind: "group",
    children: ["box", "detail", "formatWestern"],
    src: "src L1541；035 L41「冻结契约：api.car={box,detail,formatWestern}」；051 L81 复述"
  },
  {
    path: "api.carCode",
    kind: "group",
    children: ["key", "variants", "normalizeEnabled"],
    src: "src L1543；051 L81「T22 只增 api.carCode 与 api.block 两个命名空间」；043 B5 断言基准"
  },
  {
    path: "api.block",
    kind: "group",
    children: [
      "matchesBlockRule",
      "isSingleCarBlocked",
      "isCodeRuleBlocked",
      "isKeywordBlocked",
      "isActorBlocked",
      "resolveBlockReason",
      "getBlockRuleStats",
      "migrateInterval"
    ],
    src: "src L1544-1553；051 L20 归属声明"
  },
  {
    path: "api.mounts",
    kind: "group",
    children: ["toolBox", "statusTag", "appendStatusTag"],
    src: "src L1554"
  },
  { path: "api.plugins", kind: "leaf", src: "src L1555" },
  {
    path: "api.migration",
    kind: "group",
    children: [
      "enabled",
      "flagKey",
      "run",
      "runOnce",
      "readFromAsyncStore",
      "mergeStatus",
      "shardKeyFor",
      "importDataSafe",
      "migrateOrigin",
      "parseLegacyTimestamp",
      "normalizeCarRecord",
      "clearOwnedData",
      "exportDataSafe",
      "ownedDataKeys",
      "credentialFields",
      "constants"
    ],
    src: "src L1557-1581；041 §「t8 在 bootstrap 挂三个新导出」；037 A2/A3c/A5-source 依赖"
  },
  {
    path: "api.migration.constants",
    kind: "group",
    children: ["shardCount", "conflictWindowMs", "legacyStoreName", "flagPrefix", "webdavCredentialKey"],
    src: "src L1574-1580"
  },
  { path: "api.selfCheck", kind: "leaf", src: "src L1582" },
  {
    path: "api.baseline",
    kind: "group",
    children: ["selectors", "selectorDiff"],
    src: "src L1583-1586"
  },
  {
    path: "api.sixState",
    kind: "group",
    constant: "Z19_SIX_STATE_API",
    // C4 作用域：只有标记了 mustConstRef 的条目才校验「挂载值必须是常量引用」。
    // 为什么不用「值像不像对象」去猜：api.site / api.car / api.block / api.mounts /
    // api.migration / api.baseline 等本来就是内联手写的函数表（没有对应的 *_API 常量），
    // 用形态猜会立刻误报 8 条。
    mustConstRef: true,
    src: "src L1514 注释「Z19 对外导出（t11 在 Z13 bootstrap 的 api 里挂载）」；captain m01320 裁定「由 ui-eng 补键」"
  },
  {
    path: "api.duplicate",
    kind: "group",
    children: [
      "checkDuplicate",
      "reduceStatus",
      "getDuplicateStatus",
      "applyDuplicateCheck",
      "onDuplicateResult",
      "constants"
    ],
    // C4 作用域（075 提升）：Z15 的出口必须是常量引用，与 sixState 同一标准。
    // t13 落地后常量名已定稿为 DUP_API（见 src Z15 段 const DUP_API = Object.freeze({...})），
    // 现补 constant + EXPECTED_CONST_KEYS.DUP_API，让 C1/C2/C3 符号级守卫生效，
    // 消掉原先 C1/C2 两条「无期望键清单 / 未登记挂载组」常驻 WARN（067 §8.6 t13 待办）。
    // 常量名取自真实实现，不为消 WARN 编造名字。
    constant: "DUP_API",
    mustConstRef: true,
    src:
      "034 L123「导出挂到 api.duplicate，在 Z13 api 对象上加一组键」；040 L30 可测性契约；" +
      "050 §3 装配围栏（L236-251）；071 §5 L149-155「api.duplicate 顶层 6 个子键」（075 由 planned 提升）"
  },
  {
    path: "api.duplicate.constants",
    kind: "group",
    children: ["status", "maxConcurrency", "timeoutMs", "totalBudgetMs", "ttlMs"],
    src:
      "071 §5 L157-162「constants 含 5 个子键」：status=DUP_STATUS 四态(hit/miss/pending/failed)、" +
      "maxConcurrency=DUP_MAX_CONCURRENCY=5、timeoutMs=DUP_TIMEOUT_MS(local 0/mediaTool 2000/emby 3000/oof115 5000)、" +
      "totalBudgetMs=DUP_TOTAL_BUDGET_MS=8000、ttlMs=DUP_TTL_MS(hit·miss 24h/pending 60s/failed 5min)；050 §3 L243-249"
  },
  {
    path: "api.sync",
    kind: "group",
    // 102 提升：t18（[Z16] 跨站同步）已落地并在 bootstrap 挂 `sync: JAVMT_SYNC_API`。
    // children 按**实测**填 5 键，不按 052 L93-94 当年的「keyScope / reconcile」两键承诺：
    // 052 只承诺了最小面，t18 实际把写后广播（notifyWrite）与切站补同步（scheduleReconcile）
    // 一并暴露，并把常量阈值收进 constants。少填任何一个都会让 B1-GROUP 立刻红。
    children: ["keyScope", "reconcile", "notifyWrite", "scheduleReconcile", "constants"],
    // 与 sixState / duplicate 同一标准：出口必须是常量引用而非内联副本，
    // 否则常量与出口各自演化，改常量不再影响出口而所有断言仍全绿。
    constant: "JAVMT_SYNC_API",
    mustConstRef: true,
    src:
      "src L5161 `sync: JAVMT_SYNC_API,`；src L5080 `const JAVMT_SYNC_API = Object.freeze({...})`；" +
      "052 L93-94「t18 须暴露 api.sync.keyScope / api.sync.reconcile」（最小面承诺，实测已扩到 5 键）；" +
      "100（t18 施工报告）§api 装配；088 §7 要求不得用撤挂载换门绿"
  },
  {
    path: "api.mediaTool",
    kind: "planned",
    children: [],
    src: "captain m01320「Z16 还要挂 api.mediaTool」；001 §12.2 只定 mediatoolUrl 配置项，未定 api 键名"
  }
];

/** `*_API` 常量的期望键集合（独立于源码，防「常量漏写符号」被漏检） */
const EXPECTED_CONST_KEYS = {
  Z19_SIX_STATE_API: {
    src: "src L1515-1525；048 §1 Z19 可粘贴代码块；captain m01320 裁定映射表归 Z19",
    keys: [
      "SIX_STATE_STATUS",
      "SIX_STATE_TAG_STYLES",
      "EXTRA_TAG_STYLES",
      "STATUS_PRIORITY_ORDER",
      "STATUS_TAG_PRIORITY_CHAIN",
      "getStatusTagStyle",
      "resolveStatusTagStyle",
      "buildStatusTagHtml",
      "assertStateOrderConsistency",
      // D3 屏蔽原因→角标槽位映射表（captain m02948 裁定③：随 Z19_SIX_STATE_API 一起进 api 出口）
      "BLOCK_REASON_TO_FLAGS",
      // D4 站点差异表（captain m02948 裁定③）
      "STATUS_TAG_SITE_QUIRK"
    ]
  },
  DUP_API: {
    src: "src Z15 段 const DUP_API = Object.freeze({...})；050 §3 装配围栏；071 §5 顶层 6 键",
    keys: [
      "checkDuplicate",
      "reduceStatus",
      "getDuplicateStatus",
      "applyDuplicateCheck",
      "onDuplicateResult",
      "constants"
    ]
  },
  JAVMT_SYNC_API: {
    // 判据（102 §5）：加这张表的前提是「门能真咬住表形状被改坏」。
    // JAVMT_SYNC_API 是 Object.freeze 的常量表、键被 C1 逐一比对，
    // 删掉 notifyWrite 或 scheduleReconcile 会立刻 C1 红；
    // 且 C3 会按这 5 个键反查 api.sync 是否逐一可达。故登记。
    // 注意 constants 在 C3 只作单键比对，其内部 4 个阈值不展开（与 DUP_API 同口径）。
    src:
      "src L5080-5090 `const JAVMT_SYNC_API = Object.freeze({ keyScope, reconcile, notifyWrite, scheduleReconcile, constants })`；" +
      "constants 内 minIntervalMs/shardCount/globalKeys/perOriginKeys 见 src L5085-5089",
    keys: ["keyScope", "reconcile", "notifyWrite", "scheduleReconcile", "constants"]
  }
};

for (const d of DECLARED) {
  const tag = d.kind === "planned" ? "[planned] " : "";
  console.log(
    `${tag}${d.path}` +
      (d.children && d.children.length ? `  {${d.children.join(", ")}}` : "") +
      (d.constant ? `  ⟵ ${d.constant}` : "") +
      `\n     出处：${d.src}`
  );
}

section("3. 双向对账：声明 ↔ 实现");

/** 声明清单里出现过的全部路径（用于判断「缺失的父节点本身是否被声明过」） */
const declaredPaths = new Set(DECLARED.map(function (d) { return d.path; }));

/** a.b.c → ["a.b", "a"]（由内向外，不含自身） */
function ancestorsOf(path) {
  const parts = path.split(".");
  const out = [];
  for (let i = parts.length - 1; i >= 1; i--) out.push(parts.slice(0, i).join("."));
  return out;
}

if (apiNode) {
  // ---- 3.1 有声明无实现 ----
  let d1 = 0;
  for (const d of DECLARED) {
    if (d.kind === "planned") {
      if (apiPaths.has(d.path)) {
        // 已落码但清单标 planned → 清单该升级
        fail(
          "B1-PLANNED",
          `${d.path} 仍标记为 planned 但源码里已存在`,
          "清单未随实现更新：请把该条 kind 改为 group 并核对子键"
        );
        d1++;
      } else if (STRICT) {
        fail("B1-STRICT", `${d.path} 未实现（STRICT 模式）`, `出处=${d.src}`);
        d1++;
      } else {
        skip("B1", d.path, `planned（出处：${d.src}）`);
      }
      continue;
    }
    const node = apiPaths.get(d.path);
    if (!node) {
      // 祖先已缺失时不重复报：`api.duplicate` 未挂时，`api.duplicate.constants` 必然也找不到，
      // 那是同一条断链的两行回显。075 提升 api.duplicate 时实测到这一点（FAIL 从预期的 1 条变成 2 条）——
      // 同源噪声会让人误以为「有两个独立缺口」。与 C4 未挂载时 SKIP 同一口径：
      // 只让最外层缺口报 FAIL，子条目改报 SKIP 并点名真正该修的那一层。
      const missingAncestor = ancestorsOf(d.path).find(function (a) {
        return declaredPaths.has(a) && !apiPaths.has(a);
      });
      if (missingAncestor) {
        skip("B1", d.path, `祖先 ${missingAncestor} 未挂载，本条不重复报（修 ${missingAncestor} 即可一并解决）`);
        continue;
      }
      fail("B1-MISS", `声明有、实现无：${d.path}`, `出处=${d.src}`);
      d1++;
      continue;
    }
    if (d.kind === "group") {
      const actual = node.children.filter(function (c) { return c.name[0] !== "<"; }).map(function (c) { return c.name; });
      // 常量组：子键来自 EXPECTED_CONST_KEYS
      let expected = d.children || [];
      if (d.constant && EXPECTED_CONST_KEYS[d.constant]) expected = EXPECTED_CONST_KEYS[d.constant].keys;
      const missing = expected.filter(function (k) { return actual.indexOf(k) < 0; });
      const extra = actual.filter(function (k) { return expected.indexOf(k) < 0; });
      if (missing.length) {
        fail("B1-GROUP", `${d.path} 缺子键：${missing.join(", ")}`, `实际=[${actual.join(", ")}]`);
        d1++;
      } else {
        pass("B1-GROUP", `${d.path} 子键齐全`, `共 ${expected.length} 个`);
      }
      if (extra.length) {
        const msg = `${d.path} 有实现无声明：${extra.join(", ")}`;
        if (ALLOW_EXTRA) warn("B2-GROUP", msg, "已按 JAVMT_API_ALLOW_EXTRA=1 降级");
        else {
          fail("B2-GROUP", msg, "请补进 DECLARED 清单（带出处）或删掉多余的键");
          d1++;
        }
      }
    } else {
      pass("B1-LEAF", `${d.path} 存在`, `L${node.line}`);
    }
  }

  // ---- 3.2 有实现无声明（按「声明节点」逐层核对，不无脑递归数据常量）----
  //
  // 为什么按层而非全量递归：`api.baseline.selectors` 引用的是冻结数据快照
  // BASELINE_SELECTOR_SNAPSHOT（2 站 × 5 键 = 14 条路径），把数据叶子当「未声明键」报会淹没真信号。
  // 因此只在「父节点本身是声明节点」的那一层做双向对账；更深的层由该节点的 children 清单负责。
  const declaredTopPaths = new Set(
    DECLARED.filter(function (d) { return d.path.split(".").length === 2; }).map(function (d) { return d.path; })
  );
  const topKeysUndeclared = [];
  for (const c of apiNode.children) {
    if (c.name[0] === "<") {
      topKeysUndeclared.push(`<${c.form}>`);
      continue;
    }
    const p = "api." + c.name;
    if (!declaredTopPaths.has(p)) topKeysUndeclared.push(c.name);
  }
  if (topKeysUndeclared.length === 0) {
    pass("B2", "api 顶层无「有实现无声明」的键", `共 ${apiNode.children.length} 个顶层键，全部在清单内`);
  } else {
    const msg = `api 顶层有实现无声明：${topKeysUndeclared.join(", ")}`;
    if (ALLOW_EXTRA) warn("B2", msg, "已按 JAVMT_API_ALLOW_EXTRA=1 降级");
    else {
      fail("B2", msg, "防悄悄加键：请补进 DECLARED 清单（带出处），或在设计文档中登记后更新清单");
    }
  }
}

// ============================================================================
// 步骤 5：`*_API` 常量符号级可达性
// ============================================================================
section("4. `*_API` 常量符号级：键集合 ≡ 期望，且每个键可 api.<挂载组>.<键> 到达");

const constNames = Object.keys(constantObjects).filter(function (n) { return /_API$/.test(n); });
if (constNames.length === 0) {
  fail("C0", "存在至少一个 `*_API` 常量", "源码里一个都没找到（清单与现实脱节）");
} else {
  pass("C0", "找到 `*_API` 常量", constNames.join(", "));
}

for (const name of constNames) {
  const obj = constantObjects[name];
  const actualKeys = obj.keys;
  const expected = EXPECTED_CONST_KEYS[name];

  // C1: 常量键集合 ≡ 期望
  if (!expected) {
    warn("C1", `${name} 无期望键清单`, "请在 EXPECTED_CONST_KEYS 登记，否则漏写符号无法检出");
  } else {
    const missing = expected.keys.filter(function (k) { return actualKeys.indexOf(k) < 0; });
    const extra = actualKeys.filter(function (k) { return expected.keys.indexOf(k) < 0; });
    if (missing.length === 0 && extra.length === 0) {
      pass("C1", `${name} 键集合 ≡ 期望`, `共 ${actualKeys.length} 个`);
    } else {
      fail(
        "C1",
        `${name} 键集合与期望不符`,
        `缺=[${missing.join(", ")}] 多=[${extra.join(", ")}] 实际=[${actualKeys.join(", ")}]`
      );
    }
  }

  // C2: 挂载组存在
  const mountEntry = DECLARED.find(function (d) { return d.constant === name; });
  if (!mountEntry) {
    warn("C2", `${name} 未在 DECLARED 登记挂载组`, "无法判断它该挂在哪，符号级可达性只能按名字全局搜");
  } else {
    const mountNode = apiPaths.get(mountEntry.path);
    if (!mountNode) {
      fail(
        "C2",
        `${mountEntry.path} 未挂载（${name} 的出口不存在）`,
        `${name} 的 ${actualKeys.length} 个符号对外全部不可达；期望挂在 ${mountEntry.path}`
      );
    } else {
      pass("C2", `${mountEntry.path} 已挂载`, `L${mountNode.line}`);
      // C3: 逐符号可达
      const mountKeys = mountNode.children.filter(function (c) { return c.name[0] !== "<"; }).map(function (c) { return c.name; });
      let okCount = 0;
      for (const k of actualKeys) {
        if (mountKeys.indexOf(k) >= 0) okCount++;
        else fail("C3", `${mountEntry.path}.${k} 不可达`, `挂载组实际子键=[${mountKeys.join(", ")}]`);
      }
      if (okCount === actualKeys.length) {
        pass("C3", `${mountEntry.path} 全部符号可达`, `${okCount}/${actualKeys.length}`);
      }
    }
  }
}

// ============================================================================
// 步骤 4.5：C4 —— 挂载值必须是常量引用，不得内联手写字面量
// ============================================================================
//
// 为什么补这一条（072）：067 交付时 captain 认为「C3 是『挂载值必须为常量引用』的唯一守卫」，
// 实测不成立 —— C3 只比「挂载对象子键名集合是否覆盖常量键集合」，从不消费 valueRaw。
//   MUT5：api.sixState 换成 9 键名完全一致的内联字面量 → C0/C1/C2/C3 全绿、exit 0（仅 D1 WARN）
//   MUT6：再让常量被别处引用一次 → 连 D1 都不报，该形态对本门完全隐形
// 危害：挂载值一旦退化为手写副本，常量与出口各自演化 —— 改常量不再影响出口，
//       api.sixState.X 与 Z19_SIX_STATE_API.X 可能指向不同实现，而所有断言仍然全绿。
//
// 判定（仅作用于 DECLARED 中 mustConstRef: true 的条目）：
//   ✅ api.sixState: Z19_SIX_STATE_API
//   ✅ api.sixState: Object.freeze(Z19_SIX_STATE_API)     ← 允许的冻结包装
//   ❌ api.sixState: { ... }                               ← 内联字面量
//   ❌ api.sixState: Object.freeze({ ... })                ← freeze 内仍是字面量
//   ❌ api.sixState: buildSixStateApi()                    ← 工厂调用（对象身份每次新建，无法与常量同一）
//
// 作用域为什么靠 mustConstRef 字段而不是「值像不像对象」：api.site / api.car / api.carCode /
// api.block / api.mounts / api.migration / api.baseline 本来就是内联手写的函数表，没有对应
// *_API 常量，形态猜法会立刻误报 8 条。
section("4.5 C4 挂载值必须是常量引用（不得内联字面量）");

/** 判定一个 valueRaw 是否是对 `*_API` 常量的合法引用；返回 {ok, how, why} */
function classifyConstRef(valueRaw) {
  const v = (valueRaw || "").trim();
  if (!v) return { ok: false, how: "空值", why: "挂载值为空（accessor/method 形态无 valueRaw）" };

  // 剥 Object.freeze(...) / Object.seal(...) 外壳（只剥一层，记下是否为冻结包装）
  let inner = v;
  let frozen = false;
  const mFreeze = /^Object\s*\.\s*(?:freeze|seal)\s*\(\s*/.exec(inner);
  if (mFreeze) {
    frozen = true;
    inner = inner.slice(mFreeze[0].length);
    const close = inner.lastIndexOf(")");
    if (close >= 0 && inner.slice(close + 1).trim() === "") inner = inner.slice(0, close);
    inner = inner.trim();
  }

  if (inner[0] === "{") {
    return {
      ok: false,
      how: frozen ? "Object.freeze({...}) 内联对象" : "内联对象字面量",
      why: "内联字面量会在挂载点新建一份副本，与常量不是同一对象"
    };
  }

  const mIdent = /^([A-Za-z_$][\w$]*)$/.exec(inner);
  if (mIdent) {
    const ident = mIdent[1];
    if (!/_API$/.test(ident)) {
      return { ok: false, how: `裸标识符 ${ident}（非 *_API 常量）`, why: "只接受 *_API 常量引用，避免挂到任意变量上" };
    }
    if (!constantObjects[ident]) {
      return { ok: false, how: `裸标识符 ${ident}`, why: `${ident} 在全文件找不到对象字面量定义` };
    }
    return { ok: true, how: frozen ? `Object.freeze(${ident})` : ident, why: "" };
  }

  if (/^[A-Za-z_$][\w$]*\s*\(/.test(inner)) {
    return {
      ok: false,
      how: "函数调用",
      why: "工厂调用每次返回新对象，无法保证与常量同一；若 Phase2 确有合法场景，请在 DECLARED 里显式登记并改本判定"
    };
  }

  return { ok: false, how: `无法识别：${inner.slice(0, 60)}`, why: "既不是 *_API 裸标识符，也不是 Object.freeze(<标识符>)" };
}

{
  const constRefEntries = DECLARED.filter(function (d) { return d.mustConstRef === true; });
  if (constRefEntries.length === 0) {
    warn("C4", "无 mustConstRef 条目", "清单里没有需要校验常量引用的 group —— 若这是意外，请检查 DECLARED");
  }
  for (const d of constRefEntries) {
    const node = apiPaths.get(d.path);
    if (!node) {
      // 未挂载的情况归 C2 负责（C2 已 FAIL），C4 不重复报 —— 否则 sixState 未挂时
      // 会多出一条同源噪声，掩盖「真正的未挂载」信号。
      skip("C4", `${d.path} 未挂载，跳过常量引用校验`, "未挂载由 C2/B1-MISS 负责，C4 不重复报");
      continue;
    }
    const verdict = classifyConstRef(node.valueRaw);
    if (verdict.ok) {
      pass("C4", `${d.path} 挂载值为常量引用`, `${verdict.how}（期望常量 ${d.constant || "任意 *_API"}）`);
    } else {
      fail(
        "C4",
        `${d.path} 挂载值不是常量引用：${verdict.how}`,
        `${verdict.why}；原文=${JSON.stringify((node.valueRaw || "").trim().slice(0, 80))}`
      );
    }
  }
}

// 附：常量存在但从未被引用的提示（孤儿检测，属 WARN）
section("5. 补充提示：常量被引用情况");
for (const name of constNames) {
  const re = new RegExp("(?:^|[^.\\w$])" + name.replace(/\$/g, "\\$") + "(?![\\w$])", "g");
  const hits = (text.match(re) || []).length;
  if (hits <= 1) {
    warn("D1", `${name} 全文件仅出现 ${hits} 次（疑似孤儿）`, "定义后无任何引用 → 出口必然断链");
  } else {
    pass("D1", `${name} 被引用`, `出现 ${hits} 次（含定义行）`);
  }
}

// ============================================================================
// 汇总
// ============================================================================
section("汇总");
console.log(`PASS：${passCount} 项；FAIL：${failCount} 项；SKIP：${skipCount} 项；WARN：${warnCount} 项`);
if (failCount > 0) {
  console.log("");
  console.log("失败清单：");
  for (const f of failures) console.log(`  - [${f.id}] ${f.name}${f.detail ? " | " + f.detail : ""}`);
  console.log("");
  console.log("结果：存在 FAIL —— api 出口契约不满足。");
  process.exit(1);
}
console.log("");
console.log("结果：全部断言通过（无 FAIL）。");
process.exit(0);
