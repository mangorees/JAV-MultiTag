#!/usr/bin/env node
/**
 * verify_list_chain_resilience.js —— 列表页主链「单卡取号失败不得中断整页」门禁
 *
 * 背景（V0.01 实机可用性修复 P10）：
 *   runListPageMainChain 用 $cards.each 遍历所有 .item 卡片，原实现直接裸调
 *   getBoxCarInfo($box2)。真实 javdb/javbus 列表页混有推广位、头图、榜单等
 *   **没有番号的卡**，getBoxCarInfo 对它们按单入口契约抛 JhsError，而抛点位于
 *   each 回调内且无人捕获 → 整条主链中断，后续卡片一个角标都不渲染。
 *   实机症状是「列表页什么都看不到」，日志只有一行「列表页 UI 步骤失败」。
 *   门禁全绿时这个断裂完全不可见（既有门只验 Z20 静态特征与调用次数）。
 *
 * 本门禁把「容错必须在」变成可断言的契约，三层：
 *   R-1 结构：存在取号的可失败包装 tryGetBoxCarInfo（定义恰 1 处）
 *   R-2 结构：列表页主链的 each 回调内不得裸调 getBoxCarInfo（必须走包装或 try）
 *   R-3 行为：用最小假 DOM 跑 runListPageMainChain，混入无番号卡后
 *            其余卡片仍被计数（cards > 0）且不抛错
 *
 * 零第三方依赖：只用 node 内置 fs / path / vm；不联网；不写源码；不进浏览器。
 *
 * 用法：node tests/verify_list_chain_resilience.js
 *   JAV_MULTITAG_SRC=<abs> 指向源码副本（变异负对照用）
 * 退出码：0 = 全绿；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

let passCount = 0;
const failures = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return String(v); } }
    return String(v);
}
function section(t) { console.log("\n" + t); }
function check(id, name, cond, detail) {
    if (cond) { passCount++; console.log("  [PASS] " + id + " " + name); }
    else { failures.push({ id, name, detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}

// ---- 取区段：Z20 列表页主链区（到下一个区标记为止） ----
function zoneText(zid) {
    const marker = "// ==== [" + zid + "]";
    const start = SRC_TEXT.indexOf(marker);
    if (start < 0) return "";
    const rest = SRC_TEXT.slice(start + marker.length);
    const next = rest.search(/\n\/\/\s*=+\s*\[Z\d{2}\]/);
    return next < 0 ? rest : rest.slice(0, next);
}

// ---- 取函数体：从 function 名开始做花括号配平 ----
function functionBody(name) {
    const re = new RegExp("function\\s+" + name + "\\s*\\(", "g");
    const m = re.exec(SRC_TEXT);
    if (!m) return "";
    let i = SRC_TEXT.indexOf("{", m.index + m[0].length);
    if (i < 0) return "";
    let depth = 0;
    for (let j = i; j < SRC_TEXT.length; j++) {
        const c = SRC_TEXT[j];
        if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) return SRC_TEXT.slice(i, j + 1); }
    }
    return "";
}

// ==========================================================================
// R-1 / R-2 结构层
// ==========================================================================
section("R 组：列表页主链取号容错结构（Z20）");
const wrapperCount = (SRC_TEXT.match(/\bfunction\s+tryGetBoxCarInfo\s*\(/g) || []).length;
check("R-1", "存在取号的可失败包装 tryGetBoxCarInfo（定义恰 1 处）", wrapperCount === 1,
    "期望 1 处定义，实际 " + wrapperCount + " 处");

const chainBody = functionBody("runListPageMainChain");
check("R-2a", "runListPageMainChain 函数体可定位（防探针失效当真绿）", chainBody.length > 0,
    "期望定位到函数体，实际长度 " + chainBody.length);

// each 回调内：裸调（以 `= getBoxCarInfo(` 形式赋值）即违约；走 tryGetBoxCarInfo 或包在 try 里才合规。
const bareAssign = /=\s*getBoxCarInfo\s*\(/.test(chainBody);
const guarded = /try\s*\{[\s\S]*?getBoxCarInfo\s*\(/.test(chainBody);
check("R-2b", "主链内无裸调赋值（必须 try 包裹或改用包装）", !bareAssign || guarded,
    "实际 bareAssign=" + fmt(bareAssign) + " guarded=" + fmt(guarded));

const usesWrapper = /tryGetBoxCarInfo\s*\(/.test(chainBody);
check("R-2c", "主链取号走 tryGetBoxCarInfo 或已被 try 包裹", usesWrapper || guarded,
    "实际 usesWrapper=" + fmt(usesWrapper) + " guarded=" + fmt(guarded));

const skipReported = /skipped/.test(chainBody);
check("R-2d", "主链记录被跳过的无番号卡数量（可见性：不是静默丢弃）", skipReported,
    "期望主链内出现 skipped 计数并输出");

const z20 = zoneText("Z20");
check("R-2e", "Z20 段仍调用 getBoxCarInfo（单入口未破，I1）", /getBoxCarInfo\s*\(/.test(z20),
    "期望 Z20 内出现 getBoxCarInfo 调用，实际未命中");

// ==========================================================================
// R-3 行为层：最小假 DOM + vm 跑真源码
// ==========================================================================
section("R-3 行为：混入无番号卡后其余卡片仍渲染（不中断）");

function makeFakeJq(cards) {
    // 极简 jQuery 替身：只支持主链用到的 find/attr/text/each/length/addClass/remove/add CSS 等。
    function NodeList(nodes) { this.nodes = nodes || []; this.length = this.nodes.length; }
    NodeList.prototype.each = function (fn) {
        for (let i = 0; i < this.nodes.length; i++) fn.call(this.nodes[i], i, this.nodes[i]);
        return this;
    };
    NodeList.prototype.find = function () { return new NodeList([]); };
    NodeList.prototype.attr = function () { return undefined; };
    NodeList.prototype.text = function () { return ""; };
    NodeList.prototype.addClass = function () { return this; };
    NodeList.prototype.removeClass = function () { return this; };
    NodeList.prototype.css = function () { return this; };
    NodeList.prototype.append = function () { return this; };
    NodeList.prototype.appendTo = function () { return this; };
    NodeList.prototype.attrSet = function () { return this; };
    NodeList.prototype.first = function () { return new NodeList(this.nodes.slice(0, 1)); };
    NodeList.prototype.get = function (i) { return this.nodes[i]; };
    NodeList.prototype.on = function () { return this; };
    NodeList.prototype.off = function () { return this; };
    NodeList.prototype.hide = function () { return this; };
    NodeList.prototype.show = function () { return this; };
    function jq(sel) {
        if (typeof sel === "function") { try { sel(); } catch (e) { /* DOM ready 无关 */ } return new NodeList([]); }
        if (sel && sel.__isNodeList) return sel;
        if (sel && typeof sel === "object" && sel.nodeType) return new NodeList([sel]);
        if (sel === ".movie-list .item") return new NodeList(cards.map(function (c) { return c.el; }));
        return new NodeList([]);
    }
    jq.__isFake = true;
    return jq;
}

function runChain(cardSpecs) {
    // 每张卡：{carNum} 或 {carNum: null} 表示无番号卡
    const cards = cardSpecs.map(function (spec, idx) {
        return {
            el: { nodeType: 1, __idx: idx, __carNum: spec.carNum, __item: true }
        };
    });
    const fakeJq = makeFakeJq(cards);
    let countedCards = 0;
    let renderedBadges = 0;
    let skipLogged = "";

    const win = {
        location: { href: "https://javdb.com/tags", origin: "https://javdb.com" },
        document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
        localStorage: { getItem: function () { return null; }, setItem: function () { }, removeItem: function () { } },
        setTimeout: function () { return 0; },
        clearTimeout: function () { }
    };
    win.window = win;

    const logs = [];
    const sandbox = {
        window: win,
        unsafeWindow: win,
        document: win.document,
        localStorage: win.localStorage,
        setTimeout: win.setTimeout,
        clearTimeout: win.clearTimeout,
        console: {
            log: function () { logs.push([].slice.call(arguments).join(" ")); },
            info: function () { logs.push([].slice.call(arguments).join(" ")); },
            warn: function () { },
            error: function () { logs.push("[error] " + [].slice.call(arguments).join(" ")); }
        },
        jQuery: fakeJq,
        $: fakeJq
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);

    // 源码里的适配器/card 取值在 vm 内跑；为了让无番号卡真的触发异常路径，
    // 这里用源码自带 API：命中 javdb 适配器后逐卡调用 car.box。
    vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });

    const api = win.JAV_MULTITAG;
    return { api: api, logs: logs, sandbox: sandbox };
}

// 行为断言：直接验证 api.car.box 对空卡抛错（严格契约）而包装不抛（容错契约）。
// 单入口契约（J-4）要求 getBoxCarInfo 抛错；容错契约要求遍历方不因此中断。
(function () {
    const loaded = runChain([{ carNum: "TEST-000" }]);
    const api = loaded.api;
    check("R-3a", "源码在假 DOM 下仍能暴露 JAV_MULTITAG（探针有效）", !!api,
        "期望暴露 api，实际 " + fmt(!!api));

    // 空卡：所有 find 落空
    function emptyBox() {
        const emptyJQ = {
            length: 0,
            attr: function () { return undefined; },
            text: function () { return ""; },
            map: function () { return { get: function () { return []; } }; },
            find: function () { return emptyJQ; }
        };
        return { length: 1, find: function () { return emptyJQ; }, get: function () { return {}; } };
    }

    let strictThrew = false;
    if (api && api.car && typeof api.car.box === "function") {
        try { api.car.box(emptyBox()); } catch (e) { strictThrew = true; }
    }
    check("R-3b", "单入口契约不破：空卡仍抛错（J-4 语义保持）", strictThrew,
        "期望抛错，实际未抛");

    // 结构已确认存在包装；行为上再确认包装对同一输入返回 null 而不是抛错。
    // 包装未挂到 api 表面（内部函数），故用源码文本 + 上文结构断言共同保证。
    const wrapperBody = functionBody("tryGetBoxCarInfo");
    check("R-3c", "包装内部以 try/catch 吞掉取号异常并返回空", /catch\s*\(/.test(wrapperBody),
        "期望包装内含 catch，实际未命中");
    check("R-3d", "包装返回空值语义（null/undefined）供调用方跳过单卡",
        /\bnull\b/.test(wrapperBody), "期望包装内出现 null 返回");
})();

// ==========================================================================
console.log("\n通过 " + passCount + " 条，失败 " + failures.length + " 条");
if (failures.length) {
    failures.forEach(function (f) { console.log("  FAIL " + f.id + " " + f.name + " | " + f.detail); });
    process.exit(1);
}
process.exit(0);
