# JAV-MultiTag

> 一个运行在 JavDB / JavBus 系及若干影片站的油猴脚本：把**列表页**变成可过滤、可染色、可跨站同步状态的私人影片库面板，把**详情页**变成带磁力聚合、字幕、预告、第三方站源检测、EMBY 查重的操作台。
>
> 它**不是下载器**，不托管任何内容，只做聚合、标记、过滤、导航与备份。

**本项目的当前版本、源码指纹、门禁与待验项，统一登记在 [`JAV-MultiTag-V2/README.md` §0](JAV-MultiTag-V2/README.md)**（全库唯一的「状态唯一源」）。本文只写跨版本稳定的东西：它是什么、能做什么、借鉴了谁。

---

## 一、它能做什么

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

## 二、支持的站点

| 分组 | 站点 |
| --- | --- |
| 基地（功能最全） | `javdb.com`、`javbus.com`（含镜像域名） |
| 新站适配 | `javday.app`、`jav321.com`、`javranking.cc`、`fd2ppv.cc`、`fc2db.net` |
| 独立站点 | `sukebei.nyaa.si`、`onejav.com`、`avbase.net` |
| 轻量站（番号链接化 + 六态角标 + 入口） | `javlibrary.com`、`jinjier.art`、`fc2cmadb.com`、`manko.fun`、`sehuatang.net`、`u3c3.com`、`u9a9.com` |

各站的接入深度不同：基地站是全功能；新站通过适配器接入；轻量站只做番号就地链接化与状态牌子。完整站点分级与接入状态见 [`JAV-MultiTag-V2/docs/JAV-MultiTag-V2 功能与实现详解.md`](JAV-MultiTag-V2/docs/JAV-MultiTag-V2%20功能与实现详解.md) §12.2。

## 三、安装与升级

1. 浏览器安装 **Tampermonkey**（篡改猴）。
2. 从本仓库 [Releases](https://github.com/mangorees/JAV-MultiTag/releases/latest) 下载 `JAV-MultiTag.user.js` 安装。
3. 脚本头部的 `@downloadURL` / `@updateURL` 已指回本仓库 Release 的固定附件名，装好后可在 Tampermonkey 里接收自己的更新。

> **从旧脚本迁移**：本脚本以 JAV-JHS 原文为骨架，数据由旧库 `JAV-JHS` 幂等迁移到新库 `JAV-MultiTag`，旧库只读保留可回退。若你此前装过同源的旧脚本，请**禁用或删除旧脚本**，否则页面按钮会重复注入。

## 四、上游参考项目与致谢

这个项目能成立，靠的是前人已经趟平的路。以下项目是**真正的上游**——功能思路、界面形态、乃至代码骨架都来自它们。在此向各位作者致谢。

**特别致谢：本项目的 `src/` 以 JAV-JHS 原文为骨骼做逐字节机械复制，此后所有改动都是在其上的加法与优化，而非另起炉灶。**

| 项目 | 作者 / 出处 | 本项目借鉴了什么 |
| --- | --- | --- |
| **JAV-JHS** | · [Greasy Fork 558525](https://greasyfork.org/scripts/558525)<br>· 更上游维护仓库：[Teamper/JHS](https://github.com/Teamper/JHS) | **整个基地骨骼**。`src/` 为其原文的逐字节副本；四态标记、收藏/屏蔽/已下载、屏蔽标签与演员、同步收藏演员、新作检测、云盘备份、字幕搜索、免 VIP 查看热播/Top250/评论等能力均继承自它。 |
| **Jellyfin番号过滤** | Squirtle · [Greasy Fork 496476](https://greasyfork.org/scripts/496476) | 番号链接化与三色胶囊形态、绿菱形 EMBY 图标、双击 EE 的显示效果、115 目录查重思路、Emby/Jellyfin 查重接口用法。 |
| **javdb 重排序** | · [Greasy Fork 453085](https://greasyfork.org/scripts/453085) | 列表页「抓取后续页 → 按评分人数降序 → 回填首屏 100 条」的重排范式（本项目把原硬编码的 6 个参数全部做成了设置项）。 |
| **Sukebei JAV Enhancer** | Grok + [rees](https://github.com/reesgogo) | Sukebei 站点的完整番号识别、发行日期查询与缓存、三列复制。 |
| **FC2PPVDB Enhanced Edition** | Icarusle · [Greasy Fork 581352](https://greasyfork.org/zh-CN/scripts/581352) | 封面防盗链换源与 Referer 绕过、磁力多级回退、`fd2ppv.cc` / `fc2db.net` 的站点适配器与选择器、双 WebDAV 备份形态。 |

再次感谢以上作者的无私分享。若上述任何项目作者认为本仓库的引用方式不妥，请开 issue，会立即调整。

## 五、许可与声明

- 源码头部声明 **MIT**（本仓库根目录暂未放置独立的 `LICENSE` 文件）。
- 本项目只做**页面增强与本地数据整理**：不提供、不托管、不索引任何影片资源，不绕过任何站点的付费与权限，所有数据存放在使用者自己的浏览器本地。
- 请遵守所访问站点的使用条款与所在地法律法规，自负使用风险。

## 六、仓库结构

```
JAV-MultiTag-V2/     在研主项目（src / docs / notes / tests / dist）
  └ README.md        §0 当前状态（版本、源码指纹、门禁、待验项的唯一登记处）
_参考资料/            上游项目原文归档（只读参考素材，各含独立 AGENTS.md）
文档落盘规范.md        工作区文档落盘规范（从约定）
```

`_参考资料/` 中的 `JAV-MultiTag/` 是本项目早期失控版本的归档，**仅作历史留痕**，不作为事实来源。
