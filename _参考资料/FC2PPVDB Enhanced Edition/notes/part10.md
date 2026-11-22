# FC2PPVDB Enhanced Edition — 精读笔记 Part 10（第 18001–19966 行，文件末尾）

覆盖：快捷栏(FAB)视图与控制器 → 批量操作栏 BatchBar → 启动入口 entry → TabLifecycle → 设置面板基础控件库（Checkbox/FormRow/Button/Input/Select/Card/StatItem/PasswordInput/ColorPicker）→ Data 标签页（存储/备份/同步/诊断）→ Settings 标签页（外观/过滤/增强/卡片动作/门户）→ Debug 标签页 → About 标签页 → 模块收尾 `})(Dexie);`。

> 说明：本区间内 QuickBar 依赖的 `DragManager` 定义在 **17331–17463 行**（区间外），但它是 FAB 拖拽/位置记忆的唯一实现，故一并记录并标注来源行号。

---

## 1. 快捷栏 / 悬浮动作按钮（FAB） 17922–18188

### 1.1 常量与判定函数（附着于 QuickBar 模块作用域，17922–17983）

| 名称 | 行号 | 内容 |
|---|---|---|
| `const log$1 = Logger.scope("QuickBar")` | 17922 | QuickBar 专用日志作用域 |
| `QUICKBAR_TOGGLE_PROPS` | 17923 | `["hideViewed", "hideNoMagnet", "hideCensored", "isSelectionMode"]` — 4 个可切换的状态键 |
| `QUICKBAR_SYNC_SUCCESS_DOT_DURATION_MS` | 17924 | `= TIMING.TOAST_DEFAULT_DURATION`（该常量值 **3000 ms**，见 175 行） |
| `isQuickBarToggleProp(prop)` | 17925 | `QUICKBAR_TOGGLE_PROPS.includes(prop)` |
| `getQuickBarSuccessDotRemainingMs(syncStatus, lastSyncResult, now = Date.now())` | 17926–17935 | 非 `SYNC_STATUS.SUCCESS` 或无 `lastSyncResult.completedAt` → 0；`Date.parse` NaN → 0；否则 `Math.max(0, 3000 - (now - completedAt))` |
| `shouldShowQuickBarSyncDot(syncMode, syncStatus, lastSyncResult, now = Date.now())` | 17936–17944 | `syncMode==="none"` 或 `syncStatus===SYNC_STATUS.IDLE` → false；`SUCCESS` → 剩余 ms > 0；其余（syncing/error/conflict 等）→ true |
| `formatQuickBarFilterTitle(baseTitle, count)` | 17945 | `count > 0` 时 `"标题 (N)"`，否则原样 |
| `applyQuickBarFilterCountUpdate(actions, counts)` | 17946–17957 | 遍历 4 个 prop（**跳过 `isSelectionMode`**），`querySelector('[data-prop="…"]')`，读 `data-base-title`（回退 `data-title`）→ 同时写回 `data-title`、`aria-label`、`title` 三个属性；计数 `Number(counts[prop] || 0)` |
| `readQuickBarFilterCountsFromBody()` | 17958–17962 | 从 `<body>` dataset 读三个计数：`document.body.dataset.fc2HideViewedCount` / `fc2HideNoMagnetCount` / `fc2HideCensoredCount`（即 HTML 属性 `data-fc2-hide-viewed-count` 等），`Number(... || 0)` |
| `applyQuickBarStateChange(elements, change, state)` | 17963–17983 | ① 同步圆点：`.fc2-sync-dot`；`change.prop==="syncStatus"` 时重写 className 为 `fc2-sync-dot <新状态>`；syncStatus/syncMode/lastSyncResult 任一变化时用「新值 + state 快照」重算 display；② `syncStatus` 变化时给同步按钮切 `.active`（条件 `value === "syncing"`）；③ 若 prop 属于 4 个 toggle 键，对应按钮切 `.active` |

### 1.2 `createQuickBarButton(iconSvg, title, prop, onClick)` 17984–18006

- 创建 `<button class="fc2-fab-btn [active]">`，同时写 `data-title` 与 `data-base-title`（计数标题改写需要 base 保留原值）、`title`；有 `prop` 时再加 `data-prop`。
- 点击：`preventDefault()` + `stopPropagation()`；**有 prop → 直接取反 `appState[prop] = !appState[prop]`**（依赖 State 代理自动持久化/广播），无 prop 才调 `onClick?.()`。
- 内容为 `UIUtils.icon(iconSvg)`。

### 1.3 `createQuickBarView()` 18007–18054

- 结构：`div.fc2-fab-container` > (`div.fc2-fab-actions` + `button.fc2-fab-trigger`)。
- 7 个 action 按钮，顺序：
  1. `IconRotate` + `t("labelSyncing")` — 同步按钮（自定义 onClick）：`syncMode==="none"` → Toast info `t("syncModeNone")` 并 `SettingsPanel.show("data")` 跳转；`syncStatus==="syncing"` → Toast info 提示；否则 `void SyncService.performSync(true).catch(...)`（`true` = 手动同步）。
  2. `IconEyeSlash` + `t("optionHideViewed")` + prop `hideViewed`
  3. `IconMagnet` + `t("optionHideNoMagnet")` + prop `hideNoMagnet`
  4. `IconBan` + `t("optionHideCensored")` + prop `hideCensored`
  5. `IconListUl` + `t("labelSelectionMode")` + prop `isSelectionMode`
  6. `IconGear` + `t("tabSettings")` → `SettingsPanel.show()`
  7. `IconArrowUp` + `t("btnBackToTop")` → `window.scrollTo({ top: 0, behavior: "smooth" })`
- Trigger 按钮：`aria-label = t("btnMoreOptions")`，内含 `IconPlus` 与一个 `div.fc2-sync-dot <syncStatus>`（`display` 由 `shouldShowQuickBarSyncDot` 决定）。
- 结尾调用 `applyQuickBarFilterCountUpdate(actions, readQuickBarFilterCountsFromBody())` 做首屏注入。
- 返回 `{ container, actions, trigger, syncButton }`。

### 1.4 `class QuickBarService` 18055–18187

字段：`container=null`、`hostWrapper=null`、`documentCleanup=[]`、`serviceCleanup=[]`、`syncDotHideTimer=null`。

| 方法 | 行号 | 行为 |
|---|---|---|
| `async onInit()` | 18061–18066 | `log$1.debug("Initializing QuickBar")` → `cleanupServiceListeners()` → `render()` → `bindGlobalEvents()` |
| `onCleanup()` | 18067–18071 | `cleanupDocumentListeners()` + `cleanupServiceListeners()` + `unmount()` |
| `bindGlobalEvents()` | 18072–18089 | 三条 `CoreEvents.on`：`LANGUAGE_CHANGED` → `MenuService.register()` + `render()`；`PANEL_OPENED` → `container.style.display="none"`；`PANEL_CLOSED` → 恢复 `""` |
| `cleanupDocumentListeners()` | 18090–18094 | 先 `clearSyncDotHideTimer()`，再执行并清空 `documentCleanup` |
| `clearSyncDotHideTimer()` | 18095–18100 | `clearTimeout` + 置 null |
| `syncDotDisplayState()` | 18101–18103 | `shouldShowQuickBarSyncDot(...) ? "block" : "none"` |
| `scheduleSyncDotAutoHide(trigger)` | 18104–18117 | 取剩余 ms，`<=0` 直接返回；否则 `setTimeout(... remainingMs)` 到点后重设 `.fc2-sync-dot` 的 display（成功状态圆点自动消失机制） |
| `bindStateUpdates(trigger, syncButton, actions)` | 18118–18140 | 订阅 `State.on`：每次变更调 `applyQuickBarStateChange`（传入 `{prop:String(change.prop), value}` 与三个 sync 快照）；若变更涉及 syncStatus/syncMode/lastSyncResult 则 `scheduleSyncDotAutoHide`。另订阅 `AppEvents.FILTER_COUNTS_CHANGED` → `applyQuickBarFilterCountUpdate`。两个 unsubscribe 都推入 `documentCleanup`。末尾立即跑一次计数与圆点计时 |
| `cleanupServiceListeners()` | 18141–18144 | 执行并清空 `serviceCleanup` |
| `mount(container)` | 18145–18149 | 外来容器包一层 `div.fc2-quickbar-host` 后 `UIHost.add()`（挂进宿主层而非 body，便于层级与销毁） |
| `unmount()` | 18150–18155 | 同时移除 container 与 hostWrapper 并置 null |
| `render()` | 18156–18164 | 顺序：`cleanupDocumentListeners()` → `unmount()` → **`if (!State.proxy.enableQuickBar) return;`** → 建视图 → `bindStateUpdates` → `initDraggable` → `mount` |
| `initDraggable(container, trigger, actions)` | 18165–18186 | 见下 |

`initDraggable` 细节（18166–18186）：
- `new DragManager(container, trigger)`（无回调）。
- trigger `click`：preventDefault + stopPropagation；**仅当 `!dragManager.hasMoved`** 才 `actions.classList.toggle("visible")` 并同步 `trigger.classList.toggle("active", visible)`——用 `hasMoved` 区分「点击展开」与「拖拽后释放」。
- `closeFAB`：`document` 捕获阶段（`true`）监听 click，`!event.composedPath().includes(container)` 且 actions 含 `visible` 时收起（点击外部关闭，composedPath 兼容 Shadow DOM）。
- 清理项统一推入 `documentCleanup`：移除监听 + `dragManager.destroy()`。

注册：`AppContainer.register("quickbar", new QuickBarService())`（18188）。

### 1.5 依赖：`class DragManager` 17331–17463（区间外，供 FAB 使用）

- 字段默认配置：`currentConfig = { anchorX: "right", x: 20, anchorY: "bottom", y: 40 }`（17336）——**右下角、距右 20px、距底 40px**。
- 另外 `isDragging/hasMoved/startX/startY/startLeft/startTop`。
- `init()` 17349–17373：读 `GM_getValue(STORAGE_KEYS.FAB_POSITION)`（键值 `"fab_pos_v2"`，90 行）；JSON.parse 失败回退默认；`applyAnchor()`；绑定 `mousedown`/`touchstart`（`passive:false`，仅 trigger）与 `mousemove`/`touchmove`/`mouseup`/`touchend`（document）；`resize` 时重新 `applyAnchor` 以保持贴边。
- `applyAnchor(config)` 17374–17382：先 `transition:none` + `transform:translate3d(0,0,0)`，再按 anchorX/anchorY 只设 left/right、top/bottom 之一（另一侧 `auto`），坐标用 `config.x` / `config.y`。
- `getClientPos(e)` 17383–17390：`touches[0]` → `clientX/clientY`，否则鼠标事件坐标。
- `onDragStart`（箭头函数，绑定 this）17391–17408：忽略非左键；记录起点与 `getBoundingClientRect()` 的 left/top；把 anchor 样式转成绝对 left/top 并清 transform；`stopPropagation`。
- `onDragMove` 17409–17420：未拖拽直接返回；可取消则 `preventDefault`；位移超 **5px** 阈值即 `hasMoved = true`；实际位移写入放在 `requestAnimationFrame` 内（`translate3d(dx,dy,0)`）。
- `onDragEnd` 17421–17456：重算 rect；`hasMoved` 时按中心点判断左右/上下吸附（`rect.left + rect.width/2 > innerWidth/2`、`rect.top + rect.height/2 > innerHeight/2`），**边距常量 `targetMargin = 20`**；top 目标夹在 `[20, innerHeight - height - 20]`；设置 `transition = "all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)"` 做吸边动画；持久化 `config = { anchorX, x: 20, anchorY, y: 底部时 innerHeight - targetTopPx - rect.height 否则 targetTopPx }` → `GM_setValue(STORAGE_KEYS.FAB_POSITION, JSON.stringify(config))`；**300ms 后**若未再拖拽则 `applyAnchor(config)` 把动画结果固化为锚点样式；回调 `onDragEndCallback()`。
- `destroy()` 17457–17462：执行清理数组 + 移除 trigger 上的 mousedown/touchstart。

---

## 2. 批量操作栏 `class BatchBar` 18190–18325（全静态）

- 静态字段：`element`（18191）、`countElement`（18192）。
- `static init()` 18193–18205：订阅 `AppEvents.SELECTION_CHANGED`（`{count}`）→ `updateVisibility(count)` + `updateCount(count)`；订阅 `State.on("isSelectionMode")`：关闭时 `hide()`，开启时用 `SelectionService.getCount()` 校正可见性。
- `updateVisibility(count)` 18206–18212：`isSelectionMode && count > 0` → show，否则 hide。
- `show()` 18213–18220：懒渲染（`if (!this.element) this.render()`），加 `is-visible`。
- `hide()` 18221–18225：移除 `is-visible`。
- `updateCount(count)` 18226–18230：文案 `t("batchSelectionCount", { count })`。
- `render()` 18231–18279：`span.batch-bar-count` + `div.batch-bar-actions` 内 5 个按钮：
  - `.batch-btn.primary` `t("batchActionMarkViewed")` → `handleMarkViewed(true)`
  - `.batch-btn` `t("batchActionMarkUnviewed")` → `handleMarkViewed(false)`
  - `.batch-btn` `t("batchActionCopyIds")` → `handleCopyIds()`
  - `.batch-btn.accent` `t("batchActionExtractMagnets")` → `handleExtractMagnets()`
  - `.batch-btn.danger` `t("batchActionCancel")` → `SelectionService.clearSelection()`
  - 根节点：`div#fc2-batch-bar.fc2-batch-bar`（**硬编码 id**），`UIHost.add()`。
- `static async handleMarkViewed(viewed)` 18280–18295：空选直接返回；`viewed` → `HistoryService.addBatch(ids, "watched")`，否则 `HistoryService.removeBatch(ids)`；成功后 Toast `t("alertSettingsSaved")` success、清选、`State.proxy.isSelectionMode = false`；异常 → Toast `t("labelError")` error。
- `static handleCopyIds()` 18296–18303：`ids.join("\n")` → `navigator.clipboard.writeText` → Toast `t("tooltipCopied")` success。
- `static async handleExtractMagnets()` 18304–18324：先 Toast info `t("batchExtractPlaceholder")`；**串行 for-of**（无并发）逐个 `await MagnetService.fetchMagnet(id, "fc2")`，单条异常静默吞掉；全部为空 → Toast warn `t("batchExtractEmpty")`；否则 `join("\n")` 写剪贴板 → Toast success `t("batchExtractSuccess", { count })`。

---

## 3. 启动入口 entry 18327–18352

- `const log = Logger.scope("Main")`（18327）。
- `const isCloudflareChallenge()` 18328–18330：三条件任一 —— `document.title.includes("Just a moment...")`、存在 `#challenge-running`、存在 `iframe[src*="challenges.cloudflare.com"]`。
- `const main = async ()` 18331–18346：
  1. `Logger.init()`
  2. 命中 CF 挑战 → `log.warn("Cloudflare challenge detected, skipping initialization")` 并 **return（不初始化）**
  3. `Logger.group("Main", `${SCRIPT_INFO.NAME} bootstrap`)`
  4. `await AppContainer.bootstrap()`
  5. `CoreEvents.emit(AppEvents.UI_READY, {})`
  6. `log.info("System initialized")` + `Logger.groupEnd()`
  7. catch → `log.error("Bootstrap failed", error)`（吞掉异常，不抛出）
- 触发时机 18347–18351：`document.readyState === "loading"` → 监听 `DOMContentLoaded`；否则立即 `main()`。
- `BatchBar.init()` 在 `main()` 之后**同步执行**（18352），即批量栏的事件订阅在 DOM 就绪判定之外、模块加载期即完成。
- 容器 bootstrap 契约（655–699 行，供理解启动顺序）：`Container.bootstrap()` 若 `initialized` 直接返回；**Stage 1** 按注册顺序 `await service.onInit()`（失败抛错终止）；**Stage 2** 再按注册顺序 `await service.onBootstrap()`；置 `initialized=true`；`shutdown()` 逐服务 `onCleanup()` 后清空注册表。
- 注册顺序即初始化顺序（全文件 `AppContainer.register` 调用序）：`messaging-service`(822) → `state`(1831) → `style`(7627) → `grid`(7916) → `data-service`(8219) → `scraper-service`(9724) → `history-service`(10723) → `site-service`(11818) → `magnet-service`(12007) → `preview-service`(12364) → `portal-service`(13255) → `selection-service`(14484) → `ui-manager`(15557) → `supabase-provider`(15970) → `webdav-provider`(16345) → `sync-service`(16742) → `cleanup-service`(16784) → `menu-service`(16819) → `migration-service`(16990) → `backup-service`(17329) → **`quickbar`(18188)**。

---

## 4. `class TabLifecycle` 18354–18379

用于「每次 render 重建、卸下时统一销毁」的标签页生命周期容器。

- `controller = null`、`cleanups = []`。
- `reset()` 18357–18361：先 `dispose()`，再 `ReactiveController.create()` 并返回——每次渲染新控制器，旧绑定全清。
- `get ctrl()` 18362–18367：未 reset 就访问 → `throw new Error("TabLifecycle: reset() must be called before accessing ctrl")`。
- `addCleanup(fn)` 18368–18370：登记清理函数。
- `dispose()` 18371–18378：`controller.dispose()` 置 null，再顺序执行并清空 cleanups。

三个标签页各自持有独立实例：`lifecycle$1`（Data，19321）、`lifecycle`（Settings，19713）、Debug 用模块级变量（19824–19827）。

---

## 5. 设置面板通用控件库 18381–18638

### 5.1 基础控件

| 组件 | 行号 | 签名 / 行为 |
|---|---|---|
| `Checkbox` | 18381–18402 | `({ id, label, checked, onChange, controller, binding })`。input `id = "set-" + id`、`type="checkbox"`、`checked: checked \|\| false`；**有 controller 且 binding 时不给 onchange**（交由 `controller.bind(checkbox, { key: binding, mode: "checked" })` 双向绑定，18398–18400），否则 onchange 直调 `onChange(isChecked)`。外层 `label.fc2-enh-checkbox-label[for=set-id]` 内 `span.fc2-enh-checkbox-text` |
| `FormRow` | 18404–18413 | `({ label, children, className = "" })` → `div.fc2-enh-form-row <className>`，label 存在时前置 `label.fc2-enh-label`；children 支持数组展开 |
| `CheckboxRow` | 18414–18419 | 复用 `Checkbox`，把其 className 追加 `fc2-enh-form-row checkbox <className>`（即复选框自身即一行） |
| `Button` | 18422–18444 | `({ text, onClick, className = "", icon, title, disabled, style })` → `button.fc2-enh-btn <className>`，`title`、`disabled` 显式赋值；onclick 里若返回 Promise 则 `.catch(err => Logger.error("UI","Button action error",err))`（**吞掉异步异常，避免未处理拒绝**）；图标经 `resolveIcon$1`（字符串走 `UIUtils.icon`，否则原样），文本包 `span.fc2-btn-text`；`style` 用 `Object.assign` |
| `Input` | 18446–18486 | `({ id, type, value, placeholder, validator, onChange, controller, binding })`。**`type==="number"` 时实际渲染 `type="text"` + `inputMode="numeric"` + `pattern="[0-9]*"`**（绕过浏览器数字输入行为）；`id="set-"+id`，class `fc2-enh-input`，`autocomplete="off"`，`spellcheck=false`。oninput：先跑 validator（不合法加 `.invalid` 并设 `title = result.error \|\| "Invalid input"`，合法移除），无 controller/binding 时调 `onChange(newValue)`。有 controller+binding → `controller.bind(input, { key, mode:"value", onChange })` |
| `Select` | 18488–18521 | `({ id, options, value, onChange, controller, binding })` → `select#set-<id>.fc2-enh-select`，options `[{value,label}]`，选中态 `opt.value === value`（`value===undefined` 时全不选中）；绑定方式同 Input（`mode:"value"`） |
| `Card` | 18524–18545 | `({ title, subtitle, icon, children, className = "", collapsed, dataGroupKey })` → `div.fc2-panel-card [is-collapsed] <className>`，带 `data-settings-group = dataGroupKey`（折叠/聚光全靠此属性）；头部 `h4.fc2-panel-card-heading` 内 icon + `span.fc2-card-title` + **subtitle 被渲染了两次（18539–18540 行重复，属实现缺陷）**；主体 `div.fc2-panel-card-body` |
| `StatItem` | 18547–18562 | `({ id, label, value, unit })` → `div.fc2-stat-item`（`div.fc2-stat-label` + `div.fc2-stat-value`，id 为 `stat-<id>`）。value 为 HTMLElement 时 appendChild（可动态刷新），否则 `String(value)`；有 unit 追加 `span.fc2-stat-unit` |
| `PasswordInput` | 18564–18579 | 组合 `Input({...props, type:"password"})` + `button.fc2-input-toggle`，切换 `input.type` 在 password/text 间并换图标（`IconEye` ↔ `IconEyeSlash`，`renderToggleIcon(isPassword)` 18564）；外层 `div.fc2-input-group` |
| `ColorPicker` | 18581–18612 | `({ id, options, controller, binding, onChange })` → `div.fc2-color-picker#id`，每个色块 `button.fc2-color-option`，`dataset.value`、`title = option.label`、`style["--option-color"] = option.value`（CSS 变量驱动色块）。点击 → `updateSelection(value)`（给匹配项加 `is-active`）→ **无条件 `State.proxy[binding] = value`**（18599–18601，未判空 binding）→ `onChange?.(value)`。controller+binding 时用 `State.proxy[binding]` 初始化并 `controller.listen(binding, updateSelection)` |

### 5.2 Data 页辅助纯函数 18614–18706

- `BACKUP_IMPORT_ERROR_TRANSLATION_KEYS` 18614–18620：5 个错误码 → i18n 键
  - `invalid_json` → `backupImportErrorInvalidJson`
  - `invalid_payload` → `backupImportErrorInvalidPayload`
  - `unsupported_version` → `backupImportErrorUnsupportedVersion`
  - `read_failed` → `backupImportErrorReadFailed`
  - `apply_failed` → `backupImportErrorApplyFailed`
- `buildStoragePreviewEntries(textValue, tags = [])` 18621–18624：按 `/\r?\n/` 切分并过滤空行，`[...tags, ...lines]`。
- `shouldConfirmDestructiveAction(confirmDialog, confirmResetMessage, confirmDestructiveMessage)` 18625：**两次确认**串联（`confirm(重置库) && confirm(危险操作)`）。
- `buildDebugEnvPayload(input)` 18626–18636：`JSON.stringify({ version, ua, url, syncMode, debugMode }, null, 2)`（2 空格缩进）。
- `getBackupImportErrorTranslationKey(errorCode)` 18637；`buildBackupImportErrorMessage(errorCode, translate)` 18638。
- `capitalize(value)` 18640：首字母大写（空值原样返回）。
- `formatDataTabLastSync(rawValue, neverLabel, formatter = value => new Date(value).toLocaleString())` 18641–18653：null/undefined/`""`/等于 neverLabel → neverLabel；number → 有限则格式化否则 neverLabel；字符串 `Date.parse` 为 NaN 则**原样返回该字符串**，否则格式化。
- `buildDataTabSyncViewModel(syncMode, syncStatus, translate, lastSyncDisplay, syncResult)` 18654–18671：modeLabel 三态映射（`webdav`→`syncModeWebDAV`、`supabase`→`syncModeSupabase`、其余→`syncModeNone`）；`resultSummary = syncResult?.summary ? " · " + summary : ""`；`syncMode==="none"` → `{ modeLabel, statusLabel: modeLabel, detail: "labelLastSync: xx · summary", tone:"idle" }`；否则 `statusLabel = capitalize(syncStatus)`、`tone = syncStatus`。
- `buildSyncResultPanelViewModel(syncResult, neverLabel, translate, formatter)` 18672–18695：无结果 → `{ title: syncLatestTitle, summary: syncLatestEmpty, completedAt: neverLabel, conflictText:"", conflictStats:[] }`；有 conflict 时三条统计（`syncConflictLocalNewer` / `syncConflictRemoteNewer` / `syncConflictMerged`，各带 `{count}`）；`detailText = errorMessage || conflict.explanation || ""`；summary 优先 `detailSummary`。
- `buildBackupDiffLines(diff, translate)` 18696–18706：三行基础（`backupSettingsAdded` / `backupSettingsChanged` / `backupHistoryRows`，均带 `{count}`），`settingsChanged` 非空时追加 `backupChangedKeys`（`join(", ")`）。

---

## 6. Data 标签页 18708–19355

### 6.1 存储/备份动作工厂（18708–18800）

- `showImportError(message)` 18708–18710：`Toast.show(message || t("alertImportError"), "error")`。
- `createDestructiveHandler(action, successMessage, render, confirmDialog)` 18711–18718：**双重确认** `confirmResetDatabase` + `confirmDestructiveAction`，通过则 `await action()` → Toast success → `render("data")` 重渲染。
- `createImportHandler({ setPreview, pickBackupFile, confirmDialog, reloadPage })` 18719–18752：
  1. `pickBackupFile()`，无文件返回
  2. `BackupService.previewImportDetailed(file)`；失败 → 错误码（默认 `"invalid_payload"`）翻译 → `setPreview(err, [t("labelError")])` + Toast error
  3. 成功 → `buildBackupDiffLines` 生成 tags、`formatBackupImportDiff(preview.diff, t)` 生成正文 → `setPreview`
  4. 二次确认 `confirm(backupImportConfirm + "\n\n" + previewText)`（**字符串内真实换行拼接**）
  5. `BackupService.importDataDetailed(file)`；失败 → 错误码（默认 `"apply_failed"`）→ 预览 + Toast
  6. 成功 → Toast `t("alertImportSuccess")`；`setTimeout(reloadPage, TIMING.RELOAD_DELAY_NORMAL)`，该常量 **1500 ms**（177 行）
- `createExportHandler()` 18753–18760：`BackupService.exportData()` 失败 → `showImportError()`；成功 → Toast `t("backupExportSuccessPlain")`。
- `createStorageSectionActions({ render, setPreview, pickBackupFile, confirmDialog, reloadPage, copyText })` 18761–18800，返回 6 个 handler：
  - `handleExport` = 导出
  - `handleImport` = 导入
  - `handleClearCache` = 危险操作 `Repository.cache.clear()`，成功 Toast `t("alertCacheCleared")`
  - `handleClearHistory` = 危险操作 `HistoryService.clear()`，成功 Toast `t("alertHistoryCleared")`
  - `handleToggleDebugMode`：取反 `State.proxy.debugMode` → Toast info（`alertDebugOn` / `alertDebugOff`）→ `render("data")`
  - `handleCopyEnv`：`buildDebugEnvPayload({ version: SCRIPT_INFO.VERSION, ua: navigator.userAgent, url: location.href, syncMode, debugMode })` → `copyText` → Toast `t("alertLogsCopied")`
- `createBackupFilePicker()` 18802–18806：动态建 `input[type=file][accept=".json"]`，`onchange` resolve 首个文件（取消则 null），立即 `click()`。

### 6.2 `buildStorageSection(render)` 18807–18872

- 预览容器 `div.fc2-backup-preview-lines`；`setPreview(textValue, tags)`：清空后按 `buildStoragePreviewEntries` 生成 `div.fc2-backup-preview-line`；空则 `display:"none"`，否则 `"flex"`。
- 接线：`confirmDialog = message => confirm(message)`、`reloadPage = () => location.reload()`、`copyText = text => void navigator.clipboard.writeText(text)`。
- 卡片：`Card({ title: t("groupDataManagement"), icon: IconDatabase })`，children：
  - `div.fc2-grid-actions` 四个按钮：清缓存（`danger ghost`）、清历史（`danger ghost`）、导出（`IconFileExport`）、导入（`IconFileImport`）
  - `div.fc2-sync-result-panel` 包住预览容器
  - `FormRow({ label: t("labelDebugMode") })` 内 `div.fc2-input-group`：调试开/关切换按钮（文案 `statusDebugOn`/`statusDebugOff`，开时加 `primary`）+ 复制环境按钮（`IconSliders`，`btnCopyEnv`）

### 6.3 同步状态卡片 18874–18977

- `createSyncStatusElements(render)` 18874–18903：构造
  `span.fc2-sync-status-pill.idle`、`span.fc2-sync-summary-title`、`span.fc2-sync-summary-detail`（`labelLastSync: labelNever`）、`div.fc2-sync-result-summary`（`syncLatestEmpty`）、`div.fc2-label-dim`（resultMeta）、`div.fc2-label-dim`（conflictHint = `syncNoConflictYet`）、`div.fc2-sync-conflicts-list`；组装 `div.fc2-sync-result-panel` > `div.fc2-sync-summary`(pill + `div.fc2-sync-summary-copy`(title, detail)) + `div.fc2-sync-result-body`(summary, meta, hint, stats) + `div.fc2-portal-actions`（按钮「调试日志」→ `render("debug")`）。返回 8 项句柄。
- `createSummaryRefresher(ui, getLastSyncDisplay)` 18904–18926：每次刷新重算两个 view model，写 `statusPill.className = "fc2-sync-status-pill " + tone`、pill 文案=statusLabel、title=modeLabel、detail；resultMeta = `syncCompletedAt: <completedAt>`；conflictHint 空则回 `syncNoConflictYet`；conflictStats 清空后逐行 append `div.fc2-label-dim`。
- `buildSyncModeRow(ctrl, render)` 18927–18940：`Select#syncMode`，选项 `none`/`webdav`/`supabase`（标签 `syncModeNone`/`syncModeWebDAV`/`syncModeSupabase`），`onChange: () => render("data")`（切模式立即重渲染以显示对应 provider 卡片）。
- `buildSyncIntervalRow(ctrl)` 18941–18956：`Select#syncInterval`，选项值 `"0"`(关闭)、`"2"`、`"5"`、`"10"`、`"30"`（分钟）、`"-1"`(手动，`syncIntervalManual`)，对应键 `syncInterval0/2/5/10/30/Manual`。
- `buildSyncSettingsRows(ctrl, render)` 18957–18963：模式行恒有；**`syncMode !== "none"` 才追加间隔行**。
- `buildSyncConfigSection(ctrl, render, lifecycle, getLastSyncDisplay)` 18964–18977：创建 UI + refresher，`lifecycle.addCleanup(State.on("syncStatus"/"syncMode"/"lastSyncResult", refresh))` 三处订阅 → 立即 `refresh()`；`Card({ title: t("syncStatus"), icon: IconLink })`。

### 6.4 同步按钮组与 provider 卡片 18979–19213

- `createProviderActionRow(actions)` 18979：`div.fc2-card-actions`。
- `createSyncStatusSection({ lastSyncText, diagnosticText, actions })` 18980–18984：`div.fc2-auth-section`(两段文本 + 按钮行)。
- `createStandardSyncButtons({ syncLabel, forcePushLabel, forcePullLabel, onSync, onForcePush, onForcePull, confirmDestructive })` 18985–19022：
  - 「同步」(primary)
  - 「强制推送」(danger ghost)，点击先 `confirmDestructive("push")`
  - 「强制拉取」可选（仅当 `forcePullLabel && onForcePull`），先 `confirmDestructive("pull")`
- `toErrorMessage(error)` 19024–19037：取 `error.message` / `String(error)`；若 `error.response` 为字符串则尝试 `JSON.parse`，有 `message` 时拼成 `"message (hint)"`；解析异常直接返回原 message。
- `getSyncProviderDiagnostic(mode, syncResult)` 19038–19049：`syncResult.mode !== mode` → `""`；`status==="error"` → `errorMessage || summary`；`status==="conflict"` → `conflict.explanation || summary`；否则 `""`。
- `confirmDestructiveSyncAction(mode)` 19051–19054：`mode==="push"` → `confirm(t("alertPushAllQuery"))`，否则 `alertPullAllQuery`。
- `runDataTabSyncAction(action)` 19056–19064：`await action()`；异常 → Toast error `"<labelError>: <msg>"`，**`duration: 1e4`（10000ms）**（错误提示停留 10 秒）。
- `createSyncStatusSummary(provider, lifecycle, getLastSyncDisplay)` 19065–19081：`p.lastSyncText`（`labelLastSync: …`）与空 `p.diagnosticText`；`refreshStatus()` 重算两者，诊断为空时 `display:"none"`；订阅 `syncStatus`、`lastSyncResult`。
- `handleSupabaseConnectAndSync(render)` 19083–19107：先 `Logger.debug("DataTab", ...)`（记录 url、是否有 key/email/pass 的布尔）；URL/Key 缺失 → `throw new Error(t("alertSbUrlRequired"))`；若 email+password 齐全 → `await SyncService.login(email, password)` + Toast `alertSyncAccountConnected` + `render("data")`；最后 `await SyncService.performSync(true)`；异常 → `Logger.error` + Toast（duration 1e4）。
- `createSupabaseActionButtons(render)` 19108–19131：`btnConnectAndSync`(primary) + 标准组（`btnSyncNow` / `btnForceSync` / `btnPullSync`，分别映射 `performSync(true)`、`forceFullSync(true)`、`forcePullSync(true)`）+ `btnLogout`(danger) → `SyncService.logout()` 后 `render("data")`。
- `buildSupabaseSection(ctrl, render, lifecycle, getLastSyncDisplay)` 19132–19161：`Card({ title: t("labelSupabaseSync"), icon: IconRotate })`，字段：`supabaseUrl`(url)、`supabaseKey`(PasswordInput)、`supabaseEmail`(email)、`supabasePassword`(PasswordInput)，再拼 `createSyncStatusSection`。
- `buildWebDAVSection(ctrl, lifecycle, getLastSyncDisplay)` 19163–19213：`Card({ title: t("groupWebDAV"), icon: IconServer })`，字段：`webdavUrl`(url，placeholder `https://...`)、`webdavUser`(text)、`webdavPass`(PasswordInput)；按钮：`btnWebDAVTest`（`SyncService.testWebDAV()` → Toast `alertWebDAVSuccess`/`alertWebDAVError`）、`btnWebDAVSync`、`btnForceSync`（无强制拉取）。

### 6.5 抓取源诊断 `buildSystemDiagnosisSection()` 19215–19275

- `targets`（三个，id/label/url 硬编码）：
  - `sukebei` — `https://sukebei.nyaa.si` — `t("scraperTargetSukebei")`
  - `fd2` — `https://fd2ppv.cc` — `t("scraperTargetFd2")`
  - `paipancon` — `https://paipancon.com` — `t("scraperTargetPaipancon")`
- `createStatusRow(label, id, url)` 19222–19240：`div.fc2-scraper-row` > `div.scraper-info`(`span.scraper-label` + `a.scraper-url.micro-link`，`target="_blank" rel="noopener noreferrer"`，内容为 `IconLink`) + `span.status-indicator.loading`（初始文案 `scraperStatusLoading`）；元素存入 `statusMap[id]`。
- `runTest()` 19241–19254：**串行 for-of** 依次 `await ScraperService.testHealth(target.id)`，结果映射 class 与文案：
  - `"ok"` → `status-indicator ok` + `scraperStatusOk`
  - `"cf"` → `scraperStatusCF`
  - `"429"` → `scraperStatus429`
  - 其它 → `scraperStatusError`
- 卡片：`Card({ title: t("groupScraperDiagnosis"), icon: IconVial })`，含 `div.fc2-scraper-list` 与按钮 `btnTestScrapers`（`IconPlay`）。

### 6.6 数据概览 `buildDataOverviewSection(lifecycle)` 19277–19319

- 两个占位 `span` 初值 `t("labelLoading")`；`disposed` 标志防 dispose 后写 DOM。
- `loadCounts()` 19281–19300：`Promise.all([Repository.db.cache.count(), Repository.db.history.where("is_deleted").equals(0).count()])`（Dexie 表 `cache` / `history`，历史只计 `is_deleted === 0`）；成功写数字，异常 `Logger.error("DataTab", ...)` 并写 `"--"`。
- 订阅 `AppEvents.COLLECTION_UPDATED` 与 `AppEvents.HISTORY_CHANGED` 触发重算；`lifecycle.addCleanup(() => disposed = true)`；立即执行一次。
- 卡片：`Card({ title: t("tabStatistics"), icon: IconServer })` + `div.fc2-settings-card-grid.fc2-data-overview-grid` 内两个 `StatItem`（`labelCacheManagement`、`labelHistoryManagement`）。

### 6.7 页面装配 `renderDataTab(_shadow, render)` 19321–19349

- 模块级 `const lifecycle$1 = new TabLifecycle()`（19321）。
- `getLastSyncDisplay()` 19322–19325：`GM_getValue(STORAGE_KEYS.LAST_SYNC_TS, t("labelNever"))`（键 `"last_sync_ts"`，78 行），经 `formatDataTabLastSync` 格式化；`GM_getValue` 不存在时直接返回 never。
- 渲染流程 19326–19346：
  1. `lifecycle$1.reset()` 取新 ctrl
  2. `consumePendingSettingsNavigationIntent("data")`；`prioritizeSync = intent?.presetKey === "sync-center"`（**导航意图决定首屏把同步卡排最前**）
  3. 构造 overview / storage / syncConfig 三块
  4. `providerSections`：**仅当 `syncMode` 匹配才实例化** webdav / supabase 卡片（否则 `null`）
  5. 顺序：`prioritizeSync` → `[syncConfig, overview, storage, diagnosis, ...providers]`；否则 `[overview, storage, diagnosis, syncConfig, ...providers]`
  6. 根节点 `div.fc2-data-container[data-intent-focus=<presetKey 或 "">]`，`filter(s => s !== null)`
- `onUnmount$2()` 19347–19349：`lifecycle$1.dispose()`。
- 导出：`const DataTab = Object.freeze({ onUnmount, renderDataTab })`（19351–19355，带 `Symbol.toStringTag = 'Module'`）。

---

## 7. Settings 标签页 19357–19755

### 7.1 搜索/折叠/聚光/门户辅助函数 19357–19403

| 函数 | 行号 | 行为 |
|---|---|---|
| `normalizeSettingsSearchQuery(value)` | 19357 | `value.trim().toLowerCase()` |
| `SETTINGS_GROUP_KEYS` | 19358 | `["appearance", "filters", "enhancements", "card-actions", "portals"]` —— **5 个分组键**（与 Card 的 `data-settings-group` 对应） |
| `getCollapsedSettingsGroups(collapsedGroups)` | 19359 | 用固定顺序过滤传入数组（保证稳定顺序、剔除未知键） |
| `applySettingsCollapsedGroups(grid, collapsedGroups)` | 19360–19373 | 遍历 `[data-settings-group]` 卡片：切 `is-collapsed`；其 `.fc2-card-collapse-toggle` 同步 `is-collapsed` 并设 `aria-expanded = String(!isCollapsed)` |
| `applySettingsGroupSpotlight(grid, groupKeys)` | 19374–19380 | 给命中组的卡片加 `is-home-spotlight`（从主页快捷入口跳来时高亮） |
| `getNextEnabledPortals(currentEnabled, portalId, checked)` | 19381–19390 | 勾选且未含 → push；未勾选 → filter 掉；返回**新数组**（不变更入参） |
| `getAllPortalIds(portals)` | 19391 | `portals.map(p => p.id)` |
| `syncPortalGridState(portalGrid, enabled)` | 19392–19403 | 遍历 `.portal-item`，读 `data-portal-id`，切 `active` 类并同步内部 `input.checked`（`instanceof HTMLInputElement` 校验） |

### 7.2 选项常量 19405–19432

- `previewModeOptions` 19405–19408：`static`(`previewModeStatic`) / `hover`(`previewModeHover`)。
- `cardDensityOptions` 19409–19413：`minimal`(`cardDensityMinimal`) / `balanced`(`cardDensityBalanced`) / `immersive`(`cardDensityImmersive`)。
- `accentColorOptions` 19414–19422（**7 色，值为十六进制，经 CSS 变量 `--option-color` 渲染色块**）：
  - `#ffffff` `accentColorDefault`
  - `#cba6f7` `accentColorPurple`
  - `#f5c2e7` `accentColorPink`
  - `#89b4fa` `accentColorBlue`
  - `#a6e3a1` `accentColorGreen`
  - `#fab387` `accentColorOrange`
  - `#f9e2af` `accentColorGold`
- `languageOptions` 19423–19428：`auto`(`langAuto`) / `zh-CN`(`langZh`) / `en-US`(`langEn`) / `ja-JP`(`langJa`)。
- `gridColumnOptions` 19429–19432：`0..6` 映射为字符串，`0` 标签 `t("labelDefault")`，其余为数字字符串。

### 7.3 卡片动作布局卡 19434–19478

- `DEFAULT_CARD_PRIMARY_ACTIONS` 19434：`["id", "viewed", "magnet", "external"]`（**默认只开 4 个**，而 State 初始值 `cardPrimaryActions` 为 6 个，见 1582 行 `["id","viewed","play","preview","magnet","external"]`，两处默认不一致）。
- `getCardPrimaryActions()` 19435–19438：`Array.isArray(State.proxy.cardPrimaryActions)` 才用，否则回退上述 4 项。
- `toggleCardPrimaryAction(action, checked)` 19439–19443：勾选 → `Array.from(new Set([...current, action]))` 去重追加；取消 → filter；写回 `State.proxy.cardPrimaryActions = [...next]`（新数组以触发变更）。
- `createCardActionLayoutCard(ctrl)` 19444–19478：6 个可选项 `id/viewed/magnet/play/preview/external`（`cardActionId/Viewed/Magnet/Play/Preview/External`）；每项一行 `CheckboxRow({ id: "card-action-" + key })`，onChange → `toggleCardPrimaryAction`；同时 `ctrl.listen("cardPrimaryActions", ...)` 反写 `input.checked`（外部变更同步）。卡片：`Card({ title: t("groupCardActions"), icon: IconGear, className: "is-advanced", dataGroupKey: "card-actions" })`，前置提示 `div.fc2-enh-hint.dim`（`cardActionDirectHint`），复选框放在 `div.fc2-settings-card-grid`。

### 7.4 过滤卡 `createFilterCard(ctrl)` 19479–19498

`Card({ title: t("groupFilters"), icon: IconFilter, dataGroupKey: "filters" })`，三个 `CheckboxRow`（全部走 controller 双向绑定）：
- `hideNoMagnet` → `t("optionHideNoMagnet")`
- `hideCensored` → `t("optionHideCensored")`
- `hideViewed` → `t("optionHideViewed")`

### 7.5 外观卡 `createAppearanceCard(ctrl)` 19499–19548

`Card({ title: t("groupAppearance"), icon: IconPalette, dataGroupKey: "appearance" })`，5 个 `FormRow`：
1. `labelPreviewMode` → `Select#previewMode`(binding `previewMode`)
2. `labelGridColumns` → `Select#gridColumns`，**binding 是 `userGridColumns`**，`onChange: value => CoreEvents.emit(AppEvents.GRID_CHANGED, Number(value))`
3. `labelCardDensity` → `Select#cardDensity`(binding `cardDensity`)
4. `labelAccentColor` → `ColorPicker#accentColor`(binding `accentColor`)
5. `labelLanguage` → `Select#language`(binding `language`)

### 7.6 增强/数据历史卡与高级块 19549–19629

- `createAdvancedFeatureBlock(ctrl)` 19549–19587：`div.fc2-settings-advanced-block`，标题 `div.fc2-settings-advanced-label`（`settingsAdvancedSection`），内 `div.fc2-settings-card-grid` 五个 `CheckboxRow`：`enableActressName`、`loadExtraPreviews`、`showViewedBtn`、`showIdBadge`、`supjavSortByViews`。
- `createFeatureCard(ctrl)` 19588–19629：`Card({ title: t("groupDataHistory"), icon: IconClockRotateLeft, dataGroupKey: "enhancements" })`，主网格 5 个 `CheckboxRow`：`enableMagnets`、`enableExternalLinks`、`replaceFc2Covers`、`enableQuickBar`、`enableHistory`，后接 `createAdvancedFeatureBlock(ctrl)`。

### 7.7 门户卡 19630–19688

- `createPortalsCard({ portalGrid, portals, onPortalSelectionChange })` 19630–19656：`Card({ title: t("groupExternalPortals"), icon: IconLink, className: "is-advanced", dataGroupKey: "portals" })`；`div.fc2-portal-actions` 内两个 `ghost micro` 按钮：全选 → `onPortalSelectionChange(getAllPortalIds(portals))`、全不选 → `onPortalSelectionChange([])`；再放 `portalGrid`。
- `createPortalGridItem(portal, onPortalSelectionChange)` 19658–19677：`label.portal-item[data-portal-id][active?]`，内含 `input[type=checkbox]`（onchange → `onPortalSelectionChange(getNextEnabledPortals(State.proxy.enabledPortals || [], portal.id, checked))`）+ `span` 门户名。
- `createPortalGrid(ctrl, portals, onPortalSelectionChange)` 19678–19688：`div.portal-grid`；`ctrl.listen("enabledPortals", v => syncPortalGridState(portalGrid, v || []))`。

### 7.8 两栏布局 `createSettingsTabGrid(...)` 19690–19711

```
div.fc2-settings-grid
├── div.fc2-settings-grid-main : createAppearanceCard → createFilterCard → createFeatureCard
└── div.fc2-settings-grid-side : createCardActionLayoutCard → createPortalsCard
```
即左主栏 3 卡（外观/过滤/增强），右侧栏 2 卡（卡片动作/门户）。

### 7.9 `renderSettingsTab()` 19713–19749

1. `lifecycle.reset()` 取 ctrl（模块级 `const lifecycle = new TabLifecycle()`，19713）。
2. `consumePendingSettingsNavigationIntent("settings")` → `spotlightGroups = resolveSettingsFocusGroupsFromIntent(intent)`。
3. `initialQuery = normalizeSettingsSearchQuery(State.proxy.settingsSearchQuery || "")` 并写回 State —— **但本区间并未渲染任何搜索输入框，该值只做归一化后即闲置（疑似预留/死代码）**。
4. `portals = PortalService.getAllPortals()` → `createPortalGrid(ctrl, portals, updateEnabledPortals)`。
5. `updateEnabledPortals(ids)` 19714–19717：`State.proxy.enabledPortals = ids` + **`PortalService.clearCache()`**（门户过滤缓存失效）。
6. 组装 grid → 根节点 `div.fc2-settings-tab`，className 模板为 `` `fc2-settings-tab ${"is-advanced-visible"}` ``（19735，**常量表达式，条件分支已退化为恒真**）；带 `data-intent-focus`。
7. 若有 spotlight 组 → 清空 `State.proxy.settingsCollapsedGroups = []`（全部展开以便高亮）。
8. `applySettingsCollapsedGroups(grid, State.proxy.settingsCollapsedGroups || [])` + `applySettingsGroupSpotlight(grid, spotlightGroups)`。
- `onUnmount$1()` 19747–19749 → `lifecycle.dispose()`；导出 `SettingsTab`（19751–19755）。

---

## 8. Debug 标签页 19757–19917

- `downloadJsonFile(filename, payload)` 19757–19768：`new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })` → `URL.createObjectURL` → 临时 `a.download` + `click()`；**100ms 后** revoke + 移除节点。
- `createDefaultDebugLogFilters()` 19770–19776：`{ [ERROR]: true, [WARN]: true, [INFO]: true, [DEBUG]: false, [TRACE]: false }`（**默认只显示 ERROR/WARN/INFO**）。
- `filterDebugLogs(entries, activeFilters, traceId)` 19777–19784：`traceId?.trim()` 归一；`matchesLevel = !!activeFilters[entry.level]`；`matchesTraceId = !normalizedTraceId || entry.traceId === normalizedTraceId`；两者与。
- `formatDebugClipboardText(entries)` 19785–19788：每行 `[timestamp] [LEVEL xN] [module] message`（`count > 1` 才加 ` xN`），`join("\n")`。
- `createDebugLogItem(entry)` 19790–19822：`div.fc2-log-item.level-<levelName 小写>`，内含 `span.fc2-log-time`、`span.fc2-log-level`（含 ` xN`）、`span.fc2-log-module`、`span.fc2-log-msg`，有 `traceId` 时 `span.fc2-log-trace`（`#traceId`）；有 `entry.data` 时追加 `button.fc2-log-payload-toggle`（`IconDatabase` + `t("debugPayload")`）与默认 `display:none` 的 `pre.fc2-log-payload`（`JSON.stringify(data, null, 2)`），点按钮切换 display。
- 模块级状态 19824–19827：`container`、`listContainer`、`traceFilterInput`、`activeFilters = createDefaultDebugLogFilters()`。
- `getTraceId()` 19828：`traceFilterInput?.value.trim() || ""`。
- `getFilteredLogs()` 19829–19832：`exportLogHistory({ traceId: traceId || undefined })` → `filterDebugLogs(...)`。
- `refresh()` 19833–19837：清空 listContainer，`getFilteredLogs().reverse()`（**倒序 = 最新在上**）逐条 append。
- `downloadLogs(sanitized)` 19838–19842：`exportLogHistory({ sanitized, traceId })` → `downloadJsonFile("fc2-debug.json", payload)`。
- `renderDebugTab()` 19843–19906：
  - `consumePendingSettingsNavigationIntent("debug")`
  - `traceFilterInput = input.fc2-enh-input`，placeholder `debugTraceIdPlaceholder`，oninput → `refresh()`
  - 头区 `div.fc2-debug-header`：
    - `div.fc2-debug-actions` 三按钮：复制全部（`IconMagnifyingGlass` + `btnCopyAll`，写 `formatDebugClipboardText(getFilteredLogs())`，Toast `alertLogsCopied`）、导出 JSON（`debugExportJson` → `downloadLogs(false)`）、清空日志（`btnClearLogs`，danger → `Logger.clear()` + refresh + Toast `alertLogsCleared`）
    - `div.fc2-debug-filters`：`span.fc2-label-dim`(`labelLogFilters`) + trace 输入 + **5 个级别 Checkbox**（顺序 `ERROR, WARN, INFO, DEBUG, TRACE`，label 取 `LogLevel[level]`，onChange 写 `activeFilters[level]` 并 refresh）
  - 列表容器：`div#<DOM_IDS.LOG_LIST>.fc2-log-list-container`（id 值 **`"debug-log-list"`**，123 行）
  - 立即 `refresh()`；根节点 `div.fc2-debug-container[data-intent-focus]`
- `onUnmount()` 19907–19911：三个模块级引用置 null（`activeFilters` **不重置**，跨次打开保留筛选）。
- 导出 `DebugTab`（19913–19917）。

---

## 9. About 标签页 19919–19964 / 文件收尾 19966

- `safeContent(htmlStr, className)` 19919：`h("div", { className, innerHTML: htmlStr })` —— **唯一使用 innerHTML 的渲染路径**，供 i18n 富文本（帮助/免责声明）使用。
- `renderAboutTab()` 19920–19959：
  - `div.fc2-about-header`：`h2` = `SCRIPT_INFO.NAME`、`div.fc2-version-badge` = `v${SCRIPT_INFO.VERSION}`、`p.fc2-about-desc` = `t("aboutDescription")`
  - `Card({ title: t("aboutHelpTitle"), icon: IconCircleInfo })` → `safeContent(t("aboutHelpContent"), "fc2-about-content")`
  - `Card({ title: t("tabDmca"), icon: IconTriangleExclamation, className: "warning" })` → `safeContent(t("dmcaContent"), "fc2-about-content dmca")`
  - `div.fc2-about-footer`：`a.fc2-link`（`href = SCRIPT_INFO.GREASYFORK_URL`、`target="_blank"`、`rel="noopener noreferrer"`，文案 `labelGreasyFork`）+ `span.dim`(" | ") + `span.dim`(`aboutFooterTagline`)
- 导出 `AboutTab`（19961–19964）；19966 行 `})(Dexie);` 结束 IIFE（参数为 Dexie 库）。

---

## 10. 跨区间引用（理解本区间必需）

- **i18n 字典位置**：`enUS` 8415–8651、`jaJP` 8654–8890、`zhCN` 8893–9129（**各 236 个键**，三语键集一致）；`translations` 映射 9132–9136（`"zh-CN"`/`"en-US"`/`"ja-JP"`）；`baseTranslations` 9137；`DEFAULT_LOCALE = "en-US"`（834 行）；`resolveLocalePreference(preference, browserLocale = DEFAULT_LOCALE)` 862 行；`Localization` 对象 9141–9184（`t(key, params)` 用 `new RegExp("{"+k+"}","g")` 做占位替换，缺失键回退 DEFAULT_LOCALE，再回退 key 本身；另有 `register`/`deepMerge`/`resolvePath`）；`const t = (key, params) => Localization.t(key, params)` 9185。
- 本区间共引用 **157 个不同 i18n 键**（以 `t("…")` 统计，含少量 `t("data")`/`t("settings")`/`t("debug")` 误匹配的短串）。
- **设置面板控制器**（`SettingsPanelControllerImpl` / `createSettingsPanelController` / 单例 `SettingsPanel`）位于 17705–17920，其 `getTabsConfig()`（17598–17603）定义 4 个标签页：Data / Settings / Debug / About；`SETTINGS_PANEL_DEFAULT_TAB_ID = "data"`（17605）；`createErrorState(tabId)` 17612；`createLoadingOverlay()` 17606；`resolveTabEnterDelay(hasOldContent, hasCachedTab)` 17622（结合时用 `TIMING.UI_TRANSITION_FAST = 150ms`）；`pendingIntent` 机制 17685–17702（`consumePendingSettingsNavigationIntent` / `resolveSettingsFocusGroupsFromIntent`：`presetKey === "quick-preferences"` 时聚光 `["appearance","card-actions","enhancements"]`）。本区间的每个 tab 都通过它取导航意图。
- **DOM_IDS**：`SETTINGS_HOST = "fc2-enh-settings-host"`(120)、`SETTINGS_CONTAINER = "fc2-enh-settings-container"`(121)、`TAB_CONTENT = "tab-content-container"`(122)、`LOG_LIST = "debug-log-list"`(123)。
- **STORAGE_KEYS**（本区间用到的）：`LAST_SYNC_TS = "last_sync_ts"`(78)、`LAST_SETTINGS_TAB = "last_settings_tab"`(80)、`FAB_POSITION = "fab_pos_v2"`(90)；另有 `SETTINGS_SEARCH_QUERY`、`SETTINGS_COLLAPSED_GROUPS` 由 State 初始化处读取（1584–1585）。
- **TIMING**：`UI_TRANSITION_FAST = 150`(170)、`TOAST_DEFAULT_DURATION = 3000`(175，即 FAB 成功圆点存活时长)、`RELOAD_DELAY_NORMAL = 1500`(177)。
- **`h(tag, props, ...children)`** DOM 工厂在 1116 行；`UIHost.add()` 为悬浮层宿主；`Toast.show(text, type, {duration})` 三态 `info/success/warn/error`。

---

## 11. 关键魔法数字 / 默认值 汇总

| 值 | 位置 | 含义 |
|---|---|---|
| `3000`（`TIMING.TOAST_DEFAULT_DURATION`） | 17924 | FAB 同步成功绿点存活时长 ms |
| `20` / `40` | 17336 | FAB 默认锚点：右 20px、底 40px |
| `"fab_pos_v2"` | 90 / 17445 | FAB 位置 GM 存储键 |
| `5`（px） | 17415 | 拖拽位移判定阈值（区分点击/拖拽） |
| `20`（`targetMargin`） | 17429 | 吸边留白 px |
| `0.3s cubic-bezier(0.25, 0.8, 0.25, 1)` | 17435 | 吸边动画 |
| `300`（ms） | 17449 | 吸边动画后固化锚点的延时 |
| `1500`（`RELOAD_DELAY_NORMAL`） | 18751 | 备份导入成功后刷新延时 |
| `10000`（`1e4`） | 19061, 19104 | 同步失败 Toast 停留时长 ms |
| `100`（ms） | 19764 | 调试 JSON 下载后 revokeObjectURL 延时 |
| `-1/0/2/5/10/30` | 18946–18951 | 同步间隔选项（分钟，-1=手动，0=关闭） |
| `0..6` | 19429 | 网格列数选项，0=默认 |
| `#ffffff #cba6f7 #f5c2e7 #89b4fa #a6e3a1 #fab387 #f9e2af` | 19415–19421 | 7 个主题强调色 |
| `["id","viewed","magnet","external"]` | 19434 | 卡片主操作默认集（与 State 初始 6 项不一致） |
| `["appearance","filters","enhancements","card-actions","portals"]` | 19358 | 可折叠分组键白名单 |

---

## 12. 本区间 CSS 类名 / DOM 标识全量清单

**FAB**：`fc2-fab-container`、`fc2-fab-actions`、`fc2-fab-btn`、`fc2-fab-trigger`、`fc2-sync-dot`（+ 状态类 `syncing/success/error/idle…`）、`fc2-quickbar-host`、`active`、`visible`。

**批量栏**：`fc2-batch-bar`、`#fc2-batch-bar`、`batch-bar-count`、`batch-bar-actions`、`batch-btn`、`primary`、`accent`、`danger`、`is-visible`。

**控件库**：`fc2-enh-checkbox-label`、`fc2-enh-checkbox-text`、`fc2-enh-form-row`、`checkbox`、`fc2-enh-label`、`fc2-enh-btn`、`fc2-btn-text`、`fc2-enh-input`、`invalid`、`fc2-enh-select`、`fc2-panel-card`、`is-collapsed`、`fc2-panel-card-body`、`fc2-panel-card-heading`、`fc2-card-title`、`fc2-card-subtitle`、`fc2-card-collapse-toggle`、`fc2-stat-item`、`fc2-stat-label`、`fc2-stat-value`、`fc2-stat-unit`、`fc2-input-group`、`fc2-input-toggle`、`fc2-color-picker`、`fc2-color-option`、`is-active`（CSS 变量 `--option-color`）。

**Data 页**：`fc2-backup-preview-lines`、`fc2-backup-preview-line`、`fc2-grid-actions`、`fc2-sync-result-panel`、`fc2-sync-status-pill`、`fc2-sync-summary-title`、`fc2-sync-summary-detail`、`fc2-sync-result-summary`、`fc2-sync-conflicts-list`、`fc2-sync-summary`、`fc2-sync-summary-copy`、`fc2-sync-result-body`、`fc2-portal-actions`、`fc2-label-dim`、`fc2-auth-section`、`fc2-card-actions`、`fc2-scraper-row`、`scraper-info`、`scraper-label`、`scraper-url`、`micro-link`、`status-indicator`（+`loading/ok/cf/429/…`）、`fc2-scraper-list`、`fc2-settings-card-grid`、`fc2-data-overview-grid`、`fc2-data-container`。

**Settings 页**：`fc2-settings-grid`、`fc2-settings-grid-main`、`fc2-settings-grid-side`、`fc2-settings-tab`、`is-advanced-visible`、`is-advanced`、`is-home-spotlight`、`fc2-settings-advanced-block`、`fc2-settings-advanced-label`、`fc2-enh-hint`、`dim`、`portal-grid`、`portal-item`、`ghost`、`micro`、`warning`。

**Debug 页**：`fc2-debug-container`、`fc2-debug-header`、`fc2-debug-actions`、`fc2-debug-filters`、`fc2-log-list-container`、`fc2-log-item`、`level-error/warn/info/debug/trace`、`fc2-log-time`、`fc2-log-level`、`fc2-log-module`、`fc2-log-msg`、`fc2-log-trace`、`fc2-log-payload`、`fc2-log-payload-toggle`。

**About 页**：`fc2-about-tab`、`fc2-about-header`、`fc2-version-badge`、`fc2-about-desc`、`fc2-about-content`、`dmca`、`fc2-about-footer`、`fc2-link`。

**数据属性**：`data-settings-group`、`data-settings-category`、`data-intent-focus`、`data-portal-id`、`data-prop`、`data-title`、`data-base-title`、`data-tab`、`data-value`（色块）、`data-fc2-hide-viewed-count` / `data-fc2-hide-no-magnet-count` / `data-fc2-hide-censored-count`（body）。

---

## 13. 接口/外部 URL 清单（本区间）

| 用途 | URL | 行号 |
|---|---|---|
| 抓取源健康探测（Sukebei） | `https://sukebei.nyaa.si` | 19218 |
| 抓取源健康探测（FD2） | `https://fd2ppv.cc` | 19219 |
| 抓取源健康探测（Paipancon） | `https://paipancon.com` | 19220 |
| GreasyFork 项目页 | `SCRIPT_INFO.GREASYFORK_URL`（常量，About 页外链） | 19948 |
| Cloudflare 挑战 iframe 特征 | `iframe[src*="challenges.cloudflare.com"]` | 18329 |

同步相关网络调用均经 `SyncService`（`performSync/forceFullSync/forcePullSync/login/logout/testWebDAV`）与 `BackupService`（`previewImportDetailed/importDataDetailed/exportData`）封装，本区间不含直接 fetch。

---

## 14. 值得注意的实现事实（供产品文档引用）

1. **启动即中止条件**：检测到 Cloudflare 挑战页时脚本完全不初始化（18333–18336），只打一条 warn。
2. **FAB 位置记忆**：GM 键 `fab_pos_v2`，以「贴边锚点 + 边距」而非绝对坐标存储，因此窗口尺寸变化仍贴边；默认右下（右 20 / 底 40）；位置状态带版本号后缀 v2（旧键不兼容）。
3. **FAB 点击 vs 拖拽**：位移 > 5px 即视为拖拽，拖拽结束不会触发展开/收起。
4. **FAB 与面板互斥**：`PANEL_OPENED` 时 FAB 隐藏，`PANEL_CLOSED` 恢复（18080–18088）。
5. **同步成功绿点**：3 秒后自动熄灭，误差由 `remainingMs` 计算而非固定 setInterval。
6. **FAB 过滤按钮计数**：数字来自 body 上的 dataset（由过滤逻辑写入），标题格式「原标题 (N)」，同时更新 `title`/`aria-label` 以保证可访问性。
7. **批量拦默认隐藏**：仅「选择模式开启 + 选中数 > 0」双条件才显示。
8. **批量提取磁力是串行**且有全局 toast 占位提示（`batchExtractPlaceholder`），无进度百分比。
9. **危险操作双确认**：清缓存/清历史需连续两次 confirm（`confirmResetDatabase` + `confirmDestructiveAction`）；强制推送/拉取各一次 confirm。
10. **备份导入**：先 preview 出 diff（新增设置数/变更设置数/历史行数/变更键名列表）再确认，导入成功后 1.5s 自动刷新页面。
11. **设置页 5 分组 / 2 栏**：主栏外观+过滤+增强，侧栏卡片动作+门户；`portals` 与 `card-actions` 标记 `is-advanced`。
12. **分组折叠**持久化于 `settingsCollapsedGroups`，从快捷入口跳转时清空折叠并高亮指定组。
13. **Data 页 sync-center 意图**会把同步配置卡提到首位。
14. **调试日志默认过滤**只显示 ERROR/WARN/INFO，支持 traceId 精确过滤与复制/导出（`fc2-debug.json`）。已知缺陷：`Card` 的 subtitle 重复渲染（18539–18540）；`ColorPicker` 未判空直接写 `State.proxy[binding]`（18599–18601）；`renderSettingsTab` 中 search query 归一化后无 UI 消费（19722–19723）。
