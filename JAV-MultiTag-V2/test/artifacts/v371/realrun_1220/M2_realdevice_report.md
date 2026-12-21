# M2 真机实测 115/UI 线取证报告（t6）

- 执行人：M2-验证115与UI（唯一浏览器操作员）；attempt 32c82b09-37da-4d61-8c47-24a88798cbd9
- 被测源码：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`，V3.7.1-test.5，SHA256 63A4CA2B…888B58；浏览器面板实测同版本。
- 浏览器：bsk session pryi，Chrome 148.0.0.0 / 扩展 0.7.1 / 实例 33f1b3f4；pid 35472（chrome R portable，D:\SOFT\chrome R\Data）。
- 窗口最大化：Win32 GetWindowPlacement(handle 13830574) showCmd=3（SW_SHOWMAXIMIZED），rect -7,-7–1286,766（1293×773，覆盖主屏工作区 1280×760），组长 12:39 独立 EnumWindows+IsZoomed=True 复核通过。用户「浏览器须最大化」硬约束成立。
- 视口口径：bsk CDP 的 innerWidth/innerHeight 与 OS 窗口几何属不同空间；已清除全部 emulate 覆盖（bsk emulate --off，cleared=true）。每次 evaluate 前断言真实 inner/dpr 并落盘；下表 inner 为 CDP 空间实测值，不作「视口档位」。
- 纪律：217 §5.3 + AGENTS §9 C-6；只读、每站一次、失败即停、复用同一标签、不裸 fetch、不改站点。
- 取证计划：`M2_cover_plan.md`（动手前落盘）。
- 数据截止：12:47（13:45 硬截止前）。

## C-U1 改前/改后成对口径（组长 12:26 裁定）

- 既有改前截图档位（本地 PNG 像素头核）：`t55v_task_1280_before.png`=1024×640、`t55_cu4_task_1280.png`=1280×800、`t55b_base_1600.png`=2560×1278（DPR2→CSS 1280×639）、`t55v_task_1024_before.png`=819×640、`t55v_task_767_before.png`=614×640；`t55_cu4_measure.json` 记 767/1024/1280 三档。
- 改后图均为 OS 最大化窗口下真实截图（2560×1166 等）；与上述改前图**无同视口改前基线** ⇒ 逐站 C-U1 标「未验成对」，不伪造配对。javdb/javbus 详情改前图不在本目录，亦记未验成对。

## 站点取证明细（逐站一次，C-U5 四列）

### ① javdb 详情 https://javdb.com/v/0exkpb（12:30，一次）
- inner/dpr（取证时 CDP 空间）：1600×1125 / dpr1.6；截图 PNG 1280×900；窗口 OS 最大化成立但该 inner 为 CDP 空间。
- 新选择器命中：评论区 present=true（20 楼，加载更多 1）；相关清单 present=true（24 条）；`svg.jv-svg-115`=0、`__jv115ItemMap.size`=0（enable115Match 默认关）；站点原生「115离线下载」7 个（非插件图标）。
- 站点 CSS 覆盖：console 2 条（1 Mixed Content 警告 + 1 资源 404），无 jvWarn/异常；network 56 条，其中 emby 192.168.1.65:8096 仅 2 条（seq16 OPTIONS 200 / seq22 GET 200），api/v2/(reviews|lists|devices) 0 条。无站点 CSS 覆盖发现。
- 注入位置 rect：未取（缺入画截图，javdb 详情不再回访）。
- 结论：DB 协议不可判（未触发 X-JD）；UI 站点原生渲染通过；C-U1 目视未取（缺入画截图，未验成对）。
- 证据：`javdb_detail_all.json`、`javdb_console.json`、`javdb_network.json`、`javdb_detail_dom.json`、`cu1_javdb_detail_actual1600x1125_after.png`（1280×900，非最大化视口，标模拟空间）。

### ② javbus 详情 https://www.javbus.com/JQJ-013（12:32–12:41，一次）
- inner/dpr：取证时 1422×1000 / dpr0.9（CDP 模拟残留）；最大化后干净断言 inner 1422×648 / dpr1.8 / outer 1280×760 / screen 1280×800（`cu1_javbus_maximized_assert.json`）。
- 新选择器命中：评论区 present=true（20 楼，加载更多 1）；相关清单 present=false（站点无此文案，番号链接 15）；`svg.jv-svg-115`=0；`__jv115ItemMap.size`=0；站点原生「115离线下载」19 个（非插件图标）。
- 站点 CSS 覆盖：console 9 条（Mixed Content + 广告域 404/ERR_BLOCKED_BY_CLIENT），无 jvWarn；network 126 条，emby 192.168.1.65:8096 多次 200，广告域失败 5 条，api/v2/(reviews|lists) 0 条。无站点 CSS 覆盖发现。
- 注入位置 rect：未取（115 默认关无注入）；评论/相关区已入画见全页图。
- 结论：DB 协议不可判（未触发 X-JD）；UI 站点原生渲染通过；115 几何不可判（开关默认关）；C-U1 未验成对。
- 证据：`javbus_detail_dom.json`、`javbus_detail_all.json`、`javbus_console.json`、`javbus_network.json`、`cu1_javbus_detail_MAXIMIZED_after.png`（2560×1166）、`cu1_javbus_detail_FULLPAGE_MAXIMIZED_after.png`（2530×7495，含评论区 #1楼…与相关区）、`cu1_javbus_fullpage_screenshot.json`、`cu1_javbus_maximized_assert.json`。旧图 `cu1_javbus_detail_actual1422x1000_after.png`（1280×900，模拟空间）标「不作 C-U1 主图」。

### ③–⑯ 逐站全量清单（C-U5，18 host，每站一次）
> 四列：新选择器命中 y/n / 站点 CSS 覆盖 / 注入位置 rect / 结论。所有站点在 115 默认关与无 X-JD 触发条件下，新注入 `svg.jv-svg-115`、`[data-jv-115]`、`.jv-state-icon`、`svg.jv-svg`、`[data-jv-emby]` 均 0；`__jv115ItemMap`/`__jvEmbyItemMap` 为 null（未初始化）。「面板」为页面可见的 JAV-MultiTag 面板文本；部分站点面板文本 absent 但 body 内有「设置/鉴定记录/识图」工具箱元素（`toolbox`）。因新图标未注入，注入位置 rect 一律「无注入/未取」，CSS 覆盖「无覆盖发现（无目标元素可比）」。

| 站点 | 场景 | inner×dpr (CDP) | 新选择器命中 y/n | 站点 CSS 覆盖 / !important | 注入位置 rect | 结论 |
|---|---|---|---|---|---|---|
| javdb | 详情 | 1600×1125 /1.6 | 评论/清单站点原生命中；P3/P4 注入 0 | 无覆盖发现 | 无注入/未取 | DB 不可判 / UI 原生通过 |
| javbus | 详情 | 1422×648 /1.8 | 评论命中；相关清单站点无；P3/P4 注入 0 | 无覆盖发现 | 无注入/未取 | DB 不可判 / UI 原生通过 |
| sukebei | 列表 | 1600×729 /1.6 | **数据作废（C-6 偏差：导航 2 次）** | 作废 | 作废 | **不可判（C-6 偏差，数据作废，不回访）** |
| fc2dbNet (fc2db.net) | 列表 | 1422×648 /1.8 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（开关默认关，无新图标可验） |
| javday (javday.app) | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| jav321 | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| javranking | 列表 | 1600×729 /1.6 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| fd2ppv | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| avbase | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| onejav | 列表 | 1422×648 /1.8 | Cloudflare 安全验证页，新选择器全 0 | 不可判（拦截页） | 不可判 | 未取/不可判（Cloudflare，失败即停不重试） |
| fc2cmadb | — | — | 导航 net::ERR_ABORTED（未加载） | 不可判 | 不可判 | 未取/不可判（导航 abort，失败即停不重试） |
| javlibrary.com | 列表 | 1280×583 /2 | Cloudflare 安全验证页，新选择器全 0 | 不可判（拦截页） | 不可判 | 未取/不可判（Cloudflare，失败即停不重试） |
| jinjier.art | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（开关默认关） |
| manko.fun | 列表 | 1422×648 /1.8 | 新选择器全 0（页面 Loading movies…） | 无覆盖发现 | 无注入/未取 | 不可判（同上） |
| sehuatang.net | 访问门 | 1280×583 /2 | 「确认访问 / Continue」门页，新选择器全 0 | 不可判（门页） | 不可判 | 未取/不可判（站点访问门，未过门不重试） |
| u3c3.com | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（开关默认关） |
| u9a9.com | 列表 | 1280×583 /2 | 新选择器全 0 | 无覆盖发现 | 无注入/未取 | 不可判（同上） |

### 场景覆盖说明（列表/详情/造链）
- 详情：javdb、javbus 两站（各一次，评论/相关区已核实）。
- 列表：fc2dbNet、javday、jav321、javranking、fd2ppv、avbase、jinjier、manko、u3c3、u9a9，以及 onejav/javlibrary（拦截页）。
- 造链：无真机造链场景取证（需站点具体交互且 115 默认关下无新图标；标「未取」）。
- C-U1 成对：改前图为 test.4 基线、改后为本轮最大化截图，**无同视口改前基线 → 未验成对**（按组长口径如实标，未为配图反复换视口重载同站）。

## C-6 偏差与失败即停记录
1. sukebei：12:43:56 首取 + 12:46:59 误重复导航一次（补截图命令误带 navigate）→ 整站数据作废，标不可判，不回访（组长 12:47 裁定）。已自查上报。
2. onejav（Cloudflare 安全验证）、javlibrary.com（Cloudflare）、sehuatang.net（确认访问门）→ 按失败即停，标未取/不可判，不重试、不解验证。
3. fc2cmadb.com：首次导航 net::ERR_ABORTED，页面未加载 → 标未取/不可判，不重试。
4. 其余站均一次导航、一次 evaluate、无重试、无裸 fetch。

## 收尾
- 按组长 12:32 令 5：浏览器保持打开且最大化，本任务**不执行 bsk close**（与 217 §5.3 常规收尾不同，属组长明确覆盖令）。
- 当前 bsk browsers：实例 33f1b3f4（chrome 148 / 扩展 0.7.1 / session_count 1，connected，unresponsive=false）；session pryi 仍在（agent tab 1483835041）。无新增遗留进程，全程复用同一 session/tab。

## 未验项与移交
- 新注入图标（P3 详情标记 / P4 造链图标）真机几何与 C-U1 成对：未验（115 开关默认关 + 无同视口改前基线）；如需验须先开启 enable115Match 并有同视口改前基线，本轮不具备条件，如实标未验。
- DB 协议 X-JD 路由：本轮真机 0 条请求，不可判（DB 线由 t3/t7 验证）。
