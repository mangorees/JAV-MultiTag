class BlacklistPlugin extends BasePlugin {
    getName() {
        return "BlacklistPlugin";
    }
    async addBlacklist(event) {
        let tempEvent = {
            clientX: event.clientX,
            clientY: event.clientY + 80
        };
        const hasAddBlacklist = $("#addBlacklistBtn span").text().includes("已加入");
        let dataInfo, title;
        if (currentHref.includes("/tags")) {
            const urlObj = new URL(currentHref);
            urlObj.searchParams.delete("page");
            const checkTag = $("#jhs-check-tag").text().trim();
            dataInfo = {
                starId: "no-" + checkTag,
                name: "虚拟演员-" + checkTag,
                allName: [ "虚拟演员" ],
                role: "虚拟演员",
                movieType: "虚拟演员",
                blacklistUrl: urlObj.toString()
            };
            title = `是否将分类 <span style="color: #f40">${checkTag}</span> 加入到黑名单中?`;
            hasAddBlacklist && (title = `分类 <span style="color: #f40">${checkTag}</span> 已在黑名单中, 是否从当前页开始追加屏蔽?`);
        } else {
            dataInfo = this.getActressPageInfo();
            title = `是否将该演员 <span style="color: #f40">${dataInfo.name}</span> 加入到黑名单中?`;
            hasAddBlacklist && (title = `演员 <span style="color: #f40">${dataInfo.name}</span> 已在黑名单中, 是否从当前页开始追加屏蔽?`);
        }
        const {starId: starId, name: name2, allName: allName, role: role, movieType: movieType, blacklistUrl: blacklistUrl} = dataInfo;
        currentHref.includes("page") && !currentHref.includes("page=1") && (title += "<br/> 注意: 当前页面非第一页, 屏蔽数据将从此页面开始");
        if (isJavBus) {
            const afterStarParts = currentHref.split("/star/")[1].split("/");
            if (afterStarParts.length > 1) {
                parseInt(afterStarParts[1]) > 1 && (title += "<br/> 注意: 当前页面非第一页, 屏蔽数据将从此页面开始");
            }
        }
        utils.q(tempEvent, title, (async () => {
            const taskPlugin = jvPorts.pluginManager().getBean("TaskPlugin");
            navigator.locks.request(taskPlugin.singleTaskKey, {
                ifAvailable: !0
            }, (async lock => {
                if (lock) {
                    this.loadObj = loading();
                    try {
                        await storageManager.addBlacklistItem({
                            starId: starId,
                            name: name2,
                            allName: allName,
                            role: role,
                            movieType: movieType,
                            url: blacklistUrl
                        });
                        await this.filterActorVideo(name2, starId);
                        const toast = show.ok(`屏蔽结束,是否跳转到最后一页: ${this.lastPageLink || "无"}`, {
                            duration: -1,
                            close: !0,
                            onClick: () => {
                                toast.closeShow();
                                this.lastPageLink && (window.location.href = this.lastPageLink);
                            }
                        });
                    } catch (e) {
                        clog.error(e);
                        const toast = show.error("发生错误, 是否跳转到解析失败的那一页? (点击并跳转)", {
                            duration: -1,
                            close: !0,
                            onClick: () => {
                                toast.closeShow();
                                window.location.href = this.nextPageLink;
                            }
                        });
                    } finally {
                        this.loadObj.close();
                    }
                } else show.error("当前有定时任务在后台执行中, 无法发起此操作");
            })).catch((error => {
                console.error("锁任务出现错误:", error);
                clog.error("锁任务出现错误:", error);
            }));
        }));
    }
    async resetBtnTip() {
        const taskPlugin = jvPorts.pluginManager().getBean("TaskPlugin"), lastCheckBlacklistTimeStr = localStorage.getItem(taskPlugin.lastCheckBlacklistTimeKey) || "无", checkBlacklist_intervalTime = await storageManager.getSetting("checkBlacklist_intervalTime", 12);
        this.checkBlacklist_ruleTime = await storageManager.getSetting("checkBlacklist_ruleTime", 8760);
        $("#checkBlacklistBtn").attr("data-tip", `上次检测时间: ${lastCheckBlacklistTimeStr}; 检测间隔时间: ${checkBlacklist_intervalTime}小时`);
    }
    async openBlacklistDialog() {
        const taskPlugin = jvPorts.pluginManager().getBean("TaskPlugin"), settingObj = await storageManager.getSetting();
        let html = `
            <div style="padding: 10px 20px; height: 100%;overflow:hidden;"> 
                 <div style="display: flex;justify-content: space-between;">
                    <div style="display: flex; gap:5px">
                        <a id="checkBlacklistBtn" class="a-danger" data-tip="上次检测时间: ${localStorage.getItem(taskPlugin.lastCheckBlacklistTimeKey) || "无"}; 检测间隔时间: ${settingObj.checkBlacklist_intervalTime}小时">${this.blacklistSvg} &nbsp;手动检测黑名单</a>
                        <a class="a-info" id="toSetting">${this.settingSvg} &nbsp;&nbsp; 配置</a>
                    </div>
                    <div style="display: flex; gap:5px">
                        <select id="dataType" style="text-align: center;min-width: 150px;">
                            <option value="" selected>所有</option>
                            <option value="actor">男演员</option>
                            <option value="actress">女演员</option>
                            <option value="虚拟演员">虚拟演员</option>
                        </select>
                        <select id="statusType" style="text-align: center;min-width: 150px;">
                            <option value="" selected>--检测状态--</option>
                            <option value="normal">正常检测</option>
                            <option value="stop">停止检测</option>
                        </select>
                        <select id="urlType" data-tip="在演员页屏蔽时,是否选择了分类" style="text-align: center;min-width: 150px; ${isJavDb ? "" : "display: none;"}">
                            <option value="" selected>--屏蔽类型--</option>
                            <option value="hasT">按所选分类屏蔽</option>
                            <option value="noT">所有分类</option>
                        </select>
                        <input id="searchValue" type="text" placeholder="搜索演员" style="padding: 4px 5px;">
                        <a id="cleanQueryBtn" class="a-info" style="margin-left: 0">重置</a>
                    </div>

                 </div>
                 <div id="table-container" style="margin-top:20px !important; height: calc(100% - 50px);"></div>
            </div>
        `;
        layer.open({
            type: 1,
            title: "演员黑名单",
            content: html,
            scrollbar: !1,
            area: utils.getResponsiveArea([ "80%", "90%" ]),
            anim: -1,
            success: async layero => {
                await this.loadTableData();
                $(".layui-layer-content").on("click", "#cleanQueryBtn", (async event => {
                    $("#searchValue").val("");
                    $("#dataType").val("");
                    $("#statusType").val("");
                    await this.reloadTable();
                })).on("focusout keydown", "#searchValue", (async event => {
                    if ("focusout" === event.type || "Enter" === event.key) {
                        "Enter" === event.key && event.preventDefault();
                        if ("keydown" === event.type && "Enter" !== event.key) return;
                        $("#dataType").val("");
                        await this.reloadTable();
                    }
                })).on("change", "#dataType", (async () => {
                    $("#searchValue").val("");
                    await this.reloadTable();
                })).on("change", "#statusType", (async () => {
                    await this.reloadTable();
                })).on("change", "#urlType", (async () => {
                    await this.reloadTable();
                })).on("click", "#toSetting", (() => {
                    jvPorts.pluginManager().getBean("SettingPlugin").openSettingDialog("task-panel", (() => {
                        $("#setting-blacklist").css({
                            border: "1px solid #f40"
                        });
                    }));
                })).on("click", ".open-url", (event => {
                    event.preventDefault();
                    const $el = $(event.currentTarget), url = $el.attr("data-url"), name2 = $el.attr("data-name");
                    utils.openPage(url, name2, !0, event);
                })).on("click", "#checkBlacklistBtn", (event => {
                    utils.q({
                        clientX: event.clientX,
                        clientY: event.clientY + 20
                    }, "是否手动检测黑名单?", (() => {
                        navigator.locks.request(taskPlugin.singleTaskKey, {
                            ifAvailable: !0
                        }, (async lock => {
                            if (lock) {
                                await taskPlugin.loadConfig();
                                await taskPlugin.checkBlacklist(!0);
                            } else show.error("当前有定时任务在后台执行中, 无法发起手动任务");
                        })).catch((error => {
                            console.error("锁任务出现错误:", error);
                            clog.error("锁任务出现错误:", error);
                        }));
                    }));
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
    async reloadTable() {
        if (!this.tableObj) return;
        const tableData = await this.getTableData();
        this.tableObj.setData(tableData);
    }
    async getTableData() {
        const taskPlugin = jvPorts.pluginManager().getBean("TaskPlugin"), blacklist = await storageManager.getBlacklist(), blacklistCarList = await storageManager.getBlacklistCarList(), searchValue = $("#searchValue").val(), statusType = $("#statusType").val(), $dataType = $("#dataType"), dataType = $dataType.val(), urlType = $("#urlType").val(), blacklistCount = blacklist.length;
        let actorCount = 0, actressCount = 0, noStarCount = 0;
        const filteredBlacklist = blacklist.map((item => {
            "actor" === item.role ? actorCount++ : "actress" === item.role ? actressCount++ : "虚拟演员" === item.role && noStarCount++;
            let isUnCheck = !1;
            item.lastPublishTime && (isUnCheck = !taskPlugin.isUnnecessaryCheck(item.lastPublishTime, this.checkBlacklist_ruleTime));
            return {
                ...item,
                isUnCheck: isUnCheck
            };
        })).filter((item => !(searchValue && !item.name.includes(searchValue)) && (("normal" !== statusType || !item.isUnCheck) && (!("stop" === statusType && !item.isUnCheck) && (dataType ? item.role === dataType : !("hasT" === urlType && !item.url.includes("t=") && !item.url.includes("/tags")) && ("noT" !== urlType || !item.url.includes("t=") && !item.url.includes("/tags")))))));
        $dataType.html(`
            <option value="">所有 (${blacklistCount})</option>
            <option value="actor">男演员 (${actorCount})</option>
            <option value="actress">女演员 (${actressCount})</option>
            <option value="虚拟演员">虚拟演员 (${noStarCount})</option>
        `);
        $dataType.val(dataType);
        const carListMap = new Map;
        for (const car of blacklistCarList) {
            const starId = car.starId;
            carListMap.has(starId) || carListMap.set(starId, []);
            carListMap.get(starId).push(car);
        }
        const finalResult = filteredBlacklist.map((item => {
            const starId = item.starId, carList = carListMap.get(starId) || [];
            return {
                ...item,
                carList: carList,
                count: carList.length
            };
        }));
        this.currentCarCount = finalResult.reduce(((accumulator, currentObject) => accumulator + (currentObject.count || 0)), 0);
        return finalResult;
    }
/*__MODULE:features/list/BlacklistPlugin.loadTableData.js__*/
    async filterAllVideo(actorName, $dom) {
        let movieList, nextPageLink;
        if ($dom) {
            isJavBus && $dom.find(".avatar-box").length > 0 && $dom.find(".avatar-box").parent().remove();
            movieList = $dom.find(this.getSelector().requestDomItemSelector);
            nextPageLink = $dom.find(this.getSelector().nextPageSelector).attr("href");
        } else {
            movieList = $(this.getSelector().itemSelector);
            nextPageLink = $(this.getSelector().nextPageSelector).attr("href");
        }
        if (nextPageLink && 0 === movieList.length) {
            show.error("解析列表失败");
            throw new Error("解析列表失败");
        }
        for (const element of movieList) {
            const $item = $(element), {carNum: carNum2, url: url, publishTime: publishTime} = this.getBoxCarInfo($item);
            if (url && carNum2) try {
                if (await storageManager.getCarFast(carNum2)) continue;
                await storageManager.saveCar({
                    carNum: carNum2,
                    url: url,
                    names: actorName,
                    actionType: Status_FILTER,
                    publishTime: publishTime
                });
                clog.log("屏蔽演员番号", actorName, carNum2);
            } catch (error) {
                console.error(`保存失败 [${carNum2}]:`, error);
            }
        }
        if (nextPageLink) {
            show.info("请不要关闭窗口, 正在解析下一页:" + nextPageLink);
            await new Promise((resolve => setTimeout(resolve, 500)));
            const html = await gmHttp.get(nextPageLink), parser = new DOMParser, next$dom = $(parser.parseFromString(html, "text/html"));
            await this.filterAllVideo(actorName, next$dom);
        } else {
            show.ok("执行结束!");
            window.refresh();
        }
    }
    async filterActorVideo(actorName, starId, $dom) {
        let {nextPageLink: nextPageLink} = await this.parseAndSaveFilterInfo($dom, actorName, starId);
        this.nextPageLink = nextPageLink;
        if (nextPageLink) {
            this.lastPageLink = nextPageLink;
            show.info("请不要关闭窗口, 正在解析下一页:" + nextPageLink);
            let next$dom;
            const pageNum = utils.getUrlParam(nextPageLink, "page") || 0, beyond60Plugin = jvPorts.pluginManager().getBean("Beyond60Plugin");
            if (isJavDb && beyond60Plugin && pageNum > 60) {
                let {html: html, nextUrl: nextUrl, hasMore: hasMore} = await beyond60Plugin.handleBeyond60(nextPageLink), mergeHtml = `
                    <div class ='movie-list'>${html}</div>
                    ${nextUrl ? `<a class="pagination-next" href="${nextUrl}"></a>` : ""}
                `;
                next$dom = utils.htmlTo$dom(mergeHtml);
            } else {
                clog.log("正在请求下一页内容:", nextPageLink);
                const html = await gmHttp.get(nextPageLink);
                next$dom = utils.htmlTo$dom(html);
            }
            await this.filterActorVideo(actorName, starId, next$dom);
        } else {
            show.ok("执行结束!");
            window.refresh();
        }
    }
    async parseAndSaveFilterInfo($dom, actorName, starId) {
        let movieList, nextPageLink;
        if ($dom) {
            /* U-7 #12：容器解析迁入 entry.js 公共层 jvResolveListDomContext（与 TaskPlugin.parsePage 同一份）；无 $dom 分支仍用默认 getSelector。 */
            const _listCtx = jvResolveListDomContext($dom, this);
            movieList = _listCtx.movieList;
            nextPageLink = _listCtx.nextPageLink;
        } else {
            movieList = $(this.getSelector().itemSelector);
            nextPageLink = $(this.getSelector().nextPageSelector).attr("href");
        }
        if (nextPageLink && 0 === movieList.length) return {
            nextPageLink: null,
            lastPublishTime: null
        };
        const filterKeywordList = await storageManager.getTitleFilterKeyword();
        let carDataList = [], lastPublishTime = null;
        for (const element of movieList) {
            const $item = $(element), {carNum: carNum2, url: url, publishTime: publishTime, title: title} = this.getBoxCarInfo($item);
            lastPublishTime || (lastPublishTime = publishTime);
            filterKeywordList.find((kw => title.includes(kw) || carNum2.startsWith(kw))) || url && carNum2 && carDataList.push({
                carNum: carNum2,
                url: url,
                names: actorName,
                actionType: Status_FILTER,
                starId: starId,
                publishTime: publishTime
            });
        }
        await storageManager.batchSaveBlacklistCarList(carDataList);
        return {
            nextPageLink: nextPageLink,
            lastPublishTime: lastPublishTime
        };
    }
}
