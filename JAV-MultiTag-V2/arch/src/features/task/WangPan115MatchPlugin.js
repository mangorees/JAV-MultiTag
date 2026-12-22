/*__MODULE:ui/styles/jv-wangpan-115-match-style.js__*/
const _WangPan115MatchPlugin = class _WangPan115MatchPlugin extends BasePlugin {

    constructor() {
        super(...arguments);
        __publicField(this, "loginStatus", _WangPan115MatchPlugin.LoginStatus.UNCHECKED);
    }
    getName() {
        return "WangPan115MatchPlugin";
    }
    async initCss() {
        return "\n            " + jvWangpan115MatchStyle + "\n        ";
    }
    async handle() {
        $(document).on("click", ".jhs-match-no-login-btn", (async event => {
            event.preventDefault();
            event.stopPropagation();
            await this.handleLoginRedirect();
        }));
        $(document).on("click", ".jhs-match-btn", (event => {
            event.preventDefault();
            event.stopImmediatePropagation();
            this.showMatchDetail(event.currentTarget);
        }));
        $(document).on("click", ".jhs-match-error-btn", (async event => {
            event.preventDefault();
            event.stopPropagation();
            await this.retryMatch(event.currentTarget);
        }));
        /* V3.7.0-test.11 批7 A-07：匹配表「重命名」按钮 —— 先按模板预览，用户确认后才发 1 次写请求。 */
        $(document).on("click", ".jhs-115-rename-btn", (async event => {
            event.preventDefault();
            event.stopPropagation();
            const btn = event.currentTarget;
            if (btn.getAttribute("data-busy") === "1") return;
            await this.renameMatchFile(btn);
        }));
        await this.matchDetailPage();
        $(document).on("click", ".jhs-match-detail-error-btn", (async event => {
            event.preventDefault();
            event.stopPropagation();
            $(event.currentTarget).replaceWith("<a class='jhs-match-btn' title=\"匹配中...\">匹配中...</a>");
            try {
                const carNum2 = this.getPageInfo().carNum, matchList = await this.searchFiles(carNum2);
                $(".jhs-115-match-detail").remove();
                await this.matchDetailPage(matchList);
            } catch (error) {
                console.error(`重新匹配失败 [${carNum}]:`, error);
                this.showMatchError($box, carNum, error);
            }
        }));
    }
    async renameMatchFile(btn) {
        /* V3.7.0-test.11 批7 A-07：用户点「重命名」→ 按保存的模板生成新名 → 确认后才发 1 次写请求（retry:0）。 */
        const fid = btn.getAttribute("data-fid") || "";
        const oldName = btn.getAttribute("data-name") || "";
        const code = btn.getAttribute("data-code") || "";
        let so = {};
        try { so = await storageManager.getSetting(); } catch (e) { jvWarn("S5 catch@getName:L57", e); }
        const template = String(so && so.renameTemplate115 || "").trim();
        if (!template) { show.info("请先在设置里填写「115 重命名模板」"); return; }
        let title = "", actors = "";
        try {
            const info = this.getPageInfo() || {};
            actors = [info.actress, info.actors].filter(Boolean).join(" ");
            const el = document.querySelector("h1, h2.title, h2, .movie-title, .panel-heading .panel-title");
            title = el ? String(el.textContent || "").replace(code, "").replace(/^[\s\-\[\]【】]+|[\s\-\[\]【】]+$/g, "").trim() : "";
        } catch (e) { jvWarn("S5 catch@getName:L66", e); }
        const next = jv115RenamePreview(oldName, code, { template: template, title: title, actors: actors });
        if (!next) { show.info("模板结果为空，未改名"); return; }
        if (next === oldName) { show.info("名称已符合模板，无需改名"); return; }
        utils.q(null, `确定重命名 115 文件？<br>${jv115EscHtml(oldName)}<br>→ ${jv115EscHtml(next)}`, (async () => {
            if (btn.getAttribute("data-busy") === "1") return;
            btn.setAttribute("data-busy", "1");
            try {
                await jv115RenameFile(fid, next);
                btn.setAttribute("data-name", next);
                const $td = $(btn).closest("tr").find("td").first();
                if ($td.length) $td.text(next);
                show.info("115 文件已重命名");
            } catch (e) {
                show.error("115 重命名失败: " + (e && e.message ? e.message : String(e)));
            } finally {
                btn.removeAttribute("data-busy");
            }
        }));
    }
    async matchDetailPage(matchList) {
        if (!isDetailPage) return;
        if (await storageManager.getSetting("enable115Match", NO) === NO) return;
        const $detail = $('\n            <div class="jhs-match-detail jhs-115-match-detail" id="115-match-table">\n                <table>\n                    <thead>\n                        <tr style="text-align: center">\n                            <th colspan="4">115匹配</th>\n                        </tr>\n                        <tr>\n                            <th>名称</th>\n                            <th>大小</th>\n                            <th>时间</th>\n                            <th>播放</th>\n                        </tr>\n                    </thead>\n                    <tbody>\n                    </tbody>\n                </table>\n            </div>\n        '), $tbody = $detail.find("tbody");
        try {
            const carNum2 = this.getPageInfo().carNum;
            matchList || (matchList = await this.searchFiles(carNum2));
            await this.checkLoginStatus();
            if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) $tbody.append(`<tr><td colspan="4">
                     <a class='jhs-match-no-login-btn a-info'
                        data-keyword="${carNum2}"
                        title="未登录115网盘">未登录</a>
                 </td></tr>`); else if (matchList.length > 0) {
                const rowsHtml = matchList.map((match => `
                <tr>
                    <td>${match.name}</td>
                    <td>${this.formatSize(match.size)}</td>
                    <td>${match.createTime}</td>
                    <td>
                        <a href="https://115vod.com/?pickcode=${jv115EscHtml(match.videoId)}&share_id=0"
                           target="_blank"
                           class="a-success jhs-115-row-play"
                           title="播放">播放</a>
                        ${matchList.length > 1 ? `<a href="${jv115EscHtml(jv115MatchUrl(match))}" target="_blank" rel="noopener" class="jhs-115-row-icon" data-jv-115-row-url="1" title="播放">${jv115RowIconHtml()}</a>` : ""}
                        <a href="javascript:;" class="jhs-115-rename-btn a-info" data-fid="${jv115EscHtml(match.folderId)}" data-name="${jv115EscHtml(match.name)}" data-code="${jv115EscHtml(carNum2)}" title="按 115 重命名模板改名">重命名</a>
                    </td>
                </tr>
            `)).join("");
        $tbody.append(rowsHtml);
        /* 354 §2.2 P3 / §2.7④：命中后详情页全联动（写已下载 + 变色/图标 + 描边 + 写 __jv115ItemMap），全走既有入口（幂等）。
           多条命中时图标入口是上方表格的逐行图标（每行跳对应 pickcode），不再弹匹配明细浮层；锚点只做变色/图标不挂浮层入口。 */
        try {
            const _a115 = Array.prototype.slice.call(document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]")).filter(function (a) {
                return jv115CacheKey(a.getAttribute("data-jv-code") || "") === jv115CacheKey(carNum2);
            });
            if (_a115.length) {
                if (typeof jv115DetailApply === "function") await jv115DetailApply(_a115, carNum2, matchList);
                if (typeof jv115DetailOutline === "function") await jv115DetailOutline(_a115, carNum2, matchList);
            }
        } catch (eD115) { try { jvWarn("详情页 115 匹配联动跳过", eD115 && eD115.message ? eD115.message : eD115); } catch (eD2) { jvWarn("S5 catch@getName:L125", eD2); } }
            } else $tbody.append(`<tr><td colspan="4">
                     <a class='jhs-match-detail-error-btn a-info'
                        data-keyword="${carNum2}"
                        title="未匹配,点击重试">未匹配</a>
                 </td></tr>`);
        } catch (error) {
            $tbody.append(`<tr><td colspan="4">
                 <a class="a-danger jhs-match-detail-error-btn" title="${error.message || "加载失败"}">加载失败，请重试</a>
             </td></tr>`);
            console.error("加载文件列表时发生错误:", error);
            try { jvWarn("详情页 115 匹配表加载失败", error && error.message ? error.message : String(error)); } catch (eW) { jvWarn("S5 catch@getName:L136", eW); }
        }
        if (isJavDb) if ($("#all-match-box").length) $("#all-match-box").append($detail); else {
            $("#tabs-container").before("<div style='display: flex' id='all-match-box'></div>");
            $("#all-match-box").append($detail);
        } else $("#mag-submit-show").before($detail);
    }
    async matchMovieList(movieListElement) {
        /* V3.7.0-test.18：列表页 115 命中统一为「图标/颜色」，不再产 jhs-match-* 文本链接；
           由 doFilter 后台 fire-and-forget 触发，不占 _filterBusy；结果缓存 + in-flight 去重。 */
        this._m115Gen = (this._m115Gen || 0) + 1;
        const gen = this._m115Gen;
        /* V3.7.1-test.2 t46 #4：新一轮开始即断开上一轮遗留的视口观察，旧轮未进视口的卡不再补查。 */
        jv115DropObserver(this);
        /* V3.7.1-test.1 t41 F-1：新一轮 115 查重开始即作废上一轮遗留的并集描边键。 */
        jv115OutlineInvalidate(null);
        if (await storageManager.getSetting("enable115Match", NO) === NO) {
            this._m115Round = null;
            jv115DropObserver(this);
            jv115OutlineInvalidate(null);
            try {
                Array.prototype.forEach.call(document.querySelectorAll("svg.jv-svg-115"), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
                Array.prototype.forEach.call(document.querySelectorAll(".jv-link[data-jv-115], .jv-title-link[data-jv-115], [data-jv-115]"), function (n) { n.removeAttribute("data-jv-115"); if (n.getAttribute("data-jv-emby") !== "1") { try { n.style.color = ""; } catch (eC) { jvWarn("S5 catch@getName:L158", eC); } } });
                if (jvU3_115ItemMap) jvU3_115ItemMap.clear();
            } catch (eCl) { jvWarn("S5 catch@getName:L160", eCl); }
            return;
        }
        if (gen !== this._m115Gen) return;
        this._m115Round = { gen: gen, roundId: (jvU3_OutlineRound || 0), hits: new Map(), vp: null };
        try {
            await this.checkLoginStatus();
            if (gen !== this._m115Gen) return;
            if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) { jv115OutlineInvalidate(null); jv115StatBump("skippedLoggedOut", 1); return; }
            /* t46 #4/#5：调度器返回的是本轮收尾链；await 只等本轮视口内批次，不阻塞 doFilter 的调用方（doFilter 本身为后台调用）。 */
            await this.processMovieElements(movieListElement);
        } catch (e) {
            try { jvWarn("115 列表查重跳过", e && e.message ? e.message : e); } catch (e2) { jvWarn("S5 catch@getName:L172", e2); }
        }
    }
    showMatchDetail(buttonElement) {
        const $el = $(buttonElement), matchData = $el.attr("data-match");
        $(".jhs-match-detail").remove();
        /* V3.7.0-test.18：列表页命中数据存 __jv115ItemMap（按紧凑番号 key），旧 data-match 路径兼容保留。 */
        let matches = matchData ? this.parseMatchData(matchData) : [];
        if (!matches.length) {
            const _k = jv115CacheKey($el.attr("data-jv-code") || ($el.closest(".jv-link, .jv-title-link").attr("data-jv-code") || ""));
            const _fromMap = _k && jvU3_115ItemMap ? jvU3_115ItemMap.get(_k) : null;
            if (Array.isArray(_fromMap)) matches = _fromMap;
        }
        if (0 === matches.length) return;
        /* V3.7.1-test.5（354 §2.7④）：多条命中不再弹匹配明细浮层（条目与目标集以详情表格每行为准，图标行为对齐 §2.7④），此处只保留单条直达。 */
        if (1 === matches.length) {
            const _url = jv115MatchUrl(matches[0]);
            window.open(_url, jvOpenTarget(_url, jvLinkCfg()));
            return;
        }
        return;
    }
    parseMatchData(matchData) {
        try {
            return JSON.parse(matchData) || [];
        } catch (e) {
            console.error("解析匹配数据失败:", e);
            return [];
        }
    }
    /* V3.7.1-test.5（354 §2.7④）：原 createMatchDetailElement/positionDetailElement/addOutsideClickHandler 三个浮层构造器随多条浮层入口一起删除；
       条目名/大小/时间/播放链接改由全量清单表格逐行呈现（jv115DetailApply / jv115DetailOutline）。 */
    async retryMatch(buttonElement) {
        /* V3.7.0-test.18：仅作旧节点兼容重查入口；不再写任何文本链接，结果统一走图标标记。 */
        const $el = $(buttonElement), $box2 = $el.closest(".movie-box, .item"), carNum2 = String($el.attr("data-keyword") || "").trim();
        if (!carNum2) return;
        try {
            const matchList = await jv115FetchShared(carNum2, jv115CacheKey(carNum2), (c => this.searchFiles(c)));
            this.updateMatchStatus($box2, carNum2, matchList);
        } catch (error) {
            this.showMatchError($box2, carNum2, error);
        }
    }
    updateMatchStatus($box2, carNum2, matchList) {
        /* 命中→jv115Mark 图标+颜色（六态联动写库由后台批统一做）；未命中/失败→无任何标记。 */
        try {
            const key = jv115CacheKey(carNum2);
            const anchors = ($box2 && $box2[0]) ? Array.prototype.slice.call($box2[0].querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]")) : [];
            if (Array.isArray(matchList) && matchList.length) {
                const cfg = jvLinkCfg();
                let marked = 0;
                anchors.forEach(function (a) { if (jv115CacheKey(a.getAttribute("data-jv-code") || "") === key && jv115Mark(a, matchList, cfg)) marked++; });
                jv115StatBump("markedLinks", marked);
            } else {
                anchors.forEach(function (a) {
                    if (jv115CacheKey(a.getAttribute("data-jv-code") || "") !== key) return;
                    Array.prototype.forEach.call(a.querySelectorAll("svg.jv-svg-115"), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
                    a.removeAttribute("data-jv-115");
                    if (a.getAttribute("data-jv-emby") !== "1") { try { a.style.color = ""; } catch (eC) { jvWarn("S5 catch@updateMatchStatus:L230", eC); } }
                });
            }
        } catch (eU) { try { jvWarn("115 重查标记跳过", eU && eU.message ? eU.message : eU); } catch (eU2) { jvWarn("S5 catch@updateMatchStatus:L233", eU2); } }
    }
    async handleLoginRedirect() {
        window.open("https://115.com");
    }
    async searchFiles(carNum2) {
        /* V3.7.0-test.8 批6 A-08：两阶段匹配（第一阶段原关键词；未命中才用紧凑番号/尾号数字补查，最多 2 次），
           命中判定用 jv115NameMatches（分隔符不敏感 + 尾号正则兜底）。总请求上限 JV_M115_TOTAL_MAX；报错即停。 */
        let searchKeyword = String(carNum2 == null ? "" : carNum2).toLowerCase().replace("fc2-", "");
        if (!searchKeyword) return [];
        const queries = [searchKeyword].concat(jv115Stage2Keys(carNum2).filter(function (k) { return k !== searchKeyword; })).slice(0, JV_M115_TOTAL_MAX);
        const out = [], seen = {};
        let reqs = 0, hit = false, stopped = false;
        const tryQuery = async function (kw) {
            const res = await searchFiles(kw); reqs++;
            if (!res || res.error) throw new Error("115 搜索返回异常（疑似未登录或限流）");
            const arr = Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
            const mapped = jv115MapFiles(arr).filter(function (x) { return jv115NameMatches(carNum2, x.name); });
            mapped.forEach(function (x) {
                const key = String(x.videoId || x.name);
                if (seen[key]) return;
                seen[key] = 1; out.push(x);
            });
            if (mapped.length) hit = true;
        };
        try {
            await tryQuery(queries[0]);
            for (let i = 1; i < queries.length && !hit; i++) await tryQuery(queries[i]);
        } catch (e) {
            stopped = true;
            jv115MatchNote(carNum2, reqs, "stop");
            throw e;
        }
        jv115MatchNote(carNum2, reqs, hit ? "hit" : "miss");
        return out;
    }
    showMatchError($box2, carNum2, error) {
        /* V3.7.0-test.18：列表页不再写「匹配失败」文本链接；失败只留痕（jvWarn），未匹配/失败无任何标记。 */
        try { jvWarn("115 匹配失败", carNum2 + " " + (error && error.message ? error.message : "网络错误")); } catch (e) { jvWarn("S5 catch@showMatchError:L271", e); }
    }
    async checkLoginStatus() {
        /* V3.7.0-test.18：登录态只查一次（in-flight 共用同一 Promise）；失败只 jvWarn 留痕、记 LOGGED_OUT，后续不再每轮重发 'test'。 */
        var _a2;
        const L = _WangPan115MatchPlugin.LoginStatus;
        if (this.loginStatus !== L.UNCHECKED) return this.loginStatus;
        if (!this._loginPromise) {
            this._loginPromise = Promise.resolve().then(async () => {
                let testResult = null;
                /* t49 F-4：探活用 probe 模式（不带 type=4），与真实文件搜索分开；仍走同一 jv115HostGate + retry:0。 */
                try { testResult = await searchFiles("test", 0, 30, "probe"); } catch (eP) {
                    try { jvWarn("115 登录态探测失败", eP && eP.message ? eP.message : eP); } catch (e2) { jvWarn("S5 catch@if:L283", e2); }
                    this.loginStatus = L.LOGGED_OUT;
                    return this.loginStatus;
                }
                const _err = testResult ? testResult.error : void 0;
                this.loginStatus = (null == (_a2 = _err) ? void 0 : String(_a2).includes("登录")) ? L.LOGGED_OUT : L.LOGGED_IN;
                if (_err) { try { jvWarn("115 登录态探测返回异常", String(_err)); } catch (e3) { jvWarn("S5 catch@if:L289", e3); } }
                return this.loginStatus;
            });
        }
        try { await this._loginPromise; } catch (e) { jvWarn("S5 catch@if:L293", e); this.loginStatus = L.LOGGED_OUT; }
        return this.loginStatus;
    }
    async processMovieElements(movieListElement) {
        /* V3.7.1-test.2 t46 #4：视口懒匹配（IntersectionObserver）。
           - 首屏或视口上下 200px 内的卡立即查（后台逐卡、缓存 / in-flight 去重 / 每番号 ≤3 请求且走 jv115HostGate）；
           - 首屏外的卡只登记观察，滚动进入视口才发查重；过期轮次由 gen 校验丢弃，遗留观察在新一轮/禁用时断开。
           - 视口内这批全部返回即统一写库 + 并集描边；续入卡返回时再收尾（只处理新命中，写库去重 + 描边 settled 跳过保证幂等）。 */
        const self = this;
        const gen = this._m115Gen || 0;
        const round = this._m115Round;
        if (!round || round.gen !== gen) return;
        const list = Array.from(movieListElement || []).filter((ele => !utils.isHidden(ele))).filter((ele => !(isJavBus && $(ele).find(".avatar-box").length > 0)));
        jv115DropObserver(this);
        const alive = function () { return (self._m115Gen || 0) === gen && self._m115Round && self._m115Round.gen === gen; };
        const state = { gen: gen, started: new Set(), pending: 0, done: 0, settledSeq: 0, passes: 0, chain: Promise.resolve(), io: null, cancelled: false, finalizes: 0 };
        const finalize = function () {
            if (!alive() || state.cancelled || state.pending || state.done <= state.settledSeq) return;
            state.settledSeq = state.done;
            state.finalizes++;
            /* F-2：每批（pending 归零且 done 前进）只排一次收尾；收尾开始前再校 generation/cancelled，过期直接跳过。 */
            const run = state.chain.then(function () { return (alive() && !state.cancelled) ? jv115FinalizeRound(self, null, gen, round, state) : null; });
            state.chain = run.catch(function (eF) { try { jvWarn("115 轮末收尾跳过", eF && eF.message ? eF.message : eF); } catch (eF2) { jvWarn("S5 catch@finalize:L315", eF2); } });
        };
        /* 每卡只入队一次：首次进入视口时记 started 并立即发射；IoP 回调续入的卡只发射（started 已在观察期标记），其结果并入下一次收尾。 */
        const launch = function (ele) {
            if (!ele) return;
            state.pending++;
            Promise.resolve().then(function () {
                if (!alive() || state.cancelled) { jv115StatBump("launchCancelled", 1); return null; } /* 过期轮次不再发请求 */
                return self.processSingleMovieElement(ele);
            }).catch(function (error) {
                jv115StatBump("errors", 1);
                try { jvWarn("115 查重失败跳过", error && error.message ? error.message : error); } catch (e2) { jvWarn("S5 catch@launch:L326", e2); }
                return null;
            }).then(function () {
                state.pending--;
                state.done++;
                finalize();
            });
        };
        round.vp = state;
        if (!list.length) { state.settledSeq = -1; finalize(); return state.chain; }
        const ViewportIO = (typeof IntersectionObserver === "function") ? IntersectionObserver : null;
        /* 视口判定（与 IO rootMargin 同口径：上下各 JV_115_VIEWPORT_MARGIN_PX）。无布局 API 的宿主一律视为可见，退化为旧版全查。 */
        const inViewport = function (ele) {
            try {
                if (typeof window === "undefined" || window == null || typeof window.innerHeight !== "number" || !isFinite(window.innerHeight)) return true;
                if (!ele || typeof ele.getBoundingClientRect !== "function") return true;
                const r = ele.getBoundingClientRect();
                if (!r || typeof r.top !== "number" || typeof r.bottom !== "number") return true;
                const m = JV_115_VIEWPORT_MARGIN_PX;
                return r.bottom >= -m && r.top <= window.innerHeight + m;
            } catch (e) { jvWarn("S5 catch@inViewport:L346", e); return true; }
        };
        if (!ViewportIO) {
            list.forEach(function (ele) { state.started.add(ele); launch(ele); });
            jv115StatBump("vpFallbackAll", list.length);
            return state.chain;
        }
        const deferred = [];
        list.forEach(function (ele) {
            if (inViewport(ele)) { state.started.add(ele); launch(ele); jv115StatBump("vpImmediate", 1); }
            else { deferred.push(ele); jv115StatBump("vpDeferred", 1); }
        });
        if (deferred.length) {
            try {
                const io = new ViewportIO(function (entries) {
                    try {
                        if (!alive() || !state.io) return;
                        let allSeen = false;
                        const arr = Array.isArray(entries) ? entries : [];
                        for (let i = 0; i < arr.length; i++) {
                            const en = arr[i];
                            if (!en || !en.target || !en.isIntersecting) continue;
                            try { state.io.unobserve(en.target); } catch (eU) { jvWarn("S5 catch@if:L368", eU); }
                            if (state.started.has(en.target)) continue;
                            state.started.add(en.target);
                            jv115StatBump("vpTriggered", 1);
                            launch(en.target);
                            if (state.started.size >= list.length) allSeen = true;
                        }
                        /* F-2：全部入队后只断开观察器，不取消本轮收尾（cancelled 只由新一轮取代旧轮时置位）。 */
                        if (allSeen) jv115DropObserver(self, true);
                    } catch (eCb) { try { jvWarn("115 视口回调跳过", eCb && eCb.message ? eCb.message : eCb); } catch (eCb2) { jvWarn("S5 catch@if:L377", eCb2); } }
                }, { rootMargin: JV_115_VIEWPORT_MARGIN });
                state.io = io;
                this._m115Observer = io;
                deferred.forEach(function (ele) { try { io.observe(ele); } catch (eO) { jvWarn("S5 catch@if:L381", eO); /* observe 失败按已进入处理，不丢卡 */ if (!state.started.has(ele)) { state.started.add(ele); launch(ele); } } });
            } catch (eIO) {
                /* 观察器建不起来：回落为全部查（不丢卡）。 */
                try { jvWarn("115 视口观察器回落全查", eIO && eIO.message ? eIO.message : eIO); } catch (eIO2) { jvWarn("S5 catch@if:L384", eIO2); }
                jv115StatBump("vpFallbackIO", deferred.length);
                deferred.forEach(function (ele) { if (!state.started.has(ele)) { state.started.add(ele); launch(ele); } });
            }
        }
        return state.chain;
    }
    async processSingleMovieElement(element) {
        const $box2 = $(element), {carNum: carNum2} = this.getBoxCarInfo($box2);
        if (!carNum2) return null;
        const gen = this._m115Gen || 0, key = jv115CacheKey(carNum2);
        const remember = (list2) => {
            if (!Array.isArray(list2) || !list2.length) return;
            if (!this._m115Round || this._m115Round.gen !== gen) {
                this._m115Round = { gen: gen, roundId: jvU3_OutlineRound || 0, hits: new Map(), vp: null };
                jv115StatBump("orphanRoundRecreated", 1);
                /* t46 #4：视口续入的卡在收尾时若本轮记录已被清（不应发生），只容许同代次回合，不允许越过新轮。 */
            }
            this._m115Round.hits.set(key, { code: carNum2, matches: list2 });
        };
        if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) return null;
        try {
            /* jv115FetchShared：缓存命中不发请求；同 key 并发共用 in-flight Promise；未命中走原 searchFiles（gate/3 请求/retry:0 原样）。 */
            const statsBefore = jvU3_115MatchStats || {};
            const hitsBefore = (statsBefore.cacheHits || 0) + (statsBefore.inflightJoin || 0);
            const matchList = await jv115FetchShared(carNum2, key, (c => this.searchFiles(c)));
            if (gen !== (this._m115Gen || 0)) return null;
            const statsAfter = jvU3_115MatchStats || {};
            const hitsAfter = (statsAfter.cacheHits || 0) + (statsAfter.inflightJoin || 0);
            if (hitsAfter > hitsBefore) jv115StatBump("cacheApplied", 1);
            this.addTag($box2, carNum2, matchList);
            remember(matchList);
            return matchList;
        } catch (error) {
            jv115StatBump("errors", 1);
            try { jvWarn("115 查重失败跳过", carNum2 + " " + (error && error.message ? error.message : error)); } catch (e2) { jvWarn("S5 catch@remember:L419", e2); }
            return null;
        }
    }
    addTag($box2, carNum2, matchList) {
        /* V3.7.0-test.18：列表页命中统一为「变色 + 独立 svg.jv-svg-115 + 六态 hasDown」，不再产 jhs-match-* 文本链接；
           未匹配 / 未登录 / 失败一律不显示任何标记。按当前页同 key 的全部存活链接标记（换页后旧卡不再被写）。 */
        let n = 0;
        try {
            const key = jv115CacheKey(carNum2);
            if (!key || this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) return 0;
            const anchors = Array.prototype.slice.call(document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]")).filter(function (a) { return jv115CacheKey(a.getAttribute("data-jv-code") || "") === key; });
            if (!anchors.length) return 0;
            if (Array.isArray(matchList) && matchList.length) {
                const cfg = jvLinkCfg();
                anchors.forEach(function (a) {
                    if (jv115Mark(a, matchList, cfg)) n++;
                    if (typeof jvForceDownloadedIcon === "function") jvForceDownloadedIcon(a);
                });
                if (n) jv115StatBump("markedLinks", n);
            } else {
                anchors.forEach(function (a) { jv115ClearMarksIn($(a)); });
                jv115StatBump("clearedUnmatched", anchors.length);
            }
        } catch (eA) { try { jvWarn("115 命中标记跳过", eA && eA.message ? eA.message : eA); } catch (eA2) { jvWarn("S5 catch@addTag:L443", eA2); } }
        return n;
    }
    formatSize(bytes) {
        if (!bytes) return "-";
        const units = [ "B", "KB", "MB", "GB", "TB" ];
        let size = parseFloat(bytes), unit = 0;
        for (;size >= 1024 && unit < units.length - 1; ) {
            size /= 1024;
            unit++;
        }
        return `${size.toFixed(2)} ${units[unit]}`;
    }
};

__publicField(_WangPan115MatchPlugin, "LoginStatus", {
    UNCHECKED: -1,
    LOGGED_OUT: 0,
    LOGGED_IN: 1
});

let WangPan115MatchPlugin = _WangPan115MatchPlugin;
