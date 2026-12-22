/*__MODULE:ui/styles/jv-translate-style.js__*/
class TranslatePlugin extends BasePlugin {

    getName() {
        return "TranslatePlugin";
    }
    async initCss() {
        return "\n            " + jvTranslateStyle + "\n        ";
    }
    handle() {
        isDetailPage && this.translate();
    }
    async translate(carNum2, showCarNum = !0) {
        if (await storageManager.getSetting("translateTitle", YES) !== YES) return;
        isJavBus && (showCarNum = !1);
        let $titleElement = $(".origin-title");
        $titleElement.length || ($titleElement = $(".current-title"));
        $titleElement.length || ($titleElement = $("h3"));
        if (!$titleElement.length) return;
        const originalText = $titleElement.text().trim();
        if (!originalText) {
            show.error("获取标题失败, 无法进行翻译");
            return;
        }
        $titleElement.after('<div class="translated-title">翻译中...</div>');
        const $loadingElement = $titleElement.next(".translated-title");
        carNum2 || (carNum2 = this.getPageInfo().carNum);
        /* V2.5.1：详情页同样走净化版读取，别让缓存里的文件名坏值继续显示。 */
        const cache = jvLoadTranslateCache();
        const legacyCached = jvIsDirtyTranslate(cache[carNum2]) ? "" : cache[carNum2];
        const detailOrder = await jvTrGetOrder();
        let detailCachedKey = "", detailCached = "";
        if (!legacyCached) {
            for (const eid of detailOrder) {
                const k = jvTrTextKey(originalText, eid);
                if (!jvIsDirtyTranslate(cache[k])) { detailCachedKey = k; detailCached = jvTrTextOf(cache[k]); break; }
            }
        }
        const cached = detailCached || legacyCached;
        cached ? $loadingElement.html(showCarNum ? carNum2 + "&nbsp;&nbsp;&nbsp;" + cached : cached) : translateTextEx(originalText, "ja", "zh-CN").then((result => {
            const translatedText = result.text;
            /* 批2 A-03：详情页结果也按产出引擎分键落盘（不再写入会被覆盖的裸番号键）。 */
            try {
                const key = jvTrTextKey(originalText, result.engine);
                cache[key] = { t: translatedText, at: Date.now(), u: Date.now(), e: result.engine };
                localStorage.setItem("jhs_translate", JSON.stringify(cache));
            } catch (e) { jvWarn("S5 catch@if:L45", e); }
            $loadingElement.html(showCarNum ? carNum2 + "&nbsp;&nbsp;&nbsp;" + translatedText : translatedText);
        })).catch((error => {
            console.error("翻译失败:", error);
            $loadingElement.remove();
        }));
    }
}
