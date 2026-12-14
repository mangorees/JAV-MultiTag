# JAV-MultiTag-V2 功能验证规格书

> **文档性质**：面向测试人员的穷尽式功能验证清单。逐功能、逐按键、逐设置控件列出"怎么操作 → 看到什么算通过"，供测试人员按分类逐条实施、记录问题并提出修改建议。本文只描述"应当表现为什么行为"，不代替真机验证结论。
> **审计基准**：`JAV-MultiTag-V2\src\JAV-MultiTag-V2.user.js`，`@version 1.0.0`，12120 行 / 866520 字节 / sha256 `8149D3C0637EBE2F50DA3A02FE57E2431E7F6F76DF15C0DFACEDA1FCFAA12EC0`（实施方最终一次性修复批次后，见 notes/V1.0.0/017）。**当前被测版本**：12362 行 / 896833 字节 / sha256 `61E4C0EF66713D923E487304D5B073A0A56E311AEA015D4EE2573AA1026E88A8`（含 notes/V2-基地期/024–031 全部修复）；**下文行号仍绑定上述审计基线与 `L1234` 口径，实际验证请用函数名/选择器/控件 id 定位**。对应详解：`JAV-MultiTag-V2 功能与实现详解.md`。事实来源：四路只读源码审计（设置界面 / 按键交互 / 功能逻辑 / 站点适配）逐行核对 + 实施方批次一/二修复；下方具体 L 行号为批次 H 旧基准，升级后按函数名/选择器/id 重新定位。
> **行号约定**：`L1234` = `src/JAV-MultiTag-V2.user.js` 第 1234 行，`L1234–L1250` 含两端，`// ==UserScript==` 为 L1。行号绑定上述审计基准；脚本升级后会整体漂移，**验证时用函数名 / 选择器 / 控件 id 重新定位，不依赖记忆行号**。
> **判定口径**：每条验证项给出「通过标准」。测试时记 `✅通过 / ❌不通过 / ⚠️待确认（需特定环境）` 三态；凡涉及跨域、登录、外部服务、真机浏览器 `window.open` 行为者标 ⚠️，须在具备条件时复验，不得据文档直接宣称通过。

---

## 1. 文档说明与使用方法

### 1.1 这份文档是什么 / 怎么用

- 本文把脚本的全部可观察行为拆成 6 大类：**站点接入（第 3 章）→ 设置界面（第 4 章）→ 按键与鼠标交互（第 5 章）→ 逐功能行为（第 6 章）→ 使用场景（第 7 章）→ 缺陷与限制（第 8 章）**。
- 测试人员按章节顺序实施；每一条都是独立的验证单元，含「怎么验」「通过标准」「关联实现」。
- 与《功能与实现详解》的分工：详解讲"代码是什么、怎么实现"；**本规格书讲"测试人员要看到什么"**，因此大量采用表格与步骤，并单列了源码侧的已知脏点（第 8 章）供重点打击。
- 功能编号沿用详解：`F1–F30` 为 JHS 基地继承功能，`V1–V29` 为 V2 增量，`V25/V27–V29` 对应批次 F/G/H。专题编号 `T1–T11` 为本文对重点功能重新组织的深度验证单元。

### 1.2 验证前准备（务必先完成，否则大量项无法判定）

| 步骤 | 操作 | 通过标准 / 目的 |
|---|---|---|
| P1 安装 | 在 Tampermonkey 装入 `JAV-MultiTag-V2.user.js`（脚本名 `JAV-MultiTag`，版本 `2.0.7`） | 脚本被 TM 识别为新脚本 |
| P2 禁用旧脚本 | 禁用/删除旧的 `JAV-JHS` 脚本 | 页面**不出现两套重复按钮**（新旧并存会重复注入） |
| P3 版本确认 | 打开任一支持站点，看页面底部日志控制台标题横幅 | 显示 `JAV-MultiTag V2.0.7`（旧版显示写死的 `JHS V3.3.6.031`；自 F-7 起横幅读 `GM_info.script.version` 动态渲染，**与实际安装版本一致、可作判据**） |
| P4 能力确认 | 控制台执行 `pluginManager.getBean("SettingPlugin").markDupHasDown` | 返回 `function`（真机能力判据，优先于横幅文字） |
| P5 跨域允许 | 首次请求 `192.168.x` 局域网 EMBY、AVBase、DMM 等外部域名时，TM 会弹跨域确认框 → 点"允许" | `127.0.0.1` 在 `@connect` 白名单内不弹框；通配 `*` 已声明但仍可能需确认 |
| P6 DB 迁移 | 每个站点域名首次打开各一次（迁移标记 `jv_db_migrated_v1` 按域名隔离） | CLog 出现 `DB 迁移（JAV-JHS → JAV-MultiTag）… 写入=… 复核=…`；核对收藏/标记/黑名单计数与迁移前一致 |
| P7 数据备份 | 验证前导出一次数据备份（设置面板"导出数据"） | 得到不含凭据字段的备份 JSON（P0 安全，见 V1） |
| P8 依赖加载 | 确认 9 个 `@require`（jQuery 3.7.1、Tabulator 6.3.1、layui-layer 1.0.9、md5、Toastify、localforage、Viewer.js、qrcodejs、GM-xhr-parallel）加载成功 | 控制台无依赖缺失报错；设置弹层、鉴定表可正常打开 |

### 1.3 判定注意事项

- **默认值零回归原则**：批次 H 所有新增设置项默认值都等于旧版行为；全新用户不配置任何项，行为须与旧版一致。
- **设置生效时机**：面板红字提示「快捷键修改后, 刷新页面生效」；多数设置在保存后经 `saveSetting` → `jvLoadLinkSetting().then(jvRescan)` → `window.refresh()`（L8832–8835）即时或刷新后生效，验证时按各项说明刷新。
- **六态互斥**：一部影片在 `car_list` 中只有一个 `status`；重复设 `filter`/`favorite` 会报错，其余四态可覆盖。
- **站点差异**：javdb / javbus 走原始逻辑（一行未改），六个新站走 `SITE_ADAPTERS`；发行日期仅 sukebei；按人数重排序仅 javdb。

---

## 2. 验证环境基线（元数据 / 存储 / 网络 / 启动）

### 2.1 metadata 头（源码 L1–L84）

| 指令 | 值 | 验证点 |
|---|---|---|
| `@name` / `@namespace` / `@author` | `JAV-MultiTag` | TM 脚本列表显示新名字 |
| `@version` | `2.0.7` | 与横幅一致（横幅动态读该字段） |
| `@description` | 「JAV-MultiTag 收藏、屏蔽、标记已下载…」 | 列表页脚注正确 |
| `@license` / `@icon` | `MIT` / `https://javdb.com/favicon-32x32.png` | — |
| `@run-at` | `document-idle` | DOM 就绪后才注入按钮 |
| `@downloadURL` | `https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.user.js` | V3.6.0 起改指本项目 Release（此前误指 greasyfork 558525 上游） |
| `@updateURL` | `https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.meta.js` | 同上；TM 取 meta 比对 `@version` 后才拉 user.js |
| **`@match`（13 条，L9–21）** | javdb / javbus / `*.javday.app` / javday / jav321(www) / javranking(www) / fd2ppv(www) / fc2db(www) / **sukebei.nyaa.si** | 逐站打开脚本均注入（见第 3 章） |
| `@include`（6 条，L22–27） | `javdb*.com` / `*javbus*` / `*javsee*` / `*seejav*` / `javtrailers.com` / `subtitlecat.com` | 镜像/独立模式站点注入 |
| `@exclude`（6 条，L28–33） | 各站 `/forum/*` 与 `*actresses` | 论坛页/演员列表页不注入 |
| `@require`（9 条，L34–42） | 见 P8 | 依赖齐全 |
| `@connect`（31 条，L43–73） | 含 `xunlei.com`、`115.com`、`jdforrepam.com`、`127.0.0.1`、通配 `*` | 跨域请求可达 |
| `@grant`（7 条，L74–80） | `GM_xmlhttpRequest` / `GM_openInTab` / `unsafeWindow` / `GM_setClipboard` / `GM_setValue` / `GM_getValue` / `GM_addValueChangeListener` | **无** `GM_registerMenuCommand`（见 5.6） |
| **缺失项** | 无 `@homepage`、无 `@supportURL` | 记录为事实，非缺陷判定 |

### 2.2 存储模型（StorageManager，L328–360）

- 9 个键字段：`car_list` / `filter_keyword_title` / `filter_keyword_review` / `code_filter_rule_list` / `setting` / `blacklist` / `blacklist_car_list` / `favorite_actresses` / `highlighted_tags`。
- 主库：`localforage.createInstance({driver:INDEXEDDB, name:"JAV-MultiTag", version:1, storeName:"appData"})`（L341–346）。
- 旧库：`legacyForage` 只读指向 `name:"JAV-JHS"`，迁移后保留不删。
- 写通道：写 `car_list` 自动触发跨站同步广播（见 T6）。
- **验证**：DevTools → Application → IndexedDB → `JAV-MultiTag/appData`，核对 9 张表存在；旧库 `JAV-JHS` 仍在。

### 2.3 网络层（gmHttp，L2038–2066）

- `gmHttp.get(url, params, headers, noRedirect)` → `GM_xmlhttpRequest`，超时 5000ms、重试 3 次；2xx 先尝试 `JSON.parse` 再返回原文；非 2xx 记 `clog.error` 并 reject。
- 唯一裸 `fetch`：标题翻译 `translate-pa.googleapis.com`（L7251）；以图识图 Imgur 上传亦用原生 fetch。
- **验证**：Network 面板核对各功能请求走 `GM_xmlhttpRequest`（不产生页面级 CORS 预检失败）；翻译请求为裸 fetch。

### 2.4 启动时序（L11952–11958，严格顺序）

1. `await jvMigrateDb()`（DB 迁移，先于一切）
2. `pluginManager.processCss()` → 注入 CSS
3. `pluginManager.processPlugins()` → 插件初始化（两阶段，`allSettled` 容错）
4. `jvLoadLinkSetting().then(() => { jvBuildLocalCodeIndex(); jvRescan(); })` → 加载跳转设置 + 本地番号索引 + 渲染可点链接
5. `jvSyncStartup()` → 跨站同步启动
6. `jvComboStart()` → 连击引擎启动

**验证**：控制台按序出现各阶段日志；迁移日志在最前；设置保存后（L8835）会重复第 4 步以即时生效。

---

## 3. 站点接入验证（按站点分类）

### 3.1 站点判定逻辑（L97 / L216–217）

- `isJavDb = href.includes("javdb")`；`isJavBus = href.includes("javbus") || includes("seejav") || includes("bus") || includes("javsee") || ...`。
- `activeAdapter = SITE_ADAPTERS.find(a => a.test(href)) || null`；`isNewSite = !!activeAdapter`。
- **javdb / javbus 无 adapter**（`isNewSite=false`，走原始逻辑）；六个新站走 adapter。
- 新站判定与 `isJavDb/isJavBus` 不互斥。

**验证**：在各类页面控制台检查 `isJavDb`/`isJavBus`/`isNewSite`/`activeAdapter.id` 取值符合预期。

### 3.2 SITE_ADAPTERS 六站逐站验证（L172–215）

> 通用验证项（每站都要做）：① 列表页识别（`isList`）② 详情页识别（`isDetail`）③ 番号提取（`cardCarNum` / `detailCarNum`）④ 六态角标挂在正确宿主（`tagSel`）⑤ 详情页按钮挂点（`detailBtnAnchor`）⑥ 导航栏出现"设置/鉴定记录"入口（`navSelector`）⑦ 可点链接注入正确。

| adapter | 匹配主机 | 列表选择器 / 番号提取 | 详情页锚点 / 角标宿主 | 导航挂点 | 专项验证点 |
|---|---|---|---|---|---|
| `fc2dbNet` | `fc2db.net` | `boxSelector=.grid.gap-4:not([class*='minmax'])`；番号取 `/work/(\d+)` → `FC2-PPV-<n>` | `detailBtnAnchor=h1.text-2xl.font-extrabold`；`tagSel=.mt-1.font-bold` | `#desktop-nav-container` | URL 数字正确转 FC2-PPV 番号 |
| `javday` | `javday` | `boxSelector=.videoGroup, .video-wrapper`；番号从 `.videoBox-info span.title` 提取 | `detailBtnAnchor=h1.video-title`；`tagSel=.videoBox-action` | `.path_bar` | 细节判定靠 `h1.video-title` + `span.jpnum` |
| `jav321` | `jav321` | `boxSelector=div.panel.panel-info`；番号优先卡片文本，回退 img src | `detailBtnAnchor=div.panel-heading h3`；`tagSel=.panel-body` | `.navbar-right` | img src 回退分支可命中 |
| `javranking` | `javranking` | `boxSelector=ol.video-grid`；番号取 `span[data-video-card-code]` | `detailBtnAnchor=h1[lang]`；`tagSel=.video-card__badges` | `.site-header__inner` | 细节判定靠 `p.video-code` |
| `fd2ppv` | `fd2ppv` | `boxSelector=.artist-list, .work-list, .container .grid`；番号取 `/articles/(\d{3,9})` → `FC2-PPV-<n>` | `detailBtnAnchor=h1`；`tagSel=.artist-tags` | `#mainHeader .tools-top` | 3–9 位数字提取边界 |
| `sukebei` | `sukebei` | `boxSelector=.torrent-list tbody`；番号从 `td:nth-child(2) a` 的 title/文本提取 | `detailBtnAnchor=.panel-heading .panel-title`；`tagSel=td:nth-child(2)`；**`coverImgSelector=.jv-sukebei-no-cover`（哨兵，实际无封面图）** | `.navbar-header` | 见 3.3 专项 |

### 3.3 sukebei 专项验证（第 6 站）

| 验证项 | 操作 | 通过标准 | 实现 |
|---|---|---|---|
| 列表识别 | 打开 sukebei 种子列表 | 每行 `tr` 被识别为卡片，番号从标题提取 | `isList` L211 / `cardCarNum` L212 |
| 角标不飘顶 | 给列表影片设状态 | 角标贴在 `td:nth-child(2)` 内、不飘到页面顶部 | `sukebeiStyle`：`td:nth-child(2){position:relative!important}` L236–245 |
| 角标样式克制 | 观察角标 | 行高 1.4、内边距 0 5px、字号 11px，不破坏站点原有字号 | L236–245 |
| **入口按钮垂直居中** | 看导航栏"设置/鉴定记录"按钮 | 按钮垂直中心与 logo / 菜单对齐（cy≈25，不贴顶 cy=14） | `#jv-newsite-entry-box{padding-top/bottom:11px;box-sizing:content-box}` L244 |
| 发行日期 | 开 `enableReleaseDateQuery` | 仅此站出现发行日期查询（见 T8） | gate L7529 `activeAdapter.id==='sukebei'` |
| 无封面换源 | 观察封面换源逻辑 | 不触发（哨兵选择器不命中真实 img） | `coverImgSelector` L209 |

### 3.4 新站入口注入（`jvEnsureNewSiteEntries` L276–297）

- 注入 HTML（幂等，靠 `#jv-newsite-entry-box` 去重）：
  ```
  <div id="jv-newsite-entry-box">
    <a id="jv-newsite-setting-btn" class="jv-newsite-entry-btn">设置</a>
    <a id="jv-newsite-history-btn" class="jv-newsite-entry-btn">鉴定记录</a>
  </div>
  ```
- 挂点：`utils.loopDetector(..., 50, 3000, true)` 等 `navSelector` 出现后 append；若超时找不到锚点 → body 右上角 small 悬浮兜底 `#jv-newsite-entry-fallback`（fixed top:8 right:8，非大面板）。
- 样式（L261–274）：按钮 inline-flex、min-width 62px、height 28px、font-size 12px；设置底色 `#6e685e`、鉴定记录底色 `#b68625`（与旧站一致）；hover 亮度 0.92。
- 点击委托：`#jv-newsite-setting-btn` → `clog.lowZIndex(); openSettingDialog()`（L8251–8255）；`#jv-newsite-history-btn` → `openHistory()`（L5597–5600）。

**验证**：六站导航栏出现两个克制按钮；点设置弹设置面板、点鉴定记录弹历史表；按钮不贴顶/不遮挡站点内容；找不到锚点的边缘站有右上角悬浮兜底。

### 3.5 旧站（javdb / javbus）入口与红线

| 站点 | 设置入口挂点 | 鉴定记录入口 | 验证点 |
|---|---|---|---|
| javdb | `.navbar-end` prepend `.setting-box` + `.miniHistoryBtnBox` 前插 `.mini-setting-box`，`resize` 做大小屏互斥（L8222–8238） | `#miniHistoryBtn` 相关（L5582–5601） | 大小屏切换时设置入口不重复、不消失 |
| javbus | `#waitCheckBtn` parent append `#top-right-box`；详情页 `h3` 前插 `.container-fluid`（L8239–8244） | `#historyBtn` append 到 `#top-right-box`（L5591–5594） | 列表/详情均有设置+鉴定记录入口 |

> **施工/验证红线**：javdb 鉴定记录弹层为历史红线，**不得改动**；验证时只观察不修改。

### 3.6 插件注册集差异（L11854–11933）

| 站点 | 注册插件数 | 说明 |
|---|---|---|
| javdb | 33 个 | 最全 |
| javbus | 24 个 | — |
| 新站（含 sukebei） | 10 个 | ListPage / ListPageButton / Setting / History / AutoPage / FilterTitleKeyword / Blacklist / DetailPage / DetailPageButton / Translate；**无磁力高亮插件**（`highlightMagnetPlugin=null` L5222） |
| javtrailers / subtitlecat | 按 hostname 追加 JavTrailersPlugin / SubTitleCatPlugin | 独立模式 |

**验证**：新站详情页**不**出现磁力质量过滤按钮（无高亮插件）；javtrailers / subtitlecat 有专用逻辑。

---

## 4. 设置界面验证（逐分页 · 逐控件）

> 打开方式：点导航栏"设置"按钮 → layer 弹窗。**七个分页**（第 8 页「💵打赏作者」已于 2026-11-25 按 BRAND-01 移除，见 notes/V1.0.0/024），侧栏顺序：`💾数据备份 → ⚙️基础配置 → 🚫屏蔽配置 → 📋定时任务 → 🌐外部网站 → ⌨️快捷键配置 → 🧹清理缓存`。
> 通用验证：① 每页控件都能打开、值能回填、修改后保存、刷新后保持；② checkbox 开/关写到 `setting` 表的 `YES`/`NO`；③ 数字框受 min/max 约束；④ 保存后跳转设置即时重建链接。
> 说明：`loadForm`（L8318–8433）/ `saveForm`（L8738–8860）均为逐控件硬编码（非全面板遍历），验证时以控件 id 定位。

### 4.1 💾 数据备份（backup-panel）

| 控件 id | label | 类型 | 默认 | loadForm/saveForm | 验证点 |
|---|---|---|---|---|---|
| `webDavUrl` | 服务地址 | text | `""` | L8383 / L8804 | 填入地址保存后保持；备份到该地址 |
| `webDavUsername` | 用户名 | text | `""` | L8384 / L8805 | — |
| `webDavPassword` | 密码 | **password**（旧版缺 `type=password` 明文可见，2026-11-25 已修，见 notes/V1.0.0/016；复测应确认掩码） | `""` | L8385 / L8806 | 输入显示为掩码（不可见明文）；确认导出时该字段被剔除（V1） |
| `webDavUrl2` | 服务地址 2 | text | `""` | L8386 / L8807 | 第二套备份槽位独立 |
| `webDavUsername2` | 用户名 2 | text | `""` | L8387 / L8808 | — |
| `webDavPassword2` | 密码 2 | **password** | `""` | L8388 / L8809 | 与第一套不同（第一套明文） |

**点击型按钮（非设置控件）**：`importBtn` 导入数据、`exportBtn` 导出数据、`markDupHasDownBtn` 命中项批量标已下载（L8694）、`webdavBackupListBtn`/`webdavBackupBtn` 第一套备份、`webdavBackupListBtn2`/`webdavBackupBtn2` 第二套备份、`cleanJhsDataBtn` 清空所有数据。

> ✅ **已修（2026-11-25，见 notes/V2-基地期/016/017）**：`refresh_token` 白名单与 loadForm/saveForm 引用全部删除，全源码 0 次匹配，保存不再写入 `undefined`。复测时只需确认导出备份与 `setting` 表中均无该无效键。

### 4.2 ⚙️ 基础配置（base-panel）

**EMBY 查重区（7 项，批次 B/F）**

| 控件 id | label | 类型 | 默认 | 验证点 |
|---|---|---|---|---|
| `embyEnable` | 启用 EMBY 查重 | checkbox | 关 | data-tip 文案正确；开后按番号查重 |
| `embyServerUrl` | EMBY 服务器地址 | text | `http://127.0.0.1:8096` | **存储键为 `serverUrl`**（非 embyServerUrl，见 8.3） |
| `embyApiKey` | EMBY API 密钥 | password | `""` | **存储键为 `apiKey`**；密钥运行时填不落盘到源码 |
| `embyApiPath` | EMBY API 路径 | select | `""`（显示"/emby/Items（默认）"） | 选项 `""`→`/emby/Items`、`/Items`→`/Items`；**默认存储值为空串**（文档曾误记 `/emby/Items`） |
| `enableEmbyHighlight` | 高亮查重命中卡片 | checkbox | 关 | 开后列表命中描边 |
| `emphasisOutlineStyle` | 描边样式 | text | `2px solid red` | 改为 `2px solid lime` 后描边变色 |
| `reverseEmphasis` | 反转高亮 | checkbox | 关 | 开后高亮未命中卡片 |

> **2026-11-25 DISP-01 补充验证（EMBY 命中显示，用户拍板方案B）**：`embyEnable=YES` 且 EMBY 内有该番号时——①番号链接颜色应为 `jvLinkEmbyColor`（默认 `#05b010` 绿），而非默认蓝/已访问灰；②链接右侧应出现绿色 Emby 菱形 `svg.jv-svg` 图标；③**点图标**进 Emby 播放页（`{serverUrl}/web/index.html#!/item?id=…&serverId=…`），Ctrl+点击新标签；④点番号本体仍走主站跳转且**颜色不被已访问色覆盖**；⑤未命中番号无图标、颜色不变；⑥翻页/重扫后新卡片同样生效。已知限制：`jvRefreshLocalIcons()` 不主动补图标（需下轮重扫/翻页），改 EMBY 地址后需刷新页面。

**基础显示与行为区**

| 控件 id | label | 类型 | 默认 | 选项/范围 | 验证点 |
|---|---|---|---|---|---|
| `tagPosition` | 已鉴定标签展示位置 | select | `rightTop` | rightTop 右上 / leftTop 左上 | 角标位置随设置变化 |
| `movieShowType` | 已鉴定内容处理方式 | select | `hide` | hide 隐藏 / visibility 透明 | 已鉴定卡片隐藏或变透明 |
| `enableSaveActressCarInfo` | 鉴定补录演员信息 | checkbox | 关 | — | data-tip 说明会慢约 1 秒；开后补录演员名 |
| `showWaitCheckBtn` | 按钮-打开待鉴定 | checkbox | **开** | — | 关后 `#waitCheckBtn` 隐藏（L8785） |
| `showWaitDownBtn` | 按钮-打开已收藏 | checkbox | **开** | — | 关后 `#waitDownBtn` 隐藏（L8787） |
| `waitCheckCount` | 打开待鉴定/已收藏窗口数 | number | `5` | 1–20 | 批量打开数量受控 |
| `randomOpenWaitDown` | 随机打开已收藏 | checkbox | 关 | — | — |
| `enableScreenSvg` | 长缩略图（封面快捷按钮） | checkbox | **开** | — | 封面快捷按钮显示/隐藏 |
| `enableVideoSvg` | 预览视频 | checkbox | **开** | — | — |
| `enableHandleSvg` | 鉴定按钮 | checkbox | **开** | — | — |
| `enableSiteSvg` | 第三方跳转 | checkbox | **开** | — | — |
| `enableCopySvg` | 复制按钮 | checkbox | **开** | — | — |
| `videoQuality` | 预览视频默认画质 | select（动态） | 无兜底 | mmb 432p / mhb 576p / hmb 720p / hhb 1080p / hhbs 1080p60 / 4k 2160p / 4ks 2160p60 | 各档可选、播放用对应画质 |
| `reviewCount` | 评论区条数 | select | `20` | 10/20/30/40/50 | 评论加载条数变化 |
| `enableFavoriteActresses` | 高亮已收藏演员 | checkbox | **开** | — | 仅 javdb 显示（div class `do-hide` 控制）；详情页收藏演员边框高亮 |
| `highlightedTagNumber` | 高亮标签/边框宽度 | number | `1` | 0–20 | 与 `highlightedTagColor` 同一 setting-item 双控件 |
| `highlightedTagColor` | 高亮标签颜色 | color | `#ce2222` | — | 标签边框颜色变化 |
| `httpTimeout` | 请求超时时间(毫秒) | number | `5000` | 1000–10000 | gmHttp 超时随之变化 |
| `httpRetryCount` | 请求失败重试次数 | number | `3` | 0–10 | 失败重试次数变化 |
| `enableClog` | 启用控制台日志 | **select**（非 checkbox，见 8.3） | `YES` | no 禁用 / yes 开启 | 日志面板显隐随设置（L8802） |
| `clogMsgCount` | 日志最大行数 | number | `2000` | 100–3000 | 日志超过该值截断 |

### 4.3 🚫 屏蔽配置（filter-panel）

| 控件 | label | 类型 | 默认 | 验证点 |
|---|---|---|---|---|
| `enableTitleSelectFilter` | 启用划词屏蔽 | checkbox | **开** | 详情页选中标题/评论文字右键可加入屏蔽词 |
| `#reviewKeywordContainer .keyword-input` | 评论区屏蔽词 | text + 添加按钮 + tag-box | 从 `getReviewFilterKeywordList()` 回填 | 添加/删除屏蔽词后写 `filter_keyword_review` |
| `#filterKeywordContainer .keyword-input` | 视频标题屏蔽词 | text + 添加按钮 + tag-box | 从 `getTitleFilterKeyword()` 回填 | 写 `filter_keyword_title`；标题含词或番号前缀命中 |
| `#codeRuleContainer .keyword-input` | 番号规则屏蔽 | text + 添加按钮 + tag-box | 从 `getCodeFilterRules()` 回填 | 写 `code_filter_rule_list`；命中显示 ⛔ 角标（默认隐藏，需开 `showCodeRuleItem`） |
| `coverFallbackChain` | 封面换源链 | textarea（rows=3） | `""` | 用 `${code}` 占位；留空不换源（见 T5） |

> 三个标签容器**不走 settingObj 主循环**，各自 `save*` 方法写入（L8836–8853）。

### 4.4 📋 定时任务（task-panel）

| 控件 id | label | 类型 | 默认 | 选项/范围 | 验证点 |
|---|---|---|---|---|---|
| `checkConcurrencyCount` | 请求并发数量 | number | `2` | 2–5 | 并发请求数受控（同时被 EMBY/发行日期复用） |
| `checkRequestSleep` | 请求间隔时间(毫秒) | number | `100` | 0–3000 | — |
| `enableCheckBlacklist` | 自动检测屏蔽黑名单演员-开关 | select | `YES` | no/yes | data-tip"变更后刷新页面生效" |
| `checkBlacklist_intervalTime` | 黑名单检测间隔 | select | `12` | 2/3/6/12/24 小时 | — |
| `checkBlacklist_ruleTime` | 黑名单检测规则 | select | `8760` | 0 全部 / 8760 停更1年 / 17520 2年 / 26280 3年 | — |
| `enableCheckFavoriteActress` | 自动同步收藏演员-开关 | select | `YES` | no/yes | 仅 javdb 显示（`do-hide`） |
| `checkFavoriteActress_IntervalTime` | 收藏演员同步间隔 | select | `24` | 12/24 小时 | — |
| `enableCheckNewVideo` | 自动检测收藏演员新作品-开关 | select | `YES` | no/yes | 仅 javdb 显示 |
| `checkNewVideo_intervalTime` | 新作品检测间隔 | select | `12` | 2/3/6/12/24 小时 | — |
| `checkNewVideo_ruleTime` | 新作品检测规则 | select | `8760` | 同黑名单规则 | — |

> 本页所有 select 直接 `.val()` 写入（无 `YES/NO` 转换）；任务实际每 5 分钟一轮（`setTimeout 3e5`）。

### 4.5 🌐 外部网站（domain-panel）

> **2026-11-25 增补（设置位置语义整改，见 notes/V1.0.0/028）**：本页原有 **32 项平铺**、无任何分组提示，其中 11 项与「域名」毫无语义关系（重排序 6 + 发行日期 2 + 本地番号 3），导致用户「看不出这页在讲什么」「位置错误」。现按 **方案②** 插入 4 个分组标题（纯视觉，**不移动任何控件、不改任何 setting key、不改 loadForm/saveForm**）：
>
> | 分组标题 | 覆盖控件 | 项数 |
> |---|---|---|
> | 🌐 站点域名（留空=用脚本内置默认） | missAvUrl / jableUrl / avgleUrl / javTrailersUrl / av123Url / javDbUrl / javBusUrl / supJavUrl | 8 |
> | 🔗 番号跳转与配色 | jvLinkOpenSite / jvLinkSecondarySite / jvLinkFc2Site / jvLinkColor / jvLinkVisitedColor / jvLinkExistColor / jvMagnetColor / jvLinkEmbyColor | 8 |
> | 🔢 重排序与发行日期 | resortMaxPages / resortDisplayCount / resortStartPage / resortBatchSize / resortPeoplePattern / resortPageParam / enableReleaseDateQuery / enableReleaseCache | 8 |
> | （无标题，紧随上一组）行为参数 | openLinkInSameTab / selfModKey / secondaryModKey / fc2CodePattern / comboIntervalMs | 5 |
> | 🏠 本地番号清单（原 Jellyfin 的本地番号查重） | localCodeEnable / forceShowLocalBtn / localCodeList | 3 |
>
> **验证点**：①本页顶部可见 4 个蓝底分组标题，标题不遮挡控件；②各组下控件归属与上表一致（8/8/8/5/3）；③面板 `panel.scrollWidth <= panel.clientWidth`（无横向溢出）；④⌨️ 快捷键页的「功能 → 键位」对照表行数不因标题变化（标题不带 `.setting-item` class，不进该表）。

**第三方站点域名（8 项，text，保存去尾斜杠）**：`missAvUrl` MissAv / `jableUrl` Jable / `avgleUrl` Avgle / `javTrailersUrl` JavTrailer / `av123Url` 123Av / `javDbUrl` JavDb / `javBusUrl` JavBus / `supJavUrl` SupJav。值由 `otherSitePlugin.get*Url()` 回填。验证：改域名后第三方站源检测指向新地址。

**§S 番号跳转配置（3 模板 + 3 颜色）**

| 控件 id | label | 默认 | 验证点 |
|---|---|---|---|
| `jvLinkOpenSite` | 主站跳转模板 | `https://www.javbus.com/${code}` | 改模板后点链接打开新地址；`${code}` 必须保留 |
| `jvLinkSecondarySite` | 次站跳转模板(Shift) | `https://javdb.com/search?q=${code}` | Shift+点打开次站 |
| `jvLinkFc2Site` | FC2 跳转模板 | `https://sukebei.nyaa.si/user/offkab?q=${code}` | FC2 番号走此站 |
| `jvLinkColor` | 链接颜色 | `#236ED0FF` | 未点链接颜色 |
| `jvLinkVisitedColor` | 已访问颜色 | `#424F5FFF` | 点过链接颜色 |
| `jvLinkExistColor` | 存在颜色 | `#2A7B5FFF` | 查重命中/本地清单命中颜色 |
| `jvLinkEmbyColor` | EMBY 命中颜色（2026-11-25 DISP-01 新增） | `#05b010` | 改为绿色以外的颜色后，EMBY 已入库番号链接随之变色；命中链接右侧同时出现可点绿色 Emby 图标 |

**批次 F 新增（7 项）**

| 控件 id | label | 类型 | 默认/范围 | 验证点 |
|---|---|---|---|---|
| `jvMagnetColor` | 磁力链接颜色 | color | `#0369a1` | 评论/详情磁力、ed2k、MagnetHub 文字变色 |
| `resortMaxPages` | 重排序抓取页数 | number | `9`（2–20） | B 键合并页数上限 |
| `resortDisplayCount` | 重排序显示条数 | number | `100`（1–500） | 排序后保留条数 |
| `resortStartPage` | 重排序起始页 | number | `2`（1–20） | 并发抓取起始页 |
| `resortBatchSize` | 重排序并发批大小 | number | `3`（1–20） | 每批页数 |
| `resortPeoplePattern` | 人数正则 | text | `""`（placeholder `由\s*(\d+)\s*人`） | 留空用默认；改后按新正则提取人数 |
| `resortPageParam` | 页码参数名 | text | `page` | 改后 URL 页码参数随之变化 |

**§8 / 批次 F·G·H 新增（11 项）**

| 控件 id | label | 类型 | 默认 | 验证点 |
|---|---|---|---|---|
| `enableReleaseDateQuery` | 发行日期查询(AVBase) | checkbox | 关 | 仅 sukebei 生效 |
| `enableReleaseCache` | 发行日期缓存 | checkbox | **开**（仅显式 NO 关闭） | 关后每次实时查 AVBase |
| `openLinkInSameTab` | 番号跳转复用同名标签 | checkbox | **开** | 同域番号复用同一标签（⚠️真机确认） |
| `selfModKey` | 当前页修饰键 | select | `ctrl` | 选项 ctrl(含 Meta)/shift/alt/meta；改后修饰键行为变化 |
| `secondaryModKey` | 次站修饰键 | select | `shift` | 同上 |
| `fc2CodePattern` | FC2 番号正则 | text | `""`（placeholder `^fc2[-_]?ppv\|^fc2-`） | 留空用默认；改后 FC2 判定变化 |
| `comboIntervalMs` | 连击识别窗口(ms) | number | `500`（批次二 NEW-04 起实际下限钳制 100ms，拒收 <100 的窗口） | 设 100 后快速连击有效、慢于 100ms 无效；设 50 也按 100ms 处理 |
| `localCodeEnable` | 本地番号清单查重 | checkbox | 关 | 开后命中清单显示 L 标记 |
| `forceShowLocalBtn` | 有其他标记时仍显示 L | checkbox | 关 | 开后已有六态的番号也显示 L |
| `localCodeList` | 本地番号清单 | textarea | `""` | 逗号/分号/空白/换行分隔，保存拆为数组存 |

> ✅ **历史脏点已修**：`enableReleaseCache` 的 `<input>` 后曾缺 `</div></div>` 闭合（2026-11-25 前），导致其后 5 个控件被嵌套进其 `.form-content`；**现源码已补全**。反向验证：本页 32 个控件 DOM 包裹深度应全部一致（无控件被多套一层），真机 `nestedSettingItems` 应为 0。详见 8.2。

### 4.6 ⌨️ 快捷键配置（hotkey-panel）

- 顶部红字提示「快捷键修改后, 刷新页面生效」；其下 `div.jv-hotkey-map-box` 动态渲染「功能 → 键位」对照表（E 批次 `renderHotkeyMap` L8436–8450）。
- **对照表验证**：打开设置时显示当前所有键位；录入新键后保存，表立即刷新；连击 `ee`/`oo` 改键后表自动反映（动态读 DOM，非写死）。

**单键热键 input（18 个，全带 id，通用回填 L8421–8429 / 写入 L8827–8829）**

| 分组 | 控件 id | 默认 |
|---|---|---|
| 六态/操作 | `filterHotKey` | `a` |
| | `favoriteHotKey` | `s` |
| | `hasDownHotKey` | `""` |
| | `hasWatchHotKey` | `""` |
| | `noResHotKey` | `""`（E 批次补） |
| | `waitDownHotKey` | `""`（E 批次补） |
| | `speedVideoHotKey` | `z` |
| | `foldCategoryHotKey` | `""` |
| | `clogHotKey` | `""` |
| 显示开关（9 个） | `showFilterItemHotKey` / `showFilterActorItemHotKey` / `showFilterKeywordItemHotKey` / `showFavoriteItemHotKey` / `showHasDownItemHotKey` / `showHasWatchItemHotKey` / `showNoResourceItemHotKey` / `showWaitDownItemHotKey` / `showAllItemHotKey` | 全部 `""` |

**连击热键 input（6 个，无 id，class=`jv-combo-input`，靠 `data-combo-key`/`data-default-combo`）**

| data-combo-key | 默认值 | 动作 | label |
|---|---|---|---|
| `comboRescanHotKey` | `ss` | 重扫/恢复DOM | 🔄 重扫/恢复DOM |
| `comboCopyCodeHotKey` | `ww` | 复制番号 | 📋 复制番号 |
| `comboRenderLinksHotKey` | `ee` | 渲染可点链接（点击才跳） | 🔗 渲染可点链接(点击才跳) |
| `comboOpenSiteHotKey` | `oo` | 直接打开主站 | 🌐 直接打开主站 |
| `comboCopyMagnetHotKey` | `aa` | 复制磁力 | 🧲 复制磁力 |
| `comboCopyEd2kHotKey` | `qq` | 复制 Ed2k | 🔗 复制 Ed2k |

> 连击 input **不参与 loadForm 通用回填**，由 `jvComboStart()`（L2222–2238）启动时按 `cfg[k]||def.d` 填值；保存 L8831 统一转小写。录入框支持 Backspace 退格、Esc/Delete 清空、最多 12 字符、拒绝中文。

**开关**：`enableImageHotKey`（对视频列表页启用快捷键，checkbox，默认关）——列表页状态热键的总门禁。

> 录入校验验证：输入中文或 `Shift+字母` 会被清空并提示「非法输入」；重复键位会触发冲突检测 `isDuplicateHotkey`（L8475）。

### 4.7 🧹 清理缓存（第 8 页「💵 打赏作者」已于 2026-11-25 按 BRAND-01 整块移除，见 notes/V1.0.0/024）

- **清理缓存**：5 项缓存各有「清理」「查看」按钮，标题「以下操作, 不会对核心数据造成影响」：`jhs_dmm_video` 预览视频、`jhs_other_site` 第三方站点、`jhs_screenShot` 缩略图、`jhs_translate` 标题翻译、`jhs_actress_info` 演员信息。（原第 6 项 `jhs_score_info` Top250/热播评分已于 2.9.15 随评分链删除，127 N-2。）验证：点"查看"显示内容、点"清理"后缓存键消失、核心数据( car_list 等 )不受影响。
- **打赏作者页（已移除，改为反向验证）**：修复后设置侧栏应只剩 7 项，**不应存在**「💵 打赏作者」入口；全文不应出现 TRC20-USDT 地址、imgur 二维码或煽动文案。底部 `saveBtn`「保存设置」为全局保存按钮（L8707，行号随 12221 行版本漂移）。

### 4.8 设置项专项验证（跨页）

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 保存生效链 | 改任一跳转模板 → 保存 | 链接立即按新模板重建（L8835 jvLoadLinkSetting+jvRescan） |
| 回填正确性 | 保存 → 关闭 → 重开设置 | 所有控件值保持，checkbox 开/关状态一致 |
| 数字边界 | 给 `resortMaxPages` 填 999 | 被 min/max 约束到 ≤20 |
| 颜色输入 | 给 `jvLinkColor` 填 8 位色 `#236ED0FF` | 回填显示前 7 位 `#236ED0`（L8332 slice(0,7)）；背景按 `1F` 透明度（V8） |
| 全局保存 | 点底部 `saveBtn` | 所有分页修改一次性落库 |

---

## 5. 按键与鼠标交互验证

### 5.1 快捷键基础设施（`_HotkeyManager` L3883–3947）

- 格式：`a`/`Ctrl+a`/`Shift+...` 等，单字符或 ctrl/shift/alt 组合（L3912）；Mac 下 Ctrl 用 Meta。
- 全局 `document` keydown/keyup 监听（L3941–3947）；输入框/文本域/可编辑区聚焦时不触发（L5509、L7771）。
- 录入校验：禁中文、禁 `Shift+字母` 误触（L8424）；`parseHotkey` 把 `Space/Control/Meta/Arrow*` 规范化（L8456）；重复检测 `isDuplicateHotkey`（L8475）。

**验证**：录入快捷键时中文被拒；同一键被两个功能占用时提示冲突；输入框内按键不触发功能。

### 5.2 单键热键逐项（默认值 + 触发 + 生效页面）

| 设置键 | 默认 | 触发动作 | 生效页面 | 验证操作 → 通过标准 |
|---|---|---|---|---|
| `filterHotKey` | `a` | 详情页 `filterOne`（连按两次跳过确认）；列表页对悬停封面标 Status_FILTER | 详情+列表 | 详情页按 a 弹确认→确认后番号变 filter；连按两次 a 无确认直接屏蔽；列表页鼠标悬停封面按 a → 该卡变 filter |
| `favoriteHotKey` | `s` | `favoriteOne` / 列表标 favorite | 详情+列表 | 按 s 番号变 ⭐ 收藏，弹层关闭，列表同步 |
| `hasDownHotKey` | `""` | `hasDownOne` / 列表标 hasDown | 详情+列表 | 录入如 `d` 后按 d → 📥️ 已下载 |
| `hasWatchHotKey` | `""` | `hasWatchOne` | 详情+列表 | 录入后按 → 🎬 已观看 |
| `noResHotKey` | `""` | `noResOne`（详情，E 批次补控件） | 仅详情 | 录入后按 → 🔎 暂无资源，关页 |
| `waitDownHotKey` | `""` | `waitDownOne`（详情，E 批次补控件） | 仅详情 | 录入后按 → ⏳ 待下载，关页 |
| `speedVideoHotKey` | `z` | `speedVideo()`：预览视频 +5s / iframe | 详情（+javtrailers） | 按 z 预览视频前进 5 秒；javtrailers 子页快进 |
| `foldCategoryHotKey` | `""` | 点击 `#foldCategoryBtn` 折叠分类 | 列表（需 `enableImageHotKey=YES`） | 录入后按 → 分类筛选区折叠/展开 |
| `clogHotKey` | `""` | `clog.toggleExpandCollapsed()` | 列表（需 `enableImageHotKey=YES`） | 录入后按 → 日志面板展开/收起 |
| `showXxxItemHotKey`（9 个） | `""` | 翻转对应 `showXxxItem` 并刷新 | 全局（**不受 enableImageHotKey 门禁**） | 录入后按 → 对应状态卡片显示/隐藏切换 |
| `enableImageHotKey` | 关 | 非按键，列表页状态热键总门禁 | 列表 | 关后 a/s/已下载/已观看 在列表页悬停封面无效；开后生效 |

> 列表页状态热键要求「焦点不在输入框 **且** 鼠标悬停在封面图上」，操作对象是悬停卡片（L7766–7777）。验证时必须把鼠标停在封面上再按键。

### 5.3 连击键（6 键，批次 H 后）

**引擎**：裸 `keypress` 全局监听（原基准 L2207），按字符累积序列、窗口内后缀匹配（最长优先）、命中清空；`jvIsTypingTarget` 屏蔽输入框；窗口 `comboIntervalMs` 默认 500ms（原基准 L2226–2227，非法回落 500；**批次二 NEW-04 起合法值下限钳制 100ms**，避免 50ms 窗口漏触 100ms 间隔连击）。

| 连击 | data-combo-key | 动作函数行为 | 验证操作 → 通过标准 |
|---|---|---|---|
| `ss` | `comboRescanHotKey` | `rescan` → 调 `jvRescan()` 重扫注入链接 | 页面动态加载新卡片后连击 ss → 新卡片出现可点链接 |
| `ww` | `comboCopyCodeHotKey` | `copyCode` → 复制首个 `.jv-link[data-jv-code]` 番号 | 连击 ww → 提示"已复制番号: XXX"，剪贴板正确 |
| `ee` | `comboRenderLinksHotKey` | `renderLinks` → 调 `jvRescan()` + 提示"已渲染可点链接，点击番号即可跳转"，**不直接跳页** | 连击 ee → 只出现链接、不打开新标签（批次 H 核心） |
| `oo` | `comboOpenSiteHotKey` | `openSite` → `jvOpen(c,cfg,'main')` 直接打开主站 | 连击 oo → 直接打开主站标签（批次 H 核心） |
| `aa` | `comboCopyMagnetHotKey` | `copyMagnet` → 复制首个 `a[href^="magnet:"]` | 详情页连击 aa → 复制磁力链接 |
| `qq` | `comboCopyEd2kHotKey` | `copyEd2k` → 复制首个 `a[href^="ed2k://"]` | 详情页连击 qq → 复制 Ed2k 链接 |

**验证要点**：
- 无目标时（如无磁力链接）连击 aa → 提示"当前页未找到磁力链接"，不报错。
- 连击窗口改 100ms 后：快速连击有效、慢于 100ms（>窗口）不触发。
- 在输入框内连击不触发。
- `ee` 与 `oo` 已在 E 批次动态对照表中正确标注（改键后表自动反映）。

### 5.4 番号链接鼠标交互（`.jv-link`）

**点击分支优先级（L1613–1641）**：`selfModKey`（默认 ctrl，含 meta）→ 当前页 `_self`；`secondaryModKey`（默认 shift）→ 次站；匹配 `fc2CodePattern` → FC2 站；其余 → 主站。

| 操作 | 站点/mode | target | 验证操作 → 通过标准 |
|---|---|---|---|
| 普通左键点 | 主站 `openSite`（默认 `https://www.javbus.com/${code}`） | 同名标签（origin 复用，见 5.5） | 点链接 → 打开主站该番号页 |
| Ctrl+点（或 Meta） | 当前页 `self` | `_self` | 当前页跳转到主站 |
| Shift+点 | 次站 `secondarySite`（默认 `javdb.com/search?q=`） | 同名标签 | 打开次站搜索页 |
| FC2 番号点 | FC2 站 `fc2Site`（默认 sukebei） | 同名标签 | FC2 番号直接走 sukebei |
| 右键点 | 复制番号 | — | 复制 code 到剪贴板 + 提示"已复制番号: XXX" |
| 点过色 | `sessionStorage.javmt_link_visited` | — | 点过的链接变 `#424F5FFF` |

- 链接 title（L1512）：「左键主站 / Shift 次站 / Ctrl 当前页 / 右键复制番号」。
- **修饰键可配置验证**：把 `selfModKey` 改为 `alt` → Alt+点走当前页、Ctrl+点不再走当前页；`secondaryModKey` 改为 `meta` 同理。

### 5.5 同名标签打开（批次 H，⚠️真机确认）

- `openLinkInSameTab`（默认**开**）：`jvOpenTarget(url,cfg)`（L1473）在开启时 `return new URL(url).origin` 作为 `window.open` 第二参 → 同一 origin 的番号共用一个标签依次替换；关闭 → `_blank` 每次新标签。
- **按 origin 复用，非按番号**：同站点所有番号共用一个标签。
- Ctrl（selfModKey）强制当前页，**绕过复用**。

**验证**：
1. 默认开：依次点同域两个番号 → 复用同一标签（第二个替换第一个），不产生两个标签。⚠️浏览器 `window.open(url, origin)` 行为依 TM/浏览器实现，须真机确认。
2. 关闭 `openLinkInSameTab`：每次点都新开标签。
3. Ctrl+点：当前页跳转，不新开标签。

### 5.6 其他鼠标/右键交互

| 交互 | 目标 | 行为 | 验证点 |
|---|---|---|---|
| 详情页快进按钮右键 | `#speed-btn` | 屏蔽该番号（`filterOne`） | 右键 → 番号变 filter |
| 列表页卡片图右键 | 卡片 `.item` | 询问屏蔽番号并保存 filter | 右键 → 确认框 → 屏蔽 |
| 选中标题/评论文字右键 | 标题/评论 | 加入屏蔽词（需 `enableTitleSelectFilter=YES`） | 选中文字右键 → 词入屏蔽表 |
| 以图识图 | 封面/按钮 | Google Lens / Yandex（Imgur 上传 data: 图） | 打开识图结果页 |

### 5.7 GM 菜单入口（确认不存在）

- 全文件**无** `GM_registerMenuCommand` 授权，设置入口完全依赖页面内 layer 弹窗。验证：TM 图标菜单中**没有**脚本自定义菜单项。

---

## 6. 逐功能行为验证

### 6.0 功能对照总表（编号 → 验证章节）

| 编号段 | 范围 | 验证位置 |
|---|---|---|
| T1–T11 | 重点专题（六态/数据模型/屏蔽/磁力/封面/同步/EMBY/发行日期/DB迁移/L标记/EE同名标签） | 本章 6.1–6.11 **深度验证** |
| F1–F30 | JHS 基地继承功能 | 本章 6.12 逐功能验证表 |
| V1–V29 | V2 增量功能 | 本章 6.13 逐功能验证表（多数引用专题） |

> 功能编号与《功能与实现详解》第 4 章总览表一一对应。

### 6.1 T1 六态标记体系与优先级链

- **做什么**：每部影片恰好一个 `status`（`filter`/`noRes`/`hasDown`/`hasWatch`/`favorite`/`waitDown`，空=待鉴定）；列表角标 + 链接图标两条视觉通道。
- **优先级链（L7560–7573）**：`isFiltered > isNoRes > isHasDown > isHasWatch > isFavorite > isWaitDown > isCodeRule > isFilterKeyword > isFilterActorMale > isFilterActorFemale`。同时命中多种屏蔽只显示最高优先级角标、只计一次数。
- **角标样式（TAG_STYLES L7261–7339，11 项）**：🚫已屏蔽 #de3333 / ⛔规则屏蔽 #8e44ad / ⭐已收藏 #25b1dc / 📥️已下载 #7bc73b / 🎬已观看 #d7a80c / ❌关键词 #de3333 / ♂️男演员 #b22222 / ♀️女演员 #cd5c5c / 🔎暂无资源 #7f7f7f / ⏳待下载 #e8ab39 / 待鉴定（空色空字，不显示但计数）。
- **写入规则（L369–441）**：`filter`/`favorite` 重复设 → 报错 `show.error("番号已在…列表中")` 并 throw；其余四态幂等覆盖。`url` 必填，相对路径自动补 `origin`；`carNum` 空报错。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 状态互斥 | 同一影片依次设 filter→hasDown→noRes | 角标 🚫→📥️→🔎，car_list 该条始终仅一条、status 同步变化 |
| 重复屏蔽 | 对已 filter 影片再点屏蔽 | 弹出"番号已在屏蔽列表中"错误 |
| 覆盖幂等 | 对已 hasDown 影片设 waitDown | 无报错，status 覆盖为 waitDown，角标变 ⏳ |
| 优先级 | 令影片同时命中单番号屏蔽 + 关键词屏蔽 | 只显示 🚫（filter），统计只计 filter 项 |
| 搜索页 | 在 `/search?q` 页设状态 | 只打角标不隐藏（L7537 `if(!isSearchPage)`） |
| 角标/图标一致 | 观察卡片 `.status-tag` 与链接 `.jv-state-icon` | 二者源自同一状态、颜色图标一致 |
| 演员卡跳过 | javbus 演员卡（`.avatar-box`） | 不打状态角标（L7533） |

### 6.2 T2 car_list 数据模型

- 数组结构（非 Map），主键 `carNum` 比较时小写化；字段 `carNum/url/names/status/publishTime/starId?/createDate/updateDate`。
- 入口：`getCarList`(L361) / `getCar`(L366) / `saveCar`(L442) / `saveCarList`(L502) / `removeCar`(L535) / `batchRemoveCars`(L544) / `updateCarInfo`(L448)。
- `saveCarList(records)`：空数组报错；逐条写入，任一 throw 中断整批；最后一次性写入 → 一次跨站广播。
- 联动：`removeNewVideoList()`(L515) 标记影片时从 `favorite_actresses[].newVideoList` 移除番号。

**验证**：DevTools 查 `JAV-MultiTag/appData/car_list`，字段完整；`ABC-123` 与 `abc-123` 视为同一条；批量写入中途含一条重复 filter → 后续条目不写入（中断特性，记录为行为）。

### 6.3 T3 blacklist 屏蔽体系（6 类）

| 类别 | 存储 | 判定/行为 | 验证点 |
|---|---|---|---|
| 单番号 | `car_list.status=filter` | — | 见 T1 |
| 演员屏蔽（男/女） | `blacklist` + `blacklist_car_list` | 虚拟演员；每页 500ms 节流 | 屏蔽演员后其影片隐藏、两表写入 |
| 标签屏蔽 | `blacklist`（`no-<tag>`） | 同演员 | 标签影片隐藏 |
| 标题词 | `filter_keyword_title` | `title.includes(kw) \|\| carNum.startsWith(kw)`（L7536） | 标题含词/番号前缀的卡片隐藏 |
| 评论词 | `filter_keyword_review` | — | 评论含词卡片隐藏 |
| 高亮标签 | `highlighted_tags` | 正向高亮不隐藏 | 悬浮标签出现高亮按钮、点击后红框 |
| 番号规则（V3） | `code_filter_rule_list` | `isCodeRuleBlocked`（L7345），新版去空格转大写 | 命中显示 ⛔ 角标（需开 `showCodeRuleItem`） |

- **救回逻辑（L7538）**：`showFilterItem===NO && isFiltered && 无其他五态` 才隐藏；即"收藏+屏蔽"时收藏救回（优先级 收藏>下载>观看>屏蔽）。
- **互斥**：`navigator.locks.request` 与定时任务互斥。
- **一键屏蔽 filterAllVideo**：不建黑名单，把当前页全写 filter，每页 500ms。

**验证**：逐类录入 → 对应卡片隐藏/角标正确、DB 表写入正确；同时收藏+屏蔽的影片不被隐藏；定时任务运行时屏蔽操作互斥。

### 6.4 T4 磁力质量过滤（F10）

- 引擎 `HighlightMagnetPlugin.doFilterMagnet()`（L4247）= `handleDb()` + `handleBus()`；开关 `#enable-magnets-filter`（`enableMagnetsFilter===YES`）。**仅 JavDB/JavBus 详情页；新站禁用**（`highlightMagnetPlugin=null` L5222）。
- 关键词硬编码 `["4k","-c","-u","-uc"]`（L4255）；含 `4k` 文本染 `#f40`；有任一高质量则隐藏所有非高质量行；无高质量时过滤开关自身隐藏（`.do-hide`）。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 过滤生效 | 详情页磁力含 4K 与 -C 行 | 非高质量行被隐藏，4K 文本呈橙红 |
| 显示全部 | 点"显示全部" | 所有磁力行恢复 |
| 无高质量 | 磁力列表无任何高质量 | 过滤开关消失 |
| 新站禁用 | 新站详情页 | 无磁力质量过滤按钮 |
| JavBus 字幕规则 | JavBus 磁力第二链接含"字幕" | 算高质量保留（L4275） |

> 坑：`-c`/`-u`/`-uc` 为子串匹配，普通标题含 "-u" 可能误判（记录）。

### 6.5 T5 封面换源（V11）

- `jvAttachCardCover()`(L1786) 在 `filterMovieList` 对每卡调用；幂等 `data-jv-cover-bound="1"`。
- `coverFallbackChain`(L1753) 按 `/[\s,，、;；\n]+/` 切分，`${code}` → `encodeURIComponent(code)`，去重；主图 src 作 chain[0]，`chain.length<2` 不换源。
- `img error` 逐个切 src，用尽后取最后 URL 的 host 作 Referer 调 `jvFetchImageBlob()`(L1765, GM GET blob, timeout 12000) → `URL.createObjectURL` → `data-jv-cover-blob="1"`。
- 默认 `coverFallbackChain=""`（不换源）；Sukebei 无封面不触发。

**验证**：配置"必失败备用链 + 有效图床"，模拟主图失败 → src 依次切换 → blob 兜底成功，元素带 `data-jv-cover-bound=1` + `data-jv-cover-blob=1`；留空链时主图失败不换源。

### 6.6 T6 跨站同步（V13 / V14）

> 注意：源码实际用 **GM 值 delta 通道**（L2071 注释），非文档旧称的 BroadcastChannel。按 GM 通道验证。

- 常量：`jv_sync_delta`(L2072)、冲突窗 60000ms(L2073)、`jvSyncRank={filter:6,noRes:5,hasDown:4,hasWatch:3,favorite:2,waitDown:1,'':0}`(L2074)、防抖 500ms(L2114)。
- `jvSyncOnWrite`(L2119) 写 car_list 触发 → 500ms 防抖 → `jvSyncFlushWrite`(L2130)：首次 seed **不广播**；`GM_setValue('jv_sync_delta', {from,changes,ts})`。
- 合并裁决 `jvMergeStatus`(L2077)：时间差 ≤60s → 高优先级胜；>60s → 时间戳大者胜（LWW）。
- `jvSyncOnRemote`(L2142) 忽略自身广播、合并写回、`refresh()`。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 跨站同步 | A 站设某番号 hasDown，打开 B 站 | B 站该番号角标变 📥️、car_list 同步 |
| 近窗优先级 | 60s 内 A 设 favorite、B 设 filter | filter 胜出（高优先级） |
| 远窗 LWW | 60s 外分别设两状态 | 后写者胜 |
| 首次不广播 | 全新安装首站 seed | 不向其他站广播（delta 无 changes） |
| 防抖 | 快速连续改多个番号 | 合并为一次广播（500ms 窗口） |

### 6.7 T7 EMBY 查重（V17–V19 / V20）

- 配置 `jvEmbyCfg`(L2258)：`root=serverUrl||"http://127.0.0.1:8096"`、`seg=embyApiPath==="/Items"?"/Items":"/emby/Items"`；**UI 控件 embyServerUrl/embyApiKey → 存储键 serverUrl/apiKey**。
- 请求 `jvCheckEmby`(L2282)：`gmHttp.get(root+seg, jvEmbyQuery(code), headers)`，headers 仅 apiKey 真值时带 `X-Emby-Token`。查询参数：`startIndex=0&limit=2&searchTerm=<code>&fields=SortName&includeItemTypes=Movie&recursive=true&sortBy=SortName&sortOrder=Ascending&imageTypeLimit=1`。
- 失败哨兵：catch → `clog.warn("EMBY 查重失败，安静跳过")` 返回 `null`；**任一 null → 整轮高亮跳过**（不动任何卡片）。
- 高亮三件套：`jvOutlineCard`(L2311, `data-jv-outline=1` 幂等+备份原 outline)/`jvClearOutline`(L2320)/`jvApplyHighlight`(L2333, reverse 高亮未命中)。
- 批量标已下载 `markDupHasDown()`(L8864)：embyEnable≠YES 提示；扫 `.jv-link` 收集码；任一 null → `show.error("EMBY 不可用…未改动任何数据")`；`jvBuildHasDownRecords` 只对真命中构造记录；**一次** `saveCarList`（一次广播）；提示"已将 N 部命中番标记为已下载"。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 命中高亮 | 双开 embyEnable+enableEmbyHighlight | 命中卡片 `outline:2px solid red!important`，未命中无描边 |
| 反转 | reverseEmphasis=YES | 未命中卡片描边 |
| 地址配错 | 填错误地址/密钥 | CLog 出现"查重失败，安静跳过"，无卡片被改动 |
| 批量标 | 点 `#markDupHasDownBtn` | 命中项角标 📥️、提示正确、其他状态不变、一次广播 |
| 未启用 | embyEnable=NO 时点批量 | 提示"请先启用 EMBY 查重" |
| 请求核对 | Network 看请求 | URL 参数与 Header 符合上述 |
| 局域网 | 用 192.168.x 地址 | TM 弹跨域确认（⚠️点允许后正常） |

### 6.8 T8 发行日期（V23 / §8，仅 sukebei）

- gate（L7529）：`enableReleaseDateQuery===YES && isNewSite && activeAdapter.id==='sukebei'`。
- 缓存键 `jv_release_date_cache`（localStorage JSON）；`jvParseReleaseDate`(L2375) 优先 `/\/works\/date\/(\d{4}-\d{2}-\d{2})/i`，回落 `/(\d{4}\/\d{2}\/\d{2})/`。
- `jvQueryReleaseDate`(L2381)：缓存开关 `enableReleaseCache`（空配置回落启用）；命中缓存直接返回；变体回退 `__jvCarCode.variants`；请求 `gmHttp.get("https://www.avbase.net/works?q="+encodeURIComponent(c))`。
- `jvRenderReleaseDate`(L2408)：幂等 `data-jv-release-date-done=1`；成功追加 `<span class="jv-release-date">📅 YYYY-MM-DD (AVBase)</span>`。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 显示日期 | sukebei 开 enableReleaseDateQuery | 番号链接后追加 `📅 YYYY-MM-DD (AVBase)` |
| 只 sukebei | 其他站开开关 | 不查询、不显示 |
| 缓存命中 | 第二次打开同列表 | 不再请求 AVBase（Network 无新请求） |
| 关缓存 | enableReleaseCache=NO | 每次实时请求 AVBase |
| 幂等 | 重扫 ss 后 | 不重复追加日期 span |
| 跨域 | 首次请求 avbase | ⚠️TM 可能弹确认，点允许后正常 |

### 6.9 T9 DB 迁移（V24 / §2）

- `jvMigrateDb()`(L2450) 启动第一步；`JV_DB_KEYS` 9 表(L2431)；标记 `jv_db_migrated_v1`（localStorage，**按域名隔离**）。
- 三分支 `jvDbShouldMigrate`(L2445)：①已标记不迁 ②新库有任何数据不覆盖 ③新库空+旧库有数据才搬。
- 逐表搬迁+先搬后验计数+部分失败不写标记（下次重试）+异常静默 `clog.warn`；`legacyForage` 只读保留。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| 首次迁移 | 全新安装打开任一站 | CLog 出现"DB 迁移…完成 写入=… 复核=…"，localStorage 有标记，新库 9 表齐全 |
| 不覆盖 | 预置新库一条 car_list 再触发 | 跳过迁移，原数据不变 |
| 幂等 | 刷新再开 | 不再迁移 |
| 域名隔离 | 换站域名首次打开 | 该域名另行迁移一次 |
| 旧库保留 | 迁移后查 `JAV-JHS` | 旧库仍存在、数据完整（可回退） |

### 6.10 T10 本地番号清单 L 标记（V26 / 批次 G）

- `jvBuildLocalCodeIndex()`(L1525)：从 `__jvLinkSettingCache` 读；清单按 `/[,;\s]\s*/` 切分、经 `jvCarCodeKey` 归一入 Set 去重。
- `jvLocalCodeHit(code,status)`(L1544)：未 enable/空集/未命中 → false；命中后 `return status ? !!force : true`（**有状态时仅在 forceShowLocalBtn=YES 显示 L**）。
- `jvCreateLink`(L1486)：命中用 `existColor`（`#2A7B5FFF`）+ 追加 `<span class="jv-local-icon">L</span>`（14×14 圆形、#243fbf、白字、title="本地番号清单命中"）。**独立第 7 通道，不改六态优先级**。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| L 标记 | 录入清单+开 localCodeEnable | 对应链接出现蓝色 L、颜色变 #2A7B5FFF |
| 有状态默认隐藏 | 给命中番号设状态 | L 消失（除非开 force） |
| 强制显示 | 开 forceShowLocalBtn | 有状态也显示 L |
| 总开关 | 关 localCodeEnable | L 全部消失 |
| 归一命中 | 清单写 `abc-123`、页面番号 `ABC-123` | 仍命中（jvCarCodeKey 归一） |

### 6.11 T11 EE/OO 语义与同名标签（V29 / 批次 H）

- 连击六键：`ss`=rescan / `ww`=copyCode / `ee`=renderLinks（**只渲染链接、点击才跳**）/ `oo`=openSite（**直接打开主站**）/ `aa`=copyMagnet / `qq`=copyEd2k。
- `jvCfgTruthy`(L1471) 把 YES/true/"true"/1/"1" 判真；`jvOpenTarget`(L1473) 按 origin 复用；`jvOpen`(L1562) 四 mode；`jvModPressed`(L1573) 修饰键；`jvIsFc2`(L1557) 正则可配、非法回落。
- 默认全零回归：`openLinkInSameTab=YES`、`selfModKey=ctrl`、`secondaryModKey=shift`、`fc2CodePattern=^fc2[-_]?ppv|^fc2-`、`comboIntervalMs=500`。

| 验证项 | 操作 | 通过标准 |
|---|---|---|
| ee 语义 | 连击 ee | 只渲染链接、不跳页、提示"已渲染可点链接" |
| oo 语义 | 连击 oo | 直接打开主站标签 |
| 键位表 | 打开设置快捷键页 | 对照表显示 ee=渲染链接、oo=直接打开；改键后自动反映 |
| 同名标签 | 默认开，连点同域两番号 | ⚠️复用同一标签（按 origin） |
| 关闭复用 | 关 openLinkInSameTab 后点 | 每次新标签 |
| 修饰键改配 | selfModKey 改 alt | Alt+点走当前页、Ctrl+点不再走 |
| FC2 正则 | 改 fc2CodePattern | FC2 判定随新正则；填非法正则回落默认不崩 |
| 连击窗口 | comboIntervalMs 设 100 | 快速连击有效、慢于 100ms 无效 |
| 默认零回归 | 全新用户不配任何项 | 行为与旧版一致 |

### 6.12 基地功能 F1–F30 逐项验证表

> 这些是 JAV-JHS 基底继承功能（绝大多数站点可用）。「验证操作 → 通过标准」为测试人员必须执行的动作。带 ⭐ 为核心功能优先测。已在专题（T1–T11）详述的，此处给出操作要点并引用。

| 编号 | 功能 | 验证操作 → 通过标准 | 详解 |
|---|---|---|---|
| F1 ⭐ | 列表四态过滤与染色 | 列表卡片按状态显示角标；开关 `showXxxItem` 后对应卡片隐藏/显示；四态优先级链见 T1 | 5.A.1 / T1 |
| F2 | 瀑布流 AutoPage | 列表滚到底 → 自动追加下一页、URL 的 `page` 递增；关闭后不自动加载 | 5.A.2 |
| F3 | 缩略图换高清 | 列表缩略图 src 被改写为高清地址；hover 放大浮层出现；失败有兜底 | 5.A.3 |
| F4 | 列表排序 | 点排序按钮在默认/评价人数/时间三态切换，当前页卡片重排；javdb 重排序 6 参数见 F 批次 | 5.A.4 / 6.13-V13 |
| F5 | 屏蔽体系 6 类 | 逐类（番号/演员/标签/标题词/评论词/高亮标签）录入 → 对应卡片隐藏或角标；详见 T3 | 5.A.5 / T3 |
| F6 | 分类折叠 | 分类页点折叠 → 筛选区收起、首屏留出新卡片；需 `enableImageHotKey=YES` | 5.A.6 |
| F7 | 列表页按钮组 | 列表顶部注入 7 个批量按钮（屏蔽全部/恢复/收藏等），点击生效且不重复注入（刷新后仍仅一组） | 5.A.7 |
| F8 | 跳页控件 | 分页条出现页码输入框，输入页码回车 → 跳到该页 | 5.A.8 |
| F9 ⭐ | 详情页按钮组 | 详情标题旁注入 8 个状态按钮；当前状态按钮点亮；连按两次屏蔽跳过确认 | 5.A.9 |
| F10 | 磁力质量过滤 | 详见 T4（JavDB/JavBus 详情页过滤非高质量磁力、4K 标红） | 5.A.10 / T4 |
| F11 | 字幕获取 | 详情页点字幕按钮 → 迅雷/SubtitleCat 返回字幕列表，可点下载 | 5.A.11 |
| F12 | 磁力三引擎聚合 | 点磁力聚合按钮 → U9A9/U3C3/Sukebei 三引擎结果面板，条目可复制 | 5.A.12 |
| F13 | 定时任务引擎 | 设置开启某定时任务 + 间隔 → 到点自动刷新黑名单/同步收藏演员/检测新作；与屏蔽互斥 | 5.A.13 |
| F14 ⭐ | 历史鉴定表 | 点"鉴定记录"入口 → Tabulator 表格列出全部 car_list，可排序/筛选/编辑/删除 | 5.A.14 |
| F15 | 黑名单管理 | 打开黑名单表 → 演员/标签分类可增删，保存后对应影片隐藏 | 5.A.15 |
| F16 | DMM 预告片与画质播放器 | 详情页反查 DMM 预告并内嵌播放；12 档画质切换生效 | 5.A.16 |
| F17 | 以图识图 | 封面/识图按钮 → 打开 Google Lens / Yandex 识图结果（data: 图经 Imgur 上传） | 5.A.17 |
| F18 | JavDB 私有 API | JavDB 详情页加载评论/相关区块（热播/Top250 已于 2.9.16 移除），数据来自私有 API 不报错 | 5.A.18 |
| F19 | 演员信息增强 | 演员名旁加载日文维基补充信息（生日/别名等），缓存生效 | 5.A.19 |
| F20 | 115 离线下载与网盘匹配 | 磁力推 115 离线（需 cookie）；列表标记网盘已存在；115 配置见设置面板 | 5.A.20 |
| F21 | WebDAV 备份 | 备份面板填 WebDAV 三件套 → 上传/恢复/删除全量 JSON，恢复后数据一致 | 5.A.21 |
| F22 | 新作品面板与 Gfriends 头像 | 收藏演员新作卡片墙；Gfriends 头像加载，缺省头像兜底 | 5.A.22 |
| F23 | 标题翻译 | 开翻译后日/英标题旁显示中文译文；缓存复用不重复请求 | 5.A.23 |
| F24 | 第三方站源 OtherSite | 详情页 9 站入口按钮；四色点表示有/无此片；点击跳转对应站 | 5.A.24 |
| F25 | 缩略图抓取 ScreenShot | 详情页展开 JavStore/JavBest 预览图集，可点开大图 | 5.A.25 |
| F26 | 快捷键系统 | 录制式热键录入、中文/冲突校验；单键 19 项见 5.2 | 5.A.26 / 5.2 |
| F27 | 导航栏增强 | 顶部导航加搜索类型下拉、关键词高亮、识图按钮；点击生效 | 5.A.27 |
| F28 | 横切基础设施 | layer 弹层补丁（可关闭/拖动）、CLog 日志、全局异常捕获、Tooltip 提示正常 | 5.A.28 |
| F29 | 收藏演员与追更 | 从 JavDB 同步收藏演员；追更面板显示其新作；新作状态联动 T2 | 5.A.29 |
| F30 | 详情页标签页与元信息 | 详情页元信息（导演/系列/标签等）链接以新标签打开，不离开当前页 | 5.A.30 |

### 6.13 V2 增量功能 V1–V29 逐项验证表

| 编号 | 功能 | 验证操作 → 通过标准 | 详解 |
|---|---|---|---|
| V1 | P0 安全零件 | 导出备份**不含**凭据字段；导入白名单过滤非法键；版本不匹配提示 | 5.B.1 |
| V2 ⭐ | 六态标记 | 详情页六态按钮齐全（多 noRes/waitDown）；角标/图标/优先级见 T1 | 5.B.2 / T1 |
| V3 | 番号规则屏蔽 | 配规则后命中番号卡片显示 ⛔ 角标并隐藏（需 `showCodeRuleItem`）；新版去空格转大写 | 5.B.3 |
| V4 | 人数染红 | 评分"由 N 人"中 N 染红；N=0 不染 | 5.B.4 |
| V5 ⭐ | 番号跳转 | 番号变可点链接；四种鼠标模式见 5.4；同名标签见 T11 | 5.B.5 / 5.4 / T11 |
| V6 | 双 WebDAV | 第二套 WebDAV 配置与独立备份/恢复按钮，两套互不干扰 | 5.B.6 |
| V7 ⭐ | 五新站适配 | 五新站列表/详情页按钮与角标正常注入、样式不突兀；六 adapter 见第 3 章 | 5.B.7 |
| V8 | 五站详情页修复 | 五站详情页按钮挂载在正确锚点、尺寸缩小、无错位 | 5.B.8 |
| V9 | 链接美化 + 状态图标 | 番号链接胶囊样式、六态图标与角标联动、属性 `data-jv-status` 正确 | 5.B.9 / T1 |
| V10 | 番号白名单识别层 | 非常规番号（含前缀/多段）被正确抽取为链接，不漏识 | 5.B.10 |
| V11 | 数字前缀变体 58 表 | 带数字前缀番号归一，去重后 B 键比较正确；见 T2 正规化 | 5.B.11 / T2 |
| V12 | 封面换源 | 主图失败按链换源 + GM blob 兜底，见 T5 | 5.B.12 / T5 |
| V13 ⭐ | 排序 B 键 | 近 N 页汇总（resortMaxPages）、番号去重、人数降序、截断显示 N 条（resortDisplayCount）；6 参数可配见 4 章 | 5.B.13 |
| V14 ⭐ | 跨站状态同步 | 见 T6（GM delta 通道、近窗优先级/远窗 LWW、首次不广播、500ms 防抖） | 5.B.14 / T6 |
| V15 | 可自定义连击键 | 连击由 5 键扩为 6 键（+ee 渲染链接），键位可改；见 5.3 / T11 | 5.B.15 / 5.3 / T11 |
| V16 | 五站巡检两 bug 修复 | JhsError 降级、matchMovieList 异常不中断；异常页 CLog 有 warn | 5.B.16 |
| V17 ⭐ | Sukebei 第6站 | 六态接入、克制样式、垂直居中入口按钮；见第 3 章 | 5.B.17 |
| V18 ⭐ | 新站入口 | 设置/鉴定记录入口挂在导航栏、垂直居中、点击开弹层；无导航站有 body 兜底 | 5.B.18 |
| V19 ⭐ | EMBY 查重 | 见 T7（GM 通道查重、失败哨兵、批量标已下载） | 5.B.19 / T7 |
| V20 ⭐ | 全站查重+高亮 | 命中卡片描边三件套、reverse 反转；见 T7 | 5.B.20 / T7 |
| V21 ⭐ | 批量标已下载 | 命中项一次写库标 hasDown、一次广播；见 T7 | 5.B.21 / T7 |
| V22 | 设置弹层判空修复 | 新站（无 CoverButtonPlugin）也能打开设置弹层，不报 screenSvg undefined | 5.B.22 |
| V23 ⭐ | 改名去品牌 | @name=JAV-MultiTag v1.0.0、横幅/文案去 JHS；⚠️旧 JAV-JHS 脚本须禁用避免重复注入 | 5.B.23 |
| V24 ⭐ | 番号跳转配置 | 3 模板 + 3 颜色固定表单可配；占位符 `${code}` 生效；见 4 章 | 5.B.24 |
| V25 | 发行日期 | 见 T8（sukebei 专属、缓存开关、幂等渲染） | 5.B.25 / T8 |
| V26 ⭐ | DB 迁移 | 见 T9（三分支幂等迁移、先搬后验、按域名隔离） | 5.B.26 / T9 |
| V27 | 批次F 设置补全 | 重排序 6 参数、磁力独立配色、发行日期缓存开关均可配且生效 | 5.B.27 |
| V28 ⭐ | 本地番号清单 | 见 T10（本地清单查重、L 标记、force 强显） | 5.B.28 / T10 |
| V29 ⭐ | EE语义+同名标签 | 见 T11（ee 只渲染、oo 直开、同名标签按 origin 复用、修饰键/FC2正则/窗口可配） | 5.B.29 / T11 |

---

## 7. 使用说明场景验证清单（端到端）

> 本章按《功能与实现详解》12.1–12.12 的真实用户操作路径设计，测试人员按顺序走一遍即为一次完整的端到端回归。每步都给出**通过标准**。

### 7.1 场景：安装与升级（对应 12.1）

| 步骤 | 操作 | 通过标准 |
|---|---|---|
| 1 | 全新安装 `src/JAV-MultiTag-V2.user.js` | TM 中新增脚本 `JAV-MultiTag V2.0.7`，无报错 |
| 2 | 保留旧 `JAV-JHS` 启用，打开页面 | ⚠️**预期缺陷复现**：按钮/链接重复注入（正说明为何须禁用旧版）——记录此现象 |
| 3 | 禁用旧 `JAV-JHS`，刷新 | 每处按钮/链接仅一组，无重复 |
| 4 | 查看日志横幅 | 显示 `JAV-MultiTag V2.0.7`，非旧版 `JHS V3.3.6.031`（F-7 起横幅动态读 `GM_info.script.version`，与 TM 面板版本应一致） |
| 5 | DevTools 检查 `window.storageManager.markDupHasDown` | 为 `function`（真机版本判据：批次 B+ 功能齐全） |

### 7.2 场景：支持的站点（对应 12.2）

逐个打开：`javdb.com`（切中文）/ `javbus.com` / `javday.app` / `jav321.com` / `javranking.cc` / `fd2ppv.cc` / `fc2db.net` / `sukebei.nyaa.si` / `javtrailers.com` / `subtitlecat.com`。

- **通过标准**：每站在列表页能看到番号链接/状态角标；详情页能看到操作按钮；新站入口（设置/鉴定记录）垂直居中且不贴顶；JavDB 英文语言时给出切中文提示。

### 7.3 场景：番号链接（最常用，对应 12.3）

| 步骤 | 操作 | 通过标准 |
|---|---|---|
| 1 | 左键点番号链接 | 主站打开（默认 javbus 模板），番号正确替换 `${code}` |
| 2 | Shift+左键 | 打开次站搜索页 |
| 3 | Ctrl/Meta+左键 | 当前页打开 |
| 4 | 右键 | 复制番号，提示正确 |
| 5 | 点 FC2 番号 | 走 FC2 模板（默认 sukebei） |
| 6 | 观察已点链接 | 会话内变色 |
| 7 | 改外部网站模板/颜色后保存 | 立即生效无需刷新，链接颜色/目标随之变化 |
| 8 | 默认开同名标签，连点同域两番号 | ⚠️复用一个标签（按 origin） |
| 9 | 关 `openLinkInSameTab` 后重复步骤 8 | 每次新开标签 |

### 7.4 场景：快捷键（对应 12.4）

- 详情页按 `a` → 屏蔽确认弹层；连按两次 `a` → 直接屏蔽无确认。
- 按 `s` → 收藏；按 `z` → 快进 5 秒。
- 为已下载/暂无资源/待下载/已观看分别录入键 → 各键生效、互不冲突。
- 设置页顶部对照表显示每项当前键位；录入新键后表立即更新。
- 在输入框内按键 → 只录入不触发动作。

### 7.5 场景：EMBY 查重与高亮（对应 12.5）

1. 基础配置勾"启用 EMBY 查重"+"高亮命中卡片" → 列表命中卡片红框描边。
2. 填 `http://127.0.0.1:8096` + 正确密钥 → 请求成功。
3. 填局域网 `192.168.x` → TM 弹跨域确认，点允许后成功。
4. 填错误地址 → CLog 出现"查重失败，安静跳过"，无卡片被改。
5. 勾"反转高亮" → 未命中卡片描边。
6. 路径 `/Items` vs `/emby/Items` 按反代情况切换均可用。

### 7.6 场景：批量标已下载（对应 12.6）

- 配好 EMBY 后点"查重命中批量标为已下载" → 提示 N/M，命中项变 📥️。
- 未启用/无番号/EMBY 不可用/零命中 → 只提示不改数据。
- DevTools 观察：只触发一次 `car_list` 写入（一次广播）。

### 7.7 场景：发行日期（对应 12.7）

- Sukebei 开启开关 → 番号链接后显示 `📅 YYYY-MM-DD (AVBase)`。
- 其他站开开关 → 不查询不显示。
- 二次打开 → 无新请求（缓存命中）；关缓存 → 每次请求。
- 首次 avbase 请求 → TM 跨域确认点允许后成功。

### 7.8 场景：DB 迁移（对应 12.8）

- 各域名各打开一次 → CLog 有迁移计数、新库 9 表齐全、标记按域名写入。
- 预置新库数据 → 跳过迁移不覆盖。
- 复核收藏演员/番号标记/黑名单数量与迁移前一致；旧库保留。

### 7.9 场景：备份与恢复（对应 12.9）

- 导出 JSON → 文件不含 API 密钥/WebDAV 密码等凭据。
- WebDAV 上传/恢复 → 数据一致；恢复为破坏性操作，先备份。
- 第二套 WebDAV 独立操作，互不干扰。

### 7.10 场景：日志与排错（对应 12.10）

- CLog 面板可展开/折叠/最大化/按级别过滤。
- 某功能无反应时按 12.10 四步排查（站点/开关/跨域/ss 重扫）。

### 7.11 场景：本地番号清单（对应 12.11）

- 录入清单+开总开关 → 命中链接出现蓝色 L、命中色着色。
- 有状态番号默认不显示 L；勾 force 后有状态也显示。
- 关总开关/清空清单 → L 全消失。

### 7.12 场景：同名标签与 EE 键位（对应 12.12，批次 H）

1. 默认 `openLinkInSameTab=开` → 同域番号复用一标签。
2. 连击 `ee` → 只渲染链接不跳页；连击 `oo` → 直接打开主站。
3. 面板把 ee/oo 改成自定义序列 → 对照表实时更新、改键生效。
4. 把 `selfModKey` 改 alt → Alt+点走当前页、Ctrl+点不再走。
5. 把 `fc2CodePattern` 改非法值 → 回落默认不崩。
6. 把 `comboIntervalMs` 改 100 → 慢于 100ms 的连击不触发。
7. 全新用户不改任何项 → 除同名标签纠偏外行为与旧版一致。

---

## 7b. MAP-01 / MAP-02 新增功能验证（2026-11-25 九增，详见 `notes/V1.0.0/029`）

> 说明：这两项是 `notes/V1.0.0/021` 静态核对发现的「设置落实缺口」，经用户 m03052 拍板（「MAP-01，debug 需要独立开关、MAP-02也要修。同意施工」）后已修复，属**新增可选项**，非既有缺陷回归。两项**均未真机验证**，本节的表格即为待执行的验证用例。

### 7b.1 MAP-01 — 调试日志独立开关 `enableClogDebug`

| 验证点 | 操作 | 预期 |
| --- | --- | --- |
| 控件存在 | 设置 → ⚙️ 基础配置 → 「日志最大行数」下方 | 存在「记录调试日志」mini-switch，默认**关闭**，控件不越面板右界，`❓` 有 tooltip |
| 默认不产生 | 保持关闭 → 日志面板过滤器切「调试」→ 触发 debug 路径动作（预览视频 / 详情页鉴定补录） | **不新增**调试条目 |
| 开启即生效 | 打开开关 → 保存设置（**不刷新页面**）→ 重复上一步 | **立即**出现调试条目（`window.__jvClogDebugSet` 热更新） |
| 持久化 | 刷新页面 → 再触发 | 仍出现（`loadForm` 回填 + 模块初始化读设置） |
| 语义解耦 | 关 `enableClog` 但开 `enableClogDebug` | 面板不显示，但 `clog.logs` 数组仍增长；`warn`/`error` 不受调试开关影响 |

### 7b.2 MAP-02 — 瀑布流最大页数 `autoPageMaxPages`

| 验证点 | 操作 | 预期 |
| --- | --- | --- |
| 控件存在 | javdb 列表页 → 迷你悬浮面板 → 「瀑布流模式」开关下方 | 存在 number 输入框，`min=1 max=60`，默认 60，`❓` 有 tooltip |
| 正常值 | 填 `2` → 失焦 | 值保持 2（不被规整）；`storageManager.getSetting("autoPageMaxPages")` 返回 2 |
| 截断生效 | 开瀑布流 → 滚动到第 3 页 | 停止加载、不再请求下一页 |
| 越界规整 | 填 `999` / `abc` / 清空 → 失焦 | 分别回显 `60` / `60` / `60` |
| 站点特例 | javdb c11 月榜（`/c11`） | 仍固定 30 页上限（站点特例优先于用户设置） |
| 死键已迁 | 控制台执行 `localStorage.getItem("jhs_maxPage")` | 无该键（读取源已迁走，全文该键 0 次） |

---

## 7c. DISP-02 番号文本本体可点 + EMBY 后缀图标（2026-11-25 新增，见 notes/V1.0.0/031）

| # | 验证点 | 判据 |
|---|---|---|
| 1 | 设置项存在 | `🌐 外部网站` 页 `🎬 EMBY 命中颜色` **之前**有 `🔗 番号文本可点击` mini-switch（`#enableTitleCodeLink`），默认勾选 |
| 2 | 列表页番号本体变链接 | EE（渲染可点链接）后，卡片标题里的番号文本本身成为 `a.jv-title-link[data-jv-title-link="1"]`，颜色为主色（默认蓝），带虚线底边 |
| 3 | 番号本体可点跳转 | 左键 → 主站模板；Shift → 次站；Ctrl → 当前页；右键 → 复制番号（与胶囊一致） |
| 4 | 详情页番号本体变链接 | 详情页 `h1 / h2.title / h2` 内的番号（如 javdb 的 `h2.title strong`）同样成为 `a.jv-title-link` |
| 5 | EMBY 命中 → 变色 + 图标 | 已入库番号：番号文本变 `#05b010`（或用户自定义 `jvLinkEmbyColor`），其后追加 14px 绿色菱形 `svg.jv-svg` |
| 6 | 点图标进播放页 | 点绿色图标 → 新标签打开 `${serverUrl}/web/index.html#!/item?id={Id}&serverId={ServerId}`，**不触发**番号跳转（`stopPropagation`） |
| 7 | 胶囊同步 | 胶囊 `jvEmbyMark` 命中时，标题番号同步变色+加图标（单向扇出，不递归） |
| 8 | 开关可关 | 取消勾选并保存 → 新页面/刷新后不再生成 `a.jv-title-link`，胶囊不受影响 |
| 9 | DISP-01 解耦 | 关闭「高亮查重命中卡片」但保持「启用 EMBY 查重」→ **卡片不再描边**，但番号仍变色 + 有图标 |
| 10 | 不接管原生链接 | 站点自身 `<a>` 内的番号文本不应被二次包裹 |

> **已知限制**：javbus 列表卡片标题被翻译插件替换成哈希串时抓不到番号文本（该站可能不生效）；只处理每容器第一段命中文本；EMBY 命中链路需真实 apiKey 才能验证。

## 7d. 批次R 渲染门禁 + DISP-02 视觉对齐（2026-11-25，详见 `notes/V1.0.0/032`）

被测版本：**12447 行 / 902717 字节 / sha256 `3BA8C10754ACD8F5C00CE6000F8891018A5BBEA93F7028343B57F1EABF4ED488`**。

| 编号 | 用例 | 前置 | 通过判据 |
| --- | --- | --- | --- |
| R14-1 | 冷加载不自动渲染 | 未勾「⚡ 加载时自动渲染番号链接」、全新标签页打开列表页 | `a.jv-link` 数量 = 0，`svg.jv-svg` = 0 |
| R14-2 | 双击 ee 后才渲染 | 同 R14-1 | 连按两次 e 后 `a.jv-link` > 0；未按之前为 0 |
| R14-3 | 胶囊可跳转 | R14-2 后 | 左键跳主站、Shift 跳次站、Ctrl 当前页、右键复制番号 |
| R14-4 | 勾选自动渲染恢复旧行为 | 勾「⚡ 加载时自动渲染番号链接」并保存 | 刷新后未按 E 即渲染；取消勾选并保存后刷新恢复不渲染 |
| R14-5 | 番号文本本体可点（DISP-02） | `embyEnable=yes` + `enableTitleCodeLink` 勾选 | 卡片标题内番号文本变成 `a.jv-title-link`，点击可跳转，原胶囊与功能不受影响 |
| R14-6 | EMBY 命中后缀图标 | 填 apiKey + 勾「启用 EMBY 查重」+ 上述项，双击 ee | 命中番号右侧出现 `svg.jv-svg`（绿色 emby 菱形），点击进 EMBY 播放页 |
| R14-7 | 命中色对齐旧 Jellyfin | 同上 | 命中番号颜色 = `rgb(42,123,95)`（`#2A7B5F`），无虚线、无背景、无边框 |
| R14-8 | 图标尺寸随字号自适应 | 同上，分别在 javdb / javbus / sukebei | 图标宽 ≈ 1.2em（javdb 16px 字号→19.2px；javbus 12px→14.4px） |
| R14-9 | DISP-01 解耦（关描边不关图标） | 「启用 EMBY 查重」勾选、「高亮查重命中卡片」取消 | 卡片无描边，但命中番号仍变色并带图标 |
| R14-10 | 详情页门禁 | 未按 ee 直接打开某番号详情页 | 详情页番号胶囊与标题链接在按 ee 后才出现（或勾自动渲染时直接出现） |

**已知限制**：`sukebei` 等「番号在站点原生 `<a>` 内」的站点，DISP-02 的 TreeWalker 会跳过 `a` 内文本，番号文本本体不加链接（胶囊仍正常）。

## 7e. 方案 A 设置界面可发现性整改（2026-11-25，notes/V1.0.0/034）

被测版本：`B5CEE481EB75F9FFE0396BD17B3E1ADC83166AD29F8489B30F900C0F4396297F` / 908799 B / 12516 行。

| 编号 | 用例 | 期望结果 |
| --- | --- | --- |
| R15-1 | 打开设置弹窗 | 顶部出现 🔍 搜索框与提示区 |
| R15-2 | 搜「颜色」 | 仅显示含该词的项，提示「匹配 N 项」，相关页签自动可见 |
| R15-3 | 搜「描边」 | 命中「描边颜色与粗细」「高亮查重命中卡片」「反转高亮」 |
| R15-4 | 搜无意义词 | 提示「没有匹配的设置项，换个关键词试试（如：颜色 / 描边 / 番号 / EMBY）」 |
| R15-5 | 清空搜索 | 恢复当前 active 页签全部项 |
| R15-6 | 搜索态切页签 | 搜索自动清空、过滤解除、切到目标页签 |
| R15-7 | ⚙️基础配置 | 出现 3 个分组标题：🎬 EMBY 查重 / 🏷 已鉴定标签与鉴定操作 / 🌐 网络与日志 |
| R15-8 | 描边控件形态 | 颜色方块 + 粗细下拉，不越界不超框（UI-01 回归） |
| R15-9 | 旧值回填 | 曾存 `4px solid blue` → 显示粗细 4px + 颜色蓝 |
| R15-10 | 改色/改粗细 → 保存 → 重开 | 值保留；列表页卡片描边颜色粗细随之变化 |
| R15-11 | 📋定时任务 | 三框标签带前缀（黑名单…/收藏演员…/最新作品…），无重名 |
| R15-12 | 迷你悬浮面板 | 原有控件（瀑布流最大页数等）不受影响 |

> 兼容性约束（不得回归）：`id="emphasisOutlineStyle"` 必须继续存在于 DOM；`saveForm` 仍写该键；消费点 `settingObj.emphasisOutlineStyle || "2px solid red"` 不变。

## 7f. 批次S：连击键保存丢失 + 番号规则屏蔽开关（2026-11-25，notes/V1.0.0/035）

被测版本：`AC8B960EA8AFEC971C5962679ABB5276C554939412E3FF76BB423F3823D9D124` / 910951 B / 12530 行。

| 编号 | 用例 | 期望结果 |
| --- | --- | --- |
| R16-1 | 打开设置 → ⌨️ 快捷键配置 | 6 个连击框显示已存值；全新用户显示 `ss`/`ww`/`ee`/`oo`/`aa`/`qq` |
| R16-2 | 「渲染可点链接」连击改为 `xx` → 保存 → 刷新 → 重开面板 | 显示 `xx`，键位对照表同步 |
| R16-3 | **回归本次缺陷**：打开设置不改任何项直接保存 → 刷新 | 6 个连击键全部原样保留（修复前会被清空） |
| R16-4 | 只改 1 个连击键保存，其余 5 个不动 | 其余 5 个保留原值 |
| R16-5 | 保存后不刷新页面直接按新连击键 | 立即生效（`jvComboRefresh` 重启总线） |
| R16-6 | 连击框输入中文/非法字符 | 被过滤（沿用既有 keydown 拦截） |
| R16-7 | 🚫 屏蔽配置页 | 出现「显示「番号规则屏蔽」命中的卡片」开关，默认不勾 |
| R16-8 | 加番号规则 `ABC` → 列表页有命中卡 | 默认被隐藏（与旧行为一致） |
| R16-9 | 勾上该开关 → 保存 → 列表页 | 命中卡不再隐藏；刷新后仍不隐藏 |
| R16-10 | 后台读 `storageManager.forage.getItem("setting")` | `showCodeRuleItem` 为 `yes`/`no`，6 个 `combo*HotKey` 均有值 |

> R16-1、R16-2、R16-3、R16-7、R16-9 需真机；R16-10 需控制台。全部待用户重装后执行。

## 7g. 批次T 描边门禁（R17）

> 触发：用户报「什么都没操作，打开网页就出框」（notes/V1.0.0/036）。
> 被测版本：`A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D` / 913534 B / 12566 行。

| 编号 | 前置 | 操作 | 期望 |
|---|---|---|---|
| R17-1 | `embyEnable=yes` + `enableEmbyHighlight=yes` + `autoRenderLinks=no` | 打开列表页，**不按任何键** | 卡片**无任何描边**（`[data-jv-outline]`=0），无胶囊、无图标 |
| R17-2 | 同上 | 按 EE | 胶囊出现 + 卡片描边出现 + 命中番号变色带图标 |
| R17-3 | 同上 + 勾「⚡ 加载时自动渲染番号链接」 | 打开页面 | 打开即渲染（胶囊 + 描边都出） |
| R17-4 | `enableEmbyHighlight=no` | 按 EE | 胶囊与图标出现，但**卡片不描边** |
| R17-5 | 调整描边颜色/粗细 | 按 EE | 描边样式随设置变化 |
| R17-6 | 「反转高亮」开启 | 按 EE | 改为高亮未命中卡片 |
| R17-7 | — | 反复按 EE | 不重复描边（幂等），控制台无报错 |

## 8. 已知缺陷、源码脏点与文档不一致（重点抓问题）

> 本章是**给测试人员的"找 Bug 清单"**：以下是审计中已确认或高度可疑的问题点。测试时请**主动复现**并判定是否已修复，逐条给出"复现 / 未复现 / 影响等级 / 建议"。

### 8.1 基地继承的 7 个确证缺陷（D1–D7）

| 编号 | 缺陷 | 位置/机制 | 验证操作 → 预期"问题"表现 |
|---|---|---|---|
| D1 | ~~`getSavePathId` 无 return~~ → 整链未接线（2026-11-25 复核重定性）→ **已于 2026-11-25 修复** | `getSavePathId`（源码 L10827 起）改为真实现：按目录名 `searchFiles` 查同名目录→无则 `files/add` 创建→返回目录 **id**；留空返回 `""` 走网盘默认离线目录；支持 `{ny}`/`{date}` 占位；搜索/创建异常安全回落 `""`。`handleAddTask` 真用 `savePath` 并经 `wp_path_id` 传给 `add_task_url`（原恒 `""`），并修正 `userId` 漏 `await`。设置入口：`📋 定时任务` 顶部 `#savePath115` | 正向验证：① `📋 定时任务` 页签顶部可见「115 离线保存目录」输入框，右侧 `❓` 有 tooltip，输入框完整收在面板内；② 留空保存后触发离线任务，抓 `add_task_url` 应见 `wp_path_id=""`（走默认目录）；③ 填 `测试目录` 保存后触发任务，应先创建该目录且 `wp_path_id` 为其 id；④ 填 `{ny}` 在详情页触发，目录名应为该番号；⑤ 重开设置值仍保留。**注：无 115 账号时本项仅静态可验** |
| D2 | `register` 重名抛错 | 插件注册对同名插件直接 throw，重复初始化会中断 | 反复触发初始化（如多次刷新/热更新）时是否抛异常 |
| D3 | `ImageHoverPreview.destroy` 解绑不一致 | 图片 hover 浮层销毁时监听绑定在 `document` 上却不解绑 | 反复 hover 封面后关闭，检查监听器是否累积（内存泄漏）/浮层残留 |
| D4 | `</style>` 标签缺失 | 某段注入的 `<style>` 未闭合 | 检查页面 CSS 是否被后续内容污染、样式串味 |
| D5 | `sessionStorage` 只读不判 | 访问 `sessionStorage` 未做可用性判断（隐私模式/禁用时抛错） | 浏览器禁用 Cookie/隐私模式下脚本是否报错中断 |
| D6 | ~~`parseBTSOW` 死代码~~ | 2.9.14 已删（零调用，123/124 返修） | 静态确认 |
| D7 | JavDB 高清图二次替换冗余 | 高清图逻辑对同一 `img.src` 重复替换 | Network 观察图片请求是否重复发起、src 是否被改两次 |

### 8.2 本版本源码脏点（新发现，需测试判定影响）

| 编号 | 脏点 | 位置 | 验证操作 → 预期表现 |
|---|---|---|---|
| S1 | ~~`refresh_token` 幽灵控件~~ **已修 2026-11-25** | 旧版 loadForm L8380 / saveForm L8781 引用不存在的 `#refresh_token`；现已全部删除（全源码 0 次） | 反向验证：打开设置保存后导出备份，`setting` 表中**不应**出现 `refresh_token` 键 |
| S2 | `enableReleaseCache` DOM 未闭合 | 该 `<input>` 后缺 `</div></div>`，其后 5 个批次 H 控件被嵌套进其 `.form-content` | 打开「外部网站」页 → 检查 DOM 层级：后续控件是否缩进在该 checkbox 容器内（id 唯一、功能不受影响，但结构异常）；点击/显示是否错位 |
| S3 | checkbox 写法不统一 | 有的用 `class="mini-switch"`，domain-panel 的 `enableReleaseDateQuery`/`enableReleaseCache`/`openLinkInSameTab`/`localCodeEnable`/`forceShowLocalBtn` 仅 `data-tip` | 观察这些开关的视觉样式是否与其他分页不一致（外观 bug），功能是否正常 |

### 8.3 文档（详解/旧版说明）与源码设置表不一致清单（逐条核对）

> 测试人员请把《功能与实现详解》第 8 章设置项表与设置面板逐项对照，重点核以下 12 项；如文档与实测不符，按"文档需更新"或"代码需修复"给出建议。

| # | 项 | 文档/旧说明 | 源码实际（以此为准） | 核对动作 |
|---|---|---|---|---|
| 1 | `openLinkInSameTab` 默认值 | 旧说明/参考脚本为 `false` | 默认**开启**（批次 H 纠偏） | 全新配置下开关是否默认勾选 |
| 2 | `comboOpenSiteHotKey` 默认键 | `ee` 直接打开主站 | 改为 `oo`；`ee` 让位给 renderLinks | 面板默认值与对照表 |
| 3 | 连击键数量 | 5 个 | **6 个**（+ `comboRenderLinksHotKey`） | 数面板连击输入框个数 |
| 4 | 单键热键有默认值的项 | 文档旧称"已观看默认 k" | 仅 `a`/`s`/`z` 三项有默认；`hasDown`/`hasWatch`/`noRes`/`waitDown` 均无默认 | 全新配置下四态输入框是否为空 |
| 5 | `embyServerUrl`/`embyApiKey` 存储键 | 字面同名 | 实际存为 `serverUrl`/`apiKey` | 保存后查 `settingObj` 键名 |
| 6 | `embyApiPath` 默认值 | 有文档写默认 `/emby/Items` | 控件默认**空串**（回落逻辑在代码里） | 面板 select 初始显示 |
| 7 | `resortPeoplePattern` 默认值 | 有文档写正则字面量 | 默认**空串**（仅 placeholder，回落内置正则） | 面板输入框初始为空 |
| 8 | `fc2CodePattern` 默认值 | 文档写正则字面量 | 默认**空串**（仅 placeholder，回落内置正则） | 面板输入框初始为空 |
| 9 | `enableClog` 控件类型 | 文档称 checkbox | 实际是 **select** | 面板控件形态 |
| 10 | ~~`refresh_token`~~ | 已从源码删除（2026-11-25），面板与存储均无该项 | 面板中找不到该项（正确） |
| 11 | 热键项 `codeRuleHotKey` | 文档/议案提到 | 全源码无引用（非按键项） | 面板中不存在该键位输入框 |
| 12 | 单键热键输入框数量 | 文档称 17 项 | 实际 **18 个**带 id 的单键输入 | 数 hotkey-panel 内 `id$="HotKey"` 输入框 |

### 8.4 版本判据陷阱

- 页面横幅 `JAV-MultiTag V2.0.7`：**F-7 起改为读 `GM_info.script.version` 动态渲染**，可作版本判据（此前是写死文本）。
- 真机判据：DevTools 检查 `window.storageManager.markDupHasDown` 是否为 `function`（批次 B+ 才具备）；`window.jvLinkCfg` 是否可调用（批次 C+）。
- `@version` 与 `state/*.state.json` 的 `versions` 历史值可能不一致，属历史遗留，勿据此推断功能。

---

## 附录 A. 关键行号速查（编制基准 11959 行 / sha256 `33F12E37…34A156C90`；最终源码 12120 行 / sha256 `8149D3C0…FDA12EC0`）

> 行号基于规格书编制时的源码指纹；批次一/二修复后源码已增至 12120 行，请以**函数名/选择器**重新定位，勿直接套用下表旧行号。

| 关注点 | 符号 / 选择器 | 行号（约） |
|---|---|---|
| 六态常量 | `FILTER_STATUS`（`L97`） | 97 |
| 番号跳转引擎 | `jvLinkCfg` / `jvCfgTruthy` / `jvOpenTarget` | 1444 / 1471 / 1473 |
| 本地清单 | `jvBuildLocalCodeIndex` / `jvLocalCodeHit` / `span.jv-local-icon` | 1525 / 1544 / 1486 |
| 番号交互 | `jvIsFc2` / `jvOpen` / `jvModPressed` / `jvBindDelegates` | 1557 / 1562 / 1573 / 1613 |
| 连击引擎 | `JV_COMBO_KEYS` / `jvComboActions` / `jvComboStart` | 2178 / 2211 / 2224 |
| 跨站同步 | `jvMergeStatus` / `jvSyncOnWrite` / `jvSyncFlushWrite` / `jvSyncOnRemote` | 2077 / 2119 / 2130 / 2142 |
| EMBY 查重 | `jvCheckEmby` / `jvApplyHighlight` / `jvBuildHasDownRecords` / `markDupHasDown` | 2282 / 2333 / 2348 / 8864 |
| 发行日期 | `jvQueryReleaseDate` / `jvRenderReleaseDate` | 2381 / 2408 |
| DB 迁移 | `JV_DB_KEYS` / `jvMigrateDb` | 2431 / 2450 |
| 封面换源 | `jvAttachCardCover` / `jvFetchImageBlob` | 1786 / 1765 |
| 站点适配 | `SITE_ADAPTERS` / `jvEnsureNewSiteEntries` / `sukebeiStyle` | 约 150–244 / 276 / 244 |
| 角标样式 | `TAG_STYLES` / 状态优先级链 | 7261–7339 / 7560–7573 |
| 设置面板 | `settingHtml` / `loadForm` / `renderHotkeyMap` / `saveForm` | 8279 / 8318 / 8436 / 8738 |

## 附录 B. 关键选择器速查

| 用途 | 选择器 |
|---|---|
| 番号链接 | `.jv-link[data-jv-code]` / `a[data-jv-status]` |
| 状态角标 | `.status-tag` |
| 本地 L 标记 | `span.jv-local-icon` |
| 发行日期 | `.jv-release-date` / `[data-jv-release-date-done]` |
| 磁力描边 | `[data-jv-outline="1"]` |
| 注入幂等 | `[data-jv-injected="1"]` / `[data-jv-cover-bound="1"]` / `[data-jv-cover-blob="1"]` |
| 连击输入框 | `input.jv-combo-input[data-combo-key]` |
| 单键输入框 | `#hotkey-panel input[id$="HotKey"]` |
| 新站入口 | `#jv-newsite-entry-box` / `#jv-newsite-entry-fallback` |
| 设置弹层 | `.layui-layer` / `#saveBtn` |

## 附录 C. 关键正则 / 常量 / 配色

| 项 | 值 |
|---|---|
| 番号前缀映射 | javid/javbus/fc2 等前缀归一（详见 `JV_CODE_PREFIX_MAP`，tier1_pure 门覆盖） |
| 人数正则 | 默认 `/由\s*(\d+)\s*人/`（可由 `resortPeoplePattern` 覆盖） |
| FC2 判定 | 默认 `/^fc2[-_]?ppv|^fc2-/i`（可由 `fc2CodePattern` 覆盖） |
| 发行日期解析 | 优先 `/works\/date\/(\d{4}-\d{2}-\d{2})/i`，回落 `/(\d{4}\/\d{2}\/\d{2})/` |
| 跨站同步冲突窗 | 60000 ms；防抖 500 ms |
| 连击窗口 | 500 ms（可由 `comboIntervalMs` 覆盖） |
| 三色（跳转链接） | 正常 `#236ED0FF` / 已访问 `#424F5FFF` / 查重命中 `#2A7B5FFF` |
| 磁力色 | 默认 `#0369a1`（可由 `jvMagnetColor` 覆盖） |
| 本地 L 标记 | 圆标背景 `#243fbf`、白字 |
| 角标配色 | 见 T1 表（11 项） |

---

> **文档结束**。测试人员请按第 7 章场景顺序执行端到端回归，按第 8 章清单主动复现已知问题，并逐条给出"复现/未复现 + 影响等级 + 修改建议"。

