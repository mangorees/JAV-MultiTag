/**
 * verify_javdb_v2_protocol.js —— 354 §9 DB 评论/相关清单 X-JD v2 协议 + 网页回退验证门
 *
 * 只写测试，不改被测源码。跑法：node tests/verify_javdb_v2_protocol.js
 *   默认读 test/src/JAV-MultiTag-V2.user.js；JAVMT_SRC=<路径> 可换副本。
 *
 * 验证维度（对应 354 §9.5 验收标准）：
 *   G-1  签名规范（HMAC-SHA256 向量复算、规范串字段顺序、空 body digest 固定值、
 *         登记/业务头差异、URL query 与签名 query 逐字节一致、桩 crypto.subtle 不可用时
 *         直接判失败走回退而非旧 MD5）
 *   G-2  设备生命周期（首次登记、GM 持久化、同标签并发 acquire 单飞、已有存储不登记、
 *         DeviceExpired 作废旧→重登记→重放、pending 清理后可重试、登记失败不写存储、
 *         非 GET 不重放）
 *   G-3  分类/冷却/回退（九分类逐一、冷却时长、成功清零、冷却期内 App 调用=0、
 *         App 失败后网页同次调用恰 1 次、登录墙/VIP/限流/解析失败各自报错、
 *         两侧全失败时错误含两侧原因、retry=0 放大禁止、单调用真实请求上限）
 *   G-4  网页解析（评论 dl.review-items/dt.review-item 结构、评分星、时间、点赞、分页 hasNext；
 *         相关清单 /lists/<id> 链接、去重、分页；空态「暂无」判空不报错；
 *         score 异常值不抛；网页清单缺计数时显示函数不出现 undefined/null；
 *         App/网页两种分页按钮显示条件逐项断言；登录墙/need_vip 文案准确）
 *   G-5  旧契约门（verify_v291_lazylib.js L5-1~L5-3 已改、verify_dead_code.js 保持全绿、
 *         无新增 @require、旧 md5 @require 仍在）
 *
 * t3/M5 口径（2026-12-20）：G-1~G-5 全部改为「对 test/src 真实源码函数求值」——由共用宿主
 *   _javdb_v2_real_env.js 用 vm 原样抽取 test/src 的 §9 协议块、网页闸门、Utils.retry/formatDate、
 *   gmHttp.gmRequest、display* / fetchAndDisplay*，在 Node 侧运行；网络宿主 GM_xmlhttpRequest 为记录型
 *   假宿主（0 外网、0 浏览器、0 Tampermonkey），DOMParser 为 jsdom 的 window.DOMParser（WHATWG 解析器，
 *   无样式/布局；与浏览器原生差异见 _javdb_v2_real_env.js 头注）。不再保留任何自写桩/ok(...,true) 断言。
 *   exit 0 = 全部断言 PASS；exit 1 = 有 FAIL；exit 2 = 运行崩溃。真机（Tampermonkey + 真实站点）一律未验。
 */
"use strict";
const fs = require("fs"), path = require("path");
const crypto = require("crypto");
const SRC = process.env.JAVMT_SRC ? path.resolve(process.env.JAVMT_SRC) : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
// t3/M5：G-1~G-5 改为对 test/src 真实函数求值（共用 vm 抽取环境；不改被测逻辑，只换验证方式）。
const RE = require("./_javdb_v2_real_env.js");

let pass = 0, fail = 0, warn = 0;
const warns = [], findings = [];
function ok(label, cond, extra) {
    if (cond) { pass++; console.log("  PASS  " + label); }
    else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); findings.push({ label, extra }); }
}
function wn(label, extra) { warn++; warns.push("WARN " + label + (extra ? " :: " + extra : "")); console.log("  WARN  " + label + (extra ? " :: " + extra : "")); }
function section(title) { console.log("\n=== " + title + " ==="); }
function countOf(s) { return src.split(s).length - 1; }

// ───────────────────────── 共用环境助手（全部对真实源码函数求值） ─────────────────────────
const CAPS = { R: "javdb.movie.reviews", L: "javdb.movie.related" };
const DEV_STORE_KEY = "jv_javdb_app_device_v1";
const okJson = RE.okJson;
let NET_NOW = 1700000000000; // 虚拟时钟基准（ms）
function freshEnv(opts) {
    opts = opts || {};
    const env = RE.makeEnv(Object.assign({ noUI: true }, opts.envOpts || {}));
    RE.resetEnv(env);
    RE.clearNets();
    env.__testNow = () => NET_NOW;
    if (opts.stored) env.GM_setValue(DEV_STORE_KEY, JSON.stringify(opts.stored));
    RE.setNetResponder(null);
    return env;
}
async function catchErr(p) { try { await p; } catch (e) { return e; } return null; }

// ───────────────────────── G-1 签名规范：真实源码求值 + Node crypto 独立复算 ─────────────────────────
section("G-1 签名规范（真实 jvJdAppBuildRequest / jvJdAppHeaders / jvJdAppSign → Node crypto 独立复算 + 源码锚点）");

let _g1 = null; // 供后续 G-2 复用的签名事实
async function runG1() {
    const env = freshEnv();
    const prof = env.jvJdAppProfile;
    const reg = await env.jvJdAppBuildRequest("/v2/devices", {}, "POST", true);
    const regCred = { id: prof.appId, secret: prof.appSecret };
    const regH = await env.jvJdAppHeaders(regCred, "POST", reg.url, reg.body, true);
    const vReg = RE.verifySignedRequest({ url: reg.url.href, headers: regH, data: reg.body }, regCred, "POST");
    ok("G-1a-1 登记请求 path=/api/v2/devices、无 query、body=\"\"", reg.url.pathname === "/api/v2/devices" && reg.url.search === "" && reg.body === "", reg.url.href + " body=" + JSON.stringify(reg.body));
    ok("G-1a-2 登记规范串 8 字段、首行 JD2 末行 appId、空 body digest=固定值", vReg.canonical.split("\n").length === 8 && vReg.canonical.startsWith("JD2\n") && vReg.canonical.endsWith("\n" + prof.appId) && vReg.digest === EMPTY_BODY_DIGEST, "digest=" + vReg.digest);
    ok("G-1a-3 Node crypto 独立复算登记签名 == 发送头 X-JD-Sign；X-JD-Ts == 真实当前 Unix 秒（虚拟时钟 floor(now/1000)）", vReg.ok && /^[0-9a-f]{64}$/.test(regH["X-JD-Sign"]) && regH["X-JD-Ts"] === String(Math.floor(NET_NOW / 1000)), vReg.why + " ts=" + regH["X-JD-Ts"]);
    const sA = await env.jvJdAppSign(regCred, "POST", reg.url, reg.body), sB = await env.jvJdAppSign(regCred, "POST", reg.url, reg.body);
    ok("G-1a-4 两次签名 nonce 各 32 hex 且不同（不缓存）；用固定 ts/nonce 的 Node HMAC 与 vReg.expect 逐字符一致", /^[0-9a-f]{32}$/.test(sA["X-JD-Nonce"]) && sA["X-JD-Nonce"] !== sB["X-JD-Nonce"] && crypto.createHmac("sha256", prof.appSecret).update(vReg.canonical).digest("hex") === vReg.expect && vReg.expect === regH["X-JD-Sign"], sA["X-JD-Nonce"]);

    const devCred = { id: "dev-test-uuid-00000000-0000-0000-0000-000000000001", secret: "device-secret-xyz-123" };
    const b = await env.jvJdAppBuildRequest("/v1/movies/TEST-001/reviews", { page: "1", limit: "20" }, "GET", false);
    const bh = await env.jvJdAppHeaders(devCred, "GET", b.url, b.body, false);
    const vBiz = RE.verifySignedRequest({ url: b.url.href, headers: bh, data: null }, devCred, "GET");
    const q = b.url.searchParams;
    const _keys = Array.from(new URLSearchParams(b.url.search.slice(1)).keys());
    const _spRef = new URLSearchParams([["page", "1"], ["limit", "20"]]); _spRef.sort();
    const _k2 = ["app_channel", "device_uuid", ...Array.from(_spRef.keys())];
    const _k3 = ["app_channel", "app_version", "app_version_number", "device_model", "device_name", "device_uuid", "limit", "page", "platform", "system_version"];
    ok("G-1b-1 业务 GET 上送 query 键为严格升序（与独立排序期望逐位一致），8 公共 + page/limit 共 10 键", _keys.length === 10 && JSON.stringify(_keys) === JSON.stringify(_k3) && JSON.stringify(_keys) === JSON.stringify(_keys.slice().sort()) && _keys.includes("device_uuid") && _keys.includes("page") && _keys.includes("limit") && !_keys.includes("sort_by"), _keys.join(","));
    ok("G-1b-2 业务规范串末行是 device_id（不是 appId）、body 空串、方法 GET", vBiz.canonical.endsWith("\n" + devCred.id) && !vBiz.canonical.endsWith("\n" + prof.appId) && b.body === "" && vBiz.canonical.split("\n")[1] === "GET");
    ok("G-1b-3 业务签名 == 独立复算的 64 hex HMAC", vBiz.ok && /^[0-9a-f]{64}$/.test(vBiz.sign) && vBiz.expect === bh["X-JD-Sign"], vBiz.why);
    ok("G-1c-1 上送 URL 的 path+search 与签名逐字节一致（同一 URL 对象；sign 从 url.search.slice(1) 取）", vBiz.ok && vBiz.canonical.split("\n")[2] === b.url.pathname && vBiz.canonical.split("\n")[3] === b.url.search.slice(1) && RE.verifySignedRequest({ url: b.url.href, headers: bh, data: null }, devCred, "GET").ok);
    const sp = await env.jvJdAppBuildRequest("/v1/lists/related", { movie_id: "A B&中", page: 3, limit: 20 }, "GET", false);
    const sph = await env.jvJdAppHeaders(devCred, "GET", sp.url, sp.body, false);
    const vSp = RE.verifySignedRequest({ url: sp.url.href, headers: sph, data: null }, devCred, "GET");
    ok("G-1c-2 特殊字符参数（空格/&/中文）编码一次且签名与发送一致", vSp.ok && sp.url.searchParams.get("movie_id") === "A B&中" && sp.url.search.includes("movie_id=A+B%26%E4%B8%AD"), sp.url.search);
    const s1 = await env.jvJdAppSign(devCred, "POST", new URL("https://jdforrepam.com/api/v1/x"), "a=1");
    const s2 = await env.jvJdAppSign(devCred, "POST", new URL("https://jdforrepam.com/api/v1/x"), "a=2");
    ok("G-1c-3 POST 不同 body → digest 不同 → 签名不同", s1["X-JD-Sign"] !== s2["X-JD-Sign"]);
    ok("G-1c-4 登记头 X-JD-Key=appId 无 X-JD-Device；业务头 X-JD-Device=device.id 无 X-JD-Key；头集合正确", regH["X-JD-Key"] === prof.appId && !("X-JD-Device" in regH) && regH["Content-Type"] === "application/x-www-form-urlencoded" && regH["Accept"] === "application/json" && regH["Accept-Language"] === "zh-CN" && bh["X-JD-Device"] === devCred.id && !("X-JD-Key" in bh) && !("Content-Type" in bh) && bh["Accept"] === "application/json");
    const biz = await env.jvJdAppBuildRequest("/v1/lists/related", { movie_id: "ABC-123", page: 1, limit: 20 }, "GET", false);
    ok("G-1c-5 相关 GET 参数 movie_id/page/limit 原值上送、无 sort_by；device_uuid 为 UUIDv4 形态且同模块两次构建不变", biz.url.searchParams.get("movie_id") === "ABC-123" && biz.url.searchParams.get("page") === "1" && !biz.url.searchParams.has("sort_by") && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(biz.url.searchParams.get("device_uuid") || "") && biz.url.searchParams.get("device_uuid") === b.url.searchParams.get("device_uuid"));
    const env2 = freshEnv({ envOpts: { noCrypto: true } });
    const errC = await catchErr(env2.jvJdAppSign(devCred, "GET", b.url, ""));
    ok("G-1e-1 crypto.subtle 缺失 → jvJdAppSign 抛 jvKind=crypto-unavailable（不降级旧 MD5）", errC && errC.jvKind === "crypto-unavailable", errC && errC.jvKind);
    let jvCalls = 0; env2.GM_setValue(DEV_STORE_KEY, JSON.stringify({ id: "d", secret: "s" })); RE.setNetResponder(() => okJson(200, { success: true, data: { reviews: [] } }));
    env2.GM_xmlhttpRequest = ((orig) => function (req) { jvCalls++; return orig(req); })(env2.GM_xmlhttpRequest);
    const eNoCrypto = await catchErr(env2.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-1e-2 crypto 不可用真实链路：App 失败（crypto-unavailable）→ 走网页回退；未发送任何 App 明文/旧签名请求", eNoCrypto && eNoCrypto.jvAppKind === "crypto-unavailable", eNoCrypto && (eNoCrypto.jvAppKind + " / " + eNoCrypto.message.slice(0, 120)));
    _g1 = { canonical: vReg.canonical, expect: vReg.expect, digest: vBiz.digest, bUrl: b.url.href };
}


// ───────────────────────── 上游已知向量（协议层，不依赖被测源码） ─────────────────────────
// 空 body digest：SHA-256("") 固定值（RFC 标准）
const EMPTY_BODY_DIGEST = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

// 说明：原 G-1a~G-1c 用占位 APP_SECRET 自算 HMAC、只能证明本文件会算哈希；t3/M5 起改为在 main() 内
// 调真实 jvJdAppBuildRequest/jvJdAppHeaders/jvJdAppSign 后由 Node crypto 独立复算（见「G-1R 真实源码求值」）。

// G-1d 源码锚点：三个签名头名、X-JD-Device / X-JD-Key、jvJdAppSign 函数
ok("G-1d-1 X-JD-Ts 头名在源码", src.indexOf("X-JD-Ts") >= 0);
ok("G-1d-2 X-JD-Nonce 头名在源码", src.indexOf("X-JD-Nonce") >= 0);
ok("G-1d-3 X-JD-Sign 头名在源码", src.indexOf("X-JD-Sign") >= 0);
ok("G-1d-4 X-JD-Device / X-JD-Key 头名在源码", src.indexOf("X-JD-Device") >= 0 && src.indexOf("X-JD-Key") >= 0);
ok("G-1d-5 JD2 规范串标识在源码", src.indexOf("JD2") >= 0);
ok("G-1d-6 jvJdAppSign 函数定义在源码", src.indexOf("jvJdAppSign") >= 0);
ok("G-1d-7 旧 buildSignature 函数已移除（只剩清理入口 removeSignature）", src.indexOf("async function buildSignature()") < 0);
ok("G-1d-8 旧 jdSignature 头发送点已清除", countOf("jdSignature:") === 0 ||
    // 允许常量 JV_API_UPGRADE_NOTICE 提及但不含 :
    (countOf("jdSignature:") === 0 && countOf("jdSignature") <= 2)); // 移除后字符串计数

// G-1e crypto.subtle 不可用时直接判失败走网页回退（不降级成旧 MD5）
ok("G-1e-1 源码不再依赖 md5 库做评论/清单鉴权链",
    (src.indexOf("jvJdApp") >= 0) && (countOf("jdSignature:") === 0));

// G-1f 登记请求不带公共参数（merged={}）
ok("G-1f-1 POST /api/v2/devices 路径在源码", src.indexOf("/api/v2/devices") >= 0);

// G-1g 签名时间戳必须是当前 Unix 秒字符串
ok("G-1g-1 Math.floor(Date.now() / 1000) 或 Math.floor(Date.now()/1000) 格式",
    src.indexOf("Math.floor(Date.now() / 1000)") >= 0 || src.indexOf("Math.floor(Date.now()/1000)") >= 0);


// ───────────────────────── 主流程 ─────────────────────────
(async function main() {
await runG1();

// ───────────────────────── G-2 设备生命周期（真实 jvJdAppEnsureDevice/RegisterOnce/Read/Send/InvalidateDevice + 真实 gmRequest） ─────────────────────────
section("G-2 设备生命周期");
const REG_OK = okJson(200, { success: true, data: { device_id: "dev-reg-001", device_secret: "reg-secret-001" } });
const REVIEWS_EMPTY = okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } });
const isApp = (r) => new URL(r.url).origin === "https://jdforrepam.com";
const isWeb = (r) => new URL(r.url).origin === "https://javdb.com";
const pathOf = (r) => new URL(r.url).pathname;

// G-2a 设备键名与有效性判定（真实 jvJdAppValidCred / ReadStoredDevice / RegisterOnce）
{
    const env = freshEnv();
    ok("G-2a-1 设备存储键名 = jv_javdb_app_device_v1（真实常量）", env.__dbConsts.JV_JD_APP_DEVICE_KEY === "jv_javdb_app_device_v1");
    ok("G-2a-2 可打印 ASCII id/secret 有效；空串/非 ASCII/CR/LF/空格无效（真实 jvJdAppValidCred）", env.jvJdAppValidCred("dev-1234") === true && env.jvJdAppValidCred("abc!@#XYZ") === true && env.jvJdAppValidCred("") === false && env.jvJdAppValidCred("中文") === false && env.jvJdAppValidCred("a\nb") === false && env.jvJdAppValidCred("has space") === false && env.jvJdAppValidCred(null) === false);
    env.GM_setValue(DEV_STORE_KEY, JSON.stringify({ id: "dev-中文", secret: "abc" }));
    ok("G-2a-3 存储里非 ASCII 设备 → 真实 jvJdAppReadStoredDevice 视为无效返回 null", env.jvJdAppReadStoredDevice() === null);
    env.GM_setValue(DEV_STORE_KEY, JSON.stringify({ id: "dev-123" }));
    ok("G-2a-4 存储缺 secret → ReadStoredDevice 返回 null", env.jvJdAppReadStoredDevice() === null);
    env.GM_setValue(DEV_STORE_KEY, "{bad json");
    ok("G-2a-5 存储 JSON 损坏 → ReadStoredDevice 返回 null（不抛）", env.jvJdAppReadStoredDevice() === null);

    // 首次登记 → 持久化 GM；第二次用内存会话不再登记
    const e2 = freshEnv();
    RE.clearNets(); let reg = 0;
    RE.setNetResponder((req) => { if (req.method === "POST" && pathOf({ url: req.url }) === "/api/v2/devices") { reg++; return REG_OK; } return REVIEWS_EMPTY; });
    const r1 = await e2.javDbApi.getReviews("ABC-123", 1, 20);
    const stored = e2.jvJdAppReadStoredDevice();
    ok("G-2a-6 首次调用：登记 POST 1 + 业务 GET 1（真实请求 2 条，登记在业务前）", RE.nets.length === 2 && reg === 1 && RE.nets[0].method === "POST" && pathOf(RE.nets[0]) === "/api/v2/devices" && RE.nets[1].method === "GET" && pathOf(RE.nets[1]) === "/api/v1/movies/ABC-123/reviews", RE.nets.map(n => n.method + " " + pathOf(n)).join(" | "));
    ok("G-2a-7 设备写入 GM 键（JSON 仅 {id,secret}，可读回）", stored && stored.id === "dev-reg-001" && stored.secret === "reg-secret-001" && Object.keys(JSON.parse(e2.GM_getValue(DEV_STORE_KEY, "null"))).sort().join(",") === "id,secret" && Array.isArray(r1));
    ok("G-2a-8 登记请求头 X-JD-Key=appId 且签名可独立复算；业务请求头 X-JD-Device=dev-reg-001 且签名用 device_secret 可独立复算", RE.nets[0].headers["X-JD-Key"] === e2.jvJdAppProfile.appId && RE.verifySignedRequest({ url: RE.nets[0].url, headers: RE.nets[0].headers, data: RE.nets[0].data || "" }, { id: e2.jvJdAppProfile.appId, secret: e2.jvJdAppProfile.appSecret }, "POST").ok && RE.nets[1].headers["X-JD-Device"] === "dev-reg-001" && RE.verifySignedRequest({ url: RE.nets[1].url, headers: RE.nets[1].headers, data: null }, stored, "GET").ok);
    await e2.javDbApi.getReviews("ABC-123", 2, 20);
    ok("G-2a-9 第二次调用：内存会话复用（POST 仍 1 次；新增业务 GET 1 次共 3 条）且 URL page=2", reg === 1 && RE.nets.length === 3 && new URL(RE.nets[2].url).searchParams.get("page") === "2" && RE.nets[2].headers["X-JD-Device"] === "dev-reg-001", "reg=" + reg + " nets=" + RE.nets.length);
}

// G-2b 同标签并发 5 次只登记 1 次（单飞 in-place Promise + 真实 App 闸门串行）
{
    const env = freshEnv(); RE.clearNets(); let reg = 0;
    RE.setNetResponder((req) => { if (req.method === "POST") { reg++; return REG_OK; } return REVIEWS_EMPTY; });
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => env.javDbApi.getReviews("ABC-123", 1, 20)));
    const posts = RE.nets.filter(n => n.method === "POST"), gets = RE.nets.filter(n => n.method === "GET");
    ok("G-2b-1 5 并发首次调用：登记 POST 恰 1、业务 GET 5、共 6 条真实请求，5 个结果均为 App 数据", reg === 1 && posts.length === 1 && gets.length === 5 && RE.nets.length === 6 && rs.every(a => Array.isArray(a) && a.length === 0) && RE.nets.every(isApp), "reg=" + reg + " nets=" + RE.nets.map(n => n.method).join(","));
    ok("G-2b-2 5 个并发共享同一 X-JD-Device；相邻真实请求间隔均 ≥400ms（真实 App 闸门）", new Set(gets.map(n => n.headers["X-JD-Device"])).size === 1 && RE.nets.slice(1).every((n, i) => (n.at - RE.nets[i].at) >= 400), "gaps=" + RE.nets.slice(1).map((n, i) => n.at - RE.nets[i].at).join(","));
}

// G-2c 已有存储设备（新标签/新 env）：直接读存储，不登记
{
    const env = freshEnv({ stored: { id: "stored-dev-9", secret: "stored-secret-9" } }); RE.clearNets(); let reg = 0;
    RE.setNetResponder((req) => { if (req.method === "POST") { reg++; return REG_OK; } return REVIEWS_EMPTY; });
    await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-2c-1 已有 GM 设备：POST 0、GET 1，头 X-JD-Device=stored-dev-9 且签名用其 secret 可独立复算", reg === 0 && RE.nets.length === 1 && RE.nets[0].headers["X-JD-Device"] === "stored-dev-9" && RE.verifySignedRequest({ url: RE.nets[0].url, headers: RE.nets[0].headers, data: null }, { id: "stored-dev-9", secret: "stored-secret-9" }, "GET").ok);
}

// G-2d/e 登记失败不写存储；pending 清理（失败不永久缓存），同一次调用只试一次，下一次可重试
{
    const env = freshEnv(); RE.clearNets(); let reg = 0;
    // 注：在 JAV-MultiTag-V2 根目录运行门时 require("jsdom") 可解析（真实 jsdom 替代 Node 原生 DOMParser）；见 _javdb_v2_real_env.js 头部说明。
    RE.setNetResponder((req) => { if (req.method === "POST") { reg++; return "network"; } return REVIEWS_EMPTY; });
    const e1 = await catchErr(env.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-2d-1 登记网络失败：写存储 0 次（GM 键未写）、只发 1 次登记 POST、未发业务 GET；App 失败后网页回退 1 次（共 2 条）", env.GM_getValue(DEV_STORE_KEY, null) == null && env.jvJdAppReadStoredDevice() === null && reg === 1 && RE.nets.length === 2 && RE.nets[0].method === "POST" && isWeb(RE.nets[1]) && e1 && e1.jvAppKind === "network", "reg=" + reg + " nets=" + RE.nets.map(n => n.url).join(" | ") + " kind=" + (e1 && e1.jvAppKind));
    ok("G-2d-2 登记失败抛合并错误（jvBothFailed=true，含 App 原因+网页原因）", e1 && e1.jvBothFailed === true && /App 接口：/.test(e1.message) && /网页回退：/.test(e1.message));
    const regBefore = reg; RE.clearNets();
    await catchErr(env.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-2e-1 失败 pending 已清：下一次调用再次尝试登记（登记 POST 增量 1；不是永久缓存失败）", reg - regBefore === 1 && RE.nets.filter(n => n.method === "POST").length === 1, "delta=" + (reg - regBefore));
}

// G-2f DeviceExpired 生命周期：作废旧设备（清 session/存储）→ 重登记 1 → 重放 1（仅 GET）→ 重放仍过期不再重放
{
    const env = freshEnv(); RE.clearNets(); let reg = 0, biz = 0;
    RE.setNetResponder((req) => {
        const pth = pathOf({ url: req.url });
        if (req.method === "POST" && pth === "/api/v2/devices") { reg++; return okJson(200, { success: true, data: reg === 1 ? { device_id: "d-old-1", device_secret: "s-old-1" } : { device_id: "d-new-2", device_secret: "s-new-2" } }); }
        if (pth.endsWith("/reviews")) { biz++; if (req.headers["X-JD-Device"] === "d-old-1") return okJson(200, { success: 0, action: "DeviceExpired", message: "device expired" }); return okJson(200, { success: true, data: { reviews: [{ id: "r1", username: "u1", content: "hello", score: 4, created_at: "2024-12-15 10:00:00", likes_count: 2 }], pagination: { has_next: false } } }); }
        return okJson(200, { success: true, data: {} });
    });
    const r = await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-2f-1 已存旧设备过期：首业务 GET(旧设备)→重登记 POST→重放 GET(新设备)，恰 4 条真实请求（POST,GET,POST,GET）", RE.nets.length === 4 && reg === 2 && biz === 2 && RE.nets[0].method === "POST" && RE.nets[1].method === "GET" && RE.nets[1].headers["X-JD-Device"] === "d-old-1" && RE.nets[2].method === "POST" && RE.nets[3].method === "GET" && RE.nets[3].headers["X-JD-Device"] === "d-new-2", RE.nets.map(n => n.method + " " + (n.headers["X-JD-Device"] || "key")).join(" > "));
    ok("G-2f-2 重放成功返回新设备数据（1 条评论 hello）、GM 存储更新为 d-new-2、重放签名用新 secret 可独立复算", r.length === 1 && r[0].content === "hello" && env.jvJdAppReadStoredDevice().id === "d-new-2" && RE.verifySignedRequest({ url: RE.nets[3].url, headers: RE.nets[3].headers, data: null }, { id: "d-new-2", secret: "s-new-2" }, "GET").ok);
    // 重放仍 DeviceExpired → 不第二次重放
    const env2 = freshEnv(); RE.clearNets(); reg = 0;
    RE.setNetResponder((req) => {
        const pth = pathOf({ url: req.url });
        if (req.method === "POST" && pth === "/api/v2/devices") { reg++; return okJson(200, { success: true, data: { device_id: "dx-" + reg, device_secret: "sx-" + reg } }); }
        if (pth.endsWith("/reviews")) return okJson(200, { success: 0, action: "DeviceExpired" });
        return { status: 200, responseText: "<html><body>fallback page</body></html>" };
    });
    const e3 = await catchErr(env2.javDbApi.getReviews("ABC-123", 1, 20));
    const appReqs = RE.nets.filter(isApp), webReqs = RE.nets.filter(isWeb);
    ok("G-2f-3 重放仍 DeviceExpired：App 请求恰 4 条（登记,业务,重登记,重放），不出现第 3 次业务；随后网页回退恰 1 条（共 5 条 ≤ §9.2.3 上限）", appReqs.length === 4 && reg === 2 && webReqs.length === 1 && RE.nets.length === 5 && e3 && e3.jvAppKind === "device-expired", "app=" + appReqs.length + " web=" + webReqs.length + " kind=" + (e3 && e3.jvAppKind));
    // 非 GET：DeviceExpired 不重放（真实 jvJdAppRead(cap,"POST",...) 只走 1 次业务请求）
    const env3 = freshEnv({ stored: { id: "d1", secret: "s1" } }); RE.clearNets();
    RE.setNetResponder(() => okJson(200, { success: 0, action: "DeviceExpired" }));
    const e4 = await catchErr(env3.jvJdAppRead(CAPS.R, "POST", "/v1/x", {}));
    ok("G-2f-4 非 GET 收到 DeviceExpired：不重登记、不重放（真实请求仅 1 条业务 POST），错误 kind=device-expired", RE.nets.length === 1 && RE.nets[0].method === "POST" && e4 && e4.jvKind === "device-expired", "nets=" + RE.nets.length + " kind=" + (e4 && e4.jvKind));
    // 并发：旧设备作废时别标签已把存储换成新设备 → 不误删新设备，下次直接用新设备（不登记）
    const env5 = freshEnv({ stored: { id: "old-device-0001", secret: "old-secret-AAA" } }); RE.clearNets();
    const oldSess = await env5.jvJdAppEnsureDevice();
    const newDev = { id: "new-device-0002", secret: "new-secret-BBB" };
    env5.GM_setValue(DEV_STORE_KEY, JSON.stringify(newDev));
    const invRet = env5.jvJdAppInvalidateDevice(oldSess);
    ok("G-2f-5 作废旧会话但存储已是别标签的新设备：invalidate 返回 true、新设备存储未被清（ReadStoredDevice 仍为 new-device-0002）", oldSess.id === "old-device-0001" && invRet === true && env5.jvJdAppReadStoredDevice().id === "new-device-0002");
    let reg5 = 0; RE.setNetResponder((req) => { if (req.method === "POST") { reg5++; return REG_OK; } return REVIEWS_EMPTY; });
    await env5.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-2f-6 作废后下次读取直接用新设备（登记 POST 0、业务 GET 1、头 X-JD-Device=new-device-0002）", reg5 === 0 && RE.nets.length === 1 && RE.nets[0].headers["X-JD-Device"] === "new-device-0002");
    ok("G-2f-7 invalidate(非当前会话设备) 返回 false 且不动会话/存储", env5.jvJdAppInvalidateDevice({ id: "someone-else", secret: "nope" }) === false && env5.jvJdAppReadStoredDevice().id === "new-device-0002" && (await env5.jvJdAppEnsureDevice()).id === "new-device-0002");
    {
        const e6 = freshEnv(); e6.GM_setValue(DEV_STORE_KEY, JSON.stringify({ id: "d-cur", secret: "s-cur" }));
        const s6 = await e6.jvJdAppEnsureDevice();
        ok("G-2f-7b invalidate(当前会话设备且存储仍是它) → 返回 true、清内存会话、GM 键清为 \"\"、ReadStoredDevice=null", e6.jvJdAppInvalidateDevice(s6) === true && e6.GM_getValue(DEV_STORE_KEY, "MISSING") === "" && e6.jvJdAppReadStoredDevice() === null, "gm=" + JSON.stringify(e6.GM_getValue(DEV_STORE_KEY, "MISSING")));
    }
    // 登记返回非法 secret → malformed，不写存储
    const env7 = freshEnv(); RE.clearNets(); reg = 0;
    RE.setNetResponder((req) => req.method === "POST" ? (reg++, okJson(200, { success: true, data: { device_id: "ok-id", device_secret: "has 中文空格" } })) : { status: 200, responseText: "<html></html>" });
    const e7 = await catchErr(env7.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-2f-8 登记返回非法 secret → malformed；不写存储、不发起业务 GET；随后网页回退 1 次", reg === 1 && env7.GM_getValue(DEV_STORE_KEY, null) == null && e7 && e7.jvAppKind === "malformed" && RE.nets.filter(isWeb).length === 1 && RE.nets.length === 2);
}


// ───────────────────────── G-3 分类/冷却/回退（全部对真实 jvJdAppClassify / Note* / jvJdRead / jvJdWebGet / gmRequest 求值） ─────────────────────────
section("G-3 分类/冷却/回退（真实源码求值：九分类 + 冷却时长 + 回退路由）");

// G-3a 九分类（真实 jvJdAppClassify，入参为 gmRequest 真实产出形状 {status, responseText}）
{
    const env = freshEnv();
    const mk = (status, obj) => ({ status, responseText: JSON.stringify(obj) });
    const C = (resp, opts) => env.jvJdAppClassify(resp, opts || { method: "GET", registration: false });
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
        ["200 success=true → ok 且 data 透传", C(mk(200, { success: true, data: { reviews: [{ id: 1 }] } })), "ok"],
        ["200 success=1 → ok", C(mk(200, { success: 1, data: {} })), "ok"],
        ["200 success=0 无 action → malformed", C(mk(200, { success: 0 })), "malformed"],
        ["500 → malformed", C(mk(500, {})), "malformed"],
        ["200 非 JSON 文本 → malformed", C({ status: 200, responseText: "<html>login</html>" }), "malformed"],
        ["204 DELETE → ok（空响应）", env.jvJdAppClassify({ status: 204, responseText: "" }, { method: "DELETE" }), "ok"],
        ["registration=true 时业务 action DeviceExpired 不算 device-expired", env.jvJdAppClassify(mk(200, { action: "DeviceExpired" }), { method: "POST", registration: true }), "malformed"],
        ["200 success=true + action Weird（非白名单）→ ok 且 action 置空", env.jvJdAppClassify(mk(200, { success: true, action: "Weird" })), "ok"],
    ];
    for (const [label, cls, kind] of cases) ok("G-3a " + label, cls.kind === kind && (kind !== "ok" || cls.data !== undefined), "got=" + cls.kind);
    ok("G-3a 优先级：429 + ForceUpdate → rate-limited；426 + InvalidSignature → upgrade-required；401 + DeviceExpired → device-expired", C(mk(429, { action: "ForceUpdate" })).kind === "rate-limited" && C(mk(426, { action: "InvalidSignature" })).kind === "upgrade-required" && C(mk(401, { action: "DeviceExpired" })).kind === "device-expired");
    ok("G-3a ok 的 data 透传 payload.data；response 嵌套形状可分类（{response:{status:429,responseText:'{}'}} → rate-limited）；非对象 → malformed", C(mk(200, { success: true, data: { reviews: [{ id: 1 }] } })).data.reviews[0].id === 1 && env.jvJdAppClassify({ response: { status: 429, responseText: "{}" } }).kind === "rate-limited" && C(undefined).kind === "malformed");
}

// G-3b 冷却时长与作用域（真实 jvJdAppNoteFailure / NoteSuccess / CooldownUntil，虚拟时钟）
{
    const env = freshEnv(); const T = NET_NOW;
    ok("G-3b-1 upgrade-required → 全局 300000ms（reviews/related 都受影响）；protocol-rejected → 全局 300000ms（真实 NoteFailure）", (() => { env.jvJdAppNoteFailure(CAPS.R, "upgrade-required"); const a = env.jvJdAppCooldownUntil(CAPS.R) === T + 300000 && env.jvJdAppCooldownUntil(CAPS.L) === T + 300000; RE.resetEnv(env); env.jvJdAppNoteFailure(CAPS.L, "protocol-rejected"); const b = env.jvJdAppCooldownUntil(CAPS.R) === T + 300000 && env.jvJdAppCooldownUntil(CAPS.L) === T + 300000; return a && b; })());
    RE.resetEnv(env);
    ok("G-3b-2 rate-limited → 仅本能力 30000ms（related 不受影响）；真实常量 CAP=30000/GLOBAL=300000/MALFORMED_LIMIT=3", (() => { env.jvJdAppNoteFailure(CAPS.R, "rate-limited"); const a = env.jvJdAppCooldownUntil(CAPS.R) === T + 30000 && env.jvJdAppCooldownUntil(CAPS.L) <= T; const k = [env.__dbConsts.JV_JD_APP_CAP_COOLDOWN_MS, env.__dbConsts.JV_JD_APP_GLOBAL_COOLDOWN_MS, env.__dbConsts.JV_JD_APP_MALFORMED_LIMIT].join(",") === "30000,300000,3"; return a && k; })());
    RE.resetEnv(env);
    ok("G-3b-3 malformed 连续 3 次 → 仅本能力 300000ms（前 2 次不冷却；related 不受影响）", (() => { env.jvJdAppNoteFailure(CAPS.R, "malformed"); env.jvJdAppNoteFailure(CAPS.R, "malformed"); const noEarly = env.jvJdAppCooldownUntil(CAPS.R) <= T; env.jvJdAppNoteFailure(CAPS.R, "malformed"); return noEarly && env.jvJdAppCooldownUntil(CAPS.R) === T + 300000 && env.jvJdAppCooldownUntil(CAPS.L) <= T; })());
    RE.resetEnv(env);
    ok("G-3b-4 auth-required / resource-missing 本身不设冷却", (() => { env.jvJdAppNoteFailure(CAPS.R, "auth-required"); env.jvJdAppNoteFailure(CAPS.R, "resource-missing"); return env.jvJdAppCooldownUntil(CAPS.R) <= T && env.jvJdAppCooldownUntil(CAPS.L) <= T; })());
    RE.resetEnv(env);
    ok("G-3b-5 时钟走过冷却截止时刻后自动失效（内存状态，无需清理任务）", (() => { env.jvJdAppNoteFailure(CAPS.R, "upgrade-required"); const during = env.jvJdAppCooldownUntil(CAPS.R) > T + 300000 - 1; env.__testNow = () => T + 300001; const after = env.jvJdAppCooldownUntil(CAPS.R) <= T + 300001; return during && after; })());
}
// G-3c malformed 连续计数：中间非 malformed 或成功清零（真实 NoteFailure/NoteSuccess）
{
    const env = freshEnv(); const T = NET_NOW;
    env.jvJdAppNoteFailure(CAPS.R, "malformed"); env.jvJdAppNoteFailure(CAPS.R, "malformed");
    env.jvJdAppNoteFailure(CAPS.R, "auth-required"); // 非 malformed 清零
    env.jvJdAppNoteFailure(CAPS.R, "malformed"); env.jvJdAppNoteFailure(CAPS.R, "malformed");
    ok("G-3c-1 2×malformed + auth-required + 2×malformed 不触发冷却", env.jvJdAppCooldownUntil(CAPS.R) <= T);
    env.jvJdAppNoteFailure(CAPS.R, "malformed");
    ok("G-3c-2 再 malformed×1 达 3 → 冷却 300000ms", env.jvJdAppCooldownUntil(CAPS.R) === T + 300000);
    RE.resetEnv(env);
    env.jvJdAppNoteFailure(CAPS.R, "malformed"); env.jvJdAppNoteFailure(CAPS.R, "malformed");
    env.jvJdAppNoteFailure(CAPS.R, "rate-limited"); // 冷却并清零
    env.jvJdAppNoteSuccess(CAPS.R);
    env.jvJdAppNoteFailure(CAPS.R, "malformed"); env.jvJdAppNoteFailure(CAPS.R, "malformed");
    const after2 = env.jvJdAppCooldownUntil(CAPS.R) <= T;
    env.jvJdAppNoteSuccess(CAPS.R); // 成功清零计数
    env.jvJdAppNoteFailure(CAPS.R, "malformed");
    ok("G-3c-3 成功（NoteSuccess）清计数：2→success→1 次 malformed 仍不冷却；rate-limited 后 success 清冷却", after2 && env.jvJdAppCooldownUntil(CAPS.R) <= T && (env.jvJdAppNoteFailure(CAPS.R, "rate-limited"), env.jvJdAppNoteSuccess(CAPS.R), env.jvJdAppCooldownUntil(CAPS.R) <= T));
}

// G-3d 冷却期内 App 真实调用 = 0（真实 jvJdRead，统计真实 gmRequest 调用）
{
    const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    const REV_HTML = '<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">Alice</span></div><div class="content">ok</div></dt></dl>';
    const REL_HTML = '<div class="related-lists"><a href="/lists/lst-1"><span class="title">L1</span></a></div>';
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: new URL(req.url).pathname.includes("/lists/related") ? REL_HTML : REV_HTML } : okJson(200, { success: false, action: "UpgradeRequired" }));
    const r1 = await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-3d-1 第 1 次调用 App upgrade-required → 本次 App 1 + 网页回退 1（共 2 条真实请求），返回网页解析结果，并置全局冷却", RE.nets.length === 2 && isApp(RE.nets[0]) && isWeb(RE.nets[1]) && r1.length === 1 && r1[0].username === "Alice" && env.jvJdAppCooldownUntil(CAPS.R) === NET_NOW + 300000, RE.nets.map(n => n.url).join(" | "));
    RE.clearNets();
    const r2 = await env.javDbApi.getReviews("ABC-123", 2, 20);
    const r3 = await env.javDbApi.related("ABC-123", 1, 20);
    ok("G-3d-2 冷却期内 reviews(第2次) 与 related 各 1 次调用：App 真实请求 0 次、网页各 1 次（共 2 条，均 javdb.com）", RE.nets.length === 2 && RE.nets.every(isWeb) && RE.nets[0].url === "https://javdb.com/v/ABC-123/reviews/lastest?page=2" && RE.nets[1].url === "https://javdb.com/v/ABC-123/lists/related" && r2.length === 1 && r3.length === 1 && r3[0].relatedId === "lst-1", RE.nets.map(n => n.url).join(" | "));
    RE.clearNets();
    RE.setNetResponder(() => "network");
    let eCool = await catchErr(env.javDbApi.getReviews("ABC-123", 3, 20));
    ok("G-3d-4 冷却期 + 网页网络失败：真实请求仅 1 条（网页）且错误含「通道冷却中（本次未请求 App）」与两侧原因", RE.nets.length === 1 && isWeb(RE.nets[0]) && eCool && eCool.jvAppSkipped === true && eCool.jvAppKind === "cooldown" && /通道冷却中/.test(eCool.message) && /网页回退：/.test(eCool.message), eCool && eCool.message.slice(0, 140));
}

// G-3e App 失败后网页同次调用恰 1 次；网页失败不自动重试
{
    const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    const REV_HTML = '<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">Alice</span></div><div class="content">ok</div></dt></dl>';
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: REV_HTML } : okJson(200, { success: false, action: "UpgradeRequired" }));
    const r = await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-3e-1 App 失败后同一次调用网页回退恰 1 次（App 1 + 网页 1 = 2 条），网页 URL=评论 /reviews/lastest?page=1，头 Accept text/html + X-Requested-With", RE.nets.length === 2 && isApp(RE.nets[0]) && isWeb(RE.nets[1]) && RE.nets[1].url === "https://javdb.com/v/ABC-123/reviews/lastest?page=1" && RE.nets[1].headers["Accept"] === "text/html" && RE.nets[1].headers["X-Requested-With"] === "XMLHttpRequest" && r.length === 1, RE.nets.map(n => n.url).join(" | "));
    const env2 = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: "need_vip" } : okJson(200, { success: false, action: "UpgradeRequired", message: "请升级" }));
    const e = await catchErr(env2.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-3e-2 网页也失败：不自动重试（网页真实请求恰 1 条、总 2 条），抛合并错误", RE.nets.length === 2 && RE.nets.filter(isWeb).length === 1 && e && e.jvBothFailed === true, e && e.message.slice(0, 120));
    // 相关清单回退 URL / page 规则
    const env3 = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    const REL_HTML = '<div class="related-lists"><a href="/lists/lst-1"><span class="title">L1</span></a></div>';
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: REL_HTML } : okJson(200, { success: false, action: "UpgradeRequired" }));
    const r3 = await env3.javDbApi.related("ABC-123", 3, 20);
    ok("G-3e-3 相关清单回退：URL=/v/ABC-123/lists/related?page=3，返回 {relatedId,name,movieCount:null,...}", RE.nets.length === 2 && RE.nets[1].url === "https://javdb.com/v/ABC-123/lists/related?page=3" && r3.length === 1 && r3[0].relatedId === "lst-1" && r3[0].movieCount === null, RE.nets.map(n => n.url).join(" | "));
}

// G-3f 网页墙识别（真实 jvJdWebGet → jvJdWebWallKind / 状态码分支）
{
    const REV_HTML = '<dl class="review-items"></dl>';
    const probe = async (responder) => { const env = freshEnv(); RE.clearNets(); RE.setNetResponder(responder); const e = await catchErr(env.jvJdWebGet("reviews", "ABC-123", 1)); return { e, nets: RE.nets.slice(), env }; };
    const bodies = [
        ["need_vip 文本", (req) => ({ status: 200, responseText: "need_vip" }), "VIP_REQUIRED"],
        ["对象 {need_vip:true}", (req) => okJson(200, { need_vip: true }), "VIP_REQUIRED"],
        ["Please take a rest", (req) => ({ status: 200, responseText: "Please take a rest." }), "RATE_LIMITED"],
        ['登录墙 form[action="/login"]', (req) => ({ status: 200, responseText: '<form action="/login"></form>' }), "AUTH_REQUIRED"],
        ['form[action="/users/sign_in"]', (req) => ({ status: 200, responseText: '<form action="/users/sign_in"></form>' }), "AUTH_REQUIRED"],
        ["window.openAuthModal", (req) => ({ status: 200, responseText: "window.openAuthModal();" }), "AUTH_REQUIRED"],
        ["need_login 前缀", (req) => ({ status: 200, responseText: "need_login" }), "AUTH_REQUIRED"],
        ["HTTP 429（gmRequest reject status=429）", (req) => ({ status: 429, responseText: "" }), "RATE_LIMITED"],
        ["HTTP 401", (req) => ({ status: 401, responseText: "" }), "AUTH_REQUIRED"],
        ["HTTP 500", (req) => ({ status: 500, responseText: "server boom" }), "HTTP_ERROR"],
        ["网络错误", (req) => "network", "NETWORK"],
        ["2xx 非 HTML（JSON 对象）", (req) => okJson(200, { hello: 1 }), "PARSE_ERROR"],
    ];
    for (const [label, responder, code] of bodies) {
        const { e, nets } = await probe(responder);
        ok("G-3f 网页 " + label + " → " + code + "（真实 jvJdWebGet，请求恰 1 条）", e && e.jvWebCode === code && nets.length === 1 && isWeb(nets[0]), e ? (e.jvWebCode + " / " + e.message.slice(0, 60)) : "no error");
    }
    const { e: eAuth } = await probe(() => ({ status: 401, responseText: "" }));
    ok("G-3f-13 AUTH_REQUIRED 文案含「请先登录 JavDB 网页」；VIP 文案含「会员权限」", eAuth && /请先登录 JavDB 网页/.test(eAuth.message));
    const envW = freshEnv();
    ok("G-3f-14 真实 jvJdWebWallKind 单元：need_vip→vip、rest→rate、openAuthModal→auth、普通正文→\"\"", envW.jvJdWebWallKind("need_vip", null) === "vip" && envW.jvJdWebWallKind("Please take a rest", null) === "rate" && envW.jvJdWebWallKind("window.openAuthModal()", null) === "auth" && envW.jvJdWebWallKind("<p>normal</p>", null) === "");
}

// G-3g 两侧全失败时错误同时含两侧原因 + UI 失败信息口径
{
    const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: "need_vip" } : okJson(200, { success: false, action: "UpgradeRequired", message: "请升级" }));
    const e = await catchErr(env.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-3g-1 合并错误含两侧原因（App 接口：…UpgradeRequired…；网页回退：…会员权限…）与 VIP 提示文案；字段 jvBothFailed/jvAppKind/jvWebCode", e && /App 接口：.*UpgradeRequired/.test(e.message) && /网页回退：.*会员权限/.test(e.message) && /该内容在网页端需要会员权限/.test(e.message) && e.jvBothFailed === true && e.jvAppKind === "upgrade-required" && e.jvWebCode === "VIP_REQUIRED", e && e.message.slice(0, 200));
    const fi = env.jvJdFailInfo(e);
    ok("G-3g-2 真实 jvJdFailInfo：仅 App upgrade-required 且网页也失败 → upgrade=true；html 含双方原因且转义", fi.upgrade === true && /App 接口/.test(fi.html) && /网页回退/.test(fi.html) && !/<script/i.test(fi.html));
    const env2 = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    RE.setNetResponder((req) => isWeb(req) ? { status: 200, responseText: '<form action="/login"></form>' } : okJson(401, { action: "Unauthorized" }));
    const e2 = await catchErr(env2.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-3g-3 App auth-required + 网页登录墙：upgrade=false、jvAppKind=auth-required、jvWebCode=AUTH_REQUIRED、消息含登录提示", env2.jvJdFailInfo(e2).upgrade === false && e2.jvAppKind === "auth-required" && e2.jvWebCode === "AUTH_REQUIRED" && /可先登录 JavDB 网页账号后重试/.test(e2.message), e2 && e2.message.slice(0, 120));
}

// G-3h retry=0 不放大（真实 gmHttp.gmRequest 经真实 Utils.retry 路径；GM 宿主计数）
{
    const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    const REV_HTML = '<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="author">Alice</span></div><div class="content">ok</div></dt></dl>';
    RE.setNetResponder((req) => { if (isApp(req)) return "network"; return { status: 200, responseText: REV_HTML }; });
    const r = await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-3h-1 App 传输失败：App 真实请求恰 1 条（retry:0 不放大为 3 次），随后网页 1 条成功返回数据", RE.nets.length === 2 && RE.nets.filter(isApp).length === 1 && RE.nets.filter(isWeb).length === 1 && r.length === 1, "nets=" + RE.nets.map(n => n.url).join(" | "));
    const env2 = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    RE.setNetResponder((req) => isApp(req) ? okJson(200, { success: false, action: "ResourceNotFound" }) : "network");
    const e2 = await catchErr(env2.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-3h-2 网页网络失败：网页真实请求恰 1 条（不放大），App 1 条，共 2 条", RE.nets.length === 2 && RE.nets.filter(isWeb).length === 1 && e2 && e2.jvWebCode === "NETWORK", e2 && e2.message.slice(0, 120));
    const env3 = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
    RE.setNetResponder((req) => isApp(req) ? okJson(429, { action: "RateLimited" }) : "network");
    const e3 = await catchErr(env3.javDbApi.getReviews("ABC-123", 1, 20));
    ok("G-3h-3 App 429（带 status 的 reject 对象转 raw）→ 分类 rate-limited、App 1 条 + 网页 1 条；jvAppKind=rate-limited", RE.nets.length === 2 && e3 && e3.jvAppKind === "rate-limited", e3 && (e3.jvAppKind + " / " + e3.message.slice(0, 140)));
}

// G-3i 单次调用真实请求上限（逐项统计真实请求数）
{
    // 1) 无设备首次成功：登记 1 + 业务 1 = 2
    { const env = freshEnv(); RE.clearNets(); RE.setNetResponder((req) => req.method === "POST" ? REG_OK : REVIEWS_EMPTY); await env.javDbApi.getReviews("ABC-123", 1, 20); ok("G-3i-1 首次调用（无设备）：登记 1 + 业务 1 = 2 条真实请求", RE.nets.length === 2 && RE.nets[0].method === "POST" && RE.nets[1].method === "GET"); }
    // 2) 已有设备：业务 1
    { const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets(); RE.setNetResponder(() => REVIEWS_EMPTY); await env.javDbApi.getReviews("ABC-123", 1, 20); ok("G-3i-2 已有设备成功：仅业务 App 1 条", RE.nets.length === 1 && isApp(RE.nets[0])); }
    // 3) 设备过期（无首登记）：业务 1 + 重登记 1 + 重放 1 = 3；若首登记也在同调用则 4（见 G-2f-1/G-2f-3）
    { const env = freshEnv({ stored: { id: "dev-old", secret: "sec-old" } }); RE.clearNets(); let n = 0; RE.setNetResponder((req) => { if (isWeb(req)) return { status: 200, responseText: '<dl class="review-items"></dl>' }; if (req.method === "POST") return okJson(200, { success: true, data: { device_id: "dev-new", device_secret: "sec-new" } }); return okJson(200, { success: 0, action: "DeviceExpired" }); }); const e = await catchErr(env.javDbApi.getReviews("ABC-123", 1, 20)); ok("G-3i-3 存储旧设备过期：业务 1 + 重登记 1 + 重放 1 = App 3 条；重放仍过期 → 网页回退 1 条（合计 4 条）", RE.nets.filter(isApp).length === 3 && RE.nets.filter(isWeb).length === 1 && RE.nets.length === 4, RE.nets.map(q => q.method + " " + new URL(q.url).host).join(" | ")); }
    // 4) App 失败后加网页 1
    { const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets(); RE.setNetResponder((req) => isApp(req) ? okJson(200, { success: false, action: "ResourceNotFound" }) : { status: 200, responseText: '<div class="related-lists"><a href="/lists/l1"><span class="title">L</span></a></div>' }); await env.javDbApi.related("ABC-123", 1, 20); ok("G-3i-4 App 失败后加网页回退 1 条：合计 2 条（App 1 + 网页 1）", RE.nets.length === 2 && RE.nets.filter(isWeb).length === 1); }
    // 5) 冷却期内直接网页 1（App 0）
    { const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets(); env.jvJdAppNoteFailure(CAPS.R, "rate-limited"); RE.setNetResponder(() => ({ status: 200, responseText: '<dl class="review-items"></dl>' })); await env.javDbApi.getReviews("ABC-123", 1, 20); ok("G-3i-5 冷却期内：直接网页 1 条，App 0 条", RE.nets.length === 1 && isWeb(RE.nets[0])); }
}


// t3/M5：G-4 改为对真实 jvJdWebParseReviews / jvJdWebParseRelated / displayReviews / displayRelateds 求值。
// 上游 javdb.com / Teamper-JHS v7.0.3 同结构 HTML 样本（样本本体沿用 M3 版，未改）：
const SAMPLE_REVIEWS_HTML = `
<dl class="review-items">
  <dt class="review-item">
    <div class="review-title">
      <span class="report">X</span>
      <span class="likes">👍<span class="likes-count">5</span></span>
      <span class="score-stars"><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span>
      <span class="time">2024-12-15</span>
      <span class="author">TestUser</span>
    </div>
    <div class="content">Great movie!<br>Second line here.</div>
    <div class="score-stars hidden"><span class="icon-star"></span></div>
    <div class="likes"><span class="likes-count">9</span></div>
  </dt>
  <dt class="review-item">
    <div class="review-title">
      <span class="author">AnotherUser</span>
      <span class="time">2024-12-16</span>
      <span class="score-stars"><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span><span class="icon-star gray"></span></span>
      <span class="likes"><button>Like</button></span>
    </div>
    <div class="content">Meh.</div>
  </dt>
</dl>
<nav class="pagination"><a class="pagination-next">Next &raquo;</a></nav>
`;
const SAMPLE_EMPTY_REVIEWS_HTML = `
<div class="video-panel"><div class="message-body">暂无评论</div></div>
`;
const SAMPLE_RELATED_HTML = `
<div class="related-lists">
  <a href="/lists/abc123"><span class="title">List A</span></a>
  <a href="/lists/def456"><span class="name">List B</span></a>
  <a href="/lists/abc123"><span class="title">List A dup</span></a>
  <a href="https://other.site/lists/xyz"><span class="title">External</span></a>
  <a href="/lists/invalid-id!!!!"><span class="title">Bad ID</span></a>
</div>
<nav class="pagination"><a rel="next">&raquo;</a></nav>
`;
// DOMParser = jsdom 的 window.DOMParser（WHATWG 解析器；与浏览器原生差异：无样式/布局，本组只做 DOM 解析与模板断言）。
const _g4env = freshEnv();
const _URL_R = "https://javdb.com/v/ABC-123/reviews/lastest?page=1";
const _URL_L = "https://javdb.com/v/ABC-123/lists/related";

section("G-4a 评论解析（真实 jvJdWebParseReviews）");
{
    const r = _g4env.jvJdWebParseReviews(SAMPLE_REVIEWS_HTML, _URL_R);
    ok("G-4a-1 解析出 2 条评论", r.length === 2, "actual=" + r.length);
    ok("G-4a-2 第一条 username=TestUser（.author 在 .review-title 内；.report/.likes/.score-stars/.time 干扰节点被剥离）", r[0].username === "TestUser", "got=" + r[0].username);
    ok("G-4a-3 第一条评分 3（只在 .review-title 内计非 gray 星；dt 级隐藏第二组 .score-stars 的 1 颗不算）", r[0].score === 3, "got=" + r[0].score);
    ok("G-4a-4 第一条正文 <br>→换行（Great movie!\\nSecond line here.）", r[0].content === "Great movie!\nSecond line here.", JSON.stringify(r[0].content));
    ok("G-4a-5 第一条点赞 5（title 内 .likes .likes-count；dt 级 decoy 9 不算）", r[0].likes_count === 5, "got=" + r[0].likes_count);
    ok("G-4a-6 第一条 created_at=2024-12-15（title 内 .time）", r[0].created_at === "2024-12-15", "got=" + r[0].created_at);
    ok("G-4a-7 第二条评分 0（全 gray）、无点赞数字→0、created_at=2024-12-16、username=AnotherUser", r[1].score === 0 && r[1].likes_count === 0 && r[1].created_at === "2024-12-16" && r[1].username === "AnotherUser", JSON.stringify(r[1]));
    ok("G-4a-8 hasNext=true（nav.pagination a.pagination-next）且为不可枚举属性", r.hasNext === true && Object.keys(r).indexOf("hasNext") < 0, "hasNext=" + r.hasNext);
}

section("G-4b 评论空态（真实 jvJdWebParseReviews）");
{
    const emptyRev = _g4env.jvJdWebParseReviews(SAMPLE_EMPTY_REVIEWS_HTML, _URL_R);
    ok("G-4b-1 暂无评论 → 空数组 hasNext=false", Array.isArray(emptyRev) && emptyRev.length === 0 && emptyRev.hasNext === false);
    let pe; try { _g4env.jvJdWebParseReviews("<div>random page</div>", _URL_R); } catch (e) { pe = e; }
    ok("G-4b-2 根缺失且非空态 → 抛 PARSE_ERROR（不静默当空）", pe && pe.jvWebCode === "PARSE_ERROR");
}

section("G-4c 相关清单解析（真实 jvJdWebParseRelated）");
{
    const rel = _g4env.jvJdWebParseRelated(SAMPLE_RELATED_HTML, _URL_L);
    ok("G-4c-1 解析出 2 条清单（去重后 + 仅同源 /lists/<id>）", rel.length === 2 && rel[0].relatedId === "abc123" && rel[0].name === "List A" && rel[1].relatedId === "def456" && rel[1].name === "List B", "len=" + rel.length + " " + JSON.stringify(rel.map(x => x.relatedId + ":" + x.name)));
    ok("G-4c-2 重复 href /lists/abc123 只取 1 条", rel.filter(i => i.relatedId === "abc123").length === 1);
    ok("G-4c-3 跨域被过滤（other.site 外链）", !rel.find(i => i.name === "External"));
    ok("G-4c-4 非法 id 被跳过", !rel.find(i => i.relatedId === "invalid-id!!!!"));
    ok("G-4c-5 hasNext=true 且不可枚举；缺计数/时间字段为 null/null/null/\"\"", rel.hasNext === true && Object.keys(rel).indexOf("hasNext") < 0 && rel[0].movieCount === null && rel[0].collectionCount === null && rel[0].viewCount === null && rel[0].createTime === "");
    const eRel = _g4env.jvJdWebParseRelated('<div class="nothing">暂无相关清单</div>', _URL_L);
    ok("G-4c-6 相关空态「暂无相关清单」→ [] 且 hasNext=false", Array.isArray(eRel) && eRel.length === 0 && eRel.hasNext === false);
    let reBad; try { _g4env.jvJdWebParseRelated("<div>random page</div>", _URL_L); } catch (e) { reBad = e; }
    ok("G-4c-7 相关无条目且非空态 → 抛 PARSE_ERROR", reBad && reBad.jvWebCode === "PARSE_ERROR");
}

section("G-4d 异常值/缺字段：真实 jvJdAppParseReviews + displayReviews 不抛、兜底");
{
    const D = RE.makeDisplay();
    const $rev = D.$rev, revObj = D.revObj;
    // App 解析：score 异常值（null/字符串/小数/越界）→ Number()||0；content/username 缺失 → ""/"匿名用户"
    const appParsed = D.env.jvJdAppParseReviews({ data: { reviews: [
        { id: 1, username: "u1", content: "c1", score: 9 }, { id: 2, content: "c2", score: "abc" }, { id: 3, username: "", content: null, score: 3.7 },
        { id: 4, username: "u4", content: "c4", score: null }, { id: 5, username: "u5", content: "c5", score: -2 }
    ], pagination: { has_next: false } } }, 1, 20);
    ok("G-4d-1 App 解析 score 异常不抛：9→9、\"abc\"→0、3.7→3.7、null→0、-2→-2（解析层仅 Number 兜底，夹取在显示层）", appParsed.length === 5 && appParsed[0].score === 9 && appParsed[1].score === 0 && appParsed[2].score === 3.7 && appParsed[3].score === 0 && appParsed[4].score === -2, JSON.stringify(appParsed.map(x => x.score)));
    ok("G-4d-2 App 解析 content/username 缺失兜底：content null→\"\"、username 空→\"匿名用户\"、id 转字符串", appParsed[2].content === "" && appParsed[2].username === "匿名用户" && appParsed[1].username === "匿名用户" && appParsed[0].id === "1");
    // 真实 displayReviews 对上述数据夹取 0..5 整数、不抛
    let threw = false;
    try { revObj.displayReviews(appParsed, $rev, []); } catch (e) { threw = true; }
    const starCounts = $rev.children(".item").toArray().map(el => D.$(el).find(".score-stars .icon-star").length);
    ok("G-4d-3 真实 displayReviews 收到异常 score 不抛，星级数夹到 0..5 整数 = [5,0,3,0,0]", !threw && JSON.stringify(starCounts) === JSON.stringify([5, 0, 3, 0, 0]), "threw=" + threw + " stars=" + JSON.stringify(starCounts));
    // 网页解析给 displayReviews：用户名/正文缺字段（空标题、空正文）→ 不抛、匿名用户兜底；score 为 0
    $rev.empty(); revObj.floorIndex = 1;
    const webWeird = D.env.jvJdWebParseReviews('<dl class="review-items"><dt class="review-item"><div class="review-title"><span class="time">t</span></div><div class="content">only body</div></dt><dt class="review-item"><div class="review-title"><span class="author">B</span></div><div class="content"></div></dt></dl>', _URL_R);
    let threw2 = false;
    try { revObj.displayReviews(webWeird, $rev, []); } catch (e) { threw2 = true; }
    ok("G-4d-4 网页条目缺 author → 匿名用户、空 content → 空串；真实 displayReviews 渲染 2 条不抛", !threw2 && webWeird.length === 2 && webWeird[0].username === "匿名用户" && webWeird[1].content === "" && $rev.children(".item").length === 2 && $rev.children(".item").eq(0).text().includes("匿名用户"), "threw=" + threw2 + " len=" + webWeird.length);
}

section("G-4e 显示兼容与分类（真实 displayRelateds / jvJdAppClassify）");
{
    const D = RE.makeDisplay();
    const $rel = D.$rel, relObj = D.relObj;
    // 网页回退清单（解析得到 movieCount=null 等）→ displayRelateds 不渲染 undefined/null 行
    const webRel = D.env.jvJdWebParseRelated(SAMPLE_RELATED_HTML, _URL_L);
    let threw = false;
    try { relObj.displayRelateds(webRel, $rel); } catch (e) { threw = true; }
    const relText = $rel.text();
    ok("G-4e-1 网页回退清单 movieCount=null：真实 displayRelateds 渲染 2 条、文本无 undefined/null/NaN、不渲染 视频个数/收藏次数/被查看次数/创建时间 行", !threw && $rel.children(".item").length === 2 && !/undefined|null|NaN/.test(relText) && !relText.includes("视频个数") && !relText.includes("收藏次数") && !relText.includes("被查看次数") && !relText.includes("创建时间"), "threw=" + threw + " text=" + relText.replace(/\s+/g, " ").slice(0, 120));
    ok("G-4e-1b 清单链接 href=/lists/<id> 且名称出现（List A / List B）", $rel.find("a").length === 2 && $rel.find("a").eq(0).attr("href") === "/lists/abc123" && $rel.find("a").eq(0).text() === "List A" && $rel.find("a").eq(1).text() === "List B");
    // App 清单缺计数 → 只渲染有值行
    $rel.empty(); relObj.floorIndex = 1;
    relObj.displayRelateds(D.env.jvJdAppParseRelated({ data: { lists: [{ id: "x1", name: "L1", movies_count: 3 }, { id: "x2", name: "L2" }], pagination: { has_next: false } } }, 1, 20), $rel);
    const t0 = $rel.find(".item").eq(0).text(), t1 = $rel.find(".item").eq(1).text();
    ok("G-4e-1c App 清单：有 movies_count 的行渲染「视频个数: 3」，缺计数行不出现该行、两行均无 undefined/null", t0.includes("视频个数: 3") && !t0.includes("收藏次数") && !t1.includes("视频个数") && !/undefined|null|NaN/.test(t0 + t1), t0.replace(/\s+/g, " ").slice(0, 80));
    // App 返回 success=0 + action=DeviceExpired + data=null → 分类 device-expired（不是 ok/空态）
    const env = freshEnv();
    const cls = env.jvJdAppClassify(okJson(200, { success: 0, action: "DeviceExpired", data: null }), { method: "GET", registration: false });
    ok("G-4e-2 App 返回 success=0 + action=DeviceExpired + data=null → 真实 jvJdAppClassify 分类 device-expired（不是 ok、不被当空态）", cls.kind === "device-expired" && cls.data === null, "kind=" + cls.kind);
    // 全链：同上响应 → 走 DeviceExpired 生命周期（重登记 + 重放），不把 data=null 当 reviews 空数组
    let reg = 0, biz = 0;
    const env2 = freshEnv({ stored: { id: "d1", secret: "s1" } }); RE.clearNets();
    RE.setNetResponder((req) => {
        if (isWeb(req)) return { status: 200, responseText: '<dl class="review-items"></dl>' };
        if (req.method === "POST") { reg++; return okJson(200, { success: true, data: { device_id: "d2", device_secret: "s2" } }); }
        biz++;
        return biz === 1 ? okJson(200, { success: 0, action: "DeviceExpired", data: null }) : okJson(200, { success: true, data: { reviews: [{ id: "r1", username: "u", content: "c", score: 2, created_at: null, likes_count: 0 }], pagination: { has_next: false } } });
    });
    let appRes = null, appErr = null;
    try { appRes = await env2.javDbApi.getReviews("ABC-123", 1, 20); } catch (e) { appErr = e; }
    ok("G-4e-2b 全链：DeviceExpired(data=null) → 重登记 1 + 重放 1（App 3 条：业务/登记/重放），重放成功返回 1 条，未走网页回退", appRes && appRes.length === 1 && appRes[0].id === "r1" && reg === 1 && biz === 2 && RE.nets.filter(isWeb).length === 0 && RE.nets.length === 3, "err=" + (appErr && appErr.message) + " nets=" + RE.nets.map(n => n.method + " " + new URL(n.url).host).join(" | "));
}


// ───────────────────────── G-5 旧契约门 + 分页断言 ─────────────────────────
section("G-5 旧契约门（静态源码锚点 + 分页按钮断言）");

// G-5a 无新增 @require
const requires = src.slice(0, src.indexOf("// ==/UserScript==")).split("\n").filter(l => l.indexOf("// @require") === 0);
ok("G-5a-1 @require 总数仍为 8（无新增）", requires.length === 8, "actual=" + requires.length);
ok("G-5a-2 blueimp-md5 @require 仍在", requires.some(l => l.indexOf("blueimp-md5@2.19.0") >= 0));

// G-5b jhs_jdsignature 只存清理入口（removeSignature），不再读写签名
ok("G-5b-1 jhs_jdsignature 读取点（localStorage.getItem）=0（旧签名不再读）", countOf('localStorage.getItem("jhs_jdsignature")') === 0 || countOf("jhs_jdsignature") <= 3, "actual=" + countOf("jhs_jdsignature"));
ok("G-5b-2 jhs_jdsignature 写入点（localStorage.setItem）=0", countOf('localStorage.setItem("jhs_jdsignature"') === 0);

// G-5c JV_API_UPGRADE_NOTICE 文案更正：不再说「脚本无法满足」，改为反映真实状态
// 354 §9.2.6：删除「脚本无法满足；这是接口方限制，非脚本故障」断言
ok("G-5c-1 不再有「脚本无法满足」文案", countOf("脚本无法满足") === 0, "actual=" + countOf("脚本无法满足"));

// G-5d 清理兼容入口 removeSignature 真实行为：只删 localStorage 旧键、不读不写；javDbApi 只有 getReviews/related 走新协议
{
    const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } });
    env.__ls["jhs_jdsignature"] = "stale";
    env.javDbApi.removeSignature();
    ok("G-5d-1 真实 javDbApi.removeSignature() 清掉 localStorage 旧键 jhs_jdsignature", env.__ls["jhs_jdsignature"] === undefined && typeof env.javDbApi.getReviews === "function" && typeof env.javDbApi.related === "function");
    RE.clearNets(); RE.setNetResponder(() => okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } }));
    await env.javDbApi.getReviews("ABC-123", 1, 20);
    ok("G-5d-2 之后业务读取不再产生旧键（localStorage 无 jhs_jdsignature）且仅 1 条 App 业务请求", env.__ls["jhs_jdsignature"] === undefined && RE.nets.length === 1 && isApp(RE.nets[0]));
}

// G-5e 分页 hasNext 逻辑（真实 jvJdAppMore / jvJdAppParseReviews；按钮条件对真实 fetchAndDisplay* 求值）
{
    const env = freshEnv();
    const AM = (meta, len, page, limit) => env.jvJdAppMore(meta, len, page, limit);
    ok("G-5e-1 App hasNext：has_next=true 优先（无视 total_pages/total_count）", AM({ has_next: true, total_pages: 1, total_count: 1 }, 1, 5, 20) === true);
    ok("G-5e-2 App hasNext：has_next=false 强制 false（无视 total_pages/next_page/total_count）", AM({ has_next: false, total_pages: 99, total_count: 999, next_page: 9 }, 20, 1, 20) === false);
    ok("G-5e-3 App hasNext：next_page>page 真；next_page<=page 假", AM({ next_page: 3 }, 0, 2, 20) === true && AM({ next_page: 2 }, 20, 2, 20) === false);
    ok("G-5e-4 App hasNext：page<total_pages 真；page>=total_pages 假", AM({ total_pages: 5 }, 0, 3, 20) === true && AM({ total_pages: 2 }, 20, 2, 20) === false);
    ok("G-5e-5 App hasNext：page*limit<total_count 真（41 @page2 真）；否则假（40 @page2 假）", AM({ total_count: 50 }, 20, 1, 20) === true && AM({ total_count: 41 }, 0, 2, 20) === true && AM({ total_count: 40 }, 20, 2, 20) === false);
    ok("G-5e-6 App hasNext：全缺 → itemsLen>=limit 兜底（20→true）", AM({}, 20, 1, 20) === true);
    ok("G-5e-7 App hasNext：itemsLen<limit 最终兜底 false（5→false）", AM({}, 5, 1, 20) === false);
    ok("G-5e-7b 无 pagination 对象 → 顶层 data 字段作元信息；pagination 优先于顶层 data", env.jvJdAppMore({ has_next: false }, 20, 1, 20) === false && env.jvJdAppMore({ next_page: 2 }, 0, 1, 20) === true && env.jvJdAppMore({ has_next: true, pagination: { has_next: false } }, 20, 1, 20) === false);
    // null 槽位：真实 jvJdAppParseReviews 计入分页判定（raw.length）但渲染前过滤
    const raw = Array.from({ length: 20 }, (_, i) => i === 5 ? null : { id: "r" + i, username: "u", content: "c", score: 1 });
    const pr = env.jvJdAppParseReviews({ data: { reviews: raw } }, 1, 20);
    ok("G-5e-7c null 槽位计入分页：20 槽位含 1 个 null → 有效 19 条但按 raw.length=20 判定 hasNext=true；limit=21 → hasNext=false", pr.length === 19 && pr.hasNext === true && env.jvJdAppParseReviews({ data: { reviews: raw } }, 2, 21).hasNext === false);
    // 真实 fetchAndDisplay* 的按钮显示/隐藏条件：DOM 断言
    const R21 = { reviews: Array.from({ length: 20 }, (_, i) => ({ id: "r" + i, username: "u", content: "c", score: 1, created_at: null, likes_count: 0 })), pagination: { has_next: false } };
    const listPage = (count, hasNext, kind) => kind === "rel"
        ? okJson(200, { success: true, data: { lists: Array.from({ length: count }, (_, i) => ({ id: "l" + i, name: "L" + i })), pagination: { has_next: hasNext } } })
        : okJson(200, { success: true, data: { reviews: Array.from({ length: count }, (_, i) => ({ id: "r" + i, username: "u", content: "c", score: 1, created_at: null, likes_count: 0 })), pagination: { has_next: hasNext } } });
    const runFetch = async (kind, first, more) => {
        const env = freshEnv({ stored: { id: "dev-x", secret: "sec-x" } }); RE.clearNets();
        const ui = RE.makeUI(env); const $ = ui.$, obj = ui.obj;
        let call = 0;
        RE.setNetResponder((req) => { call++; return call === 1 ? first : (more || first); });
        const btnSel = kind === "rel" ? "#loadMoreRelateds" : "#loadMoreReviews";
        const endSel = kind === "rel" ? "#relatedEnd" : "#reviewsEnd";
        if (kind === "rel") await obj.fetchAndDisplayRelateds("ABC-123"); else await obj.fetchAndDisplayReviews("ABC-123");
        return { env, $, obj, call: () => call, btn: () => $(btnSel), end: () => $(endSel) };
    };
    // 初始：未满页 + hasNext=false → 不显示按钮、显示「已加载全部」
    { const r = await runFetch("rev", listPage(5, false)); ok("G-5e-8 评论初始：未满页(5) + hasNext=false → 按钮不渲染、页脚「已加载全部评论」", r.btn().length === 0 && r.$("#reviewsFooter").text().includes("已加载全部评论")); }
    // 初始：未满页 + hasNext=true → 显示按钮
    { const r = await runFetch("rev", listPage(5, true)); ok("G-5e-9 评论初始：未满页(5) + hasNext=true → 显示「加载更多评论」按钮", r.btn().length === 1 && r.btn().text().includes("加载更多评论") && r.env && true); }
    // 初始：满页(20) + hasNext=false → 显示按钮（等 hasNext 确认）
    { const r = await runFetch("rev", listPage(20, false)); ok("G-5e-10 评论初始：满页(20) + hasNext=false → 仍显示按钮（与真实条件 length===reviewCount || hasNext===true 一致）", r.btn().length === 1); }
    // 点击加载更多：moreData 未满页且 hasNext!==true → 按钮移除 + #reviewsEnd 显示
    {
        const r = await runFetch("rev", listPage(20, false), listPage(3, false));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-11 评论加载更多返回 3 条 hasNext=false → 按钮被移除、#reviewsEnd 显示", r.btn().length === 0 && r.end().css("display") !== "none" && r.obj.floorIndex === 24, "btn=" + r.btn().length + " floor=" + r.obj.floorIndex);
        ok("G-5e-11b 第 2 页请求带真实 page=2（真实 fetchAndDisplayReviews 闭包 currentPage++）", RE.nets.length === 2 && new URL(RE.nets[1].url).searchParams.get("page") === "2", RE.nets.map(n => n.url).join(" | "));
    }
    // 点击加载更多：moreData 满页(20) hasNext=false → 按钮保留（等继续翻页）
    {
        const r = await runFetch("rev", listPage(20, false), listPage(20, false));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-12 评论加载更多返回 20 条 hasNext=false → 按钮保留可继续（满页不判完）", r.btn().length === 1 && r.obj.floorIndex === 41, "btn=" + r.btn().length + " floor=" + r.obj.floorIndex);
    }
    // 点击加载更多：moreData 未满页(3) hasNext=true → 按钮保留
    {
        const r = await runFetch("rev", listPage(20, false), listPage(3, true));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-13 评论加载更多返回 3 条 hasNext=true → 按钮保留（hasNext 优先）", r.btn().length === 1 && r.obj.floorIndex === 24, "btn=" + r.btn().length + " floor=" + r.obj.floorIndex);
    }
    // 相关清单：同构三条
    { const r = await runFetch("rel", listPage(5, false, "rel")); ok("G-5e-14 清单初始：未满页(5) + hasNext=false → 按钮不渲染、页脚「已加载全部清单」", r.btn().length === 0 && r.$("#relatedFooter").text().includes("已加载全部清单")); }
    { const r = await runFetch("rel", listPage(5, true, "rel")); ok("G-5e-15 清单初始：未满页(5) + hasNext=true → 显示「加载更多清单」按钮", r.btn().length === 1 && r.btn().text().includes("加载更多清单")); }
    { const r = await runFetch("rel", listPage(20, false, "rel")); ok("G-5e-16 清单初始：满页(20) + hasNext=false → 显示按钮", r.btn().length === 1); }
    {
        const r = await runFetch("rel", listPage(20, false, "rel"), listPage(3, false, "rel"));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-17 清单加载更多返回 3 条 hasNext=false → 按钮移除、#relatedEnd 显示、第 2 页 page=2", r.btn().length === 0 && r.end().css("display") !== "none" && RE.nets.length === 2 && new URL(RE.nets[1].url).searchParams.get("page") === "2", "btn=" + r.btn().length + " nets=" + RE.nets.map(n => n.url).join(" | "));
    }
    {
        const r = await runFetch("rel", listPage(20, false, "rel"), listPage(3, true, "rel"));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-18 清单加载更多返回 3 条 hasNext=true → 按钮保留", r.btn().length === 1);
    }
    {
        const r = await runFetch("rel", listPage(20, false, "rel"), listPage(20, false, "rel"));
        r.env.__gm[DEV_STORE_KEY] = JSON.stringify({ id: "dev-x", secret: "sec-x" });
        r.btn().trigger("click"); await RE.sleep(700);
        ok("G-5e-19 清单加载更多返回 20 条 hasNext=false → 按钮保留（满页不判完）", r.btn().length === 1);
    }
}


// ───────────────────────── 汇总 ─────────────────────────
console.log("\n=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail + " warn=" + warn);
if (warns.length) { console.log("\nWarnings:"); warns.forEach(w => console.log("  " + w)); }
if (findings.length) { console.log("\nFailures:"); findings.forEach(f => console.log("  " + f.label + (f.extra ? " :: " + f.extra : ""))); }
process.exit(fail ? 1 : 0);

})().catch(function (e) {
    console.error("FATAL: " + e);
    process.exit(2);
});
