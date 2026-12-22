# JAV-MultiTag-V2 功能与实现详解

> **面向读者**：维护者 / 二次开发者。
> **文档性质**：实现级全景文档，逐项列支每个功能与每个小细项（做什么·怎么触发·怎么实现·边界与坑），并附使用说明。

> **2026-12-23 增补（test 线 `3.7.1-test.11`，未发正式版；真机未验）**：**修复 test9/test10 全站无脚本缺陷**——`arch/src/entry.js` 原 L16020/L16022 两个样式占位符（`ui/styles/jv-init-help-style.js`、`ui/styles/jv-help-container-style.js`）被误插进 `jvCsLeaseWrite` 函数体，产物中 `const jvInitHelpStyle`/`const jvHelpContainerStyle` 落入函数作用域，顶层 `helpHtml`/`initHelp` 模板求值期引用触发 `ReferenceError: jvHelpContainerStyle is not defined`（真机 Console 实测），启动 IIFE 未执行。本版将两占位符移回顶层 CSS 占位符区（`entry.js` L2892/L2893），产物恢复顶层 const（`jvInitHelpStyle` L3013、`jvHelpContainerStyle` L3036，均先于使用点 L21648/L21420）；版本三处升 `3.7.1-test.11`。装配产物 `arch/out/release-test11/build/JAV-MultiTag.user.js` **28,542 行 / 1,910,416 B / sha256 `1C4DA5C1FF9AC4097B0FD7D1B38441D4D9DDE1182606C9953B2BBD161DA58156`**；同源 `.meta.js` 125 行 / 17,237 B / `778165592B4BF09DC27D39FCAE94B6B5E739CDD96212BF5B9AF000D885B73B70`；`node --check` exit 0；**真名原件直跑 65 门** 65/2912/0/2/0/1（`arch/out/release-test11/gates_65_final.log`）、行为锁 46/46（`arch/out/release-test11/locks_46.log`）；施工时未做真机/截图/目视；**用户于 2026-12-23 00:06 自报安装 test.11 后「好了，可以用了。」（用户侧确认）**。

> **2026-12-22 增补（test 线 `3.7.1-test.10`，未发正式版；真机取证另由其他团队承担，本轮未验）**：装配产物 `arch/out/release-test10/build/JAV-MultiTag.user.js` **28,544 行（split("\n")）/ 1,910,418 字节 / sha256 `4FCDA1AB37542F8EA1ED8D58DEA271127BC8C4F3653E8C072F65B919015B07D7`**；同源 `.meta.js` 125 行 / 17,237 B / `DC44E62E6CF910B37B0B0E7465EEF815CEB25F980B2B3B72A7C209EB5DE0EAA7`；版本源 `arch/src/entry.js:4` `@version 3.7.1-test.10`、`:136` `JV_DEBUG_NS_VERSION`、`:317` 兜底三处同改，与 test.9 发布态逐字节仅差三处版本字符串。本轮治理 t7 观察项：O-5 C4/K3 目录前缀白名单＝净收紧并纳入正式安装产物名 `JAV-MultiTag.user.js`（保留门镜像名 `JAV-MultiTag-V2.user.js`，非白名单仍判红）；**O-6 52 门逐行独立审计 VERDICT=pass**（`arch/out/batch2c-verify/O6-gates-line-audit.md`）：52/52 门断言调用计数逐门零变化（2334→2334）、gatesWithFewerAsserts=0、0 删除/0 计数削减/0 负断言移除/0 条件删减，改动全落 10 类适配；未逐行曾 42 门（多行 29 + write_key 1/0 + 12×1/1），「15 门 SRC-only」实为 13 门 SRC env + 2 门单行语义改动；O-7 README §0 验收门口径改真名原件直跑并注明 `gate-view/` 镜像不再必需。**真名原件直跑 65 门** PASS 2912 / FAIL 0 / WARN 2 / exit!=0 1（唯一非零为缺 jsdom 环境门，基线既有；`arch/out/release-test10/gates_65_final.log`），行为锁 46/46（均 `--product` 指新产物）；真机/截图/目视一律「未验」。

> **2026-12-22 增补（test 线 `3.7.1-test.9`，未发正式版；真机取证另由其他团队承担，本轮未验）**：装配产物 `arch/out/release-test9/build/JAV-MultiTag.user.js` **28,544 行（split("\n")）/ 1,910,415 字节 / sha256 `D818518BB8ABDE3B3B81FB79E0535B5971A57D8480EC1D60A060C448E6249C41`**；同源 `.meta.js` 125 行 / 17,236 B / `4C5EBCB2A1A1866F3DBA0DCE615021DC0D4E2CAFBC9A45FCC7A4B4C9C64483D1`；版本源 `arch/src/entry.js:4` `@version 3.7.1-test.9`、`:317` 兜底同改。U-4 CSS 32/32（CSS-07 返回值回归已修，3 initCss append 与基线逐字节等价）；U-3 全局 72/72 无待定（17→`__JV_DEBUG__`、10 统一命名空间、45 迁闭包，window 全局名 75→46→0）；U-6 启动显式阶段表 P0→P4、U-7 11 簇合并（#0/#3 不同义、#13 模板文本不合并）、U-8 6 处静默 catch 注释登记。原件 65 门 PASS 2912 / FAIL 0 / WARN 2 / exit!=0 1（唯一非零为缺 jsdom 环境门，基线既有），行为锁 46/46；t7 独立复核 PASS（`arch/out/batch2c-verify/T5-verify-round1-report.md`）。真机/截图/目视一律「未验」。

> **2026-12-21 增补（test 线 `3.7.1-test.8`，未发正式版；按用户明确指令放弃真机/截图/目视验证）**：装配产物 `arch/out/s4s5release/build/JAV-MultiTag.user.js` **28,310 行（split("\n")）/ 1,898,810 字节 / sha256 `554FC5E96BAABA7DE3F46E38E023CC1F8F2C6EAA2213DF835BC2D99E17C747C3`**；同源 `.meta.js` 17,236 B / `34A3C23E5CDF8BCCCCE69727177CEA90D345F688BFD704A9EEF5F5E718C84AF2`；版本源 `arch/src/entry.js:4` `@version 3.7.1-test.8`、`:249` 兜底同改。S4 残留 U-1~U-3（`this.getBean` 72→0、裸 `unsafeWindow` 49/24 行→4/3 行、`window.__jv*` 72 项逐项署名删 0）；S5 剩余 U-4~U-8（CSS 5 常量搬 `ui/styles/` 产物逐字节不变、4 大函数搬新模块纯搬移同哈希、U-6 启动链与 U-7 JS 去重实测无收益登记不做、U-8 同步抛错分支 1 处生效）；65 门 3078/0；产物行级 diff 28,284→28,310 行（changed 240 行全归因 U-2 等价改写）。t6 独立复核 PASS（`arch/out/s4s5/S4S5_FINAL_VERIFY_REPORT_20261221.md`）。真机/截图/目视按用户令放弃，一律标「未验」。

> **2026-12-20 增补（test 线 `3.7.1-test.5`，未发正式版、未真机）**：`test/src/JAV-MultiTag-V2.user.js` **28,271 行（split("\n")）/ 1,837,680 字节 / CR=0 / sha256 `63A4CA2B9522CBA56348CFAF4588C2BB805883ACB2C2186F5E181BD077888B58`**（354 号 §9 + §2–§7，t2 施工记录 `notes/V3.7.0/361-V3.7.1-test.5-实施工程师-t2-354施工记录.md`）。①**§9 DB 评论/相关清单（JavDB App X-JD v2 协议 + 网页回退）**：`JV_JD_APP_PROFILE`（`:6128`，official 1.9.44 / android）与 `jvJdApp*`——设备登记 `POST /api/v2/devices`、存储键 `jv_javdb_app_device_v1`、单飞串行、DeviceExpired 作废旧→重登记 1 次→重放 1 次；`jvJdAppSign`（`:6266`）规范串字段序 `JD2/METHOD/pathname/search/digest/ts/nonce/id` + HMAC-SHA256（`crypto.subtle` 不可用走回退，不回落旧 MD5）；`jvJdAppHeaders`（`:6295`）`X-JD-Ts/Nonce/Sign/Device/Key`；`jvJdAppClassify`（`:6306`）九类 ok/unauthorized/forbidden/not_found/rate_limited/server/network/bad_request/malformed；冷却 upgrade/protocol 300s、rate-limit 30s、malformed×3 300s、成功清零；`jvJdRead`（`:6730`）App 先、失败同一次调用网页回退恰 1 次、全部 `retry:0`、两侧全失败合并错误；`javDbApi.getReviews/related`（`:6776/:6783`）改走 `jvJdRead`；旧 `buildSignature` 与 `jdSignature` 头发送、`jhs_jdsignature` 读写清零，`removeSignature` 保留；`@require` 仍 8 条、blueimp-md5 与 `JV_LAZY_LIBS.md5` 保留（只移签名使用）；评论 UI（`:17526–17635`）与相关清单 UI（`:24875–24935`）配空态/登录墙/need_vip/合并错误/`hasNext` 分页/字段兼容。②**§2–§7 115 查重覆盖面同步 EMBY**：P4 造链即时读 `window.__jv115ItemMap`（`:7769–7774`，零新增请求）；P3 详情全联动 `jv115DetailApply`（`:1605`）/`jv115DetailOutline`（`:1640`）/`jv115RowIconHtml`（`:1650`）/逐行图标 `:26510`，复用 `jv115Mark`（`:1567`）与 `jvMarkEmbyHitsAsHasDown`；多条命中不再弹匹配明细浮层，列表 115 图标点击委托（`:9997–10010`）；P2 可见补标 `jv115MarkVisibleLinks`（`:12892`）+ rescan 挂接；复用 `enable115Match`，无新设置项。③**294 五风险**：`#05b010`→`#15803D`（0 残留 / 10 处新色，`existColor` 默认 11 处不变）；命中区 ≥24×24 透明 padding（`JV_HIT24` `:1587`）+ 相邻 ≥4px（`JV_GAP4` `:1588`）+ `title` 区分；详情双入口目标集一致；新增 CSS 选择器 0。④实现中修 F1 `gmRequest` `retry:0`（`Math.max(1, …)`，`:10750–10752`）与 F2/F2-b `jvJdAppSend` 2xx 归一 `{status:200,data:raw}`。门 65 门 3029/0/2（`test/artifacts/v371/t2_gates_inner.log`）；正式 `src/` 3.7.1 未动，真机/C-U1/C-U4/C-U5 未验。

> **2026-12-18 版本更新**：现行正式版 `JAV-MultiTag` v3.7.1（`src/` **26,768 行 / 1,735,016 字节 / CR=0 / sha256 `0FC90C3742EF3A3668584D8FC96639722F2D037A665664236686076C410F7720`**，由 test 线 `3.7.0-test.17` 整份并入，仅 `:4`/`:244` 两处版本号不同）。上文行数/sha 为 3.6.0 历史沿革。

> **口径修正（2026-12-22，391 号批 1-B）：上方 2026-12-21 test.8 增补为历史部分收口事实，非 U-1~U-11 全量完成（U-3 删 0、U-4 仅 5/32、U-6/U-7 登记不做、U-9/U-10 未关闭、65 门为镜像适配视图）；现状与全量收口范围以 `notes/V3.7.0/390-V3.7.1-test.8-组长-S4-S5缺口报告.md` 与 `notes/V3.7.0/391-V3.7.1-test.9-组长-面向插件化的全量收口施工计划（规划稿）.md` 为准。以下 v3.6.0/v3.7.1 历史沿革保留不改。**

> **对象**：`JAV-MultiTag` v3.6.0（正式版 `src/` **24240 行 / 1551776 字节 / 纯 LF（CR=0） / sha256 `1F9D2693711667924CA3D98114325DF879C59A2FEB5C24DF42C399EF54974FC9`**（2026-12-14 r2：头部 `@downloadURL`/`@updateURL` 改指本项目 GitHub Release，+3 行）；r1 为 24237 行 / 1551372 字节 / sha256 `D1B51FD279530B59411D05E626880655F27260F24D2918761A6B1644983ECB93`，2026-12-14 由探索主线 `test/src`（`3.6.0-test.4`）整份并入，两处版本号外逐字节相同；上一版 3.5.1 为 24351 行 / 1555356 字节 / sha256 `D7FE3AC133A077D734009950816F29429F9BCBA6859AB9EB5A4D8136D1C31BB6`；**`test/src` 与正式 `src` 现只差 `L4` `@version` 与 `L241` `jvProfVersion()` 兜底两行**；3.6.0 并入内容＝`232` 方案 C0~C3（5-A `langs:` 四块去缩进 / 1-B `parseSukebei`+`parseU3C3` 合并 / 3-① `cssText` 三处 class 化 / P-1 打点 / 7-A `acceptNode` 死码清理（唯一真实性能收益）/ 1-A 六态写库抽 `jvSaveSixStatus`），净 −114 行 / −3,984 字节，定性**技术债治理非性能优化**；**正式包 3.6.0 未在 Tampermonkey 实机安装，一律标「未验」**；以下为历史沿革）—— 2026-12-14 真机验收期补 `jvProfNewStats` 四个计数器槽（`doFilter.skipSameSig`/`doFilter.skipNonList`/`autoBackup.backoff`/`autoBackup.fail`，判定逻辑一字未改），另在 `jvSyncPingCacheInvalidate` 的 ping 回调里补一次 `JV_SYNC_DELTA_KEY` 补读（治隐藏标签暂存期丢笔）** —— `225` 全站进站卡顿修复批 C/A/B（**全子项做完**，用户 m00824「全部做完、不得按方案A部分修改」）**+ 批 C-2 跨站同步补漏（用户 m01445「同步的问题认真定位、妥善修改」）**：**批 C-2 同步**（`jvBackupStateGet` `test/src:2389`/`Set` `:2417`/`Remove` `:2436` 把备份三态从 origin 隔离的 localStorage 搬到 GM 跨站键 `jv_autobackup_state_*`，未获 `@grant GM_deleteValue` 故用空串哨兵且默认值必须 `void 0`；`jvSyncJournalMark` `:9026`/`jvSyncJournalCatchUp` `:9033` 让 `visibilitychange` 切回时重放 journal 环，补「冻结/关页/document-idle 前」三条漏收）；**批 C 自有节点判定**（`jvHasOwnAttr` `test/src:7821` 改 `data-jv-` 前缀扫描；`jvOwnClsRe` `:7799` 补 `jv-newsite-entry-bar`/`jv-newsite-entry-fallback`/`jv-newsite-toolbox`/`jv-entry-narrow`/`jv-inject-btns`；`tool-box`/`status-tag` 单列 `jvOwnAmbClsRe` `:7802` 须过 `jvOwnAncestor` `:7806` 父链 3 层判定；`jvOwnNode` `:7829` 三段式），治「注入产物被观察器判非自有 ⇒ `jvRescan` 自激 ⇒ 全页重扫」；**批 A 去重**（`jvRescan` `:7616` 外壳 `__jvRescanBusy` 单飞 + `jvRescanCore` `:7625`；`doFilter(force)` `:16561` 轮级签名 = 卡片数 + `__jvListRev` + 逐卡 `.status-tag` 文本，同签名 `doFilter.skipSameSig` 跳过重绘，`force` 不写 `_lastSig`；`_jvFitSealed` WeakSet 逐卡记忆 + 站点级 30s 封存；**A-4 全落**：`jvRectOf` `:1921` 矩形复用器 + `jvRectInvalidate`、`jvEntryBoxOverflows` `:1936` 接 `rectCache` 第三参、`jvMountEntryBox` `:1999` 三处锚点高度共用 `_rc`、`addSvgBtnNewSite` `:21314` 写读分离三段（判据 `jvCardFitOk` `:21345` 未改）、`JV_AVOID_SCAN_MAX=32` 候选预算 `:1866`、`jvLinkifyAnyPage(roots,force)` `:6295` 5s 整页闸 + `jvLinkifyLightRoot` `:6170` 50ms cardScope 复用、`JV_AVOID_MEMO` `:1821` 2s 同参缓存并回写 `JV_AVOID_STATE`）；**批 B 备份退避 + 序列化后置**（`checkAutoBackup` `:20539` 新增 `jhs_time_autoBackupFail`/`jhs_autoBackupFailCount`，`Math.min(24*36e5, 36e5*Math.pow(2, failCnt-1))`，成功即清、`jhs_time_autoBackup` 语义不变；`backupDataByWebDav` `:20426` 的 `uploadContent` 移到 `webDavApi.backup()` 前独立成行）；**批 C-2 同步补漏**（备份三态搬到 GM 键 `jv_autobackup_state_*` 四站共用一条备份链；journal 环在 `visibilitychange` 切回时补跑）；52 门 **2323**/0（新门 `verify_v350t9_perf.js` 49/49）；**真机 0/7 未验**。此前探索主线 `3.5.0-test.8`（23,953 行 / 1,529,734 字节 / sha256 `E1404E58…9AF5766`，D-5 锚点容器纵向判据 + D-6 `data-jv-avoid` 标记，221）。以下正式版内容 —— **三批内容** —— **批 A 重绘链收口**：A1 六态快照按库代次重建（`__jvStatusSnapshotRev` + `jvBuildStatusSnapshot` 代次守卫 + `jvScheduleStatusSnapshotRebuild` 去抖，清快照连代次置 `-1`）、`IS_WAIT_CHECK` 空 text 治本（`_paintStatusTag` 分支内「确有旧角标才 `remove()`」，`filterReason`/`isCounted` 两处加 `tag` 判空、空 `tag` 落 `currentPageWaitCheckCount++`）、D3 `ImageHoverPreview` 实例泄漏（置新实例前 `destroy()` 并置 `null`）、D7 JavDB 高清图死分支（删 `itemNode`+`newSrc2` 整段，补 `newSrc === img.src` 时置 `hdReplaced`）、A2 `jv_release_date_cache` 上限（`JV_RELEASE_CACHE_MAX = 3000`，写前按 `date` 升序淘汰）；**批 B 六态读写收口**：B-1 `showFilteredStateTag` 独立开关（同时管 `.status-tag` 与 `.jv-state-icon`，详情页六钮不受影响，默认隐藏）、B-2 「取消标识（双击 `ll`）」（`JV_COMBO_KEYS` 第 8 键 `comboClearStatusHotKey` + `jvClearCurrentStatus` / `jvStripStatusFromLinks` / `jvClearTarget`，读→清→写同槽位、走 `jvSetItemCore` 不入队口，派生屏蔽不可取消）、`_jvRepaintCardStatus` 补空 `status` 分支；**批 C fc2cmadb 新站化**：`SITE_ADAPTERS` 第 9 项 `fc2cmadb`（`div.card.card-sm` / 主列表容器 / `figure img, figure span.object-contain`，番号从 `a[href*="/articles/"]` 取裸数字派生 `FC2-PPV-<数字>`，修掉轻量站 `pickCode` 把 CDN 路径 `w276` 拆成 `W-276` 的错号），`JV_LIGHT_SITE_HOSTS`/`JV_LIGHT_SITE_NAV_SEL`/`JV_LIGHT_SITE_L2_HOSTS` 三处同步移除；46 门 2112/0；**三批真机 A 6/6、B 10/10、C 6/6（均在探索线 `test/src` 取证），正式包为本版逐字节并入（diff 2/2）、未独立装机**；此前 v3.2.6（正式版 `src/` 22621 行 / 1434103 字节 / 纯 LF（CR=0） / sha256 `9EB1CBD7A809124CC22FBD69347883D369AA67ED1E3881EF825FA9169265C260`；**探索主线 `test/src/` 当时 `3.2.5-test.18`**，22621 行 / 1434119 字节 / 纯 LF（CR=0） / sha256 `B106C44F07AF838B45C22E2CD46835337DBEA500A7E98274AEC9DA3D3E6E46EC`，**已整份并入该正式版**（`git diff --no-index --numstat test/src src` = 2/2，仅 `src:4` `@version` 与 `src:235` `jvProfVersion()` 两行版本号不同）；test.16~test.18 内容：R-45 FC2 番号降维（`jvFc2DigitCode` `src:5657` / `jvOpen()` 内 `src:5711` 重赋 `code` / FC2 默认模板三处改 `/articles/${code}` / 老用户一次性迁移 `jvMigrateFc2Site` `src:4473` 挂 `src:4625`）、bcl 错峰 `_jvBclKick` `src:15170`、`jvSyncStartup` 拆 early/late（`src:7772` / `src:7802`）、死键 `jv_fullsync_snapshot` 清理（`src:9360`）、I-22 快照三段打点（`src:5067` / `src:5076` / `src:5082`，export 行 `src:257-260`）、演员唤醒计数成功即清零（`src:15429`）；46 门 2111/0、**正式包未真机验**；此前 v3.2.5 正式版（21904 行 / 1382488 字节 / sha256 `71EC7A29…A8A223A5`）；此前 `3.2.5-test.4`，22225 行 / 1405558 字节 / 纯 LF（CR=0） / sha256 `75D6E84C5E046CE17E2D48480F256EA2C77EC51B1DDAE8F9E393674FE4948991`，批次 3+4 合并交付（G-1 十六站通配 `@include` 全域子域 / G-2 `jvLinkifyAnyPage` 全域文本层 / G-3 `jvLinkifyHtmlString` 评论区 / P1-6 列数上限 12）；此前 `3.2.5-test.3`，22167 行 / 1400760 字节 / sha256 `9DDB31159AA9022945094168D342BCAEEF66E924ED122C957AB8D6C44567E5B4`，批次 2 已真机验证）。**`test/` 3.2.5-test.3 批次 2 内容**（FC2 前缀链接化 B 方案 `jvFc2ExpandMatch` `test/src:4810-4846` + 多番号并列 `jvFindCodeSpans`/`jvExtractCarCodes`/`jvLinkifyLightTextNodeMulti` `test/src:6331-6418`、`test/src:5238-5263` + 点分日期 `JV_OU_CODE_SRC` `test/src:853-856` + N-1 识别降噪三层 `jvCodeSegAccept` + 自动渲染默认开 `jvAutoRenderCfg` `test/src:5507`）；真机取证见 `CHANGELOG.md` 同日条目。正式版 2026-12-07 3.2.5：R-40 FC2 番号在所有点击分支都走 FC2 模板 —— `jvOpen()` 把 `jvIsFc2(code, cfg)` 提到分支链首（`src:5281-5298`），`data-jv-keep-href` 分支补 FC2 判定并让 FC2 优先于修饰键分派（`src:6056-6071`），修「Ctrl+点击 FC2 跳 DB 站（用户把主站模板设成 javdb 且 `selfModKey=ctrl`）/ Shift+点击 FC2 跳 javbus」；对齐上游 JEL `Jellyfin番号过滤.user.js:2265-2301` 的 `type==='fc2'` 语义；43 门 1974/0、**未真机验**，证据 `tests/_r40_probe.js` 函数级对照 5 组修正）。此前 2026-12-07 正式版 3.2.4：test.20~test.21 并入 —— 14 项 UI 一致性优化（列表网格 `repeat(auto-fill,minmax(280px,1fr))` `src:1087`、avbase 三键/详情页六态键/两处跳页/设置入口全改渐变胶囊、loading 改 36px 圆环 `src:8954`、药丸圆角统一 6px + `#25b1dc`→`#0891b2` `src:14876`、高分辨率 8/10 列断点 `src:1321`、`≤768px` 设置侧栏转横排 `src:15875`、横排最小宽 320px `src:17594`）/ 翻译失败由红字改静默移除 `$loadingElement.remove()`（`src:20692`）；并入时为过静态门把「药丸字号」与「侧栏 160px」各拆成独立一条（`src:1283-1289`、`src:15869-15872`，选择器与声明一字未改、渲染等价）；43 门 1974/0、**未真机验**）。此前 2026-12-07 正式版 3.2.3：test.17~test.19 并入 —— avbase 列数/宽度接现有两滑块（`src:1225-1300`，`jvApplyAvbaseGrid()` 写单一 `<style id="jv-avbase-grid">`，N=列数上限 + 保底自动降列 `track = max(保底, calc((100%+16px)/N − 16.5px))`）/ 保底随版式走（`src:1251-1261`，横卡 232 / 竖卡 180，`jvAvbCardMin()` 读 `data-jv-avb-vertical`）/ 竖卡 3:4 + 番号行折行（`src:1256-1300`，主行 flex-column、封面 `aspect-ratio:3/4`、头部 `flex-wrap:wrap` + 番号行 `flex:1 1 100%`）；43 门 1971/0、真机 test.19 已验。此前 2026-12-07 正式版 3.2.2：test.13~test.16 并入 —— avbase 列数解锁（`src:1238-1253`，容器解锁宽度 + `repeat(auto-fill,minmax(320px,1fr))`，四档视口 2→3/5/7/8 列）/ 更新通道切断与内嵌图标（`src:1-12`，删 greasyfork 558525 的 `@downloadURL`/`@updateURL`、`@icon`/`@icon64` 改 data URI）/ avbase 六态药丸回番号行内（`src:14765-14800`，`padding:0 6px`+11px 字号+8px 圆角+`data-jv-avb-pill="2"` 版本戳；首页 boxSelector 补 gap-2 `src:938-943`；真机 30 卡 30 药丸 63×14、与番号中心差 1px）；43 门 1971/0、真机 test.16 已验；此前 2026-12-06 正式版 3.2.1：test.11~test.12 并入 —— D6 跨站库快照引导 + 增量 journal（`src:6831-6837`、`src:7005-7021`、`src:7032-7285`）/ avbase 六态徽标落点修复（`src:14713-14772`）；43 门 1971/0、真机 test.11/test.12 已验；此前 2026-12-06 正式版 3.2.0：test.7~test.10 全部并入 —— 六态键本页定向重绘 `_jvRepaintCardStatus`（`src:14517`）/ prof 两段分记（`src:129`、`src:216`）/ 翻译缓存 A1–A5（`src:13753-13803`）/ 派生索引 6 Set 按库版本缓存（`src:14079-14098`）/ 启动期 GM 镜像 + 空闲校准（`src:1708`）；43 门 1971/0、三站冷热真机通过；此前 3.0.0-test.6：21427 行前身 **20881 行 / 1318468 字节 / sha256 `41B7306B08BDD4DFBCC91C35CC228B3A14B32AD1A3E9E08EA5079F4416A96846`**；2026-12-05 S-1 avbase 修复批次入库：D1 卡片番号精确选择器 / D2 首页 `/` 入列表白名单 / D3 空号 warn 按卡片去重 / EMBY 读数三修；43 门 1970/0、三站真机通过；此前 v3.0.0 血线（未合入当前 `src/`）为 V3 施工：`handleAction` 重写为乐观 UI（先画→再存→后台补名→最后广播，`src:13663`）/ 新增 `jvRepaintCode`（`src:4048`）单番号局部重画 / `_paintStatusTag` 加第 7 形参 `opts` 软更新分支（`src:13388`、`src:13432`，不 remove 不重建）/ 新增 `jvBackfillCarNames`（`src:4151`）/ 图片高度整理加 `data-jv-height-done` 标记降频（`jvClearHeightDone` `src:19210`）/ 9 门版本正则改形状断言；43 门 1970 全绿，Tampermonkey 实机未验，详见 `CHANGELOG.md` 3.0.0 与 `docs/开发日志.md` 同日条目。此前 v2.9.17（20139 行 / 1259677 字节 / sha256 `4D1B9A207EB83B68AB7D53D76A5E761C8A8EB8C43CBDB78497C31A0A25325D9D`）为 141 返修：删 `javDbApi.buildSignature` 死属性（javDbApi 现 4 成员）/ write_key 补 getCarFast 正向断言 61→62 / 死码门四类不验声明；43 门 1970 全绿，Tampermonkey 实机未验，详见 `notes/V2.9.2/143`。此前 v2.9.16（20140 行 / 1259713 字节 / sha256 `FB7ADF30…53ADD02`）为 139 返修（免VIP 移除 -298 行（HitShowPlugin/TOP250Plugin 两插件 + javDbApi playback/login/top250/markDataListHtml + _updateImgServer + jhs_appAuthorization；javDbApi 9→5，md5/buildSignature 仅保评论与相关）/ Fc2By123AvPlugin getBean 判空 / 死码门 33→70（M-2b 扁平粗扫两级判据 + 掩码器四自证 + D3 原文匹配 + DEAD_2_9_16 8 条）；门首跑抓到 getCar/removeNewVideoList 两条新死码候选登 KNOWN_DEAD 待 141；43 门 1969 全绿，Tampermonkey 实机未验，详见 `notes/V2.9.2/140`。此前 v2.9.15（20438 行 / 1276657 字节 / sha256 `634A6C26…A5CB0FA`）为 127 返修（级联死码清理 -182 行 / 新门 verify_dead_code 33 条），详见 `notes/V2.9.2/128`；此前 v2.9.14（20620 行 / 1285928 字节 / sha256 `8703703D…7B889`）为 123/124 返修（删 18 个零调用符号 -383 行 / 调试 console.log 11→1 / @connect 指令行 33→31 / O-2 补告警 / 门侧 N-1~N-5+O-4），详见 `notes/V2.9.2/125`；此前 v2.9.13（21004 行 / 1308965 字节 / sha256 `6CDB24BC…BF5D2`）为 121 返修（M1-M15），详见 `notes/V2.9.2/122`；再前 v2.9.12（20753 行 / 1304898 字节 / sha256 `BAB9A315…BE7EAF5E`）为 119 返修（N1-N19），详见 `notes/V2.9.2/120`；再前 v2.9.11（20893 行 / 1298478 字节 / sha256 `29BEDC74…8CB6F`）为 117 返修（G1-G7），详见 `notes/V2.9.2/118`；再前 v2.9.10（20887 行 / 1297100 字节 / sha256 `7ED446A7…E39192`）为 115 复核返修，详见 `notes/V2.9.2/116`；再前 v2.9.9 阶段2+3+4 见 `notes/V2.9.2/114`）。**2026-12-03 增补（V2.9.8 阶段2 三次返修：审查方 `110` §三 N1~N3——N1 恢复链三条「失败当成功」路径全部堵死（`keys()` 失败抛 `JV_RESTORE_KEYS_UNREADABLE`、删多余键失败抛 `JV_RESTORE_PRUNE_FAILED`、新增 `jvImportCleanupMarks` 先删 journal 再删快照）、新增 `restored` 阶段使重启只做幂等收尾不再重放旧快照、N2 `written` 改带 owner+keys+写后摘要三项校验（`jvImportDigestOf`/`jvImportDigestOfKeys`/`jvImportVerifyWritten`）后才清快照、N3 `jvReadImportJournal` 读失败改返回 `{__readError:true}` 哨兵与 `null` 区分并让四处互斥判据与恢复入口全部中止/告警；`verify_v296_stage2` 129→155，40 门 1790 全绿；详见 `notes/V2.9.2/111`）（**2026-12-02 增补（V2.9.6 阶段2「数据与凭据安全」：B5 导入原子化+回滚（校验前移、不再整库 clear、清+写+读回校验整段入同一写队列、`jv_import_journal`/`jv_import_rollback` 双键 + 启动 `jvImportRecoverIfNeeded` 兜底、写统一 `noSync` 成功后队外补发一次 delta、两个导入入口补 catch）/ B6 凭据脱敏（补 `apiKey`/`translateApiKey` 等 10 项 + 正则兜底 + 递归到嵌套对象/数组，日志只报数量）/ B7 白名单（Q-1：`jv_fullsync_snapshot` 不纳入，行为零变化）/ B8 判据同源（`jvRemoveKeys` 归一集合预判与实删共用，连带摘女优表入队）；40 门 1716 全绿、真机未验，见 `notes/V2.9.2/107` 与 5.B.41）**；**2026-12-02 增补（V2.9.5 阶段1 二次返修：审查方 `105` §三 重复 delta 发布 / §四 远端 RMW 整体入队 / 同族自查全库同步写现状表；39 门 1629 全绿、真机未验，见 `notes/V2.9.2/106` 与 5.B.40）**；**2026-12-02 增补（V2.9.7 阶段2 二次返修：审查方 `108` §二 R1 恢复失败保住 journal+快照且可重试 / R2 原库读失败中止导入不再当空库 / R3 超深与循环引用改安全占位不再原样导出 / R4 启动恢复提到一切读写之前 / §三 owner 二次复核与提交前复核；同族自查 exportDataSafe 全键脱敏、jvMigrateDb 读失败放弃迁移、清库路径入 journal、清空按钮补 catch；40 门 1764 全绿、真机未验，见 `notes/V2.9.2/109` 与 5.B.42）**
> 
> **2026-12-02 增补（V2.9.4 阶段1 返工——审查方 `m00971` 四条阻断全部认账重写：**阻断1 队列语义**（删覆盖整段 await 的 `__jvWriteActive`，改 `__jvTaskDepth` + 任务内再入队直接抛错；拆 `jvSetItemCore`（不入队）/ 公共 `setItem_fn`（入队后调 core）；`updateCarInfo`/`batchSaveBlacklistCarList`/`removeCar`/`batchRemoveCars` 整段 RMW 入队；delta 触发点下沉到 core、远端合并 `noSync` 防回环）/ **阻断2 生产链生成 record**（collect 阶段按记录造完整 record，治「新增收藏仍丢」）/ **阻断3 统一全库写口**（`jvReplaceCarListCore` + GM 键 `jv_sync_cache_ping` 跨 origin 缓存失效 + 合并前先丢旧缓存）/ **阻断4 设置镜像重读合并**（`jvMergeSettingForPatch` 逐键合并 + 冲突告警 + 承认 get→set 非 CAS；`getSetting` 已缓存也做同步版本探测）/ 附带墓碑写回取并集与 `jvStatusMergeOrderRuntime` 运行时统一生成序；`node --check` EXIT=0，**39 门 1610 条全绿**，详见 5.B.39 与 `notes/V2.9.2/104`；**真机未复装复测**）；**2026-12-02 增补（V2.9.3 阶段1「数据正确性」——三批治根因族 G1/G2/G3：**B1 统一写口**（`jvSerialWrite` 串行队列 + `__jvListRev` revision + 可重入位，四处直连 `forage.setItem(car_list_key,…)` 收口；治 P0-3 全库同步绕过写口与 V-2 并发覆盖）/ **B2 delta 协议 v2**（`v`/`op`/`record`/`oid`/`inst` 字段 + 30 天墓碑 + 按 oid 合并取代裸 `Object.assign` + 旧式 `{s,t}` 原样保留 + 先挂监听再补读；治 P0-1 新增静默丢弃、P0-2 删除无墓碑、P1-4 同毫秒打平、V-1 单槽位覆盖、V-3 启动交错）/ **B3 设置键级 patch**（`patchSetting` + `setting_ver` 版本元组，先比 ts、相等比实例 ID 字典序；治 M-06/M-07/M-20）/ **B4 状态序统一**（`JV_STATUS_MERGE_ORDER` 改 filter > noRes > hasDown > hasWatch > favorite > waitDown > 空，与 `JV_STATUS_RANK` 收敛；治 P1-5 双轨序）；另落两处用户可见边界说明（备份不含全库同步回滚快照 / 跨站删除依赖 30 天墓碑）；`node --check` EXIT=0，**38 门 1561 条全绿**，详见 5.B.38 与 `notes/V2.9.2/103`；**真机未复装复测**）；**2026-12-02 增补（V2.9.2｜撤销 2.9.1 的 `@require` 懒加载——实测证伪：带 `@grant` 的用户脚本跑在 Chrome 的 USER_SCRIPT 隔离 world，`<script src>` 注入的库落在页面 MAIN world、注入后新增的全局跨 world 读不到，eval 回落又被 world CSP（无 `'unsafe-eval'`）拦死，两条通道同时失效 ⇒ `jvLazyLib()` 恒 false ⇒ 四处表格红字 + toast 全静默 + `buildSignature()` 全挂；且 TM `external_update_interval` 默认 0，`@require` 本就永久缓存，「每页白吃 4 次 CDN RTT」的收益前提也不成立。修法：`@require` 恢复 8 条、注入器整块删除、`jvLazyLib()` 降级为纯就绪探测、启动尾新增 `jvRequireSelfCheck()` 把静默失败变成日志面板可见、四处守卫文案改准为「组件未就绪（@require 未成功加载）」；`node --check` EXIT=0，37 门 **TOTAL_PASS=1487 / FAIL=0**；**真机未复装复测**）；**2026-12-01 增补（V2.9.1｜工程加固——T-A1 `@require` 由 8 条压到 4 条（移除 tabulator / blueimp-md5 / toastify-js / viewerjs），新增运行期加载器 `jvLazyLib()` 三级回落（`<script>` → GM 取源码 + 间接 eval → 降级提示），治首屏 4 次无谓 CDN RTT 并覆盖 fc2db.net 的 nonce CSP；T-C1 EMBY 服务器地址多候选自动探测（`serverUrlCandidates` 上限 5、30 分钟节流、换网自动切换，面板加「立即重新探测 / 清空候选」），详见 5.B.36；`node --check` EXIT=0，37 门 **TOTAL_PASS=1498 / FAIL=0**；**真机未复装复测**）；**2026-11-30 增补（V2.8.1｜真机回补两项——P-1 新站 `.tool-box` 内联补 `pointer-events:auto`，治站点徽章层 `pointer-events:none` 沿继承链把六态按钮全部掐死（javranking 实测 56/56 宿主点不开）；3-A 弹层由 fixed 改 **portal 到 `document.body`** + 尺寸改 `offsetWidth/offsetHeight`（`elastic-in` 动画期 rect 每帧在抖）+ 补纵向下边界夹取 + `z-index:2147482000`，并配套 `__jvHome`/`__jvCard` 记录与 `jvRestoreMoreTools`/`jvRestoreAllMoreTools` 归位，治 `content-visibility:auto` 换包含块 + paint containment 裁剪；`layer3` 门 25→40，全量 30 门 **TOTAL_PASS=1308 / FAIL=0**；**真机未复装复测**）**；**2026-11-30 增补（V2.8.0｜多站点四层缺陷修复，按 095 议案逐层落盘——**层1 番号识别**：`JV_DIGIT_CODE_SRC`/`jvDigitCodeAccept` 数字前缀白名单 + `jvTitleCodeRe` 的 FC2 尾巴通道（`/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{6,8})$/i` 命中时只要求裸数字边界），使 fc2db.net/fd2ppv 的裸数字与 `123ABC-456` 变体可识别；**层2 六态挂载**：`jvStateIcon` 无状态返回空串（不再挂 ⚪，决策 D-1）、新增 `jvBuildStatusSnapshot`/`jvStatusSnapshotGet`/`jvRefreshGlobalStatus` 只读状态快照（七个无 ListPagePlugin 的轻量站据此拿到六态，决策 D-6）、adapter 新增可选 `codeAnchor` 字段（fc2dbNet/javranking/fd2ppv/onejav 四站）、`jvRefreshLocalIcons` 选择器补 `.jv-title-link`；**层3 列表样式**：新增 `jvPositionMoreTools` 把 `.more-tools` 弹层改 `fixed` 并按触发按钮 rect 归位（决策 D-4）+ `jvBindMoreToolsViewportClose` 滚动/resize 关闭、`avbaseListStyle`/`jvUnclipStateHost` 双层解 avbase `div[dir="rtl"]` 的 `overflow-hidden` 裁切；**层4 面板/入口**：设置面板 `.jv-setting-root/.jv-setting-side/.jv-setting-main` 三件套做主题隔离（`background:#fff;color:#333`）、入口三键补 `a:link/:visited/:hover/:active/:focus` 五态 `color:#fff !important` 抗站点全局 a 规则、jav321 adapter 新增 `navInsertAfter` 让三键不再 append 进 `.btn-group`、`JV_LIGHT_SITE_FALLBACK_POS` + `jvFallbackPosCss()` 让兜底悬浮可配置（默认 top 40px/right 8px）。静态门 30 门 TOTAL_PASS=1293 / FAIL=0，见 `CHANGELOG.md` 2.8.0 与 `notes/V2.8.0/097-…施工记录.md`；**真机未验**）；**2026-11-30 增补（V2.7.4｜快捷键系统四环相扣缺陷修复——①`jvApplyHotkeyDefaults()` 重写为「显式占用集合」算法 + 新增 `JV_IMAGE_HOTKEY_KEYS`，出厂默认 a/s/z 可被抢占、自动让位；②面板回填不再把默认值 `.val()` 进框，改 `placeholder="默认 a（留空即用）"` + `data-jv-default-hint`，保存时空值 `delete` 不落库；③新增 `jvImageHotkeyOn()` —— `enableImageHotKey` 缺省即开、显式 `NO` 才关，接入轻量站/列表页/面板勾选三处；④新增 `jvFindYieldingDefault()`，查重命中时默认占位主动让键；⑤新增 `__jvHotkeyScopes` 作用域记账 + `jvHotkeyRegister`/`jvUnregisterScope`/`jvRebindHotkeys()`，保存后免刷新生效；⑥`renderHotkeyMap()` 重写为三态着色（默认/自定义/未设置）+ 总开关关闭时橙色警示；⑦`speedVideoHotKey` 补 `data-tip` 说明其只服务详情页。结论：**不是 V2.5 之后改坏的，是长期设计缺陷**（与 `f8c112a` 逐字对比，热键机制零改动）。静态门 26 门 TOTAL_PASS=1116 / FAIL=0；**真机未验**，见 `CHANGELOG.md` 2.7.4。）；**2026-11-30 增补（V2.7.3｜本批次全部阶段——①T2 六站 adapter 补 `otherSiteAnchor`（各站真实锚点）+ `extraPlugins`（OtherSitePlugin/MagnetHubPlugin，fd2ppv 与 sukebei 另加 Fc2Plugin），`OtherSitePlugin.loadOtherSite()` 改 `_resolveOtherSiteHost()` 三级回落；②`replaceHdImg()` 新增 `activeAdapter.hdCover(img)` 自报分支（B4，目前仅 jav321 的 dmm `ps→pl`）；③T3-L2 四轻量站（javlibrary/jinjier/fc2cmadb/manko）自建 `jvBindLightSiteHotKey()`（不复用 `ListPagePlugin`，因其 `getSelector()` 在轻量站必抛错且被 `Promise.allSettled` 吞成静默失效），严守 `enableImageHotKey` 默认 `NO`；④A8 `#jv-newsite-list-btns` 新站列表页按钮组、A9 `#jv-newsite-jump-page` 新站跳页控件（`jvResortConfig()` 返回 Promise 故用 `activeAdapter.pageParam||"page"`）；⑤D7 `#jv-newsite-imgsearch-btn` 识图入口进统一按钮盒（`ImageRecognitionPlugin` 无 `handle()`，只能外部调 `open()`）；⑥`Fc2Plugin` 三处裸调全部改「先取再判空，无 `bean` 退 `window.open`」；⑦avbase `extraPlugins` 扩到 11 个。静态门 26 门 TOTAL_PASS=1049 / FAIL=0（`verify_no_dead_wiring` 新增 W-30..W-41 十二条）；**真机未验**，见 `CHANGELOG.md` 2.7.3。）；**2026-11-30 增补（V2.7.2｜两项 P0 缺陷修复 + OneJAV 纳入 + 新站六态按钮键——①备份恢复丢设置：`importDataSafe()` 导入后补写 `setting_ts` 再 `jvWriteMirrorSetting()`，否则 `forage.clear()` 清掉 ts 后 GM 旧镜像在 `location.reload()` 时反超；②设置面板溢出：外层容器 `overflow:hidden`→`overflow-y:auto`、`.content-panel` 放开固定高、`.setting-label`/`.form-content` 硬 `min-width:160px` 全部改 `min-width:0`+`flex-wrap`、≤1100px 竖排；③`CoverButtonPlugin.addSvgBtnNewSite()` 锚点只认 `toolBoxAnchor`（缺则静默跳过）；④全局 `jvCardOf()` 替换 8 处写死的 `closest(".item")`；⑤adapter 新增 `toolBoxAnchor`/`extraPlugins` 字段 + `JV_EXTRA_PLUGIN_CLASSES`(17) 增量注册；⑥OneJAV 建第 8 个 adapter + 2 条 `@match`（`@match` 共 31 条）。静态门 26 门 PASS=1043 / FAIL=0；**真机未验**，见 `CHANGELOG.md` 2.7.2。）；**2026-11-30 增补（V2.7.1｜方案A：底线按钮全站化 + AVBase 建成样板站 + v.anxia 删除（站点已下线，2026-12 确认）——`jvEnsureNewSiteEntries` 门禁由 `isNewSite` 放开到 `isLightSite`、新增 `JV_LIGHT_SITE_NAV_SEL`/`jvEntryNavSel()`/`jvEntryPrepend()`/`jvClogCall()`、`SITE_ADAPTERS` 第 7 项 avbase（`navPrepend:true`）、轻量站仅注册 Setting+History 两插件、clog 与资源门禁加 `isLightSite`、删 v.anxia；静态门 26/26 全绿；**真机未验**，见 `CHANGELOG.md` 2.7.1。V2.7.0｜AVBase 站点纳入油猴启用：仅头部新增 2 条 `@match` + 1 行注释 + `@version` 改号，0 功能代码注入，avbase 属「四非」站点；真机未验，见 `CHANGELOG.md` 2.7.0。V2.6.1｜按人数重排序改为可取消：`__jvResortState` + `jvRestorePeopleResort()` + `remove()`→`detach()` 保 jQuery data/events，见 `CHANGELOG.md` 2.6.1。V2.6.0｜批次 1「斩环六项」：隐藏标签不再跑重活，并补齐切回一次性补跑，详见 `notes/V0.01/085` / `notes/V0.01/087` / `notes/V0.01/088` / `notes/V0.01/089`）**，对照 V2.5.4 净增 4631 字节 / 84 行；验证产物 `024770625AD743CEE788AF6E98C2055DCF8E1FA85540571A6AD74BFAD6586AE8`（验证时 `@version 2.5.4`）与发版产物**仅 `src:4` 一行字符串不同**，round-trip 已验；**V2.6.0 未再真机安装**，真机全部未验（见 `notes/V0.01/087` §7A / `notes/V0.01/089` §5））（V2.5.4 正式发版，EMBY 查重命中判定层改用归一 key（新增 `jvEmbyCodeKey`/`jvEmbyNameKey`/`jvEmbyPickItem`/`jvEmbyHitFor`）+ 六态三处切 `jvCarCodeKey`，见 `notes/V0.01/075`；对照 V2.5.3 1048720 字节净增 3496 字节）（V2.5.3 正式发版，列表页封面六态热键补齐「暂无资源 / 待下载」，见 `notes/V0.01/073`；对照 V2.5.2 1047673 字节净增 1047 字节，仅两处读取/注册与依据注释）（V2.5.2 正式发版，三项遗留缺陷收口：`addSvgBtn` 判空 + EMBY 真实请求 108→54 + `doFilter` 单飞与轮次号消除徽标并发摘除，见 `notes/V0.01/072`；对照 V2.5.1 1039085 字节净增 8588 字节）（V2.5.1 正式发版，功能回归修复 + 卡顿收口 + 徽标归零，见 `notes/V0.01/071`；对照 V2.5.0 1011741 字节 **净增 27344 字节** —— 本轮定位是修回归与治卡顿，体积指标由 V2.5.0 承担，已 −3.26%）（V2.5.0 正式发版，性能与体积优化批次 A 七项 + 批次 C 四项施工后，见 `notes/V0.01/070`；对照 V2.0.9 基线 14522 行 / 1045788 字节 / `6920501E…BAA4` **净减 34047 字节 −3.26%**，行数增因 C-3 把 2014 处两字符 `\n` 转义改为真实换行）（V2.0.7 正式发版，F-1/F-2/F-3/F-4/F-5/F-7/F-10 七项施工后，见 `notes/V1.0.0/062` §五）（R-29~R-34 对齐 JEL 后；上一版 13315 行 / 965362 字节 / `56B5E348…487B08D5` 为 R-22 呈现层对齐 JEL 后；再上一版 13276 行 / 961528 字节 / `32262EE8…9FF7A0` 为真机验证四修 R-17/R-19/R-20/R-21 后；上一版 13114 行 / 951590 字节 / `4FB4FBCB…511A9F` 为 13 项决策·批 4 高风险独立项后，见 `notes/V1.0.0/060` §批 4：#10 双 WebDAV 槽砍成单槽（删「第二份备份（WebDAV 2）」整块 1814 字符 + 两条按钮绑定 + `loadForm`/`saveForm` 各 3 行，`backupDataByWebDav(event, slot)`→`(event, isAuto)`、`backupListBtnByWebDav(event, slot)`→`(event)`，目录固定 `JHS-数据备份`，旧 `webDav*2` 键值**不主动清除**且**仍留在 `getCredentialKeys()` 脱敏名单**）、新增定时自动备份（`JV_AUTO_BACKUP_PREFIX="__autobak__"`、`JV_AUTO_BACKUP_KEEP=3`、`#enableAutoBackup`/`#autoBackupInterval`/`#autoBackupKeep` 三控件、`startAutoBackupTimer()` 60s 轮询 + `checkAutoBackup()` 走 `navigator.locks` 锁名 `jvAutoBackup`）、新增 `pruneAutoBackups()` 留 3 删最早（只删 `__autobak__` 前缀、手动备份永不进候选、先备份成功再删、单条失败不中断、`Math.max(1, parseInt(keep)||KEEP)` 防删光）、安全增强四项一个不动且 `enableAutoBackup` **默认 `NO`**（破坏性行为待用户单独确认））；上一版 13009 行 / 945360 字节 / sha256 `959728C2CC75AEA471BF18BA7A4B7F8190E6A3A60C369EE2F0CD12DBAF4B142E`（13 项决策·批 3 外围扩展后，见 `notes/V1.0.0/060` §批 3：`@match` 13→28 条接入 A 组 7 域、新增 `JV_LIGHT_SITE_HOSTS` + `isLightSite` 与轻量文本层 `jvLinkifyLightTextNode`/`jvLinkifyLightRoot`/`jvLinkifyLightPage`、`jvRescan` 加轻量站早退分支（`SITE_ADAPTERS` 保持 6 个未扩）、新增第 7 连击键 `comboCopyTripleHotKey`（默认 `zz`）与 `jvCopyTripleMagnets` sukebei 三列复制、两个发行日期开关 tip 标清为「查询总开关」/「缓存开关」并把发行日期 host 选择器扩到本体链接）；上一版 12827 行 / 933690 字节 / sha256 `609F1163151611CF51B997D34293782C05DD13B8F0FDAC18474F45EB81C694C5`（13 项决策·批 2 横切层后，见 `notes/V1.0.0/060` §批 2：`_HotkeyManager` 修饰键白名单补 `meta`/`cmd`、`judgeHotkey` 拆 ctrl/meta 双路、`registerHotkey` 非法值不再抛错、`jvApplyHotkeyDefaults`/`jvComboPick` 改「仅 undefined/null 才回落默认」、连击键纳入查重、`.jv-group-title` 由 10 处增至 25 处覆盖 7 页签、`filter-panel` 面板 DOM 顺序对齐侧栏、新站 `#jv-newsite-entry-box` 补悬停预览与独立 CSS）；上一版 12766 行 / 926899 字节 / sha256 `E6B8E37765293C1C2A57CB0743C0859B58AE5AFDF9F1C3F53C98ADDEE500F547`（13 项决策·批 1 地基+主干后，见 `notes/V1.0.0/060` §批 1：胶囊默认关 `capsuleEnabled`、六态牌子迁到番号本体后、六态联动①②、`ss` 改还原、选择器扩到 `jv-title-link`）；上一版 12566 行 / 913534 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`（批次T 后）（上一版 `B5CEE481…`，方案 A 后、批次S 前）（上一版 `9297EA23…`，MAP-01/MAP-02 修复后、设置分组与 DISP-02 前）（V1.0.0 验收方四项真机问题修复 + R7 布局根因补修 + D1 115 保存路径接线 + 设置位置语义整改后，见 notes/V1.0.0/024、notes/V1.0.0/025、notes/V1.0.0/027、notes/V1.0.0/028）；上一版 12221 行 / 886584 字节 / sha `A74FE1B8…AA147`（D1 修复后、分组标题前）；上一版 12221 行 / 884277 字节 / sha `A7D92BBD…BC50D4`（四项修复 + R7 补修后、D1 修复前）；更早一版 12221 行 / 883637 字节 / sha `EF7814F9…74A096`（四项修复后、R7 补修前）；更早一版 12120 行 / 866520 字节 / sha `8149D3C0…CAA12EC0`（实施方最终一次性修复，见 notes/V1.0.0/017）；基底为 JAV-JHS 3.3.6.031 原文 10349 行 / 736439 字节）。
> **2026-11-30 增补（V2.7.2｜两项 P0 缺陷 + OneJAV 纳入 + 新站六态按钮键：`importDataSafe` 导入后补写 `setting_ts` + 镜像（修备份恢复丢设置）；设置面板容器 `overflow:hidden`→`overflow-y:auto` 且硬 `min-width` 全放开（修显示不全）；`CoverButtonPlugin.addSvgBtnNewSite()` + 全局 `jvCardOf()` + adapter `toolBoxAnchor`/`extraPlugins` + OneJAV 第 8 个 adapter；静态门 26 门 PASS=1043/FAIL=0；**真机未验**，见 `CHANGELOG.md` 2.7.2）**
>
> **2026-11-30 增补（V2.7.1｜方案A：底线按钮全站化（`jvEnsureNewSiteEntries` 门禁 `isNewSite`→`isNewSite||isLightSite`，新增 `JV_LIGHT_SITE_NAV_SEL`/`jvEntryNavSel`/`jvEntryPrepend`/`jvClogCall`，轻量站仅注册 Setting+History）+ AVBase 建成样板站（`SITE_ADAPTERS` 第 7 项，`navPrepend:true`，`avbaseEntryStyle` 36px 同高）+ 删除 v.anxia；静态门 26/26 全绿；**真机未验**，见 `CHANGELOG.md` 2.7.1）**
>
> **2026-11-29 增补（V2.7.0｜AVBase 站点纳入油猴启用：仅头部新增 2 条 `@match` + 1 行注释 + `@version` 改号，0 功能代码注入，avbase 属「四非」站点；真机未验，见 `CHANGELOG.md` 2.7.0）**
>
> **2026-11-29 增补（V2.6.1｜按人数重排序改为可取消：`__jvResortState` 状态位 + `jvRestorePeopleResort()` 还原 + `remove()`→`detach()` 保 jQuery data/events，见 `CHANGELOG.md` 2.6.1）**
>
> **2026-11-28 增补（V2.5.4｜EMBY 查重命中判定改用归一 key，详见 `notes/V0.01/075`）**
>
> 触发：用户 `m00002`「之前的开发中说明该项目目前的版本已经完成了番号归一化，但是在实际使用中，用户发现六态标识功能做到的番号归一，但是 emby 查重功能好像没有」→ 只读取证汇报（`m00280`）→ 用户 `m00528` 要求先落盘性能意见再修此缺陷、并问四方向推荐哪个 → 组长答推荐"判定层改归一 key"（`m00562`）→ 用户 `m00563`「好的按照你的意见来吧，同意施工。」授权。
>
> **根因（旧口径）**：`jvEmbyHit(resp)` 只判 `resp.Items.length > 0`，而 EMBY `searchTerm` 是模糊匹配；同时 `jvEmbySearchTerms` 是"形态回退"而非归一（候选永远不含紧凑 key）。后果两面：①**漏检** —— EMBY 库存裸形态（`MIUM-689`）而站点是完整前缀（`300MIUM-1410`）时，形态猜不中即判无；`notes/V1.0.0/062` §2.6 早已实测出该口径错配，当时只补了 1 条候选词（F-5）就收工。②**误报** —— `MIUM-1` 能命中 `MIUM-1400`，旧判定只数条目数就点亮绿菱形；且 `jvCheckEmbyItemRaw` 盲取 `Items[0]`，点进去是别人的条目。
>
> **修法（判定层，不改请求数）**：`V2-EMBY-DUP` 区块内新增四函数，紧跟原 `jvEmbyHit`（后者"有无条目"语义保留不动）：`jvEmbyCodeKey(x)` 取 `window.__jvCarCode.key`；`jvEmbyNameKey(name)` 对 `Items[].Name` 跑 `window.__jvCarCode.extract` 再取 key；`jvEmbyPickItem(code, resp)` 遍历条目按 key 全等挑出本片（同时记住第一个"提不出番号"的条目作 `loose` 兜底）；`jvEmbyHitFor(code, resp)` 即 `!!jvEmbyPickItem(...)`。三处消费点切换：`jvEmbyGet` 的候选循环命中判据、`jvCheckEmby` 的返回值、`jvCheckEmbyItemRaw` 的条目选取（不再盲取 `Items[0]`）。`jvEmbyQuery` 的 `limit` 由 2 放宽到 10（判定层变严后 2 条窗口会截断真命中；通道成本按请求数固定 ~1000ms、与响应体大小无关，故不增耗时）。**同时**把列表渲染三处 `toLowerCase()` 切成 `jvCarCodeKey`（`carNumSets` 建集、逐卡 `.has()`、轮末自愈扫描），消除"六态一套规则、查重另一套"的分叉。
>
> **兼容设计（关键）**：静态门沙箱的 `window.__jvCarCode` 仅注入 `key`、无 `extract`（`tests/verify_emby_dup.js:24`），此时 `jvEmbyNameKey` 恒返回空串 = 全部条目落入 `loose` = 退回旧语义，故既有 13 门断言无需改；真实运行时 `extract` 由 `src/JAV-MultiTag-V2.user.js:3421` 导出，走精确判定。
>
> **踩坑**：`tests/verify_emby_dup.js` 的 mock `key` 原先只是"去非字母数字并大写"，与真实 `jvCarCodeKeyRaw` 的**剥数字前缀**规则不同（`300MIUM-689` 与 `MIUM-689` 的 key 不相等），不改 mock 则新增断言假失败；必须把 mock 改成复现真实规则。
>
> **指纹**：17291 行 / 1052216 字节 / 纯 LF（CR=0）/ sha256 `2D6B187AA2E04C5C0102142BFD41A99DBA98F998B2C6DC153270CCAB5F541C35`；`node --check` exit=0；25 道静态门 pass=25 fail=0。**实机验证：未验**（跨形态命中与误报消除需在真实 EMBY 上复核）。
>
> **2026-11-28 增补（V2.5.3｜列表页封面六态热键补齐「暂无资源 / 待下载」，详见 `notes/V0.01/073`）**
>
> 触发：用户 `m04381` 报「在影片封面部分使用快捷键能够添加已观看、收藏、已下载和屏蔽的标识，但是待下载、暂无资源的标识无法添加。目前发现的有DB站点跟BUS站点，其他站点尚未测试。」组长只读取证后先汇报根因，用户 `m04480`「好的改吧，同意施工。」授权。
>
> **根因**：`ListPagePlugin.bindListPageHotKey()`（`src/JAV-MultiTag-V2.user.js:10995`）是「悬停封面 + 按键标注」的唯一实现，DB / BUS / 新站三站共用。它只读、只注册了四项状态键 —— 读设置段（`:11003-11006`）只有 `filterHotKey`/`favoriteHotKey`/`hasDownHotKey`/`hasWatchHotKey`，`handlers` 注册表（`:11055-11066`）同样只有这四项；`noResHotKey` 与 `waitDownHotKey` **两处都缺席** ⇒ 实例字段恒 `undefined`、注册表里没有对应键位、按键后 handler 不存在，表现为「按了没反应」。与状态体系、写库、设置面板均无关（详情页 `DetailPageButtonPlugin.bindHotkey()` 六项齐全，所以「详情页能标、封面不能标」）。
>
> **修法**（纯增量，语义与详情页对齐）：①读设置段补 `this.noResHotKey = settingObj.noResHotKey;` / `this.waitDownHotKey = settingObj.waitDownHotKey;`；②`handlers` 表补 `→ handleAction(boxInfo, Status_NO_RES)` / `→ handleAction(boxInfo, Status_WAIT_DOWN)`。**未改动**：`_handleSingleCar` 的两个 case（本来就有）、徽标优先级链 `filter > noRes > hasDown > hasWatch > favorite > waitDown`（`:10631`）与轮末自愈扫描（本来就含这两态）、设置面板输入框与 `#hotkey-panel [id]` 通用回填/保存链（`:12880`、`:13404`，本来就覆盖）。也不塞进 `HOTKEY_REGISTRY`（那张表是「显示/隐藏某类卡片」的 toggle，语义不同）。
>
> 真机（CDP 9411，`tests/_probe_hotkey2.js` 悬停封面 + `Input.dispatchKeyEvent` 真实按键）：`FIELDS {"noResHotKey":"z","waitDownHotKey":"d"}`（修前均 `<<undefined>>`）；`JBS-023` 徽标 `["📥️ 已下载"]` → 按 `z` → **`["🔎 暂无资源"]`**；`ESK-258` → 按 `d` → **`["⏳ 待下载"]`**；库内 `43115` 条 `stat {"noRes":1,"waitDown":3}`（修前这两类计数为 0）。
>
> **踩坑**：①「能加但没反应」优先怀疑「设置没读进实例」——输入框 / 读设置 / handler 三处必须同步加；②详情页正常不代表列表页正常，两套代码；③真机验按键必须用 CDP `Input.dispatchKeyEvent`（页面内 `new KeyboardEvent` 打不到 `HotkeyManager`），且需先 `Emulation.setFocusEmulationEnabled`。
>
> **指纹**：17234 行 / 1048720 字节 / 纯 LF（CR=0）/ sha256 `6794B2AF04271A2F7CEDCB30106874F687850EDE74006ABBC60BFDD24BDF1A9B`；`node --check` exit=0；25 道静态门 pass=25 fail=0。
>
> **2026-11-28 增补（V2.5.2｜三项遗留缺陷收口，详见 `notes/V0.01/072`）**
>
> 触发：用户 `m03876` 问「addSvgBtn() 未判空的问题，以及一次 EE 发 160 次请求 和徽标并发移除的根路径仍未消除的修正计划是什么样的？」—— 正是 V2.5.1 遗留清单第 1/2/4 条；组长先只读取证出计划，用户 `m04014`「好的，改吧」授权施工。
>
> **① `addSvgBtn()` 判空**：`checkDom()` 观察器回调里 `this.getBean("CoverButtonPlugin").addSvgBtn().then();` —— 新站注册表不注册 `CoverButtonPlugin`（javdb / javbus 才注册），`getBean` 返回 `undefined`，**新站容器任何 childList 变动都抛一次 `Cannot read properties of undefined (reading 'addSvgBtn')`**（被全局 Promise 捕获器吞掉，用户无感但控制台一直脏）。改法：三处 `getBean` 先落局部变量（`_lpb`/`_cbp`/`_autoPage`）再判空。只判空、不补功能（新站本来没有封面按钮插件）。真机：sukebei 列表页 append 空 div 后 addSvgBtn 类错误 0 条（修前新增 2 条）。
>
> **② EMBY 请求收敛**：真实构成是「番号数 × 候选词数」，`jvEmbySearchTerms` 对裸形态与全前缀各产一条、`jvEmbyGet` 逐条试到命中 ⇒ 未命中必 2 条；而一次 EE 同时跑 `jvEmbyVisibleRefresh` 与 `filterMovieList` 批量段两条链查同一批号。**(a) 短窗单飞** `jvEmbyOnceRun(code, cfg, factory)` —— 先把 in-flight Promise 塞进表（`m.set(k,{at,p:task})`）再 await，后来者等同一个 Promise，TTL `JV_EMBY_ROUND_TTL = 30 * 1000`；**首版只缓存结果无效**（两链几乎同时启动，第二个调用者看到无结果就各发一条）。**(b) 候选集按 `window.__jvCarCode.key` 归一去重**后查询，再用 `_codeMap` 回填成与 `embyPairs` 等长的 `results`（保证下方 `results[i] ↔ embyPairs[i]` 配对不变）。**(c)** `jvResetXhrAuth()` 追加 `jvEmbyOnceClear()`。**(d)** 候选词策略不动（`verify_emby_dup.js:191-199` 九条断言锁死）。真机（CDP `Network.requestWillBeSent`）：`108` 条按 `initiator.type` 拆分 = **真实 Fetch 54 / OPTIONS 预检 54**，**真实请求重复 URL = 0** ⇒ **真实查询 108→54（−50%）**，预检为自定义头 `X-Emby-Token` 必带、脚本侧无法消除。
>
> **③ 徽标并发摘除根路径**：`doFilter()` 三条入口（`checkDom()` 观察器 / refresh 广播接收端，`window.refresh()` 全文件 43 个调用点 / 设置保存）无任何互斥，两轮并行时先起的一轮按**自己早前读到的快照**走完逐卡逻辑，若该卡在它的快照里落在 `IS_WAIT_CHECK`（`text:""`）就命中 `_paintStatusTag` 的无条件 remove，把后一轮刚画好的徽标删掉且不补 —— 这正是 V2.5.1 里「refresh 轮零删除记录却全灭」的机理（那一轮不是删除者，是被删）。**(a) 单飞 + 末位重跑**：`_filterBusy` / `_filterPending` / `_roundSeq`，忙时置 pending 立即返回，当前轮结束后再跑，**上限 3 轮**防自激；每次真正开跑 `_roundSeq++`。**(b) 过期轮次不写 DOM**：`_paintStatusTag($box2, carNum2, tag, filterReason, settings, roundSeq)` 第 6 参，开头 `if (roundSeq !== undefined && this._roundSeq !== roundSeq) return 0;`；两处调用点（逐卡、轮末自愈扫描）都传 `this._roundSeq`。调用方零改动，不重写广播链路（那要动 43 个 `window.refresh()` 的语义）。真机：`_probe_clear3.js` 四轮广播 `before=23 after=23`，耗时 **265/136/273/246ms**（V2.5.1 为 482/473/365/455ms，降约 45%）；`_probe_timeline.js` 11 次采样全 `badges:23`；`_probe_diag3x.js` 五段全 23。
>
> **指纹**：17220 行 / 1047673 字节 / 纯 LF（CR=0）/ sha256 `2D00E7F6B763E1BFC3800DA9FC1D6F32B8019EED0B47EBDFFD68136F4F3776A1`；`node --check` exit=0；25 道静态门 pass=25 fail=0。
>
> **2026-11-28 增补（V2.5.1｜功能回归修复 + 卡顿收口 + 徽标归零，详见 `notes/V0.01/071`）**
>
> 触发：用户 `m01483` 报 javdb 六态标识全丢、javbus 标题变 MD5 且要求「先排查原因不要直接修」；`m02002` 报 EE 查重与热键标注严重卡顿；`m02258`/`m02264` 授权四项同时施工。
>
> **三项功能回归（全是既有缺陷被外部变化激活，非本轮引入）**：①**标题变 MD5** —— `translateText` 免 key 分支 `const seg = res && Array.isArray(res[0]) && res[0][0];` 少取一层下标，`res[0][0]` 是整条 segment 数组（0 译文 / 1 原文 / 8·9 文件名表），对它 `.map()` 使真译文丢失、文件名表 `join("")` 成 `"8610ded6…,ja_en_2023q1.md"`；**2.0.9 同一行一字不差**，是上游接口新增第 8/9 字段把老 bug 激活。改取 `res[0][0][0]`，并新增 `jvIsDirtyTranslate`/`jvLoadTranslateCache` 切断污染闭环（`has-translate="yes"` 永久标记 + `localStorage['jhs_translate']` 61/266 条坏值）。②**六态 emoji 污染番号** —— `jvWrapTitleCode` 把 emoji 挂进 `.video-title strong` 内部，`getBoxCarInfo` 的 `.score` 分支 `carNum2 = $videoTitle.find("strong").text().trim()` 取到 `"EVO-126⚪"` → 六集合全 miss → 徽标删了不补 + 脏号写库；**JHS 基底无六态体系、其 `getBoxCarInfo` 也只从 `strong` 取号但不注入** ⇒ 「`strong` 纯文本 = 番号唯一来源」是基底硬前提，V2 自己破坏的。新增 `jvStripStateIcon` 解耦。③清 17 条脏 carNum（43126→43113）。
>
> **十项性能改造**：`copyObj` 抽样深检 + `Object.assign`（旧 for-in 全量深检 62.8ms **比 JSON 52.9ms 更慢，是负优化**；新 ~3ms、逐条 `diffCount:0`；`keycount` 42.6ms 与 `checkassign` 101.8ms 已作负对照弃用）；`getSetting` 属性级读取（`filterMovieList` 每卡 `translate()` 首行取 `translateTitle`，50 卡 50 次整对象拷贝）；`_carListForWrite()` 复用缓存（旧路径拿到无索引裸数组，`jvCarListFindByKey` 每次重建整表索引 1279–1510ms）；`jvCarCodeKey` 记忆化（拆 `jvCarCodeKeyRaw`）；两个 RO 只读视图；`_handleSingleCar` 索引快路径 + WeakMap；`isHidden` 去 `getComputedStyle`；`jvSyncFlushWrite` 就地增量；`removeNewVideoList` 零拷贝短路；**`sortItems` 自激循环**（无条件 `appendTo` → childList 变化 → `checkDom()` 观察器回调再 `doFilter`+`sortItems()` → 无限循环；`orderUnchanged(after)` 逐节点比较后早退。实测空闲态容器变更 **1020→0**、广播 **44→0**、一次标注长任务 **37 个/5.8s → 13 个/2.4s**、单次最大阻塞 **1118→234–416ms**）。
>
> **徽标归零（最难点，三条既有缺陷叠加）**：①`getCarListRO`/`getCarFast`/`_carListForWrite` 的 `if (!this.cacheCarList) this.cacheCarList = await getItem(...) || [];` 里 **`[]` 是 truthy**，一次读到空表就永久当「缓存已就绪」，此后每轮 reduce 出 6 个空 Set ⇒ 全页 miss ⇒ 徽标删了不补（证据：`_probe_verdict.js` 一帧 `roLen=0 gb=50 hit=0 miss=50`，而同轮 `cacheCarList.len=43114` 完好）→ 新增唯一加载口 `_loadCarListCache()`，**必须非空数组才算就绪**。②每轮无条件 `remove()` + 重建，该轮取号/集合失败就「删了不补」→ `_tagFresh` 幂等守卫（状态文本 + `data-tip` + 定位样式三者全一致时 DOM 一个字节不动；真机事件数 175→25）。③**refresh 广播链路绕过逐卡逻辑的并发摘除**（决定性证据：refresh 轮钩子 `kinds {"NOTXT|had0":28}`、`delSample:[]` —— 一条删除记录都没有，页面 22 个徽标却全灭；而 EE 轮 `{"TXT|had1":9}` 删后同轮全补回）→ 把 **91 行绘制抽成 `_paintStatusTag($box2, carNum2, tag, filterReason, settings)`**（**所有门禁字面一字不动**，`verify_sukebei_badge_inline.js` 20 条断言全针对这些字面，只改位置），并在 `filterMovieList` 末尾加**轮末只增不减自愈扫描**：按同一份 `carNumSets` 复扫全页，库里有状态、卡上无 `.status-tag` 的补画一个；只增不减、幂等、正交，覆盖所有摘除来源（含未来未知路径）；边界是只覆盖六个状态集合，规则屏蔽/关键词/演员仍由逐卡逻辑负责。
>
> **真机判据（全 PASS）**：`_probe_timeline.js` 11 次采样 **22→0→…→0** 改为 **22→23→…→23**；`_probe_clear3.js` 连续 4 轮 refresh 广播 **23→23 全不变**；`_probe_diag3x.js` 五段（EE/REFRESH/DOFILTER/HOTKEY/LATE）全 `badges:23`；`_probe_verdict.js` 的 `roLen` 恒 43115。
>
> **踩坑**：TM 对本脚本是 **JS 级沙箱**（非 Chrome isolated world），CDP 9 个 context 里 `window.__jvCarCode`/`jvNormEnabled`/`jvRescan` 全 undefined，`unsafeWindow` 在页面默认上下文不存在 ⇒ 真机验收只能从用户可见面取证，诊断数据**必须挂实例**（`pluginManager.getBean("ListPagePlugin").__x`）；页面默认上下文**没有 jQuery**；三轮 TEMP-DIAG 已全部删除（`grep __jvTagDiag` 零命中）；**「行为等价」≠「文本可换」**（`getSetting` 签名、`jvCarListToMap`/`jvMapToDelta` 定义数、`getCar` 字面均被断言）；CRLF→LF 后「`edit` 对 CRLF 多行中文替换会 NOT FOUND」的旧约束**已失效**。
>
> **2026-11-28 增补（V2.5.0｜性能与体积优化：批次 A 七项 + 批次 C 四项，详见 `notes/V0.01/070`）**
>
> 触发：用户要求在不影响功能与性能的前提下进一步优化，核心是缩减体积、提高效率、提升运行速度。经 3 份开发议案（`notes/V0.01/064`/`065`/`066`）+ 2 份逐条评判（`notes/V0.01/067`/`068`）+ 组长终裁（`notes/V0.01/069`，分批次 A/B/C/D）后，用户 `m00861`「同时实施批次A及批次C。」授权 A+C 两批；`m00921` 授权自行调插件做真机验证并把版本号升至 2.5.0。指纹 1045788 → **1011741 字节（−34047，−3.26%）**；换行 CRLF → **纯 LF**。
>
> **批次 A（热路径开销削减，7 项，功能与 UI 结果不变）**：①`utils.copyObj` 对扁平记录数组改逐条浅拷（探测不扁平即回落 `JSON.parse/stringify`），实测 73.4→9.1ms；②`jvCarListFindByKey` 索引未命中不再全库线性扫（先判 `box.map === map && box.len === carList.length` 确认索引新鲜才以索引为权威，索引建不起来仍保留线性兜底），实测未命中 60.9→0.004ms；③新增 `StorageManager.getCarFast`（常驻 `cacheCarList` + 索引 + 浅拷返回），详情页与屏蔽演员两处调用点切换，实测 192.1→0.0021ms、屏蔽演员 75 条 12,951→0.21ms —— **`getCar` 方法体字面原样保留**，因 `verify_write_key.js:32` 对其有字面正则断言；④`jvEmbyMarkVisibleLinks` 由逐番号拼接属性选择器（O(N×M)）改为打标时刻一次性建 `data-jv-code → 元素数组` 的 `bucket`，实测 0.55→0.02ms；⑤四处罚重复计算记忆化 —— `jvStatusFromCard` 的 `Object.keys(TAG_STYLES)`、`jvTitleCodeRe` 的 `new RegExp`（按 `sup` 分两 Map、只缓成功结果、上限 500）、`jvReadVisited` 的 `JSON.parse`（按原始字符串记忆化，配套把 `jvMarkVisited` 由 `arr.push` 改为 `arr.concat` 以免污染缓存数组）、`jvMergeDuplicateCarCodes` 原两遍各算一次 `jvCarCodeKey` 改为第一遍存 `keys[i]` 第二遍直取（依据该函数是纯函数）；⑥`jvNormEnabled` 惰性 memo —— 它每次 `jvCarCodeKey` 都同步读 `localStorage.getItem("jv_enableCarCodeNormalize")`，全库归一即 43,144 次同步存储读，而**该键全文件仅此一处出现、无写入点、无 UI 开关，实为常量**，故首调求值后冻结；⑦`jvLinkCfg` 每事件只构造一次（`jvBindDelegates` click 回调在 `if (!a) return` 之后提一次 `cfg`，三条互斥分支共用；真实收益是代码收敛而非省三次，**绝不跨事件缓存**）。
>
> **记忆化铁律**：一律挂在函数对象上（`fn.__x`），**不得用模块级变量** —— `verify_sukebei_sup_dom.js:103 grab()` 会把函数整段文本切进隔离沙箱执行，模块级符号在沙箱里 `ReferenceError`。同理 `jvNormEnabled` 必须保留函数字面（三道具用它做切片边界）且不得顶层裸读 `localStorage`（`verify_tier1_pure.js` 的 `new Function` 沙箱无该符号）。
>
> **批次 C（体积与整洁，4 项）**：①`jvRescan` 增量化 —— 新增 `jvCollectScanRoots` 与 `JV_FULL_SCAN_MIN_MS = 2000`，`jvRescan(force, roots)` 扩两参，观察器把 `addedNodes` 里的元素节点收进 `pendRoots` 去抖后只扫这些根；距上次全量扫超过 2s 则让位全量扫，覆盖「卡片先插入、番号后由属性/异步数据补齐」；不带 roots 的显式触发（连击键、设置保存、启动流程）仍全量扫。站点适配器 `itemSelector`、`data-jv-injected` 幂等、`jvInjectCard` 调用一字未改。②内联 CSS 压缩 —— 全文件 `<style>` 区间 27 处，纯 CSS 25 处（59,594 字符），被 JS 污染的 2 处整段跳过；`TIGHT = "{};,"`（`:` 与 `>` **不动**，因 `.a :hover` ≠ `.a:hover`），引号/反引号/`${...}` 插值内一律原样；省 **29,140 字节**，canonical 化后 25/25 等价。③模板 `\n` 转义改真实换行 —— 词法扫描器（嵌套栈 + 插值大括号配平 + 正则字面量识别）只在模板正文段替换，2,014 处；**体积收益为 0**（两字符转义与两字节换行等长），换可读性与 diff 可定位性；等价依据为 ECMA-262 规定模板 TRV 对 LineTerminatorSequence 一律取 `0x000A`。④CRLF → LF，16,695 个 CR 删除、省 16,695 字节，最后执行以免整文件 diff 干扰其它项定位。
>
> 验证：`node --check` exit=0；25 道静态门 **pass=25 / fail=0**。真机（CDP 9411，`Chrome/148.0.7778.168`，装机版本确认 `2.0.9`→`2.5.0`）13 项 **11 PASS / 2 FAIL** —— FAIL 之一为既有缺陷（`checkDom` 的 `getBean("CoverButtonPlugin").addSvgBtn()` 未判空，新站分支不注册该插件；`git show HEAD` 的 2.0.9 同样未判空，本轮只登记不修），之二为 sukebei 站点自身广告脚本缺失的环境噪声。耗时对照 `LINKS 74 @348ms`（基线 @471ms）、`FIRST SVG @855ms`（基线 @1106ms）、`settled_ms=1935`（基线 2188），**非严格 A/B**（基线取自 2.0.9 历史记录，非同一时间窗对跑）。
>
> **方法坑（后续真机验证必读）**：本脚本用了 `@grant`，Tampermonkey 把脚本包成 **JS 级沙箱**而非 Chrome isolated world —— CDP 枚举 9 个 execution context 里 `window.__jvCarCode`/`jvNormEnabled`/`jvRescan` 全部 `undefined`，`unsafeWindow` 在页面默认上下文也不存在。⇒ **真机验收只能从用户可见面取证**（DOM 结果、`getComputedStyle`、面板结构、console 错误），「真机调内部函数做 A/B」这条路不存在。另：C-4 之后旧文档记载的「源文件 CRLF，必须用 `fs` + `\r\n` 拼接」记法已反向失效，改按 `\n` 拼接。
>
> 未做：批次 B（观察器自激抑制、只读列表访问口）与批次 D 15 项按裁决不动；C-1 只在 sukebei 单站验证「不漏渲染」，其余七站真机回归未做，其 714ms/页 为估算、零真机计时。
>
> **2026-11-25 增补（四项修复，详见 `notes/V1.0.0/024`）**：①**BRAND-01 去品牌去收款码**——设置侧栏 `💵 打赏作者` 及其面板（imgur 二维码 + TRC20-USDT 钱包 + 煽动文案）整块移除、`@require qrcodejs` 删除，侧栏由 8 项减为 **7 项**（`backup/base/filter/task/domain/hotkey/cache`）；②**DISP-01 EMBY 命中显示（方案B）**——`jvLinkCfg()` 新增 `embyColor`（设置键 `jvLinkEmbyColor`，默认 `#05b010`）、新增 `jvCheckEmbyItem(code,settings)`（返回 `{id,serverId,root,url}`，未命中 null、网络异常 undefined）与 `jvEmbyMark(a,item,cfg)`（设 `data-jv-emby="1"`、套 emby 色、幂等追加 `svg.jv-svg` 绿色 Emby 图标，点击进 `${root}/web/index.html#!/item?id=…&serverId=…`）；`jvCreateLink` 命中即着色挂图标，列表批量查重与详情页 `createMenuBtn` 两链路接线，`jvBindDelegates` 增加 `svg.jv-svg` 点击分支且 emby 命中时不被已访问色覆盖；**`jvCheckEmby` 的 true/false/null 契约未改**；③**UI-01** 新增 `.form-content.wide{max-width:300px}`，`embyServerUrl`/`embyApiKey`/`emphasisOutlineStyle`（原内联 260px）与 `resortPeoplePattern`（原 200px）改 `width:100%`；④**UI-02** 快捷键页 `hasWatchHotKey` 行尾补 `</div></div>` 并删除最后一个 combo 后的错位闭合（DOM 嵌套错位导致 8 个控件深度 6→4 重置）；⑤P3 `comboIntervalMs` 控件 `min` 50→100 对齐代码 `Math.max(100,ci)`。**现存 JHS 内部标识**（`jhs_*` localStorage 键、`.jhs-scrollbar` 等 CSS 类、`BroadcastChannel("jhs-channel")`、`folderName`/WebDAV 目录 `JHS-数据备份`、`name:"JAV-JHS"` legacy localforage 实例）为**数据兼容所需、故意保留**，非对外品牌残留。
> **2026-11-25 增补（R7 布局根因补修，详见 `notes/V1.0.0/025`）**：`notes/V1.0.0/022` 静态审计判定 UI-01/UI-02 的**总根因**是设置面板盒模型未归一化，故追加纯 CSS 补修三处（均在设置模板 `<style>` 内）：`.form-content` 与 `.form-content.wide` 各加 `box-sizing: border-box`；`.form-content * { … }` 加 `box-sizing: border-box`，并新增 `.form-content input.mini-switch { width:40px; min-width:40px; padding:0; margin-right:0; box-sizing:border-box; }` 把开关类控件排除出 `width:100%` 规则。**根因算式**：`.form-content{max-width:160px;min-width:160px}` + `.form-content *{width:100%;padding:5px;margin-right:10px}` 在浏览器默认 `content-box` 下 = 160 + 5×2 + 10 = **180px**，故 100 个 `.form-content` 内的控件恒右溢 20px；EMBY 三件套的内联 `width:260px` 把它放大到 120px。该缺陷在 `_参考资料/JAV-JHS` 基底中一字不差存在（基底也无全局 `*{box-sizing:border-box}`），属**基底继承缺陷、非 V2 回归**，本批次顺势根治。改动不触任何静态门（`tests/verify_*.js` 零引用 `form-content`/`mini-switch`/`wide`/`box-sizing`），故 **CSS 视觉效果须真机 R7-E 复测确认**（判据：`panel.scrollWidth <= clientWidth`、子控件不越 `.form-content` 右界、`.mini-switch` 全部 40×20）。未做：P1-2 双层裁切、P1-3 移动端媒体查询、P1-5 模板排版重构。
> **2026-11-25 增补（D1 修复，详见 `notes/V1.0.0/027`）**：「自定义 115 离线保存路径」整条链路已接通（此前为死函数 + 形参未用 + 无控件）。① `getSavePathId(nyName)` 由「返回目录名字符串的死函数」改为**真实现**：留空 → `""`（走 115 网盘默认离线目录，保持旧行为）；否则按目录名 `searchFiles` 查同名目录并取 `cid`/`fid`/`file_id`，查不到则 `gmHttp.postFileFormData("https://webapi.115.com/files/add", {pid:0, cname:dirName})` 新建后取其 id；搜索/创建异常一律 catch 回落 `""`；支持 `{ny}`（番号）与 `{date}`（本地日期）占位。② `handleAddTask` 真正使用 `savePath`：`const wpPathId = (savePath 非空) ? savePath.trim() : await this.getSavePathId();`，并把 `add_task_url` 第 5 参由缺省改为 `wpPathId`；同时修掉 `userId = this.getUserId()` **漏 `await`** 的潜伏 bug（原会把 Promise 塞进 `uid` 表单字段）。③ `📋 定时任务` 页签顶部（「请求间隔时间」之后）新增 `#savePath115` 输入框（`form-content wide` + `width:100%`，占位「留空=默认离线目录」）。④ `loadForm`/`saveForm` 各加一行。**限制**：用户无 115 账号（m00023），真实链路（目录搜索/创建/实际落盘）**未真机验证**，仅静态 + 21 条单元探针；115 目录接口字段名待抓包确认。复测项见 `notes/V1.0.0/018` 的 **R11**。
> **2026-11-25 增补（MAP-01 / MAP-02 修复，详见 `notes/V1.0.0/029`）**：用户 m03052 要求「debug 需要独立开关」+「MAP-02 也要修」。①**MAP-01**：新增设置项 `enableClogDebug`（⚙️ 基础配置页「记录调试日志」mini-switch，默认 `no`），`CLog` 模块作用域新增缓存 `let clogDebugEnabled = (await storageManager.getSetting("enableClogDebug", NO)) === YES;` 与热更新入口 `window.__jvClogDebugSet(v)`，`CLog.prototype.debug()` 首行 `if (!clogDebugEnabled) return;`（早退在 `setTimeout` 之前，关闭时既不产生日志、不占 `clogMsgCount` 配额、也不排微任务）。**语义三者解耦**：`enableClog` = 面板是否常驻显示 / `clogMsgCount` = 保留条数上限 / `enableClogDebug` = 是否产生调试日志；`warn`/`error` 不受调试开关影响。②**MAP-02**：`loadNextPage` 的读取源由死键 `localStorage.getItem("jhs_maxPage")`（全文 0 写入点、JHS 基底 0 次）改为 `Number(await storageManager.getSetting("autoPageMaxPages", 60))`；迷你悬浮面板「瀑布流模式」开关下方新增 `autoPageMaxPages` number 控件（1–60 默认 60），change 时把 `0/-5/999/abc` 规整为 `1/1/60/60` 并保存回显；保留 `c11 → 30` 站点特例与 `>0 && <=60` 校验。**两项均未真机验证**，复测用例 R12/R13 见 `notes/V1.0.0/018` 与 `notes/V1.0.0/029 §6`。
> **2026-11-25 增补（设置位置语义整改，详见 `notes/V1.0.0/028`）**：用户 m00448 反馈「有些设置的位置还是错误了」，核实为 `#domain-panel`（🌐 外部网站）**32 项平铺无分组**，其中 11 项与「域名」毫无语义关系（重排序 6 + 发行日期 2 + 本地番号 3）。采用**方案②（页内分组标题）**落地，不拆页签、不移动任何控件、不改任何 setting key：新增 `.jv-group-title` CSS（淡蓝底 + 左侧 3px 主色条）并在 `#domain-panel` 内插入 4 个分组标题——`🌐 站点域名（留空=用脚本内置默认）`（8 项域名）/ `🔗 番号跳转与配色（跳转模板 / Shift 次站 / 颜色 / 修饰键 / FC2 正则 / 连击窗口）`（8 项）/ `🔢 重排序与发行日期（javdb 列表重排序 + AVBase 发行日期查询）`（8 项）/ `🏠 本地番号清单（原 Jellyfin 的本地番号查重）`（3 项）；余下 5 项行为参数（同名标签 / 两个修饰键 / FC2 正则 / 连击窗口…）留在第三组内。标题 `div` **不带** `.setting-item` class、也无 `id`，故 `renderHotkeyMap()` 生成的「⌨️ 当前键位对照」表不受影响；32 个控件 id 与顺序一个未变。
> **2026-11-25 增补（设置弹窗「保存设置」按钮逃逸修复 + DISP-01 解耦，详见 `notes/V1.0.0/030`）**：①**footer 逃逸**——用户报「设置界面缺少保存按键」。真机实测 `#saveBtn` 本身 `display:block`、宽 104 高 39，但其父 footer `top=910` 正好等于 `.layui-layer` 底边 `bottom=910`、按钮底边 975 已超出视口 958 → 按钮被挤出弹窗裁剪盒。根因：设置模板（`let settingHtml = ` 起，57602 字符）HEAD 段两层 flex 包装少了一个 `</div>`（模板 `open=264 / close=263 / finalDepth=1`，HEAD 段 open=11/close=8 diff=3），对照 JAV-JHS 基底同段 `open=163 close=163 final=0 footerOpenDepth=3` 证明这是 V2 回归。修法：在 footer 起始标签**之前**补 `</div>` —— 修后模板 `open=264 close=264 finalDepth=0`、`footerOpenDepth=2`、`saveBtnDepth=3`，各面板 diff 全 0。②**DISP-01 解耦** —— 原门禁 `embyHighlightOn = embyEnable && enableEmbyHighlight` 把「链接变色 + EMBY 图标」与「卡片描边」绑死，用户关掉「高亮查重命中卡片」连图标都没了；改为 `embyOn = embyEnable`（管查重/变色/图标）+ `embyHighlightOn = embyOn && enableEmbyHighlight`（只管 `jvApplyHighlight` 描边）。
> **2026-11-25 增补（DISP-02 番号文本本体可点 + EMBY 后缀图标，详见 `notes/V1.0.0/031`）**：用户 m03545 明确要求「不是改胶囊，而是**前面的番号**要能点击跳转 + 增加后缀图标」，形态对齐 Jellyfin 双击 EE 的效果。落地 13 处改动（新增 1 个开关 `enableTitleCodeLink`、4 个函数、1 条 CSS）：`jvTitleCodeRe(code)` 把 `ABC-123` 编成 `ABC[\s\-_]*123`（i 标志）；`jvWrapTitleCode(root, code)` 用 `document.createTreeWalker(..., NodeFilter.SHOW_TEXT)` 找**第一段含番号的纯文本节点**（跳过 `a/script/style/textarea` 与 `a.jv-link, a.jv-title-link` 祖先），切分成 `<a class="jv-title-link" data-jv-code data-jv-title-link="1" href="javascript:void(0);">`（虚线底边、hover 实线、title 与胶囊同文案），`replaceChild` 回写；`jvTitleLinkRemember` 维护 `window.__jvTitleLinks`（番号 → 链接数组）；`jvTitleLinkInject(host, code)` 读 `jvCfgTruthy(cfg.titleCodeLink)` 且容器内已有 `.jv-title-link` 则跳过（幂等）。接入点：列表 `jvInjectCard()` 在 `host.appendChild(link)` 之后对 `.video-title` / `.photo-info` 注入；详情页 `createMenuBtn()` 在胶囊 `insertAfter` 之后对 `h1, h2.title, h2` 注入。点击/右键委托由 `.jv-link` 扩为 `.jv-link, .jv-title-link`（click + contextmenu 两处），EMBY 图标判定由 `a.jv-link svg.jv-svg` 放宽为 `svg.jv-svg`。`jvEmbyMark()` 命中后在 `jvApplyColor` 之后做**单向扇出**（仅从胶囊扇向标题，`isTitleLink` 为防递归闸门），使胶囊命中时标题番号自动同步变 `#05b010` 并追加 14px 绿色菱形 `svg.jv-svg`。设置面板在 `domain-panel` 的「🎬 EMBY 命中颜色」之前新增 `🔗 番号文本可点击` mini-switch（`enableTitleCodeLink`，默认开，undefined 视为开以便老用户升级即生效）；保存后调用 `jvRescan()` 立即生效。**已知限制**：①javbus 列表卡片标题被翻译插件替换成哈希串时抓不到番号文本（该站可能不生效）；②只处理每容器第一段命中文本（同参考项目）；③不接管站点原生 `<a>` 内文本；④EMBY 命中链路需真实 apiKey 才能在本机触发。
> **2026-11-25 增补（批次R：渲染门禁 + DISP-02 视觉对齐旧 Jellyfin，详见 `notes/V1.0.0/032`）**
>
> 当前源码 **12447 行 / 902717 字节 / sha256 `3BA8C10754ACD8F5C00CE6000F8891018A5BBEA93F7028343B57F1EABF4ED488`**。本次变更两部分：
>
> **一、渲染门禁（回应「没双击 E 就已经显示结果」）**。原实现有四条自动链路会无条件注入胶囊并跑 EMBY 查重：①启动 `setTimeout(jvRescan,300)`；②`jvLoadLinkSetting().then(... jvRescan())`；③`jvStartObserver()` 的 MutationObserver（150ms 防抖）；④重排序后 `setTimeout(jvRescan,100)`；列表批量查重则挂在 `filterMovieList` 内随页面加载自动跑。EE 只是「再触发一次」同一个 `jvRescan()`，并无门禁语义。修复后：新增 `jvRenderArmed` 布尔与 `jvRenderGateOpen()`（`jvRenderArmed || jvAutoRenderCfg()`），`jvInjectCard`/`jvRescan` 均在此之前早退（内部调用用 `force` 透传）；连击引擎任一命中即 `jvRenderArmed = true`（ee/ss 均可）；列表批量 EMBY 标记加 `&& jvRenderGateOpen()`；新增 `jvEmbyMarkVisibleLinks()`（解锁后按已渲染胶囊补标记）与 `jvDetailLinkEnsure()`（详情页补胶囊 + 标题链接）。新增设置项「⚡ 加载时自动渲染番号链接」（`id="autoRenderLinks"`，**默认不勾**），勾选即等价旧行为。
>
> **二、DISP-02 视觉对齐**。以旧 Jellyfin 脚本三站真机实测为基线（javdb 首页 62 链接/52 命中，番号在 `<strong>`、字号 16px、图标 19.19px；sukebei 74/39，番号在站点原生 `<a>` 内、14px/16.79px；javbus 列表 30/13，番号在 `<date>`、12px/14.39px），对齐三个常量：命中色 `#05b010` → `cfg.existColor || "#2A7B5FFF"`；去掉 `border-bottom:1px dashed`；图标固定 `14×14` → `width:1.2em;max-width:32px;height:1.2em`（胶囊仍 14×14）。
>
> **已知限制**：①`sukebei` 这类「番号本来就在站点原生 `<a>` 里」的站点，DISP-02 的 TreeWalker 会跳过 `a` 内文本（放宽需处理嵌套 `<a>` 与点击冒泡，风险较大，另案评估）；②`jvRefreshLocalIcons()` 不主动补 EMBY 图标，需下轮重扫/翻页；③改 EMBY 地址后旧链接仍指旧地址，需刷新页面；④`autoRenderLinks` 默认不勾是刻意的行为变更，老用户若要旧体验需手动勾选。
>
> **复测入口**：`notes/V1.0.0/018` 的 R14-1 〜 R14-10。
> **2026-11-25 增补（十二增｜方案 A 设置界面可发现性整改，详见 notes/V1.0.0/034）**
>
> 触发：用户反馈「看不懂 V2 的设置」「找不到自定义框线颜色」。核实后框线颜色功能一直在（⚙️基础配置 → 「描边颜色与粗细」+「高亮查重命中卡片」+「反转高亮」），但原名「描边样式」且要求手写 CSS。
>
> 本批 18 组改动（全部 `hits=1`）：①设置弹窗顶部跨 7 页签实时搜索框 `#jvSettingSearch`；②描边样式 → `<input type="color" id="emphasisOutlineColor">` + `<select id="emphasisOutlineWidth">`（1/2/3/4/6/8px），隐藏 `#emphasisOutlineStyle` 保兼容；③定时任务三框标签加前缀；④base/task 两页补 6 个 `.jv-group-title`；⑤两个伪标题补说明；⑥loadForm 反解析旧 CSS 值（3/6/8 位 hex、21 个命名色、px/em/rem/pt），saveForm 拼回 `W solid #RRGGBB`。
>
> 指纹：`B5CEE481EB75F9FFE0396BD17B3E1ADC83166AD29F8489B30F900C0F4396297F` / 908799 B / 12516 行（上一版 `3BA8C107…` / 902717 B / 12447 行）。
>
> 验证：`node --check` EXIT=0；12 静态门 379 断言 FAIL=0；模板 div 277/277；描边解析探针 16/16 PASS。**未真机验证**，复测见 notes/V1.0.0/018 §4g R15。

> **2026-11-25 增补（批次S：连击键保存丢失修复 + `showCodeRuleItem` 开关补齐，详见 `notes/V1.0.0/035`）**
> ①**P1 数据丢失**：`#hotkey-panel` 内 6 个连击输入框（`comboRescanHotKey`/`comboCopyCodeHotKey`/`comboRenderLinksHotKey`/`comboOpenSiteHotKey`/`comboCopyMagnetHotKey`/`comboCopyEd2kHotKey`）只有 `class="jv-combo-input"` + `data-combo-key`，**没有 `id`**；`loadForm()` 的回填是 `$("#hotkey-panel [id]").map(...)`（按 id 选 → 跳过连击框），而 `saveForm()` 有 `document.querySelectorAll(".jv-combo-input[data-combo-key]")` 独立写入 → **只写不读**，用户「打开设置 → 什么都不改 → 点保存」即把已存连击键清空。唯一旧回填点 `jvComboStart()` 只在脚本初始化调用一次，那时设置面板未渲染（`comboCountBeforeOpen: 0`）→ `if (el)` 恒假。修复：`loadForm()` 补 `JV_COMBO_KEYS.forEach(...)` 回填；新增 `jvComboRefresh(){ return jvComboStart() }` 并在 `saveForm()` 的 `renderHotkeyMap()` 之后调用（重启连击总线，新键位免刷新生效）。
> ②**P2 半成品**：`showCodeRuleItem` 原仅在 `shouldHide` 判定处读取且缺省 `?? NO`，**模板无控件、saveForm 无写入** → 命中「番号规则屏蔽」的卡片永远隐藏、用户无关闭入口（JAV-JHS 基底 0 次，属 V2 新增未接线）。修复：`filter-panel` 在「番号规则屏蔽」之后补 `#showCodeRuleItem` 开关（默认不勾 = 与旧行为一致）+ `loadForm`/`saveForm` 接线。
> ③当前源码 **12530 行 / 910951 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`**（上一版 `B5CEE481EB75F9FFE0396BD17B3E1ADC83166AD29F8489B30F900C0F4396297F` / 908799 B / 12516 行）；`node --check` EXIT=0；12 静态门 **379 断言 FAIL=0**；模板 `<div>` 279/279；语义探针 25/25 PASS。
> ④复测入口：`notes/V1.0.0/018` 的 **R16-1 〜 R16-10**（重点 R16-3：打开设置什么都不改直接保存，6 个连击键必须原样保留）。
> **2026-11-25 增补（批次T：描边门禁，详见 notes/V1.0.0/036）**
> 用户报「什么都没操作，打开网页就出框」= 卡片描边链路漏挂渲染门禁。批次R 只给胶囊 / 标题链接 / EMBY 图标加了门禁，`embyPairs` 收集与 `jvApplyHighlight` 调用未加——`embyHighlightOn = embyOn && enableEmbyHighlight === YES` 两个开关一开就描边，与 `jvRenderArmed`/`autoRenderLinks` 无关。
> 现改为 `(embyOn && jvRenderGateOpen()) ? [] : null` + `jvApplyHighlight(..., embyHighlightOn && jvRenderGateOpen(), ...)`，并新增 `jvOutlineVisibleLinks()` 让按 EE 后仍能补描边（`jvRescan` 尾部 `setTimeout(..., 120)` 触发，`jvOutlineVisibleBusy` 防重入）。
> 当前源码 12566 行 / 913534 字节 / sha256 `A8E6DE15798989E210EC76CB21EE6C0493A5A7CC2E3F52EB817AC4F5DC39D08D`。

> **2026-11-26 增补（真机验证四修 R-17 / R-19 / R-20 / R-21，详见 `notes/V1.0.0/060` §真机验证）**
>
> 背景：用户 m02757 起进入真机回归。静态门 496 条断言全绿，但真机在 sukebei（B 组）与 u3c3.com（A 组轻量站）各炸出 2 个缺陷，全部属于「只有真实页面 + 真实 Tampermonkey 沙箱才暴露」。以下四条均已落盘修复。
>
> ①**R-17 六态丢失**（§5.B 六态体系）。`ss` 还原后再按 `ee`、或 MutationObserver 触发 `jvRescan` 重渲染时，所有卡片六态一律回落 `⚪`。根因：`jvRescan` 内 `jvInjectCard($(el), info.carNum, "", force)` **硬传空 status** —— 列表首轮循环能拿到 tag 对象，`jvRescan` 手上只有 DOM。修法：新增 `jvStatusFromCard(el)`，取 `el.querySelector(".status-tag").textContent.trim()` 后遍历 `TAG_STYLES` 用 `String(st.text).trim() === txt` 反查，命中即 `return jvStatusFromTag(st)`（`IS_WAIT_CHECK.text` 为空串天然跳过），调用点改传 `jvStatusFromCard(el)`。
>
> ②**R-19 A 组 `<a>` 内番号零渲染**（§5.B.7 A 组轻量站）。`jvLinkifyLightRoot` 的 `acceptNode` 曾一刀切 `if (tag === "a") reject`，而 u3c3 / manko.fun / jinjier.art / sehuatang 版块页的番号文本**全部落在 `<a>` 内**（列表整行就是链接），导致轻量层在这些站恒空转。JEL 原实现只跳过 `parent.tagName === 'a' && parent.hasAttribute('data-jv-code')`，此前对齐过头。修法：① `acceptNode` 只拦已有 `data-jv-code` 的 `<a>`（幂等闸**必须带 `tag === "a"` 限定**，否则 `<div data-jv-code>` 也被挡）；② `jvLinkifyLightTextNode` 新增「就地升级原 `<a>`」分支 —— 父节点或其 `closest("a")` 是 `<a>` 且无 `data-jv-code` 时直接升级该 `<a>`（加 `jv-title-link jv-light-link` 类、打 `data-jv-keep-href="1"`、**不抢 `href` / 不 `textContent` / 不整段覆盖 `cssText`（只 `a.style.color`）/ 不 `replaceChild`**），避免 `<a>` 套 `<a>` 非法结构。配套：`jvRestoreLinks` 对 keep-href **只摘标记不删节点**（否则 `ss` 会抹掉站点原文链接）；`jvBindDelegates` 的 click 对 keep-href **无修饰键完全放行**站点原跳转，Ctrl/Shift 才按番号跳。
>
> ③**R-20 A 组启动链被裸 `clog` 打断**。`clog` 只在 `if (isJavBus || isJavDb || isNewSite)` 分支创建（[JAV-MultiTag-V2.user.js:3924](src/JAV-MultiTag-V2.user.js)），A 组 8 站三条件全 false → 无 `window.clog`。而启动尾 `try { jvBindDelegates(); ... } catch (e) { clog.warn("jv-link 启动失败", e); }` 的 catch 自身会抛 `ReferenceError`，**把整个启动 IIFE 打断** → `jvSyncStartup()` / `jvComboStart()` 全不执行 → 连击引擎未绑 → `ee` 打不开渲染门禁 → 页面一个番号都不变色。修法：新增 `jvLog/jvWarn/jvInfo`（优先 `clog[level]`，无 clog 回落 `console`，双层 try/catch），替换 **23 处**裸 `clog.warn/log`；刻意未动 `backupDataByWebDav` 里两处自带 try 兜底的 `clog.log`/`clog.error`（探针有字面断言锁定）。
>
> ④**R-21 A 组设置 origin 隔离**（§6 存储层）。`StorageManager.forage` 是 `localforage.createInstance({ driver: localforage.INDEXEDDB, ... })`（[JAV-MultiTag-V2.user.js:405](src/JAV-MultiTag-V2.user.js)），**纯 IndexedDB、按 origin 隔离**；A 组 8 站是全新 origin → `getSetting()` 恒 `{}`、`getCarList()` 恒 `[]`（实测 u3c3 0 键 / 0 条，sukebei 129 键 / 43109 条）。后果：A 组 `embyEnable`/`serverUrl`/`apiKey` 全空 → **EMBY 查重与绿菱形永不出现**，配色回落硬编码默认。原 `jvSync*` 层只同步 `car_list` 增量、不同步 `setting`。修法（用户 m03621 选定）：新增 `JV_SYNC_SETTING_KEY = "jv_sync_setting"` 与 `jvReadMirrorSetting()`/`jvWriteMirrorSetting()`；`getSetting()` **仅在本域为空时**从 GM 拉镜像并写回本地库（主站有设置时永不覆盖，防反向污染），`saveSetting()` 落库后镜像回 GM，`jvSyncStartup()` 开头一次性播种。
>
> **已知边界**：①A 组历史六态仍 `⚪` —— R-21 只搬 `setting` 不搬 `car_list`（43109 条）；`jv_sync_delta` 是增量协议、新 origin 无基线无法合并，全量搬运留待另行决定。②A 组 6 域只做到「能出链」，未做识别率达标：`javlibrary.com` 被 Cloudflare 人机验证拦、`v.anxia.com` DNS 已不存在（站点已下线，2026-12 确认）、`fc2cmadb.com` 列表无标准 `FC2-PPV-xxxxxxx` 形态、`sehuatang.net` 有 1 处 `at 2026` → `AT-2026` 误判（页脚时间戳）。③WebDAV 全链路未验（`webDavUrl` 为空且无凭据）。
>
> 指纹：**13276 行 / 961528 字节 / sha256 `32262EE829D3381632FE413D41F268289F58FEF5E9A06EE8AE98FB17E49FF7A0`**（R-17 后 13132/952524；R-19 后 13198/957204 `C2E11B30…`；R-20 后 13216/958361 `2C60498E…`）。
> 验证：`node --check` exit=0；13 静态门 **PASS 496 / FAIL 0**（`verify_sync_combo` 55→76、`verify_batch1to4` 75→76）；四探针 **231 / FAIL 0**（`_probe_batch3` 79→83）；`verify_sync_combo` 负对照自证（改 `if (true)`+`mirrorObj=null` → `pass=74 fail=2 exit=1`）。
> **2026-11-27 增补（R-35 回归修复：设置面板打不开，起因 `m06761`）**
> **症状**：R-29~R-34 + S-01 施工后，用户报「你改了什么？设置面板不能打开？」。
> **根因**：`settingHtml` 是**模板字符串**（`let settingHtml = ` 起、反引号 + 分号止，模板体长 63407 字符）。S-01 给三个跳转模板输入框补 `data-tip` 时，提示文案里写了**裸 `${code}`**（「用 ${code} 代表番号，例如 https://javdb.com/search?q=${code}」）。模板求值时把 `${code}` 当插值去读变量 `code` → `ReferenceError: code is not defined` → 整个 `settingHtml` 构造抛错 → 设置面板打不开。
> **为何原有验证拦不住**：`node --check` 只做语法检查（这里语法完全合法）；原 13 门全是字面 / 结构断言，**从不真正执行模板字符串** —— 属验证体系真实盲区。
> **修法**：① 三处 `data-tip` 的 `${code}` → 转义 `\${code}`（`count==1` 逐个校验）；② 新增回归门 `tests/verify_panel_template.js`（12 条）：抽出 `settingHtml` 模板字面量 → 抽插值、**先剥字符串字面量**再取标识符比对作用域白名单 `{defaultActivePanel, isJavDb, isNewSite, isJavBus, coverButtonPlugin, videoQualityHtml, buttonsHTML}`（`coverButtonPlugin.xxx` 成员名先归一）→ **用真实作用域同名 stub 实际求值**（断言不抛错）→ 求值后断言侧栏 7 项 / 内容面板 7 个 / `saveBtn` / `jvSettingSearch` 在 → 三段 tip 里 `${code}` 以字面保留 → 模板内不得出现未转义的 `(?<!\\)\$\{code\}`。
> **负对照自证**：把一处 tip 还原成裸 `${code}` → `pass=2 fail=10`、`exit=1`（含 `FAIL ... ReferenceError: code is not defined`）；恢复后 `pass=12 fail=0`、`exit=0`。
> **口径**：**14 门 PASS 515 / FAIL 0**（13 门 503 + 新门 12）；四探针 **234**；合计 **749**。`src` = **13412 行 / 975584 字节 / sha256 `59D49FFFA4E5B199DC60A0CCDC8625C499A84CF23ED9CE91E5CE405470690737`**（R-35 前 975578 / `306C2158…40CDF2C8`）。**本修复尚未真机复验**（需重装 975584 字节版本后点开设置面板确认），且 `b7c45c8` 与本修复均未 push 成功。
>
> **2026-11-27 增补（R-29~R-34 对齐 JEL + S-01 补标注，起因 `m06097` / `m06171` / `m06479`）**

> 用户判据（m06171 原文）：「用户最终要的是JLE在番号链接化和显示绿色菱形标志两个要求必须跟之前的JLE脚本达到一样的效果！！！然后其他问题你一并进行检查及拿出解决方案！！」，并要求照 JEL 的**设置文件**（`_参考资料/Jellyfin番号过滤/state/*.json`）而不是靠猜。

> **JEL 事实基线**（`Jellyfin番号过滤.user.js` 1792 行 + state 两份 json）：左键 = 主站模板；Shift+左键 = 次站模板；**Ctrl 只决定「新标签是否切到前台」**（`openTab` 里 `GM_openInTab(url,{active:!ctrlKey})`），不决定跳哪个站；FC2 番号走 `fc2Site`；右键 = 复制番号；绿菱形 = EMBY 命中后 `link.append(<svg class="jv-svg" fill="#05b010">)`，异步逐条补。

> **六项差距与修法**：
> ① **跳转**（R-29/R-30）——新增 `jvOpenTab(url, ctrl)`；`jvOpen` 的 `"self"` 由「当前页」改为「主站模板 + 后台新标签」，`openLinkInSameTab` 为真按 origin 复用同名标签；`GM_openInTab` 缺失时回落 `window.open`。
> ② **点击接管**（R-26）——`data-jv-ours-span` 分支无条件 `preventDefault + stopPropagation` 并接管跳转（左键主站 / Shift 次站 / Ctrl 后台 / FC2 走 FC2 模板）；只有 `data-jv-keep-href`（整段 `<a>` 就是番号的就地升级）才无修饰键放行站点原 href。
> ③ **toast 与 title**（R-26b）——`已渲染可点链接，点击番号即可跳转` → `已渲染可点链接：左键主站 / Shift 次站 / Ctrl 后台新标签 / 右键复制番号`；三处 `a.title` 同步，`Ctrl 当前页` 字样清零。
> ④ **链接化完整性**（R-25）——`jvTitleCodeRe` 由 `/^([A-Za-z0-9]+)[\s\-_]*([0-9]+)$/` 改为按 `/[\s\-_]+/` 切段 + 前后词边界重建正则，`FC2-PPV-5014413` 这类多段横杠番号不再返回 null（此前 sukebei 75 条里 10 条 FC2 全部退化成兜底胶囊）。
> ⑤ **六态居中**（R-24）——`jvWrapTitleCode` / `jvLinkifyLightTextNode` 两处 cssText 补 `display:inline-flex;align-items:center;gap:2px;vertical-align:middle`（真机 javdb 49 个、sukebei 75 个链接此前全是 `display:inline` + `vertical-align:baseline`）。
> ⑥ **六态恒 ⚪ 与绿菱形**（R-27）——`jvInjectCard` 在 `jvTitleLinkInject` 之前把 `jvStatusFromCard(el)` 的结果回填 `window.__jvStatusMap`（过去只有胶囊 `jvCreateLink` 与 EMBY 路径会写，标题链接恒读空串 → 恒 ⚪）。**另：`__jvStatusMap` 只影响「六态牌子」，绿菱形走 `jvEmbyMarkVisibleLinks` 的独立异步链路；本次未新增该链路，仅保证 `data-jv-emby` 与 svg 不被 R-22 的 span 化打断。**

> **其余一并修**：R-23 javdb 封面角标 `.tags` 空集合三级回落 `.cover`；R-33 `jvRescan` 的 `window.__jvGetCarInfo` 缺失时用 `activeAdapter.cardCarNum` 兜底；R-34 设置镜像改「最新写入方胜出」（`JV_SYNC_SETTING_TS_KEY="setting_ts"` + `{__jv_ts,data}` 包装，旧纯对象按 `ts:0` 兼容）；R-32 `jvCreateLink` 第三参 `asSpan`（`arguments[2]` 取，签名锚点字面不动），host 在站点 `<a>` 内时产 `<span data-jv-ours-span>` 而非 `<a>`；S-01 补 10 个控件 `data-tip`。

> **指纹与口径**：`src/JAV-MultiTag-V2.user.js` = **13412 行 / 975584 字节 / sha256 `59D49FFFA4E5B199DC60A0CCDC8625C499A84CF23ED9CE91E5CE405470690737`**；静态门 **14 门 PASS 515 / FAIL 0**（R-35 后新增 `tests/verify_panel_template.js` 12 条），语义探针 **234 / FAIL 0**（`verify_sync_combo` 76→81、`verify_tierh_ui` 67、`_probe_batch3` 85→86）。**本批尚未做真机复验**（需用户重装 13412 行版本），故上文「必须与 JEL 达到一样效果」仍属施工目标而非已验结论。
> **2026-11-26 增补（R-22 呈现层对齐 JEL，起因 `m04434` / `m04444` / `m04557`）**
>
> 背景：用户附 JEL 原版 4 张截图与 V2 现状 2 张截图，判定「V2 尤其在磁链网站呈现效果极差」——JEL 里番号是**标题行里的一段彩色文字 + 紧跟一个小图标**（`IPZZ-970 ◆`、`MIDA-859 ◆ 🎬`），而 V2 在 sukebei 上把 `🔗 PETS-074 ○` 做成**带边框圆角的胶囊挂在整段长标题末尾**，`📥 已下载` 绿底徽标又被 `position:absolute;right:0;top:5px` 甩到 `td` 右上角，与番号彻底分离；长标题（`+++ [FHD] MIDA-912 神乳芽娘…`）时胶囊直接跑出可视区。用户原话：「你将表示放在文字末尾，如果文字多，是不是在界面内看不到表示了？！？！为什么不采用JEL脚本呈现的方式呢？」
>
> 根因三处：①`jvMountStateIcon` 把六态牌子 `insertBefore(sp, anchor.nextSibling)` 挂成**兄弟节点**，而锚点常是跨多行的整段标题，`getClientRects()` 返回多个行盒（实测 3 个 `40.5x20` 行盒），兄弟节点必然被排到**整块文字之后**；②sukebei 的 `tagSel='td:nth-child(2)'` 里没有 `.video-title`/`.photo-info`，`jvTitleLinkInject` 落空 → 走 `jvInjectCard` 的「胶囊兜底」分支；③胶囊自身 `padding:1px 6px;border:1px solid;border-radius:10px` + `🔗` 前缀，形态上就与 JEL 的纯彩色文字不同。
>
> 修法（六项，对齐 JEL 的 `createLink` / `addIcon` / `handleTextNode` / `clearCommonMatchDoms` 语义）：
> ①`jvCreateLink` 的 `cssText` 去掉 `padding`/`border`/`border-radius`/`font-size`/`line-height`，改为 `cursor:pointer;display:inline-flex;align-items:center;gap:2px;margin-left:6px;text-decoration:none;white-space:nowrap;vertical-align:middle;`，并**删除 `🔗` 前缀 span**（只 `appendChild(document.createTextNode(code))`）。
> ②`jvApplyColor` 只写 `a.style.color`，**删掉 `borderColor` 与 `1F` 透明度 `background`**（否则番号被画成一块高亮方块）。
> ③`jvMountStateIcon` 改为**幂等查 `anchor.querySelector(".jv-state-icon")` + `anchor.appendChild(sp)`**，牌子成为链接内部最后一个子节点，永远紧贴番号；`sp.style.cssText = "margin-left:2px;font-size:12px;line-height:1;vertical-align:middle;pointer-events:none;"`。`jvForceDownloadedIcon` 同步先查内部再回落旧兄弟分支；`jvRestoreLinks` 先摘内部图标再兼容旧兄弟。
> ④**禁止 `<a>` 套 `<a>`**：`jvWrapTitleCode` 与 `jvLinkifyLightTextNode` 在「文本节点位于站点自己的 `<a>` 内、且该 `<a>` 无 `data-jv-code`」时，创建 **`<span class="jv-title-link jv-light-link" data-jv-ours-span="1">`** 而不是 `<a>`（span 不写 href；点击由文档级委托接管）。`jvRestoreLinks` 新增 ours-span 分支——**换回文本节点并 `parent.normalize()`，位置在 keep-href 分支之前**（站点 `<a>` 与 href 原样保留）。
> ⑤点击委托把 `data-jv-ours-span` 与 `data-jv-keep-href` **同等放行**（无修饰键不拦截，交给站点自己的跳转），有修饰键才按番号跳转 + 记已访问。
> ⑥全部 **13 处带 `a.` 标签限定的 jv 选择器降级为 class 选择器**（`.jv-link[data-jv-code]` / `.jv-title-link`），否则 `<span>` 形态的番号选不中——含 `jvRestoreLinks`、`jvWrapTitleCode` 的 TreeWalker 闸、`jvTitleLinkInject`、`jvLinkifyLightRoot`、`jvRefreshLocalIcons`、`jvBindDelegates`、`jvFirstLinkCode`、`jvCopyTripleMagnets`（两处）、`jvDetailLinkEnsure`、发行日期两处取链、`.status-tag` 注入前的 `sel`。
>
> 效果：番号成为标题里那段彩色文字、六态/EMBY 图标紧贴其后，长标题不再把标识甩到行尾；sukebei 这类站点不再走胶囊兜底（`jvTitleLinkInject(td)` 能命中 `td>a` 里的番号 → `titleA` 非空）。
> **仍保留**：`.status-tag`（绿底「已下载」徽标）依旧是 `position:absolute` 贴卡片右下/左上的独立标签，未并入行内——它承载 `tagPosition` 设置语义（`rightTop`/`leftTop`），改动会破坏既有用户预期，留待单独决定。
> 指纹：**13315 行 / 965362 字节 / sha256 `56B5E348010369B71B187A396E3C088E50C94B119D92DA2F6064BDED487B08D5`**。
> 验证：`node --check` exit=0；13 静态门 **PASS 496 / FAIL 0**；四探针 **233 / FAIL 0**（`_probe_batch3` 83→85，`_probe_batch1` 保持 23）。测试侧同步 5 处：`_probe_batch1` 六态牌子断言改 `querySelector`；`_probe_batch3` 轻量站选择器去 `a` 前缀 + R-19 三块重写为 R-22 五块；`verify_batch1to4` B3-18 选择器字面同步；`verify_tierc_pure` 的 `jvApplyColor` 由「断言三属性」改为「断言只写文字色」。
> **真机复验口径（已被 2026-11-27 增补取代：请改重装 13412 行 / `59D49FFF…0690737` 版本）**：重装 13315 行版本后，sukebei 列表应看到「番号是标题里的一段彩色文字 + 紧跟 ⚪/⭐/📥️」、**无 `🔗`、无边框圆角**；长标题行标识仍紧贴番号而非行尾；u3c3 就地升级链接仍保留原 href（`aInA=0`）。
> 复测入口：重装 13276 行版本后，u3c3.com 按 `ee` 应出就地升级链接（`keep>0`、`aInA=0`）且 EMBY 绿菱形可见；sukebei `ss`→`ee` 后六态应保持 `⭐ 已收藏` 等而非全 `⚪`。
> **事实来源**：源码逐行核对 + `CHANGELOG.md`（382 行）+ `README.md` §0（唯一状态源）+ `notes/V2-基地期/11-V2-第二梯队综合施工计划.md` + 两份专项调研（基地 30 功能清单、V2 增量逐项清单）。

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
| `@version` | `2.0.7` |
| `@author` | `JAV-MultiTag` |
| `@license` | `MIT` |
| `@icon` | `https://javdb.com/favicon-32x32.png` |
| `@description` | JAV-MultiTag 收藏、屏蔽、标记已下载；屏蔽标签/演员、同步收藏演员、新作品检测；Fc2ppv、可查看所有评论信息、相关清单；支持云盘备份；以图识图；字幕搜索；JavDb\|JavBus（已去"Jav-鉴黄师"品牌；2.9.16 删「免VIP查看热播、Top250排行榜、」14 字——热播/Top250 自基地期起即未接线，按用户决定移除，见 notes/139 §八） |
| `@match` | 13 条（L9–L21）：`javdb.com`、`www.javbus.com`、`javday.app`×2、`jav321.com`×2、`javranking.cc`×2、`fd2ppv.cc`×2、`fc2db.net`×2、`sukebei.nyaa.si` |
| `@include` | 6 条（javbus 系列镜像域名等，L22–L27） |
| `@exclude` | 6 条 |
| `@require` | 9 条（L28–L36）：GM-xhr-parallel / jquery3.7.1 / tabulator6.3.1 / layui-layer1.0.9 / blueimp-md5 / toastify / localforage / viewerjs / qrcodejs |
| `@connect` | 约 31 条，含 `sukebei.nyaa.si`、`127.0.0.1`（L72）、`*`（L73）及各大第三方站 |
| `@grant` | 7 条（L74–L80）：`GM_xmlhttpRequest` / `GM_openInTab` / `unsafeWindow` / `GM_setClipboard` / `GM_setValue` / `GM_getValue` / `GM_addValueChangeListener` |
| `@run-at` | `document-idle` |
| `@downloadURL` | `https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.user.js`（V3.6.0 起改为本项目自有 Release，附件名固定不带版本号；此前误指 greasyfork 558525 上游脚本，见 `notes/V3.0.0/178`） |
| `@updateURL` | `https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.meta.js`（同上；TM 先取 meta 比对 `@version`，有新版本才拉 user.js） |
| 源码行数 | 11959 行 / 854997 字节 |

### 2.2 安装态元信息

本仓库 `src/JAV-MultiTag-V2.user.js` 即唯一安装文件；**未发布、无 dist 构建**。脚本安装态（enabled / position / uuid / file_url）与 storage.json 归档位于浏览器的 Tampermonkey 侧，本仓库 `state/` 目录为只读归档产物、禁止手工编辑。因此本文不列安装态表（无对应仓库内文件）。

> **改名副作用**：`@name` 已由 `JAV-JHS` 改为 `JAV-MultiTag`，TM 视为**全新脚本**。装新版后须**禁用/删除旧 JAV-JHS 脚本**，否则新旧同时注入会**重复出现按钮**。确认新版的标志：页面底部横幅显示 `JAV-MultiTag V1.0.0`。

---

## 3. 核心设计模型

理解全篇的六个模型，先看本章再看第 5 章。

### 3.1 六态标记体系（基地四态 → V2 六态）

> **术语口径（2026-12-10 统一，全文同口径）**：「六态角标」＝列表/搜索页卡片上的文字牌（`.status-tag`）；「六态标记」＝详情页六个按钮的已选态；「六态标识」＝上述两者＋番号链接后的单字符图标（`.jv-state-icon`，只 emoji）的合集。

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

- V2 用 `SITE_ADAPTERS`（V2.7.2 起 `:214-302`，**8 项**）以**纯增量 Shim** 接入八个非基地站（五新站 + sukebei + **V2.7.1 新增 avbase** + **V2.7.2 新增 onejav**），基地 `javdb`/`javbus` 逻辑一行不动（红线）。
- 每个 adapter 字段：`id` / `test`(URL 匹配) / `selectors{boxSelector,itemSelector,coverImgSelector,requestDomItemSelector,nextPageSelector}` / `isDetail` / `isList` / `cardCarNum` / `detailCarNum` / `tagSel` / `detailBtnAnchor` / `navSelector` / **`navPrepend`（V2.7.1 新增，布尔；true 时设置/鉴定入口 `prepend` 到导航容器而非 `append`——avbase 的 header 右侧是 flex 操作组，插到 36px 検索键之前才同行居中）** / **`toolBoxAnchor`（V2.7.2 新增，卡片内六态按钮键的挂载锚点；缺省回落 `tagSel`，两者皆无则 `CoverButtonPlugin` 静默跳过、不猜位置）** / **`extraPlugins`（V2.7.2 新增，字符串数组，声明本站要额外注册哪些 T1 插件；不写就是只用 `isNewSite` 的 10 个基础插件）**。`activeAdapter` 与 `isNewSite` 全局派生。
- **`extraPlugins` 为什么不搞全家桶**：T2 六站 DOM 差异极大，`ActressInfo`/`ScreenShot`/`OtherSite` 等插件内部锚点是 javdb/javbus 硬编码的，跨站无脑注册只会满屏 `console.error`（虽被 `Promise.allSettled` 吞掉、不传染，但污染诊断）。改由每站 adapter 自报清单，注册循环在 `JV_EXTRA_PLUGIN_CLASSES`（17 个 class 映射）里查表、逐个 `try/catch` + `jvWarn`。
- 番号识别：`siteExtractCode()`（L162–170）处理 FC2 三形态 + 通用兜底；`jvCarCodeKey()`（L1632）/ `jvCarCodeVariants()`（L1646）做 58 表归一。
- **新增一站是完整工程**（8 类必改点：metadata / CLog 门 / getPageInfo / getSelector / getBoxCarInfo / 页面判定 / 角标挂载 / 调度注册），不是简单加配置。
- **轻量站（`isLightSite`，7 站）不走 adapter**：`JV_LIGHT_SITE_HOSTS`（`:278-281`）只用于轻量链路（正文番号就地链接化 + 六态文字牌）。**V2.7.1 起底线入口**（设置/鉴定记录）由 `jvEnsureNewSiteEntries()` 统一服务，导航锚点走 `JV_LIGHT_SITE_NAV_SEL` 映射表（`:403-411`）；映射为空的站退右上角悬浮兜底。轻量站**只注册 Setting/History 两插件**，绝不注册 T1/T2 插件。

### 3.5 跨站同步模型（GM delta 通道）

- `BroadcastChannel` / IndexedDB **跨 origin 不互通**，故用 GM 值通道：`GM_setValue('jv_sync_delta', {from,changes,ts})` 写端广播，`GM_addValueChangeListener` 监听端合并落库 + `refresh()`。
- 变更凝聚：`jvCarListToMap` → `jvMapToDelta` → 广播；接收 `jvApplyDeltaToList`。冲突消解：近窗（60s 内）用 `JV_STATUS_RANK` 优先级按时间戳裁决，远窗用 LWW（last-write-wins）。
- **500ms 防抖**（`JV_SYNC_DEBOUNCE_MS`）：多次写合并为一次 diff + 一次 `GM_setValue`；seed（首载）不广播；`__jvSyncWriting` 防回环。
- **设置项也走 GM 通道（R-21，2026-11-26）**：delta 通道只覆盖 `car_list`（增量协议，需本地基线），而 `setting` 也按 origin 隔离在 IndexedDB 里，导致 A 组 8 域首次访问 `getSetting()` 恒 `{}`（EMBY 配置、配色全失效）。故新增**独立键** `JV_SYNC_SETTING_KEY = "jv_sync_setting"`：`saveSetting()` 落库后 `jvWriteMirrorSetting(settingObj)` **全量镜像**回 GM；`getSetting()` 仅当本域设置为空时才 `jvReadMirrorSetting()` 拉取并写回本地库（**主站有设置时永不覆盖，防反向污染**）；`jvSyncStartup()` 开头一次性播种（首次升级时把主站已有设置灌进镜像）。两封装都先判 `typeof GM_getValue/GM_setValue === "function"`，GM 不可用时安全返回 `null`/`false`。**边界**：只搬 `setting` 不搬 `car_list`，故 A 组历史六态仍为 `⚪`。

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
| F18 | JavDB 私有 API | 评论/相关（热播/Top250 已于 2.9.16 移除） | 5.A.18 |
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
| V6 | #9 双 WebDAV | ~~第二套备份配置与按钮~~ **批 4-1 已砍成单槽** | 5.B.6 |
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
| V30 ⭐ | V2.7.2 两项 P0 缺陷 + 新站按钮键 | 备份恢复丢设置/设置面板溢出/CoverButton 新站分支/jvCardOf/adapter extraPlugins/OneJAV 纳入 | 5.B.30 |
| V32 ⭐ | V2.7.4 快捷键系统四环相扣缺陷修复 | 默认键可让位/jvApplyHotkeyDefaults 重写/回填只做占位/总开关缺省即开/作用域记账免刷新重绑/对照表三态着色 | 5.B.32 |
| V33 ⭐ | V2.8.0 多站点四层缺陷修复 | 层1 番号识别（数字白名单+FC2 尾巴通道）/层2 六态挂载（无状态不挂⚪+只读状态快照+adapter codeAnchor+L 标记合并选择器）/层3 列表样式（.more-tools 改 fixed 归位+avbase 解裁切）/层4 面板与入口（主题隔离+三键五态色+jav321 navInsertAfter+兜底悬浮可配置） | 5.B.33 |
| V34 ⭐ | V2.8.1 真机取证回补两项 | P-1 徽章层 `pointer-events:none` 继承（`.tool-box` 内联 `auto`）/ 3-A 弹层 `content-visibility` 换包含块 + paint containment（portal 到 body + `offsetWidth/offsetHeight` + 纵向下边界 + `z-index:2147482000` + `__jvHome`/`__jvCard` 记录与归位） | 5.B.34 |
| V35 ⭐ | V2.9.0 用户四问汇总施工 | P-0 热键作用域泄漏（丢弃返回 id → 走 jvHotkeyRegister 记账）/ R-1 设置开关语义纠偏（只改文案不动判定）/ R-4+R-5 站点动作快捷键（想看·删除·存入清单三键详情页与列表页共用，磁链仅详情页；磁链弹窗补遮罩/Esc/二次键三关）/ R-2 sukebei 六键平行合并条 + 搜索框复位 / R-3 行内图标 absolute 化深绿深蓝 | 5.B.35 |
| V36 ⭐ | V2.9.1 工程加固 | T-A1 `@require` 懒加载（tabulator / md5 / toastify / viewer 四条移除，改 `jvLazyLib()` 运行期按需注 + 三级回落 `<script>`→GM 取源码+eval→降级）/ T-C1 EMBY 地址多候选自动探测（`serverUrlCandidates` 上限 5、30 分钟节流、面板「立即重新探测 / 清空候选」）/ 37 门 TOTAL_PASS=1498 | 5.B.36 |
| V37 ⭐ | V2.9.2 撤销 @require 懒加载 | T-A1 回滚（`@require` 恢复 8 条、注入器与 `__jvLazyLibState` 整块删除、`jvLazyLib()` 降级为纯就绪探测并保留 Promise 形态、启动尾 `jvRequireSelfCheck()` 把静默缺库变成日志面板 warn、四处守卫文案改准为「组件未就绪（@require 未成功加载）」）/ `verify_v291_lazylib.js` 由 58 条懒加载门重写为 47 条回滚门 / 37 门 TOTAL_PASS=1487 | 5.B.37 |
| V38 ⭐ | V2.9.3 阶段1 数据正确性 | B1 统一写口（`jvSerialWrite` 串行队列 + `__jvListRev` revision + 可重入位 + 四处裸写收口，治 P0-3/V-2）/ B2 delta 协议 v2（`v`/`op`/`record`/`oid`/`inst` + 30 天墓碑 + 按 oid 合并取代裸 `Object.assign` + 旧式 `{s,t}` 保留 + 先挂监听再补读，治 P0-1/P0-2/P1-4/V-1/V-3）/ B3 设置键级 patch（`patchSetting` + `setting_ver` 版本元组、ts 相等比实例 ID 字典序，治 M-06/M-07/M-20）/ B4 状态序统一（新序 filter > noRes > hasDown > hasWatch > favorite > waitDown > 空，治 P1-5）/ 备份面板两条数据边界说明 / 新增 `verify_v292_sync_protocol.js` 69 条 + `verify_write_key.js` 56→61 / 38 门 TOTAL_PASS=1561 | 5.B.38 |
| V39 ⭐ | V2.9.4 阶段1 返工（审查方 m00971） | 阻断1 队列语义：删 `__jvWriteActive`（覆盖整段 await ⇒ B 可绕开队列）改 `__jvTaskDepth` + 任务内再入队直接抛错；拆 `jvSetItemCore`（不入队）/ 公共 `setItem_fn`（入队后调 core）；`updateCarInfo`/`batchSaveBlacklistCarList`/`removeCar`/`batchRemoveCars` 的读-改-写整段入队；delta 触发点下沉到 core（远端合并不回环）/ 阻断2 生产链生成 `record`（collect 阶段按记录造，治「新增收藏仍丢」）/ 阻断3 `jvReplaceCarListCore` 统一全库写口 + GM 键 `jv_sync_cache_ping` 跨 origin 缓存失效 + 远端合并前先丢旧缓存 / 阻断4 `patchSetting` 重读镜像逐键合并（`jvMergeSettingForPatch`）+ 冲突告警 + 承认 get→set 非 CAS；`getSetting` 已缓存也做同步版本探测 / 附带：墓碑写回取并集、`jvStatusMergeOrderRuntime` 运行时统一生成序 / 新增 `verify_v294_rework.js` 47 条 / 39 门 TOTAL_PASS=1610 | 5.B.39 |
| V40 ⭐ | V2.9.5 阶段1 二次返修（审查方 105） | 105 §三 删 `setItem_fn` 外层包装的 car_list delta 触发，唯一发布点收敛到 `jvSetItemCore`（全文 `jvSyncOnWrite(data)` 计数 = 1，包装退回纯转发）/ 105 §四 `jvSyncOnRemote` 与 `jvSyncApplyPending` 的「丢缓存 → 读最新 → 合并 → 替换」整段进 `jvSerialWrite`，mirror 与 UI 刷新留队外 / 同族自查 `jvApplyFullSyncPlan` 写库前重读现状表并按归一 key 重定位（写 `baseList`，不再写确认前旧快照，期间消失的计入 `staleSkipped`）/ `verify_v294_rework.js` 47→63（新增 §9/§10/§11）+ 3 处门断言成对修订 / 39 门 TOTAL_PASS=1629 | 5.B.40 |
| V41 ⭐ | V2.9.6 阶段2 数据与凭据安全（B5/B6/B7/B8） | B5 导入原子化+回滚：校验（含值 schema）全部前移到动库之前、不再整库 `forage.clear()` 只清本次键、「清→逐键写→逐键读回校验」整段进同一 `jvSerialWrite`、写入走 `jvSetItemCore` + `noSync`、`jv_import_rollback` 快照 + `jv_import_journal` 四阶段、失败自动回滚、启动 `jvImportRecoverIfNeeded` 兜底、成功队外只补发一次 delta；`jvReadImportJournal` 从 forage 读（GM 值跨 origin 会误清别站快照）/ B6 `getCredentialKeys` 补 `apiKey`/`translateApiKey` 等 10 项（`webDav*2` 三连不动）+ `JV_SANITIZE_KEY_RE` 正则兜底 + `jvSanitizeCredentials` 递归脱敏（深度 8、不改入参、日志只报数量）/ B7 `jv_fullsync_snapshot` 不纳入白名单（Q-1，仅加注加门）/ B8 `jvRemoveKeys` 归一集合让预判与实删同源（治 `"123"` vs `123` 假命中），连带摘女优表从队列外收进 `jvSerialWrite` 槽位 / 新增 `verify_v296_stage2.js` 87 条 / 40 门 TOTAL_PASS=1716 | 5.B.41 |
| V42 ⭐ | V2.9.7 阶段2 二次返修（审查方 108） | R1 恢复失败保住 journal+回滚快照（去掉先 `forage.clear()`，改先逐键写回快照再删多余键；仅恢复成功才清两键；失败留标记下次启动重试）/ R2 `snapshotForImport()` 区分「空库」与「读失败」（读失败中止导入并保留原快照，不再 `rollbackData={}`）/ R3 超深返回占位 `[已省略：嵌套过深]`、循环引用占位 `[已省略：循环引用]`（原为原样返回 ⇒ 深层凭据直出备份）/ R4 `jvImportRecoverIfNeeded()` 提到启动 IIFE 最前 / §三 导入前与提交前各复核一次 owner、不覆盖他人 owner 记录 / 同族 6 项 | 5.B.42 |
| V43 ⭐ | V2.9.8 阶段2 三次返修（审查方 110） | N1 恢复链三条「失败当成功」堵死：`jvImportRestoreRollback`（`:2465`）`keys()` 抛错/不可用 → 抛 `JV_RESTORE_KEYS_UNREADABLE`、删多余键 `pruneFailed` 非空 → 抛 `JV_RESTORE_PRUNE_FAILED`（带明细）；新增 `jvImportCleanupMarks`（`:2579`）**先删 journal 再删快照**，journal 删失败返回 false 保留现场；新增 `restored` 阶段（恢复成功先落 `phase:"restored"` 再清标记，重启遇 `restored` 只做 `jvImportStillOwner` 复核 + 幂等收尾，**绝不重放旧快照**）。N2 `written` 三项校验：新增 `jvImportDigestOf`（`:2442`）/ `jvImportDigestOfKeys`（`:2453`）/ `jvImportVerifyWritten`（`:2553`）/ `jvImportStillOwner`（`:2571`），校验 owner+keys+写后摘要通过才清快照，clear-all 走 `{keys:[],clearAll:true}` 特例。N3 `jvReadImportJournal`（`:2401`）读失败返回 `{__readError:true}` 哨兵，四处互斥判据（`:2011`/`:2136`/`:2153`/`:2175`）与恢复入口（`:2599`）全部先判哨兵并中止/告警。同族 3 处：clear-all 成功/clear-all 失败回滚后/`importDataSafe` 失败回滚后清理路径全改走 `jvImportCleanupMarks`，去掉 `catch(e0){}`。`verify_v296_stage2` 129→155 条，40 门 1790/0。 | `notes/V2.9.2/111`、`CHANGELOG.md` 2.9.8 |
| V31 ⭐ | V2.7.3 本批次全部阶段 | T2 六站 otherSiteAnchor+extraPlugins/B4 hdCover 自报/T3-L2 自建热键/A8 列表按钮组/A9 跳页控件/D7 识图入口/Fc2Plugin 判空 | 5.B.31 |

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
- **边界与坑**：缓存形同虚设、三站可能全失效、无并发控制、解析强耦合 DOM；~~`parseBTSOW` 死代码~~ 已于 2.9.14 删除（零调用，124 C-2）。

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

**5.A.18 JavDB 私有 API（评论/相关）**
- **做什么**：复用 App 私有 API 拿网页版没有的数据。
- **怎么触发**：评论区自动、相关清单自动。（热播 `HitShowPlugin` / Top250 `TOP250Plugin` 两插件 `handle()` 自基地期起为空体、永不可达，已于 **2.9.16 整体删除**——用户决定放弃免VIP 功能，见 `notes/V2.9.2/139` §八与 `140`。）
- **怎么实现**：`apiUrl="https://jdforrepam.com/api"`；`buildSignature` 时间戳+盐 MD5（有效期 300s，存 `jhs_jdsignature`）；`javDbApi` 原 12 方法，2.9.15 删 `searchMovie/getMovieDetail/getMagnets`、2.9.16 删 `playback/login/top250/markDataListHtml` 后为 5 方法，2.9.17 再删死属性 `buildSignature: buildSignature`（javDbApi 内 0 调用，函数本体不动）后为 **4 成员**（`getReviews/searchMovieId/related/removeSignature`；含 UA 伪装、固定 `device_uuid`）。`md5` @require 与 `buildSignature` 仅服务评论与相关清单，**不可顺带删**。热播评分链（`getStarRating/appendScoreHtml` + `jhs_score_info` 缓存）已于 2.9.15 整体删除（127 N-2）。
- **边界与坑**：签名依赖本地时钟（>5 分钟全体失效）、API 无版本承诺、固定 device_uuid 易限流、token 明文 localStorage。`shouldDisablePaging` 仍保留 `handlePlayback=1`/`handleTop=1` 两条 URL 防御（防历史链接触发瀑布流），其上已加注释说明。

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
- **边界与坑**：D1「自定义 115 保存路径」已于 2026-11-25 **接线完成**（`getSavePathId` 真实现 + `handleAddTask` 真用 `savePath` + `#savePath115` 控件 + load/save 各一行，详见 `notes/V1.0.0/027`）。遗留限制：①因测试环境无 115 账号，真实链路（目录搜索/创建/实际落盘）**未真机验证**；②`searchFiles` 返回结构按 `data` 数组与裸数组双兼容、目录 id 字段按 `cid`/`fid`/`file_id` 三命名兼容，属防御性写法，需真机抓包确认；③同名目录仅在根目录匹配，取第一个精确同名项，深层同名目录不参与；④仍保留「无可用目录则新建 `"云下载"`」的兜底路径（属 `getUserId()` 既有行为，未改动）。历史记录：`getSavePathId`（L10827–10832）此前全文仅定义无调用（死函数），`savePath` 形参从未被引用（`wp_path_id` 恒 `""`），面板无 `#savePath115` 控件。详见 `notes/V1.0.0/014` D1 节与 `notes/V1.0.0/021`；接口无文档、依赖 cookie、目录树全量拉取慢、模糊匹配漏。

**5.A.21 WebDAV 备份**
- **做什么**：全量数据导出 JSON 上传 WebDAV（默认坚果云），支持列出/恢复/删除；**单槽**（批 4-1 起，见 5.B.6）；可选**定时自动备份**（批 4-2）并把自动备份**留 3 删最早**（批 4-3）。
- **怎么触发**：设置面板备份区按钮（`#webdavBackupBtn` 备份 / `#webdavBackupListBtn` 查看备份）；勾选「⏰ 启用定时自动备份」后由 60s 轮询到点自动跑。
- **怎么实现**：`WebDavApi` Basic Auth（`btoa(user:pass)`）、PROPFIND 列目录、PUT 上传、DELETE 删除、GET 取内容；目录固定 `JHS-数据备份`（第 2 槽 `JHS-数据备份2` 已随批 4-1 移除）；恢复走 `storageManager.importData`（**先 clear 再写，破坏性**）。自动备份走 `backupDataByWebDav(null, true)`：文件名前缀 `__autobak__`、静默不弹遮罩、成功后写 `localStorage["jhs_time_autoBackup"]`，再调 `pruneAutoBackups()`。
- **边界与坑**：密码明文存 `setting`；坚果云域名需额外 @connect（靠 options.json 放开）；恢复破坏性；目录不递归创建；备份不含 Gfriends 头像库。**自动备份默认关**（`enableAutoBackup` 默认 `NO`，059 风险条要求「自动删除」须用户单独确认）；`pruneAutoBackups()` 只对 `__autobak__` 前缀文件生效，用户手动备份永不进删除候选；排序优先 `DAV:creationdate`、缺失时解析文件名时间戳；单条 DELETE 失败只 warn 不中断；真机 WebDAV 全链路未验（见 10.2）。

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
- **边界与坑**：后台加固不change UI（用户曾反馈"无变化"属预期）；**三个 `webDavUrl2`/`webDavUsername2`/`webDavPassword2` 仍刻意留在剔除名单**（批 4-1 删了第 2 槽控件却没删键名，老备份文件里可能仍带第 2 槽明文密码，从名单移除会造成导出泄露）；清空按钮保留原 `importData([])` 未被误替。

**5.B.2 六态标记（阶段2）**
- **口径**：术语分层见 §3.1——本节「标记」指详情页按钮已选态；列表页文字牌称「角标」；链接后图标与两者合称「标识」。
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

**5.B.6 #9 双 WebDAV（已于批 4-1 砍成单槽）**
- **历史**：V2 曾在 `WebDavApi`/`SettingPlugin` 上叠加第二套备份配置（`#webDavUrl2`/`#webDavUsername2`/`#webDavPassword2`、`#webdavBackupBtn2`/`#webdavBackupListBtn2`、目录 `JHS-数据备份2`），由 `backupDataByWebDav(event, slot)` 的 `slot === 2` 分支承接。
- **现状（批 4-1，058 §1H 条款1）**：整块 UI 与两条按钮绑定已删（模板减 1814 字符），`loadForm`/`saveForm` 各去 3 行读写，`backupDataByWebDav`/`backupListBtnByWebDav` 只保留单槽（签名第二位改为 `isAuto`）。**旧值不主动清除、键名不删**（058 §1H.4「删控件 ≠ 删已存数据」，回滚仍可用），且这三个 `*2` 键名**仍留在 `getCredentialKeys()` 脱敏名单里**，否则老备份文件里的第 2 槽密码会在导出时明文落地。
- **边界与坑**：批 4-2/4-3 的定时自动备份与「留 3 删最早」都只作用于单槽目录；真机 WebDAV 全链路未验。

**5.B.7 #1 五新站适配**
- **做什么**：以纯增量 Shim 接入 javday/jav321/javranking/fd2ppv/fc2db.net 五站。
- **怎么触发**：按 URL 自动匹配。
- **怎么实现**：`SITE_ADAPTERS`（V2.7.1 起 `:212-270`，7 项）/ `activeAdapter`（`:271`）/ `isNewSite`（`:272`）；`siteExtractCode()`（L162–170）FC2 三形态 + 通用兜底（loose 正则兼容单字母前缀如 `V-008`）。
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

**5.B.13 排序 B 键（跨页人数降序，可取消）**
- **做什么**：javdb 近 N 页汇总→番号去重→评价人数降序→截断 + DOM 节点移动；**V2.6.1 起为可 toggle 的开关**——再点一次可还原到重排前的原始顺序与全部节点。
- **怎么触发**：`#jv-resort-btn`（仅 javdb，A 键旁）：首次点击重排（按钮变红「取消按人数重排序」），再次点击还原（按钮回绿「按人数重排序」）。
- **怎么实现**：`jvResortConfig()`（L1727）/ `jvResortPageUrl()`（L1754）/ `jvResortParse()`；每批并发；用 `jvCarCodeKey` 去重、保存 DOM 节点 `appendChild` 移动。原参考脚本 javdb 重排序只有源码硬编码 6 参数、无 UI；**批次F将 6 参数全部暴露为设置面板控件（🌐外部网站页）**：`resortMaxPages`（抓取页数，默认 9/上限 20）、`resortDisplayCount`（显示条数，默认 100/上限 500）、`resortStartPage`（起始页，默认 2）、`resortBatchSize`（每批并发页数，默认 3）、`resortPeoplePattern`（评价人数正则，默认 `由\s*(\d+)\s*人`，映射参考脚本 peoplePattern）、`resortPageParam`（URL 页码参数名，默认 `page`，映射 pagePattern）。`jvResortConfig()` 读这 6 项并对人数正则 try/catch 非法回落默认（`__jvResortPeopleRe`）；`jvResortPageUrl(base,page,pageParam)` 第 3 参缺省回落 `page`（兼容旧纯函数门）；抓取循环用 `cfg.startPage`/`cfg.batchSize`。**V2.6.1 取消机制**：`__jvResortState`（:3323）保存 `{active,container,original}`，重排前 `Array.from($container[0].children)` 快照原始序（:3434），非保留节点用 `.detach()` 摘下（:3438，保留 jQuery data/events）；`jvRestorePeopleResort()`（:3374）用 `detach()` 摘下当前全部子节点后按快照顺序 `appendChild` 归位，并收容 autoPage 追加的新节点到尾部；重排入口幂等守卫（:3399）防二次调用二次截断。
- **边界与坑**：所有参数默认值 = 原硬编码行为，零回归；参考脚本的"跳页数 maxPageOffset+1"与"curPage 起始基准"在 V2 方案里已由"直接抓 startPage..maxPages"取代，未引入独立控件。避旧 D2——移动节点非克隆、不 `.empty()`；**B 键降序 bug 修复**：`window.__jvResorting` 设 / `if(__jvResorting) return` / finally 300ms 清除，防 MutationObserver→`sortItems`（按 date）覆盖人数降序（还原路径同样置 300ms 防抖）；A 键逻辑不动。**为何用 detach**：`.remove()`/`.empty()` 会清 jQuery data/events，还原后六态徽标/事件失效，只有 `.detach()` 保事件。**未验**：真机还原顺序一致性、连切无累积丢失、autoPage 追加后取消不丢卡，均待真装验证。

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

**5.B.18 §9.5 新站设置/鉴定记录入口（批次A；V2.7.1 全站化）**
- **做什么**：**全部站点**导航栏挂「设置」「鉴定记录」两个克制按钮（V2.7.0 前只覆盖 6 个 adapter 新站；V2.7.1 按用户 `m00749` 底线「一个都不能少」扩到轻量站 7 站与 avbase）。
- **怎么触发**：列表/详情页自动挂载，点击打开弹层。
- **怎么实现**：7 adapter 补 `navSelector`（fc2dbNet=`#desktop-nav-container`/javday=`.path_bar`/jav321=`.navbar-right`/javranking=`.site-header__inner`/fd2ppv=`#mainHeader .tools-top`/sukebei=`.navbar-header`/**avbase=`header div.flex.shrink-0.items-center` + `navPrepend:true`**）；`newSiteEntryStyle`（`:357-378`，门禁 `isNewSite || isLightSite`）+ `avbaseEntryStyle`（`:383-396`，仅覆盖该站 36px/8px 圆角）+ `JV_LIGHT_SITE_NAV_SEL`（`:403-411`，轻量站导航锚点映射）+ `jvEntryNavSel()`（`:413`）+ `jvEntryPrepend()`（`:425`）+ `jvEnsureNewSiteEntries()`（`:431-454`，幂等 + loopDetector，门禁 `if (!isNewSite && !isLightSite) return;`）；`$(document)` 级点击委托兜底。
- **边界与坑**：按钮默认 height28/min-width62/font12、设置 bg `#6e685e`/鉴定 bg `#b68625`；找不到锚点退到右上角 small 悬浮；**居中修复**：bootstrap navbar 50px 固定高、logo 为 float 行盒，`vertical-align`/`height:100%` 无效，改用对称透明 `padding-top/bottom:11px`+`box-sizing:content-box` 使按钮组撑到导航栏同高自然居中（CSS 探针实测 cy 14→25）；javdb 两入口一行未动（红线）。**V2.7.1 新增两条**：①avbase 那套 28px 会显小，故单独 36px + `navPrepend` 插到検索键之前同行居中；②轻量站无 clog，入口链路里所有 `clog.show/lowZIndex/hide` 一律经 `jvClogCall()` 判空转发（`typeof clog !== "undefined" && clog`），否则轻量站会 `ReferenceError` 打断启动链路（R-20 真机教训）；③**avbase 的 `navSelector` 必须限定 `div`**——CDP 实测 `header .shrink-0.items-center` 命中 4 个元素（首个是品牌键 `A[aria-label="AvBase ホーム"]`，t16/h21），`$(sel).first()` 会把按钮塞进品牌链接内部、与検索键不同容器，按钮必然错位；改 `header div.flex.shrink-0.items-center` 后唯一命中右侧操作组，`boxInsideNav/boxLeftOfSearch/sameRowAsSearch` 全 true、`btnH:36`。**静态门只能验「命中 ≥1」，验不出「命中的第 1 个是不是目标」——按钮/锚点类改动必须过真实几何。**

**5.B.19 §4 EMBY 单源查重（批次B）**
- **做什么**：按番号查 EMBY 是否入库（单源最小移植）。
- **怎么触发**：与 §7 联动自动（需 embyEnable 开）。
- **怎么实现**：`V2-EMBY-DUP` 区块（`src/JAV-MultiTag-V2.user.js:3878-4787`）：`jvEmbyCfg()`/`jvEmbyQuery()`/`jvEmbyHitFor()`/`jvEmbyPickItem()`/`jvCheckEmby()`/`jvMapLimit()`；`gmHttp.get(root+seg, query, headers)`；seg=`embyApiPath==="/Items"?"/Items":"/emby/Items"`；仅 apiKey 真值带 `X-Emby-Token`。
- **边界与坑**：**网络走 `window.gmHttp.get` GM 通道避 CORS/preflight**；番号归一复用 `window.__jvCarCode.key`（V2.5.4 起**命中判定**也走它：`jvEmbyNameKey` 对 `Items[].Name` 跑 `window.__jvCarCode.extract` 再取 key，`jvEmbyPickItem` 按 key 全等挑条目 —— 不再"返回了任意条目就算命中"）；连不上 catch→`clog.warn` 返回 null 哨兵静默跳过；115 插件原样不动不验；API 密钥运行时由用户在设置面板填、不写码/日志/文档。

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

**5.B.32 V2.7.4 快捷键系统四环相扣缺陷修复（用户 `m03544` / `m03746` / `m03795`）**
- **做什么**：修用户报的两件事——A「有预设的快捷键导致不能自定义」，B「部分快捷键按了没反应」。范围仅热键子系统，不碰六态业务逻辑。
- **先自证不是回归**：以 `f8c112a`（＝V2.5.4）为基线全量对比——`#hotkey-panel` 输入框 id 集合 51/51 一致、`data-default-hotkey` 3 处、`data-default-combo` 7 处、`parseHotkey`/`isDuplicateHotkey`/`handleHotkeyInput`/`_HotkeyManager` 整段、面板回填块**两版逐字相同**；`git diff` 中被删的热键相关行 **0**；输入框 `readonly/disabled` 计数 0。唯一增量是 V2.7.3 多一个轻量站注册点。结论：**长期设计缺陷，非 V2.5 之后改坏**。
- **A 的真因（四环相扣）**：①出厂默认只有 a/s/z（`JV_SINGLE_HOTKEY_DEFAULTS`，`src:389`）；②面板回填把默认值直接 `.val()` 进框，看着像已设置；③`isDuplicateHotkey` 按框里当前值查重，想把 a 给别的功能必被拒并弹「该快捷键已被其他功能使用！」；④旧保存把占位默认**正式落库**，a/s/z 变成永久显式占用——打开设置不动手点保存就锁死。
- **B 的真因**：`enableImageHotKey` 缺省 `NO`，`bindListPageHotKey()` 内 `if (this.enableImageHotKey === NO) return;` 早退 → **六态 6 键一个都没注册**；而 9 个 `showXxxItemHotKey` 注册在早退**之前**，所以能按——这正是「**部分**快捷键没反应」的准确来源。另 `speedVideoHotKey="z"` 是快进键，只服务详情页/内嵌播放器，列表页 handlers 六项里没有 z。
- **怎么实现**（六项）：
  1. **P0-B 默认键可让位**：`jvApplyHotkeyDefaults()` 重写为「显式占用集合」算法——值非空且**不等于自身默认**才算用户主动占用；未设置的键回落默认，但默认值被他人占用时**自动让位**（置空 + 一行 `jvInfo`）。配套新增 `JV_IMAGE_HOTKEY_KEYS`（六态六键）与 `jvFindYieldingDefault(hotkey, currentInputId)`：`handleHotkeyInput` 查重命中时先找「带 `data-jv-default-hint` 且默认值正好是这个键」的输入框，找到就让它交出键位并提示「已让出默认键 a（原属 filterHotKey），保存后生效」。
  2. **P0-A 回填只做占位**：`isPlaceholderDefault = void 0 === settingObj[k] && !!defaultValue` 成立时 `$element.val("")` + `placeholder="默认 a（留空即用）"` + `data-jv-default-hint`；保存时空值走 `delete settingObj[k]`（**不能写空串**——空串语义是「显式不启用」，会让默认键彻底失效）。
  3. **P0-C 总开关缺省即开**：新增 `jvImageHotkeyOn(settingObj)`（`undefined/null` → `true`，显式 `NO` → `false`），接入轻量站热键、`bindListPageHotKey` 门禁、面板勾选回填三处；保存时若从未设置过总开关且用户录了六态单键，自动勾上并提示一次。
  4. **P1-D 免刷新重绑**：新增 `__jvHotkeyScopes` 作用域记账 + `jvHotkeyRegister(scope, hotkeyString, cb, keyupCb)` / `jvUnregisterScope(scope)` / `jvRebindHotkeys()`，`list`/`detail`/`light` 三域可独立注销重绑；保存成功后自动重绑并 `show.ok("快捷键已生效（无需刷新页面）")`。
  5. **P1-E**：`speedVideoHotKey` 补 `data-tip` 说明其只服务详情页。
  6. **P2-F 对照表如实标注**：`renderHotkeyMap()` 重写，`toneOf(v,key)` 输出三态——空值有默认 → `a（默认）`灰 + note「留空=用默认」；空值无默认 → 「（未设置）」；值等于默认 → `v（默认）`灰；否则 `v`蓝 + note「自定义」。连击键按 `data-default-combo` 单独判定并标「留空=关闭」。表尾若总开关未勾选，输出橙色警示块。
- **边界与坑**：①`jvApplyHotkeyDefaults` 的回落判断必须写成静态门 `B2-4` 认的正向形式 `if (!(undefined === s[k] || null === s[k])) return;`——**门拦下来是对的，不能为了写法好看去改门**。②插入新代码块要用函数级锚点，不要用注释文本（首次插入曾误匹配到 `replaceHdImg()` 里的「B4 封面换源」注释，整段被插进注释，靠 `node --check` 暴露）。③免刷新重绑只作用于**当前标签页**，其它标签页里的旧键位要等其自身刷新或重绑。④历史设置里已被写死的 a/s/z（旧版保存产生的）不会再自动让位——用户需在面板里手动清空一次，这是有意为之（不擅自改用户已保存的配置）。

**5.B.31 V2.7.3 本批次全部阶段：T2 六站 + T3 轻量站热键 + A8/A9 + D7 识图（用户 `m02718`）**
- **做什么**：把选型表剩余全部条目落地——①T2 六站（fc2dbNet/javday/jav321/javranking/fd2ppv/sukebei）补 B11 第三方站源落点与按站插件清单；②B4 封面换源对新站开放；③T3 四轻量站（javlibrary/jinjier/fc2cmadb/manko）补 L2 六态单键热键；④A8 新站列表页按钮组、A9 新站跳页控件；⑤D7 以图识图入口进统一按钮盒；⑥avbase extraPlugins 扩到 11 个。
- **T2 adapter 怎么实现**：六站 adapter 统一补 `otherSiteAnchor`（fc2dbNet `h1.text-2xl.font-extrabold` / javday `h1.video-title` / jav321 `div.panel-heading h3` / javranking `h1[lang]` / fd2ppv `h1` / sukebei `.panel-heading .panel-title` / avbase `h1`）与 `extraPlugins`（`OtherSitePlugin` + `MagnetHubPlugin`；fd2ppv/sukebei 另加 `Fc2Plugin`）。`OtherSitePlugin.loadOtherSite()` 注入处新增 `_resolveOtherSiteHost()` 三级回落：`otherSiteAnchor` → `detailBtnAnchor` → `h1` → `h2`，全部落空才退回老站两行 `$(".movie-panel-info")/$(".container .info")`。
- **B4 怎么实现**：`replaceHdImg()` 在 `isJavDb`/`isJavBus` 两条硬编码分支之后新增第三分支 `isNewSite && typeof activeAdapter.hdCover === "function"`，调 `hdCover(img)` 取新 src；返回空串或同值即跳过，异常走 `jvWarn` 不中断。目前只有 jav321 声明（`ps.jpg`→`pl.jpg`）。
- **T3-L2 怎么实现**：新增 `JV_LIGHT_SITE_L2_HOSTS`（仅四站）、`jvLightSiteIsL2()`、`jvBindLightSiteHotKey()`，在启动 IIFE 末尾 `try/catch` 调用。函数体：`img` 的 `mouseenter/mouseleave` 维护当前封面 → `pickCode(img)` 三级取番号（`closest("[data-jv-code]")` → 父级 `find("[data-jv-code]")` → `jvExtractCarCode(alt + 链接文本 + img.src)`）→ 六个 `Status_*` 走 `storageManager.saveCar` + `window.refresh()`。幂等守卫 `__jvLightHotkeyBound`。
- **A8/A9 怎么实现**：A8 在 `ListPageButtonPlugin.createMenuBtn()` 的 javdb/javbus 两分支之后新增新站分支，以 `boxSelector` 首个容器为锚 `$listAnchor.before(html)` 注入 `#jv-newsite-list-btns`（三键：待鉴定/已收藏/黑名单，全内联样式）；A9 在 `addJumpPageControl()` 开头新增新站分支，以 `nextPageSelector` 命中判定有分页，产物 `#jv-newsite-jump-page` 插在 `boxSelector` 末容器之后。
- **D7 怎么实现**：`jvEnsureNewSiteEntries()` 按钮盒新增 `#jv-newsite-imgsearch-btn`，并在函数尾注册一次性 click 委托（守卫 `window.__jvNewsiteImgSearchBound`），点击时 `pluginManager.getBean("ImageRecognitionPlugin").open()`。
- **边界与坑**：①`NavBarPlugin` 在 T2/T3 一律不注册（强依赖 javdb `#navbar-menu-hero`/`#search-keyword`/`a[href="/makers"]`），D7 只用它其中站点无关的「识图」；搜索类型下拉因六站表单字段名各异（`s`/`wd`/`sn`/`q`/`keyword`/`q`）**本版不做**。②六站实测 `magnet:` 与 `/download/` 均 0 次，故不注册 `HighlightMagnetPlugin`（B2）；D2 仍成立，因 `MagnetHubPlugin` 走站外三引擎（u9a9/u3c3/sukebei）搜索。③轻量站不能注册 `ListPagePlugin`：`getSelector()` 在轻量站 `key=null` 必抛 `Error("类型错误: 无法确定选择器类型 (JavDb 或 JavBus)")`，而 `processPlugins` 的 `Promise.allSettled` 会把它吞成**静默失效**，故 L2 必须自建绑定。④L2 严守老站总开关 `enableImageHotKey`（默认 `NO`）。⑤轻量站 L4 只有链接染色，无卡片描边（`jvOutlineVisibleLinks` 需 `window.__jvGetCarInfo`，轻量站没有）。⑥`jvResortConfig()` 返回 Promise，A9 不能同步取 `.pageParam`，改用 `activeAdapter.pageParam || "page"`。⑦`Fc2Plugin` 只在 `if(isJavDb)` 注册，`openWaitCheck`/`openFavorite`/`ReviewPlugin.handleClickDetail` 三处裸调已全部改为「先取再判空，无 bean 退 `window.open`」，静态门 W-37 锁死裸调为 0。⑧B10「想看/看过」在 T2 六站**无法实现**（`WantAndWatchedVideosPlugin` 只服务 javdb 私有清单页）。

**5.B.30 V2.7.2 两项 P0 缺陷修复 + 新站六态按钮键（用户 `m01923` / `m00930` / `m01098`）**
- **做什么**：①修「备份导出→恢复后设置全丢」；②修「设置面板内容超出面板、显示不全」；③`CoverButtonPlugin` 补新站分支（六态按钮键在 avbase/onejav 等 adapter 站可用）；④全局 `jvCardOf()` 让事件委托不再写死 `.item`；⑤adapter 增 `toolBoxAnchor` / `extraPlugins` 两字段 + 按站点增量注册插件；⑥OneJAV 纳入第 8 个 adapter。
- **缺陷2 怎么实现**：`importDataSafe()`（`src:1268-1289`）在 `await Promise.all(importPromises)` 之后新增——`forage.setItem(JV_SYNC_SETTING_TS_KEY, Date.now())` → `jvWriteMirrorSetting(导入的 setting)` → 清 `window.clean_cacheSettingObj` 与 `cacheSettingObj`（三步各自 try/catch）。**顺序不可反**。
- **缺陷2 边界与坑**：`exportDataSafe()` 只剔 9 个凭据键（`getCredentialKeys()`），设置本体一直有导出；`getSafeDataKeys()` 白名单含 `setting`；真凶是 `forage.clear()` 把 `setting_ts` 清空导致 `getSetting()`（`src:1197`）采纳条件让 GM 旧镜像反超，加上两个导入入口都 `location.reload()`（`src:13864`/`src:14128`）。**不要把修法改成去动 `getSetting()` 的采纳条件**——那是全局缓存机制，影响所有读设置路径。
- **缺陷1 怎么实现**：设置模板外层 `<div style="flex:1;margin:0 10px;padding-bottom:20px;…">` 由 `overflow:hidden` 改 `overflow-y:auto;overflow-x:hidden;min-height:0`；CSS 串尾新增覆盖块——`.content-panel{height:auto}`、`.setting-item{flex-wrap:wrap;row-gap:4px}`、`.setting-label{min-width:0;flex:1 1 auto;max-width:100%}`、`.form-content{min-width:0;max-width:100%;flex:0 1 auto}`、`.form-content.wide` 同步放开、控件 `max-width:100%`、`@media (max-width:1100px)` 竖排（`.mini-switch` 保持 40px）。
- **缺陷1 边界与坑**：老病根是 `.setting-label` 与 `.form-content` 各 160px 硬 `min-width` 相加 320~460px，加 `.wide` 300px 更狠；`overflow:hidden` 让溢出**被裁剪而非出滚动条**，这才是「显示不全」。**不要用加宽面板解决**——窄屏无解且挤压侧边栏。
- **新站按钮怎么实现**：`CoverButtonPlugin.addSvgBtnNewSite()`（`src:14791-14845`）锚点只认 `ad.toolBoxAnchor || ad.tagSel`，缺失即静默 return；只注入 `.tool-box.jv-newsite-toolbox`（六态菜单 + 复制番号/标题，无 screen/video/site 三 svg）；`addSvgBtn()` 首行 `if (isNewSite) return this.addSvgBtnNewSite();`。`jvCardOf(el)`（`src:2939`）先 `.item` 再 adapter `itemSelector`，已替换 8 处委托。注册侧新增 `JV_EXTRA_PLUGIN_CLASSES`（17 类）按 `activeAdapter.extraPlugins` 增量注册，`if (isNewSite)` 块补注册 `CoverButtonPlugin`。
- **新站按钮边界与坑**：**锚点绝不猜位置**——静态门只能验「选择器命中 ≥1」，验不出命中的第一个是不是目标容器（V2.7.1 的 avbase `navSelector` 正是栽在这上面，靠 CDP 几何才抓到）。OneJAV 详情页实测 `magnet:` 0 次，故不注册磁力插件（选型表 `[ONEJAV-B2]/[ONEJAV-D2]` 与之矛盾，待用户复核）。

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
| `jhs_dmm_video` / `jhs_translate` / `jhs_screenShot` / `jhs_actress_info` / `jhs_other_site` | 各类缓存（清缓存面板可见）。（`jhs_score_info` 热播评分缓存的读写方 `getStarRating/appendScoreHtml` 已于 2.9.15 删除（127 N-2），设置面板对应控件行一并删除；老用户 localStorage 中若残留该键不再被任何代码读取） |
| `jhs_sortMethod` / `jhs_foldCategory` / `jhs_jdsignature` / `jhs_magnetHub_selectedEngine` | 排序/折叠/签名/引擎选择 |

### 6.4 读写时机与缓存/清理

- **写入**：统一经 `setItem_fn`（清内存缓存 + `forage.setItem`），跨站同步包装在其后追加 `jvSyncOnWrite`。
- **失效**：`window.refresh()` 广播 `jhs-channel`，接收端清 4 个内存缓存字段并重跑过滤/表格/新作品角标。
- **导入/导出**：`exportData` 9 表全量 JSON；`importData`（**先 clear 再写，破坏性**）；V2 增 `importDataSafe`/`exportDataSafe`（白名单 + 剔凭据）。**V2.7.2 关键补丁**：`importDataSafe()` 在全部键写完后，必须再补三步——① `forage.setItem(JV_SYNC_SETTING_TS_KEY, Date.now())`、② `jvWriteMirrorSetting(导入的 setting 对象)`、③ 清 `window.clean_cacheSettingObj` 与 `cacheSettingObj`。原因：`forage.clear()` 会把 `setting_ts` 一并清空，本地镜像 ts 归零后，`getSetting()`（`:1197`）的采纳条件 `mirrorObj.ts > localTs || 本地为空` 会让**GM 里的旧镜像反超**，而导入入口结尾都 `location.reload()`（`:13864`/`:14128`），重载即用旧镜像覆盖刚导入的设置——用户现象就是「恢复了备份，设置一项没回来」。**顺序不能反**：先写 ts 再写镜像，否则自己写进去的旧 ts 会把自己判负。
- **清理面板**（`cache-panel`）：6 项可见缓存，只清 localStorage 不动 localforage。

---

## 7. 网络层

### 7.1 统一网络封装 `gmHttp`

- `gmHttp`（L1803 起）：`get(url, params={}, headers={}, noRedirect)` → `gmRequest`（GM_xmlhttpRequest）；params 用 `URLSearchParams` 拼 query，headers 原样透传（EMBY 的 `X-Emby-Token` 由此注入）。
- 成功 2xx：responseText 先 `JSON.parse` 失败则原文；非 2xx `clog.error("请求失败,状态码:", status, url)`（**url 不含 token，安全**）。
- 超时 5000ms / 重试 3 次（`utils.retry` 对 `"Just a moment"`/重定向/404/`"已過期"` 不重试）；`noRedirect` 劫持判定。~~`downloadFileInChunks`（1MiB 分块、仅文本）~~ 2.9.14 已删（零调用）。

### 7.2 并发与队列

- `AsyncQueue`（串行队列）用于写库 / 站源检测 / 设置缓存；`limitConcurrency` 手写池用于定时任务（并发 2）；`jvMapLimit`（批次B，带上限的并发 map）用于 EMBY 查重与发行日期。

### 7.3 跨域与权限

- `@connect` 覆盖各大第三方站 + `127.0.0.1` + `*` + 两个翻译域名（`translate-pa.googleapis.com`、`translate.googleapis.com`，批次二 NEW-02 补）。**TM 跨域确认弹窗**：局域网 `192.168.x` 或新域名首次请求会弹确认（`Request was blocked by the user`），需用户点"允许"；`127.0.0.1` 为白名单可直接用。
- **翻译请求（批次二 NEW-02 已彻底修复）**：标题翻译改为专用 `GM_xmlhttpRequest`（`jvGmGetText`），不再裸 fetch、不再硬编码 key；未配置 `translateApiKey` 时降级到免 key 的 `translate.googleapis.com/translate_a/single`。以图识图 Imgur 上传仍用原生 fetch。

### 7.4 外部 API 一览

EMBY `/emby/Items`（查重）、avbase `/works?q=`（发行日期）、JavDB 私有 API（评论/相关）、DMM 预告片 API、迅雷字幕 API、Google translate API、Imgur 上传、Google Lens/Yandex 识图、115 离线接口、WebDAV（PROPFIND/PUT/GET/DELETE）、第三方站源 9 站。

---

## 8. 完整设置项清单

章节标题按规范用「设置项」。设置面板共 **7** 页：💾数据备份 / ⚙️基础配置 / 🚫屏蔽配置 / 📋定时任务 / 🌐外部网站 / ⌨️快捷键配置 / 🧹清理缓存（第 8 页「💵打赏作者」已于 2026-11-25 按 BRAND-01 整块移除，见 notes/V1.0.0/024）。下表列 V2 相关与常用项（基地 80 项完整继承、零删除零改名，扣除此打赏页）。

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
| `enableReleaseDateQuery` | checkbox | NO | **发行日期【查询总开关】**：Sukebei 列表按番号查 AVBase，关则完全不出 📅 徽标、也不发请求 | 5.B.25 |
| `enableReleaseCache` | checkbox | YES | **发行日期【缓存开关】**：只决定查到日期要不要复用（键 `jv_release_date_cache`），不影响「要不要查」 | 5.B.25/27 |
| `capsuleEnabled` | checkbox | NO | 显示番号胶囊 `🔗 番号 ⚪`（批 1-4；默认关，本体链接化为主） | 5.B.24/31 |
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
| ~~`showCodeRuleItem`~~ | — | — | **无控件**：全文仅 3 次只读（L7717 读两次、L7757 判一次），面板不存在该开关（文档口径更正，见 notes/V1.0.0/014 五增） | 5.B.3 |
| `code_filter_rule_list` | tags | 空 | 番号前缀屏蔽规则；**仅作 storage key**（L348/L777/L780/L826/L2584） | 5.B.3 |
| `coverFallbackChain` | textarea | 空 | 封面换源链（`${code}` 占位） | 5.B.12 |
| `comboRescanHotKey` 等 7 项 | text | ss/ww/ee/oo/aa/qq/zz | 连击序列（批 3-2 新增 `comboCopyTripleHotKey`，默认 `zz`） | 5.B.15 |
| `webDavUrl2`/`Username2`/`Password2` | text | 空 | **已无控件**（批 4-1 砍单槽）；键值与键名保留以兼容旧备份、回滚可复原，且仍在导出脱敏名单内 | 5.B.6 |
| `enableAutoBackup` | checkbox | NO | 启用定时自动备份（批 4-2）；默认关，破坏性自动删除待用户单独确认 | 5.A.21 |
| `autoBackupInterval` | number | 24 | 自动备份间隔（小时），`Math.max(1, …)` 兜底 | 5.A.21 |
| `autoBackupKeep` | number | 3 | 自动备份保留份数（批 4-3），`Math.max(1, …)` 兜底 | 5.A.21 |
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
| L1–L83 | metadata（@match 31 条（V2.7.2）/ @connect / @grant 等） |
| L82 / L97 | 站点判定常量 / 六态状态常量 |
| L162–170 | `siteExtractCode` 番号识别 |
| `:214-302` | `SITE_ADAPTERS`（8 项，V2.7.2）/ `:303` `activeAdapter` / `:277` `isNewSite` / `:283-298` `JV_LIGHT_SITE_HOSTS`(7) + `isLightSite` / `:403-427` `JV_LIGHT_SITE_NAV_SEL` + `jvEntryNavSel` + `jvEntryPrepend` / `:431-454` `jvEnsureNewSiteEntries` / `:2939` `jvCardOf` |
| `:17472-17559` | 插件注册区（`isNewSite` 10 / `isLightSite` 2 / `isJavDb` 33 / `isJavBus` 25 / `JV_EXTRA_PLUGIN_CLASSES` 增量注册） |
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

- **D1**：~~`getSavePathId` 无 return（L8973–8977）~~ → 2026-11-25 复核重定性为「整链未接线」→ **2026-11-25 修复完成**：`getSavePathId` 改为真实现（按名查/建目录→返回目录 id，留空→默认离线目录，支持 `{ny}`/`{date}`），`handleAddTask` 真正使用 `savePath` 并作为 `wp_path_id` 传递，新增 `#savePath115` 控件 + load/save 各一行，另修 `userId` 漏 `await` 的潜伏 bug。因无 115 账号，仅静态 + 21 条单元探针验证，**待真机**（5.A.20 / notes/V1.0.0/014 / notes/V1.0.0/027）。
- **D2**：插件 register 重名抛 `插件"undefined"已注册`（L2124）。
- **D3**：`ImageHoverPreview.destroy` 解绑引用不一致，反复创建累积监听器（L1558–1672）。
- **D4**：`</style` 缺 `>`（L4348）。
- **D5**：`sessionStorage.getItem` 只读不判（L8673）。
- **D6**：~~`parseBTSOW` 死代码~~ 已于 2.9.14 删除（零调用，124 C-2）。
- **D7**：JavDB 高清图二次替换冗余（L6422–6432）。
- **最大脆弱面**：大量中文文案匹配（"無碼"/"由N人"/"字幕"/"javbus"/"簽名已過期"），站点改版会静默失效。

### 10.2 V2 已知限制

- **跨站同步**：无法自动化多站真机验（需多站登录 + 多标签 + GM 跨域名共享），仅静态 + 55 条单测。
- **连击键**：录入后触发动作待用户真机复验。
- **发行日期端到端**：依赖 avbase 外网 + TM 跨域确认，真机借用标签未成；解析/缓存已由单测覆盖。
- **DB 迁移**：真机未自动写、未核对真实数据（涉及用户库，仅引导核对）。
- **WebDAV 单槽实际写入**：需真实服务器凭据，未验（批 4-1 后已无「双槽」一说）。
- **定时自动备份与「留 3 删最早」**：代码就位、静态探针 63 条覆盖语义，但真实 PUT/PROPFIND/DELETE、目录权限、中文文件名编码、跨标签页抢锁、连续 4 次后是否精确删最旧一份**全部未真机验证**；`createTime` 依赖各服务端 PROPFIND 实现（已做文件名时间戳兜底）；60s 轮询的长时内存表现未测。**`enableAutoBackup` 默认 `NO`**，未获用户单独确认前破坏性删除不会运行。
- **番号跳转其余模式**（Shift/FC2/右键/Ctrl）：静态已验逻辑，真机未逐一触发。
- **居中修复**：CSS 探针实测有效（cy 14→25），待用户重装复验。

### 10.3 可改进点

- 用 `allSettled` 替代列表过滤的 `Promise.all`，避免单卡异常整页失败（5.A.1）。
- ~~标题翻译裸 fetch 纳入 gmHttp 超时/重试~~（批次二 NEW-02 已修：专用 GM_xmlhttpRequest + 去硬编码 key + 免 key 降级，见 5.A.23）；缓存上限仍未加。
- WebDAV 恢复前自动快照，降低破坏性风险（5.A.21）。
- ~~115 保存路径功能接线~~（D1 已于 2026-11-25 完成：`getSavePathId` 真被调用 + `handleAddTask` 真用 `savePath` + 补 `#savePath115` 控件与 load/save，见 notes/V1.0.0/027）；遗留：需真机抓包确认 115 目录接口字段名。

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

签名 300s、HTTP 超时 5s / 重试 3、预加载 500px、分页上限 60（c11=30）、loopDetector 20ms/10s、任务轮询 300000ms（5 分钟）、停更 8760h（1 年）、一键屏蔽每页 500ms、layer 补丁 10ms、Tooltip 安全距 8px/防抖 50ms、复制反馈 2000ms、站源缓存 10000ms、**广播防抖 500ms**、**冲突近窗 60000ms**。（Top250 5 页×50/年份下限 2008 已随 2.9.16 免VIP 移除消失）。

---

## 12. 使用说明（面向使用者）

> 本章可单独阅读。前面的章节讲"代码是什么"，本章讲"怎么用"。

### 12.1 安装与升级

1. 把 `src/JAV-MultiTag-V2.user.js` 拖入浏览器（Tampermonkey / Violentmonkey）安装。
2. **改名后必须禁用/删除旧的 `JAV-JHS` 脚本**——否则新旧同时注入，页面按钮会**重复出现**。
3. 确认装上新版的标志：页面底部日志横幅显示 **`JAV-MultiTag V2.0.7`**（旧版显示 `JHS V3.3.6.031`）。**自 F-7 起该横幅读 `GM_info.script.version` 动态渲染**，与实际安装版本一致，不再需要手改。
4. 首次在各站点打开页面时，DB 会自动从旧库迁移到新库（见 12.8），无需手动操作。

### 12.2 支持的站点

| 站点 | 说明 |
| --- | --- |
| `javdb.com` | 基地自带，功能最全 |
| `www.javbus.com`（含镜像域名） | 基地自带 |
| `javday.app` / `jav321.com` / `javranking.cc` / `fd2ppv.cc` / `fc2db.net` | 五新站，经 Shim 接入，列表/详情均可用 |
| `sukebei.nyaa.si` | 第 6 站，支持六态 + 发行日期 + 三列批量复制 |
| `onejav.com` / `www.onejav.com` | **V2.7.2 纳入（`SITE_ADAPTERS` 第 8 项，`:294-301`，用户 `m01098`「onejav 纳入，按钮位置同意」）**：Bulma 站点，无 `<header>`，导航是 `nav.navbar.is-fixed`，故 `navSelector:'nav.navbar.is-fixed .navbar-end'`、按钮 append 到搜索框所在的右端组。`boxSelector`/`itemSelector` 均为 `div.card.mb-3`（**父级 `div.container` 同时装着 `nav.breadcrumb.box`，不能当容器选择器**）；`coverImgSelector:'img.image'`；`nextPageSelector:'a.pagination-next'`；`cardCarNum`/`detailCarNum` 取 `h5.title a` 文本过 `siteExtractCode`（`FC2PPV5008078` → `FC2-PPV-5008078`、`START667`/`300MIUM1442` 直接可用）；`tagSel`/`toolBoxAnchor` 均为 `div.tags`；`detailBtnAnchor:'h5.title'`；`extraPlugins:['CoverButtonPlugin']`。**实测该站详情页 `magnet:` 出现 0 次、只有 `.torrent` 直链，故不注册磁力类插件**（选型表 `[ONEJAV-B2]`/`[ONEJAV-D2]` 与之矛盾，已提请用户复核）。选择器取自 `_参考资料/网站抓取/onejav` 19 份真实 HTML。 |
| `avbase.net` / `www.avbase.net` | **V2.7.1 建成样板站（`SITE_ADAPTERS` 第 7 项，`:263-269`）**：V2.7.0 先加 `@match` 让它可启用（`:23-24`），V2.7.1 正式建 adapter 纳入 `isNewSite`，由此自动获得 `isNewSite` 分支的那 10 个插件（含 `SettingPlugin`/`HistoryPlugin`/`ListPagePlugin`/`DetailPagePlugin` 等），并注入 `avbaseEntryStyle`（按钮 36px 高/8px 圆角，与该站原生 `size-9` 検索键同尺寸）+ `navPrepend:true`（按钮 prepend 到 header 右侧 flex 操作组、検索键之前，与之同行垂直居中）。选择器全部来自 `_参考资料/网站抓取/avbase` 真机 HTML：`itemSelector` 是 `div[class*="bg-background"][class*="rounded-lg"][class*="overflow-hidden"]`（**不是 `.bg-card`**）、`detailCarNum` 优先「名寄せID」`span.font-mono.text-foreground > span:last-child`、分页参数 `page`。**排序（A4/A5）与用户评论（B6）按用户 `m00930` 拍板排除**；其余功能按选型表 §4.4 后续批次补。 |
| `javlibrary.com` / `jinjier.art` / `fc2cmadb.com` / `manko.fun` / `sehuatang.net` / `u3c3.com` / `u9a9.com` | **A 组轻量站（批次 3-1，13 项决策 #12；V2.7.1 起 7 站，`v.anxia.com` 已按用户 `m01098` 删除、站点已下线（2026-12 确认）**：接 #1 轻量链路——页面正文里识别出的番号就地变成可点链接、六态牌子跟在番号后、左键主站 / Shift 次站 / Ctrl 当前页 / 右键复制番号。**V2.7.1 起补底线入口**：`SettingPlugin` + `HistoryPlugin` 两插件注册，设置/鉴定记录按钮按 `JV_LIGHT_SITE_NAV_SEL` 挂到各站导航（映射为空的 `fc2cmadb.com` / `manko.fun` 走右上角悬浮兜底）。**仍不进 `SITE_ADAPTERS`**：没有卡片结构、没有六态单键、没有发行日期；也**不注册任何 T1/T2 插件**（其锚点是 javdb/javbus 硬编码，跨站注册必崩）。fc2 类站点以更名后的 `fc2cmadb.com` 为准（JEL 配置里写的旧名 `fc2ppvdb.com` 已废弃作废）。 |

> A 组轻量站默认不显示 `clog` 控制台面板（`clog` 主要在 javdb / javbus / 新站初始化）。**V2.7.1 起 clog 创建门禁已放开到 `isLightSite`**，但轻量站插件（Setting/History）内部一律走 `jvClogCall()` 安全包装（`typeof clog !== "undefined" && clog` 判空，永不抛），故即使 clog 未就绪也不会打断启动链路。
>
> **A 组真机实测（2026-11-26，R-19/R-20/R-21 后）**：8 域中 **6 域可验、2 域不可验** —— `v.anxia.com` 站点已下线（2026-12 确认；DNS 已不存在，**V2.7.1 已按用户 `m01098` 整体删除**），`javlibrary.com` 被 Cloudflare 人机验证拦（`Ray ID` 页面）。可验 6 域里 **`u3c3.com` 通过**（搜索页 42 个番号就地升级为链接、不套娃、原跳转保留，截图为证）；`manko.fun` / `jinjier.art` / `sehuatang.net` 版块页的番号文本原本全部落在 `<a>` 内，R-19 修复后进入就地升级分支；`sehuatang.net` 首页有 1 处误判（页脚时间戳 `at 2026` → `AT-2026`），属 `jvExtractCarCode` 对「英文单词 + 年份」的固有宽容度，暂无通用规避；`fc2cmadb.com` 列表标题里没有标准 `FC2-PPV-xxxxxxx` 形态，番号识别天然为零（不是脚本缺陷）。**A 组识别率未做达标考核**，只做到「能出链」。
>
> **A 组设置来源（R-21 起）**：A 组 8 域是独立 origin，`forage` 的 IndexedDB 与主站隔离，故设置通过 GM 跨站镜像 `jv_sync_setting` 补入（`getSetting()` 仅在本域为空时拉取，主站有设置时永不覆盖）。因此 **A 组首次访问会自动继承主站的 EMBY 配置与配色**；但历史六态（`car_list` 43109 条）不随镜像搬运，仍显示 `⚪`。
>
> B 组 `missav.com` 按 058 §1J.2 属「后期全功能」，**本轮只登记、未实施**（`@match` 未加）；`115.com` 按 #9 维持现状不补。`www.avbase.net` 原在「只登记未实施」之列，V2.7.0 加 `@match` 纳入启用，**V2.7.1 已建成样板站**（见上表）。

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
| `ss` | 还原为纯文本（拆掉已渲染的链接，收回渲染门禁；再按 `ee` 可重新渲染） |
| `ww` | 复制番号 |
| `aa` | 复制磁力 |
| `qq` | 复制 Ed2k |
| `zz` | **复制番号+日期+磁链三列（仅 Sukebei，批次 3-2 / #13）** |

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

两个开关职责不同（批次 3-3 / #8 已把 tip 标清）：

| 开关 | 管什么 |
| --- | --- |
| **📅 发行日期查询(AVBase)**（默认关） | **查询总开关**。打开后才会真的去 AVBase 查、才会在番号后显示 `📅 YYYY-MM-DD (AVBase)` 徽标；关掉则完全不出徽标、也不发任何请求。 |
| **💾 发行日期缓存**（默认开） | **缓存开关**。只决定查到的日期要不要存起来复用（键 `jv_release_date_cache`）：打开时同一番号只查一次；关掉则每次刷新都重新实时查 AVBase，比较费请求。**它不影响「要不要查」**，那只由上面那个开关决定。 |

1. 在 **Sukebei** 列表页，设置面板勾 **📅 发行日期查询(AVBase)**（默认关）。
2. 列表加载后按番号（含变体）查 avbase，命中后在番号后显示 `📅 YYYY-MM-DD (AVBase)`。
3. 查不到不显示、不影响其他功能。首次请求 avbase 会弹 TM 跨域确认，点"允许"；开启缓存时结果会存进 `localStorage` 的 `jv_release_date_cache`。

### 12.7.1 三列批量复制（仅 Sukebei，`zz`）

1. 在 **Sukebei** 列表页，先勾选想复制的行（**不勾选则复制全表**）。
2. 连按两次 `z`（或到 ⌨️快捷键页把 `comboCopyTripleHotKey` 改成任意两键）。
3. 剪贴板得到多条记录，每条三列 TAB 分隔、换行分记录：

```
ABP-340	2019-05-17	magnet:?xt=urn:btih:…
SSIS-001	2020-01-02	magnet:?xt=urn:btih:…
```

- **番号列**用脚本自己的番号识别（会剥掉 `[LTX无码破坏]` 这类方括号噪声），识别失败写 `未知`。
- **日期列**读上面「发行日期」的缓存；没查过/查不到写 `未知`。想拿到日期，需要先打开「📅 发行日期查询」并让页面查一遍。
- 一行多条磁链会**逐条展开**成多行。
- 只在 Sukebei 生效；其它站点按 `zz` 只提示「三列复制仅在 Sukebei 生效」，不改动剪贴板。
- 与 `aa`（复制磁力，只复制页面上第一条）、`qq`（复制 Ed2k）、`ww`（复制番号）互不影响。

### 12.8 DB 迁移怎么触发与核对

1. **自动触发**：装新版后到 `sukebei` / `javdb` / `javbus` **各域名各打开一次页面**（迁移标记按源隔离，每站各迁一次）。
2. 判定规则：仅"新库空 + 旧库有数据 + 未标记"才搬；新库有任何数据就跳过（不覆盖）；已标记跳过。
3. **核对**：迁移后到历史鉴定表核对收藏演员 / 番号标记 / 黑名单数量与迁移前一致（日志里有写入与复核计数）。
4. **回退**：旧库 `JAV-JHS` 完整只读保留，必要时可手动切回。

### 12.9 备份与恢复

- 设置面板「💾数据备份」可导入/导出全量 JSON、WebDAV 备份（默认坚果云）与恢复。
- **恢复是破坏性操作**（先清空再写入），操作前建议先导出一份本地备份。
- **WebDAV 只有一套配置**（批 4-1 起，058 §1H 条款1）：`服务地址` / `用户名` / `密码` 三个字段，备份目录固定 `JHS-数据备份`。原来的「第二份备份（WebDAV 2）」区已整块移除；若你此前填过第 2 套地址，那些旧值仍留在 `setting` 里（不主动清除，回滚旧版本即可再用），但新版界面不再读写。
- **定时自动备份**（批 4-2）：勾选「⏰ 启用定时自动备份」并设好「⏱ 自动备份间隔(小时)」（默认 24）后，脚本每分钟检查一次、到点自动跑一次单槽备份；自动模式全静默（成功/失败只写控制台日志，不弹遮罩、不弹红字）。上次成功时间记在 `localStorage["jhs_time_autoBackup"]`，**失败不写时间戳**，所以网络抖动后 1 分钟内会重试。
- **自动备份留 3 份、超限删最早**（批 4-3）：自动备份文件名带 `__autobak__` 前缀（形如 `__autobak__2026-11-26_04_48_45.json`），目录里超过「🗂 自动备份保留份数」（默认 3）时，脚本按时间升序删除最旧的那几份。**只删带 `__autobak__` 前缀的文件，你自己手动点的备份永远不会被自动删除**；单条删除失败只记日志、不中断其余删除、也不回滚刚做好的备份。
- **默认关闭**：`enableAutoBackup` 出厂是 `NO`——「自动删除云端文件」属于破坏性行为，需你明确勾选后才启用（见 `notes/V1.0.0/059` §批 4 风险条）。
- API 密钥、WebDAV 密码等凭据请勿写入脚本或公开文档；导出时 `getCredentialKeys()` 会把 `webDavUrl`/`webDavUsername`/`webDavPassword` 与两个历史 `*2` 键一并剔除。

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
---

## 附：2026-11-27 V2.0.7 正式发版（F 系列七项施工）

> **指纹**：`src/JAV-MultiTag-V2.user.js` = **14071 行 / 1017491 字节 / sha256 `4B95F20D59AE2C997D5FDB08D073C391D0B51B07CC8DDBCC0A335EBA89A4E1A7`**（上一版 13412 行 / 975584 字节 / `59D49FFFA4E5B199DC60A0CCDC8625C499A84CF23ED9CE91E5CE405470690737`，R-29~R-35 后）。
>
> **静态口径**：**22 门 PASS 844 / FAIL 0**，`node --check` exit=0。
> **真机口径**（profile `D:\SOFT\chrome R\Data`，TM 已装 `2.0.7`，LevelDB/TM 存储双证）：`?q=VENX` 页按 ee 后 `links=75 @341ms / first_svg=1969ms / svg=32`。

### 本版落地的七项

| 编号 | 内容 | 关键实现 |
|---|---|---|
| **F-1** | EMBY 查询走原生 fetch（不再被 GM 通道的 ~1000ms/请求拖死） | 新增 `jvEmbyIsLocalHost(host)`（127/10/192.168/172.16-31/localhost）；`jvEmbyFetchUsable` 由「https 页一律不走 fetch」改为「https 页对**私有地址**允许 fetch」——Chrome 对私有地址有混合内容豁免，实测 6ms/200/cors |
| **F-2** | EMBY 查询结果进程内缓存 | `JV_EMBY_CACHE_TTL = 10 分钟`；`window.__jvEmbyCache`（`jvEmbyCacheStore/Key/Get/Set/Clear`）；键含 root+seg+token+term；只缓存有效响应；`jvResetXhrAuth` 同步清空 |
| **F-3** | 两条可见链接补标路径合并 + in-flight 去重 | `window.__jvEmbyInflight`；`jvEmbyGetTerm` 读缓存 → 查 in-flight → 建 task；新增 `jvEmbyVisibleRefresh()` 替换 `jvRescan` 尾部两个 setTimeout |
| **F-4** | 提取层认得出 1~4 位数字前缀 | 新增 `JV_CODE_SEG`/`JV_CODE_PREFIX_RE`/`JV_CODE_LOOSE_RE`/`JV_CODE_NOISE_RE`/`jvCodeSegAccept`；`siteExtractCode` 与 `jvExtractCarCode` 兜底共用；画质标签黑名单（`[H265 1080p]` 不再被拆成 `H-265`） |
| **F-5** | EMBY 查询词多路回退 | `jvEmbySearchTerms(code)` 返回候选数组（完整形态 → 去前缀形态 → 紧凑）；`jvEmbyGet` 逐个查、命中即停；照抄 MediaTool `search_variants` |
| **F-7** | 归一 key 口径统一 + 面板版本号动态 | `jvCarCodeKey` 下划线当分隔符 + 补全前缀字母段归一（`INST`/`INSTV` → 同 key）；新增 `jvScriptVersion()` 读 `GM_info.script.version`，面板 footer 与日志头改动态 |
| **F-10** | 「查重命中批量标为已下载」加覆盖保护 | 新增共用函数 `jvFilterOverwritable(codes, carList)`（`JV_OVERWRITE_PROTECTED = ["filter","hasWatch"]`，用 `jvCarCodeKey` 建索引）；`markDupHasDown` 写库前过滤，全受保护时提前 return |

### 本版未做（仍挂账）

- **F-6**：`_handleSingleCar` 番号比较接入 `jvCarCodeKey`（须先做 43 组存量重复合并迁移，风险中）。
- **F-8 + F-9**：新增「全库同步 EMBY 入库状态」按钮 + 预览确认（实测 6.4 秒 / 105248 条，方案见 `notes/V1.0.0/062` §5.9.1）。
- **F-11**：磁力搜索 / 字幕（迅雷）/ 字幕（SubTitleCat）三个搜索按钮**未做番号归一化**（见下节）。

### F-11 待办详情（用户 m05509 提出，只查未改）

| 入口 | 现状 | 实测后果 |
|---|---|---|
| 磁力搜索（`createMagnetHub`） | `keyword.replace("FC2-","")` 后原样塞进 U9A9/U3C3/Sukebei 三个引擎 URL，**无归一化、无多形态回退** | sukebei 上 `300MIUM-1410` 有 3 条、`MIUM-1410` **0 条**；本地库 43144 条里裸形态 38919 条 → 绝大多数点击发出搜不到的裸形态 |
| 字幕（迅雷）`searchXunLeiSubtitle` | 原样拼 `name=${carNum2}`，无 `encodeURIComponent` | 域名 `api-shoulei-ssl.xunlei.com` 本机不可达，**未实测** |
| 字幕（SubTitleCat） | 原样拼 `search=${carNum2}`（无 encode）→ 页面内按 `includes(keyword)` 本地过滤 | `300MIUM-689` 服务端返 120 行、本地过滤 **0** 命中 → 直接弹「该番号无字幕!」 |

修改方向：抽 `jvSearchTerms(code)` 复用 `jvCarCodeVariants` + FC2 三形态；三个入口统一先 `encodeURIComponent`，磁力搜索按「完整→裸→紧凑」逐个查命中即停，SubTitleCat 本地比较改按 `jvCarCodeKey`。

---

## 附录 B · V2.5.4 缺陷修复：EMBY 查重命中判定改用归一 key

> 授权：用户 `m00563`「好的按照你的意见来吧，同意施工。」｜施工记录：`notes/V0.01/075`｜缺陷首报：用户 `m00002`

### B.1 缺陷是什么

用户报告「六态标识功能做到了番号归一，但 emby 查重功能好像没有」。取证结论：**属实**，而且不止漏检一面。

| 编号 | 位置（旧版行号） | 现象 | 后果 |
|---|---|---|---|
| D1 | `jvEmbySearchTerms`（`:3925`） | 是「形态回退」不是归一，候选永远是手写形态（完整前缀 / 裸形态） | 形态猜不中即判无；`notes/V1.0.0/062` §2.6 实测 EMBY 库裸形态 38919 条、带数字前缀仅 1 条 `91CM-248`，而站点是完整前缀 → **形态不可枚举** |
| D2 | `jvEmbyHit`（`:3975`） | 只判 `resp.Items.length > 0`，而 `searchTerm` 是模糊匹配 | `MIUM-1` 能命中 `MIUM-1400` → **误点亮绿菱形** |
| D5 | `jvCheckEmbyItemRaw`（`:4212`） | 盲取 `Items[0]` | 点绿菱形进去是**别人的条目** |
| D6 | `filterMovieList`（V2.5.3 时 `:10538`/`:10662`/`:10810`，改后 `:10596`/`:10662`/`:10810`） | 六态 Set 用 `.toLowerCase()` 建、按 `.toLowerCase()` 查 | 六态与查重**两套归一规则并行** |
| D7 | `docs/技术债与待办.md` / 本文 §5.B.19 | 文档从未把 EMBY 查重描述为归一化查询 | 全员误以为「番号归一化已完成」 |

历史脉络：`notes/V1.0.0/062` §2.6 早在 F-5 阶段就实测出「EMBY 库 = 裸形态、站点 = 完整前缀」的口径错配，但当时只补了 1 条候选词就收工 —— 属**已知问题、部分修补**，不是新发现。

### B.2 修法（只改判定层，不改请求数）

`src/JAV-MultiTag-V2.user.js:3978-4025` 新增四函数，紧跟原 `jvEmbyHit`（当时其"有无条目"语义**保留不动**并有静态门硬断言；**2.9.14 已作为零调用符号删除**（124 C-3），三处消费点全部走 `jvEmbyHitFor`，`verify_emby_dup` 的导出表与断言已同步改为 `jvEmbyHitFor`——本段为历史脉络，现状以 `verify_dead_code` 门为准）：

| 函数 | 职责 |
|---|---|
| `jvEmbyCodeKey(x)` | 取 `window.__jvCarCode.key`；不可用时回落「去非字母数字 + 大写」 |
| `jvEmbyNameKey(name)` | 对 `Items[].Name` 跑 `window.__jvCarCode.extract` 再取 key；提不出番号返回 `""` |
| `jvEmbyPickItem(code, resp)` | 遍历条目按 key **全等**挑出本片；同时记住第一个"提不出番号"的条目作 `loose` 兜底 |
| `jvEmbyHitFor(code, resp)` | `!!jvEmbyPickItem(code, resp)` |

三处消费点切换：`jvEmbyGet`（`:4236`）候选循环命中判据、`jvCheckEmby`（`:4251`）返回值、`jvCheckEmbyItemRaw`（`:4277`）条目选取。`jvEmbyQuery`（`:3958`，`limit` 在 `:3965`）`limit: 2` → `10`（判定层变严后 2 条窗口会截断真命中；通道成本按**请求数**固定 ~1000ms、与响应体大小无关，故不增耗时）。

六态侧三处切 key：`carNumSets` 建集（`:10596`）、逐卡 `.has()`（`:10662` 新增 `codeKey`，`:10664` 消费）、轮末自愈扫描（`:10810`）。`lowerCarNum` 保留，供 `foundKeyword` 的 `startsWith` 用，行为不变。

**为什么选判定层而不是加候选词**：
1. 只有判定层同时治漏检**与**误报；加候选词本质是继续猜形态，而形态不可枚举。
2. 加候选词会翻倍请求（`jvCarCodeVariants` 一次产四种形态 → 未命中即 4 条，把 V2.5.2 刚做的 108→54 打回去）；判定层请求数不变。
3. 与全库同步 `jvEmbyBuildFullIndex`（`:4706`）同口径（已是 extract→key→Map），将来上全库索引时判定代码一行不改。
4. 顺带消除 D5/D6 的分叉。

### B.3 兼容设计（关键）

静态门沙箱的 `window.__jvCarCode` 仅注入 `key`、**无 `extract`**（`tests/verify_emby_dup.js:24`）。此时 `jvEmbyNameKey` 恒返回 `""` → 全部条目落入 `loose` → **退回旧语义**，故既有门禁断言无需改。真实运行时 `extract` 由 `:3421` 的 `window.__jvCarCode` 导出，走精确判定。

### B.4 门禁与验证

- `tests/verify_emby_dup.js`：PASS 101 → **118**。新增「V2.5.4 归一判定层」整段 18 条（无 extract 退回旧语义 3 / 跨形态漏检修复 3 / 误报修复 3 / 多条目挑对 2 / 全不相干 / 空 Name 保守放行 / 端到端 4）；`query.limit` 期望值 2 → 10；导出表补四函数。
- **踩坑**：该门 mock 的 `key` 原先是"去非字母数字并大写"，与真实 `jvCarCodeKeyRaw` 的**剥数字前缀**规则不同（`300MIUM-689` 与 `MIUM-689` 的 key 不相等），不改 mock 则新增断言假失败。必须让 mock 复现真实规则。
- 全量：`node --check` exit=0；25 道静态门 pass=25 fail=0。
- 指纹：17291 行 / 1052216 字节 / 纯 LF / sha256 `07668A1B…AD19`（对照 V2.5.3 净增 3496 字节）。
- **实机验证：未验**（跨形态命中与误报消除需接入真实 EMBY 复核）。

**5.B.33 V2.8.0 多站点四层缺陷修复（用户 `m00014` 取证令 / `m00993`「同意你的意见，同意施工」）**
- **做什么**：按 `docs/已作废规范/V2.8.0-多站点缺陷总账与升级计划.md` 的 ①~⑮ 缺陷与约束 A/B，分四层修多站点链路——层1 番号识别 → 层2 六态挂载 → 层3 列表卡片样式 → 层4 面板与入口。顺序不可调换：识别不出番号则链接化/六态全无从谈起。
- **为什么分四层**：四层是**能力链**而非模块划分。层1 决定「有没有番号」，层2 决定「番号旁边有没有状态」，层3 决定「有状态但看不看得见」，层4 决定「看得见但入不进/长得不对」。跨层混做的后果是修一处、坏一处（例如先修层3 的解裁切，若层1 仍识别不出番号，被解裁切的容器里根本没有我们的节点，白改）。
- **层1 番号识别**（`src:220-221` `JV_DIGIT_CODE_SRC`/`jvDigitCodeAccept`；`src:2807` `jvTitleCodeRe`）
  - 真因：fc2db.net 列表卡番号是 `div.p-3 > div.text-xs.text-text-sub` 里的裸数字 `5010278`，fd2ppv 是 `h3 > a` 里的裸数字 `5012513`；原识别层要求「字母前缀+数字后缀」双段，纯数字与 `123ABC-456` 变体一律被挡。
  - 修法：新增数字前缀白名单正则 `JV_DIGIT_CODE_SRC` 与判定 `jvDigitCodeAccept(v)`（层1 前只认字母开头）；`jvTitleCodeRe` 增加 FC2 尾巴通道——`/^FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{6,8})$/i` 命中时生成 `(?<![0-9])数字(?![0-9])`，只要求裸数字边界，这样 `FC2PPV5008078`（onejav 无连字符形态）与 `FC2-PPV-5010278` 都能在页面文本里切出番号。
  - 边界：只放宽「能不能认」，不动 `jvCarCodeKey` 归一规则（归一仍是 `fc2-<digits>`），因此状态表/EMBY 匹配口径零变化。
- **层2 六态挂载**（`src:2608` `jvStateIcon`；`src:2849-2927` 快照三函数；`src:2938` `jvWrapTitleCode`；`src:3123` `jvLinkifyLightTextNode`；`src:3290` `jvRefreshLocalIcons`；`src:3514` `jvInjectCard`）
  - 真因一（无状态显示空圈）：`jvStateIcon` 原实现 `return JV_STATE_ICONS[status] || "⚪"`，凡无状态一律挂白圈，用户认定为噪声（决策 D-1）。改为 `|| ""`；`jvMountStateIcon` 第一行 `if (!icon) return null;` 本就「属性为空不挂 DOM」，故一行改动全站生效，`JV_STATE_ICON_CHARS` 仍保留 ⚪ 用于剥历史脏串。
  - 真因二（轻量站六态永远空）：`src:18172-18175` 轻量站只注册 `SettingPlugin`/`HistoryPlugin`，**没有 ListPagePlugin ⇒ doFilter 永不执行 ⇒ `window.__jvStatusMap` 恒空**。修法不是往轻量站塞插件（095 明令不改注册矩阵，且 ListPagePlugin 的 `getSelector()` 在轻量站必抛错），而是新增**只读状态快照** `jvBuildStatusSnapshot()`：一次 `storageManager.getCarListRO()`（只读、不走 `getCarList()` 的整库深拷贝）+ 与 doFilter 完全同口径的 `jvCarCodeKey(item.carNum)` reduce 出 6 个 Set；`jvStatusSnapshotGet(code)` 按 `JV_STATUS_MERGE_ORDER`（filter→hasWatch→hasDown→favorite→waitDown→noRes）查表；`jvRefreshGlobalStatus()` 在快照就绪后回补已渲染链接。**Set 一次构建、整页复用**（决策 D-6 的硬要求），文本链是同步 TreeWalker，不可能逐条 await。
  - 真因三（新站番号落点找不到）：`jvInjectCard` 的 titleA 查找链固定 `.video-title → .photo-info → host`，javranking 番号在 `p.video-card__code > span[data-video-card-code]`、fd2ppv 在 `h3 > a`、fc2db.net 在 `.p-3`、onejav 在 `h5.title`，四处都不在链上 ⇒ 只能落到兜底胶囊，而兜底落点 `host` 是 `.video-card__badges`（封面徽标行）/`.artist-tags`（空 div），视觉错位。修法：adapter 新增**可选** `codeAnchor` 字段（纯增量，不改任何既有字段语义），`jvInjectCard` 查找链扩成 `.video-title → .photo-info → codeAnchor → host`，兜底落点改 `codeHost || host`。四站取值：fc2dbNet `.p-3` / javranking `.video-card__code` / fd2ppv `.artist-card .inner h3, .work-card .inner h3` / onejav `h5.title`。
  - 真因四（标题链接永不刷新 L 标记）：`jvRefreshLocalIcons` 选择器只有 `.jv-link[data-jv-code]`，而胶囊默认关时唯一可见载体是 `.jv-title-link` ⇒ 标题链接的本地命中配色与 L 圆点永不更新。选择器补成 `.jv-link[data-jv-code], .jv-title-link[data-jv-code]`（函数内先删旧 L 再按命中重建，天然幂等）。
  - **2-A 与 2-B 必须同批交付**：若只上快照不上去 ⚪，七个轻量站会从「什么都没有」变成「整页白圈」，比现状更杂乱。本次同批。
- **层3 列表卡片样式**（`src:3453-3481` `jvPositionMoreTools`；`src:3483-3493` `jvBindMoreToolsViewportClose`；`src:592-605` `avbaseListStyle`；`src:3499-3513` `jvUnclipStateHost`）
  - 真因一（`.more-tools` 被裁，总账 ①②⑫-4）：弹层原为 `position:absolute` + 负偏移，被卡片 `overflow:hidden` 剪掉。修法：显示时改 `position:fixed`，按触发按钮 `getBoundingClientRect()` 归位（横向贴右 `left = r.right - pw` 并夹在视口内；纵向优先上方 `r.top - ph - gap`，上方塞不下翻到下方），写完把 `right/bottom` 置 `auto`；另加 `scroll`（capture）/`resize` 关闭。老站 javdb/javbus 的 `position:absolute;bottom:33px;right:-30px` 一字未动——fixed 归位时 `right/bottom` 会被 auto 掉，语义零变化。
  - 真因二（avbase 番号宿主裁切，总账 ③ 的伴生问题）：`div[dir="rtl"]` 自带 `overflow-hidden overflow-ellipsis`，父层还有 `whitespace-nowrap overflow-hidden`，我们塞进去的六态 icon 与链接被剪。修法两层：CSS `avbaseListStyle`（仅在 `activeAdapter.id === "avbase"` 注入）对 `div[dir="rtl"]` 的 `.jv-title-link`/`.jv-link`/`.jv-state-icon` 与 `:has(...)` 宿主放开 `overflow:visible`/`text-overflow:clip`/`width:fit-content`；JS `jvUnclipStateHost(anchor)` 向上 5 层找 `dir="rtl"` 兜底内联解裁切。刻意不含 `font-size`/`line-height`（会破坏 36px 同高）。
- **层4 面板与入口**（`src:540-570` 三键五态；`src:637-640` 兜底定位；`src:663`/`src:703` `jvEntryInsertAfter`；`src:12711-12734` 面板主题隔离；`src:12829-12840` 三处 class）
  - 真因一（设置面板在深色站点上文字极淡，总账 ⑦）：面板沿用站点主题 CSS 变量，重写页面下 `color` 继承到浅色底上。修法：给面板三段加 `jv-setting-root`/`jv-setting-side`/`jv-setting-main` class 并把 `.content-panel` 钉 `background:#fff !important; color:#333 !important`；只对 `.setting-item`/`.setting-label`/`label` 钉色，**不对 span/p/h1~h6 一刀切**（会毁掉六态色块与颜色示例）。
  - 真因二（入口三键「设置」残留蓝字 / 不齐平，总账 ⑤）：站点全局 `a` 规则优先级高于本类普通声明。修法：`#jv-newsite-entry-box .jv-newsite-entry-btn` + `a.jv-newsite-entry-btn:link/:visited/:hover/:active/:focus` 五态统一 `color:#fff !important`；jav321 另加 adapter 字段 `navInsertAfter: true`，让三键 `$nav.after(boxHtml)` 而不是 append 进 `.navbar-right`（该元素本身就是 `div.btn-group`，append 进去结构非法，导致三键与 Language 不齐平）。
  - 真因三（轻量站兜底悬浮遮挡站点控件，总账 ⑫-4）：原 `top:8px; right:8px; z-index:12345678` 会盖住 manko 右上角控件。修法：新增 `JV_LIGHT_SITE_FALLBACK_POS`（hostname 后缀 → `[top,right,bottom,left]`，默认空表走内置兜底 top 40px/right 8px）+ `jvFallbackPosCss()` 拼串；z-index 降到 9990。
- **行为变化（用户可见，需真机目视）**：无状态不再显示 ⚪；七个轻量站的链接开始出现六态图标；javranking/fd2ppv 列表页番号首次可点；avbase 番号行不再被裁；`.more-tools` 弹层改为视口定位；设置面板在深色站变为白底深字；jav321 三键位置从 `.btn-group` 内挪到其后。
- **验证**：新增 4 个专用静态门 `tests/verify_v280_layer1.js`(89) / `layer2`(37) / `layer3`(25) / `layer4`(26)；全量 30 门 **TOTAL_PASS=1293 / FAIL=0**，`node --check` EXIT=0。
- **边界与坑**：①`verify_sukebei_sup_dom.js` 用 `grab()` 把 `jvWrapSupCode` 整段抽进隔离沙箱（`window = {}`，只喂 7 个桩），故 `jvWrapSupCode` 里的 `const st` **不许**接 `jvStatusSnapshotGet`——「逻辑上该查快照、形态上不许」是测试形态决定的约束，属设计内有意的未覆盖点。②写门脚本时字符串里出现反引号会触发词法错误，须用 `String.fromCharCode(96)` 拼。③`jvInjectCard` 的 `const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule) || !!force;` 整行被门 B1-3 锁死为字面锚点，层2 改造时一字未动。④`codeAnchor` 只对 `isNewSite` 生效（`isNewSite && activeAdapter && activeAdapter.codeAnchor` 显式判），javdb/javbus 分支零变化。
- **未验**：1-A 白名单在真机的误命中面、2-A 快照与首轮 `jvRescan` 的竞态观感、四站 `codeAnchor` 的实际视觉落点、javranking ⑥⑧ 与 fc2db.net ⑨ 的「半处置」口径（详情页链路未触及、显示串仍是页面原样裸数字）、manko 的 EMBY 标记（依赖 ListPagePlugin 写 `__jvEmbyItemMap`，与 2-A 是两条独立通道，本次未处置）、`:has()` 对宿主内核的依赖、onejav/jinjier/fc2cmadb 三站仍未测。
- **真机验证（2026-11-30，首次实装，仅 4 站可直连）**：判**通过** —— ⑥ javranking 列表 `.jv-title-link`=56 / `data-jv-code` 正确、层2 六态 49/56 挂 `hasDown`（7 个无状态不挂 ⚪）、⑧ javranking 详情页 `.jv-link` 胶囊可点、⑨ fc2db 列表与详情、⑩ fd2ppv 列表、层4 入口三键无遮挡 + 设置面板/鉴定记录、六态写链路 `saveCar→refresh→toast`、`ee`/`ss` 双向连击；⑦「面板文字极淡」判**不成立**（白底 `rgb(255,255,255)` + 深灰字 `rgb(51,51,51)/16px`×170）。
- **真机判不通过（待授权修）**：① **3-A 弹层**——javranking 站点 `.video-card{content-visibility:auto}`（`BaseLayout.BD3ktS7e.css`）会让 `position:fixed` 后代以该卡片为包含块**并加 paint containment 裁剪**，实测 `inView=true` 但 `hitTest 0/5`；且原夹取**缺纵向下边界**（fc2db 宿主在视口下方时同样落视口外）。四种做法 hit-test 对比后确认**只有 portal 到 `document.body` + 视口坐标 + `offsetWidth/offsetHeight`** 得 `5/5`；portal 有两条回归须一并处理（`jvCardOf` 找不到卡片、`$currentBox.find(".more-tools")` 收起失效）。② **新缺陷 P-1**——javranking `.video-card__badges{pointer-events:none}` 被 `.tool-box.jv-newsite-toolbox` 继承，56/56 全 `none`，六态与复制键**真人鼠标点不开**（`dispatchEvent` 会绕过命中测试，故此前「能开」是假象）；修法 `pointer-events:auto` 一行内联，已用 bsk 真点击闭环（`display:none→block`）。③ **层3 静态门缺口**——`tests/verify_v280_layer3.js:33-78` 用假 DOM 测夹取，测不出包含块偏移、paint containment、`pointer-events` 继承。④ fc2cmadb.com 首次基线：5 个 `.jv-title-link` **全部误识别**（`T-001`/`CP0-542`/`980PT-156`），需单独立项。⑤ fd2ppv 详情页被 Cloudflare 拦，仍未验。

**→ 上述 ①②③ 已于 V2.8.1 回补，见 5.B.34；④ fc2cmadb 误识别、⑤ fd2ppv 详情页（Cloudflare）仍未处置。**

---

**5.B.34 V2.8.1 真机取证回补两项：弹层 portal 化（3-A 复修）与徽章层点击穿透（P-1）（用户 `m01885`「你调用插件，自己安装自己测试。」/ `m02977`「同意施工。」）**

- **做什么**：V2.8.0 首次真机自测（Tampermonkey 实装，javranking / fd2ppv / fc2db / fc2cmadb 四站直连可达）抓出两条静态门测不到的缺陷，本版回补。
- **P-1：注入按钮被站点徽章层 `pointer-events:none` 掐死**
  - 真因：javranking 站点 CSS `.video-card__badges, .video-cover__badges { pointer-events: none }`（`BaseLayout.BD3ktS7e.css`）。我们的 `.tool-box` 用 `$anchor.append(boxHtml)` 塞进徽章层，`none` 沿继承链一路传下来：`.more-tools-container → .tool-box → .video-card__badges → a.video-card__cover`，`.menu-btn` 六键全不可点。
  - 证据：该站列表页 56 个 `.jv-newsite-toolbox`，`pointer-events:none` 的 **56/56（100%）**；视口内宿主 `elementFromPoint` 5 点采样命中 0/5，全落封面 `IMG`。给 `.tool-box` 临时加内联 `auto` 后立刻命中自身 `<path>`，撤销立刻回退 → 单变量对照闭环。真鼠标点击同条件验证：加 `auto` 前点不开、加后弹层 `display:none→block`。
  - 修法：新站 `.tool-box` 内联样式末尾追加 `pointer-events:auto`（`src:15744`）。只加这一层就够——`.handle` 容器加不加结果一样，`.menu-btn` 随父级解开。
  - 站别：fc2db.net（15 个宿主）/ fd2ppv.cc（24 个宿主）blocked=0，**当前只有 javranking 复现**；其余站本机网络不通未验。
- **3-A：V2.8.0 的 fixed 修法不成立，改 portal**
  - 真因一（包含块被替换）：祖先 `ARTICLE.video-card` 带 `content-visibility:auto`（站点 `.video-card{cv:auto}`），它让该元素成为 `fixed` 后代的包含块。实测宿主 `{x:715,y:97}`、代码写 `left:675px / top:125px`，渲染落在 `{x:1157,y:59}`，偏差 `(+482,-66)` **与该祖先内容框原点完全相等**（transform / contain / filter 均为 `none`）。
  - 真因二（paint containment 裁剪）：同一属性还给该元素加 paint containment（等价 `contain:paint`），把 `fixed` 后代裁在卡片盒内。隔离实验：卡片内塞一个 `position:fixed` 红块定位到卡片右外侧，`elementFromPoint` 命中 `LI` 而非该 `div`；把 `card.style.contentVisibility="visible"` 后立刻命中该 `div`。
  - 四种做法 hit-test（同一宿主、弹层内 5 点：四角内缩 3px + 中心）：A 现网 fixed `0/5`、B V2.7.4 旧 absolute `0/5`、C fixed + 探针补偿包含块原点 + 视口夹取 `0/5`、**D portal 到 `document.body` `5/5`** —— 只有 D 真正可见。
  - 真因三（纵向夹取缺下边界，独立第三条）：fc2db.net 未滚动时宿主在视口下方 302px（`y:939`、视口高 637），旧代码只夹上边界，弹层落到 `y:907`。
  - 修法（`src:3445-3571` 整段重写）：①打开时 `document.body.appendChild(pop)` 用视口坐标定位；②尺寸改用 `offsetWidth/offsetHeight`——`elastic-in` 动画期 `getBoundingClientRect()` 每帧在 `64×191 ~ 87×259` 抖动，`offset` 恒稳 `80×239`；量包含块原点也必须用探针空 `div`，直接把 pop 归零在动画期会偏 `+29/+6`；③补 `if (ph && vh && top + ph > vh - gap) top = Math.max(gap, vh - gap - ph);`；④`z-index:2147482000`（弹层已在 body 下，原 `z-index:10` 会被卡片盖住；本插件设置面板 12345689 / toast 12345679 须压过）。
  - **portal 的三个副作用（一并修）**：① `jvCardOf` 的 `closest` 链断——六态六键与 site-btn 全拿到空 box、番号为空 → 打开时记 `pop.__jvCard`，`jvCardOf` 沿祖先链读记录兜底（`src:3430-3443`）；② `$box.find(".more-tools")` 恒为空，「再点一次收起」失灵 → 新增 `jvCardOfContainer()` 从 `__jvHome` 反查（`src:3483-3497`）；③ 需要原样还回去 → `jvRestoreMoreTools()` / `jvRestoreAllMoreTools()` 按记录的父节点 + `nextSibling` 归位并清内联偏移（`src:3499-3527`），三条收起入口（点别处 / 滚动或缩放 / 执行完动作）全部改走它们（`src:15936 / 15938 / 15945 / 16000`）。
- **行为变化（用户可见）**：javranking 等带 `pointer-events:none` 徽章层的站点，六态按钮从「点不开」变为可点；带 `content-visibility` 的卡片，六态弹层从「开出来看不见」变为正常悬浮在卡片外且不被裁。
- **验证**：`node --check` EXIT=0；`tests/verify_v280_layer3.js` 25 → **40** 条（新增 A3-3b、A3-12a~A3-12i、A3-13b、P1-1~P1-4），假 DOM 补了 `offsetWidth/offsetHeight` 与 `document.body.appendChild` 桩；全量 30 门 **TOTAL_PASS=1308 / FAIL=0**、全部 EXIT=0，既有 26 门零回归。
- **边界与坑**：①「`fixed` 的包含块是视口」**不是固有性质**，而是「祖先链上没有特性容器」的推论——`content-visibility` / `transform` / `filter` / `contain` 任一存在就会换包含块，其中 `content-visibility` 还额外加 paint containment。②`jvRestoreAllMoreTools` 只扫 `body > .more-tools`（滚动是 capture 高频事件，不能遍历整页 100+ 弹层），且 `jvRestoreMoreTools` 首行 `if (!home) return;` 只碰自己搬过的节点，站点若也有同名 class 不会被误伤。③`.elastic-out` 用 `animation-fill-mode:forwards` 且 100% 是 `opacity:0`，节点不 `hide()` 会一直盖住卡片，故「先 hide 再归位」。④ `pointer-events` 继承只会被后代显式声明打断，靠外层样式表压不住站点内联 `none`，只能写在内联样式上。
- **未验**：2.8.1 新构建**尚未真机复装复测**。真机结论仍只到 2.8.0 旧构建——缺陷在旧构建取证，修法在新构建只有静态门守着。

---

**5.B.35 V2.9.0 用户四问汇总施工：热键泄漏 / 设置语义 / 站点动作快捷键 / sukebei 布局（用户 `m04849`「不急，还有几个问题，用户一次性说完。你先逐个登记，然后汇总到一起再修。」/ `m05312`「好的，同意你的计划，同意施工。请尽快完成。时间紧急。」）**

- **做什么**：真机连报的五个问题（R-1 设置开关语义反向、R-2 sukebei 三键位置、R-3 行内图标撑高行、R-4 详情页四快捷键与磁链弹窗关不掉、R-5 列表页悬停操作）连同施工中发现的 P-0 热键泄漏，一次性施工。计划见 `docs/已作废规范/V2.9.0-R1R5汇总登记表与施工计划.md`。
- **P-0：热键作用域泄漏（先修，否则新键叠加在泄漏监听上）**
  - 真因：`DetailPageButtonPlugin.bindHotkey()` 内 `const registerHotkey = (key, handler) => { HotkeyManager.registerHotkey(key, (event => {...})) }` 丢弃了返回 id，从不进 `__jvHotkeyScopes`；`jvRebindHotkeys()` 先 `jvUnregisterScope("detail")` 注销的是一个空数组，再挂一整套新监听 ⇒ 每保存一次快捷键就多一套，只增不减；`HotkeyManager.recordHotkey` 用 `Math.random().toString(36).substr(2)` 生成 id 且无去重，`handleKeydown` 遍历整张 `registerHotKeyMap` ⇒ 同键被触发 N 次。
  - 修法：`src:9285` 改走 `jvHotkeyRegister("detail", key, cb)` 记账（`jvHotkeyRegister` 在 `src:2347`，会 push 进 `__jvHotkeyScopes[scope]`）。
- **R-1：设置开关语义纠偏（只改文案，不动判定）**
  - 真因：JSON 键全为 `showXxxItem`（语义＝「显示这一类」），面板却把三条写成动词「屏蔽单番号 / 屏蔽演员 / 屏蔽关键词」，整组还挂在标题「显示已鉴定内容」下。判定行 `src:11673` 是 `settings.showFilterItem === NO && isFiltered` 之类 ⇒ **不勾选才隐藏**，与用户直觉相反。用户 `m04831`：「打开按钮后应该实现屏蔽单番号。但实际上是不启用开关，才是屏蔽单番号。」
  - 为什么反转判定而不是照直觉改：键名与判定式来自基底 `_参考资料/JAV-JHS/src/JAV-JHS.user.js`（`:6212` 同一条件），反转会让所有老用户已存设置集体反向，且与基底分叉。
  - 修法：组标题改「已鉴定内容显示（勾选 = 显示该类卡片，取消 = 命中即隐藏）:」；三个 label 改「显示被屏蔽的单番号 / 显示被屏蔽的演员 / 显示被屏蔽的关键词」。`id`（`showFilterItem` / `showFilterActorItem` / `showFilterKeywordItem`）与存储键一行未动。
  - 顺带修正：快捷键面板首行红字「单键（下方各输入框）保存后需刷新页面生效」→「保存后立即生效（无需刷新页面）」——V2.7.4 起已通过 `jvRebindHotkeys()` 免刷新重绑，旧文案是过时的。
- **R-4 + R-5：站点动作快捷键（三个共用键 + 磁链仅详情页）**
  - 键位：`jvdbWantHotKey`（想看）/ `jvdbDeleteHotKey`（删除）/ `jvdbSaveListHotKey`（存入清单）三键**详情页与列表页共用**，`jvdbMagnetHotKey`（磁链搜索）仅详情页。出厂默认一律留空，不占现役 `a`/`s`/`z`（`JV_SINGLE_HOTKEY_DEFAULTS`，`src:429`）。
  - 为什么三键共用而不再分两套：用户 `m05291`「新增的快捷键，在详情页和列表页应该能够复用，而不是做成两套，七个快捷键太浪费了。」动作层 `jvActRun(action)` 是唯一分派器，按 `window.isDetailPage` 决定走原生元素点击还是页内 fetch。
  - 详情页想看：点原生 `form.button_to[action*="/reviews/want_to_watch"] button[type="submit"]`；已标记时提示「这部已经标记过「想看」，要取消请按删除键」。
  - 详情页删除：只 `$del[0].click()`，让 Rails UJS 走完整的 `data-method="delete"` + `data-confirm="確定要刪除嗎?"` 链路（**Q-1 用户拍板＝保留站点原生确认**，不摘 `data-confirm`、不自建 confirm、不 fetch 绕过）。
  - 列表页想看/删除：列表页没有任何原生操作按钮（四份登录态列表页快照 grep `save-list-button` / `want_to_watch` / `reviews/` / `data-video-id` 全为 0），只能走接口。`POST /v/<videoId>/reviews/want_to_watch`，失败时 toast「标记失败（HTTP N）。若这部已在想看清单里，请按删除键取消」，不自动重试。删除在列表页拿不到 reviewId，回退成「切换为已想看」，由 `window.confirm` 让用户选择（代价 1 次请求）。
  - 存入清单（**Q-2 用户拍板＝只打开弹层，绝不代勾**）：详情页点原生 `#save-list-button`；列表页没有该按钮，自建 layer 浮层，`GET /users/simple_lists?vid=<vid>` 拿服务端已渲染的 `lists` HTML 塞进浮层，checkbox 的 `change` 只在**用户点击时**才 `POST /users/save_video_to_list {video_id, list_id, checked}`，失败回滚 checkbox 状态。
  - 磁链搜索三关（用户「关闭的时候必须手动点击」）：两处 `layer.open`（详情页 `src:8961-8975` 与 FC2 弹窗 `src:7692-7704`）补 `shadeClose:!0` + `end` 清理并把 index 存进 `__jvMagnetLayer`，二次按快捷键即 `layer.close` 关闭。
  - 为什么不能用 `"detail"` 作用域（施工中发现的坑）：`jvActBindHotkeys` 被详情页 `DetailPageButtonPlugin.handle()`、列表页 `ListPagePlugin.handle()`、`jvRebindHotkeys()` 三处调用，若都登记进 `"detail"` 就会同一个键挂两套监听、触发两次——「想看」是切换型动作，触发两次等于自己把自己取消。改用独立作用域 `"jvact"` + 进门先 `jvUnregisterScope("jvact")` 自注销，才同时满足「三处调用」与「只触发一次」。
  - 为什么列表页注册不能放进 `bindListPageHotKey()`：那个方法在 `if (!jvImageHotkeyOn(settingObj)) return;` 处早退，「列表页启用快捷键」开关一关，站点动作键会被封面六态键开关连坐失效。改在 `ListPagePlugin.handle()` 里单独登记。
  - 性能：`jvActBindHover()` 只用 document 级 capture `mouseover`/`mouseout` 记一个卡片引用进 `window.__jvHoverCard`，悬停期零网络、零 DOM 插入、不调 `getBoundingClientRect()`；只有按键时才发 1 次请求。请求走页内 `fetch` + `X-CSRF-Token` + `credentials:'same-origin'`，用浏览器自身出口，不引入新的网络路径。
- **R-2：sukebei 三键从表格框里挪出来，与入口三键合并成一条**
  - 真因：列表三键由 `createMenuBtn` 的 `isNewSite` 分支（`src:11053-11065`）生成，锚点是 `$(activeAdapter.selectors.boxSelector).first()`；sukebei 的 `boxSelector` 是 `.torrent-list tbody`（`src:330`），`before()` 插在 tbody 前的节点会被浏览器提升进 `<table>` 渲染 —— 于是三键钻进表格框、与列头 `Category / Name` 重叠。
  - 搜索框下移的真因：sukebei 的 `navSelector` 是 `.navbar-header`（`src:335`），入口三键 append 进导航；`sukebeiStyle`（`src:509`）给 `#jv-newsite-entry-box` 加了 `padding-top/bottom:11px !important`，撑高了整行导航。
  - 修法：adapter 新增 `listBtnsInline: !0` 开关（只在 sukebei 打开）；新增 `jvMergedBarSlot(slotId)` 在 `.torrent-list` 表格正上方建一条 `#jv-sukebei-merged-bar`（三段槽位：入口区 / 竖分隔线 / 列表按钮区），`jvEnsureNewSiteEntries()` 与列表三键都优先落进槽位 ⇒ 六个按钮平行一行、顺序「设置 鉴定记录 识图 ｜ 打开待鉴定 打开已收藏 演员黑名单」；padding 改 margin 居中，搜索框复位。
  - 为什么不写死坐标：站点宽度变化、换行、缩放都会让绝对定位失效；用真实 DOM 槽位让 flex 自己排。
- **R-3：行内两个图标按钮改 absolute 悬浮，颜色由浅蓝改深绿/深蓝**
  - 真因：`.jv-newsite-toolbox` 是流内 `display:flex`（`src:15744`），sukebei 没有 `toolBoxAnchor` ⇒ 锚点退化到 `tagSel` 的 `td:nth-child(2)`（`src:15741`），两个 24px 图标换行把 `<tr>` 撑高约 30px；`opacity:.45` 配 `initCss` 的 `.tool-box svg path{fill: blue;}` 压日文标题看不清（用户：「外文绝大部分时间是看不懂的，悬浮的话遮挡一部分也没有什么问题，但是图表的颜色不能是浅色的了」）。
  - 修法：`sukebeiStyle` 里 `.torrent-list tbody tr td:nth-child(2) .jv-newsite-toolbox { position:absolute; right:0; top:2px }`（该 `td` 已在同一份样式里设了 `position:relative` 当定位上下文）脱离流内 ⇒ 行高复原；`opacity:1`；鉴定处理 `#1b7f4d`（深绿）、复制 `#1f63a8`（深蓝），配 `filter: drop-shadow(0 0 2px #fff)` 白描边保证压在任意底色上都可辨；给 `a[href^="/view/"]` 补 `padding-right:60px` 让标题不被图标压住。
  - 为什么不担心弹层被裁：V2.8.1 已把 `.more-tools` portal 到 `document.body`，absolute 化不会连带裁掉六态菜单。
- **行为变化（用户可见）**：设置面板「屏蔽」三条变成「显示被屏蔽的…」，勾选＝显示、取消＝隐藏，与直觉一致；快捷键面板多出「🎯 站点动作」四个输入框；javdb 详情页与列表页悬停封面后按快捷键即可想看/删除/存入清单；磁链弹窗点遮罩、按 Esc、再按一次快捷键都能关；sukebei 六个按钮并排一行、搜索框回到原来位置、行内两个图标不再撑高行。
- **验证**：`node --check` EXIT=0；新增 5 门 `verify_v290_hotkey_scope.js` 15 条 / `verify_v290_settings_copy.js` 16 条 / `verify_v290_detail_hotkeys.js` 22 条 / `verify_v290_sukebei_layout.js` 18 条 / `verify_v290_list_hover.js` 19 条，合计 90 条；**全量 35 门 TOTAL_PASS=1398 / TOTAL_FAIL=0**（基线 30 门 1308 条零回归）。
- **边界与坑**：① 写门时 `>屏蔽单番号<` 全局搜会误伤日志统计表里的同名列，必须先切出设置面板段落再查；② 数调用点用 `countOf` 会把函数定义那一次也算进去；③ 列表页的 `jvActBindHotkeys` 调用位置必须在 `bindListPageHotKey()` 之外，否则被封面六态键开关连坐；④ 新键**绝不能**进 `JV_SINGLE_HOTKEY_DEFAULTS` / `JV_IMAGE_HOTKEY_KEYS`，否则会抢占现役 `a`/`s`/`z` 的让位逻辑。
- **未验**：2.9.0 新构建尚未真机复装复测。四个快捷键在真实 javdb 登录态下的端到端行为、`GET /users/simple_lists` 返回 HTML 的实际结构、sukebei 合并条在真实窄屏下的换行表现，均只有静态门守着。


**5.B.36 V2.9.1 工程加固：@require 懒加载 / EMBY 地址自动探测（用户 `m05786` 提诉求 / `m06102`「翻译功能先不动了，记录下这个问题。然后其他部分同意施工。」）**

- **触发**：用户 `m05786` 要求把优化清单落成文档，并问 EMBY 地址能否自动填（只要地址不要 apiKey，因为笔记本常换网络）。清单落成 `notes/V2.9.0/099-…优化候选与EMBY地址议案.md`，本次只施工其中两条：T-A1 与 T-C1。
- **T-A1 是什么**：Tampermonkey 的 `@require` 固定在脚本注入前全部同步拉取（已实读 `background.js` 615157 字节，运行期无任何延迟注入接口），而 tabulator / blueimp-md5 / toastify-js / viewerjs 四个库多数页面根本用不到，等于每开一页白吃 4 次 CDN RTT。改为删这四条 `@require`，脚本内按需注入。
- **为什么只删四条**：`layer` 在脚本顶格被同步取 `layer.close` / `layer.open` 做包装（`:19060` 起），`localforage` 在 `StorageManager` 构造函数体内 `createInstance`（`:1123`、`:1130`），且 `new StorageManager` 本身也是注入期同步——这两条一动就 ReferenceError。greasyfork GM_xhr 补丁与 jquery 同理必须留。
- **加载器实现**（`src:1748` 起约 90 行）：`JV_LAZY_LIBS` 登记四个库的 CDN 地址与全局名；`jvLazyLibReady(name)` 判 `window[globalName]`；`jvLazyLibViaScript(meta)` 建 `<script>` + `onload`/`onerror` + 8 秒自毁超时；`jvLazyLibFetchText` + `jvLazyLibViaEval` 走 GM 取源码后 `(0, eval)`；`jvLazyLib(name)` 用 `__jvLazyLibState` Map 做幂等，同库并发共享 Promise，两条通道全败时 `resolve(!1)` 而非 reject。
- **为什么必须三级回落**：实测 16 站 CSP，只有 fc2db.net 带 `script-src 'nonce-…'`，无 nonce 的动态 `<script>` 会被拦。只做一条路会让 fc2db 的表格与大图永久坏掉，而这种坏法静态门看不出来。
- **四处接线**：① `buildSignature` 改 async + `await jvLazyLib("md5")` 守卫（8 个调用点本来就 await，一行未改）；② `showMessage` **不能改 async**（`:11121`/`:11131` 拿到返回值后立刻调 `.closeShow()`），改为返回占位对象、库就绪后 `fireToast()` 再补真节点；③ `showImageViewer` 改 async，原 `const options = {...}, viewerInstance = ...` 一条声明拆两句防 TDZ，库缺失时清临时容器 + 提示；④ 四处 `new Tabulator(` 前各插守卫，两个 `success` 回调改 async，`openFileListDialog` 改 async 且唯一调用点补 `await`（否则 `finally { loadObj.close() }` 会早于弹层出现）。
- **T-C1 是什么**：EMBY 的 `serverUrl` 是局域网地址，换网络就变；apiKey 不随网络变，不需要自动化。新增 `serverUrlCandidates`（上限 `JV_EMBY_CAND_MAX = 5`），候选只来自两处——用户手填保存时入列、探测命中时置顶。**不做子网扫描**（099 取向 B 本次不做），UDP 7359 浏览器内不可能。
- **探测链路**：`jvEmbyProbeRoot(root, settings)` 复用现成 `jvEmbyCountAll`（`limit:1`，只认 `TotalRecordCount > 0`），异常一律吞掉返回 `false`；`jvEmbyAutoDetect(force)` 依次做并发锁 → EMBY 未开启早退 → 候选为空早退 → 非 force 时 30 分钟节流 → 按序试候选第一个命中即停 → 地址真变了才回写 → `finally` 解锁。启动尾 `setTimeout(..., 1500)` 里跑 `jvEmbyAutoDetect(!1)`，不阻塞首屏。
- **面板变化**：EMBY 服务器地址下方新增「立即重新探测 / 清空候选」两键 + 候选提示位；`loadForm` 回填候选条数提示；`saveForm` 把当次手填地址并入候选表。
- **红线遵守**：apiKey 一行未动；全不可达只 `clog.warn` 一行不刷屏；探测体只有一条 `clog.log`；地址不写日志/文件；`jvEmbyCfg` 返回体严格保持 `{root,seg,apiKey}` 三键（`tests/verify_emby_dup.js:81-83` 有深等断言，候选项塞不进去）。
- **验证**：`node --check` EXIT=0；37 门 TOTAL_PASS=1498 / FAIL=0（新增 `verify_v291_lazylib.js` 58 条、`verify_v291_emby_detect.js` 42 条）；指纹 19354 行 / 1191340 字节 / CR=0 / sha256 `63F44EC33973EAB94B7E49CB0A3FFAA22863F8ABCF01BC775AB279392C5AE355`。
- **边界与坑**：① 门里数 `showImageViewer(` 会漏掉 `window.showImageViewer =` 那句，正确数是 3 不是 4；② 断言「无 UDP 实现」不能用 `indexOf("7359")`，源码里有无关的 SVG 时间戳；③ Toastify 保持同步返回是硬约束，改 async 会静默丢 `closeShow`；④ `openFileListDialog` 少一个 `await` 就会让 loading 提前关；⑤ fc2db.net 的 CSP 回落只能真机验。
- **未验**：2.9.1 尚未真机复装复测。首屏时延收益、fc2db nonce CSP 下 GM+eval 回落是否真能跑通、换网后自动切换端到端，均只有静态门守着。

---

**5.B.38 V2.9.3 阶段1「数据正确性」：统一写口 / delta 协议 v2 / 设置 patch / 状态序统一（用户 `m00188` 拍板 Q-1~Q-6 + 五条验收门）**

- **上游**：审查方 `notes/V2.9.2/100`（3 条 P0 + 6 条 P1 + 5 项需验证）、组长 `notes/V2.9.2/102`（去重为 M-01~M-24、六个根因族 G1~G6、16 批 B1~B16、拍板点 Q-1~Q-6）、施工记录 `notes/V2.9.2/103`。
- **授权**：`m00018`/`m00019`「同意施工，按批次施工，首先做阶段0。」→ 阶段0 交付 102；`m00188` 逐条裁定并下令「完成后再停下来汇报，不进入阶段 2」。
- **B1 统一写口**：`src:888-919` 新增 `jvSerialWrite(task)` 串行队列、`__jvListRev` 单调 revision、`__jvWriteActive` 可重入位（`saveSetting` 在队列任务内还要调 `setItem_fn`，不可重入会永久自锁）。`setItem_fn`（`:921-940`）主体入队，`car_list` 写成功即 `jvBumpListRev()` 并镜像到 `window.__jvListRev`。`saveCar`（`:1305`）/`saveCarList`（`:1374`）的「读-改-写」整段入队。四处直连 `forage.setItem(car_list_key,…)` 收口：`:2789` 直接改走私有 `setItem_fn`；`:5400`/`:5462`/`:6661` 因原文被 `verify_sync_combo.js`/`verify_fullsync.js` 精确正则锁定，采用**保留原行 + 外套 `jvSerialWrite`**。`_handleSingleCar` 一行未改（GUARD-1）。
- **B2 delta 协议 v2**：协议核心必须落在 `indexOf("const JV_SYNC_DELTA_KEY")` 与 `window.__jvSyncMirror =` 之间（`:5031-5120`），因为 `verify_sync_combo.js` 把该切片整块 `new Function` 执行，引用区间外符号即 ReferenceError。新增 `JV_SYNC_PROTO_V2=2`、`JV_SYNC_TOMBSTONE_MS`（30 天）、`JV_SYNC_TOMB_KEY`、`jvRfc3339`/`jvRfc3339Ms`（**完整 RFC 3339 UTC**；不能改 `utils.getNowStr`——那是本地时间秒级且被 20+ 处 UI 共用）、`jvSyncNewOid`、墓碑七件套（`jvSyncTombPrune` **同时删墓碑 + 对应镜像状态 + 无引用缓存**）、`jvSyncMergeChange(Map)`、`jvSyncStampChanges`、`jvSyncUpdateMirror`、`jvSyncRecordFromChange`。三条通道：旧消息（无 `op`）只更新已有记录、不凭空创建；`op:'upsert'`+`record` 本地未命中则新增（墓碑期内只拒绝 `ch.t <= tomb.t`）；`op:'del'` 删记录并同样打墓碑（否则对端一条旧 upsert 立刻复活）。写端仍是全文件唯一一处 `GM_setValue(JV_SYNC_DELTA_KEY, …)`，加 `v` 字段、顶层 `changes` 与每条 `.s`/`.t` 全保留。新增 `jvSyncNotePeerVersion`（`:5041`）在对端 `v < 2` 时提示降级，一次为限。`jvSyncStartup` 改先挂监听再补读。
- **B3 设置 patch**：`JV_SYNC_SETTING_VER_KEY="setting_ver"` 与旧 `setting_ts` 并存（老数据 `inst=""`）；`jvSettingVerNewer` 先比 ts、相等再比实例 ID 字典序；`jvWriteMirrorSetting(settingObj, ver)` 由外部传入同一元组；新增 `patchSetting(partial)`（`:1762`），`saveSettingItem`（`:1787`）改走 patch；`saveSetting` 在队列内先读最新值合并再写。
- **B4 状态序**：`JV_STATUS_MERGE_ORDER`（`:2718`）改 `["filter","noRes","hasDown","hasWatch","favorite","waitDown",""]`。**字面量形态必须保留**——`verify_write_key.js` 断言精确字符串、`verify_v280_layer2.js:97` 用正则取该数组 `JSON.parse` 注入沙箱；因此 Q-3「由 `JV_STATUS_RANK` 降序生成」落地为「字面量在位 + 新增 `jvStatusMergeOrderFromRank()` 对照函数 + 静态门逐位比对」，此偏离已在施工记录 §5.2 登记。既有可见变化：`noRes` vs `hasDown` 改 noRes 胜、`hasWatch` vs `hasDown` 改 hasDown 胜。
- **界面边界说明**：备份面板（`:13924-13931`）新增两条——备份不含全库同步回滚快照 `jv_fullsync_snapshot`（Q-1）、跨站删除依赖 30 天墓碑且离线超 30 天可能带回旧记录（Q-2）。
- **坑**：① 隐藏期暂存分支里的赋值名必须是补跑体真正读的那个变量名（`__jvPendingRemoteDelta`）；曾用局部别名 `stash`，导致 `verify_cross_tab_guard.js` 的 B7/B7b/B7c/B8/B8b/B8c/B9 共 7 条同时红。② 补跑体内 `__jvSyncMirror`/`clean_cacheCarList`/`window.refresh`/`STASH = null` 必须各自独占一行——负对照变异器按「整行删」判定。③ `verify_v292_sync_protocol.js` 的沙箱切片已含 `const jvInstanceId`，注入替身时必须用 `.replace` 换值而不是再声明一次。
- **验证**：`node --check` EXIT=0；**38 门 TOTAL_PASS=1561 / FAIL=0**（新增 `verify_v292_sync_protocol.js` 69 条；`verify_write_key.js` 56→61；`verify_sync_combo.js` 仍 81；其余零回归）。指纹 19735 行 / 1214111 字节 / CR=0 / sha256 `6C7CE3548A5DF36D850329DE1261D28DB27F43D56E1E897E57A3B1C74B0D83C5`。
- **未验**：跨标签并发标注、跨站新增/删除、旧版收新 delta 的降级、设置同毫秒双写、状态序显示变化——**六项全部只有静态门，未真机验**。阶段2~4 未开工。

---

**5.B.39 V2.9.4 阶段1 返工：审查方 `m00971` 四条阻断（队列语义 / 生产链 record / 统一写口 / 设置镜像合并）**

- **触发**：审查方 `m00971`「暂不签收，B1–B3 存在静态代码即可证实的遗漏」，给出 4 条阻断 + 4 条其他 + 7 条最低验收要求，并明确「修正前不建议进入阶段2」。B4 的「字面量 + 生成函数 + 门逐位比对」形式**被明确接受**，只要求把运行时调用也切到同一生成函数。施工记录 `notes/V2.9.2/104`。
- **阻断1（队列）**：2.9.3 的 `__jvWriteActive` 覆盖整段 `await`，A 在等 IndexedDB 时它为真，第二个写请求走 `Promise.resolve().then(task)` 直接跳出队列 —— 并发覆盖并未真正解决。改法：删该布尔，改 `__jvTaskDepth`；任务内再次入队**直接抛错**（静默放行＝保留 bug，静默等待＝自锁）。拆 `jvSetItemCore(key,data,opts)` `:947`（**不入队**：四 `clean_cache*` → `forage.setItem` → revision bump + 回填 `cacheCarList` + 跨 origin ping + 可选发 delta）与公共 `setItem_fn` `:989`（入队后调 core）。`saveCar`/`saveCarList`/`saveSetting` 任务内改调 core；`updateCarInfo` `:1391`、`batchSaveBlacklistCarList` `:1611`、`removeCar` `:1519`、`batchRemoveCars` `:1541` 的整段读-改-写收进队列（审查方只点名前两个，另两处是同一条根因，不动则从删除路径复发）。
- **连带面（必须一起改）**：`car_list` 落库后发跨站 delta 原来只挂在 `setItem_fn` 外层包装（`:5726`）上。拆 core 之后，`saveCar`/`saveCarList`/`updateCarInfo` 直接调 core，本地标注就**再也不广播**了。故触发点下沉到 core（`if (!__o.noSync) jvSyncOnWrite(data)`），远端合并传 `{ noSync: true }`，避免把刚收到的 delta 原样弹回去形成回环。
- **阻断2（record）**：`jvSyncCollectChanges` `:5438` 变更分支原来只产 `{ s, t }`，而接收端 `jvApplyDeltaToList` 硬要求 `ch.op === 'upsert' && ch.record` ⇒ 新增分支永远进不去，新增收藏跨站必丢。现按本条记录生成完整 `record`（`carNum/url/names/status/createDate/updateDate/publishTime[+starId]`），`{s,t}` 原样保留供旧版消费。**必须在 collect 而非 stamp**：stamp 只拿得到 `changes`，已无完整记录可拷。
- **阻断3（统一写口）**：新增 `jvReplaceCarListCore(list, opts)` `:980`（校验数组 → `jvSetItemCore` → 可选清缓存），`jvSyncOnRemote` `:5608` 与 `jvSyncApplyPending` `:5657` 用 `noSync`，`jvApplyFullSyncPlan` `:6908` 正常发 delta。**跨 origin 失效**：新增 GM 键 `jv_sync_cache_ping` + `jvPingCacheInvalidate()` `:928`，每次 car_list 落库写 `{from, rev, ts}`；`jvSyncStartup` 加 `GM_addValueChangeListener`，`from !== jvInstanceId` 时清本标签缓存。两个远端合并函数还在 `getCarList()` **之前**先 `cacheCarList = null` —— 即使 ping 时序没赶上，也不会在旧表上合并后整表覆盖。
- **阻断4（设置镜像）**：`patchSetting` `:1888` 写镜像前**重读最新镜像**并逐键合并（纯函数 `jvMergeSettingForPatch` `:1048`：镜像键优先、本域独有键补齐），同键冲突 `jvWarn` 明示「本次保存以本页为准」；注释明写 **GM get → set 不是 CAS**，只收窄窗口不宣称根因消除。`getSetting` 改为「已缓存也做一次同步 GM 版本探测，镜像严格更新才重读 IDB」——保住 V2.5.1 hot path（`filterMovieList` 每卡一次 `getSetting("translateTitle")` 不碰 IndexedDB），又能补救已缓存旧对象的活动标签。
- **附带两处**：① 墓碑 `jvSyncTombSave` 写回前重读 GM 现行墓碑取并集（同 key 取更新者）+ `__jvSyncTombPruned` 防刚清理的 key 被旧副本并回；② `jvStatusMergeOrderRuntime()` `:2889` 缓存生成序，`jvStatusMergeRank` 与 `jvStatusSnapshotGet` 查表均走生成序，字面量只兜底。
- **门**：**新增 `tests/verify_v294_rework.js` 47 条 / 8 组** —— 队列串行与重入抛错、core↔public 分层与 core 行为链、**生产链端到端**（collect→stamp→payload→apply 逐字段断言 url/names/status/createDate，且重复投递幂等、del 可删）、并发 RMW 两写都保留、统一写口与 ping 失效、设置镜像合并并集、墓碑并发并集、状态序运行时。其余成对修订：`verify_sync_combo.js` 81→83、`verify_cross_tab_guard.js` 62→69（写库判据扩入 `jvReplaceCarListCore`）、`verify_fullsync.js` 61→62。
- **坑**：① `verify_cross_tab_guard.js` 有 7 处用 `/forage\.setItem|setItem_fn/` 判「这段有写库」，统一写口改名后必须同步扩判据，否则 B7/B9/L8 会**假红**（写成「补跑体没有写库」）；② `verify_sync_combo.js` 原来精确锁死 `await __privateMethod(...setItem_fn).call(this, this.setting_key, settingObj)`，队列不可重入后该写法会抛错，门必须成对改成 `jvSetItemCore` 并**补一条**「任务内不得出现 setItem_fn」的回归断言；③ 拆 core 时漏改 delta 触发点会导致「所有本地标注静默不广播」——静态门全绿也发现不了，只能靠 `verify_v294_rework` §2 的 core 行为链断言守住。
- **验证**：`node --check` EXIT=0；**39 门 TOTAL_PASS=1610 / FAIL=0**。指纹 19960 行 / 1228902 字节 / CR=0 / sha256 `859BD48D7A460C6001BC83AE33859DA6DD6622558AD2FB8884F9FCC0CF426502`；`@version 2.9.4`。
- **未验**：真机双标签并发标注、跨站新增/删除一致、旧版收 2.9.4 不崩溃、设置两 origin 同毫秒双写、全库同步后另一站旧缓存写回、墓碑 30 天到期、状态序 noRes>hasDown 的显示变化 —— **七项全部只有静态/仿真门**。审查方第⑦条（新旧版本真实双标签降级）需用户安排真机窗口。

---

**5.B.40 V2.9.5 阶段1 二次返修：重复 delta 发布 / 远端 RMW 整体入队 / 全库同步现状表（审查方 `105`）**

- **触发**：审查方 `105` 判定 2.9.4 四项返工"有效、原反例已关闭"，但仍有 2 项必须返修，令"只做一次局部返修……停手，先做 TM 实机六项验收，暂不签收，不进入阶段2"。用户 `m01614`「审查方意见出来了」＝按 105 §六 执行。施工记录 `notes/V2.9.2/106`。
- **105 §三（重复 delta 发布）**：一次普通收藏会发两次 delta —— core 的 `jvSetItemCore` `:969-971` 在写后立刻发一次（此时镜像尚未反映本次保存），外层 `setItem_fn` 包装 `:5725-5728` 又 diff 一次再 `GM_setValue`；跨 origin ping 已在 core 内先发，别的标签可能赶在第二次发布前开始合并，而可见标签没有 oid 去重保证。**修法**：删外层包装的 car_list 触发，包装退回纯转发（现 `:5749-5751`，上方 `:5741-5748` 留注释说明为何发两次、为何不叠加"近似可重入"标志），唯一发布点收敛到 core，全文 `jvSyncOnWrite(data)` 计数 = 1。**不整段删包装**的理由：`verify_cross_tab_guard`/`verify_sync_combo` 靠 `const __jvOrigSetItemFn = setItem_fn;` + `setItem_fn = async function(key, data){` 文本切片定位写库路径，整段删会让门失去锚点变成恒真假绿。
- **105 §四（远端 RMW 在队列外）**：`jvSyncOnRemote` 与 `jvSyncApplyPending` 原来「丢缓存 → await getCarList() → jvApplyDeltaToList → 进 jvSerialWrite → 替换」，本地保存可落在"远端读完之后、远端入队之前"被覆盖。**修法**：把"丢缓存 / 读最新 / 合并 / 替换"整段放进同一个 `jvSerialWrite` 任务（现 `jvSyncOnRemote` `:5608-5615`、`jvSyncApplyPending` `:5665-5672`）；`jvReplaceCarListCore` 自身不入队故不自锁。**队列内外边界（105 §4.2 要求明确区分）**：`jvSyncUpdateMirror`、`__jvSyncMirror` 赋值、`clean_cacheCarList`、`window.refresh()` 留在队外 —— 纯内存态与 UI 重活，不与本地写竞争，留队内只会拉长队列占用。
- **同族自查（105 未列，主动补）**：`jvApplyFullSyncPlan` `:6920-6972` 原来写的是 `jvFullSyncEmby` 在拉 EMBY 索引（5~10s）+ 用户确认框**之前**读到的 `carList`，整表替换会抹掉这段时间的增删。**修法**：写库前重新 `await storageManager.getCarList()` 得 `baseList`，按 `jvCarListKeyOf` 归一 key 建 `planKeys` 再遍历现状表逐条 `jvFullSyncMarkItem`（新具名函数 `:6906-6919`）重定位；落不到现状表的计入 `staleSkipped` 跳过（不复活已删记录），一条都没对上则整批不改；写 `jvReplaceCarListCore(baseList)`，提示补"确认期间已消失跳过 N 条"。EMBY 链接前缀预取到 `window.__jvFullSyncRoot`（`:6940-6944`），避免同步函数里 `await getSetting`。
- **门（成对修订，非放宽）**：`verify_v294_rework.js` 47 → **63** 条，新增 §9「单次写只发一次 delta/一次 ping」8 条（沙箱装配 `jvSerialWrite`+`jvSetItemCore`+源码原文包装做行为计数，`sync×1 / ping×1 / writes×1`，连续第二次仍 ×1，`noSync` 时 ×0）、§10「远端合并与本地 save 交错两边都不丢」4 条（交错时序仿真 + 两条结构断言）、§11「全库同步写入基准」4 条。另修订 `verify_cross_tab_guard` A4（判据从包装改到 core 的 `if (!__o.noSync)` 分支 + 全文计数）、`verify_sync_combo`（断言对象改 core，并加"剥掉两种注释后包装体内不得含 jvSyncOnWrite"）、`verify_fullsync`（`jvReplaceCarListCore(carList)` → `(baseList)` 且要求重读现状表）。
- **坑**：① 门文件里写 `/* … /* */ … */` 嵌套注释 → `SyntaxError: Invalid or unexpected token`；② `verify_sync_combo` 用 `s.indexOf("\n};")` 切包装体要判空串，否则断言恒真；③ 正则 `if \\(key === __self\\.car_list_key\\) \\{[\\s\\S]{0,400}?jvSyncOnWrite` 会因中间大段注释超窗，改 `if \\(!__o\\.noSync\\) \\{[\\s\\S]{0,200}?jvSyncOnWrite`；④ 沙箱装配漏 `GM_setValue` mock 时 ping 计数断言假红。
- **验证**：`node --check` EXIT=0；**39 门 TOTAL_PASS=1629 / FAIL=0**。指纹 20020 行 / 1232839 字节 / CR=0 / sha256 `56430D0BFC0B11579C769B587D32991E970AB255233012CA300DE058072ABB19`；`@version 2.9.5`。
- **未验**：105 定的真机六项（双标签并发标注、跨站新增/删除、旧版收新版 delta 不崩溃、设置两 origin 同毫秒、全库同步后旧缓存写回、墓碑到期）+ 新增专项"一次真实收藏只出现一次 `GM_setValue(jv_sync_delta)`"。

**5.B.41 V2.9.6 阶段2「数据与凭据安全」：导入原子化 / 凭据脱敏 / 白名单裁定 / 判据同源（B5~B8）**

- **触发**：用户 `m01904`「现在先不进行真机验证，现在开始阶段2的施工。同意实施阶段2。请抓紧时间！」——**跳过阶段1 真机六项验收直接进阶段2**；范围依 `notes/V2.9.2/102` §4（B5~B8）。施工记录 `notes/V2.9.2/107`。
- **B5 导入原子化 + 回滚（P1-1 / M-04）**：`importDataSafe`（`src:2028`）原顺序「格式/版本/白名单校验 → `await this.forage.clear()` → 逐键 `setItem_fn` → `Promise.all`」有三处硬伤 —— clear 抢在所有**值**校验之前（`{"car_list":{}}` 这种键名合法、类型全错的备份照样先清库）；clear 与写入无事务（任一键失败留半截库，且每个 `setItem_fn` 各排一次队列，别的标签读得到中间态）；没有回滚点。**现顺序**：①校验（格式/版本/白名单/**值 schema**）全部前移到动库之前（`src:2049` 起）；②**不再整库 clear**，只清本次要写的白名单键，`jv_fullsync_snapshot`/`setting_ts`/同步墓碑等原样保留；③「清 → 逐键写 → 逐键读回校验」整段跑在同一个 `jvSerialWrite` 任务里（`src:2083-2104`），写入走不入队的 `jvSetItemCore` 且一律 `{noSync:true}`（否则写一个键广播一次，别的标签看到半截表）；④新增 `jv_import_rollback`（全库快照，空库存 `{}`）+ `jv_import_journal`（`prepared/clearing/writing/written`，含 `keys/owner/startedAt`）双键（`src:2215-2216`）；⑤失败 → 用快照整库恢复 → 删标记 → 抛可读错误（`src:2105-2119`），回滚也失败则保留 journal 交启动兜底；⑥成功 → journal 置 `written` → 删两键 → **队外只补发一次** delta（`src:2120-2124`）。
- **B5 启动兜底**：`jvImportRecoverIfNeeded()`（`src:2309`）接线在 `jvSyncStartup()` **之前**、外层 `try/catch` 包住不阻塞启动。`phase==="written"` 只清残留（数据其实已导入成功，**不回滚**）；其它 phase + 有快照 → 整库恢复 + 清四缓存 + `jvWarn`；其它 phase + 无快照 → 清标记 + 提示重新导入（**不装成功**）。覆盖「clear 之后浏览器崩了/断电」这类连 catch 都跑不到的情况。
- **B5 跨标签互斥**：`jvImportJournalBusy()`（`src:2260`）要三段「与」才判占用 —— `phase ∈ {prepared,clearing,writing}` ∧ owner 的 `jvInstanceId` 不是自己 ∧ `Date.now()-startedAt < 5 分钟`（`JV_IMPORT_BUSY_MS`）。若「见 journal 就拒」，一次导入中途崩溃留下的 journal 会让本标签在恢复逻辑跑起来之前**永久**无法导入。
- **B5 一处本轮真错（已修并注释）**：初版 `jvReadImportJournal()` 用 `GM_getValue` 读，而 journal 写进 `forage`（本域 IDB）。GM 值**跨 origin 共享** ⇒ A 站的中断 journal 会被 B 站读到，B 站找不到自己的快照时会把标记一起清掉，**顺手删掉 A 站真正救命的快照**。已改为 `jvReadImportJournal(sm)` 从 `forage` 读（`src:2244`），教训写在注释里防回退。
- **B5 调用点配套**：本地文件导入（`src:16485-16497`）原为**裸 await**，外层 `try/catch` 只包同步段 ⇒ `importDataSafe` 抛错是未捕获 rejection、用户看不到任何提示；现补 `catch` + `show.error("导入失败：" + message)`。WebDAV 导入（`src:16752-16760`）由 `show.error(err)`（弹层显示 `[object Object]`）改为透传 `err.message`。
- **B6 凭据脱敏（P1-2 / M-05）**：`exportDataSafe` 原只对 `setting` 做一层 `delete`，且名单里**没有 `apiKey`/`translateApiKey`**（EMBY `X-Emby-Token`、翻译服务 Key）⇒ 直接写进备份；嵌套对象/数组里的 token 全漏。**现**：`getCredentialKeys()`（`src:2026`）在 `webDavUrl2/webDavUsername2/webDavPassword2` **三连之后**追加 `apiKey, translateApiKey, apikey, api_key, apiSecret, secret, credential, credentials, authorization, cookie`（10→20 项；三连相邻顺序被 `verify_batch1to4` B4-7 锁死）；新增正则兜底 `JV_SANITIZE_KEY_RE`（`src:2175`）+ 键名归一 `jvSanitizeKeyName`（小写、去空格/下划线/短横/点）；`jvSanitizeCredentials`（`src:2189`）对 `setting` 递归脱敏（数组逐元素、对象逐键、深度上限 `JV_SANITIZE_MAX_DEPTH=8` 防环、**返回新对象不改入参**）；`exportDataSafe`（`src:2157`）只打印「已剥离敏感设置项 N 个」+ 最多 8 个键名，**不打印任何值**（日志面板不能成为第二个泄露面）。
- **B7 白名单与快照策略（Q-1 裁定，行为零变化）**：`getSafeDataKeys()`（`src:2019`）本就是 9 项、不含 `jv_fullsync_snapshot`，UI 早有对用户明说的文案（`src:14483`）。本批不改行为，只在 `src:2014-2017` 把裁定与理由写进代码旁 + 由新门 §9 锁死，防将来被"顺手"加进去。
- **B8 判据同源（P2-1 / M-10）**：预判（零拷贝）用 `codeRaw.indexOf(nv[j]) !== -1 || codeSet.has(String(nv[j]))`、实删（整表深拷贝之后）用 `carNumList.includes(carNumString)`；后者是 SameValueZero，`"123"` 与 `123` 不相等 ⇒ 传 `["123"]`、女优表存 `123` 时**预判真、实删空**，白付整表深拷贝（真机量级 1,145 条 / 454ms）却一条没删。**现**：抽唯一归一集合 `jvRemoveKeys`（`src:1522`），预判 `src:1528`、实删 `src:1539` 共用；删掉旧 `codeSet`/`codeRaw`，全文不再出现 `carNumList.includes(`。「无改动不写库」语义不变（未命中仍直接 return，不给热路径加负担）。
- **B8 连带（原设计没有，施工中发现的必然项）**：摘女优表**一直排在写队列之外** —— `saveCar` 在队列块结束后另排一次队列、`saveCarList` 每条记录各调一次、`batchSaveBlacklistCarList` 同样在队列外。现全部收进各自 `jvSerialWrite` 槽位（`saveCar` `src:1386-1393` / `saveCarList` `src:1478-1490` / `batchSaveBlacklistCarList` `src:1679-1682`），`saveCarList` 先攒 `_nvNums` 再一次性调 core（避免每条记录各付一次整表深拷贝）；`removeNewVideoList`（`src:1501`）保留为公开入口自己入队，实现搬进 `_removeNewVideoListCore`（`src:1505`，**core 内不再入队**，队列任务内再入队会直接抛错），落库由 `setItem_fn` 改走 `jvSetItemCore`（`src:1555`）。三处调用均 `try/catch` 吞错并记 `clog.log` —— 主记录已落库成功，不该因衍生数据失败而判整个保存失败。**刻意不动**：`saveTitleFilterKeyword` 里同款 `setItem_fn` 调女优表（`src:1817` 附近）按关键词前缀删、不是番号判据，不在 B8 范围且不在队列内调用。
- **门**：新增 `tests/verify_v296_stage2.js`（87 条 / 12 节），行为断言把**真实源码切片**用 `new Function` 装配成隔离沙箱执行 —— B5「`{car_list:{}}` 被拒」「writing 阶段真的恢复成快照那一刻」「written 阶段不回滚」「无快照不装成功」「成功只广播一次」；B6 递归脱敏（两层嵌套 + 数组内对象 + `api_key`/`API-KEY`/`xApiKey`/`mySecret`/`dbPasswd`、不改入参、深度上限与自引用不炸）；B8 用源码里取出的三表达式跑「传 `"123"` / 存 `123`」断言 `pred === del === true`（旧实现 `pred=true / del=false`）。**门的自我约束**：「不再 `forage.clear()`」先剥注释再判（注释里正当地引用了旧写法）；`new Function` 不能直接塞 `nv[j]`（沙箱无 `j`），把预判表达式里的 `nv[j]` 换成单元素参数 `x` 后求值并额外断言「表达式确实取到了」；切片锚点全部先判非空。其余 39 门**零修订零放宽**。
- **验证**：`node --check` EXIT=0；**40 门 TOTAL_PASS=1716 / FAIL=0**（对照 2.9.5：39 门 1629，增量 87 全部来自新门）。指纹 20351 行 / 1257246 字节 / CR=0 / sha256 `E07161879908DD031A800004A2E241D9ABC2FC2F79829E721F7CAE3D9C3965E4`。
- **未验（七项全部只有静态门/行为沙箱）**：真机非法类型导入不动库、导入中断重启自动恢复、备份文件搜不到 `apiKey`/`translateApiKey`、双标签并发导入互斥、导入后跨站一次 delta、`"123"` vs `123` 摘番号真删、导入后重载设置不丢。

**5.B.42 V2.9.7 阶段2 二次返修：恢复可重试 / 导出不泄漏 / 启动顺序（审查方 `108` §二 R1~R4 + §三）**

- **触发**：审查方 `108`（136 行，只读静态审查 + Node 故障注入）判定阶段2「四类缺陷已闭合、暂不签收」，要求只做一轮局部返修并补 5 条反例门。用户 `m02545`「审查方已经出具了审查意见！根据审查意见开始修改」，同一句还点名「每次审查都必然会发现问题」⇒ 本轮额外做同族自查（见下）。施工记录 `notes/V2.9.2/109`。
- **R1 恢复失败会连标记一起删（高）**：原 `jvImportRestoreRollback` 先 `await __sm.forage.clear()` 再逐键写回快照，第 N 个键写失败即整库半空、而 `jvImportRecoverIfNeeded` 的 catch 又把 journal 与快照一并清掉 ⇒ 第一次失败到第二次启动之间库可能是空的、且再无恢复依据（108 的注入证据 `PROBE_RECOVERY_WRITE_FAILURE {returned:false,hasOriginal:false,hasPartial:false,hasJournal:false,hasRollback:false}`）。**修法**：①去掉 clear，改成「先逐键 `jvSetItemCore(data[k],{noSync:true})` 写回快照 → 再 `forage.keys()` 枚举删除『快照里没有的键』」，失败时库里最多是「部分快照值 + 部分导入值」，两枚元数据键 `JV_IMPORT_JOURNAL_KEY`/`JV_IMPORT_ROLLBACK_KEY` 永不删（否则失去重试能力）；②`jvImportRecoverIfNeeded` 只在**恢复成功**且复核 owner 未被改写之后才清两键，catch 分支故意不删任何键，日志改「导入中断恢复失败，已保留恢复标记与快照，下次启动会重试」；③快照从此可重复恢复（幂等）。
- **R2 原库读失败被当空库（高）**：`importDataSafe` 里 `try { rollbackData = await this.exportData(); } catch (eEmpty) { rollbackData = {}; }` —— IDB 读失败与「确实空库」走同一分支，会把「什么都没有」写成回滚快照，中断后恢复等于清库。**修法**：`exportData(opts)` 先判 `!this.forage || typeof this.forage.iterate !== "function"` 就直接抛「无法读取本地数据库（存储实例不可用），已中止导出」；空库造 `errEmpty.code = "JV_EXPORT_EMPTY"`、仅 `allowEmpty` 时返回空表。新增 `snapshotForImport()` 统一出口，任何异常重抛「读取原库失败，已中止导入（本地数据与回滚快照均未改动）：」⇒ 读不到就不动库、也不覆盖已有快照。
- **R3 深度上限原样返回 ⇒ 深层凭据直出备份（高）**：`jvSanitizeCredentials` 原来 `if (__d > JV_SANITIZE_MAX_DEPTH) return value;`，108 用 12 层 `apiKey:"SHOULD_NOT_LEAK"` 实测 `PROBE_DEEP_CREDENTIAL {leaked:true}`。**修法**：超限返回占位 `[已省略：嵌套过深]`；同一处补 `__seen` Set 判环，进入数组/对象前查、离开时删，命中返回 `[已省略：循环引用]`；占位不计入 `stats.removed`（那是「删掉的凭据数」，占位不是删除）。
- **R4 启动恢复晚于读写（高）**：`jvImportRecoverIfNeeded()` 原来挂在启动 IIFE 尾部，前面已经跑过 `jvMigrateDb()`、`jvBuildStatusSnapshot()`、`jvLoadLinkSetting()`、`jvBindDelegates(); jvStartObserver()` ⇒ 存在 writing journal 时，页面会先读到「半截库」的数据并渲染。**修法**：把整个 `try { await jvImportRecoverIfNeeded(); } catch (e) {...}` 提到启动 IIFE 最前（在 `jvMigrateDb()` 之前），原位置留注释说明已上移。
- **§三 同域多标签互斥只是「读后判断」**：`jvImportJournalBusy` 不是 CAS，两标签可同时通过。按 108 要求补两道复核：①导入前读 journal 判 busy 之后，写 rollback 之前**再读一次**（`__againJournal`），被别的标签抢先就抛「另一个标签刚开始导入数据，请等它结束后重试（未改动本地数据）」；②`jvSerialWrite` 任务开头**提交前第三次复核**（`__j3`），被接手就抛「另一个标签在本次导入提交前接手了导入，已让行（未改动本地数据）」。同时 `jvImportRecoverIfNeeded` 清键前一律复核 owner+startedAt，被改写就跳过、不替别人清标记。**这条仍然只是「缩小窗口」，不是强互斥**，项目文档统一按此措辞，不得写成「严格互斥」。
- **同族自查（108 未点名，主动补 6 项）**：①`exportDataSafe` 原只对 `setting` 脱敏，白名单里其余 9 键里同样可能夹带 token ⇒ 改为对 `getSafeDataKeys()` 每个键都跑 `jvSanitizeCredentials`，白名单外的键也过一遍（只脱敏不删键）；②`jvMigrateDb` 原来 `try { newSnap[k]=await nf.getItem(k) } catch(e){ newSnap[k]=null }` 把读失败当空库，`jvDbShouldMigrate` 会误判可迁移并覆盖新库 ⇒ 新增 `newReadFail`/`oldReadFail` 计数，任一失败即放弃本轮迁移、不改任何数据、也不写幂等标记；③`StorageManager.importData` 的 `[]` 清库路径原来直接 `forage.clear()`，与 B5 的原子化完全脱节 ⇒ 改为走同一套 journal/rollback 流程；④`#cleanJhsDataBtn` 的处理器裸 await，失败是未捕获 rejection ⇒ 补 `try/catch` + `show.error("清空失败："+msg)` 且不 reload；⑤`jvImportRestoreRollback` 恢复后不清内存设置版本号 ⇒ 补 `__sm.cacheSettingObj = null; __sm._settingVer = null;`；⑥`jvSetItemCore` 不清 `JV_SYNC_SETTING_VER_KEY`/`_settingVer` —— **判定不改**：常规设置写入由 `saveSetting`/`patchSetting` 自己维护版本元组，core 里再动会把 patch 的镜像比较打乱，恢复路径的特殊情况已由 ⑤ 单独覆盖（理由写进施工记录 §7）。
- **门（成对修订，非放宽）**：`tests/verify_v296_stage2.js` 87 → **129** 条，新增 §4B「恢复中途写失败」两条（`setAfter=2`：返回 false 且 journal+rollback 仍在、快照未被污染、解除注入后 `recover()===true` 且 `car_list` 收敛、只有成功后才清两键；`setAfter=1`：失败后库中仍有 `car_list`/`setting`，对应「不得先 clear」）、§4C「读到 journal 后被别的标签改写 owner ⇒ 拒绝并保留 journal」、§11 启动顺序重写（用 `lastIndexOf` 逐个比先后，`indexOf` 会命中别处的同名调用造成假 FAIL）、§11B `snapshotForImport` 源码层+行为层双断言、§13 `jvMigrateDb` 读失败 5 条；`tests/verify_db_migrate.js` 28 → **37** 条（新库读失败不写/不标记、旧库读失败不迁、部分失败仍迁）。
- **坑**：①`new Function` 拼装 `async snapshotForImport() {` 开头的切片会 `SyntaxError`，须先写 `SM.snapshotForImport = async function () {` 再 `.replace` 掉原函数头；②测试里 `SM.store = {}` 改的是导出对象属性、改不到闭包内变量，工厂要补 `setStore`；③`makeForage` 内部 `Object.assign` 是浅拷贝，写入落在 `mockStorage.forage._store`，断言不能读外层变量。
- **验证**：`node --check` → SYNTAX=0；**40 门 TOTAL_PASS=1764 / FAIL=0**（108 基线 1716，增量 48 = 本门 +42、`verify_db_migrate` +6）。指纹 **20543 行 / 1273655 字节 / CR=0 / sha256 `1AF2F04F95A139692DB62126A38F5C6DC1FCCADD0E0A66BEE38E80F4729B80D1`**，`@version 2.9.7`（对照 108 基线 1257246 字节 / `E0716187…`：+16409 字节）。
- **未验（全部只有静态门 + 门内行为仿真）**：TM 实机「失败导入 → 恢复 → 继续保存」全链路、恢复后 4 缓存与页面自洽、双标签同时导入让行、深度>8 的真实备份往返、清空全部数据失败后自动恢复、旧版（2.9.6 及更早）共存。

---

**5.B.43 V2.9.8 阶段2 三次返修：恢复清理不再冒充成功 / `restored` 阶段 / `written` 三项校验 / journal 读失败哨兵（审查方 `110` §三 N1~N3）**

- **触发**：审查方 `110`（95 行，只读静态 + Node 故障注入）复核确认 108 的 R1~R4 直接反例**全部关闭**，但指出我上一轮只改了恢复的**主流程**、没改**失败路径** ⇒ N1 恢复链路上三处「失败被当成成功」。用户 `m03485`「你说你已经改好了！为什么还有问题！」要求先说原因，用户 `m03505` 催办后开工。
- **N1 三条伪装路径（高）**：① `jvImportRestoreRollback` 里 `forage.keys()` 抛错直接 `return`（多余的旧键没删也算「恢复完成」）；② 逐键 `removeItem` 全部 `catch{}`，删失败无汇总；③ `jvImportRecoverIfNeeded` 删 journal/快照也 `catch{}`，删失败仍当成功。三害：多余键残留、journal 残留导致**下次启动重放旧快照覆盖用户新收藏**、rollback 无标记指向后永远留在库里。
- **N1 改法**：`jvImportRestoreRollback`（`src:2465`）`keys()` 抛错或不可用 → 抛 `err.code="JV_RESTORE_KEYS_UNREADABLE"`；删多余键收集 `pruneFailed[]`，非空 → 抛 `err.code="JV_RESTORE_PRUNE_FAILED"` 并带 `err.failed` 明细。新增 `jvImportCleanupMarks(msg)`（`src:2579`）统一收尾，**先删 journal 再删快照**（反过来会落到「无快照」分支误报「数据可能不完整」）；journal 删失败 → 返回 false 保留现场，日志写明「下次启动只做收尾、不会重放旧快照」；快照删失败 → 返回 true + 告警。
- **N1-c 新增 `restored` 阶段**：恢复成功后先写 `{phase:"restored",keys,owner,startedAt,restoredAt}` 再清标记；启动遇 `restored`（`src:2596`）只做 `jvImportStillOwner` 复核 + 幂等收尾，**绝不调 `jvImportRestoreRollback`**。堵的是一条真实丢数据路径：恢复成功但 journal 删失败 → 下次启动按 `writing` 重放旧快照 → 覆盖恢复后新增的收藏。阶段推进失败 → 告警 + return false（下次重复一次幂等恢复，不丢数据）。
- **N2 `written` 不再是完整性的唯一凭证（中高）**：原实现「journal 是 written 就删唯一快照」，110 用 `journal=written` + 库 `PARTIAL` + 快照 `ORIGINAL` 的组合证明它会误删救命快照。新增 `jvImportDigestOf`（`src:2442`，FNV-1a 32 位 + JSON 长度）、`jvImportDigestOfKeys`（`src:2453`，逐键 `k=digest|` 再整体摘要，任一键读不到返回 null）、`jvImportVerifyWritten`（`src:2553`）、`jvImportStillOwner`（`src:2571`）。write 侧 `phase:"written"` 落库前算摘要，算不出即抛「无法计算写后摘要（有键读不出来）」；重启时校验 owner + keys + digest 三项通过才清快照，不符则**保留 rollback 并告警**。校验表：无 keys / 无 owner / 无 digest → 不通过；`keys` 空且 `clearAll:true` → 通过；digest 重算不一致 → 不通过。
- **clear-all 特例**：`StorageManager.importData`（`src:2003`）写 `{phase:"written",keys:[],clearAll:true,owner,startedAt}`——否则每次「清空所有数据」后首次启动都误判校验不通过、快照永久残留。
- **N3 读失败与「确认没有」分家（边界）**：`jvReadImportJournal`（`src:2401`）catch 改返回 `{__readError:true,message}` 哨兵，正常无记录仍返回 `null`。四处互斥判据全部先判哨兵并抛「无法读取导入互斥标记，为安全起见已中止本次导入（未改动本地数据）」：`src:2011`（clear-all）/ `src:2136`（首判）/ `src:2153`（二次复核）/ `src:2175`（提交前复核）；恢复入口 `jvImportRecoverIfNeeded`（`src:2599`）读失败告警「本次不做任何恢复（避免误伤数据），下次启动会重试」并 return false；`jvImportStillOwner`（`src:2572`）读失败视为「不是我了」。
- **同族自查（3 处）**：clear-all 成功、clear-all 失败回滚后、`importDataSafe` 失败回滚后三条清理路径全部改走 `jvImportCleanupMarks`，失败回滚后先把阶段推到 `restored` 再清——原实现这三处都是 `catch(e0){}` 静默，同样会把「没清成」当成「清完了」。
- **门（成对修订，非放宽）**：`tests/verify_v296_stage2.js` 129 → **155** 条。新增 §14（5 条：`keys()` 失败 → `JV_RESTORE_KEYS_UNREADABLE` 且两键仍在；删键失败 → `JV_RESTORE_PRUNE_FAILED` 且不进收尾态）、§15（6 条：journal 删失败 → 返回 false、阶段推到 `restored`、重启不重放旧快照，含核心反例「★恢复后新增收藏没被旧快照覆盖」）、§16（6 条：摘要不符/无摘要/无 owner/无 keys 均不清快照并告警，摘要正确才清，clearAll 空键集特例通过）、§17（5 条：哨兵返回 + 恢复入口告警 + 不动库）、§18（3 条：双 owner 争用不替对方清标记、不覆盖对方数据）；mock 新增 `__fail.keysFail`、`__fail.removeFailKeys[]` 故障注入。
- **验证**：`node --check` → SYNTAX=0；**40 门 TOTAL_PASS=1790 / FAIL=0**（110 基线 1764，增量 26 = 本门 +26，其余 39 门零修订零放宽）。指纹 **20734 行 / 1286687 字节 / CR=0 / sha256 `ED5035B82B50E4D979D25D743A2894E15F398339CCA7139028C2184DF31FFC0F`**，`@version 2.9.8`。
- **未验（全部只有静态门 + 门内行为仿真）**：TM 实机「失败导入 → 恢复 → 继续保存 → 重启」全链路、恢复后 4 缓存与页面自洽、双标签同时导入让行、`restored` 阶段跨标签可见性、摘要函数在数千条大库下的耗时。

---

---

**5.B.37 V2.9.2 撤销 @require 懒加载：T-A1 回滚（用户 `m06803`/`m06915` 报红字 / `m06957`「好的，同意按照你的意见来。同意施工。」）**

- **触发**：用户在真机上先看到 WebDav 备份文件弹层「表格组件加载失败」（`m06803` 截图），随后鉴定记录弹窗同款（`m06915` + `m06917`「还有鉴定记录也是同样的问题。请一并排查。」）；中间追问 `m06929`「是因为之前优化导致的问题么？」`m06939`「有没有其他优化的办法？」。四个守卫点文案完全相同：`:9733`（`#xunlei-table-container` 迅雷字幕）/ `:10176`（`#table-container` 鉴定记录）/ `:11278`（`#table-container` 清单）/ `:15751`（`#table-container` WebDav 备份文件）。
- **定因**：是 2.9.1 的 T-A1 造成，且**两条通道都从架构上不可能成功**。① `<script src>` 注入的库在页面 MAIN world 执行并挂到页面 window，而带 `@grant` 的用户脚本在 Chrome 的 USER_SCRIPT 隔离 world 里读的是自己的代理副本（TM `page.js` 的 `tn(wt(e), n=>{...})` 在注入那一刻就把页面 window 成员遍历建好访问器），**注入之后新增的全局读不到** ⇒ onload 即使触发 `jvLazyLibReady()` 仍为 false；② eval 回落死在 world CSP 上——`background.js` 原文 `const{dom:e}=Ip(wn.values.sandbox_mode),t=e?"script-src 'self' 'unsafe-inline' 'unsafe-eval' *":"script-src 'self' 'unsafe-inline' *";await bA.configureWorld({csp:t,messaging:!0})`，默认沙箱的 world CSP **不含 `'unsafe-eval'`**。⇒ `jvLazyLib()` 恒 `resolve(!1)`。**与网络 / CDN / 页面 CSP 全无关**（CDN 三镜像均 200、javdb 与 javbus 响应头 CSP 为空、四库本地核验均为经典 UMD 零 ESM export）。
- **为什么立项就错了**：2.9.1 的立论是「每开一页白吃 4 次 CDN RTT」。实测 `background.js:316` 的 `external_update_interval: 0`（默认 Never）配合 `:633` 的缓存分支可确认：**`@require` 首次下载后永久缓存在 TM 本地 LevelDB（`@ext#` 条目），之后每次开页零网络请求**。这项优化从一开始就没有收益。
- **影响面远大于用户看到的两处**：同一 `jvLazyLib()` 还管着 md5（缺失 ⇒ `buildSignature()` 抛错 ⇒ 8 个 `await buildSignature()` 的 javDbApi 请求全挂）、Toastify（缺失 ⇒ `fireToast()` 里 `if ("function" != typeof Toastify) return;` 让**所有轻提示静默消失且零报错**）、Viewer（大图预览降级提示）。2.9.1 的 58 条门一条都没覆盖——门测的是「加载器写得对不对」，没测「加载器根本不可能成功」。
- **改法**：① `@require` 从 4 条恢复到 **8 条**（`tabulator-tables@6.3.1` / `blueimp-md5@2.19.0` / `toastify-js@1.12.0` / `viewerjs@1.11.1` 全部回归）；② 原 `:1745-1827` 约 82 行注入器整块删除（`JV_LAZY_LIBS` 的 url 字段、`__jvLazyLibState`、`jvLazyLibViaScript`、`jvLazyLibFetchText`、`jvLazyLibViaEval` 全数移除），替换为 `:1749-1792` 的**纯就绪探测**；③ `jvLazyLib(name)` 改为 `return Promise.resolve(jvLazyLibReady(name))`——**只查不载、形态不变**，四个调用点（已是 `await jvLazyLib(...)`）一行未改，回退成本最低；④ 新增 `jvRequireSelfCheck()`（`:1779`）遍历四库，缺哪个就 `jvWarn("[依赖自检] …")` 进日志面板、`jvWarn` 不可用时回落 `console.warn`，函数体无 `throw`，启动尾紧接 `jvComboStart()` 调一次；⑤ Toastify 调用点从 `jvLazyLib("toastify").then(...)` 改回**同步** `if ("function" == typeof Toastify) fireToast(); else console.warn(...)`，`showMessage` 保持非 async（`:111xx` 两处调用方拿到返回值后立刻 `.closeShow()`）。
- **文案改准**：四处守卫与 md5 / viewer 的报错从「网络不通或被站点 CSP 拦截」统一改为「…组件未就绪（@require 未成功加载，可在 Tampermonkey 中重新安装本脚本）」。旧文案全文件残留 **0** 处——原文案把排查方向指向网络和站点 CSP，而实测早已证明两者都无辜。
- **验证**：`node --check` EXIT=0；**37 门 TOTAL_PASS=1487 / FAIL=0**。`verify_v291_lazylib.js` 由 58 条懒加载门**整体重写**为 47 条回滚门（六组：四条库必须在 `@require` / 禁止任何运行期注入通道 / 就绪探测保留 / 启动自检 / 四处守卫仍在且有降级 / 文案与版本）。指纹 19324 行 / 1190929 字节 / CR=0 / sha256 `BECEAF92D010BD9EEC1AEB32E7048FC3C45D6115582ECAF671BEB945C3DA8ACD`。
- **边界与坑**：① 回滚门的 L2 组必须把六个注入痕迹（`jvLazyLibViaScript` / `jvLazyLibViaEval` / `jvLazyLibFetchText` / `__jvLazyLibState` / `(0, eval)` / `data-jv-lazy`）钉成 0 命中，否则注入器会被悄悄加回来；② L3-3 断言 `JV_LAZY_LIBS` 表里不再登记任何 url；③ L6-4 要求源码注释里必须保留「USER_SCRIPT 隔离 world」与「external_update_interval」两处证据——**防的不是回归，是后人再想一遍同样的主意**；④ 别把 `jvLazyLib()` 改回同步返回布尔值，四个调用点用的是 `await`。
- **未验**：2.9.2 尚未真机复装复测。表格 / toast / 大图 / 签名四处能否恢复只有静态门守着；不过加载方式已**完全回到 2.9.0**，而 2.9.0 是经过真机验证的形态，风险面很窄。翻译失效（Google 免 key 端点 429）按 `m06102` 只记录不修。

---
