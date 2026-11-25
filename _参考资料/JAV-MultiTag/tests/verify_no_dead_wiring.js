#!/usr/bin/env node
/**
 * verify_no_dead_wiring.js —— 「有定义、门全绿、但对外不可达」反模式门禁（编号 083）
 *
 * 背景：本项目头号反模式，已发生三次 ——
 *   1) `api.sixState`（065 D2）：Z19_SIX_STATE_API 九符号齐全，但 api 对象没挂 → 对外全不可达，6 个门全绿。
 *   2) `api.duplicate`：声明为 planned、无实现，门 SKIP 掉，出口欠账被跳过。
 *   3) 列表页渲染链：runListPageMainChain / shouldSkipToolBoxInsert / bindListPageContextMenu
 *      在 src 内各只有 1 处（定义本身）、零调用点；而 tests/verify_phase1_sixstate_render.js 里
 *      runListPageMainChain 出现 10 次、185 条断言、70/0/0 全绿 —— 覆盖的是一段永远不会执行的代码。
 *   → 一句话：**门能证明「写对了」，不能证明「接上了」。**
 *
 * 082 做了全量扫描，但那是一次性快照。本脚本把它变成可反复跑的门。
 *
 * 性质：只读。不执行 src（不用 vm、不建 DOM stub），纯静态文本分析；不联网；不写任何文件。
 *       零第三方依赖，只用 node 内置 fs / path。
 *
 * 用法：
 *   node tests/verify_no_dead_wiring.js
 *   JAVMT_SRC=<绝对路径副本> node tests/verify_no_dead_wiring.js          # 对 src 副本跑（MUT 用）
 *   JAVMT_TESTS_DIR=<目录> node tests/verify_no_dead_wiring.js            # 对 tests 副本跑（MUT 用）
 *   JAVMT_DW_BUG=a|b|c node tests/verify_no_dead_wiring.js                # **故障注入**：故意用已知 bug 的实现跑
 *                                                                          # （仅供自证/复现当年误判，绝不用于收口）
 * 退出码：0 = 无 FAIL；1 = 至少一条 FAIL。
 *
 * ============================================================================
 * 三条纪律（源自 082 §6.3 的三个「输出正常但结论是假的」bug）
 * ============================================================================
 *   纪律 1：先 node --check exit 0（本脚本自己也要过），否则解析失败会被当成零引用。
 *   纪律 2：变异必须证明「真的落地」（MUT 组由外部脚本 grep 计数断言），不响的红绿不算证据。
 *   纪律 3：**实现自证（S 组）常驻**——三个 bug 各保留一个 __buggy 复现路径，自证断言
 *           「buggy 给出已知错误答案、fixed 给出正确答案，两者必须不同」。
 *           以后谁把修复改回去，自证立刻红。自证机制比任何口头保证都值钱。
 *
 * 自证/注入开关与「生产路径」的关系：
 *   - 默认（不设 JAVMT_DW_BUG）→ 三个原语都走 fixed 实现；S 组用内联 fixture 同时跑
 *     buggy 与 fixed 两条路径做对照（与 JAVMT_DW_BUG 无关，永远执行）。
 *   - JAVMT_DW_BUG=a|b|c → 让**主扫描**改用对应 buggy 实现（仅用于证明「这个 bug 会真的害人」，
 *     不是收口用法；脚本会在输出顶部与结尾打印显式警告）。
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SRC_PATH =
  process.env.JAVMT_SRC || path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");
const TESTS_DIR = process.env.JAVMT_TESTS_DIR || __dirname;
const BUG = (process.env.JAVMT_DW_BUG || "").trim();
/** 本脚本自己的文件名：它内含 WHITELIST 里所有名字，若计入「tests 提及」会把死代码误判成「仅测试可达」。 */
const SELF_BASENAME = "verify_no_dead_wiring.js";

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
  console.log("[PASS] " + id + " " + name + (detail ? " | " + detail : ""));
}
function fail(id, name, detail) {
  failCount++;
  failures.push({ id: id, name: name, detail: detail || "" });
  console.log("[FAIL] " + id + " " + name + (detail ? " | " + detail : ""));
}
function skip(id, name, reason) {
  skipCount++;
  console.log("[SKIP] " + id + " " + name + " | 原因=" + reason);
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

// ============================================================================
// 词法层：把「代码」以外的字符涂成空格（长度不变、行号不变）
// ============================================================================
const REGEX_PREV_CHARS = "(,=:[!&|?{};+-*/%<>~^";

/**
 * 掩码化：返回与输入等长的字符串，注释 / 字符串 / 模板串 / 正则字面量的字符全部替换为空格，
 * 但保留换行（保证行号可算）。可选 bugInject 复现 082 的两个词法 bug：
 *   bugInject === "b" → 模板串里的 `${ ... }` 不还原成代码（`cell` 当年被判零引用就是这条）。
 */
function maskCode(text, bugInject) {
  const injectB = bugInject === "b";
  const out = new Array(text.length);
  let i = 0;
  const n = text.length;

  function blank(from, to) {
    for (let k = from; k < to && k < n; k++) out[k] = text[k] === "\n" ? "\n" : " ";
  }
  function copy(from, to) {
    for (let k = from; k < to && k < n; k++) out[k] = text[k];
  }

  while (i < n) {
    const c = text[i];
    const c2 = text[i + 1];

    // 行注释
    if (c === "/" && c2 === "/") {
      let j = i;
      while (j < n && text[j] !== "\n") j++;
      blank(i, j);
      i = j;
      continue;
    }
    // 块注释
    if (c === "/" && c2 === "*") {
      let j = i + 2;
      while (j < n && !(text[j] === "*" && text[j + 1] === "/")) j++;
      j = Math.min(j + 2, n);
      blank(i, j);
      i = j;
      continue;
    }
    // 单/双引号字符串
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < n) {
        if (text[j] === "\\") {
          j += 2;
          continue;
        }
        if (text[j] === c) {
          j++;
          break;
        }
        if (text[j] === "\n") break; // 未闭合，止于行尾，避免吞掉整份文件
        j++;
      }
      blank(i, j);
      i = j;
      continue;
    }
    // 模板串
    if (c === "`") {
      let j = i + 1;
      blank(i, 1 + i);
      while (j < n) {
        if (text[j] === "\\") {
          blank(j, j + 2);
          j += 2;
          continue;
        }
        if (text[j] === "`") {
          blank(j, j + 1);
          j++;
          break;
        }
        if (text[j] === "$" && text[j + 1] === "{") {
          blank(j, j + 2);
          let k = j + 2;
          let depth = 1;
          const codeStart = k;
          // 递归处理 ${ ... } 里的代码（里面还可能有字符串/嵌套模板）
          while (k < n && depth > 0) {
            const d = text[k];
            if (d === "{") {
              depth++;
              k++;
            } else if (d === "}") {
              depth--;
              k++;
            } else if (d === "'" || d === '"') {
              let m = k + 1;
              while (m < n && text[m] !== d) {
                if (text[m] === "\\") m++;
                m++;
              }
              k = m + 1;
            } else if (d === "`") {
              const inner = maskCode(text.slice(0, k), bugInject); // 触发一次以保持形状（无副作用）
              void inner;
              let m = k + 1;
              let dd = 0;
              while (m < n) {
                if (text[m] === "\\") {
                  m += 2;
                  continue;
                }
                if (text[m] === "`" && dd === 0) {
                  m++;
                  break;
                }
                if (text[m] === "$" && text[m + 1] === "{") dd++;
                if (text[m] === "}" && dd > 0) dd--;
                m++;
              }
              k = m;
            } else {
              k++;
            }
          }
          const codeEnd = Math.max(codeStart, k - 1);
          if (injectB) {
            // BUG(b)：把 ${...} 里的代码也涂成字符串 —— `cell(...)` 这类调用整片消失。
            blank(codeStart, codeEnd);
          } else {
            // FIX(b)：${...} 里是真代码，原样保留（这才是「回模板时重置」的正确等价实现）。
            for (let q = codeStart; q < codeEnd; q++) {
              out[q] = text[q] === "\n" ? "\n" : text[q];
            }
          }
          blank(codeEnd, k);
          j = k;
          continue;
        }
        blank(j, j + 1);
        j++;
      }
      i = j;
      continue;
    }
    // 正则字面量：靠前一个有效字符判断
    if (c === "/") {
      let p = i - 1;
      while (p >= 0 && (text[p] === " " || text[p] === "\t" || text[p] === "\n" || text[p] === "\r")) p--;
      const prev = p >= 0 ? text[p] : "";
      if (prev === "" || REGEX_PREV_CHARS.indexOf(prev) !== -1) {
        let j = i + 1;
        let inClass = false;
        let ok = false;
        while (j < n) {
          const d = text[j];
          if (d === "\\") {
            j += 2;
            continue;
          }
          if (d === "\n") break;
          if (d === "[") inClass = true;
          else if (d === "]") inClass = false;
          else if (d === "/" && !inClass) {
            j++;
            while (j < n && /[a-z]/i.test(text[j])) j++;
            ok = true;
            break;
          }
          j++;
        }
        if (ok) {
          blank(i, j);
          i = j;
          continue;
        }
      }
    }
    // 普通代码字符
    copy(i, i + 1);
    i++;
  }
  for (let k = 0; k < n; k++) if (out[k] === undefined) out[k] = text[k] === "\n" ? "\n" : " ";
  return out.join("");
}

// ============================================================================
// 引用计数的正则（bug a：lookbehind 把 `.` 也排掉 → 属性调用整片漏扫）
// ============================================================================
function refRegex(name, bugInject) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const lb = bugInject === "a" ? "(?<![\\w$.])" : "(?<![\\w$])";
  return new RegExp(lb + esc + "(?![\\w$])", "g");
}

function matchAll(re, text) {
  const out = [];
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    // groups 必须原样带出：区标记用 m[1] 取 Zxx。早期版本只返回 {index,text}，
    // 结果 zones[i].id 全是 undefined → zoneOfLine 永远返回 "?"（悄悄丢掉区归属）。
    out.push({ index: m.index, text: m[0], groups: m.slice(1) });
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return out;
}

// ============================================================================
// 读源
// ============================================================================
if (!fs.existsSync(SRC_PATH)) {
  console.error("找不到 src：" + SRC_PATH);
  process.exit(2);
}
const RAW = fs.readFileSync(SRC_PATH, "utf8");
const CODE = maskCode(RAW, BUG);
const LINE_COUNT = RAW.split("\n").length;

const lineStarts = [0];
for (let i = 0; i < RAW.length; i++) if (RAW[i] === "\n") lineStarts.push(i + 1);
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

// ---- 区标记（用于给白名单项标「所在区」） ----
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})\]/g;
const zones = matchAll(ZONE_RE, RAW).map(function (m) {
  return { id: m.groups[0], index: m.index, line: lineOf(m.index) };
});
function zoneOfLine(line) {
  let cur = null;
  for (let i = 0; i < zones.length; i++) if (zones[i].line <= line) cur = zones[i].id;
  return cur || "?";
}
// 自证：区归属计算必须真的产出区名，否则 W-1/W-2 的「区=」字段会静默退化为 "?"。
// （断言体在 S 组里执行，避免在区段标题之前打印 PASS。）
function selfZoneCheck() {
  const bad = zones.filter(function (z) { return !/^Z\d{2}$/.test(String(z.id)); });
  // 探针必须用「区内的行」：第 1 行在所有区标记之前，本来就该是 "?"（那不是 bug，是我上一版探针写错了）。
  const probes = zones.slice(0, 3).map(function (z) {
    return { id: z.id, line: z.line, got: zoneOfLine(z.line) };
  });
  const probeOk = probes.every(function (p) { return p.got === p.id; });
  const detail =
    "区数=" + zones.length +
    " 首个区=" + (zones[0] ? zones[0].id + "@L" + zones[0].line : "无") +
    " 探针=" + probes.map(function (p) { return "L" + p.line + "→" + p.got + (p.got === p.id ? "✓" : "✗"); }).join(",") +
    " 非法 id 数=" + bad.length;
  if (zones.length > 0 && bad.length === 0 && probeOk) {
    pass("S-4", "区归属解析有效", detail);
  } else {
    fail("S-4", "区归属解析失效", detail);
  }
}

// ---- 声明扫描（只在掩码后的代码里扫，注释里提到不算声明） ----
const declIndexes = Object.create(null); // name -> Set(index)
const declSites = []; // {name, index, line, form}
function addDecl(name, index, form) {
  if (!declIndexes[name]) declIndexes[name] = new Set();
  declIndexes[name].add(index);
  declSites.push({ name: name, index: index, line: lineOf(index), form: form });
}

function scanDecls() {
  const fnRe = /(?:^|[\s;{}])(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = fnRe.exec(CODE)) !== null) {
    const nameIdx = CODE.indexOf(m[1], m.index + m[0].indexOf("function"));
    addDecl(m[1], nameIdx < 0 ? m.index : nameIdx, "function");
  }
  const valRe =
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\s*\(|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/g;
  while ((m = valRe.exec(CODE)) !== null) addDecl(m[1], m.index + m[0].indexOf(m[1]), "fn-value");
  const constRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;
  while ((m = constRe.exec(CODE)) !== null) addDecl(m[1], m.index + m[0].indexOf(m[1]), "binding");
}
scanDecls();

// ---- api 对象区间（bug c：不排除区间 → key: key 的键名与值各算一次） ----
let apiStart = -1;
let apiEnd = -1;
let apiTree = null;
(function locateApi() {
  const m = /const\s+api\s*=\s*\{/.exec(CODE);
  if (!m) return;
  apiStart = CODE.indexOf("{", m.index);
  let depth = 0;
  let i = apiStart;
  while (i < CODE.length) {
    const c = CODE[i];
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        apiEnd = i;
        break;
      }
    }
    i++;
  }
})();

/** 在 { ... } 里按顶层逗号切条目（掩码后文本；括号/字符串已被处理） */
function splitTopLevel(text, start, end) {
  const parts = [];
  let segStart = start + 1;
  let depth = 0;
  let i = start + 1;
  while (i < end) {
    const c = text[i];
    if (c === "{" || c === "[" || c === "(") depth++;
    else if (c === "}" || c === "]" || c === ")") depth--;
    else if (c === "," && depth === 0) {
      parts.push({ start: segStart, end: i });
      segStart = i + 1;
    }
    i++;
  }
  if (segStart < end) parts.push({ start: segStart, end: end });
  return parts.filter(function (p) {
    return text.slice(p.start, p.end).trim() !== "";
  });
}

/** 把 `Object.freeze({...})` 归一成对象起点；返回 {kind:"object",start} / {kind:"ident",name} / {kind:"other"} */
function classifyValue(v) {
  const t = v.trim();
  if (t[0] === "{") return { kind: "object", relStart: v.indexOf("{") };
  const mFreeze = /^Object\s*\.\s*(?:freeze|seal)\s*\(\s*\{/.exec(t);
  if (mFreeze) return { kind: "object", relStart: v.indexOf("{") };
  const mFreezeId = /^Object\s*\.\s*(?:freeze|seal)\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/.exec(t);
  if (mFreezeId) return { kind: "ident", name: mFreezeId[1], frozen: true };
  const mId = /^([A-Za-z_$][\w$]*)$/.exec(t);
  if (mId) return { kind: "ident", name: mId[1], frozen: false };
  return { kind: "other", text: t.slice(0, 60) };
}

/** 递归解析对象字面量 → 树 */
function parseObject(text, openIdx, depthGuard) {
  if (depthGuard > 6) return { children: [] };
  let depth = 0;
  let close = -1;
  let i = openIdx;
  while (i < text.length) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) {
        close = i;
        break;
      }
    }
    i++;
  }
  if (close < 0) return { children: [] };
  const entries = splitTopLevel(text, openIdx, close);
  const children = [];
  entries.forEach(function (e) {
    const rawSeg = text.slice(e.start, e.end);
    const mKV = /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(rawSeg);
    const mShort = /^\s*([A-Za-z_$][\w$]*)\s*$/.exec(rawSeg);
    if (!mKV && !mShort) {
      children.push({ key: "<unparsed>", form: "unparsed", valueKind: "other", raw: rawSeg.trim().slice(0, 40) });
      return;
    }
    const key = mKV ? mKV[1] : mShort[1];
    const valStart = mKV ? e.start + mKV[0].length : e.start;
    const valRaw = text.slice(valStart, e.end).trim();
    if (!mKV) {
      children.push({ key: key, form: "shorthand", valueKind: "ident", ident: key });
      return;
    }
    const cls = classifyValue(valRaw);
    if (cls.kind === "object") {
      const absOpen = valStart + text.slice(valStart, e.end).indexOf("{");
      children.push({ key: key, form: "group", valueKind: "object", node: parseObject(text, absOpen, depthGuard + 1) });
    } else if (cls.kind === "ident") {
      children.push({ key: key, form: "kv", valueKind: "ident", ident: cls.name, frozen: !!cls.frozen });
    } else {
      children.push({ key: key, form: "kv", valueKind: "other", raw: cls.text });
    }
  });
  return { children: children };
}

if (apiStart >= 0 && apiEnd > apiStart) apiTree = parseObject(CODE, apiStart, 0);
function inApi(idx) {
  if (BUG === "c") return false; // BUG(c)：不排除 api 区间 → key: key 的键名与值各算一次
  return apiStart >= 0 && idx >= apiStart && idx <= apiEnd;
}

// ============================================================================
// 引用统计（核心）
// ============================================================================
/**
 * 「原始文本命中」与「代码区命中」的差值 = 只出现在注释/字符串里的次数。
 *
 * 为什么单独抽成函数、而不是塞在 statsOf 里算：
 *   1.3 的 W-3 需要用一个内联 fixture 验「判据本身有没有被改坏」。那个 fixture 必须走
 *   **这同一条代码路径**（同一个 measureHits + 同一个 isCommentOnlySample）。
 *   如果自证另抄一份公式，那么把真判据改坏时，自证照样会绿 —— 这种自证比没有更危险
 *   （083 §5 记录的第 4 个 bug 就是「探针取错样本」，长得和「断言失败」一模一样）。
 */
function measureHits(rawText, codeText, name, bugInject) {
  const maskedHits = matchAll(refRegex(name, bugInject), codeText).length;
  const rawHits = matchAll(refRegex(name, "none"), rawText).length;
  return {
    rawHits: rawHits,
    maskedHits: maskedHits,
    commentHits: Math.max(0, rawHits - maskedHits)
  };
}

/**
 * 「注释提及 ≠ 接线」的**判据本身**（1.3 W-3 用）。
 * 抽成具名函数的理由同上：三态里的「判据被改坏 → FAIL」只能靠 fixture 喂它来验，
 * 而 fixture 必须调用**这同一个函数**，否则改坏真判据时自证照样绿。
 */
function isCommentOnlySample(st) {
  return st.commentHits > 0 && st.codeHits === 0;
}

function statsOf(name) {
  const hits = matchAll(refRegex(name, BUG), CODE);
  const declSet = declIndexes[name] || new Set();
  let declHits = 0;
  let apiHits = 0;
  let codeHits = 0;
  const codeLines = [];
  hits.forEach(function (h) {
    if (declSet.has(h.index)) {
      declHits++;
      return;
    }
    if (inApi(h.index)) {
      apiHits++;
      return;
    }
    codeHits++;
    codeLines.push(lineOf(h.index));
  });
  // 注释命中（只在原始文本里出现、掩码后不在代码区的那些）——必须与「接线」区分开
  const m = measureHits(RAW, CODE, name, BUG);
  return {
    name: name,
    declared: !!declIndexes[name],
    declCount: declHits,
    declLines: declSites.filter(function (d) { return d.name === name; }).map(function (d) { return d.line; }),
    apiHits: apiHits,
    codeHits: codeHits,
    codeLines: codeLines,
    commentHits: m.commentHits,
    firstLine: codeLines[0] || (declSites.find(function (d) { return d.name === name; }) || {}).line || 0
  };
}

// ---- tests 侧计数：**原文**计数（字符串里点名也算「测试提及」，取保守方向） ----
const testsFiles = fs
  .readdirSync(TESTS_DIR)
  .filter(function (f) {
    return /\.(js|py)$/.test(f) && f !== SELF_BASENAME;
  })
  .map(function (f) { return path.join(TESTS_DIR, f); });
const testsTextCache = testsFiles.map(function (p) {
  return { path: p, base: path.basename(p), text: fs.readFileSync(p, "utf8") };
});
function testsStatsOf(name) {
  const re = refRegex(name, "none");
  let total = 0;
  const files = [];
  testsTextCache.forEach(function (t) {
    const c = matchAll(re, t.text).length;
    if (c > 0) {
      total += c;
      files.push(t.base + "×" + c);
    }
  });
  return { total: total, files: files };
}

// ============================================================================
// S 组：三个 bug 的常驻自证（buggy vs fixed 必须给出不同答案）
// ============================================================================
section("S 实现自证（082 三个「输出正常但结论是假的」bug —— buggy 与 fixed 必须不同）");

function countRefs(text, name, bugInject, maskInject) {
  const code = maskCode(text, maskInject);
  const re = refRegex(name, bugInject);
  return matchAll(re, code).length;
}

// ---- S-1：bug a（lookbehind 排除 `.` → 属性调用漏扫） ----
(function selfA() {
  const fixture =
    "var S = { runListPageMainChain: function () {} };\n" +
    "S.runListPageMainChain({ jq: null }); // 属性调用\n";
  const buggy = countRefs(fixture, "runListPageMainChain", "a", "none");
  const fixed = countRefs(fixture, "runListPageMainChain", "none", "none");
  const ok = buggy === 1 && fixed === 2;
  if (ok) {
    pass("S-1", "bug a 已修：属性调用被计入", "buggy=1（漏掉 S.xxx） fixed=2（含属性调用）");
  } else {
    fail("S-1", "bug a 未修：属性调用仍被漏扫", "期望 buggy=1/fixed=2，实际 buggy=" + buggy + "/fixed=" + fixed);
  }
})();

// ---- S-2：bug b（模板串 ${} 里的代码被涂成字符串 → cell 类调用消失） ----
(function selfB() {
  const fixture =
    "function buildCountTableHtml() {\n" +
    "  const cell = function (a) { return '<td>' + a + '</td>'; };\n" +
    "  const row = function (x) { return `<tr>${cell(x)}</tr>`; };\n" +
    "  return row(1);\n" +
    "}\n";
  const buggy = countRefs(fixture, "cell", "none", "b");
  const fixed = countRefs(fixture, "cell", "none", "none");
  const ok = buggy === 1 && fixed >= 2;
  if (ok) {
    pass("S-2", "bug b 已修：模板串 ${} 里的代码被还原", "buggy=" + buggy + "（模板里那处被涂掉） fixed=" + fixed);
  } else {
    fail("S-2", "bug b 未修：模板串 ${} 里的代码仍被当成字符串", "期望 buggy=1/fixed>=2，实际 buggy=" + buggy + "/fixed=" + fixed);
  }
})();

// ---- S-3：bug c（不排除 api 区间 → `key: key` 键名与值各算一次，refs 虚高） ----
(function selfC() {
  const fixture =
    "function bootstrap() {\n" +
    "  const api = {\n" +
    "    foo: foo\n" +
    "  };\n" +
    "}\n" +
    "function foo() { return 1; }\n";
  const code = maskCode(fixture, "none");
  // 手工求 api 区间
  const m = /const\s+api\s*=\s*\{/.exec(code);
  let s = code.indexOf("{", m.index);
  let depth = 0;
  let e = s;
  for (let i = s; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}") {
      depth--;
      if (depth === 0) {
        e = i;
        break;
      }
    }
  }
  const hits = matchAll(refRegex("foo", "none"), code);
  const buggy = hits.filter(function (h) { return !declIndexesLike(h.index); }).length; // 不排除 api
  const fixed = hits.filter(function (h) { return !declIndexesLike(h.index) && !(h.index >= s && h.index <= e); }).length;
  function declIndexesLike(idx) {
    // fixture 里 foo 的声明位置（function foo 之后）
    const p = code.indexOf("function foo");
    return idx >= p && idx <= p + "function foo".length;
  }
  const ok = buggy === 2 && fixed === 0;
  if (ok) {
    pass("S-3", "bug c 已修：api 区间内 key: key 不计入真实使用", "buggy=2（键名+值） fixed=0（区间内一律不计）");
  } else {
    fail("S-3", "bug c 未修：api 区间内 key: key 仍被双计", "期望 buggy=2/fixed=0，实际 buggy=" + buggy + "/fixed=" + fixed);
  }
})();

// ---- S-4：区归属解析（本轮实际踩到的第 4 个 bug：matchAll 不带 groups → 区名全是 "?"） ----
selfZoneCheck();

// ============================================================================
// 声明基本情况
// ============================================================================
section("0 被检对象");

const fnSites = declSites.filter(function (d) { return d.form === "function" || d.form === "fn-value"; });
const uniqueFnNames = Array.from(new Set(fnSites.map(function (d) { return d.name; }))).sort();
console.log(
  "[INFO] src=" + SRC_PATH + "\n" +
  "[INFO] bytes=" + Buffer.byteLength(RAW, "utf8") + " lines=" + LINE_COUNT +
  " 区=" + zones.length + " 函数声明(唯一名)=" + uniqueFnNames.length +
  " 全部声明点=" + declSites.length + "\n" +
  "[INFO] tests 目录=" + TESTS_DIR + " 参与统计文件=" + testsTextCache.length +
  "（已排除本脚本 " + SELF_BASENAME + "）"
);
if (BUG) {
  console.log("");
  console.log("!!! 注意：本次运行启用了故障注入 JAVMT_DW_BUG=" + BUG + "，结论**不可用于收口** !!!");
  console.log("");
}

// ============================================================================
// 1 白名单（16 条已知「有定义无调用」：12 条初始 + 2026-11-22 补登 3 条（t67）
//   + 2026-11-22 补登 1 条（clearDuplicateCache，t13 落 Z15 时引入，非 t67 契约条目）
// ============================================================================
section("1 白名单（条数见末尾 [INFO] 汇总；未登记的新项一律 FAIL）");

/**
 * 每条：name / state / expectedWiring / date / note
 * state ∈ {"死代码","仅测试可达"}
 * expectedWiring 必填（不许写「以后再说」）：Bootstrap/Z13 | Z18/Z22 注册 | t12 | t18 ...
 * 区名一律**实测**（zoneOfLine），不引用对话里提到的位置。
 */
const WHITELIST = [
  // ---- 2026-11-22（t81 B5/B6）再删 4 条：已接线，src 内各有真实调用点 ----
  //   runListPageMainChain    → Z13 装配点（t69 B3-2.2 接的列表页主链）
  //   shouldSkipToolBoxInsert → Z20 主链内调用（t69 B3-2.2 接的 tool-box 防重判据）
  //   bindListPageContextMenu  → Z20 主链内调用（t69 B3-2.2 接的右键屏蔽）
  //   dispatchStatusAction     → Z24 热键/按钮/右键三入口共用（t69 B3-2.1 起已 wired）
  //   依据：captain m02948「WARN 25 不归零我接受，删 4 条后请贴四计数实测」。
  //   注：删完后 083 的 W-3「防线覆盖为空」仍可能出 WARN —— 属预期，不得造假样本消它。
  { name: "buildFc2StatusDialogHtml", state: "仅测试可达", expectedWiring: "Z21 详情页/FC2 弹窗渲染路径（B3 批次接线）", date: "2026-11-22" },
  { name: "showDetailStatus", state: "仅测试可达", expectedWiring: "Z21 详情页状态按钮点击处理（B3 接线）", date: "2026-11-22" },
  { name: "mountDetailStatusButtons", state: "仅测试可达", expectedWiring: "Z21 详情页主链（B3 接线）", date: "2026-11-22" },

  // ---- 2026-11-22 补登 3 条（t67）：t12 落地 049 Block1 三件套后由门自动扫出 ----
  // 依据：049 L68-71（三函数原文）、032 L90/L185（读侧职责与「重渲染后能恢复」）、
  //       055 L32（物理位置 Z04 尾部、L300–355）、055 L69 / L140（063 Block B 的
  //       detectAndCrawlPage 仍是伪代码、尚未落地，故**不得**把预期接线点写成它）。
  // 与同批写侧对比：pushTaskError(L314) 已有 reportTaskError(L350) 与 Z24 合约导出(L2927)
  //   两个调用者，pushProgress(L334) 有合约导出(L2927)；而这三条各只有定义行本身
  //   → 写侧已接、读侧未接，这才是它们「有定义无调用」的机制。
  { name: "readTaskErrors", state: "死代码", expectedWiring: "错误环读取侧：进度/错误面板渲染（或 032 L185 的进度-错误视图恢复路径）调用，取 errorRing 快照；当前 src 无面板渲染调用点", date: "2026-11-22" },
  { name: "renderProgressFromBuffer", state: "死代码", expectedWiring: "进度缓冲重放侧：032 L90「重渲染/弹窗重开时从 progressBuffer 重放」，弹窗重开路径调用；当前 src 无弹窗重开路径", date: "2026-11-22" },
  { name: "reportTaskError", state: "仅测试可达", expectedWiring: "任务 catch 统一上报入口：按 055 L140「A/F/D/G 待流水线移植」在抓取流水线落地后由任务侧 catch 调用（063 Block B 的 detectAndCrawlPage 目前仍是伪代码、src 0 命中，故不以它为接线点）；tests 4 次提及均为 verify_z24_insertion.js 的文本锚点检查，非行为调用", date: "2026-11-22" },

  // ---- 2026-11-22 补登第 4 条（**非 t67 契约条目**）：t13 落 [Z15] 时引入 ----
  // 事实：t67 开工时 src=151856B/3047 行/18 区（无 Z15）；实跑时 src=163841B/3264 行/19 区，
  //       [Z15] 区标记 L2936，clearDuplicateCache 定义 L3037（源自 050 可粘贴块 L129），
  //       全文件仅此 1 处命中 → 门禁按既定机制报 W-1 FAIL。
  // 判据：它不是「疑似废弃」，而是 034 §6.1 L169 明文规定的失效动作——
  //       「用户改四源开关 / 凭据（apiKey、cookie）后清空 duplicateCache」，即接线点在
  //       **Z22 设置中心/凭据变更回调**；而 Z22 未交付、该回调不存在，故如实判「待接线」。
  // 为什么不擅自接线：接线要动 src 的 Z15/Z22 两个区，属 t13/t22 写码范围，t67 契约禁止改 src。
  { name: "clearDuplicateCache", state: "死代码", expectedWiring: "Z22 设置中心：四源开关或凭据（apiKey/cookie）变更后清空 duplicateCache（034 §6.1 L169「失效」行原文依据）；当前无设置中心，故无调用点。注：本条由 t13 落 [Z15] 引入，t67 仅做登记，未改 src", date: "2026-11-22" }
];

/**
 * 扫描口径（与 082 严格对齐，别把两类混成一类）：
 *   - 本表只收「**未被 api 挂载**、且 src 内零调用」的函数 → 082 的「死代码 / 仅测试可达」两类，
 *     也就是 WHITELIST 管的那批（初始 12 条 + 2026-11-22 补登 3 条）。
 *   - 被 api 挂载的（apiHits > 0）**不**进本表：它们属于 082 §4「挂进 api 但 api 外零真实使用」，
 *     由第 2 节（A-1/A-2/A-3）负责。若两类混在一起，A 组刚判完的项又会在 W-1 被判一次，
 *     报告里会出现同一函数两条结论，读数的人无法判断该改哪边。
 */
const scanRows = [];
const apiMountedNotCalled = []; // 供第 1 节末尾汇总可见，避免「被本表排除 = 被藏起来」
uniqueFnNames.forEach(function (name) {
  const st = statsOf(name);
  if (st.codeHits > 0) return; // 有代码调用 → 正常，不列
  const ts = testsStatsOf(name);
  const state = ts.total > 0 ? "仅测试可达" : "死代码";
  const row = {
    name: name,
    state: state,
    declLine: st.declLines[0] || st.firstLine,
    zone: zoneOfLine(st.declLines[0] || st.firstLine),
    apiHits: st.apiHits,
    testsTotal: ts.total,
    testsFiles: ts.files,
    commentHits: st.commentHits
  };
  if (st.apiHits > 0) apiMountedNotCalled.push(row);
  else scanRows.push(row);
});

const whitelistNames = new Set(WHITELIST.map(function (w) { return w.name; }));
const scannedNames = new Set(scanRows.map(function (r) { return r.name; }));

  // 1.1 未登记的新项 → FAIL
(function checkUnlisted() {
  const unlisted = scanRows.filter(function (r) { return !whitelistNames.has(r.name); });
  if (unlisted.length === 0) {
    pass("W-1", "无未登记的新「有定义无调用」项", "扫出 " + scanRows.length + " 条（未挂 api 的），全部在白名单内");
  } else {
    unlisted.forEach(function (r) {
      fail(
        "W-1",
        "未登记的「有定义无调用」：" + r.name,
        "状态=" + r.state + " 区=" + r.zone + " L" + r.declLine +
        " src调用=0 api引用=0 tests提及=" + r.testsTotal +
        " | 处理：要么接线，要么登记进 WHITELIST 并写清预期接线点"
      );
    });
  }
  // 被 api 挂载、src 内零调用的另一类，本表不重复判（第 2 节负责），但必须仍然可见：
  if (apiMountedNotCalled.length > 0) {
    warn(
      "W-1.api",
      "以下函数被 api 挂载但 src 内零调用（归第 2 节 A-1/A-2/A-3 判，不在本表判）",
      apiMountedNotCalled.length + " 条：" +
        apiMountedNotCalled.map(function (r) { return r.name + "(" + r.zone + " L" + r.declLine + ", tests " + r.testsTotal + ")"; }).join("; ")
    );
  }
})();

// 1.2 白名单项逐条核对
(function checkWhitelist() {
  WHITELIST.forEach(function (w, i) {
    const st = statsOf(w.name);
    const ts = testsStatsOf(w.name);
    const id = "W-2." + (i + 1);
    if (!st.declared) {
      warn(id, "白名单项在 src 已不存在：" + w.name, "建议从 WHITELIST 移除（登记于 " + w.date + "）");
      return;
    }
    if (st.codeHits > 0) {
      warn(
        id,
        "白名单项已被接线：" + w.name,
        "src 真实调用 " + st.codeHits + " 处（行 " + st.codeLines.slice(0, 5).join(",") + "）→ 可从 WHITELIST 移除；" +
        "预期接线点=" + w.expectedWiring
      );
      return;
    }
    const actualState = ts.total > 0 ? "仅测试可达" : "死代码";
    const declLine = st.declLines[0] || st.firstLine;
    const detail =
      "状态=" + actualState + "（登记 " + w.state + (actualState === w.state ? " ✓" : " ✗") + "）" +
      " 区=" + zoneOfLine(declLine) + " L" + declLine +
      " tests提及=" + ts.total + " 注释提及=" + st.commentHits +
      " 预期接线点=" + w.expectedWiring;
    if (actualState !== w.state) {
      fail(id, "白名单状态与实测不一致：" + w.name, detail + " | 处理：更新 WHITELIST 的 state 或查明为何变了");
      return;
    }
    pass(id, "白名单项仍未接线（符合登记）：" + w.name, detail);
  });
})();

// 1.3 「注释命中不算接线」专项（captain 指定的真坑）
(function checkCommentNotWiring() {
  const targets = WHITELIST.filter(function (w) {
    const st = statsOf(w.name);
    return isCommentOnlySample(st);
  });
  if (targets.length === 0) {
    // 094：无样本时不再 SKIP。SKIP 与 PASS 一样「不阻放行」，但语义是「本轮没验」；
    // 报告读者只看 `FAIL 0` 就收口，「防线样本从 2 条缩到 0 条」这件事于是完全不可见。
    // 样本随接线自然耗尽（registerStatusWriter / registerStatusHotkeys 被 t69 接上后即归零）是
    // **结构性**的；本处只保证「耗尽时可见」，没有也不假装根治它（见 094 §边界）。
    // 仍要如实说明「白名单里到底扫了多少条、注释命中分布如何」，否则 WARN 只是噪声。
    const examined = WHITELIST.map(function (w) { return { name: w.name, st: statsOf(w.name) }; });
    const withComment = examined.filter(function (x) { return x.st.commentHits > 0; });
    warn(
      "W-3",
      "注释提及 ≠ 接线（无样本）**防线覆盖为空**",
      "白名单 " + WHITELIST.length + " 条全部已接线或有代码调用（注释提及>0 的仅 " + withComment.length + " 条：" +
      (withComment.length
        ? withComment.map(function (x) { return x.name + "(注释 " + x.st.commentHits + " 处, 代码 " + x.st.codeHits + " 处)"; }).join("; ")
        : "无") +
      "）；**本门当前无样本，『注释命中不算接线』这条判据在本轮没有被真实样本验到**" +
      "（判据本身由 W-3s 内联 fixture 常驻自证）。样本随接线自然耗尽属结构性缺陷：" +
      "要么补一条新的「只在注释里被提到」的真实白名单项，要么承认这条防线暂空"
    );
    return;
  }
  const detail = targets
    .map(function (w) {
      const st = statsOf(w.name);
      return w.name + "(注释 " + st.commentHits + " 处, 代码 0 处)";
    })
    .join("; ");
  pass("W-3", "注释提及未被当成接线", targets.length + " 条：" + detail);
})();

// 1.3b W-3 判据常驻自证（094 新增）
// 为什么必须有：W-3 的样本会耗尽，耗尽后只剩 WARN；此时若有人把判据改成
// 「注释命中即算接线」，真 src 上永远不会有样本 → 这条改动在真 src 上不可见。
// 所以判据本身必须有一个**不依赖真 src 白名单**的 fixture 每次跑都验一遍。
// 判据与自证共用 isCommentOnlySample()：改坏真判据 = 自证同时红，
// 不会出现「自证另抄一份公式所以永远绿」的假证据（083 §5 那个「探针取错样本」的坑）。
(function selfCheckW3Judge() {
  const fixtures = [
    { name: "W-3s-1 注释命中>0 且 代码 0 处 → 必算样本", st: { commentHits: 3, codeHits: 0 }, expect: true },
    { name: "W-3s-2 注释 0 且 代码 0 处 → 不算样本（无注释证据）", st: { commentHits: 0, codeHits: 0 }, expect: false },
    { name: "W-3s-3 注释命中>0 但代码也有 → 不算样本（已接线）", st: { commentHits: 2, codeHits: 1 }, expect: false }
  ];
  const bad = fixtures.filter(function (f) { return isCommentOnlySample(f.st) !== f.expect; });
  if (bad.length === 0) {
    pass("W-3s", "W-3 判据自证（注释命中 ≠ 接线）", fixtures.length + " 条 fixture 全符合预期");
  } else {
    fail(
      "W-3s",
      "W-3 判据被改坏了（注释命中被当成接线）",
      bad.map(function (f) {
        return f.name + " → 实际 " + isCommentOnlySample(f.st) + "，期望 " + f.expect;
      }).join("; ") +
      " | 处理：恢复 isCommentOnlySample 的 commentHits > 0 && codeHits === 0"
    );
  }
})();

// ============================================================================
// 2 api 出口兑现
// ============================================================================
section("2 api 出口兑现（每个顶层键须有真实使用处，或显式标「仅对外契约」）");

/**
 * 仅对外契约（硬编码 + 理由）。名字必须与 src 实测顶层键一致；多写/少写都会在 2.0 被点名。
 * 判据：这些键的用途就是给外部消费者（其它脚本 / 人工排障 / Tampermonkey 控制台）读，
 *       脚本内部没有调用方是**设计如此**，不是漏接线。
 */
const API_CONTRACT_ONLY = {
  version: "对外只读版本号，内部无需调用",
  selfCheck: "对外自检入口（人工排障/门禁读取），内部由 api 暴露而非自调",
  baseline: "对外基线快照与差异报告（门禁用），内部无需自调",
  // 102（t91）登记：t18 落 [Z16] 后 api 多出 sync 键（src L5161 `sync: JAVMT_SYNC_API,`）。
  // 为什么是「仅对外契约」而不是「欠账」——依据不是猜的，逐条留痕：
  //   ① 052 L94 对 sync 的验收要求原文是「切站合并后 global 键两站一致可见」，
  //      消费场景是**浏览器跨页行为**（在 javdb 标注 → 切到 onejav 刷新能看到），
  //      不是「src 里某个函数应该来调 api.sync.reconcile()」。
  //   ② src 内部的同步调用走的是本地函数 syncKeyScope / syncReconcile / syncNotifyWrite /
  //      syncScheduleReconcile（bootstrap L5156-5168 直接调），**不经过 api.sync 这层出口**，
  //      所以「api 外零 codeHits」是设计使然。
  //   ③ t18 自己在 100 报告里写明「门证不了真实跨站可见性/隔离——那需要两台浏览器两次真实切换」，
  //      即该出口的消费者本来就在门禁可观测范围之外。
  // 与 API_UNWIRED_KNOWN 的区别（判据 captain m02578）：
  //   「有文档指名的内部消费方 = 欠账；无内部消费方、只为对外契约 = contract-only」。
  //   duplicate 属前者（034 明确写「导出给 Z10/Z14」，消费方存在只是没写）；
  //   sync 属后者（没有内部消费方，也不该有）。
  sync:
    "对外跨站同步出口（keyScope/reconcile/notifyWrite/scheduleReconcile/constants）；" +
    "依据 052 L94「切站合并后 global 键两站一致可见」（浏览器跨页行为）+ 100 报告「门证不了真实跨站可见性」；" +
    "src 内部同步调用走本地函数、不经过该出口，故 api 外零调用是设计如此"
};

/**
 * 已知「已挂进 api、但 src 内确实没有任何调用方」的顶层键（登记制，必须写清接线点与依据）。
 * 与 API_CONTRACT_ONLY 的区别：
 *   - API_CONTRACT_ONLY：按设计就不该有内部调用（对外契约），永远不该有；
 *   - API_UNWIRED_KNOWN：**应该有人调**，但当前还没接上（欠账）。它只让 FAIL 降级为 WARN 以保持门可用，
 *     并强制把接线点写在明面上；一旦接上，W-2 式提示会要求从本表移除。
 * 未登记且无使用的顶层键 → 仍然 FAIL（防第五个同类事故）。
 */
const API_UNWIRED_KNOWN = {
  sixState: {
    expectedWiring: "外部消费者读取（Jellyfin/MediaTool 侧或 TM 菜单）或 Z10/Z21 渲染路径改用 Z19 的 9 个符号；当前无内部调用",
    since: "2026-11-22",
    evidence: "082 §4 记 api.sixState 的 7 次 tests 提及全部来自 api_surface / z24_insertion 的声明对账，无生产调用"
  },
  plugins: {
    expectedWiring: "bootstrap/Z13 应调用 registerAdapterPlugins(pluginManager) 完成适配器插件注册；当前 src 内零调用（082 §4 已记）",
    since: "2026-11-22",
    evidence: "registerAdapterPlugins 定义 L698，全文件仅 2 处命中：定义 + api 挂载"
  },
  // 2026-11-22 补登（**非 t67 契约条目**）：t13 落 [Z15] 后 api 多出 duplicate 键（src L3203 `duplicate: DUP_API,`）。
  // 为什么是「欠账」而不是 API_CONTRACT_ONLY：034 明确写了消费方，只是消费方还没写。
  duplicate: {
    expectedWiring: "Z10(ui-eng) 渲染层消费 getDuplicateStatus/applyDuplicateCheck 画查重角标与链接、" +
      "Z14(rule-eng) 按 034 L137 读 getDuplicateStatus 决定是否屏蔽、onDuplicateResult 事件由二者订阅重绘；" +
      "当前 Z10/Z14 均未订阅（034 L117-119「导出给 Z10」、L125/L137/L138 为接线依据）",
    since: "2026-11-22",
    evidence: "056 §4 记 api 挂载走 DUP_API 常量引用；DUP_API 定义 L3130-3145、挂载 L3203，api 之外零引用。" +
      "**已知盲区**：本门把 `duplicate: DUP_API` 视为单个 ident 叶子，不展开 DUP_API 的对象体，" +
      "故「DUP_API 内部少了某个子键」这类退化本门看不见——那是 api_surface 的 C1（常量键集合≡期望集）负责的范围"
  }
};

if (!apiTree) {
  fail("A-0", "未找到 `const api = {` 字面量", "src 结构变化或解析失败；本条必须 FAIL，禁止当作跳过");
} else {
  const topKeys = apiTree.children.filter(function (c) { return c.valueKind !== "unparsed"; }).map(function (c) { return c.key; });
  pass("A-0", "定位 api 对象字面量", "顶层键 " + topKeys.length + " 个：" + topKeys.join(", "));

  // 递归收集叶子（ident）
  const leaves = [];
  (function walk(node, prefix) {
    node.children.forEach(function (c) {
      const p = prefix ? prefix + "." + c.key : c.key;
      if (c.valueKind === "object" && c.node) walk(c.node, p);
      else if (c.valueKind === "ident") leaves.push({ path: p, ident: c.ident, frozen: !!c.frozen, top: p.split(".")[0] });
      else leaves.push({ path: p, ident: null, kind: "other" });
    });
  })(apiTree, "");

  // 每个叶子算「api 之外的真实使用」
  const leafRows = leaves.map(function (lf) {
    if (!lf.ident) return Object.assign({}, lf, { codeHits: -1, testsTotal: -1 });
    const st = statsOf(lf.ident);
    const ts = testsStatsOf(lf.ident);
    return Object.assign({}, lf, { codeHits: st.codeHits, declLine: (st.declLines[0] || st.firstLine), testsTotal: ts.total, testsFiles: ts.files });
  });

  // 2.1 顶层键：有真实使用 或 声明为仅对外契约
  (function checkTopKeys() {
    topKeys.forEach(function (k, i) {
      const mine = leafRows.filter(function (r) { return r.top === k; });
      const used = mine.filter(function (r) { return r.codeHits > 0; });
      const id = "A-1." + (i + 1);
      if (used.length > 0) {
        pass(id, "api." + k + " 有真实使用处", used.length + "/" + mine.length + " 个子键被 src 内非 api 代码使用：" +
          used.map(function (r) { return r.path + "(" + r.codeHits + ")"; }).slice(0, 6).join(","));
        return;
      }
      if (Object.prototype.hasOwnProperty.call(API_CONTRACT_ONLY, k)) {
        pass(id, "api." + k + " 属「仅对外契约」（已声明）", API_CONTRACT_ONLY[k] + "；子键 " + mine.length + " 个均无内部调用");
        return;
      }
      if (Object.prototype.hasOwnProperty.call(API_UNWIRED_KNOWN, k)) {
        const u = API_UNWIRED_KNOWN[k];
        warn(id, "api." + k + " 已登记为「挂上了但没人调」的已知欠账", u.expectedWiring + "（登记于 " + u.since + "）");
        return;
      }
      fail(id, "api." + k + " 既无真实使用、也未声明为仅对外契约",
        "子键 " + mine.length + " 个，全部 codeHits=0；处理：接线，或加进 API_CONTRACT_ONLY / API_UNWIRED_KNOWN 并写明理由");
    });
    const extra = Object.keys(API_CONTRACT_ONLY).filter(function (k) { return topKeys.indexOf(k) === -1; });
    if (extra.length) {
      fail("A-1.x", "API_CONTRACT_ONLY 里登记了 src 不存在的键", extra.join(",") + " | 处理：删掉过期声明（防声明漂移）");
    }
    const extraU = Object.keys(API_UNWIRED_KNOWN).filter(function (k) { return topKeys.indexOf(k) === -1; });
    if (extraU.length) {
      fail("A-1.y", "API_UNWIRED_KNOWN 里登记了 src 不存在的键", extraU.join(",") + " | 处理：删掉过期声明（防声明漂移）");
    }
    // 反向：已登记为欠账、但其实已经接上了 → 必须提示移除（否则「已接线」会长期藏在欠账表里）
    Object.keys(API_UNWIRED_KNOWN).forEach(function (k) {
      if (topKeys.indexOf(k) === -1) return;
      const mine = leafRows.filter(function (r) { return r.top === k; });
      if (mine.some(function (r) { return r.codeHits > 0; })) {
        warn("A-1.z", "api." + k + " 已登记为欠账但实测已有内部调用", "建议从 API_UNWIRED_KNOWN 移除（登记于 " + API_UNWIRED_KNOWN[k].since + "）");
      }
    });
  })();

  // 2.2 叶子分档：无门兜底 / 仅测试兜底 / 已被使用
  const noGate = leafRows.filter(function (r) { return r.ident && r.codeHits === 0 && r.testsTotal === 0; });
  const testOnly = leafRows.filter(function (r) { return r.ident && r.codeHits === 0 && r.testsTotal > 0; });
  const otherKind = leafRows.filter(function (r) { return !r.ident; });

  noGate.forEach(function (r) {
    warn("A-2", "无门兜底：api." + r.path, "挂载值=" + r.ident + "(" + (r.frozen ? "frozen" : "裸引用") + ") 定义于 L" + r.declLine +
      " | api 外零真实使用、tests 也零提及 → 只有本门（及 api_surface 的存在性对账）看得见它；正确性无任何断言");
  });
  testOnly.forEach(function (r) {
    warn("A-3", "仅测试兜底：api." + r.path, "挂载值=" + r.ident + " 定义于 L" + r.declLine +
      " | api 外零真实使用、tests 提及 " + r.testsTotal + " 次（" + r.testsFiles.slice(0, 3).join(",") + "）");
  });
  const covered = leafRows.filter(function (r) { return r.ident && r.codeHits > 0; });
  pass("A-4", "api 叶子使用情况汇总",
    "总叶子=" + leafRows.length + " 有内部使用=" + covered.length +
    " 仅测试兜底=" + testOnly.length + " 无门兜底=" + noGate.length +
    " 无法解析=" + otherKind.length);

  // 2.3 历史上出过事的两个点必须仍然可见（防「静默变绿」）
  (function checkKnownBlindSpots() {
    const must = ["site.list", "carCode.variants", "mounts.toolBox", "plugins"];
    const missing = must.filter(function (p) {
      return !leafRows.some(function (r) { return r.path === p; });
    });
    if (missing.length === 0) {
      const noGatePaths = noGate.map(function (r) { return r.path; });
      pass("A-5", "082 §4 的 4 个「无门兜底」路径仍在表里", "命中 " + must.filter(function (p) { return noGatePaths.indexOf(p) >= 0; }).length + "/4：" +
        must.map(function (p) { return p + (noGatePaths.indexOf(p) >= 0 ? "✓" : "（已有使用或已有测试）"); }).join(" "));
      // A-5 只证明「路径还能被解析到」，不证明「仍被判为无门兜底」。
      // 分档若整体漂移（例如 api 区间判定失效会让所有叶子都变成「有内部使用」），A-5 仍会绿 ——
      // 这里补一条可见性断言：4 个历史盲点当前应仍无门兜底，若分档变了要显式说出来。
      const stillNoGate = must.filter(function (p) { return noGatePaths.indexOf(p) >= 0; });
      if (stillNoGate.length === must.length) {
        pass("A-5b", "4 个历史盲点当前仍全部无门兜底（分档未漂移）", "无门兜底 " + stillNoGate.length + "/4");
      } else {
        warn("A-5b", "4 个历史盲点的分档已变化", "仍无门兜底 " + stillNoGate.length + "/4；变化项=" +
          must.filter(function (p) { return noGatePaths.indexOf(p) < 0; }).join(",") +
          " | 若确已接线/已补测试属好事，请同步更新本节并按 082 §4 记录；若是扫描口径漂移则必须查");
      }
    } else {
      fail("A-5", "api 结构里找不到历史盲点路径", "缺失=" + missing.join(",") + " | 若确因重构改名，请同步更新本清单并说明");
    }
  })();
}

// ============================================================================
// 3 汇总
// ============================================================================
section("3 汇总");
console.log(
  "[INFO] 白名单=" + WHITELIST.length + " 条；本轮扫出「有定义无调用」=" + scanRows.length + " 条" +
  "（死代码 " + scanRows.filter(function (r) { return r.state === "死代码"; }).length +
  " / 仅测试可达 " + scanRows.filter(function (r) { return r.state === "仅测试可达"; }).length + "）"
);
console.log("");
console.log("结果：PASS " + passCount + " / FAIL " + failCount + " / SKIP " + skipCount + " / WARN " + warnCount);
if (failCount > 0) {
  console.log("");
  console.log("失败清单：");
  failures.forEach(function (f) { console.log("  - [" + f.id + "] " + f.name + (f.detail ? " | " + f.detail : "")); });
}
if (BUG) {
  console.log("");
  console.log("!!! 本次启用了故障注入 JAVMT_DW_BUG=" + BUG + "，红绿均不可作为收口证据 !!!");
}
console.log("");
process.exit(failCount > 0 ? 1 : 0);
