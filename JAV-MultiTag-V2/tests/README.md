# V2 验证门（tests/）

从 V0.02 归档 `verify_*` 脚本迁移/精简而来。纪律：**行为优先于形态、双向自证、SKIP≠PASS、不编造验证**。
所有门只读、零第三方依赖，运行：`node tests/<脚本名>`，exit 0=无 FAIL，1=有 FAIL。

> **当前口径（V2.9.17 / 2026-12-04）**：43 门，TOTAL_PASS 与逐门数字以 `notes/V2.9.2/143-V2.9.17-实施方-141返修施工记录.md` 为准；下表是 V2.5.4 时期的 25 门历史清单，之后新增的门（v280_layer1~4 / v290_* / v291_* / v292 / v294 / v296_stage2 / v2911_undef_gate / doc_hygiene / **dead_code（70 条，含扁平粗扫两级判据与掩码器自证）** 等）未逐一登记进表。
> `verify_*.log`、`_carlist_dump.json`、`_carlist_snapshot_*.json` 等大文件是行为门的离线数据夹具（最大 8.1MB），`.gitignore` 已排除、不入库，可按需重建；勿手工编辑。
> `.gitignore:12` 的 `tests/_*` 规则会吞掉下划线前缀的任何新文件——新增说明文档一律用非下划线名（121 审查 M11）。

| 门 | 来源 | 验什么 | 当前结果 |
|---|---|---|---|
| `verify_header_coverage.js` | 归档同名门（架构无关改造） | @match/@include 覆盖已支持站且不被 @exclude；五站 GAP 明示；批 3 起 A 组 8 域 + sukebei 转入 `supported` 由本门守住 | PASS 31 / FAIL 0 / GAP 0 |
| `verify_no_dead_wiring.js` | 归档同名门（六态配对+新站符号可解析性） | 六态符号"定义即挂载"防 057 D3；W-17~W-20 防 JhsError/matchMovieList 新站 bug 复发 | PASS 20 / FAIL 0 |
| `verify_site_samples.js` | 本次五站施工自建 | 用 `_参考资料/网站抓取/` 五站真实 HTML 样本验证 `siteExtractCode`（FC2 三形态/jav321 单字母 v008/javranking/javday/Tiny_kuzu_1214 不误匹配 + 批次A新增 2 条 sukebei 真实标题提号 ABP-340） | PASS 12 / FAIL 0 |
| `verify_tier1_pure.js` | 第一梯队自建 | 从 src 抽纯函数区块执行，验证番号识别层/58表归一/封面清洗/B键URL/联动暴露的关键样本 | PASS 15 / FAIL 0 |
| `verify_sync_combo.js` | 跨站同步+连击自建 | 20 符号计数 + 15 D3 定义-消费配对（写端包装/监听回写/连击绑定）+ 合并逻辑单测（近窗 rank/远窗 LWW/归一/delta/apply）+ 批次A新增 §3 广播 500ms 防抖时序 10 条 + **R-21/R-34 设置跨站镜像 26 条（含时间戳最新写入方胜出）**（`JV_SYNC_SETTING_KEY` 键名与读写封装、仅本域为空才拉镜像防反向覆盖、`saveSetting` 落库后镜像回 GM、`jvSyncStartup` 播种早于 `getCarList`）| PASS 81 / FAIL 0 |
| `verify_emby_dup.js` | 批次B自建（R-41/F-1/F-2/F-5 后扩至 101 条；**V2.5.4 扩至 118 条**：归一判定层 `jvEmbyCodeKey`/`jvEmbyNameKey`/`jvEmbyPickItem`/`jvEmbyHitFor`，跨形态漏检修复 + 模糊误报修复 + 多条目挑对 + `query.limit` 2→10，并让 mock 的 `key` 复现真实 `jvCarCodeKeyRaw` 的剥数字前缀规则） | 从 src 抽 `V2-EMBY-DUP-*` 区块执行（mock gmHttp/__jvCarCode/clog）：cfg/query/hit、jvCheckEmby 命中/未命中/空码/连不上 null/token 头注入、jvMapLimit 限流保序、高亮三件套备份还原幂等、jvApplyHighlight 默认命中/reverse/跳过、jvBuildHasDownRecords 构造 | PASS 118 / FAIL 0 |
| `verify_tierc_pure.js` | 批次C自建 | 从 src 抽 jvLinkCfg 区块（到 `function jvCreateLink`）+ `V2-RELEASE-DATE-*` 区块执行（mock window/storageManager）：三优先级 override>setting>默认/空串回落/jvApplyColor 底色、发行日期双正则/归一化/缓存命中不请求/网络命中写缓存/查不到不写缓存 | PASS 27 / FAIL 0 |
| `verify_db_migrate.js` | 批次D自建 | 从 src 抽 `V2-DB-MIGRATE-*` 区块执行（mock storageManager.forage/legacyForage/localStorage/clog）：9 表清单/值计数/快照判定/三分支（幂等/不覆盖/新空旧有才搬）/真实逐表搬迁/先搬后验计数/幂等标记/不覆盖/异常静默 | PASS 31 / FAIL 0 |
| `verify_tiere_ui.js` | 批次E自建 | 源码结构断言：#10 两控件存在+无默认值 / #9 对照表容器 class 非 id + 动态从 DOM 读键位与标签 + 无写死映射 + loadForm/saveForm 双处刷新 / #12 三默认键核对 + 四态无默认值 | PASS 19 / FAIL 0 |
| `verify_tierf_ui.js` | 批次F自建 | 源码结构断言：#1 重排序6参数控件+配置读取+运行期正则+jvResortPageUrl第3参+抓取循环+load/save接线+默认值不回归 / #5 磁力独立配色 jvMagnetColor 定义+同源缓存+UI+4处消费点 / #7 发行日期缓存开关（默认启用、typeof guard 回落、读写受控）/ #2 EMBY7项控件核实+triggerOnload/isEmby 无逻辑不新增 | PASS 45 / FAIL 0 |
| `verify_tierg_ui.js` | 批次G自建 | 源码结构断言：#3/#4 三控件（checkbox×2 + textarea）+ load 回填/save 写入 / 同步索引 jvBuildLocalCodeIndex（缓存读取+`[,;\s]` 分隔+Set 去重+jvCarCodeKey 正规化+truthy）/ jvLocalCodeHit（懒加载+enable 门+has+force 映射+异常回落）/ 本地 L 标记（localHit+existColor+span.jv-local-icon+文案 L+#243fbf）/ 两处 then 触发索引构建 / 四抽取边界未破坏 | PASS 37 / FAIL 0 |
| `verify_tierh_ui.js` | 批次H自建（R-38 后 74 条：`openLinkInSameTab` 默认关 + 一次性迁移 + 面板回填三态判定） | 源码结构断言：#6 EE 语义改造（openLinkInSameTab 默认 true + jvCfgTruthy/jvOpenTarget 按 URL origin 复用同名标签 + jvOpen/jvBindDelegates 消费点 + 连击表新增 renderLinks(ee)、openSite 改绑 oo + 原 5 动作名保留）/ #11 修饰键分支可配置（selfModKey/secondaryModKey/fc2CodePattern/comboIntervalMs + jvModPressed + jvIsFc2 可配置正则）/ 5 控件 + load/save 接线 / 门抽取边界与逐字串守卫（sync_combo/tiere_ui/tierc_pure/tier1_pure 不被破坏） | PASS 74 / FAIL 0 |
| `verify_batch1to4.js` | 收尾 F-4 自建 | 13 项决策批 1~批 4 新链路的结构契约（76 条，R-19 后 B3-8 改切函数体 + 新增 B3-8b；R-22 后选择器去 `a.` 前缀）：批 1（胶囊默认 false / 六态不进胶囊 / `jvMountStateIcon` 三注入点 / 六态联动② 走 `hasDown` / `ss` 只还原且收回门禁 / 还原用 textNode+normalize）、批 2（`isHotkeyFormat` 认 meta·cmd / `judgeHotkey` 拆双路 / 不再 throw / 空串=关闭 / 分组标题≥20 / 面板顺序 / 新站 hover 预览）、批 3（A 组 8 域 @match / 废弃旧名不进 @match / `SITE_ADAPTERS` 仍 6 个 / 轻量层早退在选择器前 / 第 7 键 zz + 控件 / TAB 三列 / 仅 sukebei / #8 两 tip 与缓存键 + 徽标 host）、批 4（`webdav*2` 零残留 / 三个 `*2` 仍在脱敏名单 / `isAuto` 签名 / `__autobak__` + KEEP=3 / 默认 NO / 锁名独立 / 时间戳仅成功后写 / 先备份再 prune / 只删前缀 / keep 防删光 / 单条失败不中断 / 自动模式静默） | PASS 76 / FAIL 0 |
| `verify_panel_template.js` | R-35 回归门（设置面板打不开）| 抽出 `settingHtml` 模板字面量，用真实作用域同名 stub 求值：不抛错 / 侧栏 7 项 / 内容面板 7 个 / `saveBtn` + `jvSettingSearch` 在 / 三段跳转模板 `data-tip` 里 `${code}` 以字面保留 / 模板内无未转义的 `${code}` | PASS 12 / FAIL 0 |
| `verify_reset_auth.js` | R-44 自建 | 「重置跨源授权」按钮：唯一性 / `utils.q` 二次确认 / 摘 svg + 清 `data-jv-emby` / 双通道自检 / 剪贴板+控制台+弹窗三处输出 / **不改数据边界**（函数体内无 `saveCarList`/`importData`/`saveSetting`/`location.reload`）/ 探测词取页面真实番号 | PASS 33 / FAIL 0 |
| `verify_code_prefix.js` | F-4 自建 | 数字前缀提取：`JV_CODE_SEG`/`JV_CODE_PREFIX_RE`/`JV_CODE_LOOSE_RE`/`JV_CODE_NOISE_RE` 存在与形状、`jvCodeSegAccept` 拼接黑名单、13 条数字前缀样本 ×2 提取器、8 条普通番号零回归、7 条噪声黑名单、4 条同 key 归一 | PASS 76 / FAIL 0 |
| `verify_code_key.js` | F-7 自建 | `jvCarCodeKey` 下划线分隔收敛 + `INST`/`INSTV` 字母段归一、`jvCarCodeVariants` 同步、`jvScriptVersion()` 读 `GM_info.script.version`、面板 footer 与日志头动态版本 | PASS 31 / FAIL 0 |
| `verify_emby_cache.js` | F-2 自建 | 进程内响应缓存：同词只发一次 / 不同 token 端点不串味 / 清空后重查 / 抛错不缓存 / GM 回落写缓存 / TTL 过期删除 | PASS 33 / FAIL 0 |
| `verify_emby_merge.js` | F-3 自建 | 两路合并：并发两次同词只发 1 次（in-flight 复用）/ 完成后清理 / 失败不残留 / 失败后可重试 | PASS 24 / FAIL 0 |
| `verify_overwrite_guard.js` | F-10 自建 | `jvFilterOverwritable` 覆盖保护：favorite/waitDown/noRes/空放行、filter/hasWatch 保留、同 key 取受保护值、入参去重、空码忽略、顺序保持、整份脚本可解析 | PASS 32 / FAIL 0 |
| `verify_sukebei_badge_inline.js` | R-39 之二自建 | 绿「📥 已下载」徽标行内化：`newSiteTagCss` static、三分支 tagHtml、`data-jv-tag-inline` 点击拦截、`splitText` 切口插入、`jvTitleCodeRe(carNum2)` 定位 | PASS 20 / FAIL 0 |
| `verify_sukebei_sup_dom.js` | R-37 自建 | `<sup>` 拆分番号的跨节点切链接（Node 侧 DOM shim，14 条） | PASS 14 / FAIL 0 |
| `verify_search_terms.js` | F-11 自建 | 三搜索按钮归一化：`jvSearchTerms` 定义与位置、磁力搜索候选回退接线（`terms`/`ti`、命中即停、`encodeURIComponent(term)`、缓存键用 `term`）、SubTitleCat 两处绑定与归一 key 本地比较、迅雷候选循环、14 组行为断言（前缀补全/FC2 三形态/零回归/空值去重） | PASS 44 / FAIL 0 |
| `verify_write_key.js` | F-6 自建 | 写库归一 key：`jvCarListKeyOf`/`jvCarListKeyIndex`/`jvCarListFindByKey` 定义与接线、旧 O(n) `find` 已移除、`getCar`/`updateCarInfo`/`removeCar`/`batchRemoveCars` 全走归一、存量合并迁移 `jvMigrateDuplicateCarCodes`（幂等标记/主记录取最早/状态优先级/updateDate 取最大）、跨形态互查与索引增量 | PASS 56 / FAIL 0 |
| `verify_fullsync.js` | F-8+F-9 自建 | 全库同步：`#fullSyncEmbyBtn` 存在/唯一/同组/已绑定、`JV_FULLSYNC_PAGE_LIMIT=20000` 与并发 3、五个函数定义、全库路径不用逐条查、`JV_OVERWRITE_PROTECTED` 跳过 filter/hasWatch、预览含真实数字与收藏红字、写前快照 `jv_fullsync_snapshot`、单次 put + 清缓存；行为断言 8 条本地库对账 | PASS 62 / FAIL 0 |

> **25 门合计 PASS 1023 / FAIL 0**（76 + 31 + **118** + 33 + 24 + 31 + 20 + 32 + 12 + 33 + 12 + 20 + 14 + 81 + 15 + 27 + 19 + 45 + 37 + 74 + 76 + 31 + **44 + 56 + 62**）。V2.0.7 发版时 22 门 844 全绿；F-6/F-8/F-9/F-11 施工后（2.0.8）补跑新增三门合计 1006；V2.0.9 仅改 CSS 与按钮行结构，门数与断言数不变，`node --check` exit=0；**V2.5.4 归一判定层施工后 `verify_emby_dup` 101→118，合计 1023**。
> 语义探针（非门、不进 CI 口径）四支：`_probe_batch1.js` 23 / `_probe_batch2.js` 62 / `_probe_batch3.js` **86**（R-22 后重写为「就地升级 + span」五块；R-26 后点击委托断言拆成 keep-href 放行 + ours-span 接管两条，共 86 条）/ `_probe_batch4.js` 63，合计 **234** 条全 PASS，覆盖 `new Function` 抽取执行与迷你 DOM 级行为。
> GAP 不是 FAIL：五站已适配（五站 @match 已加入），头部门 GAP 已转 0（重跑确认）。
> 真机验证另记在 `notes/V1.0.0/060-V1.0.0-实施方-13项决策施工记录.md` §真机验证（2026-11-26 已执行：sukebei 13 项全过、A 组 6/8 域可验），静态门不能替代真机。
> `verify_site_samples.js` 用 `__dirname/..` 定位本目录 `_参考资料/网站抓取/`（2026-12-20 归正：原为工作区根样本的 `__dirname/../..`，`_参考资料/` 已移入项目内），从 tests/ 目录运行。
> `verify_tier1_pure.js` 用 `new Function` 执行抽出的纯函数区块（mock window/storage/GM），单测番号识别 URE-143/FC2/PRED-906/v008→V-008/Tiny_kuzu 不误匹配、归一 123ABC-456→ABC456/FC2族/58表 SHH→116SHH、封面 url(&quot;) 清洗、B键 URL 拼 ? 与 replace。
