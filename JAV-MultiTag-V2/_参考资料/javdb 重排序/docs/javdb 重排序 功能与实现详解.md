# javdb 重排序 功能与实现详解

## 1. 文档说明

本文描述 **javdb 重排序 v0.1** 的全部功能与实现，对应源码 `javdb 重排序.user.js`（共 **110 行**），并交叉核对 Tampermonkey 安装态（`.options.json`、`.storage.json`）。

**行号约定**：`L18` 表示源码第 18 行；`L43-L68` 表示第 43 至 68 行（含两端）。行号以 `// ==UserScript==` 为 `L1` 起算。本文只引用单行代码片段，不整段抄录源码。

**技术定位**：110 行单文件脚本，无 `@require`、无框架、`@grant none`，直接寄生在页面自带的 jQuery 上运行。

## 2. 一句话定位与元信息

> **在 JavDB 影片列表页上，抓取后续 9 页（合计 10 页）的列表项，按「评分人数」降序重排，只保留前 100 条并回填首屏列表的轻量重排序脚本。**

不做检索、不做缓存、不做持久化，也没有任何 UI 控件——加载即执行一次，改完 DOM 就结束。

### 2.1 脚本元数据（L1-L13）

| 字段 | 值 | 行 |
|---|---|---|
| `@name` / `@description` | `javdb 重排序` / `根据评分人数降序排列，且会自动加载十页的内容` | L2、L5 |
| `@namespace` / `@author` | `http://tampermonkey.net/` / `You`（均为模板默认值） | L3、L6 |
| `@version` | `0.1` | L4 |
| `@match` | `https://javdb.com/*` | L7 |
| `@icon` | `https://www.google.com/s2/favicons?sz=64&domain=javdb.com` | L8 |
| `@grant` | `none` | L9 |
| `@license` | `MIT` | L10 |
| `@downloadURL` / `@updateURL` | `https://update.greasyfork.org/scripts/453085/...` | L11-L12 |
| `@run-at` | **未声明**，取默认 `document-idle` | — |
| `@require` / `@connect` | **均无** | — |
| 全文行数 | 110 | — |

### 2.2 安装态元信息（`javdb 重排序.options.json`）

| 字段 | 值 | 说明 |
|---|---|---|
| `settings.enabled` | **`false`** | **脚本当前被禁用** |
| `settings.position` | `12` | 管理面板排序位次 |
| `meta.uuid` | `f7e141a8-9048-4c12-b2ab-e5aa7eaca898` | Tampermonkey 内部标识 |
| `override.orig_run_at` | `document-idle` | 与默认值一致 |
| `override.use_connects` | 空数组 | 无跨域需求 |
| `file_url` | Greasy Fork 脚本 `453085` | 安装来源 |

`@grant none` 意味着脚本运行在**页面上下文**，能直接用页面注入的 `window.$`（因此不写 `@require jquery`）；代价是拿不到任何 GM API，网络请求只能走页面自己的 `$.get`。`.storage.json` 内容为 `{"ts":1779244044797,"data":{}}`——`data` 为空对象，与「无持久化逻辑」一致。

## 3. 核心设计模型

**要解决的问题**：JavDB 列表页默认按发布日期倒序，只提供翻页浏览；用户真正想按**评分人数**（「由 N 人」）筛热门，但站点不提供该维度。手工逐页翻看、比对人数成本极高且不可比。

**解决思路**：把「翻页」变成「并发取样 + 本地重排」三段，全部在浏览器内完成，不依赖任何 API。

| 阶段 | 动作 | 关键技术 |
|---|---|---|
| ① 扩展取样窗口 | 把「下一页」改写为「下 10 页」，可抓范围从 1 页扩到 10 页 | 直接改 `.pagination-next` 的 `href` 与 `textContent`（L27-L28） |
| ② 并发取样 | 对 9 个后续页各发一次 `$.get`，把 HTML 塞进游离 `div` 解析 | `loadPage`（L91-L100） |
| ③ 本地重排 | 合并现有项与新项，按人数降序、截断 100、整体重写 `innerHTML` | `reSortByPeopleCnt`（L43-L68） |

| 取舍 | 选择 | 理由 | 代价 |
|---|---|---|---|
| 数据来源 | 抓 HTML 而非调 API | 无 API 文档与鉴权 | 依赖类名，改版即失效 |
| 分页深度 | 硬编码 `maxPageOffset = 9` | 10 页 ≈ 足够筛出前 100 | 请求数固定 9 次，与站点实际总量无关 |
| 展示策略 | 整体重写 `innerHTML` | 排序必须重建 DOM | 每次回包都重建整表 |
| 依赖 | 复用页面自带 jQuery | 零 `@require`、脚本更轻 | 页面换栈或改 SPA 路由即失效 |
| 状态 | 不维护数组，每次从 DOM 重读 | 无需额外状态 | 截断不可逆、重复计数 |

**最关键的结构性矛盾**：9 个 `$.get` 并发发出，回调**无序到达**，而每个回调都执行「读当前 DOM 全表 → 合并新页 → 全量排序 → 截断 100 → 重写 `innerHTML`」。由于数据源就是「上一次写入的 DOM」，而清空会把第 101 名之后永久抹掉，「渐进式填充」与「不可逆截断」叠加，构成本脚本最主要的功能性缺陷（§5.4）。

## 4. 功能总览

| # | 功能 | 触发方式 | 实现位置 |
|---|---|---|---|
| 1 | 判定并改写「下一页」为「下 10 页」 | 顶层立即执行 | L22-L29 |
| 2 | 当前页码解析（默认 1） | 立即 | L23、L69-L76 |
| 3 | 任意页码 URL 构造（三分支） | 改写与抓取时 | L78-L90 |
| 4 | 首屏即时重排 | 立即 | L32 |
| 5 | 并发抓取后续 9 页 | 立即，不等待 | L33-L38 |
| 6 | 游离容器解析出 `.movie-list .item` | 每次抓取 | L91-L100 |
| 7 | 评分人数提取 + 数字染红 | 每个列表项 | L55-L60 |
| 8 | 降序排序 + 截断 100 + 重写 DOM | 每次回包 | L62-L67 |

## 5. 功能详解

### 5.1 分页窗口扩展：「下 10 页」（L21-L29）

把「下一页」从「+1 页」改为「+10 页」，文案改成「下10页」，使手工点击也能一次跳 10 页。**触发**：顶层同步执行，无事件绑定。

| 步骤 | 实现 | 行 |
|---|---|---|
| 初值 | `let maxPageOffset = 0`（同时承担「额外抓取页数」与「循环上界」两个语义） | L21 |
| 取按钮 / 存在性 | `let paginationNext = $('.pagination-next')`；`if (paginationNext && paginationNext.length)` | L22、L24 |
| 解包 / 设偏移 | `paginationNext = paginationNext[0]`（取出原生 DOM）；`maxPageOffset = 9` | L25-L26 |
| 改写目标 | `paginationNext.href = getPageUrl(curPage + maxPageOffset + 1)`，即 `curPage + 10` | L27 |
| 改写文案 | `` paginationNext.textContent = `下${maxPageOffset + 1}页` `` | L28 |

**为什么初值是 0**：只有确认「下一页」存在（站点认为当前页不是末页）才把偏移提到 9；末页打开时循环 `0..-1` 不执行，一次 `$.get` 都不发。

**边界与坑**：① 「存在下一页」≠「后面还有 9 页」——若当前是倒数第 3 页，站点照样渲染按钮，脚本按 9 页偏移改写并抓 9 个越界页码，静默浪费 9 次请求。② 改写不一定生效——`href` 是原生属性赋值，若站点用事件委托 + `data-page` 做 SPA 翻页，此改写不影响实际行为。③ 文案无空格（`下10页`），与站点繁体「上一頁」风格不一致。

### 5.2 页码解析与 URL 构造（L69-L90）

**`getCurPage()`**：`let curPath = window.location.href`（L70，变量名含 `path` 但实为完整 href）→ `pagePattern.exec(curPath)`（L71，`pagePattern = /page=(\d+)/`，L19）→ 命中返回 `Number.parseInt(searchRes[1])`（L73）→ 未命中返回 `1`（L75）。因作用对象是完整 href，`?page=3` 与 `&page=3` 都能命中。

**`getPageUrl(page)`（L78-L90）**

| 分支 | 条件 | 结果 | 行 |
|---|---|---|---|
| A | `curPath.indexOf('page') > 0`（记为 `pageIdx`） | `curPath.replace(pagePattern, 'page=' + page)` | L80-L82 |
| B | 无 `page` 子串且 `curPath.indexOf('?') > 0` | `curPath + '&page=' + page` | L84-L85 |
| C | 无 `page` 子串且无查询串 | `curPath + '?page=' + page` | L87 |

**`indexOf('page')` 是最脆弱的一处**：它是**子串探测**而非结构化解析，任何 URL 含 `page` 四字母都会被判为「已有页码段」。分支 A 随后用 `pagePattern` 做 `replace`——若子串命中但正则不命中（如 `/tags/page-turn`），`replace` 什么也不做，返回**原 URL**，即抓取到与当前页相同的地址，静默重复。

**边界与坑**：① `getCurPage` 只认 `page=` 参数，`getPageUrl` 用子串探测，口径不一致；路径式分页（`/page/3`）下 `getCurPage()` 返回 `1`，随后抓 `2..10` 而非从第 4 页起，**页码整体偏移**。② 拼接基于完整 `href`，未剔除 `#hash`；`?locale=zh` 等参数会被保留（对照功能无害）。③ 未做 `encodeURIComponent`，但页码是数字，无风险。

### 5.3 主流程：`main()`（L30-L40）

| 步骤 | 实现 | 行 |
|---|---|---|
| 调用入口 | 顶层 `main()`（函数声明提升，可先调用后定义） | L30 |
| 首屏重排 | `reSortByPeopleCnt()`，不传参（等价空数组） | L32 |
| 循环 | `for (let pageOffset = 0; pageOffset < maxPageOffset; pageOffset++)`，共 9 次 | L33 |
| 目标页 | `let newPage = curPage + pageOffset + 1`，即 `curPage+1` … `curPage+9` | L34 |
| 异步抓取 | `loadPage(newPage, newList => {...})`，**无 `await`、无 `Promise.all`** | L35-L38 |
| 回调 | `reSortByPeopleCnt(newList)` + `console.log('load page:' + newPage)` | L36-L37 |

**为什么先排首屏**：首屏列表已由服务端渲染，先排一次让用户在 9 个请求返回前就看到正确顺序，属体验优化而非正确性必需。

**边界与坑**：① 9 个请求全并发、无上限，站点若限流表现为后续页返回空，而脚本**无 `.fail`、无超时、无重试**，结果是静默少数据。② 执行时机依赖 `document-idle`，若列表由前端异步渲染，`L20` 取到的 `movieList` 为 `undefined`，L64 赋值直接抛 `TypeError`。③ 无「运行中」标记，重复注入会并发跑多轮，请求量与 DOM 重写次数翻倍。

### 5.4 抓取、合并与重写（L43-L68、L91-L106）

**抓取与游离容器解析**：`loadPage(page, cb)`（L91）→ `let pageUrl = getPageUrl(page)`（L92）→ `getdata(pageUrl, data => {...})`（L93）→ `let container = document.createElement('div')`（L94，**不 append 到文档**）→ `container.style.display = 'none'`（L95）→ `container.innerHTML = data`（L96）→ `let newList = $('.movie-list .item', container)`（L97）→ `cb(newList)`（L98）。`getdata` 就是 `$.get(pageUrl, function (data, status) { cb(data) })`（L102-L106）。容器是**游离节点**，创建、灌入、解析、随作用域回收，不挂文档也不泄漏 DOM；`display:none` 对游离节点其实无效果，属防御性写法。

**合并、排序与重写**：`reSortByPeopleCnt(newList)`（L43）—取现有项 `$('.item', movieList)`（L44，**读已渲染 DOM**）→ 展开进 `allList`（L45-L48）→ 若有 `newList.length` 逐项 push（L49-L53）→ 遍历处理（L54-L61）→ 降序排序（L62）→ `slice(0, 100)`（L63）→ `movieList.innerHTML = ""`（L64）→ `movieList.append(item)` 回填（L65-L67）。

**完整数据流（一次回包）**

```
$.get 返回第 N 页 HTML
  → L94 建游离 div → L96 innerHTML = data
  → L97 $('.movie-list .item', container) 解析出节点集合 → L98 回调
      → L36 reSortByPeopleCnt(newList)
          → L44 读 movieList 当前已渲染的 .item（首屏 + 此前若干次回包）
          → L49-L53 合并
          → L55-L60 每项取 .score → /由(\d+)人/ → parseInt → peopleCnt → 数字染红
          → L62 降序排序 → L63 slice(0, 100)
          → L64 movieList.innerHTML = "" → L65-L67 append 回填前 100 项
```

**「读当前 DOM 而非维护数组」的后果**：① **截断不可逆**——L63 一旦执行，第 101 名之后随即被 L64 抹掉，下一次回包只能读到剩下的 100 项，被截数据**永久丢失**。脚本并非「先攒 240 条再取 Top 100」，而是「每次回包用新页替换旧尾部」，回包顺序靠后且新页整体偏低时真实 Top 100 无法合出。② **重复计数**——分页 HTML 若重叠，同一影片出现两次并占前 100 名额（无去重逻辑）。③ **整表重建抖动**——9 次回包 = 9 次清空 + 100 次 `append`，滚动位置、图片加载、展开状态反复重置。④ `movieList.append(item)` 传入既有节点，API 会自动移动而非克隆，被保留的 100 项不产生新节点。

**其余坑**：`getdata` 忽略 `status` 形参（L103 声明未使用），即便 jQuery 回调错误情况也无从区分；`innerHTML` 中的 `<script>` 不执行（浏览器既定行为），但外链 `<img>` 会发起请求，实际流量大于「一个 HTML 文本」。

### 5.5 评分人数提取与染红（L54-L61）

| 步骤 | 实现 | 行 |
|---|---|---|
| 取评分元素 | `let score = $('.score', item)[0]` | L55 |
| 正则取值 | `let searchRes = peoplePattern.exec(score.textContent)`，`peoplePattern = /由(\d+)人/`（L18） | L56 |
| 取值 / 转数 | `let peopleCnt = searchRes[1]` → `Number.parseInt(peopleCnt)` | L57-L58 |
| 写入 | `item.peopleCnt = peopleCnt` —— **自定义属性，非 `dataset`** | L59 |
| 染红 | `score.innerHTML = score.innerHTML.replace(/由(\d+)人/, '由<span style="color:red">$1</span>人')` | L60 |

**为什么用自定义属性**：直接挂在 DOM 节点上，读写零转换开销，也不会像 `data-*` 那样在 `innerHTML` 重写时被丢弃（节点本身被复用）；代价是只存在于当前 JS 上下文。**为什么用 `innerHTML.replace`**：`.score` 内容形如 `由123人评价` 或 `由123人评价·4.5分`，对 HTML 串做定点替换能保留原有结构，只把数字包一层红 `span`；副作用是**每处理一次就多包一层**，同一节点被多次扫描（并发回包是常态）时红色 `<span>` 嵌套累积。

**边界与坑**：① **`searchRes[1]` 无判空，是本脚本最严重的崩溃点**——若 `.item` 内无 `.score`，`score` 为 `undefined`，L56 抛 `TypeError: Cannot read properties of undefined (reading 'textContent')`；若存在但文案是「尚无人评分」，`exec` 返回 `null`，L57 抛 `TypeError: Cannot read properties of null (reading '1')`。**整个 `reSortByPeopleCnt` 立即中断**：已染红的项保留、未处理的项保持原序、`innerHTML` 尚未清空，页面停在「半重排」状态，且后续回包会再次撞同一错误。② 排序键是人数而非评分，`4.5分` 这类纯分数不参与。③ 稳定性取决于巧合——稳定排序下人数相同项的次序取于合并顺序，而合并顺序取于 9 个请求的到达顺序，**两次刷新结果可能不同**。

### 5.6 与 JAV-JHS 列表增强的冲突

`JAV-JHS v3.3.6.031` 同样以 `@match https://javdb.com/*` 在 `document-idle` 注入，并对同一批选择器做读写。冲突不是「谁覆盖谁」，而是**同一容器的两套写者互相打断**。

| 冲突面 | javdb 重排序 | JAV-JHS | 后果 |
|---|---|---|---|
| 容器 / 条目 | `$('.movie-list')[0]`（L20）、`.movie-list .item`（L97） | `boxSelector: '.movie-list'`、`itemSelector: '.movie-list .item'` | 同一节点、同一批节点 |
| 分页控件 | 改写 `.pagination-next` 的 `href` 与文案（L27-L28） | `nextPageSelector: '.pagination-next'`，用于瀑布流取下一页 | 脚本把按钮改成「下 10 页」，JHS 瀑布流按 `curPage+10` 继续翻，跳页且难回退 |
| 排序状态 | 每次回包整表重写（L64-L65） | `sortItems()` 用 `data-original-index` 还原「默认序」、用 `.score .value` 文本算「评价人数序」 | 整表重建后 JHS 的 `data-original-index` 全部丢失，「默认排序」无法还原 |
| 事件 | 无 | `.movie-list` 上委托 `click` / `contextmenu` | 委托挂在容器上，清空不销毁容器，**事件不丢**；但节点级状态（`status-tag`、封面替换、`data-original-index`）全部蒸发 |
| 自动翻页 | 无 | `AutoPagePlugin` 瀑布流，`autoPage` 默认 `YES`，滚到底自动追加 | 两套翻页叠加，请求量与 DOM 重建次数成倍增加 |
| 容器重建 | 无 | 部分页面 `$contentBox.append('<div class="movie-list ...">')` 重建容器并整体 `.html()` 覆盖 | 脚本 L20 缓存的 `movieList` 变成**游离节点**，后续写入不在文档中的 div，用户看不到变化 |

**冲突本质**：本脚本采用「每次回包全量替换 `innerHTML`」这一侵入性最强的写入方式，假设自己是唯一操作该容器的一方；JAV-JHS 则在节点上维护了较多状态并拥有自己的翻页模型。共存结果是：脚本的重写反复清掉 JHS 的节点级状态；JHS 的容器重建让脚本缓存的引用失效、脚本静默停摆；脚本改写的「下 10 页」被 JHS 瀑布流读走导致页码错乱；两套翻页同时生效。

### 5.7 为什么当前 `enabled = false`

`javdb 重排序.options.json` 中 `settings.enabled` 为 `false`。四条互相独立的理由，任何一条单独成立都足够：

| # | 理由 | 证据 |
|---|---|---|
| 1 | **功能被 JAV-JHS 覆盖且更健壮** | JHS 自带「评价人数」排序，且用 `match ? parseFloat(match[1]) : 0` 做了判空，不像本脚本在 L57 直接取 `searchRes[1]` 崩溃；JHS 还有 `default`/`date`/`rateCount` 三态切换与 `data-original-index` 还原 |
| 2 | **两者同时启用会互相破坏** | §5.6 的六项冲突：整表重写清空 JHS 节点状态、容器重建使脚本引用失效、「下 10 页」污染瀑布流页码、双套自动翻页 |
| 3 | **本脚本自身健壮性不足** | L57 无判空、L63 的 100 条硬截断不可逆、9 个并发请求无 `.fail`/超时/重试、`getPageUrl` 用子串探测、`@grant none` 无 GM 兜底 |
| 4 | **实验性质明显** | `@version 0.1`，`@author You`、`@namespace http://tampermonkey.net/` 均为模板默认值 |

保留而不删除的合理性：脚本在「不装 JHS」的干净环境里仍能工作，是一份最小可用的参考实现——110 行演示了「扩窗口 → 并发取样 → 本地重排」的完整闭环。若要重新启用，最小改动是：给 L57 加判空、把 100 截断改为可配置、给 `$.get` 加 `.fail` 与并发上限，并确认 JHS 的 `autoPage` 已关闭。

## 6. 设置项清单

### 6.1 可调参数（全部为源码内常量，无 UI、无存储）

| 键 | 值 | 类型 | 位置 | 作用 |
|---|---|---|---|---|
| `maxPageOffset` | 初值 `0`，存在「下一页」时置 `9` | number | L21、L26 | 额外抓取页数；同时决定循环上界与「下 N 页」文案 |
| 跳转页数 | `maxPageOffset + 1` = `10` | number | L27-L28 | 手工点「下一页」时前进的页数 |
| 截断上限 | `100` | number | L63 | 最终保留的列表项数（硬编码，不可配） |
| `peoplePattern` | `/由(\d+)人/` | RegExp | L18、L60 | 评分人数提取与染红 |
| `pagePattern` | `/page=(\d+)/` | RegExp | L19 | 当前页码提取与替换 |
| `curPage` | `getCurPage()` 结果，无 `page=` 时为 `1` | number | L23、L75 | 抓取起始基准 |

### 6.2 存储

| 存储键 | 内容 | 说明 |
|---|---|---|
| 无 | — | `@grant none`，不读写 GM 存储；`.storage.json` 为 `{"ts":1779244044797,"data":{}}` |

### 6.3 用户当前实际状态

| 项 | 值 | 影响 |
|---|---|---|
| `settings.enabled` | **`false`** | 脚本不运行，页面行为与未安装一致 |
| 安装来源 / 位置 / 改动时间 | Greasy Fork `453085` / `position=12` / `2026-11-07 07:46:27` | 来源由 `@downloadURL`、`@updateURL` 指向；位次无功能影响 |

因 `enabled = false`，§5 描述的 9 次 `$.get`、`innerHTML` 重写、与 JAV-JHS 的冲突在当前环境下**都不会发生**——实际状态即「脚本完全不参与页面」。

## 7. 代码结构地图

| 行号区间 | 内容 | 类型 |
|---|---|---|
| `L1-L13` | 元数据块（`@name` ～ `==/UserScript==`） | 声明 |
| `L15-L16` | IIFE 起始 + `'use strict'` | 骨架 |
| `L18-L23` | 模块级状态：两个正则、`movieList`、`maxPageOffset`、`paginationNext`、`curPage` | 状态（依赖 `document-idle` 时 DOM 已就绪） |
| `L24-L29` | 分页按钮存在性判断 + 改写为「下 10 页」 | 初始化 |
| `L30` | 顶层调用 `main()` | 入口 |
| `L31-L40` | `main()`：首屏重排 + 9 次并发 `loadPage` | 主流程 |
| `L43-L68` | `reSortByPeopleCnt(newList)`：合并 → 提取 → 染色 → 排序 → 截断 → 重写 | 核心 |
| `L69-L76` / `L78-L90` | `getCurPage()` / `getPageUrl(page)`（三分支） | 工具 |
| `L91-L100` / `L102-L106` | `loadPage(page, cb)`（游离容器）/ `getdata` → `$.get` | 网络/解析 |
| `L110` | IIFE 收尾 `})();` | 骨架 |

**依赖方向**：`main` → `reSortByPeopleCnt` + `loadPage` → `getdata` + `getPageUrl`；`reSortByPeopleCnt` 只依赖 `peoplePattern` 与 `movieList`；`getCurPage` 仅在 L23 调用一次。全文件无环，唯一异步点是 `$.get` 回调。

**完整执行时序**：L18-L23 定义正则并取四个状态 → L24-L28 若存在「下一页」则解包、置 `maxPageOffset=9`、改写 `href` 与文案 → L30 调 `main()` → L32 首屏先排一次 → L33-L38 循环 9 次调用 `loadPage`（不等待）→ L92-L93 生成 URL 并调 `getdata` → L102-L106 `$.get` 发出 → L94-L98 回包建游离 div、灌入 HTML、解析、回调 → L36-L37 重排 + 日志 → L44-L67 读 DOM、合并、染色、排序、截断、清空、回填。

## 8. 已知限制

| 类别 | 限制 | 根因 |
|---|---|---|
| 崩溃 | **无 `.score` 或「尚无人评分」时整段中断**，页面停在半重排状态 | L56 取 `[0]` 不判空，L57 直接 `searchRes[1]` |
| 崩溃 | `movieList` 为 `undefined` 时在 L64 赋值处抛异常 | L20 一次性取值，无判空、无重试 |
| 正确性 | **100 条硬截断不可逆**，真实 Top 100 无法合出；分页重叠时同片重复占名额；同人数项次序不稳定；路径式分页下页码整体偏移；`replace` 失效时静默重复抓取 | L63 截断 + L64 清空；无去重（L62）；L19 只认 `page=`；L80-L82 |
| 正确性 | 末页附近仍抓 9 页，越界请求静默浪费 | L24 只判断「下一页」存在 |
| 网络 | 9 个 `$.get` 全并发、无上限、无 `.fail`、无超时、无重试；失败静默少数据 | L33-L38、L102-L106，`status` 形参未使用 |
| 网络 | 游离容器内的 `<img>` 仍发起请求，流量大于「一个 HTML」 | `innerHTML` 赋值的浏览器行为 |
| 体验 | 每次回包整表重建（清空 + 100 次 `append`，共 9 次），滚动与图片状态被重置；数字染红每处理一次多包一层 `span`，多次扫描嵌套累积 | L64-L67；L60 的 `innerHTML.replace` |
| 工程 | 与 JAV-JHS 存在六项冲突；无「运行中」标记，重复注入并发跑多轮；`@version 0.1`、作者与 namespace 均为模板默认值 | §5.6；L30；L3、L6 |

## 9. 附录

### 9.1 正则清单（全量 2 个 RegExp 字面量，3 处使用）

| # | 正则 | 行 | 用途 |
|---|---|---|---|
| 1 | `/由(\d+)人/` | L18 | 从 `.score` 文本提取人数，`searchRes[1]` 为数字串（**无空值保护**） |
| 2 | `/page=(\d+)/` | L19 | 从 `location.href` 提取页码（L71）；在 `getPageUrl` 中被 `replace` 复用（L82） |
| 3 | `/由(\d+)人/` | L60 | 同一模式的内联复用，把数字包进 `<span style="color:red">` |

### 9.2 页面选择器依赖与注入样式

| 选择器 | 用途 | 行 |
|---|---|---|
| `.movie-list` | 列表容器，取 `[0]` 缓存 | L20、L97 |
| `.item` | 列表项（容器作用域内） | L44、L97 |
| `.score` | 评分元素，取 `[0]` | L55 |
| `.pagination-next` | 「下一页」按钮，改写 `href` 与 `textContent` | L22、L25-L28 |
| `.movie-list .item` | 游离容器内的解析选择器 | L97 |

**注入的样式**：仅两处，均内联、无类名、无 `GM_addStyle`（`@grant none` 下不可用）——L95 的容器 `display:none`，L60 的 `style="color:red"`。

### 9.3 魔法数字表

| 值 | 含义 | 行 |
|---|---|---|
| `0` | `maxPageOffset` 初值（无额外页可抓）；`slice(0, 100)` 的起点 | L21、L63 |
| `9` | `maxPageOffset` 赋值，循环 `0..8` 共 9 次抓取 | L26、L33 |
| `1` | 页码基数（无 `page=` 时默认 1）；`curPage + pageOffset + 1` 的起始偏移 | L34、L75 |
| `10` | `maxPageOffset + 1`，「下10页」的跳转页数与文案数字 | L27、L28 |
| `100` | 最终保留的列表项上限（硬编码） | L63 |
