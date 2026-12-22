#!/usr/bin/env node
/**
 * verify_batch1to4.js —— 13 项决策 批 1~批 4 新增链路的结构门（收尾 F-4）
 *
 * 背景：批 1~批 4 新增的链路（胶囊默认关 / 六态移位 / 六态联动② / ss 还原 /
 *       A 组轻量站 / sukebei 三列复制 / #8 两开关标清 / #10 单槽 + 定时自动备份 + 留 3 删最早）
 *       原先只有各批自建的 `_probe_batchN.js` 语义探针覆盖，12 道常规静态门一条都没守。
 *       本门把「一旦被误改就会静默失效」的结构契约固化下来，免得后续改动把已批的功能打回原型。
 *
 * 验什么：只做**源码结构断言**（字面/顺序/计数/互斥），不做运行期语义——
 *   语义由 `_probe_batch1.js`（23）/`_probe_batch2.js`（62）/`_probe_batch3.js`（79）/
 *   `_probe_batch4.js`（63）四支探针负责，真机另验。
 * 不验：运行期正确性、真机注入、网络请求（真机另验）。零第三方依赖，纯 fs。
 *
 * 运行：node tests/verify_batch1to4.js
 *   JAVMT_SRC 可指向被测副本（负对照）。exit 0 = 无 FAIL；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const SRC = process.env.JAVMT_SRC
  ? path.resolve(process.env.JAVMT_SRC)
  : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const T = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
const count = (s) => (T.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
const has = (s) => T.indexOf(s) !== -1;

function ok(id, cond, why) {
  if (cond) { pass++; console.log(`  [PASS] ${id} | ${why}`); }
  else { fail++; console.log(`  [FAIL] ${id} | ${why}`); }
}
function need(id, sym, min, why) {
  const c = count(sym);
  ok(id + ` ${sym} ×${c} (需≥${min})`, c >= min, why);
}
function absent(id, sym, why) {
  const c = count(sym);
  ok(id + ` ${sym} ×${c} (需=0)`, c === 0, why);
}
/** a 必须严格出现在 b 之前；任一缺失即 FAIL */
function before(id, a, b, why) {
  const i = T.indexOf(a), j = T.indexOf(b);
  ok(id, i !== -1 && j !== -1 && i < j, why + `（a@${i} b@${j}）`);
}
function sliceBetween(a, b) {
  const i = T.indexOf(a);
  if (i < 0) throw new Error("slice start not found: " + a);
  const j = T.indexOf(b, i + a.length);
  if (j < 0) throw new Error("slice end not found: " + b);
  return T.slice(i, j);
}

console.log("== 批 1：胶囊默认关 / 六态移位 / 六态联动② / ss 还原 ==");
// 1-1 胶囊开关：默认 false，且 jvInjectCard 真的按它分支
ok("B1-1 capsule 默认 false", /capsule:\s*pick\("capsuleEnabled",\s*"capsuleEnabled",\s*false\)/.test(T),
  "058 #1 条款2：胶囊默认不渲染；默认值被改成 true 就退回旧形态");
need("B1-2", "capsuleEnabled", 3, "配置键 + 设置控件 id + load/save 回填写回，至少 3 处");
need("B1-3", "jvCfgTruthy(jvLinkCfg().capsule)", 2, "jvInjectCard 与 jvDetailLinkEnsure 两处都要按胶囊开关分支");
// 1-2 六态牌子不再进胶囊（058 #1 条款6：必须挪到番号本体后）
absent("B1-4", "a.appendChild(s3)", "六态牌子不能再被 append 进胶囊 <a>，否则胶囊默认关时六态永远看不见");
need("B1-5", "jvMountStateIcon", 4, "定义 1 + 三个注入点（jvInjectCard / jvDetailLinkEnsure / jvWrapTitleCode）");
ok("B1-6 六态 icon 用 data 属性带出", has('a.setAttribute("data-jv-state-icon", icon)'),
  "jvCreateLink 不再 append span，改把 icon 存到 data 属性，由 jvMountStateIcon 在外部挂");
before("B1-7 jvCreateLink 之后才定义 jvMountStateIcon", "function jvCreateLink(code, status)", "function jvMountStateIcon(anchor)",
  "jvMountStateIcon 放 jvCreateLink 之后，避免 tierc_pure 的 new Function 抽取区带上新顶层语句");
// 1-3 六态联动②：命中即真写「已下载」
need("B1-8", "jvMarkEmbyHitsAsHasDown", 4, "定义 1 + 三条链路（详情页 / 列表批量 / 补标路径）");
ok("B1-9 六态② 只用 hasDown 动作类型", /actionType:\s*"hasDown"/.test(T),
  "hasDown 分支在 _handleSingleCar 里无条件赋值不抛错；用 favorite/filter 会因同态抛异常");
before("B1-10 六态② 定义在 EMBY-DUP 区块之后", "// ===== V2-EMBY-DUP-END =====", "async function jvMarkEmbyHitsAsHasDown",
  "它要用 jvCheckEmbyItem / jvMapLimit 一族，必须落在 EMBY 段之后（且不污染该段抽取白名单）");
// 1-4 ss 语义：还原而非重扫
ok("B1-11 ss 只还原不重扫", /rescan:\s*function\(\)\{\s*if\(typeof jvRestoreLinks === 'function'\) jvRestoreLinks\(\)/.test(T),
  "058 #1 条款7 / 059 1-7：ss = 还原（拆回纯文本），再按 ee 重渲染");
ok("B1-12 ss 收回渲染门禁", /try\s*\{\s*jvRenderArmed = false;\s*\}\s*catch\(e\)\s*\{\s*(?:jvWarn\([^)]*\);\s*)?\}/.test(T),
  "不归零 jvRenderArmed 会被 MutationObserver 立刻按旧门禁回灌，还原等于没做");
need("B1-13", "jvRestoreLinks", 3, "定义 1 + ss 动作 + 文档级还原路径");
ok("B1-14 还原用 firstChild/normalize 语义", /replaceChild\(document\.createTextNode/.test(T) || /parent\.normalize\(\)/.test(T),
  "照 JEL clearCommonMatchDoms：把番号文本送回去再 normalize 合并相邻文本节点");

console.log("\n== 批 2：#5 全键可自定义 / #4 分类清晰度 / #4 悬停预览 ==");
// 2-1 修饰键白名单补 meta/cmd（修「Cmd+X 存了永不触发」）
ok("B2-1 isHotkeyFormat 认 meta/cmd", /\[\s*"ctrl",\s*"shift",\s*"alt",\s*"meta",\s*"cmd"\s*\]/.test(T),
  "parseHotkey 会产出 Cmd+X；白名单不认就等于存了个永不触发的键");
ok("B2-2 judgeHotkey 拆 ctrl/meta 双路", /if\s*\(this\.isMac\)\s*return\s*event\.metaKey === \(ctrl \|\| meta\)/.test(T),
  "Mac 上 ctrl/cmd 都映射 Command；非 Mac 上 ctrlKey 与 metaKey 必须独立匹配");
absent("B2-3", 'throw new Error("快捷键格式错误")', "非法格式抛错会中断整段注册，与「键位不敲死」冲突；应降级为 warn + 跳过");
// 2-2 空串 = 关闭该动作（falsy 判空会把用户清空的键位顶回默认 = 键位其实敲死）
ok("B2-4 默认值只在 undefined/null 时回落", /undefined === s\[k\] \|\| null === s\[k\]/.test(T),
  "用 falsy 判空会把用户清空的 a/s/z 顶回去，等于关不掉");
ok("B2-5 连击键同样三态", /const jvComboPick = function\(key, dflt\)\{\s*const v = cfg\[key\];\s*return \(v === undefined \|\| v === null\)/.test(T),
  "连击键与单键口径必须一致，否则「留空=关闭」只对一半生效");
// 2-3 设置分类：分组标题与面板顺序
const groupCount = count('class="jv-group-title"');
ok(`B2-6 分组标题 ${groupCount} 处 (需≥20)`, groupCount >= 20,
  "058 #4 条款2：清晰度是全局问题（用户原话「快捷键界面只是一个例子」），仅快捷键页 4 处不够");
ok("B2-7 15 个 data-panel 页签齐全（7→15；domain-panel 更名 site-panel）", ["base-panel", "state-panel", "match-panel", "filter-panel", "translate-panel", "site-panel", "list-panel", "detail-panel", "appearance-panel", "task-panel", "hotkey-panel", "net-panel", "cache-panel", "backup-panel", "plugin-panel"]
  .every((p) => has('data-panel="' + p + '"')), "362 §3/376 S3 U2/U5：原 7 中文页签（backup/base/filter/task/domain→site/hotkey/cache）均在新 15 清单内，不引入 JEL 弹窗");
before("B2-8 面板 DOM 顺序与侧栏一致（filter 在 base 之后 task 之前）", 'id="base-panel"', 'id="filter-panel"',
  "面板顺序与侧栏不一致会让用户以为跳错页（批 2 已修，勿回退）");
before("B2-9 filter-panel 在 task-panel 之前", 'id="filter-panel"', 'id="task-panel"',
  "同上：侧栏顺序是 base/state/match/filter/translate/site/list/detail/appearance/task/hotkey/net/cache/backup/plugin（原 7 顺序为 backup/base/filter/task/domain/hotkey/cache）");
// 2-4 新站悬停预览
ok("B2-10 新站入口带预览容器", /id="jv-newsite-entry-box"[^']*simple-setting|simple-setting"><\/div>/.test(T),
  "058 #4 条款3：新站原先只绑 click 无预览，是「有些站点没实现」的成因");
need("B2-11", '#jv-newsite-entry-box .simple-setting', 2, "CSS 定义 + mouseenter 填充两处");
ok("B2-12 新站预览绑定 mouseenter", /on\("mouseenter", "#jv-newsite-entry-box"/.test(T),
  "预览仍只是一部分，点击才进完整弹窗——但 hover 必须存在");

console.log("\n== 批 3：A 组轻量站 / sukebei 三列复制 / #8 两开关标清 ==");
// 3-1 A 组 7 域加 @match，且绝不进 SITE_ADAPTERS
// V2.7.0（用户 m01098 拍板）：v.anxia.com 域名已废弃，站点整体删除，故本清单同步去掉它。
const LIGHT = ["javlibrary.com", "jinjier.art", "fc2cmadb.com", "manko.fun", "sehuatang.net", "u3c3.com", "u9a9.com"];
const matchBlock = sliceBetween("// @match", "// @include");
LIGHT.forEach((d, i) => {
  ok(`B3-1.${i + 1} @match 覆盖 ${d}`, matchBlock.indexOf("https://" + d + "/*") !== -1 || matchBlock.indexOf("// @match        https://" + d + "/*") !== -1,
    "058 §1J.2 A 组 7 域须补 @match，否则脚本根本不在这些站运行");
});
// 注意：`fc2ppvdb.com` 在 FC2 详情页的「站点来源」外链与 @connect 里合法存在（那是 fc2db.net 适配器的
// 既有功能，与 A 组补站无关），故本门只断言它**没被当成 A 组 @match 域名**，不做全文 absent。
ok("B3-2 A 组 @match 未用废弃旧名 fc2ppvdb.com", matchBlock.indexOf("fc2ppvdb.com") === -1,
  "JEL CONFIG 里写的是旧名，用户告知已废弃更名；A 组 @match 须以 fc2cmadb.com 为准");
const adaptersBlock = sliceBetween("const SITE_ADAPTERS = [", "const activeAdapter = SITE_ADAPTERS.find");
/* V2.7.0（用户 m00930 拍板）：avbase 升为样板站，正式新建 adapter 纳入 isNewSite，条目数 6 变 7。
   V2.7.2（用户 m01098 拍板）：onejav 纳入，条目数 7 变 8。
   这里保留原契约的意图（不许为「补站」把轻量站硬塞进适配器），
   改为断言「恰好 8 个，且新增的只有 avbase 与 onejav」。 */
/* V3.5.0 批C（用户 m04336「A方案」+ 200 号方案 §14.1 定案 L1–L3）：fc2cmadb 由轻量站升为
   第 9 个样板站，条目数 8 变 9。本条原契约的**意图**（不许为「补站」把轻量站硬塞进适配器、
   避免适配器膨胀）不变，只是把 fc2cmadb 从「轻量站」名单里挪到「已获批新站」名单。 */
ok("B3-3 SITE_ADAPTERS 恰为 9 个（V2.7.0 avbase / V2.7.2 onejav / V3.5.0 fc2cmadb）",
  (adaptersBlock.match(/\bid:\s*['"][^'"]+['"]/g) || []).length === 9,
  "058 §1J.4 条款1 原为 6；后续用户拍板新增 avbase/onejav，V3.5.0 批C 新增 fc2cmadb；其余 A 组轻量站仍不得进入");
ok("B3-3b 新增 adapter 只有 avbase、onejav 与 fc2cmadb",
  /id:\s*'avbase'/.test(adaptersBlock) && /id:\s*'onejav'/.test(adaptersBlock) &&
  /id:\s*'fc2cmadb'/.test(adaptersBlock) &&
  !/id:\s*'(javlibrary|jinjier|manko|sehuatang|u3c3|u9a9)'/.test(adaptersBlock),
  "轻量站一律走轻量层，避免适配器膨胀；v.anxia 已按 m01098 删除；fc2cmadb 按 V3.5.0 批C 升站");
ok("B3-4 轻量站判定存在", /const JV_LIGHT_SITE_HOSTS = Object\.freeze\(\[/.test(T) && /const isLightSite = /.test(T),
  "A 组走独立轻量文本层，不依赖 window.__jvGetCarInfo");
ok("B3-5 jvRescan 为轻量站早退", /if \(isLightSite\) \{[\s\S]{0,240}jvLinkifyLightPage\((?:roots(?:, force)?)?\)/.test(T),
  "A 组无 getter，不进这个分支的话整个 forEach 空转，页面上一个番号都不会变链");
before("B3-6 轻量分支在选择器遍历之前", "if (isLightSite) {", "const sel = isNewSite ? activeAdapter.selectors.itemSelector",
  "早退必须在 forEach 之前，否则等于没退");
need("B3-7", "jvLinkifyLightTextNode", 2, "定义 + 被 jvLinkifyLightRoot 调用");
// 批次 3-1 真机修正（R-19）后，本函数多出「就地升级原 <a>」分支与说明注释，位移变大，
// 故不再用固定 1200 字符窗口，改为切出函数体本身再断言（区间只到下一个函数定义为止）。
const lightTextNodeBody = sliceBetween("function jvLinkifyLightTextNode(node, code) {", "function jvLinkifyLightRoot(root) {");
ok("B3-8 就地替换用的是 fragment", /createDocumentFragment/.test(lightTextNodeBody) && /replaceChild\(frag, node\)/.test(lightTextNodeBody),
  "058 #1 条款1：照 JEL 用 createDocumentFragment + replaceChild 就地替换，不搬容器");
ok("B3-8b 已整段是番号的站内 <a> 就地升级、不套娃", /pn\.tagName\.toLowerCase\(\) === "a"/.test(lightTextNodeBody),
  "R-19：u3c3/manko/jinjier 的番号本身就是 <a> 全部内容，再插新 <a> 会形成 <a> 套 <a>");
// 3-2 三列复制
need("B3-9", "comboCopyTripleHotKey", 2, "键表登记 + 设置面板控件（回填/绑定由通用逻辑按 def.k 驱动，无字面）");
ok("B3-9b 设置面板有第 7 个连击输入框",
  /data-combo-key="comboCopyTripleHotKey" data-default-combo="zz"/.test(T),
  "只有键表登记而没有控件，用户就无法改这个键 = 又变回「键位敲死」");
need("B3-10", "jvCopyTripleMagnets", 2, "定义 + jvComboActions 的 copyTriple 转调");
ok("B3-11 第 7 键默认 zz", /\{ k:'comboCopyTripleHotKey', d:'zz'/.test(T), "不与既有 ss/ww/ee/oo/aa/qq 冲突");
ok("B3-12 三列用 TAB 分隔", /code \+ "\\t" \+ date \+ "\\t"/.test(T) || /\+ "\\t" \+/.test(T),
  "058 §1K.2 条款1：`番号 \\t 日期 \\t 磁链`，`\\n` 分记录，一次写剪贴板");
ok("B3-13 仅 sukebei 生效", /sukebei/i.test(T) && /三列复制仅在 Sukebei 生效/.test(T),
  "058 §1K.2 条款2：只在 sukebei 生效，其它站只提示不执行");
need("B3-14", "onSukebei", 2, "自身判定 + 早退返回");
// 3-3 #8 两开关标清（只改文案，不动 id/默认值/缓存键）
ok("B3-15 查询开关 tip 标为总开关", /id="enableReleaseDateQuery"[\s\S]{0,200}查询总开关/.test(T),
  "058 §1F.2 条款3：仅按 #4 标清两者各管什么，不动开关本身");
ok("B3-16 缓存开关 tip 标为缓存开关", /id="enableReleaseCache"[\s\S]{0,200}缓存开关/.test(T),
  "同上：缓存开关不影响「要不要查」");
ok("B3-17 发行日期缓存键未改", has('const JV_RELEASE_DATE_CACHE_KEY = "jv_release_date_cache"'),
  "058 §1F.2 条款3：缓存键不变，否则老用户缓存全失效");
ok("B3-18 发行日期 host 含本体链接", /el\.querySelector\("\.jv-link\[data-jv-code\], \.jv-title-link\[data-jv-code\]"\)/.test(T),
  "批 1 胶囊默认关后，只认 a.jv-link 会让 📅 徽标挂不上番号");

console.log("\n== 批 4：#10 砍单槽 / 定时自动备份 / 留 3 删最早 / 安全增强 ==");
// 4-1 单槽
absent("B4-1", "webdavBackupBtn2", "第 2 槽按钮已砍，残留即回退");
absent("B4-2", "webDavUrl2\").val(", "loadForm 不再读第 2 槽");
absent("B4-3", "settingObj.webDavUrl2 = ", "saveForm 不再写第 2 槽");
absent("B4-4", "JHS-数据备份2", "第 2 槽目录已砍");
ok("B4-5 单槽目录固定", /folder\s*=\s*"JHS-数据备份"/.test(T), "单槽后只留一个目录名");
ok("B4-6 backupDataByWebDav 第二参已是 isAuto", /async backupDataByWebDav\(event, isAuto\)/.test(T),
  "签名由 slot 改为 isAuto，是自动/手动共用一个函数的关键");
// 4-4 安全增强：三个 *2 键必须仍在脱敏名单（删控件≠删键）
ok("B4-7 三个 *2 键仍在脱敏名单", /"webDavUrl2",\s*"webDavUsername2",\s*"webDavPassword2"/.test(T),
  "控件删了但老备份文件可能仍带第 2 槽明文密码；从名单移除会造成导出泄露");
need("B4-8", "getSafeDataKeys", 2, "导入白名单未动");
need("B4-9", "MIGRATION_MIN_VERSION", 2, "版本护栏未动");
ok("B4-10 密码框仍是 password", /id="webDavPassword"[^>]*type="password"|type="password"[^>]*id="webDavPassword"/.test(T),
  "4-4：密码掩码一个不动");
// 4-2 定时自动备份
ok("B4-11 自动备份前缀常量", /const JV_AUTO_BACKUP_PREFIX = "__autobak__"/.test(T),
  "用前缀把自动备份与用户手动备份隔开，是「绝不误删手动备份」的唯一抓手");
ok("B4-12 保留份数常量", /const JV_AUTO_BACKUP_KEEP = 3/.test(T), "058 §1H 条款3：默认留 3");
need("B4-13", "enableAutoBackup", 4, "设置控件 + load 回填 + save 写回 + checkAutoBackup 门禁");
ok("B4-14 自动备份默认关", /settingObj\.enableAutoBackup === YES\)/.test(T) || /enableAutoBackup === YES/.test(T),
  "059 §批 4 风险条：破坏性删除须用户单独确认，故默认 NO");
ok("B4-15 调度器单例", /if \(jvU3_AutoBackupTimer\) return/.test(T), "避免重复注册 interval");
ok("B4-16 抢锁锁名与 TaskPlugin 不同", has('navigator.locks.request("jvAutoBackup"'),
  "复用 TaskPlugin 的锁会让三个定时任务与备份互相饿死");
before("B4-17 时间戳只在成功后写", "if (fileName)", "jvBackupStateSet(lastKey",
  "失败也写时间戳的话，一次网络抖动要等一整个间隔（默认 24h）才重试");
// 4-3 留 3 删最早
need("B4-18", "pruneAutoBackups", 3, "定义 + 调用点 + 探针/门引用");
ok("B4-19 只删带前缀的文件", /indexOf\(JV_AUTO_BACKUP_PREFIX\)\)/.test(T),
  "手动备份（无前缀时间戳名）永不进候选集");
before("B4-20 先备份成功再 prune", "await webDavApi.backup(", "await this.pruneAutoBackups(",
  "先删后备份一旦上传失败，用户会同时丢新旧备份");
ok("B4-21 keep 有防删光兜底", /Math\.max\(1, parseInt\(keep, 10\) \|\| JV_AUTO_BACKUP_KEEP\)/.test(T),
  "用户填 0/负数时若无兜底会 slice(0, len-0) 把自动备份全删光");
ok("B4-22 单条删除失败不中断", /catch \(e\) \{[\s\S]{0,120}删除失败，已跳过/.test(T),
  "一条 DELETE 失败不能连坐其余，也不能回滚刚做好的备份");
ok("B4-23 自动模式静默", /isAuto \|\| show\.error/.test(T), "定时任务无人值守，弹红字等于无端打扰");

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail > 0 ? 1 : 0);
