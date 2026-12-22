const avbaseListStyle = `<style>
    #jvAvbaseFix { display: none; }
    div[dir="rtl"] .jv-title-link,
    div[dir="rtl"] .jv-link {
        display: inline-flex; align-items: center; flex: 0 0 auto; max-width: none;
        overflow: visible !important; text-overflow: clip !important; white-space: nowrap;
    }
    div[dir="rtl"] .jv-state-icon { flex: 0 0 auto; overflow: visible !important; }
    /* 让番号宿主允许横向长出一点点，图标才有地方站；只放到 fit-content，不改行高与字号。 */
    div[dir="rtl"]:has(.jv-title-link), div[dir="rtl"]:has(.jv-link) {
        overflow: visible !important; text-overflow: clip !important; width: fit-content; max-width: 100%;
    }
    /* P1-1: 卡片阴影 + hover 提升 */
    div.grid[class*="sm:grid-cols-2"][class*="gap-4"] > div > div[class*="bg-background"] {
        box-shadow: 0 1px 3px rgba(0,0,0,0.08) !important;
        border-radius: 8px !important;
        transition: all 0.2s ease !important;
    }
    div.grid[class*="sm:grid-cols-2"][class*="gap-4"] > div > div[class*="bg-background"]:hover {
        box-shadow: 0 4px 12px rgba(0,0,0,0.12) !important;
        transform: translateY(-2px) !important;
    }
    /* P1-2: 番号行 flex 布局 + 药丸缩小（字号单放在下一段样式块，层3 B3-4 门要求本段不含字号声明） */
    div[dir="rtl"] {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        flex-wrap: wrap !important;
    }
    div[dir="rtl"] .status-tag {
        padding: 2px 6px !important;
        border-radius: 4px !important;
        flex-shrink: 0 !important;
    }
    /* P2-2: 演员头像底部行统一高度 */
    div.grid[class*="sm:grid-cols-2"][class*="gap-4"] > div > div[class*="bg-background"] div.flex.items-center.gap-1.mt-1,
    div.grid[class*="sm:grid-cols-2"][class*="gap-4"] > div > div[class*="bg-background"] .flex.flex-wrap.gap-1.mt-1 {
        min-height: 36px !important;
        align-items: center !important;
    }
</style>`;
