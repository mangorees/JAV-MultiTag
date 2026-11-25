# V2 验证门（tests/）

从 V0.02 归档 `verify_*` 脚本迁移/精简而来。纪律：**行为优先于形态、双向自证、SKIP≠PASS、不编造验证**。
所有门只读、零第三方依赖，运行：`node tests/<脚本名>`，exit 0=无 FAIL，1=有 FAIL。

| 门 | 来源 | 验什么 | 当前结果 |
|---|---|---|---|
| `verify_header_coverage.js` | 归档同名门（架构无关改造） | @match/@include 覆盖已支持站且不被 @exclude；五站 GAP 明示 | PASS 13 / FAIL 0 / GAP 0 |
| `verify_no_dead_wiring.js` | 归档同名门（六态配对+新站符号可解析性） | 六态符号"定义即挂载"防 057 D3；W-17~W-20 防 JhsError/matchMovieList 新站 bug 复发 | PASS 20 / FAIL 0 |
| `verify_site_samples.js` | 本次五站施工自建 | 用 `_参考资料/网站抓取/` 五站真实 HTML 样本验证 `siteExtractCode`（FC2 三形态/jav321 单字母 v008/javranking/javday/Tiny_kuzu_1214 不误匹配 + 批次A新增 2 条 sukebei 真实标题提号 ABP-340） | PASS 12 / FAIL 0 |
| `verify_tier1_pure.js` | 第一梯队自建 | 从 src 抽纯函数区块执行，验证番号识别层/58表归一/封面清洗/B键URL/联动暴露的关键样本 | PASS 15 / FAIL 0 |
| `verify_sync_combo.js` | 跨站同步+连击自建 | 20 符号计数 + 15 D3 定义-消费配对（写端包装/监听回写/连击绑定）+ 合并逻辑单测（近窗 rank/远窗 LWW/归一/delta/apply）+ 批次A新增 §3 广播 500ms 防抖时序 10 条 | PASS 55 / FAIL 0 |
| `verify_emby_dup.js` | 批次B自建 | 从 src 抽 `V2-EMBY-DUP-*` 区块执行（mock gmHttp/__jvCarCode/clog）：cfg/query/hit、jvCheckEmby 命中/未命中/空码/连不上 null/token 头注入、jvMapLimit 限流保序、高亮三件套备份还原幂等、jvApplyHighlight 默认命中/reverse/跳过、jvBuildHasDownRecords 构造 | PASS 42 / FAIL 0 |
| `verify_tierc_pure.js` | 批次C自建 | 从 src 抽 jvLinkCfg 区块（到 `function jvCreateLink`）+ `V2-RELEASE-DATE-*` 区块执行（mock window/storageManager）：三优先级 override>setting>默认/空串回落/jvApplyColor 底色、发行日期双正则/归一化/缓存命中不请求/网络命中写缓存/查不到不写缓存 | PASS 27 / FAIL 0 |
| `verify_db_migrate.js` | 批次D自建 | 从 src 抽 `V2-DB-MIGRATE-*` 区块执行（mock storageManager.forage/legacyForage/localStorage/clog）：9 表清单/值计数/快照判定/三分支（幂等/不覆盖/新空旧有才搬）/真实逐表搬迁/先搬后验计数/幂等标记/不覆盖/异常静默 | PASS 31 / FAIL 0 |
| `verify_tiere_ui.js` | 批次E自建 | 源码结构断言：#10 两控件存在+无默认值 / #9 对照表容器 class 非 id + 动态从 DOM 读键位与标签 + 无写死映射 + loadForm/saveForm 双处刷新 / #12 三默认键核对 + 四态无默认值 | PASS 19 / FAIL 0 |
| `verify_tierf_ui.js` | 批次F自建 | 源码结构断言：#1 重排序6参数控件+配置读取+运行期正则+jvResortPageUrl第3参+抓取循环+load/save接线+默认值不回归 / #5 磁力独立配色 jvMagnetColor 定义+同源缓存+UI+4处消费点 / #7 发行日期缓存开关（默认启用、typeof guard 回落、读写受控）/ #2 EMBY7项控件核实+triggerOnload/isEmby 无逻辑不新增 | PASS 45 / FAIL 0 |
| `verify_tierg_ui.js` | 批次G自建 | 源码结构断言：#3/#4 三控件（checkbox×2 + textarea）+ load 回填/save 写入 / 同步索引 jvBuildLocalCodeIndex（缓存读取+`[,;\s]` 分隔+Set 去重+jvCarCodeKey 正规化+truthy）/ jvLocalCodeHit（懒加载+enable 门+has+force 映射+异常回落）/ 本地 L 标记（localHit+existColor+span.jv-local-icon+文案 L+#243fbf）/ 两处 then 触发索引构建 / 四抽取边界未破坏 | PASS 37 / FAIL 0 |
| `verify_tierh_ui.js` | 批次H自建 | 源码结构断言：#6 EE 语义改造（openLinkInSameTab 默认 true + jvCfgTruthy/jvOpenTarget 按 URL origin 复用同名标签 + jvOpen/jvBindDelegates 消费点 + 6 键连击表新增 renderLinks(ee)、openSite 改绑 oo + 原 5 动作名保留）/ #11 修饰键分支可配置（selfModKey/secondaryModKey/fc2CodePattern/comboIntervalMs + jvModPressed + jvIsFc2 可配置正则）/ 5 控件 + load/save 接线 / 门抽取边界与逐字串守卫（sync_combo/tiere_ui/tierc_pure/tier1_pure 不被破坏） | PASS 63 / FAIL 0 |

> 十二门合计 379 条断言 FAIL=0（13+20+12+15+55+42+27+31+19+45+37+63）。
> GAP 不是 FAIL：五站已适配（五站 @match 已加入），头部门 GAP 已转 0（重跑确认）。
> 真机验证另记在 `notes/06-V2施工原则与执行日志.md`，静态门不能替代真机。
> `verify_site_samples.js` 用 `__dirname/../..` 定位工作区根样本的 `_参考资料/网站抓取/`，从 tests/ 目录运行。
> `verify_tier1_pure.js` 用 `new Function` 执行抽出的纯函数区块（mock window/storage/GM），单测番号识别 URE-143/FC2/PRED-906/v008→V-008/Tiny_kuzu 不误匹配、归一 123ABC-456→ABC456/FC2族/58表 SHH→116SHH、封面 url(&quot;) 清洗、B键 URL 拼 ? 与 replace。
