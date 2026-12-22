const fc2cmadbCardStyle = `<style>
    /* F-1a：标题行可换行、可收缩，注入物不再把标题压成 0 */
    div.card.card-sm h2.card-title {
        display: flex !important; flex-wrap: wrap !important; align-items: center !important;
        min-width: 0 !important; gap: 2px 4px !important;
    }
    div.card.card-sm h2.card-title > a {
        flex: 1 1 auto !important; min-width: 0 !important; max-width: 100% !important;
        white-space: normal !important; overflow-wrap: anywhere !important;
    }
    div.card.card-sm h2.card-title .status-tag,
    div.card.card-sm h2.card-title .jv-title-link,
    div.card.card-sm h2.card-title .jv-link,
    div.card.card-sm h2.card-title .jv-state-icon,
    div.card.card-sm h2.card-title .jv-newsite-toolbox,
    div.card.card-sm h2.card-title .tool-box {
        flex: 0 0 auto !important; min-width: 0 !important; max-width: 100% !important;
    }
    /* 工具箱本身也不许换行/溢出，宽度超出时由上面的 flex-wrap 把它挤到下一行，而不是横向撑破卡片 */
    div.card.card-sm h2.card-title .jv-newsite-toolbox {
        display: flex !important; flex-wrap: nowrap !important; align-items: center !important;
    }
    /* F-1d：卡片最小宽（栅格容器不可判，只约束卡片本身） */
    div.flex.flex-wrap.bg-base-100.p-2 > div.card.card-sm,
    div.flex.flex-wrap.bg-base-100.p-2 div.card.card-sm {
        min-width: min(260px, 100%) !important; max-width: 100% !important; box-sizing: border-box !important;
    }
</style>`;
