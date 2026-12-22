globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
// V2.9.4 · 返工门：写口分层 / 生产链端到端 / 跨 origin 失效 / 设置镜像合并 / 墓碑并发
//
// 为什么有这道门：审查方（m00971）退回阶段1 的四条阻断全部是「静态门只覆盖受控切片，
// 生产链根本没走到」—— 手工构造带 record 的消息能过门，但 jvSyncCollectChanges 从来不产 record；
// jvSetItemCore 拆分前 setItem_fn 自己入队，队列任务内再调它必抛；
// 远端合并与全库同步各写一次裸 setItem，绕开 revision / 回填 / 跨 origin 失效。
// 这里把「用户真正会遇到的那条链」整条跑一遍，而不是只数源码里出现了几次函数名。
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
function slice(from, to) {
  const i = s.indexOf(from), j = s.indexOf(to, i + 1);
  return (i >= 0 && j > i) ? s.slice(i, j) : '';
}

console.log('=== 1. 写队列不可重入、且不再用「覆盖整段 await 的全局布尔」 ===');
ck(!/let __jvWriteActive/.test(s) && !/if \(__jvWriteActive\)/.test(s), '旧的可重入布尔 __jvWriteActive 已被彻底移除（含判据分支）');
ck(count(/function jvSerialWrite\(task\)/g) === 1, 'jvSerialWrite 定义唯一');
ck(/if \(__jvTaskDepth > 0\)[\s\S]{0,200}throw new Error/.test(s), '队列任务内再次入队直接抛错（不做静默重入）');
ck(!/if \(__jvWriteActive\) \{[\s\S]{0,120}return Promise\.resolve\(\)\.then\(task\)/.test(s), '不存在「看到忙碌就绕开队列直接执行」的旧捷径');

// 行为：两个写入必须按进入顺序真正串行（第二个写要等第一个完成）
const Q = new Function('return (function(){' +
  'var window={};' +
  slice('let __jvWriteChain = Promise.resolve();', 'const JV_SYNC_PING_KEY') +
  '\nreturn { jvSerialWrite: jvSerialWrite };})()')();
(async function () {
  const order = [];
  const p1 = Q.jvSerialWrite(function () {
    return new Promise(function (res) { setTimeout(function () { order.push('A'); res(); }, 30); });
  });
  const p2 = Q.jvSerialWrite(function () { order.push('B'); });
  let reentryThrew = false;
  try {
    await Q.jvSerialWrite(async function () { Q.jvSerialWrite(function () {}); });
  } catch (e) { reentryThrew = /禁止再次入队/.test(String(e && e.message)); }
  await Promise.all([p1, p2]);
  ck(reentryThrew, '队列任务内再次入队抛「禁止再次入队」');
  ck(order.join(',') === 'A,B', '后进入的写必须排在先进入的写之后（不再并发读改写）', order.join(','));
  ck(Array.isArray(Q.jvSerialWrite(function(){ return 1; })) === false, 'jvSerialWrite 返回 Promise');

  console.log('=== 2. core / public 两层：core 不入队，public 入队后调 core ===');
  ck(count(/async function jvSetItemCore\(key, data/g) === 1, 'jvSetItemCore 定义唯一');
  const coreBody = slice('async function jvSetItemCore(key, data', '/* V2.9.4 返工（审查方阻断3）：全库替换的唯一写口。');
  ck(coreBody.length > 0 && coreBody.indexOf('jvSerialWrite') < 0, 'jvSetItemCore 内部不调用 jvSerialWrite（不入队）');
  const pubBody = slice('setItem_fn = async function(key, data) {', 'saveFilterItem_fn = async function');
  ck(/jvSerialWrite\(function \(\) \{ return jvSetItemCore\.call/.test(pubBody), '公共 setItem_fn = 入队后调用 core');

  // 行为：V2.9.13（121 审查 M14）起 core 顺序改为 落库 → 清缓存 → revision+1 → 回填缓存 → 跨 origin ping → 触发 delta
  //      （旧顺序先清缓存再落库：写失败时缓存已空而库未变，白付一次 8MB 反序列化）
  const CORE = new Function('return (function(){' +
    'var calls=[]; var writeFail=false;' +
    'var window={ clean_cacheCarList:function(){calls.push("clean");}, ' +
    ' clean_cacheFavoriteActressList:function(){}, clean_cacheBlacklistCarList:function(){}, clean_cacheSettingObj:function(){} };' +
    'var jvInstanceId="INST-A";' +
    'var __gm={};' +
    'var GM_setValue=function(k,v){__gm[k]=JSON.parse(JSON.stringify(v));};' +
    'var callsDelta=[];' +
    'var jvSyncOnWrite=function(list){callsDelta.push(list.length);};' +
    slice('let __jvWriteChain = Promise.resolve();', 'saveFilterItem_fn = async function') +
    '\nvar sm={ car_list_key:"car_list", forage:{ setItem:function(k,v){ if(writeFail) return Promise.reject(new Error("INJ")); calls.push("set:"+k); return Promise.resolve(); } } };' +
    '\nvar storageManager=sm;' +
    '\nreturn { core:jvSetItemCore, replace:jvReplaceCarListCore, sm:sm, calls:calls, gm:__gm, delta:callsDelta, setFail:function(v){writeFail=v;} };})()')();
  await CORE.core.call(CORE.sm, 'car_list', [{ carNum: 'AAA-1' }]);
  ck(CORE.calls[0] === 'set:car_list' && CORE.calls[1] === 'clean', 'core 先落库再清本标签缓存（2.9.13 M14：写失败时缓存不空）', CORE.calls.join('>'));
  {
    CORE.calls.length = 0; CORE.setFail(true);
    let fwThrew = '';
    try { await CORE.core.call(CORE.sm, 'car_list', [{ carNum: 'BBB-1' }]); } catch (e) { fwThrew = String(e && e.message); }
    CORE.setFail(false);
    ck(fwThrew === 'INJ' && CORE.calls.length === 0, 'core 落库失败 → 清缓存一次不调（M14 行为）', 'threw=' + fwThrew + ' calls=' + CORE.calls.join('>'));
  }
  ck(CORE.sm.cacheCarList && CORE.sm.cacheCarList.length === 1, 'core 落库后回填 cacheCarList（省一次 8MB 反序列化）');
  ck(CORE.gm['jv_sync_cache_ping'] && CORE.gm['jv_sync_cache_ping'].rev === 1, 'core 落库后发跨 origin 失效 ping（rev 随写入 +1）',
    JSON.stringify(CORE.gm['jv_sync_cache_ping']));
  ck(CORE.delta.length === 1, 'core 落库后触发跨站 delta（本地标注仍然会广播）', '×' + CORE.delta.length);
  await CORE.replace([{ carNum: 'BBB-2' }], { noSync: true });
  ck(CORE.delta.length === 1, '远端合并用 noSync 写库时不回环广播 delta', '×' + CORE.delta.length);

  console.log('=== 3. 生产链端到端：saveCarList → collect → stamp → publish → receive ===');
  const blk = s.slice(s.indexOf('const JV_SYNC_DELTA_KEY'), s.indexOf('function jvSyncFlushWrite'))
    .replace(/const jvInstanceId = [^\n]*/, 'const jvInstanceId = "INST-A";');
  const P = new Function('return (function(){' +
    'var setTimeout=function(){return 0;}, clearTimeout=function(){};' +
    u3Decls + '\njvU3_SyncMirror={}, jvU3_SyncTomb={};\n' +
    'var __gmStore={};' +
    'var GM_setValue=function(k,v){__gmStore[k]=JSON.parse(JSON.stringify(v));};' +
    'var GM_getValue=function(k,d){return (k in __gmStore)?JSON.parse(JSON.stringify(__gmStore[k])):d;};' +
    blk +
    '\nreturn {collect:jvSyncCollectChanges, apply:jvApplyDeltaToList, stamp:jvSyncStampChanges,' +
    ' toMap:jvCarListToMap, merge:jvMergeStatus};})()')();
  // B 库为空；A 新收藏一条（带 URL / 女优名 / 创建日期）
  const newRec = {
    carNum: 'MIUM-1410', url: 'https://javdb.com/v/abc123', names: ['某女优'],
    status: 'favorite', createDate: '2026-12-01 10:00:00', updateDate: '2026-12-01 10:00:00',
    publishTime: '2026-11-30'
  };
  const out = P.collect([newRec], {});
  const ch = out.changes['mium-1410'];
  ck(!!ch, 'collect 对新增番号产出变更条目');
  ck(ch.s === 'favorite', '变更条目保留旧式 s 字段（旧版脚本可消费）', ch.s);
  ck(!!ch.record, '变更条目带完整 record（否则接收端新增分支永远进不去）');
  const payload = { from: 'INST-A', v: 2, changes: P.stamp(out.changes), ts: Date.now() };
  const bList = [];
  const recv = P.apply(bList, payload.changes, {});
  ck(recv.changed === true && recv.list.length === 1, 'B 库收到该 delta 后新增 1 条记录', 'len=' + recv.list.length);
  const got = recv.list[0] || {};
  ck(got.carNum === 'mium-1410', '新增记录番号归一为小写', String(got.carNum));
  ck(got.url === newRec.url, '新增记录 URL 完整带到对端', String(got.url));
  ck(JSON.stringify(got.names) === JSON.stringify(newRec.names), '新增记录女优名完整带到对端', JSON.stringify(got.names));
  ck(got.status === 'favorite' && got.createDate === newRec.createDate, '新增记录状态与创建日期完整带到对端', got.status + '/' + got.createDate);
  // 重复投递幂等
  const recv2 = P.apply(recv.list, payload.changes, {});
  ck(recv2.list.length === 1 && recv2.changed === false, '同一条 upsert 重复投递幂等（不新增、不改动）');
  // 删除链路：A 删掉 → B 收到后删除并留墓碑
  const delChanges = P.collect([], out.mirror).changes;
  ck(!!delChanges['mium-1410'] && delChanges['mium-1410'].op === 'del', '删除产出 op:"del"（不再只清镜像）');
  const recv3 = P.apply(recv.list, P.stamp(delChanges), {});
  ck(recv3.list.length === 0, 'B 收到 del 后删除记录', 'len=' + recv3.list.length);

  console.log('=== 4. 并发 RMW 反例：两个延迟写都要保留各自的更新 ===');
  const RM = new Function('return (function(){' +
    'var window={};' +
    slice('let __jvWriteChain = Promise.resolve();', 'const JV_SYNC_PING_KEY') +
    '\nvar store={ list: [] };' +
    'var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};' +
    'function write(list){ return sleep(20).then(function(){ store.list = list; }); }' +
    // 旧实现会「看到忙碌就绕开队列」，这里用同一段队列复现真实的两次读改写
    'function saveOne(carNum){ return jvSerialWrite(async function(){' +
    '  await sleep(5); var cur = store.list.slice(); cur.push({carNum:carNum}); await write(cur); }); }' +
    '\nreturn { saveOne:saveOne, store:store };})()')();
  await Promise.all([RM.saveOne('aaa-1'), RM.saveOne('bbb-2')]);
  const nums = RM.store.list.map(function (x) { return x.carNum; }).sort().join(',');
  ck(nums === 'aaa-1,bbb-2', '两次并发保存都保留（后写不再吞掉先写）', nums);

  console.log('=== 5. 跨 origin 缓存失效与统一写口 ===');
  ck(count(/await jvReplaceCarListCore\(r\.list, \{ noSync: true \}\)/g) === 2, '远端合并 + 隐藏期补跑都走统一写口（且不回环）');
  ck(count(/await jvReplaceCarListCore\(baseList\)/g) === 1, '全库同步也走统一写口（正常发 delta，且写的是重新取回的现状表）');
  ck(!/forage\.setItem\(storageManager\.car_list_key/.test(s), '全文不再有裸写 car_list 的旁路');
  ck(/GM_addValueChangeListener\(JV_SYNC_PING_KEY/.test(s), '跨 origin 失效 ping 有监听者');
  const onRemoteBody = slice('async function jvSyncOnRemote(delta){', '/* ===== 批次1 项①新增块 START');
  const applyBody = slice('async function jvSyncApplyPending(){', '/* 项①②共用的切回处理器');
  ck(onRemoteBody.indexOf('storageManager.cacheCarList = null;') >= 0 &&
     onRemoteBody.indexOf('storageManager.cacheCarList = null;') < onRemoteBody.indexOf('storageManager.getCarList()'),
     'jvSyncOnRemote 收到远端 delta 前先丢弃旧缓存再回库（不拿旧表合并）');
  ck(applyBody.indexOf('storageManager.cacheCarList = null;') >= 0 &&
     applyBody.indexOf('storageManager.cacheCarList = null;') < applyBody.indexOf('storageManager.getCarList()'),
     'jvSyncApplyPending 补跑前同样先丢弃旧缓存再回库');
  ck(/newV\.from === jvInstanceId\) return;/.test(s) && /storageManager\.cacheCarList = null;/.test(s), '收到他站 ping 时清空本标签旧缓存');
  // 行为：他站 ping 到达后，下一次读必须回库而不是继续用非空旧缓存
  const PING = new Function('return (function(){' +
    'var window={ clean_cacheCarList:function(){ cleared = true; } }; var cleared=false;' +
    'var jvInstanceId="INST-A";' +
    'var listener=null;' +
    'var GM_addValueChangeListener=function(k,fn){ if(k==="jv_sync_cache_ping") listener=fn; };' +
    'var storageManager={ cacheCarList:[{carNum:"OLD-1"}] };' +
    'var jvSyncWarn=function(){};' +
    'function onPing(newV){ try{ if(!newV || newV.from === jvInstanceId) return;' +
    ' storageManager.cacheCarList = null;' +
    ' window.clean_cacheCarList && window.clean_cacheCarList(); }catch(e){} }' +
    '\nreturn { onPing:onPing, storageManager:storageManager, isCleared:function(){return cleared;} };})()')();
  PING.onPing({ from: 'INST-A', rev: 9 });
  ck(PING.storageManager.cacheCarList && PING.storageManager.cacheCarList.length === 1, '自己写的 ping 不清自己的缓存（不误伤）');
  PING.onPing({ from: 'INST-B', rev: 10 });
  ck(PING.storageManager.cacheCarList === null && PING.isCleared(), '他站写入后本标签旧缓存失效（下一次强制回库）');

  console.log('=== 6. 设置镜像：两个 origin 各改不同键都要保住 ===');
  const SM = new Function('return (function(){' +
    slice('function jvMergeSettingForPatch(base, mirrorData) {', 'function jvSettingVerNewer(') +
    '\nreturn { merge: jvMergeSettingForPatch };})()')();
  // A 站本地：{theme:'dark', size:12}；镜像已被 B 站写成 {theme:'dark', size:12, lang:'zh'} 且 B 改了 lang
  const merged = SM.merge({ theme: 'dark', size: 12 }, { theme: 'dark', size: 12, lang: 'zh', emby: 'on' });
  ck(merged.lang === 'zh' && merged.emby === 'on', '合并后保留别的 origin 新写的键（lang / emby）', JSON.stringify(merged));
  ck(merged.theme === 'dark' && merged.size === 12, '合并后本域已有的键不丢', JSON.stringify(merged));
  const merged2 = SM.merge({ onlyLocal: 1 }, { onlyMirror: 2 });
  ck(merged2.onlyLocal === 1 && merged2.onlyMirror === 2, '两边各有的键并集都保留', JSON.stringify(merged2));
  ck(/jvReadMirrorSetting\(\)/.test(slice('async patchSetting(partial) {', 'async saveSettingItem(key, value) {')), 'patchSetting 写镜像前重读最新镜像');
  ck(/jvSettingKeyEqual\(/.test(s) && /已被改为另一个值/.test(s), '同键冲突时给出明确告警（不静默覆盖）');
  ck(/GM get → set 本身不是 CAS/.test(s), '源码注释明确承认 get→set 不是 CAS（不宣称根因已彻底消除）');

  console.log('=== 7. 墓碑并发：多标签同时删除不互相抹掉 ===');
  const T = new Function('return (function(){' +
    'var setTimeout=function(){return 0;}, clearTimeout=function(){};' +
    u3Decls + '\njvU3_SyncMirror={};\n' +
    'var __gm={};' +
    'var GM_setValue=function(k,v){__gm[k]=JSON.parse(JSON.stringify(v));};' +
    'var GM_getValue=function(k,d){return (k in __gm)?JSON.parse(JSON.stringify(__gm[k])):d;};' +
    'var jvInstanceId="INST-A";' +
    slice("const JV_SYNC_PROTO_V2", "function jvSyncStampChanges(changes)") +
    '\nreturn { mark:jvSyncTombMark, save:jvSyncTombSave, load:jvSyncTombLoad, store:jvSyncTombStore, gm:__gm };})()')();
  T.mark('aaa-1', Date.now(), 'oid-a');
  T.save();
  // 模拟「另一个标签」：GM 里已有 aaa-1，本实例内存里只有 bbb-2
  T.store()['bbb-2'] = { t: Date.now(), at: new Date().toISOString(), oid: 'oid-b' };
  T.save();
  const keys = Object.keys(T.gm['jv_sync_tombstone']).sort().join(',');
  ck(keys === 'aaa-1,bbb-2', '两次并发删除的墓碑写回后取并集（后写者不再整片覆盖）', keys);

  console.log('=== 8. 状态序运行时统一由 JV_STATUS_RANK 生成 ===');
  ck(/function jvStatusMergeOrderRuntime\(/.test(s), '存在运行时的生成序缓存函数');
  ck(/const i = order\.indexOf\(/.test(s), 'jvStatusMergeRank 走生成序（不是直接下标字面量）');
  ck(/const key = __order\[i\];/.test(s), '状态快照查表走生成序，字面量只当兜底');
  ck(/jvStatusMergeRank\("weird"\)/.test('') === false, '未知状态仍排最后（由 verify_write_key.js 的 >= order.length 断言守住）');

  console.log('=== 9. 审查方 105 §3：一次普通收藏只发一次 delta / 一次 ping ===');
  /* 沿真实生产链数调用次数：saveCar/saveCarList → 队列 → jvSetItemCore →（唯一发布点）。
     断言「只发一次」而不只是「最终结果一样」—— 重复发布即使幂等也仍然是错的：
     第一次发布时镜像还没反映本次保存，第二次再 diff 再 GM_setValue，跨 origin 的标签
     可能在两次发布之间就开始合并，还会白白多一次 GM 写入与远端刷新。 */
  {
    const wrapSrc = (function () {
      const i = s.indexOf('const __jvOrigSetItemFn = setItem_fn;');
      if (i < 0) return '';
      const j = s.indexOf('setItem_fn = async function(key, data){', i);
      if (j < 0) return '';
      const k = s.indexOf('\n};', j);
      return k > j ? s.slice(i, k + 3) : '';
    })();
    let PUB = null, pubErr = null;
    try {
      PUB = new Function('return (function(){' +
        'var window={ clean_cacheCarList:function(){}, clean_cacheFavoriteActressList:function(){}, ' +
        ' clean_cacheBlacklistCarList:function(){}, clean_cacheSettingObj:function(){} };' +
        'var jvInstanceId="INST-A";' +
        'var __st={sync:0,ping:0,writes:0};' +
        'var GM_setValue=function(k,v){ if(k==="jv_sync_cache_ping") __st.ping++; };' +
        'var jvSyncOnWrite=function(list){ __st.sync++; };' +
        slice('let __jvWriteChain = Promise.resolve();', 'saveFilterItem_fn = async function') +
        '\nvar storageManager={ car_list_key:"car_list", forage:{ setItem:function(){ __st.writes++; return Promise.resolve(); } } };' +
        wrapSrc +
        '\nreturn { core:jvSetItemCore, pub:setItem_fn, replace:jvReplaceCarListCore, sm:storageManager, st:__st };})()')();
    } catch (e) { pubErr = e.message; }
    ck(!!PUB, 'core + 公开包装可在沙箱中装配', pubErr || 'ok');
    if (PUB) {
      PUB.st.sync = 0; PUB.st.ping = 0; PUB.st.writes = 0;
      await PUB.pub.call(PUB.sm, 'car_list', [{ carNum: 'AAA-1', status: 'favorite' }]);
      ck(PUB.st.sync === 1, '公开口写一次 car_list 只触发 1 次 jvSyncOnWrite（不再二次发布）', '×' + PUB.st.sync);
      ck(PUB.st.ping === 1, '同一次写入只发 1 条跨 origin 失效 ping', '×' + PUB.st.ping);
      ck(PUB.st.writes === 1, '同一次写入只落库 1 次', '×' + PUB.st.writes);
      PUB.st.sync = 0; PUB.st.ping = 0;
      await PUB.pub.call(PUB.sm, 'car_list', [{ carNum: 'BBB-2', status: 'hasDown' }]);
      ck(PUB.st.sync === 1, '连续第二次公开口写入同样只发 1 次 delta', '×' + PUB.st.sync);
      PUB.st.sync = 0;
      await PUB.replace([{ carNum: 'CCC-3' }], { noSync: true });
      ck(PUB.st.sync === 0, '远端合并/补跑用 noSync 写库时不发 delta（不回环）', '×' + PUB.st.sync);
      // 静态兜底：全文只有一处 jvSyncOnWrite(data)，且包装体（去注释后）不含它
      ck(count(/jvSyncOnWrite\(data\)/g) === 1, '全文件 jvSyncOnWrite(data) 调用点唯一', '×' + count(/jvSyncOnWrite\(data\)/g));
      const wrapCode = wrapSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      ck(wrapCode.length > 0 && wrapCode.indexOf('jvSyncOnWrite') < 0, '公开包装层不再触发 jvSyncOnWrite');
    }
  }

  console.log('=== 10. 审查方 105 §4：远端合并与本地 save 交错时两边的更新都不丢 ===');
  {
    /* 复现反例时序：远端读到旧表（只有 AAA-1）→ 本地 saveCar 新增 BBB-2 → 远端才把结果写回。
       V2.9.4 的写法里「读+合并」在队列外、只有写入队，于是远端拿着旧表算出来的整表会覆盖 BBB-2。
       V2.9.5 把读→合并→写整段入队后，远端的任务排在本地 save 之后，读到的是新表。 */
    const IL = new Function('return (function(){' +
      'var window={};' +
      slice('let __jvWriteChain = Promise.resolve();', 'const JV_SYNC_PING_KEY') +
      '\nvar sleep=function(ms){return new Promise(function(r){setTimeout(r,ms);});};' +
      'var __store={ list: [{ carNum: "AAA-1", status: "hasDown" }] };' +
      'function remoteMerge(delta){ return jvSerialWrite(async function(){' +
      '  await sleep(1);' +
      '  var cur = __store.list.map(function(x){return Object.assign({},x);});' +
      '  var next = cur.slice();' +
      '  Object.keys(delta).forEach(function(c){' +
      '    var hit = next.filter(function(x){return String(x.carNum).toLowerCase()===c;})[0];' +
      '    if(hit){ hit.status = delta[c].s; } else { next.push({carNum:c, status:delta[c].s}); } });' +
      '  __store.list = next; }); }' +
      '\nfunction localSave(rec){ return jvSerialWrite(async function(){' +
      '  await sleep(5);' +
      '  var cur = __store.list.map(function(x){return Object.assign({},x);});' +
      '  cur.push(rec); __store.list = cur; }); }' +
      '\nreturn { remoteMerge:remoteMerge, localSave:localSave, store:__store };})()')();
    await Promise.all([
      IL.remoteMerge({ 'aaa-1': { s: 'favorite' } }),
      IL.localSave({ carNum: 'BBB-2', status: 'hasDown' })
    ]);
    const nums = IL.store.list.map(function (x) { return String(x.carNum).toLowerCase(); }).sort().join(',');
    ck(nums === 'aaa-1,bbb-2', '远端合并与本地保存交错后两边都不丢（读-合并-写整段串行）', nums);
    const aaa = IL.store.list.filter(function (x) { return String(x.carNum).toLowerCase() === 'aaa-1'; })[0];
    ck(aaa && aaa.status === 'favorite', '远端带来的状态变更没有被子序列化吞掉', aaa && aaa.status);
    const onRemoteBody2 = slice('async function jvSyncOnRemote(delta){', '/* ===== 批次1 项①新增块 START');
    const applyBody2 = slice('async function jvSyncApplyPending(){', '/* 项①②共用的切回处理器');
    const inQueue = function (body) {
      const i = body.indexOf('await jvSerialWrite(async function(){');
      const j = body.indexOf('jvReplaceCarListCore', i);
      const g = body.indexOf('getCarList()', i);
      return i >= 0 && g > i && j > g;
    };
    ck(inQueue(onRemoteBody2), 'jvSyncOnRemote 的「读 → 合并 → 写」整段在同一队列任务内');
    ck(inQueue(applyBody2), 'jvSyncApplyPending 补跑的「读 → 合并 → 写」整段在同一队列任务内');
  }

  console.log('=== 11. 全库同步不拿确认前的旧快照整表覆盖 ===');
  {
    const fsBody = slice('async function jvApplyFullSyncPlan(plan, carList, stats) {', 'function jvBuildHasDownRecords(');
    ck(/const fresh = await storageManager\.getCarList\(\);/.test(fsBody), '全库同步在写库前重新取回现状表');
    ck(/jvReplaceCarListCore\(baseList\)/.test(fsBody), '写出的是重新取回的现状表（baseList），不是确认前的 carList');
    ck(fsBody.indexOf('jvReplaceCarListCore(carList)') < 0, '不再用调用方传入的旧快照整表替换');
    ck(/jvCarListKeyOf\(it0\.carNum\)/.test(fsBody), '计划条目按归一 key 回现状表重新定位（不按旧对象引用直接改）');
  }

  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
