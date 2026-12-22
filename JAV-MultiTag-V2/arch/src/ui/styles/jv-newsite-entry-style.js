/* t4 批2-A U-4 模块化 CSS-04；基线 entry.js:2901-2958；注入 CSS 序列化 sha256=D5F1701ACB3B21ED8E5FF4361C6A3F87536612E810E6AF395049BA0C6ED9B168 bytes=4486 */
const newSiteEntryStyle = `<style>
    #jv-newsite-entry-box { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; }
    /* V2.9.0 R-2：合并条内的入口三键不收 margin-left:auto，否则会被推到条的最右边、与列表三键分离。 */
    #jv-sukebei-merged-bar #jv-newsite-entry-box { margin-left: 0 !important; }
    .jv-newsite-entry-btn {
        display: inline-flex; align-items: center; justify-content: center;
        width: auto; min-width: 62px; height: 28px; line-height: 28px;
        padding: 0 8px; font-size: 12px; color: #fff; text-decoration: none;
        border: 0; border-radius: 4px; cursor: pointer; white-space: nowrap;
    }
    .jv-newsite-entry-btn:hover { filter: brightness(0.92); }
    /* V3.5.0-test.6 N-2-b（217 §4.3.1）：自建导航条通用约束 ——
       条子不许撑高站点导航、不许产生横向滚动；三键在条内不换行，放不下由 JS 降级到浮层。 */
    #jv-newsite-entry-bar { box-sizing: border-box; max-width: 100%; overflow: visible; position: relative; z-index: 20; }
    #jv-newsite-entry-bar #jv-newsite-entry-box { margin-left: 0; flex-wrap: nowrap; min-width: 0; }
    /* V3.5.0-test.6 N-2-c（217 §4.3）：三键在窄容器/窄视口里的收缩变体。
       由 jvMountEntryBox 在「插入后自证」判定超界时加上，不直接回退浮层 ——
       先争取「压窄后仍留在站点导航里」（三键合计 198px → 约 130px），压不住才落浮层。 */
    #jv-newsite-entry-box.jv-entry-narrow .jv-newsite-entry-btn {
        min-width: 0; padding: 0 6px; font-size: 11px;
    }
    /* V2.8.0 层4 4-B（总账缺陷 ⑤「设置」残留蓝字）：站点自身的 a:link / a:visited 优先级高于
       本类的普通声明，部分站点（jav321、javranking 等）会把入口键的文字刷回站点链接蓝。
       这里把三个伪类一起钉死前景色，并用 !important 压过站点全局 a 规则。
       同时补 align-self:center + 显式 line-height：三键与相邻的 Language 选择器、
       站点导航键同基线，不再出现「上沿对齐、字体浮高」的错位。 */
    #jv-newsite-entry-box .jv-newsite-entry-btn,
    #jv-newsite-entry-box a.jv-newsite-entry-btn:link,
    #jv-newsite-entry-box a.jv-newsite-entry-btn:visited,
    #jv-newsite-entry-box a.jv-newsite-entry-btn:hover,
    #jv-newsite-entry-box a.jv-newsite-entry-btn:active,
    #jv-newsite-entry-box a.jv-newsite-entry-btn:focus{
        color: #fff !important; text-decoration: none !important;
        align-self: center; box-sizing: border-box;
    }
    #jv-newsite-entry-box #jv-newsite-setting-btn { background-color: #6e685e; }
    #jv-newsite-entry-box #jv-newsite-history-btn { background-color: #b68625; }
    /* V2.7.3 D7：识图入口与上面两键同尺寸，用第三条中性色区分，避免三个键糊成一片。 */
    #jv-newsite-entry-box #jv-newsite-imgsearch-btn { background-color: #4b6a88; }
    /* 批次 2-3（058 §1D 条款3）：新站悬停迷你预览容器 —— 与老站 .simple-setting 同款式，
       只是锚在 #jv-newsite-entry-box 上（该容器可能是导航内联，也可能是右上角兜底悬浮）。 */
    /* V3.5.0-test.6 A-1b（217 §4.1）：面板此前只有 min/max-width，没有高度上限也没有滚动，
       javday 实测 364×666、底边超出视口 63px —— 这就是「面板无法完整显示」。
       这里补 max-height + overflow-y，宽取 min(360px, 视口宽-16px)，
       保证任何视口下都先被裁进可视区、再由 jvPlaceSimpleSetting 精确定位。
       N-2-d：定位优先用 fixed（贴视口，不受站点滚动容器裁切），退化时由 JS 退回 absolute。 */
    #jv-newsite-entry-box .simple-setting {
        display: none; background: rgba(255,255,255,1); position: absolute;
        top: 32px; right: 0; z-index: 1000; border: 1px solid #ddd; border-radius: 4px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1); padding: 0; margin-top: 5px; color: #333;
        min-width: min(260px, calc(100vw - 16px)); max-width: min(360px, calc(100vw - 16px));
        max-height: min(70vh, 560px); overflow-y: auto; overflow-x: hidden; box-sizing: border-box;
    }
    /* 固定定位变体：left/top 由 jvPlaceSimpleSetting 按锚点矩形逐次写入。 */
    #jv-newsite-entry-box .simple-setting.jv-ss-fixed {
        position: fixed; top: 0; right: auto; bottom: auto; left: 0; margin-top: 0;
    }
</style>`;
