/*__MODULE:ui/styles/jv-history-style.js__*/
class HistoryPlugin extends BasePlugin {

    constructor() {
        super(...arguments);
        __publicField(this, "tableObj", null);
        /* V3.7.0-test.5 批3（A-06 跨页多选）：本弹窗会话内的已选记录（key=小写番号，value=行数据快照）。 */
        __publicField(this, "selectedCars", new Map());
    }
    getName() {
        return "HistoryPlugin";
    }
    async initCss() {
        return "\n            " + jvHistoryStyle + "\n        ";
    }
    handleResize() {
        if ($(".navbar-search").is(":hidden")) {
            $(".historyBtnBox").show();
            $(".miniHistoryBtnBox").hide();
        } else {
            $(".historyBtnBox").hide();
            $(".miniHistoryBtnBox").show();
        }
    }
    handle() {
        if (isJavDb) {
            $(".navbar-end").prepend('<div class="navbar-item has-sub-btns is-hoverable historyBtnBox">\n                    <a id="historyBtn" class="navbar-link nav-btn" style="color: #aade66 !important;padding-right:15px !important;font-weight:600;transition:all 0.2s ease;border-radius:17px;padding:4px 14px !important;">\n                        鉴定记录\n                    </a>\n                </div>');
            $(".navbar-search").css("margin-left", "0").before('\n                <div class="navbar-item miniHistoryBtnBox">\n                    <a id="miniHistoryBtn" class="navbar-link nav-btn" style="color: #aade66 !important;padding-left:0 !important;padding-right:0 !important;font-weight:600;transition:all 0.2s ease;border-radius:17px;padding:4px 10px !important;">\n                        鉴定记录\n                    </a>\n                </div>\n            ');
            this.handleResize();
            $(window).resize((() => {
                this.handleResize();
            }));
            $("#historyBtn,#miniHistoryBtn").on("click", (event => this.openHistory()));
        }
        isJavBus && utils.loopDetector((() => $("#setting-btn").length), (() => {
            $("#top-right-box").append('\n                    <a id="historyBtn" class="menu-btn main-tab-btn" style="background-color:#b68625 !important;">\n                        鉴定记录\n                    </a>\n               ');
            $("#historyBtn,#miniHistoryBtn").on("click", (event => this.openHistory()));
        }), 1, 1e4, !1);
        /* V2.7.0 底线：轻量站也要有「鉴定记录」入口（用户 m00749 要求全站可见）。 */
        if (isNewSite || isLightSite) {
            jvEnsureNewSiteEntries();
            $(document).on("click", "#jv-newsite-history-btn", (event => {
                event.preventDefault();
                this.openHistory();
            }));
        }
        this.bindClick();
    }
    openHistory() {
        layer.open({
            type: 1,
            title: "鉴定记录",
            content: '\n            <div style="padding: 10px 20px; height: 100%;overflow:hidden;"> \n                 <div id="filterBox" style="display: flex;gap: 5px;">\n                    <select id="dataType" style="text-align: center;min-width: 150px;">\n                        <option value="all" selected>所有</option>\n                        <option value="filter">🚫 已屏蔽</option>\n                        <option value="favorite">⭐ 已收藏</option>\n                        <option value="hasDown">📥️ 已下载</option>\n                        <option value="hasWatch">🎬 已观看</option>\n                        <option value="noRes">🔎 暂无资源</option>\n                        <option value="waitDown">⏳ 待下载</option>\n                    </select>\n                    <input id="searchCarNum" type="text" placeholder="搜索番号|演员" style="padding: 4px 5px;">\n                    <a id="clearSearchbtn" class="a-info" style="margin-left: 0">重置</a>\n                </div>\n                <div id="allSelectBox" style="margin-top: 8px;display: none">\n                    <span id="historySelCount" style="display:inline-block;margin:0 8px 5px 0;font-weight:600;"></span>\n                    <a class="menu-btn multiple-history-clearSelBtn" style="background-color:#607d8b; color:#fff; margin-bottom: 5px;">清空选择</a>\n                    <select id="batchRating" style="text-align:center;min-width:110px;">\n                        <option value="">清空评分</option>\n                        <option value="1">★ 1 星</option>\n                        <option value="2">★ 2 星</option>\n                        <option value="3">★ 3 星</option>\n                        <option value="4">★ 4 星</option>\n                        <option value="5">★ 5 星</option>\n                    </select>\n                    <a class="menu-btn multiple-history-ratingBtn" style="background-color:#c59d36; color:#fff; margin-bottom: 5px;">⭐ 批量评分</a>\n                    <a class="menu-btn multiple-history-deleteBtn" style="background-color:#8c8080; color:white; margin-bottom: 5px;"> <span>✂️ 移除</span> </a>\n                    <a class="menu-btn multiple-history-hasWatchBtn" style="background-color:#d7a80c;margin-bottom: 5px">🎬 已观看</a>\n                    <a class="menu-btn multiple-history-waitDownBtn2" style="background-color:#e8ab39;margin-bottom: 5px">⏳ 待下载</a>\n                    <a class="menu-btn multiple-history-noResBtn" style="background-color:#7f7f7f;margin-bottom: 5px">🔎 暂无资源</a>\n                    <a class="menu-btn multiple-history-hasDownBtn" style="background-color:#7bc73b;margin-bottom: 5px">📥️ 已下载</a>\n                    <a class="menu-btn multiple-history-favoriteBtn" style="background-color:#25b1dc;margin-bottom: 5px">⭐ 收藏</a>\n                    <a class="menu-btn multiple-history-filterBtn" style="background-color:#de3333;margin-bottom: 5px">🚫 屏蔽</a>\n                </div>\n                <div id="table-container" style="margin-top:20px !important; height: calc(100% - 50px); overflow-x:hidden;"></div>\n            </div>\n        ',
            scrollbar: !1,
            shadeClose: !0,
            area: utils.getResponsiveArea([ "70%", "90%" ]),
            anim: -1,
            success: async layero => {
                await this.loadTableData();
                $(".layui-layer-content").on("click", "#clearSearchbtn", (async event => {
                    $("#searchCarNum").val("");
                    $("#dataType").val("all");
                    await this.reloadTable(true);
                    $("#allSelectBox").hide();
                })).on("focusout keydown", "#searchCarNum", (async event => {
                    if ("focusout" === event.type || "Enter" === event.key) {
                        "Enter" === event.key && event.preventDefault();
                        if ("keydown" === event.type && "Enter" !== event.key) return;
                        await this.reloadTable(true);
                    }
                })).on("click", ".table-link-param", (async event => {
                    let $targetEl = $(event.currentTarget);
                    $("#searchCarNum").val($targetEl.text());
                    await this.reloadTable(true);
                })).on("change", "#dataType", (async () => {
                    await this.reloadTable(true);
                }));
            },
            end: () => {
                if (this.tableObj) {
                    this.tableObj.destroy();
                    this.tableObj = null;
                }
                window.refresh();
            }
        });
    }
    async reloadTable(clearSelection = !1) {
        /* A-06：筛选/搜索重置（clearSelection=true）才清空「已选番号」；数据刷新本身保留跨页选择。 */
        clearSelection && this.clearHistorySelection();
        this.tableObj.setPage(1);
    }
    /* A-06 跨页多选：selectedCars = Map<番号小写 key, 行快照>；Tabulator 的勾选状态显示当前页，
       真值源是 selectedCars。点表头全选/行勾选 → rowSelectionChanged 里同步增删；翻页/筛选后
       pageLoaded 里按 selectedCars 回填当前页勾选（__restoring 期间不回写，避免抖动）。 */
    clearHistorySelection() {
        this.selectedCars.clear();
        this.__restoring = !0;
        try { this.tableObj && this.tableObj.deselectRow(); } finally { this.__restoring = !1; }
        this.updateHistorySelUi();
    }
    updateHistorySelUi() {
        const $allSelectBox = $("#allSelectBox"), $filterBox = $("#filterBox"), $n = $("#historySelCount");
        $n && $n.length > 0 && $n.text(this.selectedCars.size > 0 ? "已选 " + this.selectedCars.size + " 条" : "");
        if (this.selectedCars.size > 0) {
            $filterBox.hide();
            $allSelectBox.show();
        } else {
            $filterBox.show();
            $allSelectBox.hide();
        }
    }
    restoreHistorySelection() {
        if (!this.tableObj) return;
        this.__restoring = !0;
        try {
            this.tableObj.getRows().forEach((row => {
                const key = String(row.getData().carNum || "").toLowerCase(), want = this.selectedCars.has(key), on = row.isSelected();
                if (want && !on) row.select(); else if (!want && on) row.deselect();
            }));
        } finally { this.__restoring = !1; }
        this.updateHistorySelUi();
    }
    bindClick() {
        document.addEventListener("click", (function(e) {
            if (e.target.closest(".sub-btns-toggle")) {
                const menu = e.target.closest(".sub-btns").querySelector(".sub-btns-menu");
                document.querySelectorAll(".sub-btns-menu.show").forEach((openMenu => {
                    openMenu !== menu && openMenu.classList.remove("show");
                }));
                menu.classList.toggle("show");
            } else document.querySelectorAll(".sub-btns-menu.show").forEach((menu => {
                menu.classList.remove("show");
            }));
        }));
        $(document).on("click", ".history-deleteBtn, .history-filterBtn, .history-favoriteBtn, .history-hasDownBtn, .history-hasWatchBtn, .history-waitDownBtn2, .history-noResBtn, .history-detailBtn", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $btn = $(event.currentTarget), $menuBox = $btn.closest(".action-btns"), carNum2 = $menuBox.attr("data-car-num"), aHref = $menuBox.attr("data-href"), handleAction = async status => {
                await storageManager.saveCar({
                    carNum: carNum2,
                    url: aHref,
                    names: null,
                    actionType: status
                });
                window.refresh();
                await this.reloadTable();
            };
            $btn.hasClass("history-filterBtn") ? utils.q(event, `是否屏蔽${carNum2}?`, (() => handleAction(Status_FILTER))) : $btn.hasClass("history-favoriteBtn") ? handleAction(Status_FAVORITE).then() : $btn.hasClass("history-hasDownBtn") ? handleAction(Status_HAS_DOWN).then() : $btn.hasClass("history-hasWatchBtn") ? handleAction(Status_HAS_WATCH).then() : $btn.hasClass("history-waitDownBtn2") ? handleAction(Status_WAIT_DOWN).then() : $btn.hasClass("history-noResBtn") ? handleAction(Status_NO_RES).then() : $btn.hasClass("history-deleteBtn") ? this.handleDelete(event, carNum2) : $btn.hasClass("history-detailBtn") && this.handleClickDetail(event, {
                carNum: carNum2,
                url: aHref
            }).then();
        }));
        $(document).on("click", ".multiple-history-deleteBtn, .multiple-history-filterBtn, .multiple-history-favoriteBtn, .multiple-history-hasDownBtn, .multiple-history-hasWatchBtn, .multiple-history-waitDownBtn2, .multiple-history-noResBtn", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $btn = $(event.currentTarget);
            let selectedRows = Array.from(this.selectedCars.values()), handleText = "", handleStatus = "";
            if ($btn.hasClass("multiple-history-filterBtn")) {
                handleText = "屏蔽";
                handleStatus = Status_FILTER;
            } else if ($btn.hasClass("multiple-history-favoriteBtn")) {
                handleText = "收藏";
                handleStatus = Status_FAVORITE;
            } else if ($btn.hasClass("multiple-history-hasDownBtn")) {
                handleText = "已下载";
                handleStatus = Status_HAS_DOWN;
            } else if ($btn.hasClass("multiple-history-hasWatchBtn")) {
                handleText = "已观看";
                handleStatus = Status_HAS_WATCH;
            } else if ($btn.hasClass("multiple-history-waitDownBtn2")) {
                handleText = "待下载";
                handleStatus = Status_WAIT_DOWN;
            } else if ($btn.hasClass("multiple-history-noResBtn")) {
                handleText = "暂无资源";
                handleStatus = Status_NO_RES;
            } else if ($btn.hasClass("multiple-history-deleteBtn")) {
                handleText = "移除";
                handleStatus = "delete";
            }
            utils.q(event, `当前已勾选${selectedRows.length}条数据, 是否全标记为 ${handleText}?`, (async () => {
                let loadObj = loading();
                try {
                    if ("delete" === handleStatus) {
                        const deleteCarNumList = selectedRows.map((row => row.carNum)), removedCount = await storageManager.batchRemoveCars(deleteCarNumList);
                        removedCount > 0 ? show.ok(`已成功删除 ${removedCount} 个番号`) : !1 === removedCount && show.error("提供的番号中没有一个存在于列表中。");
                    } else {
                        /* A-06 跨页多选：快照可能落后（别处改过评分/备注），批量前按番号取最新记录再写。 */
                        const carRecords = [];
                        for (const _sr of selectedRows) {
                            const _fresh = await storageManager.getCarFast(_sr.carNum);
                            if (_fresh) {
                                _fresh.actionType = handleStatus;
                                carRecords.push(_fresh);
                            }
                        }
                        await storageManager.saveCarList(carRecords);
                        show.ok("操作成功");
                    }
                    this.clearHistorySelection();
                    this.reloadTable().then();
                } catch (e) {
                    console.error(e);
                } finally {
                    loadObj.close();
                }
            }));
        }));
        /* A-05 批量评分 / A-06 清空选择（跨页选择面板上的按钮）。 */
        $(document).on("click", ".multiple-history-clearSelBtn", (event => {
            event.preventDefault();
            this.clearHistorySelection();
        }));
        $(document).on("click", ".multiple-history-ratingBtn", (event => {
            event.preventDefault();
            event.stopPropagation();
            const selectedRows = Array.from(this.selectedCars.values());
            if (0 === selectedRows.length) {
                show.error("请先勾选记录");
                return;
            }
            const ratingRaw = String($("#batchRating").val() == null ? "" : $("#batchRating").val());
            const ratingVal = "" === ratingRaw ? "" : Number(ratingRaw);
            if ("" !== ratingVal && (!Number.isInteger(ratingVal) || ratingVal < 1 || ratingVal > 5)) {
                show.error("评分只能是 1~5 的整数");
                return;
            }
            const tip = "" === ratingVal ? `将已选的 ${selectedRows.length} 条记录清空评分?` : `将已选的 ${selectedRows.length} 条记录评分设为 ${ratingVal} 星?`;
            utils.q(event, tip, (async () => {
                let loadObj = loading();
                try {
                    const changedCount = await storageManager.batchSetRating(selectedRows.map((row => row.carNum)), ratingVal);
                    show.ok("" === ratingVal ? `已清空 ${changedCount} 条评分` : `已将 ${changedCount} 条评分设为 ${ratingVal} 星`);
                    this.clearHistorySelection();
                    await this.reloadTable();
                } catch (e) {
                    console.error(e);
                    show.error("批量评分失败: " + (e instanceof Error ? e.message : String(e)));
                } finally {
                    loadObj.close();
                }
            }));
        }));
    }
    async getDataList(page, size, sort) {
        let dataList = await storageManager.getCarList();
        this.allCount = dataList.length;
        this.filterCount = 0;
        this.noResourceCount = 0;
        this.favoriteCount = 0;
        this.hasDownCount = 0;
        this.hasWatchCount = 0;
        this.waitDownCount = 0;
        dataList.forEach((item => {
            switch (item.status) {
              case Status_FILTER:
                this.filterCount++;
                break;

              case Status_FAVORITE:
                this.favoriteCount++;
                break;

              case Status_HAS_DOWN:
                this.hasDownCount++;
                break;

              case Status_HAS_WATCH:
                this.hasWatchCount++;
                break;

              case Status_NO_RES:
                this.noResourceCount++;
                break;

              case Status_WAIT_DOWN:
                this.waitDownCount++;
            }
        }));
        $('#dataType option[value="all"]').text(`所有 (${this.allCount})`);
        $('#dataType option[value="filter"]').text(`🚫 已屏蔽 (${this.filterCount})`);
        $('#dataType option[value="favorite"]').text(`⭐ 已收藏 (${this.favoriteCount})`);
        $('#dataType option[value="hasDown"]').text(`📥️ 已下载 (${this.hasDownCount})`);
        $('#dataType option[value="hasWatch"]').text(`🎬 已观看 (${this.hasWatchCount})`);
        $('#dataType option[value="noRes"]').text(`🔎 暂无资源 (${this.noResourceCount})`);
        $('#dataType option[value="waitDown"]').text(`⏳ 待下载 (${this.waitDownCount})`);
        const dataType = $("#dataType").val();
        let filterDataList = "all" === dataType ? dataList : dataList.filter((item => item.status === dataType));
        const searchCarNum = $("#searchCarNum").val().trim();
        if (searchCarNum) {
            let tempCarNum = searchCarNum.toLowerCase().replace("-c", "").replace("-uc", "").replace("-4k", "");
            filterDataList = filterDataList.filter((item => {
                const result1 = item.carNum.toLowerCase().includes(tempCarNum);
                const result2 = (item.names ? item.names : "").toLowerCase().includes(tempCarNum);
                const result3 = (item.remark ? String(item.remark) : "").toLowerCase().includes(tempCarNum);
                const result4 = "" !== tempCarNum && String(item.rating == null ? "" : item.rating) === tempCarNum;
                return result1 || result2 || result3 || result4;
            }));
        }
        if (sort && sort.length > 0) {
            const sorter = sort[0], field = sorter.field, dir = sorter.dir;
            filterDataList.sort(((a, b) => {
                const valA = a[field], valB = b[field], isValANullish = null == valA || "" === valA, isValBNullish = null == valB || "" === valB;
                return isValANullish && !isValBNullish ? 1 : !isValANullish && isValBNullish ? -1 : isValANullish && isValBNullish ? 0 : valA < valB ? "asc" === dir ? -1 : 1 : valA > valB ? "asc" === dir ? 1 : -1 : 0;
            }));
        }
        const totalCount = filterDataList.length, maxPage = Math.ceil(totalCount / size), startIndex = (page - 1) * size, endIndex = startIndex + size;
        filterDataList = filterDataList.slice(startIndex, endIndex);
        return {
            maxPage: maxPage,
            dataList: filterDataList,
            totalCount: totalCount
        };
    }
/*__MODULE:features/detail/HistoryPlugin.loadTableData.js__*/
    handleDelete(event, carNum2) {
        utils.q(event, `是否移除${carNum2}?`, (async () => {
            await storageManager.removeCar(carNum2);
            this.selectedCars.delete(String(carNum2 || "").toLowerCase());
            this.reloadTable().then();
        }));
    }
    async handleClickDetail(event, data) {
        if (isJavDb) {
            if (!data.url) {
                window.open("/search?q=" + data.carNum, "_blank");
                return;
            }
            utils.openPage(data.url, data.carNum, !1, event);
        }
        if (isJavBus) {
            let url = data.url;
            if (url.includes("javdb")) if (data.carNum.includes("FC2-")) {
                const movieId = this.parseMovieId(url);
                /* V2.7.3：javbus 分支同样没注册 Fc2Plugin（只有 isJavDb 块注册），
                   历史数据里出现 FC2 番号时裸调会 TypeError，故与 openWaitCheck 一样先取再判空。 */
                const _fc2 = jvPorts.pluginManager().getBean("Fc2Plugin");
                if (_fc2) await _fc2.openFc2Page(movieId, data.carNum, url);
                else window.open(url, "_blank");
            } else window.open(url, "_blank"); else utils.openPage(data.url, data.carNum, !1, event);
        }
    }
    async editRecord(item) {
        const initialCarNum = item.carNum, initialNames = item.names || "", initialUrl = item.url || "", initialStatus = item.status, initialRemark = item.remark || "", initialRating = item.rating == null ? "" : String(item.rating), textareaStyle = "width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; min-height: 60px; overflow-y: hidden;", inputStyle = "width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;", editFormHtml = `
            <div style="padding: 20px;">
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">番号:</label>
                    <input type="text" id="edit-carNum" value="${initialCarNum}" style="${inputStyle} background-color: #f0f0f0;" readonly>
                </div>
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">演员 (用空格隔开):</label>
                    <textarea id="edit-names" style="${textareaStyle}">${initialNames}</textarea>
                </div>
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">状态:</label>
                    <select id="edit-status" style="width: 100%; padding: 10px; border: 1px solid #ddd;">
                        <option value="" ${"" === initialStatus ? "selected" : ""}>-- 请选择 --</option>
                        ${[ {
            value: Status_FILTER,
            text: "🚫 屏蔽"
        }, {
            value: Status_FAVORITE,
            text: "⭐ 收藏"
        }, {
            value: Status_HAS_DOWN,
            text: "📥️ 已下载"
        }, {
            value: Status_HAS_WATCH,
            text: "🎬 已观看"
        }, {
            value: Status_WAIT_DOWN,
            text: "⏳ 待下载"
        }, {
            value: Status_NO_RES,
            text: "🔎 暂无资源"
        } ].map((option => `
                            <option value="${option.value}" ${initialStatus === option.value ? "selected" : ""}>${option.text}</option>
                        `)).join("")}
                    </select>
                </div>
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">链接:</label>
                    <input type="text" id="edit-url" value="${initialUrl}" style="${inputStyle}">
                </div>
                
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">评分 (1~5 星, 留空为未评分):</label>
                    <input type="number" id="edit-rating" min="1" max="5" step="1" value="${initialRating}" style="${inputStyle}">
                </div>
                <div style="margin-bottom: 15px;">
                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">备注:</label>
                    <textarea id="edit-remark" style="${textareaStyle}">${initialRemark}</textarea>
                </div>
            </div>
        `;
        layer.open({
            type: 1,
            title: `编辑记录: ${initialCarNum}`,
            area: [ "500px", "720px" ],
            content: editFormHtml,
            btn: [ "保存", "取消" ],
            success: (layero, index) => {
                /* U-7 #10：自适应高度迁入 entry.js 公共层 jvAutoResizeTextarea（与 NewVideoPlugin 同一份）。 */
                const autoResizeTextarea = jvAutoResizeTextarea, $namesTextarea = $("#edit-names");
                $namesTextarea.on("input", (function() {
                    autoResizeTextarea($(this));
                }));
                autoResizeTextarea($namesTextarea);
                const $remarkTextarea = $("#edit-remark");
                $remarkTextarea.on("input", (function() {
                    autoResizeTextarea($(this));
                }));
                autoResizeTextarea($remarkTextarea);
            },
            yes: async index => {
                const newNames = $("#edit-names").val().trim(), newStatus = $("#edit-status").val(), newUrl = $("#edit-url").val().trim(), newRemark = $("#edit-remark").val().trim(), newRatingRaw = String($("#edit-rating").val() == null ? "" : $("#edit-rating").val()).trim();
                let newRating = "";
                if ("" !== newRatingRaw) {
                    const ratingNum = Number(newRatingRaw);
                    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
                        show.error("评分请填写 1~5 的整数，或留空表示未评分");
                        return;
                    }
                    newRating = ratingNum;
                }
                const updatedRecord = {
                    ...item,
                    names: newNames,
                    actionType: newStatus,
                    url: newUrl,
                    remark: newRemark,
                    rating: newRating
                };
                await storageManager.updateCarInfo(updatedRecord);
                this.tableObj.setData();
                layer.close(index);
            }
        });
    }
}
