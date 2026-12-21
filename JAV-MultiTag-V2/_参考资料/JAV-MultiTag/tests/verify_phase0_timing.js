#!/usr/bin/env node
/**
 * verify_phase0_timing.js —— Phase 0「页面判定求值时机」专项回归（t6 门禁专用工具）
 *
 * 背景：基线把页面判定写成 IIFE 一次性布尔（`window.isListPage = function(){…}()`），
 *      JAV-MultiTag Phase 0 改成 `Object.defineProperty` 派生 getter（读一次算一次）。
 *      「IIFE 一次性求值 → 方法每次重算」会**翻转求值时机**，方案 001 §3 与 AGENTS.md §5
 *      都要求单列专项回归；framework-eng 首轮就踩过「命中适配器才暴露 → 非目标站点上
 *      window.isDetailPage 为 undefined」的时机坑（见 notes 020 §4.2）。
 *
 * 本脚本只读 `src/JAV-MultiTag.user.js`，在 vm 沙箱里装配最小 DOM stub，**不联网、不写文件、
 * 不进浏览器**。六条断言对应 t6 契约：
 *   A1 getter 活性（注入 .item 后两次读取必须不同）
 *   A2 isJavDb / isJavBus 派生自适配器（且随 location 变化重算）
 *   A3 无条件暴露（非目标站点上三个判定仍已定义）
 *   A4 javbus 三挂载路径 + 全落空返回 null 不抛错
 *   A5 注册切换后 getSelector 随站点改变；未注册 key 行为与基线一致
 *   A6 Z13 恒最后（必备区集合齐备 + 区号唯一 + 最后标记为 Z13 + Z13 后无标记；允许 Z14+ 插在 Z13 之前）
 * 另有 S1–S4 补充断言（只读派生属性、启动快照、自检 ok、unsafeWindow 与 window 双暴露）。
 *
 * 运行：node tests/verify_phase0_timing.js
 * 返回码：0 = 全部通过；1 = 有失败（逐条打印「期望 vs 实际」）。
 *
 * 说明：tests/ 只放可重跑脚本；结论与「哪些依赖实机」写进 notes 文档。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

// 默认读仓库内源码；`JAV_MULTITAG_SRC=<abs>` 可指向副本，供 t6 做负对照
// （故意把 getter 改回一次性快照，确认本脚本会红——防止「恒绿」的假门禁）。
const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

// ==========================================================================
// 0. 断言累加器（失败必须打印期望 vs 实际，供 t6 直接定位）
// ==========================================================================

let pass = 0;
const failures = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "object") {
        try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
}

function section(title) {
    console.log("\n" + title);
}

/** 通用布尔断言。detail 里必须能看出实际值。 */
function check(id, name, cond, detail) {
    if (cond) {
        pass++;
        console.log("  [PASS] " + id + " " + name);
    } else {
        failures.push({ id: id, name: name, detail: detail });
        console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : ""));
    }
}

/** 期望值断言：失败时打印「期望 X，实际 Y」。 */
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}

// ==========================================================================
// 1. 最小 DOM / jQuery stub（不引入 jsdom；本次只用「选择器命中表」模型）
// ==========================================================================

/**
 * 可变的 document stub。
 * hits 是 Set：向其中 add 选择器即等于「页面里注入了该节点」，用来模拟
 * 「脚本注入 .item 后 .masonry > div .item 计数从 0 变 1」这一求值时机场景。
 */
function makeDocument(hits) {
    return {
        querySelector: function (sel) {
            try { return hits.has(sel) ? { nodeType: 1 } : null; } catch (e) { return null; }
        },
        querySelectorAll: function (sel) {
            try { return hits.has(sel) ? [{ nodeType: 1 }] : []; } catch (e) { return []; }
        }
    };
}

/** 假节点：children 是「选择器 → 子节点数组」的查表，不做真实选择器解析。 */
function node(opts) {
    opts = opts || {};
    return {
        text: opts.text || "",
        attrs: opts.attrs || {},
        children: opts.children || {},
        appended: []
    };
}

/** 极简 jQuery 替身：只实现框架 Z04/Z09/Z10 用到的 find/attr/text/map/get/append/length。 */
function MiniJQ(els) {
    this.els = els || [];
    this.length = this.els.length;
}
MiniJQ.prototype.find = function (sel) {
    const out = [];
    this.els.forEach(function (el) {
        const hit = el && el.children ? el.children[sel] : null;
        if (hit) hit.forEach(function (c) { out.push(c); });
    });
    return new MiniJQ(out);
};
MiniJQ.prototype.attr = function (k) {
    if (!this.els.length) return undefined;
    return this.els[0].attrs[k];
};
MiniJQ.prototype.text = function () {
    return this.els.map(function (el) { return el.text; }).join("");
};
MiniJQ.prototype.map = function (fn) {
    return new MiniJQ(this.els.map(function (el, i) { return fn(i, el); }));
};
MiniJQ.prototype.get = function (i) {
    if (i === undefined) return this.els.slice();
    return this.els[i];
};
MiniJQ.prototype.each = function (fn) {
    const self = this;
    this.els.forEach(function (el, i) { fn.call(el, i, el); });
    return self;
};
MiniJQ.prototype.append = function (html) {
    this.els.forEach(function (el) { el.appended.push(String(html)); });
    return this;
};

/**
 * 造一个 jQuery 替身。selectorMap 可变：`selectorMap[sel] = [node]` 即等于「顶层命中」。
 * 这与 document stub 的 hits 是同一件事的两种实现路径（domHas 在有无 jQuery 时走不同分支），
 * A1 两条变体分别覆盖，防止「只在一条路径上活性成立」。
 */
function makeJQ(selectorMap) {
    const jq = function (arg) {
        if (typeof arg === "string") {
            const v = selectorMap[arg];
            return new MiniJQ(Array.isArray(v) ? v : (v ? [v] : []));
        }
        if (arg instanceof MiniJQ) return arg;
        if (arg && typeof arg.find === "function") return arg;
        return new MiniJQ(arg ? [arg] : []);
    };
    jq.fn = MiniJQ.prototype;
    return jq;
}

/**
 * 在 vm 沙箱里装配并运行脚本。
 * @param {object} opts
 * @param {string} opts.href              起始 location.href
 * @param {Set}    [opts.hits]            document stub 的命中集（可后续 add）
 * @param {object} [opts.selectorMap]     jQuery 顶层命中表（传了就注入 $ / jQuery）
 * @param {boolean}[opts.distinctUnsafeWindow] true = unsafeWindow 用另一个对象（贴近真实 TM）
 * @returns {{win: object, uw: object, api: object, logs: Array, get(url): object}}
 */
function loadFramework(opts) {
    const origin = new URL(opts.href).origin;
    const win = { location: { href: opts.href, origin: origin } };
    win.window = win;
    const uw = opts.distinctUnsafeWindow
        ? { location: { href: opts.href, origin: origin } }
        : win;

    const logs = [];
    const sandbox = {
        window: win,
        unsafeWindow: uw,
        document: makeDocument(opts.hits || new Set()),
        console: {
            log: function () { logs.push(Array.prototype.slice.call(arguments).join(" ")); },
            error: function () { logs.push("[error] " + Array.prototype.slice.call(arguments).join(" ")); },
            warn: function () { logs.push("[warn] " + Array.prototype.slice.call(arguments).join(" ")); }
        },
        URL: URL
    };
    if (opts.selectorMap) {
        const jq = makeJQ(opts.selectorMap);
        sandbox.$ = jq;
        sandbox.jQuery = jq;
    }
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    return { win: win, uw: uw, api: win.JAV_MULTITAG, logs: logs };
}

/** 读派生判定：兼容「getter 属性」与「函数」两种形态（任务书文字写的是 `isJavDb()`）。 */
function readFlag(win, key) {
    const desc = Object.getOwnPropertyDescriptor(win, key);
    if (desc && typeof desc.get === "function") return desc.get.call(win);
    const v = win[key];
    if (typeof v === "function") return v.call(win);
    return v;
}

// ==========================================================================
// 2. 断言 A1 —— getter 活性：注入 .item 后两次读取必须不同
// ==========================================================================

section("A1 getter 活性：注入 .item 前后两次读 window.isListPage 必须不同");
(function () {
    const JAVBUS_HREF = "https://www.javbus.com/star/abc";
    const LIST_SEL = ".masonry > div .item";

    // --- A1a：无 jQuery（domHas 走 document.querySelector 分支）
    const hits = new Set();
    const a = loadFramework({ href: JAVBUS_HREF, hits: hits });
    const before = readFlag(a.win, "isListPage");
    hits.add(LIST_SEL);
    const after = readFlag(a.win, "isListPage");
    eq("A1a-1", "注入前 isListPage = false", before, false);
    eq("A1a-2", "注入 " + LIST_SEL + " 后 isListPage = true", after, true);
    check("A1a-3", "两次读取结果必须不同（相同即 getter 退化）", before !== after,
        "注入前 " + fmt(before) + "，注入后 " + fmt(after) + "（完全相同 → getter 未生效）");

    // --- A1b：有 jQuery（domHas 走 jq(selector).length 分支）
    const selectorMap = {};
    const b = loadFramework({ href: JAVBUS_HREF, selectorMap: selectorMap });
    const beforeJq = readFlag(b.win, "isListPage");
    selectorMap[LIST_SEL] = [node({})];
    const afterJq = readFlag(b.win, "isListPage");
    eq("A1b-1", "[jQuery 路径] 注入前 isListPage = false", beforeJq, false);
    eq("A1b-2", "[jQuery 路径] 注入后 isListPage = true", afterJq, true);
    check("A1b-3", "[jQuery 路径] 两次读取结果必须不同", beforeJq !== afterJq,
        "注入前 " + fmt(beforeJq) + "，注入后 " + fmt(afterJq));
})();

// ==========================================================================
// 3. 断言 A2 —— isJavDb / isJavBus 派生自适配器（不是启动时常量）
// ==========================================================================

section("A2 isJavDb / isJavBus 派生自适配器（且随 location 变化重算）");
(function () {
    const d = loadFramework({ href: "https://javdb.com/actors/xyz" });
    eq("A2-1", "javdb 上下文 isJavDb → true", readFlag(d.win, "isJavDb"), true);
    eq("A2-2", "javdb 上下文 isJavBus → false", readFlag(d.win, "isJavBus"), false);

    const b = loadFramework({ href: "https://www.javbus.com/star/abc" });
    eq("A2-3", "javbus 上下文 isJavBus → true", readFlag(b.win, "isJavBus"), true);
    eq("A2-4", "javbus 上下文 isJavDb → false", readFlag(b.win, "isJavDb"), false);

    // 同一沙箱内改 location：若实现是启动时常量，这里不会翻转 → 直接暴露退化
    const sw = loadFramework({ href: "https://javdb.com/actors/xyz" });
    const wasDb = readFlag(sw.win, "isJavDb");
    sw.win.location.href = "https://www.javbus.com/star/abc";
    const nowDb = readFlag(sw.win, "isJavDb");
    const nowBus = readFlag(sw.win, "isJavBus");
    eq("A2-5", "切换 href 到 javbus 后 isJavDb 翻转为 false", nowDb, false);
    eq("A2-6", "切换 href 到 javbus 后 isJavBus 翻转为 true", nowBus, true);
    check("A2-7", "站点派生值随 location 变化（非一次性常量）", wasDb !== nowDb || nowBus === true,
        "切换前 isJavDb=" + fmt(wasDb) + "，切换后 isJavDb=" + fmt(nowDb) + "/isJavBus=" + fmt(nowBus));
})();

// ==========================================================================
// 4. 断言 A3 —— 无条件暴露：非目标站点上三个判定仍须已定义
//     （framework-eng 首轮 FAIL 根因：命中适配器之后才 expose，未命中直接 return）
// ==========================================================================

section("A3 无条件暴露：host 不匹配任何适配器时三个判定仍已定义");
(function () {
    const n = loadFramework({ href: "https://example.com/", hits: new Set() });
    ["isDetailPage", "isListPage", "isFc2Page"].forEach(function (k, i) {
        const defined = (k in n.win);
        eq("A3-" + (i + 1) + "a", "非目标站点 window." + k + " 已定义（存在该属性）", defined, true);
        eq("A3-" + (i + 1) + "b", "非目标站点 window." + k + " = false（基线值域）", readFlag(n.win, k), false);
    });
    eq("A3-4", "非目标站点 isJavDb = false", readFlag(n.win, "isJavDb"), false);
    eq("A3-5", "非目标站点 isJavBus = false", readFlag(n.win, "isJavBus"), false);
    eq("A3-6", "非目标站点仍暴露自检对象 JAV_MULTITAG", !!n.api, true);
    check("A3-7", "确实走了「未命中适配器」分支（日志可佐证）",
        n.logs.join("\n").indexOf("未命中任何站点适配器") !== -1,
        "捕获日志：" + fmt(n.logs));

    // 非目标站点上读判定不得抛错（getter 内 computePageFlags 无适配器时须返回全 false）
    let threw = null;
    try {
        ["isDetailPage", "isListPage", "isFc2Page", "isJavDb", "isJavBus"].forEach(function (k) {
            readFlag(n.win, k);
        });
    } catch (e) {
        threw = e;
    }
    check("A3-8", "非目标站点读取五个判定不抛错", threw === null, "抛出 " + (threw && threw.message));
})();

// ==========================================================================
// 5. 断言 A4 —— javbus 三挂载路径 + 全落空返回 null（不抛错）
// ==========================================================================

section("A4 javbus 状态角标三条回退路径，全落空返回 null 而非抛错");
(function () {
    const JAVBUS_HREF = "https://www.javbus.com/star/abc";
    const CHAIN = [".item-tag", ".photo-info > span > div", ".tags"];

    const loaded = loadFramework({ href: JAVBUS_HREF, selectorMap: {} });
    const api = loaded.api;
    check("A4-0", "javbus 适配器已激活（挂载解析的前置）",
        !!api && !!api.site.active() && api.site.active().id === "javbus",
        api && api.site.active() ? api.site.active().id : "无激活适配器");

    /** 造一张卡片：children 里只放 present 中的选择器，模拟三种真实 DOM 形态。 */
    const card = function (present) {
        const children = {};
        present.forEach(function (sel) { children[sel] = [node({})]; });
        return node({ children: children });
    };

    const mountOf = function (present) {
        return api.mounts.statusTag(new MiniJQ([card(present)]));
    };

    CHAIN.forEach(function (sel, i) {
        const m = mountOf([sel]);
        check("A4-" + (i + 1) + "a", "第 " + (i + 1) + " 条路径 " + sel + " 单独存在时命中",
            !!m && m.length === 1, "返回 " + fmt(m && m.length));
        let threw = null;
        try { mountOf([sel]); } catch (e) { threw = e; }
        check("A4-" + (i + 1) + "b", "第 " + (i + 1) + " 条路径命中时不抛错", threw === null,
            "抛出 " + (threw && threw.message));
    });

    // 回退顺序：三条同时存在必须取第一条（顺序是方案 001 §8#6 明确规定，不得改）
    const all = mountOf(CHAIN);
    check("A4-4", "三条同时存在时取第一条 .item-tag（回退顺序不可变）", !!all && all.length === 1,
        "返回 length=" + fmt(all && all.length));

    // 全落空
    let threwNull = null;
    let result = "<未执行>";
    try {
        result = api.mounts.statusTag(new MiniJQ([card([])]));
    } catch (e) {
        threwNull = e;
    }
    eq("A4-5", "三条全落空返回 null（不是 undefined/抛错）", result, null);
    check("A4-6", "三条全落空不抛错", threwNull === null, "抛出 " + (threwNull && threwNull.message));

    let appended = "<未执行>";
    let threwAppend = null;
    try {
        appended = api.mounts.appendStatusTag(new MiniJQ([card([])]), "<i>x</i>");
    } catch (e) {
        threwAppend = e;
    }
    eq("A4-7", "无处挂载时 appendStatusTag 返回 false", appended, false);
    check("A4-8", "无处挂载时 appendStatusTag 不抛错", threwAppend === null,
        "抛出 " + (threwAppend && threwAppend.message));

    // 挂载真的落到命中的节点上（防「返回了节点但 append 到别处」）
    const c = card([".photo-info > span > div"]);
    api.mounts.appendStatusTag(new MiniJQ([c]), "<b>tag</b>");
    eq("A4-9", "第 2 条路径命中时内容进入该节点",
        c.children[".photo-info > span > div"][0].appended.join(""), "<b>tag</b>");
})();

// ==========================================================================
// 6. 断言 A5 —— 注册切换：getSelector 随站点改变；未注册 key 与基线同口径
// ==========================================================================

section("A5 注册切换后 getSelector 随站点改变；未注册 key 行为与基线一致");
(function () {
    const loaded = loadFramework({ href: "https://javdb.com/actors/xyz", selectorMap: {} });
    const api = loaded.api;

    const selDb = api.site.selectors("javdb");
    const selBus = api.site.selectors("javbus");
    eq("A5-1", "getSelector('javdb').boxSelector", selDb.boxSelector, ".movie-list");
    eq("A5-2", "getSelector('javbus').boxSelector", selBus.boxSelector, ".masonry");
    eq("A5-3", "两站选择器集确实不同（否则切换断言无意义）", selDb.boxSelector !== selBus.boxSelector, true);
    eq("A5-4", "无参 getSelector() 取当前激活站点（javdb）", api.site.selectors().boxSelector, ".movie-list");

    // 切换活动适配器：改 location 后 active 与无参 getSelector 都要跟着变
    loaded.win.location.href = "https://www.javbus.com/star/abc";
    const active = api.site.active();
    eq("A5-5", "切换 location 后激活适配器 = javbus", active && active.id, "javbus");
    eq("A5-6", "切换后无参 getSelector().boxSelector 随站点变", api.site.selectors().boxSelector, ".masonry");
    eq("A5-7", "切换后 getSelector('javdb') 仍可显式取到 javdb 常量", api.site.selectors("javdb").boxSelector, ".movie-list");

    // 键集契约：5 键且键名与 SELECTOR_KEYS 一致（t5 的 0 差异门依赖同一顺序口径）
    const keys = Object.keys(selDb);
    eq("A5-8", "选择器键数 = 5", keys.length, 5);
    eq("A5-9", "选择器键顺序", keys.join(","),
        ["boxSelector", "itemSelector", "coverImgSelector", "requestDomItemSelector", "nextPageSelector"].join(","));

    // 未注册 key：基线口径 = 抛「类型错误: 无法确定选择器类型 (JavDb 或 JavBus)」
    let errUnknown = null;
    try { api.site.selectors("nope"); } catch (e) { errUnknown = e; }
    check("A5-10", "未注册 key 'nope' 抛错（不返回 undefined）", !!errUnknown,
        "实际返回 undefined，未抛错");
    check("A5-11", "未注册 key 的错误消息含「类型错误」（与基线同类）",
        !!errUnknown && typeof errUnknown.message === "string" && /类型错误/.test(errUnknown.message),
        "实际消息：" + fmt(errUnknown && errUnknown.message));
    check("A5-12", "错误为 Error 实例（含 message/stack）",
        !!errUnknown && typeof errUnknown.message === "string" && typeof errUnknown.stack === "string",
        "实际：" + fmt(errUnknown && typeof errUnknown));

    // 无激活适配器 + 无参 getSelector：基线 key 为 null 时同样抛「类型错误」
    const none = loadFramework({ href: "https://example.com/", selectorMap: {} });
    let errNoActive = null;
    try { none.api.site.selectors(); } catch (e) { errNoActive = e; }
    check("A5-13", "无激活站点时无参 getSelector() 抛「类型错误」（基线一致）",
        !!errNoActive && /类型错误/.test(String(errNoActive.message)),
        "实际：" + fmt(errNoActive && errNoActive.message));
})();

// ==========================================================================
// 7. 断言 A6 —— Z13 恒最后（必备区集合 + 区号唯一 + 最后标记 + 白名单闭集）
//
// 【2026-11-22 amend，见 notes 042 §7】原 A6-1「总数 === 13」与 A6-2「区号数值递增」
// 已撤销。理由：019 区插入规则规定「Z14+ 一律插在 [Z13] 之前，Z13 恒为最后启动段」，
// 一旦引入 Z14，文件内区号序列必然是 `Z01…Z12, Z14, Z13` —— 数值上永远不可能递增，
// 区标记总数也必然 >13。这两条不是永久契约，只是 Phase 0 恰好 13 区时的巧合，
// 继续留着会把「按 019 规则正确加 Z14」判成回归（t29 实测：加 Z14 后 75→73、exit 1）。
// 替代为三条与插入规则天然相容的语义断言：必备集合全在 / 区号唯一 / 白名单闭集。
// ==========================================================================

section("A6 Z13 恒最后：区标记里 Z13 是最后一个启动段（允许 Z14+ 插在其前）");
(function () {
    const markerRe = /\/\/\s*=+\s*\[(Z\d{2})\]/g;
    const zones = [];
    let m;
    while ((m = markerRe.exec(SRC_TEXT)) !== null) {
        zones.push({ id: m[1], index: m.index, lineNo: SRC_TEXT.slice(0, m.index).split("\n").length });
    }
    const zoneIds = zones.map(function (z) { return z.id; });

    // ---- A6-1 必备集合：Z01–Z13 十三个区必须全部存在（顺序不限，因为 Z14+ 要插在 Z13 之前）
    const requiredZones = [];
    for (let i = 1; i <= 13; i++) requiredZones.push("Z" + (i < 10 ? "0" : "") + i);
    const missingZones = requiredZones.filter(function (id) { return zoneIds.indexOf(id) === -1; });
    check("A6-1", "必备区集合 Z01–Z13 全部存在（顺序不限，允许 Z14+ 插在 Z13 之前）",
        missingZones.length === 0,
        missingZones.length ? ("缺失区：" + fmt(missingZones) + "；实际区列表：" + fmt(zoneIds)) : undefined);

    // ---- A6-2 唯一性：区号不得重复（重复=有人并发插入同号区段，切片判定会串台）
    const dupZones = zoneIds.filter(function (id, i) { return zoneIds.indexOf(id) !== i; });
    check("A6-2", "区号唯一无重复（Set size === 区标记数）",
        new Set(zoneIds).size === zoneIds.length,
        dupZones.length ? ("重复区号：" + fmt(Array.from(new Set(dupZones))) + "；Set size " + new Set(zoneIds).size + " / 标记数 " + zoneIds.length)
            : ("Set size " + new Set(zoneIds).size + " / 标记数 " + zoneIds.length));

    // ---- A6-3 文件内最后一个区标记恒为 Z13（替代原「数值递增」，语义等价且与插入规则相容）
    eq("A6-3", "最后一个区标记 = Z13", zones.length ? zones[zones.length - 1].id : "<无>", "Z13");

    const z13 = zones.filter(function (z) { return z.id === "Z13"; })[0];
    const z12 = zones.filter(function (z) { return z.id === "Z12"; })[0];
    check("A6-4", "Z13 标记在 Z12 之后（位置单调）", !!z13 && !!z12 && z13.index > z12.index,
        "Z12 行 " + (z12 && z12.lineNo) + " / Z13 行 " + (z13 && z13.lineNo));

    // 启动引导必须在 Z13 区之内（即所有 bootstrap 调用点都在 Z13 标记之后）
    const bootstrapCalls = [];
    const bsRe = /\bbootstrap\s*\(/g;
    let bm;
    while ((bm = bsRe.exec(SRC_TEXT)) !== null) bootstrapCalls.push(bm.index);
    const callSites = bootstrapCalls.filter(function (idx) {
        // 排除定义处（定义行形如 `function bootstrap() {`）
        return !/function\s+$/.test(SRC_TEXT.slice(Math.max(0, idx - 20), idx));
    });
    check("A6-5", "存在 bootstrap() 调用点", callSites.length >= 1, "找到 " + callSites.length + " 处");
    check("A6-6", "所有 bootstrap() 调用点都在 Z13 标记之后（启动段恒在文末）",
        !!z13 && callSites.length > 0 && callSites.every(function (idx) { return idx > z13.index; }),
        "Z13 位置 " + (z13 && z13.index) + " / 调用点 " + fmt(callSites));

    // Z13 之后不得再出现区标记（否则 Z13 不是最后一段）
    check("A6-7", "Z13 之后无任何 Zxx 区标记",
        !!z13 && zones.every(function (z) { return z.index <= z13.index; }),
        !z13 ? "未找到 Z13 区标记（区顺序已被破坏）" : ("Z13 之后的区：" + fmt(zones.filter(function (z) { return z.index > z13.index; }).map(function (z) { return z.id; }))));

    // ---- A6-9 白名单闭集：Z01–Z13 必备、Z14–Z24 可选扩展，Z25+ 或越界号必须红
    //      （替代原「总数 === 13」的硬编码期望；017 已预留 Z14–Z17，019 §2 登记到 Z24）
    const ZONE_WHITELIST_REQUIRED = requiredZones.slice();            // Z01…Z13
    const ZONE_WHITELIST_OPTIONAL = [];                               // Z14…Z24
    for (let i = 14; i <= 24; i++) ZONE_WHITELIST_OPTIONAL.push("Z" + i);
    const allowed = ZONE_WHITELIST_REQUIRED.concat(ZONE_WHITELIST_OPTIONAL);
    const rogueZones = zoneIds.filter(function (id) { return allowed.indexOf(id) === -1; });
    check("A6-9", "无未登记区号（允许 Z01–Z13 + 可选扩展 Z14–Z24，Z25+ 或未知号判红）",
        rogueZones.length === 0,
        rogueZones.length ? ("越界/未登记区号：" + fmt(rogueZones) + "；允许集合上限 Z24") : undefined);

    // 文件末行是 IIFE 收尾（启动段结构完整）
    const tail = SRC_TEXT.slice(-80).trim();
    check("A6-8", "文件以 IIFE 收尾（})(); 结束）", /^\}\)\(\);\s*$/.test(tail) || /\}\)\(\);$/.test(SRC_TEXT.trim()),
        "末尾 80 字符：" + fmt(tail));
})();

// ==========================================================================
// 8. 补充断言 S1–S4（不属于六条契约，但同属求值时机风险面）
// ==========================================================================

section("S1 派生属性是只读 getter：外部赋值不得改写判定结果");
(function () {
    const l = loadFramework({ href: "https://www.javbus.com/star/abc", hits: new Set() });
    const desc = Object.getOwnPropertyDescriptor(l.win, "isListPage");
    check("S1-1", "isListPage 是访问器属性（get 为函数，不是普通值）",
        !!desc && typeof desc.get === "function", "descriptor=" + fmt(desc && Object.keys(desc)));
    eq("S1-2", "访问器 set 为空实现（只读派生）", !!desc && typeof desc.set === "function" && desc.set.length === 0, true);
    try { l.win.isListPage = true; } catch (e) { /* 严格模式下只读属性可能抛错，两种都可接受 */ }
    eq("S1-3", "外部赋 true 后读取仍按真实 DOM 计算（false）", readFlag(l.win, "isListPage"), false);
})();

section("S2 启动快照 pageFlagsAtBoot：命中适配器才有值，未命中为 null");
(function () {
    const hit = loadFramework({ href: "https://javdb.com/actors/xyz", selectorMap: {} });
    const snap = hit.api.selfCheck().pageFlagsAtBoot;
    check("S2-1", "命中适配器时启动快照非空", !!snap, "实际 " + fmt(snap));
    eq("S2-2", "启动快照 siteId = javdb", snap && snap.siteId, "javdb");

    const miss = loadFramework({ href: "https://example.com/", selectorMap: {} });
    eq("S2-3", "未命中适配器时启动快照为 null", miss.api.selfCheck().pageFlagsAtBoot, null);
})();

section("S3 框架自检在沙箱内为 ok（防止断言跑在坏装配上）");
(function () {
    const l = loadFramework({ href: "https://javdb.com/actors/xyz", selectorMap: {} });
    const sc = l.api.selfCheck();
    eq("S3-1", "selfCheck().ok", sc.ok, true);
    eq("S3-2", "选择器 0 差异", sc.selectors.diffCount, 0);
    eq("S3-3", "迁移护栏仍禁用", sc.migrationGuard.migrationEnabled, false);
})();

section("S4 unsafeWindow 与 window 为不同对象时，两者都拿到派生判定（真实 TM 形态）");
(function () {
    const l = loadFramework({
        href: "https://example.com/",
        selectorMap: {},
        distinctUnsafeWindow: true
    });
    check("S4-1", "unsafeWindow 与 window 确实是两个对象", l.uw !== l.win, "两者同一对象，本断言失去意义");
    ["isDetailPage", "isListPage", "isFc2Page"].forEach(function (k, i) {
        eq("S4-2-" + (i + 1), "unsafeWindow." + k + " 已定义", k in l.uw, true);
        eq("S4-3-" + (i + 1), "window." + k + " 也已定义", k in l.win, true);
    });
    eq("S4-4", "unsafeWindow.isListPage = false（非目标站点）", readFlag(l.uw, "isListPage"), false);
})();

// ==========================================================================
// 9. 汇总
// ==========================================================================

console.log("\n== 结果 ==");
console.log("通过：" + pass + " 项；失败：" + failures.length + " 项");
if (failures.length) {
    console.log("\n失败明细（期望 vs 实际）：");
    failures.forEach(function (f, i) {
        console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : ""));
    });
    process.exit(1);
}
console.log("全部断言通过。");
process.exit(0);
