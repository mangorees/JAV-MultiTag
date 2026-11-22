# JAV-JHS.user.js 精读笔记 part4（L5401–L7200）

范围主题：黑名单表格 UI（BlacklistPlugin 尾部）→ 列表页按钮插件 → 翻译与状态标签常量 → 列表页过滤核心 ListPagePlugin → 瀑布流翻页 AutoPagePlugin → WebDAV 备份 API → 帮助 HTML → 设置面板 SettingPlugin（前半）。

> 阅读说明：本区间有 4 行"超长单行模板字符串"（L5414、L6846、L6899、L6921），单行长度数万字符，`read`/`grep` 均在 2000 字符处截断。笔记对这几处以"消费端代码反推 + 可见片段"方式补全：设置面板内的控件 id 全部来自 `loadForm()` / `initSimpleSettingForm()` 的 `$("#...")` 选择器（L6923–L7196），面板 HTML 只是承载这些 id 的容器。

---

## 1. BlacklistPlugin 尾部：黑名单弹窗表格（L5407–L5803）

### L5407 `async resetBtnTip()`
读 `getBean("TaskPlugin").lastCheckBlacklistTimeKey` 对应的 localStorage 值（缺省显示"无"）、`getSetting("checkBlacklist_intervalTime", 12)`；把 `checkBlacklist_ruleTime`（默认 **8760**，单位小时）缓存到 `this.checkBlacklist_ruleTime`；然后给 `#checkBlacklistBtn` 写 `data-tip`：`上次检测时间: X; 检测间隔时间: N小时`。

### L5412 `async openBlacklistDialog()`
顶层 HTML（L5414）包含的控件与类名：
- `#checkBlacklistBtn`（`class="a-danger"`，文本"手动检测黑名单"+`blacklistSvg`）
- `#toSetting`（`class="a-info"`，`settingSvg`，"配置"）
- `#dataType` select：`""`=所有 / `actor`=男演员 / `actress`=女演员 / `虚拟演员`
- `#statusType` select：`""`=--检测状态-- / `normal`=正常检测 / `stop`=停止检测
- `#urlType` select（仅 `isJavDb` 才渲染，否则 `display:none`）：`""` / `hasT`=按所选分类屏蔽 / `noT`=所有分类；`data-tip="在演员页屏蔽时,是否选择了分类"`（L5414）
- `#searchValue`（placeholder "搜索演员"）、`#cleanQueryBtn`（`a-info`，"重置"）

`layer.open`（L5415）：`type:1`、`title:"演员黑名单"`、`scrollbar:!1`、`area: utils.getResponsiveArea(["80%","90%"])`、`anim:-1`。

`success`（L5422）里的事件全部委托在 `.layui-layer-content` 上：
| 事件 | 行为 |
|---|---|
| click `#cleanQueryBtn` | 清空 `#searchValue`/`#dataType`/`#statusType` 后 `reloadTable()` |
| focusout/keydown `#searchValue` | focusout 或 Enter 才触发；Enter 先 `preventDefault`；其它键直接 return；清空 `#dataType` 后 reload |
| change `#dataType` | 清空 `#searchValue` 后 reload |
| change `#statusType` / `#urlType` | reload |
| click `#toSetting` | `SettingPlugin.openSettingDialog("task-panel", cb)`，回调把 `#setting-blacklist` 加 `border:1px solid #f40` 红框高亮 |
| click `.open-url` | `preventDefault`，取 `data-url`/`data-name` → `utils.openPage(url, name, true, event)` |
| click `#checkBlacklistBtn` | `utils.q({clientX, clientY+20}, "是否手动检测黑名单?", cb)`；cb 内 `navigator.locks.request(taskPlugin.singleTaskKey, {ifAvailable:true})`，拿到锁则 `loadConfig()` + `checkBlacklist(true)`；拿不到 → `show.error("当前有定时任务在后台执行中, 无法发起手动任务")`；`.catch` 打印 `"锁任务出现错误:"` 到 console 与 `clog.error` |

`end`（L5472）：`tableObj.destroy()` 并置 null，`window.refresh()`。

### L5481 `async reloadTable()`
守卫 `this.tableObj`；`getTableData()` → `this.tableObj.setData(data)`（只换数据不重建表格）。

### L5486 `async getTableData()`
数据源：`storageManager.getBlacklist()`、`getBlacklistCarList()`，UI 侧 `#searchValue`、`#statusType`、`#dataType`、`#urlType`。
1. map 阶段：统计 `actorCount`/`actressCount`/`noStarCount`（role === `"虚拟演员"` 归入 noStar）；`isUnCheck = item.lastPublishTime && !taskPlugin.isUnnecessaryCheck(item.lastPublishTime, this.checkBlacklist_ruleTime)`（即"超过规则小时数未更新 → 本轮不必再检测"）。
2. filter 阶段（L5497，单行复合布尔）：`searchValue` 需 `name.includes`；`statusType==="normal"` 只要 `!isUnCheck`；`statusType==="stop"` 只要 `isUnCheck`；`dataType` 非空时只比 `role`；否则用 `urlType`：`hasT` → `url` 必须含 `t=` 或 `/tags`；`noT` → 必须**不含**。
3. 重写 `#dataType` 的四个 option 并用累计数回填文案（`所有 (n)`/`男演员 (n)`/`女演员 (n)`/`虚拟演员 (n)`），随后 `$dataType.val(dataType)` 恢复选中。
4. `blacklistCarList` 按 `starId` 分桶成 `carListMap`，拼到每行的 `carList`/`count`。
5. `this.currentCarCount = Σcount`（表格分页栏要显示"番号总数"），返回 `finalResult`。

### L5517 `async loadTableData()`
`checkBlacklist_ruleTime` 兜底 8760；`new Tabulator("#table-container", {...})` 关键配置：
- `layout:"fitColumns"`、`placeholder:"暂无数据"`、`virtualDom:true`
- `pagination:true`、`paginationMode:"local"`、`paginationSize:20`、`paginationSizeSelector:[20,50,100,1000,99999]`
- `paginationCounter` 自定义函数：`演员: ${totalRows} &nbsp;番号总数: ${this.currentCarCount} <span id="checkBlacklistMsg">`（后续任务进度就写进这个 span）
- `responsiveLayout:"collapse"`、`columnDefaults:{headerHozAlign:"center", hozAlign:"center"}`、`index:"starId"`、`initialSort:[{column:"createTime",dir:"desc"}]`、`locale:"zh-cn"` + 中文分页文案（首页/尾页/上一页/下一页/所有/每页行数）

列定义（title / field / 宽度 / responsive / 特殊处理）：
| 列 | field | 宽度·responsive | 处理 |
|---|---|---|---|
| 演员 | name | minWidth 100, r=0, headerSort:false | formatter 输出 `<a class="open-url" data-url data-name target="_blank">` |
| 性别角色 | role | 120, r=5 | `actor`→男演员，`actress`→女演员 |
| 影视类别 | movieType | 120, r=5 | `censored`→有码，`uncensored`→无码 |
| 屏蔽类型 | url | minWidth 120, r=4, `visible:isJavDb` | 虚拟演员取 `name.split("-")[1]`；否则解析 `t` 参数，按 `categoryMap[i]` 翻译，未知输出 `未知类别:${i}`，无 `t` 输出"所有分类"；命中时 `<span style="color:#cc4444">` |
| 番号数量 | count | 170, r=1 | sorter number |
| 创建时间 | createTime | 170, r=5 | |
| 最后发行时间 | lastPublishTime | 170, r=1 | |
| 状态 | isUnCheck | 120, r=1 | `isUnCheck` 时 `data-tip="停更${ruleTime/24/365}年以上, 下轮任务不再进行检测"`、文案"停止检测"、色 `#cc4444` |
| 操作 | — | minWidth 150, r=0, headerSort:false, `cssClass:"action-cell-dropdown"` | formatter 返回"✂️ 删除"按钮 HTML，`onRendered` 里给 `.delete-btn`/`.keyword-btn` 绑 click |

操作列细节（L5637–5663）：`.delete-btn` → 校验 `name`/`starId` → `utils.q(e, "是否移除对 X 的屏蔽?")` → 依次 `removeBlacklistCarList(starId)`、`deleteBlacklistItem(starId)`、`show.info("操作成功")`、`reloadTable()`；缺失则 `show.error("获取starId失败")` / `"获取名称失败"`。`.keyword-btn`（HTML 已被注释掉，**功能未暴露**）会按 `carNum.split("-")[0]+"-"` 统计前缀频次、降序后 `console.log`。

### L5688 `getCurrentStarUrl()`
纯正则 URL 归一化，四步：`/([&?])sort_type=[^&]+(&|$)/`→`$1`；`/[&?]$/`→`""`；`/\?&/`→`"?"`；`/([&?])page=\d+(&|$)/`→`$1`；再塌缩 `/\/(\d+)(?:\/(\d+))?(\?|$)/`（`page` 存在时保留 `/${id}${suffix}`）。用途：同一演员页去掉排序/页码后作为黑名单 `url` 主键。

### L5699 `parseUrlId(url)`
无 url 抛 `"url未传入"`；`new URL(url).pathname` 按 `/` 切分去空取最后一段。

### L5703 `async filterAllVideo(actorName, $dom)`
"一键屏蔽所有作品"：`$dom` 有值时先删除 javbus 的 `.avatar-box` 父节点；列表项取 `getSelector().requestDomItemSelector`，下一页取 `nextPageSelector` 的 href；`nextPageLink && movieList.length===0` → `show.error("解析列表失败")` 并 throw。逐项 `getBoxCarInfo` → `storageManager.getCar(carNum)` 已存在则 `continue`（幂等）→ `saveCar({carNum,url,names:actorName,actionType:Status_FILTER,publishTime})`；失败 `console.error("保存失败 [num]:", e)`。有下一页则 `show.info("请不要关闭窗口, 正在解析下一页:...")`、**等待 500 ms**、`gmHttp.get` + `DOMParser` 递归；否则 `show.ok("执行结束!")` + `window.refresh()`。

### L5743 `async filterActorVideo(actorName, starId, $dom)`
`parseAndSaveFilterInfo` 取下一页 → 记 `this.nextPageLink` / `this.lastPageLink`；`pageNum = getUrlParam(nextPageLink,"page") || 0`；当 `isJavDb && beyond60Plugin && pageNum > 60` 时改走 `Beyond60Plugin.handleBeyond60`，把返回片段包成 `<div class='movie-list'>${html}</div>` + 可选 `<a class="pagination-next" href>`，`utils.htmlTo$dom` 后递归；否则 `clog.log("正在请求下一页内容:", url)` + `gmHttp.get` 递归。终止时 `show.ok("执行结束!")` + refresh。

### L5765 `async parseAndSaveFilterInfo($dom, actorName, starId)`
站点判定用的是"内容嗅探"：`$dom.text().includes("javbus")` → `tempIsJavBus=true`、`selectorType="javbus"`，据此取该站选择器集。`nextPageLink && movieList.length===0` 时返回 `{nextPageLink:null,lastPublishTime:null}`（防止死循环）。`filterKeywordList = getTitleFilterKeyword()`；逐项：`lastPublishTime` 只取**第一项**（列表按时间倒序，即该演员最后一支片）；命中关键词（`title.includes(kw)` 或 `carNum.startsWith(kw)`）则跳过；否则收集 `{carNum,url,names,actionType:Status_FILTER,starId,publishTime}`；最后 `batchSaveBlacklistCarList(list)`，返回 `{nextPageLink,lastPublishTime}`。

---

## 2. `ListPageButtonPlugin`（L5806–L5978）— 列表页顶部按钮条

### L5810 `handle()`
`window.isListPage` 守卫 → `createMenuBtn()` → `bindEvent()` → `getSetting("autoPage")===YES` 时隐藏 `#sort-toggle-btn`（瀑布流下排序无意义），否则 `sortItems()`。

### L5816 `createMenuBtn()`
读 `showWaitCheckBtn` / `showWaitDownBtn`（默认 `YES`）。

**JavDB 分支（L5818）**：
- 演员页判定 `currentHref.includes("/actors/")`，容器从 `.main-tabs, .tabs` 换成 `.toolbar, .section-addition` 的 `:last`；已存在黑名单条目（`getActressPageInfo().starId` 命中 `getBlacklist()`）→ 文案"已加入黑名单"、色 `#885d5d`（默认 `#d22020`）。
- 标签页 `/tags`：`utils.loopDetector` 轮询 `#jhs-check-tag` 文本（该节点由别的插件异步注入），拿到后设置 `data-tip="将当前分类标签加入到黑名单, 后续有作品更新也会纳入屏蔽中"`，用 `starId = "no-" + checkTag` 查重，命中则按钮底 `#885d5d`、内部 span 文本改"已加入黑名单"（L5828–5839）。
- `search_advanced` 页容器换 `h2.section-title`，否则 `otherCss = "flex-grow:1;"`。
- 排序文案：localStorage `jhs_sortMethod` → `rateCount`=评价人数 / `date`=时间 / 其它=默认。
- 注入按钮（统一 `class="menu-btn main-tab-btn"`）：`#waitCheckBtn` 背景 `#56c938`（"打开待鉴定"）、`#waitDownBtn` `#2caac0`（"打开已收藏"）、`#addBlacklistBtn`（"加入黑名单"）、`#filterAllVideo` `#e8ab39` 且 `margin-right:30px`（"一键屏蔽所有作品"）、`#newVideoBtn` `#2c6cc0`（内含 `#newVideoCount` 计数 span）、`#blacklistBtn` `#34393f`（"演员黑名单"）、`#sort-toggle-btn` `#8783ab`（`isSearchPage || isFc2Page2` 时不渲染）。

**JavBus 分支（L5845）**：演员页 `currentHref.includes("/star/")`；容器 `$(".masonry").parent().prepend(...)`；演员页给 `#addBlacklistBtn` + `#filterAllVideo`，非演员页只给 `#blacklistBtn`；无排序按钮。

最后 L5857 调 `NewVideoPlugin.showNewVideoCount()` 刷新新片数。

### L5860 `bindEvent()`
- `#waitCheckBtn` → `openWaitCheck(event)`
- `#waitDownBtn` → `openFavorite()`
- `#newVideoBtn` → `NewVideoPlugin.openDialog()`
- `#blacklistBtn` → `BlacklistPlugin.openBlacklistDialog()`
- `#sort-toggle-btn` → 三态循环 `rateCount → date → default → rateCount`（L5876），写 localStorage `jhs_sortMethod`，改按钮文案后 `sortItems()`
- `#addBlacklistBtn` → `blacklistPlugin.addBlacklist(event)`
- `#filterAllVideo` → 造 `tempEvent{clientX, clientY+80}`；演员名取 `isJavDb ? ".actor-section-name" : ".avatar-box .photo-info .pb10"` 的文本、`split(",")[0]`；空则 `show.error("获取演员名称失败")`；确认文案"一键屏蔽已选分类的视频列表至鉴定记录中?"；`loading()` 存 `this.loadObj`，`finally` 里 `close()`

### L5913 `async sortItems()`
早退条件：href 含 `handle` / `search_advanced`、`isSearchPage`、`autoPage===YES`、localStorage 无 `jhs_sortMethod`。
记录原始顺序到 `data-original-index`；`default` → 按原始索引 `appendTo`；`rateCount` → 从 `.score .value` 文本用 `/由(\d+)人/` 取人数降序；`date` → `.meta` 文本 `new Date()` 降序；非 default 时 `$container.empty().append(items)`。

### L5946 `async openWaitCheck(event)`
`maxCount = getSetting("waitCheckCount", 5)`；只遍历 `itemSelector:visible`；已有 `.status-tag` 的跳过；FC2（`carNum.includes("FC2-")`）走 `Fc2Plugin.openFc2Page(movieId, carNum, aHref)`，否则拼 `autoPlay=1`（按是否已有 `?` 决定 `&`/`?`）后 `window.open`；`count===0` → `show.info("没有需鉴定的视频")`。

### L5965 `async openFavorite()`
`openCount = getSetting("waitCheckCount", 5)`、`randomOpenWaitDown`（默认 `NO`）；取 `getCarList()` 过滤 `status === Status_FAVORITE`；随机模式按 `Math.random()-0.5` 打乱，否则 `createDate` 降序；循环开窗，FC2 同上；`clog.debug("打开已收藏", carNum, url)`。

---

## 3. 翻译工具与标签样式常量（L5980–L6049）

### L5980 `translateText(text, sourceLang="ja", targetLang="zh-CN")`
空文本抛 `"翻译文本不能为空"`。请求 **`https://translate-pa.googleapis.com/v1/translate?`**，参数：`params.client=gtx`、`dataTypes=TRANSLATION`、`key=[REDACTED-UPSTREAM-API-KEY]`（内嵌 Google API key）、`query.sourceLanguage`、`query.targetLanguage`、`query.text`。`fetch` 后用 `res.ok` 判定，否则抛 `${status} ${statusText}`；返回 `json.translation`。注意：这是全脚本唯一的裸 `fetch`（其余走 `GM_xmlhttpRequest`/`gmHttp`）。

### L5992 `TAG_STYLES`（对象常量，7 个状态）
每个键 = `{text, color, reasonType, isCounted, countKey}`：

| 键 | text | color | reasonType | countKey |
|---|---|---|---|---|
| `IS_FILTERED` | 🚫 已屏蔽 | `#de3333` | 单番号屏蔽 | `currentPageFilterCount` |
| `IS_FAVORITE` | ⭐ 已收藏 | `#25b1dc` | "" | `currentPageFavoriteCount` |
| `IS_HAS_DOWN` | 📥️ 已下载 | `#7bc73b` | "" | `currentPageHasDownCount` |
| `IS_HAS_WATCH` | 🔍 已观看 | `#d7a80c` | "" | `currentPageHasWatchCount` |
| `IS_KEYWORD_FILTER` | ❌ 关键词屏蔽 | `#de3333` | "" | `currentPageKeywordFilterCount` |
| `IS_ACTOR_FILTER` | ♂️ 男演员屏蔽 | `#b22222` | "" | `currentPageActorFilterCount` |
| `IS_ACTRESS_FILTER` | ♀️ 女演员屏蔽 | `#cd5c5c` | "" | `currentPageActorFilterCount`（与男演员共用计数） |
| `IS_WAIT_CHECK` | ""（不渲染角标） | "" | "" | `currentPageWaitCheckCount` |

---

## 4. `ListPagePlugin`（L6051–L6526）— 列表页过滤/角标/快捷键主控

### L6052 `constructor()`
8 个计数器字段：`currentPageFilterCount`、`currentPageFavoriteCount`、`currentPageHasDownCount`、`currentPageHasWatchCount`、`currentPageKeywordFilterCount`、`currentPageActorFilterCount`、`currentPageWaitCheckCount`、`currentPageTotalCount`。另有 `cache = localStorage["jhs_translate"] ? JSON.parse(...) : {}`（翻译缓存，键=番号）与 `writeQueue = Promise.resolve()`（串行化 localStorage 写入，避免并发覆盖）。

### L6068 `handle()`（执行顺序即渲染顺序）
1. `#recommend-container` 的**子元素**搬到 `.movie-list` 前部（L6070），随后把该容器降级成提示条：去掉 `movie-list` 类、文本"重复容器, 内容已移动到下方视频列表"、色 `#999`、`padding:10px`、`background:#f5f5f5`、`text-align:center`。
2. `cleanRepeatId()` → `fixBusTitleBox()` → `addJumpPageControl()` → `replaceHdImg()`
3. `await doFilter()`（脏活）
4. `bindClick()`、`bindListPageHotKey()`（不阻塞）
5. `rememberTagExpand()`
6. 所有列表项链接 `target="_blank"`
7. `checkDom()` 挂 DOM 监听

### L6088 `rememberTagExpand()`
只对含 `actors` 的 URL；`.tag-expand` 不存在直接返回；localStorage `jhs_tag_expand==="true"` 且 `.actor-tags .content` 有 `collapse` 类时主动 `click()` 展开；点击后再写回取反状态（注意：写入的是"点击后是否已折叠"的语义 `!hasClass("collapse")`）。

### L6099 `checkDom()`
`MutationObserver` 观察 `document.querySelector(selector.boxSelector)`，配置 `{childList:true, subtree:false}`。回调先 `disconnect()`，`try` 内重跑：`replaceHdImg()`、`addJumpPageControl()`、`fixBusTitleBox()`、`await doFilter()`、`ListPageButtonPlugin.sortItems()`、`CoverButtonPlugin.addSvgBtn()`、链接 `target=_blank`、`AutoPagePlugin.checkLoad()`；`finally` 重新 `observe`（防重入 + 保证异常后仍继续观察）。容器缺失时打印"没有找到容器节点!"。

### L6126 `fixBusTitleBox()`
仅 javbus：跳过 `.avatar-box` 项与已有 `.video-title` 的项；标题取 `img[title]` 去空；把 `.photo-info span:first` 的**第一个文本节点**（`nodeType===3`）用 `<span class="video-title" title="...">` 包裹；最后删掉该项里所有 `<br>`。作用：统一 javbus 与 javdb 的标题结构，供翻译与点击逻辑复用。

### L6138 `cleanRepeatId()`
仅 javbus：`#waterfall_h` 的 id 改为 `no-page`；所有 `[id="waterfall"]` 中**不带 `.masonry`** 的容器，把子节点 `insertAfter` 自己后删除（清掉脚本重复注入造成的重复 id 容器）。

### L6150 `async doFilter()`
`isListPage` 守卫；取 `itemSelector` 全部节点；有数据则 `filterMovieList(movieList)` → `WangPan115MatchPlugin.matchMovieList(movieList)`（115 网盘匹配）→ javbus 额外 `BusImgPlugin.logImageHeightsByRow()`（瀑布流行高对齐）。

### L6159 `async filterMovieList(movieList)` — 本区间最核心函数
计时器标签（`utils.time`）：`"累计耗费时间"`、`"读取数据耗时"`、`"组装数据耗时"`、`"处理页面耗时"`。

**并行取数**（L6162 `Promise.all`）：`getCarList()`、`getTitleFilterKeyword()`、`getBlacklist()`、`getBlacklistCarList()`、`getSetting()`。

1. `carNumSets`：四个 `Set`（键 `Status_FILTER`/`Status_FAVORITE`/`Status_HAS_DOWN`/`Status_HAS_WATCH`），元素为 `carNum.toLowerCase()`。
2. `starIdToRoleMap = Map(blacklist: starId → role)`；`blacklistCarList` 归并成两张表 `actorCarNumToNameMap` / `actressCarNumToNameMap`（`carNum → names`）；role 缺失时 `clog.error("黑名单数据源丢失演员信息", carItem)`。
3. 设置项兜底（L6186–6194，`??`/`||`）：`showFilterItem` NO、`showFilterActorItem` NO、`showFilterKeywordItem` NO、`showFavoriteItem` YES、`showHasDownItem` YES、`showHasWatchItem` YES、`showAllItem` NO、`tagPosition` `"rightTop"`、`movieShowType` `"hide"`。
4. 清零 8 个计数器。
5. 逐项（`Promise.all` 并行）：
   - javbus 的 `.avatar-box`（演员头像格）直接跳过。
   - `getBoxCarInfo($box2)` 取 `carNum`/`title`（本函数只解构这两个），`clog.warn(`${carNum} 无标题`)`。
   - 7 个布尔：`isFavorite`、`isHasDown`、`isHasWatch`、`isFiltered`（小写番号查 Set）、`isFilterActorMale`、`isFilterActorFemale`（用**原大小写** carNum 查 Map）、`isFilterKeyword`（`filterKeywordList.find(kw => lowerTitle.includes(kw.toLowerCase()) || lowerCarNum.startsWith(kw.toLowerCase()))`，`foundKeyword` 保留原词用于角标 tooltip）。
   - **隐藏判定**（仅非搜索页，L6211）：`showFavoriteItem===NO && isFavorite` ‖ `showHasDownItem===NO && isHasDown` ‖ `showHasWatchItem===NO && isHasWatch` ‖ `showFilterItem===NO && isFiltered && !(isFavorite||isHasDown||isHasWatch)`（已收藏/已下载/已观看优先于"屏蔽"）‖ `showFilterActorItem===NO && isFilterActor` ‖ `showFilterKeywordItem===NO && isFilterKeyword`；`showAllItem===YES` 强制 `shouldHide=false`。
   - **两种隐藏视觉**（`movieShowType`）：
     - `hide` → jQuery `hide()/show()`；
     - `visibility` → 子元素 `visibility:hidden/visible`，且盒子加 `border: 1px solid rgb(192 176 176)`（保留占位、显示灰框）；
     - 其它值 → `throw new Error("movieShowType值有误:"+value)`。
     - 状态记账用 `data-hide=YES` 与 `data-movieShowType=<mode>` 双属性；模式变化时先重置 `border` / `visibility` / `data-hide` / `show()`（L6213–6218），只有 `shouldHide` 变化才操作 DOM（性能优化）。
   - **角标优先级**（L6234，单链 if/else）：默认 `IS_WAIT_CHECK` → `IS_FILTERED` → `IS_FAVORITE` → `IS_HAS_DOWN` → `IS_HAS_WATCH` → `IS_KEYWORD_FILTER`（reason=关键词原文或"未知"）→ `IS_ACTOR_FILTER`（reason=演员名）→ `IS_ACTRESS_FILTER`（reason=演员名）。`filterReason ||= tag.reasonType`；`tag.isCounted && this[tag.countKey]++`；`currentPageTotalCount++`。
   - 渲染前先 `$box2.find(".status-tag").remove()`（幂等重绘）。
   - 位置 CSS：`rightTop` → `right:0; top:5px;`，否则 `left:0; top:5px;`。
   - 角标 HTML 两套模板：JavDB `<span class="tag is-success status-tag" data-tip=reason title="" style="margin-right:5px;border-radius:10px;position:absolute;z-index:10;background-color:COLOR!important;POS">`；JavBus `<a class="a-primary status-tag" ...><span class="tag" style="color:#fff!important">`。挂载点：javdb → `.tags`；javbus → 优先 `.item-tag`，否则 `.photo-info > span > div`。
   - 最后 `await this.translate($box2)`。
6. 收尾：`#waitDownBtn span` 文本更新为 `打开已收藏 (${favorite.size})`；`clog.log` 输出一张 4 列统计表（`table.countTable`，`style='border-collapse:collapse;width:100%'`，单元格 `border:1px solid #ccc; padding:3px`）：首行两个耗时、次行两个耗时、随后"项目/数量"表头与各项计数（屏蔽单番号、收藏、屏蔽演员、已下载…）。

### L6264 `async bindClick()`
四组委托（作用域 `$(selector.boxSelector)`）：
1. `.item img` click：`preventDefault` + `stopPropagation`；若在 `div.meta-buttons` 内则放行；`dialogOpenDetail`（默认 `YES`）为真 → `utils.openPage(aHref, carNum, true, event)` 并清 `this.$currentImage`；否则 `window.open`；`aHref.includes("123av")` 优先交 `Fc2By123AvPlugin.open123AvFc2Dialog`。
2. `.item video` click：切换 `play()/pause()`，播放失败 `console.error("播放失败:", e)`，同样阻止冒泡（便于卡片内预览视频）。
3. `.item .video-title` click：命中 `[class^="jhs-match-"]`（115 匹配结果按钮）时放行；123av 链接则阻止默认并弹 FC2 对话框。
4. `contextmenu` on `.item img, .item video`：`preventDefault`；演员名取 `.actor-section-name`（javdb）或 `.avatar-box .photo-info .pb10`（javbus），`split(",")[0]` 且 `replace("(無碼)","")`；`utils.q(event, "是否屏蔽番号 X?")` → `setTimeout` 内若无名则 `parseActressName(url)` 反查，`saveCar({..., actionType: Status_FILTER, publishTime})` → `window.refresh()` → `show.ok("操作成功")`。**右键即"屏蔽单番号"**。

### L6312 `async parseActressName(url)`
仅当 `enableSaveActressCarInfo===YES`（默认 NO）才请求详情页；`gmHttp.get(url)` + `utils.htmlTo$dom`；JavDB 选择器 `.female` 的前一个兄弟集合取文本 `join(" ")`；JavBus 选择器 `span[onmouseover*="star_"] a`。返回名字或 `null`。日志："鉴定补录演员信息-已启用, 开始解析详情页" / "开始解析详情页" / "解析到名称:".

### L6323 `async bindListPageHotKey()`
- `$currentImage`：`mouseenter/mouseleave` 委托在 `coverImgSelector` 上记录当前悬停封面（快捷键作用目标）。
- 一次性读取全部快捷键设置：`filterHotKey`、`favoriteHotKey`、`hasDownHotKey`、`hasWatchHotKey`、`enableImageHotKey`（默认 NO）、`clogHotKey`、`foldCategoryHotKey`、`showFilterItemHotKey`、`showFilterActorItemHotKey`、`showFilterKeywordItemHotKey`、`showFavoriteItemHotKey`、`showHasDownItemHotKey`、`showHasWatchItemHotKey`、`showAllItemHotKey`。
- `HOTKEY_REGISTRY`（L6345）对象：7 条 `xxxHotKey → xxx`（`showFilterItem`、`showFilterActorItem`、`showFilterKeywordItem`、`showFavoriteItem`、`showHasDownItem`、`showHasWatchItem`、`showAllItem`）；`registerToggleHotkey(name,key)` 注册的处理器读当前值取反写回（`YES↔NO`）+ `window.refresh()`（L6353–6360）。
- `handleAction(boxInfo,status)`：`setTimeout` 内 `parseActressName` → `saveCar` → `refresh` → `show.ok("操作成功")`；`handlers` 表把 4 个动作键映射到 `Status_FILTER/FAVORITE/HAS_DOWN/HAS_WATCH`。**`enableImageHotKey===NO` 时直接 return**，即所有"图片快捷键"整体关闭。
- `clogHotKey` → `clog.toggleExpandCollapsed()`；`foldCategoryHotKey` → 点击 `#foldCategoryBtn`。
- `registerImageHotkey`：输入框保护——`document.activeElement` 为 `INPUT`/`TEXTAREA` 或 `isContentEditable` 时不触发；否则 `closest(".item")` → `getBoxCarInfo` → handler。

### L6411 `replaceHdImg(coverImgNodeList)`
参数兼容 jQuery 对象（`typeof list.jquery === "string"` 时 `toArray()`），未传则 `document.querySelectorAll(coverImgSelector)`。逐张：跳过 `utils.isHidden(img)` 与已替换（`dataset.hdReplaced==="true"`）的。
- **JavDB**：`img.src.replace("thumbs","covers")`，变化则写回并打标；随后又做一次同样的 replace（L6426，冗余但无害）仅当能取到 `carNum`。
- **JavBus**：三条正则（L6435）`THUMB_PATH_REGEX = /\/(imgs|pics)\/(thumb|thumbs)\//`、`IMG_EXT_REGEX = /(\.jpg|\.jpeg|\.png)$/i`、`DMM_THUMB_REGEX = /ps(\.jpg|\.jpeg|\.png)$/i`；缩略路径 → `/$1/cover/`，若非 `nopic.jpg` 再去掉后缀加 `_b`（`_b$1`）；DMM 风格 `ps.jpg` → `pl.jpg`；替换前把原地址存 `dataset.oldSrc`。
最后读 `hoverBigImg`（默认 NO）：开启时复用/新建 `window.imageHoverPreviewObj = new ImageHoverPreview({selector: coverImgSelector})`，已存在则 `bindEvents()`。

### L6455 `async translate($box2)`
开关 `translateTitle`（默认 YES）。取 `.video-title`，已有 `has-translate` 属性则跳过（幂等）。
`updateTitleDom($target,text)`：遍历 `contents()`，对 `nodeType===3` 且非空的文本节点整段替换为 ` 译文 `；写 `title` 属性；写标记 `has-translate="yes"`。
取 `carNum`/`title`：有缓存 `this.cache[carNum]` 直接套用；否则 `translateText(title)`，成功则更新 DOM、写缓存，并把写盘追加到 `writeQueue`（`this.writeQueue = this.writeQueue.then(() => localStorage.setItem("jhs_translate", JSON.stringify(this.cache)))`）——串行链避免并发写覆盖。失败 `console.error("翻译失败:", e)`；`carNum`/`title` 缺失时 `clog.warn("数据不全,跳过翻译,番号:...,标题:...")`。

### L6478 `async revertTranslation()`
还原原文：原始标题来源优先级 `.box[title]` → `.video-title[title]` → `img[data-title]`；JavDB 从 `.video-title strong` 取番号；遍历文本节点，跳过空节点与包含番号的节点（番号节点必须保留），其余替换为原文；最后 `removeAttr("title")`（不删 `has-translate`，故再开启翻译需刷新）。

### L6491 `addJumpPageControl()`
守卫：已有 `#gemini-jump-page-control` 或没有 `.pagination-link.is-current` 则返回。当前页取 URL `page` 参数，缺省 1；构造 `input#jumpPageInput`（`type=number`、`min=1`、`width:60px; margin-left:10px; padding:10px; border:1px solid #ccc; font-size:14px`），**初始 `value = currentPageNum + 1`**（源码如此，属默认预填下一页）；`button`"跳转"（`padding:9px 8px; border:1px solid #ccc; background-color:#f0f0f0`）；两者包进 `li#gemini-jump-page-control` 追加到 `.pagination-list`。`jumpToPage()`：`parseInt(val,10)`，`NaN` 或 `<1` 则 `focus()` 返回；`new URL(location.href).searchParams.set("page", n)` 后整页跳转。Enter（`e.which===13`）等价点击。

---

## 5. `AutoPagePlugin`（L6528–L6694）— 无限滚动/瀑布流

字段（L6529）：`preloadDistance = 500`（px 预加载阈值）、`currentPage = getInitialPageNumber()`、`pageItems = []`（`{page, top, url}` 数组，用于滚动位置→页码回写）。

### L6538 `async initCss()`
返回 `<style>`：`.jhs-scroll{text-align:center;padding-top:20px;font-size:14px}`、`.jhs-scroll.waterfall-loading{color:#000}`、`.jhs-scroll.waterfall-error{color:#f44336;cursor:pointer}`、`.jhs-scroll.waterfall-no-more{color:#4CAF50}`。

### L6544 `getInitialPageNumber()`
JavBus：`/\/(page|star\/[^/]+)\/(\d+)/` 取 `match[2]`；JavDB：`/[?&]page=(\d+)/` 取 `match[1]`；否则 1。

### L6555 `async waterfall()`
`shouldDisablePaging()` 为真则退出；`container = document.querySelector(boxSelector)`（缺失打印"没有找到容器节点,停止瀑布流!"）；创建 `div.jhs-scroll` 插到容器**后一个兄弟位置**；`pageItems` 压入首页 `{page:currentPage, top:0, url:location.href}`；`loader` 点击在 `waterfall-error` 态时重试；`window.scroll` 同时驱动 `checkLoad()`（加载）与 `checkScrollPosition()`（URL 同步）；`nextUrl = nextPageSelector.href`；`hasMore = !!nextUrl`；`setTimeout(checkLoad, 1000)` 首屏兜底；无下一页立即 `setState("waterfall-no-more","已经到底了")`。

### L6586 `async loadNextPage()`
1. `getSetting("autoPage", YES)===NO` → 只清空 loading 文案并返回（不报错）。
2. `isLoading || !nextUrl` 早退；置 `isLoading=true`；文案"加载中..."。
3. **超长页兜底**：`maxPage = 60`，`currentHref.includes("c11")` 时 `maxPage = 30`；条件 `(isJavDb && pageNum > maxPage) || currentHref.includes("month")` → 走 `Beyond60Plugin.handleBeyond60(nextUrl)`：记录 `pageTop = container.scrollHeight`、压 `pageItems{page+1,top,url}`、`$(".movie-list").append(html2)`、更新 `hasMore`/`nextUrl`、`beyond60Plugin.createPagination(pageNum, hasMore)` 结果 `$(".pagination").html($ul)`，随后 return。
4. 常规：`gmHttp.get(nextUrl)`、`clog.log("请求下一页内容:", url)`、`utils.htmlTo$dom`；javbus 删 `.avatar-box` 父节点；`itemList = $dom.find(requestDomItemSelector)`。
5. **重复检测**：`checkDuplicateCarNumbers(当前页 getBoxCarInfoList(), 下一页 getBoxCarInfoList(itemList))` 为真 → `nextUrl=null`、`hasMore=false`、`setState("waterfall-error","翻页内容出现重复数据, 可能首页已更新了新视频 或 页码受JavDB限制, 停止瀑布流")` 并 return。
6. 正常合并：`pageTop = container.scrollHeight`（**追加前**记录，作为该页起点）、压 `pageItems`、`ListPagePlugin.replaceHdImg($dom.find(coverImgSelector))`、`$(boxSelector).append(itemList)`、`nextUrl = $dom.find(nextPageSelector).attr("href")`、`hasMore = !!nextUrl`、`.pagination` 用新页的 `replaceWith`、清 loading、无更多则"已经到底了"。
7. `catch`：`clog.error("加载失败:", e)` + `setState("waterfall-error","加载失败，点击重试")`；`finally`：`isLoading=false`。

### L6657 `checkScrollPosition()`
`window.scrollY` 与 `pageItems` 倒序比较，找到第一个 `scrollY >= page.top` 的页；页码变化则 `updatePageUrl(page.url)`（地址栏随滚动回写）。

### L6670 `checkLoad()`
`loader.getBoundingClientRect().top < window.innerHeight + preloadDistance(500)` → `loadNextPage()`。无 `loader` 早退。

### L6674 `async shouldDisablePaging()`
`!window.isListPage` → true；中间有一句 `await storageManager.getSetting("autoPage", YES)` **结果未被使用**（遗留代码）；黑名单路径（`.some(href.includes)`）：`"search?q"`、`"handlePlayback=1"`、`"handleTop=1"`、`"/want_watch_videos"`、`"/watched_videos"`、`"/search_advanced?type=100"`。

### L6679 `updatePageUrl_old(href)` / L6686 `updatePageUrl(url)`
旧版用 `pushState` 并正则 `/\/(page|star\/.*?)\/(\d+)/` 改写标题 `第N頁`；现行版改为 `replaceState`（不产生历史记录）+ 标题 `document.title.replace(/第\d+頁/, `第${this.currentPage}頁`)`。

### L6690 `setState(state, text)`
`loader.className = "jhs-scroll " + state`；`loader.textContent = text`。

---

## 6. `WebDavApi`（L6696–L6803）— 备份后端

单位类，非插件；所有请求经 `GM_xmlhttpRequest`（绕过 CORS）。
- L6697 `constructor(davUrl, username, password)`：URL 末尾保证 `/`；`folderName = null`。
- L6703 `_getAuthHeaders()`：`Authorization: Basic btoa(user:pass)`、`Depth:"1"`。
- L6709 `_sendRequest(method, path, headers={}, data)`：`url = this.davUrl + path`；2xx resolve，否则 `console.error` 并 reject `请求失败 ${status}: ${statusText}`；`onerror` → reject `"请求WebDav失败, 请检查服务是否启动, 凭证是否正确"`。
- L6733 `checkFolderExists(path)`：`PROPFIND` + `Depth:"0"`；失败时用 `/请求失败 (\d+):/` 抽状态码，**404 → false**，其它继续抛。
- L6746 `createFolder(folderName)`：不存在则 `MKCOL`（`Depth:"0"`），日志 `目录 X 不存在，正在创建...` / `目录 X 创建成功。`，异常 `clog.error("创建目录 X 时发生错误:", e)` 并 rethrow。
- L6760 `backup(folderName, fileName, uploadContent)`：先建目录，`PUT folderName/fileName`，`Content-Type: text/plain`。
- L6767 `getFileList(folderName)`：`PROPFIND` + `Content-Type: application/xml`，请求体是 `d:propfind` 索要 `displayname`/`getcontentlength`/`creationdate`/`getlastmodified`/`iscollection`；`DOMParser` 解析 `text/xml`，`getElementsByTagNameNS("DAV:","response")`，**跳过索引 0**（自身集合），`size==="0"` 视为目录过滤；产出 `{fileId, name, size:Number, createTime}`（`creationdate` 缺失回退 `getlastmodified`），最后 `reverse()`（备份列表新→旧）。
- L6786 `deleteFile(fileId)`：`DELETE folderName/encodeURI(fileId)`，头 `Cache-Control: no-cache`。
- L6792 `getBackupList(folderName)`：记 `this.folderName` → `createFolder` → `getFileList`。
- L6797 `getFileContent(filePath)`：`GET`，头 `Accept: application/octet-stream`，返回 `responseText`。

---

## 7. `helpHtml` 常量（L6805）

一段内联 `<style>` + 折叠式帮助文档。CSS 类名：`.help-container`（字体 'Segoe UI', Tahoma, Geneva, Verdana；`color:#333`；`padding:15px`；`max-height:100%`；`overflow-y:auto`）、`.help-section`、`.help-section summary`（`font-size:18px`、`color:#3498db`）、`.help-content`（`background:#f9f9f9`、`border-radius:5px`、`border-left:4px solid #3498db`）、`.help-content p`、`.help-section img`（`max-width:100%`、`border:1px solid #ddd`、阴影 `0 2px 4px rgba(0,0,0,0.1)`）、`.code-wrapper`、`.code-block`（`background:#f5f9ff`、`color:#24292e`、Consolas/Monaco、`font-size:13px`、`counter-reset:line`）、`.code-line`（`padding-left:50px`、`position:relative`）、`.code-line::before`（`counter-increment:line`、`content:counter(line)`、宽 35px、色 `#99abbf`、背景 `#eef4fb`、右边框 `#d1e3f8`、`user-select:none`）、`.code-line:hover`（`#ebf3ff`）。

---

## 8. `SettingPlugin` 前半（L6807–L7200）

### L6808 `constructor()`
`folderName = "JHS-数据备份"`（WebDAV 备份目录名）；`cacheItems` 6 项（`{key,text,title}`）：
| key | text | title |
|---|---|---|
| `jhs_dmm_video` | 🎥 预览视频缓存 | 预览视频缓存 |
| `jhs_other_site` | 🌍 第三方站点缓存 | 第三方站点资源检测结果, 如missav,123Av等 |
| `jhs_screenShot` | 🖼️ 缩略图缓存 | 缩略图缓存 |
| `jhs_translate` | 🆎 标题翻译 | 标题翻译 |
| `jhs_actress_info` | 👩 演员信息 | 演员的年龄三围等数据信息 |
| `jhs_score_info` | ⭐ Top250|热播 评分数据 | Top250及热播的评分数据 |

### L6840 `async initCss()`
布局参数：`containerWidth`（默认 `"100"`，百分数字符串）、`containerColumns`（默认 `5`；`utils.isMobile() && innerWidth < 1000` 时强制 `1`）。JavDB 版 CSS：`section .container{max-width:1000px !important; min-width:${W}%}`、`.movie-list, .movie-list.v{grid-template-columns:repeat(N, minmax(0,1fr))}`；JavBus 版改写 `.container-fluid .row`（`max-width:1000px`，`margin: auto auto`）、`.container{max-width:1000px; min-width:80%}`、`.masonry{grid-template-columns:repeat(N,...)}`。另有 `.nav-btn::after{content:none !important}`、`#cache-data-display pre`（Consolas、`white-space:pre-wrap`、`line-height:1.5`、`color:#333`、`border:1px solid #ddd`）、`.cache-item`（`transition: all .2s ease`；hover `box-shadow:0 2px 8px rgba(0,0,0,.1)` + `translateY(-2px)`）、`.tooltip-icon`（16px 圆形、`background:#ccc`、白字 12px、`cursor:help`）、`.setting-item`（flex、`justify-content:space-between`、`margin-bottom:3px`、`padding:3px`）、`.simple-setting .setting-item{align-items:center}`、`.setting-label`（14px、`min-width:160px`、bold、`margin-right:10px`）、`.form-content`（L6846 截断处）。
副作用：`this.applyImageMode().then()`（非阻塞）。

### L6848 `async handle()`
- `enableClog`（默认 YES）则 `clog.show()`。
- **JavDB**：内部函数 `handleResize`（L6851）按 `.navbar-search` 是否隐藏切换 `.mini-setting-box` / `.setting-box` 的显隐（窄屏用 mini 版）；在 `#navbar-menu-user .navbar-end` 前插 `.navbar-item.has-dropdown.is-hoverable.setting-box`（内含 `#setting-btn`，`color:#ff8400 !important`、`padding-right:15px`，子容器 `.simple-setting`）；`utils.loopDetector` 等 `#miniHistoryBtn` 出现后，在 `.miniHistoryBtnBox` 前插 `.mini-setting-box`（`#mini-setting-btn`、`.mini-simple-setting`）并调一次 `handleResize`；`$(window).resize(handleResize)`。
- **JavBus**：`utils.loopDetector(() => $("#waitCheckBtn").length, cb, 1, 1e4, false)`（间隔 1、超时 **10000 ms**、非阻塞）→ 在 `#waitCheckBtn` 父节点追加 `#top-right-box`（`position:relative; display:flex; flex-grow:1; justify-content:flex-end; z-index:12345679 !important`）+ `.setting-box` + `#setting-btn`（背景 `#6e685e`，类 `menu-btn main-tab-btn`）；`isDetailPage` 时再在 `h3` 前插一份同构块。
- 统一委托（容器 `.main-nav, .container-fluid`）：click `#setting-btn, #mini-setting-btn` → `clog.lowZIndex()` + `openSettingDialog()`；mouseenter `.setting-box` → `.simple-setting` 填 `simpleSetting()` 并 show + `initSimpleSettingForm()` + `clog.lowZIndex()`；mouseleave 清空并 hide；`.mini-setting-box` 同理操作 `.mini-simple-setting`。

### L6892 `async openSettingDialog(defaultActivePanel="backup-panel", fun)`
- `buttonsHTML`：按 `cacheItems` 生成 `.cache-item` 卡片（`border:1px solid #eee; border-radius:8px; padding:12px`），内含 `.menu-btn.clean-btn`（`data-key`，背景 `#448cc2`，"清理"）与 `.menu-btn.view-btn`（背景 `#b2bec0`，"查看"）。
- `videoQualityHtml`：遍历全局 `qualityOptions`，只输出 `canSelect` 的 `<option value=quality>text</option>`。
- 侧边菜单 8 个 `.side-menu-item`（`data-panel`）：`backup-panel` 💾 数据备份 / `base-panel` ⚙️ 基础配置 / `filter-panel` 🚫 屏蔽配置 / `task-panel` 📋 定时任务 / `domain-panel` 🌐 外部网站（`title="第三方视频资源域名配置"`）/ `hotkey-panel` ⌨️ 快捷键配置 / `cache-panel` 🧹 清理缓存 / `tip-author-panel` 💵 打赏作者；当前项加 `active`；内容区 8 个 `div.content-panel#<panel>`，非当前的 `display:none`。
- `layer.open`（L6900）：`type:1`、`title:"设置"`、`area: utils.getResponsiveArea(["55%","90%"])`、`scrollbar:!1`；`success` → `.layui-layer-content` 设 `position:relative`、`loadForm()`、`bindClick()`、`utils.setupEscClose(index)`、`fun && fun()`；`end` → `CoverButtonPlugin.enableSvgBtn()`。

### L6918 `async simpleSetting()`
悬停迷你面板 HTML：外层 `.jhs-scrollbar`（`margin-top:20px; max-height:90vh; overflow-y:auto`），若干 `.setting-item` + `.setting-label` + `.form-content`，每个开关是 `input[type=checkbox].mini-switch`，id 即设置键：`showFilterItem`、`showFilterActorItem`、`showFilterKeywordItem`、`showFavoriteItem`、`showHasDownItem`、`showHasWatchItem`（…后续被截断，另含 `showAllItem`、`containerColumns`、`containerWidth`、`dialogOpenDetail`、`needClosePage`、`autoPage`、`translateTitle`、`hoverBigImg`、`enableLoadActressInfo`、`enableLoadOtherSite`、`enableLoadScreenShot`、`enableLoadPreviewVideo`、`enable115Match`、`enableVerticalModel`、`#moreBtn`、`#helpBtn`，均可由 L7031–L7196 的绑定反推）。标签文本后追加 `(${hotkey})` 提示，如"屏蔽单番号(Ctrl+1)"。

### L6923 `async loadForm()` — 设置项默认值总表
文本框/下拉（`$("#id").val(settingObj.x || 默认)`）：
| 控件 | 默认 |
|---|---|
| `#videoQuality` | 无兜底（直接取 setting） |
| `#reviewCount` | 20 |
| `#tagPosition` | `"rightTop"` |
| `#movieShowType` | `"hide"` |
| `#waitCheckCount` | 5 |
| `#checkConcurrencyCount` | 2 |
| `#checkRequestSleep` | 100（ms） |
| `#enableCheckBlacklist` | YES |
| `#checkBlacklist_intervalTime` | 12（小时） |
| `#checkBlacklist_ruleTime` | 8760（小时） |
| `#enableCheckFavoriteActress` | YES |
| `#checkFavoriteActress_IntervalTime` | 24 |
| `#enableCheckNewVideo` | YES |
| `#checkNewVideo_intervalTime` | 12 |
| `#checkNewVideo_ruleTime` | 8760 |
| `#highlightedTagNumber` | 1（边框像素） |
| `#highlightedTagColor` | `#ce2222` |
| `#enableClog` | YES |
| `#clogMsgCount` | 2000 |
| `#refresh_token` | `""`（JavDB 令牌） |
| `#httpTimeout` | 5000（ms） |
| `#httpRetryCount` | 3 |
| `#webDavUrl` / `#webDavUsername` / `#webDavPassword` | `""` |

`#highlightedTagLabel` 用 `border: ${n}px solid ${color}` 实时预览。

复选框两种语义（重要陷阱）：
- **默认开启**：`!settingObj.x || settingObj.x === YES` —— `showWaitCheckBtn`、`showWaitDownBtn`、`enableTitleSelectFilter`、`enableFavoriteActresses`、`enableScreenSvg`、`enableVideoSvg`、`enableHandleSvg`、`enableSiteSvg`、`enableCopySvg`。
- **默认关闭**：`!!settingObj.x && settingObj.x === YES` —— `randomOpenWaitDown`、`enableSaveActressCarInfo`、`enableImageHotKey`。

外部站点域名（`OtherSitePlugin` 的 8 个 getter → 8 个输入框）：`getMissAvUrl`→`#missAvUrl`、`getjableUrl`→`#jableUrl`、`getAvgleUrl`→`#avgleUrl`、`getJavTrailersUrl`→`#javTrailersUrl`、`getAv123Url`→`#av123Url`、`getJavDbUrl`→`#javDbUrl`、`getJavBusUrl`→`#javBusUrl`、`getSupJavUrl`→`#supJavUrl`（注意 `getjableUrl` 是小写 j）。

关键词标签：`getReviewFilterKeywordList()` → `#reviewKeywordContainer`、`getTitleFilterKeyword()` → `#filterKeywordContainer`，逐个 `addLabelTag(containerId, kw)`；两个容器都绑 `.add-tag-btn` click 与 `.keyword-input` Enter → `addKeyword(event, containerId)`。

快捷键输入（L6985–6994）：遍历 `#hotkey-panel [id]`，值优先 `settingObj[id]`，否则元素 `data-default-hotkey` 属性；`input` 事件用两条正则校验 `/[\u4e00-\u9fa5]/`（中文）与 `/^Shift[a-zA-Z0-9]+$/`（输入法残留），命中即清空并 `show.error("非法输入：不能输入中文或输入法转换错误")`；`keydown` → `handleHotkeyInput`。

### L6997 `handleHotkeyInput(event, $input)`
`preventDefault()` → `parseHotkey` → 空串则清空输入框；重复（`isDuplicateHotkey(hotkey, $input.attr("id"))`）→ `show.error("该快捷键已被其他功能使用！")`；否则回填。

### L7002 `parseHotkey(event)`
`Backspace`/`Process` → `""`（删除语义）；修饰键按序 `Ctrl`、`Shift`、`Alt`、`Cmd`；主键映射表 `{" ":"Space", Control:"Ctrl", Meta:"Cmd", ArrowUp:"Up", ArrowDown:"Down", ArrowLeft:"Left", ArrowRight:"Right"}`，未命中且 `length>1` 时 `replace("Arrow","")`；修饰键本身不入列；`join("+")`，无键返回 `""`。

### L7021 `isDuplicateHotkey(hotkey, currentInputId)`
遍历 `#hotkey-panel [id]`，排除自身、值相等即判重（`return false` 中断 each）。

### L7031 `async initSimpleSettingForm()` — 迷你面板的实际绑定
初始化：`#containerColumns`（默认 5）、`#showContainerColumns` 显示同值；`#containerWidth` 输入框 = `(setting||100) - 70`、`#showContainerWidth` 显示 `(setting||100)+"%"`（**-70/+70 偏移**是"内容宽 vs 容器宽"的换算）；`#dialogOpenDetail`/`#needClosePage`/`#autoPage`/`#translateTitle`/`#enableLoadActressInfo`/`#enableLoadOtherSite` 默认开启语义。

联动与持久化（`saveSettingItem` 键名同 id）：
- `#containerColumns` input → `#showContainerColumns` 同步 → `document.querySelector(".movie-list").style.gridTemplateColumns = repeat(N, minmax(0,1fr))`（javdb）/ `.masonry`（javbus）→ 存 `containerColumns` → `applyImageMode()`。
- `#containerWidth` input → `parseInt` + 70 得 `value` → 写 `minWidth`（javdb `section .container` / javbus `.container-fluid .row`）→ 存 `containerWidth`（+70 后的值）。
- 面板可见性开关：`#dialogOpenDetail`、`#needClosePage`、`#autoPage`（开启时隐藏 `#sort-toggle-btn`，关闭时显示）、`#translateTitle`（开启 → `ListPagePlugin.doFilter()` + 详情页 `TranslatePlugin.translate()`；关闭 → `ListPagePlugin.revertTranslation()` + 移除 `.translated-title`）。
- 标签显示 6 开关 + `#showAllItem`：`showAllItem` 勾选时把其余 6 个 `prop("disabled", true)` 并加 `data-tip="请先关闭显示所有才可点击"`，取消后恢复（`updateOtherCheckboxesState`）。
- 加载类：`#hoverBigImg`（YES → `new ImageHoverPreview({selector: coverImgSelector})`，NO → `window.imageHoverPreviewObj.destroy()`）、`#enableLoadActressInfo`（→ `ActressInfoPlugin.loadActressInfo()` / `$(".actress-info").remove()`）、`#enableLoadOtherSite`（→ `OtherSitePlugin.loadOtherSite()` / `$("#otherSiteBox").remove()`）、`#enableLoadScreenShot`（→ `ScreenShotPlugin.loadScreenShot()` / `$(".screen-container").remove()`）、`#enableLoadPreviewVideo`（仅存值）、`#enable115Match`（→ 重跑 `WangPan115MatchPlugin.matchMovieList(movieList)`）、`#enableVerticalModel`（→ `applyImageMode()`）。
- `#moreBtn` click → 清空隐藏 `.simple-setting` 并 `openSettingDialog()`；`#helpBtn` click → `layer.open({type:1, title:"", shadeClose:true, scrollbar:false, content: helpHtml, area: utils.getResponsiveArea(["50%","90%"])})`。

### L7197 `async applyImageMode()`（起）
先 `$("#verticalImgStyle").remove()`；`enableVerticalModel`（默认 NO）为 YES 时用 `imgPosition = "100% 50% !important"` 生成竖版封面裁切样式（函数体延续到 7200 之后，见 part5）。

---

## 附：本区间依赖的外部符号（便于交叉引用）
`storageManager`（getSetting/saveSettingItem/getCarList/getCar/saveCar/getBlacklist/deleteBlacklistItem/removeBlacklistCarList/getBlacklistCarList/batchSaveBlacklistCarList/getTitleFilterKeyword/getReviewFilterKeywordList）；`utils`（time/q/openPage/loopDetector/getResponsiveArea/getUrlParam/htmlTo$dom/isHidden/isMobile/setupEscClose）；`gmHttp.get`；`HotkeyManager.registerHotkey`；`show`（info/ok/error）；`clog`（log/debug/warn/error/show/toggleExpandCollapsed/lowZIndex）；`layer`；`Tabulator`；`ImageHoverPreview`；`loading()`；全局常量 `YES`/`NO`、`Status_FILTER`/`Status_FAVORITE`/`Status_HAS_DOWN`/`Status_HAS_WATCH`、`isJavDb`/`isJavBus`/`isSearchPage`/`isDetailPage`/`currentHref`/`window.isListPage`、`categoryMap`、`qualityOptions`；被调用的兄弟插件 `TaskPlugin`、`NewVideoPlugin`、`Fc2Plugin`、`Fc2By123AvPlugin`、`Beyond60Plugin`、`WangPan115MatchPlugin`、`BusImgPlugin`、`CoverButtonPlugin`、`AutoPagePlugin`、`ListPageButtonPlugin`、`OtherSitePlugin`、`ActressInfoPlugin`、`ScreenShotPlugin`、`TranslatePlugin`、`BlacklistPlugin`。
