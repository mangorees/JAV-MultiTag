// V3.7.0 Q-S1 门：六态跨站同步「不生效」的静态/纯函数回归
// 覆盖三处根因候选：
//   R1 播种镜像的 t 用 Date.now() 造假时间 → 60s 近窗内按状态 rank 胜，真实低 rank 更新被丢
//   R2 isSeed 只看「镜像为空」→ 空库站点的第一笔收藏被永久吞掉（不广播）
//   R3 journal 补带缺少 v → 对方误报「旧版脚本」
//   R4 旧版提示只有瞬态 toast，日志无痕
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
function slice(from, to) {
  const i = s.indexOf(from), j = s.indexOf(to, i + 1);
  return (i >= 0 && j > i) ? s.slice(i, j) : '';
}

console.log('=== 1. 协议块可独立执行（沙箱） ===');
const blk = slice('const JV_SYNC_DELTA_KEY', 'async function jvSyncOnRemote')
  .replace(/const jvInstanceId = [^\n]*/, 'const jvInstanceId = "INST-B";');
let P = null, loadErr = null;
try {
  P = new Function('return (function(){' +
    'var setTimeout=function(){return 0;}, clearTimeout=function(){};' +
    u3Decls + '\njvU3_SyncMirror={}, jvU3_SyncTomb={};\n' +
    'var __gmStore={};' +
    'var GM_setValue=function(k,v){__gmStore[k]=JSON.parse(JSON.stringify(v));};' +
    'var GM_getValue=function(k,d){return (k in __gmStore)?JSON.parse(JSON.stringify(__gmStore[k])):d;};' +
    'var __pub=0; var jvSyncLibJournalAppend=function(){__pub++;};' +
    blk +
    '\nreturn {collect:jvSyncCollectChanges, apply:jvApplyDeltaToList, merge:jvMergeStatus, toMap:jvCarListToMap,' +
    ' flush:jvSyncFlushWrite, setList:function(l){jvU3_SyncMirror=jvCarListToMap(l,null);},' +
    ' setMirrorRaw:function(m){jvU3_SyncMirror=m;}, mirror:function(){return jvU3_SyncMirror;},' +
    ' setSeeded:function(v){__jvSyncSeeded=v;}, seeded:function(){return __jvSyncSeeded;},' +
    ' gm:function(){return __gmStore;} };})()')();
} catch (e) { loadErr = e.message; }
ck(!!P, '协议区块可独立执行', loadErr || 'ok');
if (!P) { console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail); process.exit(1); }

console.log('=== 2. R1 播种镜像的 t 必须取记录真实写入时刻 ===');
const upd = '2026-12-15 20:00:00';
const seed = P.toMap([{ carNum: 'Q-1', status: 'hasDown', updateDate: upd, createDate: upd }], null)['q-1'];
const exp = Date.parse(upd.replace(' ', 'T'));
ck(!!seed && seed.t === exp, 'jvCarListToMap 用 updateDate 解析出的 ms 作 t', 't=' + (seed && seed.t) + ' exp=' + exp);
ck(Math.abs(Date.now() - seed.t) > 60000, '播种 t 不是 Date.now()（与当前时刻拉开 >60s）', 'diff=' + Math.round((Date.now() - seed.t) / 1000) + 's');
const noDate = P.toMap([{ carNum: 'Q-2', status: 'favorite', updateDate: '' }], null)['q-2'];
ck(!!noDate && Math.abs(Date.now() - noDate.t) < 5000, '无日期字段时回落 Date.now()', 't=' + (noDate && noDate.t));
const keepPrev = P.toMap([{ carNum: 'Q-1', status: 'hasDown', updateDate: upd }], { 'q-1': { s: 'hasDown', t: 12345 } })['q-1'];
ck(keepPrev.t === 12345, '未变条目的旧 t 保留（prev 命中）', 't=' + keepPrev.t);

console.log('=== 3. R1 复现场景：A 站把 hasDown 降为 favorite，B 站应能收到 ===');
// A 站（另一实例）在 t=writeAt 写入 favorite；B 站刚刚播种了 hasDown（t 来自 5 分钟前的 updateDate）
const writeAt = Date.now() - 5 * 60 * 1000;
const deltaA = { from: 'INST-A', v: 2, changes: { 'q-1': { s: 'favorite', t: writeAt, v: 2, op: 'upsert', inst: 'INST-A', oid: 'INST-A#1#x', record: { carNum: 'Q-1', url: 'https://x/q1', names: 'n', status: 'favorite', updateDate: upd } } } };
const localB = [{ carNum: 'Q-1', status: 'hasDown', updateDate: upd }];
const mirrorB = P.toMap(localB, null);
// 先做 B 端 merge 判定：用播种 t（新代码）
const winNew = P.merge({ s: 'hasDown', t: mirrorB['q-1'].t }, deltaA.changes['q-1']);
ck(winNew.s === 'favorite', '修复后：远端 favorite 胜出（时间更晚）', winNew.s);
// 改前的行为：播种 t = Date.now()，落在 60s 近窗 → rank 高者胜 → hasDown(4) > favorite(2) → 丢
const winOld = P.merge({ s: 'hasDown', t: Date.now() }, deltaA.changes['q-1']);
ck(winOld.s === 'hasDown', '改前行为确认：播种 t=Date.now() 时 hasDown 胜，远端 favorite 被丢', winOld.s);
const applied = P.apply(localB, deltaA.changes, mirrorB);
ck(applied.changed && applied.list[0].status === 'favorite', 'jvApplyDeltaToList 端到端产出 favorite', applied.list[0] && applied.list[0].status);

console.log('=== 4. R2 空库站点第一笔收藏必须广播（isSeed 只算一次） ===');
// 启动播种：空库 → mirror={} 且 seeded=true（模拟 jvSyncStartupLate 完成）
P.setSeeded(false);
P.setMirrorRaw({});
const firstList = [{ carNum: 'Q-3', status: 'favorite', url: 'https://x/q3', names: 'n', createDate: upd, updateDate: upd }];
// 启动播种后 seeded 应由 jvSyncStartupLate 置 true；这里直接按新代码调用 setList + setSeeded
P.setList([]); P.setSeeded(true);
P.flush(firstList);
const d1 = P.gm()['jv_sync_delta'];
ck(!!d1 && d1.changes && d1.changes['q-3'] && d1.changes['q-3'].s === 'favorite', '空库站点第一笔 favorites 会广播（修复后）', d1 && Object.keys(d1.changes || {}).join(','));
ck(!!d1 && d1.changes['q-3'] && d1.changes['q-3'].record && d1.changes['q-3'].record.carNum === 'Q-3', '广播带 record 可让对方新增', d1 && d1.changes['q-3'].record && d1.changes['q-3'].record.carNum);
// 改前行为：isSeed = Object.keys(prev).length===0 不看 seeded → 同样调用不广播
const seededAny = P.seeded();
ck(seededAny === true, '播种后 __jvSyncSeeded === true', String(seededAny));
// 第二次写入（已有 seeded）——正常增量
P.gm()['jv_sync_delta'] = null;
const second = [Object.assign({}, firstList[0], { status: 'hasDown', updateDate: '2026-12-15 20:10:00' })];
P.flush(second);
const d2 = P.gm()['jv_sync_delta'];
ck(!!d2 && d2.changes['q-3'] && d2.changes['q-3'].s === 'hasDown', '第二笔（状态变化）正常广播', d2 && d2.changes['q-3'] && d2.changes['q-3'].s);
// 从未播种过且镜像为空 → 仍按 seed 不广播（原语义保留）
P.setSeeded(false); P.setMirrorRaw({}); P.gm()['jv_sync_delta'] = null;
P.flush([Object.assign({}, firstList[0])]);
ck(P.gm()['jv_sync_delta'] === null, '首次未播种 + 空镜像仍是 seed，不广播（保留原语义）', 'seeded=' + P.seeded());
ck(P.seeded() === true, 'seed 后 __jvSyncSeeded 置 true', String(P.seeded()));

console.log('=== 5. R3/R4 源码断言：journal 补带 v、seed 标记、旧版提示入日志 ===');
ck(/jvSyncJournalCatchUp[\s\S]{0,1200}?v:\s*JV_SYNC_PROTO_V2/.test(s), 'jvSyncJournalCatchUp 重放带 v:JV_SYNC_PROTO_V2');
ck((s.match(/__jvSyncSeeded = true;/g) || []).length >= 3, '__jvSyncSeeded 在 StartupLate/采纳快照处被置位', '×' + (s.match(/__jvSyncSeeded = true;/g) || []).length);
ck(/let __jvSyncSeeded = false;/.test(s), '__jvSyncSeeded 声明');
ck(/const isSeed = !__jvSyncSeeded && Object\.keys\(prev\)\.length === 0;/.test(s), 'isSeed 判定带 __jvSyncSeeded');
ck(/jvInfo\(JV_SYNC_LEGACY_HINT/.test(s), '旧版提示写入面板日志 jvInfo');
ck((s.match(/show\.info\(JV_SYNC_LEGACY_HINT\)/g) || []).length === 1, '原 show.info 保留且只一处');
ck((s.match(/GM_setValue\(JV_SYNC_DELTA_KEY/g) || []).length === 2, 'delta 写端仍为 2 处（常规+导入通知）');
ck((s.match(/GM_addValueChangeListener\(JV_SYNC_DELTA_KEY/g) || []).length === 1, 'delta 监听端仍为 1 处');

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
