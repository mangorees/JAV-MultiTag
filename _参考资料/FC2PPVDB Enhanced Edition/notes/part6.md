# FC2PPVDB Enhanced Edition — 精读笔记 part6（行 10001–12000）

> 文件：`FC2PPVDB Enhanced Edition.user.js`（19966 行）
> 本区间主题：FC2CMADB 适配器收尾 → Supjav / TKTube / MissAV / JavDB / Sukebei / 0cili / JavFC2 适配器 → SiteRegistry → ViewStore → FilterManager → SourceKeyManager → SiteHostGuard → DomObserverService → SiteListObserver → BaseSite/GenericSite/SiteService → MagnetService → SmartTooltips（开头）
> 标记约定：`L10001` 等为行号锚点；`⟂外` 表示该符号定义在本区间之外，仅此处引用。

---

## 0. 区间外部依赖速查（被本区间大量引用，统一在此登记）

| 符号 | 定义行 | 值 / 说明 |
|---|---|---|
| `CACHE.MEMORY_MAX_SIZE` | L103 ⟂外 | `1e3` |
| `CACHE.MEMORY_EXPIRATION_MS` | L104 ⟂外 | `5 * 60 * 1e3`（5 分钟） |
| `CACHE.EXPIRATION_MS` | L105 ⟂外 | `14 * 24 * 60 * 60 * 1e3`（14 天） |
| `CACHE.PREVIEW_MAX_SIZE` | L106 ⟂外 | `5` |
| `CACHE.NEGATIVE_MAGNET_EXPIRATION_MS` | L107 ⟂外 | `12 * 60 * 60 * 1e3`（12 小时） |
| `UI_CONSTANTS.Z_INDEX_TOOLTIP` | L112 ⟂外 | `1e5` |
| `UI_CONSTANTS.Z_INDEX_MAX` | L111 ⟂外 | `2147483647` |
| `CSS_CLASSES`（`Config.CLASSES` 来源） | L125–L157 ⟂外 | 见下表 |
| `MAGNET_CONFIG` | L231–L238 ⟂外 | `MAX_CONCURRENCY:16`、`MAX_RETRIES:2`、`RETRY_DELAY:1e3`、`PREDICTIVE_LIMIT:16`、`DEFAULT_TYPE:"fc2"`、`SEARCH_TIMEOUT_MS:6e4` |
| `SCRAPER_URLS` | L225–L230 ⟂外 | `SUKEBEI_SEARCH`、`OCILI_SEARCH:"https://0cili.eu/search?q={query}"`、`PAIPANCON_DETAIL`、`PAIPANCON_BASE` |
| `EXTERNAL_URLS.FOURHOI_COVER` | L221 ⟂外 | `https://fourhoi.com/fc2-ppv-{id}/cover.jpg` |
| `EXTERNAL_URLS.PAIPANCON_COVER` | L223 ⟂外 | `https://paipancon.com/fc2daily/data/FC2-PPV-{id}/cover.jpg` |
| `TIMING.SCRIPT_INJECTION_DELAY` | L178 ⟂外 | `400`（ms） |
| `PageContext` 枚举 | L8223–L8229 ⟂外 | `Unknown/list/detail/user/search`（字符串枚举） |
| `AppEvents` 关键事件 | L712–L739 ⟂外 | `HISTORY_LOADED="history:loaded"`、`HISTORY_ADDED/REMOVED/CLEARED/CHANGED`、`SITE_RESET="site:reset"`、`SITE_READY="site:ready"`、`MAGNET_FOUND="magnet:found"`、`MAGNET_FAILED="magnet:failed"`、`CARD_DISCOVERED="card:discovered"`、`DETAIL_ENHANCEMENT_REQUESTED="site:detail-enhancement-requested"`、`VIEW_STATE_CHANGED="view:state-changed"`、`FILTER_COUNTS_CHANGED="ui:filter-counts-changed"` |
| `Config.CLASSES` 用到的类名 | L126–L154 ⟂外 | `card-rebuilt`、`processed-card`、`no-magnet`、`hide-no-magnet`、`info-area`、`card-action-row`、`is-censored`、`hide-censored`、`is-viewed`、`hide-viewed` |
| `CACHE_NO_MAGNET` | L8046 ⟂外 | `"@@NO_MAGNET@@"` 旧版负缓存哨兵字符串 |
| `createNegativeMagnetCacheValue()` | L8047–L8051 ⟂外 | 返回 `{kind:"no-magnet", expiresAt: Date.now()+CACHE.NEGATIVE_MAGNET_EXPIRATION_MS, retryable:true}` |
| `isNegativeMagnetCacheValue(v)` | L8052–L8054 ⟂外 | `v === "@@NO_MAGNET@@" \|\| (object && v.kind === "no-magnet")` |
| `markGridContainer(c)` | L7717–L7722 ⟂外 | 给容器打 `data-enh-grid-container="1"` |
| `preserveHostBadges(card, selector)` | L7978 ⟂外 | 序列化宿主徽章 HTML 以在重建卡片中保留 |
| `withListImageFallbacks(fields)` | L7926–L7938 ⟂外 | 三级图链归一：`imageUrl \|\| primaryImageUrl \|\| fallbackImageUrl` 兜底填充 |
| `normalizeListArticleUrl(href)` | L7939–L7941 ⟂外 | 仅 trim |
| `normalizeListOptionalText(v)` | L7942–L7944 ⟂外 | 仅 trim，空→`undefined` |
| `normalizeListTags(values)` | L7945–L7951 ⟂外 | `Set` 去重 + 过滤空 → 空则 `undefined` |
| `resolveListPreviewSlug(type,id,slug)` | L7952–L7963 ⟂外 | slug 优先小写；`fc2` 且 `/^\d{5,8}$/` → `fc2-ppv-${id}`；`jav` 走 `MediaUtils.parseDateIdParts` |
| `FC2PPVDB_PRESERVED_BADGES` | L8233 ⟂外 | `.float .icon, .badges span, span.absolute.top-0.right-0, svg.absolute.top-0.right-0` |
| `FD2PPV_PRESERVED_BADGES` | L9726 ⟂外 | `.float i, .float .icon, .badges span, span.absolute.top-0.right-0, .artist-tags a` |
| `FC2CMADB_PRESERVED_BADGES` | L9879 ⟂外 | `figure span.absolute.bottom-0.left-0, figure span.absolute.bottom-0.right-0` |
| `getFc2cmadbFieldText(...labels)` | L9888–L9891 ⟂外 | 按字段标签在情报表中取 `td` 文本（优先 `a` 文本） |
| `getFc2cmadbTags()` | L9892–L9895 ⟂外 | 取 `タグ` 行的所有 `a` 文本 |
| `getFc2cmadbOriginalImage(root, opts)` | L9913–L9927 ⟂外 | 依次尝试 `data-original/data-src/data-lazy-src/data-webp/src/srcset/style.backgroundImage/computed backgroundImage` |
| `getFc2cmadbIndexedImage(id)` | L9939–L9947 ⟂外 | 页面级 id→图 URL 索引，miss 时重建一次索引 |
| `waitForFc2cmadbCardImage(card,id,timeoutMs=2500)` | L9948–L9979 ⟂外 | MutationObserver 等待懒加载真图，默认超时 **2500ms**，`attributeFilter:["src","srcset","data-original","data-src","data-lazy-src","data-webp","style"]` |
| `isMissavDetailPattern` / 其他 missav 辅助 | L10344–L10361（本区间内，见 §4） | — |

---

## 1. FC2CMADB 适配器收尾（L10001–L10062）

适配器对象 `fc2cmadb` 起始于 L9980 ⟂外，本区间仅见其 `list.extractor` 尾部与 `detail`。

### 1.1 `list.extractor` 尾部（L10001–L10020）
- **L10001–L10003**：`imageUrl` 三态取值——`State.proxy.replaceFc2Covers` 为真时走同步链 `getFc2cmadbOriginalImage(card) || getFc2cmadbIndexedImage(id)`（不等待），否则 `await waitForFc2cmadbCardImage(card, id)`（最多等 2.5s 懒加载）。
- **L10004**：`writer` = `card.querySelector('a[href*="/writers/"]')?.textContent` 经 `normalizeListOptionalText` 归一。
- **L10005**：`title` = `titleLink.getAttribute("title") || titleLink.textContent` 归一后兜底 `` `FC2-PPV-${id}` ``。
- **L10006–L10019** 返回卡片数据：
  - `id`、`type:"fc2"`、`site:"FC2CMADB"`
  - `actress: writer`（注意：列表页把 **writer 字段当作女优**）
  - 图像三字段 `withListImageFallbacks({...})`：`primaryImageUrl=imageUrl`；`imageUrl` 与 `fallbackImageUrl` 在 `replaceFc2Covers` 开启时被替换为 `FOURHOI_COVER` / `PAIPANCON_COVER`（`id.padStart(7,"0")` 7 位补零），否则均等于 `imageUrl`。
  - `articleUrl`: `normalizeListArticleUrl(link?.href) || '/articles/' + id`
  - `previewSlug`: `resolveListPreviewSlug("fc2", id)`
- **L10021** `getExtraUi`：`{ preservedIconsHTML: preserveHostBadges(card, FC2CMADB_PRESERVED_BADGES) }`。

### 1.2 `detail`（L10023–L10061）
- **L10024** `mainImageSelector`: `main a[href*="adult.contents.fc2.com/article/"] img, main img.object-contain`。
- **L10025–L10060** `customDetailAction(cont)`：`mode:"card"`。
  - **anchor 解析链**（L10026–L10027）：传入节点若非 `HTMLImageElement` 先在内部找 `img`；锚点 = `img.closest(".flex.justify-center") || img.closest(".flex") || img.parentElement || cont`。
  - **`idExtractor`（L10031–L10034）**：`MediaUtils.extractFC2Id(location.href)` → 失败回落到 `extractFC2Id(getFc2cmadbFieldText("ID"))` → 再回落 `extractFC2Id(h1.textContent)`；命中返回 `{id, type:"fc2"}`。
  - **`metadataExtractor(id)`（L10035–L10051）**：
    - `title` = `h1` 文本归一，兜底 `` `FC2-PPV-${id}` ``
    - `actress` = `cleanActressName(getFc2cmadbFieldText("女優")) || cleanActressName(getFc2cmadbFieldText("販売者"))`（**女優 → 販売者 二级回落**）
    - `primaryImageUrl` = `getFc2cmadbOriginalImage(img.closest("a") || img.parentElement || img, { allowPlaceholder: !State.proxy.replaceFc2Covers })` → 回落 `getFc2cmadbIndexedImage(id)` → `undefined`
    - `tags` = `getFc2cmadbTags()`，非空才写入
    - 封面替换同列表页逻辑（`FOURHOI_COVER` / `PAIPANCON_COVER`，7 位补零）
    - `articleUrl: location.href`
  - **L10052** `mountOptions: { width: "" }`（空串=不限定宽度）。
  - **`onMounted(id)`（L10053–L10058）**：再次解析 `女優/販売者`，命中则写缓存 `Repository.cache.set('actress_' + id, actress)`（键名模式 `actress_${id}`）。

---

## 2. Supjav 适配器（L10064–L100214）

### 2.1 选择器常量
| 常量 | 行 | 值 |
|---|---|---|
| `SUPJAV_LIST_CONTAINERS` | L10064 | `.posts.clearfix, .posts` |
| `SUPJAV_TITLE_TRIGGER` | L10065 | `.archive-title h1, h1.entry-title, .post-title h1` |
| `SUPJAV_TITLE_BLOCK` | L10066 | `.archive-title, .post-title` |
| `SUPJAV_MEDIA_BLOCK` | L10067 | `#player-wrap, #player-wrap.player-wrap, .player-wrap, #dz_video, .video-container, .entry-content .video-player` |
| `SUPJAV_VIEW_BLOCK` | L10068 | `.dz_view` |
| `SUPJAV_POST_META` | L10069 | `.post-meta.clearfix` |
| `SUPJAV_EXCLUDE_SELECTORS` | L10070 | `.recommend, .swiper-slide-duplicate` |

### 2.2 兄弟节点探测工具
- **`findNextSiblingMatching(element, selector)`（L10071–L10083）**：从 `element.nextElementSibling` 起向下遍历，命中 `selector` 返回；遇到 `SUPJAV_TITLE_BLOCK` 或 `.posts.clearfix, .posts` 立即中断（**跨条目边界保护**）；未命中返回 `null`。
- **`resolveSupjavDetailContext(titleEl)`（L10084–L10092）**：`titleBlock = titleEl.closest(SUPJAV_TITLE_BLOCK)`；`titleAnchor = titleBlock || titleEl`；依次用 `findNextSiblingMatching` 求 `mediaBlock`（媒体区）→ `viewBlock`（`.dz_view`）→ `postMeta`（`.post-meta.clearfix`）；`anchor = postMeta || viewBlock || mediaBlock || titleAnchor`，返回 `{anchor, postMeta}`。
  - 设计要点：Supjav 详情页是**扁平兄弟流**而非嵌套结构，故用「顺序向后探测」代替 CSS 后代选择器。

### 2.3 适配器主体 `supjav`（L10093）
- `name:"Supjav"`、`hostnames:["supjav.com"]`、`listOnDetail:true`。

**`detectContext()`（L10097–L10107）**
1. path 含 `/search/` 或 query 含 `s=` → `Search`
2. `cleanPath = path.replace(/^\/(zh|en|ja)\//, "/")`（剥离语言前缀）
3. `segments` 长度 1 且匹配 `/^\d+\.html$/` → `Detail`
4. 长度 1 且不是 `new`、且不在 `["popular","maker","cast","tag","category"]` 黑名单 → `Detail`
5. 其余 → `List`

**`list`（L10108–L10184）**
- `containerSelector: SUPJAV_LIST_CONTAINERS`
- `cardSelector: ".post:has(a.img):not(.card-rebuilt)"`
- `mutationObserverTarget: "container"`（→ 走容器级观察，见 §11.7）
- `shouldProcessCard`（L10112–L10122）：`card.closest(SUPJAV_EXCLUDE_SELECTORS)` 直接 false；`link = card.querySelector('h3 a, a[rel="bookmark"]')` 无 href false；`text = link.title || link.textContent || card.textContent`，需 `MediaUtils.parseVideoId(text, link.href)` 成功。
- `identityKey`（L10123–L10127）：`normalizeListArticleUrl(link.href).toLowerCase()`。
- `extractor`（L10128–L10150）：
  - `tLink = h3 a / a[rel="bookmark"]`；`img = img.thumb, img`；`text = tLink.title || tLink.textContent || img.alt`
  - `info = MediaUtils.parseVideoId(text, tLink.href)`，失败 null
  - `imageSource = img[data-original] || getBestImageSource(img) || ""`
  - 返回 `{...info, title: 归一(text) || info.id, ...imageFields, articleUrl, previewSlug: resolveListPreviewSlug(info.type, info.id, info.previewSlug), actress: 归一('.post-meta a[href*="/cast/"]' || '.meta a[href*="/cast/"]')}`
- `postProcess(card, _el, newCard, data, classes)`（L10151–L10183）：
  1. **有码标记**：`data.title.includes("[有]") || card.innerText.includes("有码")` 且 `classes.isCensored` → 给 `card` 与 `newCard` 同时加 `is-censored` 类。
  2. **原生 meta 迁移**：`card.querySelector(".meta")` 克隆插入 `newCard .info-area` 内、`.card-action-row` 之前。
  3. **按播放量排序**（`State.proxy.supjavSortByViews`，默认 `false`，定义 L1542 ⟂外，设置项 id `supjavSortByViews` L19581–L19584 ⟂外）：
     - 容器首次置 `display:flex; flexWrap:wrap`（`container.style.display !== "flex"` 时）
     - `viewsEl = meta.querySelector(".date, .pv, .views, .stats") || meta`
     - 正则 **`/([\d,.]+)[kKmM]?\s*(?:Views|views|播放)/`**（L10170）
     - 千分位逗号剔除后 `parseFloat`；文本含 `k` → ×`1e3`；含 `m` → ×`1e6`
     - `views > 0` 时 `card.style.order = String(-Math.round(views))`（**负值 order 实现 DESC 排序**）

**`detail`（L10185–L10213）**
- `triggerSelector: SUPJAV_TITLE_TRIGGER`
- `customDetailAction(titleEl)`：先 `await new Promise(r => setTimeout(r, TIMING.SCRIPT_INJECTION_DELAY))`（**400ms**，等播放器脚本注入），再 `resolveSupjavDetailContext` 取 anchor，`MediaUtils.parseVideoId(titleEl.textContent, location.href)`；返回 `mode:"toolbar"`。
  - `metadataExtractor`：仅 `title`（去空白）、`actress:undefined`、`previewSlug: info.previewSlug ?? undefined`。
  - `onMounted(id, type, containers, api)`：`type === "fc2"` 时 `await ScraperService.fetchActressFromFD2(id)`，成功且 `containers.linksContainer` 存在则 `api.addActressButton(...)`（**FD2 反查女优补齐**）。

---

## 3. TKTube 适配器（L10216–L10327）

### 3.1 常量与工具
- `TKTUBE_LIST_CONTAINERS`（L10216）= `.list-videos .margin-fix`
- `TKTUBE_CARD_SELECTOR`（L10217）= `` `${TKTUBE_LIST_CONTAINERS} > .item:has(a[href*="/videos/"]):not(.card-rebuilt)` ``
- `TKTUBE_DETAIL_TITLE`（L10218）= `.headline h1, h1`
- **`extractTktubeVideoInfo(text="", url="")`（L10219–L10228）**：先 `MediaUtils.parseVideoId`；失败则从 `` `${text} ${url}` `` 用正则 **`/fc2[^\d]*(?:ppv[^\d]*)?(\d{5,8})/i`** 抓 FC2 号，返回 `{id, type:"fc2", previewSlug:`fc2-ppv-${id}`}`；再失败 `null`。
- **`getTktubeImageUrl(img)`（L10229–L10232）**：优先级 `data-webp` → `data-original` → `data-src` → `getBestImageSource(img)` → `""`。

### 3.2 主体 `tktube`（L10233）
- `hostnames:["tktube.com"]`、`listOnDetail:true`。
- **`detectContext`（L10237–L10242）**：先去语言前缀 `path.replace(/^\/(zh|en|ja|fr|es|pt|ru|tl|th|ms|vi|ko)\//, "/")`（**12 种语言前缀**）；`/^\/videos\/\d+\//` → `Detail`；含 `/search/` → `Search`；否则 `List`。
- **`list`（L10243–L10298）**：
  - `containerSelector` 与 `gridContainerSelector` 同为 `TKTUBE_LIST_CONTAINERS`；`mutationObserverTarget:"container"`
  - `shouldProcessCard`：需 `a[href*="/videos/"]`，文本取 `.title` → `img.alt` → `link.textContent`，`extractTktubeVideoInfo` 成功
  - `extractor`（L10260–L10284）：额外字段 `customClass:"tktube-card"`、`nativePreviewOnly:true`、`nativePreviewUrl: img[data-preview]`、`nativeWebpUrl: img[data-webp]`、`thumbnailClass:"thumb"`；`title` 兜底为 `` `FC2-PPV-${id}` ``（fc2）或 `info.id`
  - `postProcess`（L10285–L10297）：取 `` Array.from(card.querySelectorAll(".wrap")).filter(row => row.closest("a") === sourceLink) ``（**仅属于该卡片链接的原生 meta 行**），逐行 `cloneNode(true)` + 加类 `tktube-native-meta`，插入 `info-area` 中 `.card-action-row` 之前。
- **`detail`（L10299–L10326）**：`triggerSelector: TKTUBE_DETAIL_TITLE`；`customDetailAction` 先等 **400ms**；canonical = `link[rel="canonical"][href]`；title = `titleEl.textContent` → `meta[property="og:title"]` → `document.title`；anchor 链 `.video-info .info-holder` → `.block-video` → `.video-holder` → `titleEl.closest(".headline")` → `titleEl`；`mode:"toolbar"`；`onMounted` 同样在 `type==="fc2"` 时 FD2 反查女优并 `addActressButton`。

---

## 4. MissAV 适配器（L10329–L10476）

### 4.1 常量
| 常量 | 行 | 值 |
|---|---|---|
| `MISSAV_LIST_BLACKLIST` | L10329 | `["search","new","actress","maker","dm","genres","series","tags","makers"]` |
| `MISSAV_TITLE_SELECTORS` | L10330–L10337 | `a.text-secondary, a.hover\:text-primary, div.my-2 a, div.mt-1 a, .video-title a, .thumbnail + div a`（6 个并集） |
| `MISSAV_FALLBACK_LINK_SELECTORS` | L10338 | `a[href*="/fc2-ppv-"], a[href*="/en/"], a[href*="/ja/"], a[href*="/cn/"]` |
| `MISSAV_HOST_TAG_SELECTORS` | L10339–L10343 | `a[x-show*="has_chinese_subtitle"], a[x-show*="has_english_subtitle"], a[x-show*="is_uncensored_leak"]` |

### 4.2 工具函数
- **`getMissavLastSegment(path)`（L10344–L10347）**：`split("/").filter(Boolean)` 取末段小写。
- **`isMissavDetailPattern(segment)`（L10348）**：`/^(fc2-ppv-|[a-z0-9]{2,20}-)\d+/i` **或** `/^[a-z0-9]{15,}$/`（15+ 位无分隔 hash 型番号）。
- **`isMissavBlacklistedListPath(segments)`（L10349）**：任一段以黑名单任一词**前缀**匹配即真（`startsWith`）。
- **`shouldSkipMissavCard(card)`（L10350–L10352）**：排除 `closest('[x-for*="recommend"]')`、`closest('[x-for*="trending"]')`、`querySelector('[x-text*="item."]')`、`card.hasAttribute("x-show")`（**Alpine.js 模板占位节点**）。
- **`resolveMissavTitleLink(card)`（L10353–L10355）**：主选择器失败回落到 `MISSAV_FALLBACK_LINK_SELECTORS`。
- **`resolveMissavPreviewSlug(video, fallbackSlug)`（L10356–L10358）**：从 `video.dataset.src` 或 `video.src` 用正则 **`/fourhoi\.com\/([^/]+)\/preview\.mp4/`** 抓 slug 分组；否则 `fallbackSlug || null`。
- **`resolveMissavHostTags(card)`（L10359–L10361）**：取三个 `x-show*` 标签锚点文本，trim 后过滤空。

### 4.3 主体 `missav`（L10362）
- `hostnames:["missav.ws","missav.ai"]`、`listOnDetail:true`。
- **`detectContext`（L10366–L10379）**：
  1. `isDetailPattern && segments.length <= 3` → `Detail`
  2. 命中黑名单路径 → `List`
  3. `segments.length === 1 && 末段不在黑名单` → `Detail`
  4. 含 `/search/` → `Search`，否则 `List`
- **`list`（L10380–L10437）**：
  - `containerSelector`（L10381）：`main, div.grid[class*="grid-cols-"], .sm\:container > div.grid, div.posts, #main`
  - `cardSelector`（L10382）：6 段并集，均带 `:not(.card-rebuilt)`，覆盖 `div/a.thumbnail.group`、`div/a.thumbnail`，并优先 `div.grid[class*="grid-cols-"] >`
  - `shouldProcessCard`：`shouldSkipMissavCard` 为真 false；`resolveMissavTitleLink` 的 `href` 存在且 `!== "#"`
  - `extractor`（L10396–L10432）：
    - 二次 `shouldSkipMissavCard` 检查、href 校验
    - `info = MediaUtils.parseVideoId(anyLink.textContent, anyLink.href)`；**过滤 `info.id.length < 5 && type === "fc2"`**（L10406，挡掉 4 位以下伪 FC2 号）
    - `previewSlug = resolveListPreviewSlug(info.type, info.id, resolveMissavPreviewSlug(video, info.previewSlug))`
    - `tags = normalizeListTags(resolveMissavHostTags(card))`
    - `actress = 归一('a[href*="/actress/"]' || 'a[href*="/actresses/"]')`
    - `articleUrl` 用 `anyLink.href.split("#")[0]`（**去 hash 归一**）
  - `postProcess`（L10433–L10436）：`card.removeAttribute("x-data")` 断开 Alpine 绑定；在 `mouseenter` 捕获阶段 `stopPropagation`（阻止宿主 hover 预览逻辑）。
- **`detail`（L10438–L10475）**：
  - `triggerSelector: 'div[x-data*="player"], div.player-container, h1.text-base, div.mt-4'`
  - `customDetailAction`：title 取 `h1.text-base` → `document.title`；anchor = `h1.text-base.closest("div.mt-4") || h1 || el`；`mode:"toolbar"`
  - `metadataExtractor(_id, type)`：仅当 `type === "jav"` 时，从 `div.mt-4, div.text-secondary, main` 内 `a[href*="/actresses/"]` 批量取名字、`cleanActressName` 后取第一个真值（**女优只在 jav 类型下抓**）。
  - `onMounted`：fc2 走 FD2 反查。

---

## 5. 历史缓存工具函数（L10478–L10507）

- **`touchHistoryCacheEntry(cache, key, value, maxSize)`（L10478–L10489）**：LRU 语义——已存在先 `delete` 再 `set`（移到队尾）；`cache.size > maxSize` 时删除 `cache.keys().next().value`（最旧）。
- **`hydrateHistoryCache(cache, items, normalizeId)`（L10490–L10498）**：`cache.clear()` 后**倒序遍历** `items`（`for (let index = items.length - 1; index >= 0; index--)`），跳过 `item.is_deleted`，写入 `normalizeId(item.id) → item.status || "watched"`。倒序保证**较新条目后写、最终保留**。
- **`hasHistoryEntry(enabled, cache, id, status)`（L10499–L10507）**：`enabled` 假 → false；给了 `status` 用**等值比较** `cache.get(id) === status`；否则 `cache.has(id)`。

---

## 6. HistoryService（L10509–L10723）

- `const log$r = Logger.scope("History")`（L10509）
- **`class HistoryServiceImplementation`（L10510）**
  - 字段：`CACHE_SIZE = 5e3`（L10511，**5000 条**内存上限）、`historyCache = new Map()`、`detachMessageListener = null`、`loadReadyPromise = Promise.resolve()`
  - **`getHistorySnapshot()`（L10515–L10517）**：直接返回内部 Map 引用（只读约定，未拷贝）。
  - **`onBootstrap()`（L10518–L10547）**：先 `onCleanup()`；`loadReadyPromise = this.load().catch(...)`（**不 await，异步预热**）；`MessagingService.onMessage` 订阅 `MessageType.HISTORY_UPDATE`，按 `payload.action` 分派：
    - `"add"` + `status` → `this.add(id, status, true)`
    - `"remove"` → `this.remove(id, true)`
    - `"add-batch"` + `payload.ids` + `status` → `addBatch(ids, status, true)`
    - `"remove-batch"` + `ids` → `removeBatch(ids, true)`
    - `"clear"` → `this.clear(true)`
    - （第三参 `remote=true` 表示**不落库、不再广播**，避免消息回环）
  - `onCleanup()`（L10548–L10551）：解绑消息监听。
  - `getCache()`（L10552–L10554）：`new Map(this.historyCache)` 拷贝。
  - `waitUntilReady()`（L10555–L10557）：`await this.loadReadyPromise`。
  - **`load()`（L10558–L10585）**：
    1. `Logger.time("HistoryService.load")` 计时
    2. `!State.proxy.enableHistory` → `historyCache.clear()` 直接返回
    3. 首选索引扫描：`Repository.history.table.orderBy("timestamp").reverse().limit(this.CACHE_SIZE).toArray()`（**降序，取最近 5000 条**）
    4. `catch (indexError)` → 降级 `table.toArray()` 后 JS 排序 `right.timestamp - left.timestamp`，再 `slice(0, CACHE_SIZE)`（日志 `"Index scan failed, falling back to full scan"`）
    5. 过滤 `!item.is_deleted`
    6. `hydrateHistoryCache(...)`
    7. `CoreEvents.emit(AppEvents.HISTORY_LOADED, items.length)`
    8. 异常 → 清空缓存 + `log$r.error("Failed to load history", error)`
    9. `Logger.timeEnd(...)`
  - **`add(id, status = "watched", remote = false)`（L10586–L10613）**：
    - 守卫：`!State.proxy.enableHistory || !id` 直接返回
    - `normalizedId = getNormalizedId(String(id))`
    - 若缓存已是同 status：先 `touch` 提权；`!remote` 时**直接 return**（幂等短路）
    - `touch` 后再判 `!remote`：`await Repository.history.add(normalizedId, status)` → 失败则 `historyCache.delete(normalizedId)`（回滚）并返回
    - 成功 → `MessagingService.broadcast(MessageType.HISTORY_UPDATE, {action:"add", id, status})`
    - 统一 `CoreEvents.emit(AppEvents.HISTORY_ADDED, {id, status})`；`!remote` 时再 `emit(HISTORY_CHANGED)`
  - **`remove(id, remote = false)`（L10614–L10638）**：先记 `previousStatus`，`delete` 后在 `!remote` 分支 `await Repository.history.remove(...)`；失败时若有 `previousStatus` 则 `touch` 恢复并 return；成功广播 `{action:"remove", id}`；emit `HISTORY_REMOVED {id, prevStatus}`。
  - **`addBatch(ids, status = "watched", remote = false)`（L10639–L10662）**：`ids.length === 0` 短路；批量 `touch`；`!remote` 时 `Repository.history.bulkAdd(normalizedIds, status)` + 广播 `{action:"add-batch", ids, status}`（失败仅记日志、不逐条回滚）；随后逐 id emit `HISTORY_ADDED`。
  - **`removeBatch(ids, remote = false)`（L10663–L10689）**：`prevStates = new Map()` 记录每 id 旧状态后删除；`bulkRemove` 失败时按 `prevStates` 逐条 `touch` 回滚；广播 `{action:"remove-batch", ids}`。
  - **`clear(remote = false)`（L10690–L10709）**：`count = historyCache.size`、`backup = new Map(historyCache)`；清空后 `Repository.history.clear()`，失败则从 `backup` 逐条 `set` 恢复；成功后广播 `{action:"clear"}`，emit `HISTORY_CLEARED, count`。
  - **`has(id, status)`（L10710–L10712）**：委托 `hasHistoryEntry(State.proxy.enableHistory, ...)`。
  - **`getStatus(id)`（L10713–L10715）**：`historyCache.get(normalized) || null`。
  - `touch(key, value)`（L10716–L10718）→ `touchHistoryCacheEntry(..., this.CACHE_SIZE)`。
  - **`getNormalizedId(id)`（L10719–L10721）**：`IdNormalizer.normalize(id)`（全局 ID 归一，统一番号形态）。
- **L10723**：`const HistoryService = AppContainer.register("history-service", new HistoryServiceImplementation())`。

---

## 7. JavDB 适配器（L10725–L10861）

### 7.1 工具函数
- **`getJavdbMagnetLinks()`（L10725–L10727）**：`#magnets-content a[href^="magnet:?"]` 全量返回。
- **`bindJavdbNativeHistoryButton(selector, id)`（L10728–L10736）**：取首个匹配按钮，无 `data-hooked` 时打标 `data-hooked="true"` 并绑 `click → HistoryService.add(id)`（**接管站内“已看”按钮**）。
- **`backfillJavdbActressForFc2(id, actress, finalElement, api)`（L10737–L10746）**：`actress` 已存在则返回；否则 FD2 反查，命中则 `api.addActressButton(finalElement, fetched)`。
- **`attachJavdbNativeMagnets(id, type, magnetContainer, linksContainer, api)`（L10747–L10759）**：
  - 有原生磁力：**第一条**写入 `Repository.cache.set(id, firstLink.href)` 并 `addMagnetButton(magnetContainer, ...)`；**第 2–3 条**（`slice(1, 3)`，即最多 2 条）逐个 `addMagnetButton(linksContainer, ...)`
  - 无原生磁力：`await api.attachFetchedMagnet?.(id, type, magnetContainer)`（可选链，缺省不报错）

### 7.2 主体 `javdb`（L10760）
- `hostnames:["javdb.com"]`、`listOnDetail:true`。
- **`detectContext`（L10764–L10769）**：含 `/search/` 或 query 含 `q=` → `Search`；`path.startsWith("/v/")` → `Detail`；否则 `List`。
- **`list`（L10770–L10818）**：
  - `containerSelector: ".movie-list, .tile-images:not(.preview-images)"`
  - `cardSelector: ".item:not(.card-rebuilt), .tile-item:not(.card-rebuilt)"`
  - `identityKey` / `extractor` 共用「可能是自身也可能是后代」的链接解析：`card.matches('a.box, a.tile-item, a[href^="/v/"]') ? card : card.querySelector(...)`
  - `extractor`（L10778–L10805）：
    - `idStrong = .video-title strong, .video-number`；`idText = idStrong.textContent || link.title || link.innerText`
    - **标题去番号**：克隆 `.video-title` 后 `clone.querySelector("strong")?.remove()`，再取 `textContent.trim()`（避免番号混进标题）
    - `tags`：`.tags` 容器内 `.tag` 文本数组（空则 `undefined`）
  - `postProcess`（L10806–L10817）：把 `.score`、`.meta`、`.tags` 三个节点克隆插入 `info-area` 的 `.card-action-row` 之前（顺序：score → meta → tags）。
- **`detail`（L10819–L10860）**：
  - `mainImageSelector: ".column-video-cover"`；`mode:"card"`
  - `idExtractor`：`MediaUtils.parseVideoId(h2.title 文本, location.href)`
  - `metadataExtractor(id, type)`：`{id, type, title: h2.title, primaryImageUrl: img.video-cover.src, articleUrl: location.href}`（**无 actress/tags**）
  - **`skipDefaultServices: true`**（L10840，跳过默认服务链，磁力/预览全部自管）
  - `onMounted`（L10841–L10856）顺序：`cleanActressName(cont.querySelector(".meta").textContent)` → `api.addPreviewButton(previewContainer, id)` → `attachJavdbNativeMagnets(...)` → `type==="fc2"` 时 `backfillJavdbActressForFc2` → 绑两个原生已看按钮：`form.button_to[action*="/reviews/watched"] button` 与 `button.js-watched-video`
  - `mountOptions: { maxWidth: "100%", width: "" }`

---

## 8. 占位/轻量适配器

### 8.1 `sukebei`（L10863–L10878）
- `name:"Sukebei"`、`hostnames:["sukebei.nyaa.si"]`、**无 `listOnDetail`**
- `detectContext()` 恒返回 `PageContext.List`
- `list`：`containerSelector:"table.torrent-list tbody"`、`cardSelector:"tr"`、**`extractor: () => null`**（占位，永不产出卡片）
- `detail.customDetailAction`：空 async 函数（**no-op**）

### 8.2 `ocili`（L10880–L10895）
- `name:"0cili"`、`hostnames:["0cili.org","0cili.cc"]`
- 结构与 sukebei 完全一致（`table.torrent-list tbody` / `tr` / `extractor:()=>null` / 空 detail action）
- 说明：二者实际抓取走 `SCRAPER_URLS.SUKEBEI_SEARCH` / `OCILI_SEARCH` 的 ScraperService 路径，适配器只负责让宿主被识别、避免重复注入。

### 8.3 `javfc2`（L10897–L10999）
- `JAVFC2_PRESERVED_BADGES`（L10897）= `.video_quality span`
- `name:"JavFC2"`、`hostnames:["javfc2.xyz"]`、`listOnDetail:true`
- `detectContext`（L10902–L10908）：path 含 `/watch/` → `Detail`，否则 `List`
- **`list.containerSelector`（L10910–L10927）**：16 个选择器并集，覆盖 `#movie-details .row`、`.movie-container`、`.owl-stage`、`.movie-list-container .row`、`.similler-movie .row`、`.similar-movie .row`、`#main-content .row`、`.main-content .row`、`#hot .row`、`#section-opt .row`、`#latest-all .row`、`#latest-all-all .row`、`div[id^="section-"] .row`、`div[id^="latest-"] .row`、`.col-md-9 .row`、`.col-md-12 .row`（**首页多区块聚合，是全文最长的容器选择器**）
- `cardSelector`（L10928）= `.latest-movie-img-container, .movie-img, .item`
- `identityKey`（L10929–L10932）：**直接用 `card.querySelector("a").getAttribute("href")` 原始 href**（不归一、不小写）
- `extractor`（L10933–L10953）：
  - `titleLink = .movie-title a, h3 a, a[href*="/watch/"]`；`img`；`altText = img.alt`；`linkText = titleLink.textContent`
  - **标题择优**：`altText && altText.length > (linkText?.length || 0) ? altText : linkText || altText`（**取更长者**，因 alt 常含完整番号+标题）
  - `href` 回落 `card.querySelector("a").href`
  - `videoInfo = MediaUtils.parseVideoId(rawTitleText, href)`；失败 null
  - `title` 兜底 `` `${type.toUpperCase()}-${id}` ``
  - 返回 `{id, type, site:"JavFC2", title, ...imageFields, articleUrl: href, previewSlug: resolveListPreviewSlug(type, id)}`
- `getExtraUi`（L10955–L10958）：`preserveHostBadges(card, JAVFC2_PRESERVED_BADGES)`
- **`detail`（L10960–L10999）**：
  - `mainImageSelector: '#info img, meta[property="og:image"]'`；`triggerSelector: "#player-div"`
  - title 链：`.ml-title span.title` → `h1` → `document.title`
  - anchor = 播放器 div；`mode:"toolbar"`
  - `metadataExtractor`：`actress = cleanActressName('.col-md-9 a[href*="/star/"]')`；`previewSlug`
  - **`onMounted` 特有点**（L10980–L10996）：
    1. 女优写缓存 `Repository.cache.set('actress_' + id, actress)`
    2. **DOM 重排**：若 `playerDiv` 内存在 `.video-js, #play`，则 `videoJs.after(containers.mainElement)`，否则 `playerDiv.after(...)`——把增强卡片**插到播放器之后**
    3. fc2 → FD2 反查女优 → `addActressButton`

---

## 9. SiteRegistry / SiteConfigs（L11002–L11016）

- **`SiteRegistry`（L11002–L11014）** 键顺序：`fc2ppvdb, fc2db, fd2ppv, fc2cmadb, supjav, tktube, missav, javdb, sukebei, ocili, javfc2`（前 3 个定义在本区间前）。
- **`const SiteConfigs = SiteRegistry`（L11016）**：别名，同一对象引用（供 `createSiteRegistry` 消费）。
- 注意：注册表使用**对象键名**，键名会被 `createSiteRegistry` 覆写进 `config.name`（L11741），因此各适配器内部自带 `name` 字段会被键名覆盖。

---

## 10. ViewStore（L11018–L11084）

- `const log$q = Logger.scope("ViewStore")`（L11018）
- **`class ViewStoreImpl`（L11019）**
  - `states = new Map()`；`maxStateEntries`
  - **`constructor(maxStateEntries = 2e3)`（L11022–L11025）**：默认 **2000 条**；构造时订阅 `AppEvents.SITE_RESET → this.clear()`
  - `getDefaults()`（L11026–L11032）：`{ isSearching:false, hasMagnet:false, hasPreviews:false }`
  - **`get(id)`（L11033–L11045）**：`IdNormalizer.normalize(id)`；命中则**删后重插**（LRU 提权）并返回同引用；未命中创建默认态、`enforceLimit()` 后返回
  - **`set(id, key, value)`（L11046–L11053）**：同值短路；变更后 `log$q.trace` + `CoreEvents.emit(AppEvents.VIEW_STATE_CHANGED, {id, key:String(key), value})`
  - `update(id, updates)`（L11054–L11058）：逐对 `set`
  - **`release(id)`（L11059–L11064）**：直接 `delete`，注意**未做 IdNormalizer 归一**（与 `get/set` 不一致，潜在不一致点）
  - `clear()`（L11065–L11068）
  - **`enforceLimit()`（L11069–L11082）**：超出上限时按插入顺序删除最旧 `overflow` 个
- **L11084**：`const ViewStore = new ViewStoreImpl()`。

---

## 11. FilterManager（L11086–L11193）

- **`class FilterManager`（L11086）**
  - `static REFRESH_DELAY_MS = 250`（L11087，**节流 250ms**）
  - `pendingTimer = null`、`lastCounts = null`
  - **`static isSearchPage()`（L11090–L11094）**：`pathname.includes("/search")` 或 query 含 `s=` / `search` / `q=` / `keyword=` 任一
  - **`requestRefresh()`（L11095–L11101）**：`pendingTimer !== null` 时直接返回（**首触发占位**）；否则 `setTimeout(250)` → `refreshNow()`
  - **`requestCardRefresh(id, hasMagnet)`（L11102–L11108）**：`findCardById(id)` 命中则立即 `applyCardVisibility`，再 `requestRefresh`
  - **`refreshNow()`（L11109–L11126）**：
    - `counts = {hideViewed:0, hideNoMagnet:0, hideCensored:0}`
    - 遍历 `.${Config.CLASSES.cardRebuilt}`，按 `classList.contains(...)` 分别累加三个隐藏类计数
    - `hasChanged(counts)` 为假则**不广播**（防抖）
    - `syncToBody(counts)` → `lastCounts = counts` → `CoreEvents.emit(AppEvents.FILTER_COUNTS_CHANGED, counts)`
  - **`findCardById(id)`（L11127–L11133）**：选择器 `` `.${C.cardRebuilt}[data-id="${escapedId}"], .${C.processedCard}[data-id="${escapedId}"]` ``
  - **`static escapeAttributeValue(value)`（L11134–L11136）**：`replace(/\\/g,"\\\\").replace(/"/g,'\\"')`（**手写属性值转义，仅处理反斜杠与双引号**）
  - `hasChanged(next)`（L11137–L11140）：三计数任一变化即真；`lastCounts` 为 null 时恒真
  - **`syncToBody(counts)`（L11141–L11149）**：写 `document.body.dataset` 三个键——**`fc2HideViewedCount`、`fc2HideNoMagnetCount`、`fc2HideCensoredCount`**（仅在值变化时赋值；消费方 L17959–L17961 ⟂外 用 `Number(... || 0)` 读取）
  - **`static resolveCardRoot(el)`（L11150–L11152）**：自身是 `card-rebuilt` 则返回自身，否则 `closest('.card-rebuilt')`，再否则原元素
  - **`static shouldSkipFilters(target)`（L11153–L11158）**：搜索页恒跳过；若内部 `.processed-card` 带 `is-detail` 类也跳过（**详情页卡片不受列表筛选影响**）
  - **`applyCardVisibility(c, hasM)`（L11159–L11170）**：取 root；跳过条件则移除 `hide-no-magnet`；`isSearching = processed.dataset.enhSearching === "true"`；`shouldHide = State.proxy.hideNoMagnet && !hasM && !isSearching`（**正在搜索磁力的卡片不被隐藏**）；`classList.toggle(C.hideNoMagnet, shouldHide)`
  - **`applyCensoredFilter(c)`（L11171–L11181）**：`isCensored = target.classList.contains(C.isCensored) || !!target.querySelector('.is-censored')`；`isSupjav = location.hostname.includes("supjav")`；**仅 Supjav 生效**：`toggle(C.hideCensored, isSupjav && State.proxy.hideCensored && isCensored)`
  - **`applyHistoryVisibility(c)`（L11182–L11191）**：`isViewed = HistoryService.has(target.dataset.id || "")`；`toggle(C.hideViewed, State.proxy.hideViewed && isViewed)`
- **L11193**：`const GlobalFilterManager = new FilterManager()`。

---

## 12. SourceKeyManager（L11195–L11251）

去重/并发护栏：保证同一「来源卡片身份」在时间窗内只处理一次。

- 字段：`inFlight = new Set()`、`history = new Map()`、`windowMs`、`limit`
- **`constructor(windowMs = 6e4, limit = 3e3)`（L11200–L11203）**：默认 **60 秒窗口 / 3000 键上限**
- `isProcessing(key)`（L11204–L11206）：`inFlight.has(key)`
- **`isRecentlyProcessed(key)`（L11207–L11212）**：先 `prune(now)`；命中且 `now - timestamp < windowMs` 为真
- `markInFlight(key)`（L11213–L11215）
- **`markProcessed(key)`（L11216–L11222）**：先 `delete` 再 `set`（刷新时序，Map 保序=LRU），`inFlight.delete(key)`，再 `prune`
- **`release(key, markProcessed = false)`（L11223–L11228）**：出 flight；可选标记已处理
- `clear()`（L11229–L11232）
- **`prune(now)`（L11233–L11250）**：先按 `timestamp < now - windowMs` 清理过期；若仍超 `limit`，按插入顺序删最旧 `overflow` 个

---

## 13. SiteHostGuard（L11253–L11299）

宿主节点（原始卡片元素）级幂等守卫，防止重复重建与嵌套重建。

- `processedHosts = new WeakSet()`（**弱引用，防内存泄漏**）、`hostProcessedAttr`
- **`constructor(hostProcessedAttr)`（L11256–L11258）**
- **`isAlreadyProcessed(host)`（L11259–L11281）** 判定顺序：
  1. `processedHosts.has(host)` → true（并 mark）
  2. `host.getAttribute("data-enh-processed") === "true"` → true（并 mark）
  3. `host.hasAttribute(this.hostProcessedAttr)` 或 `host.classList.contains(C.cardRebuilt)` → true（并 mark）
  4. 内部存在 `.processed-card`：数量 > 1 时**删除第 2 个起的所有重复节点**（`for (let i = 1; i < n; i++) processedDescendants[i].remove()`），给 host 加 `card-rebuilt` 并 mark，返回 true
  5. 否则 false
- **`isNestedInsideProcessed(node)`（L11282–L11288）**：`node.parentElement?.closest('[${hostProcessedAttr}="1"], [data-enh-rebuilding="true"], .card-rebuilt')`
- `markProcessed(host)`（L11289–L11292）：WeakSet + `setAttribute(hostProcessedAttr, "1")`
- `isKnownHost(host)`（L11293–L11295）
- `clear()`（L11296–L11298）：重置 WeakSet（**注意不清理 DOM 属性**）

---

## 14. DomObserverService（L11301–L11369）

全局 body 级 MutationObserver 单例，供多个订阅者共享。

- `const log$p = Logger.scope("DomObserver")`（L11301）
- **`class DomObserverService`（L11302）**
  - 字段：`observer = null`、`handlers = new Set()`、`isInitialized = false`
  - **`constructor()`（L11306–L11314）**：`document.body` 就绪则立即 `init()`，否则 `DOMContentLoaded` 一次性触发 `init()`
  - **`init()`（L11315–L11325）**：已初始化 / 无 MutationObserver / 无 body 则返回；`observer.observe(document.body, { childList:true, subtree:true })`（**不带 attributes**）；异常日志 `"Failed to initialize MutationObserver"`
  - **`handleMutations(mutations)`（L11326–L11350）**：把 `addedNodes` / `removedNodes` 中的 `HTMLElement` 分别收集成两个数组；任一非空则遍历 `handlers` 调用 `handler(added, removed)`，**每个 handler 独立 try/catch**（`"DomMutationHandler failed"`）保证互不影响
  - **`subscribe(handler)`（L11351–L11359）**：加入集合并按需 `init()`；返回取消函数
  - **`disconnect()`（L11360–L11367）**：断开、置空、清空 handlers
- **L11369**：`const DomObserver = new DomObserverService()`（模块加载即实例化）。

---

## 15. SiteListObserver（L11371–L11474）

站点列表的**双通道观察器**：一条通道盯卡片容器本身，一条通道盯全局新增节点。

- 字段：`observers = []`、`cardSelector`、`containerSelector`、`process`、`unsubs = []`
- **`constructor(cardSelector, containerSelector, process)`（L11377–L11381）**
- **`init(mutationObserverTarget, observeMutations = true)`（L11382–L11395）**：
  - 先建 `setupListMutationObserver()` 的 observer（**尚未 observe 任何目标**）
  - `mutationObserverTarget === "container"` 且 `containerSelector` 非空 → `setupContainerObserver()`（容器模式）
  - 否则若 `observeMutations !== false` → 订阅全局 `DomObserver`，回调里 `handleAddedNodes(added)`
  - push 并返回 `this.observers`
- **`setupListMutationObserver()`（L11396–L11408）**：返回 `new MutationObserver`，只收集 `nodeType === 1` 的 addedNodes → `handleAddedNodes`
- **`handleAddedNodes(nodes)`（L11409–L11426）**：
  - 逐节点先过 `isInListScope` 过滤
  - `el.matches(cardSelector)` → 直接加入；否则 `el.querySelectorAll(cardSelector)` 全量加入，**且** `el.closest(cardSelector)`（把「变化发生在卡片内部」也算作该卡片）
  - 去重后一次性 `this.process(Array.from(added))`（**批量提交**）
- **`isInListScope(el)`（L11427–L11430）**：无容器选择器恒真；否则 `el.matches(container) || el.closest(container) !== null || el.querySelector(container) !== null`
- **`setupContainerObserver()`（L11431–L11467）**：
  - `observedContainers = new WeakSet()` 防重复 observe
  - `observe(container)`：对每个容器做 `childList:true, subtree:true`
  - `scan(el)`：返回 el 自身（若匹配）+ 所有后代匹配项
  - 初始：`document.querySelectorAll(selector).forEach(observe)`
  - 再订阅 `DomObserver`：对新增节点，跳过已处理卡片（含 `closest('.processed-card')`），`scan` 出新容器 → `observe` 之 → 收集新容器内候选卡片（自身匹配 + 后代匹配）→ `process`
  - `this.observers.push(listObs)`
- **`disconnect()`（L11468–L11473）**：断开全部 observer、清空数组、执行全部 `unsubs`

---

## 16. BaseSite（L11476–L11676）—— 站点适配器基类

- `const log$o = Logger.scope("Site")`（L11476）
- **`class BaseSite`（L11477）**

### 16.1 字段
| 字段 | 行 | 值 / 含义 |
|---|---|---|
| `config` | L11478 | 传入的站点配置对象 |
| `observers` | L11479 | `[]` |
| `listObserver` | L11480 | `null` |
| `activeContext` | L11481 | `PageContext.Unknown` |
| `_unsubs` | L11482 | `[]`（State/事件取消函数） |
| `hostProcessedAttr` | L11483 | `"data-enh-card-host"`（**DOM 属性名**） |
| `sourceKeyAttr` | L11484 | `"data-enh-source-key"`（**DOM 属性名**） |
| `sourceKeyManager` | L11485 | `new SourceKeyManager()`（默认 60s / 3000） |
| `hostGuard` | L11486 | `new SiteHostGuard(this.hostProcessedAttr)` |

### 16.2 `constructor(config)`（L11487–L11489）

### 16.3 `async init()`（L11494–L11526）—— 生命周期主流程
1. `clearSubscriptions()`
2. `config.onBeforeInit` 若存在则 await
3. `activeContext = this.detectContext()`
4. **列表模式条件**：`config.list` 存在 **且**（context ∈ {List, Search} **或**（context === Detail **且** `config.listOnDetail`））→ `await initListMode()`
5. `context === Detail && config.detail` → `initDetailMode()`（**同步，不 await**）
6. `config.customInit?.()`
7. `await config.onInit?.()`；`await config.onAfterInit?.()`
8. 订阅 `State.on`：`prop` ∈ **`["hideNoMagnet","enableMagnets","hideCensored","hideViewed"]`** → `refreshVisibility()`
9. 订阅 `CoreEvents.on(AppEvents.HISTORY_LOADED)` → `refreshHistoryState()` + `refreshVisibility()`
10. 立即 `refreshHistoryState()`
11. 全程 try/catch，失败 `log$o.error('Init failed for ' + name)`

### 16.4 `refreshVisibility()`（L11527–L11536）
遍历 `.card-rebuilt`，从其 `.processed-card` 读 `dataset.hasMagnet === "true"`，调 `GlobalFilterManager.applyCardVisibility(card, hasMagnet)`。

### 16.5 `refreshHistoryState()`（L11537–L11549）
遍历 `.processed-card`，`id = dataset.id`；`HistoryService.getStatus(id) === "watched"` → 加类 `is-viewed` **并** `ViewStore.set(id, "status", "watched")`。

### 16.6 `async initListMode()`（L11550–L11593）
内部 `process(nodes)` 逐卡守卫流水线（顺序即优先级）：
1. 有 `containerSelector` 时必须 `c.closest(containerSelector)`（归属校验）
2. `hostGuard.isNestedInsideProcessed(host)` → skip
3. `hostGuard.isAlreadyProcessed(host)` **或** `host.hasAttribute("data-enh-rebuilding")` → skip
4. `list.shouldProcessCard(host)` 为假 → skip
5. `sourceKey = list.identityKey(host)?.trim() || null`；有 key 时：
   - `sourceKeyManager.isProcessing(key) || isRecentlyProcessed(key)` → skip
   - `markInFlight(key)` + `host.setAttribute(sourceKeyAttr, sourceKey)`
6. `host.setAttribute("data-enh-rebuilding", "true")` → `await this.processCard(host)`
7. `processCard` 抛错：移除 `data-enh-rebuilding`、`release(key, false)`、移除 `sourceKeyAttr`
8. 单卡异常不外溢（内层 try/catch → `"processCard failed"`；外层 → `"Card iteration error"`）

随后：
- `initialNodes = Array.from(document.querySelectorAll(list.cardSelector))`，非空则**全量首跑** `await process(initialNodes)`
- `this.listObserver = new SiteListObserver(cardSelector, containerSelector, nodes => void process(nodes))`
- `obs = this.listObserver.init(list.mutationObserverTarget, list.observeMutations !== false)`，`this.observers.push(...obs)`

### 16.7 `initDetailMode()`（L11594–L11621）
- `check()`：`document.querySelector(detail.triggerSelector || detail.mainImageSelector || "")`
- 命中且无 `data-enh-processed`：先打标 `data-enh-processed="true"`（**同步防重入**），再 `Promise.resolve(detail.customDetailAction(target, obs))`
- 结果非空 → `CoreEvents.emit(AppEvents.DETAIL_ENHANCEMENT_REQUESTED, { siteName: config.name, config: result, observer: obs })`
- 失败：`log$o.error("Detail action failed")` + **移除 `data-enh-processed`**（允许重试）
- `const obs = new MutationObserver(check)`；先手动 `check()` 一次；再 `obs.observe(document.body, {childList:true, subtree:true})`；push 到 `this.observers`
  - 注意：`obs` 在 `check` 定义之后、调用之前声明，闭包内引用合法（TDZ 已过）

### 16.8 `async processCard(card)`（L11622–L11663）
1. `data = list.extractor(card)`；`data instanceof Promise` 则 `await`
2. 无数据：清 `data-enh-rebuilding`、`release(key,false)`、清 `sourceKeyAttr`、return（**不留 processed 标记**）
3. 标记成功：`card.setAttribute("data-enh-processed","true")` + `card.classList.add(Config.CLASSES.cardRebuilt)` + `hostGuard.markProcessed(card)`
4. 网格容器：`gridContainerSelector = list.gridContainerSelector ?? list.containerSelector`；`gridContainer = card.closest(...)`；`markGridContainer(gridContainer)`（写 `data-enh-grid-container`）
5. `extraUi = list.getExtraUi ? list.getExtraUi(card) : {}`
6. **派发 `CoreEvents.emit(AppEvents.CARD_DISCOVERED, {...})`**，payload 字段：
   - `id`、`type`、`data`、`host: card`、`extraUi`
   - `postProcess`: 存在时为 `(final, newCard, classes) => list.postProcess(card, final, newCard, data, classes)`（**闭包把原始 card 与 data 固定**；字段仅在 `list.postProcess` 存在时出现，否则为 `undefined`）
7. `card.dataset.id = data.id`
8. 清 `data-enh-rebuilding`，`release(key, true)`（标记已处理）
9. catch：记日志 `"processCard failed"`、清属性、`release(key,false)`

### 16.9 `cleanup()`（L11664–L11675）
断开所有 observer → `observers = []` → 断开并置空 `listObserver` → `hostGuard.clear()` → `sourceKeyManager.clear()` → `clearSubscriptions()` → `config.onCleanup?.()`。

### 16.10 `clearSubscriptions()`（L11490–L11493）
执行并清空 `_unsubs`。

---

## 17. 站点管理器工具与 GenericSite（L11678–L11764）

- `const log$n = Logger.scope("SiteManager")`（L11678）
- **URL 监听基建**：
  - `const urlWatchers = new Set()`（L11679）
  - `let originalPushState = null` / `originalReplaceState = null`（L11680–L11681）
  - **`notifyUrlWatchers()`（L11682–L11690）**：遍历 set，逐个 try/catch（`"URL watcher callback failed"`）
  - **`installHistoryPatch()`（L11691–L11708）**：已安装则返回；保存原生 `history.pushState/replaceState`，替换为「调用原生 → `notifyUrlWatchers()` → 返回其结果」；并 `addEventListener("popstate", notifyUrlWatchers)`
  - **`uninstallHistoryPatch()`（L11709–L11718）**：**仅当无监听者**（`urlWatchers.size === 0`）才还原并清空引用
- **`class GenericSite extends BaseSite`（L11719–L11737）**：`detectContext()`
  1. `config.detectContext` 优先（try/catch，失败日志 `"Custom detectContext failed"` 后继续用默认）
  2. 默认：path 含 `/search/` 或 query 含 `keyword=` → `Search`
  3. path 含 `/v/`、`/detail/`、`/movie/` 或 `endsWith(".html")` → `Detail`
  4. 否则 `List`
- **`createSiteRegistry(configs)`（L11738–L11745）**：遍历 `Object.entries`，**把键名写入 `config.name`**，`Map.set(name, config)`
- **`matchSiteConfig(registry, hostname)`（L11746–L11756）**：按注册顺序找第一个命中；`hostnameMatcher` 为字符串时用 `hostname.includes(...)`，为正则时 `hostnameMatcher.test(hostname)`
- **`installUrlWatcher(check)`（L11757–L11764）**：`installHistoryPatch()` → `urlWatchers.add(check)` → 返回卸载函数（delete + `uninstallHistoryPatch()`）

---

## 18. SiteService（L11766–L11818）

- `const log$m = Logger.scope("SiteManager")`（L11766，**与 L11678 同名 scope、不同变量名**）
- **`class SiteServiceImplementation`（L11767）**
  - 字段：`registry = new Map()`、`activeSite = null`、`currentUrl = location.href`、`disposeUrlWatcher = null`
  - **`async onBootstrap()`（L11772–L11776）**：`registry = createSiteRegistry(SiteConfigs)` → `await this.bootstrap()`
  - `onCleanup()`（L11777–L11781）：卸载 URL watcher、`activeSite.cleanup()`
  - **`async bootstrap()`（L11782–L11809）**：
    1. `matchSiteConfig(registry, location.hostname)`；未命中 `log$m.warn('No site config matched for ...')` 并 return
    2. `log$m.info('Matched site: ...')`
    3. `activeSite = new GenericSite(matchedConfig)`
    4. `CoreEvents.emit(AppEvents.SITE_RESET, {siteName})`
    5. `await activeSite.init()`
    6. 安装 URL watcher：`location.href === this.currentUrl` 则 return；否则更新 `currentUrl` → `log$m.debug("URL change detected")` → `activeSite.cleanup()` → `emit(SITE_RESET)` → `activeSite.init().then(() => emit(SITE_READY)).catch(...)`（**SPA 路由切换时销毁并重建整站**）
    7. 末尾 `CoreEvents.emit(AppEvents.SITE_READY, {siteName})`
  - `getActiveSite()`（L11810–L11812）
- **`createSiteService()`（L11815–L11817）** + **L11818**：`AppContainer.register("site-service", createSiteService())`

---

## 19. MagnetService（L11820–L12007）—— 磁力搜索调度服务

- `const log$l = Logger.scope("Magnet")`（L11820）
- **`class MagnetServiceImplementation`（L11821）**
  - 字段（L11822–L11828）：`queue = new Map()`、`activeSearches = new Set()`、`taskTimeouts = new Map()`、`maxConcurrency = MAGNET_CONFIG.MAX_CONCURRENCY`（**16**）、`onProgress = null`、`flushTimer = null`、`detachUiReady = null`
  - **`onBootstrap()`（L11829–L11835）**：订阅 `AppEvents.UI_READY`，日志 `"Manager active"`（`detachUiReady` 先解绑再绑）
  - **`onCleanup()`（L11836–L11854）**：解绑 UI_READY；清 `flushTimer`；清所有 `taskTimeouts`；把队列中非 `found`/`failed` 的任务**统一置 `failed` 并 `resolve(null)`**（**保证挂起的 Promise 不泄漏**）；清空 queue / activeSearches；`_updateStatus()`
  - **`async fetchMagnet(id, type, options = {})`（L11855–L11902）** 主入口：
    1. `options.forceRetry` → `await Repository.cache.delete(id)`（**先清缓存**）
    2. `cached = await Repository.cache.get(id)`；命中且 `isNegativeMagnetCacheValue(cached)` → `_notifyUI(id,"failed")` + 返回 `null`（**负缓存 12 小时内不重试**）
    3. 命中正常值 → `_notifyUI(id,"found",cached)` + 返回
    4. 队列已有同 id 任务 → 返回新 Promise，**把原 task.resolve 包一层（先调原 resolve 再调新 resolve）**，实现多订阅者共享
    5. 否则建 task：`{id, type: type || MAGNET_CONFIG.DEFAULT_TYPE, resolve, retryCount:0, status:"pending", startTime: Date.now()}`，`queue.set(id, task)`
    6. 设超时 `MAGNET_CONFIG.SEARCH_TIMEOUT_MS`（**60000ms**）：到点若任务仍非终态 → `log$l.warn('Search timed out for ...')`、status `"failed"`、`_notifyUI failed`、`resolve(null)`、从队列删除
    7. `taskTimeouts.set(id, handle)`；`_requestProcess()`
  - **`async retryFailedMagnet(id, type)`（L11903–L11905）**：`fetchMagnet(id, type, {forceRetry:true})`
  - **`predictiveSearch(card)`（L11906–L11911）**：从 `card.dataset` 取 `{id, type}`；`id && type && !queue.has(id) && queue.size < MAGNET_CONFIG.PREDICTIVE_LIMIT`（**16**）→ 预取
  - **`_requestProcess()`（L11912–L11920）**：清旧 timer，`setTimeout(100)`（**100ms 合批**）后 `_processQueue()`
  - **`async _processQueue()`（L11921–L11955）**：
    1. `activeSearches.size >= maxConcurrency` → return
    2. `pending` = 队列中 status `"pending"` 者，**按 `startTime` 升序**
    3. `batch = pending.slice(0, maxConcurrency - activeSearches.size)`；空则 return
    4. 全部置 `"searching"` 并加入 `activeSearches`；`_updateStatus()`
    5. `await ScraperService.fetchMagnets(batch.map(({id,type})=>({id,type})), (id, url) => { url ? _onTaskSuccess : _onTaskFailed(task, true) })`
    6. catch：`log$l.error("Batch search error")`，批内仍 `"searching"` 的全部 `_onTaskFailed(task, true)`
    7. finally：批内 id 从 `activeSearches` 移除 + `_requestProcess()`（**递归续跑，靠 100ms timer 防爆栈**）
  - **`async _onTaskSuccess(task, url)`（L11956–L11964）**：清超时 → `await Repository.cache.set(task.id, url)` → status `"found"` → `resolve(url)` → 出队 → `_updateStatus()` → `_notifyUI(task.id,"found",url)`
  - **`async _onTaskFailed(task, forceFail = false)`（L11965–L11982）**：
    - `maxRetries = MAGNET_CONFIG.MAX_RETRIES`（**2**）
    - 非强制且 `retryCount < maxRetries` → `retryCount++`、status `"pending"`、**`startTime = Date.now() + Math.pow(2, retryCount) * MAGNET_CONFIG.RETRY_DELAY`**（指数退避：2s、4s，基 1000ms）→ `log$l.debug('Retrying id (n/max)')`
    - 否则终态失败：清超时、status `"failed"`、`resolve(null)`、出队、`_notifyUI failed`、**`Repository.cache.set(task.id, createNegativeMagnetCacheValue())`**（写入 12 小时负缓存）、`_updateStatus()`
  - **`_notifyUI(id, status, url)`（L11983–L11989）**：`found && url` → `emit(AppEvents.MAGNET_FOUND, {id, url})`；`failed` → `emit(AppEvents.MAGNET_FAILED, {id})`
  - **`_updateStatus()`（L11990–L11998）**：仅当 `onProgress` 存在；回调 `{ total: queue.size, active: activeSearches.size, found: 0, failed: 队列中 status==="failed" 的数量 }`（**`found` 恒为 0**，属实现遗留）
  - **`_clearTaskTimeout(id)`（L11999–L12005）**：clearTimeout + 从 `taskTimeouts` 删
- **L12007**：`const MagnetService = AppContainer.register("magnet-service", new MagnetServiceImplementation())`

---

## 20. SmartTooltips（L12009–L12000，本区间截止于 L12000 处 `show()` 内部）

- 字段（L12010–12014）：`currentTooltip = null`、`hideTimeout = null`、`initialized = false`、`mouseOverHandler = null`、`mouseOutHandler = null`
- **`resolveTooltipTarget(target)`（L12015–L12020）**：非 `HTMLElement` → null；否则 `target.closest("[data-tooltip], [data-title]")`（**属性名 `data-tooltip` / `data-title`**）
- **`init()`（L12021–L12048）**：幂等；在 `document` 上以**捕获阶段**（第三参 `true`）注册 `mouseover` / `mouseout`
  - mouseover：取 `data-tooltip` → 回落 `data-title`；`shouldShowTooltip` 通过则 `show(target, text)`
  - mouseout：`relatedTarget` 仍解析到同一 tooltip target 则忽略；否则 `hide()`
- **`shouldShowTooltip(element)`（L12049–L12054）**：`"ontouchstart" in window` → false（**触屏设备禁用**）；`tagName` 为 `INPUT`/`TEXTAREA` → false；内部已有 `.tooltip` → false
- **`show(element, text)`（L12055–…）**：
  - 先 `this.hide(true)`（立即隐藏）
  - 用 `h("div", { className:"smart-tooltip", style:{...} }, text)` 构造浮动层，关键 style 值：
    - `position:"fixed"`、`background:"var(--fc2-surface-float)"`、`color:"var(--fc2-text-bright)"`
    - `padding:"var(--fc2-space-xs) var(--fc2-space-md)"`、`borderRadius:"var(--fc2-radius-md)"`、`fontSize:"var(--fc2-text-xs)"`
    - `zIndex: String(UI_CONSTANTS.Z_INDEX_TOOLTIP)`（**1e5**）、`pointerEvents:"none"`、`whiteSpace:"normal"`
    - `maxWidth:"min(var(--fc2-layout-tooltip-max-width), calc(100vw - var(--fc2-space-md)))"`
    - `overflowWrap:"anywhere"`、`wordBreak:"break-word"`、`lineHeight:"var(--fc2-line-base)"`
    - `backdropFilter:"blur(var(--fc2-blur))"`、`boxShadow:"var(--fc2-shadow-md)"`、`border:"var(--fc2-border-width) solid var(--fc2-border)"`
    - `opacity:"0"`（**入场由后续帧切换**）、`willChange:"transform, opacity"`、`transition:"opacity var(--fc2-motion-fast) var(--fc2-ease-standard), transform ..."`
    - `transform:"translateY(calc(var(--fc2-space-xs) + var(--fc2-border-width)))"`
  - `UIHost.add(tooltip)`
  - 定位（L12087–L12100）：`top = rect.bottom + 8`；`left = rect.left + rect.width/2 - tooltipRect.width/2`
    - 左边界裁剪：`left < 8` → `8`
    - 右边界裁剪：`left + w > innerWidth - 8` → `innerWidth - w - 8`
    - 下方溢出：`top + h > innerHeight - 8` → **翻转到上方** `rect.top - h - 8`
    - 上边界裁剪：`top < 8` → `8`
  - **魔法数字：光标/视口边距统一 `8`px**
- 本区间在 L12000 结束时 `show()` 尚未写完（后续 `hide()`、定位赋值等落在 12001+，不属本区间）。

---

## 21. 本区间 DOM 属性 / 类名 / 存储键 / 接口汇总

### 21.1 DOM 标记属性（script 自建）
| 属性 | 出现行 | 用途 |
|---|---|---|
| `data-enh-processed="true"` | L11261、L11599–L11612、L11635 | 宿主/触发节点已处理 |
| `data-enh-rebuilding="true"` | L11285、L11559、L11569、L11629、L11653、L11658 | 重建进行中（互斥锁） |
| `data-enh-card-host="1"` | L11483、L11291、L11285 | 宿主卡片已处理（`hostProcessedAttr`） |
| `data-enh-source-key` | L11484、L11567、L11575–L11577、L11630–L11632、L11654–L11661 | 来源身份去重键 |
| `data-enh-grid-container="1"` | L7715–L7721 ⟂外，调用 L11640 | 网格容器标记 |
| `data-hooked="true"` | L10730–L10731 | JavDB 原生已看按钮接管 |
| `data-id`（卡片） | L11652、L11131、L11189、L11540 | 卡片 ID |
| `data-has-magnet="true"` | L11532（读） | 卡片磁力状态 |
| `data-enh-searching="true"` | L11167（读） | 卡片正在搜索中 |
| `data-tooltip` / `data-title` | L12019、L12030 | 工具提示文本来源 |

### 21.2 body.dataset 键
`fc2HideViewedCount`、`fc2HideNoMagnetCount`、`fc2HideCensoredCount`（L11146–L11148）

### 21.3 CSS 类名（本区间新增/使用）
- 使用（`Config.CLASSES`）：`card-rebuilt`、`processed-card`、`hide-no-magnet`、`hide-censored`、`hide-viewed`、`is-censored`、`is-viewed`、`info-area`、`card-action-row`
- 本区间新增字面量类：`is-detail`（L11156 读）、`tktube-card`（L10274）、`tktube-native-meta`（L10295）、`smart-tooltip`（L12060）、`thumb`（`thumbnailClass`，L10278）

### 21.4 缓存/存储键
- `Repository.cache` 键：磁力 URL 用**裸 `id`**（L10751、L11958、L11980）；女优用 **`actress_${id}`**（L10057、L10983）
- 负缓存值：`{kind:"no-magnet", expiresAt, retryable:true}`，TTL `12h`（L8047–L8051 ⟂外）
- DB 表：`Repository.history`（`timestamp` 索引，L10567）、`Repository.cache`

### 21.5 接口 URL（本区间引用）
| 用途 | URL 模板 |
|---|---|
| FC2 封面替换（主） | `https://fourhoi.com/fc2-ppv-{id}/cover.jpg` |
| FC2 封面替换（备） | `https://paipancon.com/fc2daily/data/FC2-PPV-{id}/cover.jpg` |
| 磁力链接 | `magnet:?` 前缀（JavDB `#magnets-content a[href^="magnet:?"]`） |
| 预取 slug 来源 | `https://fourhoi.com/{slug}/preview.mp4`（正则解析，L10357） |

### 21.6 全部正则（本区间内定义）
| 正则 | 行 | 用途 |
|---|---|---|
| `/^\/(zh\|en\|ja)\//` | L10100 | Supjav 语言前缀剥离 |
| `/^\d+\.html$/` | L10102 | Supjav 详情段判定 |
| `/([\d,.]+)[kKmM]?\s*(?:Views\|views\|播放)/` | L10170 | Supjav 播放量解析 |
| `/fc2[^\d]*(?:ppv[^\d]*)?(\d{5,8})/i` | L10223 | TKTube FC2 号兜底 |
| `/^\/(zh\|en\|ja\|fr\|es\|pt\|ru\|tl\|th\|ms\|vi\|ko)\//` | L10238 | TKTube 12 语言前缀剥离 |
| `/^\/videos\/\d+\//` | L10239 | TKTube 详情判定 |
| `/^(fc2-ppv-\|[a-z0-9]{2,20}-)\d+/i` | L10348 | MissAV 详情番号模式 A |
| `/^[a-z0-9]{15,}$/` | L10348 | MissAV 详情番号模式 B |
| `/fourhoi\.com\/([^/]+)\/preview\.mp4/` | L10357 | MissAV 预览 slug 抽取 |
| `/\\/g`、`/"/g` | L11135 | 属性值转义 |

---

## 22. 区间结构小结（供文档叙事）

1. **L10001–L11000 站点适配器层**：统一契约 `{name, hostnames, listOnDetail, detectContext, list:{containerSelector, gridContainerSelector, cardSelector, mutationObserverTarget, shouldProcessCard, identityKey, extractor, postProcess, getExtraUi}, detail:{triggerSelector, mainImageSelector, customDetailAction → {mode, anchorElement, idExtractor, metadataExtractor, onMounted, mountOptions, skipDefaultServices}, customDetailAction}}`。两种 detail 呈现模式：`mode:"card"`（FC2CMADB、JavDB，替换/嵌入详情图容器）与 `mode:"toolbar"`（Supjav、TKTube、MissAV、JavFC2，挂载工具条）。
2. **L11002–L11016 注册**：11 站注册表 + 别名。
3. **L11018–L11193 视图状态与筛选**：ViewStore（LRU 2000）+ FilterManager（250ms 节流、三种隐藏类、Supjav 专属有码筛选、搜索中卡片豁免）。
4. **L11195–L11299 幂等基建**：SourceKeyManager（60s/3000）与 SiteHostGuard（WeakSet + DOM 属性双保险）。
5. **L11301–L11474 观察器层**：全局 body 观察器单例 + 站点列表双通道观察器（容器模式/全局模式）。
6. **L11476–L11818 生命周期层**：BaseSite 模板方法、GenericSite 上下文推断、history.pushState 补丁驱动的 SPA 重初始化、SiteService 装配。
7. **L11820–L12007 磁力服务**：队列 + 16 并发 + 60s 超时 + 2 次指数退避重试 + 100ms 合批 + 12h 负缓存 + 预取上限 16。
8. **L12009–L12000 工具提示**：事件委托 + 边界翻转定位（边距 8px）。
