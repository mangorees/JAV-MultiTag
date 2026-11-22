# JAV-JHS.user.js 精读笔记 Part5 — 区间 L7201–L9000

> 文件：`D:\Software development\Tampermonkey Userscript\JAV-JHS\JAV-JHS.user.js`（共 10349 行）
> 本区间覆盖 11 个类的收尾/主体 + 2 个顶层工具函数。全部继承 `BasePlugin`（L2179），靠 `getBean(名字)` 拿兄弟插件、靠 `getSelector()` 拿站点选择器、靠 `getPageInfo()` / `getBoxCarInfo($box)` 拿番号等页面信息。

---

## 0. 区间内的全局约定（复述代码前必读）

- `YES = "yes"`、`NO = "no"`、`Status_FILTER = "filter"`、`Status_FAVORITE = "favorite"`、`Status_HAS_DOWN = "hasDown"`、`Status_HAS_WATCH = "hasWatch"`（L82）
- `isJavDb` / `isJavBus` / `isDetailPage` / `isListPage` / `currentHref` 全局布尔与字符串（L82）
- `qualityOptions` 全局画质表（L82，含 `id`/`quality`/`text`/`canSelect`；本节只用 `quality` 与 `text`）
- `selectDefaultQuality(list, intendedDefault)`（L2392）：命中即用；否则按 `qualityOptions` 倒序优先级挑第一个可用；再不行取 `list[0]`
- `getDmmVideo(carNum, showErrorMessages = true)`（L2569）：DMM 预览视频解析入口
- `gmHttp`（get/postForm/postFileFormData）、`utils`（q/alert/sleep/download/copyToClipboard/htmlTo$dom/isUrl/getUrlParam/setHrefParam/setUrlParam/getNowStr/formatDate/loopDetector/showImageViewer→`window.showImageViewer` L1501）、`storageManager`、`show`（ok/info/error/success/warn）、`clog`、`layer`、`Tabulator`、`loading()`
- `BasePlugin` 自带 SVG 图标字段：`copySvg` L2191、`titleSvg` L2192、`carNumSvg` L2193、`downSvg` L2194、`handleSvg` L2195、`siteSvg` L2196、`videoSvg` L2197、`screenSvg` L2198、`recoveryVideoSvg` L2199

---

## 1. SettingPlugin 收尾段（L7201–L7609）

### 1.1 `applyImageMode()` 尾部（L7197–L7209）
- L7200–7201：默认 `imgPosition = "100% 50% !important"`；若当前 URL 含 `/search_advanced?type=100` 改为 `"50% 50% !important"`。
- 竖屏分支（`enableVerticalModel === YES`）注入 `<style id="verticalImgStyle">`（L7202–7203）：
  - `.cover { min-height:350px; overflow:hidden; padding-top:142% }`、`.cover img { object-fit:cover; object-position:${imgPosition} }`
  - bus 专用 `.masonry .movie-box img { min-height:500px; object-fit:cover; object-position:top right }`
- 横屏分支（L7204–7207）：`.cover { min-height:auto; padding-top:67% }`、`object-fit:contain`、`object-position:50% 50%`；bus 侧 `min-height:auto; object-fit:contain; object-position:top`。同样使用 id `verticalImgStyle`（每次先 remove 再插入，L7198）。
- L7208：`isJavBus` 时调 `BusImgPlugin.logImageHeightsByRow()` 重排行高。

### 1.2 `bindClick()`（L7210–L7267）
| 触发器 | 行为 |
|---|---|
| `.side-menu-item` click（L7211） | 移除全部 `active` → 当前加 `active`；`.content-panel` 全 hide；按 `data("panel")` 显示 `#panelId`。若 panel 为 `cache-panel`：隐藏 `#saveBtn`、显示 `#clean-all`；否则相反 |
| `#importBtn` / `#exportBtn`（L7225-7226） | → `importData` / `exportData` |
| `#cleanJhsDataBtn`（L7227） | `utils.q` 二次确认（文案含 `<span style='color: #f40'>此操作不可逆, 请备份好数据</span>`）→ `storageManager.importData([])` → `show.ok("已清空数据, 即将刷新页面...")` → `utils.sleep(200)` → `location.reload()` |
| `#webdavBackupBtn` / `#webdavBackupListBtn`（L7235-7236） | → `backupDataByWebDav` / `backupListBtnByWebDav` |
| `#saveBtn`（L7237） | → `saveForm()` |
| `.clean-btn`（L7238） | `data("key")` 查 `this.cacheItems` 得文案；`localStorage.removeItem(key)`；`show.ok("<text> 清理成功")`；隐藏 `#cache-data-display`；**若 key === `jhs_dmm_video` 额外删 `jhs_other_site_dmm`** |
| `#clean-all`（L7245） | `cleanAllJhsLocalStorageCache()` + `show.ok("全部缓存已清理")` + 隐藏展示区 |
| `.view-btn`（L7250） | 显示 `#cache-data-display` 内 `<pre>`；有值则 `JSON.parse` 后 `JSON.stringify(v, null, 2)`，解析失败回退原文，无值显示 `"无数据"` |
| `#highlightedTagNumber` / `#highlightedTagColor` input（L7260–7266） | 内部函数 `updateBorder()`：把 `#highlightedTagLabel` 的 border 实时设为 `` `${width}px solid ${color}` ``（设置面板的实时预览） |

### 1.3 `async saveForm()`（L7268–L7340）
按 DOM 值批量写入 `settingObj`（`storageManager.getSetting()` 后逐字段覆盖，最后 `saveSetting`）：
- select 直取 `.val()`：`videoQuality`、`reviewCount`、`tagPosition`（rightTop/leftTop）、`movieShowType`（hide/visibility）、`waitCheckCount`（1–20）、`refresh_token`、`highlightedTagNumber`、`highlightedTagColor`、`checkConcurrencyCount`、`checkRequestSleep`、`enableCheckBlacklist`、`checkBlacklist_intervalTime`、`checkBlacklist_ruleTime`、`enableCheckFavoriteActress`、`checkFavoriteActress_IntervalTime`、`enableCheckNewVideo`、`checkNewVideo_intervalTime`、`checkNewVideo_ruleTime`、`httpTimeout`、`httpRetryCount`、`enableClog`、`clogMsgCount`、`webDavUrl`、`webDavUsername`、`webDavPassword`
- checkbox → YES/NO：`showWaitCheckBtn`（同步显隐 `#waitCheckBtn`）、`showWaitDownBtn`（显隐 `#waitDownBtn`）、`randomOpenWaitDown`、`enableTitleSelectFilter`、`enableFavoriteActresses`、`enableSaveActressCarInfo`、`enableScreenSvg`、`enableVideoSvg`、`enableHandleSvg`、`enableSiteSvg`、`enableCopySvg`、`enableImageHotKey`
- `enableClog === YES ? clog.show() : clog.hide()`（L7296）
- 8 个站点根域名统一 `.replace(/\/$/, "")` 去尾斜杠：`missAvUrl`、`jableUrl`、`avgleUrl`、`javTrailersUrl`、`av123Url`、`javDbUrl`、`javBusUrl`、`supJavUrl`（L7301–7308）
- 快捷键批量：`$("#hotkey-panel [id]")` 映射 `el.id` 为 key，值取 `$("#id").val()`（L7317–7319）
- 关键词两轮（L7322–7333）：`#reviewKeywordContainer .keyword-label` → `saveReviewFilterKeyword(list)`；`#filterKeywordContainer .keyword-label` → `saveTitleFilterKeyword(list)`。清洗链：`.replace("×","").replace(/[\r\n]+/g," ").replace(/\s{2,}/g," ").trim()`
- 收尾：`show.ok("保存成功")` → `window.refresh()`（L1358）→ `NewVideoPlugin?.resetBtnTip()` → `BlacklistPlugin.resetBtnTip()` + `reloadTable()`

### 1.4 屏蔽词标签
- `addLabelTag(containerId, keyword)`（L7341–L7358）：默认 `color = "#333"`；若 `/^[a-z]{2,}-/i.test(keyword) && isJavDb` → `color = "#3477ad"` 且生成 `<a>`（`href="/video_codes/${keyword.replace("-","")}"`、`target="_blank"`），否则生成 `<div>`；两者共同点：`class="keyword-label"`、`data-keyword`、`style="background-color: #cbd5e1; color: …"`、内含 `<span class="keyword-remove">×</span>`。删除：`.keyword-remove` click → `stopPropagation/preventDefault` → 取 `data-keyword.split(" ")[0]` → `utils.q(event, "是否移除屏蔽词  X?")` → `$targetEl.parent().remove()`。
- `addKeyword(event, containerId)`（L7359–L7366）：读 `${containerId} .keyword-input` 值 trim，非空则 `addLabelTag` 并清空输入。

### 1.5 导入 / 导出 / WebDAV
- `importData()`（L7367–L7406）：动态建 `<input type="file" accept=".json">` 追加到 body 并 `click()`，`setTimeout(…, 1e3)` 移除；`FileReader.readAsText` → `JSON.parse` → `layer.confirm("确定是否要覆盖导入？", {icon:3, title:"确认覆盖", btn:["确定","取消"]})` → `storageManager.importData(json)` → `show.ok("数据导入成功")` → `layer.close(index)` → `location.reload()`。异常：`show.error("导入失败：文件内容不是有效的JSON格式 " + err)`；`reader.onerror` → `"读取文件时出错"`。
- `async backupDataByWebDav(event)`（L7407–L7434）：三道前置校验（url / username / password 为空分别 `show.error("请填写webDav服务地址并保存后, 再试此功能")` 等并 return）；`fileName = utils.getNowStr("_","_") + ".json"`；内容 `JSON.stringify(await storageManager.exportData())`；`new WebDavApi(url, user, pwd).backup(this.folderName, fileName, content)`；`folderName` 固定为 **`"JHS-数据备份"`**（L6810）；`show.ok("备份完成")`，catch → `show.error(e.toString())`，finally `loadObj.close()`。
- `async backupListBtnByWebDav(event)`（L7435–L7461）：同样三道校验；`webDavApi.getBackupList(this.folderName)` → `openFileListDialog(fileList, webDavApi, "WebDav")`。
- `openFileListDialog(fileList, api, apiType)`（L7462–L7594）：`layer.open({type:1, title: apiType + "备份文件", area:["800px","70%"], anim:-1})`，内容仅 `<div id="table-container">`；在 `success` 里用 `Tabulator` 渲染：
  - 选项：`layout:"fitColumns"`、`placeholder:"暂无数据"`、`virtualDom:true`、`responsiveLayout:"collapse"`、`responsiveLayoutCollapse:true`、`columnDefaults:{headerHozAlign:"center", hozAlign:"center"}`、`locale:"zh-cn"`
  - 列：`文件名(name, width 200, responsive 0)`；`文件大小(size, responsive 1, 单位表 ["B","KB","MB","GB","TB","PB"]，循环 /1024，整数 toFixed(0) 否则 toFixed(2))`；`备份日期(createTime, responsive 2, utils.getNowStr("-", ":", createTime))`；`操作(minWidth 250, responsive 0)` 渲染 `.a-danger 删除` / `.a-primary 下载` / `.a-success 导入`
  - 三按钮行为：删除→`utils.q`→`api.deleteFile(item.fileId)`→`getBackupList`→`tableObj.replaceData`→`utils.alert(e,"删除成功")`；下载→`api.getFileContent(fileId)`→`utils.download(content, item.name)`；导入→`layer.confirm`→`getFileContent`→`JSON.parse`→`storageManager.importData`→`show.ok("导入成功!")`→`location.reload()`
  - 分页 i18n 覆盖：`first/last/prev/next/all/page_size` 中文文案
- `async exportData(event)`（L7595–L7604）：`JSON.stringify(await storageManager.exportData())`，文件名 `` `${utils.getNowStr("_","_")}.json` ``，`utils.download`，`show.ok("数据导出成功")`。
- `cleanAllJhsLocalStorageCache()`（L7605–L7608）：遍历 `this.cacheItems` 逐个 `removeItem`，再删 `jhs_other_site_dmm`。
- `cacheItems`（L6811–6835）6 项：`jhs_dmm_video`(🎥 预览视频缓存)、`jhs_other_site`(🌍 第三方站点缓存)、`jhs_screenShot`(🖼️ 缩略图缓存)、`jhs_translate`(🆎 标题翻译)、`jhs_actress_info`(👩 演员信息)、`jhs_score_info`(⭐ Top250|热播 评分数据)。

---

## 2. L7611 `BusPreviewVideoPlugin` — JavBus 详情页预览视频弹窗

- `getName()` → `"BusPreviewVideoPlugin"`（L7612）
- `async initCss()`（L7615–7617）注入 CSS（无 `<style>` 包裹，由框架统一包裹）：
  - `.bus-preview-modal`：`fixed`、`inset 0`、`rgba(0,0,0,0.95)`、**`z-index: 12345699`**、flex 居中、`opacity:0`、`visibility:hidden`、`transition: opacity 0.2s ease`
  - `.bus-preview-modal.is-open`：`opacity:1; visibility:visible`
  - `.bus-preview-modal-content`：`max-width/max-height 95%`、column flex、`gap:15px`
  - `.video-player-wrapper`：**`width:80vw`、`max-height:85vh`、`aspect-ratio:16/9`**、黑底
  - `.video-player-wrapper #preview-video`：绝对定位铺满
  - `.video-control-box`：row、居中、wrap、`gap:10px`、`padding:10px 0`
  - `.video-control-btn`：`min-width:80px`、`padding:6px 12px`、`rgba(255,255,255,0.2)` 底、`rgba(255,255,255,0.5)` 边框、`radius 4px`、`font-size 14px`；`:hover` 底色 0.4；`.active` → `background:#1890ff`、`border:#096dd9`、bold
- `initModal()`（L7618–7629）：`$("#bus-preview-modal").length === 0` 时向 body 追加骨架（`#bus-preview-modal.bus-preview-modal > .bus-preview-modal-content`）；绑定：点 modal 且 `e.target.id === "bus-preview-modal"`（点遮罩）→ `closeVideoModal()`；`$(document).keydown` 里 `Escape` 且已 open → 关闭。
- `closeVideoModal()`（L7630–7634）：`#preview-video` 存在则 `pause()`，然后 `removeClass("is-open")`。
- `async handle()`（L7635–7655）：仅详情页。`initModal()`；取 `#sample-waterfall .sample-box .photo-frame img:first` 的 `src` 作封面；`prepend` 一个 `<a class="preview-video-container sample-box">`，内部 `.photo-frame`（`position:relative`）+ `img.video-cover` + `.play-icon`（绝对居中、`color:white`、`font-size:40px`、`text-shadow:0 0 10px rgba(0,0,0,0.5)`、字符 `▶`）。若设置 `enableLoadPreviewVideo` 默认 `"yes"` 则**后台预热** `getDmmVideo(carNum, false)`（不报错）。点击处理用 `isHandlingVideo` 互斥，重复点提示 `"正在加载中, 勿重复点击"`；URL 含 `autoPlay=1` 时自动 `trigger("click")`。
- `async handleVideo()`（L7656–L7674）：若 `#preview-video` 已存在 → 打开弹窗并 `play()`（catch 仅 `console.warn("尝试播放失败 (可能被浏览器阻止):", e)`）；否则 `getDmmVideo(carNum)`，键数 > 0 → `createVideoPlayerAndControls` 后播放，播放器没建出来 → `show.error("视频播放器创建失败。")`；无数据 → `show.error("未找到可用的视频源。")`。
- `async createVideoPlayerAndControls(dmmVideoMap, $container)`（L7675–7713）：
  - `defaultVideoQuality = selectDefaultQuality(Object.keys(dmmVideoMap), await storageManager.getSetting("videoQuality"))`
  - 写入 `.video-player-wrapper > video#preview-video[controls, playsinline] > source[src]`，外加空 `.video-control-box`
  - 静音记忆键 **`jhs_videoMuted`**：`videoEl.muted = !jhs_videoMuted || "yes" === jhs_videoMuted`（无值默认静音）；`volumechange` 时写 `"yes"/"no"`（L7682–7686）
  - 按钮生成：遍历 `qualityOptions`，只渲染 `dmmVideoMap[option.quality]` 存在的项，`<button class="video-control-btn[ active]" data-quality data-video-src>`
  - 切画质（事件委托 `.video-control-btn`）：已是 `active` 直接 return；换 `source.src` → 记录 `currentTime` → `videoEl.load()` → 回填 `currentTime` → `play()` → 切换 `active`；异常 `console.error("切换画质失败:", error)`

---

## 3. L7716 `ImageRecognitionPlugin` — 以图识图

- 构造（L7717–7733）：`siteList` 3 项（`{name,url,ico}`）：
  1. `Google旧版` → `https://www.google.com/searchbyimage?image_url={占位符}&client=firefox-b-d`，ico `https://www.google.com/favicon.ico`
  2. `Google` → `https://lens.google.com/uploadbyurl?url={占位符}`，ico 同上
  3. `Yandex` → `https://yandex.ru/images/search?rpt=imageview&url={占位符}`，ico `https://yandex.ru/favicon.ico`
  `isUploading = false`（上传互斥锁）
- `async initCss()`（L7737–7739）类/ID 清单：`#upload-area`（`2px dashed #85af68`、radius 8、padding 40、`#f9f9f9`；`:hover` → `#76b947`/`#f0f0f0`）、`#upload-area.highlight`（`#2196F3`/`#e3f2fd`）、`#select-image-btn`（`#4CAF50`，hover `#45a049`）、`#handle-btn`（`#2196F3`）、`#cancel-btn`（`#f44336`）、`.search-img-site-btns-container`（flex/wrap/gap 10）、`.search-img-site-btn`（`#f5f5f5`、`1px solid #ddd`、hover `#e0e0e0` + `translateY(-2px)` + `0 2px 5px rgba(0,0,0,0.1)`）、其内 `img` 16×16。
- `open(onOpenFun)`（L7740–7754）：`layer.open({type:1, title:"以图识图"})`；内容含 `#upload-area`（说明文案：拖拽 / 按钮 / **Ctrl+V 粘贴图片或图片URL**、`#select-image-btn`、隐藏 `#image-file[accept=image/*]`）、隐藏的 `#url-input-container > #image-url`、`#preview-area > #preview-image`（`max-height:300px`）+ `#action-btns`（`#handle-btn 搜索图片`、`#cancel-btn 取消`）+ `#search-results`（`#openAll 全部打开` + `#search-img-site-btns-container`）；`area` = 移动端 `utils.getResponsiveArea()` else `["40%","80%"]`；`success` → `initEventListeners()` + 回调；`end` → `$(document).off("paste.searchImg")`。
- `initEventListeners()`（L7755–7840）：
  - `dragover`（preventDefault + 加 `highlight`）/`dragleave`/`drop`（取 `dataTransfer.files[0]` → `handleImageFile` + `resetSearchUI`）
  - `#select-image-btn` → 触发 `#image-file` click；`change` → `handleImageFile`
  - `document` 上命名空间事件 **`paste.searchImg`**：先遍历 `clipboardData.items` 找 `type.indexOf("image") !== -1` → `getAsFile()`；否则取 `getData("text")`，`utils.isUrl(text)` 成立则显示 URL 框、回填、预览
  - `#handle-btn`：`isUploading` 守卫 → `searchByImage(imageSrc)` → 隐藏 `#action-btns`、显示 `#search-results`、清空站点容器；读 **localStorage `jhs_selectedSites`**（默认 `"{}"`）决定每个站点 checkbox 是否勾选（`!1 !== selectedSites[name]`，即默认勾选）；生成 `<a href class="search-img-site-btn" target="_blank" title>` + `input.site-checkbox[data-site-name]` + `<img ico>` + `<span>name</span>`，URL 用 `encodeURIComponent(imgUrl)` 替换 `{占位符}`；`change` 委托持久化该 JSON
  - `#cancel-btn`：隐预览/URL 框、清空 file 与 url
  - `#image-url` change：`utils.isUrl` 成立才设预览
  - `#openAll`：遍历 `.search-img-site-btn`，仅 `:checked` 的 `window.open(href)`
- `resetSearchUI()`（L7841–7845）：显示 `#action-btns`、隐藏 `#search-results`、隐藏并 `empty()` 站点容器。
- `handleImageFile(file)`（L7846–7860）：`file.type.match("image.*")` 不成立 → `show.info("请选择图片文件")`；`FileReader.readAsDataURL` → 设为 `#preview-image.src`、显示预览、隐藏 URL 框，**随后自动 `$("#handle-btn")[0].click()`**（选图即自动搜索）。
- `async searchByImage(imageSrc)`（L7861–L7900）：`loading()`；`data:` 开头的 base64 → 内联异步 IIFE 上传 Imgur：
  - 正则 `/^data:(.+);base64,(.+)$/`，失败抛 `"无效的Base64图片数据"`
  - `atob` → 逐字节 `charCodeAt` → `Uint8Array` → `Blob({type: mimeType})` → `FormData.append("image", blob)`
  - `POST https://api.imgur.com/3/image`，头 **`Authorization: "Client-ID d70305e7c3ac5c6"`**
  - 成功返回 `data.data.link`，否则抛 `data.data?.error || "上传到Imgur失败"`
  - 上传结果为假 → `show.error("上传到失败")`（原文如此）并 return
  - catch → `show.error(\`搜索失败: ${error.message}\`)`；finally 关 loading。**注意**：本函数只返回图片 URL，不发起识图请求（识图由站外页面完成）。

---

## 4. L7903 `BusNavBarPlugin` — 导航栏"识图"入口

- `handle()`（L7907–7912）：向 `#navbar > div > div > span` 追加 `<button class="btn btn-default" id="search-img-btn" style="color: #0d9488">识图</button>`；点击 → `getBean("ImageRecognitionPlugin").open()`。

---

## 5. L7915 `RelatedPlugin` — JavDB "相关清单"

- 字段：`floorIndex = 1`（楼层号，L7918）、`isInit = false`（L7919）
- `async showRelated($eleBox, movieId)`（L7924–7952）：读 `enableLoadRelated`（默认 `NO`）；有 `movieId` 时在 `$eleBox` 追加一条"分隔线 + 标题 + 折叠按钮"：
  - 两侧 `flex:1; height:1px; background:linear-gradient(to right, transparent, #999, transparent)` 伪分隔线；中间文字 `相关清单`；右侧 `#relatedFold`（`color:#1890ff`）内 `.toggle-text`（折叠/展开）与 `.toggle-icon`（▲/▼）
  - 点击 `#relatedFold`：切文案与箭头；展开时 show `#relatedContainer`/`#relatedFooter`，首次（`!isInit`）调 `fetchAndDisplayRelateds` 并置 `isInit`，并把 `enableLoadRelated` 存为 `YES`；折叠时 hide 并存 `NO`
  - 追加空 `#relatedContainer`、`#relatedFooter`；初始 `enableLoadRelated === YES` 则直接拉取
  - 无 movieId → `show.error("未传入movieId")`
- `async fetchAndDisplayRelateds(movieId)`（L7953–L7996）：
  - 先插 `#relatedLoading`（"获取清单中..."，`#ffffff` 底、`margin-left:-10px`），finally 移除
  - 数据源 `javDbApi.related(movieId, 1, 20)`——**每页 20 条**
  - 成功且非空：`displayRelateds`；若恰好 20 条，footer 渲染 `#loadMoreRelateds`（`#e1f5fe` 底、`#0277bd` 字、bold、radius 4）与隐藏的 `#relatedEnd`（"已加载全部清单"）；点击："加载中..." + `prop("disabled", true)` → `currentPage++` → `related(movieId, currentPage, 20)`；请求失败 finally 文案变 `"加载失败, 请点击重试"` 并解禁；返回条数 < 20 → 移除按钮、显示 `#relatedEnd`，否则恢复 "加载更多清单"
  - 非 20 条 → 直接显示"已加载全部清单"；空数组 → "无清单"
  - 请求异常（`dataList === null`）→ 渲染"获取清单失败 + `#retryFetchRelateds 重试`"，点击移除自身并递归重取
- `displayRelateds(dataList, $container)`（L7997–L8002）：每条 `div.item.columns.is-desktop`（`margin-left:-10px`、`#ffffff`、`word-break:break-word`、relative），右上角绝对定位 `#${floorIndex++}`，右下角 `创建时间: ${item.createTime}`；标题链接 `/lists/${item.relatedId}`（`#2e8abb`，新窗口）；`视频个数: movieCount`、`收藏次数: collectionCount 被查看次数: viewCount`。

---

## 6. L8005 `WantAndWatchedVideosPlugin` — JavDB 想看/看过批量导入

- 字段 `currentPage = 1`（L8008）
- `async handle()`（L8013–8026）：URL 含 `/want_watch_videos` → `$("h3")` 追加 `a.a-primary#wantWatchBtn` "导入至 JHS"，点击导入为 **`Status_FAVORITE`**，确认文案 `"是否将 想看的影片 导入到 鉴定记录-收藏?"`；URL 含 `/watched_videos` → `a.a-success` 同名按钮，导入为 **`Status_HAS_WATCH`**，文案 `"是否将 看过的影片 导入到 鉴定记录-已观看?"`（两处 id 同为 `wantWatchBtn`）
- `importWantWatchVideos(event, title, statusType)`（L8027–8041）：`currentPage = utils.getUrlParam(currentHref,"page") || 1`；确认文案追加 `<span style='color: #f40'>执行此功能前请记得备份数据</span>`；若当前页 > 1 再追加 `<strong style="color: #2196F3;">是否从当前页面 (第N页) 开始追加导入？</strong>`；`utils.q` → `loading()` → `parseMovieList(statusType)`
- `async parseMovieList(statusType, $dom)`（L8042–8078）——递归翻页爬取：
  1. `container = $dom || $("body")`；`movieList = container.find(getSelector().itemSelector)`；`nextPageLink = container.find(".pagination-next").attr("href")`
  2. 列表空 → `show.success("导入结束!")` return
  3. `show.info(\`正在处理第 ${currentPage} 页...\`)`；`storageManager.getCarList()` → `Set(carNum)` 去重
  4. 逐条：`href = item.find("a").attr("href")`、`publishTime = item.find(".meta").text().trim()`、`carNum = item.find(".video-title strong").text().trim()` → `this._formatWesternCar(carNum, publishTime)`（L2330，西片番号格式化）；三者齐全且不在集合内才 push `{carNum, url, names: null, actionType: statusType, publishTime}`
  5. `saveCarList(records)`；`clog.log(\`第 N 页：成功写入 X 条\`)`；`currentPage++`
  6. `nextUrl = nextPageLink || utils.setUrlParam(currentHref, "page", currentPage)`；**`await sleep(200)`** 限速；`gmHttp.get(nextUrl)` → `utils.htmlTo$dom` → 递归
  7. 异常仅 `clog.error`，不中断外层

---

## 7. L8081 `CoverButtonPlugin` — 列表页封面上的 SVG 快捷按钮组（本区间最重的一块）

### 7.1 CSS（L8085–8087）
覆盖的视觉行为：让 `.box .tags` 两端对齐容纳工具条；`.tool-box span` 默认 `opacity:.3`、hover 变 1（图标弱化）；`isJavBus` 时 `.tool-box .icon, .setting-label .icon {height:24px;width:24px}`；`.tool-box svg path {fill:blue}`，`[data-theme="dark"]` 下改白，深色主题里 `.copySvg .more-tools svg path` 改黑；弹性动画 `@keyframes elasticIn`（0.8→1.1→0.95→1，`0.2s ease-out forwards`）、`elasticOut`（1→1.05→0.8 透明度归零，`0.2s ease-in forwards`）；视频加载态 `.loading {opacity:.7; filter:blur(1px)}`、`.loading-spinner`（40×40、`3px solid rgba(255,255,255,.3)`、`border-top-color:#fff`、`1s ease-in-out infinite`、`z-index:20`）+ `@keyframes spin`。

### 7.2 注入入口
- `handle()`（L8088–8093）：`window.isListPage` 才 `addSvgBtn()` 后 `bindClick()`
- `async addSvgBtn()`（L8094–8106）：遍历 `getSelector().itemSelector`；已有 `.tool-box` 则跳过。两套 DOM：
  - **JavDB**：追加到 `.tags`，`display:flex`、`margin-left:auto`。结构：`span.screenSvg`(title 长缩略图) → `span.videoSvg`(title 播放视频) → `div.more-tools-container.handleSvg`(title 鉴定处理，内含 `.more-tools` 四个 `a.menu-btn`) → `div.more-tools-container.siteSvg`(title 第三方网站) → `div.more-tools-container.copySvg`(title 复制按钮)
  - **JavBus**：若有 `.avatar-box` 直接 return；追加到 `.photo-info`（`justify-content:flex-end`）；`copySvg` 的 `.more-tools` 加 `max-width:44px; text-align:center`
  - 菜单按钮色值：`hasWatchBtn #d7a80c 🔍 已观看`、`hasDownBtn #7bc73b 📥️ 已下载`、`favoriteBtn #25b1dc ⭐ 收藏`、`filterBtn #de3333 🚫 屏蔽`；`site-btn` 全部 `#71bb59`，分别为 `site-jable Jable`、`site-avgle Avgle`、`site-miss-av MissAv`、`site-123-av 123Av`
  - `.more-tools` 默认 `display:none`、绝对定位 `bottom:33px; right:-30px; z-index:10`
  - `copySvg` 菜单内：`span.carNumSvg`(复制番号)、`span.titleSvg`(复制标题)、`span.downSvg`(下载封面)，`background:white; box-shadow:0 2px 8px rgba(0,0,0,0.15); border-radius:20px`
  - 结束调 `enableSvgBtn()`
- `async enableSvgBtn()`（L8107–8127）：读设置并解构默认值 `enableScreenSvg/enableVideoSvg/enableHandleSvg/enableSiteSvg/enableCopySvg = YES`；配对 `[.screenSvg, .videoSvg, .handleSvg, .siteSvg, .copySvg]` → `$(selector).toggle(enabled === YES)`。

### 7.3 `async bindClick()`（L8128–8214）
1. `.more-tools-container` click：先对所有 `.more-tools` 做 `stop(true,true).removeClass("elastic-in").addClass("elastic-out").hide()`（排除当前），再按可见性在 `elastic-in`/`elastic-out` 间切换当前菜单。
2. `document` click：`closest(".more-tools-container")` 为空则全关（点外部收起）。
3. `.videoSvg` click（L8140–8159）：先把所有 `title !== "播放视频"` 的 `.videoSvg` 复位（`showImg` + 还原图标与 title），再对当前 `.item`：title 为 `"播放视频"` → 换 `recoveryVideoSvg`、title 改 `"切回封面"`、`getBoxCarInfo` 取 `carNum`、找 `<img>`（没有则 `show.error("没有找到图片")`）、`showVideo(...)`。
4. `.screenSvg` click（L8160–8176）：`loading()`；`carNum.replace("FC2-","")`；`ScreenShotPlugin.getScreenshot(carNum)` → `showImageViewer(imgUrl)`；异常 `console.error("图片预览出错:", error)` + `show.error("图片预览出错:" + error)`；**注意 `loadObj.close()` 在 try 与 finally 中各调一次**。
5. `.filterBtn, .favoriteBtn, .hasDownBtn, .hasWatchBtn`（L8177–8194）：取 `{carNum, url, publishTime}`；内部 `handleAction(status)` = `ListPagePlugin.parseActressName(url)` → `storageManager.saveCar({carNum, url, names, actionType, publishTime})` → `window.refresh()` → `show.ok("操作成功")`；屏蔽先 `utils.q(event, \`是否屏蔽${carNum}?\`)`，其余直接执行；末尾收起菜单。
6. 预取四个外站根域名（L8195）：`OtherSitePlugin.getMissAvUrl/getjableUrl/getAvgleUrl/getAv123Url`。
7. `.site-jable, .site-avgle, .site-miss-av, .site-123-av`（L8196–8205）：URL 模板——`jable → ${jableUrl}/search/${carNum}/`、`avgle → ${avgleUrl}/vod/search.html?wd=${carNum}`、`miss-av → ${missAvUrl}/search/${carNum}`、`123-av → ${av123Url}/ja/search?keyword=${carNum}`；`ctrlKey||metaKey` → `GM_openInTab(url, {insert: 0})`（后台标签），否则 `window.open(url)`。
8. `.titleSvg, .carNumSvg, .downSvg`（L8206–8213）：`titleSvg` → `utils.copyToClipboard("标题", title)`；`carNumSvg` → `utils.copyToClipboard("番号", carNum)`；`downSvg` → `fetch(img.src).then(blob)` → `utils.download(blob, carNum + " " + title + ".jpg")`；img 选择器 `isJavBus ? ".photo-frame img" : ".cover img"`。

### 7.4 内联视频预览
- `showImg($svgElement, $img, carNum)`（L8215–8225）：复位图标/title 为 `播放视频`；`#${carNum}_preview_video` 存在则 `pause()` 并隐藏其父；`$img.show()`、移除 `loading` 类、删掉紧邻的 `.loading-spinner`。
- `async showVideo($svgElement, $img, carNum)`（L8226–8257）：
  - 已存在 `#${carNum}_preview_video` → 显示父容器、`play()`、隐藏 img 并 return（不重复请求）
  - 否则 img 加 `.loading`，`after('<div class="loading-spinner">')`；`poster = img.src`；`getDmmVideo(carNum)` 为空 → `show.error("未解析到视频")` + 复位
  - 画质同 §2：`selectDefaultQuality(Object.keys(map), setting.videoQuality)`
  - JavDB：外层 `div`（absolute 铺满、`z-index:10`、`overflow:hidden`、flex 居中）；JavBus：简化 `div > video`。`<video src poster id controls loop muted playsinline style="max-height:100%;max-width:100%;object-fit:contain">`
  - 挂到 img 的父节点，隐藏 img、清 loading 与 spinner；`load()` → **`muted = false`**（列表页内联播放强制开声）→ `play()` → `trigger("focus")`

---

## 8. L8260 `Fc2By123AvPlugin` — 把 123Av 的 FC2 列表接管成 JavDB 风格页面

- 构造（L8261–8269）：`$contentBox = $(".section .container")`；`urlParams = new URLSearchParams(location.search)`；`sortVal = get("sort") || "release_date"`；`currentPage = page ? parseInt(page) : 1`；`maxPage = null`；`keyword = get("keyword") || null`
- `async getBaseUrl()`（L8273–8276）：`OtherSitePlugin.getAv123Url() + "/ja"`
- `handle()`（L8277–8284）：
  - 导航插入：`#navbar-menu-hero > div > div:nth-child(1) > div > a:nth-child(4)` 之后加 `<a class="navbar-item" href="/search_advanced?type=100&released_start=2099-09">123Av-Fc2</a>`
  - 标签页插入：`.tabs li:contains("FC2")` 之后加 `<li><a href="/search_advanced?type=100&released_start=2099-09"><span>123Av-Fc2</span></a></li>`
  - URL 含 `/search_advanced?type=100` → `hookPage()` + `handleQuery()`
- `hookPage()`（L8285–8352）：
  - `h2.section-title` 首个文本节点 `replaceWith("123Av")`，`marginBottom:0`；追加搜索框容器（`margin-left:100px; width:400px`）含 `#search-123av-keyword`（placeholder `搜索123Av Fc2ppv内容`）、`#search-123av-btn.a-primary 搜索`、`#clear-123av-btn.a-info 重置`
  - 搜索：非空 → 记 `this.keyword`、`utils.setHrefParam("keyword", kw)`、`handleQuery()`；重置：清空、keyword 置空、显示 `.page-box`/`.tool-box`、再 `handleQuery()`
  - 清场：移除 `.empty-message`、`#foldCategoryBtn`、`.section .container .box`、`#sort-toggle-btn`
  - 重建三块：`.tool-box`、`.movie-list.h.cols-4.vcols-8`、`.page-box`
  - 排序条 `#conditionBox > .buttons.has-addons`，8 个 `a.button.is-small[data-sort]`（`padding:18px 18px !important`）：`release_date 发布日期`、`recent_update 最近更新`、`trending 热门`、`most_viewed_today 今天最多观看`、`most_viewed_week 本周最多观看`、`most_viewed_month 本月最多观看`、`most_viewed 最多观看`、`most_favourited 最受欢迎`；当前 `sortVal` 加 `.is-info`；同步 `setHrefParam("sort")`、`setHrefParam("page")`；点击切换 `is-info` 并重查
  - 分页骨架：`.page-box > nav.pagination`（`a.pagination-previous 上一页`、`ul.pagination-list`、`a.pagination-next 下一页`）；`.pagination-link` 点击 → `currentPage = parseInt(data("page"))` → 同步 URL → `renderPagination()` + `handleQuery()`；上一页要求 `>1`、下一页要求 `< maxPage`
- `renderPagination()`（L8353–8370）：`startPage = max(1, cur-2)`、`endPage = min(maxPage, cur+2)`；`cur<=3` → `endPage = min(6, maxPage)`；`cur >= maxPage-2` → `startPage = max(maxPage-5, 1)`。首尾页固定按钮 + 中间省略号 `.pagination-ellipsis`（`…`），当前页加 `.is-current`。
- `async handleQuery()`（L8371–8424）：
  - **双页翻页策略**：123Av 每页 10 条而本页展示 20 条 → `pagesToFetch = currentPage === 1 ? [1,2] : [2*currentPage-1, 2*currentPage]`；有 keyword 时降为 `[1]` 并隐藏 `.page-box`/`.tool-box`
  - URL：`${baseUrl}/makers/fc2?sort=${sortVal}&page=${page}`；keyword 模式 `${baseUrl}/search?keyword=${keyword}`；`Promise.all`
  - 解析 `main .grid .card`：`img = .card__img[src]`；`link = .card__link[href]`，若以 `/ja` 开头去掉；`href = baseUrl + (以"/"开头?原样:"/"+link)`；文本以 `" — "` 切分，`carNum = parts[0].replace("FC2-PPV","FC2")`，`title = parts[1]`
  - `maxPage` 只算一次：取 `.page-item:not(.disabled)` 最后一个，有 `a.page-link` 则解析 `href.split("page=")[1]`，否则取 `span.page-link` 文本；**`maxPage = Math.ceil(rawMaxPage / 2)`**（与双页策略呼应）后 `renderPagination()`
  - 空结果 → `console.log` + `show.error("无结果")` + `console.error("获取数据失败!", errorUrl)`
  - 渲染 `markDataListHtml` 到 `.movie-list`，`utils.smoothScrollToTop()`
- `async open123AvFc2Dialog(carNum, href)`（L8425–8498）：详情弹窗（与 JavDB 详情页同构）
  - `otherHtml`：设置 `enableLoadOtherSite` 默认 `YES` 时给出 `<div class="movie-panel-info fc2-movie-panel-info">第三方站点: `
  - 结构：`.movie-detail-container > .movie-info-container`（先放 `.search-loading 加载中...`）+ 按钮行 + `.message.video-panel > #magnets-content.magnet-links` + `#related-content` + 隐藏 `#data-actress`
  - 按钮：#filterBtn `#de3333 🚫 屏蔽`、#favoriteBtn `#25b1dc ⭐ 收藏`、#hasDownBtn `#7bc73b 📥️ 已下载`、#hasWatchBtn `#d7a80c 🔍 已观看`、#search-subtitle-btn（`linear-gradient(to bottom, #8d5656, rgb(196,159,91))` 字幕 SubTitleCat）、#xunLeiSubtitleBtn（`linear-gradient(to left, #375f7c, #2196F3)` 字幕 迅雷）
  - `layer.open({type:1, title: carNum, area: utils.getDefaultArea(), skin:"movie-detail-layer", scrollbar:false})`；`success`：`utils.setupEscClose(index)` → `loadData(carNum, href)` → 把 `MagnetHubPlugin.createMagnetHub(carNum 去掉 "FC2-")` 注入 `#magnets-content` → 四个动作按钮分别 `saveCar({carNum, url:href, names:$("#data-actress").text(), actionType, publishTime:$("#data-publishTime").text()})` + `window.refresh()` + `layer.closeAll()`（屏蔽额外：URL 含 `collection_codes?movieId` 时 `utils.closePage()`）→ 字幕按钮：`utils.openPage(\`https://subtitlecat.com/index.php?search=${carNum}\`, carNum, false, event)` 与 `DetailPageButtonPlugin.searchXunLeiSubtitle(carNum)` → 末尾 `OtherSitePlugin.loadOtherSite(tempCarNum, carNum)`
- `async loadData(carNum, href)`（L8499–8512）：`get123AvVideoInfo(href)` 取 `{id, publishDate, title, moviePoster}`；渲染信息块：`.movie-title > strong.current-title`（空用 `"无标题"`）、`.movie-meta` 三段（番号 / 年份 / 站点：`https://fc2ppvdb.com/articles/{num}`、`https://adult.contents.fc2.com/article/{num}/`）、`.movie-actors > .actor-list`、`.movie-seller`、`.movie-gallery > .image-list`、隐藏 `#data-publishTime`；随后 `getImgList`、`getActressInfo`、`TranslatePlugin.translate(carNum, false)`。
- `handleLongImg(carNum)`（L8513–8526）：`utils.loopDetector` 等 `.movie-gallery .image-list` 出现 → 预置 `a.tile-item.screen-container`（`max-height:150px; max-width:150px`，文案"正在加载缩略图"）→ `ScreenShotPlugin.getScreenshot(carNum)` → 换成 `<img loading="lazy">`（`width:100%`）→ 点击 `showImageViewer(event.currentTarget)`。
- `async get123AvVideoInfo(href)`（L8527–8535）：`gmHttp.get(href)`；正则 **`/v-scope="Movie\({id:\s*(\d+),/`** 取 `id`；`publishDate = $dom.find('span:contains("リリース日:")').next("span").text()`；`title = $dom.find("h1").text().trim()`；`moviePoster = $dom.find("#player").attr("data-poster")`。
- `async getActressInfo(fc2Num)`（L8536–8568）：请求 `https://fc2ppvdb.com/articles/{num}`；用 `$dom.find("div").filter(text.trim().indexOf("女優：") === 0)` 定位；命中数 ≠ 1 → `show.error("解析女优信息失败")`；演员链接 → `<span class="actor-tag"><a href="https://fc2ppvdb.com{href}">name</a></span>`，同时把名字拼进隐藏 `#data-actress`；无演员 → `"暂无演员信息"`；販売者同理（`"販売者："` 前缀，取第一个 `<a>`）。
- `async getImgList(fc2Num)`（L8569–8580）：`https://adult.contents.fc2.com/article/{num}/`，**带 `{referer: url}` 头**；选择器 `.items_article_SampleImagesArea img` 取 `src` 列表；生成 fancybox 链接 `data-fancybox="movie-gallery" data-caption="剧照 N"` + `img.movie-image-thumb`；无图 → `.movie-gallery` 显示 `"剧照: 暂无剧照"`；末尾 `handleLongImg(tempCarNum)`。
- `async getMovie(id, moviePoster)`（L8581–8597）：`${baseUrl}/ajax/v/${id}/videos`，取 `result.watch`；每条 url 追加 `?poster=${moviePoster}`；空则 null。
- `markDataListHtml(movies)`（L8598–8604）：`div.item > a.box[title]`，`.cover > img[loading=lazy]`（`imgSrc.replace("/s360", "")` 取大图）、`.video-title`（`<strong>carNum</strong> title`）、空的 `.score`/`.meta`/`.tags.has-addons`。

---

## 9. L8607 `MagnetHubPlugin` — 磁链聚合（三引擎）

- 构造（L8608–8630）：`currentEngine = null`；`searchEngines`：
  | name | id | url / targetPage | 解析器 |
  |---|---|---|---|
  | `U9A9` | `u9a9` | `https://u9a9.com/?type=2&search={keyword}` | `parseU3C3` |
  | `U3C3` | `u3c3` | `https://u3c3.com/?search2=a8lr16lo&search={keyword}` | `parseU3C3` |
  | `Sukebei` | `Sukebei` | `https://sukebei.nyaa.si/?f=0&c=0_0&q={keyword}` | `parseSukebei` |
  （`parseHtml` 均为 `this.xxx` 引用；表中 `search2=a8lr16lo` 是写死的站点参数）
- `async initCss()`（L8634–8636）类名：`.magnet-container`、`.magnet-tabs`（flex、`border-bottom:1px solid #ddd`、space-between）、`.magnet-tab`（`#f5f5f5`、`padding:5px 12px`、`border-radius:5px 5px 0 0`；`.active` 白底 + bold + `margin-bottom:-1px`；`:hover:not(.active)` `#e9e9e9`）、`.magnet-results`（`min-height:200px`）、`.magnet-result`（`padding:15px`、`border-bottom:1px solid #eee`、`:hover #f9f9f9`）、`.magnet-title`（单行省略、`padding-right:80px`）、`.magnet-info`（flex、space-between、`12px`、`#666`）、`.magnet-loading`、`.magnet-error`（`#f44336`）、`.magnet-copy`（absolute `right:15px; top:12px`）、`.magnet-hub-btn`（`#f0f0f0`、`#555`、`1px solid #ddd`、`padding:3px 8px`、`radius 3px`、`12px`；`:hover` `#e0e0e0`/`#ccc`；`.copied` `#4CAF50` 白字）
- `createMagnetHub(keyword)`（L8637–8670）：`keyword.replace("FC2-","")`；存储键 **`jhs_magnetHub_selectedEngine`**。按保存值选中 `active` 并置 `currentEngine`/`defaultEngineIndex`，无保存值则第 0 个为默认；`#targetBox`（"原网页"，`margin-right:20px`）指向 `currentEngine.targetPage` 替换后的 URL；tab 点击 → 换 `currentEngine`、刷新 `#targetBox`、写 localStorage、切 `active`、`searchEngine(...)`；末尾无条件先发起一次 `searchEngine`。返回 `$container`。
- `searchEngine($container, engine, keyword)`（L8671–8693）：先渲染 `.magnet-loading`（"正在从 X 搜索 "kw"..."）；`cacheKey = \`${engine.name}_${keyword}\``（sessionStorage；L8674 只 `getItem` 未使用返回值，属**遗留死代码**）；有 `parseHtml` 时 `GM_xmlhttpRequest GET`：成功 → `engine.parseHtml.call(this, responseText, keyword)`，结果非空写 `sessionStorage[cacheKey]` → `displayResults`；解析异常 → `.magnet-error "解析 X 结果失败: msg"`；网络异常 → `"从 X 获取数据失败: statusText"`。另有 `engine.parseJson` 分支（本文件三个引擎都没定义，为扩展位）。
- `displayResults($container, results, engineName)`（L8694–8744）：逐条渲染 `.magnet-result`（`.magnet-title > a[href=magnet]`、`.magnet-info` 的 `大小:`/`日期:`（空值显示 `"未知"`）、`.magnet-copy > button.magnet-hub-btn.copy-btn[data-magnet]` 与 `button.magnet-hub-btn.down-115[data-magnet]`）。复制：`navigator.clipboard.writeText` → 成功 `showCopiedFeedback`（加 `.copied`、文案改 `已复制`、**2000ms** 后还原），失败或不可用 → `fallbackCopy`（临时 `textarea` + `execCommand("copy")`，失败 `alert("复制失败，请手动复制链接")`）。`down-115` → `WangPan115TaskPlugin.handleAddTask(magnet)` + `loading()`。空结果 → `.magnet-error "没有找到相关结果"`。
- `parseBTSOW($container, engine, keyword, cacheKey)`（L8745–8776）：当前**无引擎引用**（备用解析器）。`POST` JSON body `[{"search":"kw"},50,1]`；响应 `data[]` → `{title: name, magnet: "magnet:?xt=urn:btih:"+hash, size: (size/1073741824).toFixed(2)+" GB", date: utils.formatDate(new Date(1e3*lastUpdateTime))}`；非空写 sessionStorage 缓存。
- `parseU3C3(html, keyword)`（L8777–8793）与 `parseSukebei(html, keyword)`（L8794–8810）**逻辑完全一致**：`utils.htmlTo$dom` 后遍历 `.torrent-list tbody tr`；跳过文本含 `置顶` 的行；`title` 取 `td:nth-child(2) a` 的 `title` 属性或文本；**要求 `title.toLowerCase()` 包含 `keyword.toLowerCase()`**（客户端二次过滤）；`magnet` 取 `td:nth-child(3) a[href^='magnet:']`；`size = td4`、`date = td5`；无 magnet 丢弃。

---

## 10. L8813 `ScreenShotPlugin` — 长缩略图（来自 javstore.net）

- `async loadScreenShot()`（L8820–8833）：仅详情页；设置 `enableLoadScreenShot` 默认 `"yes"` 且必须等于 `"yes"`；`carNum = getPageInfo().carNum`
  - JavDB 占位：`.preview-images .tile-item` 第一个之前插入 `a.tile-item.screen-container`（`max-height:215px`，文案"正在加载缩略图"，`margin-top:50px`）
  - JavBus 占位：`#sample-waterfall .sample-box:first` 之后插入 `a.sample-box.screen-container`（`height:110px`，`margin-top:30px`）
  - 成功后 `addImg("缩略图", url)` + `clog.log("加载缩略图:", url)`；异常 `showErrorFallback`
- `async getScreenshot(carNum)`（L8834–8857）：读 **localStorage `jhs_screenShot`**（JSON map，carNum → url）；命中直接返回（`clog.debug`）；否则 `Promise.any([this.getJavStoreScreenShot(carNum)])`（**只有一路源**，用 `Promise.any` 属扩展结构）；失败 `clog.error` 并抛出；结果为空 → fallback + return null；用 `URL.indexOf("https://")` **裁掉前缀杂质**（`substring(httpsIndex)`）；写回缓存。
- `async getJavStoreScreenShot(carNum)`（L8858–8884）：
  1. 搜索页 `https://javstore.net/search?q=${carNum.toLowerCase().replace("fc2-","")}`
  2. `tempCarNum = carNum.toLowerCase().replace(/fc2-(ppv-)?/g, "").replace(/-/g, "")`（去掉 fc2/ppv 前缀与所有连字符）
  3. 遍历 `main .grid a` 的 href，同样归一化（`replaceAll("-","")`）后 `includes(tempCarNum)` → 命中即 `new URL(href, "https://javstore.net").href` 并 break
  4. 无详情页 → `clog.error("JavStore, 查询番号失败:", url)` return null
  5. 详情页取图：优先 `a:contains('CLICK HERE')` 的 href，回退 `img[src*='_s.jpg']` 的 src
  6. 无图 → `clog.error("JavStore, 解析预览图失败:", url)`；返回前 **`imgUrl.replace(".th","")`**（去缩略后缀）
- `addImg(title, imgUrl)`（L8885–8895）：JavDB → `.screen-container` 写 `<img width:100% loading=lazy>`；JavBus → 写 `<div class="photo-frame"><img style="height:inherit;width:100%">`；随后 `.screen-container` 点击 → `showImageViewer(event.currentTarget)`。
- `showErrorFallback(carNum, error)`（L8896–8915）：`console.error("获取缩略图失败:", error?.message?.substring(0,100))`；`differentCss` = bus `margin-top:30px` / 其他 `50px`；输出"获取缩略图失败" + `.retry-link 点击重试` + `.check-link 前往确认`（`https://javstore.net/search?q=${carNum}`）；重试：文案改"正在重新加载..." → `getScreenshot` → `addImg`，再失败递归 fallback；`check-link` 阻止默认后 `window.open(..., "_blank")`。

---

## 11. L8918–L8924 两个顶层 115 工具函数

- `const getDownPathList = async ()`（L8918）：`gmHttp.get("https://webapi.115.com/offine/downpath")`，返回值 `typeof === "object"` 时返回 `res.data`，否则 null（注意接口路径单词拼写为 **`offine`**）。
- `const searchFiles = async (search_value, offset = 0, limit = 30)`（L8921）：`https://webapi.115.com/files/search?search_value=${encodeURIComponent(...)}&offset=${offset}&limit=${limit}`，直接返回 `gmHttp.get` 结果。

## 12. L8926 `WangPan115TaskPlugin` — 115 离线下载（区间尾部，L9000 处函数未结束）

- `handle()`（L8930–8949）：对 `.buttons button[data-clipboard-text*='magnet:']` 每个父节点追加 `<button>115离线下载</button>`（class `button is-info is-small`），点击 → `stopPropagation/preventDefault` + `loading()` + `handleAddTask(data-clipboard-text)`；`isJavBus && isDetailPage` 时用 `utils.loopDetector` 等 `#magnet-table td a` 出现后调 `bus115Down()`。
- `async bus115Down()`（L8950–8972）：遍历 `#magnet-table tr`，取 `td:nth-child(1) a[href]` 且含 `magnet:` 的链接，为每行追加 `td.action-cell` 放 115 按钮；若存在 `#magnet-table tbody`，再给各 `tr` 追加一个文本为 `操作` 的 `td` 作表头列。
- `async getSavePathId(nyName)`（L8973–8977）：读设置 `savePath115`（默认 `"云下载"`），把 `{ny}` 替换为 `nyName`、`{date}` 替换为 `utils.formatDate(new Date)`——**但函数没有 return，返回 undefined**（未完成的实现，当前无调用方）。
- `async handleAddTask(magnetLink, savePath)`（L8978 开始，主体延伸至 L9013，超出本区间）：
  - 签名信息取自 `https://115.com/?ct=offline&ac=space&_=` + `Date.now()`（防缓存时间戳）；`typeof res !== "object"` → `show.error("未登录115网盘", {close:true, duration:-1, callback: () => window.open("https://115.com")})` 并 return
  - 取 `sign`/`time`，`userId = this.getUserId()`
  - 提交：`gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=add_task_url", {url: encodeURIComponent(magnet), wp_path_id: "", uid, sign, time})`
  - 之后（L9003+，属下一区间）：打印返回值、取 `result.info_hash`、`getFileId` 拼 115 网盘跳转地址、`utils.q` 询问"是否前往查看?"、`getUserId()`/`getFileId()` 读取离线目录与任务列表

---

## 13. 本区间资源清单（便于检索）

**存储键（localStorage / sessionStorage / IndexedDB）**
- `jhs_other_site_dmm`、`jhs_videoMuted`、`jhs_selectedSites`、`jhs_screenShot`、`jhs_magnetHub_selectedEngine`、`verticalImgStyle`(DOM id)、`jhs_dmm_video`/`jhs_other_site`/`jhs_translate`/`jhs_actress_info`/`jhs_score_info`（cacheItems 引用）
- sessionStorage：`` `${engine.name}_${keyword}` ``

**设置项（读）**：`enableLoadPreviewVideo`、`videoQuality`、`enableLoadRelated`、`enableLoadScreenShot`、`enableScreenSvg`/`enableVideoSvg`/`enableHandleSvg`/`enableSiteSvg`/`enableCopySvg`、`enableLoadOtherSite`、`enable115Match`(间接)、`savePath115`
**设置项（写）**：`saveForm` 的 ~40 个字段 + `enableLoadRelated`、`enable115Match`、`enableVerticalModel`

**接口 / 外链**
- `https://api.imgur.com/3/image`（Client-ID `d70305e7c3ac5c6`）
- `https://javstore.net/search?q=`、`https://javstore.net`（相对 URL 基准）
- `https://fc2ppvdb.com/articles/{num}`、`https://adult.contents.fc2.com/article/{num}/`
- `https://subtitlecat.com/index.php?search=`
- `https://subtitlecat.com/`、`https://115vod.com/?pickcode={pc}&share_id=0`
- `https://u9a9.com/?type=2&search=`、`https://u3c3.com/?search2=a8lr16lo&search=`、`https://sukebei.nyaa.si/?f=0&c=0_0&q=`
- `https://115.com/?ct=offline&ac=space&_=`、`https://115.com/web/lixian/?ct=lixian&ac=add_task_url`、`https://webapi.115.com/offine/downpath`、`https://webapi.115.com/files/search`
- 站点根：`OtherSitePlugin` 的 missAv/jable/avgle/av123 + `123Av` 的 `/ja`

**正则**：`/^[a-z]{2,}-/i`（番号系列识别）、`/\/$/`（域名去尾斜杠）、`/[\r\n]+/g`、`/\s{2,}/g`、`/^data:(.+);base64,(.+)$/`、`/v-scope="Movie\({id:\s*(\d+),/`、`/fc2-(ppv-)?/g`、`/^url\(["']?|["']?\)$/g`（后续区间）

**DOM 选择器要点**：`#sample-waterfall .sample-box .photo-frame img:first`、`#navbar > div > div > span`、`#navbar-menu-hero > div > div:nth-child(1) > div > a:nth-child(4)`、`.tabs li:contains("FC2")`、`h2.section-title`、`main .grid .card`、`main .grid a`、`.torrent-list tbody tr`、`#magnet-table tr`、`.buttons button[data-clipboard-text*='magnet:']`、`.preview-images .tile-item`、`#hotkey-panel [id]`

**魔法数字**：`z-index 12345699`、`80vw/85vh`、`aspect-ratio 16/9`、`sleep(200)`、`2000ms` 复制反馈、`1e3` 输入框移除、`20` 相关清单页大小、`2` 倍分页、`1024`/`6` 单位、`1073741824`、`0.95` 遮罩透明度、`142%/67%` 封面比例、`350px/500px` bus 最小高
