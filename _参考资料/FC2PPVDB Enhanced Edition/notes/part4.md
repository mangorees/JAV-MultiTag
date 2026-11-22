# part4 — FC2PPVDB Enhanced Edition 精读笔记（L6001–L8000）

> 源文件：`D:\Software development\Tampermonkey Userscript\FC2PPVDB Enhanced Edition\FC2PPVDB Enhanced Edition.user.js`（19966 行）
> 本区间主题：**CSS 组件库尾部（设置面板/动作面板/工具栏/画廊/下拉/骨架/批量条）+ CSS 汇总器 + 主题检测服务 + Shadow DOM UIHost + 网格布局服务 + 列表数据归一化 + Dexie 持久层开头**。
> ⚠️ 重要修正：本区间 **不含设置项 schema，也不含 i18n 字典**。`settings()` 是纯 CSS 生成函数（设置面板样式），不是设置定义；i18n（`enUS`/`jaJP`/`zhCN`/`translations`）在 L8415+，设置默认值在 L1534 `createDefaultAppState`、L1604 `createStoredAppState`。

---

## 0. 本区间在文件结构中的位置

Vite 打包后的单文件，顶层是一个 IIFE 内的顺序声明。L1833 起是一整块「CSS 字符串工厂群」，到 L7377 结束，随后是服务类。本区间正好切在这块 CSS 工厂群的中后段：

```
L4958 settings()      ← 本区间从它的尾部开始（L6001 已在 .fc2-enh-settings-header 内）
L6114            settings() 结束（模板字符串收尾 `;）
L6116 actionsheet()
L6265 toolbar()
L6466 gallery()
L6627 common()
L6699 batch()
L6809 getComponentStyles()   ← 组件级总装
L6829 getMobileStyles()      ← 移动端覆盖层
L7251 getConsolidatedCss()   ← 全站总装 + 站点补丁
L7379 StyleService
```

CSS 工厂统一签名：`const xxx = (_C) => \`...\``，参数是 `Config.CLASSES`（`C`），用于把 JS 常量类名插值进选择器，避免硬编码。`_C` 前缀下划线表示本函数未使用该参数。

---

## 1. settings() 尾部：设置面板布局（L6001–L6114）

延续 L4958 的 `settings()`。本段是「设置面板内部骨架 + 关闭按钮 + 加载/错误态 + 移动端全屏化」。

### 1.1 布局链

| 行号 | 选择器 | 作用 |
|---|---|---|
| L6006–6011 | `.fc2-enh-settings-body` | `display:flex; flex:1; min-height:0; overflow:hidden` → 面板主体（左 tab 栏 + 右内容） |
| L6013–6020 | `.fc2-enh-settings-content-shell` | `flex:1; min-width:0; min-height:0; flex-direction:column; overflow:hidden` → 右侧内容外壳 |
| L6022–6031 | `.fc2-enh-settings-content` | `position:relative; flex:1; padding:0; overflow:hidden; display:flex; flex-direction:column`；背景 `linear-gradient(180deg, rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle)), transparent var(--fc2-layout-max-width))` ← **把布局宽度变量当渐变停止位复用**（怪异但有效：`--fc2-layout-max-width` 同时是长度令牌） |

### 1.2 `.close-btn`（L6033–6058）

- 尺寸 `var(--fc2-space-2xl)` 正方形，`padding:0`，透明背景，`color:var(--fc2-text-dim)`，`border-radius:var(--fc2-radius-sm)`。
- transition 显式列出 4 个属性（background-color / color / border-color / box-shadow），统一 `var(--fc2-motion-fast) var(--fc2-ease-standard)`。
- `:hover` → 背景 `--fc2-surface-item`、文字 `--fc2-text`、边框 `--fc2-border`。
- `:focus-visible` → `outline: calc(var(--fc2-border-width) * 2) solid var(--fc2-primary)`，`outline-offset: var(--fc2-space-xxs)`，另加 `box-shadow: var(--fc2-focus-ring)`。

### 1.3 加载 / 错误态（L6060–6093）

- `.fc2-loading-overlay`：纵向 flex 居中，`gap:var(--fc2-space-base)`，`height:100%`，`min-height:var(--fc2-layout-panel-min-height)`，文字色 `--fc2-text-dim`。
- `.fc2-loading-spinner`：宽高 `--fc2-space-xl`，`border: var(--fc2-border-width) solid var(--fc2-border)`，仅 `border-top-color:var(--fc2-primary)` 高亮 → 旋转动画 **`fc2-spin 0.8s linear infinite`**（关键帧定义在 L2392 `getAnimations`）。
- `.fc2-loading-text`：`font-size:var(--fc2-text-sm) !important; opacity:0.6`。
- `.fc2-error-state`：居中，`color:var(--fc2-danger)`，`font-size:var(--fc2-text-base) !important`。

### 1.4 移动端设置面板全屏（L6095–6113，`@media(max-width:768px)`）

- `.fc2-enh-settings-body { flex-direction:column }`；`.fc2-enh-settings-content-shell { order:1 }`（内容排在 tab 之后）。
- `.fc2-enh-settings-panel` 变成真全屏：`width:100vw; height:100dvh; top:0; left:0; border-radius:0; border:none; transform:none !important`。
- `.fc2-enh-settings-content` 开启原生滚动：`overflow-y:auto; -webkit-overflow-scrolling:touch; overscroll-behavior:contain`（防滚动穿透）。
- `.fc2-enh-settings-header { padding:0.85rem 1rem }` ← 硬编码 rem。

---

## 2. actionsheet()：移动端动作面板（L6116–6263）

注释头：`ACTION SHEET (MOBILE)`。

### 2.1 结构类

| 类名 | 行号 | 要点 |
|---|---|---|
| `.fc2-action-sheet-backdrop` | L6120–6129 | `position:fixed; inset:0; z-index:var(--fc2-z-actionsheet)`；默认 `opacity:0; visibility:hidden`；`will-change:opacity, visibility`；`pointer-events:auto` |
| `.fc2-action-sheet-backdrop.active` | L6131–6134 | `opacity:1; visibility:visible` |
| `.fc2-action-sheet` | L6136–6152 | 贴底抽屉：`left:0; right:0; bottom:0`；`transform:translateY(100%)`；`border-top-left/right-radius:var(--fc2-radius-xl)`；`z-index:calc(var(--fc2-z-actionsheet) + 1)`；`padding-bottom:calc(var(--fc2-space-lg) + env(safe-area-inset-bottom,0px))`（**iOS 安全区**）；`transition:transform var(--fc2-motion-slow) var(--fc2-ease-out)` |
| `.fc2-action-sheet.desktop` | L6154–6168 | 桌面改为居中弹窗：`top:50%; left:50%; width:var(--fc2-layout-actionsheet-width); max-width:90vw`；`transform:translate(-50%,-50%) scale(0.9)`；默认 `opacity:0; visibility:hidden; pointer-events:none` |
| `.fc2-action-sheet.active` | L6170–6172 | `transform:translateY(0)` |
| `.fc2-action-sheet.desktop.active` | L6174–6179 | `scale(1)` + 可见 + `pointer-events:auto` |
| `.fc2-action-sheet-header` | L6181–6187 | flex 两端对齐，padding `var(--fc2-space-md) var(--fc2-space-lg)`，下边框 |
| `.fc2-action-sheet-title` | L6189–6193 | `font-size:var(--fc2-text-lg) !important; font-weight:var(--fc2-font-semibold) !important` |
| `.fc2-action-sheet-close-btn` | L6195–6213 | 无边框纯文字 ×，`font-size:var(--fc2-text-xl) !important`，`line-height:1`；hover 变 `--fc2-text`；focus-visible 描边 |
| `.fc2-action-sheet-grid` | L6215–6222 | `grid-template-columns: repeat(auto-fill, minmax(calc(var(--fc2-space-2xl) + var(--fc2-space-2xl) + var(--fc2-space-sm) + var(--fc2-space-base)), 1fr))` ← 用 4 个间距令牌相加当最小列宽；`max-height:60vh; overflow-y:auto` |
| `.fc2-action-sheet-item` | L6224–6249 | 纵向图标+文字卡；`text-decoration:none!important; color:var(--fc2-text-dim)!important`；hover → 主色背景淡染、`border-color:var(--fc2-primary)`、`transform:translateY(calc(-1 * var(--fc2-space-xxs)))`；focus-visible 描边 |
| `.fc2-action-sheet-item .fc2-icon` | L6251–6254 | `font-size:var(--fc2-space-lg)`（图标字号复用间距令牌） |
| `.fc2-action-sheet-item span:last-child` | L6256–6262 | 标签单行省略：`font-size:var(--fc2-text-xs) !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%` |

---

## 3. toolbar()：播放器/详情页工具栏（L6265–6464）

注释头：`PLAYER TOOLBAR (DESKTOP)`。这是脚本「把宿主站点原生按钮重排成三段式工具栏」的核心样式。

### 3.1 外壳

- `.enh-toolbar`（L6270–6282）：`width:100%; max-width:min(100%, var(--fc2-layout-max-width)); margin:var(--fc2-space-md) auto; background:transparent!important; border:none!important; box-shadow:none!important; padding:0!important; overflow:visible; position:relative; z-index:var(--fc2-z-dropdown)`。
- `.enh-toolbar--detail`（L6284–6286）：`margin-top:var(--fc2-space-base)`。

### 3.2 三段网格 `info-area`（L6288–6303）

```css
.enh-toolbar .info-area { display:grid!important; grid-template-columns:auto 1fr auto!important; align-items:center!important; width:100%!important; padding:0!important; gap:var(--fc2-space-md)!important; }
```
- `[data-layout="without-actress"]` → `grid-template-columns:auto 1fr`（两列）。
- `[data-layout="with-actress"]` → `auto 1fr auto`（恢复三列）。
→ 说明工具栏 DOM 上用 `data-layout` 属性表达「有没有女优按钮」两种形态。

### 3.3 三段落位

- `.toolbar-section-controls`（L6305–6312）：`grid-column:1`，左对齐。
- `.toolbar-section-links`（L6314–6321）：`grid-column:3`，右对齐。
- `.btn-actress`（L6342–6360）：`grid-column:2; justify-self:center`；胶囊按钮：`height:var(--fc2-btn-height-md)!important`，`padding:0 var(--fc2-space-lg)!important`，`border-radius:var(--fc2-radius-full)!important`，`box-shadow:var(--fc2-shadow-sm)!important`，`backdrop-filter:blur(var(--fc2-blur))!important`（含 `-webkit-` 双写），`white-space:nowrap`，省略号，**`max-width:min(100%, 28rem)`**。

### 3.4 把宿主原生按钮组「胶囊化」

`.card-top-right-controls` 与 `.resource-links-container`（L6323–6340）被强制 `position:static!important`、横向不换行、`background:var(--fc2-surface-item)!important`、`border-radius:var(--fc2-radius-full)!important`、`height:var(--fc2-btn-height-md)!important`、`overflow:hidden!important`、`gap:0!important`、`backdrop-filter:blur(var(--fc2-blur))!important`。

子项 `.card-top-right-controls > *` / `.resource-links-container > *`（L6362–6378）：全部去壳（`background:transparent; border:none; border-radius:0; box-shadow:none; backdrop-filter:none; height:100%`），`padding:0 var(--fc2-space-md)!important`，`color:var(--fc2-text)!important`。

分隔线用「非最后一个加右边框」（L6389–6392）：`border-right: var(--fc2-border-width) solid rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle))`。
hover 统一 `rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle))`（L6394–6397）。

其他：
- `.resource-links-container > .icon-only`（L6380–6383）：`padding:0 var(--fc2-space-sm); width:var(--fc2-btn-height-lg)`。
- `.card-top-right-controls .fc2-id-badge`（L6385–6387）：`font-size:var(--fc2-text-sm)!important`。
- `.btn-actress:hover`（L6399–6403）：主色淡染 + `border-color:rgba(var(--fc2-primary-rgb), var(--fc2-opacity-10))` + `transform:translateY(calc(-1 * var(--fc2-border-width)))`。
- `.resource-links-container .magnet`（L6405–6412）：`animation:none!important; color:var(--fc2-primary)!important`；hover 背景 `--fc2-opacity-10`。

### 3.5 响应式三档

- `@media (max-width:920px)`（L6414–6426）：`grid-template-columns:auto minmax(0,1fr) auto`，gap 降为 `--fc2-space-sm`；`.btn-actress` 上限收紧到 **`min(100%, 20rem)`**。
- `@media (max-width:768px) and (hover:hover), (max-width:768px) and (pointer:fine)`（L6428–6449）：两列布局，controls/links 都 `grid-row:1`，女优按钮 `grid-column:1/-1; grid-row:2`，**硬编码 `height:34px; line-height:32px`**，字号 `--fc2-text-xs`，`max-width:min(100%, 18rem)`。
- `@media (max-width:768px)`（L6451–6463）：同上但高度改用 `var(--fc2-btn-height-sm)`。

---

## 4. gallery()：全屏图片/视频查看器（L6466–6625）

注释头：`GALLERY & VIEWER`。

| 类名 | 行号 | 要点 |
|---|---|---|
| `.enh-viewer-backdrop` | L6470–6480 | `position:fixed; inset:0; z-index:var(--fc2-z-gallery)`；`background:var(--fc2-surface-float)`；毛玻璃 `blur(calc(var(--fc2-blur) * 2)) saturate(var(--fc2-glass-saturate))`（双写 webkit） |
| `.enh-viewer-stage` | L6482–6491 | 舞台：`position:relative; flex:1` 居中，`overflow:hidden`，`padding:var(--fc2-space-md)` |
| `.enh-viewer-stage img, video` | L6493–6501 | `max-width/height:100%; object-fit:contain; border-radius:var(--fc2-radius-lg); box-shadow:var(--fc2-shadow); transition:transform var(--fc2-motion-base) var(--fc2-ease-out); will-change:transform` |
| `.slide-next/.slide-prev/.slide-init` | L6503–6505 | 分别挂 `fc2-slide-right-in` / `fc2-slide-left-in` / `fc2-fade-in` 动画（关键帧在 getAnimations） |
| `.enh-viewer-nav` | L6507–6527 | 左右箭头：`position:absolute; top:50%; transform:translateY(-50%)`；尺寸 `calc(var(--fc2-space-lg) + var(--fc2-space-lg))`；圆形；hover `scale(1.1)` + `--fc2-opacity-20` |
| `.enh-viewer-nav.prev/.next` | L6529–6530 | `left/right: calc(var(--fc2-space-sm) + var(--fc2-space-base))` |
| `.enh-viewer-close` | L6532–6549 | 右上圆形关闭，背景 `rgba(var(--fc2-black-rgb), var(--fc2-opacity-20))`，hover 到 `--fc2-opacity-50` |
| `.enh-viewer-actions` | L6551–6559 | 右下纵向操作栈，`bottom: calc(2×2xl + sm + base)`，`gap:var(--fc2-btn-pad-xs)` |
| `.enh-viewer-action` | L6561–6578 | 圆形按钮，背景 `rgba(var(--fc2-black-rgb), var(--fc2-opacity-muted))`，边框 `rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle))`；hover 反色为 `background:var(--fc2-primary); color:var(--fc2-on-primary)` |
| `.enh-viewer-counter` | L6580–6590 | 左上计数徽标，背景 `--fc2-opacity-50` 黑，`border-radius:var(--fc2-radius-xl)`，字号 `--fc2-text-base` |
| `.enh-viewer-thumbs` | L6592–6601 | 底部缩略图横条：`height:calc(var(--fc2-space-2xl) + var(--fc2-space-2xl))`；`overflow-x:auto`；背景 `--fc2-opacity-30` 黑 |
| `.enh-thumb-item` | L6603–6618 | `aspect-ratio:16/9`；`opacity:var(--fc2-opacity-50)`；边框 `calc(var(--fc2-border-width) * 2) solid transparent`；`.active` → `opacity:1; border-color:var(--fc2-primary)` |
| `.enh-thumb-item img, video` | L6620–6624 | `object-fit:cover` 填满 |

**行为线索**：`.slide-next/.prev/.init` 三个 class + `.active` 缩略图 + `enh-viewer-nav` 隐藏于移动端（L7151）→ 查看器用 class 切换 + 触摸滑动，不依赖滚动。

---

## 5. common()：全局动画 / 下拉 / Tooltip / 骨架屏（L6627–6697）

注释头：`GLOBAL ANIMATIONS (OVERWRITES OR SPECIALS)`。

- `@keyframes fc2-dropdown-in`（L6631–6634）：`from { translateY(calc(-1 * var(--fc2-btn-pad-xs))); opacity:0 }` → `to { translateY(0); opacity:1 }`。
- `.enh-dropdown`（L6639）：`position:relative; display:inline-flex`。
- `.enh-dropdown-content`（L6640–6657）：绝对定位 `top:calc(100% + var(--fc2-space-sm)); right:0`，默认 `display:none`，纵向 flex，`min-width: calc(2xl+2xl+lg+lg+xs+xxs)`（6 个间距令牌相加），背景 `rgba(var(--fc2-black-rgb), var(--fc2-opacity-dim))`，毛玻璃，`animation:fc2-dropdown-in var(--fc2-motion-fast) var(--fc2-ease-standard)`。
- `.enh-dropdown.active .enh-dropdown-content { display:flex }`（L6658）。
- `.tooltip`（L6660–6677）：`display:none` 起手；`position:absolute; bottom:100%; left:50%`；`transform:translateX(-50%) translateY(calc(-1 * var(--fc2-space-sm)))`；`pointer-events:none`；`font-size:var(--fc2-text-xs)`；`white-space:nowrap`；`z-index:var(--fc2-z-tooltip)`。
- `.resource-btn:hover .tooltip { display:block; opacity:1 }`（L6678）← 纯 CSS 悬停显示，无 JS。
- `.fc2-skeleton`（L6683–6688）：`position:relative; overflow:hidden!important; background:var(--fc2-surface-low); border-radius:var(--fc2-radius-sm)`。
- `.fc2-skeleton::after`（L6689–6696）：四段主色渐变扫光 `linear-gradient(90deg, transparent, ghost 20%, subtle 50%, ghost 80%, transparent)`，`background-size:200% 100%`，**`animation:fc2-shimmer 2.5s infinite linear`**。

---

## 6. batch()：批量选择操作条（L6699–6807）

| 类名 | 行号 | 要点 |
|---|---|---|
| `.fc2-batch-bar` | L6700–6719 | `position:fixed; bottom:var(--fc2-space-xl); left:50%`；初始 `transform:translateX(-50%) translateY(150%)`、`opacity:0`、`pointer-events:none`；胶囊 `border-radius:var(--fc2-radius-full)`；`z-index:var(--fc2-z-actionsheet)`；`transition: transform var(--fc2-motion-slow) var(--fc2-ease-spring), opacity var(--fc2-motion-base)` |
| `.fc2-batch-bar.is-visible` | L6721–6725 | `translateY(0)` + `opacity:1` + `pointer-events:all` |
| `.batch-bar-count` | L6727–6733 | 计数：主色加粗，右侧分隔线 `border-right`，`padding-right:var(--fc2-space-md)` |
| `.batch-bar-actions` | L6735–6738 | flex，`gap:var(--fc2-space-sm)` |
| `.batch-btn` | L6740–6755 | 胶囊小按钮：`height:var(--fc2-btn-height-sm); padding:0 var(--fc2-space-md); font-size:var(--fc2-text-xs); font-weight:var(--fc2-font-semibold)` |
| `.batch-btn:hover` | L6757–6760 | 主色淡染 + 主色边框 |
| `.batch-btn.primary` | L6762–6766 | `background:var(--fc2-primary); color:var(--fc2-on-primary); border-color:var(--fc2-primary)` |
| `.batch-btn.accent` | L6768–6772 | 信息色变体：`rgba(var(--fc2-info-rgb), var(--fc2-opacity-20))` / `--fc2-info` |
| `.batch-btn.danger` / `:hover` | L6774–6781 | 仅文字危险色；hover 背景 `rgba(var(--fc2-danger-rgb), var(--fc2-opacity-10))` |
| `@media (max-width:768px)` | L6783–6806 | 宽度 **90%**、纵向排列、`bottom:var(--fc2-space-md)`、计数改为底部分隔线并居中、按钮组 `flex-wrap:wrap` 居中 |

---

## 7. getComponentStyles(C)：组件级总装（L6809–6827）

拼接顺序（决定了 CSS 层叠优先级，后者覆盖前者）：

```
tokens → base() → toast() → fab() → card(C) → button(C) → form()
→ tabs() → settings() → modal() → actionsheet()
/* Refactored Blocks */
→ common() → toolbar() → gallery() → batch()
```

---

## 8. getMobileStyles(C)：移动端覆盖层（L6829–7249）

作用域极窄：`@media (max-width:768px) and (hover:none), (max-width:768px) and (pointer:coarse)`——**只对触屏设备生效**，避免窄窗口桌面浏览器被误判。注释明确写着「Keep mobile interaction tuning scoped to userscript-owned UI only」。

### 8.1 触控通用（L6836–6875）

- 命中名单：`.${C.processedCard}`、`.${C.cardRebuilt}`、`.${C.resourceBtn}`、`.card-top-right-controls > *`、`.fc2-enh-tab-btn`、`.portal-item`、`.data-management-actions > *`、`.fc2-fab-btn`、`.fc2-fab-trigger`、`.enh-viewer-action`、`.enh-viewer-close`、`.enh-thumb-item` → 统一 `touch-action:manipulation; animation-duration:0.2s!important; transition-duration:0.2s!important`。
- GPU 提速名单（少 3 个）：加 `transform:translateZ(0)`、`-webkit-transform:translateZ(0)`、`will-change:transform`。
- 嵌套 `@media (hover:none)`（L6865–6875）：把上述元素的 hover 效果全部清零（`transform:none; box-shadow:none; border-color: rgba(primary, subtle)`）→ 防「粘滞 hover」。

### 8.2 设置面板移动端（L6877–6947）

- `.fc2-enh-settings-panel { display:flex!important; flex-direction:column!important }`；`.fc2-enh-settings-body` 纵向；`.fc2-enh-settings-content { padding:0!important }`。
- `.fc2-enh-tab-btn`：`flex:1 1 var(--fc2-layout-max-width)`、`min-height:var(--fc2-btn-height-lg)!important`、`font-size:var(--fc2-text-xs)!important`、`border-radius:var(--fc2-radius-md)`。
- `.fc2-enh-form-row`：改纵向，`gap:var(--fc2-space-sm)`，底部分隔线 `rgba(primary, ghost)`。
- `.fc2-enh-form-row.checkbox`：例外保持横排（注释：Prevent checkboxes from splitting on mobile）。
- `.portal-grid` → 单列；`.portal-item` 小间距。
- `.data-management-actions` → 横向可换行，子项 `flex:1 1 calc(50% - var(--fc2-space-sm))`、`min-width:var(--fc2-layout-sidebar-min-width)!important`、高 `--fc2-btn-height-lg` → **两列按钮矩阵**。

### 8.3 卡片与网格（L6950–7074）

- `.${C.cardRebuilt}`：`width:100%!important; max-width:100%!important; margin:0!important; flex-basis:auto!important`（让 grid 决定宽度）。
- `.card-top-right-controls`：`top/right:var(--fc2-space-base)`，gap sm；子项最小触控区 `min-height/min-width:var(--fc2-btn-height-lg)`，但 `height:var(--fc2-btn-height-md)!important`。
- `.${C.resourceBtn}`：`height:var(--fc2-btn-height-lg)!important`，`padding:0 var(--fc2-btn-pad-md)`，`font-size:var(--fc2-text-base)`。
- `.${C.infoArea}` 内边距 base；`.${C.customTitle}` `height:auto; min-height:var(--fc2-btn-height-md)`；`.${C.cardMeta}` 下边距 sm。
- `.${C.cardActionRow}` 被定义两次（L6997 与 L7002），后者生效：`display:grid!important; grid-template-columns:minmax(0,1fr) auto!important`，`gap:var(--fc2-space-sm)`。
- `.${C.resourceLinksContainer}`：可换行，左对齐，`width:auto`。
- `.card-primary-actions` / `.card-secondary-actions`：前者 `justify-self:start`，后者 `justify-self:end` 且 `min-width:fit-content`；子项 `flex:0 0 auto`。
- `.card-action-stash`、`.card-overflow-actions[hidden]`：彻底 `display:none` 并清零宽/内距/边框 → 移动端不做「收起更多」占位。
- `.${C.resourceLinksContainer} .btn-gallery / .btn-external-links / .${C.btnMagnet}`：`flex:1 1 calc(50% - var(--fc2-space-xs))` → 两列均分。
- `.btn-actress`：`width:90%!important` 居中，最小高 `--fc2-btn-height-lg`。
- `.fc2-fab-trigger` 尺寸 `--fc2-btn-height-lg`，字号 `--fc2-space-lg`；`.fc2-fab-btn` 尺寸 `--fc2-btn-height-md`，字号 `--fc2-text-xl`。
- `.enh-toolbar`：`display:block!important; height:auto; margin:var(--fc2-space-base) 0`；`.info-area` 两列网格；controls/links 横向不换行；`toolbar-section-controls` 进 col1，`toolbar-section-links` 进 col2；`.btn-actress` 跨整行 `grid-column:1/-1; justify-self:stretch`。
- `.enh-toolbar .card-top-right-controls .${C.fc2IdBadge}`：`flex-basis:auto; min-width:0`。

### 8.4 查看器移动端（L7151–7191）

- **`.enh-viewer-nav { display:none!important }`** —— 注释「Hide arrows on mobile, rely on swipe」。
- `.enh-viewer-thumbs`：`bottom:var(--fc2-space-lg)`、`width:95%`、高 `--fc2-btn-height-lg`。
- `.enh-thumb-item` 变成方图 `--fc2-btn-height-lg` 见方。
- `.enh-viewer-actions` 移到 `top:var(--fc2-btn-pad-xs)`；`.enh-viewer-action`、`.enh-viewer-close` 均放大到 `--fc2-btn-height-lg`。
- `.enh-modal-panel`：`width:95%; max-width:95%; max-height:90vh`。

### 8.5 预览与浮层（L7193–7247）

- `.preview-hero-section` 下边距 md；`.preview-hero-card` 圆角 md。
- `.${C.extraPreviewGrid}`：`grid-template-columns:repeat(2,1fr)!important`（固定两列）。
- `.preview-item`：`height:var(--fc2-layout-preview-height)`，圆角 sm。
- `.fc2-fab-container`：`bottom:calc(var(--fc2-space-2xl) + var(--fc2-space-2xl)); right:var(--fc2-space-lg)`（注释：safely above bottom bar by default, but allow JS to override）。
- `.fc2-toast-container`：`top: calc(var(--fc2-space-sm) + env(safe-area-inset-top, 0px))`，左右 `--fc2-space-sm` 拉满宽。
- `.fc2-toast-item`：`min-width:0; width:100%`。
- `.fc2-enh-settings-tabs`：`flex-wrap:wrap; scroll-snap-type:x mandatory; scrollbar-width:none`；`.fc2-enh-tab-btn { scroll-snap-align:start }`。
- 触控高亮：`-webkit-tap-highlight-color: rgba(var(--fc2-primary-rgb), 0.2)!important`（作用于 fab-trigger / fab-btn / viewer-action / thumb-item）。

**本区间涉及的 `C.*` 类名常量**（全部来自 L125 `CSS_CLASSES`）：
`processedCard`=processed-card、`cardRebuilt`=card-rebuilt、`resourceBtn`=resource-btn、`infoArea`=info-area、`customTitle`=custom-card-title、`cardMeta`=card-meta、`cardActionRow`=card-action-row、`resourceLinksContainer`=resource-links-container、`btnMagnet`=magnet、`fc2IdBadge`=fc2-id-badge、`extraPreviewGrid`=preview-grid、`videoPreviewContainer`=video-preview-container。

---

## 9. getConsolidatedCss()：全站总装（L7251–7377）

签名 `const getConsolidatedCss = () => {...}`，内部 `const C = Config.CLASSES`。

拼接顺序：

```
tokens → getSiteFusionStyles(C) → getAnimations(C) → getBaseStyles(C)
→ getComponentStyles(C) → performanceFix → siteSpecificFix → tktubeFix
→ getMobileStyles(C)
```

### 9.1 performanceFix（L7253–7255）

条件：hostname 含 `missav` / `supjav` / `javdb` / `tktube.com`。

```css
.${C.processedCard}:nth-child(n+51) {
  content-visibility: auto;
  contain-intrinsic-size: var(--fc2-layout-pane-width) var(--fc2-layout-card-intrinsic-height);
}
```
→ **第 51 张卡起启用浏览器渲染隔离**（长列表性能），固有尺寸用两个布局变量占位。

### 9.2 siteSpecificFix（L7256–7261）

条件：hostname 含 `fd2ppv`。把 `.artist-card.card-rebuilt`、`.work-card.card-rebuilt`、`.work-list > div`、`.artist-list > div` 的 `overflow` 放开为 `visible!important`（宿主原本裁切导致工具条弹层被切）。

### 9.3 tktubeFix（L7262–7365）

条件：hostname 含 `tktube.com`。全部选择器前缀 `:root.fc2-site-tktube`（→ 主题检测会给 `<html>` 打 `fc2-site-tktube` 类，见 §10 `resolveSiteToneClass`）。这是**整套「去增强、回归原生白底站」的视觉降级补丁**：

| 目标 | 关键值 |
|---|---|
| `.tktube-card .${C.customTitle}` | `font-size:14px`、`line-height:1.35`、`font-weight:700`、**`height:37.8px`**、`margin:0 0 6px`、`-webkit-line-clamp:2`、`color:#111` |
| `.list-videos .margin-fix > .${C.cardRebuilt}`、`.tktube-card` | `border:1px solid #e5e7eb`、`border-radius:4px`、`background:#fff`、`box-shadow:none`、`overflow:hidden` |
| `.tktube-card:hover` | `transform:none`、`box-shadow:none`（取消悬浮） |
| `.${C.videoPreviewContainer}` | `border-radius:3px 3px 0 0`、`background:#f4f5f6` |
| `.${C.infoArea}` | `border-top:1px solid #e5e7eb`、`border-radius:0 0 3px 3px`、`background:#fff`、`padding:8px` |
| `.card-top-right-controls`、`.${C.resourceLinksContainer}` | `border-color:#e1e3e6`、`background:rgba(245,246,248,0.96)`、去阴影 |
| `.tktube-native-meta` | flex 两端对齐、`gap:8px`、`margin:0 0 4px`、`color:#777`、`font-size:12px`、`line-height:1.35`、`min-height:16px` |
| `.tktube-native-meta .rating.positive` | `color:#2e9f5b` |
| `.tktube-native-meta .rating.negative` | `color:#c05656` |
| `.tktube-native-meta em` | `font-style:normal` |
| `.enh-toolbar[data-enh-site-toolbar="tktube"]` | `max-width:none`、`margin:10px 0 0`、`padding:10px 14px`、`border:1px solid #e5e7eb`、`radius:6px`、`background:#fff`、`box-shadow:0 1px 2px rgba(0,0,0,0.04)` |
| 同上 `.info-area` | `grid-template-columns:auto minmax(12px,1fr) auto`、`gap:12px` |
| 同上 三组按钮容器 | `background:#f2f3f5`、`border-color:#e2e3e5`、去阴影、去 backdrop-filter |
| 同上 子项 | `color:#1f2933` |

→ 新增 DOM 钩子：**根节点 `fc2-site-tktube`**、**工具栏 `data-enh-site-toolbar="tktube"`**、**原生信息块 `.tktube-native-meta`**、**`.rating.positive/.negative`**。

---

## 10. StyleService（L7379–7627）

`const log$z = Logger.scope("Style")`，`class StyleService`，末尾 `AppContainer.register("style", createStyleManager())` 得到单例 **`StyleManager`**。

### 10.1 字段（L7381–7387）

`themeObserver=null`、`injectedStyle=null`、`domReadyHandler=null`、`preferredSchemeQuery=null`、`preferredSchemeHandler=null`、`currentSiteToneClass=null`、`pendingThemeDetection=false`。

### 10.2 生命周期

- `async onInit()`（L7388–7392）：debug 日志 → `injectCss()` → `initThemeDetection()`。
- `onCleanup()`（L7393–7420）：断开 observer、移除 DOMContentLoaded 监听、移除 `prefers-color-scheme` 监听（双 API 兼容 `removeEventListener` / `removeListener`）、移除注入 `<style>`、移除站点色调类、清掉 `--fc2-host-bg-rgb` 与 `--fc2-host-bg-luma`。

### 10.3 方法表

| 方法 | 行号 | 说明 |
|---|---|---|
| `parseRgbColor(color)` | L7421–7433 | 正则 `/rgba?\((\d+),\s*(\d+),\s*(\d+)/i` 抠 r/g/b，任一 NaN 返回 null，否则 `{r,g,b}` |
| `resolveHostBackgroundColor()` | L7434–7460 | 探测宿主背景色。① `<html>` 或 `<body>` 有 `dark` 类 → `"rgb(17, 24, 39)"`；② hostname 含 `missav` 或 `javfc2.xyz`，或存在 `[class*="bg-nord"]` → `"rgb(18, 18, 18)"`；③ 依次读取候选元素计算背景：`document.body` → `#app` → `#__nuxt` → `.app` → `.wrapper` → `main` → `#main` → `document.documentElement`，跳过 `transparent` / `rgba(0,0,0,0)`；④ 全失败返回 `null` |
| `applySiteToneClass(root)` | L7461–7471 | `nextClass = resolveSiteToneClass(location.hostname)`；与 `currentSiteToneClass` 不同则先移除旧类再加新类（**幂等，避免 classList 抖动**） |
| `applyHostBackgroundVars(root, rgb, isLight)` | L7472–7484 | fallback：亮色 `{246,247,249}` / 暗色 `{16,18,22}`；亮度 `luma = r*0.299 + g*0.587 + b*0.114`，写入时 `toFixed(2)`；仅当值变化才 `setProperty`，写 `--fc2-host-bg-rgb`（`"r, g, b"`）与 `--fc2-host-bg-luma` |
| `injectCss()` | L7485–7498 | 已连接则跳过；`GM_addStyle(css)` 优先，否则建 `<style>` 附到 `document.head` |
| `removePreferredSchemeListener()` | L7499–7508 | 双 API 解绑 |
| `addPreferredSchemeListener(detectTheme)` | L7509–7519 | 双 API 绑定 `change` → `detectTheme` |
| `setupThemeObservation(detectTheme)` | L7520–7570 | 见下 |
| `initThemeDetection()` | L7571–7618 | 见下 |
| `getCss()` | L7619–7621 | 直接返回 `getConsolidatedCss()` |

### 10.4 `setupThemeObservation` 细节（L7520–7570）

- `scheduleThemeDetection()`：`pendingThemeDetection` 去重 + `queueMicrotask` 延迟到微任务 → 同一轮多次 class 变化只检测一次。
- `hasThemeSignal(className)`：`/(^|\s)(dark|light|theme|night|day|nord|black|white)(-|\b)/i` ← 只有类名含这些「主题语义词」才触发，过滤无关 class 抖动。
- `startObserving()`：`MutationObserver` 监听 `document.documentElement` 与 `document.body`，`{attributes:true, attributeFilter:["class"]}`；`<html>` 的 class 变化**无条件**触发；`<body>` 需 `hasThemeSignal` 通过。
- 若 body 已存在 → 立即 `detectTheme()` + 开始观察；否则挂 `DOMContentLoaded`（`{once:true}`）。

### 10.5 `initThemeDetection` 细节（L7571–7618）

- **节流：`if (now - lastUpdate < 500) return`**（500ms）。
- `preferredSchemeQuery = matchMedia("(prefers-color-scheme: light)")`（不支持则 null）。
- `detectTheme()` 流程：
  1. `applyTheme(isLight)`：仅在 `<html>` 上增删 **`fc2-light-theme`** 类（幂等判断 `classList.contains`）。
  2. 无 body → 用 `preferredSchemeQuery.matches` 作为 isLight，套 fallback 配色。
  3. 有 body → `resolveHostBackgroundColor()` → `parseRgbColor`；解析失败同上。
  4. 成功 → **`isLight = luma > 180`**（阈值 180），再 `applyTheme` + `applySiteToneClass` + `applyHostBackgroundVars`。

> 关键设计：**不信任 `prefers-color-scheme`，优先采样宿主页面真实背景色**，仅在拿不到时回退系统偏好。

---

## 11. OverlayStackImpl / OverlayStack（L7630–7660）

`const log$y = Logger.scope("UIHost")`（L7629）。

- 字段 `stack = []`。
- `handleKeyDown(e)`（L7632–7641）：`e.key === "Escape"` → 取栈顶 `top`，`preventDefault()` + `stopPropagation()` + `top.close()`。
- `push(overlay)`（L7642–7649）：栈空时 `document.addEventListener("keydown", this.handleKeyDown, true)`（**捕获阶段**，抢在宿主页面前处理 Esc）；`includes` 去重后入栈。
- `remove(overlay)`（L7650–7658）：`splice` 移除；栈空时解绑监听。
- `const OverlayStack = new OverlayStackImpl()`（L7660）→ 单例，实现「Esc 只关最上层浮层」。

---

## 12. UIHostImpl / UIHost（L7661–7713）

脚本全部 UI 的 Shadow DOM 挂载点。

| 成员 | 行号 | 说明 |
|---|---|---|
| `host` / `_shadow` / `styleSheet` | L7662–7664 | 宿主 div、ShadowRoot、CSSStyleSheet 引用 |
| `resetHostState()` | L7665–7669 | 三者置 null |
| `ensureConnectedHost()` | L7670–7675 | 若 host 脱离文档或无 shadow → 重置并 `onInit()`（**自愈：宿主 SPA 重渲染后自动重挂**） |
| `onInit()` | L7676–7703 | 已连接则 return；建 `div#{DOM_IDS.UI_HOST}`（`"fc2-modern-ui-host"`），行内样式 `position:fixed; inset:0; pointer-events:none; zIndex:String(UI_CONSTANTS.Z_INDEX_MAX)`（**2147483647**，int32 上限）；`attachShadow({mode:"open"})`；优先 `adoptedStyleSheets` + `new CSSStyleSheet().replaceSync(StyleManager.getCss())`，`catch` 回退 `<style innerHTML>`；`document.body.appendChild(host)` |
| `get shadow()` | L7704–7707 | 访问即 `ensureConnectedHost()`，返回 `_shadow` |
| `add(el)` | L7708–7711 | `ensureConnectedHost()` 后 `appendChild` 到 shadow |

`const UIHost = new UIHostImpl()`（L7713）。

---

## 13. 网格布局服务（L7715–7916）

### 13.1 常量与映射

- `ENH_GRID_CONTAINER_ATTR = "data-enh-grid-container"`（L7715）。
- `ENH_GRID_CONTAINER_SELECTOR = \`[${ENH_GRID_CONTAINER_ATTR}]\``（L7716）→ `[data-enh-grid-container]`。
- `markGridContainer(container)`（L7717–7722）：置属性 `"1"`。

`SITE_GRID_MAP`（L7723–7787）：数组，元素 `[hostname 子串, {cont, card}]`，按 `hostname.includes()` 首个命中：

| 站点子串 | cont | card |
|---|---|---|
| `fc2ppvdb.com` | `[data-enh-grid-container]` | `> .card-rebuilt` |
| `fd2ppv.cc` | 同上 | `> .card-rebuilt` |
| `fc2cmadb.com` | 同上 | `> .card-rebuilt` |
| `supjav.com` | 同上 | `> .card-rebuilt` |
| `tktube.com` | 同上 | `> .card-rebuilt` |
| `missav` | 同上 | `> .card-rebuilt` |
| `javdb` | 同上 | `> .card-rebuilt` |
| `fc2db` | 同上 | `> .card-rebuilt` |
| `javfc2.xyz` | `[data-enh-grid-container]:not(.owl-stage)` | `> *`（宿主卡片类名不统一，用通配） |

### 13.2 函数

- `shouldSkipGridApply(hostname, pathname)`（L7788–7793）：非 missav 恒 false；missav 下若 pathname 命中 `/\/(cn\/|en\/|ja\/)?(fc2-ppv-|[a-z]{2,5}-)\d+/i` 则跳过（**详情页不套网格**）。
- `resolveGridSelectors(hostname)`（L7794–7796）：`SITE_GRID_MAP.find(...)?.[1] ?? null`。
- `buildGridCss(hostname, pathname, cols)`（L7797–7878）：
  - 跳过条件或 `cols <= 0` → 返回 `""`。
  - `containerList = selectors.cont.split(",").map(trim)`；`cardRules = containerList.map(s => \`${s} ${selectors.card}\`).join(", ")`。
  - `baseGridCss`：`display:grid!important`；**默认列数 `Math.min(2, cols)`**；`gap:var(--fc2-space-md)`；`margin:0`；`padding:var(--fc2-space-md) var(--fc2-btn-pad-xs)`；`width:100%`；`max-width:none`；`box-sizing:border-box`。
  - `cardCss`：卡片清零 padding/margin、`width:100%`。
  - `javfc2.xyz` 专属（L7819–7851）：`[class*="col-"]` 撑满；`.card-rebuilt` flex 撑高；`.processed-card` `flex:1 1 auto`；`.video-preview-container` **`aspect-ratio:3/4`** + `background:var(--fc2-bg)`；`.info-area` `min-height:calc(var(--fc2-btn-height-lg) + var(--fc2-space-xl) + var(--fc2-space-xs))`。
  - 断点：`≤480px` → 单列、gap sm；`≥768px` → `Math.min(cols, 4)` 列；`≥1200px` → 满 `cols` 列。全部 `minmax(0,1fr)`。
  - 附加：`${selectors.cont} .inner { padding:0!important }`。

### 13.3 GridService（L7880–7911）

- 字段 `styleEl=null`、`cleanupFns=[]`。
- `onBootstrap()`（L7883–7897）：先 `onCleanup()`；订阅 `AppEvents.GRID_CHANGED` → `apply(cols)`；订阅 `AppEvents.STATE_CHANGED`，仅当 `prop === "userGridColumns"` → `apply(Number(value))`；若 `State.proxy.userGridColumns > 0` 立即应用。
- `onCleanup()`（L7898–7902）：`cleanupFns.splice(0).forEach(fn => fn())`，移除 styleEl。
- `apply(cols)`（L7903–7910）：惰性创建 `<style id="fc2-modern-grid-style">` 附到 head，`textContent = buildGridCss(location.hostname, location.pathname, cols)`（**每次整体重写**）。

`AppContainer.register("grid", createGridManager())`（L7916）。

---

## 14. 列表数据归一化工具（L7918–7989）

| 函数 | 行号 | 逻辑 |
|---|---|---|
| `normalizeText(value)` | L7918–7921 | `value?.trim()`，空串→`undefined` |
| `normalizeImageUrl(value)` | L7922–7925 | 先 normalizeText，再 `MediaUtils.cleanImageUrl()` |
| `withListImageFallbacks(fields)` | L7926–7938 | 三图互备：`resolvedImageUrl = imageUrl \|\| primaryImageUrl \|\| fallbackImageUrl`；`resolvedPrimaryImageUrl = primaryImageUrl \|\| resolvedImageUrl`；`resolvedFallbackImageUrl = fallbackImageUrl \|\| resolvedImageUrl \|\| resolvedPrimaryImageUrl` |
| `normalizeListArticleUrl(href)` | L7939–7941 | 仅 normalizeText |
| `normalizeListOptionalText(value)` | L7942–7944 | 仅 normalizeText |
| `normalizeListTags(values)` | L7945–7951 | 空/长度 0 → undefined；`new Set` 去重 + 过滤空；结果为空 → undefined |
| `resolveListPreviewSlug(type, id, slug)` | L7952–7976 | slug 规范化后小写直接返回；`type==="fc2"` 且 id 命中 `/^\d{5,8}$/` → `fc2-ppv-${id}`；`type==="jav"` → `MediaUtils.parseDateIdParts(id)`，品牌映射 `{"1PONDO":"pondo","10MUSUME":"musume","PACOPACOMAMA":"pacopacomama","CARIBBEANCOM":"caribbeancom"}`，分隔符 **CARIBBEANCOM 用 `-`，其余用 `_`**，拼接 `${brand}-${date}${sep}${serial}`；解析失败 → `id.toLowerCase()`；其余 → `null` |
| `preserveHostBadges(card, selector)` | L7978–7989 | 对 `card.querySelectorAll(selector)` 逐个 `cloneNode(true)`；若含 `absolute` 类则改 `position:relative; display:inline-flex; align-items:center; margin-right:8px`；返回 `outerHTML` 拼接串（**保留宿主角标但不让它绝对定位飞出卡片**） |

---

## 15. 持久层开头：Dexie / 缓存（L7991–L8100）

### 15.1 `class FC2Database extends Dexie`（L7991–8006）

- 表字段声明：`history`、`cache`。
- `super(DATABASE.NAME)` → 库名 **`fc2_enhanced_db`**（L100）。
- `this.version(6).stores({...})`：
  - `history`: `"&id, timestamp, status, updated_at, is_deleted, sync_dirty, retry_count, [is_deleted+timestamp], [sync_dirty+updated_at], [status+is_deleted], [retry_count+sync_dirty]"`
  - `cache`: `"&id, timestamp"`
- `this.version(8).stores({...})`：同上 + **`itemDetails: null`**（删除旧表，Dexie 的「移除表」语法）。

### 15.2 `class QueryCache`（L8008–8022）

- `cache = new Map()`；`version = 0`。
- `get(key)`：条目 `version === this.version` 才返回 `entry.data`，否则 `null` → **整表失效**语义。
- `set(key, data)`：存 `{data, version}`。
- `invalidate()`：`clear()` 后 `version + 1`，到 `Number.MAX_SAFE_INTEGER` 回绕成 0。

### 15.3 `class MemoryCache`（L8023–8044）

- `cache = new Map()`。
- `get(id, expirationMs)`：`Date.now() - item.timestamp < expirationMs` 才返回 `value`；过期则 `delete` 并返回 `null`。
- `set(id, value)`：容量达 `CACHE.MEMORY_MAX_SIZE`（**1000**）时，删 `cache.keys().next().value`（**FIFO 最旧插入项**，非 LRU）；存 `{value, timestamp}`。
- `clear()` / `delete(id)`。

### 15.4 无磁力负缓存（L8046–8059）

- `CACHE_NO_MAGNET = "@@NO_MAGNET@@"` ← 旧版哨兵字符串。
- `createNegativeMagnetCacheValue()` → `{ kind:"no-magnet", expiresAt: Date.now() + CACHE.NEGATIVE_MAGNET_EXPIRATION_MS, retryable:true }`；`NEGATIVE_MAGNET_EXPIRATION_MS = 12 * 60 * 60 * 1e3`（**12 小时**）。
- `isNegativeMagnetCacheValue(v)`：`v === CACHE_NO_MAGNET` 或对象且 `kind === "no-magnet"`。
- `isExpiredNegativeMagnetCacheValue(v)`：字符串哨兵**永不过期**（返回 false）；对象则比较 `expiresAt <= Date.now()`。
- `NEGATIVE_MAGNET_EXPIRATION_MS` / `MEMORY_MAX_SIZE` 等来自 L102 的 `CACHE` 常量块。

### 15.5 `createHistoryRuntime(db, qCache, log)`（L8062–8126，本区间截到 L8100）

工厂返回对象，字段/方法：

| 成员 | 行号 | 说明 |
|---|---|---|
| `table: db.history` | L8063 | 暴露原始表 |
| `async add(id, status="watched")` | L8064–8076 | `db.history.put({id:String(id), timestamp:Date.now(), status, updated_at, is_deleted:0, sync_dirty:1})`；`qCache.invalidate()`；`log.trace` |
| `async getAll()` | L8077–8085 | 先查 `qCache.get("all")`；未命中查 `db.history.where("is_deleted").equals(0).toArray()`，写回缓存 |
| `async remove(id)` | L8086–8089 | **软删除**：`update(String(id), {is_deleted:1, updated_at, sync_dirty:1})` + 失效缓存 |
| `async bulkAdd(ids, status="watched")` | L8090–… | 一次 `Date.now()` 作为整批 `timestamp`，逐条 `String(id)`，同 `add` 字段；**同一批共用时间戳**（用于批量导入后按时间聚合） |

辅助：`getNowIsoString = () => new Date().toISOString()`（L8061）。

> 设计要点：**所有删除都是软删（`is_deleted` 位）+ `sync_dirty` 脏标记**，配合 `[sync_dirty+updated_at]` 复合索引做增量云同步；`timestamp` 与 `updated_at` 分离（业务时间 vs 修改时间）。

---

## 16. 本区间新增/使用的关键 DOM 契约（供文档使用）

| 契约 | 出处 |
|---|---|
| `div#fc2-modern-ui-host`（Shadow host，`pointer-events:none`，z-index 2147483647） | L7679–7687 |
| `<html class="fc2-light-theme">` | L7587–7592 |
| `<html class="fc2-site-<key>">`（如 `fc2-site-tktube`） | L7461–7471 |
| `:root` 自定义属性 `--fc2-host-bg-rgb` / `--fc2-host-bg-luma` | L7478–7483 |
| `[data-enh-grid-container]` | L7715–7722 |
| `.enh-toolbar[data-layout="without-actress"\|"with-actress"]` | L6297–6303 |
| `.enh-toolbar[data-enh-site-toolbar="tktube"]` | L7336 |
| `<style id="fc2-modern-grid-style">` | L7906 |
| `.fc2-batch-bar.is-visible` / `.enh-dropdown.active` / `.fc2-action-sheet.active` / `.enh-thumb-item.active` | L6721 / L6658 / L6170 / L6615 |
| `.slide-next` / `.slide-prev` / `.slide-init` | L6503–6505 |

## 17. 本区间魔法数字总表

| 值 | 含义 | 行号 |
|---|---|---|
| `0.8s linear infinite` | loading spinner 转速 | L6077 |
| `2.5s infinite linear` | 骨架屏扫光周期 | L6695 |
| `60vh` | 动作面板网格最大高 | L6220 |
| `90vw` / `90vh` / `95%` | 桌面动作面板、移动 modal 上限 | L6160 / L7190 / L7188 |
| `28rem` / `20rem` / `18rem` | 女优按钮不同断点最大宽 | L6358 / L6424 / L6446 |
| `920px` | 工具栏第一档断点 | L6414 |
| `768px` | 移动端主断点 | 多处 |
| `480px` | 网格单列断点 | L7859 |
| `1200px` | 网格满列断点 | L7872 |
| `34px` / `32px` | 768px+hover 下女优按钮硬编码高/行高 | L6442–6443 |
| `n+51` | 性能优化起始卡片序号 | L7254 |
| `37.8px` / `14px` / `1.35` | tktube 标题行高盒 | L7266–7267 |
| `#e5e7eb` / `#e1e3e6` / `#e2e3e5` / `#f2f3f5` / `#f4f5f6` / `#fff` / `#111` / `#777` / `#1f2933` / `#2e9f5b` / `#c05656` | tktube 补丁配色 | L7275–7364 |
| `500`（ms） | 主题检测节流 | L7584 |
| `180` | 亮/暗判定亮度阈值 | L7608 |
| `0.299 / 0.587 / 0.114` | luma 权重 | L7475、L7608 |
| `246,247,249` / `16,18,22` / `17,24,39` / `18,18,18` | 背景色 fallback 与特判 | L7473、L7436、L7439 |
| `2147483647` | UI host z-index | L7685 |
| `3/4` | javfc2 预览图宽高比 | L7841 |
| `16/9` | 缩略图宽高比 | L6605 |
| `1000` | MemoryCache 上限 | L8032（`CACHE.MEMORY_MAX_SIZE=1e3`） |
| `12 小时` | 无磁力负缓存 TTL | L8049 |
| `8px` | 保留角标右边距 | L7985 |
| `%` 正则 `[a-z]{2,5}-` | missav 详情页路径识别 | L7792 |

---

## 18. 与相邻区间的衔接

- **向前（L5917–6000）**：`modal()` 段与 `settings()` 的前半（面板容器、tabs、表单行），本区间从 `.fc2-enh-settings-header` 的 align/gap 规则处切入。
- **向后（L8101+）**：`createHistoryRuntime` 的剩余方法（`bulkRemove`、`clear`、`sync*`）→ `resolveCachedDbValue`（L8128）→ `createCacheRuntime`（L8142）→ `createDataServiceRuntime`（L8166）→ `class DataService`（L8177）→ 站点适配器 `fc2ppvdb`（L8242）→ **i18n 字典 `enUS`（L8415）/ `jaJP`（L8654）/ `zhCN`（L8893）/ `translations`（L9132）**。
- 读者若需「设置项 schema」请跳到 L1534–1644（`createDefaultAppState` / `createStoredAppState` / `createPersistState`）与 L1750 `StateService`。
