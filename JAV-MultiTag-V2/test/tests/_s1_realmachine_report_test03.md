# S-1 真机验收报告（test.3）— 判据 ①②③ + 两个缺陷

- 时间：2026-12-05 19:15–19:35
- 版本：JAV-MultiTag V3.0.0-test.3（用户手动安装；日志面板标题同证）
- 环境：用户 profile D:\SOFT\chrome R\Data，Chrome 148.0.7778.168，CDP 端口 9333
- 取数：CDP Runtime.evaluate 读 window.clog.logs / window.__jvProfExport() / DOM

## 判据 1（非作品页「番号提取为空」≤1 条）—— 达到
/talents/recent、/works/TEKO-068、首页：clog 总数均 0，无 warn，无 doFilter 调用记录。

## 判据 2（作品列表/搜索页 30/30 番号）—— 未达到，0/30
/makers/Flower88、/works/recent、/works/date/2026-12-05、/talents/<id> 四类页面各 30 卡，
clog.warn 全部为「番号提取为空(新站)，跳过该卡链接注入 ×90」，提取成功 0。

## 判据 3（非作品页 doFilter.rounds ≤1）—— 达到
列表页轮数=1（doFilter-总 113.6ms；getBoxCarInfo 4.6ms/30、translate 231ms/30）；
非作品页 doFilter 0 次调用。

## 缺陷 A：番号取数被自己的注入挤掉（严重）
1. 原始 HTML：卡片 div[dir="rtl"] 内只有 1 个 span（span.font-bold.text-gray-500 = 番号）。
2. 时间线（每 100ms）：100ms spans=1 last="TEKO-068"；200ms spans=9 last=""；300ms warn。
3. 代码：test/src/JAV-MultiTag-V2.user.js:924 cardCarNum 取 div[dir="rtl"] span 的 .last()；
   同文件 :931 tagSel / toolBoxAnchor 都是 div[dir="rtl"] —— 注入容器与取数容器同一个。
4. 后果：:9587 getBoxCarInfo 得空番号 → 跳过链接注入；点六态键报
   「[全局 Promise 异常捕获] 番号为空!  Error: 番号为空!」+「番号提取为空(新站)…×1」。
5. ×90 与实际卡片数不符：一次 doFilter 内 getBoxCarInfo 被 3 条循环各调 30 次（计数的是尝试次数）。
6. probe（:9568）在 ~100ms 跑，那时 span 仍为 1 → 判有番号放行，故 doFilter.skipNonList 一次未触发。

## 缺陷 B：首页被静默判成非列表
首页 24 张 itemSelector 卡；:923 白名单不含 "/" → isList=false；六态未注入、clog 0 条，无任何说明。

## 回归抽检（不足，见文末附节）
javdb.com/search?q=TEKO-068&f=all：logger 在、clog 4 条、无异常关键词、卡片 1 张、无「番号提取为空」。
javbus：本轮**未测**。

## 待用户拍板
1. 是否授权开 S-1a 修 cardCarNum（只取 span.font-bold / 排除插件注入）+ 计数按卡去重。
2. 首页算不算作品列表：算 → 白名单加 "/"；不算 → isList=false 时补 debug 日志消除静默。

## 附：javdb / javbus 补测（2026-12-05 19:40，同一 test.3 实例）

先说清范围：此前只跑过 javdb 一个搜索页（q=TEKO-068，1 张卡）的冒烟，**javbus 一页未测**。以下为补测。

| 页面 | 卡片 | 六态注入 | clog 异常 |
|---|---|---|---|
| javdb.com/?v=0 | 50 | 50/50（其中 10 张命中点不同，实为状态徽标形态，textContent 含「📥️ 已下载」） | 0 |
| javdb.com/search?q=TEKO-068&f=all | 1 | 1/1 | 0 |
| javdb.com/v/VAbA（详情） | — | 详情面板键在 | 0 |
| javbus.com/page/2 | 30 | 30/30 | 0 |
| javbus.com/GRYD-012_2026-12-04（详情） | 12 推荐卡 | 详情键在，推荐卡带状态文本 | 0 |

方法说明：注入判定用 card.querySelector('.tool-box,.toolbox,.jv-newsite-toolbox,.more-tools-container') + textContent 含「已观看/已下载」；
早期用 innerText 判定会漏掉 display:none 的 .more-tools 内容，已弃用该口径。
doFilter/轮数 打点只覆盖新站适配器路径，老站（javdb/javbus）不产生该打点，故老站不能用轮数判断是否处理。

## 附二：三站全量验收矩阵（2026-12-05 19:45，test.3 实机，一次跑完）

判定口径：cards=站点卡片选择器命中数；withCode=卡上确有合法番号（avbase 取 span.font-bold，老站取卡片文本 token）；injected=卡内出现六态工具箱或「已观看」文本；emptyMsg=「番号提取为空」聚合条。

| 站点 | 页面 | cards | withCode | injected | 番号提取为空 | 其它日志 |
|---|---|---|---|---|---|---|
| avbase | / | 24 | 20 | **0** | 0 | **0 条**（静默） |
| avbase | /works | 175 | 157 | 175 | **×525** | 5 |
| avbase | /works/recent | 30 | 29 | 30 | **×90** | 5 |
| avbase | /makers/Flower88 | 30 | 30 | 30 | **×90** | 5 |
| avbase | /talents/<id> | 30 | 26 | 30 | **×90** | 5 |
| avbase | /search?q=… | 0 | — | — | 0 | 0（搜索落地页，未提交表单，无卡片属正常） |
| avbase | /talents/recent | 0 | — | — | 0 | 0 |
| avbase | /works/TEKO-068 | 0 | — | — | 0 | 0 |
| javdb | / | 50 | 37 | 40 | 0 | 4 |
| javdb | /search?q=TEKO-068 | 1 | 1 | 1 | 0 | 4 |
| javdb | /v/VAbA | 0 | — | — | 0 | 0 |
| javbus | / | 30 | 30 | 30 | 0 | 2 |
| javbus | /page/2 | 30 | 30 | 30 | 0 | 2 |
| javbus | /GRYD-012… | 12 推荐卡 | 0（推荐位无番号） | 0 | 0 | 0 |

### 缺陷清单（本批一次改完）
- **D1（严重，avbase）**：列表页番号提取 0 有效 —— cardCarNum 取 div[dir=rtl] 末位 span，被插件自己的六态注入挤成空 span。→ 四类列表页 30/30 全失效，点六态键报「番号为空!」。
- **D2（中，avbase）**：首页 / 被 isList 判 false 且**一条日志都不打**（clog 0）；实际 24 卡中 20 张有合法番号，属作品列表页。
- **D3（小，avbase）**：warn 文案「×N」的 N=取数调用次数（30 卡→90，175 卡→525），不是卡片数。
- 观察（不算缺陷，不改）：javdb 首页 10/50 卡的状态徽标 DOM 形态不同（textContent 有「📥️ 已下载」），非注入失败；javbus 详情页 12 张推荐位本无番号。

### 我本轮的方法错误（记下防复发）
1. 用 innerText 判定注入 → display:none 的 .more-tools 取不到，误报 javdb「29/50 缺失」；
2. 在 TS 模板里写 /\\d/ 传到页面变成字面反斜杠+d → 连测两轮 withCode 恒为 0，误以为「番号全无」；
3. 只测 avbase 就开单点修复任务 → 违反交接单 §7.2 第 5 条（m00478：批量修、批量审、批量测、批量改）。
