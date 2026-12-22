const javdayListStyle = `<style>
    .videoBox-action {
        display: flex !important; align-items: center !important; justify-content: flex-start !important;
        flex-wrap: nowrap !important; overflow: visible !important;
        height: 20px !important; max-height: 20px !important; box-sizing: border-box !important;
    }
    /* 2026-12-12 真机追加（1282x632 实测）：站点的 .views/.likes 是 position:absolute
       （站点规则把 .likes 的 left 写死为 75 像素，views 同为 absolute），
       绝对定位子项不参与 flex 排布 —— 只把父级改成 flex 并不能把它们从固定像素位里挪出来。
       实测药丸 x=58..117 仍压在 views x=54..92 上、工具箱 x=120..155 又压住 likes x=129..153，
       与本条要修的 ① 是同一条病灶。故必须把两枚计数子项拉回文档流（改 static），
       flex 才真正接管顺序；left/top 一并置 auto，防止站点写死的 left 残留。
       选择器带 !important，压住站点那条 (0,6,0)。 */
    .videoBox-action > .views,
    .videoBox-action > .likes {
        position: static !important; left: auto !important; right: auto !important;
        top: auto !important; bottom: auto !important;
    }
    .videoBox-action > .likes { margin-right: auto !important; }
    .videoBox-action:not(:has(> .likes)) > .views { margin-right: auto !important; }
    .videoBox-action > .status-tag {
        flex: 0 0 auto !important; position: static !important;
        margin: 0 0 0 4px !important; align-self: center !important;
    }
    .videoBox-action > .jv-newsite-toolbox {
        flex: 0 0 auto !important; flex-wrap: nowrap !important;
        min-width: 0 !important; max-width: none !important; align-self: center !important;
        margin: 0 0 0 4px !important; justify-content: flex-end !important;
    }
    .videoBox-action > .jv-newsite-toolbox .jhs-icon {
        width: 16px !important; height: 16px !important;
    }
</style>`;
