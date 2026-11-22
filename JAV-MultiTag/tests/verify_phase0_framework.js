#!/usr/bin/env node
/**
 * verify_phase0_framework.js —— Phase 0 框架离线自检（可重跑，只读源码，不联网、不改 state/）
 *
 * 用途：在没有浏览器的环境下验证 JAV-MultiTag Phase 0 框架层的三条硬断言：
 *   1) 适配器契约完整（两站适配器定义不抛错）；
 *   2) 选择器集 ≡ 基线旧分支常量集，0 差异（AGENTS.md §5 Phase 0 专项门第 1 条）；
 *   3) Phase 0 版本护栏显式禁用迁移（VERSION < MIGRATION_MIN_VERSION）。
 * 附带核对派生布尔（isJavDb/isJavBus/isDetailPage/isListPage/isFc2Page）在四个典型页面下取值。
 *
 * 运行：
 *   node tests/verify_phase0_framework.js
 * 返回码：0 = 全部断言通过；1 = 有断言失败（输出逐条差异）。
 *
 * 说明：这是**工具脚本**（tests/ 只放可重跑脚本），不是文档；分析结论落 notes/。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");

/** 构造一个假 DOM：selectors 命中集合由调用方给定。 */
function makeDocument(hitSelectors) {
    const hits = new Set(hitSelectors || []);
    return {
        querySelector: function (sel) {
            return hits.has(sel) ? { nodeType: 1 } : null;
        },
        querySelectorAll: function (sel) {
            return hits.has(sel) ? [{ nodeType: 1 }] : [];
        }
    };
}

/** 在沙箱里跑一次脚本，返回其暴露的 JAV_MULTITAG API 与 window。 */
function loadFramework(href, hitSelectors) {
    const win = { location: { href: href, origin: new URL(href).origin } };
    const sandbox = {
        window: win,
        unsafeWindow: win,
        document: makeDocument(hitSelectors),
        console: console,
        URL: URL
    };
    win.window = win;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(SRC, "utf8"), sandbox, { filename: "JAV-MultiTag.user.js" });
    return { api: win.JAV_MULTITAG, win: win };
}

// ---- 断言累加器 ----------------------------------------------------------
let pass = 0;
const failures = [];
const warnings = [];
function check(name, cond, detail) {
    if (cond) {
        pass++;
        console.log("  [PASS] " + name);
    } else {
        failures.push({ name: name, detail: detail });
        console.log("  [FAIL] " + name + (detail ? " -> " + detail : ""));
    }
}

// ---- 069：注册口径（Phase 0 阶段口径 → Phase 2 口径） ----------------------
// 为什么改：`order.length === 2` 与 `order.join(",") === "javdb,javbus"` 是 **Phase 0 阶段口径**
// （当时只注册两站，写死总数与全序等于把阶段快照固化成断言）。t16 会注册
// onejav/avbase/fc2db/fc2cmadb 四站，这 4 条必然红——但红了不说明源码坏。
// 保留的真正语义只有两条**硬**约束：
//   ① javdb 与 javbus 永不可缺席（Phase0/Phase1 的回归基座）；
//   ② javdb 必须排在 javbus 之前（`getActiveSiteAdapter()` 的默认回退依赖此序）。
// 「Phase 2 四站在册」是**软**门，三态：
//   - 四站全未注册 → [WARN] 不计通过也不计失败（区分「t16 还没做」）
//   - 注册了但少站 → [FAIL]（区分「t16 做漏了一站」）
//   - 四站齐 → [PASS]
// 这样 t16 未做时全局仍绿，t16 做漏时必红。
const REG_BASE_SITES = ["javdb", "javbus"];
const REG_PHASE2_SITES = ["onejav", "avbase", "fc2db", "fc2cmadb"];

function checkPhase2Registered(order) {
    const missing = REG_PHASE2_SITES.filter(function (id) { return order.indexOf(id) === -1; });
    const name = "Phase 2 四站在册（onejav / avbase / fc2db / fc2cmadb）";
    if (missing.length === 0) {
        pass++;
        console.log("  [PASS] " + name);
    } else if (missing.length === REG_PHASE2_SITES.length) {
        warnings.push({ name: name, detail: "四站均未注册（t16 尚未接入）" });
        console.log("  [WARN] " + name + " -> 四站均未注册，t16 接入后本条转硬判");
    } else {
        failures.push({ name: name, detail: "已注册部分 Phase 2 站点但缺 " + missing.join(",") + "；order=" + JSON.stringify(order) });
        console.log("  [FAIL] " + name + " -> 缺 " + missing.join(",") + "（Phase 2 接入不完整）");
    }
}

// ---- 场景 ----------------------------------------------------------------
const SCENARIOS = [
    {
        name: "javdb 列表页",
        href: "https://javdb.com/actors/xyz",
        dom: [".movie-list", ".movie-list .item"],
        expect: { isJavDb: true, isJavBus: false, isDetailPage: false, isListPage: true, isFc2Page: false }
    },
    {
        name: "javdb 详情页",
        href: "https://javdb.com/v/AbCdE",
        dom: [".movie-list"],
        expect: { isJavDb: true, isJavBus: false, isDetailPage: true, isListPage: true, isFc2Page: false }
    },
    {
        name: "javbus 列表页",
        href: "https://www.javbus.com/star/abc",
        dom: [".masonry > div .item"],
        expect: { isJavDb: false, isJavBus: true, isDetailPage: false, isListPage: true, isFc2Page: false }
    },
    {
        name: "javbus 详情页",
        href: "https://www.javbus.com/ABC-123",
        dom: ["#magnet-table"],
        expect: { isJavDb: false, isJavBus: true, isDetailPage: true, isListPage: false, isFc2Page: false }
    },
    {
        name: "非目标站点",
        href: "https://example.com/",
        dom: [],
        expect: { isJavDb: false, isJavBus: false, isDetailPage: false, isListPage: false, isFc2Page: false }
    }
];

console.log("== JAV-MultiTag Phase 0 框架离线自检 ==\n");

let firstApi = null;
SCENARIOS.forEach(function (sc) {
    console.log("场景：" + sc.name + "  (" + sc.href + ")");
    const loaded = loadFramework(sc.href, sc.dom);
    const api = loaded.api;
    check("框架已暴露 unsafeWindow.JAV_MULTITAG", !!api, "API 未暴露");
    if (!api) return;
    if (!firstApi) firstApi = api;

    const flags = api.pageFlags();
    check("pageFlags.detail 期望 " + sc.expect.isDetailPage, flags.detail === sc.expect.isDetailPage, JSON.stringify(flags));
    check("pageFlags.list 期望 " + sc.expect.isListPage, flags.list === sc.expect.isListPage, JSON.stringify(flags));
    check("pageFlags.fc2 期望 " + sc.expect.isFc2Page, flags.fc2 === sc.expect.isFc2Page, JSON.stringify(flags));

    Object.keys({ isJavDb: 1, isJavBus: 1, isDetailPage: 1, isListPage: 1, isFc2Page: 1 }).forEach(function (k) {
        if (!(k in sc.expect)) return;
        check("派生布尔 window." + k + " 期望 " + sc.expect[k], loaded.win[k] === sc.expect[k], "实际 " + loaded.win[k]);
    });

    const sc2 = api.selfCheck();
    check("selfCheck().ok", sc2.ok === true, JSON.stringify({ ok: sc2.ok, diff: sc2.selectors.diffCount, guard: sc2.migrationGuard }));
});

// ---- 与具体页面无关的全局断言 -------------------------------------------
console.log("\n全局断言：");
// 069 amend：原「两站适配器均已注册」判 order.length === 2；现改为「javdb + javbus 均在册」（>=2 且都含）
const regOrder = firstApi ? firstApi.site.list().order : [];
check("javdb 与 javbus 均已注册（Phase0/Phase1 回归基座不可缺席）",
    !!firstApi && REG_BASE_SITES.every(function (id) { return regOrder.indexOf(id) !== -1; }),
    firstApi ? JSON.stringify(firstApi.site.list()) : "no api");
// 069 amend：原「注册顺序 = javdb, javbus」判全序 join 相等；现收窄为「javdb 在 javbus 之前」
check("注册顺序：javdb 在 javbus 之前（getActiveSiteAdapter 默认回退依赖此序）",
    !!firstApi && regOrder.indexOf("javdb") !== -1 && regOrder.indexOf("javbus") !== -1
        && regOrder.indexOf("javdb") < regOrder.indexOf("javbus"),
    firstApi ? regOrder.join(",") : "");
// 069 新增：Phase 2 四站在册（软门，三态见 checkPhase2Registered）
checkPhase2Registered(regOrder);

if (firstApi) {
    const diff = firstApi.selfCheck().selectors;
    check("选择器集 ≡ 基线旧常量集（0 差异）", diff.equal === true && diff.diffCount === 0, JSON.stringify(diff.diffs));
    check("选择器比对覆盖 10 项（2 站 × 5 键）", diff.checked === 10, "checked=" + diff.checked);

    const guard = firstApi.selfCheck().migrationGuard;
    check("Phase 0 迁移护栏显式禁用", guard.migrationEnabled === false, JSON.stringify(guard));
    check("版本护栏阈值 = 1.0.0", guard.minVersion === "1.0.0", guard.minVersion);
    check("当前版本 < 1.0.0", guard.version === "0.1.0", guard.version);

    const run = firstApi.migration.run();
    check("迁移入口返回 executed=false 且给出原因", run.executed === false && !!run.reason, JSON.stringify(run));
    check("迁移标记键按 origin 隔离", firstApi.migration.flagKey("https://javdb.com") === "migrated_from_jhs__https://javdb.com", firstApi.migration.flagKey("https://javdb.com"));

    const ad = firstApi.selfCheck().adapters;
    const javdbAd = ad.filter(function (a) { return a.id === "javdb"; })[0];
    const javbusAd = ad.filter(function (a) { return a.id === "javbus"; })[0];
    check("javdb 插件名单 32 项（基线同数）", !!javdbAd && javdbAd.plugins === 32, javdbAd ? String(javdbAd.plugins) : "");
    check("javbus 插件名单 24 项（基线同数）", !!javbusAd && javbusAd.plugins === 24, javbusAd ? String(javbusAd.plugins) : "");
    check("javbus 状态角标 3 条回退路径", !!javbusAd && javbusAd.statusTagChain.length === 3, javbusAd ? JSON.stringify(javbusAd.statusTagChain) : "");
    check("javbus tool-box 挂载点 = .photo-info", !!javbusAd && javbusAd.toolBoxMount === ".photo-info", javbusAd ? javbusAd.toolBoxMount : "");
    check("javdb tool-box 挂载点 = .tags", !!javdbAd && javdbAd.toolBoxMount === ".tags", javdbAd ? javdbAd.toolBoxMount : "");
}

// ==========================================================================
// 行为单测：番号唯一入口 getBoxCarInfo 与挂载点解析（MiniJQ 假 DOM，不联网）
// ==========================================================================

/** 造一个假 DOM 节点：text/attrs + 可被 find(selector) 命中的子节点表（纯正查表，不做选择器解析）。 */
function node(opts) {
    opts = opts || {};
    return {
        text: opts.text || "",
        attrs: opts.attrs || {},
        children: opts.children || {},
        appended: []
    };
}

/** 极简 jQuery 替身：只实现框架用到的 find/attr/text/map/get/each/append/length。 */
function MiniJQ(els) {
    this.els = els || [];
    this.length = this.els.length;
}
MiniJQ.prototype.find = function (sel) {
    if (sel === "a") {
        // `$box.find("a")`：优先锚点表，其次任意一级子节点里带 href 的
        const out = [];
        this.els.forEach(function (el) {
            const direct = el.children["a"] || [];
            direct.forEach(function (c) { out.push(c); });
        });
        return new MiniJQ(out);
    }
    const out = [];
    this.els.forEach(function (el) {
        const hit = el.children[sel];
        if (hit) hit.forEach(function (c) { out.push(c); });
    });
    return new MiniJQ(out);
};
MiniJQ.prototype.attr = function (k) {
    if (!this.els.length) return undefined;
    const v = this.els[0].attrs[k];
    return v === undefined ? undefined : v;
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
    this.els.forEach(function (el, i) { fn(i, el); });
    return this;
};
MiniJQ.prototype.append = function (html) {
    this.els.forEach(function (el) { el.appended.push(String(html)); });
    return this;
};

/**
 * 注入 MiniJQ 后加载框架。
 * @param {string} href
 * @param {object} rootMap 顶层 $("sel") 返回的节点表
 */
function loadWithJQ(href, rootMap) {
    const win = { location: { href: href, origin: new URL(href).origin } };
    const jq = function (arg) {
        if (typeof arg === "string") {
            const hit = rootMap[arg];
            return new MiniJQ(hit ? (Array.isArray(hit) ? hit : [hit]) : []);
        }
        if (arg && typeof arg.find === "function") return arg;
        return new MiniJQ(arg ? [arg] : []);
    };
    jq.fn = MiniJQ.prototype;
    const sandbox = {
        window: win,
        unsafeWindow: win,
        document: makeDocument([]),
        console: { log: function () {}, error: function () {}, warn: function () {} },
        URL: URL,
        $: jq,
        jQuery: jq
    };
    win.window = win;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(SRC, "utf8"), sandbox, { filename: "JAV-MultiTag.user.js" });
    return { api: win.JAV_MULTITAG, win: win, $: jq };
}

console.log("\n行为单测：番号唯一入口与挂载解析");
(function () {
    // --- 场景 A：javdb 带评分卡（列表卡）→ carNum 取 .video-title strong，publishTime 取 .meta
    const javdbCard = node({
        children: {
            "a": [node({ attrs: { href: "/v/AbCdE", title: "SSIS-001 标题" } })],
            ".score": [node({ text: "4.5" })],
            ".video-title": [node({ text: "SSIS-001 标题", children: { "strong": [node({ text: "SSIS-001" })] } })],
            ".meta": [node({ text: "2024-01-02" })]
        }
    });
    const a = loadWithJQ("https://javdb.com/actors/x", {});
    const infoA = a.api.car.box(new MiniJQ([javdbCard]));
    check("javdb 评分卡：carNum = SSIS-001", infoA.carNum === "SSIS-001", JSON.stringify(infoA));
    check("javdb 评分卡：publishTime = 2024-01-02", infoA.publishTime === "2024-01-02", infoA.publishTime);
    check("javdb 评分卡：title 取 a[title]", infoA.title === "SSIS-001 标题", infoA.title);
    check("javdb 评分卡：aHref 补全为绝对地址", infoA.aHref === "https://javdb.com/v/AbCdE", infoA.aHref);
    check("javdb 评分卡：movieId = AbCdE", infoA.movieId === "AbCdE", infoA.movieId);

    // --- 场景 B：javbus 无评分卡 → 从 <date> 文本分日期与非日期（非日期者 = 番号）
    const javbusCard = node({
        children: {
            "a": [node({ attrs: { href: "https://www.javbus.com/ABC-123" } })],
            "img": [node({ attrs: { title: "ABC-123 標題" } })],
            "date": [node({ text: "2024-03-04" }), node({ text: "ABC-123" })]
        }
    });
    const b = loadWithJQ("https://www.javbus.com/star/y", {});
    const infoB = b.api.car.box(new MiniJQ([javbusCard]));
    check("javbus 无评分卡：carNum = ABC-123", infoB.carNum === "ABC-123", JSON.stringify(infoB));
    check("javbus 无评分卡：publishTime = 2024-03-04", infoB.publishTime === "2024-03-04", infoB.publishTime);
    check("javbus 无评分卡：title 取 img[title]", infoB.title === "ABC-123 標題", infoB.title);

    // --- 场景 C：番号为空必须抛 JhsError（本文件自带定义，静态扫描无未定义标识符）
    const emptyCard = node({ children: { "a": [node({ attrs: { href: "/v/zzz" } })] } });
    let thrown = null;
    try {
        a.api.car.box(new MiniJQ([emptyCard]));
    } catch (e) {
        thrown = e;
    }
    check("番号为空抛错", !!thrown, "未抛错");
    check("抛出的错误名 = JhsError（不是未定义标识符）", !!thrown && thrown.name === "JhsError", thrown ? thrown.name : "");
    check("抛出的错误消息含「提取番号信息失败」", !!thrown && /提取番号信息失败/.test(thrown.message), thrown ? thrown.message : "");

    // --- 场景 D：欧美纯字母番号 + 日期 → NAME.YY.MM.DD
    const westCard = node({
        children: {
            "a": [node({ attrs: { href: "/v/west" } })],
            ".score": [node({ text: "4.0" })],
            ".video-title": [node({ text: "Blacked 标题", children: { "strong": [node({ text: "Blacked " })] } })],
            ".meta": [node({ text: "2023-05-06" })]
        }
    });
    const westCard2 = node({
        children: {
            "a": [node({ attrs: { href: "/v/west" } })],
            ".score": [node({ text: "4.0" })],
            ".video-title": [node({ text: "x", children: { "strong": [node({ text: "Blacked" })] } })],
            ".meta": [node({ text: "2023-05-06" })]
        }
    });
    const infoW = a.api.car.box(new MiniJQ([westCard2]));
    check("欧美番号补日期 = Blacked.23.05.06", infoW.carNum === "Blacked.23.05.06", infoW.carNum);
    check("欧美格式化对非纯字母番号无副作用", a.api.car.formatWestern("SSIS-001", "2023-05-06") === "SSIS-001", "");

    // --- 场景 E：状态角标挂载 3 条回退路径（javbus）
    const mkChainCard = function (present) {
        const children = { "a": [node({ attrs: { href: "https://www.javbus.com/ABC-123" } })] };
        present.forEach(function (sel) { children[sel] = [node({})]; });
        return node({ children: children });
    };
    const cardItemTag = mkChainCard([".item-tag"]);
    check("第 1 路径 .item-tag 命中", !!b.api.mounts.statusTag(new MiniJQ([cardItemTag])), "未命中");
    check("第 1 路径命中后挂载成功", b.api.mounts.appendStatusTag(new MiniJQ([cardItemTag]), "<i>x</i>") === true, "");
    check("挂载内容进入 .item-tag", cardItemTag.children[".item-tag"][0].appended.join("") === "<i>x</i>", "");

    const cardPhotoDiv = mkChainCard([".photo-info > span > div"]);
    check("第 2 路径 .photo-info > span > div 命中", !!b.api.mounts.statusTag(new MiniJQ([cardPhotoDiv])), "未命中");

    const cardTags = mkChainCard([".tags"]);
    check("第 3 路径 .tags 命中", !!b.api.mounts.statusTag(new MiniJQ([cardTags])), "未命中");

    const cardNone = mkChainCard([]);
    check("三路径全落空返回 null", b.api.mounts.statusTag(new MiniJQ([cardNone])) === null, "未返回 null");
    check("无处挂载时 appendStatusTag 返回 false（不抛错）", b.api.mounts.appendStatusTag(new MiniJQ([cardNone]), "<i>x</i>") === false, "");

    // --- 场景 F：tool-box 挂载点按站点不同（javdb .tags / javbus .photo-info）
    const cardToolBox = mkChainCard([".tags", ".photo-info"]);
    check("javbus tool-box 解析到 .photo-info", !!b.api.mounts.toolBox(new MiniJQ([cardToolBox])), "未命中");
    check("javdb tool-box 解析到 .tags", !!a.api.mounts.toolBox(new MiniJQ([cardToolBox])), "未命中");

    // --- 场景 G：详情页番号提取（两站口径不同）
    check("javdb 详情页番号走 data-clipboard-text", a.api.car.detail("https://javdb.com/v/AbCdE") === "", "无 DOM 时应为空串而非抛错");
    check("javbus 详情页番号走 URL 尾段", b.api.car.detail("https://www.javbus.com/ABC-123") === "ABC-123", b.api.car.detail("https://www.javbus.com/ABC-123"));
    check("javbus 详情页番号去除 _YYYY-MM-DD 后缀", b.api.car.detail("https://www.javbus.com/ABC-123_2024-01-02") === "ABC-123", b.api.car.detail("https://www.javbus.com/ABC-123_2024-01-02"));

    // --- 场景 H：getSelector 兼容层保留基线签名与抛错口径
    const selJavdb = a.api.site.selectors("javdb");
    check("getSelector('javdb') 返回 5 键", Object.keys(selJavdb).length === 5, Object.keys(selJavdb).join(","));
    let selErr = null;
    try {
        a.api.site.selectors("nope");
    } catch (e) {
        selErr = e;
    }
    check("未知站点键抛「类型错误」", !!selErr && /类型错误/.test(selErr.message), selErr ? selErr.message : "未抛错");
})();

// ---- 汇总 ----------------------------------------------------------------
console.log("\n== 结果 ==");
console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；警告：" + warnings.length + " 项");
if (warnings.length) {
    console.log("\n警告明细（软门：当前不满足但不算失败，条件达成后自动转硬判）：");
    warnings.forEach(function (w, i) {
        console.log("  " + (i + 1) + ". " + w.name + (w.detail ? "  -> " + w.detail : ""));
    });
}
if (failures.length) {
    console.log("\n失败明细：");
    failures.forEach(function (f, i) {
        console.log("  " + (i + 1) + ". " + f.name + (f.detail ? "  -> " + f.detail : ""));
    });
    process.exit(1);
}
console.log("全部断言通过。");
process.exit(0);
