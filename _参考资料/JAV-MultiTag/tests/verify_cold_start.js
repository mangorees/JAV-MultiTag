#!/usr/bin/env node
/**
 * verify_cold_start.js —— 整脚本冷启动冒烟门（编号 093 / t78）
 *
 * ⚠️ 先读这段：本门能证明什么、不能证明什么
 * ---------------------------------------------------------------------------
 * 【能证明】把 `src/JAV-MultiTag.user.js` **整个文件**一次性放进 vm 执行：
 *   - 脚本能加载、顶层语句不抛异常（S-1）
 *   - `bootstrap()` 真的被调用并跑到最后一行（S-2）
 *   - 对外出口 `unsafeWindow.JAV_MULTITAG` 真的挂上了、是对象（S-3）
 *   - 出口顶层键与 067/`verify_api_surface.js` 的声明清单**数量与键名全等**（S-4）
 *   - 列表页 UI 装配单步抛错时，bootstrap 不中断、出口仍然暴露（S-5）
 *   - 冷启动结束后没有未捕获的异步错误（S-6）
 *
 * 【不能证明】本门用的是**自建最小 DOM / jQuery 替身，不是真浏览器**。
 *   它证明不了「在真实 Tampermonkey + 真实 javdb/javbus 页面上行为正确」。
 *   替身与真实的差异见报告 093 §2 表（find 无 Sizzle 引擎、无 CSS 级联、
 *   IndexedDB 无事务语义、无事件冒泡等）。**静态门 ≠ 运行门 ≠ 实机门**（078 §6）。
 *
 * 【为什么需要这道门】在此之前 22 个门禁没有任何一个把整个 src 一次性执行过：
 *   全部是「按区标记切片 → 只拼需要的几段 → vm.runInContext」。
 *   `verify_phase0_timing.js` 虽然提到 bootstrap，但只做文本正则统计
 *   （A6-5「存在 bootstrap() 调用点」、A6-6「调用点都在 Z13 之后」），
 *   **从来没执行过 bootstrap()**。于是「脚本一加载就抛异常」在 22 门全绿下完全隐形：
 *   - bootstrap 里某句引用了未定义的东西
 *   - api.xxx 装配顺序错了
 *   - 某个 try/catch 外面还有一句会炸的初始化代码
 *   082（有定义无调用）、085（F1 写入链路未闭环）是同一类病的不同切面：
 *   **门证明「零件写对了」，从不证明「整机通电转得起来」。**
 *
 * 用法：
 *   node tests/verify_cold_start.js                    # 常态跑（正对照：真实 src）
 *   node tests/verify_cold_start.js --self-test        # 跑内置 6 组变异体，自证「红得起来」
 *   JAVMT_SRC=<绝对路径副本> node tests/verify_cold_start.js   # 对副本跑（外部负对照）
 *
 * 退出码：0 = 无 FAIL；1 = 至少一条 FAIL；2 = 前置/锚点失效（抽取不到 src 或声明清单）
 *
 * 设计要点（为什么这么写）：
 *   1) **不执行分片、只执行整体**：`vm.runInContext(SRC_TEXT)` 一次跑完，任何顶层顺序问题都会暴露。
 *   2) **暴露键名不硬编码**：从 src 里扫 `targetWin.<KEY> = api` 得到真实键名。
 *      任务单写的 `__JAVMT__` 是猜测，实测是 `JAV_MULTITAG`（差一点就写成一条永远 FAIL 的断言）。
 *   3) **S-4 的对账清单不抄在脚本里**：直接解析 `tests/verify_api_surface.js` 的 DECLARED，
 *      并**排除 planned 项**（`api.sync` / `api.mediaTool` 设计已定未落码）。
 *      抄第二份清单就会漂移 —— 这正是 067 D2「声明清单必须硬编码且单一来源」的教训的反面用法：
 *      清单只有一份（在 067 的脚本里），本门只做**消费者**。
 *   4) **S-2 无打点计数器可用**：`bootstrap` 是 IIFE 内的函数声明、不对外暴露，
 *      加计数器必须改 src（明令禁止）。故 S-2 用**有序副作用指纹**证明「被调用且跑到最后一行」：
 *      注册 javdb → 注册 javbus → 激活适配器 → 页面判定快照 → 列表页分支 → 迁移护栏，
 *      六条日志必须按序出现。负对照②（注释掉 `bootstrap();`）证明这条断言咬得住。
 *   5) **IndexedDB 替身必须异步**（data-eng 在 041 定的红线）：
 *      同步 resolve 会掩盖真实的时序 bug（`openDuplicateDb()` 的 Promise 永远不会在加载期 settle）。
 *   6) **零第三方依赖**（只用 fs / path / vm / crypto）、不联网、不写任何文件。
 *   7) 本门**无 gate 开关，常态跑**（与 087 TDZ 门同待遇）：这是「整机通电」的最低证据，
 *      不该由人决定要不要开。
 */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

// ============================================================================
// §1 路径与环境
// ============================================================================
const ROOT = path.resolve(__dirname, "..");
const SRC_PATH = process.env.JAVMT_SRC || path.join(ROOT, "src", "JAV-MultiTag.user.js");
const API_SURFACE_PATH = path.join(__dirname, "verify_api_surface.js");
const SELF_TEST = process.argv.indexOf("--self-test") >= 0;
const VM_TIMEOUT_MS = 20000;

// ============================================================================
// §2 断言框架（与 083/087 同版式，便于统一读数）
// ============================================================================
let passCount = 0;
let failCount = 0;
let skipCount = 0;
let warnCount = 0;
const failures = [];
const warnings = [];

function pass(id, name, detail) {
  passCount++;
  console.log("[PASS] " + id + " " + name + (detail ? " | " + detail : ""));
}
function fail(id, name, detail) {
  failCount++;
  failures.push({ id: id, name: name, detail: detail || "" });
  console.log("[FAIL] " + id + " " + name + (detail ? " | " + detail : ""));
}
function skip(id, name, reason) {
  skipCount++;
  console.log("[SKIP] " + id + " " + name + " | 原因=" + reason);
}
function warn(id, name, detail) {
  warnCount++;
  warnings.push({ id: id, name: name, detail: detail || "" });
  console.log("[WARN] " + id + " " + name + (detail ? " | " + detail : ""));
}
function section(title) {
  console.log("");
  console.log("=".repeat(78));
  console.log(title);
  console.log("=".repeat(78));
}
function info(msg) {
  console.log("       " + msg);
}
function fatal(title, detail) {
  console.log("");
  console.log("[FATAL] " + title + (detail ? " | " + detail : ""));
  console.log("\n退出码 2：前置条件不成立，未产出任何断言结果。");
  process.exit(2);
}

// ============================================================================
// §3 浏览器环境替身（只实现 src 真实调用到的成员）
// ============================================================================
const LOGS = [];

/** 最小 DOM 元素替身。src 冷启动期不做真实渲染，这里只求「不炸 + 可链式」。 */
function makeElement(tagName) {
  const el = {
    tagName: String(tagName || "div").toUpperCase(),
    nodeType: 1,
    nodeName: String(tagName || "div").toUpperCase(),
    length: 1,
    style: {},
    dataset: {},
    attributes: {},
    childNodes: [],
    children: [],
    parentNode: null,
    textContent: "",
    innerHTML: "",
    innerText: "",
    value: "",
    className: "",
    classList: {
      add: function () {}, remove: function () {}, contains: function () { return false; },
      toggle: function () { return false; }
    },
    addEventListener: function () {}, removeEventListener: function () {},
    dispatchEvent: function () { return true; },
    appendChild: function (c) { return c; },
    removeChild: function (c) { return c; },
    insertBefore: function (a) { return a; },
    setAttribute: function (k, v) { this.attributes[k] = String(v); },
    getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
    removeAttribute: function (k) { delete this.attributes[k]; },
    hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    getElementsByTagName: function () { return []; },
    getBoundingClientRect: function () { return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0 }; },
    focus: function () {}, blur: function () {}, click: function () {},
    scrollIntoView: function () {},
    matches: function () { return false; },
    cloneNode: function () { return makeElement(this.nodeName); }
  };
  return el;
}

/**
 * 最小 jQuery 替身。
 * 只实现 src 真实调用到的方法（可用 `grep` 复核：find/attr/css/on/text/append/
 * removeAttr/children/show/prepend/parent/get/each/before/hide/after/closest/first）。
 * 未实现的方法由 Proxy 兜底成 no-op 链，避免「替身缺方法」被误判成「源码有 bug」。
 */
function makeJQuery(config) {
  const cfg = config || {};
  const throwOn = cfg.throwOnSelector || null;

  function JQ(selector) {
    if (selector === undefined || selector === null) return wrap([], null);
    if (selector && selector.__isJq) return selector;
    const sel = typeof selector === "string" ? selector : null;
    if (sel && throwOn && sel.indexOf(throwOn) >= 0) {
      throw new Error("[替身故意抛错] 选择器=" + sel);
    }
    if (sel) {
      const hits = cfg.hitSelectors || [];
      const matched = hits.filter(function (h) { return sel === h || sel.indexOf(h) >= 0; });
      if (!matched.length) return wrap([], sel);
      return wrap(matched.map(function (h) { return makeElement("div"); }), sel);
    }
    if (typeof selector === "object") return wrap([selector], null);
    return wrap([], null);
  }
  JQ.fn = {};
  JQ.fn.jquery = "3.7.1-stub";
  JQ.each = function (arr, cb) { (arr || []).forEach(function (v, i) { cb(i, v); }); };
  JQ.extend = function (t) { return t; };
  JQ.trim = function (s) { return String(s == null ? "" : s).trim(); };
  JQ.isArray = Array.isArray;
  JQ.noop = function () {};

  function wrap(items, selector) {
    const els = items || [];
    const base = {
      __isJq: true,
      length: els.length,
      selector: selector || "",
      jquery: "3.7.1-stub",
      find: function (s) {
        if (typeof s === "string" && throwOn && s.indexOf(throwOn) >= 0) {
          throw new Error("[替身故意抛错] find 选择器=" + s);
        }
        return wrap([], s);
      },
      attr: function (name, value) {
        if (value !== undefined) {
          els.forEach(function (e) { if (e && e.setAttribute) e.setAttribute(name, value); });
          return this;
        }
        if (!els.length) return undefined;
        const e = els[0];
        if (!e) return undefined;
        if (name === "class") return e.className || e.getAttribute("class") || "";
        const v = e.getAttribute ? e.getAttribute(name) : null;
        return v === null ? undefined : v;
      },
      css: function (name, value) {
        if (value !== undefined) {
          els.forEach(function (e) { if (e && e.style) e.style[name] = value; });
          return this;
        }
        if (!els.length) return "";
        return (els[0] && els[0].style && els[0].style[name]) || "";
      },
      on: function () { return this; },
      off: function () { return this; },
      text: function (value) {
        if (value !== undefined) {
          els.forEach(function (e) { if (e) e.textContent = String(value); });
          return this;
        }
        if (!els.length) return "";
        return (els[0] && els[0].textContent) || "";
      },
      html: function (value) {
        if (value !== undefined) {
          els.forEach(function (e) { if (e) e.innerHTML = String(value); });
          return this;
        }
        if (!els.length) return "";
        return (els[0] && els[0].innerHTML) || "";
      },
      append: function (c) {
        els.forEach(function (e) {
          if (!e) return;
          if (typeof c === "string") { e.innerHTML += c; }
          else if (c && c.nodeType) { e.appendChild(c); }
          else if (c && c.length) { for (let i = 0; i < c.length; i++) e.appendChild(c[i]); }
        });
        return this;
      },
      prepend: function () { return this; },
      before: function () { return this; },
      after: function () { return this; },
      remove: function () { return this; },
      empty: function () { return this; },
      removeAttr: function (name) {
        els.forEach(function (e) { if (e && e.removeAttribute) e.removeAttribute(name); });
        return this;
      },
      children: function () { return wrap([], "children"); },
      parent: function () { return wrap(els.map(function (e) { return e && e.parentNode; }).filter(Boolean), "parent"); },
      closest: function () { return wrap([], "closest"); },
      first: function () { return wrap(els.slice(0, 1), "first"); },
      get: function (i) { return i === undefined ? els.slice() : els[i]; },
      toArray: function () { return els.slice(); },
      each: function (cb) {
        els.forEach(function (e, i) { cb.call(e, i, e); });
        return this;
      },
      map: function (cb) { const out = []; els.forEach(function (e, i) { out.push(cb.call(e, i, e)); }); return wrap(out, "map"); },
      filter: function () { return wrap([], "filter"); },
      show: function () { return this; },
      hide: function () { return this; },
      toggle: function () { return this; },
      val: function () { return ""; },
      is: function () { return false; },
      hasClass: function () { return false; },
      addClass: function () { return this; },
      removeClass: function () { return this; },
      trigger: function () { return this; },
      ready: function (fn) { if (typeof fn === "function") fn(JQ); return this; }
    };
    return new Proxy(base, {
      get: function (target, prop) {
        if (prop in target) return target[prop];
        if (prop === "then") return undefined;
        if (typeof prop === "symbol") return undefined;
        return function () { return target; };
      }
    });
  }

  return JQ;
}

/**
 * 构造沙箱。config:
 *   { hitSelectors: string[], throwOnSelector: string|null, locationHref: string }
 * 返回 { sandbox, logs, asyncErrors, timers, drain(), apiKey, exposeName }
 */
function buildSandbox(config) {
  const cfg = config || {};
  const logs = [];
  const asyncErrors = [];
  const timers = [];

  const sandbox = {};
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;

  sandbox.console = {
    log: function () {
      const parts = Array.prototype.slice.call(arguments).map(function (x) { return String(x); });
      logs.push({ level: "log", text: parts.join(" ") });
    },
    info: function () {
      const parts = Array.prototype.slice.call(arguments).map(function (x) { return String(x); });
      logs.push({ level: "info", text: parts.join(" ") });
    },
    warn: function () {
      const parts = Array.prototype.slice.call(arguments).map(function (x) { return String(x); });
      logs.push({ level: "warn", text: parts.join(" ") });
    },
    error: function () {
      const parts = Array.prototype.slice.call(arguments).map(function (x) { return String(x); });
      logs.push({ level: "error", text: parts.join(" ") });
    },
    debug: function () {}
  };

  const hitSelectors = cfg.hitSelectors || [];
  const docRoot = makeElement("html");
  sandbox.document = {
    readyState: "complete",
    documentElement: docRoot,
    head: makeElement("head"),
    body: makeElement("body"),
    querySelector: function (sel) {
      const hits = hitSelectors.filter(function (h) { return String(sel) === h || String(sel).indexOf(h) >= 0; });
      return hits.length ? makeElement("div") : null;
    },
    querySelectorAll: function (sel) {
      const hits = hitSelectors.filter(function (h) { return String(sel) === h || String(sel).indexOf(h) >= 0; });
      return hits.length ? [makeElement("div")] : [];
    },
    getElementById: function () { return null; },
    getElementsByClassName: function () { return []; },
    getElementsByTagName: function () { return []; },
    createElement: function (tag) { return makeElement(tag); },
    createTextNode: function (t) { const e = makeElement("text"); e.textContent = String(t); return e; },
    createDocumentFragment: function () { return makeElement("fragment"); },
    addEventListener: function () {}, removeEventListener: function () {},
    createEvent: function () { return { initEvent: function () {} }; },
    cookie: ""
  };

  const href = cfg.locationHref || "https://javdb.com/";
  const m = /^(https?:)\/\/([^/]+)(\/.*)?$/.exec(href) || [];
  sandbox.location = {
    href: href,
    origin: (m[1] || "https:") + "//" + (m[2] || "javdb.com"),
    protocol: (m[1] || "https:"),
    host: m[2] || "javdb.com",
    hostname: (m[2] || "javdb.com").replace(/^www\./, ""),
    pathname: m[3] || "/",
    search: "",
    hash: "",
    assign: function () {}, replace: function () {}, reload: function () {},
    toString: function () { return href; }
  };

  sandbox.navigator = { userAgent: "node-cold-start", language: "zh-CN", languages: ["zh-CN"], platform: "win32" };
  sandbox.screen = { width: 1920, height: 1080 };
  sandbox.performance = { now: function () { return Date.now(); } };

  // localStorage：真同步替身（src 全部访问都在 typeof 守卫内）
  const store = new Map();
  sandbox.localStorage = {
    getItem: function (k) { const kk = String(k); return store.has(kk) ? store.get(kk) : null; },
    setItem: function (k, v) { store.set(String(k), String(v)); },
    removeItem: function (k) { store.delete(String(k)); },
    clear: function () { store.clear(); },
    key: function (i) { return Array.from(store.keys())[i] || null; },
    get length() { return store.size; }
  };

  // IndexedDB：**必须异步**（041 红线）。冷启动期 src 只在真正查重时才 open，
  // 但替身若同步 settle 会掩盖「加载期就依赖 IndexedDB 结果」这类时序 bug。
  sandbox.indexedDB = {
    open: function () {
      const req = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
      timers.push(function () {
        try {
          if (typeof req.onerror === "function") {
            req.onerror({ target: req, error: new Error("indexedDB 替身：open 异步失败（冷启动门不提供真实 DB）") });
          }
        } catch (e) { asyncErrors.push("indexedDB.onerror 回调自身抛错：" + String(e && e.message || e)); }
      });
      return req;
    },
    deleteDatabase: function () {
      const req = { onsuccess: null, onerror: null };
      timers.push(function () { if (typeof req.onsuccess === "function") req.onsuccess({ target: req }); });
      return req;
    }
  };

  sandbox.setTimeout = function (fn) {
    const id = timers.length + 1;
    timers.push(function () {
      try { if (typeof fn === "function") fn(); } catch (e) {
        asyncErrors.push("setTimeout 回调抛错：" + String(e && e.message || e));
      }
    });
    return id;
  };
  sandbox.clearTimeout = function () {};
  sandbox.setInterval = function () { return 0; };
  sandbox.clearInterval = function () {};
  sandbox.requestAnimationFrame = function (fn) {
    timers.push(function () {
      try { if (typeof fn === "function") fn(Date.now()); } catch (e) {
        asyncErrors.push("rAF 回调抛错：" + String(e && e.message || e));
      }
    });
    return timers.length;
  };
  sandbox.cancelAnimationFrame = function () {};
  sandbox.queueMicrotask = function (fn) {
    try { if (typeof fn === "function") fn(); } catch (e) {
      asyncErrors.push("queueMicrotask 回调抛错：" + String(e && e.message || e));
    }
  };

  sandbox.Promise = Promise;
  sandbox.Date = Date;
  sandbox.Math = Math;
  sandbox.JSON = JSON;
  sandbox.Map = Map;
  sandbox.Set = Set;
  sandbox.WeakMap = WeakMap;

  // GM_* 空实现（src 用 "GM_" + verb 动态拼接取，不在源码出现字面 token —— A6 红线）
  sandbox.GM_xmlhttpRequest = function () {};
  sandbox.GM_openInTab = function () { return { close: function () {} }; };
  sandbox.fetch = function () { return Promise.reject(new Error("fetch 替身：冷启动门不联网")); };
  sandbox.XMLHttpRequest = function () {
    this.open = function () {}; this.send = function () {}; this.setRequestHeader = function () {};
    this.addEventListener = function () {}; this.abort = function () {};
    this.readyState = 0; this.status = 0; this.responseText = "";
  };
  sandbox.alert = function () {};
  sandbox.confirm = function () { return false; };
  sandbox.open = function () { return null; };

  const JQ = makeJQuery({ hitSelectors: hitSelectors, throwOnSelector: cfg.throwOnSelector || null });
  sandbox.$ = JQ;
  sandbox.jQuery = JQ;
  sandbox.unsafeWindow = sandbox;

  return {
    sandbox: sandbox,
    logs: logs,
    asyncErrors: asyncErrors,
    timers: timers,
    jq: JQ,
    drain: function () {
      let guard = 0;
      while (timers.length && guard++ < 500) {
        const t = timers.shift();
        try { t(); } catch (e) { asyncErrors.push("定时器排空抛错：" + String(e && e.message || e)); }
      }
      if (guard >= 500) asyncErrors.push("定时器排空超过 500 次，可能存在自我复活的递归定时器");
    }
  };
}

// ============================================================================
// §4 执行整个 src
// ============================================================================
function executeWholeSrc(srcText, config) {
  const env = buildSandbox(config);
  const ctx = vm.createContext(env.sandbox);
  const rejected = [];
  function onRejection(reason) {
    rejected.push(String((reason && reason.message) || reason));
  }
  process.on("unhandledRejection", onRejection);
  let thrown = null;
  try {
    vm.runInContext(srcText, ctx, { filename: "JAV-MultiTag.user.js", timeout: VM_TIMEOUT_MS });
  } catch (e) {
    thrown = e;
  }
  env.drain();
  // 让 Promise 微任务（含 unhandledRejection）有机会结算
  return new Promise(function (resolve) {
    setTimeout(function () {
      env.drain();
      process.removeListener("unhandledRejection", onRejection);
      resolve({
        thrown: thrown,
        sandbox: env.sandbox,
        logs: env.logs,
        asyncErrors: env.asyncErrors.concat(rejected.map(function (r) { return "未处理的 Promise 拒绝：" + r; })),
        jq: env.jq
      });
    }, 30);
  });
}

// ============================================================================
// §5 从源码里取「真实暴露键名」与「api 顶层键声明清单」
// ============================================================================
function detectExposeKey(srcText) {
  const m = /targetWin\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*api\s*;/.exec(srcText);
  return m ? m[1] : null;
}

/**
 * 解析 verify_api_surface.js 的 DECLARED，返回 api 顶层键清单（排除 planned）。
 * 为什么不在本脚本里抄第二份清单：抄了就会漂移 —— 清单只能有一份（067 D2 的教训）。
 */
function loadDeclaredTopKeys() {
  if (!fs.existsSync(API_SURFACE_PATH)) {
    fatal("找不到 verify_api_surface.js，S-4 无法对账", API_SURFACE_PATH);
  }
  const t = fs.readFileSync(API_SURFACE_PATH, "utf8");
  const startIdx = t.indexOf("const DECLARED = [");
  if (startIdx < 0) fatal("verify_api_surface.js 里找不到 `const DECLARED = [`（声明清单锚点失效）");
  const arrStart = t.indexOf("[", startIdx);
  let depth = 0;
  let endIdx = -1;
  let inStr = null;
  for (let i = arrStart; i < t.length; i++) {
    const ch = t[i];
    if (inStr) {
      if (ch === "\\") { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { inStr = ch; continue; }
    if (ch === "[") depth++;
    else if (ch === "]") { depth--; if (depth === 0) { endIdx = i; break; } }
  }
  if (endIdx < 0) fatal("DECLARED 数组未闭合（声明清单锚点失效）");
  const arrText = t.slice(arrStart, endIdx + 1);
  let decl;
  try {
    decl = vm.runInNewContext("(" + arrText + ")", {}, { timeout: 5000 });
  } catch (e) {
    fatal("DECLARED 数组求值失败", String(e && e.message || e));
  }
  if (!Array.isArray(decl)) fatal("DECLARED 不是数组");
  const top = [];
  decl.forEach(function (d) {
    const mm = /^api\.([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(String(d.path || ""));
    if (!mm) return;
    if (d.kind === "planned") return; // 设计已定未落码，允许缺失
    top.push(mm[1]);
  });
  return { declaredTop: top, total: decl.length };
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex").toUpperCase();
}

// ============================================================================
// §6 主流程
// ============================================================================
async function main() {
  section("0. 环境与指纹");
  if (!fs.existsSync(SRC_PATH)) fatal("源码不存在", SRC_PATH);
  const srcBuf = fs.readFileSync(SRC_PATH);
  const srcText = srcBuf.toString("utf8");
  const lineCount = srcText.split("\n").length;
  const st = fs.statSync(SRC_PATH);
  console.log("源码：" + SRC_PATH);
  console.log("规模：" + srcBuf.length + " B / " + lineCount + " 行");
  console.log("mtime：" + st.mtime.toISOString());
  console.log("sha256：" + sha256(srcBuf));
  console.log("换行符：CRLF=" + (srcText.split("\r\n").length - 1) + " / LF=" + (srcText.split("\n").length - 1));
  console.log("暴露键名（从 src 扫 targetWin.<KEY> = api）：" + String(detectExposeKey(srcText)));

  const declared = loadDeclaredTopKeys();
  console.log("S-4 对账来源：tests/verify_api_surface.js 的 DECLARED（" + declared.total + " 条，非 planned 的 api 顶层键 " + declared.declaredTop.length + " 个）");

  const exposeKey = detectExposeKey(srcText);
  if (!exposeKey) {
    fatal("从 src 里扫不到 `targetWin.<KEY> = api;`（暴露点锚点失效，S-3 无法断言）");
  }

  // --------------------------------------------------------------------------
  section("1. 正对照：把整个 src 一次性执行（冷启动 = 空页面）");
  // --------------------------------------------------------------------------
  const cold = await executeWholeSrc(srcText, { hitSelectors: [], locationHref: "https://javdb.com/" });

  const S_1 = cold.thrown === null;
  if (S_1) {
    pass("S-1", "整脚本执行不抛异常", "vm.runInContext 完整执行 " + lineCount + " 行，无异常");
  } else {
    const stack = String((cold.thrown && cold.thrown.stack) || "").split("\n").slice(0, 6).join(" ⏎ ");
    fail("S-1", "整脚本执行不抛异常", (cold.thrown && cold.thrown.name) + ": " + (cold.thrown && cold.thrown.message) + " ⏎ " + stack);
  }

  const logTexts = cold.logs.map(function (l) { return l.text; });
  function firstIdx(needle) {
    for (let i = 0; i < logTexts.length; i++) {
      if (logTexts[i].indexOf(needle) >= 0) return i;
    }
    return -1;
  }
  const FP = [
    "已注册站点适配器：javdb",
    "已注册站点适配器：javbus",
    "激活站点适配器：javdb",
    "页面判定快照：",
    "当前页面非列表页",
    "Phase 0 版本护栏"
  ];
  const fpIdxs = FP.map(firstIdx);
  const fpMissing = FP.filter(function (n, i) { return fpIdxs[i] < 0; });
  let fpOrdered = true;
  for (let i = 1; i < fpIdxs.length; i++) {
    if (fpIdxs[i] < 0 || fpIdxs[i - 1] < 0) continue;
    if (fpIdxs[i] <= fpIdxs[i - 1]) fpOrdered = false;
  }
  const bootFailedLogged = logTexts.some(function (t) { return t.indexOf("框架启动失败") >= 0; });
  if (fpMissing.length === 0 && fpOrdered && !bootFailedLogged) {
    pass(
      "S-2",
      "bootstrap() 被真实调用并跑到最后一行",
      "有序副作用指纹 6/6 命中且升序（" + fpIdxs.join(" < ") + "）；无「框架启动失败」"
    );
  } else {
    fail(
      "S-2",
      "bootstrap() 被真实调用并跑到最后一行",
      "缺失指纹=" + JSON.stringify(fpMissing) + "；顺序成立=" + fpOrdered + "；记录到启动失败=" + bootFailedLogged +
        "；实际日志（前 8 条）=" + JSON.stringify(logTexts.slice(0, 8))
    );
  }

  const exposed = cold.sandbox[exposeKey];
  const S_3 = exposed && typeof exposed === "object";
  if (S_3) {
    pass("S-3", "对外出口真的挂上了", "unsafeWindow." + exposeKey + " 存在且为 object，顶层键 " + Object.keys(exposed).length + " 个");
  } else {
    fail("S-3", "对外出口真的挂上了", "unsafeWindow." + exposeKey + " = " + String(exposed) + "（期望 object）");
  }

  const actualTop = S_3 ? Object.keys(exposed).sort() : [];
  const declaredTop = declared.declaredTop.slice().sort();
  const missingKeys = declaredTop.filter(function (k) { return actualTop.indexOf(k) < 0; });
  const extraKeys = actualTop.filter(function (k) { return declaredTop.indexOf(k) < 0; });
  if (missingKeys.length === 0 && extraKeys.length === 0) {
    pass(
      "S-4",
      "api 顶层键 ≡ 067 声明清单（数量与键名全等）",
      "声明 " + declaredTop.length + " 个 = 实际 " + actualTop.length + " 个；" + declaredTop.join(",")
    );
  } else {
    fail(
      "S-4",
      "api 顶层键 ≡ 067 声明清单（数量与键名全等）",
      "缺失=" + JSON.stringify(missingKeys) + "；多出=" + JSON.stringify(extraKeys) +
        "；声明=" + declaredTop.length + " 实际=" + actualTop.length
    );
  }

  // 冷启动的合理状态：非列表页 → 列表页 UI 装配应当被跳过（这条不是硬门，做成 WARN 级提示）
  if (firstIdx("当前页面非列表页，跳过列表页 UI 装配") >= 0) {
    pass("S-2b", "空页面下列表页 UI 装配被正确跳过", "日志命中「当前页面非列表页，跳过列表页 UI 装配」");
  } else {
    warn("S-2b", "空页面下未看到「跳过列表页 UI 装配」日志", "可能判定有变，供人核对");
  }

  const S_6 = cold.asyncErrors.length === 0;
  if (S_6) {
    pass("S-6", "冷启动结束后无未捕获异步错误", "定时器/微任务/未处理 Promise 拒绝 全部为空（排空 " + cold.logs.length + " 条日志）");
  } else {
    fail("S-6", "冷启动结束后无未捕获异步错误", JSON.stringify(cold.asyncErrors.slice(0, 6)));
  }

  // --------------------------------------------------------------------------
  section("2. S-5：列表页首个装配步骤故意抛错，bootstrap 必须不中断");
  // --------------------------------------------------------------------------
  const listEnv = await executeWholeSrc(srcText, {
    hitSelectors: [".movie-list"],
    throwOnSelector: ".movie-list .item",
    locationHref: "https://javdb.com/"
  });
  const listLogs = listEnv.logs.map(function (l) { return l.text; });
  function listIdx(needle) {
    for (let i = 0; i < listLogs.length; i++) if (listLogs[i].indexOf(needle) >= 0) return i;
    return -1;
  }
  const sawList = listIdx("页面判定快照") >= 0 && listLogs.some(function (t) { return t.indexOf('"list":true') >= 0; });
  const sawStepFail = listLogs.some(function (t) { return t.indexOf("列表页 UI 步骤失败：列表页主链") >= 0; });
  const sawUiDone = listIdx("列表页 UI 装配完成") >= 0;
  const sawMigration = listIdx("Phase 0 版本护栏") >= 0;
  const sawBootFail = listLogs.some(function (t) { return t.indexOf("框架启动失败") >= 0; });
  const listExposed = listEnv.sandbox[exposeKey] && typeof listEnv.sandbox[exposeKey] === "object";
  const s5ok = listEnv.thrown === null && sawList && sawStepFail && sawUiDone && sawMigration && !sawBootFail && listExposed;
  if (s5ok) {
    pass(
      "S-5",
      "单步抛错不阻断 bootstrap 后续步骤",
      "指纹：列表页判定成立 → 「列表页 UI 步骤失败：列表页主链」→ 「列表页 UI 装配完成」→ 「Phase 0 版本护栏」；" +
        "未记录「框架启动失败」；出口仍暴露=" + listExposed
    );
  } else {
    fail(
      "S-5",
      "单步抛错不阻断 bootstrap 后续步骤",
      "抛异常=" + (listEnv.thrown ? String(listEnv.thrown.message) : "无") +
        "；列表页判定成立=" + sawList + "；记录到步骤失败=" + sawStepFail + "；装配完成日志=" + sawUiDone +
        "；迁移护栏日志=" + sawMigration + "；启动失败日志=" + sawBootFail + "；出口存在=" + listExposed
    );
  }

  // --------------------------------------------------------------------------
  section("3. 结果");
  // --------------------------------------------------------------------------
  console.log("");
  console.log("通过 " + passCount + " / 失败 " + failCount + " / 跳过 " + skipCount + " / 警告 " + warnCount);
  if (failCount > 0) {
    console.log("");
    console.log("失败明细：");
    failures.forEach(function (f, i) {
      console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + " -> " + f.detail);
    });
  }
  if (warnCount > 0) {
    console.log("");
    console.log("警告明细：");
    warnings.forEach(function (w, i) {
      console.log("  " + (i + 1) + ". [" + w.id + "] " + w.name + " -> " + w.detail);
    });
  }
  console.log("");
  if (failCount === 0) {
    console.log("结果：通过（冷启动门全绿）");
    return 0;
  }
  console.log("结果：失败（冷启动门有红 —— 先看 S-1/S-2：那是「整机通电转不起来」的直接证据）");
  return 1;
}

// ============================================================================
// §7 自证：6 组变异体（只在 %TEMP% 副本，仓库零改动）
// ============================================================================
function runChild(mutantPath) {
  const r = require("child_process").spawnSync(process.execPath, [__filename, "--run-once"], {
    env: Object.assign({}, process.env, { JAVMT_SRC: mutantPath }),
    encoding: "utf8",
    timeout: 120000
  });
  return { status: r.status, stdout: String(r.stdout || ""), stderr: String(r.stderr || "") };
}

function checkSyntax(file) {
  const r = require("child_process").spawnSync(process.execPath, ["--check", file], { encoding: "utf8", timeout: 60000 });
  return { status: r.status, stderr: String(r.stderr || "") };
}

async function selfTest() {
  section("自证：构造 6 组变异体，证明本门「红得起来」");
  const os = require("os");
  const tmpRoot = path.join(os.tmpdir(), "javmt_t78_coldstart_" + Date.now());
  fs.mkdirSync(tmpRoot, { recursive: true });
  const base = fs.readFileSync(SRC_PATH, "utf8");

  const cases = [
    {
      id: "MUT1",
      desc: "bootstrap 内插一个未定义函数调用",
      expect: ["S-1"],
      build: function (t) {
        const anchor = "        targetWin.JAV_MULTITAG = api;";
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, "        undefinedFn();\n" + anchor);
      },
      grep: "undefinedFn();"
    },
    {
      id: "MUT2",
      desc: "注释掉启动 IIFE 里的 bootstrap() 调用",
      expect: ["S-2"],
      build: function (t) {
        const anchor = "            bootstrap();";
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, "            // bootstrap();  ← MUT2 故意不调用");
      },
      grep: "// bootstrap();  ← MUT2"
    },
    {
      id: "MUT3",
      desc: "删掉 api 里的一个顶层键（selfCheck）",
      expect: ["S-4"],
      build: function (t) {
        const anchor = "            selfCheck: selfCheck,";
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, "");
      },
      grep: "selfCheck: selfCheck,",
      // 删除型变异：基线 1 处 → 变异后必须 0 处。用「期望值」而不是「>=1」，
      // 否则「检查对象正是被删掉的字符串」会恒为 0 —— 这正是本自证第一版踩的坑（MUT3-2 假红）。
      grepBefore: 1,
      grepAfter: 0
    },
    {
      id: "MUT4",
      desc: "在 IIFE 顶层 try/catch 之外抛错（加载即炸）",
      expect: ["S-1"],
      build: function (t) {
        const anchor = '    "use strict";';
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, anchor + '\n    throw new Error("MUT4: 顶层加载期抛错");');
      },
      grep: 'MUT4: 顶层加载期抛错'
    },
    {
      // 这一组专为证明 S-6 不是「空断言」而存在：在顶层造一个未处理的 Promise 拒绝，
      // 运行本身不抛错（S-1 仍绿），但如果门抓不到它，S-6 就是假绿。
      id: "MUT5",
      desc: "顶层制造未处理 Promise 拒绝（验 S-6 真能抓到异步错误）",
      expect: ["S-6"],
      build: function (t) {
        const anchor = '    "use strict";';
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, anchor + '\n    Promise.reject(new Error("MUT5: 顶层未处理拒绝"));');
      },
      grep: "MUT5: 顶层未处理拒绝"
    },
    {
      // 这一组专为证明 S-2 不是「没抛异常就算跑完」而存在：在 bootstrap 尾部之前提前 return，
      // 控制流没走到最后一行 —— 只有「有序副作用指纹」能抓住（S-1 依然绿）。
      id: "MUT6",
      desc: "bootstrap 提前 return（验 S-2 真能证明走到尾部）",
      expect: ["S-2"],
      build: function (t) {
        const anchor = "        migrateLegacyStoreIfAllowed();";
        if (t.indexOf(anchor) < 0) return null;
        return t.replace(anchor, "        return { active: adapter.id, api: api };\n" + anchor);
      },
      grep: "return { active: adapter.id, api: api };",
      grepBefore: 1,
      grepAfter: 2
    }
  ];

  const results = [];
  for (const c of cases) {
    const mutated = c.build(base);
    if (mutated === null) {
      fail(c.id + "-0", c.desc + " —— 变异锚点失效", "在真实 src 里找不到该锚点，无法构造变异体");
      continue;
    }
    const p = path.join(tmpRoot, c.id + ".js");
    fs.writeFileSync(p, mutated, "utf8");

    // 三件套①：语法门必须 0
    const syn = checkSyntax(p);
    if (syn.status !== 0) {
      fail(c.id + "-1", c.desc + " —— 变异体语法必过", "node --check 失败：" + syn.stderr.split("\n").slice(0, 3).join(" ⏎ "));
      continue;
    }
    // 三件套②：grep 确认变异真的落地
    //   插入型变异：变异后计数 >= 1（grepAfter 缺省 1）
    //   删除型变异：基线应有 grepBefore 处、变异后必须 grepAfter 处 —— 只写「>=1」会把
    //   「检查对象正是被删掉的字符串」判成假红（本自证第一版就这么踩的）
    const beforeCount = c.grepBefore === undefined ? null : (base.split(c.grep).length - 1);
    const landed = mutated.split(c.grep).length - 1;
    const expectAfter = c.grepAfter === undefined ? null : c.grepAfter;
    const landedOk = expectAfter === null
      ? landed >= 1 && landed !== 0
      : (landed === expectAfter && (beforeCount === null || beforeCount !== landed));
    if (!landedOk) {
      fail(
        c.id + "-2",
        c.desc + " —— 变异必须真落地",
        "grep `" + c.grep + "` 基线=" + String(beforeCount) + " 变异后=" + landed +
          "（期望变异后=" + (expectAfter === null ? ">=1" : expectAfter) + "）"
      );
      continue;
    }
    // 三件套③：才对账红绿
    const run = runChild(p);
    const redIds = [];
    run.stdout.split("\n").forEach(function (line) {
      const mm = /^\s*\d+\.\s*\[([A-Za-z0-9-]+)\]/.exec(line);
      if (mm) redIds.push(mm[1]);
      const mm2 = /^\[FAIL\]\s*([A-Za-z0-9-]+)/.exec(line);
      if (mm2) redIds.push(mm2[1]);
    });
    const uniqRed = Array.from(new Set(redIds));
    const hitAll = c.expect.every(function (id) { return uniqRed.indexOf(id) >= 0; });
    if (run.status === 1 && hitAll) {
      pass(
        c.id,
        c.desc + " → 门必红",
        "node --check=0；落地计数=" + landed + "；exit=" + run.status + "；红=" + JSON.stringify(uniqRed)
      );
    } else {
      fail(
        c.id,
        c.desc + " → 门必红",
        "node --check=0；落地计数=" + landed + "；exit=" + run.status + "（期望 1）；期望红=" + JSON.stringify(c.expect) +
          " 实际红=" + JSON.stringify(uniqRed)
      );
    }
    results.push({ id: c.id, red: uniqRed, exit: run.status });
  }

  // 正对照必须绿（防「门恒红」也算自证通过）
  const realRun = runChild(SRC_PATH);
  if (realRun.status === 0) {
    pass("POS", "正对照（真实 src）必须绿", "exit=0");
  } else {
    fail("POS", "正对照（真实 src）必须绿", "exit=" + realRun.status + "（正对照不绿时，负对照全红毫无意义）");
  }

  // 清理
  try {
    fs.readdirSync(tmpRoot).forEach(function (f) { fs.unlinkSync(path.join(tmpRoot, f)); });
    fs.rmdirSync(tmpRoot);
  } catch (e) { /* 清理失败不影响结论 */ }

  section("自证结果");
  console.log("通过 " + passCount + " / 失败 " + failCount);
  if (failCount > 0) {
    console.log("失败明细：");
    failures.forEach(function (f, i) { console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + " -> " + f.detail); });
    return 1;
  }
  console.log("自证通过：" + cases.length + "/" + cases.length + " 变异体都让门红在预期断言上，正对照仍绿。");
  return 0;
}

// ============================================================================
// §8 入口
// ============================================================================
if (SELF_TEST) {
  selfTest().then(function (code) { process.exit(code); }).catch(function (e) {
    console.error("[FATAL] 自证流程异常：" + (e && e.stack || e));
    process.exit(2);
  });
} else {
  main().then(function (code) { process.exit(code); }).catch(function (e) {
    console.error("[FATAL] 主流程异常：" + (e && e.stack || e));
    process.exit(2);
  });
}
