# 362｜V3.7.1-test.5｜M4 审查方 t5 独立审查书面结论（终稿）

- 时间：2026-12-20 05:27–05:46（Asia/Shanghai）；审查方：M4-审查工程师（只读审查，0 源码改动 / 0 测试改动 / 0 站点访问 / 0 新进程 / 0 浏览器）
- 授权出处：用户 m00060「现在同意施工」；开工约束由 captain 首条消息下达；本审查报告落盘出处＝captain 05:37「落盘路径：`test/artifacts/v371/_t5_review_report.md`（或你既定路径）」与 05:43 裁定「请在 `_t5_review_report.md` 与 t5 终态中如实留痕…完成后汇报并落盘」。
- 任务：t5 / attempt_id `14ebf1ba-51b1-49f0-9158-55dc811b6a4e`；依赖 t3（M5，DB 协议线）、t4（M2，115/UI 线），均已完成。
- 审查口径：对照 354 号全文，逐项对 §4 第1–7条与 §9.5 第1–7条；按 AGENTS §9 C-4 只问「这改动把哪个数字从 X 变 Y」，finding 不写修法；核对未验边界是否如实标注、证据是否可复现。
- **结论：verdict = pass（静态/沙箱层）；0 未关闭 finding。真机 / C-U1 截图目视 / C-U5 改后四列 / 294 #2 真机实测一律「未验」，不得称「已交付 / 已恢复 / 已解决」；门绿只作「没崩」前置，不作验收。**

## 0. 被审终态与可复现性

| 项 | 实测值 | 依据 |
|---|---|---|
| 被测源码 | `JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js` 3.7.1-test.5，SHA256 `63A4CA2B9522CBA56348CFAF4588C2BB805883ACB2C2186F5E181BD077888B58`，1,837,680 B，28,271 行，mtime 04:24:55 | `git status --porcelain` / Get-FileHash / `git diff --numstat`（1770 加 / 267 删）；审查全程该 sha 未变 |
| 基线 | `14C91E72…D3F3D6`，27,526 行 / 1,788,267 B | `git show HEAD:'JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js'` |
| 四门（本人独立复跑一致） | `verify_v291_lazylib` 55/0；`verify_dead_code` 69/69 fail=0 warn=2；`verify_javdb_v2_protocol` 170/0/0（改前基线 111/0/0 含 26+ 条 `ok(...,true)` 自证桩，已全改真实源码求值）；`_t3_db_sandbox` 201/0 | `test/artifacts/v371/_t3_final_*.log`、`_t3_db_verify_report.md:11-16` |
| 全量门 | 65 门 PASS=3029 / FAIL=0 / WARN=2 / TIMEOUT=0；SHA_BEFORE=SHA_AFTER；GUARD_RESULT=CLEAN | `test/artifacts/v371/t4_prep/validation_report.md:12`、`formal_all_gates_console.log` |
| 复现命令（留痕，非本报告新跑） | `node JAV-MultiTag-V2/test/tests/verify_dead_code.js`、`node JAV-MultiTag-V2/test/tests/verify_javdb_v2_protocol.js`、`node JAV-MultiTag-V2/test/artifacts/v371/_t3_db_sandbox.js`、`node JAV-MultiTag-V2/test/artifacts/v371/t4_prep/cu7_115_union_sandbox.js`、`git diff --numstat` | _t3_db_verify_report.md:57-62、validation_report.md §1 |

## 1. 逐条核对：354 §9.5 第1–7条

1. **协议正确 —— 通过**：规范串 `["JD2", METHOD, pathname, search.slice(1), digest, ts, nonce, id].join("\n")` + HMAC-SHA256 独立复算（Node `crypto`）于 `:6266 jvJdAppSign`、`:6279 jvJdAppBuildRequest`、`:6295 jvJdAppHeaders`；`X-JD-Ts/Nonce/Sign` 与 `X-JD-Device/Key` 按登记/非登记区分；登记 `POST /api/v2/devices`（`:6403`）不带公共参数、body 空串；业务请求 8 个公共参数；`crypto.subtle` 不可用走回退而非旧 MD5；@require 仍 8 条、`buildSignature` 与旧 `jdSignature` 头发送 0 处。`verify_javdb_v2_protocol` 170/0/0（G-1~G-5 真实源码求值，构造 query 与签名 query 逐字节一致）；M5 `_t3_db_verify_report.md:30-36` A~I 九段覆盖。
2. **设备生命周期 —— 通过**：设备键 `jv_javdb_app_device_v1`；`:6416 jvJdAppEnsureDevice` 经 `navigator.locks.request("jvJavdbAppDevice", obtain)`（`:6427-6428`）单飞，obtain 内先 `jvJdAppReadStoredDevice()` 再 `jvJdAppRegisterOnce()`；`:6435 pending.then(clear, clear)` 清 pending；`:6441 jvJdAppInvalidateDevice` 仅相同设备才作废并置空存储；`:6452 jvJdAppRead` 为 `for (let attempt = 0; attempt < 2; attempt++)`（过期作废旧→重登记 1→重放 1，重放失败不再重放）；`getSafeDataKeys()` :5305-5307 仍 9 键，secret 不进导出白名单（§9.3 :178）。`_t3_db_sandbox.js` 201/0 覆盖 B 设备段（5 并发 acquire 登记 1 次、已有存储不登记、登记失败不写存储）。
3. **分类/冷却/回退 —— 通过**：`:6306` 九类分类顺序含 `success:true/1`、`success:0`、null 槽位、401/403、429、426、`DeviceExpired`、`InvalidSignature`、`ResourceNotFound`；`:6335-6372` 冷却 300000 / 30000 / malformed×3（成功清零）、`jvJdAppGate` 400ms 串行；`:6374 jvJdAppSend` 全部 `retry: 0`；`:6730 jvJdRead` App 失败后同一次调用网页回退恰 1 次、两侧全失败合并 Error；网页端 `jvJdWeb*` :6568-6728 走 `/v/<id>/reviews/lastest`、`/lists/related` 且 `retry:0`。M5 已关闭 F1（retry:0 零请求）、F2（App 2xx 缺 status）、H-3（正文实体注入）、created_at:null 抛错四项 finding，均有复跑证据。
4. **解析与显示 —— 通过**：上游同结构 HTML 样本跑真实 `parseReviews/parseRelateds` 与 `displayReviews/displayRelateds`（C-U7，jsdom DOMParser）；G-4a-3 计分口径按 §9.2.7 改为 `.review-title` 作用域 got=3；空态/登录墙/`need_vip`/`hasNext` 分页/网页清单缺计数不出现 `undefined/null`/`score` 夹 0..5；UI 文案 `:17539`「评论暂不可用」、`:24886`「相关清单暂不可用」仅 upgrade-required 且网页回退也失败时显示。
5. **旧契约门 —— 通过（含 1 项已裁定非阻塞说明）**：`verify_v291_lazylib.js` L5-1~L5-3（3 条锁 md5/await buildSignature()===2）→ L5-1a~L5-3c（12 条锁新设计：旧函数移除、jdSignature=0、jvJdAppSign 存在、三头名、Device/Key、md5 @require 仍在、JV_LAZY_LIBS.md5、removeSignature 兼容入口），其余断言未动，55/0；`verify_dead_code.js` 常数同步见 §3。
6. **UI/C-U —— 未验如实标注，不作 finding**：C-U4 不触发（不新增设置项/控件/页签，N/A）；C-U6 本批 catch 改动 `jvWarn` 留痕（`formal_t53_jvwarn.log` 7/7、EMBY 3 处 + 详情 1 处）；C-U7 真函数沙箱五数字见 §2 第4条。C-U1 四类改前/改后同视口截图（javdb/javbus 两站）与结论人结论、C-U5 逐站四列表改后列在 `validation_report.md:58-64`、`cu5_site_table_template.md:12-29` 一律标「未验（通道不可用/待用户通知）」；bcdp backend=none、M2 无图像输入能力，符合 §5 / §9.5(7) 与 captain「真机项先按未验口径审」。
7. **真机 —— 未验如实标注**：354 §9.5(7) / §4(7) 逐站一次取证未执行；`_t3_db_verify_report.md:51-53`（0 浏览器/0 外网/0 TM、jsdom 与浏览器原生 DOMParser 差异）、`validation_report.md:64`、361 号 §6 均无「已恢复/已解决」措辞。

## 2. 逐条核对：354 §4 第1–7条

1. **四路径全覆盖 —— 通过**：P4 造链读 `window.__jv115ItemMap.get(_k115c)` `:7769-7774`（零网络请求，catch→jvWarn）；P3 详情 `:1605 jv115DetailApply` / `:1640 jv115DetailOutline` / `:1650 jv115RowIconHtml` / `:1724 jv115ApplyUnionOutline` / 联动 `:26523-26524`；P2 `:12892 jv115MarkVisibleLinks` + rescan `:9911-9912`/`:9964-9965`；P1 既有链。361 号 §3 逐项「改前无→改后有」行号锚点与源码一致。
2. **命中四表现齐全 —— 通过**：`:1567 jv115Mark`（`__jv115ItemMap.set` :1573）、`:1587 JV_HIT24`、`:1588 JV_GAP4`、`:12679` 写已下载单一入口 + `jv115HasDownSeen` 去重；EMBY 3 处空 catch `:12520`/`:12565`/`:12704` 与详情 1 处 `:26526` 改 `jvWarn` 带原异常，console.error→jvWarn；基线 597 处空 catch 未承诺全改（§4(2) 原文）。
3. **双门 —— 通过（门仅前置）**：施工轮实测 65 门 3029/0/2/0（新门加入后以实测为准，§9.5(5) 允许），SHA_BEFORE=SHA_AFTER=`63A4CA2B…888B58`，GUARD_RESULT=CLEAN；门绿不作验收。
4. **C-U7 五数字 —— 通过**：`_t50` 19/19；`_t45` 冷启动 realCalls=30、二轮 delta=0/cacheHits=30；跨上下文 realCalls=0/persistHits=30；5 并发 realCalls=1/inflightJoinDelta=4；失败不缓存 thrown=2/calls=2；115 union 沙箱 9/9（等价 DOM createElementNS=3、jvApplyColor=1→2、`jvApplyHighlight` 真调用=1 且二次幂等、outlineSettledSkip=1）。`validation_report.md:23-31`。
5. **C-U1/C-U5 齐全 —— 未验如实标注**：C-U1 截图/目视标「未验（通道不可用）」；C-U5 18 行全量清单改后四列全「未验」，改前基线来自 350 §1.3，未沿用改前「无污染」结论（§4(5)「缺一不可称交付」据此不成立为「已交付」，书面结论已声明）。
6. **294 五风险 —— 静态可算项通过，真机项未验**：#1 `#05b010` 0 处 / `#15803D` 10 处 / `existColor` 默认 `#2A7B5FFF` 11 处（`check_294_static.js` ↔ `formal_294_static.json` 逐值一致）；#2 `box-sizing:content-box;padding:5px;background:transparent;margin-left:4px;` 叠 14×14 = 24×24 为 CSS 推断，**真机实测未验**；#3 `margin-left:4px` ≥4px、`title` 区分；#4 详情逐行图标 `:26510`（`a.jhs-115-row-icon`）、取消多条命中浮层（删 `createMatchDetailElement`/`positionDetailElement`/`addOutsideClickHandler` 3 构造器），单/多条双入口目标集静态一致；#5 新增 CSS 选择器种类数=0（逐行 82/82、style 块 33/33、块内 84/84、diff 新增 0/删除 0，详见 §4）。
7. **真机 —— 未验如实标注**：逐站一次取证、C-6 站点频次可核项（同一目的最多一次、失败即停、登录态只读一次、`httpRetryCount=3` 放大器、不裸 fetch）未触发；按《真机取证纪律》待用户更新安装插件后通知。

## 3. 门侧常数同步：非阻塞说明（不列入必须修复 finding）

- 实测：`JAV-MultiTag-V2/test/tests/verify_dead_code.js:15` 维护规则原文「口径常数（EXPECTED_METHODS / EXPECTED_UNIQUE）随 src 删改更新，更新须在施工记录写明前后值与原因」；`:111-113` 注释记 354 §2.7④ 取消多条命中浮层删 3 构造器 → methods 446→443、unique 345→342（−3/−3 与删除数一致）；`:114 const EXPECTED_METHODS = 443, EXPECTED_UNIQUE = 342;`；`:219`/`:220` 为 `S-count-methods`/`S-count-unique` 断言；`_t3_final_verify_dead_code.log:2` `[count] methods=443 unique=342 masked_methods=443`、`:56`/`:57` 两条 PASS；`readiness.md:97`、`_t3_db_verify_report.md:12`、361 号 :66 均如实登记。
- 依据：captain 04:22 授权（因 §2.7④ 删 3 构造器，按该门 :15 维护规则同步）；354 §9.5(5) 原写「`verify_dead_code.js` 保持不改」的偏差已由组长裁定并在 361 号 :66 登记「354 §9.5 原『保持不改』已按实际偏差登记」。
- C-4 数字问法：**methods 446→443、unique 345→342**；DEAD/KEEP/其它断言未动；`verify_dead_code` 69/69 fail=0 warn=2（2 WARN 为既有 KNOWN_DEAD getCar / removeNewVideoList）。**非阻塞，不计 finding。**

## 4. finding 闭环留痕（2 项，均未形成 M1 返修额度消耗外的未关闭项）

### F-01（high，已关闭）：文档同步缺口 → 发现→返修→复核关闭

- 发现（05:31–05:36）：grep `3.7.1-test.5|361-V3.7.1|63A4CA2B` 于 `JAV-MultiTag-V2/README.md`、`JAV-MultiTag-V2/CHANGELOG.md`、`JAV-MultiTag-V2/docs/开发日志.md`、`JAV-MultiTag-V2/docs/JAV-MultiTag-V2 功能与实现详解.md` 全部 `No matches found`；README :20 仍写「本轮仅文档，0 源码改动」、:31 基线仍 `3.7.0-test.17`，详解头 :6 仍 2026-12-18 v3.7.1。对应 354 §9.4 第7步「更新 README §0 / CHANGELOG / 开发日志 / 详解头」与 AGENTS §4 文档同步义务。
- C-4 数字问法：**4 份文档本批关键词命中 0 处 → 各 1 处**（0→4 份）；`git diff --numstat` CHANGELOG 12/0、README 3/1、详解头 2/0、开发日志 11/0；mtime README 05:38:29 / CHANGELOG 05:38:38 / 开发日志 05:38:46 / 详解头 05:38:53。
- 返修与复核关闭（05:38–05:40）：M1 于 05:38 并发落盘四份文档；本人 05:40 独立复核 `README.md:19/:20/:31`（3.7.1-test.5 / 203 行 / `63A4CA2B…888B58` / 361 施工记录 / 65 门 3029/0/2 / 真机未验）、`CHANGELOG.md:1-11`（指纹、§9 与 §2–§7 行号表、F1/F2、未验边界）、`docs/开发日志.md:1-10`、`docs/JAV-MultiTag-V2 功能与实现详解.md:6`（头部增补），四份均出现本批条目 → **F-01 关闭**。
- 另：`docs/架构设计.md` 12/1、`notes/文档索引.md` 45/1 亦有本批 diff；架构设计 :1-22 头部为 2026-11-23 基地期旧文，本批条目不在头部，按 §4「架构变化另同步」登记为已同步 diff，不作为 finding。

### F-02（原拟 medium，已撤销）：`validation_report.md:50` 的 82/82 不可复现 → 审查方正则口径差异

- 05:36 本人以整串正则 `(?m)^\s*\.[a-zA-Z][^{]*\{` 复算，报改前/改后 91/91，与 `validation_report.md:50`「改前/改后 82/82」不符，拟列 medium。
- 05:40 按报告同一**逐行**口径独立复算（`-split "`n"` 后逐行 `-match '^[ \t]*\.[a-zA-Z][^{]*\{'`）：改前 82 / 改后 82、style 块 33/33、块内选择器行 84/84、diff 新增 0 / 删除 0，与报告 82/82 完全一致。
- 归因：`\s*` 与 `[^{]*` 在整串多行模式下可跨行吞掉相邻行，91/91 属审查方跨行口径；M2 的 82/82 为逐行口径且可复现。**F-02 系审查口径差异 → 撤销，不列入 M1 findings，不计入返修额度。** C-4 数字问法：新增 CSS 选择器种类数 0→0（结论成立）。

## 5. 未验边界（如实保留，不伪造）

- 真机 Tampermonkey 实机安装 / 真实站点网络 / 浏览器原生 DOMParser：未验，待用户更新安装插件后通知（0 浏览器、0 外网、0 TM）。
- C-U1 改前/改后同视口截图与目视结论（评论加载成功/失败提示、相关清单加载成功/失败、javdb 详情与 javbus 详情）、C-U8 图像能力判定：未验（bcdp backend=none、M2 无图像输入能力）。
- C-U5 全量 18 行逐站表改后四列、294 #2 点击区 24×24 真机实测、354 §4(5) 三类场景截图：未验；改后列不得沿用改前「无污染」结论。
- 门绿仅作「没崩」前置条件；本报告 verdict=pass 仅覆盖静态/沙箱可核项，**不构成「已交付 / 已恢复 / 已解决」**。

## 6. 结论

- 354 §4 第1–7条、§9.5 第1–7条逐项核对完毕；静态/沙箱/门/文档同步证据可复现，数字有改前/改后实测依据。
- finding 共 2 项：F-01（high）经「发现→05:38 返修→05:40 复核关闭」闭环；F-02（原拟 medium）经独立复算确认属审查口径差异并撤销。**0 未关闭 finding，不触发 M1 返修。**
- `verify_dead_code.js` 446/345→443/342 按 04:22 授权 + :15 维护规则 + 实测 443/342 列为非阻塞说明。
- **verdict = pass**；真机、目视、C-U5 改后四列按「未验」声明保留，待用户通知后另行取证，不得据本报告宣称已验收。
