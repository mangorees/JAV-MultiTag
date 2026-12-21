# t4 准备进度（115 线验证：C-U7 沙箱 / C-U1 截图 / C-U5 逐站表 / 294 五风险 / 真机逐站一次）

- 成员：M2-验证115与UI（本会话 model=hy4flash-free，无图像输入能力）
- 时间：2026-12-20 03:19（Asia/Shanghai）
- 状态：**准备中，未 claim t4**（t4 仍被依赖 t2 挡住，`claim_task` 返回 `blocked by unfinished dependencies: t2`）。本文件是独立证据底账，待 t2 完成、t4 解锁后第一时间 claim 并把进度回写 t4。
- 裁定（组长 m00145）：C-U1 目视结论人改由组长担任（组长已实测 read_image 成功返回图像）；我负责不依赖读图的沙箱/逐站表/294 实测与 bsk 截图生成，截图交组长逐张目视，我不写「目视确认」结论。

## 1. 真机取证纪律预读（217 §5.3，强制，已读）

来源：`JAV-MultiTag-V2/notes/V3.6/217-V3.5.0-test.6-组长-UI缺陷开发优化方案（议案）.md` §5.3（:258-270）。**未读即动浏览器＝该轮真机数据作废**。要点：
1. 只读：`getBoundingClientRect()`/离屏克隆/已开标签页；不 `fetch`、不 `GM_xmlhttpRequest`、不导航新页、不并发、不重放失败请求。
2. 复用：同一标签页、同一会话，一次进入一次取完。
3. 每站一次：同一目的最多一次，失败即停手上报。
4. 不改站点：取证期间不做任何写操作。
5. 一次性规划：开工前一次性排完，逐站各一次；临时加站先停下补计划。
6. 收尾：`bsk close` + `bsk browsers` → `[]` 归零凭据原样贴出。
7. 视口先就绪再导航：`bsk open` 后立刻 `evaluate` 读到未就绪视口（实测 500×3/555×3），必须先 `bsk emulate` 设目标档位、再 `navigate`，每次 `evaluate` 前断言 `innerWidth/innerHeight` 等于目标档位，不等则纵向结论作废重做。

→ 真机执行前我会写出逐站一次计划（哪几站 / 每站取什么 / 复用哪个标签页 / 如何收尾）并交组长，未获用户更新插件通知前一律标「未验」，不动浏览器。

## 2. 截图通道可用性核查（关键阻塞，已上报组长）

- `browser-skill`（AGENTS.md 强制要求）**不在本会话技能目录**：`skill({name:"browser-skill"})` 返回 `skill "browser-skill" is unknown or no longer available`。本会话可用的是 `bcdp-browser`（已加载）。
- `bcdp_doctor` 实测：
  - `backend=none`（`bcdp_help`）。
  - `browser binary: (none found — set chromePath … or install Chrome/Edge/Brave)`。
  - `channel: (none — activate a link or enable one)`；`links: 0 (cdp 0, ego-cli 0, lightpanda 0, obscura 0, moli 0)`。
  - `browser.json: (none — agent browser not running)`；`ego LITE browser: not running`。
  - `lightpanda on win32: no native build`。
- **结论：当前没有任何可用浏览器通道生成截图**。组长让我用「bsk 通道生成改后同视口截图」的前提在本会话不成立。已发消息请组长裁定：①在本会话启用/配置 bsk 或 CDP 浏览器通道；②由组长本人（有图且可能有通道）生成截图，我只出路径底账与逐站表；③若用户更新插件后可真机，再定通道。
- **组长裁定（m00234，2026-12-20 03:21）**：组长独立核实 bcdp backend=none、无浏览器二进制/无 channel、端口 9411 无监听、本机仅用户自己的 360ChromeX（未开调试端口）、无 Chrome/Edge、browser-skill 不在技能目录。**不自行启动/安装任何浏览器**；截图通道不可用事实记入证据。我的分工收敛为：①t2 完成后跑 C-U7 沙箱五数字 + 294 静态 #1/#5 + C-U5 逐站表（无截图格写「待通道」）；②294 #2/#3/#4 尽量用沙箱/静态算式给数字；③C-U1 截图、真机逐站一律标「未验（通道不可用/待用户更新安装插件通知）」，不写目视结论；④v371 现有 t55_*.png 仅作改前参照，不冒充改后截图。
- 附注：即便通道打通，bsk 截图交组长目视，我不写目视结论；造链改前无截图属既有缺口，如实记入报告（t1 `scenario_screenshot_paths.md` 已记）。

## 3. C-U7 真函数沙箱准备（不依赖浏览器/读图，可先行）

范式来源：`JAV-MultiTag-V2/test/artifacts/v370/_t50_cu7_sandbox.js`（node:vm 抽取真函数 + fake GM/IO/window，读源码不改源码）、`_t53_jvwarn_probe.js`（注入抛错依赖验 jvWarn 不吞错）。

验收判据（354 §4 第4条，五数字）：
- `RENDER_RETURN`、`HTML_CALLS`、元素计数（checkbox / DATA_PLUGIN_UNIQUE / 双向差集）；
- 异常路径 `FAILPATH_RETURN=0` + `FAILPATH_WARN=1`；边界 `currentTarget` 缺失不抛错；
- 115 换等价 DOM 节点数/调用次数；并集描边同轮一次幂等；
- 性能复验：缓存二轮 `realCallsDelta=0`/`cacheHits=30`、5 并发 `realCalls=1`/`inflightJoin=4`。
- 另需覆盖 115 覆盖面的 P4 造链即时读（同步函数内零网络请求）、P3 详情全联动、P2 可见补标+rescan 尾部、294 换色/点击区/双图标间距/双入口一致性。
- 待 t2 落码后：以新 SHA 重跑 `_t50`/`_t53`（或按新函数改写），逐项给数字；门绿只作前置，不作验收（C-4）。

## 4. C-U5 逐站表准备（18 站四列，改后逐站填）

清单来源：350 §1.3（核心三站 + 9 适配器 + 6 轻量 host）：
- 核心三站：javdb / javbus / sukebei（EMBY 列表/详情/造链/EE 全覆盖；115 改前仅列表+详情表格）。
- 9 SITE_ADAPTERS：fc2dbNet / javday / jav321 / javranking / fd2ppv / sukebei / avbase / onejav / fc2cmadb。
- 6 轻量 host：javlibrary.com / jinjier.art / manko.fun / sehuatang.net / u3c3.com / u9a9.com（`jvCreateLink` 经 `jvInjectCard`(:9157/:9168) 无适配器门控 ⇒ P4 图标波及须逐站登记）。
- 四列：①是否命中新选择器 ②站点 CSS 覆盖/!important 冲突 ③注入位置落登录弹层遮罩内？ ④结论。改前基线见 350 §1.3 表；改后逐站填同四列，缺一不可称交付。
- C-6 可核项：同一目的最多一次、失败即停、登录态只读一次、计入 `httpRetryCount=3` 放大器（N 条失败=N×4 请求）、不裸 fetch。

## 5. 294 五风险准备（354 §4 第6条）

1. 对比色全 8 处（`:1576/:6938/:7097/:12001/:12027/:21153/:22194/:23050`）改 `#15803D`（对白 5.02:1 ≥4.5:1，与 `#2A7B5F` ΔE76=23.7）；existColor 默认 `#2A7B5FFF` 不变。→ 静态 diff 计数可先做，真机目视由组长。
2. 点击区 ≥24×24：真机实测（组长目视/我出测量脚本），CSS 数值推断不算实测。
3. 双图标相邻 ≥4px 且 `title` 区分（EMBY 左 / 115 右）；同一内联 style 字符串给间距。
4. 详情页双入口：单条两入口跳同一播放链；多条取消图标弹匹配明细浮层，表格逐行挂图标各跳各行 pickcode，目标集逐条一致、文案一致（T5 句式）。
5. 新增 CSS 选择器种类数＝0（diff 静态计数；基线 `.jv-state-icon` 有 2 组既有规则，不改）。

→ #1/#5 我现在即可用静态 diff 做（待 t2 落码后），#2/#3/#4 需真机/目视（组长）。

## 6. 三类场景改前截图（t1 已记，缺口如实）

见 `JAV-MultiTag-V2/test/artifacts/v371/t1_baseline/scenario_screenshot_paths.md`：列表/详情有既有路径（未经目视），造链改前无截图（既有缺口，如实记入报告）。改后同视口截图待通道打通后生成，交组长逐张目视。

## 6b. 源码状态观察（2026-12-20 03:19）

- t1 冻结时基线 SHA=`14C91E72…D3F3D6`；03:19 复查 `test/src/JAV-MultiTag-V2.user.js` SHA 已变为 `21594A854A91DE7DCADB31F3CD2AC600484E934FFA023F2FA8ACA79A2FA0C864` → **M1 已开始落码（t2 进行中）**，符合预期。
- 因此当前源码为移动靶，不对其测「改前」静态数字；改前 8 处 `#05b010`、CSS 选择器=0 等基线数字以 354 §2.7/§4 第6条与 t1 baseline 为准。待 t2 完成、源码 SHA 稳定后再测改后并做 C-4 改前/改后对比。
- 03:21 再测 SHA 已变为 `DE8BD32EC4B709F9EA55856729D61C23F2F45D544C117685E9EFEE1AFB674205`（1,582,417 B）——**M1 仍在编辑中，源码持续漂移**，本轮任何数字均不作改前/改后结论。294 #1 换色尚未落（oldColor=8/newColor=0），符合「施工进行中」预期。

## 6c. 294 静态检查器（已就绪并冒烟通过）

- 脚本：`JAV-MultiTag-V2/test/artifacts/v371/t4_prep/check_294_static.js`（只读，node:fs+crypto，不依赖浏览器/读图）。用法 `node check_294_static.js [path]`，输出 JSON（sha256/bytes + 294 #1 换色计数 + #5 CSS 选择器 mentions + 错误处理计数）。
- 冒烟：修正 ROOT 相对层级（4 级）后运行成功，输出 SHA/计数正常；当前为移动靶数字，仅验证脚本可用。
- #1 判据：改后 `oldColor_count(#05b010)=0`、`newColor_count(#15803D)>=8`、`existColor 默认 #2A7B5FFF` 不变。
- #5 判据：新增 CSS 选择器种类数=0（脚本给 `jvSvgSelector_mentions`/`stateIconSelector_mentions` 供 diff 比对；mentions≠最终判据，须改前改后 diff 静态计数）。
- 待 t2 完成后：对稳定 SHA 跑一次取改后数字，与 354 §2.7 基线（8 处 #05b010、jv-svg CSS 规则 0、.jv-state-icon 2 组既有规则）做 C-4 对比。

## 7. 待办（按依赖顺序）

1. t2 完成 → claim t4（写 attempt_id）→ 状态 in_progress。
2. 通道裁定后：跑 C-U7 沙箱五数字 + 294 静态 #1/#5；填 C-U5 改后逐站表（真机部分标未验或由组长取证）。
3. 真机（用户更新插件通知后）：先出逐站一次计划→组长/用户确认→按 217 §5.3 执行→`bsk close`+`bsk browsers`→[] 凭据。
4. 汇总报告落 `JAV-MultiTag-V2/test/artifacts/v371/t4_prep/`，交 t5 独立审查；未验项一律标「未验」。

## 8. 04:21 M1 备测通知后的预跑（非 t4 正式验收，仅备测留痕）

- 源码当前 SHA256=`1949681962E0A0FF9896E60FB9105CB9629842169A071F9D48D3E5DC756D9E7E`（1,596,194 B JS 内容），`node --check` exit=0。M1 报 115 线已落盘（version 3.7.1-test.5 :3；jv115Mark :1567 带 JV_HIT24/JV_GAP4；jv115DetailApply :1605 / jv115DetailOutline :1640 / jv115RowIconHtml :1650；jv115MarkVisibleLinks :12892；jvRescanCore :9912/:9965 挂 setTimeout；三个浮层构造器已删 :26581）。
- 294 静态 `check_294_static.js`：oldColor_count(#05b010)=0、newColor_count(#15803D)=10、existDefault(#2A7B5FFF)=11、verdict=PASS。改前基线 8 处 #05b010（354 §2.7）→改后 0，色值替换已落。**点击区/间距/并集的真机实测仍未验（通道不可用）**。
- C-U7 性能沙箱（现成脚本，均针对同一 SHA 19496819…）：
  - `_t50_cu7_sandbox.js`：19/19 PASS。冷 30 realCalls=30、二轮 realCalls=0/cacheHits=30；跨 origin 不串站；probe 分支/取消守卫静态断言全绿。
  - `_t45_cu7_sandbox.js`：T1 二轮 realCallsDelta=0/cacheHits=30；T2 5 并发 realCalls=1/inflightJoinDelta=4；T3 失败 thrown=2/realCalls=3/inflight.size=0/不写缓存不吞错；TTL=600000。
- 五门预跑（对当前 test/src，node 退出码均 0）：`verify_dead_code` PASS=69/FAIL=0/WARN=2、methods=443/unique=342（M1 已按维护规则把口径常数 :114 从 446/345 同步为 443/342，:112 注释写明删 3 浮层构造器 -3/-3）；`verify_emby_merge` 24/0；`verify_v296_stage2` 217/0；`verify_v294_rework` 64/0；`verify_v291_lazylib` 55/0。
- 以上为备测预跑数字，**非 t4 正式验收**；SHA 若再变须重跑。C-U1 目视/真机逐站仍「未验（浏览器通道=none、本成员无图像输入能力）」。
