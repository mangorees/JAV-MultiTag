# Jellyfin番号过滤 功能与实现详解

## 1. 文档说明

### 1.1 这份文档是什么

本文是对 Tampermonkey 用户脚本 **Jellyfin番号过滤 v2.2.16**（1791 行，单文件、无外部依赖）的完整技术说明。内容覆盖：设计模型、六条正则的匹配语义、14 个站点的适配方式、Jellyfin/Emby 与 115 网盘两条外部服务链路、AList 直链拼接、交互与视觉反馈、全部配置项、数据流、代码分区与已知缺陷。

文档面向两类读者：

| 读者 | 建议阅读路径 |
|---|---|
| 使用者 | 第 2 章（元信息）→ 第 4 章（功能总览）→ 第 6 章（设置项）→ 第 9 章（已知限制） |
| 维护者 / 二次开发者 | 第 3 章（设计模型）→ 第 5 章（功能详解）→ 第 7 章（数据流）→ 第 8 章（代码地图）→ 第 10 章（附录） |

### 1.2 行号引用约定

| 记号 | 含义 | 示例 |
|---|---|---|
| `L1234` | 源码 `Jellyfin番号过滤.user.js` 的第 1234 行 | `L1176` 指 `if (!code) return` |
| `L1234-L1240` | 行区间（含首尾） | `L1643-L1648` 指 `.jv-link` 样式块 |
| `§5.4` | 本文档的章节 | 见各章标题 |

所有行号均以 v2.2.16 原文为准，源码增删后需重新校准。文件总行数 1791，`start()` 在 L1790 被调用，IIFE 在 L1791 闭合。

### 1.3 术语表

| 术语 | 含义 |
|---|---|
| 番号 | 影片编号，如 `SSIS-001`、`FC2-1234567`、`n1234`；脚本内部统一小写存储 |
| 磁力类 | `type` 为 `magnet` 或 `ed2k` 的匹配结果，经 `isTypeMagnetLike()` 判定（L170-L172） |
| 文本节点替换 | 用 `NodeIterator(SHOW_TEXT)` 遍历全页文本，把命中的子串替换为 `<a class="jv-link">` |
| 卡片描边 | 站点适配模式下给影片卡片加 `outline`，用于标出"不存在于媒体库"的条目 |
| 115 图标 | 番号在 115 网盘中存在时注入的圆形图标（`ICONS.oof`） |
| 离线任务 | 115 的 `add_task_url` 接口，把磁力链接提交到云端下载 |

---

## 2. 一句话定位与元信息

### 2.1 一句话定位

**它不解析任何站点的 DOM 结构，而是把整个页面的文本节点当作输入流，用六条正则做"番号 / 磁力 / ed2k"的字面识别，把命中片段替换成可点击链接，再通过 Jellyfin/Emby API、115 网盘 API、AList 直链三条外部链路，为每个番号附加"是否已收藏 / 是否可在线观看 / 是否可下载"的状态标记。**

一句话概括其能力边界：**它解决的是"页面上散落着番号文本，但既不可点、也不知道自己有没有"这个问题；它不解决抓取、刮削、播放。**

### 2.2 元信息表

| 项 | 值 | 行号 |
|---|---|---|
| `@name` | Jellyfin番号过滤 | L2 |
| `@namespace` | `http://tampermonkey.net/` | L3 |
| `@version` | `2.2.16` | L4 |
| `@description` | 标记所有番号，并添加跳转链接。支持 jellyfin、emby、115、手动输入的番号查重。 | L5 |
| `@author` | Squirtle | L6 |
| `@license` | MIT | L7 |
| `@icon` | 32×32 base64 内嵌 PNG | L22 |
| `@downloadURL` | `https://update.greasyfork.org/scripts/496476/Jellyfin%E7%95%AA%E5%8F%B7%E8%BF%87%E6%BB%A4.user.js` | L34 |
| `@updateURL` | `https://update.greasyfork.org/scripts/496476/Jellyfin%E7%95%AA%E5%8F%B7%E8%BF%87%E6%BB%A4.meta.js` | L35 |
| `@require` | 无 | — |
| `@run-at` | 未声明；Tampermonkey 实际按 `document-idle` 执行 | options.json `run_at` |
| 代码规模 | 1791 行，单文件 IIFE | L38-L39 / L1790-L1791 |
| 许可证 | MIT（允许修改、分发、商用，需保留版权声明） | L7 |

**为什么 `@run-at` 是隐含信息而不是默认值**：脚本头部没有 `@run-at`，但配置实况 `Jellyfin番号过滤.options.json` 中 `"run_at": null`、`"orig_run_at": "document-idle"`，说明 Tampermonkey 采用了默认的 `document-idle`。这直接决定了 `traverseTextNodes()` 在 L1459 可以直接使用 `document.body` 而不必等待 `DOMContentLoaded`。

### 2.3 @match 全表（14 条，顺序即原顺序）

| # | @match | 站点性质 | 有 CONFIG 适配 | 说明 |
|---|---|---|---|---|
| 1 | `https://www.javbus.com/*` | 有码资料站 | 是（L125-L128） | 列表页整卡片描边 |
| 2 | `https://www.javlibrary.com/*` | 有码资料站 | 是（L129-L132） | 仅 `/cn` 路径 |
| 3 | `https://javdb.com/*` | 有码资料站 | 是（L133-L136） | 排除 `/v` 详情页 |
| 4 | `https://jinjier.art/*` | SQL 表格站 | 是（L137-L145） | `tbody tr`，取第 3 列 |
| 5 | `https://fc2cmadb.com/*` | FC2 资料站 | **实际不可达**（CONFIG 写的是 `fc2ppvdb.com`） | 见 §5.2.3 |
| 6 | `https://manko.fun/*` | 综合站 | 否 | 仅文本替换 |
| 7 | `https://missav.com/*` | 在线播放站 | 否 | 仅文本替换 |
| 8 | `https://sukebei.nyaa.si/*` | 种子站 | 否 | 仅文本替换 |
| 9 | `https://115.com/*` | 网盘 | 否 | 用于一键取 cookie（§5.4.3） |
| 10 | `https://v.anxia.com/*` | 115 在线观看前端 | 否 | 115 播放页，仅文本替换 |
| 11 | `https://www.avbase.net/*` | 资料站 | 否 | 仅文本替换 |
| 12 | `https://sehuatang.net/*` | 论坛 | 否 | 仅文本替换 |
| 13 | `https://u3c3.com/*` | 综合站 | 否 | 仅文本替换 |
| 14 | `https://u9a9.com/*` | 综合站 | 否 | 仅文本替换 |

> 结论：**14 个站点里只有 4 个真正启用了"卡片描边"能力**，其余 10 个（含不可达的 fc2cmadb）走完全相同的通用文本替换路径。这也解释了为什么脚本能在从未适配过的新站点上"基本可用"——它的下限就是文本替换。

### 2.4 @grant 全表（11 条）

| # | @grant | 用途 | 实际调用点 | 是否使用 |
|---|---|---|---|---|
| 1 | `GM_xmlhttpRequest` | 跨域 HTTP（绕过 CORS） | L487 | 使用 |
| 2 | `GM_addStyle` | 注入样式表 | L1773 | 使用 |
| 3 | `GM_registerMenuCommand` | 油猴菜单三项 | L1779-L1781 | 使用 |
| 4 | `GM_unregisterMenuCommand` | 反注册菜单 | 无 | **未使用** |
| 5 | `GM_getValue` | 读 4 个存储键 | L191、L198、L203、L595 | 使用 |
| 6 | `GM_setValue` | 写 4 个存储键 | L591、L612、L939、L958、L1006、L1067（另 L606、L711 经 `setOOFFiles` 间接写入） | 使用 |
| 7 | `GM_setClipboard` | 复制番号/磁力/链接 | L243、L1605 | 使用 |
| 8 | `GM_info` | 脚本元信息 | 无 | **未使用** |
| 9 | `GM_cookie` | 读写 115 cookie | L1036（set）、L1054（list） | 使用 |
| 10 | `unsafeWindow` | 跨脚本单例锁、debug 暴露 | L40、L44、L1555 | 使用 |
| 11 | `GM_openInTab` | 新标签打开 | L235 | 使用 |

> `GM_unregisterMenuCommand` 与 `GM_info` 属于"申请了但全文无引用"的冗余授权，不产生行为副作用，但会让权限提示多两项。

### 2.5 @connect：脚本头缺失，由宿主配置补齐

脚本头部**没有任何 `@connect` 声明**，但脚本要向局域网内的 Jellyfin/Emby 服务器、以及 115 的多个域名发起 `GM_xmlhttpRequest`。配置实况中的 `options.json` 给出了实际生效的连接白名单（`use_connects`，27 条，全部为内网地址）：

```
192.168.1.183  192.168.1.4    192.168.1.2    192.168.1.15   192.168.124.5
192.168.124.3  192.168.1.65   192.168.0.124  192.168.10.8   192.168.10.9
192.168.10.11  192.168.10.6   192.168.10.28  192.168.68.92  192.168.72.238
192.168.67.236 192.168.79.237 192.168.10.2   192.168.110.38 192.168.10.17
192.168.10.10  192.168.10.18  192.168.10.12  192.168.10.19  192.168.10.4
192.168.10.3   192.168.5.41
```

这带来三条必须知道的事实：

1. **换服务器 IP 就要改白名单**。白名单里恰好包含 `192.168.1.65`，与用户当前 `serverUrl`（`http://192.168.1.65:8096`）一致——这不是巧合，而是配置它的原因。
2. **115 的域名不在该白名单中**。`webapi.115.com`、`115.com` 之所以能请求成功，依赖 Tampermonkey 对 `@match` 命中域名的隐式放行（`https://115.com/*` 在 L16）。一旦把脚本迁移到 Violentmonkey / 其它管理器，或新增非 `@match` 的 115 子域，就必须显式补 `@connect`，否则请求会被拒绝并落到 `request()` 的 `onerror: reject`（L506）。
3. **`@connect` 缺失意味着"端口不敏感、主机敏感"**。`@connect` 只约束主机名，不约束端口，所以 `:8096`、`:5244` 等端口无需单独声明。

### 2.6 其他宿主配置实况

`Jellyfin番号过滤.options.json` 中与运行行为相关的字段：

| 字段 | 值 | 影响 |
|---|---|---|
| `check_for_updates` | `false` | 关闭自动更新检查 |
| `run_at` | `null` / `orig_run_at: document-idle` | 以 `document-idle` 运行 |
| `compat_foreach` / `compat_metadata` / `compat_wrappedjsobject` | 全 `false` | 未启用兼容层，`unsafeWindow` 为原生 window 代理 |
| `noframes` | `null` | 会在 iframe 中运行，但 L40 的单例锁会拦住重复注入 |
| `unwrap` | `null` | 未解包 |
| `settings.enabled` / `position` | `true` / `3` | 脚本已启用，菜单排序第 3 |
| `meta.uuid` | `69f46d53-10c8-472d-8aa5-1bfe02bd096f` | 宿主内唯一标识 |

脚本自身存储在 `Jellyfin番号过滤.storage.json`，共 4 个脚本键（值前带单字符类型前缀 + JSON 字面量，属 Tampermonkey 内部序列化格式）；该文件当前实际只存在 `settings` 与 `versions` 两个键：

| 存储键 | 内容 | 类型 |
|---|---|---|
| `settings` | 23 键设置对象 | object |
| `oofSettings` | 11 键 115 设置对象（当前不存在） | object |
| `localCodeList` | 手动输入的番号数组（当前不存在） | string[] |
| `oofFiles` | 115 文件缓存数组（当前不存在） | object[] |
| `versions` | `[{"version":"2.3.0","updated":false}]` | 宿主记录，非脚本读写 |

> 注意 `versions` 记录的是 **2.3.0**，而脚本头 `@version` 是 **2.2.16**，说明该脚本在某次更新到 2.3.0 之后曾被手动回退/覆盖为 2.2.16，而宿主记录的版本号未同步。这不影响运行，但会让 Tampermonkey 的"已是最新"判断失真。

---

## 3. 核心设计模型

### 3.1 与其他同类脚本的根本差异：不依赖 DOM 结构

绝大多数"番号增强"脚本的做法是：

```
站点 A 的列表页 → querySelector('.card > .title') → 取文本 → 加链接
站点 B 的列表页 → querySelector('.item h3')      → 取文本 → 加链接
```

每适配一个站点就写一套选择器，站点改版即失效。本脚本反其道：

**它把 `document.body` 下所有文本节点视为一个扁平的字符串流，逐节点做正则扫描与就地替换。** 实现只有三步（L1457-L1470、L1445-L1455、L1420-L1443）：

```
createNodeIterator(document.body, NodeFilter.SHOW_TEXT, filter)
        ↓ 逐节点
handleTextNode(node)          遍历 6 条正则，第一条命中即替换并返回
        ↓
replaceCodeWithLink(text, regItem)   用 g 正则循环 exec，切片拼 DocumentFragment
        ↓
node.replaceWith(fragment)    文本节点被"文字 + <a> + 文字"三段替换
```

这套模型的四个直接后果：

| 后果 | 具体表现 | 依据 |
|---|---|---|
| **站点无关** | 新增站点零适配即可工作，只要页面上有番号文本 | 10 个站点无 CONFIG 仍可用 |
| **不破坏布局** | 只改文本节点，不动容器、不动 flex/grid 结构 | 无 `innerHTML` 重写页面 |
| **对动态渲染脆弱** | 不监听 `MutationObserver`，SPA 站点滚动加载的新内容必须重新按快捷键 | 全文无 `MutationObserver` |
| **无法感知语义** | 只要字符串长得像番号就会被链接化，包括导航栏、评论区、URL 文本 | 见 §5.1.7 误判 |

**幂等保护**靠两个属性：替换后的链接带 `data-jv-code`（L1369），遍历时父节点是带该属性的 `<a>` 就 `FILTER_SKIP`（L1461）；`traverseLinks()` 同样跳过带该属性的 `<a>`（L1483）。另一个例外是手动输入番号的文本框 `#jv-local-code-textarea`，避免把自己的设置界面也链接化（L1461）。

### 3.2 六条正则 = 五类语义

`REG`（L161-L168）共 6 个键，语义上分五组——番号侧被拆成"纯数字日期型"（`num2`）和"字母+数字型"（`censored`）两条，二者合起来对应日常所说的"有码番号"：

| 语义组 | REG 键 | 说明 |
|---|---|---|
| 磁力 | `magnet` | 40 位 btih |
| ed2k | `ed2k` | eD2k 文件链接 |
| FC2 | `fc2` | `fc2`/`fc2ppv` + 6-8 位数字 |
| 有码（纯数字） | `num2` | `071021-001` 这类日期-序号 |
| 有码（字母） | `censored` | `SSIS-001`、`ABP123` |
| 无码/素人 | `uncensored` | `n1234`、`k5678` |

两条派生列表决定了这些正则被谁用、怎么用：

| 列表 | 构造 | 正则标志 | 用途 | 行号 |
|---|---|---|---|---|
| `textRegList` | `Object.entries(REG)` 全部 6 项，逐个 `new RegExp(reg, 'gi')` | 带 `g` | 文本节点替换，需要循环 `exec` | L182 |
| `fileRegList` | 过滤掉磁力类，保留 `fc2`/`num2`/`censored`/`uncensored` 4 项 | **原始无 `g`** | 115 文件名解析，只取首次命中 | L184-L186 |

> `fileRegList` 的顺序就是**文件名解析优先级**：fc2 → num2 → censored → uncensored（L578-L587）。这个顺序不可随意调整：`num2` 的纯数字模式如果排在 `censored` 之前，`SSIS-001` 不会被它误吃（含字母），但如果把 `censored` 放前面，某些 `fc2-123456` 可能被字母规则先吃成 `fc-123456` 之类的畸形结果。

### 3.3 三类资源的抽象

脚本把"能被点击的东西"归结为三类，三者共用同一个链接工厂 `createLink(text, code, type)`（L1365-L1418），差异全部由 `type` 分支表达：

| 资源类 | type 取值 | 链接文字 | `code`（`data-jv-code` / 复制内容） | 颜色 |
|---|---|---|---|---|
| 番号链接 | `fc2` / `num2` / `censored` / `uncensored` | 正则命中的原始字符串 `match[0]` | `getCodeByRegType()` 规范化后小写 | `linkColor`，命中后改 `linkExistColor` |
| 磁力链接 | `magnet` | 磁力全文 | 磁力全文（40 位 btih） | `magnetColor` |
| ed2k 链接 | `ed2k` | ed2k 全文 | ed2k 全文 | `magnetColor` |

关键设计点：**链接的可见文字与它的语义值是两个东西**。`text` 是页面上原本长什么样（可能是大写的 `SSIS-001`，也可能是带空格的 `SSIS 001`），`code` 是规范化后的查询键（`ssis-001`）。右键复制拿的是 `code`（L1407），跳转也用 `code` 做 `${code}` 替换（L1204）。

### 3.4 左右键行为矩阵

三类资源的交互并不对称，这张矩阵是理解"为什么需要读 §5.6"的前提：

| 资源 | 左键 | 左键+Shift | 左键+Alt | 左键+Ctrl | 右键 |
|---|---|---|---|---|---|
| **番号** | 变已访问色 → 跳 `openSite` | 跳 `secondarySite` | 115 开启时：实时查 115（命中变存在色并挂图标，未命中弹提示） | 经 `openTab` 开后台标签 | 复制规范化番号 |
| **番号（fc2）** | 变已访问色 → 跳 `fc2Site \|\| openSite` | 跳 `secondarySite` | 同上 | 同上 | 同上 |
| **磁力** | `window.open(code, '_self')` 唤起本地下载器 | 无分支 | 无分支 | 无分支 | 复制磁力全文 |
| **ed2k** | **无任何动作** | 无分支 | 无分支 | 无分支 | 复制 ed2k 全文 |
| **115 图标** | 跳 115 在线观看页（`${code}` ← `file.pc`） | 无 | 弹确认框 → 从 115 删除该文件 | 后台开 | 复制观看地址 |
| **AList 图标** | 开 AList 浏览页 | 无 | `window.open(downloadUrl)` 直接下载 | 后台开 | 复制下载直链 |
| **Jellyfin/Emby 图标** | 开播放页 | 无 | 无 | 后台开 | 复制播放页 URL |
| **L 本地图标** | 无（纯装饰） | 无 | 无 | 无 | 无 |
| **"115离线"按钮** | **必须按住 Ctrl**，否则提示"请按住ctrl键再点击" | 同左 | 同左 | 触发离线任务 | 无 |

三条非直觉规则，需要单独记住：

1. **ed2k 左键无动作**是刻意的：ed2k 链接无法直接交给浏览器，脚本只提供"复制"，把唤起客户端的责任交给用户（L1380-L1383 只处理 `type === 'magnet'`）。
2. **番号左键先改色再跳转**（L1393），顺序不能反——跳转若在改色之前，页面可能已经离开，颜色永远停在 `linkColor`。
3. **Ctrl 的门槛只对"有副作用"的操作生效**：`withCtrl: true` 只出现在"115离线"按钮（L1355）和设置弹窗的额外按钮（L844）。番号链接本身不设门槛，它的 Ctrl 语义沿用浏览器习惯（后台开标签，见 `openTab` L234-L235）。

---

## 4. 功能总览表

按五个域拆分，每项一句话，详细实现见第 5 章对应小节。

### 4.1 番号识别

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| 全页文本扫描 | `NodeIterator(SHOW_TEXT)` 遍历 `document.body` 全部文本节点 | L1457-L1470 |
| 六类模式识别 | magnet / ed2k / fc2 / num2 / censored / uncensored 六条正则，按序首次命中 | L161-L168、L1445-L1455 |
| 番号规范化 | 字母类拼成 `字母-数字`，无码拼成 `n`+数字，fc2 只取数字段 | L174-L180 |
| 文本就地链接化 | 命中片段替换为 `<a class="jv-link">`，保留前后文 | L1420-L1443 |
| num2 格式互转 | `071021-001` ↔ `20210710-001`，用于 115 搜索兼容 | L647-L659 |
| 文件名反解析 | 从 115 文件名提取番号，fc2→num2→censored→uncensored 顺序 | L578-L587 |

### 4.2 媒体库联动（Jellyfin / Emby）

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| 必填项校验 | 启用但缺 `apiKey`/`serverUrl` 时弹提示并自动打开设置 | L1166-L1170 |
| 条目查询 | `GET {serverUrl}/Items`（Jellyfin）或 `/emby/Items`（Emby），`limit=2` 取首条 | L535-L557 |
| 查询缓存 | `codeMap` 缓存，`null` 也缓存，番号只查一次 | L559-L567 |
| 图标注入 | 命中即追加 Jellyfin/Emby SVG 图标，点击开播放页 | L1091-L1110 |
| 播放页 URL 拼接 | Emby 用 `item?id=&serverId=`，Jellyfin 用 `details?id=` | L1098、L1101 |
| 卡片描边 | 站点适配模式下给卡片加 `outline` 标记"不存在"（可反转） | L1180-L1185 |
| 服务器页自禁用 | 当前页 origin 等于 `serverUrl` 时自动关闭媒体库查重 | L1559-L1561 |

### 4.3 网盘联动（115）

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| cookie 四件套写入 | `UID`/`CID`/`SEID`/`KID` 写入 `.115.com` 域，默认 30 天 | L1025-L1047 |
| 一键取 cookie | 在 115 页面读浏览器 cookie 并回填设置 | L1053-L1073 |
| 全量文件拉取 | 按 `type=4`（视频）+ 上传时间倒序分页拉取，缓存到 `oofFiles` | L615-L642 |
| 单番号搜索 | `/files/search` 按番号（含 num2 变体）搜 100 条并回写缓存 | L675-L714 |
| 图标状态机 | 存在 → 挂 115 图标（可叠加 AList）；不存在 → 移除 | L1258-L1302 |
| 在线观看 | 点击 115 图标跳 `https://v.anxia.com/?pickcode={pc}` | L1225 |
| 删除文件 | Alt+点击 115 图标 → 确认 → `/rb/delete` | L762-L784、L1216-L1228 |
| 批量移动 | 按 `cid` 对把源目录视频移到目标目录 | L728-L760 |
| 离线任务 | 磁力旁"115离线"按钮 → 取 sign → `add_task_url` | L1314-L1342 |

### 4.4 AList 联动

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| 目录映射 | `cidPair`（`1111:目录1; 2222:目录2`）把 115 目录 id 映射为 AList 目录名 | L1212-L1214 |
| 浏览页拼接 | `alistUrl` 替换 `${dir}`/`${file}`，去掉 `/d` 后再拼 | L1243 |
| 下载直链 | `origin + '/d' + pathname` | L1244 |
| 三键行为 | 左键浏览、Alt+左键直接下载、右键复制直链 | L1245-L1253 |

### 4.5 交互与快捷键

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| 按键序列引擎 | `KeysEvent` 累积字符，500ms 超时清空，子串匹配触发 | L382-L438 |
| 主过滤快捷键 | 默认 `ee`；站点适配模式触发描边，通用模式触发全页遍历 | L1509、L1529 |
| 还原快捷键 | 默认 `ss`：拆链接回文本、复原描边、删离线按钮 | L1782、L1537-L1542 |
| 三个复制快捷键 | `aa` 磁力 / `qq` ed2k / `ww` 番号，全部去重换行拼接 | L1783-L1785、L1592-L1609 |
| 三套设置弹窗 | 设置（23 项）/ 115 设置（11 项 + 4 个额外按钮）/ 手动输入番号（大文本框） | L934-L1010 |
| 通知条 | 右上角堆叠式通知，支持常驻、更新、确认框三种形态 | L314-L378 |
| 去广告 | 删除两个固定选择器的元素 | L1577-L1580 |

### 4.6 配置与持久化

| 功能 | 一句话说明 | 关键行 |
|---|---|---|
| 默认值合并读取 | `{...defaults, ...GM_getValue(key)}`，新增键自动补默认值 | L188-L200 |
| 四键存储 | `settings` / `oofSettings` / `localCodeList` / `oofFiles` | L191、L198、L203、L595 |
| 表单值类型还原 | `'true'/'false'/'null'/'undefined'` 字符串还原为字面量 | L786-L797 |
| 恢复默认 | 弹窗内"恢复默认"仅重填表单，需再点确定才落盘 | L912-L915 |
| 运行期重启 | 保存设置后 `restart()` 就地重建全部监听与注入 | L1550-L1575 |

---

## 5. 功能详解

### 5.1 番号识别与链接化

#### 5.1.1 匹配总控：一个文本节点只处理一类

`handleTextNode(node)`（L1445-L1455）是全部识别的入口，逻辑只有 8 行：

```js
for (const regItem of textRegList) {
    const fragment = replaceCodeWithLink(text, regItem)
    if (fragment) { node.replaceWith(fragment); return }   // ← 命中即返回
}
```

`textRegList` 的顺序来自 `REG` 对象字面量的键顺序（L161-L168），即 **magnet → ed2k → fc2 → num2 → censored → uncensored**。这个"命中即 return"的设计带来一个必须知道的行为：

> **同一个文本节点里若同时存在磁力和番号，只有磁力会被链接化**，番号原样留在文本里。要让番号也变成链接，只能换一个文本节点（例如它被包在独立的 `<span>` 里），或者刷新后换条路径。

这是性能与实现的折中：如果逐类都替换，一个节点会被反复拆分成多个 fragment，`replaceWith` 之后原节点引用失效，需要重新取节点集合，复杂度显著上升。作者选择了"一次只认一种"，代价是混合文本的覆盖率下降。

`replaceCodeWithLink(text, regItem)`（L1420-L1443）用带 `g` 的正则循环 `exec`，把文本切成"前文 + 链接 + 前文 + 链接 + … + 尾文"的 `DocumentFragment`：

| 步骤 | 代码 | 说明 |
|---|---|---|
| 首次探测 | `let match = reg.exec(text)` | 无匹配立即返回 `null`（不建 fragment，避免无谓分配） |
| 循环切片 | `text.slice(lastIndex, match.index)` | 每段前文非空才 `append` |
| 生成链接 | `createLink(match[0], code, type)` | **链接文字是 `match[0]` 原始串**，`code` 是规范化值 |
| 推进 | `lastIndex = reg.lastIndex` | 依赖 `g` 标志自动推进 |
| 收尾 | `text.slice(lastIndex)` | 尾文非空才 `append` |

由于 `reg` 是模块级共享对象（L182），循环跑到 `exec` 返回 `null` 时会自动把 `lastIndex` 归零，因此多次调用之间不会互相污染。

#### 5.1.2 magnet：`/magnet:\?xt=urn:btih:[\da-f]{40}/i`

| 项 | 内容 |
|---|---|
| 匹配 | `magnet:?xt=urn:btih:` + **恰好 40 位** 十六进制字符 |
| 标志 | `i`（hex 大小写均接受） |
| `code` 取值 | `match[0]`，即**截断到 40 位为止的磁力前缀**，不含 `&dn=`、`&tr=` 等参数 |
| 链接文字 | `match[0]`（同上） |
| 颜色 | `magnetColor`（默认 `orange`） |

**为什么只截 40 位**：`btih` 有两种编码，40 位 hex（v1，主流）与 32 位 base32。脚本只认前者——这是明确的简化。截断的好处是 `&dn=文件名` 里的中文/空格不会污染链接，复制出来的磁力可以直接被下载器识别为"纯 infohash 磁力"；代价是**丢失了 `dn` 显示名与 tracker 列表**，某些只靠 `dn` 判断文件的客户端会显示为未知文件名。

**误判场景**：一段普通文本里若出现 `magnet:?xt=urn:btih:` 后跟 40 位 hex，即使它只是被引用的示例，也会被链接化——但磁力链接本身是强特征串，实际误判率极低。

**32 位 base32 磁力不被识别**，这是最常见的"为什么这条磁力没变蓝"的原因。

#### 5.1.3 ed2k：`/ed2k:\/\/(?:\|.+)+\|\//i`

| 项 | 内容 |
|---|---|
| 匹配 | `ed2k://` 之后，到**最后一个** `|/` 为止的全部内容 |
| `code` / 文字 | `match[0]` 全文 |
| 颜色 | `magnetColor` |
| 左键 | **无动作**（仅 `type === 'magnet'` 才有 `window.open`，L1381-L1383） |
| 右键 | 复制全文 |

**写法解析**：`(?:\|.+)+\|\/` 中 `.+` 是贪婪的，`（\|.+)+` 这一层分组再叠加贪婪，导致匹配会一路吃到"本行最后一个 `|/`"。这是为了兼容 ed2k 链接内部本身含 `|` 的分段结构（`ed2k://|file|name|size|hash|/`）。

**两个必知的副作用**：

1. **一行内有两条 ed2k 时会被合并成一条**。贪婪匹配从第一个 `ed2k://` 一直吃到最后一个 `|/`，中间的第二条链接被吞进第一个匹配里，链接文字变成两段拼接的怪串。表现为"第二条 ed2k 消失了"。
2. **依赖"链接独占一行"**。`.` 不匹配换行符，所以 ed2k 链接必须与其后的 `|/` 在同一行内；跨行的 ed2k 匹配失败。

**为什么左键不响应**：ed2k 没有浏览器可识别的协议处理器兜底（不像 magnet 多数机器已注册），`window.open('ed2k://...')` 在无客户端时会弹"无法打开"错误页。作者选择只提供复制，把决定权留给用户。

#### 5.1.4 fc2：`/(?:fc2?)\s*[-_]?\s*(?:ppv)?\s*[-_]?\s*(\d{6,8})/i`

| 项 | 内容 |
|---|---|
| 捕获组 1 | 6-8 位数字（FC2 编号本体） |
| `code` 取值 | `getCodeByRegType(match, 'fc2')` → 默认只返回 `match[1]`（**不含 `fc2-` 前缀**） |
| 前缀变体 | `fc2Prefix = true` 时返回 `fc2-${match[1]}`，仅用于本地番号列表（L1002） |
| 跳转 | 左键走 `fc2Site || openSite`（L1396-L1397） |

**正则里的隐藏陷阱**：`(?:fc2?)` 中 `2?` 是可选的，所以这个分组实际匹配 **`fc` 或 `fc2`**。也就是说 `fc123456` 也会被识别为 FC2 番号，并被抓出 `123456`。这在 FC2 语境下大多正确（早期常写作 `FC-123456`），但也会把形如 `fc123456` 的随机标识误判。

宽松的空白处理是刻意为之：`\s*[-_]?\s*` 允许 `FC2-123456`、`FC2 123456`、`FC2_123456`、`FC2PPV-123456`、`FC2-PPV-123456` 五种常见写法，以及 `(?:ppv)?` 允许 `PPV` 段缺失。

**6-8 位的理由**：FC2 编号历史上有 6 位（早期）和 7 位（主流）两种，近年出现 8 位。1-5 位数过于容易与普通数字冲突，故下限设为 6。

#### 5.1.5 num2：`/(?<![a-z\d])(\d{4,8})[-_](\d{3,4})/i`

| 项 | 内容 |
|---|---|
| 捕获组 1 | 日期段，4-8 位数字 |
| 捕获组 2 | 序号段，3-4 位数字 |
| 分隔符 | `-` 或 `_` |
| 前置断言 | `(?<![a-z\d])` 前一个字符不是字母或数字 |
| `code` 取值 | `` `${m[1]}-${m[2]}` ``，即 `071021-001` |
| 链接文字 | `match[0]`（保留原始分隔符，`_` 不会被改成 `-`） |

**为什么需要前置断言**：没有它，`abc071021-001` 里的 `071021-001` 会被当成独立番号；加上断言后，它必须"从词边界开始"，与前面的字母数字断开。

**6 位与 8 位共存**：`071021-001`（YYMMDD，6 位）与 `20210710-001`（YYYYMMDD，8 位）都能命中，这是为了同时兼容两种发布命名习惯。二者在语义上是同一部影片，这正是 §5.1.6 双向转换存在的理由。

**4-8 位的区间**意味着 `1234-001` 这种 4 位日期段也会命中——它可能是日期 `12/34`（无意义），也可能是某个短编号。这是 num2 最大的误判源。

#### 5.1.6 num2 的双向转换：为什么要转、怎么转

115 网盘里的文件名可能写作 `20210710-001`，而网页上显示的是 `071021-001`。若直接拿网页上的 `071021-001` 去 115 搜索，会搜不到任何东西——于是有了两个互逆函数：

| 函数 | 方向 | 实现 | 示例 | 行号 |
|---|---|---|---|---|
| `convertNumCode` | `YYMMDD-NNN` → `YYYYMMDD-NNN` | `` `20${num1.slice(-2)}${num1.slice(0, -2)}-${num2}` `` | `071021-001` → `20210710-001` | L647-L651 |
| `convertBackNumCode` | `YYYYMMDD-NNN` → `YYMMDD-NNN` | `` `${num1.slice(4)}${num1.slice(2, 4)}-${num2}` `` | `20210710-001` → `071021-001` | L655-L659 |

拆分点：两者都用 `code.split(/[-_]/)` 取前两段（L648、L656），任一段缺失返回 `null`（L649、L657）。

推导一遍 `071021`：`slice(-2)` = `21`（年），`slice(0,-2)` = `0710`（月日），拼成 `20` + `21` + `0710` = `20210710`。反向：`slice(4)` = `0710`，`slice(2,4)` = `21`，拼成 `071021`。**两者是严格互逆的**，前提是日期段恰好 6 位或 8 位——若遇到 4 位或 5 位（num2 允许 4-8 位），转换会产生畸形字符串，但不会抛错。

转换的**唯一使用点**是搜索关键词拼接 `getKeyword`（L661-L673）：

```
words = [code]
if (type === 'num2') words.push(convertNumCode(code))    // 加宽搜索面
if (text !== code) words.push(text)                      // 原文与规范化值不同时也带上
return words.join(' ')
```

即一次搜索最多带三个关键词（空格分隔，115 的搜索接口按空格做多词匹配）。这让"网页显示 YYMMDD、网盘存 YYYYMMDD"的错位得以覆盖。

反向转换则用在搜索结果回读（L691-L699）：搜到的文件 `file.code` 是 `20210710-001`，用 `convertBackNumCode` 转成 `071021-001` 后与查询的 `code` 比对，命中则**把 `file.code` 就地改写为短格式**并双写 map（L696-L697），使缓存键与页面显示一致。

#### 5.1.7 censored：`/(?<=\W\d{3}|^\d{3}|\W|^)([a-z]{2,9})(?:[-_]|\s*|0*)?(\d{3,6})(?![a-z\d]|\.com)/i`

这是六条里最复杂的一条，逐段拆：

| 片段 | 作用 | 设计意图 |
|---|---|---|
| `(?<=\W\d{3}\|^\d{3}\|\W\|^)` | 后行断言：四种前置情形之一 | 保证字母段"从边界开始"，避免吃进更长单词的尾部 |
| `([a-z]{2,9})` | 捕获 1：字母前缀 2-9 位 | 覆盖 `ssis`、`abp`、`ipx`、`sone` 等，上限 9 位防超长单词 |
| `(?:[-_]\|\s*\|0*)?` | 可选分隔：`-`/`_`/任意空白/若干个 `0` | 兼容 `SSIS-001`、`SSIS_001`、`SSIS 001`、`SSIS001`、`SSIS00001` |
| `(\d{3,6})` | 捕获 2：数字 3-6 位 | 3 位最常见（`001`），6 位上探近年编号膨胀 |
| `(?![a-z\d]\|\.com)` | 负向前瞻：后面不能紧跟字母数字，也不能是 `.com` | 防止把 `abc123def` 截成 `abc-123`，也防止误吃域名 |

**四种后行断言的组合解析**：

| 分支 | 含义 | 典型场景 |
|---|---|---|
| `\W\d{3}` | 前面是非单词字符 + 3 位数字 | `[123]SSIS-001` 这类带序号的列表 |
| `^\d{3}` | 行首恰是 3 位数字 | `001SSIS-001` 编号前缀 |
| `\W` | 前面是任意非单词字符 | 空格、括号、`【`、`|` 等，最常见 |
| `^` | 字符串开头 | 段落首词 |

**注意 `\s*` 与 `0*` 都可匹配空串**，所以整个分隔组 `(?:...)?` 实际上恒可真（可匹配零宽），等价于分隔符完全可选。这解释了为什么 `SSIS001` 也能命中。

**误判风险最高的两类**：

1. **普通英文单词 + 数字**。`version2` 不匹配（数字只有 1 位），但 `update123` 会匹配成 `update-123`（`update` 6 位字母，`123` 3 位数字，前置为空格）。实际页面上 `Chapter123`、`Section456` 这类词都会被链接化。
2. **含 3 位以上数字的型号/型号串**。`gtx1080`（4 位数字）会命中成 `gtx-1080`。这也是为什么脚本只在特定站点运行、并且默认不自动触发（`triggerOnload: false`，L61）。

**`(?![a-z\d]|\.com)` 的存在意义**：`abc123` 后面若还有字母（`abc123def`），说明这是一个完整单词而非番号+序号；若接 `.com`，说明是域名片段。这一条显著降低了 URL 文本被误改的概率，但**不阻止 `abc123.org`、`abc123.cn` 被匹配**。

#### 5.1.8 uncensored：`/(?<![a-z\d])([nk])(\d{3,6})(?![a-z\d]|\.com)/i`

| 项 | 内容 |
|---|---|
| 捕获 1 | 单个字母 `n` 或 `k` |
| 捕获 2 | 3-6 位数字 |
| 前置断言 | 前一个字符不是字母或数字 |
| 后置断言 | 后面不是字母数字，也不是 `.com` |
| `code` 取值 | `m[1] + m[2]`，**无分隔符**，如 `n1234` |

**为什么只有 n 和 k**：这两个字母是日本无码/素人片商常用的编号前缀（`n` 系列、`k` 系列）。限定单字母 + 严格边界，是为了把误判压到最低——毕竟单个 `n` 后跟 3 位数字在自然语言里几乎不出现。

**`code` 不带分隔符**是关键差异：`censored` 走 `字母-数字`（L179），`uncensored` 走 `字母数字`（L178）。这直接影响后续比对——`localCodeList.includes(code)` 里存的必须也是 `n1234` 这种无分隔形式。

**误判场景**：`k1234` 形式的文本若出现在非影片语境（例如版本号 `k123`、编号 `n5678`），会被当作番号链接化。

#### 5.1.9 规范化函数 `getCodeByRegType`

`getCodeByRegType(match, type, fc2Prefix = false)`（L174-L180）是"匹配结果 → 查询键"的唯一转换点：

| type | 返回 | 示例 |
|---|---|---|
| 任意，`match` 为空 | `undefined` | — |
| `magnet` / `ed2k` | `match[0]` | `magnet:?xt=urn:btih:abc…` |
| `fc2`（`fc2Prefix=false`） | `match[1]` | `1234567` |
| `fc2`（`fc2Prefix=true`） | `fc2-` + `match[1]` | `fc2-1234567` |
| `uncensored` | `match[1] + match[2]` | `n1234` |
| 其余（`num2`/`censored`） | `${match[1]}-${match[2]}` | `ssis-001` |

调用方随后统一 `.toLowerCase()`（L1432、L1179），所以**存储层与缓存键全部是小写**。这解释了为什么手动输入番号时也要先过 `getParsedCode()` 再存（L1002）——保证大小写一致，否则 `SSIS-001` 与 `ssis-001` 会被当成两个番号。

### 5.2 站点适配

#### 5.2.1 适配机制与"只取第一个匹配"

`CONFIG`（L124-L159）是一个数组，每项 `{site: RegExp, cb: () => {run, clear}}`。`startSpecialMatch()`（L1501-L1515）逐个测试，**命中第一个就 `return`**：

```
for (const config of CONFIG) {
    if (!site.test(location.href)) continue
    const { run, clear } = cb()            // L1507
    clearSpecialMathcDoms = clear
    clearSpecialMatchEvent = keysEvent.on(hotKeys, run)
    if (triggerOnload) run()
    return
}
```

三个后果：

1. **同一 URL 最多只有一个适配器生效**，不存在叠加描边。
2. **未命中任何 `site` 时什么也不做**，随后由 `startCommonMatch()`（L1527-L1535）接管纯文本替换。两条路径是并行的：`startSpecialMatch` 命中后 `startCommonMatch` 仍然会执行（L1573-L1574 顺序调用），所以适配页面同样享有文本链接化。
3. **`cb()` 必须返回 `{run, clear}`**，否则 L1507 解构 `undefined` 会抛 `TypeError`，且因抛出点在 `restart()` 内、`start()` 链上无 try/catch，会导致整个脚本初始化中断（见 §9 缺陷 1）。

适配器的核心是 `findCode(boxSelector, codeSelector)`（L1164-L1200），它返回 `{run, clear}` 闭包：

| 阶段 | 行为 | 行号 |
|---|---|---|
| 前置校验 | `jellyfinEnable && (!apiKey \|\| !serverUrl)` → 弹提示 + 打开设置弹窗 + **返回 undefined** | L1166-L1170 |
| `run()` 遍历 | `querySelectorAll(boxSelector)`，已带 `data-jv-outline` 的跳过（幂等） | L1172-L1174 |
| 取番号 | `typeof codeSelector === 'function' ? codeSelector(box) : box.querySelector(codeSelector)?.textContent` | L1175 |
| 空值处理 | `if (!code) return` ——**是 `return` 不是 `continue`** | L1176 |
| 备份描边 | `data-jv-outline` / `data-jv-outline-priority` 两个属性记录原 `outline` 及优先级 | L1177-L1178 |
| 小写化 | `code = code.toLowerCase()` | L1179 |
| 排队查询 | `queue.push(…checkCodeExist({link: null, code, text: code, updateIcon: false, type: null}))` | L1180-L1181 |
| 描边判定 | `(!reverseEmphasis && !isExist) \|\| (reverseEmphasis && isExist)` → `setStyle(box, {outline}, true)` 强制 `!important` | L1182-L1184 |
| `clear()` | 读回两个 data 属性 → 移除属性 → `setStyle` 复原（含优先级） | L1188-L1197 |

`link: null` + `updateIcon: false` 的组合意味着**描边阶段只查存在性、不注入图标**——卡片上没有可挂图标的位置，图标只在文本链接上出现。

#### 5.2.2 四个生效站点的解析规则

| 站点 | site 正则 | 卡片选择器 | 番号来源 | 特殊处理 |
|---|---|---|---|---|
| javbus | `/^https:\/\/(www\.)?javbus\.com(?=\/?$\|\/page\/\d+\|\/search\|\/genre\|\/uncensored\|\/star)/i` | `a.movie-box` | `querySelector('date')` 的 `textContent` | 只允许列表类路径 |
| javlibrary | `/^https:\/\/www\.javlibrary\.com\/cn(?!(\/tl_bestreviews.php\|\/publicgroups.php\|\/publictopic.php))/i` | `.video` | `querySelector('.id')` 的 `textContent` | 必须带 `/cn`，排除三类非影片页 |
| javdb | `/^https:\/\/(www\.)?javdb\.com(?!\/v)/i` | `.movie-list .item` | `querySelector('.video-title strong')` 的 `textContent` | 排除 `/v` 详情页 |
| jinjier.art | `/^https:\/\/jinjier\.art\/sql.*/i` | `tbody tr` | **函数式**：第 3 个 `td` 按空格切首段 | 无空值保护；**cb 缺 return（致命）** |

**javbus（L125-L128）**

- `site` 用**正向前瞻** `(?=\/?$|\/page\/\d+|\/search|\/genre|\/uncensored|\/star)` 白名单化路径：首页、分页、搜索、分类、无码、演员六个入口。详情页（如 `/SSIS-001`）不在白名单内——详情页只有一个番号，没有卡片列表，描边无意义。
- 番号取自 `<date>` 元素。`<date>` 是早期 HTML 的废弃标签，javbus 用它承载发布日期区域，脚本复用这个怪癖：`box.querySelector('date')?.textContent` 拿到的是 `2024-01-01` 之类的日期字符串？并非如此——javbus 的实际结构里 `<date>` 承载的是番号文本，脚本依赖这一点。
- 卡片选择器 `a.movie-box` 是 `<a>` 元素本身，所以 `outline` 直接加在链接框上。

**javlibrary（L129-L132）**

- `site` 强制 `/cn`：只有中文页面才被适配，`/en`、`/ja` 页面完全不处理。这是一个简化——中文页的 `.id` 文本格式最稳定。
- **负向前瞻排除三类页面**：`tl_bestreviews.php`（最佳评论榜）、`publicgroups.php`（群组）、`publictopic.php`（话题）。这三类页面共用 `/cn` 前缀但内容是讨论列表，`.video` 选择器会误命中非影片条目。
- `.video` 是卡片容器，`.id` 是其内部的番号文本节点。注意 `.video` 与 `.id` 都是**泛类名**，站点若改版为 `.video-item` 会静默失效（不报错，只是不再描边）。

**javdb（L133-L136）**

- `site` 用负向前瞻排除 `/v`：javdb 的影片详情页形如 `/v/xxxxx`，页面上只有一个番号，无列表。
- 卡片 `.movie-list .item`，番号在 `.video-title strong` 里。用 `strong` 而非父级 `.video-title`，是因为父级文本含"含磁力/高清"等标签。
- `(www\.)?` 可选，兼容 `javdb.com` 与 `www.javdb.com` 两种入口。

**jinjier.art（L137-L145）**

- `site` 是 `/^https:\/\/jinjier\.art\/sql.*/i`，只适配 `/sql` 开头的路径。
- 卡片 `tbody tr`，说明这是一个把数据渲染成 HTML 表格的 SQL 查询站。
- 番号用**函数式选择器**：`box.querySelector('td:nth-of-type(3)').textContent.split(' ')[0]`——取第 3 列，再按空格切第一段。原因：该列常写作 `SSIS-001 2024-01-01` 之类"番号 + 附加信息"的复合文本。
- **无空值保护**：`td` 不存在时 `querySelector` 返回 `null`，`.textContent` 直接抛 `Cannot read properties of null`。由于这个函数在 `run()` 的循环内调用（L1175），异常会冒泡到 `keysEvent.trigger` 的 `try/catch`（L408-L413）被吞掉并 `console.error`，**结果是本次按快捷键毫无反应，且因为异常中断在第一个坏行，后续行全部不处理**。

#### 5.2.3 fc2ppvdb 适配器（不可达）

```js
site: /https:\/\/fc2ppvdb\.com/i,        // L147
cb: () => {
    findCode('.flex section .container .relative', box => {
        const span = box.querySelector('a + span')
        const code = span.textContent
        if (!code.startsWith('fc2')) { span.textContent = `fc2-${code}` }
        return code
    })
}                                         // L148-L157
```

三处问题，逐条列出：

| # | 问题 | 位置 | 后果 |
|---|---|---|---|
| 1 | `site` 匹配 `fc2ppvdb.com`，而 `@match` 是 `fc2cmadb.com` | L147 vs L12 | **此分支在现有 @match 下永远不可达** |
| 2 | `site` 正则无 `^` 锚定，任何 URL 中出现该串即命中 | L147 | 若将来 `@match` 放宽，语义会变松 |
| 3 | `cb` 缺 `return`，`findCode()` 的返回值被丢弃 | L148-L157 | `startSpecialMatch` 解构 `undefined` → **抛 TypeError** |
| 4 | 返回的是改写前的 `code`，而 DOM 里已被改成 `fc2-xxx` | L152-L155 | 返回值与显示值不一致 |

问题 3 与 4 目前被问题 1 掩盖——因为分支不可达，没人踩到。**但如果把 `@match` 改成 `fc2ppvdb.com`，脚本在该站会直接崩溃**，因为崩溃点在 `start()` → `restart()` → `startSpecialMatch()` 的同步调用链上，没有 try/catch 兜底，`startCommonMatch()` 也不会执行，等于整个脚本失效。jinjier.art 的 `cb`（L138-L145）有完全相同的缺 `return` 问题，且**该分支是可达的**（`@match` 含 `jinjier.art`）——见 §9 缺陷 1。

#### 5.2.4 十个无 CONFIG 站点的行为

| 站点 | 期望效果 | 实际路径 |
|---|---|---|
| manko.fun | 番号链接化 | `startCommonMatch` → `traverse()` → 文本替换 |
| missav.com | 番号链接化 | 同上；SPA 路由切换后需重新按快捷键 |
| sukebei.nyaa.si | 番号/磁力链接化 | 同上；`<a href="magnet:...">` 还会额外加"115离线"按钮（L1472-L1478） |
| 115.com | 取 cookie 的落地页 | 文本替换副作用：文件名里的番号会被链接化 |
| v.anxia.com | 115 在线观看页 | 文本替换 |
| avbase.net | 番号链接化 | 文本替换 |
| sehuatang.net | 论坛帖内番号 | 文本替换 |
| u3c3.com | 番号链接化 | 文本替换 |
| u9a9.com | 番号链接化 | 文本替换 |
| fc2cmadb.com | 期望 fc2 特化 | **CONFIG 不匹配 → 退化为通用文本替换**；`fc2Site` 默认值并不指向本站（L77 是 `sukebei.nyaa.si/user/offkab?q=${code}`），要跳本站须按下方技巧手动改 |

这解释了脚本的一个使用技巧：**把 `fc2Site` 设为 `https://fc2cmadb.com/articles/${code}`（用户当前配置即如此）**，就能实现"点 FC2 番号直跳 fc2cmadb 详情页"，从而绕开这个不可达的适配器。

#### 5.2.5 通用模式与适配模式的叠加关系

`restart()`（L1550-L1575）的顺序是：

```
clearAll()                // 先清理上一轮的注入（幂等）
if (oofEnable) await initOOFCodeMap()
startSpecialMatch()       // 注册 hotKeys → run（描边） 或什么都不注册
startCommonMatch()        // 始终注册 hotKeys → traverse()
```

`keysEvent.on(hotKeys, …)` 被调用两次（一次 special、一次 common），因此**按一次 `ee` 会同时触发描边与全页文本替换**。`KeysEvent.on` 对同一 `keys` 追加 listener 而非覆盖（L420-L428），这正是双注册能共存的原因。

---

---

### 5.3 Jellyfin / Emby 联动

#### 5.3.1 链路总览

```
启用 enable → 校验 apiKey + serverUrl（L1166）
    ↓
getItemByCode(code)  ← codeMap 命中则直接返回（含 null）
    ↓ 未命中
fetchItems({searchTerm: code})  固定 8 个参数 + searchTerm
    ↓
request(addQuery(url, params))  同源则注入 X-Emby-Token
    ↓
GM_xmlhttpRequest → status 200 → JSON.parse → response.Items
    ↓
items?.[0] || null  → 写 codeMap → 返回
    ↓
命中 → addIcon(link, item) 注入图标   未命中 → 无图标
```

#### 5.3.2 必填项校验

`findCode()` 在返回 `{run, clear}` **之前**做一次同步校验（L1165-L1170）：

```js
if (jellyfinEnable && (!apiKey || !serverUrl)) {
    notify('缺少必填项', '填写apiKey和serverUrl或者关闭jellyfin/emby功能')
    configModal.show()
    return                    // ← 返回 undefined
}
```

三个要点：

1. **只约束"启用"状态**。关掉 `enable` 后即使 `apiKey` 为空也不会弹窗——因为此时根本不查库。
2. **弹窗是自动的**：校验失败会直接把设置弹窗推到用户面前，不需要去油猴菜单找。
3. **返回 `undefined` 是致命设计**：调用方 L1507 直接解构 `{run, clear}`，会抛 `TypeError`。见 §9 缺陷 2。

#### 5.3.3 `fetchItems` 的固定参数

`fetchItems(params)`（L535-L557）先拼一份默认参数表，再用调用方 `params` 覆盖（`...params` 在后）：

| 参数 | 值 | 意图 |
|---|---|---|
| `startIndex` | `0` | 从头取 |
| `fields` | `'SortName'` | 只请求排序名，减小响应体 |
| `imageTypeLimit` | `1` | 只取 1 张图（其实用不到，属冗余最小化） |
| `includeItemTypes` | `'Movie'` | **只查电影**，不查剧集 |
| `recursive` | `true` | 递归全部媒体库 |
| `sortBy` | `'SortName'` | 按排序名 |
| `sortOrder` | `'Ascending'` | 升序 |
| `limit` | `2` | **只取 2 条，最终取首条** |
| `searchTerm` | 由调用方传入的番号 | 唯一的动态参数 |

`limit: 2` 而非 `1` 是个小心思：`limit=1` 时某些 Jellyfin 版本返回的 `TotalRecordCount` 与 `Items` 长度判断会走不同分支，取 2 条再 `items?.[0]` 更稳。代价是多传一条记录的字节。

URL 按 `isEmby` 分叉（L548）：

| `isEmby` | URL | 说明 |
|---|---|---|
| `true` | `${serverUrl}/emby/Items` | Emby 的 API 前缀是 `/emby` |
| `false` | `${serverUrl}/Items` | Jellyfin 无前缀 |

**这是唯一需要手动区分 Emby 与 Jellyfin 的地方**（其余差异都在播放页 URL 上，见 §5.3.5）。用户当前配置 `isEmby: true`、`serverUrl: http://192.168.1.65:8096`——注意 `:8096` 是 Jellyfin 的默认端口，Emby 默认是 `:8096` 也对（Emby 同为 8096）。所以端口不能作为判断依据，只能靠 `isEmby` 开关。

#### 5.3.4 token 注入规则

`request()`（L481-L509）在发请求前做一次同源判断：

```js
if (new URL(url).origin === settings.serverUrl) {
    headers['X-Emby-Token'] = settings.apiKey
}
```

| 请求 | `new URL(url).origin` | `settings.serverUrl` | 是否带 token |
|---|---|---|---|
| `http://192.168.1.65:8096/Items?…` | `http://192.168.1.65:8096` | `http://192.168.1.65:8096` | ✅ 带 |
| `https://webapi.115.com/files?…` | `https://webapi.115.com` | 同上 | ❌ 不带 |
| `http://192.168.1.65:8096`（`serverUrl` 带尾斜杠时） | `http://192.168.1.65:8096` | `http://192.168.1.65:8096/` | ❌ **不带（bug）** |

第三行是必须提醒的配置陷阱：**`serverUrl` 末尾不能带 `/`**。因为左边是 `URL.origin`（永远无尾斜杠），右边是原始字符串。一旦用户在设置里填 `http://192.168.1.65:8096/`，token 就永远注入不上，所有请求返回 401，而报错信息只提示"请检查 apiKey 与 serverUrl 是否设置正确"，很难定位。

`Content-Type: application/json` 是兜底默认值，可被传入的 `headers` 覆盖（L491-L494）——115 的 POST 请求正是靠这个覆盖成 `application/x-www-form-urlencoded`。

#### 5.3.5 播放页 URL 拼接

`addIcon(link, item)`（L1091-L1110）：

| `isEmby` | 图标 | URL 模板 | 行号 |
|---|---|---|---|
| `true` | `ICONS.emby`（绿色 `#05b010`） | `${serverUrl}/web/index.html#!/item?id=${item.Id}&serverId=${item.ServerId}` | L1098 |
| `false` | `getIcon('jellyfin')`（紫蓝渐变） | `${serverUrl}/web/index.html#!/details?id=${item.Id}` | L1101 |

两者都用 `#!/` 哈希路由，这是 Jellyfin/Emby 旧版 Web 客户端的路由格式。Emby 额外需要 `serverId`，因为它的 `item` 路由在多服务器场景下必须指明来源服务器。

图标节点由 `convertTextToElement(icon)` 创建（L1085-L1089：建 `div` → `setInnerHTML` → 取 `firstChild`），然后 `addClickEvent({element, copyText: url, handler: e => openTab(url, e.ctrlKey)})`（L1104-L1108）：

- 左键 → `openTab(url, e.ctrlKey)`
- 右键 → `copyText` 是字符串 → `copy({text: url})`，复制播放页地址

**幂等**：`if (link.querySelector('.jv-svg')) return`（L1093）保证一个链接只有一个媒体库图标——即使 `checkCodeExist` 被反复调用。

#### 5.3.6 图标去重：`grad3` 全局 id 冲突

Jellyfin 图标的 SVG 里有一个 `<linearGradient id="grad3">`（L284）。同一页面上如果注入 20 个 Jellyfin 图标，就会有 20 个 `id="grad3"`，浏览器只会认第一个，其余图标的渐变引用会指向同一处——视觉上通常"看起来还行"，但在某些浏览器（尤其 Safari）下会出现渐变丢失、图标全黑。

`getIcon('jellyfin')` 的处理（L294-L300）：

```js
if (name === 'jellyfin') {
    const id = getUniqueId()                    // Math.random().toString(36).slice(2)
    return ICONS.jellyfin.replaceAll('grad3', id)
}
return ICONS[name]
```

`getUniqueId()`（L290-L292）用 `Math.random().toString(36).slice(2)` 生成 11 位左右的随机串。`replaceAll` 同时替换了 `id="grad3"` 与 `fill="url(#grad3)"` 两处，保证引用一致。Emby 与 AList 图标不含内部 id，无需处理。

> 注意 `getIcon` **只对 jellyfin 生效**。如果将来给 emby 图标加了 `id`，必须同步扩展这个函数。

#### 5.3.7 查询缓存：`codeMap` 的 null 也缓存

`getItemByCode(code)`（L559-L567）：

```js
if (codeMap.has(code)) return codeMap.get(code)     // null 也算命中
const items = await fetchItems({ searchTerm: code })
const item = items?.[0] || null
codeMap.set(code, item)                             // 负结果也写缓存
return item
```

**负结果缓存**是关键性能设计：一个 javdb 列表页有 60 个卡片，其中 50 个本地没有。若不缓存 `null`，每次按 `ee`、每次 `checkCodeExist` 都要重发 50 个请求。缓存后**每个番号在一个页面生命周期内只查一次**。

代价：**缓存无失效机制**。在新片加入媒体库后，不刷新页面就永远看不到该番号的图标。`restart()` 里 `clearAll()`（L1567）只清 DOM，不清 `codeMap`——所以改设置保存后仍然复用旧缓存。要清缓存只有刷新页面（`codeMap` 是 `const` 声明，L208，无任何 `clear()` 调用点）。

115 侧则相反：`oofCodeMap` 有显式的 `clearOOFCodeMap()`（L610-L613）并在设置弹窗里暴露了"清除所有缓存"按钮。

#### 5.3.8 失败分支

| 失败点 | 表现 | 代码 |
|---|---|---|
| 状态码 ≠ 200 | `reject(response)` 传整个响应对象 | L502-L503 |
| 响应非 JSON | `JSON.parse` 抛错 → `reject(error)` | L497-L501 |
| 网络错误 | `onerror: reject` | L506 |
| 上述任一被 `fetchItems` 捕获 | `throttleNotify('请求jellyfin/emby报错', '请检查apiKey与serverUrl是否设置正确', 0)` → **常驻通知**（`timeout=0` 不自动消失，且无关闭按钮）→ `console.error` → **rethrow** | L552-L556 |

`throttleNotify` 是 500ms 节流过的 `notify`（L380），所以一个列表页 60 个卡片同时失败时，只会看到 1 条提示而不是 60 条。

**rethrow 的意义**：异常继续向上冒泡到 `queue` 的 `.catch`（L470-L474），触发 fail-fast——清空整个队列（详见 §5.4.9 与 §9 缺陷 5）。

#### 5.3.9 服务器页自禁用

`restart()` 里的这一段（L1559-L1561）：

```js
if (location.origin === serverUrl) {
    settings.enable = false
}
```

**为什么需要**：脚本的 `@match` 只包含 14 个站点，不含 Jellyfin 服务器地址。但如果有人用通配 `@match` 或 `include` 让脚本也跑在 Jellyfin 页面上，那么 Jellyfin 的 Web 界面（一个 React SPA）里全是文本节点，脚本会把界面里的番号（文件名、标题）全部链接化，**并且会去请求自己**，造成无意义的递归请求。

注意两点：这里用的是 `location.origin === serverUrl`（与 `openTab` L234 的 `new URL(serverUrl).origin === urlObj.origin` 判等方式相同），**比 `request()` L483 的方式正确**——因为 `origin` 一定无尾斜杠。同时它是**只改内存副本**（L1560 改的是 `settings` 变量，不是 `GM_setValue`），所以刷新页面后设置恢复原样。

### 5.4 115 网盘联动

#### 5.4.1 六个 API 请求逐个说明

115 链路共 6 个 HTTP 端点，全部通过 `requestWithCookie()`（L511-L514）注入 `cookie: oofSettings.cookie` 头。

**请求 1：分页拉取全部视频**

| 项 | 值 |
|---|---|
| 方法 / URL | `GET https://webapi.115.com/files` |
| 参数 | `aid=1`、`cid`、`o=user_ptime`、`asc=0`、`show_dir=0`、`type=4`、`format=json`、`limit`、`offset` |
| 循环条件 | `while (offset < count)`，首次 `count = 1` 保证至少进一次 |
| 成功处理 | `files = files.concat(response.data)`；`count = response.count`；`offset += limit`；`pageIndex++` |
| 失败分支 | **无 try/catch**，异常直接上抛给 `AsyncQueue` |
| 行号 | L615-L642 |

参数语义：

| 参数 | 语义 | 为什么这么设 |
|---|---|---|
| `aid=1` | 115 的"文件"分区 id | 固定值，所有个人文件都在 aid=1 |
| `cid` | 目录 id，默认 `0`（根） | 批量移动时传源目录 id |
| `o=user_ptime` | 按用户上传时间排序 | 新文件优先，翻页稳定 |
| `asc=0` | 倒序 | 与上一行配套 = 最新在前 |
| `show_dir=0` | **不返回目录** | 只要文件，省流量 |
| `type=4` | **只返回视频** | 115 的类型枚举，4 = 视频 |
| `limit` | 每页条数 | `parseInt(oofSettings.limit) \|\| 500` |
| `offset` | 偏移量 | 累加 `limit` |

**为什么 `limit` 默认是 500 而不是更大**：源码注释（L108-L110）明确写了"根据实际情况谨慎填写，过大可能导致服务器返回缓慢，过小请求次数过多可能触发115风控"。这是**风控规避**参数，不是性能参数。

请求完成后打一条日志：`视频总数量为${count}条, 每次获取${limit}条, 共分了${pageIndex}次请求`（L639），但 `log` 默认是 `noop`（L216），只有开 `debug` 才可见。

**请求 2：按番号搜索**

| 项 | 值 |
|---|---|
| 方法 / URL | `GET https://webapi.115.com/files/search` |
| 参数 | `search_value=<keyword>`、`format=json`、`limit=100` |
| 关键词构造 | `getKeyword({code, text, type})` |
| 成功处理 | `filterFiles(response.data)` → 逐条比对 → 命中则回写 `oofCodeMap` → 必要时 `setOOFFiles()` |
| 失败分支 | 无捕获，上抛 |
| 行号 | L675-L714 |

`limit=100` 是硬编码的（L679），不可配置。理由：115 的搜索是模糊匹配，一个番号可能返回几十条同名不同目录的文件，100 条足够覆盖，再多也无意义（脚本只取第一个精确匹配）。

**请求 3：移动文件**

| 项 | 值 |
|---|---|
| 方法 / URL | `POST https://webapi.115.com/files/move` |
| Header | `Content-Type: application/x-www-form-urlencoded` |
| Body | `pid=<目标cid>&fid[0]=<fid>&fid[1]=…`（`getQuery` 生成数组下标形式） |
| 成功处理 | `notify('移动成功', `共移动了${n}/${total}个文件`)`；本地把每个 `file.cid = dest`，写回 `oofCodeMap`，`setOOFFiles()` |
| 失败分支 | `catch` → `notify('移动失败')` + `console.error` |
| 行号 | L728-L760 |

`fid[0]=…&fid[1]=…` 这种 PHP 风格的数组参数由 `getQuery` 的数组分支生成（L520-L522）：`value.map((v, i) => `${key}[${i}]=${encodeURIComponent(v)}`)`。

**请求 4：删除文件**

| 项 | 值 |
|---|---|
| 方法 / URL | `POST https://webapi.115.com/rb/delete` |
| Header | `application/x-www-form-urlencoded` |
| Body | `fid[0]=<fid>&ignore_warn=1` |
| 前置 | `await notifyWithConfirm('确定从115中删除 <文件名> 吗?')`，取消即 `return` |
| 成功处理 | 从 `oofCodeMap` 删除 + `setOOFFiles()` + `notify('删除成功', file.n)`，`return true` |
| 失败分支 | `catch` → `notify('删除失败')` + `console.error`，`return false` |
| 行号 | L762-L784 |

`ignore_warn=1` 跳过 115 的二次确认弹窗（115 网页端会问"确定删除？"，这个参数跳过它）。**脚本自己的 `notifyWithConfirm` 是唯一确认环节**——这也是为什么删除只挂在 Alt+左键上，而不是普通左键。

**请求 5：取离线签名**

| 项 | 值 |
|---|---|
| 方法 / URL | `GET https://115.com/?ct=offline&ac=space&_=<Date.now()>` |
| 参数 | 无（`_` 是时间戳防缓存） |
| 成功处理 | 解构 `{sign, time}` 用于请求 6 的签名 |
| 失败分支 | 上抛到 `addOfflineTask` 的 `catch` |
| 行号 | L1319-L1322 |

`Date.now()` 拼进 query 是标准的 cache-buster，确保每次都拿到新 `sign`（115 的 `sign` 有时效性，且与 `time` 绑定）。

**请求 6：提交离线任务**

| 项 | 值 |
|---|---|
| 方法 / URL | `POST https://115.com/web/lixian/?ct=lixian&ac=add_task_url` |
| Header | `application/x-www-form-urlencoded` |
| Body | `url=<磁力>&uid=<userId>&sign=<sign>&time=<time>&wp_path_id=<cid 或 null>` |
| 成功处理 | `response.state` 为真 → `notify('离线任务添加成功', '按住alt并单击对应的番号链接, 即可看到在线观看按钮')` |
| 失败分支 | `response.state` 假 → `notify('离线任务添加失败', response.error_msg)`；异常 → `notify('离线失败')` |
| 收尾 | `finally { close() }` 关闭那条常驻的"正在添加离线任务"提示 |
| 行号 | L1324-L1341 |

`wp_path_id: cid || null` —— `cid` 为空串时传 `null`，`getQuery` 的 `filter(([_, value]) => value != null)`（L518）会把它整个过滤掉，于是请求里根本没有 `wp_path_id` 字段，115 默认存到"云下载"目录。**这是"cid 留空 = 云下载目录"的实现方式**，不是靠传空值。

`state` 是真值判断（`if (response.state)`），115 返回 `state: true` 时成功，`state: false` 时带 `error_msg`。

#### 5.4.2 cookie 四件套

`requiredCookieNames = ['UID', 'CID', 'SEID', 'KID']`（L1012）。四个都必须有，缺任一则整体中止。

| 名称 | 语义 |
|---|---|
| `UID` | 用户 id，形如 `12345678_A1_...`，脚本还要从里面提取纯数字（L1308） |
| `CID` | 客户端 id |
| `SEID` | 会话 id（**最容易过期的一个**） |
| `KID` | 密钥 id |

**写入流程 `setCookies(text, expiresIn)`（L1025-L1047）**：

```
parseCookieTextToMap(text)          按 /;\s*/ 切分，再按 = 切 name/value
    ↓
for (name of requiredCookieNames)   缺任一 → notify(`Cookie 缺少 ${name}`) → return
    ↓
expires = parseInt(expiresIn) || 30
    ↓
for (name of requiredCookieNames)
    GM_cookie.set({
        name, value,
        domain: '.115.com', path: '/',
        secure: false, httpOnly: true,
        expirationDate: floor(Date.now()/1000) + 86400 * expires
    })
    ↓
notify('Cookie 设置成功', `最长有效期为${expiresIn}天`)
```

四个属性各有讲究：

| 属性 | 值 | 理由 |
|---|---|---|
| `domain` | `'.115.com'` | 前导点表示包含子域，使 `webapi.115.com`、`115.com` 共享 |
| `path` | `'/'` | 全站可见 |
| `secure` | `false` | 允许 http 上下文携带（115 的 API 走 https，但设 false 更宽松） |
| `httpOnly` | `true` | 页面 JS 读不到，降低 XSS 泄露风险 |
| `expirationDate` | `now/1000 + 86400*expires` | 秒级时间戳；`expires` 默认 30 天 |

**注意通知文案用的是原始字符串 `expiresIn` 而非解析后的 `expires`**（L1046）：用户填 `abc` 时，cookie 实际按 30 天写，但提示会说"最长有效期为abc天"。属小瑕疵。

**`GM_cookie.set` 是异步的，但没有等回调**——四个 `set` 连续调用后立刻 `notify` 成功。这意味着"设置成功"提示出现时，cookie 可能还没真正写入。实际影响小（后续请求有几百毫秒间隔），但严格说是竞态。

#### 5.4.3 一键取 cookie

`getCookieAfterLogin()`（L1053-L1073）：

```
GM_cookie.list({domain: '.115.com'}, (cookies, error) => {
    if (error) → console.error + return
    if (location.hostname !== '115.com') → notify('请在115页面上获取Cookie') + return
    if (cookies?.length > 0) {
        cookieText = cookies.map(({name,value}) => `${name}=${value}`).join(';')
        oofSettings.cookie = cookieText
        GM_setValue('oofSettings', oofSettings)
        oofModal.refresh()                     ← 立刻回填到设置弹窗表单
    } else → notify('Cookie 不存在, 请先登录')
})
```

**为什么必须限定在 115 页面上**：`GM_cookie.list` 虽然能跨域读 cookie，但**只有在 115 域下读取才拿得到完整的会话 cookie**（浏览器对 `httpOnly` cookie 的读取受当前上下文约束）。更重要的是，用户在别处（如 javdb）点"获取115Cookie"时，如果不拦，会拿到空数组然后提示"Cookie 不存在"，容易被误解为"没登录"。加一道 hostname 检查把提示改成"请在115页面上获取Cookie"，是明确的操作指引。

**`oofModal.refresh()` 无参数**（L1068）→ `this.formData = this.getFormData()`（L908）→ 重新读 `getOOFSettings()` → 重建整个表单 innerHTML。因为 `oofSettings` 已就地改写，所以新表单里能看到新 cookie。

#### 5.4.4 缓存三级结构

| 层级 | 载体 | 生命周期 | 写入点 | 清除点 |
|---|---|---|---|---|
| 内存索引 | `oofCodeMap: Map<code, file>` | 页面生命周期 | `initOOFCodeMap`（L603）、搜索回写（L697、L701）、移动（L753） | `clearOOFCodeMap`（L611） |
| 持久化 | `GM_setValue('oofFiles', file[])` | 跨会话 | `setOOFFiles`（L591） | 同上写 `[]`（L612） |
| 远程 | 115 服务器 | — | — | — |

`initOOFCodeMap(forceRefresh = false)`（L594-L608）的加载策略：

```
oofFiles = GM_getValue('oofFiles', [])
force = (oofFiles.length === 0) || forceRefresh
if (force) {
    fetchedFiles = await getAllOFFFiles()        // 全量拉取
    oofFiles = filterFiles(fetchedFiles)         // 过滤 + 提取番号
}
oofFiles.forEach(file => oofCodeMap.set(file.code, file))
if (force) setOOFFiles(oofFiles)
```

**关键行为**：只要持久化缓存非空，**启动时一个请求都不发**。这是为了让"打开 javdb 首页"这个高频动作不触发 115 的全量拉取（可能几十个请求）。代价是缓存**不会自动过期**——新下载的文件、删除的文件都不会反映，必须手动点"刷新所有缓存"。

`filterFiles(files)`（L716-L726）的两个过滤器：

| 过滤条件 | 目的 |
|---|---|
| `if (!file.play_long) return` | 跳过**非视频**（115 对视频返回时长 `play_long`，音频/文档此字段为空） |
| `getParsedCode({text: file.n})` 为空则跳过 | 文件名里没有可识别的番号 → 与番号查询无关 |
| 通过 → `file.code = code` | **就地写回**，后续所有比对都靠这个字段 |

#### 5.4.5 搜索与缓存回写

`getAndUpdateFileByCode({code, text, forceCheck, type})`（L675-L714）是整个 115 链路的枢纽：

```
if (!forceCheck) return oofCodeMap.get(code)          ← 常规路径：纯内存查询，零请求
keyword = getKeyword({code, text, type})              ← 强制路径：才发搜索
response = await requestWithCookie(搜索 URL)
filteredFiles = filterFiles(response.data)
for (file of filteredFiles) {
    if (file.code === code) item = file
    else if (type === 'num2') {
        numCode = convertBackNumCode(file.code)
        if (numCode === code) { item = file; file.code = numCode; oofCodeMap.set(numCode, file) }
    }
    oofCodeMap.set(file.code, file)                   ← 逐条回写，无论是否命中
}
if (filteredFiles.length > 0) shouldUpdate = true
if (!item && oofCodeMap.has(code)) { oofCodeMap.delete(code); shouldUpdate = true }
if (shouldUpdate) setOOFFiles()
return item
```

`forceCheck` 的两个使用点：

| 场景 | `forceCheck` | 原因 |
|---|---|---|
| 页面加载后自动查存在性（`createLink` 内，L1411） | `false` | 走缓存，页面有 60 个链接时不发 60 个请求 |
| Alt+左键实时查（L1386） | `true` | 用户主动要求"现在就查"，绕过缓存 |

**`type === 'num2'` 的特殊分支**：搜到的文件名 `file.code` 可能是 `20210710-001` 形式，`convertBackNumCode` 转成 `071021-001` 后与 `code` 比。命中后把 `file.code` **改写成短格式**（L696），使同一个文件在缓存里只有短格式键，避免长/短两套键并存。

**删除逻辑**（L706-L709）：搜索执行了、但没找到精确匹配、而内存里恰好有该 code → 说明文件已经被删/改名，从缓存移除。这个"搜索即校验"的副作用，让 Alt+左键既有查询功能也有缓存自愈功能。

#### 5.4.6 已存在检测与图标状态机

`checkWatchIcon({link, code, text, type, forceCheck, update})`（L1258-L1302）是图标注入的唯一入口，流程如下：

```
oofIcon  = link.querySelector('.jv-oof-svg')
alistIcon = link.querySelector('.jv-alist-svg')

① 短路：!forceCheck && oofIcon 已存在 → return true（不发请求）

② file = await getAndUpdateFileByCode({code, text, type, forceCheck})

③ 若 !update 或 !link → 直接返回 file（描边模式走到这里）

④ file 存在：
     bindEvent(oofIcon 或新建, alistIcon 或新建)
       ├─ addClickEvent(oofIcon, handler: handleOOFIconClick(file, link), copyText: null)
       └─ alistEnable 时 addClickEvent(alistIcon, handler: alistIconClick(file), copyText: null)
     若已有 oofIcon → 先 removeWatchIconEvent?.() 再重绑
     否则 → 新建 ICONS.oof（+ 可选 ICONS.alist）并 append

⑤ file 不存在：oofIcon?.remove(); alistIcon?.remove()

⑥ return file
```

`copyText: null` 是**区分左右键的关键**（L1270、L1277）：`addClickEvent` 里 `copyText === null` 会让右键也走 `handler`（L265-L268），由 handler 内部按 `e.button` 自行分支。若传 `undefined`，右键就什么都不做。

**图标状态机**（一张链接的 115 图标可能的四种状态）：

| 状态 | 触发条件 | DOM 表现 | 转移 |
|---|---|---|---|
| 无图标 | `file` 为 null | 无 `.jv-oof-svg` | ← ⑤ 从"有图标"移除 |
| 有 115 图标 | `file` 存在、`alistEnable: false` | 1 个 `.jv-oof-svg` | ← ④ 新建 |
| 115 + AList | `file` 存在、`alistEnable: true` | 2 个图标 | ← ④ 新建 |
| 图标被删 | Alt+点击 → `deleteFile` 成功 | 0 个 | ← `handleOOFIconClick` 手动 `remove()` |

**注意"图标被删"与"无图标"在 DOM 上无法区分**，但语义不同：前者是用户刚主动删除，后者是本来就没有。

**`removeWatchIconEvent` 是模块级单变量**（L1257），不是 per-link 的。这意味着**多个链接上挂图标时，后一个绑定会覆盖前一个的解绑句柄**——`removeWatchIconEvent` 只记得最近一次绑定的那两个解绑函数。由于 `addClickEvent` 返回的解绑函数本身有 bug（在 `document` 上移除，L274-L278），这个覆盖实际上不产生额外后果，只是"重新绑定"时旧监听并未真的移除，同一元素会累积多个 mousedown 监听器。

#### 5.4.7 在线观看与删除

`handleOOFIconClick(file, link)`（L1216-L1228）：

```js
if (e.altKey) {
    const success = await deleteFile(file)
    if (success) {
        link.querySelector('.jv-alist-svg')?.remove()
        link.querySelector('.jv-oof-svg')?.remove()
    }
} else {
    openSiteByCode(oofSettings.openSite, file.pc, e)
}
```

**`${code}` 被替换成 `file.pc`（pickcode），不是番号**（L1225）。这是最容易误解的地方：`oofSettings.openSite` 默认 `https://v.anxia.com/?pickcode=${code}` 里的 `${code}` 占位符，实际填入的是 115 的 pickcode（文件唯一标识），因为在线观看页需要的是文件标识而非番号。

**删除成功后手动移除图标**，因为 `deleteFile` 内部只维护 `oofCodeMap` 与 `oofFiles`（L773-L776），不碰 DOM。这两件事必须分开——`deleteFile` 不知道自己被哪个链接的图标触发。

#### 5.4.8 批量移动

`moveFiles()`（L728-L760）：

| 步骤 | 行为 | 行号 |
|---|---|---|
| 解析配置 | `move.split(/\s*:\s*/)` 取 `[src, dest]`，缺一 → `notify('移动失败','请设置移动源和目标目录')` | L730-L734 |
| 拉源目录 | `getAllOFFFiles({cid: src})` —— **全量分页拉取**，不是增量 | L735 |
| 过滤 | `filterFiles(srcFiles)` 提取番号 | L736 |
| 空目录 | `filteredFiles.length === 0` → `notify('源目录为空')` 并 return | L738-L741 |
| 提交 | `POST /files/move`，body = `pid=dest&fid[0]=…` | L742-L748 |
| 成功 | `notify('移动成功', `共移动了${filteredFiles.length}/${srcFiles.length}个文件`)` | L750 |
| 本地同步 | 每个 `file.cid = dest`，写回 map，`setOOFFiles()` | L751-L755 |
| 失败 | `notify('移动失败')` + console | L756-L759 |

**两个文案缺陷**：`notify('源目录为空')`（L739）与 `notify('移动失败')`（L757）都只传了 `title`，`content` 为 `undefined`——`notify` 的 `texts.filter(Boolean)`（L323）会把 `undefined` 过滤掉，所以通知框只有一行标题，没有内容。功能正常，只是视觉上偏空。

**为什么不用"移动"实现"重命名/整理"**：115 的 API 里 `move` 只改父目录，不改名。脚本也没提供改名能力。

#### 5.4.9 并发控制与 fail-fast

`AsyncQueue`（L448-L477）并发 5（`new AsyncQueue()` 用默认值，L479），所有"番号存在性检查"都经过它。

| 方法 | 行为 | 行号 |
|---|---|---|
| `push(promiseCreator)` | 入队 + 立即 `next()` | L455-L458 |
| `next()` | `activeCount < concurrent && queue.length` 时 shift 执行，`.then` 里 `activeCount--` 再 `next()` | L460-L469 |
| `.catch` | `console.error` → **`activeCount = 0`** → **`queue.length = 0`** | L470-L474 |

**并发 5 的理由**：115 有风控，Jellyfin 是本地服务但列表页可能几十个卡片。5 是一个保守值——单个 115 搜索请求约 200-500ms，60 个卡片 ≈ 12 轮 ≈ 3-6 秒，可接受。

**fail-fast 的代价必须明确**：任何一个任务的 Promise 拒绝，就会清空整个队列且不重置 `activeCount`（置 0 但已完成的 4 个任务的 `.then` 仍会各减 1，导致 `activeCount` 变成负数）。后果：

1. 队列里剩余的所有番号**永久不处理**（描边不出现、图标不注入）。
2. `activeCount` 可能变负，之后 `next()` 的判断 `activeCount < concurrent` 恒真，队列恢复工作——但中间那些被丢弃的任务不会重来。

实际最可能的触发场景：列表页里某个卡片的选择器取到 `null`（jinjier.art），或者 Jellyfin 返回非 JSON（比如 `serverUrl` 填错指到了一个 HTML 页面）。

### 5.5 AList 联动

AList 链路比 115 简单得多：**没有 API 调用，只有 URL 拼接**。它依赖 AList 自己挂载的 115 网盘，脚本只负责把"115 目录 id + 文件名"翻译成 AList 的路径。

#### 5.5.1 配置的三种字符串

| 配置键 | 格式 | 示例 | 作用 |
|---|---|---|---|
| `alistUrl` | 含 `${dir}` 与 `${file}` 的模板 | `http://127.0.0.1:5244/d/115/${dir}/${file}` | 浏览页地址模板 |
| `cidPair` | `cid:目录名; cid:目录名` | `1111:目录1; 2222:目录2` | 把 115 的目录 id 映射成 AList 里的目录名 |
| `move` | `src:dest` | `1111:2222` | 与 AList 无关，属批量移动（§5.4.8） |

`getCidMap(cidPair)`（L1212-L1214）：

```js
return new Map(cidPair.split(/\s*;\s*/).map(item => item.split(/\s*:\s*/)))
```

两级切分：先按 `;`（去空白）切成条目，再按 `:`（去空白）切成 `[cid, 目录名]`。直接喂给 `new Map()`。**没有格式校验**——若用户写了 `1111`（缺目录名），`split` 只得到 `['1111']`，`new Map` 会造出 `'1111' => undefined` 的条目，之后 `cidMap.get(cid)` 返回 `undefined`，触发"没找到对应的alist目录"提示。行为可接受，但错误提示指向的是"检查设置"而非"格式错误"。

#### 5.5.2 直链拼接规则

`alistIconClick(file)`（L1230-L1255）：

```
① 缺 alistUrl 或 cidPair → notify('缺少参数', '请先设置alistUrl和cidPair') → return

② dir = getCidMap(cidPair).get(file.cid)
   取不到 → notify('没找到对应的alist目录, 请检查设置') → return

③ url = new URL(
        alistUrl
          .replaceAll('${dir}', dir)
          .replaceAll('${file}', file.n)      ← 注意：替换成文件名 file.n，不是番号
          .replace('/d', '')                  ← 注意：只去掉第一个 /d
   )

④ downloadUrl = `${url.origin}/d${url.pathname}`

⑤ e.button === 0 && e.altKey  → window.open(downloadUrl, '_self')    直接下载
   e.button === 0             → openTab(url.href, e.ctrlKey)         浏览
   e.button === 2             → copy({text: downloadUrl, desc: '下载链接已复制'})
```

**第 ③ 步的 `.replace('/d', '')` 是最容易出错的实现**，逐步拆：

设 `alistUrl = 'http://127.0.0.1:5244/d/115/${dir}/${file}'`，`dir = '目录1'`，`file.n = 'SSIS-001.mp4'`。

| 步骤 | 结果 |
|---|---|
| 替换后 | `http://127.0.0.1:5244/d/115/目录1/SSIS-001.mp4` |
| `.replace('/d', '')` | `http://127.0.0.1:5244/115/目录1/SSIS-001.mp4` |
| `new URL(...)` | `origin = 'http://127.0.0.1:5244'`，`pathname = '/115/目录1/SSIS-001.mp4'` |
| `downloadUrl` | `http://127.0.0.1:5244/d/115/目录1/SSIS-001.mp4` |

即：**先去掉 `/d` 前缀得到"文件路径"，再拼回 `/d` 得到下载直链**。浏览页是 AList 的 `/d/路径`（`d` = drive），下载直链也是 `/d/路径` 但由 AList 决定是否作为附件返回。

**三个已知脆弱点**：

| 问题 | 说明 |
|---|---|
| `replace` 只替换**第一个** `/d` | 若 `alistUrl` 形如 `http://host/d/d/115/...` 或路径里更早出现 `/d`，会去掉错误的那一个 |
| `${file}` 填的是 `file.n`（**完整文件名含扩展名**），不是番号 | 文件名里有空格/特殊字符时，`new URL` 会自动编码，但 AList 侧需能正确解码 |
| `new URL()` 对无协议地址抛错 | 用户若填 `127.0.0.1:5244/d/...`（漏 `http://`），第 ③ 步直接抛 `TypeError`，被 `addClickEvent` 的 mousedown 同步调用栈抛出，**没有任何提示**，点击图标毫无反应 |

**第 ④ 步的 `origin + '/d' + pathname` 假设 AList 的下载端点就是 `/d`**。这是 AList v3 的行为，v2 或其他分支若不同则需改这里。

#### 5.5.3 AList 图标的注入条件

AList 图标**不是独立检测的**，它依附在 115 图标旁边（L1289-L1295）：

```js
const newOOFIcon = convertTextToElement(ICONS.oof)
const newAlistIcon = alistEnable ? convertTextToElement(ICONS.alist) : null
bindEvent(newOOFIcon, newAlistIcon)
link.append(newOOFIcon)
if (newAlistIcon) link.append(newAlistIcon)
```

所以：**115 里没有这个文件 → AList 图标也不会出现**，即使 AList 里真有。这是设计上的耦合，理由是 AList 挂载的就是同一个 115 账号，两者应一致。副作用是：如果 AList 挂了别的存储（本地盘、其他网盘），脚本完全看不到。

同理，`alistEnable: true` 但 `file` 为 null 时，`else` 分支会尝试 `oofIcon?.remove(); alistIcon?.remove()`（L1298-L1299），把可能残留的两个图标都清掉。

### 5.6 交互系统

#### 5.6.1 统一交互原语 `addClickEvent`

所有可点元素（番号链接、图标、按钮）都通过 `addClickEvent({element, copyText, withCtrl = false, handler = noop})`（L247-L279）绑定。它注册三个监听：

| 事件 | 处理 | 目的 |
|---|---|---|
| `click` | `prevent`（`stopPropagation` + `preventDefault`） | 阻止 `<a>` 的默认跳转，跳转由 handler 自己做 |
| `contextmenu` | `prevent` | 屏蔽右键菜单 |
| `mousedown` | `handleMousedown` | 真正分发左/右键语义 |

`handleMousedown`（L253-L270）的分发逻辑：

```
e.button === 0（左键）
    ├─ withCtrl && !e.ctrlKey → notify('请按住ctrl键再点击', '此举是为了防止不小心点错') → return
    └─ handler(e)

e.button === 2（右键）
    ├─ typeof copyText === 'string' → copy({text: copyText})
    ├─ copyText === null            → handler(e)      ← 由 handler 自己分左右键
    └─ 其他（undefined）            → 无动作
```

`withCtrl` 目前只有两个使用点：115 离线按钮（L1355）、设置弹窗额外按钮（L844）。**番号链接、图标都不设 ctrl 门槛**。

**解绑函数的 bug**（L274-L278）：三个 `addEventListener` 都绑在 `element` 上，但返回的解绑函数对 **`document`** 调 `removeEventListener`。参数是同一个函数引用，但目标对象不同，所以**永远不会移除**。任何"重新绑定"的操作都会在同一元素上叠加新监听器，多个监听器同时响应同一次点击。目前唯一受影响的是 §5.4.6 的图标重绑——表现为图标点击可能触发多次打开标签（实际因为 `openTab` 是幂等的，用户未必察觉）。

#### 5.6.2 左/右键/修饰键行为矩阵（完整版）

| 目标 | 左键 | Shift+左键 | Alt+左键 | Ctrl+左键 | 右键 | 依据 |
|---|---|---|---|---|---|---|
| 番号链接 | 变 `linkVisitedColor` → 跳 `openSite` | 变已访问色 → 跳 `secondarySite` | 115 开：实时查；命中变 `linkExistColor`，未命中弹提示 | 后台开标签 | 复制 `code` | L1378-L1408 |
| fc2 番号 | 变已访问色 → 跳 `fc2Site \|\| openSite` | 同 Shift 行 | 同上 | 同上 | 同上 | L1396-L1397 |
| 磁力链接 | `window.open(code, '_self')` | 无分支（仍走左键逻辑） | 无分支 | 无分支 | 复制全文 | L1380-L1383 |
| ed2k 链接 | **无动作** | 无 | 无 | 无 | 复制全文 | L1380-L1383 |
| Jellyfin/Emby 图标 | `openTab(url, false)` → 前台新标签 | 同左 | 同左 | `openTab(url, true)` → **后台** | 复制播放页 URL | L1104-L1108 |
| 115 图标 | 跳 `openSite`（`${code}` ← `file.pc`） | 同左 | 弹确认 → 删除文件 → 成功则移除图标 | 后台开 | 复制观看地址 | L1216-L1228 |
| AList 图标 | `openTab(url.href, ctrlKey)` 浏览 | 同左 | `window.open(downloadUrl, '_self')` 下载 | 后台开 | 复制 downloadUrl | L1245-L1253 |
| L 本地图标 | 无 | 无 | 无 | 无 | 无 | L1075-L1083 |
| "115离线"按钮 | 提示"请按住ctrl键" | 同左 | 同左 | 提交离线任务 | 无 | L1344-L1358 |
| 设置弹窗额外按钮 | 提示"请按住ctrl键" | 同左 | 同左 | 执行 `onclick` | 无 | L835-L856 |

**三个非直觉点**：

1. **`openTab` 的 `ctrlKey` 语义与浏览器相反**。浏览器里 Ctrl+点击 = 后台新标签（这是相同的），但脚本的 `active: !ctrlKey`（L235）意味着**不按 Ctrl 时是前台新标签**，而不是当前页跳转。这与普通链接的默认行为不同（普通链接左键当前页跳转），是刻意的：脚本不希望用户丢失列表页。
2. **Alt 与 Shift 都只在"非 115 路径"下生效**。L1385 的 `if (oofEnable && e.altKey)` 优先级最高，一旦进入这个分支，Shift 就被忽略。所以"Alt+Shift+左键"等于"Alt+左键"。
3. **磁力和 ed2k 不响应任何修饰键**。它们在 `isMagnetLike` 分支里（L1380），根本不看 `e.shiftKey`/`e.altKey`。

#### 5.6.3 `openTab` 的三种开窗策略

`openTab(url, ctrlKey = false)`（L230-L239）：

```js
if (ctrlKey || !openLinkInSameTab || new URL(serverUrl).origin === urlObj.origin) {
    GM_openInTab(url, { active: !ctrlKey, insert: true, setParent: true })
} else {
    window.open(url, urlObj.origin)         // 命名窗口复用
}
```

| 条件 | 结果 | 理由 |
|---|---|---|
| `ctrlKey` 真 | `GM_openInTab`，`active: false`（后台） | Ctrl 点击 = 后台开，符合浏览器习惯 |
| `openLinkInSameTab: false`（默认） | `GM_openInTab`，`active: true`（前台） | 每次都新标签，最直观 |
| 目标与 `serverUrl` 同源 | `GM_openInTab` | Jellyfin 播放页不走窗口复用 |
| 其余（`openLinkInSameTab: true` 且异源） | `window.open(url, urlObj.origin)` | **用 origin 作窗口名**，同源 URL 复用同一个标签，加速连续点击 |

**"命名窗口复用"的原理**：`window.open(url, name)` 中 `name` 相同的窗口会被复用（在同一个窗口里导航）。用 `urlObj.origin` 作 name，意味着"同一站点的所有链接都在同一个标签里打开"——连点 5 个 javdb 链接，只会有 1 个 javdb 标签，内容依次替换。

`GM_openInTab` 的三个选项：

| 选项 | 值 | 语义 |
|---|---|---|
| `active` | `!ctrlKey` | 是否切到前台 |
| `insert` | `true` | 插在当前标签右侧（而不是末尾） |
| `setParent` | `true` | 设为当前标签的子标签，关闭父标签时子标签一并关闭 |

#### 5.6.4 快捷键序列系统 `KeysEvent`

`KeysEvent`（L382-L438）不是"组合键"，而是**按键序列**——类似格斗游戏的连招输入。默认监听 `keypress`，超时 500ms。

**数据结构**：

```
this.inputs   = [{key, time}, …]      最近按下的键序列（会被裁剪）
this.eventMap = Map<string, Function[]>   序列 → 处理函数数组
```

**`handler`（L391-L401）逐行**：

```js
const now = Date.now()
const key = e.key.toLowerCase()                        // 大小写统一
const index = this.inputs.findLastIndex(({time}) => now - time > this.interval)
if (index > -1) this.inputs.splice(0, index + 1)       // 清掉过期前缀
this.inputs.push({ key, time: now })
this.trigger()
```

用 `findLastIndex` 找**最后一个**超时项的下标，然后 `splice(0, index+1)` 把它及之前全删。这样既能清掉"很久以前按的键"，又能保留"超时项之后的连续按键"。

**`trigger`（L403-L416）**：

```js
const inputKeys = this.inputs.map(i => i.key).join('')
for (const [keys, listeners] of this.eventMap) {
    const startIndex = inputKeys.indexOf(keys)          // 子串匹配
    if (startIndex > -1) {
        try { listeners.forEach(l => l()) } catch(e) { console.error(e) }
        this.inputs.splice(startIndex, keys.length)     // 消费掉匹配的按键
    }
}
```

**`indexOf` 子串匹配**带来三个必须知道的行为：

| 行为 | 例子 | 说明 |
|---|---|---|
| 超序列也能触发 | 注册 `ee`，输入 `eee` → 第二个 `e` 命中 `ee` | 前两个 `e` 被消费，剩一个 `e` |
| 前缀包含 | 注册 `ee` 和 `eee`，输入 `eee` → **两个都触发** | 遍历顺序取决于 `Map` 插入顺序 |
| 中间无关键会阻断 | 输入 `e`、`x`、`e` → `inputKeys = 'exe'`，不含 `ee` | 不匹配 |

**`on(keys, listener)`（L418-L430）**：

| 分支 | 行为 |
|---|---|
| `keys` 为空 | 返回 `noop`（不是解绑函数，调用它不会报错但也没用） |
| 已有同 keys | 数组追加，但 `if (!listeners.includes(listener))` 去重 |
| 新 keys | `set(keys, [listener])` |
| 返回 | `() => this.off(keys, listener)` |

**`off(keys, listener)`（L432-L437）的 bug**：

```js
const index = listeners.findIndex(l => l === listener)
listeners.splice(index, 1)      // index === -1 时 splice(-1, 1) 删除最后一个！
```

`findIndex` 未命中返回 `-1`，`splice(-1, 1)` 会**删除数组最后一个元素**。这是一个沉默的错误：解绑一个不存在的函数，反而把最后一个有效函数删掉。

**单例**：`const keysEvent = new KeysEvent()`（L440），默认 `keypress` + 500ms。

**为什么用 `keypress` 而不是 `keydown`**：

| 事件 | 触发条件 | 差异 |
|---|---|---|
| `keypress` | 产生字符的按键（字母、数字、符号） | 忽略方向键、F1-F12、Shift 单独按下 |
| `keydown` | 任何按键 | 会收到大量噪音键 |

用 `keypress` 意味着**方向键、功能键不会污染序列缓冲**，代价是**输入法激活时中文输入不产生 `keypress`**（这正好是期望行为——打字时不该触发）。

**一个副作用**：在任意输入框（包括设置弹窗的 input、手动番号 textarea）里输入字母，同样会进入 `keysEvent.handler`（它监听的是 `document`，无 `target` 检查）。所以在设置里往 `hotKeys` 字段输入 `ee` 时，**可能顺手触发一次过滤**。因为 `traverse()` 会 `FILTER_SKIP` 掉 `#jv-local-code-textarea`（L1461），至少手动番号文本框是安全的；其他 input 里的文本仍可能被链接化（替换后输入框的值不受影响，只是 DOM 结构被改）。

#### 5.6.5 五组默认快捷键

| 键 | 配置项 | 注册点 | 行为 |
|---|---|---|---|
| `ee` | `hotKeys` | L1509（适配模式）/ L1529（通用模式） | 触发描边 + 全页遍历 |
| `ss` | `recoverHotKeys` | L1782 | `clearDoms()` 还原页面 |
| `aa` | `copyMagnetHotKeys` | L1783 | 复制全部磁力 |
| `qq` | `copyEd2kHotKeys` | L1784 | 复制全部 ed2k |
| `ww` | `copyCodeHotKeys` | L1785 | 复制全部番号 |

**`clearDoms()`（L1537-L1542）的清理粒度**：

```
clearSpecialMathcDoms?.()     ① 还原卡片描边（读 data 属性复原 outline + 优先级）
clearCommonMatchDoms()        ② 所有 .jv-link → replaceWith(firstChild) + parent.normalize()
clearOOFBtns()                ③ 删除全部 .jv-oof-btn 与 .jv-oof-svg
```

**不清除**：`.jv-svg`（媒体库图标）、`.jv-local-icon`（L 标记）。原因：它们不是"页面改写"，而是"附加标记"，且移除成本高（需逐个找父链接）。副作用：按 `ss` 后图标残留，但链接文字已还原为纯文本——图标挂在已经被拆掉的 `<a>` 里，随链接一起消失了吗？不会：`link.replaceWith(link.firstChild)` 只把**第一个子节点**（即文本）提出来，其余子节点（图标）随 `<a>` 一起被丢弃。所以实际效果是图标也被移除了，只是通过"丢整棵子树"的方式。

`replaceWith(link.firstChild)` 后 `parent.normalize()`（L1522）合并相邻文本节点，否则页面会积累大量碎片化文本节点，下次遍历时效率下降。

#### 5.6.6 ConfigModal 三类弹窗

`ConfigModal`（L799-L932）是一个模板类，通过构造参数区分三种用途。核心是**懒加载**：`initialized = false`（L808），首次 `show()` 才 `init()` 建 DOM（L894-L901）。

**构造参数**：

| 参数 | 语义 |
|---|---|
| `title` | 弹窗标题，默认 `'设置'` |
| `getFormData` | 取当前数据的函数（读 GM 存储） |
| `onSubmit` | 点"确定"后的回调，收到表单数据 |
| `onShow` | 每次显示时回调（用于刷新按钮文字等） |
| `extraButtons` | 额外按钮数组 |
| `defaultData` | 默认值对象，"恢复默认"用；**同时决定表单字段顺序**（`Object.keys`） |
| `buildItems` | 自定义表单构建函数，覆盖默认的"每键一个 input" |

**方法表**：

| 方法 | 行号 | 行为 |
|---|---|---|
| `init()` | L811-L833 | `formData = getFormData()` → `create()` → 取 5 个关键节点 → 绑 submit/hide/refresh/restore → `buildExtraButtons()` → `body.append` → `initialized = true` |
| `buildExtraButtons()` | L835-L856 | 建 `div.jv-btn-group`，`this.form.after(btnGroup)`；每项解构 `{withCtrl = true, onclick, ...others}` |
| `buildFormItems()` | L858-L872 | 有 `buildItems` 则委派；否则按 `Object.keys(defaultData)` 生成 `label + input[type=text]` |
| `create()` | L874-L892 | 组装 `div.jv-modal` 的 HTML 骨架 |
| `show()` | L894-L901 | 未初始化先 `init()` → `display = 'block'` → `refresh(this.formData)` → `onShow?.()` |
| `hide()` | L903-L905 | `display = 'none'`（不销毁 DOM） |
| `refresh(formData?)` | L907-L910 | 无参则重读 `getFormData()`，重建表单 innerHTML |
| `restore()` | L912-L915 | 用 `defaultData` 重建表单——**不写存储** |
| `getRealTimeFormData()` | L917-L924 | `new FormData(this.form)`，逐值 `trim()` 后 `convertFormValue` |
| `submit()` | L926-L931 | 取实时数据 → 存 `formData` → `onSubmit?.(data)` → `hide()` |

**`buildExtraButtons` 的属性透传**（L840-L851）令人意外：

```js
this.extraButtons.forEach(({ withCtrl = true, onclick, ...others }) => {
    const btn = document.createElement('button')
    if (onclick) addClickEvent({ element: btn, withCtrl, handler: onclick })
    Object.entries(others).forEach(([key, value]) => { btn[key] = value })   // 直接赋 DOM 属性
})
```

`others` 里的键被**直接赋给 DOM 元素**（不是 `setAttribute`）。所以 `{ textContent: '获取115Cookie' }` 会变成 `btn.textContent = '...'`，`{ id: 'jv-refresh-clear-btn' }` 会变成 `btn.id = '...'`。这依赖 DOM 属性名与 JS 属性名一致——`className`、`textContent`、`id` 都可以，但 `class` 不行。

**`withCtrl` 默认 `true`** 意味着所有额外按钮都必须按住 Ctrl 才能点。这是防误触设计：四个额外按钮（获取 cookie / 刷新全部缓存 / 清除全部缓存 / 批量移动）都是重操作。

**三个实例**：

| 实例 | 行号 | 标题 | 字段来源 | 额外按钮 | 提交行为 |
|---|---|---|---|---|---|
| `configModal` | L934-L943 | 设置 | `defaultSettings`（23 项） | 无 | `settings = data` → `GM_setValue('settings')` → `notify('设置成功')` → `restart()` |
| `oofModal` | L952-L988 | 115设置 | `defaultOOFSettings`（11 项） | 4 个 | `oofSettings = data` → `GM_setValue('oofSettings')` → `setCookies(cookie, expiresIn)` → `restart()` |
| `localCodeModal` | L990-L1010 | 手动输入番号 | 自定义 `buildItems`（一个大 textarea） | 无 | 切分 → 解析 → 过滤 → 写 `localCodeList` → `refresh` → `notify('设置成功', '共设置番号N个')` |

**`oofModal` 的四个额外按钮**（全部需 Ctrl）：

| 按钮 | `onclick` | 行为 |
|---|---|---|
| 获取115Cookie | `getCookieAfterLogin` | 读浏览器 cookie 回填（§5.4.3） |
| 刷新所有缓存 | `async () => { await initOOFCodeMap(true); refreshClearBtn() }` | 强制全量重拉 115 文件 |
| 清除所有缓存(N) | `() => { clearOOFCodeMap(); refreshClearBtn() }` | 清空内存与持久化缓存 |
| 批量移动文件 | `moveFiles` | 按 `move` 配置移动（§5.4.8） |

`refreshClearBtn()`（L945-L950）把第三个按钮的文字更新为 `清除所有缓存(<当前缓存条数>)`，`onShow` 时也会调一次（L962），所以每次打开 115 设置都能看到实时条数。

**`localCodeModal` 的特殊之处**：`buildItems` 返回一个大 textarea，`defaultData` 只有 `localCodeList: []`。提交时：

```js
formData.localCodeList
    .split(/[,;\s]\s*/)                                  // 逗号/分号/空白切分
    .map(code => getParsedCode({ text: code, fc2Prefix: true }))   // 解析成规范番号
    .filter(Boolean)                                     // 丢掉解析失败的
```

`fc2Prefix: true` 是关键：手动输入的 FC2 番号会被存成 `fc2-1234567` 带前缀形式。这与 `checkCodeExist` 的本地分支（L1140-L1141）对齐——那里判断 fc2 时也会补 `fc2-` 前缀再 `includes`。

`this.refresh({localCodeList})` 在 `onSubmit` 中调用（L1007）能成功，因为 `submit` 里是 `this.onSubmit?.(data)`（L929），成员调用保留了 `this` 绑定。

### 5.7 视觉反馈

#### 5.7.1 链接配色三态

| 状态 | 配置键 | 默认值 | 触发点 |
|---|---|---|---|
| 默认 | `linkColor` | `#236ED0FF` | `createLink` 创建时（L1373） |
| 已访问 | `linkVisitedColor` | `#424F5FFF` | 左键点普通番号、且未进 115 分支（L1393） |
| 已存在 | `linkExistColor` | `#2A7B5FFF` | `checkCodeExist` 返回真（L1412-L1414）、Alt 点击命中（L1388） |
| 磁力类 | `magnetColor` | `orange` | `isMagnetLike` 为真（L1373） |

四色都用 `setStyle(link, {color})` 写入**行内样式**（L1373、L1388、L1393、L1413），不是 class。这意味着：

1. 优先级高，能压过站点自己的 `a { color: ... }`（除非站点用了 `!important`）。
2. **无法被 `ss` 快捷键还原**——`clearCommonMatchDoms` 是丢弃整个 `<a>`，颜色随元素一起消失，符合预期。
3. 三个默认色都是**低饱和深色**（`#236ED0` 蓝、`#424F5F` 灰蓝、`#2A7B5F` 绿），在白底页面上不刺眼。后 4 位 `FF`/`FF`/`FF` 是 alpha，全不透明。

"已访问"状态是**临时的**：它只在当前页面生命周期内有效，刷新后恢复 `linkColor`——脚本**不记录哪些番号被点过**。这与浏览器 `:visited` 的行为不同，是有意的简化。

用户当前配置把 `magnetColor` 改成了 `blue`（CSS 命名色），其余三色保持默认。

#### 5.7.2 emphasis 高亮环（卡片描边）

只有 4 个站点适配页面有这个能力。核心是 `findCode.run()` 的最后一步（L1182-L1184）：

```js
if ((!reverseEmphasis && !isExist) || (reverseEmphasis && isExist)) {
    setStyle(box, { outline: emphasisOutlineStyle }, true)     // 第三个参数 = !important
}
```

**为什么用 `outline` 而不是 `border`**：

| 属性 | 是否影响布局 | 说明 |
|---|---|---|
| `border` | **影响**（增加盒子尺寸） | 60 个卡片同时加边框会导致重排、图片错位 |
| `outline` | 不影响 | 画在盒子外侧，不占空间 |

这是关键选择：批量给列表页加标记时，`border` 会让页面抖动，`outline` 不会。

**`!important` 的作用**：站点自己的 CSS 可能给卡片设了 `outline: none`（很多框架的 reset 会这么做），不加 `!important` 就被覆盖。

#### 5.7.3 reverseEmphasis 反转逻辑

| `reverseEmphasis` | 描边对象 | 语义 |
|---|---|---|
| `false`（默认） | `!isExist` | **高亮"我没有的"**——用来发现新片 |
| `true` | `isExist` | 高亮"我有的"——用来核对收藏 |

判定式 `(!reverseEmphasis && !isExist) || (reverseEmphasis && isExist)` 是一个 XNOR 的变体：当"反转开关"与"存在性"布尔值相等时描边。真值表：

| `reverseEmphasis` | `isExist` | 是否描边 |
|---|---|---|
| `false` | `false` | ✅ |
| `false` | `true` | ❌ |
| `true` | `false` | ❌ |
| `true` | `true` | ✅ |

用户当前配置 `reverseEmphasis: true`、`emphasisOutlineStyle: '4px solid blue'`——即"把已有的片子用 4px 蓝框标出来"，与默认行为相反。

#### 5.7.4 描边的备份与还原

`run()` 在改描边前先备份（L1177-L1178）：

```js
box.setAttribute('data-jv-outline', box.style.outline)
box.setAttribute('data-jv-outline-priority', box.style.getPropertyPriority('outline'))
```

`clear()` 反向操作（L1188-L1197）：

```js
const outline = box.getAttribute('data-jv-outline')
const priority = box.getAttribute('data-jv-outline-priority')
box.removeAttribute('data-jv-outline')
box.removeAttribute('data-jv-outline-priority')
setStyle(box, { outline }, priority)
```

**为什么不直接 `box.style.outline = ''`**：如果站点原本给卡片设了行内 `outline`（少见但可能），直接清空会永久丢失。备份 + 还原保证"按 `ss` 后页面与初始状态完全一致"。

**记录优先级的意义**：`getPropertyPriority` 返回 `'important'` 或 `''`。若原样式是 `outline: 1px solid #ccc !important`，`box.style.outline` 只能拿到值，拿不到 `!important`；必须单独用 `getPropertyPriority` 才能完整复原。

**注意 `data-jv-outline` 同时充当"已处理"标记**（L1174 的 `if (box.hasAttribute('data-jv-outline')) continue`）。这带来一个边界情况：如果卡片的 `outline` 原本就是空字符串，`setAttribute('data-jv-outline', '')` 仍会创建属性（值为空串），幂等判断正常。但如果某处误删了该属性而描边还在，重复 `run()` 会把当前描边（`2px solid red`）当成"原值"备份，之后 `clear()` 就还原不回去了。

#### 5.7.5 通知条 `notify`

`notify(title, content, timeout = 3000)`（L314-L358）返回 `{close, update, element}`。

**HTML 结构**（L318-L323）：

```
div.jv-notification
    ├─ span.jv-close-icon   ← 仅 timeout 为真值时渲染
    ├─ div.jv-title         ← title 非空时
    └─ div.jv-content       ← content 非空时
```

三个片段用 `texts.filter(Boolean).join('\n')` 拼接——**空值片段整段不渲染**，所以 `notify('源目录为空')` 只有标题行。

**`timeout` 的三档语义**：

| `timeout` | 表现 | 用例 |
|---|---|---|
| `> 0`（默认 3000） | 显示关闭按钮，`setTimeout(close, timeout)` 后自动消失 | 普通提示 |
| `0` | **不渲染关闭按钮**，也不自动消失 → 常驻 | `fetchItems` 失败提示（L553）、"正在添加离线任务"（L1315）、确认框（L362） |
| 未传 | 取默认 3000 | — |

**`timeout = 0` 时既无关闭按钮又不自动消失**，只能靠代码调 `close()`。这是刻意设计：常驻提示用于"需要用户处理的问题"，但**没有提供手动关闭途径**——`fetchItems` 的失败提示一旦出现就只能刷新页面。这是一个真实的可用性缺陷。

**`update(newTitle, newContent)`（L328-L347）**：逐字段处理，`text != null` 才动。目标元素存在则改 `textContent`，不存在则新建 `div`（类名由选择器 `selector.slice(1)` 从 `.jv-title` 推出 `jv-title`）。这个 `slice(1)` 依赖选择器恰好是"点 + 类名"形式，换个选择器就错。

**堆叠行为**：所有通知都是 `position: fixed; top: 24px; right: 24px`（L1749-L1755），**新通知不推挤旧通知**，直接叠在同一个位置。多条同时出现时只看得见最后一条（DOM 顺序在后）。没有队列、没有上限、没有去重。

`throttleNotify`（L380）是 500ms 节流的版本，用于会批量触发的场景（请求失败）。

#### 5.7.6 图标视觉规格

| 图标 | 类名 | 尺寸 | 配色 | 行号 |
|---|---|---|---|---|
| Jellyfin | `.jv-svg` | `1.2em`，`max-width: 32px` | 渐变 `#AA5CC3`(30%) → `#00A4DC`(100%) | L283-L284 |
| Emby | `.jv-svg` | 同上 | 纯色 `#05b010`（绿） | L285 |
| 115 | `.jv-oof-svg` | `1.2em` | 底盘 `#224888`（深蓝圆）+ 白色字形 | L286 |
| AList | `.jv-alist-svg` | `1.2em`（原 SVG 22×22） | `#70c6beff`（青绿） | L287 |
| 本地 L | `.jv-local-icon` | `1.4em` × `1.4em`，圆形 | 底 `#243fbf`，字 `#fff`，`font-weight: 700` | L1656-L1669 |
| 关闭 ✕ | `.jv-close-icon` | `1em`，`fill: currentColor` | 继承，`:hover` 变 `red` | L282、L1746-L1748 |

**尺寸统一用 `em` 而非 `px`**：图标嵌在文本流里，用 `em` 才能跟随宿主页面字号（有的站点用 14px，有的 16px）。`max-width: 32px`（L1652）是上限保护——宿主字号极大（如 40px）时图标不会失控。

**`.jv-local-icon` 用 `cursor: default`**（L1668）而非 `pointer`，明确表示"这个不可点"——它确实没有绑定任何行为（L1081 的 `addClickEvent({element: icon})` 只有 `element`，`copyText` 为 `undefined`，左右键都无动作）。

---

---

## 6. 完整设置项清单

### 6.1 GM 存储键（4 个）

| 键 | 默认 | 读 | 写 | 值类型 |
|---|---|---|---|---|
| `settings` | `defaultSettings` 展开覆盖 | L191 | L939 | object |
| `oofSettings` | `defaultOOFSettings` 展开覆盖 | L198 | L958、L1067 | object |
| `localCodeList` | `[]` | L203 | L1006 | `string[]`（已规范化小写） |
| `oofFiles` | `[]` | L595 | L591、L612（另 L606、L711 经 `setOOFFiles()` 间接写入） | `object[]`（115 文件 + `file.code`） |

读取全部走"展开覆盖"模式（L189-L192）：`{...defaultSettings, ...GM_getValue('settings')}`，所以**新增配置键无需迁移**——老用户缺失的键自动取默认值。反之，`GM_getValue` 里多出的废弃键也会被保留在对象里，不会被清理。

### 6.2 `defaultSettings`（L47-L94，23 键）

`Object.keys` 顺序即"设置"弹窗的字段顺序（L858-L872）。

| # | 键 | 默认值 | 类型 | 作用 |
|---|---|---|---|---|
| 1 | `enable` | `true` | bool | Jellyfin/Emby 功能总开关；关闭后 `findCode` 不校验 apiKey，`checkCodeExist` 跳过第一个条件 |
| 2 | `localCodeEnable` | `false` | bool | 本地番号（手动输入列表）查重开关 |
| 3 | `forceShowLocalBtn` | `false` | bool | 媒体库/115 图标已存在时，是否仍显示本地 `L` 标记 |
| 4 | `apiKey` | `'6cb2c580d52d43a1a95044782f7b7706'` | string | Jellyfin/Emby 控制台签发的 API Key，注入 `X-Emby-Token` 头 |
| 5 | `serverUrl` | `'http://127.0.0.1:8096'` | string | 服务器根地址；**不能带尾斜杠**（否则 token 注不进去，见 §5.3.4），且必须与 `new URL(...).origin` 严格相等 |
| 6 | `isEmby` | `true` | bool | `true` → `/emby/Items` + Emby 图标 + `#!/item?id=` 路由；`false` → `/Items` + Jellyfin 图标 + `#!/details?id=` |
| 7 | `triggerOnload` | `false` | bool | 页面加载后自动执行一次 `run()`/`traverse()`，不等快捷键 |
| 8 | `hotKeys` | `'ee'` | string | 主触发键序列（描边 + 文本遍历） |
| 9 | `recoverHotKeys` | `'ss'` | string | 还原页面（`clearDoms`） |
| 10 | `copyMagnetHotKeys` | `'aa'` | string | 复制本页收集到的全部磁力 |
| 11 | `copyEd2kHotKeys` | `'qq'` | string | 复制全部 ed2k |
| 12 | `copyCodeHotKeys` | `'ww'` | string | 复制全部番号 |
| 13 | `openSite` | `'https://www.javbus.com/${code}'` | string | 左键跳转模板，`${code}` 全量替换（`replaceAll`，L1204） |
| 14 | `secondarySite` | `'https://javdb.com/search?q=${code}'` | string | Shift+左键跳转模板 |
| 15 | `fc2Site` | `'https://sukebei.nyaa.si/user/offkab?q=${code}'` | string | `type === 'fc2'` 时的专用跳转；空则回退 `openSite`（L1397） |
| 16 | `debug` | `false` | bool | 开启后 `log = console.log.bind(console)`，并把 `oofCodeMap` 挂到 `unsafeWindow.top`（L1553-L1558） |
| 17 | `linkColor` | `'#236ED0FF'` | CSS 色 | 新建链接的默认色 |
| 18 | `linkVisitedColor` | `'#424F5FFF'` | CSS 色 | 点过之后的色（仅本页有效） |
| 19 | `linkExistColor` | `'#2A7B5FFF'` | CSS 色 | 在 Jellyfin/115/本地任一存在时的色 |
| 20 | `magnetColor` | `'orange'` | CSS 色 | 磁力与 ed2k 链接色 |
| 21 | `emphasisOutlineStyle` | `'2px solid red'` | CSS | 卡片描边的完整 `outline` 值，带 `!important` 写入 |
| 22 | `reverseEmphasis` | `false` | bool | `false` 描"不存在"的卡片；`true` 描"存在"的 |
| 23 | `openLinkInSameTab` | `false` | bool | `true` 时异源链接用 `window.open(url, origin)` 复用同名标签 |

**三处需要注意的类型宽松**：

- 所有 bool 从表单读回来都是**字符串**（`'true'`/`'false'`），由 `convertFormValue`（L786-L797）转换；该函数只认 `'true'`/`'false'`/`'undefined'`/`'null'` 四个字面量，其他一律原样返回字符串。
- `apiKey` / `serverUrl` 的默认值是**可用的真实示例**（指向 `127.0.0.1:8096`），不是空串——这使得 `jellyfinEnable && (!apiKey || !serverUrl)` 的校验（L1166）在用户什么都没填时**不会触发**，而是发请求到本机并失败。这是一个容易误判的设计：校验拦的是"清空"，不是"没配"。
- `emphasisOutlineStyle` 接受任意 CSS `outline` 简写，脚本不校验。

### 6.3 `defaultOOFSettings`（L97-L122，11 键）

| # | 键 | 默认值 | 类型 | 作用 |
|---|---|---|---|---|
| 1 | `enable` | `false` | bool | 115 功能总开关；开启后 `restart` 会 `initOOFCodeMap()`，`traverse` 才会跑 `traverseLinks` |
| 2 | `cookie` | `''` | string | 115 的 `UID=…; CID=…; SEID=…; KID=…` 串，作为 `cookie` 头发给所有 `webapi.115.com` 请求 |
| 3 | `expiresIn` | `'30'` | string→int | `GM_cookie.set` 的有效期天数，`parseInt \|\| 30` |
| 4 | `forceShowOOFBtn` | `false` | bool | 已有 Jellyfin 图标时是否仍显示 115 图标（`orCondition`，L1129） |
| 5 | `openSite` | `'https://v.anxia.com/?pickcode=${code}'` | string | 115 在线观看地址模板，**`${code}` 填 pickcode 而非番号** |
| 6 | `limit` | `'500'` | string→int | 全量拉取每页条数；过大会拖慢响应，过小易触发风控 |
| 7 | `cid` | `''` | string | 离线任务保存目录 id；留空则 115 存到"云下载" |
| 8 | `alistEnable` | `false` | bool | 是否在 115 图标旁再挂一个 AList 图标 |
| 9 | `alistUrl` | `''` | string | 浏览页模板，必须含 `${dir}` 与 `${file}` |
| 10 | `cidPair` | `''` | string | `cid:目录名; cid:目录名` 映射表，用于填充 `${dir}` |
| 11 | `move` | `''` | string | `源cid:目标cid`，批量移动用 |

### 6.4 用户当前实际配置（`Jellyfin番号过滤.storage.json`）

| 键 | 实际值 | 与默认值的差异说明 |
|---|---|---|
| `serverUrl` | `http://192.168.1.65:8096` | 指向局域网 NAS，**无尾斜杠**，token 注入正常 |
| `apiKey` | `4b0b3a4ddf0b4587809fff4d8406d768` | 32 位 hex，Jellyfin 标准格式 |
| `isEmby` | `true` | 但端口 8096 是 Jellyfin 默认端口——**若实际是 Jellyfin，需改 `false`**，否则 `/emby/Items` 返回 404 |
| `localCodeEnable` | `true` | 显式开启本地番号（默认关） |
| `forceShowLocalBtn` | `true` | 有媒体库图标时仍显示 `L` |
| `openSite` | `https://javdb.com/search?q=${code}` | 左键改为搜 javdb（默认是 javbus 详情页） |
| `secondarySite` | `https://www.javbus.com/${code}` | 与默认值互换，Shift 走 javbus |
| `fc2Site` | `https://fc2cmadb.com/articles/${code}` | 改为 fc2cmadb 详情页（默认是 sukebei 搜索），绕开 §5.2.3 的不可达适配器 |
| `magnetColor` | `blue` | CSS 命名色（默认 `orange`） |
| `emphasisOutlineStyle` | `4px solid blue` | 4px 蓝框（默认 `2px solid red`） |
| `reverseEmphasis` | `true` | 反转：**高亮"我已有"的卡片** |
| `oofSettings` | 未写入 | 115 功能未启用，全取默认值 |
| `localCodeList` | 未写入 | 空数组 |
| `oofFiles` | 未写入 | 空数组 |
| `versions` | 记录 `2.3.0` | 与 `@version 2.2.16` **不一致**，说明本地曾部署过更高的开发版本 |

`use_connects` 记录了 27 条内网白名单（含 `192.168.1.65`），是 Tampermonkey 为该脚本缓存过的 `@connect` 授权记录；源码本身无 `@connect` 声明，实际跨域能力依赖 Tampermonkey 的默认放行策略与用户手动授权。

---

## 7. 数据流（文字版）

### 7.1 页面加载 → 初始化

| 步 | 触发点 | 行为 | 代码 |
|---|---|---|---|
| 1 | 文档就绪，脚本注入 | IIFE 立即执行（无 `DOMContentLoaded` 等待）。`document.body` 必须已存在，否则 `createNodeIterator` 抛错 | L38、L1459 |
| 2 | 单例检查 | `unsafeWindow.top.jellyfinFilterScript` 为真则打印并 `return`；否则置 `true` | L40-L44 |
| 3 | 读配置 | `settings` / `oofSettings` / `localCodeList` 从 GM 存储读入，五个 `Map`/`Set` 就地初始化 | L206-L213 |
| 4 | `start()` | `addStyle()` 注入全部 CSS → 注册 3 个油猴菜单 → 绑定 4 个快捷键（`ss`/`aa`/`qq`/`ww`）→ `removeAD()` → `restart()` | L1776-L1788 |
| 5 | `restart()` | 按 `debug` 决定 `log` 实现；`location.origin === serverUrl` 时禁 `enable`；`clearAll()` 清上一轮残留 | L1550-L1575 |
| 6 | 115 预取 | `oofEnable` 为真才 `await initOOFCodeMap()`——缓存空则全量拉取（可能数十个请求），非空则零请求 | L1569-L1571 |
| 7 | 注册监听 | `startSpecialMatch()`（描边）→ `startCommonMatch()`（文本遍历），两者共用同一个 `hotKeys` | L1573-L1574 |

**关键事实**：初始化阶段**不做任何 DOM 扫描**（除非 `triggerOnload`）。页面加载完成时脚本处于"待命"状态，这是零侵入设计的前提。

### 7.2 触发 → 遍历 → 建链接

| 步 | 行为 | 代码 |
|---|---|---|
| 1 | 用户连按 `e` `e`（间隔 < 500ms） | `keypress` 事件 → `keysEvent.handler` |
| 2 | 清过期前缀 → push 当前键 → `trigger()` | L391-L401 |
| 3 | `inputKeys = 'ee'`，`eventMap` 里 `'ee'` 命中 → 依次调用 listener（**两个**：`run` 与 `traverse`） | L403-L416 |
| 4 | `run()`（仅适配站点存在）：`querySelectorAll(boxSelector)` 逐卡片取番号、备份 `outline`、`queue.push` 查存在性、按 `reverseEmphasis` 决定是否描边 | L1172-L1186 |
| 5 | `traverse()`：先 `traverseTextNodes(handleTextNode)`，再按需 `traverseLinks(handleLink)` | L1492-L1497 |
| 6 | 文本遍历用 `NodeIterator(SHOW_TEXT)` 过滤掉 `.jv-link` 的内部文本与 `#jv-local-code-textarea` | L1459-L1465 |
| 7 | 单个文本节点：六条正则依次试，**首个命中即 `replaceWith(fragment)` 并 return** | L1448-L1454 |
| 8 | 一条正则在一段文本里可命中多次：循环 `exec` 切成"前文-链接-前文-链接-尾文" | L1426-L1437 |
| 9 | 每个匹配 → `getCodeByRegType` 规范化 → `.toLowerCase()` → `createLink(match[0], code, type)` | L1431-L1433 |

### 7.3 建链接时的副作用（异步启动）

`createLink`（L1365-L1418）在**同步**完成建元素、设色、绑事件之后，做三件有状态的事：

| 动作 | 条件 | 效果 |
|---|---|---|
| `setCopySetByType(type, code)` | 总是 | 把 code 加入 `magnetSet` / `ed2kSet` / `codeSet`，供 `aa`/`qq`/`ww` 批量复制 |
| `addOfflineBtn(link, code)` | `oofEnable && isMagnetLike` | 在链接后追加"115离线"按钮（Ctrl+左键提交） |
| `queue.push(checkCodeExist(…))` | `!isMagnetLike` | 异步三路查重（Jellyfin / 115 / 本地），命中则改 `linkExistColor` 并注入图标 |

**由此产生的时序**：按下 `ee` 的瞬间页面上出现的是**默认色**链接，几十毫秒到几秒后（取决于队列与网络）部分链接变色并长出图标。这就是"链接先变蓝、随后一部分变绿"的现象来源。

### 7.4 用户点击 → 请求 → 视觉更新

| 用户动作 | 同步路径 | 异步路径 | 终态视觉 |
|---|---|---|---|
| 左键番号 | `setStyle(linkVisitedColor)` → `openSiteByCode(openSite)` → `openTab` | — | 链接变灰蓝 + 新标签打开 |
| Shift+左键 | 同上色 → `secondarySite` | — | 同上 |
| Alt+左键（115 开） | — | `checkWatchIcon(forceCheck: true, update: true)` → 命中改 `linkExistColor` 并注入图标；否则 `notify('…在你的115中不存在')` | 绿 + 图标，或无变化 + 提示条 |
| 右键 | `copy({text: code})` | — | 无变化 |
| 点 115 图标左键 | — | `openSiteByCode(oofSettings.openSite, file.pc, e)` | 新标签打开在线观看页 |
| 点 115 图标 Alt+左键 | `notifyWithConfirm` | 确认 → `deleteFile` → 成功则移除图标 | 图标消失 + "删除成功" |
| 点 Jellyfin 图标 | — | `openTab(播放页 URL)` | 新标签打开媒体库详情 |
| 点 AList 图标 Alt+左键 | — | `window.open(downloadUrl, '_self')` | **当前页**转为下载 |
| Ctrl+点"115离线"按钮 | — | `addOfflineTask(magnet)` → 取 sign → `add_task_url` | 常驻提示 → 成功/失败提示 |
| 按 `ss` | `clearDoms()` | — | 链接还原为纯文本（图标随 `<a>` 一起丢弃），描边复原 |

---

## 8. 代码结构地图

| 行区间 | 分区 | 内容 |
|---|---|---|
| L1-L36 | UserScript 头 | meta 区，14 条 `@match`、11 条 `@grant`、无 `@require`/`@connect` |
| L38-L44 | IIFE 与单例锁 | `'use strict'`、`unsafeWindow.top.jellyfinFilterScript` |
| L46-L122 | 默认配置 | `defaultSettings`（23 键）、`defaultOOFSettings`（11 键） |
| L124-L159 | 站点适配表 `CONFIG` | 5 条 `{site, cb}` |
| L161-L168 | 正则常量 `REG` | 6 条正则 |
| L170-L180 | 番号规范化 | `isTypeMagnetLike`、`getCodeByRegType` |
| L182-L186 | 派生正则列表 | `textRegList`（带 `g`）、`fileRegList`（无 `g`） |
| L188-L204 | 配置读取 | `getSettings`、`getOOFSettings`、`getLocalCodeList` |
| L206-L213 | 运行期状态 | `settings`、`oofSettings`、`codeMap`、`oofCodeMap`、`localCodeList`、三个 `Set` |
| L215-L300 | 基础工具 | `noop`、TrustedTypes policy、`setInnerHTML`、`openTab`、`copy`、`addClickEvent`、`ICONS`、`getUniqueId`、`getIcon` |
| L302-L380 | 通知与节流 | `throttle`、`notify`、`notifyWithConfirm`、`throttleNotify` |
| L382-L440 | 快捷键系统 | `class KeysEvent` + 单例 `keysEvent` |
| L442-L446 | 样式工具 | `setStyle(el, styles, priority)` |
| L448-L479 | 并发队列 | `class AsyncQueue`（并发 5）+ 单例 `queue` |
| L481-L533 | 网络层 | `request`、`requestWithCookie`、`getQuery`、`addQuery` |
| L535-L587 | Jellyfin/Emby 链路 | `fetchItems`、`getItemByCode`、`requireCookie`、`getParsedCode` |
| L589-L673 | 115 数据层 | `setOOFFiles`、`initOOFCodeMap`、`clearOOFCodeMap`、`getAllOFFFiles`、`convertNumCode`、`convertBackNumCode`、`getKeyword` |
| L675-L797 | 115 操作层 | `getAndUpdateFileByCode`、`filterFiles`、`moveFiles`、`deleteFile`、`convertFormValue` |
| L799-L1010 | UI 层 | `class ConfigModal` + `configModal` / `oofModal` / `localCodeModal` |
| L1012-L1073 | Cookie 管理 | `requiredCookieNames`、`parseCookieTextToMap`、`setCookies`、`parseCookieArrayToText`、`getCookieAfterLogin` |
| L1075-L1110 | 图标注入 | `addLocalIcon`、`convertTextToElement`、`addIcon` |
| L1112-L1210 | 查重与适配器 | `checkCodeExist`、`findCode`、`openSiteByCode` |
| L1212-L1363 | 115 交互 | `getCidMap`、`handleOOFIconClick`、`alistIconClick`、`checkWatchIcon`、`getUserId`、`addOfflineTask`、`addOfflineBtn`、`clearOOFBtns` |
| L1365-L1497 | DOM 改写核心 | `createLink`、`replaceCodeWithLink`、`handleTextNode`、`traverseTextNodes`、`handleLink`、`traverseLinks`、`traverse` |
| L1499-L1548 | 生命周期 | `startSpecialMatch`、`clearCommonMatchDoms`、`startCommonMatch`、`clearDoms`、`clearAll` |
| L1550-L1609 | 重启与批量复制 | `restart`、`removeAD`、`setCopySetByType`、`copyByType` |
| L1611-L1774 | 样式表 | `addStyle()`：`baseColor`/`baseContainerStyle`/`baseBtnStyle`/`focusBtnStyle` 四个模板 + 全部 `.jv-*` 规则 |
| L1776-L1791 | 入口 | `start()` 定义、`start()` 调用、IIFE 闭合 |

**代码组织特征**：全文是**平铺的函数 + 少量类**，没有模块划分、没有导出。函数之间靠闭包内的可变状态（`settings`、`oofSettings`、`codeMap`、`oofCodeMap`、三个 `Set`、`removeWatchIconEvent` 等）通信。这意味着**任何函数都可以读写全局状态**，也意味着并发路径（`queue` 内的异步任务）之间存在隐式耦合——`checkCodeExist` 会改 `code` 形参、`getAndUpdateFileByCode` 会改 `file.code`、`restart` 会改 `settings.enable`。

---

## 9. 已知限制与缺陷

### 9.1 会导致功能失效的缺陷

| # | 缺陷 | 位置 | 后果 |
|---|---|---|---|
| 1 | `jinjier.art` 与 `fc2ppvdb` 的 `cb` 缺 `return`，`findCode()` 返回值被丢弃 | L137-L145、L146-L158 | `startSpecialMatch` 解构 `undefined` 抛 `TypeError` → **初始化中断**，`startCommonMatch` 不执行，全站无任何效果。jinjier.art 分支可达，故该站实际不可用 |
| 2 | `findCode` 前置校验失败返回 `undefined` | L1166-L1170 | 同上，`apiKey`/`serverUrl` 被清空时整个脚本崩溃而非仅跳过描边 |
| 3 | `findCode.run()` 用 `return` 而非 `continue` | L1176 | 列表页任一卡片取不到番号，**该轮描边整体中止**，后续卡片全不处理 |
| 4 | `cb` 的 `site` 与 `@match` 不一致 | L147 vs L12 | `fc2ppvdb.com` 适配器不可达；fc2cmadb 站点退化为通用文本替换 |
| 5 | `AsyncQueue` 任一任务 reject 即清空整队 | L470-L474 | 一个卡片异常 → 其余所有查重任务静默丢弃；且 `activeCount` 可能变负 |
| 6 | `addClickEvent` 解绑函数对 `document` 调 `removeEventListener` | L274-L278 | 监听器永不真正移除；重新绑定会叠加多个监听器 |
| 7 | `checkCodeExist` 改写解构出的 `code` 局部变量（补 `fc2-` 前缀） | L1141 | 该变量是对象解构产生的局部绑定，不会回写到调用方；但同一函数内的后续 `localCodeList.includes(code)` 用的是带前缀版本，靠"本地列表统一存带前缀"勉强对齐 |

### 9.2 识别精度限制

| # | 限制 | 说明 |
|---|---|---|
| 8 | 一个文本节点只处理一类 | 同一节点内的番号与磁力共存时，只有先匹配到的磁力被链接化（L1448-L1454） |
| 9 | `censored` 误判普通英文词 | `Chapter123`、`update456`、`gtx1080` 都会被链接化 |
| 10 | `num2` 的 4-8 位日期段 | 4 位也能命中，`1234-001` 之类短编号会被当作番号 |
| 11 | `fc2` 的 `(?:fc2?)` 实际匹配 `fc` 或 `fc2` | `fc123456` 也会被识别为 FC2 |
| 12 | 磁力只认 40 位 hex | 32 位 base32 的 `btih` 完全不识别 |
| 13 | ed2k 贪婪匹配 | 一行两条 ed2k 会被合并成一条；跨行 ed2k 匹配失败 |
| 14 | `(?![a-z\d]\|\.com)` 只挡 `.com` | `.org`、`.cn` 等域名片段仍可能被误改 |

### 9.3 配置与状态管理问题

| # | 问题 | 说明 |
|---|---|---|
| 15 | `serverUrl` 带尾斜杠则 token 失效 | `new URL(url).origin === settings.serverUrl` 拿 origin 与原始串比（L483），多一个 `/` 就永不相等 |
| 16 | `codeMap` 无失效机制 | Jellyfin 查询的负结果永久缓存（L565），新入库影片必须刷新页面才可见 |
| 17 | `restart` 的服务器自禁用只改内存 | L1560 未写 `GM_setValue`；同页重开设置会恢复 `enable: true` |
| 18 | `restart` 不清 `codeMap` | 保存设置后仍复用旧缓存 |
| 19 | `notify(timeout = 0)` 无关闭按钮 | 请求失败的常驻提示（L553）只能刷新页面消除 |
| 20 | `parseCookieTextToMap` 用无 limit 的 `split('=')` | cookie 值本身含 `=` 时被截断 |
| 21 | `GM_cookie.set` 未等回调 | 四个 cookie 写入是异步的，`notify` 成功提示可能早于真正写入 |

### 9.4 交互与视觉限制

| # | 限制 | 说明 |
|---|---|---|
| 22 | `KeysEvent` 监听整个 `document`，无 target 检查 | 在设置弹窗的输入框里输入 `ee` 也会触发遍历 |
| 23 | `notify` 无队列、无去重、无上限 | 全部固定在同一位置 `top:24px right:24px`，多条重叠只看得见最后一条 |
| 24 | AList 图标依附 115 图标 | 115 没有该文件时 AList 图标也不显示，即使 AList 挂载了其他存储 |
| 25 | `alistUrl` 的 `.replace('/d', '')` 只替换第一处 | 地址中更早出现 `/d` 时切错位置；漏写协议头会抛 `TypeError` 且无提示 |
| 26 | "已访问"色不持久 | 刷新即恢复 `linkColor`，脚本不记录点击历史 |
| 27 | 描边依赖 `data-jv-outline` 兼作幂等标记 | 属性被外力删除后重复 `run()` 会把当前描边误当原值备份，`clear()` 无法复原 |

### 9.5 资源与兼容性

| # | 限制 | 说明 |
|---|---|---|
| 28 | 115 cookie 会过期 | `SEID` 最先失效；失效后所有 115 请求返回未登录，图标全部消失，需重新"获取115Cookie" |
| 29 | 全量拉取受风控约束 | `limit` 过大拖慢、过小易触发风控，默认 500 是折中值 |
| 30 | `GM_cookie` 依赖 Tampermonkey | 其他管理器（Violentmonkey 等）不支持该 API，cookie 相关功能不可用 |
| 31 | 无 `@connect` 声明 | 27 条内网白名单在 `use_connects` 里，属管理器侧缓存，换设备需重新授权 |
| 32 | 适配器选择器全为泛类名 | javlibrary 的 `.video`/`.id`、javdb 的 `.movie-list .item` 站点改版即静默失效（不报错，只是不再描边） |
| 33 | `GM_unregisterMenuCommand`、`GM_info` 申请未用 | 无功能影响，仅权限冗余 |
| 34 | 版本号不一致 | 存储里的 `versions` 记录 `2.3.0`，脚本头为 `2.2.16`，说明本地存在未发布的开发版本 |

---

## 10. 附录

### 10.1 正则清单

| 键 | 正则（原文） | 标志 | 捕获组语义 | 行 |
|---|---|---|---|---|
| `magnet` | `/magnet:\?xt=urn:btih:[\da-f]{40}/i` | `i` | 无捕获，取 `match[0]` | L162 |
| `ed2k` | `/ed2k:\/\/(?:\|.+)+\|\//i` | `i` | 无捕获，取 `match[0]` | L163 |
| `fc2` | `/(?:fc2?)\s*[-_]?\s*(?:ppv)?\s*[-_]?\s*(\d{6,8})/i` | `i` | `[1]` = 6-8 位数字 | L164 |
| `num2` | `/(?<![a-z\d])(\d{4,8})[-_](\d{3,4})/i` | `i` | `[1]` = 日期段，`[2]` = 序号段 | L165 |
| `censored` | `/(?<=\W\d{3}\|^\d{3}\|\W\|^)([a-z]{2,9})(?:[-_]\|\s*\|0*)?(\d{3,6})(?![a-z\d]\|\.com)/i` | `i` | `[1]` = 字母前缀，`[2]` = 数字 | L166 |
| `uncensored` | `/(?<![a-z\d])([nk])(\d{3,6})(?![a-z\d]\|\.com)/i` | `i` | `[1]` = `n`/`k`，`[2]` = 数字 | L167 |

派生：

| 名称 | 构造 | 用途 | 行 |
|---|---|---|---|
| `textRegList` | `Object.entries(REG).map(([type, reg]) => new RegExp(reg, 'gi'))` | 文本节点替换，**带 `g`**，顺序即优先级 | L182 |
| `fileRegList` | `Object.entries(REG).filter(非磁力类).map(([type, reg]) => ({type, reg}))` | 115 文件名解析，**原始正则无 `g`**，顺序即解析优先级：fc2 → num2 → censored → uncensored | L184-L186 |

### 10.2 CSS 类名清单（`addStyle`，L1611-L1774）

| 选择器 | 关键属性 | 行 |
|---|---|---|
| `.jv-link` | `display:inline-flex; align-items:center; flex-wrap:nowrap; cursor:pointer` | L1643-L1648 |
| `.jv-svg`, `.jv-oof-svg`, `.jv-alist-svg` | `margin:0 2px; width:1.2em; max-width:32px; vertical-align:middle; cursor:pointer` | L1649-L1655 |
| `.jv-local-icon` | 圆形（`border-radius:50%`）、`1.4em²`、底 `#243fbf`、字 `#fff`、`font-weight:700`、`cursor:default` | L1656-L1669 |
| `.jv-oof-btn` | 蓝底 `#1677ff`、白字、`height:1.7em`、`font-size:12px`、`border:none` | L1670-L1680 |
| `.jv-modal` | 固定居中、`z-index:1100`、`overflow:auto`、默认 `display:none` | L1681-L1690 |
| `.jv-section` | `width:1100px; margin:20px 0` | L1691-L1694 |
| `.jv-section .jv-title` | `font-size:22px; font-weight:bold; text-align:center` | L1695-L1700 |
| `.jv-form` | `display:flex; flex-wrap:wrap; justify-content:space-between` | L1701-L1706 |
| `.jv-form-item` | `width:500px; margin:12px 0; flex 两端对齐` | L1707-L1713 |
| `.jv-form input`, `.jv-form textarea` | `width:300px; height:2.2em; box-sizing:border-box; padding:0 11px` | L1714-L1723 |
| `.jv-form input:focus`, `textarea:focus` | `border:1px solid #1677ff` + 蓝色投影 | L1724-L1726 |
| `.jv-btn-group` | `margin-top:20px; text-align:center` | L1727-L1730 |
| `.jv-btn-group button` | `baseBtnStyle` + `margin-right:5px` | L1731-L1734 |
| `.jv-btn-group button:hover` | `focusBtnStyle` + `color:#1677ff` | L1735-L1738 |
| `.jv-close-icon` | 绝对定位右上、`padding:10px`；`:hover{color:red}` | L1739-L1748 |
| `.jv-notification` | `position:fixed; z-index:100001; top:24px; right:24px` | L1749-L1755 |
| `.jv-notification .jv-title` | `font-size:16px; margin-bottom:8px; padding-right:24px` | L1757-L1761 |
| `.jv-notification .jv-content` | `max-height:500px; overflow:auto; white-space:pre` | L1763-L1767 |

**四个样式模板函数**（供嵌套复用）：

| 模板 | 内容 |
|---|---|
| `baseColor()` | `color:rgba(0,0,0,0.88); background:#fff; border:1px solid #d9d9d9` |
| `baseContainerStyle()` | `baseColor` + `font-size:14px; line-height:1.5; padding:20px 24px; border-radius:8px; box-shadow` 双向投影 |
| `baseBtnStyle()` | `baseColor` + `height:2.2em; padding:0 15px; border-radius:4px; font-size:13px; cursor:pointer` |
| `focusBtnStyle()` | `border:1px solid #1677ff` + `box-shadow:0 2px 0 rgba(5,145,255,0.1)` |

**注入前处理**：`css.split('\n').filter(line => !line.trim().startsWith('//'))` 逐行剔除注释后 `GM_addStyle`（L1769-L1773）。这意味着 CSS 里**不能用 `//` 开头的合法规则**（正常 CSS 也没有），但模板字符串拼接处若产生以 `//` 开头的续行会被误删。

**未在 CSS 中定义、仅靠 `.jv-btn-group button` 兜样式的类**：`.jv-submit`、`.jv-reset`、`.jv-restore`。**代码使用但非类名的属性**：`data-jv-code`、`data-jv-outline`、`data-jv-outline-priority`。

### 10.3 SVG 图标说明

| 键 | 类名 / 尺寸 | 配色 | 用途 | 行 |
|---|---|---|---|---|
| `close` | 无类名，`1em`，`fill:currentColor` | 继承，`:hover` 红 | 通知条关闭按钮 | L282 |
| `jellyfin` | `.jv-svg`，`viewBox="0 0 24 24"` | 线性渐变 `#AA5CC3`(30%) → `#00A4DC`(100%)，`id="grad3"` | Jellyfin 播放页入口 | L283-L284 |
| `emby` | `.jv-svg`，`viewBox="0 0 1024 1024"` | 纯色 `#05b010` | Emby 播放页入口 | L285 |
| `oof` | `.jv-oof-svg`，32×32 | 圆形底盘 `#224888` + 白色字形 | 115 图标 | L286 |
| `alist` | `.jv-alist-svg`，22×22，`viewBox="0 0 1252 1252"` | `#70c6beff` | AList 图标 | L287 |

**`grad3` 冲突与修复**：SVG 内部 `id` 是全局的，同页多个 Jellyfin 图标会共享第一个渐变定义。`getIcon('jellyfin')` 用 `getUniqueId()`（`Math.random().toString(36).slice(2)`，L290-L292）生成随机 id，再 `replaceAll('grad3', id)`（L294-L300）同时改 `id=` 与 `url(#…)` 引用。Emby/AList 图标无内部 id，不受影响。

**图标统一规格**：`width:1.2em; max-width:32px; vertical-align:middle`（L1649-L1655）。用 `em` 使图标跟随宿主字号，`max-width` 防止宿主字号极大时失控。

### 10.4 魔法数字与常量

| 值 | 语义 | 行 |
|---|---|---|
| `500` | `throttle` 默认阈值 / `KeysEvent` 默认 `interval` / 115 全量拉取默认页大小 | L302、L383、L110 |
| `3000` | `notify` 默认超时（ms） | L314 |
| `5` | `AsyncQueue` 默认并发数 | L449 |
| `2` | `fetchItems` 的 `limit`（只取首条） | L544 |
| `100` | 115 搜索 `limit` | L679 |
| `30` | 115 cookie 默认有效期（天） | L1033 |
| `86400` | 一天的秒数，用于 `expirationDate`（源码写作 `60 * 60 * 24 * expires`） | L1043 |
| `40` | `btih` infohash 长度 | L162 |
| `6-8` / `4-8`+`3-4` / `2-9`+`3-6` / `3-6` | 各正则数字边界 | L164-L167 |
| `aid: 1`、`type: 4`、`asc: 0`、`o: 'user_ptime'`、`show_dir: 0` | 115 文件列表固定参数 | L619-L624 |
| `1100px` / `500px` / `300px` | 弹窗宽 / 表单项宽 / 输入框宽 | L1692 / L1712 / L1718 |
| `z-index: 1100` / `100001` | 弹窗 / 通知 | L1687 / L1752 |
| `24px` | 通知距顶、距右 | L1753-L1754 |
| `max-height: 500px` | 通知内容滚动高度 | L1764 |
| `1.2em` / `1.4em` / `1.7em` / `2.2em` | 图标 / 本地标 / 离线按钮高 / 表单控件高 | L1651 / L1660 / L1674 / L1628 |
| `#243fbf` `#1677ff` `#d9d9d9` `#05b010` `#224888` `#70c6beff` | 本地标底 / 主题蓝 / 边框 / Emby 绿 / 115 蓝 / AList 青 | L1664、L1638、L1615、L285、L286、L287 |
| `#236ED0FF` `#424F5FFF` `#2A7B5FFF` `orange` | 默认 / 已访问 / 已存在 / 磁力 链接色 | L81-L87 |
| `2px solid red` | 默认高亮描边 | L89 |
| `'grad3'` | Jellyfin 渐变 id 占位 | L284、L297 |
| `'jvJellyfinPolicy'` | TrustedTypes policy 名 | L220 |
| `'jellyfinFilterScript'` | 单例锁属性名 | L40、L44 |
| `UID` `CID` `SEID` `KID` | 115 必需 cookie 四件套 | L1012 |
| `'.115.com'` | `GM_cookie.set` 的 domain | L1039 |
| `'application/x-www-form-urlencoded'` | 115 POST 请求的 Content-Type | L744、L768、L1328 |

### 10.5 关键常量表

| 名称 | 定义 | 说明 |
|---|---|---|
| `requiredCookieNames` | `['UID','CID','SEID','KID']` | L1012，四者缺一即中止 |
| `keysEvent` | `new KeysEvent()` | L440，`keypress` + 500ms |
| `queue` | `new AsyncQueue()` | L479，并发 5 |
| `codeMap` | `new Map()` | L208，Jellyfin 查询缓存（含 `null`） |
| `oofCodeMap` | `new Map()` | L209，115 文件索引 |
| `magnetSet` / `ed2kSet` / `codeSet` | `new Set()` | L211-L213，批量复制累积器 |
| `clearSpecialMatchEvent` / `clearSpecialMathcDoms` / `clearCommonMatchEvent` | `null` | L1499-L1500、L1526，模块级单变量，**不支持多实例** |
| `removeWatchIconEvent` | 函数或 `undefined` | L1257，同上，只记最近一次绑定 |

---

**文档结束**。全文行号基于 `Jellyfin番号过滤.user.js` v2.2.16（1791 行）。源码更新后，§8 的分区表与 §10 的行号需同步校准。
