# JAV-JHS.user.js 精读笔记 — part2（L1801–L3600）

区间主题：CLog 日志控制台收尾 → 全局异常捕获 → 通用 tooltip → 插件框架（PluginManager/BasePlugin）→ 详情页/番号解析 → DMM 预告片抓取 → 预览视频播放器 → 快捷键管理 → JavTrailers/SubTitleCat/Fc2/磁力高亮/分类折叠/女优信息/热播/Top250/导航栏插件。

---

## 一、CLog 日志控制台（续，L1801–L1973）

### 折叠状态与本地存储（L1801–L1831）
- `L1801` `toggleCollapse()`（片段）：切换 `this.window`、`this.toggleBtn` 的 `collapsed` 类；折叠时写 `localStorage["jhs_clog_expand"]="no"`（L1802），展开时写 `"yes"` 并调用 `this.reRenderAllLogs()`（L1803–1804）。
- `L1807 checkInitialCollapseState()`：读 `jhs_clog_expand`；值存在且 `!=="no"` → **展开**（移除 `collapsed`，`setTimeout(...,0)` 后 `content.scrollTop = content.scrollHeight`，L1812–1814）；否则强制加 `collapsed`（L1816–1817）。默认状态 = 折叠。
- `L1820 checkInitialMaximizeState()`：`localStorage["jhs_clog_maximize"] === "maximized"` → 加 `maximized` 类 + `maximizeBtn.active`。
- `L1826 toggleMaximize()`：`classList.toggle("maximized")`，写 `jhs_clog_maximize = "maximized" | "minimized"`（L1829），非折叠时滚到底部（L1830）。

### `L1832 addLog(primaryContent, type = "base", ...optionalParams)`
核心日志写入管道：
1. `tryInitialize()` 延迟初始化（`initialized` 标志决定是否已渲染 DOM）。
2. 类型归一（L1835–1842）：若 `groupTypes[type]` 存在则 `logType=type`，否则 `logType="base"`，并把"伪类型"塞进 `extraParams` 首位（`[type, ...optionalParams]`）；再做二次兜底 `groupTypes[logType] ? logType : "base"`。
3. 内容序列化（L1846–1854）：逐个 part 判断
   - `Object.prototype.toString.call(content) === "[object Error]"` → `String(content)`；
   - `typeof content === "object" && content !== null` → 追加 `"<br/>" + JSON.stringify(content, null, 2)`，并把 `messageType` 标成 `"json"`；`JSON.stringify` 抛错则退回 `String(content)` 且 `messageType="msg"`；
   - 其它 → `String(content)`。
4. 拼接分隔符为**两个空格** `"  "`（L1855）。
5. URL 自动转链（L1856–1861）：正则
   `/(?:(?:https?|ftp):\/\/|www\.|(?:\/\/))[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|]/gi`
   - `//` 开头补 `http:`；`www.` 开头补 `http://`；输出 `<a href=... target="_blank">原文本</a>`。
6. 日志对象（L1862–1868）：`{message, messageType, type: logType, timestamp: new Date(), id: Date.now() + Math.random()}`。
7. 环形裁剪（L1870–1879）：超过 `maxEntries` 时取 `logs[0]`；仅当已初始化才 `querySelector('.console-logger-entry[data-id="..."]')` 并 `removeChild`，随后 `logs.shift()`（注意：**未初始化时 shift 不执行**，存在溢出残留）。
8. `initialized && this.renderLog(logEntry)`。

### 便捷方法（L1882–L1906）
`log / error / warn / debug (...message)`：拆 `[mainMessage, ...rest]`，全部包在 `setTimeout(..., 0)` 里调用 `addLog`，type 分别 `base/error/warn/debug`。只有 `error` 额外同步调用 `console.error(...message)`（L1890）。

### 渲染（L1907–L1941）
- `L1907 renderLog(logEntry)`：三重早退——`container.style.display === "none"`、`window` 含 `collapsed`、`filterMap[currentFilter]` 不含该 `type`；否则 `content.appendChild(_createLogElement(logEntry))`；若未折叠且 `!this.userScrolledUp` 则滚到底（L1913，`userScrolledUp` 由外部维护）。
- `L1915 reRenderAllLogs()`：`setTimeout(0)` 内清空 `content.innerHTML`，用 `DocumentFragment` 批量重建，过滤 `allowedTypes = filterMap[this.currentFilter] || []`，末尾 `scrollHeight`。
- `L1930 _createLogElement(logEntry)`：`div.console-logger-entry`，`dataset.type`、`dataset.id`；`config = groupTypes[type] || groupTypes.base`；内联 `borderLeft = "3px solid "+config.borderLeftColor`、`background = config.background`（L1936–1937）；时间格式 `timestamp.toTimeString().split(" ")[0]`（即 `HH:MM:SS`）；innerHTML 结构：
  `<span class="console-logger-timestamp">[time]</span><span class="console-logger-message" data-type="json|msg">…</span>`。
- `L1942 setFilter(type)`：同值早退；写 `jhs_clog_filter`；遍历 `.console-logger-filter` 按 `dataset.type` 切 `active`；重渲染。
- `L1951 clear()`：清数组 + `content.innerHTML=""`。
- `L1955 show()` / `L1964 hide()`：`display=""` / `"none"`，show 时重渲染（含惰性初始化分支）。
- `L1967 lowZIndex()` → `z-index: 12345678`；`L1970 highZIndex()` → `z-index: 999999999`。

> 依赖区间外定义：`groupTypes`（type→{borderLeftColor, background}）、`filterMap`（filter→type 数组）、`maxEntries`、`tryInitialize()`。

### 控制台全局引导与异常捕获（L1974–L2008）
- `L1976`：`isJavBus || isJavDb` 时优先复用父框架日志：`unsafeWindow.parent.clog && typeof ...log === "function"` → `window.clog = unsafeWindow.clog = unsafeWindow.parent.clog`；异常（跨域等）catch 打印"创建日志控制台出现异常"后 `new CLog`。
- `L1981` IIFE 注册两类全局监听：
  - `window "error"`（L1983）：`filename` 含 `javdb` 或 `javbus` 时**跳过**（不记录同源站点自身报错）；否则 `clog.error("[全局 Error 异常捕获] msg 来源: filename")`。
  - `window "unhandledrejection"`（L1987）：`reason?.message ?? ""`；
    - 含 `play()` → 静默 return；
    - 含 `The element has no supported sources` → `show.error("播放失败, 请检查是否已对节点分流?")` + `clog.error(同文案)` 后 return；
    - 含 `<span>1005</span>` 且含 `fc2ppvdb` → return（第三方站点报错白名单）；
    - 其余 `clog.error("[全局 Promise 异常捕获] ...", reason)` 且 `event.preventDefault()`（抑制浏览器控制台噪音）。
- `L2001` `document "mousedown"`：白名单选择器 `".console-logger-container, .layui-layer-shade, .loading-container"` 用 `target.closest()` 判断——命中则**抬升** z-index，否则**降低**，实现"点弹层时日志窗不遮挡"。

---

## 二、通用 Tooltip 系统（L2010–L2114）

- `L2011` 向 `document.head` 注入 `<style>`：
  - `.js-tooltip`：`position:fixed; padding:8px 12px; border-radius:6px; white-space:normal; max-width:600px; pointer-events:none; font-size:14px; line-height:1.5; z-index:9999999999; background:#F0FDF4; color:#166534; border:none; box-shadow:0 6px 20px rgba(0,0,0,0.3); display:none`。
  - `.js-tooltip.is-active`：`display:block !important`。
- `L2012 positionTooltip(target, content, preferredPosition)`：
  - 内部工厂（L2013–2021）创建 `div.js-tooltip` + 内层 `div` 承载 `innerHTML`，挂到 `body`；
  - 先 `display="block"` 量 `getBoundingClientRect()` 再复位 `none`（L2022–2024）以避免布局抖动；
  - 视口边缘安全距 **8px**（`fitsVertical/fitsHorizontal` 判定，L2027）；
  - 四方向翻转逻辑（L2028–2059）：`top` 放不下且下方可容纳 → 改 `bottom`；`bottom` 溢出且上方可容纳 → 改 `top`；`left`/`right` 同理水平翻转；
  - 主轴居中（L2060–2067）：垂直方向左右居中并按 8px clamp；水平方向上下居中同样 clamp；
  - 写入 `left/top` 并加 `is-active`，最后 `target.tooltipElement = el`（L2071，避免重复创建）。
- `L2073` 选择器：`[data-tip-top], [data-tip-bottom], [data-tip-left], [data-tip-right], [data-tip]`。
- `L2074` `mouseover`（事件委托）：读取 `data-tip-*` 决定文案与方向，默认 `top`；`setTimeout(..., 50)` 后校验 `target.matches(":hover") && !target.tooltipElement` 才真正创建（防抖 + 防重复）。
- `L2100` `mouseout`：清理 `hoverTimeout`；`!target.contains(event.relatedTarget)` 时移除 DOM 并置 `tooltipElement = null`。

---

## 三、插件框架（L2116–L2375）

### `L2116 class PluginManager`
- `constructor()`：`this.plugins = new Map()`。
- `L2120 register(pluginClass)`：非函数抛 `"插件必须是一个类"`；`new pluginClass`，注入 `instance.pluginManager = this`；`lowerName = instance.getName()`；重复注册抛 `` `插件"${name}"已注册` ``（此处字符串用了外层未定义的 `name`，实际变量名是 `lowerName` —— **原代码 bug，报错文本会变成 `插件"undefined"已注册`**）；`plugins.set(lowerName, instance)`。
- `L2128 getBean(name2)`：`plugins.get(name2)`。
- `L2131 async processCss()`：`Promise.allSettled(Array.from(plugins).map(...))`，逐个 `instance.initCss?.()`，返回字符串则 `utils.insertStyle(css)`；每条结果 `{name, status: "fulfilled"|"skipped"|"rejected"}`；过滤 `rejected`，非空则 `console.error("以下插件的 CSS 加载失败：", names)`。
- `L2157 async processPlugins()`：同样 `allSettled` + `instance.handle?.()`，失败打印 `` `插件 ${name2} 执行失败` ``。**CSS 与 handle 串行两阶段**（先全部 CSS，再全部 handle）。

### `L2179 class BasePlugin`
- 字段：`pluginManager = null`；`settingSvg / editSvg / deleteSvg / checkSvg / actressSvg / newSvg / refreshSvg / blacklistSvg / removeSvg / copySvg / titleSvg / carNumSvg / downSvg / handleSvg / siteSvg / videoSvg / screenSvg / recoveryVideoSvg`（L2182–2199，均为内联 SVG 字符串，带 `class="jhs-icon icon"`、`viewBox="0 0 1024 1024"`、`width/height="200"`，主色 `#333333`；`editSvg` 填充 `#FF9500`，`deleteSvg` 填充 `#F4382E`，`actressSvg` 用 `#FFE7D9/#FFCFB5/#FFD527`，`screenSvg` 用 `#4078FD/#FE9C23`）。这些图标被工具条按钮统一复用。
- `L2201 getName()`：必须覆写，否则抛 `` `${this.constructor.name} 未显示getName()` ``。
- `L2204 getBean(name2)`：转发 `pluginManager.getBean`。
- `L2207 async initCss()` → `""`；`L2210 async handle()` → 空。
- `L2211 getPageInfo()`：返回 `{carNum,url,actress,actors,publishTime}`。
  - JavDb：`carNum = $('a[title="複製番號"], a[title="复制番号"]').attr("data-clipboard-text")`；`url` 去 `?`、`#`；`actress = .actor-female` 文本拼接；`actors = .value a:not(.actor-female)`；`publishTime = $('strong:contains("日期:")').parent(".panel-block").find(".value")`。
  - JavBus：`url` 去 `?`；`carNum` 取路径最后一段并 `.replace(/_\d{4}-\d{2}-\d{2}$/, "")`；`actress = span[onmouseover*="star_"] a`；`publishTime = $('span.header:contains("發行日期:")').parent("p").text().replace("發行日期:","")`。
- `L2235 getActressId()`：`currentHref.match(/\/actors\/([^/?]+)/)` → `match[1]` 或 `null`。
- `L2239 getActressPageInfo()`：URL 不含 `/actors/` 也不含 `/star/` 时抛 `"接口调用错误, 非演员详情页"`；名字来源 `isJavDb ? ".actor-section-name" : ".avatar-box .photo-info .pb10"`（逗号分隔）+ `.section-meta:not(:contains('影片'))`（逗号分隔）；`role = ".section-meta:contains('男優')" 存在 ? "actor" : "actress"`；`movieType` 默认 `"censored"`，名字含 `"無碼"` 或 URL 含 `"uncensored"` → `"uncensored"`。
  - JavDb：`starId = pathname` 最后一个非空段；`searchParams` 删除 `sort_type` 与 `page` 后 `blacklistUrl = urlObj.toString()`。
  - JavBus：按 `"/star/"` split，`parts.length < 2` 抛 `"提取演员url失败"`；`starId = parts[1].split("/")[0]`；`blacklistUrl = host + "/star/" + starId`。
  - 返回 `{starId, name: nameList[0], allName, role, movieType, blacklistUrl}`。
- `L2277 getSelector(type)`：key 缺省按站点推断，非法抛 `"类型错误: 无法确定选择器类型 (JavDb 或 JavBus)"`。表：
  | 站点 | boxSelector | itemSelector | coverImgSelector | requestDomItemSelector | nextPageSelector |
  |---|---|---|---|---|---|
  | javdb | `.movie-list` | `.movie-list .item` | `.cover img` | `.movie-list .item` | `.pagination-next` |
  | javbus | `.masonry` | `.masonry .item:not(:has(.avatar-box))` | `.masonry .movie-box .photo-frame img` | `#waterfall .item` | `#next` |
- `L2297 parseMovieId(href)`：`href.split("/").pop().split(/[?#]/)[0]`。
- `L2300 getBoxCarInfo($box2)`：返回 `{movieId, carNum, url, aHref, title, publishTime}`。
  - `url` 取自框内首个 `a` 的 href，非 `http` 时补 `window.location.origin`（L2304）。
  - **分支 A：存在 `.score`**（JavDb 卡片）→ `carNum = .video-title strong`；`publishTime = .meta`；`title = a[title] || .video-title 文本去掉 carNum`；再经 `_formatWesternCar`。
  - **分支 B：无 `.score`**（JavBus 卡片）→ `title = img[title] || img[data-title] || a.movie-box[title]`；收集所有 `<date>` 文本，`isDate = /^\d{4}-\d{1,2}-\d{1,2}$/`；`publishTime` = 第一个**日期**，`carNum` = 第一个**非日期**（L2314–2316）。
  - `carNum` 为空抛 `new JhsError("提取番号信息失败: carNum 为空", $box2.get(0))`（L2319，错误对象携带 DOM 供高亮定位）；`title` 兜底 `""`。
- `L2330 _formatWesternCar(carNum2, rawDate)`：仅当 `carNum` 纯字母/空格（`/^[a-zA-Z\s]+$/`）且 `rawDate` 匹配 `/\d{2}(\d{2})-(\d{2})-(\d{2})/` 时，返回 `` `${去空格 carNum}.YY.MM.DD` ``；否则原样返回。
- `L2339 getBoxCarInfoList($boxList = null)`：缺省用 `getSelector().itemSelector`；空集合 `clog.error("获取当前列表页所有item的番号信息失败!")` 返回 `[]`；逐项 try/catch，失败 `clog.error("[getBoxCarInfoList] 提取单个 boxCar 信息失败:", error.message, "元素索引:", index)`。
- `L2357 checkDuplicateCarNumbers(currentList, newList)`：**仅 JavDb 生效**（`!isJavDb` 直接 false）；任一列表空 → false；用 `Set` 存 current 的 `carNum`；遍历 new，命中则 `consecutiveDuplicates++`，**连续 2 个**重复即 `clog.warn("警告: 检测到连续番号信息重复, 该类别可能已被限制页码。")` 并返回 true；未命中清零。

### `L2377 class DetailPagePlugin extends BasePlugin`
`getName()="DetailPagePlugin"`；`handle()`：`window.isDetailPage` 为真时遍历 `.video-meta-panel a`，href 以 `http://`/`https://`/`/` 开头则加 `target="_blank"`（外链新窗口）。

---

## 四、DMM 预告片抓取（L2392–L2569）

### `L2392 selectDefaultQuality(dmmVideoQualityList, intendedDefault)`
空列表返回 `null`；若含目标画质直接返回；否则按 `qualityOptions.map(o=>o.quality).reverse()` **逆序**取第一个可用（即优先级最高的兜底）；全不匹配返回列表首项。同文件常量 `L2399 CACHE_KEY = "jhs_dmm_video"`。

### `L2401 class DmmVideoFetcher`
- `constructor(carNum2, showErrorMessages = true)`。
- `L2406 _checkCache()` / `L2414 _updateCache(videoMap)`：`localStorage["jhs_dmm_video"]` 为 `{carNum: videoMap}` 字典；命中打 `clog.debug("缓存中存在预览视频信息", ...)`；写入打 `"成功解析出预览视频并已缓存:"`。
- `L2420 async _searchContentIds()`：依次尝试 3 组关键词（L2421–2430）
  1. `carNum.replace("-", "00")` —— 名称 `"00-替换关键词"`；
  2. 原番号 —— `"原始番号关键词"`；
  3. `carNum.replace(/-/g, "")` —— `"无连字符关键词"`。
  - 接口：`https://api.dmm.com/affiliate/v3/ItemList?` + `URLSearchParams`：
    `api_id=UrwskPfkqQ0DuVry2gYL`、`affiliate_id=10278-996`、`output=json`、`site=FANZA`、`sort=match`、`keyword=<kw>`。
  - `gmHttp.get(apiUrl2)` 失败 → `clog.error("API 请求失败，跳过 ...")` + `continue`；无 `result.result_count` → debug 后换词。
  - 匹配（L2452–2464）：每条 item 取 `content_id`、`maker_product`；命中条件为 `contentId` 含「去连字符小写番号」 **或** `makerProduct.toLowerCase() === carNumLower` **或** `contentId` 含 `carNumNoHyphen` 小写；**最多收 2 条**（`newItems.length >= 2 && break`）。
  - 命中后改按钮 `#fanzaBtn`：多条 → href 指向 `https://www.dmm.co.jp/search/=/searchstr=<kw>`，追加 `<span class="site-tag" style="top:-15px">多结果</span>`，`type="multiple"`；单条 → href 用 `item.URL`，`type="single"`；两者背景色 `#7bc73b`。写缓存键 `jhs_other_site_dmm`：`{[carNum]: {type, url}}`。
  - 全失败（L2489–2494）：`clog.warn("所有关键词尝试均未找到匹配的Content ID, 解析Dmm视频失败")`；按钮改搜索页 href、`title="未查询到, 点击前往搜索页"`、背景 `#de3333`；返回 `null`。
- `L2496 async _extractTrailerLinks({contentId, serviceCode, floorCode})`：
  - 页面 URL 模板：`https://www.dmm.co.jp/service/digitalapi/-/html5_player/=/cid=${contentId}/mtype=AhRVShI_/service=${serviceCode}/floor=${floorCode}/mode=/`；
  - 请求头：`{"accept-language":"ja-JP,ja;q=0.9", Cookie:"age_check_done=1"}`（绕过年龄墙）；
  - 非字符串响应抛 `"解析播放页内容失败, 非文本内容"`；含 `"このサービスはお住まいの地域からは"` 抛 `"节点不可用，请将DMM域名分流到日本ip"`；
  - 正则 `/const\s+args\s+=\s+(.*);/` 抓 `args`，`JSON.parse(match[1])` 取 `bitrates`，失败抛 `` `解析播放器脚本 JSON 失败: ${e.message}` ``；
  - 画质识别：`qualityKeys = qualityOptions.map(o=>o.quality).join("|")`，`new RegExp("(" + qualityKeys + ")\\.mp4$")`；仅接受 `src` 为字符串且 `endsWith(".mp4")`；每个画质只保留首个 URL（`!finalQualityMap[qualityKey]`）；
  - 空结果抛 `"未找到匹配要求的预览画质视频"`；返回 `{quality: url}`。
- `L2531 async fetchVideo()`：带缓存短路；解析前置排除（L2537–2538）——小写番号 `startsWith("heyzo")`、匹配 `/^(n\d+|\d+(-\d+)*)$/` 或 `/^n\d+$/` 抛 `"无码番号类型, 取消dmm解析"`；含 `"VR-"` 抛 `"VR类型, 取消dmm解析"`；搜索异常统一按钮回落。
  - 多 contentId 并发用 **`Promise.any`**（L2550，谁先成功用谁），成功后写缓存；
  - `AggregateError` 处理（L2553–2559）：`error.errors || [error]`，任一 message 含 `"节点不可用"` → `show.error("节点不可用，请将DMM域名分流到日本ip")`（受 `showErrorMessages` 开关控制），否则取首个错误 `show.error("解析失败: ..."）`。
- `L2569 const getDmmVideo = async (carNum2, showErrorMessages = true) => new DmmVideoFetcher(...).fetchVideo();`

---

## 五、`L2571 class PreviewVideoPlugin`

### `L2575 async initCss()`
`.video-control-btn`（`min-width:120px; padding:7px 12px; font-size:12px; background:rgba(0,0,0,0.7); color:white; border:none; border-radius:4px`）、`.video-control-btn.active`（`background:#1890ff; font-weight:bold; border:2px solid #096dd9`）、`#preview-video-box.fancybox__content{width:85% !important}`、`.fancybox__container{z-index:99999999 !important}`。

### `L2578 async handle()`
仅 `isDetailPage`。给 `#preview-video-box video` 赋 `id="preview-video"`；从设置读 `filterHotKey / favoriteHotKey / speedVideoHotKey` 存为实例字段（用于按钮文案）；清除 `width/height` 属性与内联样式；`.preview-video-container` 绑 click → `utils.loopDetector(检测 .fancybox__content #preview-video 出现, () => handleVideo())`；把 `data-url` 迁到 `back-data-url` 并从元素移除（L2596–2600）。设置 `enableLoadPreviewVideo` 等于 `YES` 且 URL 不含 `autoPlay=1` 时 `initDmm()`。URL 含 `gallery-1`/`gallery-2` 时同样 loopDetector 触发 handleVideo；含 `autoPlay=1` 且存在预览容器则 `$preview[0].click()` 自动开播。

### `L2608 async initDmm()`
- `getDmmVideo(carNum, false)`（静默）；无结果 → 把 `back-data-url` 还原为 `data-url`（惰性回退）。
- 读 `videoQuality` 设置，`selectDefaultQuality(Object.keys(map), setting)` 得画质，取 url；日志 `"解析其它画质预览视频"` / `"切换其它画质预览视频: "`。
- 有视频元素时：若当前**可见**则记忆 `currentTime` → 换 `src` → 恢复进度并 `play()`。
- 无视频元素（JavDB 场景，L2630–2639）：取 `.column-video-cover img` 的 src，在 `.preview-images` 前置 `<a class="preview-video-container" data-fancybox="gallery" href="#preview-video-box"><span>預告片</span><img class="video-cover" style="width:150px;height:auto"></a>`；补一个隐藏的 `<video id="preview-video" playsinline controls muted preload="auto" loop style="display:none">`；再绑 click。
- 全流程 try/catch → `clog.error("预加载dmm失败:", error)`。

### `L2645 async handleVideo()`
设置 `enableLoadPreviewVideo === NO` 直接返回；无 `#preview-video` 返回；已存在 `#video-bottom-toolbar` 返回（幂等）。父容器 `position:relative`。静音状态持久化：`localStorage["jhs_videoMuted"]`（`"yes"/"no"`），并监听 `volumechange` 回写。`videoEl.play()` 后取 `getDmmVideo(carNum)`。
- 工具条：`#video-bottom-toolbar`（`display:flex; gap:5px; align-items:center; flex-wrap:wrap; margin:20px 0`）。
- 画质组：按 `qualityOptions` 顺序生成 `<button class="video-control-btn" id="${option.id}" data-quality data-video-src>`，内联 `min-width:40px; border:1px solid #ccc`，激活态 `background-color:#007bff; color:white`，非激活 `#fff`/`black`；按钮文字 `option.text`。
- 功能组（`margin-left:auto`）：`#video-filterBtn`（`.menu-btn`，`min-width:120px`，`background:#de3333`，文案"屏蔽 (热键)"）、`#video-favoriteBtn`（`#25b1dc`，"收藏"）、`#speed-btn`（`#76b45d`，"快进"）。
- 交互：
  - 画质按钮（委托，L2703）：非 active 时记忆 `currentTime` → 换 src → `load()` → 恢复进度 → `await play()` → 重置同组样式并高亮自己；catch `console.error("切换画质失败:", error)`。
  - `#speed-btn` click → `getBean("DetailPageButtonPlugin").speedVideo()`；**右键** `utils.rightClick(document.body, "#speed-btn", ...)` → `filterOne(event)`。
  - `#video-filterBtn` → `filterOne(event)`；`#video-favoriteBtn` → `favoriteOne(event)`。

---

## 六、`L2738 class _HotkeyManager`（导出别名 `HotkeyManager`，L2794）

- 私有构造：`new.target === _HotkeyManager` 抛 `"HotkeyManager cannot be instantiated."`。
- 静态字段：`isMac = 0 === navigator.platform.indexOf("Mac")`（L2776）、`registerHotKeyMap = new Map`（L2778）。
- `L2742 static registerHotkey(hotkeyString, callback, keyupCallback = null)`：数组入参逐个校验并注册，返回 **id 数组**；单值返回单 id；格式非法抛 `"快捷键格式错误"`。
- `L2755 static recordHotkey(...)`：`id = Math.random().toString(36).substr(2)`，存 `{hotkeyString, callback, keyupCallback}`。
- `L2764 static unregisterHotkey(id)`：存在才 `delete`。
- `L2767 static isHotkeyFormat(hotkeyString)`：小写按 `+` 拆分去空格，每个片段须是 `ctrl|shift|alt` 或**单字符**。
- `L2770 static judgeHotkey(hotkeyString, event)`：分别检查 `(isMac?metaKey:ctrlKey)===ctrl`、`shiftKey`、`altKey`，且 `event.key.toLowerCase()` 等于非修饰键片段。
- `L2780 handleKeydown` / `L2787 handleKeyup`：遍历 Map 全量匹配（无索引优化）；keyup 仅在注册了 `keyupCallback` 时触发。
- `L2796/L2800` `document` 上注册 `keydown`/`keyup` 两个监听器转发。

---

## 七、站点专用插件

### `L2804 class JavTrailersPlugin`
`hasBand=false`。`handle()`：URL 必须含 `handle=1`；`h1:contains('Page not found')` 时从 `video/` 段取关键词、`"00"`→`"-"`、跳 `/search/<encodeURIComponent(keyword)>`；否则在 `.videos-list .video-link` 中按 `.vid-title` 文本包含 `search/` 后关键词匹配，命中即跳转。之后 `handlePlayJavTrailers()`，`#videoPlayerContainer` click 重入；`window "message"` 监听 → `#vjs_video_3_html5_api` 前进 5 秒。URL 参数 `filterHotKey/favoriteHotKey/speedVideoHotKey` 注册快捷键：前两者向 `window.parent.postMessage(hotkey,"*")`，后者直接 +5s。
`handlePlayJavTrailers()`（L2845）：`hasBand` 去重；`loopDetector` 等 `#vjs_video_3_html5_api`，`setTimeout(100)` 后置 `hasBand=true`、`play()`、`currentTime=5`；`timeupdate` 中 `14 ≤ t < 16` 时再 +2 秒（**跳过片头广告段**）；样式改全屏 `position:fixed; width:100vw; height:100vh; objectFit:cover; zIndex:999999999`，`.vjs-control-bar` `fixed; bottom:20px; zIndex:999999999`；另用 loopDetector 把 `#vjs_video_3 canvas` 铺满（`zIndex:999999998`）。

### `L2886 class SubTitleCatPlugin`
`handle()`：隐藏 `.t-banner-inner`、`#navbar`；`?search=` 小写关键词；遍历 `.sub-table tr td a`，文本包含关键词计数，否则 `parent().parent().hide()`；计数为 0 → `show.error("该番号无字幕!")`；把 `.sec-title` HTML 开头的数字替换为实际条数（`/^\d+/` → visibleCount）。

### `L2904 class Fc2Plugin`
- `initCss()`（L2908）：弹层皮肤 `.movie-detail-layer .layui-layer-title`（18px/#333/#f8f8f8）；`.movie-detail-container`（margin 40px，白底）；`.movie-poster-container`（flex 0 0 60%，padding 15px）；`.right-box`；`.movie-trailer`（min-height 400px，黑底，radius 4px）；`.movie-title`（24px）；`.movie-meta` / `.movie-meta span`；`.actor-list`（flex wrap gap 8px）；`.actor-tag`（padding 4px 12px，#f0f0f0，radius 15px）等。
- `handle()` 空实现（入口由列表页按钮调用 `openFc2Dialog`）。
- `L2912 openFc2Dialog(movieId, carNum2, href)`：`tempCarNum = carNum2.replace("FC2-","")`；href 含 `123av` → 委派 `Fc2By123AvPlugin.open123AvFc2Dialog`。否则 `layer.open({type:1, title:carNum2, area: utils.getResponsiveArea(["70%","90%"]), skin:"movie-detail-layer", scrollbar:false, success, end})`。
  - 内容骨架 class：`.movie-detail-container`、`.movie-info-container`（含 `.search-loading` "加载中..."）、`.movie-panel-info.fc2-movie-panel-info`（"第三方资源: "）。
  - 操作按钮 id 与配色：`#filterBtn` `#de3333`（🚫 屏蔽）、`#favoriteBtn` `#25b1dc`（⭐ 收藏）、`#hasDownBtn` `#7bc73b`（📥 已下载）、`#hasWatchBtn` `#d7a80c`（🔍 已观看）、`#search-subtitle-btn`（渐变 `#8d5656 → rgb(196,159,91)`，字幕 SubTitleCat）、`#xunLeiSubtitleBtn`（渐变 `#375f7c → #2196F3`）、`#magnetSearchBtn`（渐变 `rgb(245,140,1) → rgb(84,161,29)`，宽 120px）。均带 `.menu-btn`，右侧三个额外 `.fr-btn`（float right）。
  - 四个状态按钮逻辑一致：读 `#data-actress`、`#data-releaseDate` → `storageManager.saveCar({carNum, url, names, actionType: Status_FAVORITE|Status_FILTER|Status_HAS_DOWN|Status_HAS_WATCH, publishTime})` → `window.refresh()` → `layer.closeAll()`；屏蔽额外 `utils.q` 二次确认，且 URL 含 `collection_codes?movieId` 时 `utils.closePage()`。
  - 字幕：`utils.openPage("https://subtitlecat.com/index.php?search=" + carNum2, carNum2, false, event)`；迅雷走 `DetailPageButtonPlugin.searchXunLeiSubtitle(carNum2)`。
  - 磁力：`MagnetHubPlugin.createMagnetHub(carNum2)` 结果塞进第二个 `layer.open`（title "磁力搜索"，`#magnetHubBox`，area `["60%","80%"]`，`scrollbar:false`）。
  - 末尾并行：`OtherSitePlugin.loadOtherSite(tempCarNum, carNum2)`、`utils.setupEscClose(index)`；`end()` 关闭 collection_codes 页面。
- `L3001 loadData(movieId, carNum2)`：`handleMovieDetail` + `handleLongImg(tempCarNum)` + `handleMagnets(movieId)` + `ReviewPlugin.showReview(movieId, $("#reviews-content"))` + `RelatedPlugin.showRelated($("#related-content"), movieId)`。
- `L3009 handleMovieDetail(movieId)`：`javDbApi.getMovieDetail(movieId)` → 演员 `span.actor-tag > a[href="/actors/{id}"]`，`actor.gender === 0` 归为女优并写入 `#data-actress`；无演员渲染 `<span class="no-data">暂无演员信息</span>`；剧照 `a[data-fancybox="movie-gallery"][data-caption="剧照 N"] > img.movie-image-thumb`，空则 `.no-data` "暂无剧照"；信息区类 `.movie-title > .current-title`、`.movie-meta`（番号/年份/评分/时长 `${duration} m`）、站点链接 `https://fc2ppvdb.com/articles/<id>` 与 `https://adult.contents.fc2.com/article/<id>/`、`.movie-actors .actor-list`、`.movie-gallery .image-list`、隐藏 `#data-releaseDate`；结束后 `TranslatePlugin.translate(res.carNum, false)`。失败渲染 `.movie-error` "加载失败: ..."。
- `L3031 handleLongImg(carNum2)`：`loopDetector` 等 `.movie-gallery .image-list`，前置"正在加载缩略图"占位块（`.tile-item.screen-container`，max 150px），调 `ScreenShotPlugin.getScreenshot(carNum2)`，有值则 `addImg("缩略图", imgUrl)`。
- `L3038 handleMagnets(movieId)`：`javDbApi.getMagnets(movieId)` → 逐条 `.item.columns.is-desktop`（偶数行加 `odd`）、`.magnet-name.column.is-four-fifths`、`a[title="右鍵點擊並選擇「複製鏈接地址」"]`、`.name`、`.meta`（`(size/1024).toFixed(2)` GB + 文件数）、`.tags`（高清 `tag is-primary is-small is-light` / 字幕 `tag is-warning is-small is-light`）、`.buttons.column` 复制按钮 `data-clipboard-text`、`.date .time`；空则 `.no-data` "暂无磁力信息"。随后给每个磁力复制按钮追加 `button.is-info.is-small`「115离线下载」，点击 `WangPan115TaskPlugin.handleAddTask(magnet)`，全程 `loading()` 遮罩，异常 `show.error("发生错误:"+e)`。
- `L3067 async openFc2Page(movieId, carNum2, url)`：先 `OtherSitePlugin.getJavDbUrl()` 再 `window.open(url)`。

### `L3074 class HighlightMagnetPlugin`
`doFilterMagnet()` = `handleDb()` + `handleBus()`。高质量关键词常量 `["4k","-c","-u","-uc"]`。
- `handleDb()`：`#magnets-content .name`；给 `parent().parent().parent()` 加 `magnet-row`；含 `4k` 的文本 `color:#f40`；命中关键词加 `high-quality`；存在高质量行则隐藏 `.magnet-row:not(.high-quality)`，否则给 `#enable-magnets-filter` 加 `.do-hide`（隐藏开关按钮）。
- `handleBus()`：`isJavBus && isDetailPage`，`loopDetector` 等 `#magnet-table td a`；遍历 `#magnet-table tr`，取 `td:first-child` 内 `a:first-child` 与 `a:nth-child(2)`；首链含 `4k` 着色 `#f40`；命中关键词或第二个链文本含 `"字幕"` → 行加 `high-quality`；有高质量则隐藏其余行，否则 `.do-hide`。
- `showAll()`：JavDb 显示 `#magnets-content .item`；JavBus 显示 `#magnet-table tr`。

### `L3125 class FoldCategoryPlugin`
- `initCss()`（L3129，依赖设置项）：`#tags a.tag, .tags a.tag{position:relative}`；`.highlight-btn`（绝对定位 `top:-10px; right:-10px`，`#4CAF50`，圆形 24×24，字号 14，`line-height:24px`，`box-shadow:0 2px 4px rgba(0,0,0,0.2)`，默认 `display:none`，`z-index:999`）；`.highlighted .highlight-btn{background:#FF5722}`；`.highlighted{border: ${highlightedTagNumber||1}px solid ${highlightedTagColor||"#ce2222"}}`。
- `handle()`：`window.isListPage && !currentHref.includes("search_advanced")` 时：`highlightTag()`；`utils.loopDetector(()=>$("#waitCheckBtn").length, ()=>createFoldBtn(), 1, 1e4, true)`（**超时 10000ms**，第 5 参 true）；把 `.tag-category .tag-expand` 中处于 `collapse` 的父级点击展开。
- `highlightTag()`：`storageManager.getHighlightedTags()` 后对 `#tags a.tag:contains(text)` 与 `.tags a.tag:contains(text)` 加 `highlighted`；hover 时 append `<button class="highlight-btn" title="高亮显示">★</button>` 并 `fadeIn(0)`，移出 `fadeOut(0)` 后移除；委托 click 于 `.highlight-btn`：阻止冒泡/默认，克隆标签去按钮，`text().trim().replace(/\s*\(\d+\)$/, "")` 得纯净标签名，在数组中增删后 `setHighlightedTags` 持久化。
- `createFoldBtn()`：读 `foldCategoryHotKey`；从 `#tags dl div.tag.is-info` 收集文本（去换行与空格）拼成 `checkTagStr`，为空则退出；向 `.tabs` 追加含 `#jhs-check-tag`（"已选分类"）与 `#foldCategoryBtn`（`.menu-btn.main-tab-btn`，`background:#d23e60 !important`）的容器；若存在 `h2.section-title` 则改为追加到该标题下，并把折叠目标改为 `section > div > div.box`（L3185–3189）；折叠状态键 `localStorage["jhs_foldCategory"] === YES`（值 `"yes"/"no"`）；文案/图标映射：展开态 `["展开","icon-angle-double-down"]`，折叠态 `["折叠","icon-angle-double-up"]`；URL 含 `noFold=1` 时不做隐藏；点击切换状态、写存储、更新文案图标与显隐。

### `L3205 class ActressInfoPlugin`
`apiUrl = "https://ja.wikipedia.org/wiki/"`（L3208）。`handle()` 读 `enableLoadActressInfo`，**默认 `"yes"`**。`initCss()`：`.info-tag`（`background:#ecf5ff; display:inline-block; height:32px; padding:0 10px; line-height:30px; font-size:12px; color:#409eff; border:1px solid #d9ecff; border-radius:4px; white-space:nowrap`）。
- `handleDetailPage()`：已有 `.actress-info` 直接返回；名字取 `.actor-female`，空则取 `span[onmouseover*="star_"] a`；缓存键 `jhs_actress_info`（`{name: info}`）；逐名查缓存/`searchInfo`，命中即回填缓存；渲染 `.panel-block.actress-info`（`<span style="user-select:all">名字</span>` + 链接内三个 `.info-tag`：`生日 年龄` / `身高 体重` / `三围 罩杯`），失败渲染"暂无此演员信息"并链接维基；插入位置：JavDb `$('strong:contains("演員")').parent().after(html)`，JavBus `$('span[onmouseover*="star_"]:first').parent().after(html)`；最后写回 localStorage。
- `handleStarPage()`：名字来自 `.actor-section-name` 与 `.section-meta:not(:contains('影片'))`；**命中第一个可用结果即 break**，并把该结果写回所有别名；无结果渲染"无此相关演员信息"；有结果渲染三行（出生日期/年龄/身高、体重/三围/罩杯，宽度 300/200/200px），插入 `.actor-section-name` 的 parent。
- `searchInfo(name)`：特例 `"三上悠亞" → "三上悠亜"`；`gmHttp.get(url)` + `DOMParser` + jQuery 包装；字段选择器：生日 `a[title="誕生日"]` 上两级找 `td`；年龄 `th:contains('現年齢')` 的 `td` + `"岁"`；身高 `tr:has(a[title="身長"]) td` 取空格前 + `"cm"`；体重 `tr:has(a[title="体重"]) td` 按 `"/"` 取第 2 段，`"― kg"` 归一为空；三围 `a[title="スリーサイズ"]` 最近 `tr` 的 `td` 去 `"cm"`；罩杯 `th:contains("ブラサイズ")` 的下一 `td` 首个子节点文本。返回 `{birthday, age, height, weight, threeSizeText, braSize, url}`。

### `L3296 class HitShowPlugin`
字段 `$contentBox = $(".section .container")`。
- `hookPage()`：`h2.section-title` 首个子节点替换为 `"热播"`，`marginBottom:0`；移除 `.empty-message`、`.section .container .box`、`#sort-toggle-btn`；追加 `.tool-box`（margin-top 10px）与 `.movie-list.h.cols-4.vcols-8`。
- `handlePlayback()`：URL 含 `handlePlayback=1`；`period` 参数；`toolBar(period)` → `hookPage()` → 清空 `.movie-list` → `javDbApi.playback(period)` → `javDbApi.markDataListHtml(movies)`；`loading()` 遮罩 + `finally` 关闭。
- `toolBar(period)`：`.button-group` 内 `#conditionBox`，三个 `a.button.is-small`（padding `18px 18px !important`）日榜/周榜/月榜，链接 `handlePlayback=1&period=daily|weekly|monthly`，当前项加 `is-info`。
- `getStarRating(score)`：`Math.floor(score)` 个 `<i class="icon-star">`，余下补到 **5** 个 `<i class="icon-star gray">`。
- `loadScore(movies)`：空数组返回；异步串行遍历：`#score_<movieId>` 不存在则 `return`（提前终止整轮），元素隐藏则 `continue`；读缓存 `jhs_score_info`，命中直接 `appendScoreHtml`；**页面无焦点时每 500ms 轮询等待 `document.hasFocus()`**（L3356，节流防后台请求）；`javDbApi.getMovieDetail(movieId)` 取 `score`/`watchedCount`，渲染 `.score-stars` + `${score}分，由${watchedCount}人評價`；写回缓存；每轮 `await 500ms`。
- `appendScoreHtml(movieId, html)`：仅当目标为空内容时 `slideUp(0)` → 写入 → `slideDown(500)`。

### `L3376 class TOP250Plugin`
字段 `has_cnsub=""`、`$contentBox=$(".section .container")`、`movies=[]`。
- `hookPage()`：标题替换 `"Top250"`，同样清理 `.empty-message`/`.box`/`#sort-toggle-btn`，追加 `.tool-box` 与 `.movie-list.h.cols-4.vcols-8`，再 `renderPagination()`。
- `renderPagination()`：`page` 参数默认 1；**固定 5 页**，`isNextDisabled = page >= 5`；生成 `.pagination`（`a.pagination-previous`/`a.pagination-next` 带 `do-hide` 控制、`ul.pagination-list` 内 `a.pagination-link`，当前页 `is-current`）；点击委托：`pushState({}, "", "?"+params)` 后 `window.location.reload()`。
- `handleTop()`：URL 含 `handleTop=1`；`handleType` 默认 `"all"`、`type_value` 默认 `""`、`has_cnsub`、`page` 默认 1；`toolBar` → `hookPage` → 清空列表 → `javDbApi.top250(type, type_value, page, 50)`（**每页 50 条**）；`success === 1` 时取 `res.data.movies`，空则 `show.error("无数据")`；中字过滤谓词：`has_cnsub === "1" ? item.has_cnsub : has_cnsub !== "0" || !item.has_cnsub`（即 `"1"` 要中字、`"0"` 要无中字、空串全要）；失败分支 `clog.error(res)` + `$movieBox.html(<h3>message</h3>)` + `show.error(message)`，若 `action === "JWTVerificationError"` 则删 `jhs_appAuthorization` 并调 `checkLogin`。
- `toolBar(type, type_value, currentPage)`：第 5 页移除 `.pagination-next`；移除省略号与页码 >5 的项；年份从 `new Date().getFullYear()` 倒序至 **2008**（含），带 `is-info` 高亮；类型按钮 `all` / `video_type`=`0` 有码、`1` 无码、`2` 欧美、`3` Fc2；中字按钮 `data-cnsub-value="1|0|"`（含中字磁鏈/无字幕/重置，`margin-left:50px`）；点击中字按钮：更新 `has_cnsub`、切换 `is-info`，并把所有 `.toolbar a.button`（非中字）的 `href` 用 URL 对象重设 `has_cnsub`，最后本地重渲染 `this.movies`。
- `checkLogin(event, urlParams)`：无 `jhs_appAuthorization` → `show.error("该类别依赖移动端接口，请先完成登录")` + `openLoginDialog()`；`t` 参数 `/^y\d+$/` → `type="year"`、`type_value=数字`；其它非空 → `video_type`；拼 `/search_advanced?handleTop=1&handleType=...&type_value=...`；Ctrl/Cmd 点击用 `GM_openInTab(url,{insert:0})`，否则直接 location。
- `openLoginDialog()`：`layer.open({type:1, title:"JavDB", closeBtn:1, area:["360px","auto"], shadeClose:false})`，输入 `#username`（占位"用户名 | 邮箱"）、`#password`、`#loginBtn`（`#4a8bfc`，hover `#3a7be0`，聚焦边框 `#4a8bfc`）；校验空值 `show.error("请输入用户名和密码")`；`javDbApi.login` → `success===0` 报错、`!==1` 抛错、成功则 token 写 `jhs_appAuthorization`、`show.ok("登录成功")`、关层、跳 `/search_advanced?handleTop=1&period=daily`。

### `L3544 class NavBarPlugin`
- `initCss()`：`.highlight-red{color:red !important; font-weight:bold}`（注释掉的 `background-color: yellow`）。
- `handle()`：`margeNav()` + `hookSearch()` + `hookOldSearch()` + `toggleOtherNavItem()`，并绑定 `$(window).resize(this.toggleOtherNavItem)`；URL 含 `/search` 时回填 `#search-keyword`（参数 `q`）与 `#jhs-search-type`（参数 `f`），有 `q` 则 `highlightKeyword(q)`。
- `highlightKeyword(keyword)`：trim 后小写，遍历 `.video-title strong, .actor-box strong`，文本含关键词加 `highlight-red`。
- `hookSearch()`：在 `#navbar-menu-hero` 后插入 `#search-box.navbar-menu`，内含 `#jhs-search-type`（选项 `all 影片 / actor 演員 / series 系列 / maker 片商 / director 導演 / code 番號 / list 清單`，`#333` 底 `#eee` 字）、`#search-keyword`（占位"輸入影片番號，演員名等關鍵字進行檢索"）、进阶检索 `a[href="/search_advanced?noFold=1"][title="進階檢索"]`、`#search-img-btn`（识图）、`#search-btn`（檢索）；`keypress` 回车触发 `#search-btn` click（`setTimeout 0`）；检索跳转：当前已在 `/search` 则 `location.href = "/search?q="+keyword+"&f="+type`，否则 `window.open(同 URL)`；`#search-img-btn` → `ImageRecognitionPlugin.open()`。
- `hookOldSearch()`：克隆替换 `.search-image`（剥离 jQuery 旧事件），`#button-search-image` 设 `data-tooltip="以图识图"`，再绑 click → `ImageRecognitionPlugin.open()`。
- `margeNav()`：删除 `a[href*="/feedbacks/new"]` 与 `a[href*="theporndude.com"]`；在 `a.navbar-link[href="/makers"]` 的父级后插入 `其它` 下拉（`navbar-item has-dropdown is-hoverable` / `navbar-dropdown is-boxed`），含"反饋"（`/feedbacks/new`）与"ThePornDude"（`https://theporndude.com/zh`）。
- `toggleOtherNavItem()`：视口宽 `1023 < w < 1600` → 隐藏 `#search-box`、显示 `#search-bar-container`；`w > 1600` → 相反。**1023/1600 两个断点无等号边界**（宽恰好 1600 时走第二分支，恰好 1023 时两者都不命中）。

---

## 八、区间右边界（L3600 落在 `NavBarPlugin` 内）

L3600–L3614 属 `NavBarPlugin.margeNav()` / `toggleOtherNavItem()`（见上节）。紧随其后的 `L3617 class AsyncQueue`（`constructor` 中 `this.queue = Promise.resolve()`；`addTask(fun)` 以 `queue.then(() => fun()).catch(...)` 串行化，失败 `clog.error("执行异步队列任务失败:", e)`）**已越过本区间右界**，正文归属下一区间（part3）。

---

## 附：本区间出现的键名/常量速查

| 类别 | 值 |
|---|---|
| localStorage 键 | `jhs_clog_expand`(yes/no)、`jhs_clog_maximize`(maximized/minimized)、`jhs_clog_filter`、`jhs_dmm_video`、`jhs_other_site_dmm`、`jhs_videoMuted`(yes/no)、`jhs_foldCategory`(yes/no)、`jhs_actress_info`、`jhs_score_info`、`jhs_appAuthorization` |
| 设置项 | `filterHotKey`、`favoriteHotKey`、`speedVideoHotKey`、`enableLoadPreviewVideo`、`videoQuality`、`highlightedTagNumber`、`highlightedTagColor`、`foldCategoryHotKey`、`enableLoadActressInfo`(默认 yes) |
| 状态常量 | `YES`、`NO`、`Status_FAVORITE`、`Status_FILTER`、`Status_HAS_DOWN`、`Status_HAS_WATCH` |
| 外部接口 | `https://api.dmm.com/affiliate/v3/ItemList`、`https://www.dmm.co.jp/service/digitalapi/-/html5_player/=/cid=.../mtype=AhRVShI_/...`、`https://ja.wikipedia.org/wiki/<name>`、`https://subtitlecat.com/index.php?search=`、`https://fc2ppvdb.com/articles/<id>`、`https://adult.contents.fc2.com/article/<id>/`、`javDbApi.{getMovieDetail,getMagnets,playback,top250,login,markDataListHtml}` |
| 资源 ID | DMM `api_id=UrwskPfkqQ0DuVry2gYL`、`affiliate_id=10278-996` |
| 关键魔法数 | tooltip 边距 8px / 悬停 50ms；日志 z-index 12345678↔999999999；日志时间 `HH:MM:SS`；DMM 最多 2 条 contentId；`Promise.any`；预告片全屏 z 999999999（canvas 减 1）；JavTrailers 起播 5s、跳过 14–16s；Top250 固定 5 页、每页 50 条、年份下限 2008；评分轮询 500ms、动画 500ms；折叠按钮检测超时 1e4ms；导航断点 1023/1600 |
| 颜色 | `#7bc73b`、`#de3333`、`#f40`、`#1890ff`、`#096dd9`、`#007bff`、`#25b1dc`、`#76b45d`、`#d7a80c`、`#4CAF50`、`#FF5722`、`#ce2222`、`#409eff`、`#d9ecff`、`#ecf5ff`、`#4a8bfc`、`#3a7be0`、`#d23e60`、`#F0FDF4`、`#166534` |
