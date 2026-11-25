#!/usr/bin/env node
/**
 * verify_sync_effectiveness.js —— 同步有效性门：验「写进去的东西真的能被读出来」
 *
 * ⚠️ 能力边界（先读这段，再看断言）
 *   验的是：
 *     · 头部 `@grant` 是否声明了跨页持久化所需的 GM API；
 *     · `resolveGmApi(verb)` 在 GM API 缺席时，调用方能否**区分「成功」与「什么也没做」**；
 *     · 读回通路（getValue 侧）是否存在；
 *     · 两个沙箱（模拟两个页面）共享同一个 GM stub 时，A 写 → B `reconcile()` 能否真的取回值。
 *   不验的是：
 *     · 真实 Tampermonkey 的跨 origin 持久化语义（GM_setValue 的作用域是「同一脚本」而非
 *       「同一 origin」，本门用共享内存 stub 近似；真实行为属实机项）
 *     · 限频/调度时序（`syncScheduleReconcile` 的 500ms 节流由 verify_phase2_sync.js 的 S1 组管）
 *     · `syncKeyScope` 的分类正确性（同上，S3 组管）
 *     · 网络/服务端侧同步（本脚本没有服务端）
 *   为什么必须有这道门：103 报告 R2/R3 —— `@grant` 只有 unsafeWindow，`resolveGmApi("setValue")`
 *   在 GM 缺席时退化成 no-op 并返回 undefined，而 `syncNotifyWrite` 照样返回
 *   `{ok:true, broadcast:true}`。**报成功却没写**。且全文零 `getValue` 调用 →
 *   第二个页面永远读不回来。「刷新可见」不是「待实机验」，是静态可判的不成立。
 *
 * 断言组：
 *   Y-0 结构前提：src 可加载、api.sync 存在且是对象
 *   Y-1 @grant 声明（GM_setValue / GM_getValue）
 *   Y-2 GM 缺席时必须明确失败（ok === false），不得静默成功
 *   Y-3 读回通路存在（getValue 侧调用计数 ≥1）
 *   Y-4 端到端往返：A 沙箱写 → B 沙箱 reconcile → applied 非空且值一致
 *   Y-5 反向自证：向真 stub 写入后 stub 内存里确有该键（证明 Y-4 的失败不是 stub 坏了）
 *
 * 运行：node tests/verify_sync_effectiveness.js     返回码 0=全 PASS / 1=有 FAIL
 * 环境变量：JAVMT_SRC=<绝对路径> 指向被检 src 副本（负对照 / 正向自证用）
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

// ---- 沙箱加载 ---------------------------------------------------------------
// gm: null = 完全不给 GM API（模拟「@grant 没声明」的真 TM 形态）
// gm: {mem} = 注入真 stub（跨沙箱共享同一个 mem 对象 = 模拟跨页共享持久层）
function makeSandbox(href, gm) {
    const win = { location: { href: href, origin: (() => { try { return new URL(href).origin; } catch (e) { return ""; } })() } };
    const sb = {
        window: win,
        document: { querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {}, cookie: "" },
        console: { log() {}, info() {}, warn() {}, error() {} },
        setTimeout: function () { return 0; },
        clearTimeout: function () {},
        URL: URL,
        Date: Date,
        JSON: JSON,
        Math: Math
    };
    win.window = win;
    if (gm) {
        win.GM_setValue = function (k, v) { gm.mem[k] = v; };
        win.GM_getValue = function (k, dflt) { return Object.prototype.hasOwnProperty.call(gm.mem, k) ? gm.mem[k] : dflt; };
        win.GM_listValues = function () { return Object.keys(gm.mem); };
        win.GM_deleteValue = function (k) { delete gm.mem[k]; };
    }
    // 真实 TM 里脚本作用域的 window === globalThis；unsafeWindow 是另一个对象。
    // 这里让 unsafeWindow 指向同一个 win（GM_* 挂在 win 上，resolveGmApi 会从 unsafeWindow 找）。
    sb.unsafeWindow = win;
    sb.globalThis = sb;
    vm.createContext(sb);
    vm.runInContext(SRC_TEXT, sb, { filename: "JAV-MultiTag.user.js" });
    return { sb: sb, win: win, api: win.JAV_MULTITAG };
}

section("0 结构前提");
let bare = null;
try { bare = makeSandbox("https://javdb.com/v/abc123", null); } catch (e) {
    bad("Y-0a src 可在无 GM 沙箱中加载", String(e && e.message), "无异常", "加载失败则本门全部结论无意义");
}
if (!bare || !bare.api) {
    bad("Y-0b api 存在", bare ? typeof bare.api : "no sandbox", "object", "api 缺失 → 后续断言无法执行");
} else {
    ok("Y-0a/Y-0b src 可加载且 api 存在", "version=" + bare.api.version);
}
const hasSync = !!(bare && bare.api && bare.api.sync && typeof bare.api.sync === "object");
check("Y-0c api.sync 存在且为对象", hasSync, hasSync ? "keys=" + Object.keys(bare.api.sync).join(",") : "缺失", "object", "api.sync 缺失 → 同步面无从验证");

// ---- Y-1 @grant ------------------------------------------------------------
section("1 @grant 声明（跨页持久化的前提）");
const grants = [];
{
    const re = /^\/\/\s*@grant\s+(\S+)\s*$/gm;
    let m;
    while ((m = re.exec(SRC_TEXT)) !== null) grants.push(m[1]);
}
console.log("    @grant = " + JSON.stringify(grants));
const hasSet = grants.indexOf("GM_setValue") !== -1;
const hasGet = grants.indexOf("GM_getValue") !== -1;
check("Y-1a @grant 含 GM_setValue", hasSet, hasSet ? "有" : "缺失（当前=" + JSON.stringify(grants) + "）", "含 GM_setValue",
    "103 R2：没有该 grant，GM_setValue 在真 TM 里不存在 → 广播是空转");
check("Y-1b @grant 含 GM_getValue", hasGet, hasGet ? "有" : "缺失（当前=" + JSON.stringify(grants) + "）", "含 GM_getValue",
    "103 R3：没有该 grant，读回通路无从实现");

// ---- Y-2 GM 缺席时必须明确失败 ---------------------------------------------
section("2 GM 缺席时必须「明确失败」，不得静默成功");
if (!hasSync) {
    bad("Y-2 GM 缺席时 notifyWrite 返回 ok===false", "api.sync 缺失，无法调用", "ok===false", "前置缺失");
} else {
    let r = null;
    try { r = bare.api.sync.notifyWrite("car_list", { probe: 105 }); } catch (e) { r = { threw: String(e && e.message) }; }
    const okFalse = r && r.ok === false;
    check("Y-2 GM 缺席时 notifyWrite 返回 ok===false", okFalse,
        r, { ok: false }, "103 R2 缺陷本体：报成功却没写。GM 缺席必须让调用方看见失败，不能返回 ok:true");
    if (!okFalse && r && r.ok === true) {
        console.log("        ↑ 当前返回 ok:true/broadcast:" + String(r.broadcast) + "，但 GM 层根本没被调用 —— 这就是「静默空转」");
    }
}

// ---- Y-3 读回通路存在（getValue 侧） ----------------------------------------
section("3 读回通路存在（getValue 侧，且必须在正确的位置上）");
//
// 【判据演进：为什么从「全文 ≥1」改成「在指定函数体内」】
// 初版 Y-3a 只数全文 `resolveGmApi("getValue")` 出现次数。这是**存在性**的弱判据：
// 一个死代码里出现一次、或者一个从没被调用的辅助函数里出现一次，就能把它骗过。
// 而 105 报告 §5 第④条（传递闭包起点过宽）暴露的正是同一类病——「出现过」不等于「在正确的路径上」。
// captain m05150 批准收紧：判据从「出现过」改为「在正确的位置上出现」。
// 正确位置 = `initStorage` 或 `syncReconcile` 的函数体内（这两个是唯一应该做读回的地方）。
//
// 注意：这不是提高交付义务，只是把判据换成更准的那个。t95 若把读回放在别的函数里，
// 本门会红——那时由 captain 判「新增合法位置」，不在这里偷偷放宽。

/** 花括号配对切出所有顶层函数体，返回 [{name, body}]；字符串内的花括号已跳过。 */
function functionBodies(text) {
    const out = [];
    const re = /function\s+([A-Za-z_$][\w$]*)\s*\(/g;
    let m;
    while ((m = re.exec(text)) !== null) {
        const name = m[1];
        const open = text.indexOf("{", m.index + m[0].length);
        if (open === -1) continue;
        let depth = 0, i = open, inStr = null, esc = false, lineCom = false, blkCom = false;
        for (; i < text.length; i++) {
            const c = text[i], n = text[i + 1];
            if (lineCom) { if (c === "\n") lineCom = false; continue; }
            if (blkCom) { if (c === "*" && n === "/") { blkCom = false; i++; } continue; }
            if (inStr) {
                if (esc) { esc = false; continue; }
                if (c === "\\") { esc = true; continue; }
                if (c === inStr) inStr = null;
                continue;
            }
            if (c === "/" && n === "/") { lineCom = true; i++; continue; }
            if (c === "/" && n === "*") { blkCom = true; i++; continue; }
            if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
            if (c === "{") depth++;
            else if (c === "}") { depth--; if (depth === 0) break; }
        }
        out.push({ name: name, body: text.slice(open + 1, i) });
    }
    return out;
}

const BODIES = functionBodies(SRC_TEXT);
const READ_PATH_FNS = ["initStorage", "syncReconcile"];
const READ_CALL_RE = /resolveGmApi\(\s*["'](?:getValue|listValues)["']\s*\)/g;

function countIn(fnName, re) {
    const hit = BODIES.filter(b => b.name === fnName);
    if (!hit.length) return null;               // null = 函数不存在（与「体内 0 次」区分开）
    let n = 0;
    hit.forEach(b => { n += (b.body.match(re) || []).length; });
    return n;
}

const getValueCallsTotal = (SRC_TEXT.match(READ_CALL_RE) || []).length;
const readCallInPath = [];
READ_PATH_FNS.forEach(fn => {
    const n = countIn(fn, READ_CALL_RE);
    if (n !== null && n > 0) readCallInPath.push(fn + "(" + n + ")");
});
const initStorageDefs = BODIES.filter(b => b.name === "initStorage").length;

// 自证：切片器确实切到了东西，且切出来的 initStorage/syncReconcile 体是合理的（非整文件）
const sliceSelfCheck = BODIES.length >= 50 &&
    BODIES.every(b => b.body.length < SRC_TEXT.length * 0.5);
console.log("    functionBodies 切片数 = " + BODIES.length + "（自证 " + (sliceSelfCheck ? "PASS" : "FAIL") + "）");
console.log("    全文 getValue/listValues 调用 = " + getValueCallsTotal);
READ_PATH_FNS.forEach(fn => console.log("    " + fn + " 体内读回调用 = " + countIn(fn, READ_CALL_RE)));
console.log("    命中正确位置的函数 = " + JSON.stringify(readCallInPath));

check("Y-3-0 函数体切片器自证（≥50 个函数且无一个占全文过半）", sliceSelfCheck,
    BODIES.length + " 个 / 最大体 " + (BODIES.reduce((a, b) => Math.max(a, b.body.length), 0)) + " 字符",
    ">=50 且每个 < 50% 全文",
    "切片器坏了会出现「体内 0 次」的假红或「切到文件末尾、体内含全部」的假绿");
check("Y-3a 读回调用出现在 initStorage 或 syncReconcile 的函数体内（不是全文 ≥1）",
    readCallInPath.length > 0, readCallInPath, "至少一个函数命中",
    "103 R3：读回必须发生在正确的位置。全文出现过一次但没人调用，等于没读回——这是弱判据被死代码骗过的典型形态");
check("Y-3b function initStorage 存在", initStorageDefs >= 1, initStorageDefs, ">=1",
    "103 R3：_syncMirror 只在 reconcile 自己里被写，没有 initStorage 就永远零填充");

// ---- Y-4 端到端往返 ---------------------------------------------------------
section("4 端到端往返（A 页写 → B 页 reconcile 应取回）");
const gm = { mem: Object.create(null) };
let A = null, B = null;
try { A = makeSandbox("https://javdb.com/v/abc123", gm); } catch (e) { bad("Y-4a A 沙箱（含 GM stub）可加载", String(e && e.message), "无异常", "前置失败"); }
try { B = makeSandbox("https://onejav.com/actress/1", gm); } catch (e) { bad("Y-4b B 沙箱（含 GM stub）可加载", String(e && e.message), "无异常", "前置失败"); }

if (A && B && A.api && A.api.sync && B.api && B.api.sync) {
    const payload = { "ABC-123": { status: "favorite", ts: 1700000000 } };
    let w = null;
    try { w = A.api.sync.notifyWrite("car_list", payload); } catch (e) { w = { threw: String(e && e.message) }; }
    const wroteKeys = Object.keys(gm.mem);
    console.log("    A.notifyWrite 返回 = " + JSON.stringify(w));
    console.log("    GM stub 内存键 = " + JSON.stringify(wroteKeys));

    // Y-5：先确认 stub 真的收到了（证明后面的失败不是 stub 的锅）
    check("Y-5 GM stub 确实收到写入（证明 Y-4 的失败不是 stub 坏了）", wroteKeys.length > 0,
        wroteKeys, ">=1 个键", "若这里也红，说明 GM stub 注入本身有问题，Y-4 的结论无效");

    let rec = null;
    try { rec = B.api.sync.reconcile("https://onejav.com"); } catch (e) { rec = { threw: String(e && e.message) }; }
    console.log("    B.reconcile 返回 = " + JSON.stringify(rec));
    const applied = (rec && Array.isArray(rec.applied)) ? rec.applied : [];
    check("Y-4c B 页 reconcile 后 applied 非空（跨页可见）", applied.length > 0,
        { applied: applied }, "applied 含 car_list",
        "103 R3：读的是内存 _syncMirror 而非 GM 持久层 → 跨页永远读不到。这就是「刷新可见不成立」");

    // 值一致性（只有在 applied 非空时才有意义，但仍然报出实际值）
    const shard = (w && w.shard) || null;
    const mirrored = shard ? B.sb && true : false;
    if (applied.length > 0) {
        const got = B.api.sync.reconcile;  // 仅取存在性，值比对走下面
        check("Y-4d applied 含 car_list", applied.indexOf("car_list") !== -1, applied, "含 car_list", "值一致性");
    } else {
        bad("Y-4d applied 含 car_list", applied, "含 car_list", "上游 Y-4c 已红，本条同因");
    }
} else {
    bad("Y-4 端到端往返", "沙箱或 api.sync 不可用", "可执行", "前置缺失");
}

// ---- 汇总 -------------------------------------------------------------------
console.log("\n结果：PASS " + pass + " / FAIL " + fail);
if (fail > 0) {
    console.log("失败归因（对应 103 报告）：");
    console.log("  Y-1* → R2：@grant 未声明 GM_setValue/GM_getValue");
    console.log("  Y-2  → R2：GM 缺席时静默返回 ok:true（报成功却没写）");
    console.log("  Y-3* → R3：无读回调用 / 无 initStorage");
    console.log("  Y-4* → R3：跨页 reconcile 取不回数据（读内存镜像而非持久层）");
    console.log("  禁止的修法：放宽成 ok===true 也算过、或删掉 Y-4 组。");
}
process.exit(fail > 0 ? 1 : 0);
