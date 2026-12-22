// S3-1 第一次写入的最小可核产物：由 362 §3/§3.1/§4 与 377 U2–U6 裁定派生的 15 菜单与 14 项迁回落点清单。
// 运行时模板本身由 arch/tools/s3_extract_ui_settings.mjs 从基线字面原样搬入 arch/src/ui/settings/sidebar.js / panels.js（保绿路线）。
// 本文件是机器可读的菜单/迁回规格；s3_extract_ui_settings.mjs 的搬运断言与此一致。
export const S3_MENUS = [
  { no: 1,  id: 'base-panel',       emoji: '⚙️', name: '基础配置' },
  { no: 2,  id: 'state-panel',      emoji: '🎯', name: '六态标识' },
  { no: 3,  id: 'match-panel',      emoji: '🔍', name: '查重与入库' },
  { no: 4,  id: 'filter-panel',     emoji: '🚫', name: '屏蔽配置' },
  { no: 5,  id: 'translate-panel',  emoji: '🔤', name: '翻译' },
  { no: 6,  id: 'site-panel',       emoji: '🔗', name: '站点与番号' },
  { no: 7,  id: 'list-panel',       emoji: '🔢', name: '列表与浏览' },
  { no: 8,  id: 'detail-panel',     emoji: '🎬', name: '详情页增强' },
  { no: 9,  id: 'appearance-panel', emoji: '🎨', name: '外观与配色' },
  { no: 10, id: 'task-panel',       emoji: '⏰', name: '定时任务' },
  { no: 11, id: 'hotkey-panel',     emoji: '🔑', name: '快捷键配置' },
  { no: 12, id: 'net-panel',        emoji: '🌐', name: '网络与日志' },
  { no: 13, id: 'cache-panel',      emoji: '🧹', name: '清理缓存' },
  { no: 14, id: 'backup-panel',     emoji: '💾', name: '数据备份' },
  { no: 15, id: 'plugin-panel',     emoji: '🔌', name: '插件开关' }
];
// 14 项迁回：id → 目标菜单（377 U2–U6 / 362 §4）。悬停模板中旧节点删净；主面板对应目标放置。
export const MIGRATED_14 = [
  { id: 'dialogOpenDetail',      target: 'base-panel' },
  { id: 'needClosePage',         target: 'base-panel' },
  { id: 'showTitleStatePrefix',  target: 'state-panel' },
  { id: 'autoPage',              target: 'list-panel' },
  { id: 'autoPageMaxPages',      target: 'list-panel' },
  { id: 'hoverBigImg',           target: 'list-panel' },
  { id: 'enableLoadActressInfo', target: 'detail-panel' },
  { id: 'enableLoadOtherSite',   target: 'detail-panel' },
  { id: 'enableLoadScreenShot',  target: 'detail-panel' },
  { id: 'enableLoadPreviewVideo',target: 'detail-panel' },
  { id: 'enablePrivacyMask',     target: 'appearance-panel' },
  { id: 'enableVerticalModel',   target: 'appearance-panel' },
  { id: 'containerColumns',      target: 'appearance-panel' },
  { id: 'containerWidth',        target: 'appearance-panel' }
];
// 悬停模板原地冻结的 10 个 id（9 开关 + showAllItem）与底部两按钮。
export const HOVER_FROZEN = ['showFilterItem','showFilterActorItem','showFilterKeywordItem','showFavoriteItem','showHasDownItem','showHasWatchItem','showNoResourceItem','showWaitDownItem','showFilteredStateTag','showAllItem'];
