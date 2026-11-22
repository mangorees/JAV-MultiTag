# FC2PPVDB Enhanced Edition — 精读笔记 part8（行 14001–16000）

> 文件：`FC2PPVDB Enhanced Edition.user.js`（19966 行）
> 本区间主题：卡片动作重排收尾 → 图库 Viewer（触屏/键盘/幻灯片）→ BatchSelectionService → EnhancedCard 卡片编排 → ActressButton / UIToolbar / UIBuilder → ReactiveController → CardOrchestrator → CardEnhancementService → 详情页挂载（DetailOrchestrator）→ UIManager → SupabaseClient / SupabaseProvider → MergeEngine（→ WebDAVClient 交界）
> 标记约定：`L14001` 为行号锚点；`⟂外` 表示符号定义在本区间之外，仅在此登记。

---

## 0. 区间外依赖速查（本区间引用，统一定义处在这里）

| 符号 | 定义行 | 值 / 说明 |
|---|---|---|
| `CSS_CLASSES`（= `Config.CLASSES`） | L125–L157 ⟂外 | 见 §10 类名总表 |
| `UI_CONSTANTS.SWIPE_DISMISS_THRESHOLD` | L116 ⟂外 | `100`（px） |
| `UI_CONSTANTS.DEFAULT_TIMESTAMP` | L113 ⟂外 | `"1970-01-01T00:00:00.000Z"` |
| `TIMING.UI_TRANSITION_NORMAL` | L171 ⟂外 | `300`（ms） |
| `TIMING.UI_ANIMATION_BADGE` | L173 ⟂外 | `600`（ms） |
| `TIMING.RELOAD_DELAY_FAST` | L176 ⟂外 | `800`（ms） |
| `PATTERNS.CENSORED_INDICATOR` | L267 ⟂外 | `"icon-mosaic_free color_free0"` |
| `EXTERNAL_URLS.GOOGLE_LENS` | L220 ⟂外 | `"https://lens.google.com/uploadbyurl?url={url}"` |
| `EXTERNAL_URLS.FOURHOI_BASE` | L222 ⟂外 | `"https://fourhoi.com"`（预览 mp4 基址） |
| `Config.TIMEOUTS.API` | L828 ⟂外 | `2e4`（20s，`http()` 默认超时，Supabase 请求实际用它） |
| `SUPABASE_ENDPOINTS` | L278–L282 ⟂外 | `TOKEN:"/auth/v1/token"`、`SIGNUP:"/auth/v1/signup"`、`USER_HISTORY:"/rest/v1/user_history"` |
| `SYNC_STATUS` | L271–L277 ⟂外 | `idle / syncing / success / error / conflict` |
| `STORAGE_KEYS` | L66–L98 ⟂外 | `SUPABASE_JWT:"supabase_jwt"`、`SUPABASE_REFRESH:"supabase_refresh_token"`、`SYNC_USER_ID:"sync_user_id"`、`CURRENT_USER_EMAIL:"current_user_email"`、`LAST_SYNC_TS:"last_sync_ts"`、`WEBDAV_*`、`SETTINGS:"settings_v1"` 等 |
| `AppEvents` | L704–L740 ⟂外 | `CARD_READY="card:ready"`、`CARD_DISCOVERED="card:discovered"`、`DETAIL_ENHANCEMENT_REQUESTED="site:detail-enhancement-requested"`、`VIEW_REFRESH_REQUESTED="view:refresh-requested"`、`MAGNET_FOUND/FAILED`、`HISTORY_ADDED/REMOVED/LOADED`、`SITE_READY`、`CONFIG_CHANGED`、`SHOW_TOAST`、`SELECTION_CHANGED="selection:changed"` |
| `CoreEvents` | L770 ⟂外 | `on()` 返回解绑函数；`emit()` 逐 handler try/catch |
| `State.on(prop, cb)` / `State.proxy` | L1525+ ⟂外 | 全局设置代理；本区间读 `enableHistory / enableMagnets / loadExtraPreviews / enableExternalLinks / cardPrimaryActions / showViewedBtn / showIdBadge / cardDensity / accentColor / hideViewed / hideNoMagnet / hideCensored / supabaseUrl / supabaseKey / webdavUser / webdavPass / syncStatus / lastSyncResult / isSelectionMode` |
| `Config.CLASSES.cardPrimaryActions` 默认值 | L1582 ⟂外 | `["id","viewed","play","preview","magnet","external"]` |
| `ViewStore`（`ViewStoreImpl`） | L11019–L11084 ⟂外 | Map 状态库，`maxStateEntries = 2e3`，默认 `{isSearching:false, hasMagnet:false, hasPreviews:false}`；`set()` 值不变则不广播；`VIEW_STATE_CHANGED` 载荷 `{id,key,value}` |
| `GlobalFilterManager`（`FilterManager`） | L11086–L11193 ⟂外 | `REFRESH_DELAY_MS = 250`；`applyCardVisibility(c,hasMagnet)`、`applyCensoredFilter(c)`、`applyHistoryVisibility(c)`、`requestRefresh()`、`requestCardRefresh(id,hasMagnet)`；搜索页/详情卡片一律跳过过滤 |
| `HistoryService` | L10400+ ⟂外 | `has(id,status)`、`getStatus(id)`、`waitUntilReady()`、`load()` |
| `Repository` | L8219 ⟂外 | `Repository.cache.get/delete`、`Repository.db.history`（Dexie）；`isNegativeMagnetCacheValue()` L8052 ⟂外 |
| `MagnetService.fetchMagnet(id,type,options)` | L11855 ⟂外 | 命中缓存直接 `_notifyUI`；负缓存→`failed` |
| `PreviewService` | L12243–L12287 ⟂外 | `getPreviewUrl`（fourhoi 路径）、`checkExistence`（HEAD，`timeout:5e3`） |
| `ScraperService.fetchExtraPreviews(id)` | L9407/L9690 ⟂外 | 返回预览数组 `[{type:"image"\|"video", src}]` |
| `PortalService.getAvailablePortals({id,type})` | L13198 ⟂外 | 返回 `{id,name,url,...}` 列表 |
| `PORTAL_ICONS` | L12209 ⟂外 | portal id → 图标 SVG |
| `ComponentRegistry` | L12767 ⟂外 | `register(component)`、`getInstances(id)` |
| `PreviewLogic` | L12371/L12410 ⟂外 | `registerContainer(document.body)`、`disposePreviewForCard(card)`、`loadVideoProgressive(card)` |
| `GlobalHistoryManager` | L12800+ ⟂外 | `normalizeId()`、`setWatched(id)`、`toggleWatched(id,true)` |
| `Button$1(iconSvg,tip,href,onClick,className,options)` | L12903–L12939 ⟂外 | 统一按钮工厂；`options.{iconOnly,size,variant,ariaLabel,title,dataTitle,type,className}`；非导航环境生成 `<button>`，否则 `<a target="_blank">`；类名拼装顺序 `resource-btn fc2-enh-btn {variant} {size} icon-only {className} {options.className}` |
| `StatusToggle(id,type)` | L13017–L13048 ⟂外 | 返回 `{id, element, update}`；仅响应 `key==="status"`；`is-viewed`/`btn-toggle-view` 类 |
| `createBadge` / `createActressProfile` / `buildCardMetaParts` / `createThumbnail` / `createHeaderRow` / `buildActionArea` / `createPortalButton` / `createPlayButton` / `createGalleryButton` | L13662–L13898 ⟂外 | 卡片子元素工厂（本区间只调用） |
| `smartLoadMedia(el,src,...fallbacks)` | L1291–L1312 ⟂外 | fourhoi/paipancon 走 blob 代理，失败逐级回退 |
| `UIHost.add(el)` / `UIUtils.copyButtonBehavior` / `ActionSheet.show` / `Toast.show` / `BrowserService.openTab` / `IconXmark` 等图标常量 | ⟂外 | — |

---

## 1. 卡片动作重排收尾（L14001–L14021）

`redistributeCardActions(primaryLinks, links, secondaryLinks, controls, isPrimaryActionFn)` 的尾部（函数头在 L13993 ⟂外）：

- 主区固定：`idBadge`（非 primary "id" 且未在 links 内时入 `links`）、`statusToggle.element`（非 primary "viewed"）。
- `playBtn` 取值优先级：`controls.playEntry` → `primaryLinks` 内 `.btn-play-fullscreen` → `links` 内 → `secondaryLinks` 内（L14006）。
- `galleryBtn`：`controls.galleryEntry` → `.btn-open-gallery` 三级查找（L14008）。
- `portalBtn`：`controls.portalEntry` → `.btn-external-links` 三级查找（L14010）。
- `moreBtn` 永远 append 到 `secondaryLinks`（L14012–L14014）。
- `magnetBtn`：`findMagnetButton(primaryLinks) || links || secondaryLinks`（L14015），再按 `isPrimaryActionFn("magnet")` 分流。
- 溢出判定：`links.children` 中任一 `style.display !== "none"` 才显示 moreBtn（L14018–L14019）。
- `moveToTarget(btn,isPrimary,container)` 定义于 L13995 ⟂外：primary → 目标容器 append；否则移入 `links`（stash，`hidden`）。

---

## 2. 图库 Viewer 常量与工具（L14023–L14058）

| 符号 | 行 | 值/行为 |
|---|---|---|
| `DOUBLE_TAP_DELTA` | L14023 | `10`（px，双击位移容差） |
| `SWIPE_NAV_THRESHOLD` | L14024 | `50`（px，横滑切图阈值） |
| `GALLERY_SLIDESHOW_INTERVAL` | L14025 | `3e3`（3000ms 自动播放间隔） |
| `isGalleryImage(preview)` | L14026 | `preview?.type === "image"` |
| `getGalleryWrappedIndex(currentIndex,length,delta)` | L14027–L14032 | 环形取模 `(cur+delta+len)%len`；`length<=0` 返回 0 |
| `buildGallerySearchUrl(src)` | L14033 | `GOOGLE_LENS.replace("{url}", encodeURIComponent(src))` |
| `getGalleryStageStyle(isZoomed)` | L14034 | 放大：`overflow:auto; align-items:flex-start; justify-content:flex-start;`；否则空串 |
| `getGalleryImageStyle(isZoomed)` | L14035 | 放大：`cursor:zoom-out; max-width:none; max-height:none; width:auto; height:auto; margin:auto; transform:scale(1);`；否则 `cursor:zoom-in; width:100%; height:100%; object-fit:contain;` |
| `resolveGalleryTouchAction({diffX,diffY,isZoomed,item,lastTapTime,now})` | L14036–L14058 | 判定顺序见下 |

`resolveGalleryTouchAction` 分支序：
1. `isDoubleTap = item && isGalleryImage(item) && now-lastTapTime < TIMING.UI_TRANSITION_NORMAL(300ms) && |diffX|<10 && |diffY|<10` → `"toggleZoom"`；
2. `isZoomed` → `"none"`（放大态禁用滑动）；
3. `diffY > 100（SWIPE_DISMISS_THRESHOLD） && |diffX| < 50` → `"dismiss"`（下滑关闭）；
4. `|diffX| > 50 && |diffY| < 50` → `diffX>0 ? "prev" : "next"`；
5. 其余 `"none"`。

---

## 3. Viewer DOM 构建（L14060–L14153）

- `createGalleryCounter(total)`（L14060–L14070）：返回 `{counter, current}`；`counter` 为 `div.enh-viewer-counter`，内部 `span`（当前页，`color:var(--fc2-text-bright)`, `font-weight:var(--fc2-font-bold)`） + `span "/"`（`opacity:var(--fc2-opacity-dim)`, `margin:0 var(--fc2-space-xs)`） + `span`（total）。
- `createGalleryThumbStrip(previews,currentIndex)`（L14071–L14086）：每个 preview 生成 `img`（image）或 `video[muted]`，统一 `smartLoadMedia`；外层 `div.enh-thumb-item`，当前项加 `active`，带 `data-idx`；容器 `div.enh-viewer-thumbs`。返回 `{thumbItems, thumbStrip}`。
- `createGalleryNavigation(previews)`（L14087–L14103）：`previews.length<=1` 返回 `{navNext:null,navPrev:null}`；否则 `div.enh-viewer-nav.prev` / `.next`，内含 `span.fc2-icon`（`transform:scale(1.5)`）分别渲染 `IconChevronLeft` / `IconChevronRight`。
- `createGalleryElements(previews,currentIndex)`（L14104–L14147）：
  - `div.enh-viewer-backdrop` 为根；`div.enh-viewer-close` 包 `IconXmark`；
  - 动作栏 `div.enh-viewer-actions` 内两个按钮：`button.enh-viewer-action.pb-play`（title=`t("gallerySlideshow")`，`IconPlay`）、`button.enh-viewer-action.pb-search`（title=`t("gallerySearch")`，`IconImageSearch`）；
  - `div.enh-viewer-stage`；叠加 counter / thumbs / nav；
  - 单图时隐藏 slideshow 按钮、counter、thumbStrip（L14126–L14130）；
  - 返回 refs：`{btnSearch,btnSlideshow,closeBtn,container,counterCurrent,navNext,navPrev,stage,thumbItems,thumbStrip}`。
- `scrollActiveThumbIntoView(thumbStrip)`（L14148–L14153）：`querySelector(".enh-thumb-item.active")` → `scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"})`。

---

## 4. Viewer 交互绑定（L14155–L14229）

| 函数 | 行 | 说明 |
|---|---|---|
| `createGalleryCloseHandler(refs,state,cleanupFns,getDeferredScrollTimer,clearDeferredScrollTimer,stopSlideshow,isActive,clearActive)` | L14155–L14174 | 闭包 `isClosed` 幂等；清 deferred timer → `stopSlideshow` → 执行全部 cleanup → `container.remove()` → 若仍 active 则 `activeGalleryClose=null` |
| `attachThumbSelection(refs,state,render)` | L14175–L14186 | 缩略图 `onclick`：`stopPropagation`，索引不同则 `state.isZoomed=false; state.index=index; render("init")` |
| `bindGalleryControls(previews,refs,state,render,close,navigate,toggleSlideshow)` | L14187–L14219 | 绑定 closeBtn / stage 空白点击关闭（`event.target===refs.stage`）/ slideshow 切换（`()=>navigate("next")`）/ 搜索按钮（仅 image，`BrowserService.openTab(buildGallerySearchUrl(item.src))`）/ 缩略图 / nav 前后 |
| `scheduleInitialThumbSync(refs,close,setDeferredScrollTimer,isActive)` | L14220–L14229 | `setTimeout(...,50)`，回调内清空 timer，`isActive(close)` 为真才滚动当前缩略图 |

模块级状态：`let activeGalleryClose = null;`（L14231）——全局单例，保证同一时刻只有一个 Viewer。

---

## 5. Viewer 状态机与渲染（L14232–L14429）

- `createViewerState(startIndex)`（L14232–L14240）：`{index, isZoomed:false, isTransitioning:false, slideshowInterval:null, lastTapTime:0, touchStartX:0, touchStartY:0}`。
- `preloadGalleryItems(previews)`（L14241–L14252）：image → `new Image().src`；video → `video.preload="metadata"`。
- `setSlideshowButtonState(button,isActive)`（L14253–L14256）：切 `active` 类，图标 `IconPause`/`IconPlay`。
- `stopSlideshow(state,button)`（L14257–L14263）：`clearInterval` 置 null。
- `toggleSlideshow(state,button,onAdvance)`（L14264–L14271）：有 interval 则停；否则 `setInterval(onAdvance, 3000)`。
- `createGalleryStageMedia(item,isZoomed,onToggleZoom)`（L14272–L14289）：
  - video：`controls autoplay loop`，内联样式 `width:100%;height:100%;object-fit:contain;border-radius:var(--fc2-space-sm);`，`onclick` 仅 `stopPropagation`；
  - img：`draggable:false`，`onclick` → `stopPropagation` + `onToggleZoom()`，样式见 `getGalleryImageStyle`；
  - 均走 `smartLoadMedia(el,item.src)`。
- `renderGalleryView(previews,state,refs,render,direction="init")`（L14290–L14315）：
  - `state.isTransitioning` 时直接 return（过渡锁，300ms 后释放）；
  - 更新 counter 文本 `index+1`；`btnSearch.style.display = isImage ? "flex" : "none"`；
  - 同步 `active` 类并滚动缩略图；
  - `refs.stage.className = "enh-viewer-stage slide-{direction}"`（用于 CSS 滑动动画），`cssText` 由 `getGalleryStageStyle` 决定；
  - 清空 stage 后挂入新媒体；`setTimeout(...,300)` 释放过渡锁。
- `attachKeyboardNavigation(previews,state,render,close)`（L14316–L14336）：`keydown` 监听，`a`/`arrowleft` → 上一张（清 zoom），`d`/`arrowright` → 下一张，`escape` → close；全部 `stopPropagation`；返回解绑函数。
- `attachTouchNavigation(container,previews,state,render,close)`（L14337–L14384）：`touchstart`(passive) 记录 `screenX/screenY`，`touchend`(passive:false) 计算 diff 并调 `resolveGalleryTouchAction`；`toggleZoom` 时 `preventDefault()`；`dismiss` → close；`prev/next` → 更新 index 并 render；返回解绑函数。
- `openGalleryViewer(_id, previews, startIndex=0)`（L14385–L14429）：完整装配入口——空数组直接 return；先关闭已有 `activeGalleryClose`；`createViewerState` → `preloadGalleryItems` → `createGalleryElements` → 建 close/render/navigate → `bindGalleryControls` → 注册键盘/触摸 cleanup → `scheduleInitialThumbSync` → `render()` → `UIHost.add(refs.container)`。

---

## 6. BatchSelectionService（L14431–L14484）

`class BatchSelectionService`（L14431）：

- 字段：`selectedIds = new Set()`（L14432）。
- `onInit()`（L14433–L14439）：`State.on("isSelectionMode")`，退出选择模式即 `clearSelection()`。
- `onCleanup()`（L14440–L14442）：清空选择。
- `toggleSelection(id)`（L14443–L14450）、`setSelection(id,selected)`（L14451–L14458）、`isSelected(id)`（L14459–L14461）、`getSelectedIds()`（L14462–L14464，`Array.from`）、`getCount()`（L14465–L14467）、`clearSelection()`（L14468–L14472，空集直接 return 不广播）、`selectAll(ids)`（L14473–L14476）。
- `emitUpdate()`（L14477–L14482）：`CoreEvents.emit(AppEvents.SELECTION_CHANGED, {ids, count})`。
- 实例注册：`const SelectionService = AppContainer.register("selection-service", new BatchSelectionService());`（L14484）——DI 名称 **`selection-service`**。

---

## 7. EnhancedCard 卡片编排（L14486–L14751）

### 7.1 前置纯函数

| 函数 | 行 | 说明 |
|---|---|---|
| `hasCensoredIndicator(preservedIconsHTML)` | L14486 | `Boolean(html?.includes(PATTERNS.CENSORED_INDICATOR))` |
| `applyInitialCardState(card,data,initialState,options,classes)` | L14487–L14503 | 组装 `applyCardVisualState` 入参：`hasMagnet`、`isSearching` 取 ViewStore；`isViewed = HistoryService.has(data.id,"watched")`；`isCensored` 取 preservedIconsHTML。`options.skipFilters` 为假时依次 `applyCardVisibility/applyCensoredFilter/applyHistoryVisibility` |
| `isPrimaryAction(action)` | L14504–L14507 | `State.proxy.cardPrimaryActions` 数组 → `includes`；非数组回落 `["id","viewed","play","preview","magnet","external"]` |
| `applyCardVisualState(card,state,classes)` | L14508–L14522 | `isSearching` → 写/删 `dataset.enhSearching`；`hasMagnet` → `dataset.hasMagnet = String(v)` + 切 `classes.noMagnet`（默认 `"no-magnet"`）；`isViewed` → 切 `classes.isViewed`；`isBlocked`→`classes.isBlocked`；`isCensored`→`classes.isCensored` |
| `updateMagnetState({card,links,primaryLinks,secondaryLinks,state,options,classes,controls,isPrimaryActionFn})` | L14523–L14541 | `targetContainer = isPrimaryActionFn("magnet") ? secondaryLinks : links`；有 URL 且无磁力按钮则 `MagnetButton(targetContainer, url)`；再刷视觉状态、过滤、`redistributeCardActions` |
| `attachCardPreviewListeners(card,data)` | L14542–L14584 | 监听两个自定义事件，按钮态用 `IconSpinner` + `Config.CLASSES.btnLoading`，`finally` 还原图标 |
| `bindSelectionLogic(data,card,checkbox,syncSelection)` | L14585–L14604 | 订阅 `SELECTION_CHANGED` 与 `isSelectionMode`；`checkbox.onchange → SelectionService.setSelection`；返回解绑；初始在 card 上切 `selection-mode-active` |
| `handleCardUpdate(change,data,card,options,classes,controls,isPrimaryActionFn,links,primaryLinks,secondaryLinks,statusToggle)` | L14605–L14631 | 按 `change.key` 分派：`isSearching` / `hasMagnet`+`magnetUrl` / `status` |

`attachCardPreviewListeners` 事件详表：

| 事件 | 行 | 逻辑 | 失败/空分支 |
|---|---|---|---|
| `fc2-play-fullscreen` | L14543–L14563 | `PreviewService.checkExistence(id,type,previewSlug)`；存在则 `getPreviewUrl` 后 `openGalleryViewer(id,[{type:"video",src:url}])` | 不存在 → `Toast.show(t("alertNoVideoPreview"),"info")`；抛错 → `t("alertPreviewLoadFailed"),"error"` |
| `fc2-open-gallery` | L14564–L14583 | `ScraperService.fetchExtraPreviews(id)`，有数据 → `openGalleryViewer(id,res)` | 空 → `t("alertNoPreview"),"info"`；抛错 → `t("alertPreviewLoadFailed"),"error"` |

`handleCardUpdate` 分派细节：
- `isSearching`：刷新视觉；若结束搜索且未 `skipFilters` → `applyCardVisibility(card, state.hasMagnet)`。
- `hasMagnet`/`magnetUrl`：走 `updateMagnetState`。
- `status`：`String(change.value||"")`，`isViewed = status==="watched"`，刷视觉 + `applyHistoryVisibility` + `statusToggle.update(change)`。

### 7.2 `EnhancedCard(data, options = {})`（L14632–L14751）

签名与关键步骤：
1. `classes = Config.CLASSES`；保存 `originalId`，`data.id = GlobalHistoryManager.normalizeId(originalId)`（L14634–L14635）。
2. `suppressNativeDetailMeta = Boolean(options.skipFilters)`（L14636）。
3. `handleSelectionToggle(id) → SelectionService.toggleSelection(id)`。
4. 调 `createEnhancedCardView({classes,data,minimal:!!options.minimal,suppressNativeDetailMeta,onCardClick})` 得 `{card,links,primaryLinks,secondaryLinks,statusToggle,idBadge,portalEntry,galleryEntry,playEntry,selectionOverlay}`。
   - `onCardClick`（L14656–L14666）：选择模式 → `preventDefault+stopPropagation` 并切换选中；否则点击不在 `.resource-btn` 内时 `GlobalHistoryManager.setWatched(data.id)`。
5. `checkbox = selectionOverlay.querySelector("input")`；`attachCardPreviewListeners(card,data)`。
6. `CoreEvents.on(CONFIG_CHANGED)`：仅 `key==="cardPrimaryActions"` 时重排（返回解绑存 `unbindConfig`）。
7. 首次 `redistributeCardActions(primaryLinks,links,secondaryLinks,{idBadge,statusToggle,portalEntry,galleryEntry,playEntry},isPrimaryAction)`。
8. `syncSelection`：checkbox 勾选态 + card 的 `is-selected` 类。
9. `bindSelectionLogic`；`initialState = ViewStore.get(data.id)`；`applyInitialCardState`；若初始有磁力则 `updateMagnetState`。
10. 组件对象 `{id, element:card, update(raw), addDestroyHook(fn), destroy()}`（L14710–L14741）；`destroy()` 顺序：`unbindConfig` → `unbindSelection` → `statusToggle.destroy?.()` → `PreviewLogic.disposePreviewForCard(card)` → 逐个执行 destroyHooks（try/catch 静默）。
11. `ComponentRegistry.register(component)`；返回 `{finalElement:card, linksContainer:links, primaryLinksContainer:primaryLinks, secondaryLinksContainer:secondaryLinks, newCard:card, component}`（L14743–L14750）。

### 7.3 卡片结构（元素 → 动作）速查

| 元素 | 类名 / 属性 | 动作 |
|---|---|---|
| 根卡片 | `.processed-card.card-rebuilt.{type}-card`，`is-minimal`（可选），`is-detail`（详情挂载时由外部加） | `onCardClick`：普通点击标记已看；选择模式切换选中 |
| dataset | `data-id`、`data-type`、`data-preview-slug`（源码 key 为 `previewSlug`）、`data-enhanced-searching`(=`enhSearching:"true"`)、`data-has-magnet="false"`、`data-native-preview-only`、`data-native-preview-url` | 过滤/延迟加载依据 |
| 缩略图 | `.video-preview-container.fc2-skeleton` + `img.static-preview.preview-element` | `onload` 替换骨架类→`is-loaded`、加 `fc2-reveal-content`、javdb 自适应比例 |
| ID 徽章 | `.fc2-id-badge`（`Button$1`） | 点击复制 ID + `pulse-once` 动画 600ms |
| 健康指示 | `createHealthIndicator(data.lastCheck)` | 静态 |
| 已看开关 | `.btn-toggle-view`，激活类 `is-viewed` | 点击 `GlobalHistoryManager.toggleWatched(id,true)` |
| 标题 | `.custom-card-title`（a/span） | 点击打开详情并标记已看 |
| 演员 | `.btn-actress` | 复制演员名 |
| 元信息 | `.card-meta` | 文本 `join(" · ")` |
| 动作行 | `.card-action-row` → `card-secondary-actions`（play / gallery / portal / more） | — |
| 溢出区 | `.resource-links-container.card-overflow-actions.card-action-stash`（`hidden`） | 收纳非主行动作 |
| 主区 | `.resource-links-container.card-primary-actions` | 主行动作 |
| 播放 | `.btn-play-fullscreen`（icon-only micro） | 派发 `fc2-play-fullscreen` |
| 图库 | `.btn-open-gallery`（仅 fc2） | 派发 `fc2-open-gallery` |
| 外链 | `.btn-external-links` | `ActionSheet` 展示可用 portal |
| 更多 | `.btn-more-actions` | `buildMoreActionOptions(links)` 后 `ActionSheet` |
| 磁力 | `.resource-btn.magnet` | 复制 magnet 链接 |
| 选择层 | `.card-selection-overlay` + `input.card-selection-checkbox` | 勾选批量选择 |

---

## 8. ActressButton / UIToolbar / UIBuilder（L14753–L14908）

### 8.1 `ActressButton(cont, actress)`（L14753–L14771）
- 前置：`cont`、`actress` 均存在且 `cont` 内无 `.btn-actress`。
- 生成 `Button$1(null, actress, undefined, copyButtonBehavior(...t("tooltipCopied")), "btn-actress")`。
- 插入位置优先级：`.card-action-row` 之前 → `.resource-links-container` 之前 → 直接 append。
- 若祖先有 `.enh-toolbar`，设 `toolbar.dataset.layout="with-actress"`。

### 8.2 `UIToolbar.createDetailToolbar(data, addPreviewButton, addPlayButton)`（L14773–L14836）
- 入参 `data` 解构 `{id,type,actress}`；根节点 `div.enh-toolbar.enh-toolbar--detail`，`dataset.layout = actress ? "with-actress" : "without-actress"`。
- 结构：`div.info-area` ← `div.card-top-right-controls.toolbar-section.toolbar-section-controls`（history 开启时放 `StatusToggle(id,"watched").element`，再放 ID 徽章 `Button$1(...C.fc2IdBadge)` 并改写 `.button-text`）→（有演员）`ActressButton` → `div.{resourceLinksContainer}.toolbar-section.toolbar-section-links`。
- links 内：`addPlayButton(links,id,type,data.previewSlug)`；`type==="fc2" && State.proxy.loadExtraPreviews` → `addPreviewButton(links,id)`；`State.proxy.enableExternalLinks` → 外链触发器（`PortalService.getAvailablePortals({id,type})`，有结果→`ActionSheet.show(`${id} - ${t("labelExternalLinks")}`, options)`，`icon = PORTAL_ICONS[p.id] || IconLink`）。
- 末尾异步 `MagnetService.fetchMagnet(id,type)`，`url.startsWith("magnet:?")` 才 `MagnetButton(links,url)`（L14829–L14833）。

### 8.3 `UIBuilder`（L14838–L14907）与别名 `const BaseBuilder = UIBuilder;`（L14908）

| 成员 | 行 | 说明 |
|---|---|---|
| `createEnhancedCard` | L14839 | 指向 `EnhancedCard` |
| `addMagnetButton` | L14840 | 指向 `MagnetButton` |
| `addActressButton` | L14841 | 指向 `ActressButton` |
| `addPlayButton(container,id,type,previewSlug)` | L14842–L14870 | 已存在 `.btn-play-fullscreen` 则跳过；`is-loading` 防重入；`checkExistence` → `openGalleryViewer(id,[{type:"video",src}])`；否则 `alertNoVideoPreview`；异常 `alertPreviewLoadFailed`；按钮 `{iconOnly:true,size:"micro"}` |
| `addPreviewButton(container,id)` | L14871–L14901 | 已存在 `.btn-preview` 则跳过；若在 `.processed-card` 内 → `PreviewLogic.loadVideoProgressive(card)`；否则 `fetchExtraPreviews` → viewer，空 → `alertNoPreview` |
| `injectHistoryHandler(handler)` | L14902–L14904 | 写入 `UIBuilder._historyHandler`（注入点在 L15377） |
| `createDetailToolbar` | L14905 | 指向 `UIToolbar.createDetailToolbar` |
| `createElement(tag)` | L14906 | `document.createElement(tag)` |

---

## 9. ReactiveController（L14910–L15011）

`const log$g = Logger.scope("Reactive")`（L14910）。

`class ReactiveController`（L14911）：
- 字段：`bindings = new Map()`（el→options）、`cleanups = []`、`disposed = false`。
- `constructor()`（L14915–L14925）：订阅 `State.on(({prop,value})=>...)`，对所有 key 匹配的绑定调用 `updateElement`；unbind 推入 cleanups。
- `get isDisposed()`（L14926–L14928）。
- `bind(el, options)`（L14929–L14956）：已 disposed → `log$g.warn("Attempted to bind on a disposed controller")` 并返回；写入 bindings 并立即同步当前值；事件类型判定：`TEXTAREA` 或 `INPUT` 且 type ∈ `["text","password","url","email","number","range"]` 用 `input`，否则 `change`；取值模式 `checked` / `toggle`（取反）/ 默认（number 时 `Number(raw)`）；写回 `State.proxy[key]` 后调 `options.onChange`。
- `updateElement(el,options,value)`（L14957–L14975）：`checked`→`el.checked=!!value`；`value`/默认→`input.value=String(value??"")`；`text` 与 `html` **都写 `textContent`**（注意：`html` 模式实际不解析 HTML，属潜在缺陷）。
- `bindList(container,options)`（L14976–L14991）：按 `State.proxy[key]` 全量重建，逐项 `options.renderItem(item,index)`；订阅 State 变化（`prop===options.key`）重渲染。
- `listen(key,callback)`（L14992–L15000）：先立即回调当前值，再订阅。
- `dispose()`（L15001–L15007）：置 disposed、执行并清空 cleanups、清 bindings。
- `static create()`（L15008–L15010）。

---

## 10. CardOrchestrator（L15013–L15125）

`class CardOrchestrator`：
- 字段：`observer = null`、`observedElements = new WeakSet()`、`pendingTasks = new Map()`（el→timeoutId）、`static LOAD_DELAY_MS = 150`（L15017）。
- `resolveCardTargets(cardEl)`（L15018–L15023）：返回 `{hostCard, processedCard}`；`hostCard` 为「外层未被 processed 的 card-rebuilt 祖先」，选择器 `.${C.cardRebuilt}:not(.${C.processedCard})`。
- `init()`（L15024–L15026）→ `initObserver()`。
- `disconnect()`（L15027–L15032）：断开 observer、置 null、重建 WeakSet、清全部 pending。
- `clearAllPendingTasks()`（L15033–L15036）。
- `initObserver()`（L15037–L15065）：`IntersectionObserver`，`rootMargin: "200px"`（预取提前量）。
  - 进入视口：先清已有定时器，再 `setTimeout(150ms)` → 删 task → `processVisibleCard(el)` → `unobserve(el)`（一次性）；
  - 离开视口：取消并删除 pending task。
- `observe(el)`（L15066–L15070）：WeakSet 去重后 `observe`。
- `processVisibleCard(cardEl)`（L15071–L15074）：`applyCardFilters` + `GlobalFilterManager.requestRefresh()`。
- `applyCardFilters(cardEl)`（L15075–L15093）：
  - `id = cardEl.dataset.id`；`enableHistory && id` 时：`HistoryService.has(id,"watched"/"downloaded")` → status 推导 `watched / downloaded / none`，与 `ViewStore.get(id).status` 不同才 `ViewStore.set`；host/processed 均切 `C.isViewed`；
  - `applyHistoryVisibility(hostCard||cardEl)`；`hasMagnet = hasMagnetButton(...) || dataset.hasMagnet==="true"`；再 `applyCardVisibility` / `applyCensoredFilter`。
- `setupLazyResources(container,id,type,el)`（L15094–L15123）：`hydrated` 一次性；`type==="fc2" && loadExtraPreviews` 时 `UIBuilder.addPreviewButton`；在 `mouseenter`(passive) 与 `focusin` 上惰性触发，触发后互相解绑；并向对应组件 `addDestroyHook` 注册解绑（组件由 `ComponentRegistry.getInstances(id).find(c=>c.element===el)` 定位）。
- 单例：`const GlobalCardOrchestrator = new CardOrchestrator();`（L15125）。

---

## 11. CardEnhancementService（L15127–L15199）

`const log$f = Logger.scope("CardEnhancement")`（L15127）。

`class CardEnhancementServiceImplementation`：
- 字段：`initialized=false`、`cleanupFns=[]`。
- `init()`（L15130–L15146）：幂等；订阅 `CARD_DISCOVERED` → `this.enhance(payload)`；订阅 `VIEW_REFRESH_REQUESTED` → `log$f.info("Refresh requested: ...")` + `refreshAll()`。
- `destroy()`（L15147–L15151）：`cleanupFns.splice(0).forEach(...)`。
- `enhance(payload)`（L15152–L15173）：`payload = {id,data,host,extraUi,postProcess}`；流程：
  1. `ViewStore.set(id,"isSearching",true)`；
  2. `UIBuilder.createEnhancedCard({...data,...extraUi})`；
  3. 可选 `postProcess(finalElement,newCard,Config.CLASSES)`；
  4. `host.replaceChildren(finalElement)`；
  5. `applyFilters(host,newCard,id)`；
  6. `CoreEvents.emit(CARD_READY,{id,type:payload.type,el:host})`；
  - catch → `log$f.error(`Failed to enhance card ${id}`, error)`。
- `applyFilters(host,newCard,id)`（L15174–L15181）：把 `is-censored` / `is-viewed` 从新卡冒泡到 host；`applyCardVisibility(host, state.hasMagnet || !State.proxy.enableMagnets)`（关闭磁力功能时一律放行）；再 `applyCensoredFilter` / `applyHistoryVisibility`。
- `refreshAll()`（L15182–L15197）：遍历 `.${processedCard}`，按 `HistoryService.getStatus(id)` 写 ViewStore 并切 `is-viewed`，再刷三类过滤。
- 单例：`const CardEnhancementService = new CardEnhancementServiceImplementation();`（L15199）。

---

## 12. 详情页动作容器与挂载（L15201–L15278）

| 函数 | 行 | 说明 |
|---|---|---|
| `getPrimaryActionKeys(override)` | L15201 | override 数组 → 用它；否则 `State.proxy.cardPrimaryActions`；再否则 `["id","viewed","magnet","external"]` |
| `resolveDetailActionContainers(_primaryLinksContainer, secondaryLinksContainer, primaryActionsOverride)` | L15202–L15209 | `visibleActionContainer = secondaryLinksContainer`；返回 `{magnetContainer, previewContainer}`，**两者都始终等于 secondaryLinksContainer**（三元分支两侧相同，属冗余代码） |
| `createDetailCardMount(data, options={}, primaryActionsOverride)` | L15210–L15223 | 调 `UIBuilder.createEnhancedCard(data,{...options, skipFilters:true})`；`finalElement.classList.add("is-detail")`；返回元素 + 三个容器 + 上两项容器 |
| `attachFetchedDetailMagnet(id,type,magnetContainer,bindings={})` | L15224–L15232 | `fetchMagnet` 可注入（默认 `MagnetService.fetchMagnet.bind`），`addMagnetButton` 可注入（默认 `UIBuilder.addMagnetButton`）；`url` 为空或非 `magnet:?` 前缀则直接 return |
| `attachDetailPreviewButton(id,type,previewContainer,bindings={})` | L15233–L15242 | 已存在 `.btn-open-gallery` 则跳过；仅 `type==="fc2"` 且 `loadExtraPreviews` 为真时 `addPreviewButton` |
| `normalizeDetailCardHost(host,options)` | L15244–L15268 | 样式归零：`display:block`、`width = options.width ?? "100%"`（`options.width===""` 时不动）、`padding/margin/lineHeight:"0"`、`background:transparent`、`height:auto`、`overflow:visible`；可选 `maxWidth`；`hideExistingChildren` 时把现有子节点全部 `display:none` |
| `mountDetailCardEnhancement(host,data,options={})` | L15269–L15278 | 建 mount → 规整 host → `hideExistingChildren ? appendChild : replaceChildren`；返回 mount |

---

## 13. DetailOrchestrator（L15280–L15374）

`class DetailOrchestrator`（全静态）：
- `static MOUNT_ATTR = "data-enh-detail-mounted"`（L15281）、`static initialized`、`static cleanupFns`。
- `static init()`（L15284–L15292）：订阅 `DETAIL_ENHANCEMENT_REQUESTED` → `this.enhance(siteName,config,observer)`。
- `static destroy()`（L15293–L15297）。
- `static async enhance(siteName, config, observer)`（L15298–L15366）：
  1. `anchor = config.anchorElement || document.querySelector(config.anchorSelector)`，缺失即 return；
  2. `info = config.idExtractor()`，缺失即 return；
  3. `mountId = `${info.type}:${info.id}``；`anchor.getAttribute(MOUNT_ATTR) === mountId` 则跳过（幂等）；
  4. `metadata = config.metadataExtractor(info.id, info.type)`；`defaultTitle = type==="fc2" ? `FC2-PPV-${id}` : `${type.toUpperCase()}-${id}``；`cardData = {id,type,title: metadata.title||defaultTitle, ...metadata}`；
  5. 模式分支：
     - `config.mode === "card"` → `mountDetailCardEnhancement(anchor,cardData,config.mountOptions)`，容器取 `{mainElement, magnetContainer, previewContainer, linksContainer}`；
     - 否则（toolbar 模式）→ `UIBuilder.createDetailToolbar({id,type,title,actress,previewSlug}, UIBuilder.addPreviewButton, UIBuilder.addPlayButton)`，`anchor.after(toolbar)`，写属性 `data-enh-site-toolbar = siteName.toLowerCase()`、`data-enh-detail-id = mountId`；`infoArea` 作 `linksContainer`，其余三容器均指向 toolbar 本身；
  6. `anchor.setAttribute(MOUNT_ATTR, mountId)`；
  7. `!config.skipDefaultServices` → `attachServices(id,type,containers)`；
  8. `config.onMounted` → 传入 API `{addActressButton, addMagnetButton, addPreviewButton, attachFetchedMagnet(id,type,container), attachDetailPreviewButton(id,type,container)}` 并 await；
  9. 有 `observer` 则 `observer.disconnect()`（挂载成功后停 DOM 观察）；
  - catch → `Logger.warn(siteName,"Detail enhancement failed",err)`。
- `static attachServices(id,type,containers)`（L15367–L15373）：`attachDetailPreviewButton(id,type,previewContainer,{loadExtraPreviews: State.proxy.loadExtraPreviews})` + `attachFetchedDetailMagnet(id,type,magnetContainer)`。

---

## 14. UIManager（L15376–L15557）

`const log$e = Logger.scope("UI")`（L15376）；注入历史处理器：`BaseBuilder.injectHistoryHandler((id)=>GlobalHistoryManager.toggleWatched(id,true))`（L15377）。

`class UIManager`：
- `cleanupFns = []`。
- `isValidMagnetUrl(url)`（L15380–L15382）：`typeof === "string" && startsWith("magnet:?")`。
- `canAttachGalleryPreview(el,type)`（L15383–L15385）：`el.classList.contains("is-detail") && type==="fc2" && loadExtraPreviews`。
- `isPrimaryAction(action)`（L15386–L15389）：数组且非空才 `includes`，否则回落四元组 `["id","viewed","magnet","external"]`（**与 `isPrimaryAction` L14504 的回落值不同**：这里缺少 `play`/`preview`）。
- `async resolveMagnetForCard(id,type,source)`（L15390–L15406）：先查 `Repository.cache.get(id)`；负缓存 → emit `MAGNET_FAILED`；合法 magnet → emit `MAGNET_FOUND`；否则 `MagnetService.fetchMagnet`；异常 → `log$e.error(`Magnet lookup failed for ${id} via ${source}`)` + emit `MAGNET_FAILED`。
- `queueMagnetLookup(id,type,source)`（L15407–L15410）：`ViewStore.set(id,"isSearching",true)` 后异步解析。
- `onInit()`（L15411–L15425）：先 `onCleanup()`，再 `SmartTooltips.init()`、`GlobalClick.init()`、`CardEnhancementService.init()`、`DetailOrchestrator.init()`、`GlobalCardOrchestrator.init()`、`PreviewLogic.registerContainer(document.body)`、`bindStateListeners()`、`bindEventListeners()`、`updateGlobalClasses()`、`applyAccentColor()`、`updateVisibilityForCards()`。
- `scanAndTriggerInitialSearches(options={})`（L15426–L15443）：`enableMagnets` 关闭直接 return；遍历 `.${cardRebuilt}`，读 processed 的 `dataset.{id,type,hasMagnet,enhSearching}`；`shouldLookup = includeSettledNoMagnet ? !hasMagnet : isSearching && !hasMagnet`；来源标签 `"enable-magnets"` 或 `"site-ready-scan"`。
- `onCleanup()`（L15444–L15453）：`GlobalCardOrchestrator.disconnect()` → 执行 cleanups → `CardEnhancementService.destroy()` / `DetailOrchestrator.destroy()` / `SmartTooltips.destroy()` / `GlobalClick.destroy()`。
- `bindStateListeners()`（L15454–L15475）：`showViewedBtn`/`showIdBadge`/`cardDensity` → `updateGlobalClasses`；`accentColor` → `applyAccentColor`；`enableMagnets` → 刷新可见性并（开启时）`scanAndTriggerInitialSearches({includeSettledNoMagnet:true})`；`filterProps = ["hideViewed","hideNoMagnet","hideCensored"]` → `updateVisibilityForCards`。
- `bindEventListeners()`（L15476–L15513）：
  - `CARD_READY`（async）：`observe` + 立即 `applyCardFilters`；`await HistoryService.waitUntilReady()` 后再刷一次；`canAttachGalleryPreview` 时按 `isPrimaryAction("preview")` 选容器（`.card-primary-actions` / `.card-secondary-actions`，回落 `.card-overflow-actions`）并 `setupLazyResources`；`enableMagnets` ? `queueMagnetLookup(id,type,"card-ready")` : `handleMagnetResult(id,null)`（L15478–L15498）。
  - `MAGNET_FOUND` → `handleMagnetResult(id,url)`。
  - `MAGNET_FAILED` → `handleMagnetResult(id,null)`。
  - `HISTORY_ADDED` → `syncUIWithHistory(id,status)`；`HISTORY_REMOVED` → `syncUIWithHistory(id,"none")`；`HISTORY_LOADED` → `updateVisibilityForCards()`。
  - `SITE_READY` → `GlobalCardOrchestrator.init()` + `updateVisibilityForCards()` + `scanAndTriggerInitialSearches()`。
- `updateGlobalClasses()`（L15514–L15522）：body 类切换 `hide-viewed-btn`（`showViewedBtn===false`）、`hide-id-badge`、`card-density-minimal` / `card-density-balanced` / `card-density-immersive`（依 `cardDensity`）。
- `applyAccentColor()`（L15523–L15528）：`color = accentColor || "#ffffff"`；写 CSS 变量 `--fc2-primary`、`--fc2-primary-rgb`（根节点 `documentElement`）。
- `hexToRgb(hex)`（L15529–L15535）：补 `#`，`parseInt(…,16)||0`，返回 `"r, g, b"`。
- `updateVisibilityForCards()`（L15536–L15544）：遍历 `.${cardRebuilt}`，`observe` + `applyCardFilters`，末尾 `requestRefresh()`。
- `handleMagnetResult(id,url)`（L15545–L15551）：`resolvedUrl = isValidMagnetUrl(url) ? url : null`；写 ViewStore 三项 `isSearching:false`/`hasMagnet:!!resolvedUrl`/`magnetUrl:resolvedUrl`；`GlobalFilterManager.requestCardRefresh(id,!!resolvedUrl)`。
- `syncUIWithHistory(id,status)`（L15552–L15555）：`ViewStore.set(IdNormalizer.normalize(id),"status",status)` + `requestRefresh()`。
- 注册：`AppContainer.register("ui-manager", new UIManager())`（L15557）。

---

## 15. SupabaseClient（L15559–L15649）

`const log$d = Logger.scope("Supabase")`（L15559）。

### 15.1 `static getConfig()`（L15561–L15571）
- `url = State.proxy.supabaseUrl || ""`；去掉尾部 `/`（仅一个）再 `trim()`；
- `key = (State.proxy.supabaseKey||"").trim()`；
- 有 key 时输出脱敏日志 `Using API Key (len: N, masked: abcd...wxyz)`（长度 >10 前后各取 4，否则 `"***"`）。

### 15.2 `static async request(endpoint, method, body=null, headers={})`（L15572–L15607）
- 无 `url` 或 `key` → `throw new Error("No Supabase config")`。
- `isAuth = endpoint.includes("/auth/v1/")`。
- 请求头：`apikey: key`、`Content-Type: application/json`，再展开 `headers`。
- **非 auth 端点且未显式带 Authorization** 时注入 `Authorization: Bearer ${key}`（anon key 兜底）。
- 实际发送：`http(`${url}${endpoint}`, {method, headers, data: body ?? undefined})`（`http()` 默认超时 20s，json 响应）。
- 错误分支：`err.status === 401 || 403` → 重新 `getConfig()` 生成 hint：key 缺失 `" (Key is missing)"`；key 长度 <20 `" (Key is suspiciously short: N chars)"`；非 auth 且无 Authorization `" (Missing Authorization header)"`，日志 `Supabase Request failed: {method} {endpoint}{hint}`；其它状态 `Request failed: {method} {endpoint}`；统一 rethrow。

### 15.3 `static async getAuthHeader()`（L15608–L15648）
JWT 刷新逻辑：
1. `jwt = GM_getValue(STORAGE_KEYS.SUPABASE_JWT)`；若存在则 `split(".")`，`parts.length>=2 && parts[1]` 时 `JSON.parse(atob(parts[1]))`，判定 `payload.exp * 1e3 > Date.now() + 6e4`（**提前 60s 视为有效**）→ 直接返回 `Bearer ${jwt}`；解析异常静默吞掉。
2. 取 `refresh = GM_getValue(STORAGE_KEYS.SUPABASE_REFRESH)`；无则返回 `null`。
3. `POST ${TOKEN}?grant_type=refresh_token`，body `{refresh_token: refresh}`。
4. 成功且 `data.access_token`：依次 `GM_setValue` 写回 `SUPABASE_JWT`、`SUPABASE_REFRESH`（轮换后的新 refresh token）、`SYNC_USER_ID = data.user.id`，返回 `Bearer ${access_token}`。
5. 失败：`log$d.error("Token refresh failed")`；若 `err.status === 400 || 401 || (err.response && err.response.includes("invalid_grant"))` → 删除 5 个键：`SYNC_USER_ID`、`SUPABASE_JWT`、`SUPABASE_REFRESH`、`CURRENT_USER_EMAIL`、`LAST_SYNC_TS`（会话彻底失效）。
6. 其余情况返回 `null`。

---

## 16. 会话与同步载荷工具（L15651–L15720）

| 函数 | 行 | 说明 |
|---|---|---|
| `clearSupabaseSession()` | L15651–L15661 | 删除同 5 键（`SYNC_USER_ID/SUPABASE_JWT/SUPABASE_REFRESH/CURRENT_USER_EMAIL/LAST_SYNC_TS`） |
| `persistSupabaseLogin(data)` | L15662–L15669 | 写 `user.id`、`access_token`、`refresh_token`、`user.email`，`LAST_SYNC_TS = UI_CONSTANTS.DEFAULT_TIMESTAMP`（1970 纪元，强制全量拉取）；返回 `data.user` |
| `buildSupabaseUpsertPayload({dirty,userId,onProgress,log,traceId})` | L15670–L15701 | 空数组返回 `[]`；`onProgress({phase:"Pushing local data", percent:30})`；逐条映射：`fc2_id`（数字型 id 转 `parseInt(id,10)`，非数字保留字符串）、`last_watched_at = new Date(record.timestamp).toISOString()`、`status = record.status || "watched"`、`is_deleted = !!record.is_deleted`、`user_id = userId || null`；>1 条时比对首尾 `Object.keys().sort().join(",")`，不一致 `log.error("Payload keys inconsistent",{first,last},traceId)` |
| `normalizeSupabaseRemoteRows(remote)` | L15702–L15720 | `is_deleted` 为真 → 推入 `deletes`（字符串 id）；否则推入 `history` 项 `{id:String(fc2_id), timestamp:new Date(last_watched_at).getTime(), status:status||"watched", updated_at, is_deleted:0, sync_dirty:0}`；返回 `{history, deletes}` |

---

## 17. 同步结果/错误汇总工具（L15722–L15802）

- `notifyManualSyncStart(isManual, syncingMessage)`（L15722–L15726）：仅手动同步时 emit `SHOW_TOAST`（type `info`）。
- `createSyncProviderErrorHandler({mode,defaultErrorMessage,manualErrorToastPrefix,translate,buildSummary,logError})`（L15727–L15753）：返回 `(error,isManual,traceId)=>`：
  - `logError?.(error,traceId)`；
  - `State.proxy.lastSyncResult = buildSummary({mode, status: SYNC_STATUS.ERROR, completedAt: new Date().toISOString(), errorMessage: err.message || translate(defaultErrorMessage), translate})`；
  - `State.proxy.syncStatus = SYNC_STATUS.ERROR`；
  - 手动时 emit `SHOW_TOAST`，消息为 `translate(prefix) + (err.message||"")`，type `error`。
- `defaultTranslate$1(key,params)`（L15755–L15772）：内置英文字典 `syncSummaryFailed / syncSummaryFailedWithMessage / syncSummaryCompleted / syncSummaryMode / syncSummaryPushed / syncSummaryPulled / syncSummaryDirty`；占位符 `{key}` 用 `new RegExp("{"+k+"}","g")` 全局替换。
- `buildSyncSummaryText(input)`（L15773–L15788）：有 `input.summary && !excludeMode` 直接返回；`status==="error"` 走失败文案；否则按 `mode / pushed / pulled / dirty` 过滤空值后 `" · "` 拼接，全空回落 `syncSummaryCompleted`。
- `createSyncResultSummary(input)`（L15789–L15802）：对象字段 `{mode,status,startedAt,completedAt(默认 now ISO),lastSyncTs,pushedCount,pulledCount,dirtyCount,conflict(默认 null),errorMessage,summary,detailSummary}`；`detailSummary` 为 `excludeMode:true` 版本（不含模式片段）。

---

## 18. SupabaseProviderImpl（L15804–L15970）

`const log$c = Logger.scope("Supabase")`（L15804）。

类字段（L15806–L15809）：`name = "supabase"`、`isSyncing = false`、`needsRetry = false`、`_onProgress = null`。

| 方法 | 行 | 行为 / 请求细节 |
|---|---|---|
| `onInit()` | L15810–L15811 | 空实现 |
| `logout(silent=false)` | L15812–L15818 | `clearSupabaseSession()`；非静默 → toast `t("alertLoggedOut")`（success）+ `setTimeout(()=>location.reload(), TIMING.RELOAD_DELAY_FAST=800ms)` |
| `async login(email,password)` | L15819–L15829 | `POST /auth/v1/token?grant_type=password`，body `{email,password}`；有 `access_token` → `persistSupabaseLogin(data)`；否则 `throw new Error("Login failed")` |
| `async signup(email,password)` | L15830–L15832 | `POST /auth/v1/signup`，body `{email,password}`，直接返回响应 |
| `get/set onProgress` | L15833–L15838 | 暴露进度回调 |
| `async handleMissingAuth(auth,isManual,traceId)` | L15839–L15849 | 有 auth 返回 `false`；否则 `log$c.debug("No auth session, skipping sync")`、`syncStatus = IDLE`、手动时 toast `t("alertLoginRequired")`（warn），返回 `true` |
| `resolveLastSync(forceRefresh)` | L15850–L15852 | `forceRefresh ? UI_CONSTANTS.DEFAULT_TIMESTAMP : GM_getValue(LAST_SYNC_TS, DEFAULT_TIMESTAMP)` |
| `async finalizeSuccessfulSync(syncStartedAt,dirtyBeforeSync,preferRemote,isManual)` | L15853–L15871 | `await HistoryService.load()`；写 `GM_setValue(LAST_SYNC_TS, syncStartedAt)`；`lastSyncResult = createSyncResultSummary({...})`（`mode:"supabase"`、`status:SUCCESS`、`pushedCount: preferRemote?0:dirtyBeforeSync`、`dirtyCount = Repository.db.history.where("sync_dirty").equals(1).count()`）；`syncStatus=SUCCESS`；`log$c.info("Sync completed")`；手动 → toast `t("alertWebDAVSyncSuccess")`（success，复用 WebDAV 文案） |
| `handleSyncError(error,isManual,traceId)` | L15872–L15881 | 用 `createSyncProviderErrorHandler`，`defaultErrorMessage:"syncErrorSupabase"`、`manualErrorToastPrefix:"alertWebDAVSyncError"` |
| `async pushDirtyItems(auth,traceId)` | L15882–L15899 | `where("sync_dirty").equals(1).limit(200)`；空则 return；构造 payload（`userId = GM_getValue(SYNC_USER_ID)`）；`POST /rest/v1/user_history`，头 `Authorization: auth`、`Prefer: "resolution=merge-duplicates"`（upsert）；成功后 `where("id").anyOf(ids).modify({sync_dirty:0, retry_count:0})` |
| `async pullRemoteHistory(auth,lastSync)` | L15900–L15929 | 分页循环，`onProgress({phase:"Fetching remote data", percent:60})`；`GET /rest/v1/user_history?updated_at=gt.{encodeURIComponent(lastSync)}&select=fc2_id,last_watched_at,is_deleted,updated_at,status&order=updated_at.asc`，头 `Authorization`、`Range: ${page*1000}-${(page+1)*1000-1}`；无数据 → 结束；事务 `Repository.db.transaction("rw", history)`：`bulkPut(history)`、`where("id").anyOf(deletes).modify({is_deleted:1, sync_dirty:0})`；`hasMore = remote.length >= 1e3`，是则 `page += 1` |
| `async performSync(isManual=false,forceRefresh=false,preferRemote=false,traceId)` | L15930–L15965 | 并发锁：`isSyncing` 时置 `needsRetry=true` 并 return；`preferRemote` 强制 `forceRefresh=true`；`Logger.group("Supabase", `Sync (Force: ${forceRefresh})`, traceId)`；`notifyManualSyncStart(isManual, t("labelSyncing"))`；流程：`syncStatus=SYNCING` → `getAuthHeader()` → `handleMissingAuth` 直退 → `lastSync` → `syncStartedAt = now ISO` → `dirtyBeforeSync` 计数 → `!preferRemote` 时 `pushDirtyItems` → `pullRemoteHistory` → `finalizeSuccessfulSync`；catch → `handleSyncError`；finally：释放 `isSyncing`、`Logger.groupEnd()`，若 `needsRetry` 则清标志并再次 `performSync(false,false,false,traceId)` |

工厂与注册：`createSupabaseProvider()`（L15967–L15969）；`AppContainer.register("supabase-provider", …)`（L15970）。

---

## 19. MergeEngine（L15972–L16009，跨区间尾部结束于 16009）

`class MergeEngine`（全静态）：
- `static resolveRecordTime(updatedAt,fallbackTimestamp)`（L15973–L15976）：`Date.parse(updatedAt)`，非有限值回落 fallback。
- `static normalizeHistoryItem(item)`（L15977–L15983）：`fallbackTime = typeof item.timestamp === "number" ? item.timestamp : 0`；返回浅拷贝并把 `updated_at` 统一成 ISO 字符串（基于 resolveRecordTime）。
- `static merge(localHistory,remoteHistory,preferRemote=false)`（L15984–L16008）：
  - `Map` 以 id 为键，先填远端（normalize 后）；
  - 遍历本地：无远端 → 写入本地；有远端则比较 `updated_at` 时间戳，`!preferRemote && localTime >= remoteTime` 时用本地覆盖（**等时优先本地**）；
  - 返回 `{history: Array.from(map.values())}`。

> 区间边界：`WebDAVClient`（L16012 起）已在 16000 之外，属 part9；仅在 L16011 处出现 `const log$b = Logger.scope("WebDAV")`。

---

## 20. 本区间符号总览（按出现顺序）

常量 / 字面量：`DOUBLE_TAP_DELTA=10`(L14023)、`SWIPE_NAV_THRESHOLD=50`(L14024)、`GALLERY_SLIDESHOW_INTERVAL=3e3`(L14025)、`activeGalleryClose`(L14231)、`CardOrchestrator.LOAD_DELAY_MS=150`(L15017)、`rootMargin:"200px"`(L15063)、缩略图延迟 `50`(L14227)、`DetailOrchestrator.MOUNT_ATTR`(L15281)、`pushDirtyItems` 上限 `200`(L15883)、分页 `1e3`(L15909/L15924)、JWT 提前量 `6e4`(L15615)、`percent:30/60`(L15680/L15901)、`accentColor` 默认 `#ffffff`(L15524)。

CSS 类名（本区间新增/直接使用）：`enh-viewer-counter`、`enh-viewer-thumbs`、`enh-thumb-item`(+`active`)、`enh-viewer-nav`(+`prev`/`next`)、`enh-viewer-backdrop`、`enh-viewer-close`、`enh-viewer-actions`、`enh-viewer-action`(+`pb-play`/`pb-search`)、`enh-viewer-stage`(+`slide-init|slide-prev|slide-next`)、`card-selection-overlay`、`card-selection-checkbox`、`selection-mode-active`、`is-selected`、`is-minimal`、`is-detail`、`fc2-enh-btn`、`fc2-icon`、`button-text`、`tooltip`、`resource-btn`、`magnet`、`is-loading`、`btn-more-actions`、`btn-play-fullscreen`、`btn-open-gallery`、`btn-external-links`、`btn-preview`、`btn-actress`、`btn-toggle-view`、`is-viewed`、`fc2-id-badge`、`info-area`、`card-action-row`、`card-primary-actions`、`card-secondary-actions`、`card-overflow-actions`、`card-action-stash`、`resource-links-container`、`enh-toolbar`、`enh-toolbar--detail`、`toolbar-section`、`toolbar-section-controls`、`toolbar-section-links`、`card-top-right-controls`、`hide-viewed-btn`、`hide-id-badge`、`card-density-minimal|balanced|immersive`、`pulse-once`、`fc2-animate-pop`、`no-magnet`、`is-censored`、`processed-card`、`card-rebuilt`。

DOM 选择器：`.enh-thumb-item.active`(L14149)、`.${C.processedCard}`(L15020/L15183)、`.${C.cardRebuilt}:not(.${C.processedCard})`(L15021)、`.card-primary-actions`/`.card-secondary-actions`/`.card-overflow-actions`(L15484–L15486)、`.enh-toolbar`(L14767)、`.fc2-enh-btn`(L14544)、`.btn-open-gallery`(L15236)、`.${classes.resourceBtn}`(L14663)、`.${C.infoArea}`(L15338)、`.${Config.CLASSES.btnPlayFullscreen}`(L14006/L14843)。

DOM 属性：`data-enh-detail-mounted`、`data-enh-site-toolbar`、`data-enh-detail-id`、`data-id`、`data-type`、`data-preview-slug`、`data-enhanced-searching`=dataset.enhSearching、`data-has-magnet`、`data-native-preview-only`、`data-native-preview-url`、`data-layout`、`data-idx`、`dataset.fc2HideViewedCount`（间接）、`aria-pressed`、`aria-label`、`data-title`。

自定义事件：`fc2-play-fullscreen`(L14543)、`fc2-open-gallery`(L14564)。

接口 URL：`POST {supabaseUrl}/auth/v1/token?grant_type=password`、`POST /auth/v1/token?grant_type=refresh_token`、`POST /auth/v1/signup`、`POST /rest/v1/user_history`、`GET /rest/v1/user_history?updated_at=gt.{ts}&select=fc2_id,last_watched_at,is_deleted,updated_at,status&order=updated_at.asc`；图库搜图 `https://lens.google.com/uploadbyurl?url={encoded}`；预览 `https://fourhoi.com/{slug}/preview.mp4`。

GM 存储键（读/写）：`supabase_jwt`、`supabase_refresh_token`、`sync_user_id`、`current_user_email`、`last_sync_ts`（删除时五键同清）。

---

## 21. 缺陷 / 设计备注（文档撰写时值得标注）

1. `resolveDetailActionContainers`（L15202–L15209）：三元两侧同值，`primaryLinksContainer` 入参实际上完全未使用，`magnetContainer`/`previewContainer` 恒为 `secondaryLinksContainer`。
2. `ReactiveController.updateElement`（L14969–L14971）：`html` 模式写 `el.textContent`，不解析 HTML。
3. `UIManager.isPrimaryAction`（L15386–L15389）回落值 `["id","viewed","magnet","external"]` 与 `isPrimaryAction`（L14504）的六元组不一致，卡片的 `play/preview` 在配置为空数组时会被当作非主行动作。
4. `hexToRgb`（L15529–L15535）：对三位简写 `#fff` 解析错误（`slice(1,3)` 取到 `ff`，`slice(3,5)` 取到 `f` 而非补位），会得到错误 RGB。
5. `performSync` 的 `needsRetry` 递归（L15960–L15963）：未保留原始 `isManual/traceId`，重试时按静默同步处理。
6. `finalizeSuccessfulSync` 手动成功提示复用 `t("alertWebDAVSyncSuccess")`（L15869），文案与 Supabase 语义不符。
7. `normalizeDetailCardHost`（L15244–L15268）对 `options.width === ""` 有特殊放行分支，但后续 `mountDetailCardEnhancement` 不会传空串，属防御性代码。
8. `attachCardPreviewListeners`（L14542–L14584）对同一 card 重复调用会叠加监听，但 `EnhancedCard` 每次重建卡片，实际风险低。
