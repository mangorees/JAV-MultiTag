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
                const info = getBoxCarInfo(pageJq(el));
                if (info && info.carNum && out.indexOf(info.carNum) === -1) out.push(info.carNum);
            });
        } catch (e) {
            logError("收集本页番号失败", e);
        }
        return out;
    }

    /**
     * 写剪贴板（优先 navigator.clipboard，失败时退回 textarea + execCommand）。
     * 为什么不引 GM_setClipboard：本脚本 @grant 只有 unsafeWindow / GM_setValue / GM_getValue。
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
            const info = getBoxCarInfo($box);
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

