# javdb 重排序 — 逐行技术笔记

> 源文件：`javdb 重排序.user.js`，共 110 行。全文自执行 IIFE（L15–L110），`'use strict'`（L16）。
> 依赖页面自带的 jQuery 全局 `$`（`@grant none`，运行在页面上下文），脚本内无 `@require`。

---

## 1. 元数据块（L1–L13）

| 字段 | 值 | 行 |
|---|---|---|
| `@name` | javdb 重排序 | L2 |
| `@namespace` | `http://tampermonkey.net/` | L3 |
| `@version` | `0.1` | L4 |
| `@description` | 根据评分人数降序排列，且会自动加载十页的内容 | L5 |
| `@author` | You | L6 |
| `@match` | `https://javdb.com/*` | L7 |
| `@icon` | `https://www.google.com/s2/favicons?sz=64&domain=javdb.com` | L8 |
| `@grant` | `none`（不使用任何 GM API，无跨域豁免） | L9 |
| `@license` | MIT | L10 |
| `@downloadURL` | `https://update.greasyfork.org/scripts/453085/javdb%20%E9%87%8D%E6%8E%92%E5%BA%8F.user.js` | L11 |
| `@updateURL` | `https://update.greasyfork.org/scripts/453085/javdb%20%E9%87%8D%E6%8E%92%E5%BA%8F.meta.js` | L12 |

无 `@run-at`（默认 `document-idle`），无 `@grant` 特权能力。

---

## 2. 模块级常量与初始状态（L18–L29）

| 变量 | 类型 | 值 / 来源 | 行 |
|---|---|---|---|
| `peoplePattern` | RegExp | `/由(\d+)人/` —— 排序键提取 | L18 |
| `pagePattern` | RegExp | `/page=(\d+)/` —— 页码提取/替换 | L19 |
| `movieList` | DOMElement | `$('.movie-list')[0]`，取页面第一个 `.movie-list` | L20 |
| `maxPageOffset` | number | `0`；仅当存在「下一页」时改为 `9` | L21、L26 |
| `paginationNext` | jQuery\|Element | `$('.pagination-next')` | L22 |
| `curPage` | number | `getCurPage()` 结果 | L23 |

### 分页按钮改写（L24–L29）

条件：`paginationNext && paginationNext.length`（jQuery 对象非空）。

- L25 `paginationNext = paginationNext[0]`（降级为原生元素）。
- L26 `maxPageOffset = 9` ← **魔法数字，决定额外抓取 9 页**。
- L27 `paginationNext.href = getPageUrl(curPage + maxPageOffset + 1)` → 即 **curPage+10**，跳转目标被改成「当前页之后第 10 页」。
- L28 `paginationNext.textContent = \`下${maxPageOffset+1}页\`` → 按钮文案变为 **「下10页」**。

> 若页面没有 `.pagination-next`，`maxPageOffset` 保持 `0` → `main()` 里的循环一次都不跑，退化为「仅对当前页重排」。

---

## 3. 函数清单

### 3.1 `main()`（L31–L40）

- **做什么**：先重排当前页，再串行发起 9 个分页请求，每个回包各自再重排一次。
- **关键实现**：
  - L32 `reSortByPeopleCnt()` —— 无参调用，仅处理当前 DOM。
  - L33 `for (let pageOffset = 0; pageOffset < maxPageOffset; pageOffset++)` —— `0..8` 共 **9 次**。
  - L34 `let newPage = curPage + pageOffset + 1` → 实际抓取 `curPage+1` … `curPage+9`。
  - L35–L38 `loadPage(newPage, newList => { reSortByPeopleCnt(newList); console.log(\`load page:${newPage}\`) })`。
- **要点**：循环体**不 await**，9 个 `$.get` 并发发出；每次回调都把「当前 DOM 里的全部条目 + 新页条目」重新排序并截断，因此最终列表是「首屏 + 9 页」的累计集合（受 §5 的 100 条截断约束）。日志格式 `load page:N`。

### 3.2 `reSortByPeopleCnt(newList)`（L43–L68）—— 核心函数

- **签名**：`reSortByPeopleCnt(newList?)`，`newList` 为 jQuery 集合或原生节点数组，可省略。
- **做什么**：聚合「现有行 + 新行」→ 逐项解析评分人数 → 降序排序 → 保留前 100 → 清空并回填 `.movie-list`。
- **关键实现（逐步）**：
  1. L44 `let curList = $('.item', movieList)` —— 在 `movieList` 作用域内取所有 `.item`（含已排好的旧条目）。
  2. L45–L48 `allList` 展开，把 `curList` 的节点逐个 push（jQuery 集合可 `for...of` 迭代出 DOM 节点）。
  3. L49–L53 若 `newList && newList.length`，把新页节点也 push 进来。
  4. L54–L61 逐项解析：
     - L55 `let score = $('.score', item)[0]` —— 取评分元素（**无空值保护**）。
     - L56 `let searchRes = peoplePattern.exec(score.textContent)` —— 在**文本**上执行 `由(\d+)人`。
     - L57 `let peopleCnt = searchRes[1]` —— 直接索引（**未判空，无匹配即 TypeError**）。
     - L58 `peopleCnt = Number.parseInt(peopleCnt)` —— 转整数。
     - L59 `item.peopleCnt = peopleCnt` —— 把排序键**挂在 DOM 节点自定义属性**上（不写 dataset）。
     - L60 `score.innerHTML = score.innerHTML.replace(/由(\d+)人/, '由<span style="color:red">$1</span>人')` —— 内联红字高亮人数。注意此处用的是**字面量正则**（与 L18 的 `peoplePattern` 同形但独立对象）。
  5. L62 `allList.sort((a, b) => b.peopleCnt - a.peopleCnt)` —— **降序**（人数多者在前）。
  6. L63 `allList = allList.slice(0, 100)` —— **只保留前 100 条**（魔法数字）。
  7. L64 `movieList.innerHTML = ""` —— 清空容器（丢弃被截断的条目）。
  8. L65–L67 `for (let item of allList) movieList.append(item)` —— 按序回填（节点复用，事件监听保留）。
- **幂等性**：L60 的高亮替换对已高亮节点不再匹配（`由<span…>123</span>人` 不满足 `由(\d+)人`），因此重复调用不会叠加 span。
- **复用性质**：由于每次都从 DOM 重新收集并重新 `exec` 文本，重复调用结果稳定（除截断丢条外）。

### 3.3 `getCurPage()` → `number`（L69–L76）

- 取 `window.location.href`，用 `pagePattern` 匹配。
- L72 命中且 `length > 1` → `Number.parseInt(searchRes[1])`；L75 否则返回 **`1`**。
- 注意：URL 无 `page=` 时（首页）返回 1，然后 `main()` 会去抓 `?page=2..10`。

### 3.4 `getPageUrl(page)` → `string`（L78–L90）

- **做什么**：把目标页码拼进当前 URL，三种分支。
- **关键实现**：
  - L80 `let pageIdx = curPath.indexOf('page')` —— 用子串探测，**不是**正则。
  - 分支 A（L81–L82）：`pageIdx > 0` → `curPath.replace(pagePattern, \`page=${page}\`)`（就地替换已有页码）。
  - 分支 B（L84–L85）：无 `page` 但 URL 含 `?`（`indexOf('?') > 0`）→ 追加 `&page=${page}`。
  - 分支 C（L86–L87）：既无 `page` 也无 `?` → 追加 `?page=${page}`。
- **缺陷**：`indexOf('page')` 会命中任意含 `page` 的路径/参数（如 `/rankings/page`… 或 `?sort=page`），此时走 replace 分支但 `pagePattern` 不匹配 → URL 原样返回（无页码变化），导致重复抓同一页。

### 3.5 `loadPage(page, cb)`（L91–L100）

- **做什么**：抓取某页 HTML，离线解析出条目，交给回调。
- **关键实现**：
  - L92 `let pageUrl = getPageUrl(page)`。
  - L93–L99 `getdata(pageUrl, data => {...})`。
  - L94–L96 建隐藏容器：`document.createElement('div')`、`container.style.display = 'none'`、`container.innerHTML = data`（**不插入文档**，纯内存解析）。
  - L97 `let newList = $('.movie-list .item', container)` —— 在容器作用域内取条目。
  - L98 `cb(newList)`。
- **要点**：`display:none` 实为无意义（未挂载），不影响解析。返回的是 jQuery 包装集，节点仍属于该临时容器；`reSortByPeopleCnt` 会把这些节点 `append` 到真实 `movieList` 中（自动脱离临时容器）。

### 3.6 `getdata(pageUrl, cb)`（L102–L106）

- `$.get(pageUrl, function (data, status) { cb(data) })` —— jQuery 简写 AJAX（GET，默认 dataType 智能推断，此处按 HTML 文本处理）。
- 无错误回调、无超时、无重试、无并发上限；`status` 未使用。同源请求（`javdb.com` 自身），故 `@grant none` 足够。

---

## 4. 页面抓取 → 重排 完整数据流

```
脚本加载（document-idle）
  │
  ├─ 常量初始化
  │    peoplePattern = /由(\d+)人/
  │    pagePattern  = /page=(\d+)/
  │    movieList    = $('.movie-list')[0]
  │    curPage      = getCurPage()          // URL 无 page= → 1
  │
  ├─ if $('.pagination-next') 存在:
  │     maxPageOffset = 9
  │     「下一页」按钮 → href = getPageUrl(curPage + 10), 文案「下10页」
  │
  └─ main()
       ├─ reSortByPeopleCnt()                       // 第 0 轮：仅当前页
       │     └─ 当前 .item → 解析 → 排序 → slice(0,100) → 清空 → 回填
       │
       └─ for pageOffset = 0..8:                    // 9 个请求并发
             newPage = curPage + pageOffset + 1     // = curPage+1 … curPage+9
             loadPage(newPage, cb)
               ├─ url = getPageUrl(newPage)
               │     ├─ URL 含 "page"（index>0） → replace(page=(\d+), page=N)
               │     ├─ 含 "?"                  → url + "&page=N"
               │     └─ 否则                     → url + "?page=N"
               ├─ $.get(url) → 整页 HTML
               ├─ 隐藏 div.innerHTML = HTML        // 离线解析
               ├─ newList = $('.movie-list .item', div)
               └─ cb(newList)
                     └─ reSortByPeopleCnt(newList)   // 第 1..9 轮：累计重排
                           ├─ allList = 当前 DOM .item ∪ newList
                           ├─ 每项: .score 文本 → /由(\d+)人/ → parseInt → item.peopleCnt
                           │        .score innerHTML 高亮为 <span style="color:red">N</span>
                           ├─ sort desc by peopleCnt
                           ├─ slice(0, 100)
                           └─ movieList.innerHTML="" → append 全部
```

**最终结果**：当前页 + 后续 9 页（共最多 10 页）的全部条目中，按「评分人数」降序排列的前 **100** 条，人数数字标红；「下一页」按钮被劫持为「下10页」。

---

## 5. 魔法数字 / 阈值 / 默认值 总表

| 值 | 含义 | 行 |
|---|---|---|
| `9` | `maxPageOffset`，额外抓取的页数（0–8 偏移） | L26 |
| `curPage + maxPageOffset + 1` | 「下一页」按钮目标，即 +10 | L27 |
| `` `下${maxPageOffset+1}页` `` | 按钮文案「下10页」 | L28 |
| `0` | 循环起点 / `maxPageOffset` 初始值 | L21、L33 |
| `1` | 首页默认页码 / 偏移基数 | L34、L75 |
| **`100`** | **排序后保留条数**（`slice(0, 100)`） | L63 |
| `score.textContent` / `由(\d+)人` | 排序键来源 | L56 |
| `Number.parseInt()` | 人数转整数（无基数参数，默认 10） | L58、L73 |
| `span style="color:red"` | 高亮样式，硬编码内联 | L60 |
| `display:none` | 临时容器样式（实际未挂载） | L95 |

**无**超时、无重试、无并发限制、无速率限制、无缓存、无 GM 存储键（`@grant none`，脚本不持久化任何状态）。

---

## 6. 选择器 / DOM 契约

| 选择器 | 用途 | 行 |
|---|---|---|
| `.movie-list` | 列表容器（取 `[0]`，仅第一个） | L20 |
| `.item`（`$('.item', movieList)`） | 列表条目，真实列表作用域 | L44 |
| `.score`（`$('.score', item)[0]`） | 每条目的评分数值区，文本形如「由123人」 | L55 |
| `.movie-list .item`（`$('...', container)`） | 从抓取 HTML 中解析条目 | L97 |
| `.pagination-next` | 站点「下一页」按钮 | L22 |

**DOM 副作用**：
1. `movieList.innerHTML = ""`（L64）—— 清空并重建，节点对象复用但顺序变化。
2. `score.innerHTML` 被改写为含 `<span style="color:red">`（L60）。
3. `paginationNext.href` / `.textContent` 被改写（L27–L28）。
4. 每个条目节点被挂上自定义属性 `peopleCnt`（L59），非 `dataset`，不落 DOM 属性。

---

## 7. 接口 / 网络

| 项 | 值 | 行 |
|---|---|---|
| 抓取方式 | `$.get(pageUrl, cb)`，同源 GET | L103 |
| 目标 URL | `getPageUrl(N)` 由 `window.location.href` 派生：`?page=N` / `&page=N` / `replace page=N` | L78–L90 |
| 站点匹配 | `https://javdb.com/*` | L7 |
| 无独立接口 | 不做 AJAX API 调用，全部为「整页 HTML 抓取 + 离线 DOM 解析」 | L93–L99 |
| 无跨域 | `@grant none`，依赖同源 | L9 |

---

## 8. 已知缺陷与风险（考古结论）

1. **`searchRes[1]` 无判空**（L56–L57）：条目无 `.score`、或评分区文本不含「由N人」（如「尚无人评分」）→ `score` 为 `undefined` 或 `searchRes` 为 `null`，直接抛 `TypeError`，该回调中断，后续条目**不再处理**，整页排序失败。
2. **100 条硬截断不可逆**（L63+L64）：每轮重排都 `slice(0,100)` 后清空 DOM，被挤出的条目节点直接丢失。若前面几页先回包、后面页回包时数据更多，最终只剩「10 页并集」的前 100 —— 这是设计意图，但也意味着**无法看到第 101 条以后**。
3. **并发无序回包 + 全量重排**：9 个 `$.get` 无并发控制，每回一个就全量 re-sort + 全量重建 DOM（O(n log n) + 100 次 append），10 页规模下会产生约 10 次整表重建、明显闪烁与布局抖动。
4. **`indexOf('page')` 探测粗糙**（L80）：命中任意路径/查询中的 `page` 子串但 `pagePattern` 不匹配时，`replace` 空转返回原 URL → 重复请求同一页，且无去重检测。
5. **`maxPageOffset` 双职**（L21/L26 vs L33）：既是「额外页数」又是循环上界，语义耦合；无 `.pagination-next` 时静默退化为 0，用户无感知。
6. **无失败处理**：`$.get` 无 `.fail`/`error` 回调，单页 404/超时则少一页数据，界面上无任何提示。
7. **排序稳定性**：`peopleCnt` 相同者顺序取决于 V8 `Array.sort` 稳定性（现代引擎稳定）与到达顺序，跨页合并时同分项次序不确定。
8. **强依赖站点 DOM 契约**：`.movie-list` / `.item` / `.score` / `.pagination-next` 任一改名即整体失效；`.score` 文本语种若变（非「由N人」）则全量崩溃（见缺陷 1）。
9. **jQuery 隐式依赖**：`@grant none` 下直接使用页面 `$`；若站点升级移除 jQuery 或启用 `noConflict`，脚本在 L20 即报错。
10. **无状态持久化**：刷新即回原序（`@grant none`，无 `localStorage` 使用）。
