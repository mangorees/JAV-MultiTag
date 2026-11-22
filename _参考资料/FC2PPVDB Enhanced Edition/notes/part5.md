# FC2PPVDB Enhanced Edition — 区间笔记 part5（L8001–L10000）

> 文件：`FC2PPVDB Enhanced Edition/FC2PPVDB Enhanced Edition.user.js`（19966 行）
> 本区间主题：Dexie DB 收尾 + 双层缓存/负缓存 + DataService（GC）+ PageContext + 4 个站点适配器（fc2ppvdb / fc2db / fd2ppv / fc2cmadb / supjav 起始）+ i18n 三语字典 + ScraperQueue 退避 + 三个 Provider + ScraperService。

---

## 0. 依赖的外部常量（本区间大量引用，行号在区外，先固定取值）

| 常量 | 值 | 定义行 |
|---|---|---|
| `DATABASE.NAME` | `"fc2_enhanced_db"` | L99-L101 |
| `CACHE.MEMORY_MAX_SIZE` | `1e3`（FIFO 淘汰阈值） | L103 |
| `CACHE.MEMORY_EXPIRATION_MS` | `5 * 60 * 1e3` = 300000（5 分钟） | L104 |
| `CACHE.EXPIRATION_MS` | `14 * 24 * 60 * 60 * 1e3` = 1209600000（14 天） | L105 |
| `CACHE.PREVIEW_MAX_SIZE` | `5` | L106 |
| `CACHE.NEGATIVE_MAGNET_EXPIRATION_MS` | `12 * 60 * 60 * 1e3` = 43200000（12 小时） | L107 |
| `NETWORK.CHUNK_SIZE` | `16` | L160 |
| `NETWORK.MAX_RETRIES` | `3` | L161 |
| `NETWORK.TIMEOUT_MS` | `1e4` | L162 |
| `NETWORK.HEALTH_CHECK_TIMEOUT` | `5e3` | L163 |
| `TIMING.MAGNET_BASE_DELAY_MS` | `800` | L169 |
| `TIMING.MAGNET_RANDOM_DELAY_MS` | `3e3` | L181 |
| `TIMING.CLOUDFLARE_BACKOFF_MS` | `6e4`（60s） | L182 |
| `TIMING.FD2_BACKOFF_MS` | `3e5`（5min） | L183 |
| `TIMING.RATE_LIMIT_BACKOFF_MS` | `6e4`（60s） | L184 |
| `TIMING.OCILI_DELAY_MS` | `2e3` | L185 |
| `TIMING.OCILI_RANDOM_DELAY_MS` | `2e3` | L186 |
| `TIMING.ACTRESS_BASE_DELAY_MS` | `1500` | L187 |
| `TIMING.ACTRESS_RANDOM_DELAY_MS` | `1500` | L188 |
| `TIMING.POLITE_DELAY_MS` | `200` | L189 |
| `TIMING.MAX_BACKOFF_MS` | `6e5`（10min，退避上限） | L196 |
| `TIMING.PREVIEW_JITTER_MS` | `500` | L197 |
| `CLOUDFLARE_INDICATORS` | `["Just a moment...","Checking your browser","Attention Required!","Cloudflare"]` | L199 |
| `PREVIEW_BLACKLIST` | `["moechat_ads.jpg","mc.yandex.ru","linglan_ad1.jpg"]` | L239 |
| `PATTERNS.FC2_PPV_PREFIX` | `"FC2-PPV-"` | L264 |
| `PATTERNS.FD2PPV_SELLER_MARKER` | `"賣家"` | L268 |
| `DEFAULT_LOCALE` | `"en-US"` | L834 |
| `Config.SCRAPER_URLS` | `SUKEBEI_SEARCH` / `OCILI_SEARCH` / `PAIPANCON_DETAIL` / `PAIPANCON_BASE` | L225-L230 |
| `EXTERNAL_URLS` | `FOURHOI_COVER`=`https://fourhoi.com/fc2-ppv-{id}/cover.jpg`、`PAIPANCON_COVER`=`https://paipancon.com/fc2daily/data/FC2-PPV-{id}/cover.jpg`、`FD2PPV`=`https://fd2ppv.cc/articles/{id}` | L205-L224 |

> 注意：`Config.SCRAPER_URLS` 是 L824 `Config` 对象上的属性名（`SCRAPER_URLS` 本体在 L225）。

---

## 1. Dexie 数据库定义（收尾段） — L8001-L8006

`class FC2Database extends Dexie` 的**类体起点在区外 L7991**，本区间只包含 `version(8)` 的尾部与闭合：

- **L7991-7993**：`class FC2Database extends Dexie`，字段声明 `history; cache;`
- **L7996 `this.version(6).stores({...})`**：`history: "&id, timestamp, status, updated_at, is_deleted, sync_dirty, retry_count, [is_deleted+timestamp], [sync_dirty+updated_at], [status+is_deleted], [retry_count+sync_dirty]"`；`cache: "&id, timestamp"`
- **L8000-L8004 `this.version(8).stores({...})`**：`history` 与 `cache` 同 v6；新增 `itemDetails: null` → `null` 在 Dexie 语义中表示**删除该表**（v8 是对旧 `itemDetails` 表的清理迁移）。v7 未定义，Dexie 允许跳号。
- **L8001**（本区间首行）即 v8 `history` 索引串；**L8003** `itemDetails: null`；**L8004-8006** 闭合。

**表清单（最终态）**

| 表 | 主键 | 索引 |
|---|---|---|
| `history` | `&id`（字符串 ID 主键） | `timestamp`, `status`, `updated_at`, `is_deleted`, `sync_dirty`, `retry_count`, 复合 `[is_deleted+timestamp]`, `[sync_dirty+updated_at]`, `[status+is_deleted]`, `[retry_count+sync_dirty]` |
| `cache` | `&id` | `timestamp` |
| ~~`itemDetails`~~ | — | v8 置 `null` 删除 |

`history` 复合索引是同步/GC 的设计基石：`[is_deleted+timestamp]` 支撑"取未删列表 + 按时间"，`[sync_dirty+updated_at]` 支撑"取脏行推送云端"，`[retry_count+sync_dirty]` 支撑"重试队列"。

---

## 2. 缓存层（内存 + IndexedDB 两级） — L8008-L8174

### 2.1 `class QueryCache` — L8008-L8022

字段：`cache = new Map()`、`version = 0`。

| 方法 | 行号 | 行为 |
|---|---|---|
| `get(key)` | L8011-L8014 | 取 `entry`，仅当 `entry.version === this.version` 返回 `entry.data`，否则 `null` |
| `set(key, data)` | L8015-L8017 | 写入 `{ data, version: this.version }` |
| `invalidate()` | L8018-L8021 | `cache.clear()` + `version++`；`version >= Number.MAX_SAFE_INTEGER` 时回绕为 `0` |

**设计要点**：不是逐键删，而是**代际版本号（generation counter）**式失效——旧代条目自然失效且不会被读到；配合 `clear()` 防内存膨胀。任何写操作（history 的 add/remove/bulkAdd/bulkRemove/clear/markDirty）都调 `invalidate()`，因此 `history.getAll()` 的 `"all"` 键缓存是"写穿透失效"。

### 2.2 `class MemoryCache` — L8023-L8044

| 方法 | 行号 | 行为 |
|---|---|---|
| `get(id, expirationMs)` | L8025-L8030 | 命中且 `Date.now() - item.timestamp < expirationMs` 才返回 `item.value`；已过期则 `delete(id)` 并返回 `null` |
| `set(id, value)` | L8031-L8037 | **FIFO 淘汰**：`cache.size >= CACHE.MEMORY_MAX_SIZE`（1000）时删 `cache.keys().next().value`（最老插入键）；写入 `{ value, timestamp: Date.now() }` |
| `clear()` | L8038-L8040 | 全清 |
| `delete(id)` | L8041-L8043 | 单删 |

TTL 由**调用方传入**（本文件唯一调用点用 `CACHE.MEMORY_EXPIRATION_MS` = 5min）；淘汰策略是插入序 FIFO，**不是 LRU**（读取不刷新顺序）。

### 2.3 负缓存（无磁力结果缓存） — L8046-L8059

```js
const CACHE_NO_MAGNET = "@@NO_MAGNET@@";                       // L8046
const createNegativeMagnetCacheValue = () => ({                // L8047-L8051
  kind: "no-magnet",
  expiresAt: Date.now() + CACHE.NEGATIVE_MAGNET_EXPIRATION_MS, // now + 12h
  retryable: true
});
```

| 函数 | 行号 | 语义 |
|---|---|---|
| `isNegativeMagnetCacheValue(value)` | L8052-L8054 | `value === "@@NO_MAGNET@@"`（**旧版字符串哨兵**）或 `typeof value === "object" && value.kind === "no-magnet"`（**新版对象**） |
| `isExpiredNegativeMagnetCacheValue(value)` | L8055-L8059 | 字符串哨兵恒 `false`（**永不过期**，历史兼容坑）；对象形态看 `expiresAt <= Date.now()` |

**负缓存值格式（产品文档需精确描述）**
- 旧格式：字面量字符串 `"@@NO_MAGNET@@"`，无过期时间 → 永久负缓存。
- 新格式：`{ kind: "no-magnet", expiresAt: <epoch ms = 写入时刻+12h>, retryable: true }`。
- 正缓存值：任意业务数据（磁力字符串、`has_previews_<id>` 布尔等），过期判据只看行的 `timestamp` + 14 天。

### 2.4 `getNowIsoString` — L8061

`() => new Date().toISOString()`；所有 `updated_at` 用它，保证 ISO8601 UTC 字符串（同步比较用字典序即可）。

### 2.5 `createHistoryRuntime(db, qCache, log)` — L8062-L8127

返回对象，`table: db.history`（L8063）。**所有写操作都软删除 + 打脏标**：

| 方法 | 行号 | 字段写入 | 说明 |
|---|---|---|---|
| `add(id, status="watched")` | L8064-L8076 | `id: String(id)`, `timestamp: Date.now()`, `status`, `updated_at`, `is_deleted: 0`, `sync_dirty: 1` | `db.history.put`（主键 upsert）；`qCache.invalidate()`；`log.trace("History added: <id> as <status>")` |
| `getAll()` | L8077-L8085 | — | 先 `qCache.get("all")` 命中直接返回；否则 `db.history.where("is_deleted").equals(0).toArray()` 并 `qCache.set("all", items)` |
| `remove(id)` | L8086-L8089 | `is_deleted: 1`, `updated_at`, `sync_dirty: 1` | 软删除，`update(String(id), ...)` |
| `bulkAdd(ids, status="watched")` | L8090-L8104 | 同 add；**同一 batch 共享一个 `timestamp` 与一个 `updated_at`** | `bulkPut`；trace `"History bulk added: N items as <status>"` |
| `bulkRemove(ids)` | L8105-L8114 | `is_deleted: 1` 等 | `where("id").anyOf(ids.map(String)).modify({...})`；trace `"History bulk removed: N items"` |
| `clear()` | L8115-L8122 | `is_deleted: 1, sync_dirty: 1, updated_at` | `toCollection().modify(...)` —— **不物理清库**，全表打软删 |
| `markDirty(id)` | L8123-L8126 | `sync_dirty: 1, updated_at` | 供同步冲突/失败后重标 |

字段全集（`history` 行结构）：`id`(string) / `timestamp`(number) / `status`("watched" 默认) / `updated_at`(ISO string) / `is_deleted`(0|1) / `sync_dirty`(0|1) / `retry_count`(索引存在但本 runtime 不写)。

### 2.6 `resolveCachedDbValue(db, id, mCache)` — L8128-L8141

1. `db.cache.get(id)` 无行 → `null`（L8129-L8132）。
2. 判定负缓存：`isNegative = isNegativeMagnetCacheValue(row.value)`（L8133）。
3. 过期判据二选一（L8134）：
   - 负缓存 → `isExpiredNegativeMagnetCacheValue(row.value)`（看 `expiresAt`）
   - 普通值 → `Date.now() - row.timestamp >= CACHE.EXPIRATION_MS`（14 天）
4. 过期 → `db.cache.delete(id)` 后返回 `null`（**读时惰性淘汰**，L8135-L8138）。
5. 未过期 → `mCache.set(id, row.value)` 回填内存层，返回 `row.value`（L8139-L8140）。

### 2.7 `createCacheRuntime(db, mCache)` — L8142-L8165

| 方法 | 行号 | 行为 |
|---|---|---|
| `async get(id)` | L8143-L8149 | 先 `mCache.get(id, CACHE.MEMORY_EXPIRATION_MS)`；非 `null` 直接返回；否则 `resolveCachedDbValue`（DB 命中会回填内存） |
| `async set(id, value)` | L8150-L8153 | `db.cache.put({ id: String(id), value, timestamp: Date.now() })` + `mCache.set(id, value)`（写穿两级） |
| `async delete(id)` | L8154-L8157 | 两级同删 |
| `async clear()` | L8158-L8161 | `db.cache.clear()` + `mCache.clear()` |
| `async getAll()` | L8162-L8164 | `db.cache.toArray()`（不过滤过期、不含内存层） |

### 2.8 `createDataServiceRuntime({db,qCache,mCache,log})` — L8166-L8174

聚合器：返回 `{ history: createHistoryRuntime(...), cache: createCacheRuntime(...) }`。

---

## 3. `class DataService`（DB 门面 + GC） — L8176-L8217

- **L8176**：`const log$w = Logger.scope("Database")`
- 字段：`db` / `qCache = new QueryCache()` / `mCache = new MemoryCache()` / `runtime`
- **`constructor()`** L8182-L8190：`this.db = new FC2Database()`，`runtime = createDataServiceRuntime({db, qCache, mCache, log: log$w})`
- **`async onInit()`** L8191-L8195：`log.debug("Opening Dexie database")` → `await this.db.open()` → `log.info("Database opened")`
- **`onCleanup()`** L8196-L8200：`qCache.invalidate()` + `mCache.clear()` + `this.db.close()`
- **getter `history`** L8201-L8203、**getter `cache`** L8204-L8206 → `this.runtime.*`
- **`async runGC()`** L8207-L8213：
  1. `Logger.group("Database", "Garbage collection")`
  2. `now = Date.now()`
  3. `await this.db.cache.where("timestamp").below(now - CACHE.EXPIRATION_MS).delete()` → **只清 `cache` 表里 timestamp 早于 14 天的行**（服务端硬删除，非软删）
  4. `this.mCache.clear()`（内存层整体丢弃）
  5. `Logger.groupEnd()`

> GC 规则要点（产品文档）：`history` **永不 GC**（软删行会无限累积，只靠同步清理）；`cache` 的 GC 阈值 = 14 天，且**负缓存对象也会被这条规则连带清掉**（其 `timestamp` 同样是写入时刻），但更早的是读时 12h 过期。GC 不区分正/负缓存。

### 3.1 容器注册 — L8219-L8221

```js
const Repository = AppContainer.register("data-service", createDataService()); // L8219
Repository.cache;  // L8220 纯取值语句（无副作用，疑似遗留）
Repository.db;     // L8221
```
`createDataService = () => new DataService()`（L8215-L8217）。全局单例代号 `"data-service"`，全文件以 `Repository.cache` / `Repository.history` / `Repository.db` 访问。

---

## 4. `PageContext` 枚举 — L8223-L8230

IIFE 字符串枚举，键与值同名小写：`Unknown = "unknown"`、`List = "list"`、`Detail = "detail"`、`User = "user"`、`Search = "search"`。作为站点适配器 `detectContext()` 的返回值域。

---

## 5. 站点适配器：`fc2ppvdb` — L8232-L8328

**选择器常量**
- `FC2PPVDB_ACTRESS_PAGE_NAME = ".sm\\:w-11\\/12.text-white"`（L8232，含 Tailwind 转义冒号/斜杠）
- `FC2PPVDB_PRESERVED_BADGES = ".float .icon, .badges span, span.absolute.top-0.right-0, svg.absolute.top-0.right-0"`（L8233）

**`getFc2ppvdbActressPageName()`** — L8234-L8241：先取头部节点 → `MediaUtils.cleanActressName(textContent)`；失败回退 `document.title.split(" - ")[0]` 再 `replace(/\s*女優\s*$/, "").trim()`，最后再 clean；空则 `""`。

**适配器对象**（L8242-L8328）
- `name: "FC2PPVDB"`，`hostnames: ["fc2ppvdb.com"]`，`listOnDetail: true`（列表增强也作用于详情页）
- `detectContext()` L8246-L8251：`/^\/articles\/\d+/` → `Detail`；`/^\/actresses\/\d+/` → **`Search`**（女优页被当作搜索页而非 User/Lists）；其余 `List`
- `list` L8252-L8291：
  - `containerSelector`（L8253，4 段逗号备选）：`#actress-articles .flex.flex-wrap:not(.flex-end):not(.flex-between)`, `.container .flex.flex-wrap:not(.flex-end):not(.flex-between)`, `.max-w-screen-xl .flex.flex-wrap:not(.flex-end):not(.flex-between)`, `main .flex.flex-wrap:not(.flex-end):not(.flex-between)`
  - `cardSelector`: `.flex.flex-wrap > div:not(.card-rebuilt)`（L8254，`:not(.card-rebuilt)` 防重复处理/无限重入）
  - `identityKey(card)` L8255-L8259：`a[href*="/articles/"]` → `normalizeListArticleUrl(href)` → 小写；无则 `null`
  - `extractor(card)` L8260-L8289：
    - id：链接 href 或 `span.absolute.top-0.left-0` 文本 → `MediaUtils.extractFC2Id`；无 id → `null`
    - `isActressPage = location.pathname.includes("/actresses/")`；`globalActress = isActressPage ? getFc2ppvdbActressPageName() : ""`（女优页整页共用同一女优名）
    - 图：`img:not(.hidden)` 优先 → `getBestImageSource` → `withListImageFallbacks({ primaryImageUrl: FOURHOI_COVER.replace("{id}", id.padStart(7,"0")), imageUrl, fallbackImageUrl })`
    - `extraFallbacks = []`（FC2PPVDB 无附加回退）
    - 女优：`a[href^="/writers/"]` 文本为 writer；**`actress = globalActress || writer`**（女优页优先页级名）
    - 标题链（L8277）：`a.title-font` / `div.mt-1 a.text-white` / `h2 a` 文本，回退 `a[href*="/articles/"][title]` 的 `title` 属性；兜底 `FC2-PPV-${id}`
    - 返回 `{ id, type: "fc2", title, ...imageFields, extraFallbacks, articleUrl: normalized || "/articles/<id>", actress, previewSlug: resolveListPreviewSlug("fc2", id, "fc2-ppv-<id>") }`
  - `getExtraUi(card)` L8290：`{ preservedIconsHTML: preserveHostBadges(card, FC2PPVDB_PRESERVED_BADGES) }`
- `detail` L8292-L8327：
  - `mainImageSelector`: `div.lg\\:w-2\\/5`（L8293）
  - `customDetailAction(cont)` L8294-L8325：
    - `mode: "card"`、`anchorSelector: "div.lg\\:w-2\\/5"`
    - `idExtractor()` L8298-L8302：`.work-title` 文本 → FC2 id；回退 `location.href`
    - `metadataExtractor(id)` L8303-L8316：标题 `#article-info h2` 或 `document.title.split("-")[0]`；女优 `.actress-name`；图 `cont` 内 `img:not(.hidden)`；`primaryImageUrl` 固定用 FOURHOI 封面
    - `mountOptions` L8317-L8320：`primaryActionsOverride: ["id","viewed","magnet"]`、`width: ""`（空串 = 用 CSS 默认宽）
    - `onMounted(id)` L8321-L8324：从 `.actress-name` 提取女优并 `Repository.cache.set("actress_<id>", actress)` —— **详情页回填演员缓存**，与 §8 ActressProvider 共用键空间

---

## 6. 站点适配器：`fc2db` — L8330-L8413

- `name: "FC2DB"`，`hostnames: ["fc2db.net"]`，`listOnDetail: true`
- `detectContext()` L8334-L8338：`/^\/work\/\d+(\/|$)/` → `Detail`；否则 `List`（**无 Search/User 分支**）
- `list` L8339-L8374：
  - `containerSelector`: `.grid.gap-4:not([class*="minmax"]), #rec-carousel`（L8340）
  - `gridContainerSelector`: `.grid.gap-4:not([class*="minmax"])`（L8341，区别于轮播容器）
  - `cardSelector`: `.bg-card:not(.card-rebuilt), .rec-carousel__slide:not(.card-rebuilt)`（L8342）
  - `identityKey` → `a[href*="/work/"]` 归一化小写（L8343-L8347）
  - `extractor` L8348-L8373：
    - id 来自 `/work/` 链接；图 `img.wp-post-image, img.rec-carousel__img, img`；`primaryImageUrl = imageUrl`（**不用 Fourhoi 替换**）
    - `isActressPage = pathname.includes("/actress/")`；女优取 `.text-xs.mt-1.text-text-sub.truncate`，**女优页时强制 `""`**
    - 标题链：`.mt-1.font-bold` → `.rec-carousel__title` → `h3 a` → `h3`；兜底 `FC2-PPV-${id}`
    - `articleUrl` 兜底 `/work/<id>`；`previewSlug` = `fc2-ppv-<id>`
- `detail` L8375-L8412：
  - `mainImageSelector`: `.grid > div:first-child > a[href*="fc2.com/article/"]`（L8376）
  - `customDetailAction`：`anchorElement: cont`（用容器本身作锚）；id 仅从 `location.href`
  - 标题 `h2.text-xl.font-extrabold` 或 `document.title.split("–")[0]`（**注意分隔符是全角/长破折号 `–`，与 fc2ppvdb 的 `-` 不同**）
  - 女优：`a[href*="/actress/"]`；`mountOptions` 同 fc2ppvdb（`["id","viewed","magnet"]`, `width:""`）；`onMounted` 写 `actress_<id>`

---

## 7. i18n 三语字典 — L8415-L9185

### 7.1 结构与常量

- `enUS`（L8415-L8652）、`jaJP`（L8654-L8891）、`zhCN`（L8893-L9130）——三者**键集合完全一致**（约 205 键）。
- `translations = { "zh-CN": zhCN, "en-US": enUS, "ja-JP": jaJP }`（L9132-L9136）
- `baseTranslations = { ...translations }`（L9137，浅拷贝仅锁住三个 locale 引用，值对象仍共享）
- `DEFAULT_LOCALE = "en-US"`（区外 L834），即**缺失键回退英文而非中文**。
- `getActiveLocale()`（L9138-L9140）：`resolveLocalePreference(String(State.proxy.language || "auto"), navigator.language)` —— 语言偏好存 `State.proxy.language`，缺省 `"auto"` 跟随浏览器。

### 7.2 `Localization` 对象 — L9141-L9184

| 成员 | 行号 | 说明 |
|---|---|---|
| `_translations` | L9142 | 指向 `baseTranslations`；`register()` 会**就地修改基表**（不产生新对象） |
| `get locale()` | L9143-L9145 | 返回 `getActiveLocale()`（每次读取都重算） |
| `t(key, params)` | L9146-L9156 | locale 集 → 缺失回退 `DEFAULT_LOCALE` → 再缺失返回 `key` 本身；`params` 用 `new RegExp('{'+paramKey+'}', "g")` 逐个替换（**未转义参数名**，键名含正则元字符会出错） |
| `resolvePath(obj, path)` | L9157-L9166 | `path.split(".")` 逐层 reduce，异常/非对象返回 `null`/`undefined` |
| `register(locale, newTranslations)` | L9167-L9173 | locale 不存在则建空对象，再 `deepMerge` |
| `deepMerge(target, source)` | L9174-L9183 | 递归合并，`instanceof Object` 判据（数组会被当对象合并） |
| `t = (key, params) => Localization.t(key, params)` | L9185 | 模块级便捷函数；注意 L9585 有局部遮蔽 `const { t } = Localization;` |

### 7.3 键清单（按语义分组，enUS 行号）

- **导航/标签页** L8416-L8422：`managementCenter`, `tabSettings`, `tabStatistics`, `tabData`, `tabAbout`, `tabDmca`
- **过滤组** L8422-L8426：`groupFilters`, `optionHideNoMagnet`, `optionHideCensored`, `optionHideViewed`, `optionHideBlocked`
- **外观** L8427-L8450：`groupAppearance`, `groupExternalPortals`, `labelPreviewMode`, `labelCardDensity`, `labelAccentColor`, `accentColorDefault/Purple/Pink/Blue/Green/Orange/Gold`（7 套主题色：Classic White / Cyber Purple / Sakura Pink / Deep Sea Blue / Emerald Green / Vibrant Orange / Royal Gold）, `previewModeStatic`, `previewModeHover`, `cardDensityMinimal/Balanced/Immersive`, `labelGridColumns`, `labelDefault`, `labelLanguage`, `langAuto/Zh/En/Ja`
- **功能增强 & 卡片按钮** L8451-L8470：`groupDataHistory`, `groupCardActions`, `cardActionDirectHint`, `cardActionId/Viewed/Magnet/Play/Preview/External`（6 个卡片动作）, `optionEnableHistory`, `optionLoadExtraPreviews`, `optionEnableQuickBar`, `optionShowViewedBtn`, `optionShowIdBadge`, `optionEnableMagnets`, `optionEnableExternalLinks`, `optionEnableActressName`, `optionReplaceFc2Covers`, `optionSupjavSortByViews`
- **缓存/历史管理** L8470-L8476：`labelCacheManagement`, `btnClearCache`, `labelHistoryManagement`, `btnClearHistory`, `alertSettingsSaved`, `alertCacheCleared`, `alertHistoryCleared`
- **卡片/图集/外部站点** L8477-L8488：`menuOpenSettings`(`"⚙️ Settings"`), `tooltipCopyMagnet`, `tooltipCopied`, `tooltipOpenPreviewGallery`, `tooltipOpenExternalLinks`, `tooltipHealthRecent`, `tooltipHealthStale`, `extraPreviewTitle`, `alertNoPreview`, `alertNoVideoPreview`, `alertNoExternalLinks`, `labelExternalLinks`
- **备份** L8489-L8497：`groupDataManagement`, `btnExportData`, `btnImportData`, `alertExportSuccess`, `alertImportSuccess`, `alertImportError`, `tooltipMarkAsViewed`, `tooltipMarkAsUnviewed`, `confirmResetDatabase`
- **WebDAV / 同步** L8498-L8541：`groupWebDAV`, `labelWebDAVUrl/User/Pass`, `btnWebDAVTest`, `btnWebDAVSync`, `btnSyncNow`, `btnForceSync`, `alertWebDAVSuccess/Error`, `alertWebDAVSyncSuccess/Error`, `syncStatus`, `labelSyncMode`, `syncModeNone/Supabase/WebDAV`, `labelLastSync`, `labelNever`, `labelSyncing`, `alertAlreadyUpToDate`, `alertSyncLocked`, `alertSyncLockActive`, `labelSyncInterval`, `syncInterval0/2/5/10/30/Manual`, `labelAuthEmail/Pass`, `btnConnectAndSync`, `btnPullSync`, `btnLogout`, `alertLoginRequired`, `alertSbUrlRequired`, `alertSyncAccountConnected`, `alertPushAllQuery`, `alertPullAllQuery`, `labelSupabaseSync/Url/Key`
  - **同步间隔枚举**（产品参数）：`syncInterval0`="Real-time (High load)"、`2`/`5`(推荐)/`10`/`30` 分钟、`syncIntervalManual`="Manual only"
- **关于/日志/DMCA** L8541-L8573：`aboutDescription`, `aboutHelpTitle`, `aboutHelpContent`（含 `<b>` 富文本与 `\n` 换行）, `aboutFooterTagline`, `labelTechnicalLogs`, `btnCopyAll`, `btnSelectAll`, `btnDeselectAll`, `btnClearLogs`, `alertLogsCopied`, `alertLogsCleared`, `labelLogFilters`, `btnCancel`, `btnSave`, `btnMoreOptions`, `btnClose`, `btnBackToTop`, `labelDebugMode`, `statusDebugOn/Off`, `alertDebugOn/Off`, `btnCopyEnv`, `tooltipCopyId`, `dmcaContent`, `labelDisclaimer`, `labelGreasyFork`, `labelLoading`, `labelPreview`, `labelPlayPreview`, `alertPreviewLoadFailed`, `toastNetworkRetrying`（模板 `{attempt}/{total}`）
- **杂项** L8573-L8596：`alertLoggedOut`, `mainPreview`, `gallerySearch`, `gallerySlideshow`, `searchPlaceholder`, `labelError`, `confirmDestructiveAction`, `groupScraperDiagnosis`, `btnTestScrapers`, `scraperStatusOk/Error/CF/429/Loading`, `scraperTargetSukebei/Fd2/Paipancon`, `alertScraperBlocked`(模板 `{target}`), `btnGoVerify`, `settingsSearchPlaceholder`, `settingsAdvancedSection`, `settingsSearchEmptyTitle/Hint`
- **同步结果面板** L8596-L8636：`syncLatestTitle`, `syncLatestEmpty`, `syncCompletedAt`, `syncNoConflictYet`, `syncConflictLocalNewer/RemoteNewer/Merged`（模板 `{count}`）, `debugTraceIdPlaceholder`, `debugExportJson`, `debugPayload`, `perfSyncExecute`, `perfUpdatedAt`, `syncActionDebugLogs`, `settingsTaskSync/Configure/Diagnose/Info`
- **备份导入预览** L8609-L8621：`backupImportPreviewPlaceholder`, `backupExportSuccessPlain`, `backupImportErrorInvalidJson/InvalidPayload/UnsupportedVersion/ReadFailed/ApplyFailed`, `backupImportConfirm`, `backupSettingsAdded/Changed`(`{count}`), `backupHistoryRows`(`{count}`), `backupHistoryRowsWithCurrent`(`{count}`/`{current}`), `backupChangedKeys`(`{keys}`)
- **同步摘要/错误** L8622-L8635：`syncSummaryFailed`, `syncSummaryFailedWithMessage`(`{message}`), `syncSummaryCompleted`, `syncSummaryMode`(`{mode}`), `syncSummaryPushed/Pulled/Dirty`(`{count}`), `syncSummaryUpToDate`, `syncSummaryConflictRetry`, `syncConflictWebdavRetry`, `syncErrorSupabase/Webdav/NoProvider/Locked`
- **批量选择** L8640-L8651：`labelSelectionMode`, `batchActionMarkViewed`, `batchActionMarkUnviewed`, `batchActionCopyIds`, `batchActionExtractMagnets`, `batchSelectionCount`(`{count}`), `batchActionConfirm`, `batchActionCancel`, `batchExtractTitle`, `batchExtractPlaceholder`, `batchExtractEmpty`, `batchExtractSuccess`(`{count}`)

**插值占位符全集**：`{count}`、`{current}`、`{keys}`、`{message}`、`{mode}`、`{target}`、`{attempt}`、`{total}`。

**jaJP / zhCN 差异要点**：zhCN 的 `syncModeSupabase`="Supabase 云端 (高频)"、`alertPullAllQuery` 明确提示"丢弃所有本地未同步的改动"；jaJP `labelDisclaimer`="免责事项"（未本地化为日文，疑似遗漏）；jaJP `dmcaContent` 无 `<b>` 包裹的完整句式差异。

---

## 8. `class ScraperQueue`（并发 + 指数退避） — L8187-L9256

- **L8187**：`const log$w = Logger.scope("ScraperQueue")`
- `constructor(maxConcurrent, scope)` L8189-L8192：存 `maxConcurrent`、`scope`
- 字段：`queue = []`（L8193）、`activeRequests = 0`（L8194）

### 8.1 GM 存储键（退避状态，**每 scope 一套**）

| 键 | 含义 | 行号 |
|---|---|---|
| `scraper_backoff_<scope>_until` | 退避截止时间（epoch ms） | L9196 / L9209 / L9222 |
| `scraper_backoff_<scope>_level` | 退避等级 0–6 | L9199 / L9210 / L9217 / L9223 |

`scope` 取值（见 §10 构造）：`"sukebei"`、`"paipancon"`。

### 8.2 方法

| 方法 | 行号 | 行为 |
|---|---|---|
| `getBackoff()` | L9195-L9197 | `Number(Storage.get('scraper_backoff_<scope>_until', 0))` |
| `getBackoffLevel()` | L9198-L9200 | 同上 `_level`，默认 0 |
| `triggerBackoff(baseDelay, source="Unknown")` | L9201-L9214 | `exponentialDelay = baseDelay * 2^level`；`finalDelay = min(exponentialDelay, TIMING.MAX_BACKOFF_MS=6e5)`；`jitter = min(3000, finalDelay*0.1) * Math.random()`；`totalDuration = finalDelay + jitter`；`until = Date.now()+totalDuration`；`nextLevel = min(level+1, 6)`（**上限 6 级**）；写两个 Storage 键；warn `"[<scope>] Backoff triggered by <source> for <ceil(total/1e3)>s (L<nextLevel>)"` |
| `resetBackoff()` | L9215-L9220 | 仅当 `level > 0` 时把 level 归 0（保留 until，直到自然过期） |
| `resetFullBackoff()` | L9221-L9225 | 两个键都 `Storage.delete` |
| `async checkBackoff()` | L9226-L9233 | `now < until` → `false`（不可发请求）；否则 `true` |
| `async waitBackoff()` | L9234-L9240 | `now < until` 时 `await Utils.sleep(until - now)`（阻塞式等待，非拒绝） |
| `enqueue(task)` | L9241-L9244 | `queue.push(task)` 后**立即** `processQueue()`（非 await，fire-and-forget） |
| `async processQueue()` | L9245-L9255 | 守卫：`activeRequests >= maxConcurrent \|\| queue.length === 0` 直接 return；`activeRequests++` → `shift()` → `await task()`；`finally { activeRequests--; void this.processQueue(); }`（**串行续跑**，每次只启动一个） |

> 实现特征（可写入技术债）：`processQueue` 每次只起一个任务，靠 `finally` 递归补位；若 `maxConcurrent = 3`，则须有 3 次 enqueue 才会并行到 3。`activeRequests++` 在 shift 之前，故计数与任务一一对应。

---

## 9. `class MagnetProvider` — L8258-L9400

- **L9258**：`const log$v = Logger.scope("MagnetProvider")`
- `constructor(sukebeiQueue)` L9260-L9262

### 9.1 `async fetchFromSukebei(chunk, onResult, traceId)` — L8263-L9356

**Step 1 构造查询串**（L9264-L9274）：对每个 id
- `MediaUtils.parseDateIdParts(id)` 命中（日期型番号）→ `sep = brand === "CARIBBEANCOM" ? "-" : "_"`，片段 = `${date}${sep}${serial}-${short}`
- 否则用 id 原样
- 多 id 用 `|` 连接成一个查询（**一次请求批量查**），`Config.SCRAPER_URLS.SUKEBEI_SEARCH.replace("{query}", encodeURIComponent(query))`

**Step 2 抓取与 CF 检测**（L9276-L9283）：`http(url, {type:"text"})` → `DOMParser`；`doc.title` 含 `"Cloudflare"` 或 `"Attention Required"` → warn `"Cloudflare blocked, backing off 60s"`、`triggerBackoff(TIMING.CLOUDFLARE_BACKOFF_MS=6e4, "Sukebei (Cloudflare)")`、返回空 `Set`。

**Step 3 解析行**（L9284）：`table.torrent-list tbody tr`；每行取 `a[href^='magnet:?']`（magnetAnchor）与 `a[href*="/view/"]` 或 `td:nth-child(2) a`（linkAnchor），两者都需存在。标题 = `linkAnchor.textContent.trim().toUpperCase()`。

**Step 4 预编译正则**（L9286-L9298）：对每个 id
- `escaped = id.toUpperCase()` 后转义 `/[.*+?^${}()|[\]\\]/g`
- 正则 `(?<=[^0-9a-zA-Z]|^)<escaped，其中 [-_\s] 统一为 [-_\s]>(?=[^0-9a-zA-Z]|$)`，`"i"` 标志 —— 前后必须是非字母数字（**词边界近似**）
- 附带 `parts`（parseDateIdParts 结果）与 `searchId = id.toUpperCase()`

**Step 5 匹配 + 柔性回退**（L9299-L9343）
- 若正则未命中且有 `parts`：模糊匹配 —— 标题同时含 `date` 与 `serial` 且 `|dateIdx - serialIdx| < 15`（**魔法数 15：位置距离阈值**），并且（标题含 `short` 或 `/[A-Z]{2,}-\d+/` 在剔除 date/serial 后不再命中）→ `matchedIndex = dateIdx`、`isFlexibleMatch = true`
- 硬校验（仅硬匹配）：取 `before = title[idx-1]`、`after = title[idx+len]`；若 `searchId` 首字符是数字且 `before` 也是数字 → 跳过；末字符同理（**防 "1234" 命中 "12345"**）
- 命中 → `onResult(id, magnet)` + `foundIds.add(id)`
- 结束：`log.info("Sukebei: <found>/<chunk.length> found")`、`resetBackoff()`、返回 `foundIds`

**Step 6 错误**（L9347-L9355）：`status === 429` → `triggerBackoff(6e4, "Sukebei (429)")`；其它 → `log.error`；均返回空 `Set`。

### 9.2 `async fetchFrom0cili(id, type, onResult, traceId)` — L9357-L9399

- 查询串：日期型 → `${date}${sep}${serial}-${short}`（sep 规则同上）；否则 `type === "fc2" ? id : id.replace(/-/g, " ")`（**JAV 番号空格化**）
- URL：`Config.SCRAPER_URLS.OCILI_SEARCH`（`https://0cili.eu/search?q={query}`）
- 行选择器：`table tbody tr, .torrent-list tr`（L9370）
- 标题元素：`a[title], td:nth-child(2) a, .torrent-name a`；标题取 `title` 属性 > `textContent`，trim + 大写
- 正则：`(?<=[^0-9a-zA-Z]|^)<id，[-_\s] 展开>(?=[^0-9a-zA-Z]|$)`，`"i"`；命中即 `onResult(id, magnetAnchor.href)`、`found = true`、`break`（**只取第一条**）
- 未命中 → `onResult(id, null)`（**显式上报失败**，让上层写负缓存）
- **节流**：`await Utils.sleep(TIMING.OCILI_DELAY_MS + Math.random()*TIMING.OCILI_RANDOM_DELAY_MS)` = 2000 + rand(0..2000) ms（L9394）
- catch → `log.error` + `onResult(id, null)`

---

## 10. `class PreviewProvider` — L9402-L9451

- **L9402**：`const log$u = Logger.scope("PreviewProvider")`；`constructor(paipanconQueue)` L9404-L9406
- **`async fetchExtraPreviews(fc2Id)`** L9407-L9450：
  - `normalizedId = fc2Id.padStart(7, "0")`（**7 位补零**，FC2 番号规整）
  - `idPattern = "FC2-PPV-" + normalizedId`（用 `PATTERNS.FC2_PPV_PREFIX`）
  - URL：`Config.SCRAPER_URLS.PAIPANCON_DETAIL` = `https://paipancon.com/fc2daily/detail/FC2-PPV-{id}`
  - 图片：遍历所有 `img`，取 `src`，`lower = src.toLowerCase()`；**黑名单** `PREVIEW_BLACKLIST = ["moechat_ads.jpg","mc.yandex.ru","linglan_ad1.jpg"]` 子串命中即丢弃；**相关性**：`src.includes(idPattern) || src.includes(fc2Id)`；相对路径以 `/` 开头时前置 `Config.SCRAPER_URLS.PAIPANCON_BASE`（`https://paipancon.com`）
  - 视频：遍历 `video`，`src` 或子 `source[src]`，同样相关性过滤 + 补全 base
  - 返回 `[{type:"image"|"video", src}]`（**顺序：先全部图片，后全部视频**）
  - 错误分支：`404` → debug `"No previews found..."`（静默，视为无预览）；`429/503` → `paipanconQueue.triggerBackoff(6e4, "Paipancon (<status>)")`；其它 → warn `"Failed to fetch extra previews: <id> (Status: <status|Unknown>)"`；统一返回 `[]`

---

## 11. `class ActressProvider` — L9453-L9530

- **L9453**：`const log$t = Logger.scope("ActressProvider")`
- **`async fetchActressFromFD2(id)`** L9455-L9525

**步骤与缓存键**
1. `cacheKey = "actress_" + id`；`Repository.cache.get(cacheKey)`
2. 命中且 `cleanActressName` 后非空 → 返回（debug `"Actress cache hit: <id> = <name>"`）
3. 命中但清洗后为空 → warn `"Removing invalid cached actress for <id>: <raw>"` + `Repository.cache.delete(cacheKey)`（**污染缓存自愈**）

**限流（跨标签页共享，Storage）**
4. `fd2_backoff_until`（Storage，默认 0）：未到则 debug `"Skipping FD2 request, backoff active (<n>s remaining)"`，返回 `null`（**跳过而非排队**），L9468-L9474
5. `last_actress_fetch`（Storage，默认 0）+ `ACTRESS_BASE_DELAY_MS(1500) + rand*ACTRESS_RANDOM_DELAY_MS(1500)` 计算 `waitTime`（下限 0），`>0` 则 sleep；随后 `Storage.set("last_actress_fetch", Date.now())`，L9475-L9482

**抓取**
6. URL `EXTERNAL_URLS.FD2PPV`（`https://fd2ppv.cc/articles/{id}`）；headers 来自 `getBypassHeaders(url)`；`http(url, {type:"text", headers, timeout: 1e4})`（**魔法数 10000ms**），L9484-L9490
7. CF 检测：`doc.title` 含任一 `CLOUDFLARE_INDICATORS` → warn `"FD2PPV Cloudflare detected, backing off 5m"` + `Storage.set("fd2_backoff_until", now + TIMING.FD2_BACKOFF_MS=3e5)` + 返回 `null`
8. 演员选择器（4 段，L9497-L9501）：`.artist-info-card .artist-name a`, `.artist-name a`, `a.artistUrl`, `h3.artist-name a`；逐条 `cleanActressName`，取**第一个非空**
9. 成功 → `Repository.cache.set(cacheKey, actress)` + info `"Fetched actress: <id> = <name>"`；失败静默返回 `null`（**不写负缓存**）

**错误**
10. `403 | 429 | 503` → warn `"FD2PPV error (<status>), backing off 5m"` + 写 `fd2_backoff_until`；其它 → error；均返回 `null`

**`resetBackoff()`** L9526-L9529：`Storage.delete("fd2_backoff_until")` + debug `"FD2PPV backoff reset"`（`fd2ppv.onInit` 每次进入站点就调用，见 L9762）

**GM 键汇总（本类）**：`fd2_backoff_until`、`last_actress_fetch`；缓存键 `actress_<marketplace id>`（IndexedDB cache 表，14 天 TTL）。

---

## 12. 健康检查与磁力批处理工具函数 — L9532-L9563

| 函数 | 行号 | 说明 |
|---|---|---|
| `resolveScraperHealthUrl(target, paipanconBaseUrl)` | L9532-L9536 | `"sukebei"` → `https://sukebei.nyaa.si`；`"fd2"` → `https://fd2ppv.cc`；其它 → `paipanconBaseUrl`（默认传 `Config.SCRAPER_URLS.PAIPANCON_BASE`） |
| `detectScraperHealthStatus(html)` | L9537-L9543 | 解析 HTML，标题含 CF 标识 → `"cf"`，否则 `"ok"` |
| `groupMagnetRequestItems(items)` | L9544-L9554 | 按 `item.type \|\| "fc2"` 分组为 `Map<string, item[]>` |
| `chunkMagnetIds(ids)` | L9555-L9562 | 按 `NETWORK.CHUNK_SIZE = 16` 切片 |
| `createPreviewExistsCacheKey(fc2Id)` | L9563 | `` `has_previews_${fc2Id}` ``（注意：**用原始 id，未 padStart**，与 `actress_` 键不同） |

---

## 13. `class ScraperServiceImplementation` — L9565-L9724

- **L9565**：`const log$s = Logger.scope("Scraper")`
- **并发常量**：`MAX_MAGNET_CONCURRENT = 3`（L9567）、`MAX_PREVIEW_CONCURRENT = 2`（L9568）—— 产品级限流上限
- 字段：`magnetQueue` / `previewQueue` / `magnetProvider` / `previewProvider` / `actressProvider`
- `constructor()` L9574-L9580：`new ScraperQueue(3, "sukebei")`、`new ScraperQueue(2, "paipancon")`、三个 provider 装配
- `onBootstrap()` L9581-L9583：debug `"Scraper service bootstrapped, queues ready"`
- `notifyBlocked(target, url)` L9584-L9597：`CoreEvents.emit(AppEvents.SHOW_TOAST, { message: t("alertScraperBlocked", {target}), type: "warn", options: { duration: 15e3, action: { label: t("btnGoVerify"), onClick: () => BrowserService.openTab(url) } } })` —— **Toast 15 秒 + "去验证" 动作按钮**
- **`async testHealth(target)`** L9598-L9613：URL 由 `resolveScraperHealthUrl` 解析；`http(url, {type:"text", timeout: NETWORK.HEALTH_CHECK_TIMEOUT=5e3})` → `detectScraperHealthStatus`；异常时 `429` → `"429"`，`403|503` → `"cf"`，其它 → `"error"`
- **`async fetchMagnets(items, onResult)`** L9614-L9683（核心编排）：
  1. 空数组直接 return；`traceId = Logger.traceId`
  2. info `"Starting magnet fetch for <n> items"`，payload `{ ids: [...] }`
  3. **双层循环**：`groupMagnetRequestItems(items)` 按 type 分组 → `chunkMagnetIds` 每 16 个一片 → 每片包一个 `new Promise(resolve => magnetQueue.enqueue(async () => {...}))`，最后 `await Promise.all(pendingPromises)`（**所有 chunk 并行入队，由队列限 3 并发**）
  4. 任务体：
     - `await magnetQueue.waitBackoff()`（阻塞等退避）
     - `await Utils.sleep(TIMING.MAGNET_BASE_DELAY_MS(800) + Math.random()*TIMING.MAGNET_RANDOM_DELAY_MS(3000))` —— 每次请求前 **800–3800ms 随机延迟**
     - `fetchFromSukebei(chunk, (id,url)=>{foundIds.add(id); onResult(id,url)}, traceId)`
     - 若 `foundIds.size === 0` → `testHealth("sukebei")`，为 `"cf"` 时 `notifyBlocked("Sukebei", "https://sukebei.nyaa.si")`
     - `failedIds = chunk.filter(id => !foundIds.has(id))` → 对每个失败 id 调 `fetchFrom0cili(id, type, cb, traceId)`，**用 `Promise.all` 全并行**（每个 0cili 请求自带 2–4s 延迟，且不在队列内限流 → 潜在并发失控点）
     - 内层 catch：trace `"0cili fallback failed for <id>"` + `onResult(id, null)`
  5. `finally`：`chunk.forEach(id => { if (!foundIds.has(id)) onResult(id, null) })` —— **兜底保证每个 id 必有回调**（成功=磁力串，失败=null，供上层写负缓存）→ `resolve()`
- **`async fetchActressFromFD2(id)`** L9684-L9686：委托 `actressProvider`
- **`resetFD2Backoff()`** L9687-L9689：委托
- **`async fetchExtraPreviews(fc2Id)`** L9690-L9692：委托 `previewProvider`
- **`async checkPreviewExists(fc2Id)`** L9693-L9722：
  1. `cacheKey = has_previews_<fc2Id>`；`Repository.cache.get(cacheKey)`；`if (cached !== null) return cached === true;`（**布尔缓存直接短路，含 `false`**）
  2. 未命中 → `new Promise(resolve => previewQueue.enqueue(async () => {...}))`
  3. 队列内先 `checkBackoff()`，不可发 → `resolve(false)`（**不写缓存**）
  4. `jitter = Math.random() * TIMING.PREVIEW_JITTER_MS(500)`；`await Utils.sleep(TIMING.POLITE_DELAY_MS(200) + jitter)` → **200–700ms 礼貌延迟**
  5. `fetchExtraPreviews(fc2Id)` → `exists = results.length > 0`；`exists` 时 `previewQueue.resetBackoff()`
  6. `await Repository.cache.set(cacheKey, exists)`（**布尔值也缓存**，正/负都缓存；非 `no-magnet` 对象故按 14 天 TTL 过期）
  7. catch → trace `"Preview check failed for <fc2Id>"`，`resolve(false)`（不写缓存）
- **L9724**：`const ScraperService = AppContainer.register("scraper-service", new ScraperServiceImplementation())`

---

## 14. 站点适配器：`fd2ppv` — L9726-L9877

**常量**：`FD2PPV_PRESERVED_BADGES = ".float i, .float .icon, .badges span, span.absolute.top-0.right-0, .artist-tags a"`（L9726）

**`extractActresses(card)`** — L9727-L9740：`card.querySelectorAll(".artist-avatar-container a")` → 每个 anchor 取 `img`；名字优先 `a h4` 文本，回退 `img[alt]`、`img.title`，经 `cleanActressName`；空则过滤；返回 `{ name, avatarUrl: img.src, url: a.href }[]`。

**`extractTags(card)`** — L9741-L9756：先取 `.float i, .float-icons i, .badges i` 的 `title` 属性去重入数组；再取 `.artist-tags a` 的 `textContent.trim()` 去重追加。

**适配器对象**（L9757-L9877）
- `name: "FD2PPV"`，`hostnames: ["fd2ppv.cc"]`，`listOnDetail: true`
- `onInit()` L9761-L9763：`ScraperService.resetFD2Backoff()` —— **进入站点即清 FD2 退避**
- `detectContext()` L9764-L9771：路径分段 `segments`，`segments[0] === "articles"` 且 `segments[1]` 纯数字 `/^\d+$/` 且 `length >= 2` → `Detail`；否则 `List`
- `list` L9772-L9840：
  - `containerSelector`: `.artist-list, .work-list, .flex.flex-wrap:not(.flex-end):not(.flex-between), .container .grid, .other-works-grid`（L9773）
  - `cardSelector`（3 段 join，L9774-L9778）：`.artist-card:not(.card-rebuilt)`, `.work-card:not(.card-rebuilt)`, `.work-list > div:not(.card-rebuilt)`
  - `identityKey`：`a[href*="/articles/"]` 归一化小写
  - `extractor(card)` L9784-L9825（**同步函数**）：
    - id 来自 `/articles/` 链接
    - **轮播图优选**：`.carousel-slide img` 全部候选，优先 `dataset.src` 含 `"ppvdatabank.com"` 或 `src` 含 `"ps1.webp"` 的那张，否则第一张（L9787-L9794）；无则 `img.other-work-image` / `img`
    - 女优页判定：`document.querySelector(".artist-detail-name")` 存在 → `isActressPage`，整页女优名取 `.artist-detail-name`；否则 `extractActresses(card)` 取第一个
    - 标题链（L9805）：`.artist-content a` → `.other-work-title a` → `p a` → `p` → `h3 a`；兜底 `FC2-PPV-${id}`
    - `tags = extractTags(card)`，`tags.length > 0 ? tags : void 0`
    - **图片三段**（受 `State.proxy.replaceFc2Covers` 开关控制，L9817-L9821）：`primaryImageUrl` = 站点原图；`imageUrl` = 开关开时 `FOURHOI_COVER`（`/fc2-ppv-<id 7位>/cover.jpg`）否则原图；`fallbackImageUrl` = 开关开时 `PAIPANCON_COVER`（`https://paipancon.com/fc2daily/data/FC2-PPV-<id>/cover.jpg`）否则原图
    - 额外字段：`site: "FD2PPV"`、`actresses`、`actressAvatarUrl`、`actressUrl`
    - `articleUrl` 兜底 `/articles/<id>`；`previewSlug = resolveListPreviewSlug("fc2", id)`
  - `postProcess(card, _el, newCard, _data, classes)` L9827-L9835：把宿主 `.stats` 节点**克隆后插入新卡**的 `.<infoArea>` 内、`<cardActionRow>` 之前（保留播放量等统计）
  - `getExtraUi` L9836-L9839：`preservedIconsHTML` via `FD2PPV_PRESERVED_BADGES`
- `detail` L9841-L9876：
  - `mainImageSelector`: `.work-image-large`（L9842）
  - `customDetailAction`：`anchorElement: cont`
  - `idExtractor()` L9847-L9852：`location.href` → `.work-title` 文本 → `.work-meta-value a[href*="article"]` 的 href 经 `MediaUtils.parseVideoId(...)?.id`（**三级回退**）
  - `metadataExtractor(id)` L9853-L9867：
    - 标题：`.work-brief` → `.work-title` → `document.title.split("|")[0]`，再 `.replace(/\d{7,8}/, "")` **剔除 7–8 位番号数字**，空则兜底 `FC2-PPV-${id}`
    - 女优（L9855）：`.artist-info-card .artist-name a` → `.artist-name a` → 遍历 `.work-meta-label` 找文本等于 `PATTERNS.FD2PPV_SELLER_MARKER`（`"賣家"`）的标签，取其 `nextElementSibling a`
    - 图片三段同 list（受 `State.proxy.replaceFc2Covers` 控制）
  - `mountOptions: { width: "" }`（**无 primaryActionsOverride**，与 fc2ppvdb/fc2db 不同）
  - `onMounted(id)` L9869-L9873：同样三级女优提取 → `Repository.cache.set("actress_<id>", actress)`

---

## 15. 站点适配器：`fc2cmadb` + 图片解析工具 — L9879-L10062

### 15.1 常量与工具函数

- `FC2CMADB_PRESERVED_BADGES = "figure span.absolute.bottom-0.left-0, figure span.absolute.bottom-0.right-0"`（L9879）
- **`normalizeFc2cmadbLabel(text)`** L9880：`(text||"").replace(/[：:\s]/g, "")` —— 去全角/半角冒号与所有空白，用于表头标签比对
- **`getFc2cmadbFieldCell(...labels)`** L9881-L9887：遍历所有 `table tr`，用 `th` 文本归一化后与 `labels` 归一化集合比对，命中则返回该行 `td`；找不到 `null`
- **`getFc2cmadbFieldText(...labels)`** L9888-L9891：cell 内 `a` 文本优先，回退 `cell.textContent`，经 `normalizeListOptionalText`
- **`getFc2cmadbTags()`** L9892-L9895：`getFc2cmadbFieldCell("タグ")` 下所有 `a` 文本归一化、去空
- **`isFc2cmadbPlaceholderImage(url)`** L9896：正则 `/(?:^|\/)no-image\.(?:jpe?g|png|webp)(?:[?#].*)?$/i` —— 识别占位图 `no-image.jpg/png/webp`（可带 query/hash）
- **`normalizeFc2cmadbImageUrl(url, options={})`** L9897-L9906：
  1. `raw = (url||"").trim().replace(/^url\((['"]?)(.*?)\1\)$/i, "$2")` —— 从 CSS `url(...)` 包裹中抽出真实地址
  2. 空 / `"none"` / `startsWith("data:image")` / 含 `"pixel.gif"` → `""`
  3. `!options.allowPlaceholder && isFc2cmadbPlaceholderImage(raw)` → `""`
  4. `new URL(raw, location.href).href` 后 `MediaUtils.cleanImageUrl`；`URL` 构造失败则直接 `cleanImageUrl(raw)`
- **`getFc2cmadbSrcsetImage(srcset)`** L9907-L9911：`srcset.split(",")` → 每项取第一个空白前部分 → 过滤空 → `.pop()`（**取最后一个 = 最大尺寸**）→ 归一化
- **`let fc2cmadbImageIndex = null`** L9912：**模块级页面级缓存**（懒建，`Map<id, imageUrl>`）
- **`getFc2cmadbOriginalImage(root, options={})`** L9913-L9927：
  - `addElementCandidates(el)` 依次收集：`data-original`, `data-src`, `data-lazy-src`, `data-webp`, `src` 五个属性 + `srcset` 解析结果 + `el.style.backgroundImage` + `getComputedStyle(el).backgroundImage`（后者 try/catch 静默）
  - 若 `root` 本身是 `HTMLImageElement` 自己也加一遍
  - 再遍历 `root.querySelectorAll("img, [style*='background-image'], [data-original], [data-src], [data-lazy-src], [data-webp]")`
  - 返回第一个归一化后非空值，全空返回 `""`
- **`getFc2cmadbPageImageIndex()`** L9928-L9938：`fc2cmadbImageIndex` 已存在直接返回；否则新建 `Map`，扫描 `a[href*="/articles/"]`，`extractFC2Id` 去重后 `getFc2cmadbOriginalImage(link)` 建索引
- **`getFc2cmadbIndexedImage(id)`** L9939-L9947：查索引；未命中则**清空索引重建一次**再查（应对懒加载后补图），仍无返回 `""`
- **`waitForFc2cmadbCardImage(card, id, timeoutMs = 2500)`** L9948-L9979：
  - 三级取图：`getRealImage()` = 卡片原图 `||` 索引图；`getAnyImage()` = real `||` **允许占位图**的卡片图
  - 已有真图 → `Promise.resolve(current)`
  - 环境无 `MutationObserver` → `setTimeout(timeoutMs)` 后给 `getAnyImage() || fallback`
  - 否则 `new MutationObserver(check)` 监听 `{ childList: true, subtree: true, attributes: true, attributeFilter: ["src","srcset","data-original","data-src","data-lazy-src","data-webp","style"] }`；`finish(url)` 幂等（`done` 标志）+ `observer.disconnect()` + `clearTimeout`；**默认超时 2500ms**

### 15.2 适配器对象 — L9980-L10062

- `name: "FC2CMADB"`，`hostnames: ["fc2cmadb.com"]`，`listOnDetail: true`
- `detectContext()` L9984-L9986：`/^\/articles\/\d+(\/|$)/` → `Detail`，否则 `List`
- `list` L9987-L10022：
  - `containerSelector`: `main .flex.flex-wrap, main .grid, main [class*="flex-wrap"]`（L9988）
  - `cardSelector`: `.card.card-sm:not(.card-rebuilt):has(a[href*="/articles/"])`（L9989，**使用 `:has()`**，需较新浏览器）
  - `identityKey`：`a[href*="/articles/"]` 归一化小写
  - **`extractor(card)` 是 async**（L9995，全文件列表中少见的异步 extractor）：
    - `titleLink = h2.card-title a[href*="/articles/"]`，`imageLink = figure a[href*="/articles/"]`，`link = titleLink || imageLink`
    - id：链接 href → `figure span.absolute.top-0.left-0` 文本
    - 图：`State.proxy.replaceFc2Covers` 为真 → 同步取 `getFc2cmadbOriginalImage(card) || getFc2cmadbIndexedImage(id)`；否则 `await waitForFc2cmadbCardImage(card, id)`（**等懒加载，最长 2.5s**）
    - 女优/作者：`a[href*="/writers/"]` 文本（字段名仍写 `actress`）
    - 标题：`titleLink[title]` 属性优先，回退 `textContent`；兜底 `FC2-PPV-${id}`
    - 图片三段同样受 `replaceFc2Covers` 控制（FOURHOI / PAIPANCON 封面）
    - `site: "FC2CMADB"`；`articleUrl` 兜底 `/articles/<id>`；`previewSlug = resolveListPreviewSlug("fc2", id)`
  - `getExtraUi`：preservedIconsHTML via `FC2CMADB_PRESERVED_BADGES`
- `detail` L10023-L10061：
  - `mainImageSelector`: `main a[href*="adult.contents.fc2.com/article/"] img, main img.object-contain`（L10024）
  - `customDetailAction(cont)` L10025-L10060：先把 `cont` 归一为 `img`，锚点 `img.closest(".flex.justify-center") || img.closest(".flex") || img.parentElement || cont`（**四级向上回溯**）
  - `idExtractor()` L10031-L10034：`location.href` → 表格字段 `ID` 文本 → `h1` 文本
  - `metadataExtractor(id)` L10035-L10051：标题 `h1`；女优 `getFc2cmadbFieldText("女優")` 回退 `("販売者")`（日文表头）；主图 `getFc2cmadbOriginalImage(img.closest("a") || img.parentElement || img, { allowPlaceholder: !State.proxy.replaceFc2Covers })` 回退索引图；`tags = getFc2cmadbTags()`（表头 `"タグ"`）
  - `mountOptions: { width: "" }`；`onMounted` 写 `actress_<id>`（女優 → 販売者 顺序）

---

## 16. 站点适配器：`supjav`（起始，本区间仅到 L10000 前） — L10064-L10000

**选择器常量**
| 常量 | 值 | 行号 |
|---|---|---|
| `SUPJAV_LIST_CONTAINERS` | `.posts.clearfix, .posts` | L10064 |
| `SUPJAV_TITLE_TRIGGER` | `.archive-title h1, h1.entry-title, .post-title h1` | L10065 |
| `SUPJAV_TITLE_BLOCK` | `.archive-title, .post-title` | L10066 |
| `SUPJAV_MEDIA_BLOCK` | `#player-wrap, #player-wrap.player-wrap, .player-wrap, #dz_video, .video-container, .entry-content .video-player` | L10067 |
| `SUPJAV_VIEW_BLOCK` | `.dz_view` | L10068 |
| `SUPJAV_POST_META` | `.post-meta.clearfix` | L10069 |
| `SUPJAV_EXCLUDE_SELECTORS` | `.recommend, .swiper-slide-duplicate` | L10070 |

**`findNextSiblingMatching(element, selector)`** — L10071-L10083：从 `nextElementSibling` 起向后找第一个 `matches(selector)` 的兄弟；**遇 `SUPJAV_TITLE_BLOCK` 或列表容器（`.posts.clearfix, .posts`）即 break**（防止跨卡片误取）；找不到 `null`。

**`resolveSupjavDetailContext(titleEl)`** — L10084-L10092：`titleBlock = titleEl.closest(SUPJAV_TITLE_BLOCK)`；`titleAnchor = titleBlock || titleEl`；依次 `mediaBlock` → `viewBlock` → `postMeta`（每个由上一个结果继续向后找）；返回 `{ anchor: postMeta || viewBlock || mediaBlock || titleAnchor, postMeta }` —— **DOM 顺序契约：标题块 → 播放器 → dz_view → post-meta**。

**`supjav` 对象**（L10093 起，本区间到 L10100）：`name: "Supjav"`、`hostnames: ["supjav.com"]`、`listOnDetail: true`；`detectContext()` L10097-L10101：

- `path.includes("/search/")` 或 `location.search.includes("s=")` → `Search`
- `cleanPath = path.replace(/^\/(zh|en|ja)\//, "/")` —— **剥离语言前缀**（三语路径）
- （后续分支在 L10101 之后，超出本区间）

---

## 17. 本区间出现的「设置项」清单（产品配置面）

来自 i18n 键与适配器行为交叉确认，共 15 个用户开关/选项：

1. `optionEnableHistory` — 记录浏览历史
2. `optionLoadExtraPreviews` — 图集预览抓取（Paipancon）
3. `optionEnableQuickBar` — 右下角悬浮球
4. `optionShowViewedBtn` — 卡片已阅开关
5. `optionShowIdBadge` — 番号复制按钮
6. `optionEnableMagnets` — 聚合 Sukebei/0cili 磁力
7. `optionEnableExternalLinks` — 外部站点跳转
8. `optionEnableActressName` — 播放器页抓取 FD2PPV 演员名
9. `optionReplaceFc2Covers` — 自动补全 Fourhoi 高清封面（代码中为 `State.proxy.replaceFc2Covers`，被 fd2ppv/fc2cmadb 的 list+detail 共 4 处读取）
10. `optionSupjavSortByViews` — Supjav 列表按播放量排序
11. `optionHideNoMagnet` / 12. `optionHideCensored` / 13. `optionHideViewed` / 14. `optionHideBlocked` — 四个过滤开关
15. `labelLanguage`（`State.proxy.language`，值 `auto|zh|en|ja`）、`labelPreviewMode`（static|hover）、`labelCardDensity`（minimal|balanced|immersive）、`labelAccentColor`（7 色）、`labelGridColumns`

同步配置面：`labelSyncMode`（none|supabase|webdav）、`labelSyncInterval`（0/2/5/10/30/manual）、WebDAV 三项（URL/User/Pass）、Supabase 三项（URL/Key/账号密码）。

---

## 18. GM / IndexedDB 键与常量汇总（本区间新增）

**持久化存储键（Tampermonkey Storage）**
| 键 | 写入点 | 值 |
|---|---|---|
| `scraper_backoff_sukebei_until` | L9209 | epoch ms |
| `scraper_backoff_sukebei_level` | L9210 | 0–6 |
| `scraper_backoff_paipancon_until` | 同上（scope=paipancon） | epoch ms |
| `scraper_backoff_paipancon_level` | 同上 | 0–6 |
| `fd2_backoff_until` | L9494, L9519 | `now + 3e5` ms |
| `last_actress_fetch` | L9482 | epoch ms（请求节流锚点） |

**IndexedDB 缓存键（cache 表，`&id`）**
- `actress_<id>` → 字符串（女优名）；无效值会被删
- `has_previews_<id>` → 布尔
- 历史列表查询缓存键 `"all"`（在 `QueryCache` 内存 Map，不落库）
- 磁力结果（`@@NO_MAGNET@@` 或 `{kind:"no-magnet",expiresAt,retryable:true}`）——本区间只定义解析器，写入方在上/下文其他区段

**模块级变量**：`fc2cmadbImageIndex`（L9912，页级图片索引 Map 的单例缓存）

---

## 19. 本区间正则清单

| 正则 | 用途 | 行号 |
|---|---|---|
| `/^\/articles\/\d+/` | fc2ppvdb 详情判定 | L8248 |
| `/^\/actresses\/\d+/` | fc2ppvdb 女优页→Search | L8249 |
| `/\s*女優\s*$/` | 标题剥离"女優"后缀 | L8239 |
| `/^\/work\/\d+(\/|$)/` | fc2db 详情判定 | L8336 |
| `{${paramKey}}`（动态 `RegExp`, "g"） | i18n 插值 | L9152 |
| `/[.*+?^${}()\|[\]\\]/g` | 正则转义（id 内特殊字符） | L9287 |
| `(?<=[^0-9a-zA-Z]\|^)…(?=[^0-9a-zA-Z]\|$)`（"i"） | Sukebei/0cili 番号词边界匹配 | L9291-L9294, L9373-L9376 |
| `/[-_\s]/g` → `"[-_\\s]"` | 番号分隔符弹性化 | L9292, L9374 |
| `/[A-Z]{2,}-\d+/` | 柔性匹配时排除"另一组番号" | L9320 |
| `/^\d+$/` | fd2ppv 路径段纯数字判定 | L9767 |
| `/\d{7,8}/` | fd2ppv 标题剔除番号数字 | L9854 |
| `/[：:\s]/g` | fc2cmadb 表头标签归一化 | L9880 |
| `/(?:^\|\/)no-image\.(?:jpe?g\|png\|webp)(?:[?#].*)?$/i` | 占位图识别 | L9896 |
| `/^url\((['"]?)(.*?)\1\)$/i` | CSS `url()` 解包 | L9898 |
| `/^\/articles\/\d+(\/|$)/` | fc2cmadb 详情判定 | L9985 |
| `/^\/(zh\|en\|ja)\//` | supjav 语言前缀剥离 | L10100 |

---

## 20. 关键魔法数字总表（本区间内联值，非常量）

| 值 | 含义 | 行号 |
|---|---|---|
| `3` / `2` | 磁力并发 / 预览并发 | L9567 / L9568 |
| `6` | 退避等级上限 | L9208 |
| `0.1` | 抖动占退避时长比例 | L9205 |
| `3e3` (3000) | 抖动绝对值上限 | L9205 |
| `15` | Sukebei 柔性匹配 date/serial 位置距离阈值 | L9319 |
| `15e3` | 抓取被拦截 Toast 时长 | L9590 |
| `1e4` | FD2PPV 请求超时 | L9489 |
| `2500` | fc2cmadb 懒加载等图默认超时 | L9948 |
| `7` | FC2 番号 padStart 宽度 | L8269, L9409, L9820 |
| `0` | `is_deleted`/`retry_count`/退避默认值 | 多处 |

---

## 21. 架构关系速览（供文档绘图）

```
DataService (Repository, "data-service")
  ├─ FC2Database(Dexie, "fc2_enhanced_db") v6→v8
  │    ├─ history  (&id, 4 复合索引)  ← createHistoryRuntime (软删+sync_dirty)
  │    └─ cache    (&id, timestamp)    ← createCacheRuntime
  ├─ QueryCache (代际版本失效)   ← history.getAll 的 "all" 键
  └─ MemoryCache (FIFO, 1000 容量, 5min TTL)
       缓存读取链: MemoryCache → cache 表 → (惰性删除) → null
       负缓存: "@@NO_MAGNET@@"(永久) | {kind:"no-magnet", expiresAt:+12h, retryable:true}
       GC: cache.timestamp < now-14d 硬删

ScraperService ("scraper-service")
  ├─ ScraperQueue(3,"sukebei")  ─ MagnetProvider  ─ fetchFromSukebei / fetchFrom0cili
  ├─ ScraperQueue(2,"paipancon")─ PreviewProvider ─ fetchExtraPreviews
  ├─ ActressProvider ─ fetchActressFromFD2  (Storage: fd2_backoff_until, last_actress_fetch)
  ├─ testHealth / notifyBlocked (Toast 15s + 去验证)
  └─ fetchMagnets(分组→16/片→队列→sukebei→0cili回退→finally 必回调)

Site adapters (PageContext 驱动): fc2ppvdb | fc2db | fd2ppv | fc2cmadb | supjav(起始)
Localization: zh-CN / en-US(默认) / ja-JP, ~205 键, {param} 插值
```

---

## 22. 值得写入"已知问题/技术债"的观察

1. **`CACHE_NO_MAGNET` 字符串哨兵永不过期**（L8056 `return false`）——旧负缓存行只能靠 14 天 GC 清除，新对象形态才有 12h 过期。
2. **`MemoryCache` 是 FIFO 而非 LRU**（L8032-L8035），热键可能被挤出。
3. **`ScraperQueue.processQueue` 每次只启动一个任务**（L9245），并发度依赖多次 `enqueue` 触发，`maxConcurrent` 并非"立即填满"。
4. **0cili 回退路径不受队列并发限制**（L9648-L9665 在队列任务体内用 `Promise.all` 全并行），一串失败 id 会同时打 0cili，仅有 2–4s 的每请求 sleep 兜底。
5. **`Localization.register` 就地修改 `baseTranslations`**（L9142/L9167-L9173），无不可变保护；`t()` 的插值用未转义动态正则（L9152）。
6. **`locale` 从 `State.proxy.language` 每次重算**（L9138-L9145），切语言无需重建对象。
7. **两处 `Repository.cache.*` 未 await**（L8323、L8408、L9872、L10057）——fire-and-forget 写缓存，失败静默。
8. **`has_previews_<id>` 用原始 id，`actress_<id>` 也用原始 id，但封面用 `padStart(7,"0")`**——键空间与 URL 空间不一致，需文档标注。
9. **`checkPreviewExists` 在退避期间返回 `false` 但不写缓存**（L9701-L9705），与"真的没有预览"的 `false` 语义相同，调用方无法区分。
10. **`itemDetails` 表在 v8 被 `null` 删除**（L8003），旧数据在升级时被 Dexie 丢弃，无迁移代码。
