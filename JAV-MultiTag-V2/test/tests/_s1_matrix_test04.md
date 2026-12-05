# S-1 真机测试矩阵（test.4）— 2026-12-05 20:20–20:35

被测版本：JAV-MultiTag V3.0.0-test.4（日志面板标题核对），SHA256 FE306DF98B8BAE4C74057E818250D24E3A93CB87EDC61D36C05B3FB3A074D00D，1,316,178 B。
环境：Windows / Chrome（用户 A 版便携版），profile `D:\SOFT\chrome R\Data`，CDP 端口 9333，同一实例内切换标签与页面。
渲染口径：插件设置「加载时自动渲染番号链接」默认关闭 → 页面加载后 .jv-link 应为 0；按连击键 `ee`（CDP Input.dispatchKeyEvent 两次）后计 `.jv-link + .jv-title-link`，以 `data-jv-code` 去重。
读数方式：页面内 Runtime.evaluate；日志读 `window.clog.logs`（type/message）、`window.clog.dropped`；耗时读页面 performance 与日志耗时表。

## 1. 功能矩阵（test.4 实测）

| 站点 | 页面 | 卡数 | ee 后链接 | 去重番号 | 六态图标 | 耗时 | 日志 warn（非「禁用」类） | 备注 |
|---|---|---|---|---|---|---|---|---|
| avbase | /（首页） | 24 | 24 | 23 | 0 | — | 0 | 1 张无番号；**doFilter 未运行**（isList=false，静默） |
| avbase | /works | 175 | 173 | 173 | 173 | 330ms（冷启首轮） | 「番号提取为空(新站) ×2」 | 2 张真无番号，计数按卡去重 |
| avbase | /works/recent | 30 | 30 | 30 | 30 | 152ms | 0（仅 3 条功能禁用提示） | — |
| avbase | /works/recent?page=2 | 30 | 29 | 29 | 29 | 151ms | 「番号提取为空(新站) ×1」 | 1 张无番号 |
| avbase | /talents/recent | 0 | 0 | 0 | 0 | — | 0 | 该页无番号卡，符合预期 |
| avbase | /works/TEKO-068（详情） | — | 0 | 0 | 0 | — | 0 | 仅注入 #jv-newsite-entry-box + 设置/历史/识图三键 |
| javdb | /（首页） | 50 | 50 | 50 | 50 | 319ms | 0 | 颜色全 #236ED0（未点过） |
| javdb | /search?q=TEKO-068 | 1 | 1 | 1 | 1 | — | 0 | — |
| javdb | /?v=0&p=2 | 50 | 50 | 50 | 50 | — | 0 | — |
| javdb | /v/VAbA（详情） | — | 2 | 1（STAR-839） | 2 | — | 0 | .jv-title-link + .jv-link |
| javbus | /（首页） | 30 | 30 | 25 | 30 | 151ms | 0 | 站方自身重复 5 个番号 |
| javbus | /page/2 | 30 | 30 | 30 | 30 | 140ms | 0 | — |
| javbus | /GRYD-012（详情） | — | 2 | 1（GRYD-012） | 2 | — | 0 | — |

## 2. 交互（抽 1 卡）

- **左键跳主站（F4）**：avbase /works 第 1 卡点番号 → 新标签打开 `https://javdb.com/search?q=YUTTY-0364`，符合「左键主站」。
- **点过色（F3）**：点击后该链接颜色由 rgb(35,110,208)=#236ED0 变为 rgb(66,79,95)=#424F5F，与源码三色定义一致（未点过/已点过）。
- **卡片工具条**：注入 4 个按钮 title 为「鉴定处理 / 复制按钮 / 复制番号 / 复制标题」；点「鉴定处理」未观察到弹层，也未新增日志（**待查**：是否依赖六态状态或需站内登录态）。
- **日志面板自触发（D4）**：清空日志后静置 10 秒 → 0 条；开关面板两次 → 0 条。本版未复现自触发闭环。

## 3. 冷/热耗时（test.3 与 test.4）

| 站点 | 冷启 dcl | 冷启 进程→日志面板可用 | 热机 dcl（3 次） | doFilter 总（热） | 其中读取数据 | 其中处理页面 |
|---|---|---|---|---|---|---|
| avbase /works（test.3） | 4207ms | 6933ms | 1993 / 1380 / 1710 | 421.7 / 737 / 733 | 293–702 | 88–110 |
| avbase /works（test.4） | 3825ms | 6933ms | — | 0.64s（含读取 0.50s、处理 0.14s） | 500ms | 140ms |
| javdb /（test.3） | 2171ms | — | 1060 / 384 / 380 | 713.8 / 737.9 / 732.5 | 679.7–702.1 | 27.7–29.5 |
| javbus /（test.3） | 1887ms | 4973ms | 1440 / 382 / 335 | 424.2 / 680.8 / 681.8 | 396–657 | 15.9–21.4 |

结论：耗时大头在「读取数据」（300–700ms），逐卡处理仅 15–110ms；热机首次 reload 约为后续 reload 的 2 倍（浏览器缓存与首轮脚本解析）。
test.4 只补了 avbase 冷启（dcl 3825ms、进程→面板 6933ms），javdb/javbus 的 test.4 冷启**未测**。

## 4. 门与仓库状态

- 43 门：`pwsh -NoProfile -File test/tests/run_gates.ps1 -Out test/tests/_gates_after_test04.log`
  末行 `TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1`，与基线 `_gates_baseline_test.log` 同形；exit!=0 仅 verify_doc_hygiene（UNPARSED，历史红门）。
  门运行前后 SHA_SAME=True（FE306DF9…），GUARD_RESULT=CLEAN。
- 主干 `JAV-MultiTag-V2/src/` 未动（git diff --numstat 仍 741/15）；本批只改 test/src 与 test/tests。

## 5. 缺陷状态

| 编号 | 描述 | 状态 |
|---|---|---|
| D1 | avbase 列表页番号提取全失效（取 div[dir=rtl] 末位 span，被插件自身工具条挤空） | **test.4 已修**：/works 173/175、recent 30/30、home 24/24（ee 口径） |
| D3 | 「番号提取为空 ×N」的 N 是取数调用次数（30 卡×90、175 卡×525）不是卡数 | **test.4 已修**：×2 对 2 张无番号卡、×1 对 1 张 |
| D2 | avbase 首页 `/` 被判非列表，doFilter 不运行且零日志（静默跳过） | **未修**：首页 24 卡 ee 可链接化，但六态/状态徽标不注入；等用户决定是否把 `/` 加入 isList 白名单（若不加，须补一条「判非列表」debug 日志） |
| D4 | 日志面板自身触发日志的闭环 | 本版未复现（清空后静置/开关面板均 0 条） |

## 6. 未测项（明确列出，不补零）

- EMBY 查重命中与耗时：请求走 GM_xmlhttpRequest，页面 performance 无条目，未取到服务端证据。
- 翻译（F8）：未确认该站翻译开关状态，未取到条数与耗时。
- javdb / javbus 的 test.4 冷启耗时。
- 六态键「六态」点击后的站内状态写入（会改站点数据，需单独授权）。
