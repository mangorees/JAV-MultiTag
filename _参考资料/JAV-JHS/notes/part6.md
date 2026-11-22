# JAV-JHS.user.js 精读笔记 · Part 6（第 9001–10349 行，文件末尾）

> 区间主题：115 网盘离线下载收尾 → 115 匹配插件 → 收藏演员高亮/头像 → JavBus 图片等高 → 标题翻译 → 定时任务引擎 → Gfriends 头像源 → 新作品面板 → 全局 layer 补丁 → 插件注册表与启动流程。
> 全部行号对 `JAV-JHS.user.js`（共 10349 行）。

---

## 1. 115 网盘离线下载 · WangPan115TaskPlugin 收尾（9001–9059）

### 1.1 添加磁力任务的返回处理（9001–9013）
- `9001` `gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=add_task_url", data)`；`data = {url: encodeURIComponent(magnet), wp_path_id, uid, sign, time}`（8994–9000）。
- `9004` 取 `result.info_hash` → `getFileId()` → `openUrl` 默认 `https://115.com/?tab=offline&mode=wangpan`；命中文件时 `https://115.com/?cid=${fileId}&offset=0&mode=wangpan`。
- `9006` 提示文案 `"添加成功, 是否前往查看?"`；`9007` 若 `result.state === false` 则改为 `result.error_msg + " 是否前往查看?"`。
- `9008` `utils.q(null, title, async () => {...})` 弹确认，确认后 `9011` `window.open(openUrl)`（re-fetch fileId 后再开）。

### 1.2 `async getUserId()`（9014–9037）
- 先 `getDownPathList()`，取 `[0].id` 作为默认离线目录 ID。
- 无目录时：`show.info("没有默认离线目录, 正在创建中...")` → `postFileFormData("https://webapi.115.com/files/add", {pid: 0, cname: "云下载"})` 取 `file_id` → `postFileFormData("https://webapi.115.com/offine/downpath", {file_id})` 设为默认目录 → `show.info("创建完成, 开始执行离线下载")` 再取一次；仍失败 `throw new Error("获取115用户Id失败")`。

### 1.3 `async getFileId(userId, sign, time, infoHash)`（9038–9058）
- `postForm("https://115.com/web/lixian/?ct=lixian&ac=task_lists", {page: 1, uid, sign, time}).tasks` → 线性遍历匹配 `task.info_hash === infoHash` → 返回 `task.file_id`，未命中返回 `null`。
- 辅助函数（8921 行）：`const searchFiles = async (search_value, offset = 0, limit = 30)` → `https://webapi.115.com/files/search?search_value=...&offset=&limit=`；`getDownPathList`（8918）→ `https://webapi.115.com/offine/downpath`。

---

## 2. `_WangPan115MatchPlugin` / `WangPan115MatchPlugin`（9061–9260）· 115 匹配

### 2.1 状态机常量（9254–9258）
`LoginStatus = { UNCHECKED: -1, LOGGED_OUT: 0, LOGGED_IN: 1 }`，实例字段 `loginStatus` 初值 UNCHECKED（9064）。`9260` 用 `let WangPan115MatchPlugin = _WangPan115MatchPlugin` 导出。

### 2.2 `initCss()`（9069–9071）
- `[class^='jhs-match-']{padding:1px 2px;margin-left:0;margin-right:5px}`（列表页小标签统一间距）。
- `.jhs-match-detail`：inline-block、width 50%、z-index 1000、白底、`1px solid #ddd`、radius 4px、padding 10px、纵向滚动。
- `.jhs-match-detail.isListPage`：`position:absolute` + `0 2px 10px rgba(0,0,0,0.2)`（列表页浮层）。
- 表格：`width:100%;border-collapse:collapse`；`th,td{padding:4px 8px;border:1px solid #eee;text-align:left}`；`th{background:#f5f5f5}`；`tr:hover{background:#f9f9f9}`。

### 2.3 `async handle()`（9072–9102）
document 级事件委托四类按钮：
| 选择器 | 行为 |
|---|---|
| `.jhs-match-no-login-btn` | `handleLoginRedirect()` |
| `.jhs-match-btn` | `preventDefault` + **stopImmediatePropagation** → `showMatchDetail(currentTarget)` |
| `.jhs-match-error-btn` | `retryMatch(currentTarget)` |
| `.jhs-match-detail-error-btn` | 替换自身为「匹配中...」，重 `searchFiles` → 移除 `.jhs-115-match-detail` → `matchDetailPage(matchList)` |

- `9088` 进入时先 `await this.matchDetailPage()` 渲染详情页区块。
- ⚠️ `9098–9099` catch 中引用了未定义的 `carNum` / `$box`，是原码既有缺陷（重试详情失败时提示不可靠）。

### 2.4 `async matchDetailPage(matchList)`（9103–9123）
- 守卫：非 `isDetailPage` 返回；`getSetting("enable115Match", NO) === NO` 返回。
- DOM：`<div class="jhs-match-detail jhs-115-match-detail" id="115-match-table">`，表头 `th colspan="4"`「115匹配」，列＝名称 / 大小 / 时间 / 播放。
- 分支：
  - `LOGGED_OUT` → 行内 `.jhs-match-no-login-btn a-info`「未登录」；
  - 有结果 → 每行 `name`、`formatSize(size)`、`createTime`、播放链接 `https://115vod.com/?pickcode=${match.videoId}&share_id=0`（`a-success`）；
  - 空结果 → `.jhs-match-detail-error-btn a-info`「未匹配」；
  - 异常 → `a-danger`「加载失败，请重试」+ `console.error("加载文件列表时发生错误:")`。
- 挂载策略：JavDB 优先 `#all-match-box`（不存在则 `$("#tabs-container").before("<div style='display: flex' id='all-match-box'></div>")`）；其他站点 `$("#mag-submit-show").before($detail)`（9119–9122）。

### 2.5 列表页标签渲染链
- `async matchMovieList(movieListElement)`（9124）：开关开 → `checkLoginStatus()` + `processMovieElements()`；关 → 移除 `.video-title [class^='jhs-match-']`。
- `async processMovieElements()`（9222）：过滤 `utils.isHidden`，并排除 JavBus 的 `.avatar-box` 演员卡；`Promise.all(processSingleMovieElement)`。
- `async processSingleMovieElement(element)`（9226）：`getBoxCarInfo($box).carNum`；已有 `[class^='jhs-match-']` 跳过；未登录直接 `addTag([], …)`。
- `addTag($box, carNum, matchList)`（9236）：向 `.video-title` **prepend** 三种标签之一 ——「未登录」（`a-info`）/「匹配N个」（`a-success`，含 `data-match=JSON`；1 条时 title="点击直接播放"，多条"点击查看N个匹配结果"）/「未匹配」（`a-info`）。

### 2.6 交互与数据
- `showMatchDetail(buttonElement)`（9130）：读 `data-match`；先清空 `.jhs-match-detail`；**1 条结果直接 `window.open`** 播；多条才建浮层（`createMatchDetailElement` → `positionDetailElement` → `addOutsideClickHandler`，浮层内 click 阻止冒泡）。
- `parseMatchData`（9147）：`JSON.parse`，失败 `console.error("解析匹配数据失败:")` 返回 `[]`。
- `createMatchDetailElement`（9155）：`.jhs-match-detail.isListPage` 表格，append 到 `body`。
- `positionDetailElement`（9160）：`top = offset.top - outerHeight + 20`，`left = offset.left`。
- `addOutsideClickHandler`（9167）：`setTimeout(..., 100)` 后 `$(document).on("click.jhs-match-detail")`，点外部 remove + `off`。
- `retryMatch`（9177）：`closest(".movie-box, .item")`，`data-keyword` 为番号；先替换为「匹配中...」再 `searchFiles`。
- `updateMatchStatus`（9188）：有结果 → `.jhs-match-btn a-success` + `data-match`；否则 `.jhs-match-error-btn a-info`「未匹配」。
- `handleLoginRedirect`（9191）：`window.open("https://115.com")`。
- `async searchFiles(carNum)`（9194）：keyword = `carNum.toLowerCase().replace("fc2-", "")`；字段映射 `fid→folderId`、`pc→videoId`、`n→name`、`te*1000→createTime`（`utils.formatDate`）、`s→size`；视频扩展名白名单 `[".mp4",".avi",".mov",".mkv",".flv",".wmv"]`；过滤条件 `folderId && isVideo && name 含 keyword`。
- `showMatchError`（9209）：替换为 `.jhs-match-error-btn`「匹配失败」+ `show.error("${carNum} 匹配失败: ...")`。
- `async checkLoginStatus()`（9213）：仅 UNCHECKED 时用 `searchFiles("test")` 探测，`error?.includes("登录")` → LOGGED_OUT，否则 LOGGED_IN；抛错按 LOGGED_OUT。
- `formatSize(bytes)`（9242）：空值返回 `"-"`；单位 `["B","KB","MB","GB","TB"]`，`/1024` 循环，`toFixed(2)`。

---

## 3. `FavoriteActressesPlugin`（9262–9359）· 收藏演员高亮与头像替换

- `handle()`（9266）：`bindEvent()` → `await highlightActress()` → `replaceActressAvatar()`。
- `async highlightActress()`（9271）：仅详情页；`getSetting("enableFavoriteActresses", YES) !== YES` 返回；收藏列表构造 `Set`（`String(starId).trim()`）；遍历 `.actor-female`，从 `href`（去尾部 `/`）取最后一段作 starId；命中加类 **`highlighted`**，title = "高亮已收藏演员, 可在设置-基础配置中关闭"。
- `removeActorFromStorage(actorId)`（9295）→ `storageManager.removeFavoriteActress`。
- `bindEvent()`（9298）：正则 `listIdRegex = /\/actors\/(\w+)\/(collect|uncollect)/`。
  - `$(document).on("confirm:complete", 'a[href*="/actors/"][href*="/uncollect"]')`：读 `event.detail[0]` 用户确认 → 移除本地记录。
  - `#button-collect-actor` click：名称源 `.actor-section-name` + `.section-meta:not(:contains('影片'))`（逗号切分），`actorName = nameList[0]`；头像取 `$(".avatar").first().css("background-image")` 并用 `/^url\(["']?|["']?\)$/g` 去壳；写入 `{starId, name, allName, avatar}`。
  - `#button-uncollect-actor` click：按 href 正则取 actorId 后移除。
- `async replaceActressAvatar()`（9338）：`getActressId()`；收藏列表 `find(starId)` 且有 avatar；`.avatar` 缺失时向 `.section-columns` prepend `<div class="column actor-avatar"><div class="image"><span class="avatar"></span></div></div>`；设 `background-image:url('…')`、`background-size:cover`、`background-position:top center`、`background-repeat:no-repeat`（先比对避免重复写）。

---

## 4. `BusImgPlugin`（9361–9410）· JavBus 列表行内图片等高

- `handle()` 空实现（9365）。
- `async getVisibleImageItems(itemSelector, imgSelector)`（9366）：遍历 `querySelectorAll(itemSelector)`，跳过 `utils.isHidden`，要求 `HTMLImageElement`；**先 `style.removeProperty("height")` 再测 `offsetHeight`**，>0 才收 `{element, imgElement, height}`。
- `async logImageHeightsByRow()`（9384）：`enableVerticalModel === YES` 时直接返回（竖排模式不干预）；`containerColumns` 取设置默认 `5`；按 `Math.floor(i / containerColumns)` 行分组；行内 <2 张跳过；**`maxHeight - minHeight > 50`** 时整行统一压到 `minHeight`（`style.setProperty("height", `${h}px`, "important")`）。

---

## 5. `TranslatePlugin`（9412–9445）· 标题翻译

- `initCss()`（9416）：`.translated-title{margin-top:8px;padding:12px;border-radius:5px;border-left:4px solid rgb(76,175,80);background:linear-gradient(135deg, rgb(255,255,255) 0%, rgb(245,245,245) 100%);box-shadow:0 4px 8px rgba(0,0,0,0.08);font-size:20px}`。
- `handle()`（9419）：仅详情页调 `translate()`。
- `async translate(carNum, showCarNum = true)`（9422）：
  - 开关 `getSetting("translateTitle", YES) !== YES` 返回；
  - JavBus 强制 `showCarNum = false`；
  - 标题选择器优先级：`.origin-title` → `.current-title` → `h3`；
  - 插入 `<div class="translated-title">翻译中...</div>`；
  - 缓存键 **`localStorage["jhs_translate"]`**（JSON 对象，`cache[carNum]`）；
  - 未命中调 `translateText(originalText, "ja", "zh-CN")`；失败 `replaceWith` 红色「翻译失败: …」。
- 依赖 `translateText`（5980）：`https://translate-pa.googleapis.com/v1/translate?` + `URLSearchParams{ "params.client": "gtx", dataTypes: "TRANSLATION", key: "AIzaSy…", "query.sourceLanguage", "query.targetLanguage", "query.text" }`，返回 `json.translation`。

---

## 6. `TaskPlugin`（9447–9736）· 定时任务引擎

### 6.1 实例字段（9448–9456）
`singleTaskKey = "checkNewActressActorFilterCar"`、`taskConfig = null`、`storageQueue = new AsyncQueue`、`lastCheckFavoriteActressTimeKey = "jhs_time_checkFavoriteActress"`、`lastCheckBlacklistTimeKey = "jhs_time_checkBlacklist"`、`lastCheckNewVideoTimeKey = "jhs_time_checkNewVideo"`、`javDbUrl`（运行时赋值）。

### 6.2 并发控制 `limitConcurrency(taskParamList, checkConcurrencyCount, checkRequestSleep, taskFn)`（9460–9478）
- 先 `showIsRun()`（9487：`show.info("正在执行检测任务中, 请勿关闭当前窗口", {duration: 3e3})`）。
- 滑动窗口：每个任务 `.finally()` 里把自己从 `activePromises` 移除；`activePromises.length >= checkConcurrencyCount` 时打印剩余数（`#f40` 高亮）→ `await Promise.race(...)` → `utils.sleep(checkRequestSleep)`；结束 `Promise.all`。

### 6.3 节流判定 `isUnnecessaryCheck(lastCheckTimeStr, checkIntervalTime)`（9479–9483）
- 缺参抛 `new Error("未传入checkIntervalTime")`；`parseInt` 后 `utils.getHourDifference(last, now) < interval` 即"未到时间"（true = 跳过）。

### 6.4 调度主循环 `async doTask()`（9492–9521）
1. 仅 `isListPage` 才执行 → `loadConfig()` → `javDbUrl = getBean("OtherSitePlugin").getJavDbUrl()`。
2. `navigator.locks.request(singleTaskKey, {ifAvailable: true}, lock => …)` 跨标签互斥；拿不到锁 → `clog.debug("争夺任务锁失败, 跳过执行")`。
3. 持锁顺序：
   - `enableCheckBlacklist === YES` → `checkBlacklist()`，否则 `clog.warn("自动检测屏蔽黑名单-禁用")`；
   - 非 JavBus：`enableCheckFavoriteActress === YES` → 读 localStorage 上次时间 + 间隔，且 `$('a[href*="/users/profile"]').length > 0` 表示已登录 → `checkFavoriteActress()`；`enableCheckNewVideo === YES` → `checkNewVideo()`。
4. `.catch` 打 `锁任务出现错误`；**`.finally` 里 `setTimeout(() => this.doTask(), 3e5)`（5 分钟自轮询）**。

### 6.5 配置装载 `async loadConfig()`（9522–9536）
| 键 | 默认值 |
|---|---|
| `checkConcurrencyCount` | 2 |
| `checkRequestSleep`（ms） | 100 |
| `enableCheckBlacklist` | YES |
| `checkBlacklist_intervalTime`（h） | 12 |
| `checkBlacklist_ruleTime`（h） | 8760（≈1 年） |
| `enableCheckFavoriteActress` | YES |
| `checkFavoriteActress_IntervalTime`（h） | 24 |
| `enableCheckNewVideo` | YES |
| `checkNewVideo_intervalTime`（h） | 12 |
| `checkNewVideo_ruleTime`（h） | 8760 |

### 6.6 黑名单检测 `async checkBlacklist(isManual)`（9537–9590）
- 空列表返回；按 `createTime` **倒序**；同域名过滤（`new URL(...).hostname` 比对），跨域打 `clog.log("黑名单地址非同域名,跳过", url)`。
- 双重节流：上次检测时间 / 每条 `checkTime`；停更判定 `checkBlacklist_ruleTime / 24 / 365` 年，命中入 `msgList` 并写 `$("#checkBlacklistMsg")`。
- 逐条：`gmHttp.get(url)` → `utils.htmlTo$dom` → `storageQueue.addTask` 里 `blacklistPlugin.parseAndSaveFilterInfo($dom, name, starId)` → `storageManager.updateBlacklistItem({starId, name, checkTime: utils.getNowStr(), lastPublishTime})`。
- 进度文案：`正在检屏黑名单演员: …`（原文如此，"检屏"为笔误）；错误 toast 位置 `"bottom","right"`。
- 收尾：`await this.storageQueue.waitAllFinished()` → 写 `lastCheckBlacklistTimeKey` → 分隔线 `-------- END 检测屏蔽黑名单 END --------` → `#checkBlacklistMsg` 置「检测屏蔽黑名单, 结束」→ `BlacklistPlugin.resetBtnTip()`。

### 6.7 同步收藏演员 `async checkFavoriteActress()`（9591–9601）
- URL `${javDbUrl}/users/collection_actors`；`scrapeActorInfo` 递归翻页（`.pagination-next` 的 href，`new URL(href, javDbUrl)`）。
- 抓取 `#actors .actor-box a`：`title` 逗号切分为 `allName`；`starId` 取 href pathname 最后一段；`avatar` 取 `img[src]`；`.info` 文本含「無碼」→ `actressType = "uncensored"`，否则 `"censored"`；记录 `lastCheckTime/lastUpdateTime = null`。
- 结果 `addFavoriteActressList()` + `NewVideoPlugin.resetBtnTip()`；最后写 `lastCheckFavoriteActressTimeKey`，`#checkNewVideoMsg` 置「同步完成」。

### 6.8 新作品检测 `async checkNewVideo(isManual)`（9636–9685）
- 排序：`utils.genericSort(list, [{key: newVideoList.length, order:"desc"}, {key:"lastPublishTime", order:"desc"}])`。
- 时间闸门：`lastCheckNewVideoTimeKey` + `checkNewVideo_intervalTime`；单演员 `lastCheckTime` 同闸；停更 `checkNewVideo_ruleTime` 年跳过。
- 过滤集：`getTitleFilterKeyword()`、`getBlacklistCarList()` → `Set(carNum)`。
- 演员 URL：`${javDbUrl}/actors/${starId}?t=d`；`limitConcurrency` 内 `gmHttp.get` → `storageQueue.addTask(parsePage(...))`。
- 收尾：写 `lastCheckNewVideoTimeKey`、日志「检测最新作品---结束」、`#checkNewVideoMsg`「检测完毕」、`NewVideoPlugin.loadData()` + `resetBtnTip()`。

### 6.9 `async parsePage($dom, starId, name, filterKeywordList, filterActorActressCarNumList)`（9686–9717）
- 站点嗅探：`$dom.text().includes("javbus")` → `selectorType = "javbus"`，并移除 `.avatar-box` 的父节点（演员卡）。
- `movieList = $dom.find(getSelector(type).requestDomItemSelector)`；`nextPageLink = ...nextPageSelector` 的 href。
- 有下一页却 0 条目 → `clog.error` + `show.error("新作品检测-解析列表失败")` + `throw new Error("新作品检测-解析列表失败")`。
- 逐条 `getBoxCarInfo`：`!carNum` 跳过；`title.includes(kw) || carNum.startsWith(kw)` 或番号在黑名单 → 跳过；`lastPublishTime` 取首条有效。
- 与 `storageManager.getCarList()` 做差集 → `nonExistingCarNumList`；命中时日志 `检测出新作品, ${name}, 共N部`（`#f40`）。
- `updateFavoriteActress({starId, lastCheckTime: utils.getNowStr(), newVideoList, lastPublishTime})`。

### 6.10 `async checkOneNewVideo(actress)`（9718–9735）
单演员即时检测（面板"重新检测该演员"按钮用）：同样的过滤集、`/actors/${starId}?t=d`、`parsePage`、`NewVideoPlugin.loadData()`；失败只 toast 不抛。

---

## 7. Gfriends 头像数据源（9738–9870）

### 7.1 常量与全局态
- `CDN_SOURCES`（9738–9746）：
  1. `name: "jsDelivr (全球CDN)"`，`json: https://cdn.jsdelivr.net/gh/gfriends/gfriends/Filetree.json`，`base: https://cdn.jsdelivr.net/gh/gfriends/gfriends/Content/`；
  2. `name: "GitHub Raw (备用)"`，`json: https://raw.githubusercontent.com/gfriends/gfriends/master/Filetree.json`，`base: https://raw.githubusercontent.com/gfriends/gfriends/master/Content/`。
- `currentCdnIndex = parseInt(localStorage["jhs_img_cdn_index"] || "0", 10)`（9748）；越界（≥2 或 <0）归 0（9750）。
- `G_FRIENDS_JSON_URL` / `CDN_BASE_URL` 取当前源（9752）；`G_FRIENDS_DATA_CACHE` / `G_FRIENDS_AVATAR_MAP`（9794）。
- `STORE_NAME = "filetreeStore"`（9754）；`dbHelper`：IndexedDB **`"GfriendsAvatarDB"` 版本 `1`**，`onupgradeneeded` 建 objectStore `filetreeStore`；API `open()` / `get(key)`（出错 `resolve(null)`）/ `set(key, value)`。

### 7.2 `buildAvatarMap(rawData)`（9796–9819）
- 需 `rawData.Content`；双层遍历 公司名 → 文件名。
- 人名清洗：`fileName.replace(/\.jpg$/i, "").split("-")[0]`，前缀 `"AI-Fix-"` 去掉（`substring(7)`），key 小写 + trim。
- URL 拼接：`CDN_BASE_URL + encodeURIComponent(company) + "/" + encodeURIComponent(路径的 ? 前部分) + 原 queryString`（保留 `?` 之后的查询串）。
- 同名多图去重入数组。

### 7.3 `async searchActorAvatars(searchNames)`（9821–9870）
- `loading()` 遮罩包裹，`finally` 关闭。
- 三级缓存：内存（`G_FRIENDS_DATA_CACHE && G_FRIENDS_AVATAR_MAP`）→ IndexedDB `get("filetree_data")` → `fetch(G_FRIENDS_JSON_URL)`。
- `!response.ok` → `throw new Error("请求头像源失败: ${status}")`；成功后 `dbHelper.set("filetree_data", data)` 并 `clog.debug("载入头像数据源并写入缓存成功!")`，写失败 `show.error("头像数据源写入缓存失败，可能磁盘已满或其他权限问题。")`；解析失败 `throw new Error("解析头像数据源失败")`。
- 检索：`searchKeys` 小写 trim 去空；逐 key 命中即并入 `Set`，返回 `Array.from`。

---

## 8. `NewVideoPlugin`（9872–10228）· 新作品面板

### 8.1 字段与样式
- `currentPage = 1`、`pageSize = 30`（9875–9876）。
- `initCss()`（9882，超长单行）注入类名清单：
  - 容器：`#actress-card-container`（grid，`repeat(auto-fill, minmax(243px, 1fr))`，gap 20px，padding-bottom 20px / right 10px，背景 `#f9f9f9`，radius 5px，`overflow-y:auto`）、`#actress-pagination`（padding-top 10px，居中，`border-top:1px solid #ddd`）。
  - 卡片：`.actress-card`（白底、`1px solid #e0e0e0`、radius 8px、`0 4px 8px rgba(0,0,0,0.08)`、padding 15px、flex column、relative、overflow hidden）、`.actress-card:hover`（`0 8px 15px rgba(0,0,0,0.15)`）。
  - 文本：`.actress-card-name`（1.2em、bold、`#007bff`、margin-top 10px）、`.actress-card-allname`（0.9em、`#999`、`height:30px`、nowrap + ellipsis）。
  - 头像：`.actress-card-avatar`（100×100、radius 50%、`object-fit:contain`、`border:4px solid #f0f0f0`）。
  - 角标：`.card-tag`（absolute、top 15px、right -50px、width 150px、padding 5px 0、`#ff4757`、白字 14px bold、**`transform: rotate(45deg)`** 斜角丝带）、`.card-new-count-tag`（absolute、top 5px、14px bold、z-index 10）。
  - 按钮：`.card-btn`（44×44 圆形，新拟态 `linear-gradient(145deg,#e0e0e0 0%,#f7f7f7 100%)` + 双向外阴影 + `transition all .3s cubic-bezier(.25,.8,.25,1)`）、`.card-btn:hover`（inset 阴影 + `scale(0.97)` + `#e0e0e0`）。
  - 三个操作按钮色：`.btn-check-actress` `#4CAF50`/hover `#388E3C`；`.btn-edit-actress` `#FFC107`/`#FFB300`；`.btn-delete-actress` `#F44336`/`#D32F2F`。
  - `@media (max-width: 600px){ .page-number-btn{ display:none !important } }`。

### 8.2 统计与提示
- `async showNewVideoCount()`（9884）：累加所有演员 `newVideoList.length` → `#newVideoCount` 文本。
- `async resetBtnTip()`（9891）：向 `#checkFavoriteActress` / `#checkNewVideo` 写 `data-tip`（含上次时间与间隔小时数）。

### 8.3 `async openDialog()`（9896–9912）
- `layer.open({type: 1, title: '新作品检测 ❓'(data-tip="数据来源: 女优页面首页,含磁链分类"), scrollbar: false, area: utils.getResponsiveArea(["80%","90%"]), anim: -1})`。
- 内容根 `.newVideoToolBox`（flex column、height 100%、overflow hidden、padding 10px），子元素：
  - 工具条：`#checkFavoriteActress`（`a-danger`，`actressSvg`，文案「手动同步演员」）、`#checkNewVideo`（`a-warning`，`newSvg`，「手动检测最新作品」）、`#toSetting`（`a-info`，`settingSvg`，「配置」）、`#checkNewVideoMsg`（进度文本）。
  - 右侧：`#paramActressType`（选项 `all` 所有 / `uncensored` 无码 / `censored` 有码 / `""` 未知）、`#reLoad`（`a-normal`，`refreshSvg`，「刷新」）。
  - 主体：`#actress-card-container.jhs-scrollbar`、`#actress-pagination`。
- `success` 回调：`loadData()` + `bindClick()` + `utils.setupEscClose(index)`。

### 8.4 `bindClick()`（9913–9969）
- `#reLoad` → `loadData()` 并清空 `#checkNewVideoMsg`。
- `#toSetting` → `getBean("SettingPlugin").openSettingDialog("task-panel", cb)`，cb 里给 `#setting-checkFavoriteActress`、`#setting-checkNewVideo` 加 `border: 1px solid #f40` 高亮定位。
- `#checkFavoriteActress` → `utils.q({clientX, clientY+20}, "是否手动同步演员?", …)` → `navigator.locks.request(singleTaskKey, {ifAvailable:true})`；无锁 `show.error("当前有定时任务在后台执行中, 无法发起手动任务")`；未登录 `show.error("未登录JavDb, 同步失败")`；成功 `taskPlugin.checkFavoriteActress()` + `loadData()`。
- `#checkNewVideo` → 同上（文案「是否手动检测最新作品?」）→ `taskPlugin.checkNewVideo(true)`。
- `#paramActressType` change → `loadData()`。

### 8.5 `loadData()` / `async renderActressCards()`（9970–10049）
- `loadData`：`currentPage = 1` → `renderActressCards()`。
- 过滤：`#paramActressType` 非 `"all"` 时按 `actress.actressType === val` 过滤。
- 排序：`genericSort([{key: newVideoList.length, desc},{key:"lastPublishTime", desc}])`；分页 `slice(startIndex, endIndex)`；`totalPages = Math.ceil(total/pageSize)`。
- `checkNewVideo_ruleTime = await getSetting("checkNewVideo_ruleTime") || 8760`；`isUnCheck = !taskPlugin.isUnnecessaryCheck(lastPublishTime, ruleTime)`（即已停更）。
- 卡片模板要点：
  - `.actress-card[data-starId]`，`min-height: 370px`，停更时背景 `#d4cece`；
  - 头像 `data.avatar || "https://c0.jdbstatic.com/images/actor_unknow.jpg"`；
  - 详情链接 `${javDbUrl}/actors/${starId}?t=d`；
  - 类别徽章：`无码 / #4CAF50`、`有码 / #FF9800`、`未知 / #9E9E9E`；
  - 停更提示文案「停更{ruleTime/24/365}年以上, 下轮任务不再进行检测」，色 `#cc4444`；
  - 备注色 `#3765c5`；新作计数 `🔔 N`（有则 `#4CAF50`）；
  - 停更卡片的按钮样式覆盖 `background: linear-gradient(145deg, #e0e0e0 0%, #cabdbd 100%);box-shadow: none`；
  - 三个按钮 class：`.card-btn.btn-edit-actress`（`editSvg`）、`.btn-delete-actress`（`deleteSvg`）、`.btn-check-actress`（`checkSvg`），均带 `data-starId`。
- 事件绑定（每次渲染后 `off().on()`）：
  - `.btn-delete-actress`（10009）：`utils.q` 确认「是否取消收藏 {name}?」→ `POST ${javDbUrl}/actors/${starId}/uncollect`，头 `x-csrf-token` 取自 `document.querySelector("meta[name=csrf-token]").content`；**响应含 `"removeClass"` 才视为成功** → `removeFavoriteActress` + `loadData()`，否则 `show.error("移除失败")`。
  - `.btn-edit-actress`（10026）→ `editActress(actress)`；找不到记录 `show.error("未找到 starId 为 … 的女优记录。")`。
  - `.btn-check-actress`（10031）→ 抢 `singleTaskKey` 锁 → `taskPlugin.checkOneNewVideo(actress)`。
- 末尾 `renderPagination(...)` + `show.ok("加载完成")`。

### 8.6 `async editActress(actress)`（10050–10135）
- `layer.open({type:1, area:["500px","750px"], btn:["保存","取消"]})`，标题 `编辑女优: {name} ({starId})`。
- 表单控件 ID：`#edit-avatar-preview`（预览圆图 100×100）、`#edit-actress-avatar`（头像链接 input）、`#search-avatar-btn`（搜索头像）、`#select-cdn-btn`（选择 CDN 源）、`#edit-actress-name`（主名称）、`#edit-actress-allname`（别名 textarea）、`#actressType`（`""` 未知 / `censored` 有码 / `uncensored` 无码）、`#edit-actress-newvideolist`（最新作品 textarea）、`#edit-remark`（备注 textarea）。
- textarea 自适应高度：`height:auto` → `scrollHeight + 15 + "px"`。
- 头像链接 input 实时同步预览 `src`。
- `#select-cdn-btn`（10080）：渲染 `input[name="cdn-source"]` 单选（当前源 `checked`，jsDelivr 标注"(推荐)"）；确定时若 index 变化 → 写 `localStorage["jhs_img_cdn_index"]` → 重置 `G_FRIENDS_JSON_URL`、`CDN_BASE_URL`、清空 `G_FRIENDS_DATA_CACHE/G_FRIENDS_AVATAR_MAP` → `dbHelper.set("filetree_data", null)` → `show.ok("CDN 源已切换为: …")`。
- 保存校验：主名称为空 → `show.error("主名称不能为空")` 并 `return false`；别名/新作列表按 `/[\uff0c,]/`（中文逗号或英文逗号）切分 trim 去空；`updateFavoriteActress` 返回真值反而 `show.error("修改失败")`（原码逻辑如此），否则 `show.ok("女优 … 信息已更新")` + 重渲染 + 关闭。

### 8.7 `renderPagination(totalCount, totalPages)`（10136–10164）
- 0 页 → "共 0 条记录"。
- `totalPages > 5` 且非首页才出「首页」「尾页」；始终按需出「上一页」「下一页」。
- 页码窗口：`startPage = max(1, currentPage - Math.floor(2.5))`，`endPage = min(totalPages, startPage + 4)`，不足 5 个时向前补 `startPage = max(1, endPage - 4)`。
- 按钮 class：`pagination-btn`（底 `#f0f0f0`、`1px solid #ddd`、radius 4px）、页码额外 `page-number-btn`，当前页追加 `active` 且内联 `background:#007bff;color:white`。
- 尾部统计：`共 N 条记录 (第 x/y 页)`；点击 `.pagination-btn` 读 `data-page`，越界或同页忽略。

### 8.8 `async searchAvatar()`（10165–10227）
- 关键词：`#edit-actress-name` 前置 + 别名 `/[\uff0c,]/` 切分；为空 `show.error("请先填写女优主名称或别名进行搜索。")`。
- `loading("正在搜索头像...")` → `searchActorAvatars`；无结果 `show.error("未找到与 '…' 相关的头像。请检查名称。")`。
- 图片墙 DOM/类名：`#gfriends-image-list-container`（padding 15px、底色 `#f8f9fa`）、`#gfriends-prompt`（提示行）、`#gfriends-image-list`（flex wrap、gap 15px）、`.gfriends-image-item-wrapper`（160×225、radius 6px、hover 上浮 + 阴影）、`.gfriends-selectable-img`（`height:200px`、`object-fit:cover`、选中 `.is-selected` 边框 `#ff6347`）、`.gfriends-size-tag`（底部半透明黑条 `rgba(0,0,0,0.7)`、11px、白字）。
- 图片 `load` 时把 `naturalWidth x naturalHeight` 写入尺寸标签；`error` 时移除 wrapper、累加 `errorCount` 并更新提示「已移除 N 张错误图片，剩余 M 张」，全失败则 `show.error("所有搜索到的头像链接均已失效，无法选择。")` + 关层；`this.complete` 时立即补触发 load/error。
- 点击图片：回填 `#edit-actress-avatar` + `#edit-avatar-preview`，切换 `.is-selected`，`setTimeout(..., 150)` 后关层。
- 弹层：标题 `选择女优头像 (N 张)`，`area: utils.getResponsiveArea(["900px","85%"])`。

---

## 9. 全局 layer 补丁（10230–10252）

- `10230` `const originalLayerClose = layer.close;` → `10232` 重写：调用原方法后 `setTimeout(..., 10)` 统计 `.layui-layer-shade` 数量，>0 则 `document.documentElement.style.overflow = "hidden"`，否则清空（修复多层弹窗关闭后页面滚动锁死）。
- `10243` `const originalLayerOpen = layer.open;` → `10245` 重写：包装 `options.success`，先执行调用方原 success，再 `utils.setupEscClose(index)`，实现全局 ESC 关闭。
- 外部资源（10254–10259）：`toastify.min.css`（`toastify-js@1.12.0`）始终注入；`isJavDb || isJavBus` 时追加 `viewerjs@1.11.1/dist/viewer.min.css` 与 `tabulator-tables@6.3.1/dist/css/tabulator_semanticui.min.css`。

---

## 10. 插件注册表与启动流程（10261–10349）

### 10.1 注册表构造（10261–10328）
`const pluginManager = function(){ const pluginManager2 = new PluginManager; unsafeWindow.pluginManager = window.pluginManager = pluginManager2; ... return pluginManager2; }()` —— **IIFE 立即执行**，同时暴露到 `window` 与 `unsafeWindow`。

**JavDB 分支（32 个，按注册顺序）**
`ListPagePlugin` → `AutoPagePlugin` → `Fc2Plugin` → `FoldCategoryPlugin` → `ListPageButtonPlugin` → `HistoryPlugin` → `SettingPlugin` → `NavBarPlugin` → `HitShowPlugin` → `TOP250Plugin` → `CoverButtonPlugin` → `ImageRecognitionPlugin` → `Fc2By123AvPlugin` → `WangPan115MatchPlugin` → `DetailPagePlugin` → `ReviewPlugin` → `RelatedPlugin` → `DetailPageButtonPlugin` → `HighlightMagnetPlugin` → `PreviewVideoPlugin` → `FilterTitleKeywordPlugin` → `ActressInfoPlugin` → `OtherSitePlugin` → `WangPan115TaskPlugin` → `TranslatePlugin` → `WantAndWatchedVideosPlugin` → `MagnetHubPlugin` → `ScreenShotPlugin` → `BlacklistPlugin` → `FavoriteActressesPlugin` → `NewVideoPlugin` → `TaskPlugin`

**JavBus 分支（24 个，按注册顺序）**
`ListPagePlugin` → `ListPageButtonPlugin` → `SettingPlugin` → `HistoryPlugin` → `AutoPagePlugin` → `ImageRecognitionPlugin` → `BusNavBarPlugin` → `CoverButtonPlugin` → `WangPan115MatchPlugin` → `BusImgPlugin` → `BusDetailPagePlugin` → `DetailPageButtonPlugin` → `ReviewPlugin` → `FilterTitleKeywordPlugin` → `ActressInfoPlugin` → `HighlightMagnetPlugin` → `BusPreviewVideoPlugin` → `MagnetHubPlugin` → `ScreenShotPlugin` → `OtherSitePlugin` → `WangPan115TaskPlugin` → `TranslatePlugin` → `BlacklistPlugin` → `TaskPlugin`

**差异要点**
- JavDB 专有：`Fc2Plugin`、`FoldCategoryPlugin`、`NavBarPlugin`、`HitShowPlugin`、`TOP250Plugin`、`Fc2By123AvPlugin`、`DetailPagePlugin`、`RelatedPlugin`、`PreviewVideoPlugin`、`WantAndWatchedVideosPlugin`、`FavoriteActressesPlugin`、`NewVideoPlugin`。
- JavBus 专有：`BusNavBarPlugin`、`BusImgPlugin`、`BusDetailPagePlugin`、`BusPreviewVideoPlugin`（对应替换 NavBar/DetailPage/PreviewVideo）。
- 共有共享：ListPage/AutoPage/ListPageButton/Setting/History/ImageRecognition/CoverButton/WangPan115Match/WangPan115Task/DetailPageButton/Review/FilterTitleKeyword/ActressInfo/HighlightMagnet/MagnetHub/ScreenShot/OtherSite/Translate/Blacklist/Task。

**按 hostname 追加（10325–10326）**
- `hostname.includes("javtrailers")` → `JavTrailersPlugin`（`JavTrailersPlugin` 定义于 2804）。
- `hostname.includes("subtitlecat")` → `SubTitleCatPlugin`（2886）。二者与 JavDB/JavBus 分支互斥，可叠加注册。

### 10.2 启动调用顺序（10330–10349）
1. `10330` `pluginManager.processCss().then();` —— 遍历全部已注册插件，`initCss()` 结果经 `utils.insertStyle` 注入 `<style>`（`Promise.allSettled`，失败仅 `console.error`）。
2. `10332` `!async function(){ ... }()` 立即执行：
   1. `window.isDetailPage`：JavDb → `href.split("?")[0].includes("/v/")`；JavBus → `$("#magnet-table").length > 0`。
   2. `window.isListPage`：JavDb → `$(".movie-list").length > 0 || href.includes("search_advanced")`；JavBus → `$(".masonry > div .item").length > 0`。
   3. `window.isFc2Page`：`href.includes("search_advanced?type=3") || href.includes("search_advanced?type=100")`。
   4. `10345` JavDB 且 `document.cookie` 命中 `/(^|;)\s*locale\s*=\s*en\s*($|;)/i` → `show.error("请切换到中文语言下才可正常使用本脚本", {duration: -1})`（常驻错误提示）。
   5. `10348` `pluginManager.processPlugins().then();` —— 并发调用每个插件的 `handle()`（`allSettled`，单插件异常不影响整体）。文件以 `10349` `}();` 结束。

> 注意：`isDetailPage` / `isListPage` / `isFc2Page` 是**全局即时求值**的布尔量（挂在 window 上），后续插件均直接引用；脚本在 DOM 解析早期执行，因此列表页判定依赖宿主页面结构。

---

## 11. 本区间依赖的外部/内部支撑速查

| 名称 | 位置 | 关键点 |
|---|---|---|
| `PluginManager` | 2116 | `plugins = new Map`；`register` 按 `getName()` 存；`processCss`/`processPlugins` 均 `allSettled` |
| `BasePlugin` | 2179 | 内置 18 个 SVG 常量（setting/edit/delete/check/actress/new/refresh/blacklist/remove/copy/title/carNum/down/handle/site/video/screen/recoveryVideo）；`getPageInfo`、`getActressId`(/\/actors\/([^/?]+)/)、`getSelector`、`getBoxCarInfo`、`getBoxCarInfoList`、`checkDuplicateCarNumbers`（连续 ≥2 重复告警） |
| `getSelector(type)` | 2277 | javdb: `.movie-list` / `.movie-list .item` / `.cover img` / `.pagination-next`；javbus: `.masonry` / `.masonry .item:not(:has(.avatar-box))` / `.masonry .movie-box .photo-frame img` / `#waterfall .item` / `#next` |
| `AsyncQueue` | 3617 | `queue` 串行 then，`addTask` 出错 `clog.error`，`waitAllFinished` 返回 queue |
| `StorageManager` | 202 | `getSetting(attr, defaultVal)`（含 cacheSettingObj、数字/布尔自动转换）、`saveSetting(Item)`、收藏演员增删改查（485–570）、`getBlacklist`/`updateBlacklistItem`/`getBlacklistCarList`、`getTitleFilterKeyword`、`getCarList`、`importData` |
| `Utils` | 782 | `importResource` 825、`setupEscClose` 881、`loopDetector` 916（interval 20ms / timeout 1e4）、`q` 939、`getNowStr` 973、`formatDate` 979、`getHourDifference` 989、`getResponsiveArea` 1069（≥1200 用入参或 `["85%","90%"]`；≥768 `["70%","90%"]`；否则 `["95%","95%"]`）、`htmlTo$dom` 1083、`isHidden` 1106、`sleep` 1130（默认 1e3）、`genericSort` 1133（支持函数 key、日期自动识别、空值靠后） |
| `OtherSitePlugin.getJavDbUrl` | 3868 | 默认 `https://javdb.com`；同类：JavBus `https://www.javbus.com`、javtrailers `https://javtrailers.com`、123av `https://123av.com`、avgle `https://jav.rs`、supjav `https://supjav.com` |
| `window.loading` | 1409 | `.loading-container` / `.loading-animation` / `.loading-close-btn`（3e3ms 后才显形），返回 `{close}` |
| `senderChannel` | 1356 | `BroadcastChannel("jhs-channel")`，用于跨标签 `refresh` / 清理缓存广播 |
| 站点判定常量 | 82 | `isJavDb = href.includes("javdb")`；`isJavBus` 含 javbus/seejav/javsee/`bus` 或 `.hidden-xs[alt]`；`NO = "no"`、`YES = "yes"` |

---

## 12. 本区间存储键 / 设置项 / 正则 / URL 索引

**localStorage 键**
`jhs_translate`（翻译缓存，9437）、`jhs_img_cdn_index`（头像 CDN 源索引，9748/10096）、`jhs_time_checkFavoriteActress`、`jhs_time_checkBlacklist`、`jhs_time_checkNewVideo`（9463–9455）、`jhs_enabled_sites`（3882，外部站点启用列表）。

**IndexedDB**：库 `GfriendsAvatarDB` v1，store `filetreeStore`，缓存 key `filetree_data`。

**设置项（getSetting 键）**
`enable115Match`(NO)、`enableFavoriteActresses`(YES)、`translateTitle`(YES)、`enableVerticalModel`(NO)、`containerColumns`(5)、`savePath115`("云下载")、`checkConcurrencyCount`(2)、`checkRequestSleep`(100)、`enableCheckBlacklist`(YES)、`checkBlacklist_intervalTime`(12)、`checkBlacklist_ruleTime`(8760)、`enableCheckFavoriteActress`(YES)、`checkFavoriteActress_IntervalTime`(24)、`enableCheckNewVideo`(YES)、`checkNewVideo_intervalTime`(12)、`checkNewVideo_ruleTime`(8760)。

**正则**
- `/\/actors\/(\w+)\/(collect|uncollect)/`（9299，演员收藏/取消链接取 ID）
- `/^url\(["']?|["']?\)$/g`（9325，剥离 CSS url() 包装）
- `/fc2-(ppv-)?/g`（8862/8867，番号归一化）
- `/[\uff0c,]/`（10121/10166，中英文逗号切分）
- `/(^|;)\s*locale\s*=\s*en\s*($|;)/i`（10345，英文语种检测）
- `/\/actors\/([^/?]+)/`（2236，getActressId）

**接口 URL**
`https://115.com/web/lixian/?ct=lixian&ac=add_task_url`、`...&ac=task_lists`、`https://115.com/?ct=offline&ac=space&_={ts}`、`https://webapi.115.com/files/add`、`https://webapi.115.com/offine/downpath`、`https://webapi.115.com/files/search`、`https://115vod.com/?pickcode={pc}&share_id=0`、`https://115.com`（登录跳转）、`{javDbUrl}/users/collection_actors`、`{javDbUrl}/actors/{starId}?t=d`、`{javDbUrl}/actors/{starId}/uncollect`（POST + x-csrf-token）、`https://translate-pa.googleapis.com/v1/translate`、Gfriends 两条 CDN 基址。
