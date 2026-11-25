#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * verify_phase1_sixstate_toolbox.js —— T23 B3-2.2 实现门（卡片下拉 / 点击委托 / 列表页功能按钮）
 *
 * 为什么需要这个门（captain 常设规矩：门缺失时先建门再写码）：
 *   033 §10 的 B2/B3 验收判据只点名了 render / entry / hotkey 三个门，
 *   但 B3-2.2 的新行为（卡片 tool-box 插入、委托 class→status 路由、列表页功能按钮）
 *   **没有任何门覆盖** → 本脚本补齐这一段，避免「写完码靠肉眼验收」。
 *
 * 用法：
 *   node tests/verify_phase1_sixstate_toolbox.js                              （常驻段；未武装时行为段 SKIP）
 *   JAVMT_T23_TOOLBOX_READY=1 node tests/verify_phase1_sixstate_toolbox.js     （行为段武装）
 *   JAVMT_SRC=<绝对路径> node tests/verify_phase1_sixstate_toolbox.js          （负对照用副本）
 *
 * 零第三方依赖（fs / path / vm）。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(ROOT, "src", "JAV-MultiTag.user.js");
const READY = process.env.JAVMT_T23_TOOLBOX_READY === "1";

const SRC_TEXT = fs.readFileSync(SRC, "utf8");

let pass = 0;
const failures = [];
const skips = [];

function check(id, name, ok, detail) {
    if (ok) {
        pass++;
        console.log("  [PASS] " + id + " " + name);
    } else {
        failures.push({ id: id, name: name, detail: detail });
        console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : ""));
    }
}
function eq(id, name, actual, expected) {
    const ok = actual === expected;
    check(id, name, ok, "期望 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual));
}
function skip(id, name, reason) {
    skips.push({ id: id, name: name, reason: reason });
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}
function section(title) { console.log("\n" + title); }

// ---------------------------------------------------------------------------
// 1. 区段定位（与 verify_phase1_sixstate_render.js 同口径）
// ---------------------------------------------------------------------------
// 086/F2：必须识别 `[Z04 追加]` 这类「追加段」标记，否则追加段会被并进上一个区的切片。
// 曾因不识别导致 zoneRegion("Z24") 吞入 [Z04 追加] 段（内含 TOAST_WINDOW_MS 的导出，
// 定义却在 Z04 内），沙箱求值 Z24 时抛 ReferenceError，B 段后续整片断言从未执行（PASS 30 而非 89）。
// 注意副作用：追加段会以与原区相同的 id 重复出现；本门只用 Z10/Z19/Z20/Z21/Z24，故无影响，
// 但**不要照搬到依赖 zoneOfLine 做区归属的脚本**。
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})(?:\s+追加)?\]/g;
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
    let n = 0, m;
    while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}
const SITE_SELECTOR_LITERALS = /"\.tags"|"\.item-tag"|"\.photo-info"|"\.masonry"|"\.movie-list"|"\.tabs"|"#mag-submit-show"/g;
/** 去掉注释（// 行注释与 /* *\/ 块注释），用于「只查代码不查注释」的判定。 */
function stripLineComments(text) {
    return String(text == null ? "" : text)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .split(/\r?\n/)
        .map(function (line) {
            const at = line.indexOf("//");
            return at >= 0 ? line.slice(0, at) : line;
        })
        .join("\n");
}

// ---------------------------------------------------------------------------
// 2. 最小 DOM / HTML 解析 / jQuery 替身
// ---------------------------------------------------------------------------
function makeNode(tag, cls, attrs) {
    const a = attrs || {};
    const clsSet = new Set(String(cls || "").split(/\s+/).filter(Boolean));
    if (a.class) {
        String(a.class).split(/\s+/).filter(Boolean).forEach(function (c) { clsSet.add(c); });
    }
    return {
        tag: tag, classes: clsSet, attrs: a, children: [], parent: null, style: {}, text: "", rawHtml: ""
    };
}
function addChild(parent, child) { child.parent = parent; parent.children.push(child); return child; }
function insertSiblings(ref, nodes, before) {
    if (!ref || !ref.parent) return;
    const parent = ref.parent;
    const at = parent.children.indexOf(ref);
    if (at < 0) return;
    const pos = before ? at : at + 1;
    nodes.forEach(function (n, i) {
        n.parent = parent;
        parent.children.splice(pos + i, 0, n);
    });
}
function walk(node, fn) {
    for (let i = 0; i < node.children.length; i++) { fn(node.children[i]); walk(node.children[i], fn); }
}
function parseCompound(tok) {
    const c = { tag: null, classes: [], id: null };
    String(tok).split(/(?=[.#])/).forEach(function (p) {
        if (!p) return;
        if (p.charAt(0) === ".") c.classes.push(p.slice(1));
        else if (p.charAt(0) === "#") c.id = p.slice(1);
        else c.tag = p.toLowerCase();
    });
    return c;
}
/** 选择器 → 组数组；组内空白 = 后代组合，组间逗号 = 或。 */
function parseSel(sel) {
    return String(sel).split(",").map(function (part) {
        return part.trim().split(/\s+/).filter(Boolean).map(parseCompound);
    }).filter(function (g) { return g.length; });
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
function matchChain(node, compounds) {
    let cur = node;
    for (let i = compounds.length - 1; i >= 0; i--) {
        if (i === compounds.length - 1) {
            if (!matchCompound(cur, compounds[i])) return false;
        } else {
            const p = findAncestorMatching(cur, compounds[i]);
            if (!p) return false;
            cur = p;
        }
    }
    return true;
}
function matchAny(node, groups) {
    for (let i = 0; i < groups.length; i++) { if (matchChain(node, groups[i])) return true; }
    return false;
}
/** 极简 HTML 解析（够用即可）：标签 + 属性 + 文本，忽略注释与自闭合细节。 */
function parseAttrs(attrStr) {
    const attrs = {};
    const re = /([a-zA-Z][\w-]*)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(attrStr)) !== null) attrs[m[1]] = m[2];
    return attrs;
}
function parseHtml(html) {
    const roots = [];
    const stack = [];
    const re = /<\/?([a-zA-Z][\w-]*)((?:\s[^>]*?)?)\/?>|([^<]+)/g;
    let m;
    while ((m = re.exec(String(html == null ? "" : html))) !== null) {
        const tag = m[1];
        const attrStr = m[2] || "";
        const text = m[3];
        if (text !== undefined) {
            if (stack.length) stack[stack.length - 1].text += text.trim();
            continue;
        }
        if (!tag) continue;
        if (m[0].charAt(1) === "/") { stack.pop(); continue; }
        const node = makeNode(tag, "", parseAttrs(attrStr));
        if (stack.length) addChild(stack[stack.length - 1], node);
        else roots.push(node);
        if (!/\/>$/.test(m[0])) stack.push(node);
    }
    return roots;
}
function W(nodes) { this.nodes = nodes || []; this.length = this.nodes.length; this.handlers = []; }
W.prototype.find = function (sel) {
    const groups = parseSel(sel);
    const out = [];
    this.nodes.forEach(function (scope) {
        walk(scope, function (n) { if (matchAny(n, groups)) out.push(n); });
    });
    return new W(out);
};
W.prototype.each = function (fn) { this.nodes.forEach(function (n, i) { fn.call(n, i, n); }); return this; };
W.prototype.attr = function (k, v) {
    if (arguments.length === 1) {
        if (!this.length) return undefined;
        if (k === "class") return Array.from(this.nodes[0].classes).join(" ");
        return this.nodes[0].attrs[k];
    }
    this.nodes.forEach(function (n) {
        if (k === "class") {
            n.classes = new Set(String(v).split(/\s+/).filter(Boolean));
            n.attrs.class = String(v);
            return;
        }
        n.attrs[k] = v;
    });
    return this;
};
W.prototype.removeAttr = function (k) {
    this.nodes.forEach(function (n) { delete n.attrs[k]; });
    return this;
};
W.prototype.css = function (k, v) {
    if (arguments.length === 1) return this.length ? this.nodes[0].style[k] : undefined;
    this.nodes.forEach(function (n) { n.style[k] = v; });
    return this;
};
W.prototype.children = function () {
    const out = [];
    this.nodes.forEach(function (n) { out.push.apply(out, n.children); });
    return new W(out);
};
W.prototype.hide = function () { this.nodes.forEach(function (n) { n.style.display = "none"; }); return this; };
W.prototype.show = function () { this.nodes.forEach(function (n) { delete n.style.display; }); return this; };
W.prototype.remove = function () {
    this.nodes.forEach(function (n) {
        const p = n.parent; if (!p) return;
        const at = p.children.indexOf(n);
        if (at >= 0) p.children.splice(at, 1);
        n.parent = null;
    });
    return this;
};
W.prototype.append = function (html) {
    const nodes = parseHtml(html);
    this.nodes.forEach(function (n) { nodes.forEach(function (c) { addChild(n, c); }); });
    return this;
};
W.prototype.prepend = function (html) {
    const nodes = parseHtml(html);
    this.nodes.forEach(function (n) {
        nodes.slice().reverse().forEach(function (c) { c.parent = n; n.children.unshift(c); });
    });
    return this;
};
W.prototype.after = function (html) {
    const nodes = parseHtml(html);
    this.nodes.forEach(function (n) { insertSiblings(n, nodes, false); });
    return this;
};
W.prototype.before = function (html) {
    const nodes = parseHtml(html);
    this.nodes.forEach(function (n) { insertSiblings(n, nodes, true); });
    return this;
};
W.prototype.parent = function () {
    const out = [];
    this.nodes.forEach(function (n) { if (n.parent) out.push(n.parent); });
    return new W(out);
};
W.prototype.text = function (v) {
    if (arguments.length === 0) return this.length ? this.nodes[0].text : "";
    this.nodes.forEach(function (n) { n.text = String(v); });
    return this;
};
W.prototype.first = function () { return new W(this.length ? [this.nodes[0]] : []); };
W.prototype.closest = function (sel) {
    const groups = parseSel(sel);
    const out = [];
    this.nodes.forEach(function (n) {
        let p = n;
        while (p) { if (matchAny(p, groups)) { out.push(p); break; } p = p.parent; }
    });
    return new W(out);
};
W.prototype.on = function (type, selOrFn, fn) {
    const handler = typeof selOrFn === "function" ? selOrFn : fn;
    const selector = typeof selOrFn === "function" ? null : selOrFn;
    this.handlers.push({ type: type, selector: selector, handler: handler });
    // 直接绑定（无 selector）要记到节点上：真实 jQuery 里 $(el).on("click") 只在该元素上生效，
    // 触发时按「目标节点自身及其祖先」冒泡找（替身原本把这类绑定丢掉了 → B-5 点不到按钮）。
    if (!selector) {
        this.nodes.forEach(function (n) {
            if (!n.__direct) n.__direct = [];
            n.__direct.push({ type: type, handler: handler });
        });
    }
    return this;
};
W.prototype.html = function () { return this; };
/** 触发登记在案的委托：type + 选择器；事件 target 取指定节点。 */
W.prototype.trigger = function (type, targetNode) {
    this.handlers.forEach(function (h) {
        if (h.type !== type) return;
        if (!h.selector) { h.handler.call(this, { target: targetNode, preventDefault: function () { } }); return; }
        const groups = parseSel(h.selector);
        if (matchAny(targetNode, groups)) {
            h.handler.call(this, { target: targetNode, preventDefault: function () { } });
        }
    }, this);
    // 直接绑定（$(el).on("click")）沿祖先链冒泡
    let p = targetNode;
    while (p) {
        (p.__direct || []).forEach(function (d) {
            if (d.type === type) d.handler.call(this, { target: targetNode, preventDefault: function () { } });
        }, this);
        p = p.parent;
    }
    return this;
};

function makeDom(root) {
    const docW = new W([root]);
    const $ = function (sel) {
        if (sel && sel.__isDocRef) return docW;
        if (sel instanceof W) return sel;
        if (sel && typeof sel === "object") return new W([sel]);
        const groups = parseSel(sel);
        const out = [];
        walk(root, function (n) { if (matchAny(n, groups)) out.push(n); });
        return new W(out);
    };
    $.docW = docW;
    return $;
}
function findByClass(node, cls) {
    const out = [];
    walk(node, function (n) { if (n.classes.has(cls)) out.push(n); });
    return out;
}
function countByClass(node, cls) { return findByClass(node, cls).length; }

// ---------------------------------------------------------------------------
// 3. 沙箱：求值 Z10 + Z19 + Z20 + Z21 + Z24（真实源码）
// ---------------------------------------------------------------------------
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
    const pick = function (id) { const r = zoneRegion(id); return r ? r.text : ""; };
    const parts = {
        z10: ov.z10 !== undefined ? ov.z10 : pick("Z10"),
        z19: ov.z19 !== undefined ? ov.z19 : pick("Z19"),
        z20: ov.z20 !== undefined ? ov.z20 : pick("Z20"),
        z21: ov.z21 !== undefined ? ov.z21 : pick("Z21"),
        z24: ov.z24 !== undefined ? ov.z24 : pick("Z24")
    };
    const root = makeNode("body", "", {});
    const $ = makeDom(root);
    const state = {
        adapter: JAVDB_ADAPTER,
        carList: [],
        settings: {},
        href: "https://javdb.com/",
        written: [],
        opened: [],
        confirm: true
    };
    const docRef = { __isDocRef: true, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
    const sandbox = {
        console: { log: function () {}, error: function () {}, warn: function () {} },
        STATUS_RANK: { filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1 },
        window: {
            location: { href: state.href },
            confirm: function () { return state.confirm; },
            open: function (url) { state.opened.push(String(url)); return null; }
        },
        document: docRef,
        __state: state,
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
                title: "",
                publishTime: node && node.attrs["data-publish"] ? node.attrs["data-publish"] : ""
            };
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    ["z10", "z19", "z20", "z21", "z24"].forEach(function (k) {
        if (!parts[k]) throw new Error("缺少区段源码：" + k);
        vm.runInContext(parts[k], sandbox, { filename: k.toUpperCase() + ".js" });
    });
    const EXPORTS = [
        "SIX_STATE_STATUS", "SIX_STATE_TAG_STYLES", "STATUS_ACTION_CLASSES",
        "STATUS_ACTION_DISPATCH", "STATUS_ACTION_LABELS", "STATUS_TOOLBOX_VARIANTS",
        "STATUS_TOOLBOX_MENU_ORDER", "STATUS_LIST_BUTTON_MOUNTS",
        "buildToolBoxHtml", "buildToolBoxMenuItemHtml", "insertCardToolBox",
        "bindCardStatusDelegation", "buildListPageButtonsHtml", "mountListPageButtons",
        "bindListPageButtons", "openFavoriteWindows", "openWaitCheckWindows",
        "registerStatusActionDispatcher", "resolveStatusActionDispatcher",
        "runListPageMainChain", "shouldSkipToolBoxInsert", "resolveToolBoxMount",
        "registerStatusWriter", "resolveStatusWriteEntry", "dispatchStatusAction",
        "applyStatusAction", "buildStatusActionPayload", "mountListPageUi"
    ];
    const exported = {};
    EXPORTS.forEach(function (n) {
        const expr = "(typeof " + n + ' === "undefined" ? undefined : ' + n + ")";
        exported[n] = vm.runInContext(expr, sandbox);
    });
    return { sandbox: sandbox, state: state, $: $, root: root, api: exported };
}

function buildCard(carNum, mountKind, extra) {
    const card = makeNode("div", "item", {
        "data-car": carNum, "data-movie-id": "m-" + carNum, "data-url": "https://x/" + carNum
    });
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
    if (adapter.id === "javdb") addChild(root, makeNode("div", "main-tabs", {}));
    const box = addChild(root, makeNode("div", String(adapter.selectors.boxSelector).replace(/^\./, ""), {}));
    cards.forEach(function (c) { addChild(box, c); });
    return { root: root, box: box };
}

// ---------------------------------------------------------------------------
// S 段：常驻源码结构断言
// ---------------------------------------------------------------------------
section("S 常驻源码结构断言（随时跑；区序 / 红线 / 字面量 / 接线点）");

const Z10 = zoneRegion("Z10");
const Z19 = zoneRegion("Z19");
const Z20 = zoneRegion("Z20");
const Z21 = zoneRegion("Z21");
const Z24 = zoneRegion("Z24");
const Z13 = zoneRegion("Z13");
const z19t = Z19 ? Z19.text : "";
const z20t = Z20 ? Z20.text : "";
const z13t = Z13 ? Z13.text : "";
// 「只查代码不查注释」的 Z20 切片（S-17b / S-25 用；注释里提到符号名不算调用）。
const z20CodeOnly = stripLineComments(z20t);

check("S-1", "Z20 区存在", !!Z20, "未找到 // ==== [Z20] ==== 区段");
check("S-2", "Z20 区头标注归属 ui-eng",
    !!Z20 && /归属：ui-eng/.test(Z20.text.split("\n").slice(0, 4).join("\n")), "Z20 区头未见「归属：ui-eng」");

const orderIds = zones().map(function (z) { return z.id; });
check("S-3", "区序：Z19 < Z20 < Z21 < Z24 < Z13（Z13 恒最后）",
    orderIds.indexOf("Z19") >= 0 && orderIds.indexOf("Z20") > orderIds.indexOf("Z19")
    && orderIds.indexOf("Z21") > orderIds.indexOf("Z20")
    && orderIds.indexOf("Z24") > orderIds.indexOf("Z21")
    && orderIds.indexOf("Z13") > orderIds.indexOf("Z24")
    && orderIds[orderIds.length - 1] === "Z13",
    "实际区序：" + orderIds.join(" > "));

eq("S-4", "I4：Z20 段内 0 次直接写 car_list.status", count(z20t, /car_list\.status\s*=/), 0);
eq("S-5", "I4：Z20 段内 0 次写库调用（saveCar/updateCarInfo/removeCar）",
    count(z20t, /(saveCar|updateCarInfo|removeCar)\s*\(/), 0);
eq("S-6", "站点选择器字面量不进 Z20（挂载点只由适配器声明 / Z19 常量表）",
    count(z20t, SITE_SELECTOR_LITERALS), 0);
eq("S-7", "W2/I11：buildStatusTagHtml 全工程唯一定义", count(SRC_TEXT, /function buildStatusTagHtml/), 1);
eq("S-8", "W2/I11：唯一一定义在 Z19 内", count(z19t, /function buildStatusTagHtml/), 1);
eq("S-9", "Z20 内无第二份 buildStatusTagHtml", count(z20t, /function buildStatusTagHtml/), 0);

check("S-10", "Z20 有卡片 tool-box 模板构建器（buildToolBoxHtml）",
    /function buildToolBoxHtml/.test(z20t), "Z20 内未找到 buildToolBoxHtml");
check("S-11", "Z20 用 Z10 的 resolveToolBoxMount 解析 tool-box 挂载点（不自己选点）",
    /resolveToolBoxMount\s*\(/.test(z20t), "Z20 内未调用 resolveToolBoxMount");
check("S-12", "Z20 用 Z19 的 STATUS_ACTION_CLASSES 做菜单 class（不写死 class 名）",
    /STATUS_ACTION_CLASSES/.test(z20t), "Z20 内未引用 STATUS_ACTION_CLASSES");
// S-13 的判定口径：只查「把六态 action class 写死进 class 属性」这种写法。
// 为什么不是简单搜字面量：基线 L5843 的列表页功能按钮 id 就是 `waitDownBtn`
// （与新增的 waitDown 态 action class 同名），那是基线原样的 id，不是 action class 写死。
eq("S-13", "Z20 内 0 次把六态 action class 写死进 class 属性",
    count(z20t, /class="[^"]*\b(filterBtn|favoriteBtn|hasDownBtn|hasWatchBtn|waitDownBtn|noResBtn)\b/), 0);
eq("S-13b", "Z20 内 waitDownBtn 只以基线按钮 id 形式出现（基线 L5843 原样，非 action class 写死）",
    count(z20t, /["']waitDownBtn["']/), 1);
check("S-14", "Z20 用 Z19 的 STATUS_ACTION_DISPATCH 做 class→status 路由",
    /STATUS_ACTION_DISPATCH/.test(z20t), "Z20 内未引用 STATUS_ACTION_DISPATCH");
check("S-15", "Z19 提供 tool-box 站点差异表（STATUS_TOOLBOX_VARIANTS）",
    /STATUS_TOOLBOX_VARIANTS/.test(z19t), "Z19 内未找到 STATUS_TOOLBOX_VARIANTS");
check("S-16", "Z19 提供列表页功能按钮挂载表（STATUS_LIST_BUTTON_MOUNTS）",
    /STATUS_LIST_BUTTON_MOUNTS/.test(z19t), "Z19 内未找到 STATUS_LIST_BUTTON_MOUNTS");
eq("S-17", "Z20 内 0 次 const $ 本地遮蔽（TDZ 风险：初始化器里引用自身会抛 ReferenceError）",
    count(z20t, /const\s+\$\s*=/), 0);
eq("S-17b", "Z20 内 0 次 typeof $ 自引用（TDZ 真实运行路径，captain m01802 裁定①）",
    count(z20CodeOnly, /\btypeof\s+\$(?![A-Za-z0-9_$])/), 0);
check("S-17c", "Z20 用 resolvePageJq 取句柄（不自己声明 jQuery 绑定）",
    count(z20t, /resolvePageJq\s*\(/) >= 5, "resolvePageJq 调用数=" + count(z20t, /resolvePageJq\s*\(/));
check("S-18", "Z20 有防重判据 A（卡片作用域已有 .tool-box 即跳过）",
    /\.find\("\.tool-box"\)\.length > 0/.test(z20t), "Z20 内未找到判据 A");
check("S-19", "Z20 有防重判据 B（javbus 含 .avatar-box 即跳过）",
    /\.find\("\.avatar-box"\)\.length > 0/.test(z20t), "Z20 内未找到判据 B");
const aIdx = z20t.indexOf('.find(".tool-box")');
const bIdx = z20t.indexOf('.find(".avatar-box")');
check("S-20", "判据顺序：A 在 B 之前（基线 L8097 → L8100 不可调换）",
    aIdx >= 0 && bIdx >= 0 && aIdx < bIdx, "A@" + aIdx + " B@" + bIdx);

const uiCallHits = count(SRC_TEXT, /mountListPageUi\s*\(/);
check("S-21", "列表页 UI 装配入口 mountListPageUi 在 src 内有真实调用点（不止定义）",
    uiCallHits >= 2, "mountListPageUi( 出现 " + uiCallHits + " 次（应 ≥2：定义 + 调用）");
check("S-22", "真实调用点在 Z13 启动引导区内（captain 指定接线点）",
    /mountListPageUi\s*\(/.test(z13t), "Z13 内未找到 mountListPageUi 调用");
const chainHits = count(SRC_TEXT, /runListPageMainChain\s*\(/);
check("S-23", "runListPageMainChain 在 src 内有真实调用点（不止定义）",
    chainHits >= 2, "runListPageMainChain( 出现 " + chainHits + " 次（应 ≥2：定义 + 调用）");
check("S-24", "Z20 内不出现新增 @require（layer 弹层必须自建轻量实现）",
    !/layui-layer/.test(SRC_TEXT), "src 内出现 layui-layer 字样（本批次禁止新增外部依赖）");
// S-25 的判定口径：只查「真正调用」dispatchStatusAction，
// 注释里提到这个名字不算调用（Z20 的注释在解释「由 Z13 注册 Z24 的派发器」）。
eq("S-25", "Z20 内不直接调用 Z24 的 dispatchStatusAction（改走 dispatcher 注入点）",
    count(z20CodeOnly, /dispatchStatusAction\s*\(/), 0);
check("S-26", "Z13 bootstrap 里注册了标注动作派发器（裁定②：注入点必须真有人注册）",
    /registerStatusActionDispatcher\s*\(\s*dispatchStatusAction\s*\)/.test(z13t),
    "Z13 内未找到 registerStatusActionDispatcher(dispatchStatusAction)");
check("S-27", "Z20 提供派发器注入点与读取口（register/resolve 各 1 个定义）",
    count(z20t, /function registerStatusActionDispatcher\s*\(/) === 1
    && count(z20t, /function resolveStatusActionDispatcher\s*\(/) === 1,
    "注入点定义数不符");
// ---------------------------------------------------------------------------
// B 段：行为断言（gate 武装后执行）
// ---------------------------------------------------------------------------
section("B 行为断言（gate 武装后执行；卡片下拉 / 委托路由 / 列表页功能按钮）");
if (!READY) {
    skip("B-GATE", "B 段全部行为断言",
        "未设 JAVMT_T23_TOOLBOX_READY=1（B3-2.2 行为门未武装）；设 gate 后自动激活");
} else if (!Z20) {
    check("B-GATE", "Z20 区存在", false, "未找到 Z20 区段，无法武装行为门");
} else {
    let env = null;
    try {
        env = evalZones();
    } catch (e) {
        check("B-GATE", "Z10+Z19+Z20+Z21+Z24 沙箱求值", false, String(e && e.message ? e.message : e));
    }

    if (env) {
        const A = env.api;

        // ---- B-0：真实运行路径（captain m01802 裁定①：不传参调用不许抛 ReferenceError）----
        (function caseRealPath() {
            let thrown = null;
            let r = null;
            try {
                r = A.runListPageMainChain();
            } catch (e) {
                thrown = e;
            }
            check("B-0-a", "runListPageMainChain() 不传参调用不抛错（TDZ 真实路径）",
                thrown === null, thrown ? String(thrown && thrown.message ? thrown.message : thrown) : "");
            check("B-0-b", "不传参调用返回 {ok:false, reason:no-jquery}（沙箱无 globalThis.jQuery）",
                !!r && r.ok === false && r.reason === "no-jquery", JSON.stringify(r));
            check("B-0-c", "resolveStatusActionDispatcher() 初始为 null（未注册不假装成功）",
                A.resolveStatusActionDispatcher() === null,
                "初始值=" + String(A.resolveStatusActionDispatcher()));
            A.registerStatusActionDispatcher(A.dispatchStatusAction);
            check("B-0-d", "注册后 resolveStatusActionDispatcher() 不是 null（裁定②接线证据）",
                typeof A.resolveStatusActionDispatcher() === "function",
                "注册后仍为 " + String(A.resolveStatusActionDispatcher()));
            A.registerStatusActionDispatcher(null);
        })();
        const S = env.state;
        const SIX = ["filter", "favorite", "hasDown", "hasWatch", "waitDown", "noRes"];

        // ---- B-1：卡片 tool-box 插入一次；二次插入被防重判据 A 挡住 ----
        (function caseToolBoxInsert() {
            const card = buildCard("A-001", "tags");
            const page = buildListPage(JAVDB_ADAPTER, [card]);
            const $ = makeDom(page.root);
            S.adapter = JAVDB_ADAPTER;
            const r1 = A.insertCardToolBox($(card), "javdb");
            eq("B-1-a", "首次插入 tool-box 成功", r1, true);
            eq("B-1-b", "卡片内 .tool-box 恒为 1", countByClass(card, "tool-box"), 1);
            const r2 = A.insertCardToolBox($(card), "javdb");
            eq("B-1-c", "二次插入被防重判据 A 挡下", r2, false);
            eq("B-1-d", "二次插入后 .tool-box 仍为 1", countByClass(card, "tool-box"), 1);
        })();

        // ---- B-2：javbus 含 .avatar-box 的卡片跳过（判据 B）----
        (function caseAvatarGuard() {
            const card = buildCard("A-002", "photo-info", { avatarBox: true });
            const page = buildListPage(JAVBUS_ADAPTER, [card]);
            const $ = makeDom(page.root);
            S.adapter = JAVBUS_ADAPTER;
            const r = A.insertCardToolBox($(card), "javbus");
            eq("B-2-a", "javbus 头像卡不插 tool-box（判据 B）", r, false);
            eq("B-2-b", "javbus 头像卡内 .tool-box 为 0", countByClass(card, "tool-box"), 0);
        })();

        // ---- B-3：菜单六态条目 + class/颜色/文案取自 Z19 ----
        (function caseMenuItems() {
            const html = A.buildToolBoxHtml("javdb");
            const items = html.match(/data-status="[^"]+"/g) || [];
            eq("B-3-a", "下拉菜单含六态条目", items.length, 6);
            SIX.forEach(function (st) {
                check("B-3-b-" + st, "菜单含 " + st + " 条目", html.indexOf('data-status="' + st + '"') >= 0, "未找到 " + st);
            });
            const cls = (html.match(/class="menu-btn ([a-zA-Z]+)"/g) || []).map(function (s) {
                return s.replace(/class="menu-btn /, "").replace(/"/, "");
            }).sort();
            const expect = SIX.map(function (st) { return A.STATUS_ACTION_CLASSES[st]; }).sort();
            eq("B-3-c", "菜单 class 集合 === Z19 STATUS_ACTION_CLASSES", cls.join(","), expect.join(","));
            const style = A.SIX_STATE_TAG_STYLES;
            SIX.forEach(function (st) {
                check("B-3-d-" + st, "菜单 " + st + " 颜色取自 Z19 样式表（" + style[st].color + "）",
                    html.indexOf("background-color:" + style[st].color) >= 0, "未找到 " + style[st].color);
            });
            const labels = A.STATUS_ACTION_LABELS;
            SIX.forEach(function (st) {
                check("B-3-e-" + st, "菜单 " + st + " 文案取自 Z19 按钮文案表",
                    html.indexOf(labels[st]) >= 0, "未找到 " + labels[st]);
            });
            const busHtml = A.buildToolBoxHtml("javbus");
            check("B-3-f", "javbus 模板走 Z19 站点差异表（容器样式不同）",
                busHtml !== html, "javbus 与 javdb 模板完全相同（未查站点差异表）");
        })();

        // ---- B-4：委托路由 class→status→写入口（端到端）----
        (function caseDelegation() {
            const card = buildCard("B-002", "tags");
            const page = buildListPage(JAVDB_ADAPTER, [card]);
            const $ = makeDom(page.root);
            S.adapter = JAVDB_ADAPTER;
            S.carList = [];
            S.written = [];
            A.registerStatusWriter(function (payload) { S.written.push(payload); });
            A.registerStatusActionDispatcher(A.dispatchStatusAction);
            const ok = A.bindCardStatusDelegation({ jq: $ });
            check("B-4-a", "委托绑定成功", ok === true, "bindCardStatusDelegation 返回 " + ok);
            A.insertCardToolBox($(card), "javdb");
            const menu = findByClass(card, "menu-btn");
            check("B-4-b", "卡片内存在菜单项节点", menu.length > 0, "未找到 .menu-btn 节点");
            if (!menu.length) return;
            const target = menu[0];
            $.docW.trigger("click", target);
            eq("B-4-c", "点击后写入一条记录", S.written.length, 1);
            if (S.written.length) {
                // 期望值不能写死 "filter"：菜单顺序按基线 L8098 原样（已观看 → 已下载 → 收藏 → 屏蔽 → 待下载 → 暂无资源），
                // DOM 里第一个 .menu-btn 是 hasWatch。正确口径 = 被点节点自己的 action class 路由出来的 status。
                const clickedClass = Array.from(target.classes).filter(function (c) {
                    return Object.prototype.hasOwnProperty.call(A.STATUS_ACTION_DISPATCH, c);
                })[0] || "";
                const expectStatus = A.STATUS_ACTION_DISPATCH[clickedClass] || "";
                eq("B-4-d", "写入 actionType = 被点菜单项对应 status", S.written[0].actionType, expectStatus);
                check("B-4-d2", "被点菜单项的 actionType 落在六态值域内",
                    SIX.indexOf(S.written[0].actionType) >= 0, "actionType=" + S.written[0].actionType);
                eq("B-4-e", "写入带 carNum", S.written[0].carNum, "B-002");
            }
            const dispatch = A.STATUS_ACTION_DISPATCH;
            SIX.forEach(function (st) {
                eq("B-4-f-" + st, "class→status 路由：" + A.STATUS_ACTION_CLASSES[st] + " → " + st,
                    dispatch[A.STATUS_ACTION_CLASSES[st]], st);
            });
        })();

        // ---- B-5：列表页功能按钮（打开待鉴定 / 打开已收藏）----
        (function caseListButtons() {
            const cards = [buildCard("C-003", "tags")];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.adapter = JAVDB_ADAPTER;
            S.carList = [
                // 真实 car_list 记录带 url（基线 openFavorite 用 item.url 开窗），夹具必须补上，
                // 否则「无 url → 不开窗」是数据缺失，不是实现缺陷。
                { carNum: "C-003", status: "favorite", createDate: 10, url: "https://x/C-003" },
                { carNum: "D-004", status: "favorite", createDate: 20, url: "https://x/D-004" },
                { carNum: "E-005", status: "filter", createDate: 30, url: "https://x/E-005" }
            ];
            S.opened = [];
            const html = A.buildListPageButtonsHtml({});
            check("B-5-a", "按钮组含「打开待鉴定」", html.indexOf('id="waitCheckBtn"') >= 0, "未找到 #waitCheckBtn");
            check("B-5-b", "按钮组含「打开已收藏」", html.indexOf('id="waitDownBtn"') >= 0, "未找到 #waitDownBtn");
            check("B-5-c", "按钮颜色沿用基线（#56c938 / #2caac0）",
                html.indexOf("#56c938") >= 0 && html.indexOf("#2caac0") >= 0, "基线颜色未沿用");
            const mounted = A.mountListPageButtons({ jq: $, site: "javdb", settings: {} });
            check("B-5-d", "按钮组挂载成功（javdb）", mounted === true, "mountListPageButtons 返回 " + mounted);
            const btn = findByClass(page.root, "main-tab-btn");
            check("B-5-e", "页面上出现功能按钮节点", btn.length >= 2, "实际 " + btn.length + " 个");
            const bound = A.bindListPageButtons({ jq: $, settings: { waitCheckCount: 5 } });
            check("B-5-f", "按钮事件绑定成功", bound === true, "bindListPageButtons 返回 " + bound);
            const down = findByClass(page.root, "menu-btn").filter(function (n) { return n.attrs.id === "waitDownBtn"; });
            if (down.length) {
                $.docW.trigger("click", down[0]);
                eq("B-5-g", "点「打开已收藏」按 status=favorite 过滤后开窗", S.opened.length, 2);
                check("B-5-h", "开窗 URL 指向已收藏条目", String(S.opened[0] || "").indexOf("C-003") >= 0
                    || String(S.opened[0] || "").indexOf("D-004") >= 0, "URL=" + S.opened[0]);
            } else {
                check("B-5-g", "点「打开已收藏」按钮节点存在", false, "未找到 #waitDownBtn 节点");
            }
        })();

        // ---- B-6：列表页 UI 装配跑两次后卡片内 .tool-box 仍恒为 1 ----
        (function caseMountUi() {
            const cards = [buildCard("E-005", "tags"), buildCard("F-006", "tags")];
            const page = buildListPage(JAVDB_ADAPTER, cards);
            const $ = makeDom(page.root);
            S.adapter = JAVDB_ADAPTER;
            S.carList = [{ carNum: "E-005", status: "filter" }];
            S.settings = {};
            const r = A.mountListPageUi({ jq: $ });
            check("B-6-a", "列表页 UI 装配成功", r && r.ok === true, "返回 " + JSON.stringify(r));
            eq("B-6-b", "装配后卡片 1 内 .tool-box 为 1", countByClass(cards[0], "tool-box"), 1);
            eq("B-6-c", "装配后卡片 2 内 .tool-box 为 1", countByClass(cards[1], "tool-box"), 1);
            A.mountListPageUi({ jq: $ });
            eq("B-6-d", "装配跑两次后卡片内 .tool-box 仍为 1", countByClass(cards[0], "tool-box"), 1);
            eq("B-6-e", "装配跑两次后卡片 2 内 .tool-box 仍为 1", countByClass(cards[1], "tool-box"), 1);
        })();

        // ---- M 段：内存负对照（变异后必须变红）----
        (function caseMutations() {
            const muts = [
                {
                    id: "M-1", name: "去掉防重判据 A（卡片内已有 .tool-box 不跳过）", expectFail: "B-1-c",
                    apply: function (t) {
                        return t.replace(/if \(\$box\.find\("\.tool-box"\)\.length > 0\) return true;/, "");
                    }
                },
                {
                    id: "M-2", name: "把菜单 class 写死成固定值", expectFail: "B-3-c",
                    apply: function (t) {
                        // 变异目标必须是 Z20 真实写法：const actionClass = STATUS_ACTION_CLASSES[status];
                        return t.replace(/const actionClass = STATUS_ACTION_CLASSES\[status\];/,
                            "const actionClass = \"fixedBtn\";");
                    }
                },
                {
                    id: "M-3", name: "把委托路由写死成 filter", expectFail: "B-4-f",
                    apply: function (t) {
                        // 变异目标必须是 Z20 真实写法：const status = STATUS_ACTION_DISPATCH[actionClass];
                        return t.replace(/const status = STATUS_ACTION_DISPATCH\[actionClass\];/,
                            "const status = \"filter\";");
                    }
                }
            ];
            muts.forEach(function (m) {
                let red = false;
                try {
                    const mutated = m.apply(Z20.text);
                    const menv = evalZones({ z20: mutated });
                    const MA = menv.api;
                    if (m.expectFail === "B-1-c") {
                        const card = buildCard("A-001", "tags");
                        const page = buildListPage(JAVDB_ADAPTER, [card]);
                        const $ = makeDom(page.root);
                        MA.insertCardToolBox($(card), "javdb");
                        const again = MA.insertCardToolBox($(card), "javdb");
                        if (again === true) red = true;
                    } else if (m.expectFail === "B-3-c") {
                        const html = MA.buildToolBoxHtml("javdb");
                        const cls = (html.match(/class="menu-btn ([a-zA-Z]+)"/g) || []).map(function (s) {
                            return s.replace(/class="menu-btn /, "").replace(/"/, "");
                        });
                        const expect = ["filter", "favorite", "hasDown", "hasWatch", "waitDown", "noRes"]
                            .map(function (st) { return MA.STATUS_ACTION_CLASSES[st]; }).sort();
                        if (cls.slice().sort().join(",") !== expect.join(",")) red = true;
                    } else if (m.expectFail === "B-4-f") {
                        // 变异在 Z20 的路由行上，所以红不红要看「点 favoriteBtn 写出的 status」，
                        // 不能去看 Z19 的 STATUS_ACTION_DISPATCH（那表没被变异，必然还绿）。
                        const card = buildCard("M-003", "tags");
                        const page = buildListPage(JAVDB_ADAPTER, [card]);
                        const $ = makeDom(page.root);
                        MA.registerStatusWriter(function (payload) {
                            menv.state.written.push(payload);
                        });
                        MA.registerStatusActionDispatcher(MA.dispatchStatusAction);
                        MA.bindCardStatusDelegation({ jq: $ });
                        MA.insertCardToolBox($(card), "javdb");
                        const menu = findByClass(card, "menu-btn").filter(function (n) {
                            return n.classes.has("favoriteBtn");
                        });
                        if (menu.length) {
                            $.docW.trigger("click", menu[0]);
                            const written = menv.state.written || [];
                            const at = written.length - 1;
                            if (at >= 0 && written[at].actionType !== "favorite") red = true;
                        } else {
                            red = true;
                        }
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
console.log("PASS：" + pass + "  FAIL：" + failures.length + "  SKIP：" + skips.length
    + "  （gate=" + (READY ? "ARMED" : "OFF") + "）");
if (skips.length) {
    console.log("\n跳过明细（待激活）：");
    skips.forEach(function (s, i) { console.log("  " + (i + 1) + ". [" + s.id + "] " + s.name + "  原因=" + s.reason); });
}
if (failures.length) {
    console.log("\n失败清单：");
    failures.forEach(function (f) { console.log("  - [" + f.id + "] " + f.name + (f.detail ? "  -> " + f.detail : "")); });
    console.log("\n结果：存在 FAIL —— B3-2.2 卡片下拉/委托/功能按钮门禁不满足。");
    process.exit(1);
}
console.log("\n结果：全部断言通过（无 FAIL）。");
process.exit(0);
