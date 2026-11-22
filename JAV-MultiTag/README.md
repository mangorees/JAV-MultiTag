# JAV-MultiTag

> 面向维护者的项目入口。项目级共享约定见工作区根 [`文档落盘规范.md`](../文档落盘规范.md)；本目录内最高规则见 [`AGENTS.md`](AGENTS.md)。
> 当前目标版本与开发阶段的动态状态统一维护在 [`notes/文档索引.md`](notes/文档索引.md)（AGENTS.md「规则留、状态走」的稳定指针指向该节）。

## 一句话定位

把 JAV-JHS 的六态标注 / 站点适配 / 屏蔽规则 / 聚合排序、Jellyfin番号过滤 的番号查重、MediaTool 的已入库数据能力，融合为**单一自包含**油猴脚本 `JAV-MultiTag`。这是一个**独立新实体**：新 `@name`、新脚本文件、新目录、新 IndexedDB 库，与旧脚本彻底隔离，不覆盖任何现有脚本。

## 开发状态（可用性修复 P01–P18 后，V0.01 未发布）

> 本节为动态状态（AGENTS「规则留、状态走」），以本轮收尾为准；完整开发状态仍以 [`notes/文档索引.md`](notes/文档索引.md) 为唯一稳定指针。**新会话接手请先读 [`notes/V0.01/116-V0.01版本-实施方-现状交接-与参考项目差距对比任务书.md`](notes/V0.01/116-V0.01版本-实施方-现状交接-与参考项目差距对比任务书.md)。**

- **当前阶段**：收尾 + **实机可用性缺陷修复（P01–P18，2026-11-22）**。源码 `@version 0.1.0`，`431666 B / 8248 行`（`sha256 E681B34A8344BCFD…`，mtime 21:00:54，crlf=0）；`dist/JAV-MultiTag.user.js` 与 src 逐字节一致。
- **门禁**：全量 **34 门全部 exit 0**（非零退出 0 门；第 33 门 `tests/verify_list_chain_resilience.js`、第 34 门 `tests/verify_history_pagination.js` 为本轮新增）。此口径为**静态契约与不变式**，SKIP/WARN 属门设计内；**门禁全绿 ≠ 实机可用**（本轮 §2「假有」六条就是门禁全绿却不可用的实例，见 `notes/V0.01/116` §2）。
- **可用性修复（P01–P12）**：用户实机逐条报障（按钮重叠 / 无保存按钮 / 关闭无效 / 页签叠层 / 未沿用基线设计 / 备份恢复缺失 / 旧库数据不可见 / 连击热键无反应），已全部定位根因并修复，另修「列表页含无番号推广卡时整链中断、卡片零角标」与「7 个灰按钮」；详见 `notes/V0.01/115`。
- **可用性修复（P13–P18）**：P13 设置默认值不生效（导致五个连击热键与六个单键热键在新装环境全空）→ 读端合并行默认值；P14 旧库接管写爆 localStorage 配额却仍报成功 → 写失败不打标，标注表主存储迁 IndexedDB（42971 条实测入库）；P15 热键注册早于接管且接管后不刷新 → 装配改为可重入；P16 无 `.tags` 的卡无角标 → 适配器加 `statusTagFallback`；P17 鉴定记录把 42971 行一次性塞进 DOM 致整页卡死 → 分页（默认 50/页）；P18 历史面板未照基线 → 八列 + 表头排序 + 来源色 + 变更下拉 + 详情页，并修掉「旧节点早退」导致新版装了不生效的三处。详见 `notes/V0.01/116`。
- **实机**：P01–P04/P06–P08/P10–P18 主体已在**真实浏览器 javdb.com 验证**（bsk 通道已恢复可用）；**跨站（javbus）与四站 inertia 仍未验**；复制到剪贴板通路未验（jsdom 无 clipboard）。
- **站点**：6 站适配器已注册（javdb / javbus / onejav / avbase / fc2db.com / fc2cmadb）；5 个孤儿站（javday / jav321 / javranking / fd2ppv / fc2db.net）仅开关注册、无适配器，设置项标「（未接入）」，写入不产生行为。
- **未交付项**：规则表写入口未交付（读侧已通）；**查重四源开关键名不匹配**（界面上勾选对查重无效）；**排序功能零消费点**（设置项存在、后端未实现）；**WebDAV 用普通 fetch 而非 `GM_xmlhttpRequest`、无 `@connect`、从未连过真实服务器**；**Z16 跨站同步依赖的 GM 分片层在真机不存在（静默失效）**；**导出物含明文凭据**。以上六条详见 `notes/V0.01/116` §2。
- **发布态**：**V0.01 未发布**，本节为条件交付说明，不构成验收通过结论。

> 注：下方「基本信息」表中的源码行数（896）、权限（仅 unsafeWindow）等为 Phase 0 初版遗留值，**已过期**；权威现值以本节与 `notes/文档索引.md` 为准。

## 基本信息

| 项 | 值 |
| --- | --- |
| 版本 | 目标版本 V0.01；源码 `@version` = **0.1.0**（Phase 0 框架版） |
| 源码 | `src/JAV-MultiTag.user.js`，**896 行**（含空行，`(Get-Content src/JAV-MultiTag.user.js).Count`）；按 13 个 `==== [Zxx] ====` 函数区组织，分区见 `notes/V0.01/019-V0.01版本-实施方-函数区划分表.md` |
| 唯一权威方案 | `notes/V0.01/001-V0.01版本-实施方-最终方案.md`（rev.2） |
| 开工入口 | `notes/V0.01/005-V0.01版本-实施方-实现交接与Phase0任务书.md`（按 007 订正后使用） |
| 功能 | JAV-JHS 六态标注 / 站点适配 / 屏蔽 / 聚合排序 + Jellyfin番号过滤查重 + MediaTool 已入库数据（详见方案） |
| 站点 | 目标 **11 host**（jav 类 7 + fc2 类 4，见下「支持站点」）；`@match` 当前仅 `https://javdb.com/*` 与 `https://www.javbus.com/*` 两站已启用 |
| 依赖 | `@require` jQuery 3.7.1（jsDelivr）；无其他外部依赖 |
| 权限 | `@grant unsafeWindow`；`@run-at document-idle`；未申请 `GM_xmlhttpRequest` / `GM_openInTab`（Phase 0 无跨域与开页需求，按需再加） |
| 安装态 | 尚未安装；待安装后按 `state/JAV-MultiTag.options.json` 回填（**只读，不手改**） |
| 自检 | `node --check src/JAV-MultiTag.user.js` + `node tests/verify_phase0_framework.js`（91 项断言） |

> 多行内容（版本 / 行数 / 依赖 / 权限 / 安装态）为随时间变化的动态状态，源码落地后按 `AGENTS.md` §7 同步义务回填；未落地前如实标注「待」，不编造。

## 安装方式

Tampermonkey 安装**单文件**：把 `src/JAV-MultiTag.user.js` 整个文件作为用户脚本装入（油猴管理面板 → 添加新脚本 → 粘贴 / 导入该文件）。脚本自包含，除 `@require` 的 jQuery 3.7.1 外无需额外安装；`@run-at document-idle`。安装态文件（`state/*.options.json` / `.storage.json`）由 Tampermonkey 生成，**只读、不手改**。

## 支持站点（目标 11 host）

> ⚠️ **Phase 2 站点接入进行中，未接入的站不生效。** 当前源码 `@match` 仅启用 javdb / javbus 两站；下列 11 host 为方案 §5 的目标全集，其余站须待 Phase 2 接入并加 `@match` 后才会生效。

| # | host | 类别 | 接入状态 |
| --- | --- | --- | --- |
| 1 | `javdb.com` | jav · 既有 | 已注册适配器（Phase 0） |
| 2 | `www.javbus.com` | jav · 既有 | 已注册适配器（Phase 0） |
| 3 | `javday.app` | jav · 新增 | Phase 2 待接入（⚠️ 锚点未验证） |
| 4 | `www.jav321.com` | jav · 新增 | Phase 2 待接入（⚠️ 锚点未验证） |
| 5 | `onejav.com` | jav · 新增 | Phase 2 待接入（✅ 锚点已离线复核） |
| 6 | `www.avbase.net` | jav · 新增 | Phase 2 待接入（✅ 锚点已离线复核） |
| 7 | `javranking.cc` | jav · 新增 | Phase 2 待接入（⚠️ 待运行时确认） |
| 8 | `fc2cmadb.com` | fc2 · 新增 | Phase 2 待接入（✅ 取数路径已确认，跨域实机待验） |
| 9 | `fd2ppv.cc` | fc2 · 新增 | Phase 2 待接入（⚠️ 锚点未验证） |
| 10 | `fc2db.com` | fc2 · 新增 | Phase 2 待接入（✅ 锚点已离线复核） |
| 11 | `fc2db.net` | fc2 · 新增 | Phase 2 待接入（⚠️ 零素材，锚点未验证） |

> 站点数口径：9 个新增站（jav 类 5 + fc2 类 4）+ 既有 javdb / javbus 2 站 = 11 host（方案 §5，Q1 已厘清「9 新增」与「11 含既有」为同一清单的两种计数口径）。

## 已知未验证项

- **bsk 实机通道不可用**：双站真实浏览器回归未做；用户已授权「测试可标注未做」，不假报通过（见 `notes/V0.01/045`）。
- **五站素材部分缺失**：jav321 / fd2ppv 缺详情页、javday 缺搜索页，javranking / fc2db.net 三类齐全；缺失项按「未获取 / 待实机」处理，不得编造锚点（见 `notes/V0.01/029`）。
- 上表标注 ⚠️ 的站点锚点均未验证；fc2cmadb 的 `X-Inertia` 跨域、PNA 对 `127.0.0.1` 访问均待实机确认。

## 文件导航

| 路径 | 内容 | 职责 |
| --- | --- | --- |
| `AGENTS.md` | agent / 协作者规则，本目录内优先级最高 | 改前先读 |
| `README.md` | 本文件，人读入口索引 | 导航 + 基本信息 |
| `CHANGELOG.md` | 面向用户 / 版本的变更记录 | 发布说明 |
| `src/JAV-MultiTag.user.js` | 唯一源码（896 行，13 个函数区） | 所有功能改动只落这里；跨人不得同区并行写码 |
| `docs/JAV-MultiTag 功能与实现详解.md` | 定稿详解（11 章）· 唯一事实来源 | 代码是什么 |
| `docs/架构设计.md` | 结构与 why | 从详解蒸馏 |
| `docs/开发文档.md` | 怎么改、怎么验证、怎么发布 | 操作指南 |
| `docs/开发日志.md` | 过程与踩坑（区别于 CHANGELOG） | 按时间记过程 |
| `docs/问题排查.md` | 症状 → 排查手册 | 查故障 |
| `docs/技术债与待办.md` | 规划与欠账 | 面向未来 TODO |
| `notes/V0.01/001…020` | 方案 / 审查 / 审查回复 / 交接 / 验收 / 核对 / 函数区划分 / 施工报告等流程文档（编号见索引） | 过程留痕 |
| `notes/文档索引.md` | 流程文档全量目录 + 当前开发状态 | 动态状态清单 |
| `tests/verify_*.py` | 站点素材离线复核脚本（可重跑，非文档） | 工具 |
| `tests/verify_phase0_framework.js` | Phase 0 框架自检（Node `vm` 沙箱跑源码，91 项断言，可重跑） | 工具 |
| `state/` | 安装态 `.options.json` / `.storage.json` / `@require` 缓存 | **只读** |

## 阅读建议

1. 接手第一件事：读 `notes/文档索引.md` 的「当前开发状态」→ 按索引指向读开工入口交接书 §0 与复核 / 订正回复。
2. 想改功能：先读唯一权威方案（`notes/V0.01/001…`），再用函数名 / 选择器定位源码；行号会漂移，不凭记忆行号直接改。
3. 想理解结构：读 `docs/架构设计.md`（从详解蒸馏），细节回到 `docs/JAV-MultiTag 功能与实现详解.md`。
4. 排障：`docs/问题排查.md` → 方案根因章。
5. 写 / 改文档：先读工作区根 `文档落盘规范.md`、`模板.md` 与 `AGENTS.md`。

> 阶段门：每阶段改源码后须做 `javdb.com` + `www.javbus.com` 双站回归，并同步 docs 全套 + CHANGELOG（见 `AGENTS.md` §5/§7）。当前 Phase 0 框架已落地（`@version 0.1.0`，本阶段不注入任何 UI、不改既有标注行为），docs 各章随各阶段源码落地按 §7 逐步填充，未落地内容标「待」而不预先编造。
