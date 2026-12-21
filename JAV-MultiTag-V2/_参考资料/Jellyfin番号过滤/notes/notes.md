# Jellyfin番号过滤 v2.2.16 — 逐行技术笔记

> 源文件：`Jellyfin番号过滤/Jellyfin番号过滤.user.js`，共 1791 行。
> 行号锚点格式 `L起-L止`，全部来自原文，可直接定位。

---

## 1. 元信息与运行骨架（L1-L44）

| 项 | 值 | 行号 |
|---|---|---|
| @name | Jellyfin番号过滤 | L2 |
| @namespace | http://tampermonkey.net/ | L3 |
| @version | 2.2.16 | L4 |
| @description | 标记所有番号，并添加跳转链接。支持jellyfin、emby、115、手动输入的番号查重。 | L5 |
| @author | Squirtle | L6 |
| @license | MIT | L7 |
| @icon | 32×32 base64 PNG 内嵌 | L22 |
| @downloadURL / @updateURL | `https://update.greasyfork.org/scripts/496476/…user.js` / `…meta.js` | L34-L35 |

**@match 共 14 条（L8-L21，顺序即原文顺序）：**
1. `https://www.javbus.com/*`
2. `https://www.javlibrary.com/*`
3. `https://javdb.com/*`
4. `https://jinjier.art/*`
5. `https://fc2cmadb.com/*`
6. `https://manko.fun/*`
7. `https://missav.com/*`
8. `https://sukebei.nyaa.si/*`
9. `https://115.com/*`
10. `https://v.anxia.com/*`
11. `https://www.avbase.net/*`
12. `https://sehuatang.net/*`
13. `https://u3c3.com/*`
14. `https://u9a9.com/*`

**@grant 共 11 条（L23-L33）：** `GM_xmlhttpRequest`、`GM_addStyle`、`GM_registerMenuCommand`、`GM_unregisterMenuCommand`、`GM_getValue`、`GM_setValue`、`GM_setClipboard`、`GM_info`、`GM_cookie`、`unsafeWindow`、`GM_openInTab`。
> 实测未使用：`GM_unregisterMenuCommand`、`GM_info`（全文无引用）。

**运行骨架（L38-L44）**
- 整体为 IIFE `;(function(){'use strict' …})()`（L38-L39、L1790-L1791）。
- 单例锁：`unsafeWindow.top.jellyfinFilterScript` 已存在 → `console.log('该脚本已经在运行了, 本次直接返回')` 并 return（L40-L43）；否则置 `true`（L44）。
  - 注意：**先置标志再初始化**，若后续初始化抛错，标志仍为 true，刷新前无法重入。
- 仅 `start()` 一个入口调用（L1790）。

---

## 2. 默认设置表

### 2.1 `defaultSettings`（L47-L94，23 键，键顺序即设置弹窗字段顺序）

| 键 | 默认值 | 语义 |
|---|---|---|
| `enable` | `true` | 是否开启 jellyfin/emby 查重 |
| `localCodeEnable` | `false` | 是否开启本地番号查重 |
| `forceShowLocalBtn` | `false` | 已有其它图标时仍显示本地 L 图标 |
| `apiKey` | `'6cb2c580d52d43a1a95044782f7b7706'` | 硬编码示例 key，来自服务端控制台 |
| `serverUrl` | `'http://127.0.0.1:8096'` | 服务器地址 |
| `isEmby` | `true` | true=emby，false=jellyfin |
| `triggerOnload` | `false` | 页面加载完自动触发一次过滤（否则必须按 hotKeys） |
| `hotKeys` | `'ee'` | 主过滤快捷键 |
| `recoverHotKeys` | `'ss'` | 恢复页面原状快捷键 |
| `copyMagnetHotKeys` | `'aa'` | 复制全部磁力 |
| `copyEd2kHotKeys` | `'qq'` | 复制全部 ed2k |
| `copyCodeHotKeys` | `'ww'` | 复制全部番号 |
| `openSite` | `'https://www.javbus.com/${code}'` | 左键默认跳转，`${code}` 占位 |
| `secondarySite` | `'https://javdb.com/search?q=${code}'` | 按住 shift 左键跳转 |
| `fc2Site` | `'https://sukebei.nyaa.si/user/offkab?q=${code}'` | type=fc2 时优先于 openSite |
| `debug` | `false` | true 时 log=console.log 并暴露 `unsafeWindow.top.oofCodeMap` |
| `linkColor` | `'#236ED0FF'` | 普通番号链接色 |
| `linkVisitedColor` | `'#424F5FFF'` | 被访问过（点开过）的链接色 |
| `linkExistColor` | `'#2A7B5FFF'` | 在 jellyfin/115/本地 中存在的链接色 |
| `magnetColor` | `'orange'` | 磁力/ed2k 链接色（CSS 命名色） |
| `emphasisOutlineStyle` | `'2px solid red'` | 卡片高亮描边样式 |
| `reverseEmphasis` | `false` | false=高亮"不存在"的番号；true=高亮"存在"的 |
| `openLinkInSameTab` | `false` | 复用窗口加速打开 |

### 2.2 `defaultOOFSettings`（L97-L122，12 键，即"115设置"弹窗）

| 键 | 默认值 | 语义 |
|---|---|---|
| `enable` | `false` | 是否开启 115 相关功能 |
| `cookie` | `''` | 115 cookie 文本（`UID=…; CID=…; SEID=…; KID=…`） |
| `expiresIn` | `'30'` | 写 cookie 时自定义有效期（天），字符串 |
| `forceShowOOFBtn` | `false` | 115 与 jellyfin 同时存在时仍显示 115 图标 |
| `openSite` | `'https://v.anxia.com/?pickcode=${code}'` | 115 在线观看地址，`${code}` 被替换为 `file.pc`（pickcode） |
| `limit` | `'500'` | 全量拉取时每页条数（字符串，源码有风控注释） |
| `cid` | `''` | 离线任务目标目录 id，空=云下载目录 |
| `alistEnable` | `false` | 是否显示 alist 图标 |
| `alistUrl` | `''` | alist 地址模板：`http://127.0.0.1:5244/d/115/${dir}/${file}` |
| `cidPair` | `''` | cid→目录名映射：`1111:目录1; 2222:目录2` |
| `move` | `''` | 批量移动的 cid 对：`1111:2222` |

### 2.3 GM 存储键（共 4 个）

| 键 | 读 | 写 | 值类型 |
|---|---|---|---|
| `settings` | L191 | L939 | object（defaultSettings 展开覆盖） |
| `oofSettings` | L198 | L958、L1067 | object |
| `localCodeList` | L203（默认 `[]`） | L1006 | string[]（已规范化小写番号） |
| `oofFiles` | L595（默认 `[]`） | L591、L606、L711(经 setOOFFiles) | object[]（115 文件 + `file.code`） |

### 2.4 正则常量 `REG`（L161-L168）

| 键 | 正则 | 说明 |
|---|---|---|
| `magnet` | `/magnet:\?xt=urn:btih:[\da-f]{40}/i` | 恰好 40 位 hex，不吞 `&dn=` 之后内容 |
| `ed2k` | `/ed2k:\/\/(?:\|.+)+\|\//i` | 贪婪到最后一个 `\|/` |
| `fc2` | `/(?:fc2?)\s*[-_]?\s*(?:ppv)?\s*[-_]?\s*(\d{6,8})/i` | 捕获 1：6-8 位数字 |
| `num2` | `/(?<![a-z\d])(\d{4,8})[-_](\d{3,4})/i` | 捕获 1=日期段，2=序号；纯数字番号 |
| `censored` | `/(?<=\W\d{3}\|^\d{3}\|\W\|^)([a-z]{2,9})(?:[-_]\|\s*\|0*)?(\d{3,6})(?![a-z\d]\|\.com)/i` | 有码番号，字母 2-9 + 数字 3-6 |
| `uncensored` | `/(?<![a-z\d])([nk])(\d{3,6})(?![a-z\d]\|\.com)/i` | 无码：n/k + 3-6 位 |

派生列表：
- `textRegList`（L182）：`Object.entries(REG)` 全 5 类，逐个 `new RegExp(reg, 'gi')` → `{type, reg}`，**带 g**，用于文本节点替换。
- `fileRegList`（L184-L186）：过滤掉 `isTypeMagnetLike`（magnet/ed2k）→ `fc2, num2, censored, uncensored` 四项，用**原始无 g 正则**，用于文件名解析。**该顺序即解析优先级**。

### 2.5 全局可变状态（L206-L213）

| 名称 | 类型 | 用途 |
|---|---|---|
| `settings` | object | 运行期设置（可由 `restart` 就地改写，L1560） |
| `oofSettings` | object | 115 设置 |
| `codeMap` | `Map<string, item\|null>` | jellyfin 查询缓存，**null 也缓存**（L565） |
| `oofCodeMap` | `Map<string, file>` | 115 文件索引，键为规范化番号 |
| `localCodeList` | string[] | 本地番号 |
| `magnetSet` / `ed2kSet` / `codeSet` | `Set<string>` | 供批量复制，随 DOM 改写累积 |
| `localCodeList` 初值 | `getLocalCodeList()` | L210 |

### 2.6 SVG 图标常量 `ICONS`（L281-L288）

| 键 | 特征 | 行 |
|---|---|---|
| `close` | antd CloseOutlined，`viewBox="64 64 896 896"`，`width/height="1em"`，`fill="currentColor"` | L282 |
| `jellyfin` | `class="jv-svg"`，`viewBox="0 0 24 24"`，`linearGradient id="grad3"`，`#AA5CC3`(30%) → `#00A4DC`(100%) | L283-L284 |
| `emby` | `class="jv-svg"`，`viewBox="0 0 1024 1024"`，`fill="#05b010"` | L285 |
| `oof` | `class="jv-oof-svg"`，32×32，底盘 `#224888` 圆 + 白色字形 | L286 |
| `alist` | `class="jv-alist-svg"`，22×22，`viewBox="0 0 1252 1252"`，色 `#70c6beff` | L287 |

> `jellyfin` 图标的 `grad3` 是**全局 id**，同页多个实例会互相引用同一渐变；`getIcon` 用 `replaceAll('grad3', id)` 为每个实例生成唯一 id（L294-L300，id 来自 `Math.random().toString(36).slice(2)`，L290-L292）。

---

## 3. 站点适配 `CONFIG`（L124-L159）——仅 5 条

每条 `{site: RegExp, cb: () => {run, clear}}`。`startSpecialMatch` 只取**第一个**匹配项（L1503-L1514）。

### 3.1 javbus（L125-L128）
- 站点正则：`/^https:\/\/(www\.)?javbus\.com(?=\/?$|\/page\/\d+|\/search|\/genre|\/uncensored|\/star)/i`
  - 仅允许：首页/`/page/N`/`/search…`/`/genre…`/`/uncensored…`/`/star…`。
- 卡片选择器：`a.movie-box`
- 番号来源：`findCode('a.movie-box', 'date')` → 卡片内 **`<date>` 元素**的 `textContent`。
- 高亮对象即 `a.movie-box` 本身。

### 3.2 javlibrary（L129-L132）
- 站点正则：`/^https:\/\/www\.javlibrary\.com\/cn(?!(\/tl_bestreviews.php|\/publicgroups.php|\/publictopic.php))/i`
  - 必须带 `/cn`；负向前瞻排除 3 个非影片页：`tl_bestreviews.php`、`publicgroups.php`、`publictopic.php`。
- 卡片选择器：`.video`
- 番号来源：`.id` 的 `textContent`。

### 3.3 javdb（L133-L136）
- 站点正则：`/^https:\/\/(www\.)?javdb\.com(?!\/v)/i`
  - 负向前瞻排除 `/v`（影片详情页，页面本身已是番号页）。
- 卡片选择器：`.movie-list .item`
- 番号来源：`.video-title strong` 的 `textContent`。

### 3.4 jinjier.art（L137-L145）
- 站点正则：`/^https:\/\/jinjier\.art\/sql.*/i`
- 卡片选择器：`tbody tr`
- 番号来源：**函数式**选择器——`box.querySelector('td:nth-of-type(3)').textContent.split(' ')[0]`（第 3 列按空格切第一段）。
- 注：`td` 不存在时会抛 `Cannot read properties of null`，无空值保护。

### 3.5 fc2ppvdb（L146-L158）
- 站点正则：`/https:\/\/fc2ppvdb\.com/i`（**无 `^` 锚定**）
- 卡片选择器：`.flex section .container .relative`
- 番号来源：`a + span` 的 `textContent`；若不以 `fc2` 开头则**就地改写 DOM** 为 `fc2-${code}`（L153）。
- 缺陷：函数返回的是**改写前**的 `code`（L155 返回 `code` 而非 `span.textContent`），故返回值无 `fc2-` 前缀。
- **@match 缺口**：@match 里是 `fc2cmadb.com`，CONFIG 匹配的是 `fc2ppvdb.com`（L147 vs L12）——此分支在现有 @match 下不可达。

> 其余 9 个 @match 站点（manko.fun、missav.com、sukebei.nyaa.si、115.com、v.anxia.com、avbase.net、sehuatang.net、u3c3.com、u9a9.com）**没有 CONFIG 条目**，只能走通用文本替换（`startCommonMatch`），没有卡片描边高亮。

---

## 4. 基础设施层

| 函数/类 | 签名 | 行为 | 行 |
|---|---|---|---|
| `isTypeMagnetLike` | `(type) => boolean` | `type==='magnet' || type==='ed2k'` | L170-L172 |
| `getCodeByRegType` | `(match, type, fc2Prefix=false)` | 无 match→`undefined`；磁力类→`match[0]`；`fc2`→`fc2Prefix? 'fc2-'+m[1] : m[1]`；`uncensored`→`m[1]+m[2]`；其余→`m[1]+'-'+m[2]` | L174-L180 |
| `getSettings` | `() => object` | `{...defaults, ...GM_getValue('settings')}` | L188-L193 |
| `getOOFSettings` | 同上 | 键 `oofSettings` | L195-L200 |
| `getLocalCodeList` | `() => string[]` | `GM_getValue('localCodeList', [])` | L202-L204 |
| `noop` | `() => void` | 空函数，log 初值 | L215-L216 |
| `setInnerHTML` | `(element, html)` | 有 TrustedTypes policy 则 `policy.createHTML` 包裹 | L225-L228 |
| `getUniqueId` | `() => string` | `Math.random().toString(36).slice(2)` | L290-L292 |
| `getIcon` | `(name)` | jellyfin 做 `grad3` 去重替换 | L294-L300 |
| `throttle` | `(fn, threshhold=500, scope)` | 时间戳差 > 阈值才执行；`this` 捕获为箭头函数外层（无实际意义） | L302-L312 |
| `notify` | `(title, content, timeout=3000) => {close, update, element}` | 见 §4.1 | L314-L358 |
| `notifyWithConfirm` | `(title, content) => Promise<boolean>` | `timeout=0` 常驻，追加 `.jv-btn-group`＋"确定/取消" | L360-L378 |
| `throttleNotify` | — | `throttle(notify)`，500ms | L380 |
| `setStyle` | `(element, styles, isImportant=false)` | `style.setProperty(k, v, 'important'|'')` | L442-L446 |
| `request` | `(url, {method='GET', data, headers={}})` | 见 §5.1 | L481-L509 |
| `requestWithCookie` | `(url, config={})` | 注入 `cookie: oofSettings.cookie` 头 | L511-L514 |
| `getQuery` | `(params) => string` | 数组→`key[0]=v&key[1]=v`；`encodeURIComponent` 两侧；`null/undefined` 过滤 | L516-L526 |
| `addQuery` | `(base, params)` | base 以 `?` 结尾则直接拼，否则 `${base}?${query}`；空 query 原样返回 | L528-L533 |
| `convertFormValue` | `(value)` | `'true'/'false'/'undefined'/'null'` → 对应字面量，其余原样 | L786-L797 |
| `parseCookieTextToMap` | `(text) => Map` | 按 `/;\s*/` 切，再按 `=` 切（**`split('=')` 未限制次数，值内含 `=` 会截断**） | L1014-L1023 |
| `parseCookieArrayToText` | `(array) => string` | `name=value` 用 `;` 连接 | L1049-L1051 |
| `convertTextToElement` | `(text)` | 建 `div` → `setInnerHTML` → `firstChild` | L1085-L1089 |
| `setCopySetByType` | `(type, code)` | magnet→magnetSet，ed2k→ed2kSet，其余→codeSet | L1582-L1590 |

### 4.1 `notify` 结构（L314-L358）
- 根节点 `div.jv-notification`，`setInnerHTML` 三行拼接（`texts.filter(Boolean).join('\n')`，L323）：
  - `timeout &&` → `<span class='jv-close-icon'>{ICONS.close}</span>`（timeout=0 时**不渲染关闭按钮**）
  - `title` → `<div class='jv-title'>`
  - `content` → `<div class='jv-content'>`
- 返回 `{close, update, element}`；`update(newTitle,newContent)` 逐字段：存在则改 `textContent`，不存在则新建 div（类名由选择器 `slice(1)` 推出，L328-L347）。
- `timeout > 0` 才 `setTimeout(close, timeout)`（L350-L352）→ 多条通知会堆叠（无队列/去重），容器仅 `top:24px; right:24px`。

### 4.2 `addClickEvent({element, copyText, withCtrl=false, handler=noop})`（L247-L279）
统一交互原语，返回"解绑函数"：
- 拦截 `contextmenu`、`click`（`stopPropagation + preventDefault`，L248-L251、L271-L272），并 `mousedown`（L253-L273）：
  - **左键 (button 0)**：若 `withCtrl` 且未按 ctrl → `notify('请按住ctrl键再点击', '此举是为了防止不小心点错')` 并 return；否则 `handler(e)`。
  - **右键 (button 2)**：`copyText` 为字符串 → `copy({text})`；`copyText === null` → 交给 `handler(e)` 自行区分左右键；其余（`undefined`）→ 无动作。
- 缺陷：返回的解绑函数对 **`document`** 调 `removeEventListener`（L274-L278），而事件绑定在 `element` 上 → **实际从未解绑成功**，会累积重复监听。

### 4.3 `copy({text, desc})`（L241-L245）
`GM_setClipboard(text)` + `notify(desc || '复制成功', text)`；空 text 直接 return。

### 4.4 `openTab(url, ctrlKey=false)`（L230-L239）
```
const {serverUrl, openLinkInSameTab} = settings
if (ctrlKey || !openLinkInSameTab || new URL(serverUrl).origin === urlObj.origin)
    GM_openInTab(url, {active: !ctrlKey, insert: true, setParent: true})
else window.open(url, urlObj.origin)   // 命名窗口复用
```
- 语义：ctrl 点击总是新开**后台**页（active=false）；关闭 `openLinkInSameTab` 时永远新标签；开启时同源走命名窗口复用，异源仍新标签。

### 4.5 `class KeysEvent`（L382-L438）
- `constructor(eventType='keypress', interval=500)`：监听 `document` 的指定事件，`this.inputs=[]`（`{key,time}`），`this.eventMap = Map<string, Function[]>`。
  - 注意：构造函数里 `document.addEventListener(eventType, this.handler)` 依赖 **handler 是 class field 箭头函数**（L391），`on/off/trigger` 同为 class field（L403-L437），因此 this 绑定正常。
- `handler`（L391-L401）：`key = e.key.toLowerCase()`；`findLastIndex(({time}) => now-time > interval)` 找到第一个"过期"下标，`splice(0, index+1)` 清空过期前缀；push 新键后 `trigger()`。
- `trigger`（L403-L416）：`inputKeys = keys.join('')`；遍历 `eventMap`，`indexOf(keys) > -1` 即命中，执行全部 listener 后 `this.inputs.splice(startIndex, keys.length)` 消费按键；listener 抛错被 `try/catch` 吞掉并 `console.error`。
- `on(keys, listener)`（L418-L430）：空 keys 返回 `noop`；同键追加（`includes` 去重）；返回 `() => this.off(keys, listener)`。
- `off(keys, listener)`（L432-L437）：`findIndex` 未命中时为 -1 → `splice(-1,1)` **误删最后一个**。
- 单例 `keysEvent = new KeysEvent()`（L440）：默认 `keypress`、500ms。

### 4.6 `class AsyncQueue`（L448-L477）
- `constructor(concurrent = 5)`，字段 `activeCount`、`queue`。
- `push(promiseCreator)`：入队 + `next()`。
- `next()`：`activeCount < concurrent && queue.length` 时 shift 执行；`.then` 里 `activeCount--` 再 `next()`。
- **失败策略**：`.catch` → `console.error`、`activeCount = 0`、`queue.length = 0`（整队丢弃，fail-fast）。
- 单例 `queue = new AsyncQueue()`（L479）→ **并发 5**。

---

## 5. 网络层与 jellyfin/emby 查询链

### 5.1 `request(url, {method='GET', data, headers={}})`（L481-L509）
- 若 `new URL(url).origin === settings.serverUrl` → 追加 `headers['X-Emby-Token'] = settings.apiKey`（L483-L485）。
  - 即：**115 请求不带 token，jellyfin 请求带 token**；但判等是 `origin` 字符串 vs 完整 `serverUrl`，只有 `serverUrl` 无路径/无尾斜杠时才成立。
- `GM_xmlhttpRequest`：`Content-Type: application/json` 兜底（可被 headers 覆盖），`onload` 仅 `status === 200` 视为成功并 `JSON.parse(response.responseText)`（解析失败 reject）；其余状态 `reject(response)` 整体对象；`onerror: reject`。

### 5.2 `fetchItems(params)`（L535-L557）
固定参数（可被 `params` 覆盖）：

```
startIndex: 0, fields: 'SortName', imageTypeLimit: 1,
includeItemTypes: 'Movie', recursive: true,
sortBy: 'SortName', sortOrder: 'Ascending', limit: 2
```
- URL：`isEmby ? `${serverUrl}/emby/Items` : `${serverUrl}/Items``（L548）。
- 返回 `response.Items`。
- 失败：`throttleNotify('请求jellyfin/emby报错', '请检查apiKey与serverUrl是否设置正确', 0)`（**常驻不消失**）→ `console.error` → **rethrow**（L553-L556）。

### 5.3 `getItemByCode(code)`（L559-L567）
`codeMap` 命中直接返回（含 null）；否则 `fetchItems({searchTerm: code})`，取 `items?.[0] || null` 并写缓存。→ **每个番号只查一次，limit=2 只取首条**。

### 5.4 `requireCookie(cb)`（L569-L576）
`oofSettings.enable && !cookie` → `notify('缺失cookie', '打开115设置, 手动设置cookie; 或者去115登录, 再点击获取cookie')`，返回 `noop`。否则返回 `cb` 本身。
> 因其返回 `noop`（零参空函数），被包裹函数一旦在缺 cookie 时调用，得到 `undefined` 而非 Promise，调用方需容错。

---

## 6. 115 层

### 6.1 全部 HTTP 请求清单

| # | 方法 | URL | 参数/表单 | 成功处理 | 失败分支 | 行 |
|---|---|---|---|---|---|---|
| 1 | GET | `https://webapi.115.com/files` | `aid=1, cid, o=user_ptime, asc=0, show_dir=0, type=4, format=json, limit, offset` | `files.concat(response.data)`，`count = response.count`，`offset += limit` 循环至 `offset >= count` | 无 try/catch，异常上抛；`AsyncQueue` 会清队 | L615-L642 |
| 2 | GET | `https://webapi.115.com/files/search` | `search_value=keyword, format=json, limit=100` | `filterFiles(response.data)` 后逐条匹配、回写 `oofCodeMap`、必要时 `setOOFFiles()` | 无捕获 | L675-L714 |
| 3 | POST | `https://webapi.115.com/files/move` | header `application/x-www-form-urlencoded`；body `pid=dest&fid[0]=…`（`getQuery`） | `notify('移动成功', `共移动了${n}/${total}个文件`)`；本地把 `file.cid=dest` 并 `setOOFFiles()` | catch → `notify('移动失败')` + console | L728-L760 |
| 4 | POST | `https://webapi.115.com/rb/delete` | `fid[0]=file.fid&ignore_warn=1` | 从 `oofCodeMap` 删除 + `setOOFFiles()` + `notify('删除成功', file.n)`，`return true` | catch → `notify('删除失败')`，`return false` | L762-L784 |
| 5 | GET | `https://115.com/?ct=offline&ac=space&_=${Date.now()}` | — | 取 `{sign, time}` 用于离线签名 | 上抛至 #5 的 catch | L1319-L1322 |
| 6 | POST | `https://115.com/web/lixian/?ct=lixian&ac=add_task_url` | `url=magnet, uid, sign, time, wp_path_id=cid||null` | `response.state` 真 → `notify('离线任务添加成功','按住alt并单击对应的番号链接, 即可看到在线观看按钮')`；假 → `notify('离线任务添加失败', response.error_msg)` | catch → `notify('离线失败')`；`finally close()` 关常驻提示 | L1324-L1341 |

> 1/2/3/4 通过 `requestWithCookie` 带 `cookie` 头；5/6 同。所有请求共用 `request` 的 `X-Emby-Token` 判定（115 域名不等于 serverUrl，故不带）。

### 6.2 缓存与文件解析

| 函数 | 行 | 逻辑 |
|---|---|---|
| `setOOFFiles(files)` | L589-L592 | 省略参数时取 `[...oofCodeMap.values()]` → `GM_setValue('oofFiles')` |
| `initOOFCodeMap(forceRefresh=false)` | L594-L608 | 读 `oofFiles`；`force = length===0 || forceRefresh`；force 时 `getAllOFFFiles()` + `filterFiles()`；遍历写入 `oofCodeMap`；force 时持久化 |
| `clearOOFCodeMap()` | L610-L613 | `oofCodeMap.clear()` + 写 `[]` |
| `getAllOFFFiles` | L615-L642 | `requireCookie(async ({cid = 0} = {}) => …)`；`limit = parseInt(oofSettings.limit) || parseInt(defaultOOFSettings.limit)`（→500）；`type: 4` 即视频；`show_dir: 0` 不返回目录；日志：`视频总数量为${count}条, 每次获取${limit}条, 共分了${pageIndex}次请求` |
| `convertNumCode(code)` | L647-L651 | `'071021-001'` → `'20210710-001'`：`20${num1.slice(-2)}${num1.slice(0,-2)}-${num2}` |
| `convertBackNumCode(code)` | L655-L659 | 反向：`${num1.slice(4)}${num1.slice(2,4)}-${num2}`（`20210710-001` → `071021-001`） |
| `getKeyword({code,text,type})` | L661-L673 | `words=[code]`；`type==='num2'` 追加转换式；`text !== code` 追加 `text`；空格连接 |
| `getAndUpdateFileByCode` | L675-L714 | 非 forceCheck 直接 `oofCodeMap.get(code)`；forceCheck 才搜索。匹配规则：`file.code === code`，或 `type==='num2'` 且 `convertBackNumCode(file.code) === code`（命中后把 `file.code` 改回 `numCode` 并双写 map）。每轮都 `oofCodeMap.set(file.code, file)`。若未命中且 map 中有 → delete + 标记更新。最后统一 `setOOFFiles()`（仅在 `shouldUpdate` 时） |
| `filterFiles(files)` | L716-L726 | 跳过 `!file.play_long`（**非视频/无时长**）；`code = getParsedCode({text: file.n})`；无 code 跳过；写入 `file.code` |
| `getParsedCode({text, fc2Prefix=false})` | L578-L587 | 按 `fileRegList` 顺序（fc2→num2→censored→uncensored）首个命中即返回 `toLowerCase()`，否则 `null` |

### 6.3 Cookie 体系

| 函数/常量 | 行 | 逻辑 |
|---|---|---|
| `requiredCookieNames` | L1012 | `['UID','CID','SEID','KID']` |
| `setCookies(text, expiresIn)` | L1025-L1047 | 解析后校验 4 个必需名，缺任一 → `notify(`Cookie 缺少 ${name}`)` 并中止；`expires = parseInt(expiresIn) || 30`；逐个 `GM_cookie.set({domain:'.115.com', path:'/', secure:false, httpOnly:true, expirationDate: now/1000 + 86400*expires})`；成功 → `notify('Cookie 设置成功', `最长有效期为${expiresIn}天`)`（用原始字符串而非解析值） |
| `getCookieAfterLogin()` | L1053-L1073 | `GM_cookie.list({domain:'.115.com'}, cb)`；`error` → console；`location.hostname !== '115.com'` → `notify('请在115页面上获取Cookie')`；有 cookies → `parseCookieArrayToText` → 写 `oofSettings.cookie` + `GM_setValue('oofSettings')` + `oofModal.refresh()`；无 → `notify('Cookie 不存在, 请先登录')` |
| `getUserId()` | L1304-L1312 | 从 cookie 取 `UID`，`UID.match(/(\d+)_/)` 取 `match[1]` |

### 6.4 文件操作

- `moveFiles`（L728-L760，`requireCookie`）：`move.split(/\s*:\s*/)` 取 `[src,dest]`，缺一 → `notify('移动失败','请设置移动源和目标目录')`；拉取源目录全量 → `filterFiles` → 空则 `notify('源目录为空')` 返回（**单参数调用 notify，content 为 undefined**）。
- `deleteFile(file)`（L762-L784，`requireCookie`）：`await notifyWithConfirm(`确定从115中删除 ${file.n} 吗?`)` → 取消即 return。
- `addOfflineTask(magnet)`（L1314-L1342，`requireCookie`）：先 `notify('正在添加离线任务', magnet, 0)` 常驻，`finally close()` 保证关闭。

---

## 7. UI 层

### 7.1 `class ConfigModal`（L799-L932）

`constructor({title='设置', getFormData, onSubmit, onShow, extraButtons, defaultData, buildItems})`（L800-L809），字段 `initialized=false`。

| 方法 | 行 | 行为 |
|---|---|---|
| `init()` | L811-L833 | `this.formData = getFormData()`；`create()`；`querySelector` 取 `.jv-form`/`.jv-submit`/`.jv-reset`/`.jv-close-icon`/`.jv-restore`；绑 `submit`/`hide`/`refresh`/`restore`；`buildExtraButtons()`；`document.body.append(modal)`；`initialized = true`（**懒加载，首次 show 才建 DOM**） |
| `buildExtraButtons()` | L835-L856 | 无 `extraButtons` 则 return；建 `div.jv-btn-group` 插到 `this.form.after(btnGroup)`；每项解构 `{withCtrl = true, onclick, ...others}`，`onclick` 存在时用 `addClickEvent`（默认**需要 ctrl**），其余属性 `btn[key] = value` 直接赋给 DOM |
| `buildFormItems()` | L858-L872 | 有 `buildItems` 则委派；否则遍历 `Object.keys(defaultData)` 生成 `div.jv-form-item` + `<label for='jv-label-id-${key}'>${key}: </label>` + `<input type='text' name='${key}' value='${formData[key]}' id='jv-label-id-${key}'/>` |
| `create()` | L874-L892 | `div.jv-modal` + 结构：`.jv-close-icon` → `.jv-section` → `.jv-title` → `form.jv-form` → `.jv-btn-group`（确定 `.jv-submit` / 重置 `.jv-reset` / 恢复默认 `.jv-restore`） |
| `show` | L894-L901 | 未初始化先 `init()`；`display='block'`；`refresh(this.formData)`；`onShow?.()` |
| `hide` | L903-L905 | `display='none'` |
| `refresh(formData)` | L907-L910 | `this.formData = formData || getFormData()`；重建表单 innerHTML |
| `restore` | L912-L915 | 用 `defaultData` 重建（**不写存储，需再点确定**） |
| `getRealTimeFormData` | L917-L924 | `new FormData(this.form)`，逐项 `convertFormValue(value.trim())` |
| `submit` | L926-L931 | 取实时数据 → `formData` → `onSubmit?.(data)` → `hide()` |

### 7.2 三个实例

**`configModal`（L934-L943）**：`defaultData=defaultSettings`，`getFormData=getSettings`；提交 → `settings=formData`、`GM_setValue('settings', formData)`、`notify('设置成功')`、`restart()`。

**`oofModal`（L952-L988）**：`title='115设置'`，`defaultData=defaultOOFSettings`，`getFormData=getOOFSettings`，`onShow=refreshClearBtn`；提交 → 写 `oofSettings` + `GM_setValue('oofSettings')` + `setCookies(formData.cookie, formData.expiresIn)` + `restart()`。
额外按钮（**均需按住 ctrl 才触发**）：
1. `获取115Cookie` → `getCookieAfterLogin`
2. `刷新所有缓存` → `await initOOFCodeMap(true)` + `refreshClearBtn()`
3. `清除所有缓存(${oofCodeMap.size})`，`id='jv-refresh-clear-btn'` → `clearOOFCodeMap()` + `refreshClearBtn()`
4. `批量移动文件` → `moveFiles`

**`localCodeModal`（L990-L1010）**：`title='手动输入番号'`，`buildItems` 返回 `<textarea name='localCodeList' style='width: 1100px; height: 500px;' id='jv-local-code-textarea'>${formData.localCodeList.join(', ')}</textarea>`；`defaultData={localCodeList: []}`；提交：`split(/[,;\s]\s*/)` → `getParsedCode({text: code, fc2Prefix: true})` → `filter(Boolean)` → 写 `localCodeList` + `GM_setValue` + `this.refresh({localCodeList})` + `notify('设置成功', `共设置番号${n}个`)`。
> `this` 在 `submit` 中通过 `this.onSubmit?.(data)` 调用仍是实例（成员调用），故 `this.refresh` 可用。

`refreshClearBtn`（L945-L950）：`document.querySelector('#jv-refresh-clear-btn')` 存在则把 textContent 改为 `` `清除所有缓存(${oofCodeMap.size})` ``。

### 7.3 CSS 全量（`addStyle`，L1611-L1774）

四个样式片段（模板函数，供嵌套复用）：
- `baseColor()`：`color: rgba(0, 0, 0, 0.88); background: #fff; border: 1px solid #d9d9d9;`
- `baseContainerStyle()`：`baseColor` + `font-size:14px; line-height:1.5; padding:20px 24px; border-radius:8px; box-shadow: 2px 2px 2px 1px rgba(0,0,0,0.08), -2px -2px 2px 1px rgba(0,0,0,0.08);`
- `baseBtnStyle()`：`baseColor` + `height:2.2em; padding:0 15px; outline:none; border-radius:4px; font-size:13px; box-shadow:0 2px 0 rgba(0,0,0,0.02); cursor:pointer;`
- `focusBtnStyle()`：`border:1px solid #1677ff; box-shadow:0 2px 0 rgba(5,145,255,0.1);`

类名清单（含关键属性）：

| 选择器 | 关键样式 | 行 |
|---|---|---|
| `.jv-link` | `display:inline-flex; align-items:center; flex-wrap:nowrap; cursor:pointer` | L1643-L1648 |
| `.jv-svg, .jv-oof-svg, .jv-alist-svg` | `margin:0 2px; width:1.2em; max-width:32px; vertical-align:middle; cursor:pointer` | L1649-L1655 |
| `.jv-local-icon` | 圆角 50%、`width/height:1.4em`、`background:#243fbf`、`color:#fff`、`font-size:14px`、`font-weight:700`、`cursor:default` | L1656-L1669 |
| `.jv-oof-btn` | `baseBtnStyle` + `background:#1677ff; color:#fff; height:1.7em; line-height:1.7; margin:0 2px; padding:0 6px; font-size:12px; border:none` | L1670-L1680 |
| `.jv-modal` | `baseContainerStyle` + `position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); z-index:1100; overflow:auto; display:none` | L1681-L1690 |
| `.jv-section` | `width:1100px; margin:20px 0` | L1691-L1694 |
| `.jv-section .jv-title` | `font-weight:bold; font-size:22px; margin:20px 0; text-align:center` | L1695-L1700 |
| `.jv-form` | `display:flex; flex-wrap:wrap; justify-content:space-between; max-width:unset` | L1701-L1706 |
| `.jv-form-item` | `display:flex; justify-content:space-between; align-items:center; margin:12px 0; width:500px` | L1707-L1713 |
| `.jv-form input, .jv-form textarea` | `baseBtnStyle` + `font-size:14px; box-sizing:border-box; width:300px; padding:0 11px; cursor:text; height:2.2em; line-height:2.2` | L1714-L1723 |
| `.jv-form input:focus, .jv-form textarea:focus` | `focusBtnStyle` | L1724-L1726 |
| `.jv-btn-group` | `margin-top:20px; text-align:center` | L1727-L1730 |
| `.jv-btn-group button` | `baseBtnStyle` + `margin-right:5px` | L1731-L1734 |
| `.jv-btn-group button:hover` | `focusBtnStyle` + `color:#1677ff` | L1735-L1738 |
| `.jv-close-icon` | `position:absolute; right:0; top:0; cursor:pointer; padding:10px`；`:hover{color:red}` | L1739-L1748 |
| `.jv-notification` | `baseContainerStyle` + `position:fixed; z-index:100001; top:24px; right:24px` | L1749-L1755 |
| `.jv-notification .jv-title` | `margin-bottom:8px; font-size:16px; padding-right:24px` | L1757-L1761 |
| `.jv-notification .jv-content` | `max-height:500px; overflow:auto; white-space:pre` | L1763-L1767 |

- 另有 `//` 行过滤：`css.split('\n').filter(line => !line.trim().startsWith('//'))` 再 `GM_addStyle`（L1769-L1773）。
- 未在 CSS 中定义但被代码使用的类/属性：`.jv-submit`、`.jv-reset`、`.jv-restore`（仅靠 `.jv-btn-group button` 兜样式）、`data-jv-outline`、`data-jv-outline-priority`、`data-jv-code`。

---

## 8. DOM 改写层

### 8.1 `createLink(text, code, type)`（L1365-L1418）——每个番号链接的工厂

1. 建 `<a>`，`append(text)`，`className='jv-link'`，`setAttribute('data-jv-code', code)`（L1366-L1369）。
2. 取色：磁力类用 `magnetColor`，否则 `linkColor`（L1372-L1373）。
3. `setCopySetByType(type, code)` → 登记到三个 Set（L1374）。
4. `oofEnable && isMagnetLike` → `addOfflineBtn(link, code)`（此处 `code` 就是磁力/ed2k 全文，L1375-L1377）。
5. `handler`（L1378-L1403）——完整点击语义：
   - **磁力类**：`type === 'magnet'` → `window.open(code, '_self')`（当前页唤起客户端）；`ed2k` **无动作**。
   - **普通番号 + alt + 115 开启**：`checkWatchIcon({forceCheck: true, update: true})` → 存在则 `setStyle(link,{color: linkExistColor})`，不存在 `notify(`${code}在你的115中不存在`)`。
   - **普通番号其他情况**：先把颜色改为 `linkVisitedColor`，然后
     - `e.shiftKey` → `openSiteByCode(secondarySite, code, e)`
     - 否则 `type === 'fc2'` → `openSiteByCode(fc2Site || openSite, code, e)`
     - 否则 `openSiteByCode(openSite, code, e)`
6. `addClickEvent({element: link, handler, copyText: code})` → **右键复制番号**（L1404-L1408）。
7. 非磁力类：`queue.push` 异步 `checkCodeExist({updateIcon: true, type})`，`isExist` 则改 `linkExistColor`（L1409-L1416）。

### 8.2 文本替换

| 函数 | 行 | 行为 |
|---|---|---|
| `replaceCodeWithLink(text, regItem)` | L1420-L1443 | 用**单一类型**的 g 正则循环 `exec`；`while(match)` 逐段 `text.slice` 拼 `DocumentFragment`；每段 `getCodeByRegType(match, type)` → `toLowerCase()` → `createLink(match[0], code, type)`（**链接文字是原始匹配串，不是规范化番号**）；尾部余文补上；无匹配返回 `null` |
| `handleTextNode(node)` | L1445-L1455 | 遍历 `textRegList`，**第一个成功的类型即 `node.replaceWith(fragment)` 并 return** → 同一文本节点内不同类番号只处理一类（magnet→ed2k→fc2→num2→censored→uncensored 优先级） |
| `traverseTextNodes(handler)` | L1457-L1470 | `document.createNodeIterator(document.body, NodeFilter.SHOW_TEXT, filter)`；filter：父节点是带 `data-jv-code` 的 `<a>`，或父节点 `id === 'jv-local-code-textarea'` → `FILTER_SKIP`；否则 ACCEPT；逐个 `nextNode()` 调 handler |
| `handleLink(node)` | L1472-L1478 | 取 `href`，`REG.magnet` 或 `REG.ed2k` 匹配 → `addOfflineBtn(node, match[0])` |
| `traverseLinks(handler)` | L1480-L1490 | `SHOW_ELEMENT` 迭代器；非 `<a>` 或已有 `data-jv-code` → SKIP |
| `traverse()` | L1492-L1497 | 先文本替换；`oofSettings.enable` 时才遍历链接加"115离线"按钮 |

### 8.3 图标注入

| 函数 | 行 | 行为 |
|---|---|---|
| `addLocalIcon(link)` | L1075-L1083 | 已有 `.jv-local-icon` 则 return；建 `span.jv-local-icon`，`textContent='L'`，`addClickEvent({element: icon})`（**无 copyText、无 handler → 左右键都无反应，纯标记**），append |
| `addIcon(link, item)` | L1091-L1110 | 已有 `.jv-svg` 则 return；emby → `ICONS.emby` + `${serverUrl}/web/index.html#!/item?id=${item.Id}&serverId=${item.ServerId}`；jellyfin → `getIcon('jellyfin')` + `${serverUrl}/web/index.html#!/details?id=${item.Id}`；`copyText = url`（右键复制播放页地址），`handler = e => openTab(url, e.ctrlKey)` |
| `checkWatchIcon({link, code, text, type, forceCheck, update})` | L1258-L1302 | 取 `oofIcon=.jv-oof-svg`、`alistIcon=.jv-alist-svg`；`!forceCheck && oofIcon` 直接 `return true`（**不发请求**）；`file = getAndUpdateFileByCode(...)`；`!update || !link` → 返回 file；有 file → `bindEvent` 绑定 `handleOOFIconClick`（`copyText:null` 让 handler 自己分左右键）与（`alistEnable` 时）`alistIconClick`；已有 oofIcon 则先 `removeWatchIconEvent?.()` 再重绑，否则新建 `ICONS.oof` 与可选 `ICONS.alist` 并 append；无 file → 移除两个图标；返回 file |
| `handleOOFIconClick(file, link)` | L1216-L1228 | `e.altKey` → `deleteFile(file)`，成功后移除 `.jv-alist-svg` 与 `.jv-oof-svg`；否则 `openSiteByCode(oofSettings.openSite, file.pc, e)` |
| `alistIconClick(file)` | L1230-L1255 | 缺 `alistUrl`/`cidPair` → `notify('缺少参数','请先设置alistUrl和cidPair')`；`getCidMap(cidPair).get(file.cid)` 取不到 → `notify('没找到对应的alist目录, 请检查设置')`；`url = new URL(alistUrl.replaceAll('${dir}',dir).replaceAll('${file}',file.n).replace('/d',''))`（**只替换第一个 `/d`**）；`downloadUrl = `${origin}/d${pathname}``；左键 alt → `window.open(downloadUrl,'_self')`，否则 `openTab(url.href, ctrlKey)`；右键 → `copy({text: downloadUrl, desc:'下载链接已复制'})` |
| `getCidMap(cidPair)` | L1212-L1214 | `split(/\s*;\s*/)` → 再 `split(/\s*:\s*/)` → `new Map` |
| `addOfflineBtn(parent, magnet)` | L1344-L1358 | 非 115 开启则 return；已有 `.jv-oof-btn` 则 return；建 `button.jv-oof-btn`，文字 `'115离线'`，`addClickEvent({withCtrl: true, handler: () => addOfflineTask(magnet), url: magnet})`（`url` 为多余属性），append |
| `clearOOFBtns()` | L1360-L1363 | 删除全部 `.jv-oof-btn, .jv-oof-svg` |

### 8.4 `checkCodeExist({link, code, text, updateIcon, type})`（L1112-L1162）

三级"或"条件，短路优化：

| # | 数据源 | `andCondition` | `orCondition` | cb 行为 |
|---|---|---|---|---|
| 1 | jellyfin/emby | `settings.enable` | `false` | `getItemByCode(code)`；`updateIcon && item` → `addIcon(link, item)`；返回 item |
| 2 | 115 | `oofSettings.enable` | `oofSettings.enable && forceShowOOFBtn` | `checkWatchIcon({link, code, text, type, forceCheck: false, update: updateIcon})` |
| 3 | 本地 | `settings.localCodeEnable` | `localCodeEnable && forceShowLocalBtn` | `type` 存在：`type==='fc2'` 时 `code = 'fc2-'+code`，`localCodeList.includes(code)`；`type` 为空（findCode 调用）：`localCodeList.some(localCode => localCode.includes(code))`。存在且 `updateIcon` → `addLocalIcon(link)` |

循环体：`if ((!isExist && andCondition) || orCondition) { result = await cb(); isExist = isExist || result }`（L1155-L1160）。
→ 已命中后，只有 `forceShow*` 为真才会继续查后续源（用于叠加图标）。

### 8.5 `findCode(boxSelector, codeSelector)`（L1164-L1200）

返回 `{run, clear}` 闭包。

**前置校验**（L1165-L1170）：`jellyfinEnable && (!apiKey || !serverUrl)` → `notify('缺少必填项','填写apiKey和serverUrl或者关闭jellyfin/emby功能')` + `configModal.show()` + return（`run/clear` 均为 undefined，调用方 `clear?.()` 需容错）。

**`run()`**（L1171-L1187）：
1. `document.querySelectorAll(boxSelector)`。
2. `box.hasAttribute('data-jv-outline')` → 跳过（幂等）。
3. `code = 函数式选择器(box)` 或 `box.querySelector(codeSelector)?.textContent`；**`if (!code) return`** —— 是 `return` 而非 `continue`，**任一卡片取不到番号就中断整轮**（缺陷）。
4. 备份原描边：`data-jv-outline = box.style.outline`、`data-jv-outline-priority = box.style.getPropertyPriority('outline')`。
5. `code.toLowerCase()`；`queue.push` → `checkCodeExist({link:null, code, text:code, updateIcon:false, type:null})`。
6. `(!reverseEmphasis && !isExist) || (reverseEmphasis && isExist)` → `setStyle(box, {outline: emphasisOutlineStyle}, true)`（强制 `!important`）。

**`clear()`**（L1188-L1197）：对每个 box 读回两个 data 属性 → 移除属性 → `setStyle(box, {outline}, priority)` 复原（priority 为 `''` 时等价于普通优先级）。

### 8.6 其他

| 函数 | 行 | 行为 |
|---|---|---|
| `openSiteByCode(site, code, e)` | L1202-L1210 | 空 site return；`site.replaceAll('${code}', code)`；`e.button===0` → `openTab(url, e.ctrlKey)`；`e.button===2` → `copy({text: url})` |
| `removeAD()` | L1577-L1580 | 删除 `#js_common_mini-dialog` 与 `.vt-headline > div:last-child` |
| `copyByType(type)` | L1592-L1609 | 返回 handler：按 type 取 magnetSet/ed2kSet/codeSet → `values.join('\n')` → `GM_setClipboard` + `notify(`成功复制${length}条`, content)`；空则不动作 |
| `clearCommonMatchDoms()` | L1517-L1524 | 所有 `.jv-link` → `link.replaceWith(link.firstChild)`，随后 `parent.normalize()` 合并文本节点 |
| `clearDoms()` | L1537-L1542 | `clearSpecialMathcDoms?.()` + `clearCommonMatchDoms()` + `clearOOFBtns()`（**不清除已注入的 `.jv-svg`/`.jv-local-icon`**） |
| `clearAll()` | L1544-L1548 | `clearDoms()` + 解绑 `clearSpecialMatchEvent`、`clearCommonMatchEvent`（二者为 `keysEvent.on` 返回的 off 闭包） |

---

## 9. 生命周期

### 9.1 `startSpecialMatch()`（L1501-L1515）
```
for (const {site, cb} of CONFIG)
    if (!site.test(location.href)) continue
    const {run, clear} = cb()          // clear 存全局 clearSpecialMathcDoms
    clearSpecialMatchEvent = keysEvent.on(hotKeys, run)
    if (triggerOnload) run()
    return                             // 只处理第一个匹配
```

### 9.2 `startCommonMatch()`（L1527-L1535）
`clearCommonMatchEvent = keysEvent.on(hotKeys, () => traverse())`；`triggerOnload` 立即 `traverse()`。

### 9.3 `async restart()`（L1550-L1575）
1. `debug` 真 → `log = console.log.bind(console)` 且 `unsafeWindow.top.oofCodeMap = oofCodeMap`；否则 `log = noop`。
2. **`if (location.origin === serverUrl) settings.enable = false`**（L1559-L1561）——在 jellyfin 服务器页面上关闭自身过滤，避免渲染自身界面；只改内存副本，不写存储。
3. 打印 `jellyfin过滤插件已启动...` + 两份设置。
4. `clearAll()`（幂等重置）。
5. `oofEnable` 时 `await initOOFCodeMap()`（有缓存则不发请求）。
6. `startSpecialMatch()` → `startCommonMatch()`。

### 9.4 `start()`（L1776-L1788）
1. 读 4 个快捷键。
2. `addStyle()`。
3. `GM_registerMenuCommand('设置', configModal.show)` / `('115设置', oofModal.show)` / `('手动输入番号', localCodeModal.show)`（L1779-L1781）。
4. `keysEvent.on(recoverHotKeys, clearDoms)`、`copyMagnetHotKeys→copyByType('magnet')`、`copyEd2kHotKeys→copyByType('ed2k')`、`copyCodeHotKeys→copyByType('code')`（L1782-L1785）。
5. `removeAD()`；`restart()`（L1786-L1787）。

---

## 10. 交互链路（用户操作 → 程序反应）

| 操作 | 条件 | 结果 |
|---|---|---|
| 左键单击番号链接 | 115 未开启 / 未按 alt | 先变 `linkVisitedColor`，再按 shift/fc2/默认 三选一跳转（新标签或复用窗口） |
| 左键单击 + shift | — | 跳 `secondarySite`（javdb 搜索） |
| 左键单击 fc2 番号 | 无 shift | 跳 `fc2Site || openSite` |
| 左键单击 + alt | 115 开启 | 实时搜索 115；命中→链接变 `linkExistColor` 并挂 oof/alist 图标；未命中→`notify('{code}在你的115中不存在')` |
| 左键单击磁力 | type=magnet | `window.open(magnet, '_self')` 交给本地下载器 |
| 左键单击 ed2k | type=ed2k | **无反应**（仅右键可复制） |
| 右键单击番号链接 | — | `GM_setClipboard(code)` + `notify('复制成功', code)` |
| 右键单击磁力/ed2k | — | 复制对应链接全文 |
| 点击 jellyfin/emby 图标 | 左键 | `openTab(播放页 url, ctrlKey)`，ctrl 则后台开 |
| 右键 jellyfin/emby 图标 | — | 复制播放页 URL（`copyText: url`） |
| 点击 `L` 本地图标 | 任意键 | 无反应（装饰标记，`cursor:default`） |
| 点击 115 图标 | 左键 | 跳 `oofSettings.openSite`，`${code}` ← `file.pc`（pickcode）；右键复制该 URL |
| 点击 115 图标 + alt | — | `notifyWithConfirm('确定从115中删除 {file.n} 吗?')` → 确认后 `POST /rb/delete`，成功即移除 oof/alist 图标 |
| 点击 alist 图标 | 左键 | 打开 `alistUrl` 替换后的浏览页；ctrl 决定前台/后台 |
| 点击 alist 图标 + alt | 左键 | `window.open(downloadUrl, '_self')` 触发浏览器下载 |
| 右键 alist 图标 | — | 复制 `downloadUrl`（提示"下载链接已复制"） |
| 点击"115离线"按钮 | 需按住 ctrl | 取 sign → 提交离线任务 → 成功提示"按住alt并单击对应的番号链接…" |
| 设置弹窗内额外按钮 | 需按住 ctrl | 同理（`withCtrl` 默认 true） |
| 键盘输入 `ee` `ee` | 500ms 内连击 | 触发当前站点过滤（special run 或 traverse） |
| 键盘输入 `ss` | — | `clearDoms()` 还原页面（描边 + 链接拆回文本 + 移除离线按钮） |
| 键盘输入 `aa` | — | 复制全部磁力（换行分隔） |
| 键盘输入 `qq` | — | 复制全部 ed2k |
| 键盘输入 `ww` | — | 复制全部番号（codeSet） |
| 油猴菜单"设置" | — | `configModal.show()` 懒建 23 字段表单 |
| 油猴菜单"115设置" | — | `oofModal.show()` + 刷新缓存计数 |
| 油猴菜单"手动输入番号" | — | `localCodeModal.show()` 1100×500 文本框 |

> 快捷键实现细节：`KeysEvent` 累积**每个 keypress 的小写字符**，500ms 无输入即视为新一轮；匹配是 `indexOf` **子串**匹配，所以输入 `aaa` 会先命中 `aa` 并消费掉这两个字符。

---

## 11. 缺陷/陷阱清单（写文档时值得单列）

1. `addClickEvent` 解绑函数在 `document` 上 `removeEventListener`（L274-L278）——监听永不移除。
2. `handleLink` 的 `addOfflineBtn` 只对 `<a href>` 加按钮，但 `createLink` 已给磁力链接加了按钮（L1375），`traverseLinks` 又跳过 `data-jv-code`（L1483），故不重复；然而 `clearOOFBtns` 只清 `.jv-oof-btn`，`addClickEvent` 绑定随之泄漏。
3. `findCode.run` 用 `return` 而非 `continue`（L1176）→ 一个卡片无番号则整轮中止。
4. `findCode` 前置校验失败时返回 `undefined`，但 `startSpecialMatch` 直接解构 `const {run, clear} = cb()`（L1507）→ 会抛 `Cannot destructure property 'run' of undefined`。
5. CONFIG 的 `fc2ppvdb.com`（L147）与 @match 的 `fc2cmadb.com`（L12）不一致 → 该适配分支不可达。
6. fc2 适配函数改写了 DOM 却返回旧 `code`（L152-L155）。
7. `checkCodeExist` 对 `type==='fc2'` 会就地重写 `code` 形参（L1141）→ 后续本地判断用带前缀值，而调用方 `createLink` 传入的是不带前缀的 `code`（`getCodeByRegType(match, type)` 默认 `fc2Prefix=false`）；两者靠"本地列表存 `fc2-` 前缀"对齐。
8. `openTab` 中 `new URL(serverUrl).origin === urlObj.origin` 与 `request` 的 `origin === settings.serverUrl` 两种判等方式不一致（一个用 origin，一个用原始字符串）。
9. `throttle` 的 `const context = scope || this` 在箭头函数内 —— `this` 为模块级（严格模式 `undefined`），scope 未传时 `fn.apply(undefined, args)`。
10. `parseCookieTextToMap` 用 `item.split('=')` 无 limit → 值含 `=` 被截断。
11. `KeysEvent.off` 未命中时 `splice(-1,1)` 误删。
12. `AsyncQueue` 任一任务失败即清空整队（L470-L474）→ 一个卡片异常会静默丢弃其余全部过滤任务。
13. `notify` 无数量上限/去重，批量失败时会堆出多个同样通知（仅 `throttleNotify` 每 500ms 限一次）。
14. `restart` 中 `settings.enable = false` 只改内存，不写 `GM_getValue`，并在 `clearAll` 之前执行——同页重载设置后会恢复。
15. `handleTextNode` 每节点只处理首个匹配正则类型；一个文本节点里同时存在 magnet 与番号时只替换 magnet。
16. `moveFiles` 中 `notify('源目录为空')` 与 `notify('移动失败')` 只有 title。
17. `GM_unregisterMenuCommand`、`GM_info` 申请但未用。

---

## 12. 魔法数字/常量速查

| 值 | 语义 | 行 |
|---|---|---|
| 500 | `throttle` 默认阈值 / `KeysEvent` 默认 `interval` | L302、L383、L380 |
| 3000 | `notify` 默认超时 ms | L314 |
| 5 | `AsyncQueue` 默认并发 | L449 |
| 2 | `fetchItems` 的 `limit`（只取首条） | L542 |
| 100 | 115 搜索 `limit` | L679 |
| 500 | 115 全量拉取默认每页（字符串） | L110 |
| 30 | cookie 默认有效期（天） | L1033 |
| `'o=user_ptime', asc:0, type:4` | 115 按上传时间倒序、只取视频 | L621-L624 |
| `aid: 1` | 115 文件列表 aid | L619 |
| `z-index: 1100` / `100001` | 弹窗 / 通知 | L1687 / L1752 |
| `1100px` / `500px` / `300px` | 弹窗宽 / 表单项宽 / 输入框宽 | L1692 / L1712 / L1718 |
| `max-height: 500px` | 通知内容滚动高度 | L1764 |
| `24px` | 通知距顶/右 | L1753-L1754 |
| `20px 24px` / `8px` | 容器内边距 / 圆角 | L1621-L1622 |
| `1.2em` `1.4em` `2.2em` `1.7em` | 图标/本地标/按钮高度 | L1651、L1660-L1661、L1628、L1674 |
| `#243fbf` `#1677ff` `#d9d9d9` `#fff` `red` | 本地标底/主题蓝/边框/白/关闭悬停 | L1664、L1638、L1615、L1665、L1747 |
| `#236ED0FF` `#424F5FFF` `#2A7B5FFF` `orange` | 默认/已访问/已存在/磁力 链接色 | L81-L87 |
| `2px solid red` | 高亮描边 | L89 |
| `40` hex、`6-8`、`4-8`/`3-4`、`2-9`/`3-6`、`3-6` | 各正则的数字边界 | L162-L167 |
| `'grad3'` | jellyfin 渐变 id 占位 | L284、L297 |
| `'jvJellyfinPolicy'` | TrustedTypes policy 名 | L220 |
| `jellyfinFilterScript` | 单例锁变量名 | L40、L44 |
| `[]` / `{}` | `oofFiles` / `localCodeList` 默认 | L595、L203 |
