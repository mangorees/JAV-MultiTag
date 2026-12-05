# 006 · 首批批量施工落盘（计时口径 / 日志分桶 / prof 池补刷）

- 编号：006
- 文档版本：V3.0.0-test03
- 身份：队长（lead，DeepSeek Harness 根会话）
- 日期：2026-12-05
- 施工对象：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（副本，非主干）
- 是否已实机安装：**未验**（未在 Tampermonkey 实机安装，按 AGENTS.md §5 一律标未验）

---

## 1. 本批做了什么（一个批次、一次改、一次跑门）

按用户令「批量修、批量审、批量测、批量改，严禁改一处审一次」（m00478），本批把三组改动一次性写入副本，再一次性跑 43 道门。

| 批次 | 内容 | 目的 |
|---|---|---|
| A | 计时口径拆分（`read.*` 六路 + `dispatch` + `doFilter.framework`，并把 `_jvReadDone` 从声明链里拎出） | 把真机 125ms 稳定下界拆成「哪一路慢」与「等调度等了多久」，同时修正「建集虚高」的机械来源 |
| B | 日志由「单一 FIFO 总量 500」改为「按 type 分桶限额」 | 修 D-4：debug 洪峰把用户关心的 base/error 日志挤掉（源码并无全局时间节流，丢弃来自容量挤出） |
| C | prof 池在 `visibilitychange`（转 hidden）时补刷一次 | 修 D-1 同类根因：javbus 标签切走不关页时 pending 滞留，javdb 导出读不到 |

---

## 2. 逐处改动清单（行号为**改动后**）

### A 批 · 计时口径

1. `:119` `doFilter: { total: 0, rounds: 0 }` → 追加 `framework: 0`
2. `:121-126` 新增统计槽 `read: { carList, filterKeyword, blacklist, blacklistCarList, setting, codeRules, dispatch, count }`
3. `:204` `jvProfVersion()` 兜底常量 `"2.9.17"` → `"3.0.0-test.2"`
4. `:216-218` `jvProfSegText()` 的 `doFilter:` 行追加 `框架段=`，并新增一行 `取数拆分(N轮): dispatch=… carList=… …`（标注「各为累计，含同轮并发重叠，不可相加」）
5. `:13685-13687` doFilter 轮内新增 `_jvFw0 = jvProfArm()` 与 `jvProfAdd("doFilter.framework", …)`，覆盖「取列表选择器 + toArray」这段同步开销
6. `:13707-13727` `filterMovieList`：
   - 新增 `_jvRdTag(name, pr)` 包装器，给六路 promise 各包一层 `.then` 记 `read.<name>`（只包一层，不改返回语义、不改 await 时序）
   - `_jvReadDone` 由「与 `await Promise.all(...)` 同一逗号声明链」改为独立 IIFE：执行时先记 `read.dispatch` / `read.count`，再 `return jvProfArm()` 作为 reduce 的真正起点

**为什么 A 是「修口径」而不是「优化」**：005 实测（headless Chromium 148，n=20）显示小键 readonly 事务端到端 0.2–0.6ms、car_list 1575 条 / 2,741,668B 单键 get 5.8ms、6 Set reduce 1.3ms —— 三项相加仍到不了真机稳定 124–147ms 的下界。旧口径把 `_jvReadDone = jvProfArm()` 写在 `await Promise.all(...)` 的同一条逗号声明序列里，reduce 的计时区间会把声明链上的微任务/GC 一并吃掉，这就是「建集 201–559ms」虚高的机械来源（Node 实测 2069 条冷 1.767ms / 热 0.2ms，见 003c）。不先修口径，后续任何优化都无法验证收益。

### B 批 · 日志分桶

7. `:8964-8974` `addLog` 里 `while (this.logs.length > __cap) { this.logs.shift(); this.dropped++; }` → `this._trimTypeCap(this.logs, logEntry.type, __cap)`
8. `:8981-8998` 新增 `_trimTypeCap(arr, type, cap)`：一次反向遍历就地重建（O(n)，不逐个 splice），只保留该 type 最新 cap 条，返回丢弃条数并累加 `this.dropped`
9. `:8999-9012` `addLog` 的渲染队列封顶由 `slice(length - __cap)` 改为按 type 分桶重建（每 type 保留最新 `cap*2` 条）
10. `:9015-9029` `_flushRender` 的 `batch.slice(batch.length - cap)` → 按 type 分桶裁剪，与 `this.logs` 口径一致
11. `:9036-9056` `_syncDomCap` 由「DOM 总节点数 ≤ cap」改为「逐 type 计数、各自 ≤ cap」，从最旧节点开始删
12. `:9065` 丢弃提示文案 `已丢弃最旧 N 条（上限 M 条）` → `已丢弃最旧 N 条（每种类型上限 M 条）`（保留「已丢弃最旧」前缀，探针 `tests/_clog_flood.js:158` 的正则仍可匹配）

**D-4 的事实纠正（推翻交接单的二手结论）**：`JV_CLOG_RENDER_MS=200`（`:8743`）只是 DOM 渲染合批，入口 `log()` 是**每条独立 `setTimeout(0)`**，全库无 `lastLogTime` / 全局时间节流。真正丢用户日志的是**容量挤出**：单一 FIFO 500 条被 doFilter 洪峰顶满，用户的 base/error 被无差别 shift 掉。因此 §2.8「按事件类型节流」对本案是**伪需求**（本就没有全局节流），真需求是「按类型分桶限额」。

### C 批 · prof 池补刷

13. `:632-645` `jvProfInstall` 的卸载钩子组：保留 `pagehide` / `beforeunload`，新增 `document.addEventListener("visibilitychange", …)`，仅在 `document.visibilityState === "hidden"` 时 `jvProfFlush(true)`

**为什么单独挂、不复用 `jvOnVisibilityChange`**：`jvOnVisibilityChange`（`:6833` 附近）是 car_list 跨标签补跑通道（`jvSyncApplyPending :6793`），挂进去会与补跑抢写队列。原文 `:623-624` 注释「刻意不挂 visibilitychange」的结论只对 car_list 补跑成立，prof 池是另一回事：javbus 标签切走不关页时 `pagehide`/`beforeunload` 都不触发，pending 只能滞留内存，而 javdb 导出 `jvProfAllRecords :553` 只读 GM 池 + 本页内存 → 记录确实丢。

---

## 3. 验证证据

### 3.1 门基线（改动前，队长亲自跑）
命令：`pwsh -NoProfile -File tests\run_gates.ps1 -Src <test/src> -Out tests\_gates_baseline_test.log`（workdir `JAV-MultiTag-V2\test`）

```
TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1
SHA_BEFORE=656FC792CFBF5E6702FDDF233EF24520458C7E5F6927CA2B4DFEEBCB1538829B
SHA_SAME  =True
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```

唯一 `exit!=0` 的是 `verify_doc_hygiene.js | exit=1 | PASS=0 | FAIL=0 | UNPARSED` —— **基线既有缺陷**（检查文档卫生，与代码无关），非本批引入。

### 3.2 门（改动后）
```
TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1
SHA_BEFORE=33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79
SHA_AFTER =33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79
SHA_SAME  =True
LOG=tests\_gates_after_test02.log
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```
与基线逐项一致：PASS 仍 1945、FAIL 仍 0、`exit!=0` 仍只有 doc_hygiene 一个。日志：`JAV-MultiTag-V2/test/tests/_gates_after_test02.log`。

### 3.3 语法
`node --check src/JAV-MultiTag-V2.user.js` → `SYNTAX_EXIT=0`

### 3.4 文件度量
`LINES=20975`（基线 20866）、`BYTES=1309830`、`VER=3.0.0-test.2`；`git diff --no-index --numstat` 对照基线快照 `tests/_src_v2917_baseline.js`：**19 个 hunk，127 插入 / 18 删除**（`--shortstat` 同口径；早先误写为 +107/−17，由 007 审查 F-1 指出后按 `--numstat` 实测更正）。

### 3.5 未验项（必须如实保留）
- **未在 Tampermonkey 实机安装**：本批全部结论属「静态 + 单测门通过」，实机行为一律未验。
- A 批的新打点只是「能拆开」，**尚未拿到真机新日志**，125ms 底座的成因仍未定论。
- B 批分桶后的面板实际观感、`_syncDomCap` 逐 type 删除的边界（同一 type 节点被 filter 隐藏时）未在浏览器里验证。

---

## 4. 已知风险 / 待审查关注点

1. `_trimTypeCap` 会**改写调用方传入的数组**（`arr.length = 0` + 重填）。当前唯一调用方是 `this.logs`，引用语义安全；若日后有外部持引用者需注意。
2. `_jvRdTag` 给六路 promise 各加一层 `.then`，理论上每个微任务多一拍。这是**开发模式常驻**的包装（`jvProfAdd` 内部先判 `jvProfDevOn()` 才继续，生产模式下等于空函数调用 + 一次 `.then` 派发）——**这是本批唯一的净开销**，若审查认为生产模式也不应留，应在 `jvProfDevOn()` 关闭时跳过包装。
3. `doFilter.framework` 只覆盖「取列表 + toArray」，**不含** `getBean("WangPan115MatchPlugin")` 与 `BusImgPlugin` 两段 await；若框架段仍解释不了 125ms，下一步需拆这两段。
4. C 批新增的 `visibilitychange` 监听与 `jvOnVisibilityChange` 是**两个独立监听器**。经 007 审查更正原措辞：两者并非「同一次隐藏各跑一次」，而是**错峰互补** —— 隐藏（hidden）时只有 prof 池那条刷写，可见（visible）时只有 `jvOnVisibilityChange` 走 car_list 补跑。prof 池侧无 pending 时 `jvProfFlush(true)` 立即返回（`:510` 早退），开销可忽略但**仍未实测**。
5. `jvProfVersion()` 兜底常量已改成 `3.0.0-test.2`，若后续升版需同步，否则导出文本的版本兜底会与 `@version` 不一致。

---

## 5. 下一步候选（本批未做）

- 拿真机新日志验证 A 批拆分（需用户安装副本 `3.0.0-test.2` 并导出耗时）。
- 若 `read.carList` / `read.dispatch` 显示大头在「等调度」，方向转向**减少每轮取数次数**（订阅式：写路径推、读路径只读内存），而非优化单次取数。
- `getSetting` miss 分支（`:2394-2423`，3 次 getItem + 最多 3 次 setItem）尚未加打点，是剩余未验候选之一。
- 参考源侧：003 判定 5 条放弃、1 条吸收（§2.7 PerformanceObserver）、2 条改造后吸收。真正服务「减少卡顿」的只有 §2.7，且它是**测量**不是提速；提速仍靠本项目自己的热点定位。
