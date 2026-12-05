# 003 · v3 test · 8 源逐条判定（吸收 / 改造后吸收 / 放弃）

> **版本号**：V3.0.0-test01
> **身份**：评估员（v3-参考吸收评估组 成员，职责：逐条判定）
> **模型**：MiniMax-M4（trae/minimax-m4）
> **日期**：2026-12-05
> **任务**：t3 — 对 2.1/2.2/2.4/2.5/2.6/2.7/2.8 逐条判定（§2.3 见 004）
> **判定基准**：用户核心诉求 = **提高运行速度、减少卡顿**。不带来可量化提速、只增复杂度者一律放弃。
> **证据来源**：002 原文取证件（t2，逐字引用）；`test/src/JAV-MultiTag-V2.user.js` 本机锚点（行号已回查）；队长真机基线（doFilter-读取数据 338–380ms / 最大 961ms；EMBY查重 137–154ms）。
> **未验声明**：所有「预期 ms 收益」为**基于现有基线的推算**，未实机复测。标 0 者为「不服务性能，收益恒为 0」。

---

## 一、判定总表

| 源 | 判定 | 目标代码行 | 预期 ms 收益 | 一句理由 |
|---|---|---|---|---|
| **2.1** L4 焦点补拉 | **改造后吸收**（正确性项，非性能） | `:625-629` | **0**（不提速；获焦多一次刷写，反增 4–8ms） | 池未挂 visibilitychange，切走不关页则 pending 滞留内存 → 导出丢 javbus 记录 |
| **2.2** UTags | **放弃** | — | **0** | 原文是完整 userscript 非库，无 `@require`；其同步走 GitHub/WebDAV，与本项目 GM 池无关 |
| **2.3** GM 跨源共享 | **放弃**（伪需求） | — | **0** | 见 004：TM 5.5.1 无隔离开关；即便存在也不产生 ms 收益 |
| **2.4** CAS 改版本号 | **放弃** | `:467-497` | **0** | **前提不成立**：`:467` 不做整池 JSON.stringify 比较，只比 `updatedAt` 标量 |
| **2.5** remote 参数 | **放弃** | `:6862` / `:6867` | **0** | `from === jvInstanceId` 已完整防回环，remote 与之等价，纯冗余 |
| **2.6** 面板 DOM 单例 | **改造后吸收**（待证伪） | `:9112` / `:9115` | **0–2**（仅重复注入场景） | 单例只省重复 DOM；本项目单页单实例，收益取决于「同页多注入」是否真实发生 |
| **2.7** PerformanceObserver | **吸收（优先）** · 但吸收**原生 API，非 timepot** | `:586` / `:589` 旁新增观察器 | **0**（自身不提速，但**定位** 961ms 热点） | 手写打点测不到 longtask 阻塞帧；全库 `PerformanceObserver` **0 命中**。**timepot 的 longtask 是空实现，不可引入** |
| **2.8** 按类型节流 | **放弃** | `:8947` / `:8975` | **0** | **前提不成立**：200ms 只是 DOM 渲染合批，入口无节流闸门 |

> **汇总**：8 源中 **1 条吸收（2.7）、2 条改造后吸收（2.1/2.6）、5 条放弃**。性能向实际可施工项仅 2.7 一条，且它是「测量」而非「提速」。

---

## 二、逐条依据

### 2.1 L4 焦点补拉 — **改造后吸收（归入正确性，非性能）**

- **原文事实**（002 逐字）：`L4 页面重新获得焦点 / 窗口切换 立即 补拉一次，保证"切过去就是新的"`；L1 `BroadcastChannel <100ms`。原文**未给** L4 的事件名（`focus` 还是 `visibilitychange`），也未提 GM 存储。
- **本项目**：`jvOnVisibilityChange` `:6833` **已存在**且服务 car_list（`jvSyncApplyPending` `:6793`）；但 `:623-624` 注释明写「**刻意不挂 visibilitychange**」，prof 池只在 `pagehide`/`beforeunload` `:627-628` 刷写 → javbus 标签**切走但未关闭**时 pending 滞留内存，javdb 导出走 `:553`（只读 GM 池+本页）读不到 → **D-1 成立**。
- **代价 / 收益**：`:625-629` 加约 3 行独立监听 → `jvProfFlush(true)`；**不复用 `jvOnVisibilityChange`**（避免与 car_list 补跑抢 `jvSerialWrite`）。风险低（刷写已有乐观锁 `:467`）。**收益 0 ms**，且获焦多一次 4–8ms 刷写，**微幅增负** → 建议监听内加「pending 为空则早退」。

### 2.2 UTags — **放弃**

- **原文事实**（002 逐字）：`Tag users, posts, videos, and links across 50+ websites`；`Cross-platform synchronization via GitHub and WebDAV`；`MIT`。002 明确：**未说明存储层 API**（GM/IndexedDB/`storage.local` 均未点名），**未说明并发冲突解决算法**（`sync framework: with conflict resolution` 只见于检索摘要）。
- **代价 / 收益**：不可施工 —— 原文是完整 userscript（GF 569761）与扩展，**不是库**，无 `@require`/对外 API；吸收只能通读重写。**收益 0**：其同步面是 GitHub/WebDAV 远端，与本项目「GM 池跨标签」本地同步**不是同一问题**；002 四条「待深挖」在官方原文**全部落空**。

### 2.4 CAS 改版本号 — **放弃（推翻汇总与队长预判的前提）**

- **原文事实**：标准 CAS 用 `JSON.stringify(currentValue) === JSON.stringify(expectedValue)` 整值比较；汇总 §2.4 称本项目「整池比较开销大」。（002 未覆盖本源，此处依汇总转述 + 本机核对。）
- **本项目（关键）**：`jvProfFlushOnce` `:467-497` **根本不做整池 JSON.stringify 比较**。写前乐观锁只比标量：`if ((+pre.updatedAt || 0) !== snapAt) continue;`（`:475`）；写后校验只核对本批 id 是否在池中（`:482-492`）。全库 `JSON.stringify` 29 处命中中与 prof 池相关的**为 0**（`:1599` `jvSettingKeyEqual` 属设置镜像，无关）。
- **代价 / 收益**：按汇总改「版本号 CAS」等于把已有 `updatedAt` 标量比较**换个写法**，改 0 行有效逻辑。**收益 0**：基线「写 4–8ms、失败 0」即**无冲突证据**，在 0 失败路径做并发改造只增回归面。

### 2.5 remote 参数防回环 — **放弃**

- **原文事实**（汇总转述）：`GM_addValueChangeListener(key, (key, oldVal, newVal, remote) => { if (remote && ...) })`，`remote` 天然区分本地/远端。
- **本项目**：`jvSyncOnRemote` `:6706` 首行 `if(!delta || delta.from === jvInstanceId) return;`（`:6707`），写入侧 `:3187`/`:6702` 均带 `from: jvInstanceId` → **回环已被 from 完整防住**；ping 侧 `:6869` 同守卫。
- **代价 / 收益**：`:6862`（delta）与 `:6867`（ping）是**两条独立链路**，改 remote 需两处同改；TM 的 `remote` 在此与 `from` 等价（本标签自己 `GM_setValue` 不触发自己的 listener），改后行为不变。**收益 0，回归面 > 0** → **D-5 建议降级/关闭**。

### 2.6 日志库双 sink + 面板 DOM 单例 — **改造后吸收（待证伪）**

- **原文事实**（002 逐字）：`the panel is a page-level singleton, keyed off its DOM id ... the first instance to need the panel builds it and every later instance adopts the node that is already there. n scripts on a page therefore produce one panel, not n stacked copies.`；`maxLines` 默认 500（滚动缓冲上限，**不等于节流**）；`BSD-0`；1.5.0。
- **本项目**：`:9112` 已有**跨 frame 实例接管**（`unsafeWindow.parent.clog && ... ? window.clog = unsafeWindow.parent.clog : new CLog`），`:9115` 为 catch 兜底。缺的是**以 DOM id 为键的面板节点级单例**。
- **代价 / 收益**：**不建议 `@require` 整库**（BSD-0 可用，但引入 `LoggingUI.create` 全套 API 与 `maxLines` 语义，与现有上限 `:8743-8747` 重叠，需重写 124 处 `clog.*` 调用点，代价与提速无关）。建议只吸收单例思路：`createContainer` `:8779` 前加 `getElementById` 复用，约 5–8 行。**收益 0–2 ms，且仅在「同一 document 多次注入」真实发生时才有值** → **未验，需实验员证伪，证伪不成立则改判放弃**。

### 2.7 PerformanceObserver — **吸收（优先）**

- **原文事实**（002 逐字）：`数据完整：对接 performance 数据，优先基于 PerformanceObserver 获取完整数据`。**限定**（002 已标）：原文**未给** `entryTypes` 清单，`longtask`/`layout-shift` 是否在观察列表**原文未写** —— 汇总「能拿到 longtask」是**转述推断，非本源原文**。另：只给 ESM `import` 与 npm，**无 `@require` 示例、无 UMD/全局构建**。
- **本项目**：全库 `PerformanceObserver` **0 命中**、无 `longtask`。现有打点全手写：`jvProfArm` `:586` / `jvProfSpan` `:589` / `jvProfRec` `:144`（`:146` dev 关闭时直接 return）。
- **代价 / 收益**：**不引入 timepot 库** —— 且理由已由 t2 补证升级为**硬理由**：timepot 的 longtask 是**空实现**（`case 'longtask': break;`，上方注释 `// @todo .../Long_Tasks_API`），全源码**无 `layout-shift`**，其 `PerformanceObserver` 仅 `observe({entryTypes:['navigation']})` 且只作一次性「加载完成」触发器（注释 `a bit faster than load event plus setTimeout`），手写打点用 `Date.now()` 而非 `performance.now()`。**⇒ timepot 测不了「卡在哪一帧」，只做导航/资源/FP/FCP 加载期 RUM，与本项目运行期热点无关。**（已独立复核 `raw.githubusercontent.com/damonpeng/timepot/master/timepot.js`，HTTP 200。）
- **吸收对象修正**：吸收的是 **`PerformanceObserver` 浏览器原生 API 本身**，不是 timepot。自写约 15–20 行 `new PerformanceObserver(...).observe({entryTypes:['longtask']})`，挂 `jvProfInstall` `:598` 内、dev 开关下，**只观测不改业务路径**，回归风险≈0。**自身 0 ms**；**真正价值是定位** —— 基线 doFilter-读取数据最大 961ms、EMBY查重 631ms，但手写打点只知「这段多久」，**测不到主线程阻塞在哪一帧、是否被 GC/布局抖动放大**。这是唯一服务「减少卡顿」的可施工项：**先测量再优化**。
- **⚠ 施工交底（最关键一句）**：若有人按汇总文档去 `@require` timepot 以求「拿到 longtask」，**必然落空**（其 longtask 为空实现，且无 UMD 构建）。

### 2.8 按事件类型分别节流 — **放弃**

- **原文事实**（汇总转述）：`use a dictionary/object to track lastLogTimes keyed by event type ... throttling applies individually to each event type`。
- **本项目（推翻前提）**：`JV_CLOG_RENDER_MS = 200`（`:8743`）**只是 DOM 渲染合批** —— `_scheduleRender` `:8961` / `_flushRender` `:8968` 攒批渲染，**不是入口节流**。入口 `log()` `:9004` 是**每条独立 `setTimeout(0)`**，无 `lastLogTimes`、无按类型闸门；全库 `lastLogTime|throttle` **0 命中**（仅注释含「节流」）。
- **真因**：硬上限 500 条 FIFO —— `addLog` `:8947` `while (this.logs.length > __cap) { this.logs.shift(); this.dropped++; }` 与 `:8975` `batch.slice(batch.length - cap)`。doFilter 高频时用户操作日志是被**容量挤出**，非被节流闸掉 → **按类型节流解决不了 D-4**。正确改法是**按 type 分桶限额**（base/error 各自 500），改 `:8946-8950` 与 `:8974-8975` 约 6 行，**已由队长转实验员，不在本表**。

---

## 三、给施工方的优先级（仅性能向）

1. **2.7 PerformanceObserver 旁路观测**（约 15–20 行，零回归风险）—— **先测**：拿到 longtask 证据再动 961ms 热点，避免重蹈「改 2% 的逐卡函数」覆辙。**用原生 `PerformanceObserver`，不要 `@require` timepot（其 longtask 为空实现）。**
2. **2.1 池 visibilitychange 刷写**（约 3 行）—— 修 **D-1** 数据丢失，**不计入提速**。
3. **2.6 面板 DOM 单例**（约 5–8 行）—— **待实验员证伪「同页多注入」是否真实发生**，否则改判放弃。

**明确不要动**：`jvProfFlushOnce` `:467`（4–8ms / 0 失败，改 CAS 收益 0）、`:6862`/`:6867`（remote 冗余）。

**缺陷册处置**：**D-1** 真缺陷（修法见 2.1）；**D-4** 登记错误（无全局节流，真因是 500 条 FIFO 容量挤占，已转实验员）；**D-5** 建议关闭（`from` 已防回环，remote 纯冗余）；**D-6** 伪需求，见 004 → 建议关闭。

---

## 四、外部进程与清理

本轮为**源码只读核对（read/grep）+ 文档落盘**：未启动浏览器、未起本地服务、未跑脚本、无临时文件。**0 实例、无需 Sweep。**

```
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```
