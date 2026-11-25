# JAV-MultiTag-V2 功能与实现详解

> **面向读者**：维护者 / 二次开发者。
> **文档性质**：实现级全景文档，逐项列支每个功能与每个小细项（做什么·怎么触发·怎么实现·边界与坑），并附使用说明。
> **对象**：`JAV-MultiTag` v1.0.0，唯一源码 `src/JAV-MultiTag-V2.user.js`（当前 **12566 行 / 913534 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`**（上一版 `B5CEE481…`，方案 A 后、批次S 前）（上一版 `9297EA23…`，MAP-01/MAP-02 修复后、设置分组与 DISP-02 前）（V1.0.0 验收方四项真机问题修复 + R7 布局根因补修 + D1 115 保存路径接线 + 设置位置语义整改后，见 notes/024、notes/025、notes/027、notes/028）；上一版 12221 行 / 886584 字节 / sha `A74FE1B8…AA147`（D1 修复后、分组标题前）；上一版 12221 行 / 884277 字节 / sha `A7D92BBD…BC50D4`（四项修复 + R7 补修后、D1 修复前）；更早一版 12221 行 / 883637 字节 / sha `EF7814F9…74A096`（四项修复后、R7 补修前）；更早一版 12120 行 / 866520 字节 / sha `8149D3C0…CAA12EC0`（实施方最终一次性修复，见 notes/017）；基底为 JAV-JHS 3.3.6.031 原文 10349 行 / 736439 字节）。
> **2026-11-25 增补（四项修复，详见 `notes/024`）**：①**BRAND-01 去品牌去收款码**——设置侧栏 `💵 打赏作者` 及其面板（imgur 二维码 + TRC20-USDT 钱包 + 煽动文案）整块移除、`@require qrcodejs` 删除，侧栏由 8 项减为 **7 项**（`backup/base/filter/task/domain/hotkey/cache`）；②**DISP-01 EMBY 命中显示（方案B）**——`jvLinkCfg()` 新增 `embyColor`（设置键 `jvLinkEmbyColor`，默认 `#05b010`）、新增 `jvCheckEmbyItem(code,settings)`（返回 `{id,serverId,root,url}`，未命中 null、网络异常 undefined）与 `jvEmbyMark(a,item,cfg)`（设 `data-jv-emby="1"`、套 emby 色、幂等追加 `svg.jv-svg` 绿色 Emby 图标，点击进 `${root}/web/index.html#!/item?id=…&serverId=…`）；`jvCreateLink` 命中即着色挂图标，列表批量查重与详情页 `createMenuBtn` 两链路接线，`jvBindDelegates` 增加 `svg.jv-svg` 点击分支且 emby 命中时不被已访问色覆盖；**`jvCheckEmby` 的 true/false/null 契约未改**；③**UI-01** 新增 `.form-content.wide{max-width:300px}`，`embyServerUrl`/`embyApiKey`/`emphasisOutlineStyle`（原内联 260px）与 `resortPeoplePattern`（原 200px）改 `width:100%`；④**UI-02** 快捷键页 `hasWatchHotKey` 行尾补 `</div></div>` 并删除最后一个 combo 后的错位闭合（DOM 嵌套错位导致 8 个控件深度 6→4 重置）；⑤P3 `comboIntervalMs` 控件 `min` 50→100 对齐代码 `Math.max(100,ci)`。**现存 JHS 内部标识**（`jhs_*` localStorage 键、`.jhs-scrollbar` 等 CSS 类、`BroadcastChannel("jhs-channel")`、`folderName`/WebDAV 目录 `JHS-数据备份`、`name:"JAV-JHS"` legacy localforage 实例）为**数据兼容所需、故意保留**，非对外品牌残留。
> **2026-11-25 增补（R7 布局根因补修，详见 `notes/025`）**：`notes/022` 静态审计判定 UI-01/UI-02 的**总根因**是设置面板盒模型未归一化，故追加纯 CSS 补修三处（均在设置模板 `<style>` 内）：`.form-content` 与 `.form-content.wide` 各加 `box-sizing: border-box`；`.form-content * { … }` 加 `box-sizing: border-box`，并新增 `.form-content input.mini-switch { width:40px; min-width:40px; padding:0; margin-right:0; box-sizing:border-box; }` 把开关类控件排除出 `width:100%` 规则。**根因算式**：`.form-content{max-width:160px;min-width:160px}` + `.form-content *{width:100%;padding:5px;margin-right:10px}` 在浏览器默认 `content-box` 下 = 160 + 5×2 + 10 = **180px**，故 100 个 `.form-content` 内的控件恒右溢 20px；EMBY 三件套的内联 `width:260px` 把它放大到 120px。该缺陷在 `_参考资料/JAV-JHS` 基底中一字不差存在（基底也无全局 `*{box-sizing:border-box}`），属**基底继承缺陷、非 V2 回归**，本批次顺势根治。改动不触任何静态门（`tests/verify_*.js` 零引用 `form-content`/`mini-switch`/`wide`/`box-sizing`），故 **CSS 视觉效果须真机 R7-E 复测确认**（判据：`panel.scrollWidth <= clientWidth`、子控件不越 `.form-content` 右界、`.mini-switch` 全部 40×20）。未做：P1-2 双层裁切、P1-3 移动端媒体查询、P1-5 模板排版重构。
> **2026-11-25 增补（D1 修复，详见 `notes/027`）**：「自定义 115 离线保存路径」整条链路已接通（此前为死函数 + 形参未用 + 无控件）。① `getSavePathId(nyName)` 由「返回目录名字符串的死函数」改为**真实现**：留空 → `""`（走 115 网盘默认离线目录，保持旧行为）；否则按目录名 `searchFiles` 查同名目录并取 `cid`/`fid`/`file_id`，查不到则 `gmHttp.postFileFormData("https://webapi.115.com/files/add", {pid:0, cname:dirName})` 新建后取其 id；搜索/创建异常一律 catch 回落 `""`；支持 `{ny}`（番号）与 `{date}`（本地日期）占位。② `handleAddTask` 真正使用 `savePath`：`const wpPathId = (savePath 非空) ? savePath.trim() : await this.getSavePathId();`，并把 `add_task_url` 第 5 参由缺省改为 `wpPathId`；同时修掉 `userId = this.getUserId()` **漏 `await`** 的潜伏 bug（原会把 Promise 塞进 `uid` 表单字段）。③ `📋 定时任务` 页签顶部（「请求间隔时间」之后）新增 `#savePath115` 输入框（`form-content wide` + `width:100%`，占位「留空=默认离线目录」）。④ `loadForm`/`saveForm` 各加一行。**限制**：用户无 115 账号（m00023），真实链路（目录搜索/创建/实际落盘）**未真机验证**，仅静态 + 21 条单元探针；115 目录接口字段名待抓包确认。复测项见 `notes/018` 的 **R11**。
> **2026-11-25 增补（MAP-01 / MAP-02 修复，详见 `notes/029`）**：用户 m03052 要求「debug 需要独立开关」+「MAP-02 也要修」。①**MAP-01**：新增设置项 `enableClogDebug`（⚙️ 基础配置页「记录调试日志」mini-switch，默认 `no`），`CLog` 模块作用域新增缓存 `let clogDebugEnabled = (await storageManager.getSetting("enableClogDebug", NO)) === YES;` 与热更新入口 `window.__jvClogDebugSet(v)`，`CLog.prototype.debug()` 首行 `if (!clogDebugEnabled) return;`（早退在 `setTimeout` 之前，关闭时既不产生日志、不占 `clogMsgCount` 配额、也不排微任务）。**语义三者解耦**：`enableClog` = 面板是否常驻显示 / `clogMsgCount` = 保留条数上限 / `enableClogDebug` = 是否产生调试日志；`warn`/`error` 不受调试开关影响。②**MAP-02**：`loadNextPage` 的读取源由死键 `localStorage.getItem("jhs_maxPage")`（全文 0 写入点、JHS 基底 0 次）改为 `Number(await storageManager.getSetting("autoPageMaxPages", 60))`；迷你悬浮面板「瀑布流模式」开关下方新增 `autoPageMaxPages` number 控件（1–60 默认 60），change 时把 `0/-5/999/abc` 规整为 `1/1/60/60` 并保存回显；保留 `c11 → 30` 站点特例与 `>0 && <=60` 校验。**两项均未真机验证**，复测用例 R12/R13 见 `notes/018` 与 `notes/029 §6`。
> **2026-11-25 增补（设置位置语义整改，详见 `notes/028`）**：用户 m00448 反馈「有些设置的位置还是错误了」，核实为 `#domain-panel`（🌐 外部网站）**32 项平铺无分组**，其中 11 项与「域名」毫无语义关系（重排序 6 + 发行日期 2 + 本地番号 3）。采用**方案②（页内分组标题）**落地，不拆页签、不移动任何控件、不改任何 setting key：新增 `.jv-group-title` CSS（淡蓝底 + 左侧 3px 主色条）并在 `#domain-panel` 内插入 4 个分组标题——`🌐 站点域名（留空=用脚本内置默认）`（8 项域名）/ `🔗 番号跳转与配色（跳转模板 / Shift 次站 / 颜色 / 修饰键 / FC2 正则 / 连击窗口）`（8 项）/ `🔢 重排序与发行日期（javdb 列表重排序 + AVBase 发行日期查询）`（8 项）/ `🏠 本地番号清单（原 Jellyfin 的本地番号查重）`（3 项）；余下 5 项行为参数（同名标签 / 两个修饰键 / FC2 正则 / 连击窗口…）留在第三组内。标题 `div` **不带** `.setting-item` class、也无 `id`，故 `renderHotkeyMap()` 生成的「⌨️ 当前键位对照」表不受影响；32 个控件 id 与顺序一个未变。
> **2026-11-25 增补（设置弹窗「保存设置」按钮逃逸修复 + DISP-01 解耦，详见 `notes/030`）**：①**footer 逃逸**——用户报「设置界面缺少保存按键」。真机实测 `#saveBtn` 本身 `display:block`、宽 104 高 39，但其父 footer `top=910` 正好等于 `.layui-layer` 底边 `bottom=910`、按钮底边 975 已超出视口 958 → 按钮被挤出弹窗裁剪盒。根因：设置模板（`let settingHtml = ` 起，57602 字符）HEAD 段两层 flex 包装少了一个 `</div>`（模板 `open=264 / close=263 / finalDepth=1`，HEAD 段 open=11/close=8 diff=3），对照 JAV-JHS 基底同段 `open=163 close=163 final=0 footerOpenDepth=3` 证明这是 V2 回归。修法：在 footer 起始标签**之前**补 `</div>` —— 修后模板 `open=264 close=264 finalDepth=0`、`footerOpenDepth=2`、`saveBtnDepth=3`，各面板 diff 全 0。②**DISP-01 解耦** —— 原门禁 `embyHighlightOn = embyEnable && enableEmbyHighlight` 把「链接变色 + EMBY 图标」与「卡片描边」绑死，用户关掉「高亮查重命中卡片」连图标都没了；改为 `embyOn = embyEnable`（管查重/变色/图标）+ `embyHighlightOn = embyOn && enableEmbyHighlight`（只管 `jvApplyHighlight` 描边）。
> **2026-11-25 增补（DISP-02 番号文本本体可点 + EMBY 后缀图标，详见 `notes/031`）**：用户 m03545 明确要求「不是改胶囊，而是**前面的番号**要能点击跳转 + 增加后缀图标」，形态对齐 Jellyfin 双击 EE 的效果。落地 13 处改动（新增 1 个开关 `enableTitleCodeLink`、4 个函数、1 条 CSS）：`jvTitleCodeRe(code)` 把 `ABC-123` 编成 `ABC[\s\-_]*123`（i 标志）；`jvWrapTitleCode(root, code)` 用 `document.createTreeWalker(..., NodeFilter.SHOW_TEXT)` 找**第一段含番号的纯文本节点**（跳过 `a/script/style/textarea` 与 `a.jv-link, a.jv-title-link` 祖先），切分成 `<a class="jv-title-link" data-jv-code data-jv-title-link="1" href="javascript:void(0);">`（虚线底边、hover 实线、title 与胶囊同文案），`replaceChild` 回写；`jvTitleLinkRemember` 维护 `window.__jvTitleLinks`（番号 → 链接数组）；`jvTitleLinkInject(host, code)` 读 `jvCfgTruthy(cfg.titleCodeLink)` 且容器内已有 `.jv-title-link` 则跳过（幂等）。接入点：列表 `jvInjectCard()` 在 `host.appendChild(link)` 之后对 `.video-title` / `.photo-info` 注入；详情页 `createMenuBtn()` 在胶囊 `insertAfter` 之后对 `h1, h2.title, h2` 注入。点击/右键委托由 `.jv-link` 扩为 `.jv-link, .jv-title-link`（click + contextmenu 两处），EMBY 图标判定由 `a.jv-link svg.jv-svg` 放宽为 `svg.jv-svg`。`jvEmbyMark()` 命中后在 `jvApplyColor` 之后做**单向扇出**（仅从胶囊扇向标题，`isTitleLink` 为防递归闸门），使胶囊命中时标题番号自动同步变 `#05b010` 并追加 14px 绿色菱形 `svg.jv-svg`。设置面板在 `domain-panel` 的「🎬 EMBY 命中颜色」之前新增 `🔗 番号文本可点击` mini-switch（`enableTitleCodeLink`，默认开，undefined 视为开以便老用户升级即生效）；保存后调用 `jvRescan()` 立即生效。**已知限制**：①javbus 列表卡片标题被翻译插件替换成哈希串时抓不到番号文本（该站可能不生效）；②只处理每容器第一段命中文本（同参考项目）；③不接管站点原生 `<a>` 内文本；④EMBY 命中链路需真实 apiKey 才能在本机触发。
> **2026-11-25 增补（批次R：渲染门禁 + DISP-02 视觉对齐旧 Jellyfin，详见 `notes/032`）**
>
> 当前源码 **12447 行 / 902717 字节 / sha256 `3BA8C10754ACD8F5C00CE6000F8891018A5BBEA93F7028343B57F1EABF4ED488`**。本次变更两部分：
>
> **一、渲染门禁（回应「没双击 E 就已经显示结果」）**。原实现有四条自动链路会无条件注入胶囊并跑 EMBY 查重：①启动 `setTimeout(jvRescan,300)`；②`jvLoadLinkSetting().then(... jvRescan())`；③`jvStartObserver()` 的 MutationObserver（150ms 防抖）；④重排序后 `setTimeout(jvRescan,100)`；列表批量查重则挂在 `filterMovieList` 内随页面加载自动跑。EE 只是「再触发一次」同一个 `jvRescan()`，并无门禁语义。修复后：新增 `jvRenderArmed` 布尔与 `jvRenderGateOpen()`（`jvRenderArmed || jvAutoRenderCfg()`），`jvInjectCard`/`jvRescan` 均在此之前早退（内部调用用 `force` 透传）；连击引擎任一命中即 `jvRenderArmed = true`（ee/ss 均可）；列表批量 EMBY 标记加 `&& jvRenderGateOpen()`；新增 `jvEmbyMarkVisibleLinks()`（解锁后按已渲染胶囊补标记）与 `jvDetailLinkEnsure()`（详情页补胶囊 + 标题链接）。新增设置项「⚡ 加载时自动渲染番号链接」（`id="autoRenderLinks"`，**默认不勾**），勾选即等价旧行为。
>
> **二、DISP-02 视觉对齐**。以旧 Jellyfin 脚本三站真机实测为基线（javdb 首页 62 链接/52 命中，番号在 `<strong>`、字号 16px、图标 19.19px；sukebei 74/39，番号在站点原生 `<a>` 内、14px/16.79px；javbus 列表 30/13，番号在 `<date>`、12px/14.39px），对齐三个常量：命中色 `#05b010` → `cfg.existColor || "#2A7B5FFF"`；去掉 `border-bottom:1px dashed`；图标固定 `14×14` → `width:1.2em;max-width:32px;height:1.2em`（胶囊仍 14×14）。
>
> **已知限制**：①`sukebei` 这类「番号本来就在站点原生 `<a>` 里」的站点，DISP-02 的 TreeWalker 会跳过 `a` 内文本（放宽需处理嵌套 `<a>` 与点击冒泡，风险较大，另案评估）；②`jvRefreshLocalIcons()` 不主动补 EMBY 图标，需下轮重扫/翻页；③改 EMBY 地址后旧链接仍指旧地址，需刷新页面；④`autoRenderLinks` 默认不勾是刻意的行为变更，老用户若要旧体验需手动勾选。
>
> **复测入口**：`notes/018` 的 R14-1 〜 R14-10。
> **2026-11-25 增补（十二增｜方案 A 设置界面可发现性整改，详见 notes/034）**
>
> 触发：用户反馈「看不懂 V2 的设置」「找不到自定义框线颜色」。核实后框线颜色功能一直在（⚙️基础配置 → 「描边颜色与粗细」+「高亮查重命中卡片」+「反转高亮」），但原名「描边样式」且要求手写 CSS。
>
> 本批 18 组改动（全部 `hits=1`）：①设置弹窗顶部跨 7 页签实时搜索框 `#jvSettingSearch`；②描边样式 → `<input type="color" id="emphasisOutlineColor">` + `<select id="emphasisOutlineWidth">`（1/2/3/4/6/8px），隐藏 `#emphasisOutlineStyle` 保兼容；③定时任务三框标签加前缀；④base/task 两页补 6 个 `.jv-group-title`；⑤两个伪标题补说明；⑥loadForm 反解析旧 CSS 值（3/6/8 位 hex、21 个命名色、px/em/rem/pt），saveForm 拼回 `W solid #RRGGBB`。
>
> 指纹：`B5CEE481EB75F9FFE0396BD17B3E1ADC83166AD29F8489B30F900C0F4396297F` / 908799 B / 12516 行（上一版 `3BA8C107…` / 902717 B / 12447 行）。
>
> 验证：`node --check` EXIT=0；12 静态门 379 断言 FAIL=0；模板 div 277/277；描边解析探针 16/16 PASS。**未真机验证**，复测见 notes/018 §4g R15。

> **2026-11-25 增补（批次S：连击键保存丢失修复 + `showCodeRuleItem` 开关补齐，详见 `notes/035`）**
> ①**P1 数据丢失**：`#hotkey-panel` 内 6 个连击输入框（`comboRescanHotKey`/`comboCopyCodeHotKey`/`comboRenderLinksHotKey`/`comboOpenSiteHotKey`/`comboCopyMagnetHotKey`/`comboCopyEd2kHotKey`）只有 `class="jv-combo-input"` + `data-combo-key`，**没有 `id`**；`loadForm()` 的回填是 `$("#hotkey-panel [id]").map(...)`（按 id 选 → 跳过连击框），而 `saveForm()` 有 `document.querySelectorAll(".jv-combo-input[data-combo-key]")` 独立写入 → **只写不读**，用户「打开设置 → 什么都不改 → 点保存」即把已存连击键清空。唯一旧回填点 `jvComboStart()` 只在脚本初始化调用一次，那时设置面板未渲染（`comboCountBeforeOpen: 0`）→ `if (el)` 恒假。修复：`loadForm()` 补 `JV_COMBO_KEYS.forEach(...)` 回填；新增 `jvComboRefresh(){ return jvComboStart() }` 并在 `saveForm()` 的 `renderHotkeyMap()` 之后调用（重启连击总线，新键位免刷新生效）。
> ②**P2 半成品**：`showCodeRuleItem` 原仅在 `shouldHide` 判定处读取且缺省 `?? NO`，**模板无控件、saveForm 无写入** → 命中「番号规则屏蔽」的卡片永远隐藏、用户无关闭入口（JAV-JHS 基底 0 次，属 V2 新增未接线）。修复：`filter-panel` 在「番号规则屏蔽」之后补 `#showCodeRuleItem` 开关（默认不勾 = 与旧行为一致）+ `loadForm`/`saveForm` 接线。
> ③当前源码 **12530 行 / 910951 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`**（上一版 `B5CEE481EB75F9FFE0396BD17B3E1ADC83166AD29F8489B30F900C0F4396297F` / 908799 B / 12516 行）；`node --check` EXIT=0；12 静态门 **379 断言 FAIL=0**；模板 `<div>` 279/279；语义探针 25/25 PASS。
> ④复测入口：`notes/018` 的 **R16-1 〜 R16-10**（重点 R16-3：打开设置什么都不改直接保存，6 个连击键必须原样保留）。
> **2026-11-25 增补（批次T：描边门禁，详见 notes/036）**
> 用户报「什么都没操作，打开网页就出框」= 卡片描边链路漏挂渲染门禁。批次R 只给胶囊 / 标题链接 / EMBY 图标加了门禁，`embyPairs` 收集与 `jvApplyHighlight` 调用未加——`embyHighlightOn = embyOn && enableEmbyHighlight === YES` 两个开关一开就描边，与 `jvRenderArmed`/`autoRenderLinks` 无关。
> 现改为 `(embyOn && jvRenderGateOpen()) ? [] : null` + `jvApplyHighlight(..., embyHighlightOn && jvRenderGateOpen(), ...)`，并新增 `jvOutlineVisibleLinks()` 让按 EE 后仍能补描边（`jvRescan` 尾部 `setTimeout(..., 120)` 触发，`jvOutlineVisibleBusy` 防重入）。
> 当前源码 12566 行 / 913534 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`。

> **事实来源**：源码逐行核对 + `CHANGELOG.md`（382 行）+ `README.md` §0（唯一状态源）+ `notes/11-V2-第二梯队综合施工计划.md` + 两份专项调研（基地 30 功能清单、V2 增量逐项清单）。

---

## 1. 文档说明

### 1.1 这份文档是什么

本文是 `JAV-MultiTag-V2` 的**实现级技术文档**，回答三个问题：这个脚本做了什么（功能）、怎么做的（关键函数与行号）、哪里有限制（边界与坑）。它是一份**自包含**文档：基地 JHS 的能力与 V2 的全部增量都在本文逐项列支，不再把细节外链到参考项目文档。本文只描述**代码是什么**，不记录当前施工进度（进度与状态以 `README.md` §0 为唯一源）。

### 1.2 怎么读（阅读路径 + 章节依赖）

- **第 3 章是钥匙**：六态体系、`car_list` 数据结构、插件化架构、站点适配 Shim、跨站同步、DB 迁移六个模型贯穿全文。
- **第 4 章是索引**：所有功能一张总览表，按"功能 / 一句话 / 详解节"快速定位。
- **第 5 章是主体**：每个功能一节，固定四段（做什么 / 怎么触发 / 怎么实现 / 边界与坑）。5.A 为基地能力，5.B 为 V2 增量。
- **第 6/7 章是底座**：存储层与网络层，是所有功能的公共前提。
- **第 8 章是设置项全表**：每个可配置项的类型 / 默认值 / 含义 / 相关代码。
- **第 12 章是使用说明**：安装、快捷键、各功能怎么配怎么用（面向使用者，可单独阅读）。
- **第 9 章是地图**（行号 ↔ 代码互查），**第 10/11 章是限制与附录**（正则 / CSS / z-index / 魔法数字）。
- **V2 增量用当前 11968 行版本行号**（批次H + 验收方静态确认项修复后）；升级后一律按函数名/选择器重定位。

### 1.3 行号引用约定

- `L1234` 表示源码第 1234 行，以 `// ==UserScript==` 为 L1。
- 源码是打包产物（含 `__publicField` / `__defProp` 等垫片），CSS/HTML 模板被压成**超长单行**（如设置面板模板 L8021、简版设置 L8045）。这类位置按**块偏移**或**函数名/选择器**定位，不给逐行号。
- 基地功能最初记于 10349 行基底，V2 施工后行号整体后移约 1400 行。**V2 增量用当前 11968 行版本行号；基地功能以函数名/选择器为主定位，行号仅作历史参考**。升级后一律用函数名重定位。

---

## 2. 一句话定位与元信息

> **一句话定位**：运行在 JavDB / JavBus 系及五个新站 + Sukebei 上的「私人影片库管理器 + 多站点导航增强器」——把列表页变成可过滤、可染色、可跨站同步状态的面板，把详情页变成带磁力聚合 / 字幕 / 预告 / 第三方站源检测 / EMBY 查重的操作台，用六态标记 + 定时任务 + 本地 IndexedDB 维护私人库。它不是下载器，不托管内容，只做聚合、标记、过滤、导航与备份。

### 2.1 脚本元数据表（源码 L1–L83 当前值）

| 字段 | 值 |
| --- | --- |
| `@name` | `JAV-MultiTag` |
| `@namespace` | `JAV-MultiTag` |
| `@version` | `1.0.0` |
| `@author` | `JAV-MultiTag` |
| `@license` | `MIT` |
| `@icon` | `https://javdb.com/favicon-32x32.png` |
| `@description` | JAV-MultiTag 收藏、屏蔽、标记已下载；屏蔽标签/演员、同步收藏演员、新作品检测；免VIP查看热播、Top250排行榜、Fc2ppv、可查看所有评论信息、相关清单；支持云盘备份；以图识图；字幕搜索；JavDb\|JavBus（已去"Jav-鉴黄师"品牌） |
| `@match` | 13 条（L9–L21）：`javdb.com`、`www.javbus.com`、`javday.app`×2、`jav321.com`×2、`javranking.cc`×2、`fd2ppv.cc`×2、`fc2db.net`×2、`sukebei.nyaa.si` |
| `@include` | 6 条（javbus 系列镜像域名等，L22–L27） |
| `@exclude` | 6 条 |
| `@require` | 9 条（L28–L36）：GM-xhr-parallel / jquery3.7.1 / tabulator6.3.1 / layui-layer1.0.9 / blueimp-md5 / toastify / localforage / viewerjs / qrcodejs |
| `@connect` | 约 31 条，含 `sukebei.nyaa.si`、`127.0.0.1`（L72）、`*`（L73）及各大第三方站 |
| `@grant` | 7 条（L74–L80）：`GM_xmlhttpRequest` / `GM_openInTab` / `unsafeWindow` / `GM_setClipboard` / `GM_setValue` / `GM_getValue` / `GM_addValueChangeListener` |
| `@run-at` | `document-idle` |
| `@downloadURL` | `https://update.greasyfork.org/scripts/558525/JAV-MultiTag.user.js` |
| `@updateURL` | `https://update.greasyfork.org/scripts/558525/JAV-MultiTag.meta.js` |
| 源码行数 | 11959 行 / 854997 字节 |

### 2.2 安装态元信息

本仓库 `src/JAV-MultiTag-V2.user.js` 即唯一安装文件；**未发布、无 dist 构建**。脚本安装态（enabled / position / uuid / file_url）与 storage.json 归档位于浏览器的 Tampermonkey 侧，本仓库 `state/` 目录为只读归档产物、禁止手工编辑。因此本文不列安装态表（无对应仓库内文件）。

> **改名副作用**：`@name` 已由 `JAV-JHS` 改为 `JAV-MultiTag`，TM 视为**全新脚本**。装新版后须**禁用/删除旧 JAV-JHS 脚本**，否则新旧同时注入会**重复出现按钮**。确认新版的标志：页面底部横幅显示 `JAV-MultiTag V1.0.0`。

---

## 3. 核心设计模型

理解全篇的六个模型，先看本章再看第 5 章。

### 3.1 六态标记体系（基地四态 → V2 六态）

- **枚举**（L97）：`Status_FILTER="filter"`（🚫屏蔽）/`Status_FAVORITE="favorite"`（⭐收藏）/`Status_HAS_DOWN="hasDown"`（📥已下载）/`Status_HAS_WATCH="hasWatch"`（🎬已观看）/`Status_NO_RES="noRes"`（🔎暂无资源）/`Status_WAIT_DOWN="waitDown"`（⏳待下载）；内部布尔用字符串 `YES="yes"` / `NO="no"`。
- **一影片一状态**：`car_list` 以番号为键，`carNum` 唯一；状态是**迁移而非叠加**（屏蔽与收藏平级占用同一 `status` 字段，不能并存）。重复 `filter`/`favorite` 抛错，`hasDown`/`hasWatch`/`noRes`/`waitDown` 幂等覆盖。
- **写入路径**：统一经 `StorageManager._handleSingleCar`（L362–434）/ `saveCarList`（L495–507，批量只写一次 = 一次广播）。
- **角标优先级**（`TAG_STYLES` / L7452 附近）：`filter > noRes > hasDown > hasWatch > favorite > waitDown`；规则屏蔽（⛔）在其后、关键词之前。
- **基地差异**：JHS 原文只有**四态**；`noRes`/`waitDown` 是 V2 阶段2 新增。基地的 `waitDownBtn` 只是按钮 id（文案"打开已收藏"），不是状态。

### 3.2 `car_list` 数据结构与双表

- 字段：`carNum`（主键，比对统一小写）、`url`、`names`（演员，逗号分隔）、`status`（六态）、`publishTime`，补字段 `starId`、`createDate`、`updateDate`。
- **数组非 Map**，读写线性 `find`/`filter`；列表过滤时全量读一次折成多个 `Set`（小写键），上万条仍百毫秒级。
- **双表设计**：`blacklist_car_list` 镜像 `car_list`，语义是"由演员/标签屏蔽派生的番号集合"。`batchSaveBlacklistCarList` 三段判定维护；删演员不连带删派生番号（需另调 `removeBlacklistCarList`）。
- **命名陷阱**：`car_list` 用 `createDate`/`updateDate`；黑名单演员表用 `createTime`/`checkTime`/`lastPublishTime`；`favorite_actresses` 用 `newVideoList`。
- **三界面消费**：列表页 `filterMovieList`、详情页 `showStatus`、鉴定记录弹层。

### 3.3 插件化架构与时序

- `PluginManager` / `BasePlugin`：两阶段 `processCss()`（先注入 CSS）→ `processPlugins()`（后执行逻辑），均用 `allSettled` 容错，单插件失败只 `console.error`。
- `BasePlugin` 公共能力：内联 SVG、`getPageInfo` / `getActressId` / `getSelector` / `parseMovieId` / `getBoxCarInfo` / `checkDuplicateCarNumbers` 等。
- **无事件总线**，靠三手段协调：①`utils.loopDetector`（20ms 轮询 / 10s 超时）；②`MutationObserver`（监听 childList）；③全局失效信号 `window.refresh()`（广播 `jhs-channel`，接收端清缓存并重跑过滤/表格/新作品角标）。
- **启动时序（批次D 加固）**：`await jvMigrateDb()` → `processCss()` → `processPlugins()` → `jvLoadLinkSetting()` → `jvBindDelegates`/`jvStartObserver` → `jvSyncStartup()` → `jvComboStart()`。迁移必须最早，防插件 `initCss` 提前填库导致迁移"不覆盖"误判。

### 3.4 站点适配 Shim（SITE_ADAPTERS）

- V2 用 `SITE_ADAPTERS`（L172–215）以**纯增量 Shim** 接入六个非基地站（五新站 + sukebei），基地 `javdb`/`javbus` 逻辑一行不动（红线）。
- 每个 adapter 字段：`id` / `test`(URL 匹配) / `selectors{boxSelector,itemSelector,coverImgSelector,requestDomItemSelector,nextPageSelector}` / `isDetail` / `isList` / `cardCarNum` / `detailCarNum` / `tagSel` / `detailBtnAnchor` / `navSelector`。`activeAdapter` 与 `isNewSite` 全局派生。
- 番号识别：`siteExtractCode()`（L162–170）处理 FC2 三形态 + 通用兜底；`jvCarCodeKey()`（L1632）/ `jvCarCodeVariants()`（L1646）做 58 表归一。
- **新增一站是完整工程**（8 类必改点：metadata / CLog 门 / getPageInfo / getSelector / getBoxCarInfo / 页面判定 / 角标挂载 / 调度注册），不是简单加配置。

### 3.5 跨站同步模型（GM delta 通道）

- `BroadcastChannel` / IndexedDB **跨 origin 不互通**，故用 GM 值通道：`GM_setValue('jv_sync_delta', {from,changes,ts})` 写端广播，`GM_addValueChangeListener` 监听端合并落库 + `refresh()`。
- 变更凝聚：`jvCarListToMap` → `jvMapToDelta` → 广播；接收 `jvApplyDeltaToList`。冲突消解：近窗（60s 内）用 `JV_STATUS_RANK` 优先级按时间戳裁决，远窗用 LWW（last-write-wins）。
- **500ms 防抖**（`JV_SYNC_DEBOUNCE_MS`）：多次写合并为一次 diff + 一次 `GM_setValue`；seed（首载）不广播；`__jvSyncWriting` 防回环。

### 3.6 DB 迁移模型（JAV-JHS → JAV-MultiTag）

- 主库 localforage 实例名由 `JAV-JHS` 改为 `JAV-MultiTag`（driver=`INDEXEDDB`/version=1/storeName=`appData` 不变），新增 `legacyForage` **只读**指向旧库供迁移读取、永久保留可回退。
- 9 表权威清单（`JV_DB_KEYS`）：`car_list` / `filter_keyword_title` / `filter_keyword_review` / `code_filter_rule_list` / `setting` / `blacklist` / `blacklist_car_list` / `favorite_actresses` / `highlighted_tags`。
- 三分支决策（`jvDbShouldMigrate`）：①已标记 `jv_db_migrated_v1` → 不搬；②新库有任何数据 → 不覆盖；③新库空 + 旧库有数据 → 搬。逐表读旧写新 + 先搬后验计数；幂等标记存 localStorage（**按源隔离**，每域名各迁一次）；异常 try/catch 静默不阻断。

---

## 4. 功能总览

> 基地能力（`F`）与 V2 增量（`V`）合并列出。"详解节"指向第 5 章对应小节；带 ⭐ 为用户常接触的可见功能。

| # | 功能 | 一句话 | 详解节 |
| --- | --- | --- | --- |
| F1 ⭐ | 列表四态过滤与染色 | 卡片打状态角标、按设置隐藏/淡化 | 5.A.1 |
| F2 | 瀑布流 AutoPage | 滚动到底自动追加下一页并改 URL | 5.A.2 |
| F3 | 缩略图换高清 | 列表 `img.src` 改写高清 + hover 放大 | 5.A.3 |
| F4 | 列表排序 | 默认/评价人数/时间三态重排当前页 | 5.A.4 |
| F5 | 屏蔽体系（6 类） | 番号/演员/标签/标题词/评论词/高亮标签 | 5.A.5 |
| F6 | 分类折叠 | 折叠分类页筛选区让出首屏 | 5.A.6 |
| F7 | 列表页按钮组 | 注入 7 个批量操作按钮 | 5.A.7 |
| F8 | 跳页控件 | 分页条加页码输入框 | 5.A.8 |
| F9 ⭐ | 详情页按钮组 | 8 按钮 + 四态点亮 + 连按两次屏蔽跳过确认 | 5.A.9 |
| F10 | 磁力质量过滤 | 只留高质量磁力、标红 4K | 5.A.10 |
| F11 | 字幕获取 | 迅雷接口 + SubtitleCat | 5.A.11 |
| F12 | 磁力三引擎聚合 | U9A9/U3C3/Sukebei 聚合面板 | 5.A.12 |
| F13 | 定时任务引擎 | 后台刷新黑名单/同步收藏演员/检测新作 | 5.A.13 |
| F14 ⭐ | 历史鉴定表 | Tabulator 管理全部 car_list | 5.A.14 |
| F15 | 黑名单管理 | 演员/标签黑名单表 | 5.A.15 |
| F16 | DMM 预告片与画质播放器 | 反查 DMM 预告、12 档画质 | 5.A.16 |
| F17 | 以图识图 | 封面反查来源（Google/Lens/Yandex） | 5.A.17 |
| F18 | JavDB 私有 API | 评论/相关/热播/Top250 | 5.A.18 |
| F19 | 演员信息增强 | 日文维基补演员信息 | 5.A.19 |
| F20 | 115 离线下载与网盘匹配 | 磁力推 115 + 标网盘已有 | 5.A.20 |
| F21 | WebDAV 备份 | 全量 JSON 上传/恢复/删除 | 5.A.21 |
| F22 | 新作品面板与 Gfriends 头像 | 收藏演员新作卡片墙 | 5.A.22 |
| F23 | 标题翻译 | 日/英标题机翻中文 | 5.A.23 |
| F24 | 第三方站源 OtherSite | 9 站入口 + 有无此片四色点 | 5.A.24 |
| F25 | 缩略图抓取 ScreenShot | JavStore/JavBest 预览图集 | 5.A.25 |
| F26 | 快捷键系统 | 录制式热键 + 冲突检测 | 5.A.26 |
| F27 | 导航栏增强 | 搜索类型下拉 + 词高亮 + 识图按钮 | 5.A.27 |
| F28 | 横切基础设施 | layer 补丁/CLog/异常捕获/Tooltip | 5.A.28 |
| F29 | 收藏演员与追更 | 同步 JavDB 收藏演员 + 追新作 | 5.A.29 |
| F30 | 详情页标签页与元信息 | 元信息链接新标签打开 | 5.A.30 |
| V1 | P0 安全零件 | 导入白名单/导出剔凭据/版本校验 | 5.B.1 |
| V2 ⭐ | 六态标记 | 四态扩六态（+noRes/waitDown） | 5.B.2 |
| V3 | #8 番号规则屏蔽 | 按番号前缀隐藏卡片 | 5.B.3 |
| V4 | #7 人数染红 | 评分"由N人"数字染红 | 5.B.4 |
| V5 ⭐ | #2 番号跳转 | 番号变可点链接、多模式跳转 | 5.B.5 |
| V6 | #9 双 WebDAV | 第二套备份配置与按钮 | 5.B.6 |
| V7 ⭐ | #1 五新站适配 | SITE_ADAPTERS 接入五站 | 5.B.7 |
| V8 | 五站详情页修复 | 按钮挂载 + 锚点精确化 + 缩小 | 5.B.8 |
| V9 | 链接美化 + 状态图标 | 胶囊链接 + 六态图标 + 联动属性 | 5.B.9 |
| V10 | 番号白名单识别层 | 异常番号抽取兜底 | 5.B.10 |
| V11 | 数字前缀变体 58 表 | 番号归一（去重/B键比较） | 5.B.11 |
| V12 | 封面换源 | 主图失败按链换源 + GM blob 兜底 | 5.B.12 |
| V13 ⭐ | 排序 B 键 | 近 N 页汇总、番号去重、人数降序 | 5.B.13 |
| V14 ⭐ | 跨站状态同步 | GM delta 通道跨站同步状态 | 5.B.14 |
| V15 | 可自定义连击键 | ss/ww/ee/aa/qq 五动作 | 5.B.15 |
| V16 | 五站巡检两 bug 修复 | JhsError/matchMovieList 降级 | 5.B.16 |
| V17 ⭐ | §9 Sukebei 第6站 | 六态接入 + 克制样式 | 5.B.17 |
| V18 ⭐ | §9.5 新站入口 | 设置/鉴定记录入口 + 居中修复 | 5.B.18 |
| V19 ⭐ | §4 EMBY 查重 | GM 通道按番号查 EMBY | 5.B.19 |
| V20 ⭐ | §5/§7 全站查重+高亮 | 批量查重、命中描边三件套 | 5.B.20 |
| V21 ⭐ | §6 批量标已下载 | 命中项一次写库标 hasDown | 5.B.21 |
| V22 | 设置弹层判空修复 | 新站无 CoverButtonPlugin 不崩 | 5.B.22 |
| V23 ⭐ | §1 改名去品牌 | JAV-MultiTag v1.0.0 | 5.B.23 |
| V24 ⭐ | §S 番号跳转配置 | 3 模板+3 颜色固定表单 | 5.B.24 |
| V25 | §8 Sukebei 发行日期 | avbase 查发行日期 + 缓存 | 5.B.25 |
| V26 ⭐ | §2 DB 迁移 | JAV-JHS→JAV-MultiTag 幂等迁移 | 5.B.26 |
| V27 | 批次F 设置补全 | 重排序6参数/磁力配色/发行日期缓存开关 | 5.B.27 |
| V28 ⭐ | 批次G 本地番号清单 | localCode 查重+本地L标记+forceShowLocalBtn | 5.B.28 |
| V29 ⭐ | 批次H EE语义改造+同名标签 | ee 渲染链接点击才跳/openSite 改绑 oo/同名标签复用/修饰键+FC2正则+连击窗口可配置 | 5.B.29 |

---

## 5. 功能详解

每项固定四段：**做什么**（用户视角）· **怎么触发**（入口）· **怎么实现**（关键函数 + 行号 + 技术手段）· **边界与坑**（限制/失败分支/副作用）。

### 5.A 基地能力（JHS 原文，V2 基底）

> 以下 30 项来自 JHS 基地。函数名与机制为事实；基地原始行号记于 10349 行版本，V2 中已整体后移，按函数名重定位。

**5.A.1 列表页四态过滤与染色（V2 已扩六态）**
- **做什么**：每张卡片打状态角标，按设置隐藏或淡化（占位灰框），显示屏蔽原因。
- **怎么触发**：自动 `handle`→`doFilter`→`filterMovieList`（当前 L7115）；瀑布流追加由 MutationObserver 重跑；7 个 `show*ItemHotKey`；设置面板。
- **怎么实现**：并行读 car_list / 标题关键词 / 黑名单 / 派生表 / 设置；折多个 `Set`+`Map`（小写键）；`shouldHide` 单行布尔式（优先级 收藏>下载>观看>屏蔽>演员>关键词）；`hide`/`visibility` 两模式；`data-hide` 幂等；8 级角标择一链（`TAG_STYLES`）；统计表 `countTable`。
- **边界与坑**：搜索页只打角标不隐藏；用 `Promise.all` 非 `allSettled`，一张卡解析异常整页失败；JavBus 演员卡跳过；无标题卡关键词判据失效；计数仅本页。

**5.A.2 瀑布流 AutoPage**
- **做什么**：滚动到底自动追加下一页并同步 URL（`replaceState`）。
- **怎么触发**：`AutoPagePlugin.handle`→`waterfall`；哨兵进视口 + 500px 预加载；`autoPage=NO` 禁用。
- **怎么实现**：`shouldDisablePaging` 排除 6 类路径（search/handlePlayback/handleTop/want_watch_videos/watched_videos/type=100）；`getInitialPageNumber` 按站点正则取页码；`maxPage` 默认 60（c11=30，V2 起可由 `jhs_maxPage` 配）；`setState` 三态文案。
- **边界与坑**：60/30 硬上限；Beyond60 插件未注册则停；与排序互斥；加载失败无重试；JavBus 双 `#waterfall` 需去重。

**5.A.3 缩略图换高清**
- **做什么**：列表 `img.src` 改写为高清大图，可选 hover 放大。
- **怎么触发**：`replaceHdImg` 自动；`hoverBigImg===YES` 挂 `ImageHoverPreview`。
- **怎么实现**：幂等 `dataset.hdReplaced`；JavDB `thumbs→covers`；JavBus 三正则改写（`_b` / DMM `ps→pl`）；`dataset.oldSrc` 存原址。
- **边界与坑**：JavDB 重复替换冗余；404 无兜底（破图）；`ImageHoverPreview.destroy` 解绑函数引用不一致，反复创建累积监听器（确证 D3）。

**5.A.4 列表排序**
- **做什么**：默认 / 评价人数 / 时间三态切换，重排当前页。
- **怎么触发**：`#sort-toggle-btn`，存 `localStorage.jhs_sortMethod`。
- **怎么实现**：三态循环；`sortItems` 四道闸门（URL 含 handle / search_advanced / isSearchPage / `autoPage===YES` 直接放弃）；`data-original-index` 存原序；`rateCount` 取 `/由(\d+)人/`，`date` 取 `.meta`。
- **边界与坑**：只排当前页、与瀑布流天然冲突；站点改评价文案则排序退化为全 0。（V2 另有 B 键跨页排序，见 5.B.13）

**5.A.5 屏蔽体系（6 类）**
- **做什么**：番号/演员/标签/标题关键词/评论关键词/高亮标签六种屏蔽或正向标注。
- **怎么触发**：演员页/标签页按钮、卡片右键、设置面板、评论右键选词、标签悬停 ★。
- **怎么实现**：单番号写 `car_list` status=filter；演员/标签写 `blacklist`+`blacklist_car_list`（标签是虚拟演员 `no-<tag>`）；标题词 `filter_keyword_title`（`title.includes(kw)||carNum.startsWith(kw)`，可屏蔽整个系列）；评论词 `filter_keyword_review`（渲染时 `includes` 过滤）；高亮标签 `highlighted_tags`（正向不隐藏）。`navigator.locks.request` 与定时任务互斥。
- **边界与坑**：演员屏蔽每页 500ms、空页即终止、只影响列表页；右键拦截浏览器原生菜单；标签屏蔽 `role` 落 else 分支致角标误显示"女演员屏蔽"；标题词大小写一致性差；评论"共N条"含被过滤项。

**5.A.6 分类折叠**
- **做什么**：折叠分类页筛选区让出首屏。
- **怎么触发**：自动插 `#foldCategoryBtn`；热键 `foldCategoryHotKey`。
- **怎么实现**：`FoldCategoryPlugin.handle` 只在列表页非 search_advanced；`loopDetector` 等 `#waitCheckBtn`；先自动全展开 tag-expand 统一状态；状态存 `jhs_foldCategory`，`noFold=1` 强制展开。
- **边界与坑**：只列表页；依赖按钮组先注入（10s 超时则无按钮）；noFold 优先于 localStorage。

**5.A.7 列表页按钮组**
- **做什么**：注入 7 按钮（打开待鉴定/打开已收藏/加入黑名单/一键屏蔽所有作品/新作品检测/演员黑名单/排序）。
- **怎么触发**：`ListPageButtonPlugin.createMenuBtn` 自动。
- **怎么实现**：插入点因站点/页型而异；一键屏蔽 `filterAllVideo` **不建黑名单**、只把当前及后续分页番号写 `car_list`(status=filter)，每页 500ms；条件渲染。
- **边界与坑**：插入容器被删则整组消失；取不到演员名即报错中止；无重复注入守卫。

**5.A.8 跳页控件**
- **做什么**：分页条加页码输入框 + 跳转按钮。
- **怎么触发**：`addJumpPageControl` 自动，MutationObserver 重跑。
- **怎么实现**：幂等 `#gemini-jump-page-control`；默认填 `currentPage+1`；`jumpToPage` 用 `URL.searchParams.set("page")` 整页跳；回车等效。
- **边界与坑**：整页刷新；只分页条存在时注入；id 前缀 `gemini` 是遗留命名；页数上限不校验。

**5.A.9 详情页按钮组（含连击屏蔽）**
- **做什么**：8 按钮（屏蔽/收藏/已下载/已观看/磁力搜索/过滤磁力/字幕搜索/迅雷字幕），状态按钮点亮/灰暗。
- **怎么触发**：`DetailPageButtonPlugin.createMenuBtn` 自动；六态按钮点击；热键。
- **怎么实现**：插入 JavDB `.tabs`/JavBus `#mag-submit-show`；`showStatus` 命中高亮、未命中但已有状态灰暗、无记录全亮；`favoriteOne`/`hasDownOne`/`hasWatchOne` 顺序=写库→showStatus→`window.refresh()`→`closePage()`；**连按两次屏蔽热键跳过确认**（`answerCount>=2`）。
- **边界与坑**：依赖固定容器；重复屏蔽底层抛错；状态仅 handle 时读一次，跨标签靠 BroadcastChannel。

**5.A.10 磁力质量过滤与高亮**
- **做什么**：只留"高质量"磁力、标红 4K。
- **怎么触发**：`HighlightMagnetPlugin.doFilterMagnet` 自动；手动 `#enable-magnets-filter`。
- **怎么实现**：关键词硬编码 `["4k","-c","-u","-uc"]`；4K 文本 `#f40`、父元素加 `.magnet-row`/`.high-quality`；至少一条高质量才隐藏其余；`showAll` 一次性展开。
- **边界与坑**：关键词 `includes` 误判（`-cu`）；三级父元素硬编码；只 hide 不删；展开后需刷新恢复。

**5.A.11 字幕获取（迅雷 + SubtitleCat）**
- **做什么**：按番号查字幕、表格展示、预览 + 下载。
- **怎么触发**：`#xunLeiSubtitleBtn` / `#search-subtitle-btn`；`subtitlecat.com` 独立模式。
- **怎么实现**：请求 `api-shoulei-ssl.xunlei.com/oracle/subtitle?...&name={carNum}`；Tabulator 三列表格；`previewSubtitle` 仅 `.ass`/`.srt`、layer 80%×80%、带行号原样文本（不解析时间轴）；`utils.download`。
- **边界与坑**：接口无鉴权、只按番号、UTF-8 假设、预览纯文本、下载走内存。

**5.A.12 磁力三引擎聚合**
- **做什么**：U9A9/U3C3/Sukebei 三源聚合面板，一键复制 / 推 115。
- **怎么触发**：详情页 `#magnetSearchBtn`→`createMagnetHub`。
- **怎么实现**：三引擎 URL 模板；`keyword.replace("FC2-","")`；三 tab + `localStorage.jhs_magnetHub_selectedEngine`；伪 Referer/UA 直连；`parseU3C3`/`parseSukebei`；`.copy-btn` 反馈 2000ms；`.down-115`→`handleAddTask`。
- **边界与坑**：缓存形同虚设、三站可能全失效、无并发控制、解析强耦合 DOM、`parseBTSOW` 死代码。

**5.A.13 定时任务引擎**
- **做什么**：后台自动刷新黑名单、同步收藏演员、检测新作品三件重活。
- **怎么触发**：`TaskPlugin.handle` 仅列表页；`finally` 里 `setTimeout(…,3e5)` 5 分钟一轮；面板手动按钮；`navigator.locks` 互斥。
- **怎么实现**：并发 2/间隔 100ms、黑名单 12h/停更 8760h、收藏演员 24h、新作品 12h；三项严格 `await` 串行；`limitConcurrency` 手写池；`isUnnecessaryCheck` 读时间戳 `jhs_time_*`；`storageQueue`（AsyncQueue）串行写。
- **边界与坑**：只列表页跑、5 分钟固定轮询、依赖本地时间、停更 1 年弃、未登录静默、与手动屏蔽抢锁、无"立即停止"入口。

**5.A.14 历史鉴定表（七态，V2 已扩）**
- **做什么**：可分页/搜索/筛选/编辑的表格管理全部 car_list——用户唯一能看见并改状态的地方。
- **怎么触发**：`#waitCheckBtn`（预筛未鉴定）/`#waitDownBtn`（预筛已收藏）/设置面板。
- **怎么实现**：`openHistory` layer 70%/90%；Tabulator 远程分页（50/页、index=`carNum`）；`getDataList` 六态计数改 option 文案、搜索词剥 `-c/-uc/-4k`；`handleDelete`/`editRecord`；关弹层 `window.refresh()`。
- **边界与坑**：全量读入再前端分页；剥后缀只 3 种硬编码；关闭即无条件刷新；删除无回收站；重复番号脏数据致行冲突。**javdb 鉴定记录弹层为施工红线，不得退化。**

**5.A.15 黑名单管理**
- **做什么**：演员/标签黑名单表，展示牵连番号数、创建时间、最后作品时间。
- **怎么触发**：`#blacklistBtn`→`openBlacklistDialog`。
- **怎么实现**：筛选区 + 表格（20/页、10 列）；`resetBtnTip` 显示"上次检查+间隔"；辅助 `parseUrlId`/`filterAllVideo`/`filterActorVideo`/`parseAndSaveFilterInfo`。
- **边界与坑**：删演员不连带删派生番号；"停更"运行时算非持久化；抢锁；10 列窄屏溢出。

**5.A.16 DMM 预告片与画质播放器**
- **做什么**：反查 DMM 官方预告片内嵌播放，12 档画质/倍速/静音记忆。
- **怎么触发**：`PreviewVideoPlugin.handle`（`enableLoadPreviewVideo===YES`）；JavBus 弹层。
- **怎么实现**：`DmmVideoFetcher`；缓存 `jhs_dmm_video`；三组关键词搜 contentId；写 Cookie `age_check_done=1` 过年龄墙、正则抠 bitrates；`Promise.any` 取最先可播；`<video>`+画质按钮+工具条；`selectDefaultQuality` 反序降级。
- **边界与坑**：DMM 地区限制、affiliate/API id 硬编码作者账号、Cookie 易失效、HLS 兼容、`Promise.any` 全失败静默、缓存不过期。

**5.A.17 以图识图**
- **做什么**：封面/截图反查图片来源、高清版、同款。
- **怎么触发**：列表封面按钮、详情页按钮、粘贴板图片。
- **怎么实现**：`ImageRecognitionPlugin` 三引擎（Google Lens/Yandex，均为 URL 引用）；`searchByImage` 判断 `data:` 图走 **Imgur 匿名上传**（`Client-ID` 硬编码），http(s) 图 URL 原样透传；`localStorage.jhs_selectedSites` 记引擎。
- **边界与坑**：Client-ID 额度有限、Google 旧接口已废弃、Imgur 用原生 fetch（其余 gmHttp）、图片无压缩、图 URL 须公网可访问。

**5.A.18 JavDB 私有 API（评论/相关/热播/Top250）**
- **做什么**：复用 App 私有 API 拿网页版没有的数据。
- **怎么触发**：评论区自动、相关清单、热播 `HitShowPlugin`、Top250 `TOP250Plugin`。
- **怎么实现**：`apiUrl="https://jdforrepam.com/api"`；`buildSignature` 时间戳+盐 MD5（有效期 300s，存 `jhs_jdsignature`）；`javDbApi` 12 方法（含 UA 伪装、固定 `device_uuid`）；Top250 固定 5 页×50、年份下限 2008、需登录；热播缓存 `jhs_score_info`。
- **边界与坑**：签名依赖本地时钟（>5 分钟全体失效）、API 无版本承诺、固定 device_uuid 易限流、token 明文 localStorage、热播定时器常驻。

**5.A.19 演员信息增强**
- **做什么**：日文维基补演员生年月日/三围等。
- **怎么触发**：演员页自动 `enableLoadActressInfo`，缓存 `jhs_actress_info`。
- **怎么实现**：`ActressInfoPlugin`；手写繁简/异体映射；请求 `ja.wikipedia.org` 用 DOMParser 解析 Infobox。
- **边界与坑**：映射表覆盖有限、维基无条目静默、依赖页面结构、缓存不过期。

**5.A.20 115 离线下载与网盘匹配**
- **做什么**：磁力一键推 115 离线 + 标网盘已有文件。
- **怎么触发**：详情页磁力行追加按钮、JavBus 逐行、`_WangPan115MatchPlugin`。
- **怎么实现**：`handleAddTask` 先取 `115.com/?ct=offline` 的 `sign`/`time`，未登录报错+开窗；保存目录优先用 `getSavePathId()`（设置为空则回落 `getUserId()` 的默认离线目录）；网盘匹配 `getDownPathList`/`searchFiles` 模糊匹配。
- **保存目录解析链（2026-11-25 D1 修复后）**：`handleAddTask` 内 `const wpPathId = (savePath 非空) ? savePath.trim() : await this.getSavePathId();` → 该值作为 `wp_path_id` 传给 `add_task_url`。`getSavePathId(nyName)`：留空 → `""`（走 115 网盘默认离线目录，保持旧行为）；否则按目录名 `searchFiles` 查同名目录取 `cid`/`fid`/`file_id`，查不到则 `postFileFormData("https://webapi.115.com/files/add", {pid:0, cname:dirName})` 新建后取其 id；搜索/创建异常一律回落 `""`（失败不影响离线任务本身）。目录名支持 `{ny}`（番号）与 `{date}`（本地日期）占位。设置入口：`📋 定时任务` 页签顶部「115 离线保存目录」`#savePath115`。
- **边界与坑**：D1「自定义 115 保存路径」已于 2026-11-25 **接线完成**（`getSavePathId` 真实现 + `handleAddTask` 真用 `savePath` + `#savePath115` 控件 + load/save 各一行，详见 `notes/027`）。遗留限制：①因测试环境无 115 账号，真实链路（目录搜索/创建/实际落盘）**未真机验证**；②`searchFiles` 返回结构按 `data` 数组与裸数组双兼容、目录 id 字段按 `cid`/`fid`/`file_id` 三命名兼容，属防御性写法，需真机抓包确认；③同名目录仅在根目录匹配，取第一个精确同名项，深层同名目录不参与；④仍保留「无可用目录则新建 `"云下载"`」的兜底路径（属 `getUserId()` 既有行为，未改动）。历史记录：`getSavePathId`（L10827–10832）此前全文仅定义无调用（死函数），`savePath` 形参从未被引用（`wp_path_id` 恒 `""`），面板无 `#savePath115` 控件。详见 `notes/014` D1 节与 `notes/021`；接口无文档、依赖 cookie、目录树全量拉取慢、模糊匹配漏。

**5.A.21 WebDAV 备份**
- **做什么**：全量数据导出 JSON 上传 WebDAV（默认坚果云），支持列出/恢复/删除。
- **怎么触发**：设置面板备份区三按钮。
- **怎么实现**：`WebDavApi` Basic Auth（`btoa(user:pass)`）、PROPFIND 列目录、PUT 上传、DELETE 删除、GET 取内容；目录 `JHS-数据备份`；恢复走 `storageManager.importData`（**先 clear 再写，破坏性**）。
- **边界与坑**：密码明文存 `setting`；坚果云域名需额外 @connect（靠 options.json 放开）；恢复破坏性；目录不递归创建；无自动备份；备份不含 Gfriends 头像库。

**5.A.22 新作品面板与 Gfriends 头像**
- **做什么**：收藏演员按新作品数卡片墙，按有码/无码筛选、分页、一键检查。
- **怎么触发**：`#newVideoBtn`→`NewVideoPlugin.openDialog`。
- **怎么实现**：layer 80%/90%；`renderActressCards` 按数量+`lastPublishTime` 排序、pageSize 30；头像 `searchAvatar` 独立 IndexedDB `filetreeStore`、CDN 多源回退、`jhs_img_cdn_index`。
- **边界与坑**：只抓演员页首页约 30 部（"新作品"是近似）；头像库需预先导入；CDN 索引递增可能越界；手动检查需登录；与定时任务抢锁；数量排序让老演员长期占前。

**5.A.23 标题翻译**
- **做什么**：日/英标题机翻中文，替换列表卡片标题。
- **怎么触发**：自动 `ListPagePlugin.translate`（`translateTitle===YES` 默认开）。
- **怎么实现**：`translateText` 经 `jvGmGetText()` 用专用 `GM_xmlhttpRequest`（metadata 已 `@connect translate-pa.googleapis.com` / `translate.googleapis.com`）请求；用户可在设置项 `translateApiKey` 填自己的 key 走 `translate-pa` 端点，**未填时自动降级**到免 key 的 `translate.googleapis.com/translate_a/single?client=gtx`（批次二 NEW-02 彻底修复，已移除硬编码 key、不再有裸 fetch）；两路均失败时抛可诊断错误由 `translate()` 记一条 console.error。只替换文本节点、保留番号子元素；`has-translate` 幂等、`title` 存译文；缓存 `jhs_translate` 经 writeQueue 串行写；`revertTranslation` 恢复。
- **边界与坑**：翻译端点依赖 TM 跨域授权（用户需在 TM 弹窗点允许）；`translate-pa` 需有效 `translateApiKey`，否则走免 key 降级端点；一页 30 请求无并发限、缓存无上限撑爆配额、译文覆盖原文、失败只记一条 console.error。

**5.A.24 第三方站源 OtherSite**
- **做什么**：详情页显示 9 站入口，8 站抓标题判"有无此片"，四色圆点。
- **怎么触发**：`OtherSitePlugin.handle`（`enableLoadOtherSite===YES`）。
- **怎么实现**：`siteConfigs` 9 站；四色（绿找到/红失败/黄标题不匹配/橙域名不可用）；`getSettingCache` 缓存 10s；`asyncQueue` 串行 `gmHttp.get(noRedirect)`；标题相似度启发式；8 个 URL 设置项 + `jhs_enabled_sites`。
- **边界与坑**：8 站串行最坏 8 次超时、缓存仅 10 秒、域名易失效需手改、相似度误判、需大量 @connect。

**5.A.25 缩略图抓取 ScreenShot**
- **做什么**：JavStore/JavBest 抓预览截图图集，详情页展示。
- **怎么触发**：`ScreenShotPlugin`（`enableLoadScreenShot===YES`），缓存 `jhs_screenShot`。
- **怎么实现**：按番号查缓存→依次试两站→解析图集→渲染→写缓存。
- **边界与坑**：缓存不过期、解析依赖站点结构、图集无懒加载、失败提示弱。

**5.A.26 快捷键系统（连击键框架所在）**
- **做什么**：统一热键框架，录制式配置、冲突检测、输入框内失效。
- **怎么触发**：`bindListPageHotKey`（图片级需悬停）、详情页热键、`hotkey-panel` 配置。
- **怎么实现**：`HotkeyManager` 单例（register/record/unregister/judge/handleKeydown/isMac）；`parseHotkey` 修饰键序；`isDuplicateHotkey` 保存查重；图片级 `registerImageHotkey` 检查焦点非输入框 + `$currentImage` 非空。三组：图片级、全局、显示开关。
- **边界与坑**：图片级需悬停（易误判失灵）；默认 a/s 可能与站点冲突；未排除保留键（F5/Ctrl+W）；Mac 用 UA 判断；`isHotkeyFormat` 只认 ctrl/shift/alt。

**5.A.27 导航栏增强**
- **做什么**：JavDB 搜索类型下拉（7 项）+ 搜索词高亮；JavBus 加识图按钮。
- **怎么触发**：`NavBarPlugin` / `BusNavBarPlugin` 自动。
- **怎么实现**：`#jhs-search-type` 7 选项；`highlightKeyword` 加 `.highlight-red`；响应式 1023/1600 断点；Bus 侧仅加 `#search-img-btn` 绑 `ImageRecognitionPlugin.open()`。
- **边界与坑**：断点硬编码、高亮靠文本匹配、Bus 侧极薄。

**5.A.28 横切基础设施（layer 补丁 / CLog / 异常捕获 / Tooltip）**
- **做什么**：layer 关闭补丁（恢复页面 overflow）、可视化日志 CLog、全局异常捕获、通用 Tooltip。
- **怎么触发**：layer 开关自动、异常自动、`.js-tooltip`/`data-tip` 悬停。
- **怎么实现**：包装 `layer.close`（10ms 后数遮罩恢复 overflow）+ `setupEscClose`；`CLog` 四级、maxEntries 2000、lowZIndex 12345678/highZIndex 999999999；`window.error`/`unhandledrejection` 白名单过滤；Tooltip 四方向翻转、防抖 50ms、z-index 9999999999（全脚本最高）。
- **边界与坑**：覆盖 `unsafeWindow.layer` 全局副作用；CLog 早期日志 FIFO 丢弃；白名单字符串匹配；Tooltip 无键盘可达性。

**5.A.29 收藏演员与追更**
- **做什么**：同步 JavDB 收藏演员到本地并追踪新作。
- **怎么触发**：`TaskPlugin.checkFavoriteActress`（24h）+ 面板按钮；`FavoriteActressesPlugin` 展示。
- **怎么实现**：抓 `collection_actors`→`scrapeActorInfo` 递归分页→`addFavoriteActressList` 写 `favorite_actresses`（剥"(無碼)"）；`enableSaveActressCarInfo` 控制是否补抓演员名。
- **边界与坑**：需登录（未登录静默）、递归分页无深度上限、有无码靠文案、与黑名单可共存不提示、头像另配。

**5.A.30 详情页标签页与元信息**
- **做什么**：元信息面板链接改新标签页打开。
- **怎么触发**：`DetailPagePlugin` 自动。
- **怎么实现**：` $(".video-meta-panel a").attr("target","_blank")`；JavBus 用 `BusDetailPagePlugin`。
- **边界与坑**：硬编码 `.video-meta-panel`（JavBus 无）、不处理非 `a`、不拦截 `onclick`。

### 5.B V2 增量（阶段1 / 阶段2 / 第一梯队 / 跨站同步 / 第二梯队 A–D）

**5.B.1 P0 安全零件（阶段1）**
- **做什么**：导入白名单过滤 + 版本校验、导出剔除凭据；复制番号走 GM 通道；翻页上限可配。
- **怎么触发**：导入（本地文件/WebDAV）、导出、点复制番号图标、设置 `jhs_maxPage`。
- **怎么实现**：`getSafeDataKeys()`（L801，8 表白名单）/ `getCredentialKeys()`（L804）/ `importDataSafe()`（L807）/ `exportDataSafe()`（L829）/ `MIGRATION_MIN_VERSION="1.0.0"`（L840）；`@grant GM_setClipboard`（L77）；`maxPage` 读取。
- **边界与坑**：后台加固不change UI（用户曾反馈"无变化"属预期）；第二套 WebDAV 三键也在剔除名单；清空按钮保留原 `importData([])` 未被误替。

**5.B.2 六态标记（阶段2）**
- **做什么**：基地四态扩为六态，新增 🔎暂无资源 / ⏳待下载。
- **怎么触发**：详情页按钮、列表卡快捷按钮、鉴定记录编辑、热键。
- **怎么实现**：`Status_NO_RES`/`Status_WAIT_DOWN`（L97）；写入 switch（L402–433）；`TAG_STYLES`（L7152）；角标优先级（L7452）；详情页 `noResOne()`/`waitDownOne()`（L5222/L5235）。
- **边界与坑**：复用单一 `car_list[].status`（不建新 key）；按钮是"设为某态"语义、非 toggle（二次点不回滚）；色值 noRes `#7f7f7f` / waitDown `#e8ab39`。

**5.B.3 #8 番号规则屏蔽**
- **做什么**：按番号前缀隐藏卡片，打 `⛔规则屏蔽` 角标。
- **怎么触发**：设置面板「番号规则屏蔽」录入前缀→添加标签→保存。
- **怎么实现**：`codeRuleKey()`（L7233）/ `isCodeRuleBlocked()`（L7236）；`code_filter_rule_list` 存储；角标 `IS_RULE_FILTERED`（#8e44ad）；复用 addKeyword→addLabelTag。
- **边界与坑**：`showCodeRuleItem` 默认 NO（隐藏避免误伤）；角标优先级在六态之后、关键词之前，规则不覆盖六态标注。

**5.B.4 #7 人数染红**
- **做什么**：详情页评分"由N人评价"数字染红。
- **怎么触发**：评分区自动。
- **怎么实现**：`.highlight-red` span，CSS `color:red!important` + 加粗。
- **边界与坑**：静态通过；真机因 `document.hasFocus()` 无焦点未观察到（非 bug，需人工有焦点浏览器）。

**5.B.5 #2 番号跳转**
- **做什么**：卡片/详情页番号变可点胶囊链接，多模式跳转。
- **怎么触发**：左键主站 / Shift 次站 / FC2 自动 sukebei / 右键复制 / Ctrl·Meta 当前标签。
- **怎么实现**：`jvCreateLink()`（现 L1509）/ `jvFill()`（现 L1616）/ `jvOpen()`（现 L1575 区）/ `jvBindDelegates()`（现 L1650 区）/ `jvRescan()`（现 L1720 区）/ `jvIsFc2()`（现 L1610 区）；document 级事件委托（绑一次）+ 幂等 `data-jv-injected` + MutationObserver 重扫。批次二新增 `jvRefreshLocalIcons()`（设置加载后原地刷新本地 L 标记，修 T10 竞态，现 L1577 区）。
- **边界与坑**：按用户要求**去掉 Alt 查 115**；点过色写 sessionStorage `javmt_link_visited`；opener 用 `window.open` 不用 GM_openInTab（避旧 D4）；三色见 5.B.9。行号为批次二最终版（12120 行）近似定位，精确行号以源码为准。

**5.B.6 #9 双 WebDAV**
- **做什么**：第二套备份配置 + 独立按钮 + 独立目录。
- **怎么触发**：设置面板「第二份备份（WebDAV 2）」。
- **怎么实现**：`backupDataByWebDav(event,slot)` 等带 slot 参数；目录 `JHS-数据备份2`；`webDavUrl2`/`webDavUsername2`/`webDavPassword2`。
- **边界与坑**：已加入导出剔除名单防明文泄露；**自动同步未做**；实际写入未真机验（需真实凭据）。

**5.B.7 #1 五新站适配**
- **做什么**：以纯增量 Shim 接入 javday/jav321/javranking/fd2ppv/fc2db.net 五站。
- **怎么触发**：按 URL 自动匹配。
- **怎么实现**：`SITE_ADAPTERS`（L172–215）/ `activeAdapter`（L216）/ `isNewSite`（L217）；`siteExtractCode()`（L162–170）FC2 三形态 + 通用兜底（loose 正则兼容单字母前缀如 `V-008`）。
- **边界与坑**：既有 javdb/javbus 一行不动；fc2db/fd2ppv 番号从 URL 数字提取为 `FC2-PPV-<n>`；真域名是 `.app` 非 `.tv`（javday）；新增一站是完整 8 类改点工程。

**5.B.8 五站详情页修复 + 锚点/按钮精调**
- **做什么**：修详情页按钮挂载缺口、精确化锚点、缩小按钮组。
- **怎么触发**：详情页自动。
- **怎么实现**：新站按钮分支（L5082）+ `highlightMagnetPlugin = isNewSite ? null : …`（L5113）判空；各 adapter `detailBtnAnchor` 精确化（移除 `[class*=title]`/`.entry-title` 与 `body.prepend`）；六态 + 四辅助按钮统一高 28px/字号 12px、外层 `space-between`。
- **边界与坑**：修前 console 报 `doFilterMagnet` undefined + `rightClick` 无有效 targetSelector 致按钮×0；jav321 曾被宽泛锚点插进播放器 `vjs-menu-title`（不可见），改精确锚点后真机确认合理。

**5.B.9 链接美化 + 状态图标 + 联动**
- **做什么**：链接改「🔗+番号+状态图标」胶囊；状态图标按六态取；`data-jv-status` + 全局 `window.__jvStatusMap` 供联动。
- **怎么触发**：自动。
- **怎么实现**：`jvCreateLink()`（L1463–1487）；`jvApplyColor()`（L1458，8 位色截前 7 + `1F` 透明度）；`JV_STATE_ICONS`（L1456）/ `jvStateIcon()`（L1457）/ `jvStatusFromTag()`（L1499）；已观看图标 🔍→🎬（15 处，状态值/快捷键/颜色不变）。
- **边界与坑**：三色 `#236ED0FF`（未点）/`#424F5FFF`（点过）/`#2A7B5FFF`（查重命中，优先于点过）；无态 ⚪；状态从角标反查不重复判定。

**5.B.10 番号白名单识别层**
- **做什么**：异常番号（FC2/maker/amateur）抽取兜底。
- **怎么触发**：空番号卡片自动（正常取号路径为空才抽）。
- **怎么实现**：`JV_CODE_PATTERNS`（L1571–1576）/ `jvExtractCarCode()`（L1579–1597）；`window.__jvCarCode`。
- **边界与坑**：不改正常取号路径，只在兜底时介入。

**5.B.11 数字前缀变体 58 表（番号归一）**
- **做什么**：全角折叠/日期剥离/FC2 族/剥前导数字归一，供去重与 B 键比较。
- **怎么触发**：去重与排序时。
- **怎么实现**：`JV_CODE_PREFIX_ROWS`（L1598–1614）/ `jvCarCodeKey()`（L1632）/ `jvCarCodeVariants()`（L1646）；`jv_enableCarCodeNormalize`（localStorage，默认开，L1622）。
- **边界与坑**：接入 `checkDuplicateCarNumbers` 两处 + B 键去重；`SHH`→`116SHH` 归一；关闭归一则退化为小写比对。

**5.B.12 封面换源**
- **做什么**：主图加载失败时按备用链换源，最后 GM blob 兜底。
- **怎么触发**：图片 `error` 事件自动。
- **怎么实现**：`jvCoverFallbackUrl()`（L1662）/ `jvCoverFallbackChain()`（L1671）/ `jvFetchImageBlob()`（L1683）/ `jvAttachCardCover()`（L1704）；设置项 `coverFallbackChain`（文本域，默认空，`${code}` 占位）。
- **边界与坑**：无备用地址不做换源（避免无意义重试）；首版 `__jvCoverSettings` 死配置已修为三段闭环。

**5.B.13 排序 B 键（跨页人数降序）**
- **做什么**：javdb 近 N 页汇总→番号去重→评价人数降序→截断 + DOM 节点移动。
- **怎么触发**：`#jv-resort-btn`（仅 javdb，A 键旁）。
- **怎么实现**：`jvResortConfig()`（L1727）/ `jvResortPageUrl()`（L1754）/ `jvResortParse()`；每批并发；用 `jvCarCodeKey` 去重、保存 DOM 节点 `appendChild` 移动。原参考脚本 javdb 重排序只有源码硬编码 6 参数、无 UI；**批次F将 6 参数全部暴露为设置面板控件（🌐外部网站页）**：`resortMaxPages`（抓取页数，默认 9/上限 20）、`resortDisplayCount`（显示条数，默认 100/上限 500）、`resortStartPage`（起始页，默认 2）、`resortBatchSize`（每批并发页数，默认 3）、`resortPeoplePattern`（评价人数正则，默认 `由\s*(\d+)\s*人`，映射参考脚本 peoplePattern）、`resortPageParam`（URL 页码参数名，默认 `page`，映射 pagePattern）。`jvResortConfig()` 读这 6 项并对人数正则 try/catch 非法回落默认（`__jvResortPeopleRe`）；`jvResortPageUrl(base,page,pageParam)` 第 3 参缺省回落 `page`（兼容旧纯函数门）；抓取循环用 `cfg.startPage`/`cfg.batchSize`。
- **边界与坑**：所有参数默认值 = 原硬编码行为，零回归；参考脚本的"跳页数 maxPageOffset+1"与"curPage 起始基准"在 V2 方案里已由"直接抓 startPage..maxPages"取代，未引入独立控件。避旧 D2——移动节点非克隆、不 `.empty()`；**B 键降序 bug 修复**：`window.__jvResorting` 设 / `if(__jvResorting) return` / finally 300ms 清除，防 MutationObserver→`sortItems`（按 date）覆盖人数降序；A 键逻辑不动。

**5.B.14 跨站状态同步（GM delta 通道）**
- **做什么**：一站点标注番号状态后，其他站点同番号自动同步。
- **怎么触发**：写端 car_list 变更自动广播；监听端自动合并。
- **怎么实现**：`V2-SYNC-COMBO` 区块（L1974–2145）：`jvMergeStatus`/`jvCarListToMap`/`jvMapToDelta`/`jvApplyDeltaToList`/`jvSyncFlushWrite`/`jvSyncOnRemote`/`jvSyncStartup`；`setItem_fn` 包装（L2076）；`GM_setValue`/`GM_addValueChangeListener`。
- **边界与坑**：`JV_SYNC_DELTA_KEY='jv_sync_delta'`、`JV_SYNC_CONFLICT_MS=60000`；近窗优先级、远窗 LWW；500ms 防抖 + seed 不广播 + 防回环；**无法自动化多站真机验**（需多站登录态 + 多标签页）。

**5.B.15 可自定义连击键**
- **做什么**：5 个连击序列触发动作（重扫/复制番号/主站打开/复制磁力/复制 Ed2k）。
- **怎么触发**：设置面板 hotkey-panel 录入；页面依次按两键（500ms 窗口）。
- **怎么实现**：`JV_COMBO_KEYS`（L2082）/ `JvKeysEvent`（L2091）/ `jvComboBus`（L2111）/ `jvComboActions()`（L2113）/ `jvComboStart()`（L2122）；原生 keypress + `isTypingTarget` 屏蔽输入框 + endsWith 匹配 + 消费清空；专用 class `jv-combo-input` 跳过单键通用绑定。
- **边界与坑**：默认 ss/ww/ee/aa/qq（可改）；输入框内按键为录入序列（Backspace 退格/Esc·Delete 清空）；收编原 proto 双击检测器（默认 ss→rescan）避免双消费；录入后待用户真机复验触发。

**5.B.16 五站巡检两 bug 修复**
- **做什么**：`JhsError is not defined` 与 `matchMovieList of undefined` 两个 console 报错降级。
- **怎么触发**：fc2db/javday 空番号卡、javranking/fd2ppv 未注册 115 插件时。
- **怎么实现**：空番号兜底改 `clog.warn`+`carNum2=""`；115 插件调用改 `getBean("WangPan115MatchPlugin")` 判空；死链门加 W-17~W-20 新站符号可解析性检查防复发。
- **边界与坑**：修前中断该卡注入致 jv-link 少于卡片数（少的是无番号广告/占位卡，属预期）。

**5.B.17 §9 Sukebei 第 6 站接入（批次A）**
- **做什么**：把 `sukebei.nyaa.si` 作为第 6 站接入六态体系。
- **怎么触发**：访问 sukebei 列表/详情页自动。
- **怎么实现**：`@match` L21；SITE_ADAPTERS 第 6 adapter（L208–214，选择器 `.torrent-list tbody tr`/`td:nth-child(2)`）；`sukebeiStyle`（L238–245）；`detailBtnAnchor=.panel-heading .panel-title`、`navSelector=.navbar-header`。
- **边界与坑**：`coverImgSelector` 用合法但不命中的 `.jv-sukebei-no-cover` 避 `querySelectorAll('')` 抛错；角标宿主 `td:nth-child(2)` 加 `position:relative` 防绝对定位角标飘顶；`parseSukebei` 选择器与实际 DOM 完全吻合无需改解析。

**5.B.18 §9.5 新站设置/鉴定记录入口（批次A）**
- **做什么**：六个非基地站导航栏挂「设置」「鉴定记录」两个克制按钮。
- **怎么触发**：新站列表/详情页自动挂载，点击打开弹层。
- **怎么实现**：6 adapter 补 `navSelector`（fc2dbNet=`#desktop-nav-container`/javday=`.path_bar`/jav321=`.navbar-right`/javranking=`.site-header__inner`/fd2ppv=`#mainHeader .tools-top`/sukebei=`.navbar-header`）；`newSiteEntryStyle`（L262–274）+ `jvEnsureNewSiteEntries()`（L278–297，幂等 + loopDetector）；`$(document)` 级点击委托兜底。
- **边界与坑**：按钮 height28/min-width62/font12、设置 bg `#6e685e`/鉴定 bg `#b68625`；找不到锚点退到右上角 small 悬浮；**居中修复**：bootstrap navbar 50px 固定高、logo 为 float 行盒，`vertical-align`/`height:100%` 无效，改用对称透明 `padding-top/bottom:11px`+`box-sizing:content-box`（L244）使按钮组撑到导航栏同高自然居中（CSS 探针实测 cy 14→25）；javdb 两入口一行未动（红线）。

**5.B.19 §4 EMBY 单源查重（批次B）**
- **做什么**：按番号查 EMBY 是否入库（单源最小移植）。
- **怎么触发**：与 §7 联动自动（需 embyEnable 开）。
- **怎么实现**：`V2-EMBY-DUP` 区块（L2147–2257）：`jvEmbyCfg()`/`jvEmbyQuery()`/`jvEmbyHit()`/`jvCheckEmby()`/`jvMapLimit()`；`gmHttp.get(root+seg, query, headers)`；seg=`embyApiPath==="/Items"?"/Items":"/emby/Items"`；仅 apiKey 真值带 `X-Emby-Token`。
- **边界与坑**：**网络走 `window.gmHttp.get` GM 通道避 CORS/preflight**；番号归一复用 `window.__jvCarCode.key`；连不上 catch→`clog.warn` 返回 null 哨兵静默跳过；115 插件原样不动不验；API 密钥运行时由用户在设置面板填、不写码/日志/文档。

**5.B.20 §5/§7 全站查重 + 命中高亮（批次B）**
- **做什么**：列表卡整轮批量查 EMBY，命中卡片描边高亮。
- **怎么触发**：列表页自动（需 `embyEnable` + `enableEmbyHighlight` 双开）。
- **怎么实现**：`filterMovieList` 门控（L7416）+ 收集 `{el,code}`（L7482）+ 批量查（L7488–7505，并发 `checkConcurrencyCount`）；高亮三件套 `jvOutlineCard()`/`jvClearOutline()`/`jvApplyHighlight()`（L2208/L2217/L2230）：`data-jv-outline` 幂等标记 + 原 outline 备份/还原 + `setProperty(...,"important")`。
- **边界与坑**：默认高亮**命中**（与 Jellyfin findCode 默认相反）；`reverseEmphasis` 反转为高亮未命中；任一查重返回 null（EMBY 不可用）→`hitSet=null` 整轮跳过不动任何卡片；不搬四源 🎯/✅ 角标（用户已定单源）。
- **2026-11-25 增补 DISP-01（恢复 Jellyfin 命中显示，用户拍板方案B）**：查重命中除卡片描边外，**番号链接本身也变色并挂可点播放图标**——链接用 `jvLinkEmbyColor`（默认 `#05b010`，🌐外部网站页可自定义），右侧幂等追加 `svg.jv-svg` 绿色 Emby 菱形图标；点图标直达 `${serverUrl}/web/index.html#!/item?id=<Id>&serverId=<ServerId>`（Emby 播放页语义），Ctrl+点击新标签。新函数：`jvCheckEmbyItem(code,settings)`（返回 `{id,serverId,root,url}`；未命中 null、网络异常 undefined，供"一次请求同时得命中与播放信息"）、`jvEmbyMark(a,item,cfg)`（`data-jv-emby="1"` 标记 + 着色 + 幂等挂图标）。接线三处：`jvCreateLink`（新建即着色）、列表批量查重（`jvMapLimit(jvCheckEmbyItem)` → 命中集合 + 逐卡 `jvEmbyMark`）、详情页 `createMenuBtn`（异步查一次）。**`jvCheckEmby` 的 true/false/null 契约未改**（静态门硬断言）。`jvBindDelegates` 点击时不再用已访问色覆盖 emby 命中色（`data-jv-emby` 守卫）。已知限制：`jvRefreshLocalIcons()` 不主动补图标（需下轮重扫/翻页）；图标 URL 命中时缓存，改 EMBY 地址需刷新页面。

**5.B.21 §6 批量标已下载（批次B）**
- **做什么**：查重命中项一次性标 hasDown。
- **怎么触发**：设置面板「💾数据备份」区「查重命中批量标为已下载」按钮。
- **怎么实现**：`markDupHasDownBtn`（L8170）+ 绑定（L8536）+ `markDupHasDown()`（L8686–8727）+ `jvBuildHasDownRecords()`（L2245）；扫 `.jv-link[data-jv-code]`→逐个 `jvCheckEmby`→命中 map 成 `{carNum,url,actionType:'hasDown'}`→**一次 `saveCarList`（一次广播）**。
- **边界与坑**：依赖 `embyEnable=YES`；未启用/无番号/EMBY 不可用/零命中都只提示不改数据；**不照搬归档逐条 N 次写**（避免 N 次广播）；验后用户数据须还原。

**5.B.22 新站设置弹层 CoverButtonPlugin 判空修复（批次B）**
- **做什么**：新站没注册 CoverButtonPlugin 时设置弹层不崩。
- **怎么触发**：新站点「设置」。
- **怎么实现**：`openSettingDialog`（L8187）`const coverButtonPlugin = getBean("CoverButtonPlugin") || {5 个空 svg}` + `cbp && cbp.enableSvgBtn()`。
- **边界与坑**：修前抛 `Cannot read properties of undefined (reading 'screenSvg')` 致弹层打不开；javdb/javbus 有真实插件走原路径（红线不碰）。

**5.B.23 §1 改名去品牌（批次C）**
- **做什么**：metadata 改 `JAV-MultiTag`/1.0.0，可见文案去 JHS。
- **怎么触发**：全局。
- **怎么实现**：metadata L2–6/L82–83；DB 实例 `name:"JAV-MultiTag"`（L343）；横幅 `title.textContent="JAV-MultiTag V1.0.0"`；导入按钮文案。
- **边界与坑**：**新旧 JAV-JHS 并存会重复注入按钮，装新版须禁用/删旧脚本**；TM 视改名为新脚本，会重新走 DB 迁移。

**5.B.24 §S 番号跳转配置补全（批次C，方案一固定表单）**
- **做什么**：3 跳转 URL 模板 + 3 颜色 + 发行日期开关，共用 JHS 三 class 零改显示样式。
- **怎么触发**：设置面板「🌐外部网站」面板。
- **怎么实现**：模板控件（L8170，3 文本 + 3 颜色 + 1 复选）；`jvLinkCfg()`（L1438–1455）/ `jvLoadLinkSetting()`（L1435）；`loadForm`/`saveForm`（L8208/L8591）；EE openSite（L2117）改走 `jvLinkCfg`+`jvFill`。
- **边界与坑**：三优先级 `window.jvLinkCfgOverride > setting(settingObj) > 硬编码`；保存后 `jvLoadLinkSetting().then(jvRescan)` 免刷新生效；**模板内按字面写 `${code}` 即可**——`jvFill()` 用 `String(tpl).replace(/\$\{code\}/g, ...)` 做安全替换，不会把模板当 JS 模板字符串求值，真机已证伪"必须写 `\${code}`"的旧警告（NEW-03 文档修正，2026-11-25）；颜色输入只接受 6 位、内部 8 位带 alpha 截前 7；hover 简版与完整对话框共用同批 id，刻意不重复搬入完整对话框（避免重复 id/回填错位，保留 hover 唯一入口）。

**5.B.25 §8 Sukebei 发行日期（批次C）**
- **做什么**：Sukebei 列表按番号查 avbase 发行日期，渲染 `📅 日期 (AVBase)`。
- **怎么触发**：仅 sukebei + 开关开。
- **怎么实现**：`V2-RELEASE-DATE` 区块（批次二最终版约 L2381–2490）：`jvParseReleaseDate()`（双正则 `/works/date/YYYY-MM-DD` 优先、`YYYY/MM/DD` 回落）/`jvQueryReleaseDate()`（变体回退 `__jvCarCode.variants`）/`jvRenderReleaseDate()`（幂等 `data-jv-release-date-done`）；缓存键 `jv_release_date_cache`（localStorage JSON）；挂点 filterMovieList（现约 L7563 门禁：`jvCfgTruthy(enableReleaseDateQuery)` + hostname/adapter 双判）。**批次二 T8 修复**：新增兜底 `jvRescanReleaseDates()`（设置加载后独立扫卡片补渲染，修复 `releasePairs` 空导致 0 请求），已挂启动链 `jvLoadLinkSetting().then(...)`。
- **边界与坑**：`enableReleaseDateQuery` 默认 NO；查不到返回 null 不写缓存、不影响其他功能；异常静默；端到端命中率依赖 avbase 外网 + TM 跨域确认（解析/缓存由 `verify_tierc_pure` 覆盖）。**批次F新增 `enableReleaseCache` 开关（默认 YES/启用）**：取消勾选后 `jvQueryReleaseDate()` 跳过读/写缓存、每次实时查 avbase；空配置/沙盒环境 typeof guard 回落为"启用"，保证既有缓存行为与纯函数门不回归。

**5.B.26 §2 DB 迁移（批次D）**
- **做什么**：IndexedDB 库 `JAV-JHS` → `JAV-MultiTag` 幂等迁移，旧库只读保留可回退。
- **怎么触发**：启动 IIFE 最先自动 `await jvMigrateDb()`。
- **怎么实现**：`V2-DB-MIGRATE` 区块（L2317–2374）：`jvDbValueCount()`/`jvDbSnapshotHasAny()`/`jvDbShouldMigrate()`/`jvMigrateDb()`；9 表清单（L2322）；幂等标记 `jv_db_migrated_v1`（L2323）；`legacyForage` 只读旧库（L348）。
- **边界与坑**：三分支（已标记→否 / 新库有数据→不覆盖 / 新库空+旧库有数据→搬）；localStorage 标记按源隔离（每域名各迁一次）；先搬后验计数 + clog 日志；异常 try/catch 静默；**真机未自动写、仅引导用户核对计数**（涉及真实库）。

**5.B.27 批次F 设置补全（重排序参数 / 磁力配色 / 发行日期缓存开关 / Jellyfin 设置核实）**
- **做什么**：把此前"有逻辑无 UI / 硬编码"的几项配置补齐设置界面，用户后续调整不必改代码。
- **怎么触发**：设置面板 🌐外部网站页新增控件，保存后刷新生效。
- **怎么实现**：① 重排序 6 参数（`resortMaxPages`/`resortDisplayCount`/`resortStartPage`/`resortBatchSize`/`resortPeoplePattern`/`resortPageParam`）见 5.B.13；② 磁力独立配色 `jvMagnetColor`（`type=color`，默认 `#0369a1`）——`jvMagnetColor()` 同步读 `__jvLinkSettingCache`，消费点 4 处：详情页 `handleMagnets` 磁力 `<a>`、评论磁力/ed2k、MagnetHub 磁力标题；③ 发行日期缓存开关 `enableReleaseCache`（默认 YES）见 5.B.25；④ Jellyfin（EMBY）核实：EMBY 7 项控件已齐，`triggerOnload`/`isEmby` 在 V2 单 EMBY 源方案里无对应逻辑、未新增假开关，`enableClog` 已有 UI。
- **边界与坑**：所有新参数默认值 = 原硬编码行为，零回归；`jvMagnetColor`/发行日期缓存均对空配置回落默认，兼容沙盒与纯函数门；本批为纯 UI/配置暴露，未改六态/红线与点击语义。

**5.B.28 批次G 本地番号清单查重 + 本地L标记（localCode / forceShowLocalBtn）**
- **做什么**：把 Jellyfin 番号过滤脚本的两项能力迁入 V2——① 用户维护一份"本地已有番号"清单，脚本据此在番号链接上打一个本地 L 标记（表示"我本地有这个片"）；② `forceShowLocalBtn` 控制即使该番号已有别的状态图标，也强制显示本地 L。
- **怎么触发**：设置面板 🌐外部网站页新增三项——`localCodeEnable`（开关，默认 NO）、`localCodeList`（textarea，一行/逗号/分号/空白均可分隔）、`forceShowLocalBtn`（开关，默认 NO）。保存后刷新生效。清单命中且（无明确六态 或 开启 force）时，番号链接后出现蓝色 `L` 圆标、链接用 `jvLinkExistColor`（查重命中色）着色。
- **怎么实现**：新增独立同步索引 `jvBuildLocalCodeIndex()`（L1508，从 `__jvLinkSettingCache` 读配置，清单按 `[,;\s]\s*` 切分、每项经 `jvCarCodeKey` 正规化入 `Set` 去重）与命中判定 `jvLocalCodeHit(code,status)`（L1527，未 enable/空集/未命中返回 false，`return status ? !!force : true`）。`jvCreateLink()`（L1469）内同步计算 `localHit`、命中改色并追加 `<span class="jv-local-icon">L</span>`（CSS `#243fbf` 白字圆角 14×14）。索引在保存与启动两处 `jvLoadLinkSetting().then()` 后重建。**关键解耦**：全部新逻辑放在 `jvCreateLink` 定义之后、`jvLoadLinkSetting` 内部零改动——避开 tierc_pure（缓存→jvCreateLink）与 tier1_pure（JV_CODE_PATTERNS→gmHttp）两个纯函数抽取区。
- **边界与坑**：L 标记是第七种通道，独立于六态体系（不改 `JV_STATE_ICONS`/`jvStatusFromTag` 优先级链）；`forceShowLocalBtn` 依赖 `localCodeEnable` 且仍需清单命中（忠实 Jellyfin orCondition 语义）；清单正规化复用 `jvCarCodeKey`（fc2-数字/前导数字剥离/大写），Set 去重比 Jellyfin 原实现的非去重更稳；异常 try/catch 静默回落 false；UI 呈现待用户重装后目测（未跑真机写）。

**5.B.29 批次H EE语义改造 + 同名标签打开 + 可配置化（openLinkInSameTab / renderLinks / 修饰键 / FC2正则 / 连击窗口）**
- **做什么**：按用户拍板纠正番号跳转的两处语义——① `ee` 连击从"直接打开主站"改为"只渲染可点链接、点击才跳"（恢复 V0.02 习惯），"直接打开主站"改绑到独立连击键 `oo`；② 番号跳转默认改为**同名标签打开**（同一站点所有番号共用一个标签依次替换），不再每点一次开一个新标签；③ 鼠标修饰键→站点分支、FC2 番号判定正则、连击 500ms 窗口三项由硬编码改为可配置。
- **怎么触发**：设置面板 ⌨快捷键页连击控件——`ee`=渲染可点链接（点击番号才跳）、`oo`=直接打开主站，均可自定义；🌐外部网站页新增 5 项：`openLinkInSameTab`（开关，默认**开启**以纠偏旧 `_blank`）、`selfModKey`（select，默认 ctrl=当前页）、`secondaryModKey`（select，默认 shift=次站）、`fc2CodePattern`（text，默认 `^fc2[-_]?ppv|^fc2-`）、`comboIntervalMs`（number，默认 500ms）。保存后刷新生效。
- **怎么实现**：`JV_COMBO_KEYS`（6 键）新增 `comboRenderLinksHotKey`（默认 ee，动作 `renderLinks`=调 `jvRescan` 渲染），`comboOpenSiteHotKey` 默认 ee→oo；`renderLinks` 为追加第 6 项、原 5 动作名全保留。同名标签：`jvCfgTruthy()` 统一判真、`jvOpenTarget(url,cfg)` 在开关开启时 `return new URL(url).origin`（按 origin 复用），`jvOpen()` 据此定 target（self 仍 `_self`），openSite 连击动作改走 `jvOpen(c,cfg,'main')`。可配置：`jvModPressed(e,name)` 支持 shift/alt/meta/ctrl，`jvBindDelegates` click 分支读 `cfg.selfModKey`/`cfg.secondaryModKey`，`jvIsFc2(code,cfg)` 用可配置正则（非法回落默认），`jvComboBus.interval` 读 `cfg.comboIntervalMs`（保留 `new JvKeysEvent` 构造行前缀）。
- **边界与坑**：全部新增字段默认值=原硬编码行为（零回归）；`openLinkInSameTab` 默认 true 是刻意纠偏——旧 `_blank` 每点开新标签被用户认定为"放线错了"。同名标签按 **origin** 复用（非按番号），同一站点所有番号共用 1 标签依次替换；Ctrl 修饰键仍强制当前页分支绕过复用。EE 键位与 openSite 键位均由 E 批次的动态「功能→键位」对照表实时反映，改键后无需改表。改的是核心跳转链路，静态门已覆盖结构与纯函数，但**同名标签/EE 键位实际浏览器效果需用户重装后真机确认**。

---

## 6. 数据与存储

### 6.1 存储分层

| 层 | 介质 | 内容 | 说明 |
| --- | --- | --- | --- |
| 主数据 | IndexedDB（localforage，库 `JAV-MultiTag`/store `appData`/version 1） | 9 表 | 强制 INDEXEDDB；批次D 由 `JAV-JHS` 迁移而来 |
| 旧库（只读） | IndexedDB（库 `JAV-JHS`） | 迁移前 9 表 | `legacyForage` 只读，永久保留供回退 |
| 配置/缓存 | localStorage（`jhs_*` / `javmt_*` / `jv_*` 键） | 约 23+ 个键 | 见 6.3 |
| 头像库 | 独立 IndexedDB `filetreeStore` | Gfriends 头像 | 需预先导入，不随主数据备份 |

### 6.2 9 张主数据表

`car_list`（六态主表）/ `filter_keyword_title` / `filter_keyword_review` / `code_filter_rule_list`（番号规则屏蔽）/ `setting` / `blacklist`（演员/标签）/ `blacklist_car_list`（派生番号）/ `favorite_actresses` / `highlighted_tags`。权威清单见 `getSafeDataKeys()`（L801）与 `JV_DB_KEYS`（L2322）。

### 6.3 关键 localStorage 键（节选）

| 键 | 含义 |
| --- | --- |
| `javmt_link_visited` | 番号链接点过色（会话级） |
| `jhs_maxPage` | 翻页上限（1–60） |
| `jv_enableCarCodeNormalize` | 番号归一开关（默认开） |
| `jv_release_date_cache` | 发行日期缓存 JSON |
| `jv_db_migrated_v1` | DB 迁移幂等标记（按源隔离） |
| `jhs_dmm_video` / `jhs_translate` / `jhs_screenShot` / `jhs_actress_info` / `jhs_score_info` / `jhs_other_site` | 各类缓存（清缓存面板可见） |
| `jhs_sortMethod` / `jhs_foldCategory` / `jhs_jdsignature` / `jhs_magnetHub_selectedEngine` | 排序/折叠/签名/引擎选择 |

### 6.4 读写时机与缓存/清理

- **写入**：统一经 `setItem_fn`（清内存缓存 + `forage.setItem`），跨站同步包装在其后追加 `jvSyncOnWrite`。
- **失效**：`window.refresh()` 广播 `jhs-channel`，接收端清 4 个内存缓存字段并重跑过滤/表格/新作品角标。
- **导入/导出**：`exportData` 9 表全量 JSON；`importData`（**先 clear 再写，破坏性**）；V2 增 `importDataSafe`/`exportDataSafe`（白名单 + 剔凭据）。
- **清理面板**（`cache-panel`）：6 项可见缓存，只清 localStorage 不动 localforage。

---

## 7. 网络层

### 7.1 统一网络封装 `gmHttp`

- `gmHttp`（L1803 起）：`get(url, params={}, headers={}, noRedirect)` → `gmRequest`（GM_xmlhttpRequest）；params 用 `URLSearchParams` 拼 query，headers 原样透传（EMBY 的 `X-Emby-Token` 由此注入）。
- 成功 2xx：responseText 先 `JSON.parse` 失败则原文；非 2xx `clog.error("请求失败,状态码:", status, url)`（**url 不含 token，安全**）。
- 超时 5000ms / 重试 3 次（`utils.retry` 对 `"Just a moment"`/重定向/404/`"已過期"` 不重试）；`noRedirect` 劫持判定；`downloadFileInChunks`（1MiB 分块、仅文本）。

### 7.2 并发与队列

- `AsyncQueue`（串行队列）用于写库 / 站源检测 / 设置缓存；`limitConcurrency` 手写池用于定时任务（并发 2）；`jvMapLimit`（批次B，带上限的并发 map）用于 EMBY 查重与发行日期。

### 7.3 跨域与权限

- `@connect` 覆盖各大第三方站 + `127.0.0.1` + `*` + 两个翻译域名（`translate-pa.googleapis.com`、`translate.googleapis.com`，批次二 NEW-02 补）。**TM 跨域确认弹窗**：局域网 `192.168.x` 或新域名首次请求会弹确认（`Request was blocked by the user`），需用户点"允许"；`127.0.0.1` 为白名单可直接用。
- **翻译请求（批次二 NEW-02 已彻底修复）**：标题翻译改为专用 `GM_xmlhttpRequest`（`jvGmGetText`），不再裸 fetch、不再硬编码 key；未配置 `translateApiKey` 时降级到免 key 的 `translate.googleapis.com/translate_a/single`。以图识图 Imgur 上传仍用原生 fetch。

### 7.4 外部 API 一览

EMBY `/emby/Items`（查重）、avbase `/works?q=`（发行日期）、JavDB 私有 API（评论/相关/热播/Top250）、DMM 预告片 API、迅雷字幕 API、Google translate API、Imgur 上传、Google Lens/Yandex 识图、115 离线接口、WebDAV（PROPFIND/PUT/GET/DELETE）、第三方站源 9 站。

---

## 8. 完整设置项清单

章节标题按规范用「设置项」。设置面板共 **7** 页：💾数据备份 / ⚙️基础配置 / 🚫屏蔽配置 / 📋定时任务 / 🌐外部网站 / ⌨️快捷键配置 / 🧹清理缓存（第 8 页「💵打赏作者」已于 2026-11-25 按 BRAND-01 整块移除，见 notes/024）。下表列 V2 相关与常用项（基地 80 项完整继承、零删除零改名，扣除此打赏页）。

| 设置项 | 类型 | 默认值 | 含义 | 相关代码 |
| --- | --- | --- | --- | --- |
| `embyEnable` | checkbox | NO | 启用 EMBY 查重总开关 | 5.B.19 |
| `embyServerUrl` | text | `http://127.0.0.1:8096` | EMBY 服务器根地址 | 5.B.19 |
| `embyApiKey` | password | 空 | API 密钥（运行时填，不落盘） | 5.B.19 |
| `embyApiPath` | select | `/emby/Items` | 反代去前缀时选 `/Items` | 5.B.19 |
| `enableEmbyHighlight` | checkbox | NO | 高亮查重命中卡片（与 embyEnable 双开才查） | 5.B.20 |
| `emphasisOutlineStyle` | text | `2px solid red` | 命中描边 CSS outline | 5.B.20 |
| `reverseEmphasis` | checkbox | NO | 反转为高亮未命中 | 5.B.20 |
| `checkConcurrencyCount` | number | 2 | 查重/发行日期并发上限 | 5.B.20/25 |
| `markDupHasDownBtn` | button | — | 命中项批量标 hasDown（一次写库） | 5.B.21 |
| `jvLinkOpenSite` | text | `https://www.javbus.com/${code}` | 主站跳转模板 | 5.B.24 |
| `jvLinkSecondarySite` | text | `https://javdb.com/search?q=${code}` | 次站（Shift）模板 | 5.B.24 |
| `jvLinkFc2Site` | text | `https://sukebei.nyaa.si/user/offkab?q=${code}` | FC2 番号模板 | 5.B.24 |
| `jvLinkColor` | color | `#236ED0FF` | 未点色 | 5.B.24 |
| `jvLinkVisitedColor` | color | `#424F5FFF` | 点过色 | 5.B.24 |
| `jvLinkExistColor` | color | `#2A7B5FFF` | 查重命中色（优先点过色） | 5.B.24 |
| `enableReleaseDateQuery` | checkbox | NO | Sukebei 发行日期查询（默认关） | 5.B.25 |
| `enableReleaseCache` | checkbox | YES | 发行日期缓存复用（关则实时查 avbase） | 5.B.25/27 |
| `jvMagnetColor` | color | `#0369a1` | 磁力/ed2k 链接独立配色 | 5.B.27 |
| `jvLinkEmbyColor` | color | `#05b010` | EMBY 已入库番号链接配色（命中后右侧出现可点绿色 Emby 图标） | 5.B.20/24 |
| `resortMaxPages` | number | 9 | 排序B键抓取页数（上限 20） | 5.B.13/27 |
| `resortDisplayCount` | number | 100 | 排序B键显示条数（上限 500） | 5.B.13/27 |
| `resortStartPage` | number | 2 | 排序B键起始页 | 5.B.13/27 |
| `resortBatchSize` | number | 3 | 排序B键每批并发页数 | 5.B.13/27 |
| `resortPeoplePattern` | text | `由\s*(\d+)\s*人` | 排序B键评价人数正则 | 5.B.13/27 |
| `resortPageParam` | text | `page` | 排序B键 URL 页码参数名 | 5.B.13/27 |
| `localCodeEnable` | checkbox | NO | 本地番号清单查重总开关 | 5.B.28 |
| `localCodeList` | textarea | 空 | 本地已有番号清单（`[,;\s]` 分隔，正规化去重） | 5.B.28 |
| `forceShowLocalBtn` | checkbox | NO | 有其他状态图标时仍显示本地 L 标记 | 5.B.28 |
| `openLinkInSameTab` | checkbox | YES | 番号跳转按站点 origin 复用同名标签（默认开启纠偏旧 _blank） | 5.B.29 |
| `selfModKey` | select | ctrl | 当前页打开的修饰键（ctrl/meta） | 5.B.29 |
| `secondaryModKey` | select | shift | 次站打开的修饰键（shift/alt/ctrl/meta） | 5.B.29 |
| `fc2CodePattern` | text | `^fc2[-_]?ppv\|^fc2-` | FC2 番号判定正则（非法回落默认） | 5.B.29 |
| `comboIntervalMs` | number | 500 | 连击识别窗口毫秒（默认 500） | 5.B.29 |
| ~~`showCodeRuleItem`~~ | — | — | **无控件**：全文仅 3 次只读（L7717 读两次、L7757 判一次），面板不存在该开关（文档口径更正，见 notes/014 五增） | 5.B.3 |
| `code_filter_rule_list` | tags | 空 | 番号前缀屏蔽规则；**仅作 storage key**（L348/L777/L780/L826/L2584） | 5.B.3 |
| `coverFallbackChain` | textarea | 空 | 封面换源链（`${code}` 占位） | 5.B.12 |
| `comboRescanHotKey` 等 5 项 | text | ss/ww/ee/aa/qq | 连击序列 | 5.B.15 |
| `webDavUrl2`/`Username2`/`Password2` | text | 空 | 第二套 WebDAV | 5.B.6 |
| `enableClog` | checkbox | — | CLog 显隐 | 5.A.28 |
| `translateTitle` | checkbox | YES | 标题翻译；**位于 `simpleSetting()` 迷你悬浮面板（L8553），不属于 7 页签** | 5.A.23 |
| `enableLoadOtherSite` | checkbox | YES | 第三方站源检测 | 5.A.24 |
| `enableLoadScreenShot` | checkbox | YES | 缩略图抓取 | 5.A.25 |
| `enableLoadActressInfo` | checkbox | YES | 演员信息增强 | 5.A.19 |
| `hoverBigImg` | checkbox | NO | hover 放大缩略图 | 5.A.3 |
| `enable115Match` | checkbox | NO | 115 网盘匹配 | 5.A.20 |
| `showNoResourceItem`/`showWaitDownItem` | checkbox | YES | 两新增态角标显隐 | 5.B.2 |
| ⚠️ `window.jvLinkCfgOverride` | JS 对象 | 无 | 高级跳转覆盖（override>setting>默认），需懂 JS | 5.B.24 |

> localStorage 非面板项：`jhs_maxPage`(60)、`jv_enableCarCodeNormalize`(开)、`jv_db_migrated_v1` 等见 6.3。

---

## 9. 代码结构地图

| 行区间 / 定位 | 内容 |
| --- | --- |
| L1–L83 | metadata（@match 13 条 / @connect / @grant 等） |
| L82 / L97 | 站点判定常量 / 六态状态常量 |
| L162–170 | `siteExtractCode` 番号识别 |
| L172–217 | `SITE_ADAPTERS` / `activeAdapter` / `isNewSite` |
| L238–297 | `sukebeiStyle` / `newSiteEntryStyle` / `jvEnsureNewSiteEntries` |
| L328–353 | `StorageManager` 构造（forage 新库 + legacyForage 旧库） |
| L362–507 | `_handleSingleCar` / `saveCarList`（六态写入） |
| L801–841 | `getSafeDataKeys` / `getCredentialKeys` / P0 安全零件 |
| L916 / L1358–1392 | `utils.loopDetector` / `window.refresh` + jhs-channel |
| L1434 起 | `jvLoadLinkSetting`（L1435）/ `jvMagnetColor`（L1439，批次F 磁力配色）/ `jvLinkCfg`（L1444）/ `jvCfgTruthy`（L1471）+ `jvOpenTarget`（L1473，批次H 同名标签）/ `jvCreateLink`（L1486）番号跳转引擎 |
| L1525 / L1544 | `jvBuildLocalCodeIndex` / `jvLocalCodeHit`（批次G 本地番号清单查重 + L 标记，位于 jvCreateLink 之后避开纯函数抽取区） |
| L1557 / L1562 / L1573 / L1613 | `jvIsFc2`（批次H 可配置正则）/ `jvOpen`（批次H 同名标签 target）/ `jvModPressed`（批次H 修饰键）/ `jvBindDelegates`（番号链接鼠标事件委托） |
| L1653–1840 | 番号识别/归一（`JV_CODE_PATTERNS` L1653 / `jvCarCodeKey` L1714）/ 封面换源 / 排序 B 键（`jvResortConfig` L1811 / `jvResortPageUrl`） |
| L2178–2216 | 连击引擎（`JV_COMBO_KEYS` L2178 六键含 `comboRenderLinksHotKey` 与改绑 oo 的 openSite / `renderLinks` 动作 L2216 / `JvKeysEvent` / `jvComboBus` 窗口可配置）——批次H |
| 按函数名定位 | `gmHttp` 网络封装 / `storageManager` 实例化 / `setItem_fn` 同步包装 / `V2-SYNC-COMBO` 跨站同步 |
| 按函数名定位 | `V2-EMBY-DUP` EMBY 查重 + 高亮三件套 |
| L2381 | `jvQueryReleaseDate`（`V2-RELEASE-DATE` 发行日期，批次F 加缓存开关） |
| L2450 | `jvMigrateDb`（`V2-DB-MIGRATE` DB 迁移） |
| L7465 | `ListPagePlugin.filterMovieList`（列表过滤 + 查重/高亮/日期挂点） |
| L8279 | 完整设置面板模板 `settingHtml`（超长单行，含 hotkey-panel；批次E 补两控件 + 动态键位对照表容器，批次F 补重排序6参数+磁力色+发行日期缓存开关，批次G 补本地番号清单三项，批次H 补 openLinkInSameTab/修饰键/FC2正则/连击窗口 5 控件 + renderLinks 连击键、openSite 默认键 ee→oo） |
| L8302 / L8432 / L8707 / L8694 | `loadForm` / `renderHotkeyMap` / `saveForm` / `markDupHasDown`（各批控件回填与写入） |
| 按函数名定位 | 启动 IIFE（迁移最早 → 插件 → 跳转配置[两处 then 均触发批次G索引构建] → 同步 → 连击） |

---

## 10. 已知限制与可改进点

### 10.1 基地确证缺陷（原文遗留，V2 未改）

- **D1**：~~`getSavePathId` 无 return（L8973–8977）~~ → 2026-11-25 复核重定性为「整链未接线」→ **2026-11-25 修复完成**：`getSavePathId` 改为真实现（按名查/建目录→返回目录 id，留空→默认离线目录，支持 `{ny}`/`{date}`），`handleAddTask` 真正使用 `savePath` 并作为 `wp_path_id` 传递，新增 `#savePath115` 控件 + load/save 各一行，另修 `userId` 漏 `await` 的潜伏 bug。因无 115 账号，仅静态 + 21 条单元探针验证，**待真机**（5.A.20 / notes/014 / notes/027）。
- **D2**：插件 register 重名抛 `插件"undefined"已注册`（L2124）。
- **D3**：`ImageHoverPreview.destroy` 解绑引用不一致，反复创建累积监听器（L1558–1672）。
- **D4**：`</style` 缺 `>`（L4348）。
- **D5**：`sessionStorage.getItem` 只读不判（L8673）。
- **D6**：`parseBTSOW` 死代码。
- **D7**：JavDB 高清图二次替换冗余（L6422–6432）。
- **最大脆弱面**：大量中文文案匹配（"無碼"/"由N人"/"字幕"/"javbus"/"簽名已過期"），站点改版会静默失效。

### 10.2 V2 已知限制

- **跨站同步**：无法自动化多站真机验（需多站登录 + 多标签 + GM 跨域名共享），仅静态 + 55 条单测。
- **连击键**：录入后触发动作待用户真机复验。
- **发行日期端到端**：依赖 avbase 外网 + TM 跨域确认，真机借用标签未成；解析/缓存已由单测覆盖。
- **DB 迁移**：真机未自动写、未核对真实数据（涉及用户库，仅引导核对）。
- **双 WebDAV 实际写入**：需真实服务器凭据，未验。
- **番号跳转其余模式**（Shift/FC2/右键/Ctrl）：静态已验逻辑，真机未逐一触发。
- **居中修复**：CSS 探针实测有效（cy 14→25），待用户重装复验。

### 10.3 可改进点

- 用 `allSettled` 替代列表过滤的 `Promise.all`，避免单卡异常整页失败（5.A.1）。
- ~~标题翻译裸 fetch 纳入 gmHttp 超时/重试~~（批次二 NEW-02 已修：专用 GM_xmlhttpRequest + 去硬编码 key + 免 key 降级，见 5.A.23）；缓存上限仍未加。
- WebDAV 恢复前自动快照，降低破坏性风险（5.A.21）。
- ~~115 保存路径功能接线~~（D1 已于 2026-11-25 完成：`getSavePathId` 真被调用 + `handleAddTask` 真用 `savePath` + 补 `#savePath115` 控件与 load/save，见 notes/027）；遗留：需真机抓包确认 115 目录接口字段名。

---

## 11. 附录

### 11.1 关键正则

| 用途 | 正则 | 位置 |
| --- | --- | --- |
| 英文语种检测 | `locale=en` | 站点判定 |
| 演员 ID | `/\/actors\/([^/?]+)/` | `getActressId` |
| JavBus 去日期后缀 | `/_\d{4}-\d{2}-\d{2}$/` | 番号解析 |
| 评价人数 | `/由(\d+)人/` | 排序 |
| 去标签数量 | `/\s*\(\d+\)$/` | 标签高亮 |
| DMM 数据 | `/const\s+args\s+=\s+(.*);/` | 预告片 |
| 发行日期优先 | `/\/works\/date\/(\d{4}-\d{2}-\d{2})/i` | `jvParseReleaseDate` |
| 发行日期回落 | `/(\d{4}\/\d{2}\/\d{2})/` | `jvParseReleaseDate` |
| URL 去尾斜杠 | `/\/$/` | saveForm |
| 番号通用抽取 | `/(?:^|[^A-Za-z0-9])([A-Za-z]{1,12})[\-](\d{2,7})(?![A-Za-z0-9])/` | `siteExtractCode` |

### 11.2 CSS 类名索引（脚本注入）

`.status-tag`（状态角标）/ `.countTable`（统计表）/ `.highlight-red`（人数染红/搜索词高亮）/ `.highlighted`/`.highlight-btn`（标签高亮）/ `.magnet-row`/`.high-quality`（磁力）/ `.jv-link`（番号链接）/ `.jv-release-date`（发行日期）/ `.jv-newsite-entry-btn`（新站入口）/ `.jv-resort-btn`（排序 B 键）/ `#gemini-jump-page-control`/`#foldCategoryBtn`/`#jhs-search-type`/`.js-tooltip`。

### 11.3 z-index 阶梯（低→高）

History 100 → FoldCategory 999 → `.menu-box`/Setting 1000 → CLog low 12345678 → JavBus 顶栏 12345679/89 → BusPreview 12345699 → layer/弹窗 99999999 → Viewer 999999990 → layer 弹页 999999991 → Toastify/CLog high 999999999 → **Tooltip 9999999999（顶层）**。

### 11.4 魔法数字

签名 300s、HTTP 超时 5s / 重试 3、预加载 500px、分页上限 60（c11=30）、loopDetector 20ms/10s、任务轮询 300000ms（5 分钟）、停更 8760h（1 年）、一键屏蔽每页 500ms、layer 补丁 10ms、Tooltip 安全距 8px/防抖 50ms、复制反馈 2000ms、站源缓存 10000ms、**广播防抖 500ms**、**冲突近窗 60000ms**、Top250 5 页×50/年份下限 2008。

---

## 12. 使用说明（面向使用者）

> 本章可单独阅读。前面的章节讲"代码是什么"，本章讲"怎么用"。

### 12.1 安装与升级

1. 把 `src/JAV-MultiTag-V2.user.js` 拖入浏览器（Tampermonkey / Violentmonkey）安装。
2. **改名后必须禁用/删除旧的 `JAV-JHS` 脚本**——否则新旧同时注入，页面按钮会**重复出现**。
3. 确认装上新版的标志：页面底部日志横幅显示 **`JAV-MultiTag V1.0.0`**（旧版显示 `JHS V3.3.6.031`）。
4. 首次在各站点打开页面时，DB 会自动从旧库迁移到新库（见 12.8），无需手动操作。

### 12.2 支持的站点

| 站点 | 说明 |
| --- | --- |
| `javdb.com` | 基地自带，功能最全 |
| `www.javbus.com`（含镜像域名） | 基地自带 |
| `javday.app` / `jav321.com` / `javranking.cc` / `fd2ppv.cc` / `fc2db.net` | 五新站，经 Shim 接入，列表/详情均可用 |
| `sukebei.nyaa.si` | 第 6 站，支持六态 + 发行日期 |
| `javtrailers.com` / `subtitlecat.com` | 预告片/字幕独立模式 |

> JavDB 需切**中文语言**（英文 cookie 会报错提示）。

### 12.3 番号链接怎么用（最常用）

页面卡片/详情页番号显示为胶囊链接「🔗 番号 [状态图标]」：

| 操作 | 功能 |
| --- | --- |
| **左键** | 跳主站（默认 `javbus.com/${code}`） |
| **Shift + 左键** | 跳次站（默认 `javdb.com/search?q=${code}`） |
| **Ctrl / Meta + 左键** | 当前标签页打开主站 |
| **右键** | 复制番号 |
| 番号为 FC2 前缀 | 自动跳 FC2 模板（默认 sukebei） |

- 点过的链接变色（会话内记忆）。
- 状态图标对应六态：🚫屏蔽 / ⭐收藏 / 📥已下载 / 🎬已观看 / 🔎暂无资源 / ⏳待下载；无状态显示 ⚪。
- 若番号命中「本地番号清单」（见 12.11），链接后会出现蓝色 `L` 标记、链接用"查重命中色"着色——这是独立于六态的本地库存提示。
- 改跳转目标：设置面板「🌐外部网站」改三个模板（**务必保留 `${code}` 占位**），保存立即生效、无需刷新。
- **同名标签打开（默认开启）**：开启后同一站点的所有番号共用**一个标签页**，依次替换内容（不再每点一次开新标签）；Ctrl+左键仍在**当前页**打开，Shift+左键跳次站。若要恢复"每点开新标签"，在「🌐外部网站」关闭 `openLinkInSameTab`。
- **连击键（⌨快捷键页可自定义）**：双击 `ee`=只渲染可点链接、点击番号才跳（默认方式）；双击 `oo`=直接打开主站；另有 `ss` 重扫、`ww` 复制番号、`aa` 复制磁力、`qq` 复制 Ed2k。连击识别窗口默认 500ms，可在「🌐外部网站」的 `comboIntervalMs` 调整。面板顶部「当前键位→功能」对照表是动态读取的，改键后自动更新。

### 12.4 快捷键

**单键（详情页六态标注，设置面板可改）**

| 功能 | 默认键 |
| --- | --- |
| 🚫 屏蔽 | `a`（连按两次跳过确认直接屏蔽） |
| ⭐ 收藏 | `s` |
| ⏩ 快进 | `z` |
| 🎬 已观看 | 无默认，面板自行录入 |
| 📥已下载 / 🔎暂无资源 / ⏳待下载 | 均无默认，面板自行录入（四个各有独立输入框） |

> **批次二 HOTKEY-DEFAULT 修复**：`a/s/z` 三键即使设置项为空（如首次安装）也由 `jvApplyHotkeyDefaults()` 兜底生效，无需手动填写；用户在面板显式改过的键位优先保留。

> 快捷键页顶部有「⌨️ 当前键位对照（功能 → 键位）」表，实时显示每个功能当前绑定的键/连击序列，录入或保存后立即刷新；该表从面板控件动态读取，改键位后自动更新。

**连击键（设置面板录入两键序列，500ms 窗口）**

| 序列 | 动作 |
| --- | --- |
| `ee` | 渲染可点链接（点击番号才跳，默认方式） |
| `oo` | 直接打开主站（走配置模板，按同名标签语义） |
| `ss` | 重扫 / 恢复 DOM |
| `ww` | 复制番号 |
| `aa` | 复制磁力 |
| `qq` | 复制 Ed2k |

> **EE 语义变更（批次H）**：`ee` 不再直接打开主站，改为"只渲染可点链接、点击才跳"（恢复旧习惯）；想直接打开主站请按 `oo` 或自行改绑其它连击键。连击键位均可在面板自定义，窗口默认 500ms（`comboIntervalMs` 可调，批次二 NEW-04 起**下限钳制 100ms**，低于 100ms 的值按 100ms 计，以保证规格书 §5.3「100ms 窗口」可测）。
>
> 在输入框内按键是"录入序列"（Backspace 退格、Esc/Delete 清空），不会触发动作。番号链接翻页/排序后自动重注入，一般无需手动重扫；异常时按 `ss`。

### 12.5 EMBY 查重与高亮怎么配

1. 设置面板「⚙️基础配置」勾 **启用 EMBY 查重** + **高亮查重命中卡片**（两个都要开才查）。
2. 填 **EMBY 服务器地址**（如 `http://127.0.0.1:8096`）和 **EMBY API 密钥**；路径默认 `/emby/Items`，若反代去掉了 `/emby` 前缀则选 `/Items`。
3. 保存 → 列表页加载时按番号批量查 EMBY，命中卡片按"描边样式"描边（默认红框 `2px solid red`）。
4. **注意**：局域网 `192.168.x` 地址首次请求会弹 Tampermonkey 跨域确认框，点"允许"即可；`127.0.0.1` 为白名单可直接用。连不上/密钥错会静默跳过、不改数据。
5. 「反转高亮」勾选后改为高亮**未命中**的卡片。

### 12.6 批量标已下载怎么用

1. 按 12.5 配好 EMBY 并启用查重。
2. 进入有待标注番号的列表页（页面番号链接已渲染）。
3. 设置面板「💾数据备份」区点 **「查重命中批量标为已下载」**。
4. 提示"正在查重 N 个番号"→ 完成提示"已将 M 部命中番标记为已下载"。
5. 未启用/无番号/EMBY 不可用/零命中都只提示、不改数据。写入为**一次性落库**（只广播一次）。

### 12.7 发行日期怎么用（仅 Sukebei）

1. 在 **Sukebei** 列表页，设置面板勾 **📅 发行日期查询(AVBase)**（默认关）。
2. 列表加载后按番号（含变体）查 avbase，命中后在番号链接后显示 `📅 YYYY-MM-DD (AVBase)`。
3. 查不到不显示、不影响其他功能。首次请求 avbase 会弹 TM 跨域确认，点"允许"；结果会缓存。

### 12.8 DB 迁移怎么触发与核对

1. **自动触发**：装新版后到 `sukebei` / `javdb` / `javbus` **各域名各打开一次页面**（迁移标记按源隔离，每站各迁一次）。
2. 判定规则：仅"新库空 + 旧库有数据 + 未标记"才搬；新库有任何数据就跳过（不覆盖）；已标记跳过。
3. **核对**：迁移后到历史鉴定表核对收藏演员 / 番号标记 / 黑名单数量与迁移前一致（日志里有写入与复核计数）。
4. **回退**：旧库 `JAV-JHS` 完整只读保留，必要时可手动切回。

### 12.9 备份与恢复

- 设置面板「💾数据备份」可导入/导出全量 JSON、WebDAV 备份（默认坚果云）与恢复。
- **恢复是破坏性操作**（先清空再写入），操作前建议先导出一份本地备份。
- 第二套 WebDAV 在「第二份备份」区单独配置与操作。
- API 密钥、WebDAV 密码等凭据请勿写入脚本或公开文档。

### 12.10 查看日志与排错

- 页面底部 CLog 面板记录网络请求、状态写入、迁移计数等；`enableClog` 控制显隐，可折叠/最大化/按级别过滤。
- 若某功能"没反应"，先确认：① 站点在支持列表；② 相关开关已开；③ TM 跨域确认已点允许；④ 按 `ss` 重扫 DOM。
- 六态/角标/番号链接依赖页面 DOM，站点大改版后需等待适配更新。

### 12.11 本地番号清单怎么用（本地 L 标记）

1. 设置面板「🌐外部网站」勾 **🏠 本地番号清单查重**（默认关）。
2. 在 **📋 本地番号清单** 文本框录入你本地已有的番号，一行一个（也支持逗号/分号/空格分隔），大小写不敏感、FC2 与数字前缀会自动正规化、重复项自动去重。
3. 保存后刷新：命中清单的番号链接后显示蓝色 `L` 圆标（表示"本地已有"），链接用"查重命中色"着色。
4. 默认仅在番号**无其他状态图标**时显示 L；若想"即使已有 📥已下载/⭐收藏 等图标也照样显示 L"，勾选 **🔒 有其他标记时仍显示本地 L**（`forceShowLocalBtn`）。
5. 该标记依赖"本地番号清单查重"总开关，且必须番号在清单里命中才会出现；清单留空或关掉开关则不显示。

### 12.12 同名标签打开与 EE 键位怎么配（批次H）

1. **同名标签打开（默认开启）**：设置面板「🌐外部网站」勾 **同站点复用同名标签**（`openLinkInSameTab`，默认开）——同一站点的番号链接共用一个标签页依次替换，不再每点一次开一个新标签。想恢复旧行为（每点开新标签）就关掉它。
2. **EE 只渲染链接 / OO 直接打开**：⌨快捷键页连击框里，`ee`=只渲染可点链接、点击番号才跳（默认方式）；`oo`=直接打开主站。两项都可在面板改成任意两键序列，面板顶部对照表会实时反映当前键位。
3. **修饰键换站点**：「🌐外部网站」的 `selfModKey`（默认 ctrl，当前页打开）、`secondaryModKey`（默认 shift，次站打开）可改成 shift/alt/ctrl/meta，决定鼠标+修饰键点番号时跳哪个站点。
4. **FC2 判定正则**：`fc2CodePattern`（默认 `^fc2[-_]?ppv|^fc2-`）决定哪些番号被视为 FC2 走 FC2 模板；写非法正则会静默回落到默认值，不会让脚本崩。
5. **连击窗口**：`comboIntervalMs`（默认 500ms）调节双击识别时间窗口，录入/触发手感可按习惯调整。
6. 保存后刷新页面生效；默认值与原硬编码行为一致，即使一项都不改也能正常使用（仅同名标签从"开新标签"纠偏为"复用一个标签"）。

---

> **变更同步义务**：改 src → 同步本文头部版本/行数/指纹 + `CHANGELOG.md` + `docs/开发日志.md`（见 `AGENTS.md` §4）。状态与进度以 `README.md` §0 为唯一源，本文不记进度。
