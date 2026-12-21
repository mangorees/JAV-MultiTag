# Sukebei JAV Enhancer — 逐行技术笔记

> 源文件：`Sukebei JAV Enhancer.user.js`，共 309 行。全文自执行 IIFE（L16–L309），`'use strict'`（L17）。

---

## 1. 元数据块（L1–L14）

| 字段 | 值 | 行 |
|---|---|---|
| `@name` | Sukebei JAV Enhancer | L2 |
| `@namespace` | `https://github.com/reesgogo` | L3 |
| `@version` | `1.9.0` | L4 |
| `@description` | Sukebei.nyaa.si 增强工具 - 完整番号识别 + 三列复制 | L5 |
| `@author` | Grok + rees | L6 |
| `@match` | `https://sukebei.nyaa.si/*` | L7 |
| `@grant` | `GM_setValue`、`GM_getValue`、`GM_addStyle`、`GM_setClipboard`、`GM_xmlhttpRequest` | L8–L12 |
| `@run-at` | `document-end` | L13 |

无 `@require`，无外部库依赖；无框架，纯原生 DOM。

---

## 2. 模块级状态（L19–L28）

| 变量 | 类型 | 初始值 | 行 |
|---|---|---|---|
| `config` | object | `GM_getValue('sukebei_config', {autoQuery:true, concurrency:2, cacheEnabled:true})` | L19–L23 |
| `cache` | object | `GM_getValue('sukebei_cache', {})` | L25 |
| `processingQueue` | array | `[]`，元素为无参闭包 `() => processRow(row)` | L26 |
| `isProcessing` | boolean | `false`，`processQueue` 的重入锁 | L27 |
| `processedRows` | `WeakSet` | `new WeakSet()`，存放已处理 `<tr>` | L28 |

### GM 存储键（共 2 个）

1. `sukebei_config` — 读 L19、写 L259；默认 `{autoQuery:true, concurrency:2, cacheEnabled:true}`。
2. `sukebei_cache` — 读 L25、写 L132（命中时逐条落盘）、L266（清空写 `{}`）；默认 `{}`。
   - 结构：`cache[originalCode] = { date, source:'AVBase', code }`（L130–L131）。
   - key 是**查询前的原始番号**，不是补全后的变体；`code` 字段记录实际命中的变体。

`config.cacheEnabled` 只在 L118 读取一次判断；设置面板**不暴露**该开关（只有 autoQuery 与 concurrency）。

---

## 3. 注入样式（L30–L52）

`GM_addStyle` 一段模板字符串，全部规则带 `!important`（`.sukebei-result`、`.select-checkbox`、`.toast` 部分是混合）。

| CSS 类名 | 关键属性 | 行 |
|---|---|---|
| `.sukebei-enhancer-panel` | `position:fixed`、`left:5px`、`top:35%`、`z-index:2147483647`、`width:52px`、`background:rgba(15,15,25,0.95)`、`border:1px solid #ff4081`、`border-radius:8px`、`padding:8px` | L31–L36 |
| `.sukebei-enhancer-btn` | `display:block`、`width:100%`、`height:42px`、`line-height:42px`、`font-size:18px`、渐变 `linear-gradient(135deg,#ff4081,#f50057)`、`border-radius:6px` | L37–L43 |
| `.sukebei-enhancer-btn:hover` | `transform:scale(1.08)` | L44 |
| `.sukebei-result` | `font-size:12.5px`、`color:#4ade80`、`background:rgba(0,0,0,0.6)`、`border-radius:4px`、`line-height:1.4` | L45–L48 |
| `.processed-row` | `border-left:3px solid #4ade80` | L49 |
| `.select-checkbox` | `margin-right:8px`、`transform:scale(1.2)`、`cursor:pointer` | L50 |
| `.toast` | `position:fixed`、`top:20px`、`right:20px`、`padding:12px 20px`、`z-index:2147483647`、`font-weight:bold` | L51 |

---

## 4. `CODE_PATTERNS`（L55–L61）— 五组正则，逐条原文

注释 L54：「用户提供的完整番号识别规则」。数组顺序即匹配优先级。

| # | 正则 | 行 | 说明 |
|---|---|---|---|
| 1 | `/FC2-PPV-?(\d{6,8})/i` | L56 | FC2 带 `PPV`，连字符可选，数字 6–8 位 |
| 2 | `/FC2PPV-?(\d{6,8})/i` | L57 | FC2 无连字符 |
| 3 | `/FC2-?(\d{6,8})/i` | L58 | FC2 裸前缀 |
| 4 | `/(SSIS\|SSNI\|SONE\|IPX\|IPZZ\|MIDE\|MIDV\|MIAA\|MIFD\|JUQ\|JUL\|PRED\|DASS\|CAWD\|ABP\|ABF\|STAR\|STARS\|SDDE\|SDMM\|EBOD\|WANZ\|FSDSS\|HMN\|SNIS\|SOE\|GVG\|RBD\|RCT\|DVDES\|NACR\|JUX\|JUY\|PPPD\|SIRO)-?(\d{2,6})/i` | L59 | **35 个厂牌前缀**，数字 2–6 位 |
| 5 | `/(200GANA\|300MIUM\|261ARA\|259LUXU\|200MAAN\|300NTK\|230ORECO\|229SCUTE\|420HOI\|428SUKE\|HEYZO\|TOKYOHOT\|1PONDO\|CARIB)-?(\d{3,6})/i` | L60 | **14 个素人/无码厂牌前缀**，数字 3–6 位 |

第 4 组厂牌前缀全列（35）：SSIS, SSNI, SONE, IPX, IPZZ, MIDE, MIDV, MIAA, MIFD, JUQ, JUL, PRED, DASS, CAWD, ABP, ABF, STAR, STARS, SDDE, SDMM, EBOD, WANZ, FSDSS, HMN, SNIS, SOE, GVG, RBD, RCT, DVDES, NACR, JUX, JUY, PPPD, SIRO。注意含 `STAR` 与 `STARS` 两个前缀（`STAR` 在前；`STARS-xxx` 会在 `STAR` 分支回溯失败后命中 `STARS`，结果正确，见 §10 第 4 条）。

第 5 组前缀全列（14）：200GANA, 300MIUM, 261ARA, 259LUXU, 200MAAN, 300NTK, 230ORECO, 229SCUTE, 420HOI, 428SUKE, HEYZO, TOKYOHOT, 1PONDO, CARIB。

另有两条**非** `CODE_PATTERNS` 成员但性质相同的正则：

- L65 标题清洗：`/\[.*?\]|\(.*?\)/g` —— 去掉 `[...]` 与 `(...)` 内容。
- L78 兜底拓扑：`/([A-Z]{2,12})-?(\d{2,7})/i`。

---

## 5. 函数清单

### 5.1 `extractCode(title)` → `string|null`（L63–L84）

- **做什么**：从种子标题里抽出规范化番号，形如 `PREFIX-123456`。
- **关键实现**：
  1. L64 空值短路返回 `null`。
  2. L65 先清洗：`trim()` → 去 `[..]`/`(..)` → 再 `trim()`。
  3. L67–L75 按顺序跑 5 条 `CODE_PATTERNS`，命中即返回。
     - L70 分支：若 `m[1].toUpperCase().includes('FC2')` 则返回 `` `FC2-PPV-${m[2]||m[1]}` ``。
     - L73 常规返回 `` `${m[1].toUpperCase()}-${m[2]}` ``。
  4. L78–L81 兜底：`/([A-Z]{2,12})-?(\d{2,7})/i`，双条件 `m[1].length>=2 && m[2].length>=3` 才接受。
  5. L83 全部失败返回 `null`。
- **实现要点/缺陷**：5 条模式里只有第 4、5 组带两个捕获组；第 1–3 组（FC2）只有**一个**捕获组，`m[1]` 是纯数字，`m[1].includes('FC2')` 恒为 `false` → L70 分支是死代码，FC2 标题实际走 L73 得到 `"123456-undefined"` 这类无效串（`m[2]` 为 `undefined` 被模板字符串转成字面量）。这是本脚本最实的一个 bug。

### 5.2 `getPossibleCodes(code)` → `string[]`（L87–L99，「素人番号智能补全」）

- **做什么**：为一个番号生成候选变体列表，供 `queryReleaseDate` 逐个试。
- **关键实现**：
  - L88 起手 `codes = [code]`。
  - L89–L94 若 `code` 匹配 `/^(GANA|MIUM|ARA|LUXU|MAAN|NTK|ORECO|SCUTE|HOI|SUKE)/i`（注意**无** `200/300/261` 等数字前缀，且只列 10 个前缀，比 L60 的 14 个少）：取 `num = code.replace(/^[A-Z]+-?/,'')`，追加 `200${code}`、`300${code}`、`200${num}`。
  - L95–L97 若匹配 `/^(MIAB|NTR|FSDSS)/i`：追加 `200${code}`。
  - L98 `return [...new Set(codes)]` 去重。
- **实现要点/缺陷**：L60 产出的形态是 `200GANA-123456`（前缀自带数字），而 L89 要求以 `GANA` 开头，故该补全分支对第 5 组匹配结果**基本不触发**；反之若真以 `GANA` 开头，`200${code}` 会得到 `200GANA-123456` 还算合理，但 `num` 分支 `200${num}` 会丢掉厂牌只剩数字。

### 5.3 `normalizeDate(dateStr)` → `string`（L101–L103）

- 把 `/` 全部替换为 `-` 并 `trim()`；空值返回字面量 `'未知'`。用于统一 `YYYY/MM/DD` 与 `YYYY-MM-DD`。

### 5.4 `fetchWithGM(url)` → `Promise<string>`（L105–L115）

- **做什么**：把 `GM_xmlhttpRequest` 包成 Promise。
- **关键实现**：`method:"GET"`；`timeout:12000`（12 秒）；`headers: {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}`；`onload` 时 `r.status===200` 才 `resolve(r.responseText)`，否则 `reject()`（无参，丢失状态码）；`onerror`/`ontimeout` 直接 `reject`（函数引用本身）。
- 注意：只认 200，非 200 一律无信息拒绝。

### 5.5 `queryReleaseDate(originalCode)` → `Promise<{date,source,code?}>`（L117–L139）

- **做什么**：查 AVBase 拿发行日期，带缓存与变体回退。
- **关键实现**：
  1. L118 缓存命中且 `config.cacheEnabled` → 直接返回。
  2. L120 取 `possibleCodes`。
  3. L122–L137 顺序 `for...of` 逐个尝试：`https://www.avbase.net/works?q=${encodeURIComponent(code)}`（L124）。
     - L126 主提取：`/\/works\/date\/(\d{4}-\d{2}-\d{2})/i`（从详情页链接里抠日期）。
     - L127 备用提取：`/(\d{4}\/\d{2}\/\d{2})/`（斜杠格式）。
     - L130 命中即构造 `{date: normalizeDate(m[1]), source:'AVBase', code}`。
     - L131–L132 写入 `cache[originalCode]` 并 `GM_setValue('sukebei_cache', cache)` 整体回写。
     - L133 `console.log('✅ ... → ... (使用 ...)')`。
     - L136 空 `catch(e){}` 静默吞掉失败，继续下一变体。
  4. L138 全部失败返回 `{date:'未知', source:'AVBase'}`（**不写缓存**，故失败行每次扫描都重查）。
- 最坏耗时：4 个变体 × 12s ≈ 48s/行（串行）。

### 5.6 `processRow(row)` → `Promise<void>`（L141–L169）

- **做什么**：单行增强：插复选框 → 抽番号 → 显示查询中 → 查询 → 回填 → 打标记。
- **关键实现**：
  - L142–L143 `processedRows` 幂等守卫（进入即 `add`）。
  - L145 标题格：`row.querySelector('td:nth-child(2)')`，无则返回。
  - L148–L151 造 `<input type="checkbox" class="select-checkbox">`，`titleCell.insertBefore(checkbox, titleCell.firstChild)`（插到标题格最前）。
  - L153 `titleLink = titleCell.querySelector('a')`；L156 `extractCode(titleLink.textContent)`；L157 无番号即返回。
  - L159–L162 复用已有 `.sukebei-result` 或新建 `div`，`className='sukebei-result'`，**挂到 `titleLink.parentElement`**（不是 `titleCell`），占位文案 `🔍 {code} 查询中...`。
  - L164 `await queryReleaseDate(code)`；L165 `innerHTML = 📼 {code} | 📅 {date} <small>({source})</small>`。
  - L166 `row.classList.add('processed-row')`；L167–L168 写 `row.dataset.code` / `row.dataset.date`（供复制复用，避免重复解析）。
- 注意：`processedRows.add` 在异步查询**之前**，所以查询失败也不会重试。

### 5.7 `scanAllRows(force=false)`（L171–L177）

- 浏览器支持 `requestIdleCallback` 就空闲执行 `processVisibleRows(force)`，否则立即执行。

### 5.8 `processVisibleRows(force)`（L179–L186）

- 遍历 `document.querySelectorAll('table.torrent-list tr')`；条件 `row.cells?.length > 1 && (force || !processedRows.has(row))` 时向 `processingQueue` push `() => processRow(row)`；末尾调 `processQueue()`。
- 注意：判重依据是 `processedRows`，但 `processRow` 尚未执行时该行未入集合 → 短时间多次触发会产生重复入队（靠 `processRow` 首行守卫幂等兜住）。

### 5.9 `processQueue()` → `Promise<void>`（L188–L197）

- **做什么**：并发批处理队列（自实现节流）。
- **关键实现**：`isProcessing` 重入锁；`while (processingQueue.length)` 中每批 `splice(0, Math.max(1, config.concurrency || 2))`；`await Promise.all(batch.map(fn => fn().catch(()=>{})))`；若仍有剩余则 `await new Promise(r => setTimeout(r, 350))`（批间隔 **350ms**）。
- 并发数来源：`config.concurrency`，默认 **2**，UI 输入框 `min=1 max=3`（L247），但 JS 侧不校验上下限。

### 5.10 `copyAllMagnets()`（L199–L227）

- **做什么**：导出「番号 / 日期 / 磁链」三列 TSV 到剪贴板。
- **关键实现**：
  - L200 已勾选：`table.torrent-list tr input[type="checkbox"]:checked`。
  - L201–L203 有勾选则映射 `cb.closest('tr')`；否则回退到**全部行** `document.querySelectorAll('table.torrent-list tr')`。
  - L208 每行 `td:nth-child(2) a`；无则 `return`（跳过）。
  - L211–L212 `code = row.dataset.code || extractCode(...) || '未知'`；`date = row.dataset.date || '未知'`。
  - L213 `row.querySelectorAll('a[href^="magnet:"]')`，**一行可能多磁链**（多文件），逐个 push。
  - L216 单行格式：`` `${code}\t${date}\t${magnetLink.href}` ``（`\t` 分隔，`\n` 连接）。
  - L220–L223 空数组 → `showToast('⚠️ 未找到磁链', '#f87171')`。
  - L225 `GM_setClipboard(lines.join('\n'))`；L226 toast `✅ 已复制 {n} 条记录（番号 + 日期 + 磁链）`，色 `#22c55e`。

### 5.11 `showToast(msg, color='#22c55e')`（L229–L237）

- 造 `div.toast`，`style.background = color`，`color:white`，`textContent = msg`，`appendChild` 到 `body`，`setTimeout(() => t.remove(), 2400)`（**2400ms**）。

### 5.12 `createSettingsModal()`（L239–L271）

- **做什么**：内联样式的设置浮层（无遮罩、无重复打开守卫）。
- **样式**：`position:fixed`、居中 `translate(-50%,-50%)`、`background:#1f2937`、`width:480px`、`max-height:85vh`、`overflow-y:auto`、`z-index:2147483647`、`border:1px solid #ff4081`、`box-shadow:0 25px 70px rgba(0,0,0,0.9)`（L241–L243）。
- **控件**：`#autoQuery`（checkbox，初值 `config.autoQuery`）、`#concurrency`（number，`min=1 max=3`，`width:70px`）、`#clearCache`（黄 `#ca8a04`）、`#saveBtn`（绿 `#22c55e`）、`#closeBtn`（红 `#ef4444`）。
- **行为**：
  - `#saveBtn`（L256–L262）：回写 `config.autoQuery`、`config.concurrency = parseInt(...) || 2`，`GM_setValue('sukebei_config', config)`，toast，`modal.remove()`。
  - `#closeBtn`（L263）：直接 `remove()`（不保存）。
  - `#clearCache`（L264–L270）：`confirm('清除缓存？')` → `GM_setValue('sukebei_cache', {})`、内存 `cache = {}`、toast `🗑️ 缓存已清除`（色 `#eab308`）。

### 5.13 `createControlPanel()`（L273–L287）

- L274 已存在 `.sukebei-enhancer-panel` 则返回（防重）。
- 三个按钮：`#copyBtn`📋（title「复制三列 (V)」）、`#queryBtn`🔍（title「查询日期 (O)」）、`#settingsBtn`⚙️（title「设置」）。
- 绑定：`#copyBtn → copyAllMagnets`；`#queryBtn → () => scanAllRows(true)`（force 强制重扫）；`#settingsBtn → createSettingsModal`。

### 5.14 `setupShortcuts()`（L289–L295）

- `document.addEventListener('keydown', ...)`：若 `document.activeElement?.tagName` ∈ `['INPUT','TEXTAREA']` 直接 return（输入时不劫持）。
- `e.key.toLowerCase()==='v'` → `copyAllMagnets()`；`==='o'` → `scanAllRows(true)`。无修饰键要求，无 `preventDefault`。

### 5.15 `init()`（L297–L306）

- L298 `createControlPanel()`；L299 `setupShortcuts()`。
- L300 `setTimeout(..., 1000)` 后若 `config.autoQuery` 则 `scanAllRows()`（**1000ms** 首扫延迟）。
- L302–L303 `MutationObserver` 监听 `document.body`（`childList:true, subtree:true`），回调 `setTimeout(..., 600)` 后再次 `scanAllRows()`（**600ms**「防抖」实为固定延迟）。
- L305 版本横幅 `✅ Sukebei JAV Enhancer v1.9.0 加载成功（增强番号识别）`，红色 `#ff4081`。
- L308 入口：`window.addEventListener('load', init)`——`@run-at document-end` 但真正启动等 `load`。

---

## 6. 数据流

```
load 事件 → init()
  ├─ createControlPanel()  (左上 52px 悬浮面板)
  ├─ setupShortcuts()      (v / o)
  ├─ 1000ms → scanAllRows()
  └─ MutationObserver(600ms) → scanAllRows()
        └─ requestIdleCallback → processVisibleRows(force)
              └─ table.torrent-list tr (cells.length>1) → processingQueue
                    └─ processQueue(): 每批 concurrency(默认2) 个, 批间 350ms
                          └─ processRow(row)
                                ├─ td:nth-child(2) → 插 input.select-checkbox
                                ├─ td:nth-child(2) a → extractCode(textContent)
                                ├─ .sukebei-result 占位「查询中」
                                ├─ queryReleaseDate(code)
                                │     ├─ cache[sukebei_cache] 命中 → 返回
                                │     └─ for 变体: GM_xmlhttpRequest GET avbase.net/works?q=code (12s 超时)
                                │            → /\/works\/date\/(\d{4}-\d{2}-\d{2})/ → {date,source,code}
                                │            → 命中写 cache + GM_setValue
                                └─ 回填结果, row.classList.add('processed-row'),
                                   row.dataset.code / row.dataset.date
```

复制链路：`#copyBtn` 或 `V` → `copyAllMagnets()` → 勾选行（或全部行）→ `dataset.code/date`（缺失则现算/`'未知'`）→ `a[href^="magnet:"]` → `code\tdate\tmagnet` 逐行 → `GM_setClipboard` + toast。

---

## 7. 常量与魔法数字总表

| 值 | 含义 | 行 |
|---|---|---|
| `2` | `concurrency` 默认并发 | L21、L192、L258 |
| `true` | `autoQuery` / `cacheEnabled` 默认 | L20、L22 |
| `12000` | `GM_xmlhttpRequest` 超时 ms | L108 |
| `350` | 批次间隔 ms | L194 |
| `1000` | 首扫延迟 ms | L300 |
| `600` | MutationObserver 后延迟 ms | L302 |
| `2400` | toast 存活 ms | L236 |
| `2147483647` | z-index（面板/弹窗/toast） | L32、L242、L51 |
| `52px` | 面板宽 | L35 |
| `42px` | 按钮高/行高 | L42 |
| `480px` | 设置弹窗宽 | L242 |
| `85vh` | 弹窗最大高 | L242 |
| `12.5px` | 结果文字号 | L46 |
| `1.08` | 按钮 hover 缩放 | L44 |
| `1.2` | 复选框缩放 | L50 |
| `2` / `3` | 并发输入框 min/max | L247 |
| `{6,8}` `{2,6}` `{3,6}` `{2,7}` `{2,12}` `{3,}` | 各正则数字位数区间 | L56–L60、L78 |
| `'sukebei_config'` / `'sukebei_cache'` | GM 键名字面量 | L19、L25、L132、L259、L266 |
| `'AVBase'` | 数据源标签 | L130、L138 |
| `'未知'` | 日期/番号缺省 | L102、L138、L211、L212 |

---

## 8. DOM 选择器总表

| 选择器 | 用途 | 行 |
|---|---|---|
| `table.torrent-list tr` | 列表行全集 | L180、L203 |
| `row.cells?.length > 1` | 行有效性判定（可选链） | L181 |
| `td:nth-child(2)` | 标题列 | L145 |
| `td:nth-child(2) a` | 标题链接 | L208 |
| `titleCell.querySelector('a')` | 标题链接（processRow 内） | L153 |
| `a[href^="magnet:"]` | 磁链 | L213 |
| `tr input[type="checkbox"]:checked` | 已勾选行 | L200 |
| `row.querySelector('.sukebei-result')` | 结果节点复用 | L159 |
| `.sukebei-enhancer-panel` | 面板存在性检查 | L274 |
| `document.activeElement?.tagName` ∈ INPUT/TEXTAREA | 快捷键抑制 | L291 |
| `document.body` | toast/面板挂载 + MutationObserver 目标 | L235、L254、L282、L303 |

**DOM 副作用（页面被改写的地方）**：标题格首插 `input.select-checkbox`（L151）；标题链接父节点追加 `div.sukebei-result`（L161）；行加 `processed-row` 类与 `dataset.code/date`（L166–L168）；`body` 追加面板/弹窗/toast。

---

## 9. 接口与 URL

| 类型 | 值 | 行 |
|---|---|---|
| 抓取接口 | `https://www.avbase.net/works?q={encodeURIComponent(code)}` | L124 |
| 匹配站点 | `https://sukebei.nyaa.si/*` | L7 |
| 磁链协议 | `magnet:` | L213 |
| 自定义 UA | `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36` | L109 |

---

## 10. 已知缺陷与风险（考古结论）

1. **FC2 分支死代码 + 生成 `xxx-undefined`**：L70 判断的 `m[1]` 在 L56–L58 三条模式中均为纯数字，`includes('FC2')` 永假；实际落到 L73 输出 `"123456-undefined"`（`m[2]` 未捕获）。FC2 番号实际不可用。
2. **`getPossibleCodes` 与 `CODE_PATTERNS` 前缀形态不一致**：L60 产出 `200GANA-...`，L89 只认 `GANA` 开头，补全分支基本不生效；`num` 分支会丢厂牌。
3. **失败结果不写缓存**：L138 的「未知」直接返回，未 `GM_setValue`，导致每次扫描（含每次 MutationObserver 触发）都对失败行重发请求；结合串行变体 × 12s 超时，长尾会很慢。
4. **`STAR` / `STARS` 交替顺序**：L59 中 `STAR` 写在 `STARS` 之前。`STARS-123` 在 `STAR` 分支会因后续 `(\d{2,6})` 撞上 `S` 而回溯失败，引擎再试 `STARS` 分支成功——**结果正确但有一次额外回溯**；仅属效率瑕疵，非功能缺陷。
5. **MutationObserver 自反馈**：脚本自身插入 toast/结果/面板也会触发 `childList`，每次 600ms 后再 `scanAllRows()`；靠 `processedRows`（L181）挡住重处理，但队列仍可能被灌入重复闭包（只在 `processRow` 首行幂等）。
6. **并发无上限校验**：UI `max=3` 只是 HTML 约束，`config.concurrency` 可被 `GM_setValue` 外部改大。
7. **`fetchWithGM` 拒绝无信息**：非 200 时 `reject()` 无参数，`queryReleaseDate` 的 `catch(e){}` 完全静默，线上排障只能靠 L133 的成功日志。
8. **勾选框与站点自身选择逻辑混用**：L200 选择器不区分脚本注入的框与 Nyaa 自带框，行为依赖站点结构。
9. **复制回退策略**：无勾选时导出**全部行**（L203），含未查询成功的行，日期为 `未知`。
10. **无翻页/无分页感知**：仅处理当前页 DOM，靠 MutationObserver 应对 SPA 式刷新。
