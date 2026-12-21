#!/usr/bin/env node
/**
 * verify_phase1_sixstate_hotkey.js —— T23「标注动作热键」门禁断言脚本（Z24）
 *
 * 依据：notes/V0.01/033 §4 B3（改动 #31 / #33）、§7 G7、§10 B3-4、§11 I4/I5/I9/I11
 *       / 025 §4.1 与 §5.1（快捷键分页签口径）/ 001 §12.3（单击 S/K/X + 双击 EE）
 *       / _参考资料/JAV-JHS/src/JAV-JHS.user.js（基线 L2738-2802 HotkeyManager 单键口径、
 *         L8177/L8192 状态委托与膨胀三元链）。
 *
 * 风格：与 tests/verify_phase1_sixstate_order.js / _styles.js / _render.js / _entry.js 一致 ——
 *       零第三方依赖、只用 node 内置 fs/path/vm + 自建最小替身；
 *       只读源码、不联网、不写业务文件；失败打印「期望 X，实际 Y」；process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模：
 *   1) S 段（常驻源码结构断言）：随时跑，基线即生效 —— 区序 / I4 / I5 / I9（无连击序列）/
 *      单键位声明 / 派发表唯一来源 / 无站点选择器字面量；
 *   2) B 段（行为断言）：由 JAVMT_T23_HOTKEY_READY=1 武装，用 vm 沙箱求值 Z19+Z20+Z24 三段真实源码，
 *      验 B3-4「两个新单键位注册生效 + 动作派发同源」。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_hotkey.js                                          # 基线（gate 未武装）
 *   JAVMT_T23_HOTKEY_READY=1 node tests/verify_phase1_sixstate_hotkey.js                 # Z24 落码后武装
 *   JAVMT_SRC=<abs 副本> JAVMT_T23_HOTKEY_READY=1 node tests/verify_phase1_sixstate_hotkey.js   # 负对照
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
const READY = process.env.JAVMT_T23_HOTKEY_READY === "1";

// ---------------------------------------------------------------------------
// 0. 累加器
// ---------------------------------------------------------------------------
let pass = 0;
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
// 1. 区段切分
// ---------------------------------------------------------------------------
// 086/F2：必须识别 `[Z04 追加]` 这类「追加段」标记，否则追加段会被并进上一个区的切片。
// 曾因不识别导致 zoneRegion("Z24") 吞入 [Z04 追加] 段（内含 TOAST_WINDOW_MS 的导出，
// 定义却在 Z04 内），沙箱求值 Z24 时抛 ReferenceError，B 段后续整片断言从未执行（PASS 16 而非 48）。
// 注意副作用：追加段会以与原区相同的 id 重复出现；本门只用 Z19/Z20/Z24，故无影响，
// 但**不要照搬到依赖 zoneOfLine 做区归属的脚本**。
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})(?:\s+追加)?\]/g;
function zones() {
    const out = [];
    let m;
    ZONE_RE.lastIndex = 0;
    while ((m = ZONE_RE.exec(SRC_TEXT))) out.push({ id: m[1], index: m.index });
    return out;
}
function zoneRegion(id) {
    const zs = zones();
    const at = zs.findIndex(function (z) { return z.id === id; });
    if (at < 0) return null;
    const start = zs[at].index;
    const end = at + 1 < zs.length ? zs[at + 1].index : SRC_TEXT.length;
    return { id: id, text: SRC_TEXT.slice(start, end), start: start, end: end };
}
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0;
    while (r.exec(text)) n++;
    return n;
}
/** 去掉行注释（注释里引用基线原文不算「第二份定义」）。 */
function stripLineComments(text) {
    return String(text).split("\n").map(function (line) {
        const at = line.indexOf("//");
        return at < 0 ? line : line.slice(0, at);
    }).join("\n");
}
/** 站点选择器字面量（必须是双引号写法；注释里的反引号写法不算命中）。 */
const SITE_SELECTOR_LITERALS = /"\.tags"|"\.item-tag"|"\.photo-info"|"\.masonry"|"\.movie-list"|"\.tabs"|"#mag-submit-show"/g;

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

// ---------------------------------------------------------------------------
// 2. 沙箱：求值 Z19 + Z20 + Z24（真实源码）
// ---------------------------------------------------------------------------
function evalZones(overrides) {
    const ov = overrides || {};
    const pick = function (id) {
        const r = zoneRegion(id);
        return r ? r.text : "";
    };
    const parts = {
        z19: ov.z19 !== undefined ? ov.z19 : pick("Z19"),
        z20: ov.z20 !== undefined ? ov.z20 : pick("Z20"),
        z21: ov.z21 !== undefined ? ov.z21 : pick("Z21"),
        z24: ov.z24 !== undefined ? ov.z24 : pick("Z24")
    };
    const sandbox = {
        console: { log: function () {}, error: function () {}, warn: function () {} },
        STATUS_RANK: realStatusRank(),
        __state: { settings: {}, carList: [], writer: null },
        logInfo: function () {},
        logError: function () {},
        hasJQuery: function () { return true; },
        currentHref: function () { return "https://javdb.com/"; },
        readFromAsyncStore: function (source, key) {
            if (key === "car_list") return sandbox.__state.carList;
            if (key === "setting") return sandbox.__state.settings;
            return undefined;
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    ["z19", "z20", "z21", "z24"].forEach(function (k) {
        if (!parts[k]) throw new Error("缺少区段源码：" + k);
        vm.runInContext(parts[k], sandbox, { filename: k.toUpperCase() + ".js" });
    });
    // `const`/`let` 不成为沙箱属性 → 显式导出需要断言的符号。
    const EXPORTS = [
        "SIX_STATE_STATUS", "SIX_STATE_TAG_STYLES",
        "STATUS_ACTION_CLASSES", "STATUS_ACTION_DISPATCH", "STATUS_HOTKEY_KEYS", "STATUS_DETAIL_MOUNTS",
        "buildStatusActionDispatch", "isSingleKeyHotkeyFormat", "matchSingleKeyHotkey",
        "registerStatusHotkeys", "dispatchStatusAction", "resolveStatusHotkeyTrigger",
        "applyStatusAction", "registerStatusWriter", "resolveStatusWriteEntry"
    ];
    const api = {};
    EXPORTS.forEach(function (n) {
        api[n] = vm.runInContext("(typeof " + n + ' === "undefined" ? undefined : ' + n + ")", sandbox);
    });
    return { sandbox: sandbox, api: api };
}

// ---------------------------------------------------------------------------
// S 段：常驻源码结构断言
// ---------------------------------------------------------------------------
section("S 常驻源码结构断言（随时跑；区序 / 红线 / 单键位声明 / 派发表唯一来源）");

const Z19 = zoneRegion("Z19");
const Z20 = zoneRegion("Z20");
const Z24 = zoneRegion("Z24");

function zoneHead(id) {
    const r = zoneRegion(id);
    if (!r) return "";
    return r.text.split("\n").slice(0, 4).join("\n");
}
check("S-1", "Z24 标注动作与热键注册区存在且归属 ui-eng",
    !!Z24 && /====\s*\[Z24\][^\n]*ui-eng/.test(zoneHead("Z24")),
    Z24 ? "Z24 区头未标注 ui-eng" : "未找到 Z24 区段");

const orderIds = zones().map(function (z) { return z.id; });
function idxOf(id) { return orderIds.indexOf(id); }
check("S-2", "区序正确：Z19 < Z20 < Z24 < Z13（Z13 恒最后）",
    idxOf("Z19") >= 0 && idxOf("Z20") > idxOf("Z19") && idxOf("Z24") > idxOf("Z20")
    && idxOf("Z13") > idxOf("Z24") && orderIds[orderIds.length - 1] === "Z13",
    "实际区序：" + orderIds.join(" > "));

// I4：Z24 不写库
eq("S-3", "I4：Z24 段内 0 次直接写 car_list.status",
    Z24 ? count(Z24.text, /car_list\.status\s*=/) : 0, 0);
eq("S-4", "I4：Z24 段内 0 次写库调用（saveCar/updateCarInfo/removeCar）",
    Z24 ? count(Z24.text, /(saveCar|updateCarInfo|removeCar)\s*\(/g) : 0, 0);
// I5：Z24 不隐藏/排序
eq("S-5", "I5：Z24 段内 0 次 .hide()/.remove()/.css('display')/.sort(",
    Z24 ? count(Z24.text, /\.hide\(\)|\.remove\(\)|\.css\('display'|\.sort\(/) : 0, 0);
// 站点选择器字面量不进 Z24
eq("S-6", "站点选择器字面量不进 Z24（挂载点只由 Z19 常量表/适配器声明）",
    Z24 ? count(Z24.text, SITE_SELECTOR_LITERALS) : 0, 0);
// I9：连击序列属 Z15，Z24 不落
eq("S-7", "I9：Z24 段内无连击序列热键字面量（ee/ss/aa/qq/ww 属 Z15）",
    Z24 ? count(Z24.text, /["'](ee|ss|aa|qq|ww)["']/) : 0, 0);
// I11：buildStatusTagHtml 唯一
eq("S-8", "W2/I11：buildStatusTagHtml 全工程定义数 = 1", count(SRC_TEXT, /function\s+buildStatusTagHtml\s*\(/), 1);
eq("S-8b", "W2/I11：唯一一定义在 Z19 内", Z19 ? count(Z19.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 1);
eq("S-8c", "W2/I11：Z24 内无第二份定义", Z24 ? count(Z24.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 0);
// 两个新单键位
check("S-9", "Z24 声明两个新单键位设置键（waitDownHotKey / noResourceHotKey）",
    Z24 ? (Z24.text.indexOf("waitDownHotKey") >= 0 && Z24.text.indexOf("noResourceHotKey") >= 0) : false,
    "Z24 内未找到两个新单键位键名");
// 热键键名唯一来源在 Z19
check("S-10", "Z19 提供热键设置键表（STATUS_HOTKEY_KEYS）",
    Z19 ? (Z19.text.indexOf("STATUS_HOTKEY_KEYS") >= 0) : false, "Z19 内未找到 STATUS_HOTKEY_KEYS");
eq("S-11", "Z24 内无第二份热键键名表（不手写键名）",
    Z24 ? count(Z24.text, /filterHotKey"\s*:|filterHotKey:\s*"/) : 0, 0);
// 派发表由 Z19 派生，不手写第二份 class→status 表
check("S-12", "Z24 派发表由 Z19 STATUS_ACTION_CLASSES 派生（不手写第二份 class→status）",
    Z24 ? (Z24.text.indexOf("STATUS_ACTION_CLASSES") >= 0) : false,
    "Z24 内未引用 STATUS_ACTION_CLASSES");
eq("S-13", "Z24 内无第二份动作 class→status 表（不出现 filterBtn 作为对象键）",
    Z24 ? count(stripLineComments(Z24.text), /["']filterBtn["']\s*:/) : 0, 0);
// 单键判定存在
check("S-14", "Z24 提供单键位合法性判定（isSingleKeyHotkeyFormat）",
    Z24 ? (Z24.text.indexOf("isSingleKeyHotkeyFormat") >= 0) : false, "Z24 内未找到 isSingleKeyHotkeyFormat");

// ---------------------------------------------------------------------------
// B 段：行为断言（gate 武装后执行；B3-4）
// ---------------------------------------------------------------------------
section("B 行为断言（gate 武装后执行；B3-4 两个新单键位注册生效 + 动作派发同源）");
if (!READY) {
    skip("B-GATE", "B 段全部行为断言", "未设 JAVMT_T23_HOTKEY_READY=1（Z24 行为门未武装）；设 gate 后自动激活");
} else if (!Z24) {
    check("B-GATE", "Z24 区存在", false, "Z24 尚未落码，无法武装行为门");
} else {
    let env = null;
    try {
        env = evalZones();
    } catch (e) {
        check("B-GATE", "Z19+Z20+Z24 沙箱求值", false, String(e && e.message ? e.message : e));
    }

    if (env) {
        const A = env.api;
        const S = env.sandbox;

        // ---- B3-4-a：两个新单键位注册生效 ----
        (function caseNewHotkeyRegistered() {
            const settings = {
                filterHotKey: "f",
                favoriteHotKey: "c",
                hasDownHotKey: "d",
                hasWatchHotKey: "w",
                waitDownHotKey: "s",
                noResourceHotKey: "k"
            };
            const reg = A.registerStatusHotkeys({ settings: settings });
            check("B3-4-a1", "注册表包含 waitDown（新增，无先例）", reg.registered.indexOf("waitDown") >= 0,
                "registered=" + JSON.stringify(reg.registered));
            check("B3-4-a2", "注册表包含 noRes（新增，无先例）", reg.registered.indexOf("noRes") >= 0,
                "registered=" + JSON.stringify(reg.registered));
            eq("B3-4-a3", "注册表长度 = 六态", reg.registered.length, 6);
            eq("B3-4-a4", "注册结果 ok", reg.ok, true);
        })();

        // ---- B3-4-b：单键位命中判定（基线 isHotkeyFormat/judgeHotkey 口径）----
        (function caseHotkeyMatch() {
            eq("B3-4-b1", "单键 's' 格式合法", A.isSingleKeyHotkeyFormat("s"), true);
            eq("B3-4-b2", "ctrl+shift+k 格式合法", A.isSingleKeyHotkeyFormat("ctrl+shift+k"), true);
            eq("B3-4-b3", "连击序列 'ee' 格式非法（I9：序列属 Z15）", A.isSingleKeyHotkeyFormat("ee"), false);
            eq("B3-4-b4", "多键 'ctrl+shift+a+b' 格式非法", A.isSingleKeyHotkeyFormat("ctrl+shift+a+b"), false);
            eq("B3-4-b5", "'s' 与 key=s 命中", A.matchSingleKeyHotkey("s", { key: "s" }), true);
            eq("B3-4-b6", "'s' 与 key=k 不命中", A.matchSingleKeyHotkey("s", { key: "k" }), false);
            eq("B3-4-b7", "'s' 与 ctrl+s 不命中（修饰键必须一致）",
                A.matchSingleKeyHotkey("s", { key: "s", ctrlKey: true }), false);
            eq("B3-4-b8", "'ctrl+k' 与 ctrl+k 命中",
                A.matchSingleKeyHotkey("ctrl+k", { key: "k", ctrlKey: true }), true);
        })();

        // ---- B3-4-c：热键事件 → 六态 status ----
        (function caseHotkeyTrigger() {
            const settings = { waitDownHotKey: "s", noResourceHotKey: "k" };
            const reg = A.registerStatusHotkeys({ settings: settings });
            eq("B3-4-c1", "按 s 触发 waitDown", A.resolveStatusHotkeyTrigger(reg, { key: "s" }, settings), "waitDown");
            eq("B3-4-c2", "按 k 触发 noRes", A.resolveStatusHotkeyTrigger(reg, { key: "k" }, settings), "noRes");
            eq("B3-4-c3", "按 x 不触发", A.resolveStatusHotkeyTrigger(reg, { key: "x" }, settings), "");
            const empty = A.registerStatusHotkeys({ settings: {} });
            eq("B3-4-c4", "未设热键时注册表为空", empty.registered.length, 0);
            eq("B3-4-c5", "未设热键时 ok=false", empty.ok, false);
        })();

        // ---- B3-4-d：动作派发 class → status（取代基线 L8192 三元链）----
        (function caseDispatch() {
            const dispatch = A.buildStatusActionDispatch();
            eq("B3-4-d1", "派发表条目数 = 六态", Object.keys(dispatch).length, 6);
            eq("B3-4-d2", "filterBtn → filter", dispatch.filterBtn, "filter");
            eq("B3-4-d3", "favoriteBtn → favorite", dispatch.favoriteBtn, "favorite");
            eq("B3-4-d4", "hasDownBtn → hasDown", dispatch.hasDownBtn, "hasDown");
            eq("B3-4-d5", "hasWatchBtn → hasWatch", dispatch.hasWatchBtn, "hasWatch");
            eq("B3-4-d6", "waitDownBtn → waitDown", dispatch.waitDownBtn, "waitDown");
            eq("B3-4-d7", "noResBtn → noRes", dispatch.noResBtn, "noRes");
            // 派发后写入同值（走 Z20 写入口，未注册 → no-writer）
            const r = A.dispatchStatusAction({ actionClass: "waitDownBtn", carNum: "ABC-123", url: "u" });
            eq("B3-4-d8", "按 class 派发得到 status=waitDown", r.status, "waitDown");
            eq("B3-4-d9", "未注册写入口时不落库", r.ok, false);
            eq("B3-4-d10", "未注册写入口时 reason=no-writer", r.reason, "no-writer");
            const seen = [];
            A.registerStatusWriter(function (payload) { seen.push(payload); });
            const r2 = A.dispatchStatusAction({ actionClass: "noResBtn", carNum: "ABC-123", url: "u" });
            eq("B3-4-d11", "注册写入口后按 class 派发写入成功", r2.ok, true);
            eq("B3-4-d12", "写入 actionType = noRes", seen.length ? seen[0].actionType : "<none>", "noRes");
        })();

        // ---- M 段：内存负对照（变异后必须变红）----
        (function caseMutations() {
            const muts = [
                {
                    id: "M-1", name: "把两新态热键位从键名表里删掉（waitDownHotKey）", expectFail: "B3-4-a1", zone: "Z19",
                    apply: function (t) { return t.replace(/waitDown:\s*"waitDownHotKey"/, ""); }
                },
                {
                    id: "M-2", name: "把单键判定放宽到连击序列（I9 违约）", expectFail: "B3-4-b3", zone: "Z24",
                    apply: function (t) { return t.replace(/keyParts\[0\]\.length === 1/, "keyParts[0].length >= 1"); }
                },
                {
                    id: "M-3", name: "把派发表写死成只有四态（两新态丢失）", expectFail: "B3-4-d1", zone: "Z19",
                    apply: function (t) { return t.replace(/Object\.keys\(STATUS_ACTION_CLASSES\)/, '["filter","favorite","hasDown","hasWatch"]'); }
                }
            ];
            muts.forEach(function (m) {
                let red = false;
                try {
                    const mutated = m.apply(zoneRegion(m.zone).text);
                    const menv = evalZones(m.zone === "Z19" ? { z19: mutated } : { z24: mutated });
                    const MA = menv.api;
                    if (m.expectFail === "B3-4-a1") {
                        const reg = MA.registerStatusHotkeys({ settings: { waitDownHotKey: "s" } });
                        if (reg.registered.indexOf("waitDown") < 0) red = true;
                    } else if (m.expectFail === "B3-4-b3") {
                        if (MA.isSingleKeyHotkeyFormat("ee") === true) red = true;
                    } else if (m.expectFail === "B3-4-d1") {
                        if (Object.keys(MA.buildStatusActionDispatch()).length !== 6) red = true;
                    }
                } catch (e) { red = true; }
                check(m.id, m.name + "（期望 " + m.expectFail + " 变红）", red, "变异后该断言仍为绿 → 门禁不敏感");
            });
        })();
    }
}

// ---------------------------------------------------------------------------
// 汇总
// ---------------------------------------------------------------------------
console.log("\n== 结果 ==");
console.log("PASS：" + pass + "  FAIL：" + failures.length + "  SKIP：" + skips.length + "  （gate=" + (READY ? "ARMED" : "OFF") + "）");
if (skips.length) {
    console.log("\n跳过明细（待激活）：");
    skips.forEach(function (s, i) { console.log("  " + (i + 1) + ". [" + s.id + "] " + s.name + "  原因=" + s.reason); });
}
if (failures.length) {
    console.log("\n失败清单：");
    failures.forEach(function (f) { console.log("  - [" + f.id + "] " + f.name + (f.detail ? "  -> " + f.detail : "")); });
    console.log("\n结果：存在 FAIL —— 标注动作热键门禁不满足。");
    process.exit(1);
}
console.log("\n结果：全部断言通过（无 FAIL）。");
process.exit(0);
