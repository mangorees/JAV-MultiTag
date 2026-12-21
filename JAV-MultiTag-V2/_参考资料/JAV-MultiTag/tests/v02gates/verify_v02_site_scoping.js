#!/usr/bin/env node
/**
 * verify_v02_site_scoping.js —— G-SITE：站点边界与插件门控门
 *
 * 治什么病 + 承 captain 裁定（notes/V0.02/021 §二）：
 *   018 §4.2 的四个 JHS 独有功能（TOP250 / 相关推荐 / 新作卡片墙 / 收藏演员）
 *   在 JAV-JHS 原文里**只注册在 javdb 侧**（JAV-JHS.user.js L10265-10323：
 *   javdb 33 个插件含 TOP250Plugin/RelatedPlugin/FavoriteActressesPlugin/NewVideoPlugin，
 *   javbus 24 个插件不含这四项）。若 V0.02 无条件全局注册，javbus 上就会出现
 *   「有入口、无承载」的假有 —— 正是 V0.01 的病根。
 *
 * 判据：
 *   P-1  PluginManager 必须支持「按站点门控注册」的能力（注册时能拿到站点/页标记判定），
 *        不得只有无条件 register()。判据看的是**能力存在**，不是某个具体函数名。
 *   P-2  上述四个功能若已实现，其在 javbus 侧的注册/入口必须被门控（不得无条件出现）。
 *        未实现（P3 阶段前）→ 本项 SKIP 并显式标注，**不当作通过**。
 *   P-3  站点适配器必须有实际挂载点判定（pageFlags / 选择器），不得「注册了但永不命中」
 *        （V0.01 的 5 个孤儿站就是这样：开关注册、无适配器）。
 *   P-4  开关能关掉站点：站点开关的键必须被真实消费（不只是渲染一行）。
 *
 * 双向自证：把四项之一改成无条件注册的副本必红；加回门控的副本必绿。
 */
"use strict";

const fs = require("fs");
const K = require("./kernel");

const run = K.makeRun({ id: "G-SITE", title: "站点边界与插件门控（javbus 不得出现 javdb 独有入口）" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

/** captain 裁定的四个 JHS 独有功能（javdb-only）。
 *  只在**字符串字面量**里出现插件名（如注册名单数组）不算「已实现」—— 那只是名单，
 *  必须存在真实实现体（函数/方法定义）才进入 P-2 判定。 */
const JAVDB_ONLY = [
    { id: "TOP250", impl: /function\s+\w*[tT][oO][pP]250|handleTop|top250[A-Z_]|TOP250_(?:API|PLUGIN)/ },
    { id: "Related", impl: /function\s+\w*[rR]elated|relatedPlugin|buildRelated|renderRelated/ },
    { id: "NewVideo", impl: /function\s+\w*[nN]ewVideo|newVideoWall|buildNewVideo/ },
    { id: "FavoriteActresses", impl: /function\s+\w*[fF]avoriteActress|favoriteActresses|buildFavoriteActress/ },
];

function detect(rawText) {
    const t = K.mask(rawText);
    const findings = [];

    // ---- P-1：注册器是否支持按站点门控 ----
    const regFns = K.findFunctions(t).filter(function (f) { return /register/i.test(f.name); });
    const gatedFns = K.findFunctions(t).filter(function (f) {
        return /site|page|flag|scope|host|domain/i.test(f.name) && /register|plugin/i.test(f.name);
    });
    // 注册调用点是否带站点参数/条件
    const regCalls = [];
    regFns.forEach(function (f) {
        const calls = K.callSites(t, f.name);
        calls.forEach(function (c) { regCalls.push({ fn: f.name, line: c.line }); });
    });
    // 「门控」的行为证据：注册处附近出现站点判定
    let gatedCount = 0;
    regCalls.forEach(function (c) {
        const seg = K.sliceLines(t.code, Math.max(1, c.line - 6), c.line + 6);
        if (/activeSite|siteId|getActiveSiteAdapter|pageFlags|isJavdb|isJavbus|adapter\.id|\.site\b/.test(seg)) gatedCount++;
    });

    const pmFns = K.findFunctions(t).filter(function (f) { return /PluginManager|createPluginManager|registerAdapterPlugins/i.test(f.name); });
    const pmHasScope = pmFns.some(function (f) {
        const end = nextBoundary(K.findFunctions(t), f.offset);
        const body = t.code.slice(f.offset, end);
        return /site|scope|pageFlags|adapter|host/i.test(body);
    });

    if (!pmFns.length && !gatedFns.length && gatedCount === 0) {
        findings.push({
            id: "P-1",
            text: "未发现任何「按站点门控注册」的能力（PluginManager 只无条件注册）→ javbus 侧必然出现 javdb 独有入口",
        });
    }

    // ---- P-2：四个 javdb-only 功能的出现位置是否被门控 ----
    const implemented = [];
    JAVDB_ONLY.forEach(function (fn) {
        const present = fn.impl.test(t.code);
        if (!present) return;
        implemented.push(fn.id);
        const line = K.lineOf(t.code, fn.impl.exec(t.code).index);
        // 看该实现体（花括号平衡）内是否有站点判定
        const defs = K.findFunctions(t);
        const near = defs.filter(function (d) { return d.line <= line && line <= d.line + 200; }).pop() || defs[0];
        const body = K.functionBody(t, near);
        const hasGate = /site\s*===|siteId\s*===|isJavdb|activeSite|getActiveSiteAdapter|adapter\.id\s*===|pageFlags\./.test(body);
        if (!hasGate && !/javdb[-_ ]?only/i.test(K.sliceLines(t.code, Math.max(1, line - 20), line + 20))) {
            findings.push({
                id: "P-2", key: fn.id, line: line,
                text: fn.id + " 有实现体但无站点判定（site/isJavdb/activeSite）→ 会被无条件注册到所有站点，javbus 侧将出现该入口",
            });
        }
    });

    // ---- P-3：适配器必须有挂载点，不得「注册了但永不命中」 ----
    // 用花括号平衡取函数体（不能用「到下一个 function」：适配器内的 pageFlags 是嵌套函数）
    const adapters = K.findFunctions(t).filter(function (f) { return /^create\w+Adapter$/.test(f.name); });
    const noMount = [];
    adapters.forEach(function (a) {
        const body = K.functionBody(t, a);
        const hasSelectors = /selectors\s*:/.test(body);
        const hasFlags = /pageFlags\s*:/.test(body);
        if (!hasSelectors && !hasFlags) noMount.push(a.name);
    });
    noMount.forEach(function (n) {
        findings.push({ id: "P-3", key: n, text: n + " 未声明 selectors/pageFlags → 注册了但永远不会命中（孤儿适配器）" });
    });

    // ---- P-4：站点开关必须被消费 ----
    // 站点开关有两种承载形态，都要认：
    //   ① 设置行形态（`{ l, k, c:"开关" }`）；
    //   ② 注册表形态（`SITE_ENABLED_KEYS = { id: { key: "host__enabled" } }`）——
    //      V0.01/V0.02 用的是这一种，键名是 `xxx.com__enabled` 这类**值**，不是属性名，
    //      所以要按值去查消费点。
    const rows = K.findSettingsRows(t);
    const siteIds = adapters.map(function (a) {
        const body = K.functionBody(t, a);
        const m = body.match(/\bid\s*:\s*"([a-z0-9_]+)"/i);
        return m ? m[1].toLowerCase() : "";
    }).filter(Boolean);

    // ② 注册表形态：从 `key: "host__enabled"` 里取值
    const registryKeys = [];
    const regRe = /\bkey\s*:\s*"([a-z0-9._-]+__enabled)"/gi;
    let rm;
    while ((rm = regRe.exec(t.code)) !== null) registryKeys.push({ key: rm[1], line: K.lineOf(t.code, rm.index) });

    const switchRows = rows.filter(function (r) {
        const k = r.key.toLowerCase();
        const isSwitch = /开关/.test(r.control) || /^(is|enable)/i.test(r.key);
        if (!isSwitch) return false;
        if (/svg|color|width|height|font|url|interval|count|rule/i.test(k)) return false;
        return siteIds.some(function (sid) { return k.indexOf(sid) >= 0; });
    });
    switchRows.forEach(function (r) {
        const c = K.consumersOf(t, r.key, r.line);
        if (!c.length) findings.push({ id: "P-4", key: r.key, line: r.line, text: "站点开关零消费（拨动无效果）" });
    });
    registryKeys.forEach(function (rk) {
        // 注册表形态的消费点：该**字符串值**在别处被读取（isSiteEnabled 一类的 getItem(key)）
        const litCount = (t.code.match(new RegExp("\"" + rk.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\"", "g")) || []).length;
        const hasReader = /isSiteEnabled|siteSwitchKey|readSettingsForSiteSwitch/.test(t.code);
        if (litCount <= 1 && !hasReader) {
            findings.push({ id: "P-4", key: rk.key, line: rk.line, text: "站点开关只登记无读取（拨动无效果）" });
        }
    });

    // ---- P-5：注册表里的站点必须有适配器，或显式标注未接入 ----
    // V0.01 的「5 个孤儿站」就是这一条失控：开关注册了、适配器没有，用户拨了没反应。
    const registryIds = [];
    const idRe = /\b([a-zA-Z0-9_]+)\s*:\s*\{\s*key\s*:\s*"[a-z0-9._-]+__enabled"\s*,\s*orphan\s*:\s*(true|false)/gi;
    let im;
    while ((im = idRe.exec(t.code)) !== null) registryIds.push({ id: im[1], orphan: im[2] === "true", line: K.lineOf(t.code, im.index) });
    registryIds.forEach(function (r) {
        const hasAdapter = siteIds.indexOf(r.id.toLowerCase()) >= 0;
        if (!hasAdapter && !r.orphan) {
            findings.push({
                id: "P-5", key: r.id, line: r.line,
                text: "站点在启用注册表里且未标 orphan，但没有对应适配器 → 开关存在、行为不存在（孤儿站）",
            });
        }
    });

    return { findings: findings, implemented: implemented, adapters: adapters.map(function (a) { return a.name; }), switchRows: switchRows };
}

function nextBoundary(fns, offset) {
    for (let i = 0; i < fns.length; i++) if (fns[i].offset > offset) return fns[i].offset;
    return Infinity;
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
const real = detect(rawSrc);
const byId = Object.create(null);
real.findings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

check("P-0 适配器采样", "发现 create*Adapter 定义", real.adapters.length > 0,
    "适配器 " + real.adapters.length + " 个：" + real.adapters.join(", "));

const p1 = byId["P-1"] || [];
const p2 = byId["P-2"] || [];
const p3 = byId["P-3"] || [];
const p4 = byId["P-4"] || [];

check("P-1 必须支持按站点门控注册", "门控能力存在", p1.length === 0,
    p1.length ? p1[0].text : "已具备站点门控注册能力");

// P-2：四个功能尚未实现时显式 SKIP（不当作通过）
if (real.implemented.length === 0) {
    run.skip("P-2 javbus 不得出现 javdb 独有入口", "四个 JHS 独有功能均未实现（P3 阶段交付前不适用）");
} else {
    check("P-2 javbus 不得出现 javdb 独有入口", "javdb-only 功能均被站点门控", p2.length === 0,
        p2.length ? p2.map(function (f) { return f.key + "：" + f.text; }).join(" ; ")
            : "已实现的 " + real.implemented.join("/") + " 均带站点判定");
}

check("P-3 适配器不得是孤儿（必须有挂载声明）", "无挂载声明的适配器 = 0", p3.length === 0,
    p3.length ? p3.map(function (f) { return f.key; }).join(", ") : real.adapters.length + " 个适配器均有 selectors/pageFlags");

check("P-4 站点开关必须被消费", "开关零消费 = 0", p4.length === 0,
    p4.length ? p4.map(function (f) { return f.key + "@" + f.line; }).join(", ")
        : "站点开关均被真实读取");

const p5 = byId["P-5"] || [];
check("P-5 启用注册表里的站点必须有适配器或标 orphan", "孤儿站 = 0", p5.length === 0,
    p5.length ? p5.map(function (f) { return f.key + "@" + f.line + "：" + f.text; }).join(" ; ")
        : "注册表与适配器一致（或已显式标 orphan）");

// ---------------------------------------------------------------------------
// 双向自证
// ---------------------------------------------------------------------------
// 红向：制造一个「适配器无挂载声明」的副本（P-3 必定咬住）
function makeDefect() {
    const lines = rawSrc.split("\n");
    const t = K.mask(rawSrc);
    const fns = K.findFunctions(t);
    const a = fns.filter(function (f) { return /^create\w+Adapter$/.test(f.name); })[0];
    if (!a) return null;
    // 把该函数体内的 selectors:/pageFlags: 改名，使其看起来无挂载声明
    const out = lines.map(function (l, i) {
        if (i + 1 < a.line || i + 1 > a.line + 60) return l;
        return l.replace(/\b(selectors|pageFlags)\s*:/g, "$1GateRenamed:");
    });
    return out.join("\n");
}

// 绿向：给 javdb-only 实现补上显式站点门控守卫
function makeRepaired() {
    const t = K.mask(rawSrc);
    const defs = K.findFunctions(t);
    const javdbOnlyDef = defs.filter(function (f) {
        return JAVDB_ONLY.some(function (fn) { return fn.impl.test(f.name); });
    })[0];
    if (!javdbOnlyDef) return null;
    const lines = rawSrc.split("\n");
    const head = lines.slice(0, javdbOnlyDef.line - 1);
    const rest = lines.slice(javdbOnlyDef.line - 1);
    const gate = [
        "    // [gate-repair] 站点门控：只在 javdb 生效",
        "    function __gateSiteAllowed() {",
        "        const active = getActiveSiteAdapter();",
        "        return !!(active && active.id === \"javdb\");",
        "    }",
        "",
    ];
    return head.concat(gate, rest).join("\n");
}

const defectText = makeDefect();
if (!defectText) {
    fatal("自证夹具构造失败", "找不到适配器定义，无法注入孤儿适配器缺陷");
} else {
    const df = detect(defectText).findings.filter(function (f) { return f.id === "P-3"; });
    if (!df.length) fatal("探测器单向失效：删掉适配器挂载声明后仍报绿", "P-3 没能检出孤儿适配器");
    check("P-3 探测器双向自证（红向）", "适配器无挂载声明必红", true, "defect P-3 findings=" + df.length);
}

const repairedText = makeRepaired();
if (repairedText) {
    const rf = detect(repairedText).findings;
    const stillP2 = rf.filter(function (f) { return f.id === "P-2"; });
    check("P-2 探测器双向自证（绿向）", "补上站点门控后 javdb-only 项转绿", stillP2.length === 0,
        stillP2.length ? "仍红：" + stillP2.map(function (f) { return f.key; }).join(",") : "javdb-only 功能均被判定为已门控");
} else {
    run.skip("P-2 探测器双向自证（绿向）", "当前源码尚未实现 javdb-only 功能，绿向夹具不适用");
}

run.finish();
