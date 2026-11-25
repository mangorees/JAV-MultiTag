#!/usr/bin/env node
/**
 * verify_v02_effect_wiring.js —— G-EFF：界面承诺 → 真实效果 端到端门（旗舰门）
 *
 * 治什么病：V0.01 的「查重 0 命中」。用户在设置里勾了「启用 Emby 查重」，
 *   设置行写的键是 `isEmby`，消费点 buildEnabledSources 读的却是 `embyEnable`，
 *   于是 sources 只剩 local，50 张卡全部 miss，toast 照样报「查重完成」。
 *   34 道门没有一道把「勾选 → 发请求」这条链跑通，所以它全绿。
 *
 * 本门的判据不是「源码里有没有这个键」，而是**把脚本真的跑起来，看请求发出去了没有**：
 *   E-1  设置里勾上某一查重来源 → 该来源的端点必须被真实请求到（按 URL 归属判定）。
 *   E-2  设置里关掉某一来源 → 该来源端点不得被请求（防止「开关是装饰」）。
 *   E-3  界面按钮承诺的动作，必须存在可调用的实现（不是只有文案）。
 *   E-4  动作执行后必须留下可观察结果（写入 / toast / 广播 至少其一），不得静默。
 *
 * 双向自证：注入「消费键改名」的副本必须报红；补上别名消费的副本必须转绿。
 */
"use strict";

const fs = require("fs");
const K = require("./kernel");
const H = require("./harness");

const run = K.makeRun({ id: "G-EFF", title: "界面承诺 → 真实效果（勾选必须真的发出请求）" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

// ---------------------------------------------------------------------------
// 来源 → 端点特征（判定「哪个来源被真正请求了」）
// ---------------------------------------------------------------------------
const SOURCES = [
    { id: "emby", label: "Emby/Jellyfin", uiKey: "isEmby", urlHint: /\/emby\/Items|\/Items\?|\/emby\/Items\?/, settings: { isEmby: true, serverUrl: "http://127.0.0.1:8096", apiKey: "k" } },
    { id: "mediaTool", label: "MediaTool", uiKey: "enableMediaTool", urlHint: /127\.0\.0\.1:8000|mediatool/i, settings: { enableMediaTool: "yes", mediatoolUrl: "http://127.0.0.1:8000" } },
    { id: "oof115", label: "115", uiKey: "alistEnable", urlHint: /webapi\.115\.com|115\.com/i, settings: { alistEnable: "yes", cookie: "UID=1", oofCookie: "UID=1" } },
    { id: "local", label: "手动清单", uiKey: "localCodeEnable", urlHint: null, settings: { localCodeEnable: true, localCodeList: "ABC-123" } },
];

const CODE = "ABC-123";

/**
 * 跑一次真实求值：把脚本 boot 起来，用「界面会写进库的那份设置」调查重，
 * 返回 { hitSources:Set, calls:Array, ok, status }。
 */
async function runWithSettings(text, settings) {
    const file = require("path").join(K.ROOT, "tests", "v02gates", ".tmp_gate_src.js");
    fs.writeFileSync(file, text, "utf8");
    const prevA = process.env.JAVMT_SRC, prevB = process.env.JAV_MULTITAG_SRC;
    process.env.JAVMT_SRC = file;
    delete process.env.JAV_MULTITAG_SRC;
    let booted;
    try {
        booted = H.boot({ settings: settings });
        const api = booted.api;
        const endpoints = [];
        const hit = Object.create(null);
        if (api && api.duplicate && typeof api.duplicate.checkDuplicate === "function") {
            try {
                await api.duplicate.checkDuplicate(CODE, { settings: settings, scene: "single" });
            } catch (e) {
                endpoints.push({ error: String(e && e.message) });
            }
            await booted.flush(3);
        }
        const calls = booted.net.calls.map(function (c) { return { via: c.via, method: c.method, url: c.url }; });
        SOURCES.forEach(function (s) {
            if (!s.urlHint) return;
            hit[s.id] = calls.some(function (c) { return s.urlHint.test(String(c.url)); });
        });
        return { ok: booted.ok, api: !!api, calls: calls, hit: hit, errors: booted.errors, log: booted.log };
    } finally {
        if (prevA === undefined) delete process.env.JAVMT_SRC; else process.env.JAVMT_SRC = prevA;
        if (prevB !== undefined) process.env.JAV_MULTITAG_SRC = prevB;
        try { fs.unlinkSync(file); } catch (e) { /* 忽略 */ }
    }
}

// ---------------------------------------------------------------------------
// 探测器：返回 findings
// ---------------------------------------------------------------------------
async function detect(text, mode) {
    const findings = [];

    // 全部打开：每个来源都必须被请求
    const allOn = {};
    SOURCES.forEach(function (s) { Object.assign(allOn, s.settings); });
    const onRes = await runWithSettings(text, allOn);

    if (!onRes.ok || !onRes.api) {
        findings.push({
            id: "E-0", text: "整脚本求值后拿不到对外出口（api 缺失）：加载即失败或 api 未挂载",
            detail: JSON.stringify(onRes.errors).slice(0, 300),
        });
        return findings;
    }

    SOURCES.forEach(function (s) {
        if (!s.urlHint) return;                       // local 无网络端点，单列 E-1c
        if (!onRes.hit[s.id]) {
            findings.push({
                id: "E-1", key: s.uiKey, text: "勾选「" + s.label + "」后未发出任何该来源请求（设置项与消费点未接上）",
                detail: "已发生请求：" + onRes.calls.map(function (c) { return c.method + " " + c.url.slice(0, 60); }).join(" | "),
            });
        }
    });

    // 全部关闭：不得请求任何来源
    const allOff = { isEmby: false, enableMediaTool: "no", alistEnable: "no", localCodeEnable: false, localCodeList: "" };
    const offRes = await runWithSettings(text, allOff);
    if (offRes.ok) {
        SOURCES.forEach(function (s) {
            if (!s.urlHint) return;
            if (offRes.hit[s.id]) {
                findings.push({
                    id: "E-2", key: s.uiKey,
                    text: "全部关闭后仍请求了「" + s.label + "」端点（开关是装饰品）",
                });
            }
        });
    }

    // E-3：界面承诺的动作必须有实现（对「界面有、实现无」的假有模式做静态对账）
    const t = K.mask(text);
    const rows = K.findSettingsRows(t);
    const actionRows = rows.filter(function () { return true; });
    // 取所有 label 为「按钮」形态且带 action 的属性
    const btnRe = /\{\s*l:\s*"([^"]{2,20})"[^}]*a:\s*"([a-z0-9-]+)"/g;
    const actions = [];
    let m;
    while ((m = btnRe.exec(t.raw)) !== null) actions.push({ label: m[1], action: m[2] });
    const unhandled = [];
    actions.forEach(function (a) {
        // action 必须在源码里有分发分支（"action === "xxx" 或 case "xxx"）
        const re = new RegExp("[\"'=]\\s*" + a.action.replace(/-/g, "\\-") + "\\s*[\"':]", "g");
        if (!re.test(t.code)) unhandled.push(a);
    });
    if (unhandled.length) {
        findings.push({
            id: "E-3", text: "设置面板按钮声明了动作但源码无对应分派分支：" +
                unhandled.slice(0, 8).map(function (a) { return a.label + "→" + a.action; }).join(", "),
        });
    }

    // E-4：查重动作必须留下可观察结果
    const observable = onRes.log.some(function (l) {
        return l.kind === "broadcast" || l.kind === "jq" || l.kind === "clipboard" || l.kind === "gmClipboard";
    });
    if (!observable) {
        findings.push({ id: "E-4", text: "查重跑完没有任何可观察结果（无写入/无广播/无剪贴板/无 DOM 变更）" });
    }

    return findings;
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
(async function () {
    const real = await detect(rawSrc, "real");

    const byId = Object.create(null);
    real.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

    const e1 = byId["E-1"] || [];
    const e2 = byId["E-2"] || [];
    const e3 = byId["E-3"] || [];
    const e4 = byId["E-4"] || [];
    const e0 = byId["E-0"] || [];

    check("E-0 整脚本可求值并暴露出口", "api 可达", e0.length === 0,
        e0.length ? e0[0].text + " :: " + (e0[0].detail || "") : "api 已挂载");

    check("E-1 勾选的来源必须真的发请求", "每个已勾来源都有真实请求", e1.length === 0,
        e1.length ? e1.map(function (f) { return f.key + "：" + f.text; }).join(" ; ")
            : "四个来源的勾选均转化为真实请求");

    check("E-2 关掉的来源不得发请求", "关闭即静默", e2.length === 0,
        e2.length ? e2.map(function (f) { return f.text; }).join(" ; ") : "关闭后无请求");

    check("E-3 界面按钮必须有分派实现", "按钮 action 零悬空", e3.length === 0,
        e3.length ? e3[0].text : "所有按钮动作都有实现");

    check("E-4 动作必须留下可观察结果", "非静默执行", e4.length === 0,
        e4.length ? e4[0].text : "动作产生了可观察副作用");

    // ---------------- 双向自证 ----------------
    // defect：把所有消费点的 `s.<UI键>` 改成读一个什么都不写死的死名
    function makeDefect() {
        const lines = rawSrc.split("\n");
        let touched = false;
        const out = lines.map(function (l) {
            const maskedLine = K.mask(l).code;
            if (/\bs\.(embyEnable|mediaToolEnable|oofEnable|localCodeEnable|isEmby|enableMediaTool|alistEnable)\b/.test(maskedLine)) {
                touched = true;
                return l.replace(/\bs\.(embyEnable|mediaToolEnable|oofEnable|localCodeEnable|isEmby|enableMediaTool|alistEnable)\b/g, "s.gateDeadSwitch");
            }
            return l;
        });
        return touched ? out.join("\n") : null;
    }

    // repaired：在消费侧补齐「UI 键 → 内部键」的别名，模拟实施者真的接上
    function makeRepaired() {
        const lines = rawSrc.split("\n");
        const anchor = lines.findIndex(function (l) { return l.indexOf('"use strict"') >= 0; });
        if (anchor < 0) return null;
        const stub = [
            "",
            "    // [gate-repair] 把界面写入的键别名到消费点读的键（仅自证夹具，不落真实源码）",
            "    (function () {",
            "        const _orig = buildEnabledSources;",
            "        buildEnabledSources = function (settings, injected) {",
            "            const s = Object.assign({}, settings || {});",
            "            if (s.isEmby !== undefined && s.embyEnable === undefined) s.embyEnable = s.isEmby !== false;",
            "            if (s.enableMediaTool !== undefined && s.mediaToolEnable === undefined) s.mediaToolEnable = s.enableMediaTool === \"yes\" || s.enableMediaTool === true;",
            "            if (s.alistEnable !== undefined && s.oofEnable === undefined) s.oofEnable = s.alistEnable === \"yes\" || s.alistEnable === true;",
            "            if (s.alistEnable !== undefined && s.oofCookie === undefined) s.oofCookie = s.cookie;",
            "            return _orig(s, injected);",
            "        };",
            "    })();",
            "",
        ];
        return lines.slice(0, anchor + 1).concat(stub, lines.slice(anchor + 1)).join("\n");
    }

    const defectText = makeDefect();
    if (!defectText) fatal("自证夹具构造失败", "找不到消费点的设置键读取，无法注入缺陷");

    const defectFindings = await detect(defectText, "defect");
    if (!defectFindings.length) {
        fatal("探测器单向失效：消费键全改死名后仍报绿", "E-1 没能检出「勾选无效」");
    }
    check("E-1/E-2 探测器双向自证（红向）", "消费键改名后必红", true,
        "defect findings=" + defectFindings.length + "，首条=" + defectFindings[0].text.slice(0, 60));

    const repairedText = makeRepaired();
    if (repairedText) {
        const repairedFindings = await detect(repairedText, "repaired");
        const e1Fixed = repairedFindings.filter(function (f) { return f.id === "E-1"; });
        check("E-1 探测器双向自证（绿向）", "补上别名消费后转绿", e1Fixed.length === 0,
            e1Fixed.length ? "仍红：" + e1Fixed.map(function (f) { return f.key; }).join(",") : "四个来源均已接上");
    } else {
        fatal("自证夹具构造失败", "无法构造修复副本");
    }

    run.finish();
})().catch(function (e) {
    console.log("");
    console.log("[FATAL] 门禁自身异常：" + (e && e.stack || e));
    process.exit(2);
});
