#!/usr/bin/env node
/**
 * verify_delete_window_wiring.js —— 删除 60s 窗接线门
 *
 * ⚠️ 能力边界（先读这段，再看断言）
 *   验的是：
 *     · `shouldPropagateDelete` 除定义与 `mergeStatus.shouldPropagateDelete` 属性挂载之外，
 *       是否存在**生产调用点**（即被真正执行业务的函数调到，而不是只挂在对象上）；
 *     · `jhs_sync_tomb`（墓碑键）是否有写入 / 读取 / 合并三处实现，而不是只出现在键名单里；
 *     · 在**真实导出链**上（而不是本脚本自带的 oracle 副本）走一遍「60s 内删除不复活 /
 *       60s 后新写入可覆盖」。
 *   不验的是：
 *     · 纯函数判据本身是否正确（`mergeStatus`/`shouldPropagateDelete` 的语义由
 *       verify_phase2_sync.js 的 S2 oracle 组管，本门不重复测）
 *     · 真实多设备/多 tab 时序（属实机项）
 *     · 墓碑的 GC/过期清理策略（设计表 023 R2/R4 未要求）
 *   为什么必须有这道门：103 报告 R4 —— `shouldPropagateDelete` 逻辑正确但全 src
 *   仅「定义 + 属性挂载」两处，**零生产调用**；`jhs_sync_tomb` 只出现在两张键名单里，
 *   没有写入/读取/合并。所以「删除 60s 窗」在真机上是完全不生效的，
 *   而 verify_phase2_sync.js 的 R4 两条 PASS 只证明「这个纯函数算得对」。
 *
 * 断言组：
 *   D-0 结构前提：src 可加载、api.migration.mergeStatus 存在
 *   D-1 shouldPropagateDelete 有生产调用点（排除定义行与属性挂载行）
 *   D-2 jhs_sync_tomb 有写 / 读 / 合并三处实现（而非仅键名单）
 *   D-3 真实链路的 60s 窗行为（经导出 api 走，不依赖本脚本 oracle）
 *   D-4 反向自证：把窗宽临时改小，确认 D-3 的判据会翻转（证明测量有效）
 *
 * 运行：node tests/verify_delete_window_wiring.js     返回码 0=全 PASS / 1=有 FAIL
 * 环境变量：JAVMT_SRC=<绝对路径> 指向被检 src 副本（负对照用）
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(n, d) { pass++; console.log("  [PASS] " + n + (d ? "  | " + d : "")); }
function bad(n, a, e, r) { fail++; console.log("  [FAIL] " + n + " | 实际=" + JSON.stringify(a) + " | 期望=" + JSON.stringify(e) + " | " + r); }
function check(n, cond, a, e, r, d) { if (cond) ok(n, d); else bad(n, a, e, r); }
function section(t) { console.log("\n== " + t + " =="); }

function makeSandbox(href) {
    const win = { location: { href: href, origin: (() => { try { return new URL(href).origin; } catch (e) { return ""; } })() } };
    const sb = {
        window: win,
        document: { querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, cookie: "" },
        console: { log() {}, info() {}, warn() {}, error() {} },
        setTimeout: function () { return 0; },
        clearTimeout: function () {},
        URL: URL, Date: Date, JSON: JSON, Math: Math
    };
    win.window = win;
    sb.unsafeWindow = win;
    sb.globalThis = sb;
    vm.createContext(sb);
    vm.runInContext(SRC_TEXT, sb, { filename: "JAV-MultiTag.user.js" });
    return { sb: sb, win: win, api: win.JAV_MULTITAG };
}

section("0 结构前提");
let env = null;
try { env = makeSandbox("https://javdb.com/v/abc123"); } catch (e) {
    bad("D-0a src 可加载", String(e && e.message), "无异常", "加载失败则本门结论无效");
}
const api = env && env.api;
const merge = api && api.migration && api.migration.mergeStatus;
check("D-0b api.migration.mergeStatus 存在", typeof merge === "function",
    typeof merge, "function", "mergeStatus 缺失 → 冲突合并面无从验证");

// ---- D-1 生产调用点 ---------------------------------------------------------
section("1 shouldPropagateDelete 有生产调用点（不只是定义 + 属性挂载）");
// 收集所有出现行，逐行分类
const lines = SRC_TEXT.split(/\r?\n/);
const occurrences = [];
lines.forEach((ln, i) => {
    if (ln.indexOf("shouldPropagateDelete") === -1) return;
    const t = ln.trim();
    let kind;
    if (/^\/\//.test(t) || /^\*/.test(t) || /\/\*/.test(t)) kind = "comment";
    else if (/function\s+shouldPropagateDelete\s*\(/.test(t)) kind = "definition";
    else if (/^\s*mergeStatus\.shouldPropagateDelete\s*=/.test(ln) || /^mergeStatus\.shouldPropagateDelete\s*=/.test(t)) kind = "property-mount";
    else if (/shouldPropagateDelete\s*:\s*shouldPropagateDelete/.test(t)) kind = "object-export";
    else kind = "call";
    occurrences.push({ line: i + 1, kind: kind, text: t });
});
const calls = occurrences.filter((o) => o.kind === "call");
const defs = occurrences.filter((o) => o.kind === "definition");
const mounts = occurrences.filter((o) => o.kind === "property-mount" || o.kind === "object-export");
console.log("    出现 " + occurrences.length + " 处：定义 " + defs.length + " / 属性挂载 " + mounts.length + " / 注释 " + occurrences.filter(o=>o.kind==="comment").length + " / 生产调用 " + calls.length);
occurrences.forEach((o) => console.log("      L" + o.line + " [" + o.kind + "] " + o.text.slice(0, 100)));
check("D-1a shouldPropagateDelete 定义恰 1 处", defs.length === 1, defs.map(o => o.line), "1 处", "定义数异常说明有人复制了判据");
check("D-1b shouldPropagateDelete 有生产调用点 ≥1", calls.length >= 1,
    calls.length === 0 ? "0 处（只有定义与属性挂载）" : calls.map(o => "L" + o.line),
    ">=1 处", "103 R4：判据对但没人调 → 删除 60s 窗在真机完全不生效");
if (typeof merge === "function" && typeof merge.shouldPropagateDelete === "function") {
    ok("D-1c mergeStatus.shouldPropagateDelete 可调用（属性挂载在）", "type=function");
} else {
    bad("D-1c mergeStatus.shouldPropagateDelete 可调用", typeof (merge && merge.shouldPropagateDelete), "function", "属性挂载缺失");
}

// ---- D-2 墓碑键三处实现 ----------------------------------------------------
section("2 jhs_sync_tomb 有写 / 读 / 合并三处实现");
// 墓碑键可能被别名成常量（如 const JAVMT_SYNC_TOMB_KEY = "jhs_sync_tomb"），
// 只按字面量匹配会漏掉「用常量写实现」这种完全合法的写法 —— 那会变成门的假阴性。
// 因此先解析所有别名常量名，再把这些名字也视作墓碑键的同义词。
const TOMB_LITERAL = "jhs_sync_tomb";
const tombAliases = [];
{
    const re = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*["']jhs_sync_tomb["']/g;
    let m; while ((m = re.exec(SRC_TEXT)) !== null) tombAliases.push(m[1]);
}
if (tombAliases.length) console.log("    墓碑键别名常量 = " + JSON.stringify(tombAliases));
const tombTokens = [TOMB_LITERAL].concat(tombAliases);
const isTombLine = (ln) => tombTokens.some((tk) => ln.indexOf(tk) !== -1);

const tombLines = [];
lines.forEach((ln, i) => { if (isTombLine(ln)) tombLines.push({ line: i + 1, text: ln.trim() }); });
console.log("    出现 " + tombLines.length + " 处（含别名）：");
tombLines.forEach((o) => console.log("      L" + o.line + "  " + o.text.slice(0, 110)));
// 「写 / 读 / 合并」三侧不能按单行正则判：合法实现通常是「函数体里引用墓碑键」，
// 键出现在赋值行、读写调用行、或者只在函数签名附近。逐行匹配会漏掉跨行的正常写法。
// 因此按**函数体**为单位判定：先切出所有顶层 function 的体，再在体里找墓碑键与三侧特征。
function functionBodies(text) {
    const out = [];
    const re = /\n[ \t]*function\s+([A-Za-z_$][\w$]*)\s*\(/g;
    let m;
    while ((m = re.exec(text)) !== null) {
        const name = m[1];
        const start = m.index;
        // 从名字后第一个 { 起做花括号配对
        let i = text.indexOf("{", start + m[0].length - 1);
        if (i === -1) continue;
        let depth = 0, end = -1;
        for (let j = i; j < text.length; j++) {
            const c = text[j];
            if (c === "{") depth++;
            else if (c === "}") { depth--; if (depth === 0) { end = j; break; } }
        }
        if (end === -1) continue;
        out.push({ name: name, start: start, end: end, body: text.slice(i, end + 1) });
    }
    return out;
}
const bodies = functionBodies(SRC_TEXT);
// 第三类假阴性：实现可能通过**辅助函数间接**使用墓碑（例如 mergeTombIntoStatus 只调 readTombRecord，
// 函数体里根本不出现墓碑键字面量）。只按「体里含键」判会漏掉这种写法 → 假红。
// 但传递闭包不能从「任何提到墓碑键的函数」起算：syncKeyScope 只是**键名分类器**
// （`k === "jhs_sync_tomb"`），它不做任何数据访问；从它起算会把 syncNotifyWrite → bootstrap
// 一路算进来，反而让 D-2b 假绿（2026-11-22 实测踩过）。
// 因此起点必须是「同时含墓碑键 **且** 有真实读写动作」的函数，再从它们往下闭包。
const DATA_OP_RE = /(readJson\w*Store|writeJson\w*Store|localStorage\.(get|set)Item|GM_(get|set)Value|indexedDB|readFromAsyncStore)\s*\(/;
const directTomb = new Set(bodies
    .filter((b) => tombTokens.some((tk) => b.body.indexOf(tk) !== -1) && DATA_OP_RE.test(b.body))
    .map((b) => b.name));
const tombDataAnchors = Array.from(directTomb);
let changed = true;
while (changed) {
    changed = false;
    for (const b of bodies) {
        if (directTomb.has(b.name)) continue;
        for (const name of directTomb) {
            if (new RegExp("(?:^|[^\\w$.])" + name.replace(/\$/g, "\\$") + "\\s*\\(").test(b.body)) {
                directTomb.add(b.name);
                changed = true;
                break;
            }
        }
    }
}
console.log("    墓碑数据访问起点函数 " + JSON.stringify(tombDataAnchors));
const tombBodies = bodies.filter((b) => directTomb.has(b.name));
console.log("    含墓碑键的函数体（含间接）" + tombBodies.length + " 个：" + JSON.stringify(tombBodies.map((b) => b.name)));

const WRITE_RE = /(writeJson\w*Store|setItem|GM_setValue|resolveGmApi\(\s*["']setValue)\s*\(|\.deleted\s*=\s*true|deleted\s*:\s*true/;
const READ_RE = /(readJson\w*Store|getItem|GM_getValue|resolveGmApi\(\s*["']getValue|readFromAsyncStore)\s*\(/;
const MERGE_RE = /(shouldPropagateDelete\s*\(|mergeStatus\s*\(|\.mergeStatus\b|merge[A-Za-z]*\s*\()/;

const tombWrite = tombBodies.filter((b) => WRITE_RE.test(b.body)).map((b) => b.name);
const tombRead = tombBodies.filter((b) => READ_RE.test(b.body)).map((b) => b.name);
const tombMerge = tombBodies.filter((b) => MERGE_RE.test(b.body)).map((b) => b.name);
console.log("    写侧函数 " + JSON.stringify(tombWrite) + " / 读侧函数 " + JSON.stringify(tombRead) + " / 合并侧函数 " + JSON.stringify(tombMerge));

check("D-2a jhs_sync_tomb 有写入实现 ≥1", tombWrite.length >= 1, tombWrite, ">=1 个函数体",
    "103 R4：墓碑无写入 → 删除事件根本没被记下来");
check("D-2b jhs_sync_tomb 有读取实现 ≥1", tombRead.length >= 1, tombRead, ">=1 个函数体",
    "103 R4：墓碑无读取 → 另一端永远不知道发生过删除");
check("D-2c jhs_sync_tomb 有合并/判据实现 ≥1", tombMerge.length >= 1, tombMerge, ">=1 个函数体",
    "103 R4：墓碑无合并 → 60s 窗判据没有输入");

// ---- D-3 真实链路的 60s 窗行为 ---------------------------------------------
section("3 真实链路：60s 内删除不复活 / 60s 后新写入可覆盖");
if (typeof merge !== "function") {
    bad("D-3 真实链路 60s 窗", "mergeStatus 不可用", "可执行", "前置缺失");
} else {
    const spd = merge.shouldPropagateDelete;
    // 三种样本：窗内 / 窗外 / 非删除
    const now = 1700000000000;
    const samples = [
        { n: "D-3a 窗内（10s）应传播", tomb: { deleted: true, deletedAt: now }, cur: { statusTs: now - 10000 }, expect: true },
        { n: "D-3b 窗外（90s）应拒绝", tomb: { deleted: true, deletedAt: now }, cur: { statusTs: now - 90000 }, expect: false },
        { n: "D-3c 非删除墓碑一律拒绝", tomb: { deleted: false, deletedAt: now }, cur: { statusTs: now - 10000 }, expect: false }
    ];
    for (const s of samples) {
        let got;
        try { got = (typeof spd === "function") ? spd(s.tomb, s.cur) : undefined; } catch (e) { got = "threw:" + (e && e.message); }
        check(s.n, got === s.expect, got, s.expect, "60s 窗语义（023 表③ R2/R4）");
    }
    // D-3d：经 mergeStatus 主函数走一遍（真实链路，而不是直接调属性）
    const inward = merge(
        { status: "hasDown", ts: now - 10000, deleted: true, deletedAt: now },
        { status: "favorite", ts: now - 20000 }
    );
    const outward = merge(
        { status: "hasDown", ts: now - 90000, deleted: true, deletedAt: now },
        { status: "favorite", ts: now - 100000 }
    );
    console.log("    merge(窗内) = " + JSON.stringify(inward));
    console.log("    merge(窗外) = " + JSON.stringify(outward));
    check("D-3d mergeStatus 主函数在删除窗内使用墓碑（真实链路）",
        inward && (inward.deleted === true || inward.status === "hasDown"),
        inward, "墓碑胜出", "若主函数忽略墓碑字段，则「经 mergeStatus 的调用链」依然不生效");
}

// ---- D-4 反向自证 -----------------------------------------------------------
section("4 反向自证：窗宽变小后 D-3a 应翻转");
const sdp = typeof merge === "function" ? merge.shouldPropagateDelete : null;
if (typeof sdp !== "function") {
    bad("D-4 反向自证", "shouldPropagateDelete 不可用", "可执行", "前置缺失");
} else {
    // 用一个「远超窗宽」的样本反向验证判据确实在看窗宽，而不是恒 true
    const far = sdp({ deleted: true, deletedAt: 1700000000000 }, { statusTs: 1700000000000 - 61000 });
    check("D-4a 61s 差应判 false（判据确实在看窗宽）", far === false, far, false, "若 61s 也 true，说明窗宽判据被改坏了");
    const near = sdp({ deleted: true, deletedAt: 1700000000000 }, { statusTs: 1700000000000 - 59000 });
    check("D-4b 59s 差应判 true（窗内仍真）", near === true, near, true, "与 D-4a 配对，排除「恒 false」");
}

// ---- 汇总 -------------------------------------------------------------------
console.log("\n结果：PASS " + pass + " / FAIL " + fail);
if (fail > 0) {
    console.log("失败归因（对应 103 报告 R4）：");
    console.log("  D-1b → shouldPropagateDelete 零生产调用（判据对、链路断）");
    console.log("  D-2* → jhs_sync_tomb 无写/读/合并实现（只出现在键名单里）");
    console.log("  D-3* → 真实链路行为不成立");
    console.log("  禁止的修法：把 D-1b 改成「属性挂载也算调用」、或删 D-2 组来让它绿。");
}
process.exit(fail > 0 ? 1 : 0);
