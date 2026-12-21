#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * verify_site_switch_wiring.js —— 站点启用开关「读侧接线」运行时门（t99 / 编号 111）
 * ============================================================================
 *
 * 为什么需要这道门
 * ----------------
 * t99 之前，Z22「站点」页签里有 11 个 `<origin>__enabled` 开关，全部 d:"yes"，
 * 但**没有任何一行代码读过它们**：`getActiveSiteAdapter()` 只问 `adapter.match(loc)`，
 * 从不问用户是否关掉了这个站。于是 11 个开关全是死配置 —— 用户拨到「关」，
 * 站点照跑；这不是「没做」，是「做了但是假的」，比没有开关更坏。
 *
 * 静态门（`verify_site_coverage.js`，reviewer2 的 S3/S4/S5）只能证明
 * 「Z22 声明集 ⇄ SITE_ENABLED_KEYS ⇄ 已注册适配器」三方对得上；
 * 它**证明不了**「把开关拨到 no 之后，那个站真的不被选中」。
 * 本门补的就是这一段：**在 vm 里真的把整份 src 跑起来，改 localStorage 里的设置值，
 * 再调用 api.site.active()，看它返回哪个适配器。**
 *
 * 本门断言什么（全部是运行时行为，不是文本匹配）
 * ----------------------------------------------
 *   W-1  6 个适配器在其开关为 yes / 缺省时都能被选中
 *   W-2  开关为 no 时该站**不被选中**，且**不塌到别的站**（返回 null）
 *   W-3  `www.avbase.net` 这种「真实主机名 ≠ 键名」的站能真的被关掉（专治 origin 拼接）
 *   W-3b 反向：写 `www.avbase.net__enabled`（拼出来的错键）**不会**关掉 avbase
 *   W-4  5 个无适配器的孤儿站开关不产生任何注册
 *   W-5  缺省（用户从未设置）→ 按 d:"yes" 视为开启（fail-open，防老用户升级后全站失效）
 *   W-6  非目标站点仍然返回 null（Phase 0 起的「不注入」契约，不许兜底成默认站）
 *   W-7  读取有缓存：连续 N 次调用不产生 N 次 JSON.parse
 *   W-8  设置为非法 JSON 时不抛错、按缺省（开启）继续
 *
 * 用法
 * ----
 *   node tests/verify_site_switch_wiring.js                  # 主跑（真实 src）
 *   node tests/verify_site_switch_wiring.js --self-test      # 变异体自证（证明本门不是恒红/恒绿）
 *   JAVMT_SRC=<abs> node tests/verify_site_switch_wiring.js  # 换源（负对照用）
 *
 * 退出码：0 全绿 / 1 有 FAIL / 2 前置失效（不是断言失败，是门自己跑不起来）
 *
 * 纪律
 * ----
 *   1) 变异体自证必须走三件套：node --check exit 0 → 用 indexOf 确认变异真落地 → 才对账红绿；
 *   2) 每条变异必须**只**让预期断言变红（多红说明门耦合过松，少红说明咬不住）；
 *   3) 正对照（真实 src）必须在自证里也跑一遍 —— 否则「所有变异都红」可以用「门恒红」伪造。
 *
 * 本门不做的事（能力边界，写在门自己身上）
 * --------------------------------------
 *   - 用自建最小 DOM/jQuery 替身，**不是真浏览器**：证明「选择逻辑对」，不证明「界面对」；
 *   - 不验设置中心 UI（那是 verify_phase1_sixstate_settings.js）；
 *   - 不验静态三方对账（那是 verify_site_coverage.js）；
 *   - **未做实机验证**：没有浏览器就没有「真的不注入」的证据。
 */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

// ---------------------------------------------------------------- 路径与环境
const ROOT = path.join(__dirname, "..");
const SRC_PATH = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(ROOT, "src", "JAV-MultiTag.user.js");
const SETTINGS_STORAGE_KEY = "javmt_setting";

// ---------------------------------------------------------------- 断言框架
let passCount = 0;
let failCount = 0;
let skipCount = 0;
let warnCount = 0;
const failures = [];

function pass(id, name, detail) {
    passCount++;
    console.log("  [PASS] " + id + " " + name + (detail === undefined ? "" : " | " + detail));
}
function fail(id, name, detail) {
    failCount++;
    failures.push({ id: id, name: name, detail: detail });
    console.log("  [FAIL] " + id + " " + name + (detail === undefined ? "" : " | " + detail));
}
function skips(id, name, reason) {
    skipCount++;
    console.log("  [SKIP] " + id + " " + name + " | " + reason);
}
function warn(id, name, detail) {
    warnCount++;
    console.log("  [WARN] " + id + " " + name + (detail === undefined ? "" : " | " + detail));
}
function section(title) {
    console.log("");
    console.log("== " + title + " ==");
}
function check(id, name, cond, actual, expected, hint) {
    if (cond) pass(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
    else fail(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
}
function fatal(title, detail) {
    console.error("");
    console.error("[FATAL] " + title);
    if (detail) console.error("        " + detail);
    process.exit(2);
}

// ---------------------------------------------------------------- 最小 DOM / jQuery 替身
// 站点开关判定链路完全不碰 DOM，但整份 src 会执行到底（bootstrap → exposePageFlagCompat →
// computePageFlags → 可能的 mountListPageUi），所以替身仍要能兜住那些调用。
function makeElement(tagName) {
    const el = {
        tagName: String(tagName || "div").toUpperCase(),
        nodeType: 1,
        children: [],
        childNodes: [],
        style: {},
        dataset: {},
        attributes: {},
        classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
        removeAttribute(k) { delete this.attributes[k]; },
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
        appendChild(c) { this.children.push(c); this.childNodes.push(c); return c; },
        removeChild(c) {
            this.children = this.children.filter(function (x) { return x !== c; });
            this.childNodes = this.childNodes.filter(function (x) { return x !== c; });
            return c;
        },
        insertBefore(c) { this.children.unshift(c); this.childNodes.unshift(c); return c; },
        append() {}, prepend() {}, remove() {}, after() {}, before() {},
        addEventListener() {}, removeEventListener() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
        focus() {}, blur() {}, click() {},
        closest() { return null; }
    };
    el.innerHTML = "";
    el.textContent = "";
    el.className = "";
    el.id = "";
    el.href = "";
    el.src = "";
    el.value = "";
    return el;
}

function makeJQ() {
    function JQ(selector) {
        if (typeof selector === "function") return JQ();
        const el = makeElement("div");
        const wrapper = {
            __el: el,
            length: 0,
            jquery: "3.7.1-stub",
            get(i) { return i === undefined ? el : (i === 0 ? el : undefined); },
            toArray() { return []; },
            find() { return JQ(); },
            filter() { return JQ(); },
            not() { return JQ(); },
            parent() { return JQ(); },
            closest() { return JQ(); },
            children() { return JQ(); },
            first() { return JQ(); },
            last() { return JQ(); },
            eq() { return JQ(); },
            each() { return wrapper; },
            map() { return { get() { return []; } }; },
            attr() { return arguments.length > 1 ? wrapper : undefined; },
            removeAttr() { return wrapper; },
            prop() { return arguments.length > 1 ? wrapper : undefined; },
            data() { return arguments.length > 1 ? wrapper : undefined; },
            text() { return arguments.length > 0 ? wrapper : ""; },
            html() { return arguments.length > 0 ? wrapper : ""; },
            val() { return arguments.length > 0 ? wrapper : ""; },
            css() { return arguments.length > 1 ? wrapper : ""; },
            addClass() { return wrapper; }, removeClass() { return wrapper; }, toggleClass() { return wrapper; },
            hasClass() { return false; },
            append() { return wrapper; }, prepend() { return wrapper; }, appendTo() { return wrapper; },
            after() { return wrapper; }, before() { return wrapper; },
            remove() { return wrapper; }, empty() { return wrapper; }, clone() { return JQ(); },
            show() { return wrapper; }, hide() { return wrapper; }, toggle() { return wrapper; },
            fadeIn() { return wrapper; }, fadeOut() { return wrapper; }, slideUp() { return wrapper; }, slideDown() { return wrapper; },
            on() { return wrapper; }, off() { return wrapper; }, one() { return wrapper; },
            trigger() { return wrapper; }, stop() { return wrapper; }, animate() { return wrapper; },
            width() { return 0; }, height() { return 0; }, offset() { return { top: 0, left: 0 }; },
            scrollTop() { return 0; }, ready(fn) { if (typeof fn === "function") fn(); return wrapper; },
            is() { return false; }, has() { return JQ(); }, index() { return -1; }
        };
        return wrapper;
    }
    JQ.fn = {};
    JQ.extend = function () { return JQ; };
    JQ.each = function () {};
    JQ.ajax = function () { return { done() { return this; }, fail() { return this; }, always() { return this; } }; };
    JQ.trim = function (s) { return String(s == null ? "" : s).trim(); };
    JQ.isArray = Array.isArray;
    JQ.inArray = function (v, arr) { return (arr || []).indexOf(v); };
    JQ.parseHTML = function () { return []; };
    return JQ;
}

/**
 * 造一个「冷启动空页面 + 可改设置 + 可改 URL」的沙箱。
 * @param {{href:string, storage:object, captureParse:boolean}} config
 */
function buildSandbox(config) {
    const cfg = config || {};
    const href = String(cfg.href || "https://javdb.com/");
    const storage = Object.assign({}, cfg.storage || {});
    const logs = [];
    const errors = [];
    const counts = { jsonParse: 0, getItem: 0 };

    const sandbox = {};
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    sandbox.self = sandbox;
    sandbox.top = sandbox;
    sandbox.parent = sandbox;

    sandbox.console = {
        log: function () { logs.push(Array.prototype.join.call(arguments, " ")); },
        info: function () { logs.push(Array.prototype.join.call(arguments, " ")); },
        warn: function () { logs.push(Array.prototype.join.call(arguments, " ")); },
        error: function () { errors.push(Array.prototype.join.call(arguments, " ")); },
        debug: function () {}, trace: function () {}, group: function () {}, groupEnd: function () {}
    };

    const docEl = makeElement("html");
    const head = makeElement("head");
    const body = makeElement("body");
    docEl.appendChild(head);
    docEl.appendChild(body);
    sandbox.document = {
        readyState: "complete",
        documentElement: docEl,
        head: head,
        body: body,
        title: "cold start",
        cookie: "",
        location: null,
        createElement: function (t) { return makeElement(t); },
        createTextNode: function (t) { return { nodeType: 3, textContent: String(t) }; },
        createDocumentFragment: function () { return makeElement("fragment"); },
        querySelector: function () { return null; },
        querySelectorAll: function () { return []; },
        getElementById: function () { return null; },
        getElementsByClassName: function () { return []; },
        getElementsByTagName: function () { return []; },
        addEventListener: function () {},
        removeEventListener: function () {},
        write: function () {},
        execCommand: function () { return false; },
        createRange: function () { return { selectNodeContents: function () {}, setStart: function () {}, setEnd: function () {} }; }
    };

    sandbox.location = {
        href: href,
        origin: (function () { try { return new URL(href).origin; } catch (e) { return ""; } })(),
        protocol: (function () { try { return new URL(href).protocol; } catch (e) { return "https:"; } })(),
        host: (function () { try { return new URL(href).host; } catch (e) { return ""; } })(),
        hostname: (function () { try { return new URL(href).hostname; } catch (e) { return ""; } })(),
        pathname: (function () { try { return new URL(href).pathname; } catch (e) { return "/"; } })(),
        search: (function () { try { return new URL(href).search; } catch (e) { return ""; } })(),
        hash: "",
        reload: function () {}, assign: function () {}, replace: function () {},
        toString: function () { return href; }
    };
    sandbox.document.location = sandbox.location;
    sandbox.document.URL = href;
    // 让 location 可被测试改写（src 每次调用 getActiveSiteAdapter 时现读 window.location）
    sandbox.__setHref = function (h) {
        href = h;
        let u = null;
        try { u = new URL(h); } catch (e) { u = null; }
        sandbox.location.href = h;
        sandbox.location.origin = u ? u.origin : "";
        sandbox.location.host = u ? u.host : "";
        sandbox.location.hostname = u ? u.hostname : "";
        sandbox.location.pathname = u ? u.pathname : "/";
        sandbox.location.protocol = u ? u.protocol : "https:";
    };

    sandbox.navigator = { userAgent: "node-site-switch-wiring", language: "zh-CN", languages: ["zh-CN"], platform: "win32", clipboard: { writeText: function () { return Promise.resolve(); } } };
    sandbox.screen = { width: 1920, height: 1080 };
    sandbox.performance = { now: function () { return Date.now(); } };

    sandbox.localStorage = {
        getItem: function (k) {
            counts.getItem++;
            return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null;
        },
        setItem: function (k, v) { storage[k] = String(v); },
        removeItem: function (k) { delete storage[k]; },
        clear: function () { Object.keys(storage).forEach(function (k) { delete storage[k]; }); },
        key: function (i) { return Object.keys(storage)[i] || null; },
        get length() { return Object.keys(storage).length; }
    };
    sandbox.__setStorage = function (obj) {
        Object.keys(storage).forEach(function (k) { delete storage[k]; });
        Object.keys(obj || {}).forEach(function (k) { storage[k] = String(obj[k]); });
    };

    // IndexedDB 替身：必须异步（041 红线），且永不成功回调 —— 冷启动不依赖它
    sandbox.indexedDB = {
        open: function () {
            const req = { onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null, result: null, error: null };
            sandbox.setTimeout(function () { if (typeof req.onerror === "function") req.onerror(); }, 0);
            return req;
        },
        deleteDatabase: function () { return sandbox.indexedDB.open(); }
    };

    const timers = [];
    sandbox.setTimeout = function (fn) { timers.push(fn); return timers.length; };
    sandbox.clearTimeout = function () {};
    sandbox.setInterval = function () { return 0; };
    sandbox.clearInterval = function () {};
    sandbox.requestAnimationFrame = function (fn) { timers.push(fn); return timers.length; };
    sandbox.cancelAnimationFrame = function () {};
    sandbox.queueMicrotask = function (fn) { timers.push(fn); };
    sandbox.__drain = function () {
        let guard = 0;
        while (timers.length && guard++ < 1000) {
            const fn = timers.shift();
            try { fn(); } catch (e) { errors.push("timer: " + (e && e.message)); }
        }
    };

    sandbox.Promise = Promise;
    sandbox.Date = Date;
    sandbox.Math = Math;
    sandbox.Map = Map;
    sandbox.Set = Set;
    sandbox.WeakMap = WeakMap;
    // JSON.parse 计数（W-7 缓存断言用）——stringify 原样透传
    sandbox.JSON = {
        parse: function (s) { counts.jsonParse++; return JSON.parse(s); },
        stringify: function (v) { return JSON.stringify(v); }
    };
    sandbox.URL = URL;
    sandbox.URLSearchParams = URLSearchParams;
    sandbox.TextEncoder = TextEncoder;
    sandbox.TextDecoder = TextDecoder;

    sandbox.GM_xmlhttpRequest = function () {};
    sandbox.GM_openInTab = function () { return { close: function () {} }; };
    sandbox.GM_setValue = function () {};
    sandbox.GM_getValue = function () { return null; };
    sandbox.fetch = function () { return Promise.reject(new Error("fetch 替身：本门不联网")); };
    sandbox.XMLHttpRequest = function () {
        this.open = function () {}; this.send = function () {}; this.setRequestHeader = function () {};
        this.addEventListener = function () {}; this.abort = function () {};
        this.readyState = 0; this.status = 0; this.responseText = "";
    };
    sandbox.alert = function () {};
    sandbox.confirm = function () { return false; };
    sandbox.open = function () { return null; };
    sandbox.getComputedStyle = function () { return { getPropertyValue: function () { return ""; } }; };
    sandbox.matchMedia = function () { return { matches: false, addListener: function () {}, removeListener: function () {} }; };
    sandbox.scrollTo = function () {};
    sandbox.addEventListener = function () {};
    sandbox.removeEventListener = function () {};
    sandbox.postMessage = function () {};
    sandbox.btoa = function (s) { return Buffer.from(String(s), "binary").toString("base64"); };
    sandbox.atob = function (s) { return Buffer.from(String(s), "base64").toString("binary"); };
    sandbox.Node = function () {};
    sandbox.Element = function () {};
    sandbox.HTMLElement = function () {};

    const JQ = makeJQ();
    sandbox.$ = JQ;
    sandbox.jQuery = JQ;
    sandbox.unsafeWindow = sandbox;

    return { sandbox: sandbox, logs: logs, errors: errors, counts: counts };
}

/**
 * 执行整份 src 并返回对外出口。
 * @returns {{ok:boolean, api:object|null, throwMessage:string|null, box:object}}
 */
function execute(srcText, box) {
    const ctx = vm.createContext(box.sandbox);
    try {
        vm.runInContext(srcText, ctx, { filename: "JAV-MultiTag.user.js", timeout: 20000 });
    } catch (e) {
        return { ok: false, api: null, throwMessage: String(e && e.stack ? e.stack.split("\n")[0] : e), box: box };
    }
    try { box.sandbox.__drain(); } catch (e) { /* drain 内部已收集 */ }
    const exposed = box.sandbox.unsafeWindow && box.sandbox.unsafeWindow.JAV_MULTITAG;
    return { ok: true, api: exposed || null, throwMessage: null, box: box };
}

/**
 * 造一个「一次执行、多次查询」的运行器：改 URL / 改设置都无需重新执行整份 src。
 * （src 的 getActiveSiteAdapter() 每次调用现读 window.location，设置读取也现读 localStorage。）
 */
function makeRunner(srcText, initialHref, initialStorage) {
    const box = buildSandbox({ href: initialHref, storage: initialStorage });
    const run = execute(srcText, box);
    return {
        ok: run.ok,
        api: run.api,
        throwMessage: run.throwMessage,
        box: box,
        setHref: function (h) { box.sandbox.__setHref(h); },
        setSettings: function (obj) { box.sandbox.__setStorage(obj); },
        active: function () {
            if (!run.api || !run.api.site || typeof run.api.site.active !== "function") return undefined;
            try { return run.api.site.active(); } catch (e) { return { __threw: String(e && e.message) }; }
        },
        activeId: function () {
            const a = this.active();
            if (a && typeof a === "object" && a.__threw) return "__THREW__:" + a.__threw;
            return a && a.id ? a.id : null;
        }
    };
}

// ---------------------------------------------------------------- 站点表（本门自己的期望，不读 src）
// 期望值刻意**手写**：若从 src 里读 SITE_ENABLED_KEYS 再断言「src 符合它自己」，等于没断言。
// 键名与 Z22 逐字一致（verify_site_coverage.js 的 S3 负责核对 Z22 ⇄ 表，本门负责核对运行时行为）。
// 顺序 = Z13 bootstrap 的注册顺序（javdb 必须在 javbus 之前，见 src 内注释）；
// t11（P4 扩展）把原来五个孤儿站 javday / jav321 / javranking / fd2ppv / fc2db.net
// 全部接成了真适配器，故它们从 EXPECT_ORPHANS 移入本表（顺序接在 fc2cmadb 之后）。
const EXPECT_SITES = [
    { id: "javdb", key: "javdb.com__enabled", href: "https://javdb.com/v/962aeg", orphan: false },
    { id: "javbus", key: "www.javbus.com__enabled", href: "https://www.javbus.com/SSIS-001", orphan: false },
    { id: "onejav", key: "onejav.com__enabled", href: "https://onejav.com/torrent/snos422", orphan: false },
    { id: "avbase", key: "avbase.net__enabled", href: "https://www.avbase.net/works/SEI-076", orphan: false },
    { id: "fc2db", key: "fc2db.com__enabled", href: "https://fc2db.com/content/311905/FC2-PPV-1042868", orphan: false },
    { id: "fc2cmadb", key: "fc2cmadb.com__enabled", href: "https://fc2cmadb.com/articles/5007622", orphan: false },
    { id: "javday", key: "javday.app__enabled", href: "https://javday.app/videos/URE143/", orphan: false },
    { id: "jav321", key: "jav321.com__enabled", href: "https://www.jav321.com/video/ajvr00334", orphan: false },
    { id: "javranking", key: "javranking.cc__enabled", href: "https://javranking.cc/zh-hans/videos/7523/", orphan: false },
    { id: "fd2ppv", key: "fd2ppv.cc__enabled", href: "https://fd2ppv.cc/articles/12345", orphan: false },
    { id: "fc2dbNet", key: "fc2db.net__enabled", href: "https://fc2db.net/work/12345", orphan: false }
];
// 当前已无「只有开关、没有实现」的孤儿站。保留该常量是为了让 W-4b/W-4c 的语义
// 在将来新增孤儿站时能一次改回来；置空后原 W-4b（孤儿 id 不许进注册表）会退化成恒真，
// 所以 W-4b 已同步改成「注册表里不许有未登记 id」——断言仍然咬得住。
const EXPECT_ORPHANS = [];
const EXPECT_ALL_IDS = EXPECT_SITES.map(function (s) { return s.id; }).concat(EXPECT_ORPHANS.map(function (s) { return s.id; }));

// ---------------------------------------------------------------- 主分析
/**
 * 对一份 src 文本跑完全部 W 组断言，返回红集（供主跑与自证共用）。
 * @returns {{failures:Array<{id:string,name:string}>, fatal:string|null}}
 */
function analyze(srcText, opts) {
    const silent = !!(opts && opts.silent);
    const emit = silent ? { pass() {}, fail() {}, skips() {}, warn() {}, section() {}, console: console, log() {} } : null;
    const reds = [];
    function P(id, name, detail) { if (silent) { passCount++; } else pass(id, name, detail); }
    function F(id, name, detail) { reds.push({ id: id, name: name }); if (!silent) fail(id, name, detail); }
    function C(id, name, cond, actual, expected, hint) {
        if (cond) P(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
        else F(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
    }
    // EQ(id, name, actual, expected)：相等即通过。
    // 单独留一个「传实际值、不传布尔」的入口，是因为本门大量断言形如
    // 「activeId() === null」「activeId() === "avbase"」—— 若照 C(...) 的签名把值当条件传，
    // 当期望值是 null 时期望值恰好也是 falsy，断言会**永远红且看起来像真缺陷**
    // （本门第一版就踩了这个坑：17 条红全是助手用错，src 一行没错）。
    function EQ(id, name, actual, expected, hint) {
        const ok = JSON.stringify(actual) === JSON.stringify(expected);
        if (ok) P(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
        else F(id, name, "实际=" + JSON.stringify(actual) + " | 期望=" + JSON.stringify(expected) + (hint ? " | " + hint : ""));
        return ok;
    }
    function SEC(t) { if (!silent) section(t); }

    // --- 前置：整份 src 必须能跑起来 -----------------------------------------
    SEC("1 前置（整份 src 在空页面沙箱里执行）");
    const boot = makeRunner(srcText, "https://javdb.com/", {});
    if (!boot.ok) return { failures: reds, fatal: "整份 src 执行抛错：" + boot.throwMessage };
    if (!boot.api) return { failures: reds, fatal: "执行完成但没有暴露出口（unsafeWindow.JAV_MULTITAG 不存在）" };
    if (!boot.api.site || typeof boot.api.site.active !== "function") {
        return { failures: reds, fatal: "api.site.active 不是函数 —— 无法观测站点选择" };
    }
    P("W-0", "整份 src 可执行且 api.site.active 可调用", "出口键 " + Object.keys(boot.api).length + " 个");

    // --- W-1 / W-5：yes 与缺省都能选中 ---------------------------------------
    SEC("2 W-1 开关为 yes / 缺省时 6 站都能被选中");
    for (let i = 0; i < EXPECT_SITES.length; i++) {
        const s = EXPECT_SITES[i];
        // 缺省（从未设置）
        const r1 = makeRunner(srcText, s.href, {});
        if (!r1.ok) { F("W-1-" + s.id, s.id + " 缺省应被选中", "src 执行失败：" + r1.throwMessage); continue; }
        C("W-1-" + s.id, s.id + " 开关缺省 → 被选中", r1.activeId() === s.id, r1.activeId(), s.id,
            "缺省必须 fail-open（缺省当关会让老用户升级后全站失效）");        // 显式 yes
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, s.key, "yes"));
        const r2 = makeRunner(srcText, s.href, store);
        if (!r2.ok) { F("W-5-" + s.id, s.id + " 显式 yes 应被选中", "src 执行失败：" + r2.throwMessage); continue; }
        EQ("W-5-" + s.id, s.id + " 开关显式 yes → 被选中", r2.activeId(), s.id);
    }

    // --- W-2：no 时不被选中，且不塌到别的站 ---------------------------------
    SEC("3 W-2 开关为 no 时该站不被选中（且不塌到别的站）");
    for (let i = 0; i < EXPECT_SITES.length; i++) {
        const s = EXPECT_SITES[i];
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, s.key, "no"));
        const r = makeRunner(srcText, s.href, store);
        if (!r.ok) { F("W-2-" + s.id, s.id + " 关闭后应不被选中", "src 执行失败：" + r.throwMessage); continue; }
        const got = r.activeId();
        EQ("W-2-" + s.id, s.id + " 开关 no → 不被选中（返回 null 而不是别的站）", got, null,
            "塌到别的站会破坏「非目标站点不注入」契约");
    }

    // --- W-2b：关闭一个站不能影响其他站 --------------------------------------
    SEC("4 W-2b 关闭某站不塌别站（同时验多站互不影响）");
    {
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", "no"));
        const r = makeRunner(srcText, "https://www.javbus.com/SSIS-001", store);
        if (!r.ok) F("W-2b-1", "关 javdb 不影响 javbus", "src 执行失败：" + r.throwMessage);
        else EQ("W-2b-1", "关 javdb 后 javbus 页仍选中 javbus", r.activeId(), "javbus");

        const store2 = {};
        store2[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "www.javbus.com__enabled", "no"));
        const r2 = makeRunner(srcText, "https://javdb.com/v/962aeg", store2);
        if (!r2.ok) F("W-2b-2", "关 javbus 不影响 javdb", "src 执行失败：" + r2.throwMessage);
        else EQ("W-2b-2", "关 javbus 后 javdb 页仍选中 javdb", r2.activeId(), "javdb");
    }

    // --- W-3 / W-3b：主机名 ≠ 键名（专治 origin 拼接）-------------------------
    SEC("5 W-3 www.avbase.net 这种「主机名 ≠ 键名」的站能真的关掉");
    {
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "avbase.net__enabled", "no"));
        const r = makeRunner(srcText, "https://www.avbase.net/works/SEI-076", store);
        if (!r.ok) F("W-3a", "avbase 可被真关", "src 执行失败：" + r.throwMessage);
        else EQ("W-3a", "键 avbase.net__enabled=no → www.avbase.net 页不被选中", r.activeId(), null,
            "真实主机 www.avbase.net ≠ 键 avbase.net，若用 origin 拼键则永远关不掉");

        // 反向：按真实 origin 拼出来的错键不应生效
        const store2 = {};
        store2[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "www.avbase.net__enabled", "no"));
        const r2 = makeRunner(srcText, "https://www.avbase.net/works/SEI-076", store2);
        if (!r2.ok) F("W-3b", "反向：origin 拼接键不生效", "src 执行失败：" + r2.throwMessage);
        else EQ("W-3b", "错键 www.avbase.net__enabled=no → avbase 仍被选中（证明确实没在拼 origin）",
            r2.activeId(), "avbase",
            "若这条变红，说明实现改成了 origin 拼接 —— 那 avbase 就会关不掉");
    }

    // --- W-4：注册表必须与 EXPECT_SITES 逐字对齐 ------------------------------
    SEC("6 W-4 注册表 = 已接入站全集（11 站，顺序固定），且不含任何未登记 id");
    {
        const r = makeRunner(srcText, "https://javdb.com/", {});
        if (!r.ok) F("W-4", "注册表与期望站表对齐", "src 执行失败：" + r.throwMessage);
        else {
            let order = [];
            try { order = r.api.site.list().order.slice(); } catch (e) { order = []; }
            EQ("W-4", "已注册适配器 = EXPECT_SITES（11 站，顺序同 Z13 注册顺序）", JSON.stringify(order), JSON.stringify(EXPECT_SITES.map(function (s) { return s.id; })),
                "有开关没实现的站不许注册；已接入的站必须注册（否则 getActiveSiteAdapter 永远选不中它）");
            // t11 后 EXPECT_ORPHANS 为空，原「孤儿 id 不许进注册表」退化为恒真，
            // 故改判「注册表里不许出现任何未登记 id」——同样咬得住「多注册了一个站」。
            const leaked = order.filter(function (id) { return EXPECT_ALL_IDS.indexOf(id) < 0; });
            EQ("W-4b", "注册表不含未登记 id", leaked, []);
            // 反向对照：jav321.com 在 t11 之前是孤儿站、URL 上不选中任何站；
            // t11 把它接成真适配器后，该 URL 必须选中 jav321 —— 这条守住「接入是真接入」。
            const rHref = makeRunner(srcText, "https://jav321.com/", {});
            if (rHref.ok) EQ("W-4c", "原孤儿站 URL（jav321.com）现在必须选中 jav321", rHref.activeId(), "jav321",
                "有开关没实现 ≠ 有实现；接成真适配器后必须能选中");
            else F("W-4c", "原孤儿站 URL 选中 jav321", "src 执行失败：" + rHref.throwMessage);
        }
    }

    // --- W-6：非目标站点仍返回 null ------------------------------------------
    SEC("7 W-6 非目标站点仍返回 null（不许兜底成默认站）");
    {
        const cases = ["https://example.com/", "https://www.google.com/search?q=1", "https://github.com/"];
        for (let i = 0; i < cases.length; i++) {
            const r = makeRunner(srcText, cases[i], {});
            if (!r.ok) { F("W-6-" + (i + 1), "非目标站点不注入 " + cases[i], "src 执行失败：" + r.throwMessage); continue; }
            EQ("W-6-" + (i + 1), "非目标站点 " + cases[i] + " → null", r.activeId(), null,
                "兜底成 javdb 会把「不是目标站」变成「永远是 javdb」");
        }
    }

    // --- W-6b：所有已启用站都被关掉时仍返回 null ----------------------------
    SEC("8 W-6b 6 站全关时任何页面都返回 null（而不是兜底）");
    {
        const allOff = {};
        EXPECT_SITES.forEach(function (s) { allOff[s.key] = "no"; });
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(allOff);
        for (let i = 0; i < EXPECT_SITES.length; i++) {
            const s = EXPECT_SITES[i];
            const r = makeRunner(srcText, s.href, store);
            if (!r.ok) { F("W-6b-" + s.id, "全关时 " + s.id + " 页返回 null", "src 执行失败：" + r.throwMessage); continue; }
            EQ("W-6b-" + s.id, "全关时 " + s.id + " 页 → null", r.activeId(), null);
        }
    }

    // --- W-7：有缓存，不每次 parse ------------------------------------------
    SEC("9 W-7 设置读取有缓存（连续 N 次调用不产生 N 次 JSON.parse）");
    {
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", "yes"));
        const r = makeRunner(srcText, "https://javdb.com/v/962aeg", store);
        if (!r.ok) F("W-7", "读取有缓存", "src 执行失败：" + r.throwMessage);
        else {
            const before = r.box.counts.jsonParse;
            const N = 40;
            const t0 = Date.now();
            for (let i = 0; i < N; i++) r.activeId();
            const elapsed = Date.now() - t0;
            const delta = r.box.counts.jsonParse - before;
            C("W-7a", "连续 " + N + " 次选择只解析 ≤1 次设置 JSON", delta <= 1, delta, "<=1",
                "每次调用都 JSON.parse 会在列表页逐卡路径上放大成性能问题");
            C("W-7b", "连续 " + N + " 次选择耗时 < 2000ms", elapsed < 2000, elapsed + "ms", "<2000ms");
        }
    }

    // --- W-7c：缓存随写入失效（改设置后立刻生效）----------------------------
    SEC("10 W-7c 缓存随写入失效（同一个运行器里改设置立刻生效）");
    {
        const r = makeRunner(srcText, "https://javdb.com/v/962aeg", {});
        if (!r.ok) F("W-7c", "缓存随写入失效", "src 执行失败：" + r.throwMessage);
        else {
            const first = r.activeId();
            const store = {};
            store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", "no"));
            r.setSettings(store);
            const second = r.activeId();
            EQ("W-7c-1", "初始（缺省）选中 javdb", first, "javdb");
            EQ("W-7c-2", "写入 no 后立刻不选中（缓存已失效）", second, null,
                "这是「以 raw 作版本号」设计的关键：错误只会持续到下一次读");
            // 再写回 yes
            const store2 = {};
            store2[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", "yes"));
            r.setSettings(store2);
            EQ("W-7c-3", "写回 yes 后立刻恢复选中", r.activeId(), "javdb");
        }
    }

    // --- W-8：非法设置不抛错 -------------------------------------------------
    SEC("11 W-8 设置为非法 JSON 时不抛错、按缺省（开启）继续");
    {
        const store = {};
        store[SETTINGS_STORAGE_KEY] = "{ 这不是合法 JSON ";
        const r = makeRunner(srcText, "https://javdb.com/v/962aeg", store);
        if (!r.ok) F("W-8", "非法设置不崩", "src 执行失败：" + r.throwMessage);
        else {
            const id = r.activeId();
            C("W-8a", "非法 JSON → 不抛错且按缺省选中 javdb", id, "javdb");
            const errLogs = r.box.errors.filter(function (s) { return s.indexOf("读取站点开关设置失败") >= 0; });
            C("W-8b", "非法 JSON 有可诊断的错误日志", errLogs.length >= 1, errLogs.length, ">=1",
                "静默吞掉会让「设置损坏」表现成「站点莫名其妙全开」");
        }
    }

    // --- W-9：关闭值形态容错 -------------------------------------------------
    SEC("12 W-9 关闭值写法容错（no/false/0/off 都算关；其他算开）");
    {
        const offValues = ["no", "false", "0", "off", "NO", " off "];
        for (let i = 0; i < offValues.length; i++) {
            const store = {};
            store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", offValues[i]));
            const r = makeRunner(srcText, "https://javdb.com/v/962aeg", store);
            const got = r.ok ? r.activeId() : "__SRC_THREW__";
            EQ("W-9-off-" + i, "值 " + JSON.stringify(offValues[i]) + " → 关闭", got, null);
        }
        const onValues = ["yes", "true", "1", "", "随便什么"];
        for (let i = 0; i < onValues.length; i++) {
            const store = {};
            store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "javdb.com__enabled", onValues[i]));
            const r = makeRunner(srcText, "https://javdb.com/v/962aeg", store);
            const got = r.ok ? r.activeId() : "__SRC_THREW__";
            EQ("W-9-on-" + i, "值 " + JSON.stringify(onValues[i]) + " → 开启（不做惊喜解释）", got, "javdb");
        }
    }

    // --- W-10：日志可诊断 ----------------------------------------------------
    SEC("13 W-10 被关闭而跳过时留下可诊断日志");
    {
        const store = {};
        store[SETTINGS_STORAGE_KEY] = JSON.stringify(makeStore({}, "onejav.com__enabled", "no"));
        const r = makeRunner(srcText, "https://onejav.com/torrent/snos422", store);
        if (!r.ok) F("W-10", "跳过有日志", "src 执行失败：" + r.throwMessage);
        else {
            const hit = r.box.logs.filter(function (s) { return s.indexOf("已被用户关闭") >= 0 && s.indexOf("onejav") >= 0; });
            C("W-10a", "被关闭跳过时日志含站名与键名", hit.length >= 1, hit.length, ">=1",
                "没有日志的话，用户「我明明关了」将无从排查");
            const withKey = hit.filter(function (s) { return s.indexOf("onejav.com__enabled") >= 0; });
            C("W-10b", "日志里带上具体键名（便于用户核对设置中心）", withKey.length >= 1, withKey.length, ">=1");
        }
    }

    return { failures: reds, fatal: null };
}

function makeStore(base, key, value) {
    const o = Object.assign({}, base || {});
    o[key] = value;
    return o;
}

// ---------------------------------------------------------------- 自证（变异体）
const MUTATIONS = [
    {
        id: "MUT1",
        name: "删掉 getActiveSiteAdapter 里的开关判定（回到 t99 之前的死配置状态）",
        expect: ["W-2-javdb", "W-2-javbus", "W-2-onejav", "W-2-avbase", "W-2-fc2db", "W-2-fc2cmadb", "W-3a"],
        find: "if (!isSiteEnabled(adapter.id)) {",
        replace: "if (false && !isSiteEnabled(adapter.id)) {"
    },
    {
        id: "MUT2",
        name: "把 avbase 的键改成真实 origin 拼接（www.avbase.net__enabled）—— 复现「猜 origin」缺陷",
        // 期望红四条，全部是「avbase 从此关不掉」的直接后果，缺一条就说明门有洞：
        //   W-3a      —— 用真键 avbase.net__enabled=no 关不掉；
        //   W-3b      —— 反向证伪失效（错键现在真的生效了）；
        //   W-2-avbase —— 「开关 no 时不被选中」这条通用断言也应当红；
        //   W-6b-avbase —— 「全关时返回 null」也应当红（avbase 是全关里唯一漏网的）。
        // 第一版只写了 W-3a/W-3b，于是 MUT2-5「精准咬合」误报额外红 —— 是**期望表写漏**，
        // 不是断言太松；补全期望表，断言一条未动。
        expect: ["W-3a", "W-3b", "W-2-avbase", "W-6b-avbase"],
        find: 'avbase: { key: "avbase.net__enabled", orphan: false }',
        replace: 'avbase: { key: "www.avbase.net__enabled", orphan: false }'
    },
    {
        id: "MUT3",
        name: "缺省改为 fail-closed（读不到就当关闭）—— 复现「老用户升级后全站失效」",
        expect: ["W-1-javdb", "W-1-javbus", "W-1-onejav", "W-1-avbase", "W-1-fc2db", "W-1-fc2cmadb"],
        find: "if (!Object.prototype.hasOwnProperty.call(settings, key)) return true;",
        replace: "if (!Object.prototype.hasOwnProperty.call(settings, key)) return false;"
    },
    {
        id: "MUT4",
        name: "把「跳过」改成「兜底成列表第一个站」—— 复现「非目标站点也注入」契约破坏",
        expect: ["W-2-avbase", "W-6-1", "W-6-2", "W-6-3"],
        find: "activeSiteId = null;\n        return null;",
        replace: "activeSiteId = siteOrder.length ? siteOrder[0] : null;\n        return siteOrder.length ? siteRegistry[siteOrder[0]] : null;"
    },
    {
        id: "MUT5",
        name: "取消缓存（每次都重新 parse）—— 复现「逐次 JSON.parse」性能退化",
        expect: ["W-7a"],
        find: "if (raw === siteSwitchCacheRaw && siteSwitchCacheObj) return siteSwitchCacheObj;",
        replace: "if (false) return siteSwitchCacheObj;"
    }
];

function runSelfTest(srcText) {
    console.log("");
    console.log("==============================================================================");
    console.log("自证：变异体必须红在预期断言上；正对照（真实 src）必须全绿");
    console.log("==============================================================================");

    const tmpRoot = path.join(require("os").tmpdir(), "javmt_t99_selftest_" + Date.now().toString(36));
    try { fs.mkdirSync(tmpRoot, { recursive: true }); } catch (e) { /* ignore */ }

    let stPass = 0;
    let stFail = 0;

    // 正对照：真实 src 必须 0 红（防「门恒红」也能把自证骗绿）
    const posReds = analyze(srcText, { silent: true }).failures;
    if (posReds.length === 0) { stPass++; console.log("  [PASS] POS 正对照：真实 src 零红"); }
    else { stFail++; console.log("  [FAIL] POS 正对照：真实 src 应为零红，实际红 " + JSON.stringify(posReds.map(function (r) { return r.id; }))); }

    for (let i = 0; i < MUTATIONS.length; i++) {
        const mut = MUTATIONS[i];
        const times = srcText.split(mut.find).length - 1;
        if (times !== 1) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-1 变异锚点必须恰好命中 1 次，实际 " + times + " 次（锚点漂了，自证失效）");
            continue;
        }
        stPass++;
        console.log("  [PASS] " + mut.id + "-1 变异锚点命中 1 次");

        const mutated = srcText.replace(mut.find, mut.replace);
        const landed = mutated.split(mut.replace).length - 1;
        if (landed < 1 || mutated === srcText) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-2 变异未真正落地（替换后文本与原文相同或无替换文本）");
            continue;
        }
        stPass++;
        console.log("  [PASS] " + mut.id + "-2 变异真落地（替换文本出现 " + landed + " 次）");

        const mutFile = path.join(tmpRoot, mut.id + ".js");
        try { fs.writeFileSync(mutFile, mutated, "utf8"); } catch (e) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-3 写临时文件失败：" + e.message);
            continue;
        }
        const chk = spawnSync(process.execPath, ["--check", mutFile], { encoding: "utf8" });
        if (chk.status !== 0) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-3 node --check 必须 exit 0（语法坏了就测不出语义），实际 " + chk.status + "：" + String(chk.stderr || "").split("\n")[0]);
            continue;
        }
        stPass++;
        console.log("  [PASS] " + mut.id + "-3 node --check exit 0");

        const res = analyze(mutated, { silent: true });
        const gotIds = res.failures.map(function (r) { return r.id; });
        const missing = mut.expect.filter(function (id) { return gotIds.indexOf(id) < 0; });
        if (res.fatal) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-4 变异后应是「断言变红」而不是「门崩溃」，实际 fatal：" + res.fatal);
        } else if (missing.length > 0) {
            stFail++;
            console.log("  [FAIL] " + mut.id + "-4 预期红断言未红：" + JSON.stringify(missing) + "（实际红：" + JSON.stringify(gotIds) + "）");
        } else {
            stPass++;
            console.log("  [PASS] " + mut.id + "-4 预期红断言全红：" + JSON.stringify(mut.expect) + "（共红 " + gotIds.length + " 条）");
        }
    }

    // 变异体之间不许互相污染：MUT2 只应影响 W-3 组
    {
        const mut2 = MUTATIONS[1];
        const mutated = srcText.replace(mut2.find, mut2.replace);
        const res = analyze(mutated, { silent: true });
        const unexpected = res.failures.map(function (r) { return r.id; }).filter(function (id) { return mut2.expect.indexOf(id) < 0; });
        if (unexpected.length === 0) { stPass++; console.log("  [PASS] MUT2-5 精准咬合：只影响 W-3 组，无额外红"); }
        else { stFail++; console.log("  [FAIL] MUT2-5 精准咬合：出现额外红 " + JSON.stringify(unexpected)); }
    }

    console.log("");
    console.log("== 自证汇总 ==");
    console.log("  通过 " + stPass + " / 失败 " + stFail);
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    return { pass: stPass, fail: stFail };
}

// ---------------------------------------------------------------- 入口
function main() {
    if (!fs.existsSync(SRC_PATH)) fatal("找不到 src 文件", SRC_PATH);
    const srcText = fs.readFileSync(SRC_PATH, "utf8");
    const bytes = Buffer.byteLength(srcText);
    const lines = srcText.split("\n").length;
    const sha = crypto.createHash("sha256").update(srcText, "utf8").digest("hex").toUpperCase();

    console.log("==============================================================================");
    console.log("站点启用开关「读侧接线」运行时门（t99 / 编号 111）");
    console.log("==============================================================================");
    console.log("src = " + SRC_PATH);
    console.log("bytes = " + bytes + " / lines = " + lines);
    console.log("sha256 = " + sha);
    console.log("");
    console.log("本门证明：开关拨到 no 之后该站真的不被选中；缺省按开启；孤儿站不注册；");
    console.log("         非目标站点仍返回 null；读取有缓存；非法设置不崩。");
    console.log("本门不证明：真实浏览器里的注入效果（未做实机验证）。");

    if (process.argv.indexOf("--self-test") >= 0) {
        const st = runSelfTest(srcText);
        console.log("");
        console.log("结果：" + (st.fail === 0 ? "自证通过（变异体咬得住、正对照不恒红）" : "自证失败"));
        process.exit(st.fail > 0 ? 1 : 0);
    }

    const res = analyze(srcText, { silent: false });
    if (res.fatal) fatal(res.fatal, "本门未能进入断言阶段");

    console.log("");
    console.log("== 汇总 ==");
    console.log("  结果：PASS " + passCount + " / FAIL " + failCount + " / SKIP " + skipCount + " / WARN " + warnCount);
    if (failCount > 0) {
        console.log("  红在：" + failures.map(function (f) { return f.id; }).join(", "));
        process.exit(1);
    }
    console.log("  全部断言通过。");
    process.exit(0);
}

main();
