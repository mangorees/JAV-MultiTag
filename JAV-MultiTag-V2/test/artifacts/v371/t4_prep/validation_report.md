# t4 [T3] 115 线正式验证报告（稳定 SHA 63A4CA2B）

- 成员：M2-验证115与UI（attempt_id `32ea47e0-3a9c-4592-ab23-945e0f22f179`）
- 被测源：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`
- 稳定终态：SHA256 `63A4CA2B9522CBA56348CFAF4588C2BB805883ACB2C2186F5E181BD077888B58`，1,837,680 B，28,271 行（LF split），mtime `2026-12-20T04:24:55.6512985+08:00`，全轮验证前后未再改。
- 证据目录：`JAV-MultiTag-V2/test/artifacts/v371/t4_prep/`
- 纪律：C-4 门绿只作前置证据，不当验收；未真机/未目视项一律标「未验」，不伪造截图或数字。

## 1. 六门/65 门门测（内外层双门）

- 命令：`pwsh -NoProfile -File JAV-MultiTag-V2/test/tests/run_gates.ps1 -Src JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js -Out JAV-MultiTag-V2/test/artifacts/v371/t4_prep/formal_all_gates.log`
- 结果：`TOTAL | gates=65 | PASS=3029 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=0`，`SHA_BEFORE=SHA_AFTER=63A4CA2B…888B58`，`SHA_SAME=True`，`EXIT=0`。
- 收尾凭据：`GUARD_RESULT=CLEAN` / `CLEAN: 0 roots / 0 dirs`。
- 证据：`formal_all_gates_console.log`、`formal_all_gates.log`。
- `node --check` 被测源：exit=0。

## 2. C-U7 真函数沙箱（五数字 + 等价 DOM 节点/调用次数）

### 2.1 缓存五数字（既有 harness，真函数沙箱）

| 数字 | 实测 | 证据 |
|---|---|---|
| 冷启动 | `realCalls=30` | `formal_t50.log`、`formal_t45.log` |
| 同上下文二轮 | `realCallsDelta=0`、`cacheHits=30` | `formal_t50.log`、`formal_t45.log` |
| 跨上下文同源 | `realCalls=0`、`persistHits=30` | `formal_t50.log` |
| 5 并发合并 | `realCalls=1`、`inflightJoinDelta=4` | `formal_t45.log` |
| 失败不缓存 | `thrown=2`、`calls=2`、`cache.has(k)=false`、`inflight.size=0` | `formal_t45_t3.log` |
| 重试放大器 | `httpRetryCount=3` 已计入；`t3` 失败 thrown=2 对应 realCalls=3 | `formal_t45.log` |

- `formal_t50.log`：19/19 PASS，EXIT=0；origin 分键 `jv115MatchCacheV1::https://javdb.com` vs `javbus.com`；probe 分支/取消守卫 `finalizeAborted=2`、`cancel` 守卫=4、gen 校验=5 全绿。
- `formal_t45.log`：TTL=600000；T3 失败 `thrown=2/realCalls=3/inflight.size=0/finalOk=true`；T4 compact `FC2-PPV-12345=fc212345`。EXIT=0。
- `formal_t45_t3.log`：A 纯失败 `calls=2/cache.has=false`；B 失败带缓存 `calls=0/cache 未变`；C 成功 `list=[{"videoId":"NEW"}]`。EXIT=0。

### 2.2 115 线等价 DOM 节点数/调用次数 + 并集描边同轮一次幂等（新建沙箱）

- 脚本：`cu7_115_union_sandbox.js`（node:vm 抽取 `test/src` 真函数 `jv115Mark` / `jv115RowIconHtml` / `jv115ApplyUnionOutline` / `jvOutlineStyleCanon` / `jvOutlineStateSettled`，fake DOM/storage，不访问网络/浏览器，不改源码）。
- 结果：`pass=9 fail=0 EXIT=0`，证据 `formal_cu7_115_union.log`。
- 关键数字：
  - 首次 `jv115Mark`：svg 子节点=1、`createElementNS` 调用=3、`jvApplyColor` 调用=1、`__jv115ItemMap.size=1`、`data-jv-115="1"`、色值 `#15803D`。
  - 二次 `jv115Mark`：svg 子节点仍=1、`createElementNS` 仍=3、`jvApplyColor`=2（幂等不新建 svg，仍按幂等改色）。
  - 并集同轮：首次 `jvApplyHighlight` 真调用=1、描边节点=2、并集键 `["a","b"]`（A∪B）；同轮二次 `jvApplyHighlight` 真调用仍=1、描边节点仍=2、`outlineSettledSkip=1`。
  - 过期轮次：round 不匹配时 `jvApplyHighlight=0`、并集键清空、`outlineStaleRound=1`。
  - 描边开关关闭：`jvApplyHighlight=0`、并集键 null、`outlineDisabled=1`。
  - 命中区/间距内联样式：`box-sizing:content-box;padding:5px;background:transparent;margin-left:4px;`（14px 本体 + 5px padding → ≥24×24；双图标 gap 4px）。

## 3. 294 五风险（静态 #1/#5 + #2/#3/#4 可算项）

- 脚本：`check_294_static.js`，结果 `formal_294_static.json`（sha 与被测源一致）。
- #1 色值：改前 `#05b010`=8 处 → 改后 `oldColor_count=0`；`newColor_count(#15803D)=10`；`existColor 默认 #2A7B5FFF`=11 处（未变）。verdict=PASS。
- #5 新增 CSS 选择器：`git diff --numstat`=1770/267；改前/改后 class 选择器规则行 `^\s*\.[a-zA-Z][^{]*\{` 均=82，新增 CSS 选择器种类数=0。`styleBlockCount=33`、`jvSvgSelector_mentions=0`、`stateIconSelector_mentions=2`、`inlineStyleWrites=10`。
- #2 命中区 ≥24×24（可算项）：`JV_HIT24="box-sizing:content-box;padding:5px;background:transparent;"`（:1587,:12682）与 `jv115RowIconHtml` 内联（:1651）——14px 本体 + 2×5px padding = 24×24，静态可算；真机目视仍归组长。
- #3 双图标 ≥4px（可算项）：`JV_GAP4="margin-left:4px;"`（:1588,:1651,:12682），静态可算；真机目视仍归组长。
- #4 `#15803D` 目视可区分：静态只确认色值已落地（10 处），目视可区分须真机，归组长。
- #6 catch 留痕：`jvWarn_calls=164`、`consoleError_calls=66`；`formal_t53_jvwarn.log` 7/7 PASS（W1~W5 每个 catch 恰 1 条 jvWarn 含原异常文本且不 rethrow；W6 正常路径 warns=0/flushCalls=2/listeners=1/1；W7 visible 时 warns=0/flushCalls=0）。

## 4. C-U5 逐站点适配核对表

- 交付件：`cu5_site_table_template.md`（18 行四列，改前基线来自 350 §1.3，改后四列现为「未验」）。判定纪律：改后列未取证前一律写「未验」，不沿用改前「无污染」结论；真机按 217 §5.3 每站一次、失败即停。
- 本轮仅静态可算：新增 CSS 选择器种类数=0、`jvSvgSelector_mentions=0`；跨源样式覆盖/登录弹层遮罩命中、6 轻量 host 的 P4 造链波及均须真机/目视，标「未验」。

## 5. 未验项（如实标注，不伪造）

- **C-U1 三类场景改前/改后同视口截图**：`未验（通道不可用）`。M2 当前模型 `hy4flash-free` 无图像输入能力（t1 已实测 `read_image` 报 `model hy4flash-free does not declare image input`，cua 委托 `APP_APPROVAL_UNAVAILABLE`）；bcdp backend=none 且无浏览器二进制。C-U1 目视结论人由组长担任（t1 组长裁定），M2 只提供路径/脚本，不出目视结论。
- **真机逐站一次取证**：`未验待用户通知`。未读 217 §5.3 逐站计划并经用户通知前不动浏览器；C-6 站点频次（同一目的最多一次、失败即停、登录态只读一次、计入 `httpRetryCount=3`、不裸 fetch 绕闸门）未触发。
- **改前造链场景截图**：改前既有缺口（t1 已登记），不阻塞施工。

## 6. 过期 harness（out-of-scope，非产品失败）

- `_t44_b01_review_sandbox.js`：`FN_NOT_FOUND jvPluginGridCols`；`_t44_b03_review_sandbox.js`：`BIND_NOT_FOUND`；`_t60_review_sandbox.js`：pass=16/fail=3（失败项为 v370 插件开关渲染特性，非 354 本批 115 线）——均为过期 v370 harness，不对本批下结论。证据 `formal_t44_render.log`、`formal_t44_b03.log`、`formal_t60_render.log`。
- `_t46_persist_lazy_sandbox.js` / `_t47_persist_lazy_sandbox.js`：对本稳定 SHA 报 `FAIL T1c persist` / `FAIL T2 persistTTL` 后 `SANDBOX_ERROR TypeError: Cannot read properties of undefined (reading 'length') at …:80:161`。根因：源码 `jv115PersistRead` 已重构（grep 0 hits，`jv115PersistSanitizeEntry` 4 hits），旧 harness 抽取接口漂移——harness 过期，非产品失败。证据 `formal__t46_persist_lazy_sandbox.log`、`formal__t47_persist_lazy_sandbox.log`。

## 7. 结论

- 本批 115 线可静态/沙箱验证项全部通过：65 门 3029/0/2/0、C-U7 五数字与等价 DOM/并集幂等（9/9）、294 静态 #1/#5 与 #2/#3/#4 可算项、C-U5 18 行登记表、node --check 全绿。
- 需真机/目视的 C-U1 截图、294 #2/#3/#4 目视、C-U5 改后四列、真机逐站一次：标「未验（通道不可用 / 待用户通知）」，由组长（具备图像输入能力）在通道恢复后接手，M2 提供路径/脚本与逐站计划。
- 未发现阻塞下游的验证失败；过期 harness 漂移已登记，不作为本批失败。
