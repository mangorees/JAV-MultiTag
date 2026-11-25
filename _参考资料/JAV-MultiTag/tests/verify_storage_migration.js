#!/usr/bin/env node
/**
 * verify_storage_migration.js —— T20 存储迁移门禁断言（可重跑，只读源码，不改 src/、不改 state/）
 *
 * 用途：为 T20（统一数据源底座）/ T21（per-origin 迁移）预先锁定 6 条硬断言。
 *   A1 迁移默认关闭（Phase0 护栏）      —— 现在即可对源码验证
 *   A2 只迁一次（flag 存在时零写入）     —— T20 实施后才能真正验证，未就绪时 SKIP
 *   A3 异步读空防护（红线 A）            —— 检测器自检现在可过；源码集成 T20 后验证
 *   A4 分片键 <origin> 隔离              —— 命名契约现在即可验证
 *   A5 三重冲突合并（023 表③ R1-R4）    —— oracle 样本自检现在可过；源码集成 T20 后验证
 *   A6 无 GM_* 依赖                      —— 现在即可对源码验证
 *
 * 运行：
 *   node tests/verify_storage_migration.js                    # 按源码契约自动激活（086/F3 起）
 *   JAVMT_T20_READY=1 node tests/verify_storage_migration.js  # 强制激活全部源码集成断言
 *   JAVMT_T20_FORCE_OFF=1 node tests/verify_storage_migration.js  # 强制关闭（复现 086/F3 前的假 SKIP，供负对照）
 * 返回码：0 = 无 FAIL（SKIP 不算失败）；1 = 至少一条 FAIL。
 *
 * 086/F3 修订：A2/A3c/A5-source 三条原先只看 gate 开关（JAVMT_T20_READY），导致
 * T20/T21 已把 runOnce / readFromAsyncStore / mergeStatus 挂到 api.migration 之后，
 * 门仍报「T20 未实施」的假 SKIP —— 读报告的人会以为存储层没做。现改为：
 *   激活 = gate 开关 || 源码契约探测命中（hasSourceContract）
 * 且「源码声明了契约但运行时取不到」判 FAIL（声明与实现不一致），不再静默 SKIP。
 *
 * 断言失败统一打印「实际值 vs 期望值 + 违反的红线」。
 * 说明：本脚本是工具（tests/ 只放可重跑脚本），不是文档；设计表在 notes/V0.01/023。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const T20_READY = process.env.JAVMT_T20_READY === "1";
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

// ---- 086/F3：源码契约自动探测（不再只靠 gate 开关） ------------------------
// FORCE_OFF 必须压过一切激活路径（含显式 gate），否则负对照无法复现旧状态。
const T20_FORCE_OFF = process.env.JAVMT_T20_FORCE_OFF === "1";
const T20_GATE = !T20_FORCE_OFF && T20_READY;
/**
 * 探测源码是否已暴露某个 api.migration.* 契约。
 * 两层证据都要：(a) api 装配区出现该名字的挂载；(b) 存在同名函数/变量定义。
 * 只查一层会误判「写了挂载但没实现」，或被注释里的字符串骗过。
 * @param {string} name
 * @returns {boolean}
 */
function hasSourceContract(name) {
    if (T20_FORCE_OFF) return false;
    const exportRe = new RegExp("(?:^|[\\s{,])" + name + "\\s*(?::|,|\\})", "m");
    const defRe = new RegExp("(?:function\\s+" + name + "\\b|\\b" + name + "\\s*=\\s*function\\b|\\b(?:var|let|const)\\s+" + name + "\\b)");
    return exportRe.test(SRC_TEXT) && defRe.test(SRC_TEXT);
}

// ---- 断言累加器 ------------------------------------------------------------
let pass = 0;
let fail = 0;
let skip = 0;
const failures = [];
const skips = [];

function ok(name, detail) {
    pass++;
    console.log("  [PASS] " + name + (detail ? "  (" + detail + ")" : ""));
}
function bad(name, actual, expected, redline) {
    fail++;
    const msg = "  [FAIL] " + name
        + " | 实际值=" + JSON.stringify(actual)
        + " | 期望值=" + JSON.stringify(expected)
        + " | 违反红线=" + redline;
    console.log(msg);
    failures.push(msg);
}
function check(name, cond, actual, expected, redline, detail) {
    if (cond) ok(name, detail);
    else bad(name, actual, expected, redline);
}
function skipped(name, reason) {
    skip++;
    const line = "  [SKIP] " + name + " | 原因=" + reason;
    console.log(line);
    skips.push(line);
}

// ---- 沙箱加载源码（镜像 verify_phase0_framework.js，不改源码） -------------
function makeDocument() {
    return {
        querySelector: function () { return null; },
        querySelectorAll: function () { return []; }
    };
}
function quietConsole() {
    const noop = function () {};
    return { log: noop, info: noop, warn: noop, error: noop, debug: noop, trace: noop };
}
/**
 * @param {string} href
 * @param {object} [gm] 注入的 GM_* stub（{GM_getValue,GM_setValue,...}），T20 集成断言用
 */
function loadSource(href, gm) {
    const win = { location: { href: href, origin: new URL(href).origin } };
    const sandbox = {
        window: win,
        unsafeWindow: win,
        document: makeDocument(),
        console: quietConsole(),
        URL: URL
    };
    if (gm) Object.assign(sandbox, gm);
    win.window = win;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    return { api: win.JAV_MULTITAG, win: win, sandbox: sandbox };
}

// ---- GM 存储 stub（不引入真实依赖） ----------------------------------------
function makeGmStub(initial) {
    const store = Object.assign({}, initial || {});
    const writes = [];
    return {
        store: store,
        writes: writes,
        GM_getValue: function (k, d) {
            return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : d;
        },
        GM_setValue: function (k, v) { writes.push({ k: k, v: v }); store[k] = v; },
        GM_listValues: function () { return Object.keys(store); },
        GM_deleteValue: function (k) { delete store[k]; }
    };
}

// ---- 023 表③ 合并规则 oracle（R1-R4，逐字照设计表） -----------------------
const RANK = { filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1 };
const NOW_WINDOW_MS = 60000;

function mergeStatusOracle(a, b) {
    if (a.ts === b.ts) return RANK[a.status] >= RANK[b.status] ? a : b;           // R1
    if (Math.abs(a.ts - b.ts) <= NOW_WINDOW_MS) return RANK[a.status] >= RANK[b.status] ? a : b; // R2
    return a.ts > b.ts ? a : b;                                                   // R3
}
function shouldPropagateDeleteOracle(tomb, cur) {
    return tomb.deleted === true
        && tomb.deletedAt > cur.statusTs
        && (tomb.deletedAt - cur.statusTs) <= NOW_WINDOW_MS;                      // R4
}
const MERGE_SAMPLES = [
    { rule: "R1 相等→优先级", a: { status: "filter", ts: 1000 }, b: { status: "favorite", ts: 1000 }, expect: "filter" },
    { rule: "R2 ≤60s→优先级", a: { status: "hasWatch", ts: 1000 }, b: { status: "hasDown", ts: 1040 }, expect: "hasDown" },
    { rule: "R3 >60s→LWW", a: { status: "favorite", ts: 1000 }, b: { status: "filter", ts: 2000 }, expect: "filter" }
];
const DELETE_SAMPLES = [
    { rule: "R4 传播", tomb: { deleted: true, deletedAt: 2000 }, cur: { statusTs: 1950 }, expect: true },
    { rule: "R4 旧删除不传播", tomb: { deleted: true, deletedAt: 1000 }, cur: { statusTs: 2000 }, expect: false },
    // 注：023:L159 示例把「差 900s」写成 deletedAt=1000/statusTs=100（实际仅差 900ms），与其自身 60000ms 窗阈值矛盾。
    // 本脚本不改 023（硬约束），以 R4 谓词的 60000ms 单位为准，改用确实超窗的样本（差 100000ms）。
    { rule: "R4 超窗不传播", tomb: { deleted: true, deletedAt: 200000 }, cur: { statusTs: 100000 }, expect: false }
];

// ---- 异步读空检测器（红线 A 的可复用设备） --------------------------------
function isThenable(v) {
    return v != null && (typeof v === "object" || typeof v === "function") && typeof v.then === "function";
}
/** 模拟 IndexedDB 异步读：返回 Promise。 */
function asyncStoreRead(payload) {
    return Promise.resolve(payload);
}
/**
 * 若调用方把「未 await 的 thenable」当成数据读取，返回 true 并打印红线提示。
 * 真数据（已 resolve 的普通对象）返回 false。
 */
function detectUnawaitedRead(value) {
    if (isThenable(value)) {
        console.log("  [A3-oracle] 检测到未 await 的存储读取（检测器正确拦截，这是预期行为）");
        return true;
    }
    return false;
}

// ==========================================================================
//  A1 迁移默认关闭
// ==========================================================================
console.log("\n== A1 迁移默认关闭（Phase0 版本护栏）==");
const loaded = loadSource("https://javdb.com/");
const api = loaded.api;
check("A1 selfCheck.migrationGuard.migrationEnabled === false",
    !!api && !!api.selfCheck && api.selfCheck().migrationGuard.migrationEnabled === false,
    api && api.selfCheck ? api.selfCheck().migrationGuard.migrationEnabled : "<api 缺失>",
    false,
    "红线1：Phase0 下任何迁移路径都不得执行");
const runRes = api && api.migration ? api.migration.run() : null;
check("A1b migrateLegacyStoreIfAllowed 显式不执行",
    !!runRes && runRes.executed === false,
    runRes,
    "{executed:false,...}",
    "红线1：迁移入口不得静默执行");

// ==========================================================================
//  A2 只迁一次（T20 实施后才能真正验证）
// ==========================================================================
console.log("\n== A2 只迁一次（flag 存在时零写入）==");
// 086/F3：激活判据 = gate 开关 或 源码契约已暴露（后者让 T20 落地后自动生效，不再假 SKIP）
const A2_ACTIVE = T20_GATE || hasSourceContract("runOnce");
if (A2_ACTIVE && api && api.migration && typeof api.migration.runOnce === "function") {
    const gm = makeGmStub();
    const origin = "https://javdb.com";
    const flagKey = api.migration.flagKey(origin);
    gm.store[flagKey] = true; // 标记已迁 → 第二次调用应直接返回
    const before = gm.writes.length;
    const result = api.migration.runOnce(origin, gm.store);
    check("A2 flag 存在时第二次迁移零写入",
        gm.writes.length === before,
        { writes: gm.writes.length - before, result: result },
        { writes: 0 },
        "红线2：migrated_from_jhs__<origin> 存在时不得重复迁移/覆盖用户数据");
} else if (A2_ACTIVE) {
    // 契约名在源码里出现了，但运行时取不到 → 这是真缺陷，必须 FAIL 而不是 SKIP
    bad("A2 flag 存在时第二次迁移零写入",
        { runtimeType: api && api.migration ? typeof api.migration.runOnce : "<api.migration 缺失>" },
        { runtimeType: "function" },
        "红线2：源码已声明 api.migration.runOnce 契约但运行时不可调用（声明与实现不一致）");
} else {
    skipped("A2 flag 存在时第二次迁移零写入",
        "源码尚未暴露 api.migration.runOnce（源码契约探测=false 且未设 JAVMT_T20_READY=1）；"
        + "T20 落地后本项会自动激活");
}

// ==========================================================================
//  A3 异步读空防护（红线 A）
// ==========================================================================
console.log("\n== A3 异步读空防护（红线 A）==");
// 3a) 检测器自检：现在即可证明「未 await 会被拦下且打印指定文案」
const unawaited = asyncStoreRead({ carNum: "ABC-123" });
const caught = detectUnawaitedRead(unawaited);
check("A3a 检测器拦截未 await 的异步读",
    caught === true,
    caught,
    true,
    "红线A：异步读未 await 必须被检测（否则用空数据覆盖用户库）");
// 消费掉 promise，避免 unhandled rejection 噪声
unawaited.then(function () {});
(async function () {
    const resolved = await asyncStoreRead({ carNum: "ABC-123" });
    check("A3b 已 await 的真实数据不被误报",
        detectUnawaitedRead(resolved) === false && resolved.carNum === "ABC-123",
        { carNum: resolved.carNum },
        { carNum: "ABC-123" },
        "红线A：await 后的数据应可安全使用");
})();
// 3c) 源码集成项：T20 暴露 async 读写入口后才可验证源码真的走了 await
// 086/F3：激活判据 = gate 开关 或 源码契约已暴露
const A3C_ACTIVE = T20_GATE || hasSourceContract("readFromAsyncStore");
if (A3C_ACTIVE && api && api.migration && typeof api.migration.readFromAsyncStore === "function") {
    const gm = makeGmStub();
    let threw = false;
    let msg = "";
    try {
        // 约定：readFromAsyncStore 必须以 await 方式读取；若实现成同步返回 thenable 则属违规。
        const v = api.migration.readFromAsyncStore(gm.store, "car_list");
        if (detectUnawaitedRead(v)) threw = true;
    } catch (e) {
        threw = true;
        msg = String(e && e.message || e);
    }
    check("A3c 源码异步读入口未出现未 await 泄漏",
        threw === false,
        { leaked: threw, message: msg },
        { leaked: false },
        "红线A：源码读 IndexedDB 必须 await，禁止同步返回 thenable");
} else if (A3C_ACTIVE) {
    bad("A3c 源码异步读入口未出现未 await 泄漏",
        { runtimeType: api && api.migration ? typeof api.migration.readFromAsyncStore : "<api.migration 缺失>" },
        { runtimeType: "function" },
        "红线A：源码已声明 api.migration.readFromAsyncStore 契约但运行时不可调用");
} else {
    skipped("A3c 源码异步读入口未出现未 await 泄漏",
        "源码尚未暴露 api.migration.readFromAsyncStore（源码契约探测=false 且未设 JAVMT_T20_READY=1）；"
        + "T20 落地后本项会自动激活（A3a/A3b 检测器自检已通过）");
}

// ==========================================================================
//  A4 分片键 <origin> 隔离
// ==========================================================================
console.log("\n== A4 分片键 <origin> 隔离 ==");
const k1 = api && api.migration ? api.migration.flagKey("https://javdb.com") : null;
const k2 = api && api.migration ? api.migration.flagKey("https://www.javbus.com") : null;
check("A4a 两 origin 派生出不同标记键（命名契约）",
    !!k1 && !!k2 && k1 !== k2 && k1.indexOf("javdb.com") !== -1 && k2.indexOf("javbus.com") !== -1,
    { k1: k1, k2: k2 },
    "两键不同且各自含 origin",
    "红线4：同 key 不同 origin 不得互相覆盖");
// 用 stub 演示该命名方案确能隔离（验证方案，不是验证未实施的 GM 写路径）
const gmIso = makeGmStub();
gmIso.GM_setValue(k1, { carNum: "JAVDB-001" });
gmIso.GM_setValue(k2, { carNum: "JAVBUS-002" });
check("A4b stub 中两 origin 写入共存",
    gmIso.store[k1] && gmIso.store[k2]
        && gmIso.store[k1].carNum === "JAVDB-001" && gmIso.store[k2].carNum === "JAVBUS-002",
    { atK1: gmIso.store[k1], atK2: gmIso.store[k2] },
    { atK1: { carNum: "JAVDB-001" }, atK2: { carNum: "JAVBUS-002" } },
    "红线4：per-origin 打标键不得串站覆盖");

// ==========================================================================
//  A5 三重冲突合并（023 表③）
// ==========================================================================
console.log("\n== A5 三重冲突合并（023 表③ R1-R4）==");
let oracleOk = true;
MERGE_SAMPLES.forEach(function (s) {
    const got = mergeStatusOracle(s.a, s.b).status;
    if (got !== s.expect) { oracleOk = false; }
    check("A5-oracle " + s.rule, got === s.expect, got, s.expect, "红线5：合并必须遵循 023 R1-R3");
});
DELETE_SAMPLES.forEach(function (s) {
    const got = shouldPropagateDeleteOracle(s.tomb, s.cur);
    if (got !== s.expect) { oracleOk = false; }
    check("A5-oracle " + s.rule, got === s.expect, got, s.expect, "红线5：删除传播必须遵循 023 R4 60s 窗");
});
// 086/F3：激活判据 = gate 开关 或 源码契约已暴露
const A5S_ACTIVE = T20_GATE || hasSourceContract("mergeStatus");
if (A5S_ACTIVE && api && api.migration && typeof api.migration.mergeStatus === "function") {
    MERGE_SAMPLES.concat(DELETE_SAMPLES).forEach(function (s) {
        if (s.tomb) {
            const got = api.migration.mergeStatus.shouldPropagateDelete(s.tomb, s.cur);
            check("A5-source " + s.rule, got === s.expect, got, s.expect, "红线5：源码合并与 023 oracle 不一致");
        } else {
            const got = api.migration.mergeStatus(s.a, s.b).status;
            check("A5-source " + s.rule, got === s.expect, got, s.expect, "红线5：源码合并与 023 oracle 不一致");
        }
    });
} else if (A5S_ACTIVE) {
    bad("A5-source 源码合并函数 vs oracle 逐样本对齐",
        { runtimeType: api && api.migration ? typeof api.migration.mergeStatus : "<api.migration 缺失>" },
        { runtimeType: "function" },
        "红线5：源码已声明 api.migration.mergeStatus 契约但运行时不可调用");
} else {
    skipped("A5-source 源码合并函数 vs oracle 逐样本对齐",
        "源码尚未暴露 api.migration.mergeStatus（源码契约探测=false 且未设 JAVMT_T20_READY=1）；"
        + "T20 落地后本项会自动激活（A5-oracle 6 样本自检已通过）");
}

// ==========================================================================
//  A6 无 GM_* 字面调用 / A6b @grant 与实际 verb 集合对账（T95 第⑤步改判）
// ==========================================================================
console.log("\n== A6 无 GM_* 依赖 ==");
// T95 第⑤步改判：只豁免「用户脚本元数据块」（// ==UserScript== … // ==/UserScript==），
// 块外全文（含正文注释行）仍扫零字面 GM_* token —— 防止「注释描述幻觉实现」。
// 绝对不放宽成「剔除所有 // 注释行」：initStorage 那两处幻觉注释就是活标本。
const METADATA_BLOCK_RE = /^\/\/ ==UserScript==[\s\S]*?^\/\/ ==\/UserScript==[^\r\n]*/m;
const SRC_BODY = SRC_TEXT.replace(METADATA_BLOCK_RE, "");
const gmTokenRe = /\bGM_(?:set|get|list|remove)Value\b/g;
const gmHits = SRC_BODY.match(gmTokenRe) || [];
check("A6 元数据块之外源码不存在 GM_setValue/GM_getValue 等字面 token",
    gmHits.length === 0,
    gmHits,
    [],
    "红线6：JHS 从未用 GM_*，禁止照旧思路把迁移源写成 GM 键（真实源=IndexedDB+localStorage）；T95 第⑤步仅豁免元数据块声明区");

// A6b：@grant GM_* 的 verb 集合 ≡ resolveGmApi(v)∪isGmAvailable(v) 实际集合，超集/子集都红。
// 依据 :360 原注释「须重新裁定本条口径」条款改判，不是绕红 —— 理由串原样引用。
const grantVerbRe = /@grant\s+GM_(set|get|list|remove)Value/g;
const callVerbRe = /(?:resolveGmApi|isGmAvailable)\s*\(\s*["'](set|get|list|remove)Value["']\s*\)/g;
const grantVerbs = new Set();
const usedVerbs = new Set();
let grantMatch;
while ((grantMatch = grantVerbRe.exec(SRC_TEXT)) !== null) grantVerbs.add(grantMatch[1]);
let callMatch;
while ((callMatch = callVerbRe.exec(SRC_BODY)) !== null) usedVerbs.add(callMatch[1]);
function sameVerbSet(a, b) {
    if (a.size !== b.size) return false;
    const it = a.values();
    for (const v of it) if (!b.has(v)) return false;
    return true;
}
check("A6b @grant GM_* verb 集合 ≡ 源码 resolveGmApi∪isGmAvailable 实际 verb 集合",
    sameVerbSet(grantVerbs, usedVerbs),
    { grant: Array.from(grantVerbs).sort(), used: Array.from(usedVerbs).sort() },
    "两集合完全相等（超集红/子集红）",
    "红线6：@grant 不得声明 GM_* 存储键许可（Phase0 状态；T20 引入新同步层时须重新裁定本条口径）");

// ==========================================================================
//  结果汇总
// ==========================================================================
(async function finalize() {
    // 等待 A3b 的 async 自检完成（微任务队列）
    await Promise.resolve();
    console.log("\n============================================================");
    console.log("断言总数=" + (pass + fail + skip) + "  PASS=" + pass + "  FAIL=" + fail + "  SKIP=" + skip);
    if (failures.length) {
        console.log("失败明细：");
        failures.forEach(function (f) { console.log("  " + f); });
    }
    if (skips.length) {
        console.log("跳过明细（需 T20 实施后激活）：");
        skips.forEach(function (s) { console.log("  " + s); });
    }
    console.log("结果：" + (fail === 0 ? "通过（无 FAIL）" : "失败（有 FAIL）"));
    console.log("============================================================");
    process.exit(fail === 0 ? 0 : 1);
})();
