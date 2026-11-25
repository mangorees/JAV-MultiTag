#!/usr/bin/env node
/**
 * verify_phase1_sixstate_render.js —— T23「列表页主链 Z20」渲染/隐藏/计数门禁断言脚本
 *
 * 依据：notes/V0.01/033 §4 B2（改动 #6–#18）、§7 G5/G6、§10 B2-1…B2-5、§11 I1/I2/I4/I5/I11
 *       / 025 §1.3（六态 shouldHide 口径）、001 §4 L104（角标优先级顺序）
 *       / _参考资料/JAV-JHS/src/JAV-JHS.user.js（基线 L6159-6310：filterMovieList / shouldHide / 角标 / countTable）。
 *
 * 风格：与 tests/verify_phase1_sixstate_order.js、tests/verify_phase1_sixstate_styles.js 一致 ——
 *       零第三方依赖、只用 node 内置 fs/path/vm + 自建最小 DOM/jQuery 替身；
 *       只读源码、不联网、不写业务文件；失败打印「期望 X，实际 Y」；process.exit(有 FAIL ? 1 : 0)。
 *
 * 双模（避免「Z20 未落码就全红」的误报）：
 *   1) A 段（常驻源码结构断言）：随时跑，基线即生效 —— 区序 / I4 / I5 / W2 / 取号唯一入口 / javbus 三级链声明；
 *   2) B 段（行为断言）：由 JAVMT_T23_RENDER_READY=1 武装，用 vm 沙箱求值 Z10+Z19+Z20 三段真实源码，
 *      注入最小 DOM/jQuery 替身与只读 stub，逐条验 B2-1…B2-4。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_render.js                                    # 基线（gate 未武装）
 *   JAVMT_T23_RENDER_READY=1 node tests/verify_phase1_sixstate_render.js           # Z20 落码后武装
 *   JAVMT_SRC=<abs 副本> JAVMT_T23_RENDER_READY=1 node tests/verify_phase1_sixstate_render.js   # 负对照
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
const READY = process.env.JAVMT_T23_RENDER_READY === "1";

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
// 1. 源码区段定位（与 verify_phase1_sixstate_order.js 同口径）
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

// ---------------------------------------------------------------------------
// 2. 最小 DOM / jQuery 替身（仅支撑 Z20 用到的 API）
// ---------------------------------------------------------------------------
function makeNode(tag, cls, attrs) {
    return { tag: tag, classes: new Set(String(cls || "").split(/\s+/).filter(Boolean)), attrs: attrs || {}, children: [], parent: null, style: {}, text: "", rawHtml: "" };
}
function addChild(parent, child) { child.parent = parent; parent.children.push(child); return child; }
function walk(node, fn) {
    for (let i = 0; i < node.children.length; i++) { fn(node.children[i]); walk(node.children[i], fn); }
}
function parseCompound(tok) {
    const c = { tag: null, classes: [], id: null };
    const parts = String(tok).split(/(?=[.#])/);
    parts.forEach(function (p) {
        if (!p) return;
        if (p.charAt(0) === ".") c.classes.push(p.slice(1));
        else if (p.charAt(0) === "#") c.id = p.slice(1);
        else c.tag = p.toLowerCase();
    });
    return c;
}
/** 选择器 → 组数组；组内以空白分隔 = 后代组合，组间以 > 分隔 = 子代组合。 */
function parseSel(sel) {
    const groups = [];
    String(sel).split(">").forEach(function (part) {
        const compounds = part.trim().split(/\s+/).filter(Boolean).map(parseCompound);
        if (compounds.length) groups.push(compounds);
    });
    return groups;
}
function matchCompound(node, c) {
    if (c.tag && String(node.tag).toLowerCase() !== c.tag) return false;
    for (let i = 0; i < c.classes.length; i++) { if (!node.classes.has(c.classes[i])) return false; }
    if (c.id && node.attrs.id !== c.id) return false;
    return true;
}
function findAncestorMatching(node, c) {
    let p = node.parent;
    while (p) { if (matchCompound(p, c)) return p; p = p.parent; }
    return null;
}
/** node 命中 groups（groups 末组的末 compound 匹配 node，其余为祖先链）。 */
function matchChain(node, groups) {
    if (!groups || !groups.length) return false;
    const last = groups[groups.length - 1];
    if (!matchCompound(node, last[last.length - 1])) return false;
    let cur = node;
    for (let i = last.length - 2; i >= 0; i--) {
        const p = findAncestorMatching(cur, last[i]);
        if (!p) return false;
        cur = p;
    }
    for (let g = groups.length - 2; g >= 0; g--) {
        const grp = groups[g];
        const p = findAncestorMatching(cur, grp[grp.length - 1]);
        if (!p) return false;
        cur = p;
        for (let i = grp.length - 2; i >= 0; i--) {
            const q = findAncestorMatching(cur, grp[i]);
            if (!q) return false;
            cur = q;
        }
    }
    return true;
}
function W(nodes) { this.nodes = nodes; this.length = nodes.length; }
W.prototype.find = function (sel) {
    const steps = parseSel(sel); const out = [];
    this.nodes.forEach(function (scope) {
        walk(scope, function (n) { if (matchChain(n, steps)) out.push(n); });
    });
    return new W(out);
};
W.prototype.each = function (fn) { this.nodes.forEach(function (n, i) { fn.call(n, i, n); }); return this; };
W.prototype.attr = function (k, v) {
    if (arguments.length === 1) return this.length ? this.nodes[0].attrs[k] : undefined;
    this.nodes.forEach(function (n) { n.attrs[k] = v; }); return this;
};
W.prototype.removeAttr = function (k) { this.nodes.forEach(function (n) { delete n.attrs[k]; }); return this; };
W.prototype.css = function (k, v) {
    if (arguments.length === 1) return this.length ? this.nodes[0].style[k] : undefined;
    this.nodes.forEach(function (n) { n.style[k] = v; }); return this;
};
W.prototype.children = function () {
    const out = []; this.nodes.forEach(function (n) { out.push.apply(out, n.children); }); return new W(out);
};
W.prototype.hide = function () { this.nodes.forEach(function (n) { n.style.display = "none"; }); return this; };
W.prototype.show = function () { this.nodes.forEach(function (n) { delete n.style.display; }); return this; };
W.prototype.remove = function () {
    this.nodes.forEach(function (n) {
        const p = n.parent; if (!p) return;
        const at = p.children.indexOf(n); if (at >= 0) p.children.splice(at, 1); n.parent = null;
    });
    return this;
};
W.prototype.append = function (html) {
    const raw = String(html == null ? "" : html);
    const tag = /^\s*<a[\s>]/i.test(raw) ? "a" : "span";
    const cls = (raw.match(/class="([^"]*)"/) || [, ""])[1];
    const node = makeNode(tag, cls, {});
    node.rawHtml = raw;
    this.nodes.forEach(function (n) { addChild(n, node); });
    return this;
};
W.prototype.text = function (v) {
    if (arguments.length === 0) return this.length ? this.nodes[0].text : "";
    this.nodes.forEach(function (n) { n.text = String(v); }); return this;
};
W.prototype.first = function () { return new W(this.length ? [this.nodes[0]] : []); };
W.prototype.closest = function (sel) {
    const steps = parseSel(sel); const out = [];
    this.nodes.forEach(function (n) { let p = n; while (p) { if (matchChain(p, steps)) { out.push(p); break; } p = p.parent; } });
    return new W(out);
};
W.prototype.on = function () { return this; };
W.prototype.html = function () { return this; };

function makeDom(root) {
    const $ = function (sel) {
        if (sel instanceof W) return sel;
        if (sel && typeof sel === "object") return new W([sel]);
        const steps = parseSel(sel); const out = [];
        walk(root, function (n) { if (matchChain(n, steps)) out.push(n); });
        return new W(out);
    };
    return $;
}
function badgesIn(node) {
    let n = 0;
    walk(node, function (x) { if (x.classes.has("status-tag")) n++; });
    return n;
}
function findByClass(node, cls) {
    const out = [];
    walk(node, function (x) { if (x.classes.has(cls)) out.push(x); });
    return out;
}

// ---------------------------------------------------------------------------
// 3. 沙箱装配：用 vm 求值 Z10 + Z19 + Z20 真实源码，注入只读 stub
// ---------------------------------------------------------------------------
function realStatusRank() {
    const m = SRC_TEXT.match(/const\s+STATUS_RANK\s*=\s*Object\.freeze\(\s*\{([\s\S]*?)\}\s*\)/);
    if (!m) return { filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1 };
    const rank = {};
    m[1].replace(/([A-Za-z_]\w*)\s*:\s*(\d+)/g, function (_, k, v) { rank[k] = Number(v); return _; });
    return rank;
}

const JAVDB_ADAPTER = {
    id: "javdb",
    selectors: { boxSelector: ".movie-list", itemSelector: ".movie-list .item" },
    mounts: { toolBox: ".tags", statusTagChain: [".tags"] }
};
const JAVBUS_ADAPTER = {
    id: "javbus",
    selectors: { boxSelector: ".masonry", itemSelector: ".masonry .item" },
    mounts: { toolBox: ".photo-info", statusTagChain: [".item-tag", ".photo-info > span > div", ".tags"] }
};

function evalZones(overrides) {
    const ov = overrides || {};
    const z10 = ov.z10 !== undefined ? ov.z10 : (zoneRegion("Z10") || { text: "" }).text;
    const z19 = ov.z19 !== undefined ? ov.z19 : (zoneRegion("Z19") || { text: "" }).text;
    const z20 = ov.z20 !== undefined ? ov.z20 : (zoneRegion("Z20") || { text: "" }).text;
    const root = makeNode("body", "", {});
    const $ = makeDom(root);
    const sandbox = {
        console: { log: function () {}, error: function () {}, warn: function () {} },
        STATUS_RANK: realStatusRank(),
        __state: { adapter: JAVDB_ADAPTER, carList: [], settings: {}, href: "https://javdb.com/" },
        logInfo: function () {},
        logError: function () {},
        hasJQuery: function () { return true; },
        currentHref: function () { return sandbox.__state.href; },
        readFromAsyncStore: function (source, key) {
            if (key === "car_list") return sandbox.__state.carList;
            if (key === "setting") return sandbox.__state.settings;
            return undefined;
        },
        getActiveSiteAdapter: function () { return sandbox.__state.adapter; },
        getBoxCarInfo: function ($box) {
            const node = $box && $box.nodes ? $box.nodes[0] : null;
            return {
                movieId: node && node.attrs["data-movie-id"] ? node.attrs["data-movie-id"] : "",
                carNum: node && node.attrs["data-car"] ? node.attrs["data-car"] : "",
                url: node && node.attrs["data-url"] ? node.attrs["data-url"] : "",
                aHref: "",
                title: node && node.attrs["data-title"] ? node.attrs["data-title"] : "",
                publishTime: node && node.attrs["data-publish"] ? node.attrs["data-publish"] : ""
            };
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    ["z10", "z19", "z20"].forEach(function (k) {
        const text = k === "z10" ? z10 : (k === "z19" ? z19 : z20);
        if (!text) throw new Error("缺少区段源码：" + k);
        vm.runInContext(text, sandbox, { filename: k.toUpperCase() + ".js" });
    });
    return { sandbox: sandbox, $: $, root: root };
}

function buildCard(carNum, mountKind, extra) {
    const card = makeNode("div", "item", { "data-car": carNum, "data-movie-id": "m-" + carNum, "data-url": "https://x/" + carNum });
    const ex = extra || {};
    if (mountKind === "tags") addChild(card, makeNode("div", "tags", {}));
    if (mountKind === "item-tag") addChild(card, makeNode("div", "item-tag", {}));
    if (mountKind === "photo-info") {
        const pi = makeNode("div", "photo-info", {});
        const sp = addChild(pi, makeNode("span", "", {}));
        addChild(sp, makeNode("div", "", {}));
        addChild(card, pi);
    }
    if (ex.toolBox) addChild(card, makeNode("div", "tool-box", {}));
    if (ex.avatarBox) addChild(card, makeNode("div", "avatar-box", {}));
    return card;
}
function buildListPage(adapter, cards) {
    const root = makeNode("body", "", {});
    const box = addChild(root, makeNode("div", adapter.selectors.boxSelector.replace(/^\./, ""), {}));
    cards.forEach(function (c) { addChild(box, c); });
    const btn = addChild(root, makeNode("button", "", { id: "waitDownBtn" }));
    addChild(btn, makeNode("span", "", {}));
    return { root: root, box: box, btn: btn };
}

// ---------------------------------------------------------------------------
// A 段：常驻源码结构断言（随时跑）
// ---------------------------------------------------------------------------
section("A 常驻结构断言（随时跑；区序 / I4 / I5 / W2 / 取号入口 / javbus 三级链）");
const z10r = zoneRegion("Z10");
const z19r = zoneRegion("Z19");
const z20r = zoneRegion("Z20");
const zs = zones();
const zIdx = {};
zs.forEach(function (z) { zIdx[z.id] = z.index; });

check("A-1", "Z20 区存在（033 §4 B2）", !!z20r, "未找到 // ==== [Z20] ==== 区段");
check("A-2", "区序：Z19 < Z20 < Z13（Z13 恒最后）",
    !!zIdx.Z19 && !!zIdx.Z20 && !!zIdx.Z13 && zIdx.Z19 < zIdx.Z20 && zIdx.Z20 < zIdx.Z13,
    "实际 index：" + JSON.stringify({ Z19: zIdx.Z19, Z20: zIdx.Z20, Z13: zIdx.Z13 }));
check("A-3", "Z20 归属标记含 ui-eng", !!z20r && /归属：ui-eng/.test(z20r.text.split("\n").slice(0, 4).join("\n")),
    "Z20 区头未见「归属：ui-eng」");

const z10t = z10r ? z10r.text : "";
eq("A-4", "I4：Z10 段内 0 次写 car_list.status", count(z10t, /car_list\.status/), 0);
eq("A-5", "I4：Z10 段内 0 次 saveCar/updateCarInfo/removeCar(", count(z10t, /(saveCar|updateCarInfo|removeCar)\(/), 0);
eq("A-6", "I5：Z10 段内 0 次 .hide()/.remove()/.css('display')", count(z10t, /\.hide\(\)|\.remove\(\)|\.css\('display'/), 0);
eq("A-7", "I5：Z10 段内 0 次 .sort(", count(z10t, /\.sort\(/), 0);

const z19t = z19r ? z19r.text : "";
const z20t = z20r ? z20r.text : "";
eq("A-8", "W2/I11：buildStatusTagHtml 全工程唯一定义（I11）", count(SRC_TEXT, /function buildStatusTagHtml/), 1);
eq("A-9", "W2/I11：唯一一定义在 Z19 内", count(z19t, /function buildStatusTagHtml/), 1);
eq("A-10", "W2/I11：Z10 内无第二份定义", count(z10t, /function buildStatusTagHtml/), 0);
eq("A-11", "W2/I11：Z20 内无第二份定义（必须调用 Z19）", count(z20t, /function buildStatusTagHtml/), 0);
check("A-12", "Z20 调用 Z19 的 buildStatusTagHtml（渲染唯一来源）", /buildStatusTagHtml\s*\(/.test(z20t), "Z20 内未调用 buildStatusTagHtml");
check("A-13", "Z20 调用 Z19 的 resolveStatusTagStyle（状态判定唯一来源）", /resolveStatusTagStyle\s*\(/.test(z20t), "Z20 内未调用 resolveStatusTagStyle");
check("A-14", "I1：Z20 取号走 Z09 getBoxCarInfo（调用 ≥1）", count(z20t, /getBoxCarInfo\s*\(/) >= 1, "Z20 内未调用 getBoxCarInfo");
eq("A-15", "I1：Z20 内无自解析番号的选择器字面量（video-title/date/strong）",
    count(z20t, /video-title|dateTagSelector|carNumHolderSelector/), 0);
eq("A-16", "Z20 内无任何站点选择器字面量（挂载点只由适配器声明）",
    count(z20t, /"\.tags"|"\.item-tag"|"\.photo-info"|"\.masonry"|"\.movie-list"/), 0);
check("A-17", "Z20 用 Z10 的 appendStatusTag 挂载（不自己选挂载点）", /appendStatusTag\s*\(/.test(z20t), "Z20 内未调用 appendStatusTag");
eq("A-18", "Z20 内 0 次直接写 car_list.status（只读路径）", count(z20t, /car_list\.status\s*=/), 0);
eq("A-19", "Z20 内 0 次 saveCar/updateCarInfo/removeCar(", count(z20t, /(saveCar|updateCarInfo|removeCar)\(/), 0);

const z06r = zoneRegion("Z06");
const z06t = z06r ? z06r.text : "";
check("A-20", "javbus 适配器声明三级挂载链（.item-tag → .photo-info > span > div → .tags）",
    /statusTagChain:\s*\[\s*"\.item-tag"\s*,\s*"\.photo-info > span > div"\s*,\s*"\.tags"\s*\]/.test(z06t),
    "Z06 内未见三级 statusTagChain 声明");
check("A-21", "javdb 适配器声明 .tags 挂载", /statusTagChain:\s*\[\s*"\.tags"\s*\]/.test(zoneRegion("Z05") ? zoneRegion("Z05").text : ""),
    "Z05 内未见 .tags statusTagChain 声明");

// tool-box 防重判据（基线 L8097 + L8100，顺序不可调换）
const skipIdx = z20t.indexOf("function shouldSkipToolBoxInsert");
if (skipIdx < 0) {
    check("A-22", "Z20 内有 tool-box 防重判据函数", false, "未找到 shouldSkipToolBoxInsert");
} else {
    const seg = z20t.slice(skipIdx, skipIdx + 600);
    const aAt = seg.indexOf('.find(".tool-box")');
    const bAt = seg.indexOf('.find(".avatar-box")');
    check("A-22", "防重判据 A：卡片作用域已有任意 .tool-box 即整块跳过", aAt >= 0, "未找到判据 A");
    check("A-23", "防重判据 B：javbus 含 .avatar-box 则 return", bAt >= 0, "未找到判据 B");
    check("A-24", "判据顺序：A 在 B 之前（基线 L8097 → L8100 不可调换）", aAt >= 0 && bAt >= 0 && aAt < bAt,
        "A@" + aAt + " B@" + bAt);
}

// ---------------------------------------------------------------------------
// B 段：行为断言（gate 武装后用 vm 求值真实源码执行）
// ---------------------------------------------------------------------------
section("B 行为断言（gate 武装后执行；B2-1…B2-4）");
if (!READY) {
    skip("B-GATE", "B 段全部行为断言", "未设 JAVMT_T23_RENDER_READY=1（Z20 行为门未武装）；设 gate 后自动激活");
} else if (!z20r) {
    check("B-GATE", "Z20 区存在", false, "未找到 Z20 区段，无法武装行为门");
} else {
    let env = null;
    try {
        env = evalZones();
    } catch (e) {
        check("B-GATE", "Z10+Z19+Z20 沙箱求值", false, String(e && e.message ? e.message : e));
    }

    if (env) {
        const S = env.sandbox;
        const api = env.$;

        // ---- B2-1：javdb 六态角标各渲染 1 枚 + countTable 两行 ----
        (function caseJavdb() {
            const cards = [
                buildCard("A-001", "tags"),
                buildCard("B-002", "tags"),
                buildCard("C-003", "tags")
            ];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.__state.adapter = JAVDB_ADAPTER;
            S.__state.carList = [
                { carNum: "A-001", status: "filter" },
                { carNum: "B-002", status: "favorite" },
                { carNum: "C-003", status: "waitDown" }
            ];
            S.__state.settings = {};
            S.__state.href = "https://javdb.com/";
            const r = S.runListPageMainChain({ jq: $ });
            eq("B2-1-a", "javdb：主链执行成功", r.ok, true);
            eq("B2-1-b", "javdb：处理 3 张卡片", r.cards, 3);
            eq("B2-1-c", "javdb：角标渲染 3 枚", r.badges, 3);
            cards.forEach(function (c, i) {
                eq("B2-1-d" + (i + 1), "javdb 卡片 " + (i + 1) + " 内 .status-tag 恒为 1", badgesIn(c), 1);
                const tags = findByClass(c, "tags");
                eq("B2-1-e" + (i + 1), "javdb 卡片 " + (i + 1) + " 角标挂在 .tags 内", tags.length ? badgesIn(tags[0]) : 0, 1);
            });
            eq("B2-1-f", "计数器：屏蔽单番号 = 1", r.counters.currentPageFilterCount, 1);
            eq("B2-1-g", "计数器：收藏 = 1", r.counters.currentPageFavoriteCount, 1);
            eq("B2-1-h", "计数器：待下载 = 1（新 countKey）", r.counters.currentPageWaitDownCount, 1);
            eq("B2-1-i", "计数器：总数 = 3", r.counters.currentPageTotalCount, 3);
        })();

        // ---- B2-3：countTable 出现「待下载」「暂无资源」两行 ----
        (function caseCountTable() {
            const cards = [buildCard("A-001", "tags"), buildCard("D-004", "tags")];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.__state.adapter = JAVDB_ADAPTER;
            S.__state.carList = [
                { carNum: "A-001", status: "noRes" },
                { carNum: "D-004", status: "waitDown" }
            ];
            S.__state.settings = {};
            const r = S.runListPageMainChain({ jq: $ });
            check("B2-3-a", "countTable 出现「待下载」行", r.countTableHtml.indexOf("待下载") !== -1, r.countTableHtml);
            check("B2-3-b", "countTable 出现「暂无资源」行", r.countTableHtml.indexOf("暂无资源") !== -1, r.countTableHtml);
            eq("B2-3-c", "暂无资源计数 = 1", r.counters.currentPageNoResourceCount, 1);
            eq("B2-3-d", "待下载计数 = 1", r.counters.currentPageWaitDownCount, 1);
        })();

        // ---- B2-1：javbus 三级挂载链全覆盖 ----
        (function caseJavbusChain() {
            const cards = [
                buildCard("A-001", "item-tag"),
                buildCard("B-002", "photo-info"),
                buildCard("C-003", "tags")
            ];
            const page = buildListPage(JAVBUS_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.__state.adapter = JAVBUS_ADAPTER;
            S.__state.carList = [
                { carNum: "A-001", status: "filter" },
                { carNum: "B-002", status: "favorite" },
                { carNum: "C-003", status: "hasDown" }
            ];
            S.__state.settings = {};
            const r = S.runListPageMainChain({ jq: $ });
            eq("B2-1-j", "javbus：主链执行成功", r.ok, true);
            eq("B2-1-k", "javbus：角标渲染 3 枚", r.badges, 3);
            const tagOf = function (card) { return findByClass(card, "item-tag"); };
            const piOf = function (card) { return findByClass(card, "photo-info"); };
            const tagsOf = function (card) { return findByClass(card, "tags"); };
            eq("B2-1-l", "javbus 链路① .item-tag 命中并挂 1 枚", tagOf(cards[0]).length ? badgesIn(tagOf(cards[0])[0]) : 0, 1);
            eq("B2-1-m", "javbus 链路② .photo-info > span > div 命中并挂 1 枚",
                piOf(cards[1]).length ? badgesIn(piOf(cards[1])[0].children[0].children[0]) : 0, 1);
            eq("B2-1-n", "javbus 链路③ .tags 命中并挂 1 枚", tagsOf(cards[2]).length ? badgesIn(tagsOf(cards[2])[0]) : 0, 1);
            cards.forEach(function (c, i) {
                eq("B2-1-o" + (i + 1), "javbus 卡片 " + (i + 1) + " 内 .status-tag 恒为 1", badgesIn(c), 1);
            });
        })();

        // ---- B2-4：重渲染不出现两枚角标（先 remove 再 append） ----
        (function caseRerender() {
            const cards = [buildCard("A-001", "tags")];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.__state.adapter = JAVDB_ADAPTER;
            S.__state.carList = [{ carNum: "A-001", status: "filter" }];
            S.__state.settings = {};
            S.runListPageMainChain({ jq: $ });
            S.runListPageMainChain({ jq: $ });
            eq("B2-4-a", "连续渲染两次后卡片内 .status-tag 仍为 1", badgesIn(cards[0]), 1);
            const tags = findByClass(cards[0], "tags");
            eq("B2-4-b", "连续渲染两次后 .tags 内 .status-tag 仍为 1", tags.length ? badgesIn(tags[0]) : 0, 1);
        })();

        // ---- B2-2：两新态不进基线布尔链，各自开关；showAllItem 兜底 ----
        (function caseShouldHide() {
            // 卡片 1 = waitDown（受「显示待下载条目」开关控制）；卡片 2 = favorite（基线默认 showFavoriteItem=yes → 不隐藏）
            const cards = [buildCard("C-003", "tags"), buildCard("B-002", "tags")];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.__state.adapter = JAVDB_ADAPTER;
            S.__state.carList = [
                { carNum: "C-003", status: "waitDown" },
                { carNum: "B-002", status: "favorite" }
            ];
            S.__state.settings = { showWaitDownItem: "no" };
            S.runListPageMainChain({ jq: $ });
            eq("B2-2-a", "关「显示待下载条目」→ 待下载卡片被隐藏", cards[0].attrs["data-hide"], "yes");
            eq("B2-2-b", "关「显示待下载条目」→ 非待下载卡片不隐藏", cards[1].attrs["data-hide"], undefined);
            eq("B2-2-c", "待下载卡片隐藏态为 display:none", cards[0].style.display, "none");

            const page2 = buildListPage(JAVDB_ADAPTER, [buildCard("C-003", "tags"), buildCard("A-001", "tags")]);
            const $2 = makeDom(page2.root);
            const cards2 = findByClass(page2.box, "item");
            S.__state.settings = { showWaitDownItem: "no", showAllItem: "yes" };
            S.runListPageMainChain({ jq: $2 });
            eq("B2-2-d", "showAllItem 兜底：待下载卡片不再隐藏", cards2[0].attrs["data-hide"], undefined);
            eq("B2-2-e", "showAllItem 兜底：待下载卡片恢复显示", cards2[0].style.display, undefined);

            // 两新态不得进入基线布尔链（基线六项 OR 中无 waitDown/noRes 项）
            const hideNoRes = S.resolveShouldHide({ waitDown: false, noRes: true }, S.normalizeListSettings({}));
            eq("B2-2-f", "两新态不进基线布尔链：默认开关下 noRes 卡片不隐藏", hideNoRes, false);
            const hideWait = S.resolveShouldHide({ waitDown: true, noRes: false }, S.normalizeListSettings({}));
            eq("B2-2-g", "两新态不进基线布尔链：默认开关下 waitDown 卡片不隐藏", hideWait, false);
            const hideFilter = S.resolveShouldHide({ filter: true }, S.normalizeListSettings({}));
            eq("B2-2-h", "基线布尔链保留：filter 默认开关下被隐藏", hideFilter, true);
        })();

        // ---- tool-box 防重判据行为 ----
        (function caseToolBoxGuard() {
            const withBox = buildCard("X-001", "tags", { toolBox: true });
            const withAvatar = buildCard("X-002", "tags", { avatarBox: true });
            const plain = buildCard("X-003", "tags");
            const $ = makeDom(makeNode("body", "", {}));
            eq("B-G1-a", "判据 A：卡片内已有 .tool-box → 跳过插入", S.shouldSkipToolBoxInsert($(withBox), "javdb"), true);
            eq("B-G1-b", "判据 B：javbus 含 .avatar-box → 跳过插入", S.shouldSkipToolBoxInsert($(withAvatar), "javbus"), true);
            eq("B-G1-c", "javdb 含 .avatar-box 不触发判据 B", S.shouldSkipToolBoxInsert($(withAvatar), "javdb"), false);
            eq("B-G1-d", "普通卡片不跳过", S.shouldSkipToolBoxInsert($(plain), "javdb"), false);
        })();

        // ---- 状态优先级（单值模型，001 §4 L104 序） ----
        (function casePriority() {
            eq("B-P-a", "filter 与 favorite 同时命中 → 取 filter", S.resolveCardStatus({ filter: true, favorite: true }), "filter");
            eq("B-P-b", "noRes 与 hasDown 同时命中 → 取 noRes", S.resolveCardStatus({ noRes: true, hasDown: true }), "noRes");
            eq("B-P-c", "favorite 与 waitDown 同时命中 → 取 favorite", S.resolveCardStatus({ favorite: true, waitDown: true }), "favorite");
            eq("B-P-d", "无状态 → 空串", S.resolveCardStatus({}), "");
        })();

        // ---- 负对照：证明本门能变红（内存变异，不落盘） ----
        (function caseMutations() {
            const mutations = [
                {
                    id: "M-1", name: "抽掉 renderCardStatusTag 的 .status-tag remove → B2-4 应变红",
                    apply: function (t) { return t.replace('$box.find(".status-tag").remove();', ""); },
                    expectFail: "B2-4-a"
                },
                {
                    id: "M-2", name: "抽掉 shouldHide 的 waitDown 分支 → B2-2-a 应变红",
                    apply: function (t) { return t.replace('if (!shouldHide && s.showWaitDownItem === "no" && f.waitDown) shouldHide = true;', ""); },
                    expectFail: "B2-2-a"
                },
                {
                    id: "M-3", name: "抽掉 countTable 的「暂无资源」行 → B2-3-b 应变红",
                    apply: function (t) { return t.replace('row("暂无资源", "currentPageNoResourceCount", "已下载", "currentPageHasDownCount"),', ""); },
                    expectFail: "B2-3-b"
                }
            ];
            mutations.forEach(function (m) {
                let mutated = null;
                try { mutated = evalZones({ z20: m.apply(z20t) }); } catch (e) { mutated = null; }
                if (!mutated) { check(m.id, m.name, false, "变异后沙箱求值失败"); return; }
                const MS = mutated.sandbox;
                const $m = mutated.$;
                let red = false;
                try {
                    const cards = [buildCard("A-001", "tags"), buildCard("D-004", "tags")];
                    const page = buildListPage(JAVDB_ADAPTER, cards);
                    const $p = makeDom(page.root);
                    MS.__state.adapter = JAVDB_ADAPTER;
                    MS.__state.carList = [
                        { carNum: "A-001", status: "noRes" },
                        { carNum: "D-004", status: "waitDown" }
                    ];
                    MS.__state.settings = { showWaitDownItem: "no" };
                    const r = MS.runListPageMainChain({ jq: $p });
                    const html = r.countTableHtml || "";
                    if (m.expectFail === "B2-3-b" && html.indexOf("暂无资源") === -1) red = true;
                    if (m.expectFail === "B2-2-a" && cards[1].attrs["data-hide"] !== "yes") red = true;
                    if (m.expectFail === "B2-4-a") {
                        const cards2 = [buildCard("A-001", "tags")];
                        const page2 = buildListPage(JAVDB_ADAPTER, cards2);
                        const $p2 = makeDom(page2.root);
                        MS.__state.carList = [{ carNum: "A-001", status: "filter" }];
                        MS.__state.settings = {};
                        MS.runListPageMainChain({ jq: $p2 });
                        MS.runListPageMainChain({ jq: $p2 });
                        if (badgesIn(cards2[0]) !== 1) red = true;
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
    console.log("\n结果：存在 FAIL —— 列表页主链门禁不满足。");
    process.exit(1);
}
console.log("\n结果：全部断言通过（无 FAIL）。");
process.exit(0);
