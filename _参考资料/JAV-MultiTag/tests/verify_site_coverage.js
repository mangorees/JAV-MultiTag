#!/usr/bin/env node
/**
 * verify_site_coverage.js —— 站点开关三方对账门（编号 112 / t100）
 *
 * ⚠️ 能力边界（先读这段，再看结论）
 *
 * 【验什么】三类集合的静态一致性：
 *   ① Z22 设置中心里的 `<origin>__enabled` 声明（键名 + 默认值）
 *   ② 代码侧登记表 `SITE_ENABLED_KEYS`（适配器 id → 键名 → 是否孤儿）
 *   ③ `registerSiteAdapter(create…Adapter())` 的实际注册集（含工厂里的 `id: "…"`）
 *   三条判据：
 *   - S3：声明集 ≡ 登记集（双向，一多一少都红）
 *   - S4：有适配器的站必须有权名（用户要能关）
 *   - S5：无适配器的站必须在表里显式标记为孤儿（不许只活在 Z22 里）
 *
 * 【不验什么】(缺一条就会有人拿本门当"站点功能已验"的证据)
 *   - **不验开关关掉后行为对不对**。本门只证「键存在、键名对得上、孤儿有标记」，
 *     不证 `getActiveSiteAdapter()` 真的读了这个键、也不证关掉后 UI 不再注入。
 *     那是 t99 自带门的活（`isSiteEnabled` 消费点断言）。
 *   - **不验孤儿站是否需要补适配器**。孤儿可能是「待接站」（5 个待实机站），
 *     也可能是「永远不接的站」，本门不判断业务意图，只要求它被**显式登记**。
 *   - **不验默认值 yes/no 的业务合理性**。只验它是 yes|no 之一。
 *   - **不验 @match 覆盖**（那是 verify_header_coverage.js / 105 的活）。
 *   - 不做运行期求值，纯静态文本解析。
 *
 * 【为什么不从源码反推判据】
 *   若本门自己维护一份「应该有哪 11 个开关」的清单，那份清单与 src 会各自漂移，
 *   门就变成「两个错的东西互相对照」而恒绿。故三类集合全部**从 src 现读**，
 *   本文件不含任何站点名单硬编码。
 *
 * 【表名与形状约定】
 *   表名：`SITE_ENABLED_KEYS`（唯一，不做多名字兼容 —— 兼容两份 = 又造一份副本）。
 *   条目形状，二选一（门会自动识别并 print 用了哪种）：
 *     A) `javday: { key: "javday.app__enabled", orphan: true }`
 *     B) `javday: "javday.app__enabled"` + 独立冻结列表 `SITE_ORPHAN_SITES = ["javday", …]`
 *   若 framework-eng 最终改名叫别的或换第三种形状，**改本门**，不要在门里加兼容分支。
 *
 * 运行：node tests/verify_site_coverage.js      退出码 0 = 全绿 / 1 = 有 FAIL
 * 环境变量：JAVMT_SRC=<绝对路径> 可指向副本（负对照用）；默认 t/../src/JAV-MultiTag.user.js
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SRC_PATH = process.env.JAVMT_SRC || path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");
const TABLE_NAME = "SITE_ENABLED_KEYS";
const ORPHAN_LIST_NAME = "SITE_ORPHAN_SITES";

let pass = 0, fail = 0, skip = 0, warn = 0;
const failLines = [];

function check(id, desc, cond, actual, expected, why) {
    const line = "[" + (cond ? "PASS" : "FAIL") + "] " + id + " " + desc +
        " | 实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) +
        (why ? " | " + why : "");
    console.log("  " + line);
    if (cond) pass++; else { fail++; failLines.push(id); }
}
function skips(id, desc, why) {
    console.log("  [SKIP] " + id + " " + desc + " | " + why);
    skip++;
}
function warns(id, desc, actual, why) {
    console.log("  [WARN] " + id + " " + desc + " | 实际=" + JSON.stringify(actual) + " | " + why);
    warn++;
}
function section(t) { console.log("\n== " + t + " =="); }

// ---------- 读源 ----------
if (!fs.existsSync(SRC_PATH)) {
    console.error("FATAL 找不到 src：" + SRC_PATH);
    process.exit(2);
}
const SRC = fs.readFileSync(SRC_PATH, "utf8");
const LINES = SRC.split(/\r?\n/);
const lineOf = (idx) => SRC.slice(0, idx).split("\n").length;

console.log("src = " + SRC_PATH);
console.log("bytes = " + Buffer.byteLength(SRC, "utf8") + " / lines = " + LINES.length);

// ---------- ① Z22 声明集 ----------
function parseDeclared() {
    const out = [];
    LINES.forEach((ln, i) => {
        if (ln.indexOf("__enabled") === -1) return;
        if (/^\s*\/\//.test(ln)) return;                 // 注释行（Z22 区头有登记说明）
        const km = ln.match(/k:\s*"([^"]+)"/);           // 只认 `k: "…__enabled"` 这种声明形状
        if (!km) return;
        const key = km[1];
        if (!/__enabled$/.test(key)) return;
        const dm = ln.match(/\bd:\s*"([^"]*)"/);
        out.push({
            line: i + 1,
            key: key,
            site: key.replace(/__enabled$/, ""),
            def: dm ? dm[1] : null
        });
    });
    return out;
}

// ---------- ③ 适配器注册集 ----------
// 函数体切片：按「行首缩进 + function 关键字」找下一个同级函数。
// ⚠️ 不能用 SRC.indexOf("\nfunction ")：本脚本所有函数都缩进在 IIFE 内（4 空格），
//    顶层 "\nfunction " 一次都不会命中 → next = -1 → body 一路截到文件末尾。
//    这个坑真的踩过：切片错成「整份文件」后，探测结果变成「每个适配器体里都含全部 11 个域名」，
//    我据此差点把「fc2db.com 是孤儿」当结论写进报告。
//    判据：切出来的 body 必须真的以 `function <name>(` 开头，且长度小于文件长度的 20%。
function indentOf(idx) {
    const ls = SRC.lastIndexOf("\n", idx - 1);
    const head = SRC.slice(ls + 1, idx);
    const m = head.match(/^[ \t]*/);
    return m ? m[0] : "";
}
function factoryBody(name) {
    const idx = SRC.indexOf("function " + name + "(");
    if (idx === -1) return null;
    const ind = indentOf(idx);
    const nextMarker = "\n" + ind + "function ";
    const next = SRC.indexOf(nextMarker, idx + 1);
    return SRC.slice(idx, next === -1 ? SRC.length : next);
}

// 从工厂体里切出 `match: function (loc) { … }` 的函数源码（花括号配对，字符串内的花括号不算）。
function extractMatchSource(body) {
    if (!body) return null;
    const at = body.indexOf("match:");
    if (at === -1) return null;
    const fnAt = body.indexOf("function", at);
    if (fnAt === -1) return null;
    const braceAt = body.indexOf("{", fnAt);
    if (braceAt === -1) return null;
    let depth = 0, end = -1, inS = null;
    for (let j = braceAt; j < body.length; j++) {
        const c = body[j];
        if (inS) {
            if (c === "\\") { j++; continue; }
            if (c === inS) inS = null;
            continue;
        }
        if (c === '"' || c === "'" || c === "`") { inS = c; continue; }
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) { end = j; break; } }
    }
    if (end === -1) return null;
    return "function match (loc) " + body.slice(braceAt, end + 1);
}

// 把 match 谓词真跑一遍。**不猜域名归属，直接用运行时的选择依据判定**。
// 依赖注入的 stub：javbus 的 match 会调 hasJQuery()/jq()，这里给「无 jQuery」形态，
// 使其退化为纯 href 判定（正是「@require 未加载时」的真实行为），并显式记进 capability 边界。
function makeMatchFn(matchSrc) {
    const vm = require("vm");
    const sandbox = {
        String: String,
        hasJQuery: function () { return false; },
        jq: function () { return { attr: function () { return null; } }; },
        currentHref: function () { return ""; },
        hrefPath: function (h) { return String(h || ""); },
        fc2SearchHref: function () { return false; },
        domHas: function () { return false; }
    };
    const ctx = vm.createContext(sandbox);
    vm.runInContext(matchSrc, ctx);
    return ctx.match;
}

function parseAdapters() {
    const out = [];
    const re = /registerSiteAdapter\s*\(\s*(create[A-Za-z0-9_$]*Adapter)\s*\(\s*\)\s*\)/g;
    let m;
    while ((m = re.exec(SRC)) !== null) {
        const factory = m[1];
        const body = factoryBody(factory);
        const bodyOk = !!(body && body.indexOf("function " + factory + "(") === 0 &&
            body.length < SRC.length * 0.2);
        const idm = body ? body.match(/\bid:\s*"([^"]+)"/) : null;
        const matchSrc = extractMatchSource(body);
        let matchFn = null, matchErr = null;
        if (matchSrc) {
            try { matchFn = makeMatchFn(matchSrc); }
            catch (e) { matchErr = String(e && e.message || e); }
        }
        out.push({
            factory: factory,
            regLine: lineOf(m.index),
            id: idm ? idm[1] : null,
            bodyOk: bodyOk,
            bodyLen: body ? body.length : 0,
            matchSrc: matchSrc,
            matchFn: matchFn,
            matchErr: matchErr
        });
    }
    return out;
}

// 由声明键名构造一个该站点的「代表性 href」，用于喂给 match 谓词。
function hrefForSite(host) {
    return "https://" + host + "/v/abcdef";
}

// ---------- ② 代码侧登记表 ----------
function parseTable() {
    const declRe = new RegExp("\\b(?:const|let|var)\\s+" + TABLE_NAME + "\\s*=");
    const m = declRe.exec(SRC);
    if (!m) return null;
    const startIdx = m.index + m[0].length;
    const braceAt = SRC.indexOf("{", startIdx);
    if (braceAt === -1) return { line: lineOf(m.index), entries: [], shape: "unparsed", err: "赋值后无对象字面量 `{`" };
    let depth = 0, end = -1;
    for (let j = braceAt; j < SRC.length; j++) {
        const c = SRC[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) { end = j; break; } }
    }
    if (end === -1) return { line: lineOf(m.index), entries: [], shape: "unparsed", err: "花括号未闭合" };
    const body = SRC.slice(braceAt + 1, end);
    const entries = [];
    const entryRe = /([A-Za-z_$][\w$]*)\s*:\s*(?:"([^"]*)"|(\{[^{}]*\}))/g;
    let em;
    while ((em = entryRe.exec(body)) !== null) {
        const id = em[1];
        if (em[2] !== undefined) {
            entries.push({ id: id, key: em[2], orphan: null, kind: "string" });
        } else {
            const obj = em[3];
            const km = obj.match(/\bkey\s*:\s*"([^"]*)"/);
            const om = obj.match(/\borphan\s*:\s*(true|false)\b/);
            entries.push({
                id: id,
                key: km ? km[1] : null,
                orphan: om ? (om[1] === "true") : null,
                kind: "object"
            });
        }
    }
    return { line: lineOf(m.index), entries: entries, shape: entries.every(e => e.kind === "string") ? "string" : "object" };
}

function parseOrphanList() {
    const re = new RegExp("\\b(?:const|let|var)\\s+" + ORPHAN_LIST_NAME + "\\s*=\\s*(?:Object\\.freeze\\()?\\[([^\\]]*)\\]");
    const m = re.exec(SRC);
    if (!m) return null;
    const ids = [];
    const sre = /"([^"]+)"/g;
    let sm;
    while ((sm = sre.exec(m[1])) !== null) ids.push(sm[1]);
    return { line: lineOf(m.index), ids: ids };
}

// ---------- 执行解析 ----------
section("0 解析结果（先看门看见了什么，再看它对不对）");
const declared = parseDeclared();
const adapters = parseAdapters();
const tbl = parseTable();
const orphanList = parseOrphanList();

console.log("  ① Z22 声明集 (" + declared.length + ")：");
declared.forEach(d => console.log("      L" + d.line + "  " + d.key + "  default=" + d.def));
console.log("  ③ 适配器注册集 (" + adapters.length + ")：");
adapters.forEach(a => console.log("      L" + a.regLine + "  " + a.factory + "()  id=" + a.id));
if (tbl === null) {
    console.log("  ② " + TABLE_NAME + "：**未落码**（src 里查不到该常量声明）");
} else {
    console.log("  ② " + TABLE_NAME + " (L" + tbl.line + ", shape=" + tbl.shape + ", " + tbl.entries.length + " 条)：");
    tbl.entries.forEach(e => console.log("      " + e.id + " → key=" + e.key + " orphan=" + e.orphan));
}
console.log("  孤儿独立列表 " + ORPHAN_LIST_NAME + "：" + (orphanList ? "L" + orphanList.line + " " + JSON.stringify(orphanList.ids) : "不存在"));

// ---------- 结构前提 ----------
section("1 结构前提（防「解析出 0 条 ⇒ 后面全绿」的假绿）");
check("S-1a", "Z22 `__enabled` 声明数 ≥ 1", declared.length >= 1, declared.length, ">=1",
    "若为 0 说明解析器或 src 形状已变，不是「没有站点开关」");
check("S-1b", "声明键名唯一无重复",
    new Set(declared.map(d => d.key)).size === declared.length,
    declared.length + " 条 / " + new Set(declared.map(d => d.key)).size + " 唯一", "全唯一",
    "重复声明会让「声明集 ≡ 登记集」两边都出现同名键而互相抵消");
check("S-1c", "每个声明键名以 `__enabled` 结尾",
    declared.every(d => /__enabled$/.test(d.key)), declared.map(d => d.key).filter(k => !/__enabled$/.test(k)), "[]");
check("S-1d", "每个声明键名都能切出站点主机名（含点）",
    declared.every(d => d.site.indexOf(".") !== -1), declared.map(d => d.site).filter(s => s.indexOf(".") === -1), "[]",
    "切不出主机名说明键名形状不是 <origin>__enabled，后续对账无意义");
check("S-2a", "已注册适配器数 ≥ 2（javdb+javbus 基座）", adapters.length >= 2, adapters.length, ">=2");
check("S-2b", "每个适配器工厂都能取到 id",
    adapters.every(a => !!a.id), adapters.filter(a => !a.id).map(a => a.factory), "[]",
    "取不到 id 就无法与登记表对账，属门侧解析失败而非 src 缺陷");
check("S-2c", "适配器 id 唯一无重复",
    new Set(adapters.map(a => a.id)).size === adapters.length,
    adapters.length + " 个 / " + new Set(adapters.map(a => a.id)).size + " 唯一", "全唯一",
    "重复 id 会让 registerSiteAdapter 覆盖前一个，属真缺陷");

section("2 代码侧登记表前提（t99 交付物）");
const tblOk = !!(tbl && Array.isArray(tbl.entries));
check("S-0a", TABLE_NAME + " 常量已落码（t99 前提）", tbl !== null,
    tbl === null ? "未找到 `const " + TABLE_NAME + " =`" : "L" + tbl.line,
    "存在", "t99 未落码时本门红着等是合格态；**不许造 fixture 假装它绿**");
check("S-0b", TABLE_NAME + " 可解析出 ≥ 1 条目且每条有 key",
    tblOk && tbl.entries.length >= 1 && tbl.entries.every(e => !!e.key),
    tblOk ? tbl.entries.length + " 条 / 缺 key=" + tbl.entries.filter(e => !e.key).map(e => e.id) : "表不存在",
    ">=1 且每条有 key", "解析出 0 条会让 S3 变成「空集 ≡ 非空集」的假红或空对空假绿");
const orphanMech = tblOk
    ? (tbl.entries.some(e => e.orphan !== null) ? "entry.orphan" : (orphanList ? ORPHAN_LIST_NAME : null))
    : null;
console.log("  孤儿标记机制 = " + (orphanMech || "（无）"));
check("S-0c", "登记表能表达「是否孤儿」（entry.orphan 布尔 或 独立 " + ORPHAN_LIST_NAME + "）",
    orphanMech !== null, orphanMech, "非 null",
    "表若只是 id→键名 的裸字符串映射，就无法承载 S5 的孤儿登记，等于把缺陷换个地方藏");

// ---------- S3：声明集 ≡ 登记集 ----------
section("3 S3 声明集 ≡ 登记集（双向）");
if (!tblOk) {
    skips("S-3a", "声明集 ⊆ 登记集", TABLE_NAME + " 未落码，无法对账");
    skips("S-3b", "登记集 ⊆ 声明集", TABLE_NAME + " 未落码，无法对账");
    skips("S-3c", "两集合键名完全相同", TABLE_NAME + " 未落码，无法对账");
} else {
    const declKeys = new Set(declared.map(d => d.key));
    const tblKeys = new Set(tbl.entries.map(e => e.key));
    const onlyDecl = [...declKeys].filter(k => !tblKeys.has(k));
    const onlyTbl = [...tblKeys].filter(k => !declKeys.has(k));
    check("S-3a", "声明集 ⊆ 登记集（Z22 有、表里无 → 红）", onlyDecl.length === 0, onlyDecl, "[]",
        "Z22 给用户一个开关，登记表却不认识它 ⇒ 孤儿站只活在 UI 里");
    check("S-3b", "登记集 ⊆ 声明集（表里有、Z22 无 → 红）", onlyTbl.length === 0, onlyTbl, "[]",
        "表里登记了一个 Z22 没有的键 ⇒ 用户根本关不掉，登记成了空话");
    check("S-3c", "两集合键名完全相同（一多一少都红）",
        onlyDecl.length === 0 && onlyTbl.length === 0,
        { onlyDeclared: onlyDecl, onlyTable: onlyTbl }, { onlyDeclared: [], onlyTable: [] });
}

// ---------- S4：有适配器必须有键名 ----------
section("4 S4 有适配器的站必须有权名（用户要能关）");
//
// 【判据来源：跑适配器自己的 match 谓词，不用字符串启发式】
// 第一版用「站点主机名按点分段包含适配器 id」做启发式，两向都错：
//   - 严格口径（唯一命中才算认领）：id=fc2db 同时命中 fc2db.com 与 fc2db.net → 两个都不算，
//     fc2db.com__enabled 被误判成孤儿（报 6 个孤儿，真实 5 个）；
//   - 乐观并集：fc2db.net__enabled 被 fc2db 适配器"顺带认领"→ 孤儿漏报成 4 个。
// 两向都错说明**启发式本身不该决定谁是孤儿**。
// 正确来源：适配器工厂里的 `match(loc)` 是运行时真正决定「这个站用哪个适配器」的依据，
// 于是把每个声明键名的站点构造 href 喂进去跑一遍——它认，就是有适配器；它不认，才是孤儿。
// 这同时顺带解决了 id↔键名不一致（avbase→avbase.net、javbus→www.javbus.com）。
let matchExecuted = 0;
const matchFailed = [];
function siteClaims(host) {
    const href = hrefForSite(host);
    const hits = [];
    adapters.forEach(a => {
        if (!a.matchFn) { if (matchFailed.indexOf(a.id) === -1) matchFailed.push(a.id); return; }
        matchExecuted++;
        let claimed = false;
        try { claimed = !!a.matchFn({ href: href }); }
        catch (e) { if (matchFailed.indexOf(a.id) === -1) matchFailed.push(a.id); return; }
        if (claimed) hits.push(a.id);
    });
    return hits;
}

// ⚠️ 顺序很要紧：**先把所有站点的认领关系算完，再对执行次数做断言**。
//    第一版把 S-4-0b 写在 claimsBySite 之前，结果计数恒为 0（实际应该 66），
//    报出一条纯属门自己时序错误的 FAIL —— 与「断言总数」缺失的崩溃型失败同族：
//    看数字像缺陷，其实是门还没开始测量就下了结论。
const claimsBySite = {};
declared.forEach(d => { claimsBySite[d.key] = siteClaims(d.site); });

// 先自证「谓词真的跑起来了」，否则下面全绿/全红都无意义。
check("S-4-0a", "每个适配器的 match 谓词都成功编译并被执行", matchFailed.length === 0, matchFailed, "[]",
    "谓词取不到或跑不起来时，「无人认领」会退化成「我根本没问」，孤儿会被整批误报");
check("S-4-0b", "谓词被执行次数 = 适配器数 × 声明站点数",
    matchExecuted === adapters.length * declared.length,
    matchExecuted, adapters.length * declared.length,
    "少于期望说明有站点/适配器被跳过，覆盖不全");
// 反向自证：随便编一个不存在的域名，必须没有任何适配器认领它
const ghostHits = siteClaims("this-domain-does-not-exist-112.example");
check("S-4-0c", "幽灵域名不被任何适配器认领（反向自证）", ghostHits.length === 0, ghostHits, "[]",
    "若幽灵域名也被认领，说明谓词过宽（如 indexOf(\"\") 之类），孤儿判定会永久漏报");

const adapterNoKey = [];
const adapterAmbiguous = [];
adapters.forEach(a => {
    const cands = declared.filter(d => claimsBySite[d.key].indexOf(a.id) !== -1).map(d => d.key);
    if (cands.length === 0) adapterNoKey.push(a.id);
    if (cands.length > 1) adapterAmbiguous.push({ id: a.id, candidates: cands });
});
check("S-4a", "每个已注册适配器都能在 Z22 找到权名（由 match 谓词判定）",
    adapterNoKey.length === 0, adapterNoKey, "[]",
    "有权无键 ⇒ 用户无法关闭该站；这是 t99 的核心缺陷族");
if (adapterAmbiguous.length) {
    warns("S-4b", "同一个适配器被多个声明站点认领（需人判，不计 FAIL）", adapterAmbiguous,
        "一个适配器对应多个开关时，必须先明确「关哪个才算关」，登记表落码后以表的显式映射为准");
} else {
    check("S-4b", "适配器 ↔ 声明站点的认领关系一对一", true, [], "无歧义");
}
if (!tblOk) {
    skips("S-4c-1", "登记表含每个已注册适配器 id", TABLE_NAME + " 未落码");
    skips("S-4c-2", "适配器在表里的 key 必须真出现在 Z22 声明集", TABLE_NAME + " 未落码");
} else {
    const tblById = {};
    tbl.entries.forEach(e => { tblById[e.id] = e; });
    const declKeys = new Set(declared.map(d => d.key));
    const missingEntry = adapters.filter(a => !tblById[a.id]).map(a => a.id);
    const keyNotDeclared = adapters
        .filter(a => tblById[a.id] && !declKeys.has(tblById[a.id].key))
        .map(a => ({ id: a.id, tableKey: tblById[a.id].key }));
    check("S-4c-1", "登记表含每个已注册适配器 id", missingEntry.length === 0, missingEntry, "[]",
        "适配器没进登记表 = 该站的开关没有权威映射");
    check("S-4c-2", "适配器在表里的 key 必须真出现在 Z22 声明集", keyNotDeclared.length === 0, keyNotDeclared, "[]",
        "表写了一个 Z22 没有的键 = 点开设置中心看不到这个开关");
}

// ---------- S5：孤儿站必须显式标记 ----------
section("5 S5 孤儿站必须显式标记（不许只活在 Z22 里）");
const declaredSites = new Set(declared.map(d => d.key));
// 孤儿 = 没有任何适配器的 `match` 谓词认领的声明键。判据来自 S4 里真跑出来的 claimsBySite。
const orphanCandidates = [...declaredSites].filter(k => claimsBySite[k].length === 0);
const claimedKeys = new Set([...declaredSites].filter(k => claimsBySite[k].length > 0));
console.log("  被认领的声明键 (" + claimedKeys.size + ")：" + JSON.stringify([...claimedKeys]));
console.log("  无适配器认领的声明键 (" + orphanCandidates.length + ")：" + JSON.stringify(orphanCandidates));
console.log("  ※ 认领判定 = 执行适配器自身 match 谓词（运行时真依据），非字符串启发式");

if (!tblOk || orphanMech === null) {
    skips("S-5a", "每个孤儿键在表里被显式标 orphan", TABLE_NAME + " 未落码或无法表达 orphan");
    skips("S-5b", "标了 orphan 的 id 必须确实无适配器", TABLE_NAME + " 未落码");
    skips("S-5c", "标记集合 ≡ 无适配器声明键集合", TABLE_NAME + " 未落码");
} else {
    const orphanIdsInTable = new Set();
    if (orphanMech === "entry.orphan") {
        tbl.entries.forEach(e => { if (e.orphan === true) orphanIdsInTable.add(e.id); });
    } else {
        (orphanList ? orphanList.ids : []).forEach(id => orphanIdsInTable.add(id));
    }
    const tblKeyById = {};
    tbl.entries.forEach(e => { tblKeyById[e.id] = e.key; });
    const markedKeys = new Set([...orphanIdsInTable].map(id => tblKeyById[id]).filter(Boolean));

    const unmarkedOrphans = orphanCandidates.filter(k => !markedKeys.has(k));
    check("S-5a", "每个无适配器的声明键都在表里被显式标为孤儿", unmarkedOrphans.length === 0, unmarkedOrphans, "[]",
        "孤儿站只活在 Z22 = 用户以为打开即生效，实为零实现（缺陷本体）");

    const adapterIdSet = new Set(adapters.map(a => a.id));
    const falselyOrphan = [...orphanIdsInTable].filter(id => adapterIdSet.has(id));
    check("S-5b", "标了孤儿但确有适配器 → 反向撒谎", falselyOrphan.length === 0, falselyOrphan, "[]",
        "表把有适配器的站标成孤儿，会让 S5a 假绿并误导排期");

    const orphanKeySet = new Set([...markedKeys]);
    const candidatesSet = new Set(orphanCandidates);
    const notCandidateButMarked = [...orphanKeySet].filter(k => !candidatesSet.has(k));
    check("S-5c", "标记集合 ≡ 无适配器声明键集合", notCandidateButMarked.length === 0 && unmarkedOrphans.length === 0,
        { markedButNotOrphan: notCandidateButMarked, orphanButUnmarked: unmarkedOrphans },
        { markedButNotOrphan: [], orphanButUnmarked: [] });
}

// ---------- 汇总 ----------
section("6 汇总");
console.log("  ① 声明集 = " + declared.length + " 条 ｜ ② 登记表 = " +
    (tblOk ? tbl.entries.length + " 条 (shape=" + tbl.shape + ")" : "未落码") +
    " ｜ ③ 适配器 = " + adapters.length + " 个");
const summary = "结果：PASS " + pass + " / FAIL " + fail + " / SKIP " + skip + " / WARN " + warn;
console.log("  " + summary);
if (fail > 0) console.log("  红在：" + failLines.join(", "));
process.exit(fail > 0 ? 1 : 0);
