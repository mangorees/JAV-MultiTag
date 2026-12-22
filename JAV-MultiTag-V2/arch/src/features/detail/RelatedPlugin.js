class RelatedPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "floorIndex", 1);
        __publicField(this, "isInit", !1);
    }
    getName() {
        return "RelatedPlugin";
    }
    async showRelated($eleBox, movieId) {
        const enableLoadRelated = await storageManager.getSetting("enableLoadRelated", NO), $magnets = $eleBox;
        if (movieId) {
            $magnets.append(`
            <div style="display: flex; align-items: center; margin: 16px 0; color: #666; font-size: 14px;">
                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>
                <span style="padding: 0 10px;">相关清单</span>
                <a id="relatedFold" style="margin-left: 8px; color: #1890ff; text-decoration: none; display: flex; align-items: center;">
                    <span class="toggle-text">${enableLoadRelated === YES ? "折叠" : "展开"}</span>
                    <span class="toggle-icon" style="margin-left: 4px;">${enableLoadRelated === YES ? "▲" : "▼"}</span>
                </a>
                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>
            </div>
        `);
            $("#relatedFold").on("click", (event => {
                event.preventDefault();
                event.stopPropagation();
                const $text = $("#relatedFold .toggle-text"), $icon = $("#relatedFold .toggle-icon"), isFolded = "展开" === $text.text();
                $text.text(isFolded ? "折叠" : "展开");
                $icon.text(isFolded ? "▲" : "▼");
                if (isFolded) {
                    $("#relatedContainer").show();
                    $("#relatedFooter").show();
                    if (!this.isInit) {
                        this.fetchAndDisplayRelateds(movieId);
                        this.isInit = !0;
                    }
                    storageManager.saveSettingItem("enableLoadRelated", YES);
                } else {
                    $("#relatedContainer").hide();
                    $("#relatedFooter").hide();
                    storageManager.saveSettingItem("enableLoadRelated", NO);
                }
            }));
            $magnets.append('<div id="relatedContainer"></div>');
            $magnets.append('<div id="relatedFooter"></div>');
            enableLoadRelated === YES && await this.fetchAndDisplayRelateds(movieId);
        } else show.error("未传入movieId");
    }
    async fetchAndDisplayRelateds(movieId) {
        const $relatedContainer = $("#relatedContainer"), $relatedFooter = $("#relatedFooter");
        $relatedContainer.append('<div id="relatedLoading" style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">获取清单中...</div>');
        let dataList = null, relFailReason = "", relUpgrade = false;
        try {
            dataList = await javDbApi.related(movieId, 1, 20);
        } catch (e) {
            /* 354 §9：App 失败后同一次调用已走网页回退 1 次；合并错误同时含 App 侧与网页侧原因。 */
            const finfo = jvJdFailInfo(e);
            relFailReason = finfo.html;
            relUpgrade = finfo.upgrade;
            jvWarn("[相关清单] 获取清单失败：" + ((e && e.message) ? e.message : String(e)));
            console.error(relUpgrade ? "获取清单失败（App 升级要求且网页回退失败）:" : "获取清单失败:", e);
        } finally {
            $("#relatedLoading").remove();
        }
        if (!dataList && relUpgrade) {
            /* App 返回 upgrade-required 且网页回退也失败：只提示现状（可先登录网页账号重试），不自动重试、不改请求。 */
            $relatedContainer.append('\n                <div id="relatedUpgradeNotice" style="margin-top:15px;background-color:#fff8e6;border:1px solid #f0d58c;padding:10px;margin-left: -10px;color:#7a5a00;line-height:1.7;">\n                    <div style="font-weight:bold;">相关清单暂不可用</div>\n                    <div>' + relFailReason + '</div>\n                </div>\n            ');
            return;
        }
        if (dataList) if (0 !== dataList.length) {
            this.displayRelateds(dataList, $relatedContainer);
            if (20 === dataList.length || dataList.hasNext === true) {
                $relatedFooter.html('\n                <button id="loadMoreRelateds" style="width:100%; background-color: #e1f5fe; border:none; padding:10px; margin-top:10px; cursor:pointer; color:#0277bd; font-weight:bold; border-radius:4px;">\n                    加载更多清单\n                </button>\n                <div id="relatedEnd" style="display:none; text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部清单</div>\n            ');
                let currentPage = 1, $loadMoreRelateds = $("#loadMoreRelateds");
                $loadMoreRelateds.on("click", (async () => {
                    $loadMoreRelateds.text("加载中...").prop("disabled", !0);
                    currentPage++;
                    let moreData, relMoreErr = "", relMoreUpgrade = false;
                    try {
                        moreData = await javDbApi.related(movieId, currentPage, 20);
                    } catch (e) {
                        const finfo = jvJdFailInfo(e);
                        relMoreErr = finfo.html;
                        relMoreUpgrade = finfo.upgrade;
                        jvWarn("[相关清单加载更多] 获取清单失败：" + ((e && e.message) ? e.message : String(e)));
                        console.error(relMoreUpgrade ? "加载更多清单失败（App 升级要求且网页回退失败）:" : "加载更多清单失败:", e);
                    } finally {
                        $("#relatedMoreFailReason").remove();
                        if (relMoreUpgrade) {
                            /* 停手提示原因，不保留可重试按钮、不自动重试。 */
                            $loadMoreRelateds.remove();
                            $relatedFooter.append('<div id="relatedMoreFailReason" style="margin-top:6px;color:#7a5a00;font-size:12px;word-break:break-all;">' + relMoreErr + '</div>');
                        } else {
                            $loadMoreRelateds.text("加载失败, 请点击重试").prop("disabled", !1);
                            relMoreErr && $loadMoreRelateds.after('<div id="relatedMoreFailReason" style="margin-top:6px;color:#c0392b;font-size:12px;word-break:break-all;">原因：' + relMoreErr + '</div>');
                        }
                    }
                    if (relMoreUpgrade) return;
                    if (moreData) {
                        this.displayRelateds(moreData, $relatedContainer);
                        if (moreData.length < 20 && moreData.hasNext !== true) {
                            $loadMoreRelateds.remove();
                            $("#relatedEnd").show();
                        } else $loadMoreRelateds.text("加载更多清单").prop("disabled", !1);
                    }
                }));
            } else $relatedFooter.html('<div style="text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部清单</div>');
        } else $relatedContainer.append('<div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">无清单</div>'); else {
            $relatedContainer.append('\n                <div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">\n                    获取清单失败\n                    <a id="retryFetchRelateds" href="javascript:;" style="margin-left: 10px; color: #1890ff; text-decoration: none;">重试</a>' + (relFailReason ? '\n                    <div id="relatedFailReason" style="margin-top:6px;color:#c0392b;font-size:12px;word-break:break-all;">原因：' + relFailReason + '</div>' : '') + '\n                </div>\n            ');
            $("#retryFetchRelateds").on("click", (async () => {
                $("#retryFetchRelateds").parent().remove();
                await this.fetchAndDisplayRelateds(movieId);
            }));
        }
    }
    displayRelateds(dataList, $container) {
        dataList.length && dataList.forEach((item => {
            /* 354 §9：网页回退无计数/时间字段 → 缺字段不渲染该行，不出现 undefined/null。 */
            const hasTime = !!(item && item.createTime !== undefined && item.createTime !== null && String(item.createTime).trim() !== "");
            const hasMovieCount = !!(item && item.movieCount !== undefined && item.movieCount !== null && String(item.movieCount).trim() !== "");
            const hasCollection = !!(item && item.collectionCount !== undefined && item.collectionCount !== null && String(item.collectionCount).trim() !== "");
            const hasView = !!(item && item.viewCount !== undefined && item.viewCount !== null && String(item.viewCount).trim() !== "");
            const nameText = jvApiErrHtml(item && item.name != null ? String(item.name) : "", 200);
            const href = "/lists/" + encodeURIComponent(item && item.relatedId != null ? String(item.relatedId) : "");
            let commentHtml = `
                <div class="item columns is-desktop" style="display:block;margin-top:6px;background-color:#ffffff;padding:10px;margin-left: -10px;word-break: break-word;position:relative;">
                   <span style="position:absolute;top:5px;right:10px;color:#999;font-size:12px;">#${this.floorIndex++}</span>
                   ${hasTime ? `<span style="position:absolute;bottom:5px;right:10px;color:#999;font-size:12px;">创建时间: ${jvApiErrHtml(String(item.createTime), 80)}</span>` : ""}
                   <p><a href="${href}" target="_blank" style="color:#2e8abb">${nameText}</a></p>
                   ${hasMovieCount ? `<p style="margin-top: 5px;">视频个数: ${jvApiErrHtml(String(item.movieCount), 40)}</p>` : ""}
                   ${(hasCollection || hasView) ? `<p style="margin-top: 5px;">${hasCollection ? "收藏次数: " + jvApiErrHtml(String(item.collectionCount), 40) : ""}${hasCollection && hasView ? " " : ""}${hasView ? "被查看次数: " + jvApiErrHtml(String(item.viewCount), 40) : ""}</p>` : ""}
                </div>
            `;
            $container.append(commentHtml);
        }));
    }
}