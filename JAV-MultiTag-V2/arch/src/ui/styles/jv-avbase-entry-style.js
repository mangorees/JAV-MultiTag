const avbaseEntryStyle = `<style>
    /* P2-1: 顶部入口按钮重新设计 - 统一胶囊式，hover 反馈，位置合理 */
    header #jv-newsite-entry-box { gap: 8px; margin-left: 0; display: flex; align-items: center; }
    header #jv-newsite-entry-box .jv-newsite-entry-btn {
        min-width: 60px; height: 34px; line-height: 34px; padding: 0 14px;
        font-size: 13px; font-weight: 600; border-radius: 17px;
        color: #fff; transition: all 0.2s ease;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15);
    }
    header #jv-newsite-entry-box #jv-newsite-setting-btn {
        background: linear-gradient(135deg, #64748b 0%, #475569 100%);
    }
    header #jv-newsite-entry-box #jv-newsite-setting-btn:hover {
        background: linear-gradient(135deg, #475569 0%, #334155 100%);
        transform: translateY(-1px);
        box-shadow: 0 4px 10px rgba(100,116,139,0.4);
    }
    header #jv-newsite-entry-box #jv-newsite-history-btn {
        background: linear-gradient(135deg, #d97706 0%, #b45309 100%);
    }
    header #jv-newsite-entry-box #jv-newsite-history-btn:hover {
        background: linear-gradient(135deg, #b45309 0%, #92400e 100%);
        transform: translateY(-1px);
        box-shadow: 0 4px 10px rgba(217,119,6,0.4);
    }
    /* P2-1: 识图键统一胶囊式 */
    header #jv-newsite-entry-box #jv-newsite-imgsearch-btn {
        background: linear-gradient(135deg, #0891b2 0%, #0e7490 100%);
    }
    header #jv-newsite-entry-box #jv-newsite-imgsearch-btn:hover {
        background: linear-gradient(135deg, #0e7490 0%, #155e75 100%);
        transform: translateY(-1px);
        box-shadow: 0 4px 10px rgba(8,145,178,0.4);
    }
    header #jv-newsite-entry-box .simple-setting { top: 42px; }
</style>`;
