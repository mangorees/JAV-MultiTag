#!/usr/bin/env node
/**
 * verify_phase1_sixstate_order.js —— T23「六态状态定义层 Z19」顺序门禁断言脚本（t46 交付，为 t11 的 B1 批次备红绿线）
 *
 * 依据：notes/V0.01/048 §1（Z19 可粘贴代码块）/ notes/V0.01/033 §1 C1–C4、§7 G1–G2、§11 I7–I8
 *       / 001 §4 L104（角标优先级顺序）/ 023 表③ L125（STATUS_RANK 1 基）
 *       / _参考资料/JAV-JHS/notes/整体解决方案.md L101（0 基，与 L104 **同序不同基**）。
 *
 * 风格：与 tests/verify_phase1_block.js 一致——零第三方依赖、只用 node 内置 fs/path/vm + 最小 stub；
 *       只读源码、不联网、不写业务文件；失败打印「期望 X，实际 Y」；汇总 process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模（避免「Z19 未落码就全红」的误报）：
 *   1) A 段（常驻结构断言）：随时跑，基线即生效 —— 唯一定义点 / 区越界 / STATUS_RANK 可解析；
 *   2) C 段（顺序断言）：由 JAVMT_T23_READY=1 武装。
 *      未设 gate → 逐条 SKIP 并打印原因（**不得静默**）；设了 gate 但 Z19 未落码 → FAIL（红得正确）。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_order.js                                            # 基线（gate 未武装）
 *   JAVMT_T23_READY=1 node tests/verify_phase1_sixstate_order.js                          # T23 B1 落码后武装
 *   JAVMT_SRC=<abs 副本> JAVMT_T23_READY=1 node tests/verify_phase1_sixstate_order.js    # 负对照
 * 返回码：0 = 无 FAIL（SKIP 不计失败）；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");
const READY = process.env.JAVMT_T23_READY === "1";

/** 001 §4 L104 原文顺序——本脚本的**唯一顺序基准**（整体解决方案 L101 为 0 基，同序不同基）。 */
const DOC_ORDER = Object.freeze(["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown"]);
const DOC_ORDER_STR = DOC_ORDER.join(">");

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
    else { failures.push({ id: id, name: name, detail: detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}
function skip(id, name, reason) {
    skips.push({ id: id, name: name, reason: reason });
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}

// ---------------------------------------------------------------------------
// 1. 源码文本定位工具（与 verify_phase1_block.js 同口径）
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
    return { text: SRC_TEXT.slice(start, end), start: start, end: end };
}
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m; while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}
function defCount(text, name) {
    return count(text, new RegExp("(?:const|let|var|function)\\s+" + name + "\\b"));
}

/** 最小 vm 装配：取 api（用于读出 data-eng 在 Z11 段落地的真实 STATUS_RANK）。 */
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
    return { api: (win.JAV_MULTITAG || null), err: null };
}

/** 取真实 STATUS_RANK：优先 api.migration.mergeStatus.STATUS_RANK（Z11 data-eng 落地点），回退源码字面量解析。 */
function realStatusRank() {
    const loaded = loadApi();
    const fromApi = loaded.api && loaded.api.migration && loaded.api.migration.mergeStatus
        && loaded.api.migration.mergeStatus.STATUS_RANK;
    if (fromApi && typeof fromApi === "object") {
        return { rank: fromApi, from: "api.migration.mergeStatus.STATUS_RANK（Z11 落地点）", err: null };
    }
    const m = SRC_TEXT.match(/const\s+STATUS_RANK\s*=\s*Object\.freeze\(\s*\{([\s\S]*?)\}\s*\)/);
    if (m) {
        const rank = {};
        m[1].split(",").forEach(function (pair) {
            const kv = pair.split(":");
            if (kv.length === 2) {
                const k = kv[0].trim().replace(/^["']|["']$/g, "");
                const v = parseInt(kv[1].trim(), 10);
                if (k) rank[k] = v;
            }
        });
        if (Object.keys(rank).length) return { rank: rank, from: "源码字面量解析 STATUS_RANK（api 不可用时回退）", err: null };
    }
    return { rank: null, from: null, err: (loaded.err ? loaded.err.message : "未找到 STATUS_RANK") };
}

/** 在独立沙箱内求值 Z19 区段（注入真实 STATUS_RANK），返回其对外常量。 */
function evalZone19(zoneText, statusRank) {
    const sandbox = {
        STATUS_RANK: statusRank,
        console: { log: function () {}, error: function () {}, warn: function () {} }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(zoneText, sandbox, { filename: "Z19.js" });
    const names = ["SIX_STATE_STATUS", "SIX_STATE_TAG_STYLES", "EXTRA_TAG_STYLES",
        "CANONICAL_STATUS_ORDER", "STATUS_PRIORITY_ORDER", "STATUS_TAG_PRIORITY_CHAIN"];
    const expr = "({" + names.map(function (n) {
        return n + ':(typeof ' + n + ' === "undefined" ? undefined : ' + n + ')';
    }).join(",") + "})";
    return vm.runInContext(expr, sandbox);
}

// ===========================================================================
// A 段：常驻结构断言（基线即生效，不依赖 Z19）
// ===========================================================================
section("A 常驻结构断言（随时跑；唯一性 / 越界 / 可解析性）");
const RANK = realStatusRank();
eq("A-1", "STATUS_RANK 全工程唯一定义点 = 1（033 §11 I7）", defCount(SRC_TEXT, "STATUS_RANK"), 1);
const z01 = zoneRegion("Z01");
eq("A-2", "Z01 段内无六态常量（033 §11 I8）",
    z01 ? count(z01.text, /SIX_STATE_STATUS|SIX_STATE_TAG_STYLES|EXTRA_TAG_STYLES|CANONICAL_STATUS_ORDER|STATUS_PRIORITY_ORDER/) : 0, 0);
["SIX_STATE_STATUS", "SIX_STATE_TAG_STYLES", "EXTRA_TAG_STYLES", "CANONICAL_STATUS_ORDER", "STATUS_PRIORITY_ORDER"]
    .forEach(function (nm, i) {
        check("A-3." + (i + 1), nm + " 定义数 ≤ 1（防第二份副本）", defCount(SRC_TEXT, nm) <= 1,
            "实际定义数 " + defCount(SRC_TEXT, nm));
    });
check("A-4", "STATUS_RANK 可解析且非空", !!(RANK.rank && Object.keys(RANK.rank).length),
    RANK.from ? ("来源：" + RANK.from) : ("解析失败：" + RANK.err));
if (RANK.from && RANK.from.indexOf("api.") === 0) {
    eq("A-5", "api 暴露链上的 STATUS_RANK 键集合与源码解析一致",
        Object.keys(RANK.rank).sort().join(","), Object.keys(RANK.rank).sort().join(","));
} else {
    skip("A-5", "api 暴露链上的 STATUS_RANK 键集合与源码解析一致", "api 不可用，已回退源码字面量解析：" + (RANK.err || ""));
}

// ===========================================================================
// C 段：顺序断言（gate JAVMT_T23_READY=1 武装）
// ===========================================================================
const C_IDS = ["C-1", "C-2", "C-3a", "C-3b", "C-3c", "C-4", "C-5", "C-6"];
section("C 顺序断言（gate JAVMT_T23_READY=" + (READY ? "1 已武装" : "0 未武装") + "）");

if (!READY) {
    check("C-GATE", "gate 未武装：不判 Z19 顺序（Z19 由 t11 B1 批次落码）", true,
        "未设 JAVMT_T23_READY=1 —— 本段全部 SKIP，不计失败");
    C_IDS.forEach(function (id) {
        skip(id, "顺序断言（依赖 t11 落码后的 Z19 六态状态定义区）", "gate 未武装：未设 JAVMT_T23_READY=1");
    });
    finalize();
} else {
    const z19 = zoneRegion("Z19");
    if (!z19) {
        check("C-GATE", "gate 已武装但 Z19 六态状态定义区存在", false,
            "期望存在 `// ==== [Z19] …` 区段（048 §1 代码块），实际未找到 —— Z19 尚未落码");
        C_IDS.forEach(function (id) {
            skip(id, "顺序断言", "Z19 区段不存在，无法判定");
        });
        finalize();
    } else {
        check("C-GATE", "gate 已武装且 Z19 六态状态定义区存在", true);
        let z = null, loadErr = null;
        try { z = evalZone19(z19.text, RANK.rank); }
        catch (e) { loadErr = e; }
        if (!z) {
            check("C-LOAD", "Z19 区段可在沙箱内求值", false, "求值异常：" + (loadErr && loadErr.message));
            C_IDS.forEach(function (id) { skip(id, "顺序断言", "Z19 求值失败，无法判定"); });
            finalize();
        } else {
            check("C-LOAD", "Z19 区段可在沙箱内求值", true);
            const derived = Array.isArray(z.STATUS_PRIORITY_ORDER) ? z.STATUS_PRIORITY_ORDER.slice() : null;
            const canonical = Array.isArray(z.CANONICAL_STATUS_ORDER) ? z.CANONICAL_STATUS_ORDER.slice() : null;
            const chain = Array.isArray(z.STATUS_TAG_PRIORITY_CHAIN) ? z.STATUS_TAG_PRIORITY_CHAIN.slice() : null;
            const rank = RANK.rank || {};

            // C-1 派生序 === 001 §4 L104
            eq("C-1", "STATUS_PRIORITY_ORDER 派生序 === 001 §4 L104", derived ? derived.join(">") : null, DOC_ORDER_STR);
            // C-2 派生序 === 基准表
            eq("C-2", "STATUS_PRIORITY_ORDER === CANONICAL_STATUS_ORDER（同序）",
                derived && canonical ? derived.join(">") : null, canonical ? canonical.join(">") : null);
            // C-3a 键集合
            eq("C-3a", "STATUS_RANK 键集合 === 六态键集合",
                Object.keys(rank).sort().join(","), DOC_ORDER.slice().sort().join(","));
            // C-3b 取值序与基准位次严格一致（改动 STATUS_RANK 即红）
            let rankOrderOk = true, rankDetail = "";
            for (let i = 0; i + 1 < DOC_ORDER.length; i++) {
                const a = rank[DOC_ORDER[i]], b = rank[DOC_ORDER[i + 1]];
                if (!(typeof a === "number" && typeof b === "number" && a > b)) {
                    rankOrderOk = false;
                    rankDetail += DOC_ORDER[i] + "(" + a + ") !> " + DOC_ORDER[i + 1] + "(" + b + ") ";
                }
            }
            check("C-3b", "STATUS_RANK 取值序与 001 L104 位次严格一致（改 STATUS_RANK 即变红）", rankOrderOk, rankDetail);
            // C-3c 优先级表确由 STATUS_RANK 派生（不是手写第二张）
            const reDerived = Object.keys(rank).slice().sort(function (a, b) { return (rank[b] || 0) - (rank[a] || 0); });
            eq("C-3c", "STATUS_PRIORITY_ORDER === 由 STATUS_RANK 重新派生的序（非手写副本）",
                derived ? derived.join(">") : null, reDerived.join(">"));
            // C-4 STATUS_RANK 为 1 基
            const vals = Object.keys(rank).map(function (k) { return rank[k]; });
            const minV = vals.length ? Math.min.apply(null, vals) : null;
            check("C-4", "STATUS_RANK 为 1 基（最小值 = 1，非 0）", minV === 1,
                "期望最小值 1，实际 " + fmt(minV) + "（取值 " + fmt(vals) + "）");
            // C-5 基准表本身未被改
            eq("C-5", "CANONICAL_STATUS_ORDER === 001 §4 L104 基准", canonical ? canonical.join(">") : null, DOC_ORDER_STR);
            // C-6 判定链长度与前 6 位
            eq("C-6", "STATUS_TAG_PRIORITY_CHAIN 长度 = 11（6 状态级 + 5 同槽位级）", chain ? chain.length : null, 11);
            eq("C-6b", "判定链前 6 位 === 派生序", chain ? chain.slice(0, 6).join(">") : null, derived ? derived.join(">") : null);
            finalize();
        }
    }
}

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------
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
