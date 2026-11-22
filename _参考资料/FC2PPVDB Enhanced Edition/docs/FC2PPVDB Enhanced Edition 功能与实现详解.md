# FC2PPVDB Enhanced Edition 功能与实现详解

> 面向维护者与二次开发者的实现级技术文档。对象：`FC2PPVDB Enhanced Edition.user.js`（19966 行，单文件 IIFE）。

---

## 1. 文档说明

### 1.1 这是什么

本文是一份**实现说明书**，不是用户手册。它回答三个问题：

1. 脚本对外表现出哪些功能；
2. 每个功能在代码里是怎么做出来的（用哪些选择器、走哪条链路、有哪些阈值）；
3. 为什么这么设计，以及哪些地方是妥协、退化或已知破损。

读者定位：要改这份脚本的人、要审查它的人、要从零复刻同类脚本的人。因此文中**不做功能推荐，不做使用教程**，只描述机制。

### 1.2 怎么读

脚本是单个 19966 行的 IIFE，没有模块拆分，没有构建产物。它的组织方式是「一大段常量 → 一大堆积木式服务类 → 几大段模板字符串 CSS → 启动入口」。因此本文的阅读路径建议是：

| 你的目的 | 建议顺序 |
|---|---|
| 只想改某个站点的抓取规则 | 3（架构）→ 5.1（站点适配）→ 11（代码地图） |
| 想改卡片外观 | 3 → 5.2（卡片重建）→ 5.10（视觉系统）→ 13 附录 |
| 想改磁力/抓取行为 | 3 → 5.3（磁力聚合）→ 8（网络与反封禁） |
| 想改同步/备份 | 3 → 5.7（同步与备份）→ 6（数据层）→ 7（状态） |
| 想整体接管改造 | 全文，尤其 3、11、12 |

### 1.3 行号约定

- `L1234` 表示源码文件 `FC2PPVDB Enhanced Edition.user.js` 的**第 1234 行**（1-based，含注释与空行）。
- `L1234–L1250` 表示一个闭区间。
- `L1234+` 表示「从 L1234 开始的一段，结束行不重要」。
- 引用选择器、正则、常量值时**逐字保留原文**，包括其中的转义反斜杠（例如 Tailwind 类名中的 `\:`、`\/`）。
- 文中所有类名默认指 CSS 类名；`Config.CLASSES` 是这些类名的集中常量表（L125–L157），下文简称 `C.xxx`。

### 1.4 记号

| 记号 | 含义 |
|---|---|
| `Container` / `AppContainer` | 依赖注入容器实例（L638 定义，L701 实例化） |
| `CoreEvents` | 全局同步事件总线单例（L741 定义，L770 实例化） |
| `State.proxy` | 全局状态代理对象（L1644 创建） |
| `Repository` | DataService 暴露的持久层句柄（`Repository.history` / `Repository.cache` / `Repository.db`） |
| `t("key")` | i18n 取值函数（L9185） |
| GM 键 | `GM_setValue` / `GM_getValue` 使用的存储键，与 `localStorage` 无关 |

---

## 2. 一句话定位与元信息

### 2.1 一句话定位

**一个挂在 10 个 FC2/JAV 资源站上的"卡片重建 + 磁力聚合 + 图集预览 + 历史同步"增强层**：它在宿主站点的列表页与详情页上就地替换原始卡片 DOM，用自建的 Shadow DOM 界面体系承载设置/同步/调试面板，用 Dexie（IndexedDB）保存历史，用 Supabase 或 WebDAV 做跨设备同步。

### 2.2 元信息表

| 字段 | 值 | 备注 |
|---|---|---|
| `@name` | `FC2PPVDB Enhanced Edition` | 同名 `@name:en` |
| `@version` | `2.1.4` | L5 |
| `@author` | `Icarusle` | L6 |
| `@license` | `MIT` | L9 |
| `@icon` | `https://fc2ppvdb.com/favicon.ico` | L10 |
| `@namespace` | `https://greasyfork.org/zh-CN/scripts/581352-fc2ppvdb-enhanced-edition` | **L4** |
| `SCRIPT_INFO.NAMESPACE` | `https://greasyfork.org/zh-CN/scripts/552583-fc2ppvdb-enhanced` | **L62，与 L4 不一致** |
| `@run-at` | `document-end` | L50，等 DOM 完成但不等资源 |
| `@noframes` | 是 | L51，不注入 iframe |
| `@require` | `https://unpkg.com/dexie@4.4.2/dist/dexie.js` | L21，以 IIFE 形参 `Dexie` 注入 |
| 外层结构 | `(function (Dexie) { 'use strict'; ... })(Dexie);` | L56 起始，L19966 结束 |
| 模块导出 | 无 | 纯副作用脚本 |

#### 关于 `@namespace` 与 `552583/581352` 的不一致

这是历史遗留，需要明确指出：

- 脚本在 GreasyFork 上的实际 ID 是 **581352**：`@namespace`（L4）、`@downloadURL` / `@updateURL`（L52–L53）、`.options.json` 的 `file_url` 三处一致指向 581352。
- 但脚本内部的 `SCRIPT_INFO.GREASYFORK_URL` 仍写着 **552583**（L63），该常量只被「关于」页外链使用（`L19948`），因此用户点"GreasyFork"按钮会跳到旧脚本页。
- 同时 `SCRIPT_INFO.NAMESPACE`（L62）也停在 552583。
- `SCRIPT_INFO.VERSION`（L61）的兜底常量是 `"2.1.2"`，落后于真实 `@version 2.1.4`；只有在 `GM_info` 不可用时才会暴露该值。

这三点不造成功能故障，但会让"版本/来源"类诊断信息失真，属应当修的低成本缺陷。

### 2.3 `@match` 全表（10 条，L11–L20）

| # | `@match` | 对应适配器 | 是否实现列表抓取 |
|---|---|---|---|
| 1 | `https://fc2ppvdb.com/*` | `fc2ppvdb` | 是（含女优页） |
| 2 | `https://fd2ppv.cc/*` | `fd2ppv` | 是（含女优页） |
| 3 | `https://fc2cmadb.com/*` | `fc2cmadb` | 是（异步提取 + 懒加载等待） |
| 4 | `https://supjav.com/*` | `supjav` | 是 |
| 5 | `https://tktube.com/*` | `tktube` | 是 |
| 6 | `https://missav.ws/*` | `missav` | 是（需绕 Alpine.js） |
| 7 | `https://missav.ai/*` | `missav`（同一适配器双域名） | 是 |
| 8 | `https://javdb.com/*` | `javdb` | 是 |
| 9 | `https://fc2db.net/*` | `fc2db` | 是 |
| 10 | `https://javfc2.xyz/*` | `javfc2` | 是（需修 Owl Carousel） |

此外注册表还包含 `sukebei`（`sukebei.nyaa.si`）与 `ocili`（`0cili.org` / `0cili.cc`）两个**存根适配器**，它们不在 `@match` 里，只用于让脚本在被访问时能识别站点、避免重复注入（见 5.1.10）。

### 2.4 `@connect` 全表（14 个，L22–L35）

| 域名 | 用途 | 发起方 |
|---|---|---|
| `sukebei.nyaa.si` | 磁力搜索（主源，批量 `\|` 拼 query） | `MagnetProvider.fetchFromSukebei` |
| `0cili.eu` | 磁力搜索（降级源） | `MagnetProvider.fetchFrom0cili` |
| `paipancon.com` | 额外图集预览抓取 + FC2 封面兜底图 | `PreviewProvider` / `EXTERNAL_URLS.PAIPANCON_COVER` |
| `fourhoi.com` | FC2 高清封面 + `preview.mp4` 预览视频 | `EXTERNAL_URLS.FOURHOI_COVER` / `PreviewService` |
| `fd2ppv.cc` | 女优名反查（FD2PPV 详情页） | `ActressProvider.fetchActressFromFD2` |
| `fc2cmadb.com` | 站点自身域名（用于图片/页面） | 适配器 |
| `fc2ppvdb.com` | 站点自身域名 | 适配器 |
| `supabase.co` | Supabase Auth + REST（同步通道） | `SupabaseClient` |
| `www.javbus.com` | 门户外链健康检查/打开 | 门户跳转（经 `GM_openInTab`） |
| `www.javlibrary.com` | 门户外链 | 门户跳转 |
| `www.dmm.co.jp` | 门户外链 | 门户跳转 |
| `adult.contents.fc2.com` | FC2 官方门户外链 | 门户跳转 |
| `javfc2.xyz` | 站点自身域名 | 适配器 |
| `img.javfc2.xyz` | JavFC2 图片 CDN | 适配器 |

> 注意：`dmm.co.jp` / `javbus.com` / `javlibrary.com` / `adult.contents.fc2.com` 这些门户域名**实际并不会被脚本 `GM_xmlhttpRequest` 请求**，只是沿用早期实现遗留在 `@connect` 中；当前门户跳转一律走 `BrowserService.openTab`（浏览器原生标签页）。

### 2.5 `@grant` 全表（14 项，L36–L49）

| 权限 | 使用点 | 说明 |
|---|---|---|
| `GM_addStyle` | `StyleService.injectCss`（L7379+） | 优先用它注入全局 CSS，失败回退 `<style>` |
| `GM_addValueChangeListener` | `bindCrossTabStateSync`（L1721） | 监听 `settings_v1` 的跨标签变更（`remote===true` 才生效） |
| `GM_deleteValue` | `CryptoService`、`clearWebDAVSession`、`clearSupabaseSession`、迁移清键 | — |
| `GM_getValue` | `Storage.get`、`FAB_POSITION`、`LAST_SYNC_TS` 等 | 主读取通道 |
| `GM_info` | `SCRIPT_INFO.VERSION`、`DeviceService.platform` | 版本与平台探测 |
| `GM_notification` | `BrowserService.notify`、`Toast` 的 `system` 选项 | 系统通知镜像 |
| `GM_openInTab` | `BrowserService.openTab` | 打开门户外链/女优页 |
| `GM_registerMenuCommand` | `MenuService.register` | 油猴菜单「打开设置」，快捷键 `s` |
| `GM_removeValueChangeListener` | `StateService.onCleanup` | 解绑 |
| `GM_setClipboard` | `Utils.copyToClipboard` | 复制磁力/番号 |
| `GM_setValue` | `Storage.set`、FAB 位置、同步锁 | 主写入通道 |
| `GM_unregisterMenuCommand` | `MenuService.onCleanup` | 解绑 |
| `GM_xmlhttpRequest` | `http()`（L1189）、`fetchBlob`、`PreviewService`、WebDAV、Supabase | **唯一跨域通道**，这也是必须一条条 `@connect` 的原因 |
| `unsafeWindow` | 少量宿主交互 | 用于触碰页面上下文 |

### 2.6 本地配置与存储快照

同目录下两份 Tampermonkey 元数据可用于交叉验证：

- `FC2PPVDB Enhanced Edition.options.json`：`enabled:true`、`position:9`、`orig_run_at:"document-end"`，`use_excludes` 含一条 `javdb.com` 全部排除规则（说明曾计划不在此站运行，但 `@match` 仍保留）。`orig_connects` 与 `@connect` 14 条完全一致。
- `FC2PPVDB Enhanced Edition.storage.json`：真实 GM 存储快照，`settings_v1` 里可见 `enabledPortals` 已被用户改成 5 项 `["fc2ppvdb","fd2ppv","fc2db","fc2cmadb","sukebei"]`、`cardPrimaryActions` 被改成 4 项 `["id","viewed","magnet","external"]`、`hideCensored:true`。这印证了一件事：**`createDefaultAppState` 的默认值与运行时实际值可以完全不同**，读代码时不要用默认值推断用户环境。
  另外可见两个非 `settings_v1` 的键：`migration_version:"n1"` 与 `last_actress_fetch:"n1787765394358"`，前缀 `n`/`s`/`o` 是 Tampermonkey 的存储类型标记（number/string/object），不是脚本逻辑。

---

## 3. 整体架构

这一章是理解全文的钥匙。脚本不是「按站点写一堆 if」，而是**一套小型应用框架 + 一组站点插件**：框架提供容器、事件、状态、持久层、样式、宿主、观察器；插件（11 个适配器）只描述「怎么在这个站点的 DOM 上取数据」。

### 3.1 分层图（文字版）

```
┌──────────────────────────────────────────────────────────────────────────┐
│ L1 入口层  main()  L18327–L18352                                         │
│   Logger.init → isCloudflareChallenge() 拦截 → AppContainer.bootstrap()   │
│   → CoreEvents.emit(UI_READY) → BatchBar.init()                          │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│ L2 框架层（与业务无关，可整体搬走）                                        │
│   Container(L638) · CoreEvents(L741) · MessagingService(L772)             │
│   Config/常量(L59–L284) · Logger(L286) · CryptoService(L869)              │
│   Storage/Utils(L997) · MediaUtils(L1031) · h()(L1116) · IdNormalizer     │
│   http/防盗链(L1189) · RetryManager(L1314) · Gzip/Device/Browser(L1390)   │
│   State 代理(L1525–L1831)                                                 │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│ L3 表现层 CSS 工厂（纯字符串拼接，无副作用）L1833–L7377                    │
│   tokens → siteFusion → animations → base → components → mobile           │
│   StyleService(L7379) · UIHost(Shadow DOM, L7661) · OverlayStack(L7630)   │
│   GridService(L7880)                                                      │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│ L4 数据与服务层                                                            │
│   FC2Database(Dexie v6/v8, L7991) · QueryCache/MemoryCache(L8008)         │
│   DataService(L8176) · PageContext(L8223)                                 │
│   ── 站点适配器 11 个 L8232–L11000 ──                                      │
│   SiteRegistry(L11002) · ViewStore(L11018) · FilterManager(L11086)        │
│   SourceKeyManager(L11195) · SiteHostGuard(L11253)                        │
│   DomObserver(L11301) · SiteListObserver(L11371) · BaseSite(L11476)       │
│   GenericSite/SiteService(L11678–L11818)                                  │
│   MagnetService(L11820) · SmartTooltips(L12009)                           │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│ L5 抓取与 UI 组件层                                                        │
│   图标库(L12175) · PORTAL_ICONS(L12209) · PreviewService(L12227)          │
│   PreviewLogic(L12366) · ComponentRegistry(L12656) · HistoryManager       │
│   UIUtils/Button/MagnetButton/StatusToggle(L12855–L13048)                 │
│   PORTAL_CATALOG(L13050) · PortalService(L13176) · ActionSheet(L13257)    │
│   Toast(L13453) · 卡片视图组装(L13588–L14751) · ActressButton/UIToolbar    │
│   ReactiveController · CardOrchestrator · CardEnhancementService          │
│   DetailOrchestrator · UIManager(L15376)                                  │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────────────────┐
│ L6 同步与外围                                                              │
│   SupabaseClient/Provider(L15559) · MergeEngine(L15972)                   │
│   WebDAVClient/Provider(L16012) · SyncAccessGateway/Executor/Scheduler    │
│   PerformanceMonitor · Cleanup/Menu/Migration/Backup Service              │
│   DragManager(FAB) · SettingsPanelController · QuickBar · BatchBar        │
│   四个标签页 Data/Settings/Debug/About(L18708–L19964)                     │
└──────────────────────────────────────────────────────────────────────────┘
```

### 3.2 依赖注入容器 `Container`（L638–L700）

极简服务定位器，核心逻辑不到 60 行，但决定了全脚本的初始化顺序。

| 成员 | 行号 | 行为 |
|---|---|---|
| `services` | L639 | `Map<string, Service>` |
| `register(name, service)` | L641–L647 | 重名时 `warn` 后**覆盖**（不抛错），返回 service 本身以便链式 `const X = AppContainer.register(...)` |
| `get(name)` | L648–L654 | 缺失抛 `[Container] Service not found: ${name}` |
| `bootstrap()` | L655–L691 | **两阶段**：先按注册顺序 `await` 所有 `onInit()`，全部成功后再按注册顺序 `await` 所有 `onBootstrap()`；任一抛错则 log + 抛出终止；成功置 `initialized = true` 并 `Logger.group("Container","System bootstrap")` |
| `shutdown()` | L692–L699 | 逐个 `onCleanup()` 后清 Map |
| 实例 | L701 | `const AppContainer = new Container()` |

**为什么两阶段**：`onInit` 只做"我准备好了/我要读配置"，`onBootstrap` 才能"我要用别人"。比如 `ui-manager.onInit` 需要 `State` 已就绪，而 `ui-manager.onBootstrap` 需要 `HistoryService` 已 load。两阶段把"初始化依赖"和"运行依赖"分开，避免在单阶段容器里写 `await container.get(...)` 的时序体操。

**注册顺序即初始化顺序**（全部 21 个，按 `AppContainer.register` 出现行号）：

| # | 注册名 | 行号 | 角色 |
|---|---|---|---|
| 1 | `messaging-service` | L822 | BroadcastChannel 跨标签 |
| 2 | `state` | L1831 | 全局状态代理 |
| 3 | `style` | L7627 | CSS 注入 + 主题检测 |
| 4 | `grid` | L7916 | 网格列数 |
| 5 | `data-service` | L8219 | Dexie 打开 + 两级缓存 |
| 6 | `scraper-service` | L9724 | 磁力/预览/女优抓取队列 |
| 7 | `history-service` | L10723 | 历史记录 |
| 8 | `site-service` | L11818 | 站点识别与生命周期 |
| 9 | `magnet-service` | L12007 | 磁力任务队列（16 并发） |
| 10 | `preview-service` | L12364 | 预览 blob 缓存 |
| 11 | `portal-service` | L13255 | 门户外链 |
| 12 | `selection-service` | L14484 | 批量选择集 |
| 13 | `ui-manager` | L15557 | 卡片/详情装配总控 |
| 14 | `supabase-provider` | L15970 | Supabase 同步通道 |
| 15 | `webdav-provider` | L16345 | WebDAV 同步通道 |
| 16 | `sync-service` | L16742 | 同步门面（调度/锁/恢复） |
| 17 | `cleanup-service` | L16784 | 墓碑与缓存 GC |
| 18 | `menu-service` | L16819 | 油猴菜单 |
| 19 | `migration-service` | L16990 | v1 存储迁移 |
| 20 | `backup-service` | L17329 | 备份导入导出 |
| 21 | `quickbar` | L18188 | FAB 快捷栏 |

### 3.3 事件总线 `CoreEvents`（L741–L770）

`CoreEventsImpl` 是一个**同步**、无优先级、无异步派发的事件中心。

| 成员 | 行号 | 行为 |
|---|---|---|
| `handlers` | L742 | `Map<string, Set<Function>>` |
| `on(event, handler)` | L743–L749 | 返回解绑闭包（`Set.delete`），便于 `_unsubs.push(...)` |
| `emit(event, payload)` | L756–L768 | 同步遍历，**每个 handler 独立 try/catch**，单个异常只 `error` 不影响其它 |
| 实例 | L770 | `const CoreEvents = new CoreEventsImpl()` |

**全事件名表（34 个，L704–L739）**：

| 事件 | 常量 | 主要发出方 | 主要监听方 |
|---|---|---|---|
| `app:bootstrap` | `BOOTSTRAP` | 启动流程 | — |
| `app:services-ready` | `SERVICES_READY` | 容器 | — |
| `app:ui-ready` | `UI_READY` | `main()`（L18340） | `MagnetService`、`HistoryManager` |
| `app:state-changed` | `STATE_CHANGED` | 状态代理 | `GridService` 等 |
| `ui:theme-changed` | `THEME_CHANGED` | 主题检测 | — |
| `ui:language-changed` | `LANGUAGE_CHANGED` | 状态代理（`language`） | `SettingsPanel`、`QuickBar` |
| `ui:grid-changed` | `GRID_CHANGED` | 设置页 Select | `GridService` |
| `sync:status-changed` | `SYNC_STATUS_CHANGED` | 各 provider | — |
| `history:loaded` | `HISTORY_LOADED` | `HistoryService.load()` | `BaseSite`、`HistoryManager`、`UIManager` |
| `history:added` | `HISTORY_ADDED` | `HistoryService.add` | `UIManager` |
| `history:removed` | `HISTORY_REMOVED` | `HistoryService.remove` | `UIManager` |
| `history:cleared` | `HISTORY_CLEARED` | `HistoryService.clear` | — |
| `site:reset` | `SITE_RESET` | `SiteService.bootstrap` | `ViewStore.clear`、`ComponentRegistry.clear` |
| `site:ready` | `SITE_READY` | `SiteService` | `UIManager`（触发首轮扫描） |
| `magnet:found` | `MAGNET_FOUND` | `MagnetService` | `UIManager.handleMagnetResult` |
| `magnet:failed` | `MAGNET_FAILED` | `MagnetService` | 同上 |
| `card:ready` | `CARD_READY` | `CardEnhancementService` | `UIManager` |
| `view:state-changed` | `VIEW_STATE_CHANGED` | `ViewStore.set` | `ComponentRegistry.notify` |
| `collection:health-progress` | `COLLECTION_HEALTH_PROGRESS` | 诊断 | — |
| `collection:updated` | `COLLECTION_UPDATED` | 数据变更 | `SyncScheduler`、Data 页 |
| `collection:stats-changed` | `COLLECTION_STATS_CHANGED` | 统计 | — |
| `collection:export` | `COLLECTION_EXPORT` | 导出 | — |
| `collection:import` | `COLLECTION_IMPORT` | 导入 | — |
| `ui:show-toast` | `SHOW_TOAST` | 各服务 | `Toast` 事件桥 |
| `ui:open-settings` | `OPEN_SETTINGS` | 菜单、快捷栏 | `SettingsPanel.show` |
| `ui:panel-opened` | `PANEL_OPENED` | 设置面板 | `QuickBar`（隐藏） |
| `ui:panel-closed` | `PANEL_CLOSED` | 设置面板 | `QuickBar`（恢复） |
| `history:changed` | `HISTORY_CHANGED` | `HistoryService`（非 remote） | `HistoryManager`、`SyncScheduler` |
| `ui:filter-counts-changed` | `FILTER_COUNTS_CHANGED` | `FilterManager` | `QuickBar`（计数气泡） |
| `ui:config-changed` | `CONFIG_CHANGED` | 状态代理（`cardPrimaryActions`） | `EnhancedCard`（重排动作） |
| `selection:changed` | `SELECTION_CHANGED` | `BatchSelectionService` | `BatchBar`、`EnhancedCard` |
| `card:discovered` | `CARD_DISCOVERED` | `BaseSite.processCard` | `CardEnhancementService` |
| `view:refresh-requested` | `VIEW_REFRESH_REQUESTED` | — | `CardEnhancementService.refreshAll` |
| `site:detail-enhancement-requested` | `DETAIL_ENHANCEMENT_REQUESTED` | `BaseSite.initDetailMode` | `DetailOrchestrator` |

### 3.4 跨标签通信（L772–L822）

`MessagingServiceImplementation` 用 `BroadcastChannel` 做同源多标签广播，注册名 `messaging-service`。

| 项 | 值/行号 | 说明 |
|---|---|---|
| 频道名 | `"fc2-enhanced-sync"`（`SYSTEM_KEYS.MESSAGING_CHANNEL`） | 与 `STORAGE_KEYS` 无关 |
| `tabId` | L781 `Math.random().toString(36).substring(2,11)` | 9 位随机串，用于自消息过滤 |
| 消息类型 | `SETTING_UPDATE` / `HISTORY_UPDATE` / `UI_REFRESH`（L773–L778） | 只有三类 |
| 消息体 | `{type, payload, sourceTabId}` | L801–L805 |
| 自过滤 | `msg.sourceTabId === tabId` 直接 return（L792） | 防回声 |
| `onInit` | L787–L796 | 建频道，注册 `onmessage`，推入 `_unsubs` |
| `broadcast` | L797–L808 | 懒建频道（懒加载容忍 `BroadcastChannel` 不存在） |
| `onMessage(handler)` | L809–L812 | 返回删除闭包 |

**双通道的必要性**：`BroadcastChannel` 只在同源、同浏览器、页面存活的标签间工作；`GM_addValueChangeListener` 能跨到油猴存储层，覆盖"标签刚打开"和"跨设备同步回来后本地写入"两种场景。两者内容重叠时，下游 `StateService` 用"值是否相等"去重（见 7.4）。

### 3.5 状态代理 `StateService`（L1525–L1831）

`State` 不是普通对象，而是一个 `Proxy` 包装的单例，`State.proxy` 是它对外暴露的读写面。

```
createDefaultAppState()  ──┐
createStoredAppState()   ──┼→ createStateProxy() → Proxy(get/set 拦截)
hydrateSensitiveState()  ──┘        │
                                    ├→ createPersistState()  (debounce 300ms 写 settings_v1)
                                    ├→ MessagingService.broadcast({prop, value})
                                    └→ CoreEvents.emit(STATE_CHANGED / LANGUAGE_CHANGED / CONFIG_CHANGED)
```

- `get` 拦截：数组返回**副本**（防止外部 `push` 绕过 setter）；其余直读。
- `set` 拦截：未知属性只 `Reflect.set`，不持久化、不广播；值相同（对象用 `JSON.stringify` 比）直接返回；`syncStatus` 只发事件不落盘；其余走持久化 + 广播 + 事件。
- 详见 7（状态管理）。

### 3.6 站点插件模型

每个站点是一个**纯配置对象**（不是 class），由 `BaseSite` 模板方法消费：

```
SiteConfig = {
  name, hostnames, listOnDetail, listOnDetail?,
  detectContext(),                       // → PageContext
  list: {                                // 列表页
    containerSelector, gridContainerSelector?, cardSelector,
    mutationObserverTarget: "container" | undefined,
    observeMutations?: false,
    shouldProcessCard(card), identityKey(card),
    extractor(card) → data | Promise<data>,
    postProcess?(hostCard, el, newCard, data, classes),
    getExtraUi?(card) → { preservedIconsHTML }
  },
  detail: {                              // 详情页
    triggerSelector, mainImageSelector,
    customDetailAction(el, obs) → {
      mode: "card" | "toolbar",
      anchorElement,
      idExtractor(), metadataExtractor(id, type),
      onMounted?(id, type, containers, api),
      mountOptions: { width, maxWidth, primaryActionsOverride, skipDefaultServices }
    }
  }
}
```

`BaseSite`（L11476–L11676）负责：上下文判定、列表观察、幂等守卫、并发去重、卡片提取、事件派发、SPA 重初始化。适配器只负责最后一步"怎么从这张原生卡片里取 id/标题/封面/女优"。

### 3.7 生命周期与数据流（列表页一卡片的完整旅程）

```
1. 宿主站渲染原生卡片
2. SiteListObserver 捕获新增节点（容器模式）或 DomObserver 全局广播（全局模式）
3. BaseSite.processCard 守卫链：
     容器归属 → 嵌套守卫 → 已处理守卫 → shouldProcessCard
     → SourceKeyManager 去重（60s / 3000 键）→ data-enh-rebuilding
4. list.extractor(card) 取数据（可能是 async，如 fc2cmadb 等懒加载 2500ms）
5. 打标：data-enh-processed + class card-rebuilt + hostGuard.markProcessed
6. markGridContainer 打 data-enh-grid-container（供 GridService 生成 grid CSS）
7. CoreEvents.emit(CARD_DISCOVERED, {id,type,data,host,extraUi,postProcess})
8. CardEnhancementService.enhance:
     ViewStore.set(isSearching=true) → UIBuilder.createEnhancedCard
     → postProcess 钩子 → host.replaceChildren(新卡片)
     → applyFilters（is-censored / is-viewed / hide-no-magnet）
     → emit(CARD_READY)
9. UIManager 收到 CARD_READY：
     GlobalCardOrchestrator.observe（IntersectionObserver, rootMargin 200px）
     → 进入视口 150ms 后 → applyCardFilters
     → 需要预览则 setupLazyResources（mouseenter/focusin 触发）
     → enableMagnets ? MagnetService.fetchMagnet : handleMagnetResult(null)
10. MagnetService：队列 → ScraperService.fetchMagnets → 命中则 MagnetButton 注入
     → GlobalFilterManager.applyCardVisibility(card, true)（立刻解除 no-magnet 隐藏）
11. HistoryService 记录 → FilterManager 重算计数 → body.dataset 三计数 → QuickBar 气泡
```

### 3.8 幂等与并发防护（四层）

脚本要面对"宿主站点用 MutationObserver 频繁重渲染"，因此必须防重复重建。共有四层防护，**顺序即优先级**：

| 层 | 机制 | 位置 | 作用域 |
|---|---|---|---|
| 1 | `data-enh-rebuilding="true"` 属性锁 | L11559 / L11653 | 单卡片重建过程 |
| 2 | `SiteHostGuard`（`WeakSet` + `data-enh-card-host="1"` + `data-enh-processed="true"` + `card-rebuilt` 类） | L11253–L11299 | 宿主节点 |
| 3 | `SourceKeyManager`（60s 窗口 / 3000 键上限） | L11195–L11251 | 来源身份（URL 派生 key） |
| 4 | `ComponentRegistry` + `DomObserver` GC | L12656–L12767 | 已挂载组件实例 |

其中 `SiteHostGuard.isAlreadyProcessed` 还承担**清理重复卡片**的职责：若宿主内部已存在 ≥2 个 `.processed-card`，会 `remove()` 掉第 2 个起的所有节点（L11273–L11279），并把宿主标为 `card-rebuilt`。

---

## 4. 功能总览表

按六大类归并，每项一句"做什么"，详细机制见第 5 章。

### 4.1 卡片重建

| 功能 | 一句话 |
|---|---|
| 原生卡片 → 增强卡片 | 用统一的 flex 卡片替换宿主 DOM，保留站点徽章、原生 meta、女优信息（`EnhancedCard` L14486） |
| 6 个主操作按钮 | 番号复制、已看切换、播预览、图集、磁力复制、门户外链；其余沉入「更多」菜单（`createEnhancedCardView` L13724+） |
| 三档密度 | `minimal` / `balanced` / `immersive`，由 body 类 `card-density-*` 驱动 CSS（L6950+） |
| 网格重排 | `GridService` 生成 `display:grid` 样式注入 `<style id="fc2-modern-grid-style">`，按 `userGridColumns` 与断点计算列数（L7797） |
| 卡片内自适应 | 容器查询 `container-type:inline-size` + `@container card (max-width:280px/160px)` 两级降级（L3987 / L4021） |
| 幂等与恢复 | 四层守卫 + 宿主徽章 HTML 序列化保活（`preserveHostBadges` L7978） |

### 4.2 磁力聚合

| 功能 | 一句话 |
|---|---|
| 自动搜索 | 卡片进入视口即入队（`MagnetService`，16 并发 + 60s 超时） |
| 双源降级 | Sukebei 批量（16 个 id 用 `|` 拼 query）→ 未命中逐条 0cili → Paipancon 仅作图集 |
| 负缓存 | 12 小时内不再重试同一 id（`{kind:"no-magnet", expiresAt}`） |
| 退避与持久化 | 每 scope 一套 GM 键记录 `until`/`level`，指数退避上限 6 级、最大 600s |
| Cloudflare 停跑 | 检测到挑战页即退避 60s，并在页面弹 Toast 提示去验证 |

### 4.3 图集预览

| 功能 | 一句话 |
|---|---|
| 静态封面 → 悬停视频 | `PreviewLogic` 用 fourhoi `preview.mp4` 做 hover 播放，`preload="auto"` + `muted/loop` |
| 热复用 | 已下载的 `<video>` 节点按 id 缓存（上限 5 个），再 hover 零网络 |
| 防盗链绕过 | `referrerpolicy="no-referrer"` + 失败时 `GM_xmlhttpRequest` 取 blob 换 objectURL |
| 图集 Viewer | 全屏幻灯片，手势缩放/左右滑翻页/下滑关闭/双击缩放/键盘 `a`/`d`/`←`/`→`/`Esc` |
| 额外图集 | Paipancon 详情页抓图（可选开关 `loadExtraPreviews`） |

### 4.4 历史与筛选

| 功能 | 一句话 |
|---|---|
| 历史记录 | Dexie `history` 表，软删 + `sync_dirty` 脏标，为云同步准备 |
| 已看/已下载 | 两种 status，卡片上切换已看（点标题也标记已看） |
| 四类过滤 | 已看 / 无磁力 / 有码（仅 Supjav）/ 已下载，通过 body 级隐藏类实现 |
| 视图状态 | `ViewStore` LRU 2000 条，存 `{isSearching,hasMagnet,hasPreviews,status,magnetUrl}` |
| 墓碑 GC | 软删满 30 天物理删除；缓存表 14 天过期清理 |

### 4.5 同步备份

| 功能 | 一句话 |
|---|---|
| Supabase 通道 | 邮箱密码登录 / JWT 自动刷新 / 脏数据 upsert / 增量分页拉取 |
| WebDAV 通道 | PROPFIND 探目录 + MKCOL 建目录 + PUT 条件写（`If-Match`）+ 412 冲突重试 + gzip |
| 合并算法 | `MergeEngine` 按 id 合并，`updated_at` 比较，等时优先本地 |
| 三重锁 | 实例 `isSyncing` → GM 时间戳锁（10s）→ `navigator.locks`（跨标签） |
| 调度 | `syncInterval`：`-1` 关 / `0` 实时（debounce 2s）/ `>0` 分钟级节流 |
| 恢复动作 | 强制推送（全标脏 + 重置时间戳 + 本地优先）、强制拉取（preferRemote） |
| 备份 v4 | 导出 `{appName,version:4,timestamp,settings,history}`；导入端 23 键白名单 + 差异预览 |

### 4.6 设置与 UI

| 功能 | 一句话 |
|---|---|
| Shadow DOM 面板 | `#fc2-enh-settings-host` → `attachShadow` → 内部 `<style>` 注入组件级 CSS |
| 四个标签页 | Data / Settings / Debug / About，进入时懒渲染 + Tab 缓存 |
| 设置页 5 分组 2 栏 | 主栏外观/过滤/增强，侧栏卡片动作/门户 |
| FAB 快捷栏 | 7 个动作按钮 + 同步状态点，可拖拽吸附左右并记忆位置 |
| 批量操作 | 选择模式 + 底部批量栏（标已看/撤销/复制番号/提取磁力） |
| 视觉系统 | `--fc2-*` 设计令牌、暗/亮双主题、9 站色调融合、玻璃拟态 + 噪点 |
| 基础设施 | Logger（脱敏/去重/节流）、CryptoService（PBKDF2+AES-GCM）、http 封装、三套重试预设 |
---

## 5. 功能详解

本章是文档主体。每一节都按「对外表现 → 代码路径 → 关键参数 → 已知限制」的顺序展开。

### 5.1 站点适配体系

#### 5.1.1 契约与注册表

`SiteRegistry`（L11002–L11014）是一个普通对象，键为站点短名，值为上节 3.6 的配置。`const SiteConfigs = SiteRegistry`（L11016）是别名，同一引用。

`createSiteRegistry(configs)`（L11738–L11745）遍历 `Object.entries`，**把键名写入 `config.name`**。这意味着适配器内部自带的 `name` 字段会被注册键覆盖——实际生效的 `name` 永远是键名（如 `fc2ppvdb`），而不是适配器里写的 `"FC2PPVDB"`。这一点在写日志和 `data-enh-site-toolbar` 属性时要注意。

`matchSiteConfig(registry, hostname)`（L11746–L11756）按注册顺序找**第一个**命中：`hostnameMatcher` 是字符串时用 `hostname.includes(...)`，是正则时用 `.test()`。

注册顺序（11 项）：

```
fc2ppvdb, fc2db, fd2ppv, fc2cmadb, supjav, tktube,
missav, javdb, sukebei, ocili, javfc2
```

`GenericSite extends BaseSite`（L11719–L11737）提供**默认 `detectContext`**：配置自带则用（try/catch 包裹，失败只 warn 后继续用默认值）；否则 path 含 `/search/` 或 query 含 `keyword=` → `Search`；path 含 `/v/`、`/detail/`、`/movie/` 或 `endsWith(".html")` → `Detail`；其余 `List`。

#### 5.1.2 `BaseSite` 生命周期（L11476–L11676）

`init()`（L11494–L11526）是主流程，顺序严格：

1. `clearSubscriptions()`
2. `await config.onBeforeInit?.()`
3. `activeContext = this.detectContext()`
4. **列表模式启用条件**：`config.list` 存在，且（context ∈ {List, Search} **或**（context === Detail **且** `config.listOnDetail`））→ `await initListMode()`
5. `context === Detail && config.detail` → `initDetailMode()`（**同步调用，不 await**）
6. `config.customInit?.()`
7. `await config.onInit?.()` → `await config.onAfterInit?.()`
8. 订阅 `State.on`：prop ∈ `["hideNoMagnet","enableMagnets","hideCensored","hideViewed"]` → `refreshVisibility()`
9. 订阅 `CoreEvents.on(HISTORY_LOADED)` → `refreshHistoryState()` + `refreshVisibility()`
10. 立即执行一次 `refreshHistoryState()`
11. 全程 try/catch，失败 `log$o.error('Init failed for ' + name)`

`initListMode()`（L11550–L11593）内部的 `process(nodes)` 是逐卡守卫流水线，顺序即优先级：

| 步骤 | 检查 | 失败动作 |
|---|---|---|
| 1 | 有 `containerSelector` 时必须 `c.closest(containerSelector)` | skip |
| 2 | `hostGuard.isNestedInsideProcessed(host)` | skip |
| 3 | `hostGuard.isAlreadyProcessed(host)` **或** `host.hasAttribute("data-enh-rebuilding")` | skip |
| 4 | `list.shouldProcessCard(host)` 为假 | skip |
| 5 | `sourceKey = list.identityKey(host)?.trim() \|\| null`；有 key 时若 `isProcessing` 或 `isRecentlyProcessed` | skip |
| 6 | 通过：`markInFlight(key)` + `host.setAttribute(data-enh-source-key, key)` + `host.setAttribute("data-enh-rebuilding","true")` + `await processCard(host)` | — |
| 7 | `processCard` 抛错 | 移除 rebuilding、`release(key, false)`、移除 source-key |

随后：`initialNodes = document.querySelectorAll(list.cardSelector)` 非空则**全量首跑**；再建 `SiteListObserver`，按 `list.mutationObserverTarget` 决定观察模式。

`processCard(card)`（L11622–L11663）：

1. `data = list.extractor(card)`；`instanceof Promise` 则 await（fc2cmadb 用）
2. 无数据：清 rebuilding / release / 清 source-key / return（**不留 processed 标记**，下次可重试）
3. 打标：`data-enh-processed="true"` + `classList.add(C.cardRebuilt)` + `hostGuard.markProcessed(card)`
4. `gridContainerSelector = list.gridContainerSelector ?? list.containerSelector`，`card.closest(...)` 后 `markGridContainer()` 写 `data-enh-grid-container="1"`
5. `extraUi = list.getExtraUi?.(card) ?? {}`
6. `CoreEvents.emit(CARD_DISCOVERED, {id, type, data, host: card, extraUi, postProcess})`；`postProcess` 仅在 `list.postProcess` 存在时才出现在 payload 里
7. `card.dataset.id = data.id`
8. 清 rebuilding、`release(key, true)`（标记已处理）

`initDetailMode()`（L11594–L11621）：定义 `check()`——`document.querySelector(detail.triggerSelector || detail.mainImageSelector || "")`；命中且无 `data-enh-processed` 时**先同步打标**（防 MutationObserver 重入），再 `Promise.resolve(detail.customDetailAction(target, obs))`；结果非空 → `emit(DETAIL_ENHANCEMENT_REQUESTED, {siteName, config: result, observer: obs})`；失败则 `error` 日志 + **移除 `data-enh-processed`**（允许重试）。最后建 `MutationObserver(check)` 观察 `document.body`，并手动 `check()` 一次。

> 设计意图：详情页的增强目标经常是"异步注入"的（播放器懒加载）。用 body 级 MutationObserver + 一次性打标，既能在目标出现时立即动作，又不会重复挂载。

#### 5.1.3 fc2ppvdb（L8232–L8328）

主站，也是功能最完整的适配器。

**上下文判定**（`detectContext`）：

| 路径 | 结果 |
|---|---|
| `/^\/articles\/\d+/` | `Detail` |
| `/^\/actresses\/\d+/` | **`Search`**（注意不是 `Detail`） |
| 其余 | `List` |

女优页被判成 `Search`，因此会走列表模式——女优页上整页都是同一个女优的作品，脚本用一个 `globalActress` 变量在整页共享女优信息，避免每次重新抓。

**关键常量**：

| 常量 | 值 |
|---|---|
| `FC2PPVDB_ACTRESS_PAGE_NAME` | `.sm\:w-11\/12.text-white` |
| `FC2PPVDB_PRESERVED_BADGES` | `.float .icon, .badges span, span.absolute.top-0.right-0, svg.absolute.top-0.right-0` |

`getFc2ppvdbActressPageName()` 先试上面的选择器，失败回退 `document.title.split(" - ")[0]` 再去掉尾部 `/\s*女優\s*$/`。

**列表提取规则**：

| 字段 | 取法 |
|---|---|
| 容器 | 4 段逗号备选，首选 `#actress-articles .flex.flex-wrap:not(.flex-end):not(.flex-between)` |
| 卡片 | `.flex.flex-wrap > div:not(.card-rebuilt)` |
| `identityKey` | 归一化 `href` 后小写 |
| `id` | 链接里的数字，或 `span.absolute.top-0.left-0` 的文本 |
| `actress` | **`globalActress \|\| writer`**；`writer` 取 `a[href^="/writers/"]` |
| `title` | 依次 `a.title-font` → `div.mt-1 a.text-white` → `h2 a` → `a[href*="/articles/"][title]` → 兜底 `FC2-PPV-<id>` |
| `primaryImageUrl` | `EXTERNAL_URLS.FOURHOI_COVER`（id `padStart(7,"0")`） |
| `previewSlug` | `resolveListPreviewSlug("fc2", id, "fc2-ppv-<id>")` |

**详情页**：

- `mainImageSelector: div.lg\:w-2\/5`
- `customDetailAction` 返回 `mode:"card"`
- `idExtractor`：`.work-title` 文本 → 回退 `location.href`
- `metadataExtractor`：`#article-info h2` / `.actress-name`
- `mountOptions: { primaryActionsOverride: ["id","viewed","magnet"], width: "" }` —— **主站详情卡片只保留 3 个主操作**（无 play/preview/external）
- `onMounted` 写 `Repository.cache.set("actress_<id>", actress)`

#### 5.1.4 fc2db（L8330–L8413）

| 项 | 值 |
|---|---|
| `hostnames` | `["fc2db.net"]` |
| 上下文 | 只有 `Detail` / `List`（无 Search） |
| 容器 | `.grid.gap-4:not([class*="minmax"]), #rec-carousel`，另设 `gridContainerSelector` 区分主网格与推荐轮播 |
| 卡片 | `.bg-card:not(.card-rebuilt), .rec-carousel__slide:not(.card-rebuilt)` |
| 女优 | 列表页女优页强制 `""`（该站女优信息不在卡片上） |
| 封面 | `primaryImageUrl = imageUrl`（**不用 Fourhoi 替换**） |
| 标题 | `.mt-1.font-bold` → `.rec-carousel__title` → `h3 a` → `h3` |
| 详情标题回退 | 分隔符是 **`–`（长破折号 U+2013）** 而非 `-` |

最后一条是很实际的细节：fc2db 的 `document.title` 用长破折号分隔，若按普通连字符 `split("-")` 会切不开。

#### 5.1.5 fd2ppv（L9726–L9877）

功能第二完整的适配器，特色是**女优头像/标签/多图轮播**。

**常量**：`FD2PPV_PRESERVED_BADGES = ".float i, .float .icon, .badges span, span.absolute.top-0.right-0, .artist-tags a"`。

**辅助函数**：

| 函数 | 行为 |
|---|---|
| `extractActresses(card)` | 从 `.artist-avatar-container a` 取 `{name, avatarUrl, url}`；名字优先 `a h4`，回退 `img[alt]`，再回退 `img.title` |
| `extractTags(card)` | 先取 `.float i, .float-icons i, .badges i` 的 `title` 属性去重，再追加 `.artist-tags a` 文本 |

**`onInit`**：调用 `ScraperService.resetFD2Backoff()`——**每次进站就清退避**，因为用户主动访问该站说明网络环境已恢复。

**上下文判定**：用路径分段，`articles/<纯数字>` → `Detail`。

**轮播图优选**（L9787–L9794）：`.carousel-slide img` 中优先 `dataset.src` 含 `"ppvdatabank.com"` 或 `src` 含 `"ps1.webp"` 的那张。这是"多图里挑封面"的启发式规则。

**图片三段受开关控制**：

| 字段 | `replaceFc2Covers` 关 | `replaceFc2Covers` 开 |
|---|---|---|
| `primaryImageUrl` | 原图 | 原图 |
| `imageUrl` | 原图 | `FOURHOI_COVER` |
| `fallbackImageUrl` | 原图 | `PAIPANCON_COVER` |

**`postProcess`**：把宿主 `.stats` 克隆插入新卡 `info-area` 的 `.card-action-row` 之前，保留站点原生统计信息。

**详情页**：`mainImageSelector: .work-image-large`；`idExtractor` 三级回退（`location.href` → `.work-title` → `.work-meta-value a[href*="article"]` 经 `parseVideoId`）；`metadataExtractor` 标题 `.work-brief` → `.work-title` → `document.title.split("|")[0]` 再 `.replace(/\d{7,8}/,"")` 剔番号；女优 4 级回退，其中第 4 级是**按标签文本等于 `"賣家"` 找 `nextElementSibling` 的 `a`**（`PATTERNS.FD2PPV_SELLER_MARKER`）；`mountOptions` 只有 `{width:""}`，**没有 `primaryActionsOverride`**。

#### 5.1.6 fc2cmadb（L9879–L10061）

最复杂的适配器，因为它要对付**懒加载**。

**图片工具链**：

| 函数 | 作用 |
|---|---|
| `normalizeFc2cmadbLabel` | 去冒号与空白，用于表头比对 |
| `getFc2cmadbFieldCell(...labels)` | 遍历 `table tr`，用 th 文本归一后比对，返回对应 td |
| `getFc2cmadbFieldText(...labels)` | 取上面 cell 的文本，**优先 `a` 的文本** |
| `getFc2cmadbTags()` | 取 `タグ` 行的所有 `a` 文本 |
| `isFc2cmadbPlaceholderImage` | 正则 `/(?:^\|\/)/no-image\.(?:jpe?g\|png\|webp)(?:[?#].*)?$/i` |
| `normalizeFc2cmadbImageUrl` | 先剥 CSS `url(...)` 包裹，过滤空/`"none"`/`data:image`/pixel.gif/占位图，再 `new URL(raw, location.href).href` + `cleanImageUrl` |
| `getFc2cmadbSrcsetImage` | 按逗号拆 srcset，每段取空白前 URL，**`.pop()` 取最后一档**（最大尺寸） |
| `getFc2cmadbOriginalImage(root, opts)` | 依次收 `data-original → data-src → data-lazy-src → data-webp → src`，再 srcset，再内联 `style.backgroundImage`，最后 computed `backgroundImage`（try/catch） |

**页面级图片索引**：模块级 `fc2cmadbImageIndex` 是 `Map<id, url>`，扫描页面所有 `a[href*="/articles/"]` 建索引；未命中时**清空并重建一次**（避免首次扫描时卡片尚未渲染导致永久失效）。

**懒加载等待 `waitForFc2cmadbCardImage(card, id, timeoutMs = 2500)`（L9948–L9979）**：

1. 定义三级取图：`real = 卡片原图 || 索引图`；`any = real || 允许占位的卡片图`
2. 若 `real` 已存在 → 立即返回
3. 若环境无 `MutationObserver` → `setTimeout` 后回退
4. 否则 `new MutationObserver(finish)`，监听 `{childList:true, subtree:true, attributes:true, attributeFilter:["src","srcset","data-original","data-src","data-lazy-src","data-webp","style"]}`
5. `finish` 幂等：`disconnect()` + `clearTimeout()`

**默认超时 2500ms** 是权衡结果：太短抓不到懒加载图，太长会让首屏卡片拖尾。

**适配器主体**：

| 项 | 值 |
|---|---|
| `cardSelector` | `.card.card-sm:not(.card-rebuilt):has(a[href*="/articles/"])`（用 `:has()` 限定必须有文章链接） |
| `extractor` | **async** |
| 图片逻辑 | `replaceFc2Covers` 真 → 同步 `getFc2cmadbOriginalImage \|\| getFc2cmadbIndexedImage`；否则 `await waitForFc2cmadbCardImage` |
| 女优/作者 | `a[href*="/writers/"]`（**列表页把 writer 当 actress**） |
| 详情主图 | `main a[href*="adult.contents.fc2.com/article/"] img, main img.object-contain` |
| anchor 回溯 | `img.closest(".flex.justify-center") \|\| img.closest(".flex") \|\| img.parentElement \|\| cont` |
| 详情 id | `location.href` → 表格 `ID` 字段 → `h1` 文本 |
| 详情女优 | `女優` → 回退 `販売者`（日文表头） |
| 详情 tags | `タグ` 行 |

#### 5.1.7 supjav（L10064–L10213）

Supjav 的详情页是**扁平兄弟流**，不是嵌套结构，因此该适配器用手写"向后探测"代替 CSS 后代选择器。

**选择器常量**：

| 常量 | 值 |
|---|---|
| `SUPJAV_LIST_CONTAINERS` | `.posts.clearfix, .posts` |
| `SUPJAV_TITLE_TRIGGER` | `.archive-title h1, h1.entry-title, .post-title h1` |
| `SUPJAV_TITLE_BLOCK` | `.archive-title, .post-title` |
| `SUPJAV_MEDIA_BLOCK` | `#player-wrap, #player-wrap.player-wrap, .player-wrap, #dz_video, .video-container, .entry-content .video-player` |
| `SUPJAV_VIEW_BLOCK` | `.dz_view` |
| `SUPJAV_POST_META` | `.post-meta.clearfix` |
| `SUPJAV_EXCLUDE_SELECTORS` | `.recommend, .swiper-slide-duplicate` |

**`findNextSiblingMatching(element, selector)`（L10071–L10083）**：从 `nextElementSibling` 起向下遍历，命中返回；**遇到 `SUPJAV_TITLE_BLOCK` 或列表容器立即中断**——这是"跨条目边界保护"，防止探测到下一个视频区块。

**`resolveSupjavDetailContext(titleEl)`（L10084–L10092）**：依次求 `mediaBlock` → `viewBlock` → `postMeta`，`anchor = postMeta || viewBlock || mediaBlock || titleAnchor`。

**上下文判定**（L10097–L10107）：

1. path 含 `/search/` 或 query 含 `s=` → `Search`
2. 剥离语言前缀 `^\/(zh|en|ja)\/`
3. 分段长 1 且匹配 `/^\d+\.html$/` → `Detail`
4. 分段长 1 且不是 `new` 且不在 `["popular","maker","cast","tag","category"]` → `Detail`
5. 其余 `List`

**列表 `postProcess`（L10151–L10183）** 三件事：

1. **有码标记**：`data.title.includes("[有]") || card.innerText.includes("有码")` → 给宿主与新卡同时加 `is-censored`
2. **原生 meta 迁移**：`card.querySelector(".meta")` 克隆后插入新卡 `info-area`、`.card-action-row` 之前
3. **按播放量排序**（受 `supjavSortByViews` 控制）：容器首次置 `display:flex; flexWrap:wrap`；播放量元素 `meta.querySelector(".date, .pv, .views, .stats") || meta`；正则 `/([\d,.]+)[kKmM]?\s*(?:Views|views|播放)/`；剔除千分位逗号后 `parseFloat`，含 `k` 乘 1e3、含 `m` 乘 1e6；`views > 0` 时 `card.style.order = String(-Math.round(views))`——**用负值 order 实现降序**（CSS `order` 只能升序，取负即反转）。

**详情页**：`customDetailAction` 先 `await new Promise(r => setTimeout(r, TIMING.SCRIPT_INJECTION_DELAY))`（400ms，等播放器脚本注入）再探测；返回 `mode:"toolbar"`；`onMounted` 在 `type === "fc2"` 时 `fetchActressFromFD2` 并 `api.addActressButton`。

#### 5.1.8 tktube（L10216–L10327）

**常量与工具**：

| 名称 | 值/行为 |
|---|---|
| `TKTUBE_LIST_CONTAINERS` | `.list-videos .margin-fix` |
| `TKTUBE_CARD_SELECTOR` | 上面容器 `> .item:has(a[href*="/videos/"]):not(.card-rebuilt)` |
| `TKTUBE_DETAIL_TITLE` | `.headline h1, h1` |
| `extractTktubeVideoInfo(text, url)` | 先 `parseVideoId`；失败则用 `/fc2[^\d]*(?:ppv[^\d]*)?(\d{5,8})/i` 从 `text + " " + url` 抓 FC2 号 |
| `getTktubeImageUrl(img)` | `data-webp` → `data-original` → `data-src` → `getBestImageSource` |

**上下文判定**：剥离 **12 种语言前缀** `^\/(zh|en|ja|fr|es|pt|ru|tl|th|ms|vi|ko)\/`；`/^\/videos\/\d+\//` → `Detail`；含 `/search/` → `Search`；否则 `List`。

**列表提取**额外字段：`customClass:"tktube-card"`、`nativePreviewOnly:true`、`nativePreviewUrl: img[data-preview]`、`nativeWebpUrl: img[data-webp]`、`thumbnailClass:"thumb"`。

**`postProcess`（L10285–L10297）**：取 `Array.from(card.querySelectorAll(".wrap")).filter(row => row.closest("a") === sourceLink)`——**只挑属于本卡片链接的原生 meta 行**，逐行 `cloneNode(true)` + 加类 `tktube-native-meta`，插入 `info-area` 中 `.card-action-row` 之前。

`nativePreviewOnly: true` 意味着该站**只用宿主自带的 `data-preview` 视频**，不去 fourhoi 拉预览——这是省流量设计（见 5.4.2 的 `isNativePreviewOnly` 判定）。

#### 5.1.9 missav（L10329–L10476）

难点是**与 Alpine.js 共存**。该站用 Alpine 的 `x-for`/`x-show`/`x-text` 指令渲染列表，脚本重建卡片会破坏 Alpine 的绑定链。

**常量**：

| 常量 | 值 |
|---|---|
| `MISSAV_LIST_BLACKLIST` | `["search","new","actress","maker","dm","genres","series","tags","makers"]` |
| `MISSAV_TITLE_SELECTORS` | `a.text-secondary, a.hover\:text-primary, div.my-2 a, div.mt-1 a, .video-title a, .thumbnail + div a` |
| `MISSAV_FALLBACK_LINK_SELECTORS` | `a[href*="/fc2-ppv-"], a[href*="/en/"], a[href*="/ja/"], a[href*="/cn/"]` |
| `MISSAV_HOST_TAG_SELECTORS` | `a[x-show*="has_chinese_subtitle"], a[x-show*="has_english_subtitle"], a[x-show*="is_uncensored_leak"]` |

**工具函数**：

| 函数 | 逻辑 |
|---|---|
| `getMissavLastSegment(path)` | `split("/").filter(Boolean)` 取末段小写 |
| `isMissavDetailPattern(seg)` | `/^(fc2-ppv-\|[a-z0-9]{2,20}-)\d+/i` **或** `/^[a-z0-9]{15,}$/`（15+ 位无分隔 hash 型番号） |
| `isMissavBlacklistedListPath(segs)` | 任一段以黑名单词**前缀**匹配即真（`startsWith`） |
| `shouldSkipMissavCard(card)` | 排除 `closest('[x-for*="recommend"]')`、`closest('[x-for*="trending"]')`、`querySelector('[x-text*="item."]')`、**`card.hasAttribute("x-show")`**（Alpine 模板占位节点） |
| `resolveMissavPreviewSlug(video, fallback)` | 从 `video.dataset.src`/`video.src` 用 `/fourhoi\.com\/([^/]+)\/preview\.mp4/` 抓 slug |
| `resolveMissavHostTags(card)` | 取三个 `x-show*` 标签锚点文本，trim 后过滤空 |

**`postProcess`（L10433–L10436）** 是 Alpine 冲突的核心处理：

```js
card.removeAttribute("x-data");                                  // 断开 Alpine 根绑定
card.addEventListener("mouseenter", e => e.stopPropagation(), true); // 捕获阶段拦截宿主 hover 预览
```

第一句让 Alpine 不再把这张卡当组件根；第二句在**捕获阶段**拦截 `mouseenter`，阻止宿主自己的悬停预览逻辑（因为脚本要用自己的 `PreviewLogic`）。

**提取过滤**：`info.id.length < 5 && type === "fc2"` 直接丢弃（L10406）——防止 4 位以下的伪 FC2 号被当成番号。

**`articleUrl`** 用 `anyLink.href.split("#")[0]` 去 hash。

**详情页**：`triggerSelector: 'div[x-data*="player"], div.player-container, h1.text-base, div.mt-4'`；`metadataExtractor` **仅当 `type === "jav"`** 才从 `div.mt-4, div.text-secondary, main` 内 `a[href*="/actresses/"]` 批量取女优名。

#### 5.1.10 javdb（L10725–L10861）

**工具函数**：

| 函数 | 行为 |
|---|---|
| `getJavdbMagnetLinks()` | `#magnets-content a[href^="magnet:?"]` 全量返回 |
| `bindJavdbNativeHistoryButton(sel, id)` | 取首个匹配按钮，无 `data-hooked` 时打标并绑 `click → HistoryService.add(id)`（**接管站内"已看"按钮**） |
| `backfillJavdbActressForFc2(id, actress, el, api)` | `actress` 已存在则返回；否则 FD2 反查，命中则 `api.addActressButton` |
| `attachJavdbNativeMagnets(...)` | 有原生磁力：**第 1 条**写入 `Repository.cache.set(id, href)` 并挂磁力按钮；**第 2–3 条**（`slice(1,3)`）挂到 links 容器；无原生磁力则 `await api.attachFetchedMagnet?.(...)` |

**上下文**：含 `/search/` 或 query 含 `q=` → `Search`；`path.startsWith("/v/")` → `Detail`；否则 `List`。

**列表**：容器 `.movie-list, .tile-images:not(.preview-images)`；卡片 `.item:not(.card-rebuilt), .tile-item:not(.card-rebuilt)`；链接解析用「可能是自身也可能是后代」的写法：`card.matches('a.box, a.tile-item, a[href^="/v/"]') ? card : card.querySelector(...)`。

**标题去番号**（L10780–L10784）：克隆 `.video-title`，`clone.querySelector("strong")?.remove()` 后再取 `textContent.trim()`——因为站点把番号放在 `<strong>` 里，直接取文本会把番号混进标题。

**详情**：`mainImageSelector: ".column-video-cover"`、`mode:"card"`、**`skipDefaultServices: true`**（跳过默认服务链，磁力/预览全部自管）；`metadataExtractor` 只给 `{id, type, title, primaryImageUrl, articleUrl}`（**无 actress/tags**）；`mountOptions: {maxWidth:"100%", width:""}`；`onMounted` 顺序：女优名 → `addPreviewButton` → `attachJavdbNativeMagnets` → fc2 反查 → 绑两个原生已看按钮（`form.button_to[action*="/reviews/watched"] button` 与 `button.js-watched-video`）。

#### 5.1.11 javfc2（L10897–L10999）

宿主是 Bootstrap 3 + Owl Carousel 的老式页面，因此适配器最长、补丁最多。

| 项 | 值 |
|---|---|
| `JAVFC2_PRESERVED_BADGES` | `.video_quality span` |
| 上下文 | path 含 `/watch/` → `Detail`，否则 `List` |
| 容器选择器 | **16 段并集**（全文最长）：`#movie-details .row`, `.movie-container`, `.owl-stage`, `.movie-list-container .row`, `.similler-movie .row`, `.similar-movie .row`, `#main-content .row`, `.main-content .row`, `#hot .row`, `#section-opt .row`, `#latest-all .row`, `#latest-all-all .row`, `div[id^="section-"] .row`, `div[id^="latest-"] .row`, `.col-md-9 .row`, `.col-md-12 .row` |
| `cardSelector` | `.latest-movie-img-container, .movie-img, .item` |
| `identityKey` | **原始 href 不归一不小写**（与其他站不同） |
| 标题择优 | `altText.length > linkText.length ? altText : linkText` —— **取更长者**，因为 `img.alt` 常含完整番号+标题 |
| 详情主图 | `#info img, meta[property="og:image"]` |
| 详情触发 | `#player-div` |

**`onMounted` 特有点（L10980–L10996）**：

1. 女优写缓存 `Repository.cache.set("actress_" + id, actress)`
2. **DOM 重排**：若 `playerDiv` 内存在 `.video-js, #play`，则 `videoJs.after(containers.mainElement)`，否则 `playerDiv.after(...)`——把增强卡片**插到播放器之后**（而不是替换任何节点）
3. fc2 类型 → FD2 反查女优 → `addActressButton`

#### 5.1.12 存根适配器：sukebei / ocili

| 适配器 | `hostnames` | 行为 |
|---|---|---|
| `sukebei`（L10863–L10878） | `["sukebei.nyaa.si"]` | `detectContext` 恒 `List`；容器 `table.torrent-list tbody`、卡片 `tr`、**`extractor: () => null`**；`detail.customDetailAction` 是空 async 函数（no-op） |
| `ocili`（L10880–L10895） | `["0cili.org","0cili.cc"]` | 与 sukebei 完全同构 |

它们存在的意义不是抓数据，而是**让脚本识别"这是抓取源站点本身"**，从而不往这些页面注入卡片逻辑（`extractor` 恒返回 null，`processCard` 走到第 2 步就 return）。真正的抓取走 `ScraperService` 的 HTTP 路径（5.3）。

注意 `ocili` 的 hostnames 是 `0cili.org`/`0cili.cc`，而 `SCRAPER_URLS.OCILI_SEARCH` 用的是 `0cili.eu`——**三个域名并存**，抓取走 `.eu`，站点识别走 `.org`/`.cc`。

#### 5.1.13 站点差异速查表

| 站点 | 列表容器主选 | 卡片主选 | 详情模式 | 特有处理 |
|---|---|---|---|---|
| fc2ppvdb | `#actress-articles .flex...` | `.flex.flex-wrap > div` | card | 女优页判 Search；3 主操作覆盖 |
| fc2db | `.grid.gap-4` / `#rec-carousel` | `.bg-card` / `.rec-carousel__slide` | — | 不用 Fourhoi 封面；长破折号 |
| fd2ppv | （3 段） | （3 段） | card | 轮播图优选；女优 4 级回退；卖家兜底 |
| fc2cmadb | （1 段） | `.card.card-sm:has(a)` | card | async extractor；2500ms 懒加载等待 |
| supjav | `.posts.clearfix` | `.post:has(a.img)` | toolbar | 兄弟节点探测；负 order 排序；有码标记 |
| tktube | `.list-videos .margin-fix` | `.item:has(a[href*="/videos/"])` | toolbar | 12 语言前缀；nativePreviewOnly |
| missav | `main, div.grid...` | 6 段并集 | toolbar | 断 Alpine `x-data`；15+ 位 hash 番号 |
| javdb | `.movie-list` | `.item` / `.tile-item` | card | skipDefaultServices；接管原生已看 |
| javfc2 | 16 段并集 | `.latest-movie-img-container` | toolbar | 修 Owl Carousel；播放器后插入 |
| sukebei | `table.torrent-list tbody` | `tr` | no-op | 存根 |
| ocili | `table.torrent-list tbody` | `tr` | no-op | 存根 |
### 5.2 卡片重建（EnhancedCard）

卡片重建是全脚本最核心的可视产出：把站点原始卡片（一张 `<a>` 包一张图 + 一段文本）整体替换为统一结构，同时保留原生信息、注入 6 类操作。

#### 5.2.1 一次重建的完整调用链

```
SiteListObserver 发现节点
  → BaseSite.processCard()                       L11622
    → config.list.extractor(card)                （各站适配器）
    → card.dataset.id / classList.add(card-rebuilt) / hostGuard.markProcessed()
    → CoreEvents.emit(CARD_DISCOVERED, {...})    L11642
      → CardEnhancementService.enhance()         L15152
        → ViewStore.set(id,"isSearching",true)   L15155
        → UIBuilder.createEnhancedCard()         L14839
          → EnhancedCard(data, options)          L14632
            → createEnhancedCardView()           L13724
              → createThumbnail / createCardTitle / buildActionArea / …
            → ComponentRegistry.register()       L14742
        → postProcess(finalElement, newCard, C)  （可选，各站）
        → host.replaceChildren(finalElement)     L15163
        → applyFilters(host, newCard, id)        L15164
        → CoreEvents.emit(CARD_READY, {id,type,el:host})  L15165
          → UIManager 侧观察 + 磁力/预览懒加载
```

关键点：`host.replaceChildren(finalElement)` 是**整体替换**，不是包裹。因此宿主原有的类名、事件监听、Alpine 绑定全部丢失——各站适配器若有必须保留的东西，只能在 `postProcess` 里克隆进新结构（见 5.2.6）。

#### 5.2.2 DOM 结构逐层说明

根节点（`createEnhancedCardView` L163–L175）：

```
div.processed-card.card-rebuilt.<type>-card[.is-minimal][.is-detail]
    data-id / data-type / data-preview-slug
    data-enh-searching="true" / data-has-magnet="false"
    data-native-preview-only / data-native-preview-url
  ├─ div.video-preview-container.fc2-skeleton      ← 缩略图区
  │    └─ img.static-preview.preview-element
  ├─ div.info-area                                  ← 信息区
  │    ├─ div.card-meta-row                         ← 第一行：身份 + 状态
  │    │    ├─ div.card-identity-slot   (ID 徽章)
  │    │    └─ div.card-status-slot     (健康标记 + 已看切换)
  │    ├─ div.actress-profile-badge-original        ← 女优头像组
  │    ├─ a.custom-card-title | span                ← 标题
  │    ├─ div.preserved-icons-container             ← 宿主原生角标
  │    ├─ div.card-meta                             ← "女优 · 站点 · 标签"
  │    ├─ div.card-action-row                       ← 次操作条（.card-secondary-actions）
  │    └─ div.card-overflow-actions.card-action-stash[hidden]  ← 暂存区
  └─ div.card-selection-overlay                     ← 选择遮罩
       └─ input.card-selection-checkbox[type=checkbox]
```

各元素的构造者与行号：

| 元素 | 构造者 | 行号 |
|---|---|---|
| 缩略图容器 + img | `createThumbnail` | L13778–L13802 |
| `card-meta-row` | `createHeaderRow` | L13804–L13814 |
| ID 徽章 | `createBadge` → `Button$1` | L13704–L13723 |
| 健康标记 | `createHealthIndicator` | L13684–L13703 |
| 已看切换 | `StatusToggle` | L13017–L13048 |
| 女优头像组 | `createActressProfile` | L13662–L13683 |
| 标题 | `createCardTitle` | L13899–L13912 |
| meta 行 | `createEnhancedCardMeta` | L13913 |
| 次操作条 + 溢出区 + 更多按钮 | `buildActionArea` | L13863–L13898 |
| 选择遮罩 | `createEnhancedCardView` 内联 | L13914–L13992 |

**缩略图区细节**（L13820–L13872）：

- 外层有 `articleUrl` 时用 `<a>`，否则 `<div>`，类名固定 `video-preview-container fc2-skeleton`（骨架态起手，`is-loaded` 收尾）
- `img.alt = title || id`；`dataset.preview`/`dataset.webp` 来自 `data`（供 `PreviewLogic` 读）
- `onload` 回调三件事：父容器 `fc2-skeleton` → `is-loaded`；调 `applyAdaptiveJavdbPreviewRatio`；自身加 `fc2-reveal-content`（淡入）
- 初始 src = `primaryImageUrl || imageUrl || PLACEHOLDER_IMAGE`
- 兜底链走 `smartLoadMedia(img, initialSrc, imageUrl, fallbackImageUrl, ...extraFallbacks)` —— 这个方法内含"预取 blob"与"error 事件劫持"两层防盗链逻辑（见 5.4.3）

**标题即"已看"开关**（L13903–L13921）：`a.custom-card-title` 的 `onclick` 是 `() => GlobalHistoryManager.toggleWatched(data.id, true)`。也就是说，**点标题除了打开原站页面，还会把这条标记为已看**。这是刻意的交互设计：打开原站页面约等于看过了。

**meta 行的拼装**（`buildCardMetaParts` L13588–L13602）：

1. 有女优头像时**不重复**输出女优名（头像已表达）
2. `site` 转大写
3. `tags.slice(0, 5)` —— 最多 5 个标签
4. `filter(Boolean)` 去空后 `join(" · ")`

**FD2PPV 不显示 meta 行**：`shouldShowMeta = (data.site || "").toLowerCase() !== "fd2ppv"`（L13945）。因为该站的 meta 信息由 `postProcess` 迁移进原生 `.stats`，再重复显示会冗余。

#### 5.2.3 六个主操作与溢出区

`cardPrimaryActions` 决定哪些按钮留在显眼位置。默认值（`createDefaultAppState` L1582）：

```js
cardPrimaryActions: ["id", "viewed", "play", "preview", "magnet", "external"]
```

六个候选动作：

| 动作 key | 按钮 | 图标 | 可见条件 |
|---|---|---|---|
| `id` | `.fc2-id-badge` | 无（纯文本） | 恒有 |
| `viewed` | `.btn-toggle-view` | `IconEyeSlash` / `IconEye` | `enableHistory` 为真 |
| `play` | `.btn-play-fullscreen` | `IconPlay` | 恒有 |
| `preview` | `.btn-open-gallery` | `IconImages` | **仅 `type === "fc2"`** |
| `magnet` | `.resource-btn.magnet` | `IconMagnet` | 磁力取到后动态插入 |
| `external` | `.btn-external-links` | `IconLink` | `enableExternalLinks` 为真且非 `minimal` |

三个容器的语义（`redistributeCardActions` L14001–L14021）：

| 容器 | 类名 | 可见性 | 作用 |
|---|---|---|---|
| `primaryLinks` | `.card-primary-actions` | 可见 | 被选为主操作的动作 |
| `secondaryLinks` | `.card-action-row > .card-secondary-actions` | 可见 | 常驻次操作条（play/gallery/portal/更多） |
| `links` | `.card-overflow-actions.card-action-stash` | **`hidden`** | 暂存区，只通过「更多」菜单访问 |

分配逻辑：

1. `idBadge`、`statusToggle.element`：是主操作 → `primaryLinks`，否则 `links`
2. `playBtn`：在三个容器里找 `.btn-play-fullscreen`（先 `controls.playEntry`），按 `isPrimaryAction("play")` 决定去 `primaryLinks` 还是 `links`
3. `galleryBtn`：同上，按 `"preview"`
4. `portalBtn`：同上，按 `"external"`
5. `magnetBtn`：`findMagnetButton(primaryLinks) || links || secondaryLinks` 中取到后按 `"magnet"` 分流
6. `moreBtn`：**无条件 append 到 `secondaryLinks` 最后**

「更多」按钮的显隐（L14018–L14019）：

```js
const hasOverflow = Array.from(links.children).some(c => c.style.display !== "none");
moreBtn.style.display = hasOverflow ? "" : "none";
```

即：暂存区里没有任何可见项时，隐藏「更多」——避免点开一个空菜单。

`buildMoreActionOptions`（L13774–L13818）遍历 `links.children` 时**只收 `getComputedStyle(el).display !== "none"` 的元素**。这一句很关键：`links` 里可能放着被 `display:none` 隐藏的按钮（例如 `showViewedBtn` 关闭时的切换按钮），它们不该出现在菜单里。

> 默认值不一致（已知缺陷）：`isPrimaryAction`（L14504–L14507，回落 6 项）、`UIManager.isPrimaryAction`（L15386–L15389，回落 4 项 `["id","viewed","magnet","external"]`）、`DEFAULT_CARD_PRIMARY_ACTIONS`（L19434，4 项）三处的回落数组不同——分别是 6 项、4 项、4 项。当用户把 `cardPrimaryActions` 清空成 `[]` 时，`play`/`preview` 会被降级为溢出项，与"6 项默认"表现不一致。

#### 5.2.4 三档密度

`cardDensity` 只有三个取值，实现方式是**在 `<body>` 上加类**，CSS 用后代选择器切换：

| 值 | body 类 | 表现 |
|---|---|---|
| `minimal` | `card-density-minimal` | 标题 1 行、隐藏 ID 徽章与左侧操作、信息区压缩 |
| `balanced` | `card-density-balanced` | 默认：标题 2 行、标准间距 |
| `immersive` | `card-density-immersive` | 标题放大、间距加大、预览区变高 |

应用点：`UIManager.updateGlobalClasses()`（L15447–L15466）同时切三个 body 类：

```js
hide-viewed-btn      // showViewedBtn === false
hide-id-badge        // showIdBadge === false
card-density-{...}   // cardDensity
```

这三个类是**全局开关**，因此不需要逐卡刷新——改一个 class，几万张卡片同时生效。这是性能上的关键决策。

`cardDensity` 变化由 `State.on` 监听触发（`bindStateListeners` L15472–L15487），无需重建卡片。

#### 5.2.5 Grid 重排

宿主列表原本是站点自己的网格（Bootstrap row/col、Tailwind grid、Owl Carousel 等）。脚本用**注入 `<style>` 覆盖**的方式接管列数，而不是移动 DOM。

**站点网格映射表 `SITE_GRID_MAP`（L7723–L7787）**：

| hostname 含 | 容器选择器 | 卡片选择器 |
|---|---|---|
| `fc2ppvdb.com` | `[data-enh-grid-container]` | `> .card-rebuilt` |
| `fd2ppv.cc` | 同上 | 同上 |
| `fc2cmadb.com` | 同上 | 同上 |
| `supjav.com` | 同上 | 同上 |
| `tktube.com` | 同上 | 同上 |
| `missav` | 同上 | 同上 |
| `javdb` | 同上 | 同上 |
| `fc2db` | 同上 | 同上 |
| **`javfc2.xyz`** | **`[data-enh-grid-container]:not(.owl-stage)`** | **`> *`** |

javfc2 单独一行两个例外：容器的 `.owl-stage` 要排除（那是轮播，不是网格）；卡片用通配 `> *`（宿主卡片类名不统一，冒然指定会漏）。

容器由 `processCard` 第 4 步标记：`card.closest(gridContainerSelector)` 后 `markGridContainer()` 写 `data-enh-grid-container="1"`（L7918）。

**跳过规则 `shouldSkipGridApply`（L7788–L7796）**：非 missav 恒 `false`；missav 下 pathname 命中

```js
/\/(cn\/|en\/|ja\/)?(fc2-ppv-|[a-z]{2,5}-)\d+/i
```

就跳过——**详情页不套网格**（详情页只有一个大卡片，套网格会变形）。

**生成 CSS `buildGridCss(hostname, pathname, cols)`（L7797–L7878）**：

- `cols <= 0` 或命中跳过 → 返回空串
- 容器按逗号拆开，与卡片选择器**交叉相乘**后 `join(",")`（支持"多容器 × 单卡片"）
- 基础规则：`display: grid !important`、**默认列数 `Math.min(2, cols)`**、`gap: var(--fc2-space-md)`、`padding: var(--fc2-space-md) var(--fc2-btn-pad-xs)`、`width: 100%`、`max-width: none`
- 卡片：`padding: 0 !important; margin: 0 !important; width: 100%`
- javfc2 专属（L7819–L7851）：`[class*="col-"]` 撑满、`.video-preview-container { aspect-ratio: 3/4 }`、`.info-area { min-height: calc(...) }`
- 断点：`≤480px` 单列 + `gap: sm`；`≥768px` 用 `Math.min(cols, 4)`；`≥1200px` 用满 `cols`；全部 `minmax(0, 1fr)`（`minmax(0,…)` 而非 `1fr` 是为了防止长标题把列撑宽）
- 附加 `container .inner { padding: 0 !important }`

**GridService（L7880–L7911）**：

- `onBootstrap` 先 `cleanup()` 再订阅
- 订阅 `GRID_CHANGED` → `apply(cols)`
- 订阅 `STATE_CHANGED` 且 `prop === "userGridColumns"` → `apply(Number(value))`
- `userGridColumns > 0` 时立即应用（0 = 自动）
- `apply()` 惰性创建 `<style id="fc2-modern-grid-style">` 挂到 `<head>`，**每次整体重写 `textContent`**（不做增量，因为一次重写比 diff 更快）

`userGridColumns` 的 UI 是设置页的 "网格列数" 下拉（`gridColumnOptions` 0–6，L19424 附近），`onChange` 直接 `CoreEvents.emit(GRID_CHANGED, Number(value))`。

#### 5.2.6 幂等标记与图标恢复

**两层幂等**（详见 3.8）：

1. `data-enh-rebuilding` 属性：处理中标记，防并发重入
2. `classList.add(C.cardRebuilt)` + `data-enh-processed="true"`：完成标记，防重复处理

**宿主图标保存与恢复**：站点卡片角上常有"无码/流出/中文字幕"等小角标，直接替换 DOM 会全部丢失。解决方案是 `preserveHostBadges(card, selector)`（L7918–L7989 区块内）：

```js
const cloned = node.cloneNode(true);
if (cloned.classList.contains("absolute")) {
  cloned.style.position = "relative";
  cloned.style.display = "inline-flex";
  cloned.style.alignItems = "center";
  cloned.style.marginRight = "8px";
}
```

返回 `outerHTML` 拼接串，最终由 `createEnhancedCardView` 放进 `div.preserved-icons-container`。

**把 `absolute` 改 `relative` 是必须的一步**：宿主角标通常用 `position:absolute; top:0; right:0` 贴在图角上，一旦被搬进新的 `info-area`，`absolute` 会让它相对最近的定位祖先乱飞（甚至飞出卡片外）。改成 `relative` + `inline-flex` 后它变成普通行内元素，随文档流排列。

各站的保留选择器：

| 站点 | 常量 | 值 |
|---|---|---|
| fc2ppvdb | `FC2PPVDB_PRESERVED_BADGES` | `.float .icon, .badges span, span.absolute.top-0.right-0, svg.absolute.top-0.right-0` |
| fd2ppv | `FD2PPV_PRESERVED_BADGES` | `.float i, .float .icon, .badges span, span.absolute.top-0.right-0, .artist-tags a` |
| fc2cmadb | `FC2CMADB_PRESERVED_BADGES` | `figure span.absolute.bottom-0.left-0, figure span.absolute.bottom-0.right-0` |
| javfc2 | `JAVFC2_PRESERVED_BADGES` | `.video_quality span` |

**宿主动作按钮的接管**（不是保留，而是重绑）：javdb 的 `bindJavdbNativeHistoryButton`（L10739–L10755）与 `attachJavdbNativeMagnets`（L10824–L10859）都是"读原生元素 → 提取数据 → 挂到新卡上"。前者把站内"已看"按钮绑到 `HistoryService.add(id)`，后者把原生磁力链接前 3 条分流：第 1 条写缓存并挂磁力按钮，第 2–3 条挂到 links。

#### 5.2.7 组件的注册与销毁

`EnhancedCard` 返回的组件对象（L14700–L14724）：

```js
{
  id,
  element,          // finalElement
  update(change),   // 按 change.key 分派
  addDestroyHook(fn),
  destroy()         // 见下
}
```

`update(change)` 分派三支（`handleCardUpdate` L14605–L14651）：

| `change.key` | 动作 |
|---|---|
| `isSearching` | 切 `data-enh-searching` / `fc2-searching` 类，控制加载态 |
| `hasMagnet` / `magnetUrl` | `updateMagnetState`：按 `isPrimaryAction("magnet")` 决定插入哪个容器 |
| `status` | 切 `is-viewed` / `is-downloaded` 类，同步切换按钮态 |

`destroy()` 的执行顺序有讲究（L14705–L14720）：

1. `unbindConfig()` —— 解绑 `CONFIG_CHANGED`
2. `unbindSelection()` —— 解绑 `SELECTION_CHANGED` 与 `isSelectionMode`
3. `statusToggle.destroy()`
4. `PreviewLogic.disposePreviewForCard(card)` —— 停视频、释放 blob URL
5. 逐个执行 `destroyHooks`（try/catch 静默）

第 4 步必须早于 DOM 移除：否则 `<video>` 已经开始加载的 blob 永远不会被 `URL.revokeObjectURL`，长时间滚动会累积内存。

`ComponentRegistry.unregister` 在调完 `destroy()` 后会 **`delete component.destroy`**（L12745），使组件不可重入销毁，同时也意味着**卸载不可逆**——这是防止重复 destroy 的代价，见第 12 章。

---

### 5.3 磁力聚合

目标：给每张卡片找到一条可用的 `magnet:` 链接。数据来自三个外部站点，脚本用"两层限流 + 三级降级 + 负缓存 + 指数退避"把这件事做成可持续的。

#### 5.3.1 两层限流的真实含义

外部常见说法是"并发 16 vs 并发 3"，实际代码里是**三个不同尺度**的参数，分别管不同的事：

| 层 | 常量 | 位置 | 限制对象 |
|---|---|---|---|
| A. 单次派发批量 | `MagnetServiceImplementation.maxConcurrency = MAGNET_CONFIG.MAX_CONCURRENCY = 16` | L11825 | 一次交给 `ScraperService.fetchMagnets()` 的**任务条数** |
| B. 分片大小 | `NETWORK.CHUNK_SIZE = 16` | L159 / L9556 | 一次 Sukebei 查询里**拼进 query 的 ID 个数** |
| C. 分片并发 | `MAX_MAGNET_CONCURRENT = 3` | L9567 | `magnetQueue` 同时跑的**分片任务数** |

A 与 B 都是 16 但来源不同：A 读 `MAGNET_CONFIG.MAX_CONCURRENCY`，B 读 `NETWORK.CHUNK_SIZE`。改其中一个不会连带改另一个——目前只是恰好相等。

**层 A 的实现**（`MagnetService._processQueue` L11921–L11954）：

```js
if (this.activeSearches.size >= this.maxConcurrency) return;      // 16
const pending = [...this.queue.values()]
  .filter(t => t.status === "pending")
  .sort((l, r) => l.startTime - r.startTime);                     // 按入队时间排序
const batch = pending.slice(0, this.maxConcurrency - this.activeSearches.size);
batch.forEach(t => { t.status = "searching"; this.activeSearches.add(t.id); });
await ScraperService.fetchMagnets(batch.map(t => ({ id: t.id, type: t.type })), cb);
```

`_requestProcess()`（L11912–L11920）用 **100ms 定时器**做批合并（`flushTimer`）：短时间内涌入的 200 张卡片会被攒成一批再派发，而不是 200 次独立调用。

**层 B 与 C 的实现**（`ScraperService.fetchMagnets` L9614–L9683）：

```js
for (const [type, itemList] of groupMagnetRequestItems(items)) {   // 按 fc2 / jav 分组
  for (const chunk of chunkMagnetIds(itemList.map(i => i.id))) {   // 每 NETWORK.CHUNK_SIZE 个一片
    pendingPromises.push(new Promise(resolve => {
      this.magnetQueue.enqueue(async () => { ... });               // 入队，队列限 3
    }));
  }
}
await Promise.all(pendingPromises);
```

`chunkMagnetIds`（L9555–L9562）用 `NETWORK.CHUNK_SIZE`；`magnetQueue` 在 L9575 构造：`new ScraperQueue(MAX_MAGNET_CONCURRENT, "sukebei")`。

**再往下一层是任务体内的延迟**（L9628–L9630）：`await waitBackoff()` + `sleep(800 + Math.random() * 3000)`（`MAGNET_BASE_DELAY_MS + MAGNET_RANDOM_DELAY_MS`）。

综合起来的真实形态：N 个待查 ID → MagnetService 每 100ms 攒批、一次派发最多 16 个 → ScraperService 按 16 切片 → 所有分片入队 → 队列同时只跑 3 片 → 每片开始前还有 0.8–3.8s 随机延迟。

> `MAGNET_CONFIG.MAX_RETRIES = 2` 与 `RETRY_DELAY = 1e3` **确实被使用**：`MagnetService._onTaskFailed`（L11965–L11982）在非强制失败时按 `2^retryCount × RETRY_DELAY` 递增 `startTime`（即延后重新入队）。`PREDICTIVE_LIMIT` 用于 `predictiveSearch`（L11906–L11911）的队列上限判断。`SEARCH_TIMEOUT_MS` 用作任务级 `setTimeout`（L11888–L11899）。

#### 5.3.2 三级降级链

| 优先级 | 来源 | 批量能力 | 触发条件 |
|---|---|---|---|
| 1 | **Sukebei**（`sukebei.nyaa.si`） | ✅ 16 个 ID 用 `\|` 拼 query | 总是先试 |
| 2 | **0cili**（`0cili.eu`） | ❌ 单 ID 逐个查 | Sukebei 未命中该 ID |
| 3 | **Paipancon** | ❌ 只用于预览图，不提供磁力 | 不参与磁力链 |

Sukebei 的批量查询串构造（`fetchFromSukebei` L9258–L9330）：

```js
const param = chunk.map(id => {
  const parts = parseDateIdParts(id);           // 日期型番号（1pondo/10musume/carib/paco）
  if (parts) {
    const sep = parts.brand === "CARIBBEANCOM" ? "-" : "_";
    return `${parts.date}${sep}${parts.serial}-${parts.short}`;
  }
  return id;
}).join("|");                                    // ← 用竖线拼成一次查询
```

`|` 是 Sukebei 搜索支持的多词 OR 语法。一次请求最多覆盖 16 个 ID，这是"批量"的全部含义。

**响应解析**（同一个函数）：

1. `http(..., { type: "text" })` + `DOMParser`
2. **Cloudflare 优先判定**：`doc.title` 含 `CLOUDFLARE_INDICATORS` 任一 → `triggerBackoff(60000, "Sukebei (Cloudflare)")`，返回空 Set（**本轮直接停跑**，不重试）
3. 行选择器 `table.torrent-list tbody tr`，每行必须同时有 `a[href^='magnet:?']` 与 `a[href*="/view/"]`
4. 对每个待查 id 预算一个正则：`(?<=[^0-9a-zA-Z]|^)<escaped>(?=[^0-9a-zA-Z]|$)`，其中 id 里的 `[-_\s]` 统一替换成 `[-_\s]` 字符类，`"i"` 标志
5. 正则未命中的，若该 id 是日期型，走**柔性匹配**：标题同时含 `date` 与 `serial`，且两者在标题中的位置差 `< 15`（魔法数），且含 `short`
6. 硬匹配时做**首尾数字边界校验**（防 `1234` 命中 `12345`）
7. 命中 → `onResult(id, magnet)` + `foundIds.add(id)`
8. 结束 `log.info(\`${found}/${chunk.length} found\`)` + `resetBackoff()`
9. `status === 429` → `triggerBackoff(60000, "Sukebei (429)")`

**0cili 查询**（`fetchFrom0cili` L9357–L9399）：

- 日期型：同 Sukebei 的拼法
- 否则：`type === "fc2" ? id : id.replace(/-/g, " ")` —— **JAV 番号把连字符换成空格**（0cili 的搜索分词更匹配空格形式）
- 行选择器 `table tbody tr, .torrent-list tr`
- 标题**优先取 `a[title]` 的 `title` 属性**，没有才取文本
- **命中即 `break`**（只取第一条）
- 未命中 → `onResult(id, null)`
- 每次请求前 `sleep(2000 + Math.random() * 2000)`（`OCILI_DELAY_MS + OCILI_RANDOM_DELAY_MS`）

#### 5.3.3 负缓存（12 小时）

"没找到"也是一种结论，缓存它能省掉大量重复请求。

存储格式（L8046–L8059）：

```js
CACHE_NO_MAGNET = "@@NO_MAGNET@@";                        // 旧格式：纯字符串哨兵
createNegativeMagnetCacheValue() => ({
  kind: "no-magnet",
  expiresAt: Date.now() + NEGATIVE_MAGNET_EXPIRATION_MS,  // 12 小时
  retryable: true
});
```

判定函数 `isNegativeMagnetCacheValue(v)` 同时兼容两种：字符串哨兵，或 `v.kind === "no-magnet"`。

过期判定 `isExpiredNegativeMagnetCacheValue(v)`：

- 字符串哨兵 → **恒 `false`（永不过期）**
- 对象 → `v.expiresAt <= Date.now()`

字符串永不过期是有意的向后兼容：老版本写入的哨兵没有 `expiresAt` 字段，若按"无字段即过期"处理会让所有老用户的历史缓存瞬间失效、触发一次全量重查。代价是这些老条目**永久**占着一个"无磁力"结论，直到 14 天 DB GC 清掉。

负缓存的读写位置：`createCacheRuntime.get/set`（L8142–L8165），键就是番号 id。

#### 5.3.4 指数退避与持久化

`ScraperQueue`（L8187–L8212 定义 + L9195–L9256 实现）是一个**带跨会话退避状态的并发队列**。

**每个 scope 一套 GM 键**：

| 键 | 含义 |
|---|---|
| `scraper_backoff_<scope>_until` | 该 scope 在此时刻（ms）之前不发请求 |
| `scraper_backoff_<scope>_level` | 当前退避层级 |

已知 scope：`sukebei`、`paipancon`（`fd2` 用的是另一套键 `fd2_backoff_until`，见 5.3.6）。

**`triggerBackoff(baseDelay, source)`（L9205–L9233）**：

```
exp      = baseDelay * 2^level
final    = min(exp, MAX_BACKOFF_MS)                  // 上限 10 分钟
jitter   = min(3000, final * 0.1) * Math.random()
until    = now + final + jitter
level    = min(level + 1, 6)                          // 上限 6 级
```

以 `baseDelay = 60000` 为例的退避阶梯：

| level | 基础值 | 上限截断后 | 加抖动后上限 |
|---|---|---|---|
| 0 | 60s | 60s | 63s |
| 1 | 120s | 120s | 126s |
| 2 | 240s | 240s | 252s |
| 3 | 480s | 480s | 504s |
| 4 | 960s → 600s | 600s | 630s |
| 5 | 600s | 600s | 630s |
| 6 | 600s（**不再递增**） | 600s | 630s |

**为什么退避要持久化？** 因为 Cloudflare 封禁是按 IP + 时间的，用户关掉标签页再打开，如果退避状态只在内存里，脚本会立刻再撞一次封禁——越撞越久。写进 GM 存储后，重启浏览器仍然遵守。

**`resetBackoff()` vs `resetFullBackoff()`**：

- `resetBackoff()`：只把 `level` 归 0，**保留 `until`**（成功一次代表恢复，但当前窗口内仍不抢跑）
- `resetFullBackoff()`：两个键都删（完全清零，用于"用户手动进站"这类强信号）

**`checkBackoff()` / `waitBackoff()`**：前者返回布尔（`now < until`），后者 `await sleep(until - now)`。队列任务体开头总是先 `await waitBackoff()`。

**`processQueue` 的串行补位**（L9240–L9256）：

```js
if (activeRequests >= this.maxConcurrent || this.queue.length === 0) return;
this.activeRequests++;
const task = this.queue.shift();
try { await task(); } finally { this.activeRequests--; this.processQueue(); }
```

注意 `enqueue` 是 push 之后立刻 fire-and-forget 调 `processQueue`，而 `processQueue` 每次只启动一个任务、完成后再递归启动下一个。结果是：**需要 N 次 `enqueue` 调用才能把并发填到 N**。第一次 enqueue 启动 1 个，第二次启动第 2 个……所以 `Promise.all(jobs)` 里的 jobs 数组长度直接决定了能达到的并发度。

#### 5.3.5 Cloudflare 挑战与停跑

三个不同层级的 CF 处理：

| 层级 | 位置 | 行为 |
|---|---|---|
| 整脚本 | `main()` L18331 | `isCloudflareChallenge()` 命中 → **完全不初始化**，只 warn 一条日志 |
| 抓取源 | `fetchFromSukebei` / `fetchFrom0cili` | 响应标题含 CF 标识 → `triggerBackoff(60000)` + 返回空 |
| 健康探测 | `detectScraperHealthStatus(html)` L9540 | `"cf"` / `"ok"` 二分类 |

`isCloudflareChallenge()`（L18328–L18330）三条件任一：

```js
document.title.includes("Just a moment...")
document.querySelector("#challenge-running")
document.querySelector('iframe[src*="challenges.cloudflare.com"]')
```

**整脚本级停跑是必要的**：CF 挑战页上 DOM 是空的，脚本继续跑只会满屏报错、并且在用户眼里是"脚本坏了"。直接返回静默，用户过完挑战刷新页面即可。

**`testHealth(target)`（L9585–L9608）** 的异常映射：

| 异常 | 返回 |
|---|---|
| `status === 429` | `"429"` |
| `status === 403 \|\| 503` | `"cf"` |
| 其它 | `"error"` |

`notifyBlocked(target, url)`（L9570–L9583）发出一个 **15 秒**的 warn Toast，带一个「去验证」动作按钮：

```js
CoreEvents.emit(AppEvents.SHOW_TOAST, {
  message, type: "warn",
  options: { duration: 15000, action: { label: t("btnGoVerify"), onClick: () => BrowserService.openTab(url) } }
});
```

15 秒远长于默认 3 秒，因为这条消息需要用户真正读完并决定是否去点。

#### 5.3.6 FD2PPV 女优反查的独立退避

女优名/头像走的是另一条链路（`ActressProvider.fetchActressFromFD2` L9453–L9530），它有自己的一套限流，与磁力完全独立：

| 机制 | 参数 | 位置 |
|---|---|---|
| 缓存命中 | `actress_<id>` 键 | L9457 |
| 退避跳过 | `fd2_backoff_until` 未到 → **直接返回 null（不排队）** | L9466 |
| 跨标签限流 | `last_actress_fetch` + `1500 + rand*1500` ms | L9472 |
| CF 退避 | 命中 CF 标识 → 写入 `now + FD2_BACKOFF_MS(300000)` = 5 分钟 | L9491 |
| 状态码退避 | `403 \| 429 \| 503` → 5 分钟 | L9518 |
| 进站重置 | `fd2ppv.onInit` 调 `resetFD2Backoff()` 删键 | L9745 |

注意与磁力退避的差异：**磁力退避是"等待"（`waitBackoff` 阻塞），女优退避是"放弃"（直接返回 null）**。因为女优名是锦上添花（没有就退回 title 提取），不值得为它阻塞卡片渲染。

**"污染自愈"**（L9460–L9464）：缓存命中但 `cleanActressName` 清洗后为空 → warn + `Repository.cache.delete(cacheKey)`，避免一条脏数据永久阻塞后续查询。

**失败不写负缓存**（L9510）：与磁力不同，女优查询失败时不写 `@@NO_MAGNET@@` 类哨兵。因为失败原因通常是临时的（限流/CF），写负缓存会让用户永久看不到女优名。

#### 5.3.7 一次磁力查询的完整时序

```
卡片渲染完成 → emit CARD_READY
  → UIManager: ViewStore.set(id,"isSearching",true)
  → MagnetService.fetchMagnet(id, type)
    ├─ Repository.cache.get(id) 命中？
    │   ├─ 是负缓存且未过期 → emit MAGNET_FAILED → 结束
    │   ├─ 是 magnet:? → emit MAGNET_FOUND → 结束
    │   └─ 其它 → 继续
    └─ 加入 fetchMagnets 批处理
        → 每 16 个分片 → magnetQueue.enqueue
          → waitBackoff()  → sleep(800 + rand*3000)
          → fetchFromSukebei(16 个)
            ├─ CF/429 → triggerBackoff → 返回空
            └─ 命中 → onResult(id, magnet)
          → 未命中者并行 fetchFrom0cili(单个)
      → finally: 每个未回调的 id 都 onResult(id, null)   ← L9670
  → handleMagnetResult(url)
    ├─ 合法 → ViewStore.set(hasMagnet:true, magnetUrl) → 请求卡片刷新 → MagnetButton 插入
    └─ 非法 → 写负缓存 → emit MAGNET_FAILED → 显示 no-magnet
```

最后那个 `finally` 里的 `chunk.forEach(id => !foundIds.has(id) && onResult(id, null))` 是可靠性保证：**每个 id 必定有且仅有一次回调**，否则卡片会永远停在"搜索中"状态。

#### 5.3.8 与筛选的联动

磁力到位会立刻触发一次可见性重算（`MagnetButton` L12941–L12964）：

```js
const card = cont.closest(".card-rebuilt");
if (card) GlobalFilterManager.applyCardVisibility(card, true);   // true = 有磁力
```

这一句解决了"先隐藏后出现"的时序问题：如果用户开了「隐藏无磁力」，卡片在磁力到达前被 `hide-no-magnet` 隐藏；磁力一到必须马上把它放出来，而不是等下一次全量刷新。

`applyCardVisibility(card, hasMagnet)` 的第二参还有个特殊语义（`CardEnhancementService.applyFilters` L15167–L15176）：

```js
applyCardVisibility(host, state.hasMagnet || !State.proxy.enableMagnets)
```

`!enableMagnets` 时一律放行——**用户关掉了磁力功能，「隐藏无磁力」就失去了意义**，不能把所有卡片都藏起来。
---

### 5.4 图集预览

两类预览，实现完全不同：

| 类型 | 数据来源 | 触发 | 实现 |
|---|---|---|---|
| **静态缩略图** | 卡片自带 `primaryImageUrl` / `imageUrl` | 渲染即加载 | `createThumbnail` + `smartLoadMedia` |
| **视频预览** | `fourhoi.com/<slug>/preview.mp4` 或宿主 `data-preview` | 悬停 / 点击（触屏） | `PreviewLogic.loadVideoProgressive` |
| **图集**（多图/图+视频） | Paipancon 详情页 | 点「图集」按钮 | `ScraperService.fetchExtraPreviews` + `openGalleryViewer` |

#### 5.4.1 PreviewService（远程预览的取、校验、缓存）

`PreviewService`（L12227–L12364，注册名 `"preview-service"`）只管"把一段远程 mp4 拿成 blob URL"。

**URL 构造 `getPreviewUrl(id, type, slug)`（L12266–L12274）**：

```
基址 = EXTERNAL_URLS.FOURHOI_BASE = https://fourhoi.com
slug 存在   → https://fourhoi.com/{slug.toLowerCase()}/preview.mp4
type==="fc2" → https://fourhoi.com/fc2-ppv-{id}/preview.mp4
其它         → https://fourhoi.com/{id.toLowerCase()}/preview.mp4
```

**`getPreviewBlob(id, type, slug)`（L12242–L12265）的双重限流**：

| 机制 | 参数 | 行为 |
|---|---|---|
| inflight 去重 | `inflightPreviewRequests` Map | 同 URL 并发请求合并为一个 Promise |
| 冷却期 | `previewCooldownUntil` | `now < cooldown` → `throw { status: 403, message: "Cooldown" }` |
| 软限流 | `POLITE_DELAY_MS = 200` | `elapsed < 200` → `throw { retryAfterMs: 200 - elapsed }` |
| 403 惩罚 | `RATE_LIMIT_BACKOFF_MS = 60000` | 收到 403 → cooldown = now + 60s |

**软限流用异常表达**是个值得注意的设计：它不是阻塞等待，而是立刻抛出一个带 `retryAfterMs` 的对象，把等待责任交给调用方（`PreviewLogic` 用 `setTimeout` 重试）。这样 `PreviewService` 本身永远不持有定时器，生命周期干净。

**元素缓存**（`cacheElement` / `getCachedElement` L12288–L12309）：

- 上限 `CACHE.PREVIEW_MAX_SIZE = 5`
- 命中时刷新 `timestamp`（LRU 触达）
- 超限时按 `timestamp` 升序排序，取最旧的 `disposeElement()` 后删除
- `disposeElement` 对 `<video>` 会 `pause()` + `removeAttribute("src")` + `load()` + `remove()`，blob URL 还 `revokeObjectURL`

**为什么缓存的是 DOM 元素而不是 blob？** 因为 `<video>` 元素一旦 `src` 被卸载再重设，浏览器需要重新解析容器头（约几十毫秒）。缓存整个 video 元素并"迁移节点"（`prepend` 到新容器）可以做到零延迟、零网络地复用——这是悬停预览体验流畅的关键。

#### 5.4.2 PreviewLogic（渐进式加载与竞态控制）

`PreviewLogic`（L12366–L12654）全静态，是整个预览系统的调度中枢。

**容器注册 `registerContainer(container)`（L12371–L12409）** 决定"什么手势触发预览"：

```
mode       = State.proxy.previewMode              // "static" | "hover"
isTouch    = "ontouchstart" in window || navigator.maxTouchPoints > 0

触摸 + 命中 img.static-preview：
    nativeOnly = card.dataset.nativePreviewOnly === "true"
    if (!nativeOnly && mode === "static")  →  return（不触发）
    否则 → preventDefault + stopPropagation + loadVideoProgressive(card)

鼠标 + hover 模式：
    card && (nativeOnly || target === card)

鼠标 + 其它模式：
    仅 nativeOnly
```

`eventMode = isTouch ? "click" : "mouseenter"`，`addEventListener(..., true)` 用**捕获阶段**（要在宿主脚本之前拦截）。

这里的核心决策是：**静态模式（`previewMode === "static"`）下，鼠标悬停不下载 fourhoi 预览**。用户选择"静态"就是为了省流量，只在触屏点击时才出于"没有 hover 能力必须给个反馈"的理由放行。而 `nativePreviewOnly` 的站点（tktube）用的是宿主自带的 `data-preview`，零额外成本，所以任何模式都放行。

**`loadVideoProgressive(card)`（L12423–L12550）的完整流程**：

```
1. 取 container = .video-preview-container、image = img.static-preview
   缺任一 → return
2. 取 dataset: {id, type, previewSlug}；缺 id 或 type → return
   nativePreviewUrl = dataset.nativePreviewUrl || image.dataset.preview || ""
3. 三条快速路径（按序）
   a) PreviewService.getCachedElement(id) 命中 video
      → 迁移节点 → showActivePreview → attachWarmCleanup → return（零网络）
   b) 容器内已有带 src 的 video → showActivePreview → attachWarmCleanup → return
   c) 容器内有无 src 的 video → 从 activeVideos 移除并 dispose
4. 新建 video: {referrerpolicy:"no-referrer", autoplay, loop, muted,
                playsInline, preload:"auto", className:"preview-element hidden"}
5. previewToken = Symbol(id)      ← 竞态令牌
   isStillHovered = true
6. 绑事件：
   progress → 更新 .preview-progress = `${Math.round(buffered.end(0)/duration*100)}%`
   loadeddata (once) → reveal()
   playing    (once) → 若已不悬停则 pause + cacheElement，否则 rAF 二次校验后 reveal/缓存
   error             → restoreStaticPreview()
7. native 分支：video.src = nativePreviewUrl → load() → play() → return
8. 远端分支：
   blobUrl = await PreviewService.getPreviewBlob(id, type, previewSlug)
   三重校验：!isStillHovered || !card.isConnected ||
             activePreviewTokens.get(card) !== previewToken
   → 任一成立则放弃（资源已被回收）
   否则 createObjectURL → src → load → play
9. 错误分支：error.retryAfterMs 是数字 → setTimeout 后重新 loadVideoProgressive
             （同样三重校验）；其它错误 → 在线则显示错误态，否则销毁
```

**三重校验是整套逻辑的灵魂**。用户快速划过 20 张卡片时，会有 20 个 `getPreviewBlob` 在飞行中；每个返回时都必须确认：

1. 用户还悬停在这张卡上（`isStillHovered`）
2. 卡还在文档里（`card.isConnected`）
3. 这张卡的令牌没被后来的请求换掉（`activePreviewTokens.get(card) !== previewToken`）

三条全过才真正 `src=` + `play()`。少任何一条，都会出现"划过之后后台还在播"或者"两张卡的视频串台"。

`reveal()` 守卫（L12481–L12489）：

```js
if (!isStillHovered) return;
container.classList.add("fc2-preview-active");
video.classList.remove("hidden");
video.classList.add("fc2-reveal-content");
image.classList.add("hidden");
hideLoadingIndicator(); hideErrorIndicator();
```

**加载中与错误指示**：

| 元素 | 内容 | 生命周期 |
|---|---|---|
| `.preview-loading` > `.preview-spinner` + `.preview-progress` | 旋转图标 + 初始文本 `t("labelLoading")`，有 `progress` 事件后变百分比 | 视频 `reveal` 时移除 |
| `.preview-error` | `IconTriangleExclamation` + `t("alertPreviewLoadFailed")` | **3000ms 后自删** |

**`attachWarmCleanup`**（L12566–L12587）注册的 `mouseleave {once:true}` 回调做五件事：

1. 执行 `onCleanup()`：移除 active、`pause()`、`hidden` 回去、image 显示、隐藏 loading、有 `data.id` 且有 `src` 则 `cacheElement`、隐藏 error
2. 从 `activeVideos` 移除
3. 解绑

注意"有 src 才 `cacheElement`"这一条件：如果视频还没加载出任何数据（网络太慢），缓存它没意义，反而会挤掉真正可用的缓存项。

#### 5.4.3 防盗链：blob 绕过与 Referer

fourhoi 与 paipancon 都做了 **Referer 校验**：直接用 `<img src>` 或 `<video src>` 引用会被 403。脚本用两条路径绕过。

**路径 A：`<img>` 的 error 劫持（`attachMediaBypass` L1245–L1270）**

```js
img.addEventListener("error", handler, { once: true });
// handler 内：
if (!img.src || img.src.startsWith("blob:") ||
    img.src.startsWith("data:image") || img.src.includes("placeholder")) {
  return;                            // 防死循环：blob 也失败了就放弃
}
const blobUrl = await fetchImageAsBlobUrl(img.src);
if (blobUrl) { img.src = blobUrl; attachMediaBypass(img, fallbacks); }  // 重挂监听
else { 取 fallbacks 首个不同项并递归 }
```

"防死循环"的三个排除条件缺一不可：`blob:` 也失败说明是图本身 404，再试没有意义。

**路径 B：预取 blob（`smartLoadMedia` L1272–L1312）**

```js
if (url 含 "paipancon.com" || url 含 "fourhoi.com") {
  const blobUrl = await fetchImageAsBlobUrl(url);   // 预先取，绕 Referer
  img.src = blobUrl || fallback;
  if (!blobUrl) attachMediaBypass(img, imageUrl, fallbackImageUrl, ...extra);
} else {
  img.src = url;
  attachMediaBypass(img, imageUrl, fallbackImageUrl, ...extra);
}
```

**为什么这两个域要"预先"取而不是等 error？** 因为它们的 403 响应是 HTML 页面（不是空响应），浏览器把 HTML 放进 `<img>` 只会静默失败、**不一定触发 `error` 事件**（取决于响应 Content-Type）。等 error 可能永远等不到，所以直接预取。

**`getBypassHeaders(url)`（L1232–L1244）** 给 `GM_xmlhttpRequest` 补 Referer：

| URL 含 | Referer |
|---|---|
| `paipancon.com` | `https://paipancon.com/` |
| `fd2ppv.cc` | `https://fd2ppv.cc/` |

**`fetchImageAsBlobUrl`** 内部走 `fetchBlob` → `responseType: "blob"` → `URL.createObjectURL`。因为是 GM 发起的请求，不受页面 `<img>` 的 Referer 限制，可以自由设头。

> 代价：blob URL 必须显式 `revokeObjectURL`，否则整页生命周期内一直占内存。图片因为是"最后一张留下的"，脚本没做回收（图片数量有限且用户会离开页面）；视频预览则由 `disposeElement` 明确管理。

#### 5.4.4 图库 Viewer 与手势参数

`openGalleryViewer(_id, previews, startIndex = 0)`（L14385–L14428）是所有图集入口的终点。

**同时只允许一个 Viewer**（L14231）：

```js
let activeGalleryClose = null;
// openGalleryViewer 内：
if (activeGalleryClose) activeGalleryClose();
```

**DOM 结构**：

```
div.enh-viewer-backdrop
  ├─ button.enh-viewer-close                (IconXmark)
  ├─ div.enh-viewer-counter                 "3 / 12"
  ├─ div.enh-viewer-stage  [.slide-next|.slide-prev|.slide-init]
  │    └─ img | video                        (smartLoadMedia)
  ├─ button.enh-viewer-nav.prev             (IconChevronLeft)
  ├─ button.enh-viewer-nav.next             (IconChevronRight)
  ├─ div.enh-viewer-actions
  │    ├─ button.enh-viewer-action.pb-play  (IconPlay / IconPause)
  │    └─ button.enh-viewer-action.pb-search (IconImageSearch)
  └─ div.enh-viewer-thumbs > div.enh-thumb-item[.active][data-idx]
```

单图时隐藏 slideshow / counter / thumbs（L14127–L14130）。

**手势判定 `resolveGalleryTouchAction`（L14036–L14058）**，五条优先级从高到低：

| 序 | 条件 | 返回 |
|---|---|---|
| 1 | 图片 && `now - lastTapTime < 300` && `\|diffX\| < 10` && `\|diffY\| < 10` | `"toggleZoom"` |
| 2 | `isZoomed` | `"none"`（交给浏览器原生平移） |
| 3 | `diffY > 100` && `\|diffX\| < 50` | `"dismiss"`（下滑关闭） |
| 4 | `\|diffX\| > 50` && `\|diffY\| < 50` | `diffX > 0 ? "prev" : "next"` |
| 5 | 其它 | `"none"` |

全部参数：

| 参数 | 值 | 含义 |
|---|---|---|
| `DOUBLE_TAP_DELTA` | 10 px | 双击判定允许的最大位移 |
| 双击时间窗 | 300 ms | `UI_TRANSITION_NORMAL`，不是独立常量 |
| `SWIPE_NAV_THRESHOLD` | 50 px | 翻页最小水平位移 |
| 下滑关闭阈值 | 100 px | `UI_CONSTANTS.SWIPE_DISMISS_THRESHOLD` |
| 下滑关闭的水平容差 | 50 px | 超出即视为翻页 |
| `GALLERY_SLIDESHOW_INTERVAL` | 3000 ms | 幻灯片间隔 |
| 过渡锁 | 300 ms | `isTransitioning` 期间忽略新请求 |

**`lastTapTime` 无条件更新**（L14362）：`onTouchEnd` 结尾不管走了哪条分支都写 `lastTapTime = now`。这样"两次快速滑动"不会被误判成双击。

**touchstart 是 `passive: true`，touchend 是 `passive: false`**（L14337–L14384，`resolveGalleryTouchAction` 调用点 L14354）：因为 `toggleZoom` 分支必须 `preventDefault()` 阻止浏览器的双击缩放，而 touchstart 不需要阻止任何东西，用 passive 让滚动更顺滑。

**缩放态的样式切换**：

| 状态 | stage | image |
|---|---|---|
| 未缩放 | 默认 | `cursor: zoom-in; width: 100%; height: 100%; object-fit: contain` |
| 已缩放 | `overflow: auto; align-items: flex-start; justify-content: flex-start` | `cursor: zoom-out; max-width: none; max-height: none; width: auto; height: auto; margin: auto` |

`margin: auto` 是居中放大的小技巧：父容器 `overflow: auto` 时，`margin: auto` 会让小图居中、大图可滚动。

**键位**（`attachKeyboardNavigation` L14316–L14336）：

| 键 | 动作 |
|---|---|
| `a` / `ArrowLeft` | 上一张 |
| `d` / `ArrowRight` | 下一张 |
| `Escape` | 关闭 |

全部 `stopPropagation()`，挂在 `window` 上。

**翻页强制退出缩放**：每次 `onChange` 时 `state.isZoomed = false`，避免"放大状态下翻到下一张，新图继承放大态但尺寸不匹配"。

**`renderGalleryView` 的过渡锁**（L14290–L14315）：

```js
if (state.isTransitioning) return;
state.isTransitioning = true;
setTimeout(() => { state.isTransitioning = false; }, 300);
refs.stage.className = `enh-viewer-stage slide-${direction}`;
```

同时把 search 按钮按 `isImage` 显隐（`btnSearch.style.display = isImage ? "flex" : "none"`）——视频没有"以图搜图"的意义。

**搜索按钮**：`BrowserService.openTab(buildGallerySearchUrl(item.src))`，即 Google Lens：

```
https://lens.google.com/uploadbyurl?url={encodeURIComponent(src)}
```

**缩略图条**：`scrollActiveThumbIntoView` 用 `scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })`；`scheduleInitialThumbSync` 用 `setTimeout(..., 50)` 等布局稳定后再滚。

---

### 5.5 历史与筛选

历史是同步的数据源，筛选是历史的消费者，两者共用 `ViewStore` 做缓存层。

#### 5.5.1 数据模型

`fc2_enhanced_db` 的 `history` 表（Dexie v6/v8）：

| 字段 | 类型 | 含义 |
|---|---|---|
| `id` | string | **主键**（`&id`），番号 |
| `timestamp` | number | 业务时间（首次标记时刻，ms） |
| `status` | string | `"watched"` / `"downloaded"` |
| `updated_at` | string | ISO 时间，**每次写都更新** |
| `is_deleted` | 0 \| 1 | 软删标记（墓碑） |
| `sync_dirty` | 0 \| 1 | 待同步标记 |
| `retry_count` | number | 同步失败重试次数 |

**`timestamp` 与 `updated_at` 分离**是同步正确性的基础：合并算法比较 `updated_at`（谁改得晚），而 UI 显示"什么时候看的"用 `timestamp`。

复合索引（v6 定义，v8 沿用）：

```
[is_deleted+timestamp]       // 查未删除 + 按时间排序
[sync_dirty+updated_at]      // 查待同步 + 按修改时间
[status+is_deleted]          // 按状态查未删除
[retry_count+sync_dirty]     // 重试调度
```

#### 5.5.2 HistoryService（内存缓存 + 跨标签广播层）

历史功能分两层，**不要混淆**：

| 层 | 位置 | 职责 |
|---|---|---|
| 持久层 `Repository.history` | `createHistoryRuntime` L8062–L8127 | Dexie 读写、软删、标脏、`QueryCache` 失效 |
| 内存层 `HistoryService` | `HistoryServiceImplementation` L10510–L10723，注册 L10723 | 5000 条 LRU 缓存、事件广播、跨标签同步 |

**持久层**（`Repository.history`）：

| 方法 | 行为 | 是否标脏 |
|---|---|---|
| `add(id, status)` | `put` 全字段（`timestamp: Date.now()`、`updated_at: nowIso`、`is_deleted: 0`、`sync_dirty: 1`）+ `qCache.invalidate()` | ✅ |
| `getAll()` | 先 `qCache.get("all")`，未命中则 `where("is_deleted").equals(0).toArray()` 并回写缓存 | — |
| `remove(id)` | **软删**：`is_deleted: 1` + `updated_at` + `sync_dirty: 1` | ✅ |
| `bulkAdd(ids, status)` | **同一批共享一个 `timestamp` / `updated_at`**，`bulkPut` | ✅ |
| `bulkRemove(ids)` | `where("id").anyOf(ids).modify(...)` 软删 | ✅ |
| `clear()` | `toCollection().modify(...)` **全表软删，不物理清库** | ✅ |

**内存层**（`HistoryServiceImplementation`，字段 `CACHE_SIZE = 5e3` L10511）：

| 成员 | 行号 | 行为 |
|---|---|---|
| `onBootstrap()` | L10518–L10547 | 先 `onCleanup()` 再 `load()` 预热；订阅 `MessageType.HISTORY_UPDATE`，按 `action` 分派 add / remove / add-batch / remove-batch / clear，**全部以 `remote = true` 调用**（不再回写 DB、不再广播） |
| `load()` | L10558–L10585 | `enableHistory` 关则清缓存；`table.orderBy("timestamp").reverse().limit(5000)`，索引扫描失败回退全量 `toArray()` + 手工排序；过滤 `is_deleted` 后 `hydrateHistoryCache`；`emit(HISTORY_LOADED, items.length)` |
| `add(id, status, remote)` | L10586–L10613 | 归一化 id → `touch()` 触碰 LRU → 非 remote 时 `Repository.history.add` + `broadcast(HISTORY_UPDATE,{action:"add"})` → `emit(HISTORY_ADDED)` + `emit(HISTORY_CHANGED)` |
| `remove(id, remote)` | L10614–L10638 | 删缓存项 → 持久层 `remove`（失败则 `touch` 回滚）→ 广播 → `emit(HISTORY_REMOVED,{id, prevStatus})` |
| `addBatch(ids, status, remote)` | L10639–L10662 | 逐 id `touch()` → `Repository.history.bulkAdd` → 广播 `add-batch` → 逐 id `emit(HISTORY_ADDED)`；**只 emit 一次 `HISTORY_CHANGED`** |
| `removeBatch(ids, remote)` | L10663–L10689 | 先记 `prevStates` 再删缓存 → `bulkRemove`（失败回滚全部 `touch`）→ 广播 `remove-batch` |
| `clear(remote)` | L10690–L10709 | 先备份 `Map` 再 `clear()` → 持久层 `clear()`（失败则整表回滚）→ 广播 `clear` → `emit(HISTORY_CLEARED, count)` |
| `has(id, status)` | L10710–L10712 | `hasHistoryEntry`：`enableHistory` 关恒 false；带 status 则严格相等比较 |
| `getStatus(id)` | L10713–L10715 | 归一化后查缓存，返回 status 或 null |
| `touch` / `getNormalizedId` | L10716–L10721 | LRU 触碰 / `IdNormalizer.normalize` |

`hydrateHistoryCache`（L10490–L10498）**逆序遍历** `items` 再 `cache.set`，因为 Map 的插入序就是 LRU 序——正序插入会让最旧的排到最前面、最先被淘汰；逆序让"最新的最后插入"。`touchHistoryCacheEntry`（L10478–L10489）在超 `maxSize` 时删 `keys().next().value`（最旧插入），与 `MemoryCache` 的 FIFO 策略一致。

**所有删除都是软删**。原因是同步：如果删除是物理的，另一台设备的增量拉取永远看不到"这条被删了"，历史会无限复活。墓碑记录 + `is_deleted` 标记让删除也能参与合并。

**`clear()` 只打软删不物理清库**同样出于此：用户的"清空历史"在语义上是"把我这边的都删掉"，但同步层需要知道"删了哪些"。

#### 5.5.3 HistoryManager（UI 侧同步）

`GlobalHistoryManager`（`HistoryManager` 类 L12770–L12852，实例 L12853）负责把数据变化推给已注册的卡片。

**抖动合并**（`requestSync` L12778–L12790）：

```js
requestSync() {
  if (this.isSyncing) { this.pendingSync = true; return; }   // 忙则记一笔
  this.syncAllComponents();
}
// 完成后：
if (pendingSync) { pendingSync = false; schedulePendingSync(); }  // rAF 补跑
```

`HISTORY_LOADED`、`UI_READY`、`HISTORY_CHANGED` 三个事件都走这里。批量添加 50 条只会触发 1–2 次全量刷新，而不是 50 次。

**`toggleWatched(id, isManual = true)`（L12794–L12824）**：

```
normalized = normalizeId(id)
current    = HistoryService.has(normalized, "watched")
target     = current ? "none" : "watched"
target === "watched" ? HistoryService.add(normalized, "watched")
                     : HistoryService.remove(normalized)
ViewStore.set(id, "status", target)
emit(HISTORY_CHANGED)
GlobalFilterManager.requestRefresh()
```

注意它**先写库再改 ViewStore**，顺序不能反：ViewStore 是缓存，源头永远是 Dexie。

**`markBatchWatched(ids)` 是串行 `for await`**（L12838–L12842）。批量操作不做并发，因为每个 `add` 都会 `qCache.invalidate()`，并发反而会互相打脸、产生 N 次无效重算。

#### 5.5.4 ViewStore

`ViewStore`（`ViewStoreImpl` L11019–L11083，实例 L11084）是卡片状态的**内存投影**，避免每次渲染都查库。

| 成员 | 行号 | 行为 |
|---|---|---|
| 结构 | L11020 | `Map<normalizedId, {isSearching, hasMagnet, hasPreviews}>`，**上限 `maxStateEntries = 2000`**（L11022） |
| `getDefaults()` | L11026–L11032 | 三字段默认全 `false`。注意没有 `status`/`magnetUrl` 字段——状态存在 `HistoryService`，磁力 URL 存在 `Repository.cache` |
| `get(id)` | L11033–L11045 | 归一化后命中则 **delete + set 重插**（Map 插入序 = LRU 序），未命中建默认项并 `enforceLimit()` |
| `set(id, key, value)` | L11046–L11053 | 值相同直接 return；否则写字段 + `trace` 日志 + `emit(VIEW_STATE_CHANGED, {id, key, value})` |
| `update(id, updates)` | L11054–L11058 | 逐键调 `set`（会逐键发事件） |
| `release(id)` | L11059–L11064 | 删除条目（由 `ComponentRegistry.unregister` 在实例 Set 空时调用） |
| `clear()` | L11065–L11068 | 全清，构造时已订阅 `SITE_RESET` 自动调用（L11024） |
| `enforceLimit()` | L11069–L11082 | 超 2000 时按 Map 插入序删最旧的 `overflow` 个 |

`release` 由注册表驱动，意味着**同一 id 只要还有一张卡活着，状态就不丢**。分页列表滚到底再滚回来，不会重新查库。

#### 5.5.5 FilterManager（四类过滤）

`GlobalFilterManager`（`FilterManager` 类 L11086–L11192，实例 L11193）维护三个相互独立的过滤器（**不是四个**）：

| 过滤方法 | 行号 | 设置键 | 判定依据 | CSS 类 |
|---|---|---|---|---|
| `applyHistoryVisibility(c)` | L11182–L11191 | `hideViewed` | `HistoryService.has(dataset.id)`（**任意状态**，`watched` 与 `downloaded` 一视同仁） | `.hide-viewed` |
| `applyCensoredFilter(c)` | L11171–L11181 | `hideCensored` | 卡片或其子元素含 `.is-censored`；**且仅当 `location.hostname` 含 `supjav`** | `.hide-censored` |
| `applyCardVisibility(c, hasM)` | L11159–L11170 | `hideNoMagnet` | `hideNoMagnet && !hasM && !isSearching` | `.hide-no-magnet` |

三个方法共用的前置：

```
target = resolveCardRoot(c)                       // L11150–L11152
if (shouldSkipFilters(target)) { 移除对应类; return }   // L11153–L11158
```

`shouldSkipFilters`（L11153–L11158）在两种情况下返回 true：**当前是搜索页**（`pathname` 含 `/search`，或 query 含 `s=` / `search` / `q=` / `keyword=`，L11090–L11094），或目标卡片带 `is-detail`（详情页卡片不应被列表过滤器藏掉）。搜索页跳过过滤是必须的——用户既然在搜，就不能把他搜到的东西藏起来。

**有码过滤只在 supjav 生效**（L11179–L11180）是刻意收窄的：其他站点的"有码"信号不可靠，误判会误伤大量卡片。

**`applyCardVisibility` 的 `isSearching` 判定**（L11167–L11168）让"磁力还没查完"的卡片不被当成"无磁力"藏掉——否则列表刚渲染时所有卡都会闪一下再出现。

注意 `applyCardVisibility` **只切换 `hide-no-magnet` 一个类**，三个过滤器互不干涉，各自独立调用。`EnhancedCard.applyInitialCardState`（L14487）按顺序调 `skipFilters ? null : [applyCardVisibility, applyCensoredFilter, applyHistoryVisibility]`。

**`:has()` 网格塌陷修复**（CSS 层，L2986–L2990）：

```css
[data-enh-grid-container] > *:has(.hide-no-magnet) { display: none !important; }
```

如果只把卡片内部元素 `display:none`，网格项本身仍占位，列表会留下空洞。必须让**网格的直接子项**消失。这条 `:has()` 上浮隐藏规则就是为此写的，前提是卡片必须被 `markGridContainer` 标记过。

**计数广播**：每次过滤后写 `document.body.dataset.fc2HideViewedCount` 等三个数据属性，再 emit `FILTER_COUNTS_CHANGED`，QuickBar 侧读出来显示在按钮 tooltip 上（`baseTitle (n)`）。

#### 5.5.6 墓碑 GC

三层清理（`CleanupServiceImplementation` L16745–L16783，注册 L16784）：

| 层 | 位置 | 条件 | 动作 |
|---|---|---|---|
| 1 | `CleanupService.runTombstoneGC()` L16772 | `is_deleted === 1` 且 `updated_at < now - 30d` | **物理 `delete()`** |
| 2 | `DataService.runGC()` L8207 | `cache.timestamp < now - 14d` | `cache` 表 `delete()` + 内存缓存 `clear()` |
| 3 | 同上 | — | **`history` 的正向记录永不 GC** |

启动后延迟 `5000ms` 执行（`setTimeout(..., 5e3)`），让首屏先渲染完。

`runTombstoneGC` 的查询（L16772–L16782）：

```js
const thresholdDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
await Repository.db.history
  .where("is_deleted").equals(1)
  .and(item => item.updated_at < thresholdDate)
  .delete();
```

**为什么能用字符串直接比较时间？** 因为 `updated_at` 是 ISO 8601（`2026-11-21T03:30:00.000Z`），字典序等于时间序。这是选 ISO 而非 Unix 时间戳的实际收益。

**30 天的选择**：短于 30 天，长期不用的用户可能会在另一台设备上"复活"已删记录（因为墓碑被清了，增量同步看不到删除）；长于 30 天，库会无限膨胀。

---

### 5.6 门户外链

「门户外链」是卡片上的 `IconLink` 按钮，点开是一个 ActionSheet，列出该番号在 13 个外部站点的搜索链接。

#### 5.6.1 PORTAL_CATALOG（13 项）

`PORTAL_CATALOG`（L13050–L13129）：每项 `{id, name, urlTemplate, shouldShow({id, type, hostname})}`，`{id}` 是占位符。

| id | name 来源 | urlTemplate | 显示条件 |
|---|---|---|---|
| `dmm` | `t("portalDmm")` | `https://www.dmm.co.jp/search/=/searchstr={id}` | hostname 不含 `dmm.co.jp` |
| `fc2` | `t("portalFc2")` | `https://adult.contents.fc2.com/article/{id}/?tag=TXpZM05EY3lORFk9` | `type === "fc2"` 且 hostname 不含 `fc2.com` |
| `supjav` | `t("portalSupjav")` | `https://supjav.com/zh/?s={id}` | hostname 不含 `supjav.com` |
| `missav` | `t("portalMissav")` | **`""`（空串）** | hostname 不含 `missav` |
| `tktube` | `t("portalTktube")` | `https://tktube.com/zh/search/{id}/` | hostname 不含 `tktube.com` |
| `javdb` | `t("portalJavdb")` | `https://javdb.com/search?q={id}&f=all` | hostname 不含 `javdb.com` |
| `javbus` | `t("portalJavbus")` | `https://www.javbus.com/{id}` | hostname 不含 `javbus.com` |
| `javlibrary` | `t("portalJavlibrary")` | `https://www.javlibrary.com/cn/vl_searchbyid.php?keyword={id}` | hostname 不含 `javlibrary.com` |
| `fc2ppvdb` | `t("portalFc2ppvdb")` | `https://fc2ppvdb.com/articles/{id}` | hostname 不含 `fc2ppvdb.com` |
| `fd2ppv` | `t("portalFd2ppv")` | `https://fd2ppv.cc/articles/{id}` | hostname 不含 `fd2ppv.cc` |
| `fc2db` | `t("portalFc2db")` | `https://fc2db.net/work/{id}/` | hostname 不含 `fc2db.net` |
| `fc2cmadb` | `t("portalFc2cmadb")` | `https://fc2cmadb.com/articles/{id}` | hostname 不含 `fc2cmadb.com` |
| `sukebei` | `t("portalSukebei")` | `https://sukebei.nyaa.si/?f=0&c=0_0&q={id}` | **`() => true`（无条件）** |

**前 11 项都做"自我排除"**：在 supjav 上不显示 supjav 门户（用户已经在那个站了）。sukebei 例外——它永远显示，因为磁力站没有"你已经在磁力站"这回事。

`type === "fc2"` 的额外限定：`fc2`/`fc2ppvdb`/`fd2ppv`/`fc2db`/`fc2cmadb` 五个站只有 FC2 号才有意义，JAV 番号进不去。

#### 5.6.2 missav 的特殊兜底

`missav` 的 `urlTemplate` 是空串，由 `resolvePortalUrlTemplate`（L13140–L13152）兜底：

```js
if (portal.id === "missav") {
  return type === "fc2"
    ? "https://missav.ws/cn/fc2-ppv-{id}"      // FC2 号有专用路径
    : "https://missav.ws/cn/{id}";             // JAV 号直接拼
}
return portal.urlTemplate;
```

为什么不在 catalog 里直接写死？因为 URL 模板依赖 `type`，而 catalog 的 `urlTemplate` 是静态字符串。这个设计留了个洞：若将来 missav 需要更复杂的分支，得继续往这个函数里塞。

#### 5.6.3 番号格式适配

`createAvailablePortals`（L13154–L13174）在拼 URL 前会按站点改写番号格式：

**sukebei**：日期型番号必须还原成 nyaa 的格式

```js
const parts = parseDateIdParts(id);              // {brand, short, date, serial}
if (parts) {
  const sep = parts.brand === "CARIBBEANCOM" ? "-" : "_";
  return `${parts.date}${sep}${parts.serial}-${parts.short}`;
}
```

例：`1pondo-123456_001` → `123456_001-1pondo`；`caribbeancom-123456-001` → `123456-001-caribbeancom`。

**missav**：先小写，再做品牌归一 + 分隔符修正

| 原前缀 | 归一后 |
|---|---|
| `1pondo-` / `1pon-` | `pondo-` |
| `10musume-` / `10mu-` | `musume-` |

然后若命中 `/^(pondo|pacopacomama|musume|caribbeancom)-/`，把末尾的 `-(\d{2,4})$` 换成 `_$1`。例：`pondo-123456-001` → `pondo-123456_001`。

**替换用函数形式**（L13165）：

```js
template.replace("{id}", () => encodedId)
```

第二参写成 `() => encodedId` 而不是直接传字符串，是为了避免 `$&`、`$1`、`$'` 等**替换模式**被解释。番号里含 `$` 时这是个真实风险（虽然罕见）。

#### 5.6.4 PortalService 的缓存

`PortalService`（L13176–L13255，注册名 `"portal-service"`）：

| 参数 | 值 |
|---|---|
| 上限 | `DEFAULT_PORTAL_CACHE_MAX_SIZE = 300` |
| TTL | `DEFAULT_PORTAL_CACHE_TTL_MS = 10 * 60 * 1000`（10 分钟） |
| 键 | `` `${id}-${type}-${hostname}` `` |

- `onInit` 订阅 `State.on("enabledPortals", () => this.clearCache())` —— **门户开关一改，缓存全清**
- `evictExpiredEntries()` 是**惰性清理**（每次 `getAvailablePortals` 时顺手扫），不是定时器
- 命中时 `delete` 再 `set` 重插，利用 `Map` 插入序实现 LRU
- `enforceCacheLimit` 用 `cache.keys()` 删最旧的溢出项

> 门户链接是纯字符串拼接，理论上不需要缓存。这里缓存的是"过滤 + 格式改写"的结果，主要为了省掉每次都跑 `parseDateIdParts` 与多次正则的开销。300 条上限足够覆盖一个用户的所有浏览历史。

#### 5.6.5 交互链路

```
.click  .btn-external-links
  → PortalService.getAvailablePortals({ id, type, hostname })
    → 空？
       → Toast.show(t("alertNoExternalLinks"), "info")
    → 非空
       → map 加 icon: PORTAL_ICONS[p.id] || IconLink
       → ActionSheet.show(t("labelExternalLinks"), options)
         → 每项 button，onclick: hide() 然后 setTimeout(() => onSelect(), 0)
```

**先 `hide()` 再 `setTimeout(..., 0)` 执行 `onSelect`**（L13320–L13330）：如果先打开新标签页再关闭弹层，浏览器的弹层关闭动画会与标签页切换争抢主线程，视觉上会卡。颠倒顺序后动画先跑，标签页在下一帧打开。

ActionSheet 的项分三种（`createOptionItem` L13290–L13340）：

| 有 `onSelect` | 有 `url` | 都没有 |
|---|---|---|
| `<button>`，`onclick` → hide + onSelect | `<a target="_blank" rel="noopener noreferrer">`，`onclick` **只 hide**（不阻止跳转） | `<button disabled aria-disabled>` |

门户链接走第二条：原生 `<a>` 打开新标签页，比 `GM_openInTab` 更符合用户预期（可以中键、可以 ctrl+click）。

`PORTAL_ICONS`（L12209–L12223）13 个映射见第 13 章附录。
---

### 5.7 同步与备份

两条同步通道（Supabase / WebDAV）共享"合并 → 上传 → 清脏"的骨架，但传输方式、冲突处理、认证模型完全不同。备份则是第三条路径：单文件导入导出，不参与自动同步。

#### 5.7.1 三者的定位

| 能力 | 触发 | 数据量 | 冲突处理 | 需要服务 |
|---|---|---|---|---|
| Supabase 同步 | 自动（定时/实时）+ 手动 | 增量（`sync_dirty`） | 服务端 upsert（后写覆盖） | Supabase 项目 |
| WebDAV 同步 | 自动 + 手动 | 全量文件 | `If-Match` + 412 重试 | 任意 WebDAV |
| 备份导入导出 | 纯手动 | 全量 JSON | 时间戳比较（本地决定） | 无 |

#### 5.7.2 Supabase 通道

**认证流程 `getAuthHeader()`（L15600–L15645）**：

```
1. 读 supabase_jwt → split(".")[1] → atob → JSON.parse
   exp * 1000 > now + 60000 ? → "Bearer " + jwt
   （提前 60 秒判定过期）
2. 读 supabase_refresh_token，无 → return null
3. POST {url}/auth/v1/token?grant_type=refresh_token
   body: { refresh_token }
4. 成功：写回 SUPABASE_JWT、SUPABASE_REFRESH（token 会轮换）、SYNC_USER_ID
5. 失败且 status ∈ {400, 401} 或 response 含 "invalid_grant"：
   删 5 个键 → SYNC_USER_ID / SUPABASE_JWT / SUPABASE_REFRESH_TOKEN /
              CURRENT_USER_EMAIL / LAST_SYNC_TS
```

**提前 60 秒 + refresh 轮换写回**是 JWT 的两条硬规矩：提前判定避免"请求发出时还有效、到达时已过期"；轮换写回避免同一 refresh token 被用两次而作废。

**`request()` 的 anon key 兜底**（L15578–L15598）：

```js
const isAuth = endpoint.includes("/auth/v1/");
if (!isAuth && !headers.Authorization) {
  headers.Authorization = `Bearer ${key}`;   // 用 anon key 充数
}
```

非认证端点若调用方没给 `Authorization`，用 anon key 顶上。这是为了兼容那些只验 `apikey` 头、不验 JWT 的 Supabase 配置。

**401/403 的诊断提示**（L15592–L15596）：失败时重新读一次 config，按情况拼 hint——key 缺失 / key 长度 `< 20` / 缺 `Authorization`。这条 hint 会附在抛出的错误上，最终显示在 Data 页的 Toast 里。

**脏数据上传 `pushDirtyItems()`（L15880–L15905）**：

```js
const dirty = await Repository.db.history
  .where("sync_dirty").equals(1).limit(200).toArray();     // 每批 200 条
const rows = dirty.map(buildSupabaseUpsertPayload);
await http(`${url}/rest/v1/user_history`, {
  method: "POST",
  headers: { apikey, Authorization, "Content-Type": "application/json",
             Prefer: "resolution=merge-duplicates" }     // ← upsert 的关键
});
await Repository.db.history.where("id").anyOf(ids)
  .modify({ sync_dirty: 0, retry_count: 0 });
```

`Prefer: resolution=merge-duplicates` 是 PostgREST 的 upsert 指令：主键冲突时更新而非报错。

`buildSupabaseUpsertPayload`（L15700–L15720）有两点处理：

- `fc2_id`：能转数字就 `parseInt`（FC2 号），否则保留字符串（JAV 号）
- `last_watched_at`：`new Date(timestamp).toISOString()`
- 超过 1 条时比对 `Object.keys().sort().join(",")`，不一致就 `log.error("Payload keys inconsistent")` —— 这是防止某条记录缺字段导致整批 upsert 失败的自检

**增量分页拉取 `pullRemoteHistory()`（L15908–L15945）**：

```
GET {url}/rest/v1/user_history
    ?updated_at=gt.{lastSyncTs}
    &select=fc2_id,last_watched_at,is_deleted,updated_at,status
    &order=updated_at.asc
Header: Range: {page*1000}-{(page+1)*1000-1}

循环直到 remote.length < 1000
  → normalizeSupabaseRemoteRows():
      is_deleted 真 → deletes 数组（字符串 id）
      否则       → { id, timestamp, status, updated_at, is_deleted: 0, sync_dirty: 0 }
  → Dexie 事务内 bulkPut(history) + 对 deletes 逐个软删
```

**`updated_at=gt.{ts}`** 是真正的增量：只拉上次同步之后改动的行，与时间戳无关的全量数据永远不重复传。

**`Range` 头分页**是 PostgREST 的标准分页方式，每页 1000 条（硬编码）。

`performSync`（L15948–L15970）的完整控制流：

```
if (isSyncing) { needsRetry = true; return; }        // 重入 → 排队一次
preferRemote → forceRefresh = true
syncStatus = SYNCING
getAuthHeader() → null ? handleMissingAuth() → return
resolveLastSync(forceRefresh)
记录 syncStartedAt / dirtyBeforeSync
!preferRemote → pushDirtyItems()
pullRemoteHistory()
finalizeSuccessfulSync()
catch → handleSyncError
finally → 释放 isSyncing；needsRetry 则递归一次
```

**`handleMissingAuth()`**（L15845–L15860）：无认证 → debug 日志 + `syncStatus = IDLE` + 手动时 toast `alertLoginRequired`(warn)。注意它把状态设回 `IDLE` 而不是 `ERROR`——"没登录"不是错误，是未配置。

**`finalizeSuccessfulSync()`**（L15862–L15878）：

```js
await HistoryService.load();                     // 重载全量到缓存
Storage.set(LAST_SYNC_TS, now);
lastSyncResult = createSyncResultSummary({ mode: "supabase", status: SUCCESS, ... });
dirtyCount = await Repository.db.history.where("sync_dirty").equals(1).count();
手动时 toast alertWebDAVSyncSuccess
```

最后一句是复用的文案（`alertWebDAVSyncSuccess`），在 Supabase 通道下语义不准，属已知缺陷。

**`needsRetry` 递归的缺陷**（L15962–L15968）：重试时只带 `true`，**丢失了原始的 `isManual` 与 `traceId`**，所以手动同步被重试的那一次会变成静默同步（用户看不到成功/失败提示）。

#### 5.7.3 WebDAV 通道

**`WebDAVClient`**（L16012–L16064，4 个静态方法）是唯一 HTTP 出口，所有方法都走 `request()`：

```js
request(method, url, body, headers, responseType = "text") {
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method, url, data: body,
      headers: { Authorization: this.getAuthHeader(), ...headers },
      responseType, timeout: 3e4,
      onload: res => resolve(res),          // ← 不校验状态码
      onerror: res => resolve(res),
      ontimeout: () => reject(new Error("WebDAV Timeout"))
    });
  });
}
```

`timeout: 30000`（30 秒），只有超时才 reject，其它一律 resolve 由调用方判断状态码。

`getAuthHeader()`（L16013–L16016）：`"Basic " + btoa(user + ":" + pass)`，**每次请求即时读 State.proxy**，所以改密码不用重建 client。

**目录创建 `ensureDirectory(baseUrl, fullPath)`（L16032–L16047）**：

```js
const segments = fullPath.split("/").filter(p => p && !p.includes("."));
//                                                        ↑ 含 "." 的片段一律跳过 = 排除文件名
for (每段累积) {
  res = PROPFIND(`${baseUrl}/${累积路径}`, { Depth: "0" });
  if (res.status === 404) MKCOL(同上);       // 仅 404 才创建
}
```

`!p.includes(".")` 这个过滤是"用扩展名判断文件名"的取巧做法：`fc2_enhanced_sync.json` 含 `.` 被跳过，`backup/2026` 不含 `.` 被当作目录。代价是**目录名不能带点**。

**文件读取 `fetchFile(url, isGzip)`（L16048–L16063）**：

```
GET，responseType = isGzip ? "blob" : "text"
仅 status === 200 处理
ETag 由 /etag:\s*(.*)/i 从响应头提取 → 去引号 → trim
gzip 则 GzipService.decompress() 再 JSON.parse
返回 { data, etag }
异常 → debug 日志后 return null（静默降级）
```

**返回 `null` 而不是抛错**是刻意的：远端文件不存在（首次同步）是正常情况，不该让整个流程走错误分支。

**条件写 `mergeAndUpload()`（L16205–L16243）** —— 整个同步的核心：

```js
const localHistory = await Repository.db.history.toArray();       // 全表入内存
const merged = MergeEngine.merge(localHistory, remoteData?.history, preferRemote);
const payload = await createWebDAVSyncPayload(merged.history);

const headers = { "Content-Type": useGzip ? "application/gzip" : "application/json" };
if (remoteETag) headers["If-Match"] = `"${remoteETag.replace(/"/g, "")}"`;

const res = await this.client.request("PUT", targetUrl, body, headers);

if (res.status >= 200 && res.status < 300) → handleSuccessfulUpload(...)
else if (res.status === 412 && retryOnConflict) → 冲突重试
else throw new Error(`WebDAV PUT failed: ${res.status}`);
```

**`If-Match` 是乐观锁**：请求携带"我认为远端还是这个版本"的 ETag，服务端发现已变则返回 **412 Precondition Failed**。这避免了"两台设备同时改，后写的静默覆盖前者"。

**412 的处理**（L16224–L16241）：

```js
lastSyncResult = { mode: "webdav", status: CONFLICT,
                   summary: t("syncSummaryConflictRetry"),
                   conflict: { localNewer: 0, remoteNewer: 0, merged: 0,
                               explanation: t("syncConflictWebdavRetry") } };
syncStatus = CONFLICT;
this.isSyncing = false;                          // ← 手动释放闸门
return this.runSync(isManual, true, false, false, traceId, propagateErrors);
//                              ↑forceRefresh ↑retryOnConflict=false 防死循环
```

三个计数（`localNewer`/`remoteNewer`/`merged`）**硬编码 0**——冲突面板上显示"本地较新 0 条 / 远端较新 0 条 / 合并 0 条"其实没有真实数据支撑，属未完成的实现。

**为什么必须先 `isSyncing = false` 再递归？** 因为 `runSync` 开头有 `if (this.isSyncing) return;` 守卫。不先释放，递归会立刻返回，冲突永远解不开。

**首次创建不用 `If-None-Match`**：远端文件不存在时 `remoteETag` 为空，走无条件的 PUT（不带 `If-Match`）。这留下一个竞态窗口——两台设备同时首次创建，后写的覆盖前者。考虑到首次同步通常是单设备，这个取舍可接受。

**成功处理 `handleSuccessfulUpload()`（L16244–L16268）**：

```js
newEtag = extractWebDAVEtag(res.responseHeaders) || remoteETag;
Storage.set(WEBDAV_LAST_ETAG, newEtag);
await Repository.db.transaction("rw", history, async () => {
  await history.where("sync_dirty").equals(1).modify({ sync_dirty: 0, retry_count: 0 });
  await history.bulkPut(mergedHistory.map(h => ({ ...h, sync_dirty: 0 })));
});
await HistoryService.load();
Storage.set(LAST_SYNC_TS, now);
lastSyncResult = SUCCESS 摘要；
syncStatus = SUCCESS；
手动时 toast alertWebDAVSyncSuccess
```

**`bulkPut` 合并结果**这一步容易被忽略但很重要：合并后可能有远端新增的行（本地原本没有），必须写回本地，否则下次还要重拉。

**`runSync` 的 finally**（L16306–L16315）：

```js
finally {
  this.isSyncing = false;
  GM_setValue(STORAGE_KEYS.WEBDAV_SYNC_LOCK, 0);    // ← 写 0，不删除
  Logger.groupEnd();
}
```

写 `0` 而不是 `deleteValue`：`acquireWebDAVSyncLock` 读的时候默认值就是 0，两种等价；但保留键可以让用户在 GM 存储面板里看到"锁存在且已释放"。

#### 5.7.4 MergeEngine（合并算法）

`MergeEngine.merge(localHistory, remoteHistory, preferRemote = false)`（L15972–L16009）：

```js
const map = new Map();
for (const r of remoteHistory ?? []) map.set(r.id, normalizeHistoryItem(r));
for (const l of localHistory) {
  const existing = map.get(l.id);
  if (!existing) { map.set(l.id, normalizeHistoryItem(l)); continue; }
  const localTime  = resolveRecordTime(l.updated_at, l.timestamp);
  const remoteTime = resolveRecordTime(existing.updated_at, existing.timestamp);
  if (!preferRemote && localTime >= remoteTime) map.set(l.id, normalizeHistoryItem(l));
  // preferRemote 时保留远端（远端已 set 过）
}
return { history: Array.from(map.values()) };
```

三条规则：

| 情形 | 结果 |
|---|---|
| 只有远端有 | 保留远端 |
| 只有本地有 | 保留本地 |
| 两边都有 | 比较 `updated_at`；`preferRemote` 时**恒取远端**，否则**本地 `>=` 远端取本地**（等时优先本地） |

**"等时优先本地"**是有意的：如果两台设备在同一秒做了同样的操作，本地优先可以避免一次无意义的数据覆盖，同时结果等价。

**`preferRemote` 的用途**：`forcePullSync()`（PullAll）时传 `true`，语义是"以远端为准，把本地的都覆盖掉"。这是用户明确要求"从云端恢复"时的正确行为。

**注意合并结果不删除任何记录**：墓碑（`is_deleted: 1`）也会参与合并，靠 `updated_at` 决定哪边的删除状态胜出。这是软删设计的直接收益。

#### 5.7.5 三重锁

三道独立的并发防护，从内到外：

| 层 | 机制 | 位置 | 作用域 | 失效场景 |
|---|---|---|---|---|
| 1 | `WebDAVProviderImpl.isSyncing` 布尔 | L16137 | 单个 Provider 实例 | 多标签页无法拦截 |
| 2 | `acquireWebDAVSyncLock()` GM 时间戳 | L16104–L16115 | 同一浏览器的所有标签页 | 非原子，存在竞态窗口 |
| 3 | `navigator.locks` Web Locks API | L16465–L16490 | 同源的跨标签页 | 老浏览器无此 API |

**第 2 层 `acquireWebDAVSyncLock`**（L16104–L16115）：

```js
const last = GM_getValue(WEBDAV_SYNC_LOCK, 0);
if (now - last < 1e4) {                          // 10 秒窗口
  if (isManual) emitLocked();                    // 手动时提示
  return false;
}
GM_setValue(WEBDAV_SYNC_LOCK, now);
return true;
```

**10 秒窗口**是经验值：一次同步通常在 1–3 秒内完成，10 秒足够覆盖正常情况，又不至于让崩溃后的残留锁把用户锁太久。

**"非原子"**：读 `last` 与写 `now` 之间没有任何原子保证，两个标签页可能同时读到旧值、同时写入、同时通过。这是尽力而为的锁，真正可靠的排他靠第 3 层。

**第 3 层 `SyncLockCoordinator.runWithLock`**（L16465–L16492）：

```js
if (!navigator.locks) { log.debug("Web Locks unavailable"); return task(); }  // 退化
let acquired = false;
await navigator.locks.request(SYNC_LOCK_NAME, { ifAvailable: true }, async lock => {
  if (!lock) { handleLockedSync(isManual); return; }
  acquired = true;
  await task();
});
return acquired;
```

`{ ifAvailable: true }` 让 `request` 不排队而是立刻返回（拿不到时 `lock` 为 `null`）。若改成默认行为，第二个标签页会一直等着，用户会以为卡死。

`SYNC_LOCK_NAME = "fc2_sync_lock"`（L16464）—— 注意这是**同源**命名空间，所以只有同源的标签页互斥。

#### 5.7.6 调度器

`SyncScheduler`（L16496–L16571）把 `syncInterval` 编码成三种行为：

| `syncInterval` | 语义 | 行为 |
|---|---|---|
| `-1` | 关闭自动同步 | `requestSync()` 直接 return |
| `0` | 实时 | debounce `SYNC_DEBOUNCE_MS`（2000ms）后立刻同步，**不写 `LAST_AUTO_SYNC_TS`** |
| `> 0` | N 分钟节流 | 距上次成功 `< N * 60000` 则 return |

```js
requestSync() {                                    // L16533–L16560
  const interval = State.proxy.syncInterval;
  const mode = State.proxy.syncMode;
  if (interval === -1 || mode === "none") return;

  if (interval === 0) {                            // 实时模式
    this.clearRequestSyncTimer();
    this.syncRequestTimer = setTimeout(
      () => this.dependencies.performSync().catch(...),
      TIMING.SYNC_DEBOUNCE_MS);
    return;                                        // ← 不记时间戳
  }

  const lastAutoSync = GM_getValue(STORAGE_KEYS.LAST_AUTO_SYNC_TS, 0);
  if (Date.now() - lastAutoSync < interval * 60 * 1e3) return;
  this.clearRequestSyncTimer();
  this.syncRequestTimer = setTimeout(() => {
    this.dependencies.performSync()
      .then(() => this.recordAutoSyncTimestamp())  // L16557 只在成功后推进
      .catch((error) => log$7.error("Scheduled sync failed", error));
  }, TIMING.SYNC_DEBOUNCE_MS);
}
```

注意两个模式都**先清旧定时器再设新的**（`clearRequestSyncTimer()` L16566–L16570），所以连续触发只会执行最后一次——这是"抖动合并"，与 `HistoryManager.requestSync` 的思路一致但实现独立。

**"只有成功才推进时间戳"**（`.then(recordAutoSyncTimestamp)`）是节流正确性的关键：如果失败也推进，用户会遇到"同步一直失败，但下次要等 5 分钟才会重试"。

**触发源**（`start()` L16507–L16524）：

1. 启动后 `setTimeout(performSync, SYNC_INIT_DELAY)` —— 5000ms，等首屏先渲染
2. 订阅 `HISTORY_CHANGED` → `requestSync()`
3. 订阅 `COLLECTION_UPDATED` → `requestSync()`

`start()` 幂等（先清定时器、解绑旧订阅），所以用户改设置重新启动调度器不会产生重复定时器。

#### 5.7.7 恢复动作（PushAll / PullAll）

`SyncRecoveryActions`（L16430–L16461）：

| 动作 | 确认文案 | 步骤 |
|---|---|---|
| `forceFullSync`（PushAll） | `t("alertPushAllQuery")` | `markAllHistoryDirty()` → `resetLastSync()` → `performSync(true, true, false)` |
| `forcePullSync`（PullAll） | `t("alertPullAllQuery")` | `resetLastSync()` → `performSync(true, true, true)` |

`markAllHistoryDirty()`：

```js
await Repository.db.history.toCollection().modify({ sync_dirty: 1 });
```

**全表原地标脏**，不重建记录——保留原有 `timestamp`/`updated_at`，避免"推送一次把所有记录时间都刷成现在"。

`resetLastSync()`：`LAST_SYNC_TS = DEFAULT_TIMESTAMP`（`"1970-01-01T00:00:00.000Z"`）。这样下次拉取时 `updated_at=gt.1970` 等价于全量。

三个参数的含义：

| 调用 | `isManual` | `forceRefresh` | `preferRemote` | 效果 |
|---|---|---|---|---|
| PushAll | `true` | `true` | `false` | 忽略 ETag 与节流，本地覆盖远端 |
| PullAll | `true` | `true` | `true` | 忽略 ETag 与节流，远端覆盖本地 |

`forceRefresh = true` 的作用（`WebDAVProvider.performSync` L16327–L16340）：`GM_deleteValue(WEBDAV_LAST_ETAG)`，强制下一次 `shouldFetchWebDAVRemoteState` 返回真。

#### 5.7.8 备份格式 v4

```json
{
  "appName": "FC2PPVDB Enhanced",
  "version": 4,
  "timestamp": 1792938649852,
  "settings": { ... },
  "history": [ { "id": "...", "status": "watched", "timestamp": 0,
                 "updated_at": "ISO", "is_deleted": 0, "sync_dirty": 0 } ]
}
```

`BACKUP_FORMAT_VERSION = 4`（L16992）。

**23 键白名单 `ALLOWED_BACKUP_SETTINGS_KEYS`（L16993–L17017）**：

| # | 键 | # | 键 |
|---|---|---|---|
| 1 | `previewMode` | 13 | `enableActressName` |
| 2 | `hideNoMagnet` | 14 | `language` |
| 3 | `hideCensored` | 15 | `syncMode` |
| 4 | `enableHistory` | 16 | `syncInterval` |
| 5 | `hideViewed` | 17 | `replaceFc2Covers` |
| 6 | `enableFollows` | 18 | `enabledPortals` |
| 7 | `loadExtraPreviews` | 19 | `userGridColumns` |
| 8 | `enableQuickBar` | 20 | `debugMode` |
| 9 | `showViewedBtn` | 21 | `cardDensity` |
| 10 | `showIdBadge` | 22 | `cardPrimaryActions` |
| 11 | `enableMagnets` | 23 | `settingsPreset` |
| 12 | `enableExternalLinks` | | |

**不在白名单的（刻意排除）**：

| 键 | 排除理由 |
|---|---|
| `webdavUrl` / `webdavUser` / `webdavPass` / `webdavPath` | 含凭据 |
| `supabaseUrl` / `supabaseKey` / `supabaseEmail` / `supabasePassword` | 含凭据 |
| `lastSyncResult` | 会话态，导入无意义 |
| `syncStatus` | 运行时态 |
| `isSelectionMode` | 临时 UI 态 |
| `settingsSearchQuery` | 搜索框临时态 |
| `settingsCollapsedGroups` | 折叠态属个人偏好，但不入白名单 |
| `accentColor` | **注：白名单里没有它**，属遗漏 |
| `lastSyncTs` | 时间戳，导入会打乱增量 |

**导出端的 `settings` 却包含凭据**（`exportData` L17236–L17261）：

```js
const { syncStatus: _s, ...persistentSettings } = State.proxy;
```

只剥了 `syncStatus`，其余**包括 `webdavPass`、`supabaseKey` 都写进文件**。过滤只发生在导入端（`filterImportedSettings`）。这意味着：

- 导出的备份文件**含明文凭据**（实际是解密后的值，因为 `State.proxy` 里是明文）
- 导入别人的备份不会覆盖自己的凭据（被白名单挡掉）

这是一个安全权衡：导出文件可能被分享，用户需要自行注意。见第 12 章。

**历史归一化管线**（L17038–L17100）：

| 函数 | 规则 |
|---|---|
| `parseTimestamp` | number 且 > 0 → 原值；字符串 → `Date.parse`；否则 null |
| `normalizeBinaryFlag` | **只认 `1` 或 `true`**；字符串 `"1"` 被判为 `0` |
| `getRecordTimestamp` | `updated_at ?? timestamp ?? 0` |
| `shouldReplaceImportedRecord` | 严格大于才替换（**同时间戳保留先到者**） |
| `normalizeHistoryItem` | `id` 必须是非空 string；`status` 必须 ∈ `{watched, downloaded}` |
| `normalizeUniqueRecords` | Map 按 id 去重 |
| `normalizeBackupPayload` | 逐条归一 + 去重 |

`normalizeBinaryFlag` 只认 number 与 boolean，是因为历史数据里 `is_deleted` 一直是 number；若把字符串 `"1"` 也认作真，可能与早期某个 bug 版本写入的字符串值混淆。

**错误码 `classifyBackupPayload`（L17115–L17140）**：

| 条件 | 错误码 |
|---|---|
| 非对象 / `version` 非正整数 / `settings` 非对象 / `history` 非数组 | `invalid_payload` |
| `version > 4` | `unsupported_version` |
| JSON 解析失败 | `invalid_json` |
| 文件读取失败 | `read_failed` |
| 应用失败 | `apply_failed` |

**导入差异预览 `buildBackupImportDiff`（L17153–L17175）**：

```js
for (const [key, value] of Object.entries(filtered)) {
  if (!(key in currentSettings)) diff.settingsAdded.push(key);
  else if (JSON.stringify(value) !== JSON.stringify(currentSettings[key]))
    diff.settingsChanged.push(key);           // ← 键序敏感
}
diff.historyToImport = data.history.length;
diff.existingHistoryCount = currentHistory.length;
```

**`JSON.stringify` 深比较是键序敏感的**：`{a:1,b:2}` 与 `{b:2,a:1}` 会被判为"已变更"。实际影响很小（配置对象的键序通常稳定），但用户可能看到"3 项设置将变更"而实际值相同。

`formatBackupImportDiff`（L17204–L17218）固定输出三行：

```
Settings to add: N
Settings to change: N
History rows: N (current: M)
```

有变更项时追加 `Changed keys: a, b, c`。

**导入应用 `applyImport`（L17314–L17327）**：

```js
for (const key of ALLOWED_BACKUP_SETTINGS_KEYS) {
  if (key in data.settings) {
    State.proxy[key] = key === "language"
      ? normalizeLocalePreference(data.settings[key])     // 语言特判
      : data.settings[key];
  }
}
await Repository.db.transaction("rw", Repository.db.history, async () => {
  await Repository.db.history.bulkPut(data.history);        // 整批覆盖
});
```

**语言特判**：备份文件可能来自旧版本，`language` 值是 `"zh"` 这类 legacy 值，必须过一遍归一化。其它键不需要。

**`bulkPut` 全覆盖**：时间戳比较已经在 `normalizeUniqueRecords` 阶段完成，`bulkPut` 直接按 id 写入/覆盖，不再判断。

**导出文件名与资源释放**（L17244–L17254）：

```js
const download = `fc2_enhanced_backup_${new Date().toISOString().slice(0, 10)}.json`;
// Blob → URL.createObjectURL → a.click()
setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 100);
```

**100ms 后 revoke**：立即 revoke 会让下载中断（浏览器还没来得及读 blob），延时太短是常见 bug。100ms 是经验安全值。

#### 5.7.9 同步状态在 UI 上的表达

四个字段驱动 Data 页与 QuickBar：

| 字段 | 取值 | 用途 |
|---|---|---|
| `syncMode` | `none` / `supabase` / `webdav` | 显示哪个 Provider 区块 |
| `syncStatus` | `idle` / `syncing` / `success` / `error` / `conflict` | 状态胶囊的颜色与文案 |
| `lastSyncResult` | 对象或 `null` | 详情面板（时间/计数/冲突说明） |
| `lastSyncTs` | ISO 字符串 | "上次同步时间" |

状态胶囊的五个配色（CSS L5426–L5469）：

| 状态 | 背景 | 文字 | 边框 |
|---|---|---|---|
| `idle` | `surface-item` | `text-muted` | `rgba(muted,.20)` |
| `syncing` | `rgba(primary,.12)` | `primary` | `rgba(primary,.20)` |
| `success` | `rgba(success,.12)` | `success` | `rgba(success,.20)` |
| `error` | `rgba(danger,.12)` | `danger` | `rgba(danger,.20)` |
| `conflict` | `rgba(warn,.12)` | `warn` | `rgba(warn,.20)` |

同一公式 `rgba(x,.12)` 底 + `x` 文字 + `rgba(x,.20)` 边，五态只是换 `x`。

---

### 5.8 设置面板

设置面板是一个 **Shadow DOM 内的单页应用**：宿主只挂一个空 `<div>`，所有 UI 都在 shadow root 里，因此完全不受站点 CSS 污染。

#### 5.8.1 双层 Shadow DOM 结构

```
document.body
  ├─ div#fc2-modern-ui-host          ← UIHost，shadow root A（所有浮层）
  │     └─ .fc2-fab-container / .fc2-toast-container / .enh-viewer-backdrop ...
  └─ div#fc2-enh-settings-host       ← 设置面板，shadow root B
        └─ div#fc2-enh-settings-container
              └─ #shadow-root (open)
                    ├─ <style>   getComponentStyles(Config.CLASSES)
                    ├─ div.enh-modal-backdrop
                    └─ div.fc2-enh-settings-panel.has-shadow-isolate
                          ├─ header.fc2-enh-settings-header
                          │     ├─ .fc2-enh-settings-heading > h2
                          │     └─ .fc2-header-actions > button.close-btn
                          └─ div.fc2-enh-settings-body
                                ├─ div.fc2-enh-settings-primary-nav#tab-buttons
                                └─ div.fc2-enh-settings-content#tab-content-container
```

**为什么设置面板不放进 UIHost 的 shadow root？** 因为 UIHost 的 z-index 是 `2147483647`（最大值），设置面板需要独立控制层级（`--fc2-z-settings = 2147483550`，低于 UIHost 的浮层）。两个 shadow root 各自管理自己的层级，互不干扰。

`createSettingsPanelView`（L17639–L17683）的构建顺序：`panel` → `container` → `attachShadow({mode:"open"})` → `<style>` → 结构 → 返回 `{panel, shadow}`。

`ensurePanel()`（L17821–L17833）懒挂载：只在第一次 `show()` 时 `document.body.appendChild`，之后复用。面板**只创建一次**，关闭只是加 `is-hidden` 类。

#### 5.8.2 四个标签页

`getTabsConfig()`（L17598–L17603）返回固定顺序：

| 顺序 | id | 标题 | category | entrypoints | 图标 |
|---|---|---|---|---|---|
| 1 | `data` | `t("tabData")` | `sync` | `["sync-center"]` | `IconDatabase` |
| 2 | `settings` | `t("tabSettings")` | `configure` | `["quick-preferences"]` | `IconSliders` |
| 3 | `debug` | `t("labelTechnicalLogs")` | `diagnose` | `["support-bundle"]` | `IconBolt` |
| 4 | `about` | `t("tabAbout")` | `info` | `[]` | `IconCircleInfo` |

默认标签页是 `data`（`SETTINGS_PANEL_DEFAULT_TAB_ID = "data"`，L17605）。用户上次停留的标签页由 `last_settings_tab` 记忆（`mountTabContent` 时 `Storage.set`）。

> 文档中常说的"5 个标签页"实际是 4 个 Tab + 1 个"设置页内的 5 个分组"。`settings` 这一个 Tab 内部才是 5 分组 2 栏布局。

#### 5.8.3 Tab 切换状态机

切换是**异步的、可被打断的、带缓存**的，用三重机制保证一致性：

**机制 1：`switchToken` 令牌**（L17715 / L17747 / L17777）

```js
const token = ++this.switchToken;
// 后续每个 await 之后都校验：
if (token !== this.switchToken) return;      // 已被新的切换取代，放弃
```

快速连点四个 Tab 会产生 4 个并发 `switchTab`，只有最后一个的 token 匹配，前三个全部静默退出。

**机制 2：`isSwitching` + `pendingTabId`**（L17761–L17767）

```js
if (this.isSwitching) {
  this.pendingTabId = tabId;                 // 只记最后一次
  if (intent) setPendingSettingsNavigationIntent({ ...intent, targetTab: tabId });
  return;
}
```

不排队多份内容，**只留最后一次意图**——用户连点 A→B→C→D，最终只需要渲染 D。

**机制 3：`finishSwitchCycle(token)`**（L17896–L17906）

```js
if (token !== this.switchToken) return;
this.isSwitching = false;
const next = this.pendingTabId;
this.pendingTabId = null;
if (next && next !== this.currentTab) void this.switchTab(next);   // 兑现排队请求
```

**Tab 缓存** `tabCache: Map<tabId, HTMLElement>`（L17735）：渲染过的 Tab 的 DOM 保留在 Map 里，切回来时直接 `append` 复用。

**缓存失效规则 `shouldInvalidateTabCache(currentTab, nextTab, hasCached)`（L17621）**：

```js
return currentTab === nextTab && hasCached;
```

**重复点击当前 Tab 会强制重建**——这是给用户的一个"刷新"手段（比如日志页点自己一下就是重新拉日志）。

**进出场动画**：

| 阶段 | 类 | 效果 |
|---|---|---|
| 离场 | `.fc2-leaving` | `translateY(-16px) scale(1.02)`，`pointer-events: none` |
| 入场初始 | 默认 | `opacity: 0; translateY(16px) scale(0.98)` |
| 入场完成 | `.fc2-entering` | 归位 |

`resolveTabEnterDelay(hasOldContent, hasCache)`（L17622）：命中缓存才等 `UI_TRANSITION_FAST`（150ms），否则 0——缓存命中的 Tab 是瞬时出现，等太久反而显得卡。

**双层 `requestAnimationFrame`**（L17886）：

```js
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (token !== this.switchToken) return;
  content.classList.add("fc2-entering");
  ...
}));
```

单层 rAF 不够：第一帧元素刚插入还没完成样式计算，此时加类浏览器可能合并两次样式变更、跳过过渡。双层保证第一帧真正绘制了"初始态"，第二帧再加 `.fc2-entering` 才能触发过渡。

#### 5.8.4 设置页的 5 分组 2 栏布局

`renderSettingsTab()`（L19713–L19749）构建 `createSettingsTabGrid`（L19690–L19711）：

```
div.fc2-settings-grid                              (grid: minmax(0,1.3fr) minmax(320px,0.9fr))
  ├─ div.fc2-settings-grid-main                    ← 左主栏
  │    ├─ createAppearanceCard     (data-settings-group="appearance")
  │    ├─ createFilterCard         ("filters")
  │    └─ createFeatureCard        ("enhancements")
  └─ div.fc2-settings-grid-side                    ← 右侧栏
       ├─ createCardActionLayoutCard ("card-actions", .is-advanced)
       └─ createPortalsCard           ("portals", .is-advanced)
```

五个分组键（`SETTINGS_GROUP_KEYS` L19358）：

```js
["appearance", "filters", "enhancements", "card-actions", "portals"]
```

各卡内容：

| 分组 | 卡片标题 | 控件 |
|---|---|---|
| `appearance` | `t("groupAppearance")` | 预览模式下拉、网格列数下拉、密度下拉、强调色选择器、语言下拉 |
| `filters` | `t("groupFilters")` | 隐藏无磁力 / 隐藏有码 / 隐藏已看（3 个 CheckboxRow） |
| `enhancements` | `t("groupDataHistory")` | 5 个主开关 + 高级区块 5 个开关 |
| `card-actions` | `t("groupCardActions")` | 6 个卡片动作 CheckboxRow（`.is-advanced`） |
| `portals` | `t("groupExternalPortals")` | 全选/全不选按钮 + 13 项门户复选框网格（`.is-advanced`） |

`.is-advanced` 的三张卡受"高级模式"折叠控制（`createSettingsTabGrid` 的 className 模板）：

```js
`fc2-settings-tab ${"is-advanced-visible"}`       // L19735
```

**这是一个常量表达式**：`${"is-advanced-visible"}` 是字面量拼接，永远输出 `is-advanced-visible`。原本应该是 `${showAdvanced ? "is-advanced-visible" : "is-advanced-hidden"}` 之类的条件，现在条件分支已退化为恒真——即**高级区块永远显示**，CSS 里的 `.is-advanced-hidden` 规则成为死代码。

#### 5.8.5 控件库

`Checkbox`（L18381–L18402）：

```js
{
  id: "set-" + props.id,           // 前缀避免与宿主的 id 冲突
  type: "checkbox",
  checked: props.checked,
  onchange: props.controller && props.binding
    ? undefined                    // 走双向绑定，手写 onchange 会被覆盖
    : props.onChange
}
// 外层 label.fc2-enh-checkbox-label[for="set-<id>"] + span.fc2-enh-checkbox-text
```

**`controller && binding` 时不设 `onchange`** —— 因为 `controller.bind()` 内部会自己挂监听，两套并存会重复触发。

`Input`（L18446–L18486）有一个特殊处理：

```js
type: props.type === "number" ? "text" : props.type,
inputMode: props.type === "number" ? "numeric" : undefined,
pattern:  props.type === "number" ? "[0-9]*" : undefined
```

**`type="number"` 实际渲染成 `type="text"` + `inputMode="numeric"`**。原因：`type="number"` 在中文输入法下会吞字符、滚动滚轮会改值、`e.target.value` 在非法输入时返回空串。用 `text` + `inputMode` 既保留移动端数字键盘，又避免这些坑。

`Input` 的校验（L18464–L18478）：

```js
oninput = e => {
  const result = props.validator?.(e.target.value);
  if (result !== true && result !== undefined) {
    input.classList.add("invalid");
    input.title = result.error || "Invalid input";
  } else {
    input.classList.remove("invalid");
    input.title = "";
  }
  ...
};
```

`Select`（L18488–L18521）：`opt.value === value` 时选中；`value === undefined` 时全不选（用于"未配置"状态）。

`Card`（L18524–L18545）：

```js
div.fc2-panel-card[.is-collapsed][data-settings-group=props.dataGroupKey]
  h4.fc2-panel-card-heading
    [icon]
    span.fc2-card-title
    subtitle                       ← 缺陷：这里
    subtitle                       ← 同一行重复渲染了一次（L18539–L18540）
  div.fc2-panel-card-body
```

`StatItem`（L18547–L18562）：`div.fc2-stat-item` 内 `div.fc2-stat-label` + `div.fc2-stat-value#stat-<id>`。`value` 可以是 `HTMLElement`（`appendChild`），支持后续动态更新——Data 页的"缓存条目数"就是这么做的。

`ColorPicker`（L18581–L18612）：

```js
button.fc2-color-option
  data-value = option.value
  title = option.label
  style["--option-color"] = option.value
// 点击：
updateSelection(value);                    // 切 is-active
State.proxy[binding] = value;             // ← 未判断 binding 是否存在（缺陷）
onChange?.(value);
```

**7 种强调色**（`accentColorOptions` L19410–L19420）：

| 值 | i18n 键 | 色名 |
|---|---|---|
| `#ffffff` | `accentColorDefault` | 经典白 |
| `#cba6f7` | `accentColorPurple` | 赛博紫 |
| `#f5c2e7` | `accentColorPink` | 樱花粉 |
| `#89b4fa` | `accentColorBlue` | 深海蓝 |
| `#a6e3a1` | `accentColorGreen` | 翡翠绿 |
| `#fab387` | `accentColorOrange` | 活力橙 |
| `#f9e2af` | `accentColorGold` | 皇家金 |

应用点 `UIManager.applyAccentColor()`（L15490–L15510）：

```js
document.documentElement.style.setProperty("--fc2-primary", color);
document.documentElement.style.setProperty("--fc2-primary-rgb", hexToRgb(color));
```

写 `documentElement` 而不是 body，是为了让 UIHost 的 shadow root 也能通过 CSS 变量继承拿到新值。

`hexToRgb` 有一个已知 bug（L15529–L15535）：三位简写 `#fff` 会解析错误——`slice(1,3)` 取到 `ff`，`slice(3,5)` 取到空。不过 7 种预设色都是六位，实际不触发。

#### 5.8.6 分组折叠与焦点

`applySettingsCollapsedGroups(grid, collapsedGroups)`（L19360–L19373）：

```js
for (const el of grid.querySelectorAll("[data-settings-group]")) {
  const key = el.dataset.settingsGroup;
  const collapsed = collapsedGroups.includes(key);
  el.classList.toggle("is-collapsed", collapsed);
  el.querySelector(".fc2-card-collapse-toggle")
    ?.setAttribute("aria-expanded", String(!collapsed));
}
```

折叠状态持久化在 `settingsCollapsedGroups` 数组里（GM 键同名）。

`applySettingsGroupSpotlight(grid, groupKeys)`（L19374–L19380）：加 `is-home-spotlight` 类，CSS 用它做高亮。

**焦点意图机制**：从 QuickBar 或 Data 页跳进设置面板时，可以指定"要重点看哪几个分组"。

```js
resolveSettingsFocusGroupsFromIntent(intent) {      // L17695–L17702
  if (intent?.targetTab === "settings" && intent?.presetKey === "quick-preferences") {
    return ["appearance", "card-actions", "enhancements"];
  }
  return [];
}
```

只有 `quick-preferences` 这一个预设键有定义。命中时还会清空 `settingsCollapsedGroups = []`（全展开以便高亮可见）。

`setPendingSettingsNavigationIntent` / `consumePendingSettingsNavigationIntent`（L17686–L17694）：意图是**一次性**的，`consume` 时立即清空，避免下次打开面板意外触发。

#### 5.8.7 搜索框的"半实现"

`renderSettingsTab`（L19720–L19725）里有：

```js
const initialQuery = normalizeSettingsSearchQuery(State.proxy.settingsSearchQuery || "");
State.proxy.settingsSearchQuery = initialQuery;
```

`normalizeSettingsSearchQuery` = `value.trim().toLowerCase()`（L19357）。

但**这一区间里没有任何搜索输入框被渲染出来**。查询串被归一化后就不再被使用。这是一个预留接口（`settings_search_query` 存储键、i18n 键都已备好），功能本身未接线。

#### 5.8.8 键盘与关闭

`handleKeyDown`（L17790–L17800）：

| 键 | 动作 |
|---|---|
| `Ctrl/Cmd + S` | `preventDefault()` + `saveAndClose()` |
| `Escape` | `hide()` |

`saveAndClose()`：Toast `alertSettingsSaved` + `hide()`。设置本就是**即时写入**的（每个控件 `onChange` 直接写 `State.proxy`），所以"保存"实际只是关闭 + 给一个确认反馈。

`hide()`（L17740–L17760）清六样东西：

```js
panel.classList.add("is-hidden");
document.body.classList.remove("fc2-settings-open");     // 恢复滚动
document.removeEventListener("keydown", this.handleKeyDown);
clearTimeout(this.pendingMountTimer);
this.switchToken += 1;                                   // 使在途挂载失效
this.isSwitching = false;
this.pendingTabId = null;
OverlayStack.remove(this.overlay);
emit(PANEL_CLOSED);
```

`switchToken += 1` 让所有在飞的 `mountTabContent` 定时器醒来后立刻发现令牌不匹配而放弃——否则关闭面板后异步渲染仍在往已隐藏的容器里塞 DOM。

#### 5.8.9 语言切换的重建

```js
CoreEvents.on(AppEvents.LANGUAGE_CHANGED, () => {
  SettingsPanel.clearCache();                                        // 清空 Tab 缓存
  if (!document.body.classList.contains("fc2-settings-open")) return;
  void SettingsPanel.switchTab(SettingsPanel.currentTabId);          // 重建当前 Tab
});
```

**必须清缓存 + 强制重建**，因为 i18n 文本是在渲染时写死到 DOM 里的（不是响应式绑定）。不清缓存会看到中英混杂。

同一事件还会触发 `QuickBarService` 重建（`MenuService.register()` + `render()`），因为菜单项与工具提示也是渲染时固定的。
---

### 5.9 快捷栏与批量操作

三个独立但联动的组件：FAB 快捷栏（`QuickBarService`）、批量操作条（`BatchBar`）、选择服务（`BatchSelectionService`）。

#### 5.9.1 FAB 结构与按钮

`createQuickBarView()`（L18007–L18054）：

```
div.fc2-fab-container
  ├─ div.fc2-fab-actions
  │    ├─ button.fc2-fab-btn   (IconRotate)      手动同步
  │    ├─ button.fc2-fab-btn   (IconEyeSlash)    隐藏已看
  │    ├─ button.fc2-fab-btn   (IconMagnet)      隐藏无磁力
  │    ├─ button.fc2-fab-btn   (IconBan)         隐藏有码
  │    ├─ button.fc2-fab-btn   (IconListUl)      选择模式
  │    ├─ button.fc2-fab-btn   (IconGear)        打开设置
  │    └─ button.fc2-fab-btn   (IconArrowUp)     回到顶部
  └─ button.fc2-fab-trigger
       ├─ span.fc2-icon (IconPlus)
       └─ div.fc2-sync-dot.<syncStatus>
```

**同步按钮的三分支**（L18012–L18028）：

```js
if (State.proxy.syncMode === "none") {
  Toast.show(t("syncModeNone"), "info");
  SettingsPanel.show("data");          // 顺手把用户带到数据页去配置
} else if (State.proxy.syncStatus === "syncing") {
  Toast.show(t("labelSyncing"), "info");
} else {
  void SyncService.performSync(true).catch(() => void 0);   // 手动同步，吞掉 rejection
}
```

**未配置同步时点同步按钮会直接把设置面板打开到 data 页**——这是全脚本里少见的"引导式"交互。

**开关型按钮的自更新**（`createQuickBarButton` L17984–L18006）：

```js
onclick: e => {
  e.preventDefault(); e.stopPropagation();
  if (prop) { appState[prop] = !appState[prop]; return; }   // ← 直接写状态，不碰 DOM
  onClick?.();
}
```

点击后**只改 `State.proxy`，不改按钮 class**。按钮的 `active` 状态由 `bindStateUpdates` 里订阅的 `State.on` 回调统一刷新（`applyQuickBarStateChange`）。单向数据流：点击 → 改状态 → 状态变更事件 → 刷新 UI。

**同步状态点 `.fc2-sync-dot`** 的显示逻辑（`shouldShowQuickBarSyncDot` L17936–L17944）：

| 条件 | 显示 |
|---|---|
| `syncMode === "none"` 或 `syncStatus === "idle"` | 否 |
| `syncStatus === "success"` | 仅当距 `completedAt` 不足 `TOAST_DEFAULT_DURATION`（3000ms） |
| 其它（`syncing`/`error`/`conflict`） | 是 |

**成功绿点只亮 3 秒**，然后自动消失（`scheduleSyncDotAutoHide` L18104–L18117 用 `setTimeout` 到点重设 `display`）。持续亮着会让用户误以为有未处理的事项。

`.fc2-sync-dot` 的类名直接承载状态（`className = `fc2-sync-dot ${value}``，L17970），CSS 用 `.fc2-sync-dot.syncing` 等选择器上色。

**过滤按钮的计数回写**（`applyQuickBarFilterCountUpdate` L17946–L17957）：

```js
const baseTitle = btn.dataset.baseTitle || btn.dataset.title;
const next = formatQuickBarFilterTitle(baseTitle, count);   // "隐藏已看 (12)"
btn.dataset.title = next;
btn.setAttribute("aria-label", next);
btn.title = next;
```

**同时写三个属性**：`data-title`（供 `SmartTooltips` 读）、`aria-label`（无障碍）、`title`（原生 tooltip 兜底）。三者不一致会出现"鼠标悬停看到的和 screen reader 念的不是一个数"。

计数来源是 `document.body.dataset.fc2HideViewedCount` 等三个属性（`FilterManager` 每次过滤后写入）。

#### 5.9.2 FAB 拖拽与位置记忆

`DragManager`（L17331–L17463）是 FAB 唯一的拖拽实现。

**位置模型**：`{anchorX, x, anchorY, y}`

```js
{ anchorX: "right", x: 20, anchorY: "bottom", y: 40 }     // 默认
```

**为什么用锚点而不是绝对坐标？** 绝对坐标 `{left: 1200, top: 800}` 在窗口缩放后会跑到屏幕外。锚点 `{right: 20, bottom: 40}` 天然跟随窗口边缘。

`applyAnchor(config)`（L17374–L17382）：

```js
el.style.transition = "none";
el.style.transform = "translate3d(0,0,0)";
el.style.left  = anchorX === "left"  ? `${x}px` : "auto";
el.style.right = anchorX === "right" ? `${x}px` : "auto";
el.style.top    = anchorY === "top"    ? `${y}px` : "auto";
el.style.bottom = anchorY === "bottom" ? `${y}px` : "auto";
```

**只设一侧，另一侧置 `auto`** —— 同时设 `left` 和 `right` 会导致元素被拉伸。

**拖拽三阶段**：

| 阶段 | 关键动作 |
|---|---|
| `onDragStart`（L17391） | 忽略非左键；记起点与 `getBoundingClientRect()`；锚点样式转绝对 `left`/`top` 并清 transform |
| `onDragMove`（L17409） | `cancelable` 时 `preventDefault`；**任一维位移 > 5px 置 `hasMoved = true`**；实际位移写成 `translate3d(dx,dy,0)` 在 `requestAnimationFrame` 内执行 |
| `onDragEnd`（L17421） | 见下 |

**5px 阈值**是区分"点击"与"拖拽"的关键：触屏点击时手指几乎必然有 1–3px 抖动，阈值太低会把点击误判成拖拽、按钮永远点不动。

**`onDragEnd` 的吸附算法**：

```js
if (!hasMoved) { applyAnchor(currentConfig); return; }   // 没动过 → 复位，保证 click 触发

const rect = el.getBoundingClientRect();
const isRight  = rect.left + rect.width  / 2 > innerWidth  / 2;   // 中心点判左右
const isBottom = rect.top  + rect.height / 2 > innerHeight / 2;

const targetMargin = 20;
const topPx  = Math.min(innerHeight - rect.height - targetMargin,
                        Math.max(targetMargin, rect.top));        // 上下夹紧防出屏
const leftPx = isRight ? innerWidth - rect.width - targetMargin : targetMargin;

el.style.transition = "all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)";
el.style.left = `${leftPx}px`; el.style.top = `${topPx}px`;

GM_setValue(FAB_POSITION, JSON.stringify({
  anchorX: isRight ? "right" : "left", x: 20,
  anchorY: isBottom ? "bottom" : "top",
  y: isBottom ? innerHeight - topPx - rect.height : topPx
}));

setTimeout(() => applyAnchor(config), 300);                // 动画结束后固化锚点
```

**只能贴左右 20px，不能停在中间**：`leftPx` 只有两个取值（`20` 或 `innerWidth - width - 20`），纵向则保留用户的拖动高度（夹紧在 20px 边距内）。这是"半自由拖拽"——横向吸附、纵向自由。

**300ms 后 `applyAnchor`** 把动画结果转成锚点定位，这样窗口缩放时 FAB 会正确跟随新边缘，而不是停在旧像素位置。

**`hasMoved` 的双重用途**（L18170）：FAB trigger 的 click 处理里

```js
if (!dragManager.hasMoved) { toggleActionsVisible(); }
```

拖拽结束时浏览器仍会派发一次 `click`。没有这个判断，每次拖完 FAB 都会意外展开。

**关闭 FAB 的点击外部检测**（L18178–L18184）：

```js
document.addEventListener("click", e => {
  if (!e.composedPath().includes(container) && actions.classList.contains("visible")) {
    actions.classList.remove("visible");
    trigger.classList.remove("active");
  }
}, true);
```

**`composedPath()` 而非 `contains()`**：FAB 在 Shadow DOM 内，`e.target` 在穿透 shadow 边界时会被重定向到宿主元素，`container.contains(e.target)` 恒为假。`composedPath()` 返回完整的事件路径，能正确判断。

监听挂在 **capture 阶段**，保证在页面其它处理器之前执行。

#### 5.9.3 选择模式与批量条

`BatchSelectionService`（L14431–L14484，注册名 `"selection-service"`）：

| 方法 | 行为 |
|---|---|
| `toggleSelection(id)` | Set 增删后 `emitUpdate()` |
| `setSelection(id, selected)` | 显式设置 |
| `isSelected(id)` | 查询 |
| `getSelectedIds()` | 返回数组 |
| `getCount()` | 数量 |
| `clearSelection()` | **空集不广播**（避免无意义重渲染） |
| `selectAll(ids)` | 全选 |

`emitUpdate()` → `CoreEvents.emit(SELECTION_CHANGED, { ids, count })`。

`onInit` 订阅 `isSelectionMode`：**退出选择模式自动清空选择**。

**卡片上的选择交互**（`bindSelectionLogic` L14586–L14602）：

```js
// 订阅 SELECTION_CHANGED → 同步 .is-selected 类与 checkbox.checked
// 订阅 isSelectionMode → 切 .selection-mode-active 类
// 卡片点击：isSelectionMode 时 preventDefault + stopPropagation + toggleSelection(id)
```

CSS 层用 `.selection-mode-active .info-area { pointer-events: none }`（L4145）屏蔽信息区，让点击落在遮罩上。

**批量条 `BatchBar`**（L18190–L18325，全静态）：

```
div#fc2-batch-bar.fc2-batch-bar[.is-visible]
  ├─ span.batch-bar-count          "已选 12 项"
  └─ div.batch-bar-actions
       ├─ button.batch-btn.primary   标记已看
       ├─ button.batch-btn           标记未看
       ├─ button.batch-btn           复制 ID
       ├─ button.batch-btn.accent    提取磁力
       └─ button.batch-btn.danger    取消
```

显示条件：`isSelectionMode && count > 0`。

**五个操作**：

| 操作 | 实现 | 行号 |
|---|---|---|
| 标记已看 | `HistoryService.addBatch(ids, "watched")` → Toast → 清选 → 退出选择模式 | L18280–L18288 |
| 标记未看 | `HistoryService.removeBatch(ids)` → 同上 | L18289–L18295 |
| 复制 ID | `ids.join("\n")` → `navigator.clipboard.writeText` → Toast | L18296–L18303 |
| 提取磁力 | **串行 `for-of`** 逐个 `MagnetService.fetchMagnet`，全空则 warn，否则 join 写剪贴板 | L18304–L18324 |
| 取消 | `SelectionService.clearSelection()` | — |

**提取磁力必须串行**：如果并发 50 个请求，会瞬间打满 `ScraperQueue`，并且 0cili 的 `sleep(2000)` 会让整个批量操作耗时不可控。串行虽然慢，但每一步的 Toast 反馈让用户知道在进展。

**批量条的位置**：

```css
.fc2-batch-bar { position: fixed; bottom: var(--fc2-space-xl); left: 50%;
                 transform: translateX(-50%) translateY(150%); }
.fc2-batch-bar.is-visible { transform: translateX(-50%) translateY(0); }
```

初始 `translateY(150%)` 藏在屏幕下方（`opacity: 0` + `pointer-events: none`），加 `.is-visible` 滑入。过渡曲线是 `ease-spring`（回弹），配合移动端 90% 宽度的全宽布局。

#### 5.9.4 QuickBar 的生命周期

`QuickBarService`（L18055–L18188）：

| 阶段 | 动作 |
|---|---|
| `onInit` | `cleanupServiceListeners()` → `render()` → `bindGlobalEvents()` |
| `onCleanup` | `cleanupDocumentListeners()` → `cleanupServiceListeners()` → `unmount()` |
| `render()` | 清理 → unmount → **`if (!enableQuickBar) return`** → 建视图 → 绑状态 → 初始化拖拽 → mount |
| `mount()` | 外包 `div.fc2-quickbar-host` 后 `UIHost.add()`（挂进 Shadow DOM，不是 body） |

三个服务级监听（`bindGlobalEvents` L18072–L18089）：

| 事件 | 动作 |
|---|---|
| `LANGUAGE_CHANGED` | `MenuService.register()` + `render()` |
| `PANEL_OPENED` | `container.style.display = "none"` |
| `PANEL_CLOSED` | `container.style.display = ""` |

**面板打开时隐藏 FAB** 是必要的：设置面板是全屏遮罩，FAB 若仍在最高层会浮在面板上方，视觉错乱且可能被误点。

---

### 5.10 视觉设计系统

#### 5.10.1 CSS token 体系

全部变量以 `--fc2-` 为前缀，定义在 `:root`（`getTokens` L1833–L2070）。

**颜色（深色，默认）**：

| token | 值 | 用途 |
|---|---|---|
| `--fc2-bg` | `#0a0a0c` | 页面底色 |
| `--fc2-surface` | `rgba(22,22,26,.8)` | 卡片/面板 |
| `--fc2-surface-float` | `rgba(28,28,34,.92)` | 浮层（Toast/Viewer） |
| `--fc2-text` | `#f4f4f7` | 主文本 |
| `--fc2-text-dim` | `#9494a0` | 次文本 |
| `--fc2-text-muted` | `#62626e` | 弱文本 |
| `--fc2-border` | `rgba(255,255,255,.08)` | 边框 |
| `--fc2-primary` | `#ffffff` | 主色（可被强调色覆盖） |
| `--fc2-on-primary` | `#000000` | 主色上的文字 |
| `--fc2-success` | `#34d399` | 成功 |
| `--fc2-danger` | `#f87171` | 危险 |
| `--fc2-warn` | `#fab387` | 警告 |
| `--fc2-info` | `#89b4fa` | 信息 |
| `--fc2-accent` | `#e4e4e7` | 强调 |

每个语义色都配套一个 `-rgb` 三元组（`--fc2-primary-rgb: 255,255,255` 等），供 `rgba(var(--fc2-primary-rgb), .12)` 这类透明度运算使用。

**透明度刻度**（16 档，避免散落的魔数）：

```
none 0       ghost 0.02   04 0.04      subtle 0.08
10 0.10      12 0.12      15 0.15      16 0.16
20 0.20      24 0.24      30 0.30      muted 0.35
40 0.40      45 0.45      50 0.50      dim 0.60
strong 0.85  full 1
```

**间距**（8px 栅格）：`xxs 2 / xs 4 / sm 8 / base 12 / md 16 / lg 24 / xl 32 / 2xl 40`。

**字号**：`xs 12 / sm 13 / base 14 / lg 16 / xl 20`；行高 `1.25 / 1.5 / 1.65`。

**圆角**：`sm 6 / md 12 / lg 16 / xl 20 / full 9999`，按钮专用 `btn-radius 10`。

**按钮尺寸**：高度 `xs 28 / sm 32 / base 36 / lg 44`，内距 `xs 10 / md 12 / lg 16`。

**缓动**：

| token | 值 | 场景 |
|---|---|---|
| `--fc2-ease-out` | `cubic-bezier(.16,1,.3,1)` | 入场（快起慢停） |
| `--fc2-ease-in` | `cubic-bezier(.7,0,.84,0)` | 离场 |
| `--fc2-ease-standard` | `cubic-bezier(.4,0,.2,1)` | 通用 |
| `--fc2-ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | 回弹（勾选、FAB） |

**时长**：`fast .18s / base .24s / slow .38s`。

**布局尺寸**：`max-width 1180 / tooltip 300 / toast 280–420 / actionsheet 400 / modal 900 / panel 200 / portal 180 / sidebar 120 / rail 140 / pane 320 / card-intrinsic 280 / preview 120 / dialog 500 / log 240 / sidebar-width 240`。

**玻璃拟态三件套**：

| token | 值 |
|---|---|
| `--fc2-blur` | `12px` |
| `--fc2-glass-saturate` | `180%` |
| `--fc2-glass-noise` | 内联 SVG `feTurbulence`（`baseFrequency .65`、`numOctaves 3`） |

`feTurbulence` 生成的是分形噪点，作为 `background-image` 叠加在玻璃面板上，`opacity: 0.05`。作用是给纯色半透明面板加一点颗粒感，避免大面积极浅灰看起来"脏"或"塑料"。

**`--fc2-liquid-iridescent`**：135° 四段微光渐变，仅用于模态框的 1px 边框（`background-clip: border-box` + `padding-box` 双层）。

**Z-index 阶梯**（见 13 章表格）从 `dropdown 1000` 到 `toast 2147483647`，跨度覆盖任何宿主的层级。

#### 5.10.2 暗/亮双主题

**亮色不是独立 token 集，而是覆盖**（`:root.fc2-light-theme`，L2016–L2070）：

| token | 深色 | 亮色 |
|---|---|---|
| `--fc2-bg` | `#0a0a0c` | `#f8f9fa` |
| `--fc2-surface` | `rgba(22,22,26,.8)` | `rgba(255,255,255,.8)` |
| `--fc2-liquid-bg` | `#0a0a0c` | `#f0f0f2` |
| `--fc2-text` | `#f4f4f7` | `#1a1a1a` |
| `--fc2-text-dim` | `#9494a0` | `#52525b` |
| `--fc2-text-muted` | `#62626e` | `#a1a1aa` |
| `--fc2-primary` | `#ffffff` | `#111111` |
| `--fc2-success` | `#34d399` | `#16a34a` |
| `--fc2-danger` | `#f87171` | `#dc2626` |
| `--fc2-warn` | `#fab387` | `#d97706` |
| `--fc2-info` | `#89b4fa` | `#2563eb` |
| `--fc2-accent` | `#e4e4e7` | `#3f3f46` |

**不重新定义**：透明度刻度、圆角、间距、动效、z-index、字号——这些与明暗无关。只有颜色与阴影强度（`shadow` 系列在亮色下减弱）、`focus-ring` 透明度（0.14）会变。

**主题检测 `StyleService.detectTheme()`**（L7480–L7520）—— 这是全脚本最巧的一段：

```js
// 1. 没有 body → 用系统偏好
if (!document.body) return systemPrefersLight();

// 2. 有 body → 采样宿主真实背景色
const color = this.resolveHostBackgroundColor();     // 见下
const luma = r * 0.299 + g * 0.587 + b * 0.114;      // 感知亮度
const isLight = luma > 180;                          // ← 阈值 180
return isLight;
```

`resolveHostBackgroundColor()`（L7420–L7478）的探测顺序：

1. `html` 或 `body` 有 `dark` 类 → `rgb(17,24,39)`（Tailwind gray-900）
2. hostname 含 `missav` 或 `javfc2.xyz`，或有 `[class*="bg-nord"]` → `rgb(18,18,18)`
3. 依次读 `body` → `#app` → `#__nuxt` → `.app` → `.wrapper` → `main` → `#main` → `documentElement` 的 `background-color`，跳过 `transparent` 与 `rgba(0,0,0,0)`
4. 全失败 → `null` → 回退系统偏好

**为什么不直接用 `prefers-color-scheme`？** 因为站点的主题是用户在该站手动选的，与系统偏好无关。用户在深色系统下把站点切成亮色，脚本若跟系统走就会在亮色页面上贴深色 UI，对比强烈刺眼。**采样真实背景比任何偏好都准**。

**`luma > 180` 的取值**：`#f8f9fa` 的 luma ≈ 248，`#0a0a0c` 的 luma ≈ 10，中间地带（如 `#808080` luma=128）极少见。180 是个安全分界。

**动态监听 `setupThemeObservation`**（L7530–L7570）：

```js
const hasThemeSignal = /(^|\s)(dark|light|theme|night|day|nord|black|white)(-|\b)/i;

observer = new MutationObserver(mutations => {
  for (const m of mutations) {
    if (m.type !== "attributes" || m.attributeName !== "class") continue;
    const target = m.target;
    if (target === document.documentElement) scheduleThemeDetection();   // html 变 → 无条件
    else if (hasThemeSignal(target.className)) scheduleThemeDetection(); // body 变 → 需过信号
  }
});
observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
observer.observe(document.body,             { attributes: true, attributeFilter: ["class"] });
```

**html 的 class 变化无条件触发**（站点几乎总是把 `dark` 加在 html 上）；**body 的 class 变化需要过关键词正则**（body 上的 class 变化极其频繁，不过滤会疯狂重算）。

`scheduleThemeDetection()` 用 `pendingThemeDetection` 去重 + `queueMicrotask`，且整体**节流 500ms**（L7590）。

主题应用只做一件事：`documentElement.classList.toggle("fc2-light-theme", isLight)`。因为所有颜色都是 CSS 变量，切一个 class 全局生效。

#### 5.10.3 九站视觉融合

目标：让脚本注入的卡片/工具栏**看起来像是站点原生的**，而不是贴上去的黑色方块。

**站点色调映射 `SITE_TONE_MAP`**（`getSiteFusionStyles` L2125–L2186）：

| 站点 | 卡片底色 RGB | 强调色 RGB | 色感 |
|---|---|---|---|
| fc2ppvdb | `22,29,36` | `109,157,222` | 冷蓝 |
| fc2db | `31,26,27` | `183,110,121` | 灰玫瑰 |
| fd2ppv | `35,28,24` | `228,174,104` | 暖棕金 |
| fc2cmadb | `34,29,25` | `216,170,110` | 沙金 |
| javdb | `31,34,24` | `203,176,103` | 橄榄金 |
| missav | `23,31,38` | `119,166,216` | 深青蓝 |
| supjav | `35,29,26` | `212,142,117` | 陶土粉 |
| tktube | `29,31,35` | `115,166,214` | 石板蓝 |
| javfc2 | `24,26,31` | `0,136,204` | 亮青 |

每站还派生四档透明度：`card .9 / card-alt .84 / toolbar .96 / border .22`。

**站点类名机制**：`resolveSiteToneKey(hostname)`（L2074–L2084）用有序 `includes` 链匹配，返回 `fc2ppvdb` 等键；`resolveSiteToneClass()` 拼成 `fc2-site-<key>` 加到 `<html>` 上。CSS 用 `:root.fc2-site-fc2ppvdb { --fc2-site-card-rgb: 22,29,36; ... }` 覆盖。

**有序链的顺序很重要**：`fc2db.net` 必须排在 `fc2ppvdb.com` 之后、`fd2ppv.cc` 之前判断——否则 `includes("fc2")` 之类的宽泛匹配会误命中。

**宿主背景采样 `--fc2-host-bg-rgb` / `--fc2-host-bg-luma`**（`applyHostBackgroundVars` L7480）：把探测到的宿主背景写进变量，融合样式用它与站点色做混合，避免"站点背景是 #0d1117 但脚本卡片是 #16161a"的色差。

**站点补丁**（`getConsolidatedCss` 的 `siteSpecificFix` + `tktubeFix`）：

| 站点 | 补丁 |
|---|---|
| `fc2db` | 封面 `aspect-ratio: 71/100` + `object-fit: cover` |
| `javdb` | 封面 `aspect-ratio: var(--fc2-javdb-cover-ratio, 2/3)` + `contain`（运行时按真实图片比例改写变量） |
| `fd2ppv` | 四个卡片容器 `overflow: visible !important`（宿主 `overflow:hidden` 会裁掉下拉菜单） |
| `javfc2` | 大量 `!important` 修 Owl Carousel：`.owl-item` overflow visible、info-area 不透明、去双边框、≤640px 硬编码 9px/1px/4px |
| `tktube` | **整套回归原生白底站**：`1px solid #e5e7eb` + `radius 4` + `#fff` + 无阴影 + 标题 `14px/1.35/700/height 37.8px` |
| missav/supjav/javdb/tktube | 第 51 张卡起 `content-visibility: auto` 渲染隔离 |

`tktubeFix`（L7262–L7365）是所有补丁里最特殊的：它把脚本的深色玻璃卡片样式**整个降级成站点原生的白色描边卡片**。因为 tktube 是纯白站点，任何深色卡片都会显得突兀。这个补丁连带引入了新的 DOM 钩子：

- 根 `fc2-site-tktube`
- 工具栏 `data-enh-site-toolbar="tktube"`
- `.tktube-native-meta`（迁移过来的原生 meta 行）
- `.rating.positive` / `.negative`（评分色 `#2e9f5b` / `#c05656`）

#### 5.10.4 动效与降级

L2392–L2717 的主样式段内定义了 **21 个** `@keyframes`（全文件共 24 处定义 / 23 个不重名，`fc2-pulse` 在 L2452 与 L5709 各定义一次；`fc2-toast-shrink` L3177 与 `fc2-dropdown-in` L6631 落在该区间之外）：

| 类别 | 名称 |
|---|---|
| 入场 | `fc2-fade-in`、`fc2-card-reveal`、`fc2-content-reveal`、`fc2-pop-in`、`fc2-magnet-in`、`fc2-slide-right-in`、`fc2-slide-left-in`（`fc2-dropdown-in` 在 L6631，区间外） |
| 旋转/扫描 | `fc2-spin`、`fc2-shimmer`、`fc2-skeleton-pulse` |
| 脉冲 | `fc2-pulse`、`fc2-pulse-sync`、`fc2-pulse-once`、`fc2-glow-pulse` |
| 交互动画 | `fc2-ripple`、`fc2-copy-success`、`fc2-animate-pop`、`fc2-star-burst`、`fc2-gallery-zoom` |
| Toast | `fc2-toast-in`、`fc2-toast-out`（`fc2-toast-shrink` 在 L3177，区间外） |

**`prefers-reduced-motion` 兜底**（L2615–L2716）：

```css
@media (prefers-reduced-motion: reduce) {
  /* 同一份 14 项作用域列表重复 5 次：本体、`*`、`*::before`、`*::after` */
  :is(#fc2-modern-ui-host, #fc2-enh-settings-host, #fc2-enh-settings-container,
      .fc2-enh-settings-panel, .fc2-enh-modal-overlay, .enh-modal-panel,
      .fc2-action-sheet, .fc2-collection-grid, .fc2-collection-toolbar,
      .fc2-fab-container, .enh-toolbar, .enh-viewer-backdrop,
      .cardRebuilt, .processedCard),
  :is(/* 同上 */) *,
  :is(/* 同上 */) *::before,
  :is(/* 同上 */) *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
  :is(/* 同上 */) { transform: none !important; filter: none !important; }
}
```

（作用域列表共 14 项，与文档下方"14 个根作用域"一致；`transform/filter` 那条多加了一组内层选择器 `.fc2-tab-content-wrapper`、`.fc2-enh-btn`、`.fc2-btn`、`.fc2-fab-btn`、`.fc2-fab-trigger`、`.${C.resourceBtn}`、`.btn-actress`、`.enh-viewer-stage img/video`。）

`0.01ms` 而非 `0`：某些浏览器对 `duration: 0` 的 `animationend` 事件派发行为不一致，`0.01ms` 保证事件仍会触发。

**两个死引用**（见 12 章）：

- `fc2-float`：FAB trigger 的 `.active` 引用了它，但全文件**未定义**
- `fc2-fade-in-scale`：`.search-match` 引用了它，同样**未定义**

两个都是"动画属性存在但 keyframes 缺失"，效果是动画不播放（静默），不会报错。

#### 5.10.5 容器查询与响应式

卡片用**容器查询**而非媒体查询（L3414 起）：

```css
.processed-card {
  container-type: inline-size;
  container-name: card;
}
@container card (max-width: 280px) { /* 降级一级 */ }
@container card (max-width: 160px) { /* 超紧凑 */ }
```

**用容器查询的理由**：网格列数由用户设置（1–6 列），同一屏上可能有 160px 和 400px 两种卡宽。媒体查询只知道视口宽度，无法针对单个卡片降级。

三级降级：

| 卡宽 | 行为 |
|---|---|
| `> 280px` | 完整：标题 2 行、meta 行、多按钮并排 |
| `≤ 280px` | 标题最小高 34px、meta/action 换行、动作容器降为 28px、磁力按钮 `flex: 1` |
| `≤ 160px` | **不隐藏改换行**：标题硬编码 11px、五个容器 `flex-wrap: wrap`、动作容器 `height: auto`、子元素 10px |

≤160px 时"不隐藏改换行"是刻意的（CSS 注释 *Keep everything visible*）：这个宽度下任何元素都很小，隐藏比缩小损失更多信息。

**触屏媒体查询**（`getMobileStyles` L6829–L7249）：

```css
@media (max-width: 768px) and (hover: none),
       (max-width: 768px) and (pointer: coarse) { ... }
```

**必须带 `hover: none` / `pointer: coarse`** —— 只靠 `max-width: 768px` 会把"窄窗口的桌面浏览器"也判成移动端，导致鼠标用户拿到 44px 的巨大触控按钮。

移动端的关键调整：

| 项 | 值 |
|---|---|
| 所有按钮 `min-height` | 44px（触控目标下限） |
| 卡片按钮实际高度 | 强制 36px（视觉不臃肿） |
| `touch-action` | `manipulation`（禁双击缩放） |
| 动画/过渡时长 | 统一 `0.2s` |
| `hover` 态 | `@media (hover: none)` 内全部清零（防粘滞 hover） |
| 图集箭头 | `display: none`（靠滑动） |
| 图集缩略图 | 44×44 |
| 设置面板 Tab | 顶部横向胶囊条 + `scroll-snap-type: x mandatory` |
| Toast 容器 | 顶部 + `env(safe-area-inset-top)` |
| 批量条 | 宽度 90%、纵向排列 |

**防粘滞 hover**（L6870–L6875）：

```css
@media (hover: none) {
  .processed-card:hover, .fc2-enh-btn:hover, ... {
    transform: none !important;
    box-shadow: none !important;
  }
}
```

触屏上"点击后元素保持 hover 态"是顽疾：手指抬起后浏览器不会派发 `mouseout`，`:hover` 会一直挂着。清零 transform 与 shadow 是唯一可靠的解法。

---

### 5.11 基础设施

#### 5.11.1 Logger

`Logger`（L286–L635，单例 L634）六级：`SILENT 0 / ERROR 1 / WARN 2 / INFO 3 / DEBUG 4 / TRACE 5`。

| 常量 | 值 |
|---|---|
| `MAX_HISTORY` | 500（超过 `splice` 最旧） |
| `PREFIX` | `[FC2-ENH]` |
| `DEDUP_WINDOW_MS` | 2000 |
| `THROTTLE_WINDOW_MS` | 5000 |
| `THROTTLE_BURST` | 3 |

**`_push` 管线**（L430–L500）：

```
level > _level && level !== ERROR  → 丢弃（ERROR 永不吞）
level >= DEBUG                     → _checkThrottle()，超限则记为 suppressed
2 秒内同 key（level|module|message）→ 只 count++，flush 时补 " (xN)"
否则                               → 先 flush 同 key 的累积，再记录
```

**两级限流**：`_dedup`（2 秒窗口，同消息合并计数）、`_throttle`（5 秒窗口，前 3 条放行，之后合成一条 `"Suppressed N repeated messages in 5000ms"`）。

`scope(module)` 返回绑定了 module 的对象，缓存 6 个方法。`success` 映射到 `info`（`LogLevel.SUCCESS = 3 = INFO`）。

**脱敏 `sanitizeLogData`**（L340–L420）四条规则：

| 规则 | 正则 | 替换 |
|---|---|---|
| 敏感键 | `/(authorization\|token\|secret\|password\|passwd\|api[-_]?key\|jwt\|cookie\|refresh)/i` | 整个值 → `"***"` |
| 邮箱 | `/([^@\s]{2})[^@\s]*@([^@\s]+)/` | 前 2 字符 + `***@domain` |
| URL 查询串 | `/([?&](?:token\|key\|apikey\|api_key\|auth\|signature\|password)=)([^&]+)/g` | `$1***` |
| Bearer | `/Bearer\s+[\w\-._~+/]+=*/g` | `Bearer ***` |

`sanitizeLogData` 递归处理任意深度（对象 `Object.fromEntries`、数组 `map`）。

**Debug 页的导出走同一套脱敏**：`exportLogHistory({ sanitized: true })`。用户把日志贴到 issue 里不会泄露 token。

**`Logger.init()`** 读 GM 键 `fc2_debug_mode` 决定是否 `enable(false)`。注意 Debug 页的"清空日志"调的是 `Logger.clear()`，只清内存历史。

#### 5.11.2 CryptoService

`CryptoService`（L869–L995）只加密三个敏感项：`supabaseKey`、`supabasePassword`、`webdavPass`。

**算法**：

| 环节 | 参数 |
|---|---|
| KDF | PBKDF2-SHA256，**100000 轮** |
| 盐 | `SHA-256(keyStr)` 前 16 字节（**非随机盐**） |
| 加密 | AES-GCM 256 |
| IV | 随机 12 字节 |
| 密文布局 | `iv \|\| ciphertext`（base64 前 12 字节是 IV） |

**口令派生 `getDefaultPassword()`**（L880–L888）：

```js
const fallback = `fc2ppvdb-enhanced:${scriptName}:v1`;
if (无 GM) return fallback;
const stored = GM_getValue("__crypto_master_key_v1", "");
if (stored) return stored;                        // 已固化
const seed = scriptVersion || fallback;           // ← 首次：用版本号做种子
GM_setValue("__crypto_master_key_v1", seed);
return seed;
```

**首次运行会把当前版本号（如 `2.1.4`）写入 GM 存储并永久使用**。之后升级版本，口令不变（因为已固化），旧密文仍可解。

**多候选解密 `getLegacyPasswords()`**（L889–L907）：为了兼容"用户升级前用旧版本号加密"的历史数据，生成候选列表：

```
major.minor.(patch-1 .. patch-5)      // 补丁号回退 5 个
major.(minor-1).(0 .. 9)              // 次版本号回退 1 个，补丁号 0-9
```

`decrypt()` 逐个尝试，任一成功即返回。这解释了为什么升级后旧数据不会丢——不是因为口令不变，而是因为**会把可能的旧口令全部试一遍**。

**分块 btoa**（L962–L967）：`Uint8Array` 转字符串时按 **8192 字节**切片调 `String.fromCharCode.apply`。不切分会在几万字节时触发 `Maximum call stack size exceeded`。

**`calculateChecksum`**：SHA-1 小写 hex（40 字符），仅用于 WebDAV 同步文件的完整性校验。

#### 5.11.3 http 封装

`http(url, options)`（L1189–L1223）是所有 GM 请求的统一入口。

| 项 | 默认/行为 |
|---|---|
| `responseType` | `"json"` |
| `timeout` | 20000（20 秒） |
| 对象 body | 自动 `JSON.stringify` + `Content-Type: application/json` |
| 2xx JSON | `res.response \|\| JSON.parse(res.responseText)`，解析失败返回 `responseText` |
| 非 2xx | reject `{ status, statusText, response }` |
| 网络错误 | reject `{ status: 0, statusText: "Network Error" }` |
| **超时** | reject `{ status: 408, statusText: "Timeout" }` |

**超时映射成 408** 是为了让 `RetryManager` 把它当作可重试错误（而不是 network error 之外的特殊情况）。

#### 5.11.4 RetryManager

`RetryManager`（L1314–L1388）三个预设：

| 预设 | `maxRetries` | `backoffMs` | `shouldRetry` |
|---|---|---|---|
| `network`（默认） | 3 | `[1000, 3000, 5000]` | `status === 0 \|\| 5xx \|\| 408` |
| `sync` | 2 | `[2000, 5000]` | 仅排除 **401/403**，其余状态码一律重试（比 network 更宽松） |
| `magnet` | 2 | `[1500, 3000]` | 仅排除 **429**，其余状态码一律重试 |

`executeWithRetry` 总共尝试 `maxRetries + 1` 次。

**401/403 不重试**（sync）：认证失败/权限不足，重试只是浪费配额。
**429 不重试**（magnet）：限流需要退避，快速重试会加重封禁——退避交给 `ScraperQueue` 的指数退避处理。

#### 5.11.5 GzipService

`GzipService`（L1390–L1439）基于浏览器原生 `CompressionStream` / `DecompressionStream`：

| 方法 | 行为 |
|---|---|
| `isSupported()` | 检测两个构造函数是否存在 |
| `compress(blob)` | 不支持则原样返回；支持则 `gzip` 流压缩 |
| `decompress(blob)` | 先 `checkIfGzip`（**魔数 `31, 139`**），非 gzip 直接 `text()` |

**非 gzip 直接当明文读**是兼容性设计：用户可能手动把 `.gz` 文件替换成明文 JSON，此时不该报错。WebDAV 的 `fetchFile` 依赖这个行为。

#### 5.11.6 DeviceService / BrowserService

`DeviceService`（L1441–L1490）全静态：

| 属性 | 判定 |
|---|---|
| `platform` | 优先 `GM_info.platform`，UA 兜底 |
| `isTouch` | `ontouchstart in window` \|\| `maxTouchPoints > 0` \|\| `pointer: coarse` |
| `isSmallScreen` | `matchMedia("(max-width:768px)")` |
| `isMobile` | `android` \|\| `ios` \|\| (`isSmallScreen && isTouch`) |
| `isPhone` / `isTablet` / `isDesktop` | 由 `isMobile` + 屏幕宽度派生 |

**`isMobile` 需要 `isSmallScreen && isTouch` 同时成立**：iPad 横屏宽度 > 768px 但有触摸，会落到 `isTablet`；窄窗口的桌面浏览器有 `max-width` 但无触摸，不会误判。

`BrowserService`（L1495–L1523）：

| 方法 | 实现 |
|---|---|
| `openTab(url, active)` | `GM_openInTab({active, insert: true, setParent: true})`，异常降级 `window.open` |
| `notify(text, title)` | `GM_notification({text, title, timeout: 5000})` |

`setParent: true` 让新标签页与原页建立父子关系（浏览器可以"关闭子标签回到父页"）。

#### 5.11.7 h() 与 innerHTML 消毒

`h(tag, props, ...children)`（L1116–L1163）是全部 UI 的元素工厂。

| props 类型 | 处理 |
|---|---|
| `className` | 直接赋值 |
| `style`（对象） | 逐项赋值；`--` 前缀走 `setProperty` |
| `dataset`（对象） | `Object.assign` |
| `on*`（函数） | 小写去 `on` 后 `addEventListener`（所以 `onClick` 也生效） |
| `innerHTML` | **过消毒链**（见下） |
| 其它 | `key in el` 走属性赋值，否则 `setAttribute` |

**innerHTML 消毒链**（L1132–L1142，正则集中在 L1137）：

| 危险模式 | 处理 |
|---|---|
| `<script>` | 剔除 |
| `<iframe>` / `<object>` / `<embed>` / `<form>` / `<base>`（含未闭合） | 剔除 |
| `on\w+=` 事件属性 | 剔除 |
| `javascript:` | 剔除 |
| `data:text/html` | → `data:blocked` |

有改动时 `warn("Sanitized unsafe innerHTML")`。tag 是 `style` 时改走 `textContent`（CSS 里的 `<` `>` 会被误判）。

**已知弱点**：`<img src=x onerror>`（`on\w+` 能挡）、CSS `expression()`、`srcset` 均不过滤。这是"够用"级别的消毒，不是安全边界——脚本的 HTML 来源基本都是自己的 i18n 字典与模板拼接（`safeContent` L19919 是 i18n 富文本的唯一入口），另有若干处直接 `el.innerHTML =` 赋值（不经 `h()`），但同样只来自脚本自身字符串，不来自页面。

#### 5.11.8 MediaUtils

`MediaUtils`（L1031–L1114）番号解析，是全部适配器的共用底座。

**`parseVideoId(input)` 优先级链**（L1050–L1100）：

| 序 | 规则 | 例 |
|---|---|---|
| 0 | 归一化：`[+\s_]` → `-`，转大写 | `abc_123` → `ABC-123` |
| 1 | FC2 前缀 `/(?:FC2[^\d]*PPV[^\d]*\|FC2-)(\d{5,8})/i` | `FC2-PPV-1234567` → `1234567` |
| 2 | `extractFC2Id`（URL 形态） | `/articles/1234567` → `1234567` |
| 3 | JAV `/([A-Z0-9]{2,20})[^A-Z0-9]*?(\d{2,8}(?:-\d{1,4})?)/` | `SSIS-001` |
| 4 | 日期型 `/(\d{6,8})-(\d{1,4})/`（日期段须 6 或 8 位） | `123456-001` |
| 5 | 裸 FC2 `/(?:^\|[^A-Z0-9])(\d{5,10})(?:$\|[^A-Z0-9])/` | `1234567` |
| 6 | `null` | — |

**JAV 分支的排除规则**：

- 全数字前缀 → 跳过（避免把日期型当 JAV）
- `DM` 且输入含 `/DM` 或 `-DM` → 返回 `null`（DM 系列是另一套编号）
- 别名归一：`PONDO\|1PONDO` → `1PON`, `MUSUME\|10MUSUME` → `10MU`, `PACOPACOMAMA` → `PACO`, `CARIBBEANCOM` → `CARIB`
- 前缀在 `JAV_PREFIX_BLACKLIST`（`FC2`/`PPV`/`PAGE`/`LIST`/`NEW`/`BEST`/`FILE`/`VIEW`）中 → 跳过

**`cleanActressName(name)`**：`trim` + 黑名单（19 个中文导航词 + `/\s*Top\s*\d+/i` + `/^[\d\s]+$/`）+ 长度 `2–20`。

**`cleanImageUrl(url)`**：去掉 `!\d+x\d+\.(jpg|jpeg|png|webp)` 尺寸后缀（WordPress 的缩略图约定）。

**`parseDateIdParts(id)`**：

```
/^(1PON|10MU|CARIB|PACO|1PONDO|10MUSUME|CARIBBEANCOM|PACOPACOMAMA)-(\d{6,8})-(\d{1,4})$/
→ { brand, short, date, serial }
```

#### 5.11.9 IdNormalizer

`IdNormalizer`（L1165–L1187）：

| 方法 | 规则 |
|---|---|
| `normalize(id)` | `trim` + 大写；纯 FC2 号（`/^(?:FC2\|PPV)?-?(\d{5,8})$/`）去前导零；符合 `JAV_ID_REGEX` 原样 |
| `isSame(a, b)` | 全等，或去横线后相等 |

**去前导零**很重要：`01234567` 与 `1234567` 是同一个 FC2 号，不去零会被存成两条历史。
---

## 6. 数据层

### 6.1 Dexie 数据库

库名 `fc2_enhanced_db`（`DATABASE.NAME` L100），`class FC2Database extends Dexie`（L7991）。

**版本演进**：

| 版本 | 行号 | `stores()` 内容 |
|---|---|---|
| v6 | L7996–L7999 | `history` + `cache` 两表 |
| v7 | — | **未定义**（Dexie 允许跳号） |
| v8 | L8000–L8004 | 与 v6 相同 + `itemDetails: null` |

`itemDetails: null` 是 Dexie 的**删表语法**：v8 的作用是删除一个早期版本存在、后来废弃的 `itemDetails` 表。保留 v6/v8 两个声明而没有 v7，是因为 v7 从未发布过。

**`history` 表完整索引串**：

```
&id,
timestamp,
status,
updated_at,
is_deleted,
sync_dirty,
retry_count,
[is_deleted+timestamp],
[sync_dirty+updated_at],
[status+is_deleted],
[retry_count+sync_dirty]
```

`&` = 主键；单字段索引 6 个；复合索引 4 个，每个都对应一条实际查询：

| 复合索引 | 支撑的查询 | 使用点 |
|---|---|---|
| `[is_deleted+timestamp]` | 未删除 + 按时间排序 | `getAll()` / 列表渲染 |
| `[sync_dirty+updated_at]` | 待同步 + 按修改时间 | `pushDirtyItems()` 取批 |
| `[status+is_deleted]` | 按状态查未删除 | 统计已看/已下载 |
| `[retry_count+sync_dirty]` | 重试调度 | 失败重试 |

**`cache` 表**：`&id, timestamp` —— 只有主键与时间戳。所有值放在 `value` 字段（无索引），因为缓存只按 key 读，从不按值查。

### 6.2 两级缓存

#### 6.2.1 MemoryCache（第一级，内存）

`MemoryCache`（L8023–L8044）：

| 项 | 值 |
|---|---|
| 容量 | `CACHE.MEMORY_MAX_SIZE = 1000` |
| TTL | 由调用方传（唯一调用点 `300000` = 5 分钟） |
| 淘汰 | **FIFO**：`size >= 1000` 时删 `keys().next().value`（最早插入的） |
| 命中判定 | `get(id, expirationMs)` 内部判过期，过期 `delete` 后返回 null |

**FIFO 而非 LRU**：`Map` 的插入序天然给出 FIFO，零额外开销；LRU 需要在每次 `get` 时 `delete` + `set` 重插（`PortalService` 就是这么做的）。对番号缓存来说，命中率主要取决于"同一屏内的卡片"，FIFO 足够。

#### 6.2.2 QueryCache（查询结果缓存，代际失效）

`QueryCache`（L8008–L8022）：

```js
cache = new Map();
version = 0;

get(key) { const e = cache.get(key); return e && e.version === this.version ? e.data : null; }
set(key, data) { cache.set(key, { data, version: this.version }); }
invalidate() { cache.clear(); this.version++; if (version >= MAX_SAFE_INTEGER) version = 0; }
```

**代际版本号失效**：每次 `invalidate()` 不逐键删，而是清空 + 版本号自增。存储的条目带写入时的版本号，读取时版本不匹配即视为失效。

**为什么用代际而非逐键？** 历史的任何写操作（`add`/`remove`/`bulkAdd`/`clear`）都会让**所有**查询结果失效（因为 `getAll()` 是全表查询）。逐键删需要知道所有可能的 key，代际方案一次操作全清，且 `version` 比较是 O(1)。

`MAX_SAFE_INTEGER` 回绕到 0 是防御性代码（正常使用永远到不了）。

#### 6.2.3 DataService

`DataService`（L8176–L8217，注册名 `"data-service"`）：

| 成员 | 说明 |
|---|---|
| `db` | `FC2Database` 实例 |
| `qCache` | `QueryCache` |
| `mCache` | `MemoryCache` |
| `history` | `createHistoryRuntime(db, qCache, log)` 的产物 |
| `cache` | `createCacheRuntime(db, qCache, mCache)` 的产物 |
| `runGC()` | 见 6.4 |

`onInit` → `await db.open()`；`onCleanup` → `qCache.invalidate()` + `mCache.clear()` + `db.close()`。

**读写路由**（`createCacheRuntime` L8142–L8165）：

| 方法 | 流程 |
|---|---|
| `get(id)` | `mCache.get(id, 5min)` → 命中返回；否则 `resolveCachedDbValue(db, id, mCache)`（查 `cache` 表，非过期则回填 `mCache`） |
| `set(id, value)` | 写穿两级：`db.cache.put()` + `mCache.set()` |
| `delete(id)` | 双删 |
| `clear()` | 双清 |
| `getAll()` | **只读 DB 全量，不过滤过期** |

`getAll()` 不过滤过期是有意的：它是"导出/调试"用途，用户希望看到全部原始数据。

### 6.3 负缓存格式

见 5.3.3。要点复述：

```js
CACHE_NO_MAGNET = "@@NO_MAGNET@@"                              // 旧格式：纯字符串
{ kind: "no-magnet", expiresAt: now + 12h, retryable: true }   // 新格式：对象
```

| 格式 | `isNegativeMagnetCacheValue` | `isExpiredNegativeMagnetCacheValue` |
|---|---|---|
| 字符串哨兵 | ✅ | **恒 false（永不过期）** |
| 对象 | ✅（`kind === "no-magnet"`） | `expiresAt <= now` |

### 6.4 GC 规则

两条独立的清理管线（`CleanupServiceImplementation` L16745–L16783 + `DataService.runGC` L8207–L8213）：

| 管线 | 触发 | 条件 | 动作 |
|---|---|---|---|
| 墓碑 GC | 启动后 `5000ms` | `is_deleted === 1` && `updated_at < now - 30d` | `history` 表 `delete()`（物理） |
| 缓存 GC | 同上 | `cache.timestamp < now - 14d` | `cache` 表 `delete()` + 内存清空 |
| 正面历史 | — | — | **永不清理** |

`runAllGC()`（L16762–L16771）用 `Logger.group("Cleanup", "System maintenance")` 包裹，`try/finally` 只保证 `groupEnd`，异常不上抛；`onBootstrap` 的 `setTimeout(..., 5e3)`（L16751–L16754）内还有一层 `.catch`，因此 GC 任何失败都不会阻断启动。

**不清理正面历史的理由**：历史是用户资产，只有用户显式"清空历史"才该消失。墓碑能清是因为它的唯一用途是同步删除语义，30 天后所有设备大概率都已收到。

### 6.5 GM 存储键全表（39 个键名 / 37 行）

`STORAGE_KEYS`（L66–L98）声明 31 项，加上脚本内以字面量或模板字符串直接访问的 8 个键（4 个字面量 + 2 组 `_until`/`_level` 模板键），共 39 个键名；下表中后两行各合并一对模板键，故为 37 行：

| # | 键 | 类型 | 写入点 | 用途 |
|---|---|---|---|---|
| 1 | `settings_v1` | object | `createPersistState` L1616 | 全部非敏感设置 |
| 2 | `magnet_cache_v1` | object | 迁移读取 L16955（常量声明 L16888） | **legacy**，v1 磁力缓存 |
| 3 | `history_v1` | array | 迁移读取 L16920（常量声明 L16887） | **legacy**，v1 历史 |
| 4 | `supabase_url` | string | Data 页 | Supabase 项目 URL |
| 5 | `supabase_key` | string（加密） | Data 页 | anon key |
| 6 | `supabase_email` | string | Data 页 | 登录邮箱 |
| 7 | `supabase_password` | string（加密） | Data 页 | 登录密码 |
| 8 | `supabase_jwt` | string | `persistSupabaseLogin` | 访问令牌 |
| 9 | `supabase_refresh_token` | string | 同上 | 刷新令牌 |
| 10 | `sync_user_id` | string | 同上 | 用户 ID |
| 11 | `current_user_email` | string | 同上 | 当前邮箱（显示） |
| 12 | `last_sync_ts` | string | `handleSuccessfulUpload` / `finalizeSuccessfulSync` | 上次同步 ISO 时间 |
| 13 | `last_auto_sync_ts` | number | `recordAutoSyncTimestamp` | 自动同步节流锚点 |
| 14 | `last_settings_tab` | string | `commitSwitch`（设置面板，L17883） | 上次停留的 Tab |
| 15 | `webdav_url` | string | 设置页 | WebDAV 基址 |
| 16 | `webdav_user` | string | 设置页 | 用户名 |
| 17 | `webdav_pass` | string（加密） | 设置页 | 密码 |
| 18 | `webdav_path` | string | 设置页 | 文件路径（默认 `fc2_enhanced_sync.json`） |
| 19 | `webdav_last_etag` | string | `handleSuccessfulUpload` | 上次写回 ETag |
| 20 | `webdav_sync_lock` | number | `acquireWebDAVSyncLock` | 时间戳锁（写 0 表示已释放） |
| 21 | `sync_mode` | string | **只读回落**（`createStoredAppState` L1608） | `none`/`supabase`/`webdav`，早期版本遗留的独立键 |
| 22 | `language` | string | **只读回落**（`createDefaultAppState` L1550） | 语言 |
| 23 | `user_grid_columns_preference` | number | **只读回落**（L1579） | 网格列数 |
| 24 | `fab_pos_v2` | string(JSON) | `DragManager`（L17445） | FAB 位置 |
| 25 | `fc2_debug_mode` | boolean | `Logger._persistDebugMode`（L531，**字面量**） | 调试模式 |
| 26 | `card_density` | string | **只读回落**（L1581） | 卡片密度 |
| 27 | `last_sync_result` | object | **只读回落**（L1583） | 上次同步结果摘要 |
| 28 | `settings_search_query` | string | **只读回落**（L1584） | 设置搜索词（未接线） |
| 29 | `settings_collapsed_groups` | array | **只读回落**（L1585） | 折叠的分组 |
| 30 | `settings_preset` | string | **只读回落**（L1586） | 预设名 |
| 31 | `accent_color` | string | **只读回落**（L1587） | 强调色 |
| 32 | `__crypto_master_key_v1` | string | `getDefaultPassword` | 加密主口令（**字面量，不在 STORAGE_KEYS**） |
| 33 | `migration_version` | number | `MigrationService` | 迁移版本（**字面量**） |
| 34 | `last_actress_fetch` | number | `ActressProvider` | 女优反查时间戳（**字面量**） |
| 35 | `fd2_backoff_until` | number | `ActressProvider` | FD2 退避到期（**字面量**） |
| 36 | `scraper_backoff_sukebei_until` / `_level` | number | `ScraperQueue` | Sukebei 退避（**动态拼接**） |
| 37 | `scraper_backoff_paipancon_until` / `_level` | number | `ScraperQueue` | Paipancon 退避 |

> 说明：上表按"行"计 37 项，对应 39 个实际键名（末尾两行各是一对模板键）；最后 6 行是脚本内以字面量或模板字符串直接访问的键，未纳入 `STORAGE_KEYS` 常量表——这是维护上的一个小债务（改键名时容易漏）。

**独立键的现状**：`sync_mode`、`language`、`user_grid_columns_preference`、`card_density`（以及同样只读的 `last_sync_result`、`settings_search_query`、`settings_collapsed_groups`、`settings_preset`、`accent_color`、`fc2_debug_mode`）在 `createDefaultAppState` / `createStoredAppState` 里被**读取**，作为「`settings_v1` 里没有该字段时」的回落值；但 `createPersistState`（L1616–L1643）只写 `settings_v1` 与三个加密项，**从不写这些独立键**。也就是说双写事实上是"只读兼容层"：早期版本写入的独立键仍能被读到，但当前版本不会刷新它们。保留这条读路径是为了让从旧版本升级的用户不丢设置。

---

## 7. 状态管理

### 7.1 createDefaultAppState 全字段默认值

`createDefaultAppState()`（L1534–L1590）：

| 字段 | 默认值 | 类型 | 说明 |
|---|---|---|---|
| `previewMode` | `"static"` | string | `static` / `hover` |
| `hideNoMagnet` | `false` | boolean | 隐藏无磁力 |
| `hideCensored` | `false` | boolean | 隐藏有码 |
| `enableHistory` | `true` | boolean | 启用历史 |
| `hideViewed` | `false` | boolean | 隐藏已看 |
| `enableFollows` | `false` | boolean | 关注功能（**未实现**） |
| `supjavSortByViews` | `false` | boolean | Supjav 按播放量排序 |
| `loadExtraPreviews` | `false` | boolean | 加载额外图集 |
| `enableQuickBar` | `true` | boolean | 显示 FAB |
| `showViewedBtn` | `true` | boolean | 显示已看切换按钮 |
| `showIdBadge` | `true` | boolean | 显示番号徽章 |
| `enableMagnets` | `true` | boolean | 启用磁力聚合 |
| `enableExternalLinks` | `true` | boolean | 启用户外链 |
| `enableActressName` | `true` | boolean | 显示女优名 |
| `language` | `normalizeLocalePreference(Storage.get("language","auto"))` | string | 语言 |
| `lastSyncTs` | `DEFAULT_TIMESTAMP`（`"1970-01-01T00:00:00.000Z"`） | string | 上次同步 |
| `supabaseUrl` | `""` | string | — |
| `supabaseKey` | `""` | string | 敏感 |
| `supabaseEmail` | `""` | string | — |
| `supabasePassword` | `""` | string | 敏感 |
| `webdavUrl` | `""` | string | — |
| `webdavUser` | `""` | string | — |
| `webdavPass` | `""` | string | 敏感 |
| `webdavPath` | `"fc2_enhanced_sync.json"` | string | 文件名 |
| `syncMode` | `"none"` | string | `none`/`supabase`/`webdav` |
| `syncStatus` | `"idle"` | string | 运行时态 |
| `syncInterval` | `5` | number | 分钟；`-1` 关闭 / `0` 实时 |
| `replaceFc2Covers` | `true` | boolean | 用 Fourhoi 替换封面 |
| `enabledPortals` | 13 项数组（见下） | string[] | 启用的门户 |
| `userGridColumns` | `Number(Storage.get("user_grid_columns_preference",0)) \|\| 0` | number | 0 = 自动 |
| `debugMode` | `false` | boolean | 调试 |
| `cardDensity` | `"balanced"` | string | 三档 |
| `cardPrimaryActions` | 6 项数组（见下） | string[] | 主操作 |
| `lastSyncResult` | `null` | object\|null | 同步结果 |
| `settingsSearchQuery` | `""` | string | 搜索词 |
| `settingsCollapsedGroups` | `[]` | string[] | 折叠分组 |
| `settingsPreset` | `"custom"` | string | 预设 |
| `accentColor` | `"#ffffff"` | string | 强调色 |
| `isSelectionMode` | `false` | boolean | 选择模式 |

**`enabledPortals` 默认 13 项顺序**（L1570 附近）：

```js
["supjav","missav","tktube","javdb","javbus","javlibrary","dmm",
 "fc2","fc2ppvdb","fd2ppv","fc2db","fc2cmadb","sukebei"]
```

**`cardPrimaryActions` 默认 6 项**：

```js
["id","viewed","play","preview","magnet","external"]
```

**两个归一化辅助**：

| 函数 | 行号 | 作用 |
|---|---|---|
| `insertPortalAfter(list, anchorId, portalId)` | L1591 | 非数组/已含/不含 anchor → 原样返回；否则插到 anchor 之后 |
| `normalizeEnabledPortals(list)` | L1599 | `missav` 后插 `tktube`、`fc2db` 后插 `fc2cmadb`（老版本缺这两个新门户时自动补齐） |

`insertPortalAfter` 保证了**升级新增门户会自动出现在用户已有配置里**，且位置符合产品预期（tktube 紧跟 missav，fc2cmadb 紧跟 fc2db）。

### 7.2 Proxy 拦截规则

`createStateProxy({rawState, persistState, shouldBroadcast, broadcastUpdate, emitStateChange, emitLanguageChange})`（L1644–L1695，参数解构见 L1644–L1651）返回一个 `Proxy`。

**get 拦截**：

```js
get(target, prop, receiver) {
  const value = Reflect.get(target, prop, receiver);
  return Array.isArray(value) ? [...value] : value;      // 数组返回副本
}
```

**数组返回副本**是防止调用方 `push`/`splice` 直接改内部状态而不触发 `set`。代价是每次读数组都复制一次（这些数组都只有 13 项以内，开销可忽略）。

**set 拦截的四条分支**：

| 条件 | 行为 |
|---|---|
| `prop` 不在 `target` 中 | 只 `Reflect.set`，**不持久化、不广播** |
| 新值与旧值相同（对象用 `JSON.stringify` 比较） | 直接 `return true`，什么都不做 |
| `prop === "syncStatus"` | 只 `emitStateChange()`，**不持久化、不广播** |
| 其余 | 完整链路（见下） |

**完整写入链路**：

```
Reflect.set
  → persistFn()                                  // debounce 300ms 后写 settings_v1
  → shouldBroadcast ? messaging.broadcast(SETTING_UPDATE, {prop, value}) : skip
  → prop === "cardPrimaryActions" ? emit(CONFIG_CHANGED, {key, value}) : skip
  → emitStateChange(prop, value)
  → prop === "language" ? emit(LANGUAGE_CHANGED, {language: value}) : skip
```

**为什么 `syncStatus` 特殊？** 它是纯运行时状态，每次同步都会变多次。持久化它会让 `settings_v1` 高频重写；广播它会引发跨标签页的同步风暴（A 标签同步 → 广播 → B 标签收到 → B 也去同步）。只发本地事件是对的。

**"未知属性不持久化"** 是一个安全阀门：防止某处笔误 `State.proxy.typo = 1` 把垃圾键写进存储。

### 7.3 持久化的剔除项与加密

`createPersistState(log)`（L1616–L1643）是一个 `Utils.debounce(..., TIMING.DEBOUNCE_MS)` 包装，真实写入体在 L1617–L1642。下面的骨架与源码同构，但省略了日志参数：

```js
const createPersistState = (log) => Utils.debounce(async (data) => {
  // 解构即剔除：这 5 个字段不进 settings_v1（L1620–L1627）
  const { syncStatus, supabaseKey, supabasePassword, webdavPass, isSelectionMode, ...toSave } = data;
  Storage.set(STORAGE_KEYS.SETTINGS, toSave);        // L1628

  // 三个敏感项单独加密（L1629–L1638）
  for (const prop of STATE_SERVICE_SENSITIVE_PROPS) {
    if (typeof data[prop] !== "string" || !data[prop]) continue;
    await Storage.setEncrypted(STORAGE_KEYS[STATE_SERVICE_SENSITIVE_MAP[prop]], data[prop]);
  }
}, TIMING.DEBOUNCE_MS);
```

| 剔除项 | 理由 |
|---|---|
| `syncStatus` | 运行时态 |
| `supabaseKey` / `supabasePassword` / `webdavPass` | 走加密通道单独存 |
| `isSelectionMode` | 临时 UI 态，刷新后应回到非选择模式 |

**敏感项只在非空时才写**：用户清空密码时不会写空字符串，而是保留旧值（想真删得走 logout）。这避免了"误清空导致加密数据丢失"。

**失败只 log 不抛**：`try/catch` 里只 `log.error`，持久化失败不影响当前会话。

### 7.4 敏感项的水合

`hydrateSensitiveState(proxy, log)`（L1696–L1720）在 `StateService.onInit` 里 `await`（L1801），早于任何 UI。

```js
for (const prop of STATE_SERVICE_SENSITIVE_PROPS) {
  const storageKey = STORAGE_KEYS[STATE_SERVICE_SENSITIVE_MAP[prop]];
  const raw = Storage.get(storageKey, "");
  if (!raw) continue;
  try {
    const decrypted = await CryptoService.decrypt(raw);
    proxy[prop] = decrypted;                  // ← 触发重新加密（密钥轮换）
  } catch (error) {
    if (looksLikeCiphertext(raw)) {
      log.error(`Failed to decrypt secret: ${prop}`, error);
      continue;                               // 保留密文，proxy[prop] 仍是空串
    }
    log.warn(`Migrating plain-text secret: ${prop}`);
    await Storage.setEncrypted(storageKey, raw);   // L1716：先把明文原地加密
    proxy[prop] = raw;
  }
}
```

**`proxy[key] = plain` 会重新加密**：因为 `createPersistState` 的敏感项分支会 `setEncrypted`。这实现了**密钥自动轮换**——每次启动解密再加密，用的是当前版本的口令。

**`looksLikeCiphertext`** 判定：非空、长度 ≥ 24、`/^[A-Za-z0-9+/=]+$/`。三个条件缺一不可——明文密码可能也满足长度与字符集，但概率极低；而 base64 密文必然满足全部三条。

### 7.5 跨标签双通道

`bindCrossTabStateSync(onRemoteUpdate)`（L1721–L1747）同时挂两条通道：

| 通道 | 机制 | 覆盖场景 |
|---|---|---|
| A | `MessagingService.onMessage(SETTING_UPDATE, ...)` | 同一浏览器的所有标签页（BroadcastChannel） |
| B | `GM_addValueChangeListener(settings_v1, ...)` | **跨浏览器实例**（GM 存储在所有同脚本上下文间共享） |

**通道 B 必须过滤 `remote === true`**：

```js
GM_addValueChangeListener(key, (name, oldVal, newVal, remote) => {
  if (!remote) return;                    // ← 本地写入不处理，否则自己打自己
  ...
});
```

`GM_addValueChangeListener` 在**本标签自己写入时也会触发**，不过滤会造成无限递归（写 → 触发 → 再写）。

**去重**：两个通道都会收到同一次变更，`onChange` 前逐 key 比较，值相同则跳过。

`StateService.onInit` 的回调（L1780–L1787）：

```js
this.detachCrossTabSync = bindCrossTabStateSync(({ prop, value }) => {
  if (this.proxy[prop] === value) return;   // 值相同 → 跳过
  this.skipBroadcast = true;                // ← 防回环
  this.proxy[prop] = value;
  this.skipBroadcast = false;
});
```

`skipBroadcast` 标记在 `createStateProxy` 的 set 里被读取：为真时跳过 `messaging.broadcast`。这样"收到别人的变更 → 写本地"不会再次广播回去。

### 7.6 debugMode 联动

`StateService.onInit` 里（L1788–L1800）：

```js
this.detachDebugModeListener = CoreEvents.on(AppEvents.STATE_CHANGED, ({ prop, value }) => {
  if (prop !== "debugMode") return;
  if (value) { Logger.enable(false); return; }   // false = 不打印 console
  Logger.disable(false);
});
if (this.proxy.debugMode) Logger.enable(false);
```

**`Logger.enable(false)` 的语义是"启用但静默 console"**：日志仍会进 `Logger.history`（Debug 页可查），只是不打到控制台。这与"完全关闭日志"不同——后者会让 Debug 页空白。

`debugMode` 关闭时 `Logger.disable(false)`：恢复默认级别（INFO），仍保留 ERROR/WARN/INFO 输出。

---

## 8. 网络与反封禁

### 8.1 外部接口清单

| # | 接口 | 用途 | 发起方 | 授权方式 |
|---|---|---|---|---|
| 1 | `https://sukebei.nyaa.si/?f=0&c=0_0&q={q}&s=seeders&o=desc` | 磁力搜索（主） | `fetchFromSukebei` | `@connect` |
| 2 | `https://0cili.eu/search?q={q}` | 磁力搜索（备） | `fetchFrom0cili` | `@connect` |
| 3 | `https://paipancon.com/fc2daily/detail/FC2-PPV-{id}` | 图集抓取 | `fetchExtraPreviews` | `@connect` + Referer |
| 4 | `https://paipancon.com/fc2daily/data/FC2-PPV-{id}/cover.jpg` | 封面兜底 | `smartLoadMedia` | `@connect` + Referer |
| 5 | `https://fourhoi.com/{slug}/preview.mp4` | 视频预览 | `PreviewService` | `@connect` + blob |
| 6 | `https://fourhoi.com/fc2-ppv-{id}/cover.jpg` | 封面替换 | `createThumbnail` | `@connect` + blob |
| 7 | `https://fd2ppv.cc/articles/{id}` | 女优反查 | `fetchActressFromFD2` | `@connect` + Referer |
| 8 | `{supabaseUrl}/auth/v1/token?grant_type=password` | 登录 | `SupabaseProvider.login` | JWT |
| 9 | `{supabaseUrl}/auth/v1/token?grant_type=refresh_token` | 刷新 | `getAuthHeader` | refresh token |
| 10 | `{supabaseUrl}/auth/v1/signup` | 注册 | `SupabaseProvider.signup` | anon key |
| 11 | `{supabaseUrl}/rest/v1/user_history`（POST） | 上传 | `pushDirtyItems` | JWT + `Prefer: resolution=merge-duplicates` |
| 12 | `{supabaseUrl}/rest/v1/user_history`（GET） | 增量拉取 | `pullRemoteHistory` | JWT + `Range` 分页 |
| 13 | `{webdavUrl}/{path}[.gz]` | WebDAV 读写 | `WebDAVClient` | Basic Auth |
| 14 | `https://lens.google.com/uploadbyurl?url={enc}` | 以图搜图 | `buildGallerySearchUrl` | `openTab`（新标签） |
| 15 | 13 个门户外链 | 站点跳转 | `createAvailablePortals` | `openTab` / `<a target="_blank">` |

**不在上表的 `@connect`**：`www.javbus.com`、`www.javlibrary.com`、`www.dmm.co.jp`、`adult.contents.fc2.com`、`fc2ppvdb.com`、`fc2cmadb.com`、`javfc2.xyz`、`img.javfc2.xyz`——这 8 个域名**从未被 `GM_xmlhttpRequest` 请求**，全部只用于 `openTab`/`<a>` 跳转。`@connect` 里的声明是冗余的（但也无害）。

### 8.2 并发与退避参数全表

| 参数 | 值 | 位置 | 含义 |
|---|---|---|---|
| `MAGNET_CONFIG.MAX_CONCURRENCY` | 16 | L232 | 磁力查询分片大小 |
| `MAGNET_CONFIG.MAX_RETRIES` | 2 | L233 | 磁力重试次数（**未实际使用**） |
| `MAGNET_CONFIG.RETRY_DELAY` | 1000 | L234 | 磁力重试延迟 |
| `MAGNET_CONFIG.PREDICTIVE_LIMIT` | 16 | L235 | 预测量上限（= 分片大小） |
| `MAGNET_CONFIG.SEARCH_TIMEOUT_MS` | 60000 | L237 | 搜索超时 |
| `MAX_MAGNET_CONCURRENT` | 3 | L9567 | 磁力队列并发 |
| `MAX_PREVIEW_CONCURRENT` | 2 | L9568 | 预览队列并发 |
| `MAGNET_BASE_DELAY_MS` | 800 | L169 | 磁力请求前基础延迟 |
| `MAGNET_JITTER_MS` | 3000 | L190 | 磁力随机抖动 |
| `MAGNET_RANDOM_DELAY_MS` | 3000 | L181 | （同上，别名） |
| `OCILI_DELAY_MS` | 2000 | L185 | 0cili 基础延迟 |
| `OCILI_RANDOM_DELAY_MS` | 2000 | L186 | 0cili 抖动 |
| `POLITE_DELAY_MS` | 200 | L189 | 预览最小间隔 |
| `PREVIEW_JITTER_MS` | 500 | L197 | 预览抖动 |
| `ACTRESS_BASE_DELAY_MS` | 1500 | L187 | 女优反查基础延迟 |
| `ACTRESS_RANDOM_DELAY_MS` | 1500 | L188 | 女优反查抖动 |
| `CLOUDFLARE_BACKOFF_MS` | 60000 | L182 | CF 退避基数 |
| `FD2_BACKOFF_MS` | 300000 | L183 | FD2 退避（5 分钟） |
| `RATE_LIMIT_BACKOFF_MS` | 60000 | L184 | 429 退避 / 预览冷却 |
| `MAX_BACKOFF_MS` | 600000 | L196 | 退避上限（10 分钟） |
| 退避层级上限 | 6 | L9208 | `min(level+1, 6)` |
| `NETWORK.TIMEOUT_MS` | 10000 | L162 | 通用请求超时 |
| `NETWORK.HEALTH_CHECK_TIMEOUT` | 5000 | L163 | 健康探测超时 |
| `NETWORK.CHUNK_SIZE` | 16 | L160 | 分片大小 |
| `NETWORK.MAX_RETRIES` | 3 | L161 | 通用重试 |
| WebDAV 请求超时 | 30000 | L16025 | `request()` |
| WebDAV 锁窗口 | 10000 | L16107 | 时间戳锁 |
| 预览 fetch 超时 | 20000 | L12321 | `Config.TIMEOUTS.API` |
| `SYNC_DEBOUNCE_MS` | 2000 | L179 | 同步防抖 |
| `SYNC_INIT_DELAY` | 5000 | L180 | 启动后首次同步 |
| `POLL_INTERVAL_MS` | 100 | L191 | 轮询间隔 |
| `POLL_TIMEOUT_MS` | 30000 | L192 | 轮询超时 |

**两套并存的超时/重试常量**（`NETWORK.*` 与 `MAGNET_CONFIG.*`）是历史遗留：早期版本用 `NETWORK`，后来磁力模块独立出 `MAGNET_CONFIG`，前者未删。

### 8.3 Cloudflare 识别与停跑

三级处理见 5.3.5。核心识别标识 `CLOUDFLARE_INDICATORS`（L199）：

```js
["Just a moment...", "Checking your browser", "Attention Required!", "Cloudflare"]
```

整脚本级用 DOM 特征（`#challenge-running`、`iframe[src*="challenges.cloudflare.com"]`），抓取级用响应标题文本。**两套判定并存**是因为场景不同：整脚本级跑在真实页面上，DOM 可见；抓取级只有 HTML 文本，只能看标题。

### 8.4 Referer 绕过

`getBypassHeaders(url)`（L1256–L1265）：

| URL 含 | 附加头 |
|---|---|
| `paipancon.com` | `Referer: https://paipancon.com/` |
| `fd2ppv.cc` | `Referer: https://fd2ppv.cc/` |

GM 请求默认不带 Referer（或带脚本所在页面的），这两个站会拒绝。手动补上"来自本站"的 Referer 即可通过。

### 8.5 blob 防盗链链路

```
<img src="https://fourhoi.com/xxx/cover.jpg">
  ↓ 403（或静默失败）
error 事件 / 预取判定
  ↓
GM_xmlhttpRequest({ responseType: "blob", headers: getBypassHeaders(url) })
  ↓ 200 + Blob
URL.createObjectURL(blob)
  ↓
<img src="blob:https://...">
  ↓ 成功显示
（离开页面时 blob 随文档销毁）
```

两条触发路径（预取 / error 劫持）见 5.4.3。

---

## 9. i18n

### 9.1 支持语言与结构

| locale | 变量名 | 行号区间 | 键数 |
|---|---|---|---|
| `en-US` | `enUS` | L8415–L8651 | **236** |
| `ja-JP` | `jaJP` | L8654–L8890 | **236** |
| `zh-CN` | `zhCN` | L8893–L9129 | **236** |

三语键集合**完全一致**（逐键对齐），这是人工维护的结果，没有自动化校验。

`translations`（L9132–L9136）是把三者挂在 locale 键下的对象；`baseTranslations`（L9137）是 `enUS` 的浅拷贝，作为兜底。

### 9.2 键的分组

按功能域组织（层级即点号路径）：

| 组 | 键数（约） | 示例键 |
|---|---|---|
| 导航与 Tab | 8 | `tabData`、`tabSettings`、`tabAbout`、`labelTechnicalLogs`、`managementCenter` |
| 过滤与外观 | 24 | `groupFilters`、`groupAppearance`、`optionHideViewed`、`accentColorPurple`、`previewModeHover` |
| 卡片动作 | 14 | `labelPlayPreview`、`labelExternalLinks`、`cardActionDirectHint`、`btnMoreOptions` |
| 同步（Supabase/WebDAV） | 48 | `groupWebDAV`、`syncStatus`、`syncSummaryConflictRetry`、`alertPushAllQuery`、`alertSyncLocked` |
| 备份与导入 | 22 | `groupDataManagement`、`backupSettingsAdded`、`backupImportErrorInvalidJson`、`backupExportSuccessPlain` |
| 抓取与诊断 | 18 | `groupScraperDiagnosis`、`scraperStatusCF`、`scraperStatus429`、`scraperTargetSukebei` |
| Toast 与提示 | 26 | `alertPreviewLoadFailed`、`alertNoExternalLinks`、`tooltipCopied`、`alertAlreadyUpToDate` |
| 批量与选择 | 8 | `labelSelectionMode`、`batchActionMarkViewed`、`batchExtractPlaceholder` |
| 关于与 DMCA | 12 | `aboutDescription`、`aboutHelpContent`、`dmcaContent`、`labelGreasyFork` |
| 单位与状态词 | 56 | `labelLoading`、`labelNever`、`labelError`、`btnClose`、`btnCancel` |

### 9.3 插值占位符

`Localization.t(key, params)`（L9146–L9156）：

```js
t(key, params) {
  const locale = getActiveLocale();
  const set = this._translations[locale] || this._translations[DEFAULT_LOCALE];
  let value = set?.[key] || this._translations[DEFAULT_LOCALE]?.[key] || key;
  if (params && typeof value === "string") {
    Object.entries(params).forEach(([paramKey, paramValue]) => {
      value = value.replace(new RegExp(`{${paramKey}}`, "g"), String(paramValue));
    });
  }
  return value;
}
```

（`resolvePath(obj, path)` 是另一个独立方法 L9157–L9166，做点号路径取值，**不**参与 `t()` 的查找。）

| 占位符 | 使用点 |
|---|---|
| `{count}` | 批量选择数、备份差异数、冲突统计 |
| `{current}` | 备份 `history rows: N (current: M)` |
| `{keys}` | `backupChangedKeys` |
| `{message}` | 同步错误前缀拼接 |
| `{mode}` | 同步摘要的模式名 |
| `{target}` | 健康探测站点 |
| `{attempt}` | 重试次数（**当前未被调用**） |
| `{total}` | 总数（**当前未被调用**） |

**占位符替换未转义**（`new RegExp("{" + k + "}", "g")`）：若 `params` 的键含正则元字符会抛错。实际所有调用点的键都是硬编码的 `count`/`current` 等纯字母，安全。

### 9.4 locale 归一化

`normalizeLocalePreference(value)`（L840–L855）：

| 输入 | 输出 |
|---|---|
| `""` / `"auto"` / `null` | `"auto"` |
| `"zh"`（legacy） | `"zh-CN"` |
| `"en"`（legacy） | `"en-US"` |
| `"ja"`（legacy） | `"ja-JP"` |
| 以 `zh` 开头 | `"zh-CN"` |
| 以 `en` 开头 | `"en-US"` |
| 以 `ja` 开头 | `"ja-JP"` |
| 其余 | `"en-US"` |

`LEGACY_LOCALE_MAP = { zh: "zh-CN", en: "en-US", ja: "ja-JP" }`（L835–L839），`DEFAULT_LOCALE = "en-US"`（L834）。

`resolveLocalePreference(pref, browserLocale)`（L862–L867）：`pref === "auto"` 时走 `resolveBrowserLocale(browserLocale)`（按 `navigator.language` 同样规则归一），否则直接返回 `normalizeLocalePreference(pref)`。

`getActiveLocale()`（L9138–L9140）：`State.proxy.language || "auto"` 再 `resolveLocalePreference`。

### 9.5 缺失键的回退链

```
当前 locale 的键
  → DEFAULT_LOCALE（en-US）的键
    → 键名本身（"alertFooBar"）
```

第三级回退到键名让缺翻译仍然可读（至少能定位到是哪一条），但也意味着**新增键若忘记补三语，界面上会直接出现英文标识符**。

### 9.6 富文本键

少数键含 HTML（帮助、DMCA 声明），渲染时走 `safeContent`：

```js
const safeContent = (htmlStr, className) => h("div", { className, innerHTML: htmlStr });
```

L19919。它是 i18n 富文本的**唯一入口**，但并非全脚本唯一的 `innerHTML` 路径：脚本另有二十余处 `innerHTML`（`h("style", { innerHTML: css })`、卡片片段工厂、图库 Viewer、设置面板等，例如 L7699、L12624、L12858、L13970、L14095/14100/14109/14114/14119、L14255、L14546/14547/14560、L14567/14568/14580），其中经 `h()` 传入的一律过消毒链（L1137），另有若干处直接赋值 `el.innerHTML`。风险可控的依据是内容来源：HTML 只来自本地 i18n 字典与脚本自身拼接（不是远端页面数据）。

---

## 10. 完整设置项清单

| 设置键 | 默认值 | 类型 | 可选值 | 作用 |
|---|---|---|---|---|
| `previewMode` | `"static"` | string | `static` / `hover` | 封面预览触发方式：静态（不加载视频）或悬停播放 |
| `hideNoMagnet` | `false` | boolean | — | 隐藏无磁力卡片 |
| `hideCensored` | `false` | boolean | — | 隐藏有码卡片 |
| `enableHistory` | `true` | boolean | — | 启用历史记录与已看标记 |
| `hideViewed` | `false` | boolean | — | 隐藏已看/已下载卡片 |
| `enableFollows` | `false` | boolean | — | 关注功能（**占位，未实现**） |
| `supjavSortByViews` | `false` | boolean | — | Supjav 列表按播放量降序 |
| `loadExtraPreviews` | `false` | boolean | — | 加载 Paipancon 额外图集 |
| `enableQuickBar` | `true` | boolean | — | 显示右下 FAB 快捷栏 |
| `showViewedBtn` | `true` | boolean | — | 显示卡片上的已看切换按钮 |
| `showIdBadge` | `true` | boolean | — | 显示番号徽章 |
| `enableMagnets` | `true` | boolean | — | 启用磁力聚合 |
| `enableExternalLinks` | `true` | boolean | — | 启用门户外链按钮 |
| `enableActressName` | `true` | boolean | — | 显示女优名与头像 |
| `language` | `"auto"` | string | `auto` / `zh-CN` / `en-US` / `ja-JP` | 界面语言 |
| `syncMode` | `"none"` | string | `none` / `supabase` / `webdav` | 同步通道 |
| `syncInterval` | `5` | number | `-1` / `0` / `2` / `5` / `10` / `30` | 自动同步间隔（分钟；`-1` 关闭，`0` 实时） |
| `replaceFc2Covers` | `true` | boolean | — | 用 Fourhoi 高清封面替换 |
| `enabledPortals` | 13 项 | string[] | 13 个门户 id 的子集 | 启用的门户外链 |
| `userGridColumns` | `0` | number | `0`–`6` | 网格列数（0 = 自动） |
| `debugMode` | `false` | boolean | — | 调试模式（控制台静默 + Debug 页） |
| `cardDensity` | `"balanced"` | string | `minimal` / `balanced` / `immersive` | 卡片密度 |
| `cardPrimaryActions` | 6 项 | string[] | `id`/`viewed`/`play`/`preview`/`magnet`/`external` 的子集 | 卡片主操作 |
| `accentColor` | `"#ffffff"` | string | 7 种预设色 | 强调色 |
| `settingsPreset` | `"custom"` | string | `custom` 等 | 设置预设名（**当前仅记录，无预设应用逻辑**） |
| `settingsSearchQuery` | `""` | string | — | 设置搜索词（**输入框未接线**） |
| `settingsCollapsedGroups` | `[]` | string[] | 5 个分组键的子集 | 折叠的分组 |
| `supabaseUrl` | `""` | string | 任意 URL | Supabase 项目地址 |
| `supabaseKey` | `""` | string（加密） | — | anon key |
| `supabaseEmail` | `""` | string | — | 登录邮箱 |
| `supabasePassword` | `""` | string（加密） | — | 登录密码 |
| `webdavUrl` | `""` | string | 任意 URL | WebDAV 基址 |
| `webdavUser` | `""` | string | — | 用户名 |
| `webdavPass` | `""` | string（加密） | — | 密码 |
| `webdavPath` | `"fc2_enhanced_sync.json"` | string | — | 同步文件路径 |
| `syncStatus` | `"idle"` | string | `idle`/`syncing`/`success`/`error`/`conflict` | **运行时态，不持久化** |
| `lastSyncResult` | `null` | object | — | 上次同步结果摘要 |
| `lastSyncTs` | `"1970-01-01T00:00:00.000Z"` | string | — | 上次同步时间 |
| `isSelectionMode` | `false` | boolean | — | **临时态，不持久化** |

**共 38 个可持久化字段**（含 3 个加密项），其中 23 个进入备份白名单。

---

## 11. 代码结构地图

| 行号区间 | 分区 | 一句话说明 |
|---|---|---|
| L1–L54 | UserScript 头 | 元数据、`@match`/`@connect`/`@grant`、run-at、noframes |
| L56–L57 | IIFE 起点 | `(function (Dexie) { 'use strict';` |
| L59–L98 | `SCRIPT_INFO` / `STORAGE_KEYS` | 脚本标识与 31 个存储键 |
| L99–L284 | 常量表 | `DATABASE`/`CACHE`/`UI_CONSTANTS`/`DOM_IDS`/`CSS_CLASSES`/`NETWORK`/`TIMING`/黑名单/URL 表 |
| L286–L635 | Logger | 六级日志、去重、节流、脱敏、500 条环形历史 |
| L637–L770 | Container / CoreEvents | 两阶段 DI 容器、34 事件总线 |
| L772–L822 | MessagingService | BroadcastChannel 跨标签通信 |
| L824–L867 | Config / locale 工具 | `Config` 聚合、locale 归一化 |
| L869–L995 | CryptoService | PBKDF2+AES-GCM、多候选解密、分块 btoa |
| L997–L1029 | Storage / Utils | GM 存储封装、debounce/chunk/sleep/复制 |
| L1031–L1114 | MediaUtils | 番号解析、女优名清洗、图片 URL 清洗 |
| L1116–L1163 | `h()` | 元素工厂 + innerHTML 消毒 + 图片优选 |
| L1165–L1187 | IdNormalizer | 番号归一与等价判定 |
| L1189–L1312 | http / 防盗链 | GM 请求封装、blob 绕过、Referer 注入 |
| L1314–L1388 | RetryManager | 三预设重试 |
| L1390–L1439 | GzipService | CompressionStream 封装 + 魔数判定 |
| L1441–L1523 | Device / Browser | 设备判定、开标签页、通知 |
| L1525–L1831 | 状态管理 | 默认 state、持久化、Proxy、水合、跨标签、StateService |
| L1833–L2070 | CSS token | 深色/亮色变量、z-index 阶梯、玻璃拟态 |
| L2073–L2390 | 站点融合样式 | 九站色调、浅色覆盖、卡片融合、站点修正 |
| L2392–L2717 | 动画 | 21 个 keyframes + reduced-motion（`fc2-toast-shrink` L3177、`fc2-dropdown-in` L6631 在区间外） |
| L2719–L3077 | 基础样式 | `all: revert` 重置、滚动条、隐藏类、等宽字体 |
| L3079–L4152 | Toast / FAB / 卡片 CSS | 三类组件样式 + 容器查询降级 + 选择模式 |
| L4154–L4564 | 按钮 CSS | 统一基座、分段控件、涟漪、变体 |
| L4566–L4792 | 表单 CSS | 输入/下拉/复选/滑块/密码切换 |
| L4794–L4956 | Tab 导航 CSS | 侧栏导航、三态过渡、移动端横向胶囊 |
| L4958–L5915 | 设置面板 CSS | 面板卡、门户网格、两栏布局、调试页、颜色选择器 |
| L5917–L6114 | 模态 CSS | 渐变边框、双层壳、全屏移动端 |
| L6116–L6263 | ActionSheet CSS | 底部抽屉 + 桌面居中 |
| L6265–L6464 | 工具栏 CSS | 三段式重排 + 响应式三档 |
| L6466–L6625 | 图库 CSS | Viewer 全屏、缩略图条、动作栈 |
| L6627–L6697 | 通用组件 CSS | 下拉、tooltip、骨架屏 |
| L6699–L6807 | 批量条 CSS | 底部胶囊 + 移动端全宽 |
| L6809–L6827 | `getComponentStyles` | 组件级 CSS 总装 |
| L6829–L7249 | 移动端样式 | 触屏媒体查询、44px 触控、防粘滞 hover |
| L7251–L7377 | `getConsolidatedCss` | 全站总装 + performanceFix + 站点补丁 |
| L7379–L7627 | StyleService | 主题检测、宿主背景采样、注入 |
| L7630–L7660 | OverlayStack | Esc 只关最上层 |
| L7661–L7713 | UIHost | Shadow DOM 挂载点 + 自愈 |
| L7715–L7916 | 网格服务 | 站点映射、CSS 生成、GridService |
| L7918–L7989 | 列表归一化 | 文本/图片/标签/预览 slug/角标保留 |
| L7991–L8006 | Dexie 表定义 | v6 / v8 schema |
| L8008–L8217 | 缓存与 DataService | QueryCache / MemoryCache / 负缓存 / GC |
| L8219–L8230 | 数据服务注册 / PageContext | 注册点、上下文枚举 |
| L8232–L8413 | fc2ppvdb / fc2db 适配器 | 两个 FC2 站 |
| L8415–L9185 | i18n | 三语字典（236 键 ×3）+ Localization |
| L9188–L9256 | ScraperQueue | 带跨会话退避的并发队列 |
| L9258–L9400 | MagnetProvider | Sukebei / 0cili 抓取 |
| L9402–L9530 | Preview / Actress Provider | 图集抓取、女优反查 |
| L9532–L9563 | 抓取工具函数 | 健康 URL、分组、分片、缓存键 |
| L9565–L9724 | ScraperService | 队列编排、批量磁力、预览存在性 |
| L9726–L10061 | fd2ppv / fc2cmadb 适配器 | 含懒加载图片工具链 |
| L10064–L10213 | supjav 适配器 | 兄弟节点探测、排序 |
| L10216–L10327 | tktube 适配器 | 12 语言前缀、原生预览 |
| L10329–L10476 | missav 适配器 | Alpine 冲突处理 |
| L10478–L10723 | HistoryService | 辅助纯函数 + 内存历史缓存（5000 条） |
| L10725–L10861 | javdb 适配器 | 接管原生已看与磁力 |
| L10863–L10895 | sukebei / ocili 存根 | 仅站点识别 |
| L10897–L10999 | javfc2 适配器 | Owl Carousel 补丁 |
| L11002–L11016 | SiteRegistry | 11 项注册表 |
| L11018–L11084 | ViewStore | 卡片状态内存投影（LRU 2000） |
| L11086–L11193 | FilterManager | 三过滤器 + 250ms 合批 + 计数广播 |
| L11195–L11252 | SourceKeyManager | 重复扫描抑制（60s / 3000 条） |
| L11253–L11300 | SiteHostGuard | 清理宿主重复卡片 |
| L11301–L11369 | DomObserver | 增删节点观察与分发 |
| L11371–L11475 | SiteListObserver | 列表容器 MutationObserver 封装 |
| L11477–L11677 | BaseSite | 生命周期、列表/详情流程 |
| L11678–L11737 | SiteManager 工具 / GenericSite | pushState 补丁、URL 监听、兜底站点 |
| L11738–L11818 | SiteRegistry 工厂 / SiteService | 匹配规则、站点注册与调度 |
| L11820–L12007 | MagnetService | 查询编排、缓存 |
| L12009–L12144 | SmartTooltips | 全局 tooltip |
| L12146–L12173 | GlobalClick | 点击外部关下拉 |
| L12175–L12223 | 图标库 | 34 图标 + 13 门户映射 |
| L12227–L12364 | PreviewService | 远程预览取/缓存 |
| L12366–L12654 | PreviewLogic | 渐进式加载、竞态控制 |
| L12656–L12767 | ComponentRegistry | 组件注册、GC、更新分发 |
| L12769–L12853 | HistoryManager | 历史 UI 同步 |
| L12855–L12939 | UIUtils / Button 工厂 | 图标、复制、按钮构建 |
| L12941–L13048 | 磁力按钮 / StatusToggle | 动态插入与已看切换 |
| L13050–L13174 | PORTAL_CATALOG | 13 门户与 URL 填充 |
| L13176–L13255 | PortalService | 门户缓存 |
| L13257–L13451 | ActionSheet | 底部抽屉交互 |
| L13453–L13586 | Toast | 通知队列 |
| L13588–L13722 | 卡片片段工厂 | meta / 头像 / 健康 / 徽章 |
| L13724–L14021 | 卡片视图组装 | 完整卡片 + 动作重排 |
| L14023–L14429 | 图库 Viewer | 手势、键位、幻灯片 |
| L14431–L14484 | BatchSelectionService | 选择集合 |
| L14486–L14751 | EnhancedCard | 组件生命周期 |
| L14753–L14908 | ActressButton / UIToolbar / UIBuilder | 详情工具栏构建 |
| L14910–L15011 | ReactiveController | 双向绑定 |
| L15013–L15125 | CardOrchestrator | 视口懒发现 |
| L15127–L15199 | CardEnhancementService | 增强入口 |
| L15201–L15374 | 详情挂载 | DetailOrchestrator |
| L15376–L15557 | UIManager | 总协调器 |
| L15559–L15649 | SupabaseClient | 请求封装、JWT 刷新 |
| L15651–L15802 | 会话与同步载荷 | 登录持久化、结果摘要 |
| L15804–L15970 | SupabaseProvider | 推拉同步 |
| L15972–L16009 | MergeEngine | 合并算法 |
| L16012–L16064 | WebDAVClient | 唯一 HTTP 出口 |
| L16066–L16345 | WebDAVProvider | 条件写、412 |
| L16347–L16604 | 同步外围 | 网关/执行器/恢复/锁/调度 |
| L16606–L16677 | PerformanceMonitor | 性能指标环形缓冲 |
| L16679–L16742 | SyncService | 同步服务门面 |
| L16744–L16819 | Cleanup / Menu | 墓碑 GC、右键菜单 |
| L16821–L16990 | MigrationService | v0→v1 数据迁移（`TARGET_VERSION = 1`，L16889） |
| L16992–L17329 | BackupService | 备份 v4、导入差异 |
| L17331–L17463 | DragManager | FAB 拖拽 |
| L17465–L17536 | Vite preload | 模块预加载运行时 |
| L17538–L17603 | Tab 定义 | 四个 Tab 元数据 |
| L17605–L17683 | 面板视图层 | Shadow DOM 结构 |
| L17685–L17702 | 导航意图 | 一次性意图传递 |
| L17704–L17920 | SettingsPanelController | 切换状态机 |
| L17922–L18188 | QuickBar / DragManager 绑定 | FAB 视图与服务 |
| L18190–L18325 | BatchBar | 批量操作条 |
| L18327–L18352 | 启动入口 | CF 检测、bootstrap |
| L18354–L18379 | TabLifecycle | Tab 内资源生命周期 |
| L18381–L18638 | 控件库 | Checkbox/Input/Select/Card/StatItem/ColorPicker |
| L18614–L18706 | Data 页辅助函数 | 视图模型、错误翻译 |
| L18708–L19355 | Data 标签页 | 存储/同步/诊断/统计 |
| L19357–L19755 | Settings 标签页 | 5 分组 2 栏 |
| L19757–L19917 | Debug 标签页 | 日志筛选与导出 |
| L19919–L19964 | About 标签页 | 版本、帮助、DMCA、链接 |
| L19966 | 文件结束 | `})(Dexie);` |

---

## 12. 已知限制与可改进点

客观记录代码中确实存在的问题，按严重程度分组。

### 12.1 元数据与版本

| # | 问题 | 位置 | 影响 |
|---|---|---|---|
| 1 | `@namespace` 用 `581352`，`SCRIPT_INFO.NAMESPACE` 用 `552583`，`GREASYFORK_URL` 用 `552583` | L4 / L62 / L63 | namespace 是 GM 识别脚本的唯一键；两个 ID 并存意味着历史条目对不上，卸载/升级路径可能异常 |
| 2 | `SCRIPT_INFO.VERSION` 兜底 `"2.1.2"`，实际 `@version` 是 `2.1.4` | L61 / L5 | 非 Tampermonkey 环境（`GM_info` 缺失）下版本号显示错误 |
| 3 | `@connect` 声明了 8 个从未被 `GM_xmlhttpRequest` 请求的域名 | L22–L35 | 权限冗余；用户安装时看到的授权列表比实际需要的大 |
| 4 | `options.json` 的 `use_excludes` 排除 javdb 全站，但 `@match` 仍含 javdb | options.json | 本地配置与元数据不一致，用户若手动改回 `@match` 会两边打架 |

### 12.2 加密与凭据

| # | 问题 | 位置 | 影响 |
|---|---|---|---|
| 5 | **默认口令 = 脚本版本号**，首次运行写入 GM 并固化 | `getDefaultPassword` L880–L888 | 加密形同虚设：任何能读到 GM 存储的人都能用版本号解出密码。它防的只有"同机器上随手翻 `settings_v1`"这一层 |
| 6 | 盐是 `SHA-256(口令)` 的前 16 字节，**非随机** | `getSalt` L925–L930 | 相同口令必得相同密钥，无法抵抗预计算表 |
| 7 | 备份导出**包含明文凭据**（只剥 `syncStatus`） | `exportData` L17236–L17261 | 用户分享备份文件即泄露 Supabase key / WebDAV 密码 |
| 8 | `accentColor` 不在备份白名单 | L16993–L17017 | 导入备份后强调色丢失（属遗漏而非设计） |

### 12.3 状态与默认值不一致

| # | 问题 | 位置 | 影响 |
|---|---|---|---|
| 9 | `cardPrimaryActions` 默认值三处不同：6 项 / 4 项 / 4 项 | L1582 / L14506 / L15388 / L19434 | 清空配置时 `play`/`preview` 被降级为溢出项，行为与"默认 6 项"不符 |
| 10 | `DEFAULT_CARD_PRIMARY_ACTIONS` 只有 4 项 | L19434 | 设置面板的复选框初始态与 `State` 初始值不一致 |
| 11 | `settingsPreset` 只记录不生效 | 全局 | 用户切换预设没有任何反应 |
| 12 | `settingsSearchQuery` 归一化后无人使用 | L19720–L19725 | 搜索功能半成品，存储键与 i18n 都已备好但未接线 |
| 13 | 设置页根类名是常量表达式 `` `${"is-advanced-visible"}` `` | L19735 | 高级区块永远展开，`.is-advanced-hidden` 分支成死代码 |

### 12.4 视觉与 CSS

| # | 问题 | 位置 | 影响 |
|---|---|---|---|
| 14 | `fc2-float` keyframes 未定义，但 FAB `.active` 引用 | L3245 附近 | FAB 展开时缺少浮动动画（静默失效） |
| 15 | `fc2-fade-in-scale` keyframes 未定义，`.search-match` 引用 | L3420 附近 | 搜索命中动画不播放 |
| 16 | `.card-top-right-controls > *:hover` 规则在 4249 提前闭合，4250–4253 成游离声明块 | L4247–L4253 | 该组的 hover 上浮/描边/阴影全部失效 |
| 17 | `.fc2-scraper-list` 定义两次（5591 / 5628） | L5591 / L5628 | 后者覆盖前者，前期样式无效 |
| 18 | `@keyframes fc2-pulse` 在 5709–5713 重复定义且无引用 | L2452 / L5709 | 重复代码 |
| 19 | `.fc2-settings-preset-bar { display: none }` 但仍写响应式 | L5130 / L5818–L5825 | 死代码 |
| 20 | token 语义挪用：字号用 `--fc2-btn-pad-xs`，padding 用 `--fc2-text-base`，渐变停止位用 `--fc2-layout-max-width` | L4327 / L4334 / L6028 | 改一个语义 token 会连带改掉无关样式 |
| 21 | 全局 `input[type="checkbox"]` 无作用域 | L4645–L4683 | 会污染宿主页面的所有复选框（Shadow DOM 内的除外） |
| 22 | `Card` 组件把 `subtitle` 渲染两次 | L18539–L18540 | 面板卡副标题重复显示 |
| 23 | 大量硬编码数值（11px/10px/24px/2.5px/6×12px/1.25rem/9px/1px/4px/37.8px/#e5e7eb 等） | 全文 | 改主题/缩放时无法统一调整 |

### 12.5 逻辑缺陷

| # | 问题 | 位置 | 影响 |
|---|---|---|---|
| 24 | `isNavigableHref` 函数体硬编码 `return false` | L12898 | `<a>` 分支成死代码，所有资源按钮都是 `<button>` |
| 25 | `resolveDetailActionContainers` 三元两侧同值，`primaryLinksContainer` 入参未使用 | L15202–L15209 | `magnetContainer`/`previewContainer` 恒等于 `secondaryLinksContainer` |
| 26 | `ReactiveController.updateElement` 的 `html` 模式写 `textContent` | L14969–L14971 | 传 HTML 字符串会显示成源码 |
| 27 | `hexToRgb` 三位简写解析错误（`#fff`） | L15529–L15535 | 7 个预设色都是六位，实际不触发；但用户自定义三位色会错 |
| 28 | `performSync` 的 `needsRetry` 递归丢失 `isManual`/`traceId` | L15960–L15963 | 手动同步被重试的那次变静默，用户看不到结果提示 |
| 29 | `finalizeSuccessfulSync` 手动成功提示复用 `alertWebDAVSyncSuccess` | L15869 | Supabase 通道下文案说"WebDAV 同步成功" |
| 30 | 412 冲突的三个计数硬编码 0 | L16225–L16235 | 冲突面板显示"本地较新 0 / 远端较新 0 / 合并 0"，无真实数据 |
| 31 | `hexToRgb` 与 `ColorPicker` 都未处理 `binding` 为空的情况 | L18599–L18601 | 若某处传入空 binding，会写 `State.proxy[""]` |
| 32 | `0cili` 降级请求的 `Promise.all` 在队列外 | L9640–L9650 | 一个分片失败可能瞬间对 0cili 发 16 个并发（有 `sleep(2–4s)` 兜底） |
| 33 | `resolveHealthIndicatorMeta.symbol` 两分支都返回 `"?"` | L13610–L13620 | 健康标记显示问号而非 ✓/✗（字符编码问题遗留） |
| 34 | `Registry.unregister` 调完 `destroy()` 后 `delete component.destroy` | L12745 | 卸载不可逆，重复 unregister 会抛错（被 try/catch 吞） |
| 35 | `ComponentRegistry` 同 id 多实例，但 `ViewStore.release` 只在 Set 空时调 | L12730 | 逻辑正确，但依赖"最后一张卡卸载"这一时序，分页快速切换时可能漏释放 |
| 36 | `magnet` 与 `srcset` 不过滤 | `h()` 消毒 L1130–L1150 | XSS 面（实际不触发，因为 HTML 只来自本地 i18n） |
| 37 | `MAGNET_CONFIG.MAX_CONCURRENCY` 与 `NETWORK.CHUNK_SIZE` 语义重复（都等于 16，来源不同） | L231 / L159 | 改一个不影响另一个，容易误以为改了就生效 |
| 38 | `NETWORK.*` 与 `MAGNET_CONFIG.*` 两套超时/重试常量并存 | L159 / L231 | 都能生效，但语义重叠（`NETWORK.MAX_RETRIES=3` 与 `MAGNET_CONFIG.MAX_RETRIES=2` 分别用于不同层） |

### 12.6 功能空缺

| # | 项 | 说明 |
|---|---|---|
| 39 | `enableFollows` | 设置项存在，无任何实现代码 |
| 40 | `settingsPreset` | 存储与 UI 都有，无预设应用逻辑 |
| 41 | 设置搜索 | 存储键、i18n、归一化函数齐全，输入框未渲染 |
| 42 | 备份 `settingsAdded` 的深比较键序敏感 | `JSON.stringify` 比较，键序不同判为"已变更" |
| 43 | 负缓存字符串哨兵永不过期 | 老版本写入的 `@@NO_MAGNET@@` 会永久占位，直到 14 天 DB GC |
| 44 | WebDAV 首次创建无 `If-None-Match` | 两台设备同时首同步存在覆盖窗口 |
| 45 | WebDAV 无 401/403/409/423/507 专门分支 | 全部落到 `throw Error("WebDAV PUT failed: N")`，用户看不到"空间不足""被锁定"等具体原因 |
| 46 | 无 Service Worker / 离线队列 | 离线期间的操作只能等下一次同步 |

---

## 13. 附录

### 13.1 正则清单

**番号与 URL 解析**：

| 正则 | 位置 | 用途 |
|---|---|---|
| `/(?:articles\/\|fc2-ppv-\|fc2-\|work\/\|watch\/\|^)(\d{5,8})(?:$\|\/\|\.\|_)/i` | L1032 | `extractFC2Id` |
| `/(?:FC2[^\d]*PPV[^\d]*\|FC2-)(\d{5,8})/i` | L1035 | FC2 前缀提取 |
| `/([A-Z0-9]{2,20})[^A-Z0-9]*?(\d{2,8}(?:-\d{1,4})?)/` | L1039 | JAV 番号 |
| `/(\d{6,8})-(\d{1,4})/` | L1054 | 日期型番号 |
| `/(?:^\|[^A-Z0-9])(\d{5,10})(?:$\|[^A-Z0-9])/` | L1061 | 裸 FC2 号 |
| `/^(?:FC2\|PPV)?-?(\d{5,8})$/` | L1169 | IdNormalizer 归一 |
| `/^(?=.*[A-Z])[A-Z0-9-]{1,10}-\d{2,8}$/i` | L203 | `JAV_ID_REGEX` |
| `/^(1PON\|10MU\|CARIB\|PACO\|1PONDO\|10MUSUME\|CARIBBEANCOM\|PACOPACOMAMA)-(\d{6,8})-(\d{1,4})$/` | L1092 | `parseDateIdParts` |
| `/!\d+x\d+\.(jpg\|jpeg\|png\|webp)/gi` | L1089 | 去图片尺寸后缀（`gi` 两个标志） |
| `/Top\s*\d+/i`、`/^[\d\s]+$/` | L262（两条同在一行） | 女优名黑名单 |
| `/[+\s_]/g` | L1034 | 番号归一化 |

**路由与上下文**：

| 正则 | 位置 | 用途 |
|---|---|---|
| `/^\/articles\/\d+/` | 各适配器 | fc2 系 Detail |
| `/^\/actresses\/\d+/` | L8249 | fc2ppvdb 判 Search |
| `/\/(cn\/\|en\/\|ja\/)?(fc2-ppv-\|[a-z]{2,5}-)\d+/i` | L7792 | missav 详情页跳过网格 |
| `/^\/(zh\|en\|ja)\//` | L10100 | supjav 语言前缀 |
| `/^\/(zh\|en\|ja\|fr\|es\|pt\|ru\|tl\|th\|ms\|vi\|ko)\//` | L10238 | tktube 12 语言前缀 |
| `/^\d+\.html$/` | L10102 | supjav 详情页 |
| `/^[a-z0-9]{15,}$/` | L10348 | missav hash 型番号 |
| `/^(fc2-ppv-\|[a-z0-9]{2,20}-)\d+/i` | L10348 | missav 详情型番号（与上一行同在一行） |
| `/^\/videos\/\d+\//` | L10239 | tktube Detail |
| `/^(pondo\|pacopacomama\|musume\|caribbeancom)-/` | L13160 | missav 品牌前缀 |
| `/-(\d{2,4})$/` | L13161 | missav 分隔符改写 |

**日志脱敏**：

| 正则 | 位置 |
|---|---|
| `/(authorization\|token\|secret\|password\|passwd\|api[-_]?key\|jwt\|cookie\|refresh)/i` | L375 |
| `/([A-Z0-9._%+-]{2})[A-Z0-9._%+-]*@([A-Z0-9.-]+\.[A-Z]{2,})/gi` | L376 |
| `/([?&](?:token\|key\|apikey\|api_key\|auth\|signature\|password)=)([^&]+)/gi` | L377 |
| `/Bearer\s+[A-Za-z0-9._-]+/gi` | L378 |

**其它**：

| 正则 | 位置 | 用途 |
|---|---|---|
| `/(^|\s)(dark\|light\|theme\|night\|day\|nord\|black\|white)(-\|\b)/i` | L7532 | 主题信号 class |
| `/rgba?\((\d+),\s*(\d+),\s*(\d+)/i` | L7422 | 颜色解析 |
| `/etag:\s*(.*)/i` | L16067 | ETag 提取 |
| `/"/g` | L16216 | 去引号 |
| `/\/$/` | L16079 | 去尾斜杠 |
| `/(?:^\|\/)no-image\.(?:jpe?g\|png\|webp)(?:[?#].*)?$/i` | L9896 | fc2cmadb 占位图 |
| `/fourhoi\.com\/([^/]+)\/preview\.mp4/` | L10357 | missav 预览 slug |
| `/([\d,.]+)[kKmM]?\s*(?:Views\|views\|播放)/` | L10170 | supjav 播放量 |
| `/\r?\n/` | L18622 | 备份预览按行切分 |
| `/^[A-Za-z0-9+/=]+$/` | L1532 | 密文特征判定 |
| `^(\d+)\.(\d+)\.(\d+)$` | L893 | 版本号格式（`current.match(...)`） |

### 13.2 CSS 类名清单（主要）

**前缀与容器**：`card-rebuilt`、`processed-card`、`is-detail`、`is-minimal`、`video-preview-container`、`static-preview`、`preview-element`、`info-area`、`custom-card-title`、`fc2-id-badge`、`card-meta`、`card-meta-item`、`card-meta-row`、`card-action-row`、`card-identity-slot`、`card-status-slot`、`card-primary-actions`、`card-secondary-actions`、`card-overflow-actions`、`card-action-stash`、`card-selection-overlay`、`card-selection-checkbox`、`preserved-icons-container`、`preserved-icons`、`actress-unit`、`actress-avatar-original`、`actress-name-original`、`actress-profile-badge-original`、`fc2-health-indicator`、`btn-actress`、`btn-toggle-view`、`btn-play-fullscreen`、`btn-open-gallery`、`btn-external-links`、`btn-more-actions`、`fc2-fab-trigger`、`fc2-sync-dot`。

**状态类**：`is-viewed`、`is-downloaded`、`is-censored`、`hide-viewed`、`hide-censored`、`hide-no-magnet`、`is-hidden`、`is-selected`、`selection-mode-active`、`no-magnet`、`is-loading`、`is-loaded`、`copied`、`active`、`is-collapsed`、`is-advanced`、`is-advanced-visible`、`is-advanced-hidden`、`is-home-spotlight`、`is-switching`、`fc2-entering`、`fc2-leaving`、`fc2-preview-active`、`fc2-reveal-content`、`fc2-searching`、`search-match`、`has-active-dropdown`、`hide-viewed-btn`、`hide-id-badge`、`card-density-minimal`、`card-density-balanced`、`card-density-immersive`、`fc2-light-theme`、`fc2-settings-open`、`is-visible`、`hiding`。

**组件**：`fc2-enh-btn`、`fc2-btn`、`fc2-btn-text`、`ghost`、`micro`、`icon-only`、`primary`、`danger`、`accent`、`fc2-btn-industrial`、`resource-btn`、`resource-links-container`、`fc2-icon`、`smart-tooltip`、`enh-dropdown`、`enh-dropdown-content`、`enh-toolbar`、`toolbar-section-controls`、`toolbar-section-links`、`card-top-right-controls`、`fc2-skeleton`、`fc2-toast-container`、`fc2-toast-item`、`toast-success`/`toast-error`/`toast-warn`/`toast-info`、`fc2-toast-progress`、`fc2-toast-action`、`fc2-fab-container`、`fc2-fab-actions`、`fc2-fab-btn`、`fc2-batch-bar`、`batch-bar-count`、`batch-bar-actions`、`batch-btn`、`fc2-action-sheet-backdrop`、`fc2-action-sheet`、`fc2-action-sheet-grid`、`fc2-action-sheet-item`、`enh-viewer-backdrop`、`enh-viewer-stage`、`enh-viewer-nav`、`enh-viewer-close`、`enh-viewer-actions`、`enh-viewer-action`、`enh-viewer-counter`、`enh-viewer-thumbs`、`enh-thumb-item`。

**设置面板**：`fc2-enh-settings-host`、`fc2-enh-settings-container`、`fc2-enh-settings-panel`、`has-shadow-isolate`、`fc2-enh-settings-header`、`fc2-enh-settings-heading`、`fc2-header-actions`、`close-btn`、`fc2-enh-settings-body`、`fc2-enh-settings-primary-nav`、`fc2-enh-settings-content`、`fc2-enh-tab-btn`、`fc2-enh-workspace-btn`、`fc2-enh-nav-label`、`fc2-tab-content-wrapper`、`full-width`、`fc2-settings-grid`、`fc2-settings-grid-main`、`fc2-settings-grid-side`、`fc2-settings-tab`、`fc2-settings-card-grid`、`fc2-settings-advanced-block`、`fc2-settings-advanced-label`、`fc2-settings-empty-state`、`fc2-panel-card`、`fc2-panel-card-heading`、`fc2-panel-card-body`、`fc2-card-title`、`fc2-card-actions`、`fc2-grid-actions`、`fc2-debug-actions`、`fc2-folder-actions`、`fc2-data-overview-actions`、`fc2-divider`、`fc2-enh-hint`、`fc2-label-dim`、`fc2-enh-form-row`、`fc2-enh-label`、`fc2-enh-input`、`fc2-enh-select`、`fc2-enh-textarea`、`fc2-enh-checkbox-label`、`fc2-enh-checkbox-text`、`fc2-input-group`、`fc2-input-toggle`、`fc2-color-picker`、`fc2-color-option`、`portal-grid`、`portal-item`、`fc2-portal-actions`、`fc2-sync-status-pill`、`fc2-sync-summary`、`fc2-sync-result-panel`、`fc2-sync-result-body`、`fc2-sync-conflicts-list`、`fc2-auth-section`、`fc2-data-overview-grid`、`fc2-stat-item`、`fc2-stat-label`、`fc2-stat-value`、`fc2-stat-unit`、`fc2-backup-preview-lines`、`fc2-backup-preview-line`、`fc2-scraper-list`、`fc2-scraper-row`、`scraper-info`、`scraper-label`、`scraper-url`、`status-indicator`（`ok`/`cf`/`error`/`429`/`loading`）、`fc2-debug-container`、`fc2-debug-header`、`fc2-debug-filters`、`fc2-log-list-container`、`fc2-log-item`、`level-error`/`level-warn`/`level-info`/`level-debug`/`level-success`/`level-trace`、`fc2-log-time`/`fc2-log-level`/`fc2-log-module`/`fc2-log-msg`/`fc2-log-trace`/`fc2-log-payload`/`fc2-log-payload-toggle`、`fc2-about-tab`、`fc2-about-header`、`fc2-version-badge`、`fc2-about-desc`、`fc2-about-content`、`dmca`、`fc2-about-footer`、`fc2-link`、`fc2-loading-overlay`、`fc2-loading-spinner`、`fc2-loading-text`、`fc2-error-state`、`enh-modal-backdrop`、`enh-modal-panel`、`fc2-modern-ui-host`。

**站点类**：`fc2-site-fc2ppvdb`、`fc2-site-fc2db`、`fc2-site-fd2ppv`、`fc2-site-fc2cmadb`、`fc2-site-javdb`、`fc2-site-missav`、`fc2-site-supjav`、`fc2-site-tktube`、`fc2-site-javfc2`、`tktube-card`、`tktube-native-meta`、`rating`（`positive`/`negative`）。

### 13.3 z-index 阶梯表

| token | 值 | 使用者 |
|---|---|---|
| `--fc2-z-toast` | `2147483647` | Toast（最高，压过一切） |
| `--fc2-z-gallery` | `2147483645` | 图库 Viewer |
| `--fc2-z-actionsheet` | `2147483640` | ActionSheet（`.fc2-action-sheet` 再 +1） |
| `--fc2-z-fab` | `2147483620` | FAB 快捷栏 |
| `--fc2-z-modal` | `2147483600` | 模态框 / 设置面板内层 |
| `--fc2-z-settings` | `2147483550` | 设置面板宿主 |
| `--fc2-z-overlay` | `2147483500` | 遮罩层 |
| `--fc2-z-tooltip` | `100000` | SmartTooltips |
| `--fc2-z-dropdown` | `1000` | 下拉菜单、卡片控件 |
| `UI_CONSTANTS.Z_INDEX_MAX` | `2147483647` | `#fc2-modern-ui-host` 自身 |

**设计逻辑**：宿主层用 `2147483647` 霸顶，但子元素之间用递减 5 的间隙分层。`tooltip`/`dropdown` 只有 1000/100000，是因为它们在宿主层内部（相对父级），不需要与全局争层级。

### 13.4 魔法数字表

| 值 | 位置 | 含义 |
|---|---|---|
| `1000` | L103 | MemoryCache 容量 |
| `300000` | L104 | MemoryCache TTL（5 分钟） |
| `1209600000` | L105 | 缓存 14 天 |
| `43200000` | L107 | 负缓存 12 小时 |
| `5` | L106 | 预览元素缓存数 |
| `16` | L160 / L232 | 分片大小 |
| `3` | L9567 | 磁力队列并发 |
| `2` | L9568 | 预览队列并发 |
| `500` | L298 | 日志环形上限 |
| `2000` | L300 | 日志去重窗口 |
| `5000` | L301 | 日志节流窗口 |
| `3` | L302 | 节流 burst |
| `100000` | L942 | PBKDF2 轮数 |
| `12` | L955 | AES-GCM IV 长度 |
| `8192` | L963 | btoa 分块大小 |
| `300` | L166 | 状态持久化 debounce（`TIMING.DEBOUNCE_MS`） |
| `180` | L7608 | 亮色判定 luma 阈值 |
| `500` | L7584 | 主题检测节流 |
| `51`（`nth-child(n+51)`） | L7254 | 第 51 张卡起渲染隔离 |
| `2500` | L9948 | fc2cmadb 懒加载等待 |
| `15` | L9319 | Sukebei 柔性匹配位置差容差 |
| `6` | L9208 | 退避层级上限 |
| `300` | L14044 | 双击判定时间窗（复用 `UI_TRANSITION_NORMAL`） |
| `10` | L14023 | `DOUBLE_TAP_DELTA` |
| `50` | L14024 | `SWIPE_NAV_THRESHOLD` |
| `100` | L112 | `SWIPE_DISMISS_THRESHOLD` |
| `3000` | L14025 | 幻灯片间隔 |
| `8` | L12089 / L12091 | tooltip 边缘间距 |
| `200` | L12126 | tooltip 淡出延时 |
| `300` | L13449 | ActionSheet 关闭延时（`UI_TRANSITION_NORMAL`） |
| `500` | L13564 | Toast 移除兜底（`UI_TRANSITION_SLOW`） |
| `8` | L13454 | 最大 Toast 数（`MAX_TOASTS`） |
| `600` | L173 | 徽章脉冲动画（`UI_ANIMATION_BADGE`） |
| `1500` | L12871 / L12878 | 复制反馈时长（`Config.COPIED_BADGE_DURATION`，常量 L831） |
| `300` | L12989 | 切换按钮动画（`UI_TRANSITION_NORMAL`） |
| `200` | L12249 | 预览软限流间隔（`POLITE_DELAY_MS`，常量 L189） |
| `60000` | L12255 | 预览 403 冷却（`RATE_LIMIT_BACKOFF_MS`，常量 L184） |
| `20000` | L12321 | 预览 fetch 超时（`Config.TIMEOUTS.API`） |
| `5000` | L12281 | 预览存在性 HEAD 超时 |
| `5` | L17415 | 拖拽判定阈值（px） |
| `20` | L17336 | FAB 默认边距 / 吸附边距 |
| `40` | L17336 | FAB 默认底距 |
| `300` | L17449 | FAB 吸附后固化延时 |
| `0.3` | L17435 | FAB 吸附动画时长 |
| `100` | L17254 | 导出 blob revoke 延时 |
| `1e4`（10000） | L16107 | WebDAV 锁窗口 |
| `3e4`（30000） | L16025 | WebDAV 请求超时 |
| `200` | L15883 | Supabase 单批上传条数（`limit(200)`） |
| `1000` | L15909 | Supabase 分页大小（`Range` 每页 1e3） |
| `60000` | L15615 | JWT 提前过期判定（`exp * 1e3 > Date.now() + 6e4`） |
| `30` | L16746 | 墓碑保留天数 |
| `5000` | L16754 | 启动 GC 延迟 |
| `200` | L16606 | 性能记录环形上限 |
| `1500` | L18751 | 导入后刷新延时（`RELOAD_DELAY_NORMAL`） |
| `10000` | L19061 | 同步失败 Toast 时长 |
| `15000` | L9590 | 被墙提示 Toast 时长 |
| `44` | L1964 | 移动端触控目标最小高度（`--fc2-btn-height-lg`） |
| `280` / `160` | L3987 / L4021 | 卡片容器查询断点 |
| `1.05` | L13772 | javdb 横图判定比例 |

### 13.5 事件名全表（34 个）

| # | 常量 | 字符串值 | 发出方 | 主要监听方 |
|---|---|---|---|---|
| 1 | `BOOTSTRAP` | `app:bootstrap` | — | — |
| 2 | `SERVICES_READY` | `app:services-ready` | Container | — |
| 3 | `UI_READY` | `app:ui-ready` | `main()` | UIManager、HistoryManager |
| 4 | `STATE_CHANGED` | `app:state-changed` | 状态代理 | GridService、QuickBar |
| 5 | `THEME_CHANGED` | `ui:theme-changed` | StyleService | — |
| 6 | `LANGUAGE_CHANGED` | `ui:language-changed` | 状态代理 | SettingsPanel、QuickBar |
| 7 | `GRID_CHANGED` | `ui:grid-changed` | 设置页 | GridService |
| 8 | `SYNC_STATUS_CHANGED` | `sync:status-changed` | Provider | Data 页、QuickBar |
| 9 | `HISTORY_LOADED` | `history:loaded` | HistoryService | HistoryManager、BaseSite |
| 10 | `HISTORY_ADDED` | `history:added` | HistoryService | UIManager |
| 11 | `HISTORY_REMOVED` | `history:removed` | HistoryService | UIManager |
| 12 | `HISTORY_CLEARED` | `history:cleared` | HistoryService | — |
| 13 | `SITE_RESET` | `site:reset` | SiteService | ComponentRegistry |
| 14 | `SITE_READY` | `site:ready` | SiteService | UIManager |
| 15 | `MAGNET_FOUND` | `magnet:found` | MagnetService | UIManager |
| 16 | `MAGNET_FAILED` | `magnet:failed` | MagnetService | UIManager |
| 17 | `CARD_READY` | `card:ready` | CardEnhancementService | UIManager |
| 18 | `VIEW_STATE_CHANGED` | `view:state-changed` | ViewStore | ComponentRegistry |
| 19 | `COLLECTION_HEALTH_PROGRESS` | `collection:health-progress` | — | — |
| 20 | `COLLECTION_UPDATED` | `collection:updated` | 数据变更 | SyncScheduler、Data 页 |
| 21 | `COLLECTION_STATS_CHANGED` | `collection:stats-changed` | — | — |
| 22 | `COLLECTION_EXPORT` | `collection:export` | — | — |
| 23 | `COLLECTION_IMPORT` | `collection:import` | — | — |
| 24 | `SHOW_TOAST` | `ui:show-toast` | 各处 | Toast 桥接 |
| 25 | `OPEN_SETTINGS` | `ui:open-settings` | 菜单 / FAB | SettingsPanel |
| 26 | `PANEL_OPENED` | `ui:panel-opened` | SettingsPanel | QuickBar |
| 27 | `PANEL_CLOSED` | `ui:panel-closed` | SettingsPanel | QuickBar |
| 28 | `HISTORY_CHANGED` | `history:changed` | HistoryManager | SyncScheduler、HistoryManager |
| 29 | `FILTER_COUNTS_CHANGED` | `ui:filter-counts-changed` | FilterManager | QuickBar |
| 30 | `CONFIG_CHANGED` | `ui:config-changed` | 状态代理（`cardPrimaryActions`） | EnhancedCard |
| 31 | `SELECTION_CHANGED` | `selection:changed` | BatchSelectionService | EnhancedCard、BatchBar |
| 32 | `CARD_DISCOVERED` | `card:discovered` | BaseSite | CardEnhancementService |
| 33 | `VIEW_REFRESH_REQUESTED` | `view:refresh-requested` | — | CardEnhancementService |
| 34 | `DETAIL_ENHANCEMENT_REQUESTED` | `site:detail-enhancement-requested` | BaseSite | DetailOrchestrator |

**另有 2 个 DOM CustomEvent**（非 CoreEvents，走 DOM 冒泡）：

| 事件 | 发出 | 监听 | 用途 |
|---|---|---|---|
| `fc2-play-fullscreen` | `createPlayButton` | `attachCardPreviewListeners` | 全屏播放预览 |
| `fc2-open-gallery` | `createGalleryButton` | 同上 | 打开图集 |

两者都是 `bubbles: true, composed: true`（可穿 Shadow DOM）。

### 13.6 错误码处理表

**HTTP 状态码**：

| 码 | 识别位置 | 处理 |
|---|---|---|
| `0` | `http()` onerror | 视为可重试（RetryManager） |
| `401` | Supabase | 请求前 `getAuthHeader`（L15608–L15648）按 `exp` 提前 60s 刷新 token；响应 401/403 本身只记 error 日志并抛出，**不触发**重试或刷新；sync 预设**不重试** 401/403 |
| `403` | 预览 / FD2 / 抓取 | 预览 → 冷却 60s；FD2 → 退避 5 分钟；抓取 → 判定为 `"cf"` |
| `404` | WebDAV PROPFIND | 触发 `MKCOL` 建目录 |
| `408` | `http()` ontimeout | 视为可重试 |
| `412` | WebDAV PUT | 冲突：记 CONFLICT + 强制刷新重试一次 |
| `429` | 抓取 / FD2 | magnet 预设**不重试**；抓取 → 退避 60s；健康探测 → `"429"` |
| `503` | 健康探测 / FD2 / 抓取 | 健康探测 → 判定为 `"cf"`（L9608）；FD2 → 退避 5 分钟（L9517）；paipancon 预抓取 → 退避 60s（L9443） |
| `5xx` | 通用 | 可重试 |

**备份错误码**：

| 码 | 触发 | UI 键 |
|---|---|---|
| `invalid_json` | JSON 解析失败 | `backupImportErrorInvalidJson` |
| `invalid_payload` | 结构不符 | `backupImportErrorInvalidPayload` |
| `unsupported_version` | `version > 4` | `backupImportErrorUnsupportedVersion` |
| `read_failed` | 文件读取失败 | `backupImportErrorReadFailed` |
| `apply_failed` | 应用失败 | `backupImportErrorApplyFailed` |

**抓取状态**：

| 值 | 来源 | UI |
|---|---|---|
| `"ok"` | `detectScraperHealthStatus` | `.status-indicator.ok`（success 绿） |
| `"cf"` | 同上 / 403 / 503 | `.status-indicator.cf`（warn 黄） |
| `"429"` | status 429 | `.status-indicator.429`（深黄） |
| `"error"` | 其它异常 | `.status-indicator.error`（danger 红） |
| `"loading"` | 初始态 | `.status-indicator.loading` |

**Dexie / 存储错误**：

| 场景 | 处理 |
|---|---|
| `db.open()` 失败 | `DataService.onInit` 抛出 → Container 中止 bootstrap |
| 加密解密失败 | `hydrateSensitiveState` 捕获，保留密文 + error 日志 |
| 持久化失败 | `createPersistState` 的 catch 只 log，不中断 |
| 缓存反序列化失败 | `resolveCachedDbValue` 返回 null，走网络 |

**Container 错误**：

| 场景 | 行为 |
|---|---|
| 服务未注册 | `throw new Error(\`[Container] Service not found: ${name}\`)` |
| `onInit` 抛错 | error 日志 + 抛出，bootstrap 中止 |
| `onBootstrap` 抛错 | 同上 |
| 服务重名注册 | warn 日志，**覆盖**旧服务 |

---

*文档结束。共 13 章，覆盖元数据、架构、11 个站点适配器、卡片重建、磁力聚合、图集预览、历史筛选、门户外链、双通道同步、备份迁移、设置面板、快捷栏、视觉系统、基础设施、数据层、状态管理、网络反封禁、i18n、设置清单、代码地图、已知限制与附录。*

