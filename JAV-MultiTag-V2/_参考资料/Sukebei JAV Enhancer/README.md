# Sukebei JAV Enhancer

> 面向维护者的项目入口。项目级约定见 [文档落盘规范.md](../../文档落盘规范.md)（2026-12-20 随主项目归正移入 `JAV-MultiTag-V2/`）。

## 基本信息

| 项 | 值 |
|---|---|
| 版本 | 1.9.0 |
| 源码 | `src/Sukebei JAV Enhancer.user.js`（309 行，单文件） |
| 作者 / 来源 | Grok + rees（[github.com/reesgogo](https://github.com/reesgogo)），无 `@downloadURL`/`@updateURL` |
| 功能 | Sukebei.nyaa.si 增强：完整番号识别 + 三列复制 |
| 站点 | `https://sukebei.nyaa.si/*`（单一 `@match`） |
| 依赖 | 无 `@require` |
| 权限 | GM_setValue / GM_getValue / GM_addStyle / GM_setClipboard / GM_xmlhttpRequest；`@run-at document-end` |
| 安装态 | 启用，面板位次 8，uuid `bf00dcfe-…`；来源为空（本地/手动安装） |

## 文件导航

| 路径 | 内容 |
|---|---|
| `AGENTS.md` | agent/协作者规则，本目录内优先级最高（改前先读） |
| `src/Sukebei JAV Enhancer.user.js` | 唯一源码，改动只在这里 |
| `docs/Sukebei JAV Enhancer 功能与实现详解.md` | 定稿详解（497 行，9 章）·代码是什么 |
| `docs/架构设计.md` | 结构与 why（三段式管线/幂等/缓存约束） |
| `docs/开发文档.md` | 怎么改、怎么验证、怎么发布 |
| `docs/开发日志.md` | 过程与踩坑（区别于 CHANGELOG） |
| `docs/问题排查.md` | 症状→排查手册 |
| `docs/技术债与待办.md` | 规划与欠账 |
| `notes/notes.md` | 原始分析笔记，写作素材 |
| `state/` | 安装态文件，**只读** |
| `CHANGELOG.md` | 面向用户/版本的变更记录 |

## 阅读建议

1. 项目体量小（309 行），详解文档可直接通读。
2. 想改番号识别/复制逻辑：docs 第 3 章核心模型 → 第 5 章功能详解。
3. 无 `@updateURL`，升级需手动替换源码；文档行号绑定 v1.9.0。
