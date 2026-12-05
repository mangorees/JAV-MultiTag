# 008 · 新打点（read.* 六路 + dispatch + framework）真机数值预测

- 版本：**V3.0.0-test03**
- 身份：存储验证员（v3-参考吸收评估组）
- 模型：DeepSeek Harness（当前路由）
- 时间：2026-12-05 14:14–14:25 (+08:00)
- 性质：**纯静态推理 + 既有实测数据外推**（0 浏览器进程；未改任何代码）
- 依据：副本 `test/src/JAV-MultiTag-V2.user.js` @3.0.0-test.2（行号均指该副本）；005 报告本机 headless 实测；真机日志 `C:\Users\lenovo\Desktop\JAV-MultiTag-耗时-20261205-125317.txt`
- 标注约定：**【实测】**= 005 本机实数；**【推理】**= 静态分析结论；**【预测】**= 待真机日志证伪的区间

---

## 0. 一句话结论

**7 个数里最大的几乎必然是 `read.dispatch`（≈ 整个「读取数据」124–147ms 低峰），六路之和远小于它；六路中最大的应是 `read.setting`（含每轮一次 `copyObj` 整对象 JSON 往返），而不是 `read.carList`。** 也就是说新打点大概率证明：**125ms 既不是「哪一路慢」，也不是「等 IDB 回调」，而是 `await Promise.all` 这一个 await 点上的调度/微任务排队——底座在「dispatch 减去六路最大值」这个差值里。

## 1. 七个数的预测表

| 打点 | 每轮是否必然发生 | 机制 | 预测区间（真机，每轮） | 依据 |
|---|---|---|---|---|
| `read.dispatch` | 是 | `:13744` `jvProfSpan(_jvRd0)` 在 Promise.all resolve 后的 IIFE 内记录 = 整个「读取数据」区间 | **低峰 ≈125–150ms；高峰 ≈160–960ms**（与旧 `doFilter-读取数据` 同分布） | 【推理】与 `filterMovieList.readData` 同起点同终点（§2.1） |
| `read.carList` | 是 | `:13739` `getCarListRO()` → 连轮第 2 轮起 `:1776` 命中同步返回；首轮 miss 整库读 | **命中轮 ≈0.0x ms；首轮 miss ≈6–15ms**（主线程忙时可放大到几十 ms，**不会稳定 >50ms**） | 【实测】2.74MB/1575 条单键 get 5.8ms（3.7–12.6）；【推理】t8 的 headless 主线程空闲 |
| `read.keyword` | 是 | `:2364` 无缓存 `forage.getItem` | **≈0.1–0.3ms** | 【实测】小表并发 0.2ms（0.1–0.3） |
| `read.blacklist` | 是 | `:2154` 无缓存 `forage.getItem` | **≈0.1–0.3ms** | 同上 |
| `read.bcl` | 是（命中） | `:2195` 返回已冻结缓存；首次 miss 后 `setTimeout(deepFreeze,0)` | **≈0.0x ms**（首轮 ≈0.1–0.3ms） | 【推理】`:3897` 顶层 `isFrozen` 短路 O(1) |
| `read.setting` | 是 | `:2406` 命中分支同步 `jvReadMirrorSetting()`（`GM_getValue`）；`:2452` 每轮 `copyObj(cacheSettingObj)` JSON 往返 | **≈0.1–1ms**（命中）；**若 `__needRefresh` 被打回 true：≈3–8ms + 可能 3 次写** | 【推理】见 §2.4；【实测】小键事务 0.1–0.2ms ×3 读 |
| `read.codeRules` | 是 | `:2367` 无缓存 `forage.getItem` | **≈0.1–0.3ms** | 【实测】同 keyword |
| `doFilter.framework` | 是（每轮） | `:13707` `$(itemSelector).toArray()` 同步 querySelectorAll + jQuery 包装 | **≈0.3–3ms**（javdb 40 卡；上限含 jQuery Sizzle 对 `.bg-card:not(.card-rebuilt)` 的过滤） | 【推理】见 §2.3 |

**六路之和预测**：命中轮 **≈0.5–2ms**；首轮（carList miss + setting 可能 refresh）**≈8–20ms**。**dispatch − 六路最大值 ≈ 110–145ms** ← 这就是 125ms 底座的所在。

## 2. 队长五问的回答

### 2.1 `read.dispatch` 与 `filterMovieList.readData` 「必须几乎相等」——**成立，但有 2 个可量化的系统性偏差，且方向都是 dispatch ≤ readData**

【推理】两者起点相同（同一个 `_jvRd0`，`:13725`）。终点：`dispatch` 在 `:13744` IIFE 内记录，`readData` 在 `:13758` 记录。中间只夹着：`utils.time("读取数据耗时")`（`:13746`，一次 Map set/get，微秒）+ `carList.reduce` 1575 次回调（【实测】1.3ms）+ 6 个 `jvCarCodeKey`×1575 次（已知 0.2ms 级）。所以：

- **`readData − dispatch` 恒等于 reduce 段 ≈ 1.3–2ms**（可忽略，但**恒正**）。
- 若日志里 `readData − dispatch` **>5ms** → reduce 段异常（GC 或 car_list 条数远超 1575），**不是打点改坏**。
- 若 **dispatch > readData + 0.5ms** → 才是 IIFE / `.then` 链引入了额外延迟（比如 `.then` 的微任务在 Promise.all 之后才跑），**这才是改坏的信号**。

**但 `.then` 链有一个真实的语义偏差需要队长知道**：`:13739` 的 `_jvRdTag` 把六路各包一层 `.then`，于是 Promise.all 等的是「`.then` 之后的新 promise」。`.then` 回调里记的 `read.<name>` 是**该路自己的 resolve 时刻**，而 Promise.all 的 resolve 还要再等一轮微任务（`.then` 返回的 promise 被 resolve → Promise.all 的内部 `.then` 触发 → await 恢复 → IIFE 跑 `:13744`）。这段「微任务链尾」在空闲主线程上 <0.1ms，**不是 125ms 的来源**，但解释了为什么 `dispatch` 会**略大于**六路最大值（差 ≈0.05–0.5ms，不是几十 ms）。

**结论：「必须相等」成立；真机日志里 dispatch 应与旧 `doFilter-读取数据` 同分布（124–147 低峰），且 ≥ 六路最大值 + 0.05ms。**

### 2.2 `read.carList` 会不会远大于 5.8ms？——**命中轮不会；首轮 miss 轮可被放大到 15–40ms，但放大的是「等回调」那一段**

【实测】t8：2.74MB 单键 get 端到端 5.8ms，其中同步建事务 0.1ms、**等回调 4.0ms**（含 structured clone 反序列化）。
【推理】真机与 headless 的差异只有两个放大器：
1. **主线程争用**：IDB `onsuccess` 回调是普通任务，排在列表页 DOM/其它脚本任务之后。javdb 列表页在 doFilter 启动时同时有 TM 注入、图片懒加载、`10376` 观察器回调；回调被推后 → `read.carList` 可到 **15–40ms**。
2. **真机 car_list 条数**：leveldb 取证 1575 条 ≈2.09MB（ldb399），略小于 t8 的 2.74MB 构造值 → 反序列化本身 **≤5.8ms**。

**可证伪点**：若真机 `read.carList` **稳定 >50ms**（且 `read.count` 显示是命中轮），则我的「命中轮 ≈0」推论错——意味着 `cacheCarList` 被某个跨标签 ping 清掉了（`:6867` GM 监听 / `:8370` BroadcastChannel），每轮都在重新读整库。

### 2.3 `doFilter.framework`（`$(itemSelector).toArray()`，javdb 40 卡）——**≈0.3–3ms**

【推理】javdb `itemSelector` 是适配器 `:817` 附近的 `.col-style` 或同类 class 选择器（Site adapter 按 hostname 命中）。`$(sel)` = `document.querySelectorAll`（class 选择器走 Blink 的 `ClassNodeList` 哈希/位图索引，40 个命中 + 页面总节点数 ~2–5k 时 **≈0.05–0.3ms**）+ jQuery 对每个命中元素包 `$()` 对象（40 × 几微秒 = **≈0.1–0.3ms**）+ `.toArray()`（`slice.call`，微秒）。**合理区间 0.3–3ms；>5ms 即异常**（说明选择器不是纯 class，含 `:not()`/`:has()` 退化到逐元素匹配——javdb 若用 `:not(.card-rebuilt)` 形态，Blink 仍走快速路径，但 jQuery 对 `:not()` 可能触发 Sizzle 慢路径，最多到 3ms）。
**与 125ms 无关**：framework 完全同步、无 await，不可能产生 100ms+ 等待，除非主线程本身在 framework 段被长任务打断（此时其它项也会同步放大）。

### 2.4 `read.setting` 什么时候从 ≈0 变成几十 ms？——**`__needRefresh` 被打回 true 的 4 个条件**

【推理】`:2406–2411`：`__needRefresh = !cacheSettingObj`，否则探 `jvReadMirrorSetting()`：若 GM 镜像的 `(ts, inst)` 版本元组**严格更新**（`:1633 jvSettingVerNewer`）才 refresh。打回 true 的条件：
1. **页面首次加载**：`cacheSettingObj` 为空 → 必 refresh（**每页一次，必然**）。
2. **`:2636` 清空数据 / `:2808`、`:3190`、`:8359` 设置保存或镜像采纳后主动置 null**：设置面板保存 → 下一轮 doFilter refresh。
3. **`:8396` 收到 `clean_cacheSettingObj` 广播**（他标签写设置后 `window.refresh()`）→ 置 null → 下一轮 refresh。
4. **GM 镜像版本元组严格更新**（他站/他标签写了 `jv_sync_setting` 且 ts/inst 更新）：**每个标签每页只发生一次**，因为 refresh 后 `:2442` 把 `_settingVer` 推进到镜像版本，下一次探测就不再更新。

refresh 分支的代价（`:2413–2438`）：3 次小键 `forage.getItem`（setting / ts / ver）+ 条件性的 **3 次串行 `forage.setItem`**（若镜像更新，`:2436–2438`）。【实测】读 ≈0.2ms×3 ≈0.6ms；写未实测，按 Chromium IDB 写事务经验 ≈1–3ms/次 × 3 串行 ≈ **3–9ms**。**所以 `read.setting` 的上限 ≈10ms，到不了几十 ms**——除非真机 setting 对象体积远大于估计，使 `copyObj`（`:2452`，JSON.stringify+parse）达到几十 ms：那要求 setting 序列化后 **≥1–2MB**（JSON 往返吞吐 ≈50–100MB/s）。真机 `jv_sync_setting` 的 GM 值我在 leveldb 取证里见过上下文（`sortMethod|default|…|foldCategoryCollapsed|trustedLocalOrigins|…`），是几十个扁平键，**不像 MB 级**；但**未读真值体积，标未验**。

**可证伪点**：若真机 `read.setting` 稳定 **>10ms 且 `read.count` 连轮不降** → 是 `copyObj` 体积问题（需量 `JSON.stringify(cacheSettingObj).length`）；若只在首轮大、后续轮 ≈0 → 是 refresh 分支的正常一次性代价。

### 2.5 剩余未解释的 125ms 最可能落在哪一项？——**落在 `dispatch` 与六路最大值之差里，即「await Promise.all 恢复点被推迟」，而不是任何单路**

排除法（全部有本机实数或行号依据）：IDB 事务 0.2ms 级、car_list 整库 5.8ms、reduce 1.3ms、framework 同步 <3ms、setting 命中 <1ms——**六路之和 ≈2ms，而 dispatch ≈125ms，差值 ≈123ms 是空的**。这个空档只能是下列之一（按可能性排序）：

1. **【最可能】主线程在「Promise.all 已 resolve → await 恢复 → `:13744` 执行」之间被一个 ~100ms 的长任务占住。** `await` 恢复是微任务，本不该被排到任务后面——**除非 Promise.all 的 resolve 发生在某个长任务的中间**：六路里最后一路（首轮是 carList 的 IDB 回调，命中轮是 setting 的同步返回后第一个微任务）若在一个长任务内部 resolve，那微任务会在该任务结束后立刻跑，不会被排到后面。**所以更精确地说：是「最后一路的 `.then` 回调本身被推迟」**——命中轮六路里没有一路需要任务队列（全是同步返回 + 微任务），dispatch 理应 <1ms。**若真机命中轮 dispatch 仍是 125ms，那 `:13725` 到 `:13739` 之间存在一个我尚未定位的同步阻塞（最可疑：`jvProfArm()` 之外的 `utils.time()` 或 `getCarListRO()` 入口处的某个同步 getter），或者 TM 沙箱的 `performance.now()` 被钳制/改写。**
2. **TM 沙箱 `performance.now()` 口径**：TM 的 `@grant` 环境可能包装 `performance`；若 `jvProfArm()` 在 `:13725` 取的 t0 实际来自被改写的时钟，而 `jvProfSpan` 用的是另一个引用，差值会系统性偏大。**可证伪：命中轮 dispatch ≈125 而六路全部 ≈0 且 framework ≈0 → 几乎必是这种情况或 §2.5-1 的同步阻塞。**
3. **GC**：2MB car_list 命中缓存不分配，但 `reduce` 1575 次 + 6 Set 创建 ≈1.3ms 的分配压力不至于 GC 100ms；排除。

**给队长的直接判断**：新打点跑出真机日志后，若 `dispatch` ≈125 而 `carList/keyword/blacklist/bcl/setting/codeRules` 六个都 <5ms，**125ms 就在「dispatch 空档」里，下一步要拆的不是取数，而是 `:13725`→`:13739` 之间的同步代码和 `performance.now` 口径**——这正是 006 §4-3 预留的「若 framework 段仍解释不了，下一步需拆两段 await」之外的第三条路。

## 3. 可证伪预测汇总（供真机日志对照）

| # | 预测 | 证伪条件 |
|---|---|---|
| P1 | dispatch 分布 = 旧 `doFilter-读取数据`（低峰 124–147，高峰 160–960） | 任何一轮 dispatch 比旧口径低 >10% |
| P2 | `readData − dispatch` 恒正且 ≈1.3–2ms（reduce 段） | 差值 >5ms 或 dispatch > readData |
| P3 | 命中轮六路之和 ≈0.5–2ms；首轮 ≈8–20ms | 命中轮任一路 >5ms |
| P4 | 命中轮 `read.carList` ≈0.0x ms | 稳定 >5ms → 缓存被 ping 清掉 |
| P5 | `read.setting` 首轮 ≈3–10ms（refresh + 3 写），后续 ≈0.1–1ms | 连轮 >10ms → setting 体积问题 |
| P6 | `doFilter.framework` ≈0.3–3ms | >5ms |
| P7 | **dispatch − max(六路) ≈ 110–145ms**（命中轮） | 差值 <10ms → 底座在某一路里（按 P3–P5 定位） |

## 4. 未验项

1. 全部 7 个数的真机值（本文件只有预测，无真机新日志）。
2. 真机 `cacheSettingObj` 序列化体积（只见过 leveldb 上下文，未读真值）。
3. TM 沙箱内 `performance.now()` 是否被包装/钳制（未读 TM page.js 对 `performance` 的处理）。
4. IDB 写事务（setItem）单次耗时未实测（P5 的写代价按经验 1–3ms/次）。
5. javdb 适配器的实际 `itemSelector` 字面（`:817` 附近按 hostname 命中，未逐条核对哪一条是 javdb）。
