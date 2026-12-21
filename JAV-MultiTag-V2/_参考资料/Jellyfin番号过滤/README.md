# Jellyfin番号过滤

> 面向维护者的项目入口。项目级约定见 [文档落盘规范.md](../../文档落盘规范.md)（2026-12-20 随主项目归正移入 `JAV-MultiTag-V2/`）。

## 基本信息

| 项 | 值 |
|---|---|
| 版本 | 2.2.16 |
| 源码 | `src/Jellyfin番号过滤.user.js`（1791 行，单文件、无外部依赖） |
| 作者 / 来源 | Squirtle · [Greasy Fork 496476](https://greasyfork.org/scripts/496476) |
| 功能 | 标记所有番号并添加跳转链接；支持 Jellyfin、Emby、115、手动输入番号查重 |
| 站点 | 14 个 `@match`（javbus / javlibrary / javdb / jinjier.art / fc2cmadb / manko.fun / missav 等） |
| 依赖 | 无 `@require` |
| 权限 | GM_xmlhttpRequest / GM_addStyle / GM_registerMenuCommand / GM_getValue / GM_setValue / GM_setClipboard / GM_info 等 |
| 安装态 | 启用，面板位次 3，uuid `69f46d53-…` |

## 文件导航

| 路径 | 内容 |
|---|---|
| `AGENTS.md` | agent/协作者规则，本目录内优先级最高（改前先读） |
| `src/Jellyfin番号过滤.user.js` | 唯一源码，改动只在这里 |
| `docs/Jellyfin番号过滤 功能与实现详解.md` | 定稿详解（1972 行，10 章）·代码是什么 |
| `docs/架构设计.md` | 结构与 why（不依赖 DOM/正则语义/联动模型） |
| `docs/开发文档.md` | 怎么改、怎么验证、怎么发布 |
| `docs/开发日志.md` | 过程与踩坑（区别于 CHANGELOG） |
| `docs/问题排查.md` | 症状→排查手册 |
| `docs/技术债与待办.md` | 规划与欠账 |
| `notes/notes.md` | 原始分析笔记，写作素材 |
| `state/` | 安装态文件，**只读** |
| `CHANGELOG.md` | 面向用户/版本的变更记录 |

## 阅读建议

1. 文档覆盖六条正则的匹配语义、14 站点适配、Jellyfin/Emby 与 115 网盘两条外部链路、AList 直链拼接。
2. 想改正则/站点适配：docs 第 3 章核心模型 → 第 5 章功能详解 → 附录。
3. 源码无外部依赖，文档行号绑定 v2.2.16，升级后须复核。
