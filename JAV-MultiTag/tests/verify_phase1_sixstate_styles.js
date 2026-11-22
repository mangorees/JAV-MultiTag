#!/usr/bin/env node
/**
 * verify_phase1_sixstate_styles.js —— T23「六态角标样式层 Z19」样式门禁断言脚本（t46 交付，为 t11 的 B1 批次备红绿线）
 *
 * 依据：notes/V0.01/048 §1（Z19 可粘贴代码块）/ §2（逐字符核对表 11 行 + 图标码点）
 *       / notes/V0.01/033 §1 C3–C4、§7 G3、§11 I5（W2 裁定：`buildStatusTagHtml` 唯一定义）
 *       / 025 §1.2 表①（六态权威色值）/ _参考资料/JAV-JHS/src/JAV-JHS.user.js L5992-6049（基线 TAG_STYLES）。
 *
 * 风格：与 tests/verify_phase1_block.js、verify_phase1_sixstate_order.js 一致——零第三方依赖、
 *       只用 node 内置 fs/path/vm + 最小 stub；只读源码、不联网、不写业务文件；
 *       失败打印「期望 X，实际 Y」；汇总 process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模：
 *   1) S 段（常驻文本断言）：随时跑，基线即生效 —— 「新增，无先例」注释存在性 / buildStatusTagHtml 定义唯一；
 *   2) V 段（样式值断言）：由 JAVMT_T23_READY=1 武装。
 *      未设 gate → 逐条 SKIP 并打印原因（**不得静默**）；设了 gate 但 Z19 未落码 → FAIL（红得正确）。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_styles.js                                            # 基线（gate 未武装）
 *   JAVMT_T23_READY=1 node tests/verify_phase1_sixstate_styles.js                          # T23 B1 落码后武装
 *   JAVMT_SRC=<abs 副本> JAVMT_T23_READY=1 node tests/verify_phase1_sixstate_styles.js    # 负对照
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

/**
 * 权威样式表（025 表① + 048 §2；**逐字符**，含 U+FE0F 变体选择符）。
 * 颜色与文案一律以此为准；captain 裁定 W1：任务书括注与本表冲突时以 025 表① 为准。
 */
const SIX_STATES = Object.freeze([
    { key: "filter", text: "🚫 已屏蔽", color: "#de3333", src: "基线 L5993-5999 原样" },
    { key: "noRes", text: "🔎 暂无资源", color: "#7f7f7f", src: "025 表① 第 2 行 + 裁定 C3（新增，无先例）" },
    { key: "hasDown", text: "📥️ 已下载", color: "#7bc73b", src: "基线 L6007-6013 原样" },
    { key: "hasWatch", text: "🔍 已观看", color: "#d7a80c", src: "基线 L6014-6020 原样" },
    { key: "favorite", text: "⭐ 已收藏", color: "#25b1dc", src: "基线 L6000-6006 原样" },
    { key: "waitDown", text: "⏳ 待下载", color: "#e8ab39", src: "025 表① 第 6 行 + 裁定 C3（新增，无先例）" }
]);
const RULE_TAG = Object.freeze({ key: "rule", text: "⛔ 规则屏蔽", color: "#8e44ad", src: "001 §4 问题4 + 裁定 C4（新增，无先例）" });

/** 10 个图标串（含 📥️ / ♂️ / ♀️ 的 U+FE0F），用于逐位一致性比对（比 UTF-16 码元，故含代理对两半）。 */
const ICONS = Object.freeze([
    { name: "🚫", cps: [0xD83D, 0xDEAB] },
    { name: "🔎", cps: [0xD83D, 0xDD0E] },
    { name: "📥️", cps: [0xD83D, 0xDCE5, 0xFE0F] },
    { name: "🔍", cps: [0xD83D, 0xDD0D] },
    { name: "⭐", cps: [0x2B50] },
    { name: "⏳", cps: [0x23F3] },
    { name: "⛔", cps: [0x26D4] },
    { name: "❌", cps: [0x274C] },
    { name: "♂️", cps: [0x2642, 0xFE0F] },
    { name: "♀️", cps: [0x2640, 0xFE0F] }
]);

/** 三处「新增，无先例」注释必须存在的锚点（两新态 + 规则角标）。 */
const NO_PRECEDENT = Object.freeze([
    { id: "NP-1", vid: "V-4a", label: "noRes 暂无资源", near: "noRes" },
    { id: "NP-2", vid: "V-4b", label: "waitDown 待下载", near: "waitDown" },
    { id: "NP-3", vid: "V-4c", label: "rule 规则屏蔽", near: "rule" }
]);

/** 基线既有 countKey（不得被新状态占用）。 */
const BASELINE_COUNT_KEYS = Object.freeze([
    "currentPageFilterCount", "currentPageFavoriteCount", "currentPageHasDownCount",
    "currentPageHasWatchCount", "currentPageKeywordFilterCount", "currentPageActorFilterCount",
    "currentPageWaitCheckCount"
]);

/**
 * 在锚点键之后的一段窗口内查「新增，无先例」注释（048 代码块中注释写在键的下一行）。
 * @param {string} text Z19 段文本
 * @param {string} key 锚点键名
 */
function hasNoPrecedentNote(text, key) {
    const at = text.indexOf(key);
    if (at < 0) return false;
    const window = text.slice(at, at + 400);
    return /新增[，,]\s*无先例/.test(window);
}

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
    return { text: SRC_TEXT.slice(start, end), start: start, end: end };
}
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m; while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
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
    const names = ["SIX_STATE_TAG_STYLES", "EXTRA_TAG_STYLES"];
    const expr = "({" + names.map(function (n) {
        return n + ':(typeof ' + n + ' === "undefined" ? undefined : ' + n + ')';
    }).join(",") + "})";
    return vm.runInContext(expr, sandbox);
}

/** 读取 STATUS_RANK（源码字面量解析即可，本脚本不依赖 api）。 */
function realStatusRank() {
    const m = SRC_TEXT.match(/const\s+STATUS_RANK\s*=\s*Object\.freeze\(\s*\{([\s\S]*?)\}\s*\)/);
    if (!m) return null;
    const rank = {};
    m[1].split(",").forEach(function (pair) {
        const kv = pair.split(":");
        if (kv.length === 2) {
            const k = kv[0].trim().replace(/^["']|["']$/g, "");
            const v = parseInt(kv[1].trim(), 10);
            if (k) rank[k] = v;
        }
    });
    return Object.keys(rank).length ? rank : null;
}

/** 码点序列 → 可读串（用于失败明细）。 */
function cpsToStr(cps) {
    return cps.map(function (c) { return "U+" + ("000" + c.toString(16).toUpperCase()).slice(-4); }).join(" ");
}

// ===========================================================================
// S 段：常驻文本断言（基线即生效）
// ===========================================================================
section("S 常驻文本断言（随时跑；唯一定义 / 「新增，无先例」注释）");
const Z19 = zoneRegion("Z19");
const BUILD_DEFS = count(SRC_TEXT, /function\s+buildStatusTagHtml\s*\(/);
const BUILD_IN_Z19 = Z19 ? count(Z19.text, /function\s+buildStatusTagHtml\s*\(/) : 0;
const STYLES_DEFS = count(SRC_TEXT, /const\s+SIX_STATE_TAG_STYLES\b/);
const STYLES_IN_Z19 = Z19 ? count(Z19.text, /const\s+SIX_STATE_TAG_STYLES\b/) : 0;
const EXTRA_DEFS = count(SRC_TEXT, /const\s+EXTRA_TAG_STYLES\b/);
const EXTRA_IN_Z19 = Z19 ? count(Z19.text, /const\s+EXTRA_TAG_STYLES\b/) : 0;

// 「唯一定义」= 定义只允许出现在 Z19 一处：Z19 未落码时全文应为 0（不误报）；
// Z19 已落码时全文必须恰好 1 且就在 Z19 内（第二份即 FAIL）。
eq("S-1", "buildStatusTagHtml 定义只允许在 Z19 一处（033 §11 I5 / captain 裁定 W2）",
    Z19 ? (BUILD_DEFS === 1 && BUILD_IN_Z19 === 1 ? 1 : 0) : (BUILD_DEFS === 0 ? 0 : -1),
    Z19 ? 1 : 0);
check("S-1b", "buildStatusTagHtml 不在 Z10 段内另存一份（Z19 之外不得有定义）",
    Z10HasBuild(), true, "Z10 段内定义数：" + Z10BuildCount());
eq("S-2", "SIX_STATE_TAG_STYLES 定义只允许在 Z19 一处",
    Z19 ? (STYLES_DEFS === 1 && STYLES_IN_Z19 === 1 ? 1 : 0) : (STYLES_DEFS === 0 ? 0 : -1),
    Z19 ? 1 : 0);
eq("S-3", "EXTRA_TAG_STYLES 定义只允许在 Z19 一处",
    Z19 ? (EXTRA_DEFS === 1 && EXTRA_IN_Z19 === 1 ? 1 : 0) : (EXTRA_DEFS === 0 ? 0 : -1),
    Z19 ? 1 : 0);

// 三处「新增，无先例」注释：在 Z19 段内（若 Z19 存在）查；Z19 未落码时按常驻段给出明确 SKIP 理由。
if (!Z19) {
    NO_PRECEDENT.forEach(function (n) {
        skip(n.id, n.label + " 的「新增，无先例」注释存在", "Z19 区段尚未落码（t11 B1 批次），注释随 Z19 一起落地后校验");
    });
    skip("S-4", "六态样式表齐全性（源码文本级）", "Z19 区段尚未落码，随 V 段在 gate 武装后判定");
} else {
    NO_PRECEDENT.forEach(function (n) {
        check(n.id, n.label + " 的「新增，无先例」注释存在", hasNoPrecedentNote(Z19.text, n.near),
            "Z19 段内未找到「" + n.near + "」附近 400 字符窗口内含「新增，无先例」的注释");
    });
    eq("S-4", "六态样式表齐全性（源码文本级：六态键名均出现）",
        SIX_STATES.every(function (s) { return Z19.text.indexOf(s.key + ":") >= 0; }), true);
}

// ===========================================================================
// V 段：样式值断言（gate JAVMT_T23_READY=1 武装）
// ===========================================================================
const V_IDS = SIX_STATES.map(function (s, i) { return "V-1." + (i + 1); })
    .concat(["V-2", "V-3", "V-4a", "V-4b", "V-5", "V-6", "V-7", "V-8", "V-9"]);
section("V 样式值断言（gate JAVMT_T23_READY=" + (READY ? "1 已武装" : "0 未武装") + "）");

if (!READY) {
    check("V-GATE", "gate 未武装：不判 Z19 样式值（Z19 由 t11 B1 批次落码）", true,
        "未设 JAVMT_T23_READY=1 —— 本段全部 SKIP，不计失败");
    V_IDS.forEach(function (id) { skip(id, "样式值断言（依赖 t11 落码后的 Z19 六态状态定义区）", "gate 未武装：未设 JAVMT_T23_READY=1"); });
    finalize();
} else if (!Z19) {
    check("V-GATE", "gate 已武装但 Z19 六态状态定义区存在", false,
        "期望存在 `// ==== [Z19] …` 区段（048 §1 代码块），实际未找到 —— Z19 尚未落码");
    V_IDS.forEach(function (id) { skip(id, "样式值断言", "Z19 区段不存在，无法判定"); });
    finalize();
} else {
    check("V-GATE", "gate 已武装且 Z19 六态状态定义区存在", true);
    const rank = realStatusRank();
    let z = null, loadErr = null;
    try { z = evalZone19(Z19.text, rank || {}); }
    catch (e) { loadErr = e; }
    if (!z) {
        check("V-LOAD", "Z19 区段可在沙箱内求值", false, "求值异常：" + (loadErr && loadErr.message));
        V_IDS.forEach(function (id) { skip(id, "样式值断言", "Z19 求值失败，无法判定"); });
        finalize();
    } else {
        check("V-LOAD", "Z19 区段可在沙箱内求值", true);
        const styles = z.SIX_STATE_TAG_STYLES || {};
        const extra = z.EXTRA_TAG_STYLES || {};

        // V-1.x 六态样式条目齐全 + 色值/文案逐字符
        SIX_STATES.forEach(function (s, i) {
            const id = "V-1." + (i + 1);
            const st = styles[s.key];
            if (!st) { check(id, s.key + " 样式条目存在", false, "SIX_STATE_TAG_STYLES." + s.key + " 缺失"); return; }
            check(id, s.key + " 样式条目存在", true);
            eq(id + "c", s.key + " 颜色逐字符 === " + s.color, st.color, s.color);
            eq(id + "t", s.key + " 文案逐字符 === " + s.text, st.text, s.text);
        });

        // V-2 六态条目数 = 6（不多不少）
        eq("V-2", "SIX_STATE_TAG_STYLES 条目数 = 6（不多不少）", Object.keys(styles).length, 6);

        // V-3 规则角标
        if (!extra.rule) { check("V-3", "规则角标条目存在", false, "EXTRA_TAG_STYLES.rule 缺失"); }
        else {
            check("V-3", "规则角标条目存在", true);
            eq("V-3c", "规则角标颜色逐字符 === " + RULE_TAG.color, extra.rule.color, RULE_TAG.color);
            eq("V-3t", "规则角标文案逐字符 === " + RULE_TAG.text, extra.rule.text, RULE_TAG.text);
        }

        // V-4a/b/c 三处「新增，无先例」注释（Z19 段文本级）
        NO_PRECEDENT.forEach(function (n) {
            check(n.vid, n.label + " 的「新增，无先例」注释存在", hasNoPrecedentNote(Z19.text, n.near),
                "Z19 段内未找到「" + n.near + "」附近 400 字符窗口内含「新增，无先例」的注释");
        });

        // V-5 10 个图标串逐位一致（含 U+FE0F）——比 UTF-16 码元序列（代理对两半 + 变体选择符）
        ICONS.forEach(function (ic, i) {
            const id = "V-5." + (i + 1);
            const inSrc = Z19.text.indexOf(ic.name) >= 0;
            const got = [];
            for (let p = 0; p < ic.name.length; p++) got.push(ic.name.charCodeAt(p));
            const same = got.length === ic.cps.length && got.every(function (c, j) { return c === ic.cps[j]; });
            check(id, "图标「" + ic.name + "」在 Z19 内出现且码元逐位一致（" + cpsToStr(ic.cps) + "）", inSrc && same,
                "出现=" + inSrc + "，实际码元 " + cpsToStr(got));
        });

        // V-6 buildStatusTagHtml 定义唯一（全文 grep）
        eq("V-6", "buildStatusTagHtml 全文定义数 = 1", BUILD_DEFS, 1);
        eq("V-6b", "buildStatusTagHtml 定义位于 Z19 段内", BUILD_IN_Z19, 1);

        // V-7 HTML 生成器不碰 DOM（不隐藏/排序，033 §11 I5）
        const htmlRe = /function\s+buildStatusTagHtml[\s\S]*?\n    \}/;
        const htmlBody = htmlRe.test(Z19.text) ? htmlRe.exec(Z19.text)[0] : "";
        eq("V-7", "buildStatusTagHtml 内 DOM/隐藏/排序动作数 = 0",
            count(htmlBody, /document\s*\.|\$\s*\(|\.hide\s*\(|\.show\s*\(|\.remove\s*\(|sort\s*\(|style\s*\.display/), 0);

        // V-8 六态状态常量值与样式键一一对应（noRes/waitDown 的 status 字面量必须存在）
        eq("V-8", "SIX_STATE_STATUS.noRes 字面量存在", Z19.text.indexOf('"noRes"') >= 0, true);
        eq("V-8b", "SIX_STATE_STATUS.waitDown 字面量存在", Z19.text.indexOf('"waitDown"') >= 0, true);

        // V-9 两新态 countKey 不与基线同槽位键冲突
        const allKeys = [];
        SIX_STATES.forEach(function (s) { if (styles[s.key] && styles[s.key].countKey) allKeys.push(styles[s.key].countKey); });
        if (extra.rule && extra.rule.countKey) allKeys.push(extra.rule.countKey);
        const dup = allKeys.filter(function (k, i) { return allKeys.indexOf(k) !== i; });
        eq("V-9", "六态 + 规则角标 countKey 无重复", dup.join(","), "");
        // 只检查两新态 + 规则角标的 countKey 不撞基线既有键（四态基线键本就沿用，不算冲突）
        const newStateKeys = [styles.noRes && styles.noRes.countKey, styles.waitDown && styles.waitDown.countKey,
            extra.rule && extra.rule.countKey].filter(Boolean);
        const clash = newStateKeys.filter(function (k) { return BASELINE_COUNT_KEYS.indexOf(k) >= 0; });
        check("V-9b", "两新态 + 规则角标 countKey 不与基线既有 countKey 冲突",
            clash.length === 0, "冲突键：" + clash.join(",") + "（基线既有：" + BASELINE_COUNT_KEYS.join(",") + "）");

        finalize();
    }
}

// ---------------------------------------------------------------------------
// 辅助：Z10 段内 buildStatusTagHtml 定义数
// ---------------------------------------------------------------------------
function Z10BuildCount() {
    const z10 = zoneRegion("Z10");
    if (!z10) return 0;
    return count(z10.text, /function\s+buildStatusTagHtml\s*\(/);
}
function Z10HasBuild() { return Z10BuildCount() === 0; }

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
