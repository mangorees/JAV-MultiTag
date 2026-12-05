# 005 · IDB 事务实测（3 个小表 getItem 的真实往返成本）

- 版本：**V3.0.0-test02**
- 身份：存储验证员（v3-参考吸收评估组）
- 模型：DeepSeek Harness（当前路由）
- 时间：2026-12-05 14:04–14:07 (+08:00)
- 性质：**运行期实测**（headless Chrome 148，临时 profile，本机实数）+ 对 001c 结论的**修正**
- 取证手段：新写 `test/tests/_d7_idb_launch.js`（薄启动器，复用 `_bench_cdp.js` 的 Session 作通信层）+ `test/tests/_d7_idb_bench.js` / `_d7_idb_bench2.js`（页面内测量表达式，经 CDP `Runtime.evaluate` 注入）。原始结果存 `test/tests/_d7_idb_result.json` / `_d7_idb_result2.json`。
- 现成入口清点：`_cdp_run.js` 表达式写死（:55）无法注入任意测量；`_bench_cdp.js` 只管通信不管进程；脚本无自带 IDB 埋点 → 才新写 60 行启动器，通信层仍复用现成 `_bench_cdp.js`。

---

## 1. 结论（一句话）

**本机空闲态下，3 个小表的 IndexedDB 事务总成本只有 0.2–0.6 ms（并发中位 0.2 ms），给它们加内存缓存只能省 ≈0.5 ms，占 125 ms 底座的 ≈0.4%——即「3 次 IDB 事务过路费」不是 125 ms 底座的来源，001c 的首要嫌疑被本次实测证伪。** 连 car_list 首轮 miss 的整库读取（1575 条 / 2.74 MB）端到端也只有 5.8 ms（中位），同样远小于 125 ms。

## 2. 数据表（本机实数，单位 ms，n = 20，各表「中位 / 最小 / 最大」）

| 测量项 | 并发 3 次（doFilter 形态） | 串行 3 次 | 单次 |
|---|---|---|---|
| **3 个小表 · localforage 1.10.0**（真机实现路径） | **0.2 / 0.1 / 0.3** | 0.5 / 0.3 / 1.0 | — |
| 3 个小表 · 原生 IDB（复用连接，纯事务） | 0.2 / 0.1 / 0.9 | — | 0.1 / 0 / 0.2 |
| 3 个小表 · 原生 IDB（每次重开 indexedDB.open） | 0.5 / 0.3 / 1.2 | 0.6 / 0.4 / 1.2 | 0.2 / 0.1 / 0.3 |
| **car_list 整库 1575 条 / 2,741,668 B**（对照） | — | — | **5.8 / 3.7 / 12.6**（拆分：同步建事务 0.1，等回调 4.0） |
| car_list reduce 成 6 个 Set（浏览器内复核） | — | — | 1.3 |

小表数据量（按真机同量级构造）：`blacklist_car_list` = 14 条 `{starId}`；`filter_keyword_title` = 40 条字符串；`code_filter_rule_list` = 40 条 `{id,rule,enabled,tag}`。

## 3. 对三个必答数的回答

1. **单次小键 readonly 事务端到端**：原生复用连接 **中位 0.1 ms（0–0.2）**；含 `indexedDB.open` 重开 **中位 0.2 ms（0.1–0.3）**。**3 次并发**（Promise.all 形态）中位 0.2 ms、最大 1.2 ms；**3 次串行**中位 0.5–0.6 ms、最大 1.2 ms。localforage 1.10.0 路径：并发 0.2 ms（0.1–0.3），串行 0.5 ms（0.3–1.0）。
2. **只测了 IDB 往返**（`performance.now()` 差值，从 `transaction()` 创建到 `req.onsuccess`），未含归一/组装。
3. **3 个 key 改内存缓存的预计节省：0.2–0.6 ms / 轮**（实测并发 0.2 × 1，串行上限 0.6），**≈ 125 ms 底座的 0.2%–0.5%**。缓存对小表的收益可忽略；小表缓存仍可做（代码简洁/一致性），但**不要指望它解决 125 ms**。

## 4. 修正与推论

- **001c「3 个无缓存 forage.getItem 是 125 ms 底座真身」被证伪**。空闲态 IDB 事务往返比经验值低两个数量级，本机 Chromium 148 单事务 ≈0.1–0.2 ms，而非 ~40 ms。
- 推论：**125 ms 低峰（12 次稳定 124–147 ms）不是 IDB 成本，也不是 car_list 反序列化（整库 5.8 ms）、不是 reduce（1.3 ms）**。它们都已被本机实数排除在 `:13637` Promise.all 之外。
- 剩余候选（**均未验**，按可能性）：① `:13637` Promise.all 中某个 getter 的非 IDB 分支——`getSetting()` miss 分支（:2394–2423）会连续 3 次 `forage.getItem` + 可能 `setItem`，且**每轮 `copyObj(cacheSettingObj)`（:2433）**，若 setting 体积远大于估计（含大数组如 `foldCategoryCollapsed` / `trustedLocalOrigins`）则 JSON 往返可达几十 ms；② `getBlacklistCarList()` 首次 deepFreeze 的 `setTimeout(…,0)`（:2197）不在 await 路径；③ **计时起点之前的同步段**——`:13634–13636` 之前的 `doFilter()` 框架 `:13594–13632`，或 `_jvRd0 = jvProfArm()` 到 Promise.all 真正发出之间有同步长任务（如 `jvProfDevOn()` 触发的操作）；④ TM 沙箱内 `performance.now()` 精度/钳制（TM 的 `@grant` 环境可能包了 `performance`）。
- **headless 与真机的差异（如实标注）**：headless 空 profile、无扩展、主线程空闲；真机 javdb 列表页有 TM + 脚本 + 重 DOM。主线程繁忙可把回调排队放大到 961 ms（高峰），但**放大无法解释低峰 12 次稳定在 124–147**——稳定的底座更像固定成本而非排队。

## 5. 一刀切证伪的下一个打点（供队长裁定是否施工）

在 `:13637` 把 6 个 getter 各自包 `.then(v => { jvProfAdd("read." + name, jvProfSpan(_t0)); return v; })`，并在 `:13636` 之前再加一个 `jvProfArm()` 起点（覆盖 `:13594–13632` 框架段）。若 6 项之和 ≈ 2 ms 而「读取数据」仍报 125 ms，则底座在 **Promise.all 发出之前**或 **计时口径**；若某一项（最可能是 `getSetting`）独占 100+ ms，则坐实该项。

## 6. 清理凭据（原样）

- 第一次运行（about:blank 源，IDB 被拒 SecurityError）：`proc.kill()` 只杀根进程，9 个子进程残留占 9333 → 按 cmdline 筛 `*jv-d7-*` 全部 Stop-Process -Force，profile 删除；复核 `JVD7_PROCS_LEFT=0 / JVD7_DIRS_LEFT=0 / PORT9333_LISTENERS=0`。**教训已修入启动器**（finally 内补子进程 sweep）。
- 第二、三次运行（http 源）：`chrome killed (pid=33520)` / `chrome killed (pid=47272)`，`swept child pids: 42888,29064,42532,36404,39716,27808,6192,38176,45212,42420` / `swept child pids: 42896,41176,47684,37060,47400,39732,12380,41144,35836`，`PROFILE REMOVED=true`。
- `_chrome_guard.ps1 -Status` 收尾原样：
  ```
  chrome ROOT procs   = 1
    of which LEAKED (headless + TEMP profile) = 0
  temp profile dirs   = 1
  LISTEN on test ports = []
    46596                    D:\SOFT\chrome  12-05 13:10:44
  ```
  `temp profile dirs = 1` 为开工前既有、非本次产生（开工前 Status 同值）；用户 Chrome 46596 未动。**0 实例残留，未跑 -Sweep（无需，且 -Sweep 会杀非我起进程）。**

## 7. 未验项

1. 真机（用户 Chrome + TM + javdb 页面）空闲态 IDB 往返未实测；headless 数字不能直接外推真机，但 0.2 ms vs 125 ms 相差 600 倍，排队解释不了低峰稳定性。
2. 125 ms 底座的真正来源未定位（§4 四个候选均未验）。
3. `getSetting()` 的 `cacheSettingObj` 真机体积未量化（只知几十个键，未读真值）。
4. TM 沙箱内 `performance.now()` 的精度/钳制行为未验。
