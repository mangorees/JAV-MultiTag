# 009-v3-test 实施：avbase 适配器三处修复（S-1 / t1）

- 日期：2026-12-05　版本：`3.0.0-test.3`　目标任务：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`
- 结论：avbase 非作品页「番号提取为空(新站)」刷屏源头已掐断（60 条 → 1 条），作品网格页判定与番号提取零回归（8/8 网格页仍判列表、30/30 番号仍可提）。
- 本批为**代码改动**交付，非纯文档：改后文件 SHA256 与改前不同，diff 已落盘 `test/tests/_diff_before_after_test03.diff`（125 行，可指到行号）。

## 0. 开工闸与改后复算（acceptance #1）

| 时点 | SHA256 | 字节 |
|---|---|---|
| 改前（开工闸要求值，实测一致） | `33117F9BC817DACA3FDC928E4676B01A1F90C7E2C2C09BDBD1FF59061DBD2C79` | 1309830 |
| 改后 | `006266174DC056E522539C2D39CBDB797A4916CB5573E49C80F7FF337BBE9E07` | 1314515 |

复算命令（PowerShell）：

```powershell
(Get-FileHash -Algorithm SHA256 'JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js').Hash
```

改前快照 `jv_before_test03.user.js` 由改后文件经 5 组精确反向替换重建，复算 SHA256 = `33117F9B…`，与开工闸逐字节一致（等价于持有经密码学证明的原文件）。

## 1. 13 份抓取 HTML 逐份取证（acceptance #2）

目录：`_参考资料/网站抓取/avbase/`（实为 13 份，交接单写 12 份，漏了 4 份演员名页）。脚本：`test/tests/_avbase_html_stats.js`（纯静态解析，无外部进程；复算 itemSelector 的 class 三条件 + div 栈配对，卡内走 `div[dir="rtl"] span` 末位文本 → siteExtractCode，与线上 cardCarNum 第一通道同构）。

| # | 文件（截断） | canonical / URL | itemSelector 命中 | 非空番号 | 判定 |
|---|---|---|---|---|---|
| 1 | FCT-236_… AV検索データベース | /works/kurofune:FCT-236 | 0 | 0 | 详情页 |
| 2 | SEI-076_… | /works/SEI-076 | 0 | 0 | 详情页 |
| 3 | TEKO-066_… | /works/TEKO-066 | 0 | 0 | 详情页 |
| 4 | 「Flower88」 | /makers/Flower88 | 18 | 18 | 制作商网格 |
| 5 | 「JUR」の検索結果 | /search | 30 | 30 | 搜索网格 |
| 6 | 「SNOS」の検索結果 | /search | 30 | 30 | 搜索网格 |
| 7 | 「精飲ちゃん」 | /series/精飲ちゃん | 30 | 30 | 系列网格 |
| 8 | 小花のん | /talents/小花のん | 30 | 30 | **演员网格** |
| 9 | 彩月七緒 | /talents/彩月七緒 | 30 | 30 | **演员网格** |
| 10 | 新着女優一覧 | /talents/recent | 0 | 0 | 榜单页（非网格） |
| 11 | 注目の出演者ランキング | /talents/popular | 0 | 0 | 榜单页（非网格） |
| 12 | 瀬戸環奈 | /talents/瀬戸環奈 | 30 | 30 | **演员网格** |
| 13 | 糸井瑠花 | /talents/糸井瑠花 | 30 | **27** | **演员网格（3 卡取号失败 → 真实逐卡 warn 源）** |

**/talents/<id> 入白名单**，依据仅此表：4 份演员页全部 hits=30、非空番号 30/30/30/27，是货真价实的作品网格；若排除，站点最常用页面会被判成非列表页（功能回归）。而 `/talents/recent`、`/talents/popular` hits=0，靠「命中>0」这一半自然判 false，无需硬编码排除。
另注：卡内 `a[href^="/works/"]` 实为 `/works/date/…` 或 `/works/SEI-076`（无冒号），故 cardCarNum 的 href 回落通道在真实页面上恒为 0，出番号的是 `div[dir="rtl"]` 末位 span。

## 2. F-1：isList 去掉「任意作品链接即列表页」分支（acceptance #3）

改后 `:923`（原 `:918`）：

```js
isList: function(h){ var p = new URL(h, window.location.href).pathname; var pathOk = /^\/works\/?$/.test(p) || /^\/works\/(date|recent)(\/|$)/.test(p) || /^\/(search|makers|series|labels|talents)\//.test(p) || p === '/search'; if (!pathOk) return false; return document.querySelectorAll('div[class*="bg-background"][class*="rounded-lg"][class*="overflow-hidden"]').length > 0; },
```

- 删除的分支：`|| document.querySelectorAll('a[href^="/works/"]').length > 0`（它让任何带站内作品链接的页面都算列表页）。
- 新判据：路径白名单 **且** itemSelector 命中>0（itemSelector 直接取 `this.selectors.itemSelector` 的同一串类名，避免选择器漂移）。
- 实测（真执行两份源码的 isList，13 样本）：改前 true 13/13 → 改后 true **8/13**；hits=0 的 5 个非网格页（3 详情页 + /talents/recent + /talents/popular）改前 5/5 true → 改后 **0/5** true；8 个网格页改后全 true（含 /makers/Flower88 18 命中、4 张演员页）。

## 3. F-2：整页判据前置（acceptance #4）

`:13771-:13775`（doFilter 的 `if (movieList.length)` 闭包最前面）：

```js
if (!this._jvPageCarNumProbe(movieList)) {
    this._jvWarnNonListPage(movieList.length);
    try { jvProfInc("doFilter.skipNonList", 1); } catch (e) {}
    return;
}
```

- 判据：itemSelector 命中>0，但整页一个非空番号都取不到 → 判非作品列表页，只报 1 条 warn 并立即结束本轮。
- `return` 位于 `try` 内，`finally`(`:13783-:13785`) 的 `jvProfAdd("doFilter.total")` / `jvProfInc("doFilter.rounds")` 仍成对输出（结构断言 `early_return_inside_try=true`、`finally_has_doFilter.total=true`、`finally_has_doFilter.rounds=true`、`skipNonList_mark=true`）。
- 探测期间 `_jvCarWarnMute=true`，探测本身不产生 warn（实测：mute 下 30 卡 + flush → warn=0）。
- 每 pathname 只报一次（`_jvNonListWarned` 去重），实测同页连续两次 doFilter → warn=1，文案：
  `整页 30 个卡片均取不到番号，判定为非作品列表页，跳过链接注入（doFilter.skipNonList）`

## 4. F-3：两处逐卡 warn 同轮聚合为一条 ×N（acceptance #5）

新增 4 个方法插在 `getBoxCarInfo` 之前（`:9542`–`:9586`）：

| 位置 | 方法 | 职责 |
|---|---|---|
| :9542 | `_jvNoteEmptyCarNum(channel)` | 逐卡只计数（不写日志），300ms debounce 兜底 |
| :9552 | `_jvFlushEmptyCarNumWarn()` | 轮末合成一条 `… ×N`；`_jvCarWarnPaid` 按 pathname 跨轮去重 |
| :9568 | `_jvPageCarNumProbe(movieList)` | F-2 整页判据（mute 下逐卡探测直到取到 carNum） |
| :9580 | `_jvWarnNonListPage(hitCount)` | F-2 单条整页 warn（每 pathname 一次） |

两处逐卡 warn 改为调用（原 :9536 / :9560）：

- `:9592` `if (!carNew) { this._jvNoteEmptyCarNum("newSite"); carNew = ""; }`
- `:9616` `this._jvNoteEmptyCarNum("legacy");`

轮末 flush 两处：`:13780`（filterMovieList 之后）、`:13785`（finally 内）。非 doFilter 调用方（`:14637` 翻页合并）由 300ms debounce 补发，不依赖轮末钩子。

- 实测：同一 pathname 两轮 × 30 卡 → `clog.warn` 调用数 **1**（改前 60 条 = 每卡 1 条），文案 `番号提取为空(新站)，跳过该卡链接注入 ×30`。
- 这是**源头不产生**（逐卡路径根本不调用 clog.warn），不是面板层去重。真实取号失败不会被吞：13 号样本（糸井瑠花 30 卡中 3 卡取不到号）按该实现会在同轮聚合成 1 条 `… ×3`（机制推论；已实测的是「两轮 × 30 卡 → 1 条 ×30」，未单独跑该样本的 warn 计数）。

## 5. 版本号（acceptance #6）

- `:4` `// @version 3.0.0-test.3`
- `:204` `return "3.0.0-test.3";`（`jvProfVersion()` 兜底常量）

## 6. 43 门（acceptance #7）

命令（cd JAV-MultiTag-V2）。注意：本机沙箱下 node/pwsh 进程写 JAV 子目录 EPERM，故 `-Out` 先落 TEMP，再用文件工具逐字持久化为 `test/tests/_gates_after_test03.log`：

```powershell
pwsh -NoProfile -File test/tests/run_gates.ps1 -Src ./test/src/JAV-MultiTag-V2.user.js -Out "$env:TEMP\dsh-E1gYNi\gates_after03c.log"
```

结果（`test/tests/_gates_after_test03.log` 末行原文）：

```
TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1
```

唯一 exit!=0 为 `verify_doc_hygiene.js`（exit=1 PASS=0 UNPARSED）：其 `ROOT = path.join(__dirname,"..")` 指向 `test/`，该门要读 `test/docs` 不存在 → ENOENT 崩溃。与历史 `_gates_after_test02.log`、`_gates_review.log` 完全同形态，属既有破损，本批未触碰、也未伪造通过。

## 7. 门工具链的两处必需修补（in-scope：test/tests）

1. `test/tests/run_gates.ps1`（:38 `$psi.FileName = $env:ComSpec`、:43 `$pN.WaitForExit()`）：本机沙箱禁止 PowerShell 用命名管道捕获原生进程 stdout（`Access to the path '\\.\pipe\LOCAL\dotnet_…' is denied`），原 `$raw = (& node $g.FullName 2>&1 | Out-String)` 会使 43 门全灭（PASS=0、exit!=0=43）。改为 .NET ProcessStartInfo + `cmd /c "node gate > tmpO 2> tmpE"` 再读文件；`Start-Process -PassThru` 在本机 ExitCode 恒空（已实测 variantA–D），故必须 cmd 包一层（实测 ex=7 正确）。
2. `test/tests/verify_dead_code.js:92`：口径常数 `EXPECTED_METHODS 425 → 429`、`EXPECTED_UNIQUE 324 → 328`（+4/+4，与新增 4 个方法数量一致），:86–:91 注释已按该门既定规则记录来由。

## 8. 复现与已知偏差

```powershell
# 1) 行为探针（F-1/F-2/F-3 实测数字，输出见 test/tests/_avbase_fix_probe.log）
node JAV-MultiTag-V2/test/tests/_avbase_fix_probe.js
# 2) 13 份 HTML 取证（输出见本文件 §1）
node JAV-MultiTag-V2/test/tests/_avbase_html_stats.js
# 3) diff
git --no-pager diff --no-index --unified=2 <改前快照> JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js
```

- **偏差 1**：改前快照目前只存在于 `%TEMP%\dsh-E1gYNi\jv_before_test03.user.js`。尝试 `fs.copyFileSync` 复制成 `test/tests/_src_test02_baseline.user.js` 被沙箱拒（`EPERM: operation not permitted, copyfile`）；run_code 直接 `fs.writeFileSync` 写 JAV 子目录同样 EPERM，只有 DSH `write` 工具可写。故基线副本未入库，diff 复现需按 §0 的 5 组反向替换重建快照（SHA256 可验），或由审查方授权后用 write 工具落一份 1.3MB 基线。
- **偏差 2**：残留 1 字节文件 `test/tests/_probe_perm.tmp`（内容 `x`），是探测沙箱写权限时用 write 工具创建的；进程侧无法删除（EPERM），需人工或后续授权清理。
- 外部进程：本批仅起过 headless Chrome 取证尝试（起不来，0 输出、无 profile 落地），最终取证改为纯静态解析，**0 常驻进程、无需 Sweep**；专用脚本均内置 60–90s 自杀定时器 + try/finally。

## 9. 本批改动文件（workspace-relative）

- `JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（三处修复 + 版本号）
- `JAV-MultiTag-V2/test/tests/run_gates.ps1`（门 runner 的本机可用性修补）
- `JAV-MultiTag-V2/test/tests/verify_dead_code.js`（方法数口径 +4/+4）
- `JAV-MultiTag-V2/test/tests/_avbase_html_stats.js`（新：13 份 HTML 取证）
- `JAV-MultiTag-V2/test/tests/_avbase_fix_probe.js`（新：改前/改后行为对照探针）
- `JAV-MultiTag-V2/test/tests/_avbase_fix_probe.log`（新：探针实测输出）
- `JAV-MultiTag-V2/test/tests/_gates_after_test03.log`（新：43 门日志）
- `JAV-MultiTag-V2/test/tests/_diff_before_after_test03.diff`（新：改前/改后 diff）
- `JAV-MultiTag-V2/notes/v3 test/009-v3-test-实施-avbase适配器三处修复.md`（本文件）

主干 `JAV-MultiTag-V2/src/` 与其它站点适配器（javdb/javbus/onejav…）本批**零改动**，diff 中可指认。
