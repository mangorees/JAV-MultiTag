# JAV-JHS

> 面向维护者的项目入口。项目级约定见 [文档落盘规范.md](../../文档落盘规范.md)（2026-12-20 随主项目归正移入 `JAV-MultiTag-V2/`）。

## 基本信息

| 项 | 值 |
|---|---|
| 版本 | 3.3.6.031 |
| 源码 | `src/JAV-JHS.user.js`（10349 行，esbuild 打包产物，含 `__defProp` 等垫片） |
| 作者 / 来源 | JAV-JHS · [Greasy Fork 558525](https://greasyfork.org/scripts/558525) |
| 功能 | JavDB / JavBus 收藏、屏蔽、标记已下载；屏蔽标签/演员、同步收藏演员、新作检测；免 VIP 查看热播/Top250/Fc2ppv/评论/相关清单；云盘备份；以图识图；字幕搜索 |
| 站点 | `https://javdb.com/*`、`https://www.javbus.com/*`（含镜像 @include） |
| 依赖 | 9 个 `@require`（GM_xhr 并行补丁、jQuery、Tabulator、layui-layer、md5、toastify、localforage、viewerjs、qrcodejs） |
| 权限 | `GM_xmlhttpRequest`、`GM_openInTab`、`unsafeWindow` |
| 安装态 | 启用，面板位次 4，uuid `b9557df6-…` |

## 文件导航

| 路径 | 内容 |
|---|---|
| `AGENTS.md` | agent/协作者规则，本目录内优先级最高（改前先读） |
| `src/JAV-JHS.user.js` | 唯一源码，改动只在这里 |
| `docs/JAV-JHS 功能与实现详解.md` | 定稿详解（3345 行，11 章）·代码是什么 |
| `docs/架构设计.md` | 结构与 why（四态体系/插件化/分层） |
| `docs/开发文档.md` | 怎么改、怎么验证、怎么发布 |
| `docs/开发日志.md` | 过程与踩坑（区别于 CHANGELOG） |
| `docs/问题排查.md` | 症状→排查手册 |
| `docs/技术债与待办.md` | 规划与欠账 |
| `notes/part1.md` … `part6.md` | 6 篇精读笔记（L1–L10349 逐段分析），写作素材 |
| `state/` | 安装态 `.options.json`/`.storage.json` 与 9 个 `@require` 缓存，**只读** |
| `CHANGELOG.md` | 面向用户/版本的变更记录 |

## 阅读建议

1. 想改功能：先看 `docs/` 第 9 章代码结构地图，定位到行号后回到第 5 章对应功能节。
2. 想接新站点：docs 第 3 章插件化架构 → 第 2 章站点判定 → 附录 A 正则清单。
3. 想评估风险：docs 第 2 章元信息 → 第 6 章存储 → 第 7 章网络 → 第 10 章已知限制。

> 注意：源码为打包产物，文档行号绑定 v3.3.6.031，升级后须复核行号。
