#!/usr/bin/env node
/**
 * verify_phase1_sixstate_entry.js —— T23「入口一致性层」门禁断言脚本（Z21 详情页/FC2 + Z24 快捷键）
 *
 * 依据：notes/V0.01/033 §4 B3（改动 #19–#35）、§7 G5/G7、§10 B3-1/B3-2/B3-3、§11 I4/I5/I9/I11
 *       / 025 §1.2 与 §1.3（六态口径）、001 §4 L104（角标优先级）
 *       / _参考资料/JAV-JHS/src/JAV-JHS.user.js（基线 L3997-4092 详情页按钮组与 showStatus 四映射、
 *         L2912-2975 与 L8425-8491 两套 FC2 弹窗、L2738-2802 HotkeyManager）。
 *
 * 风格：与 tests/verify_phase1_sixstate_order.js / _styles.js / _render.js 一致 ——
 *       零第三方依赖、只用 node 内置 fs/path/vm + 自建最小 DOM/jQuery 替身；
 *       只读源码、不联网、不写业务文件；失败打印「期望 X，实际 Y」；process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模（避免「Z21/Z24 未落码就全红」的误报）：
 *   1) S 段（常驻源码结构断言）：随时跑，基线即生效 —— 区序 / I4 / I5 / W2 / 站点选择器字面量 / I9 / 键位声明；
 *   2) B 段（行为断言）：由 JAVMT_T23_ENTRY_READY=1 武装，用 vm 沙箱求值 Z19+Z20+Z21+Z24 四段真实源码，
 *      注入最小 DOM/jQuery 替身与只读 stub，逐条验 B3-1/B3-2/B3-3 与 3 组内存负对照。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_entry.js                                     # 基线（gate 未武装）
 *   JAVMT_T23_ENTRY_READY=1 node tests/verify_phase1_sixstate_entry.js            # Z21/Z24 落码后武装
 *   JAVMT_SRC=<abs 副本> JAVMT_T23_ENTRY_READY=1 node tests/verify_phase1_sixstate_entry.js   # 负对照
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
const READY = process.env.JAVMT_T23_ENTRY_READY === "1";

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
// 曾因不识别导致 zoneRegion("Z24") 吞入 L2844 起的 [Z04 追加] 段（内含 TOAST_WINDOW_MS 的导出，
// 但其定义在 Z04 内 L297），沙箱求值 Z24 时抛 ReferenceError: TOAST_WINDOW_MS is not defined，
// 该异常发生在 B-GATE 一步，使 B 段后续整片断言从未执行（PASS 31 而非 67）。
// 注意副作用：追加段会以与原区相同的 id（如 "Z04"）出现多次；本门只用 Z19/Z20/Z21/Z24，故无影响，
// 但**不要把它照搬到依赖 zoneOfLine 做区归属的脚本**（如 verify_no_dead_wiring.js）。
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
// 2. 最小 DOM / jQuery 替身（只实现 Z21 用到的 API）
// ---------------------------------------------------------------------------
function El(tag, attrs) {
    this.tag = tag;
    this.attrs = attrs || {};
    this.classes = String(this.attrs["class"] || "").split(/\s+/).filter(Boolean);
    this.children = [];
    this.parent = null;
    this.textValue = "";
    this.cssCalls = [];
    this.listeners = [];
    this.inserted = [];
}
El.prototype.find = function (sel) {
    const out = [];
    const walk = function (n) {
        n.children.forEach(function (c) {
            if (sel === "span" && c.tag === "span") out.push(c);
            walk(c);
        });
    };
    walk(this);
    return new ElSet(out);
};
El.prototype.closest = function (sel) {
    const cls = String(sel || "").replace(/^\./, "");
    let n = this;
    while (n) {
        if (n.classes && n.classes.indexOf(cls) >= 0) return n;
        n = n.parent;
    }
    return null;
};
El.prototype.attr = function (k, v) {
    if (v === undefined) return this.attrs[k];
    this.attrs[k] = v;
    return this;
};
El.prototype.css = function (o) { this.cssCalls.push(o); return this; };
El.prototype.text = function (v) { if (v === undefined) return this.textValue; this.textValue = v; return this; };
El.prototype.on = function (type, sel, fn) { this.listeners.push({ type: type, sel: sel, fn: fn }); return this; };
El.prototype.append = function (html) { this.inserted.push({ where: "append", html: html }); return this; };
El.prototype.before = function (html) { this.inserted.push({ where: "before", html: html }); return this; };
El.prototype.after = function (html) { this.inserted.push({ where: "after", html: html }); return this; };

function ElSet(list) {
    this.list = list || [];
    this.length = this.list.length;
}
ElSet.prototype.each = function (fn) { this.list.forEach(fn); return this; };
ElSet.prototype.first = function () { return this.list.length ? this.list[0] : null; };
ElSet.prototype.append = function (html) { this.list.forEach(function (e) { e.append(html); }); return this; };
ElSet.prototype.before = function (html) { this.list.forEach(function (e) { e.before(html); }); return this; };
ElSet.prototype.after = function (html) { this.list.forEach(function (e) { e.after(html); }); return this; };
ElSet.prototype.css = function (o) { this.list.forEach(function (e) { e.css(o); }); return this; };
ElSet.prototype.text = function (v) { this.list.forEach(function (e) { e.text(v); }); return this; };
ElSet.prototype.find = function (sel) {
    const out = [];
    this.list.forEach(function (e) { e.find(sel).list.forEach(function (c) { out.push(c); }); });
    return new ElSet(out);
};

function makeState() {
    return { all: [], byId: {} };
}
function registerEl(state, el, id) {
    state.all.push(el);
    if (id) state.byId[id] = el;
    return el;
}
function makeFakeJq(state) {
    const $ = function (arg) {
        if (arg && arg.__isSet) return arg;
        if (arg instanceof El) return new ElSet([arg]);
        if (typeof arg === "string") {
            const s = arg.trim();
            if (s.charAt(0) === "#") {
                const hit = state.byId[s.slice(1)];
                return new ElSet(hit ? [hit] : []);
            }
            if (s.charAt(0) === ".") {
                const cls = s.slice(1);
                return new ElSet(state.all.filter(function (e) { return e.classes.indexOf(cls) >= 0; }));
            }
            return new ElSet([]);
        }
        return new ElSet([]);
    };
    return $;
}

// ---------------------------------------------------------------------------
// 3. 沙箱：求值 Z19 + Z20 + Z21 + Z24（真实源码）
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
    const state = makeState();
    const sandbox = {
        console: { log: function () {}, error: function () {}, warn: function () {} },
        STATUS_RANK: realStatusRank(),
        __state: { settings: {}, carList: [], writer: null, adapter: null },
        logInfo: function () {},
        logError: function () {},
        hasJQuery: function () { return true; },
        currentHref: function () { return "https://javdb.com/"; },
        readFromAsyncStore: function (source, key) {
            if (key === "car_list") return sandbox.__state.carList;
            if (key === "setting") return sandbox.__state.settings;
            return undefined;
        },
        getActiveSiteAdapter: function () { return sandbox.__state.adapter; },
        getBoxCarInfo: function ($box) {
            const node = $box && $box.nodes ? $box.nodes[0] : null;
            return {
                movieId: node && node.attrs ? (node.attrs["data-movie-id"] || "") : "",
                carNum: node && node.attrs ? (node.attrs["data-car"] || "") : "",
                url: node && node.attrs ? (node.attrs["data-url"] || "") : "",
                aHref: "",
                title: "",
                publishTime: ""
            };
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    ["z19", "z20", "z21", "z24"].forEach(function (k) {
        if (!parts[k]) throw new Error("缺少区段源码：" + k);
        vm.runInContext(parts[k], sandbox, { filename: k.toUpperCase() + ".js" });
    });
    // `const`/`let` 声明不会成为沙箱对象的属性 → 显式把需要断言的常量挂出来。
    const EXPORTS = [
        "SIX_STATE_STATUS", "SIX_STATE_TAG_STYLES", "EXTRA_TAG_STYLES",
        "STATUS_ACTION_CLASSES", "STATUS_HOTKEY_KEYS", "STATUS_DETAIL_MOUNTS",
        "buildStatusTextMaps", "buildStatusActionPayload", "applyStatusAction",
        "buildStatusButtonsHtml", "buildFc2StatusDialogHtml", "showDetailStatus",
        "mountDetailStatusButtons", "registerStatusWriter", "resolveStatusWriteEntry",
        "registerStatusHotkeys", "buildStatusActionDispatch", "dispatchStatusAction",
        "isSingleKeyHotkeyFormat", "matchSingleKeyHotkey", "resolveStatusHotkeyTrigger"
    ];
    const exported = {};
    EXPORTS.forEach(function (n) {
        const expr = "(typeof " + n + ' === "undefined" ? undefined : ' + n + ")";
        exported[n] = vm.runInContext(expr, sandbox);
    });
    return { sandbox: sandbox, state: state, $: makeFakeJq(state), api: exported };
}

// ---------------------------------------------------------------------------
// S 段：常驻源码结构断言
// ---------------------------------------------------------------------------
section("S 常驻源码结构断言（随时跑；区序 / 红线 / 字面量 / 键位声明）");

const Z19 = zoneRegion("Z19");
const Z20 = zoneRegion("Z20");
const Z21 = zoneRegion("Z21");
const Z24 = zoneRegion("Z24");

function zoneHead(id) {
    const r = zoneRegion(id);
    if (!r) return "";
    return r.text.split("\n").slice(0, 4).join("\n");
}
check("S-1", "Z21 详情页与 FC2 标注区存在且归属 ui-eng",
    !!Z21 && /====\s*\[Z21\][^\n]*ui-eng/.test(zoneHead("Z21")),
    Z21 ? "Z21 区头未标注 ui-eng" : "未找到 Z21 区段");
check("S-2", "Z24 快捷键与动作注册区存在且归属 ui-eng",
    !!Z24 && /====\s*\[Z24\][^\n]*ui-eng/.test(zoneHead("Z24")),
    Z24 ? "Z24 区头未标注 ui-eng" : "未找到 Z24 区段");

const orderIds = zones().map(function (z) { return z.id; });
function idxOf(id) { return orderIds.indexOf(id); }
check("S-3", "区序正确：Z19 < Z20 < Z21 < Z24 < Z13（Z13 恒最后）",
    idxOf("Z19") >= 0 && idxOf("Z20") > idxOf("Z19") && idxOf("Z21") > idxOf("Z20")
    && idxOf("Z24") > idxOf("Z21") && idxOf("Z13") > idxOf("Z24")
    && orderIds[orderIds.length - 1] === "Z13",
    "实际区序：" + orderIds.join(" > "));

["Z10", "Z20", "Z21", "Z24"].forEach(function (zid) {
    const r = zoneRegion(zid);
    const t = r ? r.text : "";
    eq("S-4-" + zid, "I4：" + zid + " 段内 0 次直接写 car_list.status", count(t, /car_list\.status\s*=/), 0);
    eq("S-5-" + zid, "I4：" + zid + " 段内 0 次写库调用（saveCar/updateCarInfo/removeCar）",
        count(t, /(saveCar|updateCarInfo|removeCar)\s*\(/), 0);
});
// I5 口径：Z10（角标渲染）禁隐藏/排序；Z21/Z24 同禁；Z20 例外（列表页隐藏/透明本就是 Z20 职责，见 033 §11 I5）。
["Z10", "Z21", "Z24"].forEach(function (zid) {
    const r = zoneRegion(zid);
    const t = r ? r.text : "";
    eq("S-6-" + zid, "I5：" + zid + " 段内 0 次 .hide()/.remove()/.css('display')/.sort(",
        count(t, /\.hide\(\)|\.remove\(\)|\.css\('display'|\.sort\(/), 0);
});

eq("S-7", "W2/I11：buildStatusTagHtml 全工程定义数 = 1", count(SRC_TEXT, /function\s+buildStatusTagHtml\s*\(/), 1);
eq("S-7b", "W2/I11：唯一一定义在 Z19 内", Z19 ? count(Z19.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 1);
eq("S-7c", "W2/I11：Z20 内无第二份定义", Z20 ? count(Z20.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 0);
eq("S-7d", "W2/I11：Z21 内无第二份定义", Z21 ? count(Z21.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 0);
eq("S-7e", "W2/I11：Z24 内无第二份定义", Z24 ? count(Z24.text, /function\s+buildStatusTagHtml\s*\(/) : 0, 0);

["Z20", "Z21", "Z24"].forEach(function (zid) {
    const r = zoneRegion(zid);
    const t = r ? r.text : "";
    eq("S-8-" + zid, "站点选择器字面量不进 " + zid + "（挂载点只由 Z19 常量表/适配器声明）",
        count(t, SITE_SELECTOR_LITERALS), 0);
});

eq("S-9", "Z21 内无第二份六态样式表（SIX_STATE_TAG_STYLES 定义数 = 0）",
    Z21 ? count(Z21.text, /const\s+SIX_STATE_TAG_STYLES\b/) : 0, 0);
eq("S-9b", "Z21 内无第二份六态状态常量表（SIX_STATE_STATUS 定义数 = 0）",
    Z21 ? count(Z21.text, /const\s+SIX_STATE_STATUS\b/) : 0, 0);
eq("S-9c", "Z24 内无第二份六态样式表/状态常量表",
    Z24 ? count(Z24.text, /const\s+(SIX_STATE_TAG_STYLES|SIX_STATE_STATUS)\b/) : 0, 0);

check("S-10", "I9：Z24 段内无连击序列热键字面量（连击序列属 Z15）",
    Z24 ? count(Z24.text, /["'](ee|ss|aa|qq|ww)["']/) === 0 : false,
    Z24 ? "Z24 内出现序列字面量：" + count(Z24.text, /["'](ee|ss|aa|qq|ww)["']/) : "未找到 Z24 区段");

check("S-11", "Z24 声明两个新单键位设置键（waitDownHotKey / noResourceHotKey）",
    Z24 ? (Z24.text.indexOf("waitDownHotKey") >= 0 && Z24.text.indexOf("noResourceHotKey") >= 0) : false,
    "Z24 内未找到两个新单键位键名");
check("S-12", "Z21 消费 Z19 六态定义（引用 SIX_STATE_TAG_STYLES / SIX_STATE_STATUS）",
    Z21 ? (Z21.text.indexOf("SIX_STATE_TAG_STYLES") >= 0 && Z21.text.indexOf("SIX_STATE_STATUS") >= 0) : false,
    "Z21 内未引用 Z19 六态定义");
check("S-13", "Z21 有状态四映射构建器（buildStatusTextMaps）",
    Z21 ? (Z21.text.indexOf("buildStatusTextMaps") >= 0) : false, "Z21 内未找到 buildStatusTextMaps");
check("S-14", "Z19 提供标注动作委托类名表（STATUS_ACTION_CLASSES）",
    Z19 ? (Z19.text.indexOf("STATUS_ACTION_CLASSES") >= 0) : false, "Z19 内未找到 STATUS_ACTION_CLASSES");
check("S-15", "Z19 提供详情页挂载声明表（STATUS_DETAIL_MOUNTS）",
    Z19 ? (Z19.text.indexOf("STATUS_DETAIL_MOUNTS") >= 0) : false, "Z19 内未找到 STATUS_DETAIL_MOUNTS");

// ---------------------------------------------------------------------------
// B 段：行为断言（gate 武装后用 vm 求值真实源码执行）
// ---------------------------------------------------------------------------
section("B 行为断言（gate 武装后执行；B3-1 / B3-2 / B3-3）");
if (!READY) {
    skip("B-GATE", "B 段全部行为断言", "未设 JAVMT_T23_ENTRY_READY=1（Z21/Z24 行为门未武装）；设 gate 后自动激活");
} else if (!Z21 || !Z24) {
    check("B-GATE", "Z21 与 Z24 区存在", false, "Z21/Z24 尚未落码，无法武装行为门");
} else {
    let env = null;
    try {
        env = evalZones();
    } catch (e) {
        check("B-GATE", "Z19+Z20+Z21+Z24 沙箱求值", false, String(e && e.message ? e.message : e));
    }

    if (env) {
        const S = env.sandbox;
        const A = env.api;
        const $ = env.$;
        const state = env.state;
        const SIX = ["filter", "favorite", "hasDown", "hasWatch", "waitDown", "noRes"];

        // ---- B3-3：showStatus 四映射六态齐全 ----
        (function caseFourMaps() {
            const maps = A.buildStatusTextMaps({});
            ["btns", "labels", "textMap", "keys"].forEach(function (k) {
                eq("B3-3-" + k, "四映射 " + k + " 键集合 === 六态",
                    Object.keys(maps[k] || {}).sort().join(","), SIX.slice().sort().join(","));
            });
            eq("B3-3-text1", "textMap.waitDown === ⏳ 已标记待下载", maps.textMap.waitDown, "⏳ 已标记待下载");
            eq("B3-3-text2", "textMap.noRes === 🔎 已标记暂无资源", maps.textMap.noRes, "🔎 已标记暂无资源");
            eq("B3-3-keys1", "keys.waitDown === waitDownHotKey", maps.keys.waitDown, "waitDownHotKey");
            eq("B3-3-keys2", "keys.noRes === noResourceHotKey", maps.keys.noRes, "noResourceHotKey");
            eq("B3-3-labels", "按钮文案 labels.filter === 🚫 屏蔽", maps.labels.filter, "🚫 屏蔽");
        })();

        // ---- B3-2：两套菜单模板 class 对齐（详情页按钮组 vs FC2 弹窗）----
        (function caseClassAlignment() {
            const detailHtml = A.buildStatusButtonsHtml({ scopeClass: "detailStatusBtn" });
            const fc2Html = A.buildFc2StatusDialogHtml({ title: "ABC-123" });
            const clsOf = function (html) {
                const out = [];
                const re = /class="([^"]*)"/g;
                let m;
                while ((m = re.exec(html))) {
                    m[1].split(/\s+/).forEach(function (c) {
                        if (/^(filterBtn|favoriteBtn|hasDownBtn|hasWatchBtn|waitDownBtn|noResBtn)$/.test(c) && out.indexOf(c) < 0) out.push(c);
                    });
                }
                return out.sort().join(",");
            };
            const expect = "favoriteBtn,filterBtn,hasDownBtn,hasWatchBtn,noResBtn,waitDownBtn";
            eq("B3-2-a", "详情页按钮组 action class 集合（含两新态）", clsOf(detailHtml), expect);
            eq("B3-2-b", "FC2 弹窗 action class 集合与详情页一致", clsOf(fc2Html), expect);
            eq("B3-2-c", "详情页按钮组含六态按钮", (detailHtml.match(/data-status="/g) || []).length, 6);
            eq("B3-2-d", "FC2 弹窗含六态按钮", (fc2Html.match(/data-status="/g) || []).length, 6);
        })();

        // ---- B3-1：三入口写同值（详情页按钮组 / FC2 弹窗 / 六态状态值域）----
        (function caseSameWriteValue() {
            const domain = Object.keys(A.SIX_STATE_STATUS).map(function (k) { return A.SIX_STATE_STATUS[k]; });
            SIX.forEach(function (st) {
                const p1 = A.buildStatusActionPayload({ status: st, carNum: "ABC-123", url: "https://x/ABC-123" });
                const p2 = A.buildStatusActionPayload({ status: st, carNum: "ABC-123", url: "https://x/ABC-123" });
                eq("B3-1-" + st, "详情页与 FC2 写入 actionType 同值（" + st + "）",
                    p1 && p2 ? p1.actionType + "|" + p2.actionType : "null", st + "|" + st);
                eq("B3-1s-" + st, "actionType 落在六态状态值域（" + st + "）",
                    p1 ? (domain.indexOf(p1.actionType) >= 0) : false, true);
            });
        })();

        // ---- B3-1b：写入统一走 Z20 的 resolveStatusWriteEntry（未注册 → no-writer）----
        (function caseWriterRoute() {
            S.__state.writer = null;
            const r0 = A.applyStatusAction({ status: "favorite", carNum: "ABC-123" });
            eq("B3-1b-a", "未注册写入口时不落库（no-writer）", r0.ok, false);
            eq("B3-1b-b", "未注册写入口时给出 reason=no-writer", r0.reason, "no-writer");
            const seen = [];
            A.registerStatusWriter(function (payload) { seen.push(payload); });
            const r1 = A.applyStatusAction({ status: "waitDown", carNum: "ABC-123", url: "u", names: "n" });
            eq("B3-1b-c", "注册写入口后写入成功", r1.ok, true);
            eq("B3-1b-d", "写入 payload 的 actionType = waitDown",
                seen.length ? seen[0].actionType : "<none>", "waitDown");
            eq("B3-1b-e", "写入 payload 带 carNum", seen.length ? seen[0].carNum : "<none>", "ABC-123");
        })();

        // ---- B3-3b：showDetailStatus 命中态文案与未命中态样式 ----
        (function caseShowStatus() {
            const maps = A.buildStatusTextMaps({});
            const btns = {};
            SIX.forEach(function (st) {
                const meta = maps.btns[st];
                const el = new El("a", { "class": "menu-btn statusBtn " + meta.actionClass, id: meta.id });
                const span = new El("span", {});
                el.children.push(span);
                span.parent = el;
                registerEl(state, el, meta.id);
                btns[st] = el;
            });
            S.__state.carList = [{ carNum: "ABC-123", status: "noRes" }];
            const settings = { noResourceHotKey: "n" };
            const r = A.showDetailStatus({ jq: $, carNum: "ABC-123", settings: settings });
            eq("B3-3b-a", "showDetailStatus 命中当前状态", r.current, "noRes");
            eq("B3-3b-b", "命中按钮 span 文案 = textMap + 热键显示",
                btns.noRes.children[0].textValue, "🔎 已标记暂无资源 (n)");
            const otherCss = btns.favorite.cssCalls.length ? btns.favorite.cssCalls[0] : null;
            eq("B3-3b-c", "未命中按钮透明度 0.35（基线 L4068-4073）", otherCss ? otherCss.opacity : "<none>", "0.35");
        })();

        // ---- M 段：内存负对照（变异后必须变红）----
        (function caseMutations() {
            const muts = [
                {
                    id: "M-1", name: "把 textMap 两新态文案改错", expectFail: "B3-3-text1",
                    apply: function (t) { return t.replace("⏳ 已标记待下载", "⏳ 待下载"); }
                },
                {
                    id: "M-2", name: "把标注写入 actionType 写死", expectFail: "B3-1-waitDown",
                    apply: function (t) { return t.replace(/actionType:\s*status/, 'actionType: "filter"'); }
                },
                {
                    id: "M-3", name: "从热键键名表里删掉 noRes 键位", expectFail: "B3-3-keys",
                    apply: function (t) { return t.replace(/noRes:\s*"noResourceHotKey"/, ""); }
                }
            ];
            const z21t = Z21.text;
            muts.forEach(function (m) {
                let red = false;
                try {
                    const mutated = m.apply(z21t);
                    const menv = evalZones({ z21: mutated });
                    const MS = menv.sandbox;
                    if (m.expectFail === "B3-3-text1") {
                        const maps = MA.buildStatusTextMaps({});
                        if (maps.textMap.waitDown !== "⏳ 已标记待下载") red = true;
                    } else if (m.expectFail === "B3-1-waitDown") {
                        const p = MA.buildStatusActionPayload({ status: "waitDown", carNum: "ABC-123" });
                        if (!p || p.actionType !== "waitDown") red = true;
                    } else if (m.expectFail === "B3-3-keys") {
                        const maps = MA.buildStatusTextMaps({});
                        if (!maps.keys || !maps.keys.noRes) red = true;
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
    console.log("\n结果：存在 FAIL —— 入口一致性层门禁不满足。");
    process.exit(1);
}
console.log("\n结果：全部断言通过（无 FAIL）。");
process.exit(0);
