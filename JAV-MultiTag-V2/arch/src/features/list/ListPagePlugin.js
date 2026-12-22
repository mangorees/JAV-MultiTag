class ListPagePlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "currentPageFilterCount", 0);
        __publicField(this, "currentPageCodeRuleFilterCount", 0);
        __publicField(this, "currentPageNoResourceCount", 0);
        __publicField(this, "currentPageFavoriteCount", 0);
        __publicField(this, "currentPageHasDownCount", 0);
        __publicField(this, "currentPageHasWatchCount", 0);
        __publicField(this, "currentPageWaitDownCount", 0);
        __publicField(this, "currentPageKeywordFilterCount", 0);
        __publicField(this, "currentPageActorFilterCount", 0);
        __publicField(this, "currentPageWaitCheckCount", 0);
        __publicField(this, "currentPageTotalCount", 0);
        __publicField(this, "cache", jvLoadTranslateCache());
        __publicField(this, "writeQueue", Promise.resolve());
        /* 3.0.0-test.8 / A1：翻译缓存落盘去抖（300ms 内多次写入合并一次）。 */
        __publicField(this, "_jvTrTimer", 0);
        __publicField(this, "_jvTrDirty", false);
        jvTrBindFlushHooks();
    }
    getName() {
        return "ListPagePlugin";
    }
    async handle() {
        const $recommendContainer = $("#recommend-container");
        $recommendContainer.children().prependTo(".movie-list");
        $recommendContainer.removeClass("movie-list").text("重复容器, 内容已移动到下方视频列表").css({
            color: "#999",
            padding: "10px",
            background: "#f5f5f5",
            "text-align": "center"
        });
        this.cleanRepeatId();
        this.fixBusTitleBox();
        this.addJumpPageControl();
        this.replaceHdImg();
        await this.doFilter();
        this.bindClick().then();
        this.bindListPageHotKey().then();
        /* V2.9.0 P4（098 §五）：站点动作三键在列表页也要能按。
           不能塞进 bindListPageHotKey() 里 —— 那个方法在「列表页启用快捷键」开关关闭时会
           在 jvImageHotkeyOn() 处早退，而站点动作是独立能力，不该被封面六态键的开关连坐。 */
        if (typeof jvActBindHotkeys === "function" && jvActEnabled()) {
            jvActBindHotkeys(jvApplyHotkeyDefaults(await storageManager.getSetting())).then();
        }
        this.rememberTagExpand();
        $(this.getSelector().itemSelector + " a").attr("target", "_blank");
        this.checkDom();
    }
    rememberTagExpand() {
        if (!window.location.href.includes("actors")) return;
        const $expandButton = $(".tag-expand");
        if (0 === $expandButton.length) return;
        const isExpanded = "true" === localStorage.getItem("jhs_tag_expand"), $actorTagsContent = $(".actor-tags .content");
        isExpanded && $actorTagsContent.hasClass("collapse") && $expandButton[0].click();
        $expandButton.on("click", (function() {
            const newState = !$actorTagsContent.hasClass("collapse");
            localStorage.setItem("jhs_tag_expand", newState.toString());
        }));
    }
    checkDom() {
        if (!window.isListPage) return;
        const selector = this.getSelector(), targetNode = document.querySelector(selector.boxSelector);
        if (!targetNode) {
            console.error("没有找到容器节点!");
            return;
        }
        /* ①②③ 三个闸的状态（闭包内，每次 handle→checkDom 各一份） */
        let __jvCdLastFire = 0, __jvCdSelf = false;
        const observer = new MutationObserver((async mutations => {
            /* 【V2.9.17-FIX avbase 死循环】checkDom 自触发闸（三道，缺一不可）：
               ① 频率闸（最外层兜底）：600ms 内重复触发直接跳过 ⇒ 最坏 1.67 次/秒，不可能无穷。
               ② 自触发标志：doFilter 期间的 mutation 不驱动下一轮。
               不用 ③ 的话，avbase 的 boxSelector 是卡片列表的直接父容器（subtree:false 直接吃子级变动），
               doFilter 每轮往里插 .status-tag ⇒ 每轮必然触发下一轮 ⇒ 页面卡死。 */
            try {
                const __jvNow = Date.now();
                if (__jvNow - __jvCdLastFire < 600) return;
                __jvCdLastFire = __jvNow;
                if (__jvCdSelf) return;
            } catch (e) { jvWarn("S5 catch@if:L82", e); }
            observer.disconnect();
            try { __jvCdSelf = true; } catch (e) { jvWarn("S5 catch@if:L84", e); }
            try {
                if (jvU3_Resorting) return;
                this.replaceHdImg();
                this.addJumpPageControl();
                this.fixBusTitleBox();
                await this.doFilter();
                /* 072①：这三处 getBean 原来都假定插件一定已注册。新站分支（16987-16998）不注册
                   CoverButtonPlugin（只有 javdb 17010 / javbus 17041 注册），于是 sukebei 等新站上
                   容器 childList 任何变动都会抛 `Cannot read properties of undefined (reading
                   'addSvgBtn')`，被全局 Promise 捕获器吞掉、用户无感但每轮都打错误。
                   改成先取再判空，插件不存在就整段不执行（addSvgBtn 语义是「给封面加工具条」，
                   插件都没有时本就不该执行）。 */
                const _lpb = jvPorts.pluginManager().getBean("ListPageButtonPlugin");
                _lpb && await _lpb.sortItems();
                const _cbp = jvPorts.pluginManager().getBean("CoverButtonPlugin");
                _cbp && _cbp.addSvgBtn().then();
                $(this.getSelector().itemSelector + " a").attr("target", "_blank");
                const _autoPage = jvPorts.pluginManager().getBean("AutoPagePlugin");
                _autoPage && _autoPage.checkLoad();
            } finally {
                /* ② 先清自触发标志，再重连；③ 重连后立刻丢弃 disconnect/await 期间积压的记录。
                   takeRecords() 必须在 observe() **之后**调（在之前只会返回 disconnect 前的残留，
                   积压的那些还在队列里，重连后照样投递）。这一句是根治：即使 ①② 有漏网，
                   被吞掉的积压记录也不会再触发一轮。 */
                try { __jvCdSelf = false; } catch (e) { jvWarn("S5 catch@if:L109", e); }
                observer.observe(targetNode, config);
                try { observer.takeRecords(); } catch (e) { jvWarn("S5 catch@if:L111", e); }
            }
        })), config = {
            childList: !0,
            subtree: !1
        };
        observer.observe(targetNode, config);
    }
    fixBusTitleBox() {
        if (!isJavBus) return;
        $(this.getSelector().itemSelector).toArray().forEach((ele => {
            var _a2;
            let $box2 = $(ele);
            if ($box2.find(".avatar-box").length > 0) return;
            if ($box2.find(".video-title").length) return;
            const title = (null == (_a2 = $box2.find("img").attr("title")) ? void 0 : _a2.trim()) || "", firstChild = $box2.find(".photo-info span:first").contents()[0];
            firstChild && 3 === firstChild.nodeType && $(firstChild).wrap(`<span class="video-title" title="${title}"></span>`);
            $box2.find("br").remove();
        }));
    }
    cleanRepeatId() {
        if (!isJavBus) return;
        $("#waterfall_h").removeAttr("id").attr("id", "no-page");
        const $waterfalls = $('[id="waterfall"]');
        0 !== $waterfalls.length && $waterfalls.each((function() {
            const $current = $(this);
            if (!$current.hasClass("masonry")) {
                $current.children().insertAfter($current);
                $current.remove();
            }
        }));
    }
    /* 224 批 A-2：轮级结果签名（DB/BUS 主要成本）。
       观察器每 600ms 就能再来一整轮，而 filterMovieList 会对全部卡片重取数、重 translate、
       重画徽标 —— 即使状态一个字都没变。这里在进 filterMovieList 之前先算一份便宜的签名：
       卡片数 + 库代次 + 逐卡徽标文本。三者全同 ⇒ 本轮结果与上轮完全一致，直接跳过重绘。
       `force` 由调用方显式控制：设置变更 / 跨标签刷新 / bcl 补挂 等「确实要重画」的路径传 true；
       只有 checkDom 观察器那条自激路径允许跳过。 */
    async doFilter(force) {
        if (!window.isListPage) return;
        /* 072②：单飞 + 末位重跑（徽标并发摘除的根因修复）。
           原实现没有任何互斥，三个入口都能并发进 filterMovieList：
             10376 观察器回调（容器 childList 变化）
             4936  refresh 广播接收端（43 处 window.refresh() 调用：写库、热键、设置保存）
             12950 设置保存后直接调
           两轮并行时各自 await 取数（10427）与逐卡 await translate（10548），
           先起的一轮恢复后按**自己早前算出的 tag** 继续走 _paintStatusTag；若它算出
           「无六态」（批A/B 起为 null）就会命中「无条件 remove」把后一轮刚画好的徽标删掉且不补。
           轮末自愈扫描只能事后救、救不回「在本轮扫描之后才被删」的那一批。
           这里改成：已有实例在跑时不并发开新轮，只置 _filterPending；本轮结束后补跑一轮。
           于是任意时刻只有一个 filterMovieList 在写 DOM，「旧快照覆盖新状态」从结构上消失。
           重跑轮数上限 3，防御「每轮都触发新一轮」的自激（回归时表现为 doFilter 不再收敛）。 */
        if (this._filterBusy) {
            try { jvProfInc("doFilter.singleFlightSkip", 1); } catch (e) { jvWarn("S5 catch@if:L164", e); }
            this._filterPending = true;
            return;
        }
        this._filterBusy = true;
        try {
            try { var _jvDf0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L170", e); }
            let _rounds = 0;
            do {
                this._filterPending = false;
                this._roundSeq = (this._roundSeq || 0) + 1;
                /* V3.7.1-test.1 t41 F-1：进入新一轮先作废上一轮遗留的 115 并集键（含还没回来的旧轮结果所写的）。 */
                jv115OutlineInvalidate(null);
                /* V3.0.0-test02：框架段 = 取列表选择器 + toArray（进 filterMovieList 之前的同步开销）。
                   真机 125ms 下界若不在 6 路取数里，就必须在这里或 dispatch 里找到。 */
                try { var _jvFw0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L179", e); }
                let movieList = $(this.getSelector().itemSelector).toArray();
                try { jvProfAdd("doFilter.framework", jvProfSpan(_jvFw0)); } catch (e) { jvWarn("S5 catch@if:L181", e); }
                if (movieList.length) {
                    /* V3.0.0-test03 F-2：整页判据前置 —— itemSelector 命中>0，但整页一个非空番号都取不到，
                       说明这不是作品网格（或站点改版）。改前这里照常进 filterMovieList，逐卡 warn 把面板刷满。
                       现在只报 1 条、打点 doFilter.skipNonList 后立刻结束本轮。
                       注意 return 在 try 内：finally 里的 doFilter.total / doFilter.rounds 仍成对记录
                       （L-5 次数一致性依赖这对打点，提前 return 不得吞掉）。 */
                    if (!this._jvPageCarNumProbe(movieList)) {
                        this._jvWarnNonListPage(movieList.length);
                        try { jvProfInc("doFilter.skipNonList", 1); } catch (e) { jvWarn("S5 catch@if:L190", e); }
                        return;
                    }
                    /* 224 A-2：便宜签名 = 卡片数 + 库代次 + 逐卡 status-tag 文本。
                        签名字段只用于「完全相同才跳过」，任一维度变了都照常重绘，不改变任何判定逻辑。 */
                    if (!force) {
                        let _sig = movieList.length + "@" + __jvListRev;
                        try {
                            for (let _si = 0; _si < movieList.length; _si++) {
                                const _t = movieList[_si].querySelector(".status-tag");
                                _sig += "|" + (_t ? String(_t.textContent || "").trim() : "-");
                            }
                        } catch (e) { jvWarn("S5 catch@if:L202", e); _sig = ""; }
                        if (_sig && _sig === this._lastSig) {
                            try { jvProfInc("doFilter.skipSameSig", 1); } catch (e) { jvWarn("S5 catch@if:L204", e); }
                            return;
                        }
                        this._lastSigPending = _sig;
                    } else this._lastSigPending = "";
                    await this.filterMovieList(movieList);
                    this._lastSig = this._lastSigPending;
                    const _wpMatch = jvPorts.pluginManager().getBean("WangPan115MatchPlugin");
                    /* V3.7.0-test.18：115 查重改为后台并行（不占 _filterBusy、不阻塞列表渲染）。
                       命中结果走进程内缓存 + in-flight 去重；错误只 jvWarn 留痕，绝不让 115 拖住本轮回填。 */
                    if (_wpMatch) {
                        try {
                            const _p115 = _wpMatch.matchMovieList(movieList);
                            if (_p115 && typeof _p115.catch === "function") _p115.catch(function (eTg) { try { jvWarn("115 查重后台跳过", eTg && eTg.message ? eTg.message : eTg); } catch (eTg2) { jvWarn("S5 catch@if:L217", eTg2); } });
                        } catch (eTg) { try { jvWarn("115 查重后台跳过", eTg && eTg.message ? eTg.message : eTg); } catch (eTg2) { jvWarn("S5 catch@if:L218", eTg2); } }
                    }
                    isJavBus && await jvPorts.pluginManager().getBean("BusImgPlugin").logImageHeightsByRow();
                    try { this._jvFlushEmptyCarNumWarn(true); } catch (e) { jvWarn("S5 catch@if:L221", e); }
                }
            } while (this._filterPending && ++_rounds < 3);
        } finally {
            try { var _jvDfMs = jvProfSpan(_jvDf0); jvProfAdd("doFilter.total", _jvDfMs); jvProfInc("doFilter.rounds", 1); jvProfRec("doFilter-总", _jvDfMs); } catch (e) { jvWarn("S5 catch@if:L225", e); }
            try { this._jvFlushEmptyCarNumWarn(true); } catch (e) { jvWarn("S5 catch@if:L226", e); }
            /* V3.0.0-test.10（172 §12 A 收尾）：首轮列表处理完成标记。
               设置镜像是同步读到的，本域 IDB 校准必须等这一轮跑完再排队 —— 冷启实测显示
               校准的 3 笔事务与 carList（43k/8MB）首读抢同一段冷延迟，carList 由 70/136/119ms
               涨到 113–172 / 179–272 / 160–321ms。 */
            try { jvU3_ListRoundN = (jvU3_ListRoundN || 0) + 1; } catch (e) { jvWarn("S5 catch@if:L231", e); }
            this._filterBusy = false;
            this._filterPending = false;
        }
    }
/*__MODULE:features/list/ListPagePlugin.filterMovieList.js__*/
    /* 徽标绘制（幂等）：逐卡循环与轮末自愈扫描共用这一份实现，避免两处 tagHtml 分叉。
       入参全部显式传入，不依赖 filterMovieList 的局部变量。 */
    _paintStatusTag($box2, carNum2, tag, filterReason, settings, roundSeq) {
        /* 072②之二：过期轮次一个字节都不改。doFilter 加了单飞之后本不该出现「轮次被顶掉」，
           但 12950（设置保存）、4936（refresh 广播）等入口都可能在别的 await 间隙插入调用，
           这里按轮次号兜底：落地时若发现本轮已不是当前轮，直接放弃（尤其不能执行下面的
           「空 tag → remove」——那正是把别轮画好的徽标删掉的唯一致死路径）。 */
        if (roundSeq !== undefined && this._roundSeq !== roundSeq) return 0;
        /* 批A/B：本分支现在是「无六态」的**唯一**表达路径（tag 为 null，或 tag.text 为空）。
           下面的字面形状被 verify_b_actor_defer.js:99-100 锁死，故保持不动；
           改前是「空 text 的假 tag 对象」走到这里，改后是真正的 null 走到这里，行为等价。
           tag.text 为空（该卡在库里没有任何状态）时保持旧行为：把残留徽标摘掉、不重建。
           轮末自愈扫描调用本方法前已先判「库里确实有状态」，不会误删。 */
        if (!tag || !tag.text) {
            $box2.find(".status-tag").remove();
            return 0;
        }
        /* 批2（200 §7，用户 m02396）：屏蔽态角标独立开关。五个屏蔽态统一由 jvStatusFromTag 归到 "filter"，
           默认 NO ⇒ 命中屏蔽就不画角标（卡片显隐仍由 showFilterItem 那一族决定，互不影响）。
           在这里前置判断即可覆盖全部三条绘制路径（逐卡 / 轮末自愈 / 单卡重绘）——它们都只经本方法。 */
        if (!jvFilteredStateTagEnabled(settings) && "filter" === jvStatusFromTag(tag)) {
            $box2.find(".status-tag").remove();
            return 0;
        }
        const tagPositionCss = "rightTop" === settings.tagPosition ? "right: 0; top:5px;" : "left: 0; top:5px;";
        /* 幂等守卫（用户 m01846/m01483「标注后封面右上角没有六态标识」「有时标示不显示」的根因收口）：
           旧实现无条件 `$box2.find(".status-tag").remove()` 再按 tag.text 重补，于是每一轮 doFilter
           都把所有徽标摘掉一次。正常情况下同一轮内立刻补回（净数不变），但只要这一轮的取号失败
           （carNum 为空、或并发轮次里 carNumSets 尚未就绪），就是「删了不补」——徽标凭空消失，
           且要等下一轮才恢复，用户看到的就是「有时不显示」。
           这里改成：状态文本 + data-tip + 定位样式三者都与现有徽标一致时，DOM 一个字节都不动；
           三者任一不同才走原来的 remove + 重建路径。性能上这也把每轮 50 次 remove + 50 次 append 降为 0 次。 */
        let _tagFresh = false;
        try {
            const $oldTag = $box2.find(".status-tag");
            if ($oldTag.length === 1) {
                const _oldTip = String($oldTag.attr("data-tip") || "");
                const _newTip = String(filterReason == null ? "" : filterReason);
                const _oldText = String($oldTag.text() || "").trim();
                const _newText = String(tag.text == null ? "" : tag.text).trim();
                const _oldStyle = String($oldTag.attr("style") || "");
                /* newSite 是行内静态徽标、不含 tagPositionCss，故只有非新站才比定位串 */
                /* D6 补（用户 m03610）：旧写法只看文案/定位串，徽标一旦被插进 .jv-newsite-toolbox
                   就会因为「文案没变」被永久判新鲜、永远不重建，必须刷新页面才可能恢复。
                   落在插件工具箱内部的徽标一律视为脏，走 remove + 重建。 */
                const _oldInTb = !!($oldTag.closest && $oldTag.closest(".jv-newsite-toolbox").length);
                /* V3.0.0-test.15（用户 m04478）：avbase 药丸从「番号旁行内」改成「封面右上角绝对定位」。
                   文案没变，但旧版徽标样式里没有 position:absolute —— 不额外判这一条就会永远判新鲜、
                   升级后必须刷新页面才换位。这里要求 avbase 的现存徽标必须已经是绝对定位才算新鲜。 */
                const _isAvbPill = !!(activeAdapter && activeAdapter.id === "avbase");
                /* V3.0.0-test.16（用户 m04613）：avbase 药丸回到「番号后面」的行内位置，
                   并补了内边距/字号（旧版 56×15 且无 padding，文字贴着圆角边、看着像溢出）。
                   文案与定位串都不足以区分新旧两版，这里用专属属性当版本戳，保证升级后强制重建。 */
                const _oldAvbVer = String($oldTag.attr("data-jv-avb-pill") || "");
                _tagFresh = _oldTip === _newTip && _oldText === _newText
                    && (isNewSite || _oldStyle.indexOf(tagPositionCss) !== -1)
                    && (!_isAvbPill || _oldAvbVer === "2")
                    && !_oldInTb;
            }
        } catch (e) { jvWarn("S5 catch@if:L725", e);
            _tagFresh = false;
        }
        if (_tagFresh) return 0;
        $box2.find(".status-tag").remove();
        /* R-39 之二（用户 m00003 截图里的状态其实是「还没按 EE」的原样列表）：
           原来新站点也用 position:absolute + right:0/top:5px，而 sukebei 的 tagSel 是整格
           td:nth-child(2)（实测宽 821px），徽标就浮到整格右边缘、压在标题文字上。
           新站点改成行内静态徽标，直接跟在标题 <a> 后面，读作「标题… 📥已下载」，
           既不遮字也不会飘走；此时番号链接还没注入（要按 EE），所以只能以标题 <a> 为锚。
           EE 之后 jvInjectCard 会把同一个徽标再挪到番号右侧（见那里的 data-jv-tag-inline 分支）。 */
        /* V3.0.0-test.16（用户 m04613「药丸放在番号后面，注意大小 / 能否完整覆盖文字 / 是否跟行号对齐」）：
           avbase 番号行 div[dir="rtl"] 是 block + nowrap + overflow:hidden，高度只由 12px/16px 的番号行盒决定，
           行内药丸要「正好嵌进这一行」：inline + 左右 6px 内边距 + 8px 圆角 + 11px 字号 / 15px 行高，
           实测几何 63×14、与番号中心差 1px、右边缘 408 远在行盒 515 之内（不裁切）。 */
        const _isAvbNow = !!(activeAdapter && activeAdapter.id === "avbase");
        /* P1-3: 药丸颜色对比度提升（青色 #25b1dc → #0891b2） */
        const _tagColor = (tag.color && tag.color.toLowerCase() === "#25b1dc") ? "#0891b2" : tag.color;
        const newSiteTagCss = "margin-right: 0; margin-left: 8px; border-radius:" + (_isAvbNow ? "6px" : "6px") + "; position:static; "
            + "vertical-align: middle; color:#fff !important; text-decoration:none; "
            + (_isAvbNow ? "padding:2px 6px; font-size:10px; font-weight:600; line-height:14px; " : "padding:2px 6px; font-size:10px; line-height:14px; ")
            + "background-color: " + _tagColor + " !important;";
        /* data-jv-tag-inline 让 jvBindDelegates 里的点击拦截生效：徽标现在物理上落在站点的 <a> 里，
           不拦的话点徽标会跳去 sukebei 详情页（EE 之后 jvInjectCard 会复用同一个属性）。 */
        const tagHtml = isNewSite ? `<span class="tag is-success status-tag" data-jv-tag-inline="1"${_isAvbNow ? ' data-jv-avb-pill="2"' : ""} data-tip="${filterReason}" title=""
                style="${newSiteTagCss}">
                ${tag.text}
            </span>` : ((isJavDb) ? `<span class="tag is-success status-tag" data-tip="${filterReason}" title=""
                        style="margin-right: 5px; border-radius:10px; position:absolute; 
                        z-index:10; background-color: ${tag.color} !important; ${tagPositionCss}">
                        ${tag.text}
                    </span>` : `<a class="a-primary status-tag" data-tip="${filterReason}"  title=""
                        style="margin-right: 5px; padding: 0 5px; color: #fff !important; border-radius:10px; position:absolute; 
                        z-index:10; background-color: ${tag.color} !important; ${tagPositionCss}">
                        <span class="tag" style="color:#fff !important;">${tag.text}</span>
                    </a>`);
        /* R-23（真机 javdb 首页：.movie-list .item 共 50 个，其中 10 个没有 .tags 容器，
           而番号库里状态非空的 3 张（HUNTB-231 favorite / ATID-549 hasDown / WAAA-303 favorite）全都丢了角标）。
           原因：jQuery 空集合 .append() 静默无操作，徽标就凭空消失。
           这里补三级回落：.tags → .cover（封面容器，正好是用户要的「封面右上角」）→ 卡片本体。 */
        isNewSite ? (function(){
            /* V3.0.0-test.16（用户 m04613「药丸放在封面上不太合适，因为图片太小了，还是放在番号后面吧」）：
               test.15 曾把 avbase 药丸挪到 112px 宽的封面块右上角，用户实测嫌封面太小、药丸占位过重，
               本版退回「番号后面」的行内位置；改的是药丸自身样式（左右 6px 内边距、8px 圆角、11px 字号、
               15px 行高），见上面 newSiteTagCss 的 _isAvbNow 分支 —— 旧版 56×15 无内边距，
               文字贴圆角边、看着像溢出，正是用户这条反馈指的问题。 */
            /* R-39 之二：徽标位置必须「紧跟番号」，不能 append 到整格末尾 —— sukebei 的标题是
               <a> 里一长串 nowrap 文字（实测 794px，远超 821px 的 td 的可见宽度并被 overflow:hidden 裁掉），
               append 到 <a> 后面会落到被裁掉的区域、只剩半截；absolute 更是飘到整格最右。
               正确落点是把 <a> 的文本节点从番号末尾切开，把徽标插进切口里，
               于是「VENX-387 📥已下载 トラベラーズ…」永远可见。
               找不到番号（少数行标题不带番号）才退回 <a> 之后。 */
            var $h = activeAdapter.tagSel ? $box2.find(activeAdapter.tagSel).first() : $();
            if (!$h.length) $h = $box2;
            /* D6 补（用户 m03610 授权）：avbase 的 tagSel（div[dir="rtl"]）同时也是 toolBoxAnchor，
               插件自己的 .jv-newsite-toolbox（含 display:none 的 .more-tools 下拉）先注入，
               旧写法 $h.find("a").first() 命中的「第一个 <a>」其实是下拉层里的「🎬 已观看」菜单项，
               于是兜底 insertBefore 把徽标插进 .more-tools → 0×0 不可见（真机 67/67 全中）。
               这里与 cardCarNum（:950 同一排除口径）一致，先把插件子树排掉。 */
            var anchor = $h.find("a").not(".jv-newsite-toolbox a").not(".more-tools a").first()[0] || null;
            var node = $($.parseHTML(tagHtml))[0];
            if (!anchor || !anchor.parentNode) {
                /* 没有站点自己的 <a> 可挂时，插到工具箱前面（紧跟番号），
                   绝不 append 到 $h 末尾 —— avbase 上末尾正是工具箱，插进去就等于丢进隐藏层。 */
                var $tb0 = $h.find(".jv-newsite-toolbox").first();
                if ($tb0.length) { $tb0[0].parentNode.insertBefore(node, $tb0[0]); }
                else { $h.append(node); }
                return;
            }
            var re2 = null;
            try { re2 = jvTitleCodeRe(carNum2); } catch (e) { jvWarn("S5 catch@if:L795", e); }
            if (re2) {
                try {
                    var walker = anchor.ownerDocument.createTreeWalker(anchor, 4 /* SHOW_TEXT */, null);
                    var tn;
                    while ((tn = walker.nextNode())) {
                        var mm = re2.exec(tn.nodeValue || "");
                        if (mm) {
                            var tail = tn.splitText(mm.index + mm[0].length);
                            tail.parentNode.insertBefore(node, tail);
                            return;
                        }
                    }
                } catch (e2) { jvWarn("S5 catch@if:L808", e2); }
            }
            anchor.parentNode.insertBefore(node, anchor.nextSibling);
        })() : (isJavDb ? (function(){ var $t = $box2.find(".tags"); if ($t.length) { $t.append(tagHtml); return; } var $c = $box2.find(".cover"); ($c.length ? $c.first() : $box2).append(tagHtml); })() : false);
        if (isJavBus) {
            const $itemTag = $box2.find(".item-tag");
            $itemTag.length ? $itemTag.append(tagHtml) : $box2.find(".photo-info > span > div").append(tagHtml);
        }
        return 1;
    }
    /* m01485-B（2026-12-05 真机）：把「点六态键」的结果就地反映到本页这张卡上。
       复用本页 doFilter 的同一份 TAG_STYLES 映射 + 同一个 _paintStatusTag（含「三者一致就不动 DOM」幂等守卫），
       只动被点的那一张卡：徽标 + 已注入番号链接的 data-jv-status/状态图标；屏蔽类是否隐藏卡片仍交给下一轮 doFilter，
       此处不碰 display/visibility（避免与轮次竞态互相踩踏）。 */
    _jvRepaintCardStatus($box2, carNum2, status) {
        try {
            if (!$box2 || !$box2.length || !carNum2) return 0;
            /* 批 B-2（200 §8）：status 为空串＝「取消标识」的反向绘制。旧实现在这里直接 return 0，
               清了库角标也不会消失，必须补一条显式清空路径；派生屏蔽的角标只有 filter 一种来源，
               真清空时一并摘掉，未清空时由下一轮轮末自愈重画（_paintStatusTag 里 filter 仍会重绘）。 */
            if (!status) {
                try { $box2.find(".status-tag").remove(); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L829", e); }
                try {
                    const key = (function (x) { try { return String(jvCarCodeKey(x)); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L831", e); return String(x); } })(carNum2);
                    $box2.find(".jv-link[data-jv-code], .jv-title-link[data-jv-code]").each(function () {
                        try {
                            const a = this, c = String(a.getAttribute("data-jv-code") || "");
                            if (!c || key !== String(jvCarCodeKey(c))) return;
                            a.setAttribute("data-jv-status", "");
                            a.setAttribute("data-jv-state-icon", "");
                            const ic = a.querySelector ? a.querySelector(".jv-state-icon") : null;
                            if (ic && ic.parentNode) ic.parentNode.removeChild(ic);
                        } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L840", e); }
                    });
                } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L842", e); }
                try { if (jvU3_StatusMap) jvU3_StatusMap.delete(carNum2); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L843", e); }
                return 1;
            }
            const map = {
                filter: TAG_STYLES.IS_FILTERED,
                noRes: TAG_STYLES.IS_NO_RES,
                hasDown: TAG_STYLES.IS_HAS_DOWN,
                hasWatch: TAG_STYLES.IS_HAS_WATCH,
                favorite: TAG_STYLES.IS_FAVORITE,
                waitDown: TAG_STYLES.IS_WAIT_DOWN
            };
            const tag = map[status];
            if (!tag || !tag.text) return 0;
            const settings = (typeof settingObj === "object" && settingObj) ? settingObj : {};
            try { this._paintStatusTag($box2, carNum2, tag, tag.reasonType, settings, this._roundSeq); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L857", e); }
            try {
                const st = jvStatusFromTag(tag), key = (function (x) { try { return String(jvCarCodeKey(x)); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L859", e); return String(x); } })(carNum2);
                const icon = (typeof jvStateIcon === "function") ? jvStateIcon(st) : "";
                $box2.find(".jv-link[data-jv-code], .jv-title-link[data-jv-code]").each(function () {
                    try {
                        const a = this, c = String(a.getAttribute("data-jv-code") || "");
                        if (!c || key !== String(jvCarCodeKey(c))) return;
                        if (a.getAttribute("data-jv-emby")) return;
                        a.setAttribute("data-jv-status", st);
                        if (icon) a.setAttribute("data-jv-state-icon", icon);
                        if (typeof jvMountStateIcon === "function") jvMountStateIcon(a);
                    } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L869", e); }
                });
            } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L871", e); }
            try { if (jvU3_StatusMap) jvU3_StatusMap.set(carNum2, status); } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L872", e); }
            return 1;
        } catch (e) { jvWarn("S5 catch@_jvRepaintCardStatus:L874", e); return 0; }
    }
    async bindClick() {
        let selector = this.getSelector();
        $(selector.boxSelector).on("click", ".item img", (async event => {
            event.preventDefault();
            event.stopPropagation();
            if ($(event.target).closest("div.meta-buttons").length) return;
            const $box2 = jvCardOf(event.target), {carNum: carNum2, aHref: aHref} = this.getBoxCarInfo($box2);
            let dialogOpenDetail = await storageManager.getSetting("dialogOpenDetail", YES);
            if (aHref.includes("123av")) {
                /* 2.9.16（139 M-8）：Fc2By123AvPlugin 仅在 isJavDb 注册（见文件尾 extraPlugins），其他站点 getBean 返回空，直接 .open123AvFc2Dialog 会抛 TypeError */
                const fc2av = jvPorts.pluginManager().getBean("Fc2By123AvPlugin");
                fc2av ? fc2av.open123AvFc2Dialog(carNum2, aHref) : jvWarn("Fc2By123AvPlugin 未注册，跳过 123av 弹窗", carNum2);
            } else if (dialogOpenDetail === YES) {
                utils.openPage(aHref, carNum2, !0, event);
                this.$currentImage = null;
            } else window.open(aHref);
        }));
        $(selector.boxSelector).on("click", ".item video", (async event => {
            const video = event.currentTarget;
            video.paused ? video.play().catch((e => console.error("播放失败:", e))) : video.pause();
            event.preventDefault();
            event.stopPropagation();
        }));
        $(selector.boxSelector).on("click", ".item .video-title", (async event => {
            if ($(event.target).closest('[class^="jhs-match-"]').length) return;
            const $box2 = jvCardOf(event.currentTarget), {carNum: carNum2, aHref: aHref} = this.getBoxCarInfo($box2);
            if (aHref.includes("123av")) {
                event.preventDefault();
                /* 2.9.16（139 M-8）：同上，Fc2By123AvPlugin 仅在 isJavDb 注册 */
                const fc2av = jvPorts.pluginManager().getBean("Fc2By123AvPlugin");
                fc2av ? fc2av.open123AvFc2Dialog(carNum2, aHref) : jvWarn("Fc2By123AvPlugin 未注册，跳过 123av 弹窗", carNum2);
            }
        }));
        $(selector.boxSelector).on("contextmenu", ".item img, .item video", (async event => {
            event.preventDefault();
            const $box2 = jvCardOf(event.target), {carNum: carNum2, url: url, publishTime: publishTime} = this.getBoxCarInfo($box2);
            let $actor = isJavDb ? $(".actor-section-name") : $(".avatar-box .photo-info .pb10"), actorName = "";
            $actor.length && (actorName = $actor.text().trim().split(",")[0].replace("(無碼)", ""));
            utils.q(event, `是否屏蔽番号 ${carNum2}?`, (async () => {
                setTimeout((async () => {
                    actorName || (actorName = await this.parseActressName(url));
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: url,
                        names: actorName,
                        actionType: Status_FILTER,
                        publishTime: publishTime
                    });
                    window.refresh();
                    show.ok("操作成功");
                }));
            }));
        }));
    }
    async parseActressName(url) {
        let actorName = null;
        if (await storageManager.getSetting("enableSaveActressCarInfo", NO) === YES) {
            clog.debug("鉴定补录演员信息-已启用, 开始解析详情页");
            clog.debug("开始解析演员详情页", url);
            const html = await gmHttp.get(url), $dom = utils.htmlTo$dom(html);
            isJavDb ? actorName = $dom.find(".female").prev().map(((i, el) => $(el).text())).get().join(" ") : isJavBus && (actorName = $dom.find('span[onmouseover*="star_"] a').map(((i, el) => $(el).text())).get().join(" "));
            clog.debug("解析到名称:", actorName);
        }
        return actorName;
    }
    async bindListPageHotKey() {
        this.$currentImage = null;
        /* 3.5.0-test.3（用户 m28833 方案 A，真机 T3）：悬停锚点改为「适配器声明优先」。
           旧实现硬绑 coverImgSelector，sukebei 是种子表格、整页无封面图（实测 img 全是站方分类图标），
           选择器命中 0 个 → 六态键在该站根本没有触发路径。
           现取 hotkeyHoverSelector || coverImgSelector：未声明的站点行为零变化。 */
        const hoverSel = (activeAdapter && activeAdapter.hotkeyHoverSelector) || this.getSelector().coverImgSelector;
        $(document).off(".jvListHover");
        /* mouseover/out 冒泡，委托到document；用relatedTarget排除同一封面内部移动。 */
        $(document).on("mouseover.jvListHover", hoverSel, (e => {
            if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
            this.$currentImage = $(e.currentTarget);
        })).on("mouseout.jvListHover", hoverSel, (e => {
            if (e.relatedTarget && e.currentTarget.contains(e.relatedTarget)) return;
            this.$currentImage = null;
        }));
        let settingObj = jvApplyHotkeyDefaults(await storageManager.getSetting());
        this.filterHotKey = settingObj.filterHotKey;
        this.favoriteHotKey = settingObj.favoriteHotKey;
        this.hasDownHotKey = settingObj.hasDownHotKey;
        this.hasWatchHotKey = settingObj.hasWatchHotKey;
        /* 073：列表页封面六态热键补齐 noRes / waitDown。
           旧实现只读这四项，设置面板里明明存了 noResHotKey / waitDownHotKey（用户实测 "z" / "d"），
           但实例字段恒为 undefined，封面热键对这两种状态完全无效；详情页 DetailPageButtonPlugin
           的 bindHotkey() 六项俱全，所以「详情页按钮正常、列表页封面按键没反应」。
           这里只补读取与注册，写库（_handleSingleCar 的 Status_NO_RES / Status_WAIT_DOWN 分支）、
           徽标优先级链（filter > noRes > hasDown > hasWatch > favorite > waitDown）都无需改动。 */
        this.noResHotKey = settingObj.noResHotKey;
        this.waitDownHotKey = settingObj.waitDownHotKey;
        this.enableImageHotKey = settingObj.enableImageHotKey || NO;
        this.clogHotKey = settingObj.clogHotKey;
        this.foldCategoryHotKey = settingObj.foldCategoryHotKey;
        this.showFilterItemHotKey = settingObj.showFilterItemHotKey;
        this.showFilterActorItemHotKey = settingObj.showFilterActorItemHotKey;
        this.showFilterKeywordItemHotKey = settingObj.showFilterKeywordItemHotKey;
        this.showFavoriteItemHotKey = settingObj.showFavoriteItemHotKey;
        this.showHasDownItemHotKey = settingObj.showHasDownItemHotKey;
        this.showHasWatchItemHotKey = settingObj.showHasWatchItemHotKey;
        this.showNoResourceItemHotKey = settingObj.showNoResourceItemHotKey;
        this.showWaitDownItemHotKey = settingObj.showWaitDownItemHotKey;
        this.showAllItemHotKey = settingObj.showAllItemHotKey;
        const HOTKEY_REGISTRY = {
            showFilterItemHotKey: "showFilterItem",
            showFilterActorItemHotKey: "showFilterActorItem",
            showFilterKeywordItemHotKey: "showFilterKeywordItem",
            showFavoriteItemHotKey: "showFavoriteItem",
            showHasDownItemHotKey: "showHasDownItem",
            showHasWatchItemHotKey: "showHasWatchItem",
            showNoResourceItemHotKey: "showNoResourceItem",
            showWaitDownItemHotKey: "showWaitDownItem",
            showAllItemHotKey: "showAllItem"
        }, registerToggleHotkey = (hotkeyName, settingKey) => {
            const hotkeyString = this[hotkeyName];
            hotkeyString && jvHotkeyRegister("list", hotkeyString, (async event => {
                const newVal = await storageManager.getSetting(settingKey) === YES ? NO : YES;
                await storageManager.saveSettingItem(settingKey, newVal);
                window.refresh();
            }));
        };
        for (const hotkeyName in HOTKEY_REGISTRY) if (HOTKEY_REGISTRY.hasOwnProperty(hotkeyName)) {
            registerToggleHotkey(hotkeyName, HOTKEY_REGISTRY[hotkeyName]);
        }
        /* V2.7.4（P0-C）：总开关缺省视为「开」（jvImageHotkeyOn），显式 NO 才早退。 */
        if (!jvImageHotkeyOn(settingObj)) return;
        /* 3.5.0-test.3（用户 m28833 方案 A，真机 T2 取证）：封面六态键写库成功但本卡角标不刷新。
           旧实现只有 saveCar + window.refresh() + show.ok()，而 window.refresh() 只往
           BroadcastChannel 发 {type:"refresh"}，该通道不回自身 → 本页要手动刷新才看到新角标
           （javdb/javbus 实测：HEZ-945 库内已 hasDown、卡上仍 ⏳ 待下载）。
           对照「更多工具」菜单那条路径（:20501）补一次「本卡定向重绘」，广播仍保留给其他标签页。 */
        const handleAction = async (boxInfo, status, $box2) => {
            setTimeout((async () => {
                let actorName = await this.parseActressName(boxInfo.url);
                await storageManager.saveCar({
                    carNum: boxInfo.carNum,
                    url: boxInfo.url,
                    names: actorName,
                    actionType: status,
                    publishTime: boxInfo.publishTime
                });
                try {
                    const _lpp = (jvPorts.pluginManager() && jvPorts.pluginManager().getBean) ? jvPorts.pluginManager().getBean("ListPagePlugin") : null;
                    if (_lpp && "function" == typeof _lpp._jvRepaintCardStatus) _lpp._jvRepaintCardStatus($box2, boxInfo.carNum, status);
                } catch (e) { jvWarn("S5 catch@handleAction:L1023", e); }
                window.refresh();
                show.ok("操作成功");
            }));
        }, handlers = {};
        this.filterHotKey && (handlers[this.filterHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_FILTER, $box2);
        });
        this.favoriteHotKey && (handlers[this.favoriteHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_FAVORITE, $box2);
        });
        this.hasDownHotKey && (handlers[this.hasDownHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_HAS_DOWN, $box2);
        });
        this.hasWatchHotKey && (handlers[this.hasWatchHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_HAS_WATCH, $box2);
        });
        this.noResHotKey && (handlers[this.noResHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_NO_RES, $box2);
        });
        this.waitDownHotKey && (handlers[this.waitDownHotKey] = (boxInfo, $box2) => {
            handleAction(boxInfo, Status_WAIT_DOWN, $box2);
        });
        this.clogHotKey && jvHotkeyRegister("list", this.clogHotKey, (event => {
            clog.toggleExpandCollapsed();
        }));
        this.foldCategoryHotKey && jvHotkeyRegister("list", this.foldCategoryHotKey, (event => {
            const $btn = $("#foldCategoryBtn");
            $btn.length && $btn[0].click();
        }));
        const registerImageHotkey = (key, handler) => {
            jvHotkeyRegister("list", key, (event => {
                const activeElement = document.activeElement;
                if (!("INPUT" === activeElement.tagName || "TEXTAREA" === activeElement.tagName || activeElement.isContentEditable) && this.$currentImage) {
                    const $box2 = jvCardOf(this.$currentImage), boxInfo = this.getBoxCarInfo($box2);
                    /* 3.5.0-test.3：把 $box2 一并交给 handler —— handleAction 要用它做本卡定向重绘。 */
                    handler(boxInfo, $box2);
                }
            }));
        };
        Object.entries(handlers).forEach((([key, handler]) => {
            registerImageHotkey(key, handler);
        }));
    }
    replaceHdImg(coverImgNodeList) {
        coverImgNodeList && "string" == typeof coverImgNodeList.jquery && (coverImgNodeList = coverImgNodeList.toArray());
        coverImgNodeList || (coverImgNodeList = document.querySelectorAll(this.getSelector().coverImgSelector));
        coverImgNodeList.forEach((img => {
            if (!utils.isHidden(img) && "true" !== img.dataset.hdReplaced) {
                if (isJavDb) {
                    const newSrc = img.src.replace("thumbs", "covers");
                    if (newSrc !== img.src) {
                        img.src = newSrc;
                        img.dataset.hdReplaced = "true";
                    } else {
                        /* 批A/D7（Issue 014 D7）：原死分支整段删除。删除的是「先 getBoxCarInfo
                           再拿 img.src 重算一次 newSrc2」那段 —— 源码自注「不可触发」，因为上面
                           两行已经把 thumbs 换成 covers 并置 hdReplaced。它的实际代价是：每张
                           已经是 covers 的封面，每一轮都要白跑一次 getBoxCarInfo（取标题/正则
                           解析），纯浪费。这里改成：既然无需换源（newSrc === img.src），
                           直接把 hdReplaced 置上，下一轮起连这段判断都跳过。 */
                        img.dataset.hdReplaced = "true";
                    }
                }
                if (isJavBus) {
                    const THUMB_PATH_REGEX = /\/(imgs|pics)\/(thumb|thumbs)\//, IMG_EXT_REGEX = /(\.jpg|\.jpeg|\.png)$/i, DMM_THUMB_REGEX = /ps(\.jpg|\.jpeg|\.png)$/i;
                    let newSrc = "";
                    if (THUMB_PATH_REGEX.test(img.src)) {
                        newSrc = img.src.replace(THUMB_PATH_REGEX, "/$1/cover/");
                        img.src.includes("nopic.jpg") || (newSrc = newSrc.replace(IMG_EXT_REGEX, "_b$1"));
                    } else DMM_THUMB_REGEX.test(img.src) && (newSrc = img.src.replace(DMM_THUMB_REGEX, "pl$1"));
                    if (newSrc) {
                        img.dataset.oldSrc = img.src;
                        img.src = newSrc;
                        img.dataset.hdReplaced = "true";
                    }
                }
                /* V2.7.3（用户 m02718「B4 封面换源」）：新站分支。
                   老实现只有 isJavDb / isJavBus 两条硬编码规则，T2 六站走不进来 → B4 恒空转。
                   新站图源各不相同（实测：jav321 用 dmm 的 ...ps.jpg、javranking 已是 pl.jpg 无需升级、
                   fc2db 本来就是 1024x1024 原图、fd2ppv 封面由 JS 模板注入），所以不能写死一条规则，
                   改为「站自己声明 hdCover(img) 函数，返回新 src 或空串」。未声明的站整段跳过。 */
                else if (isNewSite && activeAdapter && typeof activeAdapter.hdCover === "function") {
                    try {
                        const newSrc = activeAdapter.hdCover(img);
                        if (newSrc && newSrc !== img.src) {
                            img.dataset.oldSrc = img.src;
                            img.src = newSrc;
                            img.dataset.hdReplaced = "true";
                        }
                    } catch (e) { jvWarn("封面换源跳过", e && e.message ? e.message : e); }
                }
            }
        }));
        storageManager.getSetting("hoverBigImg", NO).then((hoverBigImg => {
            hoverBigImg === YES && (window.imageHoverPreviewObj ? window.imageHoverPreviewObj.bindEvents() : window.imageHoverPreviewObj = new ImageHoverPreview({
                selector: this.getSelector().coverImgSelector
            }));
        }));
    }
    /* 3.0.0-test.8 / A3：查翻译缓存 —— 文本键优先，旧番号键作别名（命中即懒迁移成文本键）。 */
    _jvLookupTranslate(carNum2, title) {
        const textKey = jvTrTextKey(title), codeKey = String(carNum2 == null ? "" : carNum2);
        /* 批2 A-03：按引擎分键查找 —— 先兼容旧 Google 键，再逐引擎键（命中哪个就用哪个的键回写，不串键）。 */
        const engineKeys = Object.keys(JV_TR_ENGINES).filter(function (id) { return id !== "google"; }).map(function (id) { return jvTrTextKey(title, id); });
        const aliases = [textKey].concat(engineKeys, [codeKey, codeKey.toLowerCase()]);
        for (let i = 0; i < aliases.length; i++) {
            const k = aliases[i];
            if (!k || !this.cache[k]) continue;
            const text = jvTrTextOf(this.cache[k]);
            if (!text) continue;
            const now = Date.now();
            const hitKey = i < 1 + engineKeys.length ? k : textKey;
            if (!this.cache[hitKey]) this.cache[hitKey] = { t: text, at: now, u: now };
            this.cache[hitKey].u = now;
            if (i > 0) { try { jvProfInc("trCache.migrated", 1); } catch (e) { jvWarn("S5 catch@for:L1138", e); } }
            try { jvProfInc("trCache.hit", 1); } catch (e) { jvWarn("S5 catch@for:L1139", e); }
            return text;
        }
        try { jvProfInc("trCache.miss", 1); } catch (e) { jvWarn("S5 catch@for:L1142", e); }
        return "";
    }
    _jvStoreTranslate(title, text, engineId) {
        const k = jvTrTextKey(title, engineId);
        if (!k || !text) return;
        const now = Date.now();
        this.cache[k] = { t: text, at: now, u: now, e: (engineId && JV_TR_ENGINES[engineId]) ? engineId : "google" };
        this._jvPruneTranslateCache();
        this._jvScheduleTranslatePersist();
    }
    /* A2：只在超上限时排序淘汰一次，不常驻开销。 */
    _jvPruneTranslateCache() {
        const keys = Object.keys(this.cache);
        if (keys.length <= JV_TR_MAX) return;
        const self2 = this;
        keys.sort(function (a, b) { return (Number(self2.cache[a].u) || 0) - (Number(self2.cache[b].u) || 0); });
        let removed = 0;
        for (let i = 0; i < keys.length - JV_TR_MAX; i++) { delete self2.cache[keys[i]]; removed++; }
        if (removed) { try { clog.debug("翻译缓存 LRU 淘汰 " + removed + " 条"); } catch (e) { jvWarn("S5 catch@_jvPruneTranslateCache:L1161", e); } }
    }
    /* A1：去抖 300ms 后整包落盘；期间多次写入合并成一次。 */
    _jvScheduleTranslatePersist() {
        this._jvTrDirty = true;
        if (this._jvTrTimer) return;
        const self2 = this;
        this._jvTrTimer = setTimeout(function () {
            self2._jvTrTimer = 0;
            self2._jvFlushTranslateCache();
        }, 300);
    }
    _jvFlushTranslateCache() {
        if (!this._jvTrDirty) return;
        this._jvTrDirty = false;
        try {
            localStorage.setItem("jhs_translate", JSON.stringify(this.cache));
        } catch (e) { jvWarn("S5 catch@_jvFlushTranslateCache:L1178", e);
            this._jvTrDirty = true;
        }
    }
    /* 3.2.5-test.6 / B5-1：去掉逐卡读开关。
       改前每张卡都 await 一次 storageManager.getSetting("translateTitle", YES)：getSetting 命中缓存时
       函数体本身是纯同步的（只做一次 GM 镜像版本探测），但它是 async，30 张卡就是 30 次串行微任务让出。
       真机 perCard 实测 translate=333.9ms/30 次（11.1ms/卡），同卡另外四段合计仅 13.6ms/30 次（0.45ms/卡），
       差 25 倍，代价就在这 30 次让出上。现在开关由调用方在循环外读一次后传进来；
       carInfo 也复用循环里已经算好的那份，省掉 translate 内第二次 getBoxCarInfo。
       两个新参数都省略时（logImageHeightsByRow 的调用点）行为与改前完全一致。 */
    async translate($box2, translateOn, carInfo) {
        if (translateOn === undefined) {
            if (await storageManager.getSetting("translateTitle", YES) !== YES) return;
        } else if (!translateOn) return;
        let $title = $box2.find(".video-title");
        if ($title.attr("has-translate")) return;
        const updateTitleDom = ($target, text) => {
            $target.contents().each((function() {
                3 === this.nodeType && "" !== this.textContent.trim() && (this.textContent = " " + text + " ");
            }));
            $target.attr("title", text);
            $target.attr("has-translate", "yes");
        };
        const _jvInfo = carInfo || this.getBoxCarInfo($box2);
        const carNum2 = _jvInfo.carNum;
        const title = _jvInfo.title;
        if (!title) {
            clog.warn(`数据不全,跳过翻译,番号:${carNum2},标题:${title}`);
            return;
        }
        const cachedText = this._jvLookupTranslate(carNum2, title);
        if (cachedText) { updateTitleDom($title, cachedText); return; }
        /* A3/A4：文本键未命中 → 走「在途去重 + 3 路并发」的限流翻译；落盘由 _jvStoreTranslate 去抖。 */
        jvTranslateTextLimited(title).then((result => {
            if (result && result.text) {
                updateTitleDom($title, result.text);
                this._jvStoreTranslate(title, result.text, result.engine);
            }
        })).catch((error => {
            console.error("翻译失败:", error);
        }));
    }
    async revertTranslation() {
        $(this.getSelector().itemSelector).toArray().forEach((ele => {
            let $box2 = $(ele);
            const originalContent = $box2.find(".box").attr("title") || $box2.find(".video-title").attr("title") || $box2.find("img").attr("data-title");
            let carNum2;
            isJavDb && (carNum2 = $box2.find(".video-title strong").text().trim());
            const $title = $box2.find(".video-title");
            $title.contents().each((function() {
                3 !== this.nodeType || "" === this.textContent.trim() || this.textContent.includes(carNum2) || (this.textContent = " " + originalContent + " ");
            }));
            $title.removeAttr("title");
        }));
    }
    addJumpPageControl() {
        if ($("#gemini-jump-page-control").length > 0) return;
        /* V2.7.3（用户 m02718：avbase / T2 六站勾 A9「跳页控件」）：
           老实现只认 javdb/javbus 的 Bulma 分页类（.pagination-link.is-current 判定有没有分页、
           .pagination-list 当插入锚点），新站一个类都没有 → A9 恒空转。
           新站分支改成读 adapter.selectors.nextPageSelector：「有下一页链接」即视为有分页，
           控件插在 boxSelector 容器之后，页码参数沿用 resortPageParam 的默认 "page"（与 avbase
           实测一致：/?q=XXX&page=2），只在该参数确实存在于分页链接里时才用。
           老站两条原样的分支保持不动（零回归）。 */
        const _isNewSitePage = isNewSite && activeAdapter && activeAdapter.selectors;
        if (_isNewSitePage) {
            if ($("#jv-newsite-jump-page").length > 0) return;
            const _nextSel = activeAdapter.selectors.nextPageSelector;
            const _nextA = _nextSel ? document.querySelector(_nextSel) : null;
            if (!_nextA) return;
            /* 页码参数：jvResortConfig() 是 Promise（读库），这里不能同步取，故直接用默认 "page"。
               avbase 实测就是 ?q=XXX&page=2；onejav 是 ?page=2。若日后某站不同，
               只需给 adapter 加 pageParam 字段（下方已支持覆盖）。 */
            const _pageParam = (activeAdapter.pageParam || "page");
            let _curPage = 1;
            try {
                const _u = new URL(_nextA.getAttribute("href") || _nextA.href || "", window.location.href);
                const _n = parseInt(_u.searchParams.get(_pageParam), 10);
                if (!isNaN(_n) && _n > 1) _curPage = _n - 1;
                else {
                    const _m = new RegExp("[/_-]" + _pageParam + "[/_-]?(\\d+)", "i").exec(window.location.pathname);
                    if (_m) _curPage = parseInt(_m[1], 10) || 1;
                }
            } catch (e) { jvWarn("S5 catch@if:L1262", e); _curPage = 1; }
            const $wrap = $("<div>", {
                id: "jv-newsite-jump-page",
                style: "display:flex;align-items:center;justify-content:center;gap:6px;margin:10px 0;font-size:13px;"
            });
            const $input = $("<input>", {
                type: "number", id: "jv-newsite-jump-input", placeholder: "页码", min: "1",
                value: _curPage + 1,
                style: "width:70px;height:32px;padding:0 10px;border:1px solid #d1d5db;border-radius:16px;font-size:13px;box-sizing:border-box;outline:none;transition:all 0.2s ease;"
            });
            const $btn = $("<button>", {
                type: "button",
                text: "跳转",
                style: "height:32px;padding:0 14px;border:none;border-radius:16px;background:linear-gradient(135deg,#3b82f6 0%,#2563eb 100%);color:#fff;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 2px 6px rgba(59,130,246,0.3);transition:all 0.2s ease;"
            });
            const _go = () => {
                const n = parseInt($input.val(), 10);
                if (isNaN(n) || n < 1) { $input.focus(); return; }
                const u = new URL(window.location.href);
                u.searchParams.set(_pageParam, String(n));
                window.location.href = u.toString();
            };
            $btn.on("click", _go);
            $input.on("keypress", function (e) { if (13 === e.which) { _go(); e.preventDefault(); } });
            $wrap.append($("<span>", { text: "跳到第" })).append($input).append($("<span>", { text: "页" })).append($btn);
            const $anchor = $(activeAdapter.selectors.boxSelector).last();
            if ($anchor.length) $anchor.after($wrap);
            return;
        }
        if (0 === $(".pagination-link.is-current").length) return;
        const currentPageNum = utils.getUrlParam(currentHref, "page") || 1, $input = $("<input>", {
            type: "number",
            id: "jumpPageInput",
            placeholder: "页码",
            min: "1",
            style: "width: 70px; margin-left: 10px; padding: 6px 10px; border: 1px solid #d1d5db; border-radius: 16px; font-size: 13px; outline: none; transition: all 0.2s ease;",
            value: currentPageNum + 1
        }), $button = $("<button>", {
            text: "跳转",
            style: "margin-left: 5px; padding: 6px 14px; cursor: pointer; border: none; border-radius: 16px; background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #fff; font-size: 13px; font-weight: 600; box-shadow: 0 2px 6px rgba(59,130,246,0.3); transition: all 0.2s ease;"
        }), $jumpLi = $("<li>", {
            id: "gemini-jump-page-control"
        }).append($input).append($button);
        $(".pagination-list").append($jumpLi);
        const jumpToPage = () => {
            const pageNumber = parseInt($input.val(), 10);
            if (isNaN(pageNumber) || pageNumber < 1) {
                $input.focus();
                return;
            }
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.set("page", pageNumber.toString());
            window.location.href = newUrl.toString();
        };
        $button.on("click", jumpToPage);
        $input.on("keypress", (function(e) {
            if (13 === e.which) {
                jumpToPage();
                e.preventDefault();
            }
        }));
    }
}