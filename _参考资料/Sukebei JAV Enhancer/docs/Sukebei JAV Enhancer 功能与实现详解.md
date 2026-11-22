# Sukebei JAV Enhancer 功能与实现详解

## 1. 文档说明

本文档描述 **Sukebei JAV Enhancer v1.9.0** 的全部功能与实现，对应源码 `Sukebei JAV Enhancer.user.js`（共 **309 行**），并交叉核对当前 Tampermonkey 实际安装态（`.options.json`、`.storage.json`）。

**行号约定**

| 写法 | 含义 |
|---|---|
| `L123` | 源码第 123 行 |
| `L55-L61` | 源码第 55 行至第 61 行（含两端） |

行号以 `// ==UserScript==` 为 `L1` 起算。本文只引用单行代码片段，不整段抄录源码。

**技术定位**：单文件、零依赖、纯原生 DOM 的 Tampermonkey 脚本，无框架、无 `@require`、无构建步骤。

## 2. 一句话定位与元信息

> **在 Sukebei.nyaa.si 的种子列表页上，把杂乱标题归一化成标准番号，向 AVBase 查询发行日期，并支持把「番号 / 日期 / 磁力链接」三列批量导出为 TSV 的单文件增强脚本。**

它不改动站点的检索与下载能力，只在列表行上叠加：一个复选框、一枚「番号 + 日期」徽标、一个可一键导出的三列文本。

### 2.1 脚本元数据（L1-L14）

| 字段 | 值 | 行 |
|---|---|---|
| `@name` | `Sukebei JAV Enhancer` | L2 |
| `@namespace` | `https://github.com/reesgogo` | L3 |
| `@version` | `1.9.0` | L4 |
| `@description` | `Sukebei.nyaa.si 增强工具 - 完整番号识别 + 三列复制` | L5 |
| `@author` | `Grok + rees` | L6 |
| `@match` | `https://sukebei.nyaa.si/*` | L7 |
| `@grant` | `GM_setValue`(L8)、`GM_getValue`(L9)、`GM_addStyle`(L10)、`GM_setClipboard`(L11)、`GM_xmlhttpRequest`(L12) | L8-L12 |
| `@run-at` | `document-end` | L13 |
| `@connect` / `@require` / `@resource` / `@icon` / `@license` | **均无** | — |
| 全文行数 | 309 | — |

无 `@connect` 是刻意的：`GM_xmlhttpRequest` 的跨域能力来自 GM API 本身，`@connect` 仅用于 Tampermonkey 的显式白名单提示。

### 2.2 安装态元信息（`Sukebei JAV Enhancer.options.json`）

| 字段 | 值 | 说明 |
|---|---|---|
| `settings.enabled` | `true` | 脚本当前启用 |
| `settings.position` | `8` | 管理面板中的排序位次 |
| `meta.uuid` | `bf00dcfe-7385-424c-9af8-e7119c51e637` | Tampermonkey 内部标识 |
| `meta.modified` | `2026-05-28 16:55:44` | 元数据最后修改时间 |
| `override.orig_run_at` | `document-end` | 与源码一致 |
| `override.use_connects` | `www.javbus.com`、`avbase.net`、`javdb.com` | **三个主机，但源码只访问 `avbase.net`** |
| `override.use_matches` / `use_includes` / `use_excludes` | 全为空 | 未做用户级覆盖 |
| `sandbox` / `unwrap` / `run_in` | `null` | 走 Tampermonkey 默认沙箱 |

`use_connects` 与实际访问目标不一致，是**历史残留**：早期版本曾同时查询 JavBus / JavDB / AVBase，`config.sites` 中的三站点数组（§6.3）与之互相印证。当前代码只有 `L124` 一处网络请求，指向 `avbase.net`。

## 3. 核心设计模型

### 3.1 要解决的问题

Sukebei 列表页只有三列有效信息：标题、磁力图标、体积。对整理 JAV 资源的人缺两样东西：

1. **结构化番号**。标题形如 `SSIS-123 4K 中文字幕`、`SSIS123_uncensored`、`(200GANA-2679)【素人】`，写法各异，人工摘取是纯体力活。
2. **发行日期**。站点不提供，必须去第三方库查询。

而这些行最终要导入表格/播放器/媒体库，其导入格式是 `番号 \t 日期 \t 磁力链接`。手工流程是「看标题抄番号 → 开另一站查日期 → 回到列表复制磁链 → 拼三列」，一行约 30 秒。

### 3.2 解决思路：三段式管线

流程拆成三个可独立失败的阶段，每阶段失败都不阻断下一阶段：

| 阶段 | 输入 | 输出 | 技术手段 | 失败降级 |
|---|---|---|---|---|
| ① 文本 → 结构 | 标题纯文本 | `PREFIX-NUM` | 有序正则表 + 兜底拓扑 | 返回 `null`，该行不显示徽标，导出时番号填 `未知` |
| ② 结构 → 外部事实 | 番号 | 发行日期 | `GM_xmlhttpRequest` 查 AVBase + 变体回退 + 本地缓存 | 返回 `{date:'未知'}`，**不写缓存** |
| ③ 事实 → 落地 | 番号 + 日期 + 磁链 | 徽标 / `dataset` / 剪贴板 TSV | DOM 注入 + `GM_setClipboard` | 无磁链时 toast 报错 |

### 3.3 关键设计取舍

| 取舍 | 选择 | 理由与代价 |
|---|---|---|
| 依赖 | 零依赖、纯原生 DOM | 代价是无模板与状态管理，UI 全用 `innerHTML` 拼串（L244-L253、L277-L281） |
| 抓取 | `GM_xmlhttpRequest` 而非 `fetch` | 跨域绕开 CORS 与 Referer；代价是 12s 超时且无重试（L108） |
| 幂等 | `WeakSet` 记录已处理行（L28） | O(1) 判重、随节点回收；代价是**写入不可撤销**，失败行永不重试 |
| 并发 | 自实现批处理队列（L188-L197） | 避免打爆 AVBase；代价是无优先级、无取消、无进度 |
| 缓存 | 单键整体 `GM_setValue` 回写（L132） | 简单、原子；代价是每次命中都全量序列化（实测 932 KB，§6.3） |
| 增量 | `MutationObserver` 全页监听（L302） | 无需理解站点路由；代价是自身 DOM 变更也会触发回调 |

**最需注意的结构性约束**：`processedRows.add(row)` 在 `processRow` 的**第一行**（L143）执行，早于任何可能失败的操作。它与「查询失败不写缓存」（L138）叠加，产生半永久状态——**某行只要进过一次 `processRow`，无论成功、无番号还是网络全失败，都不会再被处理**。这解释了为何缓存中 `date:'未知'` 条目数为 0，也解释了为何 `O` 快捷键的 `force` 参数形同虚设（§5.5）。

## 4. 功能总览

| # | 功能 | 触发方式 | 实现位置 |
|---|---|---|---|
| 1 | 左侧悬浮控制面板（📋 / 🔍 / ⚙️） | 页面 `load` | L273-L287、L298 |
| 2 | 全站样式注入（面板/徽标/复选框/toast） | 脚本加载即注入 | L30-L52 |
| 3 | 番号识别（五组正则 + 兜底） | 每行处理时 | L55-L84 |
| 4 | 素人系前缀变体补全 | 查询前构造候选集 | L87-L99 |
| 5 | AVBase 发行日期查询（带缓存） | 每行处理时 | L117-L139 |
| 6 | 跨域请求封装（12s 超时） | 日期查询内 | L105-L115 |
| 7 | 每行复选框注入 | 每行处理时 | L148-L151 |
| 8 | 行内「番号 + 日期」徽标 | 查询完成后 | L159-L165 |
| 9 | 并发批处理队列（批间 350ms） | 队列非空时 | L188-L197 |
| 10 | 自动扫描（首屏 1000ms 后） | `load` 后延时 | L300 |
| 11 | 增量扫描（`MutationObserver` + 600ms） | DOM 变更时 | L302-L303 |
| 12 | 批量导出三列 TSV 到剪贴板 | 📋 / `V` 键 | L199-L227 |
| 13 | 快捷键 `v` / `o` | 键盘 | L289-L295 |
| 14 | 设置弹窗（自动查询 / 并发数 / 清除缓存） | ⚙️ 按钮 | L239-L271 |
| 15 | Toast 提示（2400ms 自销毁） | 复制/保存/清缓存 | L229-L237 |

## 5. 功能详解

### 5.1 番号识别：`extractCode(title)`（L63-L84）

**做什么** 把可能很脏的标题归一化成 `PREFIX-NUM`，失败返回 `null`。

**怎么触发** `processRow` L156；`copyAllMagnets` 作为 `dataset.code` 的兜底 L211。

**怎么实现**

1. **空值与清洗**（L64-L65）：`null`/空串直接返回 `null`；否则 `trim()` 后用 `/\[.*?\]|\(.*?\)/g` 删除所有方括号与圆括号内容，再 `trim()`。
2. **有序匹配**（L67-L75）：按 `CODE_PATTERNS`（L55-L61）数组顺序逐条 `match`，**命中即返回**，数组顺序即优先级。FC2 系列排最前，因为其数字位宽（6-8 位）比厂牌番号的 2-6 位更窄（仅 6 位处重合），且三条都带 `FC2` 字面前缀，优先匹配不会误伤。
3. **两个返回分支**：L70-L72 的 `if (m[1].toUpperCase().includes('FC2')) return \`FC2-PPV-${m[2] || m[1]}\``；L73 的 `return \`${m[1].toUpperCase()}-${m[2]}\``。
4. **兜底**（L78-L81）：`/([A-Z]{2,12})-?(\d{2,7})/i`，并追加 `m[1].length >= 2 && m[2].length >= 3`（`m[2]` 下界从 2 收紧到 3）。
5. 全部失败返回 `null`（L83）。

**`CODE_PATTERNS` 五组逐条展开**

| # | 正则原文 | 行 | 捕获组 | 数字位宽 | 覆盖对象 |
|---|---|---|---|---|---|
| 1 | `/FC2-PPV-?(\d{6,8})/i` | L56 | 1 个 | 6-8 | FC2 带 `PPV` 字样 |
| 2 | `/FC2PPV-?(\d{6,8})/i` | L57 | 1 个 | 6-8 | FC2 与 PPV 连写无连字符 |
| 3 | `/FC2-?(\d{6,8})/i` | L58 | 1 个 | 6-8 | FC2 裸前缀 |
| 4 | `/(SSIS\|SSNI\|SONE\|IPX\|IPZZ\|MIDE\|MIDV\|MIAA\|MIFD\|JUQ\|JUL\|PRED\|DASS\|CAWD\|ABP\|ABF\|STAR\|STARS\|SDDE\|SDMM\|EBOD\|WANZ\|FSDSS\|HMN\|SNIS\|SOE\|GVG\|RBD\|RCT\|DVDES\|NACR\|JUX\|JUY\|PPPD\|SIRO)-?(\d{2,6})/i` | L59 | 2 个 | 2-6 | **35 个**主流厂牌 |
| 5 | `/(200GANA\|300MIUM\|261ARA\|259LUXU\|200MAAN\|300NTK\|230ORECO\|229SCUTE\|420HOI\|428SUKE\|HEYZO\|TOKYOHOT\|1PONDO\|CARIB)-?(\d{3,6})/i` | L60 | 2 个 | 3-6 | **14 个**素人/无码厂牌 |

第 4 组前缀全表（35 个，正则内顺序）：`SSIS`、`SSNI`、`SONE`、`IPX`、`IPZZ`、`MIDE`、`MIDV`、`MIAA`、`MIFD`、`JUQ`、`JUL`、`PRED`、`DASS`、`CAWD`、`ABP`、`ABF`、`STAR`、`STARS`、`SDDE`、`SDMM`、`EBOD`、`WANZ`、`FSDSS`、`HMN`、`SNIS`、`SOE`、`GVG`、`RBD`、`RCT`、`DVDES`、`NACR`、`JUX`、`JUY`、`PPPD`、`SIRO`。

第 5 组前缀全表（14 个，正则内顺序）：`200GANA`、`300MIUM`、`261ARA`、`259LUXU`、`200MAAN`、`300NTK`、`230ORECO`、`229SCUTE`、`420HOI`、`428SUKE`、`HEYZO`、`TOKYOHOT`、`1PONDO`、`CARIB`。

**每组为什么这么设计**

- **FC2 拆成三条而非一条 `FC2(-?PPV)?-?(\d{6,8})`**：三条共享同一数字位宽，拆开让「命中路径」在代码里一眼可辨，并避免 `PPV` 可选组造成的回溯。代价见下方缺陷。
- **第 4 组用白名单而非通用形态**：`-?` 使 `SSIS123` 与 `SSIS-123` 同构；位宽 `{2,6}` 容纳 `ABP-001`（3 位）与 `DVDES-1234`（4 位）；不写 `\d+` 是为了在 `SSIS-1234K` 这类标题里自然停在 `1234`。
- **第 5 组把「站点数字前缀」写进白名单**：素人编号中的 `200` 是站点 ID，与番号连写，必须整体当字面量，不能拆成 `(\d{3})([A-Z]+)`。
- **两组位宽不同（2-6 vs 3-6）**：厂牌存在 `ABP-001` 类 3 位甚至理论 2 位编号；素人/无码编号普遍 ≥3 位，收紧下界可减少「把 `CARIB1` 当番号」的误判。

**兜底规则在什么情况下生效**

兜底（L78）只在**五组正则全部未命中**时执行，要求「2-12 个字母 + 可选连字符 + 3-7 位数字」。它的实际占比远超「兜底」二字给人的印象——对当前 12813 条缓存按 key 前缀归类：第 4 组白名单前缀 2307 条（18.0%）、第 5 组白名单前缀 288 条（2.2%）、**只能由兜底产生 10218 条（79.7%）**（如 `MIDA`、`HUNTB`、`IPZ`、`SNOS`、`PGD`）。即：**白名单只覆盖约五分之一的真实流量，主力是兜底正则**。这是脚本「能跑起来」的真正原因，也是「番号质量参差」的根源——兜底不校验厂牌存在性，任何「字母 + 数字」都会被当作番号。

**边界与坑**

1. **FC2 分支是死代码，且产出非法串**。三组 FC2 正则各自只有 **1 个捕获组**，`m[1]` 是纯数字，`m[1].toUpperCase().includes('FC2')` 恒为 `false`，L70 永不进入；控制流落到 L73，`m[2]` 为 `undefined`，模板字符串把它转成字面量，得到 `"12345678-undefined"`。**FC2 番号在本版本完全不可用**，旁证是缓存中 `FC2*` 前缀条目数为 **0**。
2. **括号清洗会吃掉写在括号里的番号**。`[SSIS-123] 标题` 在 L65 就被剥成 `标题`，番号丢失；番号必须位于括号之外。
3. **`STAR` 先于 `STARS`**：`STARS-114` 先在 `STAR` 分支进入、因撞上 `S` 回溯失败，再切 `STARS` 成功——结果正确，仅多一次回溯（缓存中 `STARS` 前缀 114 条可证可用）。
4. **兜底会误收分辨率与编码片段**：`HEVC10bit`、`H264` 在少数标题形态下可能被误判为番号。
5. **数字前缀变体不在白名单内**：`200MIUM`、`100GANA` 这类非枚举前缀不被第 5 组命中，只能寄望兜底，而兜底只捕获字母段、会丢掉数字前缀。

### 5.2 素人系前缀变体补全：`getPossibleCodes(code)`（L87-L99）

**做什么** 为一个番号生成候选变体数组，供 `queryReleaseDate` 逐个尝试，以吸收「同一作品在 AVBase 上有带/不带站点数字前缀两种写法」这一现实。

**怎么触发** `queryReleaseDate` L120。

**怎么实现**

| 步骤 | 行为 | 行 |
|---|---|---|
| 基数 | `const codes = [code]` | L88 |
| 触发条件 A | `code` 匹配 `/^(GANA\|MIUM\|ARA\|LUXU\|MAAN\|NTK\|ORECO\|SCUTE\|HOI\|SUKE)/i` | L89 |
| 数字提取 | `code.replace(/^[A-Z]+-?/, '')` —— 剥前导字母与可选连字符，只剩数字段 | L90 |
| 追加三变体 | `200${code}`、`300${code}`、`200${num}` | L91-L93 |
| 触发条件 B | `code` 匹配 `/^(MIAB\|NTR\|FSDSS)/i` | L95 |
| 追一变体 | `200${code}` | L96 |
| 去重返回 | `[...new Set(codes)]` | L98 |

**原理**：素人作品的官方编号带站点代号（`200GANA` 的 `200`、`300MIUM` 的 `300`），而种子标题经常省略这段数字。于是采用**候选集 + 首个命中即止**策略：试 `GANA-3365`（标题原样）→ AVBase 无记录；试 `200GANA-3365` → 命中，记 `code:'200GANA-3365'`。`200` 排在 `300` 之前，意味着同前缀优先按 200 站点解释。

**实测效果**（对缓存中 `code ≠ key` 的 42 条）：`GANA` → `200GANA-*` 24 条、`MIUM` → `300MIUM-*` 17 条、`MAAN` → `300MAAN-*` 1 条，无例外。`MIUM` 必须退到 300 说明 `200MIUM-*` 在 AVBase 上不存在。缓存中另有 **288 条** key 以数字开头（`200GANA` 85、`LUXU` 83、`MIUM` 68、`NTK` 23、`ARA` 13、`HOI` 10、`ORECO` 4、`SCUTE` 1、`SUKE` 1），那是第 5 组正则直接命中的结果；而 `FSDSS`/`MIAB`/`NTR` 的 `200*` 变体命中数为 **0**，即触发条件 B（L95-L97）在当前数据中只产生无效请求。

**边界与坑**

1. **两处前缀表不一致**。L89 只列 10 个前缀且不含数字前缀；而 L60 产出的形态以数字开头（`200GANA-123456`），永远不满足 L89 的 `^GANA` 锚点。因此该分支只对「兜底产出的裸前缀」生效——这正是它能工作的场景（`GANA-3365` 来自兜底），但对「第 5 组直出的 `200GANA-*`」无效。
2. **`200${num}` 必然丢厂牌**。`num` 只剩数字段，`200` + `3365` = `2003365`，是不存在的编号，纯属浪费一次 12s 超时窗口。
3. **最坏请求数放大**：一个 `GANA-*` 行最多 4 变体 × 12s = 48s 串行等待；35 个白名单厂牌前缀只有 1 个变体，不受影响。
4. **变体顺序即成本顺序**：命中越晚单行越慢，由于批大小固定，长尾行会拖慢整批。

### 5.3 AVBase 日期查询：`queryReleaseDate` + `fetchWithGM`（L105-L139）

**做什么** 给定番号返回 `{date, source, code?}`，带缓存、带变体回退、带失败降级。

**怎么触发** `processRow` L164（`await`）。

**怎么实现**

| 环节 | 实现 | 行 |
|---|---|---|
| 缓存前置判断 | `if (config.cacheEnabled && cache[originalCode]) return cache[originalCode]` | L118 |
| 取候选变体 | `getPossibleCodes(originalCode)` | L120 |
| 顺序尝试 | `for (let code of possibleCodes)` + `try/catch` | L122-L137 |
| URL 构造 | `` `https://www.avbase.net/works?q=${encodeURIComponent(code)}` `` | L124 |
| 主提取 | `/\/works\/date\/(\d{4}-\d{2}-\d{2})/i` —— 从详情页链接路径抠 ISO 日期 | L126 |
| 备用提取 | `/(\d{4}\/\d{2}\/\d{2})/` —— 斜杠格式 | L127 |
| 归一化 | `normalizeDate()`：`/` → `-` 并 `trim()`，空值返回 `'未知'` | L101-L103 |
| 命中即返回 | 构造 `{date, source:'AVBase', code}`，写 `cache[originalCode]` 并 `GM_setValue('sukebei_cache', cache)` | L130-L135 |
| 失败降级 | 循环结束返回 `{date:'未知', source:'AVBase'}`，**不写缓存** | L138 |
| 请求封装 | `GM_xmlhttpRequest`：GET、`timeout:12000`、自定义 UA、`status===200` 才 resolve | L105-L115 |

**缓存 key 是「原始番号」而非「命中的变体」**：`cache[originalCode]` 的 key 是进函数时的串，`code` 字段才是实际命中的变体（L130-L131）。好处是同标题只查一次，副作用是无法按变体维度复用（`GANA-3365` 与 `200GANA-3365` 各存一条）。

**为什么用两段提取**：AVBase 搜索结果页里日期既可能出现在详情页链接路径（`/works/date/2022-05-13/...`），也可能出现在列表项纯文本（`2022/05/13`），先试结构化路径再试文本兜底。

**边界与坑**

1. **失败不写缓存 + `processedRows` 永久标记 = 失败行彻底放弃**。L138 返回 `未知` 而不落盘，而 `processRow` 早已把该行加入 `WeakSet`，该行既不重查也不进缓存——故缓存中 `date:'未知'` 条目数为 **0**。
2. **`fetchWithGM` 拒绝不带任何信息**。`reject()` 无参数（L110-L112），`catch(e){}` 又是空块（L136），线上排障只能靠 L133 的成功日志。
3. **只认 HTTP 200**：403/429/302 一律当失败，AVBase 若限流，表现为大批「未知」。
4. **`cacheEnabled` 无法在 UI 关闭**：该键参与 L118 判断，但设置弹窗只暴露 `autoQuery` 与 `concurrency`。

### 5.4 并发批处理队列：`processQueue()`（L188-L197）

**做什么** 把 `processingQueue` 里的闭包按批执行，批内并行、批间节流，保证同一时刻只有一个消费者。

**怎么触发** `processVisibleRows` 末尾 L185。

| 机制 | 实现 | 行 |
|---|---|---|
| 重入锁 | `if (isProcessing) return;` → `isProcessing = true` | L189-L190 |
| 主循环 | `while (processingQueue.length)` | L191 |
| 批大小 | `processingQueue.splice(0, Math.max(1, config.concurrency \|\| 2))` | L192 |
| 批内并行 | `await Promise.all(batch.map(fn => fn().catch(()=>{})))` | L193 |
| 批间延迟 | 若仍有剩余：`await new Promise(r => setTimeout(r, 350))` | L194 |
| 释放锁 | `isProcessing = false` | L196 |

**设计意图**：串行会让 40 行列表等上几分钟，全并发会触发对端限流。批大小默认 2、批间 350ms 的稳态吞吐约 2 请求 / 350ms ≈ 5.7 req/s，是「既并行又礼貌」的折中。

**边界与坑**：批间延迟只在有剩余时生效（L194 的 `if`），最后一批不白等；`config.concurrency` **无运行时校验**（UI 的 `min=1 max=3` 只是 HTML 属性，L247，实际安装态为 5，§6.3）；闭包失败被 `catch(()=>{})` 吞掉，队列永远「成功」推进，无法统计失败率；无优先级、无取消、无全局超时，单行最坏 48s 会把后续行堵住。

### 5.5 扫描调度：`scanAllRows` / `processVisibleRows` / `init`（L171-L197、L297-L306）

**做什么** 发现列表行 → 去重 → 入队。两种触发：首屏延时 + DOM 变更。

| 路径 | 实现 | 行 |
|---|---|---|
| 启动挂载 | `window.addEventListener('load', init)` —— 注意不是 `DOMContentLoaded` | L308 |
| 首屏扫描 | `setTimeout(..., 1000)` 后若 `config.autoQuery` 则 `scanAllRows()` | L300 |
| 空闲调度 | `'requestIdleCallback' in window ? requestIdleCallback(...) : 直接执行` | L172-L176 |
| 行枚举 | `document.querySelectorAll('table.torrent-list tr')` | L180 |
| 行有效性 | `row.cells?.length > 1 && (force \|\| !processedRows.has(row))` | L181 |
| 入队 | push `() => processRow(row)` | L182 |
| DOM 监听 | `MutationObserver(..., {childList:true, subtree:true})` 观察 `document.body`，回调内再 `setTimeout(600)` | L302-L303 |

**为什么需要 `MutationObserver`**：排序/分类切换与部分分页会整表替换 DOM，行节点重建。监听 `body` 的 `childList` 是最省事的兜底——不必理解站点路由，任何列表变化都能覆盖。

**边界与坑**

1. **`force` 形同虚设**。L181 的 `force` 只绕过入队前判重，`processRow` 第一行 `if (processedRows.has(row)) return;`（L142）立刻退出。因此 `🔍` 与 `O`（都传 `force=true`）**无法重新处理任何已处理行**，行为实质等同自动扫描。
2. **`requestIdleCallback` 无 `timeout`**（L173）：页面持续繁忙或标签页在后台时回调可能长时间不执行，表现为「加载完但迟迟不出徽标」。
3. **600ms 是固定延迟而非防抖**（L302）：每次回调都排一个独立定时器，连续变更会堆积多个，每个都跑一遍 `scanAllRows`。
4. **自反馈循环**：脚本自己插入的 toast（L235）、徽标（L161）、面板（L282）也在 `body` 下，都会触发 `childList`；虽有 `processedRows` 挡住重复处理，队列仍会被灌重复闭包、`processQueue` 空转。
5. **`init` 依赖 `load` 事件**：若脚本在页面已完成后才安装/启用，`load` 已过去，`init` 永不执行，表现为「静默不工作」。
6. **行过滤条件过宽**：`row.cells?.length > 1` 只排除表头与单格行，站点若加侧栏表格仍会命中，而 `td:nth-child(2)` 未必是标题格。

### 5.6 行级增强：`processRow(row)`（L141-L169）

**做什么** 单行的完整增强流水线，是全部 DOM 副作用的汇聚点。**触发**：队列消费（L193）。执行顺序严格如下：

| 序 | 动作 | 行 | 失败后果 |
|---|---|---|---|
| 1 | `processedRows` 幂等守卫，进入即 `add` | L142-L143 | — |
| 2 | 取标题格 `row.querySelector('td:nth-child(2)')`，无则 return | L145-L146 | 行已被标记，永不重试 |
| 3 | 造 `<input type="checkbox" class="select-checkbox">`，插到标题格**首位** | L148-L151 | — |
| 4 | 取标题链接 `titleCell.querySelector('a')`，无则 return | L153-L154 | 同上，已标记 |
| 5 | `extractCode(titleLink.textContent)`，无番号则 return | L156-L157 | 同上；**该行永不显示徽标** |
| 6 | 复用或新建 `div.sukebei-result`，挂到**标题链接的父节点** | L159-L161 | — |
| 7 | 占位文案 `🔍 {code} 查询中...` | L162 | — |
| 8 | `await queryReleaseDate(code)` | L164 | 抛错时徽标停在「查询中」 |
| 9 | 回填 `📼 {code} \| 📅 {date} <small>({source})</small>` | L165 | — |
| 10 | 行加 `.processed-row` 类、写 `dataset.code` / `dataset.date` | L166-L168 | — |

**为什么徽标挂在 `titleLink.parentElement` 而不是标题格**：标题格结构是 `td > a`，把 `div` 放进 `a` 内部会让徽标成为可点击区域的一部分（点徽标会跳转）；挂在 `a` 的父级（即 `td`）既避免这点，又让徽标自然落在标题下方。

**为什么写 `dataset`**：复制阶段（L211-L212）优先读 `dataset`，避免对同一标题重复跑正则，也让「已识别番号但查询失败」的行在导出时仍有番号可用。

**边界与坑**：`dataset.code` 只在查询成功后写入（L167），第 8 步抛错时为空，复制回退到 L211 现场 `extractCode`；`dataset.date` 对失败行写 `'未知'`，可正常导出；幂等守卫的位置决定「无番号行」无法补救——若首次处理时标题尚未被站点补全，该行被永久跳过。

### 5.7 复选框、快捷键与导出（L148-L151、L199-L227、L289-L295）

**复选框**：`input.select-checkbox` 由 `GM_addStyle` 提供 `margin-right:8px`、`transform:scale(1.2)`、`cursor:pointer`（L50）；读取端在 L200 用 `table.torrent-list tr input[type="checkbox"]:checked`。**坑**：选择器不区分「脚本注入的框」与「站点自带的框」，若站点后续加批量操作复选框会被一并纳入；无全选/反选；勾选状态刷新即丢。

**批量导出 `copyAllMagnets()`**：取选中行的 `closest('tr')`（L200-L202），**无选中则回退为全部行**（L203）。逐行取 `td:nth-child(2) a`（L208），番号 `row.dataset.code || extractCode(...) || '未知'`（L211），日期 `row.dataset.date || '未知'`（L212），磁链取 `a[href^="magnet:"]`——**一行可能有多个**，每个磁链独立成一条记录（L213-L218）。单行格式 `` `${code}\t${date}\t${magnetLink.href}` ``（L216），`\n` 连接（L225），`GM_setClipboard` 写入（L225），toast `✅ 已复制 {n} 条记录（番号 + 日期 + 磁链）`（L226，`#22c55e`）；空结果 toast `⚠️ 未找到磁链`（L220-L223，`#f87171`）。

输出示例（`\t` 分列、`\n` 分记录，可直接粘贴进 Excel 自动分列）：

```
SSIS-123	2022-05-13	magnet:?xt=urn:btih:AAA...
SSIS-123	2022-05-13	magnet:?xt=urn:btih:BBB...
HMN-164	2022-05-13	magnet:?xt=urn:btih:CCC...
```

**为什么一行多磁链要展开**：Sukebei 同标题常有多个磁链（不同分辨率/版本），展开后每条磁链独立成行并重复番号与日期，便于下游去重与逐条下载；代价是无法从表格反推「这些行来自同一种子」。**坑**：复制条数按「磁链条数」计而非「行数」，提示文案里「条记录」易被误解；`magnetLink.href` 对 `magnet:` 返回原值，若站点用相对写法则不会被 `a[href^="magnet:"]` 命中。

**快捷键**：`v`/`V` → `copyAllMagnets()`（L292）；`o`/`O` → `scanAllRows(true)`（L293）；若 `document.activeElement.tagName` 为 `INPUT` 或 `TEXTAREA` 则 return（L291）。**坑**：无修饰键要求、无 `preventDefault`、无 `CONTENTEDITABLE` 判断，且硬编码、不读 `config.copyShortcut` / `queryShortcut`（两键存在但无读取点，§6.1）。

### 5.8 设置弹窗：`createSettingsModal()`（L239-L271）

**做什么** 三个可交互项 + 三个按钮的内联样式浮层，**触发**：面板 ⚙️（L286）。

| 控件 | 类型 | 初始值 | 约束 | 行 |
|---|---|---|---|---|
| 自动查询 | checkbox `#autoQuery` | `config.autoQuery` | — | L246 |
| 并发数 | number `#concurrency` | `config.concurrency` | `min=1 max=3`，宽 70px | L247 |
| 清除缓存 | button `#clearCache`（`#ca8a04`） | — | 需 `confirm` | L249、L264-L270 |
| 保存 | button `#saveBtn`（`#22c55e`） | — | 回写配置 | L250、L256-L262 |
| 关闭 | button `#closeBtn`（`#ef4444`） | — | 不保存 | L251、L263 |

**三选项的实际语义**：① **自动查询**（`config.autoQuery`）控制 `init` 的两条自动路径——首屏 1000ms 扫描（L300）与 `MutationObserver` 触发扫描（L302），关掉后只能靠 `🔍`/`O` 手动触发。② **并发数**（`config.concurrency`）直接决定每批大小（L192），保存时 `parseInt(...) || 2`（L258），空值/非法值回落 2。③ **清除缓存**：`confirm('清除缓存？')` → `GM_setValue('sukebei_cache', {})` + 内存 `cache = {}` + toast `🗑️ 缓存已清除`（`#eab308`）；**不删除已渲染徽标**，页面仍显示旧日期直到刷新。**保存行为**（L256-L262）：写两键 → `GM_setValue('sukebei_config', config)` → toast → `modal.remove()`。**`cacheEnabled` 不在弹窗内，无法通过 UI 关闭。**

**边界与坑**

1. **无重复打开守卫**。`createControlPanel` 有 `if (document.querySelector('.sukebei-enhancer-panel')) return;`（L274），`createSettingsModal` 没有对应检查，连点 ⚙️ 会叠出多个弹窗，最上层关掉后下面还留着。
2. **`modal.style = '...'` 依赖 CSSOM 的 `[PutForwards=cssText]` 转发**（L241-L243）：能工作，但不是常见写法，环境不支持时会静默丢失全部样式。
3. **无遮罩层、`Escape` 不关闭**，弹窗背后页面仍可交互；并发输入框 `max=3` 挡不住手动输入或外部 `GM_setValue`（实际安装态已是 5）。

### 5.9 Toast 与样式注入（L30-L52、L229-L237）

`showToast(msg, color)` 造 `div.toast`，`style.background = color`、`color:white`、`textContent = msg`，追加到 `body`，2400ms 后移除（L236）。样式来自 L51（`position:fixed`、`top:20px`、`right:20px`、`z-index:2147483647`、`font-weight:bold`）。**坑**：多条 toast 完全重叠（无 `top` 累加偏移），连续操作只看到最后一条。

`GM_addStyle` 注入 7 条规则，选择器统一以 `.sukebei-*` 或 `.toast` / `.select-checkbox` / `.processed-row` 命名，绝大多数声明带 `!important` 以压过站点样式；`z-index` 统一取 32 位有符号整数上限 `2147483647`。**坑**：`.toast` 与 `.processed-row`、`.select-checkbox` 命名过于通用，若宿主页面存在同名类会互相污染（尤其 `.toast`）。

## 6. 设置项清单

### 6.1 完整设置项（`sukebei_config`）

| 键 | 默认值 | 类型 | 作用 | 读取点 | UI 暴露 |
|---|---|---|---|---|---|
| `autoQuery` | `true` | boolean | 是否在首屏与 DOM 变更后自动扫描 | L300、L302 | ✅ 是 |
| `concurrency` | `2` | number | `processQueue` 每批并发数 | L192 | ✅ 是（`min=1 max=3`） |
| `cacheEnabled` | `true` | boolean | 是否启用日期缓存前置命中 | L118 | ❌ **否** |
| `copyShortcut` | 仅实际配置中有 | string | 名义上的复制快捷键 | **无读取点** | ❌ 否 |
| `queryShortcut` | 仅实际配置中有 | string | 名义上的查询快捷键 | **无读取点** | ❌ 否 |
| `sites` | 仅实际配置中有 | array | 名义上的多数据源列表（javbus/javdb/avbase） | **无读取点** | ❌ 否 |

后三项在代码中零引用，是早期「多站点聚合计日期」方案留下的字段；当前只硬编码访问 AVBase（L124），快捷键硬编码 `v`/`o`（L292-L293）。

### 6.2 GM 存储键（共 2 个）

| 存储键 | 默认 | 写入点 | 结构 |
|---|---|---|---|
| `sukebei_config` | `{autoQuery:true, concurrency:2, cacheEnabled:true}` | L259 | 上表 |
| `sukebei_cache` | `{}` | L132（每次命中全量回写）、L266（清空） | `{ [originalCode]: { date, source:'AVBase', code? } }` |

`code` 字段可选：早期版本只写 `{date, source}`，后续追加实际命中的变体，两种形态在缓存中并存。

### 6.3 用户当前实际配置与缓存规模

**实际配置**（`sukebei_config`，存于 `Sukebei JAV Enhancer.storage.json`，`ts = 2026-11-11 15:27:01`）

| 键 | 实际值 | 与默认/约束的偏差 |
|---|---|---|
| `autoQuery` | `false` | 用户关闭自动查询，改手动点 🔍 / 按 `O` |
| `concurrency` | `5` | **超出 UI 上限 3**，打开弹窗时输入框会显示非法值 |
| `cacheEnabled` | `true` | 与默认一致 |
| `copyShortcut` / `queryShortcut` | `"v"` / `"o"` | 与硬编码一致，但字段本身无读取点 |
| `sites` | 3 项：`javbus`(priority 1)、`javdb`(priority 2)、`avbase`(priority 3)，均 `enabled` | 残留字段，脚本只访问 AVBase |

`sites` 三站点与 `options.json` 的 `use_connects`（`www.javbus.com`、`avbase.net`、`javdb.com`）完全对应，可确认这是 v1.x 早期「三站聚合查询」设计的遗留。

**实际缓存规模**（`sukebei_cache`）

| 指标 | 值 |
|---|---|
| 条目数 | **12,813** |
| 序列化字节数 | **932,677**（约 911 KB，占该 storage 文件绝大部分） |
| 平均每条字节 | 72.8 |
| 数据源 | 全部 `AVBase` |
| 带 `code` 字段（新版结构）/ 仅两字段（旧版） | 12,742 / 71 |
| `code ≠ key`（变体补全生效） | 42（`GANA`→`200GANA` 24、`MIUM`→`300MIUM` 17、`MAAN`→`300MAAN` 1） |
| 日期为 `未知` | **0**（失败不写缓存，§5.3） |
| 日期范围 | `2005-02-11` ～ `2026-11-19` |
| 不同番号前缀数 | 1,159 |
| 前缀 Top 10 | `SSIS` 178、`HMN` 141、`MIDA` 136、`HUNTB` 134、`IPZ` 132、`JUQ` 130、`CEMD` 128、`EBOD` 128、`IPZZ` 125、`MIDV` 121 |

**年度分布**（同一日期高度重复，说明缓存由列表页批量累积而非全量扫描）：2005:1、2006:15、2007:17、2008:30、2009:44、2010:65、2011:110、2012:243、2013:289、2014:511、2015:507、2016:454、2017:230、2018:143、2019:159、2020:150、2021:281、2022:1534、2023:3574、2024:199、2025:135、2026:4122。单日最高重复 `2026-07-10` 出现 136 次、`2026-06-12` 133 次、`2026-07-24` 126 次——典型「一周一发片」批次特征；2024-2025 明显偏少（199 / 135），说明这两年列表页未被系统扫过，缓存并非全集。

**存储格式备注**：导出文件中两个值均以 `o` + JSON 文本形式出现（如 `o{"HMN-164":{...}}`），属 Tampermonkey 存储导出格式的序列化残留；上表统计基于其 JSON 部分。

## 7. 代码结构地图

| 行号区间 | 内容 | 类型 |
|---|---|---|
| `L1-L14` | Userscript 元数据块（`@name` ～ `==/UserScript==`） | 声明 |
| `L16-L17` | IIFE 起始 + `'use strict'` | 骨架 |
| `L19-L28` | 模块级状态：`config`、`cache`、`processingQueue`、`isProcessing`、`processedRows` | 状态 |
| `L30-L52` | `GM_addStyle` 注入 7 条 CSS 规则 | 样式 |
| `L54-L61` | `CODE_PATTERNS` 五组正则（含注释 L54） | 常量 |
| `L63-L84` | `extractCode(title)` | 识别 |
| `L86-L99` | `getPossibleCodes(code)`（含注释 L86） | 识别 |
| `L101-L103` | `normalizeDate(dateStr)` | 工具 |
| `L105-L115` | `fetchWithGM(url)` | 网络 |
| `L117-L139` | `queryReleaseDate(originalCode)` | 网络/缓存 |
| `L141-L169` | `processRow(row)` | 行处理 |
| `L171-L177` | `scanAllRows(force)` | 调度 |
| `L179-L186` | `processVisibleRows(force)` | 调度 |
| `L188-L197` | `processQueue()` | 调度 |
| `L199-L227` | `copyAllMagnets()` | 导出 |
| `L229-L237` | `showToast(msg, color)` | UI |
| `L239-L271` | `createSettingsModal()` | UI |
| `L273-L287` | `createControlPanel()` | UI |
| `L289-L295` | `setupShortcuts()` | UI |
| `L297-L306` | `init()` | 引导 |
| `L308` | `window.addEventListener('load', init)` | 入口 |

**依赖方向**：`init` → `createControlPanel` / `setupShortcuts` / `scanAllRows`；`scanAllRows` → `requestIdleCallback` → `processVisibleRows` → `processQueue` → `processRow` → `extractCode` + `queryReleaseDate` → `getPossibleCodes` + `fetchWithGM` → `normalizeDate`。`copyAllMagnets` 复用 `extractCode` 与 `dataset`，不触碰网络。全文件无环。

## 8. 已知限制

| 类别 | 限制 | 根因 |
|---|---|---|
| 识别 | **FC2 番号完全不可用**，输出 `"<数字>-undefined"` | 三组 FC2 正则只有单捕获组，L70 分支恒假（§5.1） |
| 识别 | 兜底正则是主力（79.7%）而非例外，正确性取决于标题形态 | 白名单仅 35 + 14 个前缀，无厂牌存在性校验 |
| 识别 | 括号内番号被清洗掉，`[SSIS-123]` 类标题识别失败 | L65 无条件删除括号内容 |
| 识别 | `IPZ`（132 条）、`MIDA`（136 条）、`HUNTB`（134 条）等高频前缀不在白名单 | 白名单未覆盖 |
| 网络 | **失败行不写缓存且永不重试**，页面也不给失败提示 | L138 返回 `未知` 不落盘 + L143 `processedRows.add` 早于一切 |
| 网络 | `fetchWithGM` 拒绝无信息且 `catch(e){}` 静默；只认 HTTP 200（限流时表现为大批「未知」）；单行最坏 48s（4 变体 × 12s 串行），无全局超时与取消 | L110-L112、L136；L107；§5.2 × L108 |
| 并发 | **`force` 参数无效**，`🔍`/`O` 无法重查已处理行 | L181 与 L142 的守卫互相抵消 |
| 并发 | `config.concurrency` 无 JS 侧校验，实际安装态为 5（超出 `max=3`） | L192 直接采用配置值 |
| 并发 | `MutationObserver` 自反馈，脚本自身 DOM 插入也触发扫描 | L302 监听整个 `body`；L235/L161/L282 |
| 并发 | 600ms 是固定延迟而非防抖，连续变更堆积多个定时器 | L302 |
| 并发 | `requestIdleCallback` 无 `timeout`，后台标签页可能长时间不执行 | L173 |
| 交互 | 设置弹窗无重复打开守卫，连点叠加多个弹窗 | 对比 L274 面板有守卫，L239-L254 没有 |
| 交互 | `Escape` 不关闭弹窗，无遮罩层，背景页面仍可交互 | L239-L271 未实现 |
| 交互 | 清缓存不刷新已渲染徽标，页面仍显示旧日期直到刷新 | L264-L270 只改存储与内存 |
| 交互 | 快捷键无修饰键、无 `preventDefault`、不读配置项；无全选/反选，勾选状态不持久化；多条 toast 完全重叠 | L289-L295；L148-L151；L229-L237 |
| 数据 | 缓存单键整体回写：每次命中都重新序列化并写回 900+ KB JSON | L132 |
| 数据 | 缓存无淘汰策略（只能全清）；`sites`/`copyShortcut`/`queryShortcut` 为死字段；`use_connects` 含 javbus/javdb 与实际唯一目标不符 | §5.8；§6.1；历史残留权限 |
| 工程 | 依赖 `table.torrent-list tr`、`td:nth-child(2)`、`td:nth-child(2) a`、`a[href^="magnet:"]` 四个结构性选择器，站点改版即整体失效 | L145/L180/L208/L213 |

## 9. 附录

### 9.1 正则清单（全量 13 条）

| # | 正则 | 行 | 用途 |
|---|---|---|---|
| 1 | `/FC2-PPV-?(\d{6,8})/i` | L56 | `CODE_PATTERNS[0]`：FC2 带 PPV |
| 2 | `/FC2PPV-?(\d{6,8})/i` | L57 | `CODE_PATTERNS[1]`：FC2PPV 连写 |
| 3 | `/FC2-?(\d{6,8})/i` | L58 | `CODE_PATTERNS[2]`：FC2 裸前缀 |
| 4 | `/(SSIS\|SSNI\|SONE\|IPX\|IPZZ\|MIDE\|MIDV\|MIAA\|MIFD\|JUQ\|JUL\|PRED\|DASS\|CAWD\|ABP\|ABF\|STAR\|STARS\|SDDE\|SDMM\|EBOD\|WANZ\|FSDSS\|HMN\|SNIS\|SOE\|GVG\|RBD\|RCT\|DVDES\|NACR\|JUX\|JUY\|PPPD\|SIRO)-?(\d{2,6})/i` | L59 | `CODE_PATTERNS[3]`：35 厂牌 |
| 5 | `/(200GANA\|300MIUM\|261ARA\|259LUXU\|200MAAN\|300NTK\|230ORECO\|229SCUTE\|420HOI\|428SUKE\|HEYZO\|TOKYOHOT\|1PONDO\|CARIB)-?(\d{3,6})/i` | L60 | `CODE_PATTERNS[4]`：14 素人/无码前缀 |
| 6 | `/\[.*?\]\|\(.*?\)/g` | L65 | 标题清洗：删除方括号与圆括号内容 |
| 7 | `/([A-Z]{2,12})-?(\d{2,7})/i` | L78 | 兜底番号拓扑 |
| 8 | `/^(GANA\|MIUM\|ARA\|LUXU\|MAAN\|NTK\|ORECO\|SCUTE\|HOI\|SUKE)/i` | L89 | 变体补全触发条件 A（10 前缀，不含数字前缀） |
| 9 | `/^[A-Z]+-?/` | L90 | 剥前导字母与可选连字符，取数字段 |
| 10 | `/^(MIAB\|NTR\|FSDSS)/i` | L95 | 变体补全触发条件 B |
| 11 | `/\//g` | L102 | 日期归一化：`/` → `-` |
| 12 | `/\/works\/date\/(\d{4}-\d{2}-\d{2})/i` | L126 | 日期主提取（详情页链接路径） |
| 13 | `/(\d{4}\/\d{2}\/\d{2})/` | L127 | 日期备用提取（斜杠格式） |

### 9.2 CSS 类名 / 选择器清单

**注入的类（7 个）**

| 类名 | 关键属性 | 行 |
|---|---|---|
| `.sukebei-enhancer-panel` | `position:fixed`、`left:5px`、`top:35%`、`width:52px`、`z-index:2147483647`、`background:rgba(15,15,25,0.95)`、`border:1px solid #ff4081` | L31-L36 |
| `.sukebei-enhancer-btn` | `display:block`、`width:100%`、`height:42px`、`line-height:42px`、`font-size:18px`、`linear-gradient(135deg,#ff4081,#f50057)` | L37-L43 |
| `.sukebei-enhancer-btn:hover` | `transform:scale(1.08)` | L44 |
| `.sukebei-result` | `font-size:12.5px`、`color:#4ade80`、`background:rgba(0,0,0,0.6)`、`line-height:1.4` | L45-L48 |
| `.processed-row` | `border-left:3px solid #4ade80` | L49 |
| `.select-checkbox` | `margin-right:8px`、`transform:scale(1.2)`、`cursor:pointer` | L50 |
| `.toast` | `position:fixed`、`top:20px`、`right:20px`、`z-index:2147483647`、`font-weight:bold` | L51 |

**脚本使用的内联 ID（8 个）**：`#copyBtn`、`#queryBtn`、`#settingsBtn`（面板，L278-L280）；`#autoQuery`、`#concurrency`、`#clearCache`、`#saveBtn`、`#closeBtn`（弹窗，L246-L251）。

**宿主页面选择器依赖（4 个）**

| 选择器 | 用途 | 行 |
|---|---|---|
| `table.torrent-list tr` | 行全集 | L180、L203 |
| `td:nth-child(2)` | 标题列 | L145 |
| `td:nth-child(2) a` | 标题链接 | L208 |
| `a[href^="magnet:"]` | 磁链 | L213 |

### 9.3 魔法数字表

| 值 | 含义 | 行 |
|---|---|---|
| `2` | `concurrency` 默认并发 | L21、L192、L258 |
| `12000` | `GM_xmlhttpRequest` 超时（ms） | L108 |
| `350` | 批间延迟（ms） | L194 |
| `1000` / `600` / `2400` | 首屏扫描延迟 / `MutationObserver` 回调延迟 / toast 存活（ms） | L300、L302、L236 |
| `2147483647` | z-index 上限（面板/弹窗/toast） | L32、L51、L242 |
| `52px`/`42px`、`480px`/`85vh`、`12.5px` | 面板宽与按钮高、弹窗宽与最大高、徽标字号 | L35/L42、L242、L46 |
| `1.08` / `1.2` | 按钮 hover 缩放 / 复选框缩放 | L44、L50 |
| `min=1 max=3` | 并发输入框 HTML 约束（JS 不校验） | L247 |
| `5px` / `35%` | 面板左边距 / 垂直位置 | L32 |
| `{6,8}` `{2,6}` `{3,6}` `{2,7}` `{2,12}` | 各正则数字位宽 | L56-L60、L78 |
