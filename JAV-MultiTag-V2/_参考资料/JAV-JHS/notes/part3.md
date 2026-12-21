# JAV-JHS.user.js L3601–L5400 技术笔记

源码：`D:\Software development\Tampermonkey Userscript\JAV-JHS\JAV-JHS.user.js`（共 10349 行）
本区间覆盖 10 个单元：NavBarPlugin 尾部、AsyncQueue、OtherSitePlugin、BusDetailPagePlugin、DetailPageButtonPlugin、HistoryPlugin、ReviewPlugin、FilterTitleKeywordPlugin、categoryMap、BlacklistPlugin（仅至 L5400，未完）。

## 0. 区间结构总览

| 行号 | 单元 | 类型 |
|---|---|---|
| L3601–L3615 | NavBarPlugin 尾部（「其它」下拉 + `toggleOtherNavItem`） | class 片段 |
| L3617–L3629 | `AsyncQueue` | 工具类 |
| L3631–L3912 | `OtherSitePlugin` | 功能插件 |
| L3914–L3995 | `BusDetailPagePlugin` | 功能插件（JavBus 详情页修补） |
| L3997–L4338 | `DetailPageButtonPlugin` | 功能插件（详情页操作栏） |
| L4340–L4809 | `HistoryPlugin` | 功能插件（鉴定记录表格） |
| L4811–L4952 | `ReviewPlugin` | 功能插件（JavDB 评论区） |
| L4954–L4979 | `FilterTitleKeywordPlugin` | 功能插件（标题右键屏蔽） |
| L4981–L5322 | `categoryMap` | 常量表（JavBus 分类 id → 中文名） |
| L5324–L5400 | `BlacklistPlugin`（起始段） | 功能插件（演员/分类黑名单） |

---

## L3601 NavBarPlugin 尾部：注入「其它」导航下拉

- L3601：`$('a[href*="theporndude.com"]').remove()` —— 先删掉原有第三方外链。
- L3602：在 `a.navbar-link[href="/makers"]` 的 **父节点之后** `.after()` 插入一段 `navbar-item has-dropdown is-hoverable` 结构，链接项为 `/feedbacks/new`（反饋，`target="_blank"`）与 `https://theporndude.com/zh`（`rel="nofollow noopener"`，`target="_blank"`）。
- L3604 `toggleOtherNavItem()`：按视口宽度在新旧搜索框之间切换。
  - 取 `#search-box`（新）与 `#search-bar-container`（旧）。
  - `1023 < width < 1600`：隐藏 `#search-box`，显示旧框。
  - `width > 1600`：显示 `#search-box`，隐藏旧框。
  - 注意 1023 与 1600 都不包含等号，等于这两个值时两种分支都不命中（视觉上保持上一次状态）。

## L3617 AsyncQueue

- 构造：`this.queue = Promise.resolve()`（一条不断续接的 Promise 链）。
- `addTask(fun)`（L3621）：`this.queue = this.queue.then(() => fun()).catch(e => clog.error("执行异步队列任务失败:", e))`；异常被吞掉，链不中断。
- `async waitAllFinished()`（L3626）：直接返回 `this.queue`。
- 设计目的：把 localStorage 的「读-改-写」串行化，避免并发站点评测时互相覆盖缓存（OtherSitePlugin 用它写 `jhs_other_site`）。

## L3631 OtherSitePlugin —— 详情页第三方站点跳转按钮

### 常量与字段（L3634–L3705）

| 字段 | 值 | 用途 |
|---|---|---|
| `okBackgroundColor` | `#7bc73b` | 命中（单结果/多结果） |
| `errorBackgroundColor` | `#de3333` | 未查询到 / 请求失败 |
| `warnBackgroundColor` | `#d7a80c` | 待处理 / Cloudflare |
| `domainErrorBackgroundColor` | `#d7780c` | 域名被重定向 |
| `asyncQueue` | `new AsyncQueue` | 缓存写串行 |
| `settingCache` / `lastFetchTime` | `null` / `0` | 设置缓存 |
| `CACHE_DURATION` | `1e4`（10 秒） | 设置缓存有效期 |

### `siteConfigs`（L3639–L3702，10 项）

每项字段：`id`、`getBaseUrl()`、`itemSelector`、`searchPath(baseUrl, carNum)`、`getDetailPageHref($box, baseUrl, carNum)`、`findCarNumOrTitle($box)`，可选 `condition(sourceCarNum)`、`noHandle`、`initUrl`。

| id | itemSelector | searchPath | 标题取值 | 条件 |
|---|---|---|---|---|
| `javTrailersBtn` | `.videos-list .video-link` | `{base}/search/{car}` | `p.card-text` 文本 | — |
| `123AvBtn` | `.box-item` | `{base}/search?keyword={car}` | `img[title]` | base 末尾拼 `/ja` |
| `jableBtn` | `#list_videos_videos_list_search_result .detail .title a` | `{base}/search/{car}/` | 元素文本 | — |
| `avgleBtn` | `.text-secondary` | `{base}/vod/search.html?wd={car}` | 元素文本 | — |
| `missAvBtn` | `.text-secondary` | `{base}/search/{car}` | 元素文本 | — |
| `supJavBtn` | `.posts post`（疑似缺 `.`，选择器无效） | `{base}/?s={car}` | `title` 属性 | — |
| `javDbBtn` | `.movie-list .item` | `{base}/search?q={car}` | `.video-title` | `isJavBus` |
| `javBusBtn` | `.container h3` | `{base}/{car}` | 元素文本；href 直接 `{base}/{car}` | `isJavDb && carNum && !carNum.includes("FC2")` |
| `fanzaBtn` | —（`noHandle: true`） | `initUrl: https://www.dmm.co.jp/search/=/searchstr={car}` | — | `carNum && !carNum.includes("FC2")` |

注意：`getDetailPageHref` 在 javBus 项里不使用 `$box`，直接由 base+番号拼出；`config.headers` 在 L3773 被传入 `gmHttp.get`，但 siteConfigs 中并无 `headers` 定义（恒为 `undefined`）。

### `initCss()`（L3710）注入的类

`.site-btn`（`position: relative !important`、`min-width: 80px`、`inline-block`、`padding: 5px 10px`、白字、底色 `#938585`、`border-radius: 4px`、居中、`margin-bottom: 5px`）；`.site-btn:hover`（`translateY(-2px)` + `0 2px 5px rgba(0,0,0,0.1)`）；`.site-tag`（绝对定位 `top:-15px; right:0`、底色 `#ffc107`、字色 `#333`、`font-size:12px`、`padding:2px 6px`、圆角 4px）。

### `handle()`（L3713）
仅 `isDetailPage` 为真时调用 `loadOtherSite()`。

### `loadOtherSite(carNum, sourceCarNum)`（L3716）
1. 设置 `enableLoadOtherSite` 默认 `"yes"`，非 yes 直接返回。
2. `carNum` 缺省时取 `this.getPageInfo().carNum`。
3. 生成 HTML 并 **同时** append 到 `.movie-panel-info` 与 `.container .info`（两站结构不同，双挂载）；容器样式：JavDB 用 `margin-top:8px`，其它用 `margin-top:10px`，统一 `font-size:13px; user-select:none`。
   - `#otherSiteBox.panel-block`：内层 `display:flex;gap:5px;flex-wrap:wrap`，遍历 siteConfigs，`condition` 不满足的返回空串；每个按钮 `<a target="_blank" class="site-btn" id="{config.id}">`，文本为 `id.replace("Btn","")`；未启用的加 `display:none`；末尾固定「设置」按钮 `#settingSiteBtn`。
   - `#settingsArea.panel-block`（默认 `display:none`）+ `#siteCheckboxes`（`display:flex;gap:5px;flex-wrap:wrap`）。
4. `#javTrailersBtn` 点击：阻止默认；读 `filterHotKey`/`favoriteHotKey`/`speedVideoHotKey`，拼 `href + "?handle=1&filterHotKey=..&favoriteHotKey=..&speedVideoHotKey=.."`；若按住 Ctrl/Meta 则用裸 href（说明 `handle=1` 是「由本脚本接管」的标记参数）；最后 `utils.openPage(url, carNum, false, event)`。
5. `await Promise.all(siteConfigs.map(... handleSite ...))` —— **全站并发探测**。
6. `renderSettingsArea()` + `setupEventListeners()`。

### `handleSite(carNum, config)`（L3740）—— 单站探测核心
- `initUrl` 存在（fanza）：`href = initUrl(carNum)`，底色置 `warnBackgroundColor`（仅给入口，不探测）。
- `noHandle === true`（fanza）：读 localStorage 键 **`jhs_other_site_dmm`**，按 `carNum` 取值；`type === "single"` → href + ok 色；`type === "multiple"` → href + ok 色 + 追加 `<span class="site-tag" style="top:-15px">多结果</span>`。本区间内没有写入该键的代码（写方在别处）。
- 普通分支：
  1. 已有 `href` 属性或 `utils.isHidden($btn)` 为真 → 跳过（隐藏=用户未启用）。
  2. 读缓存：键 **`jhs_other_site`**，`siteKey = carNum + "_" + config.id.replace("Btn","")`；命中 single/multiple 的处理同上，随后 return。
  3. `baseUrl = await config.getBaseUrl()`，`searchUrl = config.searchPath(baseUrl, carNum)`，先写 href。
  4. `html = await gmHttp.get(searchUrl, null, config.headers, true)`（第 4 参数 true 表跨域/带 cookie 之类语义），`$dom = utils.htmlTo$dom(html)`。
  5. 遍历 `config.itemSelector`：`findCarNumOrTitle($box).toLowerCase().includes(carNum.toLowerCase())` 才保留；`href` 为空抛 `Error("解析href失败")`；不含 `http` 时用 `baseUrl` 补全（按是否以 `/` 开头选择是否加 `/`）。
  6. 结果分派：
     - 1 条：href=结果 URL，ok 色，缓存 `{type:"single", url}`。
     - >1 条：href=搜索页，ok 色，标签「多结果」，缓存 `{type:"multiple", url:searchUrl}`。
     - 0 条：href=搜索页，`title="未查询到, 点击前往搜索页"`，error 色，不写缓存。
  7. 写缓存走 `asyncQueue.addTask`：先读最新 JSON 再合并写回；捕获 `QuotaExceededError` / `NS_ERROR_DOM_QUOTA_REACHED` / `SecurityError` 时 `clog.warn("【缓存警告】localStorage空间已满，正在清理并尝试重写...")`，调用 `this.getBean("SettingPlugin").cleanAllJhsLocalStorageCache()` 后重写，成功日志「【缓存修复】空间清理成功，数据已重新写入」，失败日志「【重试失败】清理后仍无法写入数据：」；非容量错误记「【意外错误】写入 localStorage 时发生非容量相关错误：」。
- 异常分支（L3824）：把错误转字符串判断关键字——
  - 含 `"Just a moment"` → `title="请求失败：Cloudflare 安全检查。"`，warn 色，`clog.warn("检测第三方资源失败, {site} 需Cloudflare安全检查")`。
  - 含 `"重定向"` → `title="域名失效"`，`domainErrorBackgroundColor`，日志「域名被重定向」。
  - 含 `"404 Page Not Found"` → `title="未查询到, 点击前往搜索页"`，error 色。
  - 其它 → `console.error(e)`，`title="请求失败。"`，error 色，`clog.warn("检测第三方资源失败, {site}")`。

### 设置缓存与站点 URL（L3845–L3876）

`getSettingCache()`：`settingCache` 为空或 `Date.now() - lastFetchTime > CACHE_DURATION(10s)` 时重读 `storageManager.getSetting()`。

站点基址（设置项 → 默认值）：
`missAvUrl`→`https://missav.live`；`jableUrl`→`https://jable.tv`；`avgleUrl`→`https://jav.rs`；`javTrailersUrl`→`https://javtrailers.com`；`av123Url`→`https://123av.com`；`javDbUrl`→`https://javdb.com`；`javBusUrl`→`https://www.javbus.com`；`supJavUrl`→`https://supjav.com`。方法名：`getMissAvUrl`、`getjableUrl`（小写 j）、`getAvgleUrl`、`getJavTrailersUrl`、`getAv123Url`、`getJavDbUrl`、`getJavBusUrl`、`getSupJavUrl`。

### 启用站点持久化（L3877–L3911）
- `getEnabledSites()`：localStorage 键 **`jhs_enabled_sites`**，无值则返回全部 id（默认全开）。
- `saveEnabledSites(sites)`：整体写回该键。
- `renderSettingsArea()`（L3884）：重绘 `#siteCheckboxes`，每项 `<input type="checkbox" id="checkbox-{id}" data-site-id="{id}">` + `<label for=...>`，行内样式 `margin-right:15px`，JavDB 用 `align-items:center`，其它站 `flex-start`；标签字色 `#333`、`font-weight:500`。
- `setupEventListeners()`（L3891）：
  - `document` 级 click 委托：命中 `#settingSiteBtn`（含 `closest`）时按 `settingsArea.style.display` 是否为 `none`/空 切换 `block`/`none`（简单的开合开关）。
  - `#settingsArea` 的 `change`：`input[type=checkbox]` 勾选 → `$("#"+siteId).show()` 并立即对该站执行 `handleSite`；取消 → `.hide()`；随后收集所有 `:checked` 的 `data-site-id` 调 `saveEnabledSites`。

---

## L3914 BusDetailPagePlugin —— JavBus 详情页修补

- `initCss()`（L3918）：非详情页返回空串；详情页执行 `$("h4:contains('推薦')").hide()`（隐藏「推薦」标题，配合别处折叠推荐区）。
- `handle()`（L3922）：
  1. URL 含 `/star/` 时：取 `.avatar-box`，把其父元素 `position: initial`，然后 `parent.insertBefore(parent.parent())` —— 把孙级节点提到父级之前，用于修正演员页头像区的位置/层级错乱。
  2. `.genre a` 遍历：href 以 `http://`/`https://`/`/` 开头的加 `target="_blank"`。
  3. `addCopyCarNumBtn()`。
  4. `utils.loopDetector(() => void 0 !== window.clog, () => this.replaceMgsImages())` —— 轮询等待全局 `clog` 就绪后再处理预览图。
- `addCopyCarNumBtn()`（L3940）：遍历 `span.header`，命中文本 `"識別碼:"`；取 `nextElementSibling` 且 `tagName === "SPAN"` 者为番号；创建 `<button>复制</button>`，样式 `margin-left:10px; padding:0 10px; cursor:pointer; border:1px solid #ccc; border-radius:5px; background:#f0f0f0; font-size:12px`，插到番号 span 之后；点击 → `navigator.clipboard.writeText(番号)`，成功后按钮文案改「已复制」并在 **1500ms** 后复原为「复制」；失败 `alert("复制失败，请手动复制: " + 番号)`。
- `replaceMgsImages()`（L3976）：仅详情页；选择器 `#sample-waterfall a.sample-box[href]`；为 0 时报 `clog.error("未找到需要修改 href 的 a.sample-box 元素")`；把 href 前缀 `https://www.prestige-av.com/images/corner/goods` 替换为 `https://image.mgstage.com/images`；逐条 `clog.log`；有改动时 `show.ok("预览图源已失效, 已变更为Mgstage图源")`。

---

## L3997 DetailPageButtonPlugin —— 详情页动作按钮栏

- 字段：`answerCount = 1`（`filterOne` 的连击计数，用于第二次起跳过二次确认）。
- `handle()`（L4005）：从设置读 `filterHotKey`、`favoriteHotKey`、`hasDownHotKey`、`hasWatchHotKey`、`speedVideoHotKey` 存实例；`bindHotkey()`；`hideVideoControls()`；`isDetailPage` 才 `createMenuBtn()`。

### `createMenuBtn()`（L4016）
- `pageInfo = this.getPageInfo()`，`carNum`。
- `buttonsHtml` 为长模板（L4017，单行；源码行在 2000 字符处被截断，尾部为字幕按钮，可由 L4052–L4053 的事件绑定与 L2921/L8428 的同构片段互证）：
  - 外层 `display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px; margin:10px auto`，分左右两组 flex 容器（`gap:10px; flex-wrap:wrap`）。
  - 左组：`#filterBtn`（`#de3333`，「🚫 屏蔽」）、`#favoriteBtn`（`#25b1dc`，「⭐ 收藏」）、`#hasDownBtn`（`#7bc73b`，「📥️ 已下载」）、`#hasWatchBtn`（`#d7a80c`，「🔍 已观看」），宽度均 `120px`，`padding:8px 0`，白字，类 `menu-btn`。
  - 右组：`#enable-magnets-filter`（`#c2bd4c`，宽 `140px`，内含 `#magnets-span` 文案「关闭磁力过滤」）、`#magnetSearchBtn`（`linear-gradient(to right, rgb(245,140,1), rgb(84,161,29))`）、`#xunLeiSubtitleBtn`（`linear-gradient(to left, #375f7c, #2196F3)`，「字幕 (迅雷)」）、`#search-subtitle-btn`（同组，FC2/123av 副本中用 `linear-gradient(to bottom, #8d5656, rgb(196,159,91))`，「字幕 (SubTitleCat)」）。
- 插入位置：`isJavDb` → `$(".tabs").after(buttonsHtml)`；`isJavBus` → `$("#mag-submit-show").before(buttonsHtml)`。
- 事件绑定：
  - `#favoriteBtn` → `favoriteOne()`；`#filterBtn` → `filterOne(event)`；`#hasDownBtn` → `hasDownOne()`；`#hasWatchBtn` → `hasWatchOne()`。
  - `#magnetSearchBtn`（L4024）：`getBean("MagnetHubPlugin").createMagnetHub(carNum)`，`layer.open({type:1, title:"磁力搜索 " + carNum, content:'<div id="magnetHubBox"></div>', area: utils.getResponsiveArea(["60%","80%"]), scrollbar:false, success: () => $("#magnetHubBox").append(magnetHub)})`。
  - 磁力过滤开关（L4037）：读 `enableMagnetsFilter`，默认 `YES`；按值把 `#magnets-span` 文案设为「关闭磁力过滤」/「开启磁力过滤」；已开启则立即 `highlightMagnetPlugin.doFilterMagnet()`；点击时按当前文案二选一：`showAll()` + 存 `NO`，或 `doFilterMagnet()` + 存 `YES`。
  - `#search-subtitle-btn` → `utils.openPage("https://subtitlecat.com/index.php?search=" + carNum, carNum, false, event)`。
  - `#xunLeiSubtitleBtn` → `searchXunLeiSubtitle(carNum)`。
- 末尾 `this.showStatus(carNum)`。

### `showStatus(carNum)`（L4056）
- 以 `Status_FILTER/Status_FAVORITE/Status_HAS_DOWN/Status_HAS_WATCH`（即 `"filter"/"favorite"/"hasDown"/"hasWatch"`）为键映射到四个 `$` 按钮对象。
- `hotKeyDisplay = hotKey => hotKey ? "(" + hotKey + ")" : ""`，先把四个按钮文案拼成 `"🚫 屏蔽 (key)"` 等。
- `car = await storageManager.getCar(carNum)`；有 `car.status` 时：当前状态按钮 `opacity:1; filter:brightness(1.2)`，其余 `opacity:0.35; filter:grayscale(0.6)`；命中按钮文案改为「🚫 已屏蔽 / ⭐ 已收藏 / 📥️ 已标记下载 / 🔍 已标记观看」并附快捷键；无状态时全部 `opacity:1; filter:none`。

### 标记类动作（L4093–L4131）
`favoriteOne()`、`hasDownOne()`、`hasWatchOne()` 三者同构：`storageManager.saveCar({carNum, url: pageInfo.url, names: pageInfo.actress, actionType: Status_*, publishTime: pageInfo.publishTime})` → `showStatus` → `window.refresh()` → `utils.closePage()`。

### `searchXunLeiSubtitle(carNum)`（L4132）
- `loading()` 遮罩；`gmHttp.get("https://api-shoulei-ssl.xunlei.com/oracle/subtitle?gcid=&cid=&name=" + carNum)`。
- `res.data` 非空 → `layer.open({type:1, title:"迅雷字幕", content:'<div id="xunlei-table-container">', scrollbar:false, area:utils.getResponsiveArea(["60%","70%"]), anim:-1, ...})`，在 `success` 中 `new Tabulator(...)`：
  - `layout:"fitColumns"`、`placeholder:"暂无数据"`、`virtualDom:true`、`responsiveLayout:"collapse"`、`responsiveLayoutCollapse:true`、`columnDefaults:{headerHozAlign:"center", hozAlign:"center"}`。
  - 列：文件名 `name`、类型 `ext`、操作（`formatter` 返回 `<a class="a-primary">预览</a><a class="a-success">下载</a>`；`onRendered` 里 `querySelector(".a-primary")` → `previewSubtitle(item.url, carNum + "." + item.ext)`；`.a-success` → `gmHttp.get(url)` 后 `utils.download(content, carNum + "." + ext)`）。
  - `locale:"zh-cn"` 并内联 `langs["zh-cn"].pagination` 文案（首页/尾页/上一页/下一页/所有/每页行数）。
  - `utils.setupEscClose(index)`。
- 空结果 → `show.error("迅雷中找不到相关字幕!")`；异常 `console.error` + `show.error(e)`；`finally` 关闭遮罩。

### `filterOne(event, noAlert)`（L4213）
- `event.preventDefault()`；取 `pageInfo`。
- `noAlert` 为真：直接 `saveCar(actionType: Status_FILTER)` → `showStatus` → `window.refresh()` → `utils.closePage()` → `layer.closeAll()` → `answerCount = 1`。
- 否则 `utils.q(event, "是否屏蔽" + carNum + "?", 确认回调, 取消回调)`；确认回调同上（不含 `layer.closeAll`/计数重置），取消回调仅 `answerCount = 1`。

### `speedVideo()`（L4244）
- 若 `#preview-video` 可见：`muted=false`、`controls=false`，`currentTime + 5 < duration` 则前跳 5 秒，否则 `show.info("预览视频结束, 已回到开头")` 并 `currentTime = 1`。
- 否则若存在 `iframe[id^="layui-layer-iframe"]`：向 `iframe[0].contentWindow.postMessage("speedVideo", "*")`。
- 否则若存在 `.preview-video-container`：点击它，再取 `#preview-video` 前跳 5 秒并解除静音。
- 否则 `$("#javTrailersBtn").click()`（退化为打开第三方预告片）。

### `hideVideoControls()`（L4272）
仅在 `mouseenter` 到 `#preview-video` 时 `prop("controls", true)` —— 视频默认无控制条，鼠标移入才出现。

### `bindHotkey()`（L4277）
- `handlers` 对象按快捷键字符注册 5 个动作：filter（`answerCount >= 2` 时 `filterOne(null, true)` 跳过确认，否则带确认；随后 `answerCount++`）、favorite、hasDown、hasWatch、speedVideo。
- `HotkeyManager.registerHotkey(key, event => ...)`：若 `document.activeElement` 是 `INPUT`/`TEXTAREA` 或 `isContentEditable` 则忽略；否则详情页直接执行 handler，非详情页把 key 作为消息 `postMessage` 给 `.layui-layer-content iframe`（iframe 弹窗内转发）。
- 详情页同时监听 `window` 的 `message`：`handlers[event.data]` 存在则调用（配合上面的转发，实现弹窗内热键）。

### `previewSubtitle(url, name)`（L4304）
- 无 url → `console.error("未提供文件URL")`。
- 扩展名取 `url.split(".").pop().toLowerCase()`，仅 `ass`/`srt`；标题分别为「ASS字幕预览 - name」「SRT字幕预览 - name」，缺省「字幕预览」。
- `gmHttp.get(url)` 取文本，按 `\n` 切行；行号以 `String(lines.length).length` 决定宽度，`padStart(n, " ")` 补空格；每行 `<span style="color:#AAA;">{行号}. </span>{行}` 拼接。
- `layer.open({type:1, area:["80%","80%"], scrollbar:false, content:'<div style="padding:15px 5px;background:#1E1E1E;color:#FFF;font-family:Consolas,Monaco,monospace;white-space:pre-wrap;overflow:auto;height:100%;">...', btn:["下载","关闭"], btn1: 下载})`，下载回调 `utils.download(resText, name)` 并 `return false`（不关窗）。
- 异常 `show.error("预览失败: " + error.message)`；非 ass/srt → `show.error("仅支持预览ASS和SRT字幕文件")`。

---

## L4340 HistoryPlugin —— 「鉴定记录」弹窗

### `initCss()`（L4348）
注入：`.sub-btns {position:relative; display:inline-block}`；`.sub-btns-menu`（`display:none`、`position:absolute`、`right:80px`、`top:-10px`、白底、`padding:10px`、`box-shadow:0 2px 8px rgba(0,0,0,0.15)`、`z-index:100`、圆角 4px、`overflow:hidden`）；`.sub-btns-menu.show {display:flex !important; flex-direction:column}`；`.table-link-param {cursor:pointer}`。
瑕疵：模板结尾是 `</style`（L4349，缺 `>`）。

### `handleResize()`（L4351）
`.navbar-search` 隐藏时显示 `.historyBtnBox`、隐藏 `.miniHistoryBtnBox`；反之相反。

### `handle()`（L4360）
- JavDB：`.navbar-end` 前插 `.navbar-item.has-sub-btns.is-hoverable.historyBtnBox > a#historyBtn.navbar-link.nav-btn`（「鉴定记录」，`color:#aade66 !important`，`padding-right:15px`）；`.navbar-search` 设 `margin-left:0` 并在其前插 `.navbar-item.miniHistoryBtnBox > a#miniHistoryBtn`（同色，左右 padding 0）；调 `handleResize()` 并绑定 `$(window).resize`；`#historyBtn,#miniHistoryBtn` click → `openHistory()`。
- JavBus：`utils.loopDetector(() => $("#setting-btn").length, cb, 1, 1e4, false)`（间隔 1、超时 10000ms、不静默失败）等设置按钮出现后向 `#top-right-box` 追加 `a#historyBtn.menu-btn.main-tab-btn`（背景 `#b68625 !important`），再绑同一事件。
- 最后 `bindClick()`。

### `openHistory()`（L4376）
`layer.open({type:1, title:"鉴定记录", scrollbar:false, shadeClose:true, area:utils.getResponsiveArea(["70%","90%"]), anim:-1, ...})`，内容：
- `#filterBox`（flex，`gap:5px`）：`#dataType` 下拉（`all` 选中 / `filter`「🚫 已屏蔽」/ `favorite`「⭐ 已收藏」/ `hasDown`「📥️ 已下载」/ `hasWatch`「🔍 已观看」，`min-width:150px`）；`#searchCarNum`（placeholder「搜索番号|演员」）；`#clearSearchbtn`（`.a-info`「重置」）。
- `#allSelectBox`（默认 `display:none`）批量按钮：`.multiple-history-deleteBtn`（`#8c8080`「✂️ 移除」）、`.multiple-history-hasWatchBtn`（`#d7a80c`）、`.multiple-history-hasDownBtn`（`#7bc73b`）、`.multiple-history-favoriteBtn`（`#25b1dc`）、`.multiple-history-filterBtn`（`#de3333`）。
- `#table-container`（`margin-top:20px !important; height:calc(100% - 50px); overflow-x:hidden`）。
- `success`：`await loadTableData()`；在 `.layui-layer-content` 上委托：`#clearSearchbtn` → 清空输入/类型后 `reloadTable()` 并隐藏 `#allSelectBox`；`#searchCarNum` 的 `focusout keydown` → 仅 `focusout` 或 `Enter` 触发 `reloadTable()`（Enter 时 `preventDefault`）；`.table-link-param` 点击 → 把该文本填入搜索框并 `reloadTable()`；`#dataType` `change` → `reloadTable()`。
- `end`：`tableObj.destroy()` 置 null，`window.refresh()`。

`reloadTable()`（L4415）：`tableObj.deselectRow()` + `setPage(1)`。

### `bindClick()`（L4419）
1. `document` click：命中 `.sub-btns-toggle` 时取其所在 `.sub-btns` 的 `.sub-btns-menu`，先关闭其它 `.sub-btns-menu.show`，再 `classList.toggle("show")`；点击别处则关闭全部（手写下拉互斥）。
2. 委托单行操作 `.history-deleteBtn, .history-filterBtn, .history-favoriteBtn, .history-hasDownBtn, .history-hasWatchBtn, .history-detailBtn`：从 `closest(".action-btns")` 读 `data-car-num`、`data-href`；`handleAction(status)` 统一 `saveCar({carNum, url:aHref, names:null, actionType:status})` → `window.refresh()` → `reloadTable()`；filter 走 `utils.q` 二次确认；delete → `handleDelete`；detail → `handleClickDetail`。
3. 委托批量按钮 `.multiple-history-*`：按类名映射 `handleText/handleStatus`（屏蔽/收藏/已下载/已观看/移除→`"delete"`）；`utils.q(event, "当前已勾选 N 条数据, 是否全标记为 X?")`；确认后：delete 走 `storageManager.batchRemoveCars(carNumList)`，成功 `show.ok("已成功删除 N 个番号")`，`removedCount === false` 时 `show.error("提供的番号中没有一个存在于列表中。")`；其它状态深拷贝行数据改 `record.actionType` 后 `storageManager.saveCarList(carRecords)` + `show.ok("操作成功")`；最后 `deselectRow()` + `reloadTable()`，`finally` 关 loading。

### `getDataList(page, size, sort)`（L4494）
- 全量 `storageManager.getCarList()`；统计 `allCount/filterCount/favoriteCount/hasDownCount/hasWatchCount`，把计数写进 `#dataType` 的 5 个 option 文案（`所有 (n)`、`🚫 已屏蔽 (n)` 等）。
- 类型过滤：`"all"` 或 `item.status === dataType`。
- 搜索：`#searchCarNum` 值 trim 后 `toLowerCase()` 并依次删除 `-c`、`-uc`、`-4k`；匹配 `carNum` 或 `names` 的子串（均小写）。
- 排序：取 `sort[0]` 的 `field/dir`；空值（`null`/`""`）恒排末尾；否则按 `<`/`>` 比较，`dir === "asc"` 决定正负。
- 分页：`maxPage = Math.ceil(total/size)`，`startIndex = (page-1)*size`，`slice` 后返回 `{maxPage, dataList, totalCount}`。

### `loadTableData()`（L4550）—— Tabulator 配置
`layout:"fitColumns"`、`placeholder:"暂无数据"`、`virtualDom:true`、`pagination:true`、`paginationMode:"remote"`、`sortMode:"remote"`、`ajaxURL:"queryRealm"`（假 URL，仅占位）、`dataLoader:false`、`ajaxRequestFunc` 调 `getDataList(page,size,sort)`、`dataReceiveParams:{last_page:"maxPage", last_row:"totalCount", data:"dataList"}`、`paginationSize:50`、`paginationSizeSelector:[50,100,1e3,99999]`、`paginationCounter` 显示「共 N 条记录」、`responsiveLayout:"collapse"`、`index:"carNum"`、`selectableRowsPersistence:false`、`initialSort:[{column:"updateDate", dir:"desc"}]`、`locale:"zh-cn"` + 内联分页文案。

列定义：
| 标题 | field | 宽度 | sorter | responsive | 说明 |
|---|---|---|---|---|---|
| （勾选） | — | 40 | — | 0 | `formatter:"rowSelection"`，`titleFormatterParams.rowRange:"active"`，`cellClick` 调 `toggleSelect()` |
| 番号 | carNum | 120 | string | 0 | 在第一个 `-` 后断开，前缀包 `<a class="table-link-param">` |
| 演员 | names | minWidth 200 | string | 5 | 按空格切分，每段 `<a class="table-link-param">` |
| 创建时间 | createDate | 170 | string | 4 | — |
| 修改时间 | updateDate | 170 | string | 4 | 默认排序列 |
| 发行时间 | publishTime | 170 | string | 4 | — |
| 来源 | url | 80 | string | 5 | 含 `javdb`→`<span style="color:#d34f9e">Javdb</span>`；`javbus`→`#eaa813` JavBus；`123av`→`#eaa813` 123Av；否则 `#050505` 原样 |
| 状态 | status | 100 | string | 1 | `filter`→`#de3333`/🚫 屏蔽；`favorite`→`#25b1dc`/⭐ 收藏；`hasDown`→`#7bc73b`/📥️ 已下载；`hasWatch`→`#d7a80c`/🔍 已观看；默认原值 |
| 备注 | remark | 100 | string | 6 | — |
| 操作 | — | minWidth 150 | string | 0 | `cssClass:"action-cell-dropdown"`；输出 `.action-btns`（`data-car-num`、`data-href`），内含 `.sub-btns` 下拉：`.sub-btns-toggle`（`#c59d36`「✏️ 变更」）与 `.sub-btns-menu` 中的 `.history-editBtn`（`#007bff`）、`.history-deleteBtn`（`#8c8080`）、`.history-hasWatchBtn`（`#d7a80c`）、`.history-hasDownBtn`（`#7bc73b`）、`.history-favoriteBtn`（`#25b1dc`）、`.history-filterBtn`（`#de3333`）；另有 `.history-detailBtn`（`#3397de`「📄 详情页」）；`onRendered` 绑 `.history-editBtn` → `editRecord(item)` |

事件：`rowSelectionChanged` → 有选中行则隐藏 `#filterBox`、显示 `#allSelectBox`，反之相反；`rowDblClick` → `row.toggleSelect()`；`tableBuilt` → 空回调。

### 其余方法
- `handleDelete(event, carNum)`（L4738）：`utils.q(event, "是否移除" + carNum + "?")` → `storageManager.removeCar(carNum)` → `reloadTable()`。
- `handleClickDetail(event, data)`（L4744）：
  - JavDB：无 `url` 时 `window.open("/search?q=" + carNum, "_blank")`，否则 `utils.openPage(data.url, data.carNum, false, event)`。
  - JavBus：若 `url` 含 `javdb`，且番号含 `FC2-` → `parseMovieId(url)` 后 `getBean("Fc2Plugin").openFc2Page(movieId, carNum, url)`；否则 `window.open(url, "_blank")`；非 javdb URL 用 `utils.openPage`。
- `editRecord(item)`（L4760）：`layer.open` 尺寸 `["500px","650px"]`，标题「编辑记录: 番号」，表单：
  - `#edit-carNum`（只读、`background:#f0f0f0`）、`#edit-names`（textarea，提示「演员 (用空格隔开)」）、`#edit-status`（`-- 请选择 --` 空值 + 四种状态）、`#edit-url`、`#edit-remark`（textarea）。
  - `success` 内 `autoResizeTextarea`：先 `height:auto`，再设为 `scrollHeight + 15 + "px"`，names/remark 两个 textarea 均绑定 `input` 自动增高。
  - `yes`：读取 `newNames/newStatus/newUrl/newRemark`，`updatedRecord = {...item, names, actionType:newStatus, url, remark}`，`storageManager.updateCarInfo(updatedRecord)`，`this.tableObj.setData()`（注意：无参 `setData()` 会清空表数据而非刷新），`layer.close(index)`。

---

## L4811 ReviewPlugin —— JavDB 评论区

- 字段：`floorIndex = 1`（楼层号，只增不减）、`isInit = false`（首次展开时才拉取）。
- `handle()`（L4820）：
  - 全局委托 `.down-115` 点击：`data("magnet")` → `getBean("WangPan115TaskPlugin").handleAddTask(magnet)`，异常 `show.error("发生错误:" + e)`，`finally` 关 loading。
  - 详情页 + JavDB：`movieId = parseMovieId(location.href)` → `showReview(movieId)` → `getBean("RelatedPlugin").showRelated($("#magnets-content"), movieId)`。
  - 详情页 + JavBus：`javDbApi.searchMovieId(carNum)` 中找 `carNum` 小写完全相等项取 `movieId`，无则返回，有则 `showReview(movieId, $("#sample-waterfall"))`。
- `showReview(movieId, $eleBox)`（L4847）：读 `enableLoadReview`（默认 `YES`）；目标容器 `$eleBox || $("#magnets-content")`；追加分隔栏：
  - 左右两条 `linear-gradient(to right, transparent, #999, transparent)` 细线；中间「❓ 评论区」带 `data-tip="想要发表评论? 滑上去, 点击上面的按钮-看过"`；右侧 `#reviewsFold`（`color:#1890ff`）含 `.toggle-text`（折叠/展开）与 `.toggle-icon`（▲/▼）。
  - 点击 `#reviewsFold`：切换文案与图标；展开时 `#reviewsContainer`/`#reviewsFooter` show，`isInit` 为假则首次调用 `fetchAndDisplayReviews(movieId)` 并置真，存 `enableLoadReview = YES`；折叠时 hide 并存 `NO`。
  - 追加 `#reviewsContainer`、`#reviewsFooter`；初始设置即为 YES 时立即拉取。
- `fetchAndDisplayReviews(movieId)`（L4874）：
  - 先插 `#reviewsLoading`「获取评论中...」（白底、`margin-left:-10px`）。
  - `reviewCount = await storageManager.getSetting("reviewCount", 20)`。
  - `javDbApi.getReviews(movieId, 1, reviewCount)`；异常时若 `e.response.data.error`/`e.message`/`String(e)` 任一含 `"簽名已過期"` → `show.error("生成签名失败, 请检查系统时间及时区是否正确!")` 并 `javDbApi.removeSignature()`；另记 `clog.error`/`console.error`；`finally` 移除 loading。
  - 失败（`!dataList`）：显示「获取评论失败」+ `#retryFetchReviews`（`#1890ff`），点击移除该块后递归重试。
  - 空数组：显示「无评论」。
  - 有数据：`getReviewFilterKeywordList()` 后 `displayReviews`；若返回条数 **等于** `reviewCount` 说明可能还有更多，渲染 `#loadMoreReviews`（`#e1f5fe` 底、`#0277bd` 字、宽度 100%）与隐藏的 `#reviewsEnd`；点击「加载更多评论」→ 文案「加载中...」、`disabled`、`currentPage++` 再请求；`finally` 里先设「加载失败, 请点击重试」并解禁；有数据则追加渲染，`moreData.length < reviewCount` 时移除按钮并显示 `#reviewsEnd`，否则恢复「加载更多评论」。
  - 不足一页：`#reviewsFooter` 直接写「已加载全部评论」。
- `displayReviews(dataList, $container, reviewKeywordList)`（L4930）：逐条跳过命中任一过滤关键词的评论；星级 `Array(item.score).fill('<i class="icon-star"></i>').join("")`；正文用一条复合正则把链接转成富文本：
  `/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-fA-F0-9]{32}\|\/|magnet:\?[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+|https?:\/\/[^\s"'<>`\u4e00-\u9fa5，。？！（）【】]+/g`
  - `ed2k://` → `<span style="word-break:break-all;background:#e0f2fe;color:#0369a1;">` + `button.button.is-info.down-115[data-magnet]`「115离线下载」（`font-size:11px`）。
  - `magnet:` / `http(s)://` → `<a class="a-primary" target="_blank" rel="noopener noreferrer">`；磁力额外跟一个 115 按钮。
  - 每条包 `.item.columns.is-desktop`（`display:block`、白底、`padding:10px`、`margin-left:-10px`、`word-break:break-word`、`position:relative`），右上角固定 `#N楼`（`floorIndex++`，`color:#999`、12px）；含 `username`、`.score-stars`、`.time`（`utils.formatDate(item.created_at)`）、`点赞:likes_count`、`p.comment-content`。
  - 渲染后调用 `rightClickFilter()`。
- `rightClickFilter()`（L4940）：`enableTitleSelectFilter` 默认 `YES` 时才启用 `utils.rightClick(document.body, ".review-content", ...)`；有选区则 `utils.q` 询问「是否将 'X' 加入评论区关键词?」→ `storageManager.saveReviewFilterKeyword(selectedText)` → `show.ok("操作成功, 刷新页面后生效")`。

## L4954 FilterTitleKeywordPlugin —— 标题关键词右键屏蔽

- 仅 `isDetailPage || isFc2Page` 生效；`enableTitleSelectFilter !== YES` 直接返回。
- 目标选择器：`isJavDb` → `".title strong, .current-title"`；`isJavBus` → `"h3"`。
- `utils.rightClick(document.body, targetSelector, event)`：取 `window.getSelection().toString()`，非空则 `preventDefault`，构造 `tempEvent = {clientX, clientY: clientY + 80}`（**下移 80px**，避免右键菜单挡住确认框），`utils.q` 询问「是否屏蔽标题关键词 X?」→ `saveTitleFilterKeyword` → `window.refresh()` → `utils.closePage()`。

## L4981 categoryMap —— JavBus 分类 id 映射表

- 定义 L4981 起、L5322 结束，约 500 个键值对，全部为 `"id": "中文名"`（繁体为主），用于把 JavBus 分类 id 翻译成可读名。
- 四类键：
  1. 单字母功能位：`p` 可播放、`s` 單體作品、`d` 含磁鏈、`c` 含字幕。
  2. 数字主题 id：`1` 高中女生 … `389` 站立後入（大量缺号，如 35/59/119/122/167/174/183/186/193/205/208/210/214/215/219/220/222/226/228/229/231/235/239–241/247/251/252/255–257/259–263/268/269/272/275/276/278/279/281/283/286–290/294/295/298/299/301–304/306–310/313/317/319–322/324/326–329/331–334/336/337/359 等不在表内）。
  3. 年份：`2001`–`2025`，值为同名字符串（原样返回年份）。
  4. 时长区间：`lt-45` 45分鍾以內、`45-90` 45-90分鍾、`90-120` 90-120分鍾、`gt-120` 120分鍾以上。
- 典型重复/近义项：`28` 与 `s` 同为「單體作品」；`293` 与 `145` 同为「偷窺」；`361` 与 `128` 同为「運動」。

## L5324 BlacklistPlugin —— 演员/分类黑名单（本区间仅到 L5400）

- `getName()` 返回 `"BlacklistPlugin"`。
- `addBlacklist(event)`（L5328）：
  1. `tempEvent = {clientX: event.clientX, clientY: event.clientY + 80}`（同样 +80 偏移）。
  2. `hasAddBlacklist = $("#addBlacklistBtn span").text().includes("已加入")` —— 用于把「加入」话术改成「已在黑名单中, 是否从当前页开始追加屏蔽?」。
  3. 分支 A：`currentHref.includes("/tags")` —— 分类页。用 `new URL(currentHref)` 删除 `page` 参数得到 `blacklistUrl`；`checkTag = $("#jhs-check-tag").text().trim()`；构造虚拟演员记录：`starId = "no-" + checkTag`、`name = "虚拟演员-" + checkTag`、`allName = ["虚拟演员"]`、`role/movieType = "虚拟演员"`。
  4. 分支 B：`this.getActressPageInfo()` 返回演员信息（`starId/name/allName/role/movieType/blacklistUrl`）。
  5. 标题模板：`是否将该演员 <span style="color: #f40">NAME</span> 加入到黑名单中?`（分类页为「是否将分类 ...」）。
  6. 页码提示：`currentHref` 含 `page` 且不含 `page=1` 时标题追加 `<br/> 注意: 当前页面非第一页, 屏蔽数据将从此页面开始`；JavBus 另按 `currentHref.split("/star/")[1].split("/")` 取第二段，`parseInt > 1` 同样追加提示。
  7. `utils.q(tempEvent, title, async () => ...)` 确认后：
     - `navigator.locks.request(taskPlugin.singleTaskKey, {ifAvailable: true}, async lock => ...)` —— 与定时任务互斥；拿不到锁 → `show.error("当前有定时任务在后台执行中, 无法发起此操作")`。
     - 拿锁后 `this.loadObj = loading()`；`storageManager.addBlacklistItem({starId, name, allName, role, movieType, url: blacklistUrl})`；`await this.filterActorVideo(name, starId)`。
     - 成功 toast：`show.ok("屏蔽结束,是否跳转到最后一页: " + (this.lastPageLink || "无"), {duration:-1, close:true, onClick: 关闭并跳转 lastPageLink})`。
     - 失败 `clog.error(e)` + toast `show.error("发生错误, 是否填转到解析失败的那一页? (点击并跳转)", {duration:-1, close:true, onClick: 跳转 this.nextPageLink})`（原文「填转」为笔误）。
     - `finally` 关闭 loading。

---

## 附录 A：本区间出现的存储键 / 设置项

localStorage 键：`jhs_other_site`（第三方站缓存，`{carNum_site: {type:"single"|"multiple", url}}`）、`jhs_other_site_dmm`（DMM 结果缓存）、`jhs_enabled_sites`（启用的站点点 id 数组）。
设置项（`storageManager.getSetting` / `saveSettingItem`）：`enableLoadOtherSite`(默认 `"yes"`)、`enableMagnetsFilter`(默认 `YES`)、`enableLoadReview`(默认 `YES`)、`enableTitleSelectFilter`(默认 `YES`)、`reviewCount`(默认 `20`)、`filterHotKey`/`favoriteHotKey`/`hasDownHotKey`/`hasWatchHotKey`/`speedVideoHotKey`，以及 `missAvUrl`/`jableUrl`/`avgleUrl`/`javTrailersUrl`/`av123Url`/`javDbUrl`/`javBusUrl`/`supJavUrl`。

## 附录 B：接口 URL

- `https://subtitlecat.com/index.php?search={carNum}`
- `https://api-shoulei-ssl.xunlei.com/oracle/subtitle?gcid=&cid=&name={carNum}`
- `https://www.dmm.co.jp/search/=/searchstr={carNum}`（fanza 入口）
- 各站搜索路径见 L3639–L3702 表格；`javDbApi.getReviews(movieId, page, size)`、`javDbApi.searchMovieId(carNum)`、`javDbApi.removeSignature()`（定义在 L661 起的 `javDbApi`）。

## 附录 C：DOM 选择器 / 类名汇总

新增 UI 类：`site-btn`、`site-tag`、`sub-btns`、`sub-btns-menu`（`.show`）、`sub-btns-toggle`、`table-link-param`、`action-btns`、`action-cell-dropdown`、`multiple-history-*`、`history-*Btn`、`down-115`、`a-primary`/`a-success`、`icon-star`、`score-stars`、`review-content`、`toggle-text`/`toggle-icon`。
新增 id：`otherSiteBox`、`settingsArea`、`siteCheckboxes`、`settingSiteBtn`、`javTrailersBtn`、`123AvBtn`、`jableBtn`、`avgleBtn`、`missAvBtn`、`supJavBtn`、`javDbBtn`、`javBusBtn`、`fanzaBtn`、`filterBtn`、`favoriteBtn`、`hasDownBtn`、`hasWatchBtn`、`enable-magnets-filter`、`magnets-span`、`magnetSearchBtn`、`magnetHubBox`、`search-subtitle-btn`、`xunLeiSubtitleBtn`、`xunlei-table-container`、`historyBtn`、`miniHistoryBtn`、`filterBox`、`dataType`、`searchCarNum`、`clearSearchbtn`、`allSelectBox`、`table-container`、`reviewsFold`、`reviewsContainer`、`reviewsFooter`、`reviewsLoading`、`retryFetchReviews`、`loadMoreReviews`、`reviewsEnd`、`edit-carNum`/`edit-names`/`edit-status`/`edit-url`/`edit-remark`。
关键外部选择器：`.movie-panel-info`、`.container .info`、`.navbar-end`、`.navbar-search`、`.navbar-link[href="/makers"]`、`#search-box`、`#search-bar-container`、`.avatar-box`、`.genre a`、`span.header`、`#sample-waterfall a.sample-box[href]`、`.tabs`、`#mag-submit-show`、`#preview-video`、`iframe[id^="layui-layer-iframe"]`、`.layui-layer-content iframe`、`.preview-video-container`、`#magnets-content`、`.title strong, .current-title`、`h3`、`#jhs-check-tag`、`#addBlacklistBtn span`、`#setting-btn`、`#top-right-box`。

## 附录 D：魔法数字与阈值

`CACHE_DURATION = 1e4`(10s)；`1023 / 1600`（导航搜索框断点）；`1500ms`（复制按钮复原）；`clientY + 80`（右键弹窗避让，出现两次）；`5` 秒（预览视频快进步长，回绕 `currentTime = 1`）；`answerCount >= 2`（跳过屏蔽确认）；`loopDetector(1, 1e4, false)`；`["60%","80%"]`（磁力弹窗）、`["60%","70%"]`（迅雷字幕）、`["70%","90%"]`（鉴定记录）、`["80%","80%"]`（字幕预览）、`["500px","650px"]`（编辑记录）；表格 `paginationSize: 50`、`[50, 100, 1e3, 99999]`、`width 40/120/170/80/100/150/200`、`responsive 0/1/4/5/6`；`reviewCount 默认 20`；`scrollHeight + 15`（textarea 自适应）。
