// V3.7.0 批5 门：G-04 数据体检/恢复点/分范围恢复 + G-02 最小版意图日志 + A-12 统计看板 + A-15 插件级开关 + G-06 屏蔽归因
//
// 为什么有这道门：本批全是「本地只读优先、写路径必走既有安全导入」的能力。
// 门用两种手段：源码结构断言（挂载点/按钮/回填/saveForm 收口都要在）+ 纯函数用 new Function 拆出来真跑数值断言
// （体检、统计、意图日志、归因记录、分范围载荷、插件禁用集合），避免只剩正则可证。
'use strict';
globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
const fs = require('fs');
const path = require('path');
const SRC = process.env.JAVMT_SRC || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
// U-3：原 window.__jv* 状态迁入脚本顶层 let；沙箱从产物抽取真实声明段，不硬写真值
const u3Decls = (s.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join('\n');
let pass = 0, fail = 0;
function ck(cond, name, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); }
}
function slice(from, to) {
  const i = s.indexOf(from), j = s.indexOf(to, i + 1);
  return (i >= 0 && j > i) ? s.slice(i, j) : '';
}
function grab(start, endPat) {
  const re = (endPat instanceof RegExp) ? endPat : new RegExp(endPat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const i = s.indexOf(start);
  if (i < 0) return '';
  const rest = s.slice(i + start.length);
  const m = re.exec(rest);
  return m ? start + rest.slice(0, m.index) : '';
}
function fnSrc(name) {
  const i = s.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i, j + 1);
}

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](?:-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0-test.x（含 test.5 引入的批5 功能）');
ck(/return "3\.7\.[01](?:-test\.\d+)?"/.test(s), '内部版本返回 test.x');

console.log('=== 2. G-04 数据体检 ===');
ck(/function jvHealthCheck\(carList\)/.test(s), 'jvHealthCheck 定义存在');
ck(/#jvHealthBtn/.test(s) && /id="jvHealthBtn"/.test(s), '设置面板有「数据体检」按钮');
ck(/id="jvHealthOut"/.test(s), '有体检结果输出区');
const constantsSrc = grab('const JV_OPLOG_KEY =', 'function jvOpLogRead');
ck(constantsSrc.length > 0, '本批常量区可截取');
let hf = null;
try {
  const lsStub = { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); } };
  const pure = u3Decls + '\n' + constantsSrc + '\n'
    + fnSrc('jvOpLogRead') + '\n' + fnSrc('jvOpLogAdd') + '\n' + fnSrc('jvOpLogDays') + '\n' + fnSrc('jvOpLogCount') + '\n'
    + fnSrc('jvPluginDisabledSet') + '\n' + fnSrc('jvHealthCheck') + '\n' + fnSrc('jvStatsCompute') + '\n' + fnSrc('jvRestoreScopePayload');
  const winStub = { __jvRestorePoint: null };
  hf = new Function('localStorage', 'window', pure + '\nreturn { jvHealthCheck, jvStatsCompute, jvOpLogCount, jvPluginDisabledSet, jvRestoreScopePayload, jvOpLogAdd, jvOpLogDays, jvOpLogRead, JV_RESTORE_SCOPES, setU3RestorePoint: function(v){ jvU3_RestorePoint = v; } };')(lsStub, winStub);
  hf._win = winStub; hf._ls = lsStub;
} catch (e) {
  console.log('  loadErr=' + e.message);
}
ck(!!hf, '体检/统计纯函数可独立执行');
if (hf) {
  const clean = hf.jvHealthCheck([{ carNum: 'ABC-001', url: 'u', status: 'hasDown' }, { carNum: 'DEF-002', url: 'u', status: '' }]);
  ck(clean.issues === 0 && clean.total === 2, '干净数据：issues=0', JSON.stringify({ issues: clean.issues, total: clean.total }));
  ck(clean.statusCounts.hasDown === 1 && clean.statusCounts[''] === 1, '状态分布计数正确');
  const dirty = hf.jvHealthCheck([
    { carNum: 'ABC-001', url: 'u', status: 'hasDown' },
    { carNum: 'abc-001', url: 'u', status: 'hasDown' },
    { carNum: '', url: 'u', status: 'weird' },
    { carNum: 'DEF-002', url: '', status: 'favorite' }
  ]);
  ck(dirty.duplicates === 1, '重复番号（大小写归一）计 1', String(dirty.duplicates));
  ck(dirty.missingCode === 1, '空番号计 1', String(dirty.missingCode));
  ck(dirty.badStatus === 1, '非法状态计 1', String(dirty.badStatus));
  ck(dirty.missingUrl === 1, '空 URL 计 1', String(dirty.missingUrl));
  ck(dirty.issues === 4, 'issues=4（重复+空番号+非法状态+空URL）', String(dirty.issues));
  ck(dirty.dupList.length === 1 && dirty.badList.length === 1, '样例列表有上限且非空');
  const empty = hf.jvHealthCheck([]);
  ck(empty.issues === 0 && empty.total === 0, '空库：0 条 0 异常');
  const nonObj = hf.jvHealthCheck([null, 'x', 1]);
  ck(nonObj.missingCode === 3 && nonObj.issues === 3, '非对象行按缺失番号计 3', String(nonObj.issues));

  console.log('=== 3. A-12 统计看板 ===');
  ck(/id="jvStatsBtn"/.test(s) && /id="jvStatsOut"/.test(s), '设置面板有「统计看板」按钮与输出区');
  const st = hf.jvStatsCompute([{ carNum: 'A', status: 'favorite' }, { carNum: 'B', status: 'favorite' }, { carNum: 'C', status: '' }], 1000000);
  ck(st.total === 3 && st.byStatus.favorite === 2 && st.byStatus[''] === 1, '统计看板状态分布正确', JSON.stringify(st.byStatus));
  ck(Object.prototype.hasOwnProperty.call(st.byStatus, 'filter') && st.byStatus.filter === 0, '所有合法状态键都在（含 0）');
  ck(st.days7 && st.days30 && typeof st.days7 === 'object', '带近 7/30 天操作计数桶');
  ck(/屏蔽归因: /.test(slice('function jvStatsText(s) {', 'async function jvRestorePointMake')), '统计文本含「屏蔽归因」行');
  ck(/jvU3_BlockStats/.test(slice('async function jvStatsRun() {', '/* V3.7.0 批5 G-06')), '统计看板读取屏蔽归因计数');

  console.log('=== 4. G-02 最小版意图日志 ===');
  ck(/const JV_OPLOG_KEY = "jv_oplog_v1"/.test(s) && /const JV_OPLOG_MAX = 200/.test(s), '意图日志键名与上限 200 存在');
  ck(/function jvOpLogAdd\(op, code, extra\)/.test(s), 'jvOpLogAdd 定义存在');
  ck(/function jvOpLogDays\(days, nowTs\)/.test(s) && /function jvOpLogRead\(\)/.test(s), '读取/按天过滤函数存在');
  const addSeg = slice('function jvOpLogAdd(op, code, extra) {', 'function jvOpLogDays');
  ck(/\.shift\(\)/.test(addSeg) && /a\.length > JV_OPLOG_MAX/.test(addSeg), '超上限从最旧开始裁');
  const saveCarSeg = slice('async saveCar(carData) {', 'async updateCarInfo(carParam) {');
  ck(/jvOpLogAdd\("status", carData && carData\.carNum/.test(saveCarSeg), 'saveCar 成功后写操作意图日志');
  ck(/jvOpLogAdd\("restore"/.test(s), '按范围恢复写操作意图日志');
  const cnt = hf.jvOpLogCount([{ op: 'status' }, { op: 'status' }, { op: 'restore' }]);
  ck(cnt.status === 2 && cnt.restore === 1, '操作类型计数正确', JSON.stringify(cnt));

  console.log('=== 5. G-04 恢复点 / 分范围恢复 ===');
  ck(/function jvRestorePointMake\(\)/.test(s), 'jvRestorePointMake 存在');
  ck(/function jvRestoreScopePayload\(scopeId\)/.test(s), 'jvRestoreScopePayload 存在');
  ck(/function jvRestoreScopeApply\(scopeId, autoConfirm\)/.test(s), 'jvRestoreScopeApply 存在');
  ck(/jvU3_RestorePoint = \{ at: Date\.now\(\), atText: utils\.getNowStr\(\), data: data \}/.test(s), '恢复点只放本页内存');
  const makeSeg = slice('async function jvRestorePointMake() {', 'function jvRestoreScopePayload');
  ck(/exportDataSafe\(\)/.test(makeSeg), '恢复点走脱敏导出 exportDataSafe');
  ck(!/forage|setItem|localStorage/.test(makeSeg), '恢复点不写本地库/不写 localStorage（不进备份导出）');
  const applySeg = slice('async function jvRestoreScopeApply(scopeId, autoConfirm) {', 'function jvRestorePointDownload');
  ck(/jvU3_RestorePrev = await jvRestorePointMake\(\)/.test(applySeg), '恢复前自动另存当前数据为恢复点');
  ck(/importDataSafe\(payload\)/.test(applySeg), '恢复走现有安全导入（白名单+校验+事务回滚）');
  ck(/jvU3_RestorePoint\) \{ show\.error\("请先点「创建恢复点」再恢复"\)/.test(applySeg), '未建恢复点拒绝恢复');
  ck(/utils\.q\(null, "恢复范围/.test(applySeg), '非自动路径先二次确认');
  ck(/\{ label: "观影记录", keys: \["car_list"\] \}/.test(s), '范围表：观影记录 → car_list');
  ck(/keys: \["filter_keyword_title", "filter_keyword_review", "code_filter_rule_list"\]/.test(s), '范围表：筛选规则三键');
  ck(/keys: \["blacklist", "blacklist_car_list"\]/.test(s) && /keys: \["favorite_actresses", "highlighted_tags"\]/.test(s), '范围表：黑名单 / 收藏演员');
  ck(/keys: \["setting"\]/.test(s), '范围表：系统配置');
  ck(/id="jvRestorePointBtn"/.test(s) && /id="jvRestorePointDownloadBtn"/.test(s) && /id="jvRestoreScopeBtn"/.test(s) && /id="jvRestoreScope"/.test(s), '恢复点/下载/范围选择/恢复按钮齐全');
  ck(/jvU3_RestorePoint\.data/.test(s) || /JAV-MultiTag-restorepoint-/.test(s), '恢复点可下载为 json');
  const payload = hf.jvRestoreScopePayload('records');
  ck(payload && Object.keys(payload).length === 0, '未建恢复点时范围载荷为空（不误写）');
  hf.setU3RestorePoint({ at: 1, data: { car_list: [{ carNum: 'A' }], setting: { a: 1 }, filter_keyword_title: ['x'], extra: 1 } });
  const pRecords = hf.jvRestoreScopePayload('records');
  ck(Object.keys(pRecords).length === 1 && Array.isArray(pRecords.car_list) && pRecords.car_list[0].carNum === 'A', '范围载荷只含该范围键（records → 仅 car_list）', JSON.stringify(Object.keys(pRecords)));
  const pSetting = hf.jvRestoreScopePayload('setting');
  ck(Object.keys(pSetting).join(',') === 'setting' && pSetting.setting.a === 1, '范围载荷 setting → 仅 setting');
  const pBad = hf.jvRestoreScopePayload('nope');
  ck(Object.keys(pBad).length === 0, '非法范围 → 空载荷');
  hf.jvOpLogAdd('status', 'A'); hf.jvOpLogAdd('status', 'B'); hf.jvOpLogAdd('restore', 'C', { scope: '观影记录' });
  const allOps = hf.jvOpLogRead();
  ck(allOps.length === 3 && allOps[0].op === 'status' && allOps[0].code === 'A' && allOps[2].scope === '观影记录', '日志写入字段齐全（t/op/code/extra）');
  ck(hf.jvOpLogCount(hf.jvOpLogDays(7)) .restore === 1, '按天过滤含刚写入的记录');
  ck(hf.jvOpLogCount(hf.jvOpLogDays(7, Date.now() + 8 * 86400000)).status === undefined, '8 天后的 7 天窗口不含旧记录');
  hf._ls._m.jv_oplog_v1 = JSON.stringify([]);
  for (let i = 0; i < 205; i++) hf.jvOpLogAdd('status', 'C' + i);
  const capped = hf.jvOpLogRead();
  ck(capped.length === 200 && capped[0].code === 'C5' && capped[199].code === 'C204', '日志超过 200 条裁最旧', String(capped.length));

  console.log('=== 6. A-15 插件级独立开关 ===');
  ck(/const dis = \{/.test(s) || /jvPluginDisabledSet\(/.test(s), 'jvPluginDisabledSet 存在');
  ck(/\$\.?\("#jvDisabledPlugins"\)/.test(s) || /#jvDisabledPlugins/.test(s), '设置面板有禁用插件输入框');
  ck(/id="jvDisabledPlugins"/.test(s), '#jvDisabledPlugins 输入框存在');
  ck(/\$\("#jvDisabledPlugins"\)\.val\(settingObj\.disabledPlugins \|\| ""\)/.test(s), '回填读 disabledPlugins');
  ck(/settingObj\.disabledPlugins = String\(\$\("#jvDisabledPlugins"\)\.val\(\) \|\| ""\)\.trim\(\)/.test(s), 'saveForm 收口 disabledPlugins');
  const pcss = slice('async processCss() {', 'async processPlugins() {');
  ck(/Array\.from\(this\.plugins\)\.filter\(\(\[name2\]\) => !_disCss\[name2\]\)/.test(pcss), 'processCss 跳过被禁用插件');
  const ppl = slice('async processPlugins() {', '}\n\nclass BasePlugin');
  ck(/Array\.from\(this\.plugins\)\.filter\(\(\[name2\]\) => !_disPl\[name2\]\)/.test(ppl), 'processPlugins 跳过被禁用插件');
  const dis = hf.jvPluginDisabledSet({ disabledPlugins: 'TranslatePlugin, ScreenShotPlugin；MagnetHubPlugin' });
  ck(dis.TranslatePlugin === true && dis.ScreenShotPlugin === true && dis.MagnetHubPlugin === true, '禁用集合解析中英文分隔符');
  ck(Object.keys(hf.jvPluginDisabledSet({})).length === 0 && Object.keys(hf.jvPluginDisabledSet(null)).length === 0, '未配置/空值 → 全部启用');
  ck(Object.keys(hf.jvPluginDisabledSet({ disabledPlugins: '  , ; ' })).length === 0, '只有分隔符/空白 → 全部启用');

  console.log('=== 7. G-06 屏蔽归因 ===');
  ck(/jvU3_BlockStats = \{ codeRule: 0, keyword: 0, actor: 0, status: 0 \}/.test(s), '归因四类计数桶存在');
  ck(/jvU3_BlockReasons = \[\]/.test(s), '归因明细数组存在');
  ck(/function jvBlockReasonRecord\(kind, id, code\)/.test(s), 'jvBlockReasonRecord 存在');
  ck(/while \(arr\.length > 200\) arr\.shift\(\)/.test(s), '归因明细上限 200');
  ck(/function jvBlockReasonQuery\(code\)/.test(s), 'jvBlockReasonQuery 存在');
  const rec = slice('function jvBlockReasonRecord(kind, id, code) {', 'async function jvBlockReasonQuery');
  ck(/bs\[kind\] = \(bs\[kind\] \|\| 0\) \+ 1/.test(rec) && /arr\.push\(\{ at: Date\.now\(\), kind: kind/.test(rec), '记录写入计数+明细');
  ck(/if \(isFiltered\) jvBlockReasonRecord\("status"/.test(s), '单番号屏蔽记 status');
  ck(/else if \(isCodeRule\) jvBlockReasonRecord\("codeRule", codeRuleHit, carNum2\)/.test(s), '规则屏蔽记规则 id');
  ck(/else if \(isFilterKeyword\) jvBlockReasonRecord\("keyword", foundKeyword, carNum2\)/.test(s), '关键词屏蔽记关键词');
  ck(/jvBlockReasonRecord\("actor", actorCarNumToNameMap\.get\(carNum2\)/.test(s) && /jvBlockReasonRecord\("actor", actressCarNumToNameMap\.get\(carNum2\)/.test(s), '男/女演员屏蔽记演员名');
  ck(/isCodeRuleBlocked\(code, rules\)/.test(slice('async function jvBlockReasonQuery(code) {', '/* 开发模式开关')), '归因查询复用 isCodeRuleBlocked');
  ck(!/jvBlockReasonRecord[^]*?gmHttp|jvBlockReasonRecord[^]*?fetch\(/.test(s.slice(s.indexOf('function jvBlockReasonRecord'), s.indexOf('function jvBlockReasonRecord') + 400)), '归因记录零网络');

  console.log('=== 8. 写路径安全（不新增裸写 / 不改白名单） ===');
  const safe = slice('getSafeDataKeys() {', 'getCredentialKeys() {');
  ck(/return \["car_list", "filter_keyword_title", "filter_keyword_review", "code_filter_rule_list", "setting", "blacklist", "blacklist_car_list", "favorite_actresses", "highlighted_tags"\]/.test(safe), 'getSafeDataKeys 未被本批改动（恢复点/日志不混进备份）');
  ck(!/jv_oplog_v1[^]*?getSafeDataKeys/.test(s.slice(s.indexOf('getSafeDataKeys() {'), s.indexOf('getSafeDataKeys() {') + 600)), '白名单不含 oplog/restorepoint');
  ck((s.match(/jvOpLogAdd\(/g) || []).length === 4, 'jvOpLogAdd 定义 1 + 调用点 3（saveCar / restorePointMake / restore）', String((s.match(/jvOpLogAdd\(/g) || []).length));
  ck(!/gmHttp|GM_xmlhttpRequest|\bfetch\(/.test(slice('const JV_OPLOG_KEY', 'function jvProfDevSet')), '本批新增纯函数区零网络');
}

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
