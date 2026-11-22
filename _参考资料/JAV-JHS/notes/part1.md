# JAV-JHS.user.js 精读笔记 — 第 1–1800 行

> 文件：`D:\Software development\Tampermonkey Userscript\JAV-JHS\JAV-JHS.user.js`（共 10349 行）
> 本区间实际精读范围：L1–L1850（L1801–1850 为把 `CLog` 类读完整而多读的收尾部分）
> 代码形态：**打包产物**（esbuild/rollup 风格），非手写源码。文件头有 `__defProp`/`__publicField`/`__privateMethod` 运行时垫片，类字段、私有方法（WeakSet + `__privateMethod`）都被降级成函数调用。

⚠️ 读取限制（重要，供后续写文档时注意）：`read` 工具对**单行超过 2000 字符**的内容会截断并标注 `... (line truncated to 2000 chars)`。本文件有 4 行是超长单行 CSS 模板字符串 —— **L148（javBusStyle）、L156（mainCss）、L1408（loading 样式）、L1675（console-logger 样式）**，其尾部未能逐字读取。已用 `grep` 反复提取这些行内的类名/属性作为补偿，但**这 4 行的尾部仍是本笔记唯一的信息盲区**。另外本会话的 shell（pwsh）不可用（`sandbox-local: windows-acl workspace grant failed: Win32Error: SetNamedSecurityInfoW failed (Win32 5)`），无法用脚本按字节切分这些行。

---

## 0. 首部 Metadata 块（L1–L69）

| 项 | 值 |
|---|---|
| `@name` | `JAV-JHS`（L2） |
| `@namespace` | `JAV-JHS`（L3） |
| `@version` | `3.3.6.031`（L4）—— 与 L1737 控制台面板标题 `JHS V3.3.6.031` 对应 |
| `@author` | `JAV-JHS` |
| `@description` | 收藏/屏蔽/标记已下载；屏蔽标签、屏蔽演员、同步收藏演员、新作品检测；免 VIP 查看热播、Top250、Fc2ppv、全部评论、相关清单；云盘备份；以图识图；字幕搜索；JavDb\|JavBus（L6） |
| `@license` | MIT；`@icon` = `https://javdb.com/favicon-32x32.png` |
| `@run-at` | `document-idle`（L66） |
| `@grant` | `GM_xmlhttpRequest`, `GM_openInTab`, `unsafeWindow`（L63–65，**仅三个**） |

**匹配规则（L9–22）**
- `@match`：`https://javdb.com/*`、`https://www.javbus.com/*`
- `@include`：`https://javdb*.com/*`、`https://*javbus*/*`、`https://*javsee*/*`、`https://*seejav*/*`、`https://javtrailers.com/*`、`https://subtitlecat.com/*`
- `@exclude`：`*javbus*/forum/*`、`*javbus*/*actresses`、以及 javsee / seejav 的同两条 —— 即**论坛页与演员列表页排除**（`*actresses` 结尾的 URL 全排除）。

**`@require`（L23–31，9 个外部库，均走 CDN）**
1. `https://update.greasyfork.org/scripts/515994/1478507/gh_2215_make_GM_xhr_more_parallel_again.js` — GM_xhr 并行补丁（绕过并发限制）
2. `jquery@3.7.1`（`$`）
3. `tabulator-tables@6.3.1`（表格）
4. `layui-layer@1.0.9`（`layer` 弹层）
5. `blueimp-md5@2.19.0`（`md5`，签名字用）
6. `toastify-js@1.12.0`（`Toastify`，toast）
7. `localforage@1.10.0`（IndexedDB 封装）
8. `viewerjs@1.11.1`（`Viewer`，看图）
9. `qrcodejs@1.0.0`（`QRCode`）

**`@connect`（L32–62）**：xunlei.com、geilijiasu.com、ja.wikipedia.org、beta.magnet.pics、jdforrepam.com、cc3001.dmm.co.jp、cc3001.dmm.com、www.dmm.co.jp、www.dmm.com、api.dmm.com、special.dmm.co.jp、adult.contents.fc2.com、fc2ppvdb.com、123av.com、u3c3.com、u9a9.com、btsow.lol、sukebei.nyaa.si、javstore.net、javbest.net、missav.live、jable.tv、www.av.gl、jav.rs、javtrailers.com、javdb.com、javbus.com、supjav.com、115.com、127.0.0.1、**`*`**（L62 通配，实际等于放开全部域名）。
`@downloadURL` / `@updateURL` 指向 greasyfork 脚本 558525。

---

## 1. 运行时垫片（L71–L80）

- `__defProp = Object.defineProperty`
- `__typeError(msg)` — 抛 `TypeError`
- `__publicField(obj, key, value)` — 定义可枚举/可配置/可写字段；非 symbol 键转字符串
- `__privateMethod(obj, member, method)` — 先校验 WeakSet 归属（否则 `TypeError("Cannot " + msg)`），再返回方法
- 顶层遗留变量：`_a`（L82 用作 `$(".hidden-xs").attr("alt")` 的暂存）、`_StorageManager_instances`（WeakSet，L177 初始化）、`setItem_fn`、`saveFilterItem_fn`（L179/L187 赋值）

---

## 2. 环境判定常量与业务枚举（L82）

一条 `const` 里定义了一整组（逗号序列）：

- `currentHref = window.location.href`
- `isJavDb = currentHref.includes("javdb")`
- **`isJavBus`（判定很宽松）**：`includes("javbus") || includes("seejav") || includes("bus")`（注意裸 `"bus"` 会误命中）`|| includes("javsee")` `|| ("javbus" === $(".hidden-xs").attr("alt")?.trim().toLowerCase())`
- `isSearchPage = includes("/search?q") || includes("/search/") || includes("/users/")`
- 状态枚举：`Status_FILTER="filter"`、`Status_FAVORITE="favorite"`、`Status_HAS_DOWN="hasDown"`、`Status_HAS_WATCH="hasWatch"`
- 布尔枚举：`NO="no"`、`YES="yes"`
- `qualityOptions`（L82–142）：**12 项**，字段 `{id, quality, text, canSelect}`：

| id | quality | text | canSelect |
|---|---|---|---|
| video-mhb | dmb_w | 旧视频源-中画质宽版 (404p) | false |
| video-mhb | sm_s | 旧视频源-低画质 (240p) | false |
| video-mhb | dm_s | 旧视频源-中画质 (360p) | false |
| video-mhb | dmb_s | 旧视频源-中画质 (480p) | false |
| video-mhb | mhb_w | 旧视频源-高画质宽版 (404p) | false |
| video-mmb | mmb | 中画质 (432p) | true |
| video-mhb | mhb | 高画质 (576p) | true |
| video-hmb | hmb | HD (720p) | true |
| video-hhb | hhb | FullHD (1080p) | true |
| video-hhbs | hhbs | FullHD (1080p60fps) | true |
| video-4k | 4k | 4K (2160p) | true |
| video-4ks | 4ks | 4K (2160p60fps) | true |

> `id` 是播放器 DOM 容器 id，`quality` 是 DMM 清晰度参数，`canSelect=false` 表示旧源仅供识别不可选。

---

## 3. 样式注入层

### 3.1 三个 site 级样式块
- **L144 `detailPageCss$1`**：`currentHref.includes("hideNav=1")` 时置为「隐藏 `.navbar-default`；`body{padding-top:0}`」（L146）。这是被 `openPage()` 以 iframe 弹层打开详情页时用的“去壳”样式。
- **L150 `detailPageCss`**：同样条件，javdb 版为「隐藏 `.main-nav`、`#search-bar-container`；`html{padding-top:0}`」（L152）。
- **L148 `javBusStyle`**（超长单行，尾部被截断）：`.top-bar{z-index:12345689}`、`.overlay-contentscale{z-index:12345699}`（把原站顶栏/遮罩压在弹层之下）；把 `.masonry` 从瀑布流改成 **CSS Grid：`grid-template-columns: repeat(4, minmax(0,1fr))`、`column-gap:10px`、`row-gap:10px`、`padding:0 15px`**，覆盖 jquery.masonry 的绝对定位（`.masonry .item{top/left:initial; float:none; position:relative; background-color:#c4b1b1}`）；`.masonry .item:hover` 加 `box-shadow` + `0 0 0 1px #485fc7` 描边；`.movie-box`、`.photo-frame`（`position:relative` 以承载视频预览）、`img{max-height:500px;object-fit:contain;object-position:top}`、`img:hover{transform:scale(1.04);transition:.3s}`；`.photo-info span` 单行省略号；无码站修正 `.photo-frame .mheyzo`、`.photo-frame .mcaribbeancom2{margin-left:0}`。
- **L154 `javdbStyle`**（同样单行，尾部被截断）：`.navbar{z-index:12345679; padding:0}`；`.navbar-link:not(.is-arrowless){padding-right:33px}`；**大批隐藏**：`.sub-header`、`#footer`、`.app-desktop-banner`、`div[data-controller="movie-tab"] .tabs`、`h3.main-title`、详情页第 4 个 `div.video-detail > div:nth-child(4)` 下的 `.tabs.no-bottom > ul > li:nth-child(1/2/3)`（分别注释为 **磁力面板按钮 / 短评按钮 / 相关清单**）、`.top-meta`、`.float-buttons`；`#search-bar-container`、`.search-recent-keywords` 被注释掉（不隐藏）；去掉 `.tabs` 下边框；`.movie-list .item{position:relative}`（给角标绝对定位用）；`.video-title{height:80px; -webkit-line-clamp:3; -webkit-box-orient:vertical}`（固定 3 行，列表高度整齐）；`.main-tabs,.tabs{flex-wrap:wrap; overflow-x:hidden}`；`.toolbar{display:flex}`。

### 3.2 L156 `mainCss`（全局 UI 样式，尾部被截断）
可见类名与行为：
- `.fr-btn`（float:right，`margin-left:4px`）
- **`.menu-box`**：固定悬浮在右侧中央（`position:fixed; right:10px; top:50%; translateY(-50%); flex-column; gap:6px; z-index:1000`）
- **`.menu-btn`**：脚本里所有自绘按钮的统一外观（`min-width:80px; padding:7px 12px; border-radius:4px; color:white!important; font-weight:bold; font-size:12px` + hover 上移 1px / active 回落）
- `.do-hide`（`display:none!important`，显隐开关）
- `.main-tab-btn`（`height:30px; border-radius:3px; margin-left:5px`，列表页顶部那排按钮）
- `.jhs-icon`（16×16）；`.tool-box .jhs-icon`（1.5rem）
- `.tabulator` 系列覆盖：`.tabulator{margin:0}`、`.tabulator .tabulator-row .action-cell-dropdown{overflow:visible}`（防操作按钮被裁）、`.tabulator .tabulator-row.tabulator-selectable:hover{cursor:default}`、`.tabulator-col.tabulator-sortable[aria-sort="ascending"] .tabulator-arrow`（排序箭头配色，尾部截断）
- **滚动条美化 IIFE（L157–L158）**：`changeScrollbarClassList = [".jhs-scrollbar", ".content-panel", ".tabulator-tableholder", ".has-navbar-fixed-top", ".layui-layer-content"]`；`createSelectorList(classList, pseudoElement)` 把每个类名拼上伪元素再用 `,` join；伪元素常量 `::-webkit-scrollbar` / `::-webkit-scrollbar-track` / `::-webkit-scrollbar-thumb` / `::-webkit-scrollbar-thumb:hover`；**宽度 6px、高度 6px、track `#f1f1f1`、thumb `#888`、hover `#555`、圆角 10px**；最后 `.trim().replace(/\n/g,"")` 压成单行。

### 3.3 L161 `function insertStyle(css)`
去重式注入：`css.includes("<style>")` 就直接 `document.head.insertAdjacentHTML("beforeend", css)`，否则建 `<style>` 节点写 `textContent` 再 append。**注意：本函数不查重，重复调用会重复插入。**

### 3.4 调用顺序（L169–L175）
`isJavBus && insertStyle(javBusStyle)` → `isJavDb && insertStyle(javdbStyle)` → 注入 a-系列按钮样式（L173）→ `insertStyle(mainCss)`。

### 3.5 L173 a-系列彩色按钮（无 id，靠 class 区分）
基类 `.a-normal,.a-primary,.a-success,.a-danger,.a-warning,.a-info`：`inline-flex`、`padding:6px 14px`、`margin-right:10px`、`border-radius:6px`、`font-size:13px`、`font-weight:500`、`transition:.2s`、`border:1px solid rgba(0,0,0,.08)`、`white-space:nowrap`。
配色（背景 / 文字 / 边框）：

| 类 | bg | color | border | hover bg |
|---|---|---|---|---|
| `.a-primary` | `#e0f2fe` | `#0369a1` | `#bae6fd` | `#bae6fd` |
| `.a-success` | `#dcfce7` | `#166534` | `#bbf7d0` | `#bbf7d0` |
| `.a-danger` | `#fee2e2` | `#b91c1c` | `#fecaca` | `#fecaca` |
| `.a-warning` | `#ffedd5` | `#9a3412` | `#fed7aa` | `#fed7aa` |
| `.a-info` | `#e2e8f0` | `#334155` | `#cbd5e1` | `#cbd5e1` |
| `.a-normal` | transparent | `#64748b` | `#cbd5e1` | `#f8fafc` |

---

## 4. StorageManager（L177–L644）—— 整个脚本的数据层

### 4.1 私有方法（WeakSet 模拟 `#private`）
- **L179 `setItem_fn(key, data)`**：写库前先按 key **跨标签页广播清缓存**——`favorite_actresses` → `window.clean_cacheFavoriteActressList()`；`blacklist_car_list` → `clean_cacheBlacklistCarList()`；`setting` → `clean_cacheSettingObj()`；`car_list` → `clean_cacheCarList()`；最后 `await this.forage.setItem(key, data)`。**这是全局唯一写入口**，所有写操作都必须经它，保证各标签页缓存一致。
- **L187 `saveFilterItem_fn(items, storageKey, itemName)`**：`items` 是数组则整体覆盖（`[...items]`）；否则读旧表 → 若 `itemList.includes(items)` 则 `show.error(`${items} ${itemName}已存在`)` 并 throw；否则 push。返回最终列表。

### 4.2 构造与存储键（L202–L226）
单例：`if (_StorageManager.instance) throw new Error("StorageManager已被实例化过了!")`。

**localforage 实例**（L214–219）：`driver: localforage.INDEXEDDB`、`name: "JAV-JHS"`、`version: 1`、`storeName: "appData"`。

**存储键（L206–213，全部原样）**：

| 字段 | 键名 |
|---|---|
| `car_list_key` | `car_list` |
| `filter_keyword_title_key` | `filter_keyword_title` |
| `filter_keyword_review_key` | `filter_keyword_review` |
| `setting_key` | `setting` |
| `blacklist_key` | `blacklist` |
| `blacklist_car_list_key` | `blacklist_car_list` |
| `favorite_actresses_key` | `favorite_actresses` |
| `highlighted_tags_key` | `highlighted_tags` |

**内存缓存字段**：`cacheCarList` / `cacheBlacklistCarList` / `cacheFavoriteActressList` / `cacheSettingObj`，初值均 `null`。

### 4.3 番号库（car_list）相关
- **L227 `getCarList()`**：有缓存返回 `utils.copyObj(缓存)`（深拷贝防外部改动）；否则读库、`|| []`、回填缓存、再深拷贝返回。
- **L232 `getCar(carNum)`**：`getCarList().find(item => item.carNum.toLowerCase() === carNum.toLowerCase())`（大小写不敏感）。
- **L235 `_handleSingleCar(carParam, carList)`** —— **核心写入算法**，同步方法（不是 async）。入参 `{carNum, url, names, actionType, publishTime, starId}`。
  - 校验：`!carNum` → `show.error("番号为空!")` + throw；`!url` → `"url为空!"`。
  - `url.includes("http") || (url = window.location.origin + url)`（补齐相对路径）。
  - `names && (names = names.trim())`。
  - 已存在（按 `carNum` **全等**匹配，注意与 `getCar` 的大小写不敏感不一致）→ 覆盖 `names/url/publishTime`，刷新 `updateDate`；不存在 → 新建 `{carNum, url, names, status:"", createDate, updateDate, publishTime}`，有 `starId` 才挂 `starId`。
  - `switch(actionType)`：`filter` 时若已是 filter → `"${carNum} 已在屏蔽列表中"` 抛错；`favorite` 同理 `"${carNum} 已在收藏列表中"`；`hasDown`、`hasWatch` 直接赋值，**不去重、不报错**；其它 → `"actionType错误, 请联系作者更正: " + actionType`。
- **L300 `saveCar(carData)`**：读库 → `_handleSingleCar` → 写回 → `await this.removeNewVideoList([carData.carNum])`（收藏/标记后从“新作品”列表里剔除）。
- **L306 `updateCarInfo(carParam)`**：与上类似但**要求记录必须已存在**（否则 `"数据不存在: " + carNum`），额外写 `remark`，且**不做重复状态检查**（可直接改状态）。
- **L352 `saveCarList(carRecords)`**：批量；空/非数组/长度 0 → `"记录列表为空!"`；逐条 `_handleSingleCar`（异常直接向上抛，**无事务，前面的改动已进内存数组**）。
- **L385 `removeCar(carNum)`**：filter 掉同号；长度不变 → `show.error(`${carNum} 不存在`)` 返回 `false`；否则写回返回 `true`。
- **L394 `batchRemoveCars(carNumList)`**：用 `Set` 做 O(1) 判定，返回 `removedCount`（0 则不写库）。空参数 → `throw new Error("未传入参数")`。

### 4.4 黑名单演员（blacklist）
- **L401 `getBlacklist()`**：直接读库，不走缓存。
- **L404 `addBlacklistItem(item)`**：必填校验 `starId`/`name`/`role`（错误文案 `"缺失starId"`、`"缺失name"`、`"缺失role"`）。按 `starId` 找到则更新 `url/role/movieType`；否则新建 `{starId, name, allName: allName || [name], createTime, role, movieType, url}`。日志 `clog.log("增加黑名单演员信息", info)`。
- **L430 `updateBlacklistItem(item)`**：只允许改 `checkTime`、`lastPublishTime`；缺参 `"参数不全"`，找不到 `"未找到黑名单演员信息:${item.name} ${item.starId}"`。
- **L438 `deleteBlacklistItem(starId)`**：filter 后长度变化才写库。

### 4.5 黑名单番号（blacklist_car_list）
- **L442 `getBlacklistCarList()`**：缓存命中（且 `length > 0`）返回 `utils.deepFreeze(缓存)`；否则读库，并用 `setTimeout(..., 0)` 在下一轮事件循环把缓存**冻结**（防止误改），本次返回未冻结的原对象 —— 这是个微妙的不对称。
- **L450 `batchSaveBlacklistCarList(carDataList)`**：三段判定 —— ① 已在 `blacklist_car_list` → `console.log("已在鉴定记录中", ...)` 跳过；② 已在 `car_list` → 同样跳过；③ 都没有 → **惰性深拷贝** `copyBlacklistCarList`（`utils.copyObj`），`_handleSingleCar` 塞进去，`clog.log(\`屏蔽演员番号: <span style="color: #f40">${carData.names} ${carData.carNum}</span>\`)`，收集 `carNumList`。最后写库 + `removeNewVideoList(carNumList)`；若拷贝为空却要写 → `"程序异常, 黑名单番号数据对象为空!"`。
- **L474 `removeBlacklistCarList(starId)`**：按 `starId` 批量移除该演员的所有番号。
- **L478 `batchRemoveBlacklistCars(carNumList)`**：同 `batchRemoveCars` 模式，返回移除数。

### 4.6 收藏演员（favorite_actresses）
- **L485 `getFavoriteActressList()`**：缓存 + `utils.copyObj`。
- **L490 `addFavoriteActressList(actressList)`** —— 冗余度最高的同步逻辑（返回值 `resultCount`）：
  - 字段 `{starId, name, allName, avatar, lastCheckTime, lastPublishTime, actressType}`；`starId`/`name` 必填。
  - **无码标记常量 `const uncensoredText = "(無碼)"`**（L498）。`actressType` 未给时：name 或 allName 任一含 `(無碼)` → `"uncensored"`，否则 `"censored"`；随后把 `(無碼)` 从 `name`/`allName` 中**删掉**再入库。
  - 已存在时做三件“补全”并各自 `resultCount++`：`avatar` 缺失或不含 `https` 且有新头像 → 补头像（`clog.log("补全女优头像: ...")`）；`actressType` 为空 → 补类别；`name` 里还残留 `(無碼)` → 更正名字与 allName（`"更正女优名字: ..."`）。
  - 新增时写 `createDate`/`updateDate` = `utils.getNowStr()`，日志 `同步JavDB已收藏的演员: ${name}`。
  - `resultCount > 0` 才写库；否则 `clog.log("信息已记录, 无需要进行同步收藏的演员")`。
  - 所有日志都用 `<span style="color: #f40">` 高亮（橙色）。
- **L543 `removeFavoriteActress(starId)`**：找不到 → `clog.error(...)` 返回 `false`。
- **L552 `updateFavoriteActress(actress)`**：部分更新（name/allName/avatar/actressType/lastCheckTime/newVideoList/lastPublishTime/remark），`actressType` 用 `!= null` 判断（允许写 `""`），最后统一刷 `updateDate`。
- **L365 `removeNewVideoList(carNumList)`**：遍历收藏演员的 `newVideoList`，剔除命中番号，`clog.log("移除关联女优新作品", actress.name, carNumString)`；有变化才写库。返回新数组（map 生成新对象，不原地改）。

### 4.7 高亮标签与关键词过滤
- **L571 `getHighlightedTags()` / L574 `setHighlightedTags(tags)`**。
- **L577 `saveTitleFilterKeyword(keywords)`**：走 `saveFilterItem_fn`；数组模式直接 `return null`；单词模式则在新增后**清理所有收藏演员 newVideoList 里以该词开头的番号**（`carNumString.startsWith(keywords)`）。
- **L599 `getTitleFilterKeyword()`**、**L602 `getReviewFilterKeywordList()`**、**L605 `saveReviewFilterKeyword()`**（`itemName="评论关键词"`）。

### 4.8 设置项（setting）
- **L608 `getSetting(attribute = null, defaultVal)`**：首次读库并缓存 `{}`；返回深拷贝。**值归一化**：`"true"/"false"` → 布尔；数字字符串 → `Number`；空串/非数字 → 原字符串；属性不存在 → `defaultVal`。（注意 `"true" === value.toLowerCase()` 这句对布尔判断有冗余。）
- **L615 `saveSetting(settingObj)`**：空对象 → `show.error("设置对象为空")`。
- **L618 `saveSettingItem(key, value)`**：key 为空 → `show.error("key 不能为空")` + return；读全量→改一项→整体写回。
- **L627 `importData(jsonData)`**：先 `forage.clear()`，再对每个 key 并发 `setItem_fn`，`Promise.all`。
- **L636 `exportData()`**：`forage.iterate` 收成扁平对象；空则 `throw new Error("没有可导出的数据")`。

---

## 5. 后端 API 层（L646–L780）

### 5.1 签名机制
- `const apiUrl = "https://jdforrepam.com/api"`（L646）
- **L648 `buildSignature()`**：`curr = Math.floor(Date.now()/1e3)`；从 `localStorage["jhs_jdsignature"]` 读 `"ts.nonce.md5"` 三段式，若 `curr - parseInt(parts[0]) <= 300`（**300 秒有效期**）直接复用；否则算 `` `${curr}.lpw6vgqzsp.${md5(`${curr}<64位十六进制盐>`)}` `` —— **盐常量**：`71cf27bb3c0bcdf207b64abecddc970098c7421ee7203b9cdae54478478a199e7d5a6e1a57691123c1a931c057842fb73ba3b3c83bcd69c17ccf174081e3d8aa`，nonce 固定 `lpw6vgqzsp`；写回 localStorage 并返回。
- **L661 `_updateImgServer(str)`**：`str.replace(/https:\/\/.*?\/rhe951l4q/g, "https://c0.jdbstatic.com")` —— 把 javdb 图片域名换成 CDN 域名。

### 5.2 `javDbApi` 对象（L661–L780）
所有请求均带 `jdSignature`（部分带 `jdsignature` 小写）头，均走 `gmHttp`。

| 行 | 方法 | 说明 |
|---|---|---|
| L662 | `getReviews(movieId, pageNum=1, pageSize=20)` | `GET /v1/movies/{id}/reviews?page&sort_by=hotly&limit`，返回 `data.reviews` |
| L672 | `searchMovie(keyword)` | `GET /v2/search`，伪装 Dart 客户端头（`user-agent: Dart/3.5 (dart:io)`、`accept-language: zh-TW`、`host: jdforrepam.com`），参数 `q/page=1/type=movie/limit=1/movie_type=all/from_recent=false/movie_filter_by=all/movie_sort_by=relevance`，返回 `data.movies` |
| L690 | `searchMovieId(carNum)` | **绕开签名接口**：走 `pluginManager.getBean("OtherSitePlugin").getJavDbUrl()` 拼 `/search?q=...`，抓 HTML → `utils.htmlTo$dom` → `getSelector("javdb").itemSelector` → `getBoxCarInfoList($boxList)` |
| L694 | `getMovieDetail(movieId)` | `GET /v4/movies/{id}`；失败 `show.error("获取视频详情失败: " + res.message)`；把 `preview_images[].large_url` 批量换 CDN，返回 `{movieId, actors, duration, title(origin_title), carNum(number), score, releaseDate, watchedCount, imgList}` |
| L720 | `related(movieId, page=1, limit=20)` | `GET /v1/lists/related?movie_id&page&limit`，映射为 `{relatedId, name, movieCount, collectionCount, viewCount, createTime}`（时间经 `utils.formatDate`） |
| L737 | `getMagnets(movieId)` | `GET /v1/movies/{id}/magnets` → `data.magnets` |
| L743 | `playback(period="daily", filter_by="high_score")` | `GET /v1/rankings/playback?...` → `data.movies` |
| L749 | `login(username, password)` | `POST /v1/sessions`，query 里塞**硬编码设备指纹**：`device_uuid=04b9534d-5118-53de-9f87-2ddded77111e`、`device_name=iPhone`、`device_model=iPhone`、`platform=ios`、`system_version=17.4`、`app_version=official`、`app_version_number=1.9.29`、`app_channel=official`；`content-type: multipart/form-data; boundary=--dio-boundary-2210433284` |
| L758 | `top250(type="all", type_value="", page=1, limit=40)` | `GET /v1/movies/top?start_rank=1&type&type_value&ignore_watched=false&page&limit`，带 `authorization: "Bearer " + localStorage["jhs_appAuthorization"]` |
| L768 | `buildSignature` | 直接暴露上面的函数 |
| L769 | `removeSignature()` | `localStorage.removeItem("jhs_jdsignature")` |
| L772 | `markDataListHtml(movies)` | 纯模板函数：把电影数组拼成 javdb 风格的 `.item > a.box > .cover img / .video-title / .score / .meta / .tags.has-addons`；标签逻辑：`has_cnsub` → `含中字磁鏈`(is-warning)；否则 `magnets_count > 0` → `含磁鏈`(is-success)；否则 `无磁鏈`(is-info)；`new_magnets` → 追加 `今日新種`(is-info)。图片走 `_updateImgServer(cover_url)` |

### 5.3 `class Utils`（L782–L1199）—— 通用工具库
构造（L783）：字段 `intervalContainer = {}`、`mimeTypes{...}`、`timers = new Map`、`insertStyle`（箭头函数版，内部补 `<style>` 再 `$("head").append`）、`layerIndexStack = []`；单例返回 `Utils.instance`。导出为 `window.utils = unsafeWindow.utils = new Utils`（L1201）。

`mimeTypes` 键（L785–813）：`txt/html/css/csv/json/xml/jpg/jpeg/png/gif/webp/svg/pdf/doc/docx/xls/xlsx/ppt/pptx/zip/rar/7z/mp3/wav/mp4/webm/ogg`。

| 行 | 方法 | 行为 / 关键实现 |
|---|---|---|
| L825 | `importResource(url)` | url 含 `css` 建 `<link rel=stylesheet>`，否则建 `<script>`，append 到 `document.documentElement` |
| L838 | `openPage(url, title, shadeClose, event)` | 未传 url 抛 `"未传入url"`；**ctrl/meta 点击** → `GM_openInTab(url,{insert:0})`；否则非 `/actors/`、非 `/star/` 的 URL 追加 `hideNav=1`；`layer.open({type:2, scrollbar:false, area: getResponsiveArea(["85%","90%"]), isOutAnim:false, anim:-1, success: setupEscClose})` |
| L863 | `_handleGlobalEscKey(e)` | 只处理 `Escape`/27；取 `layerIndexStack` 栈顶；检测该层（含 iframe 内）是否有 `.viewer-container`（看图器打开时不关层），跨域 catch 里 `clog.warn("无法检查跨域 iframe 内的 .viewer-container")`；无 viewer 则 `layer.close(top)` |
| L881 | `setupEscClose(layerIndex)` | 初次绑定 `keydown.globalLayerEsc`；给 iframe 文档绑 `keydown.layerEsc${layerIndex}`；用属性 `data-esc-bound="yes"` 防重复；失败 `clog.error("iframe监听失败 (跨域或未加载完毕):", e)` |
| L902 | `closePage()` | 受设置 `needClosePage`（默认 `"yes"`）控制；`parent.document.documentElement.style.overflow="auto"`，逐个移除父窗口最后/唯一的 `.layui-layer-shade`/`.layui-layer-move`/`.layui-layer`，再 `window.close()` |
| L916 | `loopDetector(condition, after, detectInterval=20, timeout=1e4, runWhenTimeout=true)` | 用 `setInterval` + `Math.random()` 做 key 存进 `intervalContainer`，超时按 `runWhenTimeout` 决定是否仍执行 `after` |
| L927 | `rightClick(container, targetSelector, callback)` | 容器可为选择器或 HTMLElement；无效则回退 `document.body` 并 `console.warn`；`contextmenu` 上用 `event.target.closest(targetSelector)` 委托 |
| L939 | `q(event, msg, fun, cancelFun)` | `layer.confirm`，`offset:[y,x]`（`clientY-120`, `clientX-130`；无 event 时屏幕居中 `innerWidth/2-120`），`shade:0`、`zIndex:999999991`、按钮 `["确定","取消"]` |
| L961 | `alert(event, msg, yesFun)` | `layer.alert`，`offset:[clientX-200, clientY-120]`，`zIndex:999999991` |
| L973 | `getNowStr(dateSplit="-", timeSplit=":", dateString=null)` | 返回 `YYYY-MM-DD HH:mm:ss`（各段 `padStart(2,"0")`） |
| L979 | `formatDate(date, dateSplit="-", timeSplit=":")` | 接受 Date 或字符串，非法抛 `"Invalid date input: must be Date object or date string"` / `"Invalid date string"` |
| L989 | `getHourDifference(date1, date2)` | `Math.abs(t2-t1)/36e5` 取 `Math.floor` |
| L993 | `download(data, fileName)` | 先 `show.info("开始请求下载...")`；按扩展名查 `mimeTypes`（缺省 `application/octet-stream`）；支持 Blob / ArrayBuffer / `data:` URL（`atob` 逐字节转 `Uint8Array`）/ 其它；`URL.createObjectURL` + 临时 `<a download>` 点击；`setTimeout(...,100)` 后移除并 `revokeObjectURL` |
| L1018 | `smoothScrollToTop(duration=500)` | `requestAnimationFrame` + easeInOutCubic 缓动，返回 Promise |
| L1028 | `simpleId()` | `crypto.randomUUID().replace("-","")`（**只替换第一个连字符**，仍是 35 位） |
| L1031 | `isUrl(urlString)` | `new URL()` try/catch |
| L1039 | `setHrefParam(key,val)` | `history.pushState` 改当前地址栏 query |
| L1044 | `getUrlParam(url,key)` | 手工切 `?` 后正则 `(?:^|&)${key}=([^&]*)`，`decodeURIComponent` 并还原 `+` 为空格；同样做 true/false/Number 归一化 |
| L1052 | `setUrlParam(url,key,value)` | `value==null` 时**删除参数**（四种分隔符组合分别处理，末尾 `replace(/([?&])$/,"")`）；否则编码替换或追加，保留 `#hash` |
| L1066 | `reBuildSignature()` | 转调 `javDbApi.buildSignature()` |
| L1069 | `getResponsiveArea(defaultArea)` | `>=1200` → 传入值或 `getDefaultArea()`；`>=768` → `["70%","90%"]`；否则 `["95%","95%"]` |
| L1073 | `getDefaultArea()` | `["85%","90%"]` |
| L1076 | `isMobile()` | UA 关键字数组：`iphone/ipod/ipad/android/blackberry/windows phone/nokia/webos/opera mini/mobile/mobi/tablet` |
| L1080 | `copyToClipboard(type,text)` | `navigator.clipboard.writeText`，成功 `show.info(`${type}已复制到剪切板, ${text}`)` |
| L1083 | `htmlTo$dom(html)` | `new DOMParser().parseFromString(html,"text/html")` 后用 jQuery 包裹 |
| L1087 | `addCookie(cookieStr, options)` | 默认 `maxAge=604800`(7 天)、`path="/"`、`domain=""`、`secure=false`、`sameSite="Lax"`；按 `;` 拆多条写 `document.cookie` |
| L1106 | `isHidden(el)` | 兼容 jQuery/原生；`offsetWidth<=0 && offsetHeight<=0` 或 `display:none` |
| L1110 | `time(label="default", unit="s", precision=2)` | 秒表：首次调用记录起点，二次调用返回 `"label: x秒/x毫秒"` 并删除 |
| L1130 | `sleep(ms=1000)` | Promise 化 setTimeout |
| L1133 | `genericSort(arr, sortRules, emptyLast=true)` | 多字段排序：`key` 可为函数或属性名；字符串先尝试转 Date；比较优先级 Date→number→string(`localeCompare`)→`String()`；`order:"desc"` 取反；空值按 `emptyLast` 排末尾 |
| L1168 | `retry(fun, tryCount=3)` | 循环重试；错误串取 `e.response.data.error || e.message`，去掉前缀 `"Error: "`；**命中以下不可重试**：`"Just a moment"`、`"重定向"`、`"404 page not found"`、`"已過期"`、`"404 not found"`；日志 `[重试] 准备第 N 次重试, 错误信息: ...` |
| L1187 | `copyObj(data)` | `JSON.parse(JSON.stringify(data))` |
| L1190 | `deepFreeze(obj)` | 递归 `Object.freeze`，已冻结直接返回 |

### 5.4 `window.gmHttp`（L1203–L1352，匿名类实例）
| 行 | 方法 | 说明 |
|---|---|---|
| L1204 | `get(url, params={}, headers={}, noRedirect)` | 转 `gmRequest("GET", ...)` |
| L1207 | `post(url, data={}, headers={})` | 默认 `Content-Type: application/json`，body 为 `JSON.stringify` |
| L1215 | `postForm(url, data={}, headers={})` | `x-www-form-urlencoded`，手工 `key=value&...`（**不做 encodeURIComponent**） |
| L1222 | `postFileFormData(url, data={}, headers={})` | 自己拼 multipart，boundary = `----WebKitFormBoundary` + `Math.random().toString(36).substring(2)` |
| L1231 | `downloadFileInChunks(url, headers={})` | ① 先发 `Range: bytes=0-0` 探大小，从 `content-range: bytes \d+-\d+\/(\d+)` 取总长，退化时读 `content-length`；② **按 1 MiB（1048576）分块**，`numChunks = Math.ceil(fileSize/1048576)`，每块 `Range: bytes=start-end` + `Accept: application/octet-stream` + `responseType:"arraybuffer"`，用 `utils.retry` 包；③ 全部 `Promise.all` 后 `new Blob(chunks)`；④ **返回 `await finalBlob.text()`（返回文本而非 Blob，函数名有误导性）**；大小不符时 `clog.warn` |
| L1308 | `gmRequest(method, url, data={}, params={}, headers={}, noRedirect=false)` | query 用 `URLSearchParams` 拼接；超时/重试数来自设置 `httpTimeout`(默认 `5e3`) / `httpRetryCount`(默认 `3`)；`noRedirect` 时比较 `response.finalUrl !== url` 就 reject `"请求被重定向了,URL是:" + finalUrl`；2xx 时先尝试 `JSON.parse`，失败返回原文；非 2xx 先尝试把响应体解析成 JSON 再 reject（**保留后端错误结构**），否则 reject `Error("请求发生错误 " + status)`；`onerror`/`ontimeout` 分别 reject `"网络错误"` / `"请求超时: " + url` |

`window.storageManager = unsafeWindow.storageManager = new StorageManager`（L1354）。

---

## 6. 跨标签页同步：BroadcastChannel（L1356–L1405）

- `const senderChannel = new BroadcastChannel("jhs-channel")`（L1356）
- **L1358 `window.refresh()`**：广播 `{type:"refresh"}` —— 让其它标签页重跑过滤/刷新表格。
- **L1364 `window.clean_cacheBlacklistCarList()`**、**L1371 `clean_cacheSettingObj()`**、**L1378 `clean_cacheFavoriteActressList()`**、**L1385 `clean_cacheCarList()`**：各清一个内存缓存 + 广播同名消息。
- **L1392 接收端** `new BroadcastChannel("jhs-channel").addEventListener("message", async event => ...)`：
  - `"refresh"` → `pluginManager.getBean("ListPagePlugin").doFilter()`；`HistoryPlugin.tableObj?.setData()`；`NewVideoPlugin.showNewVideoCount().then()` + `loadData()`。
  - 其余四种 `clean_cache*` 消息 → 只清对应缓存字段（不递归广播）。
  > 这里把 `pluginManager` 作为全局单例 bean 容器（`getBean(name)`），说明脚本后半段是插件化架构；本区间仅出现 bean 名：`ListPagePlugin`、`HistoryPlugin`、`NewVideoPlugin`、`OtherSitePlugin`。

---

## 7. 全局 UI 组件（L1407–L1800）

### 7.1 `window.loading`（L1408–L1433）
IIFE 内先注入样式：`.loading-container`（fixed 全屏、`rgba(0,0,0,0.1)` 遮罩、`z-index:99999999`、flex 纵向居中）、`.loading-animation`（60×12 圆角条，`linear-gradient(90deg,#4facfe,#00f2fe)`，`animation: loading-animate 1.8s ease-in-out infinite`，`margin-bottom:30px`，`::before` 位于 `top:-20px;left:10px;width:40px` 渐变 `#ff758c→#ff7eb3`，`::after` 位于 `bottom:-20px;width:35px` 渐变 `#ff9a9e→#fad0c4`）、`.loading-close-btn`（`padding:8px 15px`，**尾部被截断**；运行时 `3000ms` 后才加 `.visible` 类）。
`loading()` 构造 DOM 返回 `{close}`：容器 + 动画 + “关闭”按钮，`close` 即 `container.parentNode.removeChild(container)`。

### 7.2 `window.show`（L1435–L1491）—— Toastify 封装
- 内部 `showMessage(msg, type, gravityOrOptions, positionOrOptions, options)`：支持两种重载（第 3 参为对象时整体当 options）；`gravity`/`position` 缺省 `"top"`/`"center"`；**`gravity==="center"` 时强制 `offset.y = "calc(50vh - 150px)"`**。
- 颜色常量：info `#60A5FA→#93C5FD`；success `#10B981→#6EE7B7`；error `#EF4444→#FCA5A5`。
- `commonStyles`：`border-radius:12px`、`color:white`、`padding:12px 16px`、`box-shadow:0 4px 6px rgba(0,0,0,0.1)`、`min-width:150px`、`text-align:center`、`z-index:999999999`。
- 默认 `duration:1000`、`close:false`、`stopOnFocus:true`、`oldestFirst:false`；**`duration === -1` 时自动 `close: true`**（常驻）。`toast.closeShow = () => toast.toastElement.remove()`。
- 导出 `show.ok / show.error / show.info`（默认 `gravity="center"`）。

### 7.3 `window.showImageViewer`（L1493–L1556）
注入样式：`.viewer-canvas{overflow:auto}`、`.viewer-close{background:rgba(255,0,0,0.6)}`、hover 时 `0.8`。
内部辅助 `smartToggleBodyScroll2(waitTime=10)`：延时后按 `.layui-layer-shade` 数量决定 `documentElement.style.overflow` 是 `hidden` 还是清空（避免关图后页面锁死滚动）。
`showImageViewer(imgUrlOrContainer, altText="")`：字符串入参时**临时建 `.temporary-container` 隐藏 div 插一张 img** 再交给 Viewer（`shown()` 里移除），否则直接用传入容器/选择器。Viewer 配置：`zIndex:999999990`、`navbar:false`、`zoomOnWheel:false`、`zoomRatio:0.1`、`toggleOnDblclick:false`、工具栏只留 `zoomIn/zoomOut/reset`（rotate/flip 置 0）、`title:false`、`keyboard:false`；`viewed()` 里 `zoomTo(1.4)` 并水平居中（`moveTo((viewerData.width - imageData.width)/2, 0)`）；`shown()` 锁 body 滚动并**重写 `viewerInstance.handleKeydown`**（Esc 或空格 → destroy + 解除 overflow）；`hidden()` 清理监听并 `smartToggleBodyScroll2()`。

### 7.4 `window.ImageHoverPreview`（L1558–L1672）—— 图片悬停放大预览
- 构造默认 config：`selector:".hover-preview"`、`dataAttribute:"data-full"`、`maxWidth:1000`、`maxHeight:1000`、`offsetX:20`、`offsetY:20`、`zIndex:9999999999`、`transition:0.2`、`autoAdjustPosition:true`。
- 实例字段：`preview`、`currentTarget`、`timer`、`imgElement`、`boundElements = new WeakSet`。
- 注入 CSS：`.image-hover-preview`（fixed、`display:none`、圆角 4px、阴影、`pointer-events:none`、`opacity` 过渡、白底）、`.active{opacity:1}`、内部 `img{max-width/max-height}`、`::after` 覆盖 `rgba(0,0,0,0.03)`、`.loading::before{content:'加载中...'}`（居中灰字 14px）。
- 方法：`init()` = injectStyles + createPreviewElement + bindEvents；`bindEvents()` 用 WeakSet 防重复绑定 `mouseenter/mouseleave/mousemove`；`handleMouseEnter` 读 `data-full` 或 `src`，先加 `.loading`，用 `new Image` 预载，onload 后算尺寸、写内联宽高、强制 reflow（`this.preview.offsetHeight`）再加 `.active`，onerror 显示 `<div style="padding:10px;color:#f00;">图片加载失败</div>`；`calculateImageSize` 按 `min(maxW/w, maxH/h)` 等比缩放；`handleMouseMove` 跟随鼠标，越界时翻转到左侧/上方并 `Math.max(0, ...)` 夹紧；`handleMouseLeave` 复位；`destroy()` 解绑并移除节点（**解绑用的是 `this.handleMouseEnter` 而非绑定时的箭头包装，实际解绑不生效——可记录为已知缺陷**）。

### 7.5 `CLog` 控制台日志面板（L1674–L1800+）
IIFE 注入 `.console-logger-*` 样式：容器 fixed 右下 `z-index:99999999`；`.console-logger-toggle` 40×30、`#2c3e50`、`border-radius:120px 10px 0 0`、`::after` 为 `▼`（`.collapsed` 时 `▲`）；`.console-logger-window` 400×400、白底、`border-radius:10px 0 10px 10px`、`transition: width/height/opacity/transform .3s`；`.console-logger-window.maximized` 600×?（**该行被截断**）；另见后续用到的 `-header`、`-title`、`-controls`、`-maximize-toggle`、`-filters`、`-filter-group`、`-filter`（含 `.active`）、`-scroll-to-bottom`、`-content`、`-entry`、`-timestamp`、`-message`。

数据表：
```js
groupTypes = {
  base:  {label:"信息", background:"#e8f4fd", borderLeftColor:"#3498db"},
  warn:  {label:"警告", background:"#fef9e7", borderLeftColor:"#f39c12"},
  error: {label:"错误", background:"#fdedec", borderLeftColor:"#e74c3c"},
  debug: {label:"调试", background:"#f4f6f6", borderLeftColor:"#95a5a6"}
}
filterMap = { base:["base","warn","error"], warn:["warn"], error:["error"], debug:["base","warn","error","debug"] }
```
`maxEntries = await storageManager.getSetting("clogMsgCount", 2000)`（**默认最多 2000 条**）。

`class CLog`：
- 构造（L1704）：`currentFilter` 取 `localStorage["jhs_clog_filter"]`，不在 `groupTypes` 里则回落 `"base"`；`logs = []`、`isInitialized = false`、`userScrolledUp = false`。
- `tryInitialize()`（L1711）：`document.readyState === "loading"` 时返回 false（**懒初始化**，日志调用不阻塞解析）；否则 init 并置位。
- `init()`：`createContainer()` + `bindEvents()` + `checkInitialMaximizeState()` + `checkInitialCollapseState()`。
- `createContainer()`（L1724）：标题文字 **`JHS V3.3.6.031`**；按钮“清空”（→ `clear()`）、最大化切换；筛选按钮按 `groupTypes` 逐个生成，`type === currentFilter` 加 `.active`，`dataset.type` 存类型；内容区 class `"console-logger-content jhs-scrollbar"`（复用 6px 滚动条样式）。
- `bindEvents()`（L1776）：折叠切换；最大化切换；“到底部”按钮；scroll 监听用 **`scrollHeight - clientHeight <= scrollTop + 5`** 判定是否贴底；`wheel` 监听 `{passive:false}`，在顶部继续上滚 / 底部继续下滚时 `preventDefault + stopPropagation`（**阻止滚动穿透到页面**）。
- `toggleExpandCollapsed()`（L1799）：切换 `collapsed`，写 `localStorage["jhs_clog_expand"] = "no" | "yes"`，展开时 `reRenderAllLogs()`。
- `checkInitialCollapseState()`（L1807）：`"no" !== expandStatus` 时展开（默认展开），随后 `setTimeout(...,0)` 滚到底。
- `checkInitialMaximizeState()`（L1820）：`localStorage["jhs_clog_maximize"] === "maximized"` 时加 `.maximized` 与 `.active`。
- `toggleMaximize()`（L1826）：写 `"maximized" | "minimized"`，未折叠时滚到底。
- `addLog(primaryContent, type="base", ...optionalParams)`（L1832 起）：类型不在 `groupTypes` 时降级为 `base` 并把 type 当第一个额外参数；`[object Error]` 转字符串；对象 `JSON.stringify(...,null,2)` 前置 `<br/>` 并把 `messageType` 置为 `"json"`（供 `data-type` 属性着色）；`tryInitialize()` 未就绪时的行为在 L1850 之后（超出本区间）。

**localStorage 键汇总（本区间出现）**：`jhs_jdsignature`、`jhs_appAuthorization`、`jhs_clog_filter`、`jhs_clog_expand`、`jhs_clog_maximize`。
**设置项汇总（本区间被读取）**：`httpTimeout`(5000)、`httpRetryCount`(3)、`clogMsgCount`(2000)、`needClosePage`("yes")。

---

## 8. 本区间出现的其他命名（供后续章节交叉引用）

- `clog`（L373/L414 等已在使用，定义在本区间之后的 `CLog` 实例化处）：`.log/.warn/.error/.debug`。
- `pluginManager.getBean(name)`：`OtherSitePlugin`（`getJavDbUrl()`、`getSelector("javdb").itemSelector`、`getBoxCarInfoList($boxList)`）、`ListPagePlugin.doFilter()`、`HistoryPlugin.tableObj.setData()`、`NewVideoPlugin.showNewVideoCount()/loadData()`。
- `localforage.INDEXEDDB`、`BroadcastChannel`、`GM_xmlhttpRequest`（被 `@require` 的并行补丁包成可并发版）、`Toastify`、`Viewer`、`layer`、`md5`。
- DOM 选择器（本区间）：`.hidden-xs`、`.navbar-default`、`.main-nav`、`#search-bar-container`、`.sub-header`、`#footer`、`.app-desktop-banner`、`h3.main-title`、`.top-meta`、`.float-buttons`、`.masonry`、`.movie-box`、`.photo-frame`、`.photo-info`、`.photo-info span`、`.mheyzo`、`.mcaribbeancom2`、`.movie-list .item`、`.video-title`、`.main-tabs`、`.tabs`、`.tabs.no-bottom`、`.toolbar`、`.tabulator*`、`.layui-layer*`、`.viewer-container`、`.viewer-canvas`、`.viewer-close`、`.console-logger-*`、`.loading-*`、`.image-hover-preview`、`#layui-layer${index}`、`#layui-layer-iframe${index}`。

---

## 9. 本区间主题速览（写文档时可直接当小节目录）

1. 脚本元信息与站点矩阵（javdb / javbus 系 3 域名 / javtrailers / subtitlecat）
2. 打包垫片与“私有字段”模拟
3. 站点判定与业务状态枚举、12 档画质表
4. 三层 CSS 注入（站点去壳 → 布局重写 → 全局组件皮肤 + 6px 滚动条）
5. StorageManager：8 个 IndexedDB 键、4 个内存缓存、单写入口 + 跨标签页清缓存
6. 番号/黑名单演员/黑名单番号/收藏演员/关键词/高亮标签 6 套数据模型与增删改查
7. 假客户端签名（jhs_jdsignature，300s 有效）+ jdforrepam 11 个 API 端点
8. Utils 39 个工具方法（弹层/ESc 栈/下载/重试/排序/时间/剪贴板/cookie/深冻结）
9. gmHttp：GM_xmlhttpRequest 封装 + 1 MiB 分块下载
10. BroadcastChannel 双通道（refresh / clean_cache*）
11. 4 个全局 UI 组件：loading 遮罩、Toastify 通知、Viewer 看图、ImageHoverPreview 悬停预览、CLog 日志面板（带筛选/折叠/最大化/持久化）
