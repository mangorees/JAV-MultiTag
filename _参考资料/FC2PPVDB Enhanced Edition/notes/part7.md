# FC2PPVDB Enhanced Edition — 精读笔记 Part 7（第 12001–14000 行）

> 源文件：`D:\Software development\Tampermonkey Userscript\FC2PPVDB Enhanced Edition\FC2PPVDB Enhanced Edition.user.js`（共 19966 行）
> 本区间主题：MagnetService 收尾 → 全局提示/全局点击 → FontAwesome 图标常量库 → PORTAL_ICONS → 预览视频服务 → 预览交互逻辑 → 组件注册表（GC）→ 历史管理器 → UIUtils/Button 工厂 → 门户目录（PORTAL_CATALOG）→ PortalService → ActionSheet → Toast → 卡片信息组件 → 卡片视图组装 → 图集查看器常量与手势判定

> 行号约定：所有锚点均为源文件绝对行号。「区间外」表示相关实现位于 14000 之后，仅作指路。

---

## 1. MagnetService 收尾（12001–12007）

| 行号 | 内容 |
|---|---|
| 12001–12005 | 方法尾部：`clearTimeout(timer)` + `this.taskTimeouts.delete(id)`（MagnetServiceImplementation 的定时任务清理分支） |
| 12007 | `const MagnetService = AppContainer.register("magnet-service", new MagnetServiceImplementation());` |

**容器键名**：`magnet-service`。

---

## 2. `SmartTooltips`（12009–12144）— 全局 tooltip 引擎

单例对象字面量。状态字段：`currentTooltip`、`hideTimeout`、`initialized`、`mouseOverHandler`、`mouseOutHandler`（12010–12014）。

| 行号 | 成员 | 说明 |
|---|---|---|
| 12015–12020 | `resolveTooltipTarget(target)` | `HTMLElement` 守卫 → `target.closest("[data-tooltip], [data-title]")` |
| 12021–12048 | `init()` | 幂等（`initialized`）；注册 `document` 的 `mouseover` / `mouseout`，**capture = true**（委托，必须捕获阶段才能先于站点脚本） |
| 12026–12034 | mouseover handler | 取 `data-tooltip` 优先，回退 `data-title`；满足 `shouldShowTooltip` 才 `show()` |
| 12035–12045 | mouseout handler | 用 `e.relatedTarget` 反查同一 tooltip 目标，若相同则**不隐藏**（避免目标内部子元素间移动导致闪烁） |
| 12049–12054 | `shouldShowTooltip(element)` | 三条否决：①`"ontouchstart" in window` → false（触屏不出 tooltip）；②`tagName` 为 `INPUT` / `TEXTAREA` → false；③`element.querySelector(".tooltip")` 存在 → false（自带 tooltip 的按钮不叠加） |
| 12055–12107 | `show(element, text)` | 先 `hide(true)`；`h("div", {className:"smart-tooltip", style:{...}}, text)` |
| 12108–12127 | `hide(immediate = false)` | `immediate` → 立即 `remove()`；否则 `opacity:0` + **200 ms** 后 `remove()` 并清 `hideTimeout` |
| 12128–12143 | `destroy()` | `hide(true)`、清定时器、移除两个 capture 监听、`initialized = false` |

**定位算法（12087–12102）**：
- `top = rect.bottom + 8`；`left = rect.left + rect.width/2 - tooltipRect.width/2`（居中对齐）
- 左边界钳制 `left < 8 → 8`；右边界钳制 `left + w > innerWidth - 8 → innerWidth - w - 8`
- 下方溢出 `top + h > innerHeight - 8` → 翻转到上方 `rect.top - h - 8`
- 上边界钳制 `top < 8 → 8`
- 偏移量魔数：**8 px**（四边均同）

**样式要点（12061–12082）**：`position:fixed`；`zIndex: String(UI_CONSTANTS.Z_INDEX_TOOLTIP)` = **100000**；`pointerEvents:none`；`maxWidth: min(var(--fc2-layout-tooltip-max-width), calc(100vw - var(--fc2-space-md)))`；`overflowWrap:anywhere`；`backdropFilter: blur(var(--fc2-blur))`；`boxShadow: var(--fc2-shadow-md)`；`border: var(--fc2-border-width) solid var(--fc2-border)`；`opacity:0` 起始 + `willChange: transform, opacity`；`transition: opacity/transform var(--fc2-motion-fast) var(--fc2-ease-standard)`；初始 `transform: translateY(calc(var(--fc2-space-xs) + var(--fc2-border-width)))`（轻微下移淡入）。挂载到 `UIHost.add(tooltip)`，`requestAnimationFrame` 内置 `opacity=1`。

**CSS 类名**：`smart-tooltip`。

---

## 3. `GlobalClick`（12146–12173）— 下拉菜单全局收起

| 行号 | 成员 | 说明 |
|---|---|---|
| 12146–12148 | 状态 | `initialized`、`clickHandler` |
| 12149–12165 | `init()` | 幂等；`document.addEventListener("click", handler)`（**冒泡阶段，非 capture**） |
| 12156–12162 | handler 逻辑 | 若点击目标**不在** `.enh-dropdown` 内 → 遍历 `.enh-dropdown.active`，移除 `active`；并 `closest(".processed-card") \|\| closest(".card-rebuilt")` 移除 `has-active-dropdown` |
| 12166–12172 | `destroy()` | 移除监听、复位状态 |

**DOM 选择器**：`.enh-dropdown`、`.enh-dropdown.active`、`.processed-card`、`.card-rebuilt`。
**CSS 类名**：`enh-dropdown`、`active`、`has-active-dropdown`。

---

## 4. FontAwesome 图标常量库（12175–12208）— 共 34 个

全部为**字符串常量**，形态统一：`'<svg viewBox="0 0 W 512" width="1.2em" height="1.2em" fill="currentColor"><path fill="currentColor" d="…"/></svg>'`。尺寸统一 `1.2em`，`fill="currentColor"`（随文字色）。

| 行号 | 常量 | 用途推断 |
|---|---|---|
| 12175 | `IconArrowUp` | 回到顶部（viewBox 0 0 384 512） |
| 12176 | `IconGear` | 设置 / 「更多操作」默认图标 |
| 12177 | `IconBan` | 屏蔽 / 排除 |
| 12178 | `IconMagnet` | 磁力链按钮 |
| 12179 | `IconEyeSlash` | 未看（viewed=off） |
| 12180 | `IconRotate` | 同步 / 重试 |
| 12181 | `IconPlus` | 添加 |
| 12182 | `IconImages` | 图集 / 预览（576 512） |
| 12183 | `IconSpinner` | 加载（8 点，配合 `fc2-spin`） |
| 12184 | `IconCircleCheck` | toast success |
| 12185 | `IconCircleXmark` | toast error |
| 12186 | `IconTriangleExclamation` | toast warn / 预览加载失败 |
| 12187 | `IconCircleInfo` | toast info |
| 12188 | `IconXmark` | 关闭（384 512） |
| 12189 | `IconSliders` | 筛选 |
| 12190 | `IconDatabase` | JavDB/JavBus/JavLibrary/FC2DB/FC2CMADB 门户（448 512） |
| 12191 | `IconFilter` | 过滤 |
| 12192 | `IconPalette` | 主题色 |
| 12193 | `IconClockRotateLeft` | 历史 |
| 12194 | `IconFileExport` | 导出（576 512） |
| 12195 | `IconFileImport` | 导入 |
| 12196 | `IconChevronLeft` | 图集上一张（320 512） |
| 12197 | `IconChevronRight` | 图集下一张（320 512） |
| 12198 | `IconEye` | 已看（viewed=on，576 512） |
| 12199 | `IconLink` | 外链（640 512） |
| 12200 | `IconBolt` | Supjav（448 512） |
| 12201 | `IconPlayCircle` | DMM/MissAV/TKTube |
| 12202 | `IconPlay` | 播放（384 512） |
| 12203 | `IconPause` | 幻灯片暂停（320 512） |
| 12204 | `IconVial` | 测试 |
| 12205 | `IconImageSearch` | 图集「以图搜图」 |
| 12206 | `IconListUl` | FC2PPVDB |
| 12207 | `IconServer` | FD2PPV |
| 12208 | `IconMagnifyingGlass` | Sukebei 搜索 |

---

## 5. `PORTAL_ICONS`（12209–12223）— 门户 → 图标映射表

```
dmm        → IconPlayCircle
fc2        → IconLink
supjav     → IconBolt
missav     → IconPlayCircle
tktube     → IconPlayCircle
javdb      → IconDatabase
javbus     → IconDatabase
javlibrary → IconDatabase
fc2ppvdb   → IconListUl
fd2ppv     → IconServer
fc2cmadb   → IconDatabase
fc2db      → IconDatabase
sukebei    → IconMagnifyingGlass
```

共 **13 个键**。使用点：`PORTAL_ICONS[p.id] || IconLink`（13752、14818）。

---

## 6. `PreviewServiceImplementation` / `PreviewService`（12225–12364）

**日志域**：`log$k = Logger.scope("PreviewService")`（12225）。
**辅助**：`isGMResponseBlobPayload(value)`（12226）— 判断 `"arrayBuffer" in value && typeof value.arrayBuffer === "function"`（GM 返回的 blob 兼容垫片）。
**容器注册**：`AppContainer.register("preview-service", …)`（12364）。

### 6.1 字段（12228–12232）

| 字段 | 初值 |
|---|---|
| `cache` | `new Map()` |
| `maxCacheSize` | `CACHE.PREVIEW_MAX_SIZE` = **5** |
| `inflightPreviewRequests` | `new Map()` |
| `lastPreviewRequestAt` | `Number.NEGATIVE_INFINITY` |
| `previewCooldownUntil` | `0` |

### 6.2 方法

| 行号 | 签名 | 行为 |
|---|---|---|
| 12233–12235 | `async onBootstrap()` | 仅 `log$k.debug("Preview service bootstrapped")` |
| 12236–12241 | `onCleanup()` | `clearCache()`、`inflightPreviewRequests.clear()`、冷却与时间戳复位 |
| 12242–12265 | `async getPreviewBlob(id, type, previewSlug)` | ①同一 url 的 inflight 直接复用（去重）；②`now < previewCooldownUntil` → `throw {status:403, message:"Cooldown"}`；③`elapsed = now - lastPreviewRequestAt`，若 `< TIMING.POLITE_DELAY_MS`（**200 ms**）→ `throw {retryAfterMs: 200 - elapsed}`（软限流，让调用方延时重试）；④记录时间戳、发起 `fetchBlob`；⑤**403 → `previewCooldownUntil = Date.now() + TIMING.RATE_LIMIT_BACKOFF_MS`（60000 ms = 1 分钟）**；⑥`finally` 中仅当 map 里仍是本次 request 才 delete |
| 12266–12274 | `getPreviewUrl(id, type, previewSlug)` | URL 模板见下 |
| 12275–12287 | `async checkExistence(id, type, previewSlug)` | `GM_xmlhttpRequest` **HEAD**，`timeout: 5e3`（5000 ms），成功判定 `status >= 200 && status < 300`；`onerror` / `ontimeout` 均 `resolve(false)` |
| 12288–12295 | `getCachedElement(id)` | 命中则刷新 `timestamp`（LRU 触达）并返回 element |
| 12296–12309 | `cacheElement(id, element)` | 已存在仅刷新 timestamp；`size >= maxCacheSize` → 按 timestamp 升序取最旧，`disposeElement` 后 delete；写入 `{url: element.src, element, timestamp}` |
| 12310–12314 | `clearCache()` | 逐个 `disposeElement` 后 `cache.clear()` |
| 12315–12347 | `async fetchBlob(url)` | `GM_xmlhttpRequest` GET，`responseType:"blob"`，`timeout: Config.TIMEOUTS.API`（**2e4 = 20000 ms**）；非 2xx → `reject({status, statusText})`；`response instanceof Blob` 直接用，否则走 `isGMResponseBlobPayload` → `new Blob([await arrayBuffer()], {type})`；都失败 → `reject(new Error("Invalid blob response"))`；超时 → `reject(new Error("Timeout"))` |
| 12348–12362 | `disposeElement(element)` | `HTMLVideoElement`：取 `src`（`src` → `currentSrc` → `getAttribute("src")`）、`pause()`、`removeAttribute("src")`、`try{load()}`、`remove()`，若 `src.startsWith("blob:")` → `URL.revokeObjectURL(src)`；其他元素仅 `remove()` |

### 6.3 预览 URL 模板（12266–12274）

基址 `EXTERNAL_URLS.FOURHOI_BASE = "https://fourhoi.com"`

| 条件 | 模板 |
|---|---|
| `previewSlug` 存在 | `https://fourhoi.com/{previewSlug.toLowerCase()}/preview.mp4` |
| `type === "fc2"` | `https://fourhoi.com/fc2-ppv-{id}/preview.mp4` |
| 其他 | `https://fourhoi.com/{id.toLowerCase()}/preview.mp4` |

---

## 7. `PreviewLogic`（12366–12654）— 悬停/点击预览播放

全静态类，**无实例**。

### 7.1 静态字段（12367–12370）

| 字段 | 类型 | 作用 |
|---|---|---|
| `activePreviewTokens` | `WeakMap<card, Symbol>` | 竞态令牌，防止异步返回后挂错卡片 |
| `warmCleanupBindings` | `WeakMap<card, {listener, capture}>` | 缓存 `mouseleave` 热清理绑定 |
| `activeVideos` | `Set<HTMLVideoElement>` | 存活视频集合，供 `clearActive()` 统一销毁 |
| `containerBindings` | `Map<container, {mode, handler, capture}>` | 记录已绑定容器，避免重复绑定 |

### 7.2 `static registerContainer(container)`（12371–12409）

1. 若该容器已绑过，先 `removeEventListener(existing.mode, existing.handler, existing.capture)` 并 delete（幂等重绑）。
2. `mode = State.proxy.previewMode`；`selector = ".processed-card"`；`isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0`。
3. 分支逻辑：
   - **触摸**：`target.closest("img.static-preview")` → 取 `card`；`isNativePreviewOnly = card?.dataset.nativePreviewOnly === "true"`；若 `!isNativePreviewOnly && mode === "static"` 直接 return（静态模式不播）；`card && !card.querySelector("video")` → `preventDefault` + `stopPropagation` + `loadVideoProgressive(card)`。
   - **鼠标 + `mode === "hover"`**：`card && (isNativePreviewOnly || target === card)` → 加载（`target === card` 避免从子元素反复触发）。
   - **鼠标 + 其他模式**：仅 `isNativePreviewOnly === "true"` 才加载。
4. `eventMode = isTouch ? "click" : "mouseenter"`，`addEventListener(eventMode, handler, true)`（**capture = true**），写入 `containerBindings`。

**依赖设置项**：`State.proxy.previewMode`（`"hover"` / `"static"` / 其他）。

### 7.3 `static disposePreviewForCard(card)`（12410–12422）

删 token → `card.querySelector("video")` → 从 `activeVideos` 删除 → `disposePreviewElement(video)` → 解绑并删除 `warmCleanupBindings` 的 `mouseleave`。

### 7.4 `static async loadVideoProgressive(card)`（12423–12550）— 核心

**入参来源**：
- `container = card.querySelector(".video-preview-container")`
- `image = container.querySelector("img.static-preview")`；缺一即 return
- `const {id, type, previewSlug} = card.dataset`；缺 `id`/`type` return
- `nativePreviewUrl = card.dataset.nativePreviewUrl || image.dataset.preview || ""`
- `isNativePreviewOnly = card.dataset.nativePreviewOnly === "true"`；此模式下无 native URL 直接 return

**三条快速路径**：
1. `PreviewService.getCachedElement(id)` 命中 `HTMLVideoElement` → 若 `parentNode !== container` 则迁移节点 → `showActivePreview` → `attachWarmCleanup` → return（**热复用，零网络**）。
2. 容器内已有带 `currentSrc`/`src` 的 `video` → 直接 show + cleanup → return。
3. 容器内有无 src 的 `video` → 从 `activeVideos` 移除并 `disposePreviewElement`。

**新建流程（12452–12550）**：
- `hideErrorIndicator` → `showLoadingIndicator`
- `h("video", {referrerpolicy:"no-referrer", autoplay:true, loop:true, muted:true, playsInline:true, preload:"auto", className:"preview-element hidden"})`
- `activeVideos.add(video)`；`container.appendChild(video)`
- **`previewToken = Symbol(id)`**，写入 `activePreviewTokens`
- `let isStillHovered = true`；非触摸时 `attachWarmCleanup(..., () => { isStillHovered = false })`
- `progress` 事件（12474–12480）：`video.buffered.length > 0 && isStillHovered && video.isConnected` → `percent = buffered.end(0)/duration*100` → 写入 `.preview-progress` 的 `textContent`（`Math.round` + `%`）
- `reveal()`（12481–12489）：守卫 `isStillHovered`；`container.classList.add("fc2-preview-active")`；video 去 `hidden`、加 `fc2-reveal-content`；image 加 `hidden`；隐藏 loading / error
- `loadeddata` → `reveal`（`{once:true}`）
- `playing` → `{once:true}`：若已不悬停或已断开 → `pause()` + `PreviewService.cacheElement(id, video)`；否则 `requestAnimationFrame` 二次校验后再 reveal / 缓存
- `error` → `isStillHovered` 时 `restoreStaticPreview`
- **native 分支**（12512–12518）：`video.src = nativePreviewUrl; video.load(); void video.play().catch(()=>{})`，直接 return
- **远端分支**（12519–12530）：`await PreviewService.getPreviewBlob(id, type, previewSlug)`；返回后三重校验 `!isStillHovered || !card.isConnected || activePreviewTokens.get(card) !== previewToken` → 清理并 return；通过则 `URL.createObjectURL(blob)` → `video.src` → `load()` → `play()`
- **错误分支**（12531–12549）：
  - `typeof error.retryAfterMs === "number"`（撞 200 ms 礼貌间隔）→ `setTimeout(..., retryAfterMs)` 后**再次** `loadVideoProgressive(card)`（同样三重校验）
  - 其他错误：在线则 `restoreStaticPreview(container, image, video, true)`；否则销毁

### 7.5 其余静态方法

| 行号 | 签名 | 行为 |
|---|---|---|
| 12551–12558 | `showActivePreview(container, image, video)` | 加 `fc2-preview-active`、去 `hidden`、加 `fc2-reveal-content`、image 加 `hidden`、`play().catch` |
| 12559–12565 | `restoreStaticPreview(container, image, video, showError = true)` | 移除 `fc2-preview-active`、image 去 `hidden`、隐藏 loading、销毁 video、`showError` 时显示错误层 |
| 12566–12587 | `attachWarmCleanup(card, video, image, container, onCleanup)` | 构造 `cleanup`：`onCleanup?.()` → 移除 active → `pause()` + 加 `hidden` + 去 `fc2-reveal-content` → image 去 `hidden` → 隐藏 loading → 若 `card.dataset.id` 且 video 有 src 则 `cacheElement` → 隐藏 error。注册为 `mouseleave` **`{once:true}`**，写入 `warmCleanupBindings`（`capture:false`），先解绑旧的 |
| 12588–12610 | `showLoadingIndicator(container)` | 已有 `.preview-loading` 则跳过；否则 `div.preview-loading`（`position:absolute; inset:0; display:flex; flex-direction:column` 居中，背景 `linear-gradient(180deg, var(--fc2-surface-low), var(--fc2-surface-float))`，`z-index: var(--fc2-z-tooltip)`）+ `div.preview-spinner`（宽高 `var(--fc2-space-2xl)`，`border: calc(var(--fc2-border-width) * 3) solid rgba(var(--fc2-primary-rgb), var(--fc2-opacity-muted))`，`border-top-color: var(--fc2-text-bright)`，`border-radius:50%`，`animation: fc2-spin 0.8s linear infinite`）+ `div.preview-progress`（初值 `t("labelLoading")`） |
| 12611–12613 | `hideLoadingIndicator(container)` | 移除 `.preview-loading` |
| 12614–12631 | `showErrorIndicator(container)` | 先 hide；`div.preview-error` 绝对居中 `translate(-50%,-50%)`，色 `var(--fc2-danger)`；内含 `span.fc2-icon`（`IconTriangleExclamation`，`font-size: var(--fc2-space-lg)`）+ `t("alertPreviewLoadFailed")`；**`setTimeout(() => error.remove(), TIMING.PREVIEW_ERROR_DELAY)` = 3000 ms** |
| 12632–12634 | `hideErrorIndicator(container)` | `querySelectorAll(".preview-error")` 全删 |
| 12635–12649 | `disposePreviewElement(element)` | 与 12348 同构（video 特殊处理 + blob revoke） |
| 12650–12653 | `clearActive()` | 遍历 `activeVideos` 销毁并 `clear()` |

**CSS 类名**：`fc2-preview-active`、`fc2-reveal-content`、`preview-loading`、`preview-spinner`、`preview-progress`、`preview-error`、`preview-element`、`static-preview`、`video-preview-container`、`hidden`。
**动画名**：`fc2-spin`。
**i18n 键**：`labelLoading`、`alertPreviewLoadFailed`。

---

## 8. `Registry` / `ComponentRegistry`（12656–12767）

**日志域**：`log$j = Logger.scope("Registry")`。
**符号**：`const COMP_SYM = Symbol("fc2_comp")`（12657）— 挂在 DOM 元素上，存放反向引用 `Set<component>`。
**实例**：`const ComponentRegistry = new Registry()`（12767）。

| 行号 | 成员 | 说明 |
|---|---|---|
| 12659 | `components = new Map()` | `id → Set<component>`，即**同 id 多实例**（分页/详情页可并存） |
| 12660–12663 | `constructor()` | `initGC()` + `initEvents()` |
| 12664–12672 | `initEvents()` | `CoreEvents.on(AppEvents.SITE_RESET, …)` → `clear()`（站点切换彻底清空）；`CoreEvents.on(AppEvents.VIEW_STATE_CHANGED, payload)` → `notify(payload.id, {key, value})` |
| 12673–12677 | `initGC()` | `DomObserver.subscribe((_added, removed) => removed.forEach(node => this.gc(node)))` — **移除即回收** |
| 12678–12694 | `gc(root)` | `root.querySelectorAll("[data-fc2-comp]")`；`checkAndClean(el)` 读 `el[COMP_SYM]`，逐实例 `log$j.trace("Auto-GC: detached ${ins.id}")` + `unregister`；`root` 自身有 `data-fc2-comp` 也处理 |
| 12695–12711 | `register(component)` | 按 `component.id` 建 Set 并 add；有 `element` 时取/建 `element[COMP_SYM]` Set，并**首次设置 `element.setAttribute("data-fc2-comp","")`**（作为 GC 标记）；`log$j.trace("Registered: …")` |
| 12712–12741 | `unregister(component)` | 从 `components` Set 移除；`set.size === 0` → delete id 且 **`ViewStore.release(id)`**；从元素 `[COMP_SYM]` 移除，空则 `delete` 属性并 `removeAttribute("data-fc2-comp")`；调用 `component.destroy()`（try/catch，`log$j.warn`）后 **`delete component.destroy`**（防二次执行） |
| 12742–12745 | `getInstances(id)` | `Array.from(set)` 或 `[]` |
| 12746–12748 | `getAllRegisteredIds()` | `Array.from(this.components.keys())` |
| 12749–12758 | `notify(id, data)` | 逐实例 `ins.update(data)`，异常 `log$j.error("Notify failed for ${id}")` 但不中断 |
| 12759–12765 | `clear()` | 遍历所有 Set 逐个 `unregister`，再 `components.clear()` |

**DOM 属性名**：`data-fc2-comp`。

---

## 9. `HistoryManager` / `GlobalHistoryManager`（12769–12853）

**日志域**：`log$i = Logger.scope("HistoryManager")`。
**实例**：`const GlobalHistoryManager = new HistoryManager()`（12853）。

| 行号 | 成员 | 说明 |
|---|---|---|
| 12771–12772 | `isSyncing` / `pendingSync` | 重入控制 + 延迟补跑标记 |
| 12773–12777 | `constructor()` | 订阅三个事件 → `requestSync()`：`AppEvents.HISTORY_LOADED`、`AppEvents.UI_READY`、`AppEvents.HISTORY_CHANGED` |
| 12778–12784 | `requestSync()` | 忙时置 `pendingSync = true`（**合并抖动**），否则 `syncAllComponents()` |
| 12785–12790 | `schedulePendingSync()` | 有 pending → 清标记 + `requestAnimationFrame` 异步补跑 |
| 12791–12793 | `normalizeId(id)` | 委托 `IdNormalizer.normalize(id)` |
| 12794–12811 | `async toggleWatched(id, isManual = true)` | `isCurrentlyWatched = HistoryService.has(normalizedId, "watched")` → `targetStatus = isCurrentlyWatched ? "none" : "watched"`；已看则 `HistoryService.remove`，否则 `HistoryService.add(normalizedId, "watched")`；`ViewStore.set(normalizedId, "status", targetStatus)`；`CoreEvents.emit(AppEvents.HISTORY_CHANGED, {})`；`GlobalFilterManager.requestRefresh()`；日志带 `Manual:` |
| 12812–12824 | `async setWatched(id)` | 已看则直接 return（幂等）；否则 add + 置 `"watched"` + 同样事件链 |
| 12825–12834 | `async markBatchWatched(ids)` | `log$i.info("Batch marking ${ids.length} items as watched")`；**串行 `for…of await`**（逐条 `HistoryService.add` + `ViewStore.set`），末尾统一 emit + refresh |
| 12835–12847 | `syncAllComponents()` | `isSyncing = true`；遍历 `ComponentRegistry.getAllRegisteredIds()`，`HistoryService.getStatus(id)` 有值则 `ViewStore.set(id, "status", status)`；`isSyncing = false`；`schedulePendingSync()` |
| 12848–12851 | `syncElement(el, id, classes)` | `el.classList.toggle(classes.isViewed, HistoryService.has(id, "watched"))` |

**状态字面量**：`"watched"`、`"none"`、`"downloaded"`（后者见 15082，区间外）。
**CSS 类名**：`is-viewed`（经 `classes.isViewed`）。

---

## 10. `UIUtils`（12855–12896）

| 行号 | 成员 | 说明 |
|---|---|---|
| 12856 | `h` | 直接复用全局 `h` 虚拟元素工厂 |
| 12857–12859 | `icon(svgContent, className = "")` | `h("span", {className: `fc2-icon ${className}`.trim(), innerHTML: svgContent})` |
| 12860–12880 | `copyButtonBehavior(btn, textToCopy, i18nCopied)` | `btn.dataset.copied === "true"` 时**防连点直接 return**；`Utils.copyToClipboard(textToCopy)`；置 `data-copied="true"`；若存在 `.tooltip` → 暂存 `originalTip`、显示 `i18nCopied`、**`Config.COPIED_BADGE_DURATION` = 1500 ms** 后还原并把 `data-copied` 设回 `"false"`；无 tooltip 时改 `btn.textContent` |
| 12881–12895 | `toggleLoading(cont, show, btnCreator)` | `cont?.isConnected` 守卫；`show` → 无 `.is-loading` 则 `btnCreator(IconSpinner, t("labelLoading"))` + 加 `Config.CLASSES.btnLoading`（`is-loading`）并 append，容器加 `fc2-skeleton`；`hide` → 移除 spinner、去 `fc2-skeleton` |

**i18n 键**：`labelLoading`。**CSS 类名**：`fc2-icon`、`is-loading`、`fc2-skeleton`。**DOM 属性**：`data-copied`。

---

## 11. `isNavigableHref` 与 `Button$1` 工厂（12898–12939）

### 11.1 `const isNavigableHref = (href) => { return false }`（12898–12902）

函数体被硬编码为 `return false`（源码保留 `{ return false; }` 结构，疑为构建期裁剪/开关）。**后果**：`Button$1` 永远渲染 `<button>` 而非 `<a>`，且点击时必然 `e.preventDefault()`。产品文档应表述为「所有资源按钮均为按钮语义，绝不触发原生跳转」。

### 11.2 `const Button$1 = (iconSvg, tip, href, onClick, className = "", options = {})`（12903–12939）

- **子节点顺序**：`[icon?]` → `span.button-text`（**除非** `options.iconOnly && options.size === "micro"`）→ `span.tooltip`
- **类名拼接**（12916–12924）：`[classes.resourceBtn, "fc2-enh-btn", options.variant, options.size, options.iconOnly ? "icon-only" : "", className, options.className].filter(Boolean).join(" ").trim()`
  - 即固定含 `resource-btn fc2-enh-btn`
- **属性**：`aria-label = options.ariaLabel || buttonTitle`；`data-title = options.dataTitle || buttonTitle`；`buttonTitle = options.title || tip`
- **onclick**（12930–12935）：无 `onClick` 直接 return；`if (!isNavigableHref()) e.preventDefault()`；**始终** `e.stopPropagation()`；再调 `onClick(e)`
- **元素类型**：`isNavigableHref()` ? `<a href target="_blank">` : `<button type={options.type || "button"}>`
- `options.size` 取值见调用方：`"micro"`。

**CSS 类名**：`resource-btn`、`fc2-enh-btn`、`button-text`、`tooltip`、`icon-only`、`fc2-icon`。

---

## 12. 磁力按钮工具函数与 `MagnetButton`（12941–12964）

| 行号 | 成员 | 说明 |
|---|---|---|
| 12941 | `getMagnetButtonSelector()` | 返回 `` `.${Config.CLASSES.resourceBtn}.${Config.CLASSES.btnMagnet}` `` = **`.resource-btn.magnet`** |
| 12942 | `hasMagnetButton(root)` | `!!root?.querySelector(selector)` |
| 12943 | `findMagnetButton(root)` | 同上但返回元素或 `null` |
| 12945–12964 | `const MagnetButton = (cont, url)` | `cont && !hasMagnetButton(cont)` 才创建；按钮 = `Button$1(IconMagnet, t("tooltipCopyMagnet"), undefined, () => UIUtils.copyButtonBehavior(btn, url, t("tooltipCopied")), Config.CLASSES.btnMagnet, {ariaLabel: t("tooltipCopyMagnet"), title: t("tooltipCopyMagnet")})`；append 后 `card = cont.closest(".card-rebuilt")`，有则 `GlobalFilterManager.applyCardVisibility(card, true)`（**磁力到位后立刻重算可见性，绕过 no-magnet 隐藏**） |

**i18n 键**：`tooltipCopyMagnet`、`tooltipCopied`。**CSS 类名**：`magnet`、`card-rebuilt`。

---

## 13. 观看状态开关（StatusToggle，12966–13048）

| 行号 | 成员 | 说明 |
|---|---|---|
| 12966–12969 | `getInitialToggleState(id, type)` | `HistoryService.getStatus(id) === type` |
| 12970–12978 | `getToggleVisualConfig()` | `{activeClass:"is-viewed", className:"btn-toggle-view", iconClass:"icon-viewed", iconOff:IconEyeSlash, iconOn:IconEye, tooltipOff:t("tooltipMarkAsViewed"), tooltipOn:t("tooltipMarkAsUnviewed")}` |
| 12979–12986 | `decorateToggleIcons(button, config, type)` | 取首个 `.fc2-icon` 加 `icon-viewed`；随后 `firstIcon.after(UIUtils.icon(config.iconOff, "icon-unviewed"))`（源码为 `` `icon-un${"viewed"}` `` 拼接） |
| 12987–12990 | `runToggleAnimation(button)` | 加 `fc2-animate-pop`，**`TIMING.UI_TRANSITION_NORMAL` = 300 ms** 后移除 |
| 12991–12994 | `syncToggleAccessibility(button, label)` | 同步 `aria-label` 与 `data-title` |
| 12995–13012 | `applyToggleState(button, isActive, config, _type)` | `currentTip = isActive ? tooltipOn : tooltipOff`；`classList.toggle(activeClass, isActive)`；激活时跑动画；更新 `.tooltip` 与 `.button-text` 文案；`aria-pressed = String(isActive)`；同步无障碍属性 |
| 13013–13015 | `handleToggleClick(_button, id, _type, _activeClass)` | `await GlobalHistoryManager.toggleWatched(id, true)` |
| 13016 | `isTargetUpdate(_type, key)` | `key === "status"` |
| 13017–13048 | `StatusToggle(id, type)` | 建按钮（`config.iconOn` 图标 + `currentLabel`，class `btn-toggle-view` 可叠加 `is-viewed`）→ `aria-pressed` → `decorateToggleIcons` → 构造组件 `{id, element: button, update(raw)}`：`isTargetUpdate` 过滤，`isNextActive = data?.value === type`，`applyToggleState` → `ComponentRegistry.register(component)` → 返回 component |

**i18n 键**：`tooltipMarkAsViewed`、`tooltipMarkAsUnviewed`。
**CSS 类名**：`btn-toggle-view`、`is-viewed`、`icon-viewed`、`icon-unviewed`、`fc2-animate-pop`。
**ARIA**：`aria-pressed`、`aria-label`、`data-title`。

---

## 14. `PORTAL_CATALOG`（13050–13129）— 13 个外链门户

数组元素结构：`{ id, name, urlTemplate, shouldShow({id, type, hostname}) }`。URL 中的 `{id}` 为占位符。

| # | 行号 | id | name | urlTemplate（实际值） | shouldShow 条件 |
|---|---|---|---|---|---|
| 1 | 13051–13056 | `dmm` | DMM | `https://www.dmm.co.jp/search/=/searchstr={id}` | `!hostname.includes("dmm.co.jp")` |
| 2 | 13057–13062 | `fc2` | FC2 | `https://adult.contents.fc2.com/article/{id}/?tag=TXpZM05EY3lORFk9` | `type === "fc2" && !hostname.includes("fc2.com")` |
| 3 | 13063–13068 | `supjav` | Supjav | `https://supjav.com/zh/?s={id}` | `!hostname.includes("supjav")` |
| 4 | 13069–13074 | `missav` | MissAV | **`""`（空串！）** | `!hostname.includes("missav")` |
| 5 | 13075–13080 | `tktube` | TKTube | `https://tktube.com/zh/search/{id}/` | `!hostname.includes("tktube")` |
| 6 | 13081–13086 | `javdb` | JavDB | `https://javdb.com/search?q={id}&f=all` | `!hostname.includes("javdb")` |
| 7 | 13087–13092 | `javbus` | JavBus | `https://www.javbus.com/{id}` | `!hostname.includes("javbus")` |
| 8 | 13093–13098 | `javlibrary` | JavLibrary | `https://www.javlibrary.com/cn/vl_searchbyid.php?keyword={id}` | `!hostname.includes("javlibrary")` |
| 9 | 13099–13104 | `fc2ppvdb` | FC2PPVDB | `https://fc2ppvdb.com/articles/{id}` | `type === "fc2" && !hostname.includes("fc2ppvdb")` |
| 10 | 13105–13110 | `fd2ppv` | FD2PPV | `https://fd2ppv.cc/articles/{id}` | `type === "fc2" && !hostname.includes("fd2ppv")` |
| 11 | 13111–13116 | `fc2db` | FC2DB | `https://fc2db.net/work/{id}/` | `type === "fc2" && !hostname.includes("fc2db")` |
| 12 | 13117–13122 | `fc2cmadb` | FC2CMADB | `https://fc2cmadb.com/articles/{id}` | `type === "fc2" && !hostname.includes("fc2cmadb")` |
| 13 | 13123–13128 | `sukebei` | Sukebei | `https://sukebei.nyaa.si/?f=0&c=0_0&q={id}` | **`() => true`**（无条件显示） |

> 设计要点：`shouldShow` 用「当前主机名不含该站域名」实现**自我排除**——已在目标站就不重复给出入口。

### 14.1 `resolvePortalUrlTemplate(portal, type)`（13130–13135）

仅 `missav` 特殊：`type === "fc2"` → `EXTERNAL_URLS.MISSAV_FC2 = "https://missav.ws/cn/fc2-ppv-{id}"`；否则 `EXTERNAL_URLS.MISSAV = "https://missav.ws/cn/{id}"`。其余原样返回（因此 `missav` 的 `""` 不会被直接用）。

### 14.2 `createAvailablePortals({portals, enabledPortals, hostname, id, type})`（13136–13168）

1. `portals.filter(p => enabledPortals.includes(p.id) && p.shouldShow({id, type, hostname}))`
2. `map` 成 `{id, name, url}`，`url` 通过 `template.replace("{id}", () => ...)`（**用函数形式避免 `$` 特殊替换符**）得到，`{id}` 填充规则：
   - **sukebei**：`MediaUtils.parseDateIdParts(id)`；成功则 `sep = dateParts.brand === "CARIBBEANCOM" ? "-" : "_"`，返回 `${date}${sep}${serial}-${short}`
   - **missav**：先 `id.toLowerCase()`；`1pondo-`/`1pon-` 前缀 → `pondo-`；`10musume-`/`10mu-` 前缀 → `musume-`；若命中 `/^(pondo|pacopacomama|musume|caribbeancom)-/` 则把尾部 `/-(\d{2,4})$/` 替换为 `_$1`
   - 其他：返回 `id`
3. `getAllPortals(portals)` → `[{id, name}]`（13169–13171）
4. `getAllPortalSites(portals)` → `Array.from(new Set(ids))`（13172–13174）

**正则**：`/^(1pondo-|1pon-)/`、`/^(10musume-|10mu-)/`、`/^(pondo|pacopacomama|musume|caribbeancom)-/`、`/-(\d{2,4})$/`。

---

## 15. `PortalServiceImplementation` / `PortalService`（13176–13255）

**常量**：
- `DEFAULT_PORTAL_CACHE_MAX_SIZE = 300`（13176）
- `DEFAULT_PORTAL_CACHE_TTL_MS = 10 * 60 * 1e3` = **600000 ms（10 分钟）**（13177）

**容器注册**：`AppContainer.register("portal-service", …)`（13255）。

| 行号 | 成员 | 说明 |
|---|---|---|
| 13179–13183 | 字段 | `cache = new Map()`、`portals`、`cacheMaxSize`、`cacheTtlMs`、`detachEnabledPortalsListener = null` |
| 13184–13188 | `constructor(portals = PORTAL_CATALOG, options = {})` | 可注入目录与 `{cacheMaxSize, cacheTtlMs}`（`??` 回退默认） |
| 13189–13192 | `async onInit()` | 先 `onCleanup()`；`State.on("enabledPortals", () => this.clearCache())` —— **门户开关变更即失效全部缓存** |
| 13193–13197 | `onCleanup()` | 解绑监听、置 null、`clearCache()` |
| 13198–13219 | `getAvailablePortals(data)` | ①`evictExpiredEntries()`；②`hostname = location.hostname`；③`cacheKey = \`${id}-${type}-${hostname}\``；④命中则 **delete + set 重新插入（LRU）** 并返回；⑤未命中 → `createAvailablePortals({portals, enabledPortals: State.proxy.enabledPortals \|\| [], hostname, id, type})` → 写 `{results, timestamp}` → `enforceCacheLimit()` |
| 13220–13222 | `getAllPortals()` | 委托 `getAllPortals(this.portals)` |
| 13223–13225 | `getAllSites()` | 委托 `getAllPortalSites` |
| 13226–13228 | `clearCache()` | `cache.clear()` |
| 13229–13239 | `evictExpiredEntries()` | 空则 return；遍历，`now - entry.timestamp >= cacheTtlMs` 则 delete（**惰性清理，非定时器**） |
| 13240–13253 | `enforceCacheLimit()` | `size <= cacheMaxSize` return；`overflow = size - max`；用 `cache.keys()` 迭代器删前 `overflow` 个（Map 插入序 = 最旧优先） |

**设置项**：`State.proxy.enabledPortals`（数组，白名单）。
**缓存键格式**：`` `${id}-${type}-${hostname}` ``。

---

## 16. `ActionSheet`（13257–13451）— 移动端底部动作面板

**辅助**：`const hasActionSheetUrl = (url) => typeof url === "string" && url.trim().length > 0`（13257）。

### 16.1 静态字段（13259–13263）

`backdrop`、`sheet`、`hideTimer`、`touchStartY`、`touchCurrentY`（均 `static`）。全类静态，无实例。

### 16.2 方法

| 行号 | 方法 | 说明 |
|---|---|---|
| 13264–13269 | `static cancelPendingHide()` | 清 `hideTimer` 并置 null |
| 13270–13300 | `static ensureElements()` | 自愈：`(backdrop && !backdrop.isConnected) \|\| (sheet && !sheet.isConnected)` → 双双置 null 重建；两者都在则 return |
| 13278–13282 | backdrop 创建 | `div.fc2-action-sheet-backdrop`，`role="none"`，`aria-hidden="true"` |
| 13283–13288 | sheet 创建 | `div.fc2-action-sheet`，`role="dialog"`，`aria-modal="true"`，`aria-labelledby="fc2-sheet-title"` |
| 13289–13293 | 挂载与桌面态 | `UIHost.add(backdrop)` + `UIHost.add(sheet)`；`!DeviceService.isMobile()` → `sheet.classList.add("desktop")` |
| 13294–13298 | backdrop.onclick | `preventDefault` + `stopPropagation` + `hide()`（点遮罩关闭） |
| 13301–13314 | `static createCloseButton()` | `button.fc2-action-sheet-close-btn`，`aria-label = t("btnClose")`，文案 **`"×"`**，点击 hide |
| 13315–13361 | `static createOptionItem(opt)` | ①`sourceIcon = typeof opt.icon === "string" ? UIUtils.icon(opt.icon) : opt.icon`，再 `cloneNode(true)`（防多重挂载）；②**有 `opt.onSelect`** → `button.fc2-action-sheet-item`，`onclick`：`preventDefault` + `stopPropagation` → **先 `this.hide()` 再 `window.setTimeout(() => opt.onSelect?.(), 0)`**（关闭动画与业务解耦）；③**有 `opt.url`** → `a.fc2-action-sheet-item` `href` / `target="_blank"` / `rel="noopener noreferrer"`，`onclick = () => this.hide()`（不阻止跳转）；④**否则** → 禁用 `button` + `disabled` + `aria-disabled="true"` |
| 13362–13368 | `static createOptionsGrid(options)` | `div.fc2-action-sheet-grid`，逐个 append |
| 13369–13391 | `static show(title, options)` | `cancelPendingHide` → `ensureElements` → 清 `transform`/`transition` → 触控 Y 归零 → **`sheet.textContent = ""`（全量重建）** → append `div.fc2-action-sheet-handle`（拖动条）→ header（`div.fc2-action-sheet-header` 内含 `div.fc2-action-sheet-title` **id = `fc2-sheet-title`**）→ header 追加关闭按钮 → append grid → `requestAnimationFrame` 给 backdrop 与 sheet 加 `active`（触发过渡）→ **`OverlayStack.push(this)`** |
| 13392–13429 | `static initTouchEvents()` | 见 16.3 |
| 13430–13432 | `static close()` | 别名 → `hide()` |
| 13433–13450 | `static hide()` | 无元素 return；`cancelPendingHide` → `OverlayStack.remove(this)` → 双元素去 `active` → **`hideTimer = setTimeout(..., TIMING.UI_TRANSITION_NORMAL)` = 300 ms** 后 `remove()` 并置 null（延迟释放以播完退出动画） |

### 16.3 触控下拉关闭（13392–13429）

| 事件 | 参数 | 行为 |
|---|---|---|
| `touchstart` | `{passive: true}` | `touch = e.touches[0]`；记录 `touchStartY = touch.clientY`；`sheet.style.transition = "none"`（拖动时禁用过渡） |
| `touchmove` | `{passive: true}` | `touchCurrentY = touch.clientY`；`deltaY = current - start`；**`deltaY > 0`**（仅下拉）→ `sheet.style.transform = translateY(${deltaY}px)`（实时跟手） |
| `touchend` | 无选项 | 恢复 `transition = ""`；`deltaY > UI_CONSTANTS.SWIPE_DISMISS_THRESHOLD`（**100 px**）→ `hide()`；否则 `transform = ""` 回弹；两 Y 归零 |

**CSS 类名**：`fc2-action-sheet-backdrop`、`fc2-action-sheet`、`desktop`、`fc2-action-sheet-close-btn`、`fc2-action-sheet-item`、`fc2-action-sheet-grid`、`fc2-action-sheet-handle`、`fc2-action-sheet-header`、`fc2-action-sheet-title`、`active`。
**DOM id**：`fc2-sheet-title`。
**i18n 键**：`btnClose`。
**魔数**：关闭按钮文案 `"×"`；`setTimeout(..., 0)`；下拉阈值 100 px；退出延迟 300 ms。

---

## 17. Toast 系统（13453–13586）

**日志域**：`log$h = Logger.scope("Toast")`。

### 17.1 常量与工厂

| 行号 | 名称 | 说明 |
|---|---|---|
| 13454 | `MAX_TOASTS = 8` | 同屏上限 |
| 13455–13458 | `resolveToastDisplayOptions(options)` | `duration: options.duration === 0 ? 0 : options.duration \|\| TIMING.TOAST_DEFAULT_DURATION`（**3000 ms**；显式 `0` = 永不自动关闭）；`showClose: options.showClose ?? true` |
| 13459–13470 | `getToastIconSvg(type)` | `success`→`IconCircleCheck`；`error`→`IconCircleXmark`；`warn`→`IconTriangleExclamation`；default→`IconCircleInfo` |
| 13471–13482 | `getToastColor(type)` | `success`→`var(--fc2-success)`；`error`→`var(--fc2-danger)`；`warn`→`var(--fc2-warn)`；default→`var(--fc2-info)` |
| 13483 | `createToastContainer()` | `div.fc2-toast-container` |
| 13484–13490 | `createToastProgress(duration, color)` | `duration > 0` 时 `div.fc2-toast-progress`，`background: color`，`animation: fc2-toast-shrink ${duration}ms linear forwards`；否则 `null` |
| 13491–13529 | `createToastElement(message, type, duration, showClose, options, onDismiss)` | 见 17.2 |

### 17.2 `createToastElement` 结构（13491–13529）

- 根：`div.fc2-toast-item.toast-${type}`，`onclick = options.onClick`
- `dismissToast(event)`：`event.stopPropagation()` + `onDismiss(toast)`
- `options.action` 存在 → `button.fc2-toast-action`（文案 `options.action.label`），点击 `stopPropagation` → `options.action?.onClick()` → `onDismiss(toast)`
- `showClose` → `button.fc2-toast-close`，内含 `UIUtils.icon(IconXmark)`，点击 `dismissToast`
- 顺序 append：`div.fc2-toast-icon`（含图标）→ `span.fc2-toast-content`（message）→ action → close → progress

### 17.3 `class ToastManager`（13530–13583）

| 行号 | 成员 | 说明 |
|---|---|---|
| 13531–13533 | `container` / `toasts = new Set()` / `MAX_TOASTS = MAX_TOASTS` | 实例持有上限常量 |
| 13534–13542 | `init()` | 自愈：容器存在但 `!isConnected` → 置 null 并 `toasts.clear()`；无容器则创建并 `UIHost.add` |
| 13543–13558 | `show(message, type = "info", options = {})` | `init()` → 解析 duration/showClose → `createToastElement` → `log$h.trace("Showing [${type}]: …")` → append + `toasts.add` → `evictOverflowToasts()` → `duration > 0` 时 `setTimeout(() => this.remove(toast), duration)` → **`options.system` 为真时 `BrowserService.notify(message, undefined, undefined, options.onClick)`**（系统级通知镜像）→ 返回 toast |
| 13559–13575 | `remove(toast)` | 不在集合直接 return；先 `toasts.delete`（防重入）；加类 `hiding`；`onEnd = () => toast.remove()`；**`fallbackTimer = setTimeout(onEnd, TIMING.UI_TRANSITION_SLOW)`（500 ms）兜底**；同时监听 `animationend`（`{once:true}`），仅当 **`event.animationName === "fc2-toast-out"`** 才 `clearTimeout(fallbackTimer)` + `onEnd()` |
| 13576–13581 | `evictOverflowToasts()` | `while (toasts.size > MAX_TOASTS)` 取迭代器首个（最旧）`remove()` |
| 13583 | `const Toast = new ToastManager()` | 全局单例 |
| 13584–13586 | 事件桥 | `CoreEvents.on(AppEvents.SHOW_TOAST, payload => Toast.show(payload.message, payload.type))` |

**CSS 类名**：`fc2-toast-container`、`fc2-toast-item`、`toast-${type}`、`fc2-toast-action`、`fc2-toast-close`、`fc2-toast-icon`、`fc2-toast-content`、`fc2-toast-progress`、`hiding`。
**动画名**：`fc2-toast-shrink`（收缩进度条）、`fc2-toast-out`（退出）。
**type 取值**：`"info"`（默认）、`"success"`、`"error"`、`"warn"`。
**options 字段**：`duration`、`showClose`、`onClick`、`action{label,onClick}`、`system`。

---

## 18. 卡片信息片段工厂（13588–13722）

| 行号 | 函数 | 说明 |
|---|---|---|
| 13588–13594 | `buildCardMetaParts(actress, site, tags, hasAvatar = false)` | 组装数组：`actress && !hasAvatar` → push 女优名（有头像时不重复文本）；`site` → `site.toUpperCase()`；`tags` → **`tags.slice(0, 5)`**；末尾 `filter(Boolean)` |
| 13595–13604 | `resolveHealthIndicatorMeta(lastCheck, now = Date.now())` | `isRecent = now - lastCheck < 24 * 60 * 60 * 1e3`（**24 小时阈值，86400000 ms**）；返回 `{isRecent, title, symbol, color, opacity}`：title = `t("tooltipHealthRecent")` 或 `` `${t("tooltipHealthStale")}: ${new Date(lastCheck).toLocaleDateString()}` ``；`symbol` 两分支均为 `"?"`（源码为乱码字形，已退化为 `?`）；color = `var(--fc2-success)` / `var(--fc2-text-dim)`；opacity = `"1"` / `"0.5"` |
| 13605–13661 | `createActressUnit(info)` | `div.actress-unit`：`display:flex; flexDirection:column; alignItems/JustifyContent:center`；`padding: 0 var(--fc2-btn-pad-xs)`；`cursor: info.url ? "pointer" : "default"`；`title: info.name`；`onclick`：有 url 则 `stopPropagation` + `BrowserService.openTab(info.url)`。子元素：`img.actress-avatar-original`（`width/height: var(--fc2-size-avatar)`、`borderRadius: 50%`、`objectFit: cover`、`border: calc(var(--fc2-border-width) * 2) solid rgba(var(--fc2-primary-rgb), var(--fc2-opacity-muted))`、`boxShadow: var(--fc2-shadow-md)`、`backgroundColor: rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle))`、`onerror` 时 `display:none`）；`span.actress-name-original`（`marginTop: var(--fc2-space-sm)`、`fontSize: var(--fc2-text-base)`、`fontWeight: var(--fc2-font-bold)`、`color: var(--fc2-text-bright)`、`textAlign:center`、`textShadow: var(--fc2-text-shadow)`、`maxWidth: calc(var(--fc2-space-2xl) + var(--fc2-space-2xl) + var(--fc2-btn-pad-xs))`、溢出省略号） |
| 13662–13683 | `createActressProfile(data)` | 取 `data.actresses \|\| []`；空且存在 `data.actress \|\| data.actressAvatarUrl` → push `{name: data.actress \|\| "", avatarUrl: data.actressAvatarUrl, url: data.actressUrl}`；仍空 → `null`；否则 `div.actress-profile-badge-original`（`flex`、`flexWrap: wrap`、`alignItems: flex-start`、`justifyContent: center`、`gap: var(--fc2-space-sm)`、`marginBottom: var(--fc2-space-md)`），`...list.map(createActressUnit)` |
| 13684–13703 | `createHealthIndicator(lastCheck)` | `!lastCheck` → `null`；否则 `div.fc2-health-indicator`：`marginLeft: calc(var(--fc2-space-sm) - var(--fc2-space-xxs))`、`fontSize: calc(var(--fc2-text-xs) - var(--fc2-space-xxs))`、`color: meta.color`、`opacity: meta.opacity`、`display: flex`；`title` 与 `aria-label` 均为 `meta.title`；文本 = `meta.symbol` |
| 13704–13722 | `createBadge(id, classes)` | `Button$1("", id, undefined, handler, classes.fc2IdBadge, {ariaLabel: t("tooltipCopyId"), title: t("tooltipCopyId"), dataTitle: id})`；handler：`preventDefault` + `stopPropagation` → `UIUtils.copyButtonBehavior(badge, id, t("tooltipCopied"))` → 加 `pulse-once`，**`TIMING.UI_ANIMATION_BADGE` = 600 ms** 后移除；随后把 `.button-text` 文本设为 `id`（因 `iconSvg` 为空但需显示 ID） |

**CSS 类名**：`actress-unit`、`actress-avatar-original`、`actress-name-original`、`actress-profile-badge-original`、`fc2-health-indicator`、`fc2-id-badge`、`pulse-once`、`button-text`。
**i18n 键**：`tooltipHealthRecent`、`tooltipHealthStale`、`tooltipCopyId`、`tooltipCopied`。
**魔数**：tags 截断 5；健康度新鲜期 24 h；opacity 0.5。

---

## 19. 动作区与卡片视图组装（13724–14021）

### 19.1 主次动作判定

| 行号 | 函数 | 说明 |
|---|---|---|
| 13724–13727 | `isPrimaryAction$1(action)` | 读 `State.proxy.cardPrimaryActions`；是数组则 `includes(action)`；否则默认 **`["id", "viewed", "play", "preview", "magnet", "external"]`**（注意：默认值**含** `play`/`preview`，而 14504/15201 的同名逻辑默认值不含，属历史遗留差异） |
| 13728 | `resolveActionLabel(button)` | 优先级：`data-title` → `aria-label` → `title` → `textContent.trim()` → `t("btnMoreOptions")` |
| 13729–13732 | `resolveActionIcon(button)` | `button.querySelector(".fc2-icon")` 克隆；无则回退 `IconGear` |
| 13733–13738 | `buildMoreActionOptions(links)` | `Array.from(links.children)` → 仅 `HTMLElement` → 仅 `getComputedStyle(el).display !== "none"` → map 成 `{id: \`${button.className \|\| "action"}-${index}\`, name, icon, onSelect: () => button.click()}`（**读取真实可见性，隐藏项不进「更多」**） |

### 19.2 门户按钮 `createPortalButton(data, minimal)`（13739–13762）

- **`minimal` 或 `!State.proxy.enableExternalLinks` → 返回 `null`**（紧凑卡/关闭外链时不出入口）
- 否则 `Button$1(IconLink, t("labelExternalLinks"), …, "btn-external-links", {ariaLabel: t("tooltipOpenExternalLinks"), title: t("tooltipOpenExternalLinks")})`
- 点击：`preventDefault` + `stopPropagation` → `PortalService.getAvailablePortals(data)` →
  - 有结果：`options = portals.map(p => ({...p, icon: PORTAL_ICONS[p.id] || IconLink}))` → `ActionSheet.show(t("labelExternalLinks"), options)`
  - 无结果：`Toast.show(t("alertNoExternalLinks"), "info")`

### 19.3 JavDB 封面自适应

| 行号 | 函数 | 说明 |
|---|---|---|
| 13763–13765 | `isJavdbCard(data)` | `data.site === "javdb"` **或** `data.articleUrl?.includes("://javdb.com/")` **或** `window.location.hostname.includes("javdb")` |
| 13766–13777 | `applyAdaptiveJavdbPreviewRatio(img, data)` | 非 JavDB 直接 return；取 `img.parentElement`；需 `naturalWidth && naturalHeight`；**`naturalWidth / naturalHeight > 1.05`**（横图阈值）→ `container.style.setProperty("--fc2-javdb-cover-ratio", `${naturalWidth} / ${naturalHeight}`)`；否则 `removeProperty`（恢复默认竖版比例） |

### 19.4 缩略图 `createThumbnail(data, classes)`（13778–13803）

- `img`：`alt = data.title || data.id`；`className = `${classes.staticPreview} ${classes.previewElement} ${data.thumbnailClass || ""}`.trim()`；`dataset` 动态含 `preview`（`data.nativePreviewUrl`）与 `webp`（`data.nativeWebpUrl`）
- `onload`：`this.parentElement?.classList.replace("fc2-skeleton", "is-loaded")` → `applyAdaptiveJavdbPreviewRatio` → 自身加 `fc2-reveal-content`（**淡入**）
- 初始图：`data.primaryImageUrl || data.imageUrl || UI_CONSTANTS.PLACEHOLDER_IMAGE`（`"https://placehold.co/400x300?text=No+Image"`）
- 多级兜底：`smartLoadMedia(img, initialSrc, data.imageUrl, data.fallbackImageUrl, ...(data.extraFallbacks || []))`
- 外层：`data.articleUrl ? "a" : "div"`，`className = `${classes.videoPreviewContainer} fc2-skeleton``，有 url 时附 `href` + `target="_blank"`

### 19.5 头部行与播放/图集按钮

| 行号 | 函数 | 说明 |
|---|---|---|
| 13804–13814 | `createHeaderRow(idBadge, healthIndicator, statusToggle)` | `div.card-meta-row` = `div.card-identity-slot`（放 idBadge）+ `div.card-status-slot`（`onclick: e => e.stopPropagation()`，内含 healthIndicator 与 `statusToggle?.element`） |
| 13815–13838 | `createPlayButton(data)` | `Button$1(IconPlay, t("labelPlayPreview"), …, Config.CLASSES.btnPlayFullscreen, {iconOnly: true, size: "micro"})`；点击 `preventDefault` + `stopPropagation` → `card = e.currentTarget.closest(".processed-card")` → 派发 **`CustomEvent("fc2-play-fullscreen", {detail:{card, data}, bubbles:true, composed:true})`**（`composed:true` 允许穿透 shadow DOM） |
| 13839–13862 | `createGalleryButton(data)` | `Button$1(IconImages, t("extraPreviewTitle"), …, "btn-open-gallery", {iconOnly: true, size: "micro"})`；点击派发 **`CustomEvent("fc2-open-gallery", {detail:{card, data}, bubbles:true, composed:true})`** |
| 13863–13898 | `buildActionArea(data, minimal, links)` | `portalEntry = createPortalButton({id, type}, minimal)`；`playEntry`；`galleryEntry = data.type === "fc2" ? createGalleryButton(data) : null`（**图集仅 FC2**）；非主操作时把 `galleryEntry` / `playEntry` 的**克隆**塞进 `links`（`cloneNode(true)` 以便"更多"菜单仍可点原件）；返回 `secondaryActions = div.resource-links-container.card-secondary-actions`，内含 play → gallery → portal → **更多按钮**（`IconGear`、`t("btnMoreOptions")`、class `btn-more-actions`，点击 `buildMoreActionOptions(links)` 非空则 `ActionSheet.show(t("btnMoreOptions"), options)`） |

### 19.6 标题与元信息

| 行号 | 函数 | 说明 |
|---|---|---|
| 13899–13912 | `createCardTitle(data, classes)` | 无 `data.title` → `null`；有 `articleUrl` → `a.classes.customTitle`（`href`、`target="_blank"`、`title`），**`onclick: () => GlobalHistoryManager.toggleWatched(data.id, true)`（点标题即标记已看）**；否则 `span.classes.customTitle` |
| 13913 | `createEnhancedCardMeta(classes, items)` | `items.length === 0` → `null`；否则 `div.classes.cardMeta`，`title = items.join(" · ")`，文本同为 `items.join(" · ")` |

### 19.7 卡片主视图 `createEnhancedCardView({classes, data, onCardClick, minimal, suppressNativeDetailMeta = false})`（13914–13992）

**组装顺序**：

1. `statusToggle = State.proxy.enableHistory ? StatusToggle(data.id, "watched") : null`（13921）
2. `idBadge = createBadge(data.id, classes)`；`healthIndicator = createHealthIndicator(data.lastCheck)`
3. `primaryLinks = div.resource-links-container.card-primary-actions`
4. `links = div.resource-links-container.card-overflow-actions.card-action-stash`，**`hidden: true`**（溢出暂存容器）
5. 非主操作时把 `idBadge` 塞进 `links`（`!isPrimaryAction$1("id")`）；`statusToggle.element` 同理（`!isPrimaryAction$1("viewed")`）
6. `buildActionArea(data, minimal, links)` 解构出 `portalEntry / galleryEntry / playEntry / secondaryActions`
7. `shouldShowMeta = (data.site || "").toLowerCase() !== "fd2ppv"`（**FD2PPV 站不显示 meta 行**，因其自带原生元信息）
8. `meta = shouldShowMeta ? createEnhancedCardMeta(classes, buildCardMetaParts(data.actress, data.site, data.tags, !!data.actressAvatarUrl || !!(data.actresses && data.actresses.length > 0))) : null`
9. **卡片根**（13942–13954）：`div`，class = `` `${classes.processedCard} ${classes.cardRebuilt} ${data.type}-card ${data.customClass || ""} ${minimal ? "is-minimal" : ""}` ``；`dataset`：`id`、`type`、`previewSlug`（缺省 `""`）、`enhSearching: "true"`（表示仍在搜磁力）、`hasMagnet: "false"`、`nativePreviewOnly`（`"true"`/`"false"`）、`nativePreviewUrl`（缺省 `""`）；`onclick: onCardClick`
10. **选择遮罩**（13955–13963）：`div.card-selection-overlay` 内含 `input[type=checkbox].card-selection-checkbox`（`onclick: e => e.stopPropagation()`，防止勾选触发卡片点击）
11. **信息区**（13964–13974）：`div.classes.infoArea`，依次：`createHeaderRow(idBadge, healthIndicator, statusToggle)` → `suppressNativeDetailMeta ? null : createActressProfile(data)` → `suppressNativeDetailMeta ? null : createCardTitle(data, classes)` → `data.preservedIconsHTML ? div.classes.preservedIconsContainer（innerHTML）: null` → `meta` → `div.classes.cardActionRow`（内含 `secondaryActions`）→ `links`
12. 挂载：`card.appendChild(createThumbnail(...))` → `infoArea` → `selectionOverlay`
13. 返回 `{card, links, primaryLinks, secondaryLinks: secondaryActions, meta, idBadge, healthIndicator, statusToggle, portalEntry, galleryEntry, playEntry, selectionOverlay}`

### 19.8 `redistributeCardActions(primaryLinks, links, secondaryLinks, controls, isPrimaryActionFn)`（13993–14021）

**职责**：按当前 `cardPrimaryActions` 配置把各按钮分配到「主操作条 / 溢出暂存 / 次操作条」。

1. `moreBtn = secondaryLinks.querySelector(".btn-more-actions")`
2. `moveToTarget(btn, isPrimary, container)`：主操作 → `container.appendChild(btn)`；否则 → `links.appendChild(btn)`
3. `!isPrimaryActionFn("id") && !links.contains(controls.idBadge)` → `links.appendChild`
4. `controls.statusToggle?.element && !isPrimaryActionFn("viewed")` 且不在 links 中 → append
5. `playBtn`：优先 `controls.playEntry`，否则依次在 `primaryLinks` / `links` / `secondaryLinks` 里找 `` `.${Config.CLASSES.btnPlayFullscreen}` ``（= `.btn-play-fullscreen`）；`moveToTarget(playBtn, isPrimaryActionFn("play"), secondaryLinks)`
6. `galleryBtn`：同理找 `.btn-open-gallery`；按 `isPrimaryActionFn("preview")` 分配
7. `portalBtn`：同理找 `.btn-external-links`；按 `isPrimaryActionFn("external")` 分配
8. `moreBtn instanceof HTMLElement` → 无条件 `secondaryLinks.appendChild(moreBtn)`（永远排最后）
9. `magnetBtn = findMagnetButton(primaryLinks) || findMagnetButton(links) || findMagnetButton(secondaryLinks)`；按 `isPrimaryActionFn("magnet")` 分配
10. **「更多」按钮可见性**：`hasOverflow = Array.from(links.children).some(child => child.style.display !== "none")` → 有溢出的才 `display = ""`，否则 `display = "none"`

> 设计含义：`card-primary-actions` 容器本身在详情页/桌面布局中可见，`links` 是 `hidden` 的暂存区；`secondaryLinks` 是常驻的次操作条。用户把某项设为「主操作」= 它留在次操作条显眼位置；未选中 = 沉入 hidden 暂存，仅通过「更多」ActionSheet 访问。

**CSS 类名**：`resource-links-container`、`card-primary-actions`、`card-secondary-actions`、`card-overflow-actions`、`card-action-stash`、`card-meta-row`、`card-identity-slot`、`card-status-slot`、`card-selection-overlay`、`card-selection-checkbox`、`card-action-row`、`preserved-icons-container`、`is-loaded`、`is-minimal`、`is-detail`（13915 附近由 detail 挂载补）、`${type}-card`、`btn-play-fullscreen`、`btn-open-gallery`、`btn-external-links`、`btn-more-actions`、`fc2-skeleton`、`fc2-reveal-content`。
**DOM 事件名**：`fc2-play-fullscreen`、`fc2-open-gallery`。
**i18n 键**：`labelExternalLinks`、`tooltipOpenExternalLinks`、`alertNoExternalLinks`、`extraPreviewTitle`、`labelPlayPreview`、`btnMoreOptions`。

---

## 20. 图集查看器：常量、样式与手势判定（14023–14058）

> 本段的 `create*` 元素构建函数位于 **14060 之后（区间外）**；键盘/触控绑定在 **14316–14384（区间外）**。此处记录的是判定核心。

### 20.1 常量（14023–14025）

| 常量 | 值 | 用途 |
|---|---|---|
| `DOUBLE_TAP_DELTA` | **10**（px） | 双击判定的位移容差 |
| `SWIPE_NAV_THRESHOLD` | **50**（px） | 左右滑动翻页阈值 |
| `GALLERY_SLIDESHOW_INTERVAL` | **3e3 = 3000 ms** | 幻灯片自动切换间隔 |

### 20.2 工具函数

| 行号 | 签名 | 行为 |
|---|---|---|
| 14026 | `isGalleryImage(preview)` | `preview?.type === "image"` |
| 14027–14032 | `getGalleryWrappedIndex(currentIndex, length, delta)` | `length <= 0` → 0；否则 `(currentIndex + delta + length) % length`（**循环首尾相接**） |
| 14033 | `buildGallerySearchUrl(src)` | `EXTERNAL_URLS.GOOGLE_LENS.replace("{url}", encodeURIComponent(src))` → `https://lens.google.com/uploadbyurl?url={编码后的图片地址}` |
| 14034 | `getGalleryStageStyle(isZoomed)` | 缩放态：`"overflow: auto; align-items: flex-start; justify-content: flex-start;"`（可滚动平移）；否则 `""` |
| 14035 | `getGalleryImageStyle(isZoomed)` | 缩放态：`"cursor: zoom-out; max-width: none; max-height: none; width: auto; height: auto; margin: auto; transform: scale(1);"`（**原始尺寸**）；否则 `"cursor: zoom-in; width: 100%; height: 100%; object-fit: contain;"`（适应容器） |

### 20.3 `resolveGalleryTouchAction({diffX, diffY, isZoomed, item, lastTapTime, now})`（14036–14058）

判定优先级（自上而下，命中即返回字符串）：

1. **`"toggleZoom"`** — 条件：`Boolean(item) && isGalleryImage(item) && now - lastTapTime < TIMING.UI_TRANSITION_NORMAL`（**300 ms 双击窗口**）`&& Math.abs(diffX) < DOUBLE_TAP_DELTA`（10）`&& Math.abs(diffY) < DOUBLE_TAP_DELTA`（10）
2. **`"none"`** — `isZoomed` 为真时**屏蔽一切滑动**（缩放态下留给浏览器滚动/平移）
3. **`"dismiss"`** — `diffY > UI_CONSTANTS.SWIPE_DISMISS_THRESHOLD`（**100**）`&& Math.abs(diffX) < SWIPE_NAV_THRESHOLD`（50）（**向下大幅滑动关闭查看器**）
4. **`"prev"` / `"next"`** — `Math.abs(diffX) > 50 && Math.abs(diffY) < 50` → `diffX > 0 ? "prev" : "next"`（**右滑上一张，左滑下一张**）
5. 兜底 **`"none"`**

**调用方**（区间外，14346–14377）：`onTouchEnd` 里用 `state.touchStartX/Y`（`touch.screenX/screenY`）算 `diffX/diffY`，`now = Date.now()`，调用后**无条件** `state.lastTapTime = now`（因此双击窗口是「上次 touchend 到本次」）。`touchstart` 为 `{passive:true}`，`touchend` 为 `{passive:false}`（`toggleZoom` 分支需要 `preventDefault`）。

### 20.4 相关字段（区间外预览，便于成文）

`createViewerState(startIndex)` → `{index, isZoomed, isTransitioning, slideshowInterval: null, lastTapTime: 0, touchStartX: 0, touchStartY: 0}`（14232–14240）。
`renderGalleryView` 用 `state.isTransitioning` 做 300 ms 节流（14290–14315）。
键盘（14316–14336）：`a` / `ArrowLeft` → 上一张（并 `isZoomed = false`）；`d` / `ArrowRight` → 下一张；`Escape` → 关闭；均 `stopPropagation`，监听挂 `window`。
索引跳转均走 `getGalleryWrappedIndex`，翻页时强制 `isZoomed = false`。

**CSS 类名（区间外引用但需登记）**：`enh-viewer-counter`、`enh-viewer-thumbs`、`enh-thumb-item`、`active`、`enh-viewer-nav`、`prev`、`next`、`enh-viewer-backdrop`、`enh-viewer-close`、`enh-viewer-action`、`pb-play`、`pb-search`、`enh-viewer-actions`、`enh-viewer-stage`、`slide-init/slide-prev/slide-next`。

---

## 21. 本区间登记汇总

### 21.1 全部函数 / 类 / 常量（按出现序）

- 尾接：`MagnetServiceImplementation`（尾部方法，12001–12006）、`MagnetService`（12007）
- 单例对象：`SmartTooltips`（12009）、`GlobalClick`（12146）、`UIUtils`（12855）、`UIToolbar`（14773，区间外）
- 图标常量 34 个（12175–12208）：`IconArrowUp`、`IconGear`、`IconBan`、`IconMagnet`、`IconEyeSlash`、`IconRotate`、`IconPlus`、`IconImages`、`IconSpinner`、`IconCircleCheck`、`IconCircleXmark`、`IconTriangleExclamation`、`IconCircleInfo`、`IconXmark`、`IconSliders`、`IconDatabase`、`IconFilter`、`IconPalette`、`IconClockRotateLeft`、`IconFileExport`、`IconFileImport`、`IconChevronLeft`、`IconChevronRight`、`IconEye`、`IconLink`、`IconBolt`、`IconPlayCircle`、`IconPlay`、`IconPause`、`IconVial`、`IconImageSearch`、`IconListUl`、`IconServer`、`IconMagnifyingGlass`
- `PORTAL_ICONS`（12209）
- `Logger.scope` 实例：`log$k` = PreviewService（12225）、`log$j` = Registry（12656）、`log$i` = HistoryManager（12769）、`log$h` = Toast（13453）
- `isGMResponseBlobPayload`（12226）
- 类：`PreviewServiceImplementation`（12227）、`PreviewLogic`（12366）、`Registry`（12658）、`HistoryManager`（12770）、`PortalServiceImplementation`（13178）、`ActionSheet`（13258）、`ToastManager`（13530）
- 实例常量：`PreviewService`（12364）、`ComponentRegistry`（12767）、`GlobalHistoryManager`（12853）、`PortalService`（13255）、`Toast`（13583）、`COMP_SYM`（12657）
- 工厂/工具：`isNavigableHref`（12898）、`Button$1`（12903）、`getMagnetButtonSelector`（12941）、`hasMagnetButton`（12942）、`findMagnetButton`（12943）、`MagnetButton`（12945）、`getInitialToggleState`（12966）、`getToggleVisualConfig`（12970）、`decorateToggleIcons`（12979）、`runToggleAnimation`（12987）、`syncToggleAccessibility`（12991）、`applyToggleState`（12995）、`handleToggleClick`（13013）、`isTargetUpdate`（13016）、`StatusToggle`（13017）
- 门户：`PORTAL_CATALOG`（13050）、`resolvePortalUrlTemplate`（13130）、`createAvailablePortals`（13136）、`getAllPortals`（13169）、`getAllPortalSites`（13172）、`DEFAULT_PORTAL_CACHE_MAX_SIZE`（13176）、`DEFAULT_PORTAL_CACHE_TTL_MS`（13177）
- ActionSheet：`hasActionSheetUrl`（13257）
- Toast：`MAX_TOASTS`（13454）、`resolveToastDisplayOptions`（13455）、`getToastIconSvg`（13459）、`getToastColor`（13471）、`createToastContainer`（13483）、`createToastProgress`（13484）、`createToastElement`（13491）
- 卡片：`buildCardMetaParts`（13588）、`resolveHealthIndicatorMeta`（13595）、`createActressUnit`（13605）、`createActressProfile`（13662）、`createHealthIndicator`（13684）、`createBadge`（13704）、`isPrimaryAction$1`（13724）、`resolveActionLabel`（13728）、`resolveActionIcon`（13729）、`buildMoreActionOptions`（13733）、`createPortalButton`（13739）、`isJavdbCard`（13763）、`applyAdaptiveJavdbPreviewRatio`（13766）、`createThumbnail`（13778）、`createHeaderRow`（13804）、`createPlayButton`（13815）、`createGalleryButton`（13839）、`buildActionArea`（13863）、`createCardTitle`（13899）、`createEnhancedCardMeta`（13913）、`createEnhancedCardView`（13914）、`redistributeCardActions`（13993）
- 图集：`DOUBLE_TAP_DELTA`（14023）、`SWIPE_NAV_THRESHOLD`（14024）、`GALLERY_SLIDESHOW_INTERVAL`（14025）、`isGalleryImage`（14026）、`getGalleryWrappedIndex`（14027）、`buildGallerySearchUrl`（14033）、`getGalleryStageStyle`（14034）、`getGalleryImageStyle`（14035）、`resolveGalleryTouchAction`（14036）

### 21.2 全部 CSS 类名

`smart-tooltip`；`enh-dropdown` / `enh-dropdown.active` / `has-active-dropdown`；`fc2-icon`；`fc2-preview-active` / `fc2-reveal-content` / `preview-loading` / `preview-spinner` / `preview-progress` / `preview-error` / `preview-element` / `static-preview` / `video-preview-container` / `hidden`；`processed-card` / `card-rebuilt` / `fc2-skeleton` / `is-loaded` / `is-minimal` / `${type}-card`；`resource-btn` / `fc2-enh-btn` / `button-text` / `tooltip` / `icon-only` / `is-loading`；`btn-toggle-view` / `is-viewed` / `icon-viewed` / `icon-unviewed` / `fc2-animate-pop`；`btn-more-actions`；`btn-play-fullscreen`；`btn-open-gallery`；`btn-external-links`；`magnet`；`fc2-id-badge` / `pulse-once`；`card-meta-row` / `card-identity-slot` / `card-status-slot`；`card-selection-overlay` / `card-selection-checkbox`；`card-action-row` / `card-primary-actions` / `card-secondary-actions` / `card-overflow-actions` / `card-action-stash`；`resource-links-container`；`info-area`；`custom-card-title`；`card-meta`；`preserved-icons-container`；`actress-unit` / `actress-avatar-original` / `actress-name-original` / `actress-profile-badge-original`；`fc2-health-indicator`；`fc2-action-sheet-backdrop` / `fc2-action-sheet` / `desktop` / `active` / `fc2-action-sheet-close-btn` / `fc2-action-sheet-item` / `fc2-action-sheet-grid` / `fc2-action-sheet-handle` / `fc2-action-sheet-header` / `fc2-action-sheet-title`；`fc2-toast-container` / `fc2-toast-item` / `toast-${type}` / `fc2-toast-icon` / `fc2-toast-content` / `fc2-toast-action` / `fc2-toast-close` / `fc2-toast-progress` / `hiding`。

### 21.3 全部 DOM 选择器 / 属性 / id

- 选择器：`[data-tooltip], [data-title]`、`.tooltip`、`.enh-dropdown`、`.enh-dropdown.active`、`.processed-card`、`.card-rebuilt`、`[data-fc2-comp]`、`img.static-preview`、`.video-preview-container`、`.preview-progress`、`.preview-loading`、`.preview-error`、`.fc2-icon`、`.button-text`、`.actress-unit`（作为元素类）、`.card-meta-row`、`.card-primary-actions`、`.card-secondary-actions`、`.card-overflow-actions`、`.btn-more-actions`、`.btn-play-fullscreen`、`.btn-open-gallery`、`.btn-external-links`、`.resource-btn.magnet`、`.enh-thumb-item.active`（区间外使用）
- data 属性：`data-tooltip`、`data-title`、`data-fc2-comp`、`data-copied`、`data-id`、`data-type`、`data-preview-slug`、`data-enh-searching`、`data-has-magnet`、`data-native-preview-only`、`data-native-preview-url`、`data-preview`、`data-webp`、`data-idx`、`data-layout`
- DOM id：`fc2-sheet-title`
- ARIA：`aria-label`、`aria-pressed`、`aria-hidden`、`aria-modal`、`aria-disabled`、`role`（`none` / `dialog`）

### 21.4 GM / 事件 / 容器键

- `AppContainer.register`：`magnet-service`（12007）、`preview-service`（12364）、`portal-service`（13255）
- `AppEvents` 监听：`SITE_RESET`、`VIEW_STATE_CHANGED`、`HISTORY_LOADED`、`UI_READY`、`HISTORY_CHANGED`、`SHOW_TOAST`
- `CoreEvents.emit`：`HISTORY_CHANGED`、`SHOW_TOAST`、`SELECTION_CHANGED`（区间外）
- 自定义 DOM 事件：`fc2-play-fullscreen`、`fc2-open-gallery`
- CSS 动画名：`fc2-spin`、`fc2-toast-shrink`、`fc2-toast-out`、`fc2-animate-pop`
- `State.on` / 设置项：`enabledPortals`、`previewMode`、`cardPrimaryActions`、`enableExternalLinks`、`enableHistory`、`loadExtraPreviews`
- GM 存储键：**本区间未直接读写任何 `STORAGE_KEYS` / `GM_getValue`**（首次出现在 15609 之后，区间外）

### 21.5 全部魔法数字 / 默认值 / 阈值 / 时长

| 值 | 出处行 | 含义 |
|---|---|---|
| 100000（`1e5`） | 12068 | tooltip `z-index`（`UI_CONSTANTS.Z_INDEX_TOOLTIP`） |
| 8 | 12089–12099 | tooltip 与锚点/视口边缘偏移 px |
| 200 | 12123–12126 | tooltip 淡出后移除延时 ms |
| 5 | 12229 | `CACHE.PREVIEW_MAX_SIZE` 预览元素缓存条数 |
| 200 | 12249–12250 | `TIMING.POLITE_DELAY_MS` 预览请求最小间隔 ms |
| 60000（`6e4`） | 12255 | `TIMING.RATE_LIMIT_BACKOFF_MS` 撞 403 后冷却 ms |
| 5000（`5e3`） | 12281 | 预览存在性 HEAD 超时 ms |
| 20000（`2e4`） | 12321 | 预览下载超时（`Config.TIMEOUTS.API`）ms |
| 3000（`3e3`） | 12630 | `TIMING.PREVIEW_ERROR_DELAY` 错误提示驻留 ms |
| 300 | 12989、13314/13449、14044 | `TIMING.UI_TRANSITION_NORMAL` 动画/双击窗口/面板退出 ms |
| 1500 | 12871/12878 | `Config.COPIED_BADGE_DURATION` 「已复制」回显 ms |
| 600 | 13714 | `TIMING.UI_ANIMATION_BADGE` badge 脉冲 ms |
| 500 | 13564 | `TIMING.UI_TRANSITION_SLOW` toast 移除兜底 ms |
| 3000（`3e3`） | 13456 | `TIMING.TOAST_DEFAULT_DURATION` toast 默认时长 ms |
| 8 | 13454 | `MAX_TOASTS` 同屏 toast 上限 |
| 100 | 13421、14051 | `UI_CONSTANTS.SWIPE_DISMISS_THRESHOLD` 下滑关闭面板/查看器 px |
| 300 | 13176 | `DEFAULT_PORTAL_CACHE_MAX_SIZE` 门户缓存条目上限 |
| 600000（`10*60*1e3`） | 13177 | `DEFAULT_PORTAL_CACHE_TTL_MS` 门户缓存 TTL（10 min） |
| 24*60*60*1e3（86400000） | 13596 | 健康检查「新鲜」阈值 24 h |
| 5 | 13592 | meta 行 tags 最多 5 个 |
| 0.5 | 13602 | 健康度陈旧时 opacity |
| 1.05 | 13772 | JavDB 横图宽高比阈值 |
| 10 | 14023 | `DOUBLE_TAP_DELTA` px |
| 50 | 14024 | `SWIPE_NAV_THRESHOLD` px |
| 3000（`3e3`） | 14025 | `GALLERY_SLIDESHOW_INTERVAL` 幻灯片间隔 ms |
| 0（`setTimeout(..., 0)`） | 13328 | ActionSheet 选项回调延迟一帧 |

### 21.6 i18n 键清单

`labelLoading`、`alertPreviewLoadFailed`、`tooltipCopyMagnet`、`tooltipCopied`、`tooltipMarkAsViewed`、`tooltipMarkAsUnviewed`、`tooltipHealthRecent`、`tooltipHealthStale`、`tooltipCopyId`、`labelExternalLinks`、`tooltipOpenExternalLinks`、`alertNoExternalLinks`、`extraPreviewTitle`、`labelPlayPreview`、`btnMoreOptions`、`btnClose`、`alertNoVideoPreview`、`alertNoPreview`（后两条在区间尾部事件处理中引用，14555/14575 具体实现区间外）。

### 21.7 无网络请求

本区间**不发起任何新接口 URL**（除已登记的 `https://fourhoi.com/...preview.mp4` HEAD/GET 与门户外链跳转模板）。所有门户 URL 均为**浏览器新标签跳转**，非 XHR。

---

## 22. 待核 / 异常观察

1. **`isNavigableHref` 恒 false**（12898–12902）：源码保留了 `href` 形参却永不使用，`Button$1` 的 `<a>` 分支为死代码。若产品文档需描述「外链按钮是新标签打开」，实际由 `ActionSheet` 里的 `<a target="_blank" rel="noopener noreferrer">` 承担（13335–13348）。
2. **`cardPrimaryActions` 默认值三处不一致**：13726 为 `["id","viewed","play","preview","magnet","external"]`，14506 与 15201 为 `["id","viewed","magnet","external"]`（后者缺 play/preview）。同一配置三套默认，属历史叠加，建议在文档中标注「默认以首次渲染路径为准」。
3. **`resolveHealthIndicatorMeta` 的 `symbol` 两个分支都是 `"?"`**（13600–13601）：原本应为 ✓/✗ 类字符，源码中已是替换字符（U+FFFD 系）导致的乱码回退，功能上退化为固定 `?`，仅靠 `color` / `opacity` 区分新旧。
4. **`missav` 的 `urlTemplate` 为空串**（13072）：靠 `resolvePortalUrlTemplate` 在 13130–13135 兜底；若未来新增门户误用空模板，`replace` 不生效将产出空 `href`——但 `createPortalButton` 侧无校验。
5. **`cacheElement` 的 LRU 用 `sort` 全量排序**（12302）：缓存上限仅 5，代价可忽略；`PortalService` 则利用 Map 插入序 O(1) 淘汰，两种策略并存。
6. **`Registry.unregister` 中 `delete component.destroy`**（12739）：卸载后组件失去 `destroy`，`clear()` 二次遍历不会重复销毁，但也意味着**卸载不可逆**。
7. **`SmartTooltips` 与 `GlobalClick` 使用不同监听阶段**：前者 capture（需抢在站点前），后者冒泡（需站点处理完再收尾），这是刻意的不对称。
8. **`PreviewLogic.registerContainer` 在鼠标非 hover 模式下只服务 `nativePreviewOnly`**（12399–12404）：即「静态模式」下脚本自身不下载 fourhoi 预览，避免流量。
