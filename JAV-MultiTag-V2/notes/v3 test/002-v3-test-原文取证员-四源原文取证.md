# 002 · v3 test · 性能聚焦原文取证（重定向版）

> **版本号**：V3.0.0-test01
> **身份**：原文取证员（v3-参考吸收评估组 成员，职责：外部原文取证）
> **模型**：Tencent Hunyuan Hy
> **日期**：2026-12-05
> **任务**：t2 — 性能向原文取证（按队长 m00089 强制重定向重做）
> **红线**：只记原文事实，不做适配判断、不给吸收/放弃结论。**抓不到原文就写「未获得原文，仅有二手转述」，绝不把二手转述当原文。** 逐字引用以 `>` 标注，每条最多 3–5 句。

---

## 重定向说明

队长强制重定向（m00089）：用户死命令是「减少卡顿」，收缩为性能向取证，优先级 2.7 > 2.6 > 2.8 > 2.1 > 其余。本文据此把 §2.7 提到最前，并新增汇总文档未单列的 §2.8（按功能名分别节流）。§2.2–§2.5 降为最低，只保留一句话结论。

**最关键结论（先说）**：汇总 §2.7 的转述「PerformanceObserver 能拿到 longtask、layout shift」「优于手写 performance.now()」**被 timepot 源码直接证伪**——源码里 longtask 是空 `@todo`、layout-shift 完全不存在、PerformanceObserver 只 observe `['navigation']` 用于等加载完成，手写打点用的是 `Date.now()`。timepot 测不了「卡在哪一帧」。详见下方源码逐字引用。

---

## §2.7 timepot / PerformanceObserver —— 最高优先（源码取证，推翻二手转述）

**取证路径**：
- 二手转述页（汇总出处）：`https://www.skypack.dev/view/timepot`（HTTP 200，README 页，只作转述对照）。
- **原文（源码，决定性证据）**：`https://raw.githubusercontent.com/damonpeng/timepot/master/timepot.js`（HTTP 200，仓库唯一 js 文件；GitHub API trees 确认 master 分支 sha `4dda944`）。以下引用全部出自该源码原文。

**原文逐字引用（源码，5 段）**：

> `var getCurrentMsTime = function() { return Date.now(); };`

> `if (window.PerformanceObserver) {`
> `    // a bit faster than load event plus setTimeout.`
> `    (new PerformanceObserver(function(list, obj) { timepot.performance(); timepot.audits(); resolved(timepot.getRawTimingData()); })).observe({`
> `        entryTypes: ['navigation']`
> `    });`
> `} else { window.addEventListener('load', function() { setTimeout(function() { ... }, 0); }); }`

> `// @todo https://developer.mozilla.org/en-US/docs/Web/API/Long_Tasks_API`
> `case 'longtask':`
> `    break;`

> `case 'paint': timepot.mark({ 'first-paint': 'FP', 'first-contentful-paint': 'FCP' }[entry.name], { group: group, time: Math.round(startTimestamp + entry.startTime), duration: Math.round(entry.startTime) /* actually, this will always be zero. */ });`

> `// keep order`
> `nodes = ['navigationStart','unloadEventStart',...,'domInteractive','domContentLoadedEventStart',...,'loadEventEnd'];`
> （`auditsPerformanceTiming()` 逐个 `timepot.mark(node, { group: GROUP_PERFORMANCE, time: timing[node] || 0 })`）

**原文事实（逐条对应队长追问）**：

1. **longtask**：源码 `case 'longtask': break;`，前置注释 `// @todo https://developer.mozilla.org/en-US/docs/Web/API/Long_Tasks_API`。**是空 `@todo`，根本没有采集 longtask**。
2. **LayoutShift**：全源码无 `layout-shift` / `LayoutShift` 字符串。**完全未实现**。
3. **PerformanceObserver 的真实用途**：仅 `observe({entryTypes: ['navigation']})`，在导航条目到齐时触发一次 `performance()` + `audits()` 采数据并 resolve；注释明说「a bit faster than load event plus setTimeout」。它是**一次性的加载完成触发器**，不是持续观测 longtask / layout-shift 的机制。
4. **如何采集**：`auditsPerformanceTiming()` 读 `window.performance.timing` 原始字段（unload/redirect/appCache/DNS/connect/SSL/TTFB/exchange/DOMParse/DOMContentLoaded/DOMComplete/loadEvent/loaded，各有 `time`/`duration` 公式）；`auditsPerformanceEntries()` 读 `performance.getEntries()`，只处理 `paint`（FP/FCP）与 `resource`（按域名取 max DNS / exchange，带 `context: {url, size, gzip}`）。
5. **开销**：源码未给任何过载保护/采样/节流——`report()` 默认 `reportPollingTime: 1000`，用 `setTimeout` 轮询，每轮只发 `reported !== true` 的 Point，发后置 `reported = true`，首次绑定 `beforeunload` 以 `inRealtime = true` 补发剩余。`sendBeacon` 优先（Blob 用 `application/x-www-form-urlencoded` 规避 CORS 报错），降级 `fetch`（`keepalive: true, mode: 'no-cors'`）再降级 XHR。打点本身是同步 `Date.now()` + 数组 push，开销极小；但**没有 longtask/layout-shift，无法定位卡顿帧**。
6. **与手写 performance.now() 的差异**：源码手写打点用 `Date.now()`（毫秒整数），**不是 `performance.now()`**；PerformanceObserver 在本库里不是性能打点工具，而是加载完成信号。汇总 §2.7「PerformanceObserver 优于手写 performance.now()」的说法，本源码不支持。
7. **API / 数据结构**：`Point = {group, name, time, duration, context}`；内置 group `default`/`performance`/`audits`；API `mark/start/tick/stop/timing/report/stopReport/getRawTimingData/getTimingGroup/getPerformance/getAudits/formatTimingDataByGroup/clear/console`；config `enablePerformance(true)/enableSendBeacon(true)/enableFetch(true)/reportPollingTime(1000)`。MIT、0 依赖、Skypack 页面 `Updated February 15, 2020`。仅 ESM `import from 'https://cdn.skypack.dev/timepot'` 与 `npm install`，**无 `@require` / UMD**。

**原文没说的部分**：beforeunload 补发的失败重试/inFlight 队列；批量上报的批次上限；与 `performance.timing` 的降级判定条件；TS 类型定义内容。

**对我们提速有何用**：**不能靠它测「卡在哪一帧」**——longtask/layout-shift 都是空实现，唯一可用的帧级线索是 `performance.getEntries()` 的 paint（FP/FCP），且源码自己注明 FCP duration 恒为 0。它只能做导航/资源加载期 RUM（TTFB、DNS、exchange、DOM 解析），对运行时卡顿定位无能为力；若我们要测长任务，必须自己写 `PerformanceObserver({entryTypes:['longtask']})`，不能指望这个库。

---

## §2.6 Logging Handler & UI Overlay —— 次高（面板 DOM 单例 + 后启动接管）

**取证路径**：`http://greatest.deepsurf.us/hr/scripts/588114-logging-handler-ui-overlay?locale_override=1`（HTTP 200，Greasy Fork 镜像；汇总给的即此 URL）。Greasy Fork 原域 `greasyfork.org` 对 §2.1 已 fetch failed，本源同样以镜像取证，页面头部带 Greasy Fork 标识与同一 script id `588114`，可能滞后于主域。

**原文逐字引用（4 段）**：

> `Logger that optionally mirror to a on-page UI overlay shared by every page match-common userscript`

> `Ovu skriptu ne treba izravno instalirati. To je biblioteka za druge skripte koje se uključuju u meta direktivu // @require https://update.greasyfork.org/scripts/588114/1899921/Logging%20Handler%20%20UI%20Overlay.js`

> `One logging call, two sinks: the browser console and a translucent, click-through log panel pinned to the top-right of the page.`

> `- exposed as a global (LoggingUI.create) for @require`
> `- the panel is a page-level singleton, keyed off its DOM id. Userscripts run in separate sandboxes and cannot see each other's variables, but they do share the document -- so the first instance to need the panel builds it and every later instance adopts the node that is already there. n scripts on a page therefore produce one panel, not n stacked copies.`

**原文事实**：
- **@require 明确可行**，官方唯一推荐用法，确切 URL 见上方引文；「should not be installed directly, it is a library」（原文为克罗地亚语）。
- **单例/接管具体做法**：面板以 **DOM id** 为 page-level singleton；多沙箱脚本变量互不可见但**共享 document**；**第一个需要面板的实例建节点，后续实例用 `document.getElementById(...)` 接管已存在节点**，因此 n 个脚本只产生 1 个面板，不堆叠。面板显隐状态自 1.1.0 起存 `documentElement` 的 `data-logui-panel`，消费者经 `data-logui-consumers` 宣告；另有独立 shim `logging-ui-controls.shim.user.js`（`@match *://*/*`、`@run-at document-start`，自身不 `@require` 库）持有全页 `Toggle log panel` 菜单命令。
- **API**：`LoggingUI.create(cfg)` 全局；`LEVELS=['debug','info','warn','error']`；`ATTRS={state,consumers}`；logger 方法 `debug/info/warn/error`、`log`(alias info)、`consoleOnly.*`、`panelOnly.*`、`toggleConsole/togglePanel`、`clear`、`element`，getter/setter `consoleEnabled`/`panelEnabled`(page-wide)。create 配置：`name/tag/console(true)/panel(true)/panelSink(true)/prefsKey('logui_prefs')/maxLines(500)/minLevel('debug')`。
- **持久化**：原文 `Persistence is best-effort. GM_getValue and GM_setValue are used when the calling script granted them; without the grants the toggles simply live for the lifetime of the page.` 许可证 `BSD-0`，版本 `1.5.0`。

**原文没说的部分**：面板 DOM id 字面值；minLevel 过滤在写入前还是渲染前（只说 `dropped before either sink`）；跨 origin iframe / shadow DOM 行为；高频写入节流（maxLines 500 是滚动上限，不是节流）；`GM_getValue` 在「按站点隔离」模式下的行为。

**对我们提速有何用**：多脚本共享一个观测面板的做法可直接借鉴——我们要给多个采集点加可视化时，用 DOM id 单例 + 后启动接管，避免 n 个面板重复渲染拖慢页面；但要注意它**没有日志节流**，高频打点仍需我们自己控制。

---

## §2.8 按功能名/事件类型分别节流 —— 队长的性能追问

**取证路径**：`https://raw.githubusercontent.com/ecnu-icalk/autoskill/94c47ca488d4ba4117d20272e66d49b9877e68cf/SkillBank/ConvSkill/english_gpt4_8/greasemonkey-dom-event-monitoring-and-xpath-error-handling/SKILL.md`（HTTP 200）。说明：这是一份 **AI skill prompt 文档**（id `36d3d8fa...`，version `0.1.0`），非代码仓库实现；原文即该 markdown 文本。

**原文逐字引用（3 段）**：

> `Event Throttling: When implementing event logging, use a dictionary/object to track lastLogTimes keyed by event type. This ensures that throttling applies individually to each event type (e.g., 'load', 'click') rather than globally blocking all events.`

> `Example: if (!lastLogTimes[e.type]) lastLogTimes[e.type] = 0;`

> `Anti-Patterns: Do not use a global timestamp for throttling all events; use per-type tracking.`

**原文事实**：按 `e.type`（事件类型）作为 key 存 `lastLogTimes` 字典，每个类型独立判定节流；明确把「用单一全局时间戳节流所有事件」列为反模式。原文只给这一句骨架（`if (!lastLogTimes[e.type]) lastLogTimes[e.type] = 0;`），未给完整节流函数。

**原文没说的部分**：节流窗口时长、按「功能名」（相对事件类型）节流的具体写法、与 DOM MutationObserver 结合的节流——这些**原文均无**，属推断。

**对我们提速有何用**：印证「全局节流有问题」——全局一个时间戳会让高频事件（如 click）挤掉低频但重要的事件（如 load/focus），按类型分桶可让每类事件各自保底。可用于改造我们按功能名（标注刷新/焦点补拉/面板渲染）分别计时节流；但原文未给窗口时长，需自行定。

---

## §2.1 跨浏览器同步版 —— L4 焦点补拉（低优先，只补触发时机与开销）

**取证路径**：`http://greatest.deepsurf.us/hr/scripts/540470-%E7%82%B9%E5%87%BB%E7%BD%91%E5%9D%80%E9%93%BE%E6%8E%A5%E8%AE%B0%E5%BD%95%E5%8F%98%E8%89%B2-persistent-red-link-%E8%B7%A8%E6%B5%8F%E8%A7%88%E5%99%A8%E5%90%8C%E6%AD%A5%E7%89%88?locale_override=1`（HTTP 200，Greasy Fork 镜像；主域 `greasyfork.org/tr/scripts/540470` 及各语言变体 fetch failed）。

**原文逐字引用（1 段，四层时序表）**：

> `L1 BroadcastChannel <100ms 同一浏览器的多个标签页`
> `L2 文件写入后立即写入自己自己的片段 ~1 次文件写入 本设备数据写入共享目录`
> `L3 轮询他人片段（间隔 3 秒） ≤3s 跨浏览器`
> `L4 页面重新获得焦点 / 窗口切换 立即 补拉一次，保证"切过去就是新的"`

**原文事实**：L4 触发时机**原文只写「页面重新获得焦点 / 窗口切换」**两个自然语言短语，**未给具体事件名**（`focus` / `visibilitychange` / `pageshow` 均未点名），也**未给开销描述**——只说「立即补拉一次」，没说是否全量重拉、拉多少数据。L1 BroadcastChannel <100ms；L3 固定 3 秒轮询；存储用 IndexedDB + 用户自选共享文件夹（File System Access API），MIT 不适用——许可证是 `GNU General Public License v3.0`，完整脚本非库、无 `@require`。

**原文没说的部分**：L4 的具体事件名、是否每次获焦都全量重拉、补拉数据量与去重、3 秒轮询的退避/错误重试。**队长问的「是否每次获焦都全量重拉」原文没有回答**，不能推断。

**对我们提速有何用**：L4「切过去就补拉一次」是值得借鉴的时机设计，但若照搬需注意原文没给开销保证；不能据此认为它轻量。

---

## §2.2 / §2.3 / §2.4 / §2.5 —— 最低优先，各一句

- **§2.2 UTags**：官方原文（raw.githubusercontent.com/utags/utags/main/README.md，HTTP 200；原 deepwiki URL 始终 fetch failed）确认主张是「给 50+ 网站的内容/用户/帖子/视频打标签 + 书签管理，monorepo 多端部署，GitHub/WebDAV 跨端同步，MIT」。与卡顿无直接关系，原文未给任何性能指标。
- **§2.3 GM 存储跨源共享**：**未获得原文，仅有二手转述**（汇总出处 volcengine.com/article/3482652 本轮未取证）。主张是「GM_getValue/GM_setValue 是脚本维度全局存储，与站点源无关；需确认 Tampermonkey 存储模式为全局而非按站点隔离」——D-6 验证仍待队长安排，本文不证实。
- **§2.4 GM 存储并发 CAS**：**未获得原文，仅有二手转述**（volcengine.com/article/23407 本轮未取证）。主张是「GM API 异步，多标签并发读写需 CAS（GM.getValue 比较 + GM.setValue 写入 + 外层重试）」。与卡顿无直接关系。
- **§2.5 跨标签广播标准写法**：**未获得原文，仅有二手转述**（wookstar-claude-plugins 的 api-tabs.md 本轮未取证）。主张是「用 GM_setValue('broadcast', {type,data,sender,timestamp}) + GM_addValueChangeListener 按 sender 过滤实现跨标签广播」。与卡顿无直接关系。

---

## 取证方法与访问失败清单（供队长核验）

1. §2.1：`greasyfork.org/tr/scripts/540470` 及各语言变体 `TypeError: fetch failed` → 改用 `greatest.deepsurf.us/hr/scripts/540470-...?locale_override=1`（HTTP 200，Greasy Fork 镜像，同 script id）。
2. §2.2：`deepwiki.com/utags/utags/1-utags-overview` 及变体全部 fetch failed；`zread.ai/utags/utags/1` HTTP 200 但正文截断 → 改用官方 `raw.githubusercontent.com/utags/utags/main/README.md` 与 docusaurus `extension-guide.md`（HTTP 200）。**deepwiki 原文本身始终未取证**。
3. §2.6：原 URL（greatest.deepsurf.us 镜像）HTTP 200，直接取证。
4. §2.7：Skypack README 页 HTTP 200（二手转述源）；**源码原文** `raw.githubusercontent.com/damonpeng/timepot/master/timepot.js` HTTP 200（决定性证据）。
5. §2.8：`raw.githubusercontent.com/ecnu-icalk/autoskill/.../SKILL.md` HTTP 200。
6. §2.3/§2.4/§2.5：本轮未取证，明确标注「未获得原文，仅有二手转述」。
7. 所有失败均为 `web_fetch` 的 `TypeError: fetch failed` / 正文截断；**未把检索摘要当原文写入任何事实段**。

## 外部进程与清理

本轮为公开资料抓取 + 文档落盘，未启动浏览器/本地服务/长跑脚本，无临时进程。**0 实例、无需 Sweep。**

```
GUARD_RESULT=CLEAN
CLEAN: 0 roots / 0 dirs
```
