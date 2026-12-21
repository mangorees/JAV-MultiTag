# M5 独立复核 + C-U1 目视结论（t8，最终版 v2，12:43 定稿）

> 作者：M5-验证DB协议（替补）｜角色：C-U1 截图目视结论人 + 真机结果独立复核人
> 时间：2026-12-20 12:43（Asia/Shanghai）｜证据截止：realrun_1220/ 内 12:41:21 落盘的文件
> 约束：本人不操作浏览器、不访问站点、不改源码/不改他人报告；只用 read_image 读图 + 只读 JSON/源码。
> 口径：`通过 / 不通过 / 不可判（证据不足）/ 未验（缺基线）`；静态门绿只作前置，不当真机验收。
> v2 变更（按组长 12:40 裁定 m04166）：补入组长裁定（§8）；补 javbus 最大化后补图 2 张的重新读图结论（§4.1）；补「已验/未验/不可判」交付清单（§9）。v1（12:38:31）内容保留在 §1–§7，凡与 §8/§9 冲突处以 §8/§9 为准。

## 0. 改前基线事实（与本次截图对照的前提）

- 本轮被验版本：`JAV-MultiTag V3.7.1-test.5`（test/src SHA256 `63A4CA2B…888B58`，1,837,680 B，mtime 04:24:55，t2 后未改）。
- 改前版本：仓库改前基线 SHA256 `14C91E72…D3F3D6`（t1 冻结）。既有 v371 目录内的 `t55*` / `t55b*` / `t55v*` 截图属于 test.4 轮（设置弹窗页脚可见「V3.7.1-test.4」），不是本轮改前的同视口基线。

## 1. C-U8 读图能力（本人自证）

- `read_image("JAV-MultiTag-V2/test/artifacts/v371/t55_dialog_1600.png")` → 返回图像（原文 2560×1278 px，1,526,965 B；预览降采样到 1600×799）。可辨认：JavDB 设置弹窗、分组标题、页脚「JAV-MultiTag V3.7.1-test.4」。
- `read_image("…/realrun_1220/cu1_javbus_detail_actual1422x1000_after.png")` → 返回 1280×900 预览；可辨认 JavBus 页头、番号 JQJ-013 标题、封面图、右侧信息栏、磁力表前三行与「115离线下载」按钮。
- `read_image("…/realrun_1220/cu1_javdb_detail_actual1600x1125_after.png")` → 返回 1280×900 预览；可辨认 JavDB 页头导航、番号与标题行、封面图占位、右侧信息栏（番號/日期/時長/導演/片商/評分/類別/演員/收藏數）、下方一排「相似影片」缩略图。
- 结论：读图正常，能区分页面区域与 DB 线两区是否入画。

## 2. PNG 像素实测（PNG IHDR 直接读，非转述）

| 文件 | 像素（W×H） | 测量 JSON 记录的 CSS 视口 | 备注 |
|---|---|---|---|
| `realrun_1220/cu1_javdb_detail_actual1600x1125_after.png` | **1280×900** | 1600×1125，dpr 0.8（`javdb_detail_all.json.viewport`） | 文件名含 actual1600x1125，但像素不是 1600×1125 |
| `realrun_1220/cu1_javbus_detail_actual1422x1000_after.png` | **1280×900** | 1422×1000，dpr 0.9（`javbus_detail_all.json`） | 文件名含 actual1422x1000，像素不是 1422×1000 |
| `t55_dialog_1600.png` | 2560×1278 | （test.4 轮，旧） | 非本轮基线 |
| `t55b_*_1600.png`（base/backup/cache/filter/hotkey/hover_overlay/hover_overlay_top） | 全部 2560×1278 | （test.4 轮，旧） | 非本轮基线 |
| `t55_cu4_task_1024.png` / `_correct` | 1024×800 / 1638×1280 | （test.4 轮，旧） | 非本轮基线 |
| `t55_cu4_task_1280.png` / `_correct` | 1280×800 / 1024×640 | （test.4 轮，旧） | 非本轮基线 |
| `t55_cu4_task_768.png` / `_correct` | 537×760 / 614×640 | （test.4 轮，旧） | 非本轮基线 |
| `t55v_task_1280_before.png` / `t55v_task_1280.png` | 1024×640 / 1024×640 | 旧 measure vw=1280, vh=800, dpr 0.8 | 非本轮基线 |
| `t55v_task_1024_before.png` / `t55v_task_1024.png` | 819×640 / 819×640 | 旧 measure vw=1024, vh=800 | 非本轮基线 |
| `t55v_task_767_before.png` / `t55v_task_767.png` | 614×640 / 614×640 | 旧 measure vw=767, vh=800 | 非本轮基线 |
| `t55v_task_769_before.png` / `t55v_task_769.png` | 615×640 / 615×640 | 旧 measure vw=769, vh=800 | 非本轮基线 |
| `t55_restore_check.png` | 896×720 | （test.4 轮，旧） | 非本轮基线 |

- 说明：bsk 截图输出尺寸与 CSS 视口不同（疑被 bsk 缩放/降采样），**文件名不能当像素证据**。
- 既有 v371 改前图里**没有** CSS 1600×1125 或 1422×1000 档的同视口基线（旧图是 1280/1024/768/769 档的 test.4 轮截图）。

## 3. 视口元数据的可靠性（重要）

- `emulate_off_result.json`（12:35:12）：`cleared=true`，note「emulation overrides are per-tab (CDP target)」。
- `emulate_off_assert.json`（12:35:15）：真实 `inner [723,703]`，`outer [1280,760]`，`screen [1280,800]`，dpr 1.8，url `https://www.javbus.com/JQJ-013`。
- `window_resize_max.json`（12:36:48）：`bsk window resize --width 1280 --height 760` 返回 `window_resize_constrained`（请求 1280×760，浏览器报 1294×774，actual_viewport 1405×647）。
- `window_resize_assert.json`（12:36:52）：`inner [1422,648]`，`outer [1280,760]`，`screen [1280,800]`，dpr 1.8。
- 结论：**12:35 之后 M2 自证 1600×1125 / 1422×1000 是 CDP 模拟视口残留，不是最大化视口的真实值**；12:36 的 resize 后 inner 为 1422×648，仍非最大化态。故 §4/§5 的截图与 JSON 名为 actual 的视口数字均须标「模拟视口，待重取」，不能作为「最大化窗口下取证」的凭据。

## 4. C-U1 目视结论（逐图）

| 对象 | 目视所见 | 与 C-U1 判据对照 | 结论 |
|---|---|---|---|
| `cu1_javdb_detail_actual1600x1125_after.png`（改后 1280×900） | JavDB 详情页 `JQJ-013`：顶部导航、番号/标题行、封面、右侧信息栏、下方缩略图横排；**画面止于页面上部**，看不到「评论区」和「相关清单」区块 | ① 无同视口改前截图（既有 test.4 旧图不是 1600×1125 档）；② 改后图未覆盖 DB 线两区（DOM 实测评论区 rect y≈2104、相关清单 rect y≈4324，视口 1125 高，未滚屏）；③ 视口为模拟残留 | **未验（缺同视口改前基线，且改后图未拍到 DB 线两区）**，不得写「目视已确认」 |
| `cu1_javbus_detail_actual1422x1000_after.png`（改后 1280×900） | JavBus 详情页 `JQJ-013`：页头导航/番号标题/封面/右侧信息/标签按钮/磁力表前三行（115离线下载 按钮可见）；评论区在画面下方之外 | 同上：无同视口改前基线；视口为模拟残留；画面未到评论区 | **未验**（JS 侧 DOM 证据见 §5.4 另记） |
| 既有 `t55*` `t55b*` `t55v*` | test.4 轮截图，可作为「改前」的**历史对照**，但档位不同、且文件名与像素不完全对应（如 t55b_*_1600 实为 2560×1278；t55v_task_1280 实为 1024×640）；无法与本次改后图构成同视口成对 | 不满足 C-U1 ① 同视口成对 | 仅作历史参考，不构成改前基线 |
| `javdb_detail_dom.json` 区块（非图像，作旁证） | blocks[0] 文本「❓ 评论区 折叠 ▲」，rect [40,2104,1514,21]；blocks[1] 文本「相关清单 展开 ▼」，rect [40,4324,1514,21] | 「折叠」态意味着源码 `enableLoadReview===YES` 且 `fetchAndDisplayReviews` 已执行（:17516） | 说明插件 UI 已挂载、评论区处于展开渲染态，但无滚动截图；不替代 C-U1 目视 |

**C-U1 总判定：未验（缺同视口改前/改后成对基线 + 改后图未覆盖 DB 线两区 + 视口为模拟残留待重取）。** 不写成「通过」，也不因缺基线写成「不通过」（未做改后目视对比，不构成设计判断）。

## 5. 对 M2 采集数据与 M3 报告（`M3_db_line_verdict.md`，12:34:37 落盘）的独立复核

M3 结论：DB 线真机综合「不通过」（§9.5 七条：3 不通过、3 不可判、1 静态通过；findings F-D1/F-D2/F-D3）。我逐条核对 M2 落盘的 JSON 与源码，认为其三条「不通过」建立在不成立的推断上。

### 5.1 M3 的核心理由不成立：network.json 0 条 App/回退请求 ≠ 插件未调用

- M3 论据：`javdb_network.json` 56 条 + `javbus_network.json` 126 条里 0 条 `jdforrepam.com`、0 条 `/reviews/lastest` 或 `/lists/related`，console 无 jvWarn ⇒「插件 App v2 / 网页回退路由从头到尾没被调用」。
- 复核：两站 JSON 的 `resources` 字段（`performance.getEntriesByType('resource')`，见 `site_plan.md:14` 计划与 `_t56_f234_probe.js:3`）只含**页面资源**（javdb resourceCount=16：站点静态资源 + yandex 统计；javbus resourceCount=67：站点图片/js/ads/fonts）。`GM_xmlhttpRequest` 由 Tampermonkey 扩展代发，**不进入页面 resource 计时条**，因此该列表里 0 条不能推出插件没发请求。
- 同理，`jvWarn`（src:7257）走 `jvLog("warn", …)`（src:7247-7257）：有 `clog` 时写 `clog.warn`（面板缓冲），不落浏览器 console。console 无 jvWarn 同样不能推出「没触发告警」。

### 5.2 与 M3 结论相反的证据：插件区块已渲染且评论区为展开态

- `javdb_detail_dom.json`：blocks 实测 id/class 为空的 DIV，文本「❓ 评论区\n折叠\n▲」与「相关清单\n展开\n▼」，rect 宽 1514（[40,2104,1514,21]、[40,4324,1514,21]）——与源码模板 src:17484-17492（「❓ 评论区」+ `#reviewsFold` 的 折叠/▲）与 src:24832-24841（「相关清单」+ `#relatedFold` 的 展开/▼）完全一致，是插件自己追加的节点，不是 JavDB 原生内容。
- 评论区为「折叠 ▲」意味着 `enableLoadReview === YES`，showReview 末尾 `:17516` 已 `await this.fetchAndDisplayReviews(movieId)`（`javdb_settings.json` 的 javmt_setting 仅含 reviewCount="20"，未显式出现 enableLoadReview，源码默认 YES）。
- `javbus_detail_dom.json` bodyHead 末段：「❓ 评论区\n折叠\n▲\n#1楼\nbyron11   2026-11-10 20:14:10   点赞:198\n\n我的三叶不好看…」——`#N楼`、`点赞:N` 正是插件 `displayReviews` 模板（src:17634 `#${this.floorIndex++}楼`、src:17637 `点赞:${Number(item && item.likes_count) || 0}`），不是 JavBus 原生模板。
- `javbus_detail_all.json`（12:32:34）：comments `{floors:20, loadMore:1, present:true}`，related `{listLinks:15, present:false}`。`floors=20` 与默认 `reviewCount=20` 一致，`loadMore=1` 与源码 `:17556` 的「`dataList.length === reviewCount || dataList.hasNext === true` 才放加载更多按钮」一致。M3 称两者是「站点自身前端 DOM，不是插件拉的」与证据矛盾。
- `javdb_detail_all.json`：comments `{floors:20, loadMore:true}`、related `{listLinks:24, present:true}`。

### 5.3 M3 报告中可核实的事实错误

1. 写「`javbus_console.json` 6 entries」「两站合计 4 条 error」：实读 javbus entries **9** 条（seq1/seq8 两条 Mixed Content warning；seq2 `/v/undefined` 404、seq9 `https://www.javbus.com/pics/thumb/comq.jpg` 404、seq3–7 五条 ERR_BLOCKED_BY_CLIENT）；javdb 2 条。两站合计 11 条 entries。
2. 断言 `/v/undefined` 404「是插件自身 bug，L13410 附近触发」：该 entry 为 `{kind:"log", level:"error", text:"Failed to load resource: the server responded with a status of 404 ()", url:"https://javdb.com/v/undefined", timestamp:1797741082114.671}`，**无调用栈**；L13410 是另一条 Mixed Content warning 的 userscript 行号（emby 请求）。该条只能记为「出现一次指向 /v/undefined 的资源 404」，归因插件无据（出现时间 12:31:22，晚于 detail_all 首抓 12:30:57；不能排除采集脚本 evaluate 的 fetch）。
3. 称 `javbus_network.json`「126 entries 全部 javdb.com 请求是站点静态资源」：文件首条 URL 是 `https://javdb.com/v/0exkpb`、末条是 emby Items 请求——bsk 网络缓冲混入了前序页面/探查记录，不能笼统按 126 条归给 javbus。
4. `javdb_detail_all.json.versionVisible = "JQJ-013📥️"` 是页面标题含 115 图标，不是版本号；版本号证据是 `javdb_settings.json` 面板文本「JAV-MultiTag V3.7.1-test.5」与 javbus 的 `versionPanel`。
5. M3 报告头部写「时间：2026-12-20 12:38 完成」，文件 mtime 为 12:34:37（小瑕疵）。

### 5.4 我的口径判断（建议 captain 退回 M3 复核）

| §9.5 条目 | M3 判定 | M5 复核意见 |
|---|---|---|
| 1 协议正确 | 不通过 | **不可判**：静态 170/0（三签名头、规范串、独立复算）通过；真机缺可归因的 App 请求凭据（页面 resource 列表不记录 GM 请求），不能判「不通过」也不能判「通过」 |
| 2 设备生命周期 | 不可判 | 同意不可判（静态沙箱 B 组 17/17 只证明桩环境） |
| 3 分类/冷却/回退 | 不通过 | **不可判**：真机无分类/冷却/回退的请求级凭据；console 无 jvWarn 不是反证（jvWarn 走 clog 面板） |
| 4 解析与显示 | 不可判 | 现有 DOM 证据（§5.2）**指向插件已拉取并渲染**（javbus 评论 #1楼/点赞:198 是插件模板；javdb 评论区「折叠」说明已调用 fetch），但因缺请求/面板日志，仍记「不可判（缺请求级凭据）」；M3 的「从未被调用」不成立 |
| 5 旧契约门 | 通过（静态） | 同意（v291 55/0、dead_code 69/69 warn=2） |
| 6 UI/C-U | 不可判 | 同意不可判/未验；C-U1 见 §4（未验：缺同视口基线、图未覆盖两区、模拟视口残留）；C-U5 表 M2 未落盘 |
| 7 真机 | 不通过 | **不可判（缺凭据）+ 视口待重取**：F-D1/F-D2 撤销或降级为「无请求级证据」；F-D3 降级为「不可归因观察」 |

**答复 captain 的退回判断**：F-D1（high）、F-D2（medium）证据不足，不应作为「不通过」退回 M1 的 finding；F-D3 无归因依据，建议移出 DB 线 finding 清单或改为低优先级观察项。若要真机确认 DB 线请求，需补可归因的证据源（见 §6）。

## 6. 给 M2 的真机取证补强建议（不操作浏览器，仅建议）

1. **读 clog 面板缓冲**：`jvWarn` 走 `clog.warn`（src:7247-7257），面板 DOM 为 `.console-logger-container/.console-logger-window`（`javdb_settings.json` 已见 rect [1194,1095,400,30]，collapsed）。读取面板内「警告/错误」日志条目文本可确认是否有 `[JavDB App]`、`[JavDB 网页回退]`、`[评论加载]`、`[相关清单]` 留痕。注意不要把「面板折叠/未取到」当成「无日志」。
2. **请求级证据**：GM_xmlhttpRequest 不进入页面 resource；可尝试 Tampermonkey 扩展后台的请求日志或 DevTools 扩展上下文网络捕获（若 bsk 不支持，如实标「未验」，不要用页面 resource 列表推断）。
3. **DB 线两区 DOM 取证**：取 `#reviewsContainer .item` 条数、`#reviewsFooter #loadMoreReviews`、`#relatedContainer .item`、`.jv-svg-115` 等实测 rect/文本；滚动到评论区（y≈2104）与相关清单（y≈4324）补拍覆盖两区的截图。
4. **视口**：emulate off 后（真实 inner 723×703）按用户令最大化（outer 1280×760 / workspace）重取；不要再把 simulate 1600×1125 命名为 actual。
5. **C-U1 基线**：本轮改前（仓库基线 14C91E72…D3F3D6）没有同视口截图；若不重跑改前基线，则 C-U1 只能写「未验（缺同视口改前基线）」。

## 7. 结论汇总（t8 阶段性）

- 读图自证：通过（read_image 4 张均返回可辨认图像）。
- C-U1 目视：**未验**（缺同视口改前基线；改后 2 张实际像素 1280×900，仅拍到页面上部/磁力表，未覆盖 DB 线评论区与相关清单；测量 JSON 的 1600×1125 / 1422×1000 已被 12:35 emulate off 证实为模拟残留；12:36 resize 后 inner 1422×648 仍非最大化）。
- M3 报告独立复核：F-D1/F-D2 论据不成立（GM 扩请求不进页面 resource；jvWarn 进 clog 面板不落 console）；DOM 证据与「从未调用」相反；另有 console 条数等事实错误。建议 §9.5.1/9.5.3/9.5.7 由「不通过」改「不可判」，退回 M3 复核。
- M2 报告（`M2_realdevice_report.md` / `M2_115_ui_report.md` 等）：截至 12:38 未见于 realrun_1220/，待落盘后补最终版。

（本文件为 M5 自主落盘的独立复核记录，不改动任何他人文件。）

---

## 8. 组长裁定（12:40，m04166）与最终口径

组长采纳本文 §5 的复核，正式裁定：

1. M3 的「0 条 App/回退请求」证据口径不成立（`GM_xmlhttpRequest` 不入页面 resource/console）。
2. DB 线 §9.5.1 / §9.5.3 应判 **「不可判（缺可归因请求/面板证据）」**，而非「不通过」；§9.5.7 同口径降为不可判。
3. DOM 证据（JavDB 评论区「折叠 ▲」、JavBus 评论「#1楼 / 点赞:198」）指向插件已挂载并渲染评论；`jvWarn` 走 clog 面板不落 console。
4. 对 M3 报告三条 finding 的最终处理：F-D1（high）、F-D2（medium）证据不足，不成立为「不通过」;F-D3 无归因依据，降为不可归因观察项。

### 8.1 DB 线目录逐项（最终：可判 / 不可判）

| 354 §9.5 条目 | 静态/沙箱层（可判） | 真机层（最终口径） | 依据 |
|---|---|---|---|
| 1 协议正确（X-JD v2 签名、上送 query 与签名逐字节一致） | **通过**：verify_javdb_v2_protocol.js 170/0/0（G-1a~G-1e 真求值签名/规范串/头，独立复算）；_t3_db_sandbox A-1~A-19 201/0 | **不可判（缺可归因请求/面板证据）** | 门户请求不经页面 resource；无 Tampermonkey 后台/扩展上下文请求日志 |
| 2 设备生命周期（登记持久化、并发 5 次只登记 1 次、DeviceExpired 作废重登记重放、失败清 pending） | **通过**（桩环境）：沙箱 B-1~B-19 全过 | **不可判** | 真机无请求级证据 |
| 3 分类/冷却/回退（九类、30s/300s、retry:0、网页恰 1 次、合并原因） | **通过**（桩环境）：沙箱 C/D/E 组全过；protocol G-3 全真求值 | **不可判（缺可归因请求/面板证据）** | 同上；console 无 jvWarn 非反证 |
| 4 解析与显示（真实 parseReviews/parseRelateds + displayReviews/displayRelateds） | **通过**（jsdom DOMParser，非浏览器原生）：protocol G-4 全组真求值；沙箱 F/G/H 组全过 | **不可判（DOM 证据指向已渲染）**：JavDB 评论区/相关清单区块为插件模板且评论区「折叠 ▲」=已调用 fetchAndDisplayReviews；JavBus 评论「#1楼/点赞:198」为插件 displayReviews 模板 | 缺面板/请求日志；真机 DOM 选择器是否与原站点一致仍属未验边界 |
| 5 旧契约门 + 分页 | **通过**：verify_v291_lazylib 55/0；verify_dead_code 69/69 fail=0 warn=2（既有 KNOWN_DEAD，未改）；protocol 170/0/0；沙箱 201/0 | 不适用（静态） | — |
| 6 UI / C-U | 静态门通过 | **未验**（C-U1 见 §4/§4.1；C-U5 逐站表与 C-U7 115 线归 M2/M4） | 缺同视口改前基线 |
| 7 真机项 | — | **不可判 / 未验待用户通知**（不充通过） | 视口为模拟残留，后经 resize 至 inner 1422×648（仍非 1600 档）；未装真机时不编造 |

### 8.2 对 M3 口径的复核结论（最终）

- **成立并采纳**：M3 的事实采集（版本逐字节相同、resource/console 原始条目、DOM blocks）本身可用；其问题在推断层——把「页面 resource 0 条」等同于「插件未发请求」、把「console 无 jvWarn」等同于「无告警」、把 `/v/undefined` 404 归因插件（无调用栈）。
- **不成立**：F-D1/F-D2 作为「不通过」finding 不成立（证据口径错误）；F-D3 归因不成立。
- **结论**：§9.5.1/9.5.3/9.5.7 由「不通过」改「不可判」；M3 报告应同步修订口径与 console 条数事实（javbus 9 条非 6 条；两站合计 11 条非 4 error）。
- **M3 已修订（12:42:00，16,484 B，214 行）**：新增开篇「12:40 组长裁定更正」节，撤销 F-D1/F-D2/F-D3 并给出更正后判定表（7 条：1 静态通过、6 不可判，综合不可判）；保留原文作为撤销记录。M5 复核其更正节与 §8.1 口径一致；其保留的后文仍含旧「不通过」表述（§9.5.1/9.5.3 原文第 75–120 行），交付引用须以更正节为准，勿引后文旧判定。

## 4.1 javbus 最大化补图（M2 于 12:40:01 / 12:41:21 落盘，M5 重新 read_image）

| 文件 | PNG 像素（实读 IHDR） | 对应测量 | 目视所见 | 结论 |
|---|---|---|---|---|
| `cu1_javbus_detail_MAXIMIZED_after.png` | **2560×1166**（1,746,533 B，sha256 35EF6296…） | `cu1_javbus_maximized_screenshot.json` 写 2560×1166；`cu1_javbus_maximized_assert.json` inner [1422,648]、outer [1280,760]、dpr 1.8、version ["JAV-MultiTag V3.7.1-test.5"] | JavBus 详情页 JQJ-013：页头导航、番号标题行、右侧信息栏（識別碼/發行日期/長度/導演/製作商/發行商/類別/演員）、封面大图上半部；**viewport 截图止于封面区域，看不到磁力表以下、评论区与相关清单区** | 改后截图（最大化 resize 后）；**仍未拍到 DB 线评论区/相关清单区**；无同视口改前基线 → C-U1 **未验** |
| `cu1_javbus_detail_FULLPAGE_MAXIMIZED_after.png` | **2530×7495**（6,367,536 B） | `cu1_javbus_fullpage_screenshot.json` 写 2530×7495、scope "current" | 整页长图（预览降采样 1190×3524）：页头、番号标题、封面、标签按钮、磁力表 3 行（115离线下载 按钮可见）、樣品圖像 9 张、**「❓ 评论区 折叠 ▲」+ 20 条评论（#1楼 byron11 2026-11-10 20:14:10 点赞:198 … #20楼 …）**、评论区底部「加载更多评论」按钮、同類影片、論壇熱帖。未见相关清单区（javbus 无此原生区，M3 记 related.present=false） | 改后整页图覆盖评论区，可作为**改后**「评论区渲染」的目视证据：评论区标题带「折叠 ▲」（插件模板）、20 条评论、每楼格式 `#N楼 / 用户名 时间 点赞:N / 正文`、底部「加载更多评论」按钮——与插件 `displayReviews`/`fetchAndDisplayReviews` 模板一致。**但缺同视口（同档位同宽度）改前截图配对，仍不能构成 C-U1「改前/改后成对」通过** → 仍记 **未验（缺同视口改前基线）**；可写「改后目视：评论区已渲染 20 条（整页图，降采样预览可辨）」 |

- 备注：`cu1_javbus_maximized_assert.json` 带 `"verified": false` 字段（M2 自标），且 inner 1422×648 ≠ 用户要求最大化档；视口口径按 §3 记「resize 后实测 inner 1422×648，非 1600 档、非原始 1422×1000」。
- JavDB 侧截至 12:43 **未见**最大化后补图/滚动到评论区的补图；JavDB 改后图仍只有 12:31:42 的 1280×900 上部截图。

## 9. 截至定稿（12:43）的「已验 / 未验 / 不可判」交付清单

### 9.1 已验（有可复现证据，静态/沙箱层）

| 项 | 数字/证据 | 备注 |
|---|---|---|
| 旧契约门 `verify_v291_lazylib.js` | pass=55 fail=0 | M3 产物，未改；日志 `_t3_final_verify_v291_lazylib.log` |
| 死代码门 `verify_dead_code.js`（未改） | 69/69 fail=0 warn=2（既有 KNOWN_DEAD） | 日志 `_t3_final_verify_dead_code.log` |
| 全协议门 `verify_javdb_v2_protocol.js` | pass=170 fail=0 warn=0（exit 0） | G-1~G-5 全为真源码函数求值；日志 `_t3_final_verify_javdb_v2_protocol.log` |
| 真实源码沙箱 `_t3_db_sandbox.js`（jsdom DOMParser + 仓库 jQuery） | pass=201 fail=0 | 签名/设备/分类/冷却/回退/解析/显示全链；日志 `_t3_final_sandbox.log` |
| 已装版本 = test/src 基线 | SHA256 63A4CA2B…888B58，byte_eq_cand=true、sha_eq_cand=true，版本 JAV-MultiTag V3.7.1-test.5 | M3 LevelDB 解码核验（`_t7_src_compare.json`）；`javdb_settings.json` 面板文本一致 |
| 读图能力（C-U8） | read_image 7 张均返回可辨认图像（含 javbus 3 张新图） | 本人自证 |
| 真机 DOM 观察（非请求级） | JavDB 评论区「折叠 ▲」区块 rect [40,2104,1514,21]、相关清单「展开 ▼」rect [40,4324,1514,21]；JavBus 整页图评论区 20 条（#1楼…点赞:198…）+「加载更多评论」按钮 | 说明插件 UI 已挂载并渲染；不证明请求成功路径/回退路径 |

### 9.2 未验（缺基线或未做）

- C-U1 目视「通过」：**未验（缺同视口改前基线）**；JavDB DB 两区未入画（无补图）；JavBus 改后整页图已覆盖评论区但无改前同档成对图。
- C-U5 逐站适配核对表（M2 未落盘于 realrun_1220/）；C-U1~C-U8 其余项归 M2/M4 线。
- 真机 Tampermonkey 安装/实机请求、设备登记、App v2 签名真机通过、冷却/回退真机行为：**未验待用户通知**（本轮环境无请求级证据）。
- 真机 DOMParser（浏览器原生）与 jsdom DOMParser 的差异：未在真机验证；静态/沙箱结论仅代表 jsdom 等价实现。

### 9.3 不可判（证据不足，不充通过、不判不通过）

- 354 §9.5.1 / §9.5.3 / §9.5.7 真机层：不可判（缺可归因请求/面板证据）。
- 354 §9.5.2 设备生命周期、§9.5.4 解析与显示 真机层：不可判（DOM 证据指向已渲染，但缺请求/面板日志与真机解析调用凭据）。
- `/v/undefined` 404 归因：不可归因观察（无调用栈；时间晚于首抓；不能排除采集脚本）。

### 9.4 M2 最终报告核对（`M2_realdevice_report.md`，12:42:25 落盘 5,393 B，53 行；M5 于 12:42:45 通读并入）

| M2 报告说法 | M5 对照落盘 JSON / 源码核对 | 结论 |
|---|---|---|
| 第 7 行：已清除全部 emulate 覆盖，每次 evaluate 前断言真实 inner/dpr，不将 1600/1422 写成「视口档位」 | `emulate_off_result.json cleared=true`、`emulate_off_assert.json inner [723,703]`、`cu1_javbus_maximized_assert.json inner [1422,648] dpr 1.8 outer [1280,760]` 存在且一致 | 口径正确，同意；但报告 ① 仍称 inner 1600×1125 / dpr1.6「CDP 空间」，未明确标注为已清除的模拟残留，交付引用时不得当真实档位（M5 按「模拟视口，待重取」记） |
| 第 6 行：窗口最大化 Win32 SW_SHOWMAXIMIZED，rect -7,-7–1286,766，组长 12:39 EnumWindows+IsZoomed=True 复核 | 非 M5 实测；与 `window_resize_assert.json`（outer 1280×760）量级一致 | 采信组长复核；M5 未操作 OS/浏览器 |
| 第 13 行：javdb 详情 inner/dpr「1600×1125 / dpr1.6」 | `javdb_detail_dom.json` vw=1600 vh=1125 dpr=1.6；`javdb_detail_all.json` viewport [1600,1125] dpr=0.8（同视图两套 dpr 口径不一）；该值随后被 12:35 emulate off 证实为模拟残留 | 数字与落盘一致，属性「CDP 模拟空间」正确，但不得作真实视口/同视口档位 |
| 第 14–15 行：javdb 新选择器：评论区 present=true 20 楼 加载更多按钮 1；相关清单 24 条；svg.jv-svg-115=0、__jv115ItemMap.size=0 | `javdb_detail_all.json` comments {floors:20, loadMore:true, present:true}、related {listLinks:24, present:true}、svg115Count 0、itemMapSize 0 | 一致 |
| 第 15 行：console 仅 1 条 Mixed Content 警告，无 jvWarn/异常；network 43 条 emby OPTIONS+GET 200 | `javdb_console.json` 实为 **2 条**：1 条 warning（Mixed Content emby）+ 1 条 error（`https://javdb.com/v/undefined` 404，12:31:22）；`javdb_network.json` 56 条，含 192.168.1.65 2 条（非 43 条）；JDforrepam/reviews lastest/lists related 均 0 条（与 0 请求一致，但口径不成立见 §5） | **两处数字不一致**：console 写 1 条漏了 /v/undefined 404；emby 43 条与落盘 2 条不符（疑取用另一时刻缓冲，需 M2 自行说明，M5 以落盘 JSON 为准） |
| 第 21 行：javbus 最大化后 inner 1422×648 dpr1.8 outer 1280×760 screen 1280×800 | `cu1_javbus_maximized_assert.json` 同值（另带 verified:false） | 一致；非 1600 档 |
| 第 22 行：javbus 评论区 20 楼 加载更多 1；相关清单 present=false；svg 0；itemMap 0；原生 115离线下载 19 个 | `javbus_detail_all.json` comments {floors:20,loadMore:1,present:true}、related {listLinks:15,present:false}、offline115Buttons 19、svg115Count 0、itemMapSize 0 | 一致 |
| 第 23 行：javbus console 9 条（Mixed Content + 广告域 404/ERR_BLOCKED_BY_CLIENT），无 jvWarn；network 126 条，emby 多次 200，广告域失败 5 条，无 api/v2/reviews/lists | `javbus_console.json` 9 条（2 warning + 2 个 404 + 5 ERR_BLOCKED_BY_CLIENT）；`javbus_network.json` 126 条、jdforrepam/reviews lastest/lists related 各 0、emby 192.168.1.65 4 条、javdb.com 25 条（混入前序页面，因 bsk 缓冲跨页）、javbus.com 62 条 | 条数与结论一致；「广告域失败 5 条」= ERR_BLOCKED_BY_CLIENT 5 条（console 侧），网络侧对应 404 另计（comq.jpg 等），建议 M2 表述区分 |
| 第 24–26 行：评论区/相关区已入画见全页图；MAXIMIZED 图 2560×1166；FULLPAGE 2530×7495 | M5 实读 PNG IHDR 与 screenshot JSON 一致（§4.1）；目视见评论区 20 条与加载更多按钮 | 一致；但「相关区」仅在 javbus 侧为无（present=false），report 第 26 行「含评论区 #1楼…与相关区」易误读，应为「相关清单区不存在（present=false）」 |
| 第 27 行：旧图 actual1422x1000（1280×900，CDP 模拟）标「模拟视口，不作为 C-U1 主图」 | 与 M5 §2/§4 一致 | 同意 |
| 第 17/25 行：DB 协议不可判（未触发 X-JD），UI 站点原生渲染通过 | 「不可判」口径正确；「站点原生渲染通过」不等于插件 115 几何通过（115 默认关，几何不可判已由 M2 自标；UI 另项归 M4 审） | 采信「不可判」；不把「UI 渲染」当 C-U1 目视通过 |
| 第 16/24/34–35 行：注入位置 rect 未取（缺入画截图）；全量清单 18 host 中 16 个「未取」 | `M2_realdevice_report.md` 第 34–50 行逐行核对一致 | 如实未取；C-U5 表已落盘但 16/18 未取（不充通过） |
| 第 53 行：收尾按组长令浏览器保持打开且最大化，不执行 bsk close | 与组长 12:32 令一致（M5 不操作浏览器，采信） | — |

**M2 报告核对结论**：DB 线口径（不可判）+ 视口纪律（emulate off、真实 inner、不把 1600/1422 写成档位）正确；C-U1 自认「缺入画截图」（javdb 详情）与 M5 判定一致；JavBus 改后整页图已覆盖评论区（M5 目视见 20 条），但无改前同视口基线，C-U1 仍 = **未验（缺同视口改前基线）**；报告存在两处需 M2 更正的数字（javdb console 1 条 vs 落盘 2 条；emby 43 条 vs 落盘 2 条）和一处文字易误读（javbus「与相关区」实为相关清单 present=false）。不影响 DB 线「不可判」最终结论。

（本文件为 M5 自主落盘的独立复核记录，不改动任何他人文件。最终版 v2 定稿 12:43；并入 M2_realdevice_report.md 12:42:25 版与 M3_db_line_verdict.md 12:42:00 更正版。）
