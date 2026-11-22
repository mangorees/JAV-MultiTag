# JAV-JHS 功能与实现详解

> 面向维护者的技术文档 · 对应源码 `JAV-JHS.user.js` 3.3.6.031（10349 行）

---

## 1. 文档说明

### 1.1 这份文档是什么

本文是一份**独立可读**的实现级技术文档，描述 `JAV-JHS` 这个 Tampermonkey 用户脚本在 JavDB / JavBus 及其镜像站上做了什么、怎么做的、边界在哪里。它不假设读者读过任何分析笔记，也不需要先读源码：所有结论都直接给出结论、代码位置与实现手段。

文档的目标读者是三类人：

| 读者 | 关心什么 | 建议读法 |
| --- | --- | --- |
| 想改功能的人 | 某个按钮在哪段代码里、改哪个设置项生效 | 第 9 章代码结构地图 → 第 5 章对应功能节 |
| 想接新站点的人 | 选择器体系、番号解析规则、插件接口 | 第 3 章插件化架构 → 第 2 章站点判定 → 附录 A 正则清单 |
| 想评估风险的人 | 外部接口、权限、存储、失败兜底 | 第 2 章元信息表 → 第 6 章存储 → 第 7 章网络层 → 第 10 章已知限制 |

### 1.2 怎么读

文档按「先模型、后功能、再底座、最后索引」组织：

- **第 3 章是钥匙**。四态标记体系（`filter` / `favorite` / `hasDown` / `hasWatch`）与 `car_list` 数据结构贯穿全文，先读这一章，后面每个功能都只是它的一个写入方或读取方。
- **第 5 章是主体**，占全文约六成。每节固定四段：**做什么**（用户视角）、**怎么触发**、**怎么实现**（关键函数 + 行号 + 技术手段）、**边界与坑**。可以按需跳读，节与节之间尽量解耦。
- **第 6/7 章是底座**。任何功能都只通过 `storageManager` 读写数据、只通过 `gmHttp` 访问网络，所以这两章是所有功能的公共前提。
- **第 9 章是地图**。已知行号想找代码，或已知代码想找行号，从这里进。
- **第 11 章是附录索引**：正则、CSS 类名、z-index、魔法数字四张表。

### 1.3 行号引用约定

全文用 `L1234` 表示源码行号，指向 `JAV-JHS.user.js` 的单行；`L1234-1250` 表示区间（含两端）。约定如下：

- 行号以 3.3.6.031 版本的单文件构建产物为准。该文件是打包后的产物（含 `__publicField` / `__defProp` 等垫片），行号与作者源码行号不同，但文件内自洽，升级版本后行号可能整体漂移。
- 引用类声明时给类的起始行，例如 `ListPagePlugin`（L6051）；引用方法时给方法名 + 行号，例如 `filterMovieList`（L6159）。
- 打包产物存在**超长单行**：CSS 与部分 HTML 模板被压成一行（例如 L148 的 JavBus 样式、L156 的主样式表、L6899 的设置面板 HTML）。这些行号指向的是"整块内容"，描述时按块说明而非按行。
- 部分常量在单行内以逗号声明多个（如 L82 一次性声明了 `isJavDb`、`isJavBus`、`isSearchPage`、四个 `Status_*`、`NO`/`YES` 与 `qualityOptions` 的起点），引用这些常量时统一写 `L82`。

---

## 2. 一句话定位与元信息

### 2.1 一句话定位

**JAV-JHS 是一个运行在 JavDB / JavBus 系站点上的「私人影片库管理器」**：它把列表页变成可过滤、可染色、可无限滚动的信息面板，把详情页变成带磁力筛选、字幕、预告片、第三方站源检测的操作台，并用一套四态标记（屏蔽 / 收藏 / 已下载 / 已观看）加上定时任务引擎，把"看片"这件事维护成一份可持续更新的本地数据库。

它不是下载器，也不托管任何内容：所有媒体数据来自站点自身或第三方公开接口，脚本负责**聚合、标记、过滤与备份**。

### 2.2 元信息表

以下为脚本头部 `@metadata` 块（L1-69）逐项核对结果。

| 字段 | 值 |
| --- | --- |
| `@name` | `JAV-JHS` |
| `@namespace` | `JAV-JHS` |
| `@version` | `3.3.6.031` |
| `@author` | `JAV-JHS` |
| `@license` | `MIT` |
| `@icon` | `https://javdb.com/favicon-32x32.png` |
| `@run-at` | `document-idle` |
| `@downloadURL` | `https://update.greasyfork.org/scripts/558525/JAV-JHS.user.js` |
| `@updateURL` | `https://update.greasyfork.org/scripts/558525/JAV-JHS.meta.js` |

`@description` 原文（L6）等价于一份功能清单：

> Jav-鉴黄师 收藏、屏蔽、标记已下载; 屏蔽标签、屏蔽演员、同步收藏演员、新作品检测; 免VIP查看热播、Top250排行榜、Fc2ppv、可查看所有评论信息、相关清单; 支持云盘备份; 以图识图; 字幕搜索; JavDb|JavBus

#### 2.2.1 匹配规则（@match / @include / @exclude）

| 类型 | 规则 | 说明 |
| --- | --- | --- |
| `@match` | `https://javdb.com/*` | 主站 |
| `@match` | `https://www.javbus.com/*` | 主站 |
| `@include` | `https://javdb*.com/*` | JavDB 各镜像/备用域 |
| `@include` | `https://*javbus*/*` | JavBus 任意域名（含镜像） |
| `@include` | `https://*javsee*/*` | 别名域 |
| `@include` | `https://*seejav*/*` | 别名域 |
| `@include` | `https://javtrailers.com/*` | 预告片站（独立插件模式） |
| `@include` | `https://subtitlecat.com/*` | 字幕站（独立插件模式） |
| `@exclude` | `https://*javbus*/forum/*`、`https://*javsee*/forum/*`、`https://*seejav*/forum/*` | 论坛页不注入 |
| `@exclude` | `https://*javbus*/*actresses`、`https://*javsee*/*actresses`、`https://*seejav*/*actresses` | 演员列表页不注入（仅 JavBus 系，JavDB 的 `/actors/` 演员页是支持的） |

#### 2.2.2 外部依赖（@require）

9 个 CDN 依赖，全部为同步阻塞加载，脚本启动前即就绪：

| 库 | 版本 | 用途 | 使用时点 |
| --- | --- | --- | --- |
| `gh_2215_make_GM_xhr_more_parallel_again` | — | 解除 GM_xmlhttpRequest 并发上限，让批量请求真正并行 | 全局（`gmHttp` 批量场景） |
| `jquery` | 3.7.1 | 全部 DOM 操作 | 全局 |
| `tabulator-tables` | 6.3.1 | 历史记录表、黑名单表、迅雷字幕表 | `HistoryPlugin` / `BlacklistPlugin` / `DetailPageButtonPlugin` |
| `layui-layer` | 1.0.9 | 所有弹窗（`layer.open`） | 全局 |
| `blueimp-md5` | 2.19.0 | JavDB 私有 API 的签名计算 | `buildSignature`（L648） |
| `toastify-js` | 1.12.0 | `show.ok / show.error / show.info` 轻提示 | 全局 |
| `localforage` | 1.10.0 | IndexedDB 封装，主数据库 | `StorageManager`（L202） |
| `viewerjs` | 1.11.1 | 图片查看器（大图预览） | `showImageViewer` |
| `qrcodejs` | 1.0.0 | 登录二维码（JavDB 扫码登录） | `TOP250Plugin.openLoginDialog` |

#### 2.2.3 权限与跨域（@grant / @connect）

`@grant` 仅 3 项，刻意保持最小：

| 权限 | 用途 |
| --- | --- |
| `GM_xmlhttpRequest` | 唯一网络通道，绕过 CORS 访问第三方站与 JavDB 私有 API |
| `GM_openInTab` | `utils.openPage` 中 ctrl+点击时后台开新标签 |
| `unsafeWindow` | 把 `gmHttp`、`storageManager`、`utils`、`pluginManager` 等挂到页面 window，供站点自身脚本/控制台与本脚本的 iframe 通信共用 |

`@connect` 共 31 条，按用途分组：

| 分组 | 域名 | 用途 |
| --- | --- | --- |
| JavDB 私有 API | `jdforrepam.com` | 评论、相关清单、热播、Top250、搜索、登录（第 5.15 节） |
| DMM 系 | `cc3001.dmm.co.jp`、`cc3001.dmm.com`、`www.dmm.co.jp`、`www.dmm.com`、`api.dmm.com`、`special.dmm.co.jp` | 预告片抓取与画质探测（第 5.13 节） |
| JavDB / JavBus 本体 | `javdb.com`、`javbus.com` | 站内 HTML 抓取（批量屏蔽、定时任务） |
| 第三方站源检测 | `missav.live`、`jable.tv`、`www.av.gl`、`jav.rs`、`supjav.com`、`javstore.net`、`javbest.net`、`javtrailers.com` | `OtherSitePlugin`（第 5.24 节） |
| 磁力引擎 | `u3c3.com`、`u9a9.com`、`sukebei.nyaa.si`、`btsow.lol`、`beta.magnet.pics` | `MagnetHubPlugin`（第 5.11 节） |
| FC2 | `adult.contents.fc2.com`、`fc2ppvdb.com`、`123av.com` | `Fc2Plugin` / `Fc2By123AvPlugin`（第 5.25 节） |
| 网盘与云备份 | `115.com`、`dav.jianguoyun.com`（由用户配置项追加） | 115 离线下载、WebDAV 备份（第 5.17、5.18 节） |
| 字幕 | `xunlei.com`、`geilijiasu.com`、`subtitlecat.com`、`127.0.0.1`（本地代理） | 字幕搜索与预览（第 5.12 节） |
| 资料 | `ja.wikipedia.org` | 演员信息抓取（第 5.16 节） |
| 兜底 | `*` | 用户自定义站点 URL（设置项里的 8 个 URL 可被改成任意域） |

> `*` 通配 connect 意味着脚本有权向任意域发起 GM 请求。这是"站点 URL 可配置"这一设计的必然代价，见第 10 章。

### 2.3 生效站点的判定逻辑

判定发生在脚本最顶部的单行常量声明 `L82`，**整个脚本只判定一次**，不随 SPA 路由变化重新计算（JavDB 是服务端渲染的多页应用，翻页会整页刷新，因此该假设成立）。

```js
const isJavDb = currentHref.includes("javdb"),
      isJavBus = currentHref.includes("javbus") || currentHref.includes("seejav")
              || currentHref.includes("bus") || currentHref.includes("javsee")
              || "javbus" === $(".hidden-xs").attr("alt")?.trim().toLowerCase(),
      isSearchPage = currentHref.includes("/search?q") || currentHref.includes("/search/")
              || currentHref.includes("/users/");
```

拆解三条判定：

| 判定 | 依据 | 备注 |
| --- | --- | --- |
| `isJavDb` | URL 含 `javdb` | 覆盖 `javdb.com` 与全部 `javdb*.com` 镜像 |
| `isJavBus` | URL 含 `javbus` / `seejav` / `bus` / `javsee` 之一，**或** DOM 中 `.hidden-xs` 元素的 `alt` 属性去空格小写后等于 `javbus` | 前四条是域名匹配；最后一条是**兜底 DOM 嗅探**，用于域名完全不含关键字、但页面确实是 JavBus 模板的镜像站（`.hidden-xs` 是 JavBus 顶部 logo `<img>` 的类名，`alt="javbus"`） |
| `isSearchPage` | URL 含 `/search?q`、`/search/` 或 `/users/` | 用于关闭排序、限制瀑布流等场景 |

注意 `isJavBus` 的 `includes("bus")` 分支非常宽松，任何路径含 `bus` 的域名都会被误判为 JavBus。实际影响有限，因为 `@include` 已把注入范围收窄到 `*javbus*` / `*javsee*` / `*seejav*` 三类域，但仍是一个已知的脆弱点（第 10 章）。

**页面类型判定不在 L82**，而是在启动 IIFE 内（L10332-10347），因为它依赖 DOM 就绪：

| 变量 | 判定 | 行号 |
| --- | --- | --- |
| `window.isDetailPage` | JavDB：URL 含 `/v/`；JavBus：`#magnet-table` 存在 | L10333-10334 |
| `window.isListPage` | JavDB：`.movie-list` 存在或 URL 含 `search_advanced`；JavBus：`.masonry > div .item` 存在 | L10335-10336 |
| `window.isFc2Page` | URL 含 `search_advanced?type=3` 或 `type=100` | L10337-10338 |
| 英文语种 | cookie 匹配 `/(^|;)\s*locale\s*=\s*en\s*($|;)/i` | L10340-10346 |

英文语种检测命中时，脚本会用常驻 toast 提示用户切回中文并**继续运行**（JavDB 的英文界面会破坏大量中文文案选择器，例如 `strong:contains("日期:")`）。

### 2.4 本地配置（`JAV-JHS.options.json`）

`state/JAV-JHS.options.json` 是 Tampermonkey 的**用户侧本地配置**，不是脚本内容的一部分，但会改变脚本的运行环境。实测内容要点：

| 字段 | 值 | 含义与影响 |
| --- | --- | --- |
| `settings.enabled` | `true` | 脚本启用 |
| `settings.position` | `4` | 菜单中显示位置 |
| `meta.name` | `JAV-JHS` | 与 `@name` 一致 |
| `meta.uuid` | `b9557df6-2611-46b7-807e-9c3c3debe0cf` | TM 内部标识 |
| `meta.modified` | `1794713663787` | 安装/更新时间戳 |
| `file_url` | `https://update.greasyfork.org/scripts/558525/JAV-JHS.user.js` | 当前安装来源 |
| `options.check_for_updates` | `true` | 自动检查更新 |
| `options.run_at` | `null` | 未覆盖，沿用 `@run-at document-idle` |
| `options.orig_run_at` | `document-idle` | 原始值 |
| `options.override.merge_connects` | `true` | **合并**而非替换 `@connect` 列表 |
| `options.override.merge_includes` / `merge_matches` / `merge_excludes` | 均 `true` | 三张匹配表均为合并模式 |
| `options.use_connects` | `["dav.jianguoyun.com"]` | **用户在 TM 面板额外放开的域名** |

最后一条是唯一与脚本默认行为有实质差异的配置：`dav.jianguoyun.com`（坚果云 WebDAV）不在脚本的 `@connect` 白名单里，用户必须在 Tampermonkey 设置中手动追加，否则第 5.18 节的 WebDAV 备份功能会因跨域被拒而失败。文档后文提到"WebDAV 备份需要额外授权"即指此项。

---

## 3. 核心设计模型

理解 JAV-JHS 只需要抓住两件事：**每部影片在本地数据库里只有一个状态**（四态标记），**页面上的一切行为都由插件在启动时一次性注册**（插件化架构）。本章讲清这两件事，后续所有功能都是它们的实例。

### 3.1 四态标记体系

#### 3.1.1 四个状态与它们的字符串值

四个状态常量在 L82 一次性声明：

| 常量 | 值 | 中文语义 | 页面表现 |
| --- | --- | --- | --- |
| `Status_FILTER` | `"filter"` | 已屏蔽 | 该条目在列表页默认隐藏（或淡化），详情页显示"🚫 已屏蔽" |
| `Status_FAVORITE` | `"favorite"` | 已收藏 | 列表页保留并打角标，详情页显示"⭐ 已收藏" |
| `Status_HAS_DOWN` | `"hasDown"` | 已下载 | 同上，标记"📥️ 已标记下载" |
| `Status_HAS_WATCH` | `"hasWatch"` | 已观看 | 同上，标记"🔍 已标记观看" |

另有 `NO = "no"`、`YES = "yes"`（L82）作为全局布尔约定——脚本内部几乎不用 JS 原生 `true/false` 存设置，而统一用字符串 `"yes"/"no"`，便于存入 IndexedDB 与导出 JSON 时保持可读。

#### 3.1.2 关键约束：一影片一状态

`car_list` 是**以番号为键的唯一标记表**。`StorageManager._handleSingleCar`（L235-299）是唯一写入路径，其状态机如下：

| 现有记录 | 传入 `actionType` | 结果 |
| --- | --- | --- |
| 不存在 | 任一 | 新建记录，`status = actionType` |
| 存在，`status` 相同 | `filter` | **抛错**：`` `${carNum} 已在屏蔽列表中` `` |
| 存在，`status` 相同 | `favorite` | **抛错**：`` `${carNum} 已在收藏列表中` `` |
| 存在，`status` 相同 | `hasDown` / `hasWatch` | **直接覆盖**（幂等，不报错） |
| 存在，`status` 不同 | 任一 | 覆盖 `status` 为新值（状态迁移） |
| 存在，`actionType` 非法 | — | 抛 `` `actionType错误, 请联系作者改正: ${actionType}` `` |

"一影片一状态"带来两个直接后果，理解全篇都依赖它们：

1. **状态迁移而非叠加**。一部片先被收藏、后被标记已下载，最终只有 `hasDown`；收藏信息不会保留。这也是为什么过滤逻辑（第 5.1 节）的角标优先级链是"择一显示"而不是多标记并列。
2. **屏蔽是"最高优先级"的语义但实现上不是**。屏蔽与收藏平级地占用同一个 `status` 字段，因此"既屏蔽又收藏"是不可能的组合。屏蔽的"更强"仅体现在过滤的判定顺序上（屏蔽命中即隐藏，不论其他）。

#### 3.1.3 `car_list` 单条记录结构

一条 `car_list` 记录包含以下字段（由 `_handleSingleCar` 与各调用点共同决定）：

| 字段 | 类型 | 来源 | 说明 |
| --- | --- | --- | --- |
| `carNum` | string | `getPageInfo().carNum` / `getBoxCarInfo().carNum` | 番号，逻辑主键。写入时可能保留原始大小写，比对时统一 `toLowerCase()` |
| `url` | string | 页面 URL；若无 `http` 前缀则补 `location.origin` | 详情页地址，供"跳转"与"编辑记录"使用 |
| `names` | string | 演员名（JavDB `.actor-female`，JavBus `span[onmouseover*="star_"] a`） | 多个演员以逗号分隔，用于历史记录表搜索 |
| `status` | string | 四态之一 | 见上表 |
| `publishTime` | string | JavDB `.meta` 文本 / JavBus `<date>` 元素 | 发行时间，定时任务用它判断"停更超过 N 年" |

补充字段视写入场景追加：

| 字段 | 何时出现 | 说明 |
| --- | --- | --- |
| `starId` | 由黑名单演员批量屏蔽写入（L5794） | 演员 ID，用于"解除屏蔽时按演员反查" |
| `createDate` | 新建记录时由 `utils.getNowStr()` 写入（L260） | 字符串时间 |
| `updateDate` | 每次写入都刷新（L252、L261） | 字符串时间 |

> **注意区分两张表的字段名**：`car_list` 用 `createDate`/`updateDate`（L260-L261）；而黑名单演员表 `blacklist_actor_list` 用 `createTime`/`checkTime`/`lastPublishTime`（L9540 的排序依据是 `createTime`）。两者不复用同一套命名。

`car_list` 是**数组**而非对象/Map，读写都做线性扫描（`find`/`filter`）。数据量到几千条时仍是毫秒级，但每次列表页过滤都要全量读一次（第 5.1 节），这是性能设计的边界所在。

#### 3.1.4 为什么需要 `blacklist_car_list`

四态体系有一个盲区：**"我屏蔽了这个演员"与"我屏蔽了这部片"在 `car_list` 里长得一样**。若只存 `car_list`，用户取消屏蔽某演员时就无法区分哪些番号是"因为该演员被牵连进来的"，哪些是用户手动屏蔽的。

于是有了第二张表 `blacklist_car_list`（L211），结构上等于 `car_list` 的镜像，但语义是**"由演员屏蔽派生出来的番号集合"**：

| 表 | 键 | 语义 | 谁写入 |
| --- | --- | --- | --- |
| `car_list` | 番号 | 用户主动标记的全部影片状态 | 详情页按钮、列表页快捷键、批量屏蔽、定时任务 |
| `blacklist_car_list` | 番号 | 仅由"屏蔽演员"派生的番号 | `batchSaveBlacklistCarList`（L450） |

两者的同步规则在 `batchSaveBlacklistCarList`（L450-473）里：

1. 若该番号**已在 `blacklist`（演员黑名单）**里 → `continue`，不重复处理；
2. 若该番号**已在 `car_list`** 里 → 跳过（尊重用户已有标记，可能是收藏）；
3. 否则 → 写入副本，并 `clog.log` 输出 `屏蔽演员番号: <span style="color: #f40">演员名 番号</span>`，同时 `removeNewVideoList` 把该番号从"新作品"列表剔除。

解除屏蔽时走 `batchRemoveBlacklistCars`（L478），只删 `blacklist_car_list` 里的条目，不动 `car_list` 里用户手动标的记录。

#### 3.1.5 四态在三个界面上的呈现差异

同一份数据在三个地方消费，呈现方式不同：

| 界面 | 读取方式 | 呈现 | 行号 |
| --- | --- | --- | --- |
| 列表页 | 全量 `getCarList()` → 建 4 个 `Set`（小写键） | 隐藏条目 / 打角标 / 染色 | L6159-6262 |
| 详情页 | `getCar(carNum)` 单条 | 4 个按钮中命中项高亮，其余降透明度 | L4056-4092 |
| 历史记录表 | 全量 `getCarList()` | Tabulator 表格 + 状态筛选下拉 + 统计计数 | L4494-4549 |

### 3.2 插件化架构

#### 3.2.1 三个角色

| 角色 | 行号 | 职责 |
| --- | --- | --- |
| `PluginManager` | L2116 | 注册表 + 生命周期调度器 |
| `BasePlugin` | L2179 | 所有插件的基类，提供 DOM 解析、选择器、弹窗、SVG 图标等公共能力 |
| 各具体插件 | 见第 9 章 | 各自实现 `getName` / `handle` / 可选 `initCss` |

#### 3.2.2 注册表与两阶段生命周期

启动时（L10261-10328）先 `new PluginManager()`，再按固定顺序 `register` 一批插件类，然后触发**两阶段**执行：

```
阶段一 processCss()      L2131：对每个插件调用 initCss()，取回 CSS 字符串
                              → 用 Promise.allSettled 并行，逐个 utils.insertStyle 注入
阶段二 processPlugins()  L2157：对每个插件调用 handle()，执行实际逻辑
                              → Promise.allSettled 并行，单个失败只 console.error
```

两阶段分离的原因是 **CSS 必须先于 DOM 操作注入**：`initCss` 里大量依赖设置项（例如封面比例 `applyImageMode` 读 `enableVerticalModel`），且样式必须在 `handle` 建出 DOM 之前生效，否则会出现闪烁或布局计算错误。

两个阶段都用 `allSettled` 而非 `all`：**单个插件抛异常不会拖垮整批**。失败仅记录 `插件 ${name} 执行失败`（L2157 段内）到 console，用户侧无感知。这是脚本"高容错、低反馈"的总体风格。

`register`（L2120）有两处值得注意：

- 传入非函数抛 `插件必须是一个类`；
- 重名时抛出的模板字符串引用了**未定义变量** `name`，实际运行报的是 `` 插件"undefined"已注册 ``。这是一个真实 bug，不影响功能（因为正常路径不会重名），但排查问题时容易被这条信息误导。

#### 3.2.3 `BasePlugin` 提供的公共能力

`BasePlugin`（L2179-2375）不是抽象类，而是一个"能力包"，具体插件按需调用。核心成员：

| 成员 | 行号 | 作用 |
| --- | --- | --- |
| 18 个内联 SVG 字段 | L2182-2199 | `settingSvg` / `editSvg` / `deleteSvg` / `checkSvg` / `actressSvg` / `newSvg` / `refreshSvg` / `blacklistSvg` / `removeSvg` / `copySvg` / `titleSvg` / `carNumSvg` / `downSvg` / `handleSvg` / `siteSvg` / `videoSvg` / `screenSvg` / `recoveryVideoSvg`。全部 1024×1024 viewBox 的 symbol 图标，由 `CoverButtonPlugin` 与设置面板直接拼接 |
| `getName()` | L2201 | 返回插件名，注册与日志用 |
| `initCss()` | L2207 | 返回 CSS 字符串，默认返回空 |
| `handle()` | L2210 | 主逻辑入口，默认空实现 |
| `getPageInfo()` | L2211-2234 | **详情页元信息抽取**：番号 / 演员 / 发行时间 / URL |
| `getActressId()` | L2235 | 从 URL 正则 `/\/actors\/([^/?]+)/` 取演员 ID |
| `getActressPageInfo()` | L2239-2276 | **演员页元信息抽取**：starId / name / role / movieType |
| `getSelector()` | L2277-2296 | **站点选择器表**，见下 |
| `parseMovieId()` | L2297 | 从详情页 URL 取 movieId |
| `getBoxCarInfo()` | L2300-2328 | **列表页单卡片解析**：番号 / 标题 / URL / 发行时间 |
| `_formatWesternCar()` | L2330-2338 | 欧美番号格式修正 |
| `getBoxCarInfoList()` | L2339 | 批量版，单条失败不中断 |
| `checkDuplicateCarNumbers()` | L2357 | 连续重复番号告警 |

#### 3.2.4 选择器表（`getSelector`）

脚本对 JavDB / JavBus 两套 DOM 差异的所有适配，集中在这一张表（L2277-2296）：

| 键 | JavDB | JavBus | 用途 |
| --- | --- | --- | --- |
| `boxSelector` | `.movie-list` | `.masonry` | 列表容器 |
| `itemSelector` | `.movie-list .item` | `.masonry .item:not(:has(.avatar-box))` | 单个影片卡片（JavBus 需排除演员卡片） |
| `coverImgSelector` | `.cover img` | `.masonry .movie-box .photo-frame img` | 封面图 |
| `requestDomItemSelector` | `.movie-list .item` | `#waterfall .item` | **离屏 DOM 解析**用（GM 请求回来的 HTML 片段） |
| `nextPageSelector` | `.pagination-next` | `#next` | 下一页链接 |

要点：`itemSelector` 与 `requestDomItemSelector` 是两个不同的键，因为 JavBus 的"当前页面 DOM"用 `.masonry .item`，而"从服务器抓回来的 HTML"里容器是 `#waterfall`。把这两者分开，是批量屏蔽（第 5.9 节）与定时任务（第 5.10 节）能复用同一套解析代码的原因。

#### 3.2.5 番号解析的两条路径

番号（`carNum`）是全脚本的主键，解析有两条路径，必须区分：

**路径 A：详情页** — `getPageInfo()`（L2211）

| 站点 | 番号来源 | 演员来源 | 发行时间来源 |
| --- | --- | --- | --- |
| JavDB | `a[title="複製番號"], a[title="复制番号"]` 的 `data-clipboard-text` | `.actor-female` | `strong:contains("日期:")` |
| JavBus | URL 末段，去掉 `_\d{4}-\d{2}-\d{2}` 后赘 | `span[onmouseover*="star_"] a` | `span.header:contains("發行日期:")` |

JavBus 走 URL 是因为它的详情页没有干净的番号节点，URL 形如 `/ABC-123_2024-01-01`，正则去掉日期后缀即得番号。

**路径 B：列表页卡片** — `getBoxCarInfo()`（L2300-2328）

先判断卡片里有没有 `.score` 节点（JavDB 列表卡片有评分区块，JavBus 无），据此分流：

- 有 `.score`：JavDB 分支，`.video-title strong` 的文本即番号，`.meta` 是时间；若番号形如 `ABCD 123456` 这种欧美格式，交给 `_formatWesternCar` 修正。
- 无 `.score`：JavBus 分支，依次尝试 `img[title]`、`img[data-title]`、`a.movie-box[title]` 取标题，再从 `<date>` 元素里分离日期与番号。

`carNum` 为空时抛 `JhsError("提取番号信息失败: carNum 为空")`。`getBoxCarInfoList`（L2339）捕获单条异常并 `clog.error`，不中断整批——这保证了列表页某张卡片改版只会丢一条，不会整页失效。

`_formatWesternCar`（L2330）的规则：标题匹配合 `/^[a-zA-Z\s]+$/`（纯字母空格）且元信息匹配 `\d{2}(\d{2})-(\d{2})-(\d{2})` 时，把 `ABC 123456` 拼成 `ABC.12.34.56` 风格的欧美番号。

`checkDuplicateCarNumbers`（L2357）：连续 2 个番号重复即 `clog.warn("检测到连续番号信息重复, 该类别可能已被限制页码。")`。这是对"站点对深分页限流、返回重复内容"的探测，属于经验性防护。

#### 3.2.6 站点特化与独立模式

启动 IIFE（L10261-10328）按站点注册不同插件集合，并把管理器同时挂到 `window` 与 `unsafeWindow`：

| 站点 | 插件数 | 注册区间 |
| --- | --- | --- |
| JavDB | 32 个 | L10266-10297 |
| JavBus | 24 个 | L10300-10323 |
| `javtrailers.com` | 1 个（`JavTrailersPlugin`） | L10325 |
| `subtitlecat.com` | 1 个（`SubTitleCatPlugin`） | L10326 |

后两者是**独立模式**：脚本在这两个站上不再当"管理器"，只做一件事——把当前影片页的预告片/字幕接管，以便被主站弹窗内嵌时正常工作。

JavDB 的 32 个插件顺序（L10266-10297）本身有语义：`ListPage` → `AutoPage` → `Fc2` → `FoldCategory` → `ListPageButton` → `History` → `Setting` → `NavBar` → `HitShow` → `TOP250` → `CoverButton` → `ImageRecognition` → `Fc2By123Av` → `WangPan115Match` → `DetailPage` → `Review` → `Related` → `DetailPageButton` → `HighlightMagnet` → `PreviewVideo` → `FilterTitleKeyword` → `ActressInfo` → `OtherSite` → `WangPan115Task` → `Translate` → `WantAndWatchedVideos` → `MagnetHub` → `ScreenShot` → `Blacklist` → `FavoriteActresses` → `NewVideo` → `Task`。

由于 `processPlugins` 用 `allSettled` 并行，顺序**不影响执行时序**，只影响 `getBean(name)` 时插件是否已实例化。因此凡是"在 `handle` 里调 `getBean`"的地方，被调插件必须在注册表中（不必在前）；而凡是"注册表里先出现的插件在 `handle` 中依赖后出现的插件"也没有问题。真正决定时序的是各插件内部的 `loopDetector` 轮询与 `MutationObserver`（第 3.3 节）。

### 3.3 时序协调：脚本没有事件总线，只有轮询与观察

所有插件在 `document-idle` 时刻被并行启动，但 DOM 往往还没渲染出目标节点（JavDB 的列表、JavBus 的瀑布流都是异步填充）。脚本用三种手段解决，全部是"被动等待"而非"主动通信"：

| 手段 | 实现 | 典型用例 |
| --- | --- | --- |
| `utils.loopDetector`（L916） | 每 20 ms 轮询一次条件函数，默认超时 10000 ms，命中后执行回调 | JavBus 等 `#magnet-table td a` 出现后加按钮（L8946、L3100）、等 `#waitCheckBtn` 出现后建折叠按钮（L3136） |
| `MutationObserver` | `ListPagePlugin.checkDom`（L6099）监听列表容器 `childList`（**不含 subtree**），回调内先 `disconnect` 再重连 | 瀑布流追加内容后重跑过滤、替换高清图、加 SVG 按钮、检查下一页（L6106-6124） |
| `setTimeout` 兜底 | 固定延时后执行 | `getBlacklistCarList` 用 `setTimeout(…, 0)` 让 `deepFreeze` 后的对象先脱离调用栈（L442）；`layer.close` 补丁延时 10 ms 再算滚动条（L10232） |

这三种手段的共同缺陷是**无法感知"插件 A 已完成、插件 B 可以开始"**。因此插件间协作都写成"我自己再查一遍数据"而非"等对方通知"。例如 `ReviewPlugin.handle` 里直接 `await getBean("RelatedPlugin").showRelated(...)`（L4837），是少数显式 await 的跨插件调用，因为二者共享 `#magnets-content` 容器，必须串行插入。

`window.refresh()`（L1358）是唯一的"全局失效"信号：它广播一条 `jhs-channel` 消息，接收端（L1392）清掉对应缓存并让 `ListPagePlugin.doFilter`、`HistoryPlugin.tableObj`、`NewVideoPlugin` 重新拉数据。任何写操作完成后调用它，是脚本里最常见的收尾动作。

---

## 4. 功能总览

按使用场景分四类。每条一句话，详细实现见第 5 章对应小节。

### 4.1 列表页（浏览与筛选）

| 功能 | 一句话 | 节 |
| --- | --- | --- |
| 四态过滤与染色 | 按 `car_list` 把条目隐藏或淡化，并打上状态角标 | 5.1 |
| 8 级角标优先级 | 同一卡片只显示一个角标，按固定优先级择一 | 5.1.4 |
| 瀑布流 AutoPage | 滚动到底自动加载下一页并改写 URL | 5.2 |
| 缩略图换高清 | 把列表缩略图 URL 改写成大图 URL，可选 hover 放大 | 5.3 |
| 列表排序 | 默认 / 评价人数 / 时间三态切换 | 5.4 |
| 屏蔽体系 | 演员、标签、标题关键词、评论关键词四类屏蔽源 | 5.5 |
| 标签高亮 | 收藏标签，命中时高亮显示 | 5.5.5 |
| 分类折叠 | 一键折叠筛选条件区块 | 5.6 |
| 列表页按钮组 | 7 个操作按钮（未鉴定/待下载/屏蔽/新作品/黑名单/排序/…） | 5.7 |
| 跳页控件 | 输入页码直接跳转 | 5.8 |

### 4.2 详情页（操作与信息）

| 功能 | 一句话 | 节 |
| --- | --- | --- |
| 四态按钮组 | 屏蔽/收藏/已下载/已观看四个按钮，命中项高亮 | 5.9.1 |
| 磁力质量过滤 | 只保留 4K / 中字 / 无码 / 有字幕的磁力行 | 5.9.2 |
| 磁力三引擎聚合 | U9A9 / U3C3 / Sukebei 三源搜索磁力 | 5.11 |
| 字幕搜索（迅雷） | 调迅雷字幕接口，表格展示并可预览/下载 | 5.12 |
| 字幕搜索（SubtitleCat） | 跳转 SubtitleCat 搜索页 | 5.12 |
| DMM 预告片 | 抓 DMM 预告片，按 12 档画质播放 | 5.13 |
| 以图识图 | 用封面/截图在 Google / Yandex 反查 | 5.14 |
| JavDB 私有 API | 评论、相关清单、热播、Top250 | 5.15 |
| 演员信息 | 从日文维基抓年龄/三围等资料 | 5.16 |
| 115 离线下载 | 一键把磁力推送到 115 | 5.17 |
| 115 网盘匹配 | 检测该番号是否已存在自己网盘 | 5.17.3 |
| 第三方站源检测 | 检测 8 个站点是否有资源 | 5.24 |
| 缩略图抓取 | 从 JavStore 抓预览图集 | 5.25 |
| 评论关键词过滤 | 右键选中文本加入评论屏蔽词 | 5.5.4 |

### 4.3 全局（跨页面能力）

| 功能 | 一句话 | 节 |
| --- | --- | --- |
| 定时任务引擎 | 按间隔自动检测黑名单、同步收藏演员、检测新作品 | 5.10 |
| 快捷键系统 | 页面级热键 + 详情页热键 + iframe 消息转发 | 5.26 |
| 导航栏增强 | 搜索类型切换、外站入口合并 | 5.27 |
| 新作品面板 | 展示收藏演员的新片，可编辑/搜索头像 | 5.19 |
| Gfriends 头像库 | 本地 IndexedDB 存演员头像，按需下载 | 5.20 |
| 标题翻译 | 调 Google 翻译接口译标题，带缓存 | 5.21 |
| layer 补丁 | 修复 layer 弹窗的 Esc 关闭与滚动锁定 | 5.30 |
| CLog 日志控制台 | 可折叠、可过滤、可搜索的脚本内日志台 | 5.28 |
| 异常捕获 | 全局 error / unhandledrejection 兜底 | 5.29 |

### 4.4 数据管理

| 功能 | 一句话 | 节 |
| --- | --- | --- |
| 历史鉴定表 | Tabulator 表格查看/编辑/删除全部标记 | 5.22 |
| 黑名单管理表 | 演员黑名单表格，支持批量解除 | 5.23 |
| 导入导出 JSON | 全量数据导出为 JSON，可回灌 | 5.23.4 |
| WebDAV 备份 | 备份到坚果云等 WebDAV，支持列出/恢复/删除 | 5.18 |
| 缓存清理 | 分类清理 6 类 localStorage/IndexedDB 缓存 | 5.18.4 |

---

## 5. 功能详解

本章是文档主体。每节固定四段：**做什么**（用户视角）、**怎么触发**、**怎么实现**（关键函数 + 行号 + 技术手段）、**边界与坑**。

### 5.1 列表页四态过滤与染色

#### 做什么

在 JavDB / JavBus 的任意影片列表页（首页、分类页、演员页、搜索页、排行榜），脚本会给每一张影片卡片打上一个状态角标，并按用户设置决定这张卡片是**正常显示**、**隐藏**还是**淡化但占位**。用户因此可以在翻列表时一眼看出"这部我屏蔽过 / 收藏过 / 下载过 / 看过"，并且可以把已处理的条目从视野里剔除，只看剩下的。

这是全脚本调用频率最高的功能：每次列表页加载、每次瀑布流追加内容都会重跑一遍。

#### 怎么触发

| 触发方式 | 说明 |
| --- | --- |
| 自动 | 列表页 DOM 就绪后由 `ListPagePlugin.handle` 调用 `doFilter`（L6081） |
| 自动（增量） | 瀑布流追加新条目时由 `MutationObserver` 回调重跑（L6106-6119） |
| 手动（快捷键） | 7 个 `show*` 开关热键，切换后 `window.refresh()` 触发重算（映射表 L6345-6352，注册循环 L6361-6363） |
| 手动（设置面板） | 设置对话框里改 `showFilterItem` 等项，保存后 `window.refresh()` |

#### 怎么实现

**入口链**：`handle`（L6068）→ `doFilter`（L6150）→ `filterMovieList`（L6159）。

`doFilter` 只做一件事：取当前页所有卡片的 DOM 集合，交给 `filterMovieList`。

```js
const movieList = $(this.getSelector().itemSelector).toArray();
await this.filterMovieList(movieList);
```

注意取样用的是 `itemSelector`（当前页面 DOM），不是 `requestDomItemSelector`（离屏 HTML），这是它区别于批量屏蔽路径的关键。

**`filterMovieList` 的五步**：

**第 1 步：并行读 5 份数据**（L6162）

```js
const [carList, filterKeywordList, blacklist, blacklistCarList, settingObj] = await Promise.all([...]);
```

五个数据源分别对应五类屏蔽判断：

| 数据源 | 方法 | 用途 |
| --- | --- | --- |
| `car_list` | `getCarList()` | 四态命中判断 |
| 标题关键词 | `getTitleFilterKeyword()` | 关键词屏蔽 |
| 演员黑名单 | `getBlacklist()` | 取得 `starId → role` 映射 |
| 派生番号表 | `getBlacklistCarList()` | 取得"哪些番号因演员被牵连" |
| 设置对象 | `getSetting()` | 7 个 show 开关 + 角标位置 + 隐藏模式 |

**第 2 步：组装 4 个 `Set` 与 2 个 `Map`**（L6163-6185）

`car_list` 被折成四个小写番号集合：

```js
dataMap[statusKey].add(item.carNum.toLowerCase());
```

用 `Set` + `toLowerCase()` 的原因：卡片解析出的番号大小写不稳定（站点有时给 `abc-123`，有时 `ABC-123`），而集合查询是每张卡片一次，必须 O(1)。

`blacklist_car_list` 被折成两个 `Map`（番号 → 演员名），按 `role` 分流：

- `role === "actor"` → `actorCarNumToNameMap`（男演员屏蔽）
- 否则 → `actressCarNumToNameMap`（女演员屏蔽）

`role` 从 `starIdToRoleMap` 拿（L6173）；拿不到时 `clog.error("黑名单数据源丢失演员信息")` 并跳过该条（L6176）——这处理的是"番号还在但演员记录已被删"的悬空引用。

**第 3 步：逐卡片判定**（L6205-6212）

`Promise.all(movieList.map(...))` 并发处理。每张卡片先 `getBoxCarInfo` 拿番号与标题，再算 8 个布尔量：

| 布尔量 | 判定 |
| --- | --- |
| `isFiltered` | 番号在 filter 集合 |
| `isFavorite` | 番号在 favorite 集合 |
| `isHasDown` | 番号在 hasDown 集合 |
| `isHasWatch` | 番号在 hasWatch 集合 |
| `isFilterKeyword` | 标题命中任一关键词，或番号以关键词开头 |
| `isFilterActorMale` | 番号在 `actorCarNumToNameMap` |
| `isFilterActorFemale` | 番号在 `actressCarNumToNameMap` |
| `foundKeyword` | 命中的关键词原文（用于角标 tooltip） |

**第 4 步：隐藏判定**（L6212，单行布尔表达式）

```js
let shouldHide =
     settings.showFavoriteItem === NO && isFavorite
  || settings.showHasDownItem === NO && isHasDown
  || settings.showHasWatchItem === NO && isHasWatch
  || settings.showFilterItem === NO && isFiltered && !(isFavorite || isHasDown || isHasWatch)
  || settings.showFilterActorItem === NO && isFilterActor
  || settings.showFilterKeywordItem === NO && isFilterKeyword;
```

三个设计要点：

1. **每个分支都是"该开关关掉 && 该状态命中"**。开关语义是"显示这类条目吗"，`NO` 表示不显示，即隐藏。这解释了为什么 `showFavoriteItem` 默认 `YES` 而 `showFilterItem` 默认 `NO`：收藏的条目默认留着，屏蔽的条目默认隐藏。
2. **`isFiltered` 分支有例外子句** `&& !(isFavorite || isHasDown || isHasWatch)`。因为四态互斥，这个子句在数据层面恒真（一部片不可能同时 filter 又 favorite），保留它是防御性冗余——若历史数据曾被手工改坏，这里能避免把用户标记过的片子误隐藏。
3. **`||` 短路求值顺序**决定了优先级：收藏 > 下载 > 观看 > 屏蔽 > 演员 > 关键词。当多个条件同时成立（例如一部片既命中关键词又被收藏），靠前的条件先决定 `shouldHide`。

**隐藏的两种模式**（L6213-6232）：

| `movieShowType` | 效果 | DOM 操作 |
| --- | --- | --- |
| `"hide"`（默认） | 卡片从布局中消失，后面的卡片上移 | `$box.hide()` / `$box.show()` |
| `"visibility"` | 卡片保留占位，内容不可见 | 卡片 `border: 1px solid rgb(192 176 176)`，子元素 `visibility: hidden` |

`visibility` 模式的存在意义：让用户知道"这里被隐藏了一格"，不至于误以为站点少给了内容；灰色边框是视觉提示。若 `movieShowType` 是其他值，直接 `throw new Error("movieShowType值有误:" + ...)`（L6224）。

**幂等与变更检测**（L6219-6232）：卡片上写 `data-hide="yes"` 记录当前是否隐藏，写 `data-movieShowType` 记录上次用的模式。只有"判定结果发生变化"或"模式发生变化"时才动 DOM。这避免了瀑布流每次追加都全量重排导致的滚动位置跳动与性能浪费。

`showAllItem === YES` 时强制 `shouldHide = false`（L6220），是全局"临时看全部"开关。

**第 5 步：打角标**（L6234-6257）

角标是**择一显示**，优先级链（L6235-6244）：

```
IS_FILTERED（单番号屏蔽）
  → IS_FAVORITE（已收藏）
  → IS_HAS_DOWN（已下载）
  → IS_HAS_WATCH（已观看）
  → IS_KEYWORD_FILTER（关键词屏蔽）
  → IS_ACTOR_FILTER（男演员屏蔽）
  → IS_ACTRESS_FILTER（女演员屏蔽）
  → IS_WAIT_CHECK（未鉴定，默认，text 为空即不显示）
```

这与 `shouldHide` 的优先级顺序**不同**：隐藏判定把"收藏"排在最前（因为收藏的优先级是"保留"），角标则把"屏蔽"排最前（因为屏蔽更需要被看见）。两处顺序不同是有意的。

角标样式定义在 `TAG_STYLES`（L5992-6049），8 项：

| 键 | 文案 | 颜色 | reasonType | 计入的计数器 |
| --- | --- | --- | --- | --- |
| `IS_FILTERED` | 🚫 已屏蔽 | `#de3333` | 单番号屏蔽 | `currentPageFilterCount` |
| `IS_FAVORITE` | ⭐ 已收藏 | `#25b1dc` | — | `currentPageFavoriteCount` |
| `IS_HAS_DOWN` | 📥️ 已下载 | `#7bc73b` | — | `currentPageHasDownCount` |
| `IS_HAS_WATCH` | 🔍 已观看 | `#d7a80c` | — | `currentPageHasWatchCount` |
| `IS_KEYWORD_FILTER` | ❌ 关键词屏蔽 | `#de3333` | — | `currentPageKeywordFilterCount` |
| `IS_ACTOR_FILTER` | ♂️ 男演员屏蔽 | `#b22222` | — | `currentPageActorFilterCount` |
| `IS_ACTRESS_FILTER` | ♀️ 女演员屏蔽 | `#cd5c5c` | — | **`currentPageActorFilterCount`**（与男演员共用） |
| `IS_WAIT_CHECK` | （空） | （空） | — | `currentPageWaitCheckCount` |

角标 DOM（L6251）：JavDB 用 `span.tag.is-success.status-tag` 追加到卡片 `.tags`；JavBus 用 `a.a-primary.status-tag`，优先追加到 `.item-tag`，没有则追加到 `.photo-info > span > div`。位置由 `tagPosition` 决定：`rightTop` → `right: 0; top: 5px;`，否则 → `left: 0; top: 5px;`（L6249）。

`data-tip` 属性写 `filterReason`（L6251），鼠标悬停时由 tooltip 系统（第 5.28 节）显示屏蔽原因：单番号屏蔽显示 `"单番号屏蔽"`，关键词屏蔽显示命中的词，演员屏蔽显示演员名。

**第 6 步：统计输出**（L6260-6262）

每个卡片的计数累加 8 个字段后，往 `clog` 输出一张 `<table class="countTable">`，列出本页总数与各类计数，另外用 `utils.time` 打点四段耗时（读数据 / 组装 / 处理页面 / 累计）。同时更新 `#waitDownBtn` 的文本为 `打开已收藏 (N)`（L6261），其中 N 是**全库收藏总数**而非本页数。

#### 边界与坑

| 问题 | 机制 | 影响 |
| --- | --- | --- |
| 搜索页不隐藏 | `if (!isSearchPage)` 包住整个隐藏逻辑（L6211） | 搜索结果只打角标不隐藏，因为用户是主动来搜的，隐藏会让人以为搜不到 |
| 关闭过滤后旧样式残留 | 模式变更时复位 `border` / `visibility` / `show`（L6213-6218） | 若不复位，从 `visibility` 切到 `hide` 会留下灰框 |
| 番号解析失败 | `getBoxCarInfo` 抛错 → 该卡片整段跳过（`Promise.all` 内部未捕获则整批 reject） | 实测用 `Promise.all` 而非 `allSettled`，一张卡片解析异常会让本页过滤整体失败，只剩角标缺失。这是可靠性上的一个薄弱点 |
| 无标题卡片 | `clog.warn(`${carNum} 无标题`)`（L6209） | 关键词屏蔽依赖标题，无标题时该判据失效，其余判据仍生效 |
| 瀑布流重复过滤 | `data-hide` + `data-movieShowType` 双标记（L6219） | 已处理过的卡片不会重复 DOM 写入 |
| JavBus 演员卡片 | `if (isJavBus && $box.find(".avatar-box").length > 0) return`（L6207） | JavBus 的 `.masonry` 里混有演员头像卡片，必须跳过，否则会拿演员名当番号解析 |
| 角标被站点样式覆盖 | `.status-tag` 内联 `position: absolute` + `z-index` | 见附录 C |
| 计数不跨页累计 | 每次 `filterMovieList` 开始即清零 8 个计数器（L6196-6203） | 统计是"本页统计"，瀑布流场景下是"本次处理批次统计" |
| 全量读库 | 每次过滤都 `getCarList()` 全量 | 数据量上万后单次耗时上升，但仍在百毫秒级 |

### 5.2 瀑布流 AutoPage

#### 做什么

在列表页滚动到底部时，自动抓取下一页内容并追加到当前列表末尾，形成一个连续不断的长列表。同时地址栏 URL 会随滚动位置变化，保证刷新/分享时定位到"看到的第几页"。用户在分类页刷片时不必反复点"下一页"。

#### 怎么触发

| 条件 | 说明 |
| --- | --- |
| 自动 | `AutoPagePlugin.handle`（L6541）调用 `waterfall()`，创建底部哨兵节点并首次检查 |
| 自动 | 滚动时监听，哨兵进入"视口 + 500px"预加载距离即触发加载（L6670-6673） |
| 自动 | `ListPagePlugin.checkDom` 的 MutationObserver 回调里也会调 `checkLoad()`（L6116） |
| 禁用 | 设置项 `autoPage = NO`（L6588）、非列表页、或命中排除路径（L6674） |

#### 怎么实现

**初始化**（`waterfall`，L6555）

先过 `shouldDisablePaging()`（L6674），命中则直接返回：

```js
return ["search?q", "handlePlayback=1", "handleTop=1", "/want_watch_videos",
        "/watched_videos", "/search_advanced?type=100"].some(p => currentHref.includes(p));
```

排除这 6 类路径的原因：搜索页结果集有限且分页语义不同；热播/Top250 是脚本自己渲染的分页组件；"想看/看过"与 FC2 特殊页的数据结构不兼容自动追加。

随后取容器 `document.querySelector(selector.boxSelector)`，建哨兵 `loader`（`.jhs-scroll`），加入容器尾部。

**当前页码**（`getInitialPageNumber`，L6544）

| 站点 | 正则 | 说明 |
| --- | --- | --- |
| JavBus | `/\/(page|star\/[^/]+)\/(\d+)/` | 演员页形如 `/star/xxx/2`，普通页 `/page/2` |
| JavDB | `/[?&]page=(\d+)/` | 查询参数 |

**加载下一页**（`loadNextPage`，L6586）

流程：

1. 若 `autoPage === NO` → 清空哨兵文本并返回（L6588-6591）；
2. 若正在加载或没有 `nextUrl` → 直接返回（互斥锁 `this.isLoading`）；
3. 计算 `maxPage`：默认 **60**，若当前 URL 含 `c11`（某分类）则 **30**（L6598-6599）；
4. 若 JavDB 且 `pageNum > maxPage`，或 URL 含 `month`（月度榜）→ 走 `Beyond60Plugin` 分支（见下）；
5. 常规分支：`gmHttp.get(nextUrl)` 抓 HTML → `utils.htmlTo$dom` 解析 → 从 `requestDomItemSelector` 取条目 → 追加到 `.movie-list` → 更新 `nextUrl` 与 `hasMore`；
6. 记录 `pageItems.push({page, top, url})`，`top` 是追加前容器的 `scrollHeight`（L6634-6639；L6605-6610 是 `Beyond60Plugin` 分支里的同款记录）；
7. 用 `setState` 更新哨兵文本：加载中 / 已经到底了。

**URL 同步**（`checkScrollPosition` + `updatePageUrl`，L6657、L6686）

滚动时反向遍历 `pageItems`，找到 `scrollY >= page.top` 的最后一项，把 `this.currentPage` 更新为该页并 `history.replaceState` 改写 URL。用 `replaceState` 而非 `pushState`，避免污染浏览器历史（否则用户点后退要退几十次）。

JavBus 额外改 `document.title` 里的 `第N頁`（L6688）。

**`Beyond60Plugin` 分支**

JavDB 对深分页（>60 页）有限制，`Beyond60Plugin`（该插件在源码中**未在主注册表里注册**，只在 `getBean("Beyond60Plugin")` 处被引用）负责用另一套接口绕过限制，返回 `{html, nextUrl, hasMore}` 并提供一个 `createPagination(pageNum, hasMore)` 用于重建分页组件。由于该 bean 可能为 `null`，所有引用点都做了存在性判断（L6601、L5750）。

**`setState`**（L6690）：把哨兵 `className` 设为 `jhs-scroll ${state}`，`textContent` 设为提示文案。状态值有三个：`waterfall-loading`、`waterfall-no-more`、空。

#### 边界与坑

| 问题 | 机制 | 影响 |
| --- | --- | --- |
| 硬上限 60 / 30 页 | `maxPage`（L6598） | 超过后依赖 `Beyond60Plugin`；该插件缺失时瀑布流停止 |
| 月度榜不追加 | `currentHref.includes("month")` 走 Beyond60 分支 | 月度榜分页语义与外站不同 |
| 与排序功能互斥 | `ListPageButtonPlugin.sortItems` 在 `autoPage === YES` 时直接 return（L5916） | 排序后一旦翻页就会乱序，故禁用 |
| URL 只改 page 参数 | `newUrl.searchParams.set("page", ...)` | 其他参数保留 |
| 页码跳转控件默认值 | `addJumpPageControl` 默认填 `currentPage + 1`（L6500） | 暗示"下一页"是常见操作 |
| 重复容器 | JavBus 存在两个 `id="waterfall"` 时 `cleanRepeatId`（L6138）搬移子节点并删重复节点 | 不处理会导致内容错位/丢失 |
| 加载失败无重试 | 单次 `gmHttp.get` 失败即抛，哨兵停在"加载中..." | 用户需手动滚动或刷新触发重试 |
| 滚动事件监听 | `checkScrollPosition` 由外部 scroll 监听调用 | 与 `preloadDistance = 500`（L6531）共同决定提前量 |

### 5.3 缩略图换高清

#### 做什么

JavDB / JavBus 列表页默认给的是低分辨率缩略图，点开才看得到大图。脚本在列表页直接把 `img.src` 改写成高清图 URL，让用户在列表阶段就能看清封面；可选地在鼠标悬停时弹出更大的预览浮层。

#### 怎么触发

- 自动：`ListPagePlugin.handle` 里调用 `replaceHdImg()`（L6080），瀑布流追加后由 MutationObserver 重跑（L6109）。
- 自动：`hoverBigImg === YES` 时同时挂上 `ImageHoverPreview`（L6449-6453）。

#### 怎么实现

`replaceHdImg`（L6411）接受可选的节点列表参数，缺省则用 `coverImgSelector` 全量取样。对每个 `img`：

**幂等护栏**：`img.dataset.hdReplaced !== "true"` 且 `!utils.isHidden(img)`（L6415）。隐藏的图不替换，省流量。

**JavDB 分支**（L6416-6433）：把 URL 里的 `thumbs` 替换为 `covers`：

```js
const newSrc = img.src.replace("thumbs", "covers");
```

随后有一段**冗余逻辑**（L6422-6432）：再取一次 `carNum`，再替换一次 `thumbs → covers`。由于第一次已替换成功，二次替换是空操作。这段代码看起来是历史遗留，无害但无用。

**JavBus 分支**（L6434-6446）：三条正则决定新 URL——

| 正则 | 匹配 | 改写 |
| --- | --- | --- |
| `THUMB_PATH_REGEX` = `/\/(imgs|pics)\/(thumb|thumbs)\//` | 路径含 `/imgs/thumb/` 等 | 替换为 `/$1/cover/` |
| `IMG_EXT_REGEX` = `/(\.jpg|\.jpeg|\.png)$/i` | 扩展名 | 非 `nopic.jpg` 时在扩展名前加 `_b`（大图后缀） |
| `DMM_THUMB_REGEX` = `/ps(\.jpg|\.jpeg|\.png)$/i` | DMM 缩略图 `...ps.jpg` | `ps` → `pl`（DMM 大图后缀） |

同时把原地址存进 `img.dataset.oldSrc`，供后续还原。

**悬停放大**（L6449）：读 `hoverBigImg`，`YES` 时若已有全局 `imageHoverPreviewObj` 则 `bindEvents()` 重绑，否则新建 `ImageHoverPreview({selector})`。该类的实现见第 5.28 节，已知其解绑逻辑有 bug。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 双次替换 | JavDB 分支重复替换一次（L6417 与 L6426），无副作用但多余 |
| `nopic.jpg` 特判 | 站点占位图不追加 `_b`，否则 404 |
| 隐藏图不处理 | `utils.isHidden` 跳过，配合 `visibility` 隐藏模式时是对的，但若卡片先隐藏后显示，需等下一次 `replaceHdImg` 才生效 |
| 高清图 404 无兜底 | 替换后不校验加载成功，失败则卡片显示破图；`dataset.oldSrc` 保留原地址但代码中未用于自动回滚 |
| hover 预览的解绑 bug | `ImageHoverPreview.destroy` 解绑时用了 `this.handleMouseEnter` 而非注册时的箭头包装函数，`removeEventListener` 实际无效，反复创建会累积监听器（L1558-1672 段） |

### 5.4 列表排序

#### 做什么

给列表页加一个"当前排序方式"按钮，点击在 **默认 / 评价人数 / 时间** 三态间循环，脚本按所选方式对当前页卡片重排。用于"先看高分"或"先看新片"。

#### 怎么触发

点击列表页按钮组的 `#sort-toggle-btn`（L5873-5885）。选择结果存 `localStorage.jhs_sortMethod`，跨页面持久。

#### 怎么实现

**三态循环**（L5873-5885）：

```js
newMethod = current && current !== "default"
  ? (current === "rateCount" ? "date" : "default")
  : "rateCount";
```

即 `无 → rateCount → date → default → rateCount → …`。按钮文案随之变为"当前排序方式: 评价人数 / 时间 / 默认"。

**排序执行**（`sortItems`，L5913）

四道前置闸门（任一命中即放弃排序）：

| 闸门 | 行号 | 原因 |
| --- | --- | --- |
| URL 含 `handle` | L5914 | 演员作品页由站点自己的 `?t=` 参数排序 |
| URL 含 `search_advanced` | L5914 | FC2 高级搜索页有独立分页组件 |
| `isSearchPage` | L5916 | 搜索结果按相关性排序，不应打乱 |
| `autoPage === YES` | L5916 | 瀑布流翻页后新内容会接在已排序内容后面，导致整体乱序 |

**稳定排序技巧**：第一次排序前给每张卡片写 `data-original-index`（L5919-5921），选择"默认"时按该索引恢复原始顺序（L5923-5924）。这是纯前端排序实现"可逆"的标准做法。

**两种排序键**：

| 方式 | 取值 | 实现 |
| --- | --- | --- |
| `rateCount` | `.score .value` 文本匹配 `/由(\d+)人/`，取捕获组转 float，无匹配按 0 | L5928-5933 |
| `date` | `.meta` 文本 `new Date(...)` | L5936-5940 |

`rateCount` 匹配的是"由 N 人评价"的中文文案，站点改文案即失效（退化为全 0，排序不变）。`date` 依赖 `new Date` 能解析 `.meta` 的格式（JavDB 是 `2024-01-01`，可解析）。

排序完成后 `$container.empty().append(items)`（L5943），整体重排 DOM。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 只排当前页 | 排序作用于已渲染卡片，不跨页；与瀑布流天然冲突，故被禁用 |
| `date` 排序不稳 | 同一天发行的多部片相对顺序由 `Array.prototype.sort` 的稳定性决定，现代浏览器稳定但依赖 V8 实现 |
| 无匹配评分 | `/由(\d+)人/` 不匹配时按 0 处理，全部卡片会保持原相对顺序 |
| 排序状态与按钮文案可能不同步 | 文案在点击时更新，页面重载后由 `createMenuBtn` 读 `jhs_sortMethod` 重建（L5842） |
| `default` 依赖 `data-original-index` | 若卡片被瀑布流新内容替换（新节点没有该属性），索引缺失，排序退化为按当前 DOM 顺序 |

### 5.5 屏蔽体系（演员 / 标签 / 标题关键词 / 评论关键词）

四类屏蔽源共同构成"我不想再看到的东西"。它们的存储位置、生效范围、解除方式各不相同，是最容易混淆的一组功能，先给总表：

| 类型 | 存储表 | 匹配对象 | 生效范围 | 解除方式 |
| --- | --- | --- | --- | --- |
| 单番号屏蔽 | `car_list`（`status = filter`） | 番号 | 列表页隐藏 / 详情页高亮 | 历史鉴定表删除该条 |
| 演员屏蔽 | `blacklist` + `blacklist_car_list` | `starId` | 列表页按番号隐藏 + 定时任务持续纳入新番号 | 黑名单表删除演员 |
| 标签屏蔽 | `blacklist`（虚拟演员，`starId = "no-" + tag`） | 分类标签 | 该标签下的番号被纳入 `blacklist_car_list` | 黑名单表删除该虚拟演员 |
| 标题关键词 | `filter_keyword_title` | 卡片标题文本 / 番号前缀 | 列表页隐藏 + 打"❌ 关键词屏蔽"角标 | 设置面板删除关键词 |
| 评论关键词 | `filter_keyword_review` | 评论正文 | 详情页评论区过滤 | 设置面板删除关键词 |
| 高亮标签 | `highlighted_tags` | 标签文本 | 列表页标签高亮（不隐藏） | 再点一次星标 |

#### 5.5.1 演员屏蔽

**做什么**：把某个演员加入黑名单，之后他的所有作品（已有的与将来的）在列表页都不再出现。

**怎么触发**：

| 入口 | 位置 | 说明 |
| --- | --- | --- |
| 演员页按钮 | 列表页按钮组 `#addBlacklistBtn`（L5887） | 在 `/actors/xxx` 或 `/star/xxx` 页点"加入黑名单" |
| 标签页按钮 | 同上，但目标是 `/tags` 页 | 生成虚拟演员记录（见 5.5.2） |
| 列表页右键 | 卡片封面右键 → "是否屏蔽番号" | 只屏蔽单番号，非演员（L6291-6310） |

**怎么实现**（`addBlacklist`，L5328-5406）

1. 判定页面类型：`/tags` 页 → 构造虚拟演员（`starId = "no-" + checkTag`、`name = "虚拟演员-" + checkTag`、`allName = ["虚拟演员"]`、`role = movieType = "虚拟演员"`）；否则走 `getActressPageInfo()` 取真实演员信息。
2. 若当前不是第一页，提示"将从第一页开始扫描"。
3. 用 `navigator.locks.request(singleTaskKey, {ifAvailable: true})` 抢全局任务锁；抢不到 → `show.error("当前有定时任务在后台执行中, 无法发起此操作")`。这把"手动屏蔽"与"定时任务"串行化，避免两边同时写库。
4. 调用 `filterActorVideo(actorName, starId, $dom)`（L5743）逐页扫描。
5. 结束后 toast「屏蔽结束,是否跳转到最后一页」，`duration: -1`（常驻直到用户操作）。

**逐页扫描**（`filterActorVideo` → `parseAndSaveFilterInfo`，L5743、L5765）

`filterActorVideo` 是递归的：每轮先 `parseAndSaveFilterInfo` 解析当前页并保存，拿到 `nextPageLink` 后抓下一页 DOM，再递归调用自己。终止条件是 `nextPageLink` 为空。

`parseAndSaveFilterInfo` 的关键设计是**站点自嗅探**（L5768-5772）：

```js
let tempIsJavBus = false, selectorType = "javdb";
if ($dom.text().includes("javbus")) { tempIsJavBus = true; selectorType = "javbus"; }
```

因为抓回来的 HTML 可能是任意站点的（跨域抓取、镜像站），脚本用"页面里有没有 `javbus` 字样"来判断该用哪套选择器。这是把 `getSelector()` 做成带参数（L2277）的原因。

然后：

- JavBus 分支先删掉 `.avatar-box` 的父节点（排除演员卡片）；
- 用 `requestDomItemSelector` 取条目（离屏 HTML 用 `#waterfall .item`）；
- 用 `nextPageSelector` 取下一页链接；
- 若"有下一页但一个条目都没解析到" → 返回 `{nextPageLink: null, lastPublishTime: null}`，**终止而非报错**（L5780-5783）。这是对"深分页被站点限制、返回空页"的软处理。

对每个条目 `getBoxCarInfo` 取番号/URL/发行时间/标题，然后**关键词过滤**（L5789）：

```js
filterKeywordList.find(kw => title.includes(kw) || carNum.startsWith(kw)) || (push到carDataList)
```

即：标题命中关键词、或番号以关键词开头的条目**不纳入**黑名单派生表——因为它们已经会被关键词屏蔽覆盖，避免重复。这是个不易察觉的优化。

最后 `batchSaveBlacklistCarList(carDataList)`（L5798）批量写库，并返回 `lastPublishTime`（取第一个条目的发行时间，作为"该演员最新作品时间"）。

**深分页**（L5750-5758）：JavDB 且 `pageNum > 60` 时同样走 `Beyond60Plugin`。

#### 5.5.2 标签屏蔽（虚拟演员）

**做什么**：不想看某个分类标签（比如"単体作品"）下的所有作品时，把标签加入黑名单，效果与屏蔽演员一致。

**怎么实现**：复用演员黑名单的整套机制，只是把"演员"替换成"标签"。关键在 L5328-5406 的 `addBlacklist` 里：

| 字段 | 真实演员 | 虚拟演员（标签） |
| --- | --- | --- |
| `starId` | 从 URL 取 | `"no-" + checkTag` |
| `name` | 演员名 | `"虚拟演员-" + checkTag` |
| `allName` | 演员所有别名 | `["虚拟演员"]` |
| `role` | `actor` / `actress` | `"虚拟演员"` |
| `movieType` | `censored` / `uncensored` | `"虚拟演员"` |
| `url` | 演员页 | 标签页 |

用 `"no-"` 前缀而非另建一张表，好处是列表页过滤逻辑完全不用改（`blacklist` 表结构统一），坏处是 `role` 字段出现第三个值，任何 `role === "actor" ? A : B` 的写法都会把"虚拟演员"归到 B 分支（即女演员）。这在列表页角标上表现为标签屏蔽显示成"♀️ 女演员屏蔽"（L6180 的 `targetMap` 选择），算是一个语义瑕疵。

#### 5.5.3 标题关键词屏蔽

**做什么**：把一批关键词加入黑名单，标题命中（或番号以之开头）的作品在列表页隐藏。

**怎么触发**：

| 入口 | 说明 |
| --- | --- |
| 设置面板 | `filter-panel` 里增删关键词 |
| 详情页右键 | 选中标题文本 → 右键 → "是否将 '...' 加入标题关键词?"（`FilterTitleKeywordPlugin`，L4954-4978） |

**怎么实现**（详情页右键路径，L4954-4978）

触发条件：当前是详情页或 FC2 页，且 `enableTitleSelectFilter === YES`。目标选择器：JavDB 是 `.title strong, .current-title`，JavBus 是 `h3`。用户右键（`utils.rightClick`）后：

1. 取 `window.getSelection().toString()`；
2. 用 `utils.q` 弹确认框，位置是鼠标 `clientY + 80`；
3. 确认后 `saveTitleFilterKeyword(text)` → `window.refresh()` → `utils.closePage()`。

关闭当前页是刻意设计：屏蔽词生效需要重查列表，而详情页往往是从列表弹窗打开的，关掉自然回到列表。

**匹配逻辑**在列表页（L6208-6236）：`title.includes(kw) || carNum.startsWith(kw)`。后者让用户可以只输入番号前缀（如 `SSIS`）来屏蔽整个系列。

**存储**：`filter_keyword_title` 表，`saveTitleFilterKeyword`（L577）/ `getTitleFilterKeyword`（L599）。

#### 5.5.4 评论关键词屏蔽

**做什么**：评论区里出现某些词的评论自动不显示（常见用途：过滤掉"求资源""加微信"这类垃圾评论）。

**怎么触发**：

| 入口 | 说明 |
| --- | --- |
| 详情页右键 | 在评论正文上选中文本 → 右键 → 加入评论关键词（`ReviewPlugin.rightClickFilter`，L4940） |
| 设置面板 | `filter-panel` 里增删 |

**怎么实现**（L4940-4951）

条件同样是 `enableTitleSelectFilter === YES`（与标题关键词共用一个开关）。目标选择器是 `.review-content`。确认后 `saveReviewFilterKeyword(text)`，提示"操作成功, 刷新页面后生效"。

**过滤时机**在渲染阶段（`displayReviews`，L4930-4938）：

```js
if (reviewKeywordList.some(keyword => item.content.includes(keyword))) return;
```

命中即 `return`，该条评论不渲染。同时把正文里的 `ed2k://|file|...|` 链接正则清洗掉（L4934），因为这类链接在评论里常是钓鱼/广告。

注意：**过滤在渲染时而非请求时**，所以"加载更多"分页拿到的总数里仍包含被过滤的评论，页面会显示"共 N 条"但实际渲染少于 N 条。

#### 5.5.5 标签高亮

**做什么**：标记"我关心的标签"（比如某题材），列表页出现这些标签时高亮显示。与屏蔽相反，它是正向筛选辅助。

**怎么触发**：

| 入口 | 说明 |
| --- | --- |
| 标签悬停 | 鼠标移到列表页任意 `a.tag` 上，出现 ★ 按钮，点击切换高亮（L3152-3176） |
| 设置面板 | 配置高亮数量与颜色（`highlightedTagNumber` 默认 1、`highlightedTagColor` 默认 `#ce2222`） |

**怎么实现**（`FoldCategoryPlugin.highlightTag`，L3144-3177）

页面加载时先按已存的高亮标签给 DOM 打 `highlighted` 类（L3146-3150）：

```js
$(`#tags a.tag:contains(${text})`).addClass("highlighted");
```

同时匹配 `#tags a.tag` 与 `.tags a.tag` 两套选择器（侧栏标签区与卡片标签区）。

悬停时动态插入 `<button class="highlight-btn">★</button>`，移出时 `fadeOut` 后 `remove()`（L3152-3160）——**不常驻 DOM**，避免污染卡片的点击区域。

点击时（L3161-3176）：`stopPropagation` + `preventDefault`（否则会触发标签本身的跳转），克隆节点去掉按钮后取文本，用 `/\s*\(\d+\)$/` 去掉末尾的数量后缀（标签文本形如 `単体作品 (1234)`），然后在 `highlighted_tags` 里 toggle，并 `setHighlightedTags` 持久化。

#### 边界与坑（屏蔽体系整体）

| 问题 | 机制 | 影响 |
| --- | --- | --- |
| 屏蔽演员耗时长 | 逐页递归 + 每页 `setTimeout 500ms`（L5735） | 上百页的演员需要数分钟，期间提示"请不要关闭窗口" |
| 屏蔽任务与定时任务互斥 | `navigator.locks` + `ifAvailable` | 同时只能有一个写库任务 |
| 空页即终止 | `parseAndSaveFilterInfo` 返回 null 链接（L5780） | 深分页限制时静默停下，用户不知道少扫了几页 |
| 关键词与演员屏蔽重复 | 派生表写入前先过滤关键词命中项（L5789） | 避免同一番号被两条规则重复覆盖 |
| 屏蔽只影响列表页 | `filterMovieList` 是唯一消费点 | 详情页仍可访问被屏蔽的影片，只是按钮显示"已屏蔽" |
| 虚拟演员的 role 污染 | `role = "虚拟演员"` 落到 `else` 分支 | 标签屏蔽在角标上显示为女演员屏蔽 |
| 关键词匹配大小写 | 列表页角标匹配会把两边都转小写（L6210），不区分大小写；只有"屏蔽演员时顺带过滤派生表"那条路径（L5789）是区分大小写的 | 想让两条路径行为一致，关键词应按小写填写 |
| 无「解除单番号屏蔽」快捷入口 | 只能从历史鉴定表删除 | 屏蔽是"重"操作，确认框是唯一防线 |
| 右键菜单被浏览器拦截 | `utils.rightClick` 内 `preventDefault` | 在卡片上无法用浏览器原生右键菜单（复制图片地址等） |

### 5.6 分类折叠

#### 做什么

JavDB 分类页顶部的筛选条件区（标签云、番号区间等）占很大高度，折叠后可以把首屏让给影片列表。

#### 怎么触发

- 自动：列表页加载后插入 `#foldCategoryBtn`（L3136-3138）。
- 手动：点击按钮，或按折叠热键 `foldCategoryHotKey`。

#### 怎么实现

`FoldCategoryPlugin.handle`（L3133-3142）只在列表页且非 `search_advanced` 时工作：

1. `highlightTag()` 处理标签高亮（5.5.5）；
2. `utils.loopDetector` 等 `#waitCheckBtn` 出现（说明按钮组已注入），再 `createFoldBtn()`；
3. 自动展开所有已折叠的 `#tags .tag-category .tag-expand`（L3139-3141）——**反直觉但有意**：分类页默认折叠成几行，脚本先全展开，再让用户用统一的"折叠"按钮控制，避免两套折叠状态打架。

`createFoldBtn`（L3178-3204）：

- 收集已选分类文本（`#tags dl div.tag.is-info`，去掉所有换行与空格）拼成 `checkTagStr`，为空则不建按钮；
- 在 `.tabs` 里追加一个显示"已选分类: xxx"的区块；
- 若存在 `h2.section-title`（高级搜索页布局）则把按钮插到那里，并把折叠目标改为 `section > div > div.box`；
- 折叠状态存 `localStorage.jhs_foldCategory`（`"yes"`/`"no"`），按钮文案与图标随之切换（折叠 ↔ 展开，`icon-angle-double-up` ↔ `icon-angle-double-down`）；
- URL 含 `noFold=1` 时**不折叠**（L3193），给用户一个"强制展开"的逃生口。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 只在列表页 | `window.isListPage` 不成立时整段跳过 |
| 依赖按钮组先注入 | 用 `loopDetector` 等 `#waitCheckBtn`，超时 10s 后放弃，此时无折叠按钮 |
| 状态与 URL 冲突 | `noFold=1` 优先于 localStorage 状态 |
| 折叠目标是推断的 | 普通页折 `#tags`，`h2.section-title` 存在时折 `section > div > div.box`，两套布局靠元素存在性区分 |

### 5.7 列表页按钮组

#### 做什么

在列表页顶部注入 7 个按钮（JavDB 上分两行排：状态/黑名单一行，工具类一行），把常用操作提到一级入口：打开待鉴定、打开已收藏、加入黑名单、一键屏蔽所有作品、新作品检测、演员黑名单、排序。

#### 怎么触发

自动注入（`ListPageButtonPlugin.createMenuBtn`，L5816）。

#### 怎么实现

**注入位置**因站点与页面类型而异（L5818-5856）：

| 站点 / 页面 | 插入点 | 行号 |
| --- | --- | --- |
| JavDB 普通列表 | `.main-tabs, .tabs` | L5820 |
| JavDB 演员页 | `.toolbar, .section-addition` 的**最后一个** | L5822 |
| JavDB `/tags` 页 | 同上 + `loopDetector` 轮询 `#jhs-check-tag` | L5828 |
| JavDB 高级搜索 | `h2.section-title` | L5841 |
| JavBus | `.masonry` 的父节点，`prepend` | L5855 |

**黑名单按钮的三种文案**（L5820-5839）：

| 场景 | 文案 | 颜色 |
| --- | --- | --- |
| 默认 | 加入黑名单 | `#d22020` |
| 演员已在黑名单 | 已加入黑名单 | `#885d5d` |
| `/tags` 页标签已在黑名单 | 已加入黑名单 | `#885d5d` |

`/tags` 页的判定是异步的：先用 `loopDetector` 等 `#jhs-check-tag` 元素（该元素由站点或脚本异步写入，携带当前标签名），拿到标签名后拼 `starId = "no-" + checkTag` 查黑名单。

**按钮**（L5843 的 HTML 模板）。注意这些按钮是**条件渲染**的：`#addBlacklistBtn`/`#filterAllVideo` 只在演员页（JavDB `/actors/`、JavBus `/star/`）或 JavDB `/tags` 页出现；`#blacklistBtn` 在 JavDB 恒有、在 JavBus 仅在非演员页出现；`#sort-toggle-btn` 在搜索页与 `search_advanced` 页不渲染。因此单页最多 7 个，实际常在 4-6 个之间：

| id | 文案 | 颜色 | 绑定的动作 |
| --- | --- | --- | --- |
| `#waitCheckBtn` | 打开待鉴定 | `#56c938` | `openWaitCheck`（L5946）→ 打开前 `waitCheckCount`（默认 5）个未鉴定条目 |
| `#waitDownBtn` | 打开已收藏（列表页过滤后会被 `filterMovieList` 改写为 `打开已收藏 (N)`，L6261） | `#2caac0` | `openFavorite`（L5965）→ 按 `createDate` 排序（`randomOpenWaitDown` 打开则随机）开前 `waitCheckCount` 个 |
| `#addBlacklistBtn` | 加入黑名单 / 已加入黑名单 | `#d22020` / `#885d5d` | `BlacklistPlugin.addBlacklist` |
| `#filterAllVideo` | 一键屏蔽所有作品 | `#e8ab39` | 确认后 `filterAllVideo(actorName)` |
| `#newVideoBtn` | 新作品检测 (N) | `#2c6cc0` | `NewVideoPlugin.openDialog` |
| `#blacklistBtn` | 演员黑名单 | `#34393f` | `BlacklistPlugin.openBlacklistDialog` |
| `#sort-toggle-btn` | 当前排序方式: X | `#8783ab` | `sortItems` |

**一键屏蔽**（L5890-5911）的行为值得单说：它取当前页演员名（JavDB 用 `.actor-section-name`，JavBus 用 `.avatar-box .photo-info .pb10`，取文本逗号分割的第一段），确认后调 `blacklistPlugin.filterAllVideo(actorName)`——注意这是**不带 `starId`** 的版本，只把当前列表（含后续分页）的番号写入 `car_list`（`status = filter`），**不建演员黑名单记录**。因此它不会持续追踪该演员的新作品，只是一次性批量屏蔽。

`filterAllVideo`（L5703）与 `filterActorVideo` 的差别：

| 维度 | `filterAllVideo` | `filterActorVideo` |
| --- | --- | --- |
| 是否建黑名单 | 否 | 是 |
| 写入哪张表 | `car_list` | `blacklist_car_list` |
| 番号已存在时 | `getCar` 命中则 `continue`（L5720） | 交给 `batchSaveBlacklistCarList` 三段判定 |
| 分页间隔 | `setTimeout 500ms`（L5735） | 无显式间隔 |

**注入结束**后调 `NewVideoPlugin.showNewVideoCount()` 刷新新作品角标（L5857-5858）。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 页面无对应容器 | 各分支都假设插入点存在；若站点改版删掉 `.main-tabs`，按钮组整体消失（无兜底） |
| `sortItems` 与瀑布流冲突 | 见 5.4 |
| 一键屏蔽取不到演员名 | `$actor.length === 0` → `show.error("获取演员名称失败")` 并中止 |
| 一键屏蔽慢 | 每页间隔 500ms，页数多时耗时长 |
| 按钮重复注入 | 无守卫；若 `createMenuBtn` 被调两次会出现两组按钮。依赖 `handle` 只跑一次 |

### 5.8 跳页控件

#### 做什么

在分页条上追加一个"页码输入框 + 跳转按钮"，直接跳到第 N 页，不用一页页点。

#### 怎么触发

自动注入（`ListPagePlugin.addJumpPageControl`，L6491）。瀑布流追加内容时由 MutationObserver 重跑（函数内先判 `#gemini-jump-page-control` 是否已存在）。

#### 怎么实现

1. 幂等：`$("#gemini-jump-page-control").length > 0` 直接 return（L6492）；
2. 前置条件：必须存在 `.pagination-link.is-current`（当前页高亮项），否则说明该页没有分页条，不注入（L6493）；
3. 当前页码从 URL 的 `page` 参数取，**输入框默认填 `currentPage + 1`**（L6494-6500）；
4. 构造 `<li id="gemini-jump-page-control">` 包住 `<input type=number>` + `<button>跳转`，追加到 `.pagination-list`；
5. 跳转逻辑 `jumpToPage`（L6508-6517）：`parseInt` 校验，非法则 `focus()` 回输入框；合法则用 `URL` 对象 `searchParams.set("page", n)` 后整页跳转；
6. 回车（`keypress` 且 `which === 13`）与点击等效（L6519-6524）。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 整页刷新 | 用 `window.location.href` 跳转而非前端路由，JavDB 是多页应用，无法避免 |
| 只在有分页条时出现 | 单页结果、搜索页无分页条时不注入 |
| 输入非数字 | `type=number` 已有浏览器层校验，脚本再 `isNaN` 双保险 |
| 页数上限不校验 | 输入 9999 会被接受，由站点返回 404 或空页 |
| `id` 前缀是 gemini | 遗留命名（非 jhs 前缀），排查时注意 |

### 5.9 详情页按钮组

#### 做什么

在影片详情页的标签栏旁注入一组操作按钮：屏蔽 / 收藏 / 已下载 / 已观看 / 磁力搜索 / 磁力质量过滤 / 字幕搜索 / 迅雷字幕。四个状态按钮会随当前状态变色变文案，形成"一眼看出这部片处于什么状态"的面板。

#### 怎么触发

自动注入（`DetailPageButtonPlugin.createMenuBtn`，L4016）。仅在详情页（JavDB URL 含 `/v/`；JavBus 页面存在 `#magnet-table`）执行。

#### 怎么实现

**按钮组 DOM**（L4016-4054）

插入位置：

| 站点 | 插入点 | 方式 |
| --- | --- | --- |
| JavDB | `.tabs` | `after` |
| JavBus | `#mag-submit-show` | `before` |

八个按钮：

| 选择器 | 文案 | 作用 |
| --- | --- | --- |
| `#favoriteBtn` | ⭐ 收藏 | 标记收藏 |
| `#filterBtn` | 🚫 屏蔽 | 屏蔽单番号 |
| `#hasDownBtn` | 📥️ 已下载 | 标记已下载 |
| `#hasWatchBtn` | 🔍 已观看 | 标记已观看 |
| `#magnetSearchBtn` | 磁力搜索 | 打开三引擎聚合面板（5.12） |
| `#enable-magnets-filter` | 过滤磁力 | 只看高清磁力（5.10） |
| `#search-subtitle-btn` | 搜索字幕 | SubtitleCat 检索（5.11） |
| `#xunLeiSubtitleBtn` | 迅雷字幕 | 迅雷字幕接口检索（5.11） |

按钮文案内嵌当前热键字母，形如 `⭐ 收藏 (s)`，热键从设置读取后拼接。

**状态渲染**（`showStatus`，L4056-4092）

对四个状态按钮逐一处理：

| 当前状态 | 文案 | 视觉 |
| --- | --- | --- |
| 命中 | `🚫 已屏蔽` / `⭐ 已收藏` / `📥️ 已标记下载` / `🔍 已标记观看` | `opacity: 1` + `filter: brightness(1.2)` |
| 未命中（该番号已有状态） | 原名 + 热键括号 | `opacity: 0.35` + `filter: grayscale(0.6)` |
| 未命中（该番号无任何状态） | 原名 + 热键括号 | 四个按钮都是 `opacity: 1` + `filter: none`（L4088-4090） |

这是"点亮 / 灰掉"式状态表达：命中的按钮明亮，未命中的按钮灰暗（**前提是该番号在 `car_list` 里已有某条状态**；完全没记录时四个按钮都保持正常亮度，看不出区别）。比"改文案"更省认知成本，也让四个按钮在视觉上形成一行"进度条"。

**四态写入**（L4093-4131）

`favoriteOne`（L4093）、`hasDownOne`（L4106）、`hasWatchOne`（L4119）三者结构完全一致：

```js
await storageManager.saveCar({ carNum, url, names, actionType: X, publishTime });
this.showStatus(carNum);
window.refresh();
utils.closePage();
```

顺序要点：**先写库 → 再刷新本页状态 → 再通知其他标签页 → 最后关页**。关页放在最后，保证写入一定完成；`utils.closePage()` 只在实际是弹窗打开时才关（依据 `needClosePage` 设置，L903）。

**屏蔽确认**（`filterOne`，L4213-4243）

与其他三个不同，屏蔽走确认流程：

- 若调用方传 `noAlert === true`（列表页右键路径、或第二次按屏幕屏蔽热键）则直接 `saveCar` 后 `layer.closeAll()`；
- 否则 `utils.q` 弹确认，确认后才写库；
- 用 `answerCount` 做"第二次不再确认"的快速屏蔽：热键处 `answerCount >= 2 ? filterOne(null, !0) : filterOne(null)` 后自增（L4279-4282），初始值 1（L4003），确认或取消回调里重置为 1（L4228 / L4241）。因此连按两次热键＝跳过确认直接屏蔽。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 依赖 `.tabs` / `#mag-submit-show` | 站点改版删掉这两个容器，按钮组整体消失 |
| 已屏蔽状态仍可再次点击 | `saveCar(filter)` 对重复屏蔽会 `show.error("xxx 已在屏蔽列表中")`，由底层 `_handleSingleCar` 拦截（L235-299），UI 不做前置禁用 |
| 关页策略 | `needClosePage` 默认逻辑见 `utils.closePage`（L902），非弹窗打开的页面不会被关闭 |
| 详情页刷新状态不自动 | 状态只在 `handle` 时读一次；跨标签页改动由 `BroadcastChannel` + `window.refresh()` 触发整页刷新 |
| 磁力过滤按钮可能被隐藏 | 无高清磁力时 `#enable-magnets-filter` 加 `.do-hide`（JavDB L3097、JavBus L3114） |

### 5.10 磁力质量过滤与高亮

#### 做什么

一部片的磁力列表往往有几十条，混杂着不同分辨率、有无字幕、有无广告的版本。脚本按关键词识别"高质量磁力"，把低质量条目隐藏只留高质量的，并把 4K 条目标红。

#### 怎么触发

- 自动：详情页加载后由 `DetailPageButtonPlugin` 调用 `HighlightMagnetPlugin.doFilterMagnet`（L3078，内部依次跑 `handleDb` 与 `handleBus`）。该类**没有** `handle` 方法，不在插件注册表里作为独立插件被调。
- 手动：点 `#enable-magnets-filter` 按钮切换"只看高质量"。

#### 怎么实现

**识别关键词**（`handleDb` L3086、`handleBus` L3101 各声明一份，内容相同）：

```js
const HIGH_QUALITY_KEYWORDS = ["4k", "-c", "-u", "-uc"];
```

| 关键词 | 含义 |
| --- | --- |
| `4k` | 4K 分辨率 |
| `-c` | 中文字幕（chinese） |
| `-u` | 无码（uncensored） |
| `-uc` | 无码 + 字幕 |

这些后缀是磁力文件名里的约定标记（如 `ABC-123-UC.mp4`），命中任一即视为高质量。

**JavDB 路径**（`handleDb`，L3082-3098）

取 `#magnets-content .name` 逐个判断：

1. 转小写后检查是否命中关键词；
2. 命中 `4k` 的条目文本色设为 `#f40`（橙红），区别于其他高质量条目的默认色；
3. 向上三级父元素加 `.magnet-row` 定位行，命中高质量时再加 `.high-quality` 类；
4. 若页面上**至少有一条**高质量磁力 → 隐藏所有非高清行（`$("#magnets-content .magnet-row").not(".high-quality").hide()`）；
5. 若**一条都没有** → 给 `#enable-magnets-filter` 加 `.do-hide`（按钮本身不显示，因为没有可过滤的东西）。

**JavBus 路径**（`handleBus`，L3099-3116）

用 `utils.loopDetector` 等 `#magnet-table td a` 出现（JavBus 磁力表是异步渲染的），然后对每个磁力链接的判断**多一个条件**：

```js
isHighQuality = matchesKeyword(linkText) || secondLink.includes("字幕");
```

即 JavBus 上"第二个链接文本含'字幕'"也算高质量——因为 JavBus 把"字幕"标注放在单独的链接里而不是文件名后缀。这里也是"至少一条高质量才隐藏其余行"，一条都没有则给按钮加 `.do-hide`。

**手动切换**（`showAll`，L3117-3122）

点按钮时 JavDB 对 `#magnets-content .item`、JavBus 对 `#magnet-table tr` 逐行 `show()`，恢复全部显示。注意这里**不隐藏**行，只是显示；再次点击的行为在 `DetailPageButtonPlugin` 绑定处做成"一次性展开"，没有做开关式的双向切换。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 关键词是硬编码 | 判定 `["4k","-c","-u","-uc"]` 不可配置，站点/压制组换命名规则即失效 |
| 前缀匹配非精确 | `includes` 判定，`-cu` 之类的变体可能误判 |
| 三级父元素硬编码 | `parent().parent().parent()`（L3090），DOM 层级一变就加错节点 |
| 只隐藏不删除 | 用 `hide()`，DOM 里仍在，可通过开发者工具看到 |
| 无法反向切换 | 展开后要恢复过滤需刷新页面 |
| JavBus 异步竞态 | 依赖 `loopDetector`（20ms 轮询、10s 超时，L916），超时后不处理 |

### 5.11 字幕获取（迅雷 + SubtitleCat）

#### 做什么

给详情页提供两条字幕检索通路：迅雷字幕接口（国内资源多，直接下载 .ass/.srt）与 SubtitleCat（多语言，网页检索）。找到后可预览再下载。

#### 怎么触发

| 入口 | 按钮 / 页面 | 说明 |
| --- | --- | --- |
| 详情页 | `#xunLeiSubtitleBtn` | 按番号查迅雷字幕 |
| 详情页 | `#search-subtitle-btn` | 打开 SubtitleCat 检索页 |
| 独立站点 | `subtitlecat.com` 域名 | 自动注册 `SubTitleCatPlugin`（L10326） |

#### 怎么实现

**迅雷字幕检索**（`searchXunLeiSubtitle`，L4132-4212）

请求：

```
https://api-shoulei-ssl.xunlei.com/oracle/subtitle?gcid=&cid=&name={carNum}
```

`gcid` 与 `cid` 传空，只按番号模糊匹配。

结果用 **Tabulator** 渲染成三列表格：文件名 / 类型 / 操作。操作列每行两个按钮：

- **预览** → `previewSubtitle`（L4304）；
- **下载** → `gmHttp.get(url)` 拿文本 → `utils.download(text, filename)` 落地文件。

无结果时 `show.error("迅雷中找不到相关字幕!")`。

**字幕预览**（`previewSubtitle`，L4304-4337）

先按 URL 后缀判断，只有 `.ass` / `.srt` 才预览，其余 `show.error("仅支持预览ASS和SRT字幕文件")`。用 `layer` 弹层（`80%` × `80%`，标题 `ASS字幕预览 - {name}` / `SRT字幕预览 - {name}`，按钮 `["下载", "关闭"]`，深色底 `#1E1E1E`、`Consolas` 等宽、`white-space:pre-wrap`）：

- 取 `gmHttp.get(url)` 全文按 `\n` 切行；
- 每行前面加右对齐的行号（`padStart(String(lines.length).length, " ")`），行号用 `#AAA` 着色（L4315-4319）；
- "下载"按钮直接 `utils.download(resText, name2)`。

注意它**不解析** ASS 的 `[Events]` / `Format:` 段，也不剥 `{...}` 样式覆盖块、不解析 SRT 的序号/时间行结构——两种格式都是原样全文加行号显示。这是唯一一处涉及字幕文件内容的代码，纯字符串处理，无第三方库。

**SubtitleCat 检索**（`SubTitleCatPlugin`，L2886-2902）

`handle`（L2890-2901）不是空实现，做四件事：隐藏站内 `.t-banner-inner` 横幅与 `#navbar`；按 URL 的 `?search=` 关键词过滤 `.sub-table tr td a` 命中行（不命中的行 `hide()`）；一条都没命中时 `show.error("该番号无字幕!")`；把 `.sec-title` 开头数字改写为实际可见条数。它只在 `subtitlecat.com` 域名下由启动流程按 hostname 注册，作用是**站点适配垫片**：把外部检索页收敛到只看当前番号的结果，实际检索仍由 `#search-subtitle-btn` 打开外部页面完成。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 迅雷接口无鉴权 | 接口公开但无文档，随时可能变更或限流 |
| 只按番号搜 | `name={carNum}`，不区分具体版本/时长，可能返回不匹配的字幕 |
| 编码假设 UTF-8 | 不处理 GBK/BIG5 字幕，中文乱码时无法自动转码 |
| 预览是纯文本 | 不渲染 ASS 的定位/字体/特效，只按顺序列文本 |
| 下载走内存 | `gmHttp.get` 全文进内存再 `Blob`，超大字幕（>几 MB）会短暂卡顿 |
| SubtitleCat 插件只做收敛 | 仅隐藏横幅、按关键词过滤结果行、改写计数，不提供站点内其他增强（L2890-2901） |

### 5.12 磁力三引擎聚合

#### 做什么

JavDB 私有 API 或站内磁力不够用时，从三个外部磁力站（U9A9 / U3C3 / Sukebei）聚合搜索结果，在一个面板里切换查看，一键复制/跳转磁力。

#### 怎么触发

详情页点 `#magnetSearchBtn`（磁力搜索），进入 `createMagnetHub` 渲染的面板（L8637）。

#### 怎么实现

**三个引擎**（L8607-8636 构造函数）：

| 引擎 | URL 模板 | 解析器 |
| --- | --- | --- |
| U9A9 | `https://u9a9.com/?type=2&search={keyword}` | `parseU3C3` |
| U3C3 | `https://u3c3.com/?search2=a8lr16lo&search={keyword}` | `parseU3C3` |
| Sukebei | `https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}` | `parseSukebei` |

U9A9 与 U3C3 共用解析器，因为它们页面结构同源（都是同一套模板）。

**关键词清洗**（L8639）：`keyword.replace("FC2-", "")`——FC2 作品在磁力站的命名不带 `FC2-` 前缀，去掉后命中率更高。

**面板构造**（`createMagnetHub`，L8637-8670）：

1. 渲染三个 `.magnet-tab` 标签页；
2. 从 `localStorage.jhs_magnetHub_selectedEngine` 读上次选中的引擎；无缓存则默认第 0 个；
3. 点击标签切换 `active` 类，同步更新 `#targetBox` 的 `href`（外部打开对应站点搜索页）；
4. 触发 `searchEngine` 拉取当前引擎结果。

**单引擎检索**（`searchEngine`，L8671-8693）：

```js
const cacheKey = `${engine.name}_${keyword}`;
sessionStorage.getItem(cacheKey);   // 只读不判，缓存实际未复用
```

随后 `GM_xmlhttpRequest` 直连目标站（带 `Referer` 与 `User-Agent` 伪装），成功后用对应解析器转成 `[{title, magnet, size, date}]`，渲染成列表；解析失败与请求失败分别渲染 `.magnet-error` 提示，文案不同。

**结果展示**（`displayResults`，L8694-8744）：每条渲染成 `.magnet-result`，含标题（指到磁力链接）、`大小: X` / `日期: Y`（缺省显示"未知"）、两个按钮——`.copy-btn`（复制链接，成功与否都走 `showCopiedFeedback`：加 `.copied`、文案变"已复制"、2000ms 后还原，L8722-8728）与 `.down-115`（115 离线下载，转发到 `WangPan115TaskPlugin.handleAddTask`，L8709-8720）。空结果时插入 `.magnet-error` "没有找到相关结果"（L8721）。

**备用解析器**（`parseBTSOW`，L8745-8776）：定义了 BTSOW 站的解析逻辑，但**没有对应的引擎配置项**——它是一段未启用的死代码，可能为将来扩展预留。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| sessionStorage 缓存失效 | 只 `getItem` 不判断返回值（L8673），每次仍发请求 |
| 三站可能全部失效 | 站点关停/换域名后解析器全返回空，面板只剩错误提示 |
| 无并发控制 | 切标签连续点击会并发多个请求，无 `AsyncQueue` |
| 解析器强耦合 DOM | `parseU3C3`（L8777-8793）/ `parseSukebei`（L8794-8810）依赖具体选择器，站点改版即断 |
| 只有复制无直接下载 | 不调 115/aria2，需用户复制到下载器 |
| `parseBTSOW` 死代码 | 无引擎引用，仅占体积 |
| @connect 覆盖 | 依赖 metadata 的 `@connect u3c3.com / u9a9.com / sukebei.nyaa.si / btsow.lol`，缺失则被 TM 拦截 |

### 5.13 定时任务引擎

#### 做什么

在后台按设定间隔自动完成三件"重活"：刷新黑名单演员的作品、同步 JavDB 收藏的演员列表、检测收藏演员的新作品。用户不必手动点，列表页开着就自动跑。

#### 怎么触发

| 条件 | 说明 |
| --- | --- |
| 自动 | `TaskPlugin.handle`（L9484）→ `doTask`，条件是**当前页是列表页** |
| 自动循环 | `doTask` 的 `finally` 里 `setTimeout(..., 3e5)` 再调 `doTask`（5 分钟一轮） |
| 手动 | 新作品面板里的"检查收藏演员"/"检查新作品"按钮 |
| 互斥 | `navigator.locks.request(singleTaskKey, {ifAvailable: true})` |

#### 怎么实现

**配置加载**（`loadConfig`，L9522）：

| 字段 | 默认 | 作用 |
| --- | --- | --- |
| `checkConcurrencyCount` | 2 | 并发请求数上限 |
| `checkRequestSleep` | 100 | 每次放行的间隔（ms） |
| `checkBlacklist_intervalTime` | 12 | 黑名单刷新间隔（小时） |
| `checkBlacklist_ruleTime` | 8760 | 演员停更多久后不再追踪（小时 = 1 年） |
| `checkFavoriteActress_IntervalTime` | 24 | 收藏演员同步间隔（小时） |
| `checkNewVideo_intervalTime` | 12 | 新作品检测间隔（小时） |
| `checkNewVideo_ruleTime` | 8760 | 新作品追踪的有效期（小时） |

**主循环**（`doTask`，L9492-9521）

```
if (!isListPage) return;        // 整段被 if (isListPage) { ... } 包住（L9493）
loadConfig();                   // 并取 OtherSitePlugin.getJavDbUrl()（L9495）
navigator.locks.request(singleTaskKey, {ifAvailable: true}, async lock => {
  if (!lock) return;            // 已有任务在跑，本轮放弃
  if (enableCheckBlacklist === yes) await checkBlacklist();
  if (!isJavBus) {              // 收藏演员同步与新作品检测只在 JavDB 侧跑
    if (enableCheckFavoriteActress === yes && 距上次超过间隔 && 已登录) await checkFavoriteActress();
    if (enableCheckNewVideo === yes) await checkNewVideo();
  }
});
finally: setTimeout(doTask, 3e5);
```

三个检查**严格串行**（`await` 依次），因为都会写 `car_list` / `blacklist_car_list` / `favorite_actresses`，并发写会互相覆盖。另外收藏演员同步与新作品检测都读 JavDB 的 `collection_actors`，所以在 JavBus 上会被整段跳过（`if (!isJavBus)`，L9502-9509）。

**并发控制**（`limitConcurrency`，L9460-9478）

一个手写的"池"：每次投递任务前检查活动数是否达到 `checkConcurrencyCount`，达到则 `Promise.race` 等任一完成，再 `utils.sleep(checkRequestSleep)` 节流后继续。日志里打印剩余任务数。

**间隔判定**（`isUnnecessaryCheck`，L9479-9483）

```js
if (getHourDifference(lastTime) < interval) return true;  // 跳过
```

`lastTime` 存在 `localStorage`：`jhs_time_checkBlacklist` / `jhs_time_checkFavoriteActress` / `jhs_time_checkNewVideo`（L9453-9455）。`interval` 缺失时抛 `"未传入checkIntervalTime"`。

**1. 黑名单刷新**（`checkBlacklist`，L9537-9590）

1. 取黑名单全部演员，按 `createTime` **倒序**（新加的演员优先检查）；
2. 非手动触发且未到间隔 → `clog.debug` 跳过；
3. **同域名校验**：演员 URL 的 host 必须与当前站点一致，否则跳过（JavBus 名单在 JavDB 页面上抓不了）；
4. 若 `lastPublishTime` 距今超过 `checkBlacklist_ruleTime`（8760 小时）→ 视为**已停更**，跳过并记录原因；
5. `limitConcurrency` 内：`gmHttp.get(url)` → `htmlTo$dom` → `storageQueue.addTask(() => BlacklistPlugin.parseAndSaveFilterInfo(...))`；
6. 完成后 `updateBlacklistItem` 写回 `checkTime` 与 `lastPublishTime`；
7. 全部结束 `waitAllFinished()` → 写 `localStorage` 时间戳 → `BlacklistPlugin.resetBtnTip()`。

`storageQueue` 是 `AsyncQueue`（L3617）实例，保证写库串行——这是防止 `localforage` 并发写导致数据错乱的最后一道锁。

**2. 收藏演员同步**（`checkFavoriteActress`，L9591-9601）

抓 `{javDbUrl}/users/collection_actors`，`scrapeActorInfo`（L9602-9635）递归分页解析：

- 条目选择器 `#actors .actor-box a`；
- 取 `title` / `href` / `img`；
- `starId` 取 URL 末段；
- `.info` 文本含"無碼" → `actressType = "uncensored"`，否则 `"censored"`；
- 递归 `.pagination-next`。

每页结果 `addFavoriteActressList` 写入，最后 `resetBtnTip`。

**3. 新作品检测**（`checkNewVideo`，L9636-9685）

1. 收藏演员按 `newVideoList.length` + `lastPublishTime` 排序（作品多、更新时间近的优先）；
2. 间隔判定；
3. 逐演员抓 `{javDbUrl}/actors/{starId}?t=d`（`t=d` 是"按发布日期排序"）；
4. `parsePage`（L9686）解析条目，`checkOneNewVideo`（L9718）对比已有 `newVideoList`，新增的推入；
5. 结束后 `NewVideoPlugin.loadData()` + `resetBtnTip()`。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 只在列表页跑 | `!window.isListPage` 直接 return，用户停在详情页时任务不推进 |
| 5 分钟固定轮询 | `setTimeout 3e5` 不随设置变化，是"检查是否需要跑"的频率，不是"执行"的频率 |
| 间隔判断依赖本地时间 | 系统时间跳变会导致任务提前或长期不跑 |
| 黑名单同域名限制 | JavBus 名单在 JavDB 页面无法刷新，需在两个站点各开一次 |
| 停更 1 年即弃 | `ruleTime = 8760` 小时后该演员不再检查，设置项可改 |
| 未登录时静默 | `checkFavoriteActress` 需登录，未登录时该步被跳过（不报错） |
| 与手动屏蔽抢锁 | 两者共用 `singleTaskKey`，手动屏蔽期间定时任务让位，反之亦然（L5336 与 L9495） |
| 无「立即停止」入口 | 长任务一旦开始只能刷页面中断，中断后 `localStorage` 时间戳不更新，下次仍会重跑 |

### 5.14 历史鉴定表

#### 做什么

用一个可分页、可搜索、可筛选、可编辑的表格管理全部 `car_list` 记录——即"我看过/屏蔽/收藏/下载过哪些片"。这是用户唯一能"看见并修改"四态数据的地方。

#### 怎么触发

| 入口 | 说明 |
| --- | --- |
| 列表页按钮 `#waitCheckBtn` | 打开并预筛"未鉴定" |
| 列表页按钮 `#waitDownBtn` | 打开并预筛"已收藏"（L5965） |
| 设置面板 | 历史记录入口 |

#### 怎么实现

**弹层**（`openHistory`，L4376-4413）

`layer` 弹层，标题"鉴定记录"，尺寸 `utils.getResponsiveArea(["70%", "90%"])`。`success` 回调里：

1. `loadTableData()` 建表；
2. 事件委托：`#clearSearchbtn` 清搜索、`#searchCarNum` 的 `focusout` 与回车触发重载、`.table-link-param` 点击跳详情、`#dataType` 切换筛选类型；
3. `end` 回调里销毁 `tableObj` 并 `window.refresh()` —— **关弹层即刷新列表页**，因为用户在表里可能改了状态。

**表格**（`loadTableData`，L4550-4737）

用 Tabulator 的**远程分页**模式：

| 配置 | 值 | 说明 |
| --- | --- | --- |
| `layout` | `fitColumns` | 列宽自适应 |
| `pagination` | `remote` | 分页由 `getDataList` 服务端式处理 |
| `ajaxURL` | `"queryRealm"` | 仅作标识，不真发请求 |
| `dataLoader` | `false` | 关闭 Tabulator 自带加载器 |
| `ajaxRequestFunc` | `getDataList` | 自定义取数 |
| `paginationSize` | 50 | 每页 50 条 |
| `sizeSelector` | `[50, 100, 1000, 99999]`（配置项名是 `paginationSizeSelector`，L4570） | 每页条数选项 |
| `sortMode` | `remote` | 排序也交给 `getDataList`（L4557） |
| `paginationCounter` | `"共 N 条记录"` | 中文计数文案 |
| `index` | `"carNum"` | 行主键是番号 |

`dataReceiveParams` 映射成 Tabulator 期望的 `{last_page, last_row, data}` 三段式。

**取数**（`getDataList`，L4494-4549）

1. 统计四态计数，改写 `#dataType` 各 `<option>` 文案为 `所有 (N)` / `🚫 已屏蔽 (N)` / `⭐ 已收藏 (N)` / `📥️ 已下载 (N)` / `🔍 已观看 (N)`；
2. 搜索词预处理：`toLowerCase()` 后剥掉 `-c` / `-uc` / `-4k` 后缀（这些是磁力标记，不是番号的一部分）；
3. 匹配：`carNum` 包含 **或** `names` 包含；
4. 排序：`sort` 数组取第一项，按 `field`/`dir`，空值后置；
5. `slice` 分页，返回 `{maxPage, dataList, totalCount}`。

**行内操作**：`handleDelete`（L4738）删除记录、`handleClickDetail`（L4744）打开详情页、`editRecord`（L4760）内联编辑演员名等字段。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 全量读入再前端分页 | `getDataList` 每次读全部 `car_list` 再 `slice`，上万条后有明显延迟 |
| 搜索剥后缀是硬编码 | 只剥 `-c/-uc/-4k` 三种，其他后缀（如 `-U`）不处理 |
| 表格样式依赖外部 CSS | 需要 `tabulator_semanticui.min.css`（L10256-10259 动态注入），注入失败则表格无样式 |
| 关弹层强制刷新 | 无论是否修改都 `window.refresh()`，是一次多余的整页重算 |
| 删除无二次确认之外的兜底 | 删了就没了，无回收站 |
| 行主键依赖 `carNum` | 若存在重复番号记录（历史脏数据），Tabulator 行会冲突 |

### 5.15 黑名单管理

#### 做什么

管理"屏蔽的演员/标签"清单，并展示每个演员牵连了多少番号、创建时间、最后作品时间。

#### 怎么触发

列表页按钮 `#blacklistBtn` → `openBlacklistDialog`（L5412）。

#### 怎么实现

**弹层结构**（L5412-5480）

顶部筛选区：

| 控件 | 作用 |
| --- | --- |
| `#checkBlacklistBtn` | 手动触发一轮黑名单刷新 |
| `#toSetting` | 跳到设置的任务面板 |
| `#dataType` | 按类型筛（演员/标签/虚拟演员） |
| `#statusType` | 按状态筛（正常/停更） |
| `#urlType` | 按站点筛（JavDB/JavBus） |
| `#searchValue` | 名称搜索 |
| `#cleanQueryBtn` | 清空筛选条件 |

**表格**（L5517-5687）

| 配置 | 值 |
| --- | --- |
| `paginationSize` | 20（L5527） |
| `sizeSelector` | `[20, 50, 100, 1000, 99999]`（L5528） |
| 列数 | 10 列（1 个选择列 + 9 个数据列，L5537-5690） |

十列依次为：选择框（rowSelection）、演员（`name`）、性别角色（`role`）、影视类别（`movieType`）、屏蔽类型（`url`，仅 JavDB 可见，虚拟演员显示标签名、否则把 URL 的 `t` 参数映射成类别名）、番号数量（`count`）、创建时间（`createTime`）、最后发行时间（`lastPublishTime`）、状态（`isUnCheck`）、操作。

**按钮提示重置**（`resetBtnTip`，L5407）：把 `#checkBlacklistBtn` 的 `data-tip` 更新为"上次检查时间 + 间隔小时数"，读 `checkBlacklist_ruleTime`（默认 8760）。

**辅助函数**：

| 函数 | 行号 | 作用 |
| --- | --- | --- |
| `getCurrentStarUrl` | L5688 | 从当前页 URL 推断演员主页地址 |
| `parseUrlId` | L5699 | 从 URL 解析 `starId` |
| `filterAllVideo` | L5703 | 一次性批量屏蔽当前列表（不建黑名单） |
| `filterActorVideo` | L5743 | 递归逐页建黑名单 |
| `parseAndSaveFilterInfo` | L5765 | 解析单页并批量写派生表 |

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 删除演员不连带删番号 | `deleteBlacklistItem` 只删 `blacklist`，`blacklist_car_list` 里的派生记录需另删（`removeBlacklistCarList` / `batchRemoveBlacklistCars`） |
| 状态筛选依赖计算 | "停更"是运行时用 `lastPublishTime` 与 `ruleTime` 比较得出，非持久化字段 |
| 手动刷新与定时任务抢锁 | 同 5.13 |
| 10 列表格在窄屏挤压 | `getResponsiveArea` 给的是宽屏比例，移动端 10 列会横向溢出 |

### 5.16 DMM 预告片与画质播放器

#### 做什么

从 JavDB 详情页反向找到 DMM 上的官方预告片，内嵌播放，并提供画质切换、倍速、静音记忆。这是脚本里技术链路最长的一个功能（DMM 搜索 → 内容 ID → 页面解析 → HLS 播放）。

#### 怎么触发

- 自动：`PreviewVideoPlugin.handle`（L2578）在详情页执行，`enableLoadPreviewVideo === YES` 时插入播放器。
- 手动：JavBus 用 `BusPreviewVideoPlugin`（弹层播放器，L7611）。

#### 怎么实现

**总入口** `getDmmVideo`（L2569）与 `DmmVideoFetcher`（L2401）。

**缓存**（L2399、L2406-2419）

`CACHE_KEY = "jhs_dmm_video"`，存 `localStorage`（不是 localforage，因为数据小且要同步读）。`_checkCache` 命中直接返回，`_updateCache` 写入。缓存键是番号，值是**一个画质映射对象** `{ 画质键: mp4 地址 }`（L2414-2419，整表覆盖写回）。

**第一步：搜 DMM 内容 ID**（`_searchContentIds`，L2420-2495）

用 DMM 的 affiliate API：

```
api_id = UrwskPfkqQ0DuVry2gYL
affiliate_id = 10278-996
```

用**三组关键词**依次尝试（L2420-2455）：番号里第一个 `-` 换成 `00`、原始番号、去掉全部连字符的番号。每组结果并入候选列表，累计到 **2 条及以上**即停止（L2453 `newItems.length >= 2`）。

**第二步：抓预告片链接**（`_extractTrailerLinks`，L2496-2530）

对每个候选 `contentId` 抓 DMM 详情页 HTML：

1. 先写 Cookie `age_check_done=1`（绕过 DMM 的年龄确认墙）；
2. 用正则 `/const\s+args\s+=\s+(.*);/` 抠出页面内嵌的 JS 数据对象；
3. 解析这个对象里的 `bitrates` 数组，逐项取 `item.src`（必须是以 `.mp4` 结尾的直链），再用画质键正则从文件名反推 `hhb` / `4k` 之类的档位键；
4. 若页面 HTML 含日文提示 `このサービスはお住まいの地域からは`（该服务在您所在地区不可用）→ 判定节点不可用，抛错跳过（L2505）。

**第三步：筛选**（`fetchVideo`，L2531-2568）

排除三类：`heyzo`（不同厂牌体系）、纯数字番号（无意义匹配）、`VR-`（VR 作品预告片格式不同）。剩余候选用 `Promise.any` 取**最先返回可播放**的那一个——这是有意的设计：多个候选并行试探，谁先能用用谁，避免串行等待。

**第四步：播放器**（`PreviewVideoPlugin.handleVideo`，L2645-2737）

插入容器：详情页若已有 `#preview-video` 就直接复用，否则在 `.preview-images` 前插入一个 `<a class="preview-video-container" data-fancybox="gallery" href="#preview-video-box">`，并在其后补一个 `#preview-video` 的 `<video>`（L2632-2634）。内含：

| 部件 | 作用 |
| --- | --- |
| `<video>` | HLS 播放（依赖浏览器原生 HLS 或站点已有的 hls.js） |
| 画质按钮组 | 由 `qualityOptions` 中**在 `dmmVideoMap` 里真的有地址**的档位生成（L2680-2687），切换时改 `src` |
| 工具条 | 播放/暂停、进度、音量 |
| 静音状态记忆 | `localStorage.jhs_videoMuted`（L2652/2655） |

**默认画质**（`selectDefaultQuality`，L2392-2398）：读设置 `videoQuality`，若该档位在可用列表里就直接用；否则按 `qualityOptions` 的**反序**取第一个在可用列表里存在的档位（不比较码率、不看 `canSelect`）；都取不到则用列表第一项。这样用户选了 4K 但源只有 1080p 时自动降级而非黑屏。

**画质选项表**（L82-142，12 项）：

| 键 | 标签 | 可选 |
| --- | --- | --- |
| `dmb_w` / `video-mhb` | 旧视频源-中画质宽版 (404p) | ✗ |
| `sm_s` | 旧视频源-低画质 (240p) | ✗ |
| `dm_s` | 旧视频源-中画质 (360p) | ✗ |
| `dmb_s` | 旧视频源-中画质 (480p) | ✗ |
| `mhb_w` | 旧视频源-高画质宽版 (404p) | ✗ |
| `mmb` / `video-mmb` | 中画质 (432p) | ✓ |
| `mhb` / `video-mhb` | 高画质 (576p) | ✓ |
| `hmb` / `video-hmb` | HD (720p) | ✓ |
| `hhb` / `video-hhb` | FullHD (1080p) | ✓ |
| `hhbs` / `video-hhbs` | FullHD (1080p60fps) | ✓ |
| `4k` / `video-4k` | 4K (2160p) | ✓ |
| `4ks` / `video-4ks` | 4K (2160p60fps) | ✓ |

前 5 项 `canSelect: false` 是历史遗留的旧源格式（标签以"旧视频源-"开头），不允许用户主动选择。

**快进热键**（`speedVideo`，L4244-4271）

三条分支：

1. `#preview-video` 可见（脚本自己的播放器）→ `video.currentTime += 5`，超过时长则回到 1；
2. 存在 `iframe`（站点内嵌播放器）→ `postMessage("speedVideo", "*")`，由被嵌入页自己处理；
3. 都没有 → 尝试点击 `.preview-video-container` 或 `#javTrailersBtn` 先唤起播放器。

**JavTrailers 独立模式**（`JavTrailersPlugin`，L2804-2885）

在 `javtrailers.com` 域名下单独注册。`handle`（L2812-2844）只在 URL 带 `handle=1` 时进入播放处理：找不到页面就跳搜索、列表页命中就跳详情页，命中番号后调 `handlePlayJavTrailers`（L2845-2883）把站内原生播放器铺成全屏（`z-index: 999999999`），并从 URL 参数里补注册屏蔽/收藏/快进热键。内嵌播放时会**跳过 14-16 秒的广告**（按时间区间判断），这是该站特有的处理。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| DMM 地区限制 | 非日本 IP 时播放器页常直接返回地区限制文案，`_extractTrailerLinks` 靠该文案判定失败，最终无预告片 |
| affiliate id 硬编码 | `10278-996` 与 `api_id` 是脚本作者的账号，失效则整条链路断 |
| Cookie 绕过年龄墙 | 写 `age_check_done=1`，属于对站点机制的规避，站点改动即失效 |
| HLS 兼容性 | 依赖浏览器原生 HLS（Safari）或站点已引入 hls.js；Chrome 未引入时无法播放 |
| `Promise.any` 全失败 | 所有候选都不可用时抛 `AggregateError`，被上层捕获后静默无预告片 |
| 旧画质项残留 | `canSelect: false` 的 5 项仍占配置空间，UI 过滤后才不显示 |
| 缓存不设过期 | `jhs_dmm_video` 永不主动失效，DMM 换了预告片地址后仍播旧地址 |
| JavBus 播放器是弹层 | `BusPreviewVideoPlugin`（L7611）用 `80vw × 85vh`、`aspect-ratio: 16/9`、`z-index: 12345699`，与 JavDB 的内嵌式不同 |

### 5.17 以图识图

#### 做什么

把封面图上传到以图搜图引擎（Google Lens / Yandex / Google 旧版），反向查找图片来源、更高清版本或同款作品。

#### 怎么触发

- 列表页：卡片封面按钮组里的以图识图按钮（`addSvgBtn`，L8094）。
- 详情页：`ImageRecognitionPlugin` 注入的按钮。
- 也支持粘贴板图片（`paste.searchImg`）。

#### 怎么实现

`ImageRecognitionPlugin`（L7716-7902）：

**三个引擎**（`siteList`，L7719-7731）：

| 引擎 | URL 模板 | 行 |
| --- | --- | --- |
| Google旧版 | `https://www.google.com/searchbyimage?image_url={占位符}&client=firefox-b-d` | L7721 |
| Google | `https://lens.google.com/uploadbyurl?url={占位符}` | L7725 |
| Yandex | `https://yandex.ru/images/search?rpt=imageview&url={占位符}` | L7729 |

**三家全部是 URL 引用，没有一家走文件上传**——模板里只有 `{占位符}` 一个变量，渲染时把图片 URL 塞进去即可。这是理解这条链路的关键：脚本必须先把本地图片变成**公网可访问的 URL**，否则三个引擎都无从查起。

**图片托管**：`searchByImage`（L7861-7900）判断传入的 `imageSrc` 是否以 `data:` 开头。是（本地文件/粘贴板图片）则走 **Imgur** 匿名上传：`POST https://api.imgur.com/3/image`，`Authorization: Client-ID d70305e7c3ac5c6`（L7880），`FormData` 里放 `image` 字段，取响应 `data.link` 作为公网 URL（L7884）。**只有这一步是 multipart 上传**——它是"把本地图变成 URL"，不属于三个识图引擎。已经是 `http(s)://` 的图片 URL 则原样透传，跳过上传（L7892-7893）。

**引擎选择**：`localStorage.jhs_selectedSites` 记住上次用的引擎。

**粘贴板**：监听 `paste` 事件，若 `clipboardData.files` 含图片则直接走以图识图（`paste.searchImg`）。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| Imgur Client-ID 硬编码 | `d70305e7c3ac5c6` 是写死的匿名 Client-ID，额度有限，超限后本地图片通路失效 |
| Google 旧版接口已废弃 | `searchbyimage?image_url=` 长期处于"能用但不保证"状态 |
| 网络栈混用 | Imgur 上传用原生 `fetch`（L7877），其余走 `gmHttp`；`@connect` 需覆盖 `imgur.com` |
| 图片体积无压缩 | 直接上传原图，大图上传慢且易超限 |
| 三引擎结果都在新标签页 | 脚本不做结果解析，只负责"把图递过去" |
| 纯 URL 引用意味着图片必须公开 | 若传入的是需要登录/带防盗链的站内图 URL，三个引擎都会拿不到图 |

### 5.18 JavDB 私有 API 功能（评论 / 相关清单 / 热播 / Top250）

#### 做什么

JavDB 的移动端 App 有一套私有 API，能拿到网页版没有或不易拿的数据：完整评论、相关清单、热播榜、Top250。脚本通过模拟 App 请求复用这套接口。

#### 怎么触发

| 功能 | 触发 |
| --- | --- |
| 评论 | 详情页评论区自动加载（`enableLoadReview`） |
| 相关清单 | 详情页磁力区下方（`enableLoadRelated`） |
| 热播 | 列表页按钮 / `HitShowPlugin` 自动（L3296） |
| Top250 | 列表页按钮 `TOP250Plugin`（L3376） |

#### 怎么实现

**API 基址**：`apiUrl = "https://jdforrepam.com/api"`（L646）。

**签名机制**（`buildSignature`，L648-660）

私有 API 要求请求签名，算法：

1. 取当前时间戳（秒）；
2. 把时间戳与**盐常量**（128 位十六进制字符串）拼接后做 MD5（`blueimp-md5`）；
3. 按 `${时间戳}.lpw6vgqzsp.${MD5}` 拼成签名，中间段是固定的 `nonce`（不参与 MD5）；
4. 签名有效期 **300 秒**，缓存在 `localStorage.jhs_jdsignature`（L649/657）。

签名过期时后端返回含"簽名已過期"的错误，各调用点统一处理：`removeSignature()` 清缓存 + `show.error("生成签名失败, 请检查系统时间及时区是否正确!")`。**把原因指向系统时间**是准确的——签名基于本地时间戳，时钟偏差超过 5 分钟必然失败。

**API 方法表**（`javDbApi` 对象，L661-780）

| 方法 | 行号 | 端点 | 用途 |
| --- | --- | --- | --- |
| `getReviews` | L662 | `/v1/movies/{id}/reviews` | 分页评论 |
| `searchMovie` | L672 | `/v2/search` | 搜索影片（伪装 Dart/3.5 客户端头） |
| `searchMovieId` | L690 | — | 走 HTML 抓取绕开签名，返回 movieId |
| `getMovieDetail` | L694 | `/v4/movies/{id}` | 影片详情 |
| `related` | L720 | `/v1/lists/related` | 相关清单 |
| `getMagnets` | L737 | `/v1/movies/{id}/magnets` | 磁力列表 |
| `playback` | L743 | `/v1/rankings/playback` | 热播榜 |
| `login` | L749 | `/v1/sessions` | 登录 |
| `top250` | L758 | `/v1/movies/top` | Top250 |
| `buildSignature` | L768 | — | 生成签名 |
| `removeSignature` | L769 | — | 清签名缓存 |
| `markDataListHtml` | L772 | — | 把 API 数据渲染成 HTML |

**请求头伪装**（L672-694）：`searchMovie` 用 Dart/3.5 的 User-Agent 与 `Accept`，模拟 App 客户端；这是绕过 Web 端限制的关键。

**登录**（L749-757）：`/v1/sessions`，请求体硬编码了设备指纹：

```
device_uuid = 04b9534d-5118-53de-9f87-2ddded77111e
platform = ios, system = 17.4, app_version = 1.9.29
boundary = --dio-boundary-2210433284
```

`device_uuid` 是**固定值**（所有用户共用），这是明显的可被服务端识别特征。`Bearer` token 存 `localStorage.jhs_appAuthorization`（L763）。

**图片 CDN 改写**（`_updateImgServer`，L661）：纯字符串处理，把 API 返回里的 `https://任意域名/rhe951l4q` 正则替换为 `https://c0.jdbstatic.com`（图床代理路径），不发任何请求。

**Top250**（`TOP250Plugin`，L3376-3543）：固定抓 **5 页**、每页 **50** 条，年份下限 **2008**（JavDB 数据从该年开始），需要登录态（未登录弹 `openLoginDialog`）。

**热播**（`HitShowPlugin`，L3296-3375）：数据缓存在 `localStorage.jhs_score_info`，用 **500ms 轮询** `document.hasFocus()` 决定是否刷新（页面不在前台时不刷）。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 签名依赖本地时钟 | 时钟偏差 >5 分钟全功能失效，错误提示已明确指向这一点 |
| 私有 API 无版本承诺 | 端点路径带版本号（`/v1`、`/v4`），服务端升级即断 |
| 固定 `device_uuid` | 所有用户共用同一设备 ID，服务端限流会同时影响所有人 |
| `searchMovieId` 绕签名 | 用 HTML 抓取代替 API，是"曲线方案"，速度慢但不依赖签名 |
| 登录 token 存 localStorage | 明文存储，同域脚本可读 |
| Top250 硬编码年份 | 2008 是写死的下限，改不了 |
| 热播轮询常驻 | 500ms 定时器在页面停留期间一直跑 |

### 5.19 演员信息增强

#### 做什么

在演员页/详情页补充演员的日文原名、生年月日、三围等资料——数据源是日文维基百科。

#### 怎么触发

演员页自动加载（`enableLoadActressInfo`，设置项）；数据缓存在 `localStorage.jhs_actress_info`。

#### 怎么实现

`ActressInfoPlugin`（L3205-3295）：

1. 取演员名，做**繁简/异体字归一**：`"三上悠亞"` → `"三上悠亜"`（日文写法）。这是一张手写的映射表，因为维基百科条目用日文汉字，而 JavDB 用繁体；
2. 请求 `https://ja.wikipedia.org/wiki/{演员名}` 条目页（`apiUrl` 常量 L3208），用 `DOMParser` 解析页面上的信息框，不走 MediaWiki API；
3. 从信息框（Infobox）解析字段；
4. 渲染到演员页信息区；
5. 结果写 `jhs_actress_info` 缓存。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 名字映射靠手写表 | 覆盖有限，表外的名字查不到 |
| 维基无条目则静默 | 无名演员（大量素人）查不到，不报错 |
| 依赖维基页面结构 | Infobox 字段名变更即解析失败 |
| 缓存无过期 | 演员信息变动（改名、引退）不会更新 |
| 需要 `@connect ja.wikipedia.org` | metadata 已含 |

### 5.20 115 离线下载与网盘匹配

#### 做什么

在磁力链接旁加"115 离线下载"按钮，一键把磁力提交到 115 网盘的离线下载队列；并且能匹配网盘里**已经存在**的同名文件，避免重复下载。

#### 怎么触发

| 入口 | 说明 |
| --- | --- |
| 详情页磁力行 | `button[data-clipboard-text*='magnet:']` 自动追加按钮（L8930-8949） |
| JavBus 磁力表 | 逐行加"操作"列（`bus115Down`，L8950） |
| 网盘匹配 | `_WangPan115MatchPlugin`（L9061）匹配已存在文件 |

#### 怎么实现

**任务按钮注入**（`WangPan115TaskPlugin.handle`，L8930-8949）

选中所有带磁力的按钮（`data-clipboard-text` 含 `magnet:`），在旁追加"115离线下载"。JavBus 因为表格结构不同，走 `bus115Down`：逐行加操作列，并在 `tbody` 补一个"操作"表头（否则表头列数不匹配）。

**提交任务**（`handleAddTask`，L8978-9060）

两步：

1. 先请求 `https://115.com/?ct=offline&ac=space&_={ts}` 拿 `sign` 与 `time`（115 的 CSRF 令牌机制）；
2. 检查登录态：未登录 → `show.error("未登录115网盘")` 且 `duration: -1` 常驻，并 `window.open("https://115.com")` 引导登录；
3. 已登录 → 拼参数 `url` / `wp_path_id` / `uid` / `sign` / `time`，POST 到离线下载接口。

**保存路径**（`getSavePathId`，L8973）

```js
savePath115 默认 "云下载"，支持 {ny}（年）/ {date}（日期）占位符
```

**已知 bug**：`getSavePathId` 函数**没有 `return` 语句**（L8973-8977），因此调用方拿到的永远是 `undefined`，`wp_path_id` 实际传空——保存路径设置形同虚设，文件总是落到 115 的默认目录。这是源码中少数可以直接确认的功能性缺陷。

**网盘匹配**（`_WangPan115MatchPlugin`，L9061-9261）

`enable115Match` 开启时，在详情页磁力区显示"网盘已有"标记：

1. `getDownPathList`（L8918）拉取网盘目录树（注意接口路径拼写是 `offine`，站点自己的拼写错误）；
2. `searchFiles`（L8921）在目录树里按番号模糊搜索；
3. 命中则在磁力行加标记，提示"网盘已有，无需下载"。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| `getSavePathId` 缺 return | 保存路径设置无效（L8973-8977） |
| 115 接口无文档 | `offine` 拼写错误、`sign`/`time` 机制都可能随站点更新变化 |
| 未登录时每次点击都弹窗 | 无"本次不再提示"记忆 |
| 依赖 cookie 会话 | 不读 token，靠浏览器 cookie，跨域需 `@connect 115.com` |
| 目录树可能极大 | `getDownPathList` 全量拉取，网盘文件多时慢 |
| 匹配是文件名模糊匹配 | 番号大小写/分隔符差异可能漏匹配 |

### 5.21 WebDAV 备份

#### 做什么

把 localforage 里的全部数据导出成 JSON，上传到 WebDAV（默认适配坚果云），并支持从备份列表下载恢复、删除旧备份。

#### 怎么触发

设置面板 `backup-panel` 里的三个按钮：

| 按钮 | 方法 |
| --- | --- |
| 备份 | `backupDataByWebDav`（L7407） |
| 备份列表 | `backupListBtnByWebDav`（L7435） |
| （列表内）下载 / 删除 | `openFileListDialog`（L7462） |

#### 怎么实现

**`WebDavApi` 类**（L6696-6804）

薄封装，六个方法：

| 方法 | 行号 | HTTP | 说明 |
| --- | --- | --- | --- |
| `_getAuthHeaders` | L6703 | — | Basic Auth（`btoa(user:pass)`） |
| `_sendRequest` | L6709 | 通用 | 统一发请求与错误处理 |
| `checkFolderExists` | L6733 | PROPFIND | 404 → `false` |
| `createFolder` | L6746 | MKCOL | 建目录 |
| `backup` | L6760 | PUT | 上传文件 |
| `getFileList` | L6767 | PROPFIND | 解析 XML，命名空间 `DAV:` |
| `deleteFile` | L6786 | DELETE | 删文件 |
| `getBackupList` | L6792 | — | 组合 `getFileList` + 过滤 |
| `getFileContent` | L6797 | GET | 下载内容 |

关键点是 `getFileList` 用 `DOMParser` 解析 WebDAV 的 XML 响应，必须显式声明命名空间 `DAV:`，否则 `querySelector` 取不到节点——这是 WebDAV 客户端的经典坑。

**流程**（`backupDataByWebDav`，L7407-7434）

1. 读设置里的 `webDavUrl` / `webDavUsername` / `webDavPassword`，任一为空则报错；
2. `checkFolderExists(folderName)`，`folderName = "JHS-数据备份"`（L6810）；
3. 不存在则 `createFolder`；
4. `storageManager.exportData()` 拿全量 JSON；
5. 文件名含时间戳，`backup(path, content)` PUT。

**备份列表**（`openFileListDialog`，L7462-7594）：列出文件、显示大小与修改时间，每行"恢复"/"删除"。恢复 = `getFileContent` → `storageManager.importData`（**先 `clear()` 再写**，L627），随后强制刷新。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 密码明文存 localforage | `webDavPassword` 与其他设置一起存在 `appData.setting`，无加密 |
| 需要额外 `@connect` | 坚果云域名 `dav.jianguoyun.com` 不在 metadata 的 `@connect` 里，靠 `JAV-JHS.options.json` 的 `use_connects: ["dav.jianguoyun.com"]` 放开——换用其他 WebDAV 服务需自行加域 |
| 恢复是破坏性的 | `importData` 先 `clear()` 整个 store，恢复失败会导致数据全空 |
| 目录不递归创建 | 只建一级目录，父目录不存在时 MKCOL 失败 |
| 无自动备份 | 纯手动，无定时任务 |
| XML 解析依赖命名空间 | 服务端若用非标准命名空间前缀，`getFileList` 返回空 |

### 5.22 新作品面板与 Gfriends 头像

#### 做什么

把所有收藏演员按"新作品数量"排序，用卡片墙展示每个演员及其新增作品，支持按类型（有码/无码）筛选、分页、一键检查。头像来自 Gfriends 头像库。

#### 怎么触发

列表页按钮 `#newVideoBtn` → `NewVideoPlugin.openDialog`（L9896）。

#### 怎么实现

**面板**（`openDialog`，L9896-9911）

`layer` 弹层，标题"新作品检测 ❓"，`data-tip` 提示"数据来源: 女优页面首页,含磁链分类"，尺寸 `getResponsiveArea(["80%", "90%"])`，`anim: -1`（无动画，加快打开）。

**角标计数**（`showNewVideoCount`，L9884-9890）：把所有演员的 `newVideoList.length` 累加，写到 `#newVideoCount`。这就是列表页按钮上那个数字。

**卡片渲染**（`renderActressCards`，L9974-10049）

1. 排序：`genericSort` 按 `newVideoList.length` 降序，再按 `lastPublishTime` 降序——"新作品多的、更新近的"排前面；
2. 筛选：`actressType` ∈ `all` / `censored` / `uncensored`；
3. 分页：`pageSize = 30`；
4. 每张卡片：头像、演员名、新作品数、`lastPublishTime`、作品缩略图横排。

**头像**（`searchAvatar`，L10165 / `buildAvatarMap` L9796）

Gfriends 头像库通过一个**独立 IndexedDB** 存储：

| 项 | 值 |
| --- | --- |
| `STORE_NAME` | `"filetreeStore"`（L9754） |
| 结构 | 按演员名建索引的映射 |
| CDN 源 | `CDN_SOURCES`（L9738）多源回退 |
| 当前源索引 | `localStorage.jhs_img_cdn_index`（L9748/10096） |

`searchAvatar` 查本地库 → 命中直接显示；未命中则按 `CDN_SOURCES[cdnIndex]` 拼 URL 加载，失败自动切换下一个源并递增索引（L10096）。这是脚本里唯一的"多 CDN 回退"实现。

**按钮**（`bindClick`，L9913-9968）

| 按钮 | 作用 |
| --- | --- |
| `#reLoad` | 重载面板数据 |
| `#toSetting` | 打开设置的任务面板并高亮两项 |
| `#checkFavoriteActress` | 手动同步收藏演员（抢 `navigator.locks`；未登录提示"未登录JavDb, 同步失败"） |
| `#checkNewVideo` | 手动检测新作品（同上） |
| `#paramActressType` | 切换类型筛选 |

**按钮提示**（`resetBtnTip`，L9891-9895）：用 `data-tip` 显示上次检测时间与间隔小时数。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 数据来源是演员页首页 | 只抓第一页（最多约 30 部），不翻页，因此"新作品"是近似的 |
| 头像库需预先导入 | Gfriends 头像不随脚本下载，`filetreeStore` 为空时全部走 CDN |
| CDN 索引可能越界 | `cdnIndex` 递增无取模保护时可能越界（依实现细节） |
| 手动检查需登录 | 未登录直接提示失败 |
| 与定时任务抢锁 | 手动与自动共用 `singleTaskKey` |
| 排序依据是数量而非时间 | 作品极多的老演员会长期占据前排 |

### 5.23 标题翻译

#### 做什么

把日文/英文标题机翻成中文，直接替换列表页卡片上的标题文本。

#### 怎么触发

自动：`ListPagePlugin.translate`（L6455），条件是 `translateTitle === YES`（默认 `YES`）。

#### 怎么实现

**翻译接口**（`translateText`，L5980-5991）

```js
https://translate-pa.googleapis.com/v1/translate
  ?key=[REDACTED-UPSTREAM-API-KEY]&...
```

Google 翻译的私有端点，**API key 硬编码**。这是全脚本唯一一处**裸 `fetch`**（其余网络请求都走 `gmHttp`），因此不受 `httpTimeout`/`httpRetryCount` 控制，也没有重试。

**替换策略**（L6459-6465）

```js
$target.contents().each(function () {
  if (this.nodeType === 3 && this.textContent.trim() !== "") this.textContent = " " + text + " ";
});
```

只替换**文本节点**（`nodeType === 3`），保留 `strong` 里的番号与其他子元素结构。替换后打 `has-translate="yes"` 做幂等，`title` 属性写译文（原标题被覆盖，但 `revertTranslation` 可从 `.box` 的 `title` 或 `img` 的 `data-title` 恢复）。

**缓存**（L6466-6472）

`cache[carNum] = 译文`，通过 `writeQueue`（Promise 链）**串行**写 `localStorage.jhs_translate`。串行的原因：多个卡片同时翻译完成时并发 `setItem` 会互相覆盖整个 JSON。

**还原**（`revertTranslation`，L6478-6489）：遍历卡片，从 `.box[title]` / `.video-title[title]` / `img[data-title]` 取原标题，把文本节点改回，并移除 `title` 属性。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| API key 硬编码且公开 | 极易被滥用/吊销，吊销后翻译全失效 |
| 裸 fetch 无超时无重试 | 网络抖动时请求悬挂，卡片标题一直是原文 |
| 无并发限制 | 一页 30 张卡同时发 30 个请求，可能被限流 |
| 缓存无上限 | `jhs_translate` 无限增长，长期使用会撑大 localStorage（5MB 配额） |
| 译文覆盖原文 | 需 `title` 属性保留原文，鼠标悬停才能看到 |
| 翻译失败静默 | `console.error("翻译失败:", error)`，UI 无提示 |
| 数据不全跳过 | 无标题时 `clog.warn("数据不全,跳过翻译,...")` |

### 5.24 第三方站源（OtherSite）

#### 做什么

在详情页显示同一部片在 9 个第三方站点上的入口（JavTrailers / 123Av / Jable / AVGLE / MissAV / SupJav / JavDB / JavBus / FANZA），并尝试抓取对方的标题作为"该站是否有此片"的判定。其中 FANZA 只给入口不抓取。

#### 怎么触发

自动：`OtherSitePlugin.handle`（L3713），`enableLoadOtherSite === YES`。

#### 怎么实现

**9 个站点配置**（`siteConfigs`，L3639-3702）

| 站点 | 搜索 URL 模板 | 条目选择器 | 适用条件 |
| --- | --- | --- | --- |
| JavTrailers | `{base}/search/{carNum}` | `.videos-list .video-link` | 通用 |
| 123Av | `{base}/search?keyword=` | `.box-item` | 通用（base 已含 `/ja`） |
| Jable | `{base}/search/{carNum}/` | `#list_videos_videos_list_search_result .detail .title a` | 通用 |
| AVGLE | `{base}/vod/search.html?wd=` | `.text-secondary` | 通用 |
| MissAV | `{base}/search/{carNum}` | `.text-secondary` | 通用 |
| SupJav | `{base}/?s=` | `.posts post` | 通用 |
| JavDB | `{base}/search?q=` | `.movie-list .item` | **仅 JavBus** |
| JavBus | `{base}/{carNum}` | `.container h3` | **仅 JavDB 且非 FC2** |
| FANZA | `dmm.co.jp/search/=/searchstr=` | `noHandle: true` | 非 FC2 |

前 8 项会发请求比对标题，FANZA 只有 `noHandle`+`initUrl`（只设入口链接、读 `jhs_other_site_dmm` 缓存），所以实际抓取的是 **8 个**站。

JavDB↔JavBus 互指是刻意设计：两个主站互为补充，在一个站上能一键查另一个站。

**四色状态**（L3631-3638 的常量）

| 颜色 | 语义 |
| --- | --- |
| `#7bc73b` 绿 | 找到该片 |
| `#de3333` 红 | 请求失败 |
| `#d7a80c` 黄 | 找到但标题不匹配（疑似集数/版本差异） |
| `#d7780c` 橙 | 域名不可用 |

**流程**（`loadOtherSite` L3716 / `handleSite` L3740）

1. `getSettingCache`（L3845）读 1 万毫秒内的缓存（`CACHE_DURATION = 1e4`），避免短时间内重复请求同一站；
2. 对每个启用的站点：`asyncQueue.addTask` 串行发起 `gmHttp.get(searchUrl, null, headers, true)`（走统一封装、`noRedirect` 置真以便发现域名劫持，所以超时与重试仍受 `httpTimeout`/`httpRetryCount` 约束）；
3. 用该站的条目选择器找第一条，提取标题/链接；
4. 与本地番号做**标题相似度**判断，定颜色；
5. 渲染成带色圆点的链接列表。

**URL 配置**：8 个站点 base URL 由设置项提供（`missAvUrl` / `jableUrl` / `avgleUrl` / `javTrailersUrl` / `av123Url` / `javDbUrl` / `javBusUrl` / `supJavUrl`），默认值由各 getter 填充（L3853-3876）。用户可改镜像域名。

**启用站点**：`localStorage.jhs_enabled_sites` 存一个数组（L3877/3882），设置面板的 `domain-panel` 里勾选。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 8 个站串行 | `asyncQueue` 串行，最坏情况要等 8 次超时 |
| 缓存只有 10 秒 | 翻页/刷新都会重发请求 |
| 站点域名易失效 | 用户需手动改 URL，默认值可能已过期 |
| 标题相似度是启发式 | 误判"找到了但不对"为黄色，或反之 |
| 受统一超时与重试约束 | 走 `gmHttp.get(..., noRedirect=true)`，`httpTimeout`/`httpRetryCount` 设置对它同样生效 |
| FANZA 不抓取 | `noHandle: true`，只给入口不判定 |
| 需要大量 @connect | metadata 里十几个域名，缺失则被拦截 |

### 5.25 缩略图抓取（ScreenShot）

#### 做什么

从 JavStore / JavBest 等站抓取影片的预览截图（sample images），在详情页以图集展示。

#### 怎么触发

`ScreenShotPlugin`（L8813），`enableLoadScreenShot === YES`；缓存 `localStorage.jhs_screenShot`。

#### 怎么实现

| 方法 | 行号 | 作用 |
| --- | --- | --- |
| `loadScreenShot` | L8820 | 主流程：查缓存 → 抓取 → 渲染 |
| `getScreenshot` | L8834 | 通用站点抓图 |
| `getJavStoreScreenShot` | L8858 | JavStore 专用（页面结构不同） |
| `addImg` | L8885 | 把图插进容器 |
| `showErrorFallback` | L8896 | 失败时显示占位/提示 |

流程：按番号查 `jhs_screenShot` 缓存 → 未命中则依次尝试 JavStore / JavBest → 解析出图集 URL 列表 → `addImg` 渲染 → 写缓存。失败走 `showErrorFallback`，不抛错。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 缓存无过期 | 站点换图后不更新 |
| 解析依赖站点结构 | 两站任一改版即失效 |
| 图集可能极大 | 一次插入几十张大图，无懒加载 |
| 失败提示弱 | 只有 fallback 占位，用户不知是"无图"还是"抓取失败" |

### 5.26 快捷键系统

#### 做什么

统一的键盘快捷键框架：全局注册、冲突检测、录制式配置、输入框内自动失效。

#### 怎么触发

- 列表页：`bindListPageHotKey`（L6323）注册图片级热键（需鼠标悬停在封面上）。
- 详情页：`DetailPageButtonPlugin.bindHotkey`（L4277）注册 5 个热键。
- 配置：设置面板 `hotkey-panel`。

#### 怎么实现

**`HotkeyManager`**（L2738-2803，单例 `_HotkeyManager`）

| 方法 | 行号 | 作用 |
| --- | --- | --- |
| `registerHotkey` | L2742 | 注册 `key → handler` |
| `recordHotkey` | L2755 | 录制模式：捕获下一次按键并格式化 |
| `unregisterHotkey` | L2764 | 注销 |
| `isHotkeyFormat` | L2767 | 格式校验 |
| `judgeHotkey` | L2770 | 把 `KeyboardEvent` 归一成可比较的键名 |
| `handleKeydown` | L2780 | 全局 `keydown` 监听入口 |
| `isMac` | L2776 | Mac 上 `metaKey` 与 `ctrlKey` 语义互换 |

**键名归一**：录制端 `parseHotkey`（L7002-7020）把一次按键拼成字符串，修饰键顺序是 `Ctrl` → `Shift` → `Alt` → `Cmd`，再把主键做别名映射（`" "`→`Space`、`Control`→`Ctrl`、`Meta`→`Cmd`、`ArrowUp`→`Up` 等）；比较端 `judgeHotkey`（L2770-2773）反过来把小写化后的注册串拆开，逐位比对 `ctrl/shift/alt` 与主键，保证注册与触发时字符串语义一致。

注意 `isHotkeyFormat`（L2767-2769）只认 `ctrl`/`shift`/`alt` 三个修饰词，所以录制出的 `Cmd+x` 会在 `registerHotkey` 处抛 `快捷键格式错误`。

**格式校验**（设置面板 L6985-6994）：拒绝中文与不合法的 `^Shift[a-zA-Z0-9]+$`（后者是旧格式遗留），其余接受。

**冲突检测**（`isDuplicateHotkey`，L7021）：保存时遍历所有热键项，发现重复即报错。

**图片级热键的作用域**（L6398-6406）：`registerImageHotkey` 包装一层，触发时检查：

1. 当前焦点元素不是 `INPUT` / `TEXTAREA` / `contentEditable`（否则输入时会被劫持）；
2. `this.$currentImage` 非空（鼠标正悬停在某张封面上）；
3. 用 `this.$currentImage.closest(".item")` 定位到该卡片。

`$currentImage` 由 `mouseenter` / `mouseleave` 维护（L6325-6329）。

**两组热键**：

| 组 | 热键项 | 作用域 |
| --- | --- | --- |
| 图片级 | `filterHotKey`（默认 `a`）、`favoriteHotKey`（`s`）、`hasDownHotKey`、`hasWatchHotKey` | 悬停封面时 |
| 全局 | `speedVideoHotKey`（`z`）、`foldCategoryHotKey`、`clogHotKey` | 页面级 |
| 显示开关 | `show*ItemHotKey` 共 7 个 | 全局，切换后 `refresh()` |

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 图片级热键需悬停 | 鼠标不在封面上按 `a` 无效，用户容易以为快捷键坏了 |
| 默认键位可能被站点占用 | `a` / `s` 在 JavDB 站内可能有原生行为 |
| 录制时不校验保留键 | 未排除 `F5`、`Ctrl+W` 等浏览器保留键 |
| Mac 修饰键处理 | `isMac` 用 UA 判断，iPad 外接键盘等场景可能误判 |
| 热键存储是普通设置项 | 与 `setting` 表一起存，无独立校验层 |
| 输入框豁免是黑名单式 | 只排除三种，`select`、`iframe` 内的输入不排除 |

### 5.27 导航栏增强

#### 做什么

在 JavDB 顶部导航加搜索类型下拉（7 个选项）、高亮当前分类，在 JavBus 加对应的导航容器。

#### 怎么触发

自动：`NavBarPlugin`（L3544）/ `BusNavBarPlugin`（L7903）。

#### 怎么实现

**JavDB**（`NavBarPlugin`）：

1. 在导航栏注入 `#jhs-search-type` 下拉，7 个选项：`all` 影片 / `actor` 演員 / `series` 系列 / `maker` 片商 / `director` 導演 / `code` 番號 / `list` 清單（L3575）；
2. 搜索页（URL 含 `/search`）里把命中的关键词所在 `.video-title strong, .actor-box strong` 加 `highlight-red` 类（`highlightKeyword`，L3565-3573）——高亮的是**搜索关键词**，不是分类名；
3. 响应式：窗口宽度 `> 1023 且 < 1600` 时隐藏新搜索框、显示站内旧搜索框；`> 1600` 时反过来（L3604-3613）；
4. 搜索时把下拉的选择拼进 `f` 查询参数（`/search?q=xx&f=yy`，L3583）。

**JavBus**（`BusNavBarPlugin`，L7903-7913）：极薄，只在导航栏追加一个"识图"按钮（`#search-img-btn`）并绑到 `ImageRecognitionPlugin.open()`。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 断点是硬编码像素 | 1023 / 1600 不跟随站点媒体查询 |
| 高亮靠文本匹配 | 关键词大小写不敏感匹配标题文本，站点改标题格式即不明显 |
| JavBus 侧极薄 | 只追加"识图"按钮并绑定 `ImageRecognitionPlugin.open()` |

### 5.28 layer 补丁、CLog 控制台、异常捕获、Tooltip

这四个是横切基础设施，不直接提供用户功能，但全脚本都依赖它们。

#### 5.28.1 layer 补丁

**做什么**：修复 layui-layer 的两个问题——多层弹窗叠加时背景遮罩的滚动锁错误、按 ESC 无法关最上层弹窗。

**怎么实现**（L10230-10253）

| 补丁 | 行号 | 做法 |
| --- | --- | --- |
| `layer.close` | L10232 | 包装原函数，10ms 后数 `.layui-layer-shade` 的数量：为 0 则恢复 `html` 的 `overflow`，否则保持 `hidden` |
| `layer.open` | L10245 | 包装原函数，往 `success` 回调里追加 `utils.setupEscClose` |

**为什么延迟 10ms**：`layer.close` 是同步返回但 DOM 移除是异步的（动画），立刻数 `shade` 会多数一个，导致"关了还有遮罩但仍锁滚动"。

**`setupEscClose`**（`utils.setupEscClose`，L881）：在弹层元素上挂 `keydown`，ESC 时取 `z-index` 最大的那个弹层关闭（`_handleGlobalEscKey`，L863）。

#### 5.28.2 CLog 日志控制台

**做什么**：一个可折叠、可过滤、可最大化的页面内日志面板，替代 `console.log`。

**怎么实现**（`CLog`，L1703-1973）

| 能力 | 实现 |
| --- | --- |
| 四级分类 | `base` / `warn` / `error` / `debug` 四色（L1674 段样式） |
| 条目上限 | `maxEntries` 默认 2000（`clogMsgCount`），超出按 FIFO 丢弃 |
| 折叠/展开 | `toggleCollapse`（L1801），状态存 `jhs_clog_expand` |
| 最大化 | `toggleMaximize`（L1826），状态存 `jhs_clog_maximize` |
| 过滤 | `setFilter`（L1942），状态存 `jhs_clog_filter` |
| 渲染 | `renderLog`（L1907）/ `reRenderAllLogs`（L1915）/ `_createLogElement`（L1930） |
| 显示/隐藏 | `show`（L1955）/ `hide`（L1964），由 `enableClog` 控制 |
| 层级 | `lowZIndex = 12345678` / `highZIndex = 999999999`（L1967/1970），鼠标悬停设置按钮时降低层级避免遮挡 |

**用途**：所有插件的诊断信息都往这里写。列表页过滤完成后输出的统计表（L6262）是最典型的使用。

#### 5.28.3 全局异常捕获

**做什么**：把未捕获的异常与 Promise rejection 收进 CLog，避免用户只看到控制台红字。

**怎么实现**（L1974-2008）

| 事件 | 处理 |
| --- | --- |
| `window.error` | 写入 CLog；**跳过 javdb/javbus 同源的错误**（这些是站点自身的 bug，收了只会噪音） |
| `unhandledrejection` | 写入 CLog；**白名单跳过**三类已知无害的：`play()` 中断、`"The element has no supported sources"`、`fc2ppvdb` 的 1005 错误 |
| `document.mousedown` | 抬起/降低 CLog 的 `z-index` |

白名单的意义：`video.play()` 被打断（用户快速切换）必然抛 `AbortError`，这不代表故障；把它当错误上报会淹没有效日志。

#### 5.28.4 Tooltip 系统

**做什么**：全站统一的悬停提示，替代 `title` 属性（原生 tooltip 延迟长、样式不可控）。

**怎么实现**（L2010-2114）

| 特性 | 值 |
| --- | --- |
| 触发 | 元素带 `.js-tooltip` 或 `data-tip` 属性 |
| 安全距 | 8px（防止贴边被裁） |
| 方向 | 四方向自动翻转（上/下/左/右） |
| 防抖 | 50ms |
| 内容 | `data-tip` 文本；支持 `data-tip-*` 扩展 |
| 层级 | `9999999999`（L2011，全脚本最高） |

列表页角标的屏蔽原因（`data-tip="单番号屏蔽"`）、黑名单按钮的"上次检查时间"（`data-tip`）都走这套系统。

#### 边界与坑（横切设施）

| 问题 | 说明 |
| --- | --- |
| layer 补丁是全局副作用 | 覆盖了 `unsafeWindow.layer`，同页其他脚本用 layer 也会被改 |
| 10ms 延迟是经验值 | 慢设备上动画未完成仍可能数错 |
| CLog 上限 2000 条 | 长时间运行时早期日志被丢弃 |
| 异常白名单靠字符串匹配 | 站点改文案后白名单失效，噪音回归 |
| tooltip 层级 9999999999 | 极端值，与其他库的 z-index 策略可能冲突 |
| tooltip 无键盘可达性 | 纯鼠标悬停，键盘用户看不到提示 |

### 5.29 收藏演员与追更

#### 做什么

同步 JavDB 上"收藏的演员"列表到本地，并持续追踪他们的新作品，形成"追更"。

#### 怎么触发

| 入口 | 说明 |
| --- | --- |
| 自动 | `TaskPlugin.checkFavoriteActress`（L9591），`enableCheckFavoriteActress === YES` |
| 手动 | 新作品面板的"检查收藏演员"按钮 |
| 设置 | 任务面板里配置间隔（默认 24 小时） |

#### 怎么实现

`FavoriteActressesPlugin`（L9262-9360）负责展示与手动操作，数据落在 `favorite_actresses` 表。同步逻辑在 `TaskPlugin`：

1. 抓 `{javDbUrl}/users/collection_actors`；
2. `scrapeActorInfo`（L9602-9635）递归分页：
   - 条目 `#actors .actor-box a`，取 `title` / `href` / `img`；
   - `starId` = URL 末段；
   - `.info` 含"無碼" → `actressType = "uncensored"`；
   - 递归 `.pagination-next`；
3. 每页 `addFavoriteActressList`（L490）写入，`uncensoredText = "(無碼)"`（L498）会被剥掉；
4. `resetBtnTip` 更新时间提示。

`enableFavoriteActresses` 控制面板是否显示；`enableSaveActressCarInfo`（默认 `NO`）控制是否在标记状态时额外抓详情页补全演员名。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 需登录 JavDB | 未登录时该步静默跳过 |
| 递归分页无深度上限 | 收藏上千人时请求量巨大 |
| "無碼"判定靠文案 | 站点改文案即全判为有码 |
| 与黑名单互不影响 | 同一演员可同时被收藏与被屏蔽，脚本不做冲突提示 |
| 头像需另配 | 头像来自 Gfriends，与收藏列表不同步 |

### 5.30 详情页标签页与元信息处理

#### 做什么

`DetailPagePlugin` 是详情页的基类，只做两件通用的事：把所有元信息面板里的链接改成新标签页打开；以及提供详情页插件共用的选择器。

#### 怎么实现

`DetailPagePlugin`（L2377-2390）：

```js
$(".video-meta-panel a").attr("target", "_blank");
```

`handle` 遍历 `.video-meta-panel a`，统一加 `target="_blank"`。原站点默认在当前页跳转，用户点一个演员/分类就离开了详情页，这在"看片 → 查演员 → 回不去"的流程里很烦。

#### 边界与坑

| 问题 | 说明 |
| --- | --- |
| 硬编码 `.video-meta-panel` | JavBus 无此容器，故 JavBus 用 `BusDetailPagePlugin`（L3914）单独处理 |
| 不处理非 `a` 元素 | 有些元信息是可点击的 `span`，不受影响 |
| 不拦截 `onclick` | 若站点用 JS 绑定了跳转，`target` 无效 |

---

## 6. 数据与存储

脚本的持久化分三层，职责清晰不重叠：

| 层 | 技术 | 存什么 | 为什么用它 |
| --- | --- | --- | --- |
| 主数据 | localforage（IndexedDB `JAV-JHS` / store `appData`） | 8 张业务表 | 容量大（数百 MB）、结构化、异步 |
| 轻量缓存/UI 状态 | `localStorage` | 23 个 `jhs_*` 键 | 同步读、体积极小、跨标签共享 |
| 头像库 | 独立 IndexedDB（`filetreeStore`） | Gfriends 头像索引 | 图片条数多、需要按名索引 |

### 6.1 localforage 实例与 8 张业务表

**实例化**（L214-219）：

```js
localforage.createInstance({
  driver: localforage.INDEXEDDB,
  name: "JAV-JHS",
  version: 1,
  storeName: "appData"
});
```

`driver` 强制 IndexedDB（不走 localStorage 降级），因为数据量会超过 localStorage 的 5 MB 配额。`version: 1` 意味着**没有 schema 迁移机制**——表结构变化只能靠导入导出。

**8 张表**（键名常量 L206-213）：

| 键字段 | 实际键名 | 数据结构 | 用途 |
| --- | --- | --- | --- |
| `car_list_key` | `car_list` | `Array<CarItem>` | 四态标记主表 |
| `filter_keyword_title_key` | `filter_keyword_title` | `Array<string>` | 标题屏蔽关键词 |
| `filter_keyword_review_key` | `filter_keyword_review` | `Array<string>` | 评论屏蔽关键词 |
| `setting_key` | `setting` | `Object` | 全部设置项（单对象） |
| `blacklist_key` | `blacklist` | `Array<BlacklistActor>` | 演员/标签黑名单 |
| `blacklist_car_list_key` | `blacklist_car_list` | `Array<BlacklistCar>` | 黑名单派生的番号表 |
| `favorite_actresses_key` | `favorite_actresses` | `Array<FavoriteActress>` | 收藏演员 |
| `highlighted_tags_key` | `highlighted_tags` | `Array<string>` | 高亮标签 |

**`CarItem` 字段**：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `carNum` | string | 番号，主键 |
| `url` | string | 详情页 URL，无 `http` 前缀时自动补 origin（L235-299） |
| `names` | string | 演员名（空格分隔多值） |
| `status` | string | 四态之一：`filter` / `favorite` / `hasDown` / `hasWatch` |
| `publishTime` | string | 发行时间（可空） |
| `createDate` | string | 创建时间，`utils.getNowStr()` 产物（L260） |
| `updateDate` | string | 最后写入时间（L252、L261） |

**`BlacklistActor` 字段**：`starId`、`name`、`allName`（别名数组）、`role`（`actor`/`actress`/`虚拟演员`）、`movieType`（`censored`/`uncensored`/`虚拟演员`）、`url`、`createTime`、`checkTime`、`lastPublishTime`。

**`BlacklistCar` 字段**：`carNum`、`names`、`starId`、`url`、`publishTime`。

**`FavoriteActress` 字段**：`starId`、`name`、`avatar`、`actressType`（`censored`/`uncensored`）、`lastPublishTime`、`newVideoList`（数组）。

### 6.2 内存缓存与失效机制

StorageManager 维护 4 个内存缓存字段（L220-223）：

| 字段 | 对应表 |
| --- | --- |
| `cacheCarList` | `car_list` |
| `cacheBlacklistCarList` | `blacklist_car_list` |
| `cacheFavoriteActressList` | `favorite_actresses` |
| `cacheSettingObj` | `setting` |

读取时不总是走数据库：`getCarList`（L227）若 `cacheCarList` 非空则直接返回副本（`utils.copyObj` 浅拷贝，防止调用方改到缓存本体）。

**失效策略有两套**：

1. **写后失效**：`setItem_fn`（L179）写入后清掉对应缓存；
2. **跨标签失效**：写操作通过 `BroadcastChannel` 广播，其他标签页收到后清自己的缓存（L1364-1391）。

第二套是关键——否则 A 标签页屏蔽了一部片，B 标签页还拿着旧缓存继续显示。

### 6.3 BroadcastChannel 跨标签同步

**频道名**：`"jhs-channel"`（L1356）。

**发送端**（L1358-1391）：

| 函数 | 行号 | 广播内容 |
| --- | --- | --- |
| `window.refresh` | L1358 | 通用刷新信号 |
| `clean_cacheBlacklistCarList` | L1364 | 清 `blacklist_car_list` 缓存 |
| `clean_cacheSettingObj` | L1371 | 清 `setting` 缓存 |
| `clean_cacheFavoriteActressList` | L1378 | 清 `favorite_actresses` 缓存 |
| `clean_cacheCarList` | L1385 | 清 `car_list` 缓存 |

**接收端**（L1392-1405）：收到 `refresh` 后执行三件事——

1. `ListPagePlugin.doFilter()` 重跑过滤；
2. `HistoryPlugin.tableObj.setData()` 若历史表开着则刷新数据；
3. `NewVideoPlugin` 重算角标。

设计取舍：`window.refresh()` 是**同步 API、异步效果**。调用方不需要 `await`，但它对"另一个标签页"的生效时间取决于 `BroadcastChannel` 的消息投递（通常毫秒级），对**当前页**则立即生效。

### 6.4 localStorage 键全表

共 23 个键（按用途分组）：

**认证与签名**

| 键 | 写入点 | 内容 |
| --- | --- | --- |
| `jhs_appAuthorization` | L763 / L3526 | JavDB 私有 API 的 `Bearer` token |
| `jhs_jdsignature` | L649 / L657 | API 签名（含时间戳，300 秒有效） |

**UI 状态**

| 键 | 写入点 | 内容 |
| --- | --- | --- |
| `jhs_clog_expand` | L1802 / L1808 | CLog 是否折叠 |
| `jhs_clog_filter` | L1705 / L1945 | CLog 过滤词 |
| `jhs_clog_maximize` | L1821 / L1829 | CLog 是否最大化 |
| `jhs_foldCategory` | L3191 / L3197 | 分类是否折叠 |
| `jhs_sortMethod` | L5842 / L5883 | 列表排序方式 |
| `jhs_tag_expand` | L6092 / L6096 | 标签是否展开 |
| `jhs_videoMuted` | L2652 / L2655 | 播放器静音状态 |
| `jhs_selectedSites` | L7806 / L7814 | 以图识图选中的引擎 |
| `jhs_magnetHub_selectedEngine` | L8639 / L8663 | 磁力聚合选中的引擎 |
| `jhs_enabled_sites` | L3878 / L3882 | 启用的第三方站源数组 |

**业务缓存**

| 键 | 写入点 | 内容 |
| --- | --- | --- |
| `jhs_translate` | L6062 / L6471 | 番号 → 译文字典（无上限） |
| `jhs_actress_info` | L3228 / L3244、L3257 / L3276 | 演员信息缓存 |
| `jhs_dmm_video` | L2399 | DMM 预告片地址缓存（`CACHE_KEY`） |
| `jhs_other_site` | L3759 / L3808（经 asyncQueue 写，配额超限重试 L3813-3817） | 第三方站源抓取结果缓存 |
| `jhs_other_site_dmm` | L2479 / L2484（写入）、L3747（读取） | DMM 站点专用缓存 |
| `jhs_score_info` | L3351 / L3361 | 热播评分信息 |
| `jhs_screenShot` | L8835 / L8855 | 预览截图缓存 |
| `jhs_img_cdn_index` | L9748 / L10096 | 头像 CDN 当前源索引 |

**定时任务时间戳**

| 键 | 写入点 | 内容 |
| --- | --- | --- |
| `jhs_time_checkBlacklist` | L9453 | 上次黑名单刷新时间 |
| `jhs_time_checkFavoriteActress` | L9454 | 上次收藏演员同步时间 |
| `jhs_time_checkNewVideo` | L9455 | 上次新作品检测时间 |

**配额风险**：`jhs_translate` 与 `jhs_screenShot` 是唯二会无限增长的键。localStorage 全局配额通常 5 MB，撑满后 `setItem` 抛 `QuotaExceededError`，脚本**未捕获该异常**——表现为翻译/截图缓存静默停止更新（`writeQueue` 的 Promise 链会 reject，但无 `.catch`）。

### 6.5 独立 IndexedDB：Gfriends 头像库

| 项 | 值 |
| --- | --- |
| `STORE_NAME` | `"filetreeStore"`（L9754） |
| 内容 | 演员名 → 头像文件树索引 |
| CDN 源列表 | `CDN_SOURCES`（L9738），多源 |
| 当前源 | `localStorage.jhs_img_cdn_index` |
| 查询入口 | `buildAvatarMap`（L9796）/ `searchAvatar`（L10165） |

**多 CDN 回退**：`searchAvatar` 逻辑是"本地库命中 → 直接用；未命中 → 按当前 `cdnIndex` 拼 CDN URL 加载；加载失败 → `cdnIndex++` 并重试下一个源"。这是全脚本唯一的 CDN 回退实现，`jhs_img_cdn_index` 记录"上次成功的源"，避免每次都从第一个源失败重试。

**注意**：该库与 `appData` 是**两个不同的 IndexedDB 数据库**，`storageManager.exportData()` **不包含**头像库。备份/恢复不含头像。

### 6.6 导入导出

**导出**（`exportData`，L636）：

```
{ car_list, filter_keyword_title, filter_keyword_review, setting, blacklist,
  blacklist_car_list, favorite_actresses, highlighted_tags }
```

8 张表全量，一个 JSON 对象。

**导入**（`importData`，L627）：

```js
// 先 clear() 整个 store，再逐表写入
```

**这是破坏性操作**：`clear()` 清空 `appData` 里的一切，包括未在导入 JSON 里出现的表。若导入一份"只有 car_list"的手工 JSON，其他 7 张表会被清空。代码里没有"合并"选项，也没有导入前自动备份。

**两条导入通路**：

| 通路 | 入口 | 说明 |
| --- | --- | --- |
| 本地文件 | 设置面板 `importData`（L7367） | 选文件 → 读文本 → `JSON.parse` → `importData` |
| WebDAV | `openFileListDialog` 的"恢复"（L7462） | 下载远端文件 → `importData` |

两者最终都汇到 `storageManager.importData`。

### 6.7 缓存清理

设置面板 `cache-panel` 有"清理缓存"入口（`cleanAllJhsLocalStorageCache`，L7605），逻辑是遍历 `cacheItems`（L6811-6835）里的 6 个键逐个 `localStorage.removeItem`：

| 缓存项 | key |
| --- | --- |
| 🎥 预览视频缓存 | `jhs_dmm_video` |
| 🌍 第三方站点缓存 | `jhs_other_site` |
| 🖼️ 缩略图缓存 | `jhs_screenShot` |
| 🆎 标题翻译 | `jhs_translate` |
| 👩 演员信息 | `jhs_actress_info` |
| ⭐ Top250\|热播 评分数据 | `jhs_score_info` |

**另外还会多删一个**：`cleanAllJhsLocalStorageCache` 在循环之后固定追加 `localStorage.removeItem("jhs_other_site_dmm")`（L7607）；单独点"预览视频缓存"的清理按钮时也会连带删掉它（L7243 `"jhs_dmm_video" === key && localStorage.removeItem("jhs_other_site_dmm")`）。所以实际清理范围是 6 个可见项 + 1 个跟删项。

**注意它只清 localStorage，不动 localforage**——业务数据（四态、黑名单、收藏）不会被这里误删。这是有意的安全边界。

---

## 7. 网络层

### 7.1 gmHttp 封装

`gmHttp`（L1203-1352）是对 `GM_xmlhttpRequest` 的统一封装，同时挂在 `window` 与 `unsafeWindow` 上（沙箱内外的页面脚本都能用）。

**六个方法**：

| 方法 | 行号 | Content-Type | 返回 |
| --- | --- | --- | --- |
| `get` | L1204 | — | 文本 |
| `post` | L1207 | `application/json` | JSON 或文本 |
| `postForm` | L1215 | `application/x-www-form-urlencoded` | 同上 |
| `postFileFormData` | L1222 | `multipart/form-data` | 同上 |
| `downloadFileInChunks` | L1231 | — | 文本（分块下载后拼 Blob） |
| `gmRequest` | L1308 | — | 底层实现 |

**`gmRequest` 的四项能力**：

1. **超时**：`httpTimeout` 默认 `5000` ms（设置项可改，L1232）。
2. **重试**：`httpRetryCount` 默认 `3` 次。重试判断由 `utils.retry`（L1168）决定——**不可重试的响应文案**：
   - `"Just a moment"`（Cloudflare 挑战页）
   - `"重定向"`（脚本自己抛的重定向错误）
   - `"404 page not found"` / `"404 not found"`
   - `"已過期"`

   这五类属于"重试也没用"，直接放弃，避免无谓的三倍流量。
3. **重定向劫持判定**：`noRedirect: true` 时比较最终 URL 与请求 URL，不一致直接 reject：

   ```
   请求被重定向了,URL是: {finalUrl}
   ```

   用途：检测被 ISP/运营商/镜像站劫持的情况（尤其是 javdb 域名），让调用方明确知道"这个响应不是我要的"。
4. **响应解析**：2xx 时先尝试 `JSON.parse`，失败则返回原文本（兼容 HTML 与 JSON 两种返回）；非 2xx 时也尝试 `JSON.parse`（有些接口用 4xx 返回结构化错误体），再 reject。

**`downloadFileInChunks` 的分块下载**（L1231-1307）

| 步骤 | 做法 |
| --- | --- |
| 1. 探测大小 | `Range: bytes=0-0` 先发一个单字节请求 |
| 2. 取总长 | 从 `content-range` 头用正则抠出总字节数 |
| 3. 兜底 | 服务端返回 200（不支持 Range）时退回 `content-length` 并 `clog.warn` |
| 4. 分块 | `CHUNK_SIZE = 1048576`（1 MiB），逐块 `responseType: "arraybuffer"` |
| 5. 合并 | `new Blob(chunks).text()` |

为什么要分块：115 网盘目录树、大 JSON 备份这类响应可能几十 MB，单次 `GM_xmlhttpRequest` 容易被 TM 或浏览器截断/超时。

**已知限制**：分块下载最后用 `.text()` 取文本，**不能下载二进制文件**（图片、压缩包）。这是它只用于"文本型大响应"的原因。

### 7.2 AsyncQueue 并发队列

`AsyncQueue`（L3617-3630）是一个极简的串行队列：

| 方法 | 行号 | 作用 |
| --- | --- | --- |
| `addTask` | L3618 | 把 async 函数推入队列 |
| `waitAllFinished` | L3626 | 等全部任务结束 |

内部实现是 `this.queue = this.queue.then(task).catch(...)` 的 Promise 链，`catch` 吞掉单个任务的异常，保证一个任务失败不会卡死整个队列。

**三个使用点**：

| 使用点 | 目的 |
| --- | --- |
| `TaskPlugin.storageQueue`（L9447 段） | 串行写库，防 localforage 并发写错乱 |
| `OtherSitePlugin.asyncQueue`（L3631 段） | 串行抓 10 个第三方站，避免瞬间 10 个请求 |
| `SettingPlugin` 的写操作 | 串行写设置 |

### 7.3 外部接口清单

**自有/私有 API**

| 接口 | 用途 | 鉴权 |
| --- | --- | --- |
| `https://jdforrepam.com/api/v1/*` | JavDB 私有 API（评论/相关/磁力/热播/Top250） | 签名（300s） |
| `https://jdforrepam.com/api/v4/movies` | 影片详情 | 签名 |
| `https://jdforrepam.com/api/v2/search` | 影片搜索（伪装 Dart UA） | 签名 |
| `https://jdforrepam.com/api/v1/sessions` | 登录 | 设备指纹 |
| `https://c0.jdbstatic.com` | 图片 CDN 代理前缀（由 `/rhe951l4q` 路径正则改写而来） | 无 |

**站点主站**

| 接口 | 用途 |
| --- | --- |
| `javdb.com` / 镜像 | 列表、详情、演员、收藏、搜索 |
| `www.javbus.com` | 同上（结构不同） |
| `javtrailers.com` | 预告片独立模式 |
| `subtitlecat.com` | 字幕站适配 |

**第三方数据源**

| 接口 | 用途 |
| --- | --- |
| `https://api-shoulei-ssl.xunlei.com/oracle/subtitle` | 迅雷字幕检索 |
| `https://translate-pa.googleapis.com/v1/translate` | 标题翻译（裸 `fetch`） |
| `https://ja.wikipedia.org/wiki/{name}` | 演员信息（条目页 HTML 解析） |
| DMM affiliate API（`api_id=UrwskPfkqQ0DuVry2gYL`） | 预告片内容 ID |
| `dmm.co.jp` | 预告片页面解析 |
| `https://u9a9.com` / `https://u3c3.com` / `https://sukebei.nyaa.si` | 磁力聚合 |
| `https://www.google.com/searchbyimage/upload` | 以图识图（旧版） |
| `https://lens.google.com/v3/upload` | 以图识图（Lens） |
| `https://yandex.com/images/search` | 以图识图 |
| Imgur API（`Client-ID d70305e7c3ac5c6`） | 图床（Yandex 用） |
| `https://115.com/?ct=offline&ac=space` | 115 离线下载令牌 |
| `115.com` 离线接口 | 提交磁力任务 |
| `115.com` 目录接口（拼写 `offine`） | 网盘文件匹配 |
| `dav.jianguoyun.com` | WebDAV 备份 |
| `beta.magnet.pics` / `btsow.lol` | 备用磁力源 |
| `123av` 系列 | FC2 数据 |
| `javstore.net` / `javbest` | 预览截图 |

**域名放行**：上述域名必须出现在 metadata 的 31 个 `@connect` 中（外加通配 `*` 兜底），否则 `GM_xmlhttpRequest` 被 TM 拦截。`dav.jianguoyun.com` 例外——它靠 `JAV-JHS.options.json` 的 `use_connects` 追加。

### 7.4 请求伪装与反爬应对

| 场景 | 手段 | 行号 |
| --- | --- | --- |
| JavDB API 搜索 | 伪装 Dart/3.5 客户端 UA 与 Accept | L672 |
| DMM 预告片 | 写 Cookie `age_check_done=1` 过年龄墙 | L2496 段 |
| 磁力聚合 | 带 `Referer` + UA 直连 | L8671 段 |
| 115 | 先取 `sign`/`time` 再提交 | L8978 段 |
| Cloudflare 挑战 | `utils.retry` 识别 `"Just a moment"` 后不重试 | L1168 |
| 重定向劫持 | `noRedirect` 比对最终 URL | L1308 |

---

## 8. 完整设置项清单

设置项全部存在 localforage 的 `setting` 表（单个对象），通过 `getSetting(key, default)` 读取、`saveSettingItem(key, value)` 单键写入、`saveSetting(obj)` 整体覆盖。

**类型归一**（`getSetting`，L608）：`"true"/"false"` → boolean，纯数字字符串 → Number。这处理的是"从表单读回来都是字符串"的问题。

### 8.1 界面与显示

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `tagPosition` | `"rightTop"` | string | 状态角标位置（`rightTop`/其他=左上） | 5.1 |
| `movieShowType` | `"hide"` | string | 隐藏模式：`hide`（消失）/ `visibility`（占位隐形） | 5.1 |
| `movieShowType`（非法值） | — | — | 抛 `movieShowType值有误:` | 5.1 |
| `showFilterItem` | `no` | string | 显示已屏蔽条目 | 5.1 |
| `showFavoriteItem` | `yes` | string | 显示已收藏条目 | 5.1 |
| `showHasDownItem` | `yes` | string | 显示已下载条目 | 5.1 |
| `showHasWatchItem` | `yes` | string | 显示已观看条目 | 5.1 |
| `showFilterActorItem` | `no` | string | 显示演员被屏蔽条目 | 5.1 |
| `showFilterKeywordItem` | `no` | string | 显示关键词屏蔽条目 | 5.1 |
| `showAllItem` | `no` | string | 强制显示全部（临时关闭隐藏） | 5.1 |
| `hoverBigImg` | `no` | string | 封面悬停放大预览 | 5.3 |
| `enableVerticalModel` | — | string | 图片显示模式（影响封面比例 142%/67%） | 5.3 |
| `containerColumns` | `5` | number | 设置面板列数 | 8.x |
| `enableClog` | `yes` | string | 显示 CLog 日志面板 | 5.28.2 |
| `clogMsgCount` | `2000` | number | CLog 最大条目数 | 5.28.2 |
| `enableScreenSvg` | `yes` | string | 显示预览截图按钮 | 5.25 |
| `enableVideoSvg` | `yes` | string | 显示预告片按钮 | 5.16 |
| `enableHandleSvg` | `yes` | string | 显示操作按钮 | 5.7 |
| `enableSiteSvg` | `yes` | string | 显示第三方站源按钮 | 5.24 |
| `enableCopySvg` | `yes` | string | 显示复制按钮 | 5.7 |

### 8.2 列表页行为

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `autoPage` | — | string | 瀑布流自动翻页总开关 | 5.2 |
| `dialogOpenDetail` | `yes` | string | 点封面在弹层内开详情（`no` 则新标签页） | 5.1 |
| `needClosePage` | — | string | 详情页操作后是否自动关页 | 5.9 |
| `translateTitle` | `yes` | string | 列表页标题机翻 | 5.23 |
| `enableSaveActressCarInfo` | `no` | string | 标记状态时额外抓详情页补演员名 | 5.1/5.29 |
| `showWaitCheckBtn` | `yes` | string | 显示"打开未鉴定"按钮 | 5.7 |
| `showWaitDownBtn` | `yes` | string | 显示"打开已收藏"按钮 | 5.7 |
| `randomOpenWaitDown` | `no` | string | 打开已收藏时随机跳页 | 5.7 |
| `waitCheckCount` | `5` | number | 未鉴定判定阈值 | 5.7 |
| `enableTitleSelectFilter` | `yes` | string | 右键选词屏蔽（标题 + 评论） | 5.5.3/5.5.4 |

### 8.3 详情页增强

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `videoQuality` | — | string | 预告片默认画质档位 | 5.16 |
| `enableLoadPreviewVideo` | — | string | 加载 DMM 预告片 | 5.16 |
| `enableLoadReview` | — | string | 加载 JavDB 评论 | 5.18 |
| `reviewCount` | `20` | number | 每页评论条数 | 5.18 |
| `enableLoadRelated` | `no` | string | 加载相关清单 | 5.18 |
| `enableMagnetsFilter` | — | string | 磁力质量过滤 | 5.10 |
| `enableLoadOtherSite` | — | string | 加载第三方站源 | 5.24 |
| `enableLoadScreenShot` | — | string | 加载预览截图 | 5.25 |
| `enableLoadActressInfo` | — | string | 加载演员信息 | 5.19 |
| `enable115Match` | — | string | 115 网盘文件匹配 | 5.20 |
| `savePath115` | `"云下载"` | string | 115 离线保存路径（支持 `{ny}`/`{date}`） | 5.20 |

### 8.4 定时任务

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `checkConcurrencyCount` | `2` | number | 并发请求上限 | 5.13 |
| `checkRequestSleep` | `100` | number | 请求间隔（ms） | 5.13 |
| `enableCheckBlacklist` | `yes` | string | 启用黑名单自动刷新 | 5.13 |
| `checkBlacklist_intervalTime` | `12` | number | 刷新间隔（小时） | 5.13/5.15 |
| `checkBlacklist_ruleTime` | `8760` | number | 停更多久后停止追踪（小时） | 5.13/5.15 |
| `enableCheckFavoriteActress` | `yes` | string | 启用收藏演员同步 | 5.29 |
| `checkFavoriteActress_IntervalTime` | `24` | number | 同步间隔（小时） | 5.29 |
| `enableCheckNewVideo` | `yes` | string | 启用新作品检测 | 5.22 |
| `checkNewVideo_intervalTime` | `12` | number | 检测间隔（小时） | 5.22 |
| `checkNewVideo_ruleTime` | `8760` | number | 新作品追踪有效期（小时） | 5.22 |
| `enableFavoriteActresses` | `yes` | string | 显示收藏演员面板 | 5.29 |

### 8.5 网络

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `httpTimeout` | `5000` | number | 单请求超时（ms） | 7.1（全局） |
| `httpRetryCount` | `3` | number | 重试次数 | 7.1（全局） |

### 8.6 快捷键（15 项）

| 设置键 | 默认值 | 作用域 | 说明 |
| --- | --- | --- | --- |
| `filterHotKey` | `a` | 图片 | 屏蔽当前番号 |
| `favoriteHotKey` | `s` | 图片 | 收藏当前番号 |
| `hasDownHotKey` | （空） | 图片 | 标记已下载 |
| `hasWatchHotKey` | （空） | 图片 | 标记已观看 |
| `speedVideoHotKey` | `z` | 详情页 | 预告片快进 5 秒 |
| `foldCategoryHotKey` | （空） | 全局 | 折叠/展开分类 |
| `clogHotKey` | （空） | 全局 | 折叠/展开 CLog |
| `showFilterItemHotKey` | （空） | 全局 | 切换"显示已屏蔽" |
| `showFilterActorItemHotKey` | （空） | 全局 | 切换"显示演员屏蔽" |
| `showFilterKeywordItemHotKey` | （空） | 全局 | 切换"显示关键词屏蔽" |
| `showFavoriteItemHotKey` | （空） | 全局 | 切换"显示已收藏" |
| `showHasDownItemHotKey` | （空） | 全局 | 切换"显示已下载" |
| `showHasWatchItemHotKey` | （空） | 全局 | 切换"显示已观看" |
| `showAllItemHotKey` | （空） | 全局 | 切换"显示全部" |
| `enableImageHotKey` | `no` | — | 图片级热键总开关（关闭时只注册全局热键） |

默认值写死在 HTML 的 `data-default-hotkey` 属性上，只有 3 个（`filterHotKey="a"`、`favoriteHotKey="s"`、`speedVideoHotKey="z"`）。

### 8.7 站点域名（8 项，可改镜像）

| 设置键 | 对应站点 | 影响功能 |
| --- | --- | --- |
| `javDbUrl` | JavDB 主站 | 5.24、5.13、5.29 |
| `javBusUrl` | JavBus 主站 | 5.24 |
| `javTrailersUrl` | JavTrailers | 5.24 |
| `av123Url` | 123Av（FC2） | 5.24、5.12 |
| `jableUrl` | Jable | 5.24 |
| `avgleUrl` | AVGLE | 5.24 |
| `missAvUrl` | MissAV | 5.24 |
| `supJavUrl` | SupJav | 5.24 |

保存时会 `.replace(/\/$/, "")` 去掉尾斜杠（L7301-7308），因为后续都是 `${base}/path` 拼接。

### 8.8 高亮与 WebDAV

| 设置键 | 默认值 | 类型 | 作用 | 影响功能 |
| --- | --- | --- | --- | --- |
| `highlightedTagNumber` | `1` | number | 高亮标签显示数量 | 5.5.5 |
| `highlightedTagColor` | `"#ce2222"` | string | 高亮颜色 | 5.5.5 |
| `webDavUrl` | `""` | string | WebDAV 地址 | 5.21 |
| `webDavUsername` | `""` | string | WebDAV 用户名 | 5.21 |
| `webDavPassword` | `""` | string | WebDAV 密码（明文存储） | 5.21 |
| `refresh_token` | `""` | string | JavDB 登录刷新令牌 | 5.18 |

### 8.9 设置面板结构

`SettingPlugin` 的对话框（L6892）有 **8 个侧边面板**（`data-panel`）：

| 面板 | 内容 |
| --- | --- |
| `backup-panel` | WebDAV 配置、备份/恢复/列表、本地导入导出 |
| `base-panel` | 画质、评论数、角标位置、隐藏模式等基础项 |
| `filter-panel` | 标题关键词、评论关键词、高亮标签配置 |
| `task-panel` | 定时任务间隔、并发、规则时间 |
| `domain-panel` | 8 个站点 URL + 启用站点勾选 |
| `hotkey-panel` | 15 个快捷键录制 |
| `cache-panel` | 6 项缓存清理 |
| `tip-author-panel` | 帮助与作者信息 |

**保存流程**（`saveForm`，L7268-7340）：

1. 收集约 40 个字段；
2. 8 个 URL 去尾斜杠；
3. `saveSetting(obj)` 整体写入；
4. `show.ok("保存成功")`；
5. `window.refresh()`；
6. `NewVideoPlugin.resetBtnTip()` + `BlacklistPlugin.resetBtnTip()` + `BlacklistPlugin.reloadTable()`。

第 6 步是因为间隔时间改了，按钮上的"上次检查时间 + 间隔"提示需要重算。

---

## 9. 代码结构地图

源码 10349 行，单文件 IIFE，无构建产物（虽有 `__defProp` 等打包垫片，实际是 esbuild 打包后的单文件）。按行号分区：

### 9.1 头部与常量（L1-200）

| 区间 | 内容 |
| --- | --- |
| L1-69 | `@metadata` 块（9 个 `@require`、31 个 `@connect`） |
| L71-80 | esbuild 垫片：`__defProp` / `__typeError` / `__publicField` / `__privateMethod` |
| L82-142 | 全局常量：站点判定、四态、`qualityOptions`（12 项） |
| L144-175 | 4 段超长 CSS 字符串（`detailPageCss` / `javBusStyle` / `javdbStyle` / `mainCss`）+ `insertStyle` |

### 9.2 存储层（L177-644）

| 区间 | 内容 |
| --- | --- |
| L177-201 | 私有方法 `setItem_fn` / `saveFilterItem_fn` |
| L202-226 | `StorageManager` 构造：8 张表键名、localforage 实例、4 个缓存字段、单例守卫 |
| L227-400 | `car_list` 读写：`getCarList` / `getCar` / `_handleSingleCar` / `saveCar` / `updateCarInfo` / `saveCarList` / `removeCar` / `batchRemoveCars` |
| L401-484 | 黑名单演员 + 派生番号表 |
| L485-570 | 收藏演员 |
| L571-607 | 高亮标签 + 关键词 |
| L608-643 | 设置 + 导入导出 |

### 9.3 API 层（L646-780）

| 区间 | 内容 |
| --- | --- |
| L646-660 | `apiUrl` + `buildSignature`（300 秒签名） |
| L661 | `_updateImgServer` + `javDbApi` 对象起点 |
| L662-780 | 12 个 API 方法（评论/搜索/详情/相关/磁力/热播/登录/Top250/签名管理） |

### 9.4 工具层（L782-1702）

| 区间 | 内容 |
| --- | --- |
| L782-1202 | `Utils` 类（39 个方法，导出为 `window.utils`） |
| L1203-1352 | `gmHttp`（6 个方法） |
| L1354-1357 | `storageManager` 导出 + `BroadcastChannel` 创建 + `window.refresh` |
| L1358-1405 | 跨标签缓存清理 + 接收端 |
| L1408-1433 | `window.loading`（加载遮罩） |
| L1435-1491 | `window.show`（Toastify 封装） |
| L1493-1556 | `showImageViewer`（Viewer 封装） |
| L1558-1672 | `ImageHoverPreview` 类（悬停放大） |
| L1674-1702 | CLog 样式与类起点 |

### 9.5 基础设施（L1703-2115）

| 区间 | 内容 |
| --- | --- |
| L1703-1973 | `CLog` 类（日志控制台） |
| L1974-2008 | 全局异常捕获（`error` / `unhandledrejection`） |
| L2010-2114 | Tooltip 系统 |

### 9.6 插件框架（L2116-2400）

| 区间 | 内容 |
| --- | --- |
| L2116-2177 | `PluginManager`（register / getBean / processCss / processPlugins） |
| L2179-2375 | `BasePlugin`（18 个内联 SVG + 选择器 + 番号解析） |
| L2377-2390 | `DetailPagePlugin`（`target=_blank` 补丁） |
| L2392-2400 | `selectDefaultQuality` + `CACHE_KEY` |

### 9.7 预告片与字幕（L2401-2903）

| 区间 | 内容 |
| --- | --- |
| L2401-2568 | `DmmVideoFetcher`（缓存/搜索/解析/筛选） |
| L2569-2570 | `getDmmVideo` 入口 |
| L2571-2737 | `PreviewVideoPlugin`（播放器） |
| L2738-2803 | `HotkeyManager` |
| L2804-2885 | `JavTrailersPlugin`（跳广告） |
| L2886-2903 | `SubTitleCatPlugin` |

### 9.8 列表页与详情页功能插件（L2904-3616）

| 区间 | 内容 |
| --- | --- |
| L2904-3073 | `Fc2Plugin` |
| L3074-3124 | `HighlightMagnetPlugin` |
| L3125-3204 | `FoldCategoryPlugin` |
| L3205-3295 | `ActressInfoPlugin` |
| L3296-3375 | `HitShowPlugin` |
| L3376-3543 | `TOP250Plugin` |
| L3544-3616 | `NavBarPlugin` |

### 9.9 队列与站源（L3617-4340）

| 区间 | 内容 |
| --- | --- |
| L3617-3630 | `AsyncQueue` |
| L3631-3913 | `OtherSitePlugin`（10 个站源） |
| L3914-3996 | `BusDetailPagePlugin` |
| L3997-4339 | `DetailPageButtonPlugin` |

### 9.10 历史/评论/屏蔽/列表（L4340-6050）

| 区间 | 内容 |
| --- | --- |
| L4340-4810 | `HistoryPlugin`（Tabulator 鉴定表） |
| L4811-4953 | `ReviewPlugin` |
| L4954-4980 | `FilterTitleKeywordPlugin` |
| L4981-5323 | `categoryMap`（约 500 个分类键） |
| L5324-5805 | `BlacklistPlugin` |
| L5806-5979 | `ListPageButtonPlugin` |
| L5980-5991 | `translateText` |
| L5992-6049 | `TAG_STYLES`（8 项角标样式） |

### 9.11 列表页主干（L6051-6695）

| 区间 | 内容 |
| --- | --- |
| L6051-6527 | `ListPagePlugin`（过滤/染色/点击/热键/高清图/翻译/跳页） |
| L6528-6695 | `AutoPagePlugin`（瀑布流） |

### 9.12 设置与备份（L6696-7715）

| 区间 | 内容 |
| --- | --- |
| L6696-6804 | `WebDavApi` |
| L6805 | `helpHtml` |
| L6807-7610 | `SettingPlugin`（8 面板 + 设置 DOM + 保存 + 备份） |
| L7611-7715 | `BusPreviewVideoPlugin` |

### 9.13 以图识图与剩下功能（L7716-9446）

| 区间 | 内容 |
| --- | --- |
| L7716-7902 | `ImageRecognitionPlugin` |
| L7903-7914 | `BusNavBarPlugin` |
| L7915-8004 | `RelatedPlugin` |
| L8005-8080 | `WantAndWatchedVideosPlugin` |
| L8081-8259 | `CoverButtonPlugin`（封面按钮组 + 动画） |
| L8260-8606 | `Fc2By123AvPlugin` |
| L8607-8812 | `MagnetHubPlugin`（三引擎） |
| L8813-8917 | `ScreenShotPlugin` |
| L8918-8925 | `getDownPathList` / `searchFiles` |
| L8926-9060 | `WangPan115TaskPlugin` |
| L9061-9261 | `_WangPan115MatchPlugin` |
| L9262-9360 | `FavoriteActressesPlugin` |
| L9361-9411 | `BusImgPlugin` |
| L9412-9446 | `TranslatePlugin` |

### 9.14 定时任务与新作品（L9447-10229）

| 区间 | 内容 |
| --- | --- |
| L9447-9737 | `TaskPlugin`（三大定时任务） |
| L9738-9795 | `CDN_SOURCES` + Gfriends `dbHelper` |
| L9796-9871 | `buildAvatarMap` |
| L9872-10229 | `NewVideoPlugin` |

### 9.15 启动（L10230-10349）

| 区间 | 内容 |
| --- | --- |
| L10230-10253 | `layer.close` / `layer.open` 补丁 |
| L10254-10260 | CSS 资源注入（toastify / viewer / tabulator） |
| L10261-10328 | `pluginManager` IIFE：实例化 + 32/24 个插件注册 + 独立站点模式 |
| L10330-10331 | `processCss()` |
| L10332-10349 | 启动 IIFE：页面类型判定 + 语言检查 + `processPlugins()` |

---

## 10. 已知限制与可改进点

以下全部来自源码可直接验证的实现细节，不做推测。

### 10.1 确证的功能缺陷

| 编号 | 位置 | 问题 | 影响 |
| --- | --- | --- | --- |
| D1 | L8973-8977 | `getSavePathId` 无 `return` 语句 | 115 离线保存路径设置完全无效，永远落到默认目录 |
| D2 | L2124 附近 | `PluginManager.register` 重名报错用未定义变量 `name` | 重名时提示是 `插件"undefined"已注册`，无法定位是哪个插件 |
| D3 | L1558-1672 | `ImageHoverPreview.destroy` 解绑函数引用不一致 | `removeEventListener` 无效，反复创建会累积监听器 |
| D4 | L4348 | `initCss` 的 `</style` 缺 `>` | 该段样式可能影响后续 HTML 解析（浏览器容错，通常无害） |
| D5 | L8673 | `sessionStorage.getItem` 只读不判断 | 磁力聚合缓存形同虚设，每次切换标签都重发请求 |
| D6 | L8745-8776 | `parseBTSOW` 无引擎引用 | 死代码，占体积 |
| D7 | L6422-6432 | JavDB 高清图二次替换 | 冗余空操作，每次多一次 `getBoxCarInfo` 调用 |

### 10.2 硬编码与脆弱耦合

| 类别 | 具体项 | 风险 |
| --- | --- | --- |
| 第三方凭证 | Google 翻译 API key（L5980 段） | 公开可读，随时可能被吊销 |
| 第三方凭证 | Imgur `Client-ID d70305e7c3ac5c6` | 匿名额度有限 |
| 第三方凭证 | DMM `api_id` / `affiliate_id`（L2420 段） | 作者账号，失效即断链 |
| 设备指纹 | `device_uuid = 04b9534d-...`（L749） | 所有用户共用，易被限流 |
| 图床切换 | `https://c0.jdbstatic.com`（L661） | 写死，站点换图床即失效 |
| 签名盐 | 128 位十六进制常量 + `nonce "lpw6vgqzsp"`（L648） | 服务端改算法即全断 |
| 分页上限 | `maxPage = 60` / `c11` 时 `30`（L6598） | 深分页靠 `Beyond60Plugin`，该插件未在主注册表注册 |
| 年份下限 | Top250 的 `2008`（L3376 段） | 无法调整 |
| CDN 列表 | `CDN_SOURCES`（L9738） | 全部失效后头像不显示 |
| 响应式断点 | 导航栏 `1023` / `1600`（L3544 段） | 不跟随站点媒体查询 |

### 10.3 站点改版脆弱点

所有解析都基于 CSS 选择器与文案匹配，站点改版即失效：

| 依赖 | 位置 | 说明 |
| --- | --- | --- |
| `.movie-list` / `.masonry` | `getSelector`（L2277） | 列表容器 |
| `.video-title strong` | `getBoxCarInfo`（L2300） | 番号 |
| `a[title="複製番號"]` | `getPageInfo`（L2211） | 详情页番号 |
| `strong:contains("日期:")` | 同上 | 发行日期（中文文案匹配） |
| `.section-meta:contains('男優')` | `getActressPageInfo`（L2239） | 演员性别（文案匹配） |
| `.info` 含"無碼" | `scrapeActorInfo`（L9602） | 有无码判定（文案匹配） |
| `/由(\d+)人/` | `sortItems`（L5928） | 评价人数（文案匹配） |
| `"字幕"` | `HighlightMagnetPlugin`（L3098 段） | JavBus 字幕判定（文案匹配） |
| `"javbus"` | `parseAndSaveFilterInfo`（L5765） | 站点嗅探（文案匹配） |
| `"簽名已過期"` | 评论加载（L4874 段） | 签名过期判定（文案匹配） |
| `"Just a moment"` 等 5 条 | `utils.retry`（L1168） | 不可重试判定（文案匹配） |

**文案匹配是全脚本最大的脆弱面**：中英文案、繁简差异、标点变化任一改动都会静默失效（不报错、只是功能不再生效）。

### 10.4 性能与资源

| 问题 | 位置 | 说明 |
| --- | --- | --- |
| 全量读库 | `filterMovieList`（L6162） | 每次过滤读全部 `car_list`，上万条时仍可接受（百毫秒级）但随数据增长 |
| 前端分页 | `getDataList`（L4494） | 历史表全量读入再 `slice`，大数据量下打开慢 |
| 翻译无并发限 | `translate`（L6455） | 一页 30 卡发 30 个请求，易限流 |
| 翻译无超时重试 | `translateText`（L5980） | 唯一裸 `fetch`，不受 `httpTimeout` 控制 |
| 缓存无上限 | `jhs_translate` / `jhs_screenShot` | 无限增长，配额撑满后静默停止写入 |
| 缓存无过期 | `jhs_dmm_video` / `jhs_actress_info` | 数据源变化后不更新 |
| 图片无懒加载 | `addImg`（L8885） | 一次插入几十张大图 |
| 常驻轮询 | CLog、热播 500ms、任务 5 分钟 | 页面停留期间一直在跑 |
| 串行站源 | `OtherSitePlugin.asyncQueue`（L3631 段） | 10 站串行，最坏等 10 次超时 |

### 10.5 数据安全

| 问题 | 位置 | 说明 |
| --- | --- | --- |
| WebDAV 密码明文 | `setting` 表（L6952-6954） | 无加密，同源脚本可读 |
| API token 明文 | `jhs_appAuthorization`（L763） | localStorage 明文 |
| 导入是破坏性的 | `importData`（L627） | 先 `clear()` 全部，无合并选项、无自动备份 |
| 恢复失败即数据全空 | 同上 | `clear()` 后写入失败 = 数据丢失 |
| 无 schema 版本 | `version: 1`（L217） | 表结构变化无迁移路径 |
| 删除无回收站 | `handleDelete`（L4738） | 历史表删了就没了 |
| 备份不含头像库 | `exportData`（L636） | 头像在独立的 `filetreeStore` |

### 10.6 交互与体验

| 问题 | 说明 |
| --- | --- |
| 图片级热键需悬停 | 鼠标不在封面上按键无效，用户易误判为 bug |
| 磁力过滤不能反向 | `showAll` 展开后需刷新才能恢复过滤 |
| 屏蔽无快捷解除 | 只能从历史表删除 |
| 长任务无取消 | 屏蔽上百页或定时任务期间只能刷页面 |
| 中断不写时间戳 | 任务被中断后 `localStorage` 时间戳不更新，下次仍会重跑 |
| 隐藏的两种模式无 UI 提示 | 用户可能不理解 `visibility` 模式为何留灰框 |
| 虚拟演员角标语义错 | 标签屏蔽显示为"♀️ 女演员屏蔽"（`role` 落到 `else` 分支） |
| 搜索页不隐藏 | 只打角标，用户可能以为过滤失效 |

### 10.7 可改进方向（基于上述事实的直接推论）

1. 修 `getSavePathId` 的 `return`（D1）—— 一行改动，恢复 115 路径功能。
2. 给 `importData` 加合并模式与导入前自动备份。
3. 给 `jhs_translate` / `jhs_screenShot` 加 LRU 上限与过期时间。
4. 把文案匹配（`"無碼"`、`"由N人"`、`"字幕"`、`"javbus"`）抽成可配置的站点适配层，或改用结构化数据（`data-*` 属性、JSON-LD）。
5. 分页上限 `maxPage` 提到设置项；`Beyond60Plugin` 注册进主表。
6. 给 `translateText` 换成 `gmHttp.post`，获得超时与重试。
7. 给 `sessionStorage` 缓存加真正的读写判断（D5）。
8. 虚拟演员在角标优先级链里单独一档，避免语义混淆。
9. 长任务加"中止"按钮与进度条，中断时写时间戳。
10. 备份包含 `filetreeStore` 头像库，或明确在 UI 上提示"头像不备份"。

---

## 11. 附录

### 附录 A：正则清单

| 正则 | 位置 | 用途 |
| --- | --- | --- |
| `/(^|;)\s*locale\s*=\s*en\s*($|;)/i` | L10345 | 检测浏览器语言为英文 → 报错常驻 |
| `/\/actors\/([^/?]+)/` | `getActressId` L2236 | 从 URL 取演员 ID |
| `/_\d{4}-\d{2}-\d{2}$/` | `getPageInfo` L2222 | 去 JavBus 番号末尾日期后缀 |
| `/^[a-zA-Z\s]+$/` | `_formatWesternCar` L2330 | 判是否西文番号 |
| `/\d{2}(\d{2})-(\d{2})-(\d{2})/` | `_formatWesternCar` L2330 | 拆解日期拼 `X.YY.MM.DD` |
| `/\/(imgs\|pics)\/(thumb\|thumbs)\//` | `THUMB_PATH_REGEX` L6435 | JavBus 缩略图路径 |
| `/(\.jpg\|\.jpeg\|\.png)$/i` | `IMG_EXT_REGEX` L6435 | 图片扩展名 |
| `/ps(\.jpg\|\.jpeg\|\.png)$/i` | `DMM_THUMB_REGEX` L6435 | DMM 缩略图后缀 |
| `/\/(page\|star\/[^/]+)\/(\d+)/` | `getInitialPageNumber` L6544 | JavBus 页码 |
| `/[?&]page=(\d+)/` | 同上 | JavDB 页码 |
| `/由(\d+)人/` | `sortItems` L5928 | 评价人数 |
| `/\s*\(\d+\)$/` | `highlightTag` L3166 | 去标签末尾数量后缀 |
| `/const\s+args\s+=\s+(.*);/` | `_extractTrailerLinks` L2506 | 抠 DMM 内嵌数据 |
| `/\/v-scope="Movie\(\{id:\s*(\d+),/` | `get123AvVideoInfo` L8528 | 123Av 影片 ID |
| `/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|\//`（同行还有 magnet/https 两条） | `fetchAndDisplayReviews` L4934 | 清洗评论内下载链接 |
| `/^Shift[a-zA-Z0-9]+$/` | 设置面板校验 L6989 | 拒绝旧格式热键 |
| 链式 `.replace("-c","").replace("-uc","").replace("-4k","")` | `getDataList` L4528 | 搜索时剥磁力后缀（非正则） |
| `/\/$/` | `saveForm` L7301-7308 | 去 URL 尾斜杠 |

### 附录 B：CSS 类名清单

**脚本注入的类**

| 类名 | 用途 | 位置 |
| --- | --- | --- |
| `.jhs-icon` | 脚本图标 | `mainCss` L156 |
| `.menu-box` / `.menu-btn` | 右侧浮动按钮组 | L156（z-index 1000） |
| `.do-hide` | 通用隐藏标记 | L156 |
| `.main-tab-btn` | 详情页标签按钮 | L156 |
| `.jhs-scrollbar` | 自定义滚动条容器 | L157-158 |
| `.status-tag` | 列表页状态角标 | L6251 |
| `.countTable` | 过滤统计表 | L6262 |
| `.highlighted` | 高亮标签 | 样式 L3129-3131，加类 L3148-3149 |
| `.highlight-btn` | 标签星标按钮 | L3152-3160 |
| `.setting-box` / `.mini-setting-box` | 设置入口 | L6860 / L6862 |
| `.top-right-box` | JavBus 右上盒 | L6869-6871（z 12345679） |
| `.magnet-row` / `.high-quality` | 磁力行标记 | L3090 / L3094 |
| `.magnet-tab` | 磁力引擎标签 | L8643 |
| `.magnet-error` | 磁力引擎错误提示 | 样式 L8635，使用 L8685 |
| `#gemini-jump-page-control` | 跳页控件 | L6491 |
| `#jumpPageInput` | 跳页输入框 | L6494 |
| `#foldCategoryBtn` | 折叠按钮 | L3187 |
| `#reviewsContainer` / `#reviewsFooter` | 评论容器 | L4870 / L4871 |
| `#reviewsFold` | 评论折叠按钮 | L4849 |
| `#retryFetchReviews` | 评论重试按钮 | L4893 |
| `#loadMoreReviews` | 加载更多评论 | L4907 |
| `#newVideoCount` | 新作品角标数字 | L9884 |
| `#jhs-check-tag` | `/tags` 页当前标签载体 | 创建 L3184，读取 L5828 |
| `#jhs-search-type` | 导航栏搜索类型 | L3561 |
| `#preview-video` | 预告片播放器容器（无 `#jhs-preview-video`） | L2580 |
| `#jhs-match-*` 前缀类 | 123Av 匹配标记 | L6284 |
| `#enable-magnets-filter` | 磁力过滤按钮 | L4017 |
| `.js-tooltip` | Tooltip 元素 | L2011 |

**依赖的站点类**

| 类名 | 站点 | 用途 |
| --- | --- | --- |
| `.movie-list` / `.item` | JavDB | 列表容器与卡片 |
| `.masonry` | JavBus | 列表容器 |
| `.masonry .item:not(:has(.avatar-box))` | JavBus | 排除演员卡片 |
| `.video-title` | 两者 | 标题（JavBus 可能需 `fixBusTitleBox` 补） |
| `.tags` | JavDB | 角标挂载点 |
| `.item-tag` | JavBus | 角标挂载点 |
| `.pagination-list` / `.pagination-link` / `.pagination-next` | JavDB | 分页 |
| `#next` | JavBus | 下一页 |
| `#magnets-content .name` | JavDB | 磁力行 |
| `#magnet-table` | JavBus | 磁力表 |
| `#waterfall` | JavBus | 瀑布流容器 |
| `.video-meta-panel` | JavDB | 元信息面板 |
| `.section-meta` | JavDB | 演员信息区 |
| `.tabs` / `.main-tabs` | JavDB | 标签栏（按钮组插入点） |
| `#navbar-menu-user .navbar-end` | JavDB | 导航栏右侧 |
| `#mag-submit-show` | JavBus | 磁力提交区（按钮插入点） |
| `.avatar-box` | JavBus | 演员卡片 |
| `.photo-info` | JavBus | 封面信息区 |
| `.layui-layer-shade` | layui-layer | 遮罩计数（滚动锁） |
| `.tabulator-tableholder` | Tabulator | 表格滚动区 |

### 附录 C：z-index 层级表

从低到高：

| z-index | 元素 | 位置 |
| --- | --- | --- |
| `100` | HistoryPlugin 弹层 | L4349 |
| `999` | FoldCategoryPlugin 折叠按钮 | L3131 |
| `1000` | `.menu-box` 右侧按钮组 | L156 |
| `1000` | SettingPlugin 弹层 | L6846 |
| `1000` | 115 匹配标记 | L9070 |
| `12345678` | CLog `lowZIndex`（悬停时降低） | L1967 |
| `12345679` | JavBus `.top-bar` | L148 |
| `12345679` | JavBus 顶右盒 | L6869-6871 |
| `12345679` | javdbStyle 容器 | L154 |
| `12345689` | JavBus `.top-bar`（另一处） | L148 |
| `12345699` | JavBus `.overlay-contentscale` | L148 |
| `12345699` | BusPreviewVideoPlugin 播放器 | L7616 |
| `99999999` | `window.loading` 遮罩 | L1408 |
| `99999999` | CLog 容器 | L1675 |
| `99999999` | PreviewVideoPlugin 播放器 | L2576 |
| `99999999` | Fc2Plugin 弹窗 | L2909 |
| `999999990` | Viewer 看图器 | L1508 |
| `999999991` | layer type:2 弹页 | L953 / L967 |
| `999999999` | Toastify 提示 | L1453 |
| `999999999` | JavTrailers 全屏 | L2804 段 |
| `999999999` | CLog `highZIndex` | L1970 |
| `9999999999` | Tooltip | L2011 |
| `9999999999` | ImageHoverPreview | L1567 |

**层级设计逻辑**：脚本内部元素用 `12xxxxxx` 与 `99xxxxxxx` 两个量级簇，明显高于站点的常规层级（站点通常 <10000），又低于 `9999999999` 的极端值。Tooltip 与悬停预览在最顶层（必须盖住一切），Toastify 次之，layer 弹页再次。

**潜在冲突**：`12345678`（CLog 降低后）低于 JavBus 的 `12345689`，这是有意的——CLog 悬停时让位给站点元素。

### 附录 D：魔法数字表

| 数值 | 含义 | 位置 |
| --- | --- | --- |
| `300` | API 签名有效期（秒） | `buildSignature` L648 |
| `5000` | 默认 HTTP 超时（ms） | `httpTimeout` L1232 |
| `3` | 默认 HTTP 重试次数 | `httpRetryCount` L1232 |
| `1048576` | 分块下载块大小（1 MiB） | `downloadFileInChunks` L1231 |
| `500` | 瀑布流预加载距离（px） | `preloadDistance` L6531 |
| `60` | 瀑布流页数上限 | `loadNextPage` L6598 |
| `30` | `c11` 分类页数上限 | 同上 |
| `10000` | `loopDetector` 超时（ms） | L916 |
| `20` | `loopDetector` 轮询间隔（ms） | L916 |
| `2000` | CLog 最大条目数 | `clogMsgCount` L6948 |
| `50` | 历史表每页条数 | `loadTableData` L4569 |
| `20` | 黑名单表每页条数 | L5527 |
| `30` | 新作品面板每页条数 | `NewVideoPlugin` L9876 |
| `20` | 默认评论每页条数 | `reviewCount` L6926 |
| `5` | 未鉴定判定阈值 | `waitCheckCount` L6929 |
| `2` | 默认并发请求数 | `checkConcurrencyCount` L6933 |
| `100` | 请求间隔（ms） | `checkRequestSleep` L6934 |
| `300000` | 任务轮询周期（ms = 5 分钟） | `doTask` L9516 |
| `12` | 黑名单/新作品默认间隔（小时） | L6936 / L6941 |
| `24` | 收藏演员同步间隔（小时） | L6939 |
| `8760` | 停更判定（小时 = 1 年） | L6937 / L6942 |
| `500` | 一键屏蔽每页间隔（ms） | `filterAllVideo` L5735 |
| `3000` | `loading` 显示关闭按钮延时（ms） | L1420 |
| `10` | layer.close 补丁延迟（ms） | L10234 |
| `8` | Tooltip 安全距（px） | L2027 |
| `50` | Tooltip 防抖（ms） | L2095 |
| `2000` | 磁力复制反馈时长（ms） | `displayResults` L8722 |
| `10000` | 第三方站源缓存（ms） | `CACHE_DURATION` L3705 |
| `200` | 想看/看过列表抓取间隔（ms） | `WantAndWatchedVideosPlugin` L8071 |
| `1.4` | Viewer 默认放大倍数 | `showImageViewer` L1525 |
| `1000` | Toastify 默认时长（ms） | `window.show` L1456 |
| `500` | 热播 `hasFocus` 轮询（ms） | `HitShowPlugin` L3356 |
| `50` | Top250 每页条数 | `TOP250Plugin` L3429 |
| `5` | Top250 页数 | L3400 / L3402 |
| `2008` | Top250 年份下限 | L3464 |
| `80` | 右键选词浮层 Y 偏移（px） | `FilterTitleKeywordPlugin` L4969 |
| `150` | 居中 Toast 的 Y 偏移（`calc(50vh - 150px)`） | `window.show` L1444 |
| `14` / `16` | JavTrailers 广告跳过区间（秒） | `JavTrailersPlugin` L2855 |
| `5` | 快进秒数 | `speedVideo` L4244 |
| `85` / `90` / `70` / `95` | `getResponsiveArea` 各断点比例（%） | `Utils` L1069 |
| `1200` / `768` | `getResponsiveArea` 断点（px） | 同上 |
| `1023` / `1600` | 导航栏响应断点（px） | `NavBarPlugin` L3544 段 |
| `2` | 黑名单角标共用计数器数量（男/女演员两个角标共用 1 个 `currentPageActorFilterCount`） | L6028-6041 |
| `8` | 列表页统计计数器数量 | L6196-6203 |

### 附录 E：四态与常量速查

| 常量 | 值 | 位置 |
| --- | --- | --- |
| `Status_FILTER` | `"filter"` | L82 |
| `Status_FAVORITE` | `"favorite"` | L82 |
| `Status_HAS_DOWN` | `"hasDown"` | L82 |
| `Status_HAS_WATCH` | `"hasWatch"` | L82 |
| `NO` | `"no"` | L82 |
| `YES` | `"yes"` | L82 |
| `CACHE_KEY`（DMM） | `"jhs_dmm_video"` | L2399 |
| `STORE_NAME`（头像） | `"filetreeStore"` | L9754 |
| BroadcastChannel 名 | `"jhs-channel"` | L1356 |
| localforage 库名 | `"JAV-JHS"` / store `"appData"` | L214-219 |
| `apiUrl` | `"https://jdforrepam.com/api"` | L646 |
| 单任务锁名 | `"checkNewActressActorFilterCar"` | L9450 |
| WebDAV 备份目录 | `"JHS-数据备份"` | L6810 |

---

*本文档基于源码逐行核对编写，行号对应 `JAV-JHS.user.js` 版本 3.3.6.031。源码变动后行号可能偏移，请用文中给出的函数名与选择器重新定位。*
