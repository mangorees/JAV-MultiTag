    async filterMovieList(movieList) {
        /* V3.7.0-test.18：本轮序号挂到 window 供 115 后台结果对齐（过期轮次不得覆盖新一轮的描边/写库）。 */
        jvU3_OutlineRound = this._roundSeq;
        jv115OutlineInvalidate(null);
        utils.time("累计耗费时间");
        utils.time("读取数据耗时");
        try { var _jvRd0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L242", e); }
        /* V3.0.0-test02 计时口径：把「读取数据」拆成 6 路单点 + 1 个 dispatch 总段。
           实测（005 报告）：小键事务端到端 0.2–0.6ms、car_list 2.7MB 单键 5.8ms、
           6 Set reduce 1.3ms —— 相加仍远到不了真机 125ms 的稳定下界，
           所以必须分清「哪一路慢」与「等调度等 callback 等了多久」。
           dispatch = Promise.all 整体 resolve 时刻（含 6 路并发调度与唤醒）；
           6 路各自 = 从同一 arm 起点到该路 .then 触发的耗时。
           `.then` 只包一层，不改返回语义，也不改 await 的时序。 */
        /* 3.2.5-test.15 / B 线（用户 m00324「B 线达到要求则直接启动施工」）：
           blacklist_car_list 不再进下面这轮 Promise.all 的 await。
           A 线三站实测（notes 196 §7.4）：bcl 与 dispatch 同刻完成（629.3/629.4、545.1/545.1、643.4/643.5），
           第二慢的 carList 只到 227.8–423.6ms —— bcl 是首轮唯一的尾巴，摘掉它读取段才可能进 300ms。
           读取照旧「立刻发起」，不额外增加 IDB 往返，只是首轮不等它：首轮按空演员表渲染，
           读完由本轮末尾的唤醒重跑把 ♂️/♀️ 徽标补上（复用逐卡逻辑，不复制任何判定代码）。
           carList 不能同样处理 —— getCarListRO 注释（:2150-2156）明确禁止跨 await 长期持有。 */
        let _jvBclList = null, _jvBclEarly = null, _jvBclRd0 = 0;
        try {
            const _jvBclCache = storageManager.cacheBlacklistCarList;
            if (Array.isArray(_jvBclCache)) _jvBclList = _jvBclCache;
        } catch (e) { jvWarn("S5 catch@if:L261", e); }
        /* 3.2.5-test.16 / I-1+I-2（用户「同意施工」）：bcl 改为「首轮不发起、carList 完成后错峰发起」。
           3.2.5-test.15 的 B 线只把它从 await 摘出，但仍在首轮 Promise.all 之前并发发起
           （getBlacklistCarList()），于是与 carList 的 8MB 读争抢同一 IDB 连接。
           复核方真机实测（notes 198 附录 A.1/A.2，2026-12-09）：三站 bcl 完成时刻
           719.5 / 650.8 / 723.4ms 全部晚于 dispatch 730.6 / 627.1 / 641.7ms 且同量级，
           而 carList 早已在 389.6 / 347.7 / 353.8ms 完成 —— dispatch 减去 carList 的
           341.0 / 279.4 / 263.6ms 缺口没有别的解释，就是 bcl 争抢。
           故改为：首轮完全不发起 bcl（既不 await 也不发起），等 carList 那一路 .then 触发、
           IDB 连接空出来之后才发起，把争抢窗口挪到首轮之外。
           语义不变：首轮仍按空演员表渲染，读完由轮末唤醒重跑补上（复用同一套逐卡逻辑）。 */
        const _jvRdTag = function (name, pr) {
            return pr.then(function (v) {
                try { jvProfAdd("read." + name, jvProfSpan(_jvRd0)); } catch (e) { jvWarn("S5 catch@_jvRdTag:L274", e); }
                return v;
            });
        };
        /* I-2 错峰：挂在 carList 那一路之后，首轮 Promise.all 不等它（不 return、不进数组）。 */
        const _jvBclKick = function () {
            if (null !== _jvBclList || _jvBclEarly) return;
            try { _jvBclRd0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L281", e); }
            try { _jvBclEarly = storageManager.getBlacklistCarList(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L282", e); _jvBclEarly = null; }
        };
        const [carList, filterKeywordList, blacklist, settingObj, codeRules] = await Promise.all([ _jvRdTag("carList", storageManager.getCarListRO()).then(function (v) { _jvBclKick(); return v; }), _jvRdTag("filterKeyword", storageManager.getTitleFilterKeyword()), _jvRdTag("blacklist", storageManager.getBlacklist()), _jvRdTag("setting", storageManager.getSetting()), _jvRdTag("codeRules", storageManager.getCodeFilterRules()) ]), _jvReadDone = (function () {
            /* 建集起点必须落在 reduce 真正开始的那一刻。
               旧写法把 _jvReadDone = jvProfArm() 放在与 await Promise.all(...) 同一个声明链里，
               起点与「读取」终点共用同一次 jvProfArm() 求值时机，reduce 的计时区间会把
               声明链上的微任务/GC 一并吃掉 —— 这正是「建集 201–559ms」虚高的机械来源。 */
            try { jvProfAdd("read.dispatch", jvProfSpan(_jvRd0)); jvProfInc("read.count", 1); } catch (e) { jvWarn("S5 catch@_jvBclKick:L289", e); }
            return jvProfArm();
        })(), t1 = utils.time("读取数据耗时"), carNumSets = (function (_list) {
            /* 3.0.0-test.8 / B1（172 §13.3）：6 个状态 Set 改按「库代次 + carList 引用」跨轮缓存。
               改前每轮都重扫整库并逐条 jvCarCodeKey 归一化（javdb 89.0ms / javbus 86.6ms，43k 条）；
               库没变就直接复用。失效链：任何 car_list 写入都走 jvSetItemCore（:1541）→ jvBumpListRev()
               递增 __jvListRev（:1512）；clean_cacheCarList 置空 cacheCarList 后下次读到新数组实例，引用比对即失配。
               另加 10 分钟兜底 TTL，防止绕过上面两条链的就地改写。 */
            /* 3.2.5-test.6 / B5-2：命中判定与建集实现上移到 jvCarNumSetsLookup / jvCarNumSetsBuild
               （与 jvBuildStatusSnapshot 共用同一份实现与同一份缓存）。这里只保留命中率打点。 */
            if (jvCarNumSetsLookup(_list)) {
                try { jvProfInc("filterMovieList.setsHit", 1); } catch (e) { jvWarn("S5 catch@_jvBclKick:L300", e); }
                return jvU3_CarNumSetsCache.sets;
            }
            try { jvProfInc("filterMovieList.setsMiss", 1); } catch (e) { jvWarn("S5 catch@_jvBclKick:L303", e); }
            return jvCarNumSetsFor(_list);
        })(carList);
        try { var _jvRdMs = jvProfSpan(_jvRd0); jvProfAdd("filterMovieList.readData", _jvRdMs); jvProfRec("doFilter-读取数据", _jvRdMs); jvProfAdd("filterMovieList.reduceSets", jvProfSpan(_jvReadDone)); jvProfInc("filterMovieList.rounds", 1); } catch (e) { jvWarn("S5 catch@_jvBclKick:L306", e); }
        try { var _jvAsm0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L307", e); }
        utils.time("组装数据耗时");
        /* 3.2.5-test.15 / B 线：演员映射改由 jvActorMapsFrom 构造（同一份实现，首轮与补挂轮共用）。
           缓存已就绪（补挂轮、或本次会话早前已读过）就当场建；未就绪先给空表，读完唤醒重跑再建。 */
        const _jvActorMaps = jvActorMapsFrom(blacklist, _jvBclList || []), actorCarNumToNameMap = _jvActorMaps.actorCarNumToNameMap, actressCarNumToNameMap = _jvActorMaps.actressCarNumToNameMap, t2 = utils.time("组装数据耗时"), settings = {
            showFilterItem: (null == settingObj ? void 0 : settingObj.showFilterItem) ?? NO,
            showFilterActorItem: (null == settingObj ? void 0 : settingObj.showFilterActorItem) ?? NO,
            showFilterKeywordItem: (null == settingObj ? void 0 : settingObj.showFilterKeywordItem) ?? NO,
            showCodeRuleItem: (null == settingObj ? void 0 : settingObj.showCodeRuleItem) ?? NO,
            showNoResourceItem: (null == settingObj ? void 0 : settingObj.showNoResourceItem) ?? YES,
            showFavoriteItem: (null == settingObj ? void 0 : settingObj.showFavoriteItem) ?? YES,
            showHasDownItem: (null == settingObj ? void 0 : settingObj.showHasDownItem) ?? YES,
            showHasWatchItem: (null == settingObj ? void 0 : settingObj.showHasWatchItem) ?? YES,
            showWaitDownItem: (null == settingObj ? void 0 : settingObj.showWaitDownItem) ?? YES,
            showAllItem: (null == settingObj ? void 0 : settingObj.showAllItem) ?? NO,
            /* 批2（200 §7，用户 m02396 裁定）：屏蔽态角标独立开关，默认 NO＝屏蔽态一律不画角标。
               与上面 showXxxItem 那一族语义不同：那一族管「整张卡片显不显示」，这一项只管「角标/小图标画不画」。 */
            showFilteredStateTag: (null == settingObj ? void 0 : settingObj.showFilteredStateTag) ?? NO,
            tagPosition: (null == settingObj ? void 0 : settingObj.tagPosition) || "rightTop",
            movieShowType: (null == settingObj ? void 0 : settingObj.movieShowType) || "hide"
        };
        this.currentPageFilterCount = 0;
        this.currentPageCodeRuleFilterCount = 0;
        this.currentPageNoResourceCount = 0;
        this.currentPageFavoriteCount = 0;
        this.currentPageHasDownCount = 0;
        this.currentPageHasWatchCount = 0;
        this.currentPageWaitDownCount = 0;
        this.currentPageKeywordFilterCount = 0;
        this.currentPageActorFilterCount = 0;
        this.currentPageWaitCheckCount = 0;
        this.currentPageTotalCount = 0;
        try { jvProfRec("doFilter-组装数据", jvProfSpan(_jvAsm0)); } catch (e) { jvWarn("S5 catch@_jvBclKick:L339", e); }
        try { var _jvPg0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L340", e); }
        utils.time("处理页面耗时");
        // 第二梯队 §5/§7：仅当「启用 EMBY 查重」+「高亮查重命中卡片」都开时才查重（整轮一次批量，避免每卡一次请求）
        // DISP-01 解耦：查重（链接变色 + Emby 图标）只看 embyEnable；卡片描边才看 enableEmbyHighlight
        const embyOn = !!settingObj && settingObj.embyEnable === YES;
        const embyHighlightOn = embyOn && settingObj.enableEmbyHighlight === YES;
        // 批次T：卡片描边同样受渲染门禁控制（未按 EE 不该自动跑 EMBY 查重与描边）。
        const embyPairs = (embyOn && jvRenderGateOpen()) ? [] : null;
        // §8：仅在 sukebei 站点且开关开时批量查发行日期（网络请求，循环外限流处理）
        // 批次二 T8-RELEASEDATE：原判定 `settingObj.enableReleaseDateQuery === YES` 仅认字符串 "yes"，
        // 且 `activeAdapter.id === "sukebei"` 硬编码脆弱。改为 jvCfgTruthy 兼容字符串/布尔，站点用
        // hostname 含 sukebei 或 adapter.id 双判，确保开关开启后门禁可靠为真。
        const releaseSiteOn = isNewSite && activeAdapter && (/sukebei/i.test(String(window.location.hostname || "")) || activeAdapter.id === "sukebei");
        const releaseDateOn = !!settingObj && jvCfgTruthy(settingObj.enableReleaseDateQuery) && !!releaseSiteOn;
        const releasePairs = releaseDateOn ? [] : null;
        if (releaseDateOn && !releasePairs.length) clog.log("发行日期查询已启用, 等待卡片番号收集");
        try { var _jvCardLoop0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L356", e); }
        /* 3.2.5-test.6 / B5-1：翻译开关整轮只读一次。改前 translate() 内部逐卡 await 一次
           getSetting("translateTitle")，30 张卡就是 30 次串行微任务让出（真机 333.9ms/30）。
           这里读到的布尔直接传给 translate，语义与改前一致（默认值同为 YES）。 */
        let jvTranslateOn = false;
        try { jvTranslateOn = (await storageManager.getSetting("translateTitle", YES)) === YES; } catch (e) { jvWarn("S5 catch@_jvBclKick:L361", e); jvTranslateOn = false; }
        await Promise.all(movieList.map((async ele => {
            let $box2 = $(ele);
            if (isJavBus && $box2.find(".avatar-box").length > 0) return;
            try { var _jvGbc0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L365", e); }
            const {carNum: carNum2, title: title} = this.getBoxCarInfo($box2), {filter: filter, noRes: noRes, favorite: favorite, hasDown: hasDown, hasWatch: hasWatch, waitDown: waitDown} = carNumSets, lowerCarNum = carNum2.toLowerCase(), lowerTitle = title.toLowerCase(), codeKey = jvCarCodeKey(carNum2);
            try { jvProfHit("perCard.getBoxCarInfo", _jvGbc0); } catch (e) { jvWarn("S5 catch@_jvBclKick:L367", e); }
            /* 【V2.9.17-FIX 逐卡日志降级】同上：无标题是逐卡日志，开发模式关闭时静默。 */
            lowerTitle || (jvProfDevOn() && clog.warn(`${carNum2} 无标题`));
            const isFavorite = favorite.has(codeKey), isNoRes = noRes.has(codeKey), isHasDown = hasDown.has(codeKey), isHasWatch = hasWatch.has(codeKey), isWaitDown = waitDown.has(codeKey), isFiltered = filter.has(codeKey), isFilterActorMale = actorCarNumToNameMap.has(carNum2), isFilterActorFemale = actressCarNumToNameMap.has(carNum2), isFilterActor = isFilterActorMale || isFilterActorFemale, foundKeyword = filterKeywordList.find((kw => lowerTitle.includes(kw.toLowerCase()) || lowerCarNum.startsWith(kw.toLowerCase()))), isFilterKeyword = !!foundKeyword, codeRuleHit = isCodeRuleBlocked(carNum2, codeRules), isCodeRule = codeRuleHit !== null;
            if (!isSearchPage) {
                let shouldHide = settings.showFavoriteItem === NO && isFavorite || settings.showNoResourceItem === NO && isNoRes || settings.showHasDownItem === NO && isHasDown || settings.showHasWatchItem === NO && isHasWatch || settings.showWaitDownItem === NO && isWaitDown || settings.showFilterItem === NO && isFiltered && !(isFavorite || isNoRes || isHasDown || isHasWatch || isWaitDown) || settings.showFilterActorItem === NO && isFilterActor || settings.showFilterKeywordItem === NO && isFilterKeyword || settings.showCodeRuleItem === NO && isCodeRule;
                if ($box2.attr("data-movieShowType") !== settings.movieShowType) {
                    $box2.css("border", "");
                    $box2.children().css("visibility", "");
                    $box2.removeAttr("data-hide");
                    $box2.show();
                }
                const isCurrentlyHidden = $box2.attr("data-hide") === YES;
                settings.showAllItem === YES && (shouldHide = !1);
                if (shouldHide !== isCurrentlyHidden) {
                    shouldHide ? $box2.attr("data-hide", YES) : $box2.removeAttr("data-hide");
                    if ("hide" === settings.movieShowType) shouldHide ? $box2.hide() : $box2.show(); else {
                        if ("visibility" !== settings.movieShowType) throw new Error("movieShowType值有误:" + settings.movieShowType);
                        {
                            const $content = $box2.children(), borderStyle = shouldHide ? "1px solid rgb(192 176 176)" : "none", visibilityValue = shouldHide ? "hidden" : "visible";
                            $box2.css("border", borderStyle);
                            $content.css("visibility", visibilityValue);
                        }
                    }
                    $box2.attr("data-movieShowType") !== settings.movieShowType && $box2.attr("data-movieShowType", settings.movieShowType);
                }
            }
            /* 批A/B：初值改为 null —— 「库里没有任何六态」不再借用空 text 的 tag 对象表达。 */
            let tag = null, filterReason = null;
            if (isFiltered) tag = TAG_STYLES.IS_FILTERED; else if (isNoRes) tag = TAG_STYLES.IS_NO_RES; else if (isHasDown) tag = TAG_STYLES.IS_HAS_DOWN; else if (isHasWatch) tag = TAG_STYLES.IS_HAS_WATCH; else if (isFavorite) tag = TAG_STYLES.IS_FAVORITE; else if (isWaitDown) tag = TAG_STYLES.IS_WAIT_DOWN; else if (isCodeRule) {
                tag = TAG_STYLES.IS_RULE_FILTERED;
                filterReason = codeRuleHit;
            } else if (isFilterKeyword) {
                tag = TAG_STYLES.IS_KEYWORD_FILTER;
                filterReason = foundKeyword || "未知";
            } else if (isFilterActorMale) {
                tag = TAG_STYLES.IS_ACTOR_FILTER;
                filterReason = actorCarNumToNameMap.get(carNum2) || "";
            } else if (isFilterActorFemale) {
                tag = TAG_STYLES.IS_ACTRESS_FILTER;
                filterReason = actressCarNumToNameMap.get(carNum2) || "";
            }
            /* 批A/B：tag 现在可能为 null（库里无六态）。下面两行改前直接读 tag.xxx，
               一旦 tag 为空就抛 TypeError，把整轮 doFilter 打断成「徽标不刷新」。 */
            filterReason || (filterReason = tag ? tag.reasonType : null);
            /* V3.7.0 批5 G-06（test.7）：屏蔽归因链（最小版）——被屏蔽的卡把类别 + 规则 id / 关键词 / 演员记到本地计数与明细。 */
            if (isFiltered) jvBlockReasonRecord("status", "status=filter", carNum2);
            else if (isCodeRule) jvBlockReasonRecord("codeRule", codeRuleHit, carNum2);
            else if (isFilterKeyword) jvBlockReasonRecord("keyword", foundKeyword, carNum2);
            else if (isFilterActorMale) jvBlockReasonRecord("actor", actorCarNumToNameMap.get(carNum2) || carNum2, carNum2);
            else if (isFilterActorFemale) jvBlockReasonRecord("actor", actressCarNumToNameMap.get(carNum2) || carNum2, carNum2);
            /* 计数口径不变：每张卡恰好落进一个计数器。无六态的卡仍计入「待鉴定」，
               与改前 IS_WAIT_CHECK 的 isCounted/countKey 完全等价。 */
            tag ? (tag.isCounted && this[tag.countKey]++) : this.currentPageWaitCheckCount++;
            this.currentPageTotalCount++;
            /* 徽标绘制统一走 _paintStatusTag（幂等）：逐卡循环与轮末自愈扫描共用同一份实现，
               避免两处 tagHtml 分叉。该调用内部已包含「三者一致就不动 DOM」的幂等守卫。 */
            try { var _jvPt0 = jvProfArm(), _jvIj0 = jvProfArm(), _jvAc0 = jvProfArm(), _jvTr0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@_jvBclKick:L424", e); }
            this._paintStatusTag($box2, carNum2, tag, filterReason, settings, this._roundSeq);
            try { jvProfHit("perCard.paintTag", _jvPt0); } catch (e) { jvWarn("S5 catch@_jvBclKick:L426", e); }
            jvU3_GetCarInfo = jvU3_GetCarInfo || this.getBoxCarInfo.bind(this);
            jvInjectCard($box2, carNum2, jvStatusFromTag(tag));
            try { jvProfHit("perCard.injectCard", _jvIj0); } catch (e) { jvWarn("S5 catch@_jvBclKick:L429", e); }
            jvAttachCardCover($box2[0], carNum2, settingObj);
            try { jvProfHit("perCard.attachCover", _jvAc0); } catch (e) { jvWarn("S5 catch@_jvBclKick:L431", e); }
            // §5/§7：收集本卡 {卡片元素, 番号}，循环外统一按番号查 EMBY 后描边（不阻塞页面渲染）
            if (embyPairs && carNum2) embyPairs.push({ el: $box2[0], code: carNum2 });
            // §8：收集本卡供循环外批量查发行日期
            if (releasePairs && carNum2) releasePairs.push({ el: $box2[0], code: carNum2 });
            /* 3.2.5-test.6 / B5-1：传入整轮开关与循环里已算好的 carInfo，
               translate 内部不再 await，也不再重复调一次 getBoxCarInfo。 */
            await this.translate($box2, jvTranslateOn, { carNum: carNum2, title: title });
            try { jvProfHit("perCard.translate", _jvTr0); } catch (e) { jvWarn("S5 catch@_jvBclKick:L439", e); }
        })));
        try { jvProfAdd("filterMovieList.cardLoop", jvProfSpan(_jvCardLoop0)); } catch (e) { jvWarn("S5 catch@_jvBclKick:L441", e); }
        // §5/§7：批量查重（限流）→ 命中集合 → 统一高亮；EMBY 不可用（任一 null）整轮跳过，不动任何卡片
        /* F-16（2026-12-05 真机）：原来本段后的 jvProfRec 无条件执行，没进批处理（embyPairs 为空）时
           也写一行「doFilter-EMBY查重 0ms 请求0个」，导出耗时看起来像「查了但没发请求」。改成
           只有批处理真的跑过（_jvEm0 被 jvProfArm 置值）才记账。 */
        try { var _jvEm0 = null; } catch (e) { jvWarn("S5 catch@_jvBclKick:L446", e); }
        if (embyPairs && embyPairs.length) {
            try { _jvEm0 = jvProfArm(); var _jvEmN = 0; } catch (e) { jvWarn("S5 catch@if:L448", e); }
            try {
                /* 072③(a)：原来直接拿 embyPairs.map(p => p.code) 去查，同页重复番号（胶囊与标题
                   链接共用一个 carNum2、翻页后重复卡）会重复入队，重复度直接变成重复请求数。
                   这里先按 jvCarCodeKey 归一去重再查，最后用 Map 回填到 embyPairs 的下标位，
                   保证下面 results[i] ↔ embyPairs[i] 的一一对应关系不变（描边/绿菱形靠它配对）。 */
                const codes = embyPairs.map((p => p.code));
                const _uniqCodes = [], _codeMap = Object.create(null);
                for (let _i = 0; _i < codes.length; _i++) {
                    let _k = "";
                    try { _k = String((window.__JV_MT__ && window.__JV_MT__.carCode) && (window.__JV_MT__ && window.__JV_MT__.carCode).key ? (window.__JV_MT__ && window.__JV_MT__.carCode).key(codes[_i]) : codes[_i]); } catch (e) { jvWarn("S5 catch@if:L458", e); _k = String(codes[_i]); }
                    if (_codeMap[_k] !== undefined) continue;
                    _codeMap[_k] = _uniqCodes.length;
                    _uniqCodes.push(codes[_i]);
                }
                const limit = Math.max(1, parseInt(settingObj.checkConcurrencyCount, 10) || 2);
                // DISP-01：一次请求同时拿到「是否命中」和「命中条目播放信息」，避免重复查两遍。
                const _uniqResults = await jvMapLimit(_uniqCodes, limit, ((code => jvCheckEmbyItem(code, settingObj))));
                try { jvProfInc("filterMovieList.embyN", _uniqCodes.length); _jvEmN = _uniqCodes.length; } catch (e) { jvWarn("S5 catch@if:L466", e); }
                const results = codes.map((function (c, idx) {
                    let _k = "";
                    try { _k = String((window.__JV_MT__ && window.__JV_MT__.carCode) && (window.__JV_MT__ && window.__JV_MT__.carCode).key ? (window.__JV_MT__ && window.__JV_MT__.carCode).key(c) : c); } catch (e) { jvWarn("S5 catch@if:L469", e); _k = String(c); }
                    return _uniqResults[_codeMap[_k]];
                }));
                const embyUnavailable = results.some((r => r === undefined));
                const hitSet = embyUnavailable ? null : new Set(results.reduce(((acc, r, i) => {
                    if (r && (window.__JV_MT__ && window.__JV_MT__.carCode) && (window.__JV_MT__ && window.__JV_MT__.carCode).key) acc.push((window.__JV_MT__ && window.__JV_MT__.carCode).key(codes[i]));
                    return acc;
                }), []));
                const outlineStyle = settingObj.emphasisOutlineStyle || "2px solid red";
                const reverse = settingObj.reverseEmphasis === YES;
                // 批次T：命中集合算完后再次确认门禁，避免「收集时已解锁、描边时才关闭」的竞态。
                /* V3.7.0-test.18 并集描边：Emby 命中集挂 window 态供 115 后台结果并入；
                   115 开启且插件在场时本轮描边延后 → 由 jv115ApplyUnionOutline 用（Emby ∪ 115）只调一次 jvApplyHighlight；
                   115 关闭/插件不在 → 此处照旧立即描边（Emby 行为不变）。 */
                let _p115Defer = false;
                try {
                    const _pm115 = jvPorts.pluginManager() ? jvPorts.pluginManager().getBean("WangPan115MatchPlugin") : null;
                    _p115Defer = !!(settingObj.enable115Match === YES && _pm115 && typeof _pm115.matchMovieList === "function");
                } catch (eD) { jvWarn("S5 catch@if:L487", eD); _p115Defer = false; }
                jvU3_EmbyOutlineState = { round: this._roundSeq, hitSet: hitSet, unavailable: !!embyUnavailable, deferred: _p115Defer, pairs: embyPairs };
                if (_p115Defer) {
                    jv115StatBump("embyOutlineDeferred", 1);
                } else {
                    /* F-5/F-6：Emby 即时描边同样走 jvOutlineInvoke 计数 outlineRuns，开关口径与 EE/并集统一。 */
                    const r = jvOutlineInvoke(embyPairs, hitSet, outlineStyle, reverse, jvOutlineEnabled(settingObj), embyUnavailable);
                    r.outlined && clog.log(`EMBY 查重高亮 ${r.outlined} 张卡片`);
                }
                // DISP-01：命中卡片上的番号链接 → 专属色 + 可点 Emby 播放图标（与描边互不干扰）。
                // 批次R：该标记同样受渲染门禁控制（未按 EE 不出彩色/图标），描边仍是独立开关。
                if (!embyUnavailable && jvRenderGateOpen()) {
                    const embyCfg = jvLinkCfg();
                    let marked = 0;
                    const hitCodes = [], hitItems = [];
                    for (let i = 0; i < embyPairs.length; i++) {
                        const item = results[i];
                        if (!item) continue;
                        const p = embyPairs[i];
                        /* 批 1-3/1-4（058 §1.2 条款5①/条款2）：胶囊默认关后命中要落在番号本体上，
                           故胶囊与标题链接一起打绿菱形，六态牌子同步写成「已下载」。 */
                        const sel = p && p.el ? ".jv-link[data-jv-code], .jv-title-link[data-jv-code]" : null;
                        const hits = sel ? Array.prototype.slice.call(p.el.querySelectorAll(sel)) : [];
                        for (let k = 0; k < hits.length; k++) {
                            if (jvEmbyMark(hits[k], item, embyCfg)) marked++;
                            if (typeof jvForceDownloadedIcon === "function") jvForceDownloadedIcon(hits[k]);
                        }
                        hitCodes.push(p.code);
                        hitItems.push(item);
                    }
                    marked && clog.log(`EMBY 命中标记 ${marked} 条链接`);
                    /* 批 1-3 六态联动②（058 §1.2 条款5②）：命中番号真写「已下载」进本机库（一次广播）。 */
                    if (hitCodes.length && typeof jvMarkEmbyHitsAsHasDown === "function") {
                        try {
                            const wrote = await jvMarkEmbyHitsAsHasDown(hitCodes, hitItems, (function (c, it) {
                                return (it && it.url) || (((window.location && window.location.origin) || "") + "/search?q=" + encodeURIComponent(c));
                            }));
                            if (wrote) jv115HasDownMark(hitCodes);
                            wrote && clog.log(`六态联动②：${wrote} 个命中番号已写为已下载`);
                        } catch (e) { try { jvWarn("EMBY 列表命中写已下载跳过", e && e.message ? e.message : e); } catch (e2) { jvWarn("S5 catch@if:L526", e2); } }
                    }
                }
            } catch (e) {
                jvWarn("EMBY 查重高亮跳过", e && e.message ? e.message : e);
            }
        }
        if (_jvEm0) { try { var _jvEmMs = jvProfSpan(_jvEm0); jvProfAdd("filterMovieList.embyCheck", _jvEmMs); jvProfRec("doFilter-EMBY查重", _jvEmMs, "请求" + (_jvEmN || 0) + "个"); } catch (e) { jvWarn("S5 catch@if:L533", e); } }
        // §8：发行日期批量查询（限流）+ 渲染；网络异常静默跳过，不影响卡片
        if (releasePairs && releasePairs.length) {
            try {
                const limit = Math.max(1, parseInt(settingObj.checkConcurrencyCount, 10) || 2);
                await jvMapLimit(releasePairs, limit, (p => jvRenderReleaseDate(p.el, p.code)));
            } catch (e) {
                jvWarn("发行日期查询跳过", e && e.message ? e.message : e);
            }
        }
        /* 轮末「只增不减」自愈扫描（用户 m01846/m01483/m02002 的最终收口）：
           真机取证发现徽标归零并不总由本函数的逐卡逻辑造成 —— refresh 广播引发的那一轮里
           一条 remove 记录都没有，页面上 22 个徽标却全没了（并发轮次互相踩踏容器）。
           这里在轮末按同一份 carNumSets 复扫全页卡片：库里有状态、卡上却没有 .status-tag 的，
           补画一个。本扫描只增不减，不会删任何东西，因此与逐卡逻辑正交、可反复执行。
           只覆盖六个状态集合（filter/noRes/favorite/hasDown/hasWatch/waitDown）；
           规则屏蔽/关键词/演员这几类需要额外数据源，留给逐卡逻辑，扫描不碰它们。 */
        /* 3.2.5-test.15 / B 线：首轮没等到 blacklist_car_list。读完唤醒一次重跑，
           用同一套逐卡逻辑把演员徽标 / 隐藏判定 / 计数全部补齐。
           doFilter 的单飞闸会把这次唤醒折成「本轮结束后补跑一轮」，天然避开并发写 DOM。 */
        /* 唤醒次数上限 3：读取持续失败时不能无限重排 doFilter（每轮都会再发起一次延后读）。 */
        if (_jvBclEarly && !this._jvActorWakePending && (this._jvActorWakeTries || 0) < 3) {
            const _jvSelf = this;
            this._jvActorWakePending = true;
            this._jvActorWakeTries = (this._jvActorWakeTries || 0) + 1;
            try {
                _jvBclEarly.then(function () {
                    try { jvProfAdd("read.blacklistCarList", jvProfSpan(_jvBclRd0)); } catch (e) { jvWarn("S5 catch@if:L560", e); }
                    _jvSelf._jvActorWakePending = false;
                    /* 3.2.5-test.16 / I-3（用户「同意施工」）：读取成功后把唤醒计数清零。
                       test.15 的 _jvActorWakeTries 只增不清，3 次之后该页面内永久不再唤醒 ——
                       之后任何 bcl 变更都不会再补挂演员徽标，必须刷新页面才恢复。
                       上限 3 的本意是「读取持续失败时不能无限重排 doFilter」，那只该约束失败重试，
                       不该连成功路径一起计数。故成功即清零，失败才累加（见下分支）。 */
                    _jvSelf._jvActorWakeTries = 0;
                    try { _jvSelf.doFilter(true); } catch (e) { jvWarn("S5 catch@if:L568", e); }
                }, function (err) {
                    _jvSelf._jvActorWakePending = false;
                    try { clog.warn("演员黑名单延后读取失败，本轮按空表渲染：" + (err && err.message ? err.message : err)); } catch (e) { jvWarn("S5 catch@if:L571", e); }
                });
            } catch (e) { jvWarn("S5 catch@if:L573", e); this._jvActorWakePending = false; }
        }
        let _healed = 0;
        try {
            $(this.getSelector().itemSelector).each((i, ele) => {
                const $c = $(ele);
                if ($c.find(".status-tag").length > 0) return;
                const {carNum: _cn} = this.getBoxCarInfo($c);
                if (!_cn) return;
                const _low = jvCarCodeKey(_cn);
                let _tag = null;
                if (carNumSets.filter.has(_low)) _tag = TAG_STYLES.IS_FILTERED;
                else if (carNumSets.noRes.has(_low)) _tag = TAG_STYLES.IS_NO_RES;
                else if (carNumSets.hasDown.has(_low)) _tag = TAG_STYLES.IS_HAS_DOWN;
                else if (carNumSets.hasWatch.has(_low)) _tag = TAG_STYLES.IS_HAS_WATCH;
                else if (carNumSets.favorite.has(_low)) _tag = TAG_STYLES.IS_FAVORITE;
                else if (carNumSets.waitDown.has(_low)) _tag = TAG_STYLES.IS_WAIT_DOWN;
                if (!_tag || !_tag.text) return;
                this._paintStatusTag($c, _cn, _tag, _tag.reasonType, settings, this._roundSeq);
                _healed++;
            });
        } catch (e) { jvWarn("S5 catch@if:L594", e); }
        _healed && clog.log(`徽标自愈补画 ${_healed} 张`);
        /* P-3：这一段在口径上是「处理页面」总耗时，本身就包含逐卡循环 + EMBY 查重 + 徽标自愈，
           与 filterMovieList 的 cardLoop / embyCheck 是包含关系（不可相加），故名字里明示。 */
        try { jvProfRec("doFilter-处理页面(含逐卡+EMBY)", jvProfSpan(_jvPg0)); } catch (e) { jvWarn("S5 catch@if:L598", e); }
        const t3 = utils.time("处理页面耗时"), t4 = utils.time("累计耗费时间");
        $("#waitDownBtn span").text(`打开已收藏 (${carNumSets.favorite.size})`);
        clog.log(`
            <table class="countTable" style='border-collapse: collapse; width: 100%'>
                <tr>
                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t1}</td>
                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t2}</td>
                </tr>
                
                <tr>
                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t3}</td>
                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t4}</td>
                </tr>
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>
                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>
                </tr>
                
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽单番号</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageFilterCount}</strong></td>
                     <td style='padding: 3px; border: 1px solid #ccc;'>收藏</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageFavoriteCount}</strong></td>
                </tr>
                
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽演员</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageActorFilterCount}</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'>已下载</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageHasDownCount}</strong></td>
                </tr>
                
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽关键词</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageKeywordFilterCount}</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'>已观看</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageHasWatchCount}</strong></td>
                </tr>
                
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>待鉴定</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageWaitCheckCount}</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'>暂无资源</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageNoResourceCount}</strong></td>
                </tr>
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>待下载</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageWaitDownCount}</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'></td>
                </tr>
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'>规则屏蔽</td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageCodeRuleFilterCount}</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'></td>
                </tr>
        
                <tr>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>总数</strong></td>
                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageTotalCount}</strong></td>
                </tr>
            </table>
        `);
    }
