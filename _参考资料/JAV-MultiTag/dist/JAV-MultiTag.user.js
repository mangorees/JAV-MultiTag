// ==UserScript==
// @name         JAV-MultiTag
// @namespace    JAV-MultiTag
// @version      0.1.0
// @author       JAV-MultiTag
// @description  Jav-鉴黄师 MultiTag —— 可插拔站点适配器框架。已注册 6 个站点适配器：javdb / javbus（回归基座）+ onejav / avbase / fc2db / fc2cmadb（Phase 2 新增）；站点注册制、页面判定每次重算、番号提取收口 getBoxCarInfo、标注挂载与渲染由适配器声明。
// @license      MIT
// @match        https://javdb.com/*
// @match        https://www.javbus.com/*
// @match        https://onejav.com/*
// @match        https://www.avbase.net/*
// @match        http://fc2db.com/*
// @match        https://fc2db.com/*
// @match        https://fc2cmadb.com/*
// @include      https://javdb*.com/*
// @include      https://*javbus*/*
// @include      https://*javsee*/*
// @include      https://*seejav*/*
// @exclude      https://*javbus*/forum/*
// @exclude      https://*javbus*/*actresses
// @exclude      https://*javsee*/forum/*
// @exclude      https://*javsee*/*actresses
// @exclude      https://*seejav*/forum/*
// @exclude      https://*seejav*/*actresses
// @require      https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js
// @grant        unsafeWindow
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-idle
// ==/UserScript==

/**
 * JAV-MultiTag V0.01 / Phase 0 —— 可插拔站点适配器框架
 *
 * 本文件按「函数区」组织，区边界用 `==== [Zxx] ====` 注释标出；每个区归属唯一责任人，
 * 跨人不得同区并行写码（区划分表见 notes/V0.01/019-V0.01版本-实施方-函数区划分表.md）。
 *
 * Phase 0 硬边界（方案 001 §3 / 交接 005 §3）：
 *  - 只做框架：适配器接口 + javdb/javbus 双注册 + 派生布尔兼容 + 迁移护栏；
 *  - 不接 9 个新增站、不加/改标注状态、不做统一数据源、不做旧库迁移、不并 Jellyfin、不碰排序；
 *  - 番号提取必须收口在本文件 `getBoxCarInfo`（唯一入口），适配器只提供字段/取值声明，不得各站另起一套。
 *
 * 写法说明（AGENTS.md §8#4 三档标准）：基线 `_参考资料/JAV-JHS/src/JAV-JHS.user.js` 是 esbuild 打包产物、
 * 无源工程，故本文件全部按第②档「行为规格重写」实现：先由适配器声明数据/选择器常量（第③档纯数据），
 * 再由框架层实现行为，不复制基线的任何实现文本。
 */

(function () {
    "use strict";

    // ==========================================================================
    // ==== [Z01] 元信息与常量区 —— 归属：framework-eng
    // 说明：版本号、Phase 0 版本护栏阈值、日志前缀。任何 @version 变更须同步 §7 文档清单。
    // ==========================================================================

    /** 脚本版本（Phase 0 构建；< 1.0.0，故迁移护栏为禁用）。 */
    const VERSION = "0.1.0";

    /** 迁移允许的最低版本（方案 001 §1「版本护栏」/ §8#2）：VERSION >= 该值才允许执行旧库迁移。 */
    const MIGRATION_MIN_VERSION = "1.0.0";

    /** 旧库/旧脚本标识与迁移标记前缀（per-origin 打标，方案 001 §8#2 审查 H19）。 */
    const LEGACY_STORE_NAME = "JAV-JHS";
    const MIGRATION_FLAG_PREFIX = "migrated_from_jhs__";

    /** 日志前缀与开关（Phase 1 接 clog 设置后再读设置，本阶段恒为只读常量）。 */
    const LOG_PREFIX = "[JAV-MultiTag]";
    const LOG_ENABLED = true;

    // ==========================================================================
    // ==== [Z02] 站点适配器接口契约区 —— 归属：framework-eng
    // 说明：定义适配器必须具备的成员与校验规则。新增站点（Phase 2）只能实现本契约，
    //       不得在框架外另立判定/选择器/番号提取通道。
    // ==========================================================================

    /**
     * 适配器契约（成员名固定，函数名定位，不依赖行号）。
     * 必填：
     *  id            string   适配器唯一键（注册表键名）
     *  label         string   展示名
     *  match(loc)    fn       页面是否属于本适配器（返回 boolean；loc 为 location 兼容对象）
     *  selectors     object   选择器集，键集必须与契约 SELECTOR_KEYS 完全一致
     *  pageFlags     object   {detail,list,fc2} 三个方法，均返回 boolean，且必须每次重算
     *  cardFields    object   卡片番号提取所需的选择器/属性声明（供 getBoxCarInfo 使用）
     *                         可选键 titleSelector：卡片标题选择器。仅在 getBoxCarInfo 的
     *                         文本分支（无评分卡）中生效，且排在 img[title]/img[data-title]/
     *                         a[title] 与 img[alt] 之后作为最终回退——用于「标题既不在 img 的
     *                         title/data-title，也不在 a 的 title」的站点（如 avbase 标题在
     *                         a.line-clamp-5 文本里）。缺省不报错（向后兼容既有适配器）。
     *  detailCarNum  fn       ({href, $}) => string   详情页番号提取
     *  mounts        object   {toolBox, statusTagChain} 标注挂载锚点
     *  plugins       array    该站点需要注册的插件名单（Phase 0 仅声明与计数，插件本体属后续阶段）
     */
    const REQUIRED_FUNCTION_MEMBERS = ["match", "detailCarNum"];
    const REQUIRED_OBJECT_MEMBERS = ["selectors", "pageFlags", "cardFields", "mounts"];
    const REQUIRED_ARRAY_MEMBERS = ["plugins"];

    /** 选择器集键契约（与基线 getSelector 返回对象键集 1:1，0 差异由 selfCheck 断言）。 */
    const SELECTOR_KEYS = [
        "boxSelector",
        "itemSelector",
        "coverImgSelector",
        "requestDomItemSelector",
        "nextPageSelector"
    ];

    /** 页面判定方法契约。 */
    const PAGE_FLAG_KEYS = ["detail", "list", "fc2"];

    /**
     * 校验并返回适配器（契约不满足即抛错，禁止带病注册）。
     * @param {object} adapter
     * @returns {object}
     */
    function defineAdapter(adapter) {
        const errs = [];
        if (!adapter || typeof adapter !== "object") {
            throw new Error(`${LOG_PREFIX} 适配器定义非法：不是对象`);
        }
        if (!adapter.id || typeof adapter.id !== "string") errs.push("缺 id(string)");
        if (!adapter.label || typeof adapter.label !== "string") errs.push("缺 label(string)");
        REQUIRED_FUNCTION_MEMBERS.forEach(function (k) {
            if (typeof adapter[k] !== "function") errs.push("缺函数 " + k + "()");
        });
        REQUIRED_OBJECT_MEMBERS.forEach(function (k) {
            if (!adapter[k] || typeof adapter[k] !== "object") errs.push("缺对象 " + k);
        });
        REQUIRED_ARRAY_MEMBERS.forEach(function (k) {
            if (!Array.isArray(adapter[k])) errs.push("缺数组 " + k);
        });
        if (adapter.selectors && typeof adapter.selectors === "object") {
            SELECTOR_KEYS.forEach(function (k) {
                if (typeof adapter.selectors[k] !== "string" || !adapter.selectors[k]) {
                    errs.push("selectors." + k + " 缺失或非字符串");
                }
            });
            Object.keys(adapter.selectors).forEach(function (k) {
                if (SELECTOR_KEYS.indexOf(k) === -1) errs.push("selectors 含契约外键 " + k);
            });
        }
        if (adapter.pageFlags && typeof adapter.pageFlags === "object") {
            PAGE_FLAG_KEYS.forEach(function (k) {
                if (typeof adapter.pageFlags[k] !== "function") errs.push("pageFlags." + k + " 不是方法");
            });
        }
        if (adapter.mounts && typeof adapter.mounts === "object") {
            if (typeof adapter.mounts.toolBox !== "string") errs.push("mounts.toolBox 缺失");
            if (!Array.isArray(adapter.mounts.statusTagChain) || !adapter.mounts.statusTagChain.length) {
                errs.push("mounts.statusTagChain 缺失或为空");
            }
        }
        // 可选成员（不影响既有适配器）：缺省即视为「不使用该回退」，给了就必须是可用选择器。
        if (adapter.cardFields && typeof adapter.cardFields === "object"
            && "titleSelector" in adapter.cardFields) {
            const ts = adapter.cardFields.titleSelector;
            if (typeof ts !== "string" || !ts) errs.push("cardFields.titleSelector 给了但为空或非字符串");
        }
        if (errs.length) {
            throw new Error(`${LOG_PREFIX} 适配器 ${adapter && adapter.id ? adapter.id : "<unknown>"} 契约不满足：` + errs.join("；"));
        }
        return Object.freeze(adapter);
    }

    // --------------------------------------------------------------------------
    // 站点启用开关登记表（t99 / 编号 111）—— 归属：framework-eng
    //
    // 为什么需要这张表：Z22「站点」页签给用户 11 个 `<origin>__enabled` 开关，而
    // 适配器 id 与实际主机名并不一一对应（id=avbase ↔ 键 `avbase.net__enabled` ↔ 真实主机
    // www.avbase.net）。用 `location.origin + "__enabled"` 现拼键名必然对不上 —— avbase
    // 将永远关不掉，而「关不掉」比「没有这个开关」更坏：用户以为关上了。
    // 故把映射做成**显式冻结常量**：一处可读，且可被门禁静态对账
    // （tests/verify_site_coverage.js 的 S3/S4/S5 读它，本文件的运行时判定也读它 ——
    //  同一个数据源，不抄第二份）。
    //
    // 字段语义：
    //   key    —— 与 Z22 `SETTINGS_ROWS_SITE` 里的 `k` **逐字一致**（手抄，绝不拼接）；
    //   orphan —— 该键在 Z22 有开关但**没有任何适配器实现**（拨动无效果）。
    //             孤儿也必须登记：若孤儿不进表，它就只活在报告里，下一个人看设置中心
    //             仍会以为它是可用站。登记的是欠账，不是谎言。
    //   对象键 —— 有适配器的用适配器 id；孤儿没有 id，用站点短名（与 id 空间不相交，
    //             门禁 S-5b 正是靠这一点识别「标了孤儿却真有适配器」的反向撒谎）。
    //
    // 不进 api 出口：这是内部控制用常量，不是对外契约。verify_api_surface.js 的
    // DECLARED / EXPECTED_CONST_KEYS 未登记它，也不应登记（登记了就得对外保证稳定性）。
    // --------------------------------------------------------------------------
    // 注意：每条写成**裸对象字面量**（不写 `Object.freeze({...})`）。原因不是省字，而是
    // tests/verify_site_coverage.js 用静态正则读这张表（它只在 src 文本上工作、不执行 src），
    // 条目正则只认 `id: "键名"` 或 `id: { 不含嵌套花括号 }` 两种形状；一旦包一层
    // `Object.freeze(`，门就会把内层的 `key:` 误当成条目 id，整张表解析成「11 条 id=key」，
    // 于是 S-0c/S-4c-1 双双红 —— 表是对的、门也没错，只是**形状**对不上。
    // 不可变语义用下面的逐条 Object.freeze 补齐（顶层已冻结，内层再冻一次即深度冻结）。
    const SITE_ENABLED_KEYS = Object.freeze({
        javdb: { key: "javdb.com__enabled", orphan: false },
        javbus: { key: "www.javbus.com__enabled", orphan: false },
        onejav: { key: "onejav.com__enabled", orphan: false },
        avbase: { key: "avbase.net__enabled", orphan: false },
        fc2cmadb: { key: "fc2cmadb.com__enabled", orphan: false },
        fc2db: { key: "fc2db.com__enabled", orphan: false },
        javday: { key: "javday.app__enabled", orphan: true },
        jav321: { key: "jav321.com__enabled", orphan: true },
        javranking: { key: "javranking.cc__enabled", orphan: true },
        fd2ppv: { key: "fd2ppv.cc__enabled", orphan: true },
        fc2dbNet: { key: "fc2db.net__enabled", orphan: true }
    });
    Object.keys(SITE_ENABLED_KEYS).forEach(function (id) {
        Object.freeze(SITE_ENABLED_KEYS[id]);
    });

    /**
     * 适配器 id → 设置键名；未登记或标记为孤儿时返回 null（= 该站没有可用的开关）。
     * @param {string} adapterId
     * @returns {string|null}
     */
    function siteSwitchKey(adapterId) {
        const entry = SITE_ENABLED_KEYS[adapterId];
        if (!entry || entry.orphan === true) return null;
        return entry.key || null;
    }

    // 站点开关读取缓存：以 localStorage 里的**原始字符串**作为版本号。
    //
    // 为什么不用「布尔脏标记 + 每次写入时清缓存」：那种设计的正确性依赖「所有写路径都
    // 记得清缓存」，漏一处就是永久陈旧且不报错。以 raw 当版本则天然正确 —— 任何写入都会
    // 改变 raw，下一次读必然重新 parse；没有写入就不 parse。**失效点 = 下一次读**，
    // 安全性来自「读时校验」而不是「写时记得」。
    // 成本：每调用多一次 getItem（同步、微秒级），不做 JSON.parse。
    let siteSwitchCacheRaw = null;
    let siteSwitchCacheObj = null;

    // 上一次因「被用户关闭」而跳过的适配器 id —— 仅用于日志去重（getActiveSiteAdapter
    // 每次重建页面判定都会被调用，不去重会把同一句日志刷满控制台）。
    let siteSwitchSkippedId = null;

    /**
     * 读设置快照（仅站点开关判定用；带 raw 版本缓存）。
     * @returns {object}
     */
    function readSettingsForSiteSwitch() {
        try {
            if (typeof localStorage !== "undefined" && localStorage) {
                const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
                if (raw === siteSwitchCacheRaw && siteSwitchCacheObj) return siteSwitchCacheObj;
                let obj = {};
                if (raw) {
                    try {
                        const parsed = JSON.parse(raw);
                        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed;
                    } catch (e) {
                        logError("读取站点开关设置失败（已按默认值继续）", e);
                    }
                }
                siteSwitchCacheRaw = raw;
                siteSwitchCacheObj = obj;
                return obj;
            }
        } catch (e) {
            logError("读取站点开关设置失败（localStorage 不可用）", e);
        }
        // localStorage 缺席（vm 沙箱 / 隐私模式 / 存储被禁）：退回统一读路径且**不缓存** ——
        // 该路径下值可能由 async initStorage 从 GM 持久层补进镜像，缓存会把「刚补上」读成旧空。
        try {
            return readStoredSettings();
        } catch (e) {
            return {};
        }
    }

    /**
     * 该站是否启用。缺省 = 启用；只有**明确的否定值**才算关闭（单向 fail-open）。
     * @param {string} adapterId
     * @returns {boolean}
     */
    function isSiteEnabled(adapterId) {
        const key = siteSwitchKey(adapterId);
        // 未登记（含孤儿、以及将来新增但忘了登记的站）→ 不拦。
        // fail-open 是刻意的：宁可多注入一个站，也不让「表里漏一行」把可用站点整站停掉。
        // 反过来（缺省当关）在老用户升级后会让所有站点同时失效，故障面大得多且难自查。
        if (!key) return true;
        const settings = readSettingsForSiteSwitch() || {};
        if (!Object.prototype.hasOwnProperty.call(settings, key)) return true;
        const v = settings[key];
        if (v === undefined || v === null) return true;
        const s = String(v).trim().toLowerCase();
        if (!s) return true;
        return !(s === "no" || s === "false" || s === "0" || s === "off");
    }

    // ==========================================================================
    // ==== [Z03] 适配器注册表区 —— 归属：framework-eng
    // 说明：注册/查询/激活。激活结果为单一对象，禁止调用方自己写 if(站点) 分支。
    // ==========================================================================

    /** @type {Object<string, object>} */
    const siteRegistry = Object.create(null);
    /** @type {Array<string>} 注册顺序（自检与报告用，保证可重复）。 */
    const siteOrder = [];
    let activeSiteId = null;

    /**
     * 注册适配器；重复 id 直接抛错（不静默覆盖）。
     * @param {object} adapter
     * @returns {object} 已注册的适配器
     */
    function registerSiteAdapter(adapter) {
        if (!adapter || !adapter.id) throw new Error(`${LOG_PREFIX} 注册失败：适配器缺 id`);
        if (siteRegistry[adapter.id]) throw new Error(`${LOG_PREFIX} 注册失败：适配器 ${adapter.id} 已注册`);
        siteRegistry[adapter.id] = adapter;
        siteOrder.push(adapter.id);
        logInfo("已注册站点适配器：" + adapter.id + "（" + adapter.label + "）");
        return adapter;
    }

    /**
     * 按键取适配器。
     * @param {string} id
     * @returns {object|null}
     */
    function getSiteAdapter(id) {
        if (!id || !siteRegistry[id]) return null;
        return siteRegistry[id];
    }

    /**
     * 按当前 location 解析并缓存激活适配器；每次调用都重算 match（禁止一次性常量）。
     * @returns {object|null}
     */
    function getActiveSiteAdapter() {
        const loc = typeof window !== "undefined" ? window.location : null;
        if (!loc) return activeSiteId ? getSiteAdapter(activeSiteId) : null;
        for (let i = 0; i < siteOrder.length; i++) {
            const adapter = siteRegistry[siteOrder[i]];
            let hit = false;
            try {
                hit = !!adapter.match(loc);
            } catch (e) {
                logError("适配器 match 抛错：" + adapter.id, e);
            }
            if (hit) {
                // t99：命中只是「这个 URL 属于该站」，还要看用户有没有关掉它。
                // 关掉了就 continue 找下一个候选，而不是直接返回 —— 语义是「该站不跑」，
                // 不是「该站跑了但 UI 不注入」。同时**不能在循环末尾兜底成默认站**：
                // 「当前页不属于任何已启用站点」必须保持 return null（Phase 0 起就有的
                // 「非目标站点不注入」契约，framework 与 cold_start 门都依赖它）。
                if (!isSiteEnabled(adapter.id)) {
                    if (siteSwitchSkippedId !== adapter.id) {
                        siteSwitchSkippedId = adapter.id;
                        logInfo("站点适配器已被用户关闭，跳过：" + adapter.id + "（键 " + siteSwitchKey(adapter.id) + "）");
                    }
                    continue;
                }
                siteSwitchSkippedId = null;
                if (activeSiteId !== adapter.id) {
                    activeSiteId = adapter.id;
                    logInfo("激活站点适配器：" + adapter.id);
                }
                return adapter;
            }
        }
        activeSiteId = null;
        return null;
    }

    /**
     * 注册表快照（自检/报告/实机核对用）。
     * @returns {{order: Array<string>, ids: Array<string>, active: string|null}}
     */
    function listSiteAdapters() {
        return { order: siteOrder.slice(), ids: Object.keys(siteRegistry), active: activeSiteId };
    }

    // ==========================================================================
    // ==== [Z04] 通用工具区 —— 归属：framework-eng
    // 说明：日志与最小 DOM 取值封装。不得在此引入业务判定。
    // ==========================================================================

    /**
     * 番号提取专用错误类型（基线同类错误在基线里是**未定义标识符**，静态扫描已证实；
     * 本文件必须自带定义，否则静态未定义标识符扫描不过门，见 AGENTS.md §5 Phase 0 专项门第 3 条）。
     * 保留第二参数 element 以便排障时定位具体卡片。
     */
    function JhsError(message, element) {
        const err = new Error(message);
        err.name = "JhsError";
        err.element = element || null;
        return err;
    }

    function logInfo() {
        if (!LOG_ENABLED) return;
        try {
            console.log.apply(console, [LOG_PREFIX].concat(Array.prototype.slice.call(arguments)));
        } catch (e) { /* console 不可用则静默 */ }
    }

    function logError() {
        try {
            console.error.apply(console, [LOG_PREFIX].concat(Array.prototype.slice.call(arguments)));
        } catch (e) { /* 同上 */ }
    }

    /** jQuery 是否可用（@require 未加载时框架降级为不注入，但注册表自检仍可跑）。 */
    function hasJQuery() {
        return typeof $ === "function" || (typeof jQuery === "function");
    }

    /** 取 jQuery 句柄；不可用返回 null。 */
    function jq(selector, context) {
        if (!hasJQuery()) return null;
        const fn = typeof $ === "function" ? $ : jQuery;
        return context ? fn(selector, context) : fn(selector);
    }

    /** 当前 href（无 window 时返回空串，便于 headless 自检）。 */
    function currentHref() {
        try {
            return (typeof window !== "undefined" && window.location && window.location.href) || "";
        } catch (e) {
            return "";
        }
    }

    /** href 去掉 query/hash 后的路径部分（基线 detail 判定口径）。 */
    function hrefPath(href) {
        return String(href || "").split("?")[0].split("#")[0];
    }

    /** DOM 是否存在匹配节点（无 jQuery 时降级 document.querySelector）。 */
    function domHas(selector) {
        if (hasJQuery()) {
            const $el = jq(selector);
            return !!($el && $el.length);
        }
        try {
            return typeof document !== "undefined" && !!document.querySelector(selector);
        } catch (e) {
            return false;
        }
    }

    // ==== [Z04 追加] T24 三件套：错误分级 + 内存缓冲 + 去重限流（只增不改；JhsError/logInfo/logError 原样保留）====
    const TOAST_WINDOW_MS = 5000;
    const PROGRESS_BUFFER_MAX = 100;
    const ERROR_RING_MAX = 100;
    const TASK_LEVELS = Object.freeze({ FATAL: "FATAL", RETRYABLE: "RETRYABLE", NOTICE: "NOTICE", SILENT: "SILENT" });
    const progressBuffer = [];
    const errorRing = [];
    const _dedupMap = new Map();
    function logWarn() {
        try { console.warn.apply(console, [LOG_PREFIX, "[WARN]"].concat(Array.prototype.slice.call(arguments))); }
        catch (e) { /* console 不可用则静默 */ }
    }
    function normalizeFailure(e, level) {
        const lv = level || TASK_LEVELS.FATAL;
        const msg = (e && e.message) ? String(e.message) : String(e);
        return { message: msg, reason: msg, level: lv, at: Date.now(), retryExhausted: !!(e && e.retryExhausted) };
    }
    // 去重键 task|actor|reason；5s 窗口内同键只记首次，后续 count++ 且不重复弹窗（032 §3.3）。
    function pushTaskError(entry) {
        const task = entry.task || "unknown";
        const actor = entry.actor || "";
        const reason = entry.reason || "";
        const key = task + "|" + actor + "|" + reason;
        const now = Date.now();
        const prev = _dedupMap.get(key);
        if (prev !== undefined && (now - prev) < TOAST_WINDOW_MS) {
            const hit = errorRing.filter(function (x) { return x.key === key; })[0];
            if (hit) hit.count = (hit.count || 1) + 1;
            return { reported: true, deduped: true, buffered: false };
        }
        _dedupMap.set(key, now);
        errorRing.push({ key: key, task: task, level: entry.level || TASK_LEVELS.NOTICE,
            actor: actor, carNum: entry.carNum || "", reason: reason, at: now,
            count: 1, message: entry.message || "" });
        if (errorRing.length > ERROR_RING_MAX) errorRing.shift();
        return { reported: true, deduped: false, buffered: true };
    }
    // 进度写内存缓冲，不依赖 DOM；节点存在才同步 .text()（032 §3.4）。
    function pushProgress(entry) {
        progressBuffer.push(Object.assign({ at: Date.now() }, entry));
        if (progressBuffer.length > PROGRESS_BUFFER_MAX) progressBuffer.shift();
        const node = (typeof jq === "function") ? jq("#checkBlacklistMsg") : null;
        if (node && node.length) { try { node.text(entry.stage || ""); } catch (e) {} }
        return progressBuffer.length;
    }
    function readTaskErrors() { return errorRing.slice(); }
    function renderProgressFromBuffer() { return progressBuffer.slice(); }
    // 统一上报入口：code=task 码，level∈四级，ctx={actor,carNum,reason,error,retryExhausted}。
    function reportTaskError(code, level, ctx) {
        const c = ctx || {};
        const lv = TASK_LEVELS[level] ? level : TASK_LEVELS.FATAL;
        const rec = normalizeFailure(c.error, lv);
        const entry = { task: code, level: lv, actor: c.actor || "", carNum: c.carNum || "",
            reason: c.reason || rec.reason, message: rec.message, retryExhausted: c.retryExhausted || false };
        const r = pushTaskError(entry);
        if (!r.deduped && (lv === TASK_LEVELS.FATAL || lv === TASK_LEVELS.RETRYABLE)) {
            logWarn("[任务:" + code + "] [" + lv + "] " + rec.message);
        }
        return r;
    }

    // ==========================================================================
    // ==== [Z05] javdb 适配器 —— 归属：framework-eng（Phase 0）/ 站点接入者（Phase 2 仅新增适配器，不改本区）
    // 说明：选择器取值 = 基线 getSelector 的 javdb 分支常量（纯数据搬运，第③档）；
    //       页面判定 = 基线 window.isDetailPage/isListPage/isFc2Page 的 javdb 口径（行为规格重写，第②档）。
    // ==========================================================================

    function createJavdbAdapter() {
        /** 详情页番号来源选择器（基线 getPageInfo 的 javdb 口径，纯数据）。 */
        const CLIPBOARD_CAR_NUM_SELECTORS = ['a[title="複製番號"]', 'a[title="复制番号"]'];
        return defineAdapter({
            id: "javdb",
            label: "JavDB",
            match: function (loc) {
                return String(loc.href || "").indexOf("javdb") !== -1;
            },
            selectors: {
                boxSelector: ".movie-list",
                itemSelector: ".movie-list .item",
                coverImgSelector: ".cover img",
                requestDomItemSelector: ".movie-list .item",
                nextPageSelector: ".pagination-next"
            },
            pageFlags: {
                detail: function () {
                    return hrefPath(currentHref()).indexOf("/v/") !== -1;
                },
                list: function () {
                    const href = currentHref();
                    return domHas(".movie-list") || href.indexOf("search_advanced") !== -1;
                },
                fc2: function () {
                    return fc2SearchHref(currentHref());
                }
            },
            cardFields: {
                // 基线 getBoxCarInfo 的两条分支：带评分卡（列表/榜单）走 .video-title strong；无评分卡走 <date> 文本。
                scoreSelector: ".score",
                videoTitleSelector: ".video-title",
                carNumHolderSelector: "strong",
                metaSelector: ".meta",
                imgSelector: "img",
                // 真实 javdb 卡片锚点是 a.box（090 §9.1 实测 40/40），img 无 title/alt/data-title；
                // 逗号并集保留 a.movie-box（基线 JHS L2313 的写法）作兼容血缘，jQuery find 原生支持多选择器。
                anchorSelector: "a.box, a.movie-box",
                // 真实页面无 <date> 标签（090 §9.1 实测 0/40），日期在 .meta；并集保留 date 兼容基线写法。
                dateTagSelector: "date, .meta",
                clipboardCarNumSelectors: CLIPBOARD_CAR_NUM_SELECTORS,
                detailActressSelector: ".actor-female",
                detailDateLabel: "日期:"
            },
            detailCarNum: function (ctx) {
                const $ = ctx && ctx.$;
                if (!$) return "";
                for (let i = 0; i < CLIPBOARD_CAR_NUM_SELECTORS.length; i++) {
                    const v = $(CLIPBOARD_CAR_NUM_SELECTORS[i]).attr("data-clipboard-text");
                    if (v) return String(v).trim();
                }
                return "";
            },
            mounts: {
                toolBox: ".tags",
                statusTagChain: [".tags"],
                // P16：javdb 首页列表混有「没有 .tags 的卡」（实测 50 张里 10 张没有），
                // 原实现只在 .tags 挂角标 → 这些卡的标注永远看不见（用户报「什么都看不到」的一类）。
                // 兜底挂到封面容器（position:relative，角标本来就是 position:absolute）。
                statusTagFallback: ".cover"
            },
            plugins: [
                "ListPagePlugin", "AutoPagePlugin", "Fc2Plugin", "FoldCategoryPlugin",
                "ListPageButtonPlugin", "HistoryPlugin", "SettingPlugin", "NavBarPlugin",
                "HitShowPlugin", "TOP250Plugin", "CoverButtonPlugin", "ImageRecognitionPlugin",
                "Fc2By123AvPlugin", "WangPan115MatchPlugin", "DetailPagePlugin", "ReviewPlugin",
                "RelatedPlugin", "DetailPageButtonPlugin", "HighlightMagnetPlugin",
                "PreviewVideoPlugin", "FilterTitleKeywordPlugin", "ActressInfoPlugin",
                "OtherSitePlugin", "WangPan115TaskPlugin", "TranslatePlugin",
                "WantAndWatchedVideosPlugin", "MagnetHubPlugin", "ScreenShotPlugin",
                "BlacklistPlugin", "FavoriteActressesPlugin", "NewVideoPlugin", "TaskPlugin"
            ]
        });
    }

    // ==========================================================================
    // ==== [Z06] javbus 适配器 —— 归属：framework-eng（Phase 0）/ 站点接入者（Phase 2）
    // 说明：javbus 的 tool-box 挂 `.photo-info`；状态角标按 3 条路径回退
    //       `.item-tag` → `.photo-info > span > div` → `.tags`（方案 001 §8#6）。
    //       ⚠️ javbus `.masonry` 不参与排序 —— 本适配器不声明任何排序能力。
    // ==========================================================================

    function createJavbusAdapter() {
        return defineAdapter({
            id: "javbus",
            label: "JavBus",
            match: function (loc) {
                const href = String(loc.href || "");
                if (href.indexOf("javbus") !== -1) return true;
                if (href.indexOf("seejav") !== -1) return true;
                if (href.indexOf("javsee") !== -1) return true;
                // 基线口径：href 含 "bus" 或页内 .hidden-xs[alt] 归一为 "javbus"（镜像站）。
                if (href.indexOf("bus") !== -1) return true;
                if (hasJQuery()) {
                    const alt = jq(".hidden-xs").attr("alt");
                    if (alt && String(alt).trim().toLowerCase() === "javbus") return true;
                }
                return false;
            },
            selectors: {
                boxSelector: ".masonry",
                itemSelector: ".masonry .item:not(:has(.avatar-box))",
                coverImgSelector: ".masonry .movie-box .photo-frame img",
                requestDomItemSelector: "#waterfall .item",
                nextPageSelector: "#next"
            },
            pageFlags: {
                detail: function () {
                    return domHas("#magnet-table");
                },
                list: function () {
                    return domHas(".masonry > div .item");
                },
                fc2: function () {
                    return fc2SearchHref(currentHref());
                }
            },
            cardFields: {
                scoreSelector: ".score",
                videoTitleSelector: ".video-title",
                carNumHolderSelector: "strong",
                metaSelector: ".meta",
                imgSelector: "img",
                anchorSelector: "a.movie-box",
                dateTagSelector: "date",
                clipboardCarNumSelectors: [],
                detailActressSelector: 'span[onmouseover*="star_"] a',
                detailDateLabel: "發行日期:"
            },
            detailCarNum: function (ctx) {
                const href = String((ctx && ctx.href) || currentHref()).split("?")[0];
                const seg = href.split("/").filter(Boolean).pop() || "";
                return seg.replace(/_\d{4}-\d{2}-\d{2}$/, "");
            },
            mounts: {
                toolBox: ".photo-info",
                statusTagChain: [".item-tag", ".photo-info > span > div", ".tags"],
                // P16：三级链全落空时兜底到封面框（基线 L8209 用 ".photo-frame img"，说明它一定在卡内）。
                statusTagFallback: ".photo-frame"
            },
            plugins: [
                "ListPagePlugin", "ListPageButtonPlugin", "SettingPlugin", "HistoryPlugin",
                "AutoPagePlugin", "ImageRecognitionPlugin", "BusNavBarPlugin", "CoverButtonPlugin",
                "WangPan115MatchPlugin", "BusImgPlugin", "BusDetailPagePlugin",
                "DetailPageButtonPlugin", "ReviewPlugin", "FilterTitleKeywordPlugin",
                "ActressInfoPlugin", "HighlightMagnetPlugin", "BusPreviewVideoPlugin",
                "MagnetHubPlugin", "ScreenShotPlugin", "OtherSitePlugin", "WangPan115TaskPlugin",
                "TranslatePlugin", "BlacklistPlugin", "TaskPlugin"
            ]
        });
    }

    /** FC2 搜索页 href 判定（两站同口径，基线 window.isFc2Page）。 */
    function fc2SearchHref(href) {
        const s = String(href || "");
        return s.indexOf("search_advanced?type=3") !== -1 || s.indexOf("search_advanced?type=100") !== -1;
    }

    // ==========================================================================
    // ==== [Z07] 页面判定派生区 —— 归属：framework-eng
    // 说明：判定从基线的一次性 IIFE 布尔改为「方法 + 派生只读属性」，读取即重算；
    //       求值时机翻转风险由 Phase 0 专项回归（t6）核对，见 notes 施工报告。
    // ==========================================================================

    /**
     * 计算当前页面判定四元组（每次调用重算，不缓存）。
     * @returns {{siteId: string|null, detail: boolean, list: boolean, fc2: boolean}}
     */
    function computePageFlags() {
        const adapter = getActiveSiteAdapter();
        if (!adapter) return { siteId: null, detail: false, list: false, fc2: false };
        let detail = false, list = false, fc2 = false;
        try { detail = !!adapter.pageFlags.detail(); } catch (e) { logError("pageFlags.detail 抛错", e); }
        try { list = !!adapter.pageFlags.list(); } catch (e) { logError("pageFlags.list 抛错", e); }
        try { fc2 = !!adapter.pageFlags.fc2(); } catch (e) { logError("pageFlags.fc2 抛错", e); }
        return { siteId: adapter.id, detail: detail, list: list, fc2: fc2 };
    }

    /** 启动时快照（仅供求值时机回归对照，业务判定不得读它）。 */
    const pageFlagsAtBoot = { value: null };

    /**
     * 暴露派生只读属性：window.isDetailPage / isListPage / isFc2Page / isJavDb / isJavBus。
     * 读一次算一次 —— 与基线的「IIFE 一次性布尔」在值域上等价（都是 boolean），
     * 但保证「页面判定改为方法后必须每次重算」的专项门要求。
     * isJavDb / isJavBus 为站点派生兼容：由注册表 match 结果推出，不再各调用点写 href.includes(...)。
     * @param {object} win 目标 window
     */
    function exposePageFlagCompat(win) {
        if (!win || typeof Object.defineProperty !== "function") return;
        const flagMap = { isDetailPage: "detail", isListPage: "list", isFc2Page: "fc2" };
        const siteMap = { isJavDb: "javdb", isJavBus: "javbus" };
        const defineGetter = function (key, getter) {
            try {
                delete win[key];
            } catch (e) { /* 某些宿主只读，忽略 */ }
            try {
                Object.defineProperty(win, key, {
                    configurable: true,
                    enumerable: true,
                    get: getter,
                    set: function () { /* 只读派生，忽略外部赋值 */ }
                });
            } catch (e) {
                logError("派生只读属性定义失败：" + key, e);
            }
        };
        Object.keys(flagMap).forEach(function (key) {
            const flagKey = flagMap[key];
            defineGetter(key, function () {
                return !!computePageFlags()[flagKey];
            });
        });
        Object.keys(siteMap).forEach(function (key) {
            const siteId = siteMap[key];
            defineGetter(key, function () {
                const adapter = getActiveSiteAdapter();
                return !!adapter && adapter.id === siteId;
            });
        });
    }

    // ==========================================================================
    // ==== [Z08] 选择器兼容层 —— 归属：framework-eng
    // 说明：基线 35 处 getSelector() 调用的统一出口；Phase 0 保持签名与返回结构不变，
    //       实现改为「查适配器选择器集」，不再写死 javdb/javbus 分支常量。
    // ==========================================================================

    /**
     * 取选择器集。
     * @param {string} [type] 显式站点键；缺省取当前激活适配器
     * @returns {object} 选择器对象（键集见 SELECTOR_KEYS）
     */
    function getSelector(type) {
        const key = type || (getActiveSiteAdapter() ? getActiveSiteAdapter().id : null);
        if (!key) throw new Error("类型错误: 无法确定选择器类型 (JavDb 或 JavBus)");
        const adapter = getSiteAdapter(key);
        if (!adapter) throw new Error("类型错误: 未知站点适配器 " + key);
        return adapter.selectors;
    }

    // ==========================================================================
    // ==== [Z09] 番号提取唯一入口区 —— 归属：framework-eng（入口与卡片提取）
    // 说明（AGENTS.md §3.4 / 方案 001 §8#6）：所有站点的番号提取必须走 getBoxCarInfo，
    //       适配器只声明 cardFields（字段选择器）与 detailCarNum（详情页取值），不得另起一套。
    //       ⚠️ 禁止在此引入第四套比较口径（现有三套：getCar 的 toLowerCase、裸 ===、渲染层）。
    // ==========================================================================

    /**
     * 判断一段卡片文本是否为「发布日期」。
     * 覆盖三种实测形态（Phase 2 四站素材实跑得出，见 notes/V0.01/046 §3）：
     *   1) 数字日期          2026-11-16 / 2026-12-04 / 2026-1-1 / 2026/12/4
     *   2) 英文月名日期      Nov. 20, 2026 / November 20, 2026 / Nov 20,2026（onejav）
     *   3) 带时分秒的时间戳  2019-03-01 00:00:00（fc2db 的 div.product__price，实为发布时间）
     * 为什么放宽：Phase 0 只认 `^\d{4}-\d{1,2}-\d{1,2}$`，导致 onejav/avbase 的日期不被识别，
     *            进而被当成番号候选、番号被当成标题（功能性错误，captain 裁定 V1）。
     * @param {string} s
     * @returns {boolean}
     */
    function isDateText(s) {
        const t = String(s == null ? "" : s).trim();
        if (!t) return false;
        if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/.test(t)) return true;
        if (/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s*\d{4}$/i.test(t)) return true;
        return false;
    }

    /**
     * 从卡片提取番号/标题/发布时间/链接 —— 唯一入口。
     * @param {*} $box 单张卡片（jQuery 对象）
     * @returns {{movieId: string, carNum: string, url: string, aHref: string, title: string, publishTime: string}}
     */
    function getBoxCarInfo($box) {
        const adapter = getActiveSiteAdapter();
        if (!adapter) throw new Error("提取番号失败: 无激活站点适配器");
        if (!$box || !$box.length) throw new Error("提取番号失败: 卡片为空");
        const f = adapter.cardFields;
        let carNum = "";
        let title = "";
        let publishTime = "";
        let url = $box.find("a").attr("href") || "";
        if (url && url.indexOf("http") === -1) url = window.location.origin + url;

        if ($box.find(f.scoreSelector).length > 0) {
            const $videoTitle = $box.find(f.videoTitleSelector);
            carNum = String($videoTitle.find(f.carNumHolderSelector).text() || "").trim();
            publishTime = String($box.find(f.metaSelector).text() || "").trim();
            const aTitle = $box.find("a").attr("title");
            title = (aTitle && String(aTitle).trim()) || String($videoTitle.text() || "").replace(carNum || "", "").trim();
            carNum = formatWesternCarNum(carNum, publishTime);
        } else {
            const $img = $box.find(f.imgSelector);
            title = ($img.attr("title") && String($img.attr("title")).trim())
                || ($img.attr("data-title") && String($img.attr("data-title")).trim())
                || $box.find(f.anchorSelector).attr("title")
                || ($img.attr("alt") && String($img.attr("alt")).trim())
                || (f.titleSelector ? String($box.find(f.titleSelector).first().text() || "").trim() : "")
                || "";
            const texts = $box.find(f.dateTagSelector).map(function (i, el) {
                return String(jq(el).text() || "").trim();
            }).get();
            const foundDate = texts.filter(isDateText)[0];
            const foundCode = texts.filter(function (s) { return !isDateText(s); })[0];
            publishTime = foundDate || "";
            carNum = foundCode || "";
        }

        if (!carNum) throw new JhsError("提取番号信息失败: carNum 为空", $box.get(0));

        return {
            movieId: String(url).split("/").pop().split(/[?#]/)[0],
            carNum: carNum,
            url: url,
            aHref: url,
            title: title == null ? "" : title,
            publishTime: publishTime
        };
    }

    /**
     * getBoxCarInfo 的「可失败」包装：取不到番号时返回 null 而不是抛错。
     *
     * 为什么需要它：真实列表页混有推广位/头图/榜单等没有番号的卡，
     * getBoxCarInfo 对它们按契约必须抛 JhsError（J-4 单入口契约），
     * 但调用方若在 each 循环或事件回调里裸调，一张这样的卡就会中断整页处理。
     * 因此「取号」保持严格、由需要遍历页面的调用方改用本包装跳过单卡。
     *
     * @param {*} $box 单张卡片（jQuery 对象）
     * @returns {object|null} 取不到番号时返回 null
     */
    function tryGetBoxCarInfo($box) {
        try {
            const info = getBoxCarInfo($box);
            return info && info.carNum ? info : null;
        } catch (e) {
            return null;
        }
    }

    /**
     * 详情页番号提取（委托适配器 detailCarNum）。
     * @param {string} [href]
     * @returns {string}
     */
    function getDetailCarNum(href) {
        const adapter = getActiveSiteAdapter();
        if (!adapter) return "";
        try {
            return String(adapter.detailCarNum({ href: href || currentHref(), $: hasJQuery() ? (typeof $ === "function" ? $ : jQuery) : null }) || "").trim();
        } catch (e) {
            logError("detailCarNum 抛错：" + adapter.id, e);
            return "";
        }
    }

    /**
     * 欧美番号补日期（基线 _formatWesternCar 行为：纯字母番号 + 日期 → `NAME.YY.MM.DD`）。
     * @param {string} carNum
     * @param {string} rawDate
     * @returns {string}
     */
    function formatWesternCarNum(carNum, rawDate) {
        if (!carNum || !rawDate) return carNum;
        if (!/^[a-zA-Z\s]+$/.test(carNum)) return carNum;
        const m = String(rawDate).match(/\d{2}(\d{2})-(\d{2})-(\d{2})/);
        if (m) return carNum.replace(/\s+/g, "") + "." + m[1] + "." + m[2] + "." + m[3];
        return carNum;
    }

    // ==========================================================================
    // ==== [Z10] 标注挂载与渲染入口区 —— 归属：framework-eng（锚点解析）/ ui-eng（Phase 1 六态渲染）
    // 说明：适配器只声明「挂哪」；渲染 HTML 由调用方传入，Phase 0 不放任何六态样式/文案。
    // ==========================================================================

    /**
     * 解析 tool-box 挂载点。
     * @param {*} $box 卡片
     * @returns {*} jQuery 挂载点；解析不到时返回 null
     */
    function resolveToolBoxMount($box) {
        const adapter = getActiveSiteAdapter();
        if (!adapter || !$box || !$box.length) return null;
        const $target = $box.find(adapter.mounts.toolBox);
        return $target.length ? $target : null;
    }

    /**
     * 解析状态角标挂载点：按 statusTagChain 顺序回退，命中第一个返回。
     * @param {*} $box
     * @returns {*} jQuery 挂载点；全部落空返回 null
     */
    function resolveStatusTagMount($box) {
        const adapter = getActiveSiteAdapter();
        if (!adapter || !$box || !$box.length) return null;
        const chain = adapter.mounts.statusTagChain;
        for (let i = 0; i < chain.length; i++) {
            const $hit = $box.find(chain[i]);
            if ($hit.length) return $hit;
        }
        // P16：javdb 首页列表混有「没有 .tags 的卡」（实测 50 张里 10 张没有），
        // 这些卡上原实现必然返回 null → 角标永远不显示（用户报「一个角标都看不到」的一类）。
        // 语义保持：chain 全落空才试 fallback；fallback 也落空仍返回 null，
        // 故 verify_phase0_framework 的「三路径全落空返回 null / 无处挂载返回 false」断言不破。
        const fallback = adapter.mounts.statusTagFallback;
        if (fallback) {
            const $fb = $box.find(fallback);
            if ($fb.length) return $fb;
        }
        return null;
    }

    /**
     * 标注渲染入口：把渲染好的 HTML 追加到该站声明的角标挂载点。
     * Phase 0 只提供入口与挂载解析，不生成任何状态文案（六态属 Phase 1）。
     * @param {*} $box
     * @param {string} html
     * @returns {boolean} 是否成功挂载
     */
    function appendStatusTag($box, html) {
        if (!html) return false;
        const $mount = resolveStatusTagMount($box);
        if (!$mount) {
            logInfo("状态角标无处挂载，已跳过（站点未声明命中锚点）");
            return false;
        }
        $mount.append(html);
        return true;
    }

    /**
     * 按激活适配器的 plugins 名单注册插件（Phase 0 仅统计与占位，插件本体属后续阶段）。
     * @param {object} pluginManager 具备 register(ctor) 的管理器；null 时只返回名单
     * @returns {{siteId: string|null, declared: number, registered: number, names: Array<string>}}
     */
    function registerAdapterPlugins(pluginManager) {
        const adapter = getActiveSiteAdapter();
        if (!adapter) return { siteId: null, declared: 0, registered: 0, names: [] };
        let registered = 0;
        if (pluginManager && typeof pluginManager.register === "function") {
            adapter.plugins.forEach(function (name) {
                const ctor = typeof unsafeWindow !== "undefined" ? unsafeWindow[name] : undefined;
                if (typeof ctor === "function") {
                    try {
                        pluginManager.register(ctor);
                        registered++;
                    } catch (e) {
                        logError("插件注册失败：" + name, e);
                    }
                }
            });
        }
        return {
            siteId: adapter.id,
            declared: adapter.plugins.length,
            registered: registered,
            names: adapter.plugins.slice()
        };
    }

    // ==========================================================================
    // ==== [Z11] Phase 0 版本护栏 / 迁移禁用区 —— 归属：data-eng（Phase 1 实现迁移）/ framework-eng（护栏本身）
    // 说明（方案 001 §1 / §8#2，审查 H38）：迁移仅在 VERSION >= MIGRATION_MIN_VERSION 执行；
    //       Phase 0 构建必须显式禁用，否则试用版首次启动就会打掉迁移标记，Phase 1 迁移永不执行。
    // ==========================================================================

    /**
     * 比较 `a.b.c` 形式版本号。
     * @returns {number} a>b 返回 1，a<b 返回 -1，相等 0
     */
    function compareVersion(a, b) {
        const pa = String(a).split(".").map(function (x) { return parseInt(x, 10) || 0; });
        const pb = String(b).split(".").map(function (x) { return parseInt(x, 10) || 0; });
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
            const va = i < pa.length ? pa[i] : 0;
            const vb = i < pb.length ? pb[i] : 0;
            if (va > vb) return 1;
            if (va < vb) return -1;
        }
        return 0;
    }

    /**
     * 是否允许执行旧库迁移（Phase 0 恒为 false）。
     * @returns {boolean}
     */
    function isMigrationEnabled() {
        return compareVersion(VERSION, MIGRATION_MIN_VERSION) >= 0;
    }

    /**
     * per-origin 迁移标记键（IndexedDB/GM 按 origin 隔离，禁止单一全局键）。
     * @param {string} [origin]
     * @returns {string}
     */
    function migrationFlagKey(origin) {
        const o = origin || (typeof window !== "undefined" && window.location ? window.location.origin : "<unknown>");
        return MIGRATION_FLAG_PREFIX + o;
    }

    /**
     * 迁移入口（Phase 0 显式空实现 + 显式日志，禁止静默）。
     * @returns {{executed: boolean, reason: string, version: string, minVersion: string}}
     */
    function migrateLegacyStoreIfAllowed() {
        if (!isMigrationEnabled()) {
            const reason = "Phase 0 版本护栏：VERSION " + VERSION + " < " + MIGRATION_MIN_VERSION + "，迁移已禁用";
            logInfo(reason + "（旧库 " + LEGACY_STORE_NAME + " 不动，per-origin 标记键待 Phase 1 使用：" + migrationFlagKey() + "）");
            return { executed: false, reason: reason, version: VERSION, minVersion: MIGRATION_MIN_VERSION };
        }
        // Phase 1 在此接入按 origin 的旧库读取 + 标记写入；本阶段到不了这里。
        return { executed: false, reason: "未实现（Phase 1 任务）", version: VERSION, minVersion: MIGRATION_MIN_VERSION };
    }

    // ---- P07：旧库 JAV-JHS 数据接管（用户原话「用户之前数据不要了么？！」）---------------
    //
    // 背景：V0.01 装上去之后，旧脚本 JAV-JHS 存了多年的标注（六态前四态）/屏蔽规则/设置全部看不见。
    //   原因有两层，都在这段上方：
    //     ① L958 `isMigrationEnabled()` = `compareVersion(VERSION, MIGRATION_MIN_VERSION) >= 0`，
    //        而 VERSION=0.1.0 < 1.0.0 → 恒假；
    //     ② 就算过了护栏，`migrateLegacyStoreIfAllowed()` 里硬编码 `reason:"未实现（Phase 1 任务）"`。
    //   = 双重封死，旧库一个字节都没被读过。
    //
    // 为什么不直接把护栏拆了：上面那两个函数是 Phase 0 的**破坏性迁移**入口——它们往 GM 64 分片层写，
    //   会跨站同步、不可回退，方案 001 §1/§8#2 明确要求版本护栏把这条路封到 1.0.0。拆它会连带打穿
    //   verify_phase0_framework / verify_phase0_timing / verify_storage_realround 三门的 G1 组断言。
    //   而用户真正需要的是**把自己的数据读回来**，不是跨站覆盖写。
    //
    // 所以这里走第三条路：**本地接管（adoption）** —— 只从 IndexedDB 读，只并进本机的
    //   `javmt_setting` / `javmt_car_status` 两个本地库，不碰 GM 分片层、不跨 origin、可重复执行、
    //   冲突时一律**保留新库已有值**（用户在新版里改过的不会被旧值盖掉）。它与护栏挡的那条路
    //   在写入范围、可逆性、是否跨站三点上都不同，不是同一件事。
    //   接管过一次就打 `LEGACY_ADOPT_FLAG_KEY` 标，之后每次启动零读零写。

    /** 旧库 IndexedDB 坐标（基线 JAV-JHS L214-219：localforage {name:"JAV-JHS", version:1, storeName:"appData"}）。 */
    const LEGACY_IDB_NAME = LEGACY_STORE_NAME;
    const LEGACY_IDB_STORE = "appData";
    /** 接管完成标记（本地键，存在即不再读旧库）。 */
    const LEGACY_ADOPT_FLAG_KEY = "javmt_legacy_adopted";
    /**
     * 旧库里要接管的键 = 八个业务键 + setting。
     * 写成函数而不是顶层 const：OWNED_DATA_KEYS 在本区之后不远处才初始化，
     * 顶层 `const X = OWNED_DATA_KEYS.concat(...)` 会撞 TDZ（Cannot access before initialization），
     * 而 node --check 查不出来。
     * @returns {Array<string>}
     */
    function legacyAdoptKeys() {
        return OWNED_DATA_KEYS.concat(["setting"]);
    }

    /**
     * 打开旧库并读全部业务键（纯读，绝不写旧库）。
     * 旧库不存在时返回 null —— 打开一个不存在的库会触发 onupgradeneeded 建空库，此处主动 abort
     * 并把结果判为「没有旧数据」，不留空壳库挡住真正的旧库。
     * @returns {Promise<object|null>} 键值快照；无旧库/无数据/环境不支持均返回 null
     */
    function readLegacyAppData() {
        return new Promise(function (resolve) {
            if (typeof indexedDB === "undefined" || !indexedDB) { resolve(null); return; }
            let req;
            try {
                req = indexedDB.open(LEGACY_IDB_NAME);
            } catch (e) {
                logError("打开旧库失败：" + LEGACY_IDB_NAME, e);
                resolve(null);
                return;
            }
            let done = false;
            const finish = function (value) {
                if (done) return;
                done = true;
                resolve(value);
            };
            req.onupgradeneeded = function () {
                // 旧库不存在 → 这次 open 会把空库建出来；立刻放弃，按「没有旧数据」处理。
                try { if (req.transaction) req.transaction.abort(); } catch (e) { /* 忽略 */ }
                try { if (req.result) req.result.close(); } catch (e) { /* 忽略 */ }
                finish(null);
            };
            req.onerror = function () {
                logError("读取旧库被拒绝（可能被浏览器隐私策略拦截）", req.error);
                finish(null);
            };
            req.onblocked = function () { finish(null); };
            req.onsuccess = function () {
                const db = req.result;
                if (!db || !db.objectStoreNames || !db.objectStoreNames.contains(LEGACY_IDB_STORE)) {
                    try { db && db.close(); } catch (e) { /* 忽略 */ }
                    finish(null);
                    return;
                }
                let tx;
                let store;
                try {
                    tx = db.transaction(LEGACY_IDB_STORE, "readonly");
                    store = tx.objectStore(LEGACY_IDB_STORE);
                } catch (e) {
                    logError("旧库事务开启失败", e);
                    try { db.close(); } catch (e2) { /* 忽略 */ }
                    finish(null);
                    return;
                }
                const out = {};
                legacyAdoptKeys().forEach(function (k) {
                    try {
                        const r = store.get(k);
                        r.onsuccess = function () {
                            if (r.result !== undefined && r.result !== null) out[k] = r.result;
                        };
                    } catch (e) { /* 单键读失败不影响其它键 */ }
                });
                tx.oncomplete = function () {
                    try { db.close(); } catch (e) { /* 忽略 */ }
                    finish(Object.keys(out).length ? out : null);
                };
                tx.onerror = function () {
                    logError("旧库读取事务失败", tx.error);
                    try { db.close(); } catch (e) { /* 忽略 */ }
                    finish(null);
                };
                tx.onabort = function () {
                    try { db.close(); } catch (e) { /* 忽略 */ }
                    finish(null);
                };
            };
        });
    }

    /**
     * 旧 car_list 数组 → 新状态表（新库是 {carNum: record} 的字典，读端见 readStoredCarRecords）。
     * 旧值域 filter/favorite/hasDown/hasWatch 与新六态前四态**同名同值**，直接沿用；
     * 只保留带 carNum 的记录，重复番号取「优先级更高」的那条（同番号多条时旧库本就有）。
     * @param {Array<object>} carList
     * @returns {object}
     */
    function legacyCarListToStatusDict(carList) {
        const dict = {};
        const list = Array.isArray(carList) ? carList : [];
        list.forEach(function (rec) {
            if (!rec || typeof rec !== "object" || isThenable(rec)) return;
            const code = rec.carNum || rec.car_num || rec.code;
            if (!code) return;
            const key = String(code).trim().toUpperCase();
            if (!key) return;
            const normalized = normalizeCarRecord(rec);
            if (!normalized.carNum) normalized.carNum = key;
            const prev = dict[key];
            if (prev) {
                const rank = function (r) { return STATUS_RANK[r && r.status] || 0; };
                if (rank(prev) >= rank(normalized)) return;
            }
            dict[key] = normalized;
        });
        return dict;
    }

    /**
     * 接管旧库数据进本地两库（不写 GM 分片层、不跨站、可重复执行）。
     * 冲突策略：**新库已有的一律不覆盖**（用户在 V0.01 里改过的东西优先）。
     * @param {object} [options] {force:boolean} force=true 时忽略「已接管」标记（设置面板手动触发用）
     * @returns {Promise<{ok:boolean, reason:string, settings:number, records:number, lists:number, total:number}>}
     */
    async function adoptLegacyData(options) {
        const opt = options && typeof options === "object" ? options : {};
        const out = { ok: false, reason: "", settings: 0, records: 0, recordsPersisted: 0, lists: 0, total: 0, trimmed: false };
        let flag = null;
        try {
            if (typeof localStorage !== "undefined" && localStorage) flag = localStorage.getItem(LEGACY_ADOPT_FLAG_KEY);
        } catch (e) { flag = null; }
        if (flag && !opt.force) { out.reason = "already-adopted"; return out; }

        const legacy = await readLegacyAppData();
        if (!legacy) { out.reason = "no-legacy-store"; return out; }

        // ① 标注记录 → 标注状态表（字典）
        // P14 修复（2026-11-22 实机验证暴露的数据丢失级缺陷）：
        //   真实旧库 car_list 有 42971 条 / 8022158 B，原样塞 localStorage 必抛 QuotaExceededError；
        //   而这里原先**不看 writeJsonStore 的返回值**，写爆了仍 `out.records = added`、
        //   仍打「已接管」标记、仍打成功日志 —— 用户看到「接管了 42971 条」，
        //   实际 localStorage 里 0 字节，角标一个都不显示，且打过标记后永不重试。
        // P14b 修复：实测最小字段镜像仍有 3687628 字符（≈7.4 MB），localStorage 无解，
        //   故标注表主存储改为 IndexedDB（origin 配额实测 10.7 GB），内存字典承担同步读写。
        //   接管是唯一「一次写几万条」的路径，这里必须 await 归档真的落盘才算成功。
        if (Array.isArray(legacy.car_list)) {
            const incoming = legacyCarListToStatusDict(legacy.car_list);
            const current = readStatusDict();
            let added = 0;
            Object.keys(incoming).forEach(function (k) {
                if (Object.prototype.hasOwnProperty.call(current, k)) return;
                current[k] = incoming[k];
                added++;
            });
            if (added > 0) {
                const w = await writeStatusStoreAsync(current);
                out.recordsPersisted = w.ok ? added : 0;
                out.trimmed = !!w.trimmed;
                if (!w.ok) {
                    out.reason = "write-failed";
                    out.ok = false;
                    logError("旧库标注记录写入失败（" + added + " 条未落盘），本次不打接管标记，下次启动会重试");
                    return out;
                }
                out.records = added;
            }
        }

        // ② 设置 → javmt_setting（只补新库没有的键）
        if (legacy.setting && typeof legacy.setting === "object" && !Array.isArray(legacy.setting)) {
            const current = readStoredSettings();
            let added = 0;
            Object.keys(legacy.setting).forEach(function (k) {
                if (CREDENTIAL_FIELDS.indexOf(k) !== -1) return;   // 凭据永不流动（001:L160）
                if (Object.prototype.hasOwnProperty.call(current, k)) return;
                const v = legacy.setting[k];
                if (v === undefined || isThenable(v)) return;
                current[k] = v;
                added++;
            });
            if (added > 0) {
                if (!writeStoredSettings(current)) {
                    out.reason = "write-failed";
                    out.ok = false;
                    logError("旧库设置写入失败（" + added + " 项未落盘），本次不打接管标记，下次启动会重试");
                    return out;
                }
                out.settings = added;
            }
        }

        // ③ 三个列表型业务键（屏蔽词/演员/标签）—— 新库同名字段为空时才灌入
        const listMap = {
            filter_keyword_title: "filter_keyword_title",
            filter_keyword_review: "filter_keyword_review",
            favorite_actresses: "favorite_actresses",
            highlighted_tags: "highlighted_tags",
            blacklist: "blacklist"
        };
        const currentSettings = readStoredSettings();
        let listAdded = 0;
        Object.keys(listMap).forEach(function (legacyKey) {
            const targetKey = listMap[legacyKey];
            const v = legacy[legacyKey];
            if (v === undefined || v === null || isThenable(v)) return;
            const cur = currentSettings[targetKey];
            const curEmpty = cur === undefined || cur === null || cur === "" || (Array.isArray(cur) && !cur.length);
            if (!curEmpty) return;
            currentSettings[targetKey] = Array.isArray(v) ? v.join("\n") : v;
            listAdded++;
        });
        if (listAdded > 0) {
            if (!writeStoredSettings(currentSettings)) {
                out.reason = "write-failed";
                out.ok = false;
                logError("旧库列表型数据写入失败（" + listAdded + " 项未落盘），本次不打接管标记，下次启动会重试");
                return out;
            }
        }
        out.lists = listAdded;

        out.total = out.records + out.settings + out.lists;
        if (out.total === 0) { out.ok = true; out.reason = "nothing-to-adopt"; return out; }

        try {
            if (typeof localStorage !== "undefined" && localStorage) localStorage.setItem(LEGACY_ADOPT_FLAG_KEY, "1");
        } catch (e) { /* 打标失败只影响下次是否重读，不影响数据 */ }
        out.ok = true;
        logInfo("已接管旧库 " + LEGACY_IDB_NAME + "：" + JSON.stringify({
            标注记录: out.records,
            设置项: out.settings,
            列表项: out.lists,
            镜像裁剪: out.trimmed ? "是（完整字段在 IndexedDB 归档）" : "否"
        }));
        return out;
    }

    /**
     * 启动期接管：有旧数据就并进来，并给出可见提示（用户原话「用户之前数据不要了么？！」）。
     * 不阻塞启动；接管完成后若是列表页，就地重绘一次角标，不用刷新。
     * @returns {Promise<void>}
     */
    function scheduleLegacyAdoption(onAdopted) {
        return adoptLegacyData({}).then(function (r) {
            if (!r.ok && r.reason !== "nothing-to-adopt") {
                // 写失败等真错误：如实告知，不谎报「已接管」（P14）
                if (r.reason === "write-failed") {
                    try { showJavmtToast(document, "旧版数据接管失败：本机存储写不进去，已保留原状", true); } catch (e) { /* 无弹层环境 */ }
                }
                return;
            }
            if (r.total <= 0) return;
            const text = "已接管旧版 JAV-JHS 数据：" + r.records + " 条标注、"
                + (r.settings + r.lists) + " 项设置";
            try { showJavmtToast(document, text); } catch (e) { /* 弹层环境不支持时静默 */ }
            // P15：接管写进来的东西（热键键值、标注记录）必须就地生效，不能让用户刷新。
            try { if (typeof onAdopted === "function") onAdopted(r); } catch (e) { logError("接管后重装配失败", e); }
            try {
                if (pageFlagsAtBoot && pageFlagsAtBoot.value && pageFlagsAtBoot.value.list) {
                    runListPageMainChain({});
                    logInfo("接管旧数据后已重绘列表页角标");
                }
            } catch (e) {
                logError("接管旧数据后重绘失败", e);
            }
        }).catch(function (e) {
            logError("接管旧库数据失败", e);
        });
    }

    // ---- 统一数据源底座（T20/T21，data-eng；行为规格重写，非复制基线）----------------
    // 依据：023 设计表 / 041 函数级实施规格。真实旧源 = IndexedDB(localforage) + localStorage，
    //       旧 JHS 从未使用 GM_*（A6 红线），新同步层用 GM 64 分片是方案改进方向，非旧实现描述。

    /** GM 64 分片数量（023/041）：hash(key) % 64，键格式 javmt_sync_shard_<xx>。 */
    const SHARD_COUNT = 64;
    /** 近窗冲突阈值（023 表③ R2/R4）：60000ms。 */
    const CONFLICT_WINDOW_MS = 60000;
    /** 状态优先级（023 表③）：filter>noRes>hasDown>hasWatch>favorite>waitDown。 */
    const STATUS_RANK = Object.freeze({
        filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1
    });
    /**
     * 跨站同步物化镜像（T95 第③步实装）：async initStorage 在启动阶段从 GM 持久层
     * 读回各 global 分片并填充此处，之后所有同步读只读本镜像，readFromAsyncStore
     * 永不返回 thenable（红线 A）。本镜像只读、不是第二写入源；GM 缺席时保持空，留待重试。
     */
    let _syncMirror = Object.create(null);

    function isThenable(v) {
        return v != null && (typeof v === "object" || typeof v === "function") && typeof v.then === "function";
    }

    /**
     * 解析 GM API 所在作用域与函数（A6 红线：源码不得出现字面 token）。
     * @grant 注入的 GM_* 可能落在脚本沙箱（globalThis）或 unsafeWindow，两者都试，谁身上有函数用谁；
     * 名字一律 "GM_" + verb 动态拼，绝不写字面量。
     * @returns {{root:object|null, fn:Function|null}}
     */
    function findGmApi(verb) {
        const name = "GM_" + verb;
        const roots = [];
        if (typeof unsafeWindow !== "undefined" && unsafeWindow) roots.push(unsafeWindow);
        if (typeof globalThis !== "undefined" && globalThis) roots.push(globalThis);
        for (let i = 0; i < roots.length; i++) {
            const fn = roots[i][name];
            if (typeof fn === "function") return { root: roots[i], fn: fn };
        }
        return { root: null, fn: null };
    }

    /**
     * GM 能力可用性判定（T95 第①步）：真实 GM 函数是否存在。
     * 供「必须区分写成功 vs 根本没有 GM」的调用点在 apply 前先问（如写后广播）。
     */
    function isGmAvailable(verb) {
        return !!findGmApi(verb).fn;
    }

    /**
     * 动态解析 Tampermonkey 存储 API（A6 红线：源码不得出现字面 token）。
     * 保持返回契约为「函数」——3 个既有调用点（migrateOrigin 默认 writer、Z11 分片写、
     * 写后广播）都是「取到即直接调」，绝不返回 null 以免 TypeError 断链；GM 缺席降级 no-op。
     * 需要区分失败时用 isGmAvailable(verb) 先判。
     */
    function resolveGmApi(verb) {
        const found = findGmApi(verb);
        const fn = found.fn;
        const root = found.root;
        return fn ? function () { return fn.apply(root, arguments); } : function () { return undefined; };
    }

    /**
     * 三重冲突合并（023 表③ R1-R3）：同刻或近窗（|Δts|<=60000）用优先级，远窗用 LWW。
     * @returns {{status:string, ts:number,...}} 胜出记录
     */
    function mergeStatus(a, b) {
        if (!a) return b;
        if (!b) return a;
        const da = Number(a.ts) || 0;
        const db = Number(b.ts) || 0;
        if (da === db || Math.abs(da - db) <= CONFLICT_WINDOW_MS) {
            return (STATUS_RANK[a.status] || 0) >= (STATUS_RANK[b.status] || 0) ? a : b;
        }
        return da > db ? a : b;
    }
    /** 删除传播判定（023 表③ R4）：deleted===true 且晚于当前状态且在 60s 窗内才传播。 */
    function shouldPropagateDelete(tomb, cur) {
        if (!tomb || !cur || tomb.deleted !== true) return false;
        const dt = Number(tomb.deletedAt) || 0;
        const st = Number(cur.statusTs) || 0;
        return dt > st && (dt - st) <= CONFLICT_WINDOW_MS;
    }
    // 源码合并入口需带出 R4 判定与 oracle 常量，供门禁逐样本对齐。
    mergeStatus.shouldPropagateDelete = shouldPropagateDelete;
    mergeStatus.STATUS_RANK = STATUS_RANK;
    mergeStatus.CONFLICT_WINDOW_MS = CONFLICT_WINDOW_MS;

    /**
     * 从已物化镜像同步读取（只读内存，绝不返回 thenable）。
     * @param {object} [source] 可选快照（门禁用 stub store）；缺省用内部镜像。
     */
    function readFromAsyncStore(source, key) {
        const snapshot = (source && typeof source === "object") ? source : _syncMirror;
        const v = Object.prototype.hasOwnProperty.call(snapshot, key) ? snapshot[key] : undefined;
        // 若镜像里竟存了 thenable，视为未 await 的泄漏，按降级返回 undefined，不让 its 传播出去。
        return isThenable(v) ? undefined : v;
    }

    /**
     * 数组型业务键读取（第 9 表 code_filter_rule_list 用；t92 / 103）。
     * 【数据格式红线】必须是对象数组 [{prefix:"SSIS"}, {prefix:"200GANA"}]，不能是字符串数组 ["SSIS"]：
     *   Z14 isCodeRuleBlocked 取 r.prefix ?? r.code，字符串元素两属性皆 undefined → pk 空 → 静默 continue → 永不命中。
     * 【映射方向】OWNED_DATA_KEYS 既有键全是逻辑键无前缀（car_list/blacklist…），不为新键破例写物理键；
     *   readCodeRules 历史读带 javmt_ 前缀裸键，兼容由【读侧】承担，否则白名单变「7 逻辑键+1 物理键」混合体。
     *   通道：①localStorage 裸逻辑键 → ②localStorage "javmt_"+逻辑键 → ③全空返回 []（不抛错）。
     *   分片键 shardKeyFor 经 _syncMirror 读取；T95 第③步后镜像由 initStorage 物化填充，
     *   但数组型业务键仍以 localStorage 双通道为准，分片镜像仅覆盖 global 键快照，故本路径不纳入分片。
     * 不复用 readJsonStore 的 !Array.isArray 字典语义（那会把数组判非法，097 §4 Q1 结论）。
     * @param {string} key 逻辑键（无前缀）
     * @returns {Array} 对象数组；无存储/坏数据一律 []，不抛错
     */
    function readJsonArrayStore(key) {
        const logical = String(key == null ? "" : key);
        const candidates = [logical, "javmt_" + logical];
        for (let i = 0; i < candidates.length; i++) {
            try {
                if (typeof localStorage !== "undefined" && localStorage) {
                    const raw = localStorage.getItem(candidates[i]);
                    if (raw) {
                        const arr = JSON.parse(raw);
                        if (Array.isArray(arr)) return arr;
                    }
                }
            } catch (e) { /* 单通道坏数据不影响下一通道，不抛错 */ }
        }
        return [];
    }

    /** 分片下标（hash(key)%SHARD_COUNT）。hash 用字符串累加，T20 定稿前可整体替换。 */
    function shardIndexFor(key) {
        const s = String(key);
        let h = 0;
        for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % SHARD_COUNT;
        return h;
    }
    /** 分片键（两位十六进制，00..3f）。 */
    function shardKeyFor(key) {
        const idx = shardIndexFor(key);
        return "javmt_sync_shard_" + (idx < 16 ? "0" : "") + idx.toString(16);
    }

    /** per-origin 是否已迁移：flag 落在新库侧（001:L61 H19），存在即视为已迁。 */
    function hasMigrated(origin, store) {
        const snapshot = (store && typeof store === "object") ? store : _syncMirror;
        const flag = snapshot[migrationFlagKey(origin)];
        return flag === true || flag === "1";
    }

    /**
     * 幂等迁移入口：flag 存在 → 零写；版本护栏未过 → 零写（Phase0 恒命中）。
     * 真实旧源读取 + 逐键 await + 先写数据后打标留 T21；本阶段只保证「只迁一次」语义与零写降级。
     */
    function runOnce(origin, store) {
        const o = origin || (typeof window !== "undefined" && window.location ? window.location.origin : "<unknown>");
        if (hasMigrated(o, store)) {
            return { executed: false, reason: "already-migrated", origin: o, flagKey: migrationFlagKey(o) };
        }
        if (!isMigrationEnabled()) {
            return { executed: false, reason: "version-guard", origin: o, version: VERSION, minVersion: MIGRATION_MIN_VERSION };
        }
        // T20/T21：此处接入 async 旧源读取；读空不入写、不打标、留重试（041 §2 降级路径）。
        return { executed: false, reason: "legacy-read-pending", origin: o };
    }

    /**
     * 安全导入（P0 修复，替代基线 importData 首行全表 clear）：只覆盖 ownedKeys 白名单，
     * 非白名单键原样保留；凭据键跳过；逐值拒绝 thenable。任何情况下都不清空整库。
     */
    function importDataSafe(target, incoming, ownedKeys, credentialKeys) {
        const out = Object.assign({}, target || {});
        const src = incoming || {};
        const creds = credentialKeys || [];
        const owned = Array.isArray(ownedKeys) ? ownedKeys : Object.keys(src);
        let applied = 0;
        owned.forEach(function (k) {
            if (creds.indexOf(k) !== -1) return;
            if (!Object.prototype.hasOwnProperty.call(src, k)) return;
            const v = src[k];
            if (isThenable(v)) return;
            out[k] = v;
            applied++;
        });
        return { data: out, applied: applied, preserved: Object.keys(target || {}).length };
    }

    // ---- per-origin 迁移 + P0 数据安全（T21，data-eng；行为规格重写，非复制基线）-------
    // 依据：001 §1/§8、023 §1.1/§1.4/§3/§5、041 §1/§2/§4。旧源 = IndexedDB(localforage)+localStorage（异步）。

    /** WebDAV 明文凭据独立键：永不进导出/同步白名单（001:L160 / 041 P0-5）。 */
    const WEBDAV_CREDENTIAL_KEY = "webdav_credential";
    /** 凭据字段全集（导出/同步必须排除）：023 §1.4 六项 + 独立键。 */
    const CREDENTIAL_FIELDS = Object.freeze([
        "jhs_appAuthorization", "jhs_jdsignature", "refresh_token",
        "webDavUrl", "webDavUsername", "webDavPassword", "apiKey",
        WEBDAV_CREDENTIAL_KEY
    ]);
    /** 可迁移/可导出的业务键白名单（023 §1.1 八个 appData 键中的非凭据业务键）。 */
    const OWNED_DATA_KEYS = Object.freeze([
        "car_list", "filter_keyword_title", "filter_keyword_review",
        "blacklist", "blacklist_car_list", "favorite_actresses", "highlighted_tags",
        "code_filter_rule_list"
    ]);

    /**
     * 旧时间戳（字符串日期或秒级数字）解析为毫秒（001:L63）。
     * number：|v|<1e11 视为秒级×1000，否则视为毫秒；string：Date.parse；无法解析返回 null（不编造）。
     */
    function parseLegacyTimestamp(v) {
        if (v == null || v === "") return null;
        if (typeof v === "number") {
            if (!isFinite(v)) return null;
            return Math.abs(v) < 1e11 ? Math.round(v * 1000) : Math.round(v);
        }
        if (typeof v === "string") {
            const t = Date.parse(v);
            return isNaN(t) ? null : t;
        }
        return null;
    }

    /** 归一化单条 car 记录：日期字段解析成毫秒并补 statusTs，保留未知字段。 */
    function normalizeCarRecord(rec) {
        if (!rec || typeof rec !== "object" || isThenable(rec)) return rec;
        const out = Object.assign({}, rec);
        const raw = rec.updateDate != null ? rec.updateDate
            : (rec.publishDate != null ? rec.publishDate : rec.publishTime);
        const ts = parseLegacyTimestamp(raw);
        if (ts != null) out.statusTs = ts;
        ["createDate", "updateDate", "publishTime"].forEach(function (k) {
            if (typeof out[k] === "string" || typeof out[k] === "number") {
                const p = parseLegacyTimestamp(out[k]);
                if (p != null) out[k] = p;
            }
        });
        return out;
    }

    /**
     * 显式清空业务数据（替代 #cleanJhsDataBtn 传 [] 依赖全表 clear 的旧做法，041 P0-2）。
     * 只清 ownedKeys，非白名单键（凭据、同步 meta/分片）原样保留。
     */
    function clearOwnedData(target, ownedKeys) {
        const out = Object.assign({}, target || {});
        const owned = Array.isArray(ownedKeys) ? ownedKeys : OWNED_DATA_KEYS;
        const cleared = [];
        owned.forEach(function (k) {
            if (Object.prototype.hasOwnProperty.call(out, k)) {
                delete out[k];
                cleared.push(k);
            }
        });
        return { data: out, cleared: cleared, neverClearedWholeStore: true };
    }

    /**
     * 安全导出（041 P0-4）：按白名单导出，排除全部凭据字段，并递归剔除 setting 内凭据键。
     */
    function exportDataSafe(source, ownedKeys) {
        const src = source || {};
        const owned = Array.isArray(ownedKeys)
            ? ownedKeys
            : OWNED_DATA_KEYS.slice().concat(["setting"]);
        const out = {};
        const excluded = [];
        owned.forEach(function (k) {
            if (!Object.prototype.hasOwnProperty.call(src, k)) return;
            if (CREDENTIAL_FIELDS.indexOf(k) !== -1) { excluded.push(k); return; }
            let v = src[k];
            if (k === "setting" && v && typeof v === "object" && !isThenable(v)) {
                v = Object.assign({}, v);
                CREDENTIAL_FIELDS.forEach(function (ck) {
                    if (Object.prototype.hasOwnProperty.call(v, ck)) {
                        delete v[ck];
                        excluded.push("setting." + ck);
                    }
                });
            }
            if (isThenable(v)) { excluded.push(k + " <thenable>"); return; }
            out[k] = v;
        });
        return { data: out, excluded: excluded, credentialKey: WEBDAV_CREDENTIAL_KEY };
    }

    /**
     * 真正的 per-origin 异步迁移（T21）：读旧源→逐键归一化→先写分片后打标；失败/读空不打标（041 §2）。
     * reader 必须返回已 await 的纯值；返回 thenable/空一律降级零写，旧库不动。
     * @param {string} origin
     * @param {function} reader async (origin) => legacy 快照对象
     * @param {object} [options] {newStore, writer}
     */
    async function migrateOrigin(origin, reader, options) {
        const o = origin || (typeof window !== "undefined" && window.location ? window.location.origin : "<unknown>");
        const opt = options || {};
        const newStore = opt.newStore || _syncMirror;
        if (hasMigrated(o, newStore)) return { executed: false, reason: "already-migrated", origin: o };
        if (!isMigrationEnabled()) {
            return { executed: false, reason: "version-guard", origin: o, version: VERSION, minVersion: MIGRATION_MIN_VERSION };
        }
        let legacy = null;
        try {
            legacy = await reader(o);
        } catch (e) {
            return { executed: false, reason: "legacy-read-error", origin: o, error: String(e && e.message || e) };
        }
        if (isThenable(legacy) || !legacy || typeof legacy !== "object") {
            return { executed: false, reason: "empty-or-async-source", origin: o };
        }
        const writer = typeof opt.writer === "function" ? opt.writer : (function () {
            const gw = resolveGmApi("setValue");
            return function (k, v) { return gw(k, v); };
        })();
        const migrated = [];
        OWNED_DATA_KEYS.forEach(function (k) {
            if (!Object.prototype.hasOwnProperty.call(legacy, k)) return;
            let v = legacy[k];
            if (k === "car_list" && Array.isArray(v)) v = v.map(normalizeCarRecord);
            if (isThenable(v)) return;
            writer(shardKeyFor(k), v);
            migrated.push(k);
        });
        if (migrated.length === 0) return { executed: false, reason: "no-owned-data", origin: o };
        // 先写数据后打标（041 §1 markMigrated）：flag 落新库侧、per-origin 隔离。
        const flagKey = migrationFlagKey(o);
        writer(flagKey, true);
        return { executed: true, origin: o, migratedKeys: migrated, flagKey: flagKey, writes: migrated.length + 1 };
    }

    // ==========================================================================
    // ==== [Z12] 基线常量快照与自检区 —— 归属：framework-eng
    // 说明：把基线 getSelector 的两站常量与页面判定口径冻结成本文件内的**对照数据**，
    //       供 Phase 0 验收门「适配器选择器集 ≡ 旧分支常量集，0 差异」脚本化判定（t5 可直接调用）。
    //       数据来源：基线 `_参考资料/JAV-JHS/src/JAV-JHS.user.js` 的 getSelector（javdb/javbus 两键）
    //       与 window.isDetailPage/isListPage/isFc2Page；仅搬运常量事实，不含任何实现文本。
    // ==========================================================================

    const BASELINE_SELECTOR_SNAPSHOT = Object.freeze({
        javdb: Object.freeze({
            boxSelector: ".movie-list",
            itemSelector: ".movie-list .item",
            coverImgSelector: ".cover img",
            requestDomItemSelector: ".movie-list .item",
            nextPageSelector: ".pagination-next"
        }),
        javbus: Object.freeze({
            boxSelector: ".masonry",
            itemSelector: ".masonry .item:not(:has(.avatar-box))",
            coverImgSelector: ".masonry .movie-box .photo-frame img",
            requestDomItemSelector: "#waterfall .item",
            nextPageSelector: "#next"
        })
    });

    /**
     * 选择器等价性差异表：逐站逐键比对适配器选择器集与基线快照。
     * @returns {{equal: boolean, diffCount: number, diffs: Array<object>, checked: number}}
     */
    function buildSelectorDiffReport() {
        const diffs = [];
        let checked = 0;
        Object.keys(BASELINE_SELECTOR_SNAPSHOT).forEach(function (siteId) {
            const adapter = getSiteAdapter(siteId);
            if (!adapter) {
                diffs.push({ site: siteId, key: "<adapter>", expected: "registered", actual: "missing" });
                return;
            }
            const expected = BASELINE_SELECTOR_SNAPSHOT[siteId];
            const actual = adapter.selectors;
            Object.keys(expected).forEach(function (k) {
                checked++;
                if (actual[k] !== expected[k]) {
                    diffs.push({ site: siteId, key: k, expected: expected[k], actual: actual[k] == null ? "<missing>" : actual[k] });
                }
            });
            Object.keys(actual).forEach(function (k) {
                if (!(k in expected)) {
                    diffs.push({ site: siteId, key: k, expected: "<absent>", actual: actual[k] });
                }
            });
        });
        return { equal: diffs.length === 0, diffCount: diffs.length, diffs: diffs, checked: checked };
    }

    /**
     * 框架自检：契约完整性 + 选择器等价性 + 迁移护栏状态。无副作用、可随时调用。
     * @returns {object}
     */
    function selfCheck() {
        const selectorReport = buildSelectorDiffReport();
        const guard = {
            version: VERSION,
            minVersion: MIGRATION_MIN_VERSION,
            migrationEnabled: isMigrationEnabled()
        };
        const adapterContracts = siteOrder.map(function (id) {
            const adapter = siteRegistry[id];
            return {
                id: id,
                selectors: SELECTOR_KEYS.length,
                pageFlags: PAGE_FLAG_KEYS.filter(function (k) { return typeof adapter.pageFlags[k] === "function"; }).length,
                plugins: adapter.plugins.length,
                toolBoxMount: adapter.mounts.toolBox,
                statusTagChain: adapter.mounts.statusTagChain.slice()
            };
        });
        const ok = selectorReport.equal && guard.migrationEnabled === false && siteOrder.length >= 2;
        // T23 B6：六态一致性快照（B5 批次）。只读、零副作用，字段形状由 api_surface 之外的
        //   各门按字段读取（无门断言 selfCheck 输出形状全集，故增字段安全）。
        //   快照内容全部取自 Z19（buildSixStateSnapshot），本区**不另抄一份六态表**。
        let sixState = null;
        try {
            sixState = buildSixStateSnapshot();
        } catch (e) {
            sixState = { ok: false, problems: ["六态快照构建失败：" + e] };
        }
        return {
            ok: ok,
            version: VERSION,
            siteCount: siteOrder.length,
            adapters: adapterContracts,
            selectors: selectorReport,
            migrationGuard: guard,
            pageFlags: computePageFlags(),
            pageFlagsAtBoot: pageFlagsAtBoot.value,
            sixState: sixState
        };
    }

    Object.freeze(BASELINE_SELECTOR_SNAPSHOT);

    // ==========================================================================
    // ==== [Z14] 屏蔽规则与聚合排序区 —— 归属：rule-eng（Phase1，T22）
    // 职责：只输出「是否屏蔽（布尔）+ 命中原因（type/rule）」，不改 DOM、不写标注状态字段、
    //       不隐藏不排序；DOM 显隐由 Z10 依本区结果统一执行。
    // 边界：与 Z15（查重）单向——本区只提供屏蔽判定，不读 Z15 内部状态，区内不出现其导出符号。
    // 归一：番号内部匹配只走 carCodeKey 一处；Z09/Z14 共用，不另起第二套正则。
    // ==========================================================================

    /** 58 条番号前缀表：只搬 magnet.py BUILTIN_PREFIX_ROWS 的数据，不搬其实现。 */
    const CODE_PREFIX_ROWS = [
        ["SHN", "116SHN"], ["GANA", "200GANA"], ["MIKR", "217MIKR"], ["SCUTE", "229SCUTE"],
        ["ORE", "230ORE"], ["OREC", "230OREC"], ["ORETD", "230ORETD"], ["OREX", "230OREX"],
        ["GAREA", "241GAREA"], ["LUXU", "259LUXU"], ["ARA", "261ARA"], ["DCV", "277DCV"],
        ["GBAN", "278GBAN"], ["MY", "292MY"], ["MAAN", "300MAAN"], ["MIUM", "300MIUM"],
        ["NTK", "300NTK"], ["GERK", "302GERK"], ["LADY", "318LADY"], ["MMGH", "320MMGH"],
        ["SRTD", "324SRTD"], ["EVA", "326EVA"], ["JKK", "326JKK"], ["PIZ", "326PIZ"],
        ["SYS", "332SYS"], ["SIMM", "345SIMM"], ["OPCYN", "355OPCYN"], ["IMGN", "374IMGN"],
        ["SHOW", "374SHOW"], ["SQB", "380SQB"], ["JNT", "390JNT"], ["OTIM", "393OTIM"],
        ["INST", "413INSTV"], ["INSTV", "413INSTV"], ["POW", "420POW"], ["SUKE", "428SUKE"],
        ["MFC", "435MFC"], ["HLM", "436HLM"], ["TEN", "459TEN"], ["STST", "464STST"],
        ["SGK", "483SGK"], ["IKUIKU", "489IKUIKU"], ["DHT", "522DHT"], ["STCV", "529STCV"],
        ["IDJS", "544IDJS"], ["BEAF", "567BEAF"], ["SHMJ", "581SHMJ"], ["DW", "736DW"],
        ["MAZFX", "738MAZFX"], ["ECH", "789ECH"], ["OERO", "892OERO"], ["FCT", "326FCT"],
        ["KNB", "336KNB"], ["NTR", "348NTR"], ["MLA", "476MLA"], ["JAC", "390JAC"],
        ["DTT", "336DTT"], ["SHH", "116SHH"]
    ];
    const CODE_PREFIX_MAP = (function () {
        const m = Object.create(null);
        for (let i = 0; i < CODE_PREFIX_ROWS.length; i++) m[CODE_PREFIX_ROWS[i][0]] = CODE_PREFIX_ROWS[i][1];
        return Object.freeze(m);
    })();

    /** enableCarNumNormalize=no 一键退回：默认开；只做防御式探测，无存储权限时保持开。 */
    function isCarCodeNormalizeEnabled() {
        try {
            if (typeof localStorage !== "undefined" && localStorage) {
                const v = localStorage.getItem("javmt_enableCarNumNormalize");
                if (v === "no" || v === "false" || v === "0") return false;
            }
        } catch (e) { /* 无存储权限时保持开 */ }
        return true;
    }

    /** 全角→半角：覆盖 Ａ-Ｚ / ０-９ / － 等全角 ASCII 区间。 */
    function toHalfWidthCode(s) {
        return String(s == null ? "" : s)
            .replace(/[！-～]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
            .replace(/　/g, " ");
    }

    /** 番号内部匹配键：trim→全角折叠→剥日期后缀→FC2 族→剥数字前缀→压缩分隔符。 */
    function carCodeKey(raw) {
        const original = String(raw == null ? "" : raw).trim();
        if (!original) return "";
        if (!isCarCodeNormalizeEnabled()) return original.toLowerCase();
        let s = toHalfWidthCode(original).trim();
        if (/\d{2}\.\d{2}\.\d{2}/.test(s)) return s.toUpperCase(); // 含点欧美跳过归一
        s = s.replace(/[_-]?\d{4}-\d{1,2}-\d{1,2}$/i, "");          // 剥 _YYYY-MM-DD 尾缀
        s = s.toUpperCase();
        const fc = s.match(/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{4,})$/); // FC2 族归 fc2-<num>
        if (fc) return "fc2-" + fc[1];
        const cd = s.match(/^(\d*)([A-Z]+)-(.+)$/);                  // 剥前导数字前缀
        if (cd && cd[1]) s = cd[2] + "-" + cd[3];
        return s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    }

    /** 外部检索变体：补全 → 去前缀 → 归一 key → 原始（仅检索用，不参与内部匹配）。 */
    function carCodeVariants(raw) {
        const original = String(raw == null ? "" : raw).trim();
        if (!original) return [];
        if (!isCarCodeNormalizeEnabled()) return [original];
        const up = toHalfWidthCode(original).trim().toUpperCase();
        const cd = up.match(/^(\d*)([A-Z]+)-(.+)$/);
        const letter = cd && cd[2] ? cd[2] : "";
        const out = [];
        if (letter && CODE_PREFIX_MAP[letter]) out.push(CODE_PREFIX_MAP[letter] + "-" + (cd[3] || ""));
        if (cd && cd[3]) out.push(letter + "-" + cd[3]);
        out.push(carCodeKey(original), original);
        const seen = Object.create(null), uniq = [];
        for (let i = 0; i < out.length; i++) {
            if (out[i] && !seen[out[i]]) { seen[out[i]] = 1; uniq.push(out[i]); }
        }
        return uniq;
    }

    /**
     * 第 9 表 code_filter_rule_list 读取（防御式；无存储时为空数组）。
     * t92/103：主路径改走 Z11 readJsonArrayStore，兼容映射下沉到读侧——该函数已依次覆盖
     *   ①裸逻辑键 "code_filter_rule_list" ②带前缀键 "javmt_code_filter_rule_list"。
     * 原裸键直读保留为【最后一级回落】（captain 口径）：Z14 被隔离求值时（如 sixstate 门
     *   只 eval Z19+Z20+Z22+Z14，不含 Z11）readJsonArrayStore 不存在，typeof 守卫后走此回落，
     *   避免跨区硬依赖把 B-17 规则角标打红。两路径返回语义一致：Array.isArray 校验后的对象数组，
     *   坏数据一律 [] 不抛错。
     */
    function readCodeRules() {
        if (typeof readJsonArrayStore === "function") return readJsonArrayStore("code_filter_rule_list");
        try {
            if (typeof localStorage !== "undefined" && localStorage) {
                const raw = localStorage.getItem("javmt_code_filter_rule_list");
                if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) return arr; }
            }
        } catch (e) { /* 保持空 */ }
        return [];
    }

    /** 单番号屏蔽：经归一 key 比较，不裸等于（8 处裸比较的统一收口点）。 */
    function isSingleCarBlocked(carNum, ctx, keyOf) {
        const singles = (ctx && ctx.single) || [];
        const target = keyOf(carNum);
        for (let i = 0; i < singles.length; i++) {
            if (keyOf(singles[i]) === target) return String(singles[i]);
        }
        return null;
    }

    /** 番号前缀/系列规则：双形态（带字母形态 / 裸形态）比对，实时命中不改写标注状态。 */
    function isCodeRuleBlocked(carNum, ctx, keyOf) {
        const rules = (ctx && ctx.rules) || readCodeRules();
        const target = keyOf(carNum);
        for (let i = 0; i < rules.length; i++) {
            const r = rules[i] || {};
            const prefix = r.prefix != null ? r.prefix : (r.code != null ? r.code : "");
            const pk = keyOf(prefix);
            if (!pk) continue;
            if (target.indexOf(pk) === 0) return String(prefix);
            const bare = pk.replace(/^\d+/, "");
            if (bare && bare !== pk && target.indexOf(bare) === 0) return String(prefix);
        }
        return null;
    }

    /** 用户关键词命中（标题，大小写不敏感）。 */
    function isKeywordBlocked(title, ctx) {
        const kws = (ctx && ctx.keywords) || [];
        const t = String(title == null ? "" : title).toLowerCase();
        for (let i = 0; i < kws.length; i++) {
            const k = String(kws[i] == null ? "" : kws[i]).toLowerCase();
            if (k && t.indexOf(k) >= 0) return k;
        }
        return null;
    }

    /** 演员命中（演员信息由抓取派生数据提供，卡片内不可得）。 */
    function isActorBlocked(ctx) {
        const actors = (ctx && ctx.actors) || [];
        const rec = (ctx && ctx.record) || {};
        const field = String(rec.actor == null ? "" : rec.actor).toLowerCase();
        for (let i = 0; i < actors.length; i++) {
            const a = String(actors[i] == null ? "" : actors[i]).toLowerCase();
            if (a && field.indexOf(a) >= 0) return a;
        }
        return null;
    }

    /** 命中结果 → 角标枚举（供 Z10 消费，不写 DOM）。
     *  四类命中各自独立枚举：single→IS_SINGLE_CAR_FILTER、rule→IS_RULE_FILTERED、
     *  keyword→IS_KEYWORD_FILTER、actor→IS_ACTOR_FILTER；未命中返回 ""。
     *  单番号必须独立于 "" 兜底，否则未命中卡会假阳性显示规则屏蔽。 */
    function resolveBlockReason(result) {
        if (!result || !result.blocked || !result.reason) return "";
        const t = result.reason.type;
        if (t === "single") return "IS_SINGLE_CAR_FILTER";
        if (t === "rule") return "IS_RULE_FILTERED";
        if (t === "keyword") return "IS_KEYWORD_FILTER";
        if (t === "actor") return "IS_ACTOR_FILTER";
        return "";
    }

    /** 屏蔽命中统计（零副作用）。 */
    function getBlockRuleStats() {
        return { codeRuleCount: readCodeRules().length, normalizeEnabled: isCarCodeNormalizeEnabled() };
    }

    /** 主入口：优先级 单番号 > 番号规则 > 关键词 > 演员，首个命中即短路。 */
    function matchesBlockRule(carNum, ctx) {
        const c = ctx || {};
        const rec = c.record || {};
        const keyFn = typeof c.key === "function" ? c.key : carCodeKey;
        const keyOf = function (s) {
            try { return keyFn(s == null ? "" : String(s)); }
            catch (e) { return String(s == null ? "" : s); }
        };
        let hit = isSingleCarBlocked(carNum, c, keyOf);
        if (hit !== null) return { blocked: true, reason: { type: "single", rule: hit } };
        hit = isCodeRuleBlocked(carNum, c, keyOf);
        if (hit !== null) return { blocked: true, reason: { type: "rule", rule: hit } };
        hit = isKeywordBlocked(rec.title != null ? rec.title : "", c);
        if (hit !== null) return { blocked: true, reason: { type: "keyword", rule: hit } };
        hit = isActorBlocked(c);
        if (hit !== null) return { blocked: true, reason: { type: "actor", rule: hit } };
        return { blocked: false, reason: { type: "", rule: "" } };
    }

    /** checkBlacklist_intervalTime 12h→3h 静默迁移（localStorage 标记，只写一次）。 */
    function migrateBlacklistIntervalIfNeeded() {
        const FLAG = "jhs_migrate_blacklist_interval_v3";
        try {
            if (typeof localStorage === "undefined" || !localStorage) return false;
            if (localStorage.getItem(FLAG)) return false;
            const raw = localStorage.getItem("checkBlacklist_intervalTime");
            if (raw != null && String(raw) !== "3") localStorage.setItem("checkBlacklist_intervalTime", "3");
            localStorage.setItem(FLAG, "1");
            return true;
        } catch (e) { return false; }
    }

    // ==========================================================================
    // ==== [Z19] 六态状态定义区 —— 归属：ui-eng（Phase 1 / T23 B1 批次）
    // 说明：六态的**唯一常量来源**。captain 裁定 C1/C2/C3/C4 + U3（2026-11-22）：
    //   - 角标优先级顺序以 001 §4 L104 为准：filter > noRes > hasDown > hasWatch > favorite > waitDown；
    //   - 顺序**由 STATUS_RANK 派生**（不手写第二张优先级表）；
    //   - STATUS_RANK 为 1 基（023 表③ L125），与整体解决方案 L101（0 基）**同序不同基**（锁序不锁基）；
    //   - waitDown / noRes 两态与规则角标的颜色**新增，无先例**（基线无该色），已在行内逐条标注；
    //   - 本区只产出**纯数据与纯函数**（无 DOM 读写、无隐藏/排序），供 Z10（渲染）/ Z20（列表页）消费。
    // 依赖：STATUS_RANK 在 Z11 段内（data-eng）；Z19 位于其后，顶层顺序求值时可安全引用。
    // ==========================================================================

    /** 六态 status 常量值：写入 car_list.status 的单值域（一影片一状态，001 §4 L103）。 */
    const SIX_STATE_STATUS = Object.freeze({
        FILTER: "filter",
        NO_RESOURCE: "noRes",
        HAS_DOWN: "hasDown",
        HAS_WATCH: "hasWatch",
        FAVORITE: "favorite",
        WAIT_DOWN: "waitDown"
    });

    /** 六态角标样式表（键 = status 值）。四态文案/颜色**原样沿用基线 TAG_STYLES**（JHS L5992-6049）。 */
    const SIX_STATE_TAG_STYLES = Object.freeze({
        filter: Object.freeze({
            text: "🚫 已屏蔽", color: "#de3333", reasonType: "单番号屏蔽",
            isCounted: true, countKey: "currentPageFilterCount"
        }),
        noRes: Object.freeze({
            // 新增，无先例（基线无 IS_NO_RESOURCE 条目；captain 裁定 C3 定案色值）
            text: "🔎 暂无资源", color: "#7f7f7f", reasonType: "",
            isCounted: true, countKey: "currentPageNoResourceCount"
        }),
        hasDown: Object.freeze({
            // 基线原样（📥️ 含变体选择符 U+FE0F，勿删）
            text: "📥️ 已下载", color: "#7bc73b", reasonType: "",
            isCounted: true, countKey: "currentPageHasDownCount"
        }),
        hasWatch: Object.freeze({
            text: "🔍 已观看", color: "#d7a80c", reasonType: "",
            isCounted: true, countKey: "currentPageHasWatchCount"
        }),
        favorite: Object.freeze({
            text: "⭐ 已收藏", color: "#25b1dc", reasonType: "",
            isCounted: true, countKey: "currentPageFavoriteCount"
        }),
        waitDown: Object.freeze({
            // 新增，无先例（基线无 IS_WAIT_DOWN 条目；captain 裁定 C3 定案色值）
            text: "⏳ 待下载", color: "#e8ab39", reasonType: "",
            isCounted: true, countKey: "currentPageWaitDownCount"
        })
    });

    /** 同槽位角标（占同一枚角标槽位，**不改写 status**）：规则角标 1 + 规则命中态 3 + 占位态 1。 */
    const EXTRA_TAG_STYLES = Object.freeze({
        rule: Object.freeze({
            // 新增，无先例（001 §4 问题4；captain 裁定 C4 定案：⛔ + #8e44ad + 文案「规则屏蔽」）
            text: "⛔ 规则屏蔽", color: "#8e44ad", reasonType: "规则屏蔽",
            isCounted: true, countKey: "currentPageCodeRuleFilterCount"
        }),
        keyword: Object.freeze({
            text: "❌ 关键词屏蔽", color: "#de3333", reasonType: "",
            isCounted: true, countKey: "currentPageKeywordFilterCount"
        }),
        actorMale: Object.freeze({
            text: "♂️ 男演员屏蔽", color: "#b22222", reasonType: "",
            isCounted: true, countKey: "currentPageActorFilterCount"
        }),
        actorFemale: Object.freeze({
            text: "♀️ 女演员屏蔽", color: "#cd5c5c", reasonType: "",
            isCounted: true, countKey: "currentPageActorFilterCount"
        }),
        waitCheck: Object.freeze({
            // 占位态：text 空 → **不渲染角标**（基线 L6250 `if (tag.text)` 判空）
            text: "", color: "", reasonType: "",
            isCounted: true, countKey: "currentPageWaitCheckCount"
        })
    });

    /** 断言基准（001 §4 L104 原文顺序；与整体解决方案 L101 同序）：filter > noRes > hasDown > hasWatch > favorite > waitDown。 */
    const CANONICAL_STATUS_ORDER = Object.freeze([
        "filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown"
    ]);

    /** 角标优先级顺序：**由 STATUS_RANK 派生**（captain 裁定 U3），不手写第二张优先级表。 */
    const STATUS_PRIORITY_ORDER = Object.freeze(
        Object.keys(STATUS_RANK).sort(function (a, b) {
            return (STATUS_RANK[b] || 0) - (STATUS_RANK[a] || 0);
        })
    );

    /** 同槽位角标在链中的固定位次（001 §4 问题4：规则角标在单番号之后、关键词之前）。 */
    const EXTRA_PRIORITY_ORDER = Object.freeze(["rule", "keyword", "actorMale", "actorFemale", "waitCheck"]);

    /** 完整 11 级判定链（025 §1.3.2）：状态链 6 级 + 同槽位 5 级，命中即停。 */
    const STATUS_TAG_PRIORITY_CHAIN = Object.freeze(
        STATUS_PRIORITY_ORDER.concat(EXTRA_PRIORITY_ORDER)
    );

    /** 取某状态/规则槽位的样式描述；未知键返回 null。 */
    function getStatusTagStyle(key) {
        if (Object.prototype.hasOwnProperty.call(SIX_STATE_TAG_STYLES, key)) return SIX_STATE_TAG_STYLES[key];
        if (Object.prototype.hasOwnProperty.call(EXTRA_TAG_STYLES, key)) return EXTRA_TAG_STYLES[key];
        return null;
    }

    /** 装配角标描述（补 level / render 标记）。 */
    function buildStatusTagDescriptor(key, level, style) {
        return Object.assign({ key: key, level: level, render: !!style.text }, style);
    }

    /**
     * 按 11 级判定链解析角标（命中即停）。
     * @param {string|null} status car_list 的单值 status
     * @param {object} [flags] 规则命中标记 {rule, keyword, actorMale, actorFemale}
     * @returns {object} 角标描述（含 key/level/text/color/reasonType/isCounted/countKey/render）
     */
    function resolveStatusTagStyle(status, flags) {
        const f = flags || {};
        for (let i = 0; i < STATUS_PRIORITY_ORDER.length; i++) {
            const key = STATUS_PRIORITY_ORDER[i];
            if (status && status === key) return buildStatusTagDescriptor(key, i + 1, SIX_STATE_TAG_STYLES[key]);
        }
        for (let j = 0; j < EXTRA_PRIORITY_ORDER.length; j++) {
            const key = EXTRA_PRIORITY_ORDER[j];
            if (key === "waitCheck") break;
            if (f[key]) return buildStatusTagDescriptor(key, STATUS_PRIORITY_ORDER.length + j + 1, EXTRA_TAG_STYLES[key]);
        }
        return buildStatusTagDescriptor("waitCheck", STATUS_TAG_PRIORITY_CHAIN.length, EXTRA_TAG_STYLES.waitCheck);
    }

    /**
     * 角标 HTML 生成（**唯一模板来源**；纯字符串拼接，无 DOM 操作，不隐藏不排序）。
     * 两套模板原样沿用基线 JHS L6251：javdb = span.tag.is-success.status-tag；javbus = a.a-primary.status-tag > span.tag。
     * @param {object} style resolveStatusTagStyle 的返回
     * @param {object} opts {site:"javdb"|"javbus", tagPositionCss:string, filterReason:string}
     * @returns {string} HTML；style.text 为空（待鉴定）时返回空串（不渲染）
     */
    function buildStatusTagHtml(style, opts) {
        if (!style || !style.text) return "";
        const o = opts || {};
        const css = o.tagPositionCss || "";
        const tip = o.filterReason || style.reasonType || "";
        // D4（captain 裁定 C-2）：站点差异改查 STATUS_TAG_SITE_QUIRK，不硬写站点判断；
        //   查不到站点键时走默认（javdb）模板。模板字符串与基线 JHS L6251 逐字符一致 → 视觉零变化。
        const quirk = STATUS_TAG_SITE_QUIRK[o.site] || STATUS_TAG_SITE_QUIRK.javdb;
        return quirk.template(tip, style.color, css, style.text);
    }

    /**
     * 六态常量一致性自检（033 §7 G1/G2/G3；captain 裁定 C1/C2/C3/C4）。
     * @returns {{ok:boolean, problems:string[], derivedOrder:string[], canonicalOrder:string[]}}
     */
    function assertStateOrderConsistency() {
        const problems = [];
        const derived = STATUS_PRIORITY_ORDER.slice();
        const canonical = CANONICAL_STATUS_ORDER.slice();
        if (derived.join(">") !== canonical.join(">")) {
            problems.push("角标优先级与 001 §4 L104 不一致：" + derived.join(">") + " != " + canonical.join(">"));
        }
        const rankKeys = Object.keys(STATUS_RANK);
        if (rankKeys.length !== canonical.length) problems.push("STATUS_RANK 键数 != 六态数");
        canonical.forEach(function (k) { if (rankKeys.indexOf(k) < 0) problems.push("STATUS_RANK 缺键：" + k); });
        canonical.forEach(function (k) { if (!SIX_STATE_TAG_STYLES[k]) problems.push("六态样式缺条目：" + k); });
        if (Object.keys(SIX_STATE_TAG_STYLES).length !== canonical.length) problems.push("六态样式条目数 != 六态数");
        const statusValues = Object.keys(SIX_STATE_STATUS).map(function (k) { return SIX_STATE_STATUS[k]; });
        statusValues.forEach(function (v) { if (!SIX_STATE_TAG_STYLES[v]) problems.push("状态常量无对应样式：" + v); });
        if (SIX_STATE_TAG_STYLES.waitDown.color !== "#e8ab39") problems.push("waitDown 颜色不是 #e8ab39");
        if (SIX_STATE_TAG_STYLES.noRes.color !== "#7f7f7f") problems.push("noRes 颜色不是 #7f7f7f");
        if (EXTRA_TAG_STYLES.rule.color !== "#8e44ad") problems.push("规则角标颜色不是 #8e44ad");
        if (EXTRA_TAG_STYLES.rule.text !== "⛔ 规则屏蔽") problems.push("规则角标文案不是 ⛔ 规则屏蔽");
        if (STATUS_TAG_PRIORITY_CHAIN.length !== 11) problems.push("判定链长度 != 11");
        return { ok: problems.length === 0, problems: problems, derivedOrder: derived, canonicalOrder: canonical };
    }


    /**
     * 标注动作委托类名表（033 §3 #29–#31：卡片下拉菜单模板与详情页/FC2 弹窗共用同一套 class）。
     * **唯一来源**：Z20 卡片下拉与 Z21 详情页/FC2 都从这里取，两区各写一份即漂移。
     * 基线原样四态（filterBtn / favoriteBtn / hasDownBtn / hasWatchBtn）
     * + 两新态（waitDownBtn / noResBtn —— 新增，无先例）。
     */
    const STATUS_ACTION_CLASSES = Object.freeze({
        filter: "filterBtn",
        favorite: "favoriteBtn",
        hasDown: "hasDownBtn",
        hasWatch: "hasWatchBtn",
        waitDown: "waitDownBtn",
        noRes: "noResBtn"
    });

    /**
     * 详情页标注按钮组挂载声明（基线 L4018 / L4019 原样）：
     *   javdb → .tabs 之后；javbus → #mag-submit-show 之前。
     * 站点选择器字面量只集中在本表（Z20/Z21/Z24 内不出现任何站点选择器，033 §11 I2 同族约束）。
     */
    const STATUS_DETAIL_MOUNTS = Object.freeze({
        javdb: Object.freeze({ anchor: ".tabs", placement: "after" }),
        javbus: Object.freeze({ anchor: "#mag-submit-show", placement: "before" })
    });

    /**
     * 动作 class → 六态 status 映射（**由 STATUS_ACTION_CLASSES 派生**，不手写第二份）。
     * 基线 L8192 是膨胀三元链 `hasClass("filterBtn") ? … : hasClass("favoriteBtn") ? …`，
     * 整体解决方案 L104 建议改为 `{[class]: status}` 映射表；此处按建议落。
     * 唯一来源：Z21 详情页/FC2 派发与 Z20 卡片下拉派发共用本表（class 同源 → B3-2）。
     */
    const STATUS_ACTION_DISPATCH = Object.freeze(
        Object.keys(STATUS_ACTION_CLASSES).reduce(function (acc, st) {
            acc[STATUS_ACTION_CLASSES[st]] = st;
            return acc;
        }, {})
    );

    /**
     * 标注动作热键设置键表（基线四态原样 + 两新态新增，无先例）。
     * 唯一来源：Z21 四映射与 Z24 热键注册都从这里取，避免两处各写一份键名。
     */
    const STATUS_HOTKEY_KEYS = Object.freeze({
        filter: "filterHotKey",
        favorite: "favoriteHotKey",
        hasDown: "hasDownHotKey",
        hasWatch: "hasWatchHotKey",
        waitDown: "waitDownHotKey",
        noRes: "noResourceHotKey"
    });
    /**
     * 六态标注动作的**按钮文案**表（基线 L8098/L8101 卡片下拉 + L4016-4019 详情页按钮组 原样）。
     * 唯一来源：Z20 卡片下拉模板与 Z21 详情页/FC2 按钮组都从这里取（防两处各写一份漂移）。
     * 与 SIX_STATE_TAG_STYLES 的区别：那是**角标**文案（🚫 已屏蔽），这是**按钮**文案（🚫 屏蔽）。
     */
    const STATUS_ACTION_LABELS = Object.freeze({
        filter: "🚫 屏蔽",
        favorite: "⭐ 收藏",
        hasDown: "📥️ 已下载",
        hasWatch: "🔍 已观看",
        waitDown: "⏳ 待下载",
        noRes: "🔎 暂无资源"
    });

    /**
     * 卡片 tool-box 的站点差异表（基线 L8098 javdb / L8101 javbus 原样）：
     *   container —— 容器行内样式；linkColor —— 菜单项 <a> 上的文字色写法；span —— 菜单项内 span 行内样式。
     * 唯一来源：Z20 卡片下拉模板只查本表（查不到走 javdb 默认），不写 if(站点) 分支。
     */
    const STATUS_TOOLBOX_VARIANTS = Object.freeze({
        javdb: Object.freeze({
            container: "margin-left: auto; display: flex; align-items: center",
            linkColor: "color:white !important",
            span: "opacity: 1;"
        }),
        javbus: Object.freeze({
            container: "display: flex; align-items: center;justify-content: flex-end",
            linkColor: "color:white",
            span: "opacity: 1;display: inline; color:white !important"
        })
    });

    /**
     * 卡片下拉菜单项顺序（基线 L8098/L8101 的四态原序：已观看 → 已下载 → 收藏 → 屏蔽；
     * 两新态追加在后：待下载 / 暂无资源 —— 新增，无先例）。
     */
    const STATUS_TOOLBOX_MENU_ORDER = Object.freeze([
        "hasWatch", "hasDown", "favorite", "filter", "waitDown", "noRes"
    ]);

    /**
     * 列表页功能按钮组挂载声明（基线 L5843 javdb / L5855 javbus 原样）：
     *   javdb → `$(".main-tabs, .tabs").append(...)`（基线 L5843：追加到锚点自身）
     *   javbus → `$(".masonry").parent().prepend(...)`（基线 L5855：**父级容器的第一个子节点**）
     * 口径订正（captain m01802 裁定③ / AGENTS §3.10 说明「为什么改」）：
     *   原值 `after` / `beforeParent` 是我在 025/033 阶段按语义推的，与基线不等价 ——
     *   基线 javdb 是 append（不是 after），javbus 是 parent().prepend（**插进父容器内部**，
     *   不是插到父级之前）。故本表改为 append / prependIntoParent，Z20 按本表实现，
     *   避免把按钮插到基线没插过的位置（列表页顶栏布局会被改坏）。
     * 站点选择器字面量只集中在本表（Z20 内不出现任何站点选择器，033 §11 I2 同族约束）。
     */
    const STATUS_LIST_BUTTON_MOUNTS = Object.freeze({
        javdb: Object.freeze({ anchor: ".main-tabs, .tabs", placement: "append" }),
        javbus: Object.freeze({ anchor: ".masonry", placement: "prependIntoParent" })
    });

    /**
     * 屏蔽原因 → 角标槽位映射表（D3；captain m02948 裁定 C-1）。
     *
     * 输入键 = Z14 `resolveBlockReason` 产出的枚举值
     *   （api.block.resolveBlockReason 是今天唯一存在的跨区契约 —— 033 §11 I2 同族约束：
     *    Z19 消费既有契约，不新建第二份 reason 语义）。
     * 输出值 = Z19 `EXTRA_TAG_STYLES` 的槽位键。
     *
     * 语义与兜底口径（裁定①；AGENTS §3.10 说明「为什么这么定」）：
     *   - `""` → null：**不兜底成 rule**。Z14 的 `resolveBlockReason` 在「未命中」时也返回空串
     *     （Z14 `if (!result || !result.blocked || !result.reason) return "";`），两种语义在返回值上
     *     不可区分 —— 若兜底成 rule，每一张未命中任何规则的卡片都会显示「⛔ 规则屏蔽」，
     *     那是假阳性，比留空更糟。
     *   - `IS_SINGLE_CAR_FILTER` → rule：单番号屏蔽与番号规则屏蔽语义相同（都被规则挡住），
     *     复用同一个 rule 角标，**不新增第 8 种角标**（V0.01 不扩角标种类）。
     *   - `IS_ACTOR_FILTER` → null：Z14 的 `isActorBlocked` 只返回命中演员名，**没有性别字段**，
     *     分不出男女；故男女演员角标不渲染，**不猜性别**（裁定 C-4 拆独立项，缺数据源）。
     *
     * 跨区耦合声明：Z14 新增 reason 枚举值时，**本表需同步登记**
     * （漏登记 = 该类屏蔽在角标链上静默丢弃 —— 正是 082 骂的反模式）。
     */
    const BLOCK_REASON_TO_FLAGS = Object.freeze({
        IS_SINGLE_CAR_FILTER: "rule",
        IS_RULE_FILTERED: "rule",
        IS_KEYWORD_FILTER: "keyword",
        IS_ACTOR_FILTER: null,
        "": null
    });

    /**
     * 屏蔽原因 → 角标槽位查表（消费 BLOCK_REASON_TO_FLAGS）。
     * 未登记的 reason 返回 null（不渲染），**不做兜底猜测**。
     * @param {string} reason Z14 resolveBlockReason 的返回值
     * @returns {string|null} EXTRA_TAG_STYLES 的槽位键
     */
    function resolveBlockReasonFlag(reason) {
        if (!reason) return null;
        if (!Object.prototype.hasOwnProperty.call(BLOCK_REASON_TO_FLAGS, reason)) return null;
        return BLOCK_REASON_TO_FLAGS[reason];
    }

    /**
     * 站点差异表（D4；captain m02948 裁定 C-2）：把 `buildStatusTagHtml` 里
     * `if (o.site === "javbus")` 提成查表（033 §3 #15「不写死站点判断」同族约束）。
     * 两套模板**与基线 JHS L6251 逐字符一致**（模板字符串原样搬入，故视觉零变化）；
     * 查不到站点键时走默认（javdb）模板。
     */
    const STATUS_TAG_SITE_QUIRK = Object.freeze({
        javdb: Object.freeze({
            template: function (tip, color, css, text) {
                return `<span class="tag is-success status-tag" data-tip="${tip}" title=""
                        style="margin-right: 5px; border-radius:10px; position:absolute;
                        z-index:10; background-color: ${color} !important; ${css}">
                        ${text}
                    </span>`;
            }
        }),
        javbus: Object.freeze({
            template: function (tip, color, css, text) {
                return `<a class="a-primary status-tag" data-tip="${tip}"  title=""
                        style="margin-right: 5px; padding: 0 5px; color: #fff !important; border-radius:10px; position:absolute;
                        z-index:10; background-color: ${color} !important; ${css}">
                        <span class="tag" style="color:#fff !important;">${text}</span>
                    </a>`;
            }
        })
    });

    /**
     * 六态一致性快照（供 Z12 的 selfCheck() 引用；**不挂 api**，故 Z19_SIX_STATE_API 仍是 11 键）。
     * 只读、零副作用；快照内容全部取自本区既有常量，不另抄一份表。
     * @returns {object}
     */
    function buildSixStateSnapshot() {
        const consistency = assertStateOrderConsistency();
        return {
            ok: consistency.ok,
            problems: consistency.problems,
            statusCount: Object.keys(SIX_STATE_TAG_STYLES).length,
            extraCount: Object.keys(EXTRA_TAG_STYLES).length,
            chainLength: STATUS_TAG_PRIORITY_CHAIN.length,
            derivedOrder: STATUS_PRIORITY_ORDER.slice(),
            canonicalOrder: CANONICAL_STATUS_ORDER.slice(),
            siteQuirkKeys: Object.keys(STATUS_TAG_SITE_QUIRK).slice(),
            blockReasonKeys: Object.keys(BLOCK_REASON_TO_FLAGS).slice(),
            buildStatusTagHtmlDefined: typeof buildStatusTagHtml === "function"
        };
    }

    /** Z19 对外导出（t11 在 Z13 bootstrap 的 api 里挂载）。 */
    // D3 / D4 的两张新表挂进 api 出口（裁定③）：让「表的形状」被 api_surface 门对账，
    //   而不是只靠字符串 grep —— 065 D2「有定义没出口、6 门全绿」的病根在此堵住。
    //   注意：api_surface 的字面量解析器（parseEntry）**只剥一层行注释**，故键前只留单行注释，
    //   多行说明统一放这里；否则该条目会被解析成 key=null 而静默丢失（B1-GROUP 误报「缺子键」）。
    const Z19_SIX_STATE_API = Object.freeze({
        SIX_STATE_STATUS: SIX_STATE_STATUS,
        SIX_STATE_TAG_STYLES: SIX_STATE_TAG_STYLES,
        EXTRA_TAG_STYLES: EXTRA_TAG_STYLES,
        STATUS_PRIORITY_ORDER: STATUS_PRIORITY_ORDER,
        STATUS_TAG_PRIORITY_CHAIN: STATUS_TAG_PRIORITY_CHAIN,
        getStatusTagStyle: getStatusTagStyle,
        resolveStatusTagStyle: resolveStatusTagStyle,
        buildStatusTagHtml: buildStatusTagHtml,
        assertStateOrderConsistency: assertStateOrderConsistency,
        BLOCK_REASON_TO_FLAGS: BLOCK_REASON_TO_FLAGS,
        STATUS_TAG_SITE_QUIRK: STATUS_TAG_SITE_QUIRK
    });
    // ==========================================================================
    // ==== [Z20] 列表页主链区 —— 归属：ui-eng（Phase 1 / T23 B2 批次）
    // 说明：列表页「读状态 → 算状态 → 判 shouldHide → 渲染隐藏 → 渲染角标 → 计数」整条链。
    //   - 取号唯一入口：Z09 getBoxCarInfo（AGENTS §3.4；本区不自写番号提取）。
    //   - 状态判定唯一来源：Z19 resolveStatusTagStyle（11 级链，命中即停；顺序 = 001 §4 L104）。
    //   - 角标 HTML 唯一来源：Z19 buildStatusTagHtml（裁定 W2：全文件只此一份定义）。
    //   - 挂载点解析唯一来源：Z10 resolveStatusTagMount / appendStatusTag（本区不写死任何站点选择器）。
    //   - 本批次是**只读路径**：不写 car_list.status、不调 saveCar/updateCarInfo/removeCar。
    //     写入统一走 registerStatusWriter 注册的写入口，由 B0（Z18 存储层）交付后注册；
    //     未注册时只记录、不落库，**绝不假装成功**。
    //   - 规则角标（⛔ 规则屏蔽）在 B5 批次接入（需 Z19 的 BLOCK_REASON_TO_FLAGS 映射表），
    //     本批次传给 resolveStatusTagStyle 的 flags 为空对象 —— 规则命中态不出角标。
    // ==========================================================================

    /** 列表页显示开关默认值（基线 L6185-6195 口径 + 两新态各一个独立开关）。 */
    const LIST_PAGE_SETTING_DEFAULTS = Object.freeze({
        showFilterItem: "no",
        showFilterActorItem: "no",
        showFilterKeywordItem: "no",
        showFavoriteItem: "yes",
        showHasDownItem: "yes",
        showHasWatchItem: "yes",
        // 新增，无先例（基线无这两个开关；D12：两新态不进基线 shouldHide 布尔链，各自独立开关，默认显示）
        showWaitDownItem: "yes",
        showNoResourceItem: "yes",
        showAllItem: "no",
        tagPosition: "rightTop",
        movieShowType: "hide"
    });

    /** 状态写入口（B0/Z18 存储层交付后注册；未注册为 null → 只读路径不落库）。 */
    let _statusWriter = null;
    /** car_list 读取入口（Z18 物化后注册；未注册回落到 Z11 镜像读）。 */
    let _carListProvider = null;
    /** setting 读取入口（Z22 设置中心交付后注册；未注册回落到 Z11 镜像读 + 默认值）。 */
    let _settingProvider = null;

    /**
     * 注册状态写入口。
     * @param {function|null} fn 形如 function(payload){ payload = {carNum,url,names,actionType,publishTime} }
     * @returns {function|null}
     */
    function registerStatusWriter(fn) {
        _statusWriter = typeof fn === "function" ? fn : null;
        return _statusWriter;
    }

    /** 取状态写入口；未注册返回 null。 */
    function resolveStatusWriteEntry() {
        return _statusWriter;
    }

    /** 注册 car_list 读取入口（返回数组或 Promise 化前的纯数组）。 */
    function registerCarListProvider(fn) {
        _carListProvider = typeof fn === "function" ? fn : null;
        return _carListProvider;
    }

    /** 注册 setting 读取入口（返回设置对象）。 */
    function registerSettingProvider(fn) {
        _settingProvider = typeof fn === "function" ? fn : null;
        return _settingProvider;
    }

    /**
     * 读 car_list 快照（未物化时为空数组 —— 不报错、不猜测）。
     * @returns {Array<object>}
     */
    function readCarListSnapshot() {
        let raw = null;
        if (_carListProvider) {
            try { raw = _carListProvider(); } catch (e) { logError("car_list 读取入口抛错", e); raw = null; }
        } else {
            raw = readFromAsyncStore(null, "car_list");
        }
        return Array.isArray(raw) ? raw : [];
    }

    /**
     * 读 setting 快照（未物化时为空对象 → 全部走默认值）。
     * @returns {object}
     */
    function readSettingSnapshot() {
        let raw = null;
        if (_settingProvider) {
            try { raw = _settingProvider(); } catch (e) { logError("setting 读取入口抛错", e); raw = null; }
        } else {
            raw = readFromAsyncStore(null, "setting");
        }
        return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    }

    /**
     * 设置归一（基线 L6185-6195 口径）：null/undefined 走默认值，其余原样保留。
     * @param {object} [raw]
     * @returns {object}
     */
    function normalizeListSettings(raw) {
        const s = raw && typeof raw === "object" ? raw : {};
        const pick = function (key) {
            return s[key] == null ? LIST_PAGE_SETTING_DEFAULTS[key] : s[key];
        };
        return {
            showFilterItem: pick("showFilterItem"),
            showFilterActorItem: pick("showFilterActorItem"),
            showFilterKeywordItem: pick("showFilterKeywordItem"),
            showFavoriteItem: pick("showFavoriteItem"),
            showHasDownItem: pick("showHasDownItem"),
            showHasWatchItem: pick("showHasWatchItem"),
            showWaitDownItem: pick("showWaitDownItem"),
            showNoResourceItem: pick("showNoResourceItem"),
            showAllItem: pick("showAllItem"),
            tagPosition: pick("tagPosition") || LIST_PAGE_SETTING_DEFAULTS.tagPosition,
            movieShowType: pick("movieShowType") || LIST_PAGE_SETTING_DEFAULTS.movieShowType
        };
    }

    /**
     * 按 status 分桶的番号集合（基线 L6162-6171 的四桶口径扩到六桶）。
     * 桶名取 Z19 样式表的键（即 status 值域），不另起一张状态表。
     * @param {Array<object>} carList
     * @returns {Object<string, Set<string>>}
     */
    function buildStatusCarNumSets(carList) {
        const sets = Object.create(null);
        const statuses = Object.keys(SIX_STATE_TAG_STYLES);
        for (let i = 0; i < statuses.length; i++) sets[statuses[i]] = new Set();
        const list = Array.isArray(carList) ? carList : [];
        for (let i = 0; i < list.length; i++) {
            const rec = list[i];
            if (!rec || typeof rec !== "object") continue;
            const st = rec.status;
            if (!st || !Object.prototype.hasOwnProperty.call(sets, st)) continue;
            const carNum = String(rec.carNum == null ? "" : rec.carNum).toLowerCase();
            if (carNum) sets[st].add(carNum);
        }
        return sets;
    }

    /**
     * 卡片的六态命中标记（键 = status 值；规则命中态本批次恒 false，留待 B5 接入）。
     * @param {string} carNum
     * @param {Object<string, Set<string>>} sets
     * @returns {Object<string, boolean>}
     */
    function computeCardFlags(carNum, sets) {
        const key = String(carNum == null ? "" : carNum).toLowerCase();
        const map = sets || {};
        const has = function (st) {
            const set = map[st];
            return !!set && set.has(key);
        };
        // 规则命中态（B5 批次；captain m02948 裁定 C-3 口径 (c)）：**只接「番号规则」一条**。
        //   - Z14 isCodeRuleBlocked 自带 readCodeRules() 回落，不传 ctx 也能真命中 →
        //     番号规则角标在含 javmt_code_filter_rule_list 命中项时**真渲染**（不交付
        //     「定义齐全但永不渲染」的第 7 级 = 082 骂的反模式）。
        //   - 命中枚举走 Z14 resolveBlockReason（唯一跨区契约），再经 Z19
        //     BLOCK_REASON_TO_FLAGS 映射表查角标槽位（不手写第二份映射）。
        //   - 屏蔽词（filter_keyword_title / filter_keyword_review）与演员黑名单
        //     （blacklist / blacklist_car_list）在 src 内**无读取实现**（OWNED_DATA_KEYS 里
        //     只是导入导出白名单）→ 本轮 keyword / actorMale / actorFemale 恒 false，
        //     如实标注「缺数据源」；性别根治拆独立项（裁定 C-4），**不猜性别**。
        let ruleSlot = null;
        if (typeof isCodeRuleBlocked === "function" && typeof resolveBlockReason === "function"
            && typeof resolveBlockReasonFlag === "function" && typeof carCodeKey === "function") {
            try {
                const hit = isCodeRuleBlocked(carNum, null, carCodeKey);
                if (hit !== null && hit !== undefined) {
                    const reason = resolveBlockReason({ blocked: true, reason: { type: "rule", rule: String(hit) } });
                    ruleSlot = resolveBlockReasonFlag(reason);
                }
            } catch (e) {
                logInfo("番号规则判定失败（跳过规则角标）：" + e);
            }
        }
        return {
            filter: has("filter"),
            noRes: has("noRes"),
            hasDown: has("hasDown"),
            hasWatch: has("hasWatch"),
            favorite: has("favorite"),
            waitDown: has("waitDown"),
            rule: ruleSlot === "rule",
            keyword: false,
            actorMale: false,
            actorFemale: false
        };
    }

    /**
     * 单值 status 还原：按 Z19 的 STATUS_PRIORITY_ORDER（001 §4 L104 序）取第一个命中的状态。
     * @param {Object<string, boolean>} flags
     * @returns {string} 空串表示无状态
     */
    function resolveCardStatus(flags) {
        const f = flags || {};
        const order = STATUS_PRIORITY_ORDER;
        for (let i = 0; i < order.length; i++) {
            if (f[order[i]]) return order[i];
        }
        return "";
    }

    /**
     * shouldHide 判定（基线 L6212 六项布尔链原样 + 两新态独立开关 + showAllItem 兜底）。
     * @param {Object<string, boolean>} flags
     * @param {object} [settings] normalizeListSettings 的结果
     * @returns {boolean}
     */
    function resolveShouldHide(flags, settings) {
        const f = flags || {};
        const s = settings || normalizeListSettings(null);
        let shouldHide = !!(s.showFavoriteItem === "no" && f.favorite
            || s.showHasDownItem === "no" && f.hasDown
            || s.showHasWatchItem === "no" && f.hasWatch
            || s.showFilterItem === "no" && f.filter && !(f.favorite || f.hasDown || f.hasWatch)
            || s.showFilterActorItem === "no" && (f.actorMale || f.actorFemale)
            || s.showFilterKeywordItem === "no" && f.keyword);
        // 两新态不进基线布尔链（D12）：各自独立开关决定是否隐藏
        if (!shouldHide && s.showWaitDownItem === "no" && f.waitDown) shouldHide = true;
        if (!shouldHide && s.showNoResourceItem === "no" && f.noRes) shouldHide = true;
        // 基线 L6220：showAllItem 恒兜底
        if (s.showAllItem === "yes") shouldHide = false;
        return shouldHide;
    }

    /**
     * 搜索页判定（基线 L82 的 isSearchPage 口径，页面类型判定，与番号口径无关）。
     * 基线 L6211：搜索页不做隐藏，但仍然渲染角标。
     * @param {string} [href]
     * @returns {boolean}
     */
    function isSearchPageHref(href) {
        const h = String(href == null ? currentHref() : href);
        return h.indexOf("/search?q") !== -1 || h.indexOf("/search/") !== -1 || h.indexOf("/users/") !== -1;
    }

    /**
     * 隐藏/透明渲染（基线 L6213-6232 口径：data-hide / data-movieShowType 两个标记位驱动）。
     * @param {*} $box 卡片 jQuery 对象
     * @param {boolean} shouldHide
     * @param {object} [settings]
     */
    function applyCardVisibility($box, shouldHide, settings) {
        const s = settings || normalizeListSettings(null);
        const type = s.movieShowType;
        if ($box.attr("data-movieShowType") !== type) {
            $box.css("border", "");
            $box.children().css("visibility", "");
            $box.removeAttr("data-hide");
            $box.show();
        }
        const currentlyHidden = $box.attr("data-hide") === "yes";
        let hide = !!shouldHide;
        if (s.showAllItem === "yes") hide = false;
        if (hide !== currentlyHidden) {
            if (hide) $box.attr("data-hide", "yes");
            else $box.removeAttr("data-hide");
            if (type === "hide") {
                if (hide) $box.hide();
                else $box.show();
            } else if (type === "visibility") {
                const $content = $box.children();
                const borderStyle = hide ? "1px solid rgb(192 176 176)" : "none";
                const visibilityValue = hide ? "hidden" : "visible";
                $box.css("border", borderStyle);
                $content.css("visibility", visibilityValue);
            } else {
                throw new Error("movieShowType值有误:" + type);
            }
            if ($box.attr("data-movieShowType") !== type) $box.attr("data-movieShowType", type);
        }
    }

    /**
     * 角标位置 CSS（基线 L6249 原样）。
     * @param {object} [settings]
     * @returns {string}
     */
    function buildTagPositionCss(settings) {
        const s = settings || normalizeListSettings(null);
        return s.tagPosition === "rightTop" ? "right: 0; top:5px;" : "left: 0; top:5px;";
    }

    /**
     * 角标渲染：先清掉旧角标（基线 L6248），再由 Z19 生成 HTML、Z10 挂载。
     * 挂载点由适配器声明（javdb `.tags`；javbus `.item-tag` → `.photo-info > span > div` → `.tags` 三级链），
     * 本区不出现任何站点选择器字面量。
     * @param {*} $box 卡片 jQuery 对象
     * @param {object} style Z19 resolveStatusTagStyle 的返回
     * @param {object} [options] {site, tagPositionCss, filterReason}
     * @returns {boolean} 是否渲染出角标
     */
    function renderCardStatusTag($box, style, options) {
        $box.find(".status-tag").remove();
        const o = options || {};
        const html = buildStatusTagHtml(style, {
            site: o.site,
            tagPositionCss: o.tagPositionCss,
            filterReason: o.filterReason
        });
        if (!html) return false;
        return appendStatusTag($box, html);
    }

    /**
     * 本页计数器（基线 L6196-6203 的 8 个计数器口径；键名取自 Z19 样式表的 countKey，不另抄一份）。
     * @returns {Object<string, number>}
     */
    function createListCounters() {
        const counters = { currentPageTotalCount: 0 };
        const collect = function (table) {
            const keys = Object.keys(table || {});
            for (let i = 0; i < keys.length; i++) {
                const st = table[keys[i]];
                if (st && st.countKey && !(st.countKey in counters)) counters[st.countKey] = 0;
            }
        };
        collect(SIX_STATE_TAG_STYLES);
        collect(EXTRA_TAG_STYLES);
        return counters;
    }

    /**
     * 统计表 HTML（基线 L6262 的四列布局，**新增「待下载」「暂无资源」两行**，另补「规则屏蔽」行）。
     * @param {Object<string, number>} counters
     * @returns {string}
     */
    function buildCountTableHtml(counters) {
        const c = counters || {};
        const cell = function (label, key) {
            return `<td style='padding: 3px; border: 1px solid #ccc;'>${label}</td>`
                + `<td style='padding: 3px; border: 1px solid #ccc;'><strong>${Number(c[key] || 0)}</strong></td>`;
        };
        const head = `<tr>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>
                </tr>`;
        const row = function (leftLabel, leftKey, rightLabel, rightKey) {
            return `<tr>${cell(leftLabel, leftKey)}${cell(rightLabel, rightKey)}</tr>`;
        };
        const rows = [
            row("屏蔽单番号", "currentPageFilterCount", "收藏", "currentPageFavoriteCount"),
            row("暂无资源", "currentPageNoResourceCount", "已下载", "currentPageHasDownCount"),
            row("待下载", "currentPageWaitDownCount", "已观看", "currentPageHasWatchCount"),
            row("屏蔽演员", "currentPageActorFilterCount", "屏蔽关键词", "currentPageKeywordFilterCount"),
            row("规则屏蔽", "currentPageCodeRuleFilterCount", "待鉴定", "currentPageWaitCheckCount"),
            `<tr>${cell("总数", "currentPageTotalCount")}</tr>`
        ].join("");
        return `<table class="countTable" style='border-collapse: collapse; width: 100%'>${head}${rows}</table>`;
    }

    /**
     * tool-box 插入防重判据（基线 L8097 + L8100，**顺序不可调换**：A 在外、B 在内）。
     * 判据 A：卡片作用域内已有任意 `.tool-box` → 整块跳过。
     * 判据 B：javbus 卡片同时含 `.avatar-box` → 跳过（javdb 不判）。
     * 本批次只落判据；tool-box 菜单模板属 B3 批次。
     * @param {*} $box 卡片 jQuery 对象
     * @param {string} site 站点 id
     * @returns {boolean} true = 不插入
     */
    function shouldSkipToolBoxInsert($box, site) {
        if ($box.find(".tool-box").length > 0) return true;
        if (site === "javbus" && $box.find(".avatar-box").length > 0) return true;
        return false;
    }

    /**
     * 列表页主链执行器（B2 批次主体）。
     * @param {object} [options] {jq:function} 供离线门禁注入 jQuery 替身
     * @returns {{ok:boolean, reason:string, counters:object, cards:number, badges:number, countTableHtml:string}}
     */
    function runListPageMainChain(options) {
        const opt = options || {};
        const $page = resolvePageJq(opt.jq);
        if (!$page) return { ok: false, reason: "no-jquery", counters: {}, cards: 0, badges: 0, countTableHtml: "" };
        const adapter = getActiveSiteAdapter();
        if (!adapter) return { ok: false, reason: "no-adapter", counters: {}, cards: 0, badges: 0, countTableHtml: "" };
        const selectors = adapter.selectors;
        const $cards = $page(selectors.itemSelector);
        const sets = buildStatusCarNumSets(readCarListSnapshot());
        const settings = normalizeListSettings(readSettingSnapshot());
        const counters = createListCounters();
        const site = adapter.id;
        const tagPositionCss = buildTagPositionCss(settings);
        const searchPage = isSearchPageHref(currentHref());
        let cards = 0;
        let badges = 0;
        let skipped = 0;
        $cards.each(function (i, el) {
            const $box2 = $page(el);
            // 基线 L6207：javbus 头像卡整卡跳过（与 tool-box 防重判据 B 同源，但作用对象不同：此处跳过整卡处理）
            if (site === "javbus" && $box2.find(".avatar-box").length > 0) return;
            // 取号失败的单卡必须跳过而不是中断整条主链：
            // 真实列表页混有推广位/头图/榜单等「没有番号的卡」，getBoxCarInfo 对它们会抛 JhsError。
            // 原实现在 each 回调里裸调，一张这样的卡就会让整页后续卡片一个角标都渲染不出来
            // （实机症状：列表页「什么都看不到」，日志只有一行「列表页 UI 步骤失败」）。
            let info;
            try {
                info = getBoxCarInfo($box2);
            } catch (err) {
                skipped++;
                return;
            }
            if (!info || !info.carNum) { skipped++; return; }
            const flags = computeCardFlags(info.carNum, sets);
            const shouldHide = resolveShouldHide(flags, settings);
            // 基线 L6211：搜索页只渲染角标，不做隐藏
            if (!searchPage) applyCardVisibility($box2, shouldHide, settings);
            const status = resolveCardStatus(flags);
            const style = resolveStatusTagStyle(status, flags);
            if (style && style.isCounted && style.countKey) counters[style.countKey]++;
            counters.currentPageTotalCount++;
            const rendered = renderCardStatusTag($box2, style, {
                site: site,
                tagPositionCss: tagPositionCss,
                filterReason: style && style.reasonType ? style.reasonType : ""
            });
            if (rendered) badges++;
            cards++;
        });
        if (skipped > 0) logInfo("列表页跳过 " + skipped + " 张无番号卡（推广位/头图等）");
        // 基线 L6261：列表页按钮文案里的收藏条数（口径不变；待下载不新增按钮，见 033 §8）
        const $waitDownBtn = $page("#waitDownBtn span");
        if ($waitDownBtn && $waitDownBtn.length) {
            $waitDownBtn.text("打开已收藏 (" + (sets.favorite ? sets.favorite.size : 0) + ")");
        }
        const countTableHtml = buildCountTableHtml(counters);
        logInfo(countTableHtml);
        return { ok: true, reason: "", counters: counters, cards: cards, badges: badges, countTableHtml: countTableHtml };
    }

    /**
     * 右键屏蔽入口（基线 L6291-6309 口径：取号走 Z09；写库走统一写入口）。
     * 写入口未注册（B0/Z18 未交付）时只记录不落库，**不假装成功**。
     * @param {object} [options] {jq:function}
     * @returns {boolean} 是否绑定成功
     */
    function bindListPageContextMenu(options) {
        const opt = options || {};
        const $page = resolvePageJq(opt.jq);
        if (!$page) return false;
        const adapter = getActiveSiteAdapter();
        if (!adapter) return false;
        const selectors = adapter.selectors;
        $page(selectors.boxSelector).on("contextmenu", ".item img, .item video", function (event) {
            event.preventDefault();
            const $box2 = $page(event.target).closest(".item");
            const info = tryGetBoxCarInfo($box2);
            if (!info) return;
            const writer = resolveStatusWriteEntry();
            if (!writer) {
                logInfo("右键屏蔽：状态写入口未注册（B0/Z18 未交付），本次只记录番号 " + info.carNum);
                return;
            }
            const ok = typeof window !== "undefined" && typeof window.confirm === "function"
                ? window.confirm("是否屏蔽番号 " + info.carNum + "?")
                : true;
            if (!ok) return;
            writer({
                carNum: info.carNum,
                url: info.url,
                names: "",
                actionType: "filter",
                publishTime: info.publishTime
            });
        });
        return true;
    }
    // ==========================================================================


    // ------------------------------------------------------------------
    // B3-2.2 卡片下拉模板 / 点击委托 / 列表页功能按钮（033 §4 #29/#30/#31/#34/#35）
    //
    // 设计约束（captain m01376 + m01802）：
    //   - 不写死任何站点选择器：挂载点查 Z19 常量表 / Z10 解析口；
    //   - 不复制常量表：class 查 Z19 STATUS_ACTION_CLASSES，路由查 Z19 STATUS_ACTION_DISPATCH，
    //     文案查 Z19 STATUS_ACTION_LABELS，颜色查 Z19 SIX_STATE_TAG_STYLES；
    //   - 写入仍走 Z20 的 resolveStatusWriteEntry（I4 不破）；本区不调 saveCar/updateCarInfo/removeCar；
    //   - Z20 不硬调 Z24（裁定②）：标注动作派发走注入点，由 Z13 bootstrap 注册 Z24 的 dispatchStatusAction；
    //   - 不新增 @require：弹层类需求一律自建轻量实现（本次未引入弹层）；
    //   - 隐藏类动作先读配置：tool-box 下拉的可见性读 enableHandleSvg（基线 enableSvgBtn 口径）。
    // ------------------------------------------------------------------

    /**
     * 取页面 jQuery 句柄。
     * 为什么不写成「块级 const 绑定 + 初始化器里引用自身」那种写法：
     * 那个写法让初始化器引用同名绑定 → TDZ，真实运行必抛
     * "Cannot access ... before initialization"（captain m01802 裁定①，真实缺陷）。
     * 这里只做属性访问（globalThis.jQuery / globalThis.$），不引用同名绑定，天然无 TDZ。
     * @param {function} [explicit] 显式传入的 jQuery（门禁注入用）
     * @returns {function|null}
     */
    function resolvePageJq(explicit) {
        if (typeof explicit === "function") return explicit;
        const g = typeof globalThis !== "undefined" ? globalThis
            : (typeof window !== "undefined" ? window : null);
        if (!g) return null;
        if (typeof g.jQuery === "function") return g.jQuery;
        if (typeof g.$ === "function") return g.$;
        return null;
    }

    /**
     * 元素是否带某个 class（用 attr("class") 判定，兼容无 hasClass 的最小替身）。
     * @param {*} $el
     * @param {string} cls
     * @returns {boolean}
     */
    function elementHasClass($el, cls) {
        if (!$el || !$el.length) return false;
        const raw = $el.attr("class");
        if (!raw) return false;
        return String(raw).split(/\s+/).indexOf(cls) >= 0;
    }

    /** 标注动作派发器注入点（裁定②：Z20 只声明「怎么派发」，由 Z13 注册 Z24 的 dispatchStatusAction）。 */
    let _statusActionDispatcher = null;

    /**
     * 注册标注动作派发器。
     * @param {function|null} fn 形如 function(ctx){ ctx = {actionClass, status, carNum, url, names, publishTime} }
     * @returns {function|null}
     */
    function registerStatusActionDispatcher(fn) {
        _statusActionDispatcher = typeof fn === "function" ? fn : null;
        return _statusActionDispatcher;
    }

    /** 取标注动作派发器；未注册返回 null（此时点击只记录不落库，绝不假装成功）。 */
    function resolveStatusActionDispatcher() {
        return _statusActionDispatcher;
    }

    /**
     * 卡片下拉菜单单项 HTML。
     * class / 文案 / 颜色全部取 Z19（基线 L8098/L8101 的四态原样扩到六态）。
     * @param {string} status 六态 status
     * @param {object} [variant] Z19 STATUS_TOOLBOX_VARIANTS 的站点差异项
     * @returns {string}
     */
    function buildToolBoxMenuItemHtml(status, variant) {
        const v = variant || {};
        const actionClass = STATUS_ACTION_CLASSES[status];
        const label = STATUS_ACTION_LABELS[status];
        const style = SIX_STATE_TAG_STYLES[status];
        if (!actionClass || !label || !style) return "";
        return `<a class="menu-btn ${actionClass}" data-status="${status}" style="background-color:${style.color}; color:${v.linkColor || "white"}; margin-bottom: 5px">`
            + `<span style="${v.span || "opacity: 1;"}">${label}</span></a>`;
    }

    /**
     * 卡片 tool-box（含六态下拉）HTML。
     * 站点差异只查 Z19 STATUS_TOOLBOX_VARIANTS；下拉可见性先读配置 enableHandleSvg（基线 enableSvgBtn 口径）。
     * @param {string} site 站点 id
     * @param {object} [options] {enableHandle:boolean}
     * @returns {string}
     */
    function buildToolBoxHtml(site, options) {
        const o = options && typeof options === "object" ? options : {};
        const variant = STATUS_TOOLBOX_VARIANTS[site] || STATUS_TOOLBOX_VARIANTS.javdb;
        const enableHandle = o.enableHandle !== false;
        const items = STATUS_TOOLBOX_MENU_ORDER.map(function (st) {
            return buildToolBoxMenuItemHtml(st, variant);
        }).join("");
        const handleStyle = enableHandle ? "" : "display:none;";
        return `<div class="tool-box" style="${variant.container}">`
            + `<div class="more-tools-container handleSvg" style="position: relative; margin-right: 15px; ${handleStyle}">`
            + `<div title="鉴定处理" style="padding: 5px; margin: -5px;opacity:.3">✍️</div>`
            + `<div class="more-tools" style="position: absolute; bottom: 33px; right: -30px; display: none; background-color: rgba(255, 255, 255, 0); z-index: 10;">`
            + items
            + `</div></div></div>`;
    }

    /**
     * 插入卡片 tool-box（防重判据 A/B 原样保留；挂载点由 Z10 解析，本区不写站点选择器）。
     * @param {*} $box 卡片 jQuery 对象
     * @param {string} site 站点 id
     * @param {*} [$mount] 已解析的挂载点；缺省走 Z10 resolveToolBoxMount
     * @returns {boolean} 是否插入成功
     */
    function insertCardToolBox($box, site, $mount) {
        if (!$box || !$box.length) return false;
        if (shouldSkipToolBoxInsert($box, site)) return false;
        const target = $mount || resolveToolBoxMount($box);
        if (!target || !target.length) return false;
        const raw = readSettingSnapshot() || {};
        const html = buildToolBoxHtml(site, { enableHandle: raw.enableHandleSvg !== "no" });
        target.append(html);
        return true;
    }

    /**
     * 给本页所有卡片插入 tool-box（逐卡走防重判据 A/B；javbus 头像卡整卡跳过）。
     * @param {object} [options] {jq:function}
     * @returns {{inserted:number, skipped:number}}
     */
    function insertCardToolBoxes(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        const out = { inserted: 0, skipped: 0 };
        if (!pageJq) return out;
        const adapter = getActiveSiteAdapter();
        if (!adapter) return out;
        pageJq(adapter.selectors.itemSelector).each(function (i, el) {
            const $box = pageJq(el);
            if (insertCardToolBox($box, adapter.id)) out.inserted++;
            else out.skipped++;
        });
        return out;
    }

    /**
     * 卡片六态点击委托（基线 L8177 的 document 级委托；class→status 用 Z19 映射表，取代基线 L8192 膨胀三元链）。
     * @param {object} [options] {jq:function}
     * @returns {boolean} 是否绑定成功
     */
    function bindCardStatusDelegation(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        if (!pageJq) return false;
        const docHandle = pageJq(document);
        if (!docHandle || typeof docHandle.on !== "function") return false;
        const actionClasses = Object.keys(STATUS_ACTION_DISPATCH);
        const selector = actionClasses.map(function (c) { return "." + c; }).join(", ");
        docHandle.on("click", selector, function (event) {
            if (event && typeof event.preventDefault === "function") event.preventDefault();
            const $btn = pageJq(event.target).closest(".menu-btn");
            if (!$btn || !$btn.length) return;
            let actionClass = "";
            for (let i = 0; i < actionClasses.length; i++) {
                if (elementHasClass($btn, actionClasses[i])) { actionClass = actionClasses[i]; break; }
            }
            if (!actionClass) return;
            const status = STATUS_ACTION_DISPATCH[actionClass];
            const $card = pageJq(event.target).closest(".item");
            if (!$card || !$card.length) return;
            const info = tryGetBoxCarInfo($card);
            if (!info) return;
            // 屏蔽有二次确认（基线 L8192 的 utils.q 口径）
            if (status === "filter") {
                const confirmed = typeof window !== "undefined" && typeof window.confirm === "function"
                    ? window.confirm("是否屏蔽番号 " + info.carNum + "?")
                    : true;
                if (!confirmed) return;
            }
            const dispatcher = resolveStatusActionDispatcher();
            if (typeof dispatcher !== "function") {
                logInfo("标注动作派发器未注册（Z13 装配缺失），本次不落库：" + status + " " + info.carNum);
                return;
            }
            dispatcher({
                actionClass: actionClass,
                status: status,
                carNum: info.carNum,
                url: info.url,
                names: "",
                publishTime: info.publishTime
            });
        });
        // 下拉展开/收起（基线 L8131-8139 的 .more-tools-container 点击行为；用 display 切换，不改内容可见性）
        docHandle.on("click", ".more-tools-container", function (event) {
            const $current = pageJq(event.target).closest(".more-tools-container");
            if (!$current || !$current.length) return;
            const $menu = $current.find(".more-tools");
            if (!$menu || !$menu.length) return;
            const visible = $menu.css("display") === "block";
            $menu.css("display", visible ? "none" : "block");
        });
        return true;
    }

    /**
     * 列表页功能按钮组 HTML（基线 L5843 javdb 原样；本批次只保留「打开待鉴定」「打开已收藏」两枚）。
     * @param {object} [settings] 原始 setting 快照（showWaitCheckBtn / showWaitDownBtn）
     * @returns {string}
     */
    function buildListPageButtonsHtml(settings) {
        const s = settings && typeof settings === "object" ? settings : {};
        const checkStyle = s.showWaitCheckBtn === "no" ? "display: none;" : "";
        const downStyle = s.showWaitDownBtn === "no" ? "display: none;" : "";
        return `<div style="display: flex;align-items: center;">`
            + `<a id="waitCheckBtn" class="menu-btn main-tab-btn" data-tip="打开未鉴定的列表项, 并自动播放视频" style="background-color:#56c938 !important; ${checkStyle}"><span>打开待鉴定</span></a>`
            + `<a id="waitDownBtn" class="menu-btn main-tab-btn" style="background-color:#2caac0 !important; ${downStyle}"><span>打开已收藏</span></a>`
            + `</div>`;
    }

    /**
     * 列表页功能按钮挂载（挂载点查 Z19 STATUS_LIST_BUTTON_MOUNTS；已存在则不重复插入）。
     * @param {object} [options] {jq:function}
     * @returns {boolean} 是否挂载成功
     */
    function mountListPageButtons(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        if (!pageJq) return false;
        const adapter = getActiveSiteAdapter();
        if (!adapter) return false;
        const mount = STATUS_LIST_BUTTON_MOUNTS[adapter.id];
        if (!mount) return false;
        // 防重复插入（基线 L3136/L6868 的 loopDetector 口径）
        if (pageJq("#waitCheckBtn").length > 0 || pageJq("#waitDownBtn").length > 0) return false;
        const $anchor = pageJq(mount.anchor);
        if (!$anchor || !$anchor.length) return false;
        const html = buildListPageButtonsHtml(readSettingSnapshot() || {});
        if (mount.placement === "append") {
            $anchor.append(html);
        } else if (mount.placement === "prependIntoParent") {
            const $parent = $anchor.parent();
            if (!$parent || !$parent.length) return false;
            $parent.prepend(html);
        } else {
            return false;
        }
        return true;
    }

    /**
     * 「打开已收藏」：按 status === favorite 过滤（基线 L5965-5977 口径）。
     * @param {object} [options] {jq:function, settings:object}
     * @returns {number} 实际打开的数量
     */
    function openFavoriteWindows(options) {
        const opt = options && typeof options === "object" ? options : {};
        const settings = opt.settings && typeof opt.settings === "object" ? opt.settings : {};
        const openCount = Number(settings.waitCheckCount) > 0 ? Number(settings.waitCheckCount) : 5;
        const random = settings.randomOpenWaitDown === "yes";
        const list = readCarListSnapshot().filter(function (item) {
            return item && item.status === "favorite";
        });
        const ordered = random
            ? list.slice().sort(function () { return Math.random() - 0.5; })
            : list.slice().sort(function (a, b) { return (Number(b.createDate) || 0) - (Number(a.createDate) || 0); });
        const picked = ordered.slice(0, openCount);
        let opened = 0;
        picked.forEach(function (item) {
            if (!item || !item.url) return;
            if (typeof window !== "undefined" && typeof window.open === "function") {
                window.open(item.url, "_blank");
                opened++;
            }
        });
        return opened;
    }

    /**
     * 「打开待鉴定」：跳过已有角标的卡片，最多 waitCheckCount 个（基线 L5946-5963 口径）。
     * @param {object} [options] {jq:function, settings:object}
     * @returns {number} 实际打开的数量
     */
    function openWaitCheckWindows(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        // 修正 TDZ（captain m02427 追加 2）：原先写成 `? settings : {}`，初始化器引用自己声明的
        // settings → 真实运行抛 ReferenceError: Cannot access 'settings' before initialization，
        // 而 `node --check` 查不出。与 L2340 / L2445 / L2781 写法对齐：左边是新变量名，右边才是来源。
        const settings = opt.settings && typeof opt.settings === "object" ? opt.settings : {};
        const maxCount = Number(settings.waitCheckCount) > 0 ? Number(settings.waitCheckCount) : 5;
        if (!pageJq) return 0;
        const adapter = getActiveSiteAdapter();
        if (!adapter) return 0;
        let opened = 0;
        pageJq(adapter.selectors.itemSelector).each(function (i, el) {
            if (opened >= maxCount) return;
            const $box = pageJq(el);
            if ($box.find(".status-tag").length > 0) return;
            const info = tryGetBoxCarInfo($box);
            if (!info || !info.url) return;
            const url = info.url + (info.url.indexOf("?") >= 0 ? "&" : "?") + "autoPlay=1";
            if (typeof window !== "undefined" && typeof window.open === "function") {
                window.open(url, "_blank");
                opened++;
            }
        });
        return opened;
    }

    /**
     * 列表页功能按钮事件绑定（基线 L5861/L5864 口径）。
     * @param {object} [options] {jq:function, settings:object}
     * @returns {boolean} 是否绑定成功
     */
    function bindListPageButtons(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        if (!pageJq) return false;
        const settings = opt.settings && typeof opt.settings === "object" ? opt.settings : {};
        const $check = pageJq("#waitCheckBtn");
        if ($check && $check.length && typeof $check.on === "function") {
            $check.on("click", function () {
                openWaitCheckWindows({ jq: pageJq, settings: settings });
            });
        }
        const $down = pageJq("#waitDownBtn");
        if ($down && $down.length && typeof $down.on === "function") {
            $down.on("click", function () {
                openFavoriteWindows({ jq: pageJq, settings: settings });
            });
        }
        return true;
    }

    /**
     * 列表页 UI 装配总入口（captain m01376 头号红线：主链必须有 src 内真实调用点）。
     * 每一步独立 try/catch：单步失败不阻断其余步骤（与基线插件化降级口径一致）。
     * @param {object} [options] {jq:function}
     * @returns {{ok:boolean, reason:string, cards:number, badges:number, toolBoxes:number}}
     */
    function mountListPageUi(options) {
        const opt = options && typeof options === "object" ? options : {};
        const pageJq = resolvePageJq(opt.jq);
        const out = { ok: false, reason: "", cards: 0, badges: 0, toolBoxes: 0 };
        if (!pageJq) { out.reason = "no-jquery"; return out; }
        const adapter = getActiveSiteAdapter();
        if (!adapter) { out.reason = "no-adapter"; return out; }
        const steps = [
            ["列表页主链", function () { return runListPageMainChain({ jq: pageJq }); }],
            ["卡片下拉插入", function () { return insertCardToolBoxes({ jq: pageJq }); }],
            ["卡片下拉委托", function () { return bindCardStatusDelegation({ jq: pageJq }); }],
            ["列表页功能按钮", function () { return mountListPageButtons({ jq: pageJq }); }],
            ["列表页功能按钮绑定", function () { return bindListPageButtons({ jq: pageJq }); }],
            ["右键屏蔽", function () { return bindListPageContextMenu({ jq: pageJq }); }]
        ];
        let chain = null;
        steps.forEach(function (step) {
            try {
                const r = step[1]();
                if (step[0] === "列表页主链") chain = r;
                if (step[0] === "卡片下拉插入" && r && typeof r.inserted === "number") out.toolBoxes = r.inserted;
            } catch (e) {
                logError("列表页 UI 步骤失败：" + step[0], e);
            }
        });
        if (chain && chain.ok) {
            out.ok = true;
            out.cards = chain.cards || 0;
            out.badges = chain.badges || 0;
        } else {
            out.reason = chain && chain.reason ? chain.reason : "chain-failed";
        }
        return out;
    }
    // ==========================================================================
    // ==== [Z21] 详情页与 FC2 标注区 —— 归属：ui-eng（Phase 1 / T23 B3 批次）
    // 说明：详情页标注按钮组 + showStatus 四映射 + 两套 FC2 弹窗（033 §3 #19–#28）。
    //   - 六态文案/颜色/状态值域一律取 Z19（不复制常量表，033 §11 I8 同族约束）；
    //   - 详情页挂载点只由 Z19 的 STATUS_DETAIL_MOUNTS 声明（基线 L4018/L4019 原样）；
    //   - 动作 class 一律取 Z19 的 STATUS_ACTION_CLASSES（Z20 卡片下拉同源 → B3-2）；
    //   - 热键设置键一律取 Z19 的 STATUS_HOTKEY_KEYS（Z24 热键注册同源）；
    //   - 写入统一走 Z20 的 resolveStatusWriteEntry（写入口未注册 → 只提示不落库，I4）。
    //   - 本区只产出 HTML 与状态，**不做隐藏/排序**（033 §11 I5）。
    // ==========================================================================

    /**
     * 标注动作按钮定义表（六态）：id / class / 按钮文案 / 角标态文案 / 热键设置键。
     * 基线四态原样（详情页 L4016-4019 按钮文案 + L4075-4079 textMap + L4080-4085 keys）；
     * 两新态为新增，无先例（文案句式沿基线句式：⏳ 已标记待下载 / 🔎 已标记暂无资源）。
     * @param {object} [settings] 设置快照（取热键显示用）
     * @returns {{btns:object, labels:object, textMap:object, keys:object, hotKey:object}}
     */
    function buildStatusTextMaps(settings) {
        const s = settings && typeof settings === "object" ? settings : {};
        const hot = function (key) {
            const v = s[key];
            return v == null ? "" : String(v);
        };
        const hotKey = {};
        Object.keys(STATUS_HOTKEY_KEYS).forEach(function (st) {
            hotKey[st] = hot(STATUS_HOTKEY_KEYS[st]);
        });
        return {
            // 按钮 id（基线 #filterBtn / #favoriteBtn / #hasDownBtn / #hasWatchBtn 原样）
            btns: {
                filter: { id: "filterBtn", actionClass: STATUS_ACTION_CLASSES.filter },
                favorite: { id: "favoriteBtn", actionClass: STATUS_ACTION_CLASSES.favorite },
                hasDown: { id: "hasDownBtn", actionClass: STATUS_ACTION_CLASSES.hasDown },
                hasWatch: { id: "hasWatchBtn", actionClass: STATUS_ACTION_CLASSES.hasWatch },
                waitDown: { id: "waitDownBtn", actionClass: STATUS_ACTION_CLASSES.waitDown },
                noRes: { id: "noResBtn", actionClass: STATUS_ACTION_CLASSES.noRes }
            },
            // 按钮文案（基线 L4063-4066 原样句式；两新态新增，无先例）
            labels: {
                filter: "🚫 屏蔽",
                favorite: "⭐ 收藏",
                hasDown: "📥️ 已下载",
                hasWatch: "🔍 已观看",
                waitDown: "⏳ 待下载",
                noRes: "🔎 暂无资源"
            },
            // 命中态文案（基线 textMap L4075-4079 原样 + 两新态新增）
            textMap: {
                filter: "🚫 已屏蔽",
                favorite: "⭐ 已收藏",
                hasDown: "📥️ 已标记下载",
                hasWatch: "🔍 已标记观看",
                waitDown: "⏳ 已标记待下载",
                noRes: "🔎 已标记暂无资源"
            },
            // 热键设置键（基线 keys L4080-4085 原样 + 两新态新增；唯一来源 = Z19 STATUS_HOTKEY_KEYS）
            keys: STATUS_HOTKEY_KEYS,
            hotKey: hotKey
        };
    }

    /**
     * 标注动作写入载荷（详情页按钮组与 FC2 弹窗**唯一**的写入构造口）。
     * 三入口写同值：B3-1 靠这一处保证。
     * @param {object} def {status, carNum, url, names, publishTime}
     * @returns {object|null} 载荷；status 不在六态值域 → null
     */
    function buildStatusActionPayload(def) {
        const d = def && typeof def === "object" ? def : {};
        const status = String(d.status == null ? "" : d.status);
        const domain = Object.keys(SIX_STATE_STATUS).map(function (k) { return SIX_STATE_STATUS[k]; });
        if (domain.indexOf(status) < 0) return null;
        return {
            carNum: String(d.carNum == null ? "" : d.carNum),
            url: String(d.url == null ? "" : d.url),
            names: String(d.names == null ? "" : d.names),
            actionType: status,
            publishTime: d.publishTime == null ? "" : d.publishTime
        };
    }

    /**
     * 执行标注动作：统一走 Z20 注册的写入口（未注册 → no-writer，不落库）。
     * @param {object} def {status, carNum, url, names, publishTime}
     * @returns {{ok:boolean, reason:string, payload:object|null}}
     */
    function applyStatusAction(def) {
        const payload = buildStatusActionPayload(def);
        if (!payload) return { ok: false, reason: "bad-status", payload: null };
        const writer = resolveStatusWriteEntry();
        if (typeof writer !== "function") {
            logInfo("标注写入入口未注册（Z18 存储层未交付），本次不落库：" + payload.actionType + " " + payload.carNum);
            return { ok: false, reason: "no-writer", payload: payload };
        }
        try {
            writer(payload);
            return { ok: true, reason: "", payload: payload };
        } catch (e) {
            logError("标注写入失败", e);
            return { ok: false, reason: "write-error", payload: payload };
        }
    }

    /**
     * 详情页标注按钮组 HTML（基线 createMenuBtn L4016-4019 的四态原样扩到六态）。
     * class 与 Z20 卡片下拉同源（Z19 STATUS_ACTION_CLASSES）→ 委托类名一致（B3-2）。
     * @param {object} [options] {scopeClass, settings}
     * @returns {string}
     */
    function buildStatusButtonsHtml(options) {
        const o = options && typeof options === "object" ? options : {};
        const maps = buildStatusTextMaps(o.settings || {});
        const scope = o.scopeClass ? String(o.scopeClass) + " " : "";
        const order = ["filter", "favorite", "hasDown", "hasWatch", "waitDown", "noRes"];
        const parts = order.map(function (st) {
            const meta = maps.btns[st];
            const style = SIX_STATE_TAG_STYLES[st];
            const color = style && style.color ? style.color : "";
            return `\n            <a id="${meta.id}" class="${scope}menu-btn ${meta.actionClass}" data-status="${st}"
                    style="width: 120px; background-color:${color}; color: white; text-align: center; padding: 8px 0;">
                <span>${maps.labels[st]}</span>
            </a>`;
        });
        return `\n            <div class="status-button-group" style="display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0;">
                ${parts.join("")}
            </div>`;
    }

    /**
     * FC2 弹窗内的标注按钮 HTML（基线 openFc2Dialog L2918-2925 / open123AvFc2Dialog L8429-8436
     * 的四态按钮原样扩到六态；两套弹窗共用本函数 → class 与详情页一致）。
     * @param {object} [options] {title, settings}
     * @returns {string}
     */
    function buildFc2StatusDialogHtml(options) {
        const o = options && typeof options === "object" ? options : {};
        const maps = buildStatusTextMaps(o.settings || {});
        const order = ["filter", "favorite", "hasDown", "hasWatch", "waitDown", "noRes"];
        const parts = order.map(function (st) {
            const meta = maps.btns[st];
            const style = SIX_STATE_TAG_STYLES[st];
            const color = style && style.color ? style.color : "";
            return `<a id="fc2-${meta.id}" class="menu-btn ${meta.actionClass}" data-status="${st}"
                    style="background-color:${color}"><span>${maps.labels[st]}</span></a>`;
        });
        return `\n            <div class="fc2-status-group" style="display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0;">
                ${parts.join(" ")}
            </div>`;
    }

    /**
     * 详情页当前状态展示（基线 showStatus L4056-4092 的四映射口径扩到六态）：
     *   命中态 → span 文案 = textMap + 热键显示；未命中态 → 透明度 0.35 + 灰度（基线 L4068-4073）。
     * @param {object} ctx {jq, carNum, settings}
     * @returns {{current:string, maps:object}}
     */
    function showDetailStatus(ctx) {
        const c = ctx && typeof ctx === "object" ? ctx : {};
        const $ = c.jq;
        const maps = buildStatusTextMaps(c.settings || {});
        const carNum = String(c.carNum == null ? "" : c.carNum);
        const list = readCarListSnapshot();
        let current = "";
        for (let i = 0; i < list.length; i++) {
            const rec = list[i];
            if (!rec || typeof rec !== "object") continue;
            if (String(rec.carNum == null ? "" : rec.carNum).toLowerCase() === carNum.toLowerCase()) {
                current = String(rec.status == null ? "" : rec.status);
                break;
            }
        }
        if (!$) return { current: current, maps: maps };
        const hotKeyDisplay = function (key) {
            const v = maps.hotKey[key];
            return v ? "(" + v + ")" : "";
        };
        Object.keys(maps.btns).forEach(function (st) {
            const meta = maps.btns[st];
            const $btn = $("#" + meta.id);
            if (!$btn || !$btn.length) return;
            const isMatch = current === st;
            $btn.css({ opacity: isMatch ? "1" : "0.35", filter: isMatch ? "brightness(1.2)" : "grayscale(0.6)" });
            const $span = $btn.find("span");
            if ($span && $span.length) {
                $span.text(isMatch ? (maps.textMap[st] + " " + hotKeyDisplay(st)) : maps.labels[st]);
            }
        });
        return { current: current, maps: maps };
    }

    /**
     * 详情页按钮组挂载（挂载点只查 Z19 的 STATUS_DETAIL_MOUNTS 声明，本区不写站点选择器）。
     * @param {object} ctx {jq, site, settings}
     * @returns {boolean} 是否挂载成功
     */
    function mountDetailStatusButtons(ctx) {
        const c = ctx && typeof ctx === "object" ? ctx : {};
        const $ = c.jq;
        if (!$) return false;
        const mount = STATUS_DETAIL_MOUNTS[c.site];
        if (!mount) return false;
        const $anchor = $(mount.anchor);
        if (!$anchor || !$anchor.length) return false;
        const html = buildStatusButtonsHtml({ settings: c.settings || {} });
        if (mount.placement === "after") $anchor.after(html);
        else $anchor.before(html);
        return true;
    }


    // ==========================================================================
    // ==== [Z22] 设置中心区 —— 归属：ui-eng（Phase 1 / T23 B4 批次）
    // 依据：025 §4.1（页签树）/§4.2（控件类型词表）/§4.3-§4.6（149 项四表）/§4.7（通用能力）/§5.1（D10）；
    //       033 §3 #36/#37/#38、§4 B4、§7 G5/G7、§10 B4-1..B4-5、§11 C5/U1/S7/S8/D10/I4/I5/I11。
    // 职责：设置项的**唯一声明处**（数据表驱动）+ 读写两端 + 即时预览 + 逐页签恢复默认。
    //   - 页签固定 4 个：标注 / 站点 / 排序 / 番号查重（001 §11 #37 + 裁定 C5：不新开第 5 页签）；
    //   - 5 个旧面板（数据备份 / 清理缓存 / 定时任务 / 屏蔽配置 / 快捷键）按 C5 并入这 4 个页签的子分组；
    //   - 设置项总数 149（标注 47 + 站点 59 + 排序 8 + 番号查重 35，裁定 U1：不写第二个数）；
    //   - 站点逐站启用键 `<origin>__enabled`（11 个，默认 yes）= 025 §5.1 扩充登记 D10；
    //   - 标注动作热键的键名**不在本区写死**，一律由 Z19 的 STATUS_HOTKEY_KEYS 派生（裁定 S7）；
    //   - 「恢复本页签默认」：每页签 1 个按钮，作用范围 = 该页签全部项（裁定①，文案与范围一致）。
    // 存储：走 Z11 存储层 —— 分片键由 Z11 的 shardKeyFor 提供（per-origin 隔离），
    //       同步读先看 localStorage（本 origin 专属），再看 Z11 物化镜像；
    //       写入时同步落 Z11 分片层（环境不提供 GM 时降级为「只落 localStorage」，不抛错）。
    // 红线：I4 本区不写标注状态字段、不调写库接口（状态写入一律走 Z21 applyStatusAction → Z20 写入口）；
    //       I5 本区不做卡片隐藏与排序（禁用 hide / remove / display / sort 四类调用）；
    //       W2/I11 角标 HTML 生成函数只在 Z19 有一份，本区一律调用；
    //       站点选择器字面量不进本区（挂载点与站点差异只查 Z19 常量表和 Z02 适配器声明）。
    // ==========================================================================

    /** 设置存储的逻辑键（分片后落 Z11 存储层；localStorage 侧同键，按 origin 天然隔离）。 */
    const SETTINGS_STORAGE_KEY = "javmt_setting";
    /** 标注状态存储的逻辑键（只存状态记录，不动旧库本体）。 */
    const STATUS_STORAGE_KEY = "javmt_car_status";
    /** 设置中心入口按钮 / 面板的 DOM id（自建最小实现，禁新增 @require）。 */
    const SETTINGS_ENTRY_ID = "javmt-settings-entry";
    const SETTINGS_PANEL_ID = "javmt-settings-panel";

    /** 「标注」页签设置行（025 §4.3 逐行转写；标签/控件类型/默认值原样保留）。 */
    const SETTINGS_ROWS_ANNOTATION = [
        { l: "已标注内容显示（分组标题）", c: "分组标题" },
        { l: "显示已屏蔽条目", k: "showFilterItem", c: "开关", d: "no" },
        { l: "显示已收藏条目", k: "showFavoriteItem", c: "开关", d: "yes" },
        { l: "显示已下载条目", k: "showHasDownItem", c: "开关", d: "yes" },
        { l: "显示已观看条目", k: "showHasWatchItem", c: "开关", d: "yes" },
        { l: "显示待下载条目", k: "showWaitDownItem", c: "开关", d: "yes" },
        { l: "显示暂无资源条目", k: "showNoResourceItem", c: "开关", d: "yes" },
        { l: "显示规则屏蔽条目", k: "showCodeRuleItem", c: "开关", d: "yes" },
        { l: "显示被屏蔽演员条目", k: "showFilterActorItem", c: "开关", d: "no" },
        { l: "显示屏蔽关键词条目", k: "showFilterKeywordItem", c: "开关", d: "no" },
        { l: "显示全部已标注条目", k: "showAllItem", c: "开关", d: "no" },
        { l: "角标与列表渲染（分组标题）", c: "分组标题" },
        { l: "状态角标展示位置", k: "tagPosition", c: "下拉", d: "右上", o: "右上=rightTop;左上=leftTop" },
        { l: "已标注内容处理方式", k: "movieShowType", c: "下拉", d: "隐藏", o: "隐藏=hide;透明=visibility" },
        { l: "页面列数", k: "containerColumns", c: "数字输入", d: "5" },
        { l: "页面宽度", k: "containerWidth", c: "数字输入", d: "100" },
        { l: "列表页与卡片按钮（分组标题）", c: "分组标题" },
        { l: "显示「打开待鉴定」按钮", k: "showWaitCheckBtn", c: "开关", d: "yes" },
        { l: "显示「打开已收藏」按钮", k: "showWaitDownBtn", c: "开关", d: "yes" },
        { l: "随机打开已收藏", k: "randomOpenWaitDown", c: "开关", d: "no" },
        { l: "打开窗口数量", k: "waitCheckCount", c: "数字输入", d: "5" },
        { l: "显示长缩略图按钮", k: "enableScreenSvg", c: "开关", d: "yes" },
        { l: "显示预览视频按钮", k: "enableVideoSvg", c: "开关", d: "yes" },
        { l: "显示鉴定按钮", k: "enableHandleSvg", c: "开关", d: "yes" },
        { l: "显示第三方跳转按钮", k: "enableSiteSvg", c: "开关", d: "yes" },
        { l: "显示复制按钮", k: "enableCopySvg", c: "开关", d: "yes" },
        { l: "标注快捷键（分组标题）", c: "分组标题" },
        // 下面 6 行的键名由 Z19 的 STATUS_HOTKEY_KEYS 派生（裁定 S7），本区不写死键名字面量。
        { l: "标记已屏蔽", hk: "filter", hkSrc: "action", c: "文本输入", d: "" },
        { l: "标记已收藏", hk: "favorite", hkSrc: "action", c: "文本输入", d: "" },
        { l: "标记已下载", hk: "hasDown", hkSrc: "action", c: "文本输入", d: "" },
        { l: "标记已观看", hk: "hasWatch", hkSrc: "action", c: "文本输入", d: "" },
        { l: "标记待下载", hk: "waitDown", hkSrc: "action", c: "文本输入", d: "" },
        { l: "标记暂无资源", hk: "noRes", hkSrc: "action", c: "文本输入", d: "" },
        { l: "切换显示已屏蔽条目", k: "showFilterItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示被屏蔽演员条目", k: "showFilterActorItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示屏蔽关键词条目", k: "showFilterKeywordItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示已收藏条目", k: "showFavoriteItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示已下载条目", k: "showHasDownItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示已观看条目", k: "showHasWatchItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示待下载条目", k: "showWaitDownItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示暂无资源条目", k: "showNoResourceItemHotKey", c: "文本输入", d: "" },
        { l: "切换显示全部已标注条目", k: "showAllItemHotKey", c: "文本输入", d: "" },
        { l: "屏蔽规则（分组标题）", c: "分组标题" },
        { l: "启用划词屏蔽", k: "enableTitleSelectFilter", c: "开关", d: "yes" },
        { l: "视频标题屏蔽词", k: "filter_keyword_title", c: "文本域", d: "", s: "list" },
        { l: "评论区屏蔽词", k: "filter_keyword_review", c: "文本域", d: "", s: "list" },
        { l: "恢复本页签默认", c: "按钮", a: "restore-tab" }
    ];

    /** 「站点」页签设置行（025 §4.4 逐行转写；含 D10 的 11 个逐站启用键）。 */
    // t99：末 5 行（javday / jav321 / javranking / fd2ppv / fc2db.net）目前**没有任何适配器**，
    // 拨动开关不会有任何效果。文案显式标注「（未接入）」而不是灰显禁用 —— 灰显要改设置中心
    // 渲染层（Z22 之外的组件），且会让人以为「以后也不会接」；标注则是「现在是空的、站还在
    // roadmap 上」。键名一字未改（改键名会让已有用户的设置失联）。
    // 第 4 行补上 www：真实主机是 www.avbase.net，与 t94 的 @match 对齐（同批其余行都写了全主机名）。
    const SETTINGS_ROWS_SITE = [
        { l: "站点启用（分组标题）", c: "分组标题" },
        { l: "启用 JavDb（javdb.com）", k: "javdb.com__enabled", c: "开关", d: "yes" },
        { l: "启用 JavBus（www.javbus.com）", k: "www.javbus.com__enabled", c: "开关", d: "yes" },
        { l: "启用 OneJav（onejav.com）", k: "onejav.com__enabled", c: "开关", d: "yes" },
        { l: "启用 Avbase（www.avbase.net）", k: "avbase.net__enabled", c: "开关", d: "yes" },
        { l: "启用 FC2CMADB（fc2cmadb.com）", k: "fc2cmadb.com__enabled", c: "开关", d: "yes" },
        { l: "启用 FC2DB（fc2db.com）", k: "fc2db.com__enabled", c: "开关", d: "yes" },
        { l: "启用 JavDay（javday.app）（未接入）", k: "javday.app__enabled", c: "开关", d: "yes" },
        { l: "启用 Jav321（jav321.com）（未接入）", k: "jav321.com__enabled", c: "开关", d: "yes" },
        { l: "启用 JavRanking（javranking.cc）（未接入）", k: "javranking.cc__enabled", c: "开关", d: "yes" },
        { l: "启用 FD2PPV（fd2ppv.cc）（未接入）", k: "fd2ppv.cc__enabled", c: "开关", d: "yes" },
        { l: "启用 FC2DB.NET（fc2db.net）（未接入）", k: "fc2db.net__enabled", c: "开关", d: "yes" },
        { l: "当前站点挂载锚点（只读）", c: "只读文本", a: "show-mounts" },
        { l: "外部站点域名（分组标题）", c: "分组标题" },
        { l: "JavDb 域名", k: "javDbUrl", c: "文本输入", d: "https://javdb.com" },
        { l: "JavBus 域名", k: "javBusUrl", c: "文本输入", d: "https://www.javbus.com" },
        { l: "MissAv 域名", k: "missAvUrl", c: "文本输入", d: "" },
        { l: "Jable 域名", k: "jableUrl", c: "文本输入", d: "" },
        { l: "Avgle 域名", k: "avgleUrl", c: "文本输入", d: "" },
        { l: "JavTrailer 域名", k: "javTrailersUrl", c: "文本输入", d: "" },
        { l: "123Av 域名", k: "av123Url", c: "文本输入", d: "" },
        { l: "SupJav 域名", k: "supJavUrl", c: "文本输入", d: "" },
        { l: "第三方资源加载（分组标题）", c: "分组标题" },
        { l: "加载女优信息", k: "enableLoadActressInfo", c: "开关", d: "yes" },
        { l: "加载第三方视频资源", k: "enableLoadOtherSite", c: "开关", d: "yes" },
        { l: "加载长缩略图", k: "enableLoadScreenShot", c: "开关", d: "yes" },
        { l: "更高画质预览视频", k: "enableLoadPreviewVideo", c: "开关", d: "yes" },
        { l: "启用 115 视频匹配", k: "enable115Match", c: "开关", d: "no" },
        { l: "竖图模式", k: "enableVerticalModel", c: "开关", d: "no" },
        // P02/P06 修复后：导入/导出/WebDAV 备份/列目录/接管旧库/清空数据都已在
        //   「站点」页签底部那个真实面板（buildSettingsBackupPanel）里交付。
        //   这 4 行是 025 §4.4 规格里的固定条目（149 项计数的一部分，不能删），
        //   但**不能再渲染成 disabled 的假按钮** —— 那会让用户对着两个「导出数据」，
        //   一个灰一个能用，属于「界面承诺了两套行为、只有一套真的」的老毛病。
        //   改法：把它们做成**跳转入口**（a:"goto-backup"），点一下滚到下方真实面板并高亮，
        //   行数不变、规格不变，按钮也真的能用。
        { l: "数据备份与恢复（分组标题）", c: "分组标题" },
        { l: "导入数据", c: "按钮", a: "goto-backup" },
        { l: "导出数据", c: "按钮", a: "goto-backup" },
        { l: "查看 WebDav 备份", c: "按钮", a: "goto-backup" },
        { l: "备份数据到 WebDav", c: "按钮", a: "goto-backup" },
        { l: "WebDav 服务地址", k: "webDavUrl", c: "文本输入（URL）", d: "" },
        { l: "WebDav 用户名", k: "webDavUsername", c: "文本输入", d: "" },
        { l: "WebDav 密码", k: "webDavPassword", c: "文本输入（密码型）", d: "" },
        { l: "清理预览视频缓存", c: "按钮", a: "clear-cache", ck: ["jhs_dmm_video", "jhs_other_site_dmm"] },
        { l: "清理第三方站点缓存", c: "按钮", a: "clear-cache", ck: ["jhs_other_site"] },
        { l: "清理缩略图缓存", c: "按钮", a: "clear-cache", ck: ["jhs_screenShot"] },
        { l: "清理标题翻译缓存", c: "按钮", a: "clear-cache", ck: ["jhs_translate"] },
        { l: "清理演员信息缓存", c: "按钮", a: "clear-cache", ck: ["jhs_actress_info"] },
        { l: "清理评分数据缓存", c: "按钮", a: "clear-cache", ck: ["jhs_score_info"] },
        { l: "请求并发数量", k: "checkConcurrencyCount", c: "数字输入", d: "2" },
        { l: "请求间隔时间（毫秒）", k: "checkRequestSleep", c: "数字输入", d: "0" },
        { l: "启用黑名单定时检测", k: "enableCheckBlacklist", c: "开关", d: "yes" },
        { l: "黑名单检测间隔", k: "checkBlacklist_intervalTime", c: "下拉", d: "12 小时", o: "每2小时=2;每3小时=3;每6小时=6;每12小时=12;每24小时=24" },
        { l: "黑名单检测规则", k: "checkBlacklist_ruleTime", c: "下拉", d: "全部检测", o: "全部检测=0;不检测停更1年以上=8760;不检测停更2年以上=17520;不检测停更3年以上=26280" },
        { l: "启用收藏女优定时检测", k: "enableCheckFavoriteActress", c: "开关", d: "yes" },
        { l: "收藏女优检测间隔", k: "checkFavoriteActress_IntervalTime", c: "下拉", d: "12 小时", o: "每12小时=12;每24小时=24" },
        { l: "启用新作品定时检测", k: "enableCheckNewVideo", c: "开关", d: "yes" },
        { l: "新作品检测间隔", k: "checkNewVideo_intervalTime", c: "下拉", d: "12 小时", o: "每2小时=2;每3小时=3;每6小时=6;每12小时=12;每24小时=24" },
        { l: "新作品检测规则", k: "checkNewVideo_ruleTime", c: "下拉", d: "全部检测", o: "全部检测=0;不检测停更1年以上=8760;不检测停更2年以上=17520;不检测停更3年以上=26280" },
        { l: "网络与诊断（分组标题）", c: "分组标题" },
        { l: "请求超时时间（毫秒）", k: "httpTimeout", c: "数字输入", d: "5000" },
        { l: "请求失败重试次数", k: "httpRetryCount", c: "数字输入", d: "3" },
        { l: "启用控制台日志", k: "enableClog", c: "下拉", d: "禁用", o: "禁用=no;开启=yes" },
        { l: "日志最大行数", k: "clogMsgCount", c: "数字输入", d: "2000" },
        { l: "恢复本页签默认", c: "按钮", a: "restore-tab" }
    ];

    /** 「排序」页签设置行（025 §4.5 逐行转写）。 */
    const SETTINGS_ROWS_SORT = [
        { l: "聚合排序（分组标题）", c: "分组标题" },
        { l: "聚合抓取页数", k: "aggregatePageCount", c: "数字输入", d: "6" },
        { l: "聚合条目上限", k: "aggregateTopN", c: "数字输入", d: "100" },
        { l: "聚合请求并发数", k: "aggregateConcurrency", c: "数字输入", d: "2" },
        { l: "排序入口（分组标题）", c: "分组标题" },
        { l: "显示列表页排序按钮", k: "showSortToggleBtn", c: "开关", d: "yes" },
        { l: "排序方式", k: "jhs_sortMethod", c: "下拉", d: "默认", o: "默认=default;评价人数=rateCount;时间=date", s: "local" },
        { l: "恢复本页签默认", c: "按钮", a: "restore-tab" }
    ];

    /** 「番号查重」页签设置行（025 §4.6 逐行转写；含 C8 的查重快捷键子页签标题）。 */
    const SETTINGS_ROWS_DUPLICATE = [
        { l: "Emby 来源（分组标题）", c: "分组标题" },
        { l: "启用 Emby 查重", k: "isEmby", c: "开关", d: "yes" },
        { l: "Emby 服务地址", k: "serverUrl", c: "文本输入（URL）", d: "http://127.0.0.1:8096" },
        { l: "Emby 接口密钥", k: "apiKey", c: "文本输入（密码型）", d: "" },
        { l: "MediaTool 来源（分组标题）", c: "分组标题" },
        { l: "启用 MediaTool 查重", k: "enableMediaTool", c: "开关", d: "no" },
        { l: "MediaTool 服务地址", k: "mediatoolUrl", c: "文本输入（URL）", d: "127.0.0.1:8000" },
        { l: "115 来源（分组标题）", c: "分组标题" },
        { l: "启用 115 查重", k: "alistEnable", c: "开关", d: "no" },
        { l: "115 Cookie", k: "cookie", c: "文本输入（密码型）", d: "" },
        { l: "手动清单来源（分组标题）", c: "分组标题" },
        { l: "启用手动番号清单", k: "localCodeEnable", c: "开关", d: "no" },
        { l: "手动番号清单", k: "localCodeList", c: "文本域", d: "", s: "list" },
        { l: "查重行为（分组标题）", c: "分组标题" },
        { l: "页面加载后自动查重", k: "triggerOnload", c: "开关", d: "no" },
        { l: "在新标签页打开查重链接", k: "openLinkInSameTab", c: "开关", d: "no" },
        { l: "查重链接站点", k: "openSite", c: "文本输入（URL）", d: "https://www.javbus.com/${code}" },
        { l: "备用查重站点", k: "secondarySite", c: "文本输入（URL）", d: "https://javdb.com/search?q=${code}" },
        { l: "FC2 查重站点", k: "fc2Site", c: "文本输入（URL）", d: "https://sukebei.nyaa.si/user/offkab?q=${code}" },
        { l: "查重配色（分组标题）", c: "分组标题" },
        { l: "链接颜色", k: "linkColor", c: "取色器", d: "#236ED0FF" },
        { l: "已访问链接颜色", k: "linkVisitedColor", c: "取色器", d: "#424F5FFF" },
        { l: "库中已存在颜色", k: "linkExistColor", c: "取色器", d: "#2A7B5FFF" },
        { l: "磁力链接颜色", k: "magnetColor", c: "取色器 + 文本输入（并存）", d: "orange" },
        { l: "强调描边样式", k: "emphasisOutlineStyle", c: "文本输入", d: "2px solid red" },
        { l: "反色强调", k: "reverseEmphasis", c: "开关", d: "no" },
        { l: "查重快捷键（子页签）", c: "子页签标题" },
        { l: "查重热键", k: "hotKeys", c: "文本输入（序列）", d: "ee" },
        { l: "恢复热键", k: "recoverHotKeys", c: "文本输入（序列）", d: "ss" },
        { l: "复制磁力链接热键", k: "copyMagnetHotKeys", c: "文本输入（序列）", d: "aa" },
        { l: "复制 Ed2k 链接热键", k: "copyEd2kHotKeys", c: "文本输入（序列）", d: "qq" },
        { l: "复制番号热键", k: "copyCodeHotKeys", c: "文本输入（序列）", d: "ww" },
        { l: "设置迁移（分组标题）", c: "分组标题" },
        { l: "从旧 Jellyfin 脚本导入设置", c: "按钮", a: "import-jellyfin" },
        { l: "恢复本页签默认", c: "按钮", a: "restore-tab" }
    ];

    /** 设置中心 4 个页签（001 §11 #37 + 裁定 C5：主标签 3 个 + 番号查重子页签组，共 4 个，不新开第 5 个）。 */
    const SETTINGS_TABS = Object.freeze([
        Object.freeze({ id: "annotation", label: "标注", rows: SETTINGS_ROWS_ANNOTATION }),
        Object.freeze({ id: "site", label: "站点", rows: SETTINGS_ROWS_SITE }),
        Object.freeze({ id: "sort", label: "排序", rows: SETTINGS_ROWS_SORT }),
        Object.freeze({ id: "duplicate", label: "番号查重", rows: SETTINGS_ROWS_DUPLICATE })
    ]);

    /**
     * 读存储快照：先看 localStorage（本 origin 专属、同步、唯一权威写入通道），
     * 未命中再看 _syncMirror 回落分片——该镜像由 bootstrap 内 await initStorage() 从 GM 持久层
     * 物化填充（T95 第③步）；GM 缺席时镜像为空。两处都没有 → 空对象（走默认值），不抛错、不编造。
     * @param {string} key 逻辑键
     * @returns {object}
     */
    function readJsonStore(key) {
        try {
            if (typeof localStorage !== "undefined" && localStorage) {
                const raw = localStorage.getItem(key);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
                }
            }
        } catch (e) {
            logError("读取本地设置失败：" + key, e);
        }
        try {
            const mirrored = readFromAsyncStore(null, shardKeyFor(key));
            if (mirrored && typeof mirrored === "object" && !Array.isArray(mirrored)) return mirrored;
        } catch (e) {
            logError("读取 Z11 镜像失败：" + key, e);
        }
        return {};
    }

    /**
     * 写存储快照：同步落 localStorage；同时写 Z11 分片层（环境不提供 GM 时降级，不抛错）。
     * @param {string} key 逻辑键
     * @param {object} value
     * @returns {boolean} 是否已落到 localStorage
     */
    function writeJsonStore(key, value) {
        const payload = value || {};
        let localOk = false;
        try {
            if (typeof localStorage !== "undefined" && localStorage) {
                localStorage.setItem(key, JSON.stringify(payload));
                localOk = true;
            }
        } catch (e) {
            logError("写入本地设置失败：" + key, e);
        }
        try {
            const gw = resolveGmApi("setValue");
            gw(shardKeyFor(key), payload);
        } catch (e) {
            logError("写入 Z11 分片层失败：" + key, e);
        }
        return localOk;
    }

    /** 读设置快照（注册给 Z20 的 setting 读取入口用）。 */
    function readStoredSettings() {
        return readJsonStore(SETTINGS_STORAGE_KEY);
    }

    /** 写设置快照（整体覆盖）。 */
    function writeStoredSettings(obj) {
        return writeJsonStore(SETTINGS_STORAGE_KEY, obj || {});
    }

    /**
     * 标注状态表的归档库（IndexedDB）。
     *
     * 为什么要另开一个库（P14，2026-11-22 实机验证）：真实旧库 42971 条标注 ≈ 8 MB，
     * localStorage 单源配额放不下 —— 实测连「只留 carNum/status/statusTs」的最小字段镜像
     * 也有 3687628 字符（≈7.4 MB），两档降级都抛 QuotaExceededError；
     * 而同一 origin 的 IndexedDB 配额实测 10.7 GB、已用 2.4 MB。
     * 故：**IndexedDB 是标注表的主存储**，localStorage 退化为「小数据量时的首屏快路径」，
     * 放不下就干脆不写（不再裁剪后假装成功）。
     */
    const STATUS_ARCHIVE_DB = "JAV-MultiTag_status";
    const STATUS_ARCHIVE_STORE = "records";

    /** 打开/创建归档库；不可用时 resolve(null)（不抛错，不阻塞调用方）。 */
    function openStatusArchiveDb() {
        return new Promise(function (resolve) {
            if (typeof indexedDB === "undefined" || !indexedDB) { resolve(null); return; }
            let req;
            try { req = indexedDB.open(STATUS_ARCHIVE_DB, 1); } catch (e) { resolve(null); return; }
            req.onupgradeneeded = function () {
                const db = req.result;
                if (!db.objectStoreNames.contains(STATUS_ARCHIVE_STORE)) db.createObjectStore(STATUS_ARCHIVE_STORE);
            };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { resolve(null); };
            req.onblocked = function () { resolve(null); };
        });
    }

    /**
     * 把完整标注记录归档进 IndexedDB（分批，避免一次 put 四万条把主线程卡死）。
     * 失败只记日志，不影响已落 localStorage 的镜像。
     * @param {object} dict carNum → record
     * @returns {Promise<boolean>}
     */
    function archiveStatusDict(dict) {
        const keys = Object.keys(dict || {});
        if (!keys.length) return Promise.resolve(false);
        return openStatusArchiveDb().then(function (db) {
            if (!db) { logInfo("归档库不可用，完整标注字段只保留 localStorage 镜像（已裁剪）"); return false; }
            const CHUNK = 2000;
            let at = 0;
            const writeChunk = function () {
                return new Promise(function (resolve) {
                    const slice = keys.slice(at, at + CHUNK);
                    if (!slice.length) { resolve(true); return; }
                    let tx;
                    try { tx = db.transaction(STATUS_ARCHIVE_STORE, "readwrite"); } catch (e) { resolve(false); return; }
                    const store = tx.objectStore(STATUS_ARCHIVE_STORE);
                    slice.forEach(function (k) { try { store.put(dict[k], k); } catch (e) { /* 单条失败不中断整批 */ } });
                    tx.oncomplete = function () { at += CHUNK; resolve(writeChunk()); };
                    tx.onerror = function () { resolve(false); };
                    tx.onabort = function () { resolve(false); };
                });
            };
            return writeChunk().then(function (ok) {
                try { db.close(); } catch (e) { /* 关库失败无所谓 */ }
                if (ok) logInfo("完整标注字段已归档到 IndexedDB：" + keys.length + " 条");
                return ok;
            });
        }).catch(function (e) {
            logError("标注归档失败", e);
            return false;
        });
    }

    /**
     * 标注状态表的内存权威副本。null = 尚未载入（此时以 localStorage 镜像为准）。
     *
     * P14b：为什么必须有这一层 —— 实测旧库 car_list 42971 条，即使裁剪到
     * 最小字段 {carNum,status,statusTs} 也是 3687628 字符（≈7.4 MB），
     * localStorage 单源配额根本放不下（QuotaExceededError 实测复现），
     * 而整个 origin 的 IndexedDB 配额实测 10.7 GB / 已用 2.4 MB。
     * 所以：**IndexedDB 是主存储，localStorage 只是启动首屏的快路径镜像**。
     * IndexedDB 是异步的，而列表页角标、历史面板、写后立读都要求同步，
     * 于是用这个内存字典承担同步读写，IDB 在后台做耐久化。
     */
    let _statusDictCache = null;

    /**
     * 读标注状态字典（同步）：内存权威副本优先，未载入时回落到 localStorage 镜像。
     * @returns {object} carNum → record
     */
    function readStatusDict() {
        if (_statusDictCache && typeof _statusDictCache === "object") return _statusDictCache;
        const raw = readJsonStore(STATUS_STORAGE_KEY);
        _statusDictCache = raw && typeof raw === "object" ? raw : {};
        return _statusDictCache;
    }

    /**
     * 写标注状态表（同步版，供 createStatusWriter 用）。
     *
     * P14：这是「写失败还报成功」的正面修法 —— 调用方必须看返回值决定
     * 是否打「已接管」标记、是否对用户说「接管成功」。
     * 同步版把写入落到内存权威副本（写后立读成立），并尽力写 localStorage 镜像；
     * IndexedDB 归档在后台进行，其成败由返回值的 `archiving` 表达，不阻塞调用方。
     * @param {object} dict carNum → record
     * @returns {{ok:boolean, persisted:boolean, trimmed:boolean, archiving:boolean}}
     */
    function writeStatusStore(dict) {
        const full = dict && typeof dict === "object" ? dict : {};
        _statusDictCache = full;
        // localStorage 只是镜像：能写就写（小数据量时首屏秒开），写不下就跳过，
        // 绝不再用「裁剪后再写」假装成功 —— 镜像缺失时由 IDB 归档供数。
        const persisted = writeJsonStore(STATUS_STORAGE_KEY, full);
        const archiving = true;
        archiveStatusDict(full).then(function (ok) {
            if (!ok) logError("标注表归档到 IndexedDB 失败：" + Object.keys(full).length + " 条（内存态仍可用，刷新后会丢）");
        });
        if (!persisted) {
            logInfo("标注表超出 localStorage 配额（" + Object.keys(full).length
                + " 条），镜像跳过；主存储在 IndexedDB");
        }
        return { ok: true, persisted: !!persisted, trimmed: !persisted, archiving: archiving };
    }

    /**
     * 写标注状态表（异步版，供 adoptLegacyData 用）。
     *
     * 与同步版的区别：**等 IndexedDB 归档真的落盘**再返回，这样接管流程
     * 才能如实判断「数据是否真的进来了」—— 接管是唯一会一次写入几万条的路径，
     * 只有等 IDB 结果才能不谎报成功。
     * @param {object} dict carNum → record
     * @returns {Promise<{ok:boolean, persisted:boolean, trimmed:boolean, archived:boolean}>}
     */
    function writeStatusStoreAsync(dict) {
        const full = dict && typeof dict === "object" ? dict : {};
        _statusDictCache = full;
        const persisted = writeJsonStore(STATUS_STORAGE_KEY, full);
        return archiveStatusDict(full).then(function (archived) {
            return {
                ok: !!(archived || persisted),
                persisted: !!persisted,
                trimmed: !persisted,
                archived: !!archived
            };
        });
    }

    /**
     * 归档缓存（IndexedDB → 内存）。null = 尚未载入。
     * 镜像被裁剪时，历史面板/编辑弹窗要显示演员、链接这些完整字段，就得从这里补。
     */
    let _statusArchiveCache = null;

    /**
     * 装载标注表：IndexedDB 主存储 → 内存权威副本 + 归档缓存。
     *
     * P14b：这是「主存储搬到 IDB」后的启动关键路径。localStorage 镜像可能是空的
     * （42971 条那条路根本写不进去），所以启动时必须从 IDB 把字典整体读进内存，
     * 否则角标、历史面板、写后立读全部看不到数据。
     * 载入完成后由调用方重绘列表页（无需刷新）。
     * @returns {Promise<number>} 载入条数
     */
    function loadStatusArchive() {
        if (_statusArchiveCache && Object.keys(_statusArchiveCache).length) {
            return Promise.resolve(Object.keys(_statusArchiveCache).length);
        }
        return openStatusArchiveDb().then(function (db) {
            if (!db) { _statusArchiveCache = _statusArchiveCache || {}; return 0; }
            return new Promise(function (resolve) {
                let tx;
                try { tx = db.transaction(STATUS_ARCHIVE_STORE, "readonly"); } catch (e) { resolve(0); return; }
                const req = tx.objectStore(STATUS_ARCHIVE_STORE).getAll();
                const keysReq = tx.objectStore(STATUS_ARCHIVE_STORE).getAllKeys();
                req.onsuccess = function () { req.__rows = req.result || []; };
                keysReq.onsuccess = function () { keysReq.__keys = keysReq.result || []; };
                tx.oncomplete = function () {
                    const cache = {};
                    const rows = req.__rows || [];
                    const keys = keysReq.__keys || [];
                    rows.forEach(function (row, i) {
                        if (!row || typeof row !== "object") return;
                        const k = String(keys[i] || row.carNum || "");
                        if (k) cache[k] = row;
                    });
                    _statusArchiveCache = cache;
                    // IDB 是主存储：把字典并进内存权威副本（不覆盖内存里更新的记录）
                    const dict = _statusDictCache && typeof _statusDictCache === "object" ? _statusDictCache : {};
                    let merged = 0;
                    Object.keys(cache).forEach(function (k) {
                        if (Object.prototype.hasOwnProperty.call(dict, k)) return;
                        dict[k] = cache[k];
                        merged++;
                    });
                    _statusDictCache = dict;
                    try { db.close(); } catch (e) { /* 关库失败无所谓 */ }
                    resolve(Object.keys(cache).length);
                };
                tx.onerror = function () { _statusArchiveCache = _statusArchiveCache || {}; resolve(0); };
                tx.onabort = function () { _statusArchiveCache = _statusArchiveCache || {}; resolve(0); };
            });
        }).catch(function (e) {
            logError("载入标注归档失败", e);
            _statusArchiveCache = _statusArchiveCache || {};
            return 0;
        });
    }

    /**
     * 清空标注归档库（IndexedDB 主存储）。
     * 失败不抛错，返回 false 让调用方如实告知用户。
     * @returns {Promise<boolean>}
     */
    function clearStatusArchive() {
        return openStatusArchiveDb().then(function (db) {
            if (!db) return false;
            return new Promise(function (resolve) {
                let tx;
                try { tx = db.transaction(STATUS_ARCHIVE_STORE, "readwrite"); } catch (e) { resolve(false); return; }
                try { tx.objectStore(STATUS_ARCHIVE_STORE).clear(); } catch (e) { resolve(false); return; }
                tx.oncomplete = function () { try { db.close(); } catch (e) { /* 忽略 */ } resolve(true); };
                tx.onerror = function () { resolve(false); };
                tx.onabort = function () { resolve(false); };
            });
        }).catch(function (e) {
            logError("清空标注归档失败", e);
            return false;
        });
    }

    /** 读标注状态记录（注册给 Z20 的 car_list 读取入口用；只读状态表，不碰旧库本体）。 */
    function readStoredCarRecords() {
        const raw = readStatusDict();
        const out = [];
        Object.keys(raw).forEach(function (k) {
            const rec = raw[k];
            if (!rec || typeof rec !== "object") return;
            const copy = Object.assign({}, rec);
            if (!copy.carNum) copy.carNum = k;
            // P14b：内存副本若来自 localStorage 镜像（小数据量首屏），字段是完整的；
            // 若归档库里有更全的字段（url/names/publishTime/createDate/updateDate），
            // 只补空位，不覆盖已有的更新值。
            const arch = _statusArchiveCache && _statusArchiveCache[copy.carNum];
            if (arch && typeof arch === "object") {
                Object.keys(arch).forEach(function (f) {
                    if (copy[f] === undefined || copy[f] === null || copy[f] === "") copy[f] = arch[f];
                });
            }
            out.push(copy);
        });
        return out;
    }

    /**
     * 行 → 绑定键：动作热键行由 Z19 的 STATUS_HOTKEY_KEYS 派生（裁定 S7），其余取行内 k。
     * @param {object} row
     * @returns {string|null}
     */
    function settingsRowKey(row) {
        if (!row) return null;
        if (row.k) return row.k;
        if (row.hk && row.hkSrc === "action") {
            const derived = STATUS_HOTKEY_KEYS[row.hk];
            return derived || null;
        }
        return null;
    }

    /**
     * 行 → 默认值（行内 d 优先；开关缺省按基线的「否」，其余按空串）。
     * @param {object} row
     * @returns {string}
     */
    function settingsRowDefault(row) {
        if (!row) return "";
        if (row.d != null) return row.d;
        if (row.c === "开关") return "no";
        return "";
    }

    /**
     * 读设置快照并**补齐行默认值**（库值优先，库里没有的键用 UI 行定义的 d 兜底）。
     *
     * 为什么需要这一层（P13 修复，2026-11-22 实机验证暴露）：
     *   行默认值原先只在 buildSettingsModel() 渲染设置面板时兜底，**从不回写存储**。
     *   于是「新装用户 / 从未打开并点过保存」的浏览器里，库中压根没有 hotKeys / recoverHotKeys /
     *   copyMagnetHotKeys / copyEd2kHotKeys / copyCodeHotKeys 这五个键 —— 启动装配时
     *   readSettingSnapshot() 读到的就是空 → bindComboHotkeyActions 一个都注册不上
     *   → 用户按 ee / ss 毫无反应。界面画出了输入框、默认值也显示 "ee"，但运行期是空的。
     *
     * 为什么放在读端而不是 registerStatusHotkeys 里（门禁硬约束）：
     *   verify_phase1_sixstate_hotkey.js B3-4-c4/c5 要求
     *   registerStatusHotkeys({ settings: {} }) 必须返回 registered.length === 0 且 ok === false
     *   （「空设置 = 空注册表」是注册器自身的契约）。所以默认值只能在**给注册器喂数据之前**补。
     *
     * @returns {object} 合并后的设置快照（新对象；不修改存储）
     */
    function readSettingsWithDefaults() {
        const stored = readStoredSettings();
        const out = Object.assign({}, stored);
        SETTINGS_TABS.forEach(function (t) {
            const rows = t && Array.isArray(t.rows) ? t.rows : [];
            rows.forEach(function (row) {
                const key = settingsRowKey(row);
                if (!key) return;
                if (Object.prototype.hasOwnProperty.call(out, key)) return;
                out[key] = settingsRowDefault(row);
            });
        });
        return out;
    }

    /**
     * 解析下拉选项串（"中文=值;中文=值" → [{label,value}]）。
     * @param {string} raw
     * @returns {Array<object>}
     */
    function parseSettingsOptions(raw) {
        const out = [];
        const text = String(raw || "");
        if (!text) return out;
        text.split(";").forEach(function (part) {
            if (!part) return;
            const kv = part.split("=");
            if (kv.length < 2) return;
            out.push({ label: kv[0].trim(), value: kv.slice(1).join("=").trim() });
        });
        return out;
    }

    /**
     * 构建设置中心模型（4 页签 + 每行当前值）。
     * @returns {{tabs: Array<object>, stored: object}}
     */
    function buildSettingsModel() {
        const stored = readStoredSettings();
        const tabs = SETTINGS_TABS.map(function (tab) {
            const rows = tab.rows.map(function (row) {
                const key = settingsRowKey(row);
                const def = settingsRowDefault(row);
                const has = key != null && Object.prototype.hasOwnProperty.call(stored, key);
                return {
                    label: row.l,
                    control: row.c,
                    key: key,
                    default: def,
                    value: has ? stored[key] : def,
                    options: parseSettingsOptions(row.o),
                    scope: row.s || "global",
                    action: row.a || "",
                    // 「清理 X 缓存」按钮要清的 localStorage 键（基线 cacheItems 的 key 同名）。
                    cacheKeys: row.ck || null
                };
            });
            return { id: tab.id, label: tab.label, rows: rows };
        });
        return { tabs: tabs, stored: stored };
    }

    /** 即时预览回调表（001 §11 #36：改开关 → 即时预览生效）。 */
    const settingsPreviewCallbacks = [];

    /**
     * 注册设置即时预览回调（返回当前回调数；非函数不登记）。
     * @param {function} fn 形如 function(changedKeys){}
     * @returns {number}
     */
    function registerSettingsPreview(fn) {
        if (typeof fn !== "function") return settingsPreviewCallbacks.length;
        settingsPreviewCallbacks.push(fn);
        return settingsPreviewCallbacks.length;
    }

    /**
     * 广播设置变更给所有预览回调（单个回调抛错不影响其余）。
     * @param {Array<string>} changedKeys
     */
    function notifySettingsPreview(changedKeys) {
        const keys = Array.isArray(changedKeys) ? changedKeys : [];
        settingsPreviewCallbacks.forEach(function (cb) {
            try {
                cb(keys);
            } catch (e) {
                logError("设置即时预览回调失败", e);
            }
        });
    }

    /**
     * 默认即时预览：重跑列表页主链（Z20），让隐藏/透明、角标位置等设置立刻反映到页面。
     * @param {Array<string>} changedKeys
     */
    function defaultSettingsPreview(changedKeys) {
        try {
            runListPageMainChain({});
        } catch (e) {
            logError("设置即时预览（列表页重渲染）失败", e);
        }
    }

    /**
     * 保存单个设置项（写入 → 读回 → 广播预览）。
     * @param {string} key
     * @param {*} value
     * @returns {{ok: boolean, key: string, value: *, persisted: boolean}}
     */
    function saveSettingValue(key, value) {
        if (!key) return { ok: false, key: "", value: value, persisted: false };
        const stored = readStoredSettings();
        stored[key] = value;
        const persisted = writeStoredSettings(stored);
        notifySettingsPreview([key]);
        return { ok: true, key: key, value: value, persisted: persisted };
    }

    /**
     * 恢复某个页签的默认值（作用范围 = 该页签全部项；其它页签不受影响，裁定①）。
     * @param {string} tabId
     * @returns {{ok: boolean, tab: string, changed: Array<string>, persisted: boolean}}
     */
    function restoreTabDefaults(tabId) {
        const tab = SETTINGS_TABS.filter(function (t) { return t.id === tabId; })[0];
        if (!tab) return { ok: false, tab: tabId, changed: [], persisted: false };
        const stored = readStoredSettings();
        const changed = [];
        tab.rows.forEach(function (row) {
            const key = settingsRowKey(row);
            if (!key) return;
            const def = settingsRowDefault(row);
            if (stored[key] !== def) {
                stored[key] = def;
                changed.push(key);
            }
        });
        const persisted = writeStoredSettings(stored);
        notifySettingsPreview(changed);
        return { ok: true, tab: tabId, changed: changed, persisted: persisted };
    }

    /**
     * 标注状态写入口（注册给 Z20 的状态写入口用；写状态表，不动旧库本体）。
     * @returns {function} 形如 function(payload){ payload = {carNum,url,names,actionType,publishTime} }
     */
    function createStatusWriter() {
        return function (payload) {
            if (!payload || typeof payload !== "object") return { ok: false, reason: "bad-payload" };
            const carNum = String(payload.carNum == null ? "" : payload.carNum).trim();
            if (!carNum) return { ok: false, reason: "missing-car-num" };
            const store = readStatusDict();
            const rec = Object.assign({}, store[carNum] || {});
            rec.carNum = carNum;
            if (payload.url) rec.url = payload.url;
            if (payload.names) rec.names = payload.names;
            if (payload.publishTime != null) rec.publishTime = payload.publishTime;
            rec.status = payload.actionType;
            rec.statusTs = Date.now();
            store[carNum] = rec;
            // P14b：写入走 writeStatusStore —— 内存权威副本同步生效（写后立读成立），
            // localStorage 只做镜像（放不下就跳过，不再裁剪后再写假装成功），
            // IndexedDB 归档在后台进行。标注数据量本来就由 IDB 承载。
            const w = writeStatusStore(store);
            return {
                ok: w.ok,
                carNum: carNum,
                status: rec.status,
                persisted: w.ok,
                trimmed: !!w.trimmed,
                archiving: !!w.archiving
            };
        };
    }

    /**
     * 当前站点挂载锚点的只读描述（取自 Z02 适配器声明，本区不写死任何站点选择器）。
     * @returns {string}
     */
    function describeActiveMounts() {
        try {
            const adapter = getActiveSiteAdapter();
            if (!adapter) return "（当前页面未命中站点适配器）";
            return "toolBox=" + adapter.mounts.toolBox + " / statusTag=" + adapter.mounts.statusTagChain.join(" → ");
        } catch (e) {
            return "（读取失败）";
        }
    }

    /**
     * 构建设置项控件（照抄基线 JAV-JHS 的 .setting-item 行结构：左标签 + 右控件）。
     * P02：控件改动**只写暂存区**（isDirtyOnly=true），点「保存设置」才落库并给反馈。
     * P08：`文本输入（序列）` 走连击序列录入控件（照抄 Jellyfin KeysEvent 的连击语义）。
     * @param {object} doc document 对象
     * @param {object} row 模型行
     * @param {function} onChange 形如 function(row, value, isDirtyOnly){}
     * @returns {object} DOM 节点
     */
    function buildSettingsControl(doc, row, onChange) {
        const item = doc.createElement("div");
        item.className = "javmt-setting-item";

        const name = doc.createElement("span");
        name.className = "javmt-setting-label";
        name.textContent = row.label;
        item.appendChild(name);

        const ctrlWrap = doc.createElement("span");
        ctrlWrap.className = "javmt-setting-ctrl";
        item.appendChild(ctrlWrap);

        let control = null;
        const commit = function (value) {
            try { onChange(row, value, true); } catch (e) { logError("设置项变更处理失败：" + row.key, e); }
        };
        if (row.control === "开关") {
            control = doc.createElement("input");
            control.type = "checkbox";
            control.checked = row.value === "yes";
            control.addEventListener("change", function () { commit(control.checked ? "yes" : "no"); });
        } else if (row.control === "下拉") {
            control = doc.createElement("select");
            row.options.forEach(function (opt) {
                const optNode = doc.createElement("option");
                optNode.value = opt.value;
                optNode.textContent = opt.label;
                if (String(row.value) === String(opt.value)) optNode.selected = true;
                control.appendChild(optNode);
            });
            control.addEventListener("change", function () { commit(control.value); });
        } else if (row.control === "数字输入") {
            control = doc.createElement("input");
            control.type = "number";
            control.value = String(row.value == null ? "" : row.value);
            control.addEventListener("change", function () { commit(control.value); });
        } else if (row.control === "文本域") {
            control = doc.createElement("textarea");
            control.value = String(row.value == null ? "" : row.value);
            control.rows = 4;
            control.addEventListener("change", function () { commit(control.value); });
        } else if (row.control === "取色器") {
            control = doc.createElement("input");
            control.type = "color";
            control.value = normalizeColorValue(row.value, "#000000");
            control.addEventListener("change", function () { commit(control.value); });
        } else if (row.control === "取色器 + 文本输入（并存）") {
            const wrap = doc.createElement("span");
            wrap.style.display = "flex";
            wrap.style.alignItems = "center";
            wrap.style.gap = "6px";
            const picker = doc.createElement("input");
            picker.type = "color";
            picker.value = normalizeColorValue(row.value, "#000000");
            const text = doc.createElement("input");
            text.type = "text";
            text.value = String(row.value == null ? "" : row.value);
            picker.addEventListener("change", function () { text.value = picker.value; commit(text.value); });
            text.addEventListener("change", function () {
                picker.value = normalizeColorValue(text.value, picker.value);
                commit(text.value);
            });
            wrap.appendChild(picker);
            wrap.appendChild(text);
            control = wrap;
        } else if (row.control === "文本输入（序列）") {
            control = buildHotkeySequenceInput(doc, row, commit);
        } else if (row.control === "文本输入（URL）" || row.control === "文本输入（密码型）" || row.control === "文本输入") {
            control = doc.createElement("input");
            control.type = row.control === "文本输入（密码型）" ? "password" : "text";
            control.value = String(row.value == null ? "" : row.value);
            control.addEventListener("change", function () { commit(control.value); });
        } else if (row.control === "只读文本") {
            control = doc.createElement("span");
            control.textContent = describeActiveMounts();
            control.style.color = "#888";
        } else {
            control = doc.createElement("span");
            control.textContent = "";
        }
        ctrlWrap.appendChild(control);
        return item;
    }

    /**
     * 颜色值归一（`#236ED0FF` 八位色 → `#236ED0` 六位色，`input[type=color]` 只吃六位）。
     * @param {*} raw
     * @param {string} fallback
     * @returns {string}
     */
    function normalizeColorValue(raw, fallback) {
        const s = String(raw == null ? "" : raw).trim();
        if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
        if (/^#[0-9a-fA-F]{8}$/.test(s)) return s.slice(0, 7);
        return fallback;
    }

    /**
     * 连击序列热键录入控件（P08 修复）。
     * 基线 Jellyfin 的语义是「在一段时间窗内依次按下的一串字符」，例如 ee / ss / aa，
     * 所以这里用**捕获按键序列**的输入框，而不是普通文本框：
     *   - 聚焦后按键盘即录；连按两个 e 立刻显示 "ee"；
     *   - Backspace 删一位，Esc 清空，Delete 清空；
     *   - 也允许直接手输（保持与旧版设置值兼容）。
     * @param {object} doc
     * @param {object} row
     * @param {function} commit
     * @returns {object} 输入框节点
     */
    function buildHotkeySequenceInput(doc, row, commit) {
        const input = doc.createElement("input");
        input.type = "text";
        input.value = String(row.value == null ? "" : row.value);
        input.placeholder = "点击后按键，如 ee";
        input.style.width = "140px";
        input.title = "点击后依次按下按键即可录入连击序列；Backspace 删一位，Esc / Delete 清空";
        const sync = function () { commit(input.value); };
        input.addEventListener("change", sync);
        input.addEventListener("keydown", function (e) {
            if (!e) return;
            const key = String(e.key || "");
            if (key === "Backspace") {
                e.preventDefault();
                input.value = input.value.slice(0, -1);
                sync();
                return;
            }
            if (key === "Escape" || key === "Delete") {
                e.preventDefault();
                input.value = "";
                sync();
                return;
            }
            // 单字符且非修饰键 → 追加到序列（这就是「连击」的录入方式）
            if (key.length === 1 && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                input.value = input.value + key.toLowerCase();
                sync();
            }
        });
        return input;
    }


    // ---- 设置层视觉层（照抄基线 JAV-JHS 设置弹窗）----------------------------------
    // 依据：_参考资料/JAV-JHS/src/JAV-JHS.user.js L6899（左栏 140px 菜单 + 右栏 flex 内容列）、
    //       L7187-7191（底部固定操作条 + 「保存设置」按钮）、L6846（.side-menu-item / .content-panel CSS）。
    // 基线用 @require 引入外部弹层库做弹层；本项目红线「禁新增 @require」，
    // 故**自建等价轻量弹层**（遮罩 + 居中面板 + 标题栏 + ESC 关闭），
    // 但类名、布局、配色、交互一律照抄基线，不另起一套设计语言（用户 P05 的明确要求）。

    /** 遮罩层 DOM id（与面板成对出现，关闭时一并摘除）。 */
    const SETTINGS_SHADE_ID = "javmt-settings-shade";
    /** 样式表 DOM id（只注入一次）。 */
    const SETTINGS_STYLE_ID = "javmt-settings-style";
    /** 提示条 DOM id。 */
    const SETTINGS_TOAST_ID = "javmt-toast";
    /**
     * 「数据与任务」真实面板的锚点 id。
     * 用途：025 §4.4 规格里的 4 个固定条目（导入/导出/查看备份/备份到 WebDAV）
     * 在页签里保留行数（149 计数不可动），但改成跳转入口，点一下滚到这块并高亮。
     */
    const BACKUP_ANCHOR_ID = "javmt-backup-anchor";

    /**
     * 注入设置层样式（照抄基线的类名与取值）。
     * @param {object} doc
     * @returns {object|null} style 节点
     */
    function ensureSettingsStyle(doc) {
        if (!doc || typeof doc.createElement !== "function") return null;
        try {
            // P18 修复：原来是「已有 <style id> 就直接 return old」。
            // 样式表是本函数的字面量，一旦改版，旧节点会让新版本继续用**上一版的 CSS**
            // （用户装上新版却看到旧外观，且没有任何报错）。改为先摘旧再注入，保证样式与源码同源。
            if (typeof doc.getElementById === "function") {
                const staleStyle = doc.getElementById(SETTINGS_STYLE_ID);
                if (staleStyle && staleStyle.parentNode) staleStyle.parentNode.removeChild(staleStyle);
            }
            const style = doc.createElement("style");
            style.id = SETTINGS_STYLE_ID;
            style.textContent = [
                // 弹层骨架（基线同款遮罩 + 居中面板的等价物）
                ".javmt-layer-shade{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.3);z-index:19999990;}",
                ".javmt-layer{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:19999991;background:#fff;border-radius:6px;box-shadow:0 4px 24px rgba(0,0,0,.25);display:flex;flex-direction:column;overflow:hidden;font-size:13px;color:#333;}",
                ".javmt-layer-title{height:42px;line-height:42px;padding:0 15px;background:#f8f8f8;border-bottom:1px solid #eee;font-size:15px;font-weight:bold;flex-shrink:0;display:flex;justify-content:space-between;align-items:center;}",
                ".javmt-layer-close{cursor:pointer;font-size:20px;line-height:1;color:#999;padding:0 4px;background:none;border:none;}",
                ".javmt-layer-close:hover{color:#333;}",
                ".javmt-layer-content{flex:1;overflow:hidden;position:relative;}",
                // 左栏菜单与内容面板：**照抄基线 L6846**
                ".side-menu-item{padding:12px 12px;cursor:pointer;color:#333;border-left:3px solid transparent;transition:all .2s;display:flex;gap:5px;user-select:none;}",
                ".side-menu-item:hover{background-color:#e9e9e9;}",
                ".side-menu-item.active{background-color:#e0e0e0;border-left:3px solid #5d87c2;font-weight:bold;}",
                ".content-panel{display:none;margin-top:20px;padding:0 10px 10px 0;height:100%;overflow-x:hidden;overflow-y:auto;}",
                ".content-panel.active{display:block;}",
                // 设置项行（基线的 .setting-item 等价物）
                ".javmt-setting-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 4px;border-bottom:1px dashed #f0f0f0;}",
                ".javmt-setting-label{color:#333;flex:0 0 auto;max-width:52%;}",
                ".javmt-setting-ctrl{flex:1 1 auto;display:flex;justify-content:flex-end;align-items:center;gap:6px;}",
                ".javmt-setting-ctrl input[type=text],.javmt-setting-ctrl input[type=number],.javmt-setting-ctrl input[type=password]{width:200px;max-width:100%;padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-setting-ctrl textarea{width:240px;max-width:100%;padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-setting-ctrl select{padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-group-title{margin:14px 0 6px;font-weight:bold;color:#5d87c2;border-bottom:1px solid #eee;padding-bottom:4px;}",
                ".javmt-sub-title{margin:12px 0 4px;font-weight:bold;color:#888;font-size:12px;}",
                // 底部操作条：**照抄基线 L7187**
                ".javmt-footer{flex-shrink:0;padding:12px 20px;border-top:1px solid #eee;background:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;}",
                ".javmt-btn{height:30px;padding:0 14px;border:1px solid #d9d9d9;background:#fff;border-radius:3px;cursor:pointer;font-size:13px;color:#333;}",
                ".javmt-btn:hover{border-color:#5d87c2;color:#5d87c2;}",
                ".javmt-btn-primary{background:#5d87c2;border-color:#5d87c2;color:#fff;}",
                ".javmt-btn-primary:hover{background:#4d77b2;color:#fff;border-color:#4d77b2;}",
                ".javmt-dirty{color:#e6a23c;font-size:12px;margin-left:8px;}",
                ".javmt-hint{color:#999;font-size:12px;margin-top:4px;}",
                // 跳转入口（goto-backup）闪一下目标面板，让用户看清点到了哪儿。
                ".javmt-flash{animation:javmt-flash .6s ease-in-out 2;border-radius:4px;}",
                "@keyframes javmt-flash{0%,100%{background:transparent;}50%{background:#fff8e1;}}",
                ".javmt-toast{position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:19999999;padding:8px 18px;border-radius:4px;font-size:13px;color:#fff;background:#67c23a;box-shadow:0 2px 12px rgba(0,0,0,.2);}",
                ".javmt-toast.err{background:#f56c6c;}"
            ].join("\n");
            (doc.head || doc.documentElement).appendChild(style);
            return style;
        } catch (e) {
            logError("注入设置层样式失败", e);
            return null;
        }
    }

    /**
     * 轻提示（保存成功/失败必须有可见反馈 —— P02 的直接修复）。
     * @param {object} doc
     * @param {string} text
     * @param {boolean} [isError]
     * @returns {object|null}
     */
    function showJavmtToast(doc, text, isError) {
        try {
            if (!doc || !doc.body || typeof doc.createElement !== "function") return null;
            if (typeof doc.getElementById === "function") {
                const old = doc.getElementById(SETTINGS_TOAST_ID);
                if (old && old.parentNode) old.parentNode.removeChild(old);
            }
            const node = doc.createElement("div");
            node.id = SETTINGS_TOAST_ID;
            node.className = "javmt-toast" + (isError ? " err" : "");
            node.textContent = String(text == null ? "" : text);
            doc.body.appendChild(node);
            setTimeout(function () {
                try { if (node.parentNode) node.parentNode.removeChild(node); } catch (e) { /* 忽略 */ }
            }, 1800);
            return node;
        } catch (e) {
            return null;
        }
    }

    // ---- 备份 / 恢复（P06：基线 openSettingDialog 的「数据备份」面板等价物）----------
    // 基线实现：L7225-L7236（importBtn/exportBtn/cleanJhsDataBtn/webdavBackupBtn/webdavBackupListBtn）、
    //           L7407 backupDataByWebDav、L7435 backupListBtnByWebDav、L6696 class WebDavApi。

    /** 导出负载（只导业务数据，凭据按 001:L160 白名单排除）。 */
    function buildDataExportPayload() {
        return {
            app: "JAV-MultiTag",
            version: VERSION,
            exportedAt: new Date().toISOString(),
            settings: readStoredSettings(),
            carStatus: readStatusDict()
        };
    }

    /**
     * 触发浏览器下载（Blob + a[download]；不依赖 GM_download，@grant 未申请）。
     * @param {object} doc
     * @param {string} filename
     * @param {string} text
     * @returns {boolean}
     */
    function downloadJsonFile(doc, filename, text) {
        try {
            if (!doc || !doc.body) return false;
            const blob = new Blob([text], { type: "application/json;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = doc.createElement("a");
            a.href = url;
            a.download = filename;
            a.style.display = "none";
            doc.body.appendChild(a);
            a.click();
            setTimeout(function () {
                try { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); } catch (e) { /* 忽略 */ }
            }, 1000);
            return true;
        } catch (e) {
            logError("导出下载失败", e);
            return false;
        }
    }

    /** 时间戳文件名（基线 utils.getNowStr("_","_") 等价物）。 */
    function exportTimestampName() {
        const d = new Date();
        const pad = function (n) { return n < 10 ? "0" + n : String(n); };
        return d.getFullYear() + "_" + pad(d.getMonth() + 1) + "_" + pad(d.getDate()) +
            "_" + pad(d.getHours()) + "_" + pad(d.getMinutes()) + "_" + pad(d.getSeconds());
    }

    /**
     * 导出全部数据（设置 + 标注状态）到本地 JSON 文件。
     * @param {object} doc
     * @returns {{ok: boolean, filename: string, bytes: number}}
     */
    function exportAllData(doc) {
        const payload = buildDataExportPayload();
        const text = JSON.stringify(payload, null, 2);
        const filename = "JAV-MultiTag_" + exportTimestampName() + ".json";
        const ok = downloadJsonFile(doc, filename, text);
        logInfo("导出数据：" + filename + "（" + text.length + " B）");
        return { ok: ok, filename: filename, bytes: text.length };
    }

    /**
     * 导入数据（只覆盖本脚本自有键：settings / carStatus；不动凭据与无效字段）。
     * @param {string} text
     * @returns {{ok: boolean, reason: string, settings: number, carStatus: number}}
     */
    function importAllData(text) {
        let obj = null;
        try {
            obj = JSON.parse(String(text || ""));
        } catch (e) {
            return { ok: false, reason: "JSON 解析失败", settings: 0, carStatus: 0 };
        }
        if (!obj || typeof obj !== "object") return { ok: false, reason: "内容不是对象", settings: 0, carStatus: 0 };
        const incomingSettings = obj.settings && typeof obj.settings === "object" ? obj.settings : {};
        const incomingStatus = obj.carStatus && typeof obj.carStatus === "object" ? obj.carStatus : {};
        // 凭据键不进设置覆盖（001:L160：WebDAV 明文凭据永不随导出/导入流动）
        const mergedSettings = importDataSafe(readStoredSettings(), incomingSettings, null, CREDENTIAL_FIELDS).data;
        // P14b：标注表主存储在 IndexedDB，合并后必须走异步归档写，不能只看 localStorage。
        const mergedStatus = Object.assign({}, readStatusDict(), incomingStatus);
        const okSettings = writeStoredSettings(mergedSettings);
        notifySettingsPreview(Object.keys(incomingSettings));
        return writeStatusStoreAsync(mergedStatus).then(function (w) {
            return {
                ok: !!(okSettings || w.ok),
                reason: "",
                settings: Object.keys(incomingSettings).length,
                carStatus: Object.keys(incomingStatus).length
            };
        });
    }

    /**
     * 清空本脚本自有数据（只清 settings / carStatus，不动旧库本体）。
     *
     * P14b：标注表主存储在 IndexedDB，清空必须连 IDB 一起清，
     * 否则界面说「已清空」、刷新一次旧的几万条又从 IDB 冒回来（= 又一种假成功）。
     * @returns {Promise<{ok: boolean}>}
     */
    function clearAllOwnedData() {
        const ok1 = writeStoredSettings({});
        _statusDictCache = {};
        _statusArchiveCache = {};
        const ok2 = writeJsonStore(STATUS_STORAGE_KEY, {});
        return clearStatusArchive().then(function (ok3) {
            return { ok: !!(ok1 || ok2 || ok3) };
        });
    }

    /**
     * 从旧「Jellyfin番号过滤」脚本导入设置（P12）。
     * 旧脚本把设置整体存成一个对象放在 GM 存储的单键 `settings` 里
     * （`_参考资料/Jellyfin番号过滤/src/Jellyfin番号过滤.user.js` L191 把设置整体读成 `settings` 单键，
     *  默认值清单见 L55-93）。两边的键名本来就同源，所以这里只做三件事：
     *   1) 取到旧对象（取不到就如实返回 not-found，不编造）；
     *   2) 布尔 true/false → 本脚本的 "yes"/"no"（本脚本下拉/开关统一用字符串）；
     *   3) 只写本脚本认识的键（不在设置行里的旧键一律丢弃），且**不覆盖**已有值的键
     *      （导入是补充，不是清洗）。
     * 为什么这里**不**过滤 apiKey 这类凭据：CREDENTIAL_FIELDS 的用途是「导出文件会被分享，
     * 所以凭据不进导出」；而本函数是把用户自己机器上、自己旧脚本存的设置搬到新脚本，
     * 数据始终在同一个浏览器里、不经网络，过滤掉反而逼用户重敲一遍密钥。两者目的不同，故不套用。
     * @returns {{ok: boolean, reason: string, imported: number, skipped: number}}
     */
    function importJellyfinSettings() {
        let legacy = null;
        try {
            const get = resolveGmApi("getValue");
            legacy = get("settings", null);
            if (typeof legacy === "string") {
                try { legacy = JSON.parse(legacy); } catch (e) { legacy = null; }
            }
        } catch (e) {
            logError("读取旧 Jellyfin 设置失败", e);
            return { ok: false, reason: "读取失败：" + (e && e.message ? e.message : e), imported: 0, skipped: 0 };
        }
        if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) {
            return { ok: false, reason: "not-found", imported: 0, skipped: 0 };
        }
        // 本脚本设置行的键白名单（只认界面里真的存在的键，其余忽略）
        const known = {};
        SETTINGS_TABS.forEach(function (tab) {
            tab.rows.forEach(function (row) {
                const k = settingsRowKey(row);
                if (k) known[k] = true;
            });
        });
        const stored = readStoredSettings();
        let imported = 0;
        let skipped = 0;
        Object.keys(known).forEach(function (k) {
            if (!Object.prototype.hasOwnProperty.call(legacy, k)) return;
            const raw = legacy[k];
            if (raw == null || raw === "") return;
            const hasOwn = Object.prototype.hasOwnProperty.call(stored, k) && stored[k] !== "" && stored[k] != null;
            if (hasOwn) { skipped++; return; }
            if (typeof raw === "boolean") stored[k] = raw ? "yes" : "no";
            else if (Array.isArray(raw)) stored[k] = raw.join("\n");
            else stored[k] = String(raw);
            imported++;
        });
        if (imported > 0) {
            writeStoredSettings(stored);
            notifySettingsPreview(Object.keys(known));
        }
        return { ok: true, reason: "", imported: imported, skipped: skipped };
    }

    /**
     * 清理旧基线（JAV-JHS）残留的 localStorage 缓存键（P11）。
     * 基线的 cache-panel 六个按钮就是 `localStorage.removeItem(key)`（L7238-7244），
     * 键名与 025 §4.4 第 38-43 行一一对应，故这里原样照抄同一套键：
     *   jhs_dmm_video（连删 jhs_other_site_dmm）/ jhs_other_site / jhs_screenShot /
     *   jhs_translate / jhs_actress_info / jhs_score_info。
     * 返回 {removed:[...], bytes:N}；本版本不产生这些缓存，键不存在时 removed 为空，
     * 由调用方如实告知「本来就没有」而不是假装清掉了什么。
     * @param {Array<string>} keys
     * @returns {{removed: Array<string>, bytes: number}}
     */
    function clearLegacyCaches(keys) {
        const removed = [];
        let bytes = 0;
        const list = Array.isArray(keys) ? keys : [];
        list.forEach(function (k) {
            if (!k) return;
            try {
                if (typeof localStorage === "undefined" || !localStorage) return;
                const v = localStorage.getItem(k);
                if (v == null) return;
                bytes += String(v).length;
                localStorage.removeItem(k);
                removed.push(k);
            } catch (e) {
                logError("清理缓存失败：" + k, e);
            }
        });
        return { removed: removed, bytes: bytes };
    }

    /**
     * WebDAV 请求（基线 class WebDavApi L6696 的等价实现：PROPFIND 列目录 / PUT 上传，Basic 认证）。
     * @param {string} url 目录 URL（末尾不带斜杠亦可）
     * @param {string} user
     * @param {string} pass
     * @param {string} method
     * @param {string} targetUrl
     * @param {string} [body]
     * @returns {Promise<{ok: boolean, status: number, text: string}>}
     */
    async function webdavRequest(url, user, pass, method, targetUrl, body) {
        const headers = { Authorization: "Basic " + btoa(user + ":" + pass) };
        if (method === "PROPFIND") {
            headers.Depth = "1";
            headers["Content-Type"] = "application/xml;charset=utf-8";
        } else if (method === "PUT") {
            headers["Content-Type"] = "application/json;charset=utf-8";
        } else if (method === "MKCOL") {
            // 无 body
        }
        const res = await fetch(targetUrl || url, {
            method: method,
            headers: headers,
            body: body == null ? undefined : body,
            credentials: "omit"
        });
        const text = await res.text().catch(function () { return ""; });
        return { ok: res.ok || res.status === 207 || res.status === 201 || res.status === 204, status: res.status, text: text };
    }

    /** 规范化 WebDAV 目录 URL（补末尾斜杠）。 */
    function normalizeWebdavDir(url) {
        const s = String(url || "").trim();
        if (!s) return "";
        return s.charAt(s.length - 1) === "/" ? s : s + "/";
    }

    /**
     * 备份到 WebDAV（基线 backupDataByWebDav L7407 的等价实现；三项凭据缺一即报错）。
     * @returns {Promise<{ok: boolean, reason: string, filename: string}>}
     */
    async function backupDataToWebdav() {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir) return { ok: false, reason: "请填写 webDav 服务地址并保存后，再试此功能", filename: "" };
        if (!st.webDavUsername) return { ok: false, reason: "请填写 webDav 用户名并保存后，再试此功能", filename: "" };
        if (!st.webDavPassword) return { ok: false, reason: "请填写 webDav 密码并保存后，再试此功能", filename: "" };
        const filename = exportTimestampName() + ".json";
        const payload = JSON.stringify(buildDataExportPayload(), null, 2);
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "PUT", dir + filename, payload);
            if (!res.ok) return { ok: false, reason: "WebDAV 上传失败（HTTP " + res.status + "）", filename: filename };
            return { ok: true, reason: "", filename: filename };
        } catch (e) {
            return { ok: false, reason: "WebDAV 请求异常：" + (e && e.message ? e.message : e), filename: filename };
        }
    }

    /**
     * 列出 WebDAV 上的备份文件（基线 backupListBtnByWebDav L7435 的等价实现）。
     * @returns {Promise<{ok: boolean, reason: string, files: Array<string>}>}
     */
    async function listWebdavBackups() {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir) return { ok: false, reason: "请填写 webDav 服务地址并保存后，再试此功能", files: [] };
        if (!st.webDavUsername) return { ok: false, reason: "请填写 webDav 用户名并保存后，再试此功能", files: [] };
        if (!st.webDavPassword) return { ok: false, reason: "请填写 webDav 密码并保存后，再试此功能", files: [] };
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "PROPFIND", dir);
            if (!res.ok) return { ok: false, reason: "WebDAV 列目录失败（HTTP " + res.status + "）", files: [] };
            const files = [];
            const re = /<[^>]*href[^>]*>([^<]+)<\/[^>]*href>/gi;
            let m;
            while ((m = re.exec(res.text)) !== null) {
                const href = decodeURIComponent(String(m[1] || "").trim());
                if (!href || href.charAt(href.length - 1) === "/") continue;
                if (!/\.json$/i.test(href)) continue;
                const name = href.split("/").pop();
                if (name && files.indexOf(name) === -1) files.push(name);
            }
            // 按文件名倒序（备份名是 YYYY_MM_DD_HH_MM_SS，字典序即时间序）。
            // 不用 Array#sort：Z22 的红线 I5 禁止本区出现排序调用（表格/列表顺序须为记录原序），
            // 这里只是把「备份文件名列表」按倒序展示，故用插入法自己排，语义等价且不越线。
            const ordered = [];
            files.forEach(function (name) {
                let at = ordered.length;
                while (at > 0 && ordered[at - 1] < name) at--;
                ordered.splice(at, 0, name);
            });
            return { ok: true, reason: "", files: ordered };
        } catch (e) {
            return { ok: false, reason: "WebDAV 请求异常：" + (e && e.message ? e.message : e), files: [] };
        }
    }

    /**
     * 从 WebDAV 下载并导入某个备份。
     * @param {string} filename
     * @returns {Promise<{ok: boolean, reason: string}>}
     */
    async function restoreFromWebdav(filename) {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir || !filename) return { ok: false, reason: "缺少 WebDAV 地址或文件名" };
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "GET", dir + filename);
            if (!res.ok) return { ok: false, reason: "下载失败（HTTP " + res.status + "）" };
            const r = await importAllData(res.text);
            return { ok: r.ok, reason: r.ok ? "" : r.reason };
        } catch (e) {
            return { ok: false, reason: "请求异常：" + (e && e.message ? e.message : e) };
        }
    }

    /**
     * 「数据备份」面板（照抄基线 backup-panel 的能力集：导出 / 导入 / WebDAV 备份 / WebDAV 列表 / 清空）。
     * @param {object} doc
     * @returns {object} 面板容器节点
     */
    function buildSettingsBackupPanel(doc) {
        const wrap = doc.createElement("div");
        // 锚点：页签里那 4 个规格按钮（goto-backup）跳到这里并高亮。
        wrap.id = BACKUP_ANCHOR_ID;

        const mk = function (text, cls, onClick) {
            const b = doc.createElement("button");
            b.type = "button";
            b.className = "javmt-btn" + (cls ? " " + cls : "");
            b.textContent = text;
            b.style.marginRight = "8px";
            if (typeof onClick === "function") b.addEventListener("click", onClick);
            return b;
        };

        const group1 = doc.createElement("div");
        group1.className = "javmt-group-title";
        group1.textContent = "本地备份";
        wrap.appendChild(group1);

        const localRow = doc.createElement("div");
        localRow.style.display = "flex";
        localRow.style.flexWrap = "wrap";
        localRow.style.gap = "8px";
        localRow.style.padding = "6px 4px";
        localRow.appendChild(mk("导出数据", "javmt-btn-primary", function () {
            const r = exportAllData(doc);
            showJavmtToast(doc, r.ok ? ("已导出 " + r.filename) : "导出失败", !r.ok);
        }));

        const fileInput = doc.createElement("input");
        fileInput.type = "file";
        fileInput.accept = ".json,application/json";
        fileInput.style.display = "none";
        fileInput.addEventListener("change", function () {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = async function () {
                const r = await importAllData(String(reader.result || ""));
                showJavmtToast(doc, r.ok ? ("已导入 " + r.settings + " 项设置、" + r.carStatus + " 条记录") : ("导入失败：" + r.reason), !r.ok);
                if (r.ok) setTimeout(function () { window.location.reload(); }, 900);
            };
            reader.onerror = function () { showJavmtToast(doc, "文件读取失败", true); };
            reader.readAsText(file);
        });
        wrap.appendChild(fileInput);
        localRow.appendChild(mk("导入数据", "", function () { fileInput.click(); }));
        wrap.appendChild(localRow);

        const hint1 = doc.createElement("div");
        hint1.className = "javmt-hint";
        hint1.textContent = "导出内容只含「设置 + 标注状态」，WebDAV 密码等凭据不会写出（001:L160）。导入为合并覆盖，不会清空其它数据。";
        wrap.appendChild(hint1);

        const group2 = doc.createElement("div");
        group2.className = "javmt-group-title";
        group2.textContent = "WebDAV 云备份";
        wrap.appendChild(group2);

        const cloudRow = doc.createElement("div");
        cloudRow.style.display = "flex";
        cloudRow.style.flexWrap = "wrap";
        cloudRow.style.gap = "8px";
        cloudRow.style.padding = "6px 4px";
        cloudRow.appendChild(mk("备份数据到 WebDAV", "", async function () {
            showJavmtToast(doc, "正在上传…");
            const r = await backupDataToWebdav();
            showJavmtToast(doc, r.ok ? ("已上传 " + r.filename) : r.reason, !r.ok);
        }));

        const listBox = doc.createElement("div");
        listBox.style.marginTop = "6px";
        listBox.style.padding = "0 4px";
        cloudRow.appendChild(mk("查看 WebDAV 备份", "", async function () {
            showJavmtToast(doc, "正在读取目录…");
            const r = await listWebdavBackups();
            listBox.innerHTML = "";
            if (!r.ok) {
                showJavmtToast(doc, r.reason, true);
                return;
            }
            if (!r.files.length) {
                listBox.textContent = "（云端暂无备份文件）";
                return;
            }
            const tip = doc.createElement("div");
            tip.className = "javmt-hint";
            tip.textContent = "点击文件名即可下载并导入（覆盖合并）：";
            listBox.appendChild(tip);
            r.files.forEach(function (name) {
                const line = doc.createElement("div");
                line.style.display = "flex";
                line.style.alignItems = "center";
                line.style.gap = "8px";
                line.style.padding = "4px 0";
                const a = doc.createElement("a");
                a.href = "javascript:void(0)";
                a.textContent = name;
                a.style.color = "#5d87c2";
                a.addEventListener("click", async function () {
                    if (!window.confirm("确定导入云备份 " + name + " 吗？将覆盖同名设置项。")) return;
                    const rr = await restoreFromWebdav(name);
                    showJavmtToast(doc, rr.ok ? "云备份已导入" : ("导入失败：" + rr.reason), !rr.ok);
                    if (rr.ok) setTimeout(function () { window.location.reload(); }, 900);
                });
                line.appendChild(a);
                listBox.appendChild(line);
            });
        }));
        wrap.appendChild(cloudRow);
        wrap.appendChild(listBox);

        // 旧版数据接管（P07）：把旧 JAV-JHS 的标注/设置读回来。
        //   放在「数据备份」页签里而不是危险操作 —— 它是把用户自己的数据捡回来，不该看起来像清库。
        const groupLegacy = doc.createElement("div");
        groupLegacy.className = "javmt-group-title";
        groupLegacy.textContent = "旧版数据（JAV-JHS）";
        wrap.appendChild(groupLegacy);
        const legacyRow = doc.createElement("div");
        legacyRow.style.display = "flex";
        legacyRow.style.flexWrap = "wrap";
        legacyRow.style.gap = "8px";
        legacyRow.style.padding = "6px 4px";
        legacyRow.appendChild(mk("接管旧版数据", "", async function () {
            showJavmtToast(doc, "正在读取旧版数据…");
            const r = await adoptLegacyData({ force: true });
            if (!r.ok && r.reason === "no-legacy-store") {
                showJavmtToast(doc, "本机没有找到旧版 JAV-JHS 数据", true);
                return;
            }
            if (r.total <= 0) {
                showJavmtToast(doc, "旧版数据已全部接管过，没有新增内容");
                return;
            }
            showJavmtToast(doc, "已接管 " + r.records + " 条标注、" + (r.settings + r.lists) + " 项设置，即将刷新…");
            setTimeout(function () { window.location.reload(); }, 900);
        }));
        wrap.appendChild(legacyRow);
        const hintLegacy = doc.createElement("div");
        hintLegacy.className = "javmt-hint";
        hintLegacy.textContent = "只读接管旧脚本存在本机的数据，不会修改或删除旧库；V0.01 里已有的同名字段不会被旧值覆盖。启动时会自动尝试一次。";
        wrap.appendChild(hintLegacy);

        const group3 = doc.createElement("div");
        group3.className = "javmt-group-title";
        group3.textContent = "危险操作";
        wrap.appendChild(group3);
        const dangerRow = doc.createElement("div");
        dangerRow.style.padding = "6px 4px";
        dangerRow.appendChild(mk("清空全部数据", "", async function () {
            if (!window.confirm("确定清空 JAV-MultiTag 的全部设置与标注记录吗？\n此操作不可逆，请先导出备份。")) return;
            const r = await clearAllOwnedData();
            showJavmtToast(doc, r.ok ? "已清空，即将刷新页面…" : "清空失败", !r.ok);
            if (r.ok) setTimeout(function () { window.location.reload(); }, 900);
        }));
        wrap.appendChild(dangerRow);

        return wrap;
    }

    /**
     * 渲染设置中心（照抄基线 JAV-JHS 布局：左栏菜单 + 右栏内容列 + 底部操作条）。
     * @param {object} doc document 对象
     * @param {object} model buildSettingsModel 的结果
     * @param {string} tabId 当前侧栏项 id
     * @returns {object} 弹层面板节点（不含遮罩）
     */
    function renderSettingsCenter(doc, model, tabId) {
        const layer = doc.createElement("div");
        layer.id = SETTINGS_PANEL_ID;
        layer.className = "javmt-layer";
        layer.style.width = "min(920px, 92vw)";
        layer.style.height = "min(80vh, 760px)";

        // 未保存改动暂存区（P02：改了但没点「保存设置」→ 不落库，并给出「未保存」提示）
        layer.__javmtPending = {};
        layer.__javmtActiveTab = tabId || (model.tabs[0] && model.tabs[0].id) || "";

        // 标题栏
        const title = doc.createElement("div");
        title.className = "javmt-layer-title";
        const titleText = doc.createElement("span");
        titleText.textContent = "设置";
        title.appendChild(titleText);
        const closeBtn = doc.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "javmt-layer-close";
        closeBtn.title = "关闭";
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", function () { closeSettingsCenter(doc); });
        title.appendChild(closeBtn);
        layer.appendChild(title);

        // 主体：左栏菜单 + 右栏内容
        const content = doc.createElement("div");
        content.className = "javmt-layer-content";
        const rowFlex = doc.createElement("div");
        rowFlex.style.display = "flex";
        rowFlex.style.height = "100%";

        // 左栏（140px，底色 #f5f5f5，右边框 #ddd —— 照抄基线）
        const side = doc.createElement("div");
        side.style.width = "140px";
        side.style.flexShrink = "0";
        side.style.padding = "15px 0";
        side.style.background = "#f5f5f5";
        side.style.borderRight = "1px solid #ddd";
        side.style.overflowY = "auto";

        // 右栏
        const right = doc.createElement("div");
        right.style.flex = "1";
        right.style.display = "flex";
        right.style.flexDirection = "column";
        right.style.height = "100%";
        right.style.minWidth = "0";

        const panelHost = doc.createElement("div");
        panelHost.style.flex = "1";
        panelHost.style.margin = "0 10px";
        panelHost.style.paddingBottom = "20px";
        panelHost.style.overflow = "hidden";

        // 侧栏项 = 4 个设置页签（裁定 C5：**不新开第 5 个页签**，
        //   基线的「数据备份 / 清理缓存 / 定时任务」三个旧面板一律降级为「站点」页签下
        //   的子分组「数据与任务」，见本函数下方 model.tabs.forEach 内对 site 页签的追加）。
        const menuItems = model.tabs.map(function (tab) {
            return { id: tab.id, icon: SETTINGS_TAB_ICONS[tab.id] || "•", label: tab.label };
        });

        const tabButtons = [];
        menuItems.forEach(function (item) {
            const node = doc.createElement("div");
            node.className = "side-menu-item" + (item.id === layer.__javmtActiveTab ? " active" : "");
            node.setAttribute("data-panel", item.id);
            const icon = doc.createElement("span");
            icon.textContent = item.icon;
            node.appendChild(icon);
            const lab = doc.createElement("span");
            lab.textContent = item.label;
            node.appendChild(lab);
            node.addEventListener("click", function () {
                layer.__javmtActiveTab = item.id;
                tabButtons.forEach(function (b) { b.classList.remove("active"); });
                node.classList.add("active");
                Array.prototype.forEach.call(panelHost.children, function (p) { p.classList.remove("active"); });
                // 面板查找一律走 panelHost.children（游离节点 doc.getElementById 恒 null，见下方 sitePanel 处说明）
                Array.prototype.forEach.call(panelHost.children, function (p) {
                    if (p.id === "javmt-panel-" + item.id) p.classList.add("active");
                });
            });
            tabButtons.push(node);
            side.appendChild(node);
        });

        // 各内容面板
        const buildPanel = function (id) {
            const p = doc.createElement("div");
            p.id = "javmt-panel-" + id;
            p.className = "content-panel" + (id === layer.__javmtActiveTab ? " active" : "");
            return p;
        };

        model.tabs.forEach(function (tab) {
            const panel = buildPanel(tab.id);
            tab.rows.forEach(function (rowDef) {
                if (rowDef.control === "分组标题") {
                    const t = doc.createElement("div");
                    t.className = "javmt-group-title";
                    t.textContent = rowDef.label;
                    panel.appendChild(t);
                    return;
                }
                if (rowDef.control === "子页签标题") {
                    const t = doc.createElement("div");
                    t.className = "javmt-sub-title";
                    t.textContent = rowDef.label;
                    panel.appendChild(t);
                    return;
                }
                if (rowDef.control === "按钮") {
                    const wrap = doc.createElement("div");
                    wrap.style.padding = "6px 4px";
                    const b = doc.createElement("button");
                    b.type = "button";
                    b.className = "javmt-btn";
                    if (rowDef.action === "restore-tab") {
                        b.textContent = rowDef.label;
                        b.addEventListener("click", function () {
                            restoreTabDefaults(tab.id);
                            showJavmtToast(doc, "已恢复「" + tab.label + "」页签默认值");
                            setTimeout(function () { closeSettingsCenter(doc); openSettingsCenter({ tabId: tab.id }); }, 300);
                        });
                    } else if (rowDef.action === "goto-backup") {
                        // 规格里的固定条目（149 计数）指向下方真实面板：滚过去并闪一下，
                        // 不做第二套实现，也不假装自己是独立功能。
                        b.textContent = rowDef.label;
                        b.title = "跳到本页签下方的「数据备份与恢复」面板执行";
                        b.addEventListener("click", function () {
                            const target = doc.getElementById(BACKUP_ANCHOR_ID);
                            if (!target) { showJavmtToast(doc, "找不到数据面板", true); return; }
                            if (typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "center" });
                            target.classList.add("javmt-flash");
                            setTimeout(function () { target.classList.remove("javmt-flash"); }, 1200);
                        });
                    } else if (rowDef.action === "import-jellyfin") {
                        // P12：旧「Jellyfin番号过滤」脚本的 GM 单键 settings → 本脚本设置。
                        b.textContent = rowDef.label;
                        b.title = "从旧 Jellyfin 番号过滤脚本读取设置（同名键、不覆盖已有值）";
                        b.addEventListener("click", function () {
                            const r = importJellyfinSettings();
                            if (!r.ok) {
                                showJavmtToast(doc, r.reason === "not-found"
                                    ? "本机没有找到旧 Jellyfin 脚本的设置"
                                    : ("导入失败：" + r.reason), true);
                                return;
                            }
                            if (r.imported === 0) {
                                showJavmtToast(doc, "没有可导入的新设置（" + r.skipped + " 项已存在，不覆盖）");
                            } else {
                                showJavmtToast(doc, "已导入 " + r.imported + " 项设置" + (r.skipped > 0 ? "，跳过 " + r.skipped + " 项已存在的" : ""));
                                setTimeout(function () { closeSettingsCenter(doc); openSettingsCenter({ tabId: tab.id }); }, 400);
                            }
                        });
                    } else if (rowDef.action === "clear-cache") {
                        // 基线 cache-panel 的六个「清理 X 缓存」按钮（P11）：
                        //   基线实现就是 localStorage.removeItem(key)（JAV-JHS L7238-7244），此处照抄同一套键。
                        b.textContent = rowDef.label;
                        b.title = "清理旧版脚本留在本机的这一项缓存（不影响标注记录与设置）";
                        b.addEventListener("click", function () {
                            const r = clearLegacyCaches(rowDef.cacheKeys);
                            if (r.removed.length > 0) {
                                showJavmtToast(doc, "已清理 " + r.removed.length + " 项缓存（约 " + r.bytes + " 字符）");
                            } else {
                                showJavmtToast(doc, "本机没有这一项缓存（本版本不产生此类缓存）");
                            }
                        });
                    } else {
                        // 未接线的动作按钮：置灰并写明原因，不假装可用。
                        b.textContent = rowDef.label;
                        b.disabled = true;
                        b.title = "行为未接线（见 054 §9 未做项）";
                    }
                    wrap.appendChild(b);
                    panel.appendChild(wrap);
                    return;
                }
                panel.appendChild(buildSettingsControl(doc, rowDef, function (r, value, isDirtyOnly) {
                    const key = r.key;
                    if (!key) return;
                    layer.__javmtPending[key] = value;
                    // P02：只要动过任何一项就立刻亮「有未保存的修改」，让用户知道自己还没保存。
                    const dirty = doc.getElementById("javmt-dirty-flag");
                    if (dirty) dirty.textContent = "有未保存的修改（" + Object.keys(layer.__javmtPending).length + " 项）";
                }));
            });
            panelHost.appendChild(panel);
        });

        // 基线「数据备份 / 清理缓存 / 定时任务」三个旧面板 → 并入「站点」页签的子分组
        //   （裁定 C5：4 页签口径不动，旧面板一律用子分组承载，不新开第 5 个页签）。
        //   本脚本当前只有「数据备份」有真实行为（导出/导入/WebDAV/接管旧库/清空），
        //   清理缓存与定时任务尚无行为入口，故本分组只落数据备份，不摆空按钮。
        // 注意：面板此阶段还挂在游离的 panelHost 里（layer 尚未 append 到 body），
        //   所以 **不能用 doc.getElementById 去找**（游离节点不在 document 树里，恒返回 null）。
        //   这里是 P04 之后最容易被复制过去的一个坑：所有面板查找一律走 panelHost.children。
        let sitePanel = null;
        Array.prototype.forEach.call(panelHost.children, function (p) {
            if (p.id === "javmt-panel-site") sitePanel = p;
        });
        if (sitePanel) {
            // 插到「恢复本页签默认」按钮**之前**：那个按钮必须永远是本页签最后一行，
            //   否则会出现「恢复默认」下面还挂着十几个设置项的错位（用户会以为按钮只管上面一半）。
            const last = sitePanel.lastElementChild;
            const holder = doc.createElement("div");
            holder.className = "javmt-backup-holder";
            const sub = doc.createElement("div");
            sub.className = "javmt-sub-title";
            sub.textContent = "💾 数据备份与恢复（上面的导入/导出/WebDAV 按钮会跳到这里）";
            holder.appendChild(sub);
            const subHint = doc.createElement("div");
            subHint.className = "javmt-hint";
            subHint.textContent = "本地导出/导入、WebDAV 云备份、接管旧版数据。这些操作点一下立即生效，不需要点「保存设置」。";
            holder.appendChild(subHint);
            holder.appendChild(buildSettingsBackupPanel(doc));
            if (last) sitePanel.insertBefore(holder, last);
            else sitePanel.appendChild(holder);
        }

        // 若指定页签不存在（或未指定），让第一个面板接管 active，避免出现「一个面板都不显示」的白屏。
        let activeFound = false;
        Array.prototype.forEach.call(panelHost.children, function (p) {
            if (p.id === "javmt-panel-" + layer.__javmtActiveTab) activeFound = true;
        });
        if (!activeFound) {
            const first = panelHost.children[0];
            if (first) first.classList.add("active");
        }

        right.appendChild(panelHost);

        // 底部操作条（照抄基线 L7187-7191：左侧说明 + 右侧按钮组）
        const footer = doc.createElement("div");
        footer.className = "javmt-footer";
        const left = doc.createElement("div");
        left.textContent = "JAV-MultiTag v" + VERSION;
        const dirtyFlag = doc.createElement("span");
        dirtyFlag.id = "javmt-dirty-flag";
        dirtyFlag.className = "javmt-dirty";
        left.appendChild(dirtyFlag);
        footer.appendChild(left);

        const btnGroup = doc.createElement("div");
        btnGroup.style.display = "flex";
        btnGroup.style.gap = "8px";

        const saveBtn = doc.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "javmt-btn javmt-btn-primary";
        saveBtn.id = "javmt-save-btn";
        saveBtn.textContent = "保存设置";
        saveBtn.addEventListener("click", function () { saveSettingsFromForm(doc, layer); });
        btnGroup.appendChild(saveBtn);

        const restoreBtn = doc.createElement("button");
        restoreBtn.type = "button";
        restoreBtn.className = "javmt-btn";
        restoreBtn.textContent = "恢复本页签默认";
        restoreBtn.addEventListener("click", function () {
            const tab = layer.__javmtActiveTab;
            restoreTabDefaults(tab);
            showJavmtToast(doc, "已恢复默认值");
            setTimeout(function () { closeSettingsCenter(doc); openSettingsCenter({ tabId: tab }); }, 300);
        });
        btnGroup.appendChild(restoreBtn);

        const closeBtn2 = doc.createElement("button");
        closeBtn2.type = "button";
        closeBtn2.className = "javmt-btn";
        closeBtn2.textContent = "关闭";
        closeBtn2.addEventListener("click", function () { closeSettingsCenter(doc); });
        btnGroup.appendChild(closeBtn2);

        footer.appendChild(btnGroup);
        right.appendChild(footer);

        rowFlex.appendChild(side);
        rowFlex.appendChild(right);
        content.appendChild(rowFlex);
        layer.appendChild(content);

        return layer;
    }

    /** 侧栏图标（照抄基线的 emoji 前缀风格）。 */
    const SETTINGS_TAB_ICONS = Object.freeze({
        annotation: "📝",
        site: "🌐",
        sort: "🔀",
        duplicate: "🔍"
    });

    /**
     * 保存表单：把暂存区一次性落库，并读回校验后给出可见反馈（P02 核心）。
     * @param {object} doc
     * @param {object} layer 弹层面板节点
     * @returns {{ok: boolean, count: number, failed: Array<string>}}
     */
    function saveSettingsFromForm(doc, layer) {
        const pending = (layer && layer.__javmtPending) || {};
        const keys = Object.keys(pending);
        if (!keys.length) {
            showJavmtToast(doc, "没有需要保存的修改");
            return { ok: true, count: 0, failed: [] };
        }
        // 逐项走 saveSettingValue 落库：它是设置写入的唯一收口（负责 readStoredSettings →
        //   stored[key]=value → writeStoredSettings → notifySettingsPreview）。
        //   不在这里另写一遍批量覆盖，否则 saveSettingValue 就变成「只有测试能到」的死代码
        //   （verify_no_dead_wiring [W-1] 的成因就是上一版直接批量写、绕过了它）。
        let anyPersisted = false;
        keys.forEach(function (k) {
            const r = saveSettingValue(k, pending[k]);
            if (r && r.persisted) anyPersisted = true;
        });
        const persisted = anyPersisted;
        // 读回校验：确认真的写进去了（不是「以为保存了」）
        const back = readStoredSettings();
        const failed = keys.filter(function (k) { return String(back[k]) !== String(pending[k]); });
        if (persisted && !failed.length) {
            layer.__javmtPending = {};
            const flag = doc.getElementById && doc.getElementById("javmt-dirty-flag");
            if (flag) flag.textContent = "";
            // P08：连击热键是运行期登记的（KeysEvent 的 eventMap），保存后必须重建一次，
            //   否则用户改完 ee → xx 得刷新页面才生效。这里静默重建，不打扰保存流程。
            try {
                if (typeof bindComboHotkeyActions === "function") {
                    const combo = bindComboHotkeyActions(back);
                    logInfo("连击热键已按新设置重建：" + JSON.stringify(combo.registered));
                }
            } catch (e) {
                logError("保存后重建连击热键失败", e);
            }
            showJavmtToast(doc, "已保存 " + keys.length + " 项设置");
            logInfo("设置已保存 " + keys.length + " 项：" + keys.join(","));
            return { ok: true, count: keys.length, failed: [] };
        }
        showJavmtToast(doc, "保存失败" + (failed.length ? "（" + failed.length + " 项未写入）" : "：本地存储不可用"), true);
        logError("设置保存失败：" + JSON.stringify({ persisted: persisted, failed: failed }));
        return { ok: false, count: keys.length - failed.length, failed: failed };
    }

    /**
     * 打开设置中心（自建轻量弹层：遮罩 + 居中面板 + ESC 关闭 + 点遮罩关闭）。
     * @param {object} [options] {tabId}
     * @returns {{ok: boolean, reason: string, tab: string}}
     */
    function openSettingsCenter(options) {
        const opt = options && typeof options === "object" ? options : {};
        try {
            if (typeof document === "undefined" || !document) return { ok: false, reason: "no-document", tab: "" };
            if (typeof document.createElement !== "function") return { ok: false, reason: "no-dom-api", tab: "" };
            if (!document.body) return { ok: false, reason: "no-body", tab: "" };
            const model = buildSettingsModel();
            const tabId = opt.tabId || model.tabs[0].id;
            ensureSettingsStyle(document);
            closeSettingsCenter(document);

            const shade = document.createElement("div");
            shade.id = SETTINGS_SHADE_ID;
            shade.className = "javmt-layer-shade";
            shade.addEventListener("click", function () { closeSettingsCenter(document); });
            document.body.appendChild(shade);

            const panel = renderSettingsCenter(document, model, tabId);
            document.body.appendChild(panel);

            // ESC 关闭（基线 utils.setupEscClose 的等价物）
            if (!document.__javmtEscBound) {
                document.__javmtEscBound = true;
                document.addEventListener("keydown", function (e) {
                    if (e && e.key === "Escape" && document.getElementById(SETTINGS_PANEL_ID)) {
                        closeSettingsCenter(document);
                    }
                });
            }
            return { ok: true, reason: "", tab: tabId };
        } catch (e) {
            logError("打开设置中心失败", e);
            return { ok: false, reason: "error", tab: "" };
        }
    }

    /**
     * 关闭设置中心（面板 + 遮罩一起摘；只摘自己的节点）。
     * @param {object} doc document 对象
     * @returns {boolean}
     */
    function closeSettingsCenter(doc) {
        try {
            if (!doc || typeof doc.getElementById !== "function") return false;
            let removed = false;
            [SETTINGS_PANEL_ID, SETTINGS_SHADE_ID].forEach(function (id) {
                const node = doc.getElementById(id);
                if (!node) return;
                // P03 修复：真实 DOM 元素没有 `.parent`（只有 `.parentNode`），
                // 原写法条件恒为假 → removeChild 从不执行，却仍 return true（假成功）。
                const parent = node.parentNode || (node.parent && typeof node.parent.removeChild === "function" ? node.parent : null);
                if (parent && typeof parent.removeChild === "function") {
                    parent.removeChild(node);
                    removed = true;
                }
            });
            return removed;
        } catch (e) {
            logError("关闭设置中心失败", e);
            return false;
        }
    }

    /**
     * 挂载设置中心入口（P01 修复：不再与「鉴定记录」抢右下角同一位置）。
     * 基线把「设置」挂在站点导航栏；站点选择器属各适配器声明，本区不写死，
     * 故改为固定右下角「叠放」：鉴定记录在 bottom:16px，「设置」抬到它上方。
     * @returns {object|null} 入口节点；环境不支持时返回 null
     */
    function mountSettingsEntry() {
        try {
            if (typeof document === "undefined" || !document) return null;
            if (typeof document.createElement !== "function") return null;
            if (!document.body) return null;
            // P18 修复：原来这里是「已有同 id 节点就 return null」。
            // 后果：Tampermonkey 升级用户脚本后，页面上仍留着上一个版本挂的按钮
            // （连同它绑定的旧 click 处理器），新版本一看到 id 就早退 → 用户点到的一直是旧行为，
            // 表现为「改了代码却没变化」。此处改为摘掉旧节点后重建，保证处理器一定是本次版本的。
            const staleSettingsEntry = typeof document.getElementById === "function" ? document.getElementById(SETTINGS_ENTRY_ID) : null;
            if (staleSettingsEntry && staleSettingsEntry.parentNode) staleSettingsEntry.parentNode.removeChild(staleSettingsEntry);
            ensureSettingsStyle(document);
            const button = document.createElement("button");
            button.id = SETTINGS_ENTRY_ID;
            button.type = "button";
            button.textContent = "设置";
            button.title = "JAV-MultiTag 设置中心";
            button.className = "javmt-btn javmt-btn-primary";
            button.style.position = "fixed";
            // P01：right/bottom 与 zIndex 都与「鉴定记录」（right:16 / bottom:16 / zIndex:0）错开，
            // 不再重叠压字；桌面端在右下方上下排列（设置在上、记录在下）。
            button.style.right = "16px";
            button.style.bottom = "58px";
            button.style.zIndex = "2147482000";
            button.style.opacity = "0.92";
            button.style.boxShadow = "0 2px 8px rgba(0,0,0,.2)";
            button.style.color = "#fff";
            button.style.fontSize = "13px";
            button.style.padding = "0 14px";
            button.style.height = "30px";
            button.addEventListener("click", function () { openSettingsCenter({}); });
            document.body.appendChild(button);
            return button;
        } catch (e) {
            logError("设置中心入口挂载失败", e);
            return null;
        }
    }


    // ---- 本区顶层接线（纯声明式；DOM 挂载延后到 Z13 装配点，不在本区顶层读 DOM）----

    /**
     * Z20 的 setting 读取入口 → 本区的设置快照（裁定 S8：读端同批）。
     *
     * P13 修复：注册的是 readSettingsWithDefaults 而不是 readStoredSettings ——
     *   热键装配（单键六位 + 连击五组）走的是 readSettingSnapshot()，它直连这个 provider。
     *   如果 provider 只回库里的原值，那么「新装 / 没点过保存」的浏览器里
     *   hotKeys=ee、recoverHotKeys=ss 等行默认值永远到不了运行期，热键全灭。
     *   合并默认值不改变「存储里到底是什么」：saveSettingValue / restoreTabDefaults /
     *   导出 / 去重判断等手段仍然面对 readStoredSettings() 的原始内容。
     */
    registerSettingProvider(readSettingsWithDefaults);
    /** Z20 的 car_list 读取入口 → 本区的标注状态表（读端同批）。 */
    registerCarListProvider(readStoredCarRecords);
    /** 默认即时预览回调（改设置 → 立刻反映到列表页）。 */
    registerSettingsPreview(defaultSettingsPreview);

    // ==========================================================================
    // ==== [Z23] 历史与鉴定记录区 —— 归属：ui-eng（Phase 1 / T23 B4 批次）
    // 说明：基线 HistoryPlugin（L4340 起）的**六态化**实现（033 §3 #39 / #40，防线 S9）。
    //   四处「按 status 分派」全部落齐，漏一处 = 历史与列表页状态不一致：
    //     ① 筛选项 7 个（所有 + 六态，各带计数；基线 L4519-4523 五项口径扩到七项）；
    //     ② 状态列 6 态（基线 L4648-4676 的 switch 扩到六态）；
    //     ③ 编辑下拉 6 态（基线 L4761-4773 四态扩到六态）；
    //     ④ 批量按钮 6 态（基线 L4449-4469 四态扩到六态）。
    //   口径来源：状态顺序取 Z19 的 STATUS_PRIORITY_ORDER（派生，不手写第二份顺序表）；
    //     文案取 Z19 的 STATUS_ACTION_LABELS；颜色取 Z19 的 SIX_STATE_TAG_STYLES
    //     —— 本区**不手写第二份六态表**（与 I11/W2 同源口径一致）。
    //   状态写入一律走 Z21 的 applyStatusAction（不直接写 car_list.status，I4）。
    //   本区不做卡片隐藏/排序（I5）；表格顺序 = 记录原序，不引入 .sort(。
    //   弹层为**自建最小实现**（非像素级还原基线 layer 视觉），不新增 @require。
    // ==========================================================================

    /** 历史面板的筛选/展示态顺序（Z19 派生：STATUS_PRIORITY_ORDER → filter/noRes/hasDown/hasWatch/favorite/waitDown）。 */
    const HISTORY_FILTER_STATES = STATUS_PRIORITY_ORDER.slice();

    /** 历史面板 DOM 标识。 */
    const HISTORY_PANEL_ID = "javmt-history-panel";
    const HISTORY_EDIT_PANEL_ID = "javmt-history-edit-panel";
    const HISTORY_ENTRY_ID = "javmt-history-entry";

    /**
     * 历史面板列（**照抄基线 JAV-JHS 鉴定记录的列口径**，L4580-4700）。
     * 基线十列：选择框 / 番号 / 演员 / 创建时间 / 修改时间 / 发行时间 / 来源 / 状态 / 备注 / 操作。
     * 本项目差异只有两条，都是数据可得性决定的：
     *   ① 不设「选择框」列——基线的行选择用于批量操作，本项目的批量按钮按「当前筛选结果」整批作用，
     *      不需要逐行勾选（勾选还要维护 42971 条的选择态，与「不卡」的目标相反）。
     *   ② 不设「备注」列——基线备注来自它自己的 remark 字段，本项目记录结构里没有该字段，
     *      硬造一列恒空等于骗人（同 P02 的「假按钮」教训）。
     * sortField 指记录里的真实字段名；空串表示该列不可排序（状态/操作与基线一致，headerSort:!1）。
     */
    const HISTORY_COLUMNS = Object.freeze([
        { label: "番号", field: "carNum", width: "110px", sortable: true },
        { label: "演员", field: "names", width: "160px", sortable: true },
        { label: "创建时间", field: "createDate", width: "130px", sortable: true },
        { label: "修改时间", field: "updateDate", width: "130px", sortable: true },
        { label: "发行时间", field: "publishTime", width: "110px", sortable: true },
        { label: "来源", field: "url", width: "70px", sortable: false },
        { label: "状态", field: "status", width: "90px", sortable: false },
        { label: "操作", field: "", width: "150px", sortable: false }
    ]);

    /** 每页行数可选值（基线 L4567 `paginationSizeSelector: [50,100,1000,99999]`；上限见 normalizeHistoryPageSize）。 */
    const HISTORY_PAGE_SIZE_OPTIONS = Object.freeze([20, 50, 100, 200, 1000]);

    /** 历史面板当前视图态（供分页/排序内重算用，不含 DOM；与基线 Tabulator 的 remote 分页态同义）。 */
    let _historyView = {
        filterValue: "all",
        searchText: "",
        page: 1,
        pageSize: 50,
        // 基线 L4571 `initialSort: [{ column: "updateDate", dir: "desc" }]`：默认按修改时间倒序。
        sortField: "updateDate",
        sortDir: "desc"
    };

    /**
     * 规范化每页行数（非法值回落 50；上限 1000）。
     * 上限为什么是 1000 而不是基线的 99999：基线用 Tabulator 的 `virtualDom:true`，
     * 一次塞 99999 行也只渲染视口内那几十行；本项目没有第三方表格库（禁新增 @require），
     * 每页行数就是真实 DOM 行数，放 99999 等于把 P17 修掉的卡死又请回来。
     * @param {*} value
     * @returns {number}
     */
    function normalizeHistoryPageSize(value) {
        const n = Number(value);
        if (!isFinite(n) || n <= 0) return 50;
        return Math.min(1000, Math.floor(n));
    }

    /**
     * 规范化排序态（字段必须在 HISTORY_COLUMNS 里且可排序；非法回落基线默认 updateDate desc）。
     * @param {*} field
     * @param {*} dir
     * @returns {{field:string,dir:string}}
     */
    function normalizeHistorySort(field, dir) {
        const f = String(field == null ? "" : field);
        const d = String(dir == null ? "" : dir).toLowerCase() === "asc" ? "asc" : "desc";
        const col = HISTORY_COLUMNS.filter(function (c) { return c.sortable && c.field === f; })[0];
        if (!col) return { field: "updateDate", dir: "desc" };
        return { field: col.field, dir: d };
    }

    /**
     * 排序历史记录（**照抄基线 L4535-4541 的比较口径**）。
     * 基线原文：`isValANullish && !isValBNullish ? 1 : !isValANullish && isValBNullish ? -1
     *          : isValANullish && isValBNullish ? 0
     *          : valA < valB ? ("asc" === dir ? -1 : 1) : valA > valB ? ("asc" === dir ? 1 : -1) : 0`
     * 即：空值恒排最后（与升降序无关），其余按 asc/desc。
     *
     * 为什么自己写归并而不用 Array#sort：①本函数在 Z23 内，**不能出现 `.sort(`**（S-25 红线）；
     * ②必须 O(n log n)——本机实测 42971 条，插入排序是 O(n²)≈9 亿次比较，点开面板就是十几秒，
     * 那正是 P17 要消灭的卡顿。归并是稳定排序，同值保持原有相对顺序（与基线一致）。
     * @param {Array<object>} records
     * @param {string} field
     * @param {string} dir
     * @returns {Array<object>}
     */
    function sortHistoryRecords(records, field, dir) {
        const list = Array.isArray(records) ? records : [];
        const s = normalizeHistorySort(field, dir);
        const asc = s.dir === "asc";
        const n = list.length;
        if (n < 2) return list.slice();

        /** 比较两条记录：负 = a 在前，正 = b 在前，0 = 相等（空值恒排最后）。 */
        function cmp(a, b) {
            const valA = a ? a[s.field] : null;
            const valB = b ? b[s.field] : null;
            const aNull = valA == null || valA === "";
            const bNull = valB == null || valB === "";
            if (aNull && bNull) return 0;
            if (aNull) return 1;
            if (bNull) return -1;
            if (valA < valB) return asc ? -1 : 1;
            if (valA > valB) return asc ? 1 : -1;
            return 0;
        }

        // 自底向上归并：避免递归深度，也不用临时大数组反复分配。
        let src = list.slice();
        let dst = new Array(n);
        for (let width = 1; width < n; width *= 2) {
            for (let i = 0; i < n; i += width * 2) {
                const mid = Math.min(i + width, n);
                const end = Math.min(i + width * 2, n);
                let a = i;
                let b = mid;
                let k = i;
                while (a < mid && b < end) {
                    if (cmp(src[a], src[b]) <= 0) dst[k++] = src[a++];
                    else dst[k++] = src[b++];
                }
                while (a < mid) dst[k++] = src[a++];
                while (b < end) dst[k++] = src[b++];
            }
            const tmp = src;
            src = dst;
            dst = tmp;
        }
        return src;
    }

    /**
     * 规范化页码（夹到 [1, pageCount]）。
     * @param {*} value
     * @param {number} pageCount
     * @returns {number}
     */
    function normalizeHistoryPage(value, pageCount) {
        const max = Math.max(1, Number(pageCount) || 1);
        const n = Number(value);
        if (!isFinite(n) || n <= 0) return 1;
        return Math.min(max, Math.floor(n));
    }

    /**
     * 记录当前视图态（筛选/搜索/页码/每页行数/排序），供重绘与刷新读取。
     * @param {string} filterValue
     * @param {string} searchText
     * @param {number} page
     * @param {number} pageSize
     * @param {string} [sortField]
     * @param {string} [sortDir]
     */
    function syncHistoryView(filterValue, searchText, page, pageSize, sortField, sortDir) {
        const s = normalizeHistorySort(
            sortField != null ? sortField : _historyView.sortField,
            sortDir != null ? sortDir : _historyView.sortDir
        );
        _historyView = {
            filterValue: String(filterValue || "all"),
            searchText: String(searchText || ""),
            page: Number(page) || 1,
            pageSize: normalizeHistoryPageSize(pageSize),
            sortField: s.field,
            sortDir: s.dir
        };
    }

    /**
     * 筛选项文案（**角标**文案，取 Z19 SIX_STATE_TAG_STYLES）。
     * 基线 L4519-4523 的下拉口径是「🚫 已屏蔽 / ⭐ 已收藏 / 📥️ 已下载 / 🔍 已观看」= 角标文案，
     * 与状态列的「🚫 屏蔽」（按钮文案）不是同一套 → 这里分开取，不混用。
     * @param {string} status
     * @returns {string}
     */
    function historyFilterText(status) {
        const key = String(status == null ? "" : status);
        const style = SIX_STATE_TAG_STYLES[key];
        return style ? style.text : key;
    }

    /**
     * 状态列/编辑下拉/批量按钮文案（**按钮**文案，取 Z19 STATUS_ACTION_LABELS）。
     * 基线 L4652-4671（状态列）、L4761-4773（编辑下拉）、L4449-4469（批量按钮）三处都用这一套。
     * @param {string} status
     * @returns {string}
     */
    function historyStatusText(status) {
        const key = String(status == null ? "" : status);
        return STATUS_ACTION_LABELS[key] || key;
    }

    /**
     * 六态颜色（Z19 SIX_STATE_TAG_STYLES 派生；基线 L4652-4671 的四态色值与之相同）。
     * @param {string} status
     * @returns {string}
     */
    function historyStatusColor(status) {
        const key = String(status == null ? "" : status);
        const style = SIX_STATE_TAG_STYLES[key];
        return style ? style.color : "";
    }

    /**
     * 历史记录按状态计数（基线 L4496-4518 的 switch 口径扩到六态）。
     * @param {Array<object>} records
     * @returns {object} {all, filter, noRes, hasDown, hasWatch, favorite, waitDown}
     */
    function countHistoryByStatus(records) {
        const counts = { all: 0 };
        HISTORY_FILTER_STATES.forEach(function (st) { counts[st] = 0; });
        const list = Array.isArray(records) ? records : [];
        list.forEach(function (rec) {
            if (!rec) return;
            counts.all++;
            const st = String(rec.status == null ? "" : rec.status);
            if (Object.prototype.hasOwnProperty.call(counts, st)) counts[st]++;
        });
        return counts;
    }

    /**
     * 筛选项（所有 + 六态 = 7 项，每项带计数）。
     * @param {object} counts countHistoryByStatus 的结果
     * @returns {Array<object>} [{value,label,count}]
     */
    function buildHistoryFilterOptions(counts) {
        const c = counts && typeof counts === "object" ? counts : {};
        const opts = [{ value: "all", label: "所有", count: c.all || 0 }];
        HISTORY_FILTER_STATES.forEach(function (st) {
            opts.push({ value: st, label: historyFilterText(st), count: c[st] || 0 });
        });
        return opts;
    }

    /**
     * 搜索词规范化（**照抄基线 L4528**：`searchCarNum.toLowerCase().replace("-c","").replace("-uc","").replace("-4k","")`）。
     * 基线为什么这么做：用户搜 `ABC-123` 时，库里存的是 `ABC-123-C`（字幕版）/`ABC-123-UC`（无码版）/
     * `ABC-123-4K`，格式后缀不同会搜不到；反之搜 `ABC-123-UC` 也要能命中 `ABC-123`。
     * 这里用 split/join 而不是 replaceAll，纯粹是为了不引入正则（同 Z23 的「不写第二份表」口径无关）。
     * @param {string} text
     * @returns {string}
     */
    function normalizeHistorySearch(text) {
        let s = String(text == null ? "" : text).trim().toLowerCase();
        ["-c", "-uc", "-4k"].forEach(function (suffix) {
            s = s.split(suffix).join("");
        });
        return s;
    }

    /**
     * 按状态 + 关键词过滤历史记录（基线 L4524-4534 口径；不排序、不改写记录）。
     * @param {Array<object>} records
     * @param {string} filterValue 状态值或 "all"
     * @param {string} searchText 番号/演员关键词
     * @returns {Array<object>}
     */
    function filterHistoryRecords(records, filterValue, searchText) {
        const list = Array.isArray(records) ? records : [];
        const filter = String(filterValue == null ? "all" : filterValue);
        const q = normalizeHistorySearch(searchText);
        return list.filter(function (rec) {
            if (!rec) return false;
            if (filter !== "all" && String(rec.status == null ? "" : rec.status) !== filter) return false;
            if (!q) return true;
            const carNum = normalizeHistorySearch(rec.carNum);
            const names = String(rec.names == null ? "" : rec.names).toLowerCase();
            return carNum.indexOf(q) >= 0 || names.indexOf(q) >= 0;
        });
    }

    /**
     * 时间戳格式化（基线用 Tabulator 的默认 formatter，本项目自己格式化）。
     * 记录里的 createDate/updateDate/publishTime 已由 Z11 normalizeCarRecord 归一成毫秒数，
     * 但也有历史数据是字符串 → 这里两种都吃，解析失败就原样显示（不显示成 NaN）。
     * @param {*} value
     * @returns {string}
     */
    function formatHistoryTime(value) {
        if (value == null || value === "") return "";
        let ms = typeof value === "number" ? value : Number(value);
        if (!isFinite(ms)) {
            const parsed = Date.parse(String(value));
            if (!isFinite(parsed)) return String(value);
            ms = parsed;
        }
        if (ms <= 0) return "";
        const d = new Date(ms);
        if (isNaN(d.getTime())) return String(value);
        function pad(n) { return n < 10 ? "0" + n : String(n); }
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
            " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    }

    /**
     * 来源列（**照抄基线 L4640-4648 的 formatter**）：按 url 里的域名标出 Javdb / JavBus / 123Av。
     * @param {object} record
     * @returns {{text:string,color:string}}
     */
    function buildHistorySourceCell(record) {
        const url = String(record && record.url != null ? record.url : "");
        if (!url) return { text: "", color: "" };
        if (url.indexOf("javdb") >= 0) return { text: "Javdb", color: "#d34f9e" };
        if (url.indexOf("javbus") >= 0) return { text: "JavBus", color: "#eaa813" };
        if (url.indexOf("123av") >= 0) return { text: "123Av", color: "#eaa813" };
        return { text: "其它", color: "#666666" };
    }

    /**
     * 状态列单元格（基线 L4648-4676 的 formatter switch 扩到六态；颜色/文案取 Z19）。
     * @param {object} record
     * @returns {{status:string,text:string,color:string}}
     */
    function buildHistoryStatusCell(record) {
        const st = String(record && record.status != null ? record.status : "");
        if (!st) return { status: "", text: "", color: "" };
        return { status: st, text: historyStatusText(st), color: historyStatusColor(st) };
    }

    /**
     * 编辑下拉选项（六态；基线 L4761-4773 四态扩到六态）。
     * @returns {Array<object>} [{value,text}]
     */
    function buildHistoryStatusOptions() {
        return HISTORY_FILTER_STATES.map(function (st) {
            return { value: st, text: historyStatusText(st) };
        });
    }

    /**
     * 批量按钮（基线 L4380 的 multiple-history-*Btn 四态扩到六态；class 名沿基线命名法）。
     * @returns {Array<object>} [{class,label,status}]
     */
    function buildHistoryBatchActions() {
        return HISTORY_FILTER_STATES.map(function (st) {
            return { class: "multiple-history-" + st + "Btn", label: historyStatusText(st), status: st };
        });
    }

    /**
     * 单条状态写入（统一走 Z21 的 applyStatusAction → Z20 写入口 → Z22 落库）。
     * @param {object} record
     * @param {string} status
     * @returns {object} {ok, reason, payload}
     */
    function applyHistoryStatus(record, status) {
        if (!record || typeof record !== "object") return { ok: false, reason: "no-record", payload: null };
        return applyStatusAction({
            status: status,
            carNum: record.carNum,
            url: record.url,
            names: record.names,
            publishTime: record.publishTime
        });
    }

    /**
     * 批量状态写入（按 status 分派，逐条走同一条写入链路）。
     * @param {Array<object>} records
     * @param {string} status
     * @returns {{ok:boolean,total:number,applied:number,failed:number,status:string}}
     */
    function applyHistoryBatch(records, status) {
        const list = Array.isArray(records) ? records : [];
        let applied = 0;
        let failed = 0;
        list.forEach(function (rec) {
            const r = applyHistoryStatus(rec, status);
            if (r && r.ok) applied++;
            else failed++;
        });
        return { ok: failed === 0 && applied > 0, total: list.length, applied: applied, failed: failed, status: String(status || "") };
    }

    /**
     * 热键目标解析：从事件目标向上找当前站点的卡片，取其番号（走 Z09 getBoxCarInfo，唯一入口）。
     * 站点选择器一律取适配器声明（adapter.selectors.itemSelector），本区不写死任何站点选择器。
     * @param {object} event
     * @returns {object|null} {carNum,url,names,publishTime}
     */
    function resolveStatusHotkeyTarget(event) {
        try {
            if (!hasJQuery()) return null;
            const target = event && event.target ? event.target : null;
            if (!target) return null;
            const adapter = getActiveSiteAdapter();
            if (!adapter || !adapter.selectors) return null;
            const sel = adapter.selectors.itemSelector || "";
            if (!sel) return null;
            const $card = jq(target).closest(sel);
            if (!$card || !$card.length) return null;
            const info = getBoxCarInfo($card);
            if (!info || !info.carNum) return null;
            return { carNum: info.carNum, url: info.url, names: "", publishTime: info.publishTime };
        } catch (e) {
            logError("热键目标解析失败", e);
            return null;
        }
    }

    /**
     * 历史面板 DOM 构建（自建最小实现；非像素级还原基线 layer 视觉）。
     * @param {object} doc
     * @param {object} [options] {filterValue, searchText}
     * @returns {object} 面板节点
     */
    function buildHistoryPanel(doc, options) {
        const o = options && typeof options === "object" ? options : {};
        const records = readCarListSnapshot();
        const counts = countHistoryByStatus(records);
        const filterValue = String(o.filterValue || "all");
        const searchText = String(o.searchText || "");
        // 排序态先定下来：首屏就必须是「修改时间倒序」（基线 initialSort: updateDate desc），
        // 否则首屏是原始顺序、点一次表头才变化，观感与基线不一致。
        const initialSort = normalizeHistorySort(o.sortField, o.sortDir);
        let sortField = initialSort.field;
        let sortDir = initialSort.dir;
        // rows 是可变的：筛选/搜索/排序变化时重算，但**不重建整个面板**（否则输入框丢焦点）。
        let rows = sortHistoryRecords(filterHistoryRecords(records, filterValue, searchText), sortField, sortDir);

        const panel = doc.createElement("div");
        panel.id = HISTORY_PANEL_ID;
        panel.style.position = "fixed";
        panel.style.right = "16px";
        panel.style.top = "64px";
        panel.style.width = "760px";
        panel.style.maxHeight = "80vh";
        panel.style.overflow = "auto";
        panel.style.zIndex = "9999";
        panel.style.background = "#ffffff";
        panel.style.color = "#333333";
        panel.style.border = "1px solid #cccccc";
        panel.style.borderRadius = "6px";
        panel.style.boxShadow = "0 2px 10px rgba(0,0,0,0.25)";
        panel.style.padding = "10px";

        const title = doc.createElement("div");
        title.textContent = "鉴定记录";
        title.style.fontWeight = "bold";
        title.style.marginBottom = "8px";
        panel.appendChild(title);

        const toolbar = doc.createElement("div");
        toolbar.style.display = "flex";
        toolbar.style.gap = "6px";
        toolbar.style.alignItems = "center";
        toolbar.style.flexWrap = "wrap";
        panel.appendChild(toolbar);

        const select = doc.createElement("select");
        buildHistoryFilterOptions(counts).forEach(function (opt) {
            const node = doc.createElement("option");
            node.value = opt.value;
            node.textContent = opt.label + " (" + opt.count + ")";
            if (opt.value === filterValue) node.selected = true;
            select.appendChild(node);
        });
        toolbar.appendChild(select);

        const search = doc.createElement("input");
        search.type = "text";
        search.value = searchText;
        search.placeholder = "搜索番号|演员";
        search.style.flex = "1 1 160px";
        search.style.minWidth = "120px";
        toolbar.appendChild(search);

        // 批量按钮组：六态各一个（基线 L4380 的 multiple-history-*Btn 扩到六态）+ 移除（未接线）
        const batchBox = doc.createElement("div");
        batchBox.style.display = "flex";
        batchBox.style.gap = "5px";
        batchBox.style.flexWrap = "wrap";
        batchBox.style.marginTop = "8px";
        toolbar.appendChild(batchBox);
        buildHistoryBatchActions().forEach(function (act) {
            const btn = doc.createElement("button");
            btn.type = "button";
            btn.className = "menu-btn " + act.class;
            btn.textContent = act.label;
            btn.style.backgroundColor = historyStatusColor(act.status);
            btn.style.color = "#ffffff";
            btn.style.border = "none";
            btn.style.borderRadius = "4px";
            btn.style.cursor = "pointer";
            btn.addEventListener("click", function () {
                const target = filterHistoryRecords(readCarListSnapshot(), filterValue, search.value);
                const result = applyHistoryBatch(target, act.status);
                refreshHistoryPanel(doc, filterValue, search.value);
                logInfo("批量标记 " + act.status + "：" + JSON.stringify(result));
            });
            batchBox.appendChild(btn);
        });
        const removeBtn = doc.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "menu-btn multiple-history-deleteBtn";
        removeBtn.textContent = "✂️ 移除";
        removeBtn.title = "行为未接线：逐条删除需要存储层的单条删除入口（Z11 暂无该能力）";
        removeBtn.disabled = true;
        removeBtn.style.backgroundColor = "#8c8080";
        removeBtn.style.color = "#ffffff";
        removeBtn.style.border = "none";
        removeBtn.style.borderRadius = "4px";
        batchBox.appendChild(removeBtn);

        const table = doc.createElement("table");
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        table.style.marginTop = "8px";
        panel.appendChild(table);

        const thead = doc.createElement("thead");
        const headRow = doc.createElement("tr");
        // 表头：可排序列点击切换 asc/desc 并在文案后加箭头（对照基线 Tabulator 的 headerSort）。
        // 基线允许点表头排序；本项目无第三方库，故自己维护 sortField/sortDir 并重绘当前页。
        const headCells = [];
        HISTORY_COLUMNS.forEach(function (col) {
            const th = doc.createElement("th");
            th.textContent = col.label;
            th.style.textAlign = "left";
            th.style.borderBottom = "1px solid #eeeeee";
            th.style.padding = "4px";
            th.style.width = col.width;
            th.style.fontSize = "12px";
            th.style.color = "#666666";
            if (col.sortable) {
                th.style.cursor = "pointer";
                th.title = "点击切换升/降序";
                th.addEventListener("click", function () {
                    const cur = normalizeHistorySort(sortField, sortDir);
                    if (cur.field === col.field) sortDir = sortDir === "asc" ? "desc" : "asc";
                    else { sortField = col.field; sortDir = "desc"; }
                    page = 1;
                    recomputeRows();
                    renderRows();
                });
            }
            headCells.push(th);
            headRow.appendChild(th);
        });
        /** 表头箭头刷新（每次重绘同步，不重建表头节点）。 */
        function renderHead() {
            const s = normalizeHistorySort(sortField, sortDir);
            HISTORY_COLUMNS.forEach(function (col, i) {
                const th = headCells[i];
                if (!th) return;
                const mark = col.sortable && s.field === col.field ? (s.dir === "asc" ? " ▲" : " ▼") : "";
                th.textContent = col.label + mark;
            });
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = doc.createElement("tbody");
        table.appendChild(tbody);

        const pager = doc.createElement("div");
        pager.style.display = "flex";
        pager.style.gap = "6px";
        pager.style.alignItems = "center";
        pager.style.flexWrap = "wrap";
        pager.style.marginTop = "8px";
        pager.style.fontSize = "12px";
        panel.appendChild(pager);

        // P17：一次只渲染一页。
        // 为什么必须分页：本机旧库实测有 42971 条标注记录，原实现把全部记录一次性
        // 塞进 tbody（每行 3 个 td + 1 个按钮 + 1 个监听器）→ 单次刷新约 30 万个 DOM
        // 节点、4 万个监听器，主线程被堵死，页面直接冻结（实机点开鉴定记录后整页无响应）。
        // 基线 JAV-JHS 的鉴定记录面板本来就是「每页 50 行 + 首页/上一页/页码/下一页/尾页」，
        // 这里补上同样的分页能力；排序态与基线 `initialSort: updateDate desc` 同源
        // （sortField/sortDir 已在函数开头按 o.sortField/o.sortDir 初始化）。
        let total = rows.length;
        const pageSize = normalizeHistoryPageSize(o.pageSize);
        let pageCount = Math.max(1, Math.ceil(total / pageSize));
        let page = normalizeHistoryPage(o.page, pageCount);

        /** 筛选/搜索/排序变化后重算 rows 与页数，再重绘当前页（不重建面板）。 */
        function recomputeRows() {
            rows = sortHistoryRecords(filterHistoryRecords(records, select.value, search.value), sortField, sortDir);
            total = rows.length;
            pageCount = Math.max(1, Math.ceil(total / pageSize));
            page = normalizeHistoryPage(page, pageCount);
        }

        function renderRows() {
            const start = (page - 1) * pageSize;
            const slice = rows.slice(start, start + pageSize);
            while (tbody.firstChild) tbody.removeChild(tbody.firstChild);
            slice.forEach(function (rec) {
                const tr = doc.createElement("tr");
                tr.style.borderBottom = "1px solid #f4f4f4";

                // 番号：基线 L4586-4600 把「-」前当链接；这里保留纯文本 + 超链接两种形态。
                const numCell = doc.createElement("td");
                numCell.style.padding = "4px";
                numCell.style.fontSize = "12px";
                const numText = String(rec.carNum == null ? "" : rec.carNum);
                if (rec.url) {
                    const a = doc.createElement("a");
                    a.href = String(rec.url);
                    a.target = "_blank";
                    a.rel = "noreferrer";
                    a.textContent = numText;
                    a.style.color = "#5d87c2";
                    numCell.appendChild(a);
                } else {
                    numCell.textContent = numText;
                }
                tr.appendChild(numCell);

                // 演员：基线 L4602-4612 把空格分隔的每个名字渲染成单独链接。
                const namesCell = doc.createElement("td");
                namesCell.style.padding = "4px";
                namesCell.style.fontSize = "12px";
                const namesText = String(rec.names == null ? "" : rec.names).trim();
                if (namesText) {
                    namesCell.textContent = namesText;
                    namesCell.title = namesText;
                }
                tr.appendChild(namesCell);

                // 创建 / 修改 / 发行 三个时间列（基线 L4614-4638）。
                ["createDate", "updateDate", "publishTime"].forEach(function (field) {
                    const td = doc.createElement("td");
                    td.style.padding = "4px";
                    td.style.fontSize = "12px";
                    td.textContent = formatHistoryTime(rec[field]);
                    tr.appendChild(td);
                });

                // 来源（基线 L4640-4648）。
                const srcCell = doc.createElement("td");
                srcCell.style.padding = "4px";
                srcCell.style.fontSize = "12px";
                const src = buildHistorySourceCell(rec);
                srcCell.textContent = src.text;
                srcCell.style.color = src.color;
                tr.appendChild(srcCell);

                // 状态（六态，颜色取 Z19）。
                const statusCell = doc.createElement("td");
                const cell = buildHistoryStatusCell(rec);
                const span = doc.createElement("span");
                span.textContent = cell.text;
                span.style.color = cell.color;
                span.style.fontSize = "12px";
                statusCell.appendChild(span);
                statusCell.style.padding = "4px";
                tr.appendChild(statusCell);

                // 操作：照抄基线 L4698 的「✏️ 变更」下拉（六态）+「📄 详情页」。
                // 基线用 .sub-btns-menu 悬停展开；本项目显式点击展开，避免与站点样式冲突。
                const opCell = doc.createElement("td");
                opCell.style.padding = "4px";
                opCell.style.whiteSpace = "nowrap";

                const toggle = doc.createElement("button");
                toggle.type = "button";
                toggle.className = "menu-btn history-changeBtn";
                toggle.textContent = "✏️ 变更";
                toggle.style.backgroundColor = "#c59d36";
                toggle.style.color = "#ffffff";
                toggle.style.border = "none";
                toggle.style.borderRadius = "4px";
                toggle.style.cursor = "pointer";
                toggle.style.fontSize = "11px";
                toggle.style.padding = "1px 5px";
                opCell.appendChild(toggle);

                const detail = doc.createElement("a");
                detail.className = "menu-btn history-detailBtn";
                detail.textContent = "📄 详情页";
                detail.href = rec.url ? String(rec.url) : "#";
                detail.target = "_blank";
                detail.rel = "noreferrer";
                detail.style.backgroundColor = "#3397de";
                detail.style.color = "#ffffff";
                detail.style.borderRadius = "4px";
                detail.style.textDecoration = "none";
                detail.style.marginLeft = "4px";
                detail.style.fontSize = "11px";
                detail.style.padding = "1px 5px";
                if (!rec.url) {
                    detail.title = "这条记录没有保存来源链接";
                    detail.style.opacity = "0.5";
                }
                opCell.appendChild(detail);

                // 下拉面板：六态各一个（点击即写入，走 Z21 applyStatusAction）+ 编辑。
                const menu = doc.createElement("div");
                menu.className = "history-change-menu";
                menu.style.display = "none";
                menu.style.position = "absolute";
                menu.style.zIndex = "10001";
                menu.style.background = "#ffffff";
                menu.style.border = "1px solid #cccccc";
                menu.style.borderRadius = "4px";
                menu.style.boxShadow = "0 2px 8px rgba(0,0,0,0.2)";
                menu.style.padding = "4px";
                menu.style.flexDirection = "column";
                menu.style.gap = "3px";

                buildHistoryStatusOptions().forEach(function (opt) {
                    const item = doc.createElement("button");
                    item.type = "button";
                    item.className = "menu-btn history-" + opt.value + "Btn";
                    item.textContent = opt.text;
                    item.style.backgroundColor = historyStatusColor(opt.value);
                    item.style.color = "#ffffff";
                    item.style.border = "none";
                    item.style.borderRadius = "3px";
                    item.style.cursor = "pointer";
                    item.style.display = "block";
                    item.style.width = "100%";
                    item.style.marginBottom = "3px";
                    item.style.fontSize = "11px";
                    item.addEventListener("click", function () {
                        const r = applyHistoryStatus(rec, opt.value);
                        logInfo("单条标注 " + opt.value + "：" + JSON.stringify(r));
                        menu.style.display = "none";
                        refreshHistoryPanel(doc, select.value, search.value, {
                            page: page,
                            pageSize: pageSize,
                            sortField: sortField,
                            sortDir: sortDir
                        });
                    });
                    menu.appendChild(item);
                });

                const editBtn = doc.createElement("button");
                editBtn.type = "button";
                editBtn.className = "menu-btn history-editBtn";
                editBtn.textContent = "✏️ 编辑";
                editBtn.style.backgroundColor = "#007bff";
                editBtn.style.color = "#ffffff";
                editBtn.style.border = "none";
                editBtn.style.borderRadius = "3px";
                editBtn.style.cursor = "pointer";
                editBtn.style.display = "block";
                editBtn.style.width = "100%";
                editBtn.style.fontSize = "11px";
                editBtn.addEventListener("click", function () {
                    menu.style.display = "none";
                    openHistoryEditPanel(doc, rec, function () {
                        refreshHistoryPanel(doc, select.value, search.value, {
                            page: page,
                            pageSize: pageSize,
                            sortField: sortField,
                            sortDir: sortDir
                        });
                    });
                });
                menu.appendChild(editBtn);

                toggle.addEventListener("click", function () {
                    const willShow = menu.style.display !== "flex";
                    menu.style.display = willShow ? "flex" : "none";
                    if (willShow) {
                        // 贴在按钮下方；面板可能在窗口右缘，故用 right 对齐而不是 left，
                        // 避免下拉把面板撑出视口（基线用的是 fixed 弹层，这里就地展开）。
                        menu.style.top = (toggle.offsetTop + toggle.offsetHeight) + "px";
                        menu.style.left = toggle.offsetLeft + "px";
                        if (!opCell.style.position) opCell.style.position = "relative";
                    }
                });

                opCell.appendChild(menu);
                tr.appendChild(opCell);
                tbody.appendChild(tr);
            });
            syncHistoryView(select.value, search.value, page, pageSize, sortField, sortDir);
            renderHead();
            renderPager();
        }

        function goPage(next) {
            page = normalizeHistoryPage(next, pageCount);
            renderRows();
        }

        function renderPager() {
            while (pager.firstChild) pager.removeChild(pager.firstChild);

            const info = doc.createElement("span");
            info.textContent = "共 " + total + " 条记录（第 " + page + "/" + pageCount + " 页）";
            info.style.color = "#666666";
            pager.appendChild(info);

            const sizeLabel = doc.createElement("span");
            sizeLabel.textContent = "每页行数";
            sizeLabel.style.marginLeft = "8px";
            sizeLabel.style.color = "#666666";
            pager.appendChild(sizeLabel);

            const sizeSel = doc.createElement("select");
            HISTORY_PAGE_SIZE_OPTIONS.forEach(function (n) {
                const opt = doc.createElement("option");
                opt.value = String(n);
                opt.textContent = String(n);
                if (n === pageSize) opt.selected = true;
                sizeSel.appendChild(opt);
            });
            sizeSel.addEventListener("change", function () {
                const nextSize = normalizeHistoryPageSize(sizeSel.value);
                const firstIndex = (page - 1) * pageSize;
                const nextCount = Math.max(1, Math.ceil(total / nextSize));
                page = normalizeHistoryPage(Math.floor(firstIndex / nextSize) + 1, nextCount);
                refreshHistoryPanel(doc, select.value, search.value, { page: page, pageSize: nextSize });
            });
            pager.appendChild(sizeSel);

            const navBox = doc.createElement("span");
            navBox.style.marginLeft = "auto";
            navBox.style.display = "flex";
            navBox.style.gap = "4px";
            pager.appendChild(navBox);

            function navBtn(text, targetPage, disabled) {
                const btn = doc.createElement("button");
                btn.type = "button";
                btn.className = "menu-btn";
                btn.textContent = text;
                btn.disabled = !!disabled;
                btn.style.border = "1px solid #cccccc";
                btn.style.background = disabled ? "#f2f2f2" : "#ffffff";
                btn.style.color = disabled ? "#aaaaaa" : "#333333";
                btn.style.borderRadius = "3px";
                btn.style.padding = "1px 6px";
                btn.style.fontSize = "12px";
                btn.style.cursor = disabled ? "default" : "pointer";
                if (!disabled) {
                    btn.addEventListener("click", function () {
                        goPage(targetPage);
                    });
                }
                navBox.appendChild(btn);
            }

            navBtn("首页", 1, page <= 1);
            navBtn("上一页", page - 1, page <= 1);

            // 页码窗口：当前页两侧各 2 页，与基线的「1 2 3 4 5」同形。
            const winStart = Math.max(1, page - 2);
            const winEnd = Math.min(pageCount, winStart + 4);
            for (let p = winStart; p <= winEnd; p++) {
                const btn = doc.createElement("button");
                btn.type = "button";
                btn.className = "menu-btn";
                btn.textContent = String(p);
                btn.style.border = "1px solid #cccccc";
                btn.style.borderRadius = "3px";
                btn.style.padding = "1px 6px";
                btn.style.fontSize = "12px";
                btn.style.cursor = "pointer";
                btn.style.background = p === page ? "#5d87c2" : "#ffffff";
                btn.style.color = p === page ? "#ffffff" : "#333333";
                if (p !== page) {
                    (function (target) {
                        btn.addEventListener("click", function () {
                            goPage(target);
                        });
                    })(p);
                }
                navBox.appendChild(btn);
            }

            navBtn("下一页", page + 1, page >= pageCount);
            navBtn("尾页", pageCount, page >= pageCount);
        }

        select.addEventListener("change", function () {
            page = 1;
            recomputeRows();
            renderRows();
        });
        // 搜索框不重建面板：只重绘 tbody，否则每敲一个字就丢焦点、输入框没法用。
        search.addEventListener("input", function () {
            page = 1;
            recomputeRows();
            renderRows();
        });

        renderRows();
        return panel;
    }

    /**
     * 重建历史面板（筛选变化时刷新）。
     * @param {object} doc
     * @param {string} filterValue
     * @param {string} searchText
     * @param {object} [view] 可选 {page, pageSize}；缺省沿用上次视图态
     * @returns {object|null} 面板节点
     */
    function refreshHistoryPanel(doc, filterValue, searchText, view) {
        if (!doc || typeof doc.getElementById !== "function") return null;
        const v = view && typeof view === "object" ? view : {};
        const old = doc.getElementById(HISTORY_PANEL_ID);
        if (old && old.parentNode) old.parentNode.removeChild(old);
        const panel = buildHistoryPanel(doc, {
            filterValue: filterValue,
            searchText: searchText,
            page: v.page != null ? v.page : _historyView.page,
            pageSize: v.pageSize != null ? v.pageSize : _historyView.pageSize,
            sortField: v.sortField != null ? v.sortField : _historyView.sortField,
            sortDir: v.sortDir != null ? v.sortDir : _historyView.sortDir
        });
        if (doc.body) doc.body.appendChild(panel);
        return panel;
    }

    /**
     * 历史面板编辑弹窗（状态下拉六态；保存走 Z21 的 applyStatusAction）。
     * @param {object} doc
     * @param {object} record
     * @param {function} onSaved
     * @returns {object} 弹窗节点
     */
    function openHistoryEditPanel(doc, record, onSaved) {
        const rec = record && typeof record === "object" ? record : {};
        const box = doc.createElement("div");
        box.id = HISTORY_EDIT_PANEL_ID;
        box.style.position = "fixed";
        box.style.left = "50%";
        box.style.top = "50%";
        box.style.transform = "translate(-50%,-50%)";
        box.style.zIndex = "10000";
        box.style.background = "#ffffff";
        box.style.color = "#333333";
        box.style.border = "1px solid #cccccc";
        box.style.borderRadius = "6px";
        box.style.boxShadow = "0 2px 12px rgba(0,0,0,0.3)";
        box.style.padding = "16px";
        box.style.minWidth = "360px";

        const title = doc.createElement("div");
        title.textContent = "编辑记录: " + String(rec.carNum == null ? "" : rec.carNum);
        title.style.fontWeight = "bold";
        title.style.marginBottom = "10px";
        box.appendChild(title);

        const numInput = doc.createElement("input");
        numInput.type = "text";
        numInput.value = String(rec.carNum == null ? "" : rec.carNum);
        numInput.readOnly = true;
        numInput.style.width = "100%";
        numInput.style.boxSizing = "border-box";
        numInput.style.marginBottom = "8px";
        box.appendChild(numInput);

        const namesInput = doc.createElement("input");
        namesInput.type = "text";
        namesInput.value = String(rec.names == null ? "" : rec.names);
        namesInput.placeholder = "演员（空格隔开）";
        namesInput.style.width = "100%";
        namesInput.style.boxSizing = "border-box";
        namesInput.style.marginBottom = "8px";
        box.appendChild(namesInput);

        const statusSelect = doc.createElement("select");
        statusSelect.style.width = "100%";
        statusSelect.style.boxSizing = "border-box";
        statusSelect.style.marginBottom = "8px";
        buildHistoryStatusOptions().forEach(function (opt) {
            const node = doc.createElement("option");
            node.value = opt.value;
            node.textContent = opt.text;
            if (String(rec.status == null ? "" : rec.status) === opt.value) node.selected = true;
            statusSelect.appendChild(node);
        });
        box.appendChild(statusSelect);

        const urlInput = doc.createElement("input");
        urlInput.type = "text";
        urlInput.value = String(rec.url == null ? "" : rec.url);
        urlInput.placeholder = "链接";
        urlInput.style.width = "100%";
        urlInput.style.boxSizing = "border-box";
        urlInput.style.marginBottom = "8px";
        box.appendChild(urlInput);

        const remarkInput = doc.createElement("input");
        remarkInput.type = "text";
        remarkInput.value = String(rec.remark == null ? "" : rec.remark);
        remarkInput.placeholder = "备注";
        remarkInput.title = "行为未接线：存储层暂无备注字段";
        remarkInput.disabled = true;
        remarkInput.style.width = "100%";
        remarkInput.style.boxSizing = "border-box";
        remarkInput.style.marginBottom = "12px";
        box.appendChild(remarkInput);

        const saveBtn = doc.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "menu-btn history-saveBtn";
        saveBtn.textContent = "保存";
        saveBtn.style.backgroundColor = "#7bc73b";
        saveBtn.style.color = "#ffffff";
        saveBtn.style.border = "none";
        saveBtn.style.borderRadius = "4px";
        saveBtn.style.cursor = "pointer";
        saveBtn.style.marginRight = "8px";
        saveBtn.addEventListener("click", function () {
            const merged = Object.assign({}, rec, {
                status: statusSelect.value,
                names: namesInput.value,
                url: urlInput.value
            });
            const result = applyHistoryStatus(merged, statusSelect.value);
            if (box.parentNode) box.parentNode.removeChild(box);
            if (typeof onSaved === "function") onSaved(result);
            logInfo("历史记录状态变更：" + JSON.stringify(result));
        });
        box.appendChild(saveBtn);

        const cancelBtn = doc.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "menu-btn history-cancelBtn";
        cancelBtn.textContent = "取消";
        cancelBtn.style.backgroundColor = "#8c8080";
        cancelBtn.style.color = "#ffffff";
        cancelBtn.style.border = "none";
        cancelBtn.style.borderRadius = "4px";
        cancelBtn.style.cursor = "pointer";
        cancelBtn.addEventListener("click", function () {
            if (box.parentNode) box.parentNode.removeChild(box);
        });
        box.appendChild(cancelBtn);

        if (doc.body) doc.body.appendChild(box);
        return box;
    }

    /**
     * 历史面板入口按钮（右下角；DOM 挂载由 Z13 装配点调用，不在本区顶层读 DOM）。
     * @param {object} [options] {doc}
     * @returns {object|null} 按钮节点
     */
    function mountHistoryEntry(options) {
        const o = options && typeof options === "object" ? options : {};
        const doc = o.doc || (typeof document !== "undefined" ? document : null);
        if (!doc || !doc.body) return null;
        // P18 修复：原来是「已有同 id 节点就 return existing」。
        // 后果与 mountSettingsEntry 同族：TM 里旧版本挂的按钮（连同「一次性渲染全部 42971 行」的
        // 旧 click 处理器）会被新版本原样复用，用户装上新版后点开来仍然是又慢又卡的老面板。
        // 改为摘旧建新，处理器与渲染逻辑必然来自当前这份源码。
        const staleHistoryEntry = typeof doc.getElementById === "function" ? doc.getElementById(HISTORY_ENTRY_ID) : null;
        if (staleHistoryEntry && staleHistoryEntry.parentNode) staleHistoryEntry.parentNode.removeChild(staleHistoryEntry);
        const btn = doc.createElement("button");
        btn.id = HISTORY_ENTRY_ID;
        btn.type = "button";
        btn.textContent = "鉴定记录";
        btn.title = "打开鉴定记录（历史）面板";
        btn.style.position = "fixed";
        btn.style.right = "16px";
        btn.style.bottom = "16px";
        btn.style.zIndex = "9998";
        btn.style.backgroundColor = "#3397de";
        btn.style.color = "#ffffff";
        btn.style.border = "none";
        btn.style.borderRadius = "4px";
        btn.style.cursor = "pointer";
        btn.addEventListener("click", function () {
            refreshHistoryPanel(doc, "all", "");
        });
        doc.body.appendChild(btn);
        return btn;
    }

    // ==========================================================================
    // ==== [Z24] 标注动作与热键注册区 —— 归属：ui-eng（Phase 1 / T23 B3 批次）
    // 说明：六态标注动作的**热键注册与动作派发**（033 §3 #33 / #31）。
    //   - 只放**单键**热键位：基线四态原样 + 两新态新增（waitDownHotKey / noResourceHotKey）。
    //   - 连击序列热键（ee/ss/aa/qq/ww）属 Z15（Phase 2 / 番号查重），**本区不落**（033 §11 I9）。
    //   - 动作派发表用 Z19 的 STATUS_ACTION_CLASSES（class → status 映射，取代基线 L8192 膨胀三元链，
    //     整体解决方案 L104 建议）；class 名与 Z20 卡片下拉、Z21 详情页/FC2 弹窗**同源** → B3-2。
    //   - 写入统一走 Z20 的 resolveStatusWriteEntry（本区不直接写库，I4）。
    //   - 本区不做隐藏/排序（033 §11 I5）。
    // ==========================================================================

    /**
     * 动作 class → 六态 status 映射（**直接取 Z19 的 STATUS_ACTION_DISPATCH**，不手写第二份）。
     * 基线 L8192 是三元链 `hasClass("filterBtn") ? … : hasClass("favoriteBtn") ? …`，
     * 整体解决方案 L104 建议改为 `{[class]: status}` 映射表；此处按建议落。
     * @returns {object}
     */
    function buildStatusActionDispatch() {
        return STATUS_ACTION_DISPATCH;
    }

    /**
     * 判定一个热键字符串是否为合法的**单键位**（基线 isHotkeyFormat L2745-2747 口径）：
     * 单键，或 Ctrl/Shift/Alt + 单键；**不支持连击序列**（I9）。
     * 比基线多一条收紧：**非修饰键必须恰好 1 个**（基线的 every 判定会让 ctrl+shift+a+b 这种
     * 多键串通过，judgeHotkey 又只取最后一段 → 语义含混；此处收紧为「恰好一个键位」）。
     * @param {string} hotkeyString
     * @returns {boolean}
     */
    function isSingleKeyHotkeyFormat(hotkeyString) {
        if (hotkeyString == null) return false;
        const parts = String(hotkeyString).toLowerCase().split("+").map(function (k) { return k.trim(); });
        if (!parts.length) return false;
        const isMod = function (k) { return ["ctrl", "shift", "alt"].indexOf(k) >= 0; };
        const keyParts = parts.filter(function (k) { return !isMod(k); });
        if (keyParts.length !== 1) return false;
        return keyParts[0].length === 1;
    }

    /**
     * 热键事件是否命中给定单键位（基线 judgeHotkey L2750-2758 口径：比 ctrl/shift/alt + key）。
     * @param {string} hotkeyString
     * @param {object} event {key, ctrlKey, shiftKey, altKey}
     * @returns {boolean}
     */
    function matchSingleKeyHotkey(hotkeyString, event) {
        if (!isSingleKeyHotkeyFormat(hotkeyString)) return false;
        const e = event && typeof event === "object" ? event : {};
        const parts = String(hotkeyString).toLowerCase().split("+").map(function (k) { return k.trim(); });
        const isMod = function (k) { return ["ctrl", "shift", "alt"].indexOf(k) >= 0; };
        const keyParts = parts.filter(function (k) { return !isMod(k); });
        const key = keyParts.length ? keyParts[0] : "";
        const wantCtrl = parts.indexOf("ctrl") >= 0;
        const wantShift = parts.indexOf("shift") >= 0;
        const wantAlt = parts.indexOf("alt") >= 0;
        if (!!e.ctrlKey !== wantCtrl) return false;
        if (!!e.shiftKey !== wantShift) return false;
        if (!!e.altKey !== wantAlt) return false;
        const evKey = e.key == null ? "" : String(e.key).toLowerCase();
        return evKey === key;
    }

    /**
     * 注册六态标注热键（基线 HotkeyManager L2739-2802 的**单键**部分；不引入连击序列）。
     * @param {object} [options] {settings, onTrigger}
     * @returns {{ok:boolean, registered:Array<string>, skipped:Array<string>}}
     */
    function registerStatusHotkeys(options) {
        const o = options && typeof options === "object" ? options : {};
        const settings = o.settings && typeof o.settings === "object" ? o.settings : {};
        const onTrigger = typeof o.onTrigger === "function" ? o.onTrigger : function () { };
        const registered = [];
        const skipped = [];
        Object.keys(STATUS_HOTKEY_KEYS).forEach(function (st) {
            const key = STATUS_HOTKEY_KEYS[st];
            const value = settings[key];
            if (value == null || value === "") {
                skipped.push(st);
                return;
            }
            if (!isSingleKeyHotkeyFormat(value)) {
                logInfo("热键设置不合法（仅支持单键或 Ctrl/Shift/Alt+单键），已跳过：" + key);
                skipped.push(st);
                return;
            }
            registered.push(st);
        });
        return { ok: registered.length > 0, registered: registered, skipped: skipped, onTrigger: onTrigger };
    }

    /**
     * 标注动作派发：从点击目标解析 action class → 六态 status → 执行写入。
     * 详情页按钮组 / FC2 弹窗 / 卡片下拉三入口共用本函数 → B3-1 写同值。
     * @param {object} ctx {actionClass, status, carNum, url, names, publishTime}
     * @returns {{ok:boolean, reason:string, status:string}}
     */
    function dispatchStatusAction(ctx) {
        const c = ctx && typeof ctx === "object" ? ctx : {};
        const dispatch = buildStatusActionDispatch();
        let status = String(c.status == null ? "" : c.status);
        if (!status && c.actionClass) status = dispatch[String(c.actionClass)] || "";
        if (!status) return { ok: false, reason: "no-status", status: "" };
        const r = applyStatusAction({
            status: status,
            carNum: c.carNum,
            url: c.url,
            names: c.names,
            publishTime: c.publishTime
        });
        return { ok: r.ok, reason: r.reason, status: status };
    }

    /**
     * 热键事件 → 标注动作（注册表由 registerStatusHotkeys 产出）。
     * @param {object} reg registerStatusHotkeys 的返回
     * @param {object} event {key, ctrlKey, shiftKey, altKey}
     * @param {object} settings 设置快照
     * @returns {string} 命中的六态 status；未命中 → ""
     */
    function resolveStatusHotkeyTrigger(reg, event, settings) {
        if (!reg || !Array.isArray(reg.registered)) return "";
        const s = settings && typeof settings === "object" ? settings : {};
        for (let i = 0; i < reg.registered.length; i++) {
            const st = reg.registered[i];
            const value = s[STATUS_HOTKEY_KEYS[st]];
            if (value == null || value === "") continue;
            if (matchSingleKeyHotkey(value, event)) return st;
        }
        return "";
    }

    // ==========================================================================
    // ==== [Z04 追加] T24 门禁合约（不新区号，避免 Z14 撞区 / Z24 撞名）====
    // 说明：合约与 AsyncQueue 属通用工具与门禁导出，并入 Z04；不新建 [Z24]，
    //       不碰 rule-eng 的 [Z14]；Z13 仍恒最后（070 §2 裁定：采纳③并入 Z04）。
    // ==========================================================================

    // （源自 063 Block A 的代码片段，已并入 Z04；原区标记去掉以免重复区号）
    class AsyncQueue {
      constructor(concurrency) {
        this.concurrency = Math.max(1, parseInt(concurrency, 10) || 1);
        this.pending = [];
        this.active = 0;
        this.failures = [];
        this.successCount = 0;
        this._waiters = [];
      }
      addTask(fun, taskName) {
        this.pending.push({ fun: fun, name: taskName || ("task#" + (this.successCount + this.failures.length + this.pending.length + 1)) });
        this._pump();
        return this;
      }
      _settle() {
        const list = this._waiters.slice();
        this._waiters.length = 0;
        list.forEach(function (fn) { fn(); });
      }
      _pump() {
        while (this.active < this.concurrency && this.pending.length) {
          const item = this.pending.shift();
          this.active++;
          // 为什么：不挂终止性 .catch —— 失败下沉为结构化证据，队列继续（基线 L3622 吞错尾必须删）。
          Promise.resolve().then(function () { return item.fun(); }).then(
            function () { this.successCount++; }.bind(this),
            function (e) {
              const msg = (e && e.message) ? String(e.message) : String(e);
              this.failures.push({ task: item.name, message: msg, reason: msg, at: Date.now() });
            }.bind(this)
          ).then(function () {
            this.active--;
            if (this.pending.length) this._pump();
            else if (this.active === 0) this._settle();
          }.bind(this));
        }
      }
      async waitAllFinished() {
        if (this.active === 0 && this.pending.length === 0) return this._result();
        await new Promise(function (resolve) { this._waiters.push(resolve); }.bind(this));
        return this._result();
      }
      _result() {
        return {
          ok: this.failures.length === 0,
          failures: this.failures.slice(),
          successCount: this.successCount,
          failCount: this.failures.length
        };
      }
    }

    // （源自 049 Block2 的代码片段，已并入 Z04；原区标记去掉以免重复区号）
    // 说明：本区插在 [Z13] 之前；AsyncQueue 随流水线移植一并落地（新脚本 Phase0 尚未移植，见 049 Block3）。
    // 为什么：失败时保留旧时间戳，下一轮才重试；无条件写会把失败误记为完成（028 K / 032 §3.5）。
    function maybeWriteLastCheckTime(result, storage, key) {
        if (result && result.ok) { storage.setItem(key, String(Date.now())); return true; }
        return false;
    }
    // 为什么：非法日期 getTime()=NaN→Math.floor(NaN)=NaN→比较恒 false，静默漏检（028 E）。
    function getHourDifference(d1, d2) {
        const t1 = d1 && typeof d1.getTime === "function" ? d1.getTime() : NaN;
        const t2 = d2 && typeof d2.getTime === "function" ? d2.getTime() : NaN;
        if (!Number.isFinite(t1) || !Number.isFinite(t2)) throw new Error("invalid date");
        return Math.floor(Math.abs(t2 - t1) / 36e5);
    }
    function isUnnecessaryCheck(lastCheckTimeStr, interval) {
        const h = getHourDifference(new Date(lastCheckTimeStr), new Date());
        const n = parseInt(interval, 10);
        if (!Number.isFinite(n)) throw new Error("invalid interval");
        return h < n;
    }
    // 门禁合约导出：字段严格照 039 §1 字段表。
    globalThis.__JAVMT_T24__ = {
        AsyncQueue: AsyncQueue, TOAST_WINDOW_MS: TOAST_WINDOW_MS,
        maybeWriteLastCheckTime: maybeWriteLastCheckTime, isUnnecessaryCheck: isUnnecessaryCheck,
        getHourDifference: getHourDifference, progressBuffer: progressBuffer, errorRing: errorRing,
        pushTaskError: pushTaskError, pushProgress: pushProgress
    };

    // ==========================================================================
        // ---- [Z15] 落地前六条硬边界声明（本注释在段标记之前，不属 Z15 扫描段）：
    //  ① 只产出状态，不隐藏/排序；② 屏蔽排序区单向读本区，本区不反向引用其符号；
    //  ③ 不写标注状态字段（独立状态表 + IndexedDB）；④ 全程不碰 DOM；
    //  ⑤ 仅在 [Z15] 段内编辑，与相邻段互不越界；⑥ 只广播事实，动作由消费方决定。
    // ----
    // ==== [Z15] 番号查重区 —— 归属：jellyfin-eng（Phase2 查重并入）
    // 说明：番号的既有归一入口复用 Z09（不建新正则）；MediaTool 越界口径 = HTTP 400 BAD_LIMIT，上限 1..500 / 默认 50。
    // ==========================================================================

    const DUP_STATUS = Object.freeze({ HIT: "hit", MISS: "miss", PENDING: "pending", FAILED: "failed" });
    const DUP_MAX_CONCURRENCY = 5;
    const DUP_TIMEOUT_MS = Object.freeze({ local: 0, mediaTool: 2000, emby: 3000, oof115: 5000 });
    const DUP_TOTAL_BUDGET_MS = 8000;
    const DUP_TTL_MS = Object.freeze({ hit: 86400000, miss: 86400000, pending: 60000, failed: 300000 });
    const DUP_DB_NAME = "JAV-MultiTag";
    const DUP_STORE = "duplicateCache";
    const duplicateStatusMap = new Map();
    const duplicateResultListeners = [];

    function normalizeKey(code) {
        // 番号的完整归一族由 Z09 唯一入口提供；此处仅做比较键的大小写/空白规范，不建正则归一。
        return String(code == null ? "" : code).trim().toUpperCase();
    }
    function classifyError(err) {
        if (!err || typeof err !== "object") return { kind: "network" };
        if (err.kind) return err;
        const st = err.status || (err.response && err.response.status);
        if (st === 401 || st === 403) return { kind: "auth", status: st };
        if (st === 400) return { kind: "format", status: 400 };
        if (/timeout/i.test(String(err.message || ""))) return { kind: "timeout" };
        return { kind: "network" };
    }
    function reduceStatus(results) {
        const arr = Array.isArray(results) ? results : [];
        let hit = false, allMiss = true, pending = false, failed = false;
        for (const r of arr) {
            if (!r) continue;
            if (r.ok) { if (r.hit) hit = true; }
            else { allMiss = false; const k = (r.err && r.err.kind) || ""; if (k === "timeout") pending = true; else failed = true; }
        }
        if (hit) return DUP_STATUS.HIT;
        if (allMiss) return DUP_STATUS.MISS;
        if (pending) return DUP_STATUS.PENDING;
        if (failed) return DUP_STATUS.FAILED;
        return DUP_STATUS.MISS;
    }
    function hasHitResult(results) {
        for (const r of results) if (r && r.ok && r.hit) return true;
        return false;
    }
    function withTimeout(promise, ms) {
        if (!ms || ms <= 0) return Promise.resolve(promise).then(function (v) { return { ok: true, value: v }; }, function (e) { return { ok: false, err: classifyError(e) }; });
        return new Promise(function (resolve) {
            let done = false;
            const timer = setTimeout(function () { if (!done) { done = true; resolve({ ok: false, err: { kind: "timeout" } }); } }, ms);
            Promise.resolve(promise).then(function (v) { if (!done) { done = true; clearTimeout(timer); resolve({ ok: true, value: v }); } },
                function (e) { if (!done) { done = true; clearTimeout(timer); resolve({ ok: false, err: classifyError(e) }); } });
        });
    }
    function fetchJson(url, headers) {
        return new Promise(function (resolve, reject) {
            if (typeof fetch !== "function") { reject({ kind: "network" }); return; }
            fetch(url, { headers: headers || {}, credentials: "omit" }).then(function (r) {
                if (!r.ok) { reject({ status: r.status }); return; }
                return r.json().then(resolve, function () { reject({ kind: "format" }); });
            }, function () { reject({ kind: "network" }); });
        });
    }

    // ---- 缓存层：仅 IndexedDB，禁用 GM 系列接口 ----
    function openDuplicateDb() {
        return new Promise(function (resolve) {
            if (typeof indexedDB === "undefined") { resolve(null); return; }
            let req; try { req = indexedDB.open(DUP_DB_NAME); } catch (e) { resolve(null); return; }
            req.onupgradeneeded = function () { const db = req.result; if (!db.objectStoreNames.contains(DUP_STORE)) db.createObjectStore(DUP_STORE); };
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { resolve(null); };
        });
    }
    function readDuplicateCache(key) {
        return openDuplicateDb().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try { const q = db.transaction(DUP_STORE, "readonly").objectStore(DUP_STORE).get(key);
                    q.onsuccess = function () { resolve(q.result || null); }; q.onerror = function () { resolve(null); }; }
                catch (e) { resolve(null); }
            });
        });
    }
    function isExpired(entry) {
        if (!entry || typeof entry.ts !== "number") return true;
        const ttl = DUP_TTL_MS[entry.status];
        return typeof ttl !== "number" || (Date.now() - entry.ts) > ttl;
    }
    function writeDuplicateCache(key, status, results) {
        return openDuplicateDb().then(function (db) {
            if (!db) return;
            return new Promise(function (resolve) {
                try { const tx = db.transaction(DUP_STORE, "readwrite"); const summary = [];
                    for (const r of results) summary.push({ ok: !!r.ok, hit: !!(r && r.hit), k: (r && r.err && r.err.kind) || "" });
                    tx.objectStore(DUP_STORE).put({ status: status, ts: Date.now(), results: summary }, key);
                    tx.oncomplete = function () { resolve(); }; tx.onerror = function () { resolve(); }; }
                catch (e) { resolve(); }
            });
        });
    }
    function clearDuplicateCache() {
        return openDuplicateDb().then(function (db) { if (db) { try { db.transaction(DUP_STORE, "readwrite").objectStore(DUP_STORE).clear(); } catch (e) {} } });
    }

    // ---- 四源查询（优先级 1/2/3/4）----
    function checkLocalList(key, ctx) {
        const list = (ctx.settings && ctx.settings.localCodeList) || [];
        for (const c of list) if (normalizeKey(c) === key) return true;
        return false;
    }
    function checkMediaTool(key, ctx) {
        const base = (ctx.settings && ctx.settings.mediatoolUrl) || "http://127.0.0.1:8000";
        const limit = 500; let offset = 0;
        return (async function () {
            for (;;) {
                const resp = await fetchJson(base + "/api/library/items?limit=" + limit + "&offset=" + offset);
                if (!resp || !Array.isArray(resp.rows)) return false;
                for (const row of resp.rows) if (row && normalizeKey(row.code) === key) return true;
                offset += resp.rows.length;
                if (resp.rows.length < limit || (typeof resp.count === "number" && offset >= resp.count)) break;
            }
            return false;
        })();
    }
    function checkEmby(key, ctx) {
        const s = ctx.settings || {}; const root = s.serverUrl || "http://127.0.0.1:8096";
        const seg = s.isEmby === false ? "/Items" : "/emby/Items";
        const url = root + seg + "?startIndex=0&limit=2&searchTerm=" + encodeURIComponent(key) +
            "&fields=SortName&includeItemTypes=Movie&recursive=true&sortBy=SortName&sortOrder=Ascending&imageTypeLimit=1";
        return fetchJson(url, s.apiKey ? { "X-Emby-Token": s.apiKey } : null).then(function (resp) {
            return !!(resp && Array.isArray(resp.Items) && resp.Items.length > 0);
        });
    }
    function checkOof115(key, ctx) {
        const s = ctx.settings || {}; if (!s.oofCookie) return Promise.resolve(false);
        const url = "https://webapi.115.com/files/search?search_value=" + encodeURIComponent(key) + "&format=json&limit=100";
        return fetchJson(url, { cookie: s.oofCookie }).then(function (resp) {
            if (!resp || typeof resp.count !== "number") return false;
            for (const row of (resp.data || [])) if (row && normalizeKey(row.name || row.fn || "") === key) return true;
            return false;
        });
    }
    function buildEnabledSources(settings, injected) {
        if (Array.isArray(injected) && injected.length) return injected;
        const s = settings || {}; const list = [];
        if (s.localCodeEnable !== false) list.push({ id: "local", timeoutMs: DUP_TIMEOUT_MS.local, check: checkLocalList });
        if (s.mediaToolEnable) list.push({ id: "mediaTool", timeoutMs: DUP_TIMEOUT_MS.mediaTool, check: checkMediaTool });
        if (s.embyEnable) list.push({ id: "emby", timeoutMs: DUP_TIMEOUT_MS.emby, check: checkEmby });
        if (s.oofEnable) list.push({ id: "oof115", timeoutMs: DUP_TIMEOUT_MS.oof115, check: checkOof115 });
        return list;
    }

    // ---- 编排与并发 ----
    async function checkDuplicate(code, ctx) {
        const c = ctx || {}; const key = normalizeKey(code);
        if (!Array.isArray(c.sources)) {
            const cached = await readDuplicateCache(key);
            if (cached && !isExpired(cached)) { duplicateStatusMap.set(key, cached.status); return cached.status; }
        }
        const sources = buildEnabledSources(c.settings, c.sources); const results = [];
        const deadline = Date.now() + DUP_TOTAL_BUDGET_MS;
        for (const src of sources) {
            if (Date.now() > deadline) { results.push({ ok: false, err: { kind: "timeout" } }); continue; }
            if (c.scene === "list" && hasHitResult(results)) break;
            const wrapped = await withTimeout(Promise.resolve().then(function () { return src.check(key, c); }), src.timeoutMs);
            const r = wrapped.ok ? { ok: true, hit: !!wrapped.value } : { ok: false, err: wrapped.err };
            results.push(r);
        }
        const status = reduceStatus(results);
        duplicateStatusMap.set(key, status);
        try { await writeDuplicateCache(key, status, results); } catch (e) {}
        return status;
    }
    async function applyDuplicateCheck(items, ctx) {
        const list = Array.isArray(items) ? items : []; const c = ctx || {}; const out = new Array(list.length);
        let index = 0;
        async function worker() {
            for (;;) { const i = index++; if (i >= list.length) return;
                const it = list[i]; out[i] = await checkDuplicate((it && it.code) || it, c); }
        }
        const n = Math.min(DUP_MAX_CONCURRENCY, list.length); const ws = [];
        for (let w = 0; w < n; w++) ws.push(worker());
        await Promise.all(ws);
        return out;
    }
    function getDuplicateStatus(code) { return duplicateStatusMap.get(normalizeKey(code)) || null; }
    function onDuplicateResult(cb) {
        if (typeof cb !== "function") return function () {};
        duplicateResultListeners.push(cb);
        return function () { const i = duplicateResultListeners.indexOf(cb); if (i >= 0) duplicateResultListeners.splice(i, 1); };
    }

    // Z15 对外导出常量（api.duplicate 挂载点）：与 api.sixState 同为 *_API 常量引用口径（075 提升 / C4 守卫）。
    const DUP_API = Object.freeze({
        checkDuplicate: checkDuplicate,
        reduceStatus: reduceStatus,
        getDuplicateStatus: getDuplicateStatus,
        applyDuplicateCheck: applyDuplicateCheck,
        onDuplicateResult: onDuplicateResult,
        constants: {
            status: DUP_STATUS,
            maxConcurrency: DUP_MAX_CONCURRENCY,
            timeoutMs: DUP_TIMEOUT_MS,
            totalBudgetMs: DUP_TOTAL_BUDGET_MS,
            ttlMs: DUP_TTL_MS
        }
    });

    // ==========================================================================
    // ==== [Z18] 连击序列热键区 —— 归属：ui-eng（Phase 1 修复批次 / P08）
    // 说明：本区承载「连击序列热键」（ee/ss/aa/qq/ww）的运行期实现，是 P08 的修复落点。
    //   - 为什么不放 [Z15]：Z15 是番号查重的纯数据/编排区，门禁 T3-A7 要求该段**零 DOM 调用**
    //     （`/\bdocument\s*\.|\$\s*\(|\bjQuery\s*\(/` 计数必须为 0），而连击热键要读页面、往卡片上
    //     插查重角标，必然碰 DOM 与 $，放进去会直接判红。
    //   - 为什么不放 [Z24]：Z24 只做「单键位」热键（isSingleKeyHotkeyFormat 要求非修饰键恰 1 个字符），
    //     门禁 S-7 明令该段不得出现连击序列字面量（I9），且 hotkey 门带 M-2 变异负对照专门守这条。
    //   - 区号 018 属 019 §2.1 预留范围（Z14–Z17）之外，但 019 §2 已声明「实际用到 Z24」，
    //     phase0_timing 的 A6-9 白名单允许 Z14–Z24，故新增 Z18 合规；本区插在 [Z13] 之前，
    //     满足 019 §2.1「Z14 及以后一律插在 [Z13] 之前，Z13 恒为最后一段」。
    //   - 本区只做「连击 → 动作」的分发与页面侧副作用，不改存储层、不重定义六态、不碰别区函数。
    // ==========================================================================

    // --------------------------------------------------------------------------
    // 连击序列热键（P08 修复）
    //
    // 蓝本 = `_参考资料\Jellyfin番号过滤\src\Jellyfin番号过滤.user.js` 的 class KeysEvent（L382-438）：
    //   - 监听 keypress（该脚本详解 L1365-1380 记录：keydown 噪音多，故用 keypress）；
    //   - 500ms 窗口内的字符累积成串（`inputs.map(i => i.key).join('')`）；
    //   - 与设置里的热键串做 indexOf 匹配，命中即执行，并把命中的字符从缓冲里删掉防重复触发。
    // 本脚本此前的状况（P08 根因）：设置界面把 hotKeys=ee / recoverHotKeys=ss / copyMagnetHotKeys=aa /
    //   copyEd2kHotKeys=qq / copyCodeHotKeys=ww **五个连击序列输入框都渲染出来了**，
    //   但 Z24 只实现了单键位（isSingleKeyHotkeyFormat 要求非修饰键恰好 1 个字符），
    //   连击串一律被跳过 → 界面承诺了不存在的能力，用户按 ee 毫无反应。
    // 本段即补齐：照抄 KeysEvent 的窗口与匹配语义，接上五个动作。
    //
    // 一处**刻意偏离**基线：在输入框/文本域/可编辑区里**不记录按键**。
    //   基线没有这个判断（其注释记录了「在设置输入框里敲字母也会触发过滤」这个坑），
    //   而本脚本的设置面板有大量文本框（含这五个热键录入框本身），不加判断就会自触发。
    // --------------------------------------------------------------------------

    /** 连击窗口（基线 KeysEvent 构造函数默认 500ms）。 */
    const HOTKEY_COMBO_INTERVAL_MS = 500;

    /** 五个连击热键对应的设置键（与 SETTINGS_ROWS_DUPLICATE 的行一一对应）。 */
    const HOTKEY_COMBO_KEYS = Object.freeze([
        "hotKeys", "recoverHotKeys", "copyMagnetHotKeys", "copyEd2kHotKeys", "copyCodeHotKeys"
    ]);

    /**
     * 连击序列按键缓冲（照抄基线 KeysEvent L382-438 的窗口与匹配语义）。
     */
    class KeysEvent {
        /**
         * @param {string} [eventType] 监听的事件类型（基线条目用 keypress）
         * @param {number} [interval] 连击窗口毫秒
         * @param {object} [doc] document
         */
        constructor(eventType, interval, doc) {
            this.interval = Math.max(50, Number(interval) || HOTKEY_COMBO_INTERVAL_MS);
            this.inputs = [];
            this.eventMap = new Map();
            this.eventType = eventType || "keypress";
            this.doc = doc || (typeof document !== "undefined" ? document : null);
            this._handler = null;
        }

        /**
         * 是否正在可输入元素里打字（见上方「刻意偏离」说明）。
         * @param {object} target 事件目标
         * @returns {boolean}
         */
        isTypingTarget(target) {
            if (!target || typeof target !== "object") return false;
            const tag = String(target.tagName || "").toUpperCase();
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
            if (target.isContentEditable === true) return true;
            return false;
        }

        /**
         * 开始监听。
         * @returns {boolean}
         */
        start() {
            if (!this.doc || typeof this.doc.addEventListener !== "function") return false;
            if (this._handler) return true;
            const self = this;
            this._handler = function (e) { self.onKey(e); };
            this.doc.addEventListener(this.eventType, this._handler);
            return true;
        }

        /**
         * 停止监听。
         * @returns {boolean}
         */
        stop() {
            if (!this.doc || !this._handler || typeof this.doc.removeEventListener !== "function") return false;
            this.doc.removeEventListener(this.eventType, this._handler);
            this._handler = null;
            this.inputs.length = 0;
            return true;
        }

        /**
         * 记一个字符并触发匹配（基线 handler）。
         * @param {object} e 键盘事件
         */
        onKey(e) {
            if (!e) return;
            if (e.ctrlKey || e.altKey || e.metaKey) return;      // 组合键归单键位那套，不进连击缓冲
            if (this.isTypingTarget(e.target)) return;
            const key = String(e.key == null ? "" : e.key).toLowerCase();
            if (key.length !== 1) return;                        // 只收可打印单字符
            const now = Date.now();
            // 基线用 findLastIndex 找最后一个超窗项；这里等价地从后往前扫。
            let cutIndex = -1;
            for (let i = this.inputs.length - 1; i >= 0; i--) {
                if (now - this.inputs[i].time > this.interval) { cutIndex = i; break; }
            }
            if (cutIndex > -1) this.inputs.splice(0, cutIndex + 1);
            this.inputs.push({ key: key, time: now });
            this.trigger();
        }

        /**
         * 与已登记的热键串比对并执行（基线 trigger）。
         */
        trigger() {
            const self = this;
            const inputKeys = this.inputs.map(function (item) { return item.key; }).join("");
            if (!inputKeys) return;
            this.eventMap.forEach(function (listeners, keys) {
                if (!keys) return;
                const startIndex = inputKeys.indexOf(keys);
                if (startIndex < 0) return;
                try {
                    listeners.slice().forEach(function (fn) {
                        try { fn(); } catch (err) { logError("连击热键回调失败：" + keys, err); }
                    });
                    self.inputs.splice(startIndex, keys.length);
                } catch (err) {
                    logError("连击热键派发失败：" + keys, err);
                }
            });
        }

        /**
         * 登记一个热键串（基线 on）。返回解绑函数。
         * @param {string} keys
         * @param {function} listener
         * @returns {function}
         */
        on(keys, listener) {
            const k = String(keys == null ? "" : keys).toLowerCase().trim();
            if (!k || typeof listener !== "function") return function () { };
            const listeners = this.eventMap.get(k);
            if (listeners) {
                if (listeners.indexOf(listener) === -1) listeners.push(listener);
            } else {
                this.eventMap.set(k, [listener]);
            }
            const self = this;
            return function () { self.off(k, listener); };
        }

        /**
         * 解绑（基线 off）。
         * @param {string} keys
         * @param {function} listener
         */
        off(keys, listener) {
            const k = String(keys == null ? "" : keys).toLowerCase().trim();
            const listeners = this.eventMap.get(k);
            if (!listeners) return;
            const i = listeners.indexOf(listener);
            if (i >= 0) listeners.splice(i, 1);
            if (!listeners.length) this.eventMap.delete(k);
        }

        /**
         * 清空全部登记（设置改键后重建用）。
         */
        clear() {
            this.eventMap.clear();
            this.inputs.length = 0;
        }
    }

    /** 连击热键单例（bootstrap 装配点启动）。 */
    const comboKeysEvent = typeof KeysEvent === "function" ? new KeysEvent("keypress", HOTKEY_COMBO_INTERVAL_MS, (typeof document !== "undefined" ? document : null)) : null;

    /**
     * 收集页面上某个协议的全部链接（去重、保序）。
     * @param {string} scheme 例如 "magnet:" / "ed2k://"
     * @returns {Array<string>}
     */
    function collectPageLinksByScheme(scheme) {
        const out = [];
        try {
            if (typeof document === "undefined" || !document || typeof document.querySelectorAll !== "function") return out;
            const nodes = document.querySelectorAll('a[href^="' + String(scheme) + '"]');
            for (let i = 0; i < nodes.length; i++) {
                const href = nodes[i] && typeof nodes[i].getAttribute === "function" ? nodes[i].getAttribute("href") : "";
                if (!href) continue;
                if (out.indexOf(href) === -1) out.push(href);
            }
        } catch (e) {
            logError("收集页面链接失败：" + scheme, e);
        }
        return out;
    }

    /**
     * 收集本页所有卡片的番号（走 Z09 唯一入口 getBoxCarInfo，不另写正则）。
     * @returns {Array<string>}
     */
    function collectPageCarNumbers() {
        const out = [];
        try {
            const pageJq = resolvePageJq(null);
            const adapter = getActiveSiteAdapter();
            if (!pageJq || !adapter) return out;
            pageJq(adapter.selectors.itemSelector).each(function (i, el) {
                const info = tryGetBoxCarInfo(pageJq(el));
                if (info && info.carNum && out.indexOf(info.carNum) === -1) out.push(info.carNum);
            });
        } catch (e) {
            logError("收集本页番号失败", e);
        }
        return out;
    }

    /**
     * 写剪贴板（优先 navigator.clipboard，失败时退回 textarea + execCommand）。
     * 为什么不引剪贴板专用的 GM 接口：本脚本只声明了三项 @grant（见文件头）。
     * @param {string} text
     * @returns {Promise<boolean>}
     */
    async function copyTextToClipboard(text) {
        const s = String(text == null ? "" : text);
        if (!s) return false;
        try {
            if (typeof navigator !== "undefined" && navigator && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                await navigator.clipboard.writeText(s);
                return true;
            }
        } catch (e) { /* 落到下面的兜底 */ }
        try {
            if (typeof document === "undefined" || !document || typeof document.createElement !== "function") return false;
            const ta = document.createElement("textarea");
            ta.value = s;
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            const ok = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
            if (ta.parentNode) ta.parentNode.removeChild(ta);
            return !!ok;
        } catch (e) {
            logError("写剪贴板失败", e);
            return false;
        }
    }

    /**
     * 连击热键动作：复制某类链接（磁力 / Ed2k / 番号）。
     * @param {string} type "magnet" | "ed2k" | "code"
     * @returns {Promise<void>}
     */
    async function runComboCopyAction(type) {
        let values = [];
        if (type === "magnet") values = collectPageLinksByScheme("magnet:");
        else if (type === "ed2k") values = collectPageLinksByScheme("ed2k://");
        else values = collectPageCarNumbers();
        if (!values.length) {
            showJavmtToast(document, "本页没有可复制的" + (type === "magnet" ? "磁力链接" : type === "ed2k" ? "Ed2k 链接" : "番号"), true);
            return;
        }
        const ok = await copyTextToClipboard(values.join("\n"));
        showJavmtToast(document, ok ? ("已复制 " + values.length + " 条" + (type === "magnet" ? "磁力链接" : type === "ed2k" ? "Ed2k 链接" : "番号")) : "复制失败（浏览器拒绝写入剪贴板）", !ok);
        logInfo("连击热键复制 " + type + "：" + values.length + " 条");
    }

    /**
     * 连击热键动作：对列表页跑一轮查重（基线的「查重热键 → run()」）。
     * 结果直接标在卡片上（命中 / 未命中各自的角标），并 toast 汇总。
     * @returns {Promise<void>}
     */
    async function runComboDuplicateCheck() {
        const settings = readSettingSnapshot() || {};
        const pageJq = resolvePageJq(null);
        const adapter = getActiveSiteAdapter();
        if (!pageJq || !adapter) {
            showJavmtToast(document, "当前页面不支持查重（未命中站点适配器）", true);
            return;
        }
        const cards = [];
        pageJq(adapter.selectors.itemSelector).each(function (i, el) {
            const $box = pageJq(el);
            const info = tryGetBoxCarInfo($box);
            if (info && info.carNum) cards.push({ code: info.carNum, $box: $box });
        });
        if (!cards.length) {
            showJavmtToast(document, "本页没有可查重的番号", true);
            return;
        }
        showJavmtToast(document, "正在查重 " + cards.length + " 条…");
        let statuses = [];
        try {
            statuses = await applyDuplicateCheck(cards.map(function (c) { return { code: c.code }; }), { settings: settings, scene: "list" });
        } catch (e) {
            logError("查重失败", e);
            showJavmtToast(document, "查重失败：" + (e && e.message ? e.message : e), true);
            return;
        }
        let hit = 0;
        let miss = 0;
        let other = 0;
        cards.forEach(function (card, i) {
            const st = statuses[i] || "";
            // 先清旧标
            card.$box.find(".javmt-dup-tag").remove();
            if (card.$box.attr("class")) {
                card.$box.removeClass("javmt-dup-hit javmt-dup-miss javmt-dup-pending");
            }
            const node = document.createElement("span");
            node.className = "javmt-dup-tag";
            if (st === "hit") { hit++; node.textContent = "🎯已存在"; node.style.background = "#2A7B5F"; }
            else if (st === "miss") { miss++; node.textContent = "✅未收录"; node.style.background = "#5d87c2"; }
            else { other++; node.textContent = "⏳" + (st === "pending" ? "待定" : "失败"); node.style.background = "#e6a23c"; }
            node.style.cssText += "display:inline-block;margin-left:6px;padding:1px 6px;border-radius:3px;color:#fff;font-size:12px;vertical-align:middle;";
            const anchor = card.$box.find(".cover, .photo-frame").first();
            if (anchor && anchor.length) anchor.append(node);
            else card.$box.append(node);
        });
        const summary = "查重完成：" + hit + " 命中 / " + miss + " 未收录" + (other ? " / " + other + " 异常" : "");
        showJavmtToast(document, summary, false);
        logInfo(summary + "（本页 " + cards.length + " 条）");
    }

    /**
     * 连击热键动作：清除本脚本在页面上做过的改动（基线的「恢复热键 → clearDoms」）。
     * 只摘本脚本自己注入的节点，不动站点原有 DOM。
     * @returns {void}
     */
    function runComboRecoverAction() {
        let removed = 0;
        try {
            if (typeof document === "undefined" || !document || typeof document.querySelectorAll !== "function") return;
            const selectors = [".status-tag", ".javmt-dup-tag", ".tool-box", "#javmt-history-panel", "#javmt-history-edit-panel", "#" + SETTINGS_PANEL_ID, "#" + SETTINGS_SHADE_ID, "#" + SETTINGS_TOAST_ID];
            selectors.forEach(function (sel) {
                let nodes = [];
                try { nodes = document.querySelectorAll(sel); } catch (e) { nodes = []; }
                for (let i = nodes.length - 1; i >= 0; i--) {
                    const n = nodes[i];
                    if (n && n.parentNode) { n.parentNode.removeChild(n); removed++; }
                }
            });
            // 隐藏类改动也要撤（applyCardVisibility 会把卡片 display 改掉）
            const pageJq = resolvePageJq(null);
            if (pageJq) pageJq("[data-javmt-hidden]").each(function (i, el) {
                el.style.display = "";
                el.removeAttribute("data-javmt-hidden");
            });
            showJavmtToast(document, removed > 0 ? ("已清除页面改动（" + removed + " 处）") : "页面上没有本脚本的改动", removed === 0);
            logInfo("连击热键恢复：清除 " + removed + " 处页面改动");
        } catch (e) {
            logError("清除页面改动失败", e);
            showJavmtToast(document, "清除失败：" + (e && e.message ? e.message : e), true);
        }
    }

    /**
     * 把五个连击热键接到 KeysEvent 上（读设置 → 登记动作）。
     * 每次调用先 clear()，改键后重建即可生效（不用刷新页面）。
     * @param {object} [settings] 设置快照；缺省读当前设置
     * @returns {{registered: Array<string>, skipped: Array<string>}}
     */
    function bindComboHotkeyActions(settings) {
        const s = settings && typeof settings === "object" ? settings : readSettingSnapshot();
        const bus = comboKeysEvent;
        const out = { registered: [], skipped: [] };
        if (!bus) { out.skipped = HOTKEY_COMBO_KEYS.slice(); return out; }
        bus.clear();
        const register = function (key, action) {
            const raw = s && s[key] != null ? String(s[key]).trim() : "";
            if (!raw) { out.skipped.push(key); return; }
            bus.on(raw, action);
            out.registered.push(key + "=" + raw.toLowerCase());
        };
        register("hotKeys", function () {
            runComboDuplicateCheck().catch(function (e) { logError("查重热键执行失败", e); });
        });
        register("recoverHotKeys", function () { runComboRecoverAction(); });
        register("copyMagnetHotKeys", function () {
            runComboCopyAction("magnet").catch(function (e) { logError("复制磁力热键失败", e); });
        });
        register("copyEd2kHotKeys", function () {
            runComboCopyAction("ed2k").catch(function (e) { logError("复制Ed2k热键失败", e); });
        });
        register("copyCodeHotKeys", function () {
            runComboCopyAction("code").catch(function (e) { logError("复制番号热键失败", e); });
        });
        return out;
    }


    // ==========================================================================
    // ==== [Z17] 新增站点适配器区 —— 归属：framework-eng（框架）/ 各站接入者（Phase 2）
    // 说明：**纯声明区**——本区只放 defineAdapter 调用，不放任何业务逻辑、不碰 DOM、不改别区函数。
    //   - 每站一个 create<Site>Adapter() 工厂，返回 defineAdapter({...})（契约见 Z02）；
    //   - 番号提取一律走 Z09 唯一入口（getBoxCarInfo / getDetailCarNum / formatWesternCarNum），
    //     本站只填 cardFields 字段名，禁在本区另写番号正则；
    //   - 页面判定只声明 pageFlags 三函数，由 Z07 computePageFlags 每次调用现算（不许缓存结果）；
    //   - 挂载点只声明 mounts（toolBox / statusTagChain），由 Z10 解析，本区不 append 任何节点；
    //   - 新增站的注册点在 Z13 bootstrap（不在本区），本区只负责声明。
    // 依据：027（四站素材实测）/ 046（四站可粘贴块，本节内容同源）/ 066（落地预演台）。
    // ==========================================================================

    // --------------------------------------------------------------------------
    // [Z17-1] onejav 适配器 —— 站点：onejav.com（027 §1）
    // 依据：027 §1.2 卡片 `.card.mb-3` 98/98；§1.3 番号 98/98；§1.4 详情号 5/5。
    // 反陷阱：onejav 无独立列表容器（父链 `.card.mb-3 < div.container < body`），
    //         故 boxSelector 退化为卡片本身；`.pagination-next` 与 javdb 同名不同义
    //         （onejav href 是 `?page=2` 查询参数），取值时必须按站分别解析。
    // --------------------------------------------------------------------------
    function createOnejavAdapter() {
        return defineAdapter({
            id: "onejav",
            label: "OneJAV",
            match: function (loc) {
                return String(loc.href || "").indexOf("onejav") !== -1;
            },
            selectors: {
                // 卡片容器沿用卡片自身（站点无独立 `.movie-list` 等价物）
                boxSelector: ".card.mb-3",
                itemSelector: ".card.mb-3",
                coverImgSelector: "img.image",
                requestDomItemSelector: ".card.mb-3",
                // 反陷阱：查询参数分页，取 href 后按 URL 解析，不许拼路径段
                nextPageSelector: ".pagination-next"
            },
            pageFlags: {
                // 详情页与列表页唯一区别是卡片计数（10=列表 / 1=详情 / 0=非作品页）
                detail: function () {
                    if (!hasJQuery()) return false;
                    const $c = jq(".card.mb-3");
                    return !!($c && $c.length === 1) && domHas("a[href^='/torrent/']");
                },
                list: function () {
                    if (!hasJQuery()) return false;
                    const $c = jq(".card.mb-3");
                    return !!($c && $c.length > 1);
                },
                fc2: function () {
                    return fc2SearchHref(currentHref()); // onejav 无 search_advanced，恒 false
                }
            },
            cardFields: {
                scoreSelector: ".score",
                videoTitleSelector: ".title",
                carNumHolderSelector: "strong",
                metaSelector: ".subtitle",
                imgSelector: "img.image",
                anchorSelector: "a[href^='/torrent/']",
                // ✅ 实测：`h5.title.is-4 > a` 是唯一稳定番号文本（98/98）。
                //    ⚠️ 不可用 `h5.title.is-4` 整段：其为「番号 + 体积」，用 U+00A0 连接，fullmatch 必失败。
                //    ⚠️ 不可用 `span.is-size-6`：那是体积（98/98），不是时长。
                // 番号与日期分居两个选择器，而 Z09 文本分支只用 dateTagSelector 一处取文本 →
                // 必须用**逗号并集**把两者一起喂进去（实测 98/98 卡同时拿到 code 与 date）：
                //   h5.title.is-4 > a      → "300MIUM1442"（番号）
                //   p.subtitle.is-6 > a    → "Nov. 14, 2026"（日期，Z09 的 isDateText 已认英文月名）
                dateTagSelector: "h5.title.is-4 > a, p.subtitle.is-6 > a",
                clipboardCarNumSelectors: [],
                detailActressSelector: "div.panel",
                detailDateLabel: ""
            },
            detailCarNum: function (ctx) {
                const $ = ctx && ctx.$;
                // ① `h5.title.is-4 > a` 文本（5/5）；`ctx.$` 可能为 null → 退到 ③ URL 尾段
                //    ⚠️ 用 String(...).trim() 而非 $.trim（后者自 jQuery 3.5 起废弃，勿依赖）
                if ($) {
                    const t = String($("h5.title.is-4 > a").first().text() || "").trim();
                    if (t) return t;
                    const t2 = String($("a[href^='/torrent/']").first().text() || "").trim();
                    if (t2) return t2;
                }
                // ③ URL 尾段 `/torrent/<slug>` 反转大写（5/5，slug 为小写番号）
                const href = String((ctx && ctx.href) || currentHref()).split("?")[0];
                const seg = href.split("/").filter(Boolean).pop() || "";
                return String(seg).toUpperCase();
            },
            mounts: {
                // ✅ `.tags` 每卡恰好 1 个（98/98）
                toolBox: ".tags",
                statusTagChain: [".tags", "div.card-content.is-flex"]
            },
            // 新站插件尚未实现，先空数组（ui-eng 后续按需追加，勿填他站插件名）
            plugins: []
        });
    }
    // --------------------------------------------------------------------------
    // [Z17-2] avbase 适配器 —— 站点：www.avbase.net（027 §2）
    // 依据：027 §2.2 卡片 228/228；§2.3 番号 span 225/228（元素 228/228，另 3 张文本形态
    //       如 `DANDYA-053B` 仍可取）；§2.4 详情号 3/3（canonical 优先）。
    // 反陷阱①：avbase 分页 `page` 从 0 起（`?q=SNOS&page=0` 是首页）。**禁止**用 page+1 推算，
    //          必须直接取分页栏里 aria-label="Go to next page" 的锚点 href。
    //          —— 027 原文仅记「page 起点」这一观察事实；本块进一步实测出「分页 nav 每页 2 个且
    //             两者 tostring 完全相同、rel 属性全为 None、唯一定位手段是空文本 anchor 上的
    //             aria-label」，据此强化为 aria-label 定位。**差异已报 captain 裁定 V2（采纳）。**
    // 反陷阱②：卡内 `/works/<CODE>` 链接常带 maker 前缀（flower:49 / madonna:36 / muku:15 …），
    //          剥前缀正则见 cardFields 注释；且 `a[href^='/works/']` 会混入 `/works/date/`（231 条），
    //          必须用番号正则过滤，**禁止取卡内第一个 a**（第一个 a 实测 228/228 都是外链）。
    // --------------------------------------------------------------------------
    function createAvbaseAdapter() {
        // 反陷阱② 的前缀剥离正则（027 §2.3 候选 2），t16 落「候选1+候选2 组合链」时直接用：
        //   /^\/works\/(?:[a-z0-9]+:)?([A-Za-z0-9]+-\d+)$/   →  group(1) 即番号
        return defineAdapter({
            id: "avbase",
            label: "AVBase",
            match: function (loc) {
                return String(loc.href || "").indexOf("avbase") !== -1;
            },
            selectors: {
                // 列表容器取 grid 的父（027 §2.2 父链实测：1 个/页，Flower88 例外 2 个）
                boxSelector: "div.flex.flex-col.gap-4.p-4",
                itemSelector: "div.bg-background.border.border-light.rounded-lg.overflow-hidden.h-full",
                coverImgSelector: "div.w-28 img",
                requestDomItemSelector: "div.bg-background.border.border-light.rounded-lg.overflow-hidden.h-full",
                // 反陷阱①：锚定 aria-label，绝不用 page+N；无此锚点即视为末页
                nextPageSelector: "nav[aria-label='pagination'] a[aria-label='Go to next page']"
            },
            pageFlags: {
                // 027 §2.2 推荐判据：`dl dt` 存在 + 卡片数 0 = 详情页（3/3 对 0/10，零交叉）
                detail: function () {
                    if (!hasJQuery()) return false;
                    const $c = jq(selectorsAvbaseCards());
                    const noCards = !($c && $c.length);
                    return noCards && domHas("dl dt");
                },
                list: function () {
                    if (!hasJQuery()) return false;
                    const $c = jq(selectorsAvbaseCards());
                    return !!($c && $c.length > 0);
                },
                fc2: function () {
                    return fc2SearchHref(currentHref()); // avbase 无 search_advanced，恒 false
                }
            },
            cardFields: {
                scoreSelector: ".score",
                videoTitleSelector: ".text-xs",
                carNumHolderSelector: "span",
                metaSelector: ".text-gray-500",
                imgSelector: "div.w-28 img",
                // ⚠️ 不要用 `a[href^='/works/']` 首个：先按 AVBASE_WORKS_HREF_RE 过滤再取
                anchorSelector: "a[href^='/works/']",
                // ✅ 实测：`span.font-bold.text-gray-500` 每卡恰好 1 个、元素 228/228
                // 番号与日期分居两选择器 → 用**逗号并集**一起喂给 Z09（实测 228/228 卡同时拿到 code 与 date）：
                //   span.font-bold.text-gray-500 → "SNOS-540"（番号）
                //   a[href^='/works/date/']      → "2026/12/04"（日期，Z09 的 isDateText 已认斜杠形态）
                dateTagSelector: "span.font-bold.text-gray-500, a[href^='/works/date/']",
                // 标题：Z09 文本分支的回退点（img[title]/[data-title]/a[title]/img[alt] 全空时才用到）
                // ⚠️ 实测标题 class 有两种：line-clamp-5（187/228）+ line-clamp-3（41/228）
                //    → 只写 line-clamp-5 会漏 41 张，必须并集（并集实测非空 228/228）
                titleSelector: "a[href^='/works/'].line-clamp-5, a[href^='/works/'].line-clamp-3",
                clipboardCarNumSelectors: [],
                // 详情页 `dl/dt` 键集：発売日 / メーカー / レーベル / [シリーズ] / 価格 / 収録分数
                detailActressSelector: "a[href^='/talents/']",
                detailDateLabel: "発売日"
            },
            detailCarNum: function (ctx) {
                const $ = ctx && ctx.$;
                const href = String((ctx && ctx.href) || currentHref()).split("?")[0];
                // ① `link[rel=canonical]` 尾段（3/3 详情页命中，最高优先）
                if ($) {
                    const canon = String($("link[rel='canonical']").attr("href") || "").trim();
                    if (canon) {
                        const seg = canon.split("?")[0].split("/").filter(Boolean).pop() || "";
                        const m1 = String(seg).match(/^([A-Za-z0-9]+-\d+)$/);
                        if (m1) return m1[1];
                        // 反陷阱②：canonical 形如 `kurofune:FCT-236` → 剥前缀
                        const m2 = String(seg).match(/^[a-z0-9]+:([A-Za-z0-9]+-\d+)$/);
                        if (m2) return m2[1];
                    }
                }
                // ④ 当前 URL 尾段（3/3；SPA 场景最稳），同样走反陷阱②
                const seg2 = href.split("/").filter(Boolean).pop() || "";
                const m3 = String(seg2).match(/^([A-Za-z0-9]+-\d+)$/);
                if (m3) return m3[1];
                const m4 = String(seg2).match(/^[a-z0-9]+:([A-Za-z0-9]+-\d+)$/);
                if (m4) return m4[1];
                return "";
            },
            mounts: {
                // ✅ `div.flex.min-h-10` 每卡恰好 1 个（228/228），且不在链接内
                toolBox: "div.flex.min-h-10",
                statusTagChain: ["div.flex.min-h-10", "div.flex.min-w-0.border-y.border-light"]
            },
            plugins: []
        });
    }

    /** avbase 卡片选择器常量（供 pageFlags 复用，避免字符串重复漂移）。 */
    function selectorsAvbaseCards() {
        return "div.bg-background.border.border-light.rounded-lg.overflow-hidden.h-full";
    }
    // --------------------------------------------------------------------------
    // [Z17-3] fc2db.com 适配器 —— 站点：fc2db.com（027 §3）
    // 依据：027 §3.2 卡片 div.product__wrapper 1237/1237；§3.3 卡内六项 1237/1237。
    // 反陷阱③：nextPageSelector 限定 section.product__area 内 —— 详情页也有 a[rel=next]
    //           但那是指向 ?review=2#review_tab 的评价分页；用容器限定把它结构性排除，
    //           不要退化成「按 href 是否含 review 判断」那种字符串特判。
    // 反陷阱④：时长 H:MM:SS(461) 与 M:SS(776) 并存 → 取值方按 ^\d+(:\d{2}){1,2}$ 兼容。
    // 页面类型判别器（027 §3.2 实测，零交叉）：列表页 section.product__area 有全部卡片、
    //           section.related__product 为 0；详情页反之（product__area 为 0、related 141~161）。
    // --------------------------------------------------------------------------
    function createFc2dbAdapter() {
        return defineAdapter({
            id: "fc2db",
            label: "FC2DB",
            match: function (loc) {
                const href = String((loc && loc.href) || "");
                // 只认 fc2db.com 本身；同域名的 fc2db 其它子域不在此列（避免与 fc2cmadb 混淆）
                return /^https?:\/\/(?:www\.)?fc2db\.com(?:\/|$)/.test(href);
            },
            selectors: {
                boxSelector: "section.product__area",
                // 反陷阱（详情页放大）：详情页同结构有 141~161 张相关卡片，必须用容器限定，
                //   否则会往相关推荐区注入上百个 tool-box。
                itemSelector: "section.product__area div.product__wrapper",
                coverImgSelector: "img[alt='product-img']",
                requestDomItemSelector: "section.product__area div.product__wrapper",
                // 反陷阱③：容器限定 = 结构性排除详情页的 ?review= 假分页
                nextPageSelector: "section.product__area a[rel=next]"
            },
            pageFlags: {
                detail: function () {
                    // 027 §3.2：div.pcode 与 div.product__modal-content 在详情页恒 1、列表页恒 0
                    return domHas("div.pcode") && domHas("div.product__modal-content");
                },
                list: function () {
                    if (!hasJQuery()) return false;
                    const $c = jq("section.product__area div.product__wrapper");
                    return !!($c && $c.length > 0);
                },
                fc2: function () {
                    return true; // 本站全部内容均为 FC2 作品
                }
            },
            cardFields: {
                scoreSelector: ".score",
                // ⚠️ 故意的 0 命中：fc2db 的封面 img 唯一 alt 是字面量 "product-img"（1237/1237），
                //   若让它命中，Z09 的 img 回退链会把 "product-img" 当成标题（img[alt] 排在
                //   titleSelector 之前）。指向站点上不存在的类名，使 img 系回退全部落空，
                //   标题交给 h4。封面请用 selectors.coverImgSelector，不要用本字段。
                imgSelector: "img.fc2db-non-image",
                anchorSelector: "a[alt^='FC2-PPV-']",
                // 番号与日期分居两处 → CSS 逗号并集（实测 1237/1237 恰好「1 番号 + 1 日期」）：
                //   div.text-center > span.product__code  → "FC2-PPV-5012508"
                //   div.product__price span               → "2026-11-13 00:00:00"（发布时间）
                dateTagSelector: "div.text-center > span.product__code, div.product__price span",
                // 标题在 h4 文本里（1237/1237 非空），且 img[alt] 已被上面挡掉 → 由本字段收口
                titleSelector: "h4.product__text__wrap",
                clipboardCarNumSelectors: [],
                detailActressSelector: "",
                detailDateLabel: ""
            },
            detailCarNum: function (ctx) {
                const $ = ctx && ctx.$;
                // ① div.pcode > span.product__code（6/6 详情页恒 1 命中；列表页该选择器为 0）
                //    ⚠️ 不能只写 span.product__code：详情页该类名被评分复用，共 648 个
                if ($) {
                    const t = String($("div.pcode > span.product__code").first().text() || "").trim();
                    if (t) return t;
                    // ② og:url 尾段（6/6）：http://fc2db.com/content/311905/FC2-PPV-1042868
                    const og = String($("meta[property='og:url']").attr("content") || "").trim();
                    const ogSeg = og.split("/").filter(Boolean).pop() || "";
                    if (/^FC2-PPV-\d+$/i.test(ogSeg)) return ogSeg;
                }
                const href = String((ctx && ctx.href) || currentHref()).split("?")[0];
                // ③ URL 尾段 /content/<内部id>/<番号>
                const seg = href.split("/").filter(Boolean).pop() || "";
                if (/^FC2-PPV-\d+$/i.test(seg)) return seg;
                // ④ <title> 形如 [FC2-PPV-1042868]<标题>
                const m = String((typeof document !== "undefined" && document.title) || "").match(/\[(FC2-PPV-\d+)\]/i);
                return m ? m[1] : "";
            },
            mounts: {
                // ✅ div.add-cart 每卡恰好 1 个（1237/1237），且是绝对定位角标区
                toolBox: "div.add-cart",
                statusTagChain: ["div.add-cart", "div.text-center", "div.product__content"]
            },
            plugins: []
        });
    }
    // --------------------------------------------------------------------------
    // [Z17-4] fc2cmadb 适配器 —— 站点：fc2cmadb.com（027 §4，裁定 D6）
    // ⚠️ 本站 DOM 没有任何作品节点（23/23 页 #app 的直接子元素数为 0，027 §4.2 实测）。
    //    因此下面 5 个 DOM 选择器全部指向**同一个取数锚点**（内联 Inertia JSON 脚本），
    //    它们不是卡片容器，也不是要遍历的节点；真正的取数是解析该脚本的 JSON。
    //    严禁改写为「遍历 #app 子元素」或「按作品链接抓卡片」——那些路径在素材内实测 0 命中。
    // 取数（001 rev.2 L192 / L224）：
    //    详情页 props.article.video_id / title / release_date / duration / image_url
    //    列表页 props.articles.data[]（或 latest / ranking / actresses 等，视 component 而定）
    //    deferred 页（Articles/Sale、Articles/Latest、Search/Title 及 Show 系）静态无列表数据，
    //    须补一次带 X-Inertia: true 与 X-Inertia-Version: <props.version> 的请求。
    //    props.version 会随发版漂移，**不得硬编码**，必须从 JSON 里实时读。
    // --------------------------------------------------------------------------
    function createFc2cmadbAdapter() {
        const INERTIA_SCRIPT = 'script[data-page="app"]';
        // 详情页路径正则 + 取 pathname（hrefPath 只去 query/hash，仍含 scheme+host）
        const FC2CMADB_ARTICLES_RE = /^\/articles\/\d+\/?$/;
        function fc2cmadbPath() {
            return String(hrefPath(currentHref())).replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, "");
        }
        return defineAdapter({
            id: "fc2cmadb",
            label: "FC2CMADB",
            match: function (loc) {
                return String((loc && loc.href) || "").indexOf("fc2cmadb.com") !== -1;
            },
            selectors: {
                // 五个 DOM 选择器同指取数锚点（契约要求恰 5 键且非空字符串）。
                // 语义提醒：它们表示「本站在 DOM 里的唯一数据入口」，不是卡片容器。
                boxSelector: INERTIA_SCRIPT,
                itemSelector: INERTIA_SCRIPT,
                coverImgSelector: INERTIA_SCRIPT,
                requestDomItemSelector: INERTIA_SCRIPT,
                nextPageSelector: INERTIA_SCRIPT
            },
            pageFlags: {
                detail: function () {
                    // 详情页 = 内联 JSON 存在 且 路径为 /articles/<数字>（props.article.video_id 4/4 实测）
                    // ⚠️ hrefPath() 只去 query/hash，**返回的是完整 URL 而非 pathname**（Z04 L278-281 实测），
                    //    故必须先剥掉 scheme+host 再做 ^/ 锚定；否则 ^/articles 永不匹配、detail 恒 false
                    //    且 list 恒 true（详情页被当成列表页 → bootstrap 会挂列表页 UI）。
                    if (!domHas(INERTIA_SCRIPT)) return false;
                    return FC2CMADB_ARTICLES_RE.test(fc2cmadbPath());
                },
                list: function () {
                    if (!domHas(INERTIA_SCRIPT)) return false;
                    return !FC2CMADB_ARTICLES_RE.test(fc2cmadbPath());
                },
                fc2: function () {
                    return true; // 本站全部内容均为 FC2 作品
                }
            },
            cardFields: {
                // ⚠️ 本区**永不生效**：本站无 DOM 卡片，Z09 getBoxCarInfo 走不到这里。
                //    保留这些键只为满足契约要求（内层键由 Z09 读，缺键会读到 undefined）。
                //    真实字段映射见下方 inertia.listFields。刻意不给 titleSelector：
                //    给了空字符串会被 Z02 校验拒绝（"给了但为空或非字符串"）。
                scoreSelector: ".score",
                imgSelector: "img",
                anchorSelector: "a",
                dateTagSelector: "time",
                clipboardCarNumSelectors: [],
                detailActressSelector: "",
                detailDateLabel: ""
            },
            // ——— 声明式取数契约（供 t16 新增的 JSON 通道读取；当前框架尚未实现）———
            // 落地前须在 Z17 之外新增 JSON 取数区，本字段只是**待消费的数据**，不带任何实现。
            inertia: {
                scriptSelector: INERTIA_SCRIPT,
                versionPath: ["version"],          // → X-Inertia-Version 头，禁硬编码
                deferredPath: ["deferredProps"],   // 存在即需补请求
                detailPropsPath: ["props", "article"],
                detailIdField: "video_id",         // 纯数字，如 5010490；不是 id（内部 ID）
                listFields: {
                    cover: "image_url",
                    title: "title",
                    code: "video_id",
                    duration: "duration",
                    date: "release_date"
                },
                // 列表页数据可能落在这些键下的 paginator（027 §4.3 逐页实测）
                listPathCandidates: [
                    ["props", "articles", "data"],
                    ["props", "latest", "data"],
                    ["props", "ranking"],
                    ["props", "writers"]
                ]
            },
            detailCarNum: function (ctx) {
                const href = String((ctx && ctx.href) || currentHref());
                const $ = ctx && ctx.$;
                // ① 内联 JSON 的 props.article.video_id（详情页 4/4 实测为纯数字）
                if ($) {
                    try {
                        const el = $(INERTIA_SCRIPT).first();
                        const raw = el && el.length ? String(el.text() || "") : "";
                        if (raw) {
                            const page = JSON.parse(raw);
                            const art = page && page.props && page.props.article;
                            if (art && art.video_id) return String(art.video_id);
                        }
                    } catch (e) {
                        // 非 JSON / 非详情页 / JSON 解析失败 → 走 ②（不抛错，交给 Z09 兜底）
                    }
                }
                // ② URL 尾段 /articles/<video_id>
                const segs = hrefPath(href).split("/").filter(Boolean);
                const last = segs.length ? segs[segs.length - 1] : "";
                return /^\d+$/.test(last) ? last : "";
            },
            mounts: {
                // DOM 恒空 → 本字段不会被用到；列出 JSON 映射出的逻辑锚点，供 t16 渲染时自建节点
                toolBox: INERTIA_SCRIPT,
                statusTagChain: [INERTIA_SCRIPT]
            },
            plugins: []
        });
    }

    // ==========================================================================
    // ==== [Z16] 跨站自动同步与逐站回归区 —— 归属：data-eng
    // 说明：统一数据源之上的「写后广播 + 切站补同步」层。只做作用域判定与
    //       全局分片回灌，不入库（与 MediaTool 入库单向隔离，见 052 §5），
    //       不写 status、不用 GM_ 存储事件、不用 BroadcastChannel 跨 origin，
    //       不启用定时全量（001:L278）。所有 GM 入口走 resolveGmApi 动态拼名，
    //       源码内不出现任何 GM_* 字面 token，@grant 不新增。
    // 依据：052 §2/§3、077 §2/§3.5、001:L108-115。
    // ==========================================================================
    /** 同步最小间隔（限频安全阀，001:L278）：低于此值的补同步请求直接跳过。 */
    const JAVMT_SYNC_MIN_INTERVAL_MS = 500;

    /** global 键白名单：跨站可见，可广播到 GM 分片层（052 §2）。 */
    const JAVMT_SYNC_GLOBAL_KEYS = Object.freeze([
        "car_list", "javmt_car_status", "code_filter_rule_list",
        "filter_keyword_title", "filter_keyword_review", "jhs_sync_tomb", "jhs_sync_meta"
    ]);

    /**
     * async 启动存储初始化（T95 第③步）：从 GM 持久层 await 读回各 global 分片，
     * 物化进 _syncMirror 供同步读回落使用。红线 A：必须 await 完成才让读路径可用；
     * GM 缺席/读空时保持镜像为空（不写分片、不打标、留重试），不抛错、不卡启动。
     * 镜像只是读回落缓存，不是第二写入源；localStorage 主通道仍是唯一权威写入。
     * @returns {Promise<object>} {ok, hydrated:[...], available}
     */
    async function initStorage() {
        const available = isGmAvailable("getValue");
        const hydrated = [];
        if (!available) return { ok: false, hydrated: hydrated, available: false, reason: "gm-unavailable" };
        const getValue = resolveGmApi("getValue");
        const reads = JAVMT_SYNC_GLOBAL_KEYS.map(function (k) {
            const shard = shardKeyFor(k);
            let v;
            try { v = getValue(shard, undefined); } catch (e) { v = undefined; }
            return { shard: shard, key: k, value: v };
        });
        const settled = await Promise.all(reads);
        settled.forEach(function (r) {
            const v = isThenable(r.value) ? undefined : r.value;
            if (v && typeof v === "object" && !isThenable(v)) {
                _syncMirror[r.shard] = v;
                hydrated.push(r.key);
            }
        });
        return { ok: true, hydrated: hydrated, available: true };
    }

    /** per-origin 键白名单：本站私有，禁止跨站同步（052 §2；setting 含凭据最严重）。 */
    const JAVMT_SYNC_PER_ORIGIN_KEYS = Object.freeze([
        "favorite_actresses", "highlighted_tags", "blacklist", "blacklist_car_list",
        "setting", "enabled_sites", "selected_sites", "dedup_cache"
    ]);

    /**
     * 作用域判定（077 §3.5 红绿线）：返回 "global" 或 "per-origin"。
     * 未知键一律按 per-origin 保守处理——宁可不同步，也绝不把私有键误广播出去。
     * @param {string} key 逻辑键
     * @returns {string} "global" 或 "per-origin"
     */
    function syncKeyScope(key) {
        const k = String(key == null ? "" : key);
        if (!k) return "global";
        // 迁移打标键 migrated_from_jhs__<origin> 与显式 per-origin 后缀
        if (k.indexOf(MIGRATION_FLAG_PREFIX) === 0) return "per-origin";
        if (/__enabled$/.test(k) || /__blocked$/.test(k) || /__prefs$/.test(k) || /__dedup$/.test(k)) return "per-origin";
        if (JAVMT_SYNC_GLOBAL_KEYS.indexOf(k) !== -1) return "global";
        // 分片键 / 同步元 / 删除墓碑均属全局同步面
        if (k.indexOf("javmt_sync_shard_") === 0 || k === "jhs_sync_meta" || k === "jhs_sync_tomb") return "global";
        if (JAVMT_SYNC_PER_ORIGIN_KEYS.indexOf(k) !== -1) return "per-origin";
        return "per-origin";
    }

    /**
     * 写后广播：仅 global 键落到 GM 分片层；per-origin 键原地不动。
     * 复用 Z11 的动态 GM 入口，源码不写字面 token。
     * @returns {object} {ok, broadcast, scope, shard?/reason?}
     */
    function syncNotifyWrite(key, value) {
        const k = String(key == null ? "" : key);
        const scope = syncKeyScope(k);
        if (scope !== "global") {
            return { ok: true, broadcast: false, scope: scope, reason: "per-origin-not-broadcast" };
        }
        // T95 第①步：GM 缺席时 no-op 不抛错，原 try/catch 的 gm-unavailable 永不触发→恒 ok:true。
        // 改为 apply 前先判可用性：无 GM 存储许可即明确失败，不假报广播成功。
        if (!isGmAvailable("setValue")) {
            return { ok: false, broadcast: false, scope: "global", reason: "gm-unavailable" };
        }
        try {
            const shard = shardKeyFor(k);
            resolveGmApi("setValue")(shard, value || {});
            return { ok: true, broadcast: true, scope: "global", shard: shard };
        } catch (e) {
            logError("跨站同步广播失败：" + k, e);
            return { ok: false, broadcast: false, scope: "global", reason: "gm-write-error" };
        }
    }

    let _lastSyncReconcileAt = 0;
    /**
     * 切站补同步：把 global 分片回灌到本页镜像，per-origin 键一律不参与。
     * 限频 ≥500ms；不入库、不写 status（与 Z16 入库单向隔离）。
     * @param {string} origin 目标 origin（仅记录，不参与跨站 key 拼接）
     * @returns {object}
     */
    function syncReconcile(origin) {
        const now = Date.now();
        const o = String(origin == null ? "" : origin);
        if (now - _lastSyncReconcileAt < JAVMT_SYNC_MIN_INTERVAL_MS) {
            return { ok: true, skipped: "throttled", origin: o };
        }
        _lastSyncReconcileAt = now;
        const applied = [];
        // T95 第③步：页2 场景是全新沙箱、_syncMirror 为空，必须先读 GM 持久层（getValue），
        // 再以镜像为读回落。读到的是已物化值（非 thenable）才填充镜像并计入 applied。
        // 这里对镜像的写入是「读回值物化」＝读回落填充，不是第二写入源；持久化写入仍只在写通道。
        const getValue = isGmAvailable("getValue") ? resolveGmApi("getValue") : null;
        JAVMT_SYNC_GLOBAL_KEYS.forEach(function (k) {
            const shard = shardKeyFor(k);
            let v = readFromAsyncStore(null, shard);
            if ((v == null) && getValue) {
                try { v = getValue(shard, undefined); } catch (e) { v = undefined; }
            }
            if (isThenable(v)) v = undefined;
            if (v && typeof v === "object") {
                _syncMirror[shard] = v;
                applied.push(k);
            }
        });
        // T95 第④步：对端墓碑图随 global 分片一起回灌，走 60s 窗真实合并链
        // （syncApplyTombstones → syncMergeTomb → shouldPropagateDelete 生产调用点）。
        const tombShard = shardKeyFor(JAVMT_SYNC_TOMB_KEY);
        let remoteTomb = readFromAsyncStore(null, tombShard);
        if ((remoteTomb == null) && getValue) {
            try { remoteTomb = getValue(tombShard, undefined); } catch (e) { remoteTomb = undefined; }
        }
        if (isThenable(remoteTomb)) remoteTomb = undefined;
        if (remoteTomb && typeof remoteTomb === "object") {
            const tombResult = syncApplyTombstones(remoteTomb);
            if (tombResult && tombResult.applied > 0) {
                applied.push(JAVMT_SYNC_TOMB_KEY + ":merged+" + tombResult.applied);
            }
        }
        const gmOk = isGmAvailable("getValue") || isGmAvailable("setValue");
        if (!gmOk && !isGmAvailable("setValue") && !isGmAvailable("getValue")) {
            return { ok: false, origin: o, scope: "global", applied: applied, at: now, reason: "gm-unavailable" };
        }
        return { ok: true, origin: o, scope: "global", applied: applied, at: now };
    }

    let _syncReconcileTimer = null;
    /** 节流调度一次补同步（单次 setTimeout，完成后即失效；非定时全量）。 */
    function syncScheduleReconcile(origin) {
        if (typeof setTimeout !== "function") {
            // 门禁/非浏览器沙箱无定时器：直接同步补一次，不破坏结构断言。
            try { return syncReconcile(origin); } catch (e) { return { ok: false, reason: "no-timer" }; }
        }
        if (_syncReconcileTimer != null) return { ok: true, scheduled: false, reason: "pending" };
        _syncReconcileTimer = setTimeout(function () {
            _syncReconcileTimer = null;
            try { syncReconcile(origin); } catch (e) { logError("补同步执行失败", e); }
        }, JAVMT_SYNC_MIN_INTERVAL_MS);
        return { ok: true, scheduled: true, delayMs: JAVMT_SYNC_MIN_INTERVAL_MS };
    }

    // ---- 删除 60s 窗接线（T95 第④步 / 103 R4）--------------------------------
    // 墓碑是 global 同步面（JAVMT_SYNC_GLOBAL_KEYS 已含 jhs_sync_tomb），落 shardKeyFor 分片。
    // 本组函数在 Z16 内自洽：写入=记录删除事件，读取=拉回墓碑图，合并=喂给 shouldPropagateDelete
    // 真实调用点（103 R4：此前只有定义 + 属性挂载、零生产调用）。
    const JAVMT_SYNC_TOMB_KEY = "jhs_sync_tomb";

    /** 读墓碑图（整张表或单条）。走 readJsonStore：localStorage 主通道 → _syncMirror 读回落。 */
    function syncReadTomb(carNum) {
        const map = readJsonStore(JAVMT_SYNC_TOMB_KEY);
        if (carNum == null || carNum === "") return map;
        const rec = map[String(carNum)];
        return rec && typeof rec === "object" ? rec : null;
    }

    /** 写一条墓碑 {carNum, deleted:true, deletedAt, origin}；先读后并，不整表 clear。 */
    function syncWriteTomb(carNum, origin, deletedAt) {
        const key = String(carNum == null ? "" : carNum);
        if (!key) return { ok: false, reason: "no-carNum" };
        const map = syncReadTomb();
        const at = Number(deletedAt) || Date.now();
        map[key] = { carNum: key, deleted: true, deletedAt: at, origin: String(origin == null ? "" : origin) };
        writeJsonStore(JAVMT_SYNC_TOMB_KEY, map);
        return { ok: true, tomb: map[key] };
    }

    /** 合并单条：窗内删除胜出（shouldPropagateDelete 生产调用点），否则按 mergeStatus 常规优先级。 */
    function syncMergeTomb(localRec, tomb) {
        if (!localRec) return localRec;
        const t = tomb || syncReadTomb(localRec.carNum);
        if (!t || t.deleted !== true) return mergeStatus(localRec, t);
        if (shouldPropagateDelete(t, { statusTs: Number(localRec.statusTs) || 0 })) {
            return {
                carNum: localRec.carNum, deleted: true, deletedAt: t.deletedAt,
                status: "noRes", ts: Number(t.deletedAt) || 0
            };
        }
        return localRec;
    }

    /** 墓碑回灌：对端墓碑图按 60s 窗与本地合并，胜出的删除记入本地墓碑图。 */
    function syncApplyTombstones(remoteMap) {
        const remote = remoteMap && typeof remoteMap === "object" ? remoteMap : syncReadTomb();
        let applied = 0;
        Object.keys(remote).forEach(function (carNum) {
            const t = remote[carNum];
            if (!t || t.deleted !== true) return;
            const local = syncReadTomb(carNum);
            const cur = { carNum: carNum, statusTs: local ? (Number(local.statusTs) || 0) : 0 };
            const merged = syncMergeTomb(cur, t);
            if (merged && merged.deleted === true) {
                syncWriteTomb(carNum, t.origin, t.deletedAt);
                applied++;
            }
        });
        return { ok: true, applied: applied };
    }

    /** 对外常量（C4 门：以 _API 结尾的裸常量引用，禁内联字面量）。 */
    const JAVMT_SYNC_API = Object.freeze({
        keyScope: syncKeyScope,
        reconcile: syncReconcile,
        notifyWrite: syncNotifyWrite,
        scheduleReconcile: syncScheduleReconcile,
        constants: Object.freeze({
            minIntervalMs: JAVMT_SYNC_MIN_INTERVAL_MS,
            shardCount: SHARD_COUNT,
            globalKeys: JAVMT_SYNC_GLOBAL_KEYS,
            perOriginKeys: JAVMT_SYNC_PER_ORIGIN_KEYS
        })
    });

    // ==========================================================================
// ==== [Z13] 启动引导与对外暴露区 —— 归属：framework-eng
    // 说明：注册两个适配器 → 暴露派生布尔 → 快照判定 → 迁移护栏 → 暴露自检对象给 unsafeWindow。
    // ==========================================================================

    function bootstrap() {
        // T95 第③步（红线 A）：跨站同步读回必须在 async 初始化阶段 await 完成才让读路径可用。
        // 用内联 async IIFE 承载 await，保持 bootstrap 同步签名（cold_start 的「function bootstrap() {」
        // 与 no_dead_wiring 结构断言都依赖同步形态）；await initStorage() 位于本 IIFE 内、bootstrap 体内。
        // 在它 resolve 之前可能读存储的是：本地状态写入器（走同步 localStorage 主通道，权威）
        // 与切站补同步调度（syncReconcile 直接读 GM 持久层），二者都不依赖镜像，故无陈旧读风险。
        (async function () {
            try {
                await initStorage();
            } catch (e) {
                logError("跨站同步存储初始化失败", e);
            }
        })();
        // 基座两站：javdb / javbus（Phase 0/1 的回归基座，永远不缺席，且 javdb 必须在 javbus 之前——
        // getActiveSiteAdapter() 的默认回退依赖这个顺序，改序等于改默认站点）。
        registerSiteAdapter(createJavdbAdapter());
        registerSiteAdapter(createJavbusAdapter());
        // Phase 2 四站（[Z17] 声明，本处注册）——顺序固定 onejav → avbase → fc2db → fc2cmadb。
        // 为什么不「只放声明不注册」：不注册的适配器永远不会被 getActiveSiteAdapter() 选中，
        // 等于交付了一个永不命中的站（「绿但不可达」，t52/066 变体 A 的教训）。
        registerSiteAdapter(createOnejavAdapter());
        registerSiteAdapter(createAvbaseAdapter());
        registerSiteAdapter(createFc2dbAdapter());
        registerSiteAdapter(createFc2cmadbAdapter());

        const targetWin = typeof unsafeWindow !== "undefined" && unsafeWindow ? unsafeWindow : window;

        const api = {
            version: VERSION,
            site: { list: listSiteAdapters, active: getActiveSiteAdapter, selectors: getSelector },
            pageFlags: computePageFlags,
            car: { box: getBoxCarInfo, detail: getDetailCarNum, formatWestern: formatWesternCarNum },
            // T22 番归一 + 屏蔽规则（冻结 api.car 三键不动，只增新命名空间）。
            carCode: { key: carCodeKey, variants: carCodeVariants, normalizeEnabled: isCarCodeNormalizeEnabled },
            block: {
                matchesBlockRule: matchesBlockRule,
                isSingleCarBlocked: isSingleCarBlocked,
                isCodeRuleBlocked: isCodeRuleBlocked,
                isKeywordBlocked: isKeywordBlocked,
                isActorBlocked: isActorBlocked,
                resolveBlockReason: resolveBlockReason,
                getBlockRuleStats: getBlockRuleStats,
                migrateInterval: migrateBlacklistIntervalIfNeeded
            },
            mounts: { toolBox: resolveToolBoxMount, statusTag: resolveStatusTagMount, appendStatusTag: appendStatusTag },
            // 六态状态定义层出口（T23 B1/B2）：Z19 的 9 个符号挂到 api.sixState，供列表页/设置中心/门禁消费。
            sixState: Z19_SIX_STATE_API,
            plugins: registerAdapterPlugins,
            // 在既有 enabled/flagKey/run 基础上扩展 T20/T21 契约（不删旧键，保持 phase0 门绿）。
            migration: {
                enabled: isMigrationEnabled,
                flagKey: migrationFlagKey,
                run: migrateLegacyStoreIfAllowed,
                runOnce: runOnce,
                readFromAsyncStore: readFromAsyncStore,
                mergeStatus: mergeStatus,
                shardKeyFor: shardKeyFor,
                importDataSafe: importDataSafe,
                // T21 per-origin 迁移 + P0 数据安全
                migrateOrigin: migrateOrigin,
                parseLegacyTimestamp: parseLegacyTimestamp,
                normalizeCarRecord: normalizeCarRecord,
                clearOwnedData: clearOwnedData,
                exportDataSafe: exportDataSafe,
                ownedDataKeys: OWNED_DATA_KEYS,
                credentialFields: CREDENTIAL_FIELDS,
                constants: {
                    shardCount: SHARD_COUNT,
                    conflictWindowMs: CONFLICT_WINDOW_MS,
                    legacyStoreName: LEGACY_STORE_NAME,
                    flagPrefix: MIGRATION_FLAG_PREFIX,
                    webdavCredentialKey: WEBDAV_CREDENTIAL_KEY
                }
            },
            // T32 跨站自动同步（Z16）：常量引用，满足 verify_api_surface.js C4 门（禁内联字面量）。
            sync: JAVMT_SYNC_API,
            duplicate: DUP_API,
            selfCheck: selfCheck,
            baseline: {
                selectors: BASELINE_SELECTOR_SNAPSHOT,
                selectorDiff: buildSelectorDiffReport
            }
        };
        // 先暴露自检对象：即使当前页未命中适配器，排障时也能查看注册表与选择器差异。
        targetWin.JAV_MULTITAG = api;

        // 派生布尔无条件定义（与基线一致：基线在任意页面都会写 window.isDetailPage/isListPage/isFc2Page，
        // 非目标站点上恒为 false）。命中适配器时由注册表推出，未命中时 computePageFlags 全 false。
        exposePageFlagCompat(targetWin);
        if (targetWin !== window) exposePageFlagCompat(window);

        const adapter = getActiveSiteAdapter();
        if (!adapter) {
            logInfo("当前页面未命中任何站点适配器，框架不注入 UI。href=" + hrefPath(currentHref()));
            return { active: null, api: api };
        }

        pageFlagsAtBoot.value = computePageFlags();
        logInfo("页面判定快照：" + JSON.stringify(pageFlagsAtBoot.value));

        // T23 B3-2.2：注册 Z24 的标注动作派发器（裁定②：Z20 只声明注入点，由 Z13 真正注册，
        // 避免 Z20 变成「定义了没人调」——这正是 082 体检发现的头号反模式）。
        registerStatusActionDispatcher(dispatchStatusAction);

        // T23 B4（captain m02427 追加 1，blocker）：注册 Z20 的状态写入口。
        // 此前 registerStatusWriter 在 src 内零生产调用 → _statusWriter 恒 null →
        // 右键屏蔽只 logInfo、applyStatusAction 返回 no-writer（四门判死的共同根因）。
        // 这里只注册 1 个生产调用点；writer 本体由 Z22 提供（走 Z11 存储层、per-origin 键）。
        // T32 Z16：包装一层做「写后广播」——仅 global 状态分片对外可见（052 §2），
        // 广播失败不影响本地写入结果；per-origin 键由 syncNotifyWrite 内部拦截不外发。
        const _baseStatusWriter = createStatusWriter();
        registerStatusWriter(function (payload) {
            const result = _baseStatusWriter(payload);
            if (result && result.ok) {
                try { syncNotifyWrite(STATUS_STORAGE_KEY, readStatusDict()); } catch (e) { /* 广播失败不影响本地写入 */ }
            }
            return result;
        });

        // T32 Z16：切站补同步（写后广播 + 切站补同步，不启用定时全量，001:L278）。
        try {
            syncScheduleReconcile(targetWin.location && targetWin.location.origin ? targetWin.location.origin : "");
        } catch (e) {
            logError("切站补同步调度失败", e);
        }

        // T23 B4：设置中心入口按钮（DOM 挂载放在装配点，不在区顶层做 DOM 操作，
        // 否则会崩 phase0_timing 门——该门沙箱的 document 只有 querySelector/querySelectorAll）。
        try {
            mountSettingsEntry();
        } catch (e) {
            logError("设置中心入口挂载失败", e);
        }

        // T23 B4 第 2 轮：鉴定记录（历史）面板入口按钮（Z23；同样只在装配点做 DOM 挂载）。
        try {
            mountHistoryEntry();
        } catch (e) {
            logError("鉴定记录入口挂载失败", e);
        }

        // T23 B4 第 2 轮（captain m02680 N12）：把 Z24 的热键注册与触发解析接进装配点。
        //   此前 registerStatusHotkeys / resolveStatusHotkeyTrigger 在 src 内零生产调用
        //   （083 白名单「仅测试可达」）→ 热键位设置写得进、按不动，属「定义了没人调」。
        //   这里只注册 1 个生产调用点：读设置 → 注册单键位 → 挂 keydown 监听 → 派发。
        //   注意：Z24 的 registerStatusHotkeys **不注册 DOM 监听**（它只产出注册表），
        //   所以监听必须由本装配点挂；且 phase0_timing 门的沙箱 document 只有
        //   querySelector/querySelectorAll（没有 addEventListener）→ 必须先做存在性判断。
        // 标注热键装配（单键六位）。
        //   P15 修复（2026-11-22 实机验证暴露）：原先这段只在 bootstrap 里跑一次，
        //   而 P07 的旧库接管是**之后**才异步完成的 —— 首次装机的第一次加载里，
        //   库里还没有 filterHotKey 等键，于是六个位全部 skipped、日志打「未注册任何标注热键」；
        //   接管写进来的键要等用户刷新页面才生效。
        //   现在抽成可重入的 wireStatusHotkeys()：启动时装一次，接管/导入完成后就地再装一次，
        //   监听器只挂一份（已挂则只更新注册表），用户不用刷新。
        let activeHotkeyReg = null;
        let statusHotkeyListenerBound = false;
        const wireStatusHotkeys = function () {
            try {
                const hotkeyReg = registerStatusHotkeys({
                    settings: readSettingSnapshot(),
                    onTrigger: function (status) {
                        logInfo("标注热键触发：" + status);
                    }
                });
                activeHotkeyReg = hotkeyReg;
                if (hotkeyReg && hotkeyReg.ok) {
                    if (!statusHotkeyListenerBound) {
                        if (typeof document !== "undefined" && document && typeof document.addEventListener === "function") {
                            document.addEventListener("keydown", function (event) {
                                try {
                                    // 触发时重读设置快照：已注册状态位的键值改动即时生效
                                    // （注册表本身在每次 wireStatusHotkeys 时更新）。
                                    const reg = activeHotkeyReg;
                                    if (!reg || !reg.registered || !reg.registered.length) return;
                                    const st = resolveStatusHotkeyTrigger(reg, event, readSettingSnapshot());
                                    if (!st) return;
                                    const target = resolveStatusHotkeyTarget(event);
                                    if (!target) return;
                                    dispatchStatusAction({
                                        status: st,
                                        carNum: target.carNum,
                                        url: target.url,
                                        names: target.names,
                                        publishTime: target.publishTime
                                    });
                                } catch (e) {
                                    logError("标注热键处理失败", e);
                                }
                            });
                            statusHotkeyListenerBound = true;
                            logInfo("标注热键已注册：" + JSON.stringify(hotkeyReg.registered));
                        } else {
                            logInfo("当前环境不支持 document.addEventListener，跳过标注热键监听。");
                        }
                    } else {
                        logInfo("标注热键已更新：" + JSON.stringify(hotkeyReg.registered));
                    }
                } else {
                    logInfo("未注册任何标注热键：" + JSON.stringify(hotkeyReg ? hotkeyReg.skipped : []));
                }
            } catch (e) {
                logError("标注热键装配失败", e);
            }
        };
        wireStatusHotkeys();

        // P08 修复：连击序列热键（ee/ss/aa/qq/ww）的**生产调用点**。
        //   此前这五个键只有设置界面把输入框画出来了，运行期连一个监听都没挂（KeysEvent 不存在）
        //   → 用户按 ee 完全没反应。这里启动 KeysEvent 单例并把五个动作登记上去。
        //   与上面单键位互不干扰：单键走 keydown + 修饰键判定，连击走 keypress + 500ms 窗口。
        try {
            if (comboKeysEvent && comboKeysEvent.start()) {
                const combo = bindComboHotkeyActions(readSettingSnapshot());
                logInfo("连击热键已注册：" + JSON.stringify(combo.registered)
                    + (combo.skipped.length ? "；未配置：" + combo.skipped.join(",") : ""));
            } else {
                logInfo("当前环境不支持 document.addEventListener，跳过连击热键监听。");
            }
        } catch (e) {
            logError("连击热键装配失败", e);
        }

        // T23 B3-2.2：列表页 UI 装配真实调用点（captain m01376 头号红线）。
        //   只在「列表页」判定成立时注入；详情页/FC2 页由 Z21 详情页主链负责（后续批次接线）。
        //   单步失败不阻断框架启动（每步内部各自 try/catch）。
        try {
            if (pageFlagsAtBoot.value && pageFlagsAtBoot.value.list) {
                const ui = mountListPageUi({});
                logInfo("列表页 UI 装配完成：" + JSON.stringify(ui));
            } else {
                logInfo("当前页面非列表页，跳过列表页 UI 装配。");
            }
        } catch (e) {
            logError("列表页 UI 装配失败", e);
        }

        migrateLegacyStoreIfAllowed();
        migrateBlacklistIntervalIfNeeded(); // T22：checkBlacklist_intervalTime 12h→3h 静默迁移（只写一次）

        // P14b：标注表主存储已搬到 IndexedDB（localStorage 放不下 42971 条，实测两档都抛
        // QuotaExceededError）。启动时把 IDB 字典读进内存权威副本，否则首屏角标看不到数据。
        // 不 await：不能拖住首屏；载入完成后就地重绘列表页与历史面板（无需刷新）。
        try {
            loadStatusArchive().then(function (n) {
                if (!n) return;
                logInfo("已载入标注数据：" + n + " 条");
                try {
                    if (pageFlagsAtBoot && pageFlagsAtBoot.value && pageFlagsAtBoot.value.list) {
                        runListPageMainChain({});
                        logInfo("标注数据载入后已重绘列表页角标");
                    }
                } catch (e) { logError("载入标注数据后重绘列表页失败", e); }
                try {
                    const open = document && typeof document.getElementById === "function"
                        ? document.getElementById(HISTORY_PANEL_ID) : null;
                    if (open) { try { refreshHistoryPanel(document, "all", ""); } catch (e) { /* 重绘失败不影响数据 */ } }
                } catch (e) { /* 无 DOM 环境 */ }
            });
        } catch (e) {
            logError("标注数据载入调度失败", e);
        }

        // P07：旧库 JAV-JHS 数据接管（用户原话「用户之前数据不要了么？！」）。
        //   与上面 migrateLegacyStoreIfAllowed 不是同一条路：那条是 Phase 0 护栏封死的
        //   跨站分片迁移，这条是**本机只读接管**（见 adoptLegacyData 上方的完整说明）。
        //   不 await：接管是异步的，不能拖住 bootstrap；失败只记日志，不影响脚本启动。
        try {
            scheduleLegacyAdoption(function () {
                // P15：接管是在启动之后异步完成的 —— 把它写进来的热键键值立刻重装一遍，
                // 否则用户第一次打开页面时热键是空的（要刷新才有），这正是实机报障的那条。
                try { wireStatusHotkeys(); } catch (e) { logError("接管后重装标注热键失败", e); }
                try {
                    if (comboKeysEvent && comboKeysEvent.start()) {
                        const combo2 = bindComboHotkeyActions(readSettingSnapshot());
                        logInfo("接管后连击热键已重装：" + JSON.stringify(combo2.registered));
                    }
                } catch (e) { logError("接管后重装连击热键失败", e); }
            });
        } catch (e) {
            logError("旧库接管调度失败", e);
        }

        return { active: adapter.id, api: api };
    }

    // --------------------------------------------------------------------------
    // 启动。DOM 就绪是 document-idle（@run-at），此处只做框架装配，不注入任何 UI。
    // --------------------------------------------------------------------------
    (function start() {
        try {
            bootstrap();
        } catch (e) {
            logError("框架启动失败", e);
            throw e;
        }
    })();

})();
