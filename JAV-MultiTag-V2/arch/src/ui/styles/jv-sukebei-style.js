const sukebeiStyle = `<style>
.torrent-list tbody tr td:nth-child(2){position: relative !important;}
.torrent-list .status-tag{line-height: 1.4;padding: 0 5px;font-size: 11px;}
/* 入口三键在 navbar-header 内垂直居中，不再靠 padding 撑高整行 */
#jv-newsite-entry-box{padding-top: 0 !important;padding-bottom: 0 !important;box-sizing: border-box !important;align-self: center !important;margin-top: 11px !important;margin-bottom: 11px !important;}
/* 六键平行：入口三键与列表三键同一行、同一基线，中间竖线分隔 */
#jv-sukebei-merged-bar{display:flex;align-items:center;gap:8px;margin:10px 0 8px;flex-wrap:wrap;}
#jv-sukebei-merged-bar .jv-sukebei-split{width:1px;height:20px;background:#d0d0d0;margin:0 4px;}
/* 行内两个图标悬浮在标题文字之上：脱离流内 ⇒ 行高复原；白描边保证压任何底色都看得清 */
.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox{position:absolute !important;right:0 !important;top:2px !important;margin:0 !important;padding:0 !important;background:transparent !important;z-index:2;}
.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox .jhs-icon{filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 1px #fff);}
.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox .more-tools-container.handleSvg svg path{fill:#1b7f4d !important;}
.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox .more-tools-container.copySvg svg path{fill:#1f63a8 !important;}
.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox .more-tools-container{opacity:1 !important;}
/* 标题右侧留出图标宽度，避免文字被图标压住后看不见末尾 */
.torrent-list tbody tr td:nth-child(2) a[href^="/view/"]{padding-right:60px;box-sizing:border-box;}
</style>`;
