    async loadTableData() {
        if (!(await jvLazyLib("tabulator")) || "undefined" == typeof Tabulator) { try { $("#table-container").html('<div style="padding:20px;color:#c00">表格组件未就绪（@require 未成功加载，可在 Tampermonkey 中重新安装本脚本）</div>'); } catch (e) { jvWarn("S5 catch@if:L314", e); } return; }
        this.tableObj = new Tabulator("#table-container", {
            layout: "fitColumns",
            placeholder: "暂无数据",
            virtualDom: !0,
            pagination: !0,
            paginationMode: "remote",
            sortMode: "remote",
            ajaxURL: "queryRealm",
            dataLoader: !1,
            ajaxRequestFunc: async (url, ajaxConfig, params) => {
                const page = params.page, size = params.size, sort = params.sort;
                return await this.getDataList(page, size, sort);
            },
            dataReceiveParams: {
                last_page: "maxPage",
                last_row: "totalCount",
                data: "dataList"
            },
            paginationSize: 50,
            paginationSizeSelector: [ 50, 100, 1e3, 99999 ],
            paginationCounter: (pageSize, currentRow, currentPage, totalRows, totalPages) => `共 ${totalRows} 条记录`,
            responsiveLayout: "collapse",
            responsiveLayoutCollapse: !0,
            columnDefaults: {
                headerHozAlign: "center",
                hozAlign: "center"
            },
            selectableRowsPersistence: !1,
            index: "carNum",
            /* A-06：关掉 Tabulator 自带的翻页清选，跨页真值源是 this.selectedCars（Map 保存行快照）。 */
            selectableRowsPersistence: !0,
            columns: [ {
                formatter: "rowSelection",
                titleFormatter: "rowSelection",
                hozAlign: "center",
                headerSort: !1,
                responsive: 0,
                width: 40,
                titleFormatterParams: {
                    rowRange: "active"
                },
                cellClick: (e, cell) => {
                    cell.getRow().toggleSelect();
                }
            }, {
                title: "番号",
                field: "carNum",
                width: 120,
                sorter: "string",
                responsive: 0,
                formatter: (cell, formatterParams, onRendered) => {
                    const carNumString = cell.getData().carNum, hyphenIndex = carNumString.indexOf("-");
                    if (-1 === hyphenIndex) return carNumString;
                    return `<a class="table-link-param">${carNumString.substring(0, hyphenIndex + 1)}</a>${carNumString.substring(hyphenIndex + 1)}`;
                }
            }, {
                title: "演员",
                field: "names",
                minWidth: 200,
                sorter: "string",
                responsive: 5,
                headerSort: !0,
                formatter: (cell, formatterParams, onRendered) => (cell.getData().names || "").split(" ").filter((name2 => "" !== name2.trim())).map((name2 => `<a class="table-link-param">${name2}</a>`)).join(" ")
            }, {
                title: "创建时间",
                field: "createDate",
                width: 170,
                sorter: "string",
                responsive: 4
            }, {
                title: "修改时间",
                field: "updateDate",
                width: 170,
                sorter: "string",
                responsive: 4
            }, {
                title: "发行时间",
                field: "publishTime",
                width: 170,
                sorter: "string",
                responsive: 4
            }, {
                title: "来源",
                field: "url",
                width: 80,
                sorter: "string",
                responsive: 5,
                hozAlign: "left",
                formatter: (cell, formatterParams, onRendered) => {
                    let url = cell.getData().url;
                    return url ? url.includes("javdb") ? '<span style="color:#d34f9e">Javdb</span>' : url.includes("javbus") ? '<span style="color:#eaa813">JavBus</span>' : url.includes("123av") ? '<span style="color:#eaa813">123Av</span>' : `<span style="color:#050505">${url}</span>` : "";
                }
            }, {
                title: "状态",
                field: "status",
                width: 100,
                sorter: "string",
                responsive: 1,
                headerSort: !1,
                formatter: (cell, formatterParams, onRendered) => {
                    const statusValue = cell.getData().status;
                    let color = "", text = "";
                    switch (statusValue) {
                      case "filter":
                        color = "#de3333";
                        text = "🚫 屏蔽";
                        break;

                      case "favorite":
                        color = "#25b1dc";
                        text = "⭐ 收藏";
                        break;

                      case "hasDown":
                        color = "#7bc73b";
                        text = "📥️ 已下载";
                        break;

                      case "hasWatch":
                        color = "#d7a80c";
                        text = "🎬 已观看";
                        break;

                      case "noRes":
                        color = "#7f7f7f";
                        text = "🔎 暂无资源";
                        break;

                      case "waitDown":
                        color = "#e8ab39";
                        text = "⏳ 待下载";
                        break;

                      default:
                        text = statusValue;
                    }
                    return `<span style="color:${color}">${text}</span>`;
                }
            }, {
                title: "备注",
                field: "remark",
                width: 100,
                sorter: "string",
                responsive: 6
            }, {
                title: "评分",
                field: "rating",
                width: 90,
                sorter: "number",
                responsive: 6,
                formatter: (cell) => {
                    const r = Number(cell.getData().rating) || 0;
                    return r > 0 ? "★".repeat(Math.min(5, Math.floor(r))) + " " + r : "";
                }
            }, {
                title: "操作",
                sorter: "string",
                minWidth: 150,
                cssClass: "action-cell-dropdown",
                responsive: 0,
                headerSort: !1,
                formatter: (cell, formatterParams, onRendered) => {
                    const item = cell.getData();
                    onRendered((() => {
                        var _a2;
                        null == (_a2 = cell.getElement().querySelector(".history-editBtn")) || _a2.addEventListener("click", (e => {
                            this.editRecord(item);
                        }));
                    }));
                    return `
                            <div class="action-btns" style="display: flex; gap: 5px;justify-content:center" data-car-num="${item.carNum}" data-href="${item.url ? item.url : ""}">
                                <div class="sub-btns">
                                    <a class="menu-btn sub-btns-toggle" style="background-color:#c59d36; color:white; margin-bottom: 5px;">
                                        <span>✏️ 变更</span>
                                    </a>
                                    <div class="sub-btns-menu">
                                        <a class="menu-btn history-editBtn" style="background-color:#007bff; color:white; margin-bottom: 5px;"> <span>✏️ 编辑</span> </a>
                                        <a class="menu-btn history-deleteBtn" style="background-color:#8c8080; color:white; margin-bottom: 5px;"> <span>✂️ 移除</span> </a>
                                        <a class="menu-btn history-hasWatchBtn" style="background-color:#d7a80c;margin-bottom: 5px">🎬 已观看</a>
                                        <a class="menu-btn history-waitDownBtn2" style="background-color:#e8ab39;margin-bottom: 5px">⏳ 待下载</a>
                                        <a class="menu-btn history-noResBtn" style="background-color:#7f7f7f;margin-bottom: 5px">🔎 暂无资源</a>
                                        <a class="menu-btn history-hasDownBtn" style="background-color:#7bc73b;margin-bottom: 5px">📥️ 已下载</a>
                                        <a class="menu-btn history-favoriteBtn" style="background-color:#25b1dc;margin-bottom: 5px">⭐ 收藏</a>
                                        <a class="menu-btn history-filterBtn" style="background-color:#de3333;margin-bottom: 5px">🚫 屏蔽</a>
                                    </div>
                                </div>
                                
                                <a class="menu-btn history-detailBtn" style="background-color:#3397de; color:white; margin-bottom: 5px;"> <span>📄 详情页</span> </a>
                                
                            </div>
                        `;
                }
            } ],
            initialSort: [ {
                column: "updateDate",
                dir: "desc"
            } ],
            locale: "zh-cn",
            langs: JV_TABULATOR_LANGS
        });
        this.tableObj.on("rowSelectionChanged", ((data, rows, selected, deselected) => {
            if (!this.__restoring) {
                (selected || []).forEach((row => {
                    const d = row.getData();
                    this.selectedCars.set(String(d.carNum || "").toLowerCase(), JSON.parse(JSON.stringify(d)));
                }));
                (deselected || []).forEach((row => {
                    this.selectedCars.delete(String(row.getData().carNum || "").toLowerCase());
                }));
            }
            this.updateHistorySelUi();
        }));
        /* A-06：每次翻页/筛选/排序数据到达后，把 selectedCars 里属于当前页的勾回。
           pageLoaded 在数据 setData 之前触发，要等 dataProcessed（_setDataActual 里 refreshActiveData
           之后 dispatchExternal）时行才是新一页的行。 */
        this.tableObj.on("dataProcessed", (() => {
            this.restoreHistorySelection();
        }));
        this.tableObj.on("rowDblClick", (function(e, row) {
            row.toggleSelect();
        }));
        this.tableObj.on("tableBuilt", (async () => {}));
    }
