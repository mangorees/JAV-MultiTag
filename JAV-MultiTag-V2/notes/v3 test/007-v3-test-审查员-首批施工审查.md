# 007 · v3 test · 首批施工审查

> **版本号**：V3.0.0-test01
> **身份**：原文取证员（v3-参考吸收评估组 成员）**代审** —— 原审查员 provider（raccoon）平台限流 `[200109] RATE_LIMIT 账号临时限制`，数小时内不可恢复，属基础设施故障，队长改派代审。
> **模型**：Tencent Hunyuan Hy
> **日期**：2026-12-05
> **任务**：t7（attempt 2）— 首批施工审查（队长改派）
> **独立性声明**：本件作者产出的 `002` 不在本次审查范围（不审自己）；仅审 `006` 施工产物、门证据、以及 `003`/`003b`/`004` 判定是否被忠实执行。
> **未改代码**：本轮全部为只读核对（read / grep / `git diff --no-index` / 门复跑）+ 文档落盘，`test/src/`、`state/`、`docs/` 均未修改。

---

## 0. Verdict

**pass** —— 无阻塞项。代码改动与 003/003b 判定一致、门全过、SHA 可复现；附 **2 条 low 级文档准确性 finding**（F-1 行数度量、F-2 风险4 措辞与实测状态），不要求返工代码。

一句结论：三批 A/B/C 改动（prof 计时口径拆分、日志按 type 分桶、prof 池补 visibilitychange）在只读层面均可复现且未破坏基线，9 条门汇总与队长期望逐字吻合；唯一需要修的是 006 文档里的两个数字/措辞精度问题，不影响 `3.0.0-test.2` 副本本身。

---

## 1. 审查范围与方法

| 项 | 对象 | 基准 |
|---|---|---|
| 源码 | `JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（`@version 3.0.0-test.2`，20975 行 / 实测 `Get-Content` 行数 20766，差为末行无换行符口径） | `JAV-MultiTag-V2/test/tests/_src_v2917_baseline.js` |
| 改动清单 | 006 §2（A/B/C 三批，19 hunk） | 003 / 003b / 004 判定 |
| 门证据 | `pwsh -NoProfile -File tests\run_gates.ps1 -Out tests\_gates_review.log` | 006 §3.2 与队长期望 |
| 风险 | 006 §4 五条 | 源码逐行回查 |

方法：`read` 逐段读改动行、`grep` 定位唯一调用方/双监听器、`git diff --no-index` 复核 hunk 与行数、`Get-FileHash` 独立复算 SHA、门脚本原样复跑。**未启动浏览器/服务/注入器**（0 实例）。

---

## 2. 门证据复核（原始输出）

命令：`pwsh -NoProfile -File tests\run_gates.ps1 -Out tests\_gates_review.log`
工作目录：`D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test`
进程退出码：`0`。日志：`JAV-MultiTag-V2/test/tests/_gates_review.log`。

汇总行**原样**：

```
TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1
SHA_BEFORE=33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79
SHA_AFTER =33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79
SHA_SAME  =True
LOG=tests\_gates_review.log
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```

关键逐门行（原样）：

```
verify_dead_code.js | exit=0 | PASS=70 | FAIL=0 | WARN=2 | 1062ms | TIMEOUT=no | OK
verify_doc_hygiene.js | exit=1 | PASS=0 | FAIL=0 | WARN=0 | 141ms | TIMEOUT=no | FAIL | UNPARSED
```

复核结论：
- `gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1` —— **与队长期望逐字一致**。
- 唯一 `exit!=0` 是 `verify_doc_hygiene.js | exit=1 | UNPARSED`，为**基线既有缺陷**（检查文档卫生，与代码无关），非本批引入；与 006 §3.1 描述一致。
- `WARN=2` 来自 `verify_dead_code.js`，与 006 一致。
- SHA 独立复算（不依赖门脚本）：
  - `SRC_SHA=33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79`
  - `BASE_SHA=656FC792CFBF5E6702FDDF233EF24520458C7E5F6927CA2B4DFEEBCB1538829B`
  - 两者与 006 §3.1/§3.2 完全一致，说明我审查时源码未被再改动。

---

## 3. 源码 diff 复核（19 hunk 逐处回查）

`git diff --no-index -U0 --numstat tests/_src_v2917_baseline.js src/JAV-MultiTag-V2.user.js` → **HUNKS=19**，与 006 声称的 hunk 数吻合。逐处回查（行号为改动后 `src` 文件）：

**A 批 — prof 计时口径拆分（计算正确性）**
- `:4` `@version 3.0.0-test.2`；`:204` `jvProfVersion()` 返回 `"3.0.0-test.2"` —— 两处一致。
- `:119` doFilter 统计加 `framework: 0`；`:121-126` 新增 `read` 七槽（carList/filterKeyword/blacklist/blacklistCarList/setting/codeRules/dispatch/count）；`:216-218` 导出文本加「框架段」「取数拆分」两行。
- `:13699` / `:13717` `_jvDf0`→`doFilter.total` 总段；`:13704-13708` framework 段仅包 `$(selector).toArray()`；`:13725` `_jvRd0` 起点；`:13733-13738` `_jvRdTag` 六路包装；`:13739-13746` `read.dispatch` 与新 `_jvReadDone` 独立 IIFE。
- **时序核验**：`_jvReadDone` 改为在 `Promise.all` resolve 后用独立 IIFE 取起点（`:13745 return jvProfArm()`），消除了旧写法「reduce 起点与读取终点共用同一次 arm 求值」导致的虚高，逻辑正确；`reduceSets` 改从 `_jvReadDone` 起算（`:13758`），口径自洽。

**B 批 — 日志按 type 分桶（容量挤出修复）**
- `:8964-8971` `addLog` 改调 `_trimTypeCap(this.logs, logEntry.type, __cap)`；`:8977-8990` 渲染队列按 type 封顶；`:8994-9015` `_trimTypeCap` 实现（正向计数→反向重建→`arr.length=0`+重填→累加 `dropped`）；`:9028-9042` `_flushRender` 分桶裁剪；`:9047-9072` `_syncDomCap` 逐 type 删最旧；`:9084` 丢弃提示改「每种类型上限 N 条」。
- **算法核验**：`_trimTypeCap` 反向遍历保留每 type 最新 `cap` 条、`reverse()` 恢复原序，O(n) 且保持顺序，正确；`_syncDomCap` 按 `el.dataset.type` 计数、从前往后删（最旧先删），与数组口径对齐，正确。

**C 批 — prof 池补 visibilitychange（D-1 同类修复）**
- `:631-648` 保留 `pagehide`/`beforeunload`（`:640-642`），新增独立 `visibilitychange`（`:645-647`），仅 `document.visibilityState === "hidden"` 时 `jvProfFlush(true)`。
- **未复用** `jvOnVisibilityChange`（`:6852-6865`），符合 003b 第1项要求；`jvProfFlush(true)` 内部 `:510 if (!jvProfPending.length) return 0;` 实现空 early-return，等效满足 003b「建议 pending 空早退」。

**唯一调用方核验**：`grep _trimTypeCap` 全库仅 2 命中（`:8971` 调用、`:8997` 定义），无外部持引用者 → 006 风险1「引用语义安全」成立。

**行数度量偏差（见 F-1）**：006 §3.4 声称 `+107 / -17`，`git diff --no-index --numstat` 实测 **`+127 / -18`**；`-w`、`--ignore-blank-lines`、`-U0` 各口径均得 127/18，无法复现 107/17。hunk 数（19）一致。

---

## 4. 006 §4 五条已知风险逐条判断

| # | 006 原文风险 | 判断 | 依据 |
|---|---|---|---|
| 1 | `_trimTypeCap` 改写入参数组，当前唯一调用方 `this.logs` 引用安全 | **成立** | `grep` 全库 2 命中；`:8971` 唯一调用传 `this.logs`；`arr.length=0`+重填保持同一对象引用 |
| 2 | `_jvRdTag` 六路 `.then` 生产模式常驻，是本批唯一净开销 | **成立** | `:13733-13738` 包装常驻；生产模式 `jvProfDevOn()=false`（`:141-143`）时 `jvProfAdd` 首行 return（`:360`）、`jvProfSpan` 返回 0（`:600`），但 6 个 `.then` 微任务 + 6 次空调用仍发生，开销真实但微小；006 已如实标注并给出修法 |
| 3 | `doFilter.framework` 只覆盖取列表+toArray，不含两段 await | **成立** | `:13704-13708` 注释与代码一致；`matchMovieList`（`:13712`）与 `logImageHeightsByRow`（`:13713`）在 framework span 结束（`:13708`）之后 |
| 4 | 两个 visibilitychange 监听器同一次隐藏各跑一次；prof 无 pending 立即返回，开销可忽略（未实测） | **需实测**（结论基本成立，机制描述需澄清，见 F-2） | `jvOnVisibilityChange`（`:6852`）在 `:6853 if (document.hidden) return;`，隐藏时立即返回；新增 prof 监听（`:645-647`）仅 hidden 时刷。两者实际**错峰互补**，非「隐藏时各做一次实质工作」；`jvProfFlush` 空早退（`:510`）成立；「开销可忽略」006 自标未实测 |
| 5 | `jvProfVersion()` 兜底常量已改，升版需同步 | **成立** | `:204 return "3.0.0-test.2";` 与 `:4 @version` 一致，是真实维护提醒 |

---

## 5. 003 / 003b / 004 判定忠实度核对（仅核是否被 006 忠实执行）

| 判定 | 内容 | 006 执行情况 | 忠实度 |
|---|---|---|---|
| 2.1（003b 第1项） | prof 池补独立 `visibilitychange`→`jvProfFlush(true)`，不复用 `jvOnVisibilityChange`，建议 pending 空早退 | C 批 `:645-647` 实现，未复用；空早退由 `jvProfFlush:510` 等效实现 | **忠实执行** ✓ |
| 2.7（003b 第3项） | 吸收原生 `PerformanceObserver`（dev 开关下 longtask 旁路观察器） | 006 §5 明确「本批未做」 | **未做——按队长口径属正常未做，不算偏差** ✓ |
| 2.8（003） | 真因是容量挤出，改按 type 分桶限额 | B 批正是按 type 分桶（`:8964` 起） | **忠实执行** ✓ |
| 2.3 / 2.4 / 2.5 / 2.6（004 及 003b 排除项） | 放弃或待证伪，不入施工 | 006 本批未施工这些项 | **一致，无越界施工** ✓ |

无「判定要改但施工做了别的」或「施工引入被判放弃项」的偏差。

---

## 6. Findings（按严重度排序）

### F-1 [low] 006 §3.4 diff 行数度量不可复现
- **问题**：006 第 89 行写「19 个 hunk，+107 / -17 行」；实测 `git diff --no-index --numstat`（及 `-w` / `--ignore-blank-lines` / `-U0` 各口径）均为 **`+127 / -18`**。hunk 数 19 一致，行数差 +20/−1。
- **影响**：不影响代码正确性或门结论，但使审查引用的「改动规模」证据不可复现，削弱落盘可信度。
- **必须修法**：把 006 §3.4 改为实测值 `+127 / -18`；若作者原意是「排除纯注释行的有效代码增删」，须在文档注明显式统计口径并给出可复现命令，不能只写数字。

### F-2 [low] 006 §4 风险4 机制描述不精确 + 开销结论未实测
- **问题**：006 第 103 行「同一次隐藏会各跑一次」隐含「重复开销」担忧，但 `jvOnVisibilityChange`（`:6853 if (document.hidden) return;`）在隐藏时立即返回、新增 prof 监听（`:645-647`）仅在 hidden 时刷，两者实际**错峰互补**（隐藏仅 prof 刷、可见仅 sync 补跑），隐藏场景不存在重复实质工作。末尾「开销可忽略」006 自标「未实测」。
- **影响**：不影响正确性；但风险清单的机制描述会误导后续审查方向。
- **必须修法**：把「同一次隐藏会各跑一次」改为「两个独立监听器错峰：隐藏时仅 prof 刷、可见时仅 sync 补跑」；并按队长三态要求将开销结论标为「需实测（静态推断可忽略）」，待真机确认。

---

## 7. 外部进程与清理

本轮为源码只读核对（read / grep / `git diff` / `Get-FileHash`）+ 门脚本复跑（有 `try/finally` 与 `GUARD_RESULT=CLEAN` 凭据）+ 文档落盘；未启动浏览器/本地服务/注入器，无临时 profile。**0 个自起外部实例、无需 Sweep。**

```
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```
