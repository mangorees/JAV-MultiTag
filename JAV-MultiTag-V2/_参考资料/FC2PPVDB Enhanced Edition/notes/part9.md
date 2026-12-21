# FC2PPVDB Enhanced Edition — 精读笔记 part9（L16001–L18000）

> 源文件：`FC2PPVDB Enhanced Edition.user.js`（19966 行）。本区间主题：**WebDAV 客户端/提供者、同步网关·执行器·锁·调度器·恢复动作、性能监控、清理服务(GC)、菜单服务、v1→v2 数据迁移、备份导入导出(format v4)、FAB 拖拽管理器、Vite preload 运行时、设置面板 Tab 定义与统一壳(Shadow DOM)、QuickBar 快捷栏**。

---

## 0. L16001–L16010 上一合并例程的收尾

- L16001–L16003 `historyMap.set(local.id, local)`，L16005–16007 `return { history: Array.from(historyMap.values()) }`。
- 这是前文某个「本地/远端历史合并」方法的尾部：内部先用 `Map` 以 `id` 为键去重，最终统一以 `{ history: [...] }` 形状返回（该形状正是下文 `MergeEngine.merge()` 的返回契约，L16207 解构 `{ history: mergedHistory }`）。
- 无新符号；仅确认返回契约。

---

## 1. WebDAV 底层客户端（L16011–L16133）

`const log$b = Logger.scope("WebDAV")`（L16011）。

### 1.1 `class WebDAVClient`（L16012–L16064）

| 成员 | 行号 | 说明 |
|---|---|---|
| `static getAuthHeader()` | L16013–16016 | 从 `State.proxy.webdavUser` / `webdavPass` 取凭据，返回 `"Basic " + btoa(`${user}:${pass}`)`。**每次请求即时读取，无缓存**。 |
| `static async request(method, url, body = null, headers = {}, responseType = "text")` | L16017–16031 | 唯一 HTTP 出口，包 `GM_xmlhttpRequest`。`Authorization` 固定注入且可被 `headers` 覆盖（`{ Authorization, ...headers }`）。`timeout: 3e4`（**30000 ms**）。`onload → resolve`（不校验状态码，状态码由调用方判断）；`onerror → reject`（GM 原始 error）；`ontimeout → reject(new Error("WebDAV Timeout"))`。 |
| `static async ensureDirectory(baseUrl, fullPath)` | L16032–16047 | 逐级建目录。`fullPath.split("/").filter(p => p && !p.includes("."))` —— **凡路径片段含 `.` 即被跳过**（以此排除文件名/带扩展名的末段）。起点 `baseUrl.replace(/\/$/, "")`，逐段拼接后用 `PROPFIND` + `Depth: 0` 探测；**仅当 `status === 404`** 才发 `MKCOL`（无 body、无额外头）。整段包在 `try/catch` 内，失败仅 `log$b.error("EnsureDirectory failed: ${currentPath}", e)` 后继续（**不中断后续层级，也不抛给上层**）。 |
| `static async fetchFile(url, isGzip)` | L16048–16063 | `GET`；`responseType = isGzip ? "blob" : "text"`。仅 `status === 200` 才处理：ETag 由 `res.responseHeaders.match(/etag:\s*(.*)/i)?.[1]?.replace(/"/g, "").trim()` 提取（大小写不敏感、去引号、trim）。gzip 分支用 `GzipService.decompress(res.response)` 得到文本（此时 `responseText` 不可用），随后 `JSON.parse(text)`，返回 `{ data, etag }`。任何异常仅 `log$b.debug("Fetch failed for ${url}", e)`，**返回 `null`**（静默降级：远端不可读 == 无远端数据）。 |

### 1.2 WebDAV 纯函数族（L16066–L16132）

| 符号 | 行号 | 契约 |
|---|---|---|
| `extractWebDAVEtag(responseHeaders)` | L16066–16068 | 与 client 内相同的 `/etag:\s*(.*)/i` 提取 + 去引号 + trim。 |
| `shouldSkipWebDAVSync({preferRemote, forceRefresh, remoteETag, lastEtag, dirtyCount})` | L16069–16077 | 返回 `!preferRemote && !forceRefresh && !!remoteETag && lastEtag === remoteETag && dirtyCount === 0`。即**只有「云端优先关闭 + 非强刷 + 远端有 ETag + ETag 未变 + 无脏记录」才跳过整个同步**。 |
| `createWebDAVTarget(webdavUrl, webdavPath, useGzip)` | L16078–16081 | `webdavUrl` 去尾 `/`，拼 `${baseUrl}/${webdavPath}`，`useGzip` 时追加 `.gz`。**注意：gzip 开关会改变远端文件名**，切换后等于换了一个文件。 |
| `async createWebDAVSyncPayload({mergedHistory, calculateChecksum})` | L16082–16092 | 远端 JSON 结构：`{ version: 2, updated_at: ISO 字符串, history: mergedHistory, checksum: await calculateChecksum(mergedHistory) }`。**同步文件格式版本 = 2**（与备份格式 v4 无关）。 |
| `clearWebDAVSession()` | L16093–16103 | 依次 `GM_deleteValue` 五个键：`STORAGE_KEYS.WEBDAV_URL`、`WEBDAV_USER`、`WEBDAV_PASS`、`WEBDAV_PATH`、`WEBDAV_LAST_ETAG`。**不清 `WEBDAV_SYNC_LOCK`，不清 `LAST_SYNC_TS`**。 |
| `acquireWebDAVSyncLock({isManual, emitLocked})` | L16104–16115 | 基于 GM 值的**跨标签页时间戳锁**，键 `STORAGE_KEYS.WEBDAV_SYNC_LOCK`（默认 `0`）。若 `now - lastLock < 1e4`（**10 秒窗口**）→ 手动时调 `emitLocked()`，返回 `false`；否则写入 `now` 并返回 `true`。**非原子**（读-判-写三步），属尽力而为锁。 |
| `shouldFetchWebDAVRemoteState({forceRefresh, preferRemote, lastEtag, remoteETag, headStatus})` | L16116–16124 | `forceRefresh || preferRemote || !lastEtag || lastEtag !== remoteETag || headStatus === 404`。**HEAD 404 也触发拉取**（首次/远端缺失）。 |
| `async verifyRemoteChecksum({remoteData, calculateChecksum})` | L16125–16132 | 仅当 `remoteData.checksum` 存在时校验；不一致 `throw new Error("Remote checksum mismatch")`。**无 checksum 字段则跳过校验**（向后兼容 v1 裸数据）。 |

---

## 2. `class WebDAVProviderImpl`（L16134–L16345）

`const log$a = Logger.scope("WebDAV")`（L16134）。实例字段：`name = "webdav"`（L16136）、`isSyncing = false`（L16137）。

| 方法 | 行号 | 行为 |
|---|---|---|
| `onInit()` | L16138–16139 | 空实现。 |
| `checkSyncLock(isManual)` | L16140–16147 | 调 `acquireWebDAVSyncLock`，`emitLocked` 时 `CoreEvents.emit(AppEvents.SHOW_TOAST, { message: t("alertSyncLockActive"), type: "warn" })`。 |
| `resolveSyncTarget()` | L16148–16154 | 读 `State.proxy.webdavUrl` / `webdavPath`；**任一为空返回 `null`**（同步静默中止）。返回 `{ webdavUrl, webdavPath }`。 |
| `markSyncUpToDate(isManual)` | L16155–16167 | 写 `State.proxy.lastSyncResult = createSyncResultSummary({ mode: "webdav", status: SYNC_STATUS.SUCCESS, completedAt: ISO, summary: t("syncSummaryUpToDate"), translate: t })`；`syncStatus = SUCCESS`；手动时 toast `t("alertAlreadyUpToDate")` / `info`。 |
| `handleSyncError(error, isManual, traceId)` | L16168–16177 | 委托 `createSyncProviderErrorHandler({ mode: "webdav", defaultErrorMessage: "syncErrorWebdav", manualErrorToastPrefix: "alertWebDAVSyncError", translate: t, buildSummary: createSyncResultSummary, logError: (err, trace) => log$a.error("Sync error", err, trace) })(error, isManual, traceId)`。 |
| `async fetchRemoteState(targetUrl, useGzip, forceRefresh, preferRemote)` | L16178–16204 | ① `HEAD targetUrl`；仅 `status === 200` 时取 `remoteETag`（否则 `undefined`）。② `lastEtag = GM_getValue(STORAGE_KEYS.WEBDAV_LAST_ETAG)`。③ `dirtyCount = await Repository.db.history.where("sync_dirty").equals(1).count()`。④ `shouldSkipWebDAVSync` 为真 → `{ remoteETag, shouldSkip: true }`（**未返回 remoteData**）。⑤ `shouldFetchWebDAVRemoteState` 为真 → `WebDAVClient.fetchFile`，有数据则 `verifyRemoteChecksum`（checksum 用 `CryptoService.calculateChecksum(history)`）。返回 `{ remoteETag, remoteData, shouldSkip: false }`。 |
| `async mergeAndUpload(targetUrl, useGzip, remoteETag, remoteData, preferRemote, isManual, retryOnConflict, _forceRefresh, traceId, propagateErrors = false)` | L16205–16243 | **合并+条件写核心**，详见 §2.1。 |
| `async handleSuccessfulUpload(responseHeaders, remoteETag, mergedHistory, isManual)` | L16244–16268 | 上传成功后落库，详见 §2.2。 |
| `async runSync(isManual = false, forceRefresh = false, retryOnConflict = true, preferRemote = false, traceId, propagateErrors = false)` | L16269–16316 | 同步主流程编排，详见 §2.3。 |
| `async test()` | L16317–16323 | 无 `webdavUrl` → `throw new Error("URL is empty")`；否则 `PROPFIND` `webdavUrl.replace(/\/$/, "") + "/"`，头 `{ Depth: "0" }`，直接返回原始 GM 响应。 |
| `async logout()` | L16324–16326 | `clearWebDAVSession()`。 |
| `async performSync(isManual = false, forceRefresh = false, preferRemote = false, traceId)` | L16327–16340 | `forceRefresh || preferRemote` → `GM_deleteValue(WEBDAV_LAST_ETAG)`（强制重新比对）；`notifyManualSyncStart(isManual, t("labelSyncing"))`；`RetryManager.executeWithRetry(() => this.runSync(isManual, forceRefresh, true, preferRemote, traceId, true), RetryManager.presets.sync)`；catch → `handleSyncError`。 |

`const createWebDAVProvider = () => new WebDAVProviderImpl()`（L16342–16344）；`const WebDAVProvider = AppContainer.register("webdav-provider", createWebDAVProvider())`（L16345）。

### 2.1 `mergeAndUpload` —— HTTP 条件写全细节（L16205–16243）

1. `localHistory = await Repository.db.history.toArray()`（L16206，**全表读入内存**）。
2. `{ history: mergedHistory } = MergeEngine.merge(localHistory, remoteData?.history, preferRemote)`（L16207）。`remoteData` 可为 `undefined`（跳过/无远端文件），此时视为**纯本地推送**；`preferRemote` 为云端优先。
3. `payload = await createWebDAVSyncPayload({ mergedHistory, calculateChecksum: CryptoService.calculateChecksum })`（L16208–16211）。
4. 请求头（L16212–16217）：
   - `Content-Type: useGzip ? "application/gzip" : "application/json"`
   - **条件写**：`if (remoteETag) putHeaders["If-Match"] = `"${remoteETag.replace(/"/g, "")}"``（补双引号、去内部引号）。
5. body（L16218）：`useGzip ? await GzipService.compress(JSON.stringify(payload)) : JSON.stringify(payload)`；`PUT targetUrl`（L16219）。
6. 响应分支：
   - **`200 <= status < 300`** → `await this.handleSuccessfulUpload(...)` 后 `return`（L16220–16223）。
   - **`status === 412 && retryOnConflict`**（L16224–16241）：
     - 先写冲突快照：`lastSyncResult = createSyncResultSummary({ mode: "webdav", status: SYNC_STATUS.CONFLICT, completedAt: ISO, summary: t("syncSummaryConflictRetry"), conflict: { localNewer: 0, remoteNewer: 0, merged: 0, explanation: t("syncConflictWebdavRetry") } })` —— **三个计数全为硬编码 0**（不做真实差异统计）；
     - `syncStatus = SYNC_STATUS.CONFLICT`；
     - `this.isSyncing = false`（**手动释放重入闸门**）；
     - 递归 `return this.runSync(isManual, true, false, false, traceId, propagateErrors)` —— 参数为 **forceRefresh=true、retryOnConflict=false**（防无限重试），云端优先 = false。
   - 其它状态 → `throw new Error(`WebDAV PUT failed: ${response.status}`)`。
- **未设置 `If-None-Match`**：远端不存在时是无条件 PUT（首次创建）。412 只在「本地以为的 ETag 已过期」时由服务器抛出。
- **无 401/403/404/409/423/507 专门分支**：统一落到 `WebDAV PUT failed: <code>` 或 GM `onerror`。

### 2.2 `handleSuccessfulUpload`（L16244–16268）

1. `newEtag = extractWebDAVEtag(responseHeaders) || remoteETag`；有则 `GM_setValue(STORAGE_KEYS.WEBDAV_LAST_ETAG, newEtag)`（L16245–16248）——**服务器未回 ETag 时沿用旧的**。
2. Dexie 事务 `Repository.db.transaction("rw", Repository.db.history, ...)`（L16249–16252）：
   - `where("sync_dirty").equals(1).modify({ sync_dirty: 0, retry_count: 0 })` —— **`retry_count` 清零仅作用于脏记录**；
   - `bulkPut(mergedHistory.map(h => ({ ...h, sync_dirty: 0 })))` —— 合并结果整批回写并强制置净。
3. `await HistoryService.load()`（L16253，重载内存态）。
4. `completedAt = new Date().toISOString()`；`GM_setValue(STORAGE_KEYS.LAST_SYNC_TS, completedAt)`（L16254–16255）。
5. `lastSyncResult = createSyncResultSummary({ mode: "webdav", status: SUCCESS, completedAt, lastSyncTs: completedAt, dirtyCount: await ...count() })`（L16256–16263）；`syncStatus = SUCCESS`。
6. 手动 → toast `t("alertWebDAVSyncSuccess")` / `success`。

### 2.3 `runSync`（L16269–16316）

- 守卫：`if (this.isSyncing || !this.checkSyncLock(isManual)) return;`（L16270–16272）——**实例级布尔 + GM 时间戳锁双重防重**。
- `syncTarget = resolveSyncTarget()`；`null` 直接 return（L16273–16276）。
- `Logger.group("WebDAV", `Sync (Force: ${forceRefresh}, CloudFirst: ${preferRemote})`, traceId)`（L16277）。
- `isSyncing = true`；`State.proxy.syncStatus = SYNC_STATUS.SYNCING`（L16278–16279）。
- 主体顺序（L16280–16305）：`ensureDirectory` → `useGzip = GzipService.isSupported()` → `createWebDAVTarget` → `fetchRemoteState` → `shouldSkip` 则 `markSyncUpToDate` 并 return → `mergeAndUpload(..., retryOnConflict, forceRefresh, traceId, propagateErrors)`。
- catch：`propagateErrors` 为真则**重抛**（供 `RetryManager` 重试），否则 `handleSyncError`（L16306–16310）。
- finally（L16311–16315）：`isSyncing = false`、`GM_setValue(STORAGE_KEYS.WEBDAV_SYNC_LOCK, 0)`（**释放锁：写 0 而非删除**）、`Logger.groupEnd()`。

---

## 3. 提供者解析与 `SyncAccessGateway`（L16347–L16384）

- `getActiveSyncProvider()`（L16347–16352）：`State.proxy.syncMode` 为 `"webdav"` → `WebDAVProvider`；`"supabase"` → `SupabaseProvider`；其它 → `null`。
- `getSupabaseAuthProvider()` → `SupabaseProvider`（L16353）；`getWebDAVTestProvider()` → `WebDAVProvider`（L16354）。**认证能力只来自 Supabase，WebDAV 无账号体系。**

`class SyncAccessGateway`（L16356–16384），构造入参 `{ getActiveProvider, getAuthProvider, getTestProvider }`：

| 方法 | 行号 | 说明 |
|---|---|---|
| `setProgressHandler(handler)` | L16360–16362 | `this.dependencies.getAuthProvider().onProgress = handler`（**直接赋值，非事件订阅**）。 |
| `async login(email, password)` | L16363–16365 | 委托 authProvider。 |
| `async signup(email, password)` | L16366–16368 | 委托 authProvider。 |
| `async logout(silent = false)` | L16369–16380 | 有活跃 provider → `provider.logout(silent)`，否则 `getAuthProvider().logout(silent)`；随后**统一重置**：`syncMode = "none"`、`syncStatus = SYNC_STATUS.IDLE`、`lastSyncResult = null`、`GM_setValue(STORAGE_KEYS.LAST_SYNC_TS, UI_CONSTANTS.DEFAULT_TIMESTAMP)`。 |
| `async testWebDAV()` | L16381–16383 | `getTestProvider().test()`。 |

---

## 4. `class SyncExecutor`（L16386–L16428）

`const log$9 = Logger.scope("Sync")`（L16386）。构造入参 `{ getProvider, runWithLock }`。

- `async execute(options = {})`（L16391–16413）：解构 `{ isManual = false, forceRefresh = false, preferRemote = false }`；`traceId = Logger.traceId`；`provider = getProvider()`，为空时**仅手动**记录失败 `t("syncErrorNoProvider")` 并 return；否则 `executed = await runWithLock(async () => { log$9.info(`Starting sync (manual: ${isManual}, force: ${forceRefresh})`, traceId); await provider.performSync(isManual, forceRefresh, preferRemote, traceId); }, isManual)`；`!executed && isManual` → `recordSyncFailure(t("syncErrorLocked"))`；外层 catch → `log$9.error("Sync failed", error, traceId)` + `recordSyncFailure(error.message)`。
- `recordSyncFailure(message)`（L16414–16423）：`lastSyncResult = createSyncResultSummary({ mode: getCurrentMode(), status: SYNC_STATUS.ERROR, completedAt: ISO, errorMessage: message })`；`syncStatus = ERROR`。**不弹 toast**（toast 由 provider 层负责）。
- `getCurrentMode()`（L16424–16427）：`syncMode` 为 `webdav`/`supabase` 时返回之，否则 `"none"`。

---

## 5. `class SyncRecoveryActions`（L16430–L16461）

构造入参 `{ confirmAction, markAllHistoryDirty, resetLastSync, performSync, getPushAllMessage, getPullAllMessage }`。

| 方法 | 行号 | 说明 |
|---|---|---|
| `async forceFullSync(skipConfirm = false)` | L16434–16447 | 未跳过确认时 `confirmAction(t("alertPushAllQuery"))`，取消返回 `false`；否则 `markAllHistoryDirty()`（全部置 `sync_dirty = 1`）→ `resetLastSync()` → `performSync(true, true, false)`（**手动 + 强刷 + 本地优先**）→ `true`；任何异常 `catch { return false }`。 |
| `async forcePullSync(skipConfirm = false)` | L16448–16460 | 确认文案 `t("alertPullAllQuery")`；`resetLastSync()` → `performSync(true, true, true)`（**preferRemote=true**，云端覆盖本地）→ `true`；异常 `false`。 |

> 语义：Push-All = 把本地全量标脏后强制上传合并；Pull-All = 丢弃本地 ETag 记忆并以云端为优先源重跑。

---

## 6. `class SyncLockCoordinator` 与跨标签页锁（L16463–L16493）

`const log$8 = Logger.scope("SyncLock")`；`const SYNC_LOCK_NAME = "fc2_sync_lock"`（L16464）。

- `async runWithLock(task, isManual = false)`（L16466–16480）：优先 Web Locks API —— `navigator.locks.request(SYNC_LOCK_NAME, { ifAvailable: true }, async (lock) => { if (!lock) { this.handleLockedSync(isManual); return false; } await task(); return true; })`。无 `navigator.locks` 时 `log$8.debug("navigator.locks not available, syncing without lock")` 后**直接执行**，返回 `true`（**退化为无锁**）。
- `handleLockedSync(isManual)`（L16481–16491）：手动 → `log$8.info(...)` + `CoreEvents.emit(AppEvents.SHOW_TOAST, { message: t("alertSyncLocked") || "Sync already in progress in another tab", type: "warn" })`；自动 → 仅 `log$8.debug(...)`（静默丢弃）。
- `const syncLockCoordinator = new SyncLockCoordinator()`（L16493，模块级单例）。

---

## 7. `class SyncScheduler`（L16495–L16571）

`const log$7 = Logger.scope("SyncScheduler")`。实例字段：`initialSyncTimer = null`、`syncRequestTimer = null`、`detachHistoryChanged = null`、`detachCollectionUpdated = null`（L16500–16503）。

| 方法 | 行号 | 说明 |
|---|---|---|
| `recordAutoSyncTimestamp()` | L16504–16506 | `GM_setValue(STORAGE_KEYS.LAST_AUTO_SYNC_TS, Date.now())`（**毫秒时间戳**）。 |
| `start()` | L16507–16524 | 先清初始定时器、`detachHistoryChanged?.()`、`detachCollectionUpdated?.()`（**幂等重启**）；`setTimeout(..., TIMING.SYNC_INIT_DELAY)` 执行 `performSync(false)`，失败仅 `log$7.warn("Initial auto-sync failed", error)`；订阅 `AppEvents.HISTORY_CHANGED` 与 `AppEvents.COLLECTION_UPDATED` → `requestSync()`。 |
| `stop()` | L16525–16532 | 清两个定时器 + 解绑两个事件（置 `null`）。 |
| `requestSync()`（核心节流） | L16533–16560 | 见下。 |
| `clearInitialSyncTimer()` | L16561–16565 | 有则 `clearTimeout` 并置 `null`。 |
| `clearRequestSyncTimer()` | L16566–16570 | 同上。 |

`requestSync()` 三分支（L16533–16560）：
1. `interval = State.proxy.syncInterval`，`mode = State.proxy.syncMode`；**`interval === -1`（关闭）或 `mode === "none"` → 直接 return**。
2. **`interval === 0` = 实时模式**：`Logger.info("SyncService", `Sync requested (real-time mode), executing in ${TIMING.SYNC_DEBOUNCE_MS}ms`)`，清定时器后 `setTimeout(performSync, TIMING.SYNC_DEBOUNCE_MS)` —— 纯 debounce，**不写 `LAST_AUTO_SYNC_TS`**（下次仍会触发）。
3. **`interval > 0`（分钟级）**：`lastAutoSync = GM_getValue(STORAGE_KEYS.LAST_AUTO_SYNC_TS, 0)`；`minInterval = interval * 60 * 1e3`；`now - lastAutoSync < minInterval` → return（**节流**）；否则 debounce `TIMING.SYNC_DEBOUNCE_MS` 后 `performSync().then(() => this.recordAutoSyncTimestamp())`，失败 `log$7.error("Scheduled sync failed", error)`。**只有成功才推进时间戳**（失败可立即重试）。

---

## 8. `createSyncServiceDependencies`（L16573–L16604）

工厂，入参 `{ performSync, getProvider = getActiveSyncProvider }`；内部 `resolveProvider = () => getProvider()`。装配四个协作者：

- `scheduler: new SyncScheduler({ performSync: (isManual) => performSync(isManual) })`
- `executor: new SyncExecutor({ getProvider: resolveProvider, runWithLock: (task, isManual) => syncLockCoordinator.runWithLock(task, isManual) })`
- `accessGateway: new SyncAccessGateway({ getActiveProvider: resolveProvider, getAuthProvider: () => getSupabaseAuthProvider(), getTestProvider: () => getWebDAVTestProvider() })`
- `recoveryActions: new SyncRecoveryActions({ confirmAction: (message) => confirm(message), markAllHistoryDirty: async () => { await Repository.db.history.toCollection().modify({ sync_dirty: 1 }); }, resetLastSync: () => { GM_setValue(STORAGE_KEYS.LAST_SYNC_TS, UI_CONSTANTS.DEFAULT_TIMESTAMP); }, performSync, getPushAllMessage: () => t("alertPushAllQuery"), getPullAllMessage: () => t("alertPullAllQuery") })`

> `markAllHistoryDirty` 用 `toCollection().modify`（**全表原地更新**，不经内存）。

---

## 9. 性能监控（L16606–L16677）

- `const MAX_HISTORY = 200`（L16606）——环形上限。
- `const roundMetric = (value) => Math.round(value * 100) / 100`（L16607）——两位小数。

`class PerformanceMonitorImpl`（L16608–16676），字段 `history = []`：

| 方法 | 行号 | 说明 |
|---|---|---|
| `record(name, durationMs, metadata)` | L16610–16625 | `completedAt = new Date()`；`startedAt = new Date(completedAt - Math.max(0, durationMs))`（**反推开始时间**）；条目 `{ name, durationMs: roundMetric(...), startedAt: ISO, completedAt: ISO, metadata: metadata ? {...metadata} : undefined }`；push 后若 `length > 200` 则 `splice(0, length - MAX_HISTORY)`（丢最旧）。返回条目。 |
| `measureSync(name, callback, metadata)` | L16626–16633 | `performance.now()` 计时，`try/finally` 保证记录（**异常也记**），返回值透传。 |
| `async measure(name, callback, metadata)` | L16634–16641 | 同上，await 版本。 |
| `getSummary()` | L16642–16663 | 按 `name` 聚合出 `{ count, totalMs, avgMs, maxMs, lastMs }`（每步都 `roundMetric`；`avgMs = totalMs / count`）；返回 `{ updatedAt: 末条 completedAt 或 null, metrics }`。 |
| `exportSnapshot()` | L16664–16672 | `{ summary, history: 深拷贝 metadata 的条目数组 }`。 |
| `clear()` | L16673–16675 | `history = []`。 |

`const PerformanceMonitor = new PerformanceMonitorImpl()`（L16677，单例，**仅内存、不持久化**）。

---

## 10. `class SyncServiceImplementation`（L16679–L16742）

- 公共字段 `scheduler / executor / accessGateway / recoveryActions`（L16680–16683）。
- `constructor(dependencies)`（L16684–16693）：`dependencies ?? createSyncServiceDependencies({ getProvider: () => this.getProvider(), performSync: (isManual, forceRefresh, preferRemote) => this.performSync(...) })`——**延迟绑定，避免循环依赖**。
- 生命周期：`onBootstrap()` → `scheduler.start()`；`onCleanup()` → `scheduler.stop()`（L16694–16699）。
- `getProvider()` → `getActiveSyncProvider()`（L16700–16702）。
- `set onProgress(val)` → `accessGateway.setProgressHandler(val)`（L16703–16705）。
- 代理方法：`login` / `signup` / `logout(silent = false)` / `testWebDAV`（L16706–16717）。
- `requestSync()` → `scheduler.requestSync()`（L16718–16720）。
- `async performSync(isManual = false, forceRefresh = false, preferRemote = false)`（L16721–16734）：包在 `PerformanceMonitor.measure("sync.execute", ..., { isManual, forceRefresh, preferRemote, provider: getProvider()?.name || "none" })` —— **指标名固定 `"sync.execute"`**。
- `async forceFullSync(skipConfirm = false)` / `async forcePullSync(skipConfirm = false)`（L16735–16740）→ `recoveryActions`。
- `const SyncService = AppContainer.register("sync-service", new SyncServiceImplementation())`（L16742）。

---

## 11. 清理服务 / GC（L16744–L16784）

`const log$6 = Logger.scope("Cleanup")`。

`class CleanupServiceImplementation`（L16745–16783）：
- `RETENTION_PERIOD = 30 * 24 * 60 * 60 * 1e3`（L16746 = **2592000000 ms = 30 天**）。
- `maintenanceTimer = null`。
- `onBootstrap()`（L16748–16755）：先 `this.onCleanup()`（防重复）；`log$6.debug("Scheduling maintenance")`；`setTimeout(..., 5e3)`（**启动后 5000 ms**，即让首屏先跑）→ 置 `null` 后 `runAllGC().catch(e => log$6.error("Maintenance failed", e))`。
- `onCleanup()`（L16756–16761）：清定时器。
- `async runAllGC()`（L16762–16771）：`Logger.group("Cleanup", "System maintenance")` → `runTombstoneGC()` → `Repository.runGC()` → `log$6.info("Maintenance complete")`；`finally Logger.groupEnd()`。
- `async runTombstoneGC()`（L16772–16782）：`thresholdDate = new Date(Date.now() - RETENTION_PERIOD).toISOString()`；`Repository.db.history.where("is_deleted").equals(1).and(item => item.updated_at < thresholdDate).delete()` —— **墓碑（软删）满 30 天物理删除**（`updated_at` 为 ISO 字符串，字典序比较等价时间序）；`deletedCount > 0` 时 `log$6.info(`Purged ${deletedCount} tombstone records`)`；异常仅 `log$6.error("Tombstone GC failed", e)`（**不阻断 Repository.runGC**？——实际 `runAllGC` 中 `runTombstoneGC` 先 await 且自身吞异常，故不阻断）。
- 注册：`AppContainer.register("cleanup-service", new CleanupServiceImplementation())`（L16784）。

---

## 12. 菜单服务（L16786–L16819）

`const log$5 = Logger.scope("Menu")`。`class MenuServiceImplementation`：
- `menuIds = []`；`onBootstrap()` → `onCleanup()` 后 `register()`（L16789–16793）。
- `onCleanup()`（L16794–16806）：`GM_unregisterMenuCommand` 不存在则清数组返回；否则逐个 try/catch 反注册（**空 catch 静默**）。
- `register()`（L16807–16817）：`GM_registerMenuCommand` 不存在则 return；注册 `t("menuOpenSettings")`，回调 `CoreEvents.emit(AppEvents.OPEN_SETTINGS, {})`，**快捷键 `"s"`**；id 入 `menuIds`。
- `const MenuService = AppContainer.register("menu-service", new MenuServiceImplementation())`（L16819）。

---

## 13. v1 → v2 迁移：解析器（L16821–L16883）

### 13.1 `parseMigratedHistoryItems(raw, nowIso)`（L16821–16860）
- 非数组 → `[]`。
- 逐项归一：
  - `typeof item === "number"` → `id = String(item)`；
  - `"string"` → `id = item.trim()`；
  - `object && !== null` → `id = String(item.id).trim()`（有 id 时），`timestamp` 若为 `number && !isNaN && > 0` 则采用。
  - 默认 `timestamp = Date.now()`；`id` 为空 → `continue`。
- **去重**：`validItemsMap` 以 id 为键，重复则**保留较大 timestamp**（`if (timestamp > existing.timestamp) existing.timestamp = timestamp`）。
- 产出记录字段（固定）：`{ id, timestamp, status: "watched", updated_at: nowIso, is_deleted: 0, sync_dirty: 1 }` —— **迁移数据一律标记为脏，保证下次同步上云**；状态一律 `watched`（旧版无下载态）。

### 13.2 `parseMigratedCacheItems(raw, now)`（L16861–16883）
- 非对象/null → `[]`。
- 遍历 `Object.entries(raw)`：`id = String(key).trim()`（空则跳过）；要求 `valueObject.v` 为 **string**（否则跳过）；要求 `v.startsWith("magnet:?")`（否则跳过）；`timestamp = valueObject.t` 为 `number && !isNaN && > 0` 时用之，否则 `now`。
- 产出 `{ id, value: magnetUrl, timestamp }`（**注意字段名是 `value` 而非 `magnet`**）。

---

## 14. `class MigrationServiceImplementation`（L16885–L16990）

`const log$4 = Logger.scope("Migration")`。常量：
- `MIGRATION_VERSION_KEY = "migration_version"`（L16886）
- `LEGACY_HISTORY_KEY = "history_v1"`（L16887）
- `LEGACY_CACHE_KEY = "magnet_cache_v1"`（L16888）
- `TARGET_VERSION = 1`（L16889）—— 迁移版本号（非 DB schema 版本）。

| 方法 | 行号 | 说明 |
|---|---|---|
| `onBootstrap()` | L16891–16894 | `log$4.debug("Checking for pending migrations")`；`this.run().catch(error => log$4.error("Run failed", error))`（**不阻塞启动**）。 |
| `async run()` | L16895–16918 | `currentVersion = Storage.get(MIGRATION_VERSION_KEY, 0)`；`>= TARGET_VERSION` → return。`Logger.group("Migration", `v${currentVersion} -> v${TARGET_VERSION}`, traceId)`；`await Promise.all([migrateHistory(traceId), migrateCache(traceId)])`；**任一返回 false → `log$4.warn("Migration incomplete; keeping legacy version for retry")` 并 return（不写版本号，下次重试）**；否则 `Storage.set(MIGRATION_VERSION_KEY, TARGET_VERSION)` + `log$4.info("Migration completed")`；catch `log$4.error("Migration failed", error, traceId)`；finally `Logger.groupEnd()`。 |
| `async migrateHistory(traceId)` | L16919–16953 | 读 legacy 键；无值 → `true`。字符串则 `JSON.parse`，**解析失败 → 丢弃（清键）并返回 true**（视为已处理，避免永久卡住）；非数组 → 同样清键返回 true。`parseMigratedHistoryItems(oldData, new Date().toISOString())`；`items.length > 0` 时 `Repository.db.history.bulkPut(items)`，**失败 → `log$4.error("Critical error migrating history")` 返回 false**；成功后 `clearLegacyKey(LEGACY_HISTORY_KEY)` → `true`。 |
| `async migrateCache(traceId)` | L16954–16984 | 同上流程，目标表 `Repository.db.cache`，解析器 `parseMigratedCacheItems(oldData, Date.now())`；对象时先 `log$4.info(`Found ${Object.keys(oldData).length} cache items to migrate`)`；bulkPut 失败返回 false；成功清键。 |
| `clearLegacyKey(key, traceId)` | L16985–16988 | `Storage.delete(key)` + `log$4.debug(`Cleared legacy key: ${key}`)`。 |

---

## 15. 备份格式 v4：导出与白名单（L16992–L17036）

- `const BACKUP_FORMAT_VERSION = 4`（L16992）。
- `const ALLOWED_BACKUP_SETTINGS_KEYS = new Set([...])`（L16993–17017）——**23 个白名单键**，原样列举：

| # | key | # | key | # | key |
|---|---|---|---|---|---|
|1|`previewMode`|9|`showViewedBtn`|17|`replaceFc2Covers`|
|2|`hideNoMagnet`|10|`showIdBadge`|18|`enabledPortals`|
|3|`hideCensored`|11|`enableMagnets`|19|`userGridColumns`|
|4|`enableHistory`|12|`enableExternalLinks`|20|`debugMode`|
|5|`hideViewed`|13|`enableActressName`|21|`cardDensity`|
|6|`enableFollows`|14|`language`|22|`cardPrimaryActions`|
|7|`loadExtraPreviews`|15|`syncMode`|23|`settingsPreset`|
|8|`enableQuickBar`|16|`syncInterval`| | |

> **不在白名单**：`webdavUrl/webdavUser/webdavPass/webdavPath`、`lastSyncResult`、`syncStatus`、`enabledPortals` 之外的任何密钥/凭据 —— 备份**不泄露账号**。
- `createBackupExportPayload({ settings, history })`（L17018–17027）→ `{ appName: SCRIPT_INFO.NAME, version: 4, timestamp: Date.now()（数字毫秒）, settings, history }`。
- `filterImportedSettings(settings)`（L17028–17036）→ 遍历 `Object.entries`，白名单命中的压入 `[key, value]` 数组返回（**保持插入顺序**）。

---

## 16. 历史记录归一化（L17038–L17101）

| 符号 | 行号 | 说明 |
|---|---|---|
| `const VALID_HISTORY_STATUSES = new Set(["watched", "downloaded"])` | L17038 | 仅两种合法状态。 |
| `parseTimestamp(value)` | L17039–17050 | 数字且 `Number.isFinite && > 0` → 原值；字符串 `trim()` 后 `Date.parse`，有限且 `> 0` → 该值；否则 `null`。 |
| `normalizeBinaryFlag(value)` | L17051 | `value === 1 || value === true ? 1 : 0`（**只认 1/true**，`"1"` 字符串判 0）。 |
| `getRecordTimestamp(record)` | L17052–17054 | `parseTimestamp(updated_at) ?? parseTimestamp(timestamp) ?? 0`。 |
| `shouldReplaceImportedRecord(incoming, existing)` | L17055–17057 | 严格大于才替换（**同时间戳保留先到者**）。 |
| `normalizeHistoryItem(value, now)` | L17058–17077 | 非对象 → `null`；`id` 必须为 string 且 trim 后非空；`status` 必须命中 `VALID_HISTORY_STATUSES`；`updatedAtTimestamp = parseTimestamp(updated_at) ?? parseTimestamp(timestamp) ?? now`；输出 `{ id, status, timestamp: parseTimestamp(timestamp) ?? updatedAtTimestamp, updated_at: new Date(updatedAtTimestamp).toISOString(), is_deleted: flag, sync_dirty: flag }`。 |
| `normalizeUniqueRecords(items, normalizeItem, now)` | L17078–17091 | `Map` 去重，`!existing || shouldReplaceImportedRecord(...)` 时覆盖，返回数组。 |
| `normalizeBackupPayload(value)` | L17092–17101 | `now = Date.now()`；`appName` 非空字符串否则 `SCRIPT_INFO.NAME`；`version` 原样透传；`timestamp = parseTimestamp(...) ?? now`；`history = normalizeUniqueRecords(value.history, normalizeHistoryItem, now)`。 |

---

## 17. 备份校验与错误码（L17103–L17151）

- `parseBackupTimestamp(value)`（L17103–17114）：与 `parseTimestamp` 逻辑重复（**两处并存，未合并**）。
- `classifyBackupPayload(data)`（L17115–17141）——**错误码枚举**：
  | 条件 | errorCode |
  |---|---|
  | 非对象 | `invalid_payload` |
  | `version` 非整数或 `<= 0` | `invalid_payload` |
  | `version > BACKUP_FORMAT_VERSION(4)` | `unsupported_version` |
  | `settings` 非对象 或 `history` 非数组 | `invalid_payload` |
  - 通过则构造 `{ appName: string ? 原值 : SCRIPT_INFO.NAME, version, timestamp: parseBackupTimestamp ?? Date.now(), settings, history }` 并 `return { ok: true, payload: normalizeBackupPayload(payload) }`。
- `async parseBackupContentWithMetadataDetailed(content)`（L17142–17151）：`JSON.parse` 失败 → `{ ok: false, errorCode: "invalid_json" }`；否则交 `classifyBackupPayload`，失败仅回传 `errorCode`（**丢弃版本细节**）。

---

## 18. 导入差异预览（L17153–L17217）

- `buildBackupImportDiff({ payload, currentSettings, existingHistoryCount })`（L17153–17176）：遍历 `filterImportedSettings(payload.settings || {})`：
  - `!(key in currentSettings)` → `settingsAdded.push(String(key))`；
  - 否则 `JSON.stringify(currentValue) !== JSON.stringify(value)` → `settingsChanged.push(String(key))`（**深比较用 JSON 序列化，键序敏感**）。
  - 返回 `{ settingsAdded, settingsChanged, historyToImport: payload.history.length, existingHistoryCount }`。
- `createBackupImportPreview({...})`（L17177–17188）→ `{ payload, diff }`。
- `defaultTranslate(key, params)`（L17189–17203）：内置英文映射 `backupSettingsAdded: "Settings added: {count}"`、`backupSettingsChanged: "Settings changed: {count}"`、`backupHistoryRowsWithCurrent: "History rows to import: {count} (current: {current})"`、`backupChangedKeys: "Changed keys: {keys}"`；占位符替换用 `new RegExp(`{${paramKey}}`, "g")`（**键名未转义**）。
- `formatBackupImportDiff(diff, translate = defaultTranslate)`（L17204–17217）：固定三行；仅当 `settingsChanged.length > 0` 追加第四行「Changed keys: a, b」；`join("\n")`。

---

## 19. `class BackupServiceImplementation`（L17219–L17329）

`const log$3 = Logger.scope("Backup")`。

| 方法 | 行号 | 说明 |
|---|---|---|
| `async onInit()` | L17221–17223 | 仅 `log$3.debug("Service initialized")`。 |
| `async readFileAsText(file)` | L17224–17231 | `FileReader.readAsText`；`onload → String(event.target?.result || "")`；`onerror → reject(new Error("Failed to read backup file"))`。 |
| `async parseFile(file)` | L17232–17235 | `readFileAsText` → `parseBackupContentWithMetadataDetailed`。 |
| `async exportData()` | L17236–17261 | `history = Repository.history.getAll()`；**剥除 `syncStatus`**（`const { syncStatus: _syncStatus, ...persistentSettings } = State.proxy`）——其余全部设置（含凭据）进入 `settings`，**仅在导入端被白名单过滤**；`createBackupExportPayload`；`Blob([JSON.stringify(data, null, 2)], { type: "application/json" })`（**两空格缩进**）；`URL.createObjectURL` → 动态 `<a>`，`download = `fc2_enhanced_backup_${dateStr}.json``，`dateStr = new Date().toISOString().slice(0, 10)`（UTC 日期）；`anchor.click()`；**100 ms 后** `URL.revokeObjectURL(url)` + `anchor.remove()`；成功 log 返回 true，异常 `log$3.error("Export failed")` 返回 false。 |
| `async previewImportDetailed(file)` | L17262–17281 | `parseFile` 失败透传 `errorCode`；`historyCount = Repository.db.history.count()`；`preview = createBackupImportPreview({ payload, currentSettings: State.proxy, existingHistoryCount: historyCount })`；异常 → `{ ok: false, errorCode: "read_failed" }`。 |
| `async previewImport(file)` | L17282–17285 | 取 `.preview ?? null`（薄封装）。 |
| `async importDataDetailed(file)` | L17286–17309 | 预览失败 → `{ success: false, errorCode: previewResult.errorCode ?? "invalid_payload" }`；`applyImport(payload)` 成功后 `log$3.info("Backup imported", { diff: formatBackupImportDiff(diff) })`，返回 `{ success: true, preview }`；应用阶段异常 → `{ success: false, preview, errorCode: "apply_failed" }`。 |
| `async importData(file)` | L17310–17313 | 返回 `success` 布尔。 |
| `async applyImport(data)` | L17314–17327 | 设置：仅白名单键写入 `State.proxy[key]`；**`language` 特判**：字符串时先 `normalizeLocalePreference(value)`；历史：`Repository.db.transaction("rw", [Repository.db.history], async () => bulkPut(data.history))`（**整批覆盖式写入，不做时间戳比较**——比较已在 `normalizeUniqueRecords` 阶段完成）。 |

`const BackupService = AppContainer.register("backup-service", new BackupServiceImplementation())`（L17329）。

---

## 20. `class DragManager` —— FAB 拖拽（L17331–L17463）

字段（L17332–17342）：`container`、`trigger`、`onDragEndCallback`、`documentCleanup = []`、`currentConfig = { anchorX: "right", x: 20, anchorY: "bottom", y: 40 }`（**默认右下角，右 20px / 下 40px**）、`isDragging = false`、`hasMoved = false`、`startX/startY/startLeft/startTop`。

| 方法 | 行号 | 说明 |
|---|---|---|
| `constructor(container, trigger, onDragEndCallback)` | L17343–17348 | 保存引用后立即 `this.init()`。 |
| `init()` | L17349–17373 | 读 `GM_getValue(STORAGE_KEYS.FAB_POSITION)`（字符串 JSON）；有值 `JSON.parse` → `applyAnchor`，解析失败回落 `currentConfig`；无值 → 默认配置。监听：`trigger` 上 `mousedown`、`touchstart`（`{ passive: false }`）；**document** 上 `mousemove`/`touchmove`（`passive: false`）、`mouseup`/`touchend`；四个移除函数入 `documentCleanup`；`resize` → `applyAnchor(this.currentConfig)`（移除函数同样入栈）。 |
| `applyAnchor(config)` | L17374–17382 | 置 `currentConfig`；`transition = "none"`；`transform = "translate3d(0,0,0)"`；按 `anchorX` 写 `left`/`right`（另一侧 `"auto"`），按 `anchorY` 写 `top`/`bottom`（另一侧 `"auto"`），值 `config.x`/`config.y` + `px`。 |
| `getClientPos(e)` | L17383–17390 | `"touches" in e && e.touches.length > 0` → 取首个触摸点 `clientX/clientY`（无则 `{0,0}`）；否则鼠标事件 `clientX/clientY`。 |
| `onDragStart = (e)` | L17391–17408 | 非左键（`"button" in e && e.button !== 0`）忽略；`isDragging = true`、`hasMoved = false`；记录起点与 `getBoundingClientRect()` 的 `left/top`；`transition = "none"`；清 `right`/`bottom` 为 `auto`，写 `left/top` 为像素；`transform` 归零；`e.stopPropagation()`。 |
| `onDragMove = (e)` | L17409–17420 | 非拖拽直接 return；`e.cancelable` 时 `preventDefault()`；算 `dx/dy`，**任一维绝对值 > 5px 置 `hasMoved = true`**；`requestAnimationFrame` 内二次校验 `isDragging` 后写 `transform: translate3d(dxpx, dypx, 0)`（rAF 合帧）。 |
| `onDragEnd = ()` | L17421–17456 | 见下。 |
| `destroy()` | L17457–17462 | 执行全部 `documentCleanup` 并清空；移除 `trigger` 上的 `mousedown`/`touchstart`（**未 remove `touchstart` 的 options 差异，但同引用同类型可移除**）。 |

`onDragEnd` 细节（L17421–17456）：
1. `hasMoved` 为假 → `applyAnchor(this.currentConfig)`（**点击不移动时复位**，让 FAB 的 click 正常触发）。
2. 移动过：`const isRight = rect.left + rect.width / 2 > window.innerWidth / 2`；`isBottom = rect.top + rect.height / 2 > window.innerHeight / 2`（**按中心点判定吸附边**）。
3. `targetMargin = 20`（**吸附边距 20px**）；`targetTopPx = Math.min(innerHeight - rect.height - 20, Math.max(20, rect.top))`（**上下夹紧，防出屏**）。
4. `targetLeftPx = isRight ? innerWidth - rect.width - 20 : 20`（**水平只能贴左右 20px**，不可自由停靠）。
5. 过渡 `"all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)"`（**300 ms**）；写 `left/top`。
6. 保存配置：`{ anchorX: isRight ? "right" : "left", x: targetMargin, anchorY: isBottom ? "bottom" : "top", y: isBottom ? innerHeight - targetTopPx - rect.height : targetTopPx }`；`GM_setValue(STORAGE_KEYS.FAB_POSITION, JSON.stringify(config))`（**存 JSON 字符串**）。
7. `setTimeout(300)` 后若仍在拖拽则跳过，否则 `applyAnchor(config)`（**把像素位转换为锚点定位，抗窗口尺寸变化**）。
8. 最后调 `onDragEndCallback()`。

---

## 21. Vite preload 运行时（L17465–L17536）

- `scriptRel`（L17465–17467）：探测 `document.createElement("link").relList.supports("modulepreload")`，支持则 `"modulepreload"` 否则 `"preload"`。
- `assetsURL = (dep) => "/" + dep`（L17468）——**绝对根路径前缀 `/`**。
- `seen = {}`（L17468）——已注入依赖去重表。
- `__vitePreload(baseModule, deps, importerUrl)`（L17468–17536）：
  - 局部 `allSettled2` 把每个 promise 转 `{status, value|reason}`；
  - 读 CSP nonce：`document.querySelector("meta[property=csp-nonce]")`，取 `.nonce` 或 `getAttribute("nonce")`；
  - 对每个 dep：若 `dep in seen` 跳过；否则置 `seen[dep] = true`；`isCss = dep.endsWith(".css")`；
  - 已存在检测：`document.querySelector(`link[href="${dep}"]${cssSelector}`)`，`cssSelector` 为 `'[rel="stylesheet"]'`（CSS）或空串；
  - 创建 `<link>`：`rel = isCss ? "stylesheet" : scriptRel`；非 CSS 时 `as = "script"`；`crossOrigin = ""`；`href = dep`；有 nonce 则 `setAttribute("nonce", cspNonce)`；`document.head.appendChild`；
  - CSS 额外等待 `load`/`error`，错误信息 `Unable to preload CSS for ${dep}`；
  - `handlePreloadError(err)`：派发可取消事件 `new Event("vite:preloadError", { cancelable: true })`，挂 `e.payload = err`，`window.dispatchEvent(e)`；未被 `preventDefault` 则 `throw err`；
  - 最终 `promise.then(res => { 遍历 res，status === "rejected" 的逐个 handlePreloadError; return baseModule().catch(handlePreloadError); })`。
- 说明：这是 Vite 构建产物内联进 userscript 后的**动态 chunk 加载器**，`deps` 实际调用处均传 `void 0`（见下文 Tab 定义），故运行时主要走 `baseModule()` + 错误派发分支。

---

## 22. 设置面板 Tab 定义（L17538–L17603）

`createDataTabDefinition()`（L17538–17553）：
- `id: "data"`；`title/navLabel: t("tabData")`；`category: "sync"`；`entrypoints: ["sync-center"]`；`icon: IconDatabase`；
- `render: async (shadow, switchTab)` → `__vitePreload(async () => { const { renderDataTab } = await Promise.resolve().then(() => DataTab); return { renderDataTab }; }, void 0)` 后 `renderDataTab(shadow, switchTab)`；
- `onUnmount: async ()` → 同法取 `DataTab` 模块的 `onUnmount()`。

`createSettingsTabDefinition()`（L17554–17569）：`id: "settings"`、`t("tabSettings")`、`category: "configure"`、`entrypoints: ["quick-preferences"]`、`icon: IconSliders`；`render` **不接收参数**，调 `renderSettingsTab()`；有 `onUnmount`。

`createDebugTabDefinition()`（L17570–17585）：`id: "debug"`、标题/导航 `t("labelTechnicalLogs")`、`category: "diagnose"`、`entrypoints: ["support-bundle"]`、`icon: IconBolt`；`renderDebugTab()`；有 `onUnmount`。

`createAboutTabDefinition()`（L17586–17597）：`id: "about"`、`t("tabAbout")`、`category: "info"`、`entrypoints: []`、`icon: IconCircleInfo`；`renderAboutTab()`；**无 `onUnmount`**。

`getTabsConfig()`（L17598–17603）→ 固定顺序 `[data, settings, debug, about]`。

> 四个定义均**每次调用新建对象**（`getTabsConfig()` 每次返回新数组）。

---

## 23. 设置面板视图层（L17605–L17683）

常量与工厂：

| 符号 | 行号 | 说明 |
|---|---|---|
| `SETTINGS_PANEL_DEFAULT_TAB_ID = "data"` | L17605 | 默认入口 Tab。 |
| `createLoadingOverlay()` | L17606–17611 | `div.fc2-loading-overlay` > `div.fc2-loading-spinner` + `div.fc2-loading-text`，文本 `` `${t("labelLoading")}...` ``。 |
| `createErrorState(tabId)` | L17612 | `div.fc2-error-state`，文本 `` `${t("labelError")}: ${tabId}` ``。 |
| `createTabContentWrapper(tabId, element, isFullWidth)` | L17613–17620 | `div`，class `` `fc2-tab-content-wrapper${isFullWidth ? " full-width" : ""}` ``，属性 `data-tab=tabId`。 |
| `shouldInvalidateTabCache(currentTabId, nextTabId, hasCachedTab)` | L17621 | `currentTabId === nextTabId && hasCachedTab` —— **重复点击当前 Tab 即强制重建**。 |
| `resolveTabEnterDelay(hasOldContent, hasCachedTab)` | L17622 | `hasOldContent && hasCachedTab ? TIMING.UI_TRANSITION_FAST : 0`（缓存命中才等离场动画）。 |
| `waitForTabTransition(delay)` | L17623 | `new Promise(resolve => setTimeout(resolve, delay))`。 |
| `mkIcon(svg)` | L17625 | `UIUtils.icon(svg)`。 |
| `buildWorkspaceButtons(tabsConfig, onTabSelect)` | L17626–17638 | 每个 Tab 一个 `button`，class `"fc2-enh-tab-btn fc2-enh-workspace-btn"`，`data-tab=tab.id`、`data-settings-category=tab.category`，`onclick → onTabSelect(tab.id)`，内容 = 图标 + `tab.navLabel`。 |
| `createSettingsPanelView({ tabsConfig, onTabSelect, onHide })` | L17639–17683 | 见下。 |

`createSettingsPanelView` DOM 树（**全部 CSS 类名/ID 清单**）：
- `panel` = `div#<DOM_IDS.SETTINGS_HOST>`，class `is-hidden`（L17644–17647）。
- `container` = `div#<DOM_IDS.SETTINGS_CONTAINER>`；`shadow = container.attachShadow({ mode: "open" })`（L17648–17649）。
- shadow 内先插 `<style>`：`h("style", {}, getComponentStyles(Config.CLASSES))`（L17650）。
- `header` `div.fc2-enh-settings-header`（L17651–17664）：
  - `div.fc2-enh-settings-heading` > `h2` 文本 `t("managementCenter") || "Management Center"`；
  - `div.fc2-header-actions` > `button.close-btn`（`onclick → onHide()`，`title = t("btnCancel") || "Close"`）内含 `IconXmark`。
- `workspaceNav` = `div.fc2-enh-settings-primary-nav#tab-buttons`，子节点为 `...buildWorkspaceButtons(...)`（L17665–17669）。
- `contentArea` = `div.fc2-enh-settings-content#<DOM_IDS.TAB_CONTENT>`（L17670–17673）。
- `body` = `div.fc2-enh-settings-body` > (`workspaceNav`, `contentArea`)（L17674）。
- `panelInner` = `div.fc2-enh-settings-panel.has-shadow-isolate` > (`header`, `body`)（L17675）。
- `backdrop` = `div.enh-modal-backdrop`，`onclick → onHide()`（L17676–17679）。
- `shadow.append(backdrop, panelInner)`；`panel.appendChild(container)`；返回 `{ panel, shadow }`（L17680–17682）。

> 结构语义：宿主 `#fc2-settings-host` 仅包一个空 `#fc2-settings-container`，**真正 UI 全在 open shadow root 内**（隔离站点样式），backdrop 与 panel 都位于 shadow 内、以绝对定位覆盖。

---

## 24. 待处理导航意图（L17685–L17702）

- `let pendingIntent = null`（L17685，模块级）。
- `setPendingSettingsNavigationIntent(intent)`（L17686–17688）：`pendingIntent = intent ? { ...intent } : null`（浅拷贝）。
- `consumePendingSettingsNavigationIntent(targetTab)`（L17689–17696）：无 intent 或 `pendingIntent.targetTab !== targetTab` → `null`；否则**取出并清空**（一次性消费）。
- `resolveSettingsFocusGroupsFromIntent(intent)`（L17697–17702）：仅当 `intent.targetTab === "settings" && intent.presetKey === "quick-preferences"` 时返回 `["appearance", "card-actions", "enhancements"]`；否则 `[]`。即「快捷偏好」入口会滚动/高亮这三组。

---

## 25. `class SettingsPanelControllerImpl`（L17704–L17920）

`const log$2 = Logger.scope("Settings")`（L17704）。字段（L17706–17717）：`tabsConfig`、`panel = null`、`shadow = null`、`currentTab = SETTINGS_PANEL_DEFAULT_TAB_ID`、`isSwitching = false`、`pendingTabId = null`、`pendingMountTimer = null`、`switchToken = 0`、`tabCache = new Map()`、`overlay = { close: () => this.hide() }`。

| 方法 | 行号 | 说明 |
|---|---|---|
| `show(activeTabId)` | L17718–17730 | `ensurePanel()`；`initialTabId = resolveInitialTabId(activeTabId)`；**仅当** `panel` 含 `is-hidden` 或 `currentTab !== initialTabId` 时才：移除 `is-hidden`、`document.body.classList.add("fc2-settings-open")`、`document.addEventListener("keydown", handleKeyDown)`、`OverlayStack.push(this.overlay)`、`emit(AppEvents.PANEL_OPENED, {})`、`void this.switchTab(initialTabId)`。 |
| `render(activeTabId)` | L17731–17733 | 别名 → `show`。 |
| `hide(event)` | L17734–17752 | 有 event 则 `preventDefault` + `stopPropagation`；加 `is-hidden`、去 body 类、移除 keydown；清 `pendingMountTimer`（`window.clearTimeout`）；**`switchToken += 1`**（使在途挂载失效）、`isSwitching = false`、`pendingTabId = null`；`OverlayStack.remove(this.overlay)`；`emit(AppEvents.PANEL_CLOSED, {})`。 |
| `clearCache()` | L17753–17755 | `tabCache.clear()`。 |
| `get currentTabId()` | L17756–17758 | 返回 `currentTab`。 |
| `async switchTab(tabId, intent)` | L17759–17805 | 见下。 |
| `handleKeyDown = (event)` | L17806–17816 | 面板不可见直接 return；`(ctrlKey \|\| metaKey) && key === "s"` → `preventDefault()` + `saveAndClose()`；`key === "Escape"` → `preventDefault()` + `hide()`。 |
| `saveAndClose()` | L17817–17820 | `Toast.show(t("alertSettingsSaved"), "success")` 后 `hide()`（**设置本就是即时写入，此处只是提示**）。 |
| `ensurePanel()` | L17821–17833 | 已有 `panel && shadow` 直接返回；否则 `createSettingsPanelView({ tabsConfig, onTabSelect: tabId => void this.switchTab(tabId), onHide: event => this.hide(event) })`，赋值并 `document.body.appendChild(this.panel)`（**懒挂载，只挂一次**）。 |
| `resolveInitialTabId(activeTabId)` | L17834–17839 | 有值用之，否则 `SETTINGS_PANEL_DEFAULT_TAB_ID`。 |
| `getContentContainer()` | L17840–17842 | `shadow?.getElementById(DOM_IDS.TAB_CONTENT) ?? null`（**在 shadow 内按 id 查**）。 |
| `updateNavigationState(tabId)` | L17843–17847 | `shadow.querySelectorAll(".fc2-enh-workspace-btn")`，按 `button.dataset.tab === tabId` `toggle("active", ...)`。 |
| `unmountTab(tabDef)` | L17848–17855 | 无 `onUnmount` 或无 shadow 直接 return；`try/catch` 包裹，出错 `log$2.warn(`Tab unmount error: ${tabDef.id}`, error)`。 |
| `async renderTabContent(tabDef, tabId, contentContainer)` | L17856–17863 | 清空容器 → 插入 loading overlay → `await tabDef.render(this.shadow, nextTabId => this.switchTab(nextTabId))` → `createTabContentWrapper(tabId, element, Boolean(tabDef.isFullWidth))` → 写入 `tabCache` → 返回。 |
| `mountTabContent(contentContainer, content, tabId, enterDelay, token)` | L17864–17888 | 见下。 |
| `handleTabRenderError(tabId, contentContainer, error, token)` | L17889–17895 | `log$2.error(`Failed to render tab: ${tabId}`, error)`；清容器 → `createErrorState(tabId)`；`Toast.show(`${t("labelError")}: ${tabId}`, "error")`；`finishSwitchCycle(token)`。 |
| `finishSwitchCycle(token)` | L17896–17906 | token 不匹配直接 return；`isSwitching = false`；取 `pendingTabId` 并清空；**若 `nextTabId && nextTabId !== currentTab`** 则 `void this.switchTab(nextTabId)`（兑现切换期间排队的请求）。 |

`switchTab` 细节（L17759–17805）：
1. `ensurePanel()`。
2. **切换中**：记 `pendingTabId = tabId`；有 intent 则 `setPendingSettingsNavigationIntent({ ...intent, targetTab: tabId })`；return（**不排队多份内容，只留最后一次意图**）。
3. 有 intent 先写入 pending。
4. `shouldInvalidateTabCache(currentTab, tabId, tabCache.has(tabId))` 为真 → `tabCache.delete(tabId)`（重复点击当前 Tab 强制重建）。
5. 查 `previousTab` / `nextTab`；`!nextTab || !shadow` → return。
6. `token = ++switchToken`；`isSwitching = true`；`pendingTabId = null`。
7. 取 `contentContainer`，缺失 → `log$2.error("Tab content container not found")` + `finishSwitchCycle(token)` + return。
8. `unmountTab(previousTab)`；旧内容 `oldContent.classList.add("fc2-leaving")`；`updateNavigationState(tabId)`。
9. `content = tabCache.get(tabId)`；**未命中**时若存在旧内容先 `await waitForTabTransition(TIMING.UI_TRANSITION_FAST)`（等待离场），再 `await renderTabContent(...)`。
10. `enterDelay = resolveTabEnterDelay(Boolean(oldContent), tabCache.has(tabId))`；`mountTabContent(...)`。
11. catch → `handleTabRenderError(...)`。

`mountTabContent` 细节（L17864–17888）：先清旧 `pendingMountTimer`；`window.setTimeout(..., enterDelay)` 内：token 失配或 panel/shadow 缺失 → return；清容器；`content.classList.remove("fc2-entering", "fc2-leaving")`；append；**双层 `requestAnimationFrame`** 后再次校验 token → `content.classList.add("fc2-entering")`、`currentTab = tabId`、`Storage.set(STORAGE_KEYS.LAST_SETTINGS_TAB, tabId)`、`finishSwitchCycle(token)`。

单例与事件接线（L17908–17920）：
- `createSettingsPanelController({ tabsConfig = getTabsConfig() } = {})` → `new SettingsPanelControllerImpl(tabsConfig)`。
- `const SettingsPanel = createSettingsPanelController()`。
- `CoreEvents.on(AppEvents.OPEN_SETTINGS, () => SettingsPanel.show())`。
- `CoreEvents.on(AppEvents.LANGUAGE_CHANGED, () => { SettingsPanel.clearCache(); if (!document.body.classList.contains("fc2-settings-open")) return; void SettingsPanel.switchTab(SettingsPanel.currentTabId); })` —— **语言切换后强制重建当前 Tab 文案**。

---

## 26. QuickBar 快捷栏（L17922–L18000）

`const log$1 = Logger.scope("QuickBar")`（L17922）。

常量与纯函数：

| 符号 | 行号 | 说明 |
|---|---|---|
| `QUICKBAR_TOGGLE_PROPS = ["hideViewed", "hideNoMagnet", "hideCensored", "isSelectionMode"]` | L17923 | 四个布尔开关型按钮。 |
| `QUICKBAR_SYNC_SUCCESS_DOT_DURATION_MS = TIMING.TOAST_DEFAULT_DURATION` | L17924 | 成功绿点展示时长（复用 toast 时长常量）。 |
| `isQuickBarToggleProp(prop)` | L17925 | `includes` 判定。 |
| `getQuickBarSuccessDotRemainingMs(syncStatus, lastSyncResult, now = Date.now())` | L17926–17935 | 非 `SUCCESS` 或无 `completedAt` → `0`；`Date.parse` 为 NaN → `0`；否则 `Math.max(0, DURATION - (now - completedAt))`。 |
| `shouldShowQuickBarSyncDot(syncMode, syncStatus, lastSyncResult, now)` | L17936–17944 | `syncMode === "none"` 或 `IDLE` → `false`；`SUCCESS` → 剩余时长 `> 0`；其它（syncing/error/conflict）→ `true`。 |
| `formatQuickBarFilterTitle(baseTitle, count)` | L17945 | `count > 0 ? `${baseTitle} (${count})` : baseTitle`。 |
| `applyQuickBarFilterCountUpdate(actions, counts)` | L17946–17957 | 跳过 `isSelectionMode`；`actions.querySelector(`[data-prop="${prop}"]`)`；`baseTitle` 优先 `data-base-title` 再 `data-title`；同步写 `data-title`、`aria-label`、`title` 三个属性（**保证 tooltip 与无障碍一致**）。 |
| `readQuickBarFilterCountsFromBody()` | L17958–17962 | 从 `document.body.dataset` 读 `fc2HideViewedCount`、`fc2HideNoMagnetCount`、`fc2HideCensoredCount`，`Number(x \|\| 0)`。 |
| `applyQuickBarStateChange(elements, change, state)` | L17963–17983 | 见下。 |
| `createQuickBarButton(iconSvg, title, prop, onClick)` | L17984–18006 | 见下。 |
| `createQuickBarView()` | L18007–18054 | 见下。 |

`applyQuickBarStateChange`（L17963–17983）：
- 取 `elements.trigger.querySelector(".fc2-sync-dot")`；
- 计算 `nextSyncMode`/`nextSyncStatus`/`nextSyncResult`（按 `change.prop` 是否为对应字段做覆盖，否则取 `state` 值）；
- `change.prop === "syncStatus"` → `dot.className = `fc2-sync-dot ${String(change.value)}``（**类名直接承载状态**）；
- 三字段任一变更 → `dot.style.display = shouldShowQuickBarSyncDot(...) ? "block" : "none"`；
- `syncStatus` 变更 → `elements.syncButton.classList.toggle("active", value === "syncing")`；
- 开关型 prop → 对应按钮 `classList.toggle("active", !!change.value)`。

`createQuickBarButton(iconSvg, title, prop, onClick)`（L17984–18006）：
- `appState = State.proxy`；
- class `` `fc2-fab-btn ${prop && appState[prop] ? "active" : ""}` ``；属性 `data-title`、`data-base-title`、`title`；有 `prop` 时附 `data-prop`；
- `onclick`：`preventDefault()` + `stopPropagation()`；**有 prop → 直接 `appState[prop] = !appState[prop]` 并 return**（依赖状态代理的 setter 触发 UI 更新，不走 `applyQuickBarStateChange` 的直接路径）；否则调 `onClick?.()`；
- 内容 `UIUtils.icon(iconSvg)`。

`createQuickBarView()`（L18007–18054）：
- `container` `div.fc2-fab-container`；`actions` `div.fc2-fab-actions`。
- `syncButton` = `createQuickBarButton(IconRotate, t("labelSyncing"), null, cb)`，cb 逻辑：
  1. `State.proxy.syncMode === "none"` → `Toast.show(t("syncModeNone"), "info")` + `SettingsPanel.show("data")`；
  2. `syncStatus === "syncing"` → `Toast.show(t("labelSyncing"), "info")`；
  3. 否则 `void SyncService.performSync(true).catch(() => void 0)`（**手动同步，吞掉 rejection**）。
- `actions.append(...)` 顺序：syncButton → `IconEyeSlash`/`t("optionHideViewed")`/`"hideViewed"` → `IconMagnet`/`t("optionHideNoMagnet")`/`"hideNoMagnet"` → `IconBan`/`t("optionHideCensored")`/`"hideCensored"` → `IconListUl`/`t("labelSelectionMode")`/`"isSelectionMode"` → `IconGear`/`t("tabSettings")`/null（→ `SettingsPanel.show()`）→ `IconArrowUp`/`t("btnBackToTop")`/null（→ `window.scrollTo({ top: 0, behavior: "smooth" })`）。
- `trigger` = `button.fc2-fab-trigger`，`aria-label = t("btnMoreOptions")`，内含 `UIUtils.icon(IconPlus)` + `div` class `` `fc2-sync-dot ${State.proxy.syncStatus}` ``，`style.display` 由 `shouldShowQuickBarSyncDot(...)` 决定。
- `applyQuickBarFilterCountUpdate(actions, readQuickBarFilterCountsFromBody())`（初始计数注入）。
- `container.append(actions, trigger)`；返回 `{ container, actions, trigger, syncButton }`。

`class QuickBarService`（L18055–…，本区间止于 L18100）：
- 字段：`container = null`、`hostWrapper = null`、`documentCleanup = []`、`serviceCleanup = []`、`syncDotHideTimer = null`。
- `async onInit()`（L18061–18066）：`log$1.debug("Initializing QuickBar")` → `cleanupServiceListeners()` → `render()` → `bindGlobalEvents()`。
- `onCleanup()`（L18067–18071）：`cleanupDocumentListeners()` → `cleanupServiceListeners()` → `unmount()`。
- `bindGlobalEvents()`（L18072–18089）注册三个服务级监听：`LANGUAGE_CHANGED` → `MenuService.register()` + `this.render()`（**重建菜单与快捷栏**）；`PANEL_OPENED` → `container.style.display = "none"`；`PANEL_CLOSED` → `container.style.display = ""`。
- `cleanupDocumentListeners()`（L18090–18094）：`clearSyncDotHideTimer()` + 逐个执行 `documentCleanup` 并清空。
- `clearSyncDotHideTimer()`（L18095–18100）：有则 `clearTimeout` 并置 `null`（**绿点自动隐藏定时器**）。

> 本区间在 `clearSyncDotHideTimer` 处结束（L18000），`render()` / `unmount()` / `cleanupServiceListeners()` 落在下一区间。

---

## 27. 本区间符号总表（速查）

### 类
`WebDAVClient`(16012) · `WebDAVProviderImpl`(16135) · `SyncAccessGateway`(16356) · `SyncExecutor`(16387) · `SyncRecoveryActions`(16430) · `SyncLockCoordinator`(16465) · `SyncScheduler`(16496) · `PerformanceMonitorImpl`(16608) · `SyncServiceImplementation`(16679) · `CleanupServiceImplementation`(16745) · `MenuServiceImplementation`(16787) · `MigrationServiceImplementation`(16890) · `BackupServiceImplementation`(17220) · `DragManager`(17331) · `SettingsPanelControllerImpl`(17705) · `QuickBarService`(18055)

### 常量 / 单例
`log$b..log$1`(16011–17922，共 12 个 scope logger) · `extractWebDAVEtag`(16066) · `createWebDAVProvider`(16342) · `WebDAVProvider`(16345) · `getActiveSyncProvider`(16347) · `getSupabaseAuthProvider`(16353) · `getWebDAVTestProvider`(16354) · `syncLockCoordinator`(16493) · `SYNC_LOCK_NAME="fc2_sync_lock"`(16464) · `createSyncServiceDependencies`(16573) · `MAX_HISTORY=200`(16606) · `roundMetric`(16607) · `PerformanceMonitor`(16677) · `SyncService`(16742) · `CleanupService`(16784 注册) · `MenuService`(16819) · `MIGRATION_VERSION_KEY`(16886) · `LEGACY_HISTORY_KEY`(16887) · `LEGACY_CACHE_KEY`(16888) · `TARGET_VERSION=1`(16889) · `MigrationService`(16990 注册) · `BACKUP_FORMAT_VERSION=4`(16992) · `ALLOWED_BACKUP_SETTINGS_KEYS`(16993) · `createBackupExportPayload`(17018) · `filterImportedSettings`(17028) · `VALID_HISTORY_STATUSES`(17038) · `parseTimestamp`(17039) · `normalizeBinaryFlag`(17051) · `getRecordTimestamp`(17052) · `shouldReplaceImportedRecord`(17055) · `normalizeHistoryItem`(17058) · `normalizeUniqueRecords`(17078) · `normalizeBackupPayload`(17092) · `parseBackupTimestamp`(17103) · `classifyBackupPayload`(17115) · `parseBackupContentWithMetadataDetailed`(17142) · `buildBackupImportDiff`(17153) · `createBackupImportPreview`(17177) · `defaultTranslate`(17189) · `formatBackupImportDiff`(17204) · `BackupService`(17329) · `scriptRel`(17465) · `assetsURL`(17468) · `seen`(17468) · `__vitePreload`(17468) · `createDataTabDefinition`(17538) · `createSettingsTabDefinition`(17554) · `createDebugTabDefinition`(17570) · `createAboutTabDefinition`(17586) · `getTabsConfig`(17598) · `SETTINGS_PANEL_DEFAULT_TAB_ID="data"`(17605) · `createLoadingOverlay`(17606) · `createErrorState`(17612) · `createTabContentWrapper`(17613) · `shouldInvalidateTabCache`(17621) · `resolveTabEnterDelay`(17622) · `waitForTabTransition`(17623) · `mkIcon`(17625) · `buildWorkspaceButtons`(17626) · `createSettingsPanelView`(17639) · `pendingIntent`(17685) · `setPendingSettingsNavigationIntent`(17686) · `consumePendingSettingsNavigationIntent`(17689) · `resolveSettingsFocusGroupsFromIntent`(17697) · `createSettingsPanelController`(17908) · `SettingsPanel`(17912) · `QUICKBAR_TOGGLE_PROPS`(17923) · `QUICKBAR_SYNC_SUCCESS_DOT_DURATION_MS`(17924) · `isQuickBarToggleProp`(17925) · `getQuickBarSuccessDotRemainingMs`(17926) · `shouldShowQuickBarSyncDot`(17936) · `formatQuickBarFilterTitle`(17945) · `applyQuickBarFilterCountUpdate`(17946) · `readQuickBarFilterCountsFromBody`(17958) · `applyQuickBarStateChange`(17963) · `createQuickBarButton`(17984) · `createQuickBarView`(18007)

### GM / Storage 键
`STORAGE_KEYS.WEBDAV_URL`、`WEBDAV_USER`、`WEBDAV_PASS`、`WEBDAV_PATH`、`WEBDAV_LAST_ETAG`、`WEBDAV_SYNC_LOCK`、`LAST_SYNC_TS`、`LAST_AUTO_SYNC_TS`、`FAB_POSITION`、`LAST_SETTINGS_TAB`；字面量 `"migration_version"`、`"history_v1"`、`"magnet_cache_v1"`。

### DOM ID / 选择器
`DOM_IDS.SETTINGS_HOST`、`DOM_IDS.SETTINGS_CONTAINER`、`DOM_IDS.TAB_CONTENT`；`#tab-buttons`；`.fc2-enh-workspace-btn`、`.fc2-tab-content-wrapper`、`.fc2-sync-dot`、`[data-prop="…"]`、`link[href="…"]`、`meta[property=csp-nonce]`；`document.body.dataset.fc2HideViewedCount / fc2HideNoMagnetCount / fc2HideCensoredCount`。

### CSS 类名（本区间新增/引用）
`fc2-loading-overlay`、`fc2-loading-spinner`、`fc2-loading-text`、`fc2-error-state`、`fc2-tab-content-wrapper`、`full-width`、`fc2-leaving`、`fc2-entering`、`fc2-enh-tab-btn`、`fc2-enh-workspace-btn`、`active`、`is-hidden`、`fc2-enh-settings-header`、`fc2-enh-settings-heading`、`fc2-header-actions`、`close-btn`、`fc2-enh-settings-primary-nav`、`fc2-enh-settings-content`、`fc2-enh-settings-body`、`fc2-enh-settings-panel`、`has-shadow-isolate`、`enh-modal-backdrop`、`fc2-settings-open`（body）、`fc2-fab-container`、`fc2-fab-actions`、`fc2-fab-btn`、`fc2-fab-trigger`、`fc2-sync-dot`。

### 正则
`/etag:\s*(.*)/i`（ETag 提取，两处）· `/"/g`（去引号）· `/\/$/`（去尾斜杠，三处：`createWebDAVTarget`、`ensureDirectory`、`test`）· `new RegExp(`{${paramKey}}`, "g")`（占位符替换）· `` `[data-prop="${prop}"]` ``（属性选择器）· `` `link[href="${dep}"]` ``。

### UI/事件/存储文案键（i18n key）
`alertSyncLockActive`、`syncSummaryUpToDate`、`alertAlreadyUpToDate`、`syncErrorWebdav`、`alertWebDAVSyncError`、`syncSummaryConflictRetry`、`syncConflictWebdavRetry`、`labelSyncing`、`alertWebDAVSyncSuccess`、`syncErrorNoProvider`、`syncErrorLocked`、`alertSyncLocked`、`alertPushAllQuery`、`alertPullAllQuery`、`menuOpenSettings`、`tabData`、`tabSettings`、`tabAbout`、`labelTechnicalLogs`、`managementCenter`、`btnCancel`、`labelLoading`、`labelError`、`alertSettingsSaved`、`optionHideViewed`、`optionHideNoMagnet`、`optionHideCensored`、`labelSelectionMode`、`btnBackToTop`、`btnMoreOptions`、`syncModeNone`、`backupSettingsAdded`、`backupSettingsChanged`、`backupHistoryRowsWithCurrent`、`backupChangedKeys`。

### 魔法数字 / 阈值 / 默认值
| 值 | 位置 | 含义 |
|---|---|---|
| `3e4` = 30000 ms | 16025 | WebDAV 请求超时 |
| `1e4` = 10000 ms | 16107 | WebDAV 时间戳锁窗口 |
| `Depth: "0"` | 16038 / 16322 | PROPFIND 只看自身条目 |
| `version: 2` | 16087 | 同步文件格式版本 |
| `BACKUP_FORMAT_VERSION = 4` | 16992 | 备份格式版本 |
| `TARGET_VERSION = 1` | 16889 | 迁移版本 |
| `0`（迁移默认版本） | 16897 | `Storage.get(MIGRATION_VERSION_KEY, 0)` |
| `MAX_HISTORY = 200` | 16606 | 性能记录环形上限 |
| `*100 / 100` | 16607 | 指标两位小数 |
| `30d` = 2592000000 ms | 16746 | 墓碑保留期 |
| `5e3` = 5000 ms | 16754 | 启动后延迟 GC |
| `interval === -1` | 16536 | 自动同步关闭 |
| `interval === 0` | 16537 | 实时（debounce）模式 |
| `interval * 60 * 1e3` | 16548 | 分钟 → 毫秒节流窗口 |
| `{ anchorX: "right", x: 20, anchorY: "bottom", y: 40 }` | 17336 | FAB 默认位置 |
| `5`（px） | 17415 | 拖拽位移判定阈值 |
| `targetMargin = 20` | 17429 | 吸附边距 |
| `0.3s cubic-bezier(0.25, 0.8, 0.25, 1)` | 17435 | 吸附动画 |
| `300` ms | 17449 | 吸附后重排锚点延时 |
| `100` ms | 17254 | 导出后 revokeObjectURL 延时 |
| `JSON.stringify(data, null, 2)` | 17244 | 备份两空格缩进 |
| `setTimeout(..., 0)`/`TIMING.UI_TRANSITION_FAST` | 17622 | Tab 进出场延时 |

### 接口 URL / 端点（WebDAV 全量）
本区间无硬编码远端域名；URL 全部由用户配置拼接：
- 基址：`State.proxy.webdavUrl`（去尾 `/`）。
- 资源：`` `${baseUrl}/${webdavPath}${useGzip ? ".gz" : ""}` ``（`createWebDAVTarget`, L16078–16081）。
- 目录探测/创建：逐级 `${baseUrl}/seg1/seg2/...`，`PROPFIND`(Depth 0) + `MKCOL`。
- 连通性测试：`` `${webdavUrl 去尾斜杠}/` ``，`PROPFIND`(Depth 0)。
- 方法清单：**GET**（读，blob/text）、**HEAD**（取 ETag）、**PUT**（写，`Content-Type` + 可选 `If-Match`）、**PROPFIND**（深度 0 存在性）、**MKCOL**（建目录）。**未使用 DELETE / MOVE / COPY / LOCK / UNLOCK / OPTIONS**。

---

## 28. 关键机制小结（供产品文档直接引用）

1. **WebDAV 同步算法**：HEAD 取 ETag → 与 `WEBDAV_LAST_ETAG` 及本地脏计数比对决定是否跳过 → GET 取远端（gzip 则先解压）→ `MergeEngine.merge(local, remote, preferRemote)` → 带 `If-Match` 的 PUT（gzip 压缩）→ 成功则清脏、回写合并结果、记 ETag 与 `LAST_SYNC_TS`。412 视为「远端已被他人改写」，先记冲突态再以 `forceRefresh=true`、`retryOnConflict=false` 重跑一次，避免死循环。
2. **三重并发防护**：`WebDAVProviderImpl.isSyncing`（实例级）→ `acquireWebDAVSyncLock`（GM 时间戳，10 s）→ `navigator.locks`（跨标签页 Web Locks，名 `fc2_sync_lock`，`ifAvailable`）。锁释放统一写 `0`。
3. **同步调度**：三种模式由 `syncInterval` 编码——`-1` 关闭、`0` 实时 debounce、`>0` 分钟级节流（`LAST_AUTO_SYNC_TS` 仅在成功后推进）。触发源是 `HISTORY_CHANGED` 与 `COLLECTION_UPDATED` 两个事件 + 启动后一次性 `SYNC_INIT_DELAY` 首同步。
4. **备份格式 v4**：`{ appName, version:4, timestamp:number, settings, history[] }`；**导入端 23 键白名单**（排除全部 WebDAV 凭据）；导出仅剥 `syncStatus`；历史记录字段 `{ id, status∈{watched,downloaded}, timestamp, updated_at(ISO), is_deleted(0|1), sync_dirty(0|1) }`；去重规则「同 id 取时间戳更新者」，时间戳取 `updated_at ?? timestamp ?? now`。
5. **迁移 v1→v2**：读 `history_v1`（number/string/object 混合数组）与 `magnet_cache_v1`（`{id:{v:"magnet:?",t:ts}}` 映射），归一后 `bulkPut`，**成功才写 `migration_version=1`**；损坏 JSON 直接清键放过（不阻塞启动）。
6. **清理策略**：启动 5 s 后跑一次维护；软删记录满 30 天物理清除，随后 `Repository.runGC()`。
7. **UI 架构**：设置面板为「单例控制器 + Shadow DOM + Tab 缓存 + token 化切换」；四个 Tab（data/settings/debug/about）以 `__vitePreload` 懒加载模块；切换用 `fc2-leaving` / `fc2-entering` 类配合 `TIMING.UI_TRANSITION_FAST` 做进出场，双 rAF 保证动画起始帧。快捷键 `Ctrl/Cmd+S` 保存关闭、`Esc` 关闭、`s` 打开设置。
8. **QuickBar**：FAB 展开式操作区，含手动同步（带状态点：绿点仅在成功后 `TOAST_DEFAULT_DURATION` 内显示）、三个列表过滤开关 + 选择模式开关（计数以 `baseTitle (n)` 形式写回三个属性）、设置入口、回到顶部；面板打开时整体隐藏。拖拽由 `DragManager` 负责，吸附左右并持久化到 `FAB_POSITION`（JSON），默认右下 20/40 px。
