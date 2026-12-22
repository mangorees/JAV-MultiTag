class DetailPageButtonPlugin extends BasePlugin {
    getName() {
        return "DetailPageButtonPlugin";
    }
    constructor() {
        super();
        this.answerCount = 1;
    }
    async handle() {
        let settingObj = jvApplyHotkeyDefaults(await storageManager.getSetting());
        this.filterHotKey = settingObj.filterHotKey;
        this.noResHotKey = settingObj.noResHotKey;
        this.favoriteHotKey = settingObj.favoriteHotKey;
        this.hasDownHotKey = settingObj.hasDownHotKey;
        this.hasWatchHotKey = settingObj.hasWatchHotKey;
        this.waitDownHotKey = settingObj.waitDownHotKey;
        this.speedVideoHotKey = settingObj.speedVideoHotKey;
        this.bindHotkey().then();
        /* V2.9.0（098 §5.3）：站点动作四键的唯一注册点在这里 —— 详情页与列表页共用同一批键，
           回调内部按 window.isDetailPage 分支，列表页分支靠悬停卡取目标。
           放在 handle() 里而不是 handle 外，是为了复用 settingObj 与 jvRebindHotkeys 的重绑链路。 */
        try { jvActBindHotkeys(settingObj); } catch (e) { try { jvLog("warn", ["站点动作热键挂载失败", e]); } catch (e2) { jvWarn("S5 catch@constructor:L22", e2); } }
        this.hideVideoControls();
        window.isDetailPage && this.createMenuBtn();
    }
    async createMenuBtn() {
        try { var _jvDpm0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@constructor:L27", e); }
        /* P0-1 UI 评审：重新设计按钮组 - 胶囊式彩色按钮，圆润现代风格 */
        const pageInfo = this.getPageInfo(), carNum2 = pageInfo.carNum, buttonsHtml = '\n            <div style="margin: 12px auto; display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap;gap: 16px;">\n                <div style="display: flex; gap: 8px; flex-wrap:wrap;">\n                    <a id="filterBtn" class="menu-btn" style="min-width: 70px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(239,68,68,0.3); transition: all 0.2s ease;">\n                        <span>🚫 屏蔽</span>\n                    </a>\n                    <a id="favoriteBtn" class="menu-btn" style="min-width: 70px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(59,130,246,0.3); transition: all 0.2s ease;">\n                        <span>⭐ 收藏</span>\n                    </a>\n                    <a id="hasDownBtn" class="menu-btn" style="min-width: 80px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(16,185,129,0.3); transition: all 0.2s ease;">\n                        <span>📥️ 已下载</span>\n                    </a>\n                    <a id="hasWatchBtn" class="menu-btn" style="min-width: 80px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(245,158,11,0.3); transition: all 0.2s ease;">\n                        <span>🎬 已观看</span>\n                    </a>\n                    <a id="waitDownBtn2" class="menu-btn" style="min-width: 80px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(139,92,246,0.3); transition: all 0.2s ease;">\n                        <span>⏳ 待下载</span>\n                    </a>\n                    <a id="noResBtn" class="menu-btn" style="min-width: 90px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(107,114,128,0.3); transition: all 0.2s ease;">\n                        <span>🔎 暂无资源</span>\n                    </a>\n                </div>\n        \n                <div style="display: flex; gap: 8px; flex-wrap:wrap;">\n                    <a id="enable-magnets-filter" class="menu-btn" style="min-width: 90px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #eab308 0%, #ca8a04 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(234,179,8,0.3); transition: all 0.2s ease;">\n                        <span id="magnets-span">关闭磁力过滤</span>\n                    </a>\n                    <a id="magnetSearchBtn" class="menu-btn" style="min-width: 90px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(249,115,22,0.3); transition: all 0.2s ease;">\n                        <span>磁力搜索</span>\n                    </a>\n                    <a id="xunLeiSubtitleBtn" class="menu-btn" style="min-width: 100px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #06b6d4 0%, #0891b2 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(6,182,212,0.3); transition: all 0.2s ease;">\n                        <span>字幕 (迅雷)</span>\n                    </a>\n                    <a id="search-subtitle-btn" class="menu-btn" style="min-width: 110px; height: 32px; line-height: 32px; padding: 0 14px; background: linear-gradient(135deg, #84cc16 0%, #65a30d 100%); color: #fff; text-align: center; font-size: 13px; font-weight: 600; border-radius: 16px; box-shadow: 0 2px 8px rgba(132,204,22,0.3); transition: all 0.2s ease;">\n                        <span>字幕 (SubTitleCat)</span>\n                    </a>\n                </div>\n            </div>\n        ';
        /* V3.6 D-1：`.tabs` 在 javdb 详情页也可能是多元素，`.after()` 同样会逐元素插入导致按钮重复；
           改走 jvPageTabAnchor 取单个、且排除弹层内的候选。 */
        isJavDb && jvPageTabAnchor(".tabs", false).after(buttonsHtml);
        isJavBus && $("#mag-submit-show").before(buttonsHtml);
        if (isNewSite) {
            var $anchor = (activeAdapter.detailBtnAnchor && $(activeAdapter.detailBtnAnchor).first()) || $();
            if (!$anchor.length) $anchor = $("h1, h2").first();
            if ($anchor.length) $anchor.after(buttonsHtml);
        }
        try {
            jvU3_DetailCarNum = carNum2;
            if (!jvRenderGateOpen()) throw new Error("jv-render-gate");
            const jvDetailStatus = jvU3_StatusMap && jvU3_StatusMap.get(carNum2);
            /* 批 1-4（058 §1.2 条款2）：胶囊默认关，仅开关打开或本体无番号文本时补胶囊。 */
            const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule);
            let detailTitleA = null;
            try { detailTitleA = jvTitleLinkInject(($("h1, h2.title, h2").first()[0]) || document.body, carNum2); } catch (e) { jvWarn("S5 catch@if:L46", e); }
            let jvDetailLink = null;
            if (wantCapsule || !detailTitleA) {
                jvDetailLink = jvCreateLink(carNum2, jvDetailStatus || "");
                if (jvDetailLink) {
                    $(jvDetailLink).insertAfter($("#noResBtn"));
                    if (typeof jvMountStateIcon === "function") jvMountStateIcon(jvDetailLink);
                }
            }
            // DISP-01：详情页番号同样做一次 EMBY 命中检查，命中则变色 + 加可点播放图标。
            if (carNum2 && (jvDetailLink || detailTitleA)) {
                Promise.resolve().then(async function () {
                    try {
                        const so = await storageManager.getSetting();
                        if (!so || so.embyEnable !== YES) return;
                        const item = await jvCheckEmbyItem(carNum2, so);
                        if (!item) return;
                        const dCfg = jvLinkCfg();
                        if (jvDetailLink) jvEmbyMark(jvDetailLink, item, dCfg);
                        /* 批 1-3（058 §1.2 条款5 ①/②）：绿菱形与六态牌子并排，六态真写成「已下载」并落库。 */
                        if (detailTitleA) {
                            jvEmbyMark(detailTitleA, item, dCfg);
                            if (typeof jvForceDownloadedIcon === "function") jvForceDownloadedIcon(detailTitleA);
                        }
                        if (typeof jvMarkEmbyHitsAsHasDown === "function") {
                            jvMarkEmbyHitsAsHasDown([carNum2], [item], function () { return item.url || ""; });
                        }
                    } catch (eP) { try { jvWarn("详情页 115/EMBY 补标跳过", eP && eP.message ? eP.message : eP); } catch (eP2) { jvWarn("S5 catch@if:L73", eP2); } }
                });
            }
        } catch (e) { try { jvWarn("详情页按钮区渲染跳过", e && e.message ? e.message : e); } catch (e2) { jvWarn("S5 catch@if:L76", e2); } }
        $("#favoriteBtn").on("click", (() => this.favoriteOne()));
        $("#filterBtn").on("click", (event => this.filterOne(event)));
        $("#hasDownBtn").on("click", (async () => this.hasDownOne()));
        $("#hasWatchBtn").on("click", (async () => this.hasWatchOne()));
        $("#waitDownBtn2").on("click", (async () => this.waitDownOne()));
        $("#noResBtn").on("click", (async () => this.noResOne()));
        $("#magnetSearchBtn").on("click", (() => {
            /* V3.5.0：弹层实现搬到 jvOpenMagnetLayer，三站共用一份；这里只透传番号。 */
            jvOpenMagnetLayer(pageInfo.carNum);
        }));
        const highlightMagnetPlugin = isNewSite ? null : jvPorts.pluginManager().getBean("HighlightMagnetPlugin"), enableMagnetsFilter = await storageManager.getSetting("enableMagnetsFilter", YES);
        $("#magnets-span").text(enableMagnetsFilter === YES ? "关闭磁力过滤" : "开启磁力过滤");
        highlightMagnetPlugin && enableMagnetsFilter === YES && highlightMagnetPlugin.doFilterMagnet();
        $("#enable-magnets-filter").on("click", (event => {
            let $span = $("#magnets-span");
            if ("关闭磁力过滤" === $span.text()) {
                highlightMagnetPlugin && highlightMagnetPlugin.showAll();
                $span.text("开启磁力过滤");
                storageManager.saveSettingItem("enableMagnetsFilter", NO);
            } else {
                highlightMagnetPlugin && highlightMagnetPlugin.doFilterMagnet();
                $span.text("关闭磁力过滤");
                storageManager.saveSettingItem("enableMagnetsFilter", YES);
            }
        }));
        /* F-11 / U-7 #9：注释与实现迁入 entry.js 公共层 jvOpenSubtitleCatSearch（与 Fc2By123AvPlugin 同一份）。 */
        $("#search-subtitle-btn").on("click", (event => {
            const _t = (typeof jvSearchTerms === "function") ? jvSearchTerms(carNum2) : [];
            jvOpenSubtitleCatSearch(carNum2, event, _t);
        }));
        $("#xunLeiSubtitleBtn").on("click", (() => this.searchXunLeiSubtitle(carNum2)));
        this.showStatus(carNum2).then();
        try { jvProfRec("详情页挂载", jvProfSpan(_jvDpm0)); } catch (e) { jvWarn("S5 catch@if:L112", e); }
    }
    async showStatus(carNum2) {
        const btns = {
            [Status_FILTER]: $("#filterBtn"),
            [Status_NO_RES]: $("#noResBtn"),
            [Status_FAVORITE]: $("#favoriteBtn"),
            [Status_HAS_DOWN]: $("#hasDownBtn"),
            [Status_HAS_WATCH]: $("#hasWatchBtn"),
            [Status_WAIT_DOWN]: $("#waitDownBtn2")
        }, hotKeyDisplay = hotKey => hotKey ? `(${hotKey})` : "";
        btns[Status_FILTER].find("span").text(`🚫 屏蔽 ${hotKeyDisplay(this.filterHotKey)}`);
        btns[Status_NO_RES].find("span").text(`🔎 暂无资源 ${hotKeyDisplay(this.noResHotKey)}`);
        btns[Status_FAVORITE].find("span").text(`⭐ 收藏 ${hotKeyDisplay(this.favoriteHotKey)}`);
        btns[Status_HAS_DOWN].find("span").text(`📥️ 已下载 ${hotKeyDisplay(this.hasDownHotKey)}`);
        btns[Status_HAS_WATCH].find("span").text(`🎬 已观看 ${hotKeyDisplay(this.hasWatchHotKey)}`);
        btns[Status_WAIT_DOWN].find("span").text(`⏳ 待下载 ${hotKeyDisplay(this.waitDownHotKey)}`);
        const car = await storageManager.getCarFast(carNum2), allBtns = Object.values(btns);
        try { jvTitleStateApply(carNum2, car && car.status ? car.status : ""); } catch (eTs) { jvWarn("S5 catch@if:L130", eTs); }
        car && car.status ? allBtns.forEach(($b => {
            const isMatch = btns[car.status] && btns[car.status][0] === $b[0];
            $b.css({
                opacity: isMatch ? "1" : "0.35",
                filter: isMatch ? "brightness(1.2)" : "grayscale(0.6)"
            });
            if (isMatch) {
                const textMap = {
                    [Status_FILTER]: "🚫 已屏蔽",
                    [Status_NO_RES]: "🔎 已标记暂无资源",
                    [Status_FAVORITE]: "⭐ 已收藏",
                    [Status_HAS_DOWN]: "📥️ 已标记下载",
                    [Status_HAS_WATCH]: "🎬 已标记观看",
                    [Status_WAIT_DOWN]: "⏳ 已标记待下载"
                }, keys = {
                    [Status_FILTER]: this.filterHotKey,
                    [Status_NO_RES]: this.noResHotKey,
                    [Status_FAVORITE]: this.favoriteHotKey,
                    [Status_HAS_DOWN]: this.hasDownHotKey,
                    [Status_HAS_WATCH]: this.hasWatchHotKey,
                    [Status_WAIT_DOWN]: this.waitDownHotKey
                };
                $b.find("span").text(`${textMap[car.status]} ${hotKeyDisplay(keys[car.status])}`);
            }
        })) : allBtns.forEach(($b => $b.css({
            opacity: "1",
            filter: "none"
        })));
    }
    async favoriteOne() {
        try { var _jvSt0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L161", e); }
        let pageInfo = this.getPageInfo();
        await this.jvSaveSixStatus(pageInfo.carNum, pageInfo.url, pageInfo.actress, pageInfo.publishTime, Status_FAVORITE);
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
        try { jvProfRec("六态-收藏", jvProfSpan(_jvSt0)); } catch (e) { jvWarn("S5 catch@if:L167", e); }
    }
    async hasDownOne() {
        try { var _jvSt1 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L170", e); }
        let pageInfo = this.getPageInfo();
        await this.jvSaveSixStatus(pageInfo.carNum, pageInfo.url, pageInfo.actress, pageInfo.publishTime, Status_HAS_DOWN);
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
        try { jvProfRec("六态-已下载", jvProfSpan(_jvSt1)); } catch (e) { jvWarn("S5 catch@if:L176", e); }
    }
    async hasWatchOne() {
        try { var _jvSt2 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L179", e); }
        let pageInfo = this.getPageInfo();
        await this.jvSaveSixStatus(pageInfo.carNum, pageInfo.url, pageInfo.actress, pageInfo.publishTime, Status_HAS_WATCH);
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
        try { jvProfRec("六态-已观看", jvProfSpan(_jvSt2)); } catch (e) { jvWarn("S5 catch@if:L185", e); }
    }
    async noResOne() {
        try { var _jvSt3 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L188", e); }
        let pageInfo = this.getPageInfo();
        await this.jvSaveSixStatus(pageInfo.carNum, pageInfo.url, pageInfo.actress, pageInfo.publishTime, Status_NO_RES);
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
        try { jvProfRec("六态-暂无资源", jvProfSpan(_jvSt3)); } catch (e) { jvWarn("S5 catch@if:L194", e); }
    }
    async waitDownOne() {
        try { var _jvSt4 = jvProfArm(); } catch (e) { jvWarn("S5 catch@if:L197", e); }
        let pageInfo = this.getPageInfo();
        await this.jvSaveSixStatus(pageInfo.carNum, pageInfo.url, pageInfo.actress, pageInfo.publishTime, Status_WAIT_DOWN);
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
        try { jvProfRec("六态-待下载", jvProfSpan(_jvSt4)); } catch (e) { jvWarn("S5 catch@if:L203", e); }
    }
    async searchXunLeiSubtitle(carNum2) {
        let loadObj = loading();
        /* F-11（063 §四）：原实现是 `name=${carNum2}`，既没 encodeURIComponent，也只发一种书写形态。
           迅雷按 name 模糊匹配，站点发片常用完整前缀形态（300MIUM-1410），本地库多为裸形态
           （MIUM-1410），只发一种会漏。这里按 jvSearchTerms 的候选顺序依次试，首个有数据即停。
           注：api-shoulei-ssl.xunlei.com 在本机不可达（fetch failed），故此改法只保证静态可验证，
           线上命中率未实测 —— 与 063 §四 的记录口径一致。 */
        const _terms = (typeof jvSearchTerms === "function") ? jvSearchTerms(carNum2) : [];
        const _list = _terms.length ? _terms : [ String(carNum2 == null ? "" : carNum2) ];
        let res = null, _lastErr = null;
        for (let _i = 0; _i < _list.length; _i++) {
            try {
                const _r = await gmHttp.get(`https://api-shoulei-ssl.xunlei.com/oracle/subtitle?gcid=&cid=&name=${encodeURIComponent(_list[_i])}`);
                if (_r) res = _r;
                if (_r && _r.data && 0 !== _r.data.length) break;
            } catch (e) { jvWarn("S5 catch@for:L220", e); _lastErr = e; }
        }
        try {
            if (!res) throw (_lastErr || new Error("迅雷字幕查询失败"));
            let dataList = res.data;
            dataList && 0 !== dataList.length ? layer.open({
                type: 1,
                title: "迅雷字幕",
                content: '\n                    <div style="height: 100%;overflow:hidden;"> \n                        <div id="xunlei-table-container" style="height: 100%;padding-bottom: 20px"></div>\n                    </div>\n                ',
                scrollbar: !1,
                area: utils.getResponsiveArea([ "60%", "70%" ]),
                anim: -1,
                success: async (layero, index) => {
                    if (!(await jvLazyLib("tabulator")) || "undefined" == typeof Tabulator) { try { $("#xunlei-table-container").html('<div style="padding:20px;color:#c00">表格组件未就绪（@require 未成功加载，可在 Tampermonkey 中重新安装本脚本）</div>'); } catch (e) { jvWarn("S5 catch@for:L233", e); } return; }
                    new Tabulator("#xunlei-table-container", {
                        layout: "fitColumns",
                        placeholder: "暂无数据",
                        virtualDom: !0,
                        data: dataList,
                        ...jvTabulatorSharedOptions(),
                        columns: [ {
                            title: "文件名",
                            field: "name",
                            headerSort: !1,
                            responsive: 0
                        }, {
                            title: "类型",
                            field: "ext",
                            headerSort: !1,
                            responsive: 0
                        }, {
                            title: "操作",
                            responsive: 0,
                            headerSort: !1,
                            formatter: (cell, formatterParams, onRendered) => {
                                const item = cell.getData();
                                onRendered((() => {
                                    const previewButton = cell.getElement().querySelector(".a-primary"), downButton = cell.getElement().querySelector(".a-success");
                                    previewButton && previewButton.addEventListener("click", (async e => {
                                        let url = item.url, name2 = carNum2 + "." + item.ext;
                                        this.previewSubtitle(url, name2);
                                    }));
                                    downButton && downButton.addEventListener("click", (async e => {
                                        let url = item.url, name2 = carNum2 + "." + item.ext, content = await gmHttp.get(url);
                                        utils.download(content, name2);
                                    }));
                                }));
                                return '\n                                        <a class="a-primary">预览</a>\n                                        <a class="a-success">下载</a>\n                                    ';
                            }
                        } ],
                        locale: "zh-cn",
                        langs: JV_TABULATOR_LANGS
                    });
                    utils.setupEscClose(index);
                }
            }) : show.error("迅雷中找不到相关字幕!");
        } catch (e) {
            console.error(e);
            show.error(e);
        } finally {
            loadObj.close();
        }
    }
    async filterOne(event, noAlert) {
        event && event.preventDefault();
        let pageInfo = this.getPageInfo();
        if (noAlert) {
            await storageManager.saveCar(jvBuildFilterSaveCarPayload(pageInfo));
            this.showStatus(pageInfo.carNum).then();
            window.refresh();
            utils.closePage();
            layer.closeAll();
            this.answerCount = 1;
        } else utils.q(event, `是否屏蔽${pageInfo.carNum}?`, (async () => {
            await storageManager.saveCar(jvBuildFilterSaveCarPayload(pageInfo));
            this.showStatus(pageInfo.carNum).then();
            window.refresh();
            utils.closePage();
        }), (() => {
            this.answerCount = 1;
        }));
    }
    speedVideo() {
        if ($("#preview-video").is(":visible")) {
            const videoEl = document.getElementById("preview-video");
            if (videoEl) {
                videoEl.muted = !1;
                videoEl.controls = !1;
                if (videoEl.currentTime + 5 < videoEl.duration) videoEl.currentTime += 5; else {
                    show.info("预览视频结束, 已回到开头");
                    videoEl.currentTime = 1;
                }
            }
            return;
        }
        const iframe = $('iframe[id^="layui-layer-iframe"]');
        if (iframe.length > 0) {
            iframe[0].contentWindow.postMessage("speedVideo", "*");
            return;
        }
        let $videoPlayBtn = $(".preview-video-container");
        if ($videoPlayBtn.length > 0) {
            $videoPlayBtn[0].click();
            const videoEl = document.getElementById("preview-video");
            if (videoEl) {
                videoEl.currentTime += 5;
                videoEl.muted = !1;
            }
        } else $("#javTrailersBtn").click();
    }
    hideVideoControls() {
        $(document).on("mouseenter", "#preview-video", (function() {
            $(this).prop("controls", !0);
        }));
    }
    async bindHotkey() {
        const handlers = {};
        this.filterHotKey && (handlers[this.filterHotKey] = () => {
            this.answerCount >= 2 ? this.filterOne(null, !0) : this.filterOne(null);
            this.answerCount++;
        });
        this.favoriteHotKey && (handlers[this.favoriteHotKey] = () => this.favoriteOne(null));
        this.hasDownHotKey && (handlers[this.hasDownHotKey] = () => this.hasDownOne());
        this.hasWatchHotKey && (handlers[this.hasWatchHotKey] = () => this.hasWatchOne());
        this.noResHotKey && (handlers[this.noResHotKey] = () => this.noResOne());
        this.waitDownHotKey && (handlers[this.waitDownHotKey] = () => this.waitDownOne());
        this.speedVideoHotKey && (handlers[this.speedVideoHotKey] = () => this.speedVideo());
        const registerHotkey = (key, handler) => {
            /* V2.9.0 P-0（098 §七 P0）：必须走 jvHotkeyRegister 记账。
               旧实现直接调 HotkeyManager.registerHotkey 并丢弃返回 id，id 从不进 __jvHotkeyScopes；
               于是 jvRebindHotkeys() 每次保存快捷键都 jvUnregisterScope("detail") 注销一个空数组，
               再调本方法多挂一整套 7 个监听（只增不减），HotkeyManager.handleKeydown 遍历 Map
               逐个回调 ⇒ 同一个键被触发 N 次。jvHotkeyRegister 只是「登记 + 记账」的薄封装，
               键位判定与分发逻辑完全不变（src:2347-2365）。 */
            jvHotkeyRegister("detail", key, (event => {
                const activeElement = document.activeElement;
                "INPUT" === activeElement.tagName || "TEXTAREA" === activeElement.tagName || activeElement.isContentEditable || (window.isDetailPage ? handler() : (message => {
                    const childIframe = $(".layui-layer-content iframe");
                    if (0 === childIframe.length) return !1;
                    childIframe[0].contentWindow.postMessage(message, "*");
                })(key));
            }));
        };
        if (jvU3_DetailMessageHandler) window.removeEventListener("message", jvU3_DetailMessageHandler);
        jvU3_DetailMessageHandler = event => { handlers[event.data] && handlers[event.data](); };
        window.isDetailPage && window.addEventListener("message", jvU3_DetailMessageHandler);
        Object.entries(handlers).forEach((([key, handler]) => {
            registerHotkey(key, handler);
        }));
    }
    async previewSubtitle(url, name2) {
        if (!url) {
            console.error("未提供文件URL");
            return;
        }
        const fileExt = url.split(".").pop().toLowerCase();
        if ("ass" === fileExt || "srt" === fileExt) try {
            let resText = await gmHttp.get(url), title = "字幕预览";
            "ass" === fileExt ? title = "ASS字幕预览 - " + name2 : "srt" === fileExt && (title = "SRT字幕预览 - " + name2);
            const lines = resText.split("\n");
            let numberedContent = "";
            const maxLineNumberLength = String(lines.length).length;
            lines.forEach(((line, index) => {
                const paddedLineNumber = String(index + 1).padStart(maxLineNumberLength, " ");
                numberedContent += `<span style="color:#AAA;">${paddedLineNumber}. </span>${line}
`;
            }));
            const finalContent = numberedContent;
            layer.open({
                type: 1,
                title: title,
                area: [ "80%", "80%" ],
                scrollbar: !1,
                content: `<div style="padding:15px 5px;background:#1E1E1E;color:#FFF;font-family:Consolas,Monaco,monospace;white-space:pre-wrap;overflow:auto;height:100%;">${finalContent}</div>`,
                btn: [ "下载", "关闭" ],
                btn1: function(index, layero, that) {
                    utils.download(resText, name2);
                    return !1;
                }
            });
        } catch (error) {
            show.error(`预览失败: ${error.message}`);
            console.error("预览字幕文件出错:", error);
        } else show.error("仅支持预览ASS和SRT字幕文件");
    }
}
