#!/usr/bin/env node
/**
 * v02gates/harness.js —— 整脚本求值台（行为门的执行底座）
 *
 * 定位：**沙箱，不是真机**。它能证明「代码被真正驱动后有没有产生承诺的效果」，
 * 不能证明「在真实 Tampermonkey + 真实站点 DOM 上表现正确」。后者只能靠 reviewer-b 的 bsk 实机验收。
 *
 * 与 V0.01 verify_cold_start.js 的区别（为什么不复用）：
 *   cold_start 只证明「加载不抛异常 + 出口挂上了 + 六条日志按序出现」，
 *   它**从不驱动任何用户可见动作** —— 这正是「门禁全绿却基本不可用」的结构性原因。
 *   本台在其基础上增加三件事：
 *     ① 可注入设置：调用方给一份 settings 快照，脚本读到的就是那份（用于验键名是否真的接上）；
 *     ② 可注入网络：fetch / GM_xmlhttpRequest 由调用方按 URL 决定返回什么（用于验通道选择是否正确）；
 *     ③ 可观测：所有 toast / 写入 / 广播 / 网络请求都被记录，供断言「效果发生了没有」。
 *
 * 用法：
 *   const H = require("./harness");
 *   const run = H.boot({ settings: {...}, net: function(url){...} });
 *   run.api.duplicate.checkDuplicate("ABC-123", { settings: {...} })
 *
 * 零第三方依赖；不联网；不写文件。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..", "..");

function srcPath() {
    const p = process.env.JAVMT_SRC || process.env.JAV_MULTITAG_SRC || "";
    return p ? path.resolve(p) : path.join(ROOT, "src", "JAV-MultiTag.user.js");
}

// ============================================================================
// §1 最小 DOM / jQuery 替身
// ============================================================================
function makeElement(tag, doc) {
    const el = {
        tagName: String(tag || "div").toUpperCase(),
        nodeType: 1,
        ownerDocument: doc || null,
        style: {},
        dataset: {},
        attributes: {},
        childNodes: [],
        children: [],
        parentNode: null,
        _text: "",
        _html: "",
        value: "",
        className: "",
        id: "",
        href: "",
        src: "",
        classList: {
            add: function () {}, remove: function () {}, contains: function () { return false; },
            toggle: function () { return false; }
        },
        addEventListener: function () {}, removeEventListener: function () {},
        dispatchEvent: function () { return true; },
        appendChild: function (c) { this.children.push(c); if (c) c.parentNode = this; return c; },
        removeChild: function (c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        insertBefore: function (a, b) { this.children.push(a); if (a) a.parentNode = this; return a; },
        setAttribute: function (k, v) { this.attributes[k] = String(v); },
        getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
        removeAttribute: function (k) { delete this.attributes[k]; },
        hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
        querySelector: function () { return null; },
        querySelectorAll: function () { return []; },
        getElementsByTagName: function () { return []; },
        getBoundingClientRect: function () { return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0 }; },
        focus: function () {}, blur: function () {}, click: function () { this._clicked = true; },
        scrollIntoView: function () {}, matches: function () { return false; },
        cloneNode: function () { return makeElement(this.tagName, doc); },
        closest: function () { return null; },
        contains: function () { return false; }
    };
    Object.defineProperty(el, "textContent", {
        get: function () { return this._text; },
        set: function (v) { this._text = String(v); },
    });
    Object.defineProperty(el, "innerHTML", {
        get: function () { return this._html; },
        set: function (v) { this._html = String(v); },
    });
    Object.defineProperty(el, "innerText", {
        get: function () { return this._text; },
        set: function (v) { this._text = String(v); },
    });
    return el;
}

/**
 * jQuery 替身：链式 no-op + 记录被创建/插入的节点，供「界面是否真的长出东西」断言。
 * 未实现的方法由 Proxy 兜底成 no-op 链，避免「替身缺方法」被误判成「源码有 bug」。
 */
function makeJQuery(env) {
    const registry = [];

    function wrap(nodes, prev) {
        const obj = {
            __isJq: true,
            length: nodes.length,
            0: nodes[0],
            nodes: nodes,
            jquery: "3.7.1",
        };
        const rec = function (name) {
            return function () {
                env.log.push({ kind: "jq", name: name, args: Array.prototype.slice.call(arguments).map(function (a) {
                    return typeof a === "string" ? a : (a && a.tagName) || typeof a;
                }) });
                const args = arguments;
                if (name === "append" || name === "prepend" || name === "after" || name === "before" || name === "html") {
                    Array.prototype.forEach.call(args, function (a) {
                        if (a && a.__isJq) a.nodes.forEach(function (n) { nodes.push(n); registry.push(n); });
                        else if (a && a.tagName) { nodes.push(a); registry.push(a); }
                        else if (typeof a === "string") { const e = makeElement("div", env.document); e._html = a; nodes.push(e); registry.push(e); }
                    });
                    return obj;
                }
                if (name === "text" || name === "val") {
                    if (args.length === 0) return nodes.length ? (name === "val" ? nodes[0].value : nodes[0]._text) : "";
                    nodes.forEach(function (n) { if (name === "val") n.value = args[0]; else n._text = String(args[0]); });
                    return obj;
                }
                if (name === "attr") {
                    if (args.length === 1) return nodes.length ? nodes[0].getAttribute(args[0]) : undefined;
                    nodes.forEach(function (n) { n.setAttribute(args[0], args[1]); });
                    return obj;
                }
                if (name === "get" || name === "index") return nodes[args.length ? args[0] : 0] || null;
                if (name === "each") {
                    nodes.forEach(function (n, i) { args[0].call(n, i, n); });
                    return obj;
                }
                if (name === "parent" || name === "closest" || name === "find" || name === "children" || name === "first" || name === "last" || name === "eq" || name === "filter" || name === "not") {
                    return wrap([], obj);
                }
                if (name === "is") return false;
                if (name === "hasClass") return false;
                return obj;
            };
        };
        const handler = {
            get: function (target, prop) {
                if (prop in target) return target[prop];
                if (typeof prop !== "string") return undefined;
                if (prop === "then") return undefined;
                return rec(prop);
            }
        };
        return new Proxy(obj, handler);
    }

    const JQ = function (selector) {
        if (selector === undefined || selector === null) return wrap([], null);
        if (selector && selector.__isJq) return selector;
        if (selector && selector.tagName) return wrap([selector], null);
        if (typeof selector === "function") { try { selector(JQ); } catch (e) { env.log.push({ kind: "readyThrow", e: String(e && e.message) }); } return wrap([], null); }
        return wrap(env.querySelectorAllToNodes(selector), null);
    };
    JQ.fn = {};
    JQ.each = function (arr, cb) { (arr || []).forEach(function (v, i) { cb(i, v); }); };
    JQ.extend = function () { return Object.assign.apply(Object, [{}].concat(Array.prototype.slice.call(arguments))); };
    JQ.isArray = Array.isArray;
    JQ.trim = function (s) { return String(s == null ? "" : s).trim(); };
    JQ.parseJSON = function (s) { try { return JSON.parse(s); } catch (e) { return null; } };
    JQ.ajax = function () { return { then: function () { return this; }, catch: function () { return this; }, done: function () { return this; }, fail: function () { return this; } }; };
    JQ.getJSON = JQ.ajax;
    JQ.registry = registry;
    return JQ;
}

// ============================================================================
// §2 存储替身
// ============================================================================
function makeStorage() {
    const map = new Map();
    return {
        map: map,
        getItem: function (k) { return map.has(String(k)) ? map.get(String(k)) : null; },
        setItem: function (k, v) { map.set(String(k), String(v)); },
        removeItem: function (k) { map.delete(String(k)); },
        clear: function () { map.clear(); },
        key: function (i) { return Array.from(map.keys())[i] || null; },
        get length() { return map.size; },
    };
}

// ============================================================================
// §3 网络替身（fetch + GM_xmlhttpRequest 都记进 net.calls）
// ============================================================================
function makeNet(spec) {
    const calls = [];
    const decide = typeof spec === "function" ? spec : function () { return { status: 200, text: "{}" }; };

    function respond(url, method, via) {
        calls.push({ url: url, method: method, via: via });
        let r;
        try { r = decide(url, method, via) || {}; } catch (e) { r = { status: 0, throw: e }; }
        if (r.throw) return { throw: r.throw };
        return { status: r.status == null ? 200 : r.status, text: r.text == null ? "" : r.text, json: r.json };
    }

    const fetchStub = function (url, opts) {
        const o = opts || {};
        const r = respond(String(url), String(o.method || "GET"), "fetch");
        if (r.throw) return Promise.reject(r.throw);
        const text = r.json !== undefined ? JSON.stringify(r.json) : r.text;
        return Promise.resolve({
            ok: r.status >= 200 && r.status < 300,
            status: r.status,
            statusText: "",
            text: function () { return Promise.resolve(text); },
            json: function () {
                try { return Promise.resolve(JSON.parse(text)); } catch (e) { return Promise.reject(e); }
            },
            headers: { get: function () { return null; } },
        });
    };

    const gmXhr = function (details) {
        const d = details || {};
        const r = respond(String(d.url), String(d.method || "GET"), "GM_xmlhttpRequest");
        const resp = {
            status: r.status,
            statusText: "",
            responseText: r.json !== undefined ? JSON.stringify(r.json) : r.text,
            responseHeaders: "content-type: application/json\r\n",
            finalUrl: d.url,
        };
        setTimeout(function () {
            try {
                if (r.throw) {
                    if (typeof d.onerror === "function") d.onerror({ error: String(r.throw) });
                    return;
                }
                if (typeof d.onload === "function") d.onload(resp);
            } catch (e) { /* 记录在 log 里，不打断求值 */ }
        }, 0);
        return { abort: function () {} };
    };

    return { calls: calls, fetch: fetchStub, gmXhr: gmXhr, decide: decide };
}

// ============================================================================
// §4 整脚本求值
// ============================================================================
/**
 * @param {{settings?:object, net?:function, url?:string, extraGlobals?:object, timeoutMs?:number, storageSeed?:object}} opt
 * @returns {{ok:boolean, api:object|null, log:Array, errors:Array, storage:object, net:object, sandbox:object, win:object}}
 */
function boot(opt) {
    const o = opt || {};
    const log = [];
    const errors = [];
    const storage = makeStorage();
    if (o.storageSeed) Object.keys(o.storageSeed).forEach(function (k) { storage.setItem(k, o.storageSeed[k]); });
    if (o.settings) storage.setItem("javmt_setting", JSON.stringify(o.settings));

    const net = makeNet(o.net);

    const doc = {
        readyState: "complete",
        location: { href: o.url || "https://javdb.com/", origin: "https://javdb.com", hostname: "javdb.com", pathname: "/", search: "" },
        documentElement: null,
        head: null,
        body: null,
        title: "",
        cookie: "",
        createElement: function (t) { return makeElement(t, doc); },
        createTextNode: function (t) { const e = makeElement("#text", doc); e._text = String(t); return e; },
        querySelector: function () { return null; },
        querySelectorAll: function () { return []; },
        getElementById: function () { return null; },
        getElementsByClassName: function () { return []; },
        getElementsByTagName: function () { return []; },
        addEventListener: function () {}, removeEventListener: function () {},
        dispatchEvent: function () { return true; },
        execCommand: function () { return true; },
    };
    doc.documentElement = makeElement("html", doc);
    doc.head = makeElement("head", doc);
    doc.body = makeElement("body", doc);
    doc.documentElement.appendChild(doc.head);
    doc.documentElement.appendChild(doc.body);

    function querySelectorAllToNodes() { return []; }

    const JQ = makeJQuery({ log: log, document: doc, querySelectorAllToNodes: querySelectorAllToNodes });

    const win = {
        location: doc.location,
        document: doc,
        navigator: { clipboard: { writeText: function (t) { log.push({ kind: "clipboard", text: String(t) }); return Promise.resolve(); } }, userAgent: "gate" },
        localStorage: storage,
        sessionStorage: makeStorage(),
        setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: setInterval, clearInterval: clearInterval,
        addEventListener: function (type, fn) { log.push({ kind: "win.on", type: type }); },
        removeEventListener: function () {},
        fetch: net.fetch,
        btoa: function (s) { return Buffer.from(String(s), "binary").toString("base64"); },
        atob: function (s) { return Buffer.from(String(s), "base64").toString("binary"); },
        URL: { createObjectURL: function () { return "blob:gate"; }, revokeObjectURL: function () {} },
        Blob: function (parts) { this.parts = parts; this.size = String(parts && parts[0] || "").length; },
        alert: function (m) { log.push({ kind: "alert", text: String(m) }); },
        confirm: function () { return true; },
        prompt: function () { return null; },
        getComputedStyle: function () { return { getPropertyValue: function () { return ""; } }; },
        matchMedia: function () { return { matches: false, addListener: function () {}, addEventListener: function () {} }; },
        requestAnimationFrame: function (fn) { return setTimeout(fn, 0); },
        MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
        IntersectionObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
        console: { log: function () {}, info: function () {}, warn: function () {}, error: function () {}, debug: function () {} },
        $: JQ, jQuery: JQ,
    };
    win.window = win;
    win.self = win;
    win.top = win;
    win.parent = win;
    win.globalThis = win;

    const gmStore = new Map();
    const gm = {
        GM_getValue: function (k, d) { return gmStore.has(k) ? gmStore.get(k) : d; },
        GM_setValue: function (k, v) { gmStore.set(k, v); },
        GM_deleteValue: function (k) { gmStore.delete(k); },
        GM_listValues: function () { return Array.from(gmStore.keys()); },
        GM_setClipboard: function (t) { log.push({ kind: "gmClipboard", text: String(t) }); },
        GM_xmlhttpRequest: net.gmXhr,
        GM_addStyle: function (css) { log.push({ kind: "gmStyle", len: String(css).length }); const s = doc.createElement("style"); s._text = String(css); doc.head.appendChild(s); return s; },
        GM_getResourceText: function () { return ""; },
        GM_info: { script: { version: "gate" } },
        GM_notification: function (m) { log.push({ kind: "gmNotify", text: JSON.stringify(m) }); },
        GM_registerMenuCommand: function (n) { log.push({ kind: "gmMenu", name: String(n) }); },
        GM_openInTab: function (u) { log.push({ kind: "gmOpenTab", url: String(u) }); return { close: function () {} }; },
    };

    const sandbox = Object.assign({}, win, gm, o.extraGlobals || {});
    sandbox.window = win;
    sandbox.document = doc;
    sandbox.unsafeWindow = win;
    sandbox.globalThis = sandbox;
    sandbox.indexedDB = undefined;          // 归档库不可用：走 localStorage 快路径（与真机降级同构）
    sandbox.BroadcastChannel = function (name) {
        this.name = name;
        this.postMessage = function (m) { log.push({ kind: "broadcast", channel: name, msg: m }); };
        this.close = function () {};
        this.onmessage = null;
    };
    sandbox.customElements = { define: function () {}, get: function () { return null; } };

    const file = srcPath();
    if (!fs.existsSync(file)) {
        return { ok: false, api: null, log: log, errors: [{ kind: "missing-source", file: file }], storage: storage, net: net, sandbox: sandbox, win: win };
    }
    const raw = fs.readFileSync(file, "utf8");

    const ctx = vm.createContext(sandbox);
    let threw = null;
    try {
        vm.runInContext(raw, ctx, { filename: file, timeout: o.timeoutMs || 20000 });
    } catch (e) {
        threw = e;
        errors.push({ kind: "top-level-throw", message: String(e && e.message), stack: String(e && e.stack || "").split("\n").slice(0, 6).join("\n") });
    }

    const api = sandbox.unsafeWindow && sandbox.unsafeWindow.JAV_MULTITAG ? sandbox.unsafeWindow.JAV_MULTITAG : (sandbox.JAV_MULTITAG || null);

    // 让挂起的 Promise/定时器有机会跑完（写后广播、异步归档、toast 超时等）
    return {
        ok: !threw && !!api,
        api: api,
        threw: threw,
        log: log,
        errors: errors,
        storage: storage,
        gmStore: gmStore,
        net: net,
        sandbox: sandbox,
        win: win,
        doc: doc,
        $: JQ,
        /** 让微任务/宏任务冲刷若干轮（不联网、有上限，避免挂死门禁） */
        flush: function (rounds) {
            const n = rounds || 6;
            let p = Promise.resolve();
            for (let i = 0; i < n; i++) p = p.then(function () { return new Promise(function (r) { setTimeout(r, 0); }); });
            return p;
        },
    };
}

module.exports = { boot: boot, srcPath: srcPath, makeStorage: makeStorage, makeNet: makeNet, ROOT: ROOT };
