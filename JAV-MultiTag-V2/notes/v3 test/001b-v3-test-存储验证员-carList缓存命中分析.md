# 001b · carList 缓存命中分析（doFilter-读取数据 338–380ms 的真正来源）

- 版本：**V3.0.0-test01**
- 身份：存储验证员（v3-参考吸收评估组）
- 模型：DeepSeek Harness（当前路由）
- 日期：2026-12-05
- 性质：**静态推演 + 真机 IndexedDB 体积取证**（未起任何浏览器进程；0 实例、无需 Sweep）
- 结论类型：二值事实判定 + 依据行号

---

## 1. 结论（10 行内）

1. **`doFilter-读取数据` 的计时区间本身不清缓存**：:13594–13632 `doFilter()` 与 :13633–13637 `filterMovieList()` 全程无一行写 `cacheCarList`。连跑 3 轮（:13616–13626 do/while）时，`_loadCarListCache()`（:1774）**第 2 轮起必然命中**（:1776 `Array.isArray(cur) && cur.length > 0` 直接返回）。
2. **首轮是否命中取决于页面启动后是否发生过「他标签写入」**：清 `cacheCarList` 的全部 11 处（见 §3）可分三类——
   - 写路径 :1511 `clean_cacheCarList()` → 紧接着 :1519 `__self.cacheCarList = data` **同函数内回填**（本标签自写，不丢）；
   - 失败路径 :1948/:2013/:2045/:2123/:2148（仅 setItem 抛错时，非常态）；
   - **接收路径** :6732 / :6807 / :6870 / :8370 / :8377 —— 全是「**别的标签写了库 → 本标签广播/GM ping 收到 → 置空**」。
3. **所以「每轮都 miss」不成立；成立的是「每个 refresh 广播后第一轮 miss」**：`window.refresh()`（:8324）只广播 `type:"refresh"`，**接收端**（:8360 BroadcastChannel）在可见态**并不清缓存**（:8362–8376 走 300ms 合并 → `jvRemoteRefreshFlush` :6761 → `doFilter` :6780），只有 **`document.hidden` 分支** :8370 才置空。真正让可见标签丢缓存的是 **GM ping**（:6867–6871，跨站写入）和 **`clean_cacheCarList` 广播**（:8353–8358，:8377 接收），这两条都是「他标签真写了库」的信号——此时回库重读是**正确行为**（否则会拿旧表覆盖对方写入，:6864–6866 注释即此）。
4. **「读取数据 338–380ms / 最大 961ms」的构成**：`Promise.all`（:13637）六项里，**只有 `getCarListRO()` 可能产生大 I/O**；其余 5 项——`getBlacklist`/`getBlacklistCarList`/`getTitleFilterKeyword`/`getCodeFilterRules` 均为 `forage.getItem` 直读小键（:2153–2155、:2194–2201、:2363–2368），`getSetting` 缓存命中分支只做一次**同步** `GM_getValue` 版本探测、明确不打 IndexedDB（:2384–2392）。**→ 300–960ms 几乎全部是 `getCarListRO` 首轮 miss 时那一次整库反序列化**；命中轮的 `读取数据` 应为个位数 ms。
5. **真机库体量（只读取证，非源码注释）**：javdb origin `car_list` = **2.09MB / 1,572 条**（ldb399，连续单值）+ 487 条（ldb400，较新版本）+ 外置 blob 635 条；**不是注释里的「43,114 条 / 8MB」**（:1794、:1809 等处注释与真机差一个数量级）。每条约 1.3KB，重头是 `hasDown` 后约 1.1KB 的磁链数组（每条 ~15 行），`names` 字段本身仅 8 字节。
6. **1572 条 reduce 成 6 个 Set（:13637–13648）是微秒级**，不是耗时源——队长判断正确。
7. **下一步建议（给队长裁定，不在本任务内动手）**：既然 miss 只发生在「他标签写入后首轮」，且这是正确性所需，优化点应是 **「miss 时的读取方式」**（2MB 结构化克隆 ~20–60ms 的反序列化）而非「缓存策略」；若日志里 961ms 出现在**首轮**（页面刚打开），那是 IndexedDB 冷读 + V8 反序列化，与缓存无关。要坐实只需在 `_loadCarListCache` 的 :1776 / :1779 两处各加一行 `jvProfInc("carListCache.hit"/"miss")`，用户下次导出日志自然带出 hit/miss 比。

## 2. 真机 IndexedDB 取证（只读，Node 直读用户 profile 文件；**估算非实测**）

- 命令：`node JAV-MultiTag-V2/test/tests/_d6_idb_size.js`、`node JAV-MultiTag-V2/test/tests/_d6_ldb_recs.js`（本任务新建的两个只读计数脚本；现成资产无此入口，`_db_probe.js`/`_db_dup.js` 需起浏览器）
- 关键数字：

| origin | leveldb 内联 car_list | 外置 blob | 记录数 |
|---|---|---|---|
| javdb.com | ldb399 **2.18MB / 1,572 条**（连续单值，median span 1,305 B/条）；ldb400 1.27MB / 487 条 | 8 文件 10.26MB，635 条 | 当前最新版本 ≈487 条（ldb400） |
| www.javbus.com | 3.98MB ldb | 3.93MB / 268 条 | 1,982 distinct v-id |
| sukebei.nyaa.si | 0.05MB | 3.98MB / 267 条 | — |
| javlibrary / javranking | <0.4MB，无 car_list | — | 0 |

- 编码说明（便于复核）：IndexedDB 外置 blob = V8 序列化器格式，对象键（`carNum`/`url`/`status`）**每 blob 只出现一次**（键表复用），不能当条数；条数用值字符串 `https://javdb.com/v/` 计。Snappy 压缩块内 ASCII 不可见，故 ldb 文件按「连续 v/ 出现次数 + 首尾 span」估。

## 3. 清 `cacheCarList` 的全部路径（行号为 test 副本 `test/src/JAV-MultiTag-V2.user.js`，@version 2.9.17）

| 行号 | 触发 | doFilter 连轮场景下是否命中 |
|---|---|---|
| :1511 → :1519 | 本标签写 car_list 成功：先 `clean_cacheCarList()` 广播，**同函数内** `cacheCarList = data` 回填 | 本标签**不丢**（写后即回填） |
| :1948 / :2013 / :2045 / :2123 / :2148 | setItem 抛错 catch | 仅异常，非常态 |
| :2617 | 清空数据 | 手动操作 |
| :4176 | 番号归一合并迁移（一次性，`JV_CAR_KEY_MERGE_FLAG`） | 启动一次 |
| :6732 | `jvSyncOnRemote`：远端 delta 到达 → 队内丢缓存 → `getCarList()` 回库 → 合并 → 写回（:1541 回填） | **他标签写入后首轮 miss**（正确性所需） |
| :6807 | `jvSyncApplyPending` 隐藏期补跑 | 同上 |
| :6870 | GM ping（跨站他标签写入）→ 置空 + `clean_cacheCarList()` 广播 | 同上 |
| :8107 | 全库同步 | 手动操作 |
| :8354 | `window.clean_cacheCarList()` 本地置空 + 广播 | 被 :1511/:6871 调用；:1511 后紧跟 :1519 回填 |
| :8370 | BroadcastChannel `refresh` 接收端 **`document.hidden` 分支** | 隐藏标签；切回时 :6807 补跑，此时 miss 一次 |
| :8377 | BroadcastChannel `clean_cacheCarList` 接收端 | 他标签写入 → miss（正确） |

**判定：doFilter 连轮（:13616–13626 do/while 最多 3 轮）内无任何清缓存点，第 2 轮起 hit 率 100%。miss 只发生在「他标签真写了库」后的首轮，且清缓存是防止旧表覆盖对方写入的必要行为（:6864–6866）。**

## 4. 与 D-6（TM 存储模式）的关系

本分析不依赖 D-6 结论。但注意 :6867–6871 的 GM ping 跨站失效机制**默认 GM 存储跨 origin 可见**（`GM_addValueChangeListener(JV_SYNC_PING_KEY)` 在 javdb 标签里要能收到 javbus 标签的 ping）；若 D-6 最终判定为「按站点隔离」，:6864–6873 这段跨站缓存失效**整段失效**，六态同步退化为「切回本站时不丢缓存 → 不重读 → 可能拿旧表做读改写」（:6865 注释描述的覆盖事故）。D-6 运行期取证见 001 号文件。

## 5. 未验项

- 运行期 hit/miss 计数：未加打点、未实机跑（按队长「不起浏览器」令）。建议打点位置：`_loadCarListCache` :1776（hit）/ :1779（miss→回库）各一行 `jvProfInc`。
- 961ms 最大值出现在页面首轮还是广播后首轮：日志未带轮次信息，无法区分。
- IndexedDB 反序列化 2MB 的真实耗时：仅有 :1513–1514 注释「实测单次 ~92ms（8MB 库）」可参考，真机 2MB 库未实测。
