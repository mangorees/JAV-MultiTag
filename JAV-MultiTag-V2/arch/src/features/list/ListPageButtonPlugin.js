class ListPageButtonPlugin extends BasePlugin {
    getName() {
        return "ListPageButtonPlugin";
    }
    async handle() {
        if (!window.isListPage) return;
        await this.createMenuBtn();
        this.bindEvent();
        await storageManager.getSetting("autoPage") === YES ? $("#sort-toggle-btn").hide() : this.sortItems().then();
    }
    async createMenuBtn() {
        const showWaitCheckBtn = await storageManager.getSetting("showWaitCheckBtn", YES), showWaitDownBtn = await storageManager.getSetting("showWaitDownBtn", YES);
        if (isJavDb) {
            const isStarPage = currentHref.includes("/actors/");
            /* V3.6 D-1：改走 jvPageTabAnchor，排除位于站点弹层内的 .tabs（javdb 登录框的「登入/註冊」条就是 .tabs）。 */
            let $el = jvPageTabAnchor(".main-tabs, .tabs", false), addBlacklistBtnText = "加入黑名单", addBlacklistBtnColor = "#d22020", otherCss = "", blacklistItem = null;
            if (isStarPage) {
                $el = jvPageTabAnchor(".toolbar, .section-addition", true);
                const blacklist = await storageManager.getBlacklist(), actressPageInfo = this.getActressPageInfo();
                if (blacklist.find((item => item.starId === actressPageInfo.starId))) {
                    addBlacklistBtnText = "已加入黑名单";
                    addBlacklistBtnColor = "#885d5d";
                }
            } else currentHref.includes("/tags") && utils.loopDetector((() => $("#jhs-check-tag").text().trim()), (async () => {
                const $addBlacklistBtn = $("#addBlacklistBtn");
                $addBlacklistBtn.attr("data-tip", "将当前分类标签加入到黑名单, 后续有作品更新也会纳入屏蔽中");
                const checkTag = $("#jhs-check-tag").text().trim();
                if (!checkTag) return;
                const tagStarId = "no-" + checkTag, blacklist = await storageManager.getBlacklist();
                blacklistItem = blacklist.find((item => item.starId === tagStarId));
                if (blacklistItem) {
                    $addBlacklistBtn.css("backgroundColor", "#885d5d");
                    $("#addBlacklistBtn span").text("已加入黑名单");
                }
            }));
            const isFc2Page2 = currentHref.includes("search_advanced");
            isFc2Page2 ? $el = jvPageTabAnchor("h2.section-title", false) : otherCss = "flex-grow:1;";
            const jhs_sortMethod = localStorage.getItem("jhs_sortMethod"), sortText = "当前排序方式: " + ("rateCount" === jhs_sortMethod ? "评价人数" : "date" === jhs_sortMethod ? "时间" : "默认");
            /* V3.6 D-1：幂等守卫。createMenuBtn 会被站点局部刷新重复调用，旧写法每次都会再插一份按钮。
               只摘我们自己打标的 .jv-inject-btns，不碰站点原有节点。 */
            try { $el.children(".jv-inject-btns").remove(); } catch (e) { jvWarn("S5 catch@if:L41", e); }
            $el.append(`
                <div class="jv-inject-btns" style="display: flex;align-items: center; ${otherCss} ">
                    <a id="waitCheckBtn" class="menu-btn main-tab-btn" data-tip="打开未鉴定的列表项, 并自动播放视频" style="background-color:#56c938 !important; ${showWaitCheckBtn === NO ? "display: none" : ""}"><span>打开待鉴定</span></a>
                    <a id="waitDownBtn" class="menu-btn main-tab-btn" style="background-color:#2caac0 !important; ${showWaitDownBtn === NO ? "display: none" : ""}"><span>打开已收藏</span></a>
                    ${isStarPage ? `
                     <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>
                     <a id="filterAllVideo" class="menu-btn main-tab-btn" style="background-color:#e8ab39 !important;margin-right: 30px!important;" data-tip="一键屏蔽已选分类的视频列表至鉴定记录中"><span>一键屏蔽所有作品</span></a>
                    ` : ""}
                    ${currentHref.includes("/tags") ? `
                      <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>
                    ` : ""}
                </div>
                <div class="jv-inject-btns" style="display: flex;align-items: center;">
                    <a id="newVideoBtn" class="menu-btn main-tab-btn" style="background-color:#2c6cc0 !important;"><span>新作品检测 (<span id="newVideoCount">0</span>)</span></a>
                    <a id="blacklistBtn" class="menu-btn main-tab-btn" style="background-color:#34393f !important;"><span>演员黑名单</span></a>
                    ${isSearchPage || isFc2Page2 ? "" : `<a id="sort-toggle-btn" class="menu-btn main-tab-btn" style="background-color:#8783ab !important;"> ${sortText} </a><a id="jv-resort-btn" class="menu-btn main-tab-btn" style="background-color:#5b8c00 !important;"> 按人数重排序 </a>`}
                </div>
            `);
        }
        if (isJavBus) {
            const isStarPage = currentHref.includes("/star/");
            let addBlacklistBtnText = "加入黑名单", addBlacklistBtnColor = "#d22020";
            if (isStarPage) {
                const blacklist = await storageManager.getBlacklist(), actressPageInfo = this.getActressPageInfo();
                if (blacklist.find((item => item.starId === actressPageInfo.starId))) {
                    addBlacklistBtnText = "已加入黑名单";
                    addBlacklistBtnColor = "#885d5d";
                }
            }
            $(".masonry").parent().prepend(`
                <div style="margin: 10px; display: flex;">
                    <a id="waitCheckBtn" class="menu-btn main-tab-btn" style="background-color:#56c938 !important; ${showWaitCheckBtn === NO ? "display: none" : ""}"><span>打开待鉴定</span></a>
                    <a id="waitDownBtn" class="menu-btn main-tab-btn" style="background-color:#2caac0 !important; ${showWaitDownBtn === NO ? "display: none" : ""}"><span>打开已收藏</span></a>
                    
                    ${isStarPage ? `    
                        <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>
                        <a id="filterAllVideo" class="menu-btn main-tab-btn" style="background-color:#e8ab39 !important;" data-tip="一键屏蔽已选分类的视频列表至鉴定记录中"><span>一键屏蔽所有作品</span></a>
                    ` : '<a id="blacklistBtn" class="menu-btn main-tab-btn" style="background-color:#34393f !important;"><span>演员黑名单</span></a>'}
                </div>
            `);
        }
        /* V2.7.3（用户 m02718：avbase 勾 A8「列表页按钮组」、T2 六站同享）：
           新站（isNewSite）原本 createMenuBtn 只有 isJavDb / isJavBus 两个分支，新站一个分支都不命中，
           于是 T2 站与 avbase 的列表页按钮组恒空转。这里补第三个分支。
           - 按钮一律内联样式：.menu-btn/.main-tab-btn 的底色定义在 javdbStyle/javBusStyle 里，
             那两个 style 只在 javdb/javbus 注入，新站没有，套 class 会变成裸文字。
           - 锚点用 adapter.selectors.boxSelector 的首个容器，插在卡片列表正上方（不猜位置）。
           - 故意不提供「排序三态 / 按人数重排序」（A4/A5）：用户 m00930 明确 avbase 排除排序类，
             而且这两键的实现绑死 .movie-list/.item，新站本来也用不了。
           - 只挂已在 isNewSite 基础 10 插件里的 bean（Blacklist / ListPage 自身），不引入新依赖。 */
        if (isNewSite && activeAdapter && activeAdapter.selectors) {
            /* V2.9.0 R-2（098 §三）：声明了 listBtnsInline 的站点（当前只有 sukebei）把三键插进
               表格上方的合并条第二槽，与入口三键并排；其余站点仍走原 boxSelector.before()。 */
            const _inlineSlot = (activeAdapter.listBtnsInline ? jvMergedBarSlot("jv-sukebei-list-slot") : $());
            const $listAnchor = _inlineSlot.length ? _inlineSlot : $(activeAdapter.selectors.boxSelector).first();
            if ($listAnchor.length && 0 === $("#jv-newsite-list-btns").length) {
                const _btnCss = "display:inline-flex;align-items:center;justify-content:center;height:30px;padding:0 12px;margin-right:6px;font-size:13px;color:#fff;border-radius:4px;text-decoration:none;cursor:pointer;white-space:nowrap;";
                $listAnchor.before(`
                    <div id="jv-newsite-list-btns" style="${_inlineSlot.length ? "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0;" : "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0;"}">
                        <a id="waitCheckBtn" style="${_btnCss}background-color:#56c938;${showWaitCheckBtn === NO ? "display:none;" : ""}"><span>打开待鉴定</span></a>
                        <a id="waitDownBtn" style="${_btnCss}background-color:#2caac0;${showWaitDownBtn === NO ? "display:none;" : ""}"><span>打开已收藏</span></a>
                        <a id="blacklistBtn" style="${_btnCss}background-color:#34393f;"><span>演员黑名单</span></a>
                    </div>
                `);
            }
        }
        const newVideoPlugin = jvPorts.pluginManager().getBean("NewVideoPlugin");
        newVideoPlugin && newVideoPlugin.showNewVideoCount().then();
    }
    bindEvent() {
        $("#waitCheckBtn").on("click", (event => {
            this.openWaitCheck(event).then();
        }));
        $("#waitDownBtn").on("click", (event => {
            this.openFavorite(event).then();
        }));
        $("#newVideoBtn").on("click", (event => {
            jvPorts.pluginManager().getBean("NewVideoPlugin").openDialog();
        }));
        $("#blacklistBtn").on("click", (event => {
            jvPorts.pluginManager().getBean("BlacklistPlugin").openBlacklistDialog();
        }));
        $("#sort-toggle-btn").on("click", (event => {
            const currentMethod = localStorage.getItem("jhs_sortMethod");
            let newMethod;
            newMethod = currentMethod && "default" !== currentMethod ? "rateCount" === currentMethod ? "date" : "default" : "rateCount";
            const methodText = {
                default: "默认",
                rateCount: "评价人数",
                date: "时间"
            }[newMethod];
            $(event.target).text(`当前排序方式: ${methodText}`);
            localStorage.setItem("jhs_sortMethod", newMethod);
            this.sortItems().then();
        }));
        $("#jv-resort-btn").on("click", (async () => {
            if (!isJavDb) { show.info("仅 javdb 支持按人数重排序"); return; }
            /* V2.6.1 toggle：重排态下再点 = 取消还原（绿色「按人数重排序」），
               非重排态 = 执行重排（红色「取消按人数重排序」）。按钮 ID 恒定，
               用 JV_RESORT_BTN_ID 常量取元素，避免硬编码选择器漂移。 */
            const $btn = $("#" + JV_RESORT_BTN_ID);
            if (__jvResortState && __jvResortState.active) {
                try { jvRestorePeopleResort(); }
                catch (e) { console.error("[B键取消重排序]", e); show.error("取消重排序失败"); return; }
                $btn.text(" 按人数重排序 ").css("background-color", "#5b8c00 !important");
                show.info("已取消按人数重排序，列表已还原");
                return;
            }
            const ld = loading();
            try {
                const ret = await jvResortByPeopleCount();
                if (ret && ret.ok) $btn.text(" 取消按人数重排序 ").css("background-color", "#d22020 !important");
            }
            catch (e) { console.error("[B键重排序]", e); show.error("重排序失败"); }
            finally { ld.close(); }
        }));
        const blacklistPlugin = jvPorts.pluginManager().getBean("BlacklistPlugin");
        $("#addBlacklistBtn").on("click", (async event => {
            await blacklistPlugin.addBlacklist(event);
        }));
        $("#filterAllVideo").on("click", (async event => {
            let tempEvent = {
                clientX: event.clientX,
                clientY: event.clientY + 80
            }, $actor = isJavDb ? $(".actor-section-name") : $(".avatar-box .photo-info .pb10");
            if (0 === $actor.length) {
                show.error("获取演员名称失败");
                return;
            }
            let actorName = $actor.text().trim().split(",")[0];
            utils.q(tempEvent, "一键屏蔽已选分类的视频列表至鉴定记录中?", (async () => {
                this.loadObj = loading();
                try {
                    await blacklistPlugin.filterAllVideo(actorName);
                    window.refresh();
                } catch (e) {
                    console.error(e);
                } finally {
                    this.loadObj.close();
                }
            }));
        }));
    }
    async sortItems() {
        if (currentHref.includes("handle") || currentHref.includes("search_advanced")) return;
        const autoPage = await storageManager.getSetting("autoPage");
        if (isSearchPage || autoPage === YES) return;
        const method = localStorage.getItem("jhs_sortMethod");
        if (!method) return;
        $(".movie-list .item").each((function(index) {
            $(this).attr("data-original-index") || $(this).attr("data-original-index", index);
        }));
        const $container = $(".movie-list"), $items = $(".item", $container);
        /* V2.5.1 关键修复（真机实测定位）：排序结果与当前 DOM 顺序一致时，必须直接返回、一格 DOM 都不动。
           旧实现无条件走下方 appendTo / empty+append —— 即使顺序完全没变，jQuery 也会把每个 item 物理摘下再插回，
           于是一次「无变化的重排」就产生上百条 childList 记录；而 checkDom 的 MutationObserver 正好盯着 .movie-list
           的 childList，回调里又 await this.doFilter() → filterMovieList 里第二轮又调 sortItems()，
           形成「doFilter ⇄ sortItems」自激死循环：空闲页面上 3 秒内就能观察到 1,275 次容器变更，
           连带徽标被反复 remove/补回（用户看到「六态时有时无」）、每次循环还要整表写库一次（一次快捷键标注 26~44 次整表写）。
           跳过条件严格：容器直接子元素个数与目标序列完全相同、且逐个是同一节点，才认为「已经排好」；
           只要容器里混进了非 item 的子元素（长度不等），仍然走原逻辑，行为与旧实现一致。 */
        const orderUnchanged = function (after) {
            const before = $container.children().get();
            if (!before || before.length !== after.length) return false;
            for (let i = 0; i < before.length; i++) if (before[i] !== after[i]) return false;
            return true;
        };
        if ("default" === method) {
            $items.sort((function(a, b) {
                return $(a).data("original-index") - $(b).data("original-index");
            }));
            if (orderUnchanged($items.get())) return;
            $items.appendTo($container);
        } else {
            const items = $items.get();
            items.sort((function(a, b) {
                if ("rateCount" === method) {
                    const getScore = el => {
                        const match = $(el).find(".score .value").text().match(/由(\d+)人/);
                        return match ? parseFloat(match[1]) : 0;
                    };
                    return getScore(b) - getScore(a);
                }
                {
                    const getDate = el => {
                        const dateStr = $(el).find(".meta").text().trim();
                        return new Date(dateStr);
                    };
                    return getDate(b) - getDate(a);
                }
            }));
            if (orderUnchanged(items)) return;
            $container.empty().append(items);
        }
    }
    async openWaitCheck(event) {
        const maxCount = await storageManager.getSetting("waitCheckCount", 5);
        let count = 0;
        $(`${this.getSelector().itemSelector}:visible`).each(((i, el) => {
            if (count >= maxCount) return !1;
            const $box2 = $(el);
            if ($box2.find(".status-tag").length > 0) return;
            const {carNum: carNum2, aHref: aHref} = this.getBoxCarInfo($box2);
            if (carNum2.includes("FC2-")) {
                const movieId = this.parseMovieId(aHref);
                /* V2.7.3：新站分支（T2 六站 / avbase）只有在 adapter.extraPlugins 里列了 Fc2Plugin
                   才有这个 bean（如 fc2dbNet/fd2ppv/sukebei）；其余新站遇到 FC2- 番号时
                   getBean 返回 undefined，裸调 .openFc2Page 会直接 TypeError 打断整个列表遍历。
                   故先取再判空，没有 Fc2Plugin 就退化成普通新标签打开。 */
                const _fc2 = jvPorts.pluginManager().getBean("Fc2Plugin");
                if (_fc2) _fc2.openFc2Page(movieId, carNum2, aHref);
                else window.open(aHref);
            } else {
                let url = aHref + (aHref.includes("?") ? "&autoPlay=1" : "?autoPlay=1");
                window.open(url);
            }
            count++;
        }));
        0 === count && show.info("没有需鉴定的视频");
    }
    async openFavorite() {
        let favoriteList, openCount = await storageManager.getSetting("waitCheckCount", 5), randomOpenWaitDown = await storageManager.getSetting("randomOpenWaitDown", NO), dataList = await storageManager.getCarList();
        favoriteList = randomOpenWaitDown === YES ? dataList.filter((item => item.status === Status_FAVORITE)).sort((() => Math.random() - .5)) : dataList.filter((item => item.status === Status_FAVORITE)).sort(((a, b) => b.createDate - a.createDate));
        for (let i = 0; i < openCount; i++) {
            if (i >= favoriteList.length) return;
            let data = favoriteList[i], carNum2 = data.carNum, url = data.url;
            if (carNum2.includes("FC2-")) {
                const movieId = this.parseMovieId(url);
                /* V2.7.3：同 openWaitCheck —— 新站不一定注册了 Fc2Plugin，先取再判空。 */
                const _fc2 = jvPorts.pluginManager().getBean("Fc2Plugin");
                if (_fc2) await _fc2.openFc2Page(movieId, carNum2, url);
                else window.open(url);
            } else window.open(url);
            /* 【V2.9.17-FIX 逐卡日志降级】每卡一条的日志在开发模式关闭时不再产生：
               死循环/大批量列表页上，逐卡日志是刷屏主力（一页 100 卡就是 100 条）。 */
            jvProfDevOn() && clog.debug("打开已收藏", carNum2, url);
        }
    }
}