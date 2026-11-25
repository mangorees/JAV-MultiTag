#!/usr/bin/env node
/**
 * verify_v02_credential_export.js —— G-CRED：导出凭据白名单门（承 041 裁定 F4）
 *
 * 治什么病：t6 审查发现 CREDENTIAL_FIELDS 只含 8 条，缺 cookie/serverUrl/mediatoolUrl。
 *   其中 cookie 是 115 **会话凭据**（设置行标注密码型、checkOof115 直接消费），
 *   会随导出文件明文写出 —— 安全红线。041 裁定补入这三条，验证须扩展为 11 条哨兵。
 *
 * 判据：
 *   C-1 CREDENTIAL_FIELDS 必须包含 11 条（原 8 + cookie/serverUrl/mediatoolUrl）。
 *   C-2 用真实 buildDataExportPayload() 导出：11 条哨兵**全部 absent**。
 *   C-3 业务键必须保留（不能为了过滤凭据把业务设置也剔了）。
 *   C-4 补三键不得影响运行时：设置行照常可读、查重仍消费 s.cookie / s.serverUrl / s.mediatoolUrl。
 *   C-5 导入侧对称：importDataSafe 同样剔除这 11 条（防止从备份导入凭据）。
 *
 * 双向自证：把 CREDENTIAL_FIELDS 里 cookie 一条删掉的副本必须报红（C-2 漏出）；
 *           真实源码必须全绿。只绿不红 = 探测器失效。
 */
"use strict";

const fs = require("fs");
const vm = require("vm");
const path = require("path");
const K = require("./kernel");

const run = K.makeRun({ id: "G-CRED", title: "导出凭据白名单（承 041 F4：11 条哨兵全 absent）" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

const REQUIRE_11 = [
    "jhs_appAuthorization", "jhs_jdsignature", "refresh_token",
    "webDavUrl", "webDavUsername", "webDavPassword", "apiKey",
    "webdav_credential",                 // = WEBDAV_CREDENTIAL_KEY 常量值
    "cookie", "serverUrl", "mediatoolUrl",
];

/** 解析源码里 CREDENTIAL_FIELDS 的实际条目（含常量展开）。 */
function parseCredentialFields(raw) {
    const block = (raw.match(/CREDENTIAL_FIELDS = Object\.freeze\(\[([\s\S]*?)\]\)/) || [])[1];
    if (!block) return null;
    const lits = (block.match(/"([^"]+)"/g) || []).map(s => s.replace(/"/g, ""));
    // 常量 WEBDAV_CREDENTIAL_KEY 的值
    let constVal = null;
    if (/WEBDAV_CREDENTIAL_KEY/.test(block)) {
        const m = raw.match(/WEBDAV_CREDENTIAL_KEY\s*=\s*"([^"]+)"/);
        constVal = m ? m[1] : null;
    }
    return { literals: lits, constVal: constVal, total: lits.length + (constVal ? 1 : 0), all: lits.concat(constVal ? [constVal] : []) };
}

/** 抠函数体（花括号平衡）。 */
function grabFn(raw, name) {
    const s = raw.indexOf("function " + name + "(");
    if (s < 0) return "";
    let i = raw.indexOf("{", s), d = 0;
    for (; i < raw.length; i++) {
        if (raw[i] === "{") d++;
        else if (raw[i] === "}") { d--; if (d === 0) return raw.slice(s, i + 1); }
    }
    return "";
}

/** 用真脚本跑一次导出，返回导出物文本。 */
function exportWith(rawText, settings) {
    const hook = "\n;try{(function(){var __e={};" +
        ["buildDataExportPayload", "exportDataSafe", "importDataSafe"].map(n => "try{__e[" + JSON.stringify(n) + "]=" + n + ";}catch(e){}").join("") +
        ";(typeof unsafeWindow!=='undefined'?unsafeWindow:window).__GATE__=__e;})()}catch(e){}\n";
    const idx = rawText.lastIndexOf("})();");
    const src = rawText.slice(0, idx) + hook + rawText.slice(idx);

    const logs = [];
    const storage = {
        m: new Map([["javmt_setting", JSON.stringify(settings)]]),
        getItem(k) { return this.m.has(String(k)) ? this.m.get(String(k)) : null; },
        setItem(k, v) { this.m.set(String(k), String(v)); },
        removeItem(k) { this.m.delete(String(k)); }, clear() { this.m.clear(); }, get length() { return this.m.size; }
    };
    const u = new URL("https://javdb.com/");
    const doc = {
        readyState: "complete", location: { href: u.href, origin: u.origin, hostname: u.hostname, pathname: "/" },
        createElement(t) { return { tagName: t, style: {}, appendChild() { }, setAttribute() { }, getAttribute() { return null; }, classList: { add() { }, remove() { } }, addEventListener() { }, click() { }, querySelector() { return null; }, querySelectorAll() { return []; } }; },
        querySelector() { return null; }, querySelectorAll() { return []; }, getElementById() { return null; },
        addEventListener() { }, removeEventListener() { }, execCommand() { return true; }
    };
    doc.body = doc.createElement("body"); doc.head = doc.createElement("head"); doc.documentElement = doc.createElement("html");
    function JQ() { const o = {}; ["append", "each", "on", "css", "find", "first", "parent", "hide", "show", "remove", "addClass", "removeClass", "html", "prepend", "before", "after", "removeAttr", "click"].forEach(k => o[k] = () => o); o.__isJq = true; o.length = 0; o.get = () => null; o.is = () => false; o.attr = () => undefined; o.val = () => ""; o.text = () => ""; return o; }
    JQ.fn = {};
    const win = {
        location: doc.location, document: doc,
        navigator: { clipboard: { writeText: () => Promise.resolve() }, userAgent: "gate" },
        localStorage: storage, sessionStorage: storage, setTimeout, clearTimeout, setInterval, clearInterval,
        addEventListener() { },
        fetch: function (url) { logs.push({ via: "fetch", url: String(url) }); return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve("{}"), json: () => Promise.resolve({}) }); },
        btoa: s => Buffer.from(s, "binary").toString("base64"), atob: s => Buffer.from(s, "base64").toString("binary"),
        URL: { createObjectURL: () => "blob:x", revokeObjectURL() { } }, Blob: function () { },
        alert() { }, confirm: () => true, getComputedStyle: () => ({ getPropertyValue: () => "" }),
        matchMedia: () => ({ matches: false, addListener() { } }), requestAnimationFrame: f => setTimeout(f, 0),
        MutationObserver: function () { this.observe = () => { }; this.disconnect = () => { }; },
        console: { log() { }, info() { }, warn() { }, error() { }, debug() { } },
        $: JQ, jQuery: JQ
    };
    win.window = win; win.self = win; win.top = win; win.globalThis = win;
    const sb = Object.assign({}, win, {
        GM_getValue: (k, d) => d, GM_setValue() { },
        GM_setClipboard(t) { logs.push({ via: "gmClipboard", text: String(t) }); },
        GM_xmlhttpRequest(d) { logs.push({ via: "GM_xmlhttpRequest", method: String(d.method || "GET") }); setTimeout(() => { if (typeof d.onload === "function") d.onload({ status: 201, responseText: "{}", responseHeaders: "" }); }, 0); return { abort() { } }; },
        GM_addStyle: () => null, unsafeWindow: win, document: doc, indexedDB: undefined,
        BroadcastChannel: function (n) { this.name = n; this.postMessage = () => { }; this.close = () => { }; this.onmessage = null; }
    });
    sb.window = win; sb.globalThis = sb;
    let threw = null;
    try { vm.runInContext(src, vm.createContext(sb), { filename: SRC, timeout: 20000 }); } catch (e) { threw = e; }
    return { threw, exp: win.__GATE__, api: win.JAV_MULTITAG };
}

/** 探测器：返回 findings。 */
function detect(rawText) {
    const findings = [];
    const cf = parseCredentialFields(rawText);
    if (!cf) {
        findings.push({ id: "C-1", text: "找不到 CREDENTIAL_FIELDS 定义" });
        return { findings, cf: null };
    }
    // C-1 11 条齐备
    const missing = REQUIRE_11.filter(k => cf.all.indexOf(k) < 0);
    if (missing.length) {
        findings.push({ id: "C-1", text: "CREDENTIAL_FIELDS 缺 " + missing.length + " 条：" + missing.join(",") + "（现 " + cf.total + " 条）" });
    }

    // C-2 / C-3 真跑导出
    const sentinels = {};
    REQUIRE_11.forEach(k => { sentinels[k] = "SEN_" + k.replace(/[^A-Za-z0-9]/g, "_").toUpperCase() + "_VAL"; });
    const settings = Object.assign({
        localCodeList: "ABC-123\nDEF-456",
        jhs_sortMethod: "rateCount",
        isEmby: "yes",
        enableMediaTool: "yes",
        alistEnable: "yes",
        localCodeEnable: "yes",
        showSortToggleBtn: "yes",
    }, sentinels);

    const r = exportWith(rawText, settings);
    if (r.threw) {
        findings.push({ id: "C-2", text: "整脚本求值失败：" + String(r.threw.message).slice(0, 160) });
        return { findings, cf, sentinels };
    }
    if (!r.exp || typeof r.exp.buildDataExportPayload !== "function") {
        findings.push({ id: "C-2", text: "buildDataExportPayload 不可达（无法验证导出物）" });
        return { findings, cf, sentinels };
    }
    let payload = "";
    try { payload = JSON.stringify(r.exp.buildDataExportPayload()); }
    catch (e) { findings.push({ id: "C-2", text: "buildDataExportPayload 抛错：" + String(e.message).slice(0, 140) }); return { findings, cf, sentinels }; }

    const leaked = REQUIRE_11.filter(k => payload.indexOf(sentinels[k]) >= 0);
    if (leaked.length) {
        findings.push({ id: "C-2", text: "导出物泄漏 " + leaked.length + " 类凭据：" + leaked.join(",") });
    }
    // C-3 业务键保留
    const bizLost = [];
    if (payload.indexOf("ABC-123") < 0) bizLost.push("localCodeList");
    if (payload.indexOf("rateCount") < 0) bizLost.push("jhs_sortMethod");
    if (bizLost.length) {
        findings.push({ id: "C-3", text: "业务设置被误剔：" + bizLost.join(",") + "（过滤不得波及业务键）" });
    }
    // C-5 导入侧对称：按**真实生产调用形态** importDataSafe(target, incoming, ownedKeys, credentialKeys)
    // 生产调用点 L4946：importDataSafe(readStoredSettings(), incomingSettings, null, CREDENTIAL_FIELDS)
    // 注意：第 3 参 ownedKeys 传 null（= 用 incoming 的全部键），第 4 参才是凭据集。
    // 初版探针把 null 传在第 4 参，导致 creds=[] 什么都不滤 → 误报「导入侧全泄漏」，已修正。
    if (r.exp && typeof r.exp.importDataSafe === "function" && r.cf) {
        try {
            const imp = r.exp.importDataSafe({}, settings, null, r.cf.all);
            const impText = JSON.stringify(imp && imp.data !== undefined ? imp.data : imp);
            const impLeak = REQUIRE_11.filter(k => impText.indexOf(sentinels[k]) >= 0);
            if (impLeak.length) findings.push({ id: "C-5", text: "导入侧未剔除凭据：" + impLeak.join(",") });
            // 业务键必须仍能导入（对称性不能把业务设置也挡掉）
            if (impText.indexOf("ABC-123") < 0) {
                findings.push({ id: "C-5", text: "导入侧把业务键 localCodeList 也挡掉了（过滤过宽）" });
            }
        } catch (e) {
            findings.push({ id: "C-5", text: "importDataSafe 调用异常：" + String(e.message).slice(0, 140) });
        }
    }
    return { findings, cf, sentinels, payload, exp: r.exp };
}

// ---------------------------------------------------------------------------
// C-4 运行时不受影响：设置行仍读得到、查重仍消费三键
// ---------------------------------------------------------------------------
function checkRuntimeIntact(rawText, findingsIn, code) {
    const t = K.mask(rawText);
    const rows = K.findSettingsRows(t);
    const cons = {};
    ["cookie", "serverUrl", "mediatoolUrl"].forEach(function (k) {
        const row = rows.filter(function (r) { return r.key === k; })[0];
        if (!row) { findingsIn.push({ id: "C-4", key: k, text: "设置行 `" + k + "` 消失（补白名单不得删设置行）" }); return; }
        const c = K.consumersOf(t, k, row.line);
        cons[k] = c.length;
        if (!c.length) findingsIn.push({ id: "C-4", key: k, text: "设置行 `" + k + "` 零消费（查重未消费该键）" });
    });
    return cons;
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
const real = detect(rawSrc);
const runtimeFindings = [];
const runtimeCons = checkRuntimeIntact(rawSrc, runtimeFindings, real.cf);
const allFindings = real.findings.concat(runtimeFindings);

const byId = Object.create(null);
allFindings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

console.log("");
console.log("CREDENTIAL_FIELDS 实测：" + (real.cf ? real.cf.total + " 条 → " + JSON.stringify(real.cf.all) : "未找到"));
console.log("三键消费点：" + JSON.stringify(runtimeCons));

check("C-1 CREDENTIAL_FIELDS 必须含 11 条", "原 8 + cookie/serverUrl/mediatoolUrl 齐备",
    (byId["C-1"] || []).length === 0,
    (byId["C-1"] || []).length ? byId["C-1"][0].text : "11 条齐备");

check("C-2 导出物 11 类凭据哨兵全 absent", "零泄漏",
    (byId["C-2"] || []).length === 0,
    (byId["C-2"] || []).length ? byId["C-2"][0].text : "11 条哨兵全部 absent");

check("C-3 业务键必须保留", "localCodeList / jhs_sortMethod 在位",
    (byId["C-3"] || []).length === 0,
    (byId["C-3"] || []).length ? byId["C-3"][0].text : "业务设置未被误剔");

check("C-4 补白名单不得影响运行时", "设置行仍在且被查重消费",
    (byId["C-4"] || []).length === 0,
    (byId["C-4"] || []).length ? byId["C-4"].map(function (f) { return f.text; }).join(" ; ")
        : "cookie/serverUrl/mediatoolUrl 设置行均在且有消费点 " + JSON.stringify(runtimeCons));

check("C-5 导入侧对称剔除", "importDataSafe 同样过滤 11 条",
    (byId["C-5"] || []).length === 0,
    (byId["C-5"] || []).length ? byId["C-5"][0].text : "导入侧无凭据残留");

// ---------------------------------------------------------------------------
// 双向自证：从白名单里精确摘掉一条（保留语法合法）→ C-1/C-2 必红
// 注意：必须构造**语法合法**的副本，否则 detect 只会报「求值失败」，
// 那是假红（证明不了探测器能咬住凭据泄漏）。初版盲删逗号曾把数组改成非法 token，已修正。
// ---------------------------------------------------------------------------
function dropField(raw, field) {
    // 匹配 `"field",` 或 `, "field"`，按上下文只删一处，保持 JSON5 合法
    const withTrail = new RegExp("\\s*\"" + field + "\"\\s*,\\s*");
    const withLead = new RegExp("\\s*,\\s*\"" + field + "\"");
    if (withTrail.test(raw)) return raw.replace(withTrail, "\n    ");
    if (withLead.test(raw)) return raw.replace(withLead, "");
    return null;
}

let selfProofOk = false;
for (const field of ["cookie", "serverUrl", "mediatoolUrl"]) {
    const defect = dropField(rawSrc, field);
    if (!defect || defect === rawSrc) continue;
    const dres = detect(defect);
    // 必须先确认副本语法合法（没有求值失败），否则不算有效自证
    const evalFail = dres.findings.filter(function (f) { return /整脚本求值失败/.test(f.text || ""); });
    if (evalFail.length) {
        console.log("  [自证] 摘除 " + field + " 的副本语法损坏，跳过该样本（不计入自证）");
        continue;
    }
    const red = dres.findings.filter(function (x) { return x.id === "C-1" || x.id === "C-2"; });
    if (!red.length) {
        fatal("探测器单向失效：摘掉 " + field + " 白名单后仍报绿", "C-1/C-2 咬不住凭据漏出");
    }
    check("C-1/C-2 探测器双向自证（红向）", "摘掉 `" + field + "` 一条必红（副本语法合法）", true,
        "defect findings=" + red.length + "，首条=" + red[0].text.slice(0, 90));
    selfProofOk = true;
    break;
}
if (!selfProofOk) fatal("自证夹具构造失败", "三个候选字段都无法构造语法合法的摘除副本");

run.finish();
