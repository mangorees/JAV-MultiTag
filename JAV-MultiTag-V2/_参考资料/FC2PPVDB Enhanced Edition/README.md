# FC2PPVDB Enhanced Edition

> 面向维护者的项目入口。项目级约定见 [文档落盘规范.md](../../文档落盘规范.md)（2026-12-20 随主项目归正移入 `JAV-MultiTag-V2/`）。

## 基本信息

| 项 | 值 |
|---|---|
| 版本 | 2.1.4 |
| 源码 | `src/FC2PPVDB Enhanced Edition.user.js`（19966 行，单文件 IIFE，无打包垫片） |
| 作者 / 来源 | Icarusle · [Greasy Fork 581352](https://greasyfork.org/zh-CN/scripts/581352) |
| 功能 | FC2/JAV 资源站增强：磁力链接自动聚合、高清封面补全、图集预览、历史记录同步与过滤 |
| 站点 | FC2PPVDB、fd2ppv.cc、fc2cmadb、supjav、tktube 等 10 个 `@match` |
| 依赖 | 1 个 `@require`（dexie，IndexedDB 封装） |
| 权限 | GM_addStyle / GM_getValue / GM_setValue / GM_xmlhttpRequest / GM_notification 等（见源码 metadata） |
| 安装态 | 启用，面板位次 9，uuid `6defebef-…` |

## 文件导航

| 路径 | 内容 |
|---|---|
| `AGENTS.md` | agent/协作者规则，本目录内优先级最高（改前先读） |
| `src/FC2PPVDB Enhanced Edition.user.js` | 唯一源码，改动只在这里 |
| `docs/FC2PPVDB Enhanced Edition 功能与实现详解.md` | 定稿详解（4768 行，13 章）·代码是什么 |
| `docs/架构设计.md` | 结构与 why（六层架构/DI/事件总线/状态代理） |
| `docs/开发文档.md` | 怎么改、怎么验证、怎么发布 |
| `docs/开发日志.md` | 过程与踩坑（区别于 CHANGELOG） |
| `docs/问题排查.md` | 症状→排查手册 |
| `docs/技术债与待办.md` | 规划与欠账 |
| `notes/part1.md` … `part10.md` | 10 篇精读笔记，写作素材 |
| `state/` | 安装态文件与 dexie `@require` 缓存，**只读** |
| `CHANGELOG.md` | 面向用户/版本的变更记录 |

## 阅读建议

1. 想改磁力/抓取行为：docs 第 3 章 → 5.3（磁力聚合）→ 第 8 章网络与反封禁。
2. 文档含"整体架构 / i18n / 状态管理"等扩展章，是 11 章基准模板的复杂脚本特例。
3. 源码为单文件 IIFE，文档行号绑定 v2.1.4，升级后须复核。
