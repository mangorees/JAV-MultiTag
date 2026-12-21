# JAV-MultiTag-V2

> **全库动态状态的唯一登记处在 §0**——版本号、指纹、门数、当前方案等会随发版变化的信息只许登记在那里；历史版本史沉 `CHANGELOG.md` 与 `docs/开发日志.md`。
> **本文件其余部分长期有效**，不含版本现状；规则见 `AGENTS.md`，格式与模板参考本目录 `文档落盘规范.md`。

## §0 动态状态区（每次发版更新此区，其余章节不因发版改动）

> 本区是当前事实的如实登记，不是承诺。任何「完成/通过/已验」字样必须有对应可核验证据落盘后方可写入；没有证据就写「未验/未建立/无」。历史版本史一律沉 `CHANGELOG.md` / `docs/开发日志.md`。

| 项 | 当前值（以实测为准） |
|---|---|
| 项目身份 | JHS 原文为骨骼的单一自包含用户脚本项目；旧 `JAV-MultiTag/` 已整体归档为参考项目，不再作为事实来源或基地 |
| 产品目标 | 功能取舍已定，明细沉 `CHANGELOG.md` + `docs/开发日志.md` |
| 骨架指纹 | 以 `src/JAV-MultiTag-V2.user.js` 实测（行数/字节/sha256）为准，登记见 `CHANGELOG.md` 头条 |
| src metadata | 以 `src/` 文件头 `@name`/`@version` 实测为准 |
| 唯一权威方案 | `notes/V2-基地期/03-V2功能取舍方案.md`（功能取舍的权威依据） |
| 当期实施方案与进度 | 阶段 0–6 + S4 残留/U-1~U-3 + S5 剩余/U-4~U-8 已交付测试版 **3.7.1-test.8**（2026-12-21）：详见 `CHANGELOG.md` 头条与 `docs/开发日志.md` 首条；各阶段证据在 `arch/out/`（s0/s3_hoverfix/s4/s5/s5release/s6/s6release/s4s5） |
| 架构根治（多模块） | 授权与边界见 `notes/V3.7.0/377-V3.7.1-test.5-队长-授权登记与376方案更新.md`；正式源码在 `arch/src/`（entry.js + 48 个模块：core/ports、network/transport、ui/settings/sidebar、ui/settings/panels、ui/styles/*、features 下 36 插件类与 4 大函数模块），安装产物唯一 `.user.js`；当前装配产物 `arch/out/s4s5release/build/JAV-MultiTag.user.js`：28,310 split 行 / 1,898,810 B / sha256 `554FC5E9…17C747C3`；同源 `.meta.js` 17,236 B / `34A3C23E…84AF2`；`arch/src/entry.js:4` `@version 3.7.1-test.8` 与 `:249` 兜底两处同改 |
| 开工授权 | 一切源码改造以用户明确「同意施工」为唯一触发（`AGENTS.md` §2.1）；历史触发词沉 `CHANGELOG.md` |
| 验收门口径 | 全量门以 `tests/run_gates.ps1` 实测为准（顶层 `.js` 文件数不等于门数）；逐条清单见本文件 §3。`arch/src/` 产物经 `arch/adapt/gate_adapter.mjs`（镜像适配，不改原件）跑现有 65 门：3.7.1-test.8 发布态 **65 门 / PASS 3078 / FAIL 0 / exitNonZero 0**（证据 `arch/out/s4s5release/gates/`）；门绿只作「没崩」前置，不替代验收 |
| 实机验证 | 任何「已验」须按 `docs/JAV-MultiTag-V2 真机验证与取证规范.md` 留证；未实机安装前一律「未验」。**2026-12-21 的 3.7.1-test.8：按用户明确指令放弃真机验证/截图/目视，未做 Tampermonkey 真机验证，一律标「未验」，不得写「真机通过/目视通过」** |
| 站点支持 | `@match` 与站点适配器清单以 `src/` 实测为准，`docs/JAV-MultiTag-V2 功能与实现详解.md` 汇总 |
| 发布状态 | 测试版 **3.7.1-test.8** 已发 `dist/`（2026-12-21）：`dist/JAV-MultiTag-V3.7.1-test.8.user.js`（1,898,810 B / sha256 `554FC5E96BAABA7DE3F46E38E023CC1F8F2C6EAA2213DF835BC2D99E17C747C3`）+ `dist/JAV-MultiTag-V3.7.1-test.8.meta.js`（17,236 B / `34A3C23E5CDF8BCCCCE69727177CEA90D345F688BFD704A9EEF5F5E718C84AF2`），固定附件 `dist/JAV-MultiTag.user.js` / `.meta.js` 已刷新为同字节；历史 `dist/JAV-MultiTag-V3.7.1-test.7.*`/`.test.6.*`/`.test.5.*` 保留；`dist/SHA256.txt` 原 42 行保留、尾部追加 2 条（U-9 历史 3 条旧记录逐字节不改）。正式版仍为 3.7.1（`src/` 未动、未升正式版）；明细以 `CHANGELOG.md` 头条为准 |
| 变更留痕 | 全部沉 `CHANGELOG.md` |
| 上游对标 | 与旧项目/参考项目的差异结论沉 `docs/开发日志.md` |
| 探索主线 | `test/` 副本内自由探索（`AGENTS.md` §3 例外），结论不回写主干 |

## 1. 定位

- **是什么**：一个以 JHS 原文为骨骼、按工作区规范建立的单一自包含用户脚本项目。
- **不是什么**：不是旧 `JAV-MultiTag/` 的延续或修复版；旧项目已整体归档为参考项目，其复盘、方案、验收失败记录均随归档保留，不再作为本项目的事实来源或基地。
- **与参考项目的关系**：JHS 原文作为基地被机械复制；解禁后允许读取、摘取、复用其他脚本目录内容作为参考（见 `文档落盘规范.md` §6、`AGENTS.md` §1），但每次改动仍只落在本目录内闭环。

## 2. 安装

- 正式实现以多模块源码（`arch/src/`）构建，安装产物为唯一 `JAV-MultiTag.user.js`（发布双附件 `.user.js` + 同源 `.meta.js`）；`src/` 原单文件基底保留不动、不回写（多模块边界见 `AGENTS.md` §1/§3 与 377 号授权登记）。
- 真机验证与取证一律按 `docs/JAV-MultiTag-V2 真机验证与取证规范.md` 执行；本阶段不提供发布承诺（`dist/` 不存在）。

## 3. 文件导航

- `AGENTS.md` — 本目录规则（脚本内最高优先级，含 §2.1 开工授权闸）
- `CHANGELOG.md` — 变更记录（版本史唯一留痕）
- `src/JAV-MultiTag-V2.user.js` — 原单文件基底（只读保留；现行正式源码为 `arch/src/` 多模块）
- `arch/src/` + `arch/out/` — 多模块正式源码与构建产物（安装产物唯一 `.user.js`）
- `tests/` — 静态/行为验证门，按批次分组；全量口径以 `tests/run_gates.ps1` 实测为准
- `docs/` — 定稿文档：`JAV-MultiTag-V2 功能与实现详解.md`（基地能力与当前事实）、`JAV-MultiTag-V2 真机验证与取证规范.md`（真机取证唯一现行）、`JAV-MultiTag-V2 UI设计与功能新增规范.md`（UI/功能新增唯一现行）、`开发日志.md`、`技术债与待办.md`；已作废/失效文档归档于 `docs/已作废规范/`（目录内有《归档说明》逐份登记判定理由与取代者）
- `notes/` — 过程笔记与基地确立证据（按版本分文件夹，索引见 `文档索引.md`）
- `文档落盘规范.md` — 工作区文档落盘规范（从约定，格式/模板/索引参考）
- `_参考资料/` — 上游参考项目归档（只读参考素材，随项目走；`JAV-MultiTag/` 为早期版本历史留痕）
- `state/` — Tampermonkey 运行态产物（只读禁改）

## 4. 阅读顺序

1. 本文件 §0（当前状态，动态区）
2. `AGENTS.md`（先确认开工闸与写入边界）
3. `docs/JAV-MultiTag-V2 功能与实现详解.md`（基地能力与当前事实）
4. `docs/技术债与待办.md`（欠账与未决项）

## 5. 协作约定

- 改源码前必须确认 §2.1 开工闸已由用户明确触发；未触发时只允许文档/规则/状态/索引类治理动作。
- 对话中口头说过不算完成，结论须落盘到本目录对应文件（`文档落盘规范.md` §4.2）。
- 目录隔离：所有写入只落 `JAV-MultiTag-V2/` 内，不改其他脚本目录。
- 规范性文档（本文件非 §0 部分、`AGENTS.md`、`文档落盘规范.md`、`docs/` 两份规范）只写规则与判据，不写版本现状；版本动态只入 §0 或指向权威源。

## 6. 它能做什么

核心是一套**六态标记**——一部影片同一时刻只处于一种状态，标记是「迁移」而非「叠加」：

| 状态 | 含义 | 角标 |
| --- | --- | --- |
| 🚫 `filter` | 屏蔽 | 优先级最高 |
| 🔎 `noRes` | 暂无资源 | ↓ |
| 📥 `hasDown` | 已下载 | ↓ |
| 🎬 `hasWatch` | 已观看 | ↓ |
| ⭐ `favorite` | 收藏 | ↓ |
| ⏳ `waitDown` | 待下载 | 优先级最低 |

围绕这套标记：

- **列表页**：卡片角标常显六态、番号就地链接化、按状态/演员/关键词/番号规则过滤、按评分人数或发行日期重排（抓取后续页后回填首屏）。
- **详情页**：六态一键切换、磁力聚合（多引擎回退）、字幕与预告、第三方站源检测、EMBY / Jellyfin 库内查重（命中者在番号后挂绿色菱形图标并着色）。
- **跨站**：同一份私人库在 javdb / javbus / 各新站之间共享；状态变更通过广播与增量通道同步，多标签页不打架。
- **数据**：本地 IndexedDB 为唯一落点，另配 WebDAV 双目录备份、定时任务、导入导出。
- **番号跳转**：左键跳主站、`Shift + 左键` 跳次站、`Ctrl`（或 ⌘）在当前页打开、右键复制番号；FC2 类番号走独立的 FC2 模板。

它**不是下载器**，不托管任何内容，只做聚合、标记、过滤、导航与备份。

## 7. 支持的站点

| 分组 | 站点 |
| --- | --- |
| 基地（功能最全） | `javdb.com`、`javbus.com`（含镜像域名） |
| 新站适配 | `javday.app`、`jav321.com`、`javranking.cc`、`fd2ppv.cc`、`fc2db.net` |
| 独立站点 | `sukebei.nyaa.si`、`onejav.com`、`avbase.net` |
| 轻量站（番号链接化 + 六态角标 + 入口） | `javlibrary.com`、`jinjier.art`、`fc2cmadb.com`、`manko.fun`、`sehuatang.net`、`u3c3.com`、`u9a9.com` |

各站的接入深度不同：基地站是全功能；新站通过适配器接入；轻量站只做番号就地链接化与状态牌子。完整站点分级与接入状态见 `docs/JAV-MultiTag-V2 功能与实现详解.md` §12.2。

## 8. 上游参考项目与致谢

这个项目能成立，靠的是前人已经趟平的路。以下项目是**真正的上游**——功能思路、界面形态、乃至代码骨架都来自它们。在此向各位作者致谢。

**特别致谢：本项目的 `src/` 以 JAV-JHS 原文为骨骼做逐字节机械复制，此后所有改动都是在其上的加法与优化，而非另起炉灶。**

| 项目 | 作者 / 出处 | 本项目借鉴了什么 |
| --- | --- | --- |
| **JAV-JHS** | [Greasy Fork 558525](https://greasyfork.org/scripts/558525)<br>更上游维护仓库：[Teamper/JHS](https://github.com/Teamper/JHS) | **整个基地骨骼**。`src/` 为其原文的逐字节副本；四态标记、收藏/屏蔽/已下载、屏蔽标签与演员、同步收藏演员、新作检测、云盘备份、字幕搜索、免 VIP 查看热播/Top250/评论等能力均继承自它。 |
| **Jellyfin番号过滤** | Squirtle · [Greasy Fork 496476](https://greasyfork.org/scripts/496476) | 番号链接化与三色胶囊形态、绿菱形 EMBY 图标、双击 EE 的显示效果、115 目录查重思路、Emby/Jellyfin 查重接口用法。 |
| **javdb 重排序** | [Greasy Fork 453085](https://greasyfork.org/scripts/453085) | 列表页「抓取后续页 → 按评分人数降序 → 回填首屏 100 条」的重排范式（本项目把原硬编码的 6 个参数全部做成了设置项）。 |
| **Sukebei JAV Enhancer** | Grok + [rees](https://github.com/reesgogo) | Sukebei 站点的完整番号识别、发行日期查询与缓存、三列复制。 |
| **FC2PPVDB Enhanced Edition** | Icarusle · [Greasy Fork 581352](https://greasyfork.org/zh-CN/scripts/581352) | 封面防盗链换源与 Referer 绕过、磁力多级回退、`fd2ppv.cc` / `fc2db.net` 的站点适配器与选择器、双 WebDAV 备份形态。 |

再次感谢以上作者的无私分享。若上述任何项目作者认为本仓库的引用方式不妥，请开 issue，会立即调整。

## 9. 许可与声明

- 源码头部声明 **MIT**（本仓库根目录暂未放置独立的 `LICENSE` 文件）。
- 本项目只做**页面增强与本地数据整理**：不提供、不托管、不索引任何影片资源，不绕过任何站点的付费与权限，所有数据存放在使用者自己的浏览器本地。
- 请遵守所访问站点的使用条款与所在地法律法规，自负使用风险。
