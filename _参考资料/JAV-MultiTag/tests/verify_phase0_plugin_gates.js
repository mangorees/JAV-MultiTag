#!/usr/bin/env node
/**
 * verify_phase0_plugin_gates.js —— t6 [T12] Phase0 求值时机专项回归（插件门层面）
 *
 * 与 `tests/verify_phase0_timing.js` 的分工（两份都要跑，不可互相替代）：
 *   - verify_phase0_timing.js（t29，75 项）：验证**框架自身**的派生判定语义
 *     （getter 活性 / 站点派生 / 无条件暴露 / 挂载链 / getSelector / Z13 顺序）。
 *   - 本脚本（t6，插件门层面）：验证**基线三插件真实的读取写法**在派生判定下会不会翻转。
 *     基线三插件不是读一个抽象 API，而是读 `window.isListPage`（CoverButtonPlugin L8089、
 *     ListPagePlugin L6100/L6151）、裸 `isListPage`（TaskPlugin L9493/L9500）、
 *     裸 `isJavDb`/`isJavBus`（CoverButtonPlugin L8098/L8099、ListPagePlugin L6127/L6139/L6156、
 *     TaskPlugin L9502）。两种写法必须都能读到同一个派生值，否则「调用点零改动」不成立。
 *
 * 为什么必须单列：基线把三个判定写成 IIFE 一次性布尔（`JAV-JHS.user.js:10332-10349`
 * `window.isListPage = function(){…}()`），`@run-at document-idle` 时 javbus 瀑布流可能尚未注入 →
 * 读到 false 后**永久 false**，插件门再也不开。Phase 0 改成派生 getter 后同一处读取会在 DOM 就绪后
 * 翻成 true。本脚本把「翻转」这件事钉成断言，并用基线自身的行为做对照（P1），证明不是空话。
 *
 * 只读 `src/JAV-MultiTag.user.js` 与基线 `_参考资料/JAV-JHS/src/JAV-JHS.user.js`；
 * 不联网、不写文件、不引入任何第三方依赖（只用 node 内置 fs/path/vm）。
 *
 * 运行：node tests/verify_phase0_plugin_gates.js
 * 返回码：0 = 全部通过；1 = 有失败（逐条打印期望 vs 实际）。
 * 负对照：`JAVMT_SRC=<abs>` 指向源码副本，可验证本脚本会红（不恒绿）。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

const BASELINE = path.resolve(__dirname, "..", "..", "_参考资料", "JAV-JHS", "src", "JAV-JHS.user.js");
const BASELINE_TEXT = fs.existsSync(BASELINE) ? fs.readFileSync(BASELINE, "utf8") : null;

// ==========================================================================
// 0. 断言累加器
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

function check(id, name, cond, detail) {
    if (cond) {
        pass++;
        console.log("  [PASS] " + id + " " + name);
    } else {
        failures.push({ id: id, name: name, detail: detail });
        console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : ""));
    }
}

function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}

// ---- 069：注册口径软门（与 verify_phase0_framework.js 同语义） --------------
// 「Phase 2 四站在册」三态：全未注册 → [WARN]（t16 还没做）；缺站 → [FAIL]（t16 做漏）；
// 四站齐 → [PASS]。这样 t16 未做时本门仍 47/0，做漏时必红。
const REG_PHASE2_SITES = ["onejav", "avbase", "fc2db", "fc2cmadb"];
const warnings = [];

function warn(id, name, detail) {
    warnings.push({ id: id, name: name, detail: detail });
    console.log("  [WARN] " + id + " " + name + (detail ? "  -> " + detail : ""));
}

function checkPhase2Registered(id, order) {
    const missing = REG_PHASE2_SITES.filter(function (s) { return order.indexOf(s) === -1; });
    const name = "注册表含 Phase 2 四站（onejav / avbase / fc2db / fc2cmadb）";
    if (missing.length === 0) {
        check(id, name, true);
    } else if (missing.length === REG_PHASE2_SITES.length) {
        warn(id, name, "四站均未注册（t16 尚未接入），接入后本条转硬判");
    } else {
        check(id, name, false, "已注册部分 Phase 2 站点但缺 " + missing.join(",") + "；order=" + fmt(order));
    }
}

// ==========================================================================
// 1. 沙箱装配
// ==========================================================================

/**
 * 页面模型：`hits` 是「当前 DOM 里存在的选择器」集合。
 * 往里面 add 一个选择器 = 页面注入了该节点（模拟 javbus 瀑布流懒加载完成）。
 */
function makeDocument(hits) {
    return {
        querySelector: function (sel) {
            try { return hits.has(sel) ? { nodeType: 1 } : null; } catch (e) { return null; }
        },
        querySelectorAll: function (sel) {
            try { return hits.has(sel) ? [{ nodeType: 1 }] : []; } catch (e) { return []; }
        },
        cookie: ""
    };
}

/**
 * 装配 Phase 0 框架。
 *
 * ⚠️ 关键建模约束（与 t29 脚本的差异点，见报告 §5）：**真实 Tampermonkey 里脚本作用域的
 *    `window` 就是沙箱全局对象本身**（`window === globalThis` 为 true），`unsafeWindow`
 *    才是另一个对象（页面 window）。基线三插件混用两种写法：`window.isListPage`
 *    （CoverButtonPlugin L8089 / ListPagePlugin L6100,L6151）与裸 `isListPage`
 *    （TaskPlugin L9493,L9500）。若沙箱把 `window` 造成独立对象，裸标识符就永远解析不到
 *    派生属性（`ReferenceError: isListPage is not defined`），插件门这一层就测不出来。
 *    因此本函数让 `window` 指向沙箱自身。
 *
 * @param {object} opts
 * @param {string} opts.href
 * @param {Set}    [opts.hits]
 * @param {boolean}[opts.distinctUnsafeWindow] true = unsafeWindow 是另一个对象（真实 TM 形态）
 */
function loadFramework(opts) {
    const origin = new URL(opts.href).origin;
    const hits = opts.hits || new Set();
    const logs = [];
    const sandbox = {
        location: { href: opts.href, origin: origin },
        document: makeDocument(hits),
        console: {
            log: function () { logs.push([].slice.call(arguments).join(" ")); },
            error: function () { logs.push("[error] " + [].slice.call(arguments).join(" ")); },
            warn: function () { logs.push("[warn] " + [].slice.call(arguments).join(" ")); }
        },
        URL: URL
    };
    // window 必须是全局对象本身（真实 TM 模型），否则裸标识符读不到派生属性
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    sandbox.unsafeWindow = opts.distinctUnsafeWindow
        ? { location: { href: opts.href, origin: origin } }
        : sandbox;
    vm.createContext(sandbox);
    vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    return {
        sandbox: sandbox,
        win: sandbox,
        uw: sandbox.unsafeWindow,
        hits: hits,
        logs: logs,
        api: sandbox.JAV_MULTITAG
    };
}

/** 在沙箱内执行一段代码并取回值（保持 window/globalThis 同一性）。 */
function evalIn(ctx, code) {
    return vm.runInContext(code, ctx.sandbox, { filename: "probe.js" });
}

// ==========================================================================
// 2. P1 —— 基线对照组：IIFE 一次性布尔在 DOM 后注入时**不翻转**
// ==========================================================================

section("P1 基线对照组：IIFE 一次性布尔（应在注入后仍为 false，证明「翻转」是真差异）");

/**
 * 用基线 L10337-10340 的表达式原文复刻一次性求值，只替换 `$` 与 `window` 为可观测替身。
 * 注意：这不是重写基线逻辑，而是照抄其表达式形态（三元 + `.length > 0`），
 * 目的是证明「一次性求值 → 后注入 DOM → 值不变」这一行为事实。
 */
function baselineOneShot(hitsNow) {
    const doc = makeDocument(hitsNow);
    const $ = function (sel) { return { length: doc.querySelectorAll(sel).length }; };
    const win = { location: { href: "https://www.javbus.com/list" } };
    const isJavDb = false; // 基线里 isJavDb / isJavBus 是文件级常量（启动时定），此处如实复刻
    const isJavBus = true;
    // 基线原文形态：window.isListPage = function(){ … }();
    win.isListPage = function () {
        let href = win.location.href;
        return isJavDb ? $(".movie-list").length > 0 || href.includes("search_advanced") : !!isJavBus && $(".masonry > div .item").length > 0;
    }();
    return win.isListPage;
}

const var0 = baselineOneShot(new Set());
const bsHits = new Set([".masonry > div .item"]);
const sameFn = baselineOneShot(bsHits);
eq("P1-1", "基线形态：首次求值时 DOM 未就绪 → isListPage 为 false", var0, false);
eq("P1-2", "基线形态：DOM 已注入后**重新执行同一表达式**才为 true（说明值绑定在求值瞬间）", sameFn, true);

// 真正的一次性求值：求值后注入，再读同一个已求值变量
const liveHits = new Set();
const docLive = makeDocument(liveHits);
const $live = function (sel) { return { length: docLive.querySelectorAll(sel).length }; };
const isJavBusLive = true;
const oneShotValue = (function () {
    const href = "https://www.javbus.com/list";
    return isJavBusLive ? $live(".masonry > div .item").length > 0 : false;
})();
liveHits.add(".masonry > div .item");
eq("P1-3", "基线形态：一次性求值后注入 DOM，同名变量仍是 false（不翻转）", oneShotValue, false);
eq("P1-4", "基线形态：注入后 DOM 确实已存在该节点（排除「注入没生效」的误判）", docLive.querySelectorAll(".masonry > div .item").length, 1);

// ==========================================================================
// 3. P2 —— Phase0：三插件门在同一读取点上翻转
// ==========================================================================

section("P2 Phase0 插件门：DOM 未就绪时读到 false，注入后同一次读取点翻成 true");

const ctxBus = loadFramework({ href: "https://www.javbus.com/list", hits: new Set() });

// --- CoverButtonPlugin.handle()：JAV-JHS.user.js:8089 `if (window.isListPage)`
const gateCoverBefore = evalIn(ctxBus, "!!window.isListPage");
eq("P2-1", "CoverButtonPlugin 门（window.isListPage）未就绪时 false", gateCoverBefore, false);
// --- ListPagePlugin.checkDom()：L6100 `if (!window.isListPage) return;`
const gateListBefore = evalIn(ctxBus, "!window.isListPage");
eq("P2-2", "ListPagePlugin 门（window.isListPage）未就绪时走 early-return", gateListBefore, true);
// --- ListPagePlugin.doFilter()：L6151 二次判定
const gateFilterBefore = evalIn(ctxBus, "!window.isListPage");
eq("P2-3", "ListPagePlugin.doFilter 二次门未就绪时 return", gateFilterBefore, true);
// --- TaskPlugin.doTask()：L9493/L9500 **裸标识符** isListPage
const gateTaskBefore = evalIn(ctxBus, "typeof isListPage !== 'undefined' && !!isListPage");
eq("P2-4", "TaskPlugin 门（裸 isListPage）未就绪时 false 且已定义", gateTaskBefore, false);

// DOM 就绪（注入瀑布流卡片）
ctxBus.hits.add(".masonry > div .item");

const gateCoverAfter = evalIn(ctxBus, "!!window.isListPage");
eq("P2-5", "CoverButtonPlugin 门（window.isListPage）注入后翻成 true", gateCoverAfter, true);
const gateListAfter = evalIn(ctxBus, "!window.isListPage");
eq("P2-6", "ListPagePlugin 门（window.isListPage）注入后不再 early-return", gateListAfter, false);
const gateFilterAfter = evalIn(ctxBus, "!window.isListPage");
eq("P2-7", "ListPagePlugin.doFilter 二次门注入后放行", gateFilterAfter, false);
const gateTaskAfter = evalIn(ctxBus, "typeof isListPage !== 'undefined' && !!isListPage");
eq("P2-8", "TaskPlugin 门（裸 isListPage）注入后翻成 true", gateTaskAfter, true);
check("P2-9", "翻转是真的翻转（前后值不同，不是恒真/恒假）",
    gateCoverBefore !== gateCoverAfter && gateTaskBefore === gateCoverBefore && gateTaskAfter === gateCoverAfter,
    "window. 前=" + fmt(gateCoverBefore) + " 后=" + fmt(gateCoverAfter) + "；裸 前=" + fmt(gateTaskBefore) + " 后=" + fmt(gateTaskAfter));

// ==========================================================================
// 4. P3 —— 裸标识符与 window.* 指向同一个派生值（两种 TM 形态都要成立）
// ==========================================================================

section("P3 读取写法等价：裸 isListPage / isJavDb / isJavBus 与 window.* 同源");

const bareVsProp = evalIn(ctxBus, "(function(){ var a = !!window.isListPage, b = !!isListPage; return a === b; })()");
eq("P3-1", "同一沙箱内 裸 isListPage 与 window.isListPage 取值一致", bareVsProp, true);

const siteBareVsProp = evalIn(ctxBus, "(function(){ return (!!window.isJavBus === !!isJavBus) && (!!window.isJavDb === !!isJavDb); })()");
eq("P3-2", "裸 isJavBus / isJavDb 与 window.* 一致", siteBareVsProp, true);

// 站点派生在 javbus 上下文的值（CoverButtonPlugin L8098/L8099、ListPagePlugin L6127 读裸 isJavBus）
eq("P3-3", "javbus 上下文：裸 isJavBus === true", evalIn(ctxBus, "!!isJavBus"), true);
eq("P3-4", "javbus 上下文：裸 isJavDb === false", evalIn(ctxBus, "!!isJavDb"), false);

// 真实 TM 形态：unsafeWindow !== window → 框架双暴露，两侧都拿到派生值
const ctxTm = loadFramework({ href: "https://javdb.com/v/abc", hits: new Set([".movie-list"]), distinctUnsafeWindow: true });
eq("P3-5", "unsafeWindow !== window 时 unsafeWindow.isJavDb === true", evalIn(ctxTm, "!!unsafeWindow.isJavDb"), true);
eq("P3-6", "unsafeWindow !== window 时 脚本侧 window.isJavDb 同样已定义且为 true", evalIn(ctxTm, "!!window.isJavDb"), true);
eq("P3-7", "unsafeWindow !== window 时 脚本侧裸 isJavDb === true（TaskPlugin 读法）", evalIn(ctxTm, "!!isJavDb"), true);
eq("P3-8", "unsafeWindow !== window 时 脚本侧 window.isListPage 为 true（javdb 有 .movie-list）", evalIn(ctxTm, "!!window.isListPage"), true);

// 非目标站点：三插件门在任意页面都不会踩 undefined（framework-eng 首轮 FAIL 根因）
const ctxOther = loadFramework({ href: "https://example.com/", hits: new Set() });
eq("P3-9", "非目标站点：裸 isListPage 已定义（!== 'undefined'）", evalIn(ctxOther, "typeof isListPage"), "boolean");
eq("P3-10", "非目标站点：裸 isJavDb / isJavBus 已定义且为 false",
    evalIn(ctxOther, "(typeof isJavDb === 'boolean' && !isJavDb && typeof isJavBus === 'boolean' && !isJavBus)"), true);

// ==========================================================================
// 5. P4 —— 注册切换 ≥2 适配器（代码层）
// ==========================================================================

section("P4 注册表：两个适配器可注册、可切换，未注册键行为与基线一致");

const ctxSwitch = loadFramework({ href: "https://javdb.com/v/abc", hits: new Set([".movie-list"]) });
const listed = evalIn(ctxSwitch, "JSON.stringify(window.JAV_MULTITAG.site.list())");
const listedObj = JSON.parse(listed);
// 069 amend：原 P4-1 判 order.length === 2（Phase 0 阶段口径）；现改为「javdb + javbus 均在册」
check("P4-1", "注册表至少含 javdb 与 javbus（Phase0/Phase1 回归基座不可缺席）",
    listedObj.order.indexOf("javdb") !== -1 && listedObj.order.indexOf("javbus") !== -1,
    "order=" + fmt(listedObj.order));
// 069 amend：原 P4-2 判全序 === [javdb, javbus]；现收窄为「javdb 在 javbus 之前」
check("P4-2", "注册顺序：javdb 在 javbus 之前（getActiveSiteAdapter 默认回退依赖此序）",
    listedObj.order.indexOf("javdb") !== -1 && listedObj.order.indexOf("javbus") !== -1
        && listedObj.order.indexOf("javdb") < listedObj.order.indexOf("javbus"),
    "order=" + fmt(listedObj.order));
// 069 新增：Phase 2 四站在册（软门，三态见 checkPhase2Registered）
checkPhase2Registered("P4-2b", listedObj.order);
eq("P4-3", "javdb 上下文激活站点 = javdb", listedObj.active, "javdb");

const selJavdb = evalIn(ctxSwitch, "JSON.stringify(window.JAV_MULTITAG.site.selectors())");
const selJavdbObj = JSON.parse(selJavdb);
eq("P4-4", "javdb 无参 getSelector() 返回 5 键", Object.keys(selJavdbObj).length, 5);
eq("P4-5", "javdb boxSelector === '.movie-list'", selJavdbObj.boxSelector, ".movie-list");

// 切换：同一沙箱内改 location.href（不重新装配，验证「每次调用重算」而非启动缓存）
evalIn(ctxSwitch, "window.location.href = 'https://www.javbus.com/list';");
const activeAfter = evalIn(ctxSwitch, "window.JAV_MULTITAG.site.active() ? window.JAV_MULTITAG.site.active().id : null");
eq("P4-6", "改 location 后激活站点翻成 javbus（证明无启动缓存）", activeAfter, "javbus");
const selJavbusObj = JSON.parse(evalIn(ctxSwitch, "JSON.stringify(window.JAV_MULTITAG.site.selectors())"));
eq("P4-7", "切换后无参 getSelector() boxSelector === '.masonry'", selJavbusObj.boxSelector, ".masonry");
eq("P4-8", "切换后 itemSelector 含 javbus 豁免写法 ':not(:has(.avatar-box))'",
    selJavbusObj.itemSelector.indexOf(".avatar-box") !== -1, true);
check("P4-9", "两站选择器集确有差异（切换不是空转）",
    selJavdbObj.boxSelector !== selJavbusObj.boxSelector && selJavdbObj.itemSelector !== selJavbusObj.itemSelector,
    "javdb.box=" + fmt(selJavdbObj.boxSelector) + " javbus.box=" + fmt(selJavbusObj.boxSelector));

// 显式站点键仍可取（基线 35 处调用点里有显式传 type 的）
const explicit = JSON.parse(evalIn(ctxSwitch, "JSON.stringify(window.JAV_MULTITAG.site.selectors('javdb'))"));
eq("P4-10", "显式 getSelector('javdb') 在 javbus 页仍返回 javdb 选择器", explicit.boxSelector, ".movie-list");

// 未注册 key：与基线同为 Error 且含「类型错误」（基线 L2294 同措辞族，不锁后半句）
const errInfo = evalIn(ctxSwitch, "(function(){ try { window.JAV_MULTITAG.site.selectors('nope'); return 'NO_THROW'; } catch (e) { return (e instanceof Error ? 'Error' : e.name) + '|' + e.message; } })()");
check("P4-11", "未注册站点键抛 Error", errInfo.indexOf("Error|") === 0, "实际：" + errInfo);
check("P4-12", "未注册站点键的 message 含「类型错误」（与基线 L2294 同族）",
    errInfo.indexOf("类型错误") !== -1, "实际：" + errInfo);

// 契约扩展性：非法适配器必须被拒（Phase 2 加站点走同一门，不能带病注册）
check("P4-13", "契约校验存在性：源码含 SELECTOR_KEYS 5 键与 PAGE_FLAG_KEYS 3 键校验",
    /SELECTOR_KEYS\.forEach/.test(SRC_TEXT) && /PAGE_FLAG_KEYS\.forEach/.test(SRC_TEXT),
    "未在源码中定位到契约校验循环");
check("P4-14", "注册表防重复：源码含「已注册」守卫（禁止静默覆盖）",
    /注册失败：适配器 \$\{adapter\.id\} 已注册/.test(SRC_TEXT),
    "未定位到重复 id 守卫");
check("P4-15", "注册表防脏注册：源码含「适配器缺 id」守卫",
    /注册失败：适配器缺 id/.test(SRC_TEXT),
    "未定位到缺 id 守卫");

// ==========================================================================
// 6. P5 —— javbus 门显式豁免排序（机读证据，不是口头豁免）
// ==========================================================================

section("P5 javbus 排序豁免：基线 sortItems 不含 .masonry，Phase0 零排序代码");

check("P5-1", "基线源码可读（豁免结论有原文依据）", BASELINE_TEXT !== null, "未找到 " + BASELINE);

if (BASELINE_TEXT) {
    // 按函数名定位 sortItems 函数体（AGENTS §3.3：函数名定位，不迷信行号）
    const idx = BASELINE_TEXT.indexOf("async sortItems()");
    let body = "";
    if (idx !== -1) {
        let depth = 0, started = false;
        for (let i = idx; i < BASELINE_TEXT.length; i++) {
            const ch = BASELINE_TEXT[i];
            if (ch === "{") { depth++; started = true; }
            else if (ch === "}") { depth--; if (started && depth === 0) { body = BASELINE_TEXT.slice(idx, i + 1); break; } }
        }
    }
    check("P5-2", "按函数名定位到基线 sortItems()", body.length > 0, "未定位到 async sortItems()");
    check("P5-3", "基线 sortItems() 函数体内**不含** .masonry（javbus 豁免的原文依据）",
        body.indexOf(".masonry") === -1, "函数体内出现 .masonry，豁免不成立");
    check("P5-4", "基线 sortItems() 函数体内**含** .movie-list（排序只作用于 javdb 列表）",
        body.indexOf(".movie-list") !== -1, "函数体内未出现 .movie-list，定位可疑");
    check("P5-5", "基线 sortItems() 含 data-original-index 重排分支（确认取到的是真函数体）",
        body.indexOf("data-original-index") !== -1, "未取到真实函数体");
}

// 【2026-11-22 amend，见 notes 042 §8】P5-6 原实现是
//   !/sortItems/.test(SRC_TEXT) && !/\.sort\(\s*function/.test(SRC_TEXT)
// 意图（Phase0 无列表排序实现）正确，但写法把「对常量表排序」和「对 DOM 卡片集合排序」
// 混为一谈：ui-eng 按 captain 裁定 U3 在 Z19 写了
//   Object.keys(STATUS_RANK).sort(function (a, b) { … })   （src L1417）
// 这是常量表键序派生（U3 明确要求派生、不许复制第三张优先级表），不是列表排序，
// 却被旧的 `\.sort\(\s*function` 命中 → 误红。
// 收窄为两条语义：(a) 无 sortItems 函数定义；(b) 无对选择器/DOM 集合的排序调用
// （含「不许出现按 data-original-index 重排卡片」与「排序实现里不得出现 .masonry」）。
// 另加正向断言 P5-9：U3 的 Object.keys(STATUS_RANK).sort( 派生必须存在，禁止被后来人删掉。
// --------------------------------------------------------------------------
{
    // (a) 无 sortItems 函数定义（两种书写形态都要拦）
    const hasSortItemsFnDef = /\bfunction\s+sortItems\b/.test(SRC_TEXT);
    const hasAsyncSortItemsDef = /\basync\s+sortItems\s*\(/.test(SRC_TEXT);

    // (b1) 无「先取选择器结果再排序」的调用，如 $(sel)….sort( / $box.find(sel)….sort(
    const hasSelectorSortCall = /\$\([^)]*\)[\s\S]{0,80}\.sort\(/.test(SRC_TEXT);
    // (b2) 不许出现「按 data-original-index 重排卡片」的实现（基线的重排分支特征）
    const hasCardReorderByIndex = /\.sort\(/.test(SRC_TEXT) && /data-original-index/.test(SRC_TEXT);
    // (b3) 保留原「.masonry 不得出现在排序实现里」的语义：以每个 .sort( 调用点为圆心，
    //      向前 240 字符的上下文里不得出现 .masonry（javbus 瀑布流不进排序）
    const masonryInSortContext = (function () {
        const re = /\.sort\(/g;
        let mm;
        while ((mm = re.exec(SRC_TEXT)) !== null) {
            const ctx = SRC_TEXT.slice(Math.max(0, mm.index - 240), mm.index + 40);
            if (ctx.indexOf(".masonry") !== -1) return true;
        }
        return false;
    })();

    const p56Problems = [];
    if (hasSortItemsFnDef) p56Problems.push("出现 function sortItems 定义");
    if (hasAsyncSortItemsDef) p56Problems.push("出现 async sortItems( 定义");
    if (hasSelectorSortCall) p56Problems.push("出现选择器结果直接 .sort( 的调用");
    if (hasCardReorderByIndex) p56Problems.push("同时出现 .sort( 与 data-original-index（卡片按索引重排）");
    if (masonryInSortContext) p56Problems.push(".masonry 出现在 .sort( 上下文里（javbus 被拖进排序）");

    check("P5-6", "Phase0 无列表排序实现（无 sortItems 定义 / 无对选择器或 DOM 集合的排序调用；允许对常量表排序）",
        p56Problems.length === 0,
        p56Problems.length ? ("命中：" + p56Problems.join("；")) : undefined);
}

// P5-9（新增，正向断言）：U3 要求「角标优先级由 STATUS_RANK 派生」，
// 因此 Z19 必须存在 `Object.keys(STATUS_RANK).sort(`。写成 PASS 项是为了防止
// 后来人把它当成「多余的排序代码」删掉——删了 U3 就退化成手写第二张表。
{
    const u3Derivation = "Object.keys(STATUS_RANK).sort(";
    const hasU3 = SRC_TEXT.indexOf(u3Derivation) !== -1;
    // 同时确认派生结果不是手写的第二张表：STATUS_RANK 本身只定义一次
    const statusRankDefCount = (SRC_TEXT.match(/const\s+STATUS_RANK\s*=/g) || []).length;

    check("P5-9", "U3 常量派生存在且唯一（Z19 有 Object.keys(STATUS_RANK).sort(，STATUS_RANK 仅定义一次）",
        hasU3 && statusRankDefCount === 1,
        "派生调用=" + hasU3 + " / STATUS_RANK 定义次数=" + statusRankDefCount
        + (hasU3 ? "" : "（U3 派生被删，优先级表退化为手写副本）"));
}

check("P5-7", "Phase0 javbus 适配器内显式声明豁免（注释含「不参与排序」）",
    /不参与排序/.test(SRC_TEXT), "未找到豁免声明");
check("P5-8", "本脚本自身不对 javbus 排序做任何断言（豁免已落地为「不写该断言」）",
    !/assert[A-Za-z]*Sort|P5-\d+.*排序.*===/.test(fs.readFileSync(__filename, "utf8")),
    "本脚本内出现 javbus 排序断言");

// ==========================================================================
// 7. 汇总
// ==========================================================================

console.log("\n== 结果 ==");
console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；警告：" + warnings.length + " 项");
if (warnings.length) {
    console.log("\n警告明细（软门：当前不满足但不算失败，条件达成后自动转硬判）：");
    warnings.forEach(function (w) {
        console.log("  - " + w.id + " " + w.name + (w.detail ? "  -> " + w.detail : ""));
    });
}
if (failures.length) {
    console.log("\n失败明细：");
    failures.forEach(function (f) {
        console.log("  - " + f.id + " " + f.name + (f.detail ? "  -> " + f.detail : ""));
    });
    process.exit(1);
}
console.log("全部断言通过。");
process.exit(0);
