/*__MODULE:ui/styles/jv-auto-page-style.js__*/
class AutoPagePlugin extends BasePlugin {

    constructor() {
        super(...arguments);
        __publicField(this, "preloadDistance", 500);
        __publicField(this, "currentPage", this.getInitialPageNumber());
        __publicField(this, "pageItems", []);
    }
    getName() {
        return "AutoPagePlugin";
    }
    async initCss() {
        return "\n            " + jvAutoPageStyle + "\n        ";
    }
    async handle() {
        this.waterfall().then();
    }
    getInitialPageNumber() {
        if (isJavBus) {
            const match = currentHref.match(/\/(page|star\/[^/]+)\/(\d+)/);
            return match ? parseInt(match[2], 10) : 1;
        }
        if (isJavDb) {
            const match = currentHref.match(/[?&]page=(\d+)/);
            return match ? parseInt(match[1], 10) : 1;
        }
        return 1;
    }
    async waterfall() {
        if (await this.shouldDisablePaging()) return;
        const selector = this.getSelector();
        this.container = document.querySelector(selector.boxSelector);
        if (!this.container) {
            console.error("没有找到容器节点,停止瀑布流!");
            return;
        }
        this.loader = document.createElement("div");
        this.loader.className = "jhs-scroll";
        this.container.parentNode.insertBefore(this.loader, this.container.nextSibling);
        this.pageItems.push({
            page: this.currentPage,
            top: 0,
            url: window.location.href
        });
        this.loader.addEventListener("click", (() => {
            this.loader.classList.contains("waterfall-error") && this.loadNextPage().then();
        }));
        window.addEventListener("scroll", (() => {
            this.checkLoad();
            this.checkScrollPosition();
        }));
        const nextLink = document.querySelector(selector.nextPageSelector);
        this.nextUrl = null == nextLink ? void 0 : nextLink.href;
        this.hasMore = !!this.nextUrl;
        setTimeout((() => {
            this.checkLoad();
        }), 1e3);
        this.hasMore || this.setState("waterfall-no-more", "已经到底了");
    }
    async loadNextPage() {
        var _a2;
        if (await storageManager.getSetting("autoPage", YES) === NO) {
            this.setState("waterfall-loading", "");
            return;
        }
        if (this.isLoading || !this.nextUrl) return;
        try { var _jvNp0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L66", e); }
        this.isLoading = !0;
        this.setState("waterfall-loading", "加载中...");
        const selector = this.getSelector();
        try {
            const pageNum = utils.getUrlParam(this.nextUrl, "page");
            let maxPage = 60;
            try {
                const configuredMaxPage = Number(await storageManager.getSetting("autoPageMaxPages", 60));
                configuredMaxPage > 0 && configuredMaxPage <= 60 && (maxPage = configuredMaxPage);
            } catch (e) { jvWarn("S5 catch@if:L76", e); }
            currentHref.includes("c11") && (maxPage = 30);
            if (isJavDb && pageNum > maxPage || currentHref.includes("month")) {
                const beyond60Plugin = jvPorts.pluginManager().getBean("Beyond60Plugin");
                if (beyond60Plugin) {
                    const {html: html2, nextUrl: nextUrl, hasMore: hasMore} = await beyond60Plugin.handleBeyond60(this.nextUrl);
                    if (html2) {
                        const pageTop2 = this.container.scrollHeight;
                        this.pageItems.push({
                            page: this.currentPage + 1,
                            top: pageTop2,
                            url: this.nextUrl
                        });
                        $(".movie-list").append(html2);
                    }
                    this.hasMore = hasMore;
                    this.nextUrl = nextUrl;
                    const $ul = beyond60Plugin.createPagination(pageNum, hasMore);
                    $(".pagination").html($ul);
                    this.setState("waterfall-loading", "");
                    this.hasMore || this.setState("waterfall-no-more", "已经到底了");
                    return;
                }
            }
            const html = await gmHttp.get(this.nextUrl);
            clog.log("请求下一页内容:", this.nextUrl);
            const $dom = utils.htmlTo$dom(html);
            isJavBus && $dom.find(".avatar-box").length > 0 && $dom.find(".avatar-box").parent().remove();
            let itemList = $dom.find(this.getSelector().requestDomItemSelector);
            const currentBoxCarInfoList = this.getBoxCarInfoList(), nextPageBoxCarInfoList = this.getBoxCarInfoList(itemList);
            if (this.checkDuplicateCarNumbers(currentBoxCarInfoList, nextPageBoxCarInfoList)) {
                this.nextUrl = null;
                this.hasMore = !1;
                this.setState("waterfall-error", "翻页内容出现重复数据, 可能首页已更新了新视频 或 页码受JavDB限制, 停止瀑布流");
                return;
            }
            const pageTop = this.container.scrollHeight;
            this.pageItems.push({
                page: this.currentPage + 1,
                top: pageTop,
                url: this.nextUrl
            });
            const listPagePlugin = jvPorts.pluginManager().getBean("ListPagePlugin");
            let coverImgNodeList = $dom.find(this.getSelector().coverImgSelector);
            listPagePlugin.replaceHdImg(coverImgNodeList);
            $(this.getSelector().boxSelector).append(itemList);
            this.nextUrl = null == (_a2 = $dom.find(selector.nextPageSelector)) ? void 0 : _a2.attr("href");
            this.hasMore = !!this.nextUrl;
            let pagination = $dom.find(".pagination");
            $(".pagination").replaceWith(pagination);
            this.setState("waterfall-loading", "");
            this.hasMore || this.setState("waterfall-no-more", "已经到底了");
        } catch (e) {
            clog.error("加载失败:", e);
            this.setState("waterfall-error", "加载失败，点击重试");
        } finally {
            this.isLoading = !1;
            try { jvProfRec("翻页加载", jvProfSpan(_jvNp0)); } catch (e) { jvWarn("S5 catch@if:L133", e); }
        }
    }
    checkScrollPosition() {
        const scrollPosition = window.scrollY;
        for (let i = this.pageItems.length - 1; i >= 0; i--) {
            const page = this.pageItems[i];
            if (scrollPosition >= page.top) {
                if (this.currentPage !== page.page) {
                    this.currentPage = page.page;
                    this.updatePageUrl(page.url);
                }
                break;
            }
        }
    }
    checkLoad() {
        if (!this.loader) return;
        this.loader.getBoundingClientRect().top < window.innerHeight + this.preloadDistance && this.loadNextPage().then();
    }
    async shouldDisablePaging() {
        if (!window.isListPage) return !0;
        await storageManager.getSetting("autoPage", YES);
        /* 2.9.16（137 K-4）："handlePlayback=1" / "handleTop=1" 两条是 2.9.16 已删的热播/Top250 两插件的
           深链参数（见 notes/V2.9.2/137 §八），现无任何页面会带此参数；保留是为老用户收藏夹里的历史 URL 兜底，不影响活路径 */
        return [ "search?q", "handlePlayback=1", "handleTop=1", "/want_watch_videos", "/watched_videos", "/search_advanced?type=100" ].some((path => currentHref.includes(path)));
    }
    updatePageUrl(url) {
        window.history.replaceState({}, "", url);
        isJavBus && (document.title = document.title.replace(/第\d+頁/, `第${this.currentPage}頁`));
    }
    setState(state, text) {
        this.loader.className = `jhs-scroll ${state}`;
        this.loader.textContent = text;
    }
}
