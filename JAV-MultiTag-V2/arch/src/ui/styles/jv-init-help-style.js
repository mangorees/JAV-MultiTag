/* t4 批2-A U-4 模块化 CSS-14；基线 entry.js:16331-16352；注入 CSS 序列化 sha256=6ACC60E867C0BBD441F0B385D9ECCC8D7201A6AD800648A983A82125E26A2D36 bytes=3301 */
const jvInitHelpStyle = `        <style>
/* === t45：撤销 t33 / t41 的重做式视觉改造（分组卡片 / 页内双列 / 快捷锚点条 / 瀑布流 columns / .jv-note 契约）。
   t31（用户 2026-12-17 21:17 令）：插件开关改回多列等宽横向网格 —— 这里是该清单里唯一重新启用的 grid（不是卡片/折叠/双列面板）。 */
.jv-setting-root .content-panel .form-content input.jv-plugin-toggle{width:auto !important;min-width:0 !important;max-width:none !important;height:auto !important;flex:0 0 auto !important;padding:0 !important;margin:0 !important;text-align:left !important;}
.jv-setting-root .content-panel .form-content label.jv-plugin-toggle-label{display:inline-flex !important;align-items:center;gap:4px;width:auto !important;max-width:100%;padding:0 !important;margin:2px 10px 2px 0 !important;text-align:left !important;white-space:nowrap;font-size:12px;line-height:1.7;}
 /* t31：整个开关区是一张扁平网格的载体；无桶标题、无纵向单列。 */
 .jv-setting-root #jvPluginToggles{display:block;width:100%;min-width:0;}
 /* 插件开关整行占满设置区可用宽度，不再被 308 P3 的 .content-panel .form-content.wide{flex:0 0 280px;max-width:280px} 锁在 280px（那样最多 2 列）。仅此一行的 .form-content.wide。 */
 .content-panel .setting-item:has(#jvPluginToggles) .form-content.wide{flex:1 1 100%;max-width:100%;width:100%;min-width:0;}
 /* 网格：等宽列（minmax(0,1fr)）；列数优先由 jvPluginTogglesRender 按容器实宽写入内联 grid-template-columns（COL_MIN 150px / GAP 12px）；
   尚未布局或纯静态时退回 auto-fill 自动分列。DOM 顺序=拼音升序、行优先填充。 */
 .jv-setting-root #jvPluginToggles .jv-plugin-toggle-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:2px 12px;align-items:center;margin:0;width:100%;min-width:0;}
 /* 每个开关一格：占满格宽、可收缩、不换行（中文名最长 14 字 ≈ 168px 含 13px 复选框 + 4px 间隙；150px 列时字号降到 11.5px 并在极端窄容器允许换行）。 */
 .jv-setting-root #jvPluginToggles .jv-plugin-toggle-grid label.jv-plugin-toggle-label{display:flex !important;align-items:center;gap:4px;margin:0 !important;min-width:0;width:100% !important;max-width:100%;padding:2px 0 !important;white-space:nowrap;font-size:11.5px;line-height:1.6;}
 .jv-setting-root #jvPluginToggles .jv-plugin-toggle-grid label.jv-plugin-toggle-label .jv-plugin-cn{overflow:hidden;text-overflow:ellipsis;min-width:0;}
 /* 容器过窄（<160px）时才允许文字折行，避免省略号吃掉插件名。 */
 @container jvsetting (max-width:159px){ .jv-setting-root #jvPluginToggles .jv-plugin-toggle-grid{grid-template-columns:minmax(0,1fr);} .jv-setting-root #jvPluginToggles .jv-plugin-toggle-grid label.jv-plugin-toggle-label{white-space:normal;} }
.jv-setting-root .content-panel .jv-note{text-align:left !important;font-size:12px;line-height:1.7;color:#666;}
.jv-setting-root .content-panel .form-content.jv-note{flex:1 1 100% !important;max-width:100% !important;min-width:0 !important;}
.jv-setting-root .content-panel .form-content input::placeholder{text-align:left !important;}
.jv-setting-root .content-panel .form-content{text-align:left !important;}
        </style>`;
