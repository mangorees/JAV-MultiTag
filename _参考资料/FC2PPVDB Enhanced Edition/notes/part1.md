# FC2PPVDB Enhanced Edition — 精读笔记 Part 1（L1–L2000）

> 文件：`FC2PPVDB Enhanced Edition.user.js`，共 19966 行，Vite/Rollup 打包但未压缩（保留注释与缩进，变量被重命名为 `log$H`、`MAX_HISTORY$1` 这类同模块内去重名）。
> 本区间内容：用户脚本头 → 全局常量表 → Logger 体系 → DI 容器 → 事件总线 → 跨标签页消息 → 加密服务 → HTTP/图片防盗链 → 重试/Gzip/设备/浏览器服务 → 状态管理（Proxy + 持久化 + 跨标签同步）→ CSS 设计令牌开头。

---

## 0. UserScript 元数据（L1–L54）

- L2 `@name` FC2PPVDB Enhanced Edition；L3 `@name:en` 同名；L5 `@version 2.1.4`；L6 `@author Icarusle`；L9 `@license MIT`；L10 `@icon https://fc2ppvdb.com/favicon.ico`。
- L4 `@namespace https://greasyfork.org/zh-CN/scripts/581352-fc2ppvdb-enhanced` —— 注意与 `SCRIPT_INFO.NAMESPACE`（L62，552583）**不一致**，是历史遗留。
- L7/L8 中英文描述：磁力链接自动聚合、高清封面补全、图集预览、历史记录同步与过滤；站点 FC2PPVDB / Supjav / JavDB / MissAV / JavFC2。
- `@match` 共 10 条（L11–L20）：`fc2ppvdb.com`、`fd2ppv.cc`、`fc2cmadb.com`、`supjav.com`、`tktube.com`、`missav.ws`、`missav.ai`、`javdb.com`、`fc2db.net`、`javfc2.xyz`。
- L21 `@require https://unpkg.com/dexie@4.4.2/dist/dexie.js` —— IIFE 形参 `Dexie` 即由此注入（L56）。
- `@connect` 共 14 个（L22–L35）：sukebei.nyaa.si、paipancon.com、fourhoi.com、fd2ppv.cc、fc2cmadb.com、fc2ppvdb.com、supabase.co、0cili.eu、www.javbus.com、www.javlibrary.com、www.dmm.co.jp、adult.contents.fc2.com、javfc2.xyz、img.javfc2.xyz。
- `@grant`（L36–L49）：GM_addStyle、GM_addValueChangeListener、GM_deleteValue、GM_getValue、GM_info、GM_notification、GM_openInTab、GM_registerMenuCommand、GM_removeValueChangeListener、GM_setClipboard、GM_setValue、GM_unregisterMenuCommand、GM_xmlhttpRequest、unsafeWindow。
- L50 `@run-at document-end`；L51 `@noframes`；L52/L53 downloadURL/updateURL 指向 greasyfork 581352。
- L56 整体包在 `(function (Dexie) { 'use strict'; ... })` 中，**无 UMD 导出**，纯副作用脚本。

---

## 1. 头部常量表（L59–L284）

### L59 `SCRIPT_INFO`
`NAME: "FC2PPVDB Enhanced"`；`VERSION: GM_info?.script.version ?? "2.1.2"`（硬编码兜底值落后于 2.1.4）；`NAMESPACE: .../552583-fc2ppvdb-enhanced`；`GREASYFORK_URL: "https://greasyfork.org/scripts/552583"`。

### L66 `STORAGE_KEYS`（全表，31 项）
| 键名常量 | 字面键 |
|---|---|
| SETTINGS | `settings_v1` |
| CACHE | `magnet_cache_v1` |
| HISTORY | `history_v1` |
| SUPABASE_URL | `supabase_url` |
| SUPABASE_KEY | `supabase_key` |
| SUPABASE_EMAIL | `supabase_email` |
| SUPABASE_PASSWORD | `supabase_password` |
| SUPABASE_JWT | `supabase_jwt` |
| SUPABASE_REFRESH | `supabase_refresh_token` |
| SYNC_USER_ID | `sync_user_id` |
| CURRENT_USER_EMAIL | `current_user_email` |
| LAST_SYNC_TS | `last_sync_ts` |
| LAST_AUTO_SYNC_TS | `last_auto_sync_ts` |
| LAST_SETTINGS_TAB | `last_settings_tab` |
| WEBDAV_URL | `webdav_url` |
| WEBDAV_USER | `webdav_user` |
| WEBDAV_PASS | `webdav_pass` |
| WEBDAV_PATH | `webdav_path` |
| WEBDAV_LAST_ETAG | `webdav_last_etag` |
| WEBDAV_SYNC_LOCK | `webdav_sync_lock` |
| SYNC_MODE | `sync_mode` |
| LANGUAGE | `language` |
| USER_GRID_COLUMNS | `user_grid_columns_preference` |
| FAB_POSITION | `fab_pos_v2` |
| DEBUG_MODE | `fc2_debug_mode` |
| CARD_DENSITY | `card_density` |
| LAST_SYNC_RESULT | `last_sync_result` |
| SETTINGS_SEARCH_QUERY | `settings_search_query` |
| SETTINGS_COLLAPSED_GROUPS | `settings_collapsed_groups` |
| SETTINGS_PRESET | `settings_preset` |
| ACCENT_COLOR | `accent_color` |

### L99 `DATABASE`
`NAME: "fc2_enhanced_db"`（IndexedDB/Dexie 库名）。

### L102 `CACHE`
`MEMORY_MAX_SIZE: 1e3`（1000 条内存缓存）；`MEMORY_EXPIRATION_MS: 5*60*1e3` = 300000（5 分钟）；`EXPIRATION_MS: 14*24*60*60*1e3` = 1209600000（14 天，落盘缓存）；`PREVIEW_MAX_SIZE: 5`（图集预览最多 5 张）；`NEGATIVE_MAGNET_EXPIRATION_MS: 12*60*60*1e3` = 43200000（12 小时负缓存，磁力未找到的短期记忆）。

### L110 `UI_CONSTANTS`
`Z_INDEX_MAX: 2147483647`；`Z_INDEX_TOOLTIP: 1e5`；`DEFAULT_TIMESTAMP: "1970-01-01T00:00:00.000Z"`；`DEFAULT_SYNC_FILENAME: "fc2_enhanced_sync.json"`；`PLACEHOLDER_IMAGE: "https://placehold.co/400x300?text=No+Image"`；`SWIPE_DISMISS_THRESHOLD: 100`（px，移动端下滑关闭面板阈值）。

### L118 `DOM_IDS`
`UI_HOST: "fc2-modern-ui-host"`；`SETTINGS_HOST: "fc2-enh-settings-host"`；`SETTINGS_CONTAINER: "fc2-enh-settings-container"`；`TAB_CONTENT: "tab-content-container"`；`LOG_LIST: "debug-log-list"`。

### L125 `CSS_CLASSES`（26 项，全部原样）
`card-rebuilt`(cardRebuilt)、`processed-card`、`no-magnet`、`hide-no-magnet`、`video-preview-container`、`static-preview`、`preview-element`、`hidden`、`info-area`、`custom-card-title`、`fc2-id-badge`、`card-meta`、`card-meta-item`、`card-action-row`、`copied`(badgeCopied)、`preserved-icons-container`、`resource-links-container`、`resource-btn`、`is-loading`(btnLoading)、`magnet`(btnMagnet)、`tooltip`、`button-text`、`preview-container`(extraPreviewContainer)、`preview-title`、`preview-grid`、`is-censored`、`hide-censored`、`is-viewed`、`hide-viewed`、`is-downloaded`、`btn-play-fullscreen`（共 31 个字符串值）。

### L159 `NETWORK`
`CHUNK_SIZE: 16`；`MAX_RETRIES: 3`；`TIMEOUT_MS: 1e4`；`HEALTH_CHECK_TIMEOUT: 5e3`。

### L165 `TIMING`（全表，含值）
DEBOUNCE_MS 300 / THROTTLE_MS 200 / RETRY_DELAY_MS 1000 / MAGNET_BASE_DELAY_MS 800 / UI_TRANSITION_FAST 150 / UI_TRANSITION_NORMAL 300 / UI_TRANSITION_SLOW 500 / UI_ANIMATION_BADGE 600 / TOAST_DEFAULT_DURATION 3000 / RELOAD_DELAY_FAST 800 / RELOAD_DELAY_NORMAL 1500 / SCRIPT_INJECTION_DELAY 400 / SYNC_DEBOUNCE_MS 2000 / SYNC_INIT_DELAY 5000 / MAGNET_RANDOM_DELAY_MS 3000 / CLOUDFLARE_BACKOFF_MS 60000 / FD2_BACKOFF_MS 300000（5 分钟）/ RATE_LIMIT_BACKOFF_MS 60000 / OCILI_DELAY_MS 2000 / OCILI_RANDOM_DELAY_MS 2000 / ACTRESS_BASE_DELAY_MS 1500 / ACTRESS_RANDOM_DELAY_MS 1500 / POLITE_DELAY_MS 200 / MAGNET_JITTER_MS 3000 / POLL_INTERVAL_MS 100 / POLL_TIMEOUT_MS 30000 / DOM_READY_TIMEOUT 10000 / PREVIEW_ERROR_DELAY 3000 / LINK_PRELOAD_TIMEOUT 60000 / MAX_BACKOFF_MS 600000（10 分钟）/ PREVIEW_JITTER_MS 500。
（源码缩进不齐，是打包时不同模块合并留下的痕迹，值可直接照抄。）

### L199 `CLOUDFLARE_INDICATORS`
`["Just a moment...", "Checking your browser", "Attention Required!", "Cloudflare"]` —— 用于判断响应是否被 CF 拦截。

### L200 `VALIDATION`
`ACTRESS_NAME_MAX_LENGTH: 20`；`ACTRESS_NAME_MIN_LENGTH: 2`；`JAV_ID_REGEX: /^(?=.*[A-Z])[A-Z0-9-]{1,10}-\d{2,8}$/i`（含至少一个大写字母、`PREFIX-NUM` 结构）。

### L205 `EXTERNAL_URLS`（17 条，`{id}`/`{url}` 占位）
SUPJAV `https://supjav.com/zh/?s={id}`；MISSAV_FC2 `https://missav.ws/cn/fc2-ppv-{id}`；MISSAV `https://missav.ws/cn/{id}`；TKTUBE `https://tktube.com/zh/search/{id}/`；JAVDB `https://javdb.com/search?q={id}&f=all`；JAVBUS `https://www.javbus.com/{id}`；JAVLIBRARY `https://www.javlibrary.com/cn/vl_searchbyid.php?keyword={id}`；DMM `https://www.dmm.co.jp/search/=/searchstr={id}`；FC2 `https://adult.contents.fc2.com/article/{id}/?tag=TXpZM05EY3lORFk9`（固定 base64 tag，绕年龄确认）；FC2PPVDB `https://fc2ppvdb.com/articles/{id}`；FD2PPV `https://fd2ppv.cc/articles/{id}`；FC2CMADB `https://fc2cmadb.com/articles/{id}`；FC2DB `https://fc2db.net/work/{id}/`；SUKEBEI `https://sukebei.nyaa.si/?f=0&c=0_0&q={id}`；GOOGLE_LENS `https://lens.google.com/uploadbyurl?url={url}`；FOURHOI_COVER `https://fourhoi.com/fc2-ppv-{id}/cover.jpg`；FOURHOI_BASE `https://fourhoi.com`；PAIPANCON_COVER `https://paipancon.com/fc2daily/data/FC2-PPV-{id}/cover.jpg`。

### L225 `SCRAPER_URLS`（4 条）
SUKEBEI_SEARCH `.../?f=0&c=0_0&q={query}&s=seeders&o=desc`（按做种数降序）；OCILI_SEARCH `https://0cili.eu/search?q={query}`；PAIPANCON_DETAIL `https://paipancon.com/fc2daily/detail/FC2-PPV-{id}`；PAIPANCON_BASE `https://paipancon.com`。

### L231 `MAGNET_CONFIG`
`MAX_CONCURRENCY: 16`；`MAX_RETRIES: 2`；`RETRY_DELAY: 1e3`；`PREDICTIVE_LIMIT: 16`；`DEFAULT_TYPE: "fc2"`；`SEARCH_TIMEOUT_MS: 6e4`（60 秒）。

### L239–L269 黑名单与模式
- `PREVIEW_BLACKLIST`：`["moechat_ads.jpg", "mc.yandex.ru", "linglan_ad1.jpg"]`（图集里要剔除的广告图）。
- `JAV_PREFIX_BLACKLIST`：`["FC2","PPV","PAGE","LIST","NEW","BEST","FILE","VIEW"]`。
- `ACTRESS_BLACKLIST_STRINGS`（19 个中文站内导航词）：首页/分类/我的/搜索/排行榜/导航/菜单/更多/全部/女优/无码/有码/素人/流出/破解/解密/合集/个人拍摄/個人撮影。
- `ACTRESS_BLACKLIST` 正则：`[/Top\s*\d+/i, /^[\d\s]+$/]`。
- `PATTERNS`：`FC2_PPV_PREFIX: "FC2-PPV-"`、`PAIPANCON_COVER: "cover.jpg"`、`PAIPANCON_MAIN: "main.jpg"`、`CENSORED_INDICATOR: "icon-mosaic_free color_free0"`（DOM class 组合，判断无码）、`FD2PPV_SELLER_MARKER: "賣家"`（繁体）。

### L271–L284
- `SYNC_STATUS`：idle / syncing / success / error / conflict。
- `SUPABASE_ENDPOINTS`：TOKEN `/auth/v1/token`、SIGNUP `/auth/v1/signup`、USER_HISTORY `/rest/v1/user_history`。
- `SYSTEM_KEYS.MESSAGING_CHANNEL: "fc2-enhanced-sync"`（BroadcastChannel 名）。

---

## 2. Logger 体系（L286–L635）

### L286 `LogLevel` 枚举（TS const enum 编译产物）
`SILENT=0, ERROR=1, WARN=2, INFO=3, DEBUG=4, TRACE=5`；别名 `NONE=0`（与 SILENT 同值）、`SUCCESS=3`（与 INFO 同值）。因此 **success 与 info 完全等价**，日志里不会出现独立 SUCCESS 级别。

### L298 常量
`MAX_HISTORY$1 = 500`；`PREFIX = "[FC2-ENH]"`；`DEDUP_WINDOW_MS = 2e3`；`THROTTLE_WINDOW_MS = 5e3`；`THROTTLE_BURST = 3`。

### L303 `LEVEL_NAMES`
反向映射 0→SILENT、1→ERROR、2→WARN、3→INFO、4→DEBUG、5→TRACE。

### 纯函数
- L311 `formatTime()`：`HH:MM:SS.mmm`，全部 `padStart(2/3,"0")`。
- L319 `makeKey(level, module, message)` → `` `${level}|${module}|${message}` ``（去重/节流键）。
- L320 `shouldOutputLogLevel(level, currentLevel)` → `level <= currentLevel`。
- L321 `buildLogEntry(level, module, message, data, traceId)`：对象 `{level, levelName, module, message, timestamp, count:1}`，`data !== undefined` 才挂 `data`，`traceId` 为真才挂 `traceId`（可选字段不污染 JSON）。
- L331 `appendHistoryEntry(history, entry)`：push 后若超过 500 条，`splice(0, len-500)` 丢弃最旧。
- L337 `formatLogTag(entry)` → `[FC2-ENH] [traceId] [LEVEL] [module]`。
- L341 `outputLogEntry(entry, currentLevel)`：先判级别；按级别分派 `console.error/warn/debug/log`（DEBUG 与 TRACE 都走 `console.debug`，INFO 及默认走 `console.log`）。
- L366 `createThrottleNoticeEntry(suppressed)`：合成一条 DEBUG 级、"Throttle" 模块、文案 `Suppressed N repeated messages in 5000ms` 的条目。

### 脱敏（L375–L406）
- `SENSITIVE_KEY_RE = /(authorization|token|secret|password|passwd|api[-_]?key|jwt|cookie|refresh)/i` —— 命中即整个 value 替换成 `"***"`（**按 key 名匹配，递归到任意深度**）。
- `EMAIL_RE = /([A-Z0-9._%+-]{2})[A-Z0-9._%+-]*@([A-Z0-9.-]+\.[A-Z]{2,})/gi` → 保留前 2 字符 + `***@domain`。
- `QUERY_SECRET_RE = /([?&](?:token|key|apikey|api_key|auth|signature|password)=)([^&]+)/gi` → `prefix***`。
- `maskLogString(value)`（L378）：依次套 EMAIL → QUERY_SECRET → `Bearer\s+[A-Za-z0-9._-]+` 替换为 `Bearer ***`（该 Bearer 正则内联在 replace 中，无独立常量）。
- `sanitizeLogData(value)`（L379）：string→mask；Array→map 递归；非对象原样返回；对象→`Object.fromEntries`，敏感 key 置 `"***"`，其余递归。
- `exportSanitizedLogHistory(history, options)`（L396）：先按 `options.traceId` 过滤；`options.sanitized` 为假时浅拷贝返回（**未脱敏**），为真时对 message/data 脱敏。

### L408 `class LoggerImpl`（单例，L634 `const Logger = new LoggerImpl()`）
字段：`_enabled=false`、`_history=[]`、`_level=WARN`、`_timers:Map`、`_traceCounter=0`、`_groupDepth=0`、`_scopeCache:Map`、`_dedup:Map`、`_dedupFlushTimer=null`、`_throttle:Map`。
- getter `enabled`（L419）、`history`（L422，**先 `_flushDedup()` 再返回副本**）、`traceId`（L426，`t-${++counter}`）、`level`（L429）。
- `init()`（L432）：`GM_getValue("fc2_debug_mode", false)` 为真则 `enable(false)`（不写回）。全 try/catch 静默。
- `enable(persist=true)`（L441）：`_enabled=true`，`_level=TRACE`，持久化；`disable()`（L446）：`_enabled=false`，`_level=WARN`。
- `setLevel(level)` L451；`clear()` L454（清 history/dedup/throttle）。
- `scope(module)`（L459）：按 module 缓存 `{error,warn,info,debug,trace,success}` 六个闭包；`success` 转发到 `info`。
- `time(label)` L474 用 `performance.now()`；`timeEnd(label)` L477：差值的 `toFixed(2)`，合成 `"label: Xms"` 以 DEBUG/Timer 入栈，返回该字符串。
- 级别方法：`log/info`→INFO、`warn`→WARN、`error`→ERROR、`success`→INFO、`debug`→DEBUG、`trace`→TRACE（均 `(module, message, data, traceId)`）。
- `group(module,label,traceId)` L509：`_groupDepth++`，push `"[group:start] label"`；若 INFO 可输出则 `console.group`。`groupEnd()` L516：深度守卫，仅 `_enabled` 时 `console.groupEnd()`。
- `_persistDebugMode(persist, enabled)` L525：仅 persist 时 `GM_setValue("fc2_debug_mode", enabled)`。
- `_push(level, module, message, data, traceId)` L539 —— **核心管线**：
  1. `level > _level && level !== ERROR` 直接丢弃（ERROR 永远留底）；
  2. 生成 key；`level >= DEBUG` 时先过 `_checkThrottle(key)`，被抑制则 return；
  3. 去重：同 key 且 `now - firstTs < 2000ms` → `count++`、覆盖 `lastEntry.count`、有 data 则覆盖 `lastEntry.data`、`_scheduleDedupFlush()`，**不再输出**；
  4. 否则先 `_flushDedup()` 结算，再建 entry，写入 `_dedup`（`{count:1, firstTs, flushed:false, lastEntry}`），`_record` + `_output`。
- `_scheduleDedupFlush()` L564：只在无定时器时挂 2000ms 的 setTimeout。
- `_flushDedup()` L573：清定时器；对 `count>1 && !flushed` 的条目补一条 `(xN)` 的 `console.debug`；再删除 `now-firstTs > 2000` 的键。
- `_checkThrottle(key)` L594：窗口 5000ms 内 `count<=3`（THROTTLE_BURST）放行；超过则 `suppressed++`，首次被抑制时 `_scheduleThrottleSummary`，返回 true。
- `_scheduleThrottleSummary(key,state,now)` L612：延迟 `5000 - (now-windowStart)` 后，若 suppressed>0 则记录合并提示并 `console.debug`，随后从 `_throttle` 删除。
- `_record(entry)` L627 → `appendHistoryEntry`；`_output(entry)` L630 → `outputLogEntry(entry, this._level)`。
- L635 `exportLogHistory(options)` = `exportSanitizedLogHistory(Logger.history, options)`。

**语义小结**：历史环形缓冲 500 条、去重窗口 2s、节流窗口 5s / 突发 3 条、ERROR 永不因级别被吞、DEBUG/TRACE 走 console.debug、敏感字段按 key 名与字符串双通道脱敏。

---

## 3. DI 容器与事件（L637–L770）

### L637 `log$H = Logger.scope("Container")`；L638 `class Container`
- `services: Map`、`initialized: false`。
- `register(name, service)` L641：重名先 `warn("Service ${name} already registered, overwriting")` 再覆盖，返回 service（便于链式 `const X = AppContainer.register(...)`）。
- `get(name)` L648：缺失抛 `[Container] Service not found: ${name}`。
- `bootstrap()` L655：**两阶段**——Stage 1 依注册顺序 `await service.onInit()`；Stage 2 再 `await service.onBootstrap()`；任一失败 `log$H.error` 后抛出并中止；成功置 `initialized=true`，`Logger.group("Container","System bootstrap")` / finally `groupEnd()`。已初始化则直接返回（幂等）。
- `shutdown()` L692：对每个 service `onCleanup()`，清空 Map，置 false。
- L701 `const AppContainer = new Container()`（全局单例）。

### L704 `AppEvents`（字符串事件名，共 34 个）
`app:bootstrap`、`app:services-ready`、`app:ui-ready`、`app:state-changed`、`ui:theme-changed`、`ui:language-changed`、`ui:grid-changed`、`sync:status-changed`、`history:loaded`、`history:added`、`history:removed`、`history:cleared`、`site:reset`、`site:ready`、`magnet:found`、`magnet:failed`、`card:ready`、`view:state-changed`、`collection:health-progress`、`collection:updated`、`collection:stats-changed`、`collection:export`、`collection:import`、`ui:show-toast`、`ui:open-settings`、`ui:panel-opened`、`ui:panel-closed`、`history:changed`、`ui:filter-counts-changed`、`ui:config-changed`、`selection:changed`、`card:discovered`、`view:refresh-requested`、`site:detail-enhancement-requested`。

### L741 `class CoreEventsImpl`；L770 `const CoreEvents = new CoreEventsImpl()`
- `handlers: Map<event, Set<handler>>`。
- `on(event, handler)` L743：返回解绑闭包 `() => this.off(event, handler)`。
- `off(event, handler)` L750：从 Set 删除（空 Set 不回收）。
- `emit(event, data)` L756：先 `log$G.trace("Emit: ${event}", data)`；逐个 try/catch 调用，异常仅 `log$G.error("Handler error for ${event}")`，**不影响其他订阅者**（同步派发）。

---

## 4. 跨标签页消息（L772–L822）

- L773 `MessageType`：`SETTING_UPDATE`、`HISTORY_UPDATE`、`UI_REFRESH`（值即同名大写字符串）。
- L779 `class MessagingServiceImplementation`：
  - `CHANNEL_NAME = SYSTEM_KEYS.MESSAGING_CHANNEL`（`fc2-enhanced-sync`）；`tabId = Math.random().toString(36).substring(2,11)`（9 位 base36 随机串）；`channel=null`；`listeners: Set`。
  - `createChannel()` L784 → `new BroadcastChannel("fc2-enhanced-sync")`。
  - `onInit()` L787：先 `onCleanup()`；建频道；`onmessage` 中 `msg.sourceTabId === this.tabId` 则忽略（防自回环），否则 `log$F.debug` 并广播给所有 listeners。
  - `broadcast(type, payload)` L797：懒建频道；消息体 `{type, payload, sourceTabId}`；`postMessage`。
  - `onMessage(handler)` L809：加入 Set，返回删除闭包。
  - `destroy()` L813：清 listeners、`channel?.close()`、置 null；`onCleanup()` L818 调 destroy。
- L822 注册为 `messaging-service`。

---

## 5. Config / 本地化（L824–L867）

- L824 `Config`：`{EXTERNAL_URLS, SCRAPER_URLS, STORAGE_KEYS, TIMEOUTS:{API: 2e4}, CLASSES: CSS_CLASSES, CACHE_EXPIRATION_DAYS: 14, COPIED_BADGE_DURATION: 1500}`。**接口默认超时 20 秒**，复制徽标 1.5 秒回弹。
- L834 `DEFAULT_LOCALE = "en-US"`；L835 `LEGACY_LOCALE_MAP = {zh:"zh-CN", en:"en-US", ja:"ja-JP"}`。
- L840 `normalizeLocalePreference(preference)`：空/`"auto"`→`"auto"`；命中 legacy 映射→映射值；否则小写前缀 `zh/en/ja` 归一到 `zh-CN/en-US/ja-JP`；其余回 `en-US`。
- L856 `resolveBrowserLocale(browserLocale)`：小写后前缀匹配，zh→zh-CN、ja→ja-JP，其余 en-US。
- L862 `resolveLocalePreference(preference, browserLocale="en-US")`：`auto` 走浏览器探测，否则 normalize。

---

## 6. CryptoService（L869–L995）

常量：L869 `MASTER_KEY_STORAGE = "__crypto_master_key_v1"`；L870 `DEFAULT_SECRET_PREFIX = "fc2ppvdb-enhanced"`。

`class CryptoServiceImpl`（L871，单例 L995）：
- `getScriptVersion()` L872：`GM_info.script.version` 字符串化，取不到返回 `""`。
- `getScriptName()` L876：默认 `"unknown-script"`。
- `getDefaultPassword()` L880 —— **口令派生链**：
  1. `fallback = "fc2ppvdb-enhanced:" + scriptName + ":v1"`；
  2. 无 GM 存储 API 时直接返回 fallback；
  3. 读 `GM_getValue("__crypto_master_key_v1", "")`，非空字符串则用它；
  4. 否则 `seed = 脚本版本号 || fallback`，写入 GM 存储并返回。
  ⇒ 实际默认口令 = **脚本版本号**（如 `"2.1.4"`），且首次运行后固化，升级版本不会改口令。
- `getLegacyPasswords()` L889 —— **向后兼容候选集**：以当前版本为基础，`major.minor.(patch-1..patch-5)`（遇负中断），若 `minor>0` 再加 `major.(minor-1).0..9`；返回去重数组（仅当版本号符合 `^\d+\.\d+\.\d+$`）。
- `decodeCiphertext(text)` L908：`atob` → 逐字节转 `Uint8Array`；长度 ≤12 抛 `"Cipher payload too short"`。
- `decryptWithPassword(text, password)` L917：前 **12 字节为 IV**，其余为密文；`AES-GCM` 解密，`TextDecoder` 出文本。
- `getSalt(keyStr)` L925：`SHA-256(keyStr)` 后取**前 16 字节**当盐（盐 = 口令哈希，非随机盐，可离线爆破，安全性弱）。
- `getKey(password)` L931：`importKey("raw", utf8(password), "PBKDF2")` → `deriveKey({PBKDF2, salt, iterations: 1e5, hash:"SHA-256"}, AES-GCM 256, extractable=true, ["encrypt","decrypt"])`。
- `encrypt(text, password)` L951：口令缺省用 `getDefaultPassword()`；`crypto.getRandomValues(new Uint8Array(12))` 作 IV；AES-GCM 加密；`combined = iv||cipher`；**8192 字节分块** `String.fromCharCode(...subarray)` 拼 binary 再 `btoa`（避免大数组 spread 爆栈）；失败 `Logger.error("Crypto","Encryption failed")` 并抛 `new Error("Encryption failed",{cause})`。
- `decrypt(encryptedText, password)` L973：空串直接 `""`；候选口令 = 显式 password，或 `[默认口令, ...legacy]` 去重；逐个试，全失败 `Logger.error("Crypto","Decryption failed")` 后抛错。**这是版本升级后旧密文仍可解的关键**。
- `calculateChecksum(data)` L987：string 原样、其他 `JSON.stringify`；`SHA-1` 摘要转小写 hex（40 字符）——用于同步冲突判定，非安全用途。

---

## 7. Storage / Utils（L997–L1029）

- L997 `Storage`：`get(key, def)`（无 GM 时返回 def）；`set(key, val)`；`getEncrypted(key, def)` L1002（空值回 def，否则 `CryptoService.decrypt`）；`setEncrypted(key, val)` L1007；`delete(key)` L1011（`GM_deleteValue`）。
- L1016 `Utils`：`debounce(func, delay)`（共享 timer，**不返回取消函数**）；`chunk(arr, size)`（`Math.ceil(len/size)` 切片）；`sleep(ms)`（Promise+setTimeout）；`copyToClipboard(text)`（`GM_setClipboard`，无降级）。

---

## 8. MediaUtils（L1031–L1114）—— ID 解析核心

- `extractFC2Id(url)` L1032：正则 `/(?:articles\/|fc2-ppv-|fc2-|work\/|watch\/|^)(\d{5,8})(?:$|\/|\.|_)/i`，取捕获组 1，失败 `null`（**5–8 位数字**）。
- `parseVideoId(text, url="")` L1033 —— 优先级链：
  1. 归一化：`(text+" "+url)`，`[+\s_]` → `-`，转大写；
  2. FC2 前缀：`/(?:FC2[^\d]*PPV[^\d]*|FC2-)(\d{5,8})/i` → `{id, type:"fc2"}`；
  3. URL 兜底 `extractFC2Id`；
  4. JAV：`/([A-Z0-9]{2,20})[^A-Z0-9]*?(\d{2,8}(?:-\d{1,4})?)/`；前缀全数字则跳过；`DM` 且输入含 `/DM` 或 `-DM` 返回 `null`（排除日期误判）；别名归一 `PONDO|1PONDO→1PON`、`MUSUME|10MUSUME→10MU`、`PACOPACOMAMA→PACO`、`CARIBBEANCOM→CARIB`；前缀不在 `JAV_PREFIX_BLACKLIST` 才返回 `PREFIX-NUM`；
  5. 日期型：`/(\d{6,8})-(\d{1,4})/`，且日期段长度必须为 6 或 8；
  6. 裸 FC2 号：`/(?:^|[^A-Z0-9])(\d{5,10})(?:$|[^A-Z0-9])/`；
  7. 全失败 `null`。
- `cleanActressName(name)` L1065：trim；命中 19 个导航词或两条黑名单正则 → null；长度不在 2–20 → null；否则返回。
- `formatDate(dateStr)` L1073：`new Date` 无效则原样返回；否则 `toLocaleDateString(undefined, {year:"numeric",month:"2-digit",day:"2-digit"})`。
- `cleanImageUrl(url)` L1087：去掉 `!WxH.jpg|jpeg|png|webp` 尺寸后缀（还原原图）——正则 `/!\d+x\d+\.(jpg|jpeg|png|webp)/gi`。
- `parseDateIdParts(id)` L1091：正则 `^(1PON|10MU|CARIB|PACO|1PONDO|10MUSUME|CARIBBEANCOM|PACOPACOMAMA)-(\d{6,8})-(\d{1,4})$`；把短码还原为全称（1PON→1PONDO 等），并附 `shortMap` 反查，返回 `{brand, short, date, serial}`。

---

## 9. `h()` 虚拟 DOM 与 innerHTML 消毒（L1116–L1163）

`h(tag, props={}, ...children)`：
1. `document.createElement(tag)`；
2. 遍历 props：
   - `className` → `el.className`；
   - `style` 且为对象 → 逐项：`--` 开头用 `el.style.setProperty`（CSS 变量），其余 `el.style[sKey]=String(v)`；
   - `dataset` 对象 → `Object.assign(el.dataset, val)`；
   - `on*` 且值为函数 → **key 小写去 `on` 前缀** 后 `addEventListener`（故 `onClick` 也能生效）；
   - `innerHTML`（L1132）→ **消毒链**：若 tag 是 `style` 则改走 `el.textContent`（避免 CSS 被误杀）；否则依次剔除 `<script>…</script>`、`<iframe|object|embed|form|base>…</…>`（含未闭合）、`on\w+=…` 属性、`javascript:` 字面、`data: text/html`→`data:blocked`；若原文被改动则 `Logger.warn("DOM","Sanitized unsafe innerHTML")`；最后 `el.innerHTML = sanitized`；
   - 其余：`val` 非 null/undefined/false 时，**优先 `key in el` 走属性赋值**，否则 `setAttribute`；
3. children 扁平化（`flat()`），跳过 null/undefined/false，`Node` 直接 append，其他转 `createTextNode(String(child))`。

**已知弱点**：消毒只覆盖上述 5 类模式，`<svg onload>` 已被 on* 正则覆盖，但 `<img src=x>`、CSS `expression`、`srcset` 等未过滤；`style` 标签走 textContent 是唯一安全分支。

`getBestImageSource(img)` L1155：优先 `data-original` → `data-src` → `data-lazy-src` → `img.src`；若取到的是 `data:image` 或含 `pixel.gif`，则**回退到三个 data-* 原值**（都不含 `src`），用于从占位图还原真图。

---

## 10. ID 归一化（L1165–L1187）

`IdNormalizer.normalize(raw)`：trim + 大写；`/^(?:FC2|PPV)?-?(\d{5,8})$/` 命中则返回数字并 **去掉前导 0**（`"0012345"→"12345"`，全 0 则 `""`）；符合 `JAV_ID_REGEX` 原样返回；其他原样返回。
`isSame(id1, id2)`：任一为空 false；全等 true；**去横线后相等** 也 true（`ABP-123` == `ABP123`）。

---

## 11. HTTP、防盗链与图片加载（L1189–L1312）

- L1189 `http(url, options)`：`responseType/type` 默认 `"json"`；对象 body 自动 `JSON.stringify` 并加 `Content-Type: application/json`；`timeout` 默认 `Config.TIMEOUTS.API`（20000）；2xx 时 json 分支 `res.response || JSON.parse(res.responseText)`，解析失败返回 `responseText`；非 2xx `reject({status, statusText, response})`；`onerror` reject `{status:0, statusText:"Network Error"}`；`ontimeout` reject `{status:408, statusText:"Timeout"}`（**这个 408 被 RetryManager 识别为可重试**）。
- L1224 `normalizeBlob(value)`：已是 Blob 直接用；有 `arrayBuffer()` 的响应包成 `new Blob([buf], {type})`；否则抛 `"Response was not a Blob"`。
- L1232 `fetchBlob(url, headers)`：`GM_xmlhttpRequest` + `responseType:"blob"`，超时同上；2xx → `normalizeBlob`；非 2xx reject `{status,statusText}`；超时 reject `Error("Timeout")`。
- L1252 `fetchImageAsBlobUrl(url, headers)`：`fetchBlob` 后 `URL.createObjectURL`。
- L1256 `getBypassHeaders(url)` —— **防盗链核心**：含 `paipancon.com` → `Referer: https://paipancon.com/`；含 `fd2ppv.cc` → `Referer: https://fd2ppv.cc/`；其他无头。
- L1266 `attachMediaBypass(el, ...fallbacks)` —— **错误驱动兜底**：注册一次性 `error` 监听；触发时若当前 src 为空 / `blob:` / 含 `data:image` / 含 `placeholder` 则放弃（防死循环）；否则先移除监听，尝试 `fetchImageAsBlobUrl(currentSrc, getBypassHeaders(currentSrc))` 换成 blob URL 并重新挂监听；抓取失败则从 fallbacks 里挑第一个不等于当前 src 的，设置为新 src，并把**剩余 fallback 递归** `attachMediaBypass`。
- L1291 `smartLoadMedia(el, src, ...fallbacks)` —— **预先绕过**：src 空/blob/data 直接赋值返回；若 src 含 `paipancon.com` 或 `fourhoi.com`（`isProblematic`），**不等 error**，直接 fetch 成 blob URL 再赋值，失败则递归下一个 fallback；其他域名直接 `el.src = src` 并 `attachMediaBypass` 惰性兜底。
- 结论：图片链路三级 —— ① 直接 src；② 预取 blob（paipancon/fourhoi 强制）；③ error 触发 blob 重取 + 递归 fallback（多域名封面备份）。

---

## 12. RetryManager（L1314–L1388）

- L1315 `getStatus(error)`：`error.status` 是 number 才返回，否则 undefined。
- L1320 `isServerErrorStatus(status)`：500 ≤ status < 600。
- L1321 `class RetryManager`：
  - `static defaultConfig`（L1322）：`maxRetries:3`；`backoffMs:[1e3,3e3,5e3]`；`shouldRetry`：`status===0 || isServerErrorStatus`。
  - `static async executeWithRetry(operation, config={})`（L1330）：合并配置；`for attempt = 0..maxRetries`（**总共 maxRetries+1 次**）；成功即返回；最后一次失败 `log$E.error("All retries exhausted")` 抛出；`shouldRetry` 为假 `log$E.warn("Error not retryable")` 直接抛；`onRetry(error, attempt+1)` 包 try/catch（回调异常只 warn）；delay 取 `backoffMs[attempt]`，越界回退最后一档，再不行 0；`sleep` 后重试。
  - `static presets`（L1361）：
    - `network(onRetry)`：3 次，`[1e3,3e3,5e3]`，可重试 `status 0 / 408 / 5xx`；
    - `sync`：2 次，`[2e3,5e3]`，**401/403 不重试**（认证错误无意义）；
    - `magnet`：2 次，`[1500,3e3]`，**429 不重试**（限流要退避而非紧重试）。

---

## 13. GzipService（L1390–L1439）

`class GzipServiceImpl`（单例 L1439）：`_isSupported=null` 惰性缓存。
- `isSupported()` L1393：`typeof CompressionStream === "function" && typeof DecompressionStream === "function"`。
- `compress(data)` L1402：不支持则原样（非 Blob 包成 `application/json` Blob）；支持则 `stream().pipeThrough(new CompressionStream("gzip"))` → `new Response(...).blob()`；异常 `log$D.error` 后降级为未压缩 Blob。
- `decompress(data)` L1415：不支持直接 `data.text()`；先 `checkIfGzip`，非 gzip 也 `text()`（**兼容明文**）；否则 `DecompressionStream("gzip")`。
- `checkIfGzip(blob)` L1432：`size<2` false；读前 2 字节，**魔数 `31,139`（0x1F 0x8B）**。

---

## 14. DeviceService / BrowserService（L1441–L1523）

`class DeviceService`（全静态，L1442）：
- `_platform` 缓存；`platform` getter 触发 `detectPlatform()`。
- `detectPlatform()` L1450：优先 `GM_info.platform.{os,browserName}`；unknown 时按 UA 兜底 `android / iphone|ipad|ipod→ios / windows / macintosh→macos / linux`；`isTouch = "ontouchstart" in window || maxTouchPoints>0 || matchMedia("(pointer: coarse)")`；`isSmallScreen = matchMedia("(max-width: 768px)")`；`isMobile = android||ios||(isSmallScreen && isTouch)`；`log$C.debug("[Precision Detect] OS:…, Small:…, Touch:… -> MobileMode:…")`；返回 `{os, browser, isMobile, isTouch, isSmallScreen}`。
- 判定：`isMobile()`、`isPhone()`=移动OS且小屏、`isTablet()`=移动OS且非小屏、`isDesktop()`=非移动OS且非小屏、`isTouch()`、`isMobileOS()`。

`class BrowserService`（L1496）：
- `openTab(url, active=true)` L1497：`GM_openInTab(url, {active, insert:true, setParent:true})`，异常降级 `window.open(url,"_blank","noopener,noreferrer")`。
- `notify(text, title="FC2PPVDB Enhanced", image, onClick)` L1508：`GM_notification`，`image` 缺省 `https://fc2ppvdb.com/favicon.ico`，`timeout: 5e3`，带 `onclick`。

---

## 15. 状态管理（L1525–L1831）

### 敏感字段映射
- L1525 `STATE_SERVICE_SENSITIVE_PROPS = ["supabaseKey","supabasePassword","webdavPass"]`。
- L1526 `STATE_SERVICE_SENSITIVE_MAP = {supabaseKey:"SUPABASE_KEY", supabasePassword:"SUPABASE_PASSWORD", webdavPass:"WEBDAV_PASS"}`（值是 STORAGE_KEYS 的 **键名**，使用时再 `STORAGE_KEYS[...]` 解引用）。
- L1531 `looksLikeCiphertext(value)`：非空、`length>=24`、`^[A-Za-z0-9+/=]+$`（用于区分"解密失败"与"明文待迁移"）。

### L1534 `createDefaultAppState()` —— 全部默认值（产品文档基线）
`previewMode:"static"`、`hideNoMagnet:false`、`hideCensored:false`、`enableHistory:true`、`hideViewed:false`、`enableFollows:false`、`supjavSortByViews:false`、`loadExtraPreviews:false`、`enableQuickBar:true`、`showViewedBtn:true`、`showIdBadge:true`、`enableMagnets:true`、`enableExternalLinks:true`、`enableActressName:true`、`language: normalizeLocalePreference(Storage.get(LANGUAGE,"auto")||"auto")`、`lastSyncTs: "1970-01-01T00:00:00.000Z"`、`supabaseUrl/Key/Email/Password: ""`、`webdavUrl/User/Pass: ""`、`webdavPath: "fc2_enhanced_sync.json"`、**`syncMode:"none"`（默认不同步）**、`syncStatus:"idle"`、`syncInterval: 5`（分钟）、`replaceFc2Covers:true`、`enabledPortals: ["supjav","missav","tktube","javdb","javbus","javlibrary","dmm","fc2","fc2ppvdb","fd2ppv","fc2db","fc2cmadb","sukebei"]`（13 个，顺序即展示顺序）、`userGridColumns: Number(Storage.get(...,0))||0`（0 = 自动）、`debugMode:false`、`cardDensity:"balanced"`（另有 compact/comfortable 未在此出现）、`cardPrimaryActions: ["id","viewed","play","preview","magnet","external"]`、`lastSyncResult:null`、`settingsSearchQuery:""`、`settingsCollapsedGroups:[]`、`settingsPreset:"custom"`、`accentColor:"#ffffff"`、`isSelectionMode:false`。

### 门户顺序修复
- L1591 `insertPortalAfter(enabledPortals, anchorId, portalId)`：非数组 / 已含 portalId / 不含 anchorId → 原样返回（**不修改入参**）；否则拷贝后 `splice(indexOf(anchor)+1, 0, portalId)`。
- L1599 `normalizeEnabledPortals(list)`：`insertPortalAfter(list,"missav","tktube")` 再 `insertPortalAfter(...,"fc2db","fc2cmadb")` —— 为老用户补上新增站点且保证相对顺序。

### 读取与合并
- L1604 `createStoredAppState()`：`defaults` + `Storage.get("settings_v1",{})`；若 `stored.syncMode === undefined`，从独立键 `sync_mode` 读值，仅接受 `["none","supabase","webdav"]` 否则 `"none"`；`{...defaults, ...stored}`；再 normalize language 与 enabledPortals。

### 持久化
- L1616 `createPersistState(log)`：`Utils.debounce(async data => {...}, TIMING.DEBOUNCE_MS)`（300ms 合并写）。
  - **剔除字段**：`syncStatus`、`supabaseKey`、`supabasePassword`、`webdavPass`、`isSelectionMode`（前 4 个不入明文库，第 5 个是纯 UI 瞬态）。
  - `Storage.set("settings_v1", toSave)`；
  - 再对三个敏感 prop：值为非空字符串才 `Storage.setEncrypted(STORAGE_KEYS[...], value)`（AES-GCM 落盘）；
  - 失败 `log.error("Failed to save state")`（不抛出，避免打断 UI）。

### Proxy 状态代理
- L1644 `createStateProxy({rawState, persistState, shouldBroadcast, broadcastUpdate, emitStateChange, emitLanguageChange})`：
  - `get`：数组**返回副本**（防外部 push 绕过 Proxy），其余 `Reflect.get`。
  - `set`：prop 非 string 或不在 target 中 → 仅 `Reflect.set` 返回 true（**新增未知属性不持久化、不广播**）；`language` 先 normalize；值相同（含对象 `JSON.stringify` 相等）→ 直接 return true（**去抖关键**）；写 target；**`syncStatus` 特例**：只 `emitStateChange` 不持久化不广播（瞬态）；其余：`persistState(target)` → `shouldBroadcast()` 时 `broadcastUpdate({prop,value})` → `cardPrimaryActions` 额外 `CoreEvents.emit(AppEvents.CONFIG_CHANGED,{key,value})` → `emitStateChange` → `language` 额外 `emitLanguageChange`。

### 敏感字段水合
- L1696 `hydrateSensitiveState(proxy, log)`：对 3 个 prop 读原始密文；无值跳过；`CryptoService.decrypt(raw)` 成功则写回 proxy（触发持久化＝重新加密，**密钥轮换效果**）；失败时：若 `looksLikeCiphertext(raw)` → `log.error("Failed to decrypt secret: X")` 并 **保留密文不动**；否则视为明文老数据 → `log.warn("Migrating plain-text secret: X")`，`setEncrypted` 迁移并把明文写入 proxy。

### 跨标签同步
- L1721 `bindCrossTabStateSync(onRemoteUpdate)`：
  - 订阅 `MessagingService.onMessage`，只处理 `SETTING_UPDATE`；
  - 若 `GM_addValueChangeListener` 可用，监听 `settings_v1`，**仅 `remote===true`** 生效（本标签写入不回流）；逐 key 比较 `!==` 或 `JSON.stringify` 差异，差异项回调 `onRemoteUpdate({prop,value})`；
  - 返回聚合清理函数（解绑 messaging + `GM_removeValueChangeListener`）。双通道（BroadcastChannel 快、GM 存储事件兜底）可能重复触发，由下游值相等判断去重。

### L1750 `class StateService`
- 字段：`proxy`、`ready`（Promise）、`skipBroadcast=false`、`resolveReady`、`detachCrossTabSync`、`detachDebugModeListener`。
- 构造（L1757）：建 ready Promise；`createPersistState(log$A)`；`createStateProxy` 注入 `shouldBroadcast: () => !this.skipBroadcast`、`broadcastUpdate`= `MessagingService.broadcast(SETTING_UPDATE, change)`、`emitStateChange`=`CoreEvents.emit(STATE_CHANGED,{prop,value})`、`emitLanguageChange`=`CoreEvents.emit(LANGUAGE_CHANGED, language)`。
- `onInit()` L1777：先 `onCleanup()`（幂等重建）；`log$A.debug("Initializing StateService (secret decryption)")`；绑定跨标签回调 —— **若本地值已相等则跳过，否则 `skipBroadcast=true` 写入再复位**（防广播风暴）；订阅 `debugMode` 变化 → `Logger.enable(false)/disable(false)`（不写 GM，避免与状态键互踢）；`proxy.debugMode` 初值真则 enable；`await hydrateSensitiveState`；`resolveReady()`；`log$A.info("StateService ready")`。
- `onCleanup()` L1805：解绑两监听，`skipBroadcast=false`。
- `on(prop, listener)` L1812：**重载** —— 传函数时当作全局 STATE_CHANGED handler；传字符串时只在 `change.prop === prop` 时回调 `listener(change.value)`。
- L1828 `createStateService()` 工厂；L1831 注册为 `"state"`（与 `messaging-service` 同为容器早期服务）。

---

## 16. CSS 设计令牌（L1833–L2000+，`const tokens = \`...\``）

大段模板字符串，之后应由 `GM_addStyle` 注入。变量前缀统一 `--fc2-`。

- **阴影**（L1840）：`--fc2-shadow-sm 0 1px 2px rgba(0,0,0,.3)`、`-md 0 4px 12px rgba(0,0,0,.4)`、`-lg 0 10px 30px rgba(0,0,0,.5)`、`-glow 0 0 15px rgba(var(--fc2-primary-rgb),.25)`。
- **透明度刻度**（L1846–L1863）：none 0 / ghost .02 / 04 .04 / subtle .08 / 10 .1 / 12 .12 / 15 .15 / 16 .16 / 20 .2 / 24 .24 / 30 .3 / muted .35 / 40 .4 / 45 .45 / 50 .5 / dim .6 / strong .85 / full 1。
- **颜色（Catppuccin 风味深色）**：bg `#0a0a0c`、surface `rgba(22,22,26,.8)`、surface-float `rgba(28,28,34,.92)`、surface-low `rgba(255,255,255,.015)`、surface-lowest `.01`、surface-item `.03`、text `#f4f4f7`、text-dim `#9494a0`、text-muted `#62626e`、border `rgba(255,255,255,.08)`、primary `#ffffff`、on-primary `#000000`、success `#34d399`、danger `#f87171`、warn `#fab387`、info `#89b4fa`、accent `#e4e4e7`、text-bright `#ffffff`、text-shadow `0 1px 2px rgba(0,0,0,.5)`。
- **语义 RGB**：black `0,0,0`、primary `255,255,255`、success `52,211,153`、danger `248,113,113`、warn `250,179,135`、info `137,180,250`。
- **动效曲线**：ease-out `cubic-bezier(.16,1,.3,1)`、ease-in `cubic-bezier(.7,0,.84,0)`、ease-standard `cubic-bezier(.4,0,.2,1)`、ease-spring `cubic-bezier(.34,1.56,.64,1)`；时长 fast .18s / base .24s / slow .38s。
- **间距（8px 栅格）**：xxs 2 / xs 4 / sm 8 / base 12 / md 16 / lg 24 / xl 32 / 2xl 40。
- **排版**：text-xs 12 / sm 13 / base 14 / lg 16 / xl 20；行高 1.25 / 1.5 / 1.65；letter-tight .5px；字重 400/500/600/700。
- **渐变**：accent-grad `linear-gradient(135deg,#3f3f46,#18181b)`、magnet-grad `linear-gradient(135deg,#52525b,#27272a)`。
- **圆角**：sm 6 / md 12 / lg 16 / xl 20 / `--fc2-radius`=lg / full 9999。
- **布局**：max-width 1180、tooltip max 300、toast min 280 / max 420、actionsheet 400、modal max-height 900、panel min-height 200、portal min-width 180、sidebar min-width 120、rail 140、flex-basis md 160 / lg 220、pane 320、card-intrinsic-height 280、preview-height 120、dialog max-width 500、log max-height 240、sidebar-width 240；btn-radius 10、btn 高度 28/32/36/44、btn padding 10/12/16、avatar 60；focus-ring `0 0 0 3px rgba(var(--fc2-primary-rgb),.18)`；blur 12px；glass-saturate 180%；字体 `'Inter','Segoe UI',system-ui,-apple-system,sans-serif`、等宽 `'JetBrains Mono',ui-monospace,'Cascadia Code','Fira Code',monospace`。
- **Stealth Pro**：`--fc2-liquid-bg #0a0a0c`、`--fc2-liquid-border 1px solid rgba(255,255,255,.08)`、`--fc2-rim-light`（双 inset 高光）、`--fc2-liquid-iridescent`（135deg 四段微光渐变）、`--fc2-glass-noise`（内联 SVG feTurbulence fractalNoise，baseFrequency .65、numOctaves 3、stitchTiles）。
- **Z-Index 刻度**（L1991–L1999）：toast 2147483647 / gallery 2147483645 / actionsheet 2147483640 / fab 2147483620 / modal 2147483600 / settings 2147483550 / overlay 2147483500 / tooltip 100000 / dropdown 1000。**层级间隔 20–50，为插入留位**。
- **滚动条**：thumb `rgba(255,255,255,.08)`、hover `.15`。
- **兼容别名**（L2006）：`--fc2-enh-bg`=`var(--fc2-liquid-bg)`、`--fc2-enh-bg-secondary rgba(18,18,20,.3)`、`--fc2-enh-text #f4f4f7`、`--fc2-enh-border`=`var(--fc2-liquid-border)`。
- L2016 `:root.fc2-light-theme` 浅色覆盖（本区间末尾起步，L2016–L2000 之后详列于 Part 2）：bg `#f8f9fa`、surface `rgba(255,255,255,.8)`、text `#1a1a1a`、text-dim `#52525b`、border `rgba(0,0,0,.08)`、primary `#111111`、on-primary `#ffffff`、success `#16a34a`、danger `#dc2626`、warn `#d97706`、info `#2563eb`、accent `#3f3f46`、primary-rgb `17,17,17`、阴影减弱、text-muted `#a1a1aa`、accent-grad `linear-gradient(135deg,#e4e4e7,#f4f4f5)`、magnet-grad `linear-gradient(135deg,#d4d4d8,#e4e4e7)`。

---

## 17. 本区间架构时间线（复述用）

`document-end` 时 IIFE 执行 → 常量表与 `Logger` 单例立即就绪 → `Container` 创建，`messaging-service` 先注册、`state` 后注册 → 之后（本区间外）由某个 Site/UI 服务统一 `AppContainer.bootstrap()` 触发两阶段生命周期。状态层设计要点：**Proxy 拦截 + 300ms 防抖落盘 + 敏感字段独立 AES-GCM 加密 + BroadcastChannel/GM 存储事件双通道跨标签同步 + `syncStatus`/`isSelectionMode` 等瞬态字段不入库**。
