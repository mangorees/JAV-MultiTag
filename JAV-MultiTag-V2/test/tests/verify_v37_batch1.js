// V3.7.0 批1 门：A-01 个人评分（1~5 星，留空=未评分） + A-02b 备注/评分进跨站同步
//
// 为什么有这道门：
//   1) 旧增量只比 status，备注/评分改了永远同步不出去，必须由「额外字段指纹」驱动产出变更；
//   2) 旧接收端状态一变就提前 return，会把同一条 record 里的 remark/rating 整段落掉；
//   3) A-01 的字段链路（updateCarInfo / _handleSingleCar / 合并重复 / 编辑框 / 表格列 / 搜索）任意一环漏掉，
//      评分都会「写不进去、看不到、下次写库被抹掉」。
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

console.log('=== 1. 同步协议纯函数（沙箱整段抽出来执行） ===');
const blk = s.slice(s.indexOf('const JV_SYNC_DELTA_KEY'), s.indexOf('function jvSyncFlushWrite'))
  .replace(/const jvInstanceId = [^\n]*/, 'const jvInstanceId = "INST-A";');
let P = null, loadErr = null;
try {
  P = new Function('return (function(){' +
    'var setTimeout=function(){return 0;}, clearTimeout=function(){};' +
    u3Decls + '\njvU3_SyncMirror={}, jvU3_SyncTomb={};\n' +
    'var __gmStore={};' +
    'var GM_setValue=function(k,v){__gmStore[k]=JSON.parse(JSON.stringify(v));};' +
    'var GM_getValue=function(k,d){return (k in __gmStore)?JSON.parse(JSON.stringify(__gmStore[k])):d;};' +
    blk +
    '\nreturn {collect:jvSyncCollectChanges, apply:jvApplyDeltaToList, stamp:jvSyncStampChanges,' +
    ' fromChange:jvSyncRecordFromChange, extraKey:jvSyncExtraKeyOf, toMap:jvCarListToMap};})()')();
} catch (e) { loadErr = e.message; }
ck(!!P, '协议区块可独立执行', loadErr || 'ok');
if (!P) { console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail); process.exit(1); }

console.log('=== 2. collect：备注 / 评分变化必须产出增量 ===');
const base = { carNum: 'AAA-1', url: 'https://x/aaa', names: 'n', status: 'hasDown', createDate: '2026-01-01', updateDate: '2026-01-01' };
const first = P.collect([Object.assign({}, base, { remark: '第一眼', rating: 4 })], {});
const ch1 = first.changes['aaa-1'];
ck(!!ch1, '带备注/评分的记录能产出变更条目');
ck(ch1 && ch1.record && ch1.record.remark === '第一眼', 'record 带 remark', ch1 && ch1.record && ch1.record.remark);
ck(ch1 && ch1.record && ch1.record.rating === 4, 'record 带 rating', ch1 && ch1.record && ch1.record.rating);
ck(ch1 && !!ch1.xk, '变更条目带额外字段指纹 xk', ch1 && ch1.xk);
// 无变化：再 collect 一次不应产出变更（防止每次写库都空广播）
const same = P.collect([Object.assign({}, base, { remark: '第一眼', rating: 4 })], first.mirror);
ck(Object.keys(same.changes).length === 0, '备注/评分未变时不重复产出增量', 'n=' + Object.keys(same.changes).length);
// 只改备注（状态不变）
const onlyRemark = P.collect([Object.assign({}, base, { remark: '改主意了', rating: 4 })], first.mirror);
ck(!!onlyRemark.changes['aaa-1'], '状态不变、只改备注也要产出增量');
// 只改评分（状态与备注均不变）
const onlyRating = P.collect([Object.assign({}, base, { remark: '第一眼', rating: 5 })], first.mirror);
ck(!!onlyRating.changes['aaa-1'], '状态不变、只改评分也要产出增量');
// 清空评分与备注
const cleared = P.collect([Object.assign({}, base, {})], first.mirror);
ck(!!cleared.changes['aaa-1'], '清空备注/评分也要产出增量');
// 旧镜像（只有 {s,t}，无 xk）且本次也无备注/评分：不应误报
const legacyMirror = { 'aaa-1': { s: 'hasDown', t: 123 } };
const noFalse = P.collect([Object.assign({}, base)], legacyMirror);
ck(Object.keys(noFalse.changes).length === 0, '旧镜像 + 无备注/评分 → 不误报空变更', 'n=' + Object.keys(noFalse.changes).length);

console.log('=== 3. apply：接收端必须应用 record 的备注 / 评分 ===');
const A = P.collect([Object.assign({}, base, { remark: 'oiz', rating: 5 })], {}).changes;
const stampedA = P.stamp(JSON.parse(JSON.stringify(A)));
const B0 = [{ carNum: 'aaa-1', url: 'https://x/aaa', names: 'n', status: 'hasDown', remark: '', rating: '' }];
const r1 = P.apply(B0, stampedA, {});
ck(r1.changed === true && r1.list.length === 1, 'B 收到 upsert 后有变化且只有 1 条', 'len=' + r1.list.length);
ck(r1.list[0].remark === 'oiz' && r1.list[0].rating === 5, 'B 记录拿到 remark/rating', r1.list[0].remark + '/' + r1.list[0].rating);
// 状态不同的同时改备注：旧实现会提前 return 丢 record 字段
const A2 = P.stamp(P.collect([Object.assign({}, base, { status: 'favorite', remark: '收藏了', rating: 3 })], {}).changes);
const r2 = P.apply(B0, A2, {});
ck(r2.list[0].status === 'favorite', '状态变化仍生效', r2.list[0].status);
ck(r2.list[0].remark === '收藏了' && r2.list[0].rating === 3, '状态变化时同条 record 的备注/评分也一起生效', r2.list[0].remark + '/' + r2.list[0].rating);
// 新记录（空库）带备注/评分
const r3 = P.apply([], stampedA, {});
ck(r3.list.length === 1 && r3.list[0].remark === 'oiz' && r3.list[0].rating === 5, '空库新增记录也带 remark/rating', r3.list[0].remark + '/' + r3.list[0].rating);
// 幂等：再投一次不应再改
const r4 = P.apply(r1.list, stampedA, {});
ck(r4.changed === false, '重复投递幂等（不再改记录）');
// 旧消息（无 record，只有 {s,t}）仍可用、不凭空新增
const legacy = { 'bbb-2': { s: 'hasWatch', t: Date.now() } };
const r5 = P.apply([{ carNum: 'bbb-2', status: 'waitDown' }], legacy, {});
ck(r5.list.length === 1 && r5.list[0].status === 'hasWatch', '旧式消息兼容不变（只更新已有记录）', r5.list[0].status);

console.log('=== 4. jvSyncRecordFromChange 保留字段口径 ===');
const fromCh = P.fromChange('aaa-1', { s: '', t: 1, record: { carNum: 'aaa-1', url: 'u', status: '', remark: 'r', rating: 2 } });
ck(fromCh && fromCh.remark === 'r' && fromCh.rating === 2, '记录构造保留 remark/rating', fromCh && (fromCh.remark + '/' + fromCh.rating));
const fromOld = P.fromChange('aaa-1', { s: '', t: 1, record: { carNum: 'aaa-1', url: 'u', status: '' } });
ck(fromOld && fromOld.remark === undefined && fromOld.rating === undefined, '旧对端消息不带这两个字段时不强塞空值', JSON.stringify(fromOld));

console.log('=== 5. 评分字段链路（静态断言 + _handleSingleCar 源码核对） ===');
const single = slice('_handleSingleCar(carParam, carList, idempotentDuplicate) {', '\n    async saveCar(carData) {');
ck(/rating: rating/.test(single) && /rating !== undefined && \(carData\.rating = rating\)/.test(single), '_handleSingleCar 新旧分支都写入 rating');
const upd = slice('async updateCarInfo(carParam) {', '\n    async saveCarList(carRecords) {');
ck(/rating: rating/.test(upd) && /carData\.rating = rating;/.test(upd), 'updateCarInfo 解构并写回 rating');
ck(/Number\.isInteger\(ratingNum\) && ratingNum >= 1 && ratingNum <= 5/.test(upd) === false, '校验在编辑框而非写库（写库保留直接写口）');
ck(/if \(!merged\.rating && m2\.rating\) merged\.rating = m2\.rating;/.test(s) || /if \(!merged\.rating && m2\.rating\)/.test(s), '合并重复番号时保留 rating');
// 表格列
ck(/title: "评分",\s*\n\s*field: "rating",/.test(s), '历史表新增「评分」列');
ck(/"★"\.repeat\(Math\.min\(5, Math\.floor\(r\)\)\)/.test(s), '评分列按星级渲染');
// 编辑框 + 校验
const edit = slice('async editRecord(item) {', 'class ReviewPlugin extends BasePlugin {');
ck(/id="edit-rating"/.test(edit) && /min="1" max="5" step="1"/.test(edit), '编辑框有 1~5 评分输入');
ck(/Number\.isInteger\(ratingNum\) \|\| ratingNum < 1 \|\| ratingNum > 5/.test(edit)
  || /!Number\.isInteger\(ratingNum\) \|\| ratingNum < 1 \|\| ratingNum > 5/.test(edit), '编辑框对越界评分报错拦截');
ck(/rating: newRating/.test(edit) && /storageManager\.updateCarInfo\(updatedRecord\)/.test(edit), '保存时把 rating 传给 updateCarInfo');
ck(/remark: newRemark,/.test(edit), '保存仍保留 remark');
// 搜索：备注/评分可查
ck(/const result3 = \(item\.remark \? String\(item\.remark\) : ""\)\.toLowerCase\(\)\.includes\(tempCarNum\)/.test(s), '搜索可命中备注');
ck(/const result4 = "" !== tempCarNum && String\(item\.rating == null \? "" : item\.rating\) === tempCarNum/.test(s), '搜索可按评分精确命中');
// 编辑框高度
ck(/area: \[ "500px", "720px" \]/.test(edit), '编辑框高度已留给新增输入控件');

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
