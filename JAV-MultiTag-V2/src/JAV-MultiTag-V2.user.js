// ==UserScript==
// @name         JAV-MultiTag
// @namespace    JAV-MultiTag
// @version      2.0.9
// @author       JAV-MultiTag
// @description  JAV-MultiTag 收藏、屏蔽、标记已下载; 屏蔽标签、屏蔽演员、同步收藏演员、新作品检测; 免VIP查看热播、Top250排行榜、Fc2ppv、可查看所有评论信息、相关清单; 支持云盘备份; 以图识图; 字幕搜索; JavDb|JavBus
// @license      MIT
// @icon         https://javdb.com/favicon-32x32.png
// @match        https://javdb.com/*
// @match        https://www.javbus.com/*
// @match        https://*.javday.app/*
// @match        https://javday.app/*
// @match        https://www.jav321.com/*
// @match        https://jav321.com/*
// @match        https://javranking.cc/*
// @match        https://www.javranking.cc/*
// @match        https://fd2ppv.cc/*
// @match        https://www.fd2ppv.cc/*
// @match        https://fc2db.net/*
// @match        https://www.fc2db.net/*
// @match        https://sukebei.nyaa.si/*
// @match        https://www.javlibrary.com/*
// @match        https://javlibrary.com/*
// @match        https://jinjier.art/*
// @match        https://www.jinjier.art/*
// @match        https://fc2cmadb.com/*
// @match        https://www.fc2cmadb.com/*
// @match        https://manko.fun/*
// @match        https://www.manko.fun/*
// @match        https://v.anxia.com/*
// @match        https://sehuatang.net/*
// @match        https://www.sehuatang.net/*
// @match        https://u3c3.com/*
// @match        https://www.u3c3.com/*
// @match        https://u9a9.com/*
// @match        https://www.u9a9.com/*
// @include      https://javdb*.com/*
// @include      https://*javbus*/*
// @include      https://*javsee*/*
// @include      https://*seejav*/*
// @include      https://javtrailers.com/*
// @include      https://subtitlecat.com/*
// @exclude      https://*javbus*/forum/*
// @exclude      https://*javbus*/*actresses
// @exclude      https://*javsee*/forum/*
// @exclude      https://*javsee*/*actresses
// @exclude      https://*seejav*/forum/*
// @exclude      https://*seejav*/*actresses
// @require      https://update.greasyfork.org/scripts/515994/1478507/gh_2215_make_GM_xhr_more_parallel_again.js
// @require      https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js
// @require      https://cdn.jsdelivr.net/npm/tabulator-tables@6.3.1/dist/js/tabulator.min.js
// @require      https://cdn.jsdelivr.net/npm/layui-layer@1.0.9/dist/layer.min.js
// @require      https://cdn.jsdelivr.net/npm/blueimp-md5@2.19.0/js/md5.min.js
// @require      https://cdn.jsdelivr.net/npm/toastify-js@1.12.0/src/toastify.min.js
// @require      https://cdn.jsdelivr.net/npm/localforage@1.10.0/dist/localforage.min.js
// @require      https://cdn.jsdelivr.net/npm/viewerjs@1.11.1/dist/viewer.min.js
// @connect      xunlei.com
// @connect      geilijiasu.com
// @connect      ja.wikipedia.org
// @connect      beta.magnet.pics
// @connect      jdforrepam.com
// @connect      cc3001.dmm.co.jp
// @connect      cc3001.dmm.com
// @connect      www.dmm.co.jp
// @connect      www.dmm.com
// @connect      api.dmm.com
// @connect      special.dmm.co.jp
// @connect      adult.contents.fc2.com
// @connect      fc2ppvdb.com
// @connect      123av.com
// @connect      u3c3.com
// @connect      u9a9.com
// @connect      btsow.lol
// @connect      sukebei.nyaa.si
// @connect      translate-pa.googleapis.com
// @connect      translate.googleapis.com
// @connect      javstore.net
// @connect      javbest.net
// @connect      missav.live
// @connect      jable.tv
// @connect      www.av.gl
// @connect      jav.rs
// @connect      javtrailers.com
// @connect      javdb.com
// @connect      javbus.com
// @connect      supjav.com
// @connect      115.com
// @connect      127.0.0.1
// @connect      *
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        unsafeWindow
// @grant        GM_setClipboard
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @run-at       document-idle
// @downloadURL https://update.greasyfork.org/scripts/558525/JAV-MultiTag.user.js
// @updateURL https://update.greasyfork.org/scripts/558525/JAV-MultiTag.meta.js
// ==/UserScript==

var _a, _StorageManager_instances, setItem_fn, saveFilterItem_fn, __defProp = Object.defineProperty, __typeError = msg => {
    throw TypeError(msg);
}, __publicField = (obj, key, value) => ((obj, key, value) => key in obj ? __defProp(obj, key, {
    enumerable: !0,
    configurable: !0,
    writable: !0,
    value: value
}) : obj[key] = value)(obj, "symbol" != typeof key ? key + "" : key, value), __privateMethod = (obj, member, method) => (((obj, member, msg) => {
    member.has(obj) || __typeError("Cannot " + msg);
})(obj, member, "access private method"), method);

const currentHref = window.location.href, isJavDb = currentHref.includes("javdb"), isJavBus = currentHref.includes("javbus") || currentHref.includes("seejav") || currentHref.includes("bus") || currentHref.includes("javsee") || "javbus" === (null == (_a = $(".hidden-xs").attr("alt")) ? void 0 : _a.trim().toLowerCase()), isSearchPage = currentHref.includes("/search?q") || currentHref.includes("/search/") || currentHref.includes("/users/"), Status_FILTER = "filter", Status_FAVORITE = "favorite", Status_HAS_DOWN = "hasDown", Status_HAS_WATCH = "hasWatch", Status_NO_RES = "noRes", Status_WAIT_DOWN = "waitDown", NO = "no", YES = "yes", qualityOptions = [ {
    id: "video-mhb",
    quality: "dmb_w",
    text: "旧视频源-中画质宽版 (404p)",
    canSelect: !1
}, {
    id: "video-mhb",
    quality: "sm_s",
    text: "旧视频源-低画质 (240p)",
    canSelect: !1
}, {
    id: "video-mhb",
    quality: "dm_s",
    text: "旧视频源-中画质 (360p)",
    canSelect: !1
}, {
    id: "video-mhb",
    quality: "dmb_s",
    text: "旧视频源-中画质 (480p)",
    canSelect: !1
}, {
    id: "video-mhb",
    quality: "mhb_w",
    text: "旧视频源-高画质宽版 (404p)",
    canSelect: !1
}, {
    id: "video-mmb",
    quality: "mmb",
    text: "中画质 (432p)",
    canSelect: !0
}, {
    id: "video-mhb",
    quality: "mhb",
    text: "高画质 (576p)",
    canSelect: !0
}, {
    id: "video-hmb",
    quality: "hmb",
    text: "HD (720p)",
    canSelect: !0
}, {
    id: "video-hhb",
    quality: "hhb",
    text: "FullHD (1080p)",
    canSelect: !0
}, {
    id: "video-hhbs",
    quality: "hhbs",
    text: "FullHD (1080p60fps)",
    canSelect: !0
}, {
    id: "video-4k",
    quality: "4k",
    text: "4K (2160p)",
    canSelect: !0
}, {
    id: "video-4ks",
    quality: "4ks",
    text: "4K (2160p60fps)",
    canSelect: !0
} ];

/* ==== #1 五站适配 Shim（纯增量，守 AGENTS §0 基底不可动摇）====
   JHS 扁平架构上加纯增量站点配置，既有 javdb/javbus 逻辑一律不动。
   选择器/番号规则复用归档实测值（_参考资料/JAV-MultiTag L10177-10400 + 网站抓取样本 + 真机探测）。 */
/* F-4：番号提取的「字母段」必须允许 1~4 位数字前缀（116SHN-789 / 300MIUM-1410 / T38-076 / 91CM-248），
   否则数字前缀形态的番号整页都提不出来（体检实证：siteExtractCode 对 58 条前缀形态 58/58 失败，
   jvExtractCarCode 51/58 失败；sukebei 上 ?q=300MIUM 整页 75 行 0 识别、0 徽标、0 菱形）。
   同时加画质/分辨率黑名单，避免 [H265 1080p] 被兜底正则拆成 H-265、4K-2160 被当番号。 */
const JV_CODE_SEG = "((?:\\d{1,4})?(?=[A-Za-z])[A-Za-z0-9]{1,12})";
const JV_CODE_PREFIX_RE = new RegExp("(?:^|[^A-Za-z0-9])" + JV_CODE_SEG + "[\\-](\\d{2,7})(?![A-Za-z0-9])");
const JV_CODE_LOOSE_RE = new RegExp("(?:^|[^A-Za-z0-9])" + JV_CODE_SEG + "[^A-Za-z0-9_]{0,1}(\\d{3,7})(?![A-Za-z0-9])");
const JV_CODE_NOISE_RE = /^(?:\d{1,4}[KPp]|[HhXx]26[45]|\d{3,4}X\d{3,4})$/;
function jvCodeSegAccept(letters, num) {
    const L = String(letters == null ? "" : letters);
    const N = String(num == null ? "" : num);
    if (!L) return "";
    if (JV_CODE_NOISE_RE.test(L)) return "";
    /* F-4：字母段与数字会被兜底正则拆开（x265 -> "x" + "265"），拼回去再判一次画质黑名单 */
    if (JV_CODE_NOISE_RE.test(L + N)) return "";
    if (/^\d+$/.test(L)) return "";
    if (/^\d{3,4}$/.test(L) && /^\d{3,4}$/.test(N)) return "";
    return L.toUpperCase() + "-" + N;
}
function siteExtractCode(rawText) {
    var t = String(rawText == null ? '' : rawText).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var m = /FC2[\s\-_]*PPV[\s\-_]*(\d{6,8})/i.exec(t) || /FC2[\s\-_]*(\d{6,8})/i.exec(t);
    if (m) return 'FC2-PPV-' + m[1];
    /* F-4：字母段放宽到「可含 1~4 位数字前缀」，并过 jvCodeSegAccept 的画质黑名单 */
    m = JV_CODE_PREFIX_RE.exec(t);
    if (m) { var a1 = jvCodeSegAccept(m[1], m[2]); if (a1) return a1; }
    m = JV_CODE_LOOSE_RE.exec(t);
    if (m) { var a2 = jvCodeSegAccept(m[1], m[2]); if (a2) return a2; }
    return '';
}
const SITE_ADAPTERS = [
  { id: 'fc2dbNet', test: function(h){ return h.indexOf('fc2db.net') !== -1; },
    selectors: { boxSelector: ".grid.gap-4:not([class*='minmax'])", itemSelector: '.bg-card:not(.card-rebuilt)', coverImgSelector: 'img.wp-post-image', requestDomItemSelector: '.bg-card:not(.card-rebuilt)', nextPageSelector: "a[rel='next']" },
    isDetail: function(h){ return /^\/work\/\d+(\/|$)/.test(new URL(h, window.location.href).pathname); },
    isList: function(h){ return document.querySelectorAll('.grid.gap-4 .bg-card').length > 0; },
    cardCarNum: function($b, h){ var href = $b.find("a[href*='/work/']").first().attr('href') || '', m = /\/work\/(\d+)/.exec(href); return m ? 'FC2-PPV-' + m[1] : ''; },
    detailCarNum: function(h){ var m = /\/work\/(\d+)/.exec(new URL(h, window.location.href).pathname); return m ? 'FC2-PPV-' + m[1] : ''; },
    tagSel: '.mt-1.font-bold', detailBtnAnchor: 'h1.text-2xl.font-extrabold', navSelector: '#desktop-nav-container' },
  { id: 'javday', test: function(h){ return h.indexOf('javday') !== -1; },
    selectors: { boxSelector: '.videoGroup, .video-wrapper', itemSelector: '.col-style', coverImgSelector: '.videoBox-cover', requestDomItemSelector: '.col-style', nextPageSelector: 'a.layui-laypage-next' },
    isDetail: function(h){ return !!document.querySelector('h1.video-title') && !!document.querySelector('span.jpnum'); },
    isList: function(h){ return document.querySelectorAll('.videoBox').length > 0; },
    cardCarNum: function($b, h){ return siteExtractCode($b.find('.videoBox-info span.title').first().text()); },
    detailCarNum: function(h){ var el = document.querySelector('span.jpnum'); return siteExtractCode(el ? el.textContent : ''); },
    tagSel: '.videoBox-action', detailBtnAnchor: 'h1.video-title', navSelector: '.path_bar' },
  { id: 'jav321', test: function(h){ return h.indexOf('jav321') !== -1; },
    selectors: { boxSelector: 'div.panel.panel-info', itemSelector: "div.col-xs-6.col-md-3:has(a[href^='/video/'])", coverImgSelector: 'img.img-responsive', requestDomItemSelector: "div.col-xs-6.col-md-3:has(a[href^='/video/'])", nextPageSelector: 'ul.pager > li.next:last-of-type > a' },
    isDetail: function(h){ return !!document.querySelector('div.col-md-9'); },
    isList: function(h){ return document.querySelectorAll("a[href^='/video/']").length > 0 && !document.querySelector('div.col-md-9'); },
    cardCarNum: function($b, h){ var c = siteExtractCode($b.find("a[href^='/video/']").first().text()); if (!c) { var img = $b.find('img.img-responsive').first().attr('src') || '', m = /\/([a-z0-9]+)\//.exec(img); c = m ? siteExtractCode(m[1]) : ''; } return c; },
    detailCarNum: function(h){ var el = document.querySelector('div.panel-heading h3 > small'), t = el ? el.textContent : '', c = siteExtractCode(t.split(/\s+/)[0] || ''); if (c) return c; var body = document.querySelector('div.col-md-9'), m = /品番[:：]?\s*([A-Za-z0-9][A-Za-z0-9_-]{1,20})/.exec(body ? body.textContent : ''); return m ? siteExtractCode(m[1]) : ''; },
    tagSel: '.panel-body', detailBtnAnchor: 'div.panel-heading h3', navSelector: '.navbar-right' },
  { id: 'javranking', test: function(h){ return h.indexOf('javranking') !== -1; },
    selectors: { boxSelector: 'ol.video-grid', itemSelector: 'article.video-card[data-video-card]', coverImgSelector: 'div.cover-art img', requestDomItemSelector: 'ol.video-grid', nextPageSelector: 'a.pagination__btn--next' },
    isDetail: function(h){ return !!document.querySelector('p.video-code'); },
    isList: function(h){ return document.querySelectorAll('ol.video-grid article[data-video-card]').length > 0 && !document.querySelector('p.video-code'); },
    cardCarNum: function($b, h){ var el = $b.find('span[data-video-card-code]').first(); return (el.text() || '').trim(); },
    detailCarNum: function(h){ var el = document.querySelector('p.video-code'); return siteExtractCode(el ? el.textContent : ''); },
    tagSel: '.video-card__badges', detailBtnAnchor: 'h1[lang]', navSelector: '.site-header__inner' },
  { id: 'fd2ppv', test: function(h){ return h.indexOf('fd2ppv') !== -1; },
    selectors: { boxSelector: '.artist-list, .work-list, .container .grid', itemSelector: '.artist-card:not(.card-rebuilt), .work-card:not(.card-rebuilt)', coverImgSelector: '.carousel-slide img, img.other-work-image', requestDomItemSelector: '.artist-list, .work-list', nextPageSelector: "a[rel='next']" },
    isDetail: function(h){ return /\/articles\/\d+/.test(new URL(h, window.location.href).pathname); },
    isList: function(h){ return document.querySelectorAll("a[href*='/articles/']").length > 0; },
    cardCarNum: function($b, h){ var href = $b.find("a[href*='/articles/']").first().attr('href') || '', m = /\/articles\/(\d{3,9})/.exec(href); return m ? 'FC2-PPV-' + m[1] : ''; },
    detailCarNum: function(h){ var m = /\/articles\/(\d{3,9})/.exec(new URL(h, window.location.href).pathname); return m ? 'FC2-PPV-' + m[1] : ''; },
    tagSel: '.artist-tags', detailBtnAnchor: 'h1', navSelector: '#mainHeader .tools-top' },
  { id: 'sukebei', test: function(h){ return h.indexOf('sukebei') !== -1; },
    selectors: { boxSelector: '.torrent-list tbody', itemSelector: '.torrent-list tbody tr', coverImgSelector: '.jv-sukebei-no-cover', requestDomItemSelector: '.torrent-list tbody tr', nextPageSelector: 'ul.pagination li.next > a' },
    isDetail: function(h){ return /\/view\/\d+/.test(new URL(h, window.location.href).pathname); },
    isList: function(h){ return document.querySelectorAll('.torrent-list tbody tr').length > 0 && !/\/view\/\d+/.test(new URL(h, window.location.href).pathname); },
    cardCarNum: function($b, h){ return siteExtractCode($b.find('td:nth-child(2) a').first().attr('title') || $b.find('td:nth-child(2)').first().text() || ''); },
    detailCarNum: function(h){ var el = document.querySelector('.panel-heading .panel-title'), c = siteExtractCode(el ? el.textContent : ''); return c || siteExtractCode(document.title || ''); },
    tagSel: 'td:nth-child(2)', detailBtnAnchor: '.panel-heading .panel-title', navSelector: '.navbar-header' }
];
const activeAdapter = SITE_ADAPTERS.find(function(a){ return a.test(currentHref); }) || null;
const isNewSite = !!activeAdapter;
/* 批次 3-1（058 §1J.2 A 组 / 059 3-1）：轻量站清单。
   这些站只接 #1 已定的轻量链路（正文番号文本就地链接化 + 点开跳主站 + 六态显示 + 右键复制番号），
   明确不进入 SITE_ADAPTERS：不建 boxSelector/itemSelector、不做详情页判定、不做卡片描边全套、
   不加 V2 六态单键与 19 个 showXxxHotKey、不加设置入口/鉴定记录入口、不加发行日期。
   fc2 以更名后的 fc2cmadb.com 为准（JEL 里的 fc2ppvdb.com 已废弃）。 */
const JV_LIGHT_SITE_HOSTS = Object.freeze([
    "javlibrary.com", "jinjier.art", "fc2cmadb.com", "manko.fun",
    "v.anxia.com", "sehuatang.net", "u3c3.com", "u9a9.com"
]);
const isLightSite = (function () {
    try {
        if (isNewSite || isJavDb || isJavBus) return false;
        const host = String(window.location.hostname || "").toLowerCase();
        if (!host) return false;
        for (let i = 0; i < JV_LIGHT_SITE_HOSTS.length; i++) {
            const d = JV_LIGHT_SITE_HOSTS[i];
            if (host === d || host.slice(-(d.length + 1)) === "." + d) return true;
        }
    } catch (e) {}
    return false;
})();

// 批次二 HOTKEY-DEFAULT：单键热键开箱兜底。首次安装/设置未写入时 filter/favorite/speedVideo 为空，
// 在读 setting 处统一回落默认值 a/s/z（与设置面板 data-default-hotkey 同值），保证不写设置即生效。
// getSetting() 返回的是 copyObj 副本，此处仅改副本不污染缓存；用户显式设置的值优先保留。
const JV_SINGLE_HOTKEY_DEFAULTS = { filterHotKey: "a", favoriteHotKey: "s", speedVideoHotKey: "z" };
/* 批次 2-1（058 #5）：默认值只作「从未保存过」的出厂建议，不是硬编码终值。
   旧行为：用户把输入框清空后，这里会再用默认值顶回去，等于键位敲死、关不掉。
   新行为：仅 undefined / null（从未保存）才回落默认；显式空串视为「不启用该动作」。 */
function jvApplyHotkeyDefaults(settingObj) {
    const s = settingObj && "object" == typeof settingObj ? settingObj : {};
    Object.keys(JV_SINGLE_HOTKEY_DEFAULTS).forEach((function(k){
        if (undefined === s[k] || null === s[k]) s[k] = JV_SINGLE_HOTKEY_DEFAULTS[k];
    }));
    return s;
}

let detailPageCss$1 = "";

window.location.href.includes("hideNav=1") && (detailPageCss$1 = "\n         .navbar-default {\n            display: none !important;\n        }\n        body {\n            padding-top:0px!important;\n        }\n    ");

const javBusStyle = `\n<style>\n    .top-bar {\n        z-index: 12345689 !important;\n    }\n    \n    .overlay-contentscale {\n        z-index: 12345699 !important;\n    }\n    \n    ${detailPageCss$1}\n\n    .masonry {\n        height: 100% !important;\n        width: 100% !important;\n        padding: 0 15px !important;\n    }\n    .masonry {\n        display: grid;\n        column-gap: 10px; /* 列间距*/\n        row-gap: 10px; /* 行间距 */\n        grid-template-columns: repeat(4, minmax(0, 1fr));\n        align-items: start;\n    }\n    .masonry .item {\n        /*position: initial !important;*/\n        top: initial !important;\n        left: initial !important;\n        float: none !important;\n        background-color:#c4b1b1;\n        position: relative !important;\n    }\n    \n    .masonry .item:hover {\n        box-shadow: 0 .5em 1em -.125em rgba(10, 10, 10, .1), 0 0 0 1px #485fc7;\n    }\n    .masonry .movie-box{\n        width: 100% !important;\n        height: 100% !important;\n        margin: 0 !important;\n        overflow: inherit !important;\n    }\n    .masonry .movie-box .photo-frame {\n        /*height: 70% !important;*/\n        height:auto !important;\n        margin: 0 !important;\n        position:relative; /* 方便预览视频定位*/\n    }\n    .masonry .movie-box img {\n        max-height: 500px;\n        height: 100% !important;\n        object-fit: contain;\n        object-position: top;\n    }\n    .masonry .movie-box img:hover {\n      transform: scale(1.04);\n      transition: transform 0.3s;\n    }\n    .masonry .photo-info{\n        /*height: 30% !important;*/\n    }\n    .masonry .photo-info span {\n      display: inline-block; /* 或者 block */\n      max-width: 100%;      /* 根据父容器限制宽度 */\n      white-space: nowrap;  /* 禁止换行 */\n      overflow: hidden;     /* 隐藏溢出内容 */\n      text-overflow: ellipsis; /* 显示省略号 */\n    }\n    \n    /* 无码页面的样式 */\n    .photo-frame .mheyzo,\n    .photo-frame .mcaribbeancom2{\n        margin-left: 0 !important;\n    }\n    .avatar-box{\n        width: 100% !important;\n        display: flex !important;\n        margin:0 !important;\n    }\n    .avatar-box .photo-info{\n        display: flex;\n        justify-content: center;\n        align-items: center;\n        gap: 30px;\n        flex-direction: row;\n        background-color:#fff !important;\n    }\n    \n    footer{\n        display: none!important;\n    }\n    \n        \n    .video-title {\n        white-space: normal !important;\n        height: 75px; /* 固定高度 容器就不会出现高低不一*/\n        \n        display: -webkit-box !important; /* 必须设置，使接下来的属性生效 */\n        -webkit-box-orient: vertical; /* 垂直方向堆叠行 */\n        -webkit-line-clamp: 3; /* 设置文本最多显示的行数*/\n    }\n\n    \n</style>\n`;

let detailPageCss = "";

window.location.href.includes("hideNav=1") && (detailPageCss = "\n        .main-nav,#search-bar-container {\n            display: none !important;\n        }\n        \n        html {\n            padding-top:0px!important;\n        }\n    ");

const javdbStyle = `\n<style>\n    ${detailPageCss}\n    \n    .navbar {\n        z-index: 12345679 !important;\n        padding: 0 0;\n    }\n    \n    .navbar-link:not(.is-arrowless) {\n        padding-right: 33px;\n    }\n    \n    .sub-header,\n    /*#search-bar-container, !*搜索框*!*/\n    #footer,\n    /*.search-recent-keywords, !*搜索框底部热搜词条*!*/\n    .app-desktop-banner,\n    div[data-controller="movie-tab"] .tabs,\n    h3.main-title,\n    div.video-detail > div:nth-child(4) > div > div.tabs.no-bottom > ul > li:nth-child(3), /* 相关清单*/\n    div.video-detail > div:nth-child(4) > div > div.tabs.no-bottom > ul > li:nth-child(2), /* 短评按钮*/\n    div.video-detail > div:nth-child(4) > div > div.tabs.no-bottom > ul > li:nth-child(1), /*磁力面板 按钮*/\n    .top-meta,\n    .float-buttons {\n        display: none !important;\n    }\n    \n    div.tabs.no-bottom,\n    .tabs ul {\n        border-bottom: none !important;\n    }\n    \n    \n    /* 视频列表项 相对相对 方便标签绝对定位*/\n    .movie-list .item {\n        position: relative !important;\n    }\n    \n    .video-title {\n        white-space: normal !important;\n        height: 80px; /* 固定高度 容器就不会出现高低不一*/\n        \n        display: -webkit-box; /* 必须设置，使接下来的属性生效 */\n        -webkit-box-orient: vertical; /* 垂直方向堆叠行 */\n        -webkit-line-clamp: 3; /* 设置文本最多显示的行数*/\n    }\n    \n    /* 列表页顶部分类自适应 */\n    .main-tabs, .tabs {\n        overflow-x:hidden;\n        flex-wrap: wrap;\n        justify-content: flex-start;\n    }\n    \n    .main-tabs ul, .tabs ul {\n        flex-wrap: wrap;\n        flex-grow: 0;\n    }\n    \n    \n    /* 二级工具栏 大小封面,可播放,含磁链...*/\n    .toolbar {\n        display: flex;\n    }\n\n</style>\n`;

const mainCss = `\n<style>\n    /* 全局通用样式 */\n    .fr-btn {\n        float: right;\n        margin-left: 4px !important;\n    }\n    \n    .menu-box {\n        position: fixed;\n        right: 10px;\n        top: 50%;\n        transform: translateY(-50%);\n        display: flex;\n        flex-direction: column;\n        z-index: 1000;\n        gap: 6px;\n    }\n    \n    .menu-btn {\n        display: inline-block;\n        min-width: 80px;\n        padding: 7px 12px;\n        border-radius: 4px;\n        color: white !important;\n        text-decoration: none;\n        font-weight: bold;\n        font-size: 12px;\n        text-align: center;\n        cursor: pointer;\n        transition: all 0.3s ease;\n        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);\n        text-shadow: 0 1px 1px rgba(0, 0, 0, 0.2);\n        border: none;\n        line-height: 1.3;\n        margin: 0;\n    }\n                /* 多按钮组：标签独占一行，按钮横向铺满并允许换行，避免第 5 个按钮被挤成孤行 */\n                .setting-item.jv-btn-block {\n                    flex-direction: column;\n                    align-items: flex-start;\n                    gap: 8px;\n                }\n                .setting-item.jv-btn-block > .jv-btn-row {\n                    display: flex;\n                    flex-wrap: wrap;\n                    gap: 8px;\n                    align-items: center;\n                    width: 100%;\n                }\n                .setting-item.jv-btn-block > .jv-btn-row > .menu-btn {\n                    margin: 0;\n                }\n    \n    .menu-btn:hover {\n        transform: translateY(-1px);\n        box-shadow: 0 3px 6px rgba(0, 0, 0, 0.15);\n        opacity: 0.9;\n    }\n    \n    .menu-btn:active {\n        transform: translateY(0);\n        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);\n    }\n    \n    .do-hide {\n        display: none !important;\n    }\n    \n    .main-tab-btn {\n        border-bottom:none !important; \n        border-radius:3px !important; \n        height: 30px; \n        margin-left: 5px !important; \n    }\n\n    .jhs-icon {\n        width: 16px;\n        height: 16px;\n    }\n    \n    .tool-box .jhs-icon {\n        width: 1.5rem;\n        height: 1.5rem; \n    }\n     \n    .tabulator{\n        margin: 0 !important;\n    }\n    \n    /*表格内按钮溢出,防止被隐藏*/\n    .tabulator .tabulator-row .action-cell-dropdown {\n        overflow: visible !important;\n    }\n    /* 去除行内鼠标小手*/\n    .tabulator .tabulator-row.tabulator-selectable:hover {\n        cursor: default !important;\n    }\n    \n    /* 排序小箭头颜色 */\n    .tabulator .tabulator-col.tabulator-sortable[aria-sort="ascending"] .tabulator-arrow {\n        border-bottom-color: #337ab7 !important;\n    }\n    .tabulator .tabulator-col.tabulator-sortable[aria-sort="descending"] .tabulator-arrow {\n        border-top-color: #337ab7 !important;\n    }\n    \n    /* 针对折叠行的容器或内容进行样式修改 */\n    .tabulator-responsive-collapse {\n        border-top: none !important;\n    }\n    \n    .tabulator-responsive-collapse table{\n        margin-left: 50px !important;\n    }\n    \n    .tabulator-cell {\n        height:auto !important;\n    }\n    \n    /* 列允许换行,去除省略号 */\n    .tabulator .tabulator-cell {\n        white-space: normal !important; \n        text-overflow: clip !important; \n    }\n    \n    .tabulator-tableholder {\n        overflow-x: hidden !important;\n    }\n\n    ${function() {
    const changeScrollbarClassList = [ ".jhs-scrollbar", ".content-panel", ".tabulator-tableholder", ".has-navbar-fixed-top", ".layui-layer-content" ], createSelectorList = (classList, pseudoElement) => classList.map((className => `${className}${pseudoElement}`)).join(","), pseudoElements_track = "::-webkit-scrollbar-track", pseudoElements_thumb = "::-webkit-scrollbar-thumb", pseudoElements_hover = "::-webkit-scrollbar-thumb:hover";
    return `\n    ${createSelectorList(changeScrollbarClassList, "::-webkit-scrollbar")}{width:6px;height:6px;}\n    ${createSelectorList(changeScrollbarClassList, pseudoElements_track)}{background:#f1f1f1;border-radius:10px;}\n    ${createSelectorList(changeScrollbarClassList, pseudoElements_thumb)}{background:#888;border-radius:10px;}\n    ${createSelectorList(changeScrollbarClassList, pseudoElements_hover)}{background:#555;}\n    `.trim().replace(/\n/g, "");
}()}\n</style>\n`;

/* Sukebei 专用克制样式：仅让角标宿主成为定位上下文，避免绝对定位角标飘到页面顶部；
   不改动站点原有布局/字号，六态按钮沿用既有 menu-btn 尺寸。 */
const sukebeiStyle = `<style>
    .torrent-list tbody tr td:nth-child(2) { position: relative !important; }
    .torrent-list .status-tag { line-height: 1.4; padding: 0 5px; font-size: 11px; }
    /* 入口按钮组在 bootstrap navbar-header（固定 50px 高、logo 为 float 行盒）内会贴顶；
       用对称透明 padding 把 28px 按钮组撑到与导航栏同高，按钮自然垂直居中于其中。
       navbar-header 高度由 .navbar-brand 固定，撑高不会改变导航栏自身高度。 */
    #jv-newsite-entry-box { padding-top: 11px !important; padding-bottom: 11px !important; box-sizing: content-box !important; }
</style>`;

function insertStyle(css) {
    if (css) if (css.includes("<style>")) document.head.insertAdjacentHTML("beforeend", css); else {
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);
    }
}

isJavBus && insertStyle(javBusStyle);

isJavDb && insertStyle(javdbStyle);

isNewSite && activeAdapter && activeAdapter.id === 'sukebei' && insertStyle(sukebeiStyle);

/* 新站（含 sukebei）设置/鉴定记录入口：复用六态按钮尺寸，克制不突兀。 */
const newSiteEntryStyle = `<style>
    #jv-newsite-entry-box { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; }
    .jv-newsite-entry-btn {
        display: inline-flex; align-items: center; justify-content: center;
        width: auto; min-width: 62px; height: 28px; line-height: 28px;
        padding: 0 8px; font-size: 12px; color: #fff; text-decoration: none;
        border: 0; border-radius: 4px; cursor: pointer; white-space: nowrap;
    }
    .jv-newsite-entry-btn:hover { filter: brightness(0.92); }
    #jv-newsite-entry-box #jv-newsite-setting-btn { background-color: #6e685e; }
    #jv-newsite-entry-box #jv-newsite-history-btn { background-color: #b68625; }
    /* 批次 2-3（058 §1D 条款3）：新站悬停迷你预览容器 —— 与老站 .simple-setting 同款式，
       只是锚在 #jv-newsite-entry-box 上（该容器可能是导航内联，也可能是右上角兜底悬浮）。 */
    #jv-newsite-entry-box .simple-setting {
        display: none; background: rgba(255,255,255,1); position: absolute;
        top: 32px; right: 0; z-index: 1000; border: 1px solid #ddd; border-radius: 4px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1); padding: 0; margin-top: 5px; color: #333;
        min-width: 260px; max-width: 360px;
    }
</style>`;
isNewSite && insertStyle(newSiteEntryStyle);

/* 幂等地把「设置 / 鉴定记录」两个克制入口挂到当前新站的导航容器；
   找不到锚点时退到右上角 small 悬浮，绝不采用大面板 floating。 */
function jvEnsureNewSiteEntries() {
    if (!isNewSite || !activeAdapter) return;
    if (document.getElementById("jv-newsite-entry-box")) return;
    var boxHtml = '<div id="jv-newsite-entry-box" style="position:relative;">' +
        '<a id="jv-newsite-setting-btn" class="jv-newsite-entry-btn" href="javascript:;">设置</a>' +
        '<a id="jv-newsite-history-btn" class="jv-newsite-entry-btn" href="javascript:;">鉴定记录</a>' +
        /* 批次 2-3（058 §1D 条款3）：新站补悬停迷你预览 —— 老站 .setting-box 有 mouseenter 预览，
           新站此前只绑 click，故「有些站点没实现」。这里复刻同样的 .simple-setting 容器，
           由 handle() 里统一注入 simpleSetting() 内容；预览只是一部分，点「设置」才进完整弹窗。 */
        '<div class="simple-setting"></div>' +
        '</div>';
    utils.loopDetector(function() {
        var sel = activeAdapter.navSelector;
        return !!sel && !!$(sel).first().length;
    }, function() {
        if (document.getElementById("jv-newsite-entry-box")) return;
        var sel = activeAdapter.navSelector, $nav = sel ? $(sel).first() : $();
        if ($nav.length) {
            $nav.append(boxHtml);
        } else {
            $("body").append('<div id="jv-newsite-entry-fallback" style="position:fixed;top:8px;right:8px;z-index:12345678;">' + boxHtml + '</div>');
        }
    }, 50, 3000, true);
}

insertStyle("\n<style>\n    .a-normal, /* 白色 */\n    .a-primary, /* 浅蓝色 */\n    .a-success, /* 浅绿色 */\n    .a-danger, /* 浅粉色 */\n    .a-warning, /* 浅橙色 */\n    .a-info /* 灰色 */\n    {\n        display: inline-flex;\n        align-items: center;\n        justify-content: center;\n        padding: 6px 14px;\n        margin-right: 10px;\n        border-radius: 6px;\n        text-decoration: none;\n        font-size: 13px;\n        font-weight: 500;\n        transition: all 0.2s ease;\n        cursor: pointer;\n        border: 1px solid rgba(0, 0, 0, 0.08);\n        white-space: nowrap;\n    }\n    \n    .a-primary {\n        background: #e0f2fe;\n        color: #0369a1;\n        border-color: #bae6fd;\n    }\n    \n    .a-primary:hover {\n        background: #bae6fd;\n    }\n    \n    .a-success {\n        background: #dcfce7;\n        color: #166534;\n        border-color: #bbf7d0;\n    }\n    \n    .a-success:hover {\n        background: #bbf7d0;\n    }\n    \n    .a-danger {\n        background: #fee2e2;\n        color: #b91c1c;\n        border-color: #fecaca;\n    }\n    \n    .a-danger:hover {\n        background: #fecaca;\n    }\n    \n    .a-warning {\n        background: #ffedd5;\n        color: #9a3412;\n        border-color: #fed7aa;\n    }\n    \n    .a-warning:hover {\n        background: #fed7aa;\n    }\n    \n    .a-info {\n        background: #e2e8f0;\n        color: #334155;\n        border-color: #cbd5e1;\n    }\n    \n    .a-info:hover {\n        background: #cbd5e1;\n    }\n    \n    .a-normal {\n        background: transparent;\n        color: #64748b;\n        border-color: #cbd5e1;\n    }\n    \n    .a-normal:hover {\n        background: #f8fafc;\n    }\n</style>\n");

insertStyle(mainCss);

_StorageManager_instances = new WeakSet;

setItem_fn = async function(key, data) {
    key === this.favorite_actresses_key && window.clean_cacheFavoriteActressList();
    key === this.blacklist_car_list_key && window.clean_cacheBlacklistCarList();
    key === this.setting_key && window.clean_cacheSettingObj();
    key === this.car_list_key && window.clean_cacheCarList();
    await this.forage.setItem(key, data);
};

saveFilterItem_fn = async function(items, storageKey, itemName) {
    let itemList;
    if (Array.isArray(items)) itemList = [ ...items ]; else {
        itemList = await this.forage.getItem(storageKey) || [];
        if (itemList.includes(items)) {
            const errorMsg = `${items} ${itemName}已存在`;
            show.error(errorMsg);
            throw new Error(errorMsg);
        }
        itemList.push(items);
    }
    await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, storageKey, itemList);
    return itemList;
};

/* === R-21（真机发现）：设置项跨站镜像 ===
   根因：forage 是 localforage INDEXEDDB（name "JAV-MultiTag"），按 origin 隔离。
   A 组 8 个轻量站是全新 origin → getSetting() 恒为空 {}，导致 embyEnable/serverUrl/apiKey
   全空（EMBY 绿菱形永不出现）、配色回落默认、jvLinkCfg 各项失效。
   对策：用 GM 存储（按脚本跨域名共享）做一份 setting 镜像：
   ① 本域设置为空时，从 GM 拉取镜像写入本地库（只在本域为空时生效，绝不覆盖已有设置）；
   ② saveSetting 落库后把整份设置镜像回 GM，所有站共享最新值；
   ③ jvSyncStartup 里做一次性播种：GM 还没有镜像而本域有设置时，把本域设置写为基准。 */
const JV_SYNC_SETTING_KEY = "jv_sync_setting";
/* R-34（真机：同一条 comboRenderLinksHotKey，javdb 的 tab 读到 tt、sukebei 的 tab 读到 ee）：
   R-21 的镜像只在「本域设置为空」时才拉一次，一旦某个 origin 已经有一份旧设置，它就永远不再看镜像，
   于是各站各读各的、越用越分叉。这里给镜像加时间戳，改成「最新写入方胜出」：任一站保存后，
   其它站下次读取即采纳；旧格式（无 __jv_ts 的纯对象）按 ts=0 兼容。 */
const JV_SYNC_SETTING_TS_KEY = "setting_ts";
function jvReadMirrorSetting() {
    try {
        if (typeof GM_getValue !== "function") return null;
        const v = GM_getValue(JV_SYNC_SETTING_KEY, null);
        if (!v || "object" != typeof v || Array.isArray(v)) return null;
        if (v.__jv_ts !== undefined) {
            const data = v.data;
            if (!data || "object" != typeof data || Array.isArray(data) || !Object.keys(data).length) return null;
            return { data: data, ts: Number(v.__jv_ts) || 0 };
        }
        if (!Object.keys(v).length) return null;
        return { data: v, ts: 0 };
    } catch (e) {
        return null;
    }
}
function jvWriteMirrorSetting(settingObj) {
    try {
        if (typeof GM_setValue !== "function") return false;
        if (!settingObj || "object" != typeof settingObj || Array.isArray(settingObj)) return false;
        if (!Object.keys(settingObj).length) return false;
        GM_setValue(JV_SYNC_SETTING_KEY, { __jv_ts: Date.now(), data: settingObj });
        return true;
    } catch (e) {
        return false;
    }
}

/* F-6（063 §二）：写库路径按归一 key 命中，而不是 toLowerCase 字面比较。
   背景：`_handleSingleCar` 原来 `carList.find(item => String(item.carNum).toLowerCase() === carNum2)`，
   于是 `mium-1410` 与 `300MIUM-1410`、`t38-057` 与 `t-38057`、`fc2-5008370` 与 `fc2-ppv-5008370`
   都会各落一条（实测存量库 43144 条里已有 43 组 / 86 条这类重复）。
   为了不把 O(n) 的 key 计算塞进每条写入，这里给 carList 数组挂一个「归一 key → 记录」的缓存索引：
   首次 O(n) 建索引，之后 O(1) 命中；push 新记录时增量维护，避免批量写变成 O(n²)。
   索引挂在数组对象上，`getCarList()` 返回的是 copyObj 副本，不会把索引泄漏出去。 */
const JV_CARLIST_KEY_INDEX = (typeof Symbol === "function") ? Symbol("jvCarListKeyIndex") : "__jvCarListKeyIndex";
function jvCarListKeyOf(carNum) {
    try { return String(jvCarCodeKey(carNum) || ""); } catch (e) { return String(carNum == null ? "" : carNum).toLowerCase(); }
}
function jvCarListKeyIndex(carList) {
    if (!Array.isArray(carList)) return null;
    let box = null;
    try { box = carList[JV_CARLIST_KEY_INDEX]; } catch (e) { box = null; }
    if (box && box.map && box.len === carList.length) return box.map;
    const map = new Map();
    for (let i = 0; i < carList.length; i++) {
        const it = carList[i];
        if (!it) continue;
        const k = jvCarListKeyOf(it.carNum);
        if (!k) continue;
        if (!map.has(k)) map.set(k, it);
    }
    try { carList[JV_CARLIST_KEY_INDEX] = { len: carList.length, map: map }; } catch (e) {}
    return map;
}
function jvCarListKeyIndexAdd(carList, key, item) {
    if (!Array.isArray(carList) || !key || !item) return;
    let box = null;
    try { box = carList[JV_CARLIST_KEY_INDEX]; } catch (e) { box = null; }
    if (!box || !box.map) return;
    if (!box.map.has(key)) box.map.set(key, item);
    try { box.len = carList.length; } catch (e) {}
}
function jvCarListFindByKey(carList, carNum) {
    if (!Array.isArray(carList)) return null;
    const key = jvCarListKeyOf(carNum);
    if (!key) return null;
    const map = jvCarListKeyIndex(carList);
    if (map) {
        const hit = map.get(key);
        if (hit) return hit;
    }
    /* 索引没命中时回退线性扫（例如外部直接改写了数组内容导致索引过期） */
    for (let i = 0; i < carList.length; i++) {
        const it = carList[i];
        if (it && jvCarListKeyOf(it.carNum) === key) return it;
    }
    return null;
}
let StorageManager = class _StorageManager {
    constructor() {
        obj = this, (member = _StorageManager_instances).has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
        var obj, member, value;
        __publicField(this, "car_list_key", "car_list");
        __publicField(this, "filter_keyword_title_key", "filter_keyword_title");
        __publicField(this, "filter_keyword_review_key", "filter_keyword_review");
        __publicField(this, "code_filter_rule_list_key", "code_filter_rule_list");
        __publicField(this, "setting_key", "setting");
        __publicField(this, "blacklist_key", "blacklist");
        __publicField(this, "blacklist_car_list_key", "blacklist_car_list");
        __publicField(this, "favorite_actresses_key", "favorite_actresses");
        __publicField(this, "highlighted_tags_key", "highlighted_tags");
        __publicField(this, "forage", localforage.createInstance({
            driver: localforage.INDEXEDDB,
            name: "JAV-MultiTag",
            version: 1,
            storeName: "appData"
        }));
        /* 第二梯队 §2：旧库只读实例，仅供一次性迁移读取；迁移完成后不再使用。 */
        __publicField(this, "legacyForage", localforage.createInstance({
            driver: localforage.INDEXEDDB,
            name: "JAV-JHS",
            version: 1,
            storeName: "appData"
        }));
        __publicField(this, "cacheCarList", null);
        __publicField(this, "cacheBlacklistCarList", null);
        __publicField(this, "cacheFavoriteActressList", null);
        __publicField(this, "cacheSettingObj", null);
        if (_StorageManager.instance) throw new Error("StorageManager已被实例化过了!");
        _StorageManager.instance = this;
    }
    async getCarList() {
        if (this.cacheCarList) return utils.copyObj(this.cacheCarList);
        this.cacheCarList = await this.forage.getItem(this.car_list_key) || [];
        return utils.copyObj(this.cacheCarList);
    }
    async getCar(carNum2) {
        return jvCarListFindByKey(await this.getCarList(), carNum2);
    }
    _handleSingleCar(carParam, carList, idempotentDuplicate) {
        let {carNum: carNum2, url: url, names: names, actionType: actionType, publishTime: publishTime, starId: starId} = carParam;
        if (!carNum2) {
            show.error("番号为空!");
            throw new Error("番号为空!");
        }
        // 批次二 T2-CASEDEDUP：番号统一小写归一化（与 getCar 的大小写不敏感比较一致）。
        // 历史数据里可能已有大写番号，查找仍用 toLowerCase 比较兼容；新建一律存小写，避免同番号大小写变体落两条。
        carNum2 = String(carNum2).toLowerCase();
        /* F-6：归一 key —— `200GANA-1234` 与 `GANA-1234`、`T38-057` 与 `T-38057`、`FC2-5008370` 与
           `fc2-ppv-5008370` 视为同一条，写库只更新不新增。落库的 carNum 仍按「先到者保留」原则，
           不主动改写历史书写形态（列表渲染用的是 jvCarCodeKey，两种写法都能正确匹配）。 */
        const carKey2 = jvCarListKeyOf(carNum2);
        if (!url) {
            show.error("url为空!");
            throw new Error("url为空!");
        }
        url.includes("http") || (url = window.location.origin + url);
        names && (names = names.trim());
        let carData = jvCarListFindByKey(carList, carNum2);
        if (carData) {
            names && (carData.names = names);
            url && (carData.url = url);
            publishTime && (carData.publishTime = publishTime);
            carData.updateDate = utils.getNowStr();
        } else {
            let nowStr = utils.getNowStr();
            carData = {
                carNum: carNum2,
                url: url,
                names: names,
                status: "",
                createDate: nowStr,
                updateDate: nowStr,
                publishTime: publishTime
            };
            starId && (carData.starId = starId);
            carList.push(carData);
            jvCarListKeyIndexAdd(carList, carKey2, carData);
        }
        switch (actionType) {
          case Status_FILTER:
            if (carData.status === Status_FILTER) {
                // 批次二 BATCHBL-ABORT：批量屏蔽场景重复项幂等跳过（不抛错），避免单条重复中断整批。
                // 单条手动操作入口仍保留原提示/抛错语义（idempotentDuplicate 默认 falsy）。
                if (idempotentDuplicate) { clog.log(`番号已在屏蔽列表中, 跳过: ${carNum2}`); return; }
                const msg2 = `${carNum2} 已在屏蔽列表中`;
                show.error(msg2);
                throw new Error(msg2);
            }
            carData.status = Status_FILTER;
            break;

          case Status_FAVORITE:
            if (carData.status === Status_FAVORITE) {
                // 批次二 BATCHBL-ABORT：同上，批量入口幂等跳过重复收藏项。
                if (idempotentDuplicate) { clog.log(`番号已在收藏列表中, 跳过: ${carNum2}`); return; }
                const msg2 = `${carNum2} 已在收藏列表中`;
                show.error(msg2);
                throw new Error(msg2);
            }
            carData.status = Status_FAVORITE;
            break;

          case Status_HAS_DOWN:
            carData.status = Status_HAS_DOWN;
            break;

          case Status_HAS_WATCH:
            carData.status = Status_HAS_WATCH;
            break;

          case Status_NO_RES:
            carData.status = Status_NO_RES;
            break;

          case Status_WAIT_DOWN:
            carData.status = Status_WAIT_DOWN;
            break;

          default:
            const msg = "actionType错误, 请联系作者更正: " + actionType;
            show.error(msg);
            throw new Error(msg);
        }
    }
    async saveCar(carData) {
        const carList = await this.forage.getItem(this.car_list_key) || [];
        this._handleSingleCar(carData, carList);
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.car_list_key, carList);
        await this.removeNewVideoList([ carData.carNum ]);
    }
    async updateCarInfo(carParam) {
        let {carNum: carNum2, url: url, names: names, actionType: actionType, publishTime: publishTime, remark: remark} = carParam;
        if (!carNum2) {
            show.error("番号为空!");
            throw new Error("番号为空!");
        }
        if (!url) {
            show.error("url为空!");
            throw new Error("url为空!");
        }
        names && (names = names.trim());
        const carList = await this.forage.getItem(this.car_list_key) || [];
        let carData = jvCarListFindByKey(carList, carNum2);
        if (!carData) {
            const msg = "数据不存在: " + carNum2;
            show.error(msg);
            throw new Error(msg);
        }
        carData.names = names;
        carData.url = url;
        carData.remark = remark;
        carData.updateDate = utils.getNowStr();
        switch (actionType) {
          case Status_FILTER:
            carData.status = Status_FILTER;
            break;

          case Status_FAVORITE:
            carData.status = Status_FAVORITE;
            break;

          case Status_HAS_DOWN:
            carData.status = Status_HAS_DOWN;
            break;

          case Status_HAS_WATCH:
            carData.status = Status_HAS_WATCH;
            break;

          case Status_NO_RES:
            carData.status = Status_NO_RES;
            break;

          case Status_WAIT_DOWN:
            carData.status = Status_WAIT_DOWN;
            break;

          default:
            const msg = "actionType错误, 请联系作者更正: " + actionType;
            show.error(msg);
            throw new Error(msg);
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.car_list_key, carList);
    }
    async saveCarList(carRecords) {
        if (!carRecords || !Array.isArray(carRecords) || 0 === carRecords.length) {
            show.error("记录列表为空!");
            throw new Error("记录列表为空!");
        }
        const carList = await this.forage.getItem(this.car_list_key) || [];
        for (const record of carRecords) try {
            this._handleSingleCar(record, carList);
        } catch (error) {
            throw error;
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.car_list_key, carList);
    }
    async removeNewVideoList(carNumList) {
        const favoriteActressesList = await this.getFavoriteActressList();
        let hasAnyListBeenModified = !1;
        const updatedActressList = favoriteActressesList.map((actress => {
            if (!actress.newVideoList || !Array.isArray(actress.newVideoList)) return actress;
            const newFilteredVideoList = actress.newVideoList.filter((carNumString => {
                const isRemoved = carNumList.includes(carNumString);
                if (isRemoved) {
                    clog.log("移除关联女优新作品", actress.name, carNumString);
                    hasAnyListBeenModified = !0;
                }
                return !isRemoved;
            }));
            return {
                ...actress,
                newVideoList: newFilteredVideoList
            };
        }));
        hasAnyListBeenModified && await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.favorite_actresses_key, updatedActressList);
    }
    async removeCar(carNum2) {
        const carList = await this.getCarList(), initialLength = carList.length;
        const _rmKey = jvCarListKeyOf(carNum2);
        const updatedList = carList.filter((car => jvCarListKeyOf(car.carNum) !== _rmKey));
        if (updatedList.length === initialLength) {
            show.error(`${carNum2} 不存在`);
            return !1;
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.car_list_key, updatedList);
        return !0;
    }
    async batchRemoveCars(carNumList) {
        if (!carNumList || 0 === carNumList.length) throw new Error("未传入参数");
        const carList = await this.getCarList(), initialLength = carList.length;
        const carNumsSet = new Set(carNumList.map((x => String(x == null ? "" : x))));
        /* F-6：字面命中或归一 key 命中都算（批量删除也能删掉别的书写形态） */
        const carKeysSet = new Set(carNumList.map((x => jvCarListKeyOf(x))));
        const updatedList = carList.filter((car => !carNumsSet.has(car.carNum) && !carKeysSet.has(jvCarListKeyOf(car.carNum)))), removedCount = initialLength - updatedList.length;
        if (0 === removedCount) return removedCount;
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.car_list_key, updatedList);
        return removedCount;
    }
    async getBlacklist() {
        return await this.forage.getItem(this.blacklist_key) || [];
    }
    async addBlacklistItem(item) {
        let {starId: starId, name: name2, allName: allName, role: role, movieType: movieType, url: url} = item;
        if (!starId) throw new Error("缺失starId");
        if (!name2) throw new Error("缺失name");
        if (!role) throw new Error("缺失role");
        const blacklist = await this.getBlacklist(), existData = blacklist.find((item2 => item2.starId === starId));
        if (existData) {
            existData.url = url;
            existData.role = role;
            existData.movieType = movieType;
            clog.log("更新黑名单演员信息", existData);
        } else {
            const info = {
                starId: starId,
                name: name2,
                allName: allName || [ name2 ],
                createTime: utils.getNowStr(),
                role: role,
                movieType: movieType,
                url: url
            };
            blacklist.push(info);
            clog.log("增加黑名单演员信息", info);
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_key, blacklist);
    }
    async updateBlacklistItem(item) {
        if (!item || !item.starId) throw new Error("参数不全");
        const filterActorActressInfoList = await this.getBlacklist(), waitUpdateObj = filterActorActressInfoList.find((i => i.starId === item.starId));
        if (!waitUpdateObj) throw new Error(`未找到黑名单演员信息:${item.name} ${item.starId}`);
        item.checkTime && (waitUpdateObj.checkTime = item.checkTime);
        item.lastPublishTime && (waitUpdateObj.lastPublishTime = item.lastPublishTime);
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_key, filterActorActressInfoList);
    }
    async deleteBlacklistItem(starId) {
        const blacklist = await this.getBlacklist(), updatedList = blacklist.filter((item => item.starId !== starId));
        blacklist.length !== updatedList.length && await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_key, updatedList);
    }
    async getBlacklistCarList() {
        if (this.cacheBlacklistCarList && this.cacheBlacklistCarList.length > 0) return utils.deepFreeze(this.cacheBlacklistCarList);
        this.cacheBlacklistCarList = await this.forage.getItem(this.blacklist_car_list_key) || [];
        setTimeout((() => {
            utils.deepFreeze(this.cacheBlacklistCarList);
        }), 0);
        return this.cacheBlacklistCarList;
    }
    async batchSaveBlacklistCarList(carDataList) {
        const carList = await this.getCarList();
        let blacklistCarList = await this.getBlacklistCarList(), hasChanged = !1, copyBlacklistCarList = null, carNumList = [];
        for (const carData of carDataList) {
            // 批次二 T2-CASEDEDUP：去重比较统一大小写，避免 XRW-644 / xrw-644 变体重复落库。
            let normalizedCarNum = String(carData.carNum || "").toLowerCase();
            let existBlacklistCarData = blacklistCarList.find((item => String(item.carNum || "").toLowerCase() === normalizedCarNum));
            if (existBlacklistCarData) {
                console.log("已在鉴定记录中", existBlacklistCarData);
                continue;
            }
            let existCarData = carList.find((item => String(item.carNum || "").toLowerCase() === normalizedCarNum));
            if (existCarData) console.log("已在鉴定记录中", existCarData); else {
                copyBlacklistCarList || (copyBlacklistCarList = utils.copyObj(blacklistCarList));
                // 批次二 BATCHBL-ABORT：以幂等模式写入，重复项跳过而非抛错，保证整批不中断。
                this._handleSingleCar(carData, copyBlacklistCarList, true);
                clog.log(`屏蔽演员番号: <span style="color: #f40">${carData.names} ${carData.carNum}</span>`);
                hasChanged = !0;
                carNumList.push(carData.carNum);
            }
        }
        if (hasChanged) {
            if (!copyBlacklistCarList) throw new Error("程序异常, 黑名单番号数据对象为空!");
            await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_car_list_key, copyBlacklistCarList);
            await this.removeNewVideoList(carNumList);
        }
    }
    async removeBlacklistCarList(starId) {
        const filterActorActressCarList = await this.getBlacklistCarList(), newList = filterActorActressCarList.filter((car => car.starId !== starId));
        newList.length !== filterActorActressCarList.length && await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_car_list_key, newList);
    }
    async batchRemoveBlacklistCars(carNumList) {
        if (!carNumList || 0 === carNumList.length) throw new Error("未传入参数");
        const blacklistCarList = await this.getBlacklistCarList(), initialLength = blacklistCarList.length, carNumsSet = new Set(carNumList), updatedList = blacklistCarList.filter((car => !carNumsSet.has(car.carNum))), removedCount = initialLength - updatedList.length;
        if (0 === removedCount) return removedCount;
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.blacklist_car_list_key, updatedList);
        return removedCount;
    }
    async getFavoriteActressList() {
        if (this.cacheFavoriteActressList) return utils.copyObj(this.cacheFavoriteActressList);
        this.cacheFavoriteActressList = await this.forage.getItem(this.favorite_actresses_key) || [];
        return utils.copyObj(this.cacheFavoriteActressList);
    }
    async addFavoriteActressList(actressList) {
        const favoriteActressesInfoList = await this.getFavoriteActressList();
        let resultCount = 0;
        for (const actress of actressList) {
            let {starId: starId, name: name2, allName: allName, avatar: avatar, lastCheckTime: lastCheckTime, lastPublishTime: lastPublishTime, actressType: actressType} = actress;
            if (!starId) throw new Error("缺失starId");
            if (!name2) throw new Error("缺失name");
            allName || (allName = [ name2 ]);
            const uncensoredText = "(無碼)";
            if (!actressType) {
                actressType = name2.includes(uncensoredText) || allName.some((element => element.includes(uncensoredText))) ? "uncensored" : "censored";
            }
            name2 = name2.replace(uncensoredText, "");
            allName = allName.map((n => n.replace(uncensoredText, "")));
            let favoriteActresses = favoriteActressesInfoList.find((item => item.starId === starId));
            if (favoriteActresses) {
                if ((!favoriteActresses.avatar || !favoriteActresses.avatar.includes("https")) && avatar) {
                    clog.log(avatar);
                    favoriteActresses.avatar = avatar;
                    clog.log(`<span style="color: #f40">补全女优头像: ${name2}</span>`);
                    resultCount++;
                }
                if (!favoriteActresses.actressType && actressType) {
                    favoriteActresses.actressType = actressType;
                    clog.log(`<span style="color: #f40">补全女优类别: ${name2} ${actressType}</span>`);
                    resultCount++;
                }
                if (favoriteActresses.name.includes(uncensoredText)) {
                    favoriteActresses.name = name2;
                    favoriteActresses.allName = allName;
                    clog.log(`<span style="color: #f40">更正女优名字: ${name2} ${allName}</span>`);
                    resultCount++;
                }
                continue;
            }
            const nowStr = utils.getNowStr();
            favoriteActressesInfoList.push({
                starId: starId,
                name: name2,
                allName: allName,
                avatar: avatar,
                lastCheckTime: lastCheckTime,
                lastPublishTime: lastPublishTime,
                createDate: nowStr,
                updateDate: nowStr,
                actressType: actressType
            });
            clog.log(`<span style="color: #f40">同步JavDB已收藏的演员: ${name2}</span>`);
            resultCount++;
        }
        resultCount > 0 ? await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.favorite_actresses_key, favoriteActressesInfoList) : clog.log("信息已记录, 无需要进行同步收藏的演员");
        return resultCount;
    }
    async removeFavoriteActress(starId) {
        const favoriteActressesInfoList = await this.getFavoriteActressList(), initialLength = favoriteActressesInfoList.length, updatedList = favoriteActressesInfoList.filter((car => car.starId !== starId));
        if (updatedList.length === initialLength) {
            clog.error(`移除演员失败, ${starId} 不存在`);
            return !1;
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.favorite_actresses_key, updatedList);
        return !0;
    }
    async updateFavoriteActress(actress) {
        const favoriteActressesInfoList = await this.getFavoriteActressList(), {starId: starId, name: name2, allName: allName, avatar: avatar, lastCheckTime: lastCheckTime, newVideoList: newVideoList, lastPublishTime: lastPublishTime, actressType: actressType, remark: remark} = actress;
        if (!starId) throw new Error("缺失starId");
        let favoriteActresses = favoriteActressesInfoList.find((item => item.starId === starId));
        if (!favoriteActresses) {
            clog.error("未找到演员信息", starId, name2);
            return !1;
        }
        name2 && (favoriteActresses.name = name2);
        allName && (favoriteActresses.allName = allName);
        avatar && (favoriteActresses.avatar = avatar);
        null != actressType && (favoriteActresses.actressType = actressType);
        lastCheckTime && (favoriteActresses.lastCheckTime = lastCheckTime);
        newVideoList && (favoriteActresses.newVideoList = newVideoList);
        lastPublishTime && (favoriteActresses.lastPublishTime = lastPublishTime);
        remark && (favoriteActresses.remark = remark);
        favoriteActresses.updateDate = utils.getNowStr();
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.favorite_actresses_key, favoriteActressesInfoList);
    }
    async getHighlightedTags() {
        return await this.forage.getItem(this.highlighted_tags_key) || [];
    }
    async setHighlightedTags(highlightedTags) {
        return await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.highlighted_tags_key, highlightedTags);
    }
    async saveTitleFilterKeyword(keywords) {
        await __privateMethod(this, _StorageManager_instances, saveFilterItem_fn).call(this, keywords, this.filter_keyword_title_key, "标题关键词");
        if (Array.isArray(keywords)) return null;
        const favoriteActressesList = await this.getFavoriteActressList();
        let hasAnyListBeenModified = !1;
        const updatedActressList = favoriteActressesList.map((actress => {
            if (!actress.newVideoList || !Array.isArray(actress.newVideoList)) return actress;
            const newFilteredVideoList = actress.newVideoList.filter((carNumString => {
                const isRemoved = carNumString.startsWith(keywords);
                if (isRemoved) {
                    clog.log("移除关联女优新作品", actress.name, carNumString);
                    hasAnyListBeenModified = !0;
                }
                return !isRemoved;
            }));
            return {
                ...actress,
                newVideoList: newFilteredVideoList
            };
        }));
        hasAnyListBeenModified && await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.favorite_actresses_key, updatedActressList);
    }
    async getTitleFilterKeyword() {
        return await this.forage.getItem(this.filter_keyword_title_key) || [];
    }
    async getCodeFilterRules() {
        return await this.forage.getItem(this.code_filter_rule_list_key) || [];
    }
    async saveCodeFilterRules(rules) {
        return await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.code_filter_rule_list_key, Array.isArray(rules) ? rules : []);
    }
    async getReviewFilterKeywordList() {
        return await this.forage.getItem(this.filter_keyword_review_key) || [];
    }
    async saveReviewFilterKeyword(keywords) {
        return __privateMethod(this, _StorageManager_instances, saveFilterItem_fn).call(this, keywords, this.filter_keyword_review_key, "评论关键词");
    }
    async getSetting(attribute = null, defaultVal) {
        if (!this.cacheSettingObj) {
            let localObj = await this.forage.getItem(this.setting_key) || {};
            let localTs = 0;
            try { localTs = Number(await this.forage.getItem(JV_SYNC_SETTING_TS_KEY)) || 0; } catch (e) {}
            /* R-21 + R-34：跨站镜像改成「最新写入方胜出」。
               R-21 原本只在「本域设置为空」时才拉一次镜像，结果每个 origin 一旦有旧设置就再也不看镜像，
               用户在 A 站改的键在 B 站读不到（真机：comboRenderLinksHotKey 在 javdb=tt、sukebei=ee）。
               现在只要镜像比本域新就采纳，并回写本地（含时间戳）。本地为空时必然采纳，语义向后兼容。 */
            const mirrorObj = jvReadMirrorSetting();
            if (mirrorObj && (mirrorObj.ts > localTs || !Object.keys(localObj).length)) {
                localObj = mirrorObj.data;
                localTs = mirrorObj.ts || localTs;
                try {
                    await this.forage.setItem(this.setting_key, localObj);
                    await this.forage.setItem(JV_SYNC_SETTING_TS_KEY, localTs);
                } catch (e) {}
            }
            this.cacheSettingObj = localObj;
        }
        let settingObj = utils.copyObj(this.cacheSettingObj);
        if (null === attribute) return settingObj;
        const value = settingObj[attribute];
        return value ? "true" === value || "false" === value ? "true" === value.toLowerCase() : "string" != typeof value || "" === value.trim() || isNaN(Number(value)) ? value : Number(value) : defaultVal;
    }
    async saveSetting(settingObj) {
        if (!settingObj) {
            show.error("设置对象为空");
            return;
        }
        await __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, this.setting_key, settingObj);
        /* R-21 + R-34：保存后镜像回 GM 并写时间戳，其它站点下次读取时以「最新」为准。 */
        try {
            const ts = Date.now();
            if (jvWriteMirrorSetting(settingObj)) {
                try { await this.forage.setItem(JV_SYNC_SETTING_TS_KEY, ts); } catch (e0) {}
            } else {
                jvWarn("设置跨站镜像写入跳过（GM 存储不可用或内容为空）");
            }
        } catch (e) {}
    }
    async saveSettingItem(key, value) {
        if (!key) {
            show.error("key 不能为空");
            return;
        }
        let settingObj = await this.getSetting();
        settingObj[key] = value;
        await this.saveSetting(settingObj);
    }
    async importData(jsonData) {
        await this.forage.clear();
        const importPromises = [];
        for (const key in jsonData) {
            const value = jsonData[key], setPromise = __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, key, value);
            importPromises.push(setPromise);
        }
        await Promise.all(importPromises);
    }
    async exportData() {
        const dataMap = {};
        await this.forage.iterate(((value, key) => {
            dataMap[key] = value;
        }));
        if (0 === Object.keys(dataMap).length) throw new Error("没有可导出的数据");
        return dataMap;
    }
    /* === V2 安全零件（P0）：导入白名单 / 导出凭据过滤 / 迁移护栏 === */
    getSafeDataKeys() {
        return ["car_list", "filter_keyword_title", "filter_keyword_review", "code_filter_rule_list", "setting", "blacklist", "blacklist_car_list", "favorite_actresses", "highlighted_tags"];
    }
    getCredentialKeys() {
        return ["webDavUrl", "webDavUsername", "webDavPassword", "webDavUrl2", "webDavUsername2", "webDavPassword2", "access_token", "token", "password", "username"];
    }
    async importDataSafe(jsonData) {
        if (!jsonData || "object" != typeof jsonData || Array.isArray(jsonData)) throw new Error("导入数据格式非法");
        const dataVersion = jsonData.migrationVersion || jsonData.dataVersion || jsonData.version;
        if (dataVersion && !MIGRATION_MIN_VERSION_OK(dataVersion)) throw new Error(`数据版本 ${dataVersion} 低于最低迁移版本 ${MIGRATION_MIN_VERSION}，拒绝导入`);
        const whiteList = this.getSafeDataKeys(), invalidKeys = Object.keys(jsonData).filter((k => !whiteList.includes(k)));
        invalidKeys.length && clog.log("V2 安全导入: 已忽略非白名单键", invalidKeys.join(", "));
        const cleanData = {};
        whiteList.forEach((k => {
            if (Object.prototype.hasOwnProperty.call(jsonData, k)) cleanData[k] = jsonData[k];
        }));
        await this.forage.clear();
        const importPromises = [];
        for (const key in cleanData) {
            const value = cleanData[key], setPromise = __privateMethod(this, _StorageManager_instances, setItem_fn).call(this, key, value);
            importPromises.push(setPromise);
        }
        await Promise.all(importPromises);
        return {
            imported: Object.keys(cleanData),
            ignored: invalidKeys
        };
    }
    async exportDataSafe() {
        const dataMap = await this.exportData(), credKeys = this.getCredentialKeys();
        if (dataMap[this.setting_key] && "object" == typeof dataMap[this.setting_key]) {
            const cleanSetting = {...dataMap[this.setting_key]};
            credKeys.forEach((k => delete cleanSetting[k]));
            dataMap[this.setting_key] = cleanSetting;
        }
        return dataMap;
    }
};

const MIGRATION_MIN_VERSION = "1.0.0";
function MIGRATION_MIN_VERSION_OK(dataVersion) {
    if (!dataVersion) return true;
    try {
        const parse = v => String(v).split(".").map(n => parseInt(n, 10) || 0);
        const a = parse(dataVersion), b = parse(MIGRATION_MIN_VERSION);
        for (let i = 0; i < 3; i++) {
            if (a[i] > b[i]) return true;
            if (a[i] < b[i]) return false;
        }
        return true;
    } catch (e) {
        return false;
    }
}

const apiUrl = "https://jdforrepam.com/api";

function buildSignature() {
    const curr = Math.floor(Date.now() / 1e3), stored_sign = localStorage.getItem("jhs_jdsignature");
    if (stored_sign) {
        const parts = stored_sign.split(".");
        if (3 === parts.length) {
            if (curr - parseInt(parts[0]) <= 300) return stored_sign;
        }
    }
    const sign = `${curr}.lpw6vgqzsp.${md5(`${curr}71cf27bb3c0bcdf207b64abecddc970098c7421ee7203b9cdae54478478a199e7d5a6e1a57691123c1a931c057842fb73ba3b3c83bcd69c17ccf174081e3d8aa`)}`;
    localStorage.setItem("jhs_jdsignature", sign);
    return sign;
}

const _updateImgServer = originalStr => originalStr.replace(/https:\/\/.*?\/rhe951l4q/g, "https://c0.jdbstatic.com"), javDbApi = {
    getReviews: async (movieId, pageNum = 1, pageSize = 20) => {
        let url = `${apiUrl}/v1/movies/${movieId}/reviews`, headers = {
            jdSignature: await buildSignature()
        };
        return (await gmHttp.get(url, {
            page: pageNum,
            sort_by: "hotly",
            limit: pageSize
        }, headers)).data.reviews;
    },
    searchMovie: async keyword => {
        let url = `${apiUrl}/v2/search`, headers = {
            "user-agent": "Dart/3.5 (dart:io)",
            "accept-language": "zh-TW",
            host: "jdforrepam.com",
            jdsignature: await buildSignature()
        }, params = {
            q: keyword,
            page: 1,
            type: "movie",
            limit: 1,
            movie_type: "all",
            from_recent: "false",
            movie_filter_by: "all",
            movie_sort_by: "relevance"
        };
        return (await gmHttp.get(url, params, headers)).data.movies;
    },
    searchMovieId: async carNum2 => {
        const otherSitePlugin = window.pluginManager.getBean("OtherSitePlugin"), url = `${await otherSitePlugin.getJavDbUrl()}/search?q=${null == carNum2 ? void 0 : carNum2.trim()}`, html = await gmHttp.get(url), $dom = utils.htmlTo$dom(html), itemSelector = otherSitePlugin.getSelector("javdb").itemSelector, $boxList = $dom.find(itemSelector);
        return otherSitePlugin.getBoxCarInfoList($boxList);
    },
    getMovieDetail: async movieId => {
        let url = `${apiUrl}/v4/movies/${movieId}`, headers = {
            jdSignature: await buildSignature()
        };
        const res = await gmHttp.get(url, null, headers);
        if (!res.data) {
            show.error("获取视频详情失败: " + res.message);
            throw new Error(res.message);
        }
        const movie = res.data.movie, preview_images = movie.preview_images, imgList = [];
        preview_images.forEach((item => {
            const newSrc = _updateImgServer(item.large_url);
            imgList.push(newSrc);
        }));
        return {
            movieId: movie.id,
            actors: movie.actors,
            duration: movie.duration,
            title: movie.origin_title,
            carNum: movie.number,
            score: movie.score,
            releaseDate: movie.release_date,
            watchedCount: movie.watched_count,
            imgList: imgList
        };
    },
    related: async (movieId, page = 1, limit = 20) => {
        let url = `${apiUrl}/v1/lists/related?movie_id=${movieId}&page=${page}&limit=${limit}`, headers = {
            jdSignature: await buildSignature()
        };
        const res = await gmHttp.get(url, null, headers), dataList = [];
        res.data.lists.forEach((item => {
            dataList.push({
                relatedId: item.id,
                name: item.name,
                movieCount: item.movies_count,
                collectionCount: item.collections_count,
                viewCount: item.views_count,
                createTime: utils.formatDate(item.created_at)
            });
        }));
        return dataList;
    },
    getMagnets: async movieId => {
        let url = `${apiUrl}/v1/movies/${movieId}/magnets`, headers = {
            jdSignature: await buildSignature()
        };
        return (await gmHttp.get(url, null, headers)).data.magnets;
    },
    playback: async (period = "daily", filter_by = "high_score") => {
        let url = `${apiUrl}/v1/rankings/playback?period=${period}&filter_by=${filter_by}`, headers = {
            jdSignature: await buildSignature()
        };
        return (await gmHttp.get(url, null, headers)).data.movies;
    },
    login: async (username, password) => {
        let url = `${apiUrl}/v1/sessions?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&device_uuid=04b9534d-5118-53de-9f87-2ddded77111e&device_name=iPhone&device_model=iPhone&platform=ios&system_version=17.4&app_version=official&app_version_number=1.9.29&app_channel=official`, headers = {
            "user-agent": "Dart/3.5 (dart:io)",
            "accept-language": "zh-TW",
            "content-type": "multipart/form-data; boundary=--dio-boundary-2210433284",
            jdsignature: await buildSignature()
        };
        return await gmHttp.post(url, null, headers);
    },
    top250: async (type = "all", type_value = "", page = 1, limit = 40) => {
        let url = `${apiUrl}/v1/movies/top?start_rank=1&type=${type}&type_value=${type_value}&ignore_watched=false&page=${page}&limit=${limit}`, headers = {
            "user-agent": "Dart/3.5 (dart:io)",
            "accept-language": "zh-TW",
            host: "jdforrepam.com",
            authorization: "Bearer " + localStorage.getItem("jhs_appAuthorization"),
            jdsignature: await buildSignature()
        };
        return await gmHttp.get(url, null, headers);
    },
    buildSignature: buildSignature,
    removeSignature: () => {
        localStorage.removeItem("jhs_jdsignature");
    },
    markDataListHtml: movies => {
        let moviesHtml = "";
        movies.forEach((movie => {
            const newSrc = _updateImgServer(movie.cover_url);
            moviesHtml += `\n            <div class="item" id="${movie.id}">\n                <a href="/v/${movie.id}" class="box" title="${movie.origin_title}">\n                    <div class="cover ">\n                        <img loading="lazy" src="${newSrc}" alt="">\n                    </div>\n                    <div class="video-title"><strong>${movie.number}</strong> ${movie.origin_title}</div>\n                    <div class="score" id="score_${movie.id}">\n                    </div>\n                    <div class="meta">\n                        ${movie.release_date}\n                    </div>\n                    <div class="tags has-addons">\n                       ${movie.has_cnsub ? '<span class="tag is-warning">含中字磁鏈</span>' : movie.magnets_count > 0 ? '<span class="tag is-success">含磁鏈</span>' : '<span class="tag is-info">无磁鏈</span>'}\n                       ${movie.new_magnets ? '<span class="tag is-info">今日新種</span>' : ""}\n                    </div>\n                </a>\n            </div>\n        `;
        }));
        return moviesHtml;
    }
};

class Utils {
    constructor() {
        __publicField(this, "intervalContainer", {});
        __publicField(this, "mimeTypes", {
            txt: "text/plain",
            html: "text/html",
            css: "text/css",
            csv: "text/csv",
            json: "application/json",
            xml: "application/xml",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            png: "image/png",
            gif: "image/gif",
            webp: "image/webp",
            svg: "image/svg+xml",
            pdf: "application/pdf",
            doc: "application/msword",
            docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            xls: "application/vnd.ms-excel",
            xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ppt: "application/vnd.ms-powerpoint",
            pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            zip: "application/zip",
            rar: "application/x-rar-compressed",
            "7z": "application/x-7z-compressed",
            mp3: "audio/mpeg",
            wav: "audio/wav",
            mp4: "video/mp4",
            webm: "video/webm",
            ogg: "audio/ogg"
        });
        __publicField(this, "timers", new Map);
        __publicField(this, "insertStyle", (css => {
            if (css) {
                -1 === css.indexOf("<style>") && (css = "<style>" + css + "</style>");
                $("head").append(css);
            }
        }));
        __publicField(this, "layerIndexStack", []);
        Utils.instance || (Utils.instance = this);
        return Utils.instance;
    }
    importResource(url) {
        let tag;
        if (url.indexOf("css") >= 0) {
            tag = document.createElement("link");
            tag.setAttribute("rel", "stylesheet");
            tag.href = url;
        } else {
            tag = document.createElement("script");
            tag.setAttribute("type", "text/javascript");
            tag.src = url;
        }
        document.documentElement.appendChild(tag);
    }
    openPage(url, title, shadeClose, event) {
        if (!url) throw new Error("未传入url");
        shadeClose = shadeClose ?? !0;
        if (event && (event.ctrlKey || event.metaKey)) {
            GM_openInTab(url.includes("http") ? url : window.location.origin + url, {
                insert: 0
            });
            return;
        }
        let finalUrl = url;
        url.includes("/actors/") || url.includes("/star/") || (finalUrl = url.includes("?") ? `${url}&hideNav=1` : `${url}?hideNav=1`);
        layer.open({
            type: 2,
            title: title,
            content: finalUrl,
            scrollbar: !1,
            shadeClose: shadeClose,
            area: this.getResponsiveArea([ "85%", "90%" ]),
            isOutAnim: !1,
            anim: -1,
            success: (layero, index) => {
                this.setupEscClose(index);
            }
        });
    }
    _handleGlobalEscKey(e) {
        if ("Escape" !== e.key && 27 !== e.keyCode) return;
        if (0 === this.layerIndexStack.length) return;
        const topLayerIndex = this.layerIndexStack[this.layerIndexStack.length - 1], $layer = $(`#layui-layer${topLayerIndex}`);
        let viewerExists = !1;
        if ($layer.find(".viewer-container").length > 0) viewerExists = !0; else {
            const iframe = $layer.find(`#layui-layer-iframe${topLayerIndex}`)[0];
            if (iframe && iframe.contentDocument) try {
                $(iframe.contentDocument).find(".viewer-container").length > 0 && (viewerExists = !0);
            } catch (error) {
                clog.warn("无法检查跨域 iframe 内的 .viewer-container");
            }
        }
        if (!viewerExists) {
            this.layerIndexStack.pop();
            layer.close(topLayerIndex);
        }
    }
    setupEscClose(layerIndex) {
        var _a2;
        if (!this._boundHandler) {
            this._boundHandler = this._handleGlobalEscKey.bind(this);
            $(document).off("keydown.globalLayerEsc");
            $(document).on("keydown.globalLayerEsc", this._boundHandler);
        }
        -1 === this.layerIndexStack.indexOf(layerIndex) && this.layerIndexStack.push(layerIndex);
        const $iframe = $(`#layui-layer-iframe${layerIndex}`), eventNamespace = `keydown.layerEsc${layerIndex}`;
        try {
            const iframeDocument = null == (_a2 = $iframe[0]) ? void 0 : _a2.contentDocument;
            if (iframeDocument) {
                if ("yes" === $iframe.attr("data-esc-bound")) return;
                $(iframeDocument).off(eventNamespace);
                $(iframeDocument).on(eventNamespace, this._boundHandler);
                $iframe.attr("data-esc-bound", "yes");
            }
        } catch (e) {
            clog.error("iframe监听失败 (跨域或未加载完毕):", e);
        }
    }
    closePage() {
        storageManager.getSetting("needClosePage", "yes").then((needClosePage => {
            if ("yes" !== needClosePage) return;
            parent.document.documentElement.style.overflow = "auto";
            [ ".layui-layer-shade", ".layui-layer-move", ".layui-layer" ].forEach((function(selector) {
                const elements = parent.document.querySelectorAll(selector);
                if (elements.length > 0) {
                    const elementToRemove = elements.length > 1 ? elements[elements.length - 1] : elements[0];
                    elementToRemove.parentNode.removeChild(elementToRemove);
                }
            }));
            window.close();
        }));
    }
    loopDetector(condition, after, detectInterval = 20, timeout = 1e4, runWhenTimeout = !0) {
        const uuid = Math.random(), start = (new Date).getTime(), stopAndRun = shouldRun => {
            clearInterval(this.intervalContainer[uuid]);
            shouldRun && after && after();
            delete this.intervalContainer[uuid];
        };
        this.intervalContainer[uuid] = setInterval((() => {
            const timeElapsed = (new Date).getTime() - start;
            condition() ? stopAndRun(!0) : timeElapsed >= timeout && stopAndRun(runWhenTimeout);
        }), detectInterval);
    }
    rightClick(container, targetSelector, callback) {
        let containerElement;
        "string" == typeof container ? containerElement = document.querySelector(container) : container instanceof HTMLElement && (containerElement = container);
        if (!containerElement) {
            console.warn("rightClick(), 容器无效或未提供，将使用 document.body 进行全局委托。");
            containerElement = document.body;
        }
        "string" == typeof targetSelector && "" !== targetSelector.trim() ? containerElement.addEventListener("contextmenu", (event => {
            const targetElement = event.target.closest(targetSelector);
            targetElement && callback(event, targetElement);
        })) : console.error("rightClick(), 必须提供有效的 targetSelector。");
    }
    q(event, msg, fun, cancelFun) {
        let x, y;
        if (event) {
            x = event.clientX - 130;
            y = event.clientY - 120;
        } else {
            x = window.innerWidth / 2 - 120;
            y = window.innerHeight / 2 - 120;
        }
        let confirmIndex = layer.confirm(msg, {
            offset: [ y, x ],
            title: "提示",
            btn: [ "确定", "取消" ],
            shade: 0,
            zIndex: 999999991
        }, (function() {
            fun && fun();
            layer.close(confirmIndex);
        }), (function() {
            cancelFun && cancelFun();
        }));
    }
    alert(event, msg, yesFun) {
        let offset;
        event && (offset = [ event.clientX - 200, event.clientY - 120 ]);
        let confirmIndex = layer.alert(msg, {
            offset: offset,
            shade: 0,
            zIndex: 999999991
        }, (function() {
            yesFun && yesFun();
            layer.close(confirmIndex);
        }));
    }
    getNowStr(dateSplitStr = "-", timeSplitStr = ":", dateString = null) {
        let now;
        now = dateString ? new Date(dateString) : new Date;
        const year = now.getFullYear(), month = String(now.getMonth() + 1).padStart(2, "0"), day = String(now.getDate()).padStart(2, "0"), hours = String(now.getHours()).padStart(2, "0"), minutes = String(now.getMinutes()).padStart(2, "0"), seconds = String(now.getSeconds()).padStart(2, "0");
        return `${[ year, month, day ].join(dateSplitStr)} ${[ hours, minutes, seconds ].join(timeSplitStr)}`;
    }
    formatDate(date, dateSplitStr = "-", timeSplitStr = ":") {
        let targetDate;
        if (date instanceof Date) targetDate = date; else {
            if ("string" != typeof date) throw new Error("Invalid date input: must be Date object or date string");
            targetDate = new Date(date);
            if (isNaN(targetDate.getTime())) throw new Error("Invalid date string");
        }
        const year = targetDate.getFullYear(), month = String(targetDate.getMonth() + 1).padStart(2, "0"), day = String(targetDate.getDate()).padStart(2, "0"), hours = String(targetDate.getHours()).padStart(2, "0"), minutes = String(targetDate.getMinutes()).padStart(2, "0"), seconds = String(targetDate.getSeconds()).padStart(2, "0");
        return `${[ year, month, day ].join(dateSplitStr)} ${[ hours, minutes, seconds ].join(timeSplitStr)}`;
    }
    getHourDifference(date1, date2) {
        const timestamp1 = date1.getTime(), timestamp2 = date2.getTime(), differenceInHours = Math.abs(timestamp2 - timestamp1) / 36e5;
        return Math.floor(differenceInHours);
    }
    download(data, fileName) {
        show.info("开始请求下载...");
        const fileExtension = fileName.split(".").pop().toLowerCase();
        let blob, mimeType = this.mimeTypes[fileExtension] || "application/octet-stream";
        if (data instanceof Blob) blob = data; else if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) blob = new Blob([ data ], {
            type: mimeType
        }); else if ("string" == typeof data && data.startsWith("data:")) {
            const byteString = atob(data.split(",")[1]), arrayBuffer = new ArrayBuffer(byteString.length), uintArray = new Uint8Array(arrayBuffer);
            for (let i = 0; i < byteString.length; i++) uintArray[i] = byteString.charCodeAt(i);
            blob = new Blob([ uintArray ], {
                type: mimeType
            });
        } else blob = new Blob([ data ], {
            type: mimeType
        });
        const url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout((() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }), 100);
    }
    smoothScrollToTop(duration = 500) {
        return new Promise((resolve => {
            const start = performance.now(), startPosition = window.pageYOffset;
            window.requestAnimationFrame((function scrollStep(timestamp) {
                const elapsed = timestamp - start, progress = Math.min(elapsed / duration, 1), easeInOutCubic = progress < .5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
                window.scrollTo(0, startPosition * (1 - easeInOutCubic));
                progress < 1 ? window.requestAnimationFrame(scrollStep) : resolve();
            }));
        }));
    }
    simpleId() {
        return crypto.randomUUID().replace("-", "");
    }
    isUrl(urlString) {
        try {
            new URL(urlString);
            return !0;
        } catch (_) {
            return !1;
        }
    }
    setHrefParam(key, val) {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set(key, val);
        window.history.pushState({}, "", newUrl.toString());
    }
    getUrlParam(url, key) {
        const searchString = url.split("?")[1];
        if (!searchString) return null;
        const regex = new RegExp(`(?:^|&)${key}=([^&]*)`), match = searchString.match(regex);
        let value = "";
        match && match[1] && (value = decodeURIComponent(match[1].replace(/\+/g, " ")));
        return value ? "true" === value || "false" === value ? "true" === value.toLowerCase() : "string" != typeof value || "" === value.trim() || isNaN(Number(value)) ? value : Number(value) : value;
    }
    setUrlParam(url, key, value) {
        if (null == value) {
            const regex2 = new RegExp(`([?&])${key}=[^&]*(&?)`, "i"), match = url.match(regex2);
            if (match) {
                let replacement = match[2] ? match[1] : "";
                "?" === match[1] && "" === match[2] ? replacement = "" : "?" === match[1] && "&" === match[2] ? replacement = "?" : "&" === match[1] && "" === match[2] ? replacement = "" : "&" === match[1] && "&" === match[2] && (replacement = "&");
                return url.replace(regex2, replacement).replace(/([?&])$/, "");
            }
            return url;
        }
        const urlParts = url.split("#"), baseUrl = urlParts[0], hash = urlParts[1] ? `#${urlParts[1]}` : "", encodedValue = encodeURIComponent(String(value)), regex = new RegExp("([?&])" + key + "=.*?(&|$)", "i");
        let separator = -1 !== baseUrl.indexOf("?") ? "&" : "?";
        return baseUrl.match(regex) ? baseUrl.replace(regex, "$1" + key + "=" + encodedValue + "$2") + hash : baseUrl + separator + key + "=" + encodedValue + hash;
    }
    reBuildSignature() {
        return javDbApi.buildSignature();
    }
    getResponsiveArea(defaultArea) {
        const screenWidth = window.innerWidth;
        return screenWidth >= 1200 ? defaultArea || this.getDefaultArea() : screenWidth >= 768 ? [ "70%", "90%" ] : [ "95%", "95%" ];
    }
    getDefaultArea() {
        return [ "85%", "90%" ];
    }
    isMobile() {
        const userAgent = navigator.userAgent.toLowerCase();
        return [ "iphone", "ipod", "ipad", "android", "blackberry", "windows phone", "nokia", "webos", "opera mini", "mobile", "mobi", "tablet" ].some((keyword => userAgent.includes(keyword)));
    }
    copyToClipboard(type, text) {
        navigator.clipboard.writeText(text).then((() => show.info(`${type}已复制到剪切板, ${text}`))).catch((err => console.error("复制失败: ", err)));
    }
    htmlTo$dom(html) {
        const parser = new DOMParser;
        return $(parser.parseFromString(html, "text/html"));
    }
    addCookie(cookieStr, options = {}) {
        const {maxAge: maxAge = 604800, path: path = "/", domain: domain = "", secure: secure = !1, sameSite: sameSite = "Lax"} = options;
        cookieStr.split(";").forEach((cookie => {
            const trimmed = cookie.trim();
            if (trimmed) {
                const parts = trimmed.split("=");
                if (parts.length >= 2 && parts[0].trim()) {
                    let cookieParts = [ `${parts[0].trim()}=${parts.slice(1).join("=")}` ];
                    maxAge > 0 && cookieParts.push(`max-age=${maxAge}`);
                    cookieParts.push(`path=${path}`);
                    domain && cookieParts.push(`domain=${domain}`);
                    secure && cookieParts.push("Secure");
                    sameSite && cookieParts.push(`SameSite=${sameSite}`);
                    console.log("document.cookie = '" + cookieParts.join("; ") + "'");
                    document.cookie = cookieParts.join("; ");
                }
            }
        }));
    }
    isHidden(el) {
        const element = el.jquery ? el[0] : el;
        return !element || (element.offsetWidth <= 0 && element.offsetHeight <= 0 || "none" === window.getComputedStyle(element).display);
    }
    time(label = "default", unit = "s", precision = 2) {
        if (this.timers.has(label)) {
            const timer = this.timers.get(label), elapsedTime = performance.now() - timer.startTime;
            let formattedTime, unitLabel;
            if ("s" === timer.unit) {
                formattedTime = (elapsedTime / 1e3).toFixed(timer.precision);
                unitLabel = "秒";
            } else {
                formattedTime = elapsedTime.toFixed(timer.precision);
                unitLabel = "毫秒";
            }
            this.timers.delete(label);
            return `${label}: ${formattedTime}${unitLabel}`;
        }
        this.timers.set(label, {
            startTime: performance.now(),
            unit: unit,
            precision: precision
        });
    }
    async sleep(ms = 1e3) {
        return new Promise((resolve => setTimeout(resolve, ms)));
    }
    genericSort(arr, sortRules, emptyLast = !0) {
        if (!Array.isArray(arr) || 0 === arr.length) return [];
        if (!Array.isArray(sortRules) || 0 === sortRules.length) return [ ...arr ];
        const sortedArr = [ ...arr ], safeDateConvert = value => {
            if (value instanceof Date) return value;
            if ("string" == typeof value) {
                const date = new Date(value);
                if (!isNaN(date.getTime())) return date;
            }
            return value;
        };
        return sortedArr.sort(((a, b) => {
            for (const rule of sortRules) {
                const {key: key, order: order = "asc"} = rule;
                let valA = a, valB = b;
                if (null != key) if ("function" == typeof key) {
                    valA = key(a);
                    valB = key(b);
                } else {
                    valA = a && "object" == typeof a ? a[key] : void 0;
                    valB = b && "object" == typeof b ? b[key] : void 0;
                }
                const dateA = safeDateConvert(valA), dateB = safeDateConvert(valB);
                let comparison = 0;
                const aIsNull = null == valA, bIsNull = null == valB;
                if (aIsNull && bIsNull) return 0;
                if (aIsNull) return emptyLast ? 1 : -1;
                if (bIsNull) return emptyLast ? 1 : -1;
                comparison = dateA instanceof Date && dateB instanceof Date ? dateA.getTime() - dateB.getTime() : "number" == typeof valA && "number" == typeof valB ? valA - valB : "string" == typeof valA && "string" == typeof valB ? valA.localeCompare(valB) : String(valA).localeCompare(String(valB));
                "desc" === order && (comparison *= -1);
                if (0 !== comparison) return comparison;
            }
            return 0;
        }));
    }
    async retry(fun, tryCount = 3) {
        var _a2, _b;
        let runCount = 0;
        for (;runCount < tryCount; ) try {
            const result = await fun();
            runCount > 0 && clog.debug(`[重试] 成功，共发起 ${runCount + 1} 次。`);
            return result;
        } catch (e) {
            let errorString = (null == (_b = null == (_a2 = e.response) ? void 0 : _a2.data) ? void 0 : _b.error) || e.message || String(e);
            errorString.startsWith("Error: ") && (errorString = errorString.replace("Error: ", ""));
            if (errorString.includes("Just a moment") || errorString.includes("重定向") || errorString.toLowerCase().includes("404 page not found") || errorString.toLowerCase().includes("已過期") || errorString.toLowerCase().includes("404 not found")) throw e;
            runCount++;
            if (runCount === tryCount) {
                clog.debug(`[重试] 达到最大重试次数 (${tryCount})，最终失败：`, e);
                throw e;
            }
            clog.debug(`[重试] 准备第 ${runCount + 1} 次重试, 错误信息: ${errorString}`);
        }
    }
    copyObj(data) {
        return JSON.parse(JSON.stringify(data));
    }
    deepFreeze(obj) {
        if (null === obj || "object" != typeof obj || Object.isFrozen(obj)) return obj;
        const propNames = Object.getOwnPropertyNames(obj);
        for (const name2 of propNames) {
            const value = obj[name2];
            value && "object" == typeof value && this.deepFreeze(value);
        }
        return Object.freeze(obj);
    }
}

unsafeWindow.utils = window.utils = new Utils;
/* ==== V2 番号跳转引擎（三色链接 + 多站跳转）====
   用户要但 V2 方案初版漏列，m02609/m02612 补入；样板见归档 054/017/056。
   按用户要求去掉 Alt 查 115；抗 D2：事件委托(document 一次) + 幂等注入(data-jv-injected) + MutationObserver 重扫。
   番号取数一律走 getBoxCarInfo / getPageInfo 唯一入口，不另造 DOM 识别层。
   三色普通/点过/查重命中 = #236ED0FF / #424F5FFF / #2A7B5FFF。 */
/* 真机修正 R-20（2026-11-26）：A 组 8 个轻量站上 window.clog 根本不存在——
   clog 只在 L3906 `if (isJavBus || isJavDb || isNewSite)` 分支里创建，轻量站三个条件全 false。
   原先 jv- 层与启动尾的 catch 里直接写 `clog.warn(...)`，一旦真的走进 catch 就会抛 ReferenceError，
   把整个启动 IIFE 打断 → jvBindDelegates / jvStartObserver / jvComboStart 全都不执行 →
   连击引擎没绑上 → 按 ee 打不开渲染门禁 → 页面上一个番号都不变色（真机复现就是这个现象）。
   统一走这里：有 clog 用 clog，没有就退 console；本函数自身永不抛异常。 */
function jvLog(level, args) {
    try {
        const c = (typeof clog !== "undefined" && clog) ? clog : null;
        if (c && typeof c[level] === "function") { c[level].apply(c, args); return; }
    } catch (e) {}
    try {
        const fn = (level === "error") ? console.error : (level === "warn" ? console.warn : console.log);
        fn.apply(console, args);
    } catch (e2) {}
}
function jvWarn() { jvLog("warn", Array.prototype.slice.call(arguments)); }
function jvInfo() { jvLog("log", Array.prototype.slice.call(arguments)); }
const JV_VISITED_KEY = "javmt_link_visited";
function jvReadVisited() {
    try {
        const v = JSON.parse(sessionStorage.getItem(JV_VISITED_KEY) || "[]");
        return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
}
function jvMarkVisited(code) {
    try {
        const arr = jvReadVisited();
        if (arr.indexOf(code) < 0) {
            arr.push(code);
            sessionStorage.setItem(JV_VISITED_KEY, JSON.stringify(arr));
        }
    } catch (e) {}
}
// 番号跳转配置同步缓存：settingObj 异步取回后写入此处，jvLinkCfg 同步读取，保持渲染链路同步语义。
let __jvLinkSettingCache = null;
/* R-38 一次性纠偏：旧版本把 `openLinkInSameTab` 的默认值写成 true（JEL 原文是 false），
   只要用户在设置面板里点过一次「保存」，这个错误的 true 就被固化进设置对象（真机实测存的是 "yes"）。
   之后无论默认值怎么改，老用户都还在走 `window.open(url, urlObj.origin)`——具名标签复用，
   连点两个番号后一个把前一个冲掉，正是用户 m00011 报的现象。
   这里做一次性迁移：见到固化的「开」就改回「关」（=JEL 默认），然后打标记不再重复。
   用户若确实想复用同名标签，重新勾选即可，之后不会被再改。 */
const JV_OPEN_TAB_MIGRATED_FLAG = "jv_open_tab_r38_migrated";
async function jvMigrateOpenLinkInSameTab() {
    try {
        let done = false;
        try { done = localStorage.getItem(JV_OPEN_TAB_MIGRATED_FLAG) === "1"; } catch (e) {}
        if (done) return;
        const s = await storageManager.getSetting();
        if (!s || "object" != typeof s) return;
        const v = s.openLinkInSameTab;
        const on = v === YES || v === true || v === "true" || v === 1 || v === "1";
        if (on) {
            s.openLinkInSameTab = NO;
            await storageManager.saveSetting(s);
            try { jvInfo("已把「番号跳转复用同名标签」改回关闭（对齐 Jellyfin 默认；需要复用请重新勾选）"); } catch (e2) {}
        }
        try { localStorage.setItem(JV_OPEN_TAB_MIGRATED_FLAG, "1"); } catch (e3) {}
    } catch (e) {
        try { jvWarn("同名标签默认值迁移跳过", e); } catch (e2) {}
    }
}
/* F-6（063 §二）：存量重复的一次性合并迁移。
   存量库 43144 条里已按归一 key 测出 43 组 / 86 条重复，全部来自三类书写差异：
     `T38-057` vs `T-38057`（14 组）、`021525-001` vs `021525_001`（8 组）、
     `FC2-5008370` vs `fc2-ppv-5008370`（约 21 组）。
   合并策略（保守，宁可少合不可误合）：
     1) 同 key 多条 → 保留「createDate 最早」那条为主记录（用户 m05914 未指定时按此默认），
        历史书写形态不动（列表渲染走 jvCarCodeKey，两种写法都能正确匹配）；
     2) 状态按 `filter > hasWatch > hasDown > favorite > waitDown > noRes > 空` 取最高优先级，
        保证「屏蔽 / 看过」不会被合并过程抹掉；
     3) url / names / publishTime / starId 只在主记录缺值时从被合并记录补入；
     4) updateDate 取各条最大值；
     5) 打 localStorage 标记 `jv_car_key_merge_r1` 保证只跑一次；合并前不做备份（用户已明确
        「挂账的问题你登记一下，有时间再修」并要求一次性做完，备份会额外写一个 8MB 的键）。
   失败时只记 warn、不影响页面其它功能。 */
const JV_CAR_KEY_MERGE_FLAG = "jv_car_key_merge_r1";
const JV_STATUS_MERGE_ORDER = ["filter", "hasWatch", "hasDown", "favorite", "waitDown", "noRes", ""];
function jvStatusMergeRank(st) {
    const i = JV_STATUS_MERGE_ORDER.indexOf(String(st == null ? "" : st));
    return i < 0 ? JV_STATUS_MERGE_ORDER.length : i;
}
function jvMergeDuplicateCarCodes(carList) {
    if (!Array.isArray(carList) || 0 === carList.length) return { list: carList, mergedGroups: 0, removed: 0 };
    const groups = new Map();
    for (let i = 0; i < carList.length; i++) {
        const it = carList[i];
        if (!it) continue;
        let k = "";
        try { k = String(jvCarCodeKey(it.carNum) || ""); } catch (e) { k = ""; }
        if (!k) k = "\u0000raw:" + String(it.carNum == null ? "" : it.carNum).toLowerCase();
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(it);
    }
    let mergedGroups = 0, removed = 0;
    const out = [], touched = new Set();
    for (let i = 0; i < carList.length; i++) {
        const it = carList[i];
        if (!it) continue;
        let k = "";
        try { k = String(jvCarCodeKey(it.carNum) || ""); } catch (e) { k = ""; }
        if (!k) k = "\u0000raw:" + String(it.carNum == null ? "" : it.carNum).toLowerCase();
        const members = groups.get(k);
        if (!members || members.length < 2) { out.push(it); continue; }
        if (touched.has(k)) continue;
        touched.add(k);
        mergedGroups++;
        /* 主记录：createDate 最早（空值排最后），同日按原数组顺序 */
        let main = members[0];
        for (let j = 1; j < members.length; j++) {
            const a = String(main.createDate || "9999-99-99 99:99:99");
            const b = String(members[j].createDate || "9999-99-99 99:99:99");
            if (b < a) main = members[j];
        }
        let bestStatus = String(main.status == null ? "" : main.status);
        const merged = { ...main };
        for (let j = 0; j < members.length; j++) {
            const m2 = members[j];
            if (m2 === main) continue;
            removed++;
            const st = String(m2.status == null ? "" : m2.status);
            if (jvStatusMergeRank(st) < jvStatusMergeRank(bestStatus)) bestStatus = st;
            if (!merged.url && m2.url) merged.url = m2.url;
            if (!merged.names && m2.names) merged.names = m2.names;
            if (!merged.publishTime && m2.publishTime) merged.publishTime = m2.publishTime;
            if (!merged.starId && m2.starId) merged.starId = m2.starId;
            if (!merged.remark && m2.remark) merged.remark = m2.remark;
            const ua = String(merged.updateDate || ""), ub = String(m2.updateDate || "");
            if (ub > ua) merged.updateDate = m2.updateDate;
        }
        merged.status = bestStatus;
        out.push(merged);
    }
    return { list: out, mergedGroups: mergedGroups, removed: removed };
}
async function jvMigrateDuplicateCarCodes() {
    try {
        let done = false;
        try { done = localStorage.getItem(JV_CAR_KEY_MERGE_FLAG) === "1"; } catch (e) {}
        if (done) return;
        const carList = await storageManager.forage.getItem(storageManager.car_list_key) || [];
        if (!Array.isArray(carList) || 0 === carList.length) {
            try { localStorage.setItem(JV_CAR_KEY_MERGE_FLAG, "1"); } catch (e) {}
            return;
        }
        const r = jvMergeDuplicateCarCodes(carList);
        if (r.mergedGroups > 0 && r.list.length !== carList.length) {
            await storageManager.forage.setItem(storageManager.car_list_key, r.list);
            try { storageManager.cacheCarList = null; } catch (e) {}
            try { jvInfo(`番号归一合并：合并 ${r.mergedGroups} 组重复，移除 ${r.removed} 条（${carList.length} → ${r.list.length}）`); } catch (e2) {}
        }
        try { localStorage.setItem(JV_CAR_KEY_MERGE_FLAG, "1"); } catch (e3) {}
    } catch (e) {
        try { jvWarn("番号归一合并迁移跳过", e); } catch (e2) {}
    }
}
async function jvLoadLinkSetting() {
    try { await jvMigrateOpenLinkInSameTab(); } catch (e) {}
    try { await jvMigrateDuplicateCarCodes(); } catch (e) {}
    try { __jvLinkSettingCache = await storageManager.getSetting(); } catch (e) {}
}
// 批次F #5：磁力链接独立配色。同步读取设置缓存（与 jvLinkCfg 同源），默认 #0369a1；非法值回落默认。
function jvMagnetColor() {
    const sv = (__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : {};
    const c = sv.jvMagnetColor;
    return (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : "#0369a1";
}
function jvLinkCfg() {
    const ov = (window.jvLinkCfgOverride && "object" == typeof window.jvLinkCfgOverride) ? window.jvLinkCfgOverride : {};
    const sv = (__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : {};
    // 优先级：window.jvLinkCfgOverride（兼容） > 设置面板保存值 > 硬编码默认。
    const pick = (ovKey, svKey, d) => {
        if (ov[ovKey] !== undefined && ov[ovKey] !== null && ov[ovKey] !== "") return ov[ovKey];
        if (sv[svKey] !== undefined && sv[svKey] !== null && sv[svKey] !== "") return sv[svKey];
        return d;
    };
    return {
        openSite: pick("openSite", "jvLinkOpenSite", "https://www.javbus.com/${code}"),
        secondarySite: pick("secondarySite", "jvLinkSecondarySite", "https://javdb.com/search?q=${code}"),
        fc2Site: pick("fc2Site", "jvLinkFc2Site", "https://sukebei.nyaa.si/user/offkab?q=${code}"),
        color: pick("linkColor", "jvLinkColor", "#236ED0FF"),
        visitedColor: pick("linkVisitedColor", "jvLinkVisitedColor", "#424F5FFF"),
        existColor: pick("linkExistColor", "jvLinkExistColor", "#2A7B5FFF"),
        /* R-38（用户 m00011：「只能打开一个网页？换个番号点击之前已经打开的就不要了，直接跳转了？」）：
           JEL 原文 `_参考资料/Jellyfin番号过滤/src/Jellyfin番号过滤.user.js:93` 把这个开关的默认值写成
           **false**（`openLinkInSameTab: false`，注释「是否尽量复用窗口，可以加快打开速度」），
           所以 JEL 默认每次点番号都新开标签，绝不抢走已开的页面。
           V2 之前把默认值翻成 true，于是默认就走 `window.open(url, urlObj.origin)`——origin 被浏览器当具名标签，
           连点两个番号第二个直接把第一个冲掉。这里逐字对齐 JEL：默认 false，复用只在用户主动勾选时生效。 */
        openLinkInSameTab: pick("openLinkInSameTab", "openLinkInSameTab", false),
        // 批次H #11：鼠标修饰键→站点分支可配置（默认保持旧行为零回归）。
        secondaryModKey: pick("secondaryModKey", "secondaryModKey", "shift"),
        selfModKey: pick("selfModKey", "selfModKey", "ctrl"),
        // 批次H #11：FC2 番号判定正则 + 500ms 连击窗口（默认保持旧行为）。
        fc2CodePattern: pick("fc2CodePattern", "fc2CodePattern", "^fc2[-_]?ppv|^fc2-"),
        comboIntervalMs: pick("comboIntervalMs", "comboIntervalMs", 500),
            // DISP-02：标题内「番号文本本体」可点（Jellyfin 式），默认开启
            titleCodeLink: pick("titleCodeLink", "enableTitleCodeLink", true),
        // DISP-01 方案B：EMBY 命中链接的专属配色（默认 Emby 绿，与「存在颜色」区分）。
        embyColor: pick("embyColor", "jvLinkEmbyColor", "#05b010"),
        // DISP-02：番号本体变可点链接（Jellyfin 风格），默认开启。
        linkifyText: pick("linkifyText", "jvLinkifyText", true),
        // 批 1-4（058 #1 条款2）：`🔗 番号 ⚪` 胶囊保留，但默认不渲染；番号本体链接化才是主形态。
        capsule: pick("capsuleEnabled", "capsuleEnabled", false)
    };
}
// 批次H #6：把 YES/NO 字符串或布尔统一判真。
function jvCfgTruthy(v) { return v === YES || v === true || v === "true" || v === 1 || v === "1"; }
/* R-36（用户 m00011：「只能打开一个网页？换个番号点击之前已经打开的就不要了，直接跳转了？」）：
   旧实现在 openLinkInSameTab=true（默认）时返回 `new URL(url).origin` 当 window.open 的 target。
   浏览器把任何「不是 _blank/_self/_top/_parent」的字符串当成 **具名标签**：
   target 相同 → 复用同一个标签并导航过去。于是连续点 ABP-340、MIJIA-001 两个番号，
   第一页被同一具名标签直接冲掉——这就是「换个番号之前打开的就不见了」的真凶。
   JEL 原文（`_参考资料/Jellyfin番号过滤/src/Jellyfin番号过滤.user.js:230-239`）只在
   「serverUrl 的 origin 恰好等于目标 origin」这条极窄分支才用 origin 作 target，其余一律 GM_openInTab 新建。
   V2 没有 serverUrl 这一档，故一律 _blank：每个番号一个新标签，绝不抢走已开的页面。 */
function jvOpenTarget(url, cfg) {
    return "_blank";
}
const JV_STATE_ICONS = Object.freeze({ filter: "🚫", noRes: "🔎", hasDown: "📥️", hasWatch: "🎬", favorite: "⭐", waitDown: "⏳" });
function jvStateIcon(status) { return JV_STATE_ICONS[status] || "⚪"; }
function jvApplyColor(a, color) {
    /* R-22（m04557）：胶囊已去掉边框与底色（对齐 JEL 的「番号就是正文里那段彩色文字」）。
       只写文字颜色——borderColor 与 1F 透明度背景会把番号画成一块高亮方块，与站内文本割裂。 */
    a.style.color = color;
}
/* 批 1-7（058 §1.2 条款7）：ss 还原语义对齐 JEL clearCommonMatchDoms——
   标题式链接（就地替换出来的）换回纯文本 + parent.normalize() 合并；
   胶囊式链接（追加进去的）直接摘除，不凭空留番号文字。同时清进程内映射与注入标记。 */
function jvRestoreLinks() {
    let n = 0;
    try {
        const links = Array.prototype.slice.call(document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link"));
        links.forEach(function (link) {
            try {
                const parent = link.parentNode;
                if (!parent) return;
                /* R-22：六态牌子已改为挂在链接内部，先摘内部；旧版遗留的兄弟节点也一并兼容。 */
                const innerIcon = (typeof link.querySelector === "function") ? link.querySelector(".jv-state-icon") : null;
                if (innerIcon && innerIcon.parentNode) innerIcon.parentNode.removeChild(innerIcon);
                const next = link.nextSibling;
                if (next && next.nodeType === 1 && next.classList && next.classList.contains("jv-state-icon")) parent.removeChild(next);
                const isTitle = !!(link.classList && link.classList.contains("jv-title-link"));
                /* R-22：番号被切成 <span> 包在站点自己的 <a> 里——还原只需把它换回文本节点，
                   站点 <a> 及其 href 原封不动。 */
                if (link.getAttribute("data-jv-ours-span")) {
                    parent.replaceChild(document.createTextNode(link.textContent || ""), link);
                    if (parent.normalize) parent.normalize();
                    n++;
                    return;
                }
                /* R-19 之二的安全阀：轻量站上被「就地升级」的 <a> 是站点自己的链接（不是我们造的容器），
                   ss 还原时绝不能 replaceChild/removeChild，否则整条站内链接会被抹掉。只摘标记、还原颜色。 */
                if (link.getAttribute("data-jv-keep-href")) {
                    try {
                        link.removeAttribute("data-jv-code");
                        link.removeAttribute("data-jv-status");
                        link.removeAttribute("data-jv-title-link");
                        link.removeAttribute("data-jv-light-link");
                        link.removeAttribute("data-jv-state-icon");
                        link.removeAttribute("data-jv-keep-href");
                        link.classList.remove("jv-title-link");
                        link.classList.remove("jv-light-link");
                        link.style.color = "";
                        link.title = "";
                        n++;
                    } catch (e) {}
                    return;
                }
                if (isTitle) parent.replaceChild(document.createTextNode(link.textContent || ""), link);
                else parent.removeChild(link);
                if (parent.normalize) parent.normalize();
                n++;
            } catch (e) {}
        });
        Array.prototype.forEach.call(document.querySelectorAll(".jv-state-icon"), function (sp) {
            try { if (sp.parentNode) sp.parentNode.removeChild(sp); } catch (e) {}
        });
        Array.prototype.forEach.call(document.querySelectorAll("[data-jv-injected]"), function (el) {
            try { el.removeAttribute("data-jv-injected"); } catch (e) {}
        });
        Array.prototype.forEach.call(document.querySelectorAll("[data-jv-emby]"), function (el) {
            try { el.removeAttribute("data-jv-emby"); } catch (e) {}
        });
        if (typeof jvClearOutline === "function") {
            Array.prototype.forEach.call(document.querySelectorAll('[data-jv-outline="1"]'), function (el) {
                try { jvClearOutline(el); } catch (e) {}
            });
        }
        try { if (window.__jvStatusMap) window.__jvStatusMap.clear(); } catch (e) {}
        try { if (window.__jvTitleLinks) window.__jvTitleLinks.clear(); } catch (e) {}
        try { if (window.__jvEmbyItemMap) window.__jvEmbyItemMap.clear(); } catch (e) {}
    } catch (e) {}
    return n;
}
function jvCreateLink(code, status) {
    /* R-32：第三个参数 asSpan —— 但仍保留 (code, status) 这个签名锚点，
       5 道静态门与 verify_tierc_pure 的抽取区都按字面 "function jvCreateLink(code, status)" 定位。 */
    const asSpan = arguments.length > 2 && !!arguments[2];
    if (!code) return null;
    code = String(code).trim();
    if (!code) return null;
    status = status || "";
    const cfg = jvLinkCfg(), visited = jvReadVisited().indexOf(code) !== -1;
    const localHit = (typeof jvLocalCodeHit === "function") ? jvLocalCodeHit(code, status) : false;
    // DISP-01：EMBY 命中优先于「本地命中/已访问/默认」，命中即用专属色并追加可点播放图标。
    const embyHit = !!(window.__jvEmbyItemMap && window.__jvEmbyItemMap.get(code));
    /* R-32（真机 sukebei：td 里出现 <a> 套 <a>）：站点整段标题本身就是一个 <a>，一旦把胶囊插到它内部就会嵌套非法标签。
       调用方判定宿主在站点 <a> 里时传 asSpan=true，这里产出 <span> 承载同样的 class / data-*，点击由文档级委托接管。 */
    const color = localHit ? (cfg.existColor || cfg.color) : (visited ? cfg.visitedColor : cfg.color), icon = jvStateIcon(status), a = document.createElement(asSpan ? "span" : "a");
    a.className = "jv-link";
    a.setAttribute("data-jv-code", code);
    a.setAttribute("data-jv-status", status);
    if (!asSpan) a.setAttribute("href", "javascript:void(0);");
    else a.setAttribute("data-jv-ours-span", "1");
    a.style.cssText = "cursor:pointer;display:inline-flex;align-items:center;gap:2px;margin-left:6px;text-decoration:none;white-space:nowrap;vertical-align:middle;";
    jvApplyColor(a, embyHit ? (cfg.embyColor || "#05b010") : color);
    /* R-22（m04557）：去掉 🔗 前缀——JEL 的番号就是正文里那段彩色文字，不加图标也不加边框。 */
    a.appendChild(document.createTextNode(code));
    /* 批 1-5（058 §1.2 条款6）：六态牌子不再塞进胶囊——胶囊默认关闭时会跟着看不见。
       改为先记在 data 属性上，由 jvMountStateIcon 挂到番号本体之后。 */
    a.setAttribute("data-jv-state-icon", icon);
    if (localHit) {
        const s4 = document.createElement("span");
        s4.className = "jv-local-icon";
        s4.textContent = "L";
        s4.title = "本地番号清单命中";
        s4.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;background:#243fbf;color:#fff;font-size:10px;font-weight:700;line-height:14px;";
        a.appendChild(s4);
    }
    a.title = "左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号 / 点绿色图标进 EMBY";
    if (embyHit && typeof jvEmbyMark === "function") jvEmbyMark(a, window.__jvEmbyItemMap.get(code), cfg);
    a.addEventListener("mouseenter", function () { a.style.textDecoration = "underline"; });
    a.addEventListener("mouseleave", function () { a.style.textDecoration = "none"; });
    try {
        if (!window.__jvStatusMap) window.__jvStatusMap = new Map();
        if (status) window.__jvStatusMap.set(code, status);
    } catch (e) {}
    return a;
}
/* ===== DISP-02：番号文本本体可点 + EMBY 后缀图标（对齐 Jellyfin番号过滤 的 createLink/addIcon 行为） ===== */
/* 批 1-5（058 §1.2 条款6）：把六态牌子挂到「番号本体之后」。
   anchor 既可以是胶囊 .jv-link，也可以是标题式 .jv-title-link（可能是 <a> 也可能是 <span>）；
   胶囊默认关闭时，本体链接（title-link）就是唯一可见载体，六态才不会消失。 */
function jvMountStateIcon(anchor) {
    try {
        if (!anchor || !anchor.parentNode) return null;
        const icon = anchor.getAttribute("data-jv-state-icon") || "";
        if (!icon) return null;
        /* R-22（m04457，对齐 JEL 的 addIcon）：六态牌子必须挂进番号链接内部。
           以前挂成 anchor 的兄弟节点，磁链站（sukebei / u3c3）标题是一整段长文本时，
           牌子会被排到整段标题末尾甚至挤出可视区；挂进链接内部才永远紧贴番号。 */
        const inside = (typeof anchor.querySelector === "function") ? anchor.querySelector(".jv-state-icon") : null;
        if (inside) return inside;
        const sp = document.createElement("span");
        sp.className = "jv-state-icon";
        sp.setAttribute("data-jv-status", anchor.getAttribute("data-jv-status") || "");
        sp.textContent = icon;
        sp.style.cssText = "margin-left:2px;font-size:12px;line-height:1;vertical-align:middle;pointer-events:none;";
        anchor.appendChild(sp);
        return sp;
    } catch (e) { return null; }
}
/* 批 1-3（058 §1.2 条款5 ①/② 的显示端）：已入库 → 六态真写成「📥️ 已下载」。
   只改内存映射与 DOM 文本，落库由 jvMarkEmbyHitsAsHasDown 负责（保持单一写入口）。 */
function jvForceDownloadedIcon(anchor) {
    try {
        if (!anchor) return;
        anchor.setAttribute("data-jv-status", "hasDown");
        anchor.setAttribute("data-jv-state-icon", JV_STATE_ICONS.hasDown);
        /* R-22：牌子现在挂进链接内部，先查内部再兼容旧兄弟节点。 */
        const inner = (typeof anchor.querySelector === "function") ? anchor.querySelector(".jv-state-icon") : null;
        if (inner) {
            inner.setAttribute("data-jv-status", "hasDown");
            inner.textContent = JV_STATE_ICONS.hasDown;
            return;
        }
        const next = anchor.nextSibling;
        if (next && next.nodeType === 1 && next.classList && next.classList.contains("jv-state-icon")) {
            next.setAttribute("data-jv-status", "hasDown");
            next.textContent = JV_STATE_ICONS.hasDown;
            return;
        }
    } catch (e) {}
}
/* sup 参数（R-37）：sukebei / fc2db 这类站的标题会把番号写成上标形式 <a>VENX-<sup>387</sup>…</a>，
   番号被拆在多个文本节点里，逐节点匹配必然拿不到。传入 sup=true 时把连续的 <sup> 内容
   用分隔符拼回同一段，再按「允许分隔符」重建成一个能跨 <sup> 的宽松正则。 */
function jvTitleCodeRe(code, sup) {
    /* R-25（对齐 JEL）：旧实现用 /^([A-Za-z0-9]+)[\s\-_]*([0-9]+)$/ 只认「一段字母 + 一段数字」，
       遇到 FC2-PPV-5014413 / FC2-PPV-5009653 这类多段横杠番号直接返回 null，
       于是 jvTitleLinkInject 拿不到 titleA，掉进 jvInjectCard 的兜底胶囊分支 —— 这就是用户在 sukebei 上
       「番号链接化有的时候有、有的时候没有」的稳定复现样本（真机 75 条里 10 条全是 FC2 系）。
       新实现按分隔符切段、逐段转义后用 [\s\-_]* 连接，并在首尾加「非字母数字 / 非数字」边界，避免 ABP-3400 误命中 ABP-340。
       R-37：sup 模式允许中间夹任意分隔与空白（含 <sup> 拆节点后的「386-」形态）。 */
    const s = String(code == null ? "" : code).trim();
    if (!s) return null;
    const parts = s.split(/[\s\-_]+/).filter(Boolean);
    if (parts.length < 2) return null;
    if (!/^[0-9]+$/.test(parts[parts.length - 1])) return null;
    const esc = function (x) { return String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
    const sep = sup ? "[\\s\\-_]*" : "[\\s\\-_]*";
    try { return new RegExp("(?<![A-Za-z0-9])" + parts.map(esc).join(sep) + "(?![0-9])", "i"); } catch (e) {
        try { return new RegExp(esc(parts[0]) + "[\\s\\-_]*" + esc(parts[parts.length - 1]), "i"); } catch (e2) { return null; }
    }
}
/* 记住「番号 → 标题链接」，供 EMBY 命中后统一着色 */
function jvTitleLinkRemember(code, a) {
    try {
        if (!window.__jvTitleLinks) window.__jvTitleLinks = new Map();
        const arr = window.__jvTitleLinks.get(code) || [];
        if (arr.indexOf(a) === -1) arr.push(a);
        window.__jvTitleLinks.set(code, arr);
    } catch (e) {}
}
/* 在 root 里找第一段含该番号的纯文本节点，切分后把番号本体包成 .jv-title-link（<a> 或站点 <a> 内的 <span>） */
function jvWrapTitleCode(root, code) {
    try {
        if (!root || !code) return null;
        const re = jvTitleCodeRe(code);
        if (!re) return null;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                const p = node.parentNode;
                if (!p || !p.tagName) return NodeFilter.FILTER_REJECT;
                const tag = p.tagName.toLowerCase();
                /* R-22（m04457）：磁链站（sukebei / u3c3）的标题整段就是一个站点自己的 <a>，
                   以前一刀切 reject 会把正文里的番号全漏掉，只能退回「行末胶囊」。
                   对齐 JEL 的 handleTextNode：只要不是本脚本已经包过的链接，就允许在它内部切出番号本体，
                   于是番号成为标题里那段彩色文字 + 紧跟的小图标，而不是甩到整段文字末尾的胶囊。 */
                if (tag === "script" || tag === "style" || tag === "textarea") return NodeFilter.FILTER_REJECT;
                if (p.closest && p.closest(".jv-link, .jv-title-link")) return NodeFilter.FILTER_REJECT;
                return re.test(node.nodeValue || "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
            }
        });
        const node = walker.nextNode();
        if (!node) return null;
        const text = node.nodeValue || "", m = re.exec(text);
        if (!m) return null;
        const cfg = jvLinkCfg(), codeStr = String(code).trim();
        const emby = window.__jvEmbyItemMap && window.__jvEmbyItemMap.get(codeStr);
        // 批次R：对齐旧 Jellyfin 番号过滤——命中用「存在颜色」(默认 #2A7B5F)，未命中用链接色。
        const color = emby ? (cfg.existColor || "#2A7B5FFF") : (cfg.color || "#236ED0FF");
        /* R-22（m04557）：番号落在站点自己的 <a> 里（磁链站整段标题就是一个链接）时，
           不能再套一层 <a>（HTML 非法，浏览器会拆标签并让内层点击失效），改用 <span> 承载同样的
           class / data-*，点击由文档级委托接管（无修饰键放行站内跳转，与 data-jv-keep-href 同义）。 */
        const _pn = node.parentNode;
        const _siteA = (_pn && _pn.closest) ? _pn.closest("a") : null;
        const useSpan = !!(_siteA && !_siteA.getAttribute("data-jv-code"));
        const a = document.createElement(useSpan ? "span" : "a");
        a.className = "jv-title-link";
        a.setAttribute("data-jv-code", codeStr);
        a.setAttribute("data-jv-title-link", "1");
        if (useSpan) a.setAttribute("data-jv-ours-span", "1");
        else a.setAttribute("href", "javascript:void(0);");
        a.textContent = m[0];
        a.style.cssText = "color:" + color + ";text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;gap:2px;vertical-align:middle;";
        a.title = "左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号 / 点绿色图标进 EMBY";
        const frag = document.createDocumentFragment();
        if (m.index > 0) frag.appendChild(document.createTextNode(text.slice(0, m.index)));
        frag.appendChild(a);
        if (m.index + m[0].length < text.length) frag.appendChild(document.createTextNode(text.slice(m.index + m[0].length)));
        node.parentNode.replaceChild(frag, node);
        /* 批 1-5（058 §1.2 条款6）：六态牌子跟在番号本体后——胶囊默认关闭时它是唯一可见的状态载体。 */
        const st = (window.__jvStatusMap && window.__jvStatusMap.get(codeStr)) || "";
        a.setAttribute("data-jv-status", st);
        a.setAttribute("data-jv-state-icon", jvStateIcon(st));
        if (typeof jvMountStateIcon === "function") jvMountStateIcon(a);
        jvTitleLinkRemember(codeStr, a);
        /* 批 1-3（058 §1.2 条款5 ①）：已入库 → 绿菱形 + 六态牌子并排（六态真写成已下载）。 */
        if (emby && typeof jvEmbyMark === "function") {
            jvEmbyMark(a, emby, cfg);
            if (typeof jvForceDownloadedIcon === "function") {
                if (st) { try { window.__jvStatusMap.set(codeStr, "hasDown"); } catch (e) {} }
                jvForceDownloadedIcon(a);
            }
        }
        return a;
    } catch (e) { return null; }
}
/* R-37：sukebei 式「番号被 <sup> 拆开」的标题。
   sukebei 的标题原文形如：<a>[MP4/720p] VENX-<sup>387</sup> Title</a>
   ——「VENX-」在一个文本节点，「387」在 <sup> 里，番号本体跨了两个节点。
   jvWrapTitleCode 是对**单个文本节点**做 re.exec 的，跨节点必然拿不到匹配，
   于是番号永远只是纯蓝字、既不变色也点不动（用户 m00003 截图 4/4 行都是这个现象）。
   这里按 JEL 的 traverseTextNodes + handleTextNode 思路：把同一父元素下的
   「文本 + <sup>」拼成一条字符串定位番号，命中后只把番号覆盖的那几个节点整体包起来。 */
function jvSupJoinedNodes(root) {
    const out = [];
    try {
        if (!root || !root.childNodes) return out;
        for (let i = 0; i < root.childNodes.length; i++) {
            const n = root.childNodes[i];
            if (n.nodeType === 3) { out.push({ n: n, t: n.nodeValue || "" }); continue; }
            if (n.nodeType === 1) {
                const tg = String(n.tagName || "").toLowerCase();
                if (tg === "sup" || tg === "small" || tg === "span") { out.push({ n: n, t: n.textContent || "" }); continue; }
                if (tg === "br") { out.push({ n: n, t: " " }); continue; }
            }
            out.push({ n: n, t: "" });
        }
    } catch (e) {}
    return out;
}
function jvWrapSupCode(root, code) {
    try {
        if (!root || !code) return null;
        const cfg = jvLinkCfg();
        if (!jvCfgTruthy(cfg.titleCodeLink)) return null;
        const codeStr = String(code).trim();
        /* 用「去掉分隔符再比」的宽松正则，因为 <sup> 拆节点后编号前可能残留「-」 */
        const re = jvTitleCodeRe(codeStr, true);
        if (!re) return null;
        const kids = jvSupJoinedNodes(root);
        if (!kids.length) return null;
        let pool = "", idx = [];
        for (let i = 0; i < kids.length; i++) { idx.push(pool.length); pool += kids[i].t; }
        const m = re.exec(pool);
        if (!m) return null;
        const st0 = m.index, st1 = m.index + m[0].length;
        /* 找到起止字符分别落在哪个子节点 */
        const owner = function (off) {
            for (let i = kids.length - 1; i >= 0; i--) { if (off >= idx[i]) return i; }
            return 0;
        };
        const i0 = owner(st0), i1 = owner(Math.max(st0, st1 - 1));
        if (i0 > i1) return null;
        const emby = window.__jvEmbyItemMap && window.__jvEmbyItemMap.get(codeStr);
        const color = emby ? (cfg.existColor || "#2A7B5FFF") : (cfg.color || "#236ED0FF");
        const siteA = (root.closest ? root.closest("a") : null);
        const a = document.createElement((siteA && !siteA.getAttribute("data-jv-code")) ? "span" : "a");
        a.className = "jv-title-link";
        a.setAttribute("data-jv-code", codeStr);
        a.setAttribute("data-jv-title-link", "1");
        a.setAttribute("data-jv-sup", "1");
        if (a.tagName === "A") a.setAttribute("href", "javascript:void(0);");
        else a.setAttribute("data-jv-ours-span", "1");
        a.style.cssText = "color:" + color + ";text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;gap:2px;vertical-align:middle;";
        a.title = "左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号 / 点绿色图标进 EMBY";
        /* 关键：首节点是 "[MP4/720p] VENX-"，末节点是 " Some Title" —— 不能整节点搬走，
           否则会把行首画质前缀和标题后缀一起染进链接。按字符偏移把首尾文本节点切开，
           只把 [st0,st1) 这一段的节点（及其间的 <sup>）搬进链接壳。 */
        const frag = document.createDocumentFragment();
        for (let i = i0; i <= i1; i++) {
            const kid = kids[i], take0 = Math.max(0, st0 - idx[i]), take1 = Math.min(kid.t.length, st1 - idx[i]);
            if (kid.n.nodeType === 3) {
                const seg = kid.t.slice(take0, take1);
                if (seg) frag.appendChild(document.createTextNode(seg));
                continue;
            }
            /* 元素节点（<sup>387</sup>／<span>）：部分覆盖时只取对应文本，全量覆盖时原样搬走以保留上标样式 */
            if (take0 <= 0 && take1 >= kid.t.length) { frag.appendChild(kid.n.cloneNode(true)); continue; }
            const seg2 = kid.t.slice(take0, take1);
            if (seg2) {
                const c = kid.n.cloneNode(false);
                c.textContent = seg2;
                frag.appendChild(c);
            }
        }
        a.appendChild(frag);
        /* 原位替换：把被吃掉的整段节点从 root 里换掉，前缀/后缀文本保留在外面 */
        const hook = kids[i0].n;
        const tailText = (kids[i1].n.nodeType === 3) ? kids[i1].t.slice(Math.max(0, st1 - idx[i1])) : "";
        const headText = (kids[i0].n.nodeType === 3) ? kids[i0].t.slice(0, Math.max(0, st0 - idx[i0])) : "";
        const repl = document.createDocumentFragment();
        if (headText) repl.appendChild(document.createTextNode(headText));
        repl.appendChild(a);
        if (tailText) repl.appendChild(document.createTextNode(tailText));
        try { root.replaceChild(repl, hook); } catch (e0) {}
        for (let i = i0 + 1; i <= i1; i++) {
            try { if (kids[i].n.parentNode === root) root.removeChild(kids[i].n); } catch (e1) {}
        }
        const st = (window.__jvStatusMap && window.__jvStatusMap.get(codeStr)) || "";
        a.setAttribute("data-jv-status", st);
        a.setAttribute("data-jv-state-icon", jvStateIcon(st));
        if (typeof jvMountStateIcon === "function") jvMountStateIcon(a);
        jvTitleLinkRemember(codeStr, a);
        if (emby && typeof jvEmbyMark === "function") jvEmbyMark(a, emby, cfg);
        return a;
    } catch (e) { return null; }
}
/* 幂等入口：同容器已包过就跳过；开关关闭则不动作 */
function jvTitleLinkInject(host, code) {
    try {
        if (!host || !code) return null;
        const cfg = jvLinkCfg();
        if (!jvCfgTruthy(cfg.titleCodeLink)) return null;
        if (host.querySelector && host.querySelector(".jv-title-link")) return null;
        /* R-37：先走「跨 <sup> 拼接」通道（sukebei / fc2db 常态），拿不到再退回原单节点通道。 */
        const bySup = jvWrapSupCode(host, code);
        if (bySup) return bySup;
        return jvWrapTitleCode(host, code);
    } catch (e) { return null; }
}
/* ===== 批次 3-1（058 §1J.3）：轻量站通用文本层 =====
   A 组站点没有卡片结构、没有 __jvGetCarInfo，走不了 jvRescan 的卡片循环。
   这里照 JEL 的做法直接在文本节点上就地替换（node.replaceWith(fragment)）：
   正文里识别出的番号自己变成链接，点开照 #1 的主站/次站/当前页规则跳转，
   六态牌子跟在番号后，EMBY 命中同样变色 + 挂绿菱形。还原（ss）复用 jvRestoreLinks。
   说明：一个文本节点本轮只处理第一个番号，避免重复遍历；后续变化由 MutationObserver 再触发。 */
function jvLinkifyLightTextNode(node, code) {
    try {
        if (!node || !node.parentNode || !code) return false;
        const re = (typeof jvTitleCodeRe === "function") ? jvTitleCodeRe(code) : null;
        if (!re) return false;
        const text = node.nodeValue || "";
        const m = re.exec(text);
        if (!m) return false;
        const cfg = jvLinkCfg();
        const codeStr = String(code).trim();
        const emby = window.__jvEmbyItemMap && window.__jvEmbyItemMap.get(codeStr);
        const color = emby ? (cfg.existColor || "#2A7B5FFF") : (cfg.color || "#236ED0FF");
        /* 批次 3-1 真机修正（R-19 之二）：u3c3 / manko / jinjier 这类站，番号文本落在某个 <a> 内部
           （有的整段就是这个 <a> 的全部文字，有的是「IMG + 番号 + 标题」里的一段）。
           只要在 <a> 里就不能再插新 <a>（HTML 非法、点击被内层接管、外层原文失效），
           改为「就地升级最近的 <a>」：只补 class / data-* / 颜色，不动 DOM 结构与它原本的 href。 */
        let a = null;
        const pn = node.parentNode;
        const anchor = (pn && pn.tagName && pn.tagName.toLowerCase() === "a")
            ? pn
            : (pn && pn.closest ? pn.closest("a") : null);
        /* R-22（m04457）：只有「整段 <a> 文本就是番号」时才就地升级——那种情况下升级与 JEL 的
           行内彩色番号视觉完全等价，且不产生嵌套 <a>。若番号只是长标题里的一段（磁链站常态），
           则必须像 JEL 的 handleTextNode 一样在番号位置切出新 <a>，否则整段标题被染色、图标被排到行尾。 */
        const anchorText = anchor ? String(anchor.textContent || "").trim() : "";
        const onlyCode = !!(anchor && anchorText && anchorText.replace(/\s+/g, "") === String(m[0]).replace(/\s+/g, ""));
        const upgrading = !!(anchor && onlyCode && !anchor.getAttribute("data-jv-code"));
        if (upgrading) {
            a = anchor;
            a.className = (a.className ? a.className + " " : "") + "jv-title-link jv-light-link";
            /* 该 <a> 原本就有站内自己的去处（下载页 / 详情页）。番号变彩色 + 挂六态 + 挂 EMBY 图标已经够用，
               不抢它的 href、不拦它的点击，避免把站点原有跳转改掉（R-19 的安全边界）。 */
            a.setAttribute("data-jv-keep-href", "1");
        } else if (anchor) {
            /* R-22（m04557）：番号只是站点 <a> 文本里的一段（长标题常态）→ 就地切出 <span>，
               不套 <a>、不染色整段标题：番号自己成为那段彩色文字，图标紧跟其后而不是被排到行尾。 */
            a = document.createElement("span");
            a.className = "jv-title-link jv-light-link";
            a.setAttribute("data-jv-ours-span", "1");
        } else {
            a = document.createElement("a");
            a.className = "jv-title-link jv-light-link";
        }
        a.setAttribute("data-jv-code", codeStr);
        a.setAttribute("data-jv-title-link", "1");
        a.setAttribute("data-jv-light-link", "1");
        if (!upgrading) {
            if (a.tagName === "A") a.setAttribute("href", "javascript:void(0);");
            a.textContent = m[0];
            a.style.cssText = "color:" + color + ";text-decoration:none;cursor:pointer;display:inline-flex;align-items:center;gap:2px;vertical-align:middle;";
        } else {
            // 只改颜色，不覆盖站点自己写在 <a> 上的其它内联样式。
            a.style.color = color;
        }
        a.title = (upgrading ? "番号（保留原链接跳转）/ " : "") + "左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号 / 点绿色图标进 EMBY";
        if (!upgrading) {
            const frag = document.createDocumentFragment();
            if (m.index > 0) frag.appendChild(document.createTextNode(text.slice(0, m.index)));
            frag.appendChild(a);
            if (m.index + m[0].length < text.length) frag.appendChild(document.createTextNode(text.slice(m.index + m[0].length)));
            node.parentNode.replaceChild(frag, node);
        }
        const st = (window.__jvStatusMap && window.__jvStatusMap.get(codeStr)) || "";
        a.setAttribute("data-jv-status", st);
        a.setAttribute("data-jv-state-icon", jvStateIcon(st));
        if (typeof jvMountStateIcon === "function") jvMountStateIcon(a);
        jvTitleLinkRemember(codeStr, a);
        if (emby && typeof jvEmbyMark === "function") {
            jvEmbyMark(a, emby, cfg);
            if (typeof jvForceDownloadedIcon === "function") {
                if (st) { try { window.__jvStatusMap.set(codeStr, "hasDown"); } catch (e) {} }
                jvForceDownloadedIcon(a);
            }
        }
        return true;
    } catch (e) { return false; }
}
function jvLinkifyLightRoot(root) {
    try {
        if (!root) return 0;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
                const p = node.parentNode;
                if (!p || !p.tagName) return NodeFilter.FILTER_REJECT;
                const tag = p.tagName.toLowerCase();
                // 批次 3-1 真机修正（R-19）：原实现一刀切跳过 tag === "a"，导致 u3c3 / manko / jinjier / fc2cmadb
                // 这类「番号文本本身就是某个 <a> 的全部内容」的站点零渲染。JEL 的 traverseTextNodes 只跳过
                // 「父级是 <a> 且已有 data-jv-code」的节点（即已处理过的 JV 链接），并没有跳过全部 <a>。
                // 058 §1J.3 要求 A 组照 #1 复用 JEL 文本层，故此处对齐 JEL：只挡已链接过的，不挡普通站内链接。
                if (tag === "script" || tag === "style" || tag === "textarea" ||
                    tag === "input" || tag === "select" || tag === "option" || tag === "title" || tag === "noscript") return NodeFilter.FILTER_REJECT;
                // 已处理过的链接（胶囊或本体）一律跳过：对齐 JEL `parent.tagName === 'a' && parent.hasAttribute('data-jv-code')`，
                // 这条不依赖 closest 的复合选择器解析，是幂等的第一道闸（第二道才是下面那句 closest）。
                if (tag === "a" && p.getAttribute && p.getAttribute("data-jv-code")) return NodeFilter.FILTER_REJECT;
                if (p.closest && p.closest(".jv-link, .jv-title-link, #jv-newsite-entry-box")) return NodeFilter.FILTER_REJECT;
                const v = node.nodeValue || "";
                if (!v || v.length > 300) return NodeFilter.FILTER_REJECT;
                if (!/[A-Za-z]/.test(v)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        const nodes = [];
        let n = null;
        while ((n = walker.nextNode())) nodes.push(n);
        let count = 0;
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (!node.parentNode) continue;
            let code = null;
            try { code = (typeof jvExtractCarCode === "function") ? jvExtractCarCode(node.nodeValue) : null; } catch (e) { code = null; }
            if (!code) continue;
            if (jvLinkifyLightTextNode(node, code)) count++;
        }
        return count;
    } catch (e) { return 0; }
}
function jvLinkifyLightPage() {
    try {
        if (!isLightSite) return 0;
        if (!jvRenderGateOpen()) return 0;
        return jvLinkifyLightRoot(document.body);
    } catch (e) { return 0; }
}
let __jvLocalCodeSet = null;   // 本地番号清单索引（null=未构建或同步缓存未就绪）
let __jvLocalCodeCfg = null;   // { enable, force }，来自设置面板

// 批次G #3/#4：从同步缓存构建本地番号清单索引；缓存未就绪时保持 null 以便懒加载重试。
function jvBuildLocalCodeIndex() {
    try {
        const sv = (__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : null;
        if (!sv) return;
        const truthy = (v) => v === YES || v === true || v === "true";
        __jvLocalCodeCfg = { enable: truthy(sv.localCodeEnable), force: truthy(sv.forceShowLocalBtn) };
        const set = new Set();
        const rawList = sv.localCodeList;
        const arr = Array.isArray(rawList) ? rawList : (typeof rawList === "string" ? rawList.split(/[,;\s]\s*/) : []);
        arr.forEach(function (item) {
            const c = String(item).trim();
            if (!c) return;
            const key = (typeof jvCarCodeKey === "function") ? jvCarCodeKey(c) : c.toUpperCase();
            if (key) set.add(key);
        });
        __jvLocalCodeSet = set;
    } catch (e) {}
}
// 批次G #3/#4：番号是否命中本地清单并应显示 L 标记（同步，供 jvCreateLink 调用）。
function jvLocalCodeHit(code, status) {
    try {
        if (__jvLocalCodeSet === null) jvBuildLocalCodeIndex();
        if (!__jvLocalCodeCfg || !__jvLocalCodeCfg.enable) return false;
        if (!__jvLocalCodeSet || __jvLocalCodeSet.size === 0) return false;
        const key = (typeof jvCarCodeKey === "function") ? jvCarCodeKey(code) : String(code).toUpperCase();
        if (!__jvLocalCodeSet.has(key)) return false;
        return status ? !!__jvLocalCodeCfg.force : true;
    } catch (e) { return false; }
}
// 批次二 T10-LOCALCODE 竞态修复：设置异步加载完成后，刷新已注入链接的 L 标记与颜色。
// 根因：setTimeout(jvRescan,300) 可能早于 jvLoadLinkSetting() 完成，jvCreateLink 时索引未就绪
// 导致 L 不显示；而 jvInjectCard 的 data-jv-injected=1 幂等标记使二次 jvRescan 跳过这些卡片。
// 此函数重建索引后原地刷新所有已注入链接（先删旧 L 再按新命中结果添加），与 jvCreateLink 同一配色逻辑。
function jvRefreshLocalIcons() {
    try {
        jvBuildLocalCodeIndex();
        const cfg = jvLinkCfg(), visited = jvReadVisited();
        document.querySelectorAll(".jv-link[data-jv-code]").forEach((function(a){
            const code = a.getAttribute("data-jv-code") || "";
            if (!code) return;
            const status = a.getAttribute("data-jv-status") || "";
            const old = a.querySelector("span.jv-local-icon");
            if (old) old.parentNode.removeChild(old);
            const hit = jvLocalCodeHit(code, status);
            // DISP-01：EMBY 命中的链接保留专属色，不被 L 标记/已访问色覆盖。
            if (!a.getAttribute("data-jv-emby")) {
                const color = hit ? (cfg.existColor || cfg.color) : (visited.indexOf(code) !== -1 ? cfg.visitedColor : cfg.color);
                jvApplyColor(a, color);
            }
            if (hit) {
                const s4 = document.createElement("span");
                s4.className = "jv-local-icon";
                s4.textContent = "L";
                s4.title = "本地番号清单命中";
                s4.style.cssText = "display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;background:#243fbf;color:#fff;font-size:10px;font-weight:700;line-height:14px;";
                a.appendChild(s4);
            }
        }));
    } catch (e) { jvWarn("本地番号 L 标记刷新跳过", e && e.message ? e.message : e); }
}
function jvFill(tpl, code) {
    return String(tpl).replace(/\$\{code\}/g, encodeURIComponent(code));
}
function jvIsFc2(code, cfg) {
    // 批次H #11：FC2 判定正则可配置，默认保持旧行为 /^fc2[-_]?ppv|^fc2-/i。
    let src = (cfg && cfg.fc2CodePattern) ? cfg.fc2CodePattern : "^fc2[-_]?ppv|^fc2-";
    try { return new RegExp(src, "i").test(String(code)); } catch (e) { return /^fc2[-_]?ppv|^fc2-/i.test(String(code)); }
}
/* R-36：照抄 JEL 原文 openTab（`_参考资料/Jellyfin番号过滤/src/Jellyfin番号过滤.user.js:230-239`）。
   JEL 原文三条件：
       ctrlKey || !openLinkInSameTab || new URL(serverUrl).origin === new URL(url).origin
           → GM_openInTab(url, { active: !ctrlKey, insert: true, setParent: true })
       否则 → window.open(url, urlObj.origin)
   V2 没有 JEL 的 serverUrl 字段（Emby 地址在 cfg.serverUrl，可为空），故第三条件写成
   「serverUrl 非空且与目标同源」，其余两个条件逐字对应。 */
function jvOpenTab(url, ctrl) {
    const u = String(url || "");
    if (!u) return;
    const cfg2 = jvLinkCfg();
    const sameTabOn = jvCfgTruthy(cfg2 && cfg2.openLinkInSameTab);
    let sameOrigin = false;
    try {
        const serverUrl = cfg2 && cfg2.serverUrl;
        if (serverUrl) sameOrigin = new URL(String(serverUrl)).origin === new URL(u).origin;
    } catch (e) {}
    try {
        if (ctrl || !sameTabOn || sameOrigin) {
            if (typeof GM_openInTab === "function") {
                GM_openInTab(u, { active: !ctrl, insert: true, setParent: true });
            } else {
                window.open(u, "_blank");
            }
        } else {
            let origin = "_blank";
            try { origin = new URL(u).origin; } catch (e2) {}
            window.open(u, origin);
        }
        return;
    } catch (e3) {}
    try { window.open(u, "_blank"); } catch (e4) {}
}
function jvOpen(code, cfg, mode) {
    /* R-29（对齐 JEL）：JEL 的 createLink handler（JEL 源 L1378-1408）语义是——
         左键 = 主站模板；Shift+左键 = 次站模板；Ctrl+左键 = **仍是主站模板，只是新标签在后台**。
       V2 过去把 Ctrl 做成 target="_self"（当前标签跳站点），与 JEL 完全相反，此处纠正：
       "self" 模式不再代表「当前页」，而是「主站模板 + 后台新标签」。 */
    let tpl = cfg.openSite, bg = false;
    if ("secondary" === mode) tpl = cfg.secondarySite;
    else if ("fc2" === mode) tpl = cfg.fc2Site || cfg.openSite;
    else if ("self" === mode) bg = true;
    jvOpenTab(jvFill(tpl, code), bg);
}
// 批次H #11：修饰键判定可配置；ctrl 保留旧的 ctrl||meta 等价行为，默认零回归。
function jvModPressed(e, name) {
    name = String(name || "").toLowerCase();
    if (name === "shift") return !!(e && e.shiftKey);
    if (name === "alt") return !!(e && e.altKey);
    if (name === "meta") return !!(e && e.metaKey);
    return !!(e && (e.ctrlKey || e.metaKey)); // ctrl（默认，含 meta 兼容）
}
function jvStatusFromTag(tag) {
    if (!tag) return "";
    if (tag === TAG_STYLES.IS_FILTERED || tag === TAG_STYLES.IS_RULE_FILTERED || tag === TAG_STYLES.IS_KEYWORD_FILTER || tag === TAG_STYLES.IS_ACTOR_FILTER || tag === TAG_STYLES.IS_ACTRESS_FILTER) return "filter";
    if (tag === TAG_STYLES.IS_NO_RES) return "noRes";
    if (tag === TAG_STYLES.IS_HAS_DOWN) return "hasDown";
    if (tag === TAG_STYLES.IS_HAS_WATCH) return "hasWatch";
    if (tag === TAG_STYLES.IS_FAVORITE) return "favorite";
    if (tag === TAG_STYLES.IS_WAIT_DOWN) return "waitDown";
    return "";
}
/* 真机回归 R-17（2026-11-26）：六态牌子必须反映卡片真实状态。
   jvRescan 重渲染时拿不到列表循环里的 tag 对象，原来硬传 ""，导致按下 ee（或 ss 还原后再 ee）后
   所有卡片一律显示 ⚪——收藏/屏蔽/待下载全丢。这里从卡片已渲染的 .status-tag 文本反查回状态键。 */
function jvStatusFromCard(el) {
    try {
        if (!el || !el.querySelector) return "";
        const tagEl = el.querySelector(".status-tag");
        if (!tagEl) return "";
        const txt = String(tagEl.textContent || "").trim();
        if (!txt) return "";
        const keys = Object.keys(TAG_STYLES);
        for (let i = 0; i < keys.length; i++) {
            const st = TAG_STYLES[keys[i]];
            if (st && st.text && String(st.text).trim() === txt) return jvStatusFromTag(st);
        }
    } catch (e) {}
    return "";
}
/* 批次R 渲染门禁：胶囊 / 标题番号 / EMBY 标记默认不自动产出，等用户按连击键（默认 ee）才渲染，
   对齐旧 Jellyfin 番号过滤「首次加载不注入、必须双击才注入」的用户预期。
   需要恢复「页面加载即渲染」时，在设置里打开「加载时自动渲染番号链接」。 */
let jvRenderArmed = false;
function jvAutoRenderCfg() {
    try {
        const sv = (__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : null;
        if (sv && jvCfgTruthy(sv.autoRenderLinks)) return true;
    } catch (e) {}
    return false;
}
function jvRenderGateOpen() { return jvRenderArmed || jvAutoRenderCfg(); }
function jvInjectCard($box, code, status, force) {
    if (!$box || !code || !$box[0]) return;
    if (!force && !jvRenderGateOpen()) return;
    const el = $box[0];
    if ("1" === el.getAttribute("data-jv-injected")) return;
    const host = isNewSite ? ((activeAdapter.tagSel ? el.querySelector(activeAdapter.tagSel.split(",")[0].trim()) : null) || el) : isJavDb ? el.querySelector(".tags") : (el.querySelector(".photo-info") || el);
    /* 批 1-4（058 §1.2 条款2）：`🔗 番号 ⚪` 胶囊保留但默认不渲染；番号本体链接化才是主形态。
       胶囊开关打开（或强行渲染）时才追加；本体链接无论开关都尝试注入，保证六态牌子有落点。 */
    const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule) || !!force;
    /* R-27（真机 75 条链接 data-jv-status 全为空 → 六态永远 ⚪）：
       jvWrapTitleCode / jvLinkifyLightTextNode 的六态是读 window.__jvStatusMap.get(codeStr) 得来的，
       而 __jvStatusMap 过去只有 jvCreateLink（胶囊）和 EMBY 命中路径会写。胶囊默认关闭时没人写，标题链接就只能拿到 ""。
       这里在真正切标题之前把本卡的 status 回填进去，让标题链接、六态牌子、EMBY 补标三条路径共享同一份状态。 */
    try {
        if (status && window.__jvStatusMap && typeof window.__jvStatusMap.set === "function") {
            if (!window.__jvStatusMap.get(code)) window.__jvStatusMap.set(code, status);
        }
    } catch (e) {}
    let titleA = null;
    try { titleA = jvTitleLinkInject((el.querySelector(".video-title") || el.querySelector(".photo-info") || host), code); } catch (e) {}
    /* R-39（用户 m00003 截图：sukebei 列表里绿色「📥 已下载」孤零零飘在每行最右端，跟番号相隔 600px）。
       根因：filterMovieList 里的 tagHtml 硬写 position:absolute + tagPositionCss(right:0/top:5px)，
       而新站点的 tagSel 是 td:nth-child(2) 整格（实测宽 821px），绝对值定位必然把徽标甩到整格右边缘。
       修法放在这里而不是 filterMovieList：那里执行时番号链接还没注入（要按 ee 才有），
       拿不到落点；这里 titleA 刚生成，正好把徽标改成行内、紧贴番号右侧，
       读起来就是「VENX-387 📥已下载 标题…」，不再是行尾孤零零一块。
       注意徽标落进了站点自己的 <a> 里，必须挡住它的默认跳转（见 jvBindDelegates 的 data-jv-tag-inline 分支），
       否则点徽标会跑去 sukebei 详情页。 */
    try {
        const tagEl = isNewSite ? (host.querySelector ? host.querySelector(".status-tag") : null) : null;
        if (tagEl && titleA && titleA.parentNode) {
            tagEl.setAttribute("data-jv-tag-inline", "1");
            tagEl.style.position = "static";
            tagEl.style.right = "auto";
            tagEl.style.top = "auto";
            tagEl.style.marginLeft = "8px";
            tagEl.style.marginRight = "0";
            tagEl.style.verticalAlign = "middle";
            tagEl.style.zIndex = "auto";
            tagEl.style.cursor = "default";
            tagEl.style.textDecoration = "none";
            if (titleA.nextSibling) titleA.parentNode.insertBefore(tagEl, titleA.nextSibling);
            else titleA.parentNode.appendChild(tagEl);
        }
    } catch (_eTagPos) {}
    /* R-32：宿主在站点自己的 <a> 内部时不产出 <a>，避免 <a> 套 <a>。 */
    const _hostSiteA = (host && host.closest) ? host.closest("a") : null;
    const _hostInSiteA = !!(_hostSiteA && !_hostSiteA.getAttribute("data-jv-code"));
    if (wantCapsule) {
        const link = jvCreateLink(code, status || "", _hostInSiteA);
        if (host && link) {
            host.appendChild(link);
            if (typeof jvMountStateIcon === "function") jvMountStateIcon(link);
        }
    }
    if (!wantCapsule && !titleA) {
        /* 兜底：本体里找不到可切分的番号文本（如纯中文标题卡），退回胶囊，避免该卡彻底没有番号入口。 */
        const link = jvCreateLink(code, status || "", _hostInSiteA);
        if (host && link) {
            host.appendChild(link);
            if (typeof jvMountStateIcon === "function") jvMountStateIcon(link);
        }
    }
    el.setAttribute("data-jv-injected", "1");
}
function jvRescan(force) {
    if (!force && !jvRenderGateOpen()) return;
    // 批次 3-1（058 §1J.3）：A 组轻量站没有卡片结构、也没有 __jvGetCarInfo，
    // 走不到下面的卡片循环。这里直接做正文文本层就地链接化，其余卡片逻辑一律跳过。
    if (isLightSite) {
        try { if (typeof jvLinkifyLightPage === "function") jvLinkifyLightPage(); } catch (e) {}
        try { if (jvRenderGateOpen() && typeof jvEmbyMarkVisibleLinks === "function") setTimeout(jvEmbyMarkVisibleLinks, 60); } catch (e) {}
        return;
    }
    const sel = isNewSite ? activeAdapter.selectors.itemSelector : isJavBus ? ".masonry .item" : ".movie-list .item";
    document.querySelectorAll(sel).forEach(function (el) {
        if ("1" === el.getAttribute("data-jv-injected")) return;
        if (isJavBus && el.querySelector(".avatar-box")) return;
        try {
            /* R-33（真机：sukebei 上按连击键零渲染，同一个键在 javdb 上正常）：
               __jvGetCarInfo 只在「列表构建流程真的跑过一遍」之后才由 L8665 赋值。sukebei 这类站点如果
               页面就绪时渲染门禁还关着，那条流程没走完 → getter 为 undefined → 这里直接 return，
               于是按多少次连击键都不会渲染。加一层站点适配器兜底：getter 不在时直接用 activeAdapter.cardCarNum
               从卡片自身取番号，保证连击键在任何站点都能把链接渲出来。 */
            const getter = window.__jvGetCarInfo;
            let info = null;
            if (getter) info = getter($(el));
            if (!info || !info.carNum) {
                let fallbackCode = "";
                try { if (activeAdapter && typeof activeAdapter.cardCarNum === "function") fallbackCode = activeAdapter.cardCarNum($(el), location.href) || ""; } catch (e0) {}
                if (fallbackCode) info = { carNum: fallbackCode };
            }
            if (info && info.carNum) jvInjectCard($(el), info.carNum, jvStatusFromCard(el), force);
        } catch (e) {}
    });
    // 门禁开启后：详情页补渲染 + 已渲染链接补一次 EMBY 命中标记（列表页由批量查重负责）
    try { if (window.isDetailPage && typeof jvDetailLinkEnsure === "function") jvDetailLinkEnsure(); } catch (e) {}
    /* F-3：原来这里排两个定时器（60ms 补绿菱形、120ms 补描边），两条路径查的是同一批番号。
       现在只排一个调度点，由 jvEmbyVisibleRefresh 顺序跑完两条路径；F-2 缓存 + F-3 in-flight 保证
       同一批番号只真正查一次。 */
    try { if (jvRenderGateOpen() && typeof jvEmbyVisibleRefresh === "function") setTimeout(jvEmbyVisibleRefresh, 60); } catch (e) {}
}
function jvBindDelegates() {
    if (window.__jvDelegatesBound) return;
    window.__jvDelegatesBound = true;
    document.addEventListener("click", function (e) {
        /* R-39：新站点（sukebei 这类表格站）把「📥 已下载」徽标移到了番号链接右侧的行内位置，
           它现在物理上位于站点自己的 <a> 里面 —— 点它会跟着整条标题跳去详情页。
           徽标只是状态指示，不该有跳转行为，这里直接吃掉点击。 */
        const inlineTag = e.target && e.target.closest ? e.target.closest(".status-tag[data-jv-tag-inline]") : null;
        if (inlineTag) { e.preventDefault(); e.stopPropagation(); return; }
        // DISP-01：点 EMBY 播放图标 → 直接进对应影片（不触发番号跳转）。
        const embyIcon = e.target && e.target.closest ? e.target.closest("svg.jv-svg") : null;
        if (embyIcon) {
            const hostA = embyIcon.closest(".jv-link, .jv-title-link");
            const item = hostA && window.__jvEmbyItemMap && window.__jvEmbyItemMap.get(hostA.getAttribute("data-jv-code"));
            if (item && item.url) {
                e.preventDefault();
                e.stopPropagation();
                const cfgIcon = jvLinkCfg();
                window.open(item.url, jvOpenTarget(item.url, cfgIcon));
                return;
            }
        }
        const a = e.target && e.target.closest ? e.target.closest(".jv-link, .jv-title-link") : null;
        if (!a) return;
        /* R-26（对齐 JEL）：这里必须分成两条语义完全不同的分支，过去把它们并在一起是 bug 的来源。
           · data-jv-keep-href：整段站点 <a> 的文本**就是**番号（u3c3 这类），站点自己的 href 与番号一一对应，
             按 R-19 保留原去处——无修饰键时完全放行，Ctrl/Shift 才接管。
           · data-jv-ours-span：番号只是**长标题里的一小段**（sukebei / javdb 这类），站点 <a> 指向的是整条标题的详情页，
             并非番号目标站。此处必须由脚本接管：无修饰键也 preventDefault 并走主站模板，否则用户点了会跳回站点详情页
             （用户 m05763 报的「EE 之后点击番号还是进 sukebei /view/xxxx」就是这条）。 */
        if (a.getAttribute("data-jv-ours-span") && !a.getAttribute("data-jv-keep-href")) {
            const codeOurs = a.getAttribute("data-jv-code"), cfgOurs = jvLinkCfg();
            e.preventDefault();
            e.stopPropagation();
            jvMarkVisited(codeOurs);
            if (!a.getAttribute("data-jv-emby")) a.style.color = cfgOurs.visitedColor;
            if (jvModPressed(e, cfgOurs.selfModKey)) jvOpen(codeOurs, cfgOurs, "self");
            else if (jvModPressed(e, cfgOurs.secondaryModKey)) jvOpen(codeOurs, cfgOurs, "secondary");
            else if (jvIsFc2(codeOurs, cfgOurs)) jvOpen(codeOurs, cfgOurs, "fc2");
            else jvOpen(codeOurs, cfgOurs, "main");
            return;
        }
        if (a.getAttribute("data-jv-keep-href")) {
            const codeKeep = a.getAttribute("data-jv-code"), cfgKeep = jvLinkCfg();
            if (!jvModPressed(e, cfgKeep.selfModKey) && !jvModPressed(e, cfgKeep.secondaryModKey)) return;
            e.preventDefault();
            e.stopPropagation();
            jvMarkVisited(codeKeep);
            if (!a.getAttribute("data-jv-emby")) a.style.color = cfgKeep.visitedColor;
            if (jvModPressed(e, cfgKeep.selfModKey)) jvOpen(codeKeep, cfgKeep, "self");
            else jvOpen(codeKeep, cfgKeep, "secondary");
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        const code = a.getAttribute("data-jv-code"), cfg = jvLinkCfg();
        jvMarkVisited(code);
        // DISP-01：EMBY 命中链接保持专属色，不被「已访问」覆盖。
        if (!a.getAttribute("data-jv-emby")) a.style.color = cfg.visitedColor;
        // 批次H #11：修饰键→站点分支按设置判定（默认 ctrl→当前页 / shift→次站，零回归）。
        if (jvModPressed(e, cfg.selfModKey)) jvOpen(code, cfg, "self");
        else if (jvModPressed(e, cfg.secondaryModKey)) jvOpen(code, cfg, "secondary");
        else if (jvIsFc2(code, cfg)) jvOpen(code, cfg, "fc2");
        else jvOpen(code, cfg, "main");
    });
    document.addEventListener("contextmenu", function (e) {
        const a = e.target && e.target.closest ? e.target.closest(".jv-link, .jv-title-link") : null;
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        const code = a.getAttribute("data-jv-code");
        if ("function" == typeof GM_setClipboard) GM_setClipboard(code, "text");
        else if (navigator.clipboard) navigator.clipboard.writeText(code);
        show.info("已复制番号: " + code);
    }, true);
    // [V2] 双击重扫已收编进可自定义连击引擎（默认 ss -> jvRescan），避免双消费。
}
function jvStartObserver() {
    if (window.__jvObserver) return;
    let timer = null;
    const mo = new MutationObserver(function () {
        clearTimeout(timer);
        timer = setTimeout(jvRescan, 150);
    });
    try { mo.observe(document.body, { childList: true, subtree: true }); window.__jvObserver = mo; } catch (e) {}
}

/* === 第一梯队增量：番号识别层 / 归一入口 / 封面换源 / 排序B键（JHS基底之上纯加法） === */
const JV_CODE_PATTERNS = Object.freeze([
    { name: "fc2-ppv", re: /FC2[\s\-_]*PPV[\s\-_]*(\d{6,8})/i },
    { name: "fc2", re: /FC2[\s\-_]*(\d{6,8})/i },
    { name: "maker", re: /(SSIS|SSNI|SONE|IPX|IPZZ|MIDE|MIDV|MIAA|MIFD|JUQ|JUL|PRED|DASS|CAWD|ABP|ABF|STAR|STARS|SDDE|SDMM|EBOD|WANZ|FSDSS|HMN|SNIS|SOE|GVG|RBD|RCT|DVDES|NACR|JUX|JUY|PPPD|SIRO)-?(\d{2,6})/i },
    { name: "amateur", re: /(200GANA|300MIUM|261ARA|259LUXU|200MAAN|300NTK|230ORECO|229SCUTE|420HOI|428SUKE|HEYZO|TOKYOHOT|1PONDO|CARIB)-?(\d{3,6})/i }
]);
/* F-4：兜底正则与 siteExtractCode 共用同一套「字母段可含数字前缀」+ 画质黑名单，
   否则 116SHN-789 / 345SIMM-879 / 277DCV-197 / 459TEN-034 在 jvExtractCarCode 里仍会漏。 */
const JV_CODE_FALLBACK_RE = JV_CODE_PREFIX_RE;
const JV_CODE_FALLBACK_LOOSE_RE = JV_CODE_LOOSE_RE;
function jvExtractCarCode(rawText) {
    let text = String(rawText == null ? "" : rawText).replace(/\s+/g, " ").trim();
    if (!text) return null;
    text = text.replace(/[\[\(（【]\s*([^\[\]\(\)（）【】]{1,40}?)\s*[\]\)）】]/g, function (all, inner) {
        return /[A-Za-z]{1,12}\s*-?\s*\d{2,7}/.test(String(inner)) ? " " + inner + " " : " ";
    });
    for (let i = 0; i < JV_CODE_PATTERNS.length; i++) {
        const pat = JV_CODE_PATTERNS[i], m = pat.re.exec(text);
        if (!m) continue;
        if (pat.name.indexOf("fc2") === 0) {
            const digits = m[2] || m[1];
            return digits ? "FC2-PPV-" + digits : null;
        }
        return String(m[1]).toUpperCase() + "-" + m[2];
    }
    const loose = JV_CODE_FALLBACK_RE.exec(text) || JV_CODE_FALLBACK_LOOSE_RE.exec(text);
    if (loose && loose[1] && loose[2]) {
        const acc = jvCodeSegAccept(loose[1], loose[2]);
        if (acc) return acc;
    }
    return null;
}
const JV_CODE_PREFIX_ROWS = [
    ["SHN", "116SHN"], ["GANA", "200GANA"], ["MIKR", "217MIKR"], ["SCUTE", "229SCUTE"],
    ["ORE", "230ORE"], ["OREC", "230OREC"], ["ORETD", "230ORETD"], ["OREX", "230OREX"],
    ["GAREA", "241GAREA"], ["LUXU", "259LUXU"], ["ARA", "261ARA"], ["DCV", "277DCV"],
    ["GBAN", "278GBAN"], ["MY", "292MY"], ["MAAN", "300MAAN"], ["MIUM", "300MIUM"],
    ["NTK", "300NTK"], ["GERK", "302GERK"], ["LADY", "318LADY"], ["MMGH", "320MMGH"],
    ["SRTD", "324SRTD"], ["EVA", "326EVA"], ["JKK", "326JKK"], ["PIZ", "326PIZ"],
    ["SYS", "332SYS"], ["SIMM", "345SIMM"], ["OPCYN", "355OPCYN"], ["IMGN", "374IMGN"],
    ["SHOW", "374SHOW"], ["SQB", "380SQB"], ["JNT", "390JNT"], ["OTIM", "393OTIM"],
    ["INST", "413INSTV"], ["INSTV", "413INSTV"], ["POW", "420POW"], ["SUKE", "428SUKE"],
    ["MFC", "435MFC"], ["HLM", "436HLM"], ["TEN", "459TEN"], ["STST", "464STST"],
    ["SGK", "483SGK"], ["IKUIKU", "489IKUIKU"], ["DHT", "522DHT"], ["STCV", "529STCV"],
    ["IDJS", "544IDJS"], ["BEAF", "567BEAF"], ["SHMJ", "581SHMJ"], ["DW", "736DW"],
    ["MAZFX", "738MAZFX"], ["ECH", "789ECH"], ["OERO", "892OERO"], ["FCT", "326FCT"],
    ["KNB", "336KNB"], ["NTR", "348NTR"], ["MLA", "476MLA"], ["JAC", "390JAC"],
    ["DTT", "336DTT"], ["SHH", "116SHH"]
];
const JV_CODE_PREFIX_MAP = (function () {
    const m = Object.create(null);
    for (let i = 0; i < JV_CODE_PREFIX_ROWS.length; i++) m[JV_CODE_PREFIX_ROWS[i][0]] = JV_CODE_PREFIX_ROWS[i][1];
    return Object.freeze(m);
})();
function jvNormEnabled() {
    try {
        const v = localStorage.getItem("jv_enableCarCodeNormalize");
        if (v === "no" || v === "false" || v === "0") return false;
    } catch (e) {}
    return true;
}
function jvToHalfWidthCode(s) {
    return String(s == null ? "" : s)
        .replace(/[！-～]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
        .replace(/　/g, " ");
}
/* F-7③：面板与日志头的版本号原来硬写 `V2.0.1`，越过好几次 `@version` 都不变，
   排查时极易误判「新代码没装上」。改为运行期读 GM_info.script.version（@grant 里已有 GM_info
   可用的沙箱环境），取不到时回落空串、模板里退化成 `V`。 */
function jvScriptVersion() {
    try {
        if (typeof GM_info !== "undefined" && GM_info && GM_info.script && GM_info.script.version) {
            return String(GM_info.script.version);
        }
    } catch (e) {}
    return "";
}
function jvCarCodeKey(raw) {
    const original = String(raw == null ? "" : raw).trim();
    if (!original) return "";
    if (!jvNormEnabled()) return original.toLowerCase();
    let s = jvToHalfWidthCode(original).trim();
    if (/\d{2}\.\d{2}\.\d{2}/.test(s)) return s.toUpperCase();
    s = s.replace(/[_-]?\d{4}-\d{1,2}-\d{1,2}$/i, "");
    s = s.toUpperCase();
    const fc = s.match(/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{4,})$/);
    if (fc) return "fc2-" + fc[1];
    /* F-7①：下划线也当分隔符。原来只认 `-`，导致 `200GANA_1234` 归一成 `200GANA1234`、
       而 `200GANA-1234` 归一成 `GANA1234`，同一部片两种写法合不到一条（实测见 tests/_f7_probe.js）。
       统一在归一化入口把分隔符收敛成 `-`，后面的数字前缀剥离逻辑才能一致生效。 */
    s = s.replace(/([0-9A-Z])[_-](?=[0-9A-Z])/g, "$1-");
    let cd = s.match(/^(\d*)([A-Z]+)-(.+)$/);
    if (cd && cd[1]) s = cd[2] + "-" + cd[3];
    /* F-7②：`INST` 与 `INSTV` 在 58 条前缀表里都指向 `413INSTV`，但 key 分别得 `INST123` /
       `INSTV123` —— 同一部片的两种书写合不到一条。这里按「表里补全前缀归一后的字母段」再取一次 key，
       使 `INST-456`、`INSTV-456`、`413INST-456`、`413INSTV-456` 四个写法落同一个 key。 */
    try {
        const cd2 = s.match(/^([A-Z]+)-(.+)$/);
        if (cd2) {
            const full = JV_CODE_PREFIX_MAP && JV_CODE_PREFIX_MAP[cd2[1]];
            if (full) {
                const letters = String(full).replace(/^\d+/, "");
                if (letters && letters !== cd2[1]) s = letters + "-" + cd2[2];
            }
        }
    } catch (e) {}
    return s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}
function jvCarCodeVariants(raw) {
    const original = String(raw == null ? "" : raw).trim();
    if (!original) return [];
    if (!jvNormEnabled()) return [original];
    /* F-7①：变体也要先把下划线收敛成连字符，否则 `200GANA_1234` 只能给出紧凑 key，
       补不出 `200GANA-1234` / `GANA-1234` 这两种真正用于查 EMBY 的书写。 */
    const up = jvToHalfWidthCode(original).trim().toUpperCase().replace(/([0-9A-Z])[_-](?=[0-9A-Z])/g, "$1-");
    const cd = up.match(/^(\d*)([A-Z]+)-(.+)$/);
    const letter = cd && cd[2] ? cd[2] : "";
    const out = [];
    if (letter && JV_CODE_PREFIX_MAP[letter]) out.push(JV_CODE_PREFIX_MAP[letter] + "-" + (cd[3] || ""));
    if (cd && cd[3]) out.push(letter + "-" + cd[3]);
    out.push(jvCarCodeKey(original), original);
    const seen = Object.create(null), uniq = [];
    for (let i = 0; i < out.length; i++) if (out[i] && !seen[out[i]]) { seen[out[i]] = 1; uniq.push(out[i]); }
    return uniq;
}
/* F-11（063 §四）：站点搜索用的候选词列表。
   三个搜索入口（磁力搜索 / 字幕(迅雷) / 字幕(SubTitleCat)）此前都是把番号原样拼进 URL，
   一处归一化都没有。实测（sukebei，CDP 9412）：
     300MIUM-1410 = 3 条   /  MIUM-1410 = 0 条
     300MIUM-689  = 3 条   /  MIUM-689  = 0 条
     116SHN-079   = 2 条   /  SHN-079   = 1 条
     T38-076      = 2 条   /  T-38076   = 2 条
     FC2-PPV-5008653 = 3 条 / FC2PPV-5008653 = 1 条 / 5008653 = 3 条 / PPV-5008653 = 0 条
   也就是说「站点发片用的是完整前缀形态」，而本地库 43144 条里裸形态有 38919 条 ——
   直接用裸形态去搜，绝大多数点击都会搜不到。这里按「完整前缀形态 → 裸形态」排序给出候选，
   调用方逐个查、命中即停（与 EMBY 的 jvEmbySearchTerms 同一套思路，但站点侧不接受纯数字紧凑形态）。 */
function jvSearchTerms(code) {
    const c = String(code == null ? "" : code).trim();
    if (!c) return [];
    const out = [];
    const push = function (v) { const s = String(v == null ? "" : v).trim(); if (s && out.indexOf(s) < 0) out.push(s); };
    const fc = c.match(/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{4,})$/i);
    if (fc) {
        /* sukebei 上 FC2 三种写法实测：FC2-PPV-数字 3 条、纯数字 3 条、FC2PPV-数字 1 条 */
        push("FC2-PPV-" + fc[1]);
        push(fc[1]);
        push("FC2PPV-" + fc[1]);
        return out;
    }
    /* jvCarCodeVariants 已经把「补全前缀形态」排在最前（300MIUM-1410 在 MIUM-1410 之前），
       正好是站点标题的写法，直接复用，避免再维护一份前缀表。 */
    const hyphen = [], compact = [];
    try {
        (jvCarCodeVariants(c) || []).forEach(function (v) {
            const s = String(v == null ? "" : v).trim();
            if (!s) return;
            (s.indexOf("-") >= 0 ? hyphen : compact).push(s);
        });
    } catch (e) {}
    (hyphen.length ? hyphen : compact).forEach(push);
    push(c);
    if (!out.length) push(c);
    return out;
}
/* 封面换源（纯函数 + GM Referer blob 兜底；V2 用原生 GM_xmlhttpRequest） */
function jvCoverFallbackUrl(src) {
    const s = String(src == null ? "" : src).trim();
    if (!s) return "";
    let clean = s.replace(/&quot;/g, "").trim();
    clean = clean.replace(/^url\s*\(\s*/i, "").trim();
    while (/^["']/.test(clean)) clean = clean.replace(/^["']/, "").trim();
    clean = clean.replace(/["')\s;]+$/g, "").trim();
    return clean;
}
function jvCoverFallbackChain(settings, code) {
    const raw = String((settings && settings.coverFallbackChain) || "");
    if (!raw) return [];
    const codeText = String(code == null ? "" : code).trim(), out = [];
    raw.split(/[\s,，、;；\n]+/).forEach(function (tpl) {
        const t = String(tpl || "").trim();
        if (!t) return;
        const u = jvCoverFallbackUrl(t.replace(/\$\{code\}/gi, encodeURIComponent(codeText)));
        if (u && out.indexOf(u) === -1) out.push(u);
    });
    return out;
}
function jvFetchImageBlob(url, referer) {
    return new Promise(function (resolve) {
        const u = jvCoverFallbackUrl(url);
        if (!u || typeof GM_xmlhttpRequest !== "function") { resolve(""); return; }
        let done = false;
        const finish = v => { if (!done) { done = true; resolve(v || ""); } };
        try {
            GM_xmlhttpRequest({
                method: "GET", url: u, responseType: "blob", timeout: 12000,
                headers: referer ? { Referer: referer, "Cache-Control": "no-cache" } : { "Cache-Control": "no-cache" },
                onload: function (res) {
                    const body = res && res.response;
                    if (!(res && res.status >= 200 && res.status < 300) || !body) { finish(""); return; }
                    try { finish(URL.createObjectURL(body)); } catch (e) { finish(""); }
                },
                onerror: function () { finish(""); },
                ontimeout: function () { finish(""); }
            });
        } catch (e) { finish(""); }
    });
}
function jvAttachCardCover(cardEl, code, settings) {
    if (!cardEl || cardEl.getAttribute("data-jv-cover-bound") === "1") return;
    const img = cardEl.querySelector("img");
    if (!img) return;
    cardEl.setAttribute("data-jv-cover-bound", "1");
    const primary = img.getAttribute("src") || img.getAttribute("data-src") || "";
    const extra = typeof storageManager !== "undefined" && storageManager
        ? jvCoverFallbackChain(settings || window.__jvCoverSettings || {}, code) : [];
    const chain = [];
    [primary].concat(extra).forEach(v => { const u = jvCoverFallbackUrl(v); if (u && chain.indexOf(u) === -1) chain.push(u); });
    if (chain.length < 2) return; // 无备用地址不做换源（避免无意义重试）
    let idx = 0;
    img.addEventListener("error", function () {
        idx++;
        if (idx < chain.length) { img.setAttribute("src", chain[idx]); return; }
        let referer = "";
        try { const m = /^https?:\/\/([^/]+)/i.exec(chain[chain.length - 1]); referer = m ? ("https://" + m[1] + "/") : location.href; } catch (e) {}
        jvFetchImageBlob(chain[chain.length - 1], referer).then(blob => { if (blob) { img.setAttribute("data-jv-cover-blob", "1"); img.setAttribute("src", blob); } });
    });
}
/* 排序 B 键：javdb 近 N 页汇总 → 番号去重 → 人数降序 → 截断（DOM 节点移动抗 D2） */
const JV_RESORT_PEOPLE_RE = /由\s*(\d+)\s*人/;
const JV_RESORT_BTN_ID = "jv-resort-btn";
// 重排序运行期人数正则：默认沿用 JV_RESORT_PEOPLE_RE；用户可在设置面板改 resortPeoplePattern（非法正则回落默认）
let __jvResortPeopleRe = JV_RESORT_PEOPLE_RE;
function jvResortConfig() {
    return storageManager.getSetting().then(function (s) {
        s = s || {};
        const pages = parseInt(s.resortMaxPages, 10), disp = parseInt(s.resortDisplayCount, 10),
              start = parseInt(s.resortStartPage, 10), batch = parseInt(s.resortBatchSize, 10);
        // 全部参数默认值 = 原硬编码行为，保证零回归；clamp 与原先一致（20/500）
        const people = (typeof s.resortPeoplePattern === "string" && s.resortPeoplePattern) ? s.resortPeoplePattern : JV_RESORT_PEOPLE_RE.source;
        const pageParam = (typeof s.resortPageParam === "string" && s.resortPageParam) ? s.resortPageParam : "page";
        try { __jvResortPeopleRe = new RegExp(people); } catch (e) { __jvResortPeopleRe = JV_RESORT_PEOPLE_RE; }
        return {
            maxPages: isFinite(pages) && pages > 0 ? Math.min(pages, 20) : 9,
            displayCount: isFinite(disp) && disp > 0 ? Math.min(disp, 500) : 100,
            startPage: isFinite(start) && start > 0 ? Math.min(start, 20) : 2,
            batchSize: isFinite(batch) && batch > 0 ? Math.min(batch, 20) : 3,
            peoplePattern: people,
            pageParam: pageParam
        };
    });
}
function jvResortPageUrl(baseUrl, page, pageParam) {
    const param = (typeof pageParam === "string" && pageParam) ? pageParam : "page";
    const base = String(baseUrl == null ? "" : baseUrl);
    const hasRe = new RegExp("[?&]" + param + "=[0-9]+");
    const repRe = new RegExp("([?&]" + param + "=)[0-9]+");
    if (hasRe.test(base)) return base.replace(repRe, "$1" + page);
    return base + (base.indexOf("?") === -1 ? "?" : "&") + param + "=" + page;
}
function jvResortHttpText(url) {
    return new Promise(function (resolve, reject) {
        GM_xmlhttpRequest({ method: "GET", url: url, timeout: 15000,
            onload: function (res) { (res && res.status >= 200 && res.status < 300) ? resolve(String(res.responseText || "")) : reject(new Error("HTTP " + (res && res.status))); },
            onerror: function () { reject(new Error("网络错误")); },
            ontimeout: function () { reject(new Error("请求超时")); }
        });
    });
}
function jvResortParse(html) {
    const out = [];
    $("<div>" + html + "</div>").find(".movie-list .item").each(function () {
        const el = this, $el = $(el);
        const m = __jvResortPeopleRe.exec($el.find(".score .value").text() || $el.find(".score").text() || "");
        const code = ($el.find(".video-title strong").first().text() || "").trim();
        out.push({ el: el, peopleCnt: m ? parseInt(m[1], 10) : 0, code: code, fresh: true });
    });
    return out;
}
async function jvResortByPeopleCount() {
    if (!isJavDb) return { ok: false, reason: "仅 javdb 支持按人数重排序" };
    const cfg = await jvResortConfig();
    const $container = $(".movie-list");
    if (!$container.length) return { ok: false, reason: "找不到列表容器" };
    const all = [];
    $container.find(".item").each(function () {
        const el = this, $el = $(el);
        const m = __jvResortPeopleRe.exec($el.find(".score .value").text() || $el.find(".score").text() || "");
        const code = ($el.find(".video-title strong").first().text() || "").trim();
        all.push({ el: el, peopleCnt: m ? parseInt(m[1], 10) : 0, code: code, fresh: false });
    });
    if (!all.length) return { ok: false, reason: "当前页无卡片" };
    const base = window.location.href;
    for (let p = cfg.startPage; p <= cfg.maxPages; p += cfg.batchSize) {
        const batch = [];
        for (let q = p; q < Math.min(p + cfg.batchSize, cfg.maxPages + 1); q++) batch.push(q);
        const results = await Promise.all(batch.map(pg =>
            jvResortHttpText(jvResortPageUrl(base, pg, cfg.pageParam)).then(jvResortParse).catch(() => [])));
        results.forEach(list => list.forEach(r => all.push(r)));
    }
    const seen = Object.create(null);
    const uniq = all.filter(function (r) {
        const k = jvCarCodeKey(r.code);
        if (!k || seen[k]) return false;
        seen[k] = 1; return true;
    });
    uniq.sort((a, b) => b.peopleCnt - a.peopleCnt);
    const shown = uniq.slice(0, cfg.displayCount);
    window.__jvResorting = true;
    try {
    const keep = new Set(shown.map(r => r.el));
    $container.children().each(function () { if (!keep.has(this)) $(this).remove(); });
    shown.forEach(function (r) { $container[0].appendChild(r.el); });
    const fresh = shown.filter(r => r.fresh);
    if (fresh.length) {
        try {
            const list = await storageManager.getCarList();
            const byCode = Object.create(null);
            list.forEach(x => { byCode[jvCarCodeKey(x.carNum)] = x.status || ""; });
            fresh.forEach(function (r) {
                const st = byCode[jvCarCodeKey(r.code)];
                const map = { filter: "IS_FILTERED", noRes: "IS_NO_RES", hasDown: "IS_HAS_DOWN", hasWatch: "IS_HAS_WATCH", favorite: "IS_FAVORITE", waitDown: "IS_WAIT_DOWN" };
                const style = TAG_STYLES[map[st]];
                if (style && style.text) $(r.el).find(".tags").append('<span class="tag status-tag" style="background-color:' + style.color + ';color:white;font-size:11px;padding:1px 4px;border-radius:3px;margin-left:4px;">' + style.text + "</span>");
            });
        } catch (e) {}
        setTimeout(function () { typeof jvRescan === "function" && jvRescan(); }, 100);
    }
    clog.log("重排序完成：合并 " + uniq.length + " 部，显示前 " + shown.length + " 部（取 " + cfg.maxPages + " 页）");
    } finally {
        setTimeout(function () { window.__jvResorting = false; }, 300);
    }
    return { ok: true, total: uniq.length, shown: shown.length };
}
/* 全局暴露：供后期联动一把抓（与 __jvStatusMap 同思路，不动渲染逻辑） */
try {
    window.__jvCarCode = { key: jvCarCodeKey, variants: jvCarCodeVariants, extract: jvExtractCarCode, enabled: jvNormEnabled };
    window.__jvCoverSettings = window.__jvCoverSettings || {};
} catch (e) {}
unsafeWindow.gmHttp = window.gmHttp = new class {
    async get(url, params = {}, headers = {}, noRedirect) {
        return this.gmRequest("GET", url, null, params, headers, noRedirect);
    }
    post(url, data = {}, headers = {}) {
        headers = {
            "Content-Type": "application/json",
            ...headers
        };
        let jsonData = JSON.stringify(data);
        return this.gmRequest("POST", url, jsonData, null, headers);
    }
    postForm(url, data = {}, headers = {}) {
        headers || (headers = {});
        headers["Content-Type"] || (headers["Content-Type"] = "application/x-www-form-urlencoded");
        let body = "";
        data && Object.keys(data).length > 0 && (body = Object.entries(data).map((([key, value]) => `${key}=${value}`)).join("&"));
        return this.gmRequest("POST", url, body, null, headers);
    }
    postFileFormData(url, data = {}, headers = {}) {
        headers || (headers = {});
        const boundary = `----WebKitFormBoundary${Math.random().toString(36).substring(2)}`;
        headers["Content-Type"] = `multipart/form-data; boundary=${boundary}`;
        let body = "";
        data && Object.keys(data).length > 0 && (body = Object.entries(data).map((([key, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`)).join(""));
        body += `--${boundary}--`;
        return this.gmRequest("POST", url, body, null, headers);
    }
    async downloadFileInChunks(url, headers = {}) {
        const httpTimeout = await storageManager.getSetting("httpTimeout", 5e3), httpRetryCount = await storageManager.getSetting("httpRetryCount", 3);
        clog.log("正在获取文件大小...");
        let fileSize, mimeType;
        try {
            const sizeResponse = await utils.retry((() => new Promise(((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: "GET",
                    url: url,
                    headers: {
                        ...headers,
                        Range: "bytes=0-0"
                    },
                    timeout: httpTimeout,
                    onload: resolve,
                    onerror: e => reject(new Error("网络错误：无法获取文件大小")),
                    ontimeout: () => reject(new Error("超时：获取文件大小"))
                });
            }))), httpRetryCount);
            if (206 !== sizeResponse.status && 200 !== sizeResponse.status) throw new Error(`请求文件大小失败，状态码: ${sizeResponse.status}`);
            {
                const rangeHeader = sizeResponse.responseHeaders.match(/content-range:\s*bytes\s*\d+-\d+\/(\d+)/i), typeHeader = sizeResponse.responseHeaders.match(/content-type:\s*([^\s;]+)/i);
                if (rangeHeader && rangeHeader[1]) fileSize = parseInt(rangeHeader[1], 10); else {
                    if (!sizeResponse.responseHeaders.match(/content-length:\s*(\d+)/i) || 200 !== sizeResponse.status) throw new Error("无法从响应头中获取文件总大小，服务器可能不支持 Range 请求。");
                    {
                        const lengthHeader = sizeResponse.responseHeaders.match(/content-length:\s*(\d+)/i);
                        fileSize = parseInt(lengthHeader[1], 10);
                        clog.warn("服务器返回 200 状态码，可能不支持 Range 请求。将尝试完整下载。");
                    }
                }
                typeHeader && typeHeader[1] && (mimeType = typeHeader[1]);
                clog.log(`文件总大小：${(fileSize / 1024 / 1024).toFixed(2)} MB, MIME 类型: ${mimeType || "未知"}`);
            }
        } catch (e) {
            clog.error("获取文件大小失败:", e.message);
            throw e;
        }
        if (!fileSize || fileSize <= 0) throw new Error("获取到的文件大小无效或服务器拒绝提供大小信息。");
        const numChunks = Math.ceil(fileSize / 1048576), chunkPromises = [], downloadedChunks = new Array(numChunks);
        clog.log(`文件将被分为 ${numChunks} 块进行下载 (每块约 ${1..toFixed(2)} MB)`);
        for (let i = 0; i < numChunks; i++) {
            const start = 1048576 * i, rangeHeader = `bytes=${start}-${Math.min(start + 1048576 - 1, fileSize - 1)}`, chunkPromise = await utils.retry((() => new Promise(((resolve, reject) => {
                const currentHeaders = {
                    ...headers,
                    Range: rangeHeader,
                    Accept: "application/octet-stream"
                };
                GM_xmlhttpRequest({
                    method: "GET",
                    url: url,
                    headers: currentHeaders,
                    timeout: httpTimeout,
                    responseType: "arraybuffer",
                    onload: response => {
                        if (206 === response.status || 200 === response.status) if (response.response instanceof ArrayBuffer) {
                            downloadedChunks[i] = response.response;
                            clog.log(`成功下载第 ${i + 1}/${numChunks} 块 (${rangeHeader})`);
                            resolve();
                        } else reject(new Error(`第 ${i + 1} 块响应不是 ArrayBuffer。`)); else reject(new Error(`第 ${i + 1} 块请求失败，状态码: ${response.status}`));
                    },
                    onerror: error => reject(new Error(`第 ${i + 1} 块网络错误: ${error.error}`)),
                    ontimeout: () => reject(new Error(`第 ${i + 1} 块超时。`))
                });
            }))), httpRetryCount);
            chunkPromises.push(chunkPromise);
        }
        try {
            await Promise.all(chunkPromises);
            clog.log("所有分块下载完成，开始合并...");
        } catch (e) {
            clog.error("分块下载过程中发生错误:", e.message);
            throw e;
        }
        const finalBlob = new Blob(downloadedChunks);
        finalBlob.size !== fileSize && clog.warn(`警告：合并后的 Blob 大小 (${finalBlob.size}) 与预期文件大小 (${fileSize}) 不匹配！`);
        return await finalBlob.text();
    }
    async gmRequest(method, url, data = {}, params = {}, headers = {}, noRedirect = !1) {
        if (params && Object.keys(params).length) {
            const queryString = new URLSearchParams(params).toString();
            url += (url.includes("?") ? "&" : "?") + queryString;
        }
        const httpTimeout = await storageManager.getSetting("httpTimeout", 5e3), httpRetryCount = await storageManager.getSetting("httpRetryCount", 3);
        data || (data = void 0);
        return await utils.retry((() => new Promise(((resolve, reject) => {
            GM_xmlhttpRequest({
                method: method,
                url: url,
                headers: headers,
                timeout: httpTimeout,
                data: data,
                onload: response => {
                    try {
                        noRedirect && response.finalUrl !== url && reject("请求被重定向了,URL是:" + response.finalUrl);
                        if (response.status >= 200 && response.status < 300) if (response.responseText) try {
                            resolve(JSON.parse(response.responseText));
                        } catch (e) {
                            resolve(response.responseText);
                        } else resolve(response.responseText || response); else {
                            clog.error("请求失败,状态码:", response.status, url);
                            if (response.responseText) try {
                                const errorData = JSON.parse(response.responseText);
                                reject(errorData);
                            } catch {
                                reject(new Error(response.responseText || `请求发生错误 ${response.status}`));
                            } else reject(new Error(`请求发生错误 ${response.status}`));
                        }
                    } catch (e) {
                        reject(e);
                    }
                },
                onerror: error => {
                    clog.error("网络错误:", url);
                    reject(new Error(error.error || "网络错误"));
                },
                ontimeout: () => {
                    reject(new Error("请求超时: " + url));
                }
            });
        }))), httpRetryCount);
    }
};

unsafeWindow.storageManager = window.storageManager = new StorageManager;

// ===== V2-SYNC-COMBO-START =====
// 跨站标识同步：GM 值 delta 通道（按脚本跨域名共享，绕开各站 IndexedDB origin 隔离）
const JV_SYNC_DELTA_KEY = 'jv_sync_delta';
const JV_SYNC_CONFLICT_MS = 60000;
const JV_STATUS_RANK = Object.freeze({ filter:6, noRes:5, hasDown:4, hasWatch:3, favorite:2, waitDown:1, '':0 });
const jvInstanceId = String(Date.now()) + '-' + Math.random().toString(36).slice(2);
function jvSyncRank(st){ return JV_STATUS_RANK[st] || 0; }
function jvMergeStatus(local, remote){
  if(!remote) return local; if(!local) return remote;
  const dt = Math.abs((remote.t||0) - (local.t||0));
  if(dt <= JV_SYNC_CONFLICT_MS){ return jvSyncRank(remote.s) > jvSyncRank(local.s) ? remote : local; }
  return (remote.t||0) > (local.t||0) ? remote : local;
}
function jvCarListToMap(carList, prev){
  const out = {};
  (carList||[]).forEach(function(it){
    const c = ((it&&it.carNum)||'').toLowerCase(); if(!c) return;
    const st = it.status||''; const p = prev&&prev[c];
    out[c] = { s:st, t:(p && p.s===st && p.t) ? p.t : Date.now() };
  });
  return out;
}
function jvMapToDelta(cur, prev){
  const changes = {};
  Object.keys(cur||{}).forEach(function(c){
    const n = cur[c], o = prev&&prev[c];
    if(!o || o.s!==n.s) changes[c] = { s:n.s, t:n.t };
  });
  return changes;
}
function jvApplyDeltaToList(carList, changes, mirror){
  let changed = false;
  const list = (carList||[]).map(function(it){
    const c = ((it&&it.carNum)||'').toLowerCase(); const ch = changes&&changes[c];
    if(!c||!ch) return it;
    const localRec = { s:it.status||'', t:(mirror&&mirror[c]&&mirror[c].t)||0 };
    const win = jvMergeStatus(localRec, ch);
    if(win.s !== (it.status||'')){ changed = true; return Object.assign({}, it, { status: win.s }); }
    return it;
  });
  return { list:list, changed:changed };
}
window.__jvSyncMirror = window.__jvSyncMirror || {};
let __jvSyncWriting = false;
const JV_SYNC_DEBOUNCE_MS = 500;
let __jvSyncPendingList = null;
let __jvSyncTimer = null;
function jvSyncWarn(){ try{ console.warn.apply(console, arguments); }catch(e){} }
// 500ms 防抖：多次 setItem 合并为一次 diff + 一次 GM_setValue（批次A §3）
function jvSyncOnWrite(carList){
  if(__jvSyncWriting) return;
  __jvSyncPendingList = carList;
  if(__jvSyncTimer) clearTimeout(__jvSyncTimer);
  __jvSyncTimer = setTimeout(function(){
    __jvSyncTimer = null;
    const pending = __jvSyncPendingList;
    __jvSyncPendingList = null;
    if(pending) jvSyncFlushWrite(pending);
  }, JV_SYNC_DEBOUNCE_MS);
}
function jvSyncFlushWrite(carList){
  try{
    const prev = window.__jvSyncMirror||{};
    const isSeed = Object.keys(prev).length === 0;
    const cur = jvCarListToMap(carList, prev);
    const changes = jvMapToDelta(cur, prev);
    window.__jvSyncMirror = cur;
    if(!isSeed && Object.keys(changes).length && typeof GM_setValue === 'function'){
      GM_setValue(JV_SYNC_DELTA_KEY, { from:jvInstanceId, changes:changes, ts:Date.now() });
    }
  }catch(e){ jvSyncWarn('跨站同步写入失败', e); }
}
async function jvSyncOnRemote(delta){
  if(!delta || delta.from === jvInstanceId) return;
  const changes = delta.changes||{}; if(!Object.keys(changes).length) return;
  try{
    const cur = await storageManager.getCarList();
    const mirror = window.__jvSyncMirror||{};
    const r = jvApplyDeltaToList(cur, changes, mirror);
    if(r.changed){
      __jvSyncWriting = true;
      try{ await storageManager.forage.setItem(storageManager.car_list_key, r.list); } finally { __jvSyncWriting = false; }
      Object.keys(changes).forEach(function(c){ mirror[c] = changes[c]; });
      window.__jvSyncMirror = mirror;
      window.clean_cacheCarList && window.clean_cacheCarList();
      window.refresh && window.refresh();
    }
  }catch(e){ jvSyncWarn('跨站同步合并失败', e); }
}
async function jvSyncStartup(){
  try{
    /* R-21：设置镜像一次性播种 —— GM 里还没有设置镜像、而本域已有设置时，把本域设置写成跨站基准。
       之后 A 组轻量站首次访问即可从 GM 取到完整设置（EMBY 配置、配色、各开关全部生效）。 */
    try{
      if(!jvReadMirrorSetting() && typeof GM_setValue === 'function'){
        const localSetting = await storageManager.getSetting();
        if(localSetting && Object.keys(localSetting).length) jvWriteMirrorSetting(localSetting);
      }
    }catch(e){ jvSyncWarn('设置镜像播种跳过', e); }
    const list = await storageManager.getCarList();
    window.__jvSyncMirror = jvCarListToMap(list, null);
    if(typeof GM_getValue === 'function'){
      const d = GM_getValue(JV_SYNC_DELTA_KEY, null); if(d) await jvSyncOnRemote(d);
    }
    if(typeof GM_addValueChangeListener === 'function'){
      GM_addValueChangeListener(JV_SYNC_DELTA_KEY, function(name, oldV, newV){ if(newV) jvSyncOnRemote(newV); });
    }
  }catch(e){ jvSyncWarn('跨站同步启动失败', e); }
}
const __jvOrigSetItemFn = setItem_fn;
setItem_fn = async function(key, data){
  await __jvOrigSetItemFn.call(this, key, data);
  if(key === this.car_list_key) jvSyncOnWrite(data);
};

// 可自定义连击键：Z18 四件套精简移植（原生 keypress，不搬旧 findGmApi）
const JV_COMBO_KEYS = [
  { k:'comboRescanHotKey',   d:'ss', label:'重扫/恢复DOM', act:'rescan' },
  { k:'comboCopyCodeHotKey', d:'ww', label:'复制番号',     act:'copyCode' },
  // 批次H #6（m02346 拍板）：ee = 只渲染可点链接、点击才跳；直接打开主站改绑自定义键（默认 oo）。
  { k:'comboRenderLinksHotKey', d:'ee', label:'渲染可点链接(点击才跳)', act:'renderLinks' },
  { k:'comboOpenSiteHotKey', d:'oo', label:'直接打开主站', act:'openSite' },
  { k:'comboCopyMagnetHotKey', d:'aa', label:'复制磁力',   act:'copyMagnet' },
  { k:'comboCopyEd2kHotKey',   d:'qq', label:'复制Ed2k',   act:'copyEd2k' },
  // 批次 3-2（058 §1K.2 #13 / 059 3-2）：sukebei 专用三列批量复制，触发键同样走这套可自定义连击机制。
  { k:'comboCopyTripleHotKey', d:'zz', label:'复制番号+日期+磁链(仅sukebei)', act:'copyTriple' }
];
const JV_COMBO_INTERVAL = 500;
function jvIsTypingTarget(t){ return !!(t && (t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable)); }
class JvKeysEvent {
  constructor(interval){ this.interval = interval||JV_COMBO_INTERVAL; this.seq=[]; this.bus={}; this.bound=false; }
  on(seq, fn){ if(seq) this.bus[String(seq).toLowerCase()] = fn; }
  clear(){ this.bus = {}; this.seq = []; }
  handle(e){
    if(jvIsTypingTarget(e.target)) return;
    const k = (e.key||'').toLowerCase(); if(k.length !== 1) return;
    const now = Date.now();
    this.seq = this.seq.filter(function(x){ return now - x.t <= this.interval; }.bind(this));
    this.seq.push({ k:k, t:now });
    const joined = this.seq.map(function(x){ return x.k; }).join('');
    const hits = Object.keys(this.bus).filter(function(s){ return s && joined.endsWith(s); });
    if(hits.length){
      hits.sort(function(a,b){ return b.length - a.length; });
      const hit = hits[0]; this.seq = [];
      jvRenderArmed = true;   // 批次R：任一连击命中即解锁渲染门禁（ee/ss 均可用）
      try{ this.bus[hit](e); }catch(err){ jvSyncWarn('连击动作执行失败', err); }
    }
  }
  start(){ if(this.bound) return; this.bound = true; const self=this; document.addEventListener('keypress', function(e){ self.handle(e); }); }
}
const jvComboBus = new JvKeysEvent(JV_COMBO_INTERVAL);
function jvFirstLinkCode(){ const a=document.querySelector('.jv-link[data-jv-code], .jv-title-link[data-jv-code]'); return a ? a.getAttribute('data-jv-code') : ''; }
/* 批次 3-2（058 §1K.2 #13）：sukebei 专用三列批量复制（番号 \t 日期 \t 磁链，\n 分记录）。
   蓝本 = Sukebei JAV Enhancer 的 copyAllMagnets（只读参考）：有勾选则只复制勾选行，否则回退全表；
   一行多条磁链逐条展开成多行；番号用 V2 自己的 jvExtractCarCode，日期用 V2 自己的发行日期缓存
   （jv_release_date_cache，查不到写「未知」），不引入参考脚本的 sukebei_cache、也不加它那套合并行徽标。
   只在 sukebei 生效：其它站点调用直接提示，不影响 #1 的 aa/qq/ww 普通复制。 */
function jvCopyTripleMagnets() {
    try {
        const host = String(window.location.hostname || "").toLowerCase();
        const onSukebei = /sukebei/.test(host) || !!(activeAdapter && activeAdapter.id === "sukebei");
        if (!onSukebei) { show.info("三列复制仅在 Sukebei 生效"); return 0; }
        const checks = document.querySelectorAll('table.torrent-list tr input[type="checkbox"]:checked');
        let rows = [];
        if (checks.length) {
            Array.prototype.forEach.call(checks, function (cb) {
                const tr = cb.closest ? cb.closest("tr") : null;
                if (tr) rows.push(tr);
            });
        } else {
            rows = Array.prototype.slice.call(document.querySelectorAll("table.torrent-list tr"));
        }
        let cache = {};
        try { cache = (typeof jvReadReleaseCache === "function") ? (jvReadReleaseCache() || {}) : {}; } catch (e) { cache = {}; }
        const lines = [];
        rows.forEach(function (row) {
            if (!row) return;
            const titleLink = row.querySelector('td:nth-child(2) a');
            if (!titleLink) return;
            let code = "";
            try { code = (typeof jvExtractCarCode === "function") ? jvExtractCarCode(titleLink.textContent) : null; } catch (e) { code = null; }
            if (!code) code = "未知";
            let date = "未知";
            try {
                const hit = cache[code] || cache[String(code).toUpperCase()];
                if (hit && hit.date) date = hit.date;
            } catch (e) {}
            const magnets = row.querySelectorAll('a[href^="magnet:"]');
            Array.prototype.forEach.call(magnets, function (m) {
                const href = m.getAttribute("href") || "";
                if (href) lines.push(code + "\t" + date + "\t" + href);
            });
        });
        if (!lines.length) { show.info("未找到磁链"); return 0; }
        if (typeof GM_setClipboard === "function") GM_setClipboard(lines.join("\n"), "text");
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines.join("\n"));
        show.ok("已复制 " + lines.length + " 条记录（番号 + 日期 + 磁链）");
        return lines.length;
    } catch (e) {
        try { show.error("三列复制失败，请查看控制台"); } catch (e2) {}
        return 0;
    }
}
function jvComboActions(){
  return {
    /* 批 1-7（058 §1.2 条款7 / 059 1-7）：ss 语义对齐 JEL clearDoms —— 只做还原（拆回纯文本），不做重扫，
       否则刚拆完又被渲染回去等于没还原。还原同时收回渲染门禁，避免 MutationObserver 触发回灌；
       再按 ee 即可重新渲染。 */
    rescan: function(){ if(typeof jvRestoreLinks === 'function') jvRestoreLinks(); try { jvRenderArmed = false; } catch(e) {} show.info('已还原为纯文本（按 ee 重新渲染）'); },
    copyCode: function(){ const c=jvFirstLinkCode(); if(c){ if(typeof GM_setClipboard==='function') GM_setClipboard(c,'text'); show.info('已复制番号: '+c); } else show.info('当前页未找到番号链接'); },
    // 批次H #6：ee 只渲染可点链接（注入 jv-link），真正跳转靠点击链接；与 rescan 共用渲染器。
    renderLinks: function(){ if(typeof jvRescan === 'function') jvRescan(); show.info('已渲染可点链接：左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号'); },
    openSite: function(){ const c=jvFirstLinkCode(); if(c){ const cfg=jvLinkCfg(); if(typeof jvOpen==='function') jvOpen(c, cfg, 'main'); else window.open(jvFill(cfg.openSite, c),'_blank'); } else show.info('当前页未找到番号链接'); },
    copyMagnet: function(){ const a=document.querySelector('a[href^="magnet:"]'); if(a){ if(typeof GM_setClipboard==='function') GM_setClipboard(a.getAttribute('href'),'text'); show.info('已复制磁力链接'); } else show.info('当前页未找到磁力链接'); },
    copyEd2k: function(){ const a=document.querySelector('a[href^="ed2k://"]'); if(a){ if(typeof GM_setClipboard==='function') GM_setClipboard(a.getAttribute('href'),'text'); show.info('已复制Ed2k链接'); } else show.info('当前页未找到Ed2k链接'); },
    copyTriple: function(){ if(typeof jvCopyTripleMagnets === 'function') jvCopyTripleMagnets(); else show.info('当前页未找到磁链'); }
  };
}
async function jvComboStart(){
  jvComboBus.clear();
  let cfg = {}; try{ cfg = await storageManager.getSetting(); }catch(e){}
  // 批次H #11：连击识别窗口可配置（默认 500ms，非法回落默认）。
  // 批次二 NEW-04：下限钳制到 100ms——规格书 §5.3 定义「100ms 窗口」，若用户填 <100（如 50ms），
  // 两次按键间隔恰好 100ms 会被 JvKeysEvent.filter 淘汰而漏触；钳制后与规格一致且仍允许更快响应。
  const ci = parseInt(cfg.comboIntervalMs, 10);
  jvComboBus.interval = (isFinite(ci) && ci > 0) ? Math.max(100, ci) : JV_COMBO_INTERVAL;
  /* 批次 2-1（058 #5）：键位不敲死 —— 只有「从未保存过」（undefined/null）才回落到出厂默认；
     用户显式清空（空串）表示「关闭该动作」，不再被默认值顶回去。 */
  const jvComboPick = function(key, dflt){ const v = cfg[key]; return (v === undefined || v === null) ? (dflt || '') : String(v); };
  JV_COMBO_KEYS.forEach(function(def){
    const el = document.querySelector('.jv-combo-input[data-combo-key="'+def.k+'"]');
    if(el) el.value = jvComboPick(def.k, def.d);
  });
  const acts = jvComboActions();
  JV_COMBO_KEYS.forEach(function(def){
    const seq = jvComboPick(def.k, def.d).toLowerCase();
    if(seq && acts[def.act]) jvComboBus.on(seq, acts[def.act]);
  });
  jvComboBus.start();
}
// 批次S P1：保存连击键后重启总线（重新读取设置并重绑动作），无需刷新页面。
// 独立成函数是为了让静态门「连击启动挂载唯一」的断言保持成立。
function jvComboRefresh(){ return jvComboStart() }
// 连击序列录入（专用 class，跳过 #hotkey-panel [id] 通用绑定）
document.addEventListener('keydown', function(e){
  const el = e.target;
  if(!el || !el.classList || !el.classList.contains('jv-combo-input')) return;
  const k = (e.key||'');
  if(k === 'Backspace'){ e.preventDefault(); el.value = el.value.slice(0,-1); return; }
  if(k === 'Escape' || k === 'Delete'){ e.preventDefault(); el.value = ''; return; }
  if(k.length === 1 && !/[\u4e00-\u9fa5]/.test(k)){ e.preventDefault(); el.value = (el.value + k).slice(-12); }
}, true);
// ===== V2-SYNC-COMBO-END =====

// ===== V2-EMBY-DUP-START =====
/* 第二梯队 §4/§5/§6/§7：EMBY 单源查重 + 批量标注 + 命中卡片高亮。
   设计红线（计划 §12/§13）：
   - 网络一律走 gmHttp(GM_xmlhttpRequest)，不用原生 fetch（跨域 + X-Emby-Token 触发 preflight 必挂）。
   - 凭据 serverUrl/apiKey 运行时由用户在设置面板填写，绝不硬编码、绝不写入日志/文件。
   - EMBY 连不上/未配置/密钥错 → 返回 null 表示"不可用"，调用方安静跳过（只 clog.warn，不改任何状态）。
   - 番号归一复用 window.__jvCarCode.key，不另起一套；查询词统一过 jvEmbySearchTerm（R-41：FC2 类番号必须改写成 fc2-数字，否则 EMBY 库里叫「FC2-5008653」的条目永远查不到）。
   - 批量写复用 storageManager.saveCarList（一次 setItem = 一次广播），六态逻辑一行不动。 */
function jvEmbyCfg(settings) {
    const s = settings || {};
    return {
        root: s.serverUrl || "http://127.0.0.1:8096",
        seg: s.embyApiPath === "/Items" ? "/Items" : "/emby/Items",
        apiKey: s.apiKey || ""
    };
}
/* R-41（用户 m02193/m02218）：EMBY 库里的 FC2 条目名是「FC2-5008653」这种「FC2-数字」形式，
   没有 PPV 段；而站点标题里的番号是「FC2-PPV-5008653」/「FC2PPV-5008653」。
   原样拿去 searchTerm 必然 0 命中，于是 7 条 FC2 全都没有绿菱形（非 FC 的 HAWA-390 / DLDSS-575 正常）。
   JEL 的解法（_参考资料\Jellyfin番号过滤\src\Jellyfin番号过滤.user.js:1140-1141
   `if (type === 'fc2') { code = `fc2-${code}` }`）就是查询前把 FC2 改写成 fc2-数字，这里照抄同一策略。
   实测（tests\_emby_probe4.js / _emby_probe5.js）：
     FC2PPV-5008653 → total=0，fc2-5008653 → total=1；FC2-PPV-5008750 → total=0，fc2-5008750 → total=1。 */
function jvEmbySearchTerm(code) {
    const c = String(code == null ? "" : code).trim();
    if (!c) return "";
    const fc = c.match(/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{4,})$/i);
    if (fc) return "fc2-" + fc[1];
    return c;
}
/* F-5（062 §5.2）：EMBY 库里同一条片子可能只以「裸形态」（MIUM-689）或只以「完整前缀形态」
   （300MIUM-689）之一存在，而站点标题写的是另一种。实测（tests\_emby_prefix_hit.js）：
     MIUM-689 total=2 / 300MIUM-689 total=0；SCUTE-1414 2 / 229SCUTE-1414 0；INSTV-592 2 / 413INSTV-592 0；
     SHN-078 2 / 116SHN-078 0；DCV-197 2 / 277DCV-197 0；TEN-034 2 / 459TEN-034 0；SIMM-879 2 / 345SIMM-879 0。
   所以只发一个 searchTerm 时，口径相反的片子必然漏检。照抄 MediaTool `search_variants`
   （D:\Software development\MediaTool\app\modules\magnet.py:186-218）的做法：给出候选列表，
   首个是当前书写形态（保持原行为不变），其后依次是去前缀形态、补全前缀形态。
   代价：未命中时请求数 ×2（命中即停，不会发第二条）。 */
function jvEmbySearchTerms(code) {
    const c = String(code == null ? "" : code).trim();
    if (!c) return [];
    const fc = c.match(/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{4,})$/i);
    if (fc) {
        const list = ["fc2-" + fc[1]];
        if (list.indexOf(fc[1]) < 0) list.push(fc[1]);
        return list;
    }
    const out = [c];
    const up = c.toUpperCase();
    const full = up.match(/^(\d{1,4})([A-Z]{1,12})[\-](.+)$/);
    if (full) {
        const bare = full[2] + "-" + full[3];
        if (out.indexOf(bare) < 0) out.push(bare);
        return out;
    }
    const bare = up.match(/^([A-Z]{1,12})[\-](.+)$/);
    if (bare) {
        try {
            const prefix = JV_CODE_PREFIX_MAP && JV_CODE_PREFIX_MAP[bare[1]];
            if (prefix) {
                const want = prefix + "-" + bare[2];
                if (out.indexOf(want) < 0) out.push(want);
            }
        } catch (e) {}
    }
    return out;
}
function jvEmbyQuery(code) {
    return {
        startIndex: 0,
        limit: 2,
        searchTerm: jvEmbySearchTerm(code),
        fields: "SortName",
        includeItemTypes: "Movie",
        recursive: "true",
        sortBy: "SortName",
        sortOrder: "Ascending",
        imageTypeLimit: 1
    };
}
function jvEmbyHit(resp) {
    return !!(resp && Array.isArray(resp.Items) && resp.Items.length > 0);
}
/* R-42（用户 m02218 真机复验发现）：EMBY 服务器对任意来源都返回
   `Access-Control-Allow-Origin: *`（实测 `GET http://192.168.5.41:8096/emby/Items` 响应头含
   `Access-Control-Allow-Origin: *` + `Access-Control-Allow-Headers: … X-Emby-Token …`），
   所以只要能过浏览器的混合内容检查，页面原生 fetch 就能直接取到 JSON，**不需要 TM 的跨源授权**。
   而 GM_xmlhttpRequest 走的是 TM 自己的授权闸门：真机上曾堆积十几个 ask.html 授权弹窗，
   一旦点过「拒绝」或弹窗卡住，发往本机/LAN EMBY 的请求会被拒（控制台
   `Refused to connect to "http://192.168.5.41:8096/emby/Items…"`）→ EMBY 全查不到 → 绿菱形全没了。
   故改为「先 fetch，失败再回落 GM」。注意：https 页面请求**公网** http 目标会被浏览器判
   Mixed Content 而失败；但私有地址（127/8、10/8、192.168/16、172.16/12）与 localhost 属于
   potentially trustworthy origin，**不受混合内容限制**，可正常 fetch（详见下方 F-1 注释）。 */
/* F-1（062 §5.1）：原先这里只判「目标是否 https」，把 https 页面（sukebei）上所有
   http 的 EMBY 目标一律判成不可 fetch，于是 75 条番号全挤进 GM 通道；而 GM 通道是
   **每请求固定 ~1000ms、与响应体大小无关**（连 127.0.0.1 的 200 字节响应也 1 秒），
   并发 2 → 75×1s÷2 ≈ 37.5 秒才出完绿菱形。
   实测（tests/_mixed_probe.js）：https 的 sukebei 页 fetch "http://192.168.5.41:8096/…"
   → 6ms / 200 / cors 通过。**Chrome 对私有地址有混合内容豁免**
   （potentially trustworthy origin），所以少一次 GM 就少 1 秒。
   判据改为「非 https 页面 / 目标本身 https / 目标主机是私有地址」三者之一即可 fetch。 */
function jvEmbyIsLocalHost(host) {
    const h = String(host || "").toLowerCase();
    if (!h) return false;
    if (h === "localhost" || h.endsWith(".localhost")) return true;
    const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return false;
    const a = +m[1], b = +m[2];
    if (a === 127 || a === 10) return true;                        // 127.0.0.0/8、10/8
    if (a === 192 && b === 168) return true;                       // 192.168/16
    if (a === 172 && b >= 16 && b <= 31) return true;              // 172.16/12
    return false;
}
function jvEmbyFetchUsable(url) {
    try {
        const p = String((window.location && window.location.protocol) || "").toLowerCase();
        const t = String(url || "");
        if (p !== "https:") return true;               // 非 https 页面不受混合内容限制
        if (t.toLowerCase().indexOf("https:") === 0) return true;
        return jvEmbyIsLocalHost(new URL(t).hostname); // 私有地址：混合内容豁免
    } catch (e) { return false; }
}
/* F-5：单候选请求（原 jvEmbyGet 主体，抽出来给下面的多路回退复用）。 */
/* F-2（062 §5.3）：进程内响应缓存，照抄 JEL 的 `codeMap`（_参考资料\Jellyfin番号过滤\src\Jellyfin番号过滤.user.js:208
   定义、:559-567 命中直接 return）。动机：`jvOutlineVisibleLinks` 与 `jvEmbyMarkVisibleLinks` 在
   同一次 `jvRescan` 里各跑一遍、查的是同一批番号（`jvRescan` L2454-2455），没缓存就查两遍；
   页面滚动/重扫也会重复查同一番号。缓存 key 用「实际发出的查询词」，因为 F-5 之后同一番号
   会依次试多个候选词，每个候选词的结果都值得单独缓存（下次可从命中的那条直接开始）。
   失效策略：只活在当前页面生命周期（不落盘），并提供 jvEmbyCacheClear() 供「重置跨源授权」
   与设置变更时清空；另按 TTL 兜底，避免长时间挂着的页面拿到过期 EMBY 库。 */
const JV_EMBY_CACHE_TTL = 10 * 60 * 1000;   // 10 分钟
function jvEmbyCacheStore() {
    try {
        if (!window.__jvEmbyCache) window.__jvEmbyCache = new Map();
        return window.__jvEmbyCache;
    } catch (e) { return null; }
}
function jvEmbyCacheKey(term, cfg, headers) {
    const root = String((cfg && cfg.root) || "");
    const seg = String((cfg && cfg.seg) || "");
    const key = String((headers && headers["X-Emby-Token"]) || "");
    return root + "|" + seg + "|" + key + "|" + String(term == null ? "" : term);
}
function jvEmbyCacheGet(term, cfg, headers) {
    const m = jvEmbyCacheStore();
    if (!m) return undefined;
    const k = jvEmbyCacheKey(term, cfg, headers);
    const hit = m.get(k);
    if (!hit) return undefined;
    if (Date.now() - hit.at > JV_EMBY_CACHE_TTL) { m.delete(k); return undefined; }
    return hit.resp;
}
function jvEmbyCacheSet(term, cfg, headers, resp) {
    /* 只缓存「拿到了有效响应」的情况；请求抛错说明通道有问题，不能把失败也钉死。 */
    if (!resp || typeof resp !== "object") return;
    const m = jvEmbyCacheStore();
    if (!m) return;
    m.set(jvEmbyCacheKey(term, cfg, headers), { at: Date.now(), resp: resp });
}
function jvEmbyCacheClear() {
    try {
        const m = window.__jvEmbyCache;
        if (m && typeof m.clear === "function") m.clear();
    } catch (e) {}
}
/* F-3（062 §5.4）：同词并发去重。`jvOutlineVisibleLinks` 与 `jvEmbyMarkVisibleLinks` 查的是同一批
   番号（前者描边、后者补绿菱形），两者只隔 60ms 先后启动，F-2 的响应缓存只能覆盖「前者已经完成」
   的情况；并发窗口内仍会各发一条一模一样的请求。这里用 in-flight Promise 表把同时进行的同词请求
   合并成一次，第二个调用者直接等第一个的 Promise。缓存负责「事后复用」，in-flight 负责「同时复用」。 */
function jvEmbyInflightStore() {
    try {
        if (!window.__jvEmbyInflight) window.__jvEmbyInflight = new Map();
        return window.__jvEmbyInflight;
    } catch (e) { return null; }
}
function jvEmbyInflightClear() {
    try {
        const m = window.__jvEmbyInflight;
        if (m && typeof m.clear === "function") m.clear();
    } catch (e) {}
}
async function jvEmbyGetTerm(term, cfg, headers) {
    const cached = jvEmbyCacheGet(term, cfg, headers);
    if (cached !== undefined) return cached;
    /* F-3：同一查询词的并发请求合并成一次（命中缓存时上面已经返回）。 */
    const inflight = jvEmbyInflightStore();
    const ikey = jvEmbyCacheKey(term, cfg, headers);
    if (inflight && inflight.has(ikey)) return await inflight.get(ikey);
    const task = (async function () {
        try {
            return await jvEmbyFetchTerm(term, cfg, headers);
        } finally {
            try { if (inflight) inflight.delete(ikey); } catch (e) {}
        }
    })();
    if (inflight) inflight.set(ikey, task);
    return await task;
}
async function jvEmbyFetchTerm(term, cfg, headers) {
    const qs = new URLSearchParams(jvEmbyQuery(term)).toString();
    const url = String(cfg.root).replace(/\/+$/, "") + cfg.seg + "?" + qs;
    if (jvEmbyFetchUsable(url)) {
        try {
            const resp = await fetch(url, { headers: headers || {}, credentials: "omit", cache: "no-store" });
            if (resp && resp.ok) {
                const j = await resp.json();
                jvEmbyCacheSet(term, cfg, headers, j);
                return j;
            }
        } catch (e) {}
    }
    const resp2 = await window.gmHttp.get(cfg.root + cfg.seg, jvEmbyQuery(term), headers || {});
    jvEmbyCacheSet(term, cfg, headers, resp2);
    return resp2;
}
/* F-5：按 jvEmbySearchTerms 的候选顺序逐个查，命中即停；全部未命中返回最后一个响应。
   全部请求都抛错时才抛错（对应 jvCheckEmby 的 null = EMBY 不可用语义）。 */
async function jvEmbyGet(code, cfg, headers) {
    const terms = jvEmbySearchTerms(code);
    if (!terms.length) return null;
    if (terms.length === 1) return await jvEmbyGetTerm(terms[0], cfg, headers);
    let last = null;
    let lastErr = null;
    for (let i = 0; i < terms.length; i++) {
        try {
            const resp = await jvEmbyGetTerm(terms[i], cfg, headers);
            last = resp;
            lastErr = null;
            if (jvEmbyHit(resp)) return resp;
        } catch (e) { lastErr = e; }
    }
    if (lastErr && last === null) throw lastErr;
    return last;
}

async function jvCheckEmby(code, settings) {
    const c = String(code == null ? "" : code).trim();
    if (!c) return null;
    const cfg = jvEmbyCfg(settings);
    const headers = cfg.apiKey ? { "X-Emby-Token": cfg.apiKey } : {};
    try {
        const resp = await jvEmbyGet(c, cfg, headers);
        return jvEmbyHit(resp);
    } catch (e) {
        jvWarn("EMBY 查重失败，安静跳过: " + c, e && e.message ? e.message : e);
        return null;
    }
}
/* DISP-01 方案B：查 EMBY 并返回命中条目的播放信息。
   返回：命中 = { id, serverId, root, url }；未命中 = null；不可用（连不上/未配置）= undefined。
   与 jvCheckEmby 的 true/false/null 契约并存、互不影响（静态门硬断言 jvCheckEmby 形状）。 */
async function jvCheckEmbyItem(code, settings) {
    const c = String(code == null ? "" : code).trim();
    if (!c) return null;
    const cfg = jvEmbyCfg(settings);
    const headers = cfg.apiKey ? { "X-Emby-Token": cfg.apiKey } : {};
    try {
        const resp = await jvEmbyGet(c, cfg, headers);
        const it = (resp && Array.isArray(resp.Items)) ? resp.Items[0] : null;
        if (!it) return null;
        const root = String(cfg.root).replace(/\/+$/, "");
        return {
            id: String(it.Id || ""),
            serverId: String(it.ServerId || ""),
            root: root,
            url: root + "/web/index.html#!/item?id=" + encodeURIComponent(String(it.Id || "")) + "&serverId=" + encodeURIComponent(String(it.ServerId || ""))
        };
    } catch (e) {
        jvWarn("EMBY 命中明细查询失败，安静跳过: " + c, e && e.message ? e.message : e);
        return undefined;
    }
}
/* R-44（用户 m03134「做重置授权」）：跨源授权自检 + 重置。
   背景：真机上 Tampermonkey 会按「@connect + 用户域名白名单/黑名单」拦截 GM_xmlhttpRequest
   （控制台原文 `Refused to connect to "http://192.168.5.41:8096/emby/Items…"`），
   一旦这里被拒就整页查不到 EMBY，绿菱形全丢。脚本跑在页面/沙箱里，拿不到 chrome.storage，
   改不了 TM 自己的授权表，所以本功能只做三件能做且真有用的事：
   ① 清空本脚本进程内的 EMBY 命中缓存并摘掉页面上已有的菱形（下次查重全部重算，等于把「授权坏了」的中间态清干净）；
   ② 对 EMBY 端点做「原生 fetch / GM 代理」双通道实拍自检，给出各自耗时与命中数；
   ③ 把 Tampermonkey「XHR 安全 → 用户域名白名单/黑名单」的清理步骤写进结果并复制到剪贴板。
   绝不改动任何番号数据。 */
async function jvResetXhrAuth() {
    try { window.__jvEmbyItemMap = new Map(); } catch (e) {}
    /* F-2：响应缓存也要一并清空，否则「重置」之后同一批查询词仍走旧缓存，看不出任何变化。 */
    try { if (typeof jvEmbyCacheClear === "function") jvEmbyCacheClear(); } catch (e) {}
    try { if (typeof jvEmbyInflightClear === "function") jvEmbyInflightClear(); } catch (e) {}
    /* 把页面上已有的 EMBY 命中痕迹清掉，让下一次查重从零重建（否则旧的 svg 会因幂等检查再也不刷新）。 */
    try {
        document.querySelectorAll(".jv-link[data-jv-emby], .jv-title-link[data-jv-emby]").forEach(function (a) {
            a.removeAttribute("data-jv-emby");
            const svgs = a.querySelectorAll("svg.jv-svg");
            for (let i = 0; i < svgs.length; i++) {
                const svg = svgs[i];
                if (svg.parentNode) svg.parentNode.removeChild(svg);
            }
        });
    } catch (e) {}
    var settingObj = null;
    try { settingObj = await storageManager.getSetting(); } catch (e) {}
    var cfg = jvEmbyCfg(settingObj || {});
    var headers = cfg.apiKey ? { "X-Emby-Token": cfg.apiKey } : {};
    /* 探测词优先取页面上真实存在的番号（这样「命中几条」才有意义）；
       页面还没渲染时退回一个固定番号。通道是否通，只看「能不能拿到可解析 JSON」，与命中数无关。 */
    var probe = "";
    try {
        var firstLink = document.querySelector(".jv-title-link[data-jv-code], .jv-link[data-jv-code]");
        if (firstLink) probe = String(firstLink.getAttribute("data-jv-code") || "").trim();
    } catch (e) {}
    if (!probe) probe = "HAWA-390";
    var base = String(cfg.root).replace(/\/+$/, "") + cfg.seg;
    var query = jvEmbyQuery(probe);
    var full = base + "?" + new URLSearchParams(query).toString();
    var lines = [];
    lines.push("EMBY 端点：" + base);
    lines.push("探测番号：" + probe);
    if (jvEmbyFetchUsable(full)) {
        var t0 = Date.now();
        try {
            var r1 = await fetch(full, { headers: headers, credentials: "omit", cache: "no-store" });
            if (r1 && r1.ok) {
                var j1 = await r1.json();
                lines.push("原生 fetch：通 " + (Date.now() - t0) + "ms（JSON 可解析，命中 " + ((j1 && j1.TotalRecordCount) || 0) + " 条）");
            } else {
                lines.push("原生 fetch：HTTP " + (r1 && r1.status) + "（通道不通，已回落 GM）");
            }
        } catch (e1) {
            lines.push("原生 fetch：失败（" + ((e1 && e1.name) || "Error") + "）");
        }
    } else {
        lines.push("原生 fetch：已跳过（https 页面 + 非私有地址会被混合内容拦）");
    }
    var t1 = Date.now();
    try {
        var r2 = await window.gmHttp.get(base, query, headers);
        var n2 = (r2 && typeof r2.TotalRecordCount === "number") ? r2.TotalRecordCount : ((r2 && Array.isArray(r2.Items)) ? r2.Items.length : "?");
        lines.push("GM 代理：通 " + (Date.now() - t1) + "ms（JSON 可解析，命中 " + n2 + " 条）");
    } catch (e2) {
        lines.push("GM 代理：失败（" + ((e2 && e2.message) || e2) + "）→ 多半是 Tampermonkey 跨源授权被拒");
    }
    lines.push("");
    lines.push("判定「通道通」只看能否拿到可解析 JSON；命中 0 条只表示该番号不在库，与授权无关。");
    lines.push("");
    lines.push("若 GM 代理失败：Tampermonkey → 已安装脚本 → JAV-MultiTag → 设置 → XHR 安全，");
    lines.push("把「用户域名黑名单」里的该域名删掉，或在「用户域名白名单」里加上它（EMBY 主机或 IP）。");
    var text = lines.join("\n");
    try { if (typeof GM_setClipboard === "function") GM_setClipboard(text); } catch (e) {}
    try { console.info("R-44 跨源授权自检\n" + text); } catch (e) {}
    try {
        utils.alert(null, "<div style='text-align:left;line-height:1.8;font-size:13px;max-width:560px'>" + text.replace(/\n/g, "<br/>") + "<br/><br/><span style='color:#09f'>以上内容已复制到剪贴板</span></div>");
    } catch (e) {
        show.ok("跨源授权自检完成，详见控制台");
    }
    return text;
}
/* DISP-01：给链接打上 EMBY 命中标记——专属色 + 幂等追加可点 Emby 播放图标。 */
function jvEmbyMark(a, item, cfg) {
    try {
        if (!a || !item || !item.url) return false;
        if (!window.__jvEmbyItemMap) window.__jvEmbyItemMap = new Map();
        window.__jvEmbyItemMap.set(a.getAttribute("data-jv-code"), item);
        a.setAttribute("data-jv-emby", "1");
        // 批次R：对齐旧 Jellyfin 三态色——标题链接命中用「存在颜色」(#2A7B5F)，胶囊仍用 EMBY 命中色。
        const _isTitleA = !!(a.classList && a.classList.contains("jv-title-link"));
        jvApplyColor(a, _isTitleA ? ((cfg && cfg.existColor) || "#2A7B5FFF") : ((cfg && cfg.embyColor) || "#05b010"));
        // DISP-02：同番号的标题链接同步变色（仅由胶囊向标题单向扇出）
        try {
            const isTitleLink = !!(a.classList && a.classList.contains("jv-title-link"));
            if (!isTitleLink && window.__jvTitleLinks) {
                const peers = window.__jvTitleLinks.get(a.getAttribute("data-jv-code")) || [];
                peers.forEach(function (peer) { if (peer !== a) jvEmbyMark(peer, item, cfg); });
            }
        } catch (e) {}
        if (a.querySelector("svg.jv-svg")) return true;   // 幂等
        const SVGNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(SVGNS, "svg");
        svg.setAttribute("class", "jv-svg");
        svg.setAttribute("role", "img");
        svg.setAttribute("viewBox", "0 0 1024 1024");
        // 批次R：对齐旧 Jellyfin——图标 1.2em 随站点字号自适应（标题链接用），胶囊内仍固定 14px。
        const isTitleLinkSvg = !!(a.classList && a.classList.contains("jv-title-link"));
        if (isTitleLinkSvg) {
            svg.style.cssText = "display:inline-block;width:1.2em;max-width:32px;height:1.2em;vertical-align:middle;margin:0 2px;cursor:pointer;flex:0 0 auto;";
        } else {
            svg.setAttribute("width", "14");
            svg.setAttribute("height", "14");
            svg.style.cssText = "display:inline-block;vertical-align:middle;margin-left:2px;cursor:pointer;flex:0 0 auto;";
        }
        const p = document.createElementNS(SVGNS, "path");
        p.setAttribute("d", "M469.333333 85.333333L256 298.666667l42.666667 42.666666-213.333334 213.333334 213.333334 213.333333 42.666666-42.666667 213.333334 213.333334 213.333333-213.333334-42.666667-42.666666 213.333334-213.333334-213.333334-213.333333-42.666666 42.666667-213.333334-213.333334m-42.666666 277.333334l256 149.333333-256 149.333333v-298.666666z");
        p.setAttribute("fill", "#05b010");
        svg.appendChild(p);
        svg.setAttribute("title", "已在 EMBY 库中，点击进入播放页");
        /* R-40（用户 m02029）：绿菱形要落在「番号本体」和「六态牌子」之间。
           jvWrapTitleCode / jvWrapSupCode 都是先 jvMountStateIcon 再 jvEmbyMark，
           jvEmbyMarkVisibleLinks 兜底补标时六态也早已挂好，所以这里不能盲 append，
           有六态牌子就插到它前面，没有才追加。 */
        const _stIcon = a.querySelector(".jv-state-icon");
        if (_stIcon && _stIcon.parentNode === a) a.insertBefore(svg, _stIcon);
        else a.appendChild(svg);
        return true;
    } catch (e) {
        jvWarn("EMBY 图标追加跳过", e && e.message ? e.message : e);
        return false;
    }
}
/* 批次T：门禁解锁后按当前页卡片番号补描边（与 jvEmbyMarkVisibleLinks 同源：EE 之后才有描边）。
   查重结果复用同一批量请求，不影响已渲染的胶囊颜色/图标。 */
/* F-3：单一调度入口。先补绿菱形（`jvEmbyMarkVisibleLinks`，sukebei 等新站点唯一生效的路径），
   再补描边（`jvOutlineVisibleLinks`，依赖 `window.__jvGetCarInfo`，部分站点没有）。
   两者内部各自有 busy 锁与 try/catch，这里只用 await 串行 + 兜住异常，不改它们的行为。 */
let jvEmbyVisibleRefreshBusy = false;
async function jvEmbyVisibleRefresh() {
    if (jvEmbyVisibleRefreshBusy) return;
    jvEmbyVisibleRefreshBusy = true;
    try {
        if (typeof jvEmbyMarkVisibleLinks === "function") {
            try { await jvEmbyMarkVisibleLinks(); } catch (e) {}
        }
        if (typeof jvOutlineVisibleLinks === "function") {
            try { await jvOutlineVisibleLinks(); } catch (e) {}
        }
    } finally { jvEmbyVisibleRefreshBusy = false; }
}
let jvOutlineVisibleBusy = false;
async function jvOutlineVisibleLinks() {
    if (jvOutlineVisibleBusy) return;
    if (!jvRenderGateOpen()) return;
    jvOutlineVisibleBusy = true;
    try {
        const so = await storageManager.getSetting();
        if (!so || so.embyEnable !== YES || so.enableEmbyHighlight !== YES) return;
        const sel = isNewSite ? activeAdapter.selectors.itemSelector : isJavBus ? ".masonry .item" : ".movie-list .item";
        const getter = window.__jvGetCarInfo;
        if (!getter) return;
        const pairs = [];
        Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
            if (isJavBus && el.querySelector(".avatar-box")) return;
            try { const info = getter($(el)); if (info && info.carNum) pairs.push({ el: el, code: info.carNum }); } catch (e) {}
        });
        if (!pairs.length) return;
        const limit = Math.max(1, parseInt(so.checkConcurrencyCount, 10) || 2);
        const codes = pairs.map(function (p) { return p.code; });
        const results = await jvMapLimit(codes, limit, function (c) { return jvCheckEmbyItem(c, so); });
        const embyUnavailable = results.some(function (r) { return r === undefined; });
        const hitSet = embyUnavailable ? null : new Set(results.reduce(function (acc, r, i) {
            if (r && window.__jvCarCode && window.__jvCarCode.key) acc.push(window.__jvCarCode.key(codes[i]));
            return acc;
        }, []));
        const r = jvApplyHighlight(pairs, hitSet, so.emphasisOutlineStyle || "2px solid red", so.reverseEmphasis === YES, jvRenderGateOpen(), embyUnavailable);
        r.outlined && jvInfo("EMBY 查重高亮 " + r.outlined + " 张卡片（EE 后补标）");
    } catch (e) {
        try { jvWarn("EMBY 描边刷新跳过", e && e.message ? e.message : e); } catch (e2) {}
    } finally { jvOutlineVisibleBusy = false; }
}
/* 批次R：按当前页已渲染的胶囊番号批量补 EMBY 命中标记（EE 之后兜底，避免列表批量查重被门禁跳过）。 */
let jvEmbyVisibleBusy = false;
async function jvEmbyMarkVisibleLinks() {
    if (jvEmbyVisibleBusy) return;
    jvEmbyVisibleBusy = true;
    try {
        const so = await storageManager.getSetting();
        if (!so || so.embyEnable !== YES) return;
        const links = Array.prototype.slice.call(document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]"));
        const pending = [], seen = Object.create(null);
        links.forEach(function (a) {
            const c = a.getAttribute("data-jv-code");
            if (!c || a.getAttribute("data-jv-emby") === "1" || seen[c]) return;
            seen[c] = 1; pending.push(c);
        });
        if (!pending.length) return;
        const limit = Math.max(1, parseInt(so.checkConcurrencyCount, 10) || 2);
        const results = await jvMapLimit(pending, limit, function (c) { return jvCheckEmbyItem(c, so); });
        const cfg = jvLinkCfg();
        let marked = 0;
        const hitCodes = [], hitItems = [];
        for (let i = 0; i < pending.length; i++) {
            const item = results[i];
            if (!item) continue;
            /* 批 1-3（058 §1.2 条款5 ①）：胶囊与本体链接一起打绿菱形，六态牌子同步改成「已下载」。 */
            const sel = '.jv-link[data-jv-code="' + String(pending[i]).replace(/["\\]/g, "\\$&") + '"], .jv-title-link[data-jv-code="' + String(pending[i]).replace(/["\\]/g, "\\$&") + '"]';
            Array.prototype.forEach.call(document.querySelectorAll(sel), function (a) {
                if (jvEmbyMark(a, item, cfg)) marked++;
                if (typeof jvForceDownloadedIcon === "function") jvForceDownloadedIcon(a);
            });
            hitCodes.push(pending[i]);
            hitItems.push(item);
        }
        marked && jvInfo("EMBY 命中标记 " + marked + " 条链接（EE 后补标）");
        /* 批 1-3 六态联动②（058 §1.2 条款5⑤②）：兜底路径同样把命中番号写为「已下载」。
           已打标的链接下一轮会被 data-jv-emby 过滤掉，所以不会重复写。 */
        if (hitCodes.length && typeof jvMarkEmbyHitsAsHasDown === "function") {
            try {
                const wrote = await jvMarkEmbyHitsAsHasDown(hitCodes, hitItems, function (c, it) { return (it && it.url) || ""; });
                wrote && jvInfo("六态联动②（补标路径）：" + wrote + " 个命中番号已写为已下载");
            } catch (e) {}
        }
    } catch (e) {
        try { jvWarn("EMBY 标记刷新跳过", e && e.message ? e.message : e); } catch (e2) {}
    } finally { jvEmbyVisibleBusy = false; }
}
/* 批次R：详情页补渲染（门禁解锁后由 jvRescan 回调）。 */
function jvDetailLinkEnsure() {
    try {
        if (!window.isDetailPage || !jvRenderGateOpen()) return;
        const code = window.__jvDetailCarNum;
        if (!code) return;
        /* 批 1-4：胶囊默认关；只有开关打开（或本体里找不到番号文本）时才补胶囊。 */
        const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule);
        let titleA = jvTitleLinkInject(($("h1, h2.title, h2").first()[0]) || document.body, code);
        if (wantCapsule || !titleA) {
            if (!document.querySelector(".jv-link[data-jv-code]")) {
                const status = window.__jvStatusMap && window.__jvStatusMap.get(code);
                const link = jvCreateLink(code, status || "");
                if (link) {
                    const $anchor = $("#noResBtn");
                    if ($anchor.length) $(link).insertAfter($anchor);
                    else { const $h = $("h1, h2").first(); if ($h.length) $h.after(link); }
                    if (typeof jvMountStateIcon === "function") jvMountStateIcon(link);
                }
            }
        }
    } catch (e) {}
}
/* 迷你并发映射：限制同时发出的网络请求数；worker 自己吞错，这里只保证不超速。 */
async function jvMapLimit(items, limit, worker) {
    const list = Array.isArray(items) ? items : [], n = Math.max(1, limit || 1);
    const out = new Array(list.length);
    let idx = 0;
    async function runner() {
        while (idx < list.length) {
            const i = idx++;
            out[i] = await worker(list[i], i);
        }
    }
    await Promise.all(Array.from({ length: Math.min(n, list.length) }, runner));
    return out;
}
/* 高亮三件套：备份原 outline + data-jv-outline 标记；setProperty(...,"important") 抗站点 CSS；clear 精确还原。
   修 Jellyfin findCode 两处坑：不因单卡无番号中断；clear 只针对已标记元素，不误伤重排新节点。 */
function jvOutlineCard(el, style) {
    if (!el || !el.style) return false;
    if (el.getAttribute("data-jv-outline") === "1") return true; // 幂等
    el.setAttribute("data-jv-outline", "1");
    el.setAttribute("data-jv-outline-backup", el.style.getPropertyValue("outline") || "");
    el.setAttribute("data-jv-outline-priority", el.style.getPropertyPriority("outline") || "");
    el.style.setProperty("outline", style || "2px solid red", "important");
    return true;
}
function jvClearOutline(el) {
    if (!el || !el.style) return false;
    if (el.getAttribute("data-jv-outline") !== "1") return false;
    const backup = el.getAttribute("data-jv-outline-backup") || "", prio = el.getAttribute("data-jv-outline-priority") || "";
    el.style.removeProperty("outline");
    if (backup) el.style.setProperty("outline", backup, prio);
    el.removeAttribute("data-jv-outline");
    el.removeAttribute("data-jv-outline-backup");
    el.removeAttribute("data-jv-outline-priority");
    return true;
}
/* 按番号命中集合给卡片上/下描边；hitSet=Set<归一key>，enabled=false 或 embyUnavailable=true 时整轮跳过。
   reverse=true 时高亮"未命中"（Jellyfin 反转语义），默认高亮"命中"（计划 §7）。 */
function jvApplyHighlight(pairs, hitSet, outlineStyle, reverse, enabled, embyUnavailable) {
    if (!enabled || embyUnavailable || !hitSet) return { outlined: 0, cleared: 0 };
    const style = outlineStyle || "2px solid red", key = (window.__jvCarCode && window.__jvCarCode.key) || function (x) { return String(x == null ? "" : x).toLowerCase(); };
    let outlined = 0, cleared = 0;
    for (let i = 0; i < pairs.length; i++) {
        const p = pairs[i];
        if (!p || !p.el || !p.el.style || !p.code) continue;
        const shouldOutline = reverse ? !hitSet.has(key(p.code)) : hitSet.has(key(p.code));
        if (shouldOutline) { if (jvOutlineCard(p.el, style)) outlined++; }
        else if (jvClearOutline(p.el)) cleared++;
    }
    return { outlined: outlined, cleared: cleared };
}
/* 批量标注记录构造（纯函数）：只对 ===true 的命中项构造 hasDown 记录；
   url 必填（saveCarList/_handleSingleCar 会校验），缺省用 origin + 搜索URL 兜底。 */
/* F-10：覆盖保护 —— 把「屏蔽 / 看过」这两类不能自动抹掉的状态挑出来。
   理由：status 是单一互斥字段，_handleSingleCar 的 hasDown 分支无条件覆盖（L534-536），
   所以保护必须在写库之前完成，不能依赖写库路径。
   favorite / waitDown / noRes / 空 都允许覆盖为 hasDown（用户 m04666 定稿：已下载是比收藏更长期的保存）。 */
const JV_OVERWRITE_PROTECTED = Object.freeze(["filter", "hasWatch"]); /* = Status_FILTER / Status_HAS_WATCH；写字面量是为了让本函数块不依赖外部常量定义顺序 */
function jvFilterOverwritable(codes, carList) {
    const list = Array.isArray(codes) ? codes : [];
    const keep = [], skipped = [];
    let index = null;
    try {
        index = new Map();
        (Array.isArray(carList) ? carList : []).forEach(function (it) {
            if (!it) return;
            const k = jvCarCodeKey(it.carNum);
            if (!k) return;
            const st = String(it.status || "");
            const prev = index.get(k);
            /* 同一 key 多条时取「更受保护」的那条，宁可少覆盖不可误覆盖 */
            if (prev === undefined) { index.set(k, st); return; }
            if (JV_OVERWRITE_PROTECTED.indexOf(prev) < 0 && JV_OVERWRITE_PROTECTED.indexOf(st) >= 0) index.set(k, st);
        });
    } catch (e) { index = null; }
    const seen = Object.create(null);
    const skippedKey = Object.create(null);
    list.forEach(function (code) {
        const c = String(code == null ? "" : code).trim();
        if (!c || seen[c]) return;
        seen[c] = 1;
        let st = "";
        try { if (index) st = String(index.get(jvCarCodeKey(c)) || ""); } catch (e) { st = ""; }
        if (JV_OVERWRITE_PROTECTED.indexOf(st) >= 0) {
            /* 同一部片的不同写法（300MIUM-1410 / MIUM-1410）只算一条，否则提示数字比实际行数大 */
            let sk = c;
            try { sk = jvCarCodeKey(c) || c; } catch (e2) { sk = c; }
            if (skippedKey[sk]) return;
            skippedKey[sk] = 1;
            skipped.push({ carNum: c, status: st });
        } else keep.push(c);
    });
    return { codes: keep, skipped: skipped };
}
/* F-8 + F-9（062 §5.9.1 / §5.9.2）：全库同步 EMBY 入库状态。
   与「当前页」按钮的分工：
     当前页按钮 —— 只处理页面上已渲染的番号，逐个查 EMBY（命中 N 条就发 N 次请求）。
     全库按钮  —— 反过来：先把 EMBY 全库按分页拉下来建索引，再跟本地库对账，请求数只跟
                  「分页页数」有关，与本地库条数无关。实测（062 §4.4.4）：
                  limit=20000 并发 3 → 6 个请求 / 105248 条 / ≈6.4 秒；
                  对比逐条查 23190 条 × 1000ms ÷ 并发 2 ≈ 193.3 分钟。
   F-9 覆盖规则（用户 m04546 + m04666 定稿，不要改）：
     favorite / waitDown / noRes / 空  → 覆盖为 hasDown（已下载是比收藏更长期的保存）
     filter / hasWatch               → 原样保留（屏蔽的片不能因入库而回流页面）
   为什么不能复用 saveCarList：它内部逐条走 `_handleSingleCar`，其中的 `carList.find` 是 O(n)，
   14270 条实测 5643ms / 1.86 亿次比较；这里改成预建 Map 后 10ms。
   风险控制：写库前先 exportData() 取一份快照（失败不影响主流程）；预览弹窗给出真实数字，
   其中「会覆盖多少条收藏」必须显式列出；整批一次 put，避免半途中断留下半套状态。 */
const JV_FULLSYNC_PAGE_LIMIT = 20000;
const JV_FULLSYNC_CONCURRENCY = 3;
async function jvEmbyCountAll(cfg, headers) {
    const qs = new URLSearchParams({
        startIndex: 0, limit: 1, fields: "SortName",
        includeItemTypes: "Movie", recursive: "true",
        sortBy: "SortName", sortOrder: "Ascending", imageTypeLimit: 1
    }).toString();
    const url = String(cfg.root).replace(/\/+$/, "") + cfg.seg + "?" + qs;
    let resp = null;
    if (jvEmbyFetchUsable(url)) {
        try {
            const r = await fetch(url, { headers: headers || {}, credentials: "omit", cache: "no-store" });
            if (r && r.ok) resp = await r.json();
        } catch (e) { resp = null; }
    }
    if (!resp) resp = await window.gmHttp.get(String(cfg.root).replace(/\/+$/, "") + cfg.seg, {
        startIndex: 0, limit: 1, fields: "SortName",
        includeItemTypes: "Movie", recursive: "true",
        sortBy: "SortName", sortOrder: "Ascending", imageTypeLimit: 1
    }, headers || {});
    const n = resp && (resp.TotalRecordCount != null ? resp.TotalRecordCount : (Array.isArray(resp.Items) ? resp.Items.length : 0));
    return Math.max(0, parseInt(n, 10) || 0);
}
async function jvEmbyFetchPage(cfg, headers, startIndex, limit) {
    const params = {
        startIndex: startIndex, limit: limit, fields: "SortName",
        includeItemTypes: "Movie", recursive: "true",
        sortBy: "SortName", sortOrder: "Ascending", imageTypeLimit: 1
    };
    const url = String(cfg.root).replace(/\/+$/, "") + cfg.seg + "?" + new URLSearchParams(params).toString();
    if (jvEmbyFetchUsable(url)) {
        try {
            const r = await fetch(url, { headers: headers || {}, credentials: "omit", cache: "no-store" });
            if (r && r.ok) return await r.json();
        } catch (e) {}
    }
    return await window.gmHttp.get(String(cfg.root).replace(/\/+$/, "") + cfg.seg, params, headers || {});
}
/* 拉全库并建「归一 key → itemId」索引。返回 { map, total, items, failedPages }。 */
async function jvEmbyBuildFullIndex(cfg, headers, onProgress) {
    const map = new Map();
    let total = 0, items = 0, failedPages = 0;
    try { total = await jvEmbyCountAll(cfg, headers); } catch (e) { total = 0; }
    if (total <= 0) total = JV_FULLSYNC_PAGE_LIMIT;   // 拿不到总数时至少试一页
    const starts = [];
    for (let s = 0; s < total; s += JV_FULLSYNC_PAGE_LIMIT) starts.push(s);
    if (!starts.length) starts.push(0);
    const pages = await jvMapLimit(starts, JV_FULLSYNC_CONCURRENCY, async function (s) {
        try { return await jvEmbyFetchPage(cfg, headers, s, JV_FULLSYNC_PAGE_LIMIT); } catch (e) { return null; }
    });
    pages.forEach(function (resp) {
        if (!resp || !Array.isArray(resp.Items)) { failedPages++; return; }
        resp.Items.forEach(function (it) {
            items++;
            const name = String((it && it.Name) || "");
            if (!name) return;
            let code = null;
            try { code = jvExtractCarCode(name); } catch (e) { code = null; }
            if (!code) return;
            let k = "";
            try { k = String(jvCarCodeKey(code) || ""); } catch (e) { k = ""; }
            if (!k) return;
            if (!map.has(k)) map.set(k, String((it && it.Id) || ""));
        });
    });
    if (typeof onProgress === "function") { try { onProgress({ total: total, items: items, keys: map.size }); } catch (e) {} }
    return { map: map, total: total, items: items, failedPages: failedPages };
}
/* 按 F-9 规则算出「要改哪些 / 保留哪些」，不写库。返回可复用的计划对象。 */
function jvBuildFullSyncPlan(carList, embyMap) {
    const list = Array.isArray(carList) ? carList : [];
    const map = (embyMap instanceof Map) ? embyMap : new Map();
    const plan = [];
    const stats = { scanned: list.length, alreadyDown: 0, willChange: 0, protectedSkip: 0, notInEmby: 0, byStatus: {} };
    for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!it) continue;
        let k = "";
        try { k = String(jvCarCodeKey(it.carNum) || ""); } catch (e) { k = ""; }
        if (!k || !map.has(k)) { stats.notInEmby++; continue; }
        const st = String(it.status == null ? "" : it.status);
        if (st === "hasDown") { stats.alreadyDown++; continue; }
        if (JV_OVERWRITE_PROTECTED.indexOf(st) >= 0) { stats.protectedSkip++; continue; }
        stats.willChange++;
        stats.byStatus[st || "(空)"] = (stats.byStatus[st || "(空)"] || 0) + 1;
        plan.push({ item: it, from: st, to: "hasDown", key: k, embyId: map.get(k) });
    }
    return { plan: plan, stats: stats };
}
async function jvFullSyncEmby() {
    const settingObj = await storageManager.getSetting();
    if (!settingObj || settingObj.embyEnable !== YES) {
        show.info("请先在设置里启用 EMBY 查重并保存");
        return;
    }
    const cfg = jvEmbyCfg(settingObj);
    const headers = cfg.apiKey ? { "X-Emby-Token": cfg.apiKey } : {};
    show.info("正在拉取 EMBY 全库索引，请稍候（大约 5~10 秒）...");
    let idx = null;
    try { idx = await jvEmbyBuildFullIndex(cfg, headers); } catch (e) {
        jvWarn("全库同步：拉取 EMBY 索引失败", e && e.message ? e.message : e);
        show.error("拉取 EMBY 全库失败，未改动任何数据");
        return;
    }
    if (!idx.map.size) {
        show.error("EMBY 全库没有解析出任何番号（检查服务器地址 / 密钥 / 库类型），未改动任何数据");
        return;
    }
    const carList = await storageManager.getCarList();
    const built = jvBuildFullSyncPlan(carList, idx.map);
    const plan = built.plan, stats = built.stats;
    if (!plan.length) {
        show.info(`EMBY 全库 ${idx.map.size} 个番号已对账完成：无需改动（已是已下载 ${stats.alreadyDown} 条，受保护跳过 ${stats.protectedSkip} 条，不在库 ${stats.notInEmby} 条）`);
        return;
    }
    const nameMap = { favorite: "收藏", waitDown: "待下载", noRes: "暂无资源", "": "未标注" };
    const parts = Object.keys(stats.byStatus).map(function (k) { return `${nameMap[k] || k} ${stats.byStatus[k]} 条`; });
    const favCount = stats.byStatus.favorite || 0;
    const msg = [
        `<b>EMBY 全库同步预览</b>`,
        `EMBY 全库：${idx.total} 条记录，解析出 ${idx.map.size} 个可识别番号` + (idx.failedPages ? `（有 ${idx.failedPages} 页拉取失败，实际覆盖可能偏少）` : ""),
        `本地库：${stats.scanned} 条`,
        `<span style="color:#7bc73b">将改为「已下载」：${stats.willChange} 条</span>` + (parts.length ? `（${parts.join("，")}）` : ""),
        `已是已下载（不动）：${stats.alreadyDown} 条`,
        `<span style="color:#e67e22">受保护保留：${stats.protectedSkip} 条</span>（屏蔽 / 已观看）`,
        `EMBY 里没有（不动）：${stats.notInEmby} 条`,
        favCount > 0 ? `<span style="color:#f40">注意：其中 ${favCount} 条是「收藏」，改成已下载后不可自动恢复</span>` : "",
        `<br/>写库前会自动存一份数据快照。确认执行？`
    ].filter(function (x) { return !!x; }).join("<br/>");
    utils.q(null, msg, async function () {
        try {
            await jvApplyFullSyncPlan(plan, carList, stats);
        } catch (e) {
            jvWarn("全库同步写库失败", e && e.message ? e.message : e);
            show.error("全库同步失败，请查看控制台（快照已保存）");
        }
    });
}
async function jvApplyFullSyncPlan(plan, carList, stats) {
    if (!Array.isArray(plan) || !plan.length) return;
    /* 写库前快照：失败不阻塞主流程（只影响可回滚性） */
    try {
        const snap = await storageManager.exportDataSafe();
        await storageManager.forage.setItem("jv_fullsync_snapshot", { at: utils.getNowStr(), data: snap });
    } catch (e) { jvWarn("全库同步：写库前快照失败，继续执行", e && e.message ? e.message : e); }
    const nowStr = utils.getNowStr();
    let changed = 0;
    for (let i = 0; i < plan.length; i++) {
        const p2 = plan[i];
        const it = p2.item;
        if (!it) continue;
        it.status = "hasDown";
        it.updateDate = nowStr;
        if (!it.url && p2.embyId) {
            const cfg = jvEmbyCfg(await storageManager.getSetting());
            const root = String(cfg.root).replace(/\/+$/, "");
            it.url = root + "/web/index.html#!/item?id=" + encodeURIComponent(String(p2.embyId));
        }
        if (!it.url) it.url = ((window.location && window.location.origin) || "") + "/search?q=" + encodeURIComponent(String(it.carNum || ""));
        changed++;
    }
    await storageManager.forage.setItem(storageManager.car_list_key, carList);
    try { storageManager.cacheCarList = null; } catch (e) {}
    try { if (typeof jvEmbyMarkVisibleLinks === "function") setTimeout(jvEmbyMarkVisibleLinks, 60); } catch (e) {}
    show.ok(`全库同步完成：${changed} 条改为已下载；保留受保护 ${stats ? stats.protectedSkip : 0} 条`);
}
function jvBuildHasDownRecords(codes, results, urlOf) {
    const records = [];
    for (let i = 0; i < codes.length; i++) {
        if (results[i] !== true) continue;
        const code = String(codes[i] == null ? "" : codes[i]).trim();
        if (!code) continue;
        let url = typeof urlOf === "function" ? urlOf(code) : "";
        if (!url) url = ((window.location && window.location.origin) || "") + "/search?q=" + encodeURIComponent(code);
        records.push({ carNum: code, url: url, actionType: "hasDown" });
    }
    return records;
}
// ===== V2-EMBY-DUP-END =====

/* 批 1-3 六态联动②（058 §1.2 条款5 / 059 1-3）：EMBY 查重命中的番号 → 真写「已下载」进本机库。
   设计约束：
   - 只写命中项，未命中的一律不动（条款5「没入库 → 保持原状态」）。
   - actionType 固定 hasDown：JHS 基底 _handleSingleCar 的 hasDown 分支无条件赋值、不做重复抛错，
     因此原状态是 favorite/filter 也能安全覆盖（058 §1.4 用户已知悉并接受）。
   - url 必填（_handleSingleCar 会校验），缺省用 origin + 搜索 URL 兜底。
   - 一次 saveCarList = 一次 setItem = 一次跨站广播，不逐条写。 */
async function jvMarkEmbyHitsAsHasDown(codes, items, urlOf) {
    try {
        if (!codes || !codes.length) return 0;
        const records = [];
        for (let i = 0; i < codes.length; i++) {
            const item = items ? items[i] : null;
            if (!item) continue;
            const code = String(codes[i] == null ? "" : codes[i]).trim();
            if (!code) continue;
            let url = (typeof urlOf === "function") ? urlOf(code, item) : "";
            if (!url) url = ((window.location && window.location.origin) || "") + "/search?q=" + encodeURIComponent(code);
            records.push({ carNum: code, url: url, actionType: "hasDown" });
        }
        if (!records.length) return 0;
        await storageManager.saveCarList(records);
        try {
            if (window.__jvStatusMap) records.forEach(function (r) { window.__jvStatusMap.set(r.carNum, "hasDown"); });
        } catch (e) {}
        return records.length;
    } catch (e) {
        try { jvWarn("六态联动②写已下载失败", e && e.message ? e.message : e); } catch (e2) {}
        return 0;
    }
}

// ===== V2-RELEASE-DATE-START =====
// §8 Sukebei 发行日期查询：照 Sukebei JAV Enhancer 参考实现（avbase 双正则 + 变体回退 + localStorage 缓存）。
// 查不到返回 null（不写缓存、不影响其它功能）；网络异常静默跳过。
const JV_RELEASE_DATE_CACHE_KEY = "jv_release_date_cache";
function jvReadReleaseCache() {
    try { const o = JSON.parse(window.localStorage.getItem(JV_RELEASE_DATE_CACHE_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; }
    catch (e) { return {}; }
}
function jvWriteReleaseCache(c) {
    try { window.localStorage.setItem(JV_RELEASE_DATE_CACHE_KEY, JSON.stringify(c)); } catch (e) {}
}
function jvNormalizeDate(s) { return String(s == null ? "" : s).replace(/\//g, "-"); }
// 纯函数：从 avbase HTML 解析发行日期，优先 /works/date/YYYY-MM-DD，回落 YYYY/MM/DD。
function jvParseReleaseDate(html) {
    if (!html || typeof html !== "string") return "";
    let m = /\/works\/date\/(\d{4}-\d{2}-\d{2})/i.exec(html);
    if (!m) m = /(\d{4}\/\d{2}\/\d{2})/.exec(html);
    return m ? jvNormalizeDate(m[1]) : "";
}
async function jvQueryReleaseDate(code) {
    if (!code) return null;
    // 批次F #7：发行日期缓存开关（默认启用；设置项 enableReleaseCache=NO 时跳过读/写缓存，强制实时查询）。
    // 用 typeof guard 读取与 jvLinkCfg 同源的设置缓存；空配置/沙盒环境一律回落为“启用”，保证既有缓存行为不变。
    let cacheOn = true;
    try {
        const sv = (typeof __jvLinkSettingCache !== "undefined" && __jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : {};
        if (sv.enableReleaseCache === "no" || sv.enableReleaseCache === false) cacheOn = false;
    } catch (e) {}
    const cache = jvReadReleaseCache();
    if (cacheOn && cache[code] && cache[code].date) return cache[code];
    const variants = (window.__jvCarCode && typeof window.__jvCarCode.variants === "function") ? window.__jvCarCode.variants(code) : [code];
    const list = (variants && variants.length) ? variants : [code];
    for (const c of list) {
        try {
            const html = await window.gmHttp.get("https://www.avbase.net/works?q=" + encodeURIComponent(c));
            const date = jvParseReleaseDate(html);
            if (date) {
                const result = { date: date, source: "AVBase", code: c };
                if (cacheOn) { cache[code] = result; jvWriteReleaseCache(cache); }
                return result;
            }
        } catch (e) {}
    }
    return null;
}
// 卡片/详情渲染：幂等标记，命中后追加 📅 日期 (AVBase) 到番号链接宿主。
async function jvRenderReleaseDate(el, code) {
    if (!el || !code) return;
    if (el.getAttribute("data-jv-release-date-done") === "1") return;
    el.setAttribute("data-jv-release-date-done", "1");
    const r = await jvQueryReleaseDate(code);
    if (!r || !r.date) return;
    el.setAttribute("data-jv-release-date", r.date);
    const link = el.querySelector(".jv-link[data-jv-code], .jv-title-link[data-jv-code]");
    const host = link || el;
    const span = document.createElement("span");
    span.className = "jv-release-date";
    span.setAttribute("data-jv-release-date", r.date);
    span.textContent = "📅 " + r.date + " (AVBase)";
    span.style.cssText = "font-size:11px;margin-left:6px;color:#555;white-space:nowrap;";
    host.appendChild(span);
}
// 批次二 T8-RELEASEDATE 兜底：设置异步加载完成后独立扫描卡片补渲染发行日期。
// 解决 filterMovieList 与 jvLoadLinkSetting 并行时 settingObj 陈旧导致 releasePairs 为空、整轮不查询的问题。
// jvRenderReleaseDate 自带 data-jv-release-date-done 幂等标记，与 filterMovieList 批量渲染重复调用安全。
async function jvRescanReleaseDates() {
    try {
        if (!window.isListPage) return;
        const sv = (__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache) ? __jvLinkSettingCache : {};
        if (!jvCfgTruthy(sv.enableReleaseDateQuery)) return;
        if (!(/sukebei/i.test(String(window.location.hostname || "")) || (activeAdapter && activeAdapter.id === "sukebei"))) return;
        const sel = isNewSite && activeAdapter ? activeAdapter.selectors.itemSelector : ".movie-list .item";
        const cards = Array.prototype.slice.call(document.querySelectorAll(sel));
        const limit = Math.max(1, parseInt(sv.checkConcurrencyCount, 10) || 2);
        const pairs = [];
        cards.forEach((function(el){
            const link = el.querySelector(".jv-link[data-jv-code], .jv-title-link[data-jv-code]");
            const code = link ? link.getAttribute("data-jv-code") : "";
            if (code && el.getAttribute("data-jv-release-date-done") !== "1") pairs.push({ el: el, code: code });
        }));
        if (pairs.length) {
            jvInfo("发行日期兜底补渲染 " + pairs.length + " 张卡片");
            await jvMapLimit(pairs, limit, (function(p){ return jvRenderReleaseDate(p.el, p.code); }));
        }
    } catch (e) { jvWarn("发行日期兜底扫描跳过", e && e.message ? e.message : e); }
}
// ===== V2-RELEASE-DATE-END =====

// ===== V2-DB-MIGRATE-START =====
/* 第二梯队 §2：IndexedDB 库名 JAV-JHS → JAV-MultiTag 的一次性迁移。
   最保守策略：不覆盖（新库有任何数据即跳过）、幂等标记、先搬后验计数、异常静默不阻断。
   域名隔离：标记存 localStorage（按源隔离），故每站域名各自迁移一次（正确行为）。
   旧库只读实例 storageManager.legacyForage 永久保留，不删除、不改写。 */
const JV_DB_KEYS = ["car_list", "filter_keyword_title", "filter_keyword_review", "code_filter_rule_list", "setting", "blacklist", "blacklist_car_list", "favorite_actresses", "highlighted_tags"];
const JV_DB_MIGRATED_FLAG = "jv_db_migrated_v1";

function jvDbValueCount(v) {
    if (v == null) return 0;
    if (Array.isArray(v)) return v.length;
    if (typeof v === "object") { try { return Object.keys(v).length; } catch (e) { return 0; } }
    return String(v).length ? 1 : 0;
}
function jvDbSnapshotHasAny(snap) {
    if (!snap || typeof snap !== "object") return false;
    for (const k of JV_DB_KEYS) { if (jvDbValueCount(snap[k]) > 0) return true; }
    return false;
}
function jvDbShouldMigrate(newSnap, oldSnap, migratedFlag) {
    if (migratedFlag) return false;          // 幂等：已标记搬过
    if (jvDbSnapshotHasAny(newSnap)) return false; // 不覆盖：新库有任何数据即跳过
    return jvDbSnapshotHasAny(oldSnap);      // 仅当新库空 + 旧库有数据才搬
}
async function jvMigrateDb() {
    try {
        let flagged = false;
        try { flagged = localStorage.getItem(JV_DB_MIGRATED_FLAG) === "1"; } catch (e) {}
        if (flagged) return;
        const nf = storageManager.forage, of = storageManager.legacyForage;
        if (!nf || !of || typeof nf.getItem !== "function") return;
        const newSnap = {}, oldSnap = {};
        for (const k of JV_DB_KEYS) {
            try { newSnap[k] = await nf.getItem(k); } catch (e) { newSnap[k] = null; }
            try { oldSnap[k] = await of.getItem(k); } catch (e) { oldSnap[k] = null; }
        }
        if (!jvDbShouldMigrate(newSnap, oldSnap, flagged)) return;
        const counts = {};
        let allOk = true;
        for (const k of JV_DB_KEYS) {
            const v = oldSnap[k];
            const n = jvDbValueCount(v);
            if (n === 0) { counts[k] = 0; continue; }
            try { await nf.setItem(k, v); counts[k] = n; }
            catch (e) { counts[k] = -1; allOk = false; jvWarn("DB 迁移写表失败，跳过: " + k, e); }
        }
        // 先搬后验：重读新库计数，记录一致性（不回滚，旧库始终保留）
        const verified = {};
        for (const k of JV_DB_KEYS) {
            try { verified[k] = jvDbValueCount(await nf.getItem(k)); } catch (e) { verified[k] = -1; }
        }
        if (allOk) { try { localStorage.setItem(JV_DB_MIGRATED_FLAG, "1"); } catch (e) {} }
        jvInfo("DB 迁移（JAV-JHS → JAV-MultiTag）" + (allOk ? "完成" : "部分失败未标记") + " 写入=" + JSON.stringify(counts) + " 复核=" + JSON.stringify(verified));
    } catch (e) {
        try { jvWarn("DB 迁移异常，已跳过（不影响脚本运行）", e); } catch (e2) {}
    }
}
// ===== V2-DB-MIGRATE-END =====


const senderChannel = new BroadcastChannel("jhs-channel");

window.refresh = function() {
    senderChannel.postMessage({
        type: "refresh"
    });
};

window.clean_cacheBlacklistCarList = function() {
    storageManager.cacheBlacklistCarList && (storageManager.cacheBlacklistCarList = null);
    senderChannel.postMessage({
        type: "clean_cacheBlacklistCarList"
    });
};

window.clean_cacheSettingObj = function() {
    storageManager.cacheSettingObj && (storageManager.cacheSettingObj = null);
    senderChannel.postMessage({
        type: "clean_cacheSettingObj"
    });
};

window.clean_cacheFavoriteActressList = function() {
    storageManager.cacheFavoriteActressList && (storageManager.cacheFavoriteActressList = null);
    senderChannel.postMessage({
        type: "clean_cacheFavoriteActressList"
    });
};

window.clean_cacheCarList = function() {
    storageManager.cacheCarList && (storageManager.cacheCarList = null);
    senderChannel.postMessage({
        type: "clean_cacheCarList"
    });
};

new BroadcastChannel("jhs-channel").addEventListener("message", (async event => {
    let dataType = event.data.type;
    if ("refresh" === dataType) {
        const listPagePlugin = window.pluginManager.getBean("ListPagePlugin");
        await listPagePlugin.doFilter();
        const historyPlugin = window.pluginManager.getBean("HistoryPlugin");
        historyPlugin.tableObj && historyPlugin.tableObj.setData();
        const newVideoPlugin = window.pluginManager.getBean("NewVideoPlugin");
        if (newVideoPlugin) {
            newVideoPlugin.showNewVideoCount().then();
            newVideoPlugin.loadData();
        }
    } else "clean_cacheBlacklistCarList" === dataType ? storageManager.cacheBlacklistCarList && (storageManager.cacheBlacklistCarList = null) : "clean_cacheSettingObj" === dataType ? storageManager.cacheSettingObj && (storageManager.cacheSettingObj = null) : "clean_cacheFavoriteActressList" === dataType ? storageManager.cacheFavoriteActressList && (storageManager.cacheFavoriteActressList = null) : "clean_cacheCarList" === dataType && storageManager.cacheCarList && (storageManager.cacheCarList = null);
}));

!function() {
    document.head.insertAdjacentHTML("beforeend", '\n        <style>\n            .loading-container {\n                position: fixed;\n                top: 0;\n                left: 0;\n                width: 100%;\n                height: 100%;\n                display: flex;\n                flex-direction: column; /* 垂直排列 */\n                justify-content: center;\n                align-items: center;\n                background-color: rgba(0, 0, 0, 0.1);\n                z-index: 99999999;\n            }\n    \n            .loading-animation {\n                position: relative;\n                width: 60px;\n                height: 12px;\n                background: linear-gradient(90deg, #4facfe 0%, #00f2fe 100%);\n                border-radius: 6px;\n                animation: loading-animate 1.8s ease-in-out infinite;\n                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);\n                margin-bottom: 30px; /* 和按钮之间留出间距 */\n            }\n    \n            .loading-animation:before,\n            .loading-animation:after {\n                position: absolute;\n                display: block;\n                content: "";\n                animation: loading-animate 1.8s ease-in-out infinite;\n                height: 12px;\n                border-radius: 6px;\n                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);\n            }\n    \n            .loading-animation:before {\n                top: -20px;\n                left: 10px;\n                width: 40px;\n                background: linear-gradient(90deg, #ff758c 0%, #ff7eb3 100%);\n            }\n    \n            .loading-animation:after {\n                bottom: -20px;\n                width: 35px;\n                background: linear-gradient(90deg, #ff9a9e 0%, #fad0c4 100%);\n            }\n            \n            /* 新增按钮样式 */\n            .loading-close-btn {\n                padding: 8px 15px;\n                border: none;\n                border-radius: 4px;\n                background-color: #f44336; /* 红色背景 */\n                color: white;\n                cursor: pointer;\n                font-size: 14px;\n                opacity: 0; /* 默认隐藏 */\n                transition: opacity 0.3s ease; /* 渐变效果 */\n            }\n\n            .loading-close-btn.visible {\n                opacity: 1; /* 3秒后显示 */\n            }\n    \n            @keyframes loading-animate {\n                0% {\n                    transform: translateX(40px);\n                }\n                50% {\n                    transform: translateX(-30px);\n                }\n                100% {\n                    transform: translateX(40px);\n                }\n            }\n        </style>\n    ');
    unsafeWindow.loading = window.loading = function() {
        const container = document.createElement("div");
        container.className = "loading-container";
        const animation = document.createElement("div");
        animation.className = "loading-animation";
        const closeBtn = document.createElement("button");
        closeBtn.className = "loading-close-btn";
        closeBtn.textContent = "关闭";
        closeBtn.addEventListener("click", (() => {
            close();
        }));
        setTimeout((() => {
            closeBtn.classList.add("visible");
        }), 3e3);
        container.appendChild(animation);
        container.appendChild(closeBtn);
        document.body.appendChild(container);
        const close = () => {
            container && container.parentNode && container.parentNode.removeChild(container);
        };
        return {
            close: close
        };
    };
}();

!function() {
    const showMessage = (msg, type, gravityOrOptions, positionOrOptions, options) => {
        let finalOptions;
        if ("object" == typeof gravityOrOptions) finalOptions = gravityOrOptions; else {
            finalOptions = "object" == typeof positionOrOptions ? positionOrOptions : options || {};
            finalOptions.gravity = gravityOrOptions || "top";
            finalOptions.position = "string" == typeof positionOrOptions ? positionOrOptions : "center";
        }
        finalOptions.gravity && "center" !== finalOptions.gravity || (finalOptions.offset = {
            y: "calc(50vh - 150px)"
        });
        const colors_infoStart = "#60A5FA", colors_infoEnd = "#93C5FD", colors_successStart = "#10B981", colors_successEnd = "#6EE7B7", colors_errorStart = "#EF4444", colors_errorEnd = "#FCA5A5", commonStyles = {
            borderRadius: "12px",
            color: "white",
            padding: "12px 16px",
            boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
            minWidth: "150px",
            textAlign: "center",
            zIndex: 999999999
        }, defaultConfig = {
            text: msg,
            duration: 1e3,
            close: !1,
            gravity: "top",
            position: "center",
            style: {
                info: {
                    ...commonStyles,
                    background: `linear-gradient(to right, ${colors_infoStart}, ${colors_infoEnd})`
                },
                success: {
                    ...commonStyles,
                    background: `linear-gradient(to right, ${colors_successStart}, ${colors_successEnd})`
                },
                error: {
                    ...commonStyles,
                    background: `linear-gradient(to right, ${colors_errorStart}, ${colors_errorEnd})`
                }
            }[type],
            stopOnFocus: !0,
            oldestFirst: !1,
            ...finalOptions
        };
        -1 === defaultConfig.duration && (defaultConfig.close = !0);
        const toast = Toastify(defaultConfig);
        toast.showToast();
        toast.closeShow = () => {
            toast.toastElement.remove();
        };
        return toast;
    };
    unsafeWindow.show = window.show = {
        ok: (msg, gravityOrOptions = "center", positionOrOptions, options) => showMessage(msg, "success", gravityOrOptions, positionOrOptions, options),
        error: (msg, gravityOrOptions = "center", positionOrOptions, options) => showMessage(msg, "error", gravityOrOptions, positionOrOptions, options),
        info: (msg, gravityOrOptions = "center", positionOrOptions, options) => showMessage(msg, "info", gravityOrOptions, positionOrOptions, options)
    };
}();

!function() {
    document.head.insertAdjacentHTML("beforeend", "\n        <style>\n            .viewer-canvas {\n                overflow: auto !important;\n            }\n            \n            .viewer-close {\n                background: rgba(255,0,0,0.6) !important;\n            }\n            .viewer-close:hover {\n                background: rgba(255,0,0,0.8) !important;\n            }\n        </style>\n    ");
    function smartToggleBodyScroll2(waitTime = 10) {
        setTimeout((() => {
            const openLayerCount = document.querySelectorAll(".layui-layer-shade").length;
            document.documentElement.style.overflow = openLayerCount > 0 ? "hidden" : "";
        }), waitTime);
    }
    window.showImageViewer = function(imgUrlOrContainer, altText = "") {
        let $container = null, isTempContainer = !1;
        if ("string" == typeof imgUrlOrContainer || imgUrlOrContainer instanceof String) {
            $container = $('<div class="temporary-container" style="display:none;">').append(`<img src="${imgUrlOrContainer}" alt="${altText}">`).appendTo("body");
            isTempContainer = !0;
        } else $container = $(imgUrlOrContainer);
        const options = {
            zIndex: 999999990,
            navbar: !1,
            zoomOnWheel: !1,
            zoomRatio: .1,
            toggleOnDblclick: !1,
            toolbar: {
                zoomIn: 1,
                zoomOut: 1,
                reset: 1,
                rotateLeft: 0,
                rotateRight: 0,
                flipHorizontal: 0,
                flipVertical: 0
            },
            title: !1,
            keyboard: !1,
            viewed() {
                viewerInstance.zoomTo(1.4);
                let left = (viewerInstance.viewerData.width - viewerInstance.imageData.width) / 2;
                viewerInstance.moveTo(left, 0);
            },
            shown() {
                isTempContainer && $container.remove();
                document.documentElement.style.overflow = "hidden";
                document.body.style.overflow = "hidden";
                viewerInstance.handleKeydown = function(e) {
                    if ("Escape" === e.key || " " === e.key) {
                        e.preventDefault();
                        e.stopPropagation();
                        viewerInstance.destroy();
                        document.removeEventListener("keydown", viewerInstance.handleKeydown);
                        document.documentElement.style.overflow = "";
                        document.body.style.overflow = "";
                        smartToggleBodyScroll2();
                    }
                };
                document.addEventListener("keydown", viewerInstance.handleKeydown);
            },
            hidden() {
                viewerInstance && viewerInstance.handleKeydown && document.removeEventListener("keydown", viewerInstance.handleKeydown);
                viewerInstance.destroy();
                document.documentElement.style.overflow = "";
                document.body.style.overflow = "";
                smartToggleBodyScroll2();
            }
        }, viewerInstance = new Viewer($container[0], options);
        viewerInstance.show();
    };
}();

window.ImageHoverPreview = class {
    constructor(options = {}) {
        this.config = {
            selector: ".hover-preview",
            dataAttribute: "data-full",
            maxWidth: 1e3,
            maxHeight: 1e3,
            offsetX: 20,
            offsetY: 20,
            zIndex: 9999999999,
            transition: .2,
            autoAdjustPosition: !0,
            ...options
        };
        this.preview = null;
        this.currentTarget = null;
        this.timer = null;
        this.imgElement = null;
        this.boundElements = new WeakSet;
        this.boundMouseEnter = e => this.handleMouseEnter(e);
        this.boundMouseLeave = e => this.handleMouseLeave(e);
        this.boundMouseMove = e => this.handleMouseMove(e);
        this.init();
    }
    init() {
        this.injectStyles();
        this.createPreviewElement();
        this.bindEvents();
    }
    injectStyles() {
        const css = `\n                <style>\n                    .image-hover-preview {\n                        position: fixed;\n                        display: none;\n                        z-index: ${this.config.zIndex};\n                        border-radius: 4px;\n                        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);\n                        overflow: hidden;\n                        pointer-events: none;\n                        opacity: 0;\n                        transition: opacity ${this.config.transition}s ease;\n                        background-color: #fff;\n                    }\n                    \n                    .image-hover-preview.active {\n                        opacity: 1;\n                    }\n                    \n                    .image-hover-preview img {\n                        max-width: ${this.config.maxWidth + "px"};\n                        max-height: ${this.config.maxHeight + "px"};\n                        display: block;\n                        object-fit: contain;\n                    }\n                    \n                    .image-hover-preview::after {\n                        content: '';\n                        position: absolute;\n                        top: 0;\n                        left: 0;\n                        right: 0;\n                        bottom: 0;\n                        background: rgba(0, 0, 0, 0.03);\n                        pointer-events: none;\n                    }\n                    \n                    .image-hover-preview.loading::before {\n                        content: '加载中...';\n                        position: absolute;\n                        top: 50%;\n                        left: 50%;\n                        transform: translate(-50%, -50%);\n                        color: #666;\n                        font-size: 14px;\n                    }\n                </style>\n            `;
        document.head.insertAdjacentHTML("beforeend", css);
    }
    createPreviewElement() {
        this.preview = document.createElement("div");
        this.preview.className = "image-hover-preview";
        document.body.appendChild(this.preview);
    }
    bindEvents() {
        document.querySelectorAll(this.config.selector).forEach((el => {
            if (!this.boundElements.has(el)) {
                el.addEventListener("mouseenter", this.boundMouseEnter);
                el.addEventListener("mouseleave", this.boundMouseLeave);
                el.addEventListener("mousemove", this.boundMouseMove);
                this.boundElements.add(el);
            }
        }));
    }
    handleMouseEnter(e) {
        clearTimeout(this.timer);
        this.currentTarget = e.currentTarget;
        const imgUrl = this.currentTarget.getAttribute(this.config.dataAttribute) || this.currentTarget.src;
        if (!imgUrl) return;
        this.preview.innerHTML = "";
        this.preview.classList.add("loading");
        this.preview.style.display = "block";
        this.preview.classList.remove("active");
        const img = new Image;
        img.onload = () => {
            this.preview.classList.remove("loading");
            this.preview.innerHTML = `<img src="${imgUrl}" alt="预览图">`;
            this.imgElement = this.preview.querySelector("img");
            const {width: width, height: height} = this.calculateImageSize(img);
            this.preview.style.width = `${width}px`;
            this.preview.style.height = `${height}px`;
            this.preview.offsetHeight;
            this.preview.classList.add("active");
            this.handleMouseMove(e);
        };
        img.onerror = () => {
            this.preview.classList.remove("loading");
            this.preview.innerHTML = '<div style="padding:10px;color:#f00;">图片加载失败</div>';
        };
        img.src = imgUrl;
    }
    calculateImageSize(img) {
        let width = img.naturalWidth, height = img.naturalHeight;
        if (width > this.config.maxWidth || height > this.config.maxHeight) {
            const ratio = Math.min(this.config.maxWidth / width, this.config.maxHeight / height);
            width *= ratio;
            height *= ratio;
        }
        return {
            width: width,
            height: height
        };
    }
    handleMouseMove(e) {
        if (!this.currentTarget || !this.preview.classList.contains("active")) return;
        let {offsetX: offsetX, offsetY: offsetY} = this.config, left = e.clientX + offsetX, top = e.clientY + offsetY;
        if (this.config.autoAdjustPosition) {
            const previewWidth = this.preview.offsetWidth, previewHeight = this.preview.offsetHeight;
            left + previewWidth > window.innerWidth && (left = e.clientX - previewWidth - offsetX);
            top + previewHeight > window.innerHeight && (top = e.clientY - previewHeight - offsetY);
            left = Math.max(0, left);
            top = Math.max(0, top);
        }
        this.preview.style.left = `${left}px`;
        this.preview.style.top = `${top}px`;
    }
    handleMouseLeave() {
        this.preview.classList.remove("active");
        this.preview.style.display = "none";
        this.currentTarget = null;
        this.imgElement = null;
    }
    destroy() {
        document.querySelectorAll(this.config.selector).forEach((el => {
            if (this.boundElements.has(el)) {
                el.removeEventListener("mouseenter", this.boundMouseEnter);
                el.removeEventListener("mouseleave", this.boundMouseLeave);
                el.removeEventListener("mousemove", this.boundMouseMove);
                this.boundElements.delete(el);
            }
        }));
        this.preview && this.preview.parentNode && this.preview.parentNode.removeChild(this.preview);
    }
};

!async function() {
    document.head.insertAdjacentHTML("beforeend", "\n        <style>\n            .console-logger-container {\n                position: fixed;\n                bottom: 0;\n                right: 0;\n                z-index: 99999999;\n                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;\n                display: flex;\n                flex-direction: column; \n                align-items: flex-end;\n                width: fit-content;\n            }\n\n            .console-logger-toggle {\n                width: 40px;\n                height: 30px;\n                background: #2c3e50;\n                border-radius: 120px 10px 0 0;\n                display: flex;\n                align-items: center;\n                justify-content: center;\n                cursor: pointer;\n                box-shadow: -2px 0 5px rgba(0, 0, 0, 0.1);\n                transition: all 0.3s ease;\n                color: white;\n                font-size: 16px;\n            }\n\n            .console-logger-toggle:hover {\n                background: #34495e;\n            }\n\n            .console-logger-toggle::after {\n                content: '▼';\n                transition: transform 0.3s ease;\n            }\n\n            .console-logger-toggle.collapsed::after {\n                content: '▲';\n            }\n\n            .console-logger-window {\n                width: 400px;\n                height: 400px;\n                background: white;\n                border-radius: 10px 0 10px 10px;\n                box-shadow: 0 5px 15px rgba(0, 0, 0, 0.1);\n                display: flex;\n                flex-direction: column;\n                overflow: hidden;\n                transform: translateY(0);\n                opacity: 1;\n                /* 简化过渡属性 */\n                transition: width 0.3s ease, height 0.3s ease, opacity 0.3s ease, transform 0.3s ease;\n            }\n\n            .console-logger-window.maximized {\n                width: 600px !important;\n                height: 85vh !important;\n                border-radius: 10px 0 0 10px; /* 调整圆角以匹配右下角 */\n            }\n\n            .console-logger-window.collapsed {\n                height: 0 !important;\n                min-height: 0 !important; \n                opacity: 0;\n            }\n\n            .console-logger-header {\n                background: #2c3e50;\n                color: white;\n                padding: 12px 15px;\n                display: flex;\n                justify-content: space-between;\n                align-items: center;\n                flex-shrink: 0;\n            }\n\n            .console-logger-title {\n                font-weight: 600;\n                font-size: 16px;\n            }\n\n            .console-logger-controls {\n                display: flex;\n                gap: 10px;\n            }\n\n            .console-logger-controls button {\n                background: transparent;\n                border: 1px solid rgba(255, 255, 255, 0.3);\n                padding: 5px 10px;\n                font-size: 12px;\n                color: white;\n                border-radius: 4px;\n                cursor: pointer;\n                transition: background 0.3s;\n            }\n\n            .console-logger-controls button:hover {\n                background: rgba(255, 255, 255, 0.1);\n            }\n\n            /* 新增的按钮样式 */\n            .console-logger-maximize-toggle {\n                line-height: 1;\n                font-size: 14px !important; /* 使箭头看起来更大 */\n                padding: 5px 8px !important;\n            }\n            .console-logger-maximize-toggle::before {\n                content: '⇱'; /* Unicode symbol for maximized */\n            }\n            .console-logger-maximize-toggle.active::before {\n                content: '⇲'; /* Unicode symbol for minimized */\n            }\n\n\n            .console-logger-filters {\n                display: flex;\n                align-items: center;\n                gap: 5px;\n                padding: 10px;\n                background: #f8f9fa;\n                border-bottom: 1px solid #e9ecef;\n                flex-shrink: 0;\n                overflow-x: hidden; \n            }\n\n            /* 新增: 过滤器按钮组的容器，负责滚动 */\n            .console-logger-filter-group {\n                display: flex;\n                gap: 5px;\n                overflow-x: auto; /* 允许过滤器按钮滚动 */\n                flex-grow: 1; /* 占据剩余空间 */\n                padding-right: 10px; /* 避免滚动条影响按钮 */\n            }\n\n            .console-logger-filter {\n                padding: 5px 10px;\n                font-size: 12px;\n                border-radius: 15px;\n                background: #ecf0f1;\n                color: #7f8c8d;\n                border: 1px solid #ddd;\n                cursor: pointer;\n                transition: all 0.3s;\n                white-space: nowrap;\n                flex-shrink: 0; /* 确保不被压缩 */\n            }\n\n            .console-logger-filter.active {\n                background: #3498db;\n                color: white;\n                border-color: #3498db;\n            }\n\n            /* 新增: 滚动到底部按钮的样式 (位于 filtersContainer 内部右侧) */\n            .console-logger-scroll-to-bottom {\n                background: #3498db;\n                border: none;\n                padding: 5px 10px;\n                font-size: 12px;\n                color: white;\n                border-radius: 4px;\n                cursor: pointer;\n                transition: background 0.3s;\n                line-height: 1;\n                height: fit-content;\n                white-space: nowrap;\n                margin-left: auto; /* 将按钮推到最右侧 */\n                flex-shrink: 0; /* 确保不被压缩 */\n            }\n\n            .console-logger-scroll-to-bottom:hover {\n                background: #2980b9;\n            }\n\n\n            .console-logger-content {\n                flex: 1;\n                overflow-y: auto;\n                padding: 10px;\n                background: #ffffff;\n                word-wrap: break-word;\n                text-align: left;\n            }\n\n            .console-logger-entry {\n                padding: 8px 10px;\n                margin-bottom: 3px;\n                border-radius: 4px;\n                font-size: 12px;\n                line-height: 1.4;\n                /*animation: consoleFadeIn 0.3s ease;*/\n                border-left: 3px solid transparent;\n            }\n\n            @keyframes consoleFadeIn {\n                from { opacity: 0; transform: translateY(5px); }\n                to { opacity: 1; transform: translateY(0); }\n            }\n\n            .console-logger-timestamp {\n                color: #7f8c8d;\n                font-size: 11px;\n                margin-right: 2px;\n            }\n\n            @media (max-width: 768px) {\n                .console-logger-container {\n                    right: 10px;\n                    bottom: 10px;\n                }\n\n                .console-logger-window {\n                    width: calc(100vw - 20px);\n                    height: 300px;\n                }\n            }\n            \n            .console-logger-message[data-type=\"json\"] {\n                white-space: pre-wrap; \n            }\n        </style>\n    ");
    const groupTypes = {
        base: {
            label: "信息",
            background: "#e8f4fd",
            borderLeftColor: "#3498db"
        },
        warn: {
            label: "警告",
            background: "#fef9e7",
            borderLeftColor: "#f39c12"
        },
        error: {
            label: "错误",
            background: "#fdedec",
            borderLeftColor: "#e74c3c"
        },
        debug: {
            label: "调试",
            background: "#f4f6f6",
            borderLeftColor: "#95a5a6"
        }
    }, filterMap = {
        base: [ "base", "warn", "error" ],
        warn: [ "warn" ],
        error: [ "error" ],
        debug: [ "base", "warn", "error", "debug" ]
    }, maxEntries = await storageManager.getSetting("clogMsgCount", 2e3);
    // MAP-01：调试级日志独立开关（默认关闭）。仅控制 debug() 是否产生日志，
    // 与 enableClog（控制台面板显隐）解耦：不产生 debug 日志就不会占用 maxEntries 配额。
    let clogDebugEnabled = (await storageManager.getSetting("enableClogDebug", NO)) === YES;
    try { window.__jvClogDebugSet = function (v) { clogDebugEnabled = (v === YES || v === true); }; } catch (e) {}
    class CLog {
        constructor() {
            const storedFilter = localStorage.getItem("jhs_clog_filter");
            this.currentFilter = storedFilter && groupTypes[storedFilter] ? storedFilter : "base";
            this.logs = [];
            this.isInitialized = !1;
            this.userScrolledUp = !1;
        }
        tryInitialize() {
            if ("loading" === document.readyState) return !1;
            if (this.isInitialized) return !0;
            this.init();
            this.isInitialized = !0;
            return !0;
        }
        init() {
            this.createContainer();
            this.bindEvents();
            this.checkInitialMaximizeState();
            this.checkInitialCollapseState();
        }
        createContainer() {
            this.container = document.createElement("div");
            this.container.className = "console-logger-container";
            this.container.style.display = "none";
            this.toggleBtn = document.createElement("div");
            this.toggleBtn.className = "console-logger-toggle collapsed";
            this.container.appendChild(this.toggleBtn);
            this.window = document.createElement("div");
            this.window.className = "console-logger-window collapsed";
            const header = document.createElement("div");
            header.className = "console-logger-header";
            const title = document.createElement("div");
            title.className = "console-logger-title";
            title.textContent = "JAV-MultiTag V" + jvScriptVersion();
            const controls = document.createElement("div");
            controls.className = "console-logger-controls";
            this.maximizeBtn = document.createElement("button");
            this.maximizeBtn.textContent = "";
            this.maximizeBtn.classList.add("console-logger-maximize-toggle");
            controls.appendChild(this.maximizeBtn);
            const clearBtn = document.createElement("button");
            clearBtn.textContent = "清空";
            clearBtn.addEventListener("click", (() => this.clear()));
            controls.appendChild(clearBtn);
            header.appendChild(title);
            header.appendChild(controls);
            this.filtersContainer = document.createElement("div");
            this.filtersContainer.className = "console-logger-filters";
            this.filterButtonGroup = document.createElement("div");
            this.filterButtonGroup.className = "console-logger-filter-group";
            this.filtersContainer.appendChild(this.filterButtonGroup);
            this.scrollToBottomBtn = document.createElement("button");
            this.scrollToBottomBtn.className = "console-logger-scroll-to-bottom";
            this.scrollToBottomBtn.textContent = "到底部";
            this.filtersContainer.appendChild(this.scrollToBottomBtn);
            this.content = document.createElement("div");
            this.content.className = "console-logger-content jhs-scrollbar";
            this.window.appendChild(header);
            this.window.appendChild(this.filtersContainer);
            this.window.appendChild(this.content);
            this.container.appendChild(this.window);
            document.body.appendChild(this.container);
            Object.keys(groupTypes).forEach((type => {
                const filterBtn = document.createElement("div");
                filterBtn.className = "console-logger-filter";
                type === this.currentFilter && filterBtn.classList.add("active");
                filterBtn.textContent = groupTypes[type].label;
                filterBtn.dataset.type = type;
                filterBtn.addEventListener("click", (() => this.setFilter(type)));
                this.filterButtonGroup.appendChild(filterBtn);
            }));
        }
        bindEvents() {
            this.toggleBtn.addEventListener("click", (() => {
                this.toggleExpandCollapsed();
            }));
            this.maximizeBtn.addEventListener("click", (() => this.toggleMaximize()));
            this.scrollToBottomBtn.addEventListener("click", (() => {
                this.content.scrollTop = this.content.scrollHeight;
                this.userScrolledUp = !1;
            }));
            this.content.addEventListener("scroll", (() => {
                const isAtBottom = this.content.scrollHeight - this.content.clientHeight <= this.content.scrollTop + 5;
                this.userScrolledUp = !isAtBottom;
            }));
            this.content.addEventListener("wheel", (e => {
                const isAtTop = 0 === this.content.scrollTop, isAtBottom = this.content.scrollHeight - this.content.clientHeight <= this.content.scrollTop + 1;
                if (isAtTop && e.deltaY < 0 || isAtBottom && e.deltaY > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            }), {
                passive: !1
            });
        }
        toggleExpandCollapsed() {
            const isCollapsed = this.window.classList.toggle("collapsed");
            this.toggleBtn.classList.toggle("collapsed");
            if (isCollapsed) localStorage.setItem("jhs_clog_expand", "no"); else {
                localStorage.setItem("jhs_clog_expand", "yes");
                this.reRenderAllLogs();
            }
        }
        checkInitialCollapseState() {
            const expandStatus = localStorage.getItem("jhs_clog_expand");
            if (expandStatus && "no" !== expandStatus) {
                this.window.classList.toggle("collapsed");
                this.toggleBtn.classList.toggle("collapsed");
                setTimeout((() => {
                    this.content.scrollTop = this.content.scrollHeight;
                }), 0);
            } else {
                this.window.classList.add("collapsed");
                this.toggleBtn.classList.add("collapsed");
            }
        }
        checkInitialMaximizeState() {
            if ("maximized" === localStorage.getItem("jhs_clog_maximize")) {
                this.window.classList.add("maximized");
                this.maximizeBtn.classList.add("active");
            }
        }
        toggleMaximize() {
            const isMaximized = this.window.classList.toggle("maximized");
            this.maximizeBtn.classList.toggle("active", isMaximized);
            isMaximized ? localStorage.setItem("jhs_clog_maximize", "maximized") : localStorage.setItem("jhs_clog_maximize", "minimized");
            this.window.classList.contains("collapsed") || (this.content.scrollTop = this.content.scrollHeight);
        }
        addLog(primaryContent, type = "base", ...optionalParams) {
            const initialized = this.tryInitialize();
            let logType, extraParams = [];
            if (groupTypes[type]) {
                logType = type;
                extraParams = optionalParams;
            } else {
                logType = "base";
                extraParams = [ type, ...optionalParams ];
            }
            logType = groupTypes[logType] ? logType : "base";
            const allContents = [ primaryContent, ...extraParams ];
            let messageType = "msg";
            const processedParts = [];
            allContents.forEach((content => {
                if ("[object Error]" === Object.prototype.toString.call(content)) processedParts.push(String(content)); else if ("object" == typeof content && null !== content) try {
                    processedParts.push("<br/>" + JSON.stringify(content, null, 2));
                    messageType = "json";
                } catch (e) {
                    processedParts.push(String(content));
                    messageType = "msg";
                } else processedParts.push(String(content));
            }));
            let formattedMessage = processedParts.join("  ");
            formattedMessage = formattedMessage.replace(/(?:(?:https?|ftp):\/\/|www\.|(?:\/\/))[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|]/gi, (url => {
                const isFullProtocol = url.startsWith("http") || url.startsWith("ftp"), isProtocolRelative = url.startsWith("//"), isWww = url.startsWith("www.");
                let fullUrl = url;
                isProtocolRelative ? fullUrl = `http:${url}` : !isFullProtocol && isWww && (fullUrl = `http://${url}`);
                return `<a href="${fullUrl}" target="_blank">${url}</a>`;
            }));
            const logEntry = {
                message: formattedMessage,
                messageType: messageType,
                type: logType,
                timestamp: new Date,
                id: Date.now() + Math.random()
            };
            this.logs.push(logEntry);
            if (this.logs.length > maxEntries) {
                const firstLog = this.logs[0];
                if (initialized) {
                    const elementToRemove = this.content.querySelector(`.console-logger-entry[data-id="${firstLog.id}"]`);
                    if (elementToRemove) {
                        this.logs.shift();
                        this.content.removeChild(elementToRemove);
                    }
                }
            }
            initialized && this.renderLog(logEntry);
        }
        log(...message) {
            const [mainMessage, ...optionalParams] = message;
            setTimeout((() => {
                this.addLog(mainMessage, "base", ...optionalParams);
            }), 0);
        }
        error(...message) {
            const [mainMessage, ...optionalParams] = message;
            console.error(...message);
            setTimeout((() => {
                this.addLog(mainMessage, "error", ...optionalParams);
            }), 0);
        }
        warn(...message) {
            const [mainMessage, ...optionalParams] = message;
            setTimeout((() => {
                this.addLog(mainMessage, "warn", ...optionalParams);
            }), 0);
        }
        debug(...message) {
            if (!clogDebugEnabled) return;
            const [mainMessage, ...optionalParams] = message;
            setTimeout((() => {
                this.addLog(mainMessage, "debug", ...optionalParams);
            }), 0);
        }
        renderLog(logEntry) {
            if ("none" === this.container.style.display) return;
            if (this.window.classList.contains("collapsed")) return;
            if (!(filterMap[this.currentFilter] || []).includes(logEntry.type)) return;
            const entryEl = this._createLogElement(logEntry);
            this.content.appendChild(entryEl);
            this.window.classList.contains("collapsed") || this.userScrolledUp || (this.content.scrollTop = this.content.scrollHeight);
        }
        reRenderAllLogs() {
            "none" !== this.container.style.display && (this.window.classList.contains("collapsed") || setTimeout((() => {
                this.content.innerHTML = "";
                if (0 === this.logs.length) return;
                const allowedTypes = filterMap[this.currentFilter] || [], fragment = document.createDocumentFragment();
                this.logs.forEach((logEntry => {
                    if (allowedTypes.includes(logEntry.type)) {
                        const entryEl = this._createLogElement(logEntry);
                        fragment.appendChild(entryEl);
                    }
                }));
                this.content.appendChild(fragment);
                this.content.scrollTop = this.content.scrollHeight;
            }), 0));
        }
        _createLogElement(logEntry) {
            const entryEl = document.createElement("div");
            entryEl.className = "console-logger-entry";
            entryEl.dataset.type = logEntry.type;
            entryEl.dataset.id = logEntry.id;
            const config = groupTypes[logEntry.type] || groupTypes.base;
            entryEl.style.borderLeft = "3px solid " + config.borderLeftColor;
            entryEl.style.background = config.background;
            const timeStr = (logEntry.timestamp instanceof Date ? logEntry.timestamp : new Date(logEntry.timestamp)).toTimeString().split(" ")[0];
            entryEl.innerHTML = `\n                <span class="console-logger-timestamp">[${timeStr}]</span>\n                <span class="console-logger-message" data-type="${logEntry.messageType}">${logEntry.message}</span>\n            `;
            return entryEl;
        }
        setFilter(type) {
            if (this.currentFilter === type) return;
            this.currentFilter = type;
            localStorage.setItem("jhs_clog_filter", type);
            this.filterButtonGroup.querySelectorAll(".console-logger-filter").forEach((btn => {
                btn.dataset.type === type ? btn.classList.add("active") : btn.classList.remove("active");
            }));
            this.reRenderAllLogs();
        }
        clear() {
            this.logs = [];
            this.content.innerHTML = "";
        }
        show() {
            if (this.isInitialized && this.container) {
                this.container.style.display = "";
                this.reRenderAllLogs();
            } else if (this.tryInitialize() && this.container) {
                this.container.style.display = "";
                this.reRenderAllLogs();
            }
        }
        hide() {
            this.isInitialized && this.container && (this.container.style.display = "none");
        }
        lowZIndex() {
            this.isInitialized && this.container && (this.container.style.zIndex = "12345678");
        }
        highZIndex() {
            this.isInitialized && this.container && (this.container.style.zIndex = "999999999");
        }
    }
    if (isJavBus || isJavDb || isNewSite) {
        try {
            unsafeWindow.parent.clog && "function" == typeof unsafeWindow.parent.clog.log ? window.clog = unsafeWindow.clog = unsafeWindow.parent.clog : window.clog = unsafeWindow.clog = new CLog;
        } catch (e) {
            console.error("创建日志控制台出现异常", e);
            window.clog = unsafeWindow.clog = new CLog;
        }
        !function() {
            const clog2 = window.clog || console;
            window.addEventListener("error", (function(errorEvent) {
                const filename = errorEvent.filename, message = errorEvent.message;
                filename.includes("javdb") || filename.includes("javbus") || clog2.error(`[全局 Error 异常捕获] ${message} 来源: ${filename}`);
            }));
            window.addEventListener("unhandledrejection", (function(event) {
                const reason = event.reason, message = (null == reason ? void 0 : reason.message) ?? "";
                if (message.includes("play()")) return;
                if (message.includes("The element has no supported sources")) {
                    show.error("播放失败, 请检查是否已对节点分流?");
                    clog2.error("播放失败, 请检查是否已对节点分流?");
                    return;
                }
                if (message.includes("<span>1005</span>") && message.includes("fc2ppvdb")) return;
                const errorMessage = `[全局 Promise 异常捕获] ${reason.message || reason}`;
                clog2.error(errorMessage, reason);
                event.preventDefault();
            }));
        }();
        document.addEventListener("mousedown", (event => {
            const clog2 = window.clog;
            if (!clog2.isInitialized || !clog2.container) return;
            const target = event.target, whitelistSelector = [ ".console-logger-container", ".layui-layer-shade", ".loading-container" ].join(",");
            target.closest(whitelistSelector) ? clog2.highZIndex() : clog2.lowZIndex();
        }));
    }
}();

!function() {
    document.head.insertAdjacentHTML("beforeend", "\n        <style>\n            .js-tooltip {\n                /* 通用样式 */\n                position: fixed;\n                padding: 8px 12px; \n                border-radius: 6px; \n                white-space: normal;\n                max-width: 600px; \n                \n                pointer-events: none;\n                font-size: 14px;\n                line-height: 1.5;\n                z-index: 9999999999;\n                \n                background: #F0FDF4; \n                color: #166534;      \n                border: none; \n                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3); \n                \n                display: none; \n            }\n            .js-tooltip.is-active {\n                display: block !important;\n            }\n\n        </style>\n    ");
    function positionTooltip(target, content, preferredPosition) {
        const el = function(content) {
            const el = document.createElement("div");
            el.classList.add("js-tooltip");
            const contentEl = document.createElement("div");
            contentEl.innerHTML = content;
            el.appendChild(contentEl);
            document.body.appendChild(el);
            return el;
        }(content);
        el.style.display = "block";
        const targetRect = target.getBoundingClientRect(), tooltipRect = el.getBoundingClientRect();
        el.style.display = "none";
        const viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
        let finalLeft, finalTop, finalPosition = preferredPosition;
        const fitsVertical = y => y >= 8 && y + tooltipRect.height <= viewportHeight - 8, fitsHorizontal = x => x >= 8 && x + tooltipRect.width <= viewportWidth - 8, centerHorizontal = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2, centerVertical = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2;
        switch (preferredPosition) {
          case "top":
            finalTop = targetRect.top - tooltipRect.height - 0;
            if (finalTop < 8 && fitsVertical(targetRect.bottom + 0)) {
                finalTop = targetRect.bottom + 0;
                finalPosition = "bottom";
            }
            break;

          case "bottom":
            finalTop = targetRect.bottom + 0;
            if (finalTop + tooltipRect.height > viewportHeight - 8 && fitsVertical(targetRect.top - tooltipRect.height - 0)) {
                finalTop = targetRect.top - tooltipRect.height - 0;
                finalPosition = "top";
            }
            break;

          case "left":
            finalLeft = targetRect.left - tooltipRect.width - 0;
            if (finalLeft < 8 && fitsHorizontal(targetRect.right + 0)) {
                finalLeft = targetRect.right + 0;
                finalPosition = "right";
            }
            break;

          case "right":
            finalLeft = targetRect.right + 0;
            if (finalLeft + tooltipRect.width > viewportWidth - 8 && fitsHorizontal(targetRect.left - tooltipRect.width - 0)) {
                finalLeft = targetRect.left - tooltipRect.width - 0;
                finalPosition = "left";
            }
        }
        const isHorizontal = "left" === finalPosition || "right" === finalPosition;
        if ("top" === finalPosition || "bottom" === finalPosition) {
            finalLeft = centerHorizontal;
            finalLeft < 8 ? finalLeft = 8 : finalLeft + tooltipRect.width > viewportWidth - 8 && (finalLeft = viewportWidth - tooltipRect.width - 8);
        } else if (isHorizontal) {
            finalTop = centerVertical;
            finalTop < 8 ? finalTop = 8 : finalTop + tooltipRect.height > viewportHeight - 8 && (finalTop = viewportHeight - tooltipRect.height - 8);
        }
        el.style.left = `${finalLeft}px`;
        el.style.top = `${finalTop}px`;
        el.classList.add("is-active");
        target.tooltipElement = el;
    }
    const selector = "[data-tip-top], [data-tip-bottom], [data-tip-left], [data-tip-right], [data-tip]";
    document.addEventListener("mouseover", (event => {
        const target = event.target.closest(selector);
        if (target && !target.tooltipElement) {
            let tipContent, preferredPosition = "top";
            if (target.hasAttribute("data-tip-bottom")) {
                tipContent = target.getAttribute("data-tip-bottom");
                preferredPosition = "bottom";
            } else if (target.hasAttribute("data-tip-left")) {
                tipContent = target.getAttribute("data-tip-left");
                preferredPosition = "left";
            } else if (target.hasAttribute("data-tip-right")) {
                tipContent = target.getAttribute("data-tip-right");
                preferredPosition = "right";
            } else if (target.hasAttribute("data-tip-top")) {
                tipContent = target.getAttribute("data-tip-top");
                preferredPosition = "top";
            } else if (target.hasAttribute("data-tip")) {
                tipContent = target.getAttribute("data-tip");
                preferredPosition = "top";
            }
            if (!tipContent) return;
            target.hoverTimeout = setTimeout((() => {
                target.matches(":hover") && !target.tooltipElement && positionTooltip(target, tipContent, preferredPosition);
            }), 50);
        }
    }));
    document.addEventListener("mouseout", (event => {
        const target = event.target.closest(selector);
        if (target) {
            if (target.hoverTimeout) {
                clearTimeout(target.hoverTimeout);
                target.hoverTimeout = null;
            }
            if (!target.contains(event.relatedTarget) && target.tooltipElement) {
                (el = target.tooltipElement) && el.parentNode && el.remove();
                target.tooltipElement = null;
            }
        }
        var el;
    }));
}();

class PluginManager {
    constructor() {
        this.plugins = new Map;
    }
    register(pluginClass) {
        if ("function" != typeof pluginClass) throw new Error("插件必须是一个类");
        const instance = new pluginClass;
        instance.pluginManager = this;
        const lowerName = instance.getName();
        const existing = this.plugins.get(lowerName); if (existing) return existing;
        this.plugins.set(lowerName, instance);
    }
    getBean(name2) {
        return this.plugins.get(name2);
    }
    async processCss() {
        const failedCssLoads = (await Promise.allSettled(Array.from(this.plugins).map((async ([name2, instance]) => {
            try {
                if ("function" == typeof instance.initCss) {
                    const css = await instance.initCss();
                    css && utils.insertStyle(css);
                    return {
                        name: name2,
                        status: "fulfilled"
                    };
                }
                return {
                    name: name2,
                    status: "skipped"
                };
            } catch (e) {
                console.error(`插件 ${name2} 加载 CSS 失败`, e);
                return {
                    name: name2,
                    status: "rejected",
                    error: e
                };
            }
        })))).filter((r => "rejected" === r.status));
        failedCssLoads.length && console.error("以下插件的 CSS 加载失败：", failedCssLoads.map((p => p.value.name)));
    }
    async processPlugins() {
        await Promise.allSettled(Array.from(this.plugins).map((async ([name2, instance]) => {
            try {
                if ("function" == typeof instance.handle) {
                    await instance.handle();
                    return {
                        name: name2,
                        status: "fulfilled"
                    };
                }
            } catch (e) {
                console.error(`插件 ${name2} 执行失败`, e);
                return {
                    name: name2,
                    status: "rejected",
                    error: e
                };
            }
        })));
    }
}

class BasePlugin {
    constructor() {
        __publicField(this, "pluginManager", null);
        __publicField(this, "settingSvg", '<svg t="1760926954860" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4947" width="200" height="200"><path d="M511.099222 365.825763c-80.7786 0-146.26579 65.482515-146.26579 146.259556 0 80.7786 65.48719 146.259556 146.26579 146.259556 80.777041 0 146.259556-65.480957 146.259556-146.259556C657.358779 431.308278 591.876263 365.825763 511.099222 365.825763L511.099222 365.825763zM511.099222 585.215097c-40.391637 0-73.136012-32.742816-73.136012-73.129778 0-40.391637 32.742816-73.129778 73.136012-73.129778 40.386962 0 73.129778 32.738141 73.129778 73.129778C584.229 552.472281 551.486184 585.215097 511.099222 585.215097L511.099222 585.215097zM511.099222 585.215097M900.893017 568.24369l-26.451395-15.268032c3.065451-27.021784 3.138697-54.472139 0.077922-81.822754l26.373473-15.225955c69.953678-40.391637 93.920921-129.844512 53.533959-199.799749-40.390079-69.95212-129.839837-93.925596-199.799749-53.533959l-26.373473 15.225955c-22.153219-16.330888-45.963059-29.99217-70.896534-40.843585l0-30.545416c0-80.777041-65.48719-146.259556-146.26579-146.259556-80.7786 0-146.259556 65.482515-146.259556 146.259556l0 30.515806c-12.377127 5.421811-24.587501 11.55583-36.562551 18.473743-11.97505 6.917913-23.396854 14.420242-34.277879 22.432179l-26.431136-15.258682c-69.958353-40.391637-159.406553-16.424395-199.79819 53.533959C27.378272 326.082437 51.343956 415.535311 121.299193 455.922273l26.449837 15.275825c-3.063892 27.020226-3.137139 54.465905-0.077922 81.822754l-26.373473 15.224397c-69.953678 40.391637-93.920921 129.841395-53.533959 199.799749 40.391637 69.95212 129.839837 93.920921 199.79819 53.533959l26.375032-15.224397c22.153219 16.32933 45.963059 29.984378 70.896534 40.843585l0 30.537624c0 80.7786 65.48719 146.26579 146.26579 146.26579 80.777041 0 146.259556-65.48719 146.259556-146.26579l0-30.515806c12.377127-5.415577 24.587501-11.55583 36.567226-18.467509 11.97505-6.917913 23.398412-14.420242 34.277879-22.432179l26.423343 15.258682c69.959912 40.391637 159.408111 16.418162 199.799749-53.533959C994.813938 698.085085 970.848254 608.635327 900.893017 568.24369L900.893017 568.24369zM891.096666 731.474653c-20.198936 34.982294-64.923035 46.962019-99.900654 26.770875l-63.331869-36.567226 0 0 0 0-7.988562-4.611422c-18.134004 18.450366-39.024886 34.787489-62.516805 48.353705-23.49971 13.559983-48.091888 23.482568-73.129778 29.964118l0 9.222846 0 0 0 65.828489 0 7.301289c0 40.391637-32.742816 73.136012-73.136012 73.136012-40.386962 0-73.129778-32.742816-73.129778-73.136012l0-7.402588 0-65.72719 0 0 0-9.300768c-50.682014-13.090892-97.855981-39.682547-135.652816-78.232109l-7.983886 4.606747 0 0-63.331869 36.567226c-34.977618 20.191144-79.706394 8.206743-99.900654-26.770875-20.192702-34.977618-8.206743-79.701718 26.770875-99.899095l6.341291-3.657657 0 0 64.972905-37.516316c-14.487254-52.005129-13.929333-106.151555 0.073247-156.593569l-8.057133-4.650384 0 0-63.331869-36.567226c-34.982294-20.192702-46.963578-64.923035-26.770875-99.900654 20.192702-34.97606 64.923035-46.962019 99.900654-26.763083l6.324148 3.649866 0 0 64.996282 37.528784c18.132445-18.450366 39.024886-34.790606 62.516805-48.353705 23.493477-13.559983 48.085654-23.485685 73.129778-29.964118l0-9.229079L437.960093 153.739276l0-7.309082c0-40.385404 32.742816-73.129778 73.129778-73.129778 40.391637 0 73.129778 32.744375 73.129778 73.129778l0 7.404147 0 65.72719 0 9.307001c50.686689 13.086217 97.862215 39.684106 135.657491 78.232109l48.487732-27.997368 22.828023-13.176607c34.977618-20.192702 79.701718-8.212977 99.89442 26.763083 20.198936 34.982294 8.212977 79.706394-26.764641 99.900654l-30.822819 17.79738-32.50905 18.769847 0 0 0 0-7.983886 4.605189c14.488813 52.009805 13.929333 106.159347-0.077922 156.599803l64.979139 37.511641 0 0 6.414537 3.701294C899.303409 651.772936 911.289368 696.498594 891.096666 731.474653L891.096666 731.474653zM891.096666 731.474653M197.330785 324.240361c-1.932465 3.232203-3.824411 6.497135-5.649343 9.785442L197.330785 324.240361 197.330785 324.240361zM197.330785 324.240361M830.515443 690.133926l-5.655577 9.804144C826.793889 696.699632 828.685835 693.433143 830.515443 690.133926L830.515443 690.133926zM830.515443 690.133926M505.297151 146.430195l11.304921 0C512.835324 146.369416 509.067017 146.374091 505.297151 146.430195L505.297151 146.430195zM505.297151 146.430195M516.898176 877.740444l-11.31583 0C509.350653 877.796547 513.125193 877.796547 516.898176 877.740444L516.898176 877.740444zM516.898176 877.740444" fill="#272636" p-id="4948"></path></svg>');
        __publicField(this, "editSvg", '<svg t="1760920692801" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="3545" width="200" height="200"><path d="M1013.929675 128.26571a143.759824 143.759824 0 0 1 10.44409 53.858738 84.576649 84.576649 0 0 1-5.836403 30.308339 92.870485 92.870485 0 0 1-18.635533 29.284408 1314.726599 1314.726599 0 0 1-24.983901 24.574329c-7.372299 7.06512-13.82306 13.311095-19.249891 18.737926-6.143582 6.143582-12.082378 11.672806-17.406817 16.382886L720.266444 82.598415c9.317766-8.601015 20.478607-18.942712 33.277737-31.02509s23.448006-21.604931 31.946628-28.67005a102.085858 102.085858 0 0 1 68.193763-22.731255c11.263234 0.307179 22.116896 2.047861 32.560985 5.222045 10.546483 3.071791 19.659463 6.655547 27.441334 10.546483 16.280493 8.601015 34.301667 23.550399 54.063524 45.052936 19.864249 21.502538 35.120812 43.82422 46.076867 67.272226z m-907.20231 570.943576l32.560986-33.38013c17.099637-17.509209 38.397389-39.216533 64.098041-64.917186l84.986221-85.395793 94.303987-94.815953 250.350976-251.477299L850.817567 389.163169 600.46659 640.640468l-93.177663 94.815953c-31.02509 30.410732-58.978389 58.364031-83.859898 83.655111-24.779115 25.29108-45.360116 46.17926-61.743001 62.562146a504.797674 504.797674 0 0 1-55.804206 50.274981c-10.239304 7.884264-20.581 14.130239-31.537055 18.737926a507.152714 507.152714 0 0 1-47.715156 19.86425 1609.311367 1609.311367 0 0 1-131.063087 42.185931c-20.478607 5.426831-35.837563 8.908194-45.974474 10.546483-20.88818 2.35504-34.813633-0.819144-41.981145-9.42016-6.860333-8.601015-8.805801-22.93604-5.73401-43.312254a396.261054 396.261054 0 0 1 11.058448-47.305584c5.836403-20.683394 12.082378-42.185931 18.635532-64.40522 6.553154-22.219289 13.003916-42.697897 19.249891-61.435822 6.143582-18.635533 11.263234-31.537055 15.15417-38.602176 4.607687-10.853662 9.829732-20.785787 15.666135-29.796373a192.49891 192.49891 0 0 1 25.086294-29.796374z" fill="#FF9500" p-id="3546"></path></svg>');
        __publicField(this, "deleteSvg", '<svg t="1760921450746" class="jhs-icon icon" viewBox="0 0 1194 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4530" width="200" height="200"><path d="M761.086847 36.028779s309.754321-147.538628 424.952209 231.50509c2.047962 6.570546 71.337359 253.862013-220.838618 415.139055-12.970429 7.167869-267.515096 145.746661-370.339877 341.327076 0 0-90.963666-205.649563-393.379455-351.566888-6.399883-3.071944-304.549083-156.583796-163.751664-487.2444 3.669266-8.533177 163.666333-336.20717 466.423449-99.411511l24.575549 27.391498L387.931021 324.279495l237.648977 159.570408-109.139333 145.746661L625.579998 849.069874l-30.719437-205.820227 166.226286-169.81022-216.486698-168.103585L761.086847 36.028779z" fill="#F4382E" p-id="4531"></path></svg>');
        __publicField(this, "checkSvg", '<svg t="1760921633527" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="5603" width="200" height="200"><path d="M924.928 544A413.76 413.76 0 0 1 544 924.736v3.264h-64v-3.2A413.696 413.696 0 0 1 99.072 544H96v-64h3.072A413.696 413.696 0 0 1 480 99.2V96h64v3.2a413.76 413.76 0 0 1 380.928 380.8h3.072v64h-3.072z m-64-64A350.016 350.016 0 0 0 544 163.2V288h-64V163.2A350.016 350.016 0 0 0 163.072 480H288v64H163.072A350.016 350.016 0 0 0 480 860.8V736h64v124.8a350.016 350.016 0 0 0 316.928-316.8H736v-64h124.928zM512 544a32 32 0 1 1 32-32 32 32 0 0 1-32 32z" fill="#333333" p-id="5604"></path></svg>');
        __publicField(this, "actressSvg", '<svg t="1760926744637" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1948" width="200" height="200"><path d="M265.950168 668.467036V209.809493A209.809493 209.809493 0 0 1 475.759661 0h40.949536A209.809493 209.809493 0 0 1 726.564189 209.809493v440.435" p-id="1949"></path><path d="M916.558657 825.861124a193.463804 193.463804 0 0 0-137.442564-155.83573l-186.001889-45.795231-10.487631-124.293214H424.106373L412.231008 624.025416l-170.623063 44.44162a193.452429 193.452429 0 0 0-133.666108 154.698244L76.410695 1023.192384h871.189985z" fill="#FFE7D9" p-id="1950"></path><path d="M668.472724 265.682859c68.431223-29.187919 96.140409 100.349111 5.20969 151.774902z" fill="#FFCFB5" p-id="1951"></path><path d="M676.378259 334.421203c1.137487-99.814492-38.674561-172.158671-38.674561-172.15867l-59.740822 11.920865a493.805894 493.805894 0 0 1-80.761583 9.099896 493.669396 493.669396 0 0 1-80.761583-9.099896l-59.683948-11.88674s-39.812048 72.344179-38.776934 172.15867l-1.080613 92.05683c5.209691 56.271486 92.4777 121.381247 195.022161 119.163147 61.196805 0.034125 165.59537-51.573665 165.59537-119.197272z" fill="#FFE7D9" p-id="1952"></path><path d="M322.198905 274.703131c-68.419848-29.187919-96.140409 100.349111-5.209691 151.774902z" fill="#FFCFB5" p-id="1953"></path><path d="M297.390311 812.461526H742.034014a38.458438 38.458438 0 0 1 38.458438 38.458439V1020.325917H258.931873V850.90859a38.458438 38.458438 0 0 1 38.458438-38.447064z" fill="#FFD527" p-id="1954"></path><path d="M690.539973 92.284327c-20.645391 84.287793-275.613121 235.323328-424.589805 117.525166l104.955934-95.548915 139.399042-64.529643z" p-id="1955"></path><path d="M285.321573 383.708519h33.624119v177.118114h-33.624119zM675.855015 383.708519h33.624118v177.118114h-33.624118z" fill="#FFD527" p-id="1956"></path></svg>');
        __publicField(this, "newSvg", '<svg t="1760926857487" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="3954" width="200" height="200"><path d="M508.330667 733.994667c-11.008-7.338667-13.44-17.109333-7.338667-29.333334 28.117333-37.888 41.557333-98.986667 40.341333-183.317333v-165.013333c0-14.656 7.338667-23.210667 21.994667-25.664 37.888-1.216 82.496-5.504 133.845333-12.842667 13.44-2.432 21.376 3.072 23.829334 16.512 1.216 12.224-4.266667 19.562667-16.512 21.994667a1787.093333 1787.093333 0 0 1-113.664 11.008c-6.101333 0-9.173333 3.669333-9.173334 10.986666v84.330667h135.68c12.224 1.237333 18.944 7.957333 20.16 20.181333-1.216 10.986667-7.936 17.109333-20.16 18.346667h-36.672v223.658667c-1.216 12.202667-7.936 18.944-20.16 20.16-11.008-1.216-17.109333-7.957333-18.346666-20.16V501.162667h-60.48v18.346666c1.216 92.885333-13.44 161.92-44.010667 207.146667-6.101333 12.224-15.893333 14.677333-29.333333 7.338667z m-131.989334-282.325334c-1.237333 0-2.453333 0.618667-3.669333 1.834667h45.824a522.666667 522.666667 0 0 0 16.512-31.168c7.317333-12.224 12.224-20.778667 14.656-25.664 6.122667-11.008 15.274667-14.677333 27.52-11.008 9.770667 6.122667 12.202667 14.058667 7.317333 23.829333-4.906667 9.792-13.44 24.448-25.664 44.010667h49.493334c9.770667 1.216 15.274667 6.72 16.512 16.490667-1.237333 11.008-6.741333 17.109333-16.512 18.346666h-82.496a12.437333 12.437333 0 0 1 3.669333 9.173334v38.485333h69.653333c9.792 1.216 15.296 6.72 16.512 16.490667-1.216 11.008-6.72 17.130667-16.512 18.346666h-69.653333v108.16c0 34.218667-15.274667 51.946667-45.845333 53.162667h-16.490667a195.157333 195.157333 0 0 1-20.16 1.834667c-12.224 0-19.562667-6.72-22.016-20.16 1.237333-12.224 7.338667-18.944 18.346667-20.16 2.432 0 6.101333 0.597333 10.986666 1.834666h11.008c15.893333 0 23.829333-8.554667 23.829334-25.685333v-98.986667H314.026667c-11.008-1.216-17.109333-7.338667-18.346667-18.346666 1.237333-9.770667 7.338667-15.274667 18.346667-16.490667h75.157333V497.493333c0-3.669333 1.216-6.72 3.669333-9.173333h-89.813333c-11.029333-1.216-17.130667-7.317333-18.346667-18.325333 1.216-9.770667 7.317333-15.274667 18.346667-16.490667h56.810667c-3.669333-1.216-6.72-4.266667-9.173334-9.173333-1.216-1.216-3.050667-4.266667-5.482666-9.173334a758.336 758.336 0 0 0-14.677334-23.829333c-4.885333-9.770667-3.050667-17.706667 5.504-23.829333 11.008-3.669333 19.562667-1.216 25.664 7.338666 2.453333 2.432 6.122667 7.338667 11.008 14.656 6.101333 8.554667 9.770667 14.08 10.986667 16.512 4.906667 9.770667 2.453333 18.346667-7.317333 25.664z m-60.501333-71.509333c-9.792-1.216-15.274667-7.317333-16.512-18.346667 1.237333-9.749333 6.72-15.253333 16.512-16.490666h75.157333c-3.669333-12.202667-7.338667-21.973333-10.986666-29.333334-1.237333-12.202667 3.648-19.541333 14.656-21.973333 12.224-2.453333 21.397333 1.216 27.52 10.986667 0 1.216 0.597333 3.669333 1.813333 7.338666 4.906667 15.872 9.173333 26.88 12.842667 32.981334h60.48c11.008 1.237333 17.130667 6.741333 18.346666 16.512-1.216 11.008-7.338667 17.109333-18.346666 18.346666h-181.482667z m-14.677333 311.68c-8.533333-6.122667-10.986667-14.08-7.338667-23.829333a1659.648 1659.648 0 0 0 33.002667-66.005334c4.906667-9.792 12.224-12.842667 22.016-9.173333 9.770667 4.906667 13.44 12.224 10.986666 21.994667-3.669333 6.122667-9.173333 17.728-16.490666 34.837333-8.554667 15.893333-14.677333 27.52-18.346667 34.837333-4.885333 8.554667-12.821333 11.008-23.829333 7.338667z m201.664-25.664c-9.770667 4.885333-18.346667 2.432-25.664-7.338667a1138.56 1138.56 0 0 1-27.498667-44.010666c-4.885333-8.533333-3.050667-16.490667 5.504-23.829334 9.770667-3.669333 18.346667-1.216 25.664 7.338667l14.677333 21.994667c6.101333 9.770667 10.389333 17.109333 12.821334 21.994666 4.906667 8.554667 3.050667 16.512-5.504 23.850667z" fill="#333333" p-id="3955"></path><path d="M675.328 117.717333A425.429333 425.429333 0 0 0 512 85.333333C276.352 85.333333 85.333333 276.352 85.333333 512s191.018667 426.666667 426.666667 426.666667 426.666667-191.018667 426.666667-426.666667c0-56.746667-11.093333-112-32.384-163.328a21.333333 21.333333 0 0 0-39.402667 16.341333A382.762667 382.762667 0 0 1 896 512c0 212.074667-171.925333 384-384 384S128 724.074667 128 512 299.925333 128 512 128c51.114667 0 100.8 9.984 146.986667 29.12a21.333333 21.333333 0 0 0 16.341333-39.402667z" fill="#333333" p-id="3956"></path></svg>');
        __publicField(this, "refreshSvg", '<svg t="1760926993643" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="5942" width="200" height="200"><path d="M511.966722 0a511.966722 511.966722 0 1 0 179.828311 32.445891l-22.46254 59.964102A447.970882 447.970882 0 1 1 511.966722 63.99584a31.99792 31.99792 0 0 0 0-63.99584z" fill="#333333" p-id="5943"></path><path d="M649.2378 9.151405A30.909991 30.909991 0 0 1 671.316364 0h193.267438a31.99792 31.99792 0 0 1 31.357962 31.99792c0 17.662852-13.759106 31.99792-31.357962 31.99792H703.954243v160.629559a31.99792 31.99792 0 0 1-31.99792 31.357962 31.485953 31.485953 0 0 1-31.99792-31.357962V31.357962c0-8.511447 3.647763-16.318939 9.343392-21.950573z" fill="#333333" p-id="5944"></path></svg>');
        __publicField(this, "blacklistSvg", '<svg t="1761386375897" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1936" width="200" height="200"><path d="M513.199827 65.667605c-246.537999 0-446.399933 199.861934-446.399933 446.399933 0 246.553349 199.861934 446.399933 446.399933 446.399933 246.553349 0 446.399933-199.846584 446.399933-446.399933C959.599759 265.529539 759.753175 65.667605 513.199827 65.667605zM513.199827 894.697075c-211.320916 0-382.629537-171.322947-382.629537-382.628514 0-94.183056 34.029024-180.417069 90.461291-247.080352l165.389818 165.389818c4.320399 39.651069 26.816762 73.840752 58.981323 94.068446-72.189136 27.369348-123.517151 97.156784-123.517151 178.936345l337.541643 0 100.846826 100.846826C693.608709 860.664981 607.375719 894.697075 513.199827 894.697075zM805.362956 759.14175 697.264982 651.0448c-16.556071-58.332547-60.10082-105.306394-116.275213-126.601396 35.888372-22.570042 59.752896-62.511729 59.752896-108.032482 0-70.436212-57.108672-127.542838-127.542838-127.542838-48.218188 0-90.184999 26.765597-111.865787 66.245773L266.120498 219.900316c66.663282-56.432267 152.897296-90.461291 247.079328-90.461291 211.304544 0 382.628514 171.308621 382.628514 382.629537C895.82834 606.244454 861.796246 692.476421 805.362956 759.14175z" fill="#272636" p-id="1937"></path></svg>');
        __publicField(this, "removeSvg", '<svg t="1761958343616" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1939" width="200" height="200"><path d="M405.312 736a32 32 0 0 1-32-32V448a32 32 0 0 1 64 0v256a32 32 0 0 1-32 32zM650.688 448a32 32 0 0 0-64 0v256a32 32 0 1 0 64 0V448z" fill="#333333" p-id="1940"></path><path d="M514.816 53.312h-2.752c-21.504 0-39.808 0-55.04 1.408a116.672 116.672 0 0 0-45.568 12.352c-5.76 3.008-11.2 6.528-16.32 10.496a116.608 116.608 0 0 0-30.144 36.352c-7.552 13.248-15.168 29.888-24.128 49.536l-17.856 39.232H128a32 32 0 0 0 0 64h32V832A160 160 0 0 0 320 992h384a160 160 0 0 0 160-160V266.688h32a32 32 0 0 0 0-64h-190.912l-20.992-43.264c-9.152-18.944-16.896-35.008-24.576-47.744a116.608 116.608 0 0 0-30.208-35.072 117.376 117.376 0 0 0-16.064-10.112 116.608 116.608 0 0 0-44.736-11.84c-14.784-1.28-32.64-1.28-53.696-1.28zM800 266.688V832a96 96 0 0 1-96 96H320A96 96 0 0 1 224 832V266.688h576z m-166.016-64h-240.64l5.184-11.456c9.664-21.184 16.064-35.2 22.016-45.568a54.144 54.144 0 0 1 13.568-17.28 53.312 53.312 0 0 1 7.424-4.8 54.144 54.144 0 0 1 21.312-5.12c11.968-1.088 27.328-1.152 50.624-1.152 22.72 0 37.76 0 49.344 1.088 11.072 0.96 16.704 2.752 20.928 4.928 2.56 1.28 4.992 2.88 7.36 4.608 3.776 2.816 7.808 7.168 13.504 16.64 6.016 10.048 12.608 23.488 22.528 43.968l6.848 14.08z" fill="#333333" p-id="1941"></path></svg>');
        __publicField(this, "copySvg", '<svg t="1749017229420" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="9184" width="200" height="200"><path d="M512 74.666667C270.933333 74.666667 74.666667 270.933333 74.666667 512S270.933333 949.333333 512 949.333333 949.333333 753.066667 949.333333 512 753.066667 74.666667 512 74.666667z m0 810.666666c-204.8 0-373.333333-168.533333-373.333333-373.333333S307.2 138.666667 512 138.666667 885.333333 307.2 885.333333 512 716.8 885.333333 512 885.333333z" fill="#666666" p-id="9185"></path><path d="M512 512m-42.666667 0a42.666667 42.666667 0 1 0 85.333334 0 42.666667 42.666667 0 1 0-85.333334 0Z" fill="#666666" p-id="9186"></path><path d="M341.333333 512m-42.666666 0a42.666667 42.666667 0 1 0 85.333333 0 42.666667 42.666667 0 1 0-85.333333 0Z" fill="#666666" p-id="9187"></path><path d="M682.666667 512m-42.666667 0a42.666667 42.666667 0 1 0 85.333333 0 42.666667 42.666667 0 1 0-85.333333 0Z" fill="#666666" p-id="9188"></path></svg>');
        __publicField(this, "titleSvg", '<svg t="1747553289744" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="7507" width="200" height="200"><path d="M959.8 150.8c0-2.3-1.9-4.2-4.2-4.2H253.3c-2.3 0-4.2 1.9-4.2 4.2v115.9c0 2.3 1.9 4.2 4.2 4.2h702.3c2.3 0 4.2-1.9 4.2-4.2V150.8z" fill="" p-id="7508"></path><path d="M126.4 208.8m-62.2 0a62.2 62.2 0 1 0 124.4 0 62.2 62.2 0 1 0-124.4 0Z" fill="" p-id="7509"></path><path d="M851.5 453.7c0-2.1-1.8-3.9-3.9-3.9H252.9c-2.1 0-3.9 1.7-3.9 3.9v116.6c0 2.1 1.7 3.9 3.9 3.9h594.7c2.1 0 3.9-1.7 3.9-3.9V453.7z" fill="" p-id="7510"></path><path d="M126.4 512m-62.2 0a62.2 62.2 0 1 0 124.4 0 62.2 62.2 0 1 0-124.4 0Z" fill="" p-id="7511"></path><path d="M851.5 756.9c0-2.1-1.8-3.9-3.9-3.9H252.9c-2.1 0-3.9 1.8-3.9 3.9v116.6c0 2.1 1.7 3.9 3.9 3.9h594.7c2.1 0 3.9-1.7 3.9-3.9V756.9z" fill="" p-id="7512"></path><path d="M126.4 815.2m-62.2 0a62.2 62.2 0 1 0 124.4 0 62.2 62.2 0 1 0-124.4 0Z" fill="" p-id="7513"></path></svg>');
        __publicField(this, "carNumSvg", '<svg t="1747552574854" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="3539" width="200" height="200"><path d="M920.337035 447.804932c-6.067182-6.067182-10.918677-11.643178-16.985859-17.71036l48.536436-30.334889-42.469254-109.207238-121.340579 12.134365c-6.067182-6.067182-6.067182-12.134365-12.134365-18.201547-12.134365-12.134365-18.201547-24.267706-24.267706-30.334889-24.26873-36.402071-30.334889-42.469254-54.603619-42.469254H339.116511c-18.201547 0-24.267706 6.067182-54.603619 42.469254-6.067182 6.067182-12.134365 18.201547-24.267706 30.334889 0 0-6.067182 6.067182-12.134365 18.201547l-115.27442-12.134365-48.536436 109.207238 51.090608 24.378223c-6.067182 6.067182-30.334889 34.660404-30.334889 34.660405l-15.542998 22.280446-12.282744 17.018605c-6.067182 12.134365-5.064342 10.868535-5.064342 29.070082v224.480635c0 36.402071 18.201547 60.670801 54.603618 60.670801h115.273397c36.402071 0 54.603619-24.267706 54.603619-54.603619v-18.201547h424.693562v18.201547c0 30.334889 18.201547 54.603619 54.603618 54.603619h115.273397c36.402071 0 60.670801-24.267706 60.670801-60.670801V539.300786c0-42.469254 0.685615-46.662763-11.44875-64.863287-4.731768-6.744611-11.94403-16.196891-20.101827-26.632567z m-35.186383-78.381161l-30.334889 18.201547-12.134365-12.134365c-6.067182-8.899694-12.134365-12.134365-12.134365-18.201547l42.469254-6.067183 12.134365 18.201548z m-533.899776-97.072873h339.755054l78.871325 103.140055H272.378527l78.872349-103.140055zM175.305655 357.290429h36.402071c-6.067182 6.067182-6.067182 12.134365-12.134365 18.201547l-18.201547 6.067183-18.201547-12.134365 12.135388-12.134365z m667.375743 394.35765h-54.603619V678.843936H242.043638v72.804143H132.837424V527.167444c0-12.134365-0.041956-20.662599 1.216711-23.556508 1.258667-2.89391 9.955746-16.924461 21.193695-29.173437l35.722596-38.276768h639.576607l21.917172 20.938891c6.067182 6.067182 21.847587 21.366633 25.712615 28.732392 7.621585 9.996678 6.973832 10.999518 13.041014 23.133883v242.682182h-48.536436zM242.043638 533.234627h133.474944v60.670801H242.043638v-60.670801z m412.559197 0h133.474944v60.670801H654.602835v-60.670801z" p-id="3540"></path></svg>');
        __publicField(this, "downSvg", '<svg t="1747552626242" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="4551" width="200" height="200"><path d="M641.6 660l-8.64-64 32-4.32a211.2 211.2 0 0 0-26.72-420.32 215.36 215.36 0 0 0-213.12 192 94.56 94.56 0 0 0 0 11.52v41.28h-64V384v-7.04a153.12 153.12 0 0 1 0-19.52A279.84 279.84 0 0 1 636.16 108H640A275.2 275.2 0 0 1 673.28 656z" fill="#333333" p-id="4552"></path><path d="M490.4 446.24l-7.52-39.84a182.4 182.4 0 0 1 107.52-162.88l29.12-13.28L646.08 288l-29.12 13.28a117.92 117.92 0 0 0-70.08 101.28l6.24 30.4zM392.96 652.32h-78.72A202.24 202.24 0 0 1 256 256l30.72-9.12 18.24 61.28-30.72 9.12a138.24 138.24 0 0 0 39.68 270.72h78.72zM479.2 512h64v320h-64z" fill="#333333" p-id="4553"></path><path d="M510.4 908l-156.32-147.68 43.84-46.4 112.48 106.08 112.8-106.08 43.84 46.56-156.64 147.52z" fill="#333333" p-id="4554"></path></svg>');
        __publicField(this, "handleSvg", '<svg t="1749106236917" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="2628" width="200" height="200"><path d="M838 989.48a32 32 0 0 1-22.5-9.22L519.3 687.6 207.48 980.8a32 32 0 0 1-54-23.32V136.52A98.54 98.54 0 0 1 252 38.1h519.6A98.52 98.52 0 0 1 870 136.52v820.96a32 32 0 0 1-32 32zM252 102.1a34.46 34.46 0 0 0-34.42 34.42v746.96L498 619.84a32 32 0 0 1 44.42 0.56L806 880.88V136.52a34.46 34.46 0 0 0-34.4-34.42z" p-id="2629"></path><path d="M648 604.92a28 28 0 0 1-16.46-5.34l-112.84-82-112.84 82a28 28 0 0 1-43.08-31.32l43.1-132.64-112.84-82a28 28 0 0 1 16.46-50.66h139.48L492 170.34a28 28 0 0 1 53.26 0l43.1 132.64h139.48a28 28 0 0 1 16.46 50.66l-112.84 82 43.1 132.64A28 28 0 0 1 648 604.92z m-129.3-150a27.86 27.86 0 0 1 16.46 5.36l59.58 43.28-22.76-70a28 28 0 0 1 10.02-31.28l59.58-43.3H568a28 28 0 0 1-26.64-19.34l-22.76-70-22.76 70a28 28 0 0 1-26.62 19.34h-73.64l59.58 43.3a28 28 0 0 1 10.16 31.3l-22.76 70 59.58-43.28a28 28 0 0 1 16.46-5.32z" p-id="2630"></path></svg>');
        __publicField(this, "siteSvg", '<svg t="1749107903569" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="12439" width="200" height="200"><path d="M882.758621 133.674884C882.758621 59.84828 822.91034 0 749.083736 0 675.25715 0 615.40887 59.84828 615.40887 133.674884 615.40887 163.358402 625.152318 191.656395 642.813352 214.773283L670.872117 193.336726 648.314739 166.170836 253.911693 493.666092 276.469054 520.831982 302.371681 496.834595C277.256669 469.725608 241.995388 453.990153 204.295574 453.990153 130.46897 453.990153 70.62069 513.838433 70.62069 587.66502 70.62069 661.491624 130.46897 721.339904 204.295574 721.339904 255.555319 721.339904 301.619094 692.208675 324.036714 647.136344L276.646223 663.002394 706.082022 877.440106 721.856794 845.849335 690.37312 829.861888C680.932829 848.452414 675.940882 869.068818 675.940882 890.325116 675.940882 964.15172 735.789162 1024 809.615766 1024 883.442353 1024 943.290633 964.15172 943.290633 890.325116 943.290633 874.050807 940.36533 858.125365 934.723584 843.16446L868.645076 868.0826C871.294817 875.109252 872.669943 882.595452 872.669943 890.325116 872.669943 925.14899 844.439623 953.37931 809.615766 953.37931 774.791892 953.37931 746.561571 925.14899 746.561571 890.325116 746.561571 880.245089 748.902894 870.575616 753.340487 861.836782L769.436089 830.140063 737.631567 814.258564 308.195769 599.820853 276.554929 584.02108 260.805279 615.686903C250.212352 636.984797 228.494795 650.719214 204.295574 650.719214 169.4717 650.719214 141.241379 622.488894 141.241379 587.66502 141.241379 552.841163 169.4717 524.610842 204.295574 524.610842 222.12269 524.610842 238.680594 531.99985 250.566444 544.829369L273.29589 569.363385 299.026432 547.997855 693.429478 220.502616 719.514606 198.84265 698.930882 171.900169C690.596687 160.991373 686.029559 147.727007 686.029559 133.674884 686.029559 98.85101 714.25988 70.62069 749.083736 70.62069 783.90761 70.62069 812.137931 98.85101 812.137931 133.674884 812.137931 148.208022 807.249885 161.899255 798.379608 172.996785L853.543883 217.089695C872.331935 193.584128 882.758621 164.379366 882.758621 133.674884ZM749.083736 196.729062C729.149334 196.729062 710.818745 187.460449 698.930882 171.900169L642.813352 214.773283C667.922573 247.639305 706.904064 267.349751 749.083736 267.349751 790.225902 267.349751 828.357809 248.599782 853.543883 217.089695L798.379608 172.996785C786.455411 187.915034 768.530291 196.729062 749.083736 196.729062ZM337.970441 587.66502C337.970441 553.551854 325.093782 521.360666 302.371681 496.834595L250.566444 544.829369C261.309069 556.424898 267.349751 571.526356 267.349751 587.66502 267.349751 597.565263 265.091478 607.069184 260.805279 615.686903L324.036714 647.136344C333.156105 628.801148 337.970441 608.540036 337.970441 587.66502ZM809.615766 756.650249C758.753986 756.650249 712.986006 785.330865 690.37312 829.861888L753.340487 861.836782C764.027215 840.791658 785.603302 827.270938 809.615766 827.270938 836.08553 827.270938 859.461862 843.730308 868.645076 868.0826L934.723584 843.16446C915.252259 791.529949 865.714547 756.650249 809.615766 756.650249Z" fill="#389BFF" p-id="12440"></path></svg>');
        __publicField(this, "videoSvg", '<svg t="1749003664455" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="1952" width="200" height="200"><path d="M825.6 153.6H198.4C124.5 153.6 64 214.1 64 288v448c0 73.9 60.5 134.4 134.4 134.4h627.2c73.9 0 134.4-60.5 134.4-134.4V288c0-73.9-60.5-134.4-134.4-134.4z m-138.2 44.8l112 112H706l-112-112h93.4z m-156.8 0l112 112H526.7l-112-112h115.9z m-179.2 0l112 112H347.5l-112-112h115.9zM108.8 288c0-41.4 28.4-76.1 66.7-86.3l108.7 108.7H108.8V288z m806.4 448c0 49.4-40.2 89.6-89.6 89.6H198.4c-49.4 0-89.6-40.2-89.6-89.6V355.2h806.4V736z m0-425.6h-52.5l-112-112h74.9c49.4 0 89.6 40.2 89.6 89.6v22.4z" p-id="1953"></path><path d="M454 687.2l149.3-77.6c27.5-13.8 27.5-53 0-66.8L468 472.2c-31.2-15.6-68 7.1-68 42v139.6c0 27.8 29.2 45.8 54 33.4zM444.8 512l134.4 67.2-134.4 67.2V512z" p-id="1954"></path></svg>');
        __publicField(this, "screenSvg", '<svg t="1750691468062" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="2693" width="200" height="200"><path d="M288 160a64 64 0 0 0-64 64v576a64 64 0 0 0 64 64h448a64 64 0 0 0 64-64v-576a64 64 0 0 0-64-64h-448m0-64h448a128 128 0 0 1 128 128v576a128 128 0 0 1-128 128h-448a128 128 0 0 1-128-128v-576a128 128 0 0 1 128-128z" fill="#4078FD" p-id="2694"></path><path d="M416 352m-64 0a64 64 0 1 0 128 0 64 64 0 1 0-128 0Z" fill="#FE9C23" p-id="2695"></path><path d="M352 732.448a32 32 0 0 1-32-32v-160a32 32 0 0 1 44.224-29.568l130.112 53.632 153.952-169.984a32 32 0 0 1 55.712 21.472v284.448a32 32 0 0 1-32 32z m0-32h320z" fill="#4078FD" opacity=".2" p-id="2696"></path><path d="M672 416l-169.088 186.656-150.912-62.208v160h320V416m0-32a32 32 0 0 1 32 32v284.448a32 32 0 0 1-32 32h-320a32 32 0 0 1-32-32v-160a32 32 0 0 1 44.192-29.6l130.112 53.632 153.984-169.984a32 32 0 0 1 23.712-10.496z" fill="#4078FD" p-id="2697"></path></svg>');
        __publicField(this, "recoveryVideoSvg", '<svg t="1749003779161" class="jhs-icon icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg" p-id="8204" width="200" height="200"><path d="M938.666667 553.92V768c0 64.8-52.533333 117.333333-117.333334 117.333333H202.666667c-64.8 0-117.333333-52.533333-117.333334-117.333333V256c0-64.8 52.533333-117.333333 117.333334-117.333333h618.666666c64.8 0 117.333333 52.533333 117.333334 117.333333v297.92z m-64-74.624V256a53.333333 53.333333 0 0 0-53.333334-53.333333H202.666667a53.333333 53.333333 0 0 0-53.333334 53.333333v344.48A290.090667 290.090667 0 0 1 192 597.333333a286.88 286.88 0 0 1 183.296 65.845334C427.029333 528.384 556.906667 437.333333 704 437.333333c65.706667 0 126.997333 16.778667 170.666667 41.962667z m0 82.24c-5.333333-8.32-21.130667-21.653333-43.648-32.917333C796.768 511.488 753.045333 501.333333 704 501.333333c-121.770667 0-229.130667 76.266667-270.432 188.693334-2.730667 7.445333-7.402667 20.32-13.994667 38.581333-7.68 21.301333-34.453333 28.106667-51.370666 13.056-16.437333-14.634667-28.554667-25.066667-36.138667-31.146667A222.890667 222.890667 0 0 0 192 661.333333c-14.464 0-28.725333 1.365333-42.666667 4.053334V768a53.333333 53.333333 0 0 0 53.333334 53.333333h618.666666a53.333333 53.333333 0 0 0 53.333334-53.333333V561.525333zM320 480a96 96 0 1 1 0-192 96 96 0 0 1 0 192z m0-64a32 32 0 1 0 0-64 32 32 0 0 0 0 64z" fill="#000000" p-id="8205"></path></svg>');
    }
    getName() {
        throw new Error(`${this.constructor.name} 未显示getName()`);
    }
    getBean(name2) {
        return this.pluginManager.getBean(name2);
    }
    async initCss() {
        return "";
    }
    async handle() {}
    getPageInfo() {
        let carNum2, url, actress, actors, publishTime, currentHref2 = window.location.href;
        if (activeAdapter) {
            url = currentHref2.split("?")[0].split("#")[0];
            carNum2 = activeAdapter.detailCarNum(currentHref2);
            return { carNum: carNum2, url: url, actress: "", actors: "", publishTime: "" };
        }
        if (isJavDb) {
            carNum2 = $('a[title="複製番號"], a[title="复制番号"]').attr("data-clipboard-text");
            url = currentHref2.split("?")[0].split("#")[0];
            actress = $(".actor-female").map(((i, el) => $(el).text())).get().join(" ");
            actors = $(".value a:not(.actor-female)").map(((i, el) => $(el).text())).get().join(" ");
            publishTime = $('strong:contains("日期:")').parent(".panel-block").find(".value").text().trim();
        }
        if (isJavBus) {
            url = currentHref2.split("?")[0];
            carNum2 = url.split("/").filter(Boolean).pop().replace(/_\d{4}-\d{2}-\d{2}$/, "");
            actress = $('span[onmouseover*="star_"] a').map(((i, el) => $(el).text())).get().join(" ");
            actors = "";
            publishTime = $('span.header:contains("發行日期:")').parent("p").text().trim().replace("發行日期:", "").trim();
        }
        return {
            carNum: carNum2,
            url: url,
            actress: actress,
            actors: actors,
            publishTime: publishTime
        };
    }
    getActressId() {
        const match = currentHref.match(/\/actors\/([^/?]+)/);
        return match && match.length > 1 ? match[1] : null;
    }
    getActressPageInfo() {
        let currentHref2 = window.location.href;
        if (!currentHref2.includes("/actors/") && !currentHref2.includes("/star/")) throw new Error("接口调用错误, 非演员详情页");
        let nameList = [], $actor = isJavDb ? $(".actor-section-name") : $(".avatar-box .photo-info .pb10");
        $actor.length && $actor.text().trim().split(",").forEach((name2 => {
            nameList.push(name2.trim());
        }));
        let $sectionMeta = $(".section-meta:not(:contains('影片'))");
        $sectionMeta.length && $sectionMeta.text().trim().split(",").forEach((name2 => {
            nameList.push(name2.trim());
        }));
        let role = $(".section-meta:contains('男優')").length > 0 ? "actor" : "actress", movieType = "censored";
        nameList.some((n => n.includes("無碼"))) && (movieType = "uncensored");
        currentHref2.includes("uncensored") && (movieType = "uncensored");
        let blacklistUrl = null, starId = null;
        const urlObj = new URL(currentHref2);
        if (isJavDb) {
            starId = urlObj.pathname.split("/").filter((segment => "" !== segment.trim())).pop();
            const params = urlObj.searchParams;
            params.delete("sort_type");
            params.delete("page");
            blacklistUrl = urlObj.toString();
        } else if (isJavBus) {
            const splitStr = "/star/", parts = currentHref2.split(splitStr);
            if (parts.length < 2) throw new Error("提取演员url失败");
            const host = parts[0];
            starId = parts[1].split("/")[0];
            blacklistUrl = host + splitStr + starId;
        }
        return {
            starId: starId,
            name: nameList[0],
            allName: nameList,
            role: role,
            movieType: movieType,
            blacklistUrl: blacklistUrl
        };
    }
    getSelector(type) {
        if (activeAdapter && !type) return activeAdapter.selectors;
        const key = type || (isJavDb ? "javdb" : isJavBus ? "javbus" : null), selectors = {
            javdb: {
                boxSelector: ".movie-list",
                itemSelector: ".movie-list .item",
                coverImgSelector: ".cover img",
                requestDomItemSelector: ".movie-list .item",
                nextPageSelector: ".pagination-next"
            },
            javbus: {
                boxSelector: ".masonry",
                itemSelector: ".masonry .item:not(:has(.avatar-box))",
                coverImgSelector: ".masonry .movie-box .photo-frame img",
                requestDomItemSelector: "#waterfall .item",
                nextPageSelector: "#next"
            }
        };
        if (!key || !selectors[key]) throw new Error("类型错误: 无法确定选择器类型 (JavDb 或 JavBus)");
        return selectors[key];
    }
    parseMovieId(href) {
        return href.split("/").pop().split(/[?#]/)[0];
    }
    getBoxCarInfo($box2) {
        if (activeAdapter) {
            var href0 = window.location.href, carNew = activeAdapter.cardCarNum($box2, href0), $aNew = $box2.find("a").first();
            var urlNew = $aNew.attr("href") || href0;
            urlNew && !urlNew.includes("http") && (urlNew = window.location.origin + urlNew);
            if (!carNew) { clog.warn("番号提取为空(新站)，跳过该卡链接注入", $box2.get(0)); carNew = ""; }
            return { movieId: urlNew.split("/").pop().split(/[?#]/)[0], carNum: carNew, url: urlNew, aHref: urlNew, title: ($aNew.attr("title") || $box2.text() || "").trim().slice(0, 200), publishTime: "" };
        }
        var _a2, _b, _c;
        const $aLink = $box2.find("a");
        let carNum2, title, publishTime, url = $aLink.attr("href");
        url && !url.includes("http") && (url = window.location.origin + url);
        if ($box2.find(".score").length > 0) {
            const $videoTitle = $box2.find(".video-title");
            carNum2 = $videoTitle.find("strong").text().trim();
            publishTime = $box2.find(".meta").text().trim();
            title = (null == (_a2 = $aLink.attr("title")) ? void 0 : _a2.trim()) || $videoTitle.text().replace(carNum2 || "", "").trim();
            carNum2 = this._formatWesternCar(carNum2, publishTime);
        } else {
            const $imgEle = $box2.find("img");
            title = (null == (_b = $imgEle.attr("title")) ? void 0 : _b.trim()) || (null == (_c = $imgEle.attr("data-title")) ? void 0 : _c.trim()) || $box2.find("a.movie-box").attr("title");
            const dateElements = $box2.find("date").map(((i, el) => $(el).text().trim())).get(), isDate = s => /^\d{4}-\d{1,2}-\d{1,2}$/.test(s);
            publishTime = dateElements.find(isDate) || "";
            carNum2 = dateElements.find((i => !isDate(i))) || "";
        }
        if (!carNum2) carNum2 = jvExtractCarCode(title) || jvExtractCarCode($box2.text()) || "";
        if (!carNum2) {
            clog.warn("番号提取为空，跳过该卡链接注入", $box2.get(0));
            carNum2 = "";
        }
        return {
            movieId: url.split("/").pop().split(/[?#]/)[0],
            carNum: carNum2,
            url: url,
            aHref: url,
            title: title ?? "",
            publishTime: publishTime
        };
    }
    _formatWesternCar(carNum2, rawDate) {
        if (!carNum2 || !rawDate) return carNum2;
        if (!/^[a-zA-Z\s]+$/.test(carNum2)) return carNum2;
        const dateMatch = rawDate.match(/\d{2}(\d{2})-(\d{2})-(\d{2})/);
        if (dateMatch) {
            return `${carNum2.replace(/\s+/g, "")}.${dateMatch[1]}.${dateMatch[2]}.${dateMatch[3]}`;
        }
        return carNum2;
    }
    getBoxCarInfoList($boxList = null) {
        $boxList || ($boxList = $(this.getSelector().itemSelector));
        if (0 === $boxList.length) {
            clog.error("获取当前列表页所有item的番号信息失败!");
            return [];
        }
        const results = [];
        $boxList.each(((index, element) => {
            const $box2 = $(element);
            try {
                const carInfo = this.getBoxCarInfo($box2);
                results.push(carInfo);
            } catch (error) {
                clog.error("[getBoxCarInfoList] 提取单个 boxCar 信息失败:", error.message, "元素索引:", index);
            }
        }));
        return results;
    }
    checkDuplicateCarNumbers(currentList, newList) {
        if (!isJavDb) return !1;
        if (!currentList || 0 === currentList.length || !newList || 0 === newList.length) return !1;
        const currentCarNums = new Set(currentList.map((item => jvCarCodeKey(item.carNum))).filter((n => n)));
        if (0 === currentCarNums.size) return !1;
        let consecutiveDuplicates = 0;
        for (let i = 0; i < newList.length; i++) {
            const newCarNum = newList[i] ? jvCarCodeKey(newList[i].carNum) : null;
            if (newCarNum && currentCarNums.has(newCarNum)) {
                consecutiveDuplicates++;
                if (consecutiveDuplicates >= 2) {
                    clog.warn("警告: 检测到连续番号信息重复, 该类别可能已被限制页码。");
                    return !0;
                }
            } else consecutiveDuplicates = 0;
        }
        return !1;
    }
}

class DetailPagePlugin extends BasePlugin {
    getName() {
        return "DetailPagePlugin";
    }
    constructor() {
        super();
    }
    handle() {
        window.isDetailPage && $(".video-meta-panel a").each((function() {
            const href = $(this).attr("href");
            href && (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")) && $(this).attr("target", "_blank");
        }));
    }
}

const selectDefaultQuality = (dmmVideoQualityList, intendedDefault) => {
    if (!dmmVideoQualityList || 0 === dmmVideoQualityList.length) return null;
    const availableSet = new Set(dmmVideoQualityList);
    if (availableSet.has(intendedDefault)) return intendedDefault;
    const priorityOrder = qualityOptions.map((option => option.quality)).reverse();
    for (const quality of priorityOrder) if (availableSet.has(quality)) return quality;
    return dmmVideoQualityList[0];
}, CACHE_KEY = "jhs_dmm_video";

class DmmVideoFetcher {
    constructor(carNum2, showErrorMessages = !0) {
        this.carNum = carNum2;
        this.showErrorMessages = showErrorMessages;
    }
    _checkCache() {
        const cachedData = localStorage.getItem(CACHE_KEY) ? JSON.parse(localStorage.getItem(CACHE_KEY)) : {};
        if (cachedData[this.carNum]) {
            clog.debug("缓存中存在预览视频信息", cachedData[this.carNum]);
            return cachedData[this.carNum];
        }
        return null;
    }
    _updateCache(videoMap) {
        const cachedData = localStorage.getItem(CACHE_KEY) ? JSON.parse(localStorage.getItem(CACHE_KEY)) : {};
        cachedData[this.carNum] = videoMap;
        clog.debug("成功解析出预览视频并已缓存:", videoMap);
        localStorage.setItem(CACHE_KEY, JSON.stringify(cachedData));
    }
    async _searchContentIds() {
        const carNum2 = this.carNum, carNumNoHyphen = carNum2.replace(/-/g, ""), keywordAttempts = [ {
            keyword: carNum2.replace("-", "00"),
            name: "00-替换关键词"
        }, {
            keyword: carNum2,
            name: "原始番号关键词"
        }, {
            keyword: carNumNoHyphen,
            name: "无连字符关键词"
        } ], carNumLower = carNum2.toLowerCase();
        for (const attempt of keywordAttempts) {
            const {keyword: keyword, name: name2} = attempt, currentTempCarNumLower = keyword.toLowerCase(), apiUrl2 = `https://api.dmm.com/affiliate/v3/ItemList?${new URLSearchParams({
                api_id: "UrwskPfkqQ0DuVry2gYL",
                affiliate_id: "10278-996",
                output: "json",
                site: "FANZA",
                sort: "match",
                keyword: keyword
            }).toString()}`;
            let response;
            try {
                response = await gmHttp.get(apiUrl2);
            } catch (e) {
                clog.error(`API 请求失败，跳过 ${name2}:`, e);
                continue;
            }
            if (!response || !response.result || !response.result.result_count) {
                clog.debug(`使用 ${name2} (${keyword}) 进行 API 搜索 返回无结果，尝试下一个关键词。`);
                continue;
            }
            const newItems = [];
            for (const item of response.result.items) {
                if (newItems.length >= 2) break;
                const contentId = item.content_id || "", makerProduct = item.maker_product || "";
                if (contentId.includes(currentTempCarNumLower.replace("-", "")) || carNumLower === makerProduct.toLowerCase() || contentId.includes(carNumNoHyphen.toLowerCase())) {
                    newItems.push({
                        serviceCode: item.service_code,
                        floorCode: item.floor_code,
                        contentId: contentId,
                        pageUrl: item.URL
                    });
                    clog.debug(`[${name2}] cid|makerProduct 匹配成功:`, contentId, makerProduct);
                }
            }
            if (newItems.length > 0) {
                clog.debug(`--- 成功通过 ${name2} 找到 Content IDs ---`);
                const $btn2 = $("#fanzaBtn");
                let url = `https://www.dmm.co.jp/search/=/searchstr=${keyword}`, type = "single";
                if (newItems.length > 1) {
                    $btn2.attr("href", url);
                    $btn2.append('<span class="site-tag" style="top:-15px">多结果</span>');
                    $btn2.css("backgroundColor", "#7bc73b");
                    type = "multiple";
                } else {
                    url = newItems[0].pageUrl;
                    $btn2.attr("href", url);
                    $btn2.css("backgroundColor", "#7bc73b");
                }
                const dmmCacheKey = "jhs_other_site_dmm", dmmCacheData = localStorage.getItem(dmmCacheKey) ? JSON.parse(localStorage.getItem(dmmCacheKey)) : {};
                dmmCacheData[this.carNum] = {
                    type: type,
                    url: url
                };
                localStorage.setItem(dmmCacheKey, JSON.stringify(dmmCacheData));
                return newItems;
            }
            clog.debug(`[${name2}] API 返回结果数 ${response.result.result_count}，但无精确匹配的 Content ID。`);
        }
        clog.warn("所有关键词尝试均未找到匹配的Content ID, 解析Dmm视频失败");
        const $btn = $("#fanzaBtn");
        $btn.attr("href", `https://www.dmm.co.jp/search/=/searchstr=${this.carNum}`);
        $btn.attr("title", "未查询到, 点击前往搜索页");
        $btn.css("backgroundColor", "#de3333");
        return null;
    }
    async _extractTrailerLinks({contentId: contentId, serviceCode: serviceCode, floorCode: floorCode}) {
        const trailerPageUrl = `https://www.dmm.co.jp/service/digitalapi/-/html5_player/=/cid=${contentId}/mtype=AhRVShI_/service=${serviceCode}/floor=${floorCode}/mode=/`, htmlContent = await gmHttp.get(trailerPageUrl, null, {
            "accept-language": "ja-JP,ja;q=0.9",
            Cookie: "age_check_done=1"
        });
        if ("string" != typeof htmlContent) {
            clog.error(htmlContent);
            throw new Error("解析播放页内容失败, 非文本内容");
        }
        if (htmlContent.includes("このサービスはお住まいの地域からは")) throw new Error("节点不可用，请将DMM域名分流到日本ip");
        const match = htmlContent.match(/const\s+args\s+=\s+(.*);/);
        if (!match) throw new Error("未在脚本中找到 const args = ... 变量");
        let bitrates;
        try {
            ({bitrates: bitrates} = JSON.parse(match[1]));
        } catch (e) {
            throw new Error(`解析播放器脚本 JSON 失败: ${e.message}`);
        }
        const finalQualityMap = {}, qualityKeys = qualityOptions.map((o => o.quality)).join("|"), qualityNameRegex = new RegExp(`(${qualityKeys})\\.mp4$`);
        if (!Array.isArray(bitrates)) {
            clog.error("解析画质链接失败: bitrates 字段不是一个数组或不存在");
            throw new Error("解析画质链接失败: bitrates 字段不是一个数组或不存在");
        }
        clog.debug("原始数据返回:", bitrates);
        for (const item of bitrates) {
            const url = null == item ? void 0 : item.src;
            if (!url || "string" != typeof url || !url.endsWith(".mp4")) continue;
            const qualityMatch = url.match(qualityNameRegex);
            let qualityKey = "";
            qualityMatch && qualityMatch[1] && (qualityKey = qualityMatch[1]);
            qualityKey && !finalQualityMap[qualityKey] && (finalQualityMap[qualityKey] = url);
        }
        if (0 === Object.keys(finalQualityMap).length) throw new Error("未找到匹配要求的预览画质视频");
        return finalQualityMap;
    }
    async fetchVideo() {
        const cachedResult = this._checkCache();
        if (cachedResult) return cachedResult;
        let contentItems;
        try {
            const testCarNum = this.carNum.toLowerCase();
            if (testCarNum.startsWith("heyzo") || /^(n\d+|\d+(-\d+)*)$/.test(testCarNum) || /^n\d+$/.test(testCarNum)) throw new Error("无码番号类型, 取消dmm解析");
            if (this.carNum.includes("VR-")) throw new Error("VR类型, 取消dmm解析");
            contentItems = await this._searchContentIds();
        } catch (e) {
            clog.error("DMM API 搜索失败:", e);
            const $btn = $("#fanzaBtn");
            $btn.attr("href", `https://www.dmm.co.jp/search/=/searchstr=${this.carNum}`);
            $btn.attr("title", "未查询到, 点击前往搜索页");
            $btn.css("backgroundColor", "#de3333");
            return null;
        }
        if (!contentItems || 0 === contentItems.length) return null;
        try {
            const finalVideoMap = await Promise.any(contentItems.map((item => this._extractTrailerLinks(item))));
            this._updateCache(finalVideoMap);
            return finalVideoMap;
        } catch (error) {
            const errors = error.errors || [ error ];
            if (errors.some((err => err.message.includes("节点不可用")))) this.showErrorMessages && show.error("节点不可用，请将DMM域名分流到日本ip"); else {
                const displayError = errors[0].message || errors[0];
                clog.error(`解析失败: ${displayError}`, errors);
                this.showErrorMessages && show.error(`解析失败: ${displayError}`);
            }
            const $btn = $("#fanzaBtn");
            $btn.attr("href", `https://www.dmm.co.jp/search/=/searchstr=${this.carNum}`);
            $btn.attr("title", "未查询到, 点击前往搜索页");
            $btn.css("backgroundColor", "#de3333");
            return null;
        }
    }
}

const getDmmVideo = async (carNum2, showErrorMessages = !0) => new DmmVideoFetcher(carNum2, showErrorMessages).fetchVideo();

class PreviewVideoPlugin extends BasePlugin {
    getName() {
        return "PreviewVideoPlugin";
    }
    async initCss() {
        return "\n            .video-control-btn {\n                min-width:120px;\n                padding: 7px 12px;\n                font-size: 12px;\n                background: rgba(0,0,0,0.7);\n                color: white;\n                border: none;\n                border-radius: 4px;\n                cursor: pointer;\n            }\n            .video-control-btn.active {\n                background-color: #1890ff;\n                color: white;\n                font-weight: bold;\n                border: 2px solid #096dd9;\n            }\n            \n            #preview-video-box.fancybox__content {\n                width: 85% !important;\n            }\n            \n            .fancybox__container{\n                z-index: 99999999!important\n            }\n        ";
    }
    async handle() {
        if (!isDetailPage) return;
        $("#preview-video-box video").attr("id", "preview-video");
        let settingObj = jvApplyHotkeyDefaults(await storageManager.getSetting());
        this.filterHotKey = settingObj.filterHotKey;
        this.favoriteHotKey = settingObj.favoriteHotKey;
        this.speedVideoHotKey = settingObj.speedVideoHotKey;
        const $previewVideo = $("#preview-video");
        $previewVideo.removeAttr("width height").css({
            width: "",
            height: ""
        });
        let $preview = $(".preview-video-container");
        $preview.on("click", (event => {
            utils.loopDetector((() => $(".fancybox__content #preview-video").length > 0), (() => {
                this.handleVideo().then();
            }));
        }));
        if (!$previewVideo.attr("src") && $previewVideo.attr("data-url")) {
            const url = $previewVideo.attr("data-url");
            $previewVideo.attr("back-data-url", url);
            $previewVideo.removeAttr("data-url");
        }
        await storageManager.getSetting("enableLoadPreviewVideo", YES) !== YES || currentHref.includes("autoPlay=1") || this.initDmm().then();
        let href = window.location.href;
        (href.includes("gallery-1") || href.includes("gallery-2")) && utils.loopDetector((() => $(".fancybox__content #preview-video").length > 0), (() => {
            $(".fancybox__content #preview-video").length > 0 && this.handleVideo().then();
        }));
        href.includes("autoPlay=1") && $preview.length > 0 && $preview[0].click();
    }
    async initDmm() {
        try {
            const dmmVideoMap = await getDmmVideo(this.getPageInfo().carNum, !1), $previewVideoEL = $("#preview-video");
            if (!dmmVideoMap) {
                $previewVideoEL.attr("data-url", $previewVideoEL.attr("back-data-url"));
                return;
            }
            let settingDefaultVideoQuality = await storageManager.getSetting("videoQuality");
            clog.debug("解析其它画质预览视频", "设置-期望画质", settingDefaultVideoQuality);
            const defaultVideoUrl = dmmVideoMap[selectDefaultQuality(Object.keys(dmmVideoMap), settingDefaultVideoQuality)];
            clog.log("切换其它画质预览视频: ", defaultVideoUrl);
            const videoEl = $previewVideoEL.length ? $previewVideoEL[0] : null, isVideoElementHidden = !videoEl || utils.isHidden($previewVideoEL);
            if ($previewVideoEL.length) {
                if (videoEl) {
                    const currentTime = videoEl.currentTime;
                    $previewVideoEL.attr("src", defaultVideoUrl);
                    if (!isVideoElementHidden) {
                        clog.debug("播放器已手动打开, 变更进度条");
                        videoEl.currentTime = currentTime;
                        videoEl.play();
                    }
                }
            } else {
                clog.debug("JavDB没有视频播放元素, 开始创建...");
                const videoCoverSrc = $(".column-video-cover img").attr("src");
                $(".preview-images").prepend(`\n                    <a class="preview-video-container" data-fancybox="gallery" href="#preview-video-box">\n                        <span>預告片</span>\n                        <img src="${videoCoverSrc}" class="video-cover" style="width: 150px; height: auto;" alt="">\n                    </a>\n                `);
                $("#preview-video").length || $(".preview-video-container").after('\n                        <video id="preview-video" playsinline controls muted preload="auto" loop style="display:none"> </video>\n                    ');
                $(".preview-video-container").on("click", (event => {
                    utils.loopDetector((() => $(".fancybox__content #preview-video").length > 0), (async () => {
                        await this.handleVideo();
                    }));
                }));
            }
        } catch (error) {
            clog.error("预加载dmm失败:", error);
        }
    }
    async handleVideo() {
        if (await storageManager.getSetting("enableLoadPreviewVideo", YES) === NO) return;
        const $videoEl = $("#preview-video");
        if (!$videoEl.length) return;
        if ($("#video-bottom-toolbar").length) return;
        const $videoContainer = $videoEl.parent();
        $videoContainer.css("position", "relative");
        const videoEl = $videoEl[0], jhs_videoMuted = localStorage.getItem("jhs_videoMuted");
        jhs_videoMuted && (videoEl.muted = "yes" === jhs_videoMuted);
        videoEl.addEventListener("volumechange", (function() {
            localStorage.setItem("jhs_videoMuted", videoEl.muted ? "yes" : "no");
        }));
        videoEl.play();
        let carNum2 = this.getPageInfo().carNum;
        const dmmVideoMap = await getDmmVideo(carNum2);
        let $bottomToolbar = $("<div></div>").attr("id", "video-bottom-toolbar").css({
            display: "flex",
            gap: "5px",
            "align-items": "center",
            "flex-wrap": "wrap",
            margin: "20px 0"
        }), $qualityButtonGroup = $("<div></div>").css({
            display: "flex",
            gap: "5px",
            "align-items": "center"
        }), defaultVideoQuality = null;
        if (dmmVideoMap) {
            let storedQuality = await storageManager.getSetting("videoQuality");
            defaultVideoQuality = selectDefaultQuality(Object.keys(dmmVideoMap), storedQuality);
            let defaultVideoUrl = dmmVideoMap[defaultVideoQuality];
            if ($videoEl.attr("src") !== defaultVideoUrl) {
                $videoEl.attr("src", defaultVideoUrl);
                videoEl.load();
                videoEl.play();
            }
            qualityOptions.forEach((option => {
                let dmmVideoUrl = dmmVideoMap[option.quality];
                if (dmmVideoUrl) {
                    const isActive = defaultVideoQuality === option.quality;
                    let qualityButton = $(`\n                    <button class="video-control-btn${isActive ? " active" : ""}" \n                            id="${option.id}" \n                            data-quality="${option.quality}"\n                            data-video-src="${dmmVideoUrl}"\n                            style="min-width: 40px; border: 1px solid #ccc; background-color: ${isActive ? "#007bff" : "#fff"}; color: ${isActive ? "white" : "black"};">\n                        ${option.text}\n                    </button>\n                `);
                    $qualityButtonGroup.append(qualityButton);
                }
            }));
        }
        $bottomToolbar.append($qualityButtonGroup);
        let $functionButtonGroup = $("<div></div>").css({
            display: "flex",
            gap: "5px",
            "align-items": "center",
            "margin-left": "auto"
        }), filterButton = $(`<button class="menu-btn" id="video-filterBtn" style="min-width: 120px; background-color:#de3333;">屏蔽 ${this.filterHotKey ? "(" + this.filterHotKey + ")" : ""}</button>`);
        $functionButtonGroup.append(filterButton);
        let favoriteButton = $(`<button class="menu-btn" id="video-favoriteBtn" style="min-width: 120px; background-color:#25b1dc;">收藏 ${this.favoriteHotKey ? "(" + this.favoriteHotKey + ")" : ""}</button>`);
        $functionButtonGroup.append(favoriteButton);
        let speedButton = $(`<button class="menu-btn" id="speed-btn" style="min-width: 120px; background-color:#76b45d;">快进 ${this.speedVideoHotKey ? "(" + this.speedVideoHotKey + ")" : ""}</button>`);
        $functionButtonGroup.append(speedButton);
        $bottomToolbar.append($functionButtonGroup);
        $videoContainer.append($bottomToolbar);
        $bottomToolbar.on("click", ".video-control-btn", (async e => {
            const $button = $(e.currentTarget), videoSrc = $button.data("video-src");
            if (!$button.hasClass("active")) try {
                const currentTime = videoEl.currentTime;
                $videoEl.attr("src", videoSrc);
                videoEl.load();
                videoEl.currentTime = currentTime;
                await videoEl.play();
                $bottomToolbar.find(".video-control-btn").removeClass("active").css({
                    "background-color": "#fff",
                    color: "black"
                });
                $button.addClass("active").css({
                    "background-color": "#007bff",
                    color: "white"
                });
            } catch (error) {
                console.error("切换画质失败:", error);
            }
        }));
        $("#speed-btn").on("click", (() => {
            this.getBean("DetailPageButtonPlugin").speedVideo();
        }));
        utils.rightClick(document.body, "#speed-btn", (event => {
            this.getBean("DetailPageButtonPlugin").filterOne(event);
        }));
        $("#video-filterBtn").on("click", (event => {
            this.getBean("DetailPageButtonPlugin").filterOne(event);
        }));
        $("#video-favoriteBtn").on("click", (event => {
            this.getBean("DetailPageButtonPlugin").favoriteOne(event);
        }));
    }
}

const _HotkeyManager = class _HotkeyManager {
    constructor() {
        if (new.target === _HotkeyManager) throw new Error("HotkeyManager cannot be instantiated.");
    }
    /* 批次 2-1（058 #5）：键位不敲死 —— 非法键位不再 throw 中断启动。
       旧行为：用户存了格式不合法的旧值（如输入法转换残留）会在注册时抛错，整段初始化中断。
       新行为：跳过该键并 clog.warn，其余键照常注册。 */
    static registerHotkey(hotkeyString, callback, keyupCallback = null) {
        if (Array.isArray(hotkeyString)) {
            let id_list = [];
            hotkeyString.forEach((hotkey => {
                if (!this.isHotkeyFormat(hotkey)) {
                    try { clog.warn("跳过非法快捷键格式: " + hotkeyString); } catch (e) {}
                    return;
                }
                let id = this.recordHotkey(hotkey, callback, keyupCallback);
                id_list.push(id);
            }));
            return id_list;
        }
        if (!this.isHotkeyFormat(hotkeyString)) {
            try { clog.warn("跳过非法快捷键格式: " + hotkeyString); } catch (e) {}
            return null;
        }
        return this.recordHotkey(hotkeyString, callback, keyupCallback);
    }
    static recordHotkey(hotkeyString, callback, keyupCallback) {
        let id = Math.random().toString(36).substr(2);
        this.registerHotKeyMap.set(id, {
            hotkeyString: hotkeyString,
            callback: callback,
            keyupCallback: keyupCallback
        });
        return id;
    }
    static unregisterHotkey(id) {
        this.registerHotKeyMap.has(id) && this.registerHotKeyMap.delete(id);
    }
    /* 批次 2-1（058 #5）：修饰键集合补 meta/cmd，与 parseHotkey 产出的 "Cmd+X" 对齐。
       旧缺陷：parseHotkey 会产出 Cmd+xxx，而 isHotkeyFormat 只认 ctrl/shift/alt，
       导致录了 Cmd 组合会存下来却永远不触发。 */
    static isHotkeyFormat(hotkeyString) {
        return hotkeyString.toLowerCase().split("+").map((k => k.trim())).every((k => [ "ctrl", "shift", "alt", "meta", "cmd" ].includes(k) || 1 === k.length));
    }
    static judgeHotkey(hotkeyString, event) {
        const keyList = hotkeyString.toLowerCase().split("+").map((k => k.trim())), ctrl = keyList.includes("ctrl"), shift = keyList.includes("shift"), alt = keyList.includes("alt"), meta = keyList.includes("meta") || keyList.includes("cmd"), key = keyList.find((k => "ctrl" !== k && "shift" !== k && "alt" !== k && "meta" !== k && "cmd" !== k)), shiftOk = event.shiftKey === shift, altOk = event.altKey === alt, keyOk = event.key.toLowerCase() === key;
        /* Mac：ctrl 与 cmd 都映射到 Command（沿用旧行为），并额外支持显式 meta/cmd。
           非 Mac：ctrl 与 meta 各自独立匹配，从而 Win 键组合也能用。 */
        if (this.isMac) return event.metaKey === (ctrl || meta) && shiftOk && altOk && keyOk;
        return event.ctrlKey === ctrl && event.metaKey === meta && shiftOk && altOk && keyOk;
    }
};

__publicField(_HotkeyManager, "isMac", 0 === navigator.platform.indexOf("Mac"));

__publicField(_HotkeyManager, "registerHotKeyMap", new Map);

__publicField(_HotkeyManager, "handleKeydown", (event => {
    for (const [id, data] of _HotkeyManager.registerHotKeyMap) {
        let hotkeyString = data.hotkeyString, callback = data.callback;
        _HotkeyManager.judgeHotkey(hotkeyString, event) && callback(event);
    }
}));

__publicField(_HotkeyManager, "handleKeyup", (event => {
    for (const [id, data] of _HotkeyManager.registerHotKeyMap) {
        let hotkeyString = data.hotkeyString, keyupCallback = data.keyupCallback;
        keyupCallback && (_HotkeyManager.judgeHotkey(hotkeyString, event) && keyupCallback(event));
    }
}));

let HotkeyManager = _HotkeyManager;

document.addEventListener("keydown", (event => {
    HotkeyManager.handleKeydown(event);
}));

document.addEventListener("keyup", (event => {
    HotkeyManager.handleKeyup(event);
}));

class JavTrailersPlugin extends BasePlugin {
    getName() {
        return "JavTrailersPlugin";
    }
    constructor() {
        super();
        this.hasBand = !1;
    }
    handle() {
        let href = window.location.href;
        if (!href.includes("handle=1")) return;
        if ($("h1:contains('Page not found')").length) {
            console.log("番号无法匹配, 跳搜索");
            let keyword = href.split("?")[0].split("video/")[1].toLowerCase().replace("00", "-");
            window.location.href = "/search/" + encodeURIComponent(keyword) + window.location.search;
            return;
        }
        let findList = $(".videos-list .video-link").toArray();
        if (findList.length) {
            const keyword = href.split("?")[0].split("search/")[1].toLowerCase(), matchedLink = findList.find((el => $(el).find(".vid-title").text().toLowerCase().includes(keyword)));
            if (matchedLink) {
                window.location.href = $(matchedLink).attr("href") + window.location.search;
                return;
            }
        }
        this.handlePlayJavTrailers();
        $("#videoPlayerContainer").on("click", (() => {
            this.handlePlayJavTrailers();
        }));
        window.addEventListener("message", (event => {
            let videoEl = document.getElementById("vjs_video_3_html5_api");
            videoEl && (videoEl.currentTime += 5);
        }));
        const urlParams = new URLSearchParams(window.location.search), filterHotKey = urlParams.get("filterHotKey"), favoriteHotKey = urlParams.get("favoriteHotKey"), speedVideoHotKey = urlParams.get("speedVideoHotKey");
        filterHotKey && HotkeyManager.registerHotkey(filterHotKey, (() => window.parent.postMessage(filterHotKey, "*")));
        favoriteHotKey && HotkeyManager.registerHotkey(favoriteHotKey, (() => window.parent.postMessage(favoriteHotKey, "*")));
        speedVideoHotKey && HotkeyManager.registerHotkey(speedVideoHotKey, (() => {
            const videoEl = document.getElementById("vjs_video_3_html5_api");
            videoEl && (videoEl.currentTime += 5);
        }));
    }
    handlePlayJavTrailers() {
        if (!this.hasBand) {
            utils.loopDetector((() => 0 !== $("#vjs_video_3_html5_api").length), (() => {
                setTimeout((() => {
                    this.hasBand = !0;
                    let videoEl = document.getElementById("vjs_video_3_html5_api");
                    console.log(videoEl);
                    videoEl.play();
                    videoEl.currentTime = 5;
                    videoEl.addEventListener("timeupdate", (function() {
                        videoEl.currentTime >= 14 && videoEl.currentTime < 16 && (videoEl.currentTime += 2);
                    }));
                    $("#vjs_video_3_html5_api").css({
                        position: "fixed",
                        width: "100vw",
                        height: "100vh",
                        objectFit: "cover",
                        zIndex: "999999999"
                    });
                    $(".vjs-control-bar").css({
                        position: "fixed",
                        bottom: "20px",
                        zIndex: "999999999"
                    });
                }), 100);
            }));
            utils.loopDetector((() => $("#vjs_video_3 canvas").length > 0), (() => {
                0 !== $("#vjs_video_3 canvas").length && $("#vjs_video_3 canvas").css({
                    position: "fixed",
                    width: "100vw",
                    height: "100vh",
                    objectFit: "cover",
                    top: "0",
                    right: "0",
                    zIndex: "999999998"
                });
            }));
        }
    }
}

class SubTitleCatPlugin extends BasePlugin {
    getName() {
        return "SubTitleCatPlugin";
    }
    handle() {
        $(".t-banner-inner").hide();
        $("#navbar").hide();
        let keyword = (new URLSearchParams(window.location.search).get("search") || "").toLowerCase(), findList = $(".sub-table tr td a").toArray(), visibleCount = 0;
        /* F-11：本地过滤不能只用裸 includes。服务端按 search 参数做模糊匹配，会带回同类别的别的片
           （实测搜 300MIUM-689 返回 120 行，里面是 300MIUM-223 / MIUM-571 等）。这里把关键词展开成
           归一 key + 各书写变体，命中任意一个才算；同时保留原始 includes 以兼容非番号类关键词。 */
        let _keys = [], _vars = [];
        try {
            const _k = (typeof jvCarCodeKey === "function") ? jvCarCodeKey(keyword) : "";
            if (_k) _keys.push(String(_k).toLowerCase());
            const _v = (typeof jvCarCodeVariants === "function") ? jvCarCodeVariants(keyword) : [];
            _vars = (_v || []).map((x => String(x == null ? "" : x).toLowerCase())).filter((x => !!x));
        } catch (e) { _keys = []; _vars = []; }
        findList.forEach((el => {
            let item = $(el);
            const _txt = item.text().toLowerCase();
            let _hit = _txt.includes(keyword);
            if (!_hit && _vars.length) _hit = _vars.some((v => _txt.includes(v)));
            if (!_hit && _keys.length) {
                try {
                    const _tk = (typeof jvCarCodeKey === "function") ? String(jvCarCodeKey(_txt) || "").toLowerCase() : "";
                    if (_tk && _keys.indexOf(_tk) >= 0) _hit = true;
                } catch (e) { _hit = false; }
            }
            _hit ? visibleCount++ : item.parent().parent().hide();
        }));
        0 === visibleCount && show.error("该番号无字幕!");
        const $secTitle = $(".sec-title"), newHTML = $secTitle.html().replace(/^\d+/, visibleCount);
        $secTitle.html(newHTML);
    }
}

class Fc2Plugin extends BasePlugin {
    getName() {
        return "Fc2Plugin";
    }
    async initCss() {
        return "\n            <style>\n                /* 弹层样式 */\n                .movie-detail-layer .layui-layer-title {\n                    font-size: 18px;\n                    color: #333;\n                    background: #f8f8f8;\n                }\n                \n                \n                /* 容器样式 */\n                .movie-detail-container {\n                    margin: 40px;\n                    height: 100%;\n                    background: #fff;\n                }\n                \n                .movie-poster-container {\n                    flex: 0 0 60%;\n                    padding: 15px;\n                }\n                \n                .right-box {\n                    flex: 1;\n                    padding: 20px;\n                    overflow-y: auto;\n                }\n                \n                /* 预告片iframe */\n                .movie-trailer {\n                    width: 100%;\n                    height: 100%;\n                    min-height: 400px;\n                    background: #000;\n                    border-radius: 4px;\n                }\n                \n                /* 电影信息样式 */\n                .movie-title {\n                    font-size: 24px;\n                    margin-bottom: 15px;\n                    color: #333;\n                }\n                \n                .movie-meta {\n                    margin-bottom: 20px;\n                    color: #666;\n                }\n                \n                .movie-meta span {\n                    margin-right: 15px;\n                }\n                \n                /* 演员列表 */\n                .actor-list {\n                    display: flex;\n                    flex-wrap: wrap;\n                    gap: 8px;\n                    margin-top: 10px;\n                }\n                \n                .actor-tag {\n                    padding: 4px 12px;\n                    background: #f0f0f0;\n                    border-radius: 15px;\n                    font-size: 12px;\n                    color: #555;\n                }\n                \n                /* 图片列表 */\n                .image-list {\n                    display: flex;\n                    flex-wrap: wrap;\n                    gap: 10px;\n                    margin-top: 10px;\n                }\n                \n                .movie-image-thumb {\n                    width: 120px;\n                    height: 80px;\n                    object-fit: cover;\n                    border-radius: 4px;\n                    cursor: pointer;\n                    transition: transform 0.3s;\n                }\n                \n                .movie-image-thumb:hover {\n                    transform: scale(1.05);\n                }\n                \n                /* 加载中和错误状态 */\n                .search-loading, .movie-error {\n                    padding: 40px;\n                    text-align: center;\n                    color: #999;\n                }\n                \n                .movie-error {\n                    color: #f56c6c;\n                }\n                \n                .fancybox-container{\n                    z-index:99999999\n                 }\n                 \n                 \n                 /* 错误提示样式 */\n                .movie-not-found, .movie-error {\n                    text-align: center;\n                    padding: 30px;\n                    color: #666;\n                }\n                \n                .movie-not-found h3, .movie-error h3 {\n                    color: #f56c6c;\n                    margin: 15px 0;\n                }\n                \n                .icon-warning, .icon-error {\n                    font-size: 50px;\n                    color: #e6a23c;\n                }\n                \n                .icon-error {\n                    color: #f56c6c;\n                }\n                \n                .fc2-movie-panel-info .panel-block {\n                    padding: 0 !important;\n                }\n            </style>\n        ";
    }
    handle() {}
    openFc2Dialog(movieId, carNum2, href) {
        let tempCarNum = carNum2.replace("FC2-", "");
        if (href.includes("123av")) {
            this.getBean("Fc2By123AvPlugin").open123AvFc2Dialog(carNum2, href);
            return;
        }
        layer.open({
            type: 1,
            title: carNum2,
            content: '\n            <div class="movie-detail-container">\n                \x3c!--<div class="movie-poster-container">\n                    <iframe class="movie-trailer" frameborder="0" allowfullscreen scrolling="no"></iframe>\n                </div>--\x3e\n               \x3c!-- <div class="right-box">--\x3e\n                    <div class="movie-info-container">\n                        <div class="search-loading">加载中...</div>\n                    </div>\n                    \n                    <div class="movie-panel-info fc2-movie-panel-info" style="margin-top:20px"><strong>第三方资源: </strong></div>\n                    \n                    <div style="margin: 30px 0">\n                        <a id="filterBtn" class="menu-btn" style="background-color:#de3333"><span>🚫 屏蔽</span></a>\n                        <a id="favoriteBtn" class="menu-btn" style="background-color:#25b1dc"><span>⭐ 收藏</span></a>\n                        <a id="hasDownBtn" class="menu-btn" style="background-color:#7bc73b"><span>📥️ 已下载</span></a>\n                        <a id="hasWatchBtn" class="menu-btn" style="background-color:#d7a80c;"><span>🎬 已观看</span></a>\n                        <a id="waitDownBtn2" class="menu-btn" style="background-color:#e8ab39"><span>⏳ 待下载</span></a>\n                        <a id="noResBtn" class="menu-btn" style="background-color:#7f7f7f"><span>🔎 暂无资源</span></a>\n                        \n                        <a id="search-subtitle-btn" class="menu-btn fr-btn" style="background:linear-gradient(to bottom, #8d5656, rgb(196,159,91))">\n                            <span>字幕 (SubTitleCat)</span>\n                        </a>\n                        <a id="xunLeiSubtitleBtn" class="menu-btn fr-btn" style="background:linear-gradient(to left, #375f7c, #2196F3)">\n                            <span>字幕 (迅雷)</span>\n                        </a>\n                        <a id="magnetSearchBtn" class="menu-btn fr-btn" style="width: 120px; background: linear-gradient(to right, rgb(245,140,1), rgb(84,161,29)); color: white; text-align: center; padding: 8px 0;">\n                            <span>磁力搜索</span>\n                        </a>\n                    </div>\n                    <div class="message video-panel" style="margin-top:20px">\n                        <div id="magnets-content" class="magnet-links" style="margin: 0 0.75rem">\n                            <div class="search-loading">加载中...</div>\n                        </div>\n                    </div>\n                    <div id="reviews-content">\n                    </div>\n                    <div id="related-content">\n                    </div>\n                    <span id="data-actress" style="display: none"></span>\n                \x3c!--</div>--\x3e\n            </div>\n        ',
            area: utils.getResponsiveArea([ "70%", "90%" ]),
            skin: "movie-detail-layer",
            scrollbar: !1,
            success: (layero, index) => {
                this.loadData(movieId, carNum2);
                $("#favoriteBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_FAVORITE,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#filterBtn").on("click", (event => {
                    utils.q(event, `是否屏蔽${carNum2}?`, (async () => {
                        const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                        await storageManager.saveCar({
                            carNum: carNum2,
                            url: href,
                            names: actress,
                            actionType: Status_FILTER,
                            publishTime: publishTime
                        });
                        window.refresh();
                        layer.closeAll();
                        window.location.href.includes("collection_codes?movieId") && utils.closePage();
                    }));
                }));
                $("#hasDownBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_HAS_DOWN,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#hasWatchBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_HAS_WATCH,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#waitDownBtn2").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_WAIT_DOWN,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#noResBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-releaseDate").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_NO_RES,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                /* F-11：SubTitleCat 走服务端 search 参数 —— 必须先 encodeURIComponent，且用归一化后的首选形态
           （完整前缀形态优先）。实测 300MIUM-689 服务端返回 120 行但本地过滤 0 命中，
           原因是服务端按「300MIUM-689」模糊匹配到的是别的片；改发首选形态后仍靠本地 jvCarCodeKey 复核。 */
        $("#search-subtitle-btn").on("click", (event => {
            const _t = (typeof jvSearchTerms === "function") ? jvSearchTerms(carNum2) : [];
            const _q = _t.length ? _t[0] : String(carNum2 == null ? "" : carNum2);
            utils.openPage(`https://subtitlecat.com/index.php?search=${encodeURIComponent(_q)}`, carNum2, !1, event);
        }));
                $("#xunLeiSubtitleBtn").on("click", (() => this.getBean("DetailPageButtonPlugin").searchXunLeiSubtitle(carNum2)));
                $("#magnetSearchBtn").on("click", (() => {
                    let magnetHub = this.getBean("MagnetHubPlugin").createMagnetHub(carNum2);
                    layer.open({
                        type: 1,
                        title: "磁力搜索",
                        content: '<div id="magnetHubBox"></div>',
                        area: utils.getResponsiveArea([ "60%", "80%" ]),
                        scrollbar: !1,
                        success: () => {
                            $("#magnetHubBox").append(magnetHub);
                        }
                    });
                }));
                this.getBean("OtherSitePlugin").loadOtherSite(tempCarNum, carNum2).then();
                utils.setupEscClose(index);
            },
            end() {
                window.location.href.includes("collection_codes?movieId") && utils.closePage();
            }
        });
    }
    loadData(movieId, carNum2) {
        let tempCarNum = carNum2.replace("FC2-", "");
        this.handleMovieDetail(movieId);
        this.handleLongImg(tempCarNum);
        this.handleMagnets(movieId);
        this.getBean("ReviewPlugin").showReview(movieId, $("#reviews-content")).then();
        this.getBean("RelatedPlugin").showRelated($("#related-content"), movieId).then();
    }
    handleMovieDetail(movieId) {
        javDbApi.getMovieDetail(movieId).then((res => {
            const actors = res.actors || [], imgList = res.imgList || [];
            let actorsHtml = "";
            if (actors.length > 0) {
                let actress = "";
                for (let i = 0; i < actors.length; i++) {
                    let actor = actors[i];
                    actorsHtml += `<span class="actor-tag"><a href="/actors/${actor.id}" target="_blank">${actor.name}</a></span>`;
                    0 === actor.gender && (actress += actor.name + " ");
                }
                $("#data-actress").text(actress);
            } else actorsHtml = '<span class="no-data">暂无演员信息</span>';
            let imagesHtml = "";
            imagesHtml = Array.isArray(imgList) && imgList.length > 0 ? imgList.map(((img, index) => `\n                <a href="${img}" data-fancybox="movie-gallery" data-caption="剧照 ${index + 1}">\n                    <img src="${img}" class="movie-image-thumb"  alt=""/>\n                </a>\n            `)).join("") : '<div class="no-data">暂无剧照</div>';
            $(".movie-info-container").html(`\n                <h3 class="movie-title"><strong class="current-title">${res.title || "无标题"}</strong></h3>\n                <div class="movie-meta">\n                    <span><strong>番号: </strong>${res.carNum || "未知"}</span>\n                    <span><strong>年份: </strong>${res.releaseDate || "未知"}</span>\n                    <span><strong>评分: </strong>${res.score || "无"}</span>\n                    <span><strong>时长: </strong>${res.duration + " m" || "无"}</span>\n                </div>\n                <div class="movie-meta">\n                    <span>\n                        <strong>站点: </strong>\n                        <a href="https://fc2ppvdb.com/articles/${res.carNum.replace("FC2-", "")}" target="_blank">fc2ppvdb</a>\n                        <a style="margin-left: 5px;" href="https://adult.contents.fc2.com/article/${res.carNum.replace("FC2-", "")}/" target="_blank">fc2电子市场</a>\n                    </span>\n                </div>\n                <div class="movie-actors">\n                    <div class="actor-list"><strong>主演: </strong>${actorsHtml}</div>\n                </div>\n                <div class="movie-gallery" style="margin-top:10px">\n                    <strong>剧照: </strong>\n                    <div class="image-list">${imagesHtml}</div>\n                </div>\n                <div id="data-releaseDate" style="display: none">${res.releaseDate || ""}</div>\n            `);
            this.getBean("TranslatePlugin").translate(res.carNum, !1).then();
        })).catch((err => {
            console.error(err);
            $(".movie-info-container").html(`\n                <div class="movie-error">加载失败: ${err.message}</div>\n            `);
        }));
    }
    handleLongImg(carNum2) {
        utils.loopDetector((() => $(".movie-gallery .image-list").length > 0), (async () => {
            $(".movie-gallery .image-list").prepend(' <a class="tile-item screen-container" style="overflow:hidden;max-height: 150px;max-width:150px; text-align:center;"><div style="margin-top: 50px;color: #000;cursor: auto">正在加载缩略图</div></a> ');
            const screenShotPlugin = this.getBean("ScreenShotPlugin"), imgUrl = await screenShotPlugin.getScreenshot(carNum2);
            imgUrl && await screenShotPlugin.addImg("缩略图", imgUrl);
        }));
    }
    handleMagnets(movieId) {
        javDbApi.getMagnets(movieId).then((magnetList => {
            let magnetsHtml = "";
            if (magnetList.length > 0) for (let i = 0; i < magnetList.length; i++) {
                let magnet = magnetList[i], oddClass = "";
                i % 2 == 0 && (oddClass = "odd");
                magnetsHtml += `\n                        <div class="item columns is-desktop ${oddClass}">\n                            <div class="magnet-name column is-four-fifths">\n                                <a href="magnet:?xt=urn:btih:${magnet.hash}" title="右鍵點擊並選擇「複製鏈接地址」" style="color:${jvMagnetColor()};word-break:break-all;">\n                                    <span class="name">${magnet.name}</span>\n                                    <br>\n                                    <span class="meta">\n                                        ${(magnet.size / 1024).toFixed(2)}GB, ${magnet.files_count}個文件 \n                                     </span>\n                                    <br>\n                                    <div class="tags">\n                                        ${magnet.hd ? '<span class="tag is-primary is-small is-light">高清</span>' : ""}\n                                        ${magnet.cnsub ? '<span class="tag is-warning is-small is-light">字幕</span>' : ""}\n                                    </div>\n                                </a>\n                            </div>\n                            <div class="buttons column">\n                                <button class="button is-info is-small copy-to-clipboard" data-clipboard-text="magnet:?xt=urn:btih:${magnet.hash}" type="button">&nbsp;複製&nbsp;</button>\n                            </div>\n                            <div class="date column"><span class="time">${magnet.created_at}</span></div>\n                        </div>\n                    `;
            } else magnetsHtml = '<span class="no-data">暂无磁力信息</span>';
            $("#magnets-content").html(magnetsHtml);
            $(".buttons button[data-clipboard-text*='magnet:']").each(((i, el) => {
                $(el).parent().append($("<button>").text("115离线下载").addClass("button is-info is-small").click((async event => {
                    event.stopPropagation();
                    event.preventDefault();
                    let loadObj = loading();
                    try {
                        await this.getBean("WangPan115TaskPlugin").handleAddTask($(el).attr("data-clipboard-text"));
                    } catch (e) {
                        show.error("发生错误:" + e);
                        console.error(e);
                    } finally {
                        loadObj.close();
                    }
                })));
            }));
        })).catch((err => {
            console.error(err);
            $("#magnets-content").html(`\n                <div class="movie-error">加载失败: ${err.message}</div>\n            `);
        }));
    }
    async openFc2Page(movieId, carNum2, url) {
        const otherSitePlugin = this.getBean("OtherSitePlugin");
        await otherSitePlugin.getJavDbUrl();
        window.open(url);
    }
}

class HighlightMagnetPlugin extends BasePlugin {
    getName() {
        return "HighlightMagnetPlugin";
    }
    doFilterMagnet() {
        this.handleDb();
        this.handleBus();
    }
    handleDb() {
        if (!isJavDb) return;
        let magnetNameList = $("#magnets-content .name");
        if (0 === magnetNameList.length) return;
        const HIGH_QUALITY_KEYWORDS = [ "4k", "-c", "-u", "-uc" ];
        let hasHighQuality = !1;
        magnetNameList.each(((_, el) => {
            const $el = $(el), text = $el.text().toLowerCase(), isHighQuality = HIGH_QUALITY_KEYWORDS.some((keyword => text.includes(keyword)));
            $el.parent().parent().parent().addClass("magnet-row");
            text.includes("4k") && $el.css("color", "#f40");
            if (isHighQuality) {
                hasHighQuality = !0;
                $el.parent().parent().parent().addClass("high-quality");
            }
        }));
        hasHighQuality ? $("#magnets-content .magnet-row").not(".high-quality").hide() : $("#enable-magnets-filter").addClass("do-hide");
    }
    handleBus() {
        isJavBus && isDetailPage && utils.loopDetector((() => $("#magnet-table td a").length > 0), (() => {
            const rows = $("#magnet-table tr"), QUALITY_KEYWORDS = [ "4k", "-c", "-u", "-uc" ];
            let hasHighQuality = !1;
            rows.each(((_, row) => {
                const $row = $(row), $firstTd = $row.find("td:first-child"), $firstLink = $firstTd.find("a:first-child"), $secondLink = $firstTd.find("a:nth-child(2)"), linkText = $firstLink.text().toLowerCase();
                linkText.includes("4k") && $firstLink.css("color", "#f40");
                if (QUALITY_KEYWORDS.some((keyword => linkText.includes(keyword))) || $secondLink.length && $secondLink.text().includes("字幕")) {
                    hasHighQuality = !0;
                    $row.addClass("high-quality");
                }
            }));
            hasHighQuality ? rows.each(((_, row) => {
                const $row = $(row);
                $row.hasClass("high-quality") || $row.hide();
            })) : $("#enable-magnets-filter").addClass("do-hide");
        }));
    }
    showAll() {
        if (isJavDb) {
            $("#magnets-content .item").toArray().forEach((el => $(el).show()));
        }
        isJavBus && $("#magnet-table tr").toArray().forEach((el => $(el).show()));
    }
}

class FoldCategoryPlugin extends BasePlugin {
    getName() {
        return "FoldCategoryPlugin";
    }
    async initCss() {
        const settingObj = await storageManager.getSetting();
        return `\n            <style>\n                #tags a.tag, .tags a.tag {\n                    position:relative;\n                }\n                .highlight-btn {\n                    position: absolute;\n                    top: -10px;\n                    right: -10px;\n                    background-color: #4CAF50;\n                    color: white;\n                    border: none;\n                    border-radius: 50%;\n                    width: 24px;\n                    height: 24px;\n                    font-size: 14px;\n                    line-height: 24px;\n                    text-align: center;\n                    cursor: pointer;\n                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);\n                    display: none;\n                    z-index: 999;\n                }\n                /* 当父元素被高亮时，按钮变为其他颜色 */\n                .highlighted .highlight-btn {\n                    background-color: #FF5722;\n                }\n                /* 高亮状态下的标签样式 */\n                .highlighted {\n                    /* 浅黄色 */\n                    border: ${settingObj.highlightedTagNumber || 1}px solid ${settingObj.highlightedTagColor || "#ce2222"};\n                }\n            </style>\n        `;
    }
    async handle() {
        if (window.isListPage && !currentHref.includes("search_advanced")) {
            this.highlightTag();
            utils.loopDetector((() => $("#waitCheckBtn").length), (() => {
                this.createFoldBtn();
            }), 1, 1e4, !0);
            $("#tags .tag-category .tag-expand").each(((index, el) => {
                $(el).parent().hasClass("collapse") && el.click();
            }));
        }
    }
    highlightTag() {
        (async () => {
            const tags = await storageManager.getHighlightedTags();
            tags && tags.forEach((text => {
                $(`#tags a.tag:contains(${text})`).addClass("highlighted");
                $(`.tags a.tag:contains(${text})`).addClass("highlighted");
            }));
        })().then();
        $("#tags a.tag, .tags a.tag").hover((function() {
            const $tag = $(this), button = $('<button class="highlight-btn" title="高亮显示">★</button>');
            $tag.append(button);
            button.fadeIn(0);
        }), (function() {
            $(this).find(".highlight-btn").fadeOut(0, (function() {
                $(this).remove();
            }));
        }));
        $(document).on("click", ".highlight-btn", (async function(e) {
            e.stopPropagation();
            e.preventDefault();
            const $tag = $(this).closest("a.tag"), clonedTag = $tag.clone();
            clonedTag.find(".highlight-btn").remove();
            const tagText = clonedTag.text().trim().replace(/\s*\(\d+\)$/, "");
            let highlightedTags = await storageManager.getHighlightedTags();
            if (highlightedTags.includes(tagText)) {
                highlightedTags = highlightedTags.filter((item => item !== tagText));
                $tag.removeClass("highlighted");
            } else {
                highlightedTags.push(tagText);
                $tag.addClass("highlighted");
            }
            await storageManager.setHighlightedTags(highlightedTags);
        }));
    }
    async createFoldBtn() {
        const foldCategoryHotKey = await storageManager.getSetting("foldCategoryHotKey");
        let $subTags = $("#tags"), checkTagStr = $("#tags dl div.tag.is-info").map((function() {
            return $(this).text().replaceAll("\n", "").replaceAll(" ", "");
        })).get().join(" ");
        if (!checkTagStr) return;
        $(".tabs").append(`\n            <div style="display: flex;align-items: center;flex-grow:1;justify-content: flex-end;">\n                <div>已选分类: <span id="jhs-check-tag">${checkTagStr}</span></div>\n                <a class="menu-btn  main-tab-btn" id="foldCategoryBtn" style="background-color:#d23e60 !important;">\n                    <span></span>\n                    ${foldCategoryHotKey ? ` (${foldCategoryHotKey})` : ""}\n                    <i style="margin-left: 10px"></i>\n                </a>\n\n            </div>\n        `);
        let $section = $("h2.section-title");
        if ($section.length > 0) {
            $section.append('\n                <div id="foldCategoryBtn">\n                    <a class="menu-btn" style="background-color:#d23e60 !important;margin-left: 20px;border-bottom:none !important;border-radius:3px;">\n                        <span></span>\n                        <i style="margin-left: 10px"></i>\n                    </a>\n                </div>\n            ');
            $subTags = $("section > div > div.box");
        }
        if (!$subTags) return;
        let $foldCategoryBtn = $("#foldCategoryBtn"), isFolded = localStorage.getItem("jhs_foldCategory") === YES, [newText, newIcon] = isFolded ? [ "展开", "icon-angle-double-down" ] : [ "折叠", "icon-angle-double-up" ];
        $foldCategoryBtn.find("span").text(newText).end().find("i").attr("class", newIcon);
        window.location.href.includes("noFold=1") || $subTags[isFolded ? "hide" : "show"]();
        $foldCategoryBtn.on("click", (async event => {
            event.preventDefault();
            isFolded = !isFolded;
            localStorage.setItem("jhs_foldCategory", isFolded ? YES : NO);
            const [newText2, newIcon2] = isFolded ? [ "展开", "icon-angle-double-down" ] : [ "折叠", "icon-angle-double-up" ];
            $foldCategoryBtn.find("span").text(newText2).end().find("i").attr("class", newIcon2);
            $subTags[isFolded ? "hide" : "show"]();
        }));
    }
}

class ActressInfoPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "apiUrl", "https://ja.wikipedia.org/wiki/");
    }
    getName() {
        return "ActressInfoPlugin";
    }
    async handle() {
        "yes" === await storageManager.getSetting("enableLoadActressInfo", "yes") && this.loadActressInfo();
    }
    loadActressInfo() {
        this.handleDetailPage().then();
        this.handleStarPage().then();
    }
    async initCss() {
        return "\n            <style>\n                .info-tag {\n                    background-color: #ecf5ff;\n                    display: inline-block;\n                    height: 32px;\n                    padding: 0 10px;\n                    line-height: 30px;\n                    font-size: 12px;\n                    color: #409eff;\n                    border: 1px solid #d9ecff;\n                    border-radius: 4px;\n                    box-sizing: border-box;\n                    white-space: nowrap;\n                }\n            </style>\n        ";
    }
    async handleDetailPage() {
        if ($(".actress-info").length > 0) return;
        let nameList = $(".actor-female").map(((i, el) => $(el).text().trim())).get();
        nameList.length || (nameList = $('span[onmouseover*="star_"] a').map(((i, el) => $(el).text().trim())).get());
        if (!nameList.length) return;
        const cacheKey = "jhs_actress_info", cacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {};
        let result = null, infoHtml = "";
        for (let i = 0; i < nameList.length; i++) {
            let name2 = nameList[i];
            result = cacheData[name2];
            if (!result) try {
                result = await this.searchInfo(name2);
                result && (cacheData[name2] = result);
            } catch (e) {
                console.error("该名称查询失败,尝试其它名称");
            }
            let contentHtml = "";
            contentHtml = result ? `\n                    <div class="panel-block actress-info">\n                        <strong style="margin-right: 5px;"><span style="user-select: all">${name2}</span>: </strong>\n                        <a href="${result.url}" style="margin-left: 5px" target="_blank">\n                            <span class="info-tag">${result.birthday} ${result.age}</span>\n                            <span class="info-tag">${result.height} ${result.weight}</span>\n                            <span class="info-tag">${result.threeSizeText} ${result.braSize}</span>\n                        </a>\n                    </div>\n                ` : `<div class="panel-block actress-info"><strong style="margin-right: 5px;"><span style="user-select: all">${name2}</span>: </strong><a href="${this.apiUrl + name2}" target="_blank">暂无此演员信息</a></div> `;
            infoHtml += contentHtml;
        }
        isJavDb ? $('strong:contains("演員")').parent().after(infoHtml) : $('span[onmouseover*="star_"]:first').parent().after(infoHtml);
        localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    }
    async handleStarPage() {
        if ($(".actress-info").length > 0) return;
        let nameList = [], $actor = $(".actor-section-name");
        $actor.length && $actor.text().trim().split(",").forEach((name2 => {
            nameList.push(name2.trim());
        }));
        let $sectionMeta = $(".section-meta:not(:contains('影片'))");
        $sectionMeta.length && $sectionMeta.text().trim().split(",").forEach((name2 => {
            nameList.push(name2.trim());
        }));
        if (!nameList.length) return;
        const cacheKey = "jhs_actress_info", cacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {};
        let result = null;
        for (let i = 0; i < nameList.length; i++) {
            let name2 = nameList[i];
            result = cacheData[name2];
            if (result) break;
            try {
                result = await this.searchInfo(name2);
            } catch (e) {
                console.error("该名称查询失败,尝试其它名称");
            }
            if (result) break;
        }
        result && nameList.forEach((name2 => {
            cacheData[name2] = result;
        }));
        let contentHtml = '<div class="actress-info" style="font-size: 17px; font-weight: normal; margin-top: 5px;">无此相关演员信息</div>';
        result && (contentHtml = `\n                <a class="actress-info" href="${result.url}" target="_blank">\n                    <div style="font-size: 17px; font-weight: normal; margin-top: 5px;">\n                        <div style="display: flex; margin-bottom: 10px;">\n                            <span style="width: 300px;">出生日期: ${result.birthday}</span>\n                            <span style="width: 200px;">年龄: ${result.age}</span>\n                            <span style="width: 200px;">身高: ${result.height}</span>\n                        </div>\n                        <div style="display: flex; margin-bottom: 10px;">\n                            <span style="width: 300px;">体重: ${result.weight}</span>\n                            <span style="width: 200px;">三围: ${result.threeSizeText}</span>\n                            <span style="width: 200px;">罩杯: ${result.braSize}</span>\n                        </div>\n                    </div>\n                </a>\n            `);
        $actor.parent().append(contentHtml);
        localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    }
    async searchInfo(name2) {
        "三上悠亞" === name2 && (name2 = "三上悠亜");
        let url = this.apiUrl + name2;
        const html = await gmHttp.get(url), parser = new DOMParser, $dom = $(parser.parseFromString(html, "text/html"));
        let birthday = $dom.find('a[title="誕生日"]').parent().parent().find("td").text().trim(), age = $dom.find("th:contains('現年齢')").parent().find("td").text().trim() ? parseInt($dom.find("th:contains('現年齢')").parent().find("td").text().trim()) + "岁" : "", height = $dom.find('tr:has(a[title="身長"]) td').text().trim().split(" ")[0] + "cm", weight = $dom.find('tr:has(a[title="体重"]) td').text().trim().split("/")[1].trim();
        "― kg" === weight && (weight = "");
        return {
            birthday: birthday,
            age: age,
            height: height,
            weight: weight,
            threeSizeText: $dom.find('a[title="スリーサイズ"]').closest("tr").find("td").text().replace("cm", "").trim(),
            braSize: $dom.find('th:contains("ブラサイズ")').next("td").contents().first().text().trim(),
            url: url
        };
    }
}

class HitShowPlugin extends BasePlugin {
    constructor() {
        super();
        __publicField(this, "$contentBox", $(".section .container"));
    }
    getName() {
        return "HitShowPlugin";
    }
    handle() {}
    hookPage() {
        let $h2 = $("h2.section-title");
        $h2.contents().first().replaceWith("热播");
        $h2.css("marginBottom", "0");
        $(".empty-message").remove();
        $(".section .container .box").remove();
        $("#sort-toggle-btn").remove();
        this.$contentBox.append('<div class="tool-box" style="margin-top: 10px"></div>');
        this.$contentBox.append('<div class="movie-list h cols-4 vcols-8" style="margin-top: 10px"></div>');
    }
    async handlePlayback() {
        if (!window.location.href.includes("handlePlayback=1")) return;
        let period = new URLSearchParams(window.location.search).get("period");
        this.toolBar(period);
        this.hookPage();
        let $movieBox = $(".movie-list");
        $movieBox.html("");
        let loadObj = loading();
        try {
            const movies = await javDbApi.playback(period);
            let moviesHtml = javDbApi.markDataListHtml(movies);
            $movieBox.html(moviesHtml);
        } catch (e) {
            clog.error("发生错误:", e);
        } finally {
            loadObj.close();
        }
    }
    toolBar(period) {
        let conditionHtml = `\n            <div class="button-group" style="margin-top:18px">\n                <div class="buttons has-addons" id="conditionBox">\n                    <a style="padding:18px 18px !important;" class="button is-small ${"daily" === period ? "is-info" : ""}" href="/search_advanced?handlePlayback=1&period=daily">日榜</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"weekly" === period ? "is-info" : ""}" href="/search_advanced?handlePlayback=1&period=weekly">周榜</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"monthly" === period ? "is-info" : ""}" href="/search_advanced?handlePlayback=1&period=monthly">月榜</a>\n                </div>\n            </div>\n        `;
        this.$contentBox.append(conditionHtml);
    }
    getStarRating(score) {
        let stars = "";
        const fullStars = Math.floor(score);
        for (let i = 0; i < fullStars; i++) stars += '<i class="icon-star"></i>';
        for (let i = 0; i < 5 - fullStars; i++) stars += '<i class="icon-star gray"></i>';
        return stars;
    }
    loadScore(movies) {
        if (0 === movies.length) return;
        (async () => {
            for (const movie of movies) try {
                const movieId = movie.id;
                if (!$(`#score_${movieId}`).length) return;
                if ($(`#${movieId}`).is(":hidden")) continue;
                const cacheData = localStorage.getItem("jhs_score_info") ? JSON.parse(localStorage.getItem("jhs_score_info")) : {}, cached = cacheData[movieId];
                if (cached) {
                    this.appendScoreHtml(movieId, cached);
                    continue;
                }
                for (;!document.hasFocus(); ) await new Promise((r => setTimeout(r, 500)));
                const res = await javDbApi.getMovieDetail(movieId);
                let score = res.score, watchedCount = res.watchedCount, html = `\n                        <span class="value">\n                            <span class="score-stars">${this.getStarRating(score)}</span> \n                            &nbsp; ${score}分，由<span class="highlight-red">${watchedCount}</span>人評價\n                        </span>\n                    `;
                this.appendScoreHtml(movieId, html);
                cacheData[movieId] = html;
                localStorage.setItem("jhs_score_info", JSON.stringify(cacheData));
                await new Promise((r => setTimeout(r, 500)));
            } catch (err) {
                clog.error(`🚨 解析评分数据失败 | 编号: ${movie.number}\n`, `错误详情: ${err.message}\n`, err.stack ? `调用栈:\n${err.stack}` : "");
            }
        })();
    }
    appendScoreHtml(movieId, scoreHtml) {
        let $scoreBox = $(`#score_${movieId}`);
        $scoreBox.length && "" === $scoreBox.html().trim() && $scoreBox.slideUp(0, (function() {
            $(this).html(scoreHtml).slideDown(500);
        }));
    }
}

class TOP250Plugin extends BasePlugin {
    constructor() {
        super();
        __publicField(this, "has_cnsub", "");
        __publicField(this, "$contentBox", $(".section .container"));
        __publicField(this, "movies", []);
    }
    getName() {
        return "TOP250Plugin";
    }
    handle() {}
    hookPage() {
        $("h2.section-title").contents().first().replaceWith("Top250");
        $(".empty-message").remove();
        $(".section .container .box").remove();
        $("#sort-toggle-btn").remove();
        this.$contentBox.append('<div class="tool-box" style="margin-top: 10px"></div>');
        this.$contentBox.append('<div class="movie-list h cols-4 vcols-8" style="margin-top: 10px"></div>');
        this.renderPagination();
    }
    renderPagination() {
        const urlParams = new URLSearchParams(window.location.search);
        let currentPage = parseInt(urlParams.get("page")) || 1;
        this.$contentBox.append((page => {
            const isNextDisabled = page >= 5;
            let paginationListHTML = "";
            for (let i = 1; i <= 5; i++) {
                paginationListHTML += `<li><a class="pagination-link ${page === i ? "is-current" : ""}" data-page="${i}">${i}</a></li>`;
            }
            return `\n                <nav class="pagination">\n                    <a class="pagination-previous ${page <= 1 ? "do-hide" : ""}" data-page="${page - 1}">上一頁</a>\n                    <a class="pagination-next ${isNextDisabled ? "do-hide" : ""}" data-page="${page + 1}">下一頁</a>\n                    \n                    <ul class="pagination-list">\n                        ${paginationListHTML}\n                    </ul>\n                </nav>\n            `;
        })(currentPage));
        this.$contentBox.on("click", ".pagination-link, .pagination-previous, .pagination-next", (event => {
            event.preventDefault();
            const newPage = parseInt($(event.currentTarget).data("page"));
            !isNaN(newPage) && newPage > 0 && (newPage => {
                urlParams.set("page", newPage);
                window.history.pushState({}, "", "?" + urlParams.toString());
                window.location.reload();
            })(newPage);
        }));
    }
    async handleTop() {
        if (!window.location.href.includes("handleTop=1")) return;
        const urlParams = new URLSearchParams(window.location.search);
        let type = urlParams.get("handleType") || "all", type_value = urlParams.get("type_value") || "";
        this.has_cnsub = urlParams.get("has_cnsub") || "";
        let page = urlParams.get("page") || 1;
        this.toolBar(type, type_value, page);
        this.hookPage();
        let $movieBox = $(".movie-list");
        $movieBox.html("");
        let loadObj = loading();
        try {
            const res = await javDbApi.top250(type, type_value, page, 50);
            let successFlag = res.success, message = res.message, action = res.action;
            if (1 === successFlag) {
                let dataList = res.data.movies;
                if (0 === dataList.length) {
                    show.error("无数据");
                    loadObj.close();
                    return;
                }
                this.movies = dataList;
                const filter_movies = dataList.filter((item => "1" === this.has_cnsub ? item.has_cnsub : "0" !== this.has_cnsub || !item.has_cnsub));
                let moviesHtml = javDbApi.markDataListHtml(filter_movies);
                $movieBox.html(moviesHtml);
            } else {
                clog.error(res);
                $movieBox.html(`<h3>${message}</h3>`);
                show.error(message);
                if ("JWTVerificationError" === action) {
                    await localStorage.removeItem("jhs_appAuthorization");
                    await this.checkLogin(null, new URLSearchParams(window.location.search));
                }
            }
        } catch (e) {
            clog.error("发生错误:", e);
        } finally {
            loadObj.close();
        }
    }
    toolBar(type, type_value, currentPage) {
        "5" === currentPage.toString() && $(".pagination-next").remove();
        $(".pagination-ellipsis").closest("li").remove();
        $(".pagination-list li a").each((function() {
            parseInt($(this).text()) > 5 && $(this).closest("li").remove();
        }));
        let yearHtml = "";
        for (let year = (new Date).getFullYear(); year >= 2008; year--) yearHtml += `\n                <a style="padding:18px 18px !important;" \n                   class="button is-small ${type_value === year.toString() ? "is-info" : ""}" \n                   href="/search_advanced?handleTop=1&handleType=year&type_value=${year}&has_cnsub=${this.has_cnsub}">\n                  ${year}\n                </a>\n            `;
        let conditionHtml = `\n            <div class="button-group">\n                <div class="buttons has-addons" id="conditionBox" style="margin-bottom: 0!important;">\n                    <a style="padding:18px 18px !important;" class="button is-small ${"all" === type ? "is-info" : ""}" href="/search_advanced?handleTop=1&handleType=all&type_value=&has_cnsub=${this.has_cnsub}">全部</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"0" === type_value ? "is-info" : ""}" href="/search_advanced?handleTop=1&handleType=video_type&type_value=0&has_cnsub=${this.has_cnsub}">有码</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"1" === type_value ? "is-info" : ""}" href="/search_advanced?handleTop=1&handleType=video_type&type_value=1&has_cnsub=${this.has_cnsub}">无码</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"2" === type_value ? "is-info" : ""}" href="/search_advanced?handleTop=1&handleType=video_type&type_value=2&has_cnsub=${this.has_cnsub}">欧美</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"3" === type_value ? "is-info" : ""}" href="/search_advanced?handleTop=1&handleType=video_type&type_value=3&has_cnsub=${this.has_cnsub}">Fc2</a>\n                    \n                    <a style="padding:18px 18px !important;margin-left: 50px" class="button is-small ${"1" === this.has_cnsub ? "is-info" : ""}" data-cnsub-value="1">含中字磁鏈</a>\n                    <a style="padding:18px 18px !important;" class="button is-small ${"0" === this.has_cnsub ? "is-info" : ""}" data-cnsub-value="0">无字幕</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-cnsub-value="">重置</a>\n                </div>\n                \n                <div class="buttons has-addons" id="conditionBox">\n                    ${yearHtml}\n                </div>\n            </div>\n        `;
        this.$contentBox.append(conditionHtml);
        $("a[data-cnsub-value]").on("click", (event => {
            const cnsubValue = $(event.currentTarget).data("cnsub-value");
            this.has_cnsub = cnsubValue.toString();
            $("a[data-cnsub-value]").removeClass("is-info");
            $(event.currentTarget).addClass("is-info");
            $(".toolbar a.button").not("[data-cnsub-value]").each(((index, element) => {
                const $link = $(element), url = new URL($link.attr("href"), window.location.origin);
                url.searchParams.set("has_cnsub", cnsubValue);
                $link.attr("href", url.toString());
            }));
            const filter_movies = this.movies.filter((item => "1" === this.has_cnsub ? item.has_cnsub : "0" !== this.has_cnsub || !item.has_cnsub));
            let moviesHtml = javDbApi.markDataListHtml(filter_movies);
            $(".movie-list").html(moviesHtml);
        }));
    }
    async checkLogin(event, urlParams) {
        if (!localStorage.getItem("jhs_appAuthorization")) {
            show.error("该类别依赖移动端接口，请先完成登录");
            this.openLoginDialog();
            return;
        }
        let type = "all", type_value = "", t = urlParams.get("t") || "";
        if (/^y\d+$/.test(t)) {
            type = "year";
            type_value = t.substring(1);
        } else if ("" !== t) {
            type = "video_type";
            type_value = t;
        }
        let url = `/search_advanced?handleTop=1&handleType=${type}&type_value=${type_value}`;
        event && (event.ctrlKey || event.metaKey) ? GM_openInTab(window.location.origin + url, {
            insert: 0
        }) : window.location.href = url;
    }
    openLoginDialog() {
        layer.open({
            type: 1,
            title: "JavDB",
            closeBtn: 1,
            area: [ "360px", "auto" ],
            shadeClose: !1,
            content: '\n                <div style="padding: 30px; font-family: \'Helvetica Neue\', Arial, sans-serif;">\n                    <div style="margin-bottom: 25px;">\n                        <input type="text" id="username" name="username" \n                            style="width: 100%; padding: 12px 15px; border: 1px solid #e0e0e0; border-radius: 4px; \n                                   box-sizing: border-box; transition: all 0.3s; font-size: 14px;\n                                   background: #f9f9f9; color: #333;"\n                            placeholder="用户名 | 邮箱"\n                            onfocus="this.style.borderColor=\'#4a8bfc\'; this.style.background=\'#fff\'"\n                            onblur="this.style.borderColor=\'#e0e0e0\'; this.style.background=\'#f9f9f9\'">\n                    </div>\n                    \n                    <div style="margin-bottom: 15px;">\n                        <input type="password" id="password" name="password" \n                            style="width: 100%; padding: 12px 15px; border: 1px solid #e0e0e0; border-radius: 4px; \n                                   box-sizing: border-box; transition: all 0.3s; font-size: 14px;\n                                   background: #f9f9f9; color: #333;"\n                            placeholder="密码"\n                            onfocus="this.style.borderColor=\'#4a8bfc\'; this.style.background=\'#fff\'"\n                            onblur="this.style.borderColor=\'#e0e0e0\'; this.style.background=\'#f9f9f9\'">\n                    </div>\n                    \n                    <button id="loginBtn" \n                            style="width: 100%; padding: 12px; background: #4a8bfc; color: white; \n                                   border: none; border-radius: 4px; font-size: 15px; cursor: pointer;\n                                   transition: background 0.3s;"\n                            onmouseover="this.style.background=\'#3a7be0\'"\n                            onmouseout="this.style.background=\'#4a8bfc\'">\n                        登录\n                    </button>\n                </div>\n            ',
            success: (layero, index) => {
                $("#loginBtn").click((function() {
                    const username = $("#username").val(), password = $("#password").val();
                    if (!username || !password) {
                        show.error("请输入用户名和密码");
                        return;
                    }
                    let loadObj = loading();
                    javDbApi.login(username, password).then((async res => {
                        let success = res.success;
                        if (0 === success) show.error(res.message); else {
                            if (1 !== success) {
                                clog.error("登录失败", res);
                                throw new Error(res.message);
                            }
                            {
                                let token = res.data.token;
                                await localStorage.setItem("jhs_appAuthorization", token);
                                show.ok("登录成功");
                                layer.close(index);
                                window.location.href = "/search_advanced?handleTop=1&period=daily";
                            }
                        }
                    })).catch((err => {
                        clog.error("登录异常:", err);
                        show.error(err.message);
                    })).finally((() => {
                        loadObj.close();
                    }));
                }));
            }
        });
    }
}

class NavBarPlugin extends BasePlugin {
    getName() {
        return "NavBarPlugin";
    }
    async initCss() {
        return "\n            .highlight-red {\n    /* 核心要求：高亮红色文本 */\n    color: red !important; \n    \n    /* 建议：增加字体加粗，效果更明显 */\n    font-weight: bold;\n    \n    /* 建议：增加背景色，效果更突出 */\n    /* background-color: yellow; */ \n}\n        ";
    }
    handle() {
        this.margeNav();
        this.hookSearch();
        this.hookOldSearch();
        this.toggleOtherNavItem();
        $(window).resize(this.toggleOtherNavItem);
        if (window.location.href.includes("/search")) {
            const urlParams = new URLSearchParams(window.location.search);
            let q = urlParams.get("q"), f = urlParams.get("f");
            $("#search-keyword").val(q);
            f && $("#jhs-search-type").val(f);
            q && this.highlightKeyword(q);
        }
    }
    highlightKeyword(keyword) {
        const trimedKeyword = keyword.trim();
        if (!trimedKeyword) return;
        const lowerCaseKeyword = trimedKeyword.toLowerCase();
        $(".video-title strong, .actor-box strong").each((function() {
            const $strongElement = $(this);
            $strongElement.text().toLowerCase().includes(lowerCaseKeyword) && $strongElement.addClass("highlight-red");
        }));
    }
    hookSearch() {
        $("#navbar-menu-hero").after('\n            <div class="navbar-menu" id="search-box">\n                <div class="navbar-start" style="display: flex; align-items: center; gap: 5px;">\n                    <select id="jhs-search-type" style="padding: 8px 12px; border: 1px solid #555; border-radius: 4px; background-color: #333; color: #eee; font-size: 14px; outline: none;">\n                        <option value="all">影片</option>\n                        <option value="actor">演員</option>\n                        <option value="series">系列</option>\n                        <option value="maker">片商</option>\n                        <option value="director">導演</option>\n                        <option value="code">番號</option>\n                        <option value="list">清單</option>\n                    </select>\n                    <input id="search-keyword" type="text" placeholder="輸入影片番號，演員名等關鍵字進行檢索" style="padding: 8px 12px; border: 1px solid #555; border-radius: 4px; flex-grow: 1; font-size: 14px; background-color: #333; color: #eee; outline: none;">\n                    <a href="/search_advanced?noFold=1" title="進階檢索" style="padding: 6px 12px; background-color: #444; border-radius: 4px; text-decoration: none; color: #ddd; font-size: 14px; border: 1px solid #555;"><span>...</span></a>\n                    <a id="search-img-btn" style="padding: 6px 16px; background-color: #444; color: #fff; border-radius: 4px; text-decoration: none; font-weight: 500; cursor: pointer; border: 1px solid #555;">识图</a>\n                    <a id="search-btn" style="padding: 6px 16px; background-color: #444; color: #fff; border-radius: 4px; text-decoration: none; font-weight: 500; cursor: pointer; border: 1px solid #555;">檢索</a>\n                </div>\n            </div>\n        ');
        $("#search-keyword").on("keypress", (event => {
            "Enter" === event.key && setTimeout((() => {
                $("#search-btn").click();
            }), 0);
        }));
        $("#search-btn").on("click", (event => {
            let keyword = $("#search-keyword").val(), searchCurrentType = $("#jhs-search-type option:selected").val();
            "" !== keyword && (window.location.href.includes("/search") ? window.location.href = "/search?q=" + keyword + "&f=" + searchCurrentType : window.open("/search?q=" + keyword + "&f=" + searchCurrentType));
        }));
        $("#search-img-btn").on("click", (() => {
            this.getBean("ImageRecognitionPlugin").open();
        }));
    }
    hookOldSearch() {
        const searchImage = document.querySelector(".search-image");
        if (!searchImage) return;
        const clonedImage = searchImage.cloneNode(!0);
        searchImage.parentNode.replaceChild(clonedImage, searchImage);
        $("#button-search-image").attr("data-tooltip", "以图识图");
        $(".search-image").on("click", (event => {
            this.getBean("ImageRecognitionPlugin").open();
        }));
    }
    margeNav() {
        $('a[href*="/feedbacks/new"]').remove();
        $('a[href*="theporndude.com"]').remove();
        $('a.navbar-link[href="/makers"]').parent().after('\n            <div class="navbar-item has-dropdown is-hoverable">\n                <a class="navbar-link">其它</a>\n                <div class="navbar-dropdown is-boxed">\n                  <a class="navbar-item" href="/feedbacks/new" target="_blank" >反饋</a>\n                  <a class="navbar-item" rel="nofollow noopener" target="_blank" href="https://theporndude.com/zh">ThePornDude</a>\n                </div>\n              </div>\n        ');
    }
    toggleOtherNavItem() {
        let $searchBox = $("#search-box"), $oldSearchBox = $("#search-bar-container");
        if ($(window).width() < 1600 && $(window).width() > 1023) {
            $searchBox.hide();
            $oldSearchBox.show();
        }
        if ($(window).width() > 1600) {
            $searchBox.show();
            $oldSearchBox.hide();
        }
    }
}

class AsyncQueue {
    constructor() {
        this.queue = Promise.resolve();
    }
    addTask(fun) {
        this.queue = this.queue.then((() => fun())).catch((e => {
            clog.error("执行异步队列任务失败:", e);
        }));
    }
    async waitAllFinished() {
        return this.queue;
    }
}

class OtherSitePlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "okBackgroundColor", "#7bc73b");
        __publicField(this, "errorBackgroundColor", "#de3333");
        __publicField(this, "warnBackgroundColor", "#d7a80c");
        __publicField(this, "domainErrorBackgroundColor", "#d7780c");
        __publicField(this, "asyncQueue", new AsyncQueue);
        __publicField(this, "siteConfigs", [ {
            id: "javTrailersBtn",
            getBaseUrl: async () => await this.getJavTrailersUrl(),
            itemSelector: ".videos-list .video-link",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/search/${carNum2}`,
            getDetailPageHref: $box2 => $box2.attr("href"),
            findCarNumOrTitle: $box2 => $box2.find("p.card-text").text()
        }, {
            id: "123AvBtn",
            getBaseUrl: async () => await this.getAv123Url() + "/ja",
            itemSelector: ".box-item",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/search?keyword=${carNum2}`,
            getDetailPageHref: $box2 => $box2.find(".detail a").attr("href"),
            findCarNumOrTitle: $box2 => $box2.find("img").attr("title")
        }, {
            id: "jableBtn",
            getBaseUrl: async () => await this.getjableUrl(),
            itemSelector: "#list_videos_videos_list_search_result .detail .title a",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/search/${carNum2}/`,
            getDetailPageHref: $box2 => $box2.attr("href"),
            findCarNumOrTitle: $box2 => $box2.text()
        }, {
            id: "avgleBtn",
            getBaseUrl: async () => await this.getAvgleUrl(),
            itemSelector: ".text-secondary",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/vod/search.html?wd=${carNum2}`,
            getDetailPageHref: $box2 => $box2.attr("href"),
            findCarNumOrTitle: $box2 => $box2.text()
        }, {
            id: "missAvBtn",
            getBaseUrl: async () => await this.getMissAvUrl(),
            itemSelector: ".text-secondary",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/search/${carNum2}`,
            getDetailPageHref: $box2 => $box2.attr("href"),
            findCarNumOrTitle: $box2 => $box2.text()
        }, {
            id: "supJavBtn",
            getBaseUrl: async () => await this.getSupJavUrl(),
            itemSelector: ".posts post",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/?s=${carNum2}`,
            getDetailPageHref: ($box2, baseUrl, carNum2) => $box2.attr("href"),
            findCarNumOrTitle: $box2 => $box2.attr("title")
        }, {
            id: "javDbBtn",
            getBaseUrl: async () => await this.getJavDbUrl(),
            itemSelector: ".movie-list .item",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/search?q=${carNum2}`,
            getDetailPageHref: $box2 => $box2.find("a").attr("href"),
            findCarNumOrTitle: $box2 => $box2.find(".video-title").text(),
            condition: sourceCarNum => isJavBus
        }, {
            id: "javBusBtn",
            getBaseUrl: async () => await this.getJavBusUrl(),
            itemSelector: ".container h3",
            searchPath: (baseUrl, carNum2) => `${baseUrl}/${carNum2}`,
            getDetailPageHref: ($box2, baseUrl, carNum2) => `${baseUrl}/${carNum2}`,
            findCarNumOrTitle: $box2 => $box2.text(),
            condition: sourceCarNum => isJavDb && sourceCarNum && !sourceCarNum.includes("FC2")
        }, {
            id: "fanzaBtn",
            noHandle: !0,
            initUrl: carNum2 => `https://www.dmm.co.jp/search/=/searchstr=${carNum2}`,
            condition: sourceCarNum => sourceCarNum && !sourceCarNum.includes("FC2")
        } ]);
        __publicField(this, "settingCache", null);
        __publicField(this, "lastFetchTime", 0);
        __publicField(this, "CACHE_DURATION", 1e4);
    }
    getName() {
        return "OtherSitePlugin";
    }
    async initCss() {
        return "\n            <style>\n                .site-btn {\n                    position: relative !important;\n                    min-width: 80px;\n                    display: inline-block;\n                    padding: 5px 10px;\n                    color: white !important;\n                    background-color:#938585;\n                    text-decoration: none;\n                    border-radius: 4px;\n                    text-align: center;\n                    margin-bottom: 5px;\n                }\n                .site-btn:hover {\n                    color: white;\n                    transform: translateY(-2px);\n                    box-shadow: 0 2px 5px rgba(0,0,0,0.1);\n                }\n                .site-tag {\n                    position: absolute; \n                    top: -15px; \n                    right: 0; \n                    background-color: #ffc107; \n                    color: #333; \n                    font-size: 12px; \n                    padding: 2px 6px; \n                    border-radius: 4px;\n                }\n            </style>\n        ";
    }
    async handle() {
        isDetailPage && this.loadOtherSite().then();
    }
    async loadOtherSite(carNum2, sourceCarNum) {
        if ("yes" !== await storageManager.getSetting("enableLoadOtherSite", "yes")) return;
        carNum2 || (carNum2 = this.getPageInfo().carNum);
        const enabledSites = this.getEnabledSites(), html = `\n            <div id="otherSiteBox" class="panel-block" style="${isJavDb ? "margin-top:8px;font-size:13px" : "margin-top:10px;font-size:13px"}; user-select: none; ">\n                <div style="display: flex;gap: 5px;flex-wrap: wrap">\n                    ${this.siteConfigs.map((config => {
            config.sourceCarNum = sourceCarNum;
            if (config.condition && !1 === config.condition(config.sourceCarNum)) return "";
            return `<a target="_blank" class="site-btn" style="${enabledSites.includes(config.id) ? "" : "display:none"}" id="${config.id}"><span>${config.id.replace("Btn", "")}</span></a>`;
        })).join("")}\n                    <a id="settingSiteBtn" class="site-btn"><span>设置</span></a>\n                </div>\n            </div>\n            \n            <div id="settingsArea" class="panel-block"  style="display: none; margin-top:10px; margin-bottom: 10px; user-select: none; ">\n                <div id="siteCheckboxes" style="display: flex;gap: 5px;flex-wrap: wrap">\n                </div>\n            </div>\n        `;
        $(".movie-panel-info").append(html);
        $(".container .info").append(html);
        $("#javTrailersBtn").on("click", (async event => {
            event.preventDefault();
            let settingObj = jvApplyHotkeyDefaults(await storageManager.getSetting());
            const filterHotKey = settingObj.filterHotKey, favoriteHotKey = settingObj.favoriteHotKey, speedVideoHotKey = settingObj.speedVideoHotKey;
            let href = $("#javTrailersBtn").attr("href"), url = href + `?handle=1&filterHotKey=${filterHotKey}&favoriteHotKey=${favoriteHotKey}&speedVideoHotKey=${speedVideoHotKey}`;
            event && (event.ctrlKey || event.metaKey) && (url = href);
            utils.openPage(url, carNum2, !1, event);
        }));
        await Promise.all(this.siteConfigs.map((async config => {
            config.condition && !1 === config.condition(config.sourceCarNum) || await this.handleSite(carNum2, config);
        })));
        this.renderSettingsArea();
        this.setupEventListeners();
    }
    async handleSite(carNum2, config) {
        const $btn = $(`#${config.id}`);
        if (config.initUrl) {
            $btn.attr("href", config.initUrl(carNum2));
            $btn.css("backgroundColor", this.warnBackgroundColor);
        }
        if (config.noHandle && !0 === config.noHandle) {
            const dmmCacheKey = "jhs_other_site_dmm", dmmCachedResult = (localStorage.getItem(dmmCacheKey) ? JSON.parse(localStorage.getItem(dmmCacheKey)) : {})[carNum2];
            if (dmmCachedResult) if ("single" === dmmCachedResult.type) {
                $btn.attr("href", dmmCachedResult.url);
                $btn.css("backgroundColor", this.okBackgroundColor);
            } else if ("multiple" === dmmCachedResult.type) {
                $btn.attr("href", dmmCachedResult.url);
                $btn.append('<span class="site-tag" style="top:-15px">多结果</span>');
                $btn.css("backgroundColor", this.okBackgroundColor);
            }
        } else try {
            if ($btn.attr("href")) return;
            if (utils.isHidden($btn)) return;
            const cacheKey = "jhs_other_site", cacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {}, siteKey = carNum2 + "_" + config.id.replace("Btn", ""), cachedResult = cacheData[siteKey];
            if (cachedResult) {
                if ("single" === cachedResult.type) {
                    $btn.attr("href", cachedResult.url);
                    $btn.css("backgroundColor", this.okBackgroundColor);
                } else if ("multiple" === cachedResult.type) {
                    $btn.attr("href", cachedResult.url);
                    $btn.append('<span class="site-tag" style="top:-15px">多结果</span>');
                    $btn.css("backgroundColor", this.okBackgroundColor);
                }
                return;
            }
            const baseUrl = await config.getBaseUrl(), searchUrl = config.searchPath(baseUrl, carNum2);
            $btn.attr("href", searchUrl);
            const html = await gmHttp.get(searchUrl, null, config.headers, !0), $dom = utils.htmlTo$dom(html), resultUrlList = [];
            $dom.find(config.itemSelector).each(((index, element) => {
                const $box2 = $(element);
                if (!config.findCarNumOrTitle($box2).toLowerCase().includes(carNum2.toLowerCase())) return;
                let href = config.getDetailPageHref($box2, baseUrl, carNum2);
                if (!href) throw new Error("解析href失败");
                href.includes("http") || (href = baseUrl + (href.startsWith("/") ? href : "/" + href));
                resultUrlList.push(href);
            }));
            let tagHtml = "", insertCacheData = null;
            if (1 === resultUrlList.length) {
                let resultUrl = resultUrlList[0];
                $btn.attr("href", resultUrl);
                $btn.css("backgroundColor", this.okBackgroundColor);
                insertCacheData = {
                    type: "single",
                    url: resultUrl
                };
            } else if (resultUrlList.length > 1) {
                $btn.attr("href", searchUrl);
                tagHtml += '<span class="site-tag" style="top:-15px">多结果</span>';
                $btn.css("backgroundColor", this.okBackgroundColor);
                insertCacheData = {
                    type: "multiple",
                    url: searchUrl
                };
            } else {
                $btn.attr("href", searchUrl);
                $btn.attr("title", "未查询到, 点击前往搜索页");
                $btn.css("backgroundColor", this.errorBackgroundColor);
            }
            insertCacheData && this.asyncQueue.addTask((() => {
                const performWrite = () => {
                    const newCacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {};
                    newCacheData[siteKey] = insertCacheData;
                    localStorage.setItem(cacheKey, JSON.stringify(newCacheData));
                };
                try {
                    performWrite();
                } catch (error) {
                    if ("QuotaExceededError" === error.name || "NS_ERROR_DOM_QUOTA_REACHED" === error.name || "SecurityError" === error.name) try {
                        clog.warn("【缓存警告】localStorage空间已满，正在清理并尝试重写...");
                        this.getBean("SettingPlugin").cleanAllJhsLocalStorageCache();
                        performWrite();
                        clog.log("【缓存修复】空间清理成功，数据已重新写入");
                    } catch (retryError) {
                        clog.error("【重试失败】清理后仍无法写入数据：", retryError);
                    } else clog.error("【意外错误】写入 localStorage 时发生非容量相关错误：", error);
                }
            }));
            tagHtml && $btn.append(tagHtml);
        } catch (e) {
            const errorString = String(e), siteName = config.id.replace("Btn", "");
            if (errorString.includes("Just a moment")) {
                $btn.attr("title", "请求失败：Cloudflare 安全检查。");
                $btn.css("backgroundColor", this.warnBackgroundColor);
                clog.warn(`检测第三方资源失败, ${siteName} 需Cloudflare安全检查`);
            } else if (errorString.includes("重定向")) {
                $btn.attr("title", "域名失效");
                $btn.css("backgroundColor", this.domainErrorBackgroundColor);
                clog.warn(`检测第三方资源失败, ${siteName} 域名被重定向`);
            } else if (errorString.includes("404 Page Not Found")) {
                $btn.attr("title", "未查询到, 点击前往搜索页");
                $btn.css("backgroundColor", this.errorBackgroundColor);
            } else {
                console.error(e);
                $btn.attr("title", "请求失败。");
                $btn.css("backgroundColor", this.errorBackgroundColor);
                clog.warn(`检测第三方资源失败, ${siteName}`);
            }
        }
    }
    async getSettingCache() {
        const now = Date.now();
        if (!this.settingCache || now - this.lastFetchTime > this.CACHE_DURATION) {
            this.settingCache = await storageManager.getSetting();
            this.lastFetchTime = now;
        }
        return this.settingCache;
    }
    async getMissAvUrl() {
        return (await this.getSettingCache()).missAvUrl || "https://missav.live";
    }
    async getjableUrl() {
        return (await this.getSettingCache()).jableUrl || "https://jable.tv";
    }
    async getAvgleUrl() {
        return (await this.getSettingCache()).avgleUrl || "https://jav.rs";
    }
    async getJavTrailersUrl() {
        return (await this.getSettingCache()).javTrailersUrl || "https://javtrailers.com";
    }
    async getAv123Url() {
        return (await this.getSettingCache()).av123Url || "https://123av.com";
    }
    async getJavDbUrl() {
        return (await this.getSettingCache()).javDbUrl || "https://javdb.com";
    }
    async getJavBusUrl() {
        return (await this.getSettingCache()).javBusUrl || "https://www.javbus.com";
    }
    async getSupJavUrl() {
        return (await this.getSettingCache()).supJavUrl || "https://supjav.com";
    }
    getEnabledSites() {
        const enabledSites = localStorage.getItem("jhs_enabled_sites");
        return enabledSites ? JSON.parse(enabledSites) : this.siteConfigs.map((c => c.id));
    }
    saveEnabledSites(sites) {
        localStorage.setItem("jhs_enabled_sites", JSON.stringify(sites));
    }
    renderSettingsArea() {
        const enabledSites = this.getEnabledSites(), checkboxesDiv = document.getElementById("siteCheckboxes");
        checkboxesDiv && (checkboxesDiv.innerHTML = this.siteConfigs.map((config => {
            const isEnabled = enabledSites.includes(config.id);
            return `\n                <div style="margin-right: 15px; display: flex; align-items: ${isJavDb ? "center" : "flex-start"};">\n                    <input type="checkbox" id="checkbox-${config.id}" data-site-id="${config.id}" ${isEnabled ? "checked" : ""} style="margin-right: 8px; cursor: pointer;">\n                    <label for="checkbox-${config.id}" style="color: #333; font-weight: 500; cursor: pointer;">${config.id.replace("Btn", "")}</label>\n                </div>\n            `;
        })).join(""));
    }
    setupEventListeners() {
        const settingsArea = document.getElementById("settingsArea");
        document.addEventListener("click", (event => {
            if ("settingSiteBtn" === event.target.id || event.target.closest("#settingSiteBtn")) {
                const isHidden = "none" === settingsArea.style.display || "" === settingsArea.style.display;
                settingsArea.style.display = isHidden ? "block" : "none";
            }
        }));
        settingsArea.addEventListener("change", (event => {
            if ("checkbox" === event.target.type) {
                const siteId = event.target.getAttribute("data-site-id");
                if (event.target.checked) {
                    $(`#${siteId}`).show();
                    const carNum2 = this.getPageInfo().carNum, config = this.siteConfigs.find((item => item.id === siteId));
                    this.handleSite(carNum2, config).then();
                } else $(`#${siteId}`).hide();
                const enabledSites = Array.from(settingsArea.querySelectorAll('input[type="checkbox"]:checked')).map((checkbox => checkbox.getAttribute("data-site-id")));
                this.saveEnabledSites(enabledSites);
            }
        }));
    }
}

class BusDetailPagePlugin extends BasePlugin {
    getName() {
        return "BusDetailPagePlugin";
    }
    async initCss() {
        if (!window.isDetailPage) return "";
        $("h4:contains('推薦')").hide();
    }
    async handle() {
        if (window.location.href.includes("/star/")) {
            const $avatarBox = $(".avatar-box");
            if ($avatarBox.length > 0) {
                let parent2 = $avatarBox.parent();
                parent2.css("position", "initial");
                parent2.insertBefore(parent2.parent());
            }
        }
        $(".genre a").each((function() {
            const href2 = $(this).attr("href");
            href2 && (href2.startsWith("http://") || href2.startsWith("https://") || href2.startsWith("/")) && $(this).attr("target", "_blank");
        }));
        this.addCopyCarNumBtn();
        utils.loopDetector((() => void 0 !== window.clog), (() => {
            this.replaceMgsImages();
        }));
    }
    addCopyCarNumBtn() {
        let headerSpan = null;
        const headerSpans = document.querySelectorAll("span.header");
        for (const span of headerSpans) if ("識別碼:" === span.textContent.trim()) {
            headerSpan = span;
            break;
        }
        if (headerSpan) {
            const targetSpan = headerSpan.nextElementSibling;
            if (targetSpan && "SPAN" === targetSpan.tagName) {
                const identifierText = targetSpan.textContent.trim(), copyButton = document.createElement("button");
                copyButton.textContent = "复制";
                copyButton.style.marginLeft = "10px";
                copyButton.style.padding = "0 10px";
                copyButton.style.cursor = "pointer";
                copyButton.style.border = "1px solid #ccc";
                copyButton.style.borderRadius = "5px";
                copyButton.style.backgroundColor = "#f0f0f0";
                copyButton.style.fontSize = "12px";
                copyButton.addEventListener("click", (function(event) {
                    event.preventDefault();
                    const copyAction = text => {
                        this.textContent = "已复制";
                        setTimeout((() => {
                            this.textContent = "复制";
                        }), 1500);
                    };
                    navigator.clipboard && navigator.clipboard.writeText && navigator.clipboard.writeText(identifierText).then((() => copyAction())).catch((err => {
                        console.error("无法通过标准API复制:", err);
                        alert("复制失败，请手动复制: " + identifierText);
                    }));
                }));
                targetSpan.parentNode.insertBefore(copyButton, targetSpan.nextSibling);
            }
        }
    }
    replaceMgsImages() {
        if (!isDetailPage) return;
        const $links = $("#sample-waterfall a.sample-box[href]");
        if (0 === $links.length) {
            clog.error("未找到需要修改 href 的 a.sample-box 元素");
            return;
        }
        let updatedCount = 0;
        $links.each(((index, element) => {
            const $a = $(element), oldHref = $a.attr("href");
            if (oldHref && oldHref.startsWith("https://www.prestige-av.com/images/corner/goods")) {
                const newHref = oldHref.replace("https://www.prestige-av.com/images/corner/goods", "https://image.mgstage.com/images");
                $a.attr("href", newHref);
                clog.log(`成功将 href 从 ${oldHref} 修改为 ${newHref}`);
                updatedCount++;
            }
        }));
        updatedCount > 0 && show.ok("预览图源已失效, 已变更为Mgstage图源");
    }
}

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
        this.hideVideoControls();
        window.isDetailPage && this.createMenuBtn();
    }
    async createMenuBtn() {
        const pageInfo = this.getPageInfo(), carNum2 = pageInfo.carNum, buttonsHtml = '\n            <div style="margin: 10px auto; display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap;gap: 20px;">\n                <div style="display: flex; gap: 6px; flex-wrap:wrap;">\n                    <a id="filterBtn" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#de3333; color: white; text-align: center; font-size: 12px;">\n                        <span>🚫 屏蔽</span>\n                    </a>\n                    <a id="favoriteBtn" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#25b1dc; color: white; text-align: center; font-size: 12px;">\n                        <span>⭐ 收藏</span>\n                    </a>\n                    <a id="hasDownBtn" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#7bc73b; color: white; text-align: center; font-size: 12px;">\n                        <span>📥️ 已下载</span>\n                    </a>\n                    <a id="hasWatchBtn" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#d7a80c; color: white; text-align: center; font-size: 12px;">\n                        <span>🎬 已观看</span>\n                    </a>\n                    <a id="waitDownBtn2" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#e8ab39; color: white; text-align: center; font-size: 12px;">\n                        <span>⏳ 待下载</span>\n                    </a>\n                    <a id="noResBtn" class="menu-btn" style="width: auto; min-width: 62px; height: 28px; line-height: 28px; padding: 0 8px; background-color:#7f7f7f; color: white; text-align: center; font-size: 12px;">\n                        <span>🔎 暂无资源</span>\n                    </a>\n                </div>\n        \n                <div style="display: flex; gap: 6px; flex-wrap:wrap;">\n                    <a id="enable-magnets-filter" class="menu-btn" style="width: auto; min-width: 76px; height: 28px; line-height: 28px; padding: 0 8px; background-color: #c2bd4c; color: white; text-align: center; font-size: 12px;">\n                        <span id="magnets-span">关闭磁力过滤</span>\n                    </a>\n                    <a id="magnetSearchBtn" class="menu-btn" style="width: auto; min-width: 96px; height: 28px; line-height: 28px; padding: 0 8px; background: linear-gradient(to right, rgb(245,140,1), rgb(84,161,29)); color: white; text-align: center; font-size: 12px;">\n                        <span>磁力搜索</span>\n                    </a>\n                    <a id="xunLeiSubtitleBtn" class="menu-btn" style="width: auto; min-width: 84px; height: 28px; line-height: 28px; padding: 0 8px; background: linear-gradient(to left, #375f7c, #2196F3); color: white; text-align: center; font-size: 12px;">\n                        <span>字幕 (迅雷)</span>\n                    </a>\n                    <a id="search-subtitle-btn" class="menu-btn" style="width: auto; min-width: 92px; height: 28px; line-height: 28px; padding: 0 8px; background: linear-gradient(to bottom, #8d5656, rgb(196,159,91)); color: white; text-align: center; font-size: 12px;">\n                        <span>字幕 (SubTitleCat)</span>\n                    </a>\n                </div>\n            </div>\n        ';
        isJavDb && $(".tabs").after(buttonsHtml);
        isJavBus && $("#mag-submit-show").before(buttonsHtml);
        if (isNewSite) {
            var $anchor = (activeAdapter.detailBtnAnchor && $(activeAdapter.detailBtnAnchor).first()) || $();
            if (!$anchor.length) $anchor = $("h1, h2").first();
            if ($anchor.length) $anchor.after(buttonsHtml);
        }
        try {
            window.__jvDetailCarNum = carNum2;
            if (!jvRenderGateOpen()) throw new Error("jv-render-gate");
            const jvDetailStatus = window.__jvStatusMap && window.__jvStatusMap.get(carNum2);
            /* 批 1-4（058 §1.2 条款2）：胶囊默认关，仅开关打开或本体无番号文本时补胶囊。 */
            const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule);
            let detailTitleA = null;
            try { detailTitleA = jvTitleLinkInject(($("h1, h2.title, h2").first()[0]) || document.body, carNum2); } catch (e) {}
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
                    } catch (e) {}
                });
            }
        } catch (e) {}
        $("#favoriteBtn").on("click", (() => this.favoriteOne()));
        $("#filterBtn").on("click", (event => this.filterOne(event)));
        $("#hasDownBtn").on("click", (async () => this.hasDownOne()));
        $("#hasWatchBtn").on("click", (async () => this.hasWatchOne()));
        $("#waitDownBtn2").on("click", (async () => this.waitDownOne()));
        $("#noResBtn").on("click", (async () => this.noResOne()));
        $("#magnetSearchBtn").on("click", (() => {
            let _mh = this.getBean("MagnetHubPlugin");
            if (!_mh) return;
            let magnetHub = _mh.createMagnetHub(pageInfo.carNum);
            layer.open({
                type: 1,
                title: "磁力搜索 " + pageInfo.carNum,
                content: '<div id="magnetHubBox"></div>',
                area: utils.getResponsiveArea([ "60%", "80%" ]),
                scrollbar: !1,
                success: () => {
                    $("#magnetHubBox").append(magnetHub);
                }
            });
        }));
        const highlightMagnetPlugin = isNewSite ? null : this.getBean("HighlightMagnetPlugin"), enableMagnetsFilter = await storageManager.getSetting("enableMagnetsFilter", YES);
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
        /* F-11：SubTitleCat 走服务端 search 参数 —— 必须先 encodeURIComponent，且用归一化后的首选形态
           （完整前缀形态优先）。实测 300MIUM-689 服务端返回 120 行但本地过滤 0 命中，
           原因是服务端按「300MIUM-689」模糊匹配到的是别的片；改发首选形态后仍靠本地 jvCarCodeKey 复核。 */
        $("#search-subtitle-btn").on("click", (event => {
            const _t = (typeof jvSearchTerms === "function") ? jvSearchTerms(carNum2) : [];
            const _q = _t.length ? _t[0] : String(carNum2 == null ? "" : carNum2);
            utils.openPage(`https://subtitlecat.com/index.php?search=${encodeURIComponent(_q)}`, carNum2, !1, event);
        }));
        $("#xunLeiSubtitleBtn").on("click", (() => this.searchXunLeiSubtitle(carNum2)));
        this.showStatus(carNum2).then();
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
        const car = await storageManager.getCar(carNum2), allBtns = Object.values(btns);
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
        let pageInfo = this.getPageInfo();
        await storageManager.saveCar({
            carNum: pageInfo.carNum,
            url: pageInfo.url,
            names: pageInfo.actress,
            actionType: Status_FAVORITE,
            publishTime: pageInfo.publishTime
        });
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
    }
    async hasDownOne() {
        let pageInfo = this.getPageInfo();
        await storageManager.saveCar({
            carNum: pageInfo.carNum,
            url: pageInfo.url,
            names: pageInfo.actress,
            actionType: Status_HAS_DOWN,
            publishTime: pageInfo.publishTime
        });
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
    }
    async hasWatchOne() {
        let pageInfo = this.getPageInfo();
        await storageManager.saveCar({
            carNum: pageInfo.carNum,
            url: pageInfo.url,
            names: pageInfo.actress,
            actionType: Status_HAS_WATCH,
            publishTime: pageInfo.publishTime
        });
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
    }
    async noResOne() {
        let pageInfo = this.getPageInfo();
        await storageManager.saveCar({
            carNum: pageInfo.carNum,
            url: pageInfo.url,
            names: pageInfo.actress,
            actionType: Status_NO_RES,
            publishTime: pageInfo.publishTime
        });
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
    }
    async waitDownOne() {
        let pageInfo = this.getPageInfo();
        await storageManager.saveCar({
            carNum: pageInfo.carNum,
            url: pageInfo.url,
            names: pageInfo.actress,
            actionType: Status_WAIT_DOWN,
            publishTime: pageInfo.publishTime
        });
        this.showStatus(pageInfo.carNum).then();
        window.refresh();
        utils.closePage();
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
            } catch (e) { _lastErr = e; }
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
                success: (layero, index) => {
                    new Tabulator("#xunlei-table-container", {
                        layout: "fitColumns",
                        placeholder: "暂无数据",
                        virtualDom: !0,
                        data: dataList,
                        responsiveLayout: "collapse",
                        responsiveLayoutCollapse: !0,
                        columnDefaults: {
                            headerHozAlign: "center",
                            hozAlign: "center"
                        },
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
                        langs: {
                            "zh-cn": {
                                pagination: {
                                    first: "首页",
                                    first_title: "首页",
                                    last: "尾页",
                                    last_title: "尾页",
                                    prev: "上一页",
                                    prev_title: "上一页",
                                    next: "下一页",
                                    next_title: "下一页",
                                    all: "所有",
                                    page_size: "每页行数"
                                }
                            }
                        }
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
            await storageManager.saveCar({
                carNum: pageInfo.carNum,
                url: pageInfo.url,
                names: pageInfo.actress,
                actionType: Status_FILTER,
                publishTime: pageInfo.publishTime
            });
            this.showStatus(pageInfo.carNum).then();
            window.refresh();
            utils.closePage();
            layer.closeAll();
            this.answerCount = 1;
        } else utils.q(event, `是否屏蔽${pageInfo.carNum}?`, (async () => {
            await storageManager.saveCar({
                carNum: pageInfo.carNum,
                url: pageInfo.url,
                names: pageInfo.actress,
                actionType: Status_FILTER,
                publishTime: pageInfo.publishTime
            });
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
            HotkeyManager.registerHotkey(key, (event => {
                const activeElement = document.activeElement;
                "INPUT" === activeElement.tagName || "TEXTAREA" === activeElement.tagName || activeElement.isContentEditable || (window.isDetailPage ? handler() : (message => {
                    const childIframe = $(".layui-layer-content iframe");
                    if (0 === childIframe.length) return !1;
                    childIframe[0].contentWindow.postMessage(message, "*");
                })(key));
            }));
        };
        window.isDetailPage && window.addEventListener("message", (event => {
            handlers[event.data] && handlers[event.data]();
        }));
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
                numberedContent += `<span style="color:#AAA;">${paddedLineNumber}. </span>${line}\n`;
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

class HistoryPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "tableObj", null);
    }
    getName() {
        return "HistoryPlugin";
    }
    async initCss() {
        return "\n            <style>\n                /* 下拉菜单容器（相对定位） */\n                .sub-btns {\n                    position: relative;\n                    display: inline-block;\n                }\n                \n                /* 下拉菜单内容（默认隐藏） */\n                .sub-btns-menu {\n                    display: none;\n                    position: absolute;\n                    right: 80px;\n                    top:-10px;\n                    background: white;\n                    padding:10px;\n                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);\n                    z-index: 100;\n                    border-radius: 4px;\n                    overflow: hidden;\n                }\n                \n                \n                /* 点击后显示菜单（JS 控制） */\n                .sub-btns-menu.show {\n                    display: flex !important;\n                    flex-direction: column;\n                }\n                \n                .table-link-param {\n                    cursor: pointer;\n                }\n            </style>\n        ";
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
            $(".navbar-end").prepend('<div class="navbar-item has-sub-btns is-hoverable historyBtnBox">\n                    <a id="historyBtn" class="navbar-link nav-btn" style="color: #aade66 !important;padding-right:15px !important;">\n                        鉴定记录\n                    </a>\n                </div>');
            $(".navbar-search").css("margin-left", "0").before('\n                <div class="navbar-item miniHistoryBtnBox">\n                    <a id="miniHistoryBtn" class="navbar-link nav-btn" style="color: #aade66 !important;padding-left:0 !important;padding-right:0 !important;">\n                        鉴定记录\n                    </a>\n                </div>\n            ');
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
        if (isNewSite) {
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
            content: '\n            <div style="padding: 10px 20px; height: 100%;overflow:hidden;"> \n                 <div id="filterBox" style="display: flex;gap: 5px;">\n                    <select id="dataType" style="text-align: center;min-width: 150px;">\n                        <option value="all" selected>所有</option>\n                        <option value="filter">🚫 已屏蔽</option>\n                        <option value="favorite">⭐ 已收藏</option>\n                        <option value="hasDown">📥️ 已下载</option>\n                        <option value="hasWatch">🎬 已观看</option>\n                        <option value="noRes">🔎 暂无资源</option>\n                        <option value="waitDown">⏳ 待下载</option>\n                    </select>\n                    <input id="searchCarNum" type="text" placeholder="搜索番号|演员" style="padding: 4px 5px;">\n                    <a id="clearSearchbtn" class="a-info" style="margin-left: 0">重置</a>\n                </div>\n                <div id="allSelectBox" style="margin-top: 8px;display: none">\n                    <a class="menu-btn multiple-history-deleteBtn" style="background-color:#8c8080; color:white; margin-bottom: 5px;"> <span>✂️ 移除</span> </a>\n                    <a class="menu-btn multiple-history-hasWatchBtn" style="background-color:#d7a80c;margin-bottom: 5px">🎬 已观看</a>\n                    <a class="menu-btn multiple-history-waitDownBtn2" style="background-color:#e8ab39;margin-bottom: 5px">⏳ 待下载</a>\n                    <a class="menu-btn multiple-history-noResBtn" style="background-color:#7f7f7f;margin-bottom: 5px">🔎 暂无资源</a>\n                    <a class="menu-btn multiple-history-hasDownBtn" style="background-color:#7bc73b;margin-bottom: 5px">📥️ 已下载</a>\n                    <a class="menu-btn multiple-history-favoriteBtn" style="background-color:#25b1dc;margin-bottom: 5px">⭐ 收藏</a>\n                    <a class="menu-btn multiple-history-filterBtn" style="background-color:#de3333;margin-bottom: 5px">🚫 屏蔽</a>\n                </div>\n                <div id="table-container" style="margin-top:20px !important; height: calc(100% - 50px); overflow-x:hidden;"></div>\n            </div>\n        ',
            scrollbar: !1,
            shadeClose: !0,
            area: utils.getResponsiveArea([ "70%", "90%" ]),
            anim: -1,
            success: async layero => {
                await this.loadTableData();
                $(".layui-layer-content").on("click", "#clearSearchbtn", (async event => {
                    $("#searchCarNum").val("");
                    $("#dataType").val("all");
                    await this.reloadTable();
                    $("#allSelectBox").hide();
                })).on("focusout keydown", "#searchCarNum", (async event => {
                    if ("focusout" === event.type || "Enter" === event.key) {
                        "Enter" === event.key && event.preventDefault();
                        if ("keydown" === event.type && "Enter" !== event.key) return;
                        await this.reloadTable();
                    }
                })).on("click", ".table-link-param", (async event => {
                    let $targetEl = $(event.currentTarget);
                    $("#searchCarNum").val($targetEl.text());
                    await this.reloadTable();
                })).on("change", "#dataType", (async () => {
                    await this.reloadTable();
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
        this.tableObj.deselectRow();
        this.tableObj.setPage(1);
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
            let selectedRows = this.tableObj.getSelectedData(), handleText = "", handleStatus = "";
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
                        const carRecords = JSON.parse(JSON.stringify(selectedRows));
                        carRecords.forEach((record => {
                            record.actionType = handleStatus;
                        }));
                        await storageManager.saveCarList(carRecords);
                        show.ok("操作成功");
                    }
                    this.tableObj.deselectRow();
                    this.reloadTable().then();
                } catch (e) {
                    console.error(e);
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
                return result1 || result2;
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
    async loadTableData() {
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
                    return `\n                            <div class="action-btns" style="display: flex; gap: 5px;justify-content:center" data-car-num="${item.carNum}" data-href="${item.url ? item.url : ""}">\n                                <div class="sub-btns">\n                                    <a class="menu-btn sub-btns-toggle" style="background-color:#c59d36; color:white; margin-bottom: 5px;">\n                                        <span>✏️ 变更</span>\n                                    </a>\n                                    <div class="sub-btns-menu">\n                                        <a class="menu-btn history-editBtn" style="background-color:#007bff; color:white; margin-bottom: 5px;"> <span>✏️ 编辑</span> </a>\n                                        <a class="menu-btn history-deleteBtn" style="background-color:#8c8080; color:white; margin-bottom: 5px;"> <span>✂️ 移除</span> </a>\n                                        <a class="menu-btn history-hasWatchBtn" style="background-color:#d7a80c;margin-bottom: 5px">🎬 已观看</a>\n                                        <a class="menu-btn history-waitDownBtn2" style="background-color:#e8ab39;margin-bottom: 5px">⏳ 待下载</a>\n                                        <a class="menu-btn history-noResBtn" style="background-color:#7f7f7f;margin-bottom: 5px">🔎 暂无资源</a>\n                                        <a class="menu-btn history-hasDownBtn" style="background-color:#7bc73b;margin-bottom: 5px">📥️ 已下载</a>\n                                        <a class="menu-btn history-favoriteBtn" style="background-color:#25b1dc;margin-bottom: 5px">⭐ 收藏</a>\n                                        <a class="menu-btn history-filterBtn" style="background-color:#de3333;margin-bottom: 5px">🚫 屏蔽</a>\n                                    </div>\n                                </div>\n                                \n                                <a class="menu-btn history-detailBtn" style="background-color:#3397de; color:white; margin-bottom: 5px;"> <span>📄 详情页</span> </a>\n                                \n                            </div>\n                        `;
                }
            } ],
            initialSort: [ {
                column: "updateDate",
                dir: "desc"
            } ],
            locale: "zh-cn",
            langs: {
                "zh-cn": {
                    pagination: {
                        first: "首页",
                        first_title: "首页",
                        last: "尾页",
                        last_title: "尾页",
                        prev: "上一页",
                        prev_title: "上一页",
                        next: "下一页",
                        next_title: "下一页",
                        all: "所有",
                        page_size: "每页行数"
                    }
                }
            }
        });
        this.tableObj.on("rowSelectionChanged", ((data, rows, selected, deselected) => {
            const $allSelectBox = $("#allSelectBox"), $filterBox = $("#filterBox");
            if (data && data.length > 0) {
                $filterBox.hide();
                $allSelectBox.show();
            } else {
                $filterBox.show();
                $allSelectBox.hide();
            }
        }));
        this.tableObj.on("rowDblClick", (function(e, row) {
            row.toggleSelect();
        }));
        this.tableObj.on("tableBuilt", (async () => {}));
    }
    handleDelete(event, carNum2) {
        utils.q(event, `是否移除${carNum2}?`, (async () => {
            await storageManager.removeCar(carNum2);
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
                await this.getBean("Fc2Plugin").openFc2Page(movieId, data.carNum, url);
            } else window.open(url, "_blank"); else utils.openPage(data.url, data.carNum, !1, event);
        }
    }
    async editRecord(item) {
        const initialCarNum = item.carNum, initialNames = item.names || "", initialUrl = item.url || "", initialStatus = item.status, initialRemark = item.remark || "", textareaStyle = "width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; min-height: 60px; overflow-y: hidden;", inputStyle = "width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;", editFormHtml = `\n            <div style="padding: 20px;">\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">番号:</label>\n                    <input type="text" id="edit-carNum" value="${initialCarNum}" style="${inputStyle} background-color: #f0f0f0;" readonly>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">演员 (用空格隔开):</label>\n                    <textarea id="edit-names" style="${textareaStyle}">${initialNames}</textarea>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">状态:</label>\n                    <select id="edit-status" style="width: 100%; padding: 10px; border: 1px solid #ddd;">\n                        <option value="" ${"" === initialStatus ? "selected" : ""}>-- 请选择 --</option>\n                        ${[ {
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
        } ].map((option => `\n                            <option value="${option.value}" ${initialStatus === option.value ? "selected" : ""}>${option.text}</option>\n                        `)).join("")}\n                    </select>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">链接:</label>\n                    <input type="text" id="edit-url" value="${initialUrl}" style="${inputStyle}">\n                </div>\n                \n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">备注:</label>\n                    <textarea id="edit-remark" style="${textareaStyle}">${initialRemark}</textarea>\n                </div>\n            </div>\n        `;
        layer.open({
            type: 1,
            title: `编辑记录: ${initialCarNum}`,
            area: [ "500px", "650px" ],
            content: editFormHtml,
            btn: [ "保存", "取消" ],
            success: (layero, index) => {
                const autoResizeTextarea = $textarea => {
                    $textarea.css("height", "auto");
                    $textarea.css("height", $textarea[0].scrollHeight + 15 + "px");
                }, $namesTextarea = $("#edit-names");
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
                const newNames = $("#edit-names").val().trim(), newStatus = $("#edit-status").val(), newUrl = $("#edit-url").val().trim(), newRemark = $("#edit-remark").val().trim(), updatedRecord = {
                    ...item,
                    names: newNames,
                    actionType: newStatus,
                    url: newUrl,
                    remark: newRemark
                };
                await storageManager.updateCarInfo(updatedRecord);
                this.tableObj.setData();
                layer.close(index);
            }
        });
    }
}

class ReviewPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "floorIndex", 1);
        __publicField(this, "isInit", !1);
    }
    getName() {
        return "ReviewPlugin";
    }
    async handle() {
        $(document).on("click", ".down-115", (async event => {
            const magnet = $(event.currentTarget).data("magnet");
            let loadObj = loading();
            try {
                await this.getBean("WangPan115TaskPlugin").handleAddTask(magnet);
            } catch (e) {
                show.error("发生错误:" + e);
                console.error(e);
            } finally {
                loadObj.close();
            }
        }));
        if (window.isDetailPage) {
            if (isJavDb) {
                const movieId = this.parseMovieId(window.location.href);
                await this.showReview(movieId);
                await this.getBean("RelatedPlugin").showRelated($("#magnets-content"), movieId);
            }
            if (isJavBus) {
                let carNum2 = this.getPageInfo().carNum;
                const matchedItem = (await javDbApi.searchMovieId(carNum2)).find((item => item.carNum.toLowerCase() === carNum2.toLowerCase())), movieId = matchedItem ? matchedItem.movieId : null;
                if (!movieId) return;
                this.showReview(movieId, $("#sample-waterfall")).then();
            }
        }
    }
    async showReview(movieId, $eleBox) {
        const enableLoadReview = await storageManager.getSetting("enableLoadReview", YES), $magnets = $eleBox || $("#magnets-content");
        $magnets.append(`\n            <div style="display: flex; align-items: center; margin: 16px 0; color: #666; font-size: 14px;">\n                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>\n                <span style="padding: 0 10px;" data-tip="想要发表评论? 滑上去, 点击上面的按钮-看过">❓ 评论区</span>\n                <a id="reviewsFold" style="margin-left: 8px; color: #1890ff; text-decoration: none; display: flex; align-items: center;">\n                    <span class="toggle-text">${enableLoadReview === YES ? "折叠" : "展开"}</span>\n                    <span class="toggle-icon" style="margin-left: 4px;">${enableLoadReview === YES ? "▲" : "▼"}</span>\n                </a>\n                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>\n            </div>\n        `);
        $("#reviewsFold").on("click", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $text = $("#reviewsFold .toggle-text"), $icon = $("#reviewsFold .toggle-icon"), isFolded = "展开" === $text.text();
            $text.text(isFolded ? "折叠" : "展开");
            $icon.text(isFolded ? "▲" : "▼");
            if (isFolded) {
                $("#reviewsContainer").show();
                $("#reviewsFooter").show();
                if (!this.isInit) {
                    this.fetchAndDisplayReviews(movieId);
                    this.isInit = !0;
                }
                storageManager.saveSettingItem("enableLoadReview", YES);
            } else {
                $("#reviewsContainer").hide();
                $("#reviewsFooter").hide();
                storageManager.saveSettingItem("enableLoadReview", NO);
            }
        }));
        $magnets.append('<div id="reviewsContainer"></div>');
        $magnets.append('<div id="reviewsFooter"></div>');
        enableLoadReview === YES && await this.fetchAndDisplayReviews(movieId);
    }
    async fetchAndDisplayReviews(movieId) {
        var _a2, _b;
        const $reviewsContainer = $("#reviewsContainer"), $reviewsFooter = $("#reviewsFooter");
        $reviewsContainer.append('<div id="reviewsLoading" style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">获取评论中...</div>');
        const reviewCount = await storageManager.getSetting("reviewCount", 20);
        let dataList = null;
        try {
            dataList = await javDbApi.getReviews(movieId, 1, reviewCount);
        } catch (e) {
            if (((null == (_b = null == (_a2 = e.response) ? void 0 : _a2.data) ? void 0 : _b.error) || e.message || String(e)).includes("簽名已過期")) {
                show.error("生成签名失败, 请检查系统时间及时区是否正确!");
                javDbApi.removeSignature();
            }
            clog.error("获取评论失败:", e);
            console.error("获取评论失败:", e);
        } finally {
            $("#reviewsLoading").remove();
        }
        if (!dataList) {
            $reviewsContainer.append('\n                <div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">\n                    获取评论失败\n                    <a id="retryFetchReviews" href="javascript:;" style="margin-left: 10px; color: #1890ff; text-decoration: none;">重试</a>\n                </div>\n            ');
            $("#retryFetchReviews").on("click", (async () => {
                $("#retryFetchReviews").parent().remove();
                await this.fetchAndDisplayReviews(movieId);
            }));
            return;
        }
        if (0 === dataList.length) {
            $reviewsContainer.append('<div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">无评论</div>');
            return;
        }
        const reviewKeywordList = await storageManager.getReviewFilterKeywordList();
        this.displayReviews(dataList, $reviewsContainer, reviewKeywordList);
        if (dataList.length === reviewCount) {
            $reviewsFooter.html('\n                <button id="loadMoreReviews" style="width:100%; background-color: #e1f5fe; border:none; padding:10px; margin-top:10px; cursor:pointer; color:#0277bd; font-weight:bold; border-radius:4px;">\n                    加载更多评论\n                </button>\n                <div id="reviewsEnd" style="display:none; text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部评论</div>\n            ');
            let currentPage = 1, $loadMoreReviews = $("#loadMoreReviews");
            $loadMoreReviews.on("click", (async () => {
                $loadMoreReviews.text("加载中...").prop("disabled", !0);
                currentPage++;
                let moreData;
                try {
                    moreData = await javDbApi.getReviews(movieId, currentPage, reviewCount);
                } catch (e) {
                    console.error("加载更多评论失败:", e);
                } finally {
                    $loadMoreReviews.text("加载失败, 请点击重试").prop("disabled", !1);
                }
                if (moreData) {
                    this.displayReviews(moreData, $reviewsContainer, reviewKeywordList);
                    if (moreData.length < reviewCount) {
                        $loadMoreReviews.remove();
                        $("#reviewsEnd").show();
                    } else $loadMoreReviews.text("加载更多评论").prop("disabled", !1);
                }
            }));
        } else $reviewsFooter.html('<div style="text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部评论</div>');
    }
    displayReviews(dataList, $container, reviewKeywordList) {
        if (dataList.length) {
            dataList.forEach((item => {
                if (reviewKeywordList.some((keyword => item.content.includes(keyword)))) return;
                const starsHtml = Array(item.score).fill('<i class="icon-star"></i>').join(""), content = item.content.replace(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|\/|magnet:\?[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+|https?:\/\/[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+/g, (match => match.startsWith("ed2k://") ? `\n                            <span style="word-break: break-all;background: #e0f2fe;color:${jvMagnetColor()};">${match}</span>\n                            <button class="button is-info down-115" data-magnet="${match}" style="font-size: 11px">115离线下载</button>\n                        ` : match.startsWith("magnet:") ? `\n                            <a href="${match}" class="a-primary" style="color:${jvMagnetColor()};padding:0; word-break: break-all; white-space: pre-wrap;" target="_blank" rel="noopener noreferrer">${match}</a>\n                            <button class="button is-info down-115" data-magnet="${match}" style="font-size: 11px">115离线下载</button>\n                        ` : match.startsWith("http://") || match.startsWith("https://") ? `\n                            <a href="${match}" class="a-primary" style="padding:0; word-break: break-all; white-space: pre-wrap;" target="_blank" rel="noopener noreferrer">${match}</a>\n                        ` : match)), commentHtml = `\n                <div class="item columns is-desktop" style="display:block;margin-top:6px;background-color:#ffffff;padding:10px;margin-left: -10px;word-break: break-word;position:relative;">\n                    <span style="position:absolute;top:5px;right:10px;color:#999;font-size:12px;">#${this.floorIndex++}楼</span>\n                    ${item.username} &nbsp;&nbsp; <span class="score-stars">${starsHtml}</span> \n                    <span class="time">${utils.formatDate(item.created_at)}</span> \n                    &nbsp;&nbsp; 点赞:${item.likes_count}\n                    <p class="review-content" style="margin-top: 5px;"> ${content} </p>\n                </div>\n            `;
                $container.append(commentHtml);
            }));
            this.rightClickFilter();
        }
    }
    async rightClickFilter() {
        await storageManager.getSetting("enableTitleSelectFilter", YES) === YES && utils.rightClick(document.body, ".review-content", (async event => {
            const selectedText = window.getSelection().toString();
            if (selectedText) {
                event.preventDefault();
                await utils.q(event, `是否将 '${selectedText}' 加入评论区关键词?`, (async () => {
                    await storageManager.saveReviewFilterKeyword(selectedText);
                    show.ok("操作成功, 刷新页面后生效");
                }));
            }
        }));
    }
}

class FilterTitleKeywordPlugin extends BasePlugin {
    getName() {
        return "FilterTitleKeywordPlugin";
    }
    async handle() {
        if (!isDetailPage && !isFc2Page) return;
        if (await storageManager.getSetting("enableTitleSelectFilter", YES) !== YES) return;
        let targetSelector;
        isJavDb ? targetSelector = ".title strong, .current-title" : isJavBus ? (targetSelector = "h3") : (targetSelector = isNewSite && activeAdapter && activeAdapter.detailBtnAnchor ? activeAdapter.detailBtnAnchor : "h1, h2");
        utils.rightClick(document.body, targetSelector, (event => {
            const selectedText = window.getSelection().toString();
            if (selectedText) {
                event.preventDefault();
                let tempEvent = {
                    clientX: event.clientX,
                    clientY: event.clientY + 80
                };
                utils.q(tempEvent, `是否屏蔽标题关键词 ${selectedText}?`, (async () => {
                    await storageManager.saveTitleFilterKeyword(selectedText);
                    window.refresh();
                    utils.closePage();
                }));
            }
        }));
    }
}

const categoryMap = {
    p: "可播放",
    s: "單體作品",
    d: "含磁鏈",
    c: "含字幕",
    1: "高中女生",
    2: "其他戀物癖",
    3: "眼鏡",
    4: "制服外套",
    5: "美少女",
    6: "白人",
    7: "處女",
    8: "精選綜合",
    9: "國外進口",
    10: "4小時以上作品",
    11: "戲劇",
    12: "成人電影",
    13: "性愛",
    14: "乳交",
    15: "熟女",
    16: "婆婆",
    17: "巨乳",
    18: "中出",
    19: "蘿莉塔",
    20: "已婚婦女",
    21: "凌辱",
    22: "無毛",
    23: "淫亂真實",
    24: "多P",
    25: "69",
    26: "介紹影片",
    27: "藝人",
    28: "單體作品",
    29: "捆綁",
    30: "女大學生",
    31: "緊縛",
    32: "偶像",
    33: "學校作品",
    34: "妄想",
    36: "淫語",
    37: "女上位",
    38: "自慰",
    39: "跳蛋",
    41: "輪姦",
    42: "放尿",
    43: "角色扮演",
    44: "姐姐",
    45: "第一人稱攝影",
    46: "顏射",
    47: "各種職業",
    48: "蕩婦",
    49: "內衣",
    50: "玩具",
    51: "出軌",
    52: "強姦",
    53: "監禁",
    54: "亂倫",
    55: "母親",
    56: "溫泉",
    57: "美臀",
    58: "制服",
    60: "SM",
    61: "足交",
    62: "高挑",
    63: "M男",
    64: "女同性戀",
    65: "苗條",
    66: "戶外",
    67: "辣妹",
    68: "潮吹",
    69: "按摩",
    70: "妓女",
    71: "乳液",
    72: "口交",
    73: "舔陰",
    74: "肛門・肛交",
    75: "跳舞",
    76: "按摩棒",
    77: "手指插入",
    78: "水手服",
    79: "羞恥",
    80: "首次亮相",
    81: "吞精",
    82: "明星臉",
    83: "薄馬賽克",
    84: "泳裝",
    85: "數位馬賽克",
    86: "企畫",
    87: "投稿",
    88: "業餘",
    89: "裸體圍裙",
    90: "女優按摩棒",
    91: "美乳",
    92: "孕婦",
    93: "拘束",
    94: "調教",
    95: "和服，喪服",
    96: "女忍者",
    97: "紀錄片",
    98: "巨大陰莖",
    99: "身體意識",
    100: "母乳",
    101: "新娘，年輕妻子",
    102: "手淫",
    103: "戀物癖",
    104: "胖女人",
    105: "大小姐",
    106: "連褲襪",
    107: "戀腿癖",
    108: "秘書",
    109: "戀乳癖",
    110: "濫交",
    111: "惡作劇",
    112: "獵豔",
    113: "女傭",
    114: "OL",
    115: "護士",
    116: "貓耳女",
    117: "去背影片",
    118: "角色扮演者",
    120: "插入異物",
    121: "獨立製作",
    123: "深喉",
    124: "接吻",
    125: "短裙",
    126: "學校泳裝",
    127: "運動短褲",
    128: "運動",
    129: "迷你裙",
    130: "倒追",
    131: "大屁股",
    132: "女同接吻",
    133: "賽車女郎",
    134: "瘦小身型",
    135: "美容院",
    136: "家教",
    137: "黑人演員",
    138: "灌腸",
    139: "妹妹",
    140: "寡婦",
    141: "拳交",
    142: "女醫生",
    143: "浴衣",
    144: "老闆娘，女主人",
    145: "偷窺",
    146: "平胸",
    147: "變性者",
    148: "主觀視角",
    149: "奴隸",
    150: "戰鬥行動",
    151: "女戰士",
    152: "特效",
    153: "女主播",
    154: "校服",
    155: "藥物",
    156: "猥褻穿著",
    157: "白天出軌",
    158: "女教師",
    159: "露出",
    160: "流汗",
    161: "16小時以上作品",
    162: "性騷擾",
    163: "其他學生",
    164: "故事集",
    165: "洗澡",
    166: "肌肉",
    168: "局部特寫",
    169: "模特兒",
    170: "立即口交",
    171: "汽車性愛",
    172: "格鬥家",
    173: "情侶",
    175: "經典",
    176: "催眠",
    177: "緊身衣",
    178: "戀愛",
    179: "鴨嘴",
    180: "糞便",
    181: "娃娃",
    182: "蘿莉角色扮演",
    184: "爛醉如泥的",
    185: "魔鬼系",
    187: "處男",
    188: "展場女孩",
    189: "重印版",
    190: "禮儀小姐",
    191: "歷史劇",
    192: "女裝人妖",
    194: "寫真偶像",
    195: "飲尿",
    196: "殘忍畫面",
    197: "騎乗位",
    198: "絲襪、過膝襪",
    199: "泡泡襪",
    200: "性感的",
    201: "女檢察官",
    202: "排便",
    203: "空中小姐",
    204: "講師",
    206: "曬黑",
    207: "旗袍",
    209: "食糞",
    211: "雙性人",
    212: "VR",
    213: "感謝祭",
    216: "兔女郎",
    217: "超乳",
    218: "全裸",
    221: "正太控",
    223: "女祭司",
    224: "服務生",
    225: "脫衣",
    227: "3D",
    230: "動畫人物",
    232: "子宮頸",
    233: "伴侶",
    234: "觸手",
    236: "給女性觀眾",
    237: "車掌小姐",
    238: "原作改編",
    242: "訪問",
    243: "正常",
    244: "奇異的",
    245: "女兒",
    246: "年輕女孩",
    248: "迷你裙警察",
    249: "蠻橫嬌羞",
    250: "教學",
    253: "恐怖",
    254: "西洋片",
    258: "性轉換·女體化",
    264: "公主",
    265: "童年朋友",
    266: "科幻",
    267: "行動",
    270: "修女",
    271: "綜合短篇",
    273: "滑稽模仿",
    274: "飛特族",
    277: "男同性戀",
    280: "男性",
    282: "亞洲女演員",
    284: "冒險",
    285: "模擬",
    291: "韓國",
    292: "愛好，文化",
    293: "偷窺",
    296: "懸疑",
    297: "COSPLAY服飾",
    300: "形象俱樂部",
    305: "友誼",
    311: "R-15",
    312: "美少女電影",
    314: "感官作品",
    315: "導尿",
    316: "亞洲",
    318: "暗黑系",
    323: "天賦",
    325: "觸摸打字",
    330: "素人作品",
    335: "HDTV",
    338: "素人",
    339: "美腳",
    340: "剃毛",
    341: "痴漢",
    342: "二穴同入",
    343: "被外國人幹",
    344: "刺青紋身",
    345: "無碼流出",
    346: "蒙面・面罩",
    347: "4K",
    348: "無碼破解",
    349: "黑白配",
    350: "唾液敷面",
    351: "綜藝",
    352: "高跟鞋",
    353: "乳釘、穿孔、乳環",
    354: "兩女一男",
    355: "兩男兩女",
    356: "兩男一女",
    357: "口球",
    358: "靴子",
    360: "絕頂高潮",
    361: "運動",
    362: "純欲",
    363: "御宅族",
    364: "輔助自慰",
    365: "老太婆",
    366: "老年男性",
    367: "心理驚悚",
    368: "打屁股",
    369: "夫妻交換",
    370: "養尊處優",
    371: "拉拉隊",
    372: "假陽具",
    373: "約會",
    374: "不穿內褲",
    375: "不穿胸罩",
    376: "後入",
    377: "媽媽的朋友",
    378: "瑜伽·健身",
    379: "白眼失神",
    380: "鼻鉤",
    381: "共演",
    382: "蠟燭",
    383: "養女",
    384: "女王",
    385: "搔癢",
    386: "經歷告白",
    387: "濕身",
    388: "多毛",
    389: "站立後入",
    2001: "2001",
    2002: "2002",
    2003: "2003",
    2004: "2004",
    2005: "2005",
    2006: "2006",
    2007: "2007",
    2008: "2008",
    2009: "2009",
    2010: "2010",
    2011: "2011",
    2012: "2012",
    2013: "2013",
    2014: "2014",
    2015: "2015",
    2016: "2016",
    2017: "2017",
    2018: "2018",
    2019: "2019",
    2020: "2020",
    2021: "2021",
    2022: "2022",
    2023: "2023",
    2024: "2024",
    2025: "2025",
    "lt-45": "45分鍾以內",
    "45-90": "45-90分鍾",
    "90-120": "90-120分鍾",
    "gt-120": "120分鍾以上"
};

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
            const taskPlugin = this.getBean("TaskPlugin");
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
        const taskPlugin = this.getBean("TaskPlugin"), lastCheckBlacklistTimeStr = localStorage.getItem(taskPlugin.lastCheckBlacklistTimeKey) || "无", checkBlacklist_intervalTime = await storageManager.getSetting("checkBlacklist_intervalTime", 12);
        this.checkBlacklist_ruleTime = await storageManager.getSetting("checkBlacklist_ruleTime", 8760);
        $("#checkBlacklistBtn").attr("data-tip", `上次检测时间: ${lastCheckBlacklistTimeStr}; 检测间隔时间: ${checkBlacklist_intervalTime}小时`);
    }
    async openBlacklistDialog() {
        const taskPlugin = this.getBean("TaskPlugin"), settingObj = await storageManager.getSetting();
        let html = `\n            <div style="padding: 10px 20px; height: 100%;overflow:hidden;"> \n                 <div style="display: flex;justify-content: space-between;">\n                    <div style="display: flex; gap:5px">\n                        <a id="checkBlacklistBtn" class="a-danger" data-tip="上次检测时间: ${localStorage.getItem(taskPlugin.lastCheckBlacklistTimeKey) || "无"}; 检测间隔时间: ${settingObj.checkBlacklist_intervalTime}小时">${this.blacklistSvg} &nbsp;手动检测黑名单</a>\n                        <a class="a-info" id="toSetting">${this.settingSvg} &nbsp;&nbsp; 配置</a>\n                    </div>\n                    <div style="display: flex; gap:5px">\n                        <select id="dataType" style="text-align: center;min-width: 150px;">\n                            <option value="" selected>所有</option>\n                            <option value="actor">男演员</option>\n                            <option value="actress">女演员</option>\n                            <option value="虚拟演员">虚拟演员</option>\n                        </select>\n                        <select id="statusType" style="text-align: center;min-width: 150px;">\n                            <option value="" selected>--检测状态--</option>\n                            <option value="normal">正常检测</option>\n                            <option value="stop">停止检测</option>\n                        </select>\n                        <select id="urlType" data-tip="在演员页屏蔽时,是否选择了分类" style="text-align: center;min-width: 150px; ${isJavDb ? "" : "display: none;"}">\n                            <option value="" selected>--屏蔽类型--</option>\n                            <option value="hasT">按所选分类屏蔽</option>\n                            <option value="noT">所有分类</option>\n                        </select>\n                        <input id="searchValue" type="text" placeholder="搜索演员" style="padding: 4px 5px;">\n                        <a id="cleanQueryBtn" class="a-info" style="margin-left: 0">重置</a>\n                    </div>\n\n                 </div>\n                 <div id="table-container" style="margin-top:20px !important; height: calc(100% - 50px);"></div>\n            </div>\n        `;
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
                    this.getBean("SettingPlugin").openSettingDialog("task-panel", (() => {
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
        const taskPlugin = this.getBean("TaskPlugin"), blacklist = await storageManager.getBlacklist(), blacklistCarList = await storageManager.getBlacklistCarList(), searchValue = $("#searchValue").val(), statusType = $("#statusType").val(), $dataType = $("#dataType"), dataType = $dataType.val(), urlType = $("#urlType").val(), blacklistCount = blacklist.length;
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
        $dataType.html(`\n            <option value="">所有 (${blacklistCount})</option>\n            <option value="actor">男演员 (${actorCount})</option>\n            <option value="actress">女演员 (${actressCount})</option>\n            <option value="虚拟演员">虚拟演员 (${noStarCount})</option>\n        `);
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
    async loadTableData() {
        this.checkBlacklist_ruleTime = await storageManager.getSetting("checkBlacklist_ruleTime") || 8760;
        const tableData = await this.getTableData();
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
                            console.log(sortedPrefixList);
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
            langs: {
                "zh-cn": {
                    pagination: {
                        first: "首页",
                        first_title: "首页",
                        last: "尾页",
                        last_title: "尾页",
                        prev: "上一页",
                        prev_title: "上一页",
                        next: "下一页",
                        next_title: "下一页",
                        all: "所有",
                        page_size: "每页行数"
                    }
                }
            }
        });
    }
    getCurrentStarUrl() {
        let urlWithoutSortType = window.location.href.replace(/([&?])sort_type=[^&]+(&|$)/, "$1");
        urlWithoutSortType = urlWithoutSortType.replace(/[&?]$/, "");
        urlWithoutSortType = urlWithoutSortType.replace(/\?&/, "?");
        let urlWithoutPageNumber = urlWithoutSortType;
        urlWithoutPageNumber = urlWithoutPageNumber.replace(/([&?])page=\d+(&|$)/, "$1");
        urlWithoutPageNumber = urlWithoutPageNumber.replace(/[&?]$/, "");
        urlWithoutPageNumber = urlWithoutPageNumber.replace(/\?&/, "?");
        urlWithoutPageNumber = urlWithoutPageNumber.replace(/\/(\d+)(?:\/(\d+))?(\?|$)/, ((match, id, page, suffix) => void 0 !== page ? `/${id}${suffix}` : match));
        return urlWithoutPageNumber;
    }
    parseUrlId(url) {
        if (!url) throw new Error("url未传入");
        return new URL(url).pathname.split("/").filter((segment => "" !== segment.trim())).pop();
    }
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
                if (await storageManager.getCar(carNum2)) continue;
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
            const pageNum = utils.getUrlParam(nextPageLink, "page") || 0, beyond60Plugin = this.getBean("Beyond60Plugin");
            if (isJavDb && beyond60Plugin && pageNum > 60) {
                let {html: html, nextUrl: nextUrl, hasMore: hasMore} = await beyond60Plugin.handleBeyond60(nextPageLink), mergeHtml = `\n                    <div class ='movie-list'>${html}</div>\n                    ${nextUrl ? `<a class="pagination-next" href="${nextUrl}"></a>` : ""}\n                `;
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
            let tempIsJavBus = !1, selectorType = "javdb";
            if ($dom.text().includes("javbus")) {
                tempIsJavBus = !0;
                selectorType = "javbus";
            }
            tempIsJavBus && $dom.find(".avatar-box").length > 0 && $dom.find(".avatar-box").parent().remove();
            movieList = $dom.find(this.getSelector(selectorType).requestDomItemSelector);
            nextPageLink = $dom.find(this.getSelector(selectorType).nextPageSelector).attr("href");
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
            let $el = $(".main-tabs, .tabs"), addBlacklistBtnText = "加入黑名单", addBlacklistBtnColor = "#d22020", otherCss = "", blacklistItem = null;
            if (isStarPage) {
                $el = $(".toolbar, .section-addition").filter(":last");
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
            isFc2Page2 ? $el = $("h2.section-title") : otherCss = "flex-grow:1;";
            const jhs_sortMethod = localStorage.getItem("jhs_sortMethod"), sortText = "当前排序方式: " + ("rateCount" === jhs_sortMethod ? "评价人数" : "date" === jhs_sortMethod ? "时间" : "默认");
            $el.append(`\n                <div style="display: flex;align-items: center; ${otherCss} ">\n                    <a id="waitCheckBtn" class="menu-btn main-tab-btn" data-tip="打开未鉴定的列表项, 并自动播放视频" style="background-color:#56c938 !important; ${showWaitCheckBtn === NO ? "display: none" : ""}"><span>打开待鉴定</span></a>\n                    <a id="waitDownBtn" class="menu-btn main-tab-btn" style="background-color:#2caac0 !important; ${showWaitDownBtn === NO ? "display: none" : ""}"><span>打开已收藏</span></a>\n                    ${isStarPage ? `\n                     <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>\n                     <a id="filterAllVideo" class="menu-btn main-tab-btn" style="background-color:#e8ab39 !important;margin-right: 30px!important;" data-tip="一键屏蔽已选分类的视频列表至鉴定记录中"><span>一键屏蔽所有作品</span></a>\n                    ` : ""}\n                    ${currentHref.includes("/tags") ? `\n                      <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>\n                    ` : ""}\n                </div>\n                <div style="display: flex;align-items: center;">\n                    <a id="newVideoBtn" class="menu-btn main-tab-btn" style="background-color:#2c6cc0 !important;"><span>新作品检测 (<span id="newVideoCount">0</span>)</span></a>\n                    <a id="blacklistBtn" class="menu-btn main-tab-btn" style="background-color:#34393f !important;"><span>演员黑名单</span></a>\n                    ${isSearchPage || isFc2Page2 ? "" : `<a id="sort-toggle-btn" class="menu-btn main-tab-btn" style="background-color:#8783ab !important;"> ${sortText} </a><a id="jv-resort-btn" class="menu-btn main-tab-btn" style="background-color:#5b8c00 !important;"> 按人数重排序 </a>`}\n                </div>\n            `);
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
            $(".masonry").parent().prepend(`\n                <div style="margin: 10px; display: flex;">\n                    <a id="waitCheckBtn" class="menu-btn main-tab-btn" style="background-color:#56c938 !important; ${showWaitCheckBtn === NO ? "display: none" : ""}"><span>打开待鉴定</span></a>\n                    <a id="waitDownBtn" class="menu-btn main-tab-btn" style="background-color:#2caac0 !important; ${showWaitDownBtn === NO ? "display: none" : ""}"><span>打开已收藏</span></a>\n                    \n                    ${isStarPage ? `    \n                        <a id="addBlacklistBtn" class="menu-btn main-tab-btn" style="background-color:${addBlacklistBtnColor} !important;" data-tip="将演员加入黑名单, 后续有作品更新也会纳入屏蔽中"><span>${addBlacklistBtnText}</span></a>\n                        <a id="filterAllVideo" class="menu-btn main-tab-btn" style="background-color:#e8ab39 !important;" data-tip="一键屏蔽已选分类的视频列表至鉴定记录中"><span>一键屏蔽所有作品</span></a>\n                    ` : '<a id="blacklistBtn" class="menu-btn main-tab-btn" style="background-color:#34393f !important;"><span>演员黑名单</span></a>'}\n                </div>\n            `);
        }
        const newVideoPlugin = window.pluginManager.getBean("NewVideoPlugin");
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
            this.getBean("NewVideoPlugin").openDialog();
        }));
        $("#blacklistBtn").on("click", (event => {
            this.getBean("BlacklistPlugin").openBlacklistDialog();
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
            const ld = loading();
            try { await jvResortByPeopleCount(); }
            catch (e) { console.error("[B键重排序]", e); show.error("重排序失败"); }
            finally { ld.close(); }
        }));
        const blacklistPlugin = this.getBean("BlacklistPlugin");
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
        if ("default" === method) $items.sort((function(a, b) {
            return $(a).data("original-index") - $(b).data("original-index");
        })).appendTo($container); else {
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
                this.getBean("Fc2Plugin").openFc2Page(movieId, carNum2, aHref);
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
                await this.getBean("Fc2Plugin").openFc2Page(movieId, carNum2, url);
            } else window.open(url);
            clog.debug("打开已收藏", carNum2, url);
        }
    }
}

// 批次二 NEW-02 彻底修复：翻译请求走专用 GM_xmlhttpRequest（不再经页面 GM_xmlhttpRequest 抽象的
// 重试/重定向判定），显式 @connect 两个 Google 翻译域名；不再内置硬编码 Google API key，
// 用户在设置 translateApiKey 填入自己的 key 才走 translate-pa；未填时自动降级到免 key 的
// translate.googleapis.com/translate_a/single（Google 网页版翻译端点）。
// 两条路径均失败时抛出可诊断错误，调用方 translate() 的 catch 只记一条 console.error。
function jvGmGetText(url, timeoutMs) {
    return new Promise((function(resolve, reject){
        try {
            GM_xmlhttpRequest({
                method: "GET",
                url: url,
                timeout: timeoutMs || 8000,
                onload: function(resp){
                    if (resp && resp.status >= 200 && resp.status < 300) resolve(resp.responseText || "");
                    else reject(new Error("HTTP " + (resp ? resp.status : "?")));
                },
                onerror: function(e){ reject(new Error(e && e.error ? e.error : "GM_xmlhttpRequest onerror")); },
                ontimeout: function(){ reject(new Error("请求超时")); }
            });
        } catch (e) { reject(e); }
    }));
}
const translateText = async (text, sourceLang = "ja", targetLang = "zh-CN") => {
    if (!text) throw new Error("翻译文本不能为空");
    // 不再硬编码 Google key；未配置时降级到无需 key 的网页版端点。
    const apiKey = (await storageManager.getSetting("translateApiKey", "")) || "";
    const fetchWithKey = async () => {
        if (!apiKey) throw new Error("未配置翻译 API key");
        const url = "https://translate-pa.googleapis.com/v1/translate?" + new URLSearchParams({
            "params.client": "gtx",
            dataTypes: "TRANSLATION",
            key: apiKey,
            "query.sourceLanguage": sourceLang,
            "query.targetLanguage": targetLang,
            "query.text": text
        });
        const res = JSON.parse(await jvGmGetText(url, 8000));
        if (!res || !res.translation) throw new Error("接口未返回译文");
        return res.translation;
    };
    const fetchKeyless = async () => {
        const url = "https://translate.googleapis.com/translate_a/single?" + new URLSearchParams({
            client: "gtx",
            sl: sourceLang,
            tl: targetLang,
            dt: "t",
            q: text
        });
        const res = JSON.parse(await jvGmGetText(url, 8000));
        const seg = res && Array.isArray(res[0]) && res[0][0];
        const out = Array.isArray(seg) ? seg.map((function(p){ return Array.isArray(p) && p[0] ? p[0] : ""; })).join("") : "";
        if (!out) throw new Error("接口未返回译文");
        return out;
    };
    const errors = [];
    for (const fn of [fetchWithKey, fetchKeyless]) {
        try { return await fn(); } catch (e) { errors.push(e && e.message ? e.message : String(e)); }
    }
    throw new Error("翻译失败（请在设置项填入有效 translateApiKey，或允许 GM 跨域访问翻译域名）：" + errors.join(" / "));
}, TAG_STYLES = {
    IS_FILTERED: {
        text: "🚫 已屏蔽",
        color: "#de3333",
        reasonType: "单番号屏蔽",
        isCounted: !0,
        countKey: "currentPageFilterCount"
    },
    IS_RULE_FILTERED: {
        text: "⛔ 规则屏蔽",
        color: "#8e44ad",
        reasonType: "番号规则屏蔽",
        isCounted: !0,
        countKey: "currentPageCodeRuleFilterCount"
    },
    IS_FAVORITE: {
        text: "⭐ 已收藏",
        color: "#25b1dc",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageFavoriteCount"
    },
    IS_HAS_DOWN: {
        text: "📥️ 已下载",
        color: "#7bc73b",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageHasDownCount"
    },
    IS_HAS_WATCH: {
        text: "🎬 已观看",
        color: "#d7a80c",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageHasWatchCount"
    },
    IS_KEYWORD_FILTER: {
        text: "❌ 关键词屏蔽",
        color: "#de3333",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageKeywordFilterCount"
    },
    IS_ACTOR_FILTER: {
        text: "♂️ 男演员屏蔽",
        color: "#b22222",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageActorFilterCount"
    },
    IS_ACTRESS_FILTER: {
        text: "♀️ 女演员屏蔽",
        color: "#cd5c5c",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageActorFilterCount"
    },
    IS_NO_RES: {
        text: "🔎 暂无资源",
        color: "#7f7f7f",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageNoResourceCount"
    },
    IS_WAIT_DOWN: {
        text: "⏳ 待下载",
        color: "#e8ab39",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageWaitDownCount"
    },
    IS_WAIT_CHECK: {
        text: "",
        color: "",
        reasonType: "",
        isCounted: !0,
        countKey: "currentPageWaitCheckCount"
    }
};

/* === V2 规则屏蔽(#8)：番号前缀规则判定，复用归档 isCodeRuleBlocked 算法（keyOf 用简化归一，不移植 Z14） === */
function codeRuleKey(s) {
    return String(s == null ? "" : s).trim().toUpperCase().replace(/\s+/g, "");
}
function isCodeRuleBlocked(carNum, rules) {
    const list = Array.isArray(rules) ? rules : [], target = codeRuleKey(carNum);
    for (let i = 0; i < list.length; i++) {
        const r = list[i], prefix = (typeof r === "string") ? r : (r && (r.prefix != null ? r.prefix : (r.code != null ? r.code : "")));
        const pk = codeRuleKey(prefix);
        if (!pk) continue;
        if (target.indexOf(pk) === 0) return String(prefix);
        const bare = pk.replace(/^\d+/, "");
        if (bare && bare !== pk && target.indexOf(bare) === 0) return String(prefix);
    }
    return null;
}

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
        __publicField(this, "cache", localStorage.getItem("jhs_translate") ? JSON.parse(localStorage.getItem("jhs_translate")) : {});
        __publicField(this, "writeQueue", Promise.resolve());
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
        const observer = new MutationObserver((async mutations => {
            observer.disconnect();
            try {
                if (window.__jvResorting) return;
                this.replaceHdImg();
                this.addJumpPageControl();
                this.fixBusTitleBox();
                await this.doFilter();
                await this.getBean("ListPageButtonPlugin").sortItems();
                this.getBean("CoverButtonPlugin").addSvgBtn().then();
                $(this.getSelector().itemSelector + " a").attr("target", "_blank");
                this.getBean("AutoPagePlugin").checkLoad();
            } finally {
                observer.observe(targetNode, config);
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
    async doFilter() {
        if (!window.isListPage) return;
        let movieList = $(this.getSelector().itemSelector).toArray();
        if (movieList.length) {
            await this.filterMovieList(movieList);
            const _wpMatch = this.getBean("WangPan115MatchPlugin");
            if (_wpMatch) await _wpMatch.matchMovieList(movieList);
            isJavBus && await this.getBean("BusImgPlugin").logImageHeightsByRow();
        }
    }
    async filterMovieList(movieList) {
        utils.time("累计耗费时间");
        utils.time("读取数据耗时");
        const [carList, filterKeywordList, blacklist, blacklistCarList, settingObj, codeRules] = await Promise.all([ storageManager.getCarList(), storageManager.getTitleFilterKeyword(), storageManager.getBlacklist(), storageManager.getBlacklistCarList(), storageManager.getSetting(), storageManager.getCodeFilterRules() ]), t1 = utils.time("读取数据耗时"), carNumSets = carList.reduce(((dataMap, item) => {
            const statusKey = item.status;
            dataMap.hasOwnProperty(statusKey) && dataMap[statusKey].add(item.carNum.toLowerCase());
            return dataMap;
        }), {
            [Status_FILTER]: new Set,
            [Status_NO_RES]: new Set,
            [Status_FAVORITE]: new Set,
            [Status_HAS_DOWN]: new Set,
            [Status_HAS_WATCH]: new Set,
            [Status_WAIT_DOWN]: new Set
        });
        utils.time("组装数据耗时");
        const starIdToRoleMap = new Map(blacklist.map((item => [ item.starId, item.role ]))), {actorCarNumToNameMap: actorCarNumToNameMap, actressCarNumToNameMap: actressCarNumToNameMap} = blacklistCarList.reduce(((dataMap, carItem) => {
            const role = starIdToRoleMap.get(carItem.starId);
            if (!role) {
                clog.error("黑名单数据源丢失演员信息", carItem);
                return dataMap;
            }
            const targetMap = "actor" === role ? dataMap.actorCarNumToNameMap : dataMap.actressCarNumToNameMap;
            targetMap.has(carItem.carNum) || targetMap.set(carItem.carNum, carItem.names);
            return dataMap;
        }), {
            actorCarNumToNameMap: new Map,
            actressCarNumToNameMap: new Map
        }), t2 = utils.time("组装数据耗时"), settings = {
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
        await Promise.all(movieList.map((async ele => {
            let $box2 = $(ele);
            if (isJavBus && $box2.find(".avatar-box").length > 0) return;
            const {carNum: carNum2, title: title} = this.getBoxCarInfo($box2), {filter: filter, noRes: noRes, favorite: favorite, hasDown: hasDown, hasWatch: hasWatch, waitDown: waitDown} = carNumSets, lowerCarNum = carNum2.toLowerCase(), lowerTitle = title.toLowerCase();
            lowerTitle || clog.warn(`${carNum2} 无标题`);
            const isFavorite = favorite.has(lowerCarNum), isNoRes = noRes.has(lowerCarNum), isHasDown = hasDown.has(lowerCarNum), isHasWatch = hasWatch.has(lowerCarNum), isWaitDown = waitDown.has(lowerCarNum), isFiltered = filter.has(lowerCarNum), isFilterActorMale = actorCarNumToNameMap.has(carNum2), isFilterActorFemale = actressCarNumToNameMap.has(carNum2), isFilterActor = isFilterActorMale || isFilterActorFemale, foundKeyword = filterKeywordList.find((kw => lowerTitle.includes(kw.toLowerCase()) || lowerCarNum.startsWith(kw.toLowerCase()))), isFilterKeyword = !!foundKeyword, codeRuleHit = isCodeRuleBlocked(carNum2, codeRules), isCodeRule = codeRuleHit !== null;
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
            let tag = TAG_STYLES.IS_WAIT_CHECK, filterReason = null;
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
            filterReason || (filterReason = tag.reasonType);
            tag.isCounted && this[tag.countKey]++;
            this.currentPageTotalCount++;
            $box2.find(".status-tag").remove();
            const tagPositionCss = "rightTop" === settings.tagPosition ? "right: 0; top:5px;" : "left: 0; top:5px;";
            if (tag.text) {
                /* R-39 之二（用户 m00003 截图里的状态其实是「还没按 EE」的原样列表）：
                   原来新站点也用 position:absolute + right:0/top:5px，而 sukebei 的 tagSel 是整格
                   td:nth-child(2)（实测宽 821px），徽标就浮到整格右边缘、压在标题文字上。
                   新站点改成行内静态徽标，直接跟在标题 <a> 后面，读作「标题… 📥已下载」，
                   既不遮字也不会飘走；此时番号链接还没注入（要按 EE），所以只能以标题 <a> 为锚。
                   EE 之后 jvInjectCard 会把同一个徽标再挪到番号右侧（见那里的 data-jv-tag-inline 分支）。 */
                const newSiteTagCss = "margin-right: 0; margin-left: 8px; border-radius:10px; position:static; "
                    + "vertical-align: middle; color:#fff !important; text-decoration:none; "
                    + "background-color: " + tag.color + " !important;";
                /* data-jv-tag-inline 让 jvBindDelegates 里的点击拦截生效：徽标现在物理上落在站点的 <a> 里，
                   不拦的话点徽标会跳去 sukebei 详情页（EE 之后 jvInjectCard 会复用同一个属性）。 */
                const tagHtml = isNewSite ? `<span class="tag is-success status-tag" data-jv-tag-inline="1" data-tip="${filterReason}" title=""\n                        style="${newSiteTagCss}">\n                        ${tag.text}\n                    </span>` : ((isJavDb) ? `<span class="tag is-success status-tag" data-tip="${filterReason}" title=""\n                        style="margin-right: 5px; border-radius:10px; position:absolute; \n                        z-index:10; background-color: ${tag.color} !important; ${tagPositionCss}">\n                        ${tag.text}\n                    </span>` : `<a class="a-primary status-tag" data-tip="${filterReason}"  title=""\n                        style="margin-right: 5px; padding: 0 5px; color: #fff !important; border-radius:10px; position:absolute; \n                        z-index:10; background-color: ${tag.color} !important; ${tagPositionCss}">\n                        <span class="tag" style="color:#fff !important;">${tag.text}</span>\n                    </a>`);
                /* R-23（真机 javdb 首页：.movie-list .item 共 50 个，其中 10 个没有 .tags 容器，
                   而番号库里状态非空的 3 张（HUNTB-231 favorite / ATID-549 hasDown / WAAA-303 favorite）全都丢了角标）。
                   原因：jQuery 空集合 .append() 静默无操作，徽标就凭空消失。
                   这里补三级回落：.tags → .cover（封面容器，正好是用户要的「封面右上角」）→ 卡片本体。 */
                isNewSite ? (function(){
                    /* R-39 之二：徽标位置必须「紧跟番号」，不能 append 到整格末尾 —— sukebei 的标题是
                       <a> 里一长串 nowrap 文字（实测 794px，远超 821px 的 td 的可见宽度并被 overflow:hidden 裁掉），
                       append 到 <a> 后面会落到被裁掉的区域、只剩半截；absolute 更是飘到整格最右。
                       正确落点是把 <a> 的文本节点从番号末尾切开，把徽标插进切口里，
                       于是「VENX-387 📥已下载 トラベラーズ…」永远可见。
                       找不到番号（少数行标题不带番号）才退回 <a> 之后。 */
                    var $h = activeAdapter.tagSel ? $box2.find(activeAdapter.tagSel).first() : $();
                    if (!$h.length) $h = $box2;
                    var anchor = $h.find("a").first()[0] || null;
                    var node = $($.parseHTML(tagHtml))[0];
                    if (!anchor || !anchor.parentNode) { $h.append(node); return; }
                    var re2 = null;
                    try { re2 = jvTitleCodeRe(carNum2); } catch (e) {}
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
                        } catch (e2) {}
                    }
                    anchor.parentNode.insertBefore(node, anchor.nextSibling);
                })() : (isJavDb ? (function(){ var $t = $box2.find(".tags"); if ($t.length) { $t.append(tagHtml); return; } var $c = $box2.find(".cover"); ($c.length ? $c.first() : $box2).append(tagHtml); })() : false);
                if (isJavBus) {
                    const $itemTag = $box2.find(".item-tag");
                    $itemTag.length ? $itemTag.append(tagHtml) : $box2.find(".photo-info > span > div").append(tagHtml);
                }
            }
            window.__jvGetCarInfo = window.__jvGetCarInfo || this.getBoxCarInfo.bind(this);
            jvInjectCard($box2, carNum2, jvStatusFromTag(tag));
            jvAttachCardCover($box2[0], carNum2, settingObj);
            // §5/§7：收集本卡 {卡片元素, 番号}，循环外统一按番号查 EMBY 后描边（不阻塞页面渲染）
            if (embyPairs && carNum2) embyPairs.push({ el: $box2[0], code: carNum2 });
            // §8：收集本卡供循环外批量查发行日期
            if (releasePairs && carNum2) releasePairs.push({ el: $box2[0], code: carNum2 });
            await this.translate($box2);
        })));
        // §5/§7：批量查重（限流）→ 命中集合 → 统一高亮；EMBY 不可用（任一 null）整轮跳过，不动任何卡片
        if (embyPairs && embyPairs.length) {
            try {
                const codes = embyPairs.map((p => p.code));
                const limit = Math.max(1, parseInt(settingObj.checkConcurrencyCount, 10) || 2);
                // DISP-01：一次请求同时拿到「是否命中」和「命中条目播放信息」，避免重复查两遍。
                const results = await jvMapLimit(codes, limit, ((code => jvCheckEmbyItem(code, settingObj))));
                const embyUnavailable = results.some((r => r === undefined));
                const hitSet = embyUnavailable ? null : new Set(results.reduce(((acc, r, i) => {
                    if (r && window.__jvCarCode && window.__jvCarCode.key) acc.push(window.__jvCarCode.key(codes[i]));
                    return acc;
                }), []));
                const outlineStyle = settingObj.emphasisOutlineStyle || "2px solid red";
                const reverse = settingObj.reverseEmphasis === YES;
                // 批次T：命中集合算完后再次确认门禁，避免「收集时已解锁、描边时才关闭」的竞态。
                const r = jvApplyHighlight(embyPairs, hitSet, outlineStyle, reverse, embyHighlightOn && jvRenderGateOpen(), embyUnavailable);
                r.outlined && clog.log(`EMBY 查重高亮 ${r.outlined} 张卡片`);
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
                            wrote && clog.log(`六态联动②：${wrote} 个命中番号已写为已下载`);
                        } catch (e) {}
                    }
                }
            } catch (e) {
                jvWarn("EMBY 查重高亮跳过", e && e.message ? e.message : e);
            }
        }
        // §8：发行日期批量查询（限流）+ 渲染；网络异常静默跳过，不影响卡片
        if (releasePairs && releasePairs.length) {
            try {
                const limit = Math.max(1, parseInt(settingObj.checkConcurrencyCount, 10) || 2);
                await jvMapLimit(releasePairs, limit, (p => jvRenderReleaseDate(p.el, p.code)));
            } catch (e) {
                jvWarn("发行日期查询跳过", e && e.message ? e.message : e);
            }
        }
        const t3 = utils.time("处理页面耗时"), t4 = utils.time("累计耗费时间");
        $("#waitDownBtn span").text(`打开已收藏 (${carNumSets.favorite.size})`);
        clog.log(`\n            <table class="countTable" style='border-collapse: collapse; width: 100%'>\n                <tr>\n                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t1}</td>\n                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t2}</td>\n                </tr>\n                \n                <tr>\n                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t3}</td>\n                    <td colspan="2" style='padding: 3px; border: 1px solid #ccc;'>${t4}</td>\n                </tr>\n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>\n                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>\n                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>项目</td>\n                    <td style='padding: 3px; border: 1px solid #ccc; font-weight: bold;'>数量</td>\n                </tr>\n                \n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽单番号</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageFilterCount}</strong></td>\n                     <td style='padding: 3px; border: 1px solid #ccc;'>收藏</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageFavoriteCount}</strong></td>\n                </tr>\n                \n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽演员</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageActorFilterCount}</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>已下载</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageHasDownCount}</strong></td>\n                </tr>\n                \n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>屏蔽关键词</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageKeywordFilterCount}</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>已观看</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageHasWatchCount}</strong></td>\n                </tr>\n                \n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>待鉴定</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageWaitCheckCount}</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>暂无资源</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageNoResourceCount}</strong></td>\n                </tr>\n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>待下载</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageWaitDownCount}</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'></td>\n                </tr>\n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'>规则屏蔽</td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageCodeRuleFilterCount}</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'></td>\n                </tr>\n        \n                <tr>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>总数</strong></td>\n                    <td style='padding: 3px; border: 1px solid #ccc;'><strong>${this.currentPageTotalCount}</strong></td>\n                </tr>\n            </table>\n        `);
    }
    async bindClick() {
        let selector = this.getSelector();
        $(selector.boxSelector).on("click", ".item img", (async event => {
            event.preventDefault();
            event.stopPropagation();
            if ($(event.target).closest("div.meta-buttons").length) return;
            const $box2 = $(event.target).closest(".item"), {carNum: carNum2, aHref: aHref} = this.getBoxCarInfo($box2);
            let dialogOpenDetail = await storageManager.getSetting("dialogOpenDetail", YES);
            if (aHref.includes("123av")) this.getBean("Fc2By123AvPlugin").open123AvFc2Dialog(carNum2, aHref); else if (dialogOpenDetail === YES) {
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
            const $box2 = $(event.currentTarget).closest(".item"), {carNum: carNum2, aHref: aHref} = this.getBoxCarInfo($box2);
            if (aHref.includes("123av")) {
                event.preventDefault();
                this.getBean("Fc2By123AvPlugin").open123AvFc2Dialog(carNum2, aHref);
            }
        }));
        $(selector.boxSelector).on("contextmenu", ".item img, .item video", (async event => {
            event.preventDefault();
            const $box2 = $(event.target).closest(".item"), {carNum: carNum2, url: url, publishTime: publishTime} = this.getBoxCarInfo($box2);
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
        $(document).on("mouseenter", this.getSelector().coverImgSelector, (e => {
            this.$currentImage = $(e.currentTarget);
        })).on("mouseleave", this.getSelector().coverImgSelector, (() => {
            this.$currentImage = null;
        }));
        let settingObj = jvApplyHotkeyDefaults(await storageManager.getSetting());
        this.filterHotKey = settingObj.filterHotKey;
        this.favoriteHotKey = settingObj.favoriteHotKey;
        this.hasDownHotKey = settingObj.hasDownHotKey;
        this.hasWatchHotKey = settingObj.hasWatchHotKey;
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
            hotkeyString && HotkeyManager.registerHotkey(hotkeyString, (async event => {
                const newVal = await storageManager.getSetting(settingKey) === YES ? NO : YES;
                await storageManager.saveSettingItem(settingKey, newVal);
                window.refresh();
            }));
        };
        for (const hotkeyName in HOTKEY_REGISTRY) if (HOTKEY_REGISTRY.hasOwnProperty(hotkeyName)) {
            registerToggleHotkey(hotkeyName, HOTKEY_REGISTRY[hotkeyName]);
        }
        if (this.enableImageHotKey === NO) return;
        const handleAction = async (boxInfo, status) => {
            setTimeout((async () => {
                let actorName = await this.parseActressName(boxInfo.url);
                await storageManager.saveCar({
                    carNum: boxInfo.carNum,
                    url: boxInfo.url,
                    names: actorName,
                    actionType: status,
                    publishTime: boxInfo.publishTime
                });
                window.refresh();
                show.ok("操作成功");
            }));
        }, handlers = {};
        this.filterHotKey && (handlers[this.filterHotKey] = boxInfo => {
            handleAction(boxInfo, Status_FILTER);
        });
        this.favoriteHotKey && (handlers[this.favoriteHotKey] = boxInfo => {
            handleAction(boxInfo, Status_FAVORITE);
        });
        this.hasDownHotKey && (handlers[this.hasDownHotKey] = boxInfo => {
            handleAction(boxInfo, Status_HAS_DOWN);
        });
        this.hasWatchHotKey && (handlers[this.hasWatchHotKey] = boxInfo => {
            handleAction(boxInfo, Status_HAS_WATCH);
        });
        this.clogHotKey && HotkeyManager.registerHotkey(this.clogHotKey, (event => {
            clog.toggleExpandCollapsed();
        }));
        this.foldCategoryHotKey && HotkeyManager.registerHotkey(this.foldCategoryHotKey, (event => {
            const $btn = $("#foldCategoryBtn");
            $btn.length && $btn[0].click();
        }));
        const registerImageHotkey = (key, handler) => {
            HotkeyManager.registerHotkey(key, (event => {
                const activeElement = document.activeElement;
                if (!("INPUT" === activeElement.tagName || "TEXTAREA" === activeElement.tagName || activeElement.isContentEditable) && this.$currentImage) {
                    const $box2 = this.$currentImage.closest(".item"), boxInfo = this.getBoxCarInfo($box2);
                    handler(boxInfo);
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
                    }
                    const itemNode = img.closest(".item");
                    if (itemNode) {
                        const {carNum: carNum2} = this.getBoxCarInfo($(itemNode));
                        if (carNum2) {
                            const newSrc2 = img.src.replace("thumbs", "covers");
                            // D7（降级 P3 / 真机未复现）：上方 isJavDb 分支已把 img.src 中的
                            // "thumbs" 替换为 "covers" 并置 hdReplaced=true，此处 newSrc2 基于
                            // 已替换的 img.src 再替换一次，条件恒为 false，属不可触发的兼容死分支。
                            // 保留以维持 JHS 基底结构完整，不移除逻辑（Issue 014 D7）。
                            if (newSrc2 !== img.src) {
                                img.src = newSrc2;
                                img.dataset.hdReplaced = "true";
                            }
                        }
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
            }
        }));
        storageManager.getSetting("hoverBigImg", NO).then((hoverBigImg => {
            hoverBigImg === YES && (window.imageHoverPreviewObj ? window.imageHoverPreviewObj.bindEvents() : window.imageHoverPreviewObj = new ImageHoverPreview({
                selector: this.getSelector().coverImgSelector
            }));
        }));
    }
    async translate($box2) {
        if (await storageManager.getSetting("translateTitle", YES) !== YES) return;
        let $title = $box2.find(".video-title");
        if ($title.attr("has-translate")) return;
        const updateTitleDom = ($target, text) => {
            $target.contents().each((function() {
                3 === this.nodeType && "" !== this.textContent.trim() && (this.textContent = " " + text + " ");
            }));
            $target.attr("title", text);
            $target.attr("has-translate", "yes");
        }, {carNum: carNum2, title: title} = this.getBoxCarInfo($box2);
        title ? this.cache[carNum2] ? updateTitleDom($title, this.cache[carNum2]) : translateText(title).then((result => {
            if (result) {
                updateTitleDom($title, result);
                this.cache[carNum2] = result;
                this.writeQueue = this.writeQueue.then((() => {
                    localStorage.setItem("jhs_translate", JSON.stringify(this.cache));
                }));
            }
        })).catch((error => {
            console.error("翻译失败:", error);
        })) : clog.warn(`数据不全,跳过翻译,番号:${carNum2},标题:${title}`);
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
        if (0 === $(".pagination-link.is-current").length) return;
        const currentPageNum = utils.getUrlParam(currentHref, "page") || 1, $input = $("<input>", {
            type: "number",
            id: "jumpPageInput",
            placeholder: "页码",
            min: "1",
            style: "width: 60px; margin-left: 10px; padding: 10px; border: 1px solid #ccc; font-size: 14px;",
            value: currentPageNum + 1
        }), $button = $("<button>", {
            text: "跳转",
            style: "margin-left: 5px; padding: 9px 8px; cursor: pointer; border: 1px solid #ccc; background-color: #f0f0f0; font-size: 14px;"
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

class AutoPagePlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "preloadDistance", 500);
        __publicField(this, "currentPage", this.getInitialPageNumber());
        __publicField(this, "pageItems", []);
    }
    getName() {
        return "AutoPagePlugin";
    }
    async initCss() {
        return "\n            <style>\n                .jhs-scroll {\n                    text-align: center;\n                    padding-top: 20px;\n                    font-size: 14px;\n                }\n                .jhs-scroll.waterfall-loading { color: #000; }\n                .jhs-scroll.waterfall-error { color: #f44336; cursor: pointer; }\n                .jhs-scroll.waterfall-no-more { color: #4CAF50; }\n            </style>\n        ";
    }
    async handle() {
        this.waterfall().then();
    }
    getInitialPageNumber() {
        if (isJavBus) {
            const match = currentHref.match(/\/(page|star\/[^/]+)\/(\d+)/);
            return match ? parseInt(match[2], 10) : 1;
        }
        if (isJavDb) {
            const match = currentHref.match(/[?&]page=(\d+)/);
            return match ? parseInt(match[1], 10) : 1;
        }
        return 1;
    }
    async waterfall() {
        if (await this.shouldDisablePaging()) return;
        const selector = this.getSelector();
        this.container = document.querySelector(selector.boxSelector);
        if (!this.container) {
            console.error("没有找到容器节点,停止瀑布流!");
            return;
        }
        this.loader = document.createElement("div");
        this.loader.className = "jhs-scroll";
        this.container.parentNode.insertBefore(this.loader, this.container.nextSibling);
        this.pageItems.push({
            page: this.currentPage,
            top: 0,
            url: window.location.href
        });
        this.loader.addEventListener("click", (() => {
            this.loader.classList.contains("waterfall-error") && this.loadNextPage().then();
        }));
        window.addEventListener("scroll", (() => {
            this.checkLoad();
            this.checkScrollPosition();
        }));
        const nextLink = document.querySelector(selector.nextPageSelector);
        this.nextUrl = null == nextLink ? void 0 : nextLink.href;
        this.hasMore = !!this.nextUrl;
        setTimeout((() => {
            this.checkLoad();
        }), 1e3);
        this.hasMore || this.setState("waterfall-no-more", "已经到底了");
    }
    async loadNextPage() {
        var _a2;
        if (await storageManager.getSetting("autoPage", YES) === NO) {
            this.setState("waterfall-loading", "");
            return;
        }
        if (this.isLoading || !this.nextUrl) return;
        this.isLoading = !0;
        this.setState("waterfall-loading", "加载中...");
        const selector = this.getSelector();
        try {
            const pageNum = utils.getUrlParam(this.nextUrl, "page");
            let maxPage = 60;
            try {
                const configuredMaxPage = Number(await storageManager.getSetting("autoPageMaxPages", 60));
                configuredMaxPage > 0 && configuredMaxPage <= 60 && (maxPage = configuredMaxPage);
            } catch (e) {}
            currentHref.includes("c11") && (maxPage = 30);
            if (isJavDb && pageNum > maxPage || currentHref.includes("month")) {
                const beyond60Plugin = this.getBean("Beyond60Plugin");
                if (beyond60Plugin) {
                    const {html: html2, nextUrl: nextUrl, hasMore: hasMore} = await beyond60Plugin.handleBeyond60(this.nextUrl);
                    if (html2) {
                        const pageTop2 = this.container.scrollHeight;
                        this.pageItems.push({
                            page: this.currentPage + 1,
                            top: pageTop2,
                            url: this.nextUrl
                        });
                        $(".movie-list").append(html2);
                    }
                    this.hasMore = hasMore;
                    this.nextUrl = nextUrl;
                    const $ul = beyond60Plugin.createPagination(pageNum, hasMore);
                    $(".pagination").html($ul);
                    this.setState("waterfall-loading", "");
                    this.hasMore || this.setState("waterfall-no-more", "已经到底了");
                    return;
                }
            }
            const html = await gmHttp.get(this.nextUrl);
            clog.log("请求下一页内容:", this.nextUrl);
            const $dom = utils.htmlTo$dom(html);
            isJavBus && $dom.find(".avatar-box").length > 0 && $dom.find(".avatar-box").parent().remove();
            let itemList = $dom.find(this.getSelector().requestDomItemSelector);
            const currentBoxCarInfoList = this.getBoxCarInfoList(), nextPageBoxCarInfoList = this.getBoxCarInfoList(itemList);
            if (this.checkDuplicateCarNumbers(currentBoxCarInfoList, nextPageBoxCarInfoList)) {
                this.nextUrl = null;
                this.hasMore = !1;
                this.setState("waterfall-error", "翻页内容出现重复数据, 可能首页已更新了新视频 或 页码受JavDB限制, 停止瀑布流");
                return;
            }
            const pageTop = this.container.scrollHeight;
            this.pageItems.push({
                page: this.currentPage + 1,
                top: pageTop,
                url: this.nextUrl
            });
            const listPagePlugin = this.getBean("ListPagePlugin");
            let coverImgNodeList = $dom.find(this.getSelector().coverImgSelector);
            listPagePlugin.replaceHdImg(coverImgNodeList);
            $(this.getSelector().boxSelector).append(itemList);
            this.nextUrl = null == (_a2 = $dom.find(selector.nextPageSelector)) ? void 0 : _a2.attr("href");
            this.hasMore = !!this.nextUrl;
            let pagination = $dom.find(".pagination");
            $(".pagination").replaceWith(pagination);
            this.setState("waterfall-loading", "");
            this.hasMore || this.setState("waterfall-no-more", "已经到底了");
        } catch (e) {
            clog.error("加载失败:", e);
            this.setState("waterfall-error", "加载失败，点击重试");
        } finally {
            this.isLoading = !1;
        }
    }
    checkScrollPosition() {
        const scrollPosition = window.scrollY;
        for (let i = this.pageItems.length - 1; i >= 0; i--) {
            const page = this.pageItems[i];
            if (scrollPosition >= page.top) {
                if (this.currentPage !== page.page) {
                    this.currentPage = page.page;
                    this.updatePageUrl(page.url);
                }
                break;
            }
        }
    }
    checkLoad() {
        if (!this.loader) return;
        this.loader.getBoundingClientRect().top < window.innerHeight + this.preloadDistance && this.loadNextPage().then();
    }
    async shouldDisablePaging() {
        if (!window.isListPage) return !0;
        await storageManager.getSetting("autoPage", YES);
        return [ "search?q", "handlePlayback=1", "handleTop=1", "/want_watch_videos", "/watched_videos", "/search_advanced?type=100" ].some((path => currentHref.includes(path)));
    }
    updatePageUrl_old(href) {
        window.history.pushState({}, "", href);
        if (isJavBus) {
            const match = href.match(/\/(page|star\/.*?)\/(\d+)/), pageNumber = match ? parseInt(match[2], 10) : null;
            document.title = document.title.replace(/第\d+頁/, "第" + pageNumber + "頁");
        }
    }
    updatePageUrl(url) {
        window.history.replaceState({}, "", url);
        isJavBus && (document.title = document.title.replace(/第\d+頁/, `第${this.currentPage}頁`));
    }
    setState(state, text) {
        this.loader.className = `jhs-scroll ${state}`;
        this.loader.textContent = text;
    }
}

// 批 4-2 / 4-3（058 §1H 条款2、3）：定时自动备份文件名统一前缀。
// 作用只有一个——让 pruneAutoBackups 能一眼区分「本脚本自动生成的备份」与「用户手动备份」，
// 保证自动清理**绝不误删**手动备份（手动文件名不带前缀，形如 2026-11-26_04_48_45.json）。
const JV_AUTO_BACKUP_PREFIX = "__autobak__";
// 自动备份保留份数上限（含刚生成的那一份）：超出后删最早的。
const JV_AUTO_BACKUP_KEEP = 3;

class WebDavApi {
    constructor(davUrl, username, password) {
        this.davUrl = davUrl.endsWith("/") ? davUrl : davUrl + "/";
        this.username = username;
        this.password = password;
        this.folderName = null;
    }
    _getAuthHeaders() {
        return {
            Authorization: `Basic ${btoa(`${this.username}:${this.password}`)}`,
            Depth: "1"
        };
    }
    _sendRequest(method, path, headers = {}, data) {
        return new Promise(((resolve, reject) => {
            const url = this.davUrl + path, allHeaders = {
                ...this._getAuthHeaders(),
                ...headers
            };
            GM_xmlhttpRequest({
                method: method,
                url: url,
                headers: allHeaders,
                data: data,
                onload: response => {
                    if (response.status >= 200 && response.status < 300) resolve(response); else {
                        console.error(response);
                        reject(new Error(`请求失败 ${response.status}: ${response.statusText}`));
                    }
                },
                onerror: response => {
                    console.error("请求WebDav发生错误:", response);
                    reject(new Error("请求WebDav失败, 请检查服务是否启动, 凭证是否正确"));
                }
            });
        }));
    }
    async checkFolderExists(path) {
        const headers = {
            Depth: "0"
        };
        try {
            await this._sendRequest("PROPFIND", path, headers);
            return !0;
        } catch (error) {
            const statusMatch = error.message.match(/请求失败 (\d+):/);
            if (404 === (statusMatch ? parseInt(statusMatch[1]) : 0)) return !1;
            throw error;
        }
    }
    async createFolder(folderName) {
        try {
            if (!(await this.checkFolderExists(folderName))) {
                clog.log(`目录 ${folderName} 不存在，正在创建...`);
                await this._sendRequest("MKCOL", folderName, {
                    Depth: "0"
                });
                clog.log(`目录 ${folderName} 创建成功。`);
            }
        } catch (error) {
            clog.error(`创建目录 ${folderName} 时发生错误:`, error);
            throw error;
        }
    }
    async backup(folderName, fileName, uploadContent) {
        await this.createFolder(folderName);
        const path = folderName + "/" + fileName;
        await this._sendRequest("PUT", path, {
            "Content-Type": "text/plain"
        }, uploadContent);
    }
    async getFileList(folderName) {
        var _a2, _b, _c;
        const xmlResponse = (await this._sendRequest("PROPFIND", folderName, {
            "Content-Type": "application/xml"
        }, '<?xml version="1.0"?>\n                <d:propfind xmlns:d="DAV:">\n                    <d:prop>\n                        <d:displayname />\n                        <d:getcontentlength />\n                        <d:creationdate />\n                        <d:getlastmodified />\n                        <d:iscollection />\n                    </d:prop>\n                </d:propfind>\n            ')).responseText, items = (new DOMParser).parseFromString(xmlResponse, "text/xml").getElementsByTagNameNS("DAV:", "response"), fileList = [];
        for (let i = 0; i < items.length; i++) {
            if (0 === i) continue;
            let item = items[i];
            const name2 = item.getElementsByTagNameNS("DAV:", "displayname")[0].textContent, size = (null == (_a2 = item.getElementsByTagNameNS("DAV:", "getcontentlength")[0]) ? void 0 : _a2.textContent) || "0", createTime = (null == (_b = item.getElementsByTagNameNS("DAV:", "creationdate")[0]) ? void 0 : _b.textContent) || (null == (_c = item.getElementsByTagNameNS("DAV:", "getlastmodified")[0]) ? void 0 : _c.textContent) || "";
            "0" !== size && fileList.push({
                fileId: name2,
                name: name2,
                size: Number(size),
                createTime: createTime
            });
        }
        fileList.reverse();
        return fileList;
    }
    async deleteFile(fileId) {
        let path = this.folderName + "/" + encodeURI(fileId);
        await this._sendRequest("DELETE", path, {
            "Cache-Control": "no-cache"
        });
    }
    async getBackupList(folderName) {
        this.folderName = folderName;
        await this.createFolder(folderName);
        return this.getFileList(folderName);
    }
    async getFileContent(filePath) {
        let path = this.folderName + "/" + filePath;
        return (await this._sendRequest("GET", path, {
            Accept: "application/octet-stream"
        })).responseText;
    }
}

const helpHtml = `\n<style>\n    .help-container {\n        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;\n        color: #333;\n        padding: 15px;\n        max-height: 100%;\n        overflow-y: auto;\n    }\n    \n    .help-section {\n        margin-bottom: 25px;\n    }\n    \n    .help-section summary {\n        font-size: 18px;\n        color: #3498db;\n        margin-bottom: 12px;\n        cursor: pointer;\n    }\n    \n    .help-content {\n        background-color: #f9f9f9;\n        border-radius: 5px;\n        padding: 15px;\n        border-left: 4px solid #3498db;\n    }\n    \n    .help-content p {\n        line-height: 1.6;\n        margin-bottom: 10px;\n    }\n    .help-section img {\n        max-width: 100%;\n        height: auto;\n        border: 1px solid #ddd;\n        border-radius: 4px;\n        box-shadow: 0 2px 4px rgba(0,0,0,0.1);\n    }\n\n    .code-wrapper {\n        position: relative;\n        overflow: hidden;\n        border: 1px solid #d1e3f8;\n    }\n\n    .code-block {\n        background-color: #f5f9ff;\n        color: #24292e;\n        font-family: 'Consolas', 'Monaco', monospace;\n        font-size: 13px;\n        line-height: 1.6;\n        overflow-x: auto;\n        white-space: pre;\n        padding: 10px 0; /* 上下内边距 */\n        counter-reset: line; /* 初始化行号计数器 */\n    }\n\n    /* 每一行的样式 */\n    .code-line {\n        display: block;\n        padding-left: 50px; /* 为行号留出空间 */\n        position: relative;\n    }\n\n    /* 利用伪元素生成行号 */\n    .code-line::before {\n        counter-increment: line; /* 计数器自增 */\n        content: counter(line);  /* 显示计数器内容 */\n        position: absolute;\n        left: 0;\n        top: 0;\n        width: 35px;\n        text-align: right;\n        padding-right: 10px;\n        color: #99abbf;\n        background-color: #eef4fb; /* 行号背景色 */\n        border-right: 1px solid #d1e3f8;\n        user-select: none; /* 防止行号被选中 */\n    }\n\n    .code-line:hover {\n        background-color: #ebf3ff;\n    }\n\n    .copy-btn {\n        position: absolute;\n        top: 8px;\n        right: 8px;\n        padding: 4px 10px;\n        font-size: 12px;\n        background-color: #3498db;\n        color: white;\n        border: none;\n        border-radius: 4px;\n        cursor: pointer;\n        z-index: 10;\n        box-shadow: 0 2px 4px rgba(0,0,0,0.1);\n    }\n\n    .copy-btn:hover { background-color: #2980b9; }\n    .copy-btn.success { background-color: #27ae60; }\n</style>\n\n<div class="help-container">\n    <h1 style="font-size: 22px; margin-bottom: 20px; color: #2c3e50; border-bottom: 1px solid #eee; padding-bottom: 10px;">常见问题</h1>\n    \n    <details class="help-section">\n        <summary>1. 无法查看预览视频，提示分流?</summary>\n        <div class="help-content">\n            <p>JavDB限制日本IP的访问，而预览视频来自DMM，需要日本IP才能访问。导致二者无法同时使用，需要对其一进行代理转发。</p>\n            <p>将 dmm.co 用DOMAIN-KEYWORD模式 分流到日本ip。</p>\n            <p><a href="https://youtu.be/wQUK8z_YeU4?t=121" target="_blank">Clash Verge分流规则设置 </a> (如果你是别的代理软件，自行搜索如何分流)</p>\n            \n            <p><a href="https://cc3001.dmm.co.jp/pv/AXZ9NBoxx14AIU1YgyMyaQeNW9cVXkjnz6sAVZ11g7R1IpkJtAtpjfWonCEVn2/1fsdss352_mhb_w.mp4" target="_blank">打开此链接, 检测是否能够正常访问</a></p>\n            \n            <p>Clash Verge 扩展脚本参考：</p>\n            <div class="code-wrapper">\n                <button class="copy-btn" onclick="copyVergeCode(this)">复制代码</button>\n                <div class="code-block" id="vergeCodeContent">${'\nfunction main(config, profileName) {\n    const japanGroupName = "DMM代理";\n\n    // 1. 筛选所有日本节点 (匹配关键词：日本、Japan、JP、Tokyo、Osaka)\n    const jpProxies = config.proxies\n        .filter(p => /日本|Japan|JP|Tokyo|Osaka/i.test(p.name))\n        .map(p => p.name);\n\n    // 没有日本节点，中断\n    if (jpProxies.length === 0) {\n        return config;\n    }\n\n    // 2. 创建 url-test 类型的代理组\n    const dmmGroup = {\n        name: japanGroupName,\n        type: "url-test",\n        proxies: jpProxies,\n        // 低画质的dmm视频,用于测试\n        url: "https://cc3001.dmm.co.jp/pv/TxMNGyki6TDnzFjUDf_vqH0wloiQbMBdABFyLjVBwf7MQk2x5TZ0WlkKybu2-n/ssni00947_sm_w.mp4",\n        interval: 120, // 每n秒测试一次\n        timeout: 500, // 超时1000毫秒\n        lazy: true, // 懒加载 流量需要使用这个代理组时才开始进行延迟测试\n        "max-failed-times": 5, // 最大失败次数\n        tolerance: 50  // 两次测试结果差异小于 50ms 时不切换节点，保持连接稳定\n    };\n\n    // 3. 将新组插入到代理组列表\n    config["proxy-groups"].unshift(dmmGroup);\n\n    // 4. 插入dmm.co规则插入到列表最顶部,最先匹配\n    const dmmRules = [\n        `DOMAIN-KEYWORD,dmm.co,${japanGroupName}`\n        `DOMAIN-KEYWORD,mgstage.com,${japanGroupName}`,\n    ];\n\n    config.rules = [...dmmRules, ...config.rules];\n\n    return config;\n}'.trim().split("\n").map((line => `<span class="code-line">${line || " "}</span>`)).join("")}</div>\n            </div>\n        </div>\n    </details>\n    \n    <details class="help-section">\n        <summary>2. 如何屏蔽某一系列的番号?</summary>\n        <div class="help-content">\n            <p>方法一：设置中-添加视频标题关键词，如: VENX-</p>\n            <p>方法二：进入详情页，选中标题文字，右键可加入</p>\n            <img src="https://i.imgur.com/lVnhK5A.png" alt="进入详情页，选中标题，进行右键"/>\n        </div>\n    </details>\n\n    <details class="help-section">\n        <summary>3. 屏蔽某演员，如何只屏蔽单体影片?</summary>\n        <div class="help-content">\n            <p>屏蔽演员前，先筛选分类，再点屏蔽</p>\n            <img src="https://imgur.com/Ue7eCAi.png" alt="屏蔽演员前，先筛选分类，再点屏蔽"/>\n        </div>\n    </details>\n</div>\n\n<script>\n    function copyVergeCode(btn) {\n        // 注意：这里需要获取 innerText，innerText 会忽略 CSS 生成的内容（行号）\n        const codeText = document.getElementById('vergeCodeContent').innerText;\n        navigator.clipboard.writeText(codeText).then(() => {\n            btn.innerText = '已复制!';\n            btn.classList.add('success');\n            setTimeout(() => {\n                btn.innerText = '复制代码';\n                btn.classList.remove('success');\n            }, 2000);\n        });\n    }\n<\/script>\n`;

class SettingPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "folderName", "JHS-数据备份");
        __publicField(this, "cacheItems", [ {
            key: "jhs_dmm_video",
            text: "🎥 预览视频缓存",
            title: "预览视频缓存"
        }, {
            key: "jhs_other_site",
            text: "🌍 第三方站点缓存",
            title: "第三方站点资源检测结果, 如missav,123Av等"
        }, {
            key: "jhs_screenShot",
            text: "🖼️ 缩略图缓存",
            title: "缩略图缓存"
        }, {
            key: "jhs_translate",
            text: "🆎 标题翻译",
            title: "标题翻译"
        }, {
            key: "jhs_actress_info",
            text: "👩 演员信息",
            title: "演员的年龄三围等数据信息"
        }, {
            key: "jhs_score_info",
            text: "⭐ Top250|热播 评分数据",
            title: "Top250及热播的评分数据"
        } ]);
    }
    getName() {
        return "SettingPlugin";
    }
    async initCss() {
        const settingObj = await storageManager.getSetting();
        let containerWidth = (null == settingObj ? void 0 : settingObj.containerWidth) ?? "100", containerColumns = utils.isMobile() && window.innerWidth < 1e3 ? 1 : (null == settingObj ? void 0 : settingObj.containerColumns) ?? 5;
        this.applyImageMode().then();
        let containerWidthCss = `\n            section .container{\n                max-width: 1000px !important;\n                min-width: ${containerWidth}%;\n            }\n            .movie-list, .movie-list.v{\n                grid-template-columns: repeat(${containerColumns}, minmax(0, 1fr));\n            }\n        `;
        isJavBus && (containerWidthCss = `\n                .container-fluid .row{\n                    max-width: 1000px !important;\n                    min-width: ${containerWidth}%;\n                    margin: auto auto;\n                }\n                \n                .container {\n                    max-width: 1000px !important;\n                    min-width: 80%;\n                    margin: auto auto;\n                }\n                \n                .masonry {\n                    grid-template-columns: repeat(${containerColumns}, minmax(0, 1fr));\n                }\n            `);
        return `\n            <style>\n                ${containerWidthCss}\n                .nav-btn::after {\n                    content:none !important;\n                }\n                \n                #cache-data-display pre {\n                    font-family: Consolas, Monaco, 'Andale Mono', monospace;\n                    white-space: pre-wrap;\n                    word-wrap: break-word;\n                    line-height: 1.5;\n                    color: #333;\n                    border: 1px solid #ddd;\n                }\n                \n                .cache-item {\n                    transition: all 0.2s ease;\n                }\n                .cache-item:hover {\n                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);\n                    transform: translateY(-2px);\n                }\n\n                .tooltip-icon {\n                    display: inline-block;\n                    width: 16px;\n                    height: 16px;\n                    line-height: 16px;\n                    text-align: center;\n                    border-radius: 50%;\n                    background-color: #ccc;\n                    color: white;\n                    font-size: 12px;\n                    margin-right: 5px;\n                    cursor: help;\n                }\n                .setting-item {\n                    display: flex;\n                    align-items: baseline;\n                    justify-content: space-between;\n                    margin-bottom: 3px;\n                    padding: 3px;\n                    /*border: 1px solid #ddd;\n                    border-radius: 5px;*/\n                }\n                .simple-setting .setting-item{\n                    align-items:center;\n                }\n                .setting-label {\n                    font-size: 14px;\n                    min-width: 160px;\n                    font-weight: bold;\n                    margin-right: 10px;\n                }\n                .form-content{\n                    max-width: 160px;\n                    min-width: 160px;\n                    box-sizing: border-box;\n                }\n                /* UI-01 修复：宽控件（EMBY 服务器地址/API 密钥/描边样式/人数正则）需要更宽的容器，\n                   原先 160px 限宽 + 内联 260px 会造成横向溢出被裁切。单独放宽这类容器，其余控件保持 160px。 */\n                .form-content.wide{\n                    max-width: 300px;\n                    min-width: 300px;\n                    box-sizing: border-box;\n                }\n                .form-content * {\n                    width: 100%;\n                    padding: 5px;\n                    margin-right: 10px;\n                    text-align: center;\n                    box-sizing: border-box;\n                }\n                /* R7 补修（notes/022 P1-4）：开关类控件不吃 .form-content * 的 100% 宽与 5px 内边距，\n                    统一按 .mini-switch 自身的 40x20 渲染，避免同一弹窗里各页开关尺寸不一致。 */\n                .form-content input.mini-switch {\n                    width: 40px;\n                    min-width: 40px;\n                    padding: 0;\n                    margin-right: 0;\n                    box-sizing: border-box;\n                }\n                /* 026 方案②：页内分组标题。domain-panel 原有 32 项混排（域名 8 + 跳转配色 8 + 重排序/发行日期 8 + 行为参数 5 + 本地番号 3），\n                   加分组标题让用户能看出每组在讲什么，不改变任何控件归属与键值。 */\n                .jv-group-title {\n                    margin: 14px 0 6px;\n                    padding: 4px 8px;\n                    background: #eef4fd;\n                    border-left: 3px solid #236ed0;\n                    border-radius: 3px;\n                    font-size: 13px;\n                    font-weight: bold;\n                    color: #1a4b8c;\n                    box-sizing: border-box;\n                }\n                .jv-group-title:first-child {\n                    margin-top: 0;\n                }\n                /* DISP-02：标题内番号链接 hover 反馈 */\n                .jv-title-link:hover {\n                    text-decoration: underline;\n                }\n                \n                .keyword-label {\n                    display: inline-flex;\n                    align-items: center;\n                    padding: 4px 8px;\n                    border-radius: 4px;\n                    font-size: 14px;\n                    position: relative;\n                    margin-left: 8px;\n                    margin-bottom: 5px;\n                }\n                .keyword-remove {\n                    margin-left: 6px;\n                    cursor: pointer;\n                    font-size: 12px;\n                    line-height: 1;\n                }\n                .keyword-input {\n                    padding: 6px 12px;\n                    border: 1px solid #ccc;\n                    border-radius: 4px;\n                    font-size: 14px;\n                    float:right;\n                }\n                .add-tag-btn {\n                    padding: 6px 12px;\n                    background-color: #e2e8f0;\n                    color: #334155;\n                    border: none;\n                    border-radius: 4px;\n                    cursor: pointer;\n                    font-size: 14px;\n                    margin-left: 8px;\n                    float:right;\n                }\n                .add-tag-btn:hover {\n                    background-color: #cbd5e1;\n                }\n                .tag-box {\n                    margin-top:15px;\n                }\n                \n                \n                #saveBtn,#moreBtn,#helpBtn,#clean-all {\n                    padding: 8px 20px;\n                    background-color: #4CAF50;\n                    color: white;\n                    border: none;\n                    border-radius: 4px;\n                    cursor: pointer;\n                    font-size: 16px;\n                    margin-top: 10px;\n                }\n                #saveBtn:hover {\n                    background-color: #45a049;\n                }\n                #moreBtn {\n                    background-color: #5cb85c;\n                    color: white;\n                }\n                #moreBtn:hover {\n                    background-color: #4cae4c;\n                }\n                #helpBtn {\n                    background-color: #e67e22;\n                    color: white;\n                }\n                #helpBtn:hover {\n                    background-color: #d35400;\n                }\n                .simple-setting, .mini-simple-setting {\n                    display: none;\n                    background: rgba(255,255,255,1); \n                    position: absolute;\n                    top: ${isJavDb ? "35px" : "25px"};\n                    right: ${isJavDb ? "-300%" : "0"};\n                    z-index: 1000;\n                    border: 1px solid #ddd;\n                    border-radius: 4px;\n                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);\n                    padding: 0;\n                    margin-top: 5px; /* 稍微拉开一点距离 */\n                    color: #333;\n                }\n                \n                .mini-switch {\n                  appearance: none;\n                  -webkit-appearance: none;\n                  width: 40px;\n                  height: 20px;\n                  background: #e0e0e0;\n                  border-radius: 20px;\n                  position: relative;\n                  cursor: pointer;\n                  outline: none;\n                  /*transition: all 0.2s ease;*/\n                }\n                \n                .mini-switch:checked {\n                  background: #4CAF50;\n                }\n                \n                .mini-switch::before {\n                  content: "";\n                  position: absolute;\n                  width: 16px;\n                  height: 16px;\n                  border-radius: 50%;\n                  background: white;\n                  top: 2px;\n                  left: 2px;\n                  box-shadow: 0 1px 3px rgba(0,0,0,0.2);\n                  /*transition: all 0.2s ease;*/\n                }\n                \n                .mini-switch:checked::before {\n                  left: calc(100% - 18px);\n                }\n                \n                .side-menu-item {\n                    padding: 12px 12px;\n                    cursor: pointer;\n                    color: #333;\n                    border-left: 3px solid transparent;\n                    transition: all 0.2s;\n                    display: flex;\n                    gap: 5px;\n                }\n                \n                .side-menu-item .icon {\n                     height: 24px; \n                     width: 24px;\n                }\n                \n                .side-menu-item:hover {\n                    background-color: #e9e9e9;\n                }\n                \n                .side-menu-item.active {\n                    background-color: #e0e0e0;\n                    border-left: 3px solid #5d87c2;\n                    font-weight: bold;\n                }\n                \n                .content-panel {\n                    display: none;\n                    margin-top:20px;\n                    padding: 0 10px 10px 0;\n                    height: 100%;\n                    overflow-x: hidden;\n                    overflow-y: auto;\n                }\n                \n                .content-panel.active {\n                    display: block;\n                }\n                \n                input[type="checkbox"]:disabled {\n                    opacity: 0.6; \n                    cursor: default !important;\n                }\n            </style>\n        `;
    }
    async handle() {
        await storageManager.getSetting("enableClog", YES) === YES && clog.show();
        if (isJavDb) {
            let handleResize2 = function() {
                if ($(".navbar-search").is(":hidden")) {
                    $(".mini-setting-box").hide();
                    $(".setting-box").show();
                } else {
                    $(".mini-setting-box").show();
                    $(".setting-box").hide();
                }
            };
            $("#navbar-menu-user .navbar-end").prepend('<div class="navbar-item has-dropdown is-hoverable setting-box" style="position:relative;">\n                    <a id="setting-btn" class="navbar-link nav-btn" style="color: #ff8400 !important;padding-right:15px !important;">\n                        设置\n                    </a>\n                    <div class="simple-setting"></div>\n                </div>');
            utils.loopDetector((() => $("#miniHistoryBtn").length > 0), (() => {
                $(".miniHistoryBtnBox").before('\n                    <div class="navbar-item mini-setting-box" style="position:relative;margin-left: auto;">\n                        <a id="mini-setting-btn" class="navbar-link nav-btn" style="color: #ff8400 !important;padding-left:0 !important;padding-right:0 !important;">\n                            设置\n                        </a>\n                        <div class="mini-simple-setting"></div>\n                    </div>\n                ');
                handleResize2();
            }));
            $(window).resize(handleResize2);
        }
        if (isJavBus) {
            utils.loopDetector((() => $("#waitCheckBtn").length), (() => {
                $("#waitCheckBtn").parent().append('\n                    <div id="top-right-box" style="position: relative; display: flex; flex-grow: 1;justify-content: flex-end;z-index: 12345679 !important;">\n                        <div class="setting-box">\n                            <a id="setting-btn" class="menu-btn main-tab-btn" style="background-color:#6e685e !important;">\n                                <span>设置</span>\n                            </a>\n                            <div class="simple-setting"></div>\n                        </div>\n                    </div>\n               ');
            }), 1, 1e4, !1);
            isDetailPage && $("h3").before('\n                    <div class="container-fluid" style="margin-top:20px">\n                        <div id="top-right-box" style="position: relative; display: flex; flex-grow: 1;justify-content: flex-end;z-index: 12345679 !important;">\n                            <div class="setting-box">\n                                <a id="setting-btn" class="menu-btn main-tab-btn" style="background-color:#6e685e !important;">\n                                    <span>设置</span>\n                                </a>\n                                <div class="simple-setting"></div>\n                            </div>\n                        </div>\n                    </div>\n               ');
        }
        $(".main-nav, .container-fluid").on("click", "#setting-btn, #mini-setting-btn", (() => {
            clog.lowZIndex();
            this.openSettingDialog();
        }));
        if (isNewSite) {
            jvEnsureNewSiteEntries();
            $(document).on("click", "#jv-newsite-setting-btn", (event => {
                event.preventDefault();
                clog.lowZIndex();
                this.openSettingDialog();
            }));
        }
        $(".main-nav, .container-fluid").on("mouseenter", ".setting-box", (async () => {
            $(".simple-setting").html(await this.simpleSetting()).show();
            this.initSimpleSettingForm().then();
            clog.lowZIndex();
        })).on("mouseleave", ".setting-box", (() => {
            $(".simple-setting").html("").hide();
        }));
        $(".main-nav, .container-fluid").on("mouseenter", ".mini-setting-box", (async () => {
            $(".mini-simple-setting").html(await this.simpleSetting()).show();
            this.initSimpleSettingForm().then();
            clog.lowZIndex();
        })).on("mouseleave", ".mini-setting-box", (() => {
            $(".mini-simple-setting").html("").hide();
        }));
        /* 批次 2-3（058 §1D 条款3）：新站悬停迷你预览。
           老站靠 .setting-box / .mini-setting-box 的委托；新站入口可能被塞进 body 兜底容器，
           故这里用 document 级委托，命中 #jv-newsite-entry-box 时复用同一份 simpleSetting()。
           预览只是一部分，点「设置」仍进完整弹窗。 */
        $(document).on("mouseenter", "#jv-newsite-entry-box", (async () => {
            if (!isNewSite) return;
            $("#jv-newsite-entry-box .simple-setting").html(await this.simpleSetting()).show();
            this.initSimpleSettingForm().then();
            clog.lowZIndex();
        })).on("mouseleave", "#jv-newsite-entry-box", (() => {
            $("#jv-newsite-entry-box .simple-setting").html("").hide();
        }));
        // 批 4-2（058 §1H 条款2）：启动定时自动备份调度（内部自判开关与间隔，未启用时每分钟空转一次开销可忽略）。
        try {
            this.startAutoBackupTimer();
        } catch (e) {}
    }
    async openSettingDialog(defaultActivePanel = "backup-panel", fun) {
        const buttonsHTML = this.cacheItems.map((item => `\n            <div class="cache-item" style="border: 1px solid #eee; border-radius: 8px; padding: 12px;">\n                <div style="font-weight: bold; margin-bottom: 8px;">${item.text}</div>\n                <div style="display: flex; gap: 8px;">\n                    <a class="menu-btn clean-btn" data-key="${item.key}" style="background-color:#448cc2; flex:1; text-align:center;" title="${item.title}">\n                        <span>清理</span>\n                    </a>\n                    <a class="menu-btn view-btn" data-key="${item.key}" style="background-color:#b2bec0; flex:1; text-align:center;" >\n                        <span>查看</span>\n                    </a>\n                </div>\n            </div>\n        `)).join("");
        let videoQualityHtml = "";
        qualityOptions.forEach((option => {
            option.canSelect && (videoQualityHtml += `<option value="${option.quality}">${option.text}</option>`);
        }));
        const coverButtonPlugin = this.getBean("CoverButtonPlugin") || { screenSvg: "", videoSvg: "", handleSvg: "", siteSvg: "", copySvg: "" };
        let settingHtml = `\n            <div style="display: flex; height: 100%;">\n                <div style="width: 140px; flex-shrink: 0; padding: 15px 0; background: #f5f5f5; border-right: 1px solid #ddd;">\n                    <div class="side-menu-item ${"backup-panel" === defaultActivePanel ? "active" : ""}" data-panel="backup-panel">💾 数据备份</div>\n                    <div class="side-menu-item ${"base-panel" === defaultActivePanel ? "active" : ""}" data-panel="base-panel">⚙️ 基础配置</div>\n                    <div class="side-menu-item ${"filter-panel" === defaultActivePanel ? "active" : ""}" data-panel="filter-panel">🚫 屏蔽配置</div>\n                    <div class="side-menu-item ${"task-panel" === defaultActivePanel ? "active" : ""}" data-panel="task-panel">📋 定时任务</div>\n                    <div class="side-menu-item ${"domain-panel" === defaultActivePanel ? "active" : ""}" data-panel="domain-panel" title="第三方视频资源域名配置">🌐 外部网站</div>\n                    <div class="side-menu-item ${"hotkey-panel" === defaultActivePanel ? "active" : ""}" data-panel="hotkey-panel">⌨️ 快捷键配置</div>\n                    <div class="side-menu-item ${"cache-panel" === defaultActivePanel ? "active" : ""}" data-panel="cache-panel">🧹 清理缓存</div>\n                </div>\n        \n                <div style="flex: 1; display: flex; flex-direction: column; height: 100%; ">\n                <div style="flex: 0 0 auto; padding: 8px 10px 0; box-sizing: border-box;">\n                    <input type="text" id="jvSettingSearch" placeholder="🔍 搜索设置项（如：颜色 / 描边 / EMBY / 番号 / 并发 / 备份 / 115）" style="width:100%;padding:6px 8px;border:1px solid #ccd;border-radius:4px;box-sizing:border-box;">\n                    <div id="jvSettingSearchHint" style="font-size:12px;color:#888;margin-top:4px;display:none;"></div>\n                </div>\n                    <div style="flex: 1; margin: 0 10px; padding-bottom: 20px;overflow: hidden">\n                    \n                        <div id="backup-panel" class="content-panel" style="display: ${"backup-panel" === defaultActivePanel ? "block" : "none"};">\n                            <div class="jv-group-title">💾 本地数据管理（导入 / 导出 / 查重命中批量标注 / 全库同步 EMBY / 重置跨源授权）</div>\n                            <div class="setting-item jv-btn-block">\n                                <span class="setting-label">数据管理</span>\n                                <div class="jv-btn-row">\n                                    <a id="importBtn" class="menu-btn" style="background-color:#d25a88"><span>导入数据</span></a>\n                                    <a id="exportBtn" class="menu-btn" style="background-color:#85d0a3"><span>导出数据</span></a>\n                                    <a id="markDupHasDownBtn" class="menu-btn" style="background-color:#c97b3c"><span>查重命中批量标为已下载</span></a>\n                                    <a id="fullSyncEmbyBtn" class="menu-btn" style="background-color:#8a6d3b"><span>全库同步 EMBY 入库状态</span></a>\n                                    <a id="resetXhrAuthBtn" class="menu-btn" style="background-color:#5a7bd2"><span>重置跨源授权</span></a>\n                                </div>\n                            </div>\n                            \n                            <div class="jv-group-title">☁️ WebDAV 备份（一份服务地址 + 定时自动备份）</div>\n                            <div class="setting-item">\n                                <span class="setting-label">WebDav备份</span>\n                                <div>\n                                    <a id="webdavBackupListBtn" class="menu-btn" style="background-color:#5d87c2"><span>查看备份</span></a>\n                                    <a id="webdavBackupBtn" class="menu-btn" style="background-color:#64bb69"><span>备份数据</span></a>\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">服务地址:</span>\n                                <div class="form-content">\n                                    <input id="webDavUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">用户名:</span>\n                                <div class="form-content">\n                                    <input id="webDavUsername">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">密码:</span>\n                                <div class="form-content">\n                                    <input id="webDavPassword" type="password">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">⏰ 启用定时自动备份:</span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableAutoBackup" class="mini-switch" data-tip="开启后按下面的间隔小时数，自动把数据备份到本页配置的这一份 WebDAV。自动备份文件名带 __autobak__ 前缀，与服务里手动「备份数据」产生的文件分开管理。">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">⏱ 自动备份间隔(小时):</span>\n                                <div class="form-content">\n                                    <input id="autoBackupInterval" placeholder="默认 24" data-tip="两次自动备份之间隔多少小时。必须已填写上面的 WebDAV 服务地址/用户名/密码并保存，否则自动备份会静默跳过。">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">🗂 自动备份保留份数:</span>\n                                <div class="form-content">\n                                    <input id="autoBackupKeep" placeholder="默认 3" data-tip="自动备份在云端只保留最近 N 份（默认 3），超出后自动删除最早的那几份。只删文件名带 __autobak__ 前缀的自动备份，绝不碰你手动「备份数据」生成的文件。">\n                                </div>\n                            </div>\n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            <div class="jv-group-title">🧹 危险操作（不可撤销）</div>\n                            <div class="setting-item">\n                                <span class="setting-label">清空所有数据</span>\n                                <div>\n                                    <a id="cleanJhsDataBtn" class="menu-btn" style="background-color:#d22020"><span>清空数据</span></a>\n                                </div>\n                            </div>\n                        </div>\n                        \n                        \n                        \x3c!-- 基础设置面板 --\x3e\n                        <div id="base-panel" class="content-panel" style="display: ${"base-panel" === defaultActivePanel ? "block" : "none"};">\n                            <div class="jv-group-title">🎬 EMBY 查重（服务器 / 命中变色 / 卡片描边）</div>\n                            \x3c!-- 第二梯队 §4/§7：EMBY 查重 + 命中高亮配置 --\x3e\n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    启用 EMBY 查重 <span data-tip="开启后按番号向 EMBY 查询是否已入库；未配置/连不上时静默跳过，不影响其它功能">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="embyEnable" class="mini-switch">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">EMBY 服务器地址:</span>\n                                <div class="form-content wide">\n                                    <input type="text" id="embyServerUrl" placeholder="http://127.0.0.1:8096" style="width:100%">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">EMBY API 密钥:</span>\n                                <div class="form-content wide">\n                                    <input type="password" id="embyApiKey" placeholder="运行时填写，不写入脚本" style="width:100%">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    EMBY API 路径 <span data-tip="默认走 /emby/Items；若你的反代把 /emby 去掉了，选 /Items">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <select id="embyApiPath">\n                                        <option value="">/emby/Items（默认）</option>\n                                        <option value="/Items">/Items</option>\n                                    </select>\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    高亮查重命中卡片 <span data-tip="开启后，列表页按 EMBY 命中结果给卡片描边；关闭则不改动任何卡片">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableEmbyHighlight" class="mini-switch">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">描边颜色与粗细:</span>\n                                <div class="form-content wide">\n                                    <div style="display:flex;align-items:center;gap:8px;padding:0;margin:0;"><input type="color" id="emphasisOutlineColor" data-tip="卡片描边颜色（不用再手写 CSS）" style="width:46px;min-width:46px;flex:0 0 46px;height:26px;padding:1px;margin:0;cursor:pointer;"><select id="emphasisOutlineWidth" data-tip="卡片描边粗细" style="width:auto;flex:1 1 auto;margin:0;"><option value="1px">1px 细</option><option value="2px">2px</option><option value="3px">3px</option><option value="4px">4px 标准</option><option value="6px">6px 粗</option><option value="8px">8px 很粗</option></select></div><input type="text" id="emphasisOutlineStyle" style="display:none;">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    反转高亮 <span data-tip="开启后改为高亮未命中的卡片，默认高亮命中卡片">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="reverseEmphasis" class="mini-switch">\n                                </div>\n                            </div>\n                            <div class="jv-group-title">🏷 已鉴定标签与鉴定操作</div>\n                            <div class="setting-item">\n                                <span class="setting-label">已鉴定标签展示位置:</span>\n                                <div class="form-content">\n                                    <select id="tagPosition">\n                                        <option value="rightTop">右上</option>\n                                        <option value="leftTop">左上</option>\n                                    </select>\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">已鉴定内容处理方式:</span>\n                                <div class="form-content">\n                                    <select id="movieShowType">\n                                        <option value="hide">隐藏</option>\n                                        <option value="visibility">透明</option>\n                                    </select>\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    鉴定补录演员信息 <span data-tip="在列表页进行鉴定是获取不到演员名称的, 开启后, 额外解析详情页补录演员名称, 因发请求解析费时, 会被以往慢1秒左右">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableSaveActressCarInfo" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">🔘 列表页功能按钮（打开待鉴定 / 打开已收藏）</div>\n                            <div class="setting-item" style="margin-top:10px">\n                                <span class="setting-label">\n                                    🔘 列表页功能按钮（打开待鉴定 / 打开已收藏）\n                                </span>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">按钮-打开待鉴定:</span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="showWaitCheckBtn" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">按钮-打开已收藏:</span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="showWaitDownBtn" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">打开待鉴定|已收藏 窗口数:</span>\n                                <div class="form-content">\n                                    <input type="number" id="waitCheckCount" min="1" max="20" style="width: 100%;">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">随机打开已收藏:</span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="randomOpenWaitDown" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">🖼 封面快捷按钮（缩略图 / 预览 / 鉴定 / 跳转 / 复制）</div>\n                            <div class="setting-item" style="margin-top:10px">\n                                <span class="setting-label">\n                                    🖼 封面快捷按钮（缩略图 / 预览 / 鉴定 / 跳转 / 复制）\n                                </span>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    ${coverButtonPlugin.screenSvg}长缩略图:\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableScreenSvg" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    ${coverButtonPlugin.videoSvg}预览视频:\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableVideoSvg" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    ${coverButtonPlugin.handleSvg}鉴定按钮:\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableHandleSvg" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    ${coverButtonPlugin.siteSvg}第三方跳转:\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableSiteSvg" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    ${coverButtonPlugin.copySvg}复制按钮:\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableCopySvg" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n\n                            <div class="setting-item">\n                                <span class="setting-label">预览视频默认画质:</span>\n                                <div class="form-content">\n                                    <select id="videoQuality">\n                                        ${videoQualityHtml}\n                                    </select>\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">评论区条数:</span>\n                                <div class="form-content">\n                                    <select id="reviewCount">\n                                        <option value="10">10条</option>\n                                        <option value="20">20条</option>\n                                        <option value="30">30条</option>\n                                        <option value="40">40条</option>\n                                        <option value="50">50条</option>\n                                    </select>\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item ${isJavDb ? "" : "do-hide"}">\n                                <span class="setting-label">\n                                    高亮已收藏演员 <span data-tip="详情页, 对已收藏的演员进行边框高亮提醒">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableFavoriteActresses" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item ${isJavDb ? "" : "do-hide"}">\n                                <span id="highlightedTagLabel" class="setting-label">\n                                    分类标签|高亮演员-边框样式:\n                                </span>\n                                <div class="form-content" style="display: flex; align-items: center;">\n                                    <input type="number" id="highlightedTagNumber" min="0" max="20">\n                                    <input type="color" id="highlightedTagColor">\n                                </div>\n                            </div>\n\n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">🌐 网络与日志（超时 / 重试 / 控制台）</div>\n                            <div class="setting-item">\n                                <span class="setting-label">请求超时时间(毫秒):</span>\n                                <div class="form-content">\n                                    <input type="number" id="httpTimeout" min="1000" max="10000" style="width: 100%;">\n                                </div>\n                            </div>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">请求失败重试次数:</span>\n                                <div class="form-content">\n                                    <input type="number" id="httpRetryCount" min="0" max="10" style="width: 100%;">\n                                </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="setting-item">\n                                <span class="setting-label">\n                                    启用控制台日志:\n                                </span>\n                                <div class="form-content">\n                                    <select id="enableClog">\n                                        <option value="no">禁用</option>\n                                        <option value="yes">开启</option>\n                                    </select>\n                                </div>\n                            </div>\n\n                            <div class="setting-item">\n                                <span class="setting-label">日志最大行数:</span>\n                                <div class="form-content">\n                                    <input type="number" id="clogMsgCount" min="100" max="3000" style="width: 100%;">\n                                </div>\n                            </div>\n\n                            <div class="setting-item">\n                                <span class="setting-label">\n                                    记录调试日志\n                                    <span data-tip="开启后才会产生「调试」级日志（排查问题用）。默认关闭以节省日志配额；关闭后即使把日志面板过滤器切到「调试」也不会新增调试日志。">❓</span>\n                                </span>\n                                <div class="form-content">\n                                    <input type="checkbox" id="enableClogDebug" class="mini-switch">\n                                </div>\n                            </div>\n                        </div>\n                        \n                        \x3c!-- 屏蔽设置面板 --\x3e\n                        <div id="filter-panel" class="content-panel" style="display: ${"filter-panel" === defaultActivePanel ? "block" : "none"};">\n                            <div class="jv-group-title">🚫 划词屏蔽（详情页/评论区选中文字右键加入屏蔽词）</div>\n                            <div class="setting-item">\n                                <span class="setting-label">\n                                     启用划词屏蔽 <span data-tip="视频详情页中, 标题或评论区选中文字, 按右键可快捷加入屏蔽词">❓ </span>\n                                </span>\n                                <div style="display: flex">\n                                    <input type="checkbox" id="enableTitleSelectFilter" class="mini-switch">\n                                </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">💬 评论区屏蔽词</div>
                            <div id="reviewKeywordContainer">\n                                <div class="setting-item">\n                                    <span class="setting-label">评论区屏蔽词:</span>\n                                    <div style="display: flex">\n                                        <input type="text" class="keyword-input" placeholder="添加屏蔽词">\n                                        <button class="add-tag-btn">添加</button>\n                                    </div>\n                                </div>\n                                <div class="tag-box"> </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">🎬 视频标题屏蔽词</div>
                            <div id="filterKeywordContainer">\n                                <div class="setting-item">\n                                    <span class="setting-label">视频标题屏蔽词:</span>\n                                    <div style="display: flex">\n                                        <input type="text" class="keyword-input" placeholder="添加屏蔽词">\n                                        <button class="add-tag-btn">添加</button>\n                                    </div>\n                                </div>\n                                <div class="tag-box"> </div>\n                            </div>\n                            \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                            \n                            <div class="jv-group-title">🔢 番号前缀规则屏蔽</div>
                            <div id="codeRuleContainer">\n                                <div class="setting-item">\n                                    <span class="setting-label">番号规则屏蔽:</span>\n                                    <div style="display: flex">\n                                        <input type="text" class="keyword-input" placeholder="添加番号前缀规则,如 ABC 或 123ABC">\n                                        <button class="add-tag-btn">添加</button>\n                                    </div>\n                                </div>\n                                <div class="tag-box"> </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">\n                                    <span data-tip="默认关闭（与旧行为一致）：命中「番号规则屏蔽」的卡片会被隐藏。勾选后不再隐藏，只保留判定不隐藏效果。">❓ </span> 显示「番号规则屏蔽」命中的卡片:\n                                </span>\n                                <div style="display: flex">\n                                    <input type="checkbox" id="showCodeRuleItem" class="mini-switch">\n                                </div>\n                            </div>\n                            <div class="jv-group-title">🖼 封面加载失败换源</div>\n                            <div class="setting-item">\n                                <span class="setting-label">封面换源链:</span>\n                                <div style="display: flex; flex-direction: column; gap: 6px; width: 100%;">\n                                    <textarea id="coverFallbackChain" rows="3" style="width:100%;box-sizing:border-box" placeholder="封面加载失败时的备用图地址,逗号或换行分隔,用 \${code} 代表番号;留空则不换源"></textarea>\n                                    <span style="font-size:12px;color:#888">示例: https://example.com/cover/\${code}.jpg</span>\n                                </div>\n                            </div>\n                        </div>\n                        \x3c!-- 定时任务 --\x3e\n                        <div id="task-panel" class="content-panel" style="display: ${"task-panel" === defaultActivePanel ? "block" : "none"};">\n                        \n                            <div class="jv-group-title">⏱ 全局请求参数（并发 / 间隔）</div>\n                            <div class="setting-item">\n                                <span class="setting-label">请求并发数量:</span>\n                                <div class="form-content">\n                                    <input type="number" id="checkConcurrencyCount" min="2" max="5" style="width: 100%;">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">请求间隔时间(毫秒):</span>\n                                <div class="form-content">\n                                    <input type="number" id="checkRequestSleep" min="0" max="3000" style="width: 100%;">\n                                </div>\n                            </div>\n                            <div class="jv-group-title">⬇️ 115 离线下载</div>\n                            <div class="setting-item">\n                                <span class="setting-label" style="display:flex; align-items:center; gap:5px">\n                                    115 离线保存目录 <span data-tip="填 115 网盘的离线目录名，留空则用网盘默认离线目录；支持 {ny}(番号) 与 {date}(日期) 占位。目录不存在时会自动创建。">❓</span>\n                                </span>\n                                <div class="form-content wide">\n                                    <input type="text" id="savePath115" placeholder="留空=默认离线目录" style="width:100%">\n                                </div>\n                            </div>\n                        \n                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                        \n                            <div class="jv-group-title">🕘 定时任务（黑名单 / 收藏演员 / 最新作品）</div>\n                            <div id="setting-blacklist" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">\n                                <span style="font-size: 14px; font-weight: bold; padding:3px">自动检测屏蔽黑名单演员</span>\n                                <div class="setting-item">\n                                    <span class="setting-label">\n                                        黑名单任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> \n                                    </span>\n                                    <div class="form-content">\n                                        <select id="enableCheckBlacklist">\n                                            <option value="no">禁用</option>\n                                            <option value="yes">开启</option>\n                                        </select>\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">黑名单任务间隔:</span>\n                                    <div class="form-content">\n                                         <select id="checkBlacklist_intervalTime">\n                                            <option value="2">每2小时</option>\n                                            <option value="3">每3小时</option>\n                                            <option value="6">每6小时</option>\n                                            <option value="12">每12小时</option>\n                                            <option value="24">每24小时</option>\n                                        </select>\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">黑名单检测规则:</span>\n                                    <div class="form-content">\n                                         <select id="checkBlacklist_ruleTime">\n                                            <option value="0">全部检测</option>\n                                            <option value="8760">不检测停更1年以上</option>\n                                            <option value="17520">不检测停更2年以上</option>\n                                            <option value="26280">不检测停更3年以上</option>\n                                        </select>\n                                    </div>\n                                </div>\n                            </div>\n                        \n                            <div id="setting-checkFavoriteActress" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;" class="${isJavDb ? "" : "do-hide"}">\n                                <span style="font-size: 14px; font-weight: bold; padding:3px">自动同步已收藏的演员</span>\n                                <div class="setting-item">\n                                    <span class="setting-label">\n                                        收藏演员任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> \n                                    </span>\n                                    <div class="form-content">\n                                        <select id="enableCheckFavoriteActress">\n                                            <option value="no">禁用</option>\n                                            <option value="yes">开启</option>\n                                        </select>\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">收藏演员任务间隔:</span>\n                                    <div class="form-content">\n                                         <select id="checkFavoriteActress_IntervalTime">\n                                            <option value="12">每12小时</option>\n                                            <option value="24">每24小时</option>\n                                        </select>\n                                    </div>\n                                </div>\n                            </div>\n                        \n                            <div id="setting-checkNewVideo" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;" class="${isJavDb ? "" : "do-hide"}">\n                                <span style="font-size: 14px; font-weight: bold; padding:3px">自动检测已收藏演员的最新作品</span>\n                                <div class="setting-item">\n                                    <span class="setting-label">\n                                        最新作品任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> \n                                    </span>\n                                    <div class="form-content">\n                                        <select id="enableCheckNewVideo">\n                                            <option value="no">禁用</option>\n                                            <option value="yes">开启</option>\n                                        </select>\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">最新作品任务间隔:</span>\n                                    <div class="form-content">\n                                         <select id="checkNewVideo_intervalTime">\n                                            <option value="2">每2小时</option>\n                                            <option value="3">每3小时</option>\n                                            <option value="6">每6小时</option>\n                                            <option value="12">每12小时</option>\n                                            <option value="24">每24小时</option>\n                                        </select>\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">最新作品检测规则:</span>\n                                    <div class="form-content">\n                                         <select id="checkNewVideo_ruleTime">\n                                            <option value="0">全部检测</option>\n                                            <option value="8760">不检测停更1年以上</option>\n                                            <option value="17520">不检测停更2年以上</option>\n                                            <option value="26280">不检测停更3年以上</option>\n                                        </select>\n                                    </div>\n                                </div>\n                            </div>\n                        </div>               \n         \n                        \x3c!-- 域名设置面板 --\x3e\n                        <div id="domain-panel" class="content-panel" style="display: ${"domain-panel" === defaultActivePanel ? "block" : "none"};">\n                            <div class="jv-group-title">🌐 站点域名（留空=用脚本内置默认）</div>\n                                <div class="setting-item">\n                                <span class="setting-label">域名 - MissAv:</span>\n                                <div class="form-content">\n                                    <input id="missAvUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - Jable:</span>\n                                <div class="form-content">\n                                    <input id="jableUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - Avgle:</span>\n                                <div class="form-content">\n                                    <input id="avgleUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - JavTrailer:</span>\n                                <div class="form-content">\n                                    <input id="javTrailersUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - 123Av:</span>\n                                <div class="form-content">\n                                    <input id="av123Url">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - JavDb:</span>\n                                <div class="form-content">\n                                    <input id="javDbUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - JavBus:</span>\n                                <div class="form-content">\n                                    <input id="javBusUrl">\n                                </div>\n                            </div>\n                            <div class="setting-item">\n                                <span class="setting-label">域名 - SupJav:</span>\n                                <div class="form-content">\n                                    <input id="supJavUrl">\n                                </div>\n                            </div>           \n                            <!-- §S 番号跳转配置：3 跳转模板({code}占位) + 3 颜色 -->\n                            <div class="jv-group-title">🔗 番号跳转与配色（跳转模板 / Shift 次站 / 颜色 / 修饰键 / FC2 正则 / 连击窗口）</div>\n                                <div class="setting-item"><span class="setting-label">🔗 主站跳转模板:</span><div class="form-content"><input id="jvLinkOpenSite" data-tip="【主站跳转模板】左键（或 Ctrl+左键）点番号时去哪个站。用 \${code} 代表番号，例如 https://javdb.com/search?q=\${code}。默认 javbus。" placeholder="https://www.javbus.com/\${code}"></div></div>\n                            <div class="setting-item"><span class="setting-label">🔗 次站跳转模板(Shift):</span><div class="form-content"><input id="jvLinkSecondarySite" data-tip="【次站跳转模板】Shift+左键点番号时去哪个站。用 \${code} 代表番号，例如 https://www.javbus.com/\${code}。默认 javdb。" placeholder="https://javdb.com/search?q=\${code}"></div></div>\n                            <div class="setting-item"><span class="setting-label">🔗 FC2跳转模板:</span><div class="form-content"><input id="jvLinkFc2Site" data-tip="【FC2 跳转模板】命中「FC2 番号正则」的番号用这个模板打开。用 \${code} 代表番号，例如 https://sukebei.nyaa.si/user/offkab?q=\${code}。" placeholder="https://sukebei.nyaa.si/user/offkab?q=\${code}"></div></div>\n                            <div class="setting-item"><span class="setting-label">🎨 链接颜色:</span><div class="form-content"><input type="color" id="jvLinkColor" data-tip="【番号链接色】未命中 EMBY、也未访问过的番号用这个颜色。默认 #236ED0（蓝）。"></div></div>\n                            <div class="setting-item"><span class="setting-label">🎨 已访问颜色:</span><div class="form-content"><input type="color" id="jvLinkVisitedColor" data-tip="【已访问颜色】点过一次番号之后改用这个颜色。默认 #424F5F（灰蓝）。"></div></div>\n                            <div class="setting-item"><span class="setting-label">🎨 存在颜色:</span><div class="form-content"><input type="color" id="jvLinkExistColor" data-tip="【存在颜色】番号在 EMBY 库里已存在、或命中本地番号清单时用这个颜色。默认 #2A7B5F（墨绿）。"></div></div>\n                            <div class="setting-item"><span class="setting-label">🧲 磁力链接颜色:</span><div class="form-content"><input type="color" id="jvMagnetColor" data-tip="评论/详情磁力与 ed2k 链接文字颜色，默认 #0369a1；留空则用默认"></div></div><div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">🔗 番号文本可点击 <span data-tip="开启后卡片与详情页标题里的番号文字本身可点，效果对齐 Jellyfin 番号过滤；关闭则只保留旁边的胶囊。">❓</span></span><div class="form-content"><input type="checkbox" id="enableTitleCodeLink" class="mini-switch"></div></div>\n<div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">⚡ 加载时自动渲染番号链接 <span data-tip="默认关闭：打开页面后不自动产出胶囊/番号彩链，等你按连击键（默认 ee）再渲染，与旧 Jellyfin 番号过滤一致。勾选后恢复「页面一加载就渲染」。">❓</span></span><div class="form-content"><input type="checkbox" id="autoRenderLinks" class="mini-switch"></div></div>\n<div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">🔗 显示番号胶囊 <span data-tip="默认关闭（对齐 058 决策 #1 条款2）：番号本体已可直接点击，旁边不再重复显示「🔗 番号 ⚪」胶囊。打开后恢复旧胶囊，六态牌子仍跟在番号后。">❓</span></span><div class="form-content"><input type="checkbox" id="capsuleEnabled" class="mini-switch"></div></div>\n<div class="setting-item"><span class="setting-label">🎬 EMBY 命中颜色:</span><div class="form-content"><input type="color" id="jvLinkEmbyColor" data-tip="EMBY 已入库的番号链接颜色，默认 #05b010；命中后右侧会出现可点的 Emby 播放图标"></div></div><div class="jv-group-title">🔢 重排序与发行日期（javdb 列表重排序 + AVBase 发行日期查询）</div>\n                                <div class="setting-item"><span class="setting-label">🔢 重排序抓取页数:</span><div class="form-content"><input type="number" id="resortMaxPages" min="2" max="20" style="width:80px" data-tip="javdb 排序B键合并后续页数（2-20），默认 9"></div></div><div class="setting-item"><span class="setting-label">🔢 重排序显示条数:</span><div class="form-content"><input type="number" id="resortDisplayCount" min="1" max="500" style="width:80px" data-tip="排序后保留前 N 条，默认 100"></div></div><div class="setting-item"><span class="setting-label">🔢 重排序起始页:</span><div class="form-content"><input type="number" id="resortStartPage" min="1" max="20" style="width:80px" data-tip="并发抓取起始页码，默认 2"></div></div><div class="setting-item"><span class="setting-label">🔢 重排序并发批大小:</span><div class="form-content"><input type="number" id="resortBatchSize" min="1" max="20" style="width:80px" data-tip="每批并发页数，默认 3"></div></div><div class="setting-item"><span class="setting-label">🔢 人数正则:</span><div class="form-content wide"><input type="text" id="resortPeoplePattern" placeholder="由\\s*(\\d+)\\s*人" style="width:100%" data-tip="从评分文本提取人数的正则（留空用默认）"></div></div><div class="setting-item"><span class="setting-label">🔢 页码参数名:</span><div class="form-content"><input type="text" id="resortPageParam" placeholder="page" style="width:100px" data-tip="URL 页码参数名，默认 page"></div></div><div class="setting-item"><span class="setting-label">📅 发行日期查询(AVBase):</span><div class="form-content"><input type="checkbox" id="enableReleaseDateQuery" class="mini-switch" data-tip="【查询总开关】Sukebei 列表按番号去 AVBase 查发行日期，默认关闭。打开后才会真的发起查询并在番号后加「📅 日期 (AVBase)」徽标；关掉则完全不出徽标、也不发请求。"></div></div><div class="setting-item"><span class="setting-label">💾 发行日期缓存:</span><div class="form-content"><input type="checkbox" id="enableReleaseCache" class="mini-switch" data-tip="【缓存开关】只决定查到的日期要不要存起来复用（默认开）：打开时同一番号只查一次，之后直接读本地缓存（键 jv_release_date_cache）；关掉则每次刷新都重新实时查 AVBase，比较费请求。它不影响「要不要查」，那只由上一个「发行日期查询」开关决定。"></div></div><div class="setting-item"><span class="setting-label">📂 番号跳转复用同名标签:</span><div class="form-content"><input type="checkbox" id="openLinkInSameTab" class="mini-switch" data-tip="【默认关，与 Jellyfin 番号过滤一致】关闭时每点一个番号都新开一个标签，之前打开的页面都留着；勾选后同站点的番号会依次复用同一个标签（省标签，但后点的会顶掉前一个）。"></div></div><div class="setting-item"><span class="setting-label">🖱 当前页修饰键:</span><div class="form-content"><select id="selfModKey" data-tip="【当前页修饰键】按住这个键再点番号 = 主站模板 + 新标签在后台打开（与 JEL 脚本一致）。默认 Ctrl（同时兼容 Meta/⌘）。它**不**决定跳哪个站，跳站由「主站/次站模板」决定。"><option value="ctrl">Ctrl（默认，含 Meta）</option><option value="shift">Shift</option><option value="alt">Alt</option><option value="meta">Meta</option></select></div></div><div class="setting-item"><span class="setting-label">🖱 次站修饰键:</span><div class="form-content"><select id="secondaryModKey" data-tip="【次站修饰键】按住这个键再点番号 = 用「次站跳转模板」打开。默认 Shift。例：主站 javdb、次站 javbus，则 Shift+左键去 javbus 查同一番号。"><option value="shift">Shift（默认）</option><option value="ctrl">Ctrl（含 Meta）</option><option value="alt">Alt</option><option value="meta">Meta</option></select></div></div><div class="setting-item"><span class="setting-label">🎌 FC2 番号正则:</span><div class="form-content"><input type="text" id="fc2CodePattern" placeholder="^fc2[-_]?ppv|^fc2-" data-tip="命中该正则的番号走 FC2 站点；留空用默认"></div></div><div class="setting-item"><span class="setting-label">⏱ 连击识别窗口(ms):</span><div class="form-content"><input type="number" id="comboIntervalMs" min="100" max="5000" placeholder="500" data-tip="两次按键的最大间隔毫秒，默认 500"></div></div><div class="jv-group-title">🏠 本地番号清单（原 Jellyfin 的本地番号查重）</div>\n                                <div class="setting-item"><span class="setting-label">🏠 本地番号清单查重:</span><div class="form-content"><input type="checkbox" id="localCodeEnable" class="mini-switch" data-tip="开启后，命中本地番号清单的链接显示 L 标记（默认关）"></div></div><div class="setting-item"><span class="setting-label">🔒 有其他标记时仍显示 L:</span><div class="form-content"><input type="checkbox" id="forceShowLocalBtn" class="mini-switch" data-tip="番号已有六态标记时，命中本地清单仍强制显示 L（默认关）"></div></div><div class="setting-item"><span class="setting-label">📋 本地番号清单:</span><div class="form-content"><textarea id="localCodeList" rows="3" placeholder="逗号/分号/空白/换行分隔，如 ABP-340, fc2-1234567"></textarea></div></div>\n                        </div>\n                         \n                         \x3c!-- 快捷键 --\x3e\n                        <div id="hotkey-panel" class="content-panel" style="display: ${"hotkey-panel" === defaultActivePanel ? "block" : "none"};">\n                            <p style="color: #c62222; font-size: 14px;font-weight: bold;margin-bottom: 10px;">连击键保存后立即生效；单键（下方各输入框）保存后需刷新页面生效</p>
                            <p style="color:#555;font-size:12px;margin:-4px 0 8px;">录入方式：单键可直接按 <b>Ctrl / Shift / Alt / Cmd + 任意键</b>（如 Ctrl+Shift+A），连击键依次敲两个字符（如 ss）。留空表示不启用该动作，所有键位都可自定义，表中只是出厂默认建议值。</p>\n                <div class="jv-hotkey-map-box" style="margin:8px 0 12px;padding:8px;background:#fafafa;border:1px dashed #ddd;border-radius:4px;font-size:12px;"></div>\n                            <div class="jv-group-title">🔢 番号六态标注（详情页按钮 / 列表页图片快捷键）</div>\n                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">\n                                <div class="setting-item">\n                                    <span class="setting-label">🚫 屏蔽:</span>\n                                    <div class="form-content">\n                                        <input id="filterHotKey" placeholder="录入快捷键" data-default-hotkey="a" data-tip="【屏蔽快捷键】单键，选中番号链接后按它 = 屏蔽/恢复该番号。默认 a。">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">⭐ 收藏:</span>\n                                    <div class="form-content">\n                                        <input id="favoriteHotKey" placeholder="录入快捷键" data-default-hotkey="s">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">📥️ 已下载:</span>\n                                    <div class="form-content">\n                                        <input id="hasDownHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">🎬 已观看:</span>\n                                    <div class="form-content">\n                                        <input id="hasWatchHotKey" placeholder="录入快捷键"></div>\n</div>
                                    <div class="setting-item">
                                        <span class="setting-label">🔎 暂无资源:</span>
                                        <div class="form-content">
                                            <input id="noResHotKey" placeholder="录入快捷键" data-tip="【暂无资源快捷键】单键，把番号标为「暂无资源」。默认 empty（未设置即不启用）。">
                                        </div>
                                    </div>
                                    <div class="setting-item">
                                        <span class="setting-label">⏳ 待下载:</span>
                                        <div class="form-content">
                                            <input id="waitDownHotKey" placeholder="录入快捷键" data-tip="【待下载快捷键】单键，把番号标为「待下载」。默认 empty（未设置即不启用）。">
                                        </div>
                                    </div>
                                <div class="jv-group-title">🔗 连击键（依次按两个键触发；都可自定义，留空即关闭该动作）</div>
                                <!-- V2 可自定义连击键 -->
<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🔄 重扫/恢复DOM:\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboRescanHotKey" data-default-combo="ss" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 📋 复制番号:\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboCopyCodeHotKey" data-default-combo="ww" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 ee; 只渲染可点链接，点击番号才跳转">❓ </span> 🔗 渲染可点链接(点击才跳):\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboRenderLinksHotKey" data-default-combo="ee" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 oo; 直接打开番号主站">❓ </span> 🌐 直接打开主站:\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboOpenSiteHotKey" data-default-combo="oo" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🧲 复制磁力:\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboCopyMagnetHotKey" data-default-combo="aa" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n<div class="setting-item jv-combo-item">\n                                    <span class="setting-label">\n                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🔗 复制Ed2k:\n                                    </span>\n                                    <div class="form-content">\n                                        <input class="jv-combo-input" data-combo-key="comboCopyEd2kHotKey" data-default-combo="qq" placeholder="录入连击键,如 ss">\n                                    </div>\n                                </div>\n                                \n                                <div class="setting-item jv-combo-item">\n                                <span class="setting-label">\n                                <span data-tip="连击两键,如 zz; 依次按键触发；把选中行的番号+发行日期+磁链按三列复制，未勾选则复制全表（仅 Sukebei）">❓ </span> 📑 复制番号+日期+磁链(仅sukebei):\n                                </span>\n                                <div class="form-content">\n                                <input class="jv-combo-input" data-combo-key="comboCopyTripleHotKey" data-default-combo="zz" placeholder="录入连击键,如 ss">\n                                </div>\n                                </div>\n                                \n                                <div class="setting-item">\n                                    <span class="setting-label">\n                                        <span data-tip="列表页,鼠标放置图片上时可使用快捷键">❓ </span> 对视频列表页启用快捷键:\n                                    </span>\n                                    <div class="form-content">\n                                        <input type="checkbox" id="enableImageHotKey" class="mini-switch">\n                                    </div>\n                                </div>\n                            </div>\n                            \n                            <div class="jv-group-title">▶️ 视频与页面操作（快进 / 折叠章节 / 控制台）</div>\n                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">\n                                <div class="setting-item">\n                                    <span class="setting-label">⏩ 快进:</span>\n                                    <div class="form-content">\n                                        <input id="speedVideoHotKey" placeholder="录入快捷键" data-default-hotkey="z">\n                                    </div>\n                                </div>\n                                \n                                <div class="setting-item">\n                                    <span class="setting-label">▲ 折叠:</span>\n                                    <div class="form-content">\n                                        <input id="foldCategoryHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                \n                                <div class="setting-item">\n                                    <span class="setting-label">💻 控制台:</span>\n                                    <div class="form-content">\n                                        <input id="clogHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                            </div>\n\n\n                            <div class="jv-group-title">👁 显示已鉴定内容（列表页按对应键切换显示/隐藏）</div>\n                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">\n                                <span style="font-size: 14px; font-weight: bold; padding:3px">显示已鉴定内容</span>\n                                <div class="setting-item">\n                                    <span class="setting-label">屏蔽单番号:</span>\n                                    <div class="form-content">\n                                        <input id="showFilterItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">屏蔽演员:</span>\n                                    <div class="form-content">\n                                        <input id="showFilterActorItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">屏蔽关键词:</span>\n                                    <div class="form-content">\n                                        <input id="showFilterKeywordItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">收藏:</span>\n                                    <div class="form-content">\n                                        <input id="showFavoriteItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">已下载:</span>\n                                    <div class="form-content">\n                                        <input id="showHasDownItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">已观看:</span>\n                                    <div class="form-content">\n                                        <input id="showHasWatchItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">暂无资源:</span>\n                                    <div class="form-content">\n                                        <input id="showNoResourceItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">待下载:</span>\n                                    <div class="form-content">\n                                        <input id="showWaitDownItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>\n                                <div class="setting-item">\n                                    <span class="setting-label">显示所有:</span>\n                                    <div class="form-content">\n                                        <input id="showAllItemHotKey" placeholder="录入快捷键">\n                                    </div>\n                                </div>                                \n                            </div>\n\n                        </div>\n                        \n                        <div id="cache-panel" class="content-panel" style="display: ${"cache-panel" === defaultActivePanel ? "block" : "none"};">\n                            <h1 style="text-align:center;font-size: 20px;font-weight: bold">以下操作, 不会对核心数据造成影响</h1>\n                            <br/>               \n                            <div class="jv-group-title">🧹 缓存清理（逐项点击清理，不影响番号库与设置）</div>\n                            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-top: 20px;">\n                                ${buttonsHTML}\n                            </div>    \n                            <div id="cache-data-display" style="margin-top: 20px; display: none;">\n                                <pre style="background: #f5f5f5; padding: 10px; border-radius: 5px; max-height: 400px; overflow: auto;"></pre>\n                            </div>\n                        </div>                        \n                        </div>\n                    \n                    <div style="flex-shrink: 0; padding: 15px 20px; text-align: right; border-top: 1px solid #eee; background: white;display: flex; justify-content: space-between;align-items: baseline;">   \n                        <div>JAV-MultiTag V${jvScriptVersion()}</div>\n                        <button id="saveBtn">保存设置</button>\n                        <button id="clean-all" style="display: none">♾️ 清理全部缓存</button>\n                    </div>\n                </div>\n            </div>\n        `;
        layer.open({
            type: 1,
            title: "设置",
            content: settingHtml,
            area: utils.getResponsiveArea([ "55%", "90%" ]),
            scrollbar: !1,
            success: (layero, index) => {
                $(layero).find(".layui-layer-content").css("position", "relative");
                this.loadForm();
                this.bindClick();
                utils.setupEscClose(index);
                fun && fun();
            },
            end: () => {
                const cbp = this.getBean("CoverButtonPlugin");
                cbp && cbp.enableSvgBtn();
            }
        });
    }
    async simpleSetting() {
        let settingObj = await storageManager.getSetting();
        const showFilterItemHotKey = settingObj.showFilterItemHotKey, showFilterActorItemHotKey = settingObj.showFilterActorItemHotKey, showFilterKeywordItemHotKey = settingObj.showFilterKeywordItemHotKey, showFavoriteItemHotKey = settingObj.showFavoriteItemHotKey, showHasDownItemHotKey = settingObj.showHasDownItemHotKey, showHasWatchItemHotKey = settingObj.showHasWatchItemHotKey, showAllItemHotKey = settingObj.showAllItemHotKey, showNoResourceItemHotKey = settingObj.showNoResourceItemHotKey, showWaitDownItemHotKey = settingObj.showWaitDownItemHotKey;
        return `\n             <div class="jhs-scrollbar" style="margin-top:20px;max-height:90vh; overflow-y:auto;">\n                <div style="margin: 0 10px;">\n                    <div class="setting-item">\n                        <span class="setting-label">\n                            显示已鉴定内容:\n                        </span>\n                        <div class="form-content" style="display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end;">\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">屏蔽单番号${showFilterItemHotKey ? `(${showFilterItemHotKey})` : ""}: </span><input type="checkbox" id="showFilterItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">屏蔽演员${showFilterActorItemHotKey ? `(${showFilterActorItemHotKey})` : ""}: </span><input type="checkbox" id="showFilterActorItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">屏蔽关键词${showFilterKeywordItemHotKey ? `(${showFilterKeywordItemHotKey})` : ""}: </span><input type="checkbox" id="showFilterKeywordItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">收藏${showFavoriteItemHotKey ? `(${showFavoriteItemHotKey})` : ""}: </span><input type="checkbox" id="showFavoriteItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">已下载${showHasDownItemHotKey ? `(${showHasDownItemHotKey})` : ""}: </span><input type="checkbox" id="showHasDownItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">已观看${showHasWatchItemHotKey ? `(${showHasWatchItemHotKey})` : ""}: </span><input type="checkbox" id="showHasWatchItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">暂无资源${showNoResourceItemHotKey ? `(${showNoResourceItemHotKey})` : ""}: </span><input type="checkbox" id="showNoResourceItem" class="mini-switch"><br/>\n                            <span style="display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left">待下载${showWaitDownItemHotKey ? `(${showWaitDownItemHotKey})` : ""}: </span><input type="checkbox" id="showWaitDownItem" class="mini-switch"><br/>\n                        </div>\n                    </div>\n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="快速显示所有已鉴定内容,减少对以上开关的频繁操作">❓ </span> 显示所有${showAllItemHotKey ? `(${showAllItemHotKey})` : ""}:\n                        </span>\n                        <div class="form-content" style="display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end;">\n                            <input type="checkbox" id="showAllItem" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <hr style="border: 0; height: 1px; margin:10px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n                    \n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="点击封面的打开方式,弹窗|新窗口">❓ </span>弹窗方式打开页面:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                             <input type="checkbox" id="dialogOpenDetail" class="mini-switch">\n                        </div>\n                    </div>      \n                    \n                    <div class="setting-item">\n                        <span class="setting-label">鉴定后立即关闭页面:</span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="needClosePage" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <hr style="border: 0; height: 1px; margin:10px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n\n                    <div class="setting-item">\n                        <span class="setting-label">\n                             <span data-tip="使用瀑布流模式, 排序方式将调整为默认">❓ </span>瀑布流模式:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="autoPage" class="mini-switch">\n                        </div>\n                    </div>\n\n                    <div class="setting-item">\n                        <span class="setting-label">\n                             <span data-tip="瀑布流自动翻页的最大页数，1-60，默认 60。javdb 的 c11 月榜固定 30 页；超过上限时停止继续加载。">❓ </span>瀑布流最大页数:\n                        </span>\n                        <div class="form-content">\n                            <input type="number" id="autoPageMaxPages" min="1" max="60" placeholder="60" style="width: 100%;">\n                        </div>\n                    </div>\n       \n                    <div class="setting-item">\n                        <span class="setting-label">启用标题翻译:</span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="translateTitle" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <div class="setting-item">\n                        <span class="setting-label">启用悬浮大图:</span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="hoverBigImg" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                                        \n                    <div class="setting-item">\n                        <span class="setting-label">启用115视频匹配: </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enable115Match" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <hr style="border: 0; height: 1px; margin:10px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n\n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="详情页是否展示女优年龄、三围等信息">❓ </span>加载女优信息:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enableLoadActressInfo" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="详情页第三方资源检测,如missAv,123AV">❓ </span>加载第三方视频资源:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enableLoadOtherSite" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="详情页图片区首列位置加载长缩略图">❓ </span>加载长缩略图:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enableLoadScreenShot" class="mini-switch">\n                        </div>\n                    </div>\n                    \n                     <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="详情页解析更多更高画质的预览视频">❓ </span>更高画质预览视频:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enableLoadPreviewVideo" class="mini-switch">\n                        </div>\n                    </div>\n\n                    <hr style="border: 0; height: 1px; margin:10px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>\n\n                    <div class="setting-item">\n                        <span class="setting-label">\n                            <span data-tip="列数6以上,建议开启竖图">❓ </span>竖图模式:\n                        </span>\n                        <div class="form-content" style="text-align: right;">\n                            <input type="checkbox" id="enableVerticalModel" class="mini-switch">\n                        </div>\n                    </div>\n                                    \n                    <div class="setting-item">\n                        <span class="setting-label">页面列数: <span id="showContainerColumns"></span></span>\n                        <div class="form-content">\n                            <input type="range" id="containerColumns" min="2" max="10" step="1" style="padding:5px 0">\n                        </div>\n                    </div>\n                    \n                    <div class="setting-item">\n                        <span class="setting-label">页面宽度: <span id="showContainerWidth"></span></span>\n                        <div class="form-content">\n                            <input type="range" id="containerWidth" min="0" max="30" step="1" style="padding:5px 0">\n                        </div>\n                    </div>\n                </div>\n                <div style="padding: 0 20px 15px; text-align: right; border-top: 1px solid #eee;">   \n                    <button id="helpBtn" style="float:left;">常见问题</button>\n                    <button id="moreBtn">更多设置</button>\n                </div>\n            </div>\n        `;
    }
    async loadForm() {
        let settingObj = await storageManager.getSetting();
        // 第二梯队 §4/§7：EMBY 查重 + 高亮配置回填
        $("#embyEnable").prop("checked", settingObj.embyEnable === YES);
        $("#embyServerUrl").val(settingObj.serverUrl || "http://127.0.0.1:8096");
        $("#embyApiKey").val(settingObj.apiKey || "");
        $("#embyApiPath").val(settingObj.embyApiPath || "");
        $("#enableEmbyHighlight").prop("checked", settingObj.enableEmbyHighlight === YES);
        $("#emphasisOutlineStyle").val(settingObj.emphasisOutlineStyle || "2px solid red");
        (function () {
            const rawVal = String(settingObj.emphasisOutlineStyle || "2px solid red");
            const named = { red: "#ff0000", blue: "#0000ff", green: "#008000", lime: "#00ff00", yellow: "#ffff00", orange: "#ffa500", purple: "#800080", black: "#000000", white: "#ffffff", gray: "#808080", grey: "#808080", cyan: "#00ffff", magenta: "#ff00ff", navy: "#000080", teal: "#008080", maroon: "#800000", olive: "#808000", silver: "#c0c0c0", pink: "#ffc0cb", brown: "#a52a2a", gold: "#ffd700" };
            const mw = rawVal.match(/^([0-9]+(?:\.[0-9]+)?(?:px|em|rem|pt))/i);
            const w = mw ? mw[1].toLowerCase() : "2px";
            const rest = rawVal.replace(/^[0-9]+(?:\.[0-9]+)?(?:px|em|rem|pt)/i, "").replace(/^\s*solid\s*/i, "").trim();
            let c = "#ff0000";
            if (/^#[0-9a-fA-F]{3}$/.test(rest)) c = "#" + rest[1] + rest[1] + rest[2] + rest[2] + rest[3] + rest[3];
            else if (/^#[0-9a-fA-F]{6}/.test(rest)) c = rest.slice(0, 7).toLowerCase();
            else if (named[rest.toLowerCase()]) c = named[rest.toLowerCase()];
            const $w = $("#emphasisOutlineWidth");
            if ($w.length && !$w.find('option[value="' + w + '"]').length) $w.prepend($("<option>").attr("value", w).text(w));
            $w.val(w);
            $("#emphasisOutlineColor").val(c);
            $("#emphasisOutlineStyle").val(rawVal);
            $("#emphasisOutlineColor, #emphasisOutlineWidth").off("input.jvOutline change.jvOutline").on("input.jvOutline change.jvOutline", function () {
                const cc = $("#emphasisOutlineColor").val() || "#ff0000";
                const ww = $("#emphasisOutlineWidth").val() || "2px";
                $("#emphasisOutlineStyle").val(ww + " solid " + cc);
            });
        })();
        $("#reverseEmphasis").prop("checked", settingObj.reverseEmphasis === YES);
        // §S：番号跳转 3 模板 + 3 颜色回填（颜色输入只接受 6 位，默认 8 位截前 7）
        $("#jvLinkOpenSite").val(settingObj.jvLinkOpenSite || "https://www.javbus.com/${code}");
        $("#jvLinkSecondarySite").val(settingObj.jvLinkSecondarySite || "https://javdb.com/search?q=${code}");
        $("#jvLinkFc2Site").val(settingObj.jvLinkFc2Site || "https://sukebei.nyaa.si/user/offkab?q=${code}");
        $("#jvLinkColor").val((settingObj.jvLinkColor || "#236ED0FF").slice(0, 7));
        $("#jvLinkVisitedColor").val((settingObj.jvLinkVisitedColor || "#424F5FFF").slice(0, 7));
        $("#jvLinkExistColor").val((settingObj.jvLinkExistColor || "#2A7B5FFF").slice(0, 7));
        // §8：Sukebei 发行日期查询开关（默认关）
        $("#enableReleaseDateQuery").prop("checked", settingObj.enableReleaseDateQuery === YES);
        // 批次F #7：发行日期缓存开关（默认启用；仅显式 NO 时关闭）
        $("#enableReleaseCache").prop("checked", settingObj.enableReleaseCache !== NO);        // 批次G #3/#4：本地番号清单查重回填
        $("#localCodeEnable").prop("checked", settingObj.localCodeEnable === YES || settingObj.localCodeEnable === true);
        $("#forceShowLocalBtn").prop("checked", settingObj.forceShowLocalBtn === YES || settingObj.forceShowLocalBtn === true);
        $("#localCodeList").val(Array.isArray(settingObj.localCodeList) ? settingObj.localCodeList.join("\n") : (settingObj.localCodeList || ""));
        // 批次H #6/#11：同名标签打开 + 修饰键/FC2正则/连击窗口回填（默认值零回归）
        /* R-38：面板回填必须与 jvLinkCfg 的默认值同源（JEL 默认 false = 不勾选）。
           旧写法把「未配置」判成勾选，用户从没动过这项也会看到打勾，与真实行为相反。 */
        $("#openLinkInSameTab").prop("checked", settingObj.openLinkInSameTab === YES || settingObj.openLinkInSameTab === true || settingObj.openLinkInSameTab === "true");
        $("#selfModKey").val(settingObj.selfModKey || "ctrl");
        $("#secondaryModKey").val(settingObj.secondaryModKey || "shift");
        $("#fc2CodePattern").val(settingObj.fc2CodePattern || "");
        $("#comboIntervalMs").val(settingObj.comboIntervalMs || 500);
        // 批次F：磁力链接独立配色 + 重排序 6 参数回填（默认值与原硬编码一致）
        $("#jvMagnetColor").val((settingObj.jvMagnetColor || "#0369a1").slice(0, 7));
        $("#jvLinkEmbyColor").val((settingObj.jvLinkEmbyColor || "#05b010").slice(0, 7));
        $("#enableTitleCodeLink").prop("checked", jvCfgTruthy(settingObj.enableTitleCodeLink === undefined ? YES : settingObj.enableTitleCodeLink));
        $("#autoRenderLinks").prop("checked", jvCfgTruthy(settingObj.autoRenderLinks));
        /* 批 1-4：胶囊默认关闭，只有显式开启才勾选。 */
        $("#capsuleEnabled").prop("checked", jvCfgTruthy(settingObj.capsuleEnabled));
        $("#savePath115").val(settingObj.savePath115 || "");
        $("#resortMaxPages").val(settingObj.resortMaxPages || 9);
        $("#resortDisplayCount").val(settingObj.resortDisplayCount || 100);
        $("#resortStartPage").val(settingObj.resortStartPage || 2);
        $("#resortBatchSize").val(settingObj.resortBatchSize || 3);
        $("#resortPeoplePattern").val(settingObj.resortPeoplePattern || "");
        $("#resortPageParam").val(settingObj.resortPageParam || "page");
        $("#videoQuality").val(settingObj.videoQuality);
        $("#reviewCount").val(settingObj.reviewCount || 20);
        $("#tagPosition").val(settingObj.tagPosition || "rightTop");
        $("#movieShowType").val(settingObj.movieShowType || "hide");
        $("#waitCheckCount").val(settingObj.waitCheckCount || 5);
        $("#showWaitCheckBtn").prop("checked", !settingObj.showWaitCheckBtn || settingObj.showWaitCheckBtn === YES);
        $("#showWaitDownBtn").prop("checked", !settingObj.showWaitDownBtn || settingObj.showWaitDownBtn === YES);
        $("#randomOpenWaitDown").prop("checked", !!settingObj.randomOpenWaitDown && settingObj.randomOpenWaitDown === YES);
        $("#checkConcurrencyCount").val(settingObj.checkConcurrencyCount || 2);
        $("#checkRequestSleep").val(settingObj.checkRequestSleep || 100);
        $("#enableCheckBlacklist").val(settingObj.enableCheckBlacklist || YES);
        $("#checkBlacklist_intervalTime").val(settingObj.checkBlacklist_intervalTime || 12);
        $("#checkBlacklist_ruleTime").val(settingObj.checkBlacklist_ruleTime || 8760);
        $("#enableCheckFavoriteActress").val(settingObj.enableCheckFavoriteActress || YES);
        $("#checkFavoriteActress_IntervalTime").val(settingObj.checkFavoriteActress_IntervalTime || 24);
        $("#enableCheckNewVideo").val(settingObj.enableCheckNewVideo || YES);
        $("#checkNewVideo_intervalTime").val(settingObj.checkNewVideo_intervalTime || 12);
        $("#checkNewVideo_ruleTime").val(settingObj.checkNewVideo_ruleTime || 8760);
        const highlightedTagNumber = settingObj.highlightedTagNumber || 1, highlightedTagColor = settingObj.highlightedTagColor || "#ce2222";
        $("#highlightedTagNumber").val(settingObj.highlightedTagNumber || 1);
        $("#highlightedTagColor").val(settingObj.highlightedTagColor || "#ce2222");
        $("#highlightedTagLabel").css("border", `${highlightedTagNumber}px solid ${highlightedTagColor}`);
        $("#enableClog").val(settingObj.enableClog || YES);
        $("#clogMsgCount").val(settingObj.clogMsgCount || 2e3);
        $("#enableClogDebug").prop("checked", settingObj.enableClogDebug === YES);
        $("#httpTimeout").val(settingObj.httpTimeout || 5e3);
        $("#httpRetryCount").val(settingObj.httpRetryCount || 3);
        $("#webDavUrl").val(settingObj.webDavUrl || "");
        $("#webDavUsername").val(settingObj.webDavUsername || "");
        $("#webDavPassword").val(settingObj.webDavPassword || "");
        // 批 4-1（058 §1H 条款1）：双 WebDAV 槽砍成单槽。第 2 槽控件已删除；
        // 用户 setting 里残留的 webDavUrl2/Username2/Password2 旧值**不主动清除**（避免抹掉老配置、误伤回滚），只不再读写。
        // 批 4-2 / 4-3（058 §1H 条款2、3）：定时自动备份的三个控件。
        $("#enableAutoBackup").prop("checked", settingObj.enableAutoBackup === YES);
        $("#autoBackupInterval").val(settingObj.autoBackupInterval || 24);
        $("#autoBackupKeep").val(settingObj.autoBackupKeep || JV_AUTO_BACKUP_KEEP);
        $("#coverFallbackChain").val(settingObj.coverFallbackChain || "");
        // 批次S P2：番号规则屏蔽命中卡片的显隐开关（此前只读不写、无控件，恒为 NO → 永远隐藏）
        $("#showCodeRuleItem").prop("checked", settingObj.showCodeRuleItem === YES);
        $("#enableTitleSelectFilter").prop("checked", !settingObj.enableTitleSelectFilter || settingObj.enableTitleSelectFilter === YES);
        $("#enableFavoriteActresses").prop("checked", !settingObj.enableFavoriteActresses || settingObj.enableFavoriteActresses === YES);
        $("#enableSaveActressCarInfo").prop("checked", !!settingObj.enableSaveActressCarInfo && settingObj.enableSaveActressCarInfo === YES);
        $("#enableScreenSvg").prop("checked", !settingObj.enableScreenSvg || settingObj.enableScreenSvg === YES);
        $("#enableVideoSvg").prop("checked", !settingObj.enableVideoSvg || settingObj.enableVideoSvg === YES);
        $("#enableHandleSvg").prop("checked", !settingObj.enableHandleSvg || settingObj.enableHandleSvg === YES);
        $("#enableSiteSvg").prop("checked", !settingObj.enableSiteSvg || settingObj.enableSiteSvg === YES);
        $("#enableCopySvg").prop("checked", !settingObj.enableCopySvg || settingObj.enableCopySvg === YES);
        // 批次二 LOADFORM-NULLGUARD：新站域(如 sukebei)只注册 10 个插件、无 OtherSitePlugin，
        // getBean 返回 undefined，直接 await .getMissAvUrl() 会抛 TypeError 中断后续关键词/规则标签回填。
        // 加 null-guard：插件缺失时从 settingObj 回填已存域名（若有），保证设置面板其余部分照常加载。
        const urlFieldKeys = [ "missAvUrl", "jableUrl", "avgleUrl", "javTrailersUrl", "av123Url", "javDbUrl", "javBusUrl", "supJavUrl" ];
        const otherSitePlugin = this.getBean("OtherSitePlugin");
        if (otherSitePlugin) {
            try {
                const missAvUrl = await otherSitePlugin.getMissAvUrl(), jableUrl = await otherSitePlugin.getjableUrl(), avgleUrl = await otherSitePlugin.getAvgleUrl(), javTrailersUrl = await otherSitePlugin.getJavTrailersUrl(), av123Url = await otherSitePlugin.getAv123Url(), javDbUrl = await otherSitePlugin.getJavDbUrl(), javBusUrl = await otherSitePlugin.getJavBusUrl(), supJavUrl = await otherSitePlugin.getSupJavUrl();
                $("#missAvUrl").val(missAvUrl);
                $("#jableUrl").val(jableUrl);
                $("#avgleUrl").val(avgleUrl);
                $("#javTrailersUrl").val(javTrailersUrl);
                $("#av123Url").val(av123Url);
                $("#javDbUrl").val(javDbUrl);
                $("#javBusUrl").val(javBusUrl);
                $("#supJavUrl").val(supJavUrl);
            } catch (e) { jvWarn("外部站域名回填跳过", e && e.message ? e.message : e); }
        } else {
            urlFieldKeys.forEach((key => {
                if (settingObj[key] !== void 0 && settingObj[key] !== null) $("#" + key).val(settingObj[key]);
            }));
        }
        let reviewKeywordList = await storageManager.getReviewFilterKeywordList(), filterKeywordList = await storageManager.getTitleFilterKeyword(), codeRuleList = await storageManager.getCodeFilterRules();
        reviewKeywordList && reviewKeywordList.forEach((reviewKeyword => {
            this.addLabelTag("#reviewKeywordContainer", reviewKeyword);
        }));
        filterKeywordList && filterKeywordList.forEach((reviewKeyword => {
            this.addLabelTag("#filterKeywordContainer", reviewKeyword);
        }));
        codeRuleList.forEach((rule => this.addLabelTag("#codeRuleContainer", typeof rule === "string" ? rule : (rule.prefix || rule.code || ""))));
        [ "#reviewKeywordContainer", "#filterKeywordContainer", "#codeRuleContainer" ].forEach((containerId => {
            $(`${containerId} .add-tag-btn`).on("click", (event => this.addKeyword(event, containerId)));
            $(`${containerId} .keyword-input`).on("keypress", (event => {
                "Enter" === event.key && this.addKeyword(event, containerId);
            }));
        }));
        $("#hotkey-panel [id]").map(((i, el) => el.id)).get().forEach((containerId => {
            const $element = $(`#${containerId}`), defaultValue = void 0 !== settingObj[containerId] ? settingObj[containerId] : $element.attr("data-default-hotkey") || "";
            $element.val(defaultValue).on("input", (event => {
                let value = $(event.target).val();
                if (/[\u4e00-\u9fa5]/.test(value) || /^Shift[a-zA-Z0-9]+$/.test(value)) {
                    $(event.target).val("");
                    show.error("非法输入：不能输入中文或输入法转换错误");
                }
            })).on("keydown", (event => this.handleHotkeyInput(event, $element)));
        }));
        // 批次S P1（数据丢失修复）：6 个连击框只有 data-combo-key、没有 id，
        // 不在上面 "#hotkey-panel [id]" 通用回填链内；缺这一段会导致「打开设置→直接保存」把已存连击键清空。
        if (typeof JV_COMBO_KEYS !== "undefined") JV_COMBO_KEYS.forEach(function (def) {
            const comboEl = document.querySelector('.jv-combo-input[data-combo-key="' + def.k + '"]');
            /* 批次 2-1（058 #5）：仅「从未保存」才回落默认；用户清空即视为关闭。 */
            if (comboEl) { const v = settingObj[def.k]; comboEl.value = (v === undefined || v === null) ? String(def.d || "") : String(v).toLowerCase(); }
        });
        $("#enableImageHotKey").prop("checked", !!settingObj.enableImageHotKey && settingObj.enableImageHotKey === YES);
        this.renderHotkeyMap();
    }
    // E批次 #9：动态渲染「键位 → 功能」对照表。键位值与功能标签均从当前 DOM 实时读取，
    // 不写死映射——后续 H 批次改造 EE/openSite 语义或改默认键位后，此表自动反映最新配置。
    renderHotkeyMap() {
        const $box = $(".jv-hotkey-map-box");
        if (!$box.length) return;
        const rows = [];
        $("#hotkey-panel .setting-item").each(((i, item) => {
            const $item = $(item);
            const $input = $item.find('input[id$="HotKey"]:not([type=checkbox]), input.jv-combo-input').first();
            if (!$input.length) return;
            const label = ($item.find(".setting-label").first().text() || "").replace("❓", "").replace(/\s+/g, " ").trim();
            if (!label) return;
            const val = ($input.val() || "").trim();
            rows.push(`<div style="display:flex;justify-content:space-between;gap:12px;padding:1px 0;"><span>${label}</span><b style="color:#236ed0;">${val || "（未设置）"}</b></div>`);
        }));
        $box.html(`<div style="font-weight:bold;margin-bottom:4px;">⌨️ 当前键位对照（功能 → 键位）</div>${rows.join("")}`);
    }
    handleHotkeyInput(event, $input) {
        event.preventDefault();
        const hotkey = this.parseHotkey(event);
        "" !== hotkey ? this.isDuplicateHotkey(hotkey, $input.attr("id")) ? show.error("该快捷键已被其他功能使用！") : $input.val(hotkey) : $input.val("");
    }
    parseHotkey(event) {
        if ("Backspace" === event.key || "Process" === event.key) return "";
        const keys = [];
        event.ctrlKey && keys.push("Ctrl");
        event.shiftKey && keys.push("Shift");
        event.altKey && keys.push("Alt");
        event.metaKey && keys.push("Cmd");
        const key = {
            " ": "Space",
            Control: "Ctrl",
            Meta: "Cmd",
            ArrowUp: "Up",
            ArrowDown: "Down",
            ArrowLeft: "Left",
            ArrowRight: "Right"
        }[event.key] || (event.key.length > 1 ? event.key.replace("Arrow", "") : event.key);
        [ "Control", "Shift", "Alt", "Meta" ].includes(event.key) || keys.push(key);
        return keys.length > 0 ? keys.join("+") : "";
    }
    isDuplicateHotkey(hotkey, currentInputId) {
        let isDuplicate = !1;
        $("#hotkey-panel [id]").each(((i, el) => {
            if (el.id !== currentInputId && hotkey && hotkey === $(el).val()) {
                isDuplicate = !0;
                return !1;
            }
        }));
        /* 批次 2-1（058 #5）：连击键也纳入查重 —— 旧实现只查 #hotkey-panel [id]，
           6 个 .jv-combo-input 没有 id，故与单键撞键时不会提示。 */
        if (!isDuplicate && hotkey) {
            document.querySelectorAll("#hotkey-panel .jv-combo-input[data-combo-key]").forEach(function (el) {
                if (isDuplicate) return;
                if (el.getAttribute("data-combo-key") === currentInputId) return;
                if (String(el.value || "").trim().toLowerCase() === hotkey) isDuplicate = !0;
            });
        }
        return isDuplicate;
    }
    async initSimpleSettingForm() {
        let settingObj = await storageManager.getSetting();
        $("#containerColumns").val(settingObj.containerColumns || 5);
        $("#showContainerColumns").text(settingObj.containerColumns || 5);
        $("#containerWidth").val((settingObj.containerWidth || 100) - 70);
        $("#showContainerWidth").text((settingObj.containerWidth || 100) + "%");
        $("#dialogOpenDetail").prop("checked", !settingObj.dialogOpenDetail || settingObj.dialogOpenDetail === YES);
        $("#needClosePage").prop("checked", !settingObj.needClosePage || settingObj.needClosePage === YES);
        $("#autoPage").prop("checked", !settingObj.autoPage || settingObj.autoPage === YES);
        $("#autoPageMaxPages").val(settingObj.autoPageMaxPages || 60);
        $("#translateTitle").prop("checked", !settingObj.translateTitle || settingObj.translateTitle === YES);
        $("#enableLoadActressInfo").prop("checked", !settingObj.enableLoadActressInfo || settingObj.enableLoadActressInfo === YES);
        $("#enableLoadOtherSite").prop("checked", !settingObj.enableLoadOtherSite || settingObj.enableLoadOtherSite === YES);
        $("#containerColumns").on("input", (async event => {
            let columns = $("#containerColumns").val();
            $("#showContainerColumns").text(columns);
            if (isJavDb) {
                document.querySelector(".movie-list").style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
            }
            if (isJavBus) {
                document.querySelector(".masonry").style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
            }
            await storageManager.saveSettingItem("containerColumns", columns);
            this.applyImageMode();
        }));
        $("#containerWidth").on("input", (async event => {
            let containerWidth = parseInt($(event.target).val());
            const value = containerWidth + 70 + "%";
            $("#showContainerWidth").text(value);
            if (isJavDb) {
                document.querySelector("section .container").style.minWidth = value;
            }
            if (isJavBus) {
                document.querySelector(".container-fluid .row").style.minWidth = value;
            }
            storageManager.saveSettingItem("containerWidth", containerWidth + 70);
        }));
        $("#dialogOpenDetail").on("change", (event => {
            let dialogOpenDetail = $("#dialogOpenDetail").is(":checked") ? YES : NO;
            storageManager.saveSettingItem("dialogOpenDetail", dialogOpenDetail);
        }));
        $("#showFilterItem").prop("checked", !!settingObj.showFilterItem && settingObj.showFilterItem === YES);
        $("#showFilterActorItem").prop("checked", !!settingObj.showFilterActorItem && settingObj.showFilterActorItem === YES);
        $("#showFilterKeywordItem").prop("checked", !!settingObj.showFilterKeywordItem && settingObj.showFilterKeywordItem === YES);
        $("#showFavoriteItem").prop("checked", !settingObj.showFavoriteItem || settingObj.showFavoriteItem === YES);
        $("#showHasDownItem").prop("checked", !settingObj.showHasDownItem || settingObj.showHasDownItem === YES);
        $("#showHasWatchItem").prop("checked", !settingObj.showHasWatchItem || settingObj.showHasWatchItem === YES);
        $("#showNoResourceItem").prop("checked", !settingObj.showNoResourceItem || settingObj.showNoResourceItem === YES);
        $("#showWaitDownItem").prop("checked", !settingObj.showWaitDownItem || settingObj.showWaitDownItem === YES);
        $("#showFilterItem").on("change", (async event => {
            let showFilterItem = $("#showFilterItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showFilterItem", showFilterItem);
            window.refresh();
        }));
        $("#showFilterActorItem").on("change", (async event => {
            let showFilterActorItem = $("#showFilterActorItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showFilterActorItem", showFilterActorItem);
            window.refresh();
        }));
        $("#showFilterKeywordItem").on("change", (async event => {
            let showFilterKeywordItem = $("#showFilterKeywordItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showFilterKeywordItem", showFilterKeywordItem);
            window.refresh();
        }));
        $("#showFavoriteItem").on("change", (async event => {
            let showFavoriteItem = $("#showFavoriteItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showFavoriteItem", showFavoriteItem);
            window.refresh();
        }));
        $("#showHasDownItem").on("change", (async event => {
            let showHasDownItem = $("#showHasDownItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showHasDownItem", showHasDownItem);
            window.refresh();
        }));
        $("#showHasWatchItem").on("change", (async event => {
            let showHasWatchItem = $("#showHasWatchItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showHasWatchItem", showHasWatchItem);
            window.refresh();
        }));
        $("#showNoResourceItem").on("change", (async event => {
            let showNoResourceItem = $("#showNoResourceItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showNoResourceItem", showNoResourceItem);
            window.refresh();
        }));
        $("#showWaitDownItem").on("change", (async event => {
            let showWaitDownItem = $("#showWaitDownItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showWaitDownItem", showWaitDownItem);
            window.refresh();
        }));
        const $otherCheckboxes = $("#showFilterItem, #showFilterActorItem, #showFilterKeywordItem, #showFavoriteItem, #showHasDownItem, #showHasWatchItem, #showNoResourceItem, #showWaitDownItem"), updateOtherCheckboxesState = () => {
            const isShowAllChecked = $("#showAllItem").is(":checked");
            $otherCheckboxes.prop("disabled", isShowAllChecked);
            isShowAllChecked ? $otherCheckboxes.attr("data-tip", "请先关闭显示所有才可点击") : $otherCheckboxes.removeAttr("data-tip");
        };
        $("#showAllItem").prop("checked", !!settingObj.showAllItem && settingObj.showAllItem === YES);
        $("#showAllItem").on("change", (async event => {
            let showAllItem = $("#showAllItem").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("showAllItem", showAllItem);
            updateOtherCheckboxesState();
            window.refresh();
        }));
        updateOtherCheckboxesState();
        $("#needClosePage").on("change", (async event => {
            await storageManager.saveSettingItem("needClosePage", $("#needClosePage").is(":checked") ? YES : NO);
            window.refresh();
        }));
        $("#autoPage").on("change", (async event => {
            const autoPage = $("#autoPage").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("autoPage", autoPage);
            autoPage === YES ? $("#sort-toggle-btn").hide() : $("#sort-toggle-btn").show();
        }));
        $("#autoPageMaxPages").on("change", (async event => {
            const rawPage = parseInt($("#autoPageMaxPages").val(), 10);
            const maxPageVal = Math.min(60, Math.max(1, isFinite(rawPage) && rawPage > 0 ? rawPage : 60));
            $("#autoPageMaxPages").val(maxPageVal);
            await storageManager.saveSettingItem("autoPageMaxPages", maxPageVal);
        }));
        $("#translateTitle").on("change", (async event => {
            const translateTitle = $("#translateTitle").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("translateTitle", translateTitle);
            if (translateTitle === YES) {
                await this.getBean("ListPagePlugin").doFilter();
                isDetailPage && await this.getBean("TranslatePlugin").translate();
            } else {
                await this.getBean("ListPagePlugin").revertTranslation();
                $(".translated-title").remove();
            }
        }));
        $("#hoverBigImg").prop("checked", !!settingObj.hoverBigImg && settingObj.hoverBigImg === YES);
        $("#hoverBigImg").on("change", (async event => {
            const hoverBigImg = $("#hoverBigImg").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("hoverBigImg", hoverBigImg);
            hoverBigImg === YES ? window.imageHoverPreviewObj = new ImageHoverPreview({
                selector: this.getSelector().coverImgSelector
            }) : window.imageHoverPreviewObj && window.imageHoverPreviewObj.destroy();
        }));
        $("#enableLoadActressInfo").on("change", (async event => {
            const enableLoadActressInfo = $("#enableLoadActressInfo").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enableLoadActressInfo", enableLoadActressInfo);
            enableLoadActressInfo === YES ? this.getBean("ActressInfoPlugin").loadActressInfo() : $(".actress-info").remove();
        }));
        $("#enableLoadOtherSite").on("change", (async event => {
            const enableLoadOtherSite = $("#enableLoadOtherSite").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enableLoadOtherSite", enableLoadOtherSite);
            enableLoadOtherSite === YES ? this.getBean("OtherSitePlugin").loadOtherSite().then() : $("#otherSiteBox").remove();
        }));
        $("#enableLoadScreenShot").prop("checked", !settingObj.enableLoadScreenShot || settingObj.enableLoadScreenShot === YES);
        $("#enableLoadScreenShot").on("change", (async event => {
            const enableLoadScreenShot = $("#enableLoadScreenShot").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enableLoadScreenShot", enableLoadScreenShot);
            enableLoadScreenShot === YES ? this.getBean("ScreenShotPlugin").loadScreenShot().then() : $(".screen-container").remove();
        }));
        $("#enableLoadPreviewVideo").prop("checked", !settingObj.enableLoadPreviewVideo || settingObj.enableLoadPreviewVideo === YES);
        $("#enableLoadPreviewVideo").on("change", (async event => {
            const enableLoadPreviewVideo = $("#enableLoadPreviewVideo").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enableLoadPreviewVideo", enableLoadPreviewVideo);
        }));
        $("#enable115Match").prop("checked", !!settingObj.enable115Match && settingObj.enable115Match === YES);
        $("#enable115Match").on("change", (async event => {
            const enable115Match = $("#enable115Match").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enable115Match", enable115Match);
            let movieList = $(this.getSelector().itemSelector).toArray();
            const _wpMatch2 = this.getBean("WangPan115MatchPlugin");
            if (_wpMatch2) await _wpMatch2.matchMovieList(movieList);
        }));
        $("#enableVerticalModel").prop("checked", !!settingObj.enableVerticalModel && settingObj.enableVerticalModel === YES);
        $("#enableVerticalModel").on("change", (async event => {
            const enableVerticalModel = $("#enableVerticalModel").is(":checked") ? YES : NO;
            await storageManager.saveSettingItem("enableVerticalModel", enableVerticalModel);
            this.applyImageMode();
        }));
        $("#moreBtn").on("click", (() => {
            $(".simple-setting").html("").hide();
            this.openSettingDialog();
        }));
        $("#helpBtn").on("click", (() => {
            layer.open({
                type: 1,
                title: "",
                shadeClose: !0,
                scrollbar: !1,
                content: helpHtml,
                area: utils.getResponsiveArea([ "50%", "90%" ])
            });
        }));
    }
    async applyImageMode() {
        $("#verticalImgStyle").remove();
        if (await storageManager.getSetting("enableVerticalModel", NO) === YES) {
            let imgPosition = "100% 50% !important";
            window.location.href.includes("/search_advanced?type=100") && (imgPosition = "50% 50% !important");
            const verticalStyle = `\n                .cover {\n                    min-height: 350px !important;\n                    overflow: hidden !important;\n                    padding-top: 142% !important;\n                }\n                \n                .cover img {\n                    object-fit: cover !important;\n                    object-position: ${imgPosition};\n                }\n                \n                /* bus的 */\n                .masonry .movie-box img {\n                    min-height: 500px !important;\n                    object-fit: cover !important;\n                    object-position: top right;\n                }\n            `;
            $("<style>").attr("id", "verticalImgStyle").text(verticalStyle).appendTo("head");
        } else {
            const horizontalStyle = "\n                .cover {\n                    min-height:auto !important;\n                    padding-top: 67% !important;\n                }\n                .cover img {\n                    object-fit: contain !important;\n                    object-position: 50% 50% !important\n                }\n                \n                /* bus的 */\n                 .masonry .movie-box img {\n                    min-height:auto !important;\n                    object-fit: contain !important;\n                    object-position: top;\n                }\n            ";
            $("<style>").attr("id", "verticalImgStyle").text(horizontalStyle).appendTo("head");
        }
        isJavBus && this.getBean("BusImgPlugin").logImageHeightsByRow();
    }
    bindClick() {
        $(".side-menu-item").on("click", (function() {
            $(".side-menu-item").removeClass("active");
            $(this).addClass("active");
            $(".content-panel").hide();
            const panelId = $(this).data("panel");
            $("#" + panelId).show();
            (function () {
                const $ss = $("#jvSettingSearch");
                if ($ss.length && String($ss.val() || "").trim()) {
                    $ss.val("");
                    $(".content-panel .setting-item, .content-panel .jv-group-title").css("display", "");
                    $(".content-panel").hide();
                    $("#" + panelId).show();
                    $("#jvSettingSearchHint").hide();
                }
            })();
            if ("cache-panel" === panelId) {
                $("#saveBtn").hide();
                $("#clean-all").show();
            } else {
                $("#saveBtn").show();
                $("#clean-all").hide();
            }
        }));
        $("#jvSettingSearch").off("input.jvSearch").on("input.jvSearch", function () {
            const q = String($(this).val() || "").trim().toLowerCase();
            const $hint = $("#jvSettingSearchHint");
            if (!q) {
                $(".content-panel .setting-item, .content-panel .jv-group-title").css("display", "");
                const cur = $(".side-menu-item.active").data("panel") || "backup-panel";
                $(".content-panel").hide();
                $("#" + cur).show();
                $hint.hide();
                return;
            }
            let total = 0;
            $(".content-panel").each(function () {
                const $p = $(this);
                let n = 0;
                $p.find(".setting-item").each(function () {
                    const hit = $(this).text().toLowerCase().indexOf(q) >= 0;
                    $(this).css("display", hit ? "" : "none");
                    if (hit) n++;
                });
                $p.find(".jv-group-title").each(function () {
                    const hit = $(this).text().toLowerCase().indexOf(q) >= 0;
                    $(this).css("display", hit ? "" : "none");
                    if (hit) n++;
                });
                total += n;
                if (n > 0) $p.show(); else $p.hide();
            });
            $hint.text(total > 0 ? "匹配 " + total + " 项" : "没有匹配的设置项，换个关键词试试（如：颜色 / 描边 / 番号 / EMBY）").show();
            $("#saveBtn").show();
            $("#clean-all").hide();
        });
        $("#importBtn").on("click", (event => this.importData(event)));
        $("#exportBtn").on("click", (event => this.exportData(event)));
        $("#markDupHasDownBtn").on("click", (() => this.markDupHasDown()));
        $("#fullSyncEmbyBtn").on("click", (() => jvFullSyncEmby()));
            $("#resetXhrAuthBtn").on("click", (event => {
                utils.q(null, "重置跨源授权：清空本脚本的 EMBY 缓存，并自检 EMBY 双通道（原生 fetch / GM 代理）。<br/><span style='color: #f40'>不会改动任何番号数据</span>", (async () => {
                    try {
                        await jvResetXhrAuth();
                    } catch (e) {
                        jvWarn("重置跨源授权失败", e && e.message ? e.message : e);
                        show.error("重置跨源授权失败，请查看控制台");
                    }
                }));
            }));
        $("#cleanJhsDataBtn").on("click", (event => {
            utils.q(null, "是否清空所有数据? 即鉴定记录、黑名单数据、配置等...<br/><span style='color: #f40'>此操作不可逆, 请备份好数据</span>", (async () => {
                await storageManager.importData([]);
                show.ok("已清空数据, 即将刷新页面...");
                await utils.sleep(200);
                window.location.reload();
            }));
        }));
        $("#webdavBackupBtn").on("click", (event => this.backupDataByWebDav(event)));
        $("#webdavBackupListBtn").on("click", (event => this.backupListBtnByWebDav(event)));
        $("#saveBtn").on("click", (() => this.saveForm()));
        $(".clean-btn").on("click", (event => {
            const key = $(event.currentTarget).data("key"), cacheItem = this.cacheItems.find((item => item.key === key));
            localStorage.removeItem(key);
            show.ok(`${cacheItem.text} 清理成功`);
            $("#cache-data-display").hide();
            "jhs_dmm_video" === key && localStorage.removeItem("jhs_other_site_dmm");
        }));
        $("#clean-all").on("click", (() => {
            this.cleanAllJhsLocalStorageCache();
            show.ok("全部缓存已清理");
            $("#cache-data-display").hide();
        }));
        $(".view-btn").on("click", (event => {
            const key = $(event.currentTarget).data("key"), data = localStorage.getItem(key), displayDiv = $("#cache-data-display"), pre = displayDiv.find("pre");
            displayDiv.show();
            if (data) try {
                const parsedData = JSON.parse(data);
                pre.text(JSON.stringify(parsedData, null, 2));
            } catch {
                pre.text(data);
            } else pre.text("无数据");
        }));
        const $widthInput = $("#highlightedTagNumber"), $colorPicker = $("#highlightedTagColor"), $previewBox = $("#highlightedTagLabel");
        function updateBorder() {
            const currentWidth = $widthInput.val(), currentColor = $colorPicker.val();
            $previewBox.css("border", `${currentWidth}px solid ${currentColor}`);
        }
        $widthInput.on("input", updateBorder);
        $colorPicker.on("input", updateBorder);
    }
    async saveForm() {
        let settingObj = await storageManager.getSetting();
        // 第二梯队 §4/§7：EMBY 查重 + 高亮配置写入（apiKey 仅存用户运行时填写的值）
        settingObj.embyEnable = $("#embyEnable").is(":checked") ? YES : NO;
        settingObj.serverUrl = $("#embyServerUrl").val() || "http://127.0.0.1:8096";
        settingObj.apiKey = $("#embyApiKey").val() || "";
        settingObj.embyApiPath = $("#embyApiPath").val() || "";
        settingObj.enableEmbyHighlight = $("#enableEmbyHighlight").is(":checked") ? YES : NO;
        (function () {
            const cc = $("#emphasisOutlineColor").val();
            const ww = $("#emphasisOutlineWidth").val();
            if (cc && ww) settingObj.emphasisOutlineStyle = ww + " solid " + cc;
        })();
        settingObj.emphasisOutlineStyle = $("#emphasisOutlineStyle").val() || settingObj.emphasisOutlineStyle || "2px solid red";
        settingObj.reverseEmphasis = $("#reverseEmphasis").is(":checked") ? YES : NO;
        // §S：番号跳转 3 模板 + 3 颜色写入
        settingObj.jvLinkOpenSite = $("#jvLinkOpenSite").val() || "https://www.javbus.com/${code}";
        settingObj.jvLinkSecondarySite = $("#jvLinkSecondarySite").val() || "https://javdb.com/search?q=${code}";
        settingObj.jvLinkFc2Site = $("#jvLinkFc2Site").val() || "https://sukebei.nyaa.si/user/offkab?q=${code}";
        settingObj.jvLinkColor = $("#jvLinkColor").val() || "#236ED0FF";
        settingObj.jvLinkVisitedColor = $("#jvLinkVisitedColor").val() || "#424F5FFF";
        settingObj.jvLinkExistColor = $("#jvLinkExistColor").val() || "#2A7B5FFF";
        // §8：Sukebei 发行日期查询开关（默认关）
        settingObj.enableReleaseDateQuery = $("#enableReleaseDateQuery").is(":checked") ? YES : NO;
        // 批次F #7：发行日期缓存开关（勾选=YES 启用，取消=NO 关闭）
        settingObj.enableReleaseCache = $("#enableReleaseCache").is(":checked") ? YES : NO;        // 批次G #3/#4：本地番号清单查重写入（清单按分隔符切分+去空，正规化在读索引时统一做）
        settingObj.localCodeEnable = $("#localCodeEnable").is(":checked") ? YES : NO;
        settingObj.forceShowLocalBtn = $("#forceShowLocalBtn").is(":checked") ? YES : NO;
        settingObj.localCodeList = ($("#localCodeList").val() || "").split(/[,;\s]\s*/).map(function (c) { return c.trim(); }).filter(Boolean);
        // 批次H #6/#11：同名标签打开 + 修饰键/FC2正则/连击窗口写入
        settingObj.openLinkInSameTab = $("#openLinkInSameTab").is(":checked") ? YES : NO;
        settingObj.selfModKey = $("#selfModKey").val() || "ctrl";
        settingObj.secondaryModKey = $("#secondaryModKey").val() || "shift";
        settingObj.fc2CodePattern = ($("#fc2CodePattern").val() || "").trim();
        settingObj.comboIntervalMs = parseInt($("#comboIntervalMs").val(), 10) || 500;
        // 批次F：磁力链接独立配色 + 重排序 6 参数写入
        settingObj.jvMagnetColor = $("#jvMagnetColor").val() || "#0369a1";
        settingObj.jvLinkEmbyColor = $("#jvLinkEmbyColor").val() || "#05b010";
        settingObj.enableTitleCodeLink = $("#enableTitleCodeLink").is(":checked") ? YES : NO;
        settingObj.autoRenderLinks = $("#autoRenderLinks").is(":checked") ? YES : NO;
        /* 批 1-4（058 §1.2 条款2）：胶囊开关，默认 NO。 */
        settingObj.capsuleEnabled = $("#capsuleEnabled").is(":checked") ? YES : NO;
        // 批次R：勾上「加载时自动渲染」后立刻解锁当前页门禁（不必刷新）。
        if (settingObj.autoRenderLinks === YES) { try { jvRenderArmed = true; } catch (e) {} }
        settingObj.savePath115 = $("#savePath115").val() || "";
        settingObj.resortMaxPages = $("#resortMaxPages").val() || 9;
        settingObj.resortDisplayCount = $("#resortDisplayCount").val() || 100;
        settingObj.resortStartPage = $("#resortStartPage").val() || 2;
        settingObj.resortBatchSize = $("#resortBatchSize").val() || 3;
        settingObj.resortPeoplePattern = $("#resortPeoplePattern").val() || "";
        settingObj.resortPageParam = $("#resortPageParam").val() || "page";
        settingObj.videoQuality = $("#videoQuality").val();
        settingObj.reviewCount = $("#reviewCount").val();
        settingObj.tagPosition = $("#tagPosition").val();
        settingObj.movieShowType = $("#movieShowType").val();
        settingObj.waitCheckCount = $("#waitCheckCount").val();
        settingObj.highlightedTagNumber = $("#highlightedTagNumber").val();
        settingObj.highlightedTagColor = $("#highlightedTagColor").val();
        settingObj.showWaitCheckBtn = $("#showWaitCheckBtn").is(":checked") ? YES : NO;
        settingObj.showWaitCheckBtn === YES ? $("#waitCheckBtn").show() : $("#waitCheckBtn").hide();
        settingObj.showWaitDownBtn = $("#showWaitDownBtn").is(":checked") ? YES : NO;
        settingObj.showWaitDownBtn === YES ? $("#waitDownBtn").show() : $("#waitDownBtn").hide();
        settingObj.randomOpenWaitDown = $("#randomOpenWaitDown").is(":checked") ? YES : NO;
        settingObj.checkConcurrencyCount = $("#checkConcurrencyCount").val();
        settingObj.checkRequestSleep = $("#checkRequestSleep").val();
        settingObj.enableCheckBlacklist = $("#enableCheckBlacklist").val();
        settingObj.checkBlacklist_intervalTime = $("#checkBlacklist_intervalTime").val();
        settingObj.checkBlacklist_ruleTime = $("#checkBlacklist_ruleTime").val();
        settingObj.enableCheckFavoriteActress = $("#enableCheckFavoriteActress").val();
        settingObj.checkFavoriteActress_IntervalTime = $("#checkFavoriteActress_IntervalTime").val();
        settingObj.enableCheckNewVideo = $("#enableCheckNewVideo").val();
        settingObj.checkNewVideo_intervalTime = $("#checkNewVideo_intervalTime").val();
        settingObj.checkNewVideo_ruleTime = $("#checkNewVideo_ruleTime").val();
        settingObj.httpTimeout = $("#httpTimeout").val();
        settingObj.httpRetryCount = $("#httpRetryCount").val();
        settingObj.enableClog = $("#enableClog").val();
        settingObj.enableClog === YES ? clog.show() : clog.hide();
        settingObj.clogMsgCount = $("#clogMsgCount").val();
        settingObj.enableClogDebug = $("#enableClogDebug").is(":checked") ? YES : NO;
        try { window.__jvClogDebugSet && window.__jvClogDebugSet(settingObj.enableClogDebug); } catch (e) {}
        settingObj.webDavUrl = $("#webDavUrl").val();
        settingObj.webDavUsername = $("#webDavUsername").val();
        settingObj.webDavPassword = $("#webDavPassword").val();
        // 批 4-1（058 §1H 条款1）：单槽后不再写回 webDavUrl2/Username2/Password2；
        // 这三个旧键若存在于既有 setting，原样保留（不删键，回滚时仍可用）。
        // 批 4-2 / 4-3（058 §1H 条款2、3）：定时自动备份配置。
        settingObj.enableAutoBackup = $("#enableAutoBackup").is(":checked") ? YES : NO;
        settingObj.autoBackupInterval = Math.max(1, parseInt($("#autoBackupInterval").val(), 10) || 24);
        settingObj.autoBackupKeep = Math.max(1, parseInt($("#autoBackupKeep").val(), 10) || JV_AUTO_BACKUP_KEEP);
        settingObj.coverFallbackChain = $("#coverFallbackChain").val();
        settingObj.missAvUrl = $("#missAvUrl").val().replace(/\/$/, "");
        settingObj.jableUrl = $("#jableUrl").val().replace(/\/$/, "");
        settingObj.avgleUrl = $("#avgleUrl").val().replace(/\/$/, "");
        settingObj.javTrailersUrl = $("#javTrailersUrl").val().replace(/\/$/, "");
        settingObj.av123Url = $("#av123Url").val().replace(/\/$/, "");
        settingObj.javDbUrl = $("#javDbUrl").val().replace(/\/$/, "");
        settingObj.javBusUrl = $("#javBusUrl").val().replace(/\/$/, "");
        settingObj.supJavUrl = $("#supJavUrl").val().replace(/\/$/, "");
        settingObj.showCodeRuleItem = $("#showCodeRuleItem").is(":checked") ? YES : NO;
        settingObj.enableTitleSelectFilter = $("#enableTitleSelectFilter").is(":checked") ? YES : NO;
        settingObj.enableFavoriteActresses = $("#enableFavoriteActresses").is(":checked") ? YES : NO;
        settingObj.enableSaveActressCarInfo = $("#enableSaveActressCarInfo").is(":checked") ? YES : NO;
        settingObj.enableScreenSvg = $("#enableScreenSvg").is(":checked") ? YES : NO;
        settingObj.enableVideoSvg = $("#enableVideoSvg").is(":checked") ? YES : NO;
        settingObj.enableHandleSvg = $("#enableHandleSvg").is(":checked") ? YES : NO;
        settingObj.enableSiteSvg = $("#enableSiteSvg").is(":checked") ? YES : NO;
        settingObj.enableCopySvg = $("#enableCopySvg").is(":checked") ? YES : NO;
        $("#hotkey-panel [id]").map(((i, el) => el.id)).get().forEach((containerId => {
            settingObj[containerId] = $(`#${containerId}`).val();
        }));
        settingObj.enableImageHotKey = $("#enableImageHotKey").is(":checked") ? YES : NO;
        document.querySelectorAll(".jv-combo-input[data-combo-key]").forEach(function(el){ var k=el.getAttribute("data-combo-key"); if(k) settingObj[k]=(el.value||"").toLowerCase(); });
        await storageManager.saveSetting(settingObj);
        this.renderHotkeyMap(); // E批次 #9：保存后立即刷新键位对照表（H 批次改造后同样自动反映）
        // 批次S P1：连击键写入后重启连击总线，新键位立即生效（不刷新页面）。
        // 放在 renderHotkeyMap 之后：静态门 E-9h 要求 saveSetting(settingObj); 紧跟 this.renderHotkeyMap()。
        try { if (typeof jvComboRefresh === "function") jvComboRefresh() } catch (e) { jvWarn("连击引擎重启失败", e); }
        // DISP-02：开关变更后立即重扫，无需刷新页面
        try { if (typeof jvRescan === "function") jvRescan(); } catch (e) {}
        // §S：番号跳转配置保存后同步刷新同步缓存，无需刷新页面即可生效。
        if (typeof jvLoadLinkSetting === "function") jvLoadLinkSetting().then(() => { if (typeof jvBuildLocalCodeIndex === "function") jvBuildLocalCodeIndex(); try { jvRescan(); } catch (e) {} });
        let reviewKeywordList = [];
        $("#reviewKeywordContainer .keyword-label").toArray().forEach((item => {
            let keyword = $(item).text().replace("×", "").replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
            reviewKeywordList.push(keyword);
        }));
        await storageManager.saveReviewFilterKeyword(reviewKeywordList);
        let filterKeywordList = [];
        $("#filterKeywordContainer .keyword-label").toArray().forEach((item => {
            let keyword = $(item).text().replace("×", "").replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
            filterKeywordList.push(keyword);
        }));
        await storageManager.saveTitleFilterKeyword(filterKeywordList);
        let codeRuleList = [];
        $("#codeRuleContainer .keyword-label").toArray().forEach((item => {
            let rule = $(item).text().replace("×", "").replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
            if (rule) codeRuleList.push(rule);
        }));
        await storageManager.saveCodeFilterRules(codeRuleList);
        show.ok("保存成功");
        window.refresh();
        const newVideoPlugin = this.getBean("NewVideoPlugin");
        newVideoPlugin && newVideoPlugin.resetBtnTip();
        this.getBean("BlacklistPlugin").resetBtnTip();
        this.getBean("BlacklistPlugin").reloadTable();
    }
    /* 第二梯队 §6：查重命中批量标为已下载。
       从页面已渲染的 jv-link 收集番号 + 链接，逐个查 EMBY，命中项一次性 saveCarList（一次广播）。
       未启用/无番号/EMBY 不可用/零命中都只提示，不改任何数据；六态逻辑一行不动。 */
    async markDupHasDown() {
        const settingObj = await storageManager.getSetting();
        if (!settingObj || settingObj.embyEnable !== YES) {
            show.info("请先在设置里启用 EMBY 查重并保存");
            return;
        }
        const links = Array.from(document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]"));
        if (!links.length) {
            show.info("当前页面未找到可查重的番号");
            return;
        }
        const codes = [], urlByCode = {}, seenCode = Object.create(null);
        links.forEach(function (a) {
            const code = String(a.getAttribute("data-jv-code") || "").trim();
            if (!code || seenCode[code]) return;
            seenCode[code] = 1;
            codes.push(code);
            /* 批 1-4：本体链接的 href 是 javascript:void(0)，不能当播放地址；只收真正的 http(s) 链接。 */
            const href = String(a.getAttribute("href") || "");
            if (/^https?:\/\//i.test(href)) urlByCode[code] = href;
        });
        if (!codes.length) {
            show.info("当前页面未找到可查重的番号");
            return;
        }
        /* F-10：写库前剔除受保护状态（屏蔽/看过），并且这一剔除对所有分支一致。 */
        let queryCodes = codes, skippedCodes = [];
        try {
            const guard = jvFilterOverwritable(codes, await storageManager.getCarList());
            queryCodes = guard.codes;
            skippedCodes = guard.skipped;
        } catch (e) { jvWarn("覆盖保护检查失败，按原样继续", e && e.message ? e.message : e); }
        if (!queryCodes.length) {
            show.info(`当前页 ${codes.length} 个番号全部处于受保护状态（屏蔽/看过），未改动任何数据`);
            return;
        }
        show.info(`正在查重 ${queryCodes.length} 个番号，请稍候...` + (skippedCodes.length ? `（已跳过 ${skippedCodes.length} 个受保护番号）` : ""));
        try {
            const limit = Math.max(1, parseInt(settingObj.checkConcurrencyCount, 10) || 2);
            const results = await jvMapLimit(queryCodes, limit, ((code => jvCheckEmby(code, settingObj))));
            if (results.some((r => r === null))) {
                show.error("EMBY 不可用（未配置/连不上/密钥错误），已跳过，未改动任何数据");
                return;
            }
            const records = jvBuildHasDownRecords(queryCodes, results, (function (code) { return urlByCode[code] || ""; }));
            if (!records.length) {
                show.info("查重无命中，未改动任何数据");
                return;
            }
            await storageManager.saveCarList(records); // 一次 setItem = 一次跨站广播
            show.ok(`已将 ${records.length} 部命中番标记为已下载` + (skippedCodes.length ? `；跳过 ${skippedCodes.length} 个受保护番号（屏蔽/看过）` : ""));
        } catch (e) {
            jvWarn("批量标已下载失败", e && e.message ? e.message : e);
            show.error("批量标注失败，请查看控制台");
        }
    }
    addLabelTag(containerId, keyword) {
        const $tagBox = $(`${containerId} .tag-box`);
        let $label, color = "#333";
        if (/^[a-z]{2,}-/i.test(keyword) && isJavDb) {
            color = "#3477ad";
            $label = $(`\n                <a class="keyword-label" data-keyword="${keyword}" style="background-color: #cbd5e1; color: ${color}" href="/video_codes/${keyword.replace("-", "")}" target="_blank">\n                    ${keyword}\n                    <span class="keyword-remove">×</span>\n                </a>\n            `);
        } else $label = $(`\n                <div class="keyword-label" data-keyword="${keyword}" style="background-color: #cbd5e1; color: ${color}">\n                    ${keyword}\n                    <span class="keyword-remove">×</span>\n                </div>\n            `);
        $label.find(".keyword-remove").click((event => {
            event.stopPropagation();
            event.preventDefault();
            const $targetEl = $(event.currentTarget);
            const dataKeyword = $targetEl.closest(".keyword-label").attr("data-keyword").split(" ")[0];
            utils.q(event, `是否移除屏蔽词  ${dataKeyword}?`, (async () => {
                $targetEl.parent().remove();
            }));
        }));
        $tagBox.append($label);
    }
    addKeyword(event, containerId) {
        let $keywordInput = $(`${containerId} .keyword-input`);
        const keyword = $keywordInput.val().trim();
        if (keyword) {
            this.addLabelTag(containerId, keyword);
            $keywordInput.val("");
        }
    }
    importData() {
        try {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".json";
            input.onchange = e => {
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader;
                reader.onload = event => {
                    try {
                        const content = event.target.result.toString(), updateJsonData = JSON.parse(content);
                        layer.confirm("确定是否要覆盖导入？", {
                            icon: 3,
                            title: "确认覆盖",
                            btn: [ "确定", "取消" ]
                        }, (async function(index) {
                            await storageManager.importDataSafe(updateJsonData);
                            show.ok("数据导入成功");
                            layer.close(index);
                            location.reload();
                        }));
                    } catch (err) {
                        console.error(err);
                        show.error("导入失败：文件内容不是有效的JSON格式 " + err);
                    }
                };
                reader.onerror = () => {
                    show.error("读取文件时出错");
                };
                reader.readAsText(file);
            };
            document.body.appendChild(input);
            input.click();
            setTimeout((() => document.body.removeChild(input)), 1e3);
        } catch (err) {
            console.error(err);
            show.error("导入数据时出错: " + err.message);
        }
    }
    async backupDataByWebDav(event, isAuto) {
        const settingObj = await storageManager.getSetting(), webDavUrl = settingObj.webDavUrl;
        if (!webDavUrl) {
            isAuto || show.error("请填写webDav服务地址并保存后, 再试此功能");
            return;
        }
        const webDavUsername = settingObj.webDavUsername;
        if (!webDavUsername) {
            isAuto || show.error("请填写webDav用户名并保存后, 再试此功能");
            return;
        }
        const webDavPassword = settingObj.webDavPassword;
        if (!webDavPassword) {
            isAuto || show.error("请填写webDav密码并保存后, 再试此功能");
            return;
        }
        // 批 4-2（058 §1H 条款2）：自动备份文件名带前缀，便于 4-3 的 prune 只认自家文件
        const fileName = (isAuto ? JV_AUTO_BACKUP_PREFIX : "") + utils.getNowStr("_", "_") + ".json", uploadContent = JSON.stringify(await storageManager.exportDataSafe()), loadObj = isAuto ? null : loading();
        try {
            const webDavApi = new WebDavApi(webDavUrl, webDavUsername, webDavPassword), folder = "JHS-数据备份";
            await webDavApi.backup(folder, fileName, uploadContent);
            if (isAuto) { try { clog.log(`定时自动备份完成: ${fileName}`); } catch (e0) { console.log("定时自动备份完成: " + fileName); } } else show.ok("备份完成");
            // 批 4-3（058 §1H 条款3）：刚写成功才清理（先备份再删，绝不先删后备份）
            if (isAuto) {
                try {
                    const keep = Math.max(1, parseInt(settingObj.autoBackupKeep, 10) || JV_AUTO_BACKUP_KEEP);
                    await this.pruneAutoBackups(webDavApi, keep);
                } catch (e2) {
                    try {
                        jvWarn("自动备份清理失败（不影响本次备份）", e2);
                    } catch (e3) {}
                }
            }
            return fileName;
        } catch (e) {
            console.error(e);
            if (isAuto) { try { clog.error("定时自动备份失败", e); } catch (e0) { console.error("定时自动备份失败", e); } } else show.error(e.toString());
        } finally {
            loadObj && loadObj.close();
        }
    }
    async backupListBtnByWebDav(event) {
        const settingObj = await storageManager.getSetting(), webDavUrl = settingObj.webDavUrl;
        if (!webDavUrl) {
            show.error("请填写webDav服务地址并保存后, 再试此功能");
            return;
        }
        const webDavUsername = settingObj.webDavUsername;
        if (!webDavUsername) {
            show.error("请填写webDav用户名并保存后, 再试此功能");
            return;
        }
        const webDavPassword = settingObj.webDavPassword;
        if (!webDavPassword) {
            show.error("请填写webDav密码并保存后, 再试此功能");
            return;
        }
        let loadObj = loading();
        try {
            const webDavApi = new WebDavApi(webDavUrl, webDavUsername, webDavPassword), folder = "JHS-数据备份", fileList = await webDavApi.getBackupList(folder);
            this.openFileListDialog(fileList, webDavApi, "WebDav");
        } catch (e) {
            console.error(e);
            show.error(`发生错误: ${e ? e.message : e}`);
        } finally {
            loadObj.close();
        }
    }
    /* 批 4-3（058 §1H 条款3）：只清理「本脚本自动生成的备份」，手动备份永不触碰。
       顺序固定为「先成功写出新备份 → 再清理旧备份」（调用点在 backupDataByWebDav 成功之后），
       绝不先删后备份。排序依据固定用 WebDAV 返回的 createTime（DAV creationdate / getlastmodified），
       createTime 缺失或不可解析时退化为解析文件名里的时间戳（__autobak__YYYY-MM-DD_HH_MM_SS.json）。
       单条删除失败只告警、不中断其余删除，也不回滚本次备份。 */
    async pruneAutoBackups(webDavApi, keep) {
        const keepNum = Math.max(1, parseInt(keep, 10) || JV_AUTO_BACKUP_KEEP);
        const fileList = await webDavApi.getBackupList("JHS-数据备份");
        const autos = (fileList || []).filter((f => !!(f && f.name && 0 === String(f.name).indexOf(JV_AUTO_BACKUP_PREFIX))));
        if (autos.length <= keepNum) return 0;
        const timeOf = (f => {
            const raw = f && f.createTime ? Date.parse(String(f.createTime)) : NaN;
            if (isFinite(raw)) return raw;
            const m = /(\d{4})-(\d{2})-(\d{2})_(\d{2})_(\d{2})_(\d{2})/.exec(String((f && f.name) || ""));
            return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`).getTime() : 0;
        });
        autos.sort(((a, b) => timeOf(a) - timeOf(b)));
        const removed = autos.slice(0, autos.length - keepNum);
        let n = 0;
        for (const f of removed) {
            try {
                await webDavApi.deleteFile(f.fileId || f.name);
                n++;
            } catch (e) {
                try {
                    jvWarn("自动备份清理：删除失败，已跳过 " + (f && f.name), e);
                } catch (e2) {}
            }
        }
        return n;
    }
    /* 批 4-2（058 §1H 条款2）：定时自动备份调度。
       参照 TaskPlugin 的既有模式——localStorage 记上次执行时间 + navigator.locks 抢锁，
       避免多开标签页同时备份、也不与 TaskPlugin 的单一任务锁（checkNewActressActorFilterCar）互抢。 */
    startAutoBackupTimer() {
        if (window.__jvAutoBackupTimer) return;
        window.__jvAutoBackupTimer = setInterval((() => {
            this.checkAutoBackup().then();
        }), 6e4);
        this.checkAutoBackup().then();
    }
    async checkAutoBackup() {
        if (window.__jvAutoBackupBusy) return;
        window.__jvAutoBackupBusy = true;
        try {
            const settingObj = await storageManager.getSetting();
            if (!settingObj || settingObj.enableAutoBackup !== YES) return;
            if (!settingObj.webDavUrl || !settingObj.webDavUsername || !settingObj.webDavPassword) return;
            const intervalH = Math.max(1, parseInt(settingObj.autoBackupInterval, 10) || 24), lastKey = "jhs_time_autoBackup";
            let last = 0;
            try {
                last = Number(window.localStorage.getItem(lastKey) || 0) || 0;
            } catch (e) {}
            const now = Date.now();
            if (last && now - last < intervalH * 36e5) return;
            const runBackup = async () => {
                const fileName = await this.backupDataByWebDav(null, !0);
                if (fileName) try {
                    window.localStorage.setItem(lastKey, String(now));
                } catch (e) {}
            };
            if (navigator.locks && navigator.locks.request) {
                await navigator.locks.request("jvAutoBackup", {
                    ifAvailable: !0
                }, (async lock => {
                    if (!lock) return;
                    await runBackup();
                }));
            } else await runBackup();
        } catch (e) {
            try {
                jvWarn("定时自动备份检查失败", e);
            } catch (e2) {}
        } finally {
            window.__jvAutoBackupBusy = !1;
        }
    }
    openFileListDialog(fileList, api, apiType) {
        layer.open({
            type: 1,
            title: apiType + "备份文件",
            content: '\n                <div style="height: 100%;overflow:hidden;"> \n                    <div id="table-container" style="height: calc(100%);"></div>\n                </div>\n            ',
            area: [ "800px", "70%" ],
            anim: -1,
            success: layero => {
                const tableObj = new Tabulator("#table-container", {
                    layout: "fitColumns",
                    placeholder: "暂无数据",
                    virtualDom: !0,
                    data: fileList,
                    responsiveLayout: "collapse",
                    responsiveLayoutCollapse: !0,
                    columnDefaults: {
                        headerHozAlign: "center",
                        hozAlign: "center"
                    },
                    columns: [ {
                        title: "文件名",
                        field: "name",
                        width: 200,
                        headerSort: !1,
                        responsive: 0
                    }, {
                        title: "文件大小",
                        field: "size",
                        responsive: 1,
                        headerSort: !1,
                        formatter: (cell, formatterParams, onRendered) => {
                            const units = [ "B", "KB", "MB", "GB", "TB", "PB" ];
                            let unitIndex = 0, adjustedSize = cell.getData().size;
                            for (;adjustedSize >= 1024 && unitIndex < units.length - 1; ) {
                                adjustedSize /= 1024;
                                unitIndex++;
                            }
                            return `${adjustedSize % 1 == 0 ? adjustedSize.toFixed(0) : adjustedSize.toFixed(2)} ${units[unitIndex]}`;
                        }
                    }, {
                        title: "备份日期",
                        field: "createTime",
                        responsive: 2,
                        headerSort: !1,
                        formatter: (cell, formatterParams, onRendered) => {
                            const item = cell.getData();
                            return `${utils.getNowStr("-", ":", item.createTime)}`;
                        }
                    }, {
                        title: "操作",
                        minWidth: 250,
                        responsive: 0,
                        headerSort: !1,
                        formatter: (cell, formatterParams, onRendered) => {
                            const item = cell.getData();
                            onRendered((() => {
                                const deleteButton = cell.getElement().querySelector(".a-danger"), downButton = cell.getElement().querySelector(".a-primary"), importButton = cell.getElement().querySelector(".a-success");
                                deleteButton && deleteButton.addEventListener("click", (e => {
                                    utils.q(e, `是否删除 ${item.name} ?`, (async index => {
                                        let loadObj = loading();
                                        try {
                                            await api.deleteFile(item.fileId);
                                            let newFileList = await api.getBackupList(this.folderName);
                                            tableObj.replaceData(newFileList);
                                            utils.alert(e, "删除成功");
                                        } catch (e2) {
                                            console.error(e2);
                                            show.error(`发生错误: ${e2 ? e2.message : e2}`);
                                        } finally {
                                            loadObj.close();
                                        }
                                    }));
                                }));
                                downButton && downButton.addEventListener("click", (async e => {
                                    let loadObj = loading();
                                    try {
                                        const content = await api.getFileContent(item.fileId);
                                        utils.download(content, item.name);
                                    } catch (e2) {
                                        clog.error(e2);
                                        show.error("下载失败: " + e2);
                                    } finally {
                                        loadObj.close();
                                    }
                                }));
                                importButton && importButton.addEventListener("click", (async e => {
                                    layer.confirm(`是否将该云备份数据 ${item.name} 导入?`, {
                                        icon: 3,
                                        title: "提示",
                                        btn: [ "确定", "取消" ]
                                    }, (async index => {
                                        layer.close(index);
                                        let loadObj = loading();
                                        try {
                                            const content = await api.getFileContent(item.fileId);
                                            show.info("开始导入...");
                                            const updateJsonData = JSON.parse(content);
                                            await storageManager.importDataSafe(updateJsonData);
                                            show.ok("导入成功!");
                                            window.location.reload();
                                        } catch (err) {
                                            console.error(err);
                                            show.error(err);
                                        } finally {
                                            loadObj.close();
                                        }
                                    }));
                                }));
                            }));
                            return '\n                                    <a class="a-danger">删除</a>\n                                    <a class="a-primary">下载</a>\n                                    <a class="a-success">导入</a>\n                                ';
                        }
                    } ],
                    locale: "zh-cn",
                    langs: {
                        "zh-cn": {
                            pagination: {
                                first: "首页",
                                first_title: "首页",
                                last: "尾页",
                                last_title: "尾页",
                                prev: "上一页",
                                prev_title: "上一页",
                                next: "下一页",
                                next_title: "下一页",
                                all: "所有",
                                page_size: "每页行数"
                            }
                        }
                    }
                });
            }
        });
    }
    async exportData(event) {
        try {
            const backupData = JSON.stringify(await storageManager.exportDataSafe()), fileName = `${utils.getNowStr("_", "_")}.json`;
            utils.download(backupData, fileName);
            show.ok("数据导出成功");
        } catch (err) {
            console.error(err);
            show.error("导出数据时出错: " + err.message);
        }
    }
    cleanAllJhsLocalStorageCache() {
        this.cacheItems.forEach((item => localStorage.removeItem(item.key)));
        localStorage.removeItem("jhs_other_site_dmm");
    }
}

class BusPreviewVideoPlugin extends BasePlugin {
    getName() {
        return "BusPreviewVideoPlugin";
    }
    async initCss() {
        return "\n            /* 弹窗/Modal 样式 */\n            .bus-preview-modal {\n                position: fixed;\n                top: 0;\n                left: 0;\n                width: 100%;\n                height: 100%;\n                background-color: rgba(0, 0, 0, 0.95); \n                /* 关键修改：更新 z-index */\n                z-index: 12345699; \n                display: flex;\n                justify-content: center;\n                align-items: center;\n                opacity: 0; \n                visibility: hidden; \n                transition: opacity 0.2s ease;\n            }\n            .bus-preview-modal.is-open {\n                opacity: 1;\n                visibility: visible;\n            }\n            /* 垂直排列视频和按钮，并居中 */\n            .bus-preview-modal-content {\n                position: relative;\n                max-width: 95%; \n                max-height: 95%;\n                display: flex; \n                flex-direction: column; \n                align-items: center; \n                gap: 15px; \n            }\n            \n            /* 移除 .bus-preview-close-btn 的样式 */\n\n            /* 视频播放器容器 */\n            .video-player-wrapper {\n                /* 关键修改：更新 width 和 max-height */\n                width: 80vw; \n                max-height: 85vh; \n                aspect-ratio: 16 / 9; \n                position: relative; \n                background-color: black; \n                max-width: 100%; \n            }\n            /* 视频元素 */\n            .video-player-wrapper #preview-video {\n                position: absolute; \n                top: 0;\n                left: 0;\n                width: 100%;\n                height: 100%;\n                display: block;\n            }\n\n            /* 画质控制盒 (底部按钮) */\n            .video-control-box {\n                display: flex;\n                flex-direction: row; \n                justify-content: center; \n                flex-wrap: wrap; \n                gap: 10px;\n                padding: 10px 0; \n            }\n\n            /* 按钮样式 (保留) */\n            .video-control-btn {\n                min-width:80px;\n                padding: 6px 12px;\n                background: rgba(255,255,255,0.2);\n                color: white;\n                border: 1px solid rgba(255,255,255,0.5);\n                border-radius: 4px;\n                cursor: pointer;\n                text-align: center;\n                font-size: 14px;\n                transition: background-color 0.2s, border-color 0.2s;\n            }\n            .video-control-btn:hover {\n                background: rgba(255,255,255,0.4);\n            }\n            .video-control-btn.active {\n                background-color: #1890ff; \n                color: white;\n                font-weight: bold;\n                border: 1px solid #096dd9;\n            }\n        ";
    }
    initModal() {
        if (0 === $("#bus-preview-modal").length) {
            $("body").append('\n                <div id="bus-preview-modal" class="bus-preview-modal">\n                    <div class="bus-preview-modal-content">\n                        </div>\n                </div>\n            ');
            const $modal = $("#bus-preview-modal");
            $modal.on("click", (e => {
                "bus-preview-modal" === e.target.id && this.closeVideoModal();
            }));
            $(document).on("keydown", (e => {
                "Escape" === e.key && $modal.hasClass("is-open") && this.closeVideoModal();
            }));
        }
    }
    closeVideoModal() {
        const $previewVideo = $("#preview-video");
        $previewVideo.length > 0 && $previewVideo[0].pause();
        $("#bus-preview-modal").removeClass("is-open");
    }
    async handle() {
        if (!isDetailPage) return;
        this.initModal();
        const firstImageSrc = $("#sample-waterfall .sample-box .photo-frame img:first").attr("src"), videoPreview = $(`\n            <a class="preview-video-container sample-box" style="cursor: pointer">\n                <div class="photo-frame" style="position:relative;">\n                    <img src="${firstImageSrc}" class="video-cover" alt="">\n                    <div class="play-icon" style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); \n                                color:white; font-size:40px; text-shadow:0 0 10px rgba(0,0,0,0.5);">\n                        ▶\n                    </div>\n                </div>\n            </a>`);
        $("#sample-waterfall").prepend(videoPreview);
        "yes" === await storageManager.getSetting("enableLoadPreviewVideo", "yes") && getDmmVideo(this.getPageInfo().carNum, !1).then();
        let isHandlingVideo = !1, $preview = $(".preview-video-container");
        $preview.on("click", (async event => {
            event.preventDefault();
            event.stopPropagation();
            if (isHandlingVideo) show.info("正在加载中, 勿重复点击"); else {
                isHandlingVideo = !0;
                try {
                    await this.handleVideo();
                } finally {
                    isHandlingVideo = !1;
                }
            }
        }));
        window.location.href.includes("autoPlay=1") && $preview.trigger("click");
    }
    async handleVideo() {
        const $modal = $("#bus-preview-modal"), $modalContent = $modal.find(".bus-preview-modal-content");
        let $previewVideo = $("#preview-video");
        if ($previewVideo.length > 0) {
            $modal.addClass("is-open");
            $previewVideo[0].play().catch((e => console.warn("尝试播放失败 (可能被浏览器阻止):", e)));
            return;
        }
        let carNum2 = this.getPageInfo().carNum;
        const dmmVideoMap = await getDmmVideo(carNum2);
        if (dmmVideoMap && 0 !== Object.keys(dmmVideoMap).length) {
            await this.createVideoPlayerAndControls(dmmVideoMap, $modalContent);
            $previewVideo = $("#preview-video");
            if ($previewVideo.length > 0) {
                $modal.addClass("is-open");
                $previewVideo[0].play().catch((e => console.warn("尝试播放失败 (可能被浏览器阻止):", e)));
            } else show.error("视频播放器创建失败。");
        } else show.error("未找到可用的视频源。");
    }
    async createVideoPlayerAndControls(dmmVideoMap, $container) {
        let defaultVideoQuality = await storageManager.getSetting("videoQuality");
        defaultVideoQuality = selectDefaultQuality(Object.keys(dmmVideoMap), defaultVideoQuality);
        let defaultVideoUrl = dmmVideoMap[defaultVideoQuality];
        $container.html(`\n            <div class="video-player-wrapper">\n                <video id="preview-video" controls playsinline>\n                    <source src="${defaultVideoUrl}" />\n                </video>\n            </div>\n            <div class="video-control-box">\n                </div>\n        `);
        const $videoEl = $("#preview-video"), $previewSource = $videoEl.find("source"), $qualityControlsBox = $container.find(".video-control-box");
        if (!$videoEl.length || !$previewSource.length) return;
        const videoEl = $videoEl[0], jhs_videoMuted = localStorage.getItem("jhs_videoMuted");
        videoEl.muted = !jhs_videoMuted || "yes" === jhs_videoMuted;
        videoEl.addEventListener("volumechange", (function() {
            localStorage.setItem("jhs_videoMuted", videoEl.muted ? "yes" : "no");
        }));
        let buttonsHtml = "";
        qualityOptions.forEach((option => {
            let dmmVideoUrl = dmmVideoMap[option.quality];
            if (dmmVideoUrl) {
                const isActive = defaultVideoQuality === option.quality;
                buttonsHtml += `\n                    <button class="video-control-btn${isActive ? " active" : ""}" \n                            data-quality="${option.quality}"\n                            data-video-src="${dmmVideoUrl}">\n                        ${option.text}\n                    </button>\n                `;
            }
        }));
        $qualityControlsBox.html(buttonsHtml);
        const $buttons = $qualityControlsBox.find(".video-control-btn");
        $qualityControlsBox.off("click").on("click", ".video-control-btn", (async e => {
            try {
                const $button = $(e.currentTarget);
                if ($button.hasClass("active")) return;
                let videoSrc = $button.attr("data-video-src");
                $previewSource.attr("src", videoSrc);
                const currentTime = videoEl.currentTime;
                videoEl.load();
                videoEl.currentTime = currentTime;
                await videoEl.play();
                $buttons.removeClass("active");
                $button.addClass("active");
            } catch (error) {
                console.error("切换画质失败:", error);
            }
        }));
    }
}

class ImageRecognitionPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "siteList", [ {
            name: "Google旧版",
            url: "https://www.google.com/searchbyimage?image_url={占位符}&client=firefox-b-d",
            ico: "https://www.google.com/favicon.ico"
        }, {
            name: "Google",
            url: "https://lens.google.com/uploadbyurl?url={占位符}",
            ico: "https://www.google.com/favicon.ico"
        }, {
            name: "Yandex",
            url: "https://yandex.ru/images/search?rpt=imageview&url={占位符}",
            ico: "https://yandex.ru/favicon.ico"
        } ]);
        __publicField(this, "isUploading", !1);
    }
    getName() {
        return "ImageRecognitionPlugin";
    }
    async initCss() {
        return "\n            <style>\n                #upload-area {\n                    border: 2px dashed #85af68;\n                    border-radius: 8px;\n                    padding: 40px;\n                    text-align: center;\n                    margin-bottom: 20px;\n                    transition: all 0.3s;\n                    background-color: #f9f9f9;\n                }\n                #upload-area:hover {\n                    border-color: #76b947;\n                    background-color: #f0f0f0;\n                }\n                /* 拖拽进入 */\n                #upload-area.highlight {\n                    border-color: #2196F3;\n                    background-color: #e3f2fd;\n                }\n                \n                \n                #select-image-btn {\n                    background-color: #4CAF50;\n                    color: white;\n                    border: none;\n                    padding: 10px 20px;\n                    border-radius: 4px;\n                    cursor: pointer;\n                    font-size: 16px;\n                    transition: background-color 0.3s;\n                }\n                #select-image-btn:hover {\n                    background-color: #45a049;\n                }\n                \n                \n                #handle-btn, #cancel-btn {\n                    padding: 8px 16px;\n                    border-radius: 4px;\n                    cursor: pointer;\n                    font-size: 14px;\n                    border: none;\n                    transition: opacity 0.3s;\n                }\n                #handle-btn {\n                    background-color: #2196F3;\n                    color: white;\n                }\n                #handle-btn:hover {\n                    opacity: 0.9;\n                }\n                #cancel-btn {\n                    background-color: #f44336;\n                    color: white;\n                }\n                #cancel-btn:hover {\n                    opacity: 0.9;\n                }\n                \n                .search-img-site-btns-container {\n                    display: flex;\n                    flex-wrap: wrap;\n                    gap: 10px;\n                    margin-top: 15px;\n                }\n                .search-img-site-btn {\n                    display: flex;\n                    align-items: center;\n                    padding: 8px 12px;\n                    background-color: #f5f5f5;\n                    border-radius: 4px;\n                    text-decoration: none;\n                    color: #333;\n                    transition: all 0.2s;\n                    font-size: 14px;\n                    border: 1px solid #ddd;\n                }\n                .search-img-site-btn:hover {\n                    background-color: #e0e0e0;\n                    transform: translateY(-2px);\n                    box-shadow: 0 2px 5px rgba(0,0,0,0.1);\n                }\n                .search-img-site-btn img {\n                    width: 16px;\n                    height: 16px;\n                    margin-right: 6px;\n                }\n                .search-img-site-btn span {\n                    white-space: nowrap;\n                }\n            </style>\n        ";
    }
    open(onOpenFun) {
        layer.open({
            type: 1,
            title: "以图识图",
            content: '\n            <div style="padding: 20px">\n                <div id="upload-area">\n                    <div style="color: #555;margin-bottom: 15px;">\n                        <p>拖拽图片到此处 或 点击按钮选择图片</p>\n                        <p>也可以直接 Ctrl+V 粘贴图片或 图片URL</p>\n                    </div>\n                    <button id="select-image-btn">选择图片</button>\n                    <input type="file" style="display: none" id="image-file" accept="image/*">\n                </div>\n                \n                <div id="url-input-container" style="margin-top: 15px;display: none;">\n                    <input type="text" id="image-url" placeholder="粘贴图片URL地址..." style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; box-sizing: border-box;">\n                </div>\n                \n                <div id="preview-area" style="margin-bottom: 20px; text-align: center; display: none;">\n                    <img id="preview-image" alt="" src="" style="max-width: 100%; max-height: 300px; border-radius: 4px; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">\n                    <div style="margin-top: 15px; display: flex; justify-content: center; gap: 10px;" id="action-btns">\n                        <button id="handle-btn">搜索图片</button>\n                        <button id="cancel-btn">取消</button>\n                    </div>\n                    \n                    <div id="search-results" style="display: none;">\n                        <p style="margin: 20px auto">请选择识图网站：<a id="openAll" style="cursor: pointer">全部打开</a></p>\n                        <div class="search-img-site-btns-container" id="search-img-site-btns-container"></div>\n                    </div>\n                </div>\n                \n            </div>\n        ',
            area: utils.isMobile() ? utils.getResponsiveArea() : [ "40%", "80%" ],
            success: async layero => {
                this.initEventListeners();
                onOpenFun && onOpenFun();
            },
            end: () => {
                $(document).off("paste.searchImg");
            }
        });
    }
    initEventListeners() {
        const $uploadArea = $("#upload-area"), $fileInput = $("#image-file"), $selectBtn = $("#select-image-btn"), $previewArea = $("#preview-area"), $previewImage = $("#preview-image"), $actionBtns = $("#action-btns"), $searchImage = $("#handle-btn"), $cancelBtn = $("#cancel-btn"), $urlInputContainer = $("#url-input-container"), $imageUrlInput = $("#image-url"), $searchResults = $("#search-results"), $siteBtnsContainer = $("#search-img-site-btns-container");
        $uploadArea.on("dragover", (e => {
            e.preventDefault();
            $uploadArea.addClass("highlight");
        })).on("dragleave", (() => {
            $uploadArea.removeClass("highlight");
        })).on("drop", (e => {
            e.preventDefault();
            $uploadArea.removeClass("highlight");
            if (e.originalEvent.dataTransfer.files && e.originalEvent.dataTransfer.files[0]) {
                this.handleImageFile(e.originalEvent.dataTransfer.files[0]);
                this.resetSearchUI();
            }
        }));
        $selectBtn.on("click", (() => {
            $fileInput.trigger("click");
        }));
        $fileInput.on("change", (e => {
            if (e.target.files && e.target.files[0]) {
                this.handleImageFile(e.target.files[0]);
                this.resetSearchUI();
            }
        }));
        $(document).on("paste.searchImg", (async e => {
            const items = e.originalEvent.clipboardData.items;
            for (let i = 0; i < items.length; i++) if (-1 !== items[i].type.indexOf("image")) {
                const blob = items[i].getAsFile();
                this.handleImageFile(blob);
                this.resetSearchUI();
                return;
            }
            const text = e.originalEvent.clipboardData.getData("text");
            if (text && utils.isUrl(text)) {
                $urlInputContainer.show();
                $imageUrlInput.val(text);
                $previewImage.attr("src", text);
                $previewArea.show();
                this.resetSearchUI();
            }
        }));
        $searchImage.on("click", (async () => {
            const imageSrc = $previewImage.attr("src");
            if (imageSrc) {
                if (!this.isUploading) {
                    this.isUploading = !0;
                    try {
                        const imgUrl = await this.searchByImage(imageSrc);
                        $actionBtns.hide();
                        $searchResults.show();
                        $siteBtnsContainer.empty();
                        const key = "jhs_selectedSites", selectedSites = JSON.parse(localStorage.getItem(key) || "{}");
                        this.siteList.forEach((site => {
                            const siteUrl = site.url.replace("{占位符}", encodeURIComponent(imgUrl)), isChecked = !1 !== selectedSites[site.name];
                            $siteBtnsContainer.append(`\n                        <a href="${siteUrl}" class="search-img-site-btn" target="_blank" title="${site.name}">\n                        <input type="checkbox" \n                               class="site-checkbox" \n                               data-site-name="${site.name}" \n                               style="margin-right: 5px"\n                               ${isChecked ? "checked" : ""}>\n                            <img src="${site.ico}" alt="${site.name}">\n                            <span>${site.name}</span>\n                        </a>\n                    `);
                        }));
                        $siteBtnsContainer.on("change", ".site-checkbox", (function() {
                            const siteName = $(this).data("site-name");
                            selectedSites[siteName] = $(this).is(":checked");
                            localStorage.setItem(key, JSON.stringify(selectedSites));
                        }));
                        $siteBtnsContainer.show();
                    } finally {
                        this.isUploading = !1;
                    }
                }
            } else show.info("请粘贴或上传图片");
        }));
        $cancelBtn.on("click", (() => {
            $previewArea.hide();
            $urlInputContainer.hide();
            $fileInput.val("");
            $imageUrlInput.val("");
        }));
        $imageUrlInput.on("change", (() => {
            if (utils.isUrl($imageUrlInput.val())) {
                $previewImage.attr("src", $imageUrlInput.val());
                $previewArea.show();
            }
        }));
        $("#openAll").on("click", (() => {
            $(".search-img-site-btn").each((function() {
                $(this).find(".site-checkbox").is(":checked") && window.open($(this).attr("href"));
            }));
        }));
    }
    resetSearchUI() {
        $("#action-btns").show();
        $("#search-results").hide();
        $("#search-img-site-btns-container").hide().empty();
    }
    handleImageFile(file) {
        const previewImage = document.getElementById("preview-image"), previewArea = document.getElementById("preview-area"), urlInputContainer = document.getElementById("url-input-container");
        if (!file.type.match("image.*")) {
            show.info("请选择图片文件");
            return;
        }
        const reader = new FileReader;
        reader.onload = e => {
            previewImage.src = e.target.result;
            previewArea.style.display = "block";
            urlInputContainer.style.display = "none";
            $("#handle-btn")[0].click();
        };
        reader.readAsDataURL(file);
    }
    async searchByImage(imageSrc) {
        let loadObj = loading();
        try {
            let imageUrl = imageSrc;
            if (imageSrc.startsWith("data:")) {
                show.info("开始上传图片...");
                const imgurUrl = await async function(base64Data) {
                    var _a2;
                    const matches = base64Data.match(/^data:(.+);base64,(.+)$/);
                    if (!matches || matches.length < 3) throw new Error("无效的Base64图片数据");
                    const mimeType = matches[1], imageData = matches[2], byteCharacters = atob(imageData), byteNumbers = new Array(byteCharacters.length);
                    for (let i = 0; i < byteCharacters.length; i++) byteNumbers[i] = byteCharacters.charCodeAt(i);
                    const byteArray = new Uint8Array(byteNumbers), blob = new Blob([ byteArray ], {
                        type: mimeType
                    }), formData = new FormData;
                    formData.append("image", blob);
                    const response = await fetch("https://api.imgur.com/3/image", {
                        method: "POST",
                        headers: {
                            Authorization: "Client-ID d70305e7c3ac5c6"
                        },
                        body: formData
                    }), data = await response.json();
                    if (data.success && data.data && data.data.link) return data.data.link;
                    throw new Error((null == (_a2 = data.data) ? void 0 : _a2.error) || "上传到Imgur失败");
                }(imageSrc);
                if (!imgurUrl) {
                    show.error("上传到失败");
                    return;
                }
                imageUrl = imgurUrl;
            }
            return imageUrl;
        } catch (error) {
            show.error(`搜索失败: ${error.message}`);
            console.error("搜索失败:", error);
        } finally {
            loadObj.close();
        }
    }
}

class BusNavBarPlugin extends BasePlugin {
    getName() {
        return "BusNavBarPlugin";
    }
    handle() {
        $("#navbar > div > div > span").append('\n            <button class="btn btn-default" style="color: #0d9488" id="search-img-btn">识图</button>\n       ');
        $("#search-img-btn").on("click", (() => {
            this.getBean("ImageRecognitionPlugin").open();
        }));
    }
}

class RelatedPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "floorIndex", 1);
        __publicField(this, "isInit", !1);
    }
    getName() {
        return "RelatedPlugin";
    }
    async showRelated($eleBox, movieId) {
        const enableLoadRelated = await storageManager.getSetting("enableLoadRelated", NO), $magnets = $eleBox;
        if (movieId) {
            $magnets.append(`\n            <div style="display: flex; align-items: center; margin: 16px 0; color: #666; font-size: 14px;">\n                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>\n                <span style="padding: 0 10px;">相关清单</span>\n                <a id="relatedFold" style="margin-left: 8px; color: #1890ff; text-decoration: none; display: flex; align-items: center;">\n                    <span class="toggle-text">${enableLoadRelated === YES ? "折叠" : "展开"}</span>\n                    <span class="toggle-icon" style="margin-left: 4px;">${enableLoadRelated === YES ? "▲" : "▼"}</span>\n                </a>\n                <span style="flex: 1; height: 1px; background: linear-gradient(to right, transparent, #999, transparent);"></span>\n            </div>\n        `);
            $("#relatedFold").on("click", (event => {
                event.preventDefault();
                event.stopPropagation();
                const $text = $("#relatedFold .toggle-text"), $icon = $("#relatedFold .toggle-icon"), isFolded = "展开" === $text.text();
                $text.text(isFolded ? "折叠" : "展开");
                $icon.text(isFolded ? "▲" : "▼");
                if (isFolded) {
                    $("#relatedContainer").show();
                    $("#relatedFooter").show();
                    if (!this.isInit) {
                        this.fetchAndDisplayRelateds(movieId);
                        this.isInit = !0;
                    }
                    storageManager.saveSettingItem("enableLoadRelated", YES);
                } else {
                    $("#relatedContainer").hide();
                    $("#relatedFooter").hide();
                    storageManager.saveSettingItem("enableLoadRelated", NO);
                }
            }));
            $magnets.append('<div id="relatedContainer"></div>');
            $magnets.append('<div id="relatedFooter"></div>');
            enableLoadRelated === YES && await this.fetchAndDisplayRelateds(movieId);
        } else show.error("未传入movieId");
    }
    async fetchAndDisplayRelateds(movieId) {
        const $relatedContainer = $("#relatedContainer"), $relatedFooter = $("#relatedFooter");
        $relatedContainer.append('<div id="relatedLoading" style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">获取清单中...</div>');
        let dataList = null;
        try {
            dataList = await javDbApi.related(movieId, 1, 20);
        } catch (e) {
            console.error("获取清单失败:", e);
        } finally {
            $("#relatedLoading").remove();
        }
        if (dataList) if (0 !== dataList.length) {
            this.displayRelateds(dataList, $relatedContainer);
            if (20 === dataList.length) {
                $relatedFooter.html('\n                <button id="loadMoreRelateds" style="width:100%; background-color: #e1f5fe; border:none; padding:10px; margin-top:10px; cursor:pointer; color:#0277bd; font-weight:bold; border-radius:4px;">\n                    加载更多清单\n                </button>\n                <div id="relatedEnd" style="display:none; text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部清单</div>\n            ');
                let currentPage = 1, $loadMoreRelateds = $("#loadMoreRelateds");
                $loadMoreRelateds.on("click", (async () => {
                    $loadMoreRelateds.text("加载中...").prop("disabled", !0);
                    currentPage++;
                    let moreData;
                    try {
                        moreData = await javDbApi.related(movieId, currentPage, 20);
                    } catch (e) {
                        console.error("加载更多清单失败:", e);
                    } finally {
                        $loadMoreRelateds.text("加载失败, 请点击重试").prop("disabled", !1);
                    }
                    if (moreData) {
                        this.displayRelateds(moreData, $relatedContainer);
                        if (moreData.length < 20) {
                            $loadMoreRelateds.remove();
                            $("#relatedEnd").show();
                        } else $loadMoreRelateds.text("加载更多清单").prop("disabled", !1);
                    }
                }));
            } else $relatedFooter.html('<div style="text-align:center; padding:10px; color:#666; margin-top:10px;">已加载全部清单</div>');
        } else $relatedContainer.append('<div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">无清单</div>'); else {
            $relatedContainer.append('\n                <div style="margin-top:15px;background-color:#ffffff;padding:10px;margin-left: -10px;">\n                    获取清单失败\n                    <a id="retryFetchRelateds" href="javascript:;" style="margin-left: 10px; color: #1890ff; text-decoration: none;">重试</a>\n                </div>\n            ');
            $("#retryFetchRelateds").on("click", (async () => {
                $("#retryFetchRelateds").parent().remove();
                await this.fetchAndDisplayRelateds(movieId);
            }));
        }
    }
    displayRelateds(dataList, $container) {
        dataList.length && dataList.forEach((item => {
            let commentHtml = `\n                <div class="item columns is-desktop" style="display:block;margin-top:6px;background-color:#ffffff;padding:10px;margin-left: -10px;word-break: break-word;position:relative;">\n                   <span style="position:absolute;top:5px;right:10px;color:#999;font-size:12px;">#${this.floorIndex++}</span>\n                   <span style="position:absolute;bottom:5px;right:10px;color:#999;font-size:12px;">创建时间: ${item.createTime}</span>\n                   <p><a href="/lists/${item.relatedId}" target="_blank" style="color:#2e8abb">${item.name}</a></p>\n                   <p style="margin-top: 5px;">视频个数: ${item.movieCount}</p>\n                   <p style="margin-top: 5px;">收藏次数: ${item.collectionCount} 被查看次数: ${item.viewCount}</p>\n                </div>\n            `;
            $container.append(commentHtml);
        }));
    }
}

class WantAndWatchedVideosPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "currentPage", 1);
    }
    getName() {
        return "WantAndWatchedVideosPlugin";
    }
    async handle() {
        if (window.location.href.includes("/want_watch_videos")) {
            $("h3").append('<a class="a-primary" id="wantWatchBtn" style="padding:10px;">导入至 JAV-MultiTag</a>');
            $("#wantWatchBtn").on("click", (event => {
                this.importWantWatchVideos(event, "是否将 想看的影片 导入到 鉴定记录-收藏?", Status_FAVORITE);
            }));
        }
        if (window.location.href.includes("/watched_videos")) {
            $("h3").append('<a class="a-success" id="wantWatchBtn" style="padding:10px;">导入至 JAV-MultiTag</a>');
            $("#wantWatchBtn").on("click", (event => {
                this.importWantWatchVideos(event, "是否将 看过的影片 导入到 鉴定记录-已观看?", Status_HAS_WATCH);
            }));
        }
    }
    importWantWatchVideos(event, title, statusType) {
        this.currentPage = utils.getUrlParam(currentHref, "page") || 1;
        let confirmMsg = `${title} <br/> <span style='color: #f40'>执行此功能前请记得备份数据</span>`;
        this.currentPage > 1 && (confirmMsg += `<br/><br/><strong style="color: #2196F3;">是否从当前页面 (第${this.currentPage}页) 开始追加导入？</strong>`);
        utils.q(null, confirmMsg, (async () => {
            let loadObj = loading();
            try {
                await this.parseMovieList(statusType);
            } catch (e) {
                clog.error(e);
            } finally {
                loadObj.close();
            }
        }));
    }
    async parseMovieList(statusType, $dom) {
        const container = $dom || $("body"), movieList = container.find(this.getSelector().itemSelector), nextPageLink = container.find(".pagination-next").attr("href");
        if (0 === movieList.length) {
            show.success("导入结束!");
            return;
        }
        show.info(`正在处理第 ${this.currentPage} 页...`);
        const allLocalCars = await storageManager.getCarList(), carNumCache = new Set(allLocalCars.map((c => c.carNum))), currentPageRecords = [];
        movieList.each(((i, element) => {
            const item = $(element), href = item.find("a").attr("href"), publishTime = item.find(".meta").text().trim();
            let carNum2 = item.find(".video-title strong").text().trim();
            carNum2 = this._formatWesternCar(carNum2, publishTime);
            carNum2 && href && !carNumCache.has(carNum2) && currentPageRecords.push({
                carNum: carNum2,
                url: href,
                names: null,
                actionType: statusType,
                publishTime: publishTime
            });
        }));
        if (currentPageRecords.length > 0) try {
            await storageManager.saveCarList(currentPageRecords);
            clog.log(`第 ${this.currentPage} 页：成功写入 ${currentPageRecords.length} 条`);
        } catch (e) {
            clog.error("批量保存失败:", e);
        }
        this.currentPage++;
        let nextUrl = nextPageLink || utils.setUrlParam(currentHref, "page", this.currentPage);
        clog.log(nextUrl);
        await new Promise((resolve => setTimeout(resolve, 200)));
        try {
            const html = await gmHttp.get(nextUrl), next$dom = utils.htmlTo$dom(html);
            await this.parseMovieList(statusType, next$dom);
        } catch (e) {
            clog.error("请求下一页失败", e);
        }
    }
}

class CoverButtonPlugin extends BasePlugin {
    getName() {
        return "CoverButtonPlugin";
    }
    async initCss() {
        return `\n            <style>\n                .box .tags {\n                    justify-content: space-between;\n                }\n                .tool-box span{\n                    opacity:.3\n                }\n                .tool-box span:hover{\n                    opacity:1\n                }\n                ${isJavBus ? ".tool-box .icon, .setting-label .icon{ height: 24px; width: 24px; }" : ""}\n                .tool-box svg path {\n                  fill: blue;\n                }\n                [data-theme="dark"] .tool-box svg path {\n                  fill: white;\n                }\n                \n                [data-theme="dark"] .tool-box .copySvg .more-tools svg path {\n                  fill: black;\n                }\n                \n                \n                /* 鼠标移入时的弹性动画 */\n                .elastic-in {\n                    animation: elasticIn 0.2s ease-out forwards;  /* 动画名称 | 时长 | 缓动函数 | 保持最终状态 */\n                }\n                \n                /* 鼠标移出时的弹性动画 */\n                .elastic-out {\n                    animation: elasticOut 0.2s ease-in forwards;\n                }\n                /* 弹性进入动画（像果冻弹入） */\n                @keyframes elasticIn {\n                    0% {\n                        opacity: 0;\n                        transform: scale(0.8);  /* 起始状态：80% 大小 */\n                    }\n                    50% {\n                        opacity: 1;\n                        transform: scale(1.1);  /* 弹到 110%（超调一点） */\n                    }\n                    70% {\n                        transform: scale(0.95); /* 回弹到 95%（模拟弹性阻尼） */\n                    }\n                    100% {\n                        opacity: 1;\n                        transform: scale(1);    /* 最终恢复正常大小 */\n                    }\n                }\n                /* 弹性离开动画（像果冻弹出） */\n                @keyframes elasticOut {\n                    0% {\n                        opacity: 1;\n                        transform: scale(1);    /* 起始状态：正常大小 */\n                    }\n                    30% {\n                        transform: scale(1.05); /* 先弹大一点（105%） */\n                    }\n                    100% {\n                        opacity: 0;\n                        transform: scale(0.8);  /* 最终缩小并消失 */\n                    }\n                }\n                \n                \n                .loading {\n                    opacity: 0.7;\n                    filter: blur(1px);\n                }\n                .loading-spinner {\n                    position: absolute;\n                    top: 50%;\n                    left: 50%;\n                    transform: translate(-50%, -50%);\n                    width: 40px;\n                    height: 40px;\n                    border: 3px solid rgba(255,255,255,.3);\n                    border-radius: 50%;\n                    border-top-color: #fff;\n                    animation: spin 1s ease-in-out infinite;\n                    z-index: 20;\n                }\n                @keyframes spin {\n                    to { transform: translate(-50%, -50%) rotate(360deg); }\n                }\n            </style>\n        `;
    }
    handle() {
        if (window.isListPage) {
            this.addSvgBtn();
            this.bindClick().then();
        }
    }
    async addSvgBtn() {
        $(this.getSelector().itemSelector).toArray().forEach((ele => {
            let $box2 = $(ele);
            if (!($box2.find(".tool-box").length > 0)) {
                isJavDb && $box2.find(".tags").append(`\n                    <div class="tool-box" style="margin-left: auto; display: flex; align-items: center">\n                        <span class="screenSvg" title="长缩略图" style="margin-right: 15px;">${this.screenSvg}</span>\n                        \n                        <span class="videoSvg" title="播放视频" style="margin-right: 15px;">${this.videoSvg}</span>\n                        \n                        <div class="more-tools-container handleSvg" style="position: relative; margin-right: 15px;">\n                            <div title="鉴定处理" style="padding: 5px; margin: -5px;opacity:.3">${this.handleSvg}</div>\n                            \n                            <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;\n                                background-color: rgba(255, 255, 255, 0);z-index: 10;">\n                                <a class="menu-btn hasWatchBtn" style="background-color:#d7a80c;color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🎬 已观看</span></a>\n                                <a class="menu-btn hasDownBtn" style="background-color:#7bc73b; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">📥️ 已下载</span></a>\n                                <a class="menu-btn favoriteBtn" style="background-color:#25b1dc; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">⭐ 收藏</span></a>\n                                <a class="menu-btn filterBtn" style="background-color:#de3333;   color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🚫 屏蔽</span></a>
                                <a class="menu-btn waitDownBtn2" style="background-color:#e8ab39; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">⏳ 待下载</span></a>
                                <a class="menu-btn noResBtn" style="background-color:#7f7f7f; color:white !important;margin-bottom: 5px"><span style="opacity: 1;">🔎 暂无资源</span></a>\n                            </div>\n                        </div>\n                        \n                        <div class="more-tools-container siteSvg"  style="position: relative; margin-right: 15px;">\n                            <div title="第三方网站" style="padding: 5px; margin: -5px;opacity:.3">${this.siteSvg}</div>\n                            \n                             <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;\n                                background-color: rgba(255, 255, 255, 0);z-index: 10;">\n                                <a class="site-btn site-jable" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;">Jable</span>\n                                </a>\n                                <a class="site-btn site-avgle" style="margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;">Avgle</span>\n                                </a>\n                                <a class="site-btn site-miss-av" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;">MissAv</span>\n                                </a>\n                                <a class="site-btn site-123-av" style="color:white !important;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;">123Av</span>\n                                </a>\n                            </div>\n                        </div>\n                        \n                        <div class="more-tools-container copySvg" style="position: relative; margin-right: 15px;">\n                            <div title="复制按钮" style="padding: 5px; margin: -5px;opacity:.3">${this.copySvg}</div>\n                            \n                            <div class="more-tools" style="\n                                position: absolute;\n                                bottom: 20px;\n                                right: -10px;\n                                display: none;\n                                background: white;\n                                box-shadow: 0 2px 8px rgba(0,0,0,0.15);\n                                border-radius: 20px;\n                                padding: 10px 0;\n                                margin-bottom: 15px;\n                                z-index: 10;\n                            ">\n                                <span class="carNumSvg" title="复制番号" style="padding: 5px 10px; white-space: nowrap;">${this.carNumSvg}</span>\n                                <span class="titleSvg" title="复制标题" style="padding: 5px 10px; white-space: nowrap;">${this.titleSvg}</span>\n                                <span class="downSvg" title="下载封面" style="padding: 5px 10px; white-space: nowrap;">${this.downSvg}</span>\n                            </div>\n                        </div>\n                    </div>\n                `);
                if (isJavBus) {
                    if ($box2.find(".avatar-box").length > 0) return;
                    $box2.find(".photo-info").append(`\n                    <div class="tool-box" style="display: flex; align-items: center;justify-content: flex-end">\n                        <span class="screenSvg" title="长缩略图" style="margin-right: 15px;">${this.screenSvg}</span>\n\n                        <span class="videoSvg" title="播放视频" style="margin-right: 15px;">${this.videoSvg}</span>\n                        \n                        <div class="more-tools-container handleSvg" style="position: relative; margin-right: 15px;">\n                            <div title="鉴定处理" style="padding: 5px; margin: -5px;opacity:.3">${this.handleSvg}</div>\n                            \n                            <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;\n                                background-color: rgba(255, 255, 255, 0);z-index: 10;">\n                                <a class="menu-btn hasWatchBtn" style="background-color:#d7a80c;color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🎬 已观看</span></a>\n                                <a class="menu-btn hasDownBtn" style="background-color:#7bc73b; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">📥️ 已下载</span></a>\n                                <a class="menu-btn favoriteBtn" style="background-color:#25b1dc; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">⭐ 收藏</span></a>\n                                <a class="menu-btn filterBtn" style="background-color:#de3333;   color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🚫 屏蔽</span></a>
                                <a class="menu-btn waitDownBtn2" style="background-color:#e8ab39; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">⏳ 待下载</span></a>
                                <a class="menu-btn noResBtn" style="background-color:#7f7f7f; color:white;margin-bottom: 5px"><span style="opacity: 1;display: inline; color:white !important">🔎 暂无资源</span></a>\n                            </div>\n                        </div>\n                        \n                        <div class="more-tools-container siteSvg" style="position: relative; margin-right: 15px;">\n                            <div title="第三方网站" style="padding: 5px; margin: -5px;opacity:.3">${this.siteSvg}</div>\n                            \n                             <div class="more-tools" style=" position: absolute; bottom: 33px; right: -30px; display: none;\n                                background-color: rgba(255, 255, 255, 0);z-index: 10;">\n                                <a class="site-btn site-jable" style="color:white;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;display: inline; color:white !important">Jable</span>\n                                </a>\n                                <a class="site-btn site-avgle" style="margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;display: inline; color:white !important">Avgle</span>\n                                </a>\n                                <a class="site-btn site-miss-av" style="color:white;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;display: inline; color:white !important">MissAv</span>\n                                </a>\n                                <a class="site-btn site-123-av" style="color:white;margin-bottom: 5px;background-color:#71bb59;">\n                                    <span style="opacity: 1;display: inline; color:white !important">123Av</span>\n                                </a>\n                            </div>\n                        </div>\n                      \n                        <div class="more-tools-container copySvg" style="position: relative;">\n                            <div title="复制按钮" style="padding: 5px; margin: -5px;opacity:.3">${this.copySvg}</div>\n                            \n                            <div class="more-tools" style="\n                                max-width: 44px;\n                                position: absolute;\n                                bottom: 20px;\n                                right: -10px;\n                                display: none;\n                                background: white;\n                                box-shadow: 0 2px 8px rgba(0,0,0,0.15);\n                                border-radius: 20px;\n                                padding: 10px 0;\n                                margin-bottom: 15px;\n                                z-index: 10;\n                                text-align: center;\n                            ">\n                                <span class="carNumSvg" title="复制番号" style="padding: 5px 10px; white-space: nowrap;display: inline">${this.carNumSvg}</span>\n                                <span class="titleSvg" title="复制标题"  style="padding: 5px 10px; white-space: nowrap;display: inline">${this.titleSvg}</span>\n                                <span class="downSvg" title="下载封面"   style="padding: 5px 10px; white-space: nowrap;display: inline">${this.downSvg}</span>\n                            </div>\n                        </div>\n                    </div>\n                `);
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
        const listPagePlugin = this.getBean("ListPagePlugin");
        $(document).on("click", ".more-tools-container", (event => {
            event.preventDefault();
            var $currentTools = $(event.target).closest(".more-tools-container").find(".more-tools");
            $(".more-tools").not($currentTools).stop(!0, !0).removeClass("elastic-in").addClass("elastic-out").hide();
            $currentTools.is(":visible") ? $currentTools.stop(!0, !0).removeClass("elastic-in").addClass("elastic-out").hide() : $currentTools.stop(!0, !0).removeClass("elastic-out").addClass("elastic-in").show();
        }));
        $(document).on("click", (function(event) {
            $(event.target).closest(".more-tools-container").length || $(".more-tools").stop(!0, !0).removeClass("elastic-in").addClass("elastic-out").hide();
        }));
        $(document).on("click", ".videoSvg", (event => {
            event.preventDefault();
            $('.videoSvg[title!="播放视频"]').each(((index, element) => {
                const $otherSvgElement = $(element);
                let $otherBox = $otherSvgElement.closest(".item"), $otherImg = $otherBox.find("img"), {carNum: carNum2} = this.getBoxCarInfo($otherBox);
                this.showImg($otherSvgElement, $otherImg, carNum2);
                $otherSvgElement.html(this.videoSvg).attr("title", "播放视频");
            }));
            const $currentBox = $(event.target).closest(".item"), $svgElement = $currentBox.find(".videoSvg");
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
                const $box2 = $(event.currentTarget).closest(".item");
                let {carNum: carNum2} = this.getBoxCarInfo($box2);
                carNum2 = carNum2.replace("FC2-", "");
                const imgUrl = await this.getBean("ScreenShotPlugin").getScreenshot(carNum2);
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
            const $btn = $(event.target).closest(".menu-btn"), $box2 = $btn.closest(".item"), {carNum: carNum2, url: url, publishTime: publishTime} = this.getBoxCarInfo($box2), handleAction = async status => {
                let actress = await listPagePlugin.parseActressName(url);
                await storageManager.saveCar({
                    carNum: carNum2,
                    url: url,
                    names: actress,
                    actionType: status,
                    publishTime: publishTime
                });
                window.refresh();
                show.ok("操作成功");
            };
            $btn.hasClass("filterBtn") ? utils.q(event, `是否屏蔽${carNum2}?`, (() => handleAction(Status_FILTER))) : $btn.hasClass("favoriteBtn") ? handleAction(Status_FAVORITE).then() : $btn.hasClass("hasDownBtn") ? handleAction(Status_HAS_DOWN).then() : $btn.hasClass("hasWatchBtn") ? handleAction(Status_HAS_WATCH).then() : $btn.hasClass("waitDownBtn2") ? handleAction(Status_WAIT_DOWN).then() : $btn.hasClass("noResBtn") && handleAction(Status_NO_RES).then();
            $(".more-tools").stop(!0, !0).removeClass("elastic-in").addClass("elastic-out").hide();
        }));
        // 批次二 LOADFORM-NULLGUARD（同类点）：新站域无 OtherSitePlugin 时不再抛错中断后续事件委托绑定。
        let missAvUrl = "", jableUrl = "", avgleUrl = "", av123Url = "";
        const otherSitePlugin2 = this.getBean("OtherSitePlugin");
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
            const $currentTarget = $(event.currentTarget), $box2 = $currentTarget.closest(".item"), {carNum: carNum2} = this.getBoxCarInfo($box2);
            let url = null;
            $currentTarget.hasClass("site-jable") ? url = `${jableUrl}/search/${carNum2}/` : $currentTarget.hasClass("site-avgle") ? url = `${avgleUrl}/vod/search.html?wd=${carNum2}` : $currentTarget.hasClass("site-miss-av") ? url = `${missAvUrl}/search/${carNum2}` : $currentTarget.hasClass("site-123-av") && (url = `${av123Url}/ja/search?keyword=${carNum2}`);
            event && (event.ctrlKey || event.metaKey) ? GM_openInTab(url, {
                insert: 0
            }) : window.open(url);
        }));
        $(document).on("click", ".titleSvg, .carNumSvg, .downSvg", (event => {
            event.preventDefault();
            event.stopPropagation();
            const $box2 = $(event.currentTarget).closest(".item"), {carNum: carNum2, title: title} = this.getBoxCarInfo($box2), $img = $box2.find(isJavBus ? ".photo-frame img" : ".cover img");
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
        let videoUrl = dmmVideoMap[defaultVideoQuality], videoHtml = `\n            <div style="display: flex; justify-content: center; align-items: center; position: absolute; top:0; left:0; height: 100%; width: 100%; z-index: 10; overflow: hidden">\n                <video \n                    src="${videoUrl}" \n                    poster="${poster}" \n                    id="${id}" \n                    controls \n                    loop \n                    muted \n                    playsinline\n                    style="max-height: 100%; max-width: 100%; object-fit: contain"\n                ></video>\n            </div>\n        `;
        isJavBus && (videoHtml = `\n                <div>\n                    <video \n                        src="${videoUrl}" \n                        poster="${poster}" \n                        id="${id}" \n                        controls \n                        loop \n                        muted \n                        playsinline\n                        style="max-height: 100%; max-width: 100%; object-fit: contain"\n                    ></video>\n                </div>\n            `);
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

class Fc2By123AvPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "$contentBox", $(".section .container"));
        __publicField(this, "urlParams", new URLSearchParams(window.location.search));
        __publicField(this, "sortVal", this.urlParams.get("sort") || "release_date");
        __publicField(this, "currentPage", this.urlParams.get("page") ? parseInt(this.urlParams.get("page")) : 1);
        __publicField(this, "maxPage", null);
        __publicField(this, "keyword", this.urlParams.get("keyword") || null);
    }
    getName() {
        return "Fc2By123AvPlugin";
    }
    async getBaseUrl() {
        const otherSitePlugin = this.getBean("OtherSitePlugin");
        return await otherSitePlugin.getAv123Url() + "/ja";
    }
    handle() {
        $("#navbar-menu-hero > div > div:nth-child(1) > div > a:nth-child(4)").after('<a class="navbar-item" href="/search_advanced?type=100&released_start=2099-09">123Av-Fc2</a>');
        $('.tabs li:contains("FC2")').after('<li><a href="/search_advanced?type=100&released_start=2099-09"><span>123Av-Fc2</span></a></li>');
        if (currentHref.includes("/search_advanced?type=100")) {
            this.hookPage();
            this.handleQuery().then();
        }
    }
    hookPage() {
        let $h2 = $("h2.section-title");
        $h2.contents().first().replaceWith("123Av");
        $h2.css("marginBottom", "0");
        $h2.append('\n            <div style="margin-left: 100px; width: 400px;">\n                <input id="search-123av-keyword" type="text" placeholder="搜索123Av Fc2ppv内容" style="padding: 4px 5px;margin-right: 0">\n                <a id="search-123av-btn" class="a-primary" style="margin-left: 0">搜索</a>\n                <a id="clear-123av-btn" class="a-info" style="margin-left: 0">重置</a>\n            </div>\n        ');
        $("#search-123av-keyword").val(this.keyword);
        $("#search-123av-btn").on("click", (async () => {
            let keyword = $("#search-123av-keyword").val().trim();
            if (keyword) {
                this.keyword = keyword;
                utils.setHrefParam("keyword", keyword);
                await this.handleQuery();
            }
        }));
        $("#clear-123av-btn").on("click", (async () => {
            $("#search-123av-keyword").val("");
            this.keyword = "";
            utils.setHrefParam("keyword", "");
            $(".page-box").show();
            $(".tool-box").show();
            await this.handleQuery();
        }));
        $(".empty-message").remove();
        $("#foldCategoryBtn").remove();
        $(".section .container .box").remove();
        $("#sort-toggle-btn").remove();
        this.$contentBox.append('<div class="tool-box" style="margin-top: 10px"></div>');
        this.$contentBox.append('<div class="movie-list h cols-4 vcols-8" style="margin-top: 10px"></div>');
        this.$contentBox.append('<div class="page-box"></div>');
        $(".tool-box").append('\n            <div class="button-group">\n                <div class="buttons has-addons" id="conditionBox">\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="release_date">发布日期</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="recent_update">最近更新</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="trending">热门</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="most_viewed_today">今天最多观看</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="most_viewed_week">本周最多观看</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="most_viewed_month">本月最多观看</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="most_viewed">最多观看</a>\n                    <a style="padding:18px 18px !important;" class="button is-small" data-sort="most_favourited">最受欢迎</a>\n                </div>\n            </div>\n        ');
        $(`#conditionBox a[data-sort="${this.sortVal}"]`).addClass("is-info");
        utils.setHrefParam("sort", this.sortVal);
        utils.setHrefParam("page", this.currentPage);
        $("#conditionBox").on("click", "a.button", (e => {
            let $target = $(e.target);
            this.sortVal = $target.data("sort");
            utils.setHrefParam("sort", this.sortVal);
            $target.siblings().removeClass("is-info");
            $target.addClass("is-info");
            this.handleQuery();
        }));
        $(".page-box").append('\n            <nav class="pagination">\n                <a class="pagination-previous">上一页</a>\n                <ul class="pagination-list"></ul>\n                <a class="pagination-next">下一页</a>\n            </nav>\n        ');
        $(document).on("click", ".pagination-link", (e => {
            e.preventDefault();
            this.currentPage = parseInt($(e.target).data("page"));
            utils.setHrefParam("page", this.currentPage);
            this.renderPagination();
            this.handleQuery();
        }));
        $(".pagination-previous").on("click", (e => {
            e.preventDefault();
            if (this.currentPage > 1) {
                this.currentPage--;
                utils.setHrefParam("page", this.currentPage);
                this.renderPagination();
                this.handleQuery();
            }
        }));
        $(".pagination-next").on("click", (e => {
            e.preventDefault();
            if (this.currentPage < this.maxPage) {
                this.currentPage++;
                utils.setHrefParam("page", this.currentPage);
                this.renderPagination();
                this.handleQuery();
            }
        }));
    }
    renderPagination() {
        const $paginationList = $(".pagination-list");
        $paginationList.empty();
        let startPage = Math.max(1, this.currentPage - 2), endPage = Math.min(this.maxPage, this.currentPage + 2);
        this.currentPage <= 3 ? endPage = Math.min(6, this.maxPage) : this.currentPage >= this.maxPage - 2 && (startPage = Math.max(this.maxPage - 5, 1));
        if (startPage > 1) {
            $paginationList.append('<li><a class="pagination-link" data-page="1">1</a></li>');
            startPage > 2 && $paginationList.append('<li><span class="pagination-ellipsis">…</span></li>');
        }
        for (let i = startPage; i <= endPage; i++) {
            const activeClass = i === this.currentPage ? " is-current" : "";
            $paginationList.append(`<li><a class="pagination-link${activeClass}" data-page="${i}">${i}</a></li>`);
        }
        if (endPage < this.maxPage) {
            endPage < this.maxPage - 1 && $paginationList.append('<li><span class="pagination-ellipsis">…</span></li>');
            $paginationList.append(`<li><a class="pagination-link" data-page="${this.maxPage}">${this.maxPage}</a></li>`);
        }
    }
    async handleQuery() {
        let loadObj = loading();
        try {
            let pagesToFetch = [];
            pagesToFetch = 1 === this.currentPage ? [ 1, 2 ] : [ 2 * this.currentPage - 1, 2 * this.currentPage ];
            if (this.keyword) {
                pagesToFetch = [ 1 ];
                $(".page-box").hide();
                $(".tool-box").hide();
            }
            const baseUrl = await this.getBaseUrl(), fetchPromises = pagesToFetch.map((page => {
                let url = `${baseUrl}/makers/fc2?sort=${this.sortVal}&page=${page}`;
                this.keyword && (url = `${baseUrl}/search?keyword=${this.keyword}`);
                return gmHttp.get(url);
            })), htmlResults = await Promise.all(fetchPromises);
            let dataList = [];
            for (const html of htmlResults) {
                let $dom = $(html);
                $dom.find("main .grid .card").each(((index, element) => {
                    var _a2, _b, _c;
                    const $item = $(element), imgSrc = $item.find(".card__img").attr("src"), $cardLink = $item.find(".card__link"), link = $cardLink.attr("href"), safeLink = link.startsWith("/ja") ? link.replace("/ja", "") : link, href = baseUrl + (safeLink.startsWith("/") ? safeLink : "/" + safeLink), carNum2 = null == (_b = null == (_a2 = $cardLink.text().trim().split(" — ")) ? void 0 : _a2[0]) ? void 0 : _b.replace("FC2-PPV", "FC2"), title = null == (_c = $cardLink.text().trim().split(" — ")) ? void 0 : _c[1];
                    dataList.push({
                        imgSrc: imgSrc,
                        carNum: carNum2,
                        href: href,
                        title: title
                    });
                }));
                if (!this.maxPage) {
                    let rawMaxPage, lastPageItem = $dom.find(".page-item:not(.disabled)").last();
                    if (lastPageItem.find("a.page-link").length) {
                        let href = lastPageItem.find("a.page-link").attr("href");
                        rawMaxPage = parseInt(href.split("page=")[1]);
                    } else rawMaxPage = parseInt(lastPageItem.find("span.page-link").text());
                    this.maxPage = Math.ceil(rawMaxPage / 2);
                    this.renderPagination();
                }
            }
            if (0 === dataList.length) {
                console.log(dataList);
                show.error("无结果");
                let errorUrl = `${baseUrl}/makers/fc2?sort=${this.sortVal}`;
                this.keyword && (errorUrl = `${baseUrl}/search?keyword=${this.keyword}`);
                console.error("获取数据失败!", errorUrl);
            }
            let movieHtml = this.markDataListHtml(dataList);
            $(".movie-list").html(movieHtml);
            await utils.smoothScrollToTop();
        } catch (e) {
            console.error(e);
        } finally {
            loadObj.close();
        }
    }
    async open123AvFc2Dialog(carNum2, href) {
        let otherHtml = "";
        await storageManager.getSetting("enableLoadOtherSite", YES) === YES && (otherHtml = '<div class="movie-panel-info fc2-movie-panel-info" style="margin-top:20px"><strong>第三方站点: </strong></div>');
        let pageHtml = `\n            <div class="movie-detail-container">\n               \x3c!-- <div class="movie-poster-container">\n                    <iframe class="movie-trailer" frameborder="0" allowfullscreen scrolling="no"></iframe>\n                </div>\n                <div class="right-box">--\x3e\n                    <div class="movie-info-container">\n                        <div class="search-loading">加载中...</div>\n                    </div>\n                    \n                    ${otherHtml}\n                    \n                    <div style="margin: 10px 0">\n                        <a id="filterBtn" class="menu-btn" style="background-color:#de3333"><span>🚫 屏蔽</span></a>\n                        <a id="favoriteBtn" class="menu-btn" style="background-color:#25b1dc"><span>⭐ 收藏</span></a>\n                        <a id="hasDownBtn" class="menu-btn" style="background-color:#7bc73b"><span>📥️ 已下载</span></a>\n                        <a id="hasWatchBtn" class="menu-btn" style="background-color:#d7a80c;"><span>🎬 已观看</span></a>\n                        <a id="waitDownBtn2" class="menu-btn" style="background-color:#e8ab39"><span>⏳ 待下载</span></a>\n                        <a id="noResBtn" class="menu-btn" style="background-color:#7f7f7f"><span>🔎 暂无资源</span></a>\n                        \n                        <a id="search-subtitle-btn" class="menu-btn fr-btn" style="background:linear-gradient(to bottom, #8d5656, rgb(196,159,91))">\n                            <span>字幕 (SubTitleCat)</span>\n                        </a>\n                        <a id="xunLeiSubtitleBtn" class="menu-btn fr-btn" style="background:linear-gradient(to left, #375f7c, #2196F3)">\n                            <span>字幕 (迅雷)</span>\n                        </a>\n                    </div>\n                    <div class="message video-panel" style="margin-top:20px">\n                        <div id="magnets-content" class="magnet-links">\n                        </div>\n                    </div>\n                    <div id="related-content">\n                    </div>\n                    <span id="data-actress" style="display: none"></span>\n               \x3c!-- </div>--\x3e\n            </div>\n        `;
        layer.open({
            type: 1,
            title: carNum2,
            content: pageHtml,
            area: utils.getDefaultArea(),
            skin: "movie-detail-layer",
            scrollbar: !1,
            success: (layero, index) => {
                utils.setupEscClose(index);
                this.loadData(carNum2, href);
                let keyword = carNum2.replace("FC2-", "");
                $("#magnets-content").append(this.getBean("MagnetHubPlugin").createMagnetHub(keyword));
                $("#favoriteBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_FAVORITE,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#filterBtn").on("click", (event => {
                    utils.q(event, `是否屏蔽${carNum2}?`, (async () => {
                        const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                        await storageManager.saveCar({
                            carNum: carNum2,
                            url: href,
                            names: actress,
                            actionType: Status_FILTER,
                            publishTime: publishTime
                        });
                        window.refresh();
                        layer.closeAll();
                        window.location.href.includes("collection_codes?movieId") && utils.closePage();
                    }));
                }));
                $("#hasDownBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_HAS_DOWN,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#hasWatchBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_HAS_WATCH,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#waitDownBtn2").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_WAIT_DOWN,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                $("#noResBtn").on("click", (async event => {
                    const actress = $("#data-actress").text(), publishTime = $("#data-publishTime").text();
                    await storageManager.saveCar({
                        carNum: carNum2,
                        url: href,
                        names: actress,
                        actionType: Status_NO_RES,
                        publishTime: publishTime
                    });
                    window.refresh();
                    layer.closeAll();
                }));
                /* F-11：SubTitleCat 走服务端 search 参数 —— 必须先 encodeURIComponent，且用归一化后的首选形态
           （完整前缀形态优先）。实测 300MIUM-689 服务端返回 120 行但本地过滤 0 命中，
           原因是服务端按「300MIUM-689」模糊匹配到的是别的片；改发首选形态后仍靠本地 jvCarCodeKey 复核。 */
        $("#search-subtitle-btn").on("click", (event => {
            const _t = (typeof jvSearchTerms === "function") ? jvSearchTerms(carNum2) : [];
            const _q = _t.length ? _t[0] : String(carNum2 == null ? "" : carNum2);
            utils.openPage(`https://subtitlecat.com/index.php?search=${encodeURIComponent(_q)}`, carNum2, !1, event);
        }));
                $("#xunLeiSubtitleBtn").on("click", (() => this.getBean("DetailPageButtonPlugin").searchXunLeiSubtitle(carNum2)));
                let tempCarNum = carNum2.replace("FC2-", "");
                this.getBean("OtherSitePlugin").loadOtherSite(tempCarNum, carNum2).then();
            }
        });
    }
    async loadData(carNum2, href) {
        let loadObj = loading();
        try {
            const {id: id, publishDate: publishDate, title: title, moviePoster: moviePoster} = await this.get123AvVideoInfo(href);
            $(".movie-info-container").html(`\n                    <h3 class="movie-title" style="margin-bottom: 10px"><strong class="current-title">${title || "无标题"}</strong></h3>\n                    <div class="movie-meta" style="margin-bottom: 10px">\n                        <span><strong>番号: </strong>${carNum2 || "未知"}</span>\n                        <span><strong>年份: </strong>${publishDate || "未知"}</span>\n                        <span>\n                            <strong>站点: </strong>\n                            <a href="https://fc2ppvdb.com/articles/${carNum2.replace("FC2-", "")}" target="_blank">fc2ppvdb</a>\n                            <a style="margin-left: 5px;" href="https://adult.contents.fc2.com/article/${carNum2.replace("FC2-", "")}/" target="_blank">fc2电子市场</a>\n                        </span>\n                    </div>\n                    <div class="movie-actors" style="margin-bottom: 10px">\n                        <div class="actor-list"><strong>主演: </strong></div>\n                    </div>\n                    <div class="movie-seller" style="margin-bottom: 10px">\n                        <span><strong>販売者: </strong></span>\n                    </div>\n                    <div class="movie-gallery" style="margin-bottom: 10px">\n                        <strong>剧照: </strong>\n                        <div class="image-list"></div>\n                    </div>\n                    \n                    <div id="data-publishTime" style="display: none">${publishDate || ""}</div>\n\n                `);
            this.getImgList(carNum2).then();
            this.getActressInfo(carNum2).then();
            this.getBean("TranslatePlugin").translate(carNum2, !1).then();
        } catch (e) {
            console.error(e);
        } finally {
            loadObj.close();
        }
    }
    handleLongImg(carNum2) {
        utils.loopDetector((() => $(".movie-gallery .image-list").length > 0), (async () => {
            $(".movie-gallery .image-list").prepend(' <a class="tile-item screen-container" style="overflow:hidden;max-height: 150px;max-width:150px; text-align:center;"><div style="margin-top: 50px;color: #000;cursor: auto">正在加载缩略图</div></a> ');
            const imgUrl = await this.getBean("ScreenShotPlugin").getScreenshot(carNum2);
            if (imgUrl) {
                $(".screen-container").html(`<img src="${imgUrl}" alt="" loading="lazy" style="width: 100%;">`);
                $(".screen-container").on("click", (event => {
                    event.stopPropagation();
                    event.preventDefault();
                    showImageViewer(event.currentTarget);
                }));
            }
        }));
    }
    async get123AvVideoInfo(href) {
        const html = await gmHttp.get(href), match = html.match(/v-scope="Movie\({id:\s*(\d+),/), id = match ? match[1] : null, $dom = utils.htmlTo$dom(html);
        return {
            id: id,
            publishDate: $dom.find('span:contains("リリース日:")').next("span").text(),
            title: $dom.find("h1").text().trim(),
            moviePoster: $dom.find("#player").attr("data-poster")
        };
    }
    async getActressInfo(fc2Num) {
        let url = `https://fc2ppvdb.com/articles/${fc2Num.replace("FC2-", "")}`;
        const html = await gmHttp.get(url), $dom = $(html), actressNodeList = $dom.find("div").filter((function() {
            return 0 === $(this).text().trim().indexOf("女優：");
        }));
        if (0 === actressNodeList.length || actressNodeList.length > 1) {
            show.error("解析女优信息失败");
            return;
        }
        const $actress = $(actressNodeList[0]).find("a");
        let actorsHtml = "<strong>主演: </strong>";
        if ($actress.length > 0) {
            let actress = "";
            $actress.each(((index, ele) => {
                let $actor = $(ele), name2 = $actor.text(), actressHref = $actor.attr("href");
                actorsHtml += `<span class="actor-tag"><a href="https://fc2ppvdb.com${actressHref}" target="_blank">${name2}</a></span>`;
                actress += name2 + " ";
            }));
            $("#data-actress").text(actress);
        } else actorsHtml += "<span>暂无演员信息</span>";
        $(".actor-list").html(actorsHtml);
        const sellerNodeList = $dom.find("div").filter((function() {
            return 0 === $(this).text().trim().indexOf("販売者：");
        }));
        if (sellerNodeList.length > 0) {
            const $sellerA = $(sellerNodeList[0]).find("a");
            if ($sellerA.length > 0) {
                const $seller = $($sellerA[0]);
                let name2 = $seller.text(), sellerHref = $seller.attr("href");
                $(".movie-seller").html(`<span><strong>販売者: </strong><a href="https://fc2ppvdb.com${sellerHref}" target="_blank">${name2}</a></span>`);
            }
        }
    }
    async getImgList(fc2Num) {
        let tempCarNum = fc2Num.replace("FC2-", ""), url = `https://adult.contents.fc2.com/article/${fc2Num.replace("FC2-", "")}/`;
        const html = await gmHttp.get(url, null, {
            referer: url
        });
        let imgList = $(html).find(".items_article_SampleImagesArea img").map((function() {
            return $(this).attr("src");
        })).get(), imagesHtml = "";
        Array.isArray(imgList) && imgList.length > 0 ? imagesHtml = imgList.map(((img, index) => `\n                <a href="${img}" data-fancybox="movie-gallery" data-caption="剧照 ${index + 1}">\n                    <img src="${img}" class="movie-image-thumb"  alt=""/>\n                </a>\n            `)).join("") : $(".movie-gallery").html("<h4>剧照: 暂无剧照</h4>");
        $(".image-list").html(imagesHtml);
        this.handleLongImg(tempCarNum);
    }
    async getMovie(id, moviePoster) {
        let url = `${await this.getBaseUrl()}/ajax/v/${id}/videos`, loadObj = loading();
        try {
            let movieList = (await gmHttp.get(url)).result.watch;
            if (movieList.length > 0) {
                movieList.forEach((movieItem => {
                    movieItem.url = movieItem.url + "?poster=" + moviePoster;
                }));
                return movieList;
            }
            return null;
        } catch (e) {
            console.error(e);
        } finally {
            loadObj.close();
        }
    }
    markDataListHtml(movies) {
        let moviesHtml = "";
        movies.forEach((movie => {
            moviesHtml += `\n                <div class="item">\n                    <a href="${movie.href}" class="box" title="${movie.title}">\n                        <div class="cover ">\n                            <img loading="lazy" src="${movie.imgSrc.replace("/s360", "")}" alt="">\n                        </div>\n                        <div class="video-title"><strong>${movie.carNum}</strong> ${movie.title}</div>\n                        <div class="score">\n                        </div>\n                        <div class="meta">\n                        </div>\n                        <div class="tags has-addons">\n                        </div>\n                    </a>\n                </div>\n            `;
        }));
        return moviesHtml;
    }
}

class MagnetHubPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "currentEngine", null);
        __publicField(this, "searchEngines", [ {
            name: "U9A9",
            id: "u9a9",
            url: "https://u9a9.com/?type=2&search={keyword}",
            targetPage: "https://u9a9.com/?type=2&search={keyword}",
            parseHtml: this.parseU3C3
        }, {
            name: "U3C3",
            id: "u3c3",
            url: "https://u3c3.com/?search2=a8lr16lo&search={keyword}",
            targetPage: "https://u3c3.com/?search2=a8lr16lo&search={keyword}",
            parseHtml: this.parseU3C3
        }, {
            name: "Sukebei",
            id: "Sukebei",
            url: "https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}",
            targetPage: "https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}",
            parseHtml: this.parseSukebei
        } ]);
    }
    getName() {
        return "MagnetHubPlugin";
    }
    async initCss() {
        return "\n            <style>\n                .magnet-container {\n                    margin: 20px auto;\n                    width: 100%;\n                    font-family: Arial, sans-serif;\n                }\n                .magnet-tabs {\n                    display: flex;\n                    border-bottom: 1px solid #ddd;\n                    margin-bottom: 15px;\n                    justify-content: space-between;\n                }\n                .magnet-tab {\n                    padding: 5px 12px;\n                    cursor: pointer;\n                    border: 1px solid transparent;\n                    border-bottom: none;\n                    margin-right: 5px;\n                    background: #f5f5f5;\n                    border-radius: 5px 5px 0 0;\n                }\n                .magnet-tab.active {\n                    background: #fff;\n                    border-color: #ddd;\n                    border-bottom: 1px solid #fff;\n                    margin-bottom: -1px;\n                    font-weight: bold;\n                }\n                .magnet-tab:hover:not(.active) {\n                    background: #e9e9e9;\n                }\n                \n                .magnet-results {\n                    min-height: 200px;\n                }\n                .magnet-result {\n                    padding: 15px;\n                    border-bottom: 1px solid #eee;\n                    position: relative; \n                }\n                .magnet-result:hover {\n                    background-color: #f9f9f9;\n                }\n                .magnet-title {\n                    font-weight: bold;\n                    margin-bottom: 5px;\n                    white-space: nowrap;\n                    overflow: hidden; \n                    text-overflow: ellipsis;\n                    padding-right: 80px; \n                }\n                .magnet-info {\n                    display: flex;\n                    justify-content: space-between;\n                    font-size: 12px;\n                    color: #666;\n                    margin-bottom: 5px;\n                }\n                .magnet-loading {\n                    text-align: center;\n                    padding: 20px;\n                }\n                .magnet-error {\n                    color: #f44336;\n                    padding: 10px;\n                }\n                \n                .magnet-copy {\n                    position: absolute;\n                    right: 15px;\n                    top: 12px;\n                }\n                .magnet-hub-btn {\n                    background-color: #f0f0f0;\n                    color: #555;\n                    border: 1px solid #ddd;\n                    padding: 3px 8px;\n                    border-radius: 3px;\n                    cursor: pointer;\n                    font-size: 12px;\n                    transition: all 0.2s;\n                    margin-left: 10px;\n                }\n                .magnet-hub-btn:hover {\n                    background-color: #e0e0e0;\n                    border-color: #ccc;\n                }\n                .magnet-hub-btn.copied {\n                    background-color: #4CAF50;\n                    color: white;\n                    border-color: #4CAF50;\n                }\n            </style>\n        ";
    }
    createMagnetHub(keyword) {
        /* F-11：入口先归一化，再按「完整前缀形态 → 裸形态」给候选。
           原实现只有 keyword.replace("FC2-","")，对 FC2PPV-5008653 是空操作（无 "FC2-" 子串），
           对 300MIUM-1410 也保持完整形态、拿不到裸形态那批种子。 */
        const _terms = (typeof jvSearchTerms === "function") ? jvSearchTerms(keyword) : [];
        if (_terms.length) keyword = _terms[0];
        else keyword = String(keyword == null ? "" : keyword).replace("FC2-", "");
        const $container = $('<div class="magnet-container"></div>'), $tabs = $('<div class="magnet-tabs"></div>'), key = "jhs_magnetHub_selectedEngine", savedEngineId = localStorage.getItem(key);
        let defaultEngineIndex = 0;
        const $tabBox = $('<div style="display: flex;"></div>');
        this.searchEngines.forEach(((engine, index) => {
            const $tab = $(`<div class="magnet-tab" data-engine="${engine.id}">${engine.name}</div>`);
            if (savedEngineId && engine.id === savedEngineId) {
                $tab.addClass("active");
                this.currentEngine = engine;
                defaultEngineIndex = index;
            } else if (0 === index && !savedEngineId) {
                $tab.addClass("active");
                this.currentEngine = engine;
            }
            $tabBox.append($tab);
        }));
        $tabs.append($tabBox);
        $tabs.append(`<a style="margin-right: 20px;margin-top:3px" id="targetBox" href="${this.currentEngine.targetPage.replace("{keyword}", encodeURIComponent(keyword))}" target="_blank">原网页</a>`);
        $container.append($tabs);
        const $resultsContainer = $('<div class="magnet-results"></div>');
        $container.append($resultsContainer);
        $container.on("click", ".magnet-tab", (e => {
            const engineId = $(e.target).data("engine");
            this.currentEngine = this.searchEngines.find((engine => engine.id === engineId));
            $("#targetBox").attr("href", this.currentEngine.targetPage.replace("{keyword}", encodeURIComponent(keyword)));
            localStorage.setItem(key, engineId);
            $container.find(".magnet-tab").removeClass("active");
            $(e.target).addClass("active");
            this.searchEngine($resultsContainer, this.currentEngine, keyword, _terms);
        }));
        this.searchEngine($resultsContainer, this.currentEngine || this.searchEngines[defaultEngineIndex], keyword, _terms);
        return $container;
    }
    searchEngine($container, engine, keyword, terms, ti) {
        /* F-11：按候选形态依次试，命中即停。站点上「完整前缀形态」与「裸形态」是两批不同的种子，
           只发一种必然漏（MediaTool magnet.py:186-218 同样结论）。 */
        const _list = (Array.isArray(terms) && terms.length) ? terms : [ keyword ];
        const _idx = (typeof ti === "number" && ti >= 0) ? ti : 0;
        const term = String(_list[_idx] == null ? "" : _list[_idx]) || String(keyword == null ? "" : keyword);
        $container.html(`<div class="magnet-loading">正在从 ${engine.name} 搜索 "${term}"...</div>`);
        const cacheKey = `${engine.name}_${term}`;
        try { sessionStorage.getItem(cacheKey); } catch (e) { /* 隐私模式下存储不可用，忽略缓存读取失败 */ }
        const url = engine.url.replace("{keyword}", encodeURIComponent(term));
        engine.parseHtml && GM_xmlhttpRequest({
            method: "GET",
            url: url,
            onload: response => {
                try {
                    const results = engine.parseHtml.call(this, response.responseText, term);
                    if (results && results.length > 0) {
                        try { sessionStorage.setItem(cacheKey, JSON.stringify(results)); } catch (e) { /* 隐私模式写入失败，忽略 */ }
                        this.displayResults($container, results, engine.name);
                        return;
                    }
                    if (_idx + 1 < _list.length) {
                        this.searchEngine($container, engine, keyword, _list, _idx + 1);
                        return;
                    }
                    this.displayResults($container, results || [], engine.name);
                } catch (e) {
                    $container.html(`<div class="magnet-error">解析 ${engine.name} 结果失败: ${e.message}</div>`);
                }
            },
            onerror: error => {
                $container.html(`<div class="magnet-error">从 ${engine.name} 获取数据失败: ${error.statusText}</div>`);
            }
        });
        engine.parseJson && engine.parseJson.call(this, $container, engine, term, cacheKey);
    }
    displayResults($container, results, engineName) {
        $container.empty();
        if (0 !== results.length) {
            results.forEach((result => {
                const $result = $(`\n                <div class="magnet-result">\n                    <div class="magnet-title"><a href="${result.magnet}" style="color:${jvMagnetColor()};">${result.title}</a></div>\n                    <div class="magnet-info">\n                        <span>大小: ${result.size || "未知"}</span>\n                        <span>日期: ${result.date || "未知"}</span>\n                    </div>\n                    <div class="magnet-copy">\n                        <button class="magnet-hub-btn copy-btn" data-magnet="${result.magnet}">复制链接</button>\n                        <button class="magnet-hub-btn down-115" data-magnet="${result.magnet}">115离线下载</button>\n                    </div>\n                </div>\n            `);
                $container.append($result);
            }));
            $container.on("click", ".copy-btn", (function() {
                const $btn = $(this), magnet = $btn.data("magnet");
                navigator.clipboard ? navigator.clipboard.writeText(magnet).then((() => {
                    showCopiedFeedback($btn);
                })).catch((err => {
                    fallbackCopy(magnet, $btn);
                })) : fallbackCopy(magnet, $btn);
            }));
            $container.on("click", ".down-115", (async event => {
                const magnet = $(event.currentTarget).data("magnet");
                let loadObj = loading();
                try {
                    await this.getBean("WangPan115TaskPlugin").handleAddTask(magnet);
                } catch (e) {
                    show.error("发生错误:" + e);
                    console.error(e);
                } finally {
                    loadObj.close();
                }
            }));
        } else $container.append('<div class="magnet-error">没有找到相关结果</div>');
        function showCopiedFeedback($btn) {
            const originalText = $btn.text();
            $btn.addClass("copied").text("已复制");
            setTimeout((() => {
                $btn.removeClass("copied").text(originalText);
            }), 2e3);
        }
        function fallbackCopy(text, $btn) {
            const textarea = document.createElement("textarea");
            textarea.value = text;
            textarea.style.position = "fixed";
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand("copy");
                showCopiedFeedback($btn);
            } catch (err) {
                console.error("复制失败:", err);
                alert("复制失败，请手动复制链接");
            }
            document.body.removeChild(textarea);
        }
    }
    // 保留兼容/暂未启用：JHS 基底函数原样保留，当前无调用点，不删除
    parseBTSOW($container, engine, keyword, cacheKey) {
        const _this = this;
        GM_xmlhttpRequest({
            method: "POST",
            url: engine.url,
            headers: {
                "Content-Type": "application/json"
            },
            data: `[{"search":"${keyword}"},50,1]`,
            onload: response => {
                try {
                    const dataList = JSON.parse(response.responseText).data, results = [];
                    for (let i = 0; i < dataList.length; i++) {
                        let item = dataList[i];
                        results.push({
                            title: item.name,
                            magnet: "magnet:?xt=urn:btih:" + item.hash,
                            size: (item.size / 1073741824).toFixed(2) + " GB",
                            date: utils.formatDate(new Date(1e3 * item.lastUpdateTime))
                        });
                    }
                    results.length > 0 && sessionStorage.setItem(cacheKey, JSON.stringify(results));
                    _this.displayResults($container, results, engine.name);
                } catch (e) {
                    $container.html(`<div class="magnet-error">解析 ${engine.name} 结果失败: ${e.message}</div>`);
                }
            },
            onerror: error => {
                $container.html(`<div class="magnet-error">从 ${engine.name} 获取数据失败: ${error.statusText}</div>`);
            }
        });
    }
    parseU3C3(html, keyword) {
        const $dom = utils.htmlTo$dom(html), results = [];
        $dom.find(".torrent-list tbody tr").each(((i, el) => {
            const $el = $(el);
            if ($el.text().includes("置顶")) return;
            const title = $el.find("td:nth-child(2) a").attr("title") || $el.find("td:nth-child(2) a").text().trim();
            if (!title.toLowerCase().includes(keyword.toLowerCase())) return;
            const magnet = $el.find("td:nth-child(3) a[href^='magnet:']").attr("href"), size = $el.find("td:nth-child(4)").text().trim(), date = $el.find("td:nth-child(5)").text().trim();
            magnet && results.push({
                title: title,
                magnet: magnet,
                size: size,
                date: date
            });
        }));
        return results;
    }
    parseSukebei(html, keyword) {
        const $dom = utils.htmlTo$dom(html), results = [];
        $dom.find(".torrent-list tbody tr").each(((i, el) => {
            const $el = $(el);
            if ($el.text().includes("置顶")) return;
            const title = $el.find("td:nth-child(2) a").attr("title") || $el.find("td:nth-child(2) a").text().trim();
            if (!title.toLowerCase().includes(keyword.toLowerCase())) return;
            const magnet = $el.find("td:nth-child(3) a[href^='magnet:']").attr("href"), size = $el.find("td:nth-child(4)").text().trim(), date = $el.find("td:nth-child(5)").text().trim();
            magnet && results.push({
                title: title,
                magnet: magnet,
                size: size,
                date: date
            });
        }));
        return results;
    }
}

class ScreenShotPlugin extends BasePlugin {
    getName() {
        return "ScreenShotPlugin";
    }
    async handle() {
        this.loadScreenShot().then();
    }
    async loadScreenShot() {
        if (!isDetailPage) return;
        if ("yes" !== await storageManager.getSetting("enableLoadScreenShot", "yes")) return;
        let carNum2 = this.getPageInfo().carNum;
        isJavDb && $(".preview-images .tile-item").first().before(' <a class="tile-item screen-container" style="overflow:hidden;max-height: 215px;text-align:center;"><div style="margin-top: 50px;color: #000;cursor: auto">正在加载缩略图</div></a> ');
        isJavBus && $("#sample-waterfall .sample-box:first").after(' <a class="sample-box screen-container" style="overflow:hidden; height: 110px; text-align:center;"><div style="margin-top: 30px;color: #000;cursor: auto">正在加载缩略图</div></a> ');
        try {
            const imgUrl = await this.getScreenshot(carNum2);
            this.addImg("缩略图", imgUrl);
            clog.log("加载缩略图:", imgUrl);
        } catch (e) {
            this.showErrorFallback(carNum2, e);
        }
    }
    async getScreenshot(carNum2) {
        const cacheData = localStorage.getItem("jhs_screenShot") ? JSON.parse(localStorage.getItem("jhs_screenShot")) : {};
        if (cacheData[carNum2]) {
            clog.debug("缓存中存在缩略图:", carNum2, cacheData[carNum2]);
            return cacheData[carNum2];
        }
        let imgUrl;
        try {
            imgUrl = await Promise.any([ this.getJavStoreScreenShot(carNum2) ]);
        } catch (e) {
            clog.error("获取缩略图资源失败:", imgUrl, e);
            throw e;
        }
        if (!imgUrl) {
            this.showErrorFallback(carNum2, null);
            return null;
        }
        const httpsIndex = imgUrl.indexOf("https://");
        -1 !== httpsIndex && (imgUrl = imgUrl.substring(httpsIndex));
        cacheData[carNum2] = imgUrl;
        clog.log("缩略图获取成功:", imgUrl);
        localStorage.setItem("jhs_screenShot", JSON.stringify(cacheData));
        return imgUrl;
    }
    async getJavStoreScreenShot(carNum2) {
        let url = `https://javstore.net/search?q=${carNum2.toLowerCase().replace("fc2-", "")}`;
        clog.log("正在解析缩略图:", url);
        let html = await gmHttp.get(url);
        const $dom = utils.htmlTo$dom(html), tempCarNum = carNum2.toLowerCase().replace(/fc2-(ppv-)?/g, "").replace(/-/g, "");
        let detailPageUrl = null;
        const $itemList = $dom.find("main .grid a");
        for (let i = 0; i < $itemList.length; i++) {
            const href = $($itemList[i]).attr("href") || "";
            if (href.toLowerCase().replace(/fc2-(ppv-)?/g, "").replaceAll("-", "").includes(tempCarNum)) {
                detailPageUrl = new URL(href, "https://javstore.net").href;
                break;
            }
        }
        if (!detailPageUrl) {
            clog.error("JavStore, 查询番号失败:", url);
            return null;
        }
        let detailPageHtml = await gmHttp.get(detailPageUrl);
        const $detailPageDom = utils.htmlTo$dom(detailPageHtml);
        let imgUrl = $detailPageDom.find("a:contains('CLICK HERE')").attr("href") || $detailPageDom.find("img[src*='_s.jpg']").attr("src");
        if (!imgUrl) {
            clog.error("JavStore, 解析预览图失败:", url);
            return null;
        }
        return imgUrl.replace(".th", "");
    }
    addImg(title, imgUrl) {
        if (imgUrl) {
            isJavDb && $(".screen-container").html(`<img src="${imgUrl}" alt="${title}" loading="lazy" style="width: 100%;">`);
            isJavBus && $(".screen-container").html(`<div class="photo-frame"><img src="${imgUrl}" style="height: inherit;width: 100%;" title="${title}" alt="${title}"></div>`);
            $(".screen-container").on("click", (event => {
                event.stopPropagation();
                event.preventDefault();
                showImageViewer(event.currentTarget);
            }));
        }
    }
    showErrorFallback(carNum2, error) {
        var _a2;
        console.error("获取缩略图失败:", null == (_a2 = null == error ? void 0 : error.message) ? void 0 : _a2.substring(0, 100));
        let differentCss = isJavBus ? "margin-top: 30px" : "margin-top: 50px";
        $(".screen-container").html(`<div style="${differentCss}; cursor:auto;color:#000;">获取缩略图失败</div><br/><a href='#' class='retry-link'>点击重试</a> 或 <a class="check-link" href='https://javstore.net/search?q=${carNum2}' target='_blank'>前往确认</a>`).off("click", ".retry-link").off("click", ".check-link").on("click", ".retry-link", (async e => {
            e.stopPropagation();
            e.preventDefault();
            $(".screen-container").html(`<div style="${differentCss};cursor:auto;color:#000;">正在重新加载...</div>`);
            try {
                const imgUrl = await this.getScreenshot(carNum2);
                this.addImg("缩略图", imgUrl);
            } catch (err) {
                this.showErrorFallback(carNum2, err);
            }
        })).on("click", ".check-link", (async e => {
            e.stopPropagation();
            e.preventDefault();
            window.open(`https://javstore.net/search?q=${carNum2}`, "_blank");
        }));
    }
}

const getDownPathList = async () => {
    const res = await gmHttp.get("https://webapi.115.com/offine/downpath");
    return "object" == typeof res ? res.data : null;
}, searchFiles = async (search_value, offset = 0, limit = 30) => {
    const url = `https://webapi.115.com/files/search?search_value=${encodeURIComponent(search_value)}&offset=${offset}&limit=${limit}`;
    return await gmHttp.get(url);
};

class WangPan115TaskPlugin extends BasePlugin {
    getName() {
        return "WangPan115TaskPlugin";
    }
    async handle() {
        $(".buttons button[data-clipboard-text*='magnet:']").each(((i, el) => {
            $(el).parent().append($("<button>").text("115离线下载").addClass("button is-info is-small").click((async event => {
                event.stopPropagation();
                event.preventDefault();
                let loadObj = loading();
                try {
                    await this.handleAddTask($(el).attr("data-clipboard-text"));
                } catch (e) {
                    show.error("发生错误:" + e);
                    console.error(e);
                } finally {
                    loadObj.close();
                }
            })));
        }));
        isJavBus && isDetailPage && utils.loopDetector((() => $("#magnet-table td a").length > 0), (() => {
            this.bus115Down();
        }));
    }
    async bus115Down() {
        $("#magnet-table tr").each(((i, row) => {
            const magnetLink = $(row).find("td:nth-child(1) a").attr("href");
            if (magnetLink && magnetLink.includes("magnet:")) {
                const actionCell = $("<td>").addClass("action-cell");
                $("<button>").text("115离线下载").addClass("button is-info is-small").click((async event => {
                    event.stopPropagation();
                    event.preventDefault();
                    let loadObj = loading();
                    try {
                        await this.handleAddTask(magnetLink);
                    } catch (e) {
                        show.error("发生错误:" + e);
                        console.error(e);
                    } finally {
                        loadObj.close();
                    }
                })).appendTo(actionCell);
                $(row).append(actionCell);
            }
        }));
        $("#magnet-table tbody").length > 0 && $("#magnet-table tbody tr").append($("<td>").text("操作"));
    }
    async getSavePathId(nyName) {
        let dirName = await storageManager.getSetting("savePath115", "");
        dirName = (dirName == null ? "" : String(dirName)).trim();
        if (!dirName) return "";
        nyName && (dirName = dirName.replaceAll("{ny}", nyName));
        dirName = dirName.replaceAll("{date}", utils.formatDate(new Date));
        const existId = await (async () => {
            try {
                const res = await searchFiles(dirName);
                const arr = res && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
                for (let i = 0; i < arr.length; i++) {
                    const it = arr[i];
                    if (!it || it.n !== dirName) continue;
                    const id = it.cid || it.fid || it.file_id;
                    if (id) return String(id);
                }
            } catch (e) {
                console.warn("115 目录查询失败: ", e);
            }
            return "";
        })();
        if (existId) return existId;
        try {
            const created = await (async (cname, pid = 0) => {
                const data = {
                    pid: pid,
                    cname: cname
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/files/add", data);
            })(dirName);
            const newId = created && (created.cid || created.file_id);
            return newId ? String(newId) : "";
        } catch (e) {
            console.warn("115 目录创建失败: ", e);
            return "";
        }
    }
    async handleAddTask(magnetLink, savePath) {
        const singInfo = await (async () => {
            const res = await gmHttp.get("https://115.com/?ct=offline&ac=space&_=" + (new Date).getTime());
            return "object" == typeof res ? res : null;
        })();
        if (!singInfo) {
            show.error("未登录115网盘", {
                close: !0,
                duration: -1,
                callback: async () => {
                    window.open("https://115.com");
                }
            });
            return;
        }
        const wpPathId = (savePath != null && String(savePath).trim() !== "") ? String(savePath).trim() : await this.getSavePathId();
        const sign = singInfo.sign, time = singInfo.time, userId = await this.getUserId(), result = await (async (magnet, uid, sign, time, wp_path_id = "") => {
            const data = {
                url: encodeURIComponent(magnet),
                wp_path_id: wp_path_id,
                uid: uid,
                sign: sign,
                time: time
            };
            return await gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=add_task_url", data);
        })(magnetLink, userId, sign, time, wpPathId);
        console.log("离线下载返回值:", result);
        let infoHash = result.info_hash, fileId = await this.getFileId(userId, sign, time, infoHash), openUrl = "https://115.com/?tab=offline&mode=wangpan";
        fileId && (openUrl = `https://115.com/?cid=${fileId}&offset=0&mode=wangpan`);
        let title = "添加成功, 是否前往查看?";
        !1 === result.state && (title = result.error_msg + " 是否前往查看?");
        utils.q(null, title, (async () => {
            let fileId2 = await this.getFileId(userId, sign, time, infoHash);
            fileId2 && (openUrl = `https://115.com/?cid=${fileId2}&offset=0&mode=wangpan`);
            window.open(openUrl);
        }));
    }
    async getUserId() {
        let downPathList = await getDownPathList();
        if (downPathList && downPathList.length > 0) return downPathList[0].id;
        {
            show.info("没有默认离线目录, 正在创建中...");
            const dirId = (await (async (dirName, pid = 0) => {
                const data = {
                    pid: pid,
                    cname: dirName
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/files/add", data);
            })("云下载")).file_id;
            await (async dirId => {
                const data = {
                    file_id: dirId
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/offine/downpath", data);
            })(dirId);
            show.info("创建完成, 开始执行离线下载");
            downPathList = await getDownPathList();
            if (downPathList && downPathList.length > 0) return downPathList[0].id;
            throw new Error("获取115用户Id失败");
        }
    }
    async getFileId(userId, sign, time, infoHash) {
        const taskList = await (async (uid, sign, time) => {
            const data = {
                page: 1,
                uid: uid,
                sign: sign,
                time: time
            };
            return (await gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=task_lists", data)).tasks;
        })(userId, sign, time);
        console.log("云离线列表:", taskList);
        let fileId = null;
        for (let i = 0; i < taskList.length; i++) {
            let task = taskList[i];
            if (task.info_hash === infoHash) {
                fileId = task.file_id;
                break;
            }
        }
        return fileId;
    }
}

const _WangPan115MatchPlugin = class _WangPan115MatchPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "loginStatus", _WangPan115MatchPlugin.LoginStatus.UNCHECKED);
    }
    getName() {
        return "WangPan115MatchPlugin";
    }
    async initCss() {
        return "\n            <style>\n                [class^='jhs-match-'] {\n                    padding: 1px 2px;\n                    margin-left: 0;\n                    margin-right: 5px;\n                }\n                \n                .jhs-match-detail {\n                    display: inline-block;\n                    width: 50%;\n                    z-index: 1000;\n                    background: #fff;\n                    border: 1px solid #ddd;\n                    border-radius: 4px;\n                    padding: 10px;\n                    overflow-y: auto;\n                }\n                .jhs-match-detail.isListPage{\n                    position: absolute;\n                    box-shadow: 0 2px 10px rgba(0,0,0,0.2);\n                }\n                .jhs-match-detail table {\n                    width: 100%;\n                    border-collapse: collapse;\n                }\n                .jhs-match-detail th, .jhs-match-detail td {\n                    padding: 4px 8px;\n                    border: 1px solid #eee;\n                    text-align: left;\n                }\n                .jhs-match-detail th {\n                    background-color: #f5f5f5;\n                }\n                .jhs-match-detail tr:hover {\n                    background-color: #f9f9f9;\n                }\n            </style>\n        ";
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
    async matchDetailPage(matchList) {
        if (!isDetailPage) return;
        if (await storageManager.getSetting("enable115Match", NO) === NO) return;
        const $detail = $('\n            <div class="jhs-match-detail jhs-115-match-detail" id="115-match-table">\n                <table>\n                    <thead>\n                        <tr style="text-align: center">\n                            <th colspan="4">115匹配</th>\n                        </tr>\n                        <tr>\n                            <th>名称</th>\n                            <th>大小</th>\n                            <th>时间</th>\n                            <th>播放</th>\n                        </tr>\n                    </thead>\n                    <tbody>\n                    </tbody>\n                </table>\n            </div>\n        '), $tbody = $detail.find("tbody");
        try {
            const carNum2 = this.getPageInfo().carNum;
            matchList || (matchList = await this.searchFiles(carNum2));
            await this.checkLoginStatus();
            if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) $tbody.append(`<tr><td colspan="4">\n                     <a class='jhs-match-no-login-btn a-info'\n                        data-keyword="${carNum2}"\n                        title="未登录115网盘">未登录</a>\n                 </td></tr>`); else if (matchList.length > 0) {
                const rowsHtml = matchList.map((match => `\n                <tr>\n                    <td>${match.name}</td>\n                    <td>${this.formatSize(match.size)}</td>\n                    <td>${match.createTime}</td>\n                    <td>\n                        <a href="https://115vod.com/?pickcode=${match.videoId}&share_id=0"\n                           target="_blank"\n                           class="a-success"\n                           title="播放">播放</a>\n                    </td>\n                </tr>\n            `)).join("");
                $tbody.append(rowsHtml);
            } else $tbody.append(`<tr><td colspan="4">\n                     <a class='jhs-match-detail-error-btn a-info'\n                        data-keyword="${carNum2}"\n                        title="未匹配,点击重试">未匹配</a>\n                 </td></tr>`);
        } catch (error) {
            $tbody.append(`<tr><td colspan="4">\n                 <a class="a-danger jhs-match-detail-error-btn" title="${error.message || "加载失败"}">加载失败，请重试</a>\n             </td></tr>`);
            console.error("加载文件列表时发生错误:", error);
        }
        if (isJavDb) if ($("#all-match-box").length) $("#all-match-box").append($detail); else {
            $("#tabs-container").before("<div style='display: flex' id='all-match-box'></div>");
            $("#all-match-box").append($detail);
        } else $("#mag-submit-show").before($detail);
    }
    async matchMovieList(movieListElement) {
        if (await storageManager.getSetting("enable115Match", NO) !== NO) {
            await this.checkLoginStatus();
            await this.processMovieElements(movieListElement);
        } else $(".video-title [class^='jhs-match-']").remove();
    }
    showMatchDetail(buttonElement) {
        const $el = $(buttonElement), matchData = $el.attr("data-match");
        $(".jhs-match-detail").remove();
        const matches = this.parseMatchData(matchData);
        if (0 === matches.length) return;
        if (1 === matches.length) {
            const pickcode = matches[0].videoId;
            window.open(`https://115vod.com/?pickcode=${pickcode}&share_id=0`, "_blank");
            return;
        }
        const $detail = this.createMatchDetailElement(matches);
        this.positionDetailElement($detail, $el);
        this.addOutsideClickHandler($detail);
        $detail.on("click", (e => {
            e.stopPropagation();
        }));
    }
    parseMatchData(matchData) {
        try {
            return JSON.parse(matchData) || [];
        } catch (e) {
            console.error("解析匹配数据失败:", e);
            return [];
        }
    }
    createMatchDetailElement(matches) {
        const $detail = $(`\n            <div class="jhs-match-detail isListPage">\n                <table>\n                    <thead>\n                        <tr>\n                            <th>名称</th>\n                            <th>大小</th>\n                            <th>时间</th>\n                            <th>播放</th>\n                        </tr>\n                    </thead>\n                    <tbody>\n                        ${matches.map((match => `\n                            <tr>\n                                <td>${match.name}</td>\n                                <td>${this.formatSize(match.size)}</td>\n                                <td>${match.createTime}</td>\n                                <td>\n                                    <a href="https://115vod.com/?pickcode=${match.videoId}&share_id=0" \n                                       target="_blank" \n                                       class="a-success"\n                                       title="播放">播放</a>\n                                </td>\n                            </tr>\n                        `)).join("")}\n                    </tbody>\n                </table>\n            </div>\n        `);
        $("body").append($detail);
        return $detail;
    }
    positionDetailElement($detail, $trigger) {
        const offset = $trigger.offset();
        $detail.css({
            top: offset.top - $detail.outerHeight() + 20,
            left: offset.left
        });
    }
    addOutsideClickHandler($detail) {
        setTimeout((() => {
            $(document).on("click.jhs-match-detail", (e => {
                if (!$detail.is(e.target) && 0 === $detail.has(e.target).length) {
                    $detail.remove();
                    $(document).off("click.jhs-match-detail");
                }
            }));
        }), 100);
    }
    async retryMatch(buttonElement) {
        const $el = $(buttonElement), $box2 = $el.closest(".movie-box, .item"), carNum2 = $el.attr("data-keyword");
        $el.replaceWith("<a class='jhs-match-btn' title=\"匹配中...\">匹配中...</a>");
        try {
            const matchList = await this.searchFiles(carNum2);
            this.updateMatchStatus($box2, carNum2, matchList);
        } catch (error) {
            console.error(`重新匹配失败 [${carNum2}]:`, error);
            this.showMatchError($box2, carNum2, error);
        }
    }
    updateMatchStatus($box2, carNum2, matchList) {
        matchList.length > 0 ? $box2.find(".jhs-match-btn").replaceWith(`<a class='jhs-match-btn a-success' \n                   data-keyword="${carNum2}"\n                   data-match='${JSON.stringify(matchList)}'\n                   title="点击查看匹配详情">匹配${matchList.length}个</a>`) : $box2.find(".jhs-match-btn").replaceWith(`<a class='jhs-match-error-btn a-info' data-keyword="${carNum2}" \n                  title="点击重新尝试匹配">未匹配</a>`);
    }
    async handleLoginRedirect() {
        window.open("https://115.com");
    }
    async searchFiles(carNum2) {
        var _a2;
        let searchKeyword = carNum2.toLowerCase().replace("fc2-", "");
        return (null == (_a2 = (await searchFiles(searchKeyword)).data) ? void 0 : _a2.map((data => ({
            folderId: data.fid,
            videoId: data.pc,
            name: data.n,
            createTime: utils.formatDate(new Date(1e3 * data.te)),
            size: data.s,
            isVideo: [ ".mp4", ".avi", ".mov", ".mkv", ".flv", ".wmv" ].some((ext => {
                var _a3;
                return null == (_a3 = data.n) ? void 0 : _a3.toLowerCase().endsWith(ext);
            }))
        }))).filter((x => x.folderId && x.isVideo && x.name.toLowerCase().includes(searchKeyword)))) || [];
    }
    showMatchError($box2, carNum2, error) {
        $box2.find(".jhs-match-btn").replaceWith(`<a class='jhs-match-error-btn' data-keyword="${carNum2}" \n              title="匹配失败，点击重试">匹配失败</a>`);
        show.error(`${carNum2} 匹配失败: ${error.message || "网络错误"}`);
    }
    async checkLoginStatus() {
        var _a2;
        if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.UNCHECKED) try {
            const testResult = await searchFiles("test");
            this.loginStatus = (null == (_a2 = testResult.error) ? void 0 : _a2.includes("登录")) ? _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT : _WangPan115MatchPlugin.LoginStatus.LOGGED_IN;
        } catch {
            this.loginStatus = _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT;
        }
    }
    async processMovieElements(movieListElement) {
        const promises = Array.from(movieListElement).filter((ele => !utils.isHidden(ele))).filter((ele => !(isJavBus && $(ele).find(".avatar-box").length > 0))).map((ele => this.processSingleMovieElement(ele)));
        await Promise.all(promises);
    }
    async processSingleMovieElement(element) {
        const $box2 = $(element), {carNum: carNum2} = this.getBoxCarInfo($box2);
        if (!($box2.find("[class^='jhs-match-']").length > 0)) if (this.loginStatus !== _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) try {
            const matchList = await this.searchFiles(carNum2);
            this.addTag($box2, carNum2, matchList);
        } catch (error) {
            console.error(`搜索失败 [${carNum2}]:`, error);
            this.addTag($box2, carNum2, []);
        } else this.addTag($box2, carNum2, []);
    }
    addTag($box2, carNum2, matchList) {
        if (!($box2.find("[class^='jhs-match-']").length > 0)) if (this.loginStatus === _WangPan115MatchPlugin.LoginStatus.LOGGED_OUT) $box2.find(".video-title").prepend(`<a class='jhs-match-no-login-btn a-info' \n                   data-keyword="${carNum2}" \n                   title="未登录115网盘">未登录</a>`); else if (matchList.length > 0) {
            const title = 1 === matchList.length ? "点击直接播放" : `点击查看${matchList.length}个匹配结果`;
            $box2.find(".video-title").prepend(`<a class='jhs-match-btn a-success' \n                       data-keyword="${carNum2}"\n                       data-match='${JSON.stringify(matchList)}'\n                       title="${title}">匹配${matchList.length}个</a>`);
        } else $box2.find(".video-title").prepend(`<a class='jhs-match-error-btn a-info' \n                   data-keyword="${carNum2}" \n                   title="未匹配,点击重试">未匹配</a>`);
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

class FavoriteActressesPlugin extends BasePlugin {
    getName() {
        return "FavoriteActressesPlugin";
    }
    async handle() {
        this.bindEvent();
        await this.highlightActress();
        this.replaceActressAvatar();
    }
    async highlightActress() {
        if (!isDetailPage) return;
        if (await storageManager.getSetting("enableFavoriteActresses", YES) !== YES) return;
        const favoriteActressesInfoList = await storageManager.getFavoriteActressList();
        if (!favoriteActressesInfoList || 0 === favoriteActressesInfoList.length) return;
        const favoriteStarIdSet = new Set;
        favoriteActressesInfoList.forEach((actress => {
            actress.starId && favoriteStarIdSet.add(String(actress.starId).trim());
        }));
        0 !== favoriteStarIdSet.size && $(".actor-female").each(((index, element) => {
            const $element = $(element), href = $element.attr("href");
            let elementStarId = null;
            if (href) {
                const parts = (href.endsWith("/") ? href.slice(0, -1) : href).split("/"), lastPart = parts[parts.length - 1];
                lastPart && (elementStarId = lastPart.trim());
            }
            let isFavorite = !1;
            elementStarId && (isFavorite = favoriteStarIdSet.has(elementStarId));
            if (isFavorite) {
                $element.addClass("highlighted");
                $element.attr("title", "高亮已收藏演员, 可在设置-基础配置中关闭");
            }
        }));
    }
    async removeActorFromStorage(actorId) {
        await storageManager.removeFavoriteActress(actorId) && clog.log("移除演员成功");
    }
    bindEvent() {
        const listIdRegex = /\/actors\/(\w+)\/(collect|uncollect)/;
        $(document).on("confirm:complete", 'a[href*="/actors/"][href*="/uncollect"]', (async event => {
            const [userConfirmed] = event.detail;
            if (!userConfirmed) return;
            const match = $(event.currentTarget).attr("href").match(listIdRegex), actorId = match ? match[1] : null;
            actorId && await this.removeActorFromStorage(actorId);
        }));
        $("#button-collect-actor").click((async event => {
            const match = $("#button-collect-actor").attr("href").match(listIdRegex), actorId = match ? match[1] : null;
            let nameList = [], $actor = $(".actor-section-name");
            $actor.length && $actor.text().trim().split(",").forEach((name2 => {
                nameList.push(name2.trim());
            }));
            let $sectionMeta = $(".section-meta:not(:contains('影片'))");
            $sectionMeta.length && $sectionMeta.text().trim().split(",").forEach((name2 => {
                nameList.push(name2.trim());
            }));
            if (!nameList) {
                clog.error("获取演员名称失败");
                return;
            }
            const actorName = nameList[0];
            if (!actorId) {
                clog.error("无法获取演员ID进行收藏操作。");
                return;
            }
            const avatar = ($(".avatar").first().css("background-image") || "").replace(/^url\(["']?|["']?\)$/g, ""), actressInfo = {
                starId: actorId,
                name: actorName,
                allName: nameList,
                avatar: avatar
            };
            1 === await storageManager.addFavoriteActressList([ actressInfo ]) ? clog.log(`收藏演员成功: ${actorName} (ID: ${actorId})`) : clog.log(`收藏演员失败: ${actorName} (ID: ${actorId})`);
        }));
        $("#button-uncollect-actor").click((async event => {
            const match = $("#button-uncollect-actor").attr("href").match(listIdRegex), actorId = match ? match[1] : null;
            actorId ? await this.removeActorFromStorage(actorId) : clog.error("无法获取演员ID进行取消收藏操作。");
        }));
    }
    async replaceActressAvatar() {
        const actressId = this.getActressId();
        if (!actressId) return;
        const actress = (await storageManager.getFavoriteActressList()).find((item => item.starId === actressId));
        if (actress && actress.avatar) {
            const newAvatarUrl = `url('${actress.avatar}')`;
            let $avatarElement = $(".avatar").first();
            if (0 === $avatarElement.length) {
                const newAvatarHtml = '<div class="column actor-avatar"> <div class="image"> <span class="avatar"></span> </div> </div>';
                $(".section-columns").prepend(newAvatarHtml);
                $avatarElement = $(".avatar").first();
            }
            if (0 === $avatarElement.length) return;
            if ($avatarElement.css("background-image").trim().toLowerCase() !== newAvatarUrl.trim().toLowerCase()) {
                $avatarElement.css("background-image", newAvatarUrl);
                $avatarElement.css("background-size", "cover");
                $avatarElement.css("background-position", "top center");
                $avatarElement.css("background-repeat", "no-repeat");
            }
        }
    }
}

class BusImgPlugin extends BasePlugin {
    getName() {
        return "BusImgPlugin";
    }
    handle() {}
    async getVisibleImageItems(itemSelector, imgSelector) {
        let itemList = [];
        const allItems = document.querySelectorAll(itemSelector);
        for (const item of allItems) {
            if (!utils.isHidden(item)) {
                const imgElement = item.querySelector(imgSelector);
                if (!(imgElement instanceof HTMLImageElement)) continue;
                imgElement.style.removeProperty("height");
                let imageHeight = imgElement.offsetHeight;
                imageHeight > 0 && itemList.push({
                    element: item,
                    imgElement: imgElement,
                    height: imageHeight
                });
            }
        }
        return itemList;
    }
    async logImageHeightsByRow() {
        if (await storageManager.getSetting("enableVerticalModel", NO) === YES) return;
        const itemSelector = this.getSelector().itemSelector, containerColumns = await storageManager.getSetting("containerColumns", 5), itemList = await this.getVisibleImageItems(itemSelector, "img");
        if (0 === itemList.length) return;
        const groupedItems = [];
        for (let i = 0; i < itemList.length; i++) {
            const rowIndex = Math.floor(i / containerColumns);
            groupedItems[rowIndex] || (groupedItems[rowIndex] = []);
            groupedItems[rowIndex].push(itemList[i]);
        }
        groupedItems.forEach(((row, rowIndex) => {
            const originalHeights = row.map((item => item.height));
            if (originalHeights.length < 2) return;
            const minHeight = Math.min(...originalHeights), maxHeight = Math.max(...originalHeights);
            let targetHeight = 0;
            if (maxHeight - minHeight > 50) {
                targetHeight = minHeight;
                row.forEach((item => {
                    if (item.height !== targetHeight) {
                        const heightValue = `${targetHeight}px`;
                        item.imgElement.style.setProperty("height", heightValue, "important");
                    }
                }));
            }
        }));
    }
}

class TranslatePlugin extends BasePlugin {
    getName() {
        return "TranslatePlugin";
    }
    async initCss() {
        return "\n            <style> \n                .translated-title {\n                    margin-top: 8px; \n                    padding: 12px; \n                    border-radius: 5px; \n                    border-left: 4px solid rgb(76, 175, 80);\n                    background: linear-gradient(135deg, rgb(255, 255, 255) 0%, rgb(245, 245, 245) 100%); \n                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08);\n                    font-size: 20px;\n                }\n            </style>\n        ";
    }
    handle() {
        isDetailPage && this.translate();
    }
    async translate(carNum2, showCarNum = !0) {
        if (await storageManager.getSetting("translateTitle", YES) !== YES) return;
        isJavBus && (showCarNum = !1);
        let $titleElement = $(".origin-title");
        $titleElement.length || ($titleElement = $(".current-title"));
        $titleElement.length || ($titleElement = $("h3"));
        if (!$titleElement.length) return;
        const originalText = $titleElement.text().trim();
        if (!originalText) {
            show.error("获取标题失败, 无法进行翻译");
            return;
        }
        $titleElement.after('<div class="translated-title">翻译中...</div>');
        const $loadingElement = $titleElement.next(".translated-title");
        carNum2 || (carNum2 = this.getPageInfo().carNum);
        const cache = localStorage.getItem("jhs_translate") ? JSON.parse(localStorage.getItem("jhs_translate")) : {};
        cache[carNum2] ? $loadingElement.html(showCarNum ? carNum2 + "&nbsp;&nbsp;&nbsp;" + cache[carNum2] : cache[carNum2]) : translateText(originalText, "ja", "zh-CN").then((translatedText => {
            $loadingElement.html(showCarNum ? carNum2 + "&nbsp;&nbsp;&nbsp;" + translatedText : translatedText);
        })).catch((error => {
            console.error("翻译失败:", error);
            $loadingElement.replaceWith(`<div class="translated-title" style="color: red;">翻译失败: ${error.message}</div>`);
        }));
    }
}

class TaskPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "singleTaskKey", "checkNewActressActorFilterCar");
        __publicField(this, "taskConfig", null);
        __publicField(this, "storageQueue", new AsyncQueue);
        __publicField(this, "lastCheckFavoriteActressTimeKey", "jhs_time_checkFavoriteActress");
        __publicField(this, "lastCheckBlacklistTimeKey", "jhs_time_checkBlacklist");
        __publicField(this, "lastCheckNewVideoTimeKey", "jhs_time_checkNewVideo");
    }
    getName() {
        return "TaskPlugin";
    }
    async limitConcurrency(taskParamList, checkConcurrencyCount, checkRequestSleep, taskFn) {
        this.showIsRun();
        const activePromises = [], totalItems = taskParamList.length;
        let processedCount = 0;
        for (const taskParam of taskParamList) {
            const p = taskFn(taskParam).finally((() => {
                activePromises.splice(activePromises.indexOf(p), 1);
            }));
            activePromises.push(p);
            processedCount++;
            if (activePromises.length >= checkConcurrencyCount) {
                const remainingToStart = totalItems - processedCount;
                clog.debug(`剩余任务数: <span style="color: #f40">${remainingToStart}</span>`);
                await Promise.race(activePromises);
                await utils.sleep(checkRequestSleep);
            }
        }
        await Promise.all(activePromises);
    }
    isUnnecessaryCheck(lastCheckTimeStr, checkIntervalTime) {
        if (!checkIntervalTime) throw new Error("未传入checkIntervalTime");
        checkIntervalTime = parseInt(checkIntervalTime);
        return utils.getHourDifference(new Date(lastCheckTimeStr), new Date) < checkIntervalTime;
    }
    handle() {
        this.doTask().then();
    }
    showIsRun() {
        show.info("正在执行检测任务中, 请勿关闭当前窗口", {
            duration: 3e3
        });
    }
    async doTask() {
        if (isListPage) {
            await this.loadConfig();
            this.javDbUrl = await this.getBean("OtherSitePlugin").getJavDbUrl();
            return navigator.locks.request(this.singleTaskKey, {
                ifAvailable: !0
            }, (async lock => {
                if (lock) {
                    if (isListPage) {
                        this.taskConfig.enableCheckBlacklist === YES ? await this.checkBlacklist() : clog.warn("自动检测屏蔽黑名单-禁用");
                        if (!isJavBus) {
                            if (this.taskConfig.enableCheckFavoriteActress === YES) {
                                const lastCheckFavoriteActressTimeStr = localStorage.getItem(this.lastCheckFavoriteActressTimeKey), checkFavoriteActress_IntervalTime = this.taskConfig.checkFavoriteActress_IntervalTime, isUnCheck = lastCheckFavoriteActressTimeStr && this.isUnnecessaryCheck(lastCheckFavoriteActressTimeStr, checkFavoriteActress_IntervalTime), isLogin = $('a[href*="/users/profile"]').length > 0;
                                isUnCheck && clog.debug(`检测同步演员, 上次检测时间: ${lastCheckFavoriteActressTimeStr} 检测间隔时间: ${checkFavoriteActress_IntervalTime}小时 未到时间`);
                                !isUnCheck && isLogin && await this.checkFavoriteActress();
                            } else clog.warn("自动同步已收藏的演员-禁用");
                            this.taskConfig.enableCheckNewVideo === YES ? await this.checkNewVideo() : clog.warn("自动检测已收藏演员的最新作品-禁用");
                        }
                    }
                } else clog.debug("争夺任务锁失败, 跳过执行");
            })).catch((error => {
                console.error("锁任务出现错误:", error);
                clog.error("锁任务出现错误:", error);
            })).finally((() => {
                setTimeout((() => {
                    this.doTask();
                }), 3e5);
            }));
        }
    }
    async loadConfig() {
        const settingObj = await storageManager.getSetting();
        this.taskConfig = {
            checkConcurrencyCount: settingObj.checkConcurrencyCount ? Number(settingObj.checkConcurrencyCount) : 2,
            checkRequestSleep: settingObj.checkRequestSleep ? Number(settingObj.checkRequestSleep) : 100,
            enableCheckBlacklist: settingObj.enableCheckBlacklist || YES,
            checkBlacklist_intervalTime: settingObj.checkBlacklist_intervalTime ? Number(settingObj.checkBlacklist_intervalTime) : 12,
            checkBlacklist_ruleTime: settingObj.checkBlacklist_ruleTime ? Number(settingObj.checkBlacklist_ruleTime) : 8760,
            enableCheckFavoriteActress: settingObj.enableCheckFavoriteActress || YES,
            checkFavoriteActress_IntervalTime: settingObj.checkFavoriteActress_IntervalTime ? Number(settingObj.checkFavoriteActress_IntervalTime) : 24,
            enableCheckNewVideo: settingObj.enableCheckNewVideo || YES,
            checkNewVideo_intervalTime: settingObj.checkNewVideo_intervalTime ? Number(settingObj.checkNewVideo_intervalTime) : 12,
            checkNewVideo_ruleTime: settingObj.checkNewVideo_ruleTime ? Number(settingObj.checkNewVideo_ruleTime) : 8760
        };
    }
    async checkBlacklist(isManual) {
        let blacklist = await storageManager.getBlacklist();
        if (0 === blacklist.length) return;
        blacklist = blacklist.sort(((a, b) => a.createTime < b.createTime ? 1 : a.createTime > b.createTime ? -1 : 0));
        const checkConcurrencyCount = this.taskConfig.checkConcurrencyCount, checkRequestSleep = this.taskConfig.checkRequestSleep, checkBlacklist_intervalTime = this.taskConfig.checkBlacklist_intervalTime, checkBlacklist_ruleTime = this.taskConfig.checkBlacklist_ruleTime, lastCheckBlacklistTimeStr = localStorage.getItem(this.lastCheckBlacklistTimeKey);
        if (!isManual && lastCheckBlacklistTimeStr && this.isUnnecessaryCheck(lastCheckBlacklistTimeStr, checkBlacklist_intervalTime)) {
            clog.debug(`检测黑名单, 上次检测时间: ${lastCheckBlacklistTimeStr} 检测间隔时间: ${checkBlacklist_intervalTime}小时 未到时间`);
            return;
        }
        const taskParamList = [], msgList = [];
        for (const blacklistItem of blacklist) {
            let name2 = blacklistItem.name, checkTime = blacklistItem.checkTime, lastPublishTime = blacklistItem.lastPublishTime, url = blacklistItem.url;
            if (new URL(window.location.href).hostname === new URL(url).hostname) {
                if (isManual || !checkTime || !this.isUnnecessaryCheck(checkTime, checkBlacklist_intervalTime)) if (!lastPublishTime || 0 === checkBlacklist_ruleTime || this.isUnnecessaryCheck(lastPublishTime, checkBlacklist_ruleTime)) taskParamList.push(blacklistItem); else {
                    let msg = `检测黑名单: ${name2} ${lastPublishTime} 停更超过${checkBlacklist_ruleTime / 24 / 365}年,跳过检测`;
                    msgList.push(msg);
                    $("#checkBlacklistMsg").text(msg);
                }
            } else clog.log("黑名单地址非同域名,跳过", url);
        }
        if (0 === taskParamList.length) return;
        msgList.forEach((msg => {
            clog.log(msg);
        }));
        clog.log(`<span style='color: #f40'>检测屏蔽黑名单, 总任务数: ${taskParamList.length}, 并发限制:${checkConcurrencyCount}, 请求间隔时间:${checkRequestSleep}ms</span>`);
        const blacklistPlugin = this.getBean("BlacklistPlugin");
        await this.limitConcurrency(taskParamList, checkConcurrencyCount, checkRequestSleep, (async task => {
            let {starId: starId, name: name2, url: url} = task;
            try {
                clog.log("正在检屏黑名单演员:", name2, url);
                $("#checkBlacklistMsg").text(`正在检屏黑名单演员: ${name2} ${url}`);
                const html = await gmHttp.get(url), $dom = utils.htmlTo$dom(html);
                this.storageQueue.addTask((async () => {
                    let {lastPublishTime: lastPublishTime} = await blacklistPlugin.parseAndSaveFilterInfo($dom, name2, starId);
                    await storageManager.updateBlacklistItem({
                        starId: starId,
                        name: name2,
                        checkTime: utils.getNowStr(),
                        lastPublishTime: lastPublishTime
                    });
                }));
            } catch (e) {
                $("#checkBlacklistMsg").text(`检测屏蔽演员信息, 发生错误: ${url}`);
                clog.error("检测屏蔽演员信息, 发生错误:", url, e);
                show.error("检测屏蔽演员信息, 发生错误:" + e, "bottom", "right");
            }
        }));
        await this.storageQueue.waitAllFinished();
        const updateLastCheckBlacklistTimeStr = utils.getNowStr();
        localStorage.setItem(this.lastCheckBlacklistTimeKey, updateLastCheckBlacklistTimeStr);
        clog.log('<span style="color: #f40">-------- END 检测屏蔽黑名单 END --------</span>');
        $("#checkBlacklistMsg").text("检测屏蔽黑名单, 结束");
        this.getBean("BlacklistPlugin").resetBtnTip().then();
    }
    async checkFavoriteActress() {
        const checkUrl = `${this.javDbUrl}/users/collection_actors`, actorInfoList = [];
        await this.scrapeActorInfo(checkUrl, actorInfoList);
        clog.log("所有演员信息已收集, 总计数量:", actorInfoList.length);
        $("#checkNewVideoMsg").text("同步完成");
        if (actorInfoList.length > 0) {
            await storageManager.addFavoriteActressList(actorInfoList);
            this.getBean("NewVideoPlugin").resetBtnTip().then();
        }
        localStorage.setItem(this.lastCheckFavoriteActressTimeKey, utils.getNowStr());
    }
    async scrapeActorInfo(currentUrl, actorInfoList) {
        clog.log(`正在抓取页面: ${currentUrl}`);
        $("#checkNewVideoMsg").text(`正在解析已收藏的演员: ${currentUrl}`);
        try {
            const html = await gmHttp.get(currentUrl), $dom = utils.htmlTo$dom(html);
            $dom.find("#actors .actor-box a").each(((i, element) => {
                const $a = $(element), title = $a.attr("title"), href = $a.attr("href");
                if (title && href) {
                    const allName = title.split(",").map((name3 => name3.trim())).filter((name3 => name3.length > 0)), name2 = allName[0] || "", segments = new URL(href, this.javDbUrl).pathname.split("/").filter((s => s.length > 0));
                    let starId = "";
                    segments.length > 0 && (starId = segments[segments.length - 1]);
                    let actressType = "censored";
                    const avatar = $a.find("img").attr("src"), $infoSpan = $a.find(".info");
                    $infoSpan.length && $infoSpan.text().trim().includes("無碼") && (actressType = "uncensored");
                    actorInfoList.push({
                        starId: starId,
                        name: name2,
                        allName: allName,
                        avatar: avatar,
                        actressType: actressType,
                        lastCheckTime: null,
                        lastUpdateTime: null
                    });
                }
            }));
            const nextRelativeUrl = $dom.find(".pagination-next").attr("href");
            if (nextRelativeUrl) {
                const nextAbsoluteUrl = new URL(nextRelativeUrl, this.javDbUrl).href;
                await this.scrapeActorInfo(nextAbsoluteUrl, actorInfoList);
            }
        } catch (error) {
            clog.error(`抓取 ${currentUrl} 时发生错误:`, error);
        }
    }
    async checkNewVideo(isManual) {
        const dataActressInfoList = await storageManager.getFavoriteActressList(), actressInfoList = utils.genericSort(dataActressInfoList, [ {
            key: item => {
                var _a2;
                return (null == (_a2 = item.newVideoList) ? void 0 : _a2.length) ?? 0;
            },
            order: "desc"
        }, {
            key: "lastPublishTime",
            order: "desc"
        } ]), checkConcurrencyCount = this.taskConfig.checkConcurrencyCount, checkRequestSleep = this.taskConfig.checkRequestSleep, checkNewVideo_intervalTime = this.taskConfig.checkNewVideo_intervalTime, checkNewVideo_ruleTime = this.taskConfig.checkNewVideo_ruleTime, lastCheckNewVideoTimeStr = localStorage.getItem(this.lastCheckNewVideoTimeKey);
        if (!isManual && lastCheckNewVideoTimeStr && this.isUnnecessaryCheck(lastCheckNewVideoTimeStr, checkNewVideo_intervalTime)) {
            clog.debug(`检测新作品, 上次检测时间: ${lastCheckNewVideoTimeStr} 检测间隔时间: ${checkNewVideo_intervalTime}小时 未到时间`);
            return;
        }
        const taskParamList = [], msgList = [];
        for (const actress of actressInfoList) {
            const {lastCheckTime: lastCheckTime, lastPublishTime: lastPublishTime, name: name2} = actress;
            !isManual && lastCheckTime && this.isUnnecessaryCheck(lastCheckTime, checkNewVideo_intervalTime) || (!lastPublishTime || 0 === checkNewVideo_ruleTime || this.isUnnecessaryCheck(lastPublishTime, checkNewVideo_ruleTime) ? taskParamList.push(actress) : msgList.push(`检测新作品: ${name2} ${lastPublishTime} 停更超过${checkNewVideo_ruleTime / 24 / 365}年,跳过检测`));
        }
        if (0 === taskParamList.length) return;
        msgList.forEach((msg => {
            clog.log(msg);
        }));
        clog.log(`<span style='color: #f40'>检测最新作品, 总任务数: ${taskParamList.length}, 并发限制:${checkConcurrencyCount}, 请求间隔时间:${checkRequestSleep}ms</span>`);
        const filterKeywordList = await storageManager.getTitleFilterKeyword(), filterActorActressCarList = await storageManager.getBlacklistCarList(), filterActorActressCarNumList = new Set(filterActorActressCarList.map((car => car.carNum)));
        await this.limitConcurrency(taskParamList, checkConcurrencyCount, checkRequestSleep, (async task => {
            const {lastCheckTime: lastCheckTime, name: name2, starId: starId} = task;
            let url = `${this.javDbUrl}/actors/${starId}?t=d`;
            try {
                clog.log("正在检测最新作品, 演员:", name2, url);
                $("#checkNewVideoMsg").text(`正在检测最新作品, 演员: ${name2}`);
                const html = await gmHttp.get(url), $dom = utils.htmlTo$dom(html);
                this.storageQueue.addTask((async () => {
                    await this.parsePage($dom, starId, name2, filterKeywordList, filterActorActressCarNumList);
                }));
            } catch (e) {
                clog.error("检测屏蔽演员信息, 发生错误:", url, e);
                console.error("检测屏蔽演员信息, 发生错误:", url, e);
                show.error("检测屏蔽演员信息, 发生错误:" + e, "bottom", "right");
            }
        }));
        await this.storageQueue.waitAllFinished();
        localStorage.setItem(this.lastCheckNewVideoTimeKey, utils.getNowStr());
        clog.log('<span style="color: #f40">检测最新作品---结束</span>');
        $("#checkNewVideoMsg").text("检测完毕");
        const newVideoPlugin = this.getBean("NewVideoPlugin");
        newVideoPlugin.loadData();
        newVideoPlugin.resetBtnTip().then();
    }
    async parsePage($dom, starId, name2, filterKeywordList, filterActorActressCarNumList) {
        let movieList, nextPageLink, tempIsJavBus = !1, selectorType = "javdb";
        if ($dom.text().includes("javbus")) {
            tempIsJavBus = !0;
            selectorType = "javbus";
        }
        tempIsJavBus && $dom.find(".avatar-box").length > 0 && $dom.find(".avatar-box").parent().remove();
        movieList = $dom.find(this.getSelector(selectorType).requestDomItemSelector);
        nextPageLink = $dom.find(this.getSelector(selectorType).nextPageSelector).attr("href");
        if (nextPageLink && 0 === movieList.length) {
            clog.error("新作品检测-解析列表失败");
            show.error("新作品检测-解析列表失败");
            throw new Error("新作品检测-解析列表失败");
        }
        let carNumList = [], lastPublishTime = null;
        for (const element of movieList) {
            const $item = $(element), {carNum: carNum2, url: url, title: title, publishTime: publishTime} = this.getBoxCarInfo($item);
            if (!carNum2) continue;
            if (!filterKeywordList.find((kw => title.includes(kw) || carNum2.startsWith(kw))) && !filterActorActressCarNumList.has(carNum2)) {
                lastPublishTime || (lastPublishTime = publishTime);
                carNumList.push(carNum2);
            }
        }
        const carList = await storageManager.getCarList(), storageCarNumList = new Set(carList.map((car => car.carNum))), nonExistingCarNumList = carNumList.filter((carNum2 => !storageCarNumList.has(carNum2)));
        nonExistingCarNumList.length > 0 && clog.log(`<span style='color: #f40'>检测出新作品, ${name2}, 共${nonExistingCarNumList.length}部</span>`);
        await storageManager.updateFavoriteActress({
            starId: starId,
            lastCheckTime: utils.getNowStr(),
            newVideoList: nonExistingCarNumList,
            lastPublishTime: lastPublishTime
        });
    }
    async checkOneNewVideo(actress) {
        const filterKeywordList = await storageManager.getTitleFilterKeyword(), filterActorActressCarList = await storageManager.getBlacklistCarList(), filterActorActressCarNumList = new Set(filterActorActressCarList.map((car => car.carNum))), {lastCheckTime: lastCheckTime, name: name2, starId: starId} = actress;
        let url = `${this.javDbUrl}/actors/${starId}?t=d`;
        const $checkNewVideoMsg = $("#checkNewVideoMsg");
        try {
            clog.log("正在检测最新作品, 演员:", name2, url);
            $checkNewVideoMsg.text(`正在检测最新作品, 演员: ${name2}`);
            const html = await gmHttp.get(url), $dom = utils.htmlTo$dom(html);
            await this.parsePage($dom, starId, name2, filterKeywordList, filterActorActressCarNumList);
            clog.log('<span style="color: #f40">检测最新作品---结束</span>');
            $checkNewVideoMsg.text("检测完毕");
            this.getBean("NewVideoPlugin").loadData();
        } catch (e) {
            clog.error("检测屏蔽演员信息, 发生错误:", url, e);
            show.error("检测屏蔽演员信息, 发生错误:" + e, "bottom", "right");
            $checkNewVideoMsg.text(`检测屏蔽演员信息, 发生错误: ${url}`);
        }
    }
}

const CDN_SOURCES = [ {
    name: "jsDelivr (全球CDN)",
    json: "https://cdn.jsdelivr.net/gh/gfriends/gfriends/Filetree.json",
    base: "https://cdn.jsdelivr.net/gh/gfriends/gfriends/Content/"
}, {
    name: "GitHub Raw (备用)",
    json: "https://raw.githubusercontent.com/gfriends/gfriends/master/Filetree.json",
    base: "https://raw.githubusercontent.com/gfriends/gfriends/master/Content/"
} ];

let currentCdnIndex = parseInt(localStorage.getItem("jhs_img_cdn_index") || "0", 10);

(currentCdnIndex >= CDN_SOURCES.length || currentCdnIndex < 0) && (currentCdnIndex = 0);

let G_FRIENDS_JSON_URL = CDN_SOURCES[currentCdnIndex].json, CDN_BASE_URL = CDN_SOURCES[currentCdnIndex].base;

const STORE_NAME = "filetreeStore", dbHelper = {
    db: null,
    async open() {
        return this.db ? this.db : new Promise(((resolve, reject) => {
            const request = indexedDB.open("GfriendsAvatarDB", 1);
            request.onupgradeneeded = event => {
                this.db = event.target.result;
                this.db.objectStoreNames.contains(STORE_NAME) || this.db.createObjectStore(STORE_NAME);
            };
            request.onsuccess = event => {
                this.db = event.target.result;
                resolve(this.db);
            };
            request.onerror = event => {
                console.error("IndexedDB open error:", event.target.errorCode);
                reject(new Error("Failed to open IndexedDB"));
            };
        }));
    },
    async get(key) {
        await this.open();
        return new Promise((resolve => {
            const request = this.db.transaction([ STORE_NAME ], "readonly").objectStore(STORE_NAME).get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        }));
    },
    async set(key, value) {
        await this.open();
        return new Promise(((resolve, reject) => {
            const request = this.db.transaction([ STORE_NAME ], "readwrite").objectStore(STORE_NAME).put(value, key);
            request.onsuccess = () => resolve();
            request.onerror = event => {
                console.error("IndexedDB set error:", event.target.errorCode);
                reject(new Error("Failed to write to IndexedDB"));
            };
        }));
    }
};

let G_FRIENDS_DATA_CACHE = null, G_FRIENDS_AVATAR_MAP = null;

function buildAvatarMap(rawData) {
    if (!rawData || !rawData.Content) return null;
    const map = {}, contentData = rawData.Content;
    for (const companyName in contentData) {
        const encodedCompany = encodeURIComponent(companyName);
        for (const fileName in contentData[companyName]) {
            let cleanNamePart = fileName.replace(/\.jpg$/i, "").split("-")[0];
            cleanNamePart.startsWith("AI-Fix-") && (cleanNamePart = cleanNamePart.substring(7));
            const actorNameKey = cleanNamePart.toLowerCase().trim();
            if (actorNameKey.length > 0) {
                const actualResourcePath = contentData[companyName][fileName], queryIndex = actualResourcePath.indexOf("?");
                let encodedFileNamePart, queryString = "";
                if (queryIndex > -1) {
                    encodedFileNamePart = encodeURIComponent(actualResourcePath.substring(0, queryIndex));
                    queryString = actualResourcePath.substring(queryIndex);
                } else encodedFileNamePart = encodeURIComponent(actualResourcePath);
                const fullUrl = `${CDN_BASE_URL}${encodedCompany}/${encodedFileNamePart}${queryString}`;
                map[actorNameKey] || (map[actorNameKey] = []);
                map[actorNameKey].includes(fullUrl) || map[actorNameKey].push(fullUrl);
            }
        }
    }
    return map;
}

async function searchActorAvatars(searchNames) {
    let loadObj = loading();
    try {
        await async function() {
            if (G_FRIENDS_DATA_CACHE && G_FRIENDS_AVATAR_MAP) return G_FRIENDS_DATA_CACHE;
            let cachedData = null;
            try {
                cachedData = await dbHelper.get("filetree_data");
            } catch (e) {
                console.error("读取 IndexedDB 失败:", e);
            }
            if (cachedData && cachedData.Content) {
                G_FRIENDS_DATA_CACHE = cachedData;
                G_FRIENDS_AVATAR_MAP = buildAvatarMap(cachedData);
                if (G_FRIENDS_AVATAR_MAP) return G_FRIENDS_DATA_CACHE;
            }
            show.info("正在载入头像数据源...");
            const response = await fetch(G_FRIENDS_JSON_URL);
            if (!response.ok) throw new Error(`请求头像源失败: ${response.status}`);
            const data = await response.json();
            if (data && data.Content) {
                G_FRIENDS_DATA_CACHE = data;
                G_FRIENDS_AVATAR_MAP = buildAvatarMap(data);
                try {
                    await dbHelper.set("filetree_data", data);
                    clog.debug("载入头像数据源并写入缓存成功!");
                } catch (e) {
                    clog.error(e);
                    show.error("头像数据源写入缓存失败，可能磁盘已满或其他权限问题。");
                }
                return G_FRIENDS_DATA_CACHE;
            }
            console.log(data);
            throw new Error("解析头像数据源失败");
        }();
    } catch (e) {
        show.error(e);
        return [];
    } finally {
        loadObj.close();
    }
    if (!G_FRIENDS_AVATAR_MAP) return [];
    const foundLinks = new Set, searchKeys = searchNames.map((name2 => name2.toLowerCase().trim())).filter((n => n.length > 0));
    if (0 === searchKeys.length) return [];
    for (const searchKey of searchKeys) {
        const links = G_FRIENDS_AVATAR_MAP[searchKey];
        links && links.forEach((link => foundLinks.add(link)));
    }
    return Array.from(foundLinks);
}

class NewVideoPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "currentPage", 1);
        __publicField(this, "pageSize", 30);
    }
    getName() {
        return "NewVideoPlugin";
    }
    async initCss() {
        return "\n            <style>\n                #actress-card-container {\n                    display: grid;\n                    grid-template-columns: repeat(auto-fill, minmax(243px, 1fr)); /* 响应式3-5列 */\n                    gap: 20px;\n                    padding-bottom: 20px;\n                    padding-right: 10px;\n                    background: #f9f9f9;\n                    border-radius: 5px;\n                    overflow-y: auto;\n                }\n                .actress-card {\n                    background: #fff;\n                    border: 1px solid #e0e0e0;\n                    border-radius: 8px;\n                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08);\n                    padding: 15px;\n                    text-align: center;\n                    display: flex;\n                    flex-direction: column;\n                    justify-content: space-between;\n                    position: relative;\n                    overflow: hidden;\n                }\n                .actress-card:hover {\n                    box-shadow: 0 8px 15px rgba(0, 0, 0, 0.15);\n                }\n                .actress-card-name {\n                    font-size: 1.2em;\n                    font-weight: bold;\n                    color: #007bff;\n                    margin-top: 10px;\n                }\n                .actress-card-allname {\n                    font-size: 0.9em;\n                    color: #999;\n                    margin-top: 5px;\n                    height: 30px; /* 保证高度一致性 */\n                    overflow: hidden;\n                    white-space: nowrap;      /* 防止文字换行 */\n                    text-overflow: ellipsis;  /* 当文本溢出时，显示省略号 */\n                }\n                .actress-card-avatar {\n                    width: 100px;\n                    height: 100px;\n                    border-radius: 50%;\n                    object-fit: contain;\n                    margin: 0 auto;\n                    border: 4px solid #f0f0f0;\n                    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);\n                }\n                \n                .card-tag {\n                    position: absolute;\n                    top: 15px; /* 调整标签距离顶部的距离 */\n                    right: -50px; /* 调整标签距离右侧的距离，负值让它移到外面一点 */\n                    \n                    width: 150px; /* 标签的宽度，影响斜角长度 */\n                    padding: 5px 0; /* 上下内边距 */\n                    text-align: center;\n                    \n                    background-color: #ff4757; /* 标签颜色 */\n                    color: white; /* 文字颜色 */\n                    font-size: 14px;\n                    font-weight: bold;\n                    z-index: 10; /* 确保标签在其他内容之上 */\n                \n                    /* 3. 核心：旋转标签，使其倾斜 */\n                    transform: rotate(45deg); /* 45度斜角 */\n                    \n                    /* 可选：添加一些阴影或边框效果 */\n                    box-shadow: 0 0 10px rgba(0, 0, 0, 0.3);\n                }\n                \n                .card-new-count-tag {\n                    position: absolute;\n                    top: 5px;\n                    text-align: center;\n                    font-size: 14px;\n                    font-weight: bold;\n                    z-index: 10;\n                }\n                \n                #actress-pagination {\n                    padding-top: 10px;\n                    text-align: center;\n                    border-top: 1px solid #ddd;\n                }\n                @media (max-width: 600px) {\n                    .page-number-btn {\n                        display: none !important;\n                    }\n                }\n                \n                \n                .card-btn {\n                    width: 44px;\n                    height: 44px;\n                    border-radius: 50%;\n                    display: flex;\n                    justify-content: center;\n                    align-items: center;\n                    text-decoration: none;\n                    border: none;\n                    cursor: pointer;\n                    background: linear-gradient(145deg, #e0e0e0 0%, #f7f7f7 100%);\n                    box-shadow: 8px 8px 16px rgba(0, 0, 0, 0.08),\n                                -8px -8px 16px rgba(255, 255, 255, 1.0);\n                    transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);\n                }\n                \n                .card-btn svg,\n                .card-btn svg path {\n                    transition: fill 0.3s ease;\n                }\n                \n                .card-btn:hover {\n                    box-shadow: inset 5px 5px 10px rgba(0, 0, 0, 0.1),\n                                inset -5px -5px 10px rgba(255, 255, 255, 0.9);\n                    transform: scale(0.97);\n                    background: #e0e0e0;\n                }\n                \n                .btn-check-actress svg path {\n                    fill: #4CAF50;\n                }\n                .btn-check-actress:hover svg path {\n                    fill: #388E3C;\n                }\n                \n                .btn-edit-actress svg path {\n                    fill: #FFC107;\n                }\n                .btn-edit-actress:hover svg path {\n                    fill: #FFB300;\n                }\n                \n                .btn-delete-actress svg path {\n                    fill: #F44336;\n                }\n                .btn-delete-actress:hover svg path {\n                    fill: #D32F2F;\n                }\n            </style>\n        ";
    }
    async showNewVideoCount() {
        const totalNewVideoCount = (await storageManager.getFavoriteActressList()).reduce(((accumulator, actress) => {
            var _a2;
            return accumulator + ((null == (_a2 = actress.newVideoList) ? void 0 : _a2.length) ?? 0);
        }), 0);
        $("#newVideoCount").text(`${totalNewVideoCount}`);
    }
    async resetBtnTip() {
        const taskPlugin = this.getBean("TaskPlugin"), settingObj = await storageManager.getSetting(), lastCheckTimeStr = localStorage.getItem(taskPlugin.lastCheckFavoriteActressTimeKey) || "无", checkFavoriteActress_IntervalTime = settingObj.checkFavoriteActress_IntervalTime, lastCheckNewVideoTimeStr = localStorage.getItem(taskPlugin.lastCheckNewVideoTimeKey) || "无", checkNewVideo_intervalTime = settingObj.checkNewVideo_intervalTime;
        $("#checkFavoriteActress").attr("data-tip", `上次同步时间: ${lastCheckTimeStr}; 检测间隔时间: ${checkFavoriteActress_IntervalTime}小时`);
        $("#checkNewVideo").attr("data-tip", `上次检测时间: ${lastCheckNewVideoTimeStr}; 检测间隔时间: ${checkNewVideo_intervalTime}小时`);
    }
    async openDialog() {
        const taskPlugin = this.getBean("TaskPlugin"), settingObj = await storageManager.getSetting(), lastCheckTimeStr = localStorage.getItem(taskPlugin.lastCheckFavoriteActressTimeKey) || "无", checkFavoriteActress_IntervalTime = settingObj.checkFavoriteActress_IntervalTime, lastCheckNewVideoTimeStr = localStorage.getItem(taskPlugin.lastCheckNewVideoTimeKey) || "无", checkNewVideo_intervalTime = settingObj.checkNewVideo_intervalTime;
        let html = `\n            <div class="newVideoToolBox" style="display: flex; flex-direction: column; height: 100%; overflow: hidden; padding:10px">\n                <div style="margin-bottom: 15px;display: flex; justify-content: space-between;">\n                    <div>\n                        <a class="a-danger" id="checkFavoriteActress" data-tip="上次同步时间: ${lastCheckTimeStr}; 检测间隔时间: ${checkFavoriteActress_IntervalTime}小时">${this.actressSvg} &nbsp;&nbsp; 手动同步演员</a>\n                        <a class="a-warning" id="checkNewVideo" data-tip="上次检测时间: ${lastCheckNewVideoTimeStr}; 检测间隔时间: ${checkNewVideo_intervalTime}小时">${this.newSvg} &nbsp;&nbsp; 手动检测最新作品</a>\n                        <a class="a-info" id="toSetting">${this.settingSvg} &nbsp;&nbsp; 配置</a>\n                        <span id="checkNewVideoMsg"></span>\n                    </div>\n                    <div style="display: flex; align-items: flex-start;">\n                        <select id="paramActressType" style="text-align: center; height: 100%; min-width: 150px; border: 1px solid #ddd; margin-right: 10px">\n                            <option value="all" selected>所有</option>\n                            <option value="uncensored">无码</option>\n                            <option value="censored">有码</option>\n                            <option value="">未知</option>\n                        </select>\n                        \n                        <a class="a-normal" id="reLoad">${this.refreshSvg} &nbsp;&nbsp; 刷新</a>\n                    </div>\n\n                </div>\n                <div id="actress-card-container" class="jhs-scrollbar"></div>\n                <div id="actress-pagination"></div>\n            </div>\n        `;
        layer.open({
            type: 1,
            title: '<span style="padding: 0 10px;" data-tip="数据来源: 女优页面首页,含磁链分类">新作品检测 ❓</span>',
            content: html,
            scrollbar: !1,
            area: utils.getResponsiveArea([ "80%", "90%" ]),
            anim: -1,
            success: async (layero, index) => {
                this.loadData();
                this.bindClick();
                utils.setupEscClose(index);
            }
        });
    }
    bindClick() {
        const taskPlugin = this.getBean("TaskPlugin");
        $("#reLoad").on("click", (event => {
            this.loadData();
            $("#checkNewVideoMsg").text("");
        }));
        $("#toSetting").on("click", (event => {
            this.getBean("SettingPlugin").openSettingDialog("task-panel", (() => {
                $("#setting-checkFavoriteActress").css({
                    border: "1px solid #f40"
                });
                $("#setting-checkNewVideo").css({
                    border: "1px solid #f40"
                });
            }));
        }));
        $("#checkFavoriteActress").on("click", (event => {
            utils.q({
                clientX: event.clientX,
                clientY: event.clientY + 20
            }, "是否手动同步演员?", (() => {
                navigator.locks.request(taskPlugin.singleTaskKey, {
                    ifAvailable: !0
                }, (async lock => {
                    if (!lock) {
                        show.error("当前有定时任务在后台执行中, 无法发起手动任务");
                        return;
                    }
                    if ($('a[href*="/users/profile"]').length > 0) {
                        await taskPlugin.checkFavoriteActress();
                        this.loadData();
                    } else show.error("未登录JavDb, 同步失败");
                })).catch((error => {
                    console.error("锁任务出现错误:", error);
                    clog.error("锁任务出现错误:", error);
                }));
            }));
        }));
        $("#checkNewVideo").on("click", (event => {
            utils.q({
                clientX: event.clientX,
                clientY: event.clientY + 20
            }, "是否手动检测最新作品?", (() => {
                navigator.locks.request(taskPlugin.singleTaskKey, {
                    ifAvailable: !0
                }, (async lock => {
                    lock ? await taskPlugin.checkNewVideo(!0) : show.error("当前有定时任务在后台执行中, 无法发起手动任务");
                })).catch((error => {
                    console.error("锁任务出现错误:", error);
                    clog.error("锁任务出现错误:", error);
                }));
            }));
        }));
        $("#paramActressType").on("change", (event => {
            this.loadData();
        }));
    }
    loadData() {
        this.currentPage = 1;
        this.renderActressCards().then();
    }
    async renderActressCards() {
        const $actressCardContainer = $("#actress-card-container");
        if (!$actressCardContainer.length) return;
        let favoriteActressesList = await storageManager.getFavoriteActressList();
        const paramActressType = $("#paramActressType").val();
        "all" !== paramActressType && (favoriteActressesList = favoriteActressesList.filter((actress => actress.actressType === paramActressType)));
        const fullActressList = utils.genericSort(favoriteActressesList, [ {
            key: item => {
                var _a2;
                return (null == (_a2 = item.newVideoList) ? void 0 : _a2.length) ?? 0;
            },
            order: "desc"
        }, {
            key: "lastPublishTime",
            order: "desc"
        } ]), totalCount = fullActressList.length, totalPages = Math.ceil(totalCount / this.pageSize), startIndex = (this.currentPage - 1) * this.pageSize, endIndex = startIndex + this.pageSize, pagedData = fullActressList.slice(startIndex, endIndex), javDbUrl = await this.getBean("OtherSitePlugin").getJavDbUrl(), taskPlugin = this.getBean("TaskPlugin"), checkNewVideo_ruleTime = await storageManager.getSetting("checkNewVideo_ruleTime") || 8760, cardsHtml = pagedData.map((data => {
            var _a2, _b, _c;
            const allNamesStr = Array.isArray(data.allName) ? data.allName.join("，") : "";
            Array.isArray(data.newVideoList) && data.newVideoList.join("，");
            const detailLink = `${javDbUrl}/actors/${data.starId}?t=d`;
            let isUnCheck = !1;
            data.lastPublishTime && (isUnCheck = !taskPlugin.isUnnecessaryCheck(data.lastPublishTime, checkNewVideo_ruleTime));
            let actressTypeText = "未知", actressTypeBgc = "#9E9E9E";
            if ("uncensored" === data.actressType) {
                actressTypeText = "无码";
                actressTypeBgc = "#4CAF50";
            } else if ("censored" === data.actressType) {
                actressTypeText = "有码";
                actressTypeBgc = "#FF9800";
            }
            let cardUnnecessaryBtnCss = "";
            isUnCheck && (cardUnnecessaryBtnCss = "background: linear-gradient(145deg, #e0e0e0 0%, #cabdbd 100%);box-shadow: none");
            return `\n                <div class="actress-card" data-starId="${data.starId}" style="${isUnCheck ? "background: #d4cece;" : ""} min-height: 370px;">\n                    <a href="${detailLink}" target="_blank" style="text-decoration: none; color: inherit; display: block; flex-grow: 1;">\n                        <img src="${data.avatar || "https://c0.jdbstatic.com/images/actor_unknow.jpg"}" alt="${allNamesStr}" class="actress-card-avatar">\n                    </a>\n\n                    <div>\n                        <a href="${detailLink}" target="_blank" style="text-decoration: none; color: inherit; display: block; flex-grow: 1;">\n                            <div class="actress-card-name">${data.name}</div>\n                        </a>\n                        <div class="actress-card-allname" title="${allNamesStr}">${allNamesStr}</div>\n                    </div>\n                    \n                    <div style="font-size: 0.8em; margin-top: 5px;">\n                         <span>上次检测: ${data.lastCheckTime || ""}</span>\n                    </div>\n                    <div style="font-size: 0.8em; margin-top: 5px;">\n                         <span>最后发行作品: ${data.lastPublishTime || ""}</span>\n                    </div>\n\n                    <div style="font-size: 0.7em; color: #cc4444; margin-top: 5px; min-height: 18px">\n                         <span>${isUnCheck ? "停更" + checkNewVideo_ruleTime / 24 / 365 + "年以上, 下轮任务不再进行检测" : ""}</span>\n                    </div>\n                    \n                    <div style="font-size: 0.8em; margin-top: 5px; color: #3765c5; min-height: 10px">\n                         <span>${data.remark || ""}</span>\n                    </div>\n                    \n                    <div style="margin-top: 10px;display: flex; justify-content:center; gap: 10px;">\n                        <a title="编辑" class="card-btn btn-edit-actress" style="${cardUnnecessaryBtnCss}" data-starId="${data.starId}">${this.editSvg}</a>\n                        <a title="取消收藏" class="card-btn btn-delete-actress" style="${cardUnnecessaryBtnCss}" data-starId="${data.starId}">${this.deleteSvg}</a>\n                        <a title="重新检测该演员" class="card-btn btn-check-actress" style="${cardUnnecessaryBtnCss}" data-starId="${data.starId}">${this.checkSvg}</a>\n                    </div>\n                    \n                    <div class="card-tag" style="background-color:${actressTypeBgc}">${actressTypeText}</div>\n                    <div class="card-new-count-tag" data-tip="最新作品数量: ${(null == (_a2 = data.newVideoList) ? void 0 : _a2.length) || 0}"\n                        style="${(null == (_b = data.newVideoList) ? void 0 : _b.length) > 0 ? "color: #4CAF50;" : ""}"> \n                        🔔 ${(null == (_c = data.newVideoList) ? void 0 : _c.length) || 0} \n                    </div>\n                </div>\n            `;
        })).join("");
        $actressCardContainer.html(cardsHtml);
        $(".btn-delete-actress").off("click").on("click", (e => {
            e.preventDefault();
            const starId = $(e.currentTarget).attr("data-starId"), actress = fullActressList.find((item => item.starId === starId));
            utils.q(e, `是否取消收藏 ${actress.name}?`, (async () => {
                let deleteActressUrl = `${await this.getBean("OtherSitePlugin").getJavDbUrl()}/actors/${starId}/uncollect`;
                const csrfToken = document.querySelector("meta[name=csrf-token]").content, res = await gmHttp.post(deleteActressUrl, null, {
                    "x-csrf-token": csrfToken
                });
                if (res.includes("removeClass")) {
                    await storageManager.removeFavoriteActress(starId);
                    this.loadData();
                } else {
                    show.error("移除失败");
                    clog.error("移除失败,返回值:", res);
                }
            }));
        }));
        $(".btn-edit-actress").off("click").on("click", (e => {
            e.preventDefault();
            const starId = $(e.currentTarget).attr("data-starId"), actress = fullActressList.find((item => item.starId === starId));
            actress ? this.editActress(actress) : show.error(`未找到 starId 为 ${starId} 的女优记录。`);
        }));
        $(".btn-check-actress").off("click").on("click", (e => {
            e.preventDefault();
            navigator.locks.request(taskPlugin.singleTaskKey, {
                ifAvailable: !0
            }, (async lock => {
                if (!lock) {
                    show.error("当前有定时任务在后台执行中, 无法发起手动任务");
                    return;
                }
                const starId = $(e.currentTarget).attr("data-starId"), actress = fullActressList.find((item => item.starId === starId));
                await taskPlugin.checkOneNewVideo(actress);
            })).catch((error => {
                console.error("锁任务出现错误:", error);
                clog.error("锁任务出现错误:", error);
            }));
        }));
        this.renderPagination(totalCount, totalPages);
        show.ok("加载完成");
    }
    async editActress(actress) {
        const initialName = actress.name, initialAvatar = actress.avatar, initialRemark = actress.remark || "", initialAllName = Array.isArray(actress.allName) ? actress.allName.join("，") : "", initialNewVideoList = Array.isArray(actress.newVideoList) ? actress.newVideoList.join("，") : "", starId = actress.starId, textareaStyle = "width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; min-height: 60px; overflow-y: hidden;", initActressType = actress.actressType || "", editFormHtml = `\n            <div style="padding: 20px;">\n                <div style="margin-bottom: 15px; text-align: center;">\n                    <img id="edit-avatar-preview" src="${initialAvatar}" alt="Avatar Preview" \n                         style="width: 100px; height: 100px; border-radius: 50%; object-fit: cover; margin-bottom: 10px; border: 2px solid #ddd;">\n                    <div style="text-align: left">\n                        <label style="display: block; margin-bottom: 5px; font-weight: bold;">头像链接:</label>\n                        <input type="text" id="edit-actress-avatar" value="${initialAvatar}" \n                               style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">\n                       <div style="display: flex; gap: 5px; margin-top: 5px;">\n                            <button type="button" id="search-avatar-btn" \n                                style="flex-grow: 1; padding: 8px; background-color: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">\n                                搜索头像\n                            </button>\n                            <button type="button" id="select-cdn-btn" \n                                style="width: 100px; padding: 8px; background-color: #6c757d; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 12px;">\n                                选择 CDN 源\n                            </button>\n                        </div>\n                    </div>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">主名称:</label>\n                    <input type="text" id="edit-actress-name" value="${initialName}" \n                           style="width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px;">\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">所有别名(用逗号隔开):</label>\n                    <textarea id="edit-actress-allname" style="${textareaStyle}">${initialAllName}</textarea>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">演员类别:</label>\n                    <select id="actressType" style="width: 100%; padding: 10px; border: 1px solid #ddd;">\n                        <option value="" ${"" === initActressType ? "selected" : ""}>未知</option>\n                        <option value="censored" ${"censored" === initActressType ? "selected" : ""}>有码</option>\n                        <option value="uncensored" ${"uncensored" === initActressType ? "selected" : ""}>无码</option>\n                    </select>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">最新作品(用逗号隔开):</label>\n                    <textarea id="edit-actress-newvideolist" style="${textareaStyle}">${initialNewVideoList}</textarea>\n                </div>\n                <div style="margin-bottom: 15px;">\n                    <label style="display: block; margin-bottom: 5px; font-weight: bold;">备注:</label>\n                   <textarea id="edit-remark" style="${textareaStyle}">${initialRemark}</textarea>\n                </div>\n            </div>\n        `;
        layer.open({
            type: 1,
            title: `编辑女优: ${initialName} (${starId})`,
            area: [ "500px", "750px" ],
            content: editFormHtml,
            btn: [ "保存", "取消" ],
            success: (layero, index) => {
                const autoResizeTextarea = $textarea => {
                    $textarea.css("height", "auto");
                    $textarea.css("height", $textarea[0].scrollHeight + 15 + "px");
                };
                $("#edit-actress-avatar").on("input", (function() {
                    const newUrl = $(this).val();
                    $("#edit-avatar-preview").attr("src", newUrl);
                }));
                const $allNameTextarea = $("#edit-actress-allname");
                $allNameTextarea.on("input", (function() {
                    autoResizeTextarea($(this));
                }));
                autoResizeTextarea($allNameTextarea);
                const $videoListTextarea = $("#edit-actress-newvideolist");
                $videoListTextarea.on("input", (function() {
                    autoResizeTextarea($(this));
                }));
                autoResizeTextarea($videoListTextarea);
                $("#search-avatar-btn").on("click", (async () => {
                    await this.searchAvatar();
                }));
                $("#select-cdn-btn").on("click", (async () => {
                    await async function() {
                        const initialIndex = currentCdnIndex, radioOptions = CDN_SOURCES.map(((source, index) => `\n        <div style="margin-bottom: 10px;">\n            <input type="radio" id="cdn-${index}" name="cdn-source" value="${index}" ${index === initialIndex ? "checked" : ""} style="margin-right: 10px;">\n            <label for="cdn-${index}">${source.name} ${source.json.includes("jsdelivr") ? "(推荐)" : ""}</label>\n        </div>\n    `)).join(""), cdnSelectHtml = `\n        <div style="padding: 20px;">\n            <p style="margin-bottom: 15px; font-weight: bold; color: #333;">请选择头像数据源 (当前: ${CDN_SOURCES[initialIndex].name}):</p>\n            ${radioOptions}\n            <p style="margin-top: 20px; color: #555; font-size: 12px;">切换源会清除本地缓存的数据，并在下次搜索时重新加载。</p>\n        </div>\n    `;
                        layer.open({
                            type: 1,
                            title: "选择 CDN 源",
                            area: [ "400px", "auto" ],
                            content: cdnSelectHtml,
                            btn: [ "确定", "取消" ],
                            success: (layero, index) => {
                                utils.setupEscClose(index);
                            },
                            yes: async index => {
                                const newIndexStr = $('input[name="cdn-source"]:checked').val(), newIndex = parseInt(newIndexStr, 10);
                                if (newIndex !== currentCdnIndex) {
                                    currentCdnIndex = newIndex;
                                    localStorage.setItem("jhs_img_cdn_index", newIndex.toString());
                                    G_FRIENDS_JSON_URL = CDN_SOURCES[newIndex].json;
                                    CDN_BASE_URL = CDN_SOURCES[newIndex].base;
                                    G_FRIENDS_DATA_CACHE = null;
                                    G_FRIENDS_AVATAR_MAP = null;
                                    try {
                                        await dbHelper.set("filetree_data", null);
                                    } catch (e) {
                                        clog.error("清除 IndexedDB 缓存失败:", e);
                                    }
                                    show.ok(`CDN 源已切换为: ${CDN_SOURCES[newIndex].name}`);
                                    layer.close(index);
                                } else layer.close(index);
                            }
                        });
                    }();
                }));
                utils.setupEscClose(index);
            },
            yes: async index => {
                const newAvatar = $("#edit-actress-avatar").val().trim(), newName = $("#edit-actress-name").val().trim(), newAllNameStr = $("#edit-actress-allname").val().trim(), newVideoListStr = $("#edit-actress-newvideolist").val().trim(), newRemark = $("#edit-remark").val().trim(), newActressType = $("#actressType").val();
                if (!newName) {
                    show.error("主名称不能为空");
                    return !1;
                }
                const newAllName = newAllNameStr.split(/[\uff0c,]/).map((n => n.trim())).filter((n => n.length > 0)), newVideoList = newVideoListStr.split(/[\uff0c,]/).map((n => n.trim())).filter((n => n.length > 0));
                actress.avatar = newAvatar;
                actress.name = newName;
                actress.allName = newAllName;
                actress.newVideoList = newVideoList;
                actress.actressType = newActressType;
                actress.remark = newRemark;
                if (await storageManager.updateFavoriteActress(actress)) show.error("修改失败"); else {
                    show.ok(`女优 ${newName} 信息已更新`);
                    await this.renderActressCards();
                    layer.close(index);
                }
            }
        });
    }
    renderPagination(totalCount, totalPages) {
        const currentPage = this.currentPage;
        let paginationHtml = "";
        const $actressPagination = $("#actress-pagination");
        if (0 === totalPages) {
            paginationHtml = '<span style="color: #666;">共 0 条记录</span>';
            $actressPagination.html(paginationHtml);
            return;
        }
        currentPage > 1 && totalPages > 5 && (paginationHtml += '<button class="pagination-btn" data-page="1" style="padding: 8px 12px; margin: 0 5px; background: #f0f0f0; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;">首页</button>');
        currentPage > 1 && (paginationHtml += `<button class="pagination-btn" data-page="${currentPage - 1}" style="padding: 8px 12px; margin: 0 5px; background: #f0f0f0; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;">上一页</button>`);
        let startPage = Math.max(1, currentPage - Math.floor(2.5)), endPage = Math.min(totalPages, startPage + 5 - 1);
        endPage - startPage < 4 && (startPage = Math.max(1, endPage - 5 + 1));
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `<button class="pagination-btn page-number-btn ${i === currentPage ? "active" : ""}" data-page="${i}" style="padding: 8px 12px; margin: 0 3px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; ${i === currentPage ? "background: #007bff; color: white; border-color: #007bff;" : ""}">${i}</button>`;
        }
        currentPage < totalPages && (paginationHtml += `<button class="pagination-btn" data-page="${currentPage + 1}" style="padding: 8px 12px; margin: 0 5px; background: #f0f0f0; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;">下一页</button>`);
        currentPage < totalPages && totalPages > 5 && (paginationHtml += `<button class="pagination-btn" data-page="${totalPages}" style="padding: 8px 12px; margin: 0 5px; background: #f0f0f0; border: 1px solid #ddd; border-radius: 4px; cursor: pointer;">尾页</button>`);
        paginationHtml += `<span style="margin-left: 20px; color: #666;">共 ${totalCount} 条记录 (第 ${currentPage}/${totalPages} 页)</span>`;
        $actressPagination.html(paginationHtml);
        $(".pagination-btn").off("click").on("click", (e => {
            if ($(e.currentTarget).is("[disabled]")) return;
            const newPage = parseInt($(e.currentTarget).data("page"));
            if (newPage >= 1 && newPage <= totalPages && newPage !== this.currentPage) {
                this.currentPage = newPage;
                this.renderActressCards();
            }
        }));
    }
    async searchAvatar() {
        const $mainNameInput = $("#edit-actress-name"), $aliasInput = $("#edit-actress-allname"), currentName = $mainNameInput.val().trim(), searchNames = $aliasInput.val().trim().split(/[\uff0c,]/).map((n => n.trim())).filter((n => n.length > 0));
        currentName && searchNames.unshift(currentName);
        if (0 === searchNames.length) {
            show.error("请先填写女优主名称或别名进行搜索。");
            return;
        }
        const loadObj = loading("正在搜索头像...");
        let imageLinks = [];
        try {
            imageLinks = await searchActorAvatars(searchNames);
        } catch (e) {
            show.error(`头像数据加载或搜索失败: ${e.message || e}`);
            return;
        } finally {
            loadObj.close();
        }
        if (0 === imageLinks.length) {
            show.error(`未找到与 '${searchNames.join("、")}' 相关的头像。请检查名称。`);
            return;
        }
        const imageItems = imageLinks.map(((url, index) => `\n        <div id="wrapper-${index}" class="gfriends-image-item-wrapper">\n            <img alt="" src="${url}" data-url="${url}" class="gfriends-selectable-img" data-wrapper-id="wrapper-${index}" >\n            <div class="gfriends-size-tag" data-size-for="wrapper-${index}">...</div> \n        </div>\n    `)).join(""), imageListHtml = `\n        <style>\n            /* 保持上一个回答的美化样式 */\n            #gfriends-image-list-container { padding: 15px; height: 100%; box-sizing: border-box; background-color: #f8f9fa; }\n            #gfriends-prompt { color: #555; font-weight: 500; border-bottom: 1px solid #eee; padding-bottom: 10px; }\n            #gfriends-image-list { display: flex; flex-wrap: wrap; gap: 15px; justify-content: center; }\n            .gfriends-image-item-wrapper {\n                width: 160px; height: 225px; /* 增加高度以容纳尺寸标签 */\n                overflow: hidden; border-radius: 6px;\n                box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); transition: transform 0.2s ease, box-shadow 0.2s ease;\n                cursor: pointer; position: relative; \n                padding-bottom: 25px; /* 为尺寸标签留出空间 */\n            }\n            .gfriends-selectable-img {\n                width: 100%; height: 200px; /* 固定图片高度 */\n                object-fit: cover; border: 3px solid transparent; \n                border-radius: 6px; transition: border 0.2s ease;\n            }\n            .gfriends-image-item-wrapper:hover {\n                transform: translateY(-4px) scale(1.02);\n                box-shadow: 0 8px 16px rgba(0, 0, 0, 0.2);\n            }\n            .gfriends-selectable-img.is-selected {\n                border-color: #ff6347;\n                box-shadow: 0 0 0 3px #ff6347;\n            }\n            /* 新增：尺寸标签样式 */\n            .gfriends-size-tag {\n                position: absolute;\n                bottom: 0; /* 定位到图片容器底部 */\n                left: 0;\n                right: 0;\n                height: 25px;\n                line-height: 25px;\n                text-align: center;\n                background-color: rgba(0, 0, 0, 0.7); /* 半透明背景 */\n                color: #fff;\n                font-size: 11px;\n                font-weight: bold;\n                border-bottom-left-radius: 6px;\n                border-bottom-right-radius: 6px;\n                user-select: none;\n            }\n        </style>\n        \n        <div id="gfriends-image-list-container">\n            <p id="gfriends-prompt" style="text-align: center; font-size: 15px; margin-bottom: 15px;">\n                点击图片即可选择（初始共 ${imageLinks.length} 张）\n            </p>\n            <div style="overflow-y: auto; height: calc(100% - 40px);">\n                <div id="gfriends-image-list">\n                    ${imageItems}\n                </div>\n            </div>\n        </div>\n    `;
        let errorCount = 0;
        layer.open({
            type: 1,
            title: `选择女优头像 (${imageLinks.length} 张)`,
            area: utils.getResponsiveArea([ "900px", "85%" ]),
            content: imageListHtml,
            btn: [ "关闭" ],
            success: (selectionLayero, selectionIndex) => {
                const $container = $(selectionLayero), $images = $container.find(".gfriends-selectable-img"), $prompt = $container.find("#gfriends-prompt");
                $images.each((function() {
                    const $img = $(this), wrapperId = $img.data("wrapper-id"), $wrapper = $container.find(`#${wrapperId}`), $sizeTag = $container.find(`.gfriends-size-tag[data-size-for="${wrapperId}"]`);
                    $img.on("load", (function() {
                        const width = this.naturalWidth, height = this.naturalHeight;
                        $sizeTag.text(`${width} x ${height}`);
                    }));
                    $img.on("error", (function() {
                        $wrapper.remove();
                        errorCount++;
                        const validCount = imageLinks.length - errorCount;
                        $prompt.text(`点击图片即可选择（已移除 ${errorCount} 张错误图片，剩余 ${validCount} 张）`);
                        if (0 === validCount) {
                            show.error("所有搜索到的头像链接均已失效，无法选择。");
                            layer.close(selectionIndex);
                        }
                    }));
                    this.complete && (this.naturalWidth > 0 ? $img.trigger("load") : $img.trigger("error"));
                }));
                $images.on("click", (function() {
                    const $clickedImg = $(this), selectedUrl = $clickedImg.data("url");
                    $("#edit-actress-avatar").val(selectedUrl);
                    $("#edit-avatar-preview").attr("src", selectedUrl);
                    $images.removeClass("is-selected");
                    $clickedImg.addClass("is-selected");
                    setTimeout((() => {
                        layer.close(selectionIndex);
                    }), 150);
                }));
                utils.setupEscClose(selectionIndex);
            }
        });
    }
}

const originalLayerClose = layer.close;

layer.close = function(index) {
    const result = originalLayerClose.call(this, index);
    !function(waitTime = 10) {
        setTimeout((() => {
            const openLayerCount = document.querySelectorAll(".layui-layer-shade").length;
            document.documentElement.style.overflow = openLayerCount > 0 ? "hidden" : "";
        }), waitTime);
    }();
    return result;
};

const originalLayerOpen = layer.open;

layer.open = function(options) {
    const originalSuccess = (options = options || {}).success;
    options.success = function(layero, index) {
        "function" == typeof originalSuccess && originalSuccess.call(this, layero, index);
        utils.setupEscClose(index);
    };
    return originalLayerOpen.call(this, options);
};

utils.importResource("https://cdn.jsdelivr.net/npm/toastify-js@1.12.0/src/toastify.min.css");

if (isJavDb || isJavBus || isNewSite) {
    utils.importResource("https://cdn.jsdelivr.net/npm/viewerjs@1.11.1/dist/viewer.min.css");
    utils.importResource("https://cdn.jsdelivr.net/npm/tabulator-tables@6.3.1/dist/css/tabulator_semanticui.min.css");
}

const pluginManager = function() {
    const pluginManager2 = new PluginManager;
    unsafeWindow.pluginManager = window.pluginManager = pluginManager2;
    let hostname = window.location.hostname;
    if (isNewSite) {
        pluginManager2.register(ListPagePlugin);
        pluginManager2.register(ListPageButtonPlugin);
        pluginManager2.register(SettingPlugin);
        pluginManager2.register(HistoryPlugin);
        pluginManager2.register(AutoPagePlugin);
        pluginManager2.register(FilterTitleKeywordPlugin);
        pluginManager2.register(BlacklistPlugin);
        pluginManager2.register(DetailPagePlugin);
        pluginManager2.register(DetailPageButtonPlugin);
        pluginManager2.register(TranslatePlugin);
    }
    if (isJavDb) {
        pluginManager2.register(ListPagePlugin);
        pluginManager2.register(AutoPagePlugin);
        pluginManager2.register(Fc2Plugin);
        pluginManager2.register(FoldCategoryPlugin);
        pluginManager2.register(ListPageButtonPlugin);
        pluginManager2.register(HistoryPlugin);
        pluginManager2.register(SettingPlugin);
        pluginManager2.register(NavBarPlugin);
        pluginManager2.register(HitShowPlugin);
        pluginManager2.register(TOP250Plugin);
        pluginManager2.register(CoverButtonPlugin);
        pluginManager2.register(ImageRecognitionPlugin);
        pluginManager2.register(Fc2By123AvPlugin);
        pluginManager2.register(WangPan115MatchPlugin);
        pluginManager2.register(DetailPagePlugin);
        pluginManager2.register(ReviewPlugin);
        pluginManager2.register(RelatedPlugin);
        pluginManager2.register(DetailPageButtonPlugin);
        pluginManager2.register(HighlightMagnetPlugin);
        pluginManager2.register(PreviewVideoPlugin);
        pluginManager2.register(FilterTitleKeywordPlugin);
        pluginManager2.register(ActressInfoPlugin);
        pluginManager2.register(OtherSitePlugin);
        pluginManager2.register(WangPan115TaskPlugin);
        pluginManager2.register(TranslatePlugin);
        pluginManager2.register(WantAndWatchedVideosPlugin);
        pluginManager2.register(MagnetHubPlugin);
        pluginManager2.register(ScreenShotPlugin);
        pluginManager2.register(BlacklistPlugin);
        pluginManager2.register(FavoriteActressesPlugin);
        pluginManager2.register(NewVideoPlugin);
        pluginManager2.register(TaskPlugin);
    }
    if (isJavBus) {
        pluginManager2.register(ListPagePlugin);
        pluginManager2.register(ListPageButtonPlugin);
        pluginManager2.register(SettingPlugin);
        pluginManager2.register(HistoryPlugin);
        pluginManager2.register(AutoPagePlugin);
        pluginManager2.register(ImageRecognitionPlugin);
        pluginManager2.register(BusNavBarPlugin);
        pluginManager2.register(CoverButtonPlugin);
        pluginManager2.register(WangPan115MatchPlugin);
        pluginManager2.register(BusImgPlugin);
        pluginManager2.register(BusDetailPagePlugin);
        pluginManager2.register(DetailPageButtonPlugin);
        pluginManager2.register(ReviewPlugin);
        pluginManager2.register(FilterTitleKeywordPlugin);
        pluginManager2.register(ActressInfoPlugin);
        pluginManager2.register(HighlightMagnetPlugin);
        pluginManager2.register(BusPreviewVideoPlugin);
        pluginManager2.register(MagnetHubPlugin);
        pluginManager2.register(ScreenShotPlugin);
        pluginManager2.register(OtherSitePlugin);
        pluginManager2.register(WangPan115TaskPlugin);
        pluginManager2.register(TranslatePlugin);
        pluginManager2.register(BlacklistPlugin);
        pluginManager2.register(TaskPlugin);
    }
    hostname.includes("javtrailers") && pluginManager2.register(JavTrailersPlugin);
    hostname.includes("subtitlecat") && pluginManager2.register(SubTitleCatPlugin);
    return pluginManager2;
}();

!async function() {
    window.isDetailPage = function() {
        let href = window.location.href;
        return isNewSite ? !!activeAdapter.isDetail(href) : isJavDb ? href.split("?")[0].includes("/v/") : !!isJavBus && $("#magnet-table").length > 0;
    }();
    window.isListPage = function() {
        let href = window.location.href;
        return isNewSite ? !!activeAdapter.isList(href) : isJavDb ? $(".movie-list").length > 0 || href.includes("search_advanced") : !!isJavBus && $(".masonry > div .item").length > 0;
    }();
    window.isFc2Page = function() {
        let href = window.location.href;
        return href.includes("search_advanced?type=3") || href.includes("search_advanced?type=100");
    }();
    isJavDb && /(^|;)\s*locale\s*=\s*en\s*($|;)/i.test(document.cookie) && show.error("请切换到中文语言下才可正常使用本脚本", {
        duration: -1
    });
    // 第二梯队 §2：先完成 DB 迁移（JAV-JHS → JAV-MultiTag），早于插件 CSS/数据读取，避免新库被提前填充导致"不覆盖"误判
    try { await jvMigrateDb(); } catch (e) { try { jvWarn("DB 迁移入口异常", e); } catch (e2) {} }
    pluginManager.processCss().then();
    pluginManager.processPlugins().then();
    try { jvLoadLinkSetting().then(() => { if (typeof jvBuildLocalCodeIndex === "function") jvBuildLocalCodeIndex(); try { jvRescan(); } catch (e) {} try { jvRefreshLocalIcons(); } catch (e) {} try { jvRescanReleaseDates(); } catch (e) {} }); } catch (e) {}
    try { jvBindDelegates(); jvStartObserver(); setTimeout(jvRescan, 300); } catch (e) { jvWarn("jv-link 启动失败", e); }
    try { jvSyncStartup(); } catch (e) { console.warn("跨站同步启动失败", e); }
    try { jvComboStart(); } catch (e) { console.warn("连击引擎启动失败", e); }
}();
