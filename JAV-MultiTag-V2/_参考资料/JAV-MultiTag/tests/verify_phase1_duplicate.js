#!/usr/bin/env node
/**
 * verify_phase1_duplicate.js —— T25「查重 Z15 区」门禁断言脚本（t37 备工具，为 t13 解锁时用）
 *
 * 依据：notes/V0.01/034 设计表 §4（Z15 函数契约）/ §5（与 Z14 边界）/ §6（缓存限流）/ §7（A1–A16）；
 *       026 四来源接口表与两条定稿口径（MediaTool limit 越界 = HTTP 400 BAD_LIMIT，非 422；
 *       番号归一复用 magnet.py，不另起第四套）。
 *
 * 风格：与 tests/verify_phase0_timing.js 一致——零第三方依赖、只用 node 内置 fs/path/vm + 最小 stub；
 *       只读源码、不联网、不写业务文件；失败打印「期望 X，实际 Y」；汇总 process.exit(failed?1:0)。
 *
 * 双模：
 *   1) 文本级「不得出现」契约（422 / 第二套归一正则）随时运行，基线即生效；
 *   2) Z15 区段级扫描（不碰 DOM / 不写 car_list.status / 不隐藏排序）与 Z14 边界：
 *      Z15 区段尚不存在时判 SKIP（避免 Phase0 收口期误报）；存在后严格扫描。
 *   3) 行为级断言（A1 短路 / A3 失败态归并 / 并发上限 5）依赖 T25 实施后才存在的
 *      api.duplicate 契约，统一由环境变量 JAVMT_T25_READY=1 门控：
 *      未设 gate → SKIP 并打印原因；设了 gate 但契约不满足 → FAIL。
 *
 * 运行：
 *   node tests/verify_phase1_duplicate.js                       # 基线（gate 未武装）
 *   JAVMT_T25_READY=1 node tests/verify_phase1_duplicate.js     # T25 实施后武装门禁
 *   JAV_MULTITAG_SRC=<abs 副本> node tests/verify_phase1_duplicate.js   # 负对照
 * 返回码：0 = 无 FAIL（SKIP 不计失败）；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");
const READY = process.env.JAVMT_T25_READY === "1";

// ---------------------------------------------------------------------------
// 0. 累加器：PASS / FAIL / SKIP 分开统计；FAIL 打印「期望 X，实际 Y」
// ---------------------------------------------------------------------------
let pass = 0;
let finalized = false; // 汇总只执行一次；须在 async IIFE 之前声明，避免 TDZ
const failures = [];
const skips = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return String(v); } }
    return String(v);
}
function section(t) { console.log("\n" + t); }
function check(id, name, cond, detail) {
    if (cond) { pass++; console.log("  [PASS] " + id + " " + name); }
    else { failures.push({ id, name, detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}
function skip(id, name, reason) {
    skips.push({ id, name, reason });
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}

// ---------------------------------------------------------------------------
// 1. 源码文本定位工具（只做区间切片，不改源码）
// ---------------------------------------------------------------------------
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})\]/g;

/** 返回所有区标记 [{id,index}]。 */
function zones() {
    const out = []; let m; ZONE_RE.lastIndex = 0;
    while ((m = ZONE_RE.exec(SRC_TEXT)) !== null) out.push({ id: m[1], index: m.index });
    return out;
}

/** 取某个区的文本区间；不存在返回 null。 */
function zoneRegion(id) {
    const zs = zones();
    const at = zs.findIndex(function (z) { return z.id === id; });
    if (at < 0) return null;
    const start = zs[at].index;
    const end = at + 1 < zs.length ? zs[at + 1].index : SRC_TEXT.length;
    return { text: SRC_TEXT.slice(start, end), start, end, line: SRC_TEXT.slice(0, start).split("\n").length };
}

/** 统计正则命中次数（全局、非破坏）。 */
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m; while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}

// ===========================================================================
// T1（034 §6 / 定稿口径①）：MediaTool limit 越界口径 —— 源码不得出现 422
// ===========================================================================
section("T1 MediaTool limit 口径：不得出现 422（定稿为 HTTP 400 / BAD_LIMIT）");
(function () {
    const n422 = count(SRC_TEXT, /\b422\b/);
    eq("T1-1", "源码内独立 422 token 数 = 0", n422, 0);
    check("T1-2", "源码未把 limit 越界判成 422（出现即违反定稿口径）", n422 === 0,
        "发现 " + n422 + " 处 422；定稿为 HTTP 400 BAD_LIMIT，上限 1..500、默认 50");
})();

// ===========================================================================
// T2（034 §7 A11 / 定稿口径②）：番号归一单入口，不另起第四套正则
// ===========================================================================
section("T2 番号归一单入口：getBoxCarInfo 唯一，源码无第二套 _CODE_RE/_FC2_RE 正则");
(function () {
    const defs = count(SRC_TEXT, /function\s+getBoxCarInfo\s*\(/);
    eq("T2-1", "getBoxCarInfo 定义数 = 1", defs, 1);
    eq("T2-2", "api.car.box 暴露 getBoxCarInfo", count(SRC_TEXT, /car\s*:\s*\{[^}]*box\s*:\s*getBoxCarInfo/), 1);
    const re2 = count(SRC_TEXT, /_CODE_RE|_FC2_RE/);
    eq("T2-3", "源码内 _CODE_RE/_FC2_RE 会话外定义数 = 0（归一复用 magnet.py）", re2, 0);
})();

// ===========================================================================
// T3 / T4（034 §7 A7/A8 + §5）：Z15 区段不碰 DOM、不写 car_list.status、不隐藏排序
//   Z15 未创建 → SKIP（Phase0 收口期不误报）；创建后严格扫描。
// ===========================================================================
section("T3/T4 Z15 区段边界：不碰 DOM / 不写 car_list.status / 不隐藏排序");
(function () {
    const z15 = zoneRegion("Z15");
    if (!z15) {
        skip("T3-A7", "Z15 区段内无 document/$/jQuery 直接调用（源码文本级）", "Z15 区段尚不存在（Phase0 收口期），设 JAVMT_T25_READY=1 后随 T25 实施激活");
        skip("T4-A8", "Z15 区段不写 car_list.status", "Z15 区段尚不存在，待 T25 实施后激活");
        skip("T4-B1", "Z15 区段无 .hide()/.show()/.css('display') 隐藏动作", "Z15 区段尚不存在，待 T25 实施后激活");
        return;
    }
    const t = z15.text;
    const domHits = count(t, /\bdocument\s*\.|\$\s*\(|\bjQuery\s*\(/);
    eq("T3-A7", "Z15 区段内 document/$/jQuery 直接调用数 = 0", domHits, 0);
    const statusHits = count(t, /car_list\s*\.\s*status\s*=/);
    eq("T4-A8", "Z15 区段内 car_list.status 写入数 = 0", statusHits, 0);
    const hideHits = count(t, /\.hide\s*\(|\.show\s*\(|\.css\s*\(\s*['"]display['"]|\.sort\s*\(/);
    eq("T4-B1", "Z15 区段内隐藏/排序动作数 = 0", hideHits, 0);
})();

// ===========================================================================
// T5（034 §5）：与 Z14 边界 —— Z14 未实现判 SKIP；实现后查单向依赖
// ===========================================================================
section("T5 与 Z14 边界：单向依赖（Z14 读 Z15，Z15 不读 Z14）");
(function () {
    const z14 = zoneRegion("Z14");
    if (!z14) {
        skip("T5-1", "Z14 单向依赖校验", "Z14 区段尚未实现（rule-eng Phase1），待其落盘后激活；当前 Z15 无跨区反向引用可见");
        return;
    }
    const z15 = zoneRegion("Z15");
    if (!z15) {
        skip("T5-2", "Z15→Z14 无反向引用", "Z15 区段尚未实现，待 T25 实施后激活");
        return;
    }
    const backRef = count(z15.text, /\b(Z14|applyFilter|sortCarList|applyHide)\b/);
    eq("T5-2", "Z15 区段内对 Z14 的反向引用数 = 0", backRef, 0);
    check("T5-3", "Z14 区标记在 Z13 之前（两区都在启动段前）",
        !!z14 && (function () {
            const zs = zones();
            const z13 = zs.find(function (z) { return z.id === "Z13"; });
            // 074 修正（071 §6 第1条）：zoneRegion() 返回的是 {text,start,end,line}，
            // 没有 .index 字段；原来写 z14.index 恒为 undefined，undefined < n 恒 false，
            // 断言永远红（即便真实区序正确）。改用 z14.start，并与 z13.index 同为字符偏移可比较。
            return !!z13 && z14.start < z13.index;
        })(),
        "Z14 位置 " + z14.start + "，须小于 Z13 位置 " +
            (function () { const z = zones().find(function (x) { return x.id === "Z13"; }); return z ? z.index : "undefined"; })());
})();

// ---------------------------------------------------------------------------
// 2. 最小 vm 装配：加载源码取 api（供行为级断言使用）
// ---------------------------------------------------------------------------
function loadApi() {
    const win = { location: { href: "https://javdb.com/", origin: "https://javdb.com" } };
    win.window = win;
    // 074 修正（071 §6 第2条）：原 sandbox 只有 window/unsafeWindow/URL/document/console，
    // 缺 setTimeout/clearTimeout，导致 050 块 withTimeout 一进 timer 分支就抛
    // "setTimeout is not defined"，A1-EX/C1-EX 测的是「沙箱缺宿主函数」而非被测逻辑。
    // 选择：注入宿主的【真实】 setTimeout/clearTimeout（与浏览器语义一致，不引入假时钟），
    // 外层包一层计数器 timerStats，使「A1/C1 期间没有伪超时触发」成为可打印的实测证据。
    // 对断言的影响：
    //   - A1 注入源 timeoutMs=1，check 走 microtask 立即兑现；Node 事件循环中 microtask
    //     恒先于 timers 阶段 drain，故 withTimeout 走成功分支并 clearTimeout，伪造超时 fired=0。
    //   - C1 注入源 timeoutMs=100，check 内 sleep(4) 用宿主真实计时，4<100 且同为宿主 timer，
    //     成功分支先到并清掉 100ms timer，fired=0。
    //   - A3 的 timeout→pending 由纯函数 reduceStatus 覆盖（喂 {err.kind:'timeout'} 样本），
    //     完全不依赖真实计时，故本选择不影响 A3 结论。
    const timerStats = { scheduled: 0, fired: 0, cleared: 0 };
    const sandbox = {
        window: win, unsafeWindow: win, URL: URL,
        document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
        console: { log: function () {}, error: function () {}, warn: function () {} },
        setTimeout: function (fn, ms) {
            timerStats.scheduled++;
            return setTimeout(function () { timerStats.fired++; fn(); }, ms);
        },
        clearTimeout: function (id) { timerStats.cleared++; return clearTimeout(id); }
    };
    sandbox.globalThis = sandbox;
    try {
        vm.createContext(sandbox);
        vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    } catch (e) { return { api: null, err: e, timers: timerStats }; }
    return { api: win.JAV_MULTITAG || null, err: null, timers: timerStats };
}

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

// ===========================================================================
// 3. 行为级断言（gate: JAVMT_T25_READY=1）
//    A1 短路 / A3 失败态归并 / 并发上限 5
//    可测性契约（供 t13 实现时遵守，见 040 §4）：
//      api.duplicate.checkDuplicate(code, ctx) -> Promise<四态字符串>
//        ctx = { scene:'list'|'detail', sources?:[{id,check,timeoutMs}] }  // sources 注入即替代真实网络
//      api.duplicate.reduceStatus(results) -> 四态字符串（纯函数）
//      api.duplicate.applyDuplicateCheck(items, ctx) -> Promise<void>       // items=[{code}]
// ===========================================================================
(async function behavioral() {
    section("行为级断言（gate JAVMT_T25_READY=" + (READY ? "1 已武装" : "0 未武装") + "）");

    if (!READY) {
        skip("A1", "列表页首个源命中后不再发起后续源请求（stub 计数器）", "依赖 T25 实施后的 api.duplicate 契约；未设 JAVMT_T25_READY=1");
        skip("A3", "四源×失败样本归并恒落四态、仅超时计 pending", "未设 JAVMT_T25_READY=1");
        skip("C1", "并发上限 5（stub 并发计数器）", "未设 JAVMT_T25_READY=1");
        finalize();
        return;
    }

    const loaded = loadApi();
    const dup = loaded.api && loaded.api.duplicate;
    if (!dup || typeof dup.checkDuplicate !== "function") {
        check("GATE-0", "gate 已武装但 api.duplicate.checkDuplicate 存在", false,
            "期望存在 api.duplicate.checkDuplicate，实际 " + (dup ? Object.keys(dup).join(",") : "无 api.duplicate") + (loaded.err ? "；装载异常 " + loaded.err.message : ""));
        finalize();
        return;
    }
    check("GATE-0", "gate 已武装且 api.duplicate.checkDuplicate 存在", true);

    // ---- A1 短路 ----
    try {
        const calls = { local: 0, media: 0, emby: 0, oof: 0 };
        const sources = [
            { id: "local", timeoutMs: 1, check: async function () { calls.local++; return true; } },
            { id: "media", timeoutMs: 1, check: async function () { calls.media++; return false; } },
            { id: "emby", timeoutMs: 1, check: async function () { calls.emby++; return false; } },
            { id: "oof", timeoutMs: 1, check: async function () { calls.oof++; return false; } }
        ];
        const st = await dup.checkDuplicate("ABC-123", { scene: "list", sources: sources });
        eq("A1-1", "首个源命中则归并结果为 hit", st, "hit");
        eq("A1-2", "命中后 MediaTool 未被调用", calls.media, 0);
        eq("A1-3", "命中后 Emby 未被调用", calls.emby, 0);
        eq("A1-4", "命中后 115 未被调用", calls.oof, 0);
        // 074 修正（071 §6 第2条）：明确断言 setTimeout 已从 sandbox 注入并被 withTimeout 走到，
        // 且没有误触发伪超时（fired=0）。防止「沙箱没定时器却因为别的路径侥幸通过」。
        check("A1-5", "withTimeout 至少调度过一次 setTimeout（证明沙箱宿主函数已注入）",
            loaded.timers && loaded.timers.scheduled >= 1,
            "期望 scheduled≥1，实际 " + (loaded.timers ? loaded.timers.scheduled : "undefined"));
        eq("A1-6", "A1 期间无伪超时触发（check microtask 先于 timer 兑现）",
            loaded.timers ? loaded.timers.fired : -1, 0);
    } catch (e) {
        check("A1-EX", "A1 短路断言执行不抛错", false, "抛出 " + e.message);
    }

    // ---- A3 失败态归并（四态封闭 + 仅超时计 pending）----
    try {
        const four = ["hit", "miss", "pending", "failed"];
        const samples = [
            ["全命中", [{ ok: true, hit: true }], "hit"],
            ["全不存在", [{ ok: true, hit: false }, { ok: true, hit: false }], "miss"],
            ["超时样本", [{ ok: false, err: { kind: "timeout" } }], "pending"],
            ["401样本", [{ ok: false, err: { kind: "auth", status: 401 } }], "failed"],
            ["网络不可达", [{ ok: false, err: { kind: "network" } }], "failed"],
            ["格式异常", [{ ok: false, err: { kind: "format" } }], "failed"]
        ];
        const reducer = typeof dup.reduceStatus === "function" ? dup.reduceStatus : null;
        if (!reducer) {
            skip("A3", "四源×失败样本归并恒落四态", "api.duplicate.reduceStatus 未暴露；可测性契约未满足（待 t13 补齐）");
        } else {
            samples.forEach(function (s, i) {
                const r = reducer(s[1]);
                check("A3-" + (i + 1) + "a", s[0] + " 归并结果在四态内", four.indexOf(r) >= 0,
                    "期望四态之一 " + fmt(four) + "，实际 " + fmt(r));
                eq("A3-" + (i + 1) + "b", s[0] + " 归并结果 = " + s[2], r, s[2]);
            });
        }
    } catch (e) {
        check("A3-EX", "A3 归并断言执行不抛错", false, "抛出 " + e.message);
    }

    // ---- C1 并发上限 5 ----
    if (typeof dup.applyDuplicateCheck !== "function") {
        skip("C1", "并发上限 5（stub 并发计数器）", "api.duplicate.applyDuplicateCheck 未暴露；可测性契约未满足（待 t13 补齐）");
    } else {
        try {
            let inFlight = 0, max = 0;
            const src = [{ id: "slow", timeoutMs: 100, check: async function () {
                inFlight++; if (inFlight > max) max = inFlight;
                await sleep(4); inFlight--; return false;
            } }];
            const items = []; for (let i = 0; i < 20; i++) items.push({ code: "C" + i + "-001" });
            await dup.applyDuplicateCheck(items, { scene: "list", sources: src });
            check("C1-1", "20 条并发查重时最大在飞请求数 ≤ 5", max <= 5, "期望 ≤5，实际 " + max);
            check("C1-2", "并发计数器确实被触发（max≥1，否则断言无意义）", max >= 1, "实际 max=" + max);
            // 074 修正（071 §6 第2条）：C1 也验证 withTimeout 的宿主 timer 已注入且未误触发伪超时。
            check("C1-3", "C1 期间 withTimeout 至少调度过一次 setTimeout（沙箱宿主函数已注入）",
                loaded.timers && loaded.timers.scheduled >= 1,
                "期望 scheduled≥1，实际 " + (loaded.timers ? loaded.timers.scheduled : "undefined"));
            eq("C1-4", "C1 期间无伪超时触发（sleep 4ms < 100ms 超时阈值）",
                loaded.timers ? loaded.timers.fired : -1, 0);
        } catch (e) {
            check("C1-EX", "C1 并发断言执行不抛错", false, "抛出 " + e.message);
        }
    }
    finalize();
})().catch(function (e) {
    console.log("\n[FATAL] 断言脚本异常：" + (e && e.stack || e));
    process.exit(1);
});

// ---------------------------------------------------------------------------
// 4. 汇总（finalized 已在顶部声明，避免 async IIFE 提前调用时 TDZ）
function finalize() {
    if (finalized) return; finalized = true;
    console.log("\n== 结果 ==");
    console.log("PASS：" + pass + "  FAIL：" + failures.length + "  SKIP：" + skips.length + "  （gate=" + (READY ? "ARMED" : "OFF") + "）");
    if (failures.length) {
        console.log("\n失败明细（期望 vs 实际）：");
        failures.forEach(function (f, i) {
            console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : ""));
        });
    }
    if (skips.length) {
        console.log("\n跳过明细（待激活）：");
        skips.forEach(function (s, i) { console.log("  " + (i + 1) + ". [" + s.id + "] " + s.reason); });
    }
    process.exit(failures.length ? 1 : 0);
}
