/*__MODULE:ui/styles/jv-magnet-hub-style.js__*/
class MagnetHubPlugin extends BasePlugin {

    constructor() {
        super(...arguments);
        __publicField(this, "currentEngine", null);
        __publicField(this, "searchEngines", [ {
            name: "U9A9",
            id: "u9a9",
            url: "https://u9a9.com/?type=2&search={keyword}",
            targetPage: "https://u9a9.com/?type=2&search={keyword}",
            parseHtml: this.parseU3C3
        }, {
            name: "U3C3",
            id: "u3c3",
            url: "https://u3c3.com/?search2=a8lr16lo&search={keyword}",
            targetPage: "https://u3c3.com/?search2=a8lr16lo&search={keyword}",
            parseHtml: this.parseU3C3
        }, {
            name: "Sukebei",
            id: "Sukebei",
            url: "https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}",
            targetPage: "https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}",
            parseHtml: this.parseU3C3
        } ]);
    }
    getName() {
        return "MagnetHubPlugin";
    }
    async initCss() {
        return "\n            " + jvMagnetHubStyle + "\n        ";
    }
    createMagnetHub(keyword) {
        /* F-11：入口先归一化，再按「完整前缀形态 → 裸形态」给候选。
           原实现只有 keyword.replace("FC2-","")，对 FC2PPV-5008653 是空操作（无 "FC2-" 子串），
           对 300MIUM-1410 也保持完整形态、拿不到裸形态那批种子。 */
        const _terms = (typeof jvSearchTerms === "function") ? jvSearchTerms(keyword) : [];
        if (_terms.length) keyword = _terms[0];
        else keyword = String(keyword == null ? "" : keyword).replace("FC2-", "");
        const $container = $('<div class="magnet-container"></div>'), $tabs = $('<div class="magnet-tabs"></div>'), key = "jhs_magnetHub_selectedEngine", savedEngineId = localStorage.getItem(key);
        let defaultEngineIndex = 0;
        const $tabBox = $('<div style="display: flex;"></div>');
        this.searchEngines.forEach(((engine, index) => {
            const $tab = $(`<div class="magnet-tab" data-engine="${engine.id}">${engine.name}</div>`);
            if (savedEngineId && engine.id === savedEngineId) {
                $tab.addClass("active");
                this.currentEngine = engine;
                defaultEngineIndex = index;
            } else if (0 === index && !savedEngineId) {
                $tab.addClass("active");
                this.currentEngine = engine;
            }
            $tabBox.append($tab);
        }));
        $tabs.append($tabBox);
        $tabs.append(`<a style="margin-right: 20px;margin-top:3px" id="targetBox" href="${this.currentEngine.targetPage.replace("{keyword}", encodeURIComponent(keyword))}" target="_blank">原网页</a>`);
        $container.append($tabs);
        const $resultsContainer = $('<div class="magnet-results"></div>');
        $container.append($resultsContainer);
        $container.on("click", ".magnet-tab", (e => {
            const engineId = $(e.target).data("engine");
            this.currentEngine = this.searchEngines.find((engine => engine.id === engineId));
            $("#targetBox").attr("href", this.currentEngine.targetPage.replace("{keyword}", encodeURIComponent(keyword)));
            localStorage.setItem(key, engineId);
            $container.find(".magnet-tab").removeClass("active");
            $(e.target).addClass("active");
            this.searchEngine($resultsContainer, this.currentEngine, keyword, _terms);
        }));
        this.searchEngine($resultsContainer, this.currentEngine || this.searchEngines[defaultEngineIndex], keyword, _terms);
        return $container;
    }
    searchEngine($container, engine, keyword, terms, ti) {
        /* F-11：按候选形态依次试，命中即停。站点上「完整前缀形态」与「裸形态」是两批不同的种子，
           只发一种必然漏（MediaTool magnet.py:186-218 同样结论）。 */
        const _list = (Array.isArray(terms) && terms.length) ? terms : [ keyword ];
        const _idx = (typeof ti === "number" && ti >= 0) ? ti : 0;
        const term = String(_list[_idx] == null ? "" : _list[_idx]) || String(keyword == null ? "" : keyword);
        $container.html(`<div class="magnet-loading">正在从 ${engine.name} 搜索 "${term}"...</div>`);
        const cacheKey = `${engine.name}_${term}`;
        try { sessionStorage.getItem(cacheKey); } catch (e) { /* 隐私模式下存储不可用，忽略缓存读取失败 */ jvWarn("S5 catch@searchEngine:L78", e); }
        const url = engine.url.replace("{keyword}", encodeURIComponent(term));
        engine.parseHtml && GM_xmlhttpRequest({
            method: "GET",
            url: url,
            onload: response => {
                try {
                    const results = engine.parseHtml.call(this, response.responseText, term);
                    if (results && results.length > 0) {
                        try { sessionStorage.setItem(cacheKey, JSON.stringify(results)); } catch (e) { /* 隐私模式写入失败，忽略 */ jvWarn("S5 catch@searchEngine:L87", e); }
                        this.displayResults($container, results, engine.name);
                        return;
                    }
                    if (_idx + 1 < _list.length) {
                        this.searchEngine($container, engine, keyword, _list, _idx + 1);
                        return;
                    }
                    this.displayResults($container, results || [], engine.name);
                } catch (e) {
                    $container.html(`<div class="magnet-error">解析 ${engine.name} 结果失败: ${e.message}</div>`);
                }
            },
            onerror: error => {
                $container.html(`<div class="magnet-error">从 ${engine.name} 获取数据失败: ${error.statusText}</div>`);
            }
        });
        engine.parseJson && engine.parseJson.call(this, $container, engine, term, cacheKey);
    }
    displayResults($container, results, engineName) {
        $container.empty();
        if (0 !== results.length) {
            results.forEach((result => {
                const $result = $(`
                <div class="magnet-result">
                    <div class="magnet-title"><a href="${result.magnet}" style="color:${jvMagnetColor()};">${result.title}</a></div>
                    <div class="magnet-info">
                        <span>大小: ${result.size || "未知"}</span>
                        <span>日期: ${result.date || "未知"}</span>
                    </div>
                    <div class="magnet-copy">
                        <button class="magnet-hub-btn copy-btn" data-magnet="${result.magnet}">复制链接</button>
                        <button class="magnet-hub-btn down-115" data-magnet="${result.magnet}">115离线下载</button>
                    </div>
                </div>
            `);
                $container.append($result);
            }));
            $container.on("click", ".copy-btn", (function() {
                const $btn = $(this), magnet = $btn.data("magnet");
                navigator.clipboard ? navigator.clipboard.writeText(magnet).then((() => {
                    showCopiedFeedback($btn);
                })).catch((err => {
                    fallbackCopy(magnet, $btn);
                })) : fallbackCopy(magnet, $btn);
            }));
            /* U-7 #11：点击处理器迁入 entry.js 公共层 jvHandleDown115Click（与 ReviewPlugin 同一份）。 */
            $container.on("click", ".down-115", jvHandleDown115Click);
        } else $container.append('<div class="magnet-error">没有找到相关结果</div>');
        function showCopiedFeedback($btn) {
            const originalText = $btn.text();
            $btn.addClass("copied").text("已复制");
            setTimeout((() => {
                $btn.removeClass("copied").text(originalText);
            }), 2e3);
        }
        function fallbackCopy(text, $btn) {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.style.position = "fixed";
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand("copy");
                showCopiedFeedback($btn);
            } catch (err) {
                console.error("复制失败:", err);
                alert("复制失败，请手动复制链接");
            }
            document.body.removeChild(textarea);
        }
    }
    parseU3C3(html, keyword) {
        const $dom = utils.htmlTo$dom(html), results = [];
        $dom.find(".torrent-list tbody tr").each(((i, el) => {
            const $el = $(el);
            if ($el.text().includes("置顶")) return;
            const title = $el.find("td:nth-child(2) a").attr("title") || $el.find("td:nth-child(2) a").text().trim();
            if (!title.toLowerCase().includes(keyword.toLowerCase())) return;
            const magnet = $el.find("td:nth-child(3) a[href^='magnet:']").attr("href"), size = $el.find("td:nth-child(4)").text().trim(), date = $el.find("td:nth-child(5)").text().trim();
            magnet && results.push({
                title: title,
                magnet: magnet,
                size: size,
                date: date
            });
        }));
        return results;
    }
}
