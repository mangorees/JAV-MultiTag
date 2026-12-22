class ReviewPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "floorIndex", 1);
        __publicField(this, "isInit", !1);
    }
    getName() {
        return "ReviewPlugin";
    }
    async handle() {
        /* U-7 #11：点击处理器迁入 entry.js 公共层 jvHandleDown115Click（与 MagnetHubPlugin 同一份）。 */
        $(document).on("click", ".down-115", jvHandleDown115Click);
        if (window.isDetailPage) {
            if (isJavDb) {
                const movieId = this.parseMovieId(window.location.href);
                await this.showReview(movieId);
                await jvPorts.pluginManager().getBean("RelatedPlugin").showRelated($("#magnets-content"), movieId);
            }
            if (isJavBus) {
                let carNum2 = this.getPageInfo().carNum;
                const matchedItem = (await javDbApi.searchMovieId(carNum2)).find((item => item.carNum.toLowerCase() === carNum2.toLowerCase())), movieId = matchedItem ? matchedItem.movieId : null;
                if (!movieId) return;
                this.showReview(movieId, $("#sample-waterfall")).then();
            }
        }
    }
    async showReview(movieId, $eleBox) {
        const enableLoadReview = await storageManager.getSetting("enableLoadReview", YES), $magnets = $eleBox || $("#magnets-content");
        $magnets.append(`
            <div style="display: flex; align-items: center; margin: 16px 0; color: #666; font-size: 14px;">
                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>
                <span style="padding: 0 10px;" data-tip="想要发表评论? 滑上去, 点击上面的按钮-看过">❓ 评论区</span>
                <a id="reviewsFold" style="margin-left: 8px; color: #1890ff; text-decoration: none; display: flex; align-items: center;">
                    <span class="toggle-text">${enableLoadReview === YES ? "折叠" : "展开"}</span>
                    <span class="toggle-icon" style="margin-left: 4px;">${enableLoadReview === YES ? "▲" : "▼"}</span>
                </a>
                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>
            </div>
        `);
        $("#reviewsFold").on("click", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $text = $("#reviewsFold .toggle-text"), $icon = $("#reviewsFold .toggle-icon"), isFolded = "展开" === $text.text();
            $text.text(isFolded ? "折叠" : "展开");
            $icon.text(isFolded ? "▲" : "▼");
            if (isFolded) {
                $("#reviewsContainer").show();
                $("#reviewsFooter").show();
                if (!this.isInit) {
                    this.fetchAndDisplayReviews(movieId);
                    this.isInit = !0;
                }
                storageManager.saveSettingItem("enableLoadReview", YES);
            } else {
                $("#reviewsContainer").hide();
                $("#reviewsFooter").hide();
                storageManager.saveSettingItem("enableLoadReview", NO);
            }
        }));
        $magnets.append('<div id="reviewsContainer"></div>');
        $magnets.append('<div id="reviewsFooter"></div>');
        enableLoadReview === YES && await this.fetchAndDisplayReviews(movieId);
    }
    async fetchAndDisplayReviews(movieId) {
        const $reviewsContainer = $("#reviewsContainer"), $reviewsFooter = $("#reviewsFooter");
        $reviewsContainer.append('<div id="reviewsLoading" style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">获取评论中...</div>');
        const reviewCount = await storageManager.getSetting("reviewCount", 20);
        let dataList = null, failReason = "", upgradeRequired = false;
        try {
            dataList = await javDbApi.getReviews(movieId, 1, reviewCount);
        } catch (e) {
            /* 354 §9：App 失败后同一次调用已走网页回退 1 次；合并错误同时含 App 侧与网页侧原因。旧 MD5 签名路径已移除，仅保留旧键清理调用。 */
            try { javDbApi.removeSignature(); } catch (eRm) { jvWarn("S5 catch@if:L83", eRm); }
            const finfo = jvJdFailInfo(e);
            failReason = finfo.html;
            upgradeRequired = finfo.upgrade;
            jvWarn("[评论加载] 获取评论失败：" + ((e && e.message) ? e.message : String(e)));
            clog.error("获取评论失败:", e);
            console.error("获取评论失败:", e);
        } finally {
            $("#reviewsLoading").remove();
        }
        if (!dataList && upgradeRequired) {
            /* App 返回 upgrade-required 且网页回退也失败：只提示现状（可先登录网页账号重试），不自动重试、不改请求。 */
            $reviewsContainer.append('\n                <div id="reviewsUpgradeNotice" style="margin-top:15px;background-color:#fff8e6;border:1px solid #f0d58c;padding:10px;margin-left: -10px;color:#7a5a00;line-height:1.7;">\n                    <div style="font-weight:bold;">评论暂不可用</div>\n                    <div>' + failReason + '</div>\n                </div>\n            ');
            return;
        }
        if (!dataList) {
            $reviewsContainer.append('\n                <div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">\n                    获取评论失败\n                    <a id="retryFetchReviews" href="javascript:;" style="margin-left: 10px; color: #1890ff; text-decoration: none;">重试</a>' + (failReason ? '\n                    <div id="reviewsFailReason" style="margin-top:6px;color:#c0392b;font-size:12px;word-break:break-all;">原因：' + failReason + '</div>' : '') + '\n                </div>\n            ');
            $("#retryFetchReviews").on("click", (async () => {
                $("#retryFetchReviews").parent().remove();
                await this.fetchAndDisplayReviews(movieId);
            }));
            return;
        }
        if (0 === dataList.length) {
            $reviewsContainer.append('<div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">无评论</div>');
            return;
        }
        const reviewKeywordList = await storageManager.getReviewFilterKeywordList();
        this.displayReviews(dataList, $reviewsContainer, reviewKeywordList);
        if (dataList.length === reviewCount || dataList.hasNext === true) {
            $reviewsFooter.html('\n                <button id="loadMoreReviews" style="width:100%; background-color: #e1f5fe; border:none; padding:10px; margin-top:10px; cursor:pointer; color:#0277bd; font-weight:bold; border-radius:4px;">\n                    加载更多评论\n                </button>\n                <div id="reviewsEnd" style="display:none; text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部评论</div>\n            ');
            let currentPage = 1, $loadMoreReviews = $("#loadMoreReviews");
            $loadMoreReviews.on("click", (async () => {
                $loadMoreReviews.text("加载中...").prop("disabled", !0);
                currentPage++;
                let moreData, moreErr = "", moreUpgrade = false;
                try {
                    moreData = await javDbApi.getReviews(movieId, currentPage, reviewCount);
                } catch (e) {
                    try { javDbApi.removeSignature(); } catch (eRm) { jvWarn("S5 catch@if:L122", eRm); }
                    const finfo = jvJdFailInfo(e);
                    moreErr = finfo.html;
                    moreUpgrade = finfo.upgrade;
                    jvWarn("[评论加载更多] 获取评论失败：" + ((e && e.message) ? e.message : String(e)));
                    console.error(moreUpgrade ? "加载更多评论失败（App 升级要求且网页回退失败）:" : "加载更多评论失败:", e);
                } finally {
                    $("#reviewsMoreFailReason").remove();
                    if (moreUpgrade) {
                        /* 停手提示原因，不保留可重试按钮、不自动重试。 */
                        $loadMoreReviews.remove();
                        $reviewsFooter.append('<div id="reviewsMoreFailReason" style="margin-top:6px;color:#7a5a00;font-size:12px;word-break:break-all;">' + moreErr + '</div>');
                    } else {
                        $loadMoreReviews.text("加载失败, 请点击重试").prop("disabled", !1);
                        moreErr && $loadMoreReviews.after('<div id="reviewsMoreFailReason" style="margin-top:6px;color:#c0392b;font-size:12px;word-break:break-all;">原因：' + moreErr + '</div>');
                    }
                }
                if (moreUpgrade) return;
                if (moreData) {
                    this.displayReviews(moreData, $reviewsContainer, reviewKeywordList);
                    if (moreData.length < reviewCount && moreData.hasNext !== true) {
                        $loadMoreReviews.remove();
                        $("#reviewsEnd").show();
                    } else $loadMoreReviews.text("加载更多评论").prop("disabled", !1);
                }
            }));
        } else $reviewsFooter.html('<div style="text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部评论</div>');
    }
    displayReviews(dataList, $container, reviewKeywordList) {
        if (dataList.length) {
            const keywords = Array.isArray(reviewKeywordList) ? reviewKeywordList : [];
            /* 354 §9.2.7（M5 H-3）：评论正文一律按不可信文本做 HTML 转义后再进 innerHTML——App JSON 直出的文本、
               以及网页回退里 .content 经 textContent 解码出来的裸 `<b>` 等，都只能作为文字显示。
               磁链/ed2k/外链高亮仍在原文上做正则切分（避免先转义把引号变 &quot; 后被 URL 正则吞进去），
               命中片段也转义后写入属性与文本；未命中片段整体转义。不需要 jvLinkifyHtmlString 在场也安全。 */
            const jvEscHtmlText = (s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"));
            const contentLinkRe = /ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|\/|magnet:\?[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+|https?:\/\/[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+/g;
            dataList.forEach((item => {
                const contentRaw = (item && item.content != null) ? String(item.content) : "";
                const usernameRaw = (item && item.username != null && item.username !== "") ? String(item.username) : "匿名用户";
                if (keywords.length && keywords.some((keyword => contentRaw.includes(keyword)))) return;
                const scoreNum = Math.max(0, Math.min(5, Math.floor(Number(item && item.score) || 0)));
                const starsHtml = Array(scoreNum).fill('<i class="icon-star"></i>').join("");
                let content = "", lastCut = 0, mm;
                contentLinkRe.lastIndex = 0;
                while ((mm = contentLinkRe.exec(contentRaw)) !== null) {
                    if (!mm[0]) { contentLinkRe.lastIndex++; continue; }
                    content += jvEscHtmlText(contentRaw.slice(lastCut, mm.index));
                    const match = mm[0], safeMatch = jvEscHtmlText(match);
                    content += match.startsWith("ed2k://") ? `
                            <span style="word-break: break-all;background: #e0f2fe;color:${jvMagnetColor()};">${safeMatch}</span>
                            <button class="button is-info down-115" data-magnet="${safeMatch}" style="font-size: 11px">115离线下载</button>
                        ` : match.startsWith("magnet:") ? `
                            <a href="${safeMatch}" class="a-primary" style="color:${jvMagnetColor()};padding:0; word-break: break-all; white-space: pre-wrap;" target="_blank" rel="noopener noreferrer">${safeMatch}</a>
                            <button class="button is-info down-115" data-magnet="${safeMatch}" style="font-size: 11px">115离线下载</button>
                        ` : `
                            <a href="${safeMatch}" class="a-primary" style="padding:0; word-break: break-all; white-space: pre-wrap;" target="_blank" rel="noopener noreferrer">${safeMatch}</a>
                        `;
                    lastCut = mm.index + match.length;
                }
                content += jvEscHtmlText(contentRaw.slice(lastCut));
                /* 354 §9.2.7：created_at 可能为 null/空串/不可解析（App 映射给 null、网页回退没有 .time）——无时间或格式非法时输出空串，不抛错。 */
                let createdText = "";
                try {
                    if (item && item.created_at != null && item.created_at !== "") createdText = utils.formatDate(item.created_at) || "";
                } catch (eCreated) { jvWarn("S5 catch@if:L187", eCreated); createdText = ""; }
                const commentHtml = `
                <div class="item columns is-desktop" style="display:block;margin-top:6px;background-color:#ffffff;padding:10px;margin-left: -10px;word-break: break-word;position:relative;">
                    <span style="position:absolute;top:5px;right:10px;color:#999;font-size:12px;">#${this.floorIndex++}楼</span>
                    ${jvApiErrHtml(usernameRaw, 80)} &nbsp;&nbsp; <span class="score-stars">${starsHtml}</span> 
                    <span class="time">${jvEscHtmlText(createdText)}</span> 
                    &nbsp;&nbsp; 点赞:${Number(item && item.likes_count) || 0}
                    <p class="review-content" style="margin-top: 5px;"> ${(typeof jvLinkifyHtmlString === "function") ? jvLinkifyHtmlString(content) : content} </p>
                </div>
            `;
                $container.append(commentHtml);
            }));
            this.rightClickFilter();
        }
    }
    async rightClickFilter() {
        await storageManager.getSetting("enableTitleSelectFilter", YES) === YES && utils.rightClick(document.body, ".review-content", (async event => {
            const selectedText = window.getSelection().toString();
            if (selectedText) {
                event.preventDefault();
                await utils.q(event, `是否将 '${selectedText}' 加入评论区关键词?`, (async () => {
                    await storageManager.saveReviewFilterKeyword(selectedText);
                    show.ok("操作成功, 刷新页面后生效");
                }));
            }
        }));
    }
}
