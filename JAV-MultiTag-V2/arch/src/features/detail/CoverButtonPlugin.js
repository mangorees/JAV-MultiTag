// U-4 CSS 模块化：样式函数声明置于模块顶层，供 initCss 内调用。
/*__MODULE:ui/styles/jv-cover-button-style.js__*/

class CoverButtonPlugin extends BasePlugin {
    getName() {
        return "CoverButtonPlugin";
    }
    async initCss() {
        return jvBuildCoverButtonStyle(isJavBus ? ".tool-box .icon, .setting-label .icon{ height: 24px; width: 24px; }" : "");
    }
    handle() {
        /* V3.5.0-test.6 J-3-a（217 §2.3）：详情页不注入封面工具条。
            事故（215 §2.3 真机）：javday 详情页同时 isDetail & isList，工具箱被灌进推荐区 12/12 张卡，
            而该页 .videoBox-action 被站点锁死 height:20px;overflow:hidden ⇒ 下沿恒裁 4px。
            isList 判据已同步收紧（J-3-b），这里再加一道守卫：只要此刻是详情页就整段不注入。
            兼容性：javdb/javbus 详情页原本也不走这个分支（它们靠 .movie-list/.masonry 判列表），
            故本守卫只对「详情页误判成列表页」的新站生效。 */
        if (window.isDetailPage) return;
        if (window.isListPage) {
            this.addSvgBtn();
            this.bindClick().then();
        }
    }
    /* V2.7.2（用户 m00930 avbase 全功能档 + m01225 方案A 续）：新站六态封面按钮键。
       原 addSvgBtn 只有 isJavDb / isJavBus 两个注入分支，新站（T2 六站 + avbase + onejav）
       永远拿不到 .tool-box，于是「A2 六态标识（含封面按钮键）」只在 javdb 存在——这正是用户
       在 m00570 抱怨「六态标识都没有」的根因之一。
       注入锚点一律取 adapter 声明：toolBoxAnchor 优先，退化用 tagSel；两者都没声明就整段跳过，
       绝不靠猜位置硬塞（老坑：静态选择器只验「命中≥1」，验不出命中的第一个是不是目标容器）。 */
    async addSvgBtnNewSite() {
        const ad = activeAdapter;
        if (!ad) return;
        const anchorSel = ad.toolBoxAnchor || ad.tagSel || "";
        if (!anchorSel) return;
        const boxHtml = `
            <div class="tool-box jv-newsite-toolbox" style="display:flex;align-items:center;justify-content:flex-end;gap:3px;pointer-events:auto;">
                <div class="more-tools-container handleSvg" style="position: relative;">
                    <div title="鉴定处理" style="padding: 3px; margin: -3px; opacity:.45; cursor:pointer;">${this.handleSvg}</div>
                    <div class="more-tools" style="position:absolute;display:none;z-index:10;">
                        <a class="menu-btn hasWatchBtn" style="background-color:#d7a80c;color:white !important;margin-bottom:5px"><span style="opacity:1;">🎬 已观看</span></a>
                        <a class="menu-btn hasDownBtn" style="background-color:#7bc73b;color:white !important;margin-bottom:5px"><span style="opacity:1;">📥️ 已下载</span></a>
                        <a class="menu-btn favoriteBtn" style="background-color:#25b1dc;color:white !important;margin-bottom:5px"><span style="opacity:1;">⭐ 收藏</span></a>
                        <a class="menu-btn filterBtn" style="background-color:#de3333;color:white !important;margin-bottom:5px"><span style="opacity:1;">🚫 屏蔽</span></a>
                        <a class="menu-btn waitDownBtn2" style="background-color:#e8ab39;color:white !important;margin-bottom:5px"><span style="opacity:1;">⏳ 待下载</span></a>
                        <a class="menu-btn noResBtn" style="background-color:#7f7f7f;color:white !important;margin-bottom:5px"><span style="opacity:1;">🔎 暂无资源</span></a>
                    </div>
                </div>
                <div class="more-tools-container copySvg" style="position: relative;">
                    <div title="复制按钮" style="padding: 3px; margin: -3px; opacity:.45; cursor:pointer;">${this.copySvg}</div>
                    <div class="more-tools" style="position:absolute;display:none;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);border-radius:8px;padding:6px 0;z-index:10;">
                        <span class="carNumSvg" title="复制番号" style="padding:4px 10px;white-space:nowrap;">${this.carNumSvg}</span>
                        <span class="titleSvg" title="复制标题" style="padding:4px 10px;white-space:nowrap;">${this.titleSvg}</span>
                    </div>
                </div>
            </div>`;
        /* V3.5.0-test.6 N-1-a（217 §4.1，用户裁定「不注入」而非「贴卡根」）：
            插入后自证——把工具箱 append 进卡内锚点后，回读它和卡片的矩形：
            · 工具箱宽度为 0 或落在卡片水平范围之外 ⇒ 被父级挤扁/溢出（fc2cmadb 实测标题可用宽 0）；
            · 工具箱下沿超出卡片下沿 +1px ⇒ 被站点 height+overflow:hidden 裁掉（javday 真机恒裁 4px）。
            两种都判定「这站塞不下」，本卡撤销注入，不再硬塞。撤销是逐卡的，同站其它卡若能塞下仍照常注入。 */
        const jvCardFitOk = (boxEl, cardEl) => {
            const r = boxEl.getBoundingClientRect();
            const c = cardEl.getBoundingClientRect();
            if (!(r.width > 0) || !(r.height > 0)) return false;
            if (r.left < c.left - 1 || r.right > c.right + 1) return false;
            if (r.bottom > c.bottom + 1) return false;
            return true;
        };
        let jvCardSkipped = 0;
        /* 224 批 A-3：布局测量不要每轮重做。
           观察器每 600ms 就可能再来一轮，而本方法对每张卡都是「append → 量 rect → 塞不下就撤」，
           撤掉的卡下一轮又被 append 一次再量 —— 这是 DB/BUS 卡顿里最贵的一类强制布局。
           改法两条：
             ①已判「塞不下」的卡片节点记进 WeakSet，同一节点不再重复注入/测量（布局不变则结论不变）；
             ②若本轮参与测量的卡片全部塞不下 ⇒ 站点级封存 30s，期间整段方法直接返回（连查询都省）。
           判据本身（jvCardFitOk）一个字没改：能塞下的卡照常注入，逐卡判定语义保留。
          224 批补（用户 m01445「第一点尽快修改」）：封存必须能解除。
          A-3 落地时只做了「置封存」没做「解封存」——站点级 30s 封存到期后，被判死的卡片节点
          仍留在 WeakSet 里，而 WeakSet 全文无任何清除路径 ⇒ 一旦在窄窗口下被判「全站塞不下」，
          把窗口拉宽工具条也永久不再出现。塞得下与否只取决于布局，而布局的唯一外因是视口宽度，
          故给封存挂一个视口签名：签名一变（拉宽/拉窄/缩放/换分辨率）整体作废，重新试探。 */
        const _jvFitSig = String(window.innerWidth) + "x" + String(document.documentElement ? document.documentElement.clientWidth : 0);
        if (this._jvFitSig !== _jvFitSig) {
            this._jvFitSig = _jvFitSig;
            this._jvFitSealed = null;
            if (this._jvFitSealUntil) { try { jvProfInc("addSvgBtn.sealCleared", 1); } catch (e0) { jvWarn("S5 catch@if:L85", e0); } }
            this._jvFitSealUntil = 0;
        }
        const _jvFitSealed = this._jvFitSealed || (this._jvFitSealed = new WeakSet());
        if ((this._jvFitSealUntil || 0) > Date.now()) {
            try { jvProfInc("addSvgBtn.sealed", 1); } catch (e) { jvWarn("S5 catch@if:L90", e); }
            return;
        }
        let _jvFitTried = 0;
        const _jvFitCards = $(this.getSelector().itemSelector).toArray();
        /* === A-4①(b)：写入/测量/撤销三段分离 ===
           旧写法每张卡一轮「append → getBoundingClientRect ×2 → 可能 remove」，
           而 getBoundingClientRect 是强制同步布局：DB/BUS 一页 60 张卡就是 60 次整页重排，
           这正是「进站先卡一下」的主因之一（223 §2 定位的第一主因，本批必须全量修掉）。
           新写法：①先把所有卡的盒子插进去（只有写，不读）→ ②再一次性把盒子与卡片矩形读出来
           （循环内零写，浏览器只布局一次）→ ③最后把塞不下的盒子撤掉（只有写，不读）。
           判据 jvCardFitOk 一个字未改，改的只是「读这些矩形的时机」；
           能塞下的卡仍然注入，塞不下的仍然撤销并记 WeakSet。 */
        const _jvFitPending = [];
        for (let _i = 0; _i < _jvFitCards.length; _i++) {
            const ele = _jvFitCards[_i];
            if (_jvFitSealed.has(ele)) continue;
            const $box2 = $(ele);
            if ($box2.find(".jv-newsite-toolbox").length > 0) continue;
            const $anchor = $box2.find(anchorSel).first();
            if (!$anchor.length) continue;
            _jvFitPending.push(ele);
            $anchor.append(boxHtml);
        }
        const _jvFitMeasured = [];
        for (let _i = 0; _i < _jvFitPending.length; _i++) {
            const cardEl = _jvFitPending[_i];
            const boxEl = cardEl.querySelector(".jv-newsite-toolbox");
            if (!boxEl) continue;
            _jvFitTried++;
            /* 这里连续两次读矩形、中间没有写 ⇒ 合计只触发一次同步布局。 */
            _jvFitMeasured.push({ cardEl: cardEl, boxEl: boxEl, fits: jvCardFitOk(boxEl, cardEl) });
        }
        for (let _i = 0; _i < _jvFitMeasured.length; _i++) {
            const _m = _jvFitMeasured[_i];
            if (_m.fits) continue;
            _m.boxEl.parentNode && _m.boxEl.parentNode.removeChild(_m.boxEl);
            try { _jvFitSealed.add(_m.cardEl); } catch (e) { jvWarn("S5 catch@for:L127", e); }
            jvCardSkipped++;
        }
        if (jvCardSkipped > 0) {
            jvInfo("[六态工具条] " + jvCardSkipped + " 张卡片塞不下工具条（溢出或下沿被裁），已按 N-1-a 撤销注入");
            /* 全站皆塞不下 ⇒ 该站结构上就没有可用高度，30s 内不再试探（布局变了最多晚 30s 恢复）。 */
            if (_jvFitTried > 0 && jvCardSkipped >= _jvFitTried) {
                this._jvFitSealUntil = Date.now() + 3e4;
                try { jvProfInc("addSvgBtn.siteSealed", 1); } catch (e) { jvWarn("S5 catch@if:L135", e); }
            }
        }
        this.enableSvgBtn();
    }
    async addSvgBtn() {
        if (isNewSite) return this.addSvgBtnNewSite();
        $(this.getSelector().itemSelector).toArray().forEach((ele => {
            let $box2 = $(ele);
            if (!($box2.find(".tool-box").length > 0)) {
                isJavDb && $box2.find(".tags").append(`
                    <div class="tool-box" style="margin-left: auto; display: flex; align-items: center">
                        ${jvCoverSvgSpans(this)}
                        
                        <div class="more-tools-container handleSvg" style="position: relative; margin-right: 15px;">
                            <div title="鉴定处理" style="padding: 5px; margin: -5px;opacity:.3">${this.handleSvg}</div>
                            
                            <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;
                                background-color: rgba(255, 255, 255, 0);z-index: 10;">
                                <a class="menu-btn hasWatchBtn" style="background-color:#d7a80c;color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🎬 已观看</span></a>
                                <a class="menu-btn hasDownBtn" style="background-color:#7bc73b; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">📥️ 已下载</span></a>
                                <a class="menu-btn favoriteBtn" style="background-color:#25b1dc; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">⭐ 收藏</span></a>
                                <a class="menu-btn filterBtn" style="background-color:#de3333;   color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🚫 屏蔽</span></a>
                                <a class="menu-btn waitDownBtn2" style="background-color:#e8ab39; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">⏳ 待下载</span></a>
                                <a class="menu-btn noResBtn" style="background-color:#7f7f7f; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🔎 暂无资源</span></a>
                            </div>
                        </div>
                        
                        <div class="more-tools-container siteSvg"  style="position: relative; margin-right: 15px;">
                            <div title="第三方网站" style="padding: 5px; margin: -5px;opacity:.3">${this.siteSvg}</div>
                            
                             <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;
                                background-color: rgba(255, 255, 255, 0);z-index: 10;">
                                <a class="site-btn site-jable" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;">Jable</span>
                                </a>
                                <a class="site-btn site-avgle" style="margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;">Avgle</span>
                                </a>
                                <a class="site-btn site-miss-av" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;">MissAv</span>
                                </a>
                                <a class="site-btn site-123-av" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;">123Av</span>
                                </a>
                            </div>
                        </div>
                        
                        <div class="more-tools-container copySvg" style="position: relative; margin-right: 15px;">
                            <div title="复制按钮" style="padding: 5px; margin: -5px;opacity:.3">${this.copySvg}</div>
                            
                            <div class="more-tools" style="${JV_U7_MORE_TOOLS_STYLE}">
                                <span class="carNumSvg" title="复制番号" style="padding: 5px 10px; white-space: nowrap;">${this.carNumSvg}</span>
                                <span class="titleSvg" title="复制标题" style="padding: 5px 10px; white-space: nowrap;">${this.titleSvg}</span>
                                <span class="downSvg" title="下载封面" style="padding: 5px 10px; white-space: nowrap;">${this.downSvg}</span>
                            </div>
                        </div>
                    </div>
                `);
                if (isJavBus) {
                    if ($box2.find(".avatar-box").length > 0) return;
                    $box2.find(".photo-info").append(`
                    <div class="tool-box" style="display: flex; align-items: center;justify-content: flex-end">
                        ${jvCoverSvgSpans(this)}
                        
                        <div class="more-tools-container handleSvg" style="position: relative; margin-right: 15px;">
                            <div title="鉴定处理" style="padding: 5px; margin: -5px;opacity:.3">${this.handleSvg}</div>
                            
                            <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;
                                background-color: rgba(255, 255, 255, 0);z-index: 10;">
                                <a class="menu-btn hasWatchBtn" style="background-color:#d7a80c;color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🎬 已观看</span></a>
                                <a class="menu-btn hasDownBtn" style="background-color:#7bc73b; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">📥️ 已下载</span></a>
                                <a class="menu-btn favoriteBtn" style="background-color:#25b1dc; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">⭐ 收藏</span></a>
                                <a class="menu-btn filterBtn" style="background-color:#de3333;   color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🚫 屏蔽</span></a>
                                <a class="menu-btn waitDownBtn2" style="background-color:#e8ab39; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">⏳ 待下载</span></a>
                                <a class="menu-btn noResBtn" style="background-color:#7f7f7f; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🔎 暂无资源</span></a>
                            </div>
                        </div>
                        
                        <div class="more-tools-container siteSvg" style="position: relative; margin-right: 15px;">
                            <div title="第三方网站" style="padding: 5px; margin: -5px;opacity:.3">${this.siteSvg}</div>
                            
                             <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;
                                background-color: rgba(255, 255, 255, 0);z-index: 10;">
                                <a class="site-btn site-jable" style="color:white;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;display: inline; color:white !important">Jable</span>
                                </a>
                                <a class="site-btn site-avgle" style="margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;display: inline; color:white !important">Avgle</span>
                                </a>
                                <a class="site-btn site-miss-av" style="color:white;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;display: inline; color:white !important">MissAv</span>
                                </a>
                                <a class="site-btn site-123-av" style="color:white;margin-bottom: 5px;background-color:#71bb59;">
                                    <span style="opacity: 1;display: inline; color:white !important">123Av</span>
                                </a>
                            </div>
                        </div>
                      
                        <div class="more-tools-container copySvg" style="position: relative;">
                            <div title="复制按钮" style="padding: 5px; margin: -5px;opacity:.3">${this.copySvg}</div>
                            
                            <div class="more-tools" style="max-width: 44px;${JV_U7_MORE_TOOLS_STYLE} text-align: center;">
                                <span class="carNumSvg" title="复制番号" style="padding: 5px 10px; white-space: nowrap;display: inline">${this.carNumSvg}</span>
                                <span class="titleSvg" title="复制标题"  style="padding: 5px 10px; white-space: nowrap;display: inline">${this.titleSvg}</span>
                                <span class="downSvg" title="下载封面"   style="padding: 5px 10px; white-space: nowrap;display: inline">${this.downSvg}</span>
                            </div>
                        </div>
                    </div>
                `);
                }
            }
        }));
        this.enableSvgBtn();
    }
    async enableSvgBtn() {
        const settingObj = await storageManager.getSetting(), {enableScreenSvg: enableScreenSvg = YES, enableVideoSvg: enableVideoSvg = YES, enableHandleSvg: enableHandleSvg = YES, enableSiteSvg: enableSiteSvg = YES, enableCopySvg: enableCopySvg = YES} = settingObj;
        [ {
            selector: ".screenSvg",
            enabled: enableScreenSvg
        }, {
            selector: ".videoSvg",
            enabled: enableVideoSvg
        }, {
            selector: ".handleSvg",
            enabled: enableHandleSvg
        }, {
            selector: ".siteSvg",
            enabled: enableSiteSvg
        }, {
            selector: ".copySvg",
            enabled: enableCopySvg
        } ].forEach((({selector: selector, enabled: enabled}) => {
            $(selector).toggle(enabled === YES);
        }));
    }
    async bindClick() {
        this.getSelector();
        const listPagePlugin = jvPorts.pluginManager().getBean("ListPagePlugin");
        /* V2.8.0 层3 3-A：弹层改 fixed 定位（原因见 jvPositionMoreTools 上方注释）。
           先 show() 让浏览器算出真实尺寸，再按容器 rect 定位；其余分支顺序与原来逐字一致。 */
        jvBindMoreToolsViewportClose();
        $(document).on("click", ".more-tools-container", (event => {
            event.preventDefault();
            /* 3-A portal 后弹层可能已不在卡片里，容器改由 jvCardOfContainer 反查（__jvHome）。 */
            var $currentBox = jvCardOfContainer(event.target);
            var $currentTools = $currentBox.find(".more-tools");
            $(".more-tools").not($currentTools).each((function (i, el) { jvRestoreMoreTools($(el)); }));
            if ($currentTools.is(":visible")) {
                jvRestoreMoreTools($currentTools);
            } else {
                $currentTools.stop(!0, !0).removeClass("elastic-out").addClass("elastic-in").show();
                jvPositionMoreTools($currentBox, $currentTools);
            }
        }));
        $(document).on("click", (function(event) {
            $(event.target).closest(".more-tools-container").length || jvRestoreAllMoreTools();
        }));
        $(document).on("click", ".videoSvg", (event => {
            event.preventDefault();
            $('.videoSvg[title!="播放视频"]').each(((index, element) => {
                const $otherSvgElement = $(element);
                let $otherBox = jvCardOf($otherSvgElement), $otherImg = $otherBox.find("img"), {carNum: carNum2} = this.getBoxCarInfo($otherBox);
                this.showImg($otherSvgElement, $otherImg, carNum2);
                $otherSvgElement.html(this.videoSvg).attr("title", "播放视频");
            }));
            const $currentBox = jvCardOf(event.target), $svgElement = $currentBox.find(".videoSvg");
            if ("播放视频" === $svgElement.attr("title")) {
                $svgElement.html(this.recoveryVideoSvg).attr("title", "切回封面");
                const {carNum: carNum2} = this.getBoxCarInfo($currentBox);
                let $img = $currentBox.find("img");
                if (!$img.length) {
                    show.error("没有找到图片");
                    return;
                }
                this.showVideo($svgElement, $img, carNum2).then();
            }
        }));
        $(document).on("click", ".screenSvg", (async event => {
            event.preventDefault();
            let loadObj = loading();
            try {
                const $box2 = jvCardOf(event.currentTarget);
                let {carNum: carNum2} = this.getBoxCarInfo($box2);
                carNum2 = carNum2.replace("FC2-", "");
                const imgUrl = await jvPorts.pluginManager().getBean("ScreenShotPlugin").getScreenshot(carNum2);
                loadObj.close();
                showImageViewer(imgUrl);
            } catch (error) {
                console.error("图片预览出错:", error);
                show.error("图片预览出错:" + error);
            } finally {
                loadObj.close();
            }
        }));
        $(document).on("click", ".filterBtn, .favoriteBtn, .hasDownBtn, .hasWatchBtn, .waitDownBtn2, .noResBtn", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $btn = $(event.target).closest(".menu-btn"), $box2 = jvCardOf($btn), {carNum: carNum2, url: url, publishTime: publishTime} = this.getBoxCarInfo($box2), handleAction = async status => {
                let actress = await listPagePlugin.parseActressName(url);
                await storageManager.saveCar({
                    carNum: carNum2,
                    url: url,
                    names: actress,
                    actionType: status,
                    publishTime: publishTime
                });
                /* m01485-B（2026-12-05 真机，用户 m01379②）：点六态键后原来只 window.refresh() 广播，
                   而 BroadcastChannel 不回自身 → 本页徽标要等手动重载才出现（javdb/javbus/avbase 三站实测一致）。
                   这里补一次「本卡定向重绘」，广播仍保留给其他标签页。 */
                /* 重绘实现放在 ListPagePlugin（那里有 _paintStatusTag 与逐卡循环的同一份映射）；
                   轻量站没有 ListPagePlugin，getBean 会抛，getBean 兜住后静默跳过（与改动前行为一致）。 */
                try {
                    const _lpp = (jvPorts.pluginManager() && jvPorts.pluginManager().getBean) ? jvPorts.pluginManager().getBean("ListPagePlugin") : null;
                    if (_lpp && typeof _lpp._jvRepaintCardStatus === "function") _lpp._jvRepaintCardStatus($box2, carNum2, status);
                } catch (e) { jvWarn("S5 catch@if:L378", e); }
                window.refresh();
                show.ok("操作成功");
            };
            $btn.hasClass("filterBtn") ? utils.q(event, `是否屏蔽${carNum2}?`, (() => handleAction(Status_FILTER))) : $btn.hasClass("favoriteBtn") ? handleAction(Status_FAVORITE).then() : $btn.hasClass("hasDownBtn") ? handleAction(Status_HAS_DOWN).then() : $btn.hasClass("hasWatchBtn") ? handleAction(Status_HAS_WATCH).then() : $btn.hasClass("waitDownBtn2") ? handleAction(Status_WAIT_DOWN).then() : $btn.hasClass("noResBtn") && handleAction(Status_NO_RES).then();
            jvRestoreAllMoreTools();
        }));
        // 批次二 LOADFORM-NULLGUARD（同类点）：新站域无 OtherSitePlugin 时不再抛错中断后续事件委托绑定。
        let missAvUrl = "", jableUrl = "", avgleUrl = "", av123Url = "";
        const otherSitePlugin2 = jvPorts.pluginManager().getBean("OtherSitePlugin");
        if (otherSitePlugin2) {
            try {
                missAvUrl = await otherSitePlugin2.getMissAvUrl(); jableUrl = await otherSitePlugin2.getjableUrl(); avgleUrl = await otherSitePlugin2.getAvgleUrl(); av123Url = await otherSitePlugin2.getAv123Url();
            } catch (e) { jvWarn("外部站域名读取跳过", e && e.message ? e.message : e); }
        } else {
            const cachedUrlSetting = await storageManager.getSetting();
            missAvUrl = cachedUrlSetting.missAvUrl || ""; jableUrl = cachedUrlSetting.jableUrl || ""; avgleUrl = cachedUrlSetting.avgleUrl || ""; av123Url = cachedUrlSetting.av123Url || "";
        }
        $(document).on("click", ".site-jable, .site-avgle, .site-miss-av, .site-123-av", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $currentTarget = $(event.currentTarget), $box2 = jvCardOf($currentTarget), {carNum: carNum2} = this.getBoxCarInfo($box2);
            let url = null;
            $currentTarget.hasClass("site-jable") ? url = `${jableUrl}/search/${carNum2}/` : $currentTarget.hasClass("site-avgle") ? url = `${avgleUrl}/vod/search.html?wd=${carNum2}` : $currentTarget.hasClass("site-miss-av") ? url = `${missAvUrl}/search/${carNum2}` : $currentTarget.hasClass("site-123-av") && (url = `${av123Url}/ja/search?keyword=${carNum2}`);
            event && (event.ctrlKey || event.metaKey) ? GM_openInTab(url, {
                insert: 0
            }) : window.open(url);
        }));
        $(document).on("click", ".titleSvg, .carNumSvg, .downSvg", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $box2 = jvCardOf(event.currentTarget), {carNum: carNum2, title: title} = this.getBoxCarInfo($box2), $img = $box2.find(isJavBus ? ".photo-frame img" : ".cover img");
            $(event.currentTarget).hasClass("titleSvg") ? utils.copyToClipboard("标题", title) : $(event.currentTarget).hasClass("carNumSvg") ? (typeof GM_setClipboard === "function" ? GM_setClipboard(carNum2, "text") : utils.copyToClipboard("番号", carNum2), show.info("已复制番号: " + carNum2)) : $(event.currentTarget).hasClass("downSvg") && fetch($img.attr("src")).then((response => response.blob())).then((blob => {
                utils.download(blob, carNum2 + " " + title + ".jpg");
            }));
        }));
    }
    showImg($svgElement, $img, carNum2) {
        $svgElement.html(this.videoSvg).attr("title", "播放视频");
        let $video = $(`#${`${carNum2}_preview_video`}`);
        if ($video.length > 0) {
            $video[0].pause();
            $video.parent().hide();
        }
        $img.show();
        $img.removeClass("loading");
        $img.next(".loading-spinner").remove();
    }
    async showVideo($svgElement, $img, carNum2) {
        const id = `${carNum2}_preview_video`;
        let $video = $(`#${id}`);
        if ($video.length > 0) {
            $video.parent().show();
            $video[0].play();
            $img.hide();
            return;
        }
        $img.addClass("loading");
        $img.after('<div class="loading-spinner"></div>');
        const poster = $img.attr("src"), dmmVideoMap = await getDmmVideo(carNum2);
        if (!dmmVideoMap) {
            show.error("未解析到视频");
            this.showImg($svgElement, $img, carNum2);
            return;
        }
        let defaultVideoQuality = await storageManager.getSetting("videoQuality");
        defaultVideoQuality = selectDefaultQuality(Object.keys(dmmVideoMap), defaultVideoQuality);
        let videoUrl = dmmVideoMap[defaultVideoQuality], videoHtml = `
            <div style="display: flex; justify-content: center; align-items: center; position: absolute; top:0; left:0; height: 100%; width: 100%; z-index: 10; overflow: hidden">
                <video 
                    src="${videoUrl}" 
                    poster="${poster}" 
                    id="${id}" 
                    controls 
                    loop 
                    muted 
                    playsinline
                    style="max-height: 100%; max-width: 100%; object-fit: contain"
                ></video>
            </div>
        `;
        isJavBus && (videoHtml = `
                <div>
                    <video 
                        src="${videoUrl}" 
                        poster="${poster}" 
                        id="${id}" 
                        controls 
                        loop 
                        muted 
                        playsinline
                        style="max-height: 100%; max-width: 100%; object-fit: contain"
                    ></video>
                </div>
            `);
        $img.parent().append(videoHtml);
        $img.hide();
        $img.removeClass("loading");
        $img.next(".loading-spinner").remove();
        $video = $(`#${id}`);
        let videoElement = $video[0];
        videoElement.load();
        videoElement.muted = !1;
        videoElement.play();
        $video.trigger("focus");
    }
}
