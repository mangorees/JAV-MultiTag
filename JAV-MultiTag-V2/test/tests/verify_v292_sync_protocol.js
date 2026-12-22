globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
// V2.9.2 · B2 门：跨站 delta 协议 v2（Q-5 向后兼容 / 30 天墓碑 / oid 合并 / 乱序与重复）
//
// 为什么有这道门：P0-1 与 P0-2 的根因不是「同步没跑」，而是协议本身表达不了「新增」与「删除」——
//   旧 delta 只有 {s,t}，接收端只 map 已有记录、只清镜像不产删除，于是新增收藏被静默丢弃、
//   删除永远传不出去。B2 在**同一旧键**上把协议扩成 v2（保留旧式 {s,t}，另加 v/op/oid/inst/record），
//   并给删除配 30 天墓碑。协议是最容易「改完看着能跑、实际互相吃掉」的地方，所以这里把
//   用户 m00188 定下的五条验收门里可静态验证的部分逐条钉死：
//     ① 新旧双向收发均不抛异常；② 新版↔新版 新增/修改/删除一致；
//     ③ 新版→旧版 已有记录状态更新符合旧语义，新增/删除明确标为不支持；
//     ④ 30 天墓碑到期、实例 ID 同毫秒决胜、断网/写失败、重复消息与乱序消息都有测试；
//     ⑤ 边界写进说明（由施工记录与文档承担，门只守代码）。
'use strict';
const fs = require('fs');
const path = require('path');
const SRC = process.env.JAVMT_SRC || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
// U-3：原 window.__jvSyncMirror/__jvSyncTomb 迁入脚本顶层 let；沙箱从产物抽取真实声明段，不硬写真值
const u3Decls = (s.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join('\n');
let pass = 0, fail = 0;
function ck(cond, name, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); }
}
function count(re) { const m = s.match(re); return m ? m.length : 0; }

console.log('=== 1. 协议区块可独立执行且符号齐全 ===');
const start = s.indexOf('const JV_SYNC_DELTA_KEY');
const end = s.indexOf('function jvSyncFlushWrite');
const block = s.slice(start, end).replace(/const jvInstanceId = [^\n]*/, 'const jvInstanceId = "INST-A";');
ck(start > 0 && end > start, '协议区块切片存在', 'start=' + start + ' end=' + end);

const EXPORTS = ['jvSyncRank','jvMergeStatus','jvCarListToMap','jvMapToDelta','jvApplyDeltaToList',
  'jvSyncNormKey','jvRfc3339','jvRfc3339Ms','jvSyncNewOid','jvSyncTombOf','jvSyncTombMark',
  'jvSyncTombPrune','jvSyncMergeChange','jvSyncStampChanges',
  'jvSyncUpdateMirror','jvSyncRecordFromChange','jvSyncCollectChanges','JV_STATUS_RANK',
  'JV_SYNC_PROTO_V2','JV_SYNC_TOMBSTONE_MS'];
let P = null, loadErr = null;
try {
  P = new Function('return (function(){' +
    'var setTimeout=function(){return 0;}, clearTimeout=function(){};' +
    u3Decls + '\njvU3_SyncMirror={}, jvU3_SyncTomb={};\n' +
    'var __gmStore={};' +
    'var GM_setValue=function(k,v){__gmStore[k]=JSON.parse(JSON.stringify(v));};' +
    'var GM_getValue=function(k,d){return (k in __gmStore)?JSON.parse(JSON.stringify(__gmStore[k])):d;};' +
    block +
    '\nreturn {EXPORTS:{' + EXPORTS.map(function(n){ return n + ':' + n; }).join(',') + '},' +
    ' store:__gmStore};})()')();
} catch (e) { loadErr = e.message; }
ck(!!P, '协议区块可在注入宿主中独立执行', loadErr || 'ok');
if (!P) { console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail); process.exit(1); }
const F = P.EXPORTS;
const missing = EXPORTS.filter(function (n) { return F[n] === undefined; });
ck(missing.length === 0, '协议符号全部导出', missing.length ? '缺 ' + missing.join(',') : 'ok');
ck(F.JV_SYNC_PROTO_V2 === 2, '协议版本号为 2', 'v=' + F.JV_SYNC_PROTO_V2);
ck(F.JV_SYNC_TOMBSTONE_MS === 30 * 24 * 60 * 60 * 1000, '墓碑保留期 30 天', 'ms=' + F.JV_SYNC_TOMBSTONE_MS);

console.log('=== 2. Q-2 时间戳：完整 RFC 3339、按 UTC 比较 ===');
const RFC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const sample = Date.UTC(2026, 11, 2, 9, 20, 29, 123);
const rfc = F.jvRfc3339(sample);
ck(RFC.test(rfc), '墓碑时间戳是完整 RFC 3339（UTC）', rfc);
ck(F.jvRfc3339Ms(rfc) === sample, 'RFC 3339 可无损回读为毫秒', String(F.jvRfc3339Ms(rfc)));

console.log('=== 3. Q-5 向后兼容：旧式 delta 只更新已有记录，不凭空创建 ===');
/* 旧式消息的时间戳与真实一样是 Date.now()，远窗 > 60s 才走 LWW；这里用「新 2 分钟」构造远窗。 */
const T0 = Date.now();
const legacy = { 'abc-123': { s: 'hasWatch', t: T0 } };  // 完全旧式，无 v/op/oid
const localList = [{ carNum: 'ABC-123', status: 'hasDown' }, { carNum: 'NEW-1', status: '' }];
const prevMirror = { 'abc-123': { s: 'hasDown', t: T0 - 120000 } };
let applied = null, applyErr = null;
try { applied = F.jvApplyDeltaToList(localList, legacy, prevMirror); } catch (e) { applyErr = e.message; }
ck(!!applied, '旧式 delta 应用不抛异常', applyErr || 'ok');
ck(applied.list.length === 2, '旧式 delta 不新增记录', 'len=' + applied.list.length);
ck(applied.list[0].status === 'hasWatch', '旧式 delta 更新已有记录状态（旧语义）', applied.list[0].status);
ck(!!applied.list.find(function (x) { return x.carNum === 'NEW-1'; }), '旧式 delta 不删除未涉及的记录');

console.log('=== 4. Q-5 新版↔新版：upsert 新增 / del 删除 + 墓碑 ===');
const mkRec = function (n, st) { return { carNum: n, url: 'https://x/' + n, names: null, status: st, publishTime: null }; };
/* 时间戳必须与真机一致（Date.now 毫秒级），否则 30 天墓碑判定会把测试自己判成过期。 */
const T_UP = Date.now() - 5000, T_DEL = Date.now() - 1000;
const upsertCh = { 'zzz-9': { s: 'favorite', t: T_UP, v: 2, op: 'upsert', inst: 'INST-A', oid: 'INST-A#1#a', record: mkRec('ZZZ-9', 'favorite') } };
const upApplied = F.jvApplyDeltaToList([], upsertCh, {});
ck(upApplied.list.length === 1 && upApplied.list[0].carNum === 'zzz-9', '新版 upsert 可在空库按归一 key 新增记录', JSON.stringify(upApplied.list[0] && upApplied.list[0].carNum));
ck(upApplied.list[0].url === 'https://x/ZZZ-9', '新版 upsert 携带的 record 字段落到记录上', upApplied.list[0].url);
ck(upApplied.list[0].createDate && upApplied.list[0].updateDate, '新记录补齐 createDate/updateDate（与 _handleSingleCar 新建分支同字段）');

const delCh = { 'zzz-9': { s: '', t: T_DEL, v: 2, op: 'del', inst: 'INST-A', oid: 'INST-A#2#b', at: F.jvRfc3339(T_DEL) } };
const delApplied = F.jvApplyDeltaToList(upApplied.list, delCh, {});
ck(delApplied.list.length === 0 && delApplied.changed === true, '新版 op:"del" 删除记录', 'len=' + delApplied.list.length);
const tomb = F.jvSyncTombOf('zzz-9');
ck(!!tomb && RFC.test(String(tomb.at)), '删除写入墓碑并带 RFC 3339 时间戳', tomb ? String(tomb.at) : 'no tomb');
const reAdd = F.jvApplyDeltaToList([], upsertCh, {});
ck(reAdd.list.length === 0, '墓碑期内拒绝同 key 的旧 upsert 复活记录（防抖回旧数据）');

console.log('=== 5. Q-2 墓碑到期：30 天后物理清理并可重新写入 ===');
const old = Date.now() - (31 * 24 * 60 * 60 * 1000);
F.jvSyncTombMark('exp-1', old, 'oid-exp');
const expired = F.jvSyncTombOf('exp-1');
ck(expired === null, '过期墓碑读取时视为不存在', String(expired));
const pruneN = F.jvSyncTombPrune();
ck(pruneN >= 0, '清理函数可执行并返回清理条数', 'n=' + pruneN);
const revived = F.jvApplyDeltaToList([], { 'exp-1': { s: 'hasDown', t: Date.now(), v: 2, op: 'upsert', inst: 'INST-A', oid: 'INST-A#9#c', record: mkRec('exp-1', 'hasDown') } }, {});
ck(revived.list.length === 1, '墓碑过期后同 key 可重新新增（已知边界：离线超 30 天的旧标签仍可能带回旧数据）');

console.log('=== 6. Q-4 版本元组：同毫秒按实例 ID 字典序决胜 ===');
const mk = function (inst, t, s2, oid) { return { s: s2, t: t, v: 2, op: 'upsert', inst: inst, oid: oid || (inst + '#' + t) }; };
const winHi = F.jvSyncMergeChange(mk('INST-A', 5000, 'favorite'), mk('INST-B', 5000, 'hasDown'));
ck(winHi.s === 'hasDown' && winHi.inst === 'INST-B', '同毫秒时实例 ID 字典序较大者胜出', winHi.inst + '/' + winHi.s);
const winHi2 = F.jvSyncMergeChange(mk('INST-B', 5000, 'hasDown'), mk('INST-A', 5000, 'favorite'));
ck(winHi2.s === 'hasDown', '决胜结果与到达顺序无关（交换入参同结论）', winHi2.inst + '/' + winHi2.s);
const winTime = F.jvSyncMergeChange(mk('INST-Z', 4000, 'favorite'), mk('INST-A', 5000, 'hasDown'));
ck(winTime.s === 'hasDown', '先比逻辑时间，再比实例 ID', winTime.inst + '/' + winTime.s);
const sameOid = F.jvSyncMergeChange(mk('INST-A', 5000, 'favorite', 'SAME'), mk('INST-B', 6000, 'hasDown', 'SAME'));
ck(sameOid.s === 'hasDown', '同 oid 按 t 新者胜出（不受实例 ID 影响）', sameOid.s);

console.log('=== 7. Q-5 重复消息与乱序消息 ===');
const TNOW = Date.now();
const d1 = { 'aaa-1': mk('INST-B', TNOW, 'hasWatch') };
const once = F.jvApplyDeltaToList([{ carNum: 'AAA-1', status: 'hasDown' }], d1, {});
const twice = F.jvApplyDeltaToList(once.list, d1, { 'aaa-1': { s: 'hasDown', t: TNOW - 120000 } });
ck(twice.list[0].status === 'hasWatch', '重复投递同一条 delta 结果幂等', twice.list[0].status);
/* 乱序：旧消息（时间更早、rank 更低）后到，不得回滚已生效的新状态。 */
const older = { 'aaa-1': mk('INST-A', TNOW - 120000, 'favorite') };
const afterOld = F.jvApplyDeltaToList(twice.list, older, { 'aaa-1': { s: 'hasWatch', t: TNOW } });
ck(afterOld.list[0].status === 'hasWatch', '乱序到达的旧消息不回滚新状态', afterOld.list[0].status);
const repeated = F.jvApplyDeltaToList(afterOld.list, d1, { 'aaa-1': { s: 'hasWatch', t: TNOW } });
ck(repeated.changed === false || repeated.list[0].status === 'hasWatch', '重复消息不产生状态抖动');

console.log('=== 8. 断网 / 写失败：存储不可用时不抛异常、内存侧仍一致 ===');
const noGM = new Function('return (function(){' +
  'var setTimeout=function(){return 0;},clearTimeout=function(){};' +
  u3Decls + '\njvU3_SyncMirror={}, jvU3_SyncTomb={};\n' + block +
  '\nreturn {mark:jvSyncTombMark, save:jvSyncTombSave, flush:jvSyncTombFlush, apply:jvApplyDeltaToList,' +
  ' tombOf:jvSyncTombOf};})()')();
let noErr = null, saveOk = null;
try { noGM.mark('off-1', Date.now(), 'oid-off'); saveOk = noGM.save(); } catch (e) { noErr = e.message; }
ck(noErr === null, 'GM 存储不可用时写墓碑不抛异常', noErr || 'ok');
ck(saveOk === false, '写墓碑失败返回 false（不假装成功）', String(saveOk));
ck(!!noGM.tombOf('off-1'), '内存侧墓碑仍生效（下次启动重试落盘）');

console.log('=== 9. 写端协议形态：同一旧键、唯一写点、保留旧式字段 ===');
ck(count(/GM_setValue\(JV_SYNC_DELTA_KEY/g) === 2 && /function jvImportNotifyAfterSuccess/.test(s), '常规增量与导入/恢复通知共用同一旧键（两个生产分支）', 'n=' + count(/GM_setValue\(JV_SYNC_DELTA_KEY/g));
ck(/GM_setValue\(JV_SYNC_DELTA_KEY, \{ from:jvInstanceId,[\s\S]{0,200}?changes:changes/.test(s), '写端载荷仍保留顶层 changes（旧版可读）');
ck(/GM_setValue\(JV_SYNC_DELTA_KEY, \{ from:jvInstanceId,[\s\S]{0,120}?v:/.test(s), '写端载荷带协议版本 v');
ck(count(/Object\.assign\(__jvPendingRemoteDelta/g) === 0, '隐藏期暂存不再对 changes 裸 Object.assign', 'n=' + count(/Object\.assign\(__jvPendingRemoteDelta/g));
ck(/jvSyncMergeChange\(/.test(s), '同 key 合并走版本元组函数 jvSyncMergeChange');

console.log('=== 10. V-3 启动顺序：先挂监听再补读 ===');
const stStart = s.indexOf('async function jvSyncStartup');
const stBody = s.slice(stStart, s.indexOf('const __jvOrigSetItemFn = setItem_fn;'));
const iListen = stBody.indexOf('GM_addValueChangeListener(JV_SYNC_DELTA_KEY');
const iRead = stBody.indexOf('GM_getValue(JV_SYNC_DELTA_KEY');
ck(iListen > 0 && iRead > iListen, 'jvSyncStartup 先挂监听再补读 delta', 'listen=' + iListen + ' read=' + iRead);

console.log('=== 11. B3 设置版本元组：本地与镜像同一元组、同毫秒按实例 ID 决胜、键级 patch ===');
// 为什么：设置是「整对象读改写 + 只比 ts」，两个标签同毫秒各存一次会后写者覆盖先写者，
// 且整对象回写会把别人刚改的键覆盖回旧值。这里把 B3 的三条契约钉死。
const verStart = s.indexOf('function jvSettingInstNow()');
const verEnd = s.indexOf('function jvReadMirrorSetting()');
const verBlock = s.slice(verStart, verEnd).replace(/typeof jvInstanceId === "string" \? jvInstanceId : ""/,
  '"PROBE"');
let VB = null, vbErr = null;
try {
  VB = new Function('return (function(){' + verBlock + '\nreturn {inst:jvSettingInstNow,newer:jvSettingVerNewer,cmp:jvSettingInstNewer};})()')();
} catch (e) { vbErr = e.message; }
ck(vbErr === null && !!VB, '设置版本元组区块可独立执行', vbErr || 'ok');
if (VB) {
  ck(VB.inst() === 'PROBE', '实例 ID 复用 jvInstanceId（不额外持久化）', VB.inst());
  ck(VB.newer(2000, 'A', 1000, 'B') === true, 'ts 更大者胜（与旧语义一致）', 'r=' + VB.newer(2000, 'A', 1000, 'B'));
  ck(VB.newer(1000, 'A', 2000, 'B') === false, 'ts 更小者不胜', 'r=' + VB.newer(1000, 'A', 2000, 'B'));
  ck(VB.newer(1500, 'INST-B', 1500, 'INST-A') === true, '同毫秒时实例 ID 字典序较大者胜出', 'r=' + VB.newer(1500, 'INST-B', 1500, 'INST-A'));
  ck(VB.newer(1500, 'INST-A', 1500, 'INST-B') === false, '同毫秒决胜与入参顺序无关（交换同结论）', 'r=' + VB.newer(1500, 'INST-A', 1500, 'INST-B'));
  ck(VB.newer(1500, '', 1500, '') === false, '完全相等时不确定胜出（不发生无谓覆盖）', 'r=' + VB.newer(1500, '', 1500, ''));
  ck(VB.newer(1500, 'INST-A', 1500, '') === true, '老数据（无实例 ID）遇到新写入时让位', 'r=' + VB.newer(1500, 'INST-A', 1500, ''));
}
ck(/GM_setValue\(JV_SYNC_SETTING_KEY, \{ __jv_ts: ts, __jv_inst: inst, data: settingObj \}\)/.test(s), '镜像载荷携带版本元组 {ts, inst}');
ck(/function jvWriteMirrorSetting\(settingObj, ver\)/.test(s), '镜像写封装可接收外部版本元组（本地与镜像同一元组）');
const svBody = s.slice(s.indexOf('async saveSetting(settingObj) {'), s.indexOf('async patchSetting(partial) {'));
ck(/const ver = \{ ts: ts, inst: jvSettingInstNow\(\) \};/.test(svBody), 'saveSetting 显式构造同一条版本元组');
ck(svBody.indexOf('jvWriteMirrorSetting(settingObj, ver)') > 0, 'saveSetting 把该元组交给镜像写入');
ck(/await this\.forage\.setItem\(JV_SYNC_SETTING_VER_KEY, ver\)/.test(svBody), 'saveSetting 把该元组落在本域（下一次比较读得到）');
const patchStart = s.indexOf('async patchSetting(partial) {');
const patchBody = s.slice(patchStart, s.indexOf('async saveSettingItem(key, value) {'));
ck(patchStart > 0, '存在键级 patchSetting');
ck(/for \(let i = 0; i < keys\.length; i\+\+\) base\[keys\[i\]\] = partial\[keys\[i\]\];/.test(patchBody), 'patchSetting 只合并增量键，不整对象回写');
ck(patchBody.indexOf('jvSerialWrite') > 0, 'patchSetting 的「读-合并-写」整段独占写队列（不与 car_list 写交错）');
const ssiBody = s.slice(s.indexOf('async saveSettingItem(key, value) {'), s.indexOf('async importData(jsonData) {'));
ck(/await this\.patchSetting\(partial\)/.test(ssiBody), 'saveSettingItem 改走键级 patch（M-06 收口）');
ck(/await storageManager\.saveSetting\(settingObj\)/.test(s) || /saveSetting\(settingObj\);/.test(s), 'saveSetting 整对象写口仍保留（导入/批量设置仍可用）');
ck(/for \(const k in settingObj\) latestObj\[k\] = settingObj\[k\];/.test(svBody), 'saveSetting 在队列内先并库中最新值再写（不吃掉别人刚改的键）');
ck(/const JV_SYNC_SETTING_VER_KEY = "setting_ver";/.test(s), '本域版本元组键已定义');
ck(/const JV_SYNC_SETTING_TS_KEY = "setting_ts";/.test(s), '旧时间戳键仍保留（向后兼容老数据）');
ck(/await this\.forage\.getItem\(JV_SYNC_SETTING_VER_KEY\)/.test(s), 'getSetting 读本域版本元组');
ck(/jvSettingVerNewer\(mirrorObj\.ts, mirrorObj\.inst, localTs, localInst\)/.test(s), 'getSetting 用统一元组比较函数');
ck(/inst: String\(v\.__jv_inst == null \? "" : v\.__jv_inst\)/.test(s), '镜像读取带回实例 ID（老镜像按空串兼容）');

console.log('=== 12. Q-5 验收门③：新版→旧版明确降级，不静默宣称完整兼容 ===');
// 为什么：旧脚本收到新 delta 后只会按旧逻辑更新已有记录的状态，新增/删除对它是不可见的。
// 这里的契约是「协议不崩 + 界面说清楚」，不是「看起来完全兼容」。谁把这条提示删了，
// 就等于对用户静默承诺了一个它做不到的能力，所以用门钉死。
ck(/const JV_SYNC_LEGACY_HINT = /.test(s), '存在旧版对端提示文案常量');
ck(/JV_SYNC_LEGACY_HINT/.test(s) && /需要两边都升级|升级后才会生效/.test(s), '提示文案写明「需两边升级后才生效」');
const hintStart = s.indexOf('function jvSyncNotePeerVersion(delta) {');
const hintEnd = hintStart > 0 ? s.indexOf('\n}', hintStart) + 2 : -1;
const hintBody = hintStart > 0 ? s.slice(hintStart, hintEnd) : '';
ck(hintStart > 0 && hintBody.length > 20, '存在旧版对端判定函数');
const remoteStart = s.indexOf('async function jvSyncOnRemote(delta){');
const remoteEnd = s.indexOf('/* ===== 批次1 项①新增块 START', remoteStart);
const remoteBody = remoteStart > 0 && remoteEnd > remoteStart ? s.slice(remoteStart, remoteEnd) : '';
ck(remoteBody.indexOf('jvSyncNotePeerVersion(delta)') > 0, '接收端在合并前先做版本协商');
let H = null, hErr = null;
try {
  H = new Function('var __shown=[];' +
    'var JV_SYNC_PROTO_V2=2;' +
    'var JV_SYNC_LEGACY_HINT="HINT";' +
    'var __jvLegacyPeerSeen={};' +
    'var show={info:function(m){__shown.push(m);}};' +
    'var jvSyncWarn=function(){};' +
    hintBody +
    '\nreturn {note:jvSyncNotePeerVersion, shown:__shown};')();
} catch (e) { hErr = e.message; }
ck(hErr === null && !!H, '旧版对端判定函数可独立执行', hErr || 'ok');
if (H) {
  H.note({ v: 2, changes: {} });
  ck(H.shown.length === 0, '对端是新版时不提示（不误报）', 'shown=' + H.shown.length);
  H.note({ changes: {} });
  ck(H.shown.length === 1, '对端无 v 字段（真旧脚本）时提示一次', 'shown=' + H.shown.length);
  H.note({ v: 1, changes: {} });
  H.note({ v: 1, changes: {} });
  ck(H.shown.length === 1, '同一版本组合重复到达不刷屏（提示去重）', 'shown=' + H.shown.length);
  H.note(null);
  ck(H.shown.length === 1, '空 delta 不抛异常也不提示', 'shown=' + H.shown.length);
}

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
