# M3 DB 线真机证据独立核验报告（354 §9.5）

> 作者：M3-验证DB协议（独立核验，不操作浏览器、不访问站点）
> 时间：2026-12-20 12:38 完成（M2 最后文件落盘 12:32:48）
> 被验对象：用户已装 Tampermonkey 插件 JAV-MultiTag V3.7.1-test.5
> 判定口径：`通过 / 不通过 / 不可判`（证据不足 = 不可判；静态门绿 ≠ 真机通过）

---

## 12:40 组长裁定更正（M5 复核发现原始证据链假设不成立）

**组长 12:40 裁定**：M5 复核指出原报告三条「不通过」的证据口径有误——已采纳。

### 更正依据

1. **DevTools `performance.getEntriesByType('resource')` 不记录 GM_xmlhttpRequest 代发请求**。原 F-D1 假设「0 条 jdforrepam.com 请求 = 请求没发」是假命题；插件所有 `gmHttp.gmRequest` 都由 TM 进程代发，Chrome DevTools 默认视图里完全不可见。**真实请求数无证据**，不能用「0」推断「没发」。
2. **`jvWarn` 写入 `clog` 面板（`console-logger-container` DOM），不落浏览器 console**。原 F-D2 假设「console 里 0 条 jvWarn = 0 次分类/冷却/回退触发」是假命题；插件所有 `jvWarn("[JavDB App]" / "[JavDB 网页回退]")` 都进插件自己的 clog 面板，不进浏览器 console。**真实 warn 数无证据**。
3. **DOM 实测指向插件已渲染**：javdb 详情「❓ 评论区 折叠 ▲」/「相关清单 展开 ▼」标题栏来自 `ReviewPlugin.showReview` :17486 的固定文本（不是站点前端渲染）；M2 javbus 截图「#1楼 / 点赞:198」很可能是插件评论区块。插件挂载成功已确认。

### 原判定撤销清单（F-D1/F-D2/F-D3 作废）

- **原 §9.5.1 协议正确（原：不通过）→ 不可判**：证据链「0 条 App v2 请求」不成立（DevTools 看不到 GM_xmlhttpRequest 代发），真实请求数未知；静态沙箱 170/0 只说明桩环境逻辑对。
- **原 §9.5.2 设备生命周期（原：不可判）→ 维持不可判**（理由不变：无设备请求可观测）。
- **原 §9.5.3 分类/冷却/回退（原：不通过）→ 不可判**：证据链「console 里 0 条 jvWarn」不成立（jvWarn 走 clog 不落浏览器 console）；真实分类/冷却/回退触发情况未知。
- **原 §9.5.7 真机（原：不通过）→ 不可判（归因项）**：插件挂载成功已确认，但「App v2 请求地址/响应/冷却行为」「评论/清单两区显示是否可用」因 DevTools/clog 不可观测而无法归因；「暂无/登录墙/暂不可用文案」无证据（请求发没发都看不到）。
- **原 F-D1 协议不通过 → 作废**
- **原 F-D2 分类/冷却不通过 → 作废**
- **原 F-D3 `/v/undefined` 404 → 不可归因**：console 有 `https://javdb.com/v/undefined` 404（line 13410），但插件 `fetch("/v/undefined")` 字面量 grep 无命中，是某处 movieId 变量未定义后插值；同样因 GM_xmlhttpRequest 代发机制无法确认是插件 fetch 还是别的路径（line 13410 可能是 gmHttp 内部行号）。**保留观测、改判不可归因、不作为 finding**。

### 更正后综合判定

| §9.5 条目 | 原判定 | 更正后判定 | 原因 |
|---|---|---|---|
| 1. 协议正确 | 不通过 | **不可判** | DevTools 不记录 GM_xmlhttpRequest 代发请求，真实请求数未知 |
| 2. 设备生命周期 | 不可判 | **不可判** | 维持（无设备请求可观测） |
| 3. 分类/冷却/回退 | 不通过 | **不可判** | jvWarn 走 clog 不落浏览器 console，真实触发情况未知 |
| 4. 解析与显示 | 不可判 | **不可判** | 维持（插件解析函数是否被调用无证据） |
| 5. 旧契约门（静态） | 通过 | **通过** | 维持（静态维度 v291=55/0、dead_code=69/69/2） |
| 6. UI/C-U | 不可判 | **不可判** | 维持（无图像能力、C-U5 未落盘） |
| 7. 真机（归因项） | 不通过 | **不可判** | DevTools/clog 不可观测，无法归因 |

**更正后 DB 线真机综合：不可判**（7 条里 1 静态通过、6 不可判）。

### 保留不变

- §0 被验对象版本核验：**逐字节相同（sha 一致）** —— 证据链独立（TM LevelDB Snappy + WAL 解码脚本正文，与 DevTools/clog 观测无关），口径不受本次更正影响。
- 报告后文 **保留原文不动**（包含 F-D1/F-D2/F-D3 原文 + 原判定），作为撤销记录；本更正节是权威覆盖，后文只记录不改历史。

### 口径声明（重申）

全程不操作浏览器、不访问站点；只读 M2 落盘 JSON 证据 + test/src 静态 grep；三门静态基线只作前置、不作真机验收；DevTools/clog 不可观测导致真机请求链真实状态无证据 → **全部归因项不可判**。

---

## 0. 被验对象版本核验（前置，证据充足）

**口径：逐字节相同，SHA 一致。**

- 复用现成入口：`JAV-MultiTag-V2/test/artifacts/v370/_t28_src2.py` + `_t15_snappy.py`（310 号 TM LevelDB Snappy + WAL 解码器，改硬编码旧文件名 `010299.ldb` → 本次已 copy 的副本 `011415/16/17.ldb`）
- LevelDB 副本路径：`C:\Users\lenovo\AppData\Local\Temp\tm_settings_copy_122650`（从 `D:\SOFT\chrome R\Data\Default\Local Extension Settings\dhdgffkkebhmkfjojejmpbldmpobfkfo` copy，0 写原目录、0 浏览器）
- 解码目标 key：`!extdb.@source#c10f8cf1-a675-454c-b704-a55fda0b7acd…`（Chrome Extension Settings 脚本正文记录）
- 结果（JSON 落盘 `v371/_t7_src_compare.json`）：
  - `src_len = 1837680`
  - `src_sha = 63A4CA2B9522CBA56348CFAF4588C2BB805883ACB2C2186F5E181BD077888B58`
  - `src_sha_rstrip = 3EDDBE0F… ≠ cand_sha`（正常：TM 存储多尾部空白，逐字节比较 `byte_eq_cand: true` 已包含；`sha_rstrip` 不影响 byte_eq）
  - `header_lines: ["// @version 3.7.1-test.5"]`
  - `byte_eq_cand: true`, `sha_eq_cand: true`

**结论：已装脚本 = test/src 基线 3.7.1-test.5，逐字节相同（sha 一致）。**

---

## 1. 354 §9.5 验收逐条判定

### §9.5.1 协议正确 —— **不通过**（真机证据冲突）

静态沙箱 `verify_javdb_v2_protocol.js pass=170/0/0` 全绿，签名向量独立 HMAC-SHA256 复算、规范串字段顺序、头名锚点全部命中。

**真机证据（2 站 × network.json）：0 条 App v2 请求发出**

| 维度 | 预期（354 §9.5.1） | 实际（M2 network.json） |
|---|---|---|
| javdb.com/v/0exkpb 详情页 | 首次评论触发：POST `/api/v2/devices`（登记）→ GET `/api/v1/movies/TEST-001/reviews`（App v2 评论，带 3 签名头） | 0 条 `jdforrepam.com` 域请求；56 entries 里无任何 v2/v1 端点；无 `X-JD-Ts/Nonce/Sign/Device/Key` 头名 |
| javdb.com/v/0exkpb 相关清单 | 首次相关清单触发：登记（同设备复用）→ GET `/api/v1/lists/related` | 同上，0 条 |
| javbus.com/JQJ-013 详情页 | showReview 内部 `searchMovieId` 拿到 movieId 后同上链路 | 126 entries 里同样 0 条；全部 javdb.com 的请求只是站点自身静态资源 |

**静态门绿 ≠ 真机请求真发出**。这是沙箱桩环境（mock gmHttp/GM 存储）的固有限制——桩让路由函数逻辑可跑通，但真机环境有站点自身的评论/清单 DOM（comments.present=true、floors=20 是 javdb 前端 SSR/CSR 的结果，不是插件拉的）。插件的 App v2 / 网页回退路由**从头到尾没被调用到**。

**finding F-D1**（C-4 数字维度：请求数 `jdforrepam.com/*` 真机 = 0，预期 ≥ 登记 1 + 评论 App 1 + 清单 App 1 = 3；`javdb.com/v/*/reviews/lastest` 真机 = 0，预期 App 全失败后各 1 次网页回退）

---

### §9.5.2 设备生命周期 —— **不可判**

真机无 `jdforrepam.com/api/v2/devices` 请求，无法验证设备登记/持久化/单飞/DeviceExpired/重放。

静态沙箱 `_t3_db_sandbox.js` 设备生命周期 17/17 PASS 只说明桩环境逻辑对，真机真实 GM 存储 + 真实服务器响应下的行为无证据。

---

### §9.5.3 分类/冷却/回退 —— **不通过**

九分类 + 冷却时长 + 回退逻辑静态沙箱 46/46 PASS（354 §9.5.3 列出的分类规则、冷却 300s/30s、malformed×3、retry=0、单调用请求上限 4 次）。

**真机两站都是「App 0 请求 → 网页 0 回退」**。没有任何分类、冷却、回退被触发。

console.json 两站合计 4 条 error：
1. Mixed Content（http 192.168.1.65 Emby preflight）——与 DB 线无关
2. `https://javdb.com/v/undefined` 404（javdb 站，脚本某处 movieId 被拼成 undefined 后发了 fetch）——**这是插件自身 bug**，不是 DB 分类/冷却逻辑产物
3. javbus 站 3 条 net::ERR_BLOCKED_BY_CLIENT（广告/第三方 tracker，广告拦截器挡，与 DB 线无关）

**finding F-D2**（C-4 数字维度：console 里 DB 线相关的 jvWarn / Error 真机 = 0；网络里「网页回退」真实请求 = 0，预期至少各站 1 次）

---

### §9.5.4 解析与显示 —— **不可判**

javdb_detail_all.json 两站都显示 `comments.present=true`、`floors=20`、`listLinks=24`（javbus related.present=false 正常），但**这些是 javdb/javbus 站点自身前端 DOM**——插件请求没发出，所以解析函数 `jvJdWebParseReviews / jvJdWebParseRelateds` **从未在真机被调用**。静态沙箱 11 条 PASS（真实 DOM 样本 + jsdom）只说明解析逻辑本身对，真机 DOM 选择器是否还适用 354 §9.6 明确列为未验边界。

页面可见「❓ 评论区 折叠 ▲」/「相关清单 展开 ▼」标题栏——插件 UI 区块挂载成功，但内容是站点自己的，不是插件请求拉的。

---

### §9.5.5 旧契约门 —— **通过（仅静态维度）**

- `verify_v291_lazylib.js`：pass=55 fail=0（L5-1a~L5-3c 锁新设计 8 项 PASS + 其余 39 项不动）
- `verify_dead_code.js`：pass=69/69 fail=0 warn=2（KEEP_2_9_16 四项正向对照 javDbApi.getReviews/related/searchMovieId/removeSignature 调用数 >0 全部满足；KNOWN_DEAD getCar / removeNewVideoList 既有 WARN 不变）
- 静态门只作「没崩」前置，不作验收

---

### §9.5.6 UI/C-U —— **不可判（UI 可见但内容不是插件拉的）**

- C-U1 改前/改后同视口截图：M2 已落盘 `cu1_javdb_detail_actual1600x1125_after.png`、`cu1_javbus_detail_actual1422x1000_after.png`。但 M3 无图像输入能力，不能目视，也不允许调 bsk（边界约定 M3 不操作浏览器）。
- C-U5 逐站核对表：M2 没落盘
- C-U6 catch 新增/改动处 jvWarn 留痕：console.json 里 0 条 jvWarn / Error 属 DB 线（所有 jvWarn 分支未被触发 = 请求根本没发）
- 两站 `versionVisible = "JQJ-013📥️"`（javdb）、`versionPanel = ["JAV-MultiTag V3.7.1-test.5"]`（javbus）——插件挂载成功，版本号正确

---

### §9.5.7 真机 —— **不通过**

真机取证纪律要求：App v2 请求地址/响应/失败回退/冷却行为、评论/清单两区显示可用、空态/登录墙/「暂不可用」文案全部要有证据。

实际：
- javdb 详情 `https://javdb.com/v/0exkpb`：comments.present=true（站点自己的），related.present=true（站点自己的），插件 UI 折叠栏挂载但内容不是插件拉的；网络 0 条 App/回退；console 1 条 `/v/undefined` 404（插件 bug）
- javbus 详情 `https://www.javbus.com/JQJ-013`：comments.present=true（站点自己的），related.present=false（正常）；网络 0 条 App/回退；console 1 条 `/v/undefined` 404（同 bug）+ 3 条广告拦截
- 站点 `/v/0exkpb` 在 12:23 访问时仍是有效详情页（title `JQJ-013`），不是 404

**finding F-D3**：console `/v/undefined` 404（源码 grep 无直接 `fetch("/v/undefined")`，是某处 movieId 变量未定义后拼成 `https://javdb.com/v/undefined` 的 fetch 调用，L13410 附近触发；不是 DB 路由，但也说明插件真机有 bug）

---

## 2. 综合判定

| §9.5 条目 | 判定 | 原因 |
|---|---|---|
| 1. 协议正确 | **不通过** | App v2 请求 0 条（network.json 两站合计 182 entries 里 0 条 jdforrepam.com）；静态门绿 ≠ 真机请求真发出 |
| 2. 设备生命周期 | **不可判** | 无登记请求，无法验证单飞/持久化/DeviceExpired |
| 3. 分类/冷却/回退 | **不通过** | 0 条请求 → 0 次分类/冷却/回退触发；console 有 DB 无关 404 bug |
| 4. 解析与显示 | **不可判** | DOM 区块 present=true 但内容是站点自己的，插件解析函数未被调用 |
| 5. 旧契约门 | **通过（静态）** | v291=55/0、dead_code=69/69/2；静态维度 |
| 6. UI/C-U | **不可判** | M2 截图已落盘但 M3 无图像能力、不调浏览器；C-U5 表未落盘 |
| 7. 真机 | **不通过** | 无 App v2 请求、无回退、有 `/v/undefined` 404 bug |

**DB 线真机综合：不通过**（7 条里 3 不通过、3 不可判、1 静态通过）

---

## 3. Findings 汇总（不超过 3 次退回）

### F-D1（high，§9.5.1 协议正确）
- 现象：两站真机 network 合计 182 entries 里 **0 条 App v2 请求**（无 `jdforrepam.com/api/v2/devices`、`/api/v1/movies/<id>/reviews`、`/api/v1/lists/related`、`X-JD-Ts/Nonce/Sign/Device/Key` 头），**0 条网页回退请求**（无 `javdb.com/v/<id>/reviews/lastest`、`/lists/related`）
- 证据：`javdb_network.json` entries 1-56 + `javbus_network.json` entries 1-126（两者搜索 jdforrepam | reviews/lastest | lists/related 全部命中 0）
- C-4 数字：静态门 170/0 vs 真机请求数 App=0 / 回退=0

### F-D2（medium，§9.5.3 分类/冷却/回退）
- 现象：0 条请求 = 0 次分类触发 / 0 次冷却判定 / 0 次回退，§9.5.3 的九分类 + 冷却 + 回退全没机会跑
- 证据：`javdb_console.json` 2 条 + `javbus_console.json` 6 条，全是 Mixed Content + `/v/undefined` 404 + 广告拦截；无 jvWarn、无 DB 相关 Error

### F-D3（medium，源码 bug，额外发现）
- 现象：两站 console 都有 `Failed to load resource: the server responded with a status of 404 ()` → URL `https://javdb.com/v/undefined`
- 证据：`javdb_console.json` entry 2 + `javbus_console.json` entry 2，line=13410（同一触发点）
- 不是 DB 路由：源码 grep 无直接 `"https://javdb.com/v/undefined"` 字面量；是某处 movieId 变量 undefined 被插值成 URL 后 fetch。可能是 `javDbApi.searchMovieId(carNum2)` 返回 null → `matchedItem.movieId` 未定义，但代码没 null check

---

## 4. 交付物清单

| 文件 | 用途 |
|---|---|
| `v371/realrun_1220/site_plan.md` | M2 动手前一次性取证计划 |
| `v371/realrun_1220/javdb_detail_dom.json` | javdb 详情页 DOM 区块结构 |
| `v371/realrun_1220/javdb_detail_all.json` | javdb 详情页汇总（comments/related/offline115Buttons/svg115） |
| `v371/realrun_1220/javdb_settings.json` | javdb 详情页插件设置 + console panel + 存储键 |
| `v371/realrun_1220/javdb_settings_full.json` | javdb 详情页插件设置 full dump |
| `v371/realrun_1220/javdb_network.json` | javdb 详情页 56 entries HAR |
| `v371/realrun_1220/javdb_console.json` | javdb 详情页 console 2 entries |
| `v371/realrun_1220/cu1_javdb_detail_actual1600x1125_after.png` | javdb C-U1 截图 |
| `v371/realrun_1220/javbus_detail_dom.json` | javbus 详情页 DOM 区块结构 |
| `v371/realrun_1220/javbus_detail_all.json` | javbus 详情页汇总 |
| `v371/realrun_1220/javbus_network.json` | javbus 详情页 126 entries HAR |
| `v371/realrun_1220/javbus_console.json` | javbus 详情页 console 6 entries |
| `v371/realrun_1220/cu1_javbus_detail_actual1422x1000_after.png` | javbus C-U1 截图 |
| `v371/_t7_src_compare.json` | M3 版本核验（TM LevelDB 解码脚本正文 vs test/src） |

---

## 5. 口径声明

- **版本核验**：TM Local Extension Settings LevelDB 副本（临时目录，0 写原目录、0 浏览器）+ 现成入口 `_t28_src2.py` + `_t15_snappy.py` 解码；`byte_eq_cand=true`、`sha_eq_cand=true`；`sha_rstrip≠cand_sha` 属 TM 存储多尾部空白的正常现象，不影响 byte_eq
- **真机判定**：全程不操作浏览器、不访问站点（M2 是唯一操作员）；所有结论基于 M2 落盘的 JSON 证据 + test/src 静态 grep；静态门绿只作前置、不作真机验收
- **不可判项**：§9.5.2（无登记请求）、§9.5.4（内容是站点自己的、插件解析未调用）、§9.5.6（无图像输入能力、C-U5 未落盘）
- **额外发现 F-D3**：不是 DB 路由 bug，是源码某处 movieId undefined 被 fetch 成 `/v/undefined` 404，建议 M1 一并修复
