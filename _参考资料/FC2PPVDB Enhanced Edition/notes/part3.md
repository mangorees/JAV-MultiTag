# FC2PPVDB Enhanced Edition — 精读笔记 Part 3（第 4001–6000 行）

> 区间性质：**纯 CSS-in-JS 生成器区**。这 2000 行没有任何业务逻辑，全部是若干 `const xxx = (C) => \`...\`` 模板字符串函数，返回注入到页面的样式表片段，最终由 `getComponentStyles`（6809-6827）拼接。理解本区间的关键不是"某个功能怎么跑"，而是**这套设计系统的 token 结构 + 组件类命名契约 + 响应式策略**。
>
> 本区间包含 5 个完整的样式模块 + 1 个模块（`card`）的尾部：
> - `card(C)` 尾部：4001–4152
> - `button(C)`：4154–4564
> - `form(_C)`：4566–4792
> - `tabs(_C)`：4794–4956
> - `settings(_C)`：4958–5915
> - `modal(_C)`：5917–6114（尾部超出区间，止于 6114）

---

## 0. 前置上下文（本区间反复引用，必须先掌握）

### 0.1 类名常量来源 `CSS_CLASSES`（125-157 定义）
模板里出现 `.${C.xxx}` 的地方，`C` 就是 `CSS_CLASSES`。本区间用到的映射（行号 125-157）：

| 键 | 实际类名 |
|---|---|
| `cardRebuilt` | `card-rebuilt` |
| `processedCard` | `processed-card` |
| `noMagnet` | `no-magnet` |
| `infoArea` | `info-area` |
| `customTitle` | `custom-card-title` |
| `fc2IdBadge` | `fc2-id-badge` |
| `cardMeta` | `card-meta` |
| `cardActionRow` | `card-action-row` |
| `badgeCopied` | `copied` |
| `resourceLinksContainer` | `resource-links-container` |
| `resourceBtn` | `resource-btn` |
| `btnLoading` | `is-loading` |
| `btnMagnet` | `magnet` |
| `buttonText` | `button-text` |

注意 `badgeCopied: "copied"` 和 `btnMagnet: "magnet"` 是**裸类名**，不带 `fc2-` 前缀，因此 4402 的 `.fc2-id-badge.copied` 与宿主站自身可能存在的 `.copied` 有潜在样式串扰风险。

### 0.2 设计 token（`:root` 定义于 1847–1999，本区间只消费不定义）
本区间高频引用的值，原样抄录以便读懂所有 `var()`：

- 透明度阶梯：`--fc2-opacity-ghost:0.02`、`-04:0.04`、`-subtle:0.08`、`-10:0.1`、`-12:0.12`、`-15:0.15`、`-16:0.16`、`-20:0.2`、`-24:0.24`、`-30:0.3`、`-muted:0.35`、`-40:0.4`、`-45:0.45`、`-dim:0.6`、`-strong:0.85`、`-full:1`
- 语义色：`--fc2-primary:#ffffff`（暗色主题下"主色"就是纯白）、`--fc2-on-primary:#000000`、`--fc2-success:#34d399`、`--fc2-danger:#f87171`、`--fc2-warn:#fab387`、`--fc2-info:#89b4fa`、`--fc2-text:#f4f4f7`、`--fc2-text-dim:#9494a0`、`--fc2-text-muted:#62626e`、`--fc2-bg:#0a0a0c`
- RGB 通道变量（供 `rgba(var(--x-rgb), a)` 用）：`--fc2-primary-rgb:255,255,255`、`--fc2-black-rgb:0,0,0`、`--fc2-success-rgb:52,211,153`、`--fc2-danger-rgb:248,113,113`、`--fc2-warn-rgb:250,179,135`
- 间距：`xxs:2px / xs:4px / sm:8px / base:12px / md:16px / lg:24px / xl:32px / 2xl:40px`
- 字号：`xs:12px / sm:13px / base:14px / lg:16px / xl:20px`；字重 `400/500/600/700`
- 圆角：`sm:6px / md:12px / lg:16px / xl:20px / full:9999px`；按钮专用 `--fc2-btn-radius:10px`
- 按钮高度：`xs:28px / sm:32px / md:36px / lg:44px`；内边距 `pad-xs:10px / pad-sm:12px / pad-md:16px`
- 动效：`--fc2-motion-fast:0.18s / base:0.24s / slow:0.38s`；曲线 `ease-out:cubic-bezier(0.16,1,0.3,1)`、`ease-spring:cubic-bezier(0.34,1.56,0.64,1)`、`ease-standard:cubic-bezier(0.4,0,0.2,1)`
- 布局：`--fc2-layout-max-width:1180px`、`--fc2-layout-modal-max-height:900px`、`--fc2-layout-panel-min-height:200px`、`--fc2-layout-portal-min-width:180px`、`--fc2-layout-sidebar-min-width:120px`、`--fc2-layout-rail-width:140px`、`--fc2-layout-flex-basis-md:160px`、`-lg:220px`、`--fc2-layout-pane-width:320px`、`--fc2-layout-dialog-max-width:500px`、`--fc2-layout-log-max-height:240px`、`--fc2-sidebar-width:240px`
- z-index：`toast 2147483647 / gallery 2147483645 / actionsheet 2147483640 / fab 2147483620 / modal 2147483600 / settings 2147483550 / overlay 2147483500 / dropdown 1000`
- 玻璃拟态：`--fc2-blur:12px`、`--fc2-liquid-bg:#0a0a0c`、`--fc2-liquid-iridescent`（135° 四段半透明白/蓝/品红渐变）、`--fc2-rim-light`（双向 inset 1px 高光）、`--fc2-focus-ring:0 0 0 3px rgba(primary,.18)`

---

## 1. `card(C)` 尾部：容器查询 + 卡片多密度 + 选择模式（4001–4152）

`card` 函数本身从 3414 开始，3429-3430 声明了容器：`container-type:inline-size; container-name:card`。本区间是它的收尾，全部围绕"卡片宽度自适应"。

### 1.1 `@container card (max-width: 280px)` 尾段（4001-4018，块起于 3987）
窄卡降级：
- `--fc2-btn-height-sm + --fc2-space-xxs` = 34px 作为标题最小高度（4001）
- `.card-meta-row`、`.card-action-row` 换行（`flex-wrap:wrap`，gap `space-xs`）
- `custom-card-title` 收成 2 行（`-webkit-line-clamp:2`），字号降为 `--fc2-text-xs`
- `.card-primary-actions / .card-secondary-actions / .resource-links-container` 统一 `justify-content:flex-start; margin-left:0; height:var(--fc2-btn-height-xs) !important`（28px，注释：*Shrink buttons for narrow cards*）
- 磁力按钮 `.card-primary-actions .magnet` 用 `flex:1 1 auto; min-width:0` 撑满剩余宽度

### 1.2 `@container card (max-width: 160px)` 超紧凑（4020-4056）
注释 *Ultra-compact mode for very narrow cards (e.g. 3+ columns on mobile)*。与上一档的关键差别：**不再隐藏任何元素，改为允许换行**（4031 注释 *Keep everything visible*）。
- `.info-area` padding 降到 `xxs xs`
- `custom-card-title` 仍保留 2 行，字号硬编码 **11px**（4028）
- `.card-meta / .card-status-slot / .card-primary-actions / .card-secondary-actions / .resource-links-container` 全部 `display:flex !important; flex-wrap:wrap !important; gap:space-xxs`
- 动作容器 `height:auto !important`（从固定高改为随内容长高），`min-height` 用 `--fc2-btn-height-xs`
- 直接子元素字号硬编码 **10px**（4054）

### 1.3 详情卡移动端 `@media (max-width:768px)`（4058-4079）
只作用于 `.processed-card.is-detail`：内边距提到 `space-base`、标题提到 `--fc2-text-base`、meta 行与 `card-action-row` 换行、三个动作区改为 `justify-content:flex-start; width:100%; margin-left:0`。

### 1.4 选择模式（多选批量操作）（4081-4151）
完整的一套"卡片选择"视觉层，类名清单：

| 类名 | 行为 |
|---|---|
| `.card-selection-overlay` | 绝对定位铺满卡片，`pointer-events:none`，`z-index:var(--fc2-z-dropdown)`，圆角 `radius-lg`，`transition: background-color` |
| `.selection-mode-active .card-selection-overlay` | `pointer-events:all; cursor:pointer` —— 只有进入选择模式才可点 |
| `.selection-mode-active:hover .card-selection-overlay` | 悬停淡染 `rgba(primary, 0.05)` |
| `.is-selected .card-selection-overlay` | 染色 `rgba(primary, 0.15)` + `inset 0 0 0 2px` 实线描边 |
| `.card-selection-checkbox` | 24×24 圆角方块，`appearance:none` 自绘，初始 `opacity:0; transform:scale(0.8)`，`transition` 用 `--fc2-ease-spring` 做弹性入场 |
| `.selection-mode-active .card-selection-checkbox` | 显形 `opacity:1; scale(1)` |
| `.card-selection-checkbox:checked` | 背景与边框转 `primary`（白） |
| `.card-selection-checkbox:checked::after` | 用 **6×12px 边框 + rotate(45deg)** 画对勾（4140-4146），`border-width:0 2.5px 2.5px 0`，注意 **2.5px** 这个非标数值 |
| `.selection-mode-active .info-area` | `pointer-events:none` —— 选择模式下屏蔽卡片内部所有交互，避免误触链接 |

设计要点：checkbox 是真正的 `<input type=checkbox>`（有 `:checked` 语义与可访问性），遮罩层负责整卡点击，二者用 `:checked` 与 `.is-selected` 两个独立状态驱动（后者由 JS 加类）。

---

## 2. `button(C)`：统一按钮系统（4154–4564）

注释标题 *UNIFIED BUTTON SYSTEM*。这是全文件唯一的按钮基座，一套规则被 6 种不同按钮复用。

### 2.1 卡片右上角控制簇 `.card-top-right-controls`（4159-4178）
- `position:absolute; top/right: var(--fc2-space-sm)`，`z-index:var(--fc2-z-dropdown)`
- `display:flex; flex-direction:row; flex-wrap:nowrap; align-items:stretch`
- 容器本身承担"胶囊"外观：`background:var(--fc2-surface-item)`、`border`、`border-radius:var(--fc2-radius-full)`、`box-shadow:var(--fc2-shadow-sm)`、双向 `backdrop-filter: blur(var(--fc2-blur))`
- `overflow:hidden; padding:0; gap:0`，`max-width:calc(100% - (var(--fc2-space-sm) * 2))` 防止溢出卡片
- 子元素（4209-4226）被强制**剥掉自身外观**：`background:transparent !important`、无 border、无 radius、无 shadow、无 blur，只保留 `inline-flex` 布局与 `padding:0 var(--fc2-space-sm)`
- 分隔线：`.card-top-right-controls > *:not(:last-child)` 右侧 1px `rgba(primary, subtle)` 竖线（4228-4230）→ 形成分段控件（segmented control）观感

### 2.2 统一按钮基座（4180-4207）
选择器组：`.${C.resourceBtn}, .btn-actress, .verify-cf-btn`。核心手法：
- 背景是**上下渐变**：`linear-gradient(180deg, rgba(primary, var(--fc2-opacity-subtle)), var(--fc2-surface-item))` —— 顶部 8% 白到极浅白，模拟金属/玻璃受光
- 边框 1px `rgba(primary, 0.35)`，圆角 `--fc2-btn-radius`（10px），`min-height:var(--fc2-btn-height-sm)`（32px）
- `box-shadow: inset 0 1px 0 rgba(primary, 0.02)` 顶部极细高光
- `backdrop-filter: blur(12px)`
- transition 逐属性列举（background-color / color / border-color / box-shadow / transform），transform 用更快的 `--fc2-motion-fast`

### 2.3 图标按钮的文字/指针约定
- 4232-4238：`.resource-btn *, .fc2-fab-btn *, .fc2-fab-trigger *, .close-btn *, .verify-cf-btn *` 全部 `pointer-events:none!important` —— 保证点击始终落在按钮本身上（因为按钮内是 SVG/文本碎片），是"图标按钮事件委托"的常见防御。
- 4353-4367：默认**隐藏按钮文字**（`.button-text { display:none !important }`，作用域限 `.processed-card` 与 `.enh-toolbar`），只对三类例外恢复：ID 徽章（`fc2-id-badge`）、工具栏里的女优按钮（`btn-actress`）显示 `inline-block`。中文注释写明 *隐藏所有功能按钮的文字以保持图标化风格*。

### 2.4 ★ CSS 语法破损（4247-4253）
```
4247  .card-top-right-controls > *:hover {
4248      background: rgba(var(--fc2-primary-rgb), var(--fc2-opacity-subtle)) !important;
4249  }
4250      border-color:transparent;
4251      transform:translateY(calc(-1 * var(--fc2-border-width)));
4252      box-shadow:var(--fc2-shadow-md);
4253  }
```
4249 提前闭合了规则，4250-4253 成为**游离的声明块**（无选择器、且多一个 `}`）。浏览器会整段丢弃。后果：设计者原本想做的"hover 上浮 1px + 阴影 md + 边框透明"**从未生效过**。这是本区间最值得记录的缺陷——不是笔误级噪音，而是丢失了一次交互反馈。

### 2.5 交互态
- `:hover`（4240-4245，仅 resourceBtn / btn-actress）：背景 `rgba(primary,0.10)`、边框 `0.30`
- `:active`（4255-4259）：`transform:translateY(0) scale(0.98)` —— 按压回弹
- `:focus-visible`（4261-4269）：`outline: 2px solid primary` + `outline-offset:space-xxs` + `box-shadow:--fc2-focus-ring`，说明作者有意做键盘可访问性
- 涟漪（4271-4295）：`.resource-btn::after / .fc2-fab-btn::after / .fc2-enh-btn::after / .fc2-btn::after` 铺一个 100% 尺寸的 `rgba(primary,0.08)` 覆盖层，`:active` 时触发 `animation:fc2-ripple var(--fc2-motion-slow) var(--fc2-ease-standard)` 并 `opacity:1`。涟漪 keyframes 定义在区间外（2528）。

### 2.6 特殊按钮
- `.verify-cf-btn`（4297-4310）：Cloudflare 验证按钮，走**警告色**语义：`color:var(--fc2-warn)!important`、边框 `rgba(warn,0.30)`；hover 背景 `rgba(warn,0.20)`、文字转 `--fc2-text`、上浮 `space-xxs`、阴影 `0 space-xs calc(space-md - 1px) rgba(warn,0.20)`
- `.btn-actress`（4381-4384）：`margin:space-xs auto; padding:0 var(--fc2-btn-pad-md)`
- `.btn-toggle-view`（4343-4351）：已看/未看切换。`.is-viewed` 时主色文字 + `0.40` 边框 + `rgba(primary,0.08)` 背景；再用四条 `:not(.is-viewed)` / `.is-viewed` 规则互斥切换 `.icon-viewed` 与 `.icon-unviewed` 的 `display`（纯 CSS 双图标切换，不靠 JS 换 innerHTML）
- `resourceBtn.magnet`（4337-4341）：`margin-left:auto` + `animation:fc2-magnet-in`（弹性入场）—— 磁力按钮是卡片主 CTA，被推到行尾
- `.fc2-id-badge`（4386-4408）：等宽字体 `--fc2-font-mono`、`letter-spacing:--fc2-letter-tight`、背景 `rgba(primary,0.02)`、边框 `rgba(primary,0.15)`；`:hover` 边框 `0.40`；`.copied` 态（4402-4408）整体转 `--fc2-success` 绿底 + 反色文字 + `font-weight:700` + `animation:fc2-copy-success` —— 复制成功的即时反馈
- `.card-status-slot .resource-btn`（4369-4374）：状态槽内的按钮固定为 `xs` 档高度、10px 内边距、12px 字号

### 2.7 尺寸档与容器查询（4320-4335）
- 基座：`.resource-btn` 高 `32px`（sm）、padding `12px`、字号 `13px`
- `@container(max-width:250px)`（4326-4330）：右上角按钮高度 `calc(32px - 4px)=28px`，padding `calc(8px - 2px)=6px`，**字号写成 `var(--fc2-btn-pad-xs)` = 10px**（4327）—— 拿内边距 token 当字号用，属于值巧合复用的坏味道
- `@container(min-width:350px)`（4332-4335）：反向放大，padding 写成 `var(--fc2-text-base)`=14px（同类坏味道）

### 2.8 通用按钮 `.fc2-enh-btn / .fc2-btn`（4431-4563）
真正被设置面板复用的按钮组件。定位与变体：
- 基础：`height:var(--fc2-btn-height-md)`（36px）、`gap:space-sm`、渐变背景同 4189 手法、`color:var(--fc2-text-dim)`、`font-weight:600`
- `.fc2-btn-text`（4454-4458）：单行省略（`overflow:hidden; text-overflow:ellipsis; white-space:nowrap`）
- `:hover` 上浮 1px + `shadow-md`；`:focus-visible` 同 2.5
- 变体 `.ghost`（4474-4484）：仅极浅背景 + `subtle` 边框
- 变体 `.micro`（4486-4493）：降到 `--fc2-btn-height-sm`（32px），字号 `--fc2-text-xs`
- 变体 `.icon-only`（4495-4499）：宽度=高度=36px，`padding:0`
- 变体 `.active`（4501-4505）：`rgba(primary,0.15)` 背景 + 主色文字 + `0.30` 边框 —— 用于筛选/开关激活态
- `:disabled`（4507-4511）：`opacity:0.4; cursor:not-allowed; pointer-events:none`（三重保险）
- 变体 `.primary`（4513-4524）：**实心白底黑字**（`background:var(--fc2-primary); color:var(--fc2-on-primary)`），hover 时背景变 `--fc2-text` 并上浮 + 一层负扩散大阴影 `0 space-base btn-height-xs calc(-1*(pad-md + space-xxs))`（约 `0 12px 28px -18px`），即"发光按钮"
- 变体 `.danger`（4526-4534）：`--fc2-danger` 文字 + `rgba(danger,0.20)` 边框，hover 背景 `rgba(danger,0.08)` 且边框转实色
- `.fc2-btn-industrial`（4410-4429）：工业风覆盖件，`overflow:hidden` + `:active` 时 `scale(0.97) translateY(2px)` 并加 **inset 内阴影**模拟按下凹陷；`.primary` 子变体改为 `rgba(primary,0.10)` 半透明而非实底
- 面板内覆盖（4536-4563）：`.fc2-enh-settings-panel` 内的按钮加顶部 inset 高光；primary/danger 的 `:hover` 与 `:active` 单独覆盖成"上浮/凹陷"物理反馈

---

## 3. `form(_C)`：表单元素（4566–4792）

注释 *FORM ELEMENTS (GLASSMORPHISM)*。注意函数参数是 `_C`（下划线前缀 = 未使用），说明本模块完全用固定类名，不消费 `CSS_CLASSES`。

| 类名 | 作用与关键值 |
|---|---|
| `.fc2-enh-form-row` | 行容器：`flex-direction:column`，`padding:space-sm space-md`，下边框 1px，`:hover` 背景 `rgba(primary,0.02)`，`:last-child` 去边框 |
| `.fc2-enh-label` | 12px / 600 字重 / `letter-spacing:0.02em` / `opacity:0.6` |
| `.fc2-enh-select`、`.fc2-enh-input`、`.fc2-enh-textarea` | 三合一输入基座：`width:100%`，`padding:8px 12px`，背景 `rgba(black,0.35)`（**不是半透明白，而是压暗**），`appearance:none` 去掉原生控件外观，圆角 `6px`，13px 字号 |
| `.fc2-enh-select option` | 下拉项用 `--fc2-bg` 实色底（修复原生下拉在暗色下的白底问题）；`option:checked/:hover` 转主色底 + 反色文字 |
| `:focus` (三输入) | 边框转 `--fc2-primary`，背景转 `--fc2-surface`，`box-shadow: 0 0 0 calc(space-xxs + 1px)` = **3px** 主色光晕 |
| `.fc2-enh-checkbox-label` | `display:flex; align-items:center; gap:space-sm; user-select:none` |
| `input[type="checkbox"]`（4645-4683） | ⚠️ **全局选择器，无作用域前缀**，会改写全站所有 checkbox：`appearance:none`，`1.25rem`（20px）见方，圆角 6px。勾选标记用 `::after` + `clip-path:polygon(14% 44%,0 65%,50% 100%,100% 16%,80% 0%,43% 62%)` 画对勾（多边形裁剪而非边框旋转），`transform:scale(0)→scale(1)` 用 `--fc2-ease-spring` 弹性弹出，颜色取 `--fc2-liquid-bg` |
| `.fc2-enh-checkbox-text` | 13px / 600 / `opacity:0.6` |
| `.fc2-enh-form-row.checkbox` | 行改为横向：`flex-direction:row; align-items:center; gap:space-base`，`cursor:pointer` 整行可点（配合 `<label>` 包裹） |
| `.fc2-enh-form-row.checkbox:has(input:checked)` | 用 **`:has()`** 父选择器：勾选后行背景 `rgba(primary,0.02)`，且 `.fc2-enh-checkbox-text` 的 `opacity→1`、`font-weight→600`、颜色转纯白。这是"文字随勾选点亮"的纯 CSS 实现 |
| `.fc2-enh-range`（4693-4710） | 滑块：轨道高 `space-xs`（4px）、圆角 6px；`::-webkit-slider-thumb` 直径 `--fc2-text-base`（14px）、`--fc2-radius-full`、主色填充、`box-shadow:0 0 0 2px var(--fc2-bg)` 做"挖空环" |
| `.fc2-input-group` | 输入框 + 尾部按钮的横向组合，`.fc2-enh-input { flex:1; min-width:0 }` |
| `.fc2-input-toggle`（4755-4785） | 密码显隐按钮：`36×36`（= `--fc2-btn-height-md` 见方）、`flex-shrink:0`、内部 `svg` 强制 `14×14` 且 `fill:currentColor` |
| `input[type="password"]::-ms-reveal/::-ms-clear` | 隐藏 Edge/IE 原生密码眼睛图标（4788-4791），因为自绘了 toggle |

---

## 4. `tabs(_C)`：设置面板导航（4794–4956）

- `.fc2-enh-settings-primary-nav`（4799-4809）：左侧竖向导航，宽 `var(--fc2-sidebar-width)`=**240px**，`border-right`，`overflow-y:auto`，`flex-shrink:0`
- `.fc2-enh-tab-btn`（4811-4864）：整行按钮，`padding:space-base space-md`，默认 `opacity:0.6`，底部 1px 分隔线；`:hover` 背景 `rgba(primary,0.08)`；`.active`（4845-4851）主色文字 + `opacity:1` + **左侧 3px 实色指示条**（`box-shadow: inset calc(1px*3) 0 0 var(--fc2-primary)`，用 inset shadow 而非 border 以免抖动）；`:active` 时 `scale(0.96)`
- `.fc2-icon`（4853-4860）：`font-size:1.1em`，`opacity:0.8`，激活态 `1`
- `.fc2-tab-content-wrapper`（4880-4900）：内容区，`height:100%; overflow-y:auto; scrollbar-width:thin`；入场/出场用**三个类**配合：默认 `opacity:0; transform:translateY(16px) scale(0.98)`；`.fc2-entering` 归位；`.fc2-leaving` 反向 `translateY(-16px) scale(1.02)` 且 `pointer-events:none`。带 `will-change:opacity, transform`
- 内容容器归一（4866-4877）：`.fc2-tab-content-wrapper > :is(.fc2-dashboard-container, .fc2-data-container, .fc2-settings-tab)` 统一 `flex-column; gap:space-md; min-height:100%`；非 `.full-width` 时再用 `width:min(100%, var(--fc2-layout-max-width))` + `margin:0 auto` 居中（**1180px 阅读宽度上限**）
- 移动端 `@media(max-width:768px)`（4903-4955）：导航从左侧竖栏**变成顶部横向胶囊条**——`width:100%`、`flex-direction:row`、`flex-wrap:wrap`、`padding:0.6rem 0.75rem`、`gap:0.5rem`；`.fc2-enh-nav-label` 隐藏（只剩图标）；`.fc2-enh-tab-btn` 变 `border-radius:var(--fc2-radius-full)`、`flex:1 1 auto`、居中，`.active` 变实心白底黑字；图标放大到 `1.4em`；内容区 padding 加 `env(safe-area-inset-bottom)` 适配刘海屏

---

## 5. `settings(_C)`：设置页 / 数据页 / 调试页 / 关于页（4958–5915）

本区间体量最大的一段（约 950 行），实际由 5 个逻辑块拼成。

### 5.1 面板卡片基座（4963-5027）
- `.fc2-enh-settings-group, .fc2-panel-card`：`flex-column`，`background:var(--fc2-surface-item)`，1px 边框，`border-radius:var(--fc2-radius-xl)`（20px），`shadow-sm`，**`backdrop-filter:blur(calc(var(--fc2-blur) * 1.5))`=18px**（全文件唯一放大模糊倍数的组件），`height:100%`，`overflow:hidden`，`will-change:background-color,border-color,transform`
- `:hover`：背景 `rgba(primary,0.08)`、边框 `rgba(primary,0.12)`
- 卡头 `h3 / .fc2-panel-card-heading`（4988-5006）：`padding:space-base space-md`，底边框，背景 `rgba(primary,0.02)`；`h3` 为 **12px / 700 / `text-transform:uppercase` / `letter-spacing:0.08em` / `opacity:0.85`** 的小标签风格
- `.fc2-card-title`：13px / 600 / `opacity:1`
- `.fc2-panel-card-body`：`flex-column`，透明背景，`padding:0`

### 5.2 门户列表（Portal，即各站跳转入口）
- `.portal-grid`（5029-5035）：`grid-template-columns:repeat(auto-fill, minmax(var(--fc2-layout-portal-min-width), 1fr))` —— 每列最小 **180px** 的自适应网格，`gap:0`（靠子项边框当分隔线）
- `.portal-item`（5037-5068）：`flex; align-items:center; gap:space-base`，底边框 `rgba(primary,0.08)`，`cursor:pointer`；内部 `span` 被 `!important` 强制为 13px / 500 / `opacity:0.85`；`:hover` 背景 `rgba(primary,0.08)`；`.active` 用 `inset 0 0 0 1px` 描边表示当前站
- `.fc2-portal-actions`（5107-5114）：门户区顶部操作条

### 5.3 设置页布局（5093-5234）
- `.fc2-settings-grid`（5093-5098）：`grid-template-columns: minmax(0,1.3fr) minmax(var(--fc2-layout-pane-width), 0.9fr)`，`gap:1.5rem` —— **1.3 : 0.9 的主副栏**，副栏最小 320px
- `.fc2-settings-grid-main / -side`：各自 `display:grid; gap:1rem; align-content:start`
- `.fc2-settings-tab`：`flex-column; gap:1rem`
- 数据页行内联覆盖（5127-5154）：`.fc2-data-container .fc2-enh-form-row` 强制 `flex-direction:row !important`，label 固定 `flex:0 0 var(--fc2-layout-rail-width)`（**140px 标签列**），select/input/input-group 吃剩余宽度 —— 形成"左标签右控件"的表单行
- `.fc2-settings-preset-bar`（5156-5158）：`display:none` —— **该组件已被停用**；但 5818-5825 的媒体查询里仍给它写 width/flex 规则，属于死代码
- `.fc2-settings-card-grid`：`flex-column; align-items:stretch`
- `.fc2-settings-advanced-block`（5167-5171）：`margin/padding-top:space-base` + **虚线**上边框
- `.fc2-settings-advanced-label`：12px/600/大写/`letter-spacing:0.02em`/`--fc2-text-muted`
- `.fc2-panel-card.warning`（5182-5188）：边框 `rgba(warn,0.2)`，`h4 .fc2-icon` 转警告色
- `.fc2-panel-card.full-width`（5190-5192）：`grid-column:1/-1` 横跨
- `.fc2-settings-empty-state`（5195-5201）：**`display:none` 默认隐藏**，1.25rem padding，虚线边框 `rgba(primary,0.24)`，背景 `rgba(primary,0.04)`
- `.fc2-settings-empty-title`（14px/700）、`.fc2-settings-empty-hint`（12px/`--fc2-text-muted`/行高 1.5）
- 高级模式开关的纯 CSS 折叠（5216-5227）：`.fc2-settings-tab.is-advanced-hidden` 下隐藏 `.fc2-panel-card.is-advanced` 与 `.fc2-settings-advanced-block`，同时把网格列改成单列 `minmax(0,1fr)` 并隐藏 `.fc2-settings-grid-side`
- `.fc2-divider`：1px 分割线，`margin:space-base 0`，`opacity:0.6`

### 5.4 按钮组（5273-5314 为核心技巧）
`.fc2-grid-actions, .fc2-debug-actions, .fc2-folder-actions, .fc2-card-actions, .fc2-auth-section .fc2-card-actions, .fc2-data-overview-actions` 六个容器共享同一套"**分段控件（segmented bar）**"外观：
- 外层：`flex-row; flex-wrap:wrap; gap:0 !important`，1px 边框，圆角 `radius-md`，`shadow-sm`，`backdrop-filter:blur(12px)`，`overflow:hidden`，`min-height:var(--fc2-btn-height-md)`(36px)
- 内部 `.fc2-enh-btn`：`flex:1 0 auto`、`min-width:var(--fc2-layout-sidebar-min-width)`(120px)、`height:36px !important`、**清空所有自身外观**（背景/边框/圆角/阴影/blur 全 none），字号 12px
- 分隔：`:not(:last-child)` 同时加右边框与下边框（5285-5293）—— 因为允许换行，所以右+下双线才能保证任何折行都闭合
- `:hover` 只换背景，`transform:none !important` 抑制基座的浮起
- `.fc2-grid-actions.compact`（5304-5314）：改为 `grid`，`repeat(auto-fill, minmax(140px,1fr))`，按钮降到 32px 高

### 5.5 认证 / 数据总览 / 同步（5316-5469）
- `.fc2-auth-section`：上边框 + 上内边距分隔；`.dim` 12px / `--fc2-text-muted`
- `.fc2-data-overview-grid`：`flex-column`，`.fc2-stat-item` 之间 1px 横线
- `.fc2-data-overview-sync`：`flex-column; align-items:flex-start; gap:space-xs`
- `.fc2-data-overview-meta`：12px / muted / `line-height:1.4`
- `.fc2-data-overview-actions`（5356-5362）：`flex-wrap:nowrap`，**`border-radius:var(--fc2-radius-full)` 全圆角胶囊**，固定高 36px
- `.fc2-sync-summary`（5364-5372）：`flex; gap:space-base; padding:8px 16px` + 底边框
- `.fc2-sync-result-panel` / `-body` / `-summary`（13px/600）/ `.fc2-sync-conflicts-list`（`flex-column; gap:space-xxs`）
- `.fc2-sync-summary-copy`（`min-width:0` 允许收缩）/ `-title`（13px/700）/ `-detail`（12px/muted/1.4）
- **`.fc2-sync-status-pill`**（5426-5469）：状态胶囊，`min-width:var(--fc2-btn-height-lg)`(44px)、`padding:space-xxs space-sm`、全圆角、12px/700、大写、`letter-spacing:0.02em`。五个状态修饰符，全部用"`rgba(x,0.12)` 底 + `x` 文字 + `rgba(x,0.20)` 边框"同一公式：
  - `.idle` → `--fc2-surface-item` / `--fc2-text-muted`
  - `.syncing` → `--fc2-primary`（白）
  - `.success` → `--fc2-success`（#34d399）
  - `.error` → `--fc2-danger`（#f87171）
  - `.conflict` → `--fc2-warn`（#fab387）

### 5.6 调试页（5472-5713）
- `.fc2-debug-container`：`flex-column; gap:space-base; height:100%`
- `.fc2-debug-header`：`padding:space-md`，1px 边框，圆角 `radius-md`，**上下双层渐变背景** `linear-gradient(180deg, rgba(primary,0.02), rgba(primary,0.08))`
- `.fc2-debug-actions`：`flex-wrap:wrap; gap:space-sm`（同时被 5.4 的分段条规则接管）
- `.fc2-debug-filters`：顶部 1px `rgba(primary,0.08)` 分隔；内部 `.fc2-enh-input` 为 `flex:1 1 var(--fc2-layout-flex-basis-lg)`(220px)、`max-width:var(--fc2-layout-pane-width)`(320px)
- `.fc2-log-list-container`：`flex:1; overflow-y:auto`，背景 `rgba(black,0.20)`，`padding:space-sm`，`scrollbar-width:thin`
- `.fc2-log-item`：等宽字体 + 12px + `line-height:1.5`；**按级别用 3px 左侧色条区分**（`border-left:calc(1px*3)`）：
  - `.level-error` → danger、`.level-warn` → warn、`.level-info` → text-dim、`.level-success` → success、`.level-debug` → text-muted（5540-5544），并再次为 `.fc2-log-level` 上色（5551-5555）
- 日志四列：`.fc2-log-time`（muted、nowrap）、`.fc2-log-level`（600、`min-width:var(--fc2-btn-height-lg)`=44px）、`.fc2-log-module`（text-dim、nowrap）、`.fc2-log-msg`（`word-break:break-word; flex:1`）
- `.fc2-log-payload`：可折叠的 JSON 详情，`background:rgba(black,0.30)`，`white-space:pre-wrap; word-break:break-all; overflow-x:auto`
- `.fc2-log-payload-toggle`：小按钮，`margin-left:auto` 推到行尾
- ⚠️ **`@keyframes fc2-pulse` 在 5709-5713 被重复定义**（首次定义在 2452），且本区间内**没有任何规则引用它**，属冗余覆盖。

### 5.7 抓取器诊断（5587-5707）
- `.fc2-scraper-list` ⚠️ **定义两次**：5591-5596（`gap:space-sm; margin-bottom:space-md`）与 5628-5635（`gap:0` + 边框 + `radius-md` + `overflow:hidden`）。后者覆盖前者，前者为残留。
- `.fc2-stat-item`（5598-5610）：`flex; justify-content:space-between`，`padding:8px 16px`，底边框；`:last-child` 去线
- `.fc2-stat-value`：13px/700/主色，**`order:2`**；`.fc2-stat-label`：13px/600/`--fc2-text-dim`/`opacity:0.85`，**`order:1`** —— 用 flex `order` 保证"标签在左、值在右"，不受 DOM 顺序影响
- `.fc2-scraper-row`：`flex; space-between`，`padding:8px 12px`，底边框，`:hover` 背景 `rgba(primary,0.08)`
- `.scraper-info`（`flex; gap:space-sm`）、`.scraper-label`（13px/600/纯白）、`.scraper-url`（12px/muted，`:hover` 转主色 —— 暗示是链接）
- **`.status-indicator`**（5677-5707）：状态徽章，12px/700/大写/全圆角/`inline-flex`，四个状态类，均用 `rgba(x,0.10)` 底 + `x` 文字：
  - `.ok` → success、`.cf` → warn（**Cloudflare 拦截**）、`.error` → danger、`.429` → `rgba(warn,0.20)`（**限流**，比 `.cf` 更深一档以区分严重度）
  - 类名直接叫 `ok`/`cf`/`error`/`429`，与 JS 侧拼接的状态字符串强耦合；`.429` 这类**以数字开头命名类**在 CSS 中合法但需转义选择器，作者此处直接写 `.status-indicator.429`（浏览器容忍，实际合法因为以字母开头）。

### 5.8 关于页（5715-5777）
- `.fc2-about-tab`：`flex-column; gap:space-lg`
- `.fc2-about-header`：居中，`padding:space-xl 0 space-md`
- `.fc2-version-badge`：`inline-block`，`padding:space-xs space-md`，`rgba(primary,0.02)` 底 + `rgba(primary,0.15)` 边，全圆角，12px/700，**`letter-spacing:0.1em` + 大写**
- `.fc2-about-desc`：14px，`line-height:1.6`，`max-width:var(--fc2-layout-dialog-max-width)`(500px) + 左右 auto 居中
- `.fc2-about-content`：13px，行高 1.5；`.dmca` 变体转 `--fc2-text-muted`
- `.fc2-about-footer`：居中，`padding:space-lg 0`，muted
- `.fc2-link`：主色无下划线，`:hover` 仅 `opacity:0.7`

### 5.9 备份预览（5779-5805）
- `.fc2-backup-preview-lines`：`flex-column`，`rgba(black,0.15)` 底，`max-height:var(--fc2-layout-log-max-height)`(240px)，`overflow-y:auto`
- `.fc2-backup-preview-line`：12px 等宽，`padding:4px 16px`，单行省略（`white-space:nowrap; overflow:hidden; text-overflow:ellipsis`）

### 5.10 settings 模块的媒体查询（5807-5864）
`@media(max-width:768px)` 一次性收口：
- `.fc2-settings-grid` → 单列 `1fr`
- `.fc2-settings-searchbar` 改纵向、内部输入 `flex-basis:100%`
- `.fc2-grid-actions` 等六个容器改 `flex-direction:column`，按钮 `flex-basis:auto`
- `.fc2-portal-actions` 允许换行
- 长文本 `overflow-wrap:anywhere`
- `.fc2-sync-status-pill / .fc2-log-level` 允许换行，后者 `min-width:0`
- **`.fc2-log-time, .fc2-log-module { display:none }`**（5863）—— 手机端日志只留时间外的"级别 + 消息"

### 5.11 颜色选择器（5866-5914）
- `.fc2-color-picker`：`flex-wrap:wrap; gap:space-sm`
- `.fc2-color-option`（5874-5885）：**24×24 圆形**（硬编码），`border:2px solid transparent`，`background-color:var(--option-color)` —— 颜色由内联 CSS 变量逐项注入；`shadow-sm`
- `:hover`：`transform:scale(1.15)` + `box-shadow:0 0 10px var(--option-color)` 形成色光
- `.is-active`（5892-5908）：`border-color:#ffffff`、`scale(1.1)`、`0 0 12px` 光晕，并用 `::after` 在 **-4px 四向外扩**画一圈 1px `var(--option-color)`、`opacity:0.5` 的环 —— 双层指示
- 白色补丁（5910-5914）：`[data-value="#ffffff"].is-active` 把边框改成 `#000000`，光晕改 `rgba(255,255,255,0.4)` —— 解决"白色选中态在深色背景下白框不可见"

---

## 6. `modal(_C)`：模态框与设置面板外壳（5917–6114，跨出区间 100 行）

- `.enh-modal-backdrop`（5922-5931）：`position:fixed; inset:0`，`z-index:var(--fc2-z-overlay)`(**2147483500**)，背景 `rgba(black,0.35)`，`backdrop-filter:blur(12px)`，`pointer-events:auto`
- `.enh-modal-panel`（5933-5951）：居中 `top/left:50% + translate(-50%,-50%)`，`z-index:var(--fc2-z-modal)`(**2147483600**)；**渐变边框技巧**：`border:1px solid transparent` + `background-clip:padding-box,border-box` + `background-origin:padding-box,border-box` + `background-image: linear-gradient(to bottom,transparent,transparent), var(--fc2-liquid-iridescent)` —— 用两层背景叠出"虹彩描边"；`box-shadow:var(--fc2-rim-light), var(--fc2-shadow)`；入场 `animation:fc2-pop-in var(--fc2-motion-slow)`
- `.fc2-enh-settings-panel`（5953-5971）：设置主面板，尺寸 `width:min(var(--fc2-layout-max-width)=1180px, calc(100vw - var(--fc2-space-xl)=32px))`、`height:min(var(--fc2-layout-modal-max-height)=900px, calc(100dvh - 32px))`；`flex-column`；`z-index:var(--fc2-z-modal)!important`；**关闭 backdrop-filter**（`none`）改用 `inset 0 1px 0 rgba(primary,0.08)` 顶部高光 + `--fc2-shadow`；圆角 `radius-lg`。注意此处未复用 `.enh-modal-panel`，是并列的第二套面板壳
- `.fc2-enh-settings-header`（5973-5983）：`space-between`，`padding:space-md space-lg`，上下渐变（`0.08 → 0.02`），底边框，`flex-shrink:0`
- `.fc2-enh-settings-heading`：`flex; align-items:center; min-width:0`
- header 内 `h2`：`font-size:var(--fc2-text-lg)`(16px)、700、行高 `--fc2-line-tight`(1.25)、`letter-spacing:0.01em`
- `.fc2-header-actions`：右侧按钮组，`gap:space-sm; flex-shrink:0`
- `.fc2-enh-settings-body`（6006-6011）：`display:flex; flex:1; min-height:0; overflow:hidden` —— `min-height:0` 是 flex 嵌套滚动的关键
- `.fc2-enh-settings-content-shell`：`flex:1; min-width:0; min-height:0; flex-column; overflow:hidden`
- `.fc2-enh-settings-content`（6022-6031）：`flex:1; overflow:hidden`，背景 `linear-gradient(180deg, rgba(primary,0.08), transparent var(--fc2-layout-max-width))` —— ⚠️ 把 **1180px 当作渐变终止位置**使用，此处变量语义被误用（当作长度停靠点，视觉上等于"几乎到顶就透明"）
- `.close-btn`（6033-6058）：`width/height:var(--fc2-space-2xl)`=**40×40**，透明底，`:hover` 出现 `--fc2-surface-item` 底 + 边框，`:focus-visible` 三重焦点环
- `.fc2-loading-overlay`（6060-6069）：垂直居中，`min-height:var(--fc2-layout-panel-min-height)`(200px)，`--fc2-text-dim`
- `.fc2-loading-spinner`（6071-6078）：`32×32`（`--fc2-space-xl`），1px 边框，**仅 `border-top-color:var(--fc2-primary)`** 形成缺口，`animation:fc2-spin 0.8s linear infinite` —— 经典 CSS 转圈
- `.fc2-loading-text`：13px，`opacity:0.6`
- `.fc2-error-state`：居中，`min-height:200px`，`--fc2-danger`，14px
- 移动端（6095-6113）：`.fc2-enh-settings-body` 改 `flex-direction:column` 且 `-shell` 的 `order:1`（导航在前、内容在后由 DOM 决定顺序调整）；面板 `width:100vw; height:100dvh; top:0; left:0; border-radius:0; border:none; transform:none !important` —— **全屏化**；内容区 `overflow-y:auto` + `-webkit-overflow-scrolling:touch` + `overscroll-behavior:contain`（阻止滚动穿透）；header padding 降到 `0.85rem 1rem`

模板在 **6114** 以 `` `; `` 结束，6116 起进入下一个模块 `actionsheet`。

---

## 7. 本区间汇总清单

### 7.1 函数（模板生成器，均为返回 CSS 字符串的箭头函数）
| 函数 | 行范围 | 参数 | 职责 |
|---|---|---|---|
| `card` | 3414–4152（尾部在 4001-4152） | `C` | 卡片系统、容器查询、选择模式 |
| `button` | 4154–4564 | `C` | 统一按钮系统、卡角控件簇、徽章、涟漪 |
| `form` | 4566–4792 | `_C`（未用） | 表单行 / 输入 / 复选框 / 滑块 |
| `tabs` | 4794–4956 | `_C`（未用） | 设置侧边导航 + 内容切换动画 |
| `settings` | 4958–5915 | `_C`（未用） | 面板卡 / 门户 / 数据页 / 调试页 / 关于页 / 颜色选择器 |
| `modal` | 5917–6114 | `_C`（未用） | 模态与设置面板外壳、加载态、错误态 |

拼接入口：`getComponentStyles(C)`（6809-6827）按 `tokens → base → toast → fab → card(C) → button(C) → form → tabs → settings → modal → actionsheet → common → toolbar → gallery → batch` 顺序合并。

### 7.2 动画引用（keyframes 均定义于 2392-2540 区间，本区间只消费）
`fc2-ripple`(4293)、`fc2-magnet-in`(4340)、`fc2-copy-success`(4407)、`fc2-pop-in`(5947)、`fc2-spin`(6077，0.8s linear infinite)。

### 7.3 断点 / 容器查询清单（全部魔法值）
- `@container card (max-width: 280px)` — 3987
- `@container card (max-width: 160px)` — 4021
- `@container(max-width:250px)` — 4326
- `@container(min-width:350px)` — 4332
- `@media (max-width: 768px)` — 4058、4903、5807、6095
- `@media(max-width:768px)` 内 `.fc2-log-time/.fc2-log-module` 隐藏 — 5863

### 7.4 硬编码数值（非 token，未来维护风险点）
`11px`(4028) `10px`(4054) `24px` checkbox 尺寸(4112-4113) `2.5px` 对勾线宽(4144) `6×12px` 对勾(4141-4142) `1.25rem`(4649) `0.8s`(6077) `0.6/1/0.6` pulse 透明度(5710-5712) `1.5` blur 倍数(4973) `1.3fr/0.9fr`(5095) `1.5rem` gap(5096) `1rem` gap(5103) `0.6rem/0.75rem/0.5rem`(4911-4912) `0.85rem 1rem`(6112) `24px` 色块(5875-5876) `-4px` 外环(5901-5904) `#ffffff`/`#000000`(5893/5912) `10px/12px` 色光(5889/5895)

### 7.5 本区间发现的问题（供文档"已知缺陷"章节使用）
1. **4250-4253 游离声明块**：`.card-top-right-controls > *:hover` 的 `border-color/transform/box-shadow` 因 4249 提前闭合而永不生效。
2. **`.fc2-scraper-list` 重复定义**（5591 / 5628），前者被后者整体覆盖。
3. **`@keyframes fc2-pulse` 重复定义**（2452 / 5709），且本区间无任何引用。
4. **`.fc2-settings-preset-bar` 已 `display:none`**（5156），但 5818-5825 仍为其写响应式规则 → 死代码。
5. **token 语义挪用**：`font-size:var(--fc2-btn-pad-xs)`(4327)、`padding:0 var(--fc2-text-base)`(4334)、`transparent var(--fc2-layout-max-width)`(6028) 把内边距/字号/宽度 token 当别的属性值用。
6. **全局 `input[type="checkbox"]`**（4645）无作用域，会污染宿主站与页内其它 checkbox。
7. `.status-indicator.429`、`.copied`、`.magnet` 等类名与 JS 字符串直接耦合，无统一常量。
