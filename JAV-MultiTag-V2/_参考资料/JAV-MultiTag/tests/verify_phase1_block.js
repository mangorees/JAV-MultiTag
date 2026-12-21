#!/usr/bin/env node
/**
 * verify_phase1_block.js —— T22「屏蔽规则 Z14 区」门禁断言脚本（t40 备工具，为 t10 解锁时用）
 *
 * 依据：notes/V0.01/035 设计表 §1（Z09 三函数）/ §3（与 magnet.py 归一一致性）/
 *       §4（Z14 屏蔽规则设计）/ §5（与 Z15 边界）/ §6（17 条断言清单）。
 *
 * 风格：与 tests/verify_phase0_timing.js、verify_phase1_duplicate.js 一致——
 *       零第三方依赖、只用 node 内置 fs/path/vm + 最小 stub；只读源码、不联网、不写业务文件；
 *       失败打印「期望 X，实际 Y」；汇总 process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模（与 duplicate.js 同口径，避免 Phase0 收口期全红误报）：
 *   1) 文本级契约（Z09 单入口唯一、全局无第二套 _CODE_RE/_FC2_RE、冻结 api.car 三键）随时跑，基线即生效；
 *   2) Z14 区段扫描（只产布尔+原因不碰 DOM / 不写 car_list.status / 不自建归一正则 /
 *      不引用 Z15 导出）：Z14 区段尚不存在 → SKIP；存在后严格扫描；
 *   3) 行为级断言（B3 优先级 6 对、B5 与 magnet.py 同 key 7 样本）依赖 t10 实施后才存在的
 *      api.block.matchesBlockRule / api.carCode.key 契约，统一由 JAVMT_T22_READY=1 门控：
 *      未设 gate → SKIP 并打印原因；设了 gate 但契约不满足 → FAIL。
 *
 * 【供 t10 遵守的可测性契约 —— 门禁靠它判红绿，实现时须原样暴露】
 *   api.block.matchesBlockRule(carNum, ctx) -> {blocked:boolean, reason:{type:string, rule:string}}
 *     ctx = {record:{carNum,title,actor}, single:[...], rules:[{prefix}...], keywords:[...], actors:[...], key?:(s)=>string}
 *     type 取值域固定 single | rule | keyword | actor（优先级：single > rule > keyword > actor）
 *     ctx.key 为可选注入的归一函数；缺省用内部 carCode.key。命中仅返回描述，不改 DOM、不写 status。
 *   api.carCode.key(raw) -> string（trim/全角转半角/大写/分隔符/FC2 族/剥数字前缀/剥 _YYYY-MM-DD）
 *   api.carCode.variants(raw) -> string[]（补全 → 去前缀 → 原始）
 *
 * 运行：
 *   node tests/verify_phase1_block.js                                   # 基线（gate 未武装）
 *   JAVMT_T22_READY=1 node tests/verify_phase1_block.js                 # T22 实施后武装门禁
 *   JAV_MULTITAG_SRC=<abs 副本> node tests/verify_phase1_block.js       # 负对照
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
const READY = process.env.JAVMT_T22_READY === "1";

// ---------------------------------------------------------------------------
// 0. 累加器
// ---------------------------------------------------------------------------
let pass = 0;
let finalized = false;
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
// 1. 源码文本定位工具
// ---------------------------------------------------------------------------
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})\]/g;
function zones() {
    const out = []; let m; ZONE_RE.lastIndex = 0;
    while ((m = ZONE_RE.exec(SRC_TEXT)) !== null) out.push({ id: m[1], index: m.index });
    return out;
}
function zoneRegion(id) {
    const zs = zones();
    const at = zs.findIndex(function (z) { return z.id === id; });
    if (at < 0) return null;
    const start = zs[at].index;
    const end = at + 1 < zs.length ? zs[at + 1].index : SRC_TEXT.length;
    return { text: SRC_TEXT.slice(start, end), start, end };
}
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m; while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}

/** 最小 vm 装配：取 api（仅供 gate 武装后的行为级断言使用）。 */
function loadApi() {
    const win = { location: { href: "https://javdb.com/", origin: "https://javdb.com" } };
    win.window = win;
    const sandbox = {
        window: win, unsafeWindow: win, URL: URL,
        document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
        console: { log: function () {}, error: function () {}, warn: function () {} }
    };
    sandbox.globalThis = sandbox;
    try {
        vm.createContext(sandbox);
        vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    } catch (e) { return { api: null, err: e }; }
    return { api: win.JAV_MULTITAG || null, err: null };
}

// ===========================================================================
// B1（035 §1 / §6#9）：Z09 单入口未破，且无第二套番号归一逻辑
// ===========================================================================
section("B1 Z09 单入口未破：getBoxCarInfo 唯一 + 全局无第二套 _CODE_RE/_FC2_RE");
(function () {
    const defs = count(SRC_TEXT, /\bfunction\s+getBoxCarInfo\s*\(/);
    eq("B1-1", "getBoxCarInfo 定义数 = 1", defs, 1);
    eq("B1-2", "api.car.box 暴露 getBoxCarInfo", count(SRC_TEXT, /car\s*:\s*\{[^}]*box\s*:\s*getBoxCarInfo/), 1);
    eq("B1-3", "全局 _CODE_RE/_FC2_RE 定义数 = 0（归一复用 magnet.py，不另起第四套）",
        count(SRC_TEXT, /_CODE_RE|_FC2_RE/), 0);

    const z14 = zoneRegion("Z14");
    if (!z14) {
        skip("B1-4", "Z14 区段内无自建番号归一正则", "Z14 区段尚未实现（rule-eng Phase1），待 t10 落盘后激活");
    } else {
        eq("B1-4a", "Z14 区段内 _CODE_RE/_FC2_RE 数 = 0", count(z14.text, /_CODE_RE|_FC2_RE/), 0);
        eq("B1-4b", "Z14 区段内自建番号分割/正则数 = 0",
            count(z14.text, /new\s+RegExp\s*\([^)]*\[A-Z\]|\.split\s*\(\s*["'][-_\s]/), 0);
    }
})();

// ===========================================================================
// B2（035 §4 / §6#11、#13）：Z14 只产布尔+原因，不改 DOM、不写 car_list.status
// ===========================================================================
section("B2 Z14 只产布尔+原因：源码文本级扫描不碰 DOM / 不写 car_list.status");
(function () {
    const z14 = zoneRegion("Z14");
    if (!z14) {
        skip("B2-1", "Z14 区段内无 document/$/jQuery 直接调用", "Z14 区段尚未实现，待 t10 落盘后激活");
        skip("B2-2", "Z14 区段不写 car_list.status", "Z14 区段尚未实现，待 t10 落盘后激活");
        skip("B2-3", "Z14 区段无 .hide()/.show()/.css('display')/.addClass() 动作", "Z14 区段尚未实现，待 t10 落盘后激活");
        return;
    }
    const t = z14.text;
    eq("B2-1", "Z14 区段内 document/$/jQuery 直接调用数 = 0", count(t, /\bdocument\s*\.|\$\s*\(|\bjQuery\s*\(/), 0);
    eq("B2-2", "Z14 区段内 car_list.status 写入数 = 0", count(t, /car_list\s*\.\s*status\s*=/), 0);
    eq("B2-3", "Z14 区段内隐藏/样式类动作数 = 0",
        count(t, /\.hide\s*\(|\.show\s*\(|\.css\s*\(\s*['"]display['"]|\.addClass\s*\(/), 0);
})();

// ===========================================================================
// B4（035 §5 / §6#14–#16）：与 Z15 边界单向（文本级，Z15 未实现时预防性检查 + SKIP）
// ===========================================================================
section("B4 与 Z15 边界单向：Z14 不引用 Z15 导出");
(function () {
    const z14 = zoneRegion("Z14");
    if (!z14) {
        skip("B4-1", "Z14→Z15 单向依赖文本校验", "Z14 区段尚未实现，待 t10 落盘后激活");
        return;
    }
    const z15 = zoneRegion("Z15");
    if (z15) {
        eq("B4-1", "Z14 区段内对 Z15 导出的引用数 = 0",
            count(z14.text, /api\s*\.\s*duplicate|checkDuplicate|getDuplicateStatus|duplicateStatusMap/), 0);
    } else {
        eq("B4-2", "Z15 未实现时 Z14 区段 duplicate 字样数 = 0", count(z14.text, /duplicate/i), 0);
        skip("B4-3", "Z14↔Z15 双向边界完整校验", "Z15 区段未实现，待 T25 实施后激活（当前仅做 Z14→Z15 预防性文本检查）");
    }
})();

// ===========================================================================
// S1（035 §1 / §6#10）：冻结契约 api.car 三键不被 t10 破坏（文本级）
// ===========================================================================
section("S1 冻结契约：api.car 仍暴露 box/detail/formatWestern 三键");
(function () {
    eq("S1-1", "api.car 三键数 = 3", count(SRC_TEXT, /car\s*:\s*\{\s*box\s*:[^}]*detail\s*:[^}]*formatWestern\s*:[^}]*\}/), 1);
    eq("S1-2", "getDetailCarNum 定义数 = 1", count(SRC_TEXT, /\bfunction\s+getDetailCarNum\s*\(/), 1);
    eq("S1-3", "formatWesternCarNum 定义数 = 1", count(SRC_TEXT, /\bfunction\s+formatWesternCarNum\s*\(/), 1);
})();

// ===========================================================================
// 行为级（gate JAVMT_T22_READY=1）：B3 优先级 6 对 + B5 同 key 7 样本
// ===========================================================================
(async function behavioral() {
    section("行为级断言（gate JAVMT_T22_READY=" + (READY ? "1 已武装" : "0 未武装") + "）");

    if (!READY) {
        for (let i = 1; i <= 6; i++) skip("B3-" + i, "优先级第 " + i + " 对比较", "依赖 t10 实施后的 api.block.matchesBlockRule 契约；未设 JAVMT_T22_READY=1");
        skip("B3-7", "四类同时命中返回单番号", "同上，gate 未武装");
        for (let i = 1; i <= 7; i++) skip("B5-" + i, "归一一致性样本组 " + i, "依赖 t10 实施后的 api.carCode.key 契约；未设 JAVMT_T22_READY=1");
        finalize();
        return;
    }

    const loaded = loadApi();
    const api = loaded.api;
    const block = api && api.block;
    const cc = api && api.carCode;

    // ---- B3 优先级：6 对逐对比较 + 四类全命中 ----
    if (!block || typeof block.matchesBlockRule !== "function") {
        check("B3-GATE", "gate 已武装但 api.block.matchesBlockRule 存在", false,
            "期望存在 api.block.matchesBlockRule，实际 " + (block ? Object.keys(block).join(",") : "无 api.block") + (loaded.err ? "；装载异常 " + loaded.err.message : ""));
    } else {
        check("B3-GATE", "gate 已武装且 api.block.matchesBlockRule 存在", true);
        const key = function (s) { return String(s).toUpperCase().replace(/[-\s]/g, ""); }; // 测试夹具，非归一实现
        const record = { carNum: "SSIS-001", title: "SSIS 关键词 演员X", actor: "演员X" };
        const all = { record: record, single: [key("SSIS-001")], rules: [{ prefix: "SSIS" }], keywords: ["SSIS"], actors: ["演员X"], key: key };
        const pick = function (which) {
            const ctx = { record: record, single: [], rules: [], keywords: [], actors: [], key: key };
            which.forEach(function (w) { if (w === "single") ctx.single = all.single; else if (w === "rule") ctx.rules = all.rules; else if (w === "keyword") ctx.keywords = all.keywords; else if (w === "actor") ctx.actors = all.actors; });
            let r;
            try { r = block.matchesBlockRule("SSIS-001", ctx); } catch (e) { return "THREW:" + e.message; }
            if (!r || typeof r !== "object") return "<非对象:" + fmt(r) + ">";
            return r.reason && r.reason.type;
        };
        const pairs = [
            ["B3-1", ["single", "rule"], "single"], ["B3-2", ["single", "keyword"], "single"],
            ["B3-3", ["single", "actor"], "single"], ["B3-4", ["rule", "keyword"], "rule"],
            ["B3-5", ["rule", "actor"], "rule"], ["B3-6", ["keyword", "actor"], "keyword"]
        ];
        pairs.forEach(function (p) { eq(p[0], p[1].join(" vs ") + " 取 " + p[2], pick(p[1]), p[2]); });
        eq("B3-7", "四类同时命中返回 single", pick(["single", "rule", "keyword", "actor"]), "single");
    }

    // ---- B5 与 magnet.py 同 key 7 样本（只调源码导出，不自己实现归一）----
    if (!cc || typeof cc.key !== "function") {
        check("B5-GATE", "gate 已武装但 api.carCode.key 存在", false,
            "期望存在 api.carCode.key，实际 " + (cc ? Object.keys(cc).join(",") : "无 api.carCode") + (loaded.err ? "；装载异常 " + loaded.err.message : ""));
    } else {
        check("B5-GATE", "gate 已武装且 api.carCode.key 存在", true);
        const K = function (s) { try { return cc.key(s); } catch (e) { return "THREW:" + e.message; } };
        const groups = [
            ["B5-1", "连字符/大小写", "SSIS-001", "ssis001"],
            ["B5-2", "大小写", "SSIS-001", "SSIS001"],
            ["B5-3", "分隔符/大小写", "SSIS-001", "ssis-001"],
            ["B5-4", "FC2 族 PPV", "FC2-PPV-1234567", "fc2-1234567"],
            ["B5-5", "FC2 族空格", "FC2-PPV-1234567", "FC2 1234567"],
            ["B5-6", "剥数字前缀", "123ABC-456", "ABC-456"],
            ["B5-7", "全角转半角", "ＡＢＣ-１２３", "ABC-123"]
        ];
        groups.forEach(function (g) {
            const a = K(g[2]); const b = K(g[3]);
            check(g[0], g[1] + "：" + g[2] + " 与 " + g[3] + " 同 key", a === b,
                "期望两者同 key，实际 key(" + g[2] + ")=" + fmt(a) + "，key(" + g[3] + ")=" + fmt(b));
        });
    }
    finalize();
})().catch(function (e) {
    console.log("\n[FATAL] 断言脚本异常：" + (e && e.stack || e));
    process.exit(1);
});

// ---------------------------------------------------------------------------
// 汇总（finalized 已在顶部声明，避免 async IIFE 提前调用时 TDZ）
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
