    async loadTableData() {
        this.checkBlacklist_ruleTime = await storageManager.getSetting("checkBlacklist_ruleTime") || 8760;
        const tableData = await this.getTableData();
        if (!(await jvLazyLib("tabulator")) || "undefined" == typeof Tabulator) { try { $("#table-container").html('<div style="padding:20px;color:#c00">表格组件未就绪（@require 未成功加载，可在 Tampermonkey 中重新安装本脚本）</div>'); } catch (e) { jvWarn("S5 catch@for:L233", e); } return; }
        this.tableObj = new Tabulator("#table-container", {
            layout: "fitColumns",
            placeholder: "暂无数据",
            virtualDom: !0,
            data: tableData,
            pagination: !0,
            paginationMode: "local",
            paginationSize: 20,
            paginationSizeSelector: [ 20, 50, 100, 1e3, 99999 ],
            paginationCounter: (pageSize, currentRow, currentPage, totalRows, totalPages) => `演员: ${totalRows} &nbsp;&nbsp;&nbsp;番号总数: ${this.currentCarCount}  <span id="checkBlacklistMsg" style="margin-left: 10px"></span>`,
            responsiveLayout: "collapse",
            responsiveLayoutCollapse: !0,
            columnDefaults: {
                headerHozAlign: "center",
                hozAlign: "center"
            },
            index: "starId",
            columns: [ {
                title: "演员",
                field: "name",
                sorter: "string",
                minWidth: 100,
                responsive: 0,
                headerSort: !1,
                formatter: (cell, formatterParams, onRendered) => {
                    const item = cell.getData();
                    return `<a class="open-url" data-url="${item.url}" href="${item.url}" data-name="${item.name}" target="_blank">${item.name}</a>`;
                }
            }, {
                title: "性别角色",
                field: "role",
                sorter: "string",
                width: 120,
                responsive: 5,
                formatter: (cell, formatterParams, onRendered) => {
                    const role = cell.getData().role;
                    let content = role;
                    "actor" === role ? content = "男演员" : "actress" === role && (content = "女演员");
                    return content;
                }
            }, {
                title: "影视类别",
                field: "movieType",
                sorter: "string",
                width: 120,
                responsive: 5,
                formatter: (cell, formatterParams, onRendered) => {
                    const movieType = cell.getData().movieType;
                    let content = movieType;
                    "censored" === movieType ? content = "有码" : "uncensored" === movieType && (content = "无码");
                    return content;
                }
            }, {
                title: "屏蔽类型",
                field: "url",
                sorter: "string",
                minWidth: 120,
                responsive: 4,
                visible: isJavDb,
                formatter: (cell, formatterParams, onRendered) => {
                    const item = cell.getData();
                    if ("虚拟演员" === item.role) {
                        const nameSplitList = item.name.split("-");
                        return `<span style="color:#cc4444">${nameSplitList.length > 0 ? nameSplitList[1] : item.name}</span>`;
                    }
                    const tParam = utils.getUrlParam(item.url, "t");
                    if (!tParam) return "<span>所有分类</span>";
                    {
                        const tParamList = tParam.toString().split(",");
                        let selectTypeStr = "";
                        tParamList.forEach((i => {
                            let value = categoryMap[i];
                            selectTypeStr += value ? value + " " : "未知类别:" + i + " ";
                        }));
                        selectTypeStr = selectTypeStr.trim();
                        if (selectTypeStr) return `<span style="color:#cc4444">${selectTypeStr}</span>`;
                    }
                }
            }, {
                title: "番号数量",
                field: "count",
                sorter: "number",
                width: 170,
                responsive: 1
            }, {
                title: "创建时间",
                field: "createTime",
                sorter: "string",
                width: 170,
                responsive: 5
            }, {
                title: "最后发行时间",
                field: "lastPublishTime",
                sorter: "string",
                width: 170,
                responsive: 1
            }, {
                title: "状态",
                field: "isUnCheck",
                sorter: "string",
                width: 120,
                responsive: 1,
                formatter: (cell, formatterParams, onRendered) => {
                    let dataTip = "", content = "正常检测";
                    if (cell.getData().isUnCheck) {
                        dataTip = `停更${this.checkBlacklist_ruleTime / 24 / 365}年以上, 下轮任务不再进行检测`;
                        content = "停止检测";
                    }
                    return `<span data-tip="${dataTip}" style="${dataTip ? "color: #cc4444;" : ""}">${content}</span>`;
                }
            }, {
                title: "操作",
                sorter: "string",
                cssClass: "action-cell-dropdown",
                minWidth: 150,
                responsive: 0,
                headerSort: !1,
                formatter: (cell, formatterParams, onRendered) => {
                    const item = cell.getData();
                    onRendered((() => {
                        var _a2, _b;
                        null == (_a2 = cell.getElement().querySelector(".delete-btn")) || _a2.addEventListener("click", (e => {
                            const name2 = item.name, starId = item.starId;
                            name2 ? starId ? utils.q(e, `是否移除对 ${name2} 的屏蔽?`, (async () => {
                                await storageManager.removeBlacklistCarList(starId);
                                await storageManager.deleteBlacklistItem(starId);
                                show.info("操作成功");
                                this.reloadTable().then();
                            })) : show.error("获取starId失败") : show.error("获取名称失败");
                        }));
                        null == (_b = cell.getElement().querySelector(".keyword-btn")) || _b.addEventListener("click", (e => {
                            const prefixMap = item.carList.reduce(((dataMap, carItem) => {
                                const prefix = carItem.carNum.split("-")[0] + "-";
                                dataMap[prefix] = (dataMap[prefix] || 0) + 1;
                                return dataMap;
                            }), {}), sortedPrefixList = Object.entries(prefixMap).map((([prefix, count]) => ({
                                prefix: prefix,
                                count: count
                            }))).sort(((a, b) => b.count - a.count));
                        }));
                    }));
                    return '\n                           \x3c!-- <a class="a-normal keyword-btn"> <span>提取屏蔽词</span> </a>--\x3e\n                            <a class="a-danger delete-btn"> <span>✂️ 删除</span> </a>\n                        ';
                }
            } ],
            initialSort: [ {
                column: "createTime",
                dir: "desc"
            } ],
            locale: "zh-cn",
            langs: JV_TABULATOR_LANGS
        });
    }
