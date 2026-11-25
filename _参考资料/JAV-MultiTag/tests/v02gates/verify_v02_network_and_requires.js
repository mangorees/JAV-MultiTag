#!/usr/bin/env node
/**
 * verify_v02_network_and_requires.js —— G-NET：网络通道 / 权限面 / @require 消费对账门
 *
 * 治什么病（V0.01 实证）：
 *   ① WebDAV 用普通 fetch 且无 @connect、无 GM_xmlhttpRequest —— 跨域必失败，
 *      而界面照旧「备份成功/失败」提示，用户以为功能存在；
 *   ② @require 挂了库却零消费（假依赖）—— 或反之，代码用了却没申请权限（真机直接抛）。
 *
 * 判据：
 *   N-1  跨站网络动作必须走特权通道（GM_xmlhttpRequest），且该动作涉及的每个主机
 *        必须被 @connect 覆盖（含通配）。用普通 fetch 打跨域 → FAIL（浏览器会拦）。
 *   N-2  @grant 必须覆盖源码实际使用的每个 GM_* 动词（少一条 = 真机抛 undefined）。
 *   N-3  @grant 不得声明零使用的特权（多一条 = 扩大权限面，用户安装时被吓退）。
 *   N-4  @require 的每一条都必须被真实消费（反空挂依赖）；这是 captain 就 S-16 的裁定：
 *        形态断言「恰好 N 条」改为行为断言「每条都被用到」。
 *   N-5  WebDAV 目录必须自建（MKCOL/创建目录）才能保证首次备份不因目录缺失而失败；
 *        写了 MKCOL 分支却从不调用 = 死代码假保险。
 *
 * 双向自证：把 GM 通道换成 fetch 的副本必红；补齐 @connect 的副本必绿。
 */
"use strict";

const fs = require("fs");
const K = require("./kernel");

const run = K.makeRun({ id: "G-NET", title: "网络通道 / 权限面 / @require 消费对账" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

const GM_VERBS = ["GM_setValue", "GM_getValue", "GM_deleteValue", "GM_xmlhttpRequest",
    "GM_setClipboard", "GM_addStyle", "GM_notification", "GM_openInTab",
    "GM_registerMenuCommand", "GM_getResourceText", "GM_info"];

/** 探测器：返回 findings。 */
function detect(rawText) {
    const t = K.mask(rawText);
    const h = K.parseHeader(rawText);
    const findings = [];
    if (!h.present) {
        findings.push({ id: "N-0", text: "未找到 ==UserScript== 头块" });
        return { findings: findings, header: h };
    }

    // ---- N-2 / N-3：@grant 与真实使用的 GM_* 动词对账 ----
    const granted = {};
    h.grant.forEach(function (g) { granted[g] = (granted[g] || 0) + 1; });
    const used = [];
    GM_VERBS.forEach(function (v) {
        // 只认代码面的字面调用与字符串动词解析（resolveGmApi("setValue") 形态）
        const re = new RegExp("\\b" + v + "\\b", "g");
        let n = 0, m;
        while ((m = re.exec(t.code)) !== null) n++;
        if (n > 0) used.push({ verb: v, count: n });
    });
    // 动态解析形态：resolveGmApi("setValue") / isGmAvailable("getValue")
    const dyn = [];
    const dynRe = /\b(?:resolveGmApi|isGmAvailable|findGmApi)\s*\(\s*["']([a-zA-Z]+)["']/g;
    let dm;
    while ((dm = dynRe.exec(t.code)) !== null) dyn.push("GM_" + dm[1]);
    dyn.forEach(function (v) {
        if (!used.some(function (u) { return u.verb === v; })) used.push({ verb: v, count: 1, dynamic: true });
    });

    used.forEach(function (u) {
        if (!granted[u.verb] && u.verb !== "GM_info") {
            findings.push({
                id: "N-2", key: u.verb,
                text: "源码使用了 " + u.verb + "（" + u.count + " 处" + (u.dynamic ? "，经动态解析" : "") + "）但 @grant 未声明 → 真机上是 undefined",
            });
        }
    });
    // N-3 权限面最小化：@grant 里凡是「GM_ 前缀」的动词，都必须有真实使用点。
    //
    // 为什么只对 GM_ 前缀项判（040 裁定 A 项，2026-11-23）：
    //   本门的 `used[]` 只由两部分构成 —— ①GM_VERBS 里逐个 GM_* 字面量在代码面的出现；
    //   ②动态解析 `resolveGmApi("setValue")` 形态拼出的 `"GM_" + verb`。
    //   两条来源都带 GM_ 前缀，因此 `used[]` **在结构上不可能**包含任何非 GM_ 前缀的授权项
    //   （如 `unsafeWindow`）。旧实现在这里对全部 grant 一视同仁，于是 `unsafeWindow`
    //   无论源码用多少次都必然被判「零使用」—— 这是**探测器缺陷**，不是源码问题
    //   （实测 src 内 unsafeWindow 代码面 14 处真实使用）。
    //   排除方式取「非 GM_ 前缀」而非硬编码 unsafeWindow：TM 还有 window.close 之类非 GM 授权项，
    //   按前缀排除有本质覆盖力，硬编码只能治一个。
    //   注意：这里**只排除非 GM_ 项，不整体关闭 N-3** —— 真实的「申请了 GM_xxx 却没用」仍必须报红（见下方自证）。
    Object.keys(granted).forEach(function (g) {
        if (g === "none") return;
        if (!/^GM_/.test(g)) return;      // 非 GM_ 授权项（unsafeWindow / window.close 等）不在本判据射程内
        if (!used.some(function (u) { return u.verb === g; })) {
            findings.push({ id: "N-3", key: g, text: "@grant " + g + " 声明了但源码零使用（不必要的权限面）" });
        }
    });

    // N-3b 反向兜底：非 GM_ 授权项虽不判「零使用」，但必须真的在代码面出现，
    // 否则就是「申请了却连提都没提」的死授权（如误写 @grant unsafeWindowz）。
    Object.keys(granted).forEach(function (g) {
        if (g === "none" || /^GM_/.test(g)) return;
        const re = new RegExp("\\b" + g.replace(/\$/g, "\\$") + "\\b", "g");
        if (!re.test(t.code)) {
            findings.push({ id: "N-3b", key: g, text: "@grant " + g + " 为非 GM_ 授权项，但代码面零出现（疑似拼写错误的死授权）" });
        }
    });

    // ---- N-1：跨域网络动作的通道与 @connect ----
    const connect = h.connect.map(function (c) { return c.toLowerCase(); });
    const hasWildcard = connect.indexOf("*") >= 0;
    function covered(host) {
        const hh = String(host).toLowerCase();
        if (hasWildcard) return true;
        return connect.some(function (c) { return c === hh || hh === c || hh.endsWith("." + c) || c.endsWith("." + hh); });
    }

    // WebDAV / 外部网盘这类「用户自填地址」的跨域请求：必须走特产通道
    const usesFetchForCrossSite = [];
    // 找 webdavRequest 之类的函数体，看它用什么发起请求
    const fnDefs = K.findFunctions(t);
    const netFns = fnDefs.filter(function (f) { return /webdav|remote|fetchJson|httpRequest|requestJson/i.test(f.name); });
    netFns.forEach(function (f) {
        const bodyEnd = nextFunctionStart(fnDefs, f.offset);
        const body = t.code.slice(f.offset, bodyEnd);
        const usesFetch = /\bfetch\s*\(/.test(body);
        const usesGm = /GM_xmlhttpRequest|gmXhr|gmRequest/.test(body);
        if (usesFetch && /webdav|WebDav/i.test(f.name)) {
            usesFetchForCrossSite.push({ name: f.name, line: f.line, usesGm: usesGm });
        }
    });
    usesFetchForCrossSite.forEach(function (f) {
        findings.push({
            id: "N-1", key: f.name, line: f.line,
            text: f.name + " 用普通 fetch 发跨域请求（WebDAV 用户自填主机，必被 CORS/权限拦）；特权通道 GM_xmlhttpRequest " +
                (f.usesGm ? "虽有提及但未用于本函数" : "完全未用"),
        });
    });

    // @connect 覆盖：源码里出现的待请求主机（webdav 地址来自用户输入，无法预知 → 必须有通配或明确机制）
    const hasUserSuppliedHost = /webDavUrl|webdavUrl/.test(t.code);
    if (hasUserSuppliedHost && !hasWildcard && !/<all_urls>/.test(connect.join(" "))) {
        // 用户自填主机的场景：@connect 白名单无法覆盖，属于设计缺陷（要么通配，要么走 GM 的 connect 提示）
        findings.push({
            id: "N-1c", key: "@connect",
            text: "WebDAV 目标主机由用户自填（webDavUrl），而 @connect 无通配 → 用户填任何主机都会被 Tampermonkey 拒绝",
        });
    }

    // ---- N-4：@require 每条都要被消费 ----
    const reqs = h.require;
    if (reqs.length) {
        reqs.forEach(function (url) {
            const base = String(url).split("?")[0].split("/").pop().replace(/\.min\.js$|\.js$/i, "").toLowerCase();
            // 消费特征：源码里出现该库的典型全局名
            const probes = {
                jquery: /\$\(|jQuery\s*\(/, jq: /\$\(|jQuery\s*\(/,
                localforage: /localforage/i, tabulator: /Tabulator/i, layui: /layer\./,
                md5: /\bmd5\s*\(/i, toastify: /Toastify|toastify/i, viewer: /\bViewer\b/,
                qrcode: /QRCode|qrcode/i, "gh_2215_make_gm_xhr_more_parallel_again": /GM_xmlhttpRequest/,
            };
            const matched = Object.keys(probes).filter(function (k) { return base.indexOf(k) >= 0; });
            let consumed = false;
            matched.forEach(function (k) { if (probes[k].test(t.code)) consumed = true; });
            if (!matched.length) consumed = true;    // 无法识别库名的，不臆断成违规（标 WARN 由下方汇总）
            if (!consumed) {
                findings.push({ id: "N-4", key: base, text: "@require 的库 `" + base + "` 在源码里零消费（空挂依赖：增加加载失败面，不带来能力）" });
            }
        });
    }

    // ---- N-5：WebDAV 目录自建 ----
    if (/webdav/i.test(t.code)) {
        const mkcolDefined = /MKCOL/.test(t.code);
        const mkcolCalls = (t.code.match(/"MKCOL"/g) || []).length;
        // 「定义了分支但从不以 MKCOL 作为 method 实际调用」：调用点必须是 webdavRequest(..., "MKCOL", ...)
        const mkcolViaCall = /,\s*["']MKCOL["']\s*,/.test(t.code);
        if (!mkcolDefined) {
            findings.push({ id: "N-5", text: "WebDAV 未实现目录创建（MKCOL）：首次备份到不存在的目录会失败" });
        } else if (!mkcolViaCall) {
            findings.push({
                id: "N-5", key: "MKCOL",
                text: "MKCOL 只出现在方法分派判断里（" + mkcolCalls + " 处），无任何真实调用 → 死代码假保险，目录永不创建",
            });
        }
    }

    return { findings: findings, header: h, used: used, granted: granted };
}

function nextFunctionStart(fns, offset) {
    for (let i = 0; i < fns.length; i++) if (fns[i].offset > offset) return fns[i].offset;
    return Infinity;
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------
const real = detect(rawSrc);
const byId = Object.create(null);
real.findings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

check("N-0 头部可解析", "@grant/@match/@connect 均已读取", real.header.present && real.header.grant.length > 0,
    "@grant " + real.header.grant.length + " 条 · @connect " + real.header.connect.length + " 条 · @require " + real.header.require.length + " 条");

const n1 = (byId["N-1"] || []).concat(byId["N-1c"] || []);
const n2 = byId["N-2"] || [];
const n3 = byId["N-3"] || [];
const n4 = byId["N-4"] || [];
const n5 = byId["N-5"] || [];

check("N-1 跨域动作必须走特权通道且 @connect 覆盖", "fetch 打跨域 = 0 且主机可达", n1.length === 0,
    n1.length ? n1.map(function (f) { return (f.key || "") + "：" + f.text; }).join(" ; ") : "跨域请求均走 GM_xmlhttpRequest 且主机被 @connect 覆盖");

check("N-2 @grant 必须覆盖实际使用的 GM 动词", "无未授权动词", n2.length === 0,
    n2.length ? n2.map(function (f) { return f.key; }).join(", ") + " 未申请" : "使用的 " + real.used.length + " 个动词均已申请");

check("N-3 @grant 不得声明零使用权限", "权限面最小化", n3.length === 0,
    n3.length ? n3.map(function (f) { return f.key; }).join(", ") + " 零使用" : "无冗余授权");

check("N-4 @require 每条都必须被消费（反空挂依赖）", "零消费依赖 = 0", n4.length === 0,
    n4.length ? n4.map(function (f) { return f.key; }).join(", ") : (real.header.require.length ? real.header.require.length + " 条依赖均被消费" : "无 @require 依赖"));

check("N-5 WebDAV 目录须可自建（MKCOL 真调用）", "目录创建不是死代码", n5.length === 0,
    n5.length ? n5.map(function (f) { return f.text; }).join(" ; ") : "MKCOL 存在真实调用点");

// ---------------------------------------------------------------------------
// 双向自证
// ---------------------------------------------------------------------------
// 红向：把 WebDAV 的 GM 通道换回普通 fetch，并删掉 @connect 通配
function makeDefect() {
    let text = rawSrc;
    // 把 webdavRequest 里的 fetch 保留（本来就是 fetch），去掉 GM 相关提及
    text = text.replace(/\bGM_xmlhttpRequest\b/g, "fetch");
    // 删掉 @connect * 行
    text = text.replace(/^\/\/\s*@connect\s+\*\s*$/m, "");
    return text;
}

// 绿向：补齐 @grant 遗漏 + 通配 @connect + 把 WebDAV 改走 GM_xmlhttpRequest + MKCOL 真调用
function makeRepaired() {
    let text = rawSrc;
    const h = K.parseHeader(rawSrc);
    const granted = {};
    h.grant.forEach(function (g) { granted[g] = 1; });
    const missing = [];
    GM_VERBS.forEach(function (v) {
        const re = new RegExp("\\b" + v + "\\b");
        if (re.test(K.mask(rawSrc).code) && !granted[v] && v !== "GM_info") missing.push(v);
    });
    if (missing.length) {
        const add = missing.map(function (v) { return "// @grant        " + v + "\n"; }).join("");
        text = text.replace("// ==/UserScript==", add + "// ==/UserScript==");
    }
    if (h.connect.indexOf("*") < 0) {
        text = text.replace("// ==/UserScript==", "// @connect      *\n// ==/UserScript==");
    }
    // 把 webdavRequest 的 fetch 换成 GM_xmlhttpRequest（这正是「通道选对」的修复形态）
    text = text.replace(
        /const res = await fetch\(targetUrl \|\| url, \{[\s\S]*?\}\);/,
        "const res = await new Promise(function (resolve, reject) { GM_xmlhttpRequest({ method: method, url: targetUrl || url, headers: headers, data: body == null ? undefined : body, onload: function (r) { resolve({ ok: r.status >= 200 && r.status < 300, status: r.status, text: String(r.responseText || \"\") }); }, onerror: function (e) { reject(new Error(String(e && e.error || \"xhr\"))); } }); });"
    );
    // 补上 MKCOL 真调用
    if (!/,\s*["']MKCOL["']\s*,/.test(K.mask(text).code)) {
        text = text.replace(/(async function backupDataToWebdav\(\)\s*\{)/,
            "$1\n        // [gate-repair] 首次备份前自建目录\n        try { await webdavRequest(normalizeWebdavDir(readStoredSettings().webDavUrl), readStoredSettings().webDavUsername, readStoredSettings().webDavPassword, \"MKCOL\", normalizeWebdavDir(readStoredSettings().webDavUrl)); } catch (e) {}");
    }
    return text;
}

// N-1/N-2/N-3/N-5 的红向自证（N-4 无法稳定构造，跳过自证但保留判定）
const defectText = makeDefect();
const defectFindings = detect(defectText).findings;
const defectHasNetRed = defectFindings.some(function (f) { return f.id === "N-1" || f.id === "N-1c"; });
if (!defectHasNetRed) {
    fatal("探测器单向失效：把 GM 通道换成 fetch 并删通配 @connect 后仍报绿", "N-1 没能检出通道选错");
}
check("N-1 探测器双向自证（红向）", "fetch 跨域 + 无通配必红", true,
    "defect 网络类 issues=" + defectFindings.filter(function (f) { return f.id.indexOf("N-1") === 0; }).length);

const repairedText = makeRepaired();
const repairedFindings = detect(repairedText).findings;
const fixedNet = repairedFindings.filter(function (f) { return f.id === "N-1" || f.id === "N-1c" || f.id === "N-2" || f.id === "N-5"; });
check("N-1/N-2/N-5 探测器双向自证（绿向）", "补齐 @connect/@grant/MKCOL 后转绿", fixedNet.length === 0,
    fixedNet.length ? "仍红：" + fixedNet.map(function (f) { return f.id + ":" + (f.key || ""); }).join(",") : "通道/权限/目录三项均转绿");

// ---------------------------------------------------------------------------
// N-3 专项双向自证（040 裁定 A 项要求：修完必须证明两件事）
//   ① unsafeWindow 不再误报（修的方向正确）
//   ② 注入一个真实未使用的 @grant GM_xxx 时 N-3 仍报红（没有整体关闭 N-3）
// ---------------------------------------------------------------------------
(function () {
    const n3Of = function (text) {
        const r = detect(text);
        return (r.findings || []).filter(function (f) { return f.id === "N-3"; });
    };

    // ① 真实源码（含 @grant unsafeWindow + 代码面 14 处使用）不得再报 N-3
    const realN3 = n3Of(rawSrc);
    const realUnsafeRed = realN3.some(function (f) { return f.key === "unsafeWindow"; });
    check("N-3a 非 GM_ 授权项不再误报", "unsafeWindow 有真实使用时不得报 N-3", !realUnsafeRed,
        realUnsafeRed ? "仍把 unsafeWindow 判为零使用（修复未生效）"
            : "@grant unsafeWindow 在位、代码面真实使用 → 不报红（其余 N-3 红项：" +
              (realN3.length ? realN3.map(function (f) { return f.key; }).join(",") : "无") + "）");

    // ② 注入一个真实未使用的 @grant GM_notification（源码零提及）→ N-3 必须报红
    const withDeadGrant = rawSrc.replace("// ==/UserScript==", "// @grant        GM_notification\n// ==/UserScript==");
    const deadRed = n3Of(withDeadGrant).filter(function (f) { return f.key === "GM_notification"; });
    if (withDeadGrant === rawSrc) fatal("自证夹具构造失败", "无法注入 @grant GM_notification（头块结构变了）");
    if (!deadRed.length) {
        fatal("探测器单向失效：注入未使用的 @grant GM_notification 后 N-3 不报红", "说明 N-3 被整体关闭了，而不是只排除非 GM_ 项");
    }
    check("N-3b 真实未使用的 GM_ 授权仍必红", "注入 @grant GM_notification（零使用）→ N-3 报红", true,
        "defect N-3 findings=" + deadRed.length + "，命中 " + deadRed.map(function (f) { return f.key; }).join(","));

    // ③ 补充：N-3b 反向兜底（非 GM_ 死授权）也咬得住 —— 注入 @grant unsafeWindowz
    const withTypo = rawSrc.replace("// @grant        unsafeWindow",
        "// @grant        unsafeWindow\n// @grant        unsafeWindowz");
    const typoRed = detect(withTypo).findings.filter(function (f) { return f.id === "N-3b" && f.key === "unsafeWindowz"; });
    check("N-3c 非 GM_ 死授权兜底", "注入拼错授权的 unsafeWindowz → N-3b 报红", typoRed.length > 0,
        typoRed.length ? "命中 unsafeWindowz" : "未报红（兜底失效）");
})();

run.finish();
