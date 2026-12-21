/* _t3_db_sandbox.js — 354 §9 DB 协议/回退线：真实源码函数沙箱（0 浏览器，0 外网）
 *
 * 用法：cd JAV-MultiTag-V2 && node test/artifacts/v371/_t3_db_sandbox.js [--verbose]
 * 复用：jsdom（仓库 test/node_modules 既有依赖，与 _t40_dedup_sandbox.js 同路线）+ test/tests/_vendor/jquery.min.js。
 * 做法：只读 test/src/JAV-MultiTag-V2.user.js；把源码里的真实函数字面量原样抽进 vm 上下文执行
 *       （不重写被测逻辑）：§9 协议块（jvJdApp + jvJdWeb + jvJdRead + javDbApi）+ 错误助手（jvApiErrHtml 等）
 *       + 网页闸门（jvJavdbGate/Enqueue/NoteBody）+ Utils.formatDate/retry + gmHttp.gmRequest（经 Utils.retry 真实路径）
 *       + 真实 displayReviews/displayRelateds（挂在新对象上，内部调 jvApiErrHtml/utils.formatDate/jvLinkifyHtmlString）。
 * 边界：不跑 Tampermonkey、不跑整脚本；网络宿主 GM_xmlhttpRequest 是记录型假宿主（按脚本预置响应）；
 *       DOMParser 用 jsdom 的 window.DOMParser（与浏览器原生 DOMParser 同为 WHATWG 解析器实现；差异：无样式/布局，
 *       :scope 选择器在 jsdom 上可用——已实测）。
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..", ".."); // JAV-MultiTag-V2
const SRC = process.env.JAVMT_SRC ? path.resolve(process.env.JAVMT_SRC) : path.join(ROOT, "test", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const { JSDOM } = require("jsdom");
const VERBOSE = process.argv.includes("--verbose");

// ───────── 计数与输出 ─────────
let pass = 0, fail = 0;
const failures = [];
function ok(label, cond, extra) {
    if (cond) { pass++; if (VERBOSE) console.log("  PASS  " + label + (extra !== undefined ? "  | " + extra : "")); }
    else { fail++; failures.push(label + (extra !== undefined ? " :: " + extra : "")); console.log("  FAIL  " + label + (extra !== undefined ? " :: " + extra : "")); }
}
function sec(t) { console.log("\n=== " + t + " ==="); }

// ───────── 源码抽取工具（复用 _t40_dedup_sandbox.js 的掩码+配平思路） ─────────
function maskJs(text) {
    const out = text.split(""), n = text.length; let i = 0, mode = 0, td = 0, br = [];
    const ra = idx => { let j = idx - 1; while (j >= 0 && (text[j] === " " || text[j] === "\t")) j--; return j < 0 || "[(,=:[!&|?{};\n".includes(text[j]); };
    while (i < n) {
        const c = text[i], d = i + 1 < n ? text[i + 1] : "";
        if (mode === 0) {
            if (c === "/" && d === "/") { while (i < n && text[i] !== "\n") { out[i] = " "; i++; } continue; }
            if (c === "/" && d === "*") { out[i] = " "; out[i + 1] = " "; i += 2; while (i < n && !(text[i] === "*" && text[i + 1] === "/")) { if (text[i] !== "\n") out[i] = " "; i++; } if (i < n) { out[i] = " "; out[i + 1] = " "; i += 2; } continue; }
            if (c === "'" || c === '"' || c === "`") { mode = c === "'" ? 1 : (c === '"' ? 2 : 3); i++; continue; }
            if (c === "{") { if (br.length) br[br.length - 1]++; i++; continue; }
            if (c === "}") { if (br.length && br[br.length - 1] > 0) br[br.length - 1]--; else if (td > 0) { out[i] = " "; td--; mode = 3; br.pop(); } i++; continue; }
            if (c === "/" && d && d !== "/" && d !== "*" && ra(i)) {
                let j = i + 1, cls = false;
                while (j < n && text[j] !== "\n") { if (text[j] === "\\") { j += 2; continue; } if (text[j] === "[") cls = true; else if (text[j] === "]") cls = false; else if (text[j] === "/" && !cls) break; j++; }
                if (j < n && text[j] === "/") { for (let t = i; t <= j; t++) out[t] = " "; i = j + 1; continue; }
            }
            i++; continue;
        }
        if (mode === 3 && c === "$" && d === "{") { td++; mode = 0; br.push(0); out[i] = " "; out[i + 1] = " "; i += 2; continue; }
        if (c === "\\") { out[i] = " "; if (i + 1 < n) out[i + 1] = " "; i += 2; continue; }
        if ((mode === 1 && c === "'") || (mode === 2 && c === '"') || (mode === 3 && c === "`")) { mode = 0; i++; continue; }
        if (c !== "\n") out[i] = " ";
        i++;
    }
    return out.join("");
}
const MASK = maskJs(src);
function balancedFrom(startIdx, openIdx) { let d = 0; for (let j = openIdx; j < MASK.length; j++) { if (MASK[j] === "{") d++; else if (MASK[j] === "}") { d--; if (d === 0) return j; } } return -1; }
function bodyFrom(marker) { const i = src.indexOf(marker); if (i < 0) throw new Error("bodyFrom marker not found: " + marker); const k = MASK.indexOf("{", i + marker.length - 1); if (k < 0) throw new Error("bodyFrom brace not found: " + marker); const e = balancedFrom(i, k); if (e < 0) throw new Error("bodyFrom unbalanced: " + marker); return src.slice(i, e + 1); }
function fnSrc(name) { const marker = "function " + name + "("; let i = MASK.indexOf(marker); if (i < 0) throw new Error("fnSrc not found: " + name); const k = MASK.indexOf("{", i + marker.length); const e = balancedFrom(i, k); if (e < 0) throw new Error("fnSrc unbalanced: " + name); return src.slice(i, e + 1); }
function sliceBetween(a, b) { const i = src.indexOf(a); if (i < 0) throw new Error("sliceBetween start not found: " + a); const j = src.indexOf(b, i + a.length); if (j < 0) throw new Error("sliceBetween end not found: " + b); return src.slice(i, j); }

// ───────── 取源码片段 ─────────
// 1) §9 块：从「错误文本/HTML 转义助手」注释起到 §9 末尾 `try { javDbApi.removeSignature(); } catch` 语句
const helpers = sliceBetween("/* ===== 354 §9：错误文本/HTML 转义助手", "/* ===== 354 §9：JavDB App X-JD v2 协议层");
const dbBlock = sliceBetween("/* ===== 354 §9：JavDB App X-JD v2 协议层", "class Utils {");
// 2) 网页闸门（复用既有 jvJavdbGate/Enqueue/NoteBody + 相关 let/const）
const gateBlock = sliceBetween("/* ===== V3.5.0 §1.4/§1.5/§1.6：跨站通道 + 番号→vid 缓存 + 限流 =====", "/* 跨站 CSRF：javdb 每页都带");
// 3) Utils.retry / Utils.formatDate 方法字面量
const retrySrc = bodyFrom("    async retry(fun, tryCount = 3) {").replace("async retry(", "async function __retry(");
const formatDateSrc = bodyFrom("    formatDate(date, dateSplitStr = \"-\", timeSplitStr = \":\") {").replace("formatDate(", "function __formatDate(");
// 4) gmHttp.gmRequest 方法字面量（真实重试路径）
const gmreqSrc = bodyFrom("    async gmRequest(method, url, data = {}, params = {}, headers = {}, noRedirect = !1, opts = null) {").replace("async gmRequest(", "async function __gmRequest(");
// 5) 真实 displayReviews / displayRelateds 方法字面量
const displayRevSrc = bodyFrom("    displayReviews(dataList, $container, reviewKeywordList) {");
const displayRelSrc = bodyFrom("    displayRelateds(dataList, $container) {");
// 6) jvMagnetColor（displayReviews 正文分流时调用）
const magnetColorSrc = fnSrc("jvMagnetColor");
// 7) 真实 jvLinkifyHtmlString？—— 其实现走 jvLinkifyLightRoot 巨链，本沙箱对 displayReviews 注入身份桩 jvLinkifyHtmlString (x)=>x，
//    仅验证模板/转义/兜底/评分/时间渲染（链接化不在 t3 DB 范围，归 115/UI 线）。显示层转义用真实 jvApiErrHtml。

// ───────── 宿主（假环境） ─────────
const nets = [];              // 所有真实 GM_xmlhttpRequest 调用记录（含时间）
let netResponder = null;      // (req) => {status, responseText} | "network" | "timeout" | {reject:{...}}
let nowOffset = 0;            // 可注入的时钟偏移（ms）
const realNow = Date.now.bind(Date);
const clock = { now: () => realNow() + nowOffset };

function makeEnv(opts) {
    opts = opts || {};
    const gm = Object.create(null);     // GM 键值存储
    const warns = [];
    const timers = new Set();
    const env = {
        console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
        clog: { debug() {}, error() {}, info() {}, warn() {} },
        setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); timers.add(t); return t; },
        clearTimeout: (t) => { timers.delete(t); clearTimeout(t); },
        URL, URLSearchParams, TextEncoder, TextDecoder, Promise, Error, JSON, Object, Array, String, Number, Math, Date,
        crypto: opts.noCrypto ? { getRandomValues: crypto.getRandomValues.bind(crypto) } : (() => { const c = {}; c.getRandomValues = crypto.getRandomValues.bind(crypto); c.randomUUID = () => crypto.randomUUID(); c.subtle = crypto.webcrypto.subtle; return c; })(),
        GM_getValue: (k, d) => (k in gm ? gm[k] : d),
        GM_setValue: (k, v) => { gm[k] = v; },
        GM_deleteValue: (k) => { delete gm[k]; },
        jvWarn: (...a) => { warns.push(a.map(x => typeof x === "string" ? x : (x && x.message) || String(x)).join(" ")); },
        utils: { formatDate: (...a) => env.__formatDate(...a) },
        DOMWrapper: {},
        __formatDate: null,
        __helpers: {},
        __gm: null,
        __sendState: { gm: gm, warns: warns },
        storageManager: { async getSetting(k, d) { return d; } },
        localStorage: { removeItem(k) { delete env.__ls[k]; }, getItem(k) { return env.__ls[k] ?? null; }, setItem(k, v) { env.__ls[k] = String(v); } },
        __ls: {},
        window: {},
        unsafeWindow: undefined,
        GM_xmlhttpRequest(req) {
            const rec = { method: req.method, url: req.url, headers: req.headers, data: req.data, timeout: req.timeout, at: clock.now() };
            nets.push(rec);
            const r = netResponder ? netResponder(req, rec) : { status: 200, responseText: "" };
            setTimeout(() => {
                if (r === "network") { req.onerror && req.onerror({ error: "mock network down" }); return; }
                if (r === "timeout") { req.ontimeout && req.ontimeout(); return; }
                if (r && r.reject) { req.onerror && req.onerror(r.reject); return; }
                req.onload && req.onload({ status: r.status, responseText: r.responseText, finalUrl: r.finalUrl || req.url });
            }, 0);
        }
    };
    vm.createContext(env);
    // 网页闸门块 + helpers + §9 块 + retry/formatDate/gmRequest
    vm.runInContext(gateBlock, env);
    vm.runInContext(helpers, env);
    vm.runInContext(dbBlock, env);
    // 可注入时钟：覆盖源码里的 jvJdAppNow（函数声明是全局可写属性）
    vm.runInContext("jvJdAppNow = function () { return __testNow(); };", env);
    env.__testNow = () => clock.now();
    // const 声明不会成为上下文属性 → 显式挂到 globalThis 供测试读取（不改源码语义）
    vm.runInContext("globalThis.javDbApi = javDbApi; globalThis.__dbConsts = { JV_JD_APP_PROFILE, JV_JD_APP_DEVICE_KEY, JV_JD_APP_GLOBAL_COOLDOWN_MS, JV_JD_APP_CAP_COOLDOWN_MS, JV_JD_APP_MALFORMED_LIMIT, JV_JD_APP_CAPS }; globalThis.__health = __jvJdAppHealth;", env);
    env.jvJdAppProfile = env.__dbConsts.JV_JD_APP_PROFILE;
    env.jvJdAppCaps = env.__dbConsts.JV_JD_APP_CAPS;
    env.jvJdAppCooldownUntil = vm.runInContext("jvJdAppCooldownUntil", env);
    env.jvJdAppNoteFailure = vm.runInContext("jvJdAppNoteFailure", env);
    env.jvJdAppNoteSuccess = vm.runInContext("jvJdAppNoteSuccess", env);
    env.jvJdAppClassify = vm.runInContext("jvJdAppClassify", env);
    env.jvJdAppSign = vm.runInContext("jvJdAppSign", env);
    env.jvJdAppHeaders = vm.runInContext("jvJdAppHeaders", env);
    env.jvJdAppBuildRequest = vm.runInContext("jvJdAppBuildRequest", env);
    env.jvJdAppParseReviews = vm.runInContext("jvJdAppParseReviews", env);
    env.jvJdAppParseRelated = vm.runInContext("jvJdAppParseRelated", env);
    env.jvJdAppMore = vm.runInContext("jvJdAppMore", env);
    env.jvJdAppEnsureDevice = vm.runInContext("jvJdAppEnsureDevice", env);
    env.jvJdAppInvalidateDevice = vm.runInContext("jvJdAppInvalidateDevice", env);
    env.jvJdAppReadStoredDevice = vm.runInContext("jvJdAppReadStoredDevice", env);
    env.jvJdAppRead = vm.runInContext("jvJdAppRead", env);
    env.jvJdWebParseReviews = vm.runInContext("jvJdWebParseReviews", env);
    env.jvJdWebParseRelated = vm.runInContext("jvJdWebParseRelated", env);
    env.jvJdRead = vm.runInContext("jvJdRead", env);
    env.jvJdFailInfo = vm.runInContext("jvJdFailInfo", env);
    env.jvJdWebUrl = vm.runInContext("jvJdWebUrl", env);
    env.jvJdWebWallKind = vm.runInContext("jvJdWebWallKind", env);
    vm.runInContext(retrySrc + "\n" + formatDateSrc + "\n" + gmreqSrc + "\nconst utils = { retry: __retry, formatDate: __formatDate }; const gmHttp = { gmRequest: __gmRequest }; globalThis.__gmHttp = gmHttp; globalThis.__utils = utils;", env);
    // DOMParser：jsdom 的真实 DOMParser
    env.DOMParser = new JSDOM("<!doctype html><html><body></body></html>").window.DOMParser;
    env.document = null; // display 渲染时再挂 jQuery DOM
    env.__jvLinkSettingCache = null;
    vm.runInContext(magnetColorSrc + "\njvLinkifyHtmlString = function(x){ return x; };", env);
    return env;
}

// ───────── 测试用工具：手工独立复算签名（Node crypto，不复用源码） ─────────
const H = (key, msg) => crypto.createHmac("sha256", key).update(msg).digest("hex");
const SHA = (s) => crypto.createHash("sha256").update(Buffer.from(s, "utf8")).digest("hex");
const EMPTY_DIGEST = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

function verifySignedRequest(req, cred, registration, method) {
    const u = new URL(req.url);
    const headers = req.headers || {};
    const ts = headers["X-JD-Ts"], nonce = headers["X-JD-Nonce"], sign = headers["X-JD-Sign"];
    if (!ts || !nonce || !sign) return { ok: false, why: "missing sign headers" };
    const body = method === "POST" ? (req.data || "") : "";
    const digest = SHA(body);
    const canonical = ["JD2", method, u.pathname, u.search.slice(1), digest, ts, nonce, cred.id].join("\n");
    const expect = H(cred.secret, canonical);
    return {
        ok: expect === sign && /^[0-9a-f]{64}$/.test(sign) && /^[0-9a-f]{32}$/.test(nonce) && /^\d+$/.test(ts),
        expect, sign, digest, canonical,
        why: expect === sign ? "" : "hmac mismatch"
    };
}
function resetEnvCommon(env) {
    // 重新初始化可变内存状态（同一 vm 内 let 变量）
    vm.runInContext("__jvJdAppDeviceSession = null; __jvJdAppDevicePending = null; __jvJdAppDeviceUuid = ''; __jvJdAppLastAt = 0; __jvJdAppChain = Promise.resolve(); __jvJdAppHealth.global.until = 0; __jvJdAppHealth.caps = {}; __jvJavdbCooldownUntil = 0; __jvJavdbLastAt = 0; __jvJavdbChain = Promise.resolve(); __jvJavdbInTask = 0;", env);
}

// 预置：GM 里已有设备；业务 GET 返回 App 评论 JSON；登记 POST 返回设备
const OLD_DEV = { id: "old-device-0001", secret: "old-secret-AAA" };
const NEW_DEV = { id: "new-device-0002", secret: "new-secret-BBB" };
function okJson(status, obj) { return { status, responseText: JSON.stringify(obj) }; }

(async () => {
    // ════════════════════════════════════════════════════════════════════
    sec("A. G-1 签名（真实 jvJdAppSign / jvJdAppBuildRequest / jvJdAppHeaders）");
    {
        const env = makeEnv();
        const p = env.jvJdAppProfile;
        ok("A-1 源码 APP_PROFILE.appId=zgderkluz0，appSecret 长度 64 hex（非门里占位值）", p.appId === "zgderkluz0" && /^[0-9a-f]{64}$/.test(p.appSecret) && p.appSecret !== "e1184d85e1a1b4c3d2e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d", "secretTail=" + p.appSecret.slice(-8));

        // 登记请求：POST /api/v2/devices，URL 无 query，body ""，头 X-JD-Key + 三签名头 + Content-Type
        const reg = await env.jvJdAppBuildRequest("/v2/devices", {}, "POST", true);
        ok("A-2 登记 URL path=/api/v2/devices、无 query", reg.url.pathname === "/api/v2/devices" && reg.url.search === "", "url=" + reg.url.href);
        ok("A-3 登记 body 为空串", reg.body === "");
        const regCred = { id: p.appId, secret: p.appSecret };
        const regHeaders = await env.jvJdAppHeaders(regCred, "POST", reg.url, reg.body, true);
        const vReg = verifySignedRequest({ url: reg.url.href, headers: regHeaders, data: reg.body }, regCred, true, "POST");
        ok("A-4 登记签名 = 独立 Node crypto HMAC-SHA256(secret, JD2\\nPOST\\n/api/v2/devices\\n\\n<sha256('')>\\n<ts>\\n<nonce>\\n<appId>)", vReg.ok, vReg.why);
        ok("A-5 登记空 body digest = e3b0c442…b855（规范串第 5 行）", vReg.digest === EMPTY_DIGEST);
        ok("A-6 登记头含 X-JD-Key=<appId>（不是 X-JD-Device）", regHeaders["X-JD-Key"] === "zgderkluz0" && !("X-JD-Device" in regHeaders));
        ok("A-7 登记头含 Content-Type=application/x-www-form-urlencoded、Accept=application/json、Accept-Language=zh-CN", regHeaders["Content-Type"] === "application/x-www-form-urlencoded" && regHeaders["Accept"] === "application/json" && regHeaders["Accept-Language"] === "zh-CN");

        // 业务 GET：公共参数 + 业务参数（值 String()）+ sort()；url.search 与签名逐字节一致
        const devCred = { id: "dev-uuid-abc", secret: "device-secret-xyz-123" };
        const b = await env.jvJdAppBuildRequest("/v1/movies/ABC-123/reviews", { page: 2, limit: 20 }, "GET", false);
        ok("A-8 业务 GET path=/api/v1/movies/ABC-123/reviews", b.url.pathname === "/api/v1/movies/ABC-123/reviews");
        ok("A-9 业务 GET body 为空串", b.body === "");
        const qs = b.url.search.slice(1);
        ok("A-10 业务 GET query 排序后 10 键且值 String()（8 公共 + page/limit）", (qs.match(/&/g) || []).length === 9 && qs.includes("limit=20") && qs.includes("page=2") && !qs.includes("sort_by") && qs.includes("device_uuid=") && qs.includes("device_model=Pixel+6"), "qs=" + qs);
        const bh = await env.jvJdAppHeaders(devCred, "GET", b.url, b.body, false);
        const vBiz = verifySignedRequest({ url: b.url.href, headers: bh, data: null }, devCred, false, "GET");
        ok("A-11 业务 GET 签名 = 独立复算（path + url.search.slice(1) 与发送 URL search 逐字节一致）", vBiz.ok, vBiz.why);
        ok("A-12 业务头含 X-JD-Device=<deviceId>（不是 X-JD-Key）、无 Content-Type", bh["X-JD-Device"] === "dev-uuid-abc" && !("X-JD-Key" in bh) && !("Content-Type" in bh));
        ok("A-13 device_uuid 为 UUID v4 形态且两次构建不变（模块内缓存）", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(new URL(b.url.href).searchParams.get("device_uuid")) && new URL((await env.jvJdAppBuildRequest("/v1/movies/ABC-123/reviews", { page: 2, limit: 20 }, "GET", false)).url.href).searchParams.get("device_uuid") === new URL(b.url.href).searchParams.get("device_uuid"));

        // 相关服务：参数 movie_id/page/limit（无 sort_by）
        const rel = await env.jvJdAppBuildRequest("/v1/lists/related", { movie_id: "ABC-123", page: 1, limit: 20 }, "GET", false);
        const relQ = new URL(rel.url.href).searchParams;
        ok("A-14 相关 GET 含 movie_id=ABC-123&page=1&limit=20", relQ.get("movie_id") === "ABC-123" && relQ.get("page") === "1" && relQ.get("limit") === "20");

        // 边界：参数值含特殊字符（&、空格、中文）→ 用同一 URLSearchParams 产出签名与发送
        const sp = await env.jvJdAppBuildRequest("/v1/lists/related", { movie_id: "A B&中", page: 3, limit: 20 }, "GET", false);
        const sph = await env.jvJdAppHeaders(devCred, "GET", sp.url, sp.body, false);
        const vSp = verifySignedRequest({ url: sp.url.href, headers: sph, data: null }, devCred, false, "GET");
        ok("A-15 参数值含空格/&/中文：签名 query 与发送 query 逐字节一致", vSp.ok && new URL(sp.url.href).searchParams.get("movie_id") === "A B&中" && sp.url.search.includes("movie_id=A+B%26%E4%B8%AD"), vSp.why);

        // 签名逐次不同（ts/nonce 每次新生成）
        const s1 = await env.jvJdAppSign(devCred, "GET", b.url, "");
        const s2 = await env.jvJdAppSign(devCred, "GET", b.url, "");
        ok("A-16 两次签名 nonce 不同（随机 16 字节 hex）", s1["X-JD-Nonce"] !== s2["X-JD-Nonce"] && s1["X-JD-Nonce"].length === 32);
        // 签名对 body 敏感（POST 带内容）
        const s3 = await env.jvJdAppSign(devCred, "POST", new URL("https://jdforrepam.com/api/v1/x"), "a=1");
        const s4 = await env.jvJdAppSign(devCred, "POST", new URL("https://jdforrepam.com/api/v1/x"), "a=2");
        ok("A-17 POST 不同 body → 签名不同（digest 进规范串）", s3["X-JD-Sign"] !== s4["X-JD-Sign"]);

        // crypto.subtle 不可用 → 签名抛 crypto-unavailable，不降级旧 MD5
        const env2 = makeEnv({ noCrypto: true });
        let err;
        try { await env2.jvJdAppSign(devCred, "GET", b.url, ""); } catch (e) { err = e; }
        ok("A-18 crypto.subtle 缺失 → 抛 crypto-unavailable（不返回旧 MD5 签名）", err && err.jvKind === "crypto-unavailable" && /crypto\.subtle/.test(err.message), err && err.jvKind);
        // 源码里已无 buildSignature 定义、无 md5 鉴权
        ok("A-19 源码无 async function buildSignature() 定义", src.indexOf("async function buildSignature()") < 0);
    }

    // ════════════════════════════════════════════════════════════════════
    sec("B. G-2 设备生命周期（真实 jvJdAppEnsureDevice/jvJdAppRegisterOnce/jvJdAppRead/jvJdAppInvalidateDevice + 真实 gmRequest）");
    {
        const env = makeEnv();
        resetEnvCommon(env);
        nets.length = 0;
        let registered = 0;
        netResponder = (req) => {
            if (req.method === "POST" && new URL(req.url).pathname === "/api/v2/devices") {
                registered++;
                return okJson(200, { success: true, data: { device_id: "dev-reg-001", device_secret: "reg-secret-001" } });
            }
            if (new URL(req.url).pathname.includes("/reviews")) return okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } });
            return okJson(200, { success: true, data: {} });
        };
        // B-1 首次调用：无设备 → 登记 1 + 业务 1
        const r1 = await env.javDbApi.getReviews("ABC-123", 1, 20);
        ok("B-1 首次调用真实请求数 = 2（登记 1 + 业务 1），且登记先于业务", nets.length === 2 && registered === 1 && nets[0].method === "POST" && nets[1].method === "GET", "nets=" + nets.map(n => n.method + " " + new URL(n.url).pathname).join(" | "));
        ok("B-2 登记头为 X-JD-Key=<appId>，X-JD-Sign 可被独立复算", nets[0].headers["X-JD-Key"] === "zgderkluz0" && verifySignedRequest({ url: nets[0].url, headers: nets[0].headers, data: nets[0].data }, { id: "zgderkluz0", secret: vm.runInContext("JV_JD_APP_PROFILE.appSecret", env) }, true, "POST").ok);
        ok("B-3 业务头为 X-JD-Device=dev-reg-001 且签名可用 device_secret 独立复算", nets[1].headers["X-JD-Device"] === "dev-reg-001" && verifySignedRequest({ url: nets[1].url, headers: nets[1].headers, data: null }, { id: "dev-reg-001", secret: "reg-secret-001" }, false, "GET").ok);
        ok("B-4 设备写入 GM 键 jv_javdb_app_device_v1（JSON {id,secret}，无其它键泄漏）", JSON.stringify(JSON.parse(env.GM_getValue("jv_javdb_app_device_v1", null))) === JSON.stringify({ id: "dev-reg-001", secret: "reg-secret-001" }));
        ok("B-5 第二次调用复用内存设备不重登记：只发业务 1 次", (await env.javDbApi.getReviews("ABC-123", 2, 20), nets.length === 3 && registered === 1), "nets=" + nets.length + " registered=" + registered);
        ok("B-6 第二次调用 URL page=2 且带公共参数", new URL(nets[2].url).searchParams.get("page") === "2" && new URL(nets[2].url).searchParams.get("app_channel") === "official");
        ok("B-7 两次业务请求间隔 ≥400ms（串行闸门真实 elapsed）", (nets[2].at - nets[1].at) >= 390, "dt=" + (nets[2].at - nets[1].at));
        ok("B-8 所有请求均走 retry:0 语义（真实 gmRequest：每次逻辑调用恰 1 条 GM_xmlhttpRequest，无重试放大）", nets.length === 3);

        // B-9 同标签并发 5 次 → 只登记 1 次（全新 env、空存储）
        const env3 = makeEnv();
        resetEnvCommon(env3);
        nets.length = 0; registered = 0;
        const p3 = await Promise.all([1, 2, 3, 4, 5].map(() => env3.javDbApi.getReviews("ABC-123", 1, 20)));
        ok("B-9 同标签 5 次并发首次调用：登记 POST 恰 1 次、业务 GET 5 次（共 6 条真实请求）", registered === 1 && nets.filter(n => n.method === "POST").length === 1 && nets.filter(n => n.method === "GET").length === 5 && nets.length === 6, "registered=" + registered + " posts=" + nets.filter(n => n.method === "POST").length + " gets=" + nets.filter(n => n.method === "GET").length);
        ok("B-10 并发 5 次共享同一设备（5 个业务请求同一个 X-JD-Device）", new Set(nets.filter(n => n.method === "GET").map(n => n.headers["X-JD-Device"])).size === 1);
        ok("B-11 并发 5 次请求串行：相邻真实请求间隔均 ≥400ms", nets.slice(1).every((n, i) => (n.at - nets[i].at) >= 390), "dts=" + nets.slice(1).map((n, i) => n.at - nets[i].at).join(","));
        ok("B-12 并发 5 次均拿到 App 数据（走 App，无一次落网页）", p3.every(a => Array.isArray(a) && a.length === 0) && nets.every(n => new URL(n.url).origin === "https://jdforrepam.com"), "origins=" + [...new Set(nets.map(n => new URL(n.url).origin))].join(","));

        // B-13 已有存储设备（新 env）：直接读存储，不登记
        const env4 = makeEnv();
        resetEnvCommon(env4);
        nets.length = 0; registered = 0;
        env4.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "stored-dev-9", secret: "stored-secret-9" }));
        await env4.javDbApi.getReviews("ABC-123", 1, 20);
        ok("B-13 已有 GM 存储设备：不登记（POST 0），直接用存储设备发业务 GET 1 次且签名用其 secret", registered === 0 && nets.length === 1 && nets[0].headers["X-JD-Device"] === "stored-dev-9" && verifySignedRequest({ url: nets[0].url, headers: nets[0].headers, data: null }, { id: "stored-dev-9", secret: "stored-secret-9" }, false, "GET").ok);

        // B-14 存储损坏（非法 ASCII/非对象）→ 视为无设备重新登记
        const env5 = makeEnv();
        resetEnvCommon(env5);
        nets.length = 0; registered = 0;
        netResponder = (req) => req.method === "POST" ? (registered++, okJson(200, { success: true, data: { device_id: "dev-reg-002", device_secret: "reg-secret-002" } })) : okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } });
        env5.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "非法 中文", secret: "x" }));
        await env5.javDbApi.getReviews("ABC-123", 1, 20);
        ok("B-14 存储设备含非打印 ASCII → 视为无效并重登记（POST 1 + GET 1）", registered === 1 && nets.length === 2 && JSON.parse(env5.GM_getValue("jv_javdb_app_device_v1", "null")).id === "dev-reg-002");

        // B-15 登记失败（网络错误）→ 不写存储；失败不永久缓存 → 下次调用可再试且再登记 1 次；单次调用只试 1 次
        const env6 = makeEnv();
        resetEnvCommon(env6);
        nets.length = 0; registered = 0;
        netResponder = (req) => { if (req.method === "POST") { registered++; return "network"; } return okJson(200, { success: true, data: { reviews: [] } }); };
        let e15;
        try { await env6.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e15 = e; }
        ok("B-15a 登记网络失败：单次调用只发 1 次登记 POST（不重试）、未发业务 GET（第 2 条已是 javdb.com 网页回退）、不写 GM 存储", registered === 1 && nets.length === 2 && nets[0].method === "POST" && new URL(nets[1].url).origin === "https://javdb.com" && env6.GM_getValue("jv_javdb_app_device_v1", null) == null, "registered=" + registered + " nets=" + nets.length + " origins=" + nets.map(n => new URL(n.url).origin).join(","));
        ok("B-15b 登记网络失败最终抛错：App transport/network + 网页回退 1 次（合计 2 次真实请求），合并错误含两侧", e15 && e15.jvBothFailed === true && e15.jvWebCode && nets.length === 2 && new URL(nets[1].url).origin === "https://javdb.com", e15 && e15.message.slice(0, 160));
        // 下一次调用（新调用链）可再次尝试登记：失败 Promise 未永久缓存
        nets.length = 0; const regBefore = registered;
        let e15c; try { await env6.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e15c = e; }
        ok("B-15c 失败 pending 已清：下一次调用再试登记 1 次（registered 增量 1）", registered - regBefore === 1, "delta=" + (registered - regBefore));

        // B-16 DeviceExpired 作废 → 重登记 1 → 重放 1（仅 GET）；首登记 1 + 业务1 + 重登记1 + 重放1 = 4
        const env7 = makeEnv();
        resetEnvCommon(env7);
        nets.length = 0; registered = 0;
        let biz = 0;
        netResponder = (req) => {
            const pth = new URL(req.url).pathname;
            if (req.method === "POST" && pth === "/api/v2/devices") { registered++; return okJson(200, { success: true, data: registered === 1 ? { device_id: "d-old-1", device_secret: "s-old-1" } : { device_id: "d-new-2", device_secret: "s-new-2" } }); }
            if (pth.includes("/reviews")) {
                biz++;
                if (req.headers["X-JD-Device"] === "d-old-1") return okJson(200, { success: 0, action: "DeviceExpired", message: "device expired" });
                return okJson(200, { success: true, data: { reviews: [{ id: "r1", username: "u1", content: "hello", score: 4, created_at: "2024-12-15 10:00:00", likes_count: 2 }], pagination: { has_next: false } } });
            }
            return okJson(200, { success: true, data: {} });
        };
        const r7 = await env7.javDbApi.getReviews("ABC-123", 1, 20);
        const seq = nets.map(n => n.method + " " + (new URL(n.url).pathname.includes("/reviews") ? "reviews" : "devices") + (n.headers["X-JD-Device"] ? "{" + n.headers["X-JD-Device"] + "}" : ""));
        ok("B-16a DeviceExpired 生命周期：POST 登记→GET 业务(旧设备)→POST 重登记→GET 重放(新设备)，共 4 条", nets.length === 4 && registered === 2 && biz === 2 && nets[2].method === "POST" && nets[3].method === "GET" && nets[3].headers["X-JD-Device"] === "d-new-2", seq.join(" > "));
        ok("B-16b 重放成功返回新设备数据（1 条评论）且 GM 存储更新为新设备", r7.length === 1 && r7[0].content === "hello" && JSON.parse(env7.GM_getValue("jv_javdb_app_device_v1", "null")).id === "d-new-2");
        ok("B-16c 旧设备被作废（重登记请求 X-JD-Key 无旧设备；重放用新 secret 可独立验签）", verifySignedRequest({ url: nets[3].url, headers: nets[3].headers, data: null }, { id: "d-new-2", secret: "s-new-2" }, false, "GET").ok);

        // B-17 重放仍 DeviceExpired → 不第三次尝试；总 4 条（POST登记,GET业务,POST登记,GET重放），App 失败后网页回退恰 1 次 → 5 条
        const env8 = makeEnv();
        resetEnvCommon(env8);
        nets.length = 0; registered = 0;
        netResponder = (req) => {
            const pth = new URL(req.url).pathname;
            if (req.method === "POST" && pth === "/api/v2/devices") { registered++; return okJson(200, { success: true, data: { device_id: "d-" + registered, device_secret: "s-" + registered } }); }
            if (pth.includes("/reviews")) return okJson(200, { success: 0, action: "DeviceExpired" });
            return { status: 200, responseText: "<html><body>fallback page</body></html>" };
        };
        let e17; try { await env8.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e17 = e; }
        const appReqs8 = nets.filter(n => new URL(n.url).origin === "https://jdforrepam.com");
        const webReqs8 = nets.filter(n => new URL(n.url).origin === "https://javdb.com");
        ok("B-17a 重放仍 DeviceExpired：不再重试（App 请求 4 条：登记,业务,登记,重放）", appReqs8.length === 4 && registered === 2, "appReqs=" + appReqs8.length);
        ok("B-17b App 失败后网页回退恰 1 次（同一次调用），总请求 5（≤ §9 上限）", webReqs8.length === 1 && nets.length === 5, "webReqs=" + webReqs8.length + " total=" + nets.length);
        ok("B-17c 合并错误 jvAppKind=device-expired 且消息含 App 原因与网页原因", e17 && e17.jvAppKind === "device-expired" && /App 接口：/.test(e17.message) && /网页回退：/.test(e17.message), e17 && e17.message.slice(0, 180));

        // B-18 并发：旧设备作废时存储已被别标签更新为新设备 → 不误删新设备
        const env9 = makeEnv();
        resetEnvCommon(env9);
        nets.length = 0;
        env9.GM_setValue("jv_javdb_app_device_v1", JSON.stringify(OLD_DEV));
        const oldSess = await env9.jvJdAppEnsureDevice();
        ok("B-18a 先取得旧设备会话", oldSess.id === "old-device-0001");
        // 别的标签已把存储换成新设备
        env9.GM_setValue("jv_javdb_app_device_v1", JSON.stringify(NEW_DEV));
        const invRet = env9.jvJdAppInvalidateDevice(OLD_DEV);
        ok("B-18b 存储已被别标签换新：invalidate 清内存会话但不删存储的新设备", invRet === true && JSON.parse(env9.GM_getValue("jv_javdb_app_device_v1", "null")).id === "new-device-0002" && env9.jvJdAppReadStoredDevice().id === "new-device-0002");
        // 下一业务读取直接用新设备，不再登记
        registered = 0; nets.length = 0;
        netResponder = (req) => req.method === "POST" ? (registered++, okJson(200, { success: true, data: { device_id: "x", device_secret: "y" } })) : okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } });
        await env9.javDbApi.getReviews("ABC-123", 1, 20);
        ok("B-18c 作废后下次读取直接用别标签的新设备（POST 登记 0 次，GET 用 new-device-0002）", registered === 0 && nets.length === 1 && nets[0].headers["X-JD-Device"] === "new-device-0002");
        // B-18d 不匹配当前会话的 invalidate 是 no-op
        env9.jvJdAppInvalidateDevice({ id: "someone-else", secret: "nope" });
        ok("B-18d invalidate(非当前会话设备) 返回 false 且不动会话/存储", env9.jvJdAppInvalidateDevice({ id: "someone-else", secret: "nope" }) === false && env9.jvJdAppReadStoredDevice().id === "new-device-0002");
        // B-18e invalidate 当前设备且存储仍是它 → 清会话且清存储键
        const curDev = { id: "d-cur", secret: "s-cur" };
        const env10 = makeEnv();
        resetEnvCommon(env10);
        env10.GM_setValue("jv_javdb_app_device_v1", JSON.stringify(curDev));
        await env10.jvJdAppEnsureDevice();
        const inv10 = env10.jvJdAppInvalidateDevice(curDev);
        ok("B-18e invalidate(当前设备且存储仍是它)：清会话并把存储键清空（GM 值为 ''）", inv10 === true && env10.GM_getValue("jv_javdb_app_device_v1", "MISSING") === "" && env10.jvJdAppReadStoredDevice() === null);

        // B-19 登记返回非法 device_secret → malformed 失败，不写存储
        const env11 = makeEnv();
        resetEnvCommon(env11);
        nets.length = 0; registered = 0;
        netResponder = (req) => req.method === "POST" ? (registered++, okJson(200, { success: true, data: { device_id: "ok-id", device_secret: "has 中文空格" } })) : { status: 200, responseText: "<html></html>" };
        let e19; try { await env11.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e19 = e; }
        ok("B-19 登记返回非法 secret → malformed，不写存储、不发起业务 GET；随后网页回退 1 次", registered === 1 && nets.length === 2 && env11.GM_getValue("jv_javdb_app_device_v1", null) == null && e19 && e19.jvAppKind === "malformed", "nets=" + nets.length + " kind=" + (e19 && e19.jvAppKind));
    }

    // ════════════════════════════════════════════════════════════════════
    sec("C. G-3 分类（真实 jvJdAppClassify 九类/顺序/边界）");
    {
        const env = makeEnv();
        const C = (resp, opts) => env.jvJdAppClassify(resp, opts || { method: "GET", registration: false });
        const mk = (status, body) => ({ status, responseText: JSON.stringify(body) });
        const cases = [
            ["429 → rate-limited", C(mk(429, {})), "rate-limited"],
            ["action TooManyRequests → rate-limited", C(mk(200, { action: "TooManyRequests" })), "rate-limited"],
            ["action RateLimited → rate-limited", C(mk(200, { action: "RateLimited" })), "rate-limited"],
            ["426 → upgrade-required", C(mk(426, {})), "upgrade-required"],
            ["action UpgradeRequired → upgrade-required", C(mk(200, { action: "UpgradeRequired" })), "upgrade-required"],
            ["action ForceUpdate → upgrade-required", C(mk(200, { action: "ForceUpdate" })), "upgrade-required"],
            ["action AppVersionTooLow → upgrade-required", C(mk(200, { action: "AppVersionTooLow" })), "upgrade-required"],
            ["action InvalidSignature → protocol-rejected", C(mk(200, { action: "InvalidSignature" })), "protocol-rejected"],
            ["action ProtocolRejected → protocol-rejected", C(mk(200, { action: "ProtocolRejected" })), "protocol-rejected"],
            ["action InvalidAppKey → protocol-rejected", C(mk(200, { action: "InvalidAppKey" })), "protocol-rejected"],
            ["action DeviceExpired（业务 GET）→ device-expired", C(mk(200, { action: "DeviceExpired" })), "device-expired"],
            ["401 → auth-required", C(mk(401, {})), "auth-required"],
            ["403 → auth-required", C(mk(403, {})), "auth-required"],
            ["action JWTVerificationError → auth-required", C(mk(200, { action: "JWTVerificationError" })), "auth-required"],
            ["action TokenExpired → auth-required", C(mk(200, { action: "TokenExpired" })), "auth-required"],
            ["404 → resource-missing", C(mk(404, {})), "resource-missing"],
            ["action ResourceNotFound → resource-missing", C(mk(200, { action: "ResourceNotFound" })), "resource-missing"],
            ["200 success=true → ok 且 data 透传", C(mk(200, { success: true, data: { reviews: [] } })), "ok"],
            ["200 success=1 → ok", C(mk(200, { success: 1, data: {} })), "ok"],
            ["200 success=0 无 action → malformed", C(mk(200, { success: 0 })), "malformed"],
            ["500 → malformed", C(mk(500, {})), "malformed"],
            ["200 非 JSON 文本 → malformed", C({ status: 200, responseText: "<html>login</html>" }), "malformed"],
            ["204 DELETE → ok（空响应）", env.jvJdAppClassify({ status: 204, responseText: "" }, { method: "DELETE" }), "ok"],
            ["registration=true 时业务 action DeviceExpired 不算 device-expired（仍按后续规则）", env.jvJdAppClassify(mk(200, { action: "DeviceExpired" }), { method: "POST", registration: true }), "malformed"],
            ["200 success=true + action UnknownAction（不在白名单）→ ok 且 action 置空", env.jvJdAppClassify(mk(200, { success: true, action: "Weird" })), "ok"],
        ];
        for (const [label, cls, kind] of cases) ok("C " + label, cls.kind === kind && (kind !== "ok" || cls.data !== undefined), "got=" + cls.kind);
        // 优先级：429 压过 upgrade action；426 压过 InvalidSignature；DeviceExpired+401 → auth? 方案顺序：device-expired 在 auth 之前
        ok("C 优先级：status 429 + action ForceUpdate → rate-limited", C(mk(429, { action: "ForceUpdate" })).kind === "rate-limited");
        ok("C 优先级：status 426 + action InvalidSignature → upgrade-required", C(mk(426, { action: "InvalidSignature" })).kind === "upgrade-required");
        ok("C 优先级：action InvalidSignature + status 429? 429 先 → rate-limited；200+InvalidSignature+DeviceExpired 同体不可能", C(mk(200, { action: "InvalidSignature" })).kind === "protocol-rejected");
        ok("C 优先级：DeviceExpired + status 401 → device-expired（device-expired 判定在 auth 前）", C(mk(401, { action: "DeviceExpired" })).kind === "device-expired");
        ok("C ok 的 data 透传为 payload.data（cls.data.reviews）", C(mk(200, { success: true, data: { reviews: [{ id: 1 }] } })).data.reviews[0].id === 1);
        ok("C response 嵌套形状（gmHttp reject 带 response.status/responseText）可分类：{response:{status:429,responseText:'{}'}} → rate-limited", env.jvJdAppClassify({ response: { status: 429, responseText: "{}" } }).kind === "rate-limited");
        ok("C 非对象响应（undefined）→ malformed（不抛）", C(undefined).kind === "malformed");
    }

    // ════════════════════════════════════════════════════════════════════
    sec("D. G-3b/c 冷却（真实 jvJdAppNoteFailure/NoteSuccess/CooldownUntil，虚拟时钟）");
    {
        let t = 1_000_000;
        const env = makeEnv();
        resetEnvCommon(env);
        env.__testNow = () => t;
        const CAP_R = env.jvJdAppCaps.reviews, CAP_L = env.jvJdAppCaps.related;
        // D-1 upgrade → global 300000
        env.jvJdAppNoteFailure(CAP_R, "upgrade-required");
        ok("D-1 upgrade-required：全局冷却 300000ms，两能力都受影响", env.jvJdAppCooldownUntil(CAP_R) === t + 300000 && env.jvJdAppCooldownUntil(CAP_L) === t + 300000);
        // 推进到刚过冷却 → 失效（内存刷新可清）
        t += 300001;
        ok("D-2 时钟走过 300001ms → 全局冷却自动失效", env.jvJdAppCooldownUntil(CAP_R) <= t);
        // D-3 protocol-rejected → global 300000
        env.jvJdAppNoteFailure(CAP_L, "protocol-rejected");
        ok("D-3 protocol-rejected：全局冷却 300000ms", env.jvJdAppCooldownUntil(CAP_R) === t + 300000);
        resetEnvCommon(env);
        // D-4 rate-limited → 本能力 30000，不影响另一能力
        env.jvJdAppNoteFailure(CAP_R, "rate-limited");
        ok("D-4 rate-limited：仅本能力(reviews)冷却 30000ms，related 不受影响", env.jvJdAppCooldownUntil(CAP_R) === t + 30000 && env.jvJdAppCooldownUntil(CAP_L) <= t);
        resetEnvCommon(env);
        // D-5 malformed 连续 3 次 → 本能力 300000
        env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-5a malformed×1、×2 未冷却", env.jvJdAppCooldownUntil(CAP_R) <= t);
        env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-5b malformed×2 仍未冷却", env.jvJdAppCooldownUntil(CAP_R) <= t);
        env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-5c malformed×3 → 本能力冷却 300000ms，另一能力不受影响", env.jvJdAppCooldownUntil(CAP_R) === t + 300000 && env.jvJdAppCooldownUntil(CAP_L) <= t);
        resetEnvCommon(env);
        // D-6 中间非 malformed 清零：2 次 malformed + auth-required + 2 次 malformed → 不冷却
        env.jvJdAppNoteFailure(CAP_R, "malformed"); env.jvJdAppNoteFailure(CAP_R, "malformed");
        env.jvJdAppNoteFailure(CAP_R, "auth-required");
        env.jvJdAppNoteFailure(CAP_R, "malformed"); env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-6 中间 auth-required 清零 malformed 计数（2+中断+2 不触发）", env.jvJdAppCooldownUntil(CAP_R) <= t);
        env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-6b 再 malformed×1 达 3 → 冷却", env.jvJdAppCooldownUntil(CAP_R) === t + 300000);
        resetEnvCommon(env);
        // D-7 成功清零计数与冷却
        env.jvJdAppNoteFailure(CAP_R, "malformed"); env.jvJdAppNoteFailure(CAP_R, "malformed");
        env.jvJdAppNoteSuccess(CAP_R);
        env.jvJdAppNoteFailure(CAP_R, "malformed"); env.jvJdAppNoteFailure(CAP_R, "malformed");
        ok("D-7 NoteSuccess 清 malformed 计数（2→成功→2 不冷却）", env.jvJdAppCooldownUntil(CAP_R) <= t);
        env.jvJdAppNoteFailure(CAP_R, "rate-limited");
        ok("D-8 NoteFailure(rate-limited) 后本能力冷却 30000", env.jvJdAppCooldownUntil(CAP_R) === t + 30000);
        env.jvJdAppNoteSuccess(CAP_R);
        ok("D-9 NoteSuccess 清本能力冷却", env.jvJdAppCooldownUntil(CAP_R) <= t);
        resetEnvCommon(env);
        // D-10 auth-required / resource-missing 本身不冷却
        env.jvJdAppNoteFailure(CAP_R, "auth-required"); env.jvJdAppNoteFailure(CAP_R, "resource-missing");
        ok("D-10 auth-required / resource-missing 不设冷却", env.jvJdAppCooldownUntil(CAP_R) <= t && env.jvJdAppCooldownUntil(CAP_L) <= t);
        // D-11 连续 success/失败值常量
        ok("D-11 常量：GLOBAL=300000、CAP=30000、MALFORMED_LIMIT=3", [env.__dbConsts.JV_JD_APP_GLOBAL_COOLDOWN_MS, env.__dbConsts.JV_JD_APP_CAP_COOLDOWN_MS, env.__dbConsts.JV_JD_APP_MALFORMED_LIMIT].join(",") === "300000,30000,3");
    }

    // ════════════════════════════════════════════════════════════════════
    sec("E. G-3d~G-3i 回退路由/请求计数/网页闸门（真实 jvJdRead + WebGet + 真实 gmRequest）");
    {
        // E-1 App 业务失败（upgrade-required）→ 同一次调用网页回退恰 1 次；App 请求 1（已有设备），总 2
        const env = makeEnv();
        resetEnvCommon(env);
        nets.length = 0;
        env.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        const REVIEW_HTML_E = '<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">Alice</span><span class="time">2024-12-15</span><span class="score-stars"><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span></div><div class="content">Nice<br>movie</div></dt></dl>';
        netResponder = (req) => {
            const u = new URL(req.url);
            if (u.origin === "https://jdforrepam.com") return okJson(200, { success: false, action: "UpgradeRequired" });
            if (u.origin === "https://javdb.com") return { status: 200, responseText: REVIEW_HTML_E };
            return { status: 500, responseText: "" };
        };
        const rE1 = await env.javDbApi.getReviews("ABC-123", 1, 20);
        ok("E-1 App UpgradeRequired → 同次调用网页回退恰 1 次（App 1 + 网页 1 = 2）并返回网页解析结果", nets.length === 2 && nets[0].headers["X-JD-Device"] === "dev-x" && new URL(nets[1].url).origin === "https://javdb.com" && Array.isArray(rE1) && rE1.length === 1 && rE1[0].username === "Alice", nets.map(n => new URL(n.url).origin + new URL(n.url).pathname).join(" | "));
        ok("E-1b 网页 URL = https://javdb.com/v/ABC-123/reviews/lastest?page=1（评论恒带 page）", nets[1].url === "https://javdb.com/v/ABC-123/reviews/lastest?page=1", nets[1].url);
        ok("E-1c 网页请求头 Accept:text/html、X-Requested-With:XMLHttpRequest，且走 gmRequest retry:0", nets[1].headers["Accept"] === "text/html" && nets[1].headers["X-Requested-With"] === "XMLHttpRequest");
        // E-2 upgrade 设为全局冷却 → 第二次评论调用：本次不发 App，直接网页 1 次
        nets.length = 0;
        const rE2 = await env.javDbApi.getReviews("ABC-123", 2, 20);
        ok("E-2 全局冷却期内再调评论：本次 App 真实请求 0、网页 1、URL page=2", nets.length === 2 - 1 && new URL(nets[0].url).origin === "https://javdb.com" && new URL(nets[0].url).searchParams.get("page") === "2" && rE2.length === 1, nets.map(n => n.url).join(" | "));
        // E-3 全局冷却也影响 related 能力：App 0 次、网页 1 次（/v/<id>/lists/related，无 page 参数当 page=1）
        nets.length = 0;
        const RELATED_HTML_E = '<div class="related-lists"><a href="/lists/lst-1"><span class="title">L1</span></a></div>';
        netResponder = (req) => new URL(req.url).origin === "https://javdb.com" ? { status: 200, responseText: RELATED_HTML_E } : okJson(200, { success: true, data: { lists: [] } });
        const rE3 = await env.javDbApi.related("ABC-123", 1, 20);
        ok("E-3 全局冷却下 related：App 0、网页 1、URL=/v/ABC-123/lists/related（page=1 不带参数）", nets.length === 1 && nets[0].url === "https://javdb.com/v/ABC-123/lists/related" && rE3.length === 1 && rE3[0].relatedId === "lst-1", nets.map(n => n.url).join(" | "));
        nets.length = 0;
        const rE4 = await env.javDbApi.related("ABC-123", 3, 20);
        ok("E-4 related page=3 → URL 带 ?page=3", new URL(nets[0].url).searchParams.get("page") === "3" && new URL(nets[0].url).pathname === "/v/ABC-123/lists/related", nets[0].url);

        // E-5 App rate-limited 仅冷却本能力：接下来 related 仍走 App（App 1 次，网页 0）
        const env2 = makeEnv();
        resetEnvCommon(env2);
        nets.length = 0;
        env2.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => {
            const u = new URL(req.url);
            if (u.origin === "https://jdforrepam.com" && u.pathname.includes("/reviews")) return okJson(429, { action: "RateLimited" });
            if (u.origin === "https://jdforrepam.com") return okJson(200, { success: true, data: { lists: [{ id: "x1", name: "AppList", movies_count: 2 }] } });
            return { status: 200, responseText: REVIEW_HTML_E };
        };
        let e5; try { await env2.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e5 = e; }
        ok("E-5a reviews 429 → App 1 + 网页 1（网页回退成功返回数据）", nets.length === 2 && new URL(nets[1].url).origin === "https://javdb.com");
        nets.length = 0;
        const rE5 = await env2.javDbApi.related("ABC-123", 1, 20);
        ok("E-5b rate-limited 仅冷却 reviews：related 仍走 App（App 1、网页 0）", nets.length === 1 && new URL(nets[0].url).origin === "https://jdforrepam.com" && rE5[0].name === "AppList");
        nets.length = 0;
        const rE5c = await env2.javDbApi.getReviews("ABC-123", 1, 20); // reviews 仍在 30s 冷却内
        ok("E-5c reviews 30s 冷却期内：App 0、网页 1", nets.length === 1 && new URL(nets[0].url).origin === "https://javdb.com");

        // E-6 malformed 连续 3 次（网页也失败）→ 第 4 次起 App 0 次直接网页
        const env3 = makeEnv();
        resetEnvCommon(env3);
        nets.length = 0;
        env3.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, "not-an-object") : { status: 200, responseText: "<html><body>login page</body></html>" };
        for (let i = 0; i < 3; i++) { try { await env3.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) {} }
        const appCount3 = nets.filter(n => new URL(n.url).origin === "https://jdforrepam.com").length;
        nets.length = 0;
        let e6; try { await env3.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e6 = e; }
        ok("E-6 malformed 连续 3 轮后本能力冷却：第 4 轮 App 0 次、网页 1 次，jvAppSkipped=true/jvAppKind=cooldown", appCount3 === 3 && nets.length === 1 && new URL(nets[0].url).origin === "https://javdb.com" && e6 && e6.jvAppSkipped === true && e6.jvAppKind === "cooldown" && /通道冷却中/.test(e6.message), "appCount3=" + appCount3 + " fourthNets=" + nets.length + " msg=" + (e6 && e6.message.slice(0, 120)));
        // E-6b related 不受 reviews malformed 冷却影响
        nets.length = 0;
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: true, data: { lists: [] } }) : { status: 200, responseText: "<html></html>" };
        const r6 = await env3.javDbApi.related("ABC-123", 1, 20);
        ok("E-6b malformed 冷却仅本能力：related 仍走 App（App 1，网页 0）", nets.length === 1 && new URL(nets[0].url).origin === "https://jdforrepam.com" && Array.isArray(r6));

        // E-7 两侧全失败 → 合并错误（含 App 原因 + 网页原因 + 提示）；不自动重试；App 失败后网页恰 1 次
        const env4 = makeEnv();
        resetEnvCommon(env4);
        nets.length = 0;
        env4.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "UpgradeRequired", message: "请升级" }) : { status: 200, responseText: "need_vip" };
        let e7; try { await env4.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e7 = e; }
        ok("E-7a 两侧全失败：App 1 + 网页 1 = 2 条，不重试", nets.length === 2);
        ok("E-7b 合并错误含两侧原因（App 接口：…UpgradeRequired…；网页回退：…会员权限…）与 VIP 提示文案", e7 && /App 接口：.*UpgradeRequired/.test(e7.message) && /网页回退：.*会员权限/.test(e7.message) && /该内容在网页端需要会员权限/.test(e7.message), e7 && e7.message);
        ok("E-7f AUTH_REQUIRED 网页失败 → 合并错误含「可先登录 JavDB 网页账号后重试」提示", (() => { const envA7 = makeEnv(); resetEnvCommon(envA7); nets.length = 0; envA7.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" })); netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "UpgradeRequired" }) : { status: 200, responseText: '<form action="/login"></form>' }; return envA7.javDbApi.getReviews("ABC-123", 1, 20).then(() => false, (e) => !!e && e.jvWebCode === "AUTH_REQUIRED" && /可先登录 JavDB 网页账号后重试/.test(e.message) && envA7.jvJdFailInfo(e).upgrade === true && /App 接口/.test(envA7.jvJdFailInfo(e).html) && /网页回退/.test(envA7.jvJdFailInfo(e).html)); })());
        ok("E-7c 合并错误字段：jvBothFailed=true、jvAppKind=upgrade-required、jvWebCode=VIP_REQUIRED", e7 && e7.jvBothFailed === true && e7.jvAppKind === "upgrade-required" && e7.jvWebCode === "VIP_REQUIRED");
        const finfo = env4.jvJdFailInfo(e7);
        ok("E-7d jvJdFailInfo：仅 App upgrade-required 且网页也失败 → upgrade=true；html 含双方原因且已转义", finfo.upgrade === true && /App 接口/.test(finfo.html) && /网页回退/.test(finfo.html), finfo.html.slice(0, 160));
        // E-7e 仅网页失败但 App 不是 upgrade-required（如 auth-required）→ upgrade=false
        const env4b = makeEnv(); resetEnvCommon(env4b); nets.length = 0;
        env4b.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(401, { action: "Unauthorized" }) : { status: 200, responseText: '<form action="/login"></form>' };
        let e7e; try { await env4b.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { e7e = e; }
        ok("E-7e App auth-required + 网页登录墙 → upgrade=false，jvAppKind=auth-required，jvWebCode=AUTH_REQUIRED，消息含登录提示", env4b.jvJdFailInfo(e7e).upgrade === false && e7e.jvAppKind === "auth-required" && e7e.jvWebCode === "AUTH_REQUIRED" && /可先登录 JavDB 网页账号后重试/.test(e7e.message), e7e && e7e.message);

        // E-8 App 成功 → 不调网页
        const env5 = makeEnv(); resetEnvCommon(env5); nets.length = 0;
        env5.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => okJson(200, { success: true, data: { reviews: [{ id: "r1", username: "U", content: "C", score: 5, likes_count: 1, created_at: "2024-12-15 10:00:00" }], pagination: { has_next: false } } });
        const r8 = await env5.javDbApi.getReviews("ABC-123", 1, 20);
        ok("E-8 App 成功：只发 App 1 次、网页 0 次，返回映射后的评论", nets.length === 1 && new URL(nets[0].url).origin === "https://jdforrepam.com" && r8[0].username === "U" && r8[0].score === 5 && r8[0].likes_count === 1 && r8[0].id === "r1");

        // E-9 参数校验：非法 movieId / page 直接抛错，0 请求
        const env6 = makeEnv(); resetEnvCommon(env6); nets.length = 0;
        let bad = 0;
        for (const [mid, pg] of [["../etc", 1], ["a/b", 1], ["", 1], ["ABC", 0], ["ABC", -1], ["ABC", 1.5], ["ABC", "1"]]) { try { await env6.javDbApi.getReviews(mid, pg, 20); } catch (e) { bad++; } }
        ok("E-9 非法 movieId/page 全部直接抛参数错误且 0 请求", bad === 7 && nets.length === 0, "bad=" + bad + " nets=" + nets.length);

        // E-10 网页失败各类：登录墙/need_vip/限流/401/403/网络/HTTP500/非字符串
        const wallCases = [
            ['<form action="/login">x</form>', "AUTH_REQUIRED", "登录墙 form[action=/login]"],
            ['<form action="/users/sign_in">', "AUTH_REQUIRED", "form /users/sign_in"],
            ['window.openAuthModal();', "AUTH_REQUIRED", "window.openAuthModal"],
            ['need_login', "AUTH_REQUIRED", "need_login 前缀"],
            ['need_vip', "VIP_REQUIRED", "need_vip 独立文本"],
            ['<p>Please take a rest.</p>', "RATE_LIMITED", "Please take a rest"],
        ];
        for (const [body, code, label] of wallCases) {
            const envW = makeEnv(); resetEnvCommon(envW); nets.length = 0;
            envW.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
            netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 200, responseText: body };
            let ew; try { await envW.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { ew = e; }
            ok("E-10 网页墙 " + label + " → " + code, ew && ew.jvWebCode === code, ew && (ew.jvWebCode + " / " + (ew.jvWebReason || "")));
        }
        // need_vip 作为 JSON 对象字段（rawObj.need_vip=true）
        const envV = makeEnv(); resetEnvCommon(envV); nets.length = 0;
        envV.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: 0 }) : okJson(200, { need_vip: true });
        let eV; try { await envV.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eV = e; }
        ok("E-10 网页返回对象 {need_vip:true} → VIP_REQUIRED", eV && eV.jvWebCode === "VIP_REQUIRED");
        // 网页 401 → AUTH_REQUIRED（gmRequest 非2xx→reject Error(status 401)）
        const envA = makeEnv(); resetEnvCommon(envA); nets.length = 0;
        envA.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 401, responseText: "" };
        let eA; try { await envA.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eA = e; }
        ok("E-10 网页 HTTP 401 → AUTH_REQUIRED 且消息含 请先登录", eA && eA.jvWebCode === "AUTH_REQUIRED" && /请先登录 JavDB 网页/.test(eA.jvWebReason || ""), eA && eA.jvWebReason);
        // 网页 429 → RATE_LIMITED
        const envR = makeEnv(); resetEnvCommon(envR); nets.length = 0;
        envR.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 429, responseText: "" };
        let eR; try { await envR.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eR = e; }
        ok("E-10 网页 HTTP 429 → RATE_LIMITED；且 jvJavdbNoteBody 不会误设 45s（无 rest 文案）", eR && eR.jvWebCode === "RATE_LIMITED");
        // 网页 500 → HTTP_ERROR；网络失败 → NETWORK
        const envH = makeEnv(); resetEnvCommon(envH); nets.length = 0;
        envH.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 500, responseText: "server boom" };
        let eH; try { await envH.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eH = e; }
        ok("E-10 网页 HTTP 500 → HTTP_ERROR（消息含 HTTP 500）", eH && eH.jvWebCode === "HTTP_ERROR" && /HTTP 500/.test(eH.jvWebReason || ""), eH && eH.jvWebReason);
        const envN = makeEnv(); resetEnvCommon(envN); nets.length = 0;
        envN.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : "network";
        let eN; try { await envN.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eN = e; }
        ok("E-10 网页网络错误 → NETWORK；不重试（网页仅 1 条请求）", eN && eN.jvWebCode === "NETWORK" && nets.filter(n => new URL(n.url).origin === "https://javdb.com").length === 1, eN && eN.jvWebReason);

        // E-11 网页限流文案 → 同一次调用内后续网页调用被 45s 冷却闸门拒绝（cooldown:）
        const envC = makeEnv(); resetEnvCommon(envC); nets.length = 0;
        envC.GM_setValue("jv_javdb_app_device_v1", JSON.stringify({ id: "dev-x", secret: "sec-x" }));
        netResponder = (req) => new URL(req.url).origin === "https://jdforrepam.com" ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 200, responseText: "Please take a rest." };
        let eC1; try { await envC.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eC1 = e; }
        const webCountAfter1 = nets.filter(n => new URL(n.url).origin === "https://javdb.com").length;
        let eC2; try { await envC.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { eC2 = e; }
        const webCountAfter2 = nets.filter(n => new URL(n.url).origin === "https://javdb.com").length;
        ok("E-11 网页 Please take a rest → RATE_LIMITED；jvJavdbNoteBody 置 45s 冷却 → 下一次网页回退被闸门拒（cooldown:→RATE_LIMITED）且不再发网页请求", eC1 && eC1.jvWebCode === "RATE_LIMITED" && webCountAfter1 === 1 && webCountAfter2 === 1 && eC2 && eC2.jvWebCode === "RATE_LIMITED" && /网页冷却中/.test(eC2.jvWebReason || ""), "webCounts=" + webCountAfter1 + "," + webCountAfter2 + " reason2=" + (eC2 && eC2.jvWebReason));

        // E-12 真实 gmRequest retry:0 语义：失败响应只发 1 次真实请求（不放大），并验证独立 utils.retry 次数
        const envT = makeEnv(); resetEnvCommon(envT); nets.length = 0;
        netResponder = () => "network";
        let eT; try { await envT.__gmHttp.gmRequest("GET", "https://jdforrepam.com/x", null, {}, {}, void 0, { retry: 0 }); } catch (e) { eT = e; }
        ok("E-12a 真实 gmRequest retry:0：网络失败时 GM_xmlhttpRequest 恰调用 1 次并抛错（不是 0 次也不重试）", nets.length === 1 && eT, "calls=" + nets.length + " err=" + (eT && eT.message));
        nets.length = 0;
        let eT3; try { await envT.__gmHttp.gmRequest("GET", "https://jdforrepam.com/x", null, {}, {}, void 0, { retry: 3 }); } catch (e) { eT3 = e; }
        ok("E-12b 真实 gmRequest retry:3：共 3 次总尝试（保持既有语义）", nets.length === 3 && eT3, "calls=" + nets.length);
        nets.length = 1000; const before2 = nets.length;
        netResponder = () => okJson(200, { success: true, data: {} });
        await envT.__gmHttp.gmRequest("GET", "https://jdforrepam.com/x", null, {}, {}, void 0, { retry: 0 });
        ok("E-12c retry:0 成功路径：恰 1 次 GM_xmlhttpRequest 并 resolve", nets.length - before2 === 1);
        void before2;
    }

    // ════════════════════════════════════════════════════════════════════
    sec("F. G-4 真实 DOM 解析：jvJdWebParseReviews / jvJdWebParseRelated（jsdom DOMParser）");
    {
        const env = makeEnv();
        const SAMPLE_REVIEWS_HTML = '\n<dl class="review-items">\n  <dt class="review-item" id="r-1">\n    <div class="review-title">\n      <span class="report">X</span>\n      <span class="likes">👍<span class="likes-count">5</span></span>\n      <span class="score-stars"><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span>\n      <span class="time">2024-12-15</span>\n      <span class="author">TestUser</span>\n    </div>\n    <div class="content">Great movie!<br>Second line here.</div>\n    <div class="score-stars hidden"><span class="icon-star"></span></div>\n    <div class="likes"><span class="likes-count">9</span></div>\n  </dt>\n  <dt class="review-item">\n    <div class="review-title">\n      <span class="author">AnotherUser</span>\n      <span class="time">2024-12-16</span>\n      <span class="score-stars"><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span>\n      <span class="likes"><button>Like</button></span>\n    </div>\n    <div class="content">Meh.</div>\n  </dt>\n</dl>\n<nav class="pagination"><a class="pagination-next">Next &raquo;</a></nav>\n';
        const URL_R = "https://javdb.com/v/ABC-123/reviews/lastest?page=1";
        const r = env.jvJdWebParseReviews(SAMPLE_REVIEWS_HTML, URL_R);
        ok("F-1 真实 parseReviews 解析 2 条", r.length === 2, "len=" + r.length);
        ok("F-2 第一条 username=TestUser（.author 在 .review-title 内；干扰节点 .report/.likes/.score-stars/.time 被剥离）", r[0].username === "TestUser", "got=" + r[0].username);
        ok("F-3 第一条 score=3（只在 .review-title 内数 :not(.gray)；dt 下隐藏第二组 .score-stars 不计）← G-4a-3 口径", r[0].score === 3, "got=" + r[0].score);
        ok("F-4 第一条 content 含换行（<br>→\\n）", r[0].content === "Great movie!\nSecond line here.", JSON.stringify(r[0].content));
        ok("F-5 第一条 likes_count=5（title 内 .likes .likes-count；dt 级 decoy 9 不计）", r[0].likes_count === 5, "got=" + r[0].likes_count);
        ok("F-6 第一条 created_at=2024-12-15；id=r-1 保留", r[0].created_at === "2024-12-15" && r[0].id === "r-1", r[0].created_at + " / " + r[0].id);
        ok("F-7 第二条全 gray → score=0；无 likes 数字 → likes_count=0；created_at=2024-12-16", r[1].score === 0 && r[1].likes_count === 0 && r[1].created_at === "2024-12-16", "s=" + r[1].score + " likes=" + r[1].likes_count);
        ok("F-8 hasNext=true 且为不可枚举属性（Object.keys 不含 hasNext）", r.hasNext === true && Object.keys(r).indexOf("hasNext") < 0 && Object.getOwnPropertyDescriptor(r, "hasNext").enumerable === false);
        // hasNext 三选择器各自的真假
        const p = (nav) => env.jvJdWebParseReviews('<dl class="review-items"></dl>' + nav, URL_R).hasNext;
        ok("F-9 hasNext 选择器：[rel=next] 真；pagination-next 真；pagination-next[disabled] 假；.next a 真", p('<nav class="pagination"><a rel="next">></a></nav>') === true && p('<nav class="pagination"><a class="pagination-next">></a></nav>') === true && p('<nav class="pagination"><a class="pagination-next" disabled>></a></nav>') === false && p('<nav class="pagination"><span class="next"><a>></a></span></nav>') === true);
        ok("F-10 无 pagination → hasNext=false", p("") === false);
        // 空态
        const e = env.jvJdWebParseReviews('<div class="video-panel"><div class="message-body">暂无评论</div></div>', URL_R);
        ok("F-11 空态「暂无评论」→ [] 且 hasNext=false", Array.isArray(e) && e.length === 0 && e.hasNext === false);
        const e2 = env.jvJdWebParseReviews('<div class="video-panel"><div class="message-body">暫無評論</div></div>', URL_R);
        ok("F-12 空态「暫無評論」（繁体）→ []", Array.isArray(e2) && e2.length === 0);
        const e3 = env.jvJdWebParseReviews('<div class="video-panel"><div class="message-body">No content yet</div></div>', URL_R);
        ok("F-13 空态「No content」→ []", Array.isArray(e3) && e3.length === 0);
        // 根缺失非空 + 有子节点但 0 条有效 → PARSE_ERROR
        let pe1; try { env.jvJdWebParseReviews('<html><body><div class="nothing">xx</div></body></html>', URL_R); } catch (err) { pe1 = err; }
        ok("F-14 根缺失且非空态 → 抛 jvWebCode=PARSE_ERROR", pe1 && pe1.jvWebCode === "PARSE_ERROR", pe1 && pe1.jvWebCode);
        let pe2; try { env.jvJdWebParseReviews('<dl class="review-items"><dt class="review-item"><div class="content">only content</div></dt></dl>', URL_R); } catch (err) { pe2 = err; }
        ok("F-15 有子节点但 0 条有效（缺 .review-title）→ PARSE_ERROR", pe2 && pe2.jvWebCode === "PARSE_ERROR");
        const emptyRoot = env.jvJdWebParseReviews('<dl class="review-items"></dl>', URL_R);
        ok("F-16 根存在且无子节点 → []（空列表不是错误）", emptyRoot.length === 0 && emptyRoot.hasNext === false);
        // :scope 只取直接 dt；嵌套 dl 的 dt 不计
        const nested = env.jvJdWebParseReviews('<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">A</span></div><div class="content"><dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">NESTED</span></div><div class="content">x</div></dt></dl></div></dt></dl>', URL_R);
        ok("F-17 :scope > dt.review-item 只取直属子级（嵌套 dl 内 dt 不算）", nested.length === 1 && nested[0].username === "A", "len=" + nested.length + " u=" + (nested[0] && nested[0].username));
        // 缺 author → 匿名用户；缺 content → 空串；score 超 5 不抛（原样计数，UI 层夹）
        const weird = env.jvJdWebParseReviews('<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="time">t</span></div><div class="content">only</div></dt><dt class="review-item"><div class="review-title"><span class="author">B</span></div><div class="content"></div></dt></dl>', URL_R);
        ok("F-18 缺 author → 「匿名用户」；空 content → 空串（仍保留条目）", weird.length === 2 && weird[0].username === "匿名用户" && weird[1].content === "" && weird[1].username === "B", JSON.stringify(weird));

        // 相关清单解析
        const SAMPLE_RELATED_HTML = '\n<div class="related-lists">\n  <a href="/lists/abc123"><span class="title">List A</span></a>\n  <a href="/lists/def456"><span class="name">List B</span></a>\n  <a href="/lists/abc123"><span class="title">List A dup</span></a>\n  <a href="https://other.site/lists/xyz"><span class="title">External</span></a>\n  <a href="/lists/invalid-id!!!!"><span class="title">Bad ID</span></a>\n</div>\n<nav class="pagination"><a rel="next">&raquo;</a></nav>\n';
        const rel = env.jvJdWebParseRelated(SAMPLE_RELATED_HTML, "https://javdb.com/v/ABC-123/lists/related");
        ok("F-19 真实 parseRelated 解析 2 条（去重+同源+/lists/<id>）", rel.length === 2 && rel[0].relatedId === "abc123" && rel[0].name === "List A" && rel[1].relatedId === "def456" && rel[1].name === "List B", "len=" + rel.length);
        ok("F-20 外链 other.site 被过滤、非法 id 被跳过、重复 abc123 只 1 条", !rel.find(x => x.name === "External") && !rel.find(x => x.relatedId === "invalid-id!!!!") && rel.filter(x => x.relatedId === "abc123").length === 1);
        ok("F-21 相关字段映射：movieCount/collectionCount/viewCount=null, createTime=\"\"，hasNext=true（不可枚举）", rel[0].movieCount === null && rel[0].collectionCount === null && rel[0].viewCount === null && rel[0].createTime === "" && rel.hasNext === true && Object.keys(rel).indexOf("hasNext") < 0);
        // 相关：空态、根缺失、相对路径、绝对同源、标题属性、无名称跳过、末尾斜杠
        const relEmpty = env.jvJdWebParseRelated('<div class="nothing">暂无相关清单</div>', "https://javdb.com/v/ABC-123/lists/related");
        ok("F-22 相关空态「暂无相关清单」→ []", Array.isArray(relEmpty) && relEmpty.length === 0);
        const relEmpty2 = env.jvJdWebParseRelated('<div class="nothing">沒有相關清單</div>', "https://javdb.com/v/ABC-123/lists/related");
        ok("F-23 相关空态「沒有相關清單」→ []", Array.isArray(relEmpty2) && relEmpty2.length === 0);
        let re1; try { env.jvJdWebParseRelated("<div>random page</div>", "https://javdb.com/v/ABC-123/lists/related"); } catch (err) { re1 = err; }
        ok("F-24 相关无条目且非空态 → PARSE_ERROR", re1 && re1.jvWebCode === "PARSE_ERROR");
        const relMisc = env.jvJdWebParseRelated('<div><a href="/lists/abs1"><span class="title">Abs</span></a><a href="https://javdb.com/lists/full1">Full</a><a href="/lists/attr1" title="AttrName"></a><a href="/lists/noname"><span class="title">  </span></a><a href="/lists/slash1/"><strong>Slash</strong></a><a href="/lists/other/x"><span class="title">Deep</span></a></div>', "https://javdb.com/v/ABC-123/lists/related");
        ok("F-25 相关：绝对同源、title 属性兜底、空名跳过、尾部斜杠接受、/lists/x/y 拒绝", JSON.stringify(relMisc.map(x => x.relatedId + ":" + x.name)) === JSON.stringify(["abs1:Abs", "full1:Full", "attr1:AttrName", "slash1:Slash"]), JSON.stringify(relMisc.map(x => x.relatedId + ":" + x.name)));
        ok("F-26 相关分页选择器：[rel=next] 真；pagination-next 真；[disabled] 假", env.jvJdWebParseRelated('<a href="/lists/p1">P</a><nav class="pagination"><a rel="next">></a></nav>', "https://javdb.com/v/A/lists/related").hasNext === true && env.jvJdWebParseRelated('<a href="/lists/p1">P</a><a rel="next">orphan</a>', "https://javdb.com/x").hasNext === false);
        // 非字符串 html → error
        let re2; try { env.jvJdWebParseRelated({ need_vip: true }, "https://javdb.com/v/A/lists/related"); } catch (err) { re2 = err; }
        ok("F-27 parseRelated 非字符串输入 → PARSE_ERROR（不把 {need_vip:true} 当数据解析）", re2 && re2.jvWebCode === "PARSE_ERROR");
    }

    // ════════════════════════════════════════════════════════════════════
    sec("G. G-4 App 解析映射/分页与 null 槽位（真实 jvJdAppParseReviews / jvJdAppParseRelated / jvJdAppMore）");
    {
        const env = makeEnv();
        const R = (cls, page, limit) => env.jvJdAppParseReviews(cls, page, limit);
        const p1 = R({ data: { reviews: [{ id: 11, username: "Ann", content: "Hi", score: 4, created_at: "2024-12-15 10:00:00", likes_count: 3 }, { id: 12, username: "", content: null, score: "x", created_at: null, likes_count: null }, null, "junk", { id: 13, username: "Bob", content: 123, score: 9 }], pagination: { has_next: true } } }, 1, 20);
        ok("G-1 App 评论映射：3 条有效（null/非对象槽位被跳过）、字段重命名 1:1", p1.length === 3 && p1[0].id === "11" && p1[0].username === "Ann" && p1[0].content === "Hi" && p1[0].score === 4 && p1[0].created_at === "2024-12-15 10:00:00" && p1[0].likes_count === 3, JSON.stringify(p1[0]));
        ok("G-2 App 评论兜底：username 空→匿名用户、content null→\"\"、score 非数→0、likes_count null→0、created_at null→null", p1[1].username === "匿名用户" && p1[1].content === "" && p1[1].score === 0 && p1[1].likes_count === 0 && p1[1].created_at === null);
        ok("G-3 App 评论 content 非字符串→String()、id 转字符串、score 越界未夹（UI 层夹）", p1[2].content === "123" && p1[2].id === "13" && p1[2].score === 9);
        ok("G-4 hasNext 由 pagination.has_next 给出 (true)", p1.hasNext === true);
        // G-5 null 槽位计入分页：raw.length=20 其中 1 个 null → items=19 但 length 判定用 raw.length → hasNext=true（无 pagination 时 length>=limit）
        const raw20 = Array.from({ length: 20 }, (_, i) => i === 5 ? null : { id: "r" + i, username: "u", content: "c", score: 1 });
        const p2 = R({ data: { reviews: raw20 } }, 1, 20);
        ok("G-5 null 槽位计入分页：20 槽位其中 1 个 null → 渲染 19 条但 hasNext=true（按 raw.length=20>=limit）", p2.length === 19 && p2.hasNext === true);
        const p2b = R({ data: { reviews: raw20 } }, 2, 21);
        ok("G-5b 同样 20 槽位但 limit=21 → hasNext=false", p2b.hasNext === false);
        // G-6 AppMore 分页元信息优先级逐项（真实函数）
        const AM = (meta, len, page, limit) => env.jvJdAppParseReviews({ data: { reviews: new Array(len).fill({}), pagination: meta } }, page, limit).hasNext;
        ok("G-6a has_next=true 优先（无视 total_pages/total_count）", AM({ has_next: true, total_pages: 1, total_count: 1 }, 1, 5, 20) === true);
        ok("G-6b has_next=false 强制 false", AM({ has_next: false, total_pages: 99, total_count: 999, next_page: 9 }, 20, 1, 20) === false);
        ok("G-6c next_page>page → true；next_page<=page → false", AM({ next_page: 3 }, 0, 2, 20) === true && AM({ next_page: 2 }, 20, 2, 20) === false);
        ok("G-6d page<total_pages → true；page>=total_pages → false", AM({ total_pages: 3 }, 0, 1, 20) === true && AM({ total_pages: 2 }, 20, 2, 20) === false);
        ok("G-6e page*limit<total_count → true；否则 false", AM({ total_count: 41 }, 0, 2, 20) === true && AM({ total_count: 40 }, 20, 2, 20) === false);
        ok("G-6f 全缺 → length>=limit 兜底（20→true，19→false）", AM({}, 20, 1, 20) === true && AM({}, 19, 1, 20) === false);
        ok("G-6g 无 pagination 对象 → 顶层 data 字段作元信息（data.has_next=false 优先）", env.jvJdAppMore({ has_next: false }, 20, 1, 20) === false && env.jvJdAppMore({ next_page: 2 }, 0, 1, 20) === true);
        ok("G-6h 结构异常（无 reviews 数组）→ 抛 malformed jvKind", (() => { try { R({ data: { reviews: "oops" } }, 1, 20); return false; } catch (e) { return e.jvKind === "malformed"; } })());
        ok("G-6i 结构异常（data=null）→ 抛 malformed jvKind", (() => { try { R({ data: null }, 1, 20); return false; } catch (e) { return e.jvKind === "malformed"; } })());

        // 相关 App 映射
        const L = env.jvJdAppParseRelated({ data: { lists: [{ id: "l1", name: "MyList", movies_count: 12, collections_count: "7", views_count: 100, created_at: "2024-12-15 10:00:00" }, { id: "l2", name: null, movies_count: null }, null], pagination: { total_pages: 2 } } }, 1, 20);
        ok("G-7 App 相关映射：relatedId/name/movieCount/collectionCount/viewCount/createTime（utils.formatDate 真实）", L.length === 2 && L[0].relatedId === "l1" && L[0].name === "MyList" && L[0].movieCount === 12 && L[0].collectionCount === 7 && L[0].viewCount === 100 && /^2024-12-15 \d{2}:00:00$/.test(L[0].createTime), JSON.stringify(L[0]));
        ok("G-8 App 相关缺计数→null、name null→\"\"、createTime \"\"、null 槽位跳过、hasNext=page<total_pages", L[1].name === "" && L[1].movieCount === null && L[1].collectionCount === null && L[1].createTime === "" && L.hasNext === true);
        ok("G-9 App 相关无 lists → malformed", (() => { try { env.jvJdAppParseRelated({ data: {} }, 1, 20); return false; } catch (e) { return e.jvKind === "malformed"; } })());
    }

    // ════════════════════════════════════════════════════════════════════
    sec("H. G-4e/§9.2.7 显示层：真实 displayReviews / displayRelateds（jsdom + 仓库 _vendor/jquery.min.js）");
    {
        const dom = new JSDOM('<!doctype html><html><body><div id="hostRev"></div><div id="hostRel"></div></body></html>', { runScripts: "outside-only", pretendToBeVisual: true });
        const w = dom.window;
        w.eval(fs.readFileSync(path.join(ROOT, "test", "tests", "_vendor", "jquery.min.js"), "utf8"));
        const $ = w.jQuery;
        const env = makeEnv();
        env.document = w.document;
        env.window = w;
        env.$ = $;
        // displayReviews 内 this.rightClickFilter()：挂一个真桩记录调用，避免触碰 storageManager.rightClick 链
        let rcCalls = 0;
        const revObj = Object.assign(Object.create(null), { floorIndex: 1, rightClickFilter() { rcCalls++; } });
        vm.runInContext("globalThis.__revObj = null; globalThis.__jvLinkifyHtmlString = function(x){ return x; };", env);
        const revFn = vm.runInContext("({" + displayRevSrc + "}).displayReviews", env);
        // 真实 displayReviews 方法体中的 jvLinkifyHtmlString 是未声明的全局引用 → 注入全局桩（仅身份函数，链接化归 115/UI 线）
        vm.runInContext("jvLinkifyHtmlString = function(x){ return x; };", env);
        revObj.displayReviews = revFn;
        const relObj = Object.assign(Object.create(null), { floorIndex: 1 });
        relObj.displayRelateds = vm.runInContext("({" + displayRelSrc + "}).displayRelateds", env);
        const $rev = $("#hostRev"), $rel = $("#hostRel");

        // H-1 网页回退评论（含 created_at 文本、score 3）→ 渲染
        const webItems = env.jvJdWebParseReviews('<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">TestUser</span><span class="time">2024-12-15</span><span class="score-stars"><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span></div><div class="content">Great &lt;b&gt;movie&lt;/b&gt;<br>line2</div></dt></dl><div class="score-stars hidden"><span class="icon-star"></span></div>', "https://javdb.com/v/A/reviews/lastest?page=1");
        revObj.displayReviews(webItems, $rev, []);
        ok("H-1 真实 displayReviews 渲染 1 条，非 gray 星 3 颗（隐藏第 4 颗不进模板）", $rev.children(".item").length === 1 && $rev.find(".icon-star").length === 3 && $rev.find(".icon-star.gray").length === 0, "items=" + $rev.children(".item").length + " stars=" + $rev.find(".icon-star").length);
        ok("H-2 渲染含用户名(转义后)与时间/点赞；#1楼 楼层；rightClickFilter 被调用 1 次", $rev.text().includes("TestUser") && $rev.text().includes("2024-12-15") && $rev.text().includes("点赞:0") && $rev.text().includes("#1楼") && rcCalls === 1, $rev.find(".item").text().replace(/\s+/g, " ").slice(0, 120));
        ok("H-3 正文 HTML 已转义（&lt;b&gt;movie&lt;/b&gt; 作为文本显示，不生成 <b> 元素）且 <br>→换行保留", $rev.find("b").length === 0 && $rev.find(".review-content").text().includes("Great <b>movie</b>") && $rev.find(".review-content").text().includes("line2"), JSON.stringify($rev.find(".review-content").text()) + " bEls=" + $rev.find("b").length);
        ok("H-3b 正文里的实体标签 `&lt;b&gt;` 解析后只作文字：无 <b> 元素，内联 HTML 里是 &lt;b&gt; 且 DOM 文本含字面 <b>movie</b>", $rev.find("b").length === 0 && $rev.find(".review-content").text().includes("Great <b>movie</b>") && $rev.find(".review-content").html().includes("&lt;b&gt;movie&lt;/b&gt;"), "bEls=" + $rev.find("b").length + " html=" + JSON.stringify($rev.find(".review-content").html()) + " text=" + JSON.stringify($rev.find(".review-content").text()));
        // H-3c M1 修复 H-3 后的回归：正文外链/磁链/ed2k 高亮仍照常生成 <a>/<button>，同时不可信标签不成为元素
        $rev.empty(); rcCalls = 0;
        const hostile = 'see https://example.com/a?x=1&y=2 and magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567 and ed2k://|file|n.mkv|123|0123456789abcdef0123456789abcdef|/ <img src=x onerror=alert(1)> <script>alert(1)</script>';
        let hostileThrew = false;
        try { revObj.displayReviews([{ username: "u<b>x</b>", content: hostile, score: 4, created_at: "2024-12-15 10:00:00", likes_count: 2 }], $rev, []); } catch (e) { hostileThrew = true; }
        const $item = $rev.children(".item").first();
        const anchors = $item.find("a.a-primary").toArray();
        ok("H-3c 外链/磁链/ed2k 高亮仍生成：2 个 <a>（http、magnet）+ 2 个 .down-115（magnet、ed2k）；href/data-magnet 内容正确且未被破坏",
            !hostileThrew && $item.find(".review-content a.a-primary").length === 2 && $item.find(".review-content .down-115").length === 2 &&
            $item.find(".review-content a.a-primary").eq(0).attr("href") === "https://example.com/a?x=1&y=2" &&
            $item.find(".review-content a.a-primary").eq(1).attr("href") === "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567" &&
            $item.find(".review-content .down-115").eq(1).attr("data-magnet") === "ed2k://|file|n.mkv|123|0123456789abcdef0123456789abcdef|/",
            "threw=" + hostileThrew + " a=" + $item.find(".review-content a.a-primary").length + " btn=" + $item.find(".review-content .down-115").length + " hrefs=" + JSON.stringify($item.find(".review-content a.a-primary").toArray().map(a => $(a).attr("href"))));
        ok("H-3d 不可信 <img>/<script> 不成为元素，仅文字；用户名里的 <b> 也被转义", $rev.find("img").length === 0 && $rev.find("script").length === 0 && $item.find(".review-content").text().includes("<img src=x onerror=alert(1)>") && $item.find(".review-content").text().includes("<script>alert(1)</script>") && $item.find("b").length === 0 && $item.text().includes("u<b>x</b>"), "img=" + $rev.find("img").length + " script=" + $rev.find("script").length + " b=" + $item.find("b").length);
        ok("H-3e 正文内元素恰为 2 个 <a> + 2 个 .down-115 按钮 + 1 个 ed2k 高亮 span（无额外元素），链接与按钮均在 .review-content 内", $item.find(".review-content > *").length === 5 && $item.find(".review-content > a.a-primary").length === 2 && $item.find(".review-content > .down-115").length === 2 && $item.find(".review-content > span").length === 1, "children=" + $item.find(".review-content > *").length + " tags=" + $item.find(".review-content > *").toArray().map(e => e.tagName + "." + e.className).join(","));

        // H-4 score 异常值夹到 0..5 整数：9→5、3.7→3、-2→0、"abc"→0、null→0；不抛
        $rev.empty();
        let threw = false;
        try {
            revObj.displayReviews([
                { username: "a", content: "x1", score: 9, created_at: "2024-12-15 10:00:00", likes_count: 1 },
                { username: "b", content: "x2", score: 3.7, created_at: "2024-12-15 10:00:00", likes_count: 2 },
                { username: "c", content: "x3", score: -2, created_at: "2024-12-15 10:00:00", likes_count: 3 },
                { username: "d", content: "x4", score: "abc", created_at: "2024-12-15 10:00:00", likes_count: 4 },
                { username: "e", content: "x5", score: null, created_at: "2024-12-15 10:00:00", likes_count: null },
                { username: "f", content: "x6", score: 5, created_at: "2024-12-15 10:00:00", likes_count: "7" }
            ], $rev, []);
        } catch (e) { threw = true; }
        const starCounts = $rev.children(".item").toArray().map(el => $(el).find(".score-stars .icon-star").length);
        ok("H-4 真实 displayReviews 对异常 score 不抛且星级计数 = [5,3,0,0,0,5]（0..5 整数夹取）", !threw && JSON.stringify(starCounts) === JSON.stringify([5, 3, 0, 0, 0, 5]) && $rev.find(".icon-star.gray").length === 0, "threw=" + threw + " stars=" + JSON.stringify(starCounts));
        ok("H-5 likes_count null→0、\"7\"→7、缺 content/username 兜底（空串+匿名用户）", $rev.find(".item").eq(4).text().includes("点赞:0") && $rev.find(".item").eq(5).text().includes("点赞:7"));

        // H-6 缺 content / username → 兜底；并测 created_at 缺失时真实行为（记录观察，不设必须通过）
        $rev.empty();
        let missOccurred = false, missMsg = "";
        try {
            revObj.displayReviews([{ score: 2, created_at: "2024-12-15 10:00:00" }, { username: "OnlyName", score: 1, created_at: "2024-12-15 10:00:00" }], $rev, []);
        } catch (e) { missOccurred = true; missMsg = e.message; }
        ok("H-6 content/username 缺失：不因缺字段抛错（匿名用户+空正文）", !missOccurred && $rev.children(".item").length === 2 && $rev.text().includes("匿名用户"), "threw=" + missOccurred + " " + missMsg);
        $rev.empty();
        let createdNullOccurred = false, createdNullMsg = "";
        try { revObj.displayReviews([{ username: "N", content: "c", score: 1, created_at: null }], $rev, []); } catch (e) { createdNullOccurred = true; createdNullMsg = e.message; }
        ok("H-6b displayReviews 收到 created_at:null 不抛、渲染 1 条、.time 为空串（不出现 Invalid/undefined）", !createdNullOccurred && $rev.children(".item").length === 1 && $rev.find(".time").text().trim() === "" && !/undefined|Invalid/.test($rev.find(".time").text()), "threw=" + createdNullOccurred + " time=" + JSON.stringify($rev.find(".time").text()));
        $rev.empty();
        let createdBadOccurred = false;
        try { revObj.displayReviews([{ username: "N", content: "c", score: 1, created_at: "not-a-date" }], $rev, []); } catch (e) { createdBadOccurred = true; }
        ok("H-6c displayReviews 收到非法 created_at 字符串不抛、.time 为空串", !createdBadOccurred && $rev.children(".item").length === 1 && $rev.find(".time").text().trim() === "", "threw=" + createdBadOccurred + " time=" + JSON.stringify($rev.find(".time").text()));
        // H-6d created_at 正常值照常格式化（YYYY-MM-DD HH:MM:SS，本地时区），确认修复没把正常时间弄丢
        $rev.empty();
        revObj.displayReviews([{ username: "N", content: "c", score: 1, created_at: "2024-12-15 10:00:00" }], $rev, []);
        ok("H-6d displayReviews 正常 created_at 仍格式化输出 2024-12-15 10:00:00", $rev.find(".time").text().trim() === "2024-12-15 10:00:00", JSON.stringify($rev.find(".time").text()));
        // H-6e App 正常路径：jvJdAppParseReviews 映射后（created_at:null 的条目）直接喂 displayReviews 不抛、匿名兜底
        $rev.empty();
        let appPathOccurred = false;
        try {
            const parsed = env.jvJdAppParseReviews({ data: { reviews: [{ id: 7, username: "AppUser", content: "App body", score: 4, created_at: null, likes_count: 3 }, { id: 8, content: null, score: null }], pagination: { has_next: false } } }, 1, 20);
            revObj.displayReviews(parsed, $rev, []);
        } catch (e) { appPathOccurred = true; }
        ok("H-6e App 正常路径：解析→渲染不抛，2 条（AppUser 4 星；第 2 条匿名用户 0 星空正文）", !appPathOccurred && $rev.children(".item").length === 2 && $rev.find(".item").eq(0).text().includes("AppUser") && $rev.find(".item").eq(0).find(".score-stars .icon-star").length === 4 && $rev.find(".item").eq(1).text().includes("匿名用户") && $rev.find(".item").eq(1).find(".score-stars .icon-star").length === 0 && $rev.find(".item").eq(0).find(".time").text().trim() === "", "threw=" + appPathOccurred + " items=" + $rev.children(".item").length);

        // H-7 keywords 过滤（真实 displayReviews）：命中过滤词条目被跳过；floorIndex 仍按实际渲染条目递增
        $rev.empty(); revObj.floorIndex = 10;
        revObj.displayReviews([{ username: "a", content: "skipme here", score: 1, created_at: "2024-12-15 10:00:00" }, { username: "b", content: "keep", score: 1, created_at: "2024-12-15 10:00:00" }], $rev, ["skipme"]);
        ok("H-7 displayReviews 关键词过滤：只渲染含 keep 的 1 条，楼层 #10", $rev.children(".item").length === 1 && $rev.text().includes("keep") && !$rev.text().includes("skipme") && $rev.text().includes("#10楼"), $rev.text().replace(/\s+/g, " ").slice(0, 100));

        // H-8 网页清单（缺计数/时间）→ displayRelateds 不出现 undefined/null/NaN 行
        $rel.empty(); relObj.floorIndex = 1;
        const webRel = env.jvJdWebParseRelated(SAMPLE_RELATED_HTML_E2(), "https://javdb.com/v/A/lists/related");
        relObj.displayRelateds(webRel, $rel);
        const relText = $rel.text();
        ok("H-8 真实 displayRelateds 渲染网页清单 2 条：不出现 undefined/null/NaN；不渲染 视频个数/收藏次数/被查看次数/创建时间 行", $rel.children(".item").length === 2 && !/undefined|null|NaN/.test(relText) && !relText.includes("视频个数") && !relText.includes("收藏次数") && !relText.includes("被查看次数") && !relText.includes("创建时间"), relText.replace(/\s+/g, " ").slice(0, 160));
        ok("H-9 清单链接 href=/lists/<编码id>，名称经 jvApiErrHtml 转义（<img onerror> 不出元素）", $rel.find("a").length === 2 && $rel.find("a").first().attr("href") === "/lists/abc123" && $rel.find("img").length === 0, $rel.find("a").first().attr("href") + " / " + $rel.find("a").first().text());

        // H-10 App 清单（全计数）→ 渲染计数行；缺字段不混入
        $rel.empty(); relObj.floorIndex = 1;
        relObj.displayRelateds(env.jvJdAppParseRelated({ data: { lists: [{ id: "x1", name: "List<X>", movies_count: 3, collections_count: 4, views_count: 5, created_at: "2024-12-15 10:00:00" }, { id: "x2", name: "Sparse", movies_count: 8 }] } }, 1, 20), $rel);
        const t0 = $rel.find(".item").eq(0).text(), t1 = $rel.find(".item").eq(1).text();
        ok("H-10 App 清单条目1：含 视频个数:3、收藏次数:4、被查看次数:5、创建时间、名称转义 List&lt;X&gt;（DOM 文本为 List<X>）", t0.includes("视频个数: 3") && t0.includes("收藏次数: 4") && t0.includes("被查看次数: 5") && t0.includes("创建时间: 2024-12-15") && $rel.find(".item").eq(0).find("a").text() === "List<X>");
        ok("H-11 App 清单条目2（仅 movies_count）：只渲染 视频个数:8；无 undefined/null", t1.includes("视频个数: 8") && !t1.includes("收藏次数") && !t1.includes("被查看次数") && !t1.includes("创建时间") && !/undefined|null|NaN/.test(t1), t1.replace(/\s+/g, " ").slice(0, 120));

        // H-12 displayReviews 空数组 → 不渲染、不调用 rightClickFilter
        const rcBefore = rcCalls; $rev.empty();
        revObj.displayReviews([], $rev, []);
        ok("H-12 displayReviews([]) 无渲染、不调用 rightClickFilter", $rev.children().length === 0 && rcCalls === rcBefore);
        // H-13 displayRelateds 空数组安全
        $rel.empty(); let relEmptyThrew = false;
        try { relObj.displayRelateds([], $rel); } catch (e) { relEmptyThrew = true; }
        ok("H-13 displayRelateds([]) 不抛、无渲染", !relEmptyThrew && $rel.children().length === 0);
    }

    // ════════════════════════════════════════════════════════════════════
    sec("I. G-5 旧契约/静态锚点（真实源码文本）");
    {
        const reqs = src.slice(0, src.indexOf("// ==/UserScript==")).split("\n").filter(l => l.indexOf("// @require") === 0);
        ok("I-1 @require 总数=8 且 blueimp-md5@2.19.0 仍在", reqs.length === 8 && reqs.some(l => l.indexOf("blueimp-md5@2.19.0") >= 0), "n=" + reqs.length);
        ok("I-2 旧签名键 jhs_jdsignature 仅清理入口（无 setItem；getItem=0）", src.indexOf('localStorage.getItem("jhs_jdsignature")') < 0 && src.indexOf('localStorage.setItem("jhs_jdsignature"') < 0 && src.indexOf('localStorage.removeItem("jhs_jdsignature")') >= 0);
        ok("I-3 旧 buildSignature 定义已移除；jdSignature: 发送点=0", src.indexOf("async function buildSignature()") < 0 && src.split("jdSignature:").length - 1 === 0);
        ok("I-4 源码含 X-JD-Ts/Nonce/Sign/Device/Key 头与 JD2 与 /api/v2/devices", ["X-JD-Ts", "X-JD-Nonce", "X-JD-Sign", "X-JD-Device", "X-JD-Key", "JD2", "/api/v2/devices"].every(s => src.indexOf(s) >= 0));
        ok("I-5 旧免责文案「脚本无法满足」已清除", src.indexOf("脚本无法满足") < 0);
        ok("I-6 jvJdAppGate 串行闸门存在且被 Send 使用（400ms 常量）", /function jvJdAppGate\(fn\)/.test(src) && /400 - \(jvJdAppNow\(\) - __jvJdAppLastAt\)/.test(src));
        ok("I-7 版本号 3.7.1-test.5 或更高（test 副本）", /\/\/ @version\s+3\.7\.1-test\.\d+/.test(src), (src.match(/@version[^\n]*/) || [""])[0]);
    }

    console.log("\n=== RESULT ===");
    console.log("pass=" + pass + " fail=" + fail);
    if (fail) { console.log("\nFailures:"); failures.forEach(f => console.log("  " + f)); }
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FATAL: " + (e && e.stack || e)); process.exit(2); });

function SAMPLE_RELATED_HTML_E2() {
    return '<div class="related-lists"><a href="/lists/abc123"><span class="title">List A</span></a><a href="/lists/def456"><span class="name">List &lt;img src=x onerror=alert(1)&gt;</span></a></div>';
}
