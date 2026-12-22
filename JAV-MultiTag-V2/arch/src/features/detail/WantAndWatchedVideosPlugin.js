class WantAndWatchedVideosPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "currentPage", 1);
    }
    getName() {
        return "WantAndWatchedVideosPlugin";
    }
    async handle() {
        if (window.location.href.includes("/want_watch_videos")) {
            $("h3").append('<a class="a-primary" id="wantWatchBtn" style="padding:10px;">导入至 JAV-MultiTag</a>');
            $("#wantWatchBtn").on("click", (event => {
                this.importWantWatchVideos(event, "是否将 想看的影片 导入到 鉴定记录-收藏?", Status_FAVORITE);
            }));
        }
        if (window.location.href.includes("/watched_videos")) {
            $("h3").append('<a class="a-success" id="wantWatchBtn" style="padding:10px;">导入至 JAV-MultiTag</a>');
            $("#wantWatchBtn").on("click", (event => {
                this.importWantWatchVideos(event, "是否将 看过的影片 导入到 鉴定记录-已观看?", Status_HAS_WATCH);
            }));
        }
    }
    importWantWatchVideos(event, title, statusType) {
        this.currentPage = utils.getUrlParam(currentHref, "page") || 1;
        let confirmMsg = `${title} <br/> <span style='color: #f40'>执行此功能前请记得备份数据</span>`;
        this.currentPage > 1 && (confirmMsg += `<br/><br/><strong style="color: #2196F3;">是否从当前页面 (第${this.currentPage}页) 开始追加导入？</strong>`);
        utils.q(null, confirmMsg, (async () => {
            let loadObj = loading();
            try {
                await this.parseMovieList(statusType);
            } catch (e) {
                clog.error(e);
            } finally {
                loadObj.close();
            }
        }));
    }
    async parseMovieList(statusType, $dom) {
        const container = $dom || $("body"), movieList = container.find(this.getSelector().itemSelector), nextPageLink = container.find(".pagination-next").attr("href");
        if (0 === movieList.length) {
            show.success("导入结束!");
            return;
        }
        show.info(`正在处理第 ${this.currentPage} 页...`);
        const allLocalCars = await storageManager.getCarList(), carNumCache = new Set(allLocalCars.map((c => c.carNum))), currentPageRecords = [];
        movieList.each(((i, element) => {
            const item = $(element), href = item.find("a").attr("href"), publishTime = item.find(".meta").text().trim();
            let carNum2 = jvStripStateIcon(item.find(".video-title strong").text());
            carNum2 = this._formatWesternCar(carNum2, publishTime);
            carNum2 && href && !carNumCache.has(carNum2) && currentPageRecords.push({
                carNum: carNum2,
                url: href,
                names: null,
                actionType: statusType,
                publishTime: publishTime
            });
        }));
        if (currentPageRecords.length > 0) try {
            await storageManager.saveCarList(currentPageRecords);
            clog.log(`第 ${this.currentPage} 页：成功写入 ${currentPageRecords.length} 条`);
        } catch (e) {
            clog.error("批量保存失败:", e);
        }
        this.currentPage++;
        let nextUrl = nextPageLink || utils.setUrlParam(currentHref, "page", this.currentPage);
        clog.log(nextUrl);
        await new Promise((resolve => setTimeout(resolve, 200)));
        try {
            const html = await gmHttp.get(nextUrl), next$dom = utils.htmlTo$dom(html);
            await this.parseMovieList(statusType, next$dom);
        } catch (e) {
            clog.error("请求下一页失败", e);
        }
    }
}