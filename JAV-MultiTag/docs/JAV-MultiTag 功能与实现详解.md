# JAV-MultiTag 功能与实现详解

> **本文是 JAV-MultiTag 的唯一事实来源**：脚本全部功能与实现以本文为准；`docs/架构设计.md`、`docs/问题排查.md`、`docs/技术债与待办.md` 均从本文蒸馏，不反向复制。
> 面向维护者 / 二次开发者的实现级全景文档。对象：`JAV-MultiTag.user.js` **v0.1.0**（当前 **8248 行 / 431666 B / crlf=0**，`sha256 E681B34A8344BCFD…`，2026-11-22 21:00:54）。
> 事实来源：**源码逐行核对 + 安装态交叉核对**。当前已落地 25 个函数区（`==== [Z01] ====` … `[Z24]`，含新增 `[Z18]`，区划分见 `notes/V0.01/019-V0.01版本-实施方-函数区划分表.md`）。
> **同步状态声明（必读）**：2026-11-22 做了两批实机可用性缺陷修复（P01–P12 见 `notes/V0.01/115`，P13–P18 见 `notes/V0.01/116`）。本文 §1–§6 的描述仍多停留在 Phase 0 口径（如「无设置中心」「无角标」），**与当前源码不一致时以源码与 115/116 为准**；§5.12 是本轮新增的实况章节。
> 行号引用约定：`L1234` = `src/JAV-MultiTag.user.js` 第 1234 行；`L1234-L1250` 区间含两端；行号以 `// ==UserScript==` 为 L1。源码升级后行号整体漂移，用**函数名 / 选择器 / 设置项键名**重新定位（如 `getSelector`、`getBoxCarInfo`、`isJavDb`、`filterMovieList`、`carCode.key`）。
> 权威方案：`notes/V0.01/001-V0.01版本-实施方-最终方案.md`（rev.2）；本文内容不得与之冲突，冲突以方案为准并回报维护者。

---

## 1. 文档说明

- 1.1 这份文档是什么：唯一事实来源，按代码铺开的全景实现文档；不下操作指令（操作见 `docs/开发文档.md`）、不做结构抽象（抽象见 `docs/架构设计.md`）。
- 1.2 怎么读：阅读路径与章节依赖方向（建议先第 3 章核心设计模型，再第 5 章功能详解；第 9 章代码结构地图作定位索引）。
- 1.3 行号引用约定：见头部；打包/单文件均可能漂移，函数名优先。

## 2. 一句话定位与元信息

> **一句话定位**：把 JAV-JHS 的六态标注 / 站点适配 / 屏蔽规则 / 聚合排序、Jellyfin番号过滤的番号查重、MediaTool 的已入库数据能力，融合为**单一自包含**油猴脚本（独立新实体，与旧脚本库隔离）。

- 2.1 脚本元数据表（**L1-L21**，事实来源：逐行核对 metadata 块）：

| 键 | 值 |
| --- | --- |
| `@name` / `@namespace` | `JAV-MultiTag` / `JAV-MultiTag` |
| `@version` | `0.1.0`（Phase 0 框架版） |
| `@description` | Jav-鉴黄师 MultiTag —— 可插拔站点适配器框架（Phase 0）：只落地框架层，不接入新增站点、不改既有标注行为 |
| `@license` / `@author` | MIT / JAV-MultiTag |
| `@match` | `https://javdb.com/*`、`https://www.javbus.com/*` |
| `@include` | `https://javdb*.com/*`、`https://*javbus*/*`、`https://*javsee*/*`、`https://*seejav*/*` |
| `@exclude` | `https://*javbus*/forum/*`、`https://*javbus*/*actresses`、`https://*javsee*/forum/*`、`https://*seenjav*/*actresses` |
| `@require` | `https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js` |
| `@grant` | `unsafeWindow`（**无** `GM_xmlhttpRequest` / `GM_openInTab` / GM 存储——Phase 0 无此需求，按需再加） |
| `@run-at` | `document-idle` |
| `@connect` / `@downloadURL` / `@updateURL` | 均未声明（Phase 0 无跨域与自更新需求） |
| 源码行数 | **896 行**（含空行；`(Get-Content src/JAV-MultiTag.user.js).Count`） |

- 2.1b 函数区地图（`==== [Zxx] ====` 标记定位，行号会漂移）：**Z01** 元信息常量 · **Z02** 适配器契约 `defineAdapter` · **Z03** 注册表 · **Z04** 工具与 `JhsError` · **Z05** javdb 适配器 · **Z06** javbus 适配器 · **Z07** 页面判定 getter · **Z08** `getSelector` 兼容层 · **Z09** 番号唯一入口 · **Z10** 挂载与渲染入口 · **Z11** 迁移护栏 · **Z12** 基线快照与自检 · **Z14** 屏蔽规则聚合排序 · **Z15** 番号查重 · **Z16** 跨站同步 · **Z17** 新增站点适配器 · **Z18** 连击序列热键（2026-11-22 新增） · **Z19** 六态定义 · **Z20** 列表页主链 · **Z21** 详情页 FC2 · **Z22** 设置中心 · **Z23** 历史与鉴定记录 · **Z24** 标注动作与热键 · **Z13** 启动装配（恒为最后一段）。分区职责与越界规则见 `notes/V0.01/019-V0.01版本-实施方-函数区划分表.md`（Z18 登记见其 §2.1）。
- 2.2 安装态元信息表（`state/JAV-MultiTag.options.json`）：enabled / position / uuid / file_url + `state/JAV-MultiTag.storage.json` 摘要。**当前状态**：源码尚未安装，`state/` 为空，安装态待安装后回填。**注意**：`state/` 只读，仅取元信息，不引用具体值作行为依据。
- 2.3 调试入口：启动装配（Z13）把 `unsafeWindow.JAV_MULTITAG` 暴露出来，含 `site`（激活适配器）、`pageFlags`、`car`（`getBoxCarInfo` / `getDetailCarNum` / `formatWesternCarNum`）、`mounts`、`plugins`、`migration`、`selfCheck()`、`baseline`（`BASELINE_SELECTOR_SNAPSHOT` 与 `selectorDiff()`）。核对数据态与判定时机优先用它。

## 3. 核心设计模型

> 贯穿全文的关键数据结构、状态枚举、运行模型；先读本章再看功能。以下为方案已定稿的模型要点，源码落地后按实现核对并蒸馏（**事实来源**：方案 §1/§2 + 源码）。

- 3.1 统一数据源底座：javdb / javbus 及今后所有站点的「收藏 / 已下载 / 已观看 / 已屏蔽 / 待下载 / 暂无资源」合成一份共用数据（不是备份、不是同步附加功能，是数据底座）。
- 3.2 六态标注与优先级：`filter > noRes > hasDown > hasWatch > favorite > waitDown`；「待下载 / 暂无资源」互斥、维持单值 status，不推翻数据结构。
- 3.3 可插拔站点框架：站点适配器注册制，替代 `isJavDb/isJavBus` 二值写死（约 93 行分支、35 处 `getSelector` 调用）；页面识别 / 选择器 / 番号提取 / 标注挂载抽象为适配器能力。**Phase 0 已落地框架层**（`@version 0.1.0`，Z02/Z03/Z05/Z06/Z07/Z08，详见 §5.6）；调用点逐处迁移属 Phase 1/2。
- 3.3b 页面判定的求值模型：`isDetailPage` / `isListPage` / `isFc2Page` 及派生 `isJavDb` / `isJavBus` 均为 **getter，读一次算一次**（基线是一次性 IIFE 值）。这是行为等价的**前提**，也是新增的耦合面——见 §10 L02。
- 3.4 番号归一模型：`carCode.key(raw)` 内部匹配唯一形态；`carCode.variants(raw)` 仅用于外部检索（115 / magnet / 截图 / dmm / javdb 搜索）。
- 3.5 数据迁移模型：per-origin 迁移标记 `migrated_from_jhs__<origin>`（javdb.com 与 www.javbus.com 各自独立库）；版本护栏（Phase 0 显式禁用迁移）；时间戳统一 parse 成毫秒数。
- 3.6 冲突合并与删除同步：status 三重判定（时间戳相等用优先级 / ≤60s 用优先级 / >60s LWW）；删除传播带 60s 时间窗与 `deleted===true && deletedAt>statusTs` 条件。
- 3.7 Jellyfin 并入模型：第四查重源 + 设置中心重构 + 快捷键统一管理；MediaTool 已入库数据接入（详见方案 §12）。

## 4. 功能总览

| # | 功能 | 一句话 | 详解节 |
| --- | --- | --- | --- |
| 1 | 六态标注 | 六态全站可用、互斥与角标优先级 | §5.1 |
| 2 | 统一数据源底座 | 两站数据合成一份、同源共用 | §5.2 |
| 3 | 番号归一 | 数字前缀识别归一、内部单形态 | §5.3 |
| 4 | 屏蔽能力 | 屏蔽番号 + 即时屏蔽 | §5.4 |
| 5 | 重叠 / 报错检测 | 自动检测重叠与报错、清零 | §5.5 |
| 6 | 多站适配 | 可插拔站点适配器注册制 | §5.6 |
| 7 | 取长补短 | Teamper/JHS 取长补短 | §5.7 |
| 8 | 聚合排序 | 可调且不冲突；D17 默认不再自动排序（行为变更） | §5.8 |
| 9 | Jellyfin 查重并入 | 第四查重源 + 设置中心 + 快捷键 | §5.9 |
| 10 | MediaTool 已入库数据 | 已入库数据能力接入 | §5.10 |
| 11 | WebDAV 备份 / 数据迁移 | 备份兜底；旧库自动一次迁移 | §5.11 |

> 表内为方案已定稿的功能域。**当前进度**：功能 6「多站适配」的**框架层已在 Phase 0 落地**（`@version 0.1.0`，见 §5.6）；其余功能的「做什么 / 怎么触发 / 怎么实现 / 边界与坑」随 Phase 1/2 源码落地逐项填实，未落地内容不编造。

## 5. 功能详解（每个功能一节，固定四段）

> 模板（每个功能复制）：**做什么**（用户视角）/ **怎么触发**（入口 / 按钮 / 菜单 / 自动流程）/ **怎么实现**（关键函数 + 行号 + 技术手段）/ **边界与坑**（限制 / 失败分支 / 副作用）。**事实来源**：源码逐行核对；不编造行号与函数名。

### 5.6 多站适配（**Phase 0 已落地框架层**）

- **做什么**：把「站点识别 / 选择器 / 番号提取 / 标注挂载」从写死的两站布尔里抽出来，改成注册制——将来加一个站点只加一份适配器声明，不改散落各处的条件分支。Phase 0 只落框架，**用户可见行为零变化**（不注入任何 UI、不改既有标注）。
- **怎么触发**：无用户入口。`bootstrap()`（L842）在 `document-idle` 自动执行：注册 javdb / javbus 两个适配器 → 暴露派生页面判定 → 记录启动快照 → 过迁移护栏。
- **怎么实现**：
  - **契约**（`defineAdapter`，L101）：必填 `id` / `label` / `match`（函数）/ `selectors`（5 键）/ `pageFlags`（3 键）/ `cardFields` / `detailCarNum`（函数）/ `mounts` / `plugins`（数组）。**缺键报错，多余键也报错**——契约是强校验的，防止适配器悄悄带上框架不认识的字段。
  - **注册表**（L145–L213）：`registerSiteAdapter`（重复 `id` 抛错，不静默覆盖）/ `getSiteAdapter` / `getActiveSiteAdapter` / `listSiteAdapters`。
  - **两个适配器**：`createJavdbAdapter`（L289）与 `createJavbusAdapter`（L364）。选择器值、卡字段、详情页番号取法全部与行为基线逐项一致。
  - **页面判定**（L448 `computePageFlags` + L468 `exposePageFlagCompat`）：`isDetailPage` / `isListPage` / `isFc2Page` 以及派生的 `isJavDb` / `isJavBus` 用 `Object.defineProperty` **getter** 暴露，读一次算一次；调用点仍是 `window.isListPage` 这种属性读法，**93 行分支一个字不用改**。
  - **选择器兼容层**（`getSelector`，L513）：签名与抛错口径与基线一致（「类型错误: 无法确定选择器类型 (JavDb 或 JavBus)」），实现改为查激活适配器。
  - **番号唯一入口**（`getBoxCarInfo`，L533）：见 §5.3 的说明；详情页 `getDetailCarNum`（L584）与欧美拼接 `formatWesternCarNum`（L601）同区。**卡字段解析的两个可扩展点**（Phase 2 备料时补，见 §11.4）：①正文没有 `.score` 时，文本分支把 `cardFields.dateTagSelector` 取到的文本**一分为二**——日期归 `publishTime`、其余归 `carNum`，判定函数是同区的 `isDateText()`；`dateTagSelector` 允许写 **CSS 逗号并集**（如 `"h5.title.is-4 > a, p.subtitle.is-6 > a"`），这是"番号与日期分居两个选择器"的站点的正确写法，不需要改 Z09。②标题回退链固定为 `img[title] → img[data-title] → a[title] → img[alt] → cardFields.titleSelector`，`titleSelector` 是**可选**键（缺省不报错，既有两站不受影响）。
  - **挂载与渲染入口**（L619–L689）：`resolveToolBoxMount` / `resolveStatusTagMount`（javbus 三条回退链 `.item-tag` → `.photo-info > span > div` → `.tags`）/ `appendStatusTag` / `registerAdapterPlugins`。
  - **可自证**：`BASELINE_SELECTOR_SNAPSHOT`（L746 区）冻结基线两站 5 键常量，`buildSelectorDiffReport()`（L774）返回 `{equal, diffCount, diffs, checked}`，让「选择器集 ≡ 旧常量集 0 差异」这条门可随时判定。
- **边界与坑**：
  1. **求值时机是新的耦合面**：IIFE 改 getter 后，`bootstrap` 里任何提前 `return` 都会让非目标站的 `isJavDb` 等从 `false` 退化成 `undefined`（基线 IIFE 是无条件执行的）。已踩过，见 `docs/问题排查.md` §3.2。
  2. **适配器只准放数据与两个函数**（`match` / `detailCarNum`）；若允许适配器自带完整番号提取实现，唯一收口当场失效（AGENTS §3.4）。
  3. **Phase 0 的插件名单只有计数**：javdb 32 项、javbus 24 项，`registerAdapterPlugins` 在找不到构造函数时只统计不注册；插件本体属 Phase 1。
  4. **`getSelector` 的 35 处调用点仍是基线的写法**，Phase 0 只提供兼容层，逐处迁移属 Phase 1/2。

### 5.12 设置中心、数据备份与连击热键（2026-11-22 可用性修复后新增/重写）

> 本节记录 P01–P12 修复带来的**新增与重写**功能。完整症状/根因/处置见 `notes/V0.01/115`；本节只写「现在是什么样、怎么实现、边界在哪」。

**（a）设置中心弹层（重写，P02/P03/P04/P05）**

- **做什么**：右下角「设置」按钮打开一个居中弹层，左栏 4 项菜单（📝 标注 / 🌐 站点 / 🔀 排序 / 🔍 番号查重），右栏是对应页签的设置控件，底部固定操作条「保存设置 / 恢复本页签默认 / 关闭」。
- **怎么触发**：点右下角设置入口（`bottom:58px`，在「鉴定记录」正上方 42px）；`×`、Esc、点遮罩、点「关闭」四种方式关闭。
- **怎么实现**：`renderSettingsCenter`（`src/JAV-MultiTag.user.js:4564`）建 `.javmt-layer` + 左栏 `.side-menu-item` + 右栏 `.content-panel`，`ensureSettingsStyle` 注入照抄基线的 CSS。控件改动**不立即落库**——写入 `layer.__javmtPending` 并点亮 `#javmt-dirty-flag`（「有未保存的修改（N 项）」）；点「保存设置」走 `saveSettingsFromForm`（`:4865`）逐键 `saveSettingValue` 落库，再**读回校验**（`String(back[k]) !== String(pending[k])`）找出未写入的键，成功后 toast「已保存 N 项设置」并清空脏标记。关闭走 `closeSettingsCenter`（`:4954`），同时摘面板与遮罩。
- **边界与坑**：①`getElementById` 在 layer 尚未入文档时**恒返回 null**，面板定位一律走 `panelHost.children` 遍历（曾踩，见 `docs/问题排查.md` §3.6）。②门禁 I5 要求 Z22 内不出现 `.sort(` / `.remove()` / `.css('display'`，本区实现须绕开这些写法。③页签固定 4 个（裁定 C5：5 个旧面板并入子分组，不新开第 5 页签）。

**（b）数据备份与恢复（新增，P06/P07）**

- **做什么**：本地导出/导入 JSON、WebDAV 云备份/列目录/恢复、**接管旧版 JAV-JHS 数据**、清空本脚本自有数据（二次确认）。
- **怎么触发**：「站点」页签底部「💾 数据备份与恢复」面板；上方 4 个规格按钮点击会滚动到该面板并闪一下（`a:"goto-backup"`）。
- **怎么实现**：`buildSettingsBackupPanel`（`:4396`，容器 id = `javmt-backup-anchor`）承载 UI；导出 `buildDataExportPayload`/`exportAllData`（`exportDataSafe` 保证凭据不进文件）、导入 `importAllData`（`importDataSafe` 合并、凭据不流动）、WebDAV `webdavRequest`（Basic 认证 + PROPFIND `Depth:1` / PUT）、清空 `clearAllOwnedData`。旧库接管：`readLegacyAppData`（`:1048`，只读 IndexedDB `JAV-JHS`/`appData`）→ `legacyCarListToStatusDict`（`:1127`，旧数组转新字典、按 `STATUS_RANK` 取高优先级）→ `adoptLegacyData`（`:1154`，合并进 `javmt_setting`/`javmt_car_status`，冲突保留新库值、跳过 `CREDENTIAL_FIELDS`）→ `scheduleLegacyAdoption`（`:1239`，启动时自动一次 + 有量则就地重绘列表页）。
- **边界与坑**：①**刻意不拆 `isMigrationEnabled()` 护栏**——`migrateOrigin` 是跨 origin 的 GM 分片写、不可回退，方案 001 §1/§8#2 要求封到 `1.0.0`；接管是另一条只读通路，两者不得合并。②`readLegacyAppData` 在 `onupgradeneeded` 里主动 `abort()` + `close()`，否则会建出空壳库把真旧库挡住（IndexedDB 同版本覆盖）。③WebDAV 从未连过真实服务器（TD-12）。

**（c）连击序列热键（新增，P08）**

- **做什么**：在页面上按 `ee` 触发查重、`ss` 清除本脚本注入的改动、`aa` 复制本页磁力、`qq` 复制 Ed2k、`ww` 复制番号；五个序列均可在设置里改。
- **怎么触发**：按钮面（非输入框内）按序列；窗口 500ms 内连续按键才算一个序列。
- **怎么实现**：`[Z18]` 区（`src/JAV-MultiTag.user.js:5998` 起）。`class KeysEvent`（`:6015`）照抄 Jellyfin 语义：`keypress` 监听 document、`inputs` 存 `{key,time}`、`findLastIndex` 截超窗项、`trigger` 用 `inputKeys.indexOf(keys)` 命中后 `splice` 防重触发；`on(keys, listener)` 返回解绑函数。`copyTextToClipboard` 走 `navigator.clipboard.writeText` 并回退 textarea + `execCommand`（不引剪贴板专用 GM 接口，本脚本只声明三项 `@grant`）。`bindComboHotkeyActions`（`:6369`）把五个设置键绑到五个动作，保存设置后即时重建。
- **边界与坑**：①**刻意偏离基线加 `isTypingTarget`**——基线注释自己记录了「在设置输入框里敲字母也会触发过滤」的坑，而本脚本设置面板有大量文本框（含这五个热键录入框本身），不加判断会在改热键的瞬间自触发。②按 I9 语义连击序列属查重域，但物理上不能放进 Z15（T3-A7 要求 Z15 段内零 DOM 调用）也不能放进 Z24（S-7 禁出现 `ee|ss|aa|qq|ww` 字面量），故单开 Z18。③剪贴板通路在 jsdom 下不可验证（TD-09）。

**（d）列表页单卡容错（新增，P10）**

- **做什么**：列表页上无番号的卡（推广位、头图、榜单）不再打断整页渲染。
- **怎么实现**：`tryGetBoxCarInfo`（`:831`）包装 `getBoxCarInfo`，内部 catch 后返 null；主链与另 5 处调用点改走包装并 `skipped` 计数打日志。**取号本身仍严格**：空卡直接调 `getBoxCarInfo` 依旧抛 `JhsError`（J-4 语义不放松），门 `tests/verify_list_chain_resilience.js` R-3b 守此条。
- **边界与坑**：容错只在**遍历方**，不在取号方——若为了「不报错」去让 `getBoxCarInfo` 返回空对象，唯一入口 I1 与 J-4 同时失效。

### 5.13 第二批可用性修复带来重写的四处（P13–P18，2026-11-22）

> 完整症状/根因/处置见 `notes/V0.01/116`；本节只写「现在是什么样、怎么实现、边界在哪」。

**（a）设置读端合并默认值（P13）**

- **做什么**：新装环境（库里还没有这些键）也能用上界面标称的默认值——五个连击热键 `ee/ss/aa/qq/ww` 与六个单键位热键不再因为「库中无键」而整体失效。
- **怎么实现**：新增 `readSettingsWithDefaults()`（`:3962`）：先 `readStoredSettings()`，再遍历 `SETTINGS_TABS` 的每一行、用 `settingsRowKey()`/`settingsRowDefault()` 补齐**库里没有的**键（库值优先）。Z22 区尾接线改为 `registerSettingProvider(readSettingsWithDefaults)`。
- **边界与坑**：**不能把默认值填进 `registerStatusHotkeys` 内部**——门禁 `tests/verify_phase1_sixstate_hotkey.js` 的 B3-4-c4/c5 硬要求「空设置 → 空注册表且 `ok===false`」，那是「注册器不替用户瞎猜」的正确语义；默认值属于读端职责。

**（b）标注表主存储迁到 IndexedDB（P14，架构级）**

- **做什么**：旧库 42971 条标注能真正落盘并参与渲染，且写失败不再谎报成功。
- **怎么实现**：`readStatusDict()`（`:3756`，内存权威字典，未载入回落镜像）/ `writeStatusStore()`（`:3773`，更新内存 + 尽力写镜像 + 后台归档，返回 `{ok, persisted, trimmed, archiving}`）/ `writeStatusStoreAsync()`（`:3799`，等 IDB 真落盘，接管用）/ `openStatusArchiveDb()`（`:3687`）/ `archiveStatusDict()`（`:3708`，`CHUNK=2000` 分批）/ `loadStatusArchive()`（`:3828`，启动并进内存字典，不覆盖较新记录）/ `clearStatusArchive()`（`:3878`，「清空全部数据」必须连 IDB 一起清）。库名 `JAV-MultiTag_status`、store `records`。
- **边界与坑**：①最小镜像 3687628 字符仍触发 `QuotaExceededError`，所以 localStorage 只能当快路径、不能当权威；②「清空」不连 IDB 清就是又一种假成功；③门禁要求「同步写后立读」，故 `createStatusWriter()` 写入后 `readStoredCarRecords()` 必须立刻读到（靠内存字典）。

**（c）热键可重入装配（P15）**

- **做什么**：旧库接管在启动之后异步完成，接管带来的设置（含热键）能立即生效，不必刷新页面。
- **怎么实现**：`wireStatusHotkeys()`（`:7907` 区段）把单键热键装配抽成可重入函数，闭包持有 `activeHotkeyReg`，`document.addEventListener("keydown", …)` **只挂一份**、回调读当前 `activeHotkeyReg`；`scheduleLegacyAdoption(onAdopted)` 成功后回调里重装单键与连击热键。
- **边界与坑**：门禁 S-29/S-30 要求 `registerStatusHotkeys(` 与 `resolveStatusHotkeyTrigger(` 全文各出现 2 次（定义 1 + Z13 调用 1），所以「重装」必须复用同一处调用、不能新起监听。

**（d）历史面板改基线式 remote 分页（P17/P18，架构级）**

- **做什么**：点「鉴定记录」不再冻结十几分钟；面板补成基线那套八列、可排序、可翻页、带操作下拉。
- **怎么实现**：`HISTORY_COLUMNS`（八列对象数组，`:5398` 区段）、`sortHistoryRecords()`（`:5483`，**自底向上归并**）、`normalizeHistorySearch()`（`:5640`，剥 `-c`/`-uc`/`-4k`）、`formatHistoryTime()`（`:5676`）、`buildHistorySourceCell()`（`:5697`，按域名着色）、`buildHistoryPanel()`（`:5804` 起，`renderRows()` 只 `slice` 当前页、`renderPager()` 出「共 N 条记录（第 p/pc 页）」+ 每页行数 + 首页/上一页/页码窗口/下一页/尾页）。
- **边界与坑**：①Z23 区门禁禁 `.remove(` 与 `.sort(`（S-25），清空 tbody 只能用 `removeChild`、排序只能自己写；②每页行数上限 1000（基线允许 99999 是因为有 Tabulator 的 `virtualDom`）；③筛选/搜索**不得重建面板**，否则输入框丢焦点。

### 5.1–5.5 / 5.7–5.11 待填

- 5.1 六态标注（含「待下载 / 暂无资源」两新标识、应隐藏边界、角标优先级）
- 5.2 统一数据源底座（GM 分片布局、跨站推送、同步范围与不同步项）
- 5.3 番号归一（`carCode.key` / `carCode.variants`、FC2 族归 `fc2-<num>`、剥数字前缀）——**Phase 0 已落地其「提取」一半**：`getBoxCarInfo`（L533，卡片）/ `getDetailCarNum`（L584，详情页）/ `formatWesternCarNum`（L601，欧美 `NAME.YY.MM.DD`）；归一（`carCode.key`/`variants`）本身待 Phase 1
- 5.4 屏蔽能力（屏蔽番号 + 即时生效）
- 5.5 重叠 / 报错检测
- 5.7 Teamper / JHS 取长补短
- 5.8 聚合排序（D17 默认行为变更：不再自动排序，CHANGELOG 已记）
- 5.9 Jellyfin 查重并入（第四查重源、设置中心重构、快捷键统一管理；粘贴 JSON 导入面板）
- 5.10 MediaTool 已入库数据接入
- 5.11 WebDAV 备份 / 旧库自动一次迁移（per-origin 标记 + 版本护栏 + 三步导入如实标注）

## 6. 数据与存储

> **Phase 0 状态（已被 2026-11-22 修复覆盖，见下）**：存储层曾保持旧实现原样不动。当前实际状态：**标注表主存储在 IndexedDB**（库 `JAV-MultiTag_status` / store `records`，2026-11-22 P14 迁入），localStorage 退化为「尽力而为的快路径镜像」；`VERSION="0.1.0"` < `MIGRATION_MIN_VERSION="1.0.0"` 的破坏性迁移护栏**仍然有效、未放宽**（走的是只读接管通路，见 §5.12b 与 `docs/架构设计.md` §3.1/§3.3）。

**存储层真实形态（data-eng 实测，captain 2026-11-22 转达 —— 排查前必读）**：

| 项 | 事实 |
| --- | --- |
| GM 存储 | 旧脚本 JAV-JHS **完全没有** `GM_setValue` / `GM_getValue`（实测 **0 次**）；`@grant` 只有 `GM_xmlhttpRequest` / `GM_openInTab` / `unsafeWindow` |
| 主持久化 | **localforage** → IndexedDB 库 `JAV-JHS`、store `appData`、**8 个键**；读是**异步**的 |
| 次持久化 | **localStorage**：15 个字面量键 + 若干变量键 |

> **红线**：Phase 0 **禁止**任何数据迁移与存储换实现。新旧存储并存期间两条路都可能被读到，稍有不慎就是对用户数据的破坏。任何「同步读 GM」的假设都不成立——旧行为是异步 localforage。
> **归属**：统一数据源 GM 分片（`jhs_sync_meta` / `jhs_sync_shard_00..3f` / `jhs_sync_codelist` / `jhs_sync_tomb`，落地时前缀按 JAV-MultiTag 调整）与迁移实现均属 **Phase 1（T20）**；新库名 `JAV-MultiTag` 与旧库 `JAV-JHS` 彻底隔离；收尾写操作后 `window.refresh()` 广播失效。不同步 setting / favorite_actresses / highlighted_tags / blacklist / localStorage。

## 7. 网络层

> **Phase 0 状态：本脚本当前无网络层。** 未申请 `GM_xmlhttpRequest`，`@connect` 未声明，源码中无任何 `fetch` / `XMLHttpRequest` / `GM_xmlhttpRequest` 调用。框架层只做 DOM 与常量，不发请求。
> 待 Phase 1/2 落地：封装 / 并发 / 跨域 / 反封禁 / 重试。**已知方案要点**：WebDAV 备份恢复正常；MediaTool `http://127.0.0.1:8000` 可用（用户授权）；fc2cmadb 的 `X-Inertia` 跨域（CORS/XSRF）为实机待验项；`GM_xhr` 并行补丁为既有依赖候选。

## 8. 完整设置项清单

> **Phase 0 状态：本脚本当前无设置项。** 无设置中心、无设置面板、无持久化配置——框架层只有 Z01 的编译期常量（`VERSION` / `MIGRATION_MIN_VERSION` / `LEGACY_STORE_NAME` / `MIGRATION_FLAG_PREFIX` / `LOG_PREFIX` / `LOG_ENABLED`），这些不是用户可调项。

| 设置项 | 类型 | 默认值 | 含义 | 相关代码 |
| --- | --- | --- | --- | --- |
| （Phase 1 落地设置中心后逐项填；不编造） | | | | |

> 章节标题统一用「设置项」；正文叙述中「配置项」为同义词。来源：源码设置中心 + 方案 §12 设置中心重构。

## 9. 代码结构地图

> 定位以函数名 / 选择器为准，行号绑定当前构建版本（v0.1.0 / 896 行）、升级后漂移。

| 行区间 | 区 | 内容 |
| --- | --- | --- |
| L1–L21 | — | `// ==UserScript==` metadata 块 |
| L43–L60 | **Z01** | 元信息与常量：`VERSION` / `MIGRATION_MIN_VERSION` / `LEGACY_STORE_NAME` / `MIGRATION_FLAG_PREFIX` / `LOG_PREFIX` / `LOG_ENABLED` |
| L62–L143 | **Z02** | 适配器契约：`SELECTOR_KEYS` / `PAGE_FLAG_KEYS` / 必填成员表 / `defineAdapter`（L101） |
| L145–L213 | **Z03** | 注册表：`siteRegistry` / `siteOrder` / `activeSiteId`、`registerSiteAdapter`（L160）/ `getSiteAdapter`（L174）/ `getActiveSiteAdapter`（L183）/ `listSiteAdapters`（L210） |
| L215–L282 | **Z04** | 通用工具：`JhsError`（L224）/ `logInfo` / `logError` / `hasJQuery` / `jq` / `currentHref` / `hrefPath` / `domHas` |
| L284–L356 | **Z05** | javdb 适配器：`CLIPBOARD_CAR_NUM_SELECTORS`、`createJavdbAdapter`（L289）、32 插件名单 |
| L358–L437 | **Z06** | javbus 适配器：`createJavbusAdapter`（L364）、24 插件名单、`fc2SearchHref`（L433） |
| L439–L501 | **Z07** | 页面判定：`computePageFlags`（L448）/ `pageFlagsAtBoot` / `exposePageFlagCompat`（L468） |
| L503–L520 | **Z08** | 选择器兼容层：`getSelector`（L513） |
| L522–L608 | **Z09** | 番号唯一入口：`getBoxCarInfo`（L533）/ `getDetailCarNum`（L584）/ `formatWesternCarNum`（L601） |
| L610–L689 | **Z10** | 挂载与渲染入口：`resolveToolBoxMount`（L619）/ `resolveStatusTagMount`（L631）/ `appendStatusTag`（L649）/ `registerAdapterPlugins`（L665） |
| L691–L744 | **Z11** | 迁移护栏：`compareVersion`（L700）/ `isMigrationEnabled`（L717）/ `migrationFlagKey`（L726）/ `migrateLegacyStoreIfAllowed`（L735） |
| L746–L836 | **Z12** | 基线快照与自检：`BASELINE_SELECTOR_SNAPSHOT` / `buildSelectorDiffReport`（L774）/ `selfCheck`（L804） |
| L838–L896 | **Z13** | 启动装配：`bootstrap`（L842）；文件尾 IIFE `start()`（catch 后 logError 并 rethrow） |

> 区插入规则：新增区一律插在 `[Z13]` 之前；Z13 恒为最后启动段；顶层立即执行语句只许出现在 Z13 或文件尾。

## 10. 已知限制与可改进点

> 确定性的限制与可优化点（标注函数名 / 区号；行号漂移）。来源：`docs/技术债与待办.md`、`docs/问题排查.md`、方案根因章。实机待验项（视觉与运行时报错、SPA 站 `X-Inertia` 跨域、PNA 对 `127.0.0.1`、无素材站锚点）见 `notes/文档索引.md`。

- **L01 基线 `JhsError` 未定义**（已修）：基线 `getBoxCarInfo` 走到「番号为空」分支抛的是 `ReferenceError`；本脚本 `Z04`（L224）自带定义。旧脚本仍存此缺陷，不在本目录修。
- **L02 求值时机的耦合**（已规避）：`isListPage` 等为 getter，`bootstrap`（L842）里任何提前 `return` 都会让非目标站的派生布尔变 `undefined`。改动启动顺序必须重跑 `tests/verify_phase0_framework.js`。
- **L03 插件只有名单、没有本体**（Phase 0 已知缺口）：javdb 32 / javbus 24 项只是计数与名字，`registerAdapterPlugins`（L665）找不到构造函数时只统计不注册。
- **L04 35 处 `getSelector` 调用点未迁移**：Phase 0 只提供兼容层（L513），逐处迁移属 Phase 1/2；期间调用点沿用基线写法。
- **L05 适配器契约是强校验的**：加字段必须同时改 `defineAdapter` 的白名单（`SELECTOR_KEYS` / `PAGE_FLAG_KEYS` / 必填成员表），否则报错。这是刻意的——防止契约漂移，但改契约需多人同步知晓。
- **L06 存储层未动**：本脚本当前不读写业务数据；旧脚本的持久化是异步 localforage + localStorage（**0 次 GM 存储**）。任何「同步读旧数据」的设计都不成立。

## 11. 附录

### 11.1 站点选择器表（Phase 0 已核对，与行为基线 0 差异）

| 键 | javdb | javbus |
| --- | --- | --- |
| `boxSelector` | `.movie-list` | `.masonry` |
| `itemSelector` | `.movie-list .item` | `.masonry .item:not(:has(.avatar-box))` |
| `coverImgSelector` | `.cover img` | `.masonry .movie-box .photo-frame img` |
| `requestDomItemSelector` | `.movie-list .item` | `#waterfall .item` |
| `nextPageSelector` | `.pagination-next` | `#next` |

> 上表由 `BASELINE_SELECTOR_SNAPSHOT`（Z12）冻结进源码，`buildSelectorDiffReport()` 可随时自证 0 差异。无素材站点（jav321 / javday / fd2ppv / javranking / fc2db.net）一律标「⚠️ 未验证」，不得编造锚点。

### 11.2 标注挂载点（Phase 0 已核对）

| 站点 | tool-box 挂载 | 状态角标回退链 |
| --- | --- | --- |
| javdb | `.tags` | `.tags`（单条） |
| javbus | `.photo-info`（且跳过 `.avatar-box` 卡片） | `.item-tag` → `.photo-info > span > div` → `.tags`（三条，顺序不可改） |

### 11.3 页面判定口径（Phase 0 已核对）

| 判定 | javdb | javbus |
| --- | --- | --- |
| 详情页 | `href.split("?")[0].includes("/v/")` | `$("#magnet-table").length > 0` |
| 列表页 | `$(".movie-list").length > 0 || href.includes("search_advanced")` | `$(".masonry > div .item").length > 0` |
| FC2 页 | `href.includes("search_advanced?type=3") || href.includes("search_advanced?type=100")` | 同左 |

> 三者均为 getter，读一次算一次；非目标站恒 `false`。

### 11.4 正则与魔法数字

| 项 | 值 | 用途 / 位置 |
| --- | --- | --- |
| 日期文本判定（主） | `/^\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/` | `isDateText()`（Z09，与 `getBoxCarInfo` 同区）；无 `.score` 分支用它从 `dateTagSelector` 文本里区分日期与番号 |
| 日期文本判定（英文月名） | `/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s*\d{4}$/i` | 同上；兼容 `Nov. 20, 2026` / `November 20, 2026` |
| 纯字母番号 | `/^[a-zA-Z\s]+$/` | `formatWesternCarNum`（L601）判欧美番号 |
| 日期抽取 | `/\d{2}(\d{2})-(\d{2})-(\d{2})/` | `formatWesternCarNum` → 拼成 `NAME.YY.MM.DD` |
| 详情页日期后缀剥离 | `/_\d{4}-\d{2}-\d{2}$/` | `getDetailCarNum`（L584）javbus 分支 |
| 迁移版本阈值 | `MIGRATION_MIN_VERSION = "1.0.0"` | Z01；当前 `VERSION="0.1.0"` < 阈值 → 迁移禁用 |
| 迁移标记前缀 | `migrated_from_jhs__` | Z01；per-origin 键 = 前缀 + `<origin>` |
| 旧库名 | `LEGACY_STORE_NAME = "JAV-JHS"` | Z01；对应 IndexedDB 库名 |
| 插件计数 | javdb **32** / javbus **24** | Z05 / Z06；Phase 0 只有名单 |

---

## Phase 1（待收口填写）

> 本节由 T27-prep（t48）预置骨架，正文待 T27 Phase 1 验收时按 AGENTS §7 收口填写；本报告不得声称任何 Phase 1 功能已完成。

### 功能

> 待 T27 填充

### 行为变更

> 待 T27 填充

### 未做项

> 待 T27 填充
