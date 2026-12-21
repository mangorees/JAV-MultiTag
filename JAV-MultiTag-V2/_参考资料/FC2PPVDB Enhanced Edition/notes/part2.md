# FC2PPVDB Enhanced Edition — 逐行技术笔记 part2（L2001–L4000）

> 文件：`FC2PPVDB Enhanced Edition.user.js`（19966 行，Vite 打包未压缩）
> 本区间性质：**纯 CSS 设计系统源码**。全部内容位于 `createStyleManager()`（L1828）内部的模板字符串工厂链中，每个工厂都是 `(C) => \`...CSS...\`` 形式，`C` = `CSS_CLASSES` 常量对象（L125–L157），用于把类名注入选择器，避免字符串重复。
> 本区间**没有任何网络请求、GM 存储读写、DOM 操作函数**；唯一的 JS 逻辑是 3 个纯函数（L2074–L2088）。
> 整体组装顺序见 L6809 `getComponentStyles(C)` 与 L7251 `getConsolidatedCss()`（本区间只有前 8 段，card 段溢出到 L4154）。

---

## 0. 区间结构总表

| 行号 | 符号 | 类型 | 职责 |
|---|---|---|---|
| L2001–L2010 | （`tokens` 模板尾段） | CSS | 深色主题滚动条变量 + 设置面板遗留别名 |
| L2012–L2070 | `:root.fc2-light-theme` | CSS 块 | 浅色主题全量变量覆盖 |
| L2071 | `` ` `` | — | `tokens` 模板结束 |
| L2073 | `SITE_TONE_CLASS_PREFIX` | 常量 `"fc2-site-"` | 站点色调 class 前缀 |
| L2074–L2085 | `resolveSiteToneKey(hostname)` | 纯函数 | hostname → 站点色调 key |
| L2086–L2088 | `resolveSiteToneClass(hostname)` | 纯函数 | hostname → `fc2-site-xxx` |
| L2089–L2390 | `getSiteFusionStyles(C)` | CSS 工厂 | 9 站 + default 色域、卡片比例/轮播修正 |
| L2392–L2717 | `getAnimations(C)` | CSS 工厂 | 21 个 keyframes + 3 个动画工具类 + 减动效兜底 |
| L2719–L3019 | `getBaseStyles(C)` | CSS 工厂 | 重置、select 皮肤、作用域滚动条、隐藏工具类 |
| L3021–L3077 | `base(_C)` | CSS 工厂 | 等宽字体穿透、`.fc2-icon` 图标盒、2 个间距工具类 |
| L3079–L3200 | `toast(_C)` | CSS 工厂 | 右上角通知系统 |
| L3202–L3412 | `fab(_C)` | CSS 工厂 | 悬浮动作按钮（FAB）与同步状态点 |
| L3414–L4000+ | `card(C)`（未完，止于本区间末尾） | CSS 工厂 | 卡片系统：布局、详情态、极简态、密度三档、容器查询 |

---

## 1. L2001–L2071 主题变量收尾与浅色主题

### 1.1 深色 tokens 尾段（L2001–L2010）
- `--fc2-scrollbar-thumb: rgba(255,255,255,0.08)`、`--fc2-scrollbar-hover: rgba(255,255,255,0.15)` —— 滚动条滑块，深色下用**白色低透明度**（而非灰），hover 提亮到 0.15。
- 四行「Legacy Compatibility」别名，专供设置面板老样式引用：
  - `--fc2-enh-bg: var(--fc2-liquid-bg)`
  - `--fc2-enh-bg-secondary: rgba(18,18,20,0.3)`
  - `--fc2-enh-text: #f4f4f7`
  - `--fc2-enh-border: var(--fc2-liquid-border)`

### 1.2 浅色主题 `:root.fc2-light-theme`（L2016–L2070）
作用于 `<html>` 根元素加 `.fc2-light-theme` 类。核心语义色全部替换（**深色主题是亮底白字，浅色主题反过来用 `#111111` 作主色**）：

- 底色/表面：`--fc2-bg: #f8f9fa`；`--fc2-surface: rgba(255,255,255,0.8)`；`--fc2-surface-float: rgba(255,255,255,0.92)`；`--fc2-surface-low: rgba(0,0,0,0.02)`；`--fc2-surface-lowest: rgba(0,0,0,0.01)`；`--fc2-surface-item: rgba(0,0,0,0.03)`；`--fc2-liquid-bg: #f0f0f2`。
- 文字：`--fc2-text: #1a1a1a`、`--fc2-text-dim: #52525b`（源码注释注明从 `#71717a` 压暗以提升对比度）、`--fc2-text-muted: #a1a1aa`、`--fc2-text-bright: var(--fc2-text)`、`--fc2-text-shadow: none`。
- 语义色：`--fc2-primary: #111111`、`--fc2-on-primary: #ffffff`、`--fc2-success: #16a34a`、`--fc2-danger: #dc2626`、`--fc2-warn: #d97706`、`--fc2-info: #2563eb`、`--fc2-accent: #3f3f46`。
- 对应 RGB 三元组（供 `rgba(var(--x-rgb), a)` 使用）：primary `17,17,17`；success `22,163,74`；danger `220,38,38`；warn `217,119,6`；info `37,99,235`。
- 阴影（浅色更柔和）：`--fc2-shadow-sm: 0 1px 2px rgba(0,0,0,0.06)`、`--fc2-shadow-md: 0 4px 12px rgba(0,0,0,0.08)`、`--fc2-shadow-lg: 0 10px 30px rgba(0,0,0,0.12)`、`--fc2-shadow: 0 12px 32px rgba(0,0,0,0.1)`。
- 边框/液体：`--fc2-border: rgba(0,0,0,0.08)`、`--fc2-liquid-border: 1px solid rgba(0,0,0,0.08)`。
- 渐变：`--fc2-accent-grad: linear-gradient(135deg,#e4e4e7,#f4f4f5)`、`--fc2-magnet-grad: linear-gradient(135deg,#d4d4d8,#e4e4e7)`。
- 高光/虹彩：`--fc2-rim-light` 为双 inset 1px（内白 `rgba(255,255,255,0.8)` + 内黑 `rgba(0,0,0,0.05)`）；`--fc2-liquid-iridescent` 为 135° 四段极低透明度渐变（黑 0.03 → 蓝 0.02 → 紫 0.02 → 黑 0.03）。
- 可访问性：`--fc2-focus-ring: 0 0 0 3px rgba(var(--fc2-primary-rgb),0.14)`。
- 滚动条：`rgba(0,0,0,0.15)` / `rgba(0,0,0,0.25)`。

> 注意：浅色主题**没有重定义** `--fc2-opacity-*`、`--fc2-radius-*`、`--fc2-space-*`、`--fc2-motion-*`、`--fc2-z-*`、`--fc2-font*`，这些保持深色段（L1833 起）的定义，属「尺度不随主题变化」的设计决策。

---

## 2. L2073–L2088 站点色域解析（本区间唯一 JS 逻辑）

```js
const SITE_TONE_CLASS_PREFIX = "fc2-site-";              // L2073
const resolveSiteToneKey = (hostname) => {...}           // L2074
const resolveSiteToneClass = (hostname) => `${SITE_TONE_CLASS_PREFIX}${resolveSiteToneKey(hostname)}`; // L2086
```

`resolveSiteToneKey` 用**有序 `String.includes` 链**匹配 hostname（非正则、非精确域），顺序即优先级：

| # | 匹配子串 | 返回 key |
|---|---|---|
| 1 | `fc2ppvdb.com` | `fc2ppvdb` |
| 2 | `fc2db.net` | `fc2db` |
| 3 | `fd2ppv.cc` | `fd2ppv` |
| 4 | `fc2cmadb.com` | `fc2cmadb` |
| 5 | `javdb` | `javdb` |
| 6 | `missav` | `missav` |
| 7 | `supjav.com` | `supjav` |
| 8 | `tktube.com` | `tktube` |
| 9 | `javfc2.xyz` | `javfc2` |
| — | 其他 | `default` |

返回类名形如 `fc2-site-fc2db`，由外部（站点服务）加到 `:root` 上，从而激活下一节的 per-site 变量覆盖。

---

## 3. L2089–L2390 `getSiteFusionStyles(C)` — 站点视觉融合

设计意图：脚本在 9 个宿主站运行，硬编码一套深色会「违和」；本段让增强 UI 的卡片/工具栏**吸取宿主主色调**，通过 4 个 RGB 变量（card / card-alt / toolbar / accent）+ 4 个 alpha 变量参数化。

### 3.1 全局默认层 `:root`（L2094–L2123）
- 宿主底色：`--fc2-host-bg-rgb: 16,18,22`；`--fc2-host-bg-luma: 21`（亮度值，供对比度计算用）。
- 站点四色（默认中性冷灰）：`--fc2-site-card-rgb: 31,34,41`、`--fc2-site-card-alt-rgb: 24,28,35`、`--fc2-site-toolbar-rgb: 24,27,34`、`--fc2-site-accent-rgb: 165,178,198`。
- 透明度四档：`--fc2-site-card-alpha: 0.9`、`--fc2-site-card-alt-alpha: 0.84`、`--fc2-site-toolbar-alpha: 0.96`、`--fc2-site-border-alpha: 0.22`。
- 把站点色**反向重绑**到语义变量：`--fc2-bg = rgb(host-bg-rgb)`、`--fc2-surface`、`--fc2-surface-item`、`--fc2-surface-float`、`--fc2-border` 全部改为「站点色 + alpha」。
- `--fc2-accent-grad` / `--fc2-magnet-grad` 改为 145° 双色渐变，透明度取自 `--fc2-opacity-strong` / `--fc2-opacity-muted`。

### 3.2 九站深色覆盖（L2125–L2186）
每站仅覆盖 4–5 个变量（card / card-alt / toolbar / accent），alpha 与结构共用：

| key | card-rgb | card-alt-rgb | toolbar-rgb | accent-rgb | 观感 |
|---|---|---|---|---|---|
| `fc2ppvdb` | 22,29,36 | 18,24,31 | 18,24,30 | 109,157,222 | 冷蓝 |
| `fc2db` | 31,26,27 | 26,22,23 | 25,21,22 | 183,110,121 | 灰玫瑰 |
| `fd2ppv` | 35,28,24 | 30,24,20 | 29,24,20 | 228,174,104 | 暖棕金 |
| `fc2cmadb` | 34,29,25 | 29,25,21 | 29,25,21 | 216,170,110 | 沙金 |
| `javdb` | 31,34,24 | 27,30,20 | 26,29,20 | 203,176,103 | 橄榄金 |
| `missav` | 23,31,38 | 19,27,34 | 20,27,34 | 119,166,216 | 深青蓝 |
| `supjav` | 35,29,26 | 30,24,21 | 30,24,21 | 212,142,117 | 陶土粉 |
| `tktube` | 29,31,35 | 24,26,30 | 24,26,30 | 115,166,214 | 石板蓝 |
| `javfc2` | 24,26,31 | 18,20,24 | 16,18,22 | 0,136,204 | 亮青（品牌色） |

### 3.3 浅色主题站点覆盖（L2188–L2248）
- `:root.fc2-light-theme`（L2188）重置基数：host-bg `246,247,249`；card `251,251,253`；card-alt `245,247,250`；toolbar `255,255,255`；accent `92,109,132`；alpha 提升为 `0.94 / 0.9 / 0.98 / 0.26`（浅色需要更强不透明度才有实体感）。
- 浅色下 8 站覆盖（L2202–L2248），`javfc2` 在浅色段**缺席**（只有 8 条规则，`fc2ppvdb`/`fc2db`/`fd2ppv`/`fc2cmadb`/`javdb`/`missav`/`supjav`/`tktube`），因此 javfc2 浅色沿用中性默认 + 亮青 accent 从深色段继承（深色段 `--fc2-site-accent-rgb: 0,136,204` 仍生效）。浅色 accent 示例：fc2ppvdb `74,114,172`、fc2db `183,110,121`、fd2ppv `170,118,74`、javdb `50,152,220`、missav `82,122,166`、supjav `162,102,86`、tktube `72,118,166`。

### 3.4 卡片融合样式（L2250–L2284）
- `.card-rebuilt, .processed-card:not(.is-minimal)`：双层 `box-shadow`（`0 10px 24px rgba(var(--fc2-host-bg-rgb),0.28)` + `--fc2-shadow-sm`）+ 165° 卡片渐变背景（card→card-alt）。
- `.processed-card.is-detail .info-area`：**双层渐变叠加**（accent 幽灵层 + toolbar→card-alt 纵向层），边框改站点 accent。
- `.video-preview-container`：背景 `rgba(var(--fc2-host-bg-rgb),0.94)`。
- `.enh-toolbar`：站点 toolbar 背景 + accent 边框 + `--fc2-radius-md`。

### 3.5 站点专属比例/轮播修正（L2286–L2389）
- `fc2db`：`.video-preview-container { aspect-ratio: 71/100 }`，`img { object-fit: cover }`（该站封面是竖图，16:9 会露黑边）。
- `javdb`：`aspect-ratio: var(--fc2-javdb-cover-ratio, 2/3)`（**带运行时兜底变量**），`img { object-fit: contain }`（JavDB 封面含文字排版，不能裁）。
- `javfc2`（Owl Carousel 轮播环境，全段 `!important`）：
  - `.owl-carousel`/`.owl-stage-outer` `overflow: hidden`；`.owl-item` `overflow: visible`（裁剪与溢出分层，否则工具提示被切）。
  - `.owl-item .info-area` 背景 0.96 不透明（轮播下透明会与下一张叠影）。
  - `.owl-item .custom-card-title`：`font-size: --fc2-text-xs`、`max-height: 2.8em`、`-webkit-line-clamp: 2`。
  - `.owl-item .card-action-row`：`gap --fc2-space-xs`、`flex-wrap: wrap`、居中。
  - `.owl-item .en-pill-btn`：`padding: 2px var(--fc2-space-sm)`、`min-width: var(--fc2-btn-height-xs)`。
  - `.owl-item .card-meta` → `display:none`（空间不足）。
  - `.processed-card`：`box-shadow: 0 4px 12px rgba(0,0,0,0.5)`、`height:auto`。
  - `.video-preview-container { aspect-ratio: 3/4 }`、`img { object-fit: cover }`；`.info-area { padding: --fc2-space-sm }`；`.custom-card-title { font-size xs; line-height 1.4; height 2.8em }`。
  - **双重边框修复**：`.card-rebuilt { background:none; border:none; box-shadow:none; padding:0 }`。
  - `@media (max-width: 640px)`：`.owl-item .info-area { min-height: 90px; padding: --fc2-space-xs }`；标题 `height: 2.6em`；`.en-pill-btn { font-size: 9px; padding: 1px 4px }`（硬编码 9px/1px/4px）。

---

## 4. L2392–L2717 `getAnimations(C)`

### 4.1 keyframes 清单（21 个在本工厂内 + 1 个在 toast 段，共 22 个）
| 名称 | 行 | 行为要点 |
|---|---|---|
| `fc2-fade-in` | L2398 | opacity 0→1 + `translateY(--fc2-space-sm)`→0 |
| `fc2-card-reveal` | L2410 | 卡片主入场：0% `translate3d(0, --fc2-space-base, 0) scale(0.97)` + `blur(calc(--fc2-blur/3))`；100% 归零 |
| `fc2-content-reveal` | L2423 | 纯 opacity 淡入（用于预览图替换） |
| `fc2-spin` | L2435 | 0→360° |
| `fc2-shimmer` | L2440 | `background-position -200% → 200%`（骨架流光） |
| `fc2-skeleton-pulse` | L2445 | opacity `0.6 → 1 → 0.6` |
| `fc2-pulse` | L2452 | box-shadow 环形扩散，半径用 `--fc2-space-sm`，alpha 0.4→0 |
| `fc2-pulse-sync` | L2458 | scale `0.8→1.1→0.8` + opacity `0.6→1→0.6`（同步点） |
| `fc2-pulse-once` | L2473 | scale 1→1.15→1，中途切到 `--fc2-primary` 底 + `--fc2-on-primary` 字 |
| `fc2-copy-success` | L2484 | scale 1→1.1→1 + 中途 `--fc2-success` 背景 |
| `fc2-magnet-in` | L2493 | 4 段弹性：0.3/blur→1.1 过冲→0.95 回弹→1 |
| `fc2-pop-in` | L2512 | 弹层：`translate(-50%,-45%) scale(0.92)` → `-51% scale(1.02)` → `-50% scale(1)`（**假定元素用 left/top 50% 居中**） |
| `fc2-ripple` | L2528 | opacity `0.24→0`，scale `0.72→1.32` |
| `fc2-gallery-zoom` | L2540 | opacity 0→1 + scale 0.95→1 |
| `fc2-slide-right-in` | L2545 | `translateX(--fc2-space-xl)`→0 |
| `fc2-slide-left-in` | L2550 | `translateX(calc(-1 * --fc2-space-xl))`→0 |
| `fc2-animate-pop` | L2556 | scale 1→1.25→1（0.3s） |
| `fc2-star-burst` | L2562 | scale 0→2.5 + opacity 1→0（收藏星爆） |
| `fc2-glow-pulse` | L2567 | `drop-shadow` 半径 `--fc2-border-width`→`--fc2-space-sm` 呼吸 |
| `fc2-toast-in` | L2574 | `translateX(--fc2-space-xl) scale(0.95)` + blur → 归位 |
| `fc2-toast-out` | L2587 | 反向 + scale 0.95 |
| `fc2-toast-shrink` | L3177 | 定义在 toast 段：width 100%→0（进度条倒计时） |

### 4.2 动画工具类（L2599–L2613）
- `.pulse-once` → `fc2-pulse-once var(--fc2-motion-base) var(--fc2-ease-out)`。
- `.fc2-animate-pop` → `fc2-animate-pop 0.3s var(--fc2-ease-out)`（**唯一硬编码 0.3s 时长**）。
- `.fc2-star-burst::after` → 伪元素画环：`inset: calc(-1 * --fc2-space-sm)`、`border: --fc2-border-width solid --fc2-primary`、`border-radius: --fc2-radius-full`、`forwards`、`pointer-events:none`。

### 4.3 减动效兜底（L2615–L2716）
`@media (prefers-reduced-motion: reduce)` 下用 4 组 `:is()` 选择器（元素本体 / `*` / `*::before` / `*::after`）覆盖 14 个作用域根：
`#fc2-modern-ui-host`、`#fc2-enh-settings-host`、`#fc2-enh-settings-container`、`.fc2-enh-settings-panel`、`.fc2-enh-modal-overlay`、`.enh-modal-panel`、`.fc2-action-sheet`、`.fc2-collection-grid`、`.fc2-collection-toolbar`、`.fc2-fab-container`、`.enh-toolbar`、`.enh-viewer-backdrop`、`.card-rebuilt`、`.processed-card`。
- 统一改为 `animation-duration: 0.01ms`、`animation-iteration-count: 1`、`transition-duration: 0.01ms`、`scroll-behavior: auto`（全部 `!important`）。
- 追加第二段 `:is()`：对 `.fc2-tab-content-wrapper`、`.enh-modal-panel`、`.fc2-enh-btn`、`.fc2-btn`、`.fc2-fab-btn`、`.fc2-fab-trigger`、`.resource-btn`、`.btn-actress`、`.enh-viewer-stage img`、`.enh-viewer-stage video` 强制 `transform:none; filter:none`（防止 0.01ms 动画残留 transform 导致模糊/错位）。
- 「不做动画」而不是「不显示」，保证切换后布局稳定。

---

## 5. L2719–L3019 `getBaseStyles(C)` — 重置与基础皮肤

### 5.1 硬重置（L2724–L2756）
- 选择器组：`.fc2-enh-settings-panel`、`.fc2-enh-modal-overlay`、`.enh-modal-panel`、`.fc2-action-sheet`、`.card-action-row`、`.fc2-fab-container` → `all: revert`（先抹掉宿主站样式）+ `box-sizing: border-box` + `-webkit-tap-highlight-color: transparent` + `-webkit-touch-callout: none`（禁长按菜单）+ 四属性（background-color / color / border-color / box-shadow）统一 `--fc2-motion-slow` 过渡。
- 后代统一字体：`*:not(svg):not(path):not(circle):not(rect):not(line):not(polyline):not(polygon)` —— 强制 `--fc2-font`、`--fc2-text-base`、`line-height --fc2-line-base`、`letter-spacing: normal`、`text-transform: none`、`color: --fc2-text`、`text-rendering: optimizeLegibility`、`-webkit-font-smoothing: antialiased`。**排除 SVG 子元素**是关键手段：否则 `fill` 继承会被 `color` 覆盖、图标变形。（注意 L2740 与 L2741 是重复行，`.fc2-enh-settings-panel` 被写了两遍——打包残留。）
- 图标修复（L2759–L2768）：设置面板与 FAB 容器内 `svg, .fc2-icon` → `display:inline-flex`、居中、`vertical-align:middle`、`color:inherit`。
- 标题尺度（L2771–L2781）：`h2 → --fc2-text-xl / --fc2-line-tight`；`h3 → --fc2-text-lg`；`h4 → --fc2-text-base`；统一 `font-weight: --fc2-font-semibold`、`margin/padding: 0`。
- 表单控件（L2784–L2790）：`label/input/select/button → --fc2-text-sm`。

### 5.2 下拉框自绘皮肤（L2796–L2837）
`select, .fc2-select` 关键手段：
- `appearance:none` + `-webkit-appearance:none` 去掉原生箭头。
- 用**内联 data URI SVG** 画箭头：`url("data:image/svg+xml,%3Csvg ... viewBox='0 0 320 512'%3E%3Cpath fill='%239494a0' d='M137.4 374.6...'/%3E%3C/svg%3E")`，填充色硬编码 `#9494a0`（与 `--fc2-text-muted` 近似但**不复用变量**，浅色主题下不会自动适配）。
- `background-position: right var(--fc2-space-sm) center`；`background-size: var(--fc2-btn-pad-xs)`；右内距 `--fc2-space-xl` 给箭头留位；`min-height: --fc2-btn-height-md`。
- `color-scheme: light dark` 让原生下拉列表跟随系统深色。
- hover：边框转 `--fc2-text-dim` + 背景 `rgba(--fc2-primary-rgb, --fc2-opacity-subtle)`；focus：边框 `--fc2-primary` + `--fc2-focus-ring`。
- `option` 单独设 `background: --fc2-bg; color: --fc2-text`；`:checked, :hover` → `--fc2-primary` 底 + `--fc2-on-primary` 字。

### 5.3 作用域滚动条（L2844–L2976）
同一 14 根作用域列表（含 `.card-rebuilt`、`.card-action-row`、`.info-area`）重复 4 次，分别定义 `::-webkit-scrollbar`、`*::-webkit-scrollbar`、`::-webkit-scrollbar-track`、`::-webkit-scrollbar-thumb` 及 hover：
- 宽高：`calc(var(--fc2-space-sm) - var(--fc2-space-xxs))`（**用间距差算宽度**，非字面值）。
- track 透明；thumb `--fc2-scrollbar-thumb`、圆角 `--fc2-btn-radius`；hover `--fc2-scrollbar-hover`。

### 5.4 功能隐藏类与布局工具（L2978–L3018）
- `.hide-no-magnet, .hide-censored, .hide-viewed, .is-hidden → display:none`。
- **`:has()` 上浮隐藏**（L2986–L2990）：`[data-enh-grid-container] > *:has(.hide-no-magnet)` 等三条 —— 卡片被隐藏匹配时连**父级网格单元**一起隐藏，避免留下空白格。这是本脚本网格布局不塌陷的关键。
- `.is-invisible → visibility:hidden`（占位但不可见）。
- `body.fc2-settings-open { overflow: hidden }` —— 设置面板打开时锁滚动。
- `.fc2-ml-sm` 工具类。
- `#fc2-enh-settings-host { position:fixed; inset:0; z-index: var(--fc2-z-settings) }`；`#fc2-enh-settings-container { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding: --fc2-space-md }`。

---

## 6. L3021–L3077 `base(_C)`

- **等宽字体穿透**（L3027–L3034）：`.fc2-stat-value`、`.fc2-id-badge`、`.fc2-stat-label`、`.fc2-password-wrapper input`、`#debug-log-list` → `font-family: var(--fc2-font-mono) !important; letter-spacing: -0.02em`。视觉意图：ID/数值/密码/日志用等宽，营造「工业感」。
- 全局 `*,::before,::after { box-sizing: border-box }`。
- `.fc2-icon`（L3040）：`inline-flex` + 1em×1em + `vertical-align: -0.125em`（基线微调，与文字对齐的固定魔数）；`.fc2-icon svg { width/height:100%; fill: currentColor }`。
- `.fc2-icon-dropdown-caret`（L3055）：`margin-left: --fc2-space-xs`、`opacity: --fc2-opacity-dim`、`font-size: --fc2-text-xs`、1em 方块。
- `.dim`：`opacity: --fc2-opacity-dim; color: --fc2-text-muted`。
- 工具类两条：`.fc2-mt-sm { margin-top: --fc2-space-sm }`、`.fc2-gap-sm { gap: --fc2-space-sm }`。

---

## 7. L3079–L3200 `toast(_C)` — 通知系统

- `.fc2-toast-container`（L3084）：`position:fixed`、`top/right: --fc2-space-md`、`z-index: --fc2-z-toast`、`flex-direction:column`、`gap: --fc2-space-sm`、`pointer-events:none`（容器不挡点击，只有子项恢复 `auto`）。
- `.fc2-toast-item`（L3095）：`min-width: --fc2-layout-toast-min-width`、`max-width: --fc2-layout-toast-max-width`、`padding: --fc2-space-sm --fc2-space-md`、`background: --fc2-surface-float`、`border-radius: --fc2-radius-md`、`box-shadow: --fc2-shadow-lg`、字号 `--fc2-text-base`、字重 `--fc2-font-medium`、`backdrop-filter: blur(--fc2-blur)`（含 `-webkit-` 前缀）、`border: --fc2-border-width`、**初始 `opacity:0`** 靠 `animation: fc2-toast-in ... forwards` 拉起、`pointer-events:auto`。
- `.fc2-toast-item.hiding` → `fc2-toast-out var(--fc2-motion-slow)`。
- 子结构：`.fc2-toast-icon`（`--fc2-text-xl`、`margin-right --fc2-space-sm`、`flex-shrink:0`）、`.fc2-toast-content`（`flex-grow:1`、`line-height:1.4`、`word-break:break-word`）、`.fc2-toast-close`（无边框按钮、`--fc2-text-dim`、圆角 full、hover 底 `--fc2-surface-item`、`focus-visible` 外描边 `calc(--fc2-border-width * 2)` + 偏移 `--fc2-space-xxs`）。
- `.fc2-toast-progress`（L3159）：贴底、`height: --fc2-space-xxs`、宽 100%、`transform-origin:left`（配合 `fc2-toast-shrink` 做倒计时条）。
- 类型修饰（L3168–L3175）：`.toast-success/.toast-error/.toast-warn/.toast-info` 各加 `border-left: --fc2-space-xs solid` 对应语义色；同名的 `.fc2-toast-icon` 组合选择器控制图标着色（写法 `.toast-success.fc2-toast-icon`）。
- `.fc2-toast-action`（L3182）：胶囊小按钮，底 `rgba(--fc2-primary-rgb, --fc2-opacity-subtle)`、边 `--fc2-opacity-20`、字 `--fc2-text-xs` / `--fc2-font-semibold`、hover 反色为 primary 实底。

---

## 8. L3202–L3412 `fab(_C)` — 悬浮动作按钮

- 容器 `.fc2-fab-container`（L3207）：`fixed`、`bottom/right: --fc2-space-lg`、`z-index: --fc2-z-fab`、纵向 flex、`gap: --fc2-space-base`、`pointer-events:none`、`max-height: 90vh`。
- `.fc2-fab-trigger`（L3226）：尺寸 `calc(var(--fc2-space-lg) + var(--fc2-space-lg))`（= 2×space-lg，非字面 px）；背景 `--fc2-accent-grad`；边框 `--fc2-liquid-border`；圆角 full；`box-shadow: --fc2-shadow, --fc2-rim-light`；字号 `--fc2-text-xl`；`touch-action:none`（供拖拽定位）；`will-change:transform`；`backdrop-filter: blur(--fc2-blur)`。
  - hover `scale(1.12)`；active `scale(0.92)`。
  - `.active`：`rotate(135deg)`（+ 变 ×）+ 主题反色 + `animation: fc2-float 3s ease-in-out infinite`（**`fc2-float` 未在本区间定义**，应来自其他段）；`.active:hover` → `scale(1.1) rotate(135deg)` 且 `animation-play-state: paused`。
- `.fc2-fab-actions`（L3267）：默认 `opacity:0`、`translateY(--fc2-space-lg) scale(0.8)`、`pointer-events:none`；展开尺寸 `width: calc(--fc2-space-2xl + --fc2-space-lg)`、`max-height:60vh`、`overflow-y:auto`、`padding/margin-bottom: --fc2-space-sm`、背景 `--fc2-liquid-bg` + `blur(--fc2-blur) saturate(--fc2-glass-saturate)`、`scrollbar-width:thin` + `scrollbar-color: --fc2-primary transparent`、`touch-action: pan-y`。
  - `::before` 噪点层：`--fc2-glass-noise`、`opacity: 0.05`、`z-index:0`。
  - `::-webkit-scrollbar` 宽 `calc(--fc2-space-sm - --fc2-space-xxs)`，thumb 用 `--fc2-primary` 实色 + `--fc2-radius-full` + `--fc2-border-width` 边框。
  - `.visible` → `opacity:1; translateY(0) scale(1); pointer-events:auto`。
  - **逐项入场延迟**（L3322–L3326）：第 1–5 个子项 `transition-delay` 依次 `0.05s / 0.1s / 0.15s / 0.2s / 0.25s`（仅 5 档，超过 5 个无延迟）。
- `.fc2-fab-btn`（L3328）：`--fc2-btn-height-lg` 正方形、`--fc2-surface-item` 底、`--fc2-text-dim` 字、`--fc2-radius-full`、字号 `--fc2-text-lg`、`z-index: --fc2-z-fab`；hover → primary 幽灵底 + `scale(1.15)` + `--fc2-shadow-md`；`.active` → primary 实底 + `box-shadow: 0 0 calc(--fc2-space-sm + --fc2-space-base) rgba(--fc2-primary-rgb, --fc2-opacity-40)`。
- **tooltip 用伪元素 + `attr(data-title)`**（L3367–L3390）：`content:attr(data-title)`、`right: calc(--fc2-space-2xl + --fc2-space-base)`、`background: rgba(--fc2-black-rgb, --fc2-opacity-strong)`、`--fc2-text-xs`、`white-space:nowrap`、`backdrop-filter:blur`、默认 `visibility:hidden/opacity:0`、hover 淡入并平移 `--fc2-space-xs`。**这是 FAB 按钮必须带 `data-title` 属性的原因。**
- `.fc2-sync-dot`（L3392）：`position:absolute`、`top/right: calc(-1 * --fc2-space-xxs)`（右上角外挂）、尺寸 `--fc2-btn-pad-xs`、默认 `--fc2-text-muted`、边框 `--fc2-border-width solid --fc2-bg`（用背景色描边做出「挖空」效果）。
  - `.syncing` → `--fc2-info` + `fc2-pulse-sync 1.5s infinite`；`.success` → `--fc2-success`；`.error` → `--fc2-danger`；`.conflict` → `--fc2-warn`。四种状态对应同步服务的结果机。

---

## 9. L3414–L4000 `card(C)` — 卡片系统（前段，未完）

### 9.1 基座（L3419–L3436）
`.card-rebuilt`：`position:relative`、纵向 flex、`padding/margin: 0 !important`、`min-width:0`（网格不溢出关键）、入场 `animation: fc2-card-reveal var(--fc2-motion-slow) var(--fc2-ease-out) backwards !important`、`will-change: transform, opacity`、**`container-type: inline-size; container-name: card`**（启用容器查询，见 §9.6）、`transition:none !important`。
`.has-active-dropdown → z-index: var(--fc2-z-dropdown) !important`。

### 9.2 全局可见性开关（L3439–L3449）
- `body.hide-viewed-btn .btn-toggle-view { display:none }`。
- `body.hide-id-badge .fc2-id-badge { display:none }`。
- `body.fc2-searching` 时：`非 .search-match 的 .card-rebuilt` 隐藏，且 `[data-enh-grid-container] > *:has(.card-rebuilt:not(.search-match))` 连网格单元隐藏；命中项播 `fc2-fade-in-scale`（**该 keyframes 未在本区间定义**）。

### 9.3 `.processed-card` 主形态（L3451–L3484）
`flex: 1 1 auto`、`height:100%`、`background: --fc2-surface`、`border: --fc2-border-width solid --fc2-border`、`border-radius: --fc2-radius-lg`、`overflow: visible`（下拉/提示可溢出）、transition 三属性（transform / box-shadow `--fc2-motion-slow`，border-color `--fc2-motion-base`）。
- hover：`translateY(calc(-1 * --fc2-space-sm)) scale(1.02)` + 边框 primary 幽灵 + `--fc2-shadow` + 1px primary 环 + `z-index: --fc2-z-dropdown`（浮起）。
- `.has-active-dropdown` → `z-index: var(--fc2-z-tooltip)` + `overflow:visible`。
- `.is-viewed` → `border-color: var(--fc2-accent)`（仅边框变色，不做整体降透明度）。

### 9.4 详情页海报态 `.is-detail`（L3487–L3551）
- `width:100%`、`max-width: var(--fc2-layout-max-width)`、`height:auto`、`margin-inline:auto`、`overflow:hidden`、`box-shadow: --fc2-shadow-md`。
- `.video-preview-container` 取消固定比例：`aspect-ratio:auto`、`height:auto`、`background:transparent`、底边框分隔；内部 `img` 改 `position:static` + `width:100%` + `height:auto` + `object-fit:cover`（**从绝对定位的 16:9 裁切改为文档流整图**）。
- `.info-area`：`gap: --fc2-space-sm`、`padding: --fc2-space-md --fc2-space-md --fc2-space-lg`、纵向渐变（primary subtle→ghost）。
- `.custom-card-title`：`height:auto`、`-webkit-line-clamp:3`、`font-size: --fc2-text-lg`、`line-height: --fc2-line-tight`、`margin-bottom: --fc2-space-xs`。
- `.preserved-icons-container`、`.card-meta`（`font-size: --fc2-text-xs`、`gap --fc2-space-sm`）、`.card-meta-row`/`.card-action-row`（`gap --fc2-space-base`）、`.card-primary-actions`/`.card-secondary-actions`/`.resource-links-container` 均设 `min-width:0`。

### 9.5 合集极简态 `.is-minimal`（L3554–L3597）
`height:auto`、`padding-top:0`、`aspect-ratio:auto`、`border-radius: --fc2-radius-md`、`overflow:hidden`。
- `.card-top-right-controls` 收紧到 `--fc2-space-xs`，且 `> *` 全部 `display:none`（收藏页不显示悬浮控件）。
- `.fc2-id-badge` 隐藏；`.info-area` 无背景无上边框、padding `--fc2-space-xs --fc2-space-sm --fc2-space-sm`。
- `.custom-card-title`：`clamp:1`、`font-size: --fc2-text-xs`、`padding-right: --fc2-space-xl`（给右侧角标留位）、`margin-bottom:0`。
- `.card-left-actions` 隐藏。

### 9.6 预览区与媒体层（L3599–L3660）
- `.video-preview-container`：`aspect-ratio: 16/9`、背景 `--fc2-bg`、上圆角 `--fc2-radius-lg`、`overflow:hidden`。
- `video, img.static-preview`：`object-fit:contain`、`opacity:0`、`position:absolute`、`top/left:0`、`translate3d(0,0,0)`（强制合成层）、`transition: opacity --fc2-motion-base`。
- `.fc2-reveal-content:not(.hidden)` → `fc2-content-reveal 0.4s var(--fc2-ease-out) forwards`（**硬编码 0.4s**）。
- 未激活态 `:not(.fc2-preview-active)`：静态图 `opacity:1`、`animation:none`、`filter:none`；`video` 强制 `opacity:0` + `pointer-events:none`（防误播/误点）。
- `.hidden` 类 → `opacity:0` + 禁点。
- `.preview-element`：绝对定位、`transition: opacity --fc2-motion-slow`；`.preview-element.hidden` 同前。

### 9.7 胶囊按钮组（L3662–L3715）
- `.resource-links-container .btn-play-fullscreen` 与 `.card-primary-actions .btn-play-fullscreen` → 文字色 `--fc2-success`，hover 底 `rgba(--fc2-success-rgb, 0.1)`。
- `.info-area`：纵向 flex、`justify-content: flex-end`、`flex-grow:1`、padding `--fc2-space-base`、背景 `--fc2-surface-item`、上边框、下方圆角 `--fc2-radius`。
- `.custom-card-title`：`display:-webkit-box` + `-webkit-line-clamp:2` + `height: var(--fc2-btn-height-md)`（**固定两行高度，保证网格对齐**）、`font-size: --fc2-text-sm`、`line-height:1.5`、`font-weight: --fc2-font-semibold`、hover 转 `--fc2-primary`。
- `.preserved-icons-container`：flex wrap、`gap --fc2-space-xs`、`min-height:0`；`> * { flex:0 0 auto; max-width:100% }`。

### 9.8 元信息行与槽位（L3717–L3749）
- `.card-meta-row`：`space-between` + `gap --fc2-space-sm` + `margin-bottom --fc2-space-sm`。
- `.card-identity-slot`（`flex:1 1 auto; min-width:0`，放 ID/女优）、`.card-status-slot`（`flex:0 0 auto`）、`.card-secondary-actions`、`.card-left-actions`（`margin-top:auto`，贴底）。
- 这是「槽位化布局」：同一张卡片在不同站点/形态下把按钮塞进不同 slot，无需改 HTML 结构。

### 9.9 胶囊容器（三份同构实现）
`.resource-links-container`（L3751）、`.card-primary-actions` + `.card-left-actions`（L3843）三处样式几乎重复：
- 容器：横向 flex、`gap: 0 !important`、`border-radius: --fc2-radius-full`、背景 `--fc2-surface-item`、`border: --fc2-border-width`、`box-shadow: --fc2-shadow-sm`、`backdrop-filter: blur(--fc2-blur)`、`overflow:hidden`、`padding:0`、`height: var(--fc2-btn-height-sm)`。
- 子项：透明化所有自身装饰（`background/border/border-radius/box-shadow/backdrop-filter` 全 done）、`display:inline-flex` 居中、`padding: 0 --fc2-space-sm`、`white-space:nowrap`、`height:100% !important`、`flex: 0 0 auto`（防拉伸）、hover 幽灵底。
- **分隔线**：`> *:not(:last-child) { border-right: var(--fc2-border-width) solid rgba(--fc2-primary-rgb, --fc2-opacity-subtle) }` —— 用兄弟分隔线而非 gap 实现分段胶囊。
- `:empty` 容器隐藏（L3866–L3870）：`.card-primary-actions:empty, .card-left-actions:empty, .resource-links-container:empty { display:none }`。
- `.resource-links-container .magnet` → 文字色 `--fc2-primary`、取消动画/背景，hover 底 `rgba(--fc2-primary-rgb,0.1)`。
- `.card-overflow-actions { margin-left:0 }`；`.card-action-stash { display:none !important }`（暂存隐藏按钮，供「更多」菜单读取）。
- `.processed-card.no-magnet` → 边框 primary 幽灵。

### 9.10 三档卡片密度（body 级开关）
- **minimal**（`body.card-density-minimal`，L3925–L3954）：`.info-area` padding `--fc2-space-sm --fc2-btn-pad-xs`、`gap --fc2-space-xxs`；标题 `clamp:2`、`min-height: 2.4em`、`font-size: --fc2-text-xs`、`line-height: 1.2`；`.card-meta` `font-size: 10px`、`opacity: 0.8`，且 `> *:not(.fc2-id-badge)` 全隐藏（**只留 ID**）；`.resource-btn` 高度 `--fc2-btn-height-xs`、`font-size: 11px`。
- **balanced**（L3956–L3959）：仅改标题 —— `clamp:2`、`height: calc(var(--fc2-btn-height-md) + var(--fc2-space-xxs))`。
- **immersive**（L3961–L3985）：`.info-area` padding `--fc2-space-md`、`gap --fc2-space-base`、背景纵向渐变（`surface-item`→`surface-low`）；标题 `clamp:3`、`min-height: 4.5em`、`font-size: --fc2-text-lg`、`letter-spacing: --fc2-letter-tight`、`line-height:1.5`；`.card-meta` `--fc2-text-xs`；`.resource-btn` 高 `--fc2-btn-height-md`、padding `0 --fc2-space-md`、字号 `--fc2-text-base`。

### 9.11 容器查询（L3987–L4000，被区间截断）
`@container card (max-width: 280px)` —— 卡片容器自身宽度 ≤280px 时：`.info-area` padding 收紧到 `--fc2-space-xs --fc2-space-sm`；`.card-meta-row`/`.card-action-row` 允许换行、`gap --fc2-space-xs`；`.custom-card-title` 回到 `clamp:2` + `height:auto`（后续行在 L4001 之后）。
> 因为 `.card-rebuilt` 声明了 `container-name: card`，这套规则**只按卡片自身宽度**触发，与视口无关 —— 这是不用 `@media` 的理由：同一屏内大卡/小卡可各自适配。

---

## 10. 本区间出现的类名总清单（可直接用于文档索引）

**组件根/容器**：`fc2-enh-settings-panel`、`fc2-enh-modal-overlay`、`fc2-enh-settings-host`(#)、`fc2-enh-settings-container`(#)、`enh-modal-panel`、`fc2-action-sheet`、`fc2-fab-container`、`fc2-fab-actions`、`fc2-fab-trigger`、`fc2-fab-btn`、`enh-toolbar`、`enh-viewer-backdrop`、`fc2-collection-grid`、`fc2-collection-toolbar`、`fc2-tab-content-wrapper`、`fc2-toast-container`、`fc2-toast-item`、`fc2-toast-icon`、`fc2-toast-content`、`fc2-toast-close`、`fc2-toast-progress`、`fc2-toast-action`、`fc2-modal-overlay`(隐含)、`fc2-enh-btn`、`fc2-btn`、`enh-viewer-stage`、`btn-actress`、`en-pill-btn`。

**卡片体系**：`card-rebuilt`、`processed-card`、`is-detail`、`is-minimal`、`is-viewed`、`no-magnet`、`video-preview-container`、`static-preview`、`preview-element`、`fc2-preview-active`、`fc2-reveal-content`、`info-area`、`custom-card-title`、`preserved-icons-container`、`card-meta`、`card-meta-item`、`card-meta-row`、`card-identity-slot`、`card-status-slot`、`card-secondary-actions`、`card-primary-actions`、`card-left-actions`、`card-action-row`、`card-overflow-actions`、`card-action-stash`、`card-top-right-controls`、`resource-links-container`、`resource-btn`、`magnet`、`btn-play-fullscreen`、`fc2-id-badge`、`btn-toggle-view`、`search-match`、`has-active-dropdown`。

**状态/工具**：`hidden`、`is-hidden`、`is-invisible`、`hide-no-magnet`、`hide-censored`、`hide-viewed`、`dim`、`fc2-icon`、`fc2-icon-dropdown-caret`、`fc2-select`、`fc2-stat-value`、`fc2-stat-label`、`fc2-password-wrapper`、`fc2-mt-sm`、`fc2-ml-sm`、`fc2-gap-sm`、`pulse-once`、`fc2-animate-pop`、`fc2-star-burst`、`fc2-sync-dot`(+`syncing/success/error/conflict`)、`toast-success/error/warn/info`、`hiding`、`visible`、`active`。

**body / root 级开关**：`fc2-light-theme`(root)、`fc2-site-{key}`(root)、`fc2-settings-open`、`hide-viewed-btn`、`hide-id-badge`、`fc2-searching`、`card-density-minimal`、`card-density-balanced`、`card-density-immersive`。

**数据属性**：`[data-enh-grid-container]`、`data-title`（FAB tooltip 文本源）。

---

## 11. 本区间引用的 CSS 变量分类（未在此定义、来自 L1833 深色段）

- 间距尺度：`--fc2-space-xxs/xs/sm/base/md/lg/xl/2xl`
- 圆角：`--fc2-radius/-sm/-md/-lg/-full`、`--fc2-btn-radius`
- 动效：`--fc2-motion-fast/base/slow`、`--fc2-ease-out`、`--fc2-ease-standard`
- 层级：`--fc2-z-fab`、`--fc2-z-toast`、`--fc2-z-tooltip`、`--fc2-z-dropdown`、`--fc2-z-settings`
- 排版：`--fc2-font`、`--fc2-font-mono`、`--fc2-text-xs/sm/base/lg/xl`、`--fc2-line-base/-tight`、`--fc2-font-medium/-semibold`、`--fc2-letter-tight`
- 控件尺寸：`--fc2-btn-height-xs/sm/md/lg`、`--fc2-btn-pad-xs`、`--fc2-border-width`
- 透明度：`--fc2-opacity-ghost/subtle/dim/muted/strong/20/40`
- 玻璃：`--fc2-blur`、`--fc2-glass-saturate`、`--fc2-glass-noise`
- 布局：`--fc2-layout-max-width`、`--fc2-layout-toast-min-width`、`--fc2-layout-toast-max-width`
- 其他：`--fc2-black-rgb`、`--fc2-javdb-cover-ratio`（运行时注入兜底 2/3）

---

## 12. 交叉引用与遗留问题（写文档时需注意）

1. `fc2-float`（L3259）与 `fc2-fade-in-scale`（L3448）在本区间被引用但**全文件搜索仅此两处引用、无 `@keyframes` 定义**（已用 `Select-String` 验证：全文命中行号仅 3259 与 3448）→ 死引用，视觉上退化为无动画，不影响功能。
2. 本区间 `getSiteFusionStyles` / `getAnimations` / `getBaseStyles` / `base` / `toast` / `fab` / `card` 均由 L6809 `getComponentStyles(C)` 汇总，再经 L7251 `getConsolidatedCss()` 拼接为单个 `<style>`。
3. `.card-rebuilt` 的三份近乎重复的胶囊样式（resource-links / primary-actions / left-actions）属历史叠加，任何修改需三处同步。
4. 唯一硬编码颜色出现在：select 箭头 SVG `%239494a0`（L2802）、javfc2 阴影 `rgba(0,0,0,0.5)`（L2344）、移动端 `9px/1px/4px`（L2386–L2387）、`card-meta 10px` 与 `resource-btn 11px`（L3941/L3953）、`2.4em/4.5em/2.8em/2.6em` 高度。这些在浅色主题下不会自动适配，是已知视觉债。
5. `.processed-card` 的 `overflow: visible` 与 `border-radius` 组合意味着子元素必须自己裁圆角（故 `.video-preview-container` 单独设 `overflow:hidden` + 上圆角）。
