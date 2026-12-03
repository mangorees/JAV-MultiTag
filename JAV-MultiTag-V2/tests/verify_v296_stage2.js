// V2.9.6 · 阶段2 门：导入原子化(B5) / 凭据脱敏(B6) / 备份白名单(B7) / 判据同源(B8)
//
// 为什么有这道门：阶段2 的四项改的全是「出错时才看得出来」的路径 ——
// 导入失败要能把库恢复原样、导出不能漏 apiKey、白名单不能混进本机临时态、
// 预判与实删必须是同一个判据。这些光看源码写得对不对不算数，所以：
//   静态断言锁定「结构顺序」（先校验后动库、写在队列里、delta 只发一次）；
//   行为断言用 new Function 装配真实源码切片，跑「失败→回滚」「递归脱敏」「中断恢复」。
'use strict';
const fs = require('fs');
const path = require('path');
const SRC = process.env.JAVMT_SRC || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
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

(async function () {
  console.log('=== 1. B5：校验全部前移，动库之前不再 clear ===');
  const impBody = slice('async importDataSafe(jsonData) {', 'async exportDataSafe() {');
  ck(impBody.length > 0, '能切出 importDataSafe 函数体');
  // 断言前先剥注释：B5 的注释里正当地引用了旧写法 await this.forage.clear()，不剥会误判
  const impCode = impBody.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ck(impCode.indexOf('forage.clear(') < 0, 'importDataSafe 的可执行代码里不再出现 forage.clear()（先清库已被移除）');
  {
    const iSchema = impBody.indexOf('jvImportSchemaErrors(cleanData)');
    const iSnap = impBody.indexOf('this.snapshotForImport()');
    const iJournal = impBody.indexOf('setItem(jname');
    const iQueue = impBody.indexOf('await jvSerialWrite(');
    ck(iSchema >= 0 && iSnap > iSchema, '值 schema 校验早于回滚快照（坏文件不会先把库写坏）', 'schema@' + iSchema + ' snap@' + iSnap);
    ck(iSnapshotBeforeJournal(impBody), '回滚快照先于 journal 落盘（journal 存在就一定有快照可用）');
    ck(iQueue > iJournal && iQueue > iSnap, '整段「清 + 写 + 读回校验」在同一个队列任务里', 'queue@' + iQueue);
    const qBody = impBody.slice(iQueue, impBody.indexOf('} catch (eImport)'));
    ck(/removeItem\(importedKeys\[i\]\)|forage\.removeItem\(importedKeys/.test(qBody), '队列内只清「本次要写的白名单键」，不再是整库 clear');
    ck(/jvSetItemCore\.call\(__sm/.test(qBody), '队列内逐键写入走不入队的 core');
    ck(/noSync: true/.test(qBody), '导入写入统一 noSync（不广播半截表）');
    ck(/forage\.getItem\(k\)/.test(qBody) && /未能落库/.test(qBody), '写完逐键读回校验（写不进去就算失败）');
    ck(/phase: "written"/.test(qBody), '队列内把 journal 推到 written 再出队');
  }
  ck(/jvImportNotifyAfterSuccess\(carListForSync, \{ at: startedAt/.test(impBody), '成功后队外立即补发带 startedAt 的 delta');
  ck(impBody.indexOf('jvImportNotifyAfterSuccess(carListForSync,') > impBody.indexOf('} catch (eImport)'), '补发 delta 在 try/catch 之后（失败路径不会广播）');
  ck(/jvImportRestoreRollback\(this, \{ owner: journalOwner, startedAt: startedAt \}\)/.test(impBody), '失败路径调用回滚');
  ck(/jvImportWithExclusiveLock\(/.test(impBody) && /jvImportExclusiveGuard/.test(impBody), '跨标签互斥走同源锁与 owner 隔离');
  /* === 108 §三：互斥只是「读后判断」，所以至少要做到两点 ===
     ① 动库之前复核一次（别拿着过期的 journal 判断继续干）；
     ② 真正开始写之前再复核一次（此刻对方可能已经开了一个新导入）。 */
  ck(/guard = await jvImportExclusiveGuard\(this, importedKeys, journalOwner, startedAt\)/.test(impBody) && impBody.indexOf('guard = await') < impBody.indexOf('await jvSerialWrite('), '动库前取得同源互斥与固定基线');
  ck(/await jvImportCheckBaseline\(__sm, guard\)/.test(impBody) && /JV_IMPORT_OWNER_LOST/.test(impBody), '提交前复核基线，被接手就让行');
  function iSnapshotBeforeJournal(body) {
    const a = body.indexOf('setItem(rname');
    const b = body.indexOf('setItem(jname');
    return a >= 0 && b > a;
  }

  console.log('=== 2. B5：journal 与被清的库同源（都在 forage），不能写 forage 读 GM ===');
  {
    const readBody = slice('async function jvReadImportJournal(sm, journal)', 'async function jvImportWithExclusiveLock');
    ck(readBody.length > 0 && /forage\.getItem\(journal\.__key\)/.test(readBody) && /forage\.getItem\(jvImportMarkName\(journal/.test(readBody), '唯一 jvReadImportJournal 按新前缀键读，兼容旧键');
    ck(readBody.indexOf('GM_getValue') < 0, 'jvReadImportJournal 不再读 GM 存储（GM 值跨 origin 共享，会误清别站快照）');
    ck(count(/JV_IMPORT_JOURNAL_KEY, null\)/g) === 0, '不存在「写 forage 却用 GM_getValue 读」的旧写法');
  }

  console.log('=== 3. B5 行为：schema 校验与「另一个标签正在导入」判据 ===');
  const HELPER = new Function('return (function(){' +
    'var __store={}, __warn=[];' +
    /* V2.9.6 二次返修（108 §五）：故障注入。setAfter>0 时第 N 次 jvSetItemCore 写抛错，
       用来验证「恢复中途写失败必须保留 journal/rollback」；readFail 让 iterate 抛错，
       用来验证「原库读失败 ≠ 空库」。默认全关，不影响上面的既有用例。 */
    /* V2.9.8 三次返修（110 §五）：再补两类注入 ——
       keysFail 让 forage.keys() 抛错；removeFailKeys 里的键删不掉（返回 reject）。
       这两类正是 110 §五 第①②条指的反例入口。 */
    'var __fail={ setAfter:0, readFail:false, setCalls:0, keysFail:false, removeFailKeys:[] };' +
    'var GM_getValue=function(){ return null; };' +
    'var GM_setValue=function(){}; var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta"; var JV_SYNC_PREFIX="jv_sync:";' +
    'var jvSyncCollectChanges=function(list,prev){ return {changes:{},mirror:prev||{}}; };' +
    'var jvInstanceId="INST-A";' +
    'var jvWarn=function(){ __warn.push([].slice.call(arguments)); };' +
    'var jvSerialWrite=function(task){ return Promise.resolve().then(task); };' +
    'var jvSetItemCore=function(k,v){' +
    '  __fail.setCalls++;' +
    '  if (__fail.setAfter>0 && __fail.setCalls>=__fail.setAfter) { return Promise.reject(new Error("INJECTED_WRITE_FAIL")); }' +
    '  __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); };' +
    'var window={};' +
    'var fakeForage={' +
    ' getItem:function(k){ return Promise.resolve(__store[k]===undefined?null:JSON.parse(JSON.stringify(__store[k]))); },' +
    ' setItem:function(k,v){ __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); },' +
    ' removeItem:function(k){ if (__fail.removeFailKeys.indexOf(k)>=0) { return Promise.reject(new Error("INJECTED_REMOVE_FAIL:"+k)); } delete __store[k]; return Promise.resolve(); },' +
    ' keys:function(){ if (__fail.keysFail) { return Promise.reject(new Error("INJECTED_KEYS_FAIL")); } return Promise.resolve(Object.keys(__store)); },' +
    ' iterate:function(cb){ if (__fail.readFail) { return Promise.reject(new Error("INJECTED_IDB_READ_FAIL")); }' +
    '   Object.keys(__store).forEach(function(k){ cb(__store[k], k); }); return Promise.resolve(); },' +
    ' clear:function(){ Object.keys(__store).forEach(function(k){delete __store[k];}); return Promise.resolve(); } };' +
    'var storageManager={ forage:fakeForage, car_list_key:"car_list", setting_key:"setting",' +
    '  favorite_actresses_key:"favorite_actresses", blacklist_car_list_key:"blacklist_car_list" };' +
    slice('const JV_IMPORT_JOURNAL_KEY = "jv_import_journal";', 'const MIGRATION_MIN_VERSION = "1.0.0";') +
    '\nreturn { schema:jvImportSchemaErrors, busy:jvImportJournalBusy, read:jvReadImportJournal,' +
    ' recover:jvImportRecoverIfNeeded, restore:jvImportRestoreRollback, notify:jvImportNotifyAfterSuccess,' +
    ' digestOf:jvImportDigestOf, digestKeys:jvImportDigestOfKeys, verifyWritten:jvImportVerifyWritten,' +
    ' store:__store, warn:__warn, sm:storageManager, fail:__fail };})()')();
  {
    const e1 = HELPER.schema({ car_list: {} });
    ck(e1.length === 1 && /car_list 应为数组/.test(e1[0]), 'car_list 传对象被拒（审查报告 P1-1 的 {"car_list":{}} 反例）', JSON.stringify(e1));
    const e2 = HELPER.schema({ setting: "abc" });
    ck(e2.length === 1 && /setting 应为对象/.test(e2[0]), 'setting 传字符串被拒', JSON.stringify(e2));
    ck(HELPER.schema({ car_list: [], setting: {} }).length === 0, '形状正确的数据放行');
    ck(HELPER.schema({}).length === 0, '没出现的键不误报');
  }
  {
    const now = Date.now();
    ck(HELPER.busy({ phase: 'writing', owner: 'INST-B@1', startedAt: now - 1000 }, 'INST-A@2') === true, '别的标签正在写 → 判为占用');
    ck(HELPER.busy({ phase: 'writing', owner: 'INST-A@1', startedAt: now - 1000 }, 'INST-A@2') === false, '本标签遗留的中断 journal 不挡自己（交给启动恢复）');
    ck(HELPER.busy({ phase: 'written', owner: 'INST-B@1', startedAt: now - 1000 }, 'INST-A@2') === false, 'written 只是差清理 → 不算占用');
    ck(HELPER.busy({ phase: 'writing', owner: 'INST-B@1', startedAt: now - 60 * 60 * 1000 }, 'INST-A@2') === false, '超过 5 分钟的 journal 视为崩溃遗留 → 不无限期挡路');
    ck(HELPER.busy(null, 'INST-A@2') === false, '无 journal → 不占用');
  }

  console.log('=== 4. B5 行为：中断恢复真的把库恢复成快照那一刻 ===');
  {
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'OLD-1' }], setting: { theme: 'dark' } } };
    HELPER.store['car_list'] = [{ carNum: 'HALF-WRITTEN' }];
    const ok = await HELPER.recover();
    ck(ok === true, 'jvImportRecoverIfNeeded 报告已恢复', String(ok));
    ck(JSON.stringify(HELPER.store['car_list']) === '[{"carNum":"OLD-1"}]', 'car_list 被恢复成导入前的快照', JSON.stringify(HELPER.store['car_list']));
    ck(HELPER.store['setting'] && HELPER.store['setting'].theme === 'dark', 'setting 一并恢复');
    ck(HELPER.store['jv_import_journal'] === undefined && HELPER.store['jv_import_rollback'] === undefined, '恢复后 journal 与快照都被清掉');
  }
  {
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'SHOULD-NOT-BACK' }] } };
    HELPER.store['car_list'] = [{ carNum: 'IMPORTED-OK' }];
    /* V2.9.8（110 N2）：written 不再无条件信任，标记必须带 owner + 键清单 + 写后摘要。 */
    const dg2 = await HELPER.digestKeys(HELPER.sm, ['car_list']);
    HELPER.store['jv_import_journal'] = { phase: 'written', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 500, digest: dg2 };
    const ok2 = await HELPER.recover();
    ck(ok2 === true, 'written 阶段的中断也返回 true（做了清理）');
    ck(JSON.stringify(HELPER.store['car_list']) === '[{"carNum":"IMPORTED-OK"}]', 'written 阶段不回滚 —— 数据其实已经导入成功', JSON.stringify(HELPER.store['car_list']));
    ck(HELPER.store['jv_import_journal'] === undefined && HELPER.store['jv_import_rollback'] === undefined, 'written 阶段只清残留两键');
  }
  {
    HELPER.store['jv_import_journal'] = { phase: 'clearing', keys: ['car_list'], owner: 'INST-B@9', startedAt: Date.now() - 900 };
    HELPER.store['car_list'] = [{ carNum: 'PARTIAL' }];
    const ok3 = await HELPER.recover();
    ck(ok3 === false && HELPER.store['jv_import_journal'] !== undefined, '快照缺失/读取失败：保留标记、不假装恢复', 'ok=' + ok3);
  }
  {
    HELPER.store['car_list'] = [{ carNum: 'X' }];
    let threw = false;
    try { await HELPER.restore(HELPER.sm); } catch (e) { threw = /没有可用的导入回滚快照/.test(String(e && e.message)); }
    ck(threw, '无快照时 jvImportRestoreRollback 明确抛错（不静默当成功）');
  }

  console.log('=== 4B. 108 R1 反例：恢复中途写失败必须保住 journal 与快照 ===');
  {
    /* 旧实现的致命顺序是 forage.clear() 然后逐键写：第 N 键写失败时库已经空了，
       上层 catch 又把 journal/rollback 一起删掉 —— 第一次失败到第二次启动之间，
       用户既没有数据、也没有「有待恢复」的标记。108 的注入证据：
       PROBE_RECOVERY_WRITE_FAILURE {returned:false,hasOriginal:false,hasJournal:false,hasRollback:false}
       这里是同一发注入的自动化版本：让第 2 次 jvSetItemCore 抛错。 */
    const fresh = { car_list: [{ carNum: 'ORIG-1' }, { carNum: 'ORIG-2' }], setting: { theme: 'old' } };
    HELPER.store['jv_import_rollback'] = { at: 1, data: fresh };
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'HALF' }];
    HELPER.fail.setCalls = 0; HELPER.fail.setAfter = 2;
    let okFail = null;
    try { okFail = await HELPER.recover(); } catch (e) { okFail = 'THREW'; }
    HELPER.fail.setAfter = 0;
    ck(okFail === false, '恢复中途写失败时返回 false（不冒充成功）', String(okFail));
    ck(HELPER.store['jv_import_journal'] !== undefined, '写失败后 journal 仍在（下次启动还能重试）');
    ck(HELPER.store['jv_import_rollback'] !== undefined, '写失败后回滚快照仍在（唯一的原始数据来源）');
    ck(!!(HELPER.store['jv_import_rollback'] && HELPER.store['jv_import_rollback'].data && HELPER.store['jv_import_rollback'].data.car_list && HELPER.store['jv_import_rollback'].data.car_list.length === 2), '快照内容没有被半截写入污染');
    // 反复执行必须收敛（快照可重复恢复）：解除注入后再恢复一次
    const okRetry = await HELPER.recover();
    ck(okRetry === true, '故障解除后重试恢复成功', String(okRetry));
    ck(JSON.stringify(HELPER.store['car_list']) === JSON.stringify(fresh.car_list), '重试后 car_list 收敛到快照内容', JSON.stringify(HELPER.store['car_list']));
    ck(HELPER.store['jv_import_journal'] === undefined && HELPER.store['jv_import_rollback'] === undefined, '只有恢复成功后才清两键');
  }
  {
    /* 恢复不得先 clear：中间失败时库里必须仍有数据，而不是空库。
       这条直接盯住旧实现的 await forage.clear()（先把库清空再逐键写）。 */
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'A' }, { carNum: 'B' }] } };
    HELPER.store['jv_import_journal'] = { phase: 'clearing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'PARTIAL' }];
    HELPER.store['setting'] = { theme: 'imported' };
    HELPER.fail.setCalls = 0; HELPER.fail.setAfter = 1;
    try { await HELPER.recover(); } catch (e) {}
    HELPER.fail.setAfter = 0;
    ck(HELPER.store['car_list'] !== undefined && HELPER.store['setting'] !== undefined, '恢复失败后库里仍有数据（旧实现 clear 后失败会留下空库）', JSON.stringify(HELPER.store['car_list']));
    // 收尾，避免影响后续用例
    await HELPER.recover();
  }

  console.log('=== 4C. 108 R1 反例：无快照时不得替别的 owner 清标记 ===');
  {
    /* §三：jvImportJournalBusy 只是读后判断，不是真互斥。若在「读到无快照」与「清标记」之间
       另一个标签刚开了新导入（owner 变了），就不能替它清 —— 否则对方的中断保护被抹掉。 */
    HELPER.store['jv_import_journal'] = { phase: 'clearing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    delete HELPER.store['jv_import_rollback'];
    // 用 getItem 钩子模拟「读到 journal 后被别的标签改写」：恢复函数内部第二次读会拿到 INST-B
    const origGet = HELPER.sm.forage.getItem;
    let journalReads = 0;
    HELPER.sm.forage.getItem = function (k) {
      if (k === 'jv_import_journal') {
        journalReads++;
        if (journalReads >= 2) return Promise.resolve({ phase: 'clearing', keys: ['car_list'], owner: 'INST-B@2', startedAt: Date.now() });
      }
      return origGet.call(this, k);
    };
    const okSwap = await HELPER.recover();
    HELPER.sm.forage.getItem = origGet;
    ck(okSwap === false, '发现 owner 已被改写时不冒充恢复完成', String(okSwap));
    ck(HELPER.store['jv_import_journal'] !== undefined, '不替别的 owner 清除中断标记（对方仍可自行恢复）');
  }

  console.log('=== 5. B5：导入失败后不广播、成功后只广播一次 ===');
  {
    let notified = 0;
    const N = new Function('return (function(){' +
      'var __n=0; var window={__jvSyncMirror:{}}; var GM_setValue=function(){__n++;};' +
      'var jvInstanceId="TEST"; var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta";' +
      'var JV_SYNC_PREFIX="jv_sync:";' +
      'var jvSyncCollectChanges=function(list,prev){return {changes:{a:{op:"upsert",t:1}},mirror:{a:{s:"",t:1}}};};' +
      'var jvWarn=function(){};' +
      slice('function jvImportNotifyAfterSuccess(carList, meta)', '/* === V2.9.8') +
      '\nreturn { notify:jvImportNotifyAfterSuccess, count:function(){return __n;} };})()')();
    N.notify(null);
    ck(N.count() === 0, 'car_list 缺失时不广播');
    N.notify([{ carNum: 'A' }], { at: 123, key: 'car_list' });
    ck(N.count() === 1, 'car_list 存在时立即广播一次（不经500ms定时器）', '×' + N.count());
  }

  console.log('=== 6. B6：凭据名单补全，且 webDav*2 三连不被拆散 ===');
  {
    const credBody = slice('getCredentialKeys() {', 'async importDataSafe(jsonData) {');
    ck(/["']apiKey["']/.test(credBody), 'getCredentialKeys 含 apiKey（EMBY X-Emby-Token）');
    ck(/["']translateApiKey["']/.test(credBody), 'getCredentialKeys 含 translateApiKey');
    ck(/"webDavUrl2",\s*"webDavUsername2",\s*"webDavPassword2"/.test(credBody), 'webDav*2 三连仍相邻（verify_batch1to4 B4-7 锁）');
    ck(/jvSanitizeCredentials\(dataMap\[this\.setting_key\]/.test(slice('async exportDataSafe() {', 'const JV_SANITIZE_MAX_DEPTH')), 'exportDataSafe 对 setting 走递归脱敏');
  }

  console.log('=== 7. B6 行为：递归脱敏（含嵌套 / 数组 / 大小写变体），且不改入参 ===');
  const SAN = new Function('return (function(){' +
    slice('const JV_SANITIZE_MAX_DEPTH = 8;', '/* ===== V2.9.6 阶段2 B5') +
    '\nreturn { run:jvSanitizeCredentials, isKey:jvIsSensitiveKey };})()')();
  {
    const credKeys = ["webDavPassword", "access_token", "token", "password", "username", "apiKey", "translateApiKey"];
    const input = {
      theme: 'dark',
      apiKey: 'SECRET-EMBY',
      translateApiKey: 'SECRET-TR',
      nested: { password: 'P1', keepMe: 1, deeper: { access_token: 'T1', ok: true } },
      arr: [{ token: 'T2', name: 'n1' }, 'plain'],
      username: 'u1',
      normalKey: 'visible'
    };
    const snapshot = JSON.stringify(input);
    const stats = { removed: 0, names: [], byRegex: 0 };
    const out = SAN.run(input, credKeys, stats, 0);
    ck(JSON.stringify(input) === snapshot, '脱敏不改入参（返回新对象）');
    ck(out.theme === 'dark' && out.normalKey === 'visible', '非敏感设置项原样保留');
    ck(!('apiKey' in out) && !('translateApiKey' in out), 'apiKey / translateApiKey 被剥离');
    ck(!('username' in out), 'username 被剥离');
    ck(out.nested && !('password' in out.nested) && out.nested.keepMe === 1, '第一层嵌套里的 password 被剥离、其余保留');
    ck(out.nested && out.nested.deeper && !('access_token' in out.nested.deeper) && out.nested.deeper.ok === true, '第二层嵌套里的 access_token 被剥离');
    ck(Array.isArray(out.arr) && out.arr[0] && !('token' in out.arr[0]) && out.arr[0].name === 'n1' && out.arr[1] === 'plain', '数组里的对象同样递归脱敏');
    ck(stats.removed >= 6, '剥离合计数正确', 'removed=' + stats.removed);
    const json = JSON.stringify(out);
    ck(json.indexOf('SECRET-EMBY') < 0 && json.indexOf('SECRET-TR') < 0 && json.indexOf('P1') < 0 && json.indexOf('T1') < 0 && json.indexOf('T2') < 0, '导出结果字符串里不含任何凭据明文');
  }
  {
    const credKeys = ["apiKey"];
    const stats = { removed: 0, names: [], byRegex: 0 };
    const out = SAN.run({ 'api_key': 'A', 'API-KEY': 'B', 'xApiKey': 'C', 'mySecret': 'D', 'dbPasswd': 'E', 'keep': 'F' }, credKeys, stats, 0);
    ck(!('api_key' in out) && !('API-KEY' in out) && !('xApiKey' in out), 'api_key / API-KEY / xApiKey 全被兜住（显式名单 + 正则）');
    ck(!('mySecret' in out) && !('dbPasswd' in out), '名单外的 secret / passwd 也被正则兜住');
    ck(out.keep === 'F', '普通键不被正则误伤');
    ck(stats.byRegex >= 3, '正则命中计数 > 0（说明确实靠兜底规则拦下）', 'byRegex=' + stats.byRegex);
  }
  {
    /* === 成对修订（108 §二 R3 / §五③）===
       旧断言只要求「不抛异常」，于是「超过深度上限原样 return value」这种**泄漏**写法也能过。
       108 的探针 PROBE_DEEP_CREDENTIAL 把它证伪了：12 层对象里塞 apiKey 就整段带出导出文件。
       现在断言的是「深层不得出现任何敏感明文」，而不只是「别炸」。 */
    let deep = { apiKey: 'DEEP' };
    for (let i = 0; i < 12; i++) deep = { child: deep };
    let out = null, threw = false;
    try { out = SAN.run(deep, ["apiKey"], { removed: 0, names: [], byRegex: 0 }, 0); } catch (e) { threw = true; }
    ck(!threw && out && typeof out === 'object', '超过深度上限不抛异常（只停止继续下钻）');
    const deepJson = JSON.stringify(out);
    ck(deepJson.indexOf('DEEP') < 0, '深层 apiKey 的值不出现在导出结果里（R3：旧实现原样放行导致泄漏）', deepJson.slice(0, 120));
    ck(deepJson.indexOf('[已省略：嵌套过深]') >= 0, '超深子树被替换成显式占位（用户能看出「这里被截断」）');
    // 数组同样受深度上限约束
    let deepArr = [{ apiKey: 'DEEP-ARR' }];
    for (let i = 0; i < 12; i++) deepArr = [deepArr];
    const arrOut = SAN.run(deepArr, ["apiKey"], { removed: 0, names: [], byRegex: 0 }, 0);
    ck(JSON.stringify(arrOut).indexOf('DEEP-ARR') < 0, '数组套娃超深时同样不泄漏');
  }
  {
    /* 108 §二 R3②：循环引用。旧实现靠深度上限「跑满 8 层后原样返回」，于是环里的原文
       （这里 name:'x' 与 apiKey:'CYCLE-SECRET'）会整段进导出文件。现在按路径集合判环，重复进入给占位。 */
    const cyc = { name: 'x', apiKey: 'CYCLE-SECRET' }; cyc.self = cyc;
    let threw = false, out = null;
    try { out = SAN.run(cyc, ["apiKey"], { removed: 0, names: [], byRegex: 0 }, 0); } catch (e) { threw = true; }
    ck(!threw, '自引用对象不会把脱敏炸掉');
    const cycJson = JSON.stringify(out);
    ck(cycJson.indexOf('CYCLE-SECRET') < 0, '环里的敏感值不外流');
    ck(cycJson.indexOf('[已省略：循环引用]') >= 0, '环被替换成显式占位', cycJson.slice(0, 160));
    ck(cycJson.length < 400, '输出有界（没有因环而膨胀）', 'len=' + cycJson.length);
  }

  console.log('=== 8. B6：导出日志只报数量不报值 ===');
  {
    const expBody = slice('async exportDataSafe() {', 'const JV_SANITIZE_MAX_DEPTH');
    ck(/stats\.removed > 0 && jvInfo\(/.test(expBody), '导出成功时打印剥离计数');
    ck(expBody.indexOf('JSON.stringify(') < 0, '日志里不拼接完整设置对象（避免明文入日志）');
    ck(/names\.slice\(0, 8\)/.test(expBody), '日志里最多列 8 个键名（不整表罗列）');
  }

  console.log('=== 9. B7：备份白名单不含全库同步快照（Q-1 裁定） ===');
  {
    const safeBody = slice('getSafeDataKeys() {', 'getCredentialKeys() {');
    ck(/return \[/.test(safeBody), '能切到 getSafeDataKeys 的返回体');
    ck(safeBody.indexOf('jv_fullsync_snapshot') < 0, 'getSafeDataKeys 不含 jv_fullsync_snapshot');
    ck(/"car_list"/.test(safeBody) && /"setting"/.test(safeBody), '核心数据键仍在名单内');
    const items = (safeBody.match(/"[a-z_]+"/g) || []).length;
    ck(items === 9, '白名单仍是 9 项（行为未变，只补了注释）', '×' + items);
    ck(/不包含全库同步回滚快照/.test(s), '§7 数据边界说明里对用户明说了这条（文案与实现一致）');
  }

  console.log('=== 10. B8：预判与实删同一个判据 ===');
  {
    const b8 = slice('V2.9.6 阶段2 B8（审查报告 P2-1）', 'hasAnyListBeenModified && await jvSetItemCore');
    ck(b8.length > 0, '能切到 removeNewVideoList 的实现段');
    ck(/const jvRemoveKeys = new Set\(\(carNumList \|\| \[\]\)\.map/.test(b8), '唯一的归一集合 jvRemoveKeys 由 String 归一构建');
    ck(/if \(jvRemoveKeys\.has\(String\(nv\[j\] == null \? "" : nv\[j\]\)\)\) \{ willModify = true; break; \}/.test(b8), '预判走 jvRemoveKeys');
    ck(/const isRemoved = jvRemoveKeys\.has\(String\(carNumString == null \? "" : carNumString\)\);/.test(b8), '实删也走同一个 jvRemoveKeys');
    ck(b8.indexOf('carNumList.includes(') < 0, '不再出现 carNumList.includes（SameValueZero 与 String 归一的混用已消除）');
    ck(b8.indexOf('codeSet') < 0 && b8.indexOf('codeRaw') < 0, '旧的 codeSet / codeRaw 两套判据已删除');
  }
  {
    // 行为：用源码里的判据表达式跑「列表存数字、调用方传字符串」这个反例
    const setExpr = (s.match(/new Set\(\(carNumList \|\| \[\]\)\.map\(function \(x\) \{ return String\(x == null \? "" : x\); \}\)\)/) || [])[0];
    const predExpr = (s.match(/jvRemoveKeys\.has\(String\(nv\[j\] == null \? "" : nv\[j\]\)\)/) || [])[0];
    const delExpr = (s.match(/jvRemoveKeys\.has\(String\(carNumString == null \? "" : carNumString\)\)/) || [])[0];
    ck(!!setExpr && !!predExpr && !!delExpr, '三个判据表达式都能从源码里取到（不是手写复刻）');
    const build = new Function('carNumList', 'return ' + setExpr);
    // 预判式在源码里是 nv[j]（在 for 循环里逐元素比对），沙箱里换成单元素参数 x 才能真正求值
    const predElem = predExpr.replace(/nv\[j\]/g, 'x');
    const keysA = build(['123']);                 // 调用方传字符串
    const pred = new Function('jvRemoveKeys', 'x', 'return ' + predElem)(keysA, 123);   // 列表里存的是数字
    const del = new Function('jvRemoveKeys', 'carNumString', 'return ' + delExpr)(keysA, 123);
    ck(pred === true, '反例：调用方传 "123"、列表存 123 时预判命中', String(pred));
    ck(pred === del, '预判与实删在同一反例下结果一致（旧实现 pred=true / del=false）', 'pred=' + pred + ' del=' + del);
    ck(del === true, '同一反例下实删也命中（旧实现此处为 false，白付一次整表深拷贝）', String(del));
    const keysB = build(['ABC-1']);
    ck(new Function('jvRemoveKeys', 'x', 'return ' + predElem)(keysB, 'abc-1') === false, '大小写不同不误伤（与旧实现一致，不做额外归一）');
    ck(new Function('jvRemoveKeys', 'x', 'return ' + predElem)(keysA, 999) === false, '不相关的番号不误伤');
  }
  {
    // 连带：摘女优表必须和主写在同一队列槽位内，且公开入口仍入队
    const saveBody = slice('async saveCar(carData) {', 'async updateCarInfo(carParam) {');
    ck(/jvSerialWrite\(async \(\) => \{[\s\S]*_removeNewVideoListCore\(\[_nvNum\]\)/.test(saveBody), 'saveCar 在队列任务内完成摘番号（不再出队重排）');
    const batchBody = slice('async batchSaveBlacklistCarList(carDataList) {', 'async removeBlacklistCarList(starId) {');
    ck(/_removeNewVideoListCore\(carNumList\)/.test(batchBody), '批量黑名单同样在队列内摘番号');
    const pubEntry = slice('async removeNewVideoList(carNumList) {', 'async _removeNewVideoListCore(carNumList) {');
    ck(/jvSerialWrite\(async \(\) => \{ await this\._removeNewVideoListCore\(carNumList\); \}\)/.test(pubEntry), '公开入口 removeNewVideoList 自己入队（老调用方语义不变）');
    const coreBody = slice('async _removeNewVideoListCore(carNumList) {', 'V2.9.4 返工（审查方阻断1）：「读 car_list');
    ck(coreBody.indexOf('jvSerialWrite') < 0, 'core 版不再入队（队列内复用不会自锁）');
    ck(/jvSetItemCore\.call\(this, this\.favorite_actresses_key/.test(coreBody), 'core 版落库走 jvSetItemCore');
  }

  console.log('=== 11. 启动兜底接线（108 R4：必须是第一个碰库的动作） ===');
  {
    const iRecover = s.lastIndexOf('jvImportRecoverIfNeeded();');
    const iSync = s.lastIndexOf('jvSyncStartup();');
    ck(iRecover > 0 && iRecover < iSync, '启动时先跑导入中断恢复，再进同步启动', iRecover + ' < ' + iSync);
    ck(count(/await jvImportRecoverIfNeeded\(\)/g) === 1, '恢复入口只接线一次');
    ck(/try \{ await jvImportRecoverIfNeeded\(\); \} catch \(e\)/.test(s), '恢复入口外层有 try/catch（不阻塞启动）');
    /* === 成对修订（108 §二 R4 / §五④）===
       旧断言只要求「恢复在同步启动之前」，于是恢复排在 jvMigrateDb / jvBuildStatusSnapshot /
       jvLoadLinkSetting 之后也算过 —— 而这三处正是会把「半截库」读进内存的地方。
       现在逐个锚点比先后：恢复必须早于每一处收藏/设置读取。 */
    const anchors = [
      ['jvMigrateDb();', 'DB 迁移（会读新库判断该不该搬）'],
      ['jvBuildStatusSnapshot();', '六态快照（首次整页读库）'],
      ['jvLoadLinkSetting().then', '设置读取（读 setting 与镜像）'],
      ['jvBindDelegates(); jvStartObserver();', '列表增强（首轮扫描读库）']
    ];
    anchors.forEach(function (pair) {
      /* 用 lastIndexOf：这些调用在文件里可能先以「别的函数体内同名调用」出现，
         只有启动尾那一次才是真正决定启动顺序的接线点。 */
      const iA = s.lastIndexOf(pair[0]);
      ck(iA > 0 && iRecover < iA, '恢复早于 ' + pair[1], 'recover@' + iRecover + ' < ' + pair[0] + '@' + iA);
    });
    const iPlugin = s.lastIndexOf('pluginManager.processCss().then();');
    ck(iPlugin > 0 && iRecover < iPlugin, '恢复早于插件加载（插件初始化会读设置）', 'recover@' + iRecover + ' < plugin@' + iPlugin);
  }

  console.log('=== 11B. 108 R2 反例：原库读失败不得当空库继续导入 ===');
  {
    /* 旧写法 try { rollbackData = await this.exportData(); } catch (e) { rollbackData = {}; }
       把读失败退化成空快照，接着照常 clear + 写 → 原库没了，救命快照也是空的。
       这里断言源码层面不再有那条 catch-空对象，并且 snapshotForImport 在读失败时抛错。 */
    const snapBody = slice('async snapshotForImport() {', '/* === V2 安全零件（P0）');
    ck(snapBody.length > 0, '能切出 snapshotForImport 函数体');
    ck(/allowEmpty: true/.test(snapBody), 'snapshotForImport 只在「确认空库」时才允许空对象');
    ck(/读取原库失败，已中止导入/.test(snapBody), '读失败有明确的中止文案（不静默）');
    ck(snapBody.indexOf('catch') >= 0 && /throw new Error\("读取原库失败/.test(snapBody), 'catch 里重新抛出而不是吞掉');
    const impNow = slice('async importDataSafe(jsonData) {', 'async exportDataSafe() {');
    ck(/const rollbackData = await this\.snapshotForImport\(\)/.test(impNow), 'importDataSafe 改走 snapshotForImport（不再自己 try/catch 造空对象）');
    const impCode2 = impNow.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    ck(!/rollbackData = \{\}/.test(impCode2), '可执行代码里不再有「读失败 → 空快照」的兜底');
    const expBody2 = slice('async exportData(opts) {', 'async snapshotForImport() {');
    ck(/JV_EXPORT_EMPTY/.test(expBody2), 'exportData 给空库打了 JV_EXPORT_EMPTY 标记（可区分空库与读失败）');
    ck(/typeof this\.forage\.iterate !== "function"/.test(expBody2), 'exportData 先确认读通道可用');
  }
  {
    /* 行为：读通道抛错时必须中止，且已有 rollback 快照不得被覆盖。 */
    const SM = new Function('return (function(){' +
      'var __store={"jv_import_rollback":{at:111,data:{car_list:[{carNum:"KEEP-ME"}]}},"car_list":[{carNum:"OLD"}]};' +
      'var __readFail=true;' +
      'var SM={ forage:{' +
      '  iterate:function(cb){ if(__readFail){ return Promise.reject(new Error("IDB_BOOM")); } Object.keys(__store).forEach(function(k){cb(__store[k],k);}); return Promise.resolve(); },' +
      '  getItem:function(k){ return Promise.resolve(__store[k]); },' +
      '  setItem:function(k,v){ __store[k]=v; return Promise.resolve(v); },' +
      '  removeItem:function(k){ delete __store[k]; return Promise.resolve(); } } };' +
      'SM.exportData=function(opts){ var __o=opts||{};' +
      '  if(!this.forage||typeof this.forage.iterate!=="function"){ throw new Error("无法读取本地数据库（存储实例不可用），已中止导出"); }' +
      '  var m={}; return this.forage.iterate(function(v,k){m[k]=v;}).then(function(){' +
      '    if(0===Object.keys(m).length){ var e=new Error("没有可导出的数据"); e.code="JV_EXPORT_EMPTY"; if(__o.allowEmpty) return m; throw e; }' +
      '    return m; }); };' +
      'SM.snapshotForImport = async function () {' +
      slice('async snapshotForImport() {', '/* === V2 安全零件（P0）').replace('async snapshotForImport() {', '') +
      '\nreturn { SM:SM, store:__store, setReadFail:function(v){__readFail=v;}, setStore:function(v){__store=v;} };})()')();
    let threw = false, msg = '';
    try { await SM.SM.snapshotForImport(); } catch (e) { threw = true; msg = String(e && e.message); }
    ck(threw, '读通道抛错时 snapshotForImport 中止导入（旧实现返回 {}）');
    ck(/读取原库失败，已中止导入/.test(msg), '中止文案说清「本地数据与快照均未改动」', msg.slice(0, 80));
    ck(!!(SM.store['jv_import_rollback'] && SM.store['jv_import_rollback'].data && SM.store['jv_import_rollback'].data.car_list[0].carNum === 'KEEP-ME'), '已有的回滚快照原样保留（没被空对象覆盖）');
    ck(JSON.stringify(SM.store['car_list']) === '[{"carNum":"OLD"}]', '原库数据没被改动');
    // 对照：读通道正常但确实一个键都没有时，允许空快照
    SM.setStore({});
    SM.setReadFail(false);
    const emptySnap = await SM.SM.snapshotForImport();
    ck(JSON.stringify(emptySnap) === '{}', '真·空库仍允许空快照（不误伤首次导入）');
  }

  console.log('=== 12. 导入失败不会静默（调用点已补 catch） ===');
  {
    ck(/catch \(errImport\)/.test(s), '本地文件导入补了 catch 分支');
    ck(/show\.error\("导入失败：" \+ \(errImport && errImport\.message/.test(s), '本地文件导入失败会弹错误提示（原来裸 await 会静默）');
    ck(/show\.error\(err && err\.message \? err\.message : err\)/.test(s), 'WebDAV 导入失败把 message 透给用户');
  }

  console.log('=== 13. 108 R2 同族：DB 迁移的「读失败」不得当成「新库是空的」 ===');
  {
    /* jvMigrateDb 旧写法 try { newSnap[k] = await nf.getItem(k); } catch (e) { newSnap[k] = null; }
       与 R2 是同一个错误：读不到当没有。新库有一个键读失败就可能被判成「新库空」，
       于是拿旧库整表覆盖，把用户新版里攒的收藏冲掉。
       现在的判据：新库任一键读失败 → 本轮直接放弃（不改任何数据）；旧库读失败且其余为空 → 也放弃。 */
    const mgBody = slice('async function jvMigrateDb() {', '// ===== V2-DB-MIGRATE-END =====');
    ck(mgBody.length > 0, '能切出 jvMigrateDb 函数体');
    ck(/let newReadFail = 0, oldReadFail = 0/.test(mgBody), '迁移先记读取失败计数');
    ck(/if \(newReadFail > 0\)/.test(mgBody), '新库读失败有专门的放弃分支');
    ck(mgBody.indexOf('if (newReadFail > 0)') < mgBody.indexOf('jvDbShouldMigrate('), '放弃分支排在「该不该迁移」判定之前（不会带着残缺快照去判）');
    ck(/if \(oldReadFail > 0 && !jvDbSnapshotHasAny\(oldSnap\)\)/.test(mgBody), '旧库读失败且其余为空时也不迁（无法确认旧库真有数据）');
    ck(/已放弃本轮迁移/.test(mgBody), '放弃有可读日志（不静默）');
  }

  console.log('=== 14. 110 §五 反例①②：keys 读失败 / 删多余键失败不得冒充恢复成功 ===');
  {
    /* 旧写法 jvImportRestoreRollback 里：forage.keys() 抛错 → present=null → 直接 return，
       调用方于是认为「恢复完成」并把 journal + 快照一起删掉；删多余键的 removeItem 同样没有汇总。
       这两条注入分别打这两个洞。 */
    const snapData = { car_list: [{ carNum: 'ORIG' }], setting: { theme: 'orig' } };
    HELPER.store['jv_import_rollback'] = { at: 1, data: snapData };
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'HALF' }];
    HELPER.store['LEFTOVER_KEY'] = 'from-import';
    HELPER.fail.keysFail = true;
    let ok1 = null;
    try { ok1 = await HELPER.restore(HELPER.sm); } catch (e) { ok1 = 'THREW:' + (e && e.code); }
    HELPER.fail.keysFail = false;
    ck(ok1 === 'THREW:JV_RESTORE_KEYS_UNREADABLE', 'keys() 读失败时恢复抛 JV_RESTORE_KEYS_UNREADABLE（不再 return 冒充成功）', String(ok1));
    ck(HELPER.store['jv_import_journal'] !== undefined, 'keys 读失败后 journal 仍在（下次启动可重试）');
    ck(HELPER.store['jv_import_rollback'] !== undefined, 'keys 读失败后快照仍在');
  }
  {
    const snapData = { car_list: [{ carNum: 'ORIG' }] };
    HELPER.store['jv_import_rollback'] = { at: 1, data: snapData };
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'HALF' }];
    HELPER.store['LEFTOVER_A'] = 1;
    HELPER.store['LEFTOVER_B'] = 2;
    HELPER.fail.removeFailKeys = ['LEFTOVER_B'];
    let ok2 = null;
    try { ok2 = await HELPER.restore(HELPER.sm); } catch (e) { ok2 = 'THREW:' + (e && e.code) + ':' + ((e.failed && e.failed.length) || 0); }
    HELPER.fail.removeFailKeys = [];
    ck(ok2 === 'THREW:JV_RESTORE_PRUNE_FAILED:1', '删多余键失败时抛 JV_RESTORE_PRUNE_FAILED 并带失败明细', String(ok2));
    ck(HELPER.store['jv_import_journal'] !== undefined && HELPER.store['jv_import_rollback'] !== undefined, '删键失败后两键仍在');
    // 收尾：清掉遗留状态，别影响后续用例
    delete HELPER.store['LEFTOVER_A']; delete HELPER.store['LEFTOVER_B'];
    delete HELPER.store['jv_import_journal']; delete HELPER.store['jv_import_rollback'];
  }

  console.log('=== 15. 110 §五 反例③：journal 删失败 → 不得靠重放旧快照覆盖新数据 ===');
  {
    /* 110 描述的真实丢数据路径：恢复成功 → 删 journal 失败（被 catch 吞掉）→
       下次启动又拿旧快照恢复一遍 → 用户在两次启动之间新收的收藏被抹掉。
       现在的对策是「先推进到 restored 阶段，再删标记」：restored 分支只做幂等收尾，不重放。 */
    const oldData = { car_list: [{ carNum: 'OLD-ONLY' }] };
    HELPER.store['jv_import_rollback'] = { at: 1, data: oldData };
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'PARTIAL' }];
    // 让删除 journal 失败（阶段写入仍可成功）
    const origRemove = HELPER.sm.forage.removeItem;
    HELPER.sm.forage.removeItem = function (k) {
      if (k === 'jv_import_journal') return Promise.reject(new Error('INJECTED_JOURNAL_DELETE_FAIL'));
      return origRemove.call(this, k);
    };
    const okFirst = await HELPER.recover();
    HELPER.sm.forage.removeItem = origRemove;
    ck(okFirst === false, 'journal 删失败时不宣称收尾成功', String(okFirst));
    ck(JSON.stringify(HELPER.store['car_list']) === JSON.stringify(oldData.car_list), '第一次恢复：数据已恢复成快照', JSON.stringify(HELPER.store['car_list']));
    const staged = HELPER.store['jv_import_journal'];
    ck(!!staged && staged.phase === 'restored', '阶段已推进到 restored（下次启动只做幂等收尾）', JSON.stringify(staged && staged.phase));
    // 用户在两次启动之间新收了一条
    HELPER.store['car_list'] = [{ carNum: 'OLD-ONLY' }, { carNum: 'NEW-AFTER-RESTORE' }];
    const okSecond = await HELPER.recover();
    ck(okSecond === true, '重启后只做收尾并成功', String(okSecond));
    ck(JSON.stringify(HELPER.store['car_list']) === JSON.stringify([{ carNum: 'OLD-ONLY' }, { carNum: 'NEW-AFTER-RESTORE' }]),
      '★ 恢复后新增的收藏没有被旧快照重放覆盖', JSON.stringify(HELPER.store['car_list']));
    ck(HELPER.store['jv_import_journal'] === undefined && HELPER.store['jv_import_rollback'] === undefined, '收尾后两键都被清掉');
  }

  console.log('=== 16. 110 §五 反例④：written 与摘要/owner 不匹配时必须保留快照 ===');
  {
    const dg = await HELPER.digestKeys(HELPER.sm, ['car_list']);
    void dg;
    // ① 摘要不符（相当于库其实只写了一半）
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'ORIGINAL' }] } };
    HELPER.store['car_list'] = [{ carNum: 'PARTIAL' }];
    HELPER.store['jv_import_journal'] = { phase: 'written', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 500, digest: 'deadbeef:999' };
    const okBad = await HELPER.recover();
    ck(okBad === false, '摘要不符 → 不宣称完成', String(okBad));
    ck(HELPER.store['jv_import_rollback'] !== undefined, '★ 摘要不符时唯一快照被保留（旧写法会删掉）');
    ck(HELPER.store['jv_import_journal'] !== undefined, '标记也保留，便于下次继续核对');
    // ② 完全没有摘要（旧版本遗留标记）
    HELPER.store['jv_import_journal'] = { phase: 'written', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 500 };
    const okNoDg = await HELPER.recover();
    ck(okNoDg === false && HELPER.store['jv_import_rollback'] !== undefined, '★ 无摘要的 written 标记不再被无条件信任');
    // ③ 摘要正确 → 才允许清理
    const good = await HELPER.digestKeys(HELPER.sm, ['car_list']);
    HELPER.store['jv_import_journal'] = { phase: 'written', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 500, digest: good };
    const okGood = await HELPER.recover();
    ck(okGood === true && HELPER.store['jv_import_rollback'] === undefined, '摘要一致时才清快照');
    // ④ 清空路径的合法空清单
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'X' }] } };
    HELPER.store['jv_import_journal'] = { phase: 'written', keys: [], clearAll: true, owner: 'INST-A@1', startedAt: Date.now() - 500 };
    const okClearAll = await HELPER.recover();
    ck(okClearAll === true, 'clearAll 的空键清单是合法特例（否则每次清空后快照都清不掉）', String(okClearAll));
  }

  console.log('=== 17. 110 N3：journal 读失败必须与「确认没有」区分 ===');
  {
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'KEEP-ME' }] } };
    HELPER.store['car_list'] = [{ carNum: 'HALF' }];
    delete HELPER.store['jv_import_journal'];
    const origGet = HELPER.sm.forage.getItem;
    HELPER.sm.forage.getItem = function (k) {
      if (k === 'jv_import_journal') return Promise.reject(new Error('INJECTED_JOURNAL_READ_FAIL'));
      return origGet.call(this, k);
    };
    const sentinel = await HELPER.read(HELPER.sm);
    const okReadFail = await HELPER.recover();
    HELPER.sm.forage.getItem = origGet;
    ck(!!sentinel && sentinel.__readError === true, '读失败返回带 __readError 的哨兵（旧实现返回 null）', JSON.stringify(sentinel));
    ck(okReadFail === false, '读取失败时恢复不宣称完成', String(okReadFail));
    ck(/无法读取导入中断标记/.test(HELPER.warn.map(function (a) { return String(a[0]); }).join('\n')), '恢复入口在读失败时给出可见告警');
    ck(JSON.stringify(HELPER.store['car_list']) === '[{"carNum":"HALF"}]', 'read-error 场景不动库（保留现场）', JSON.stringify(HELPER.store['car_list']));
    ck(HELPER.store['jv_import_rollback'] !== undefined, 'read-error 场景快照不被删除');
    delete HELPER.store['jv_import_rollback'];
  }

  console.log('=== 18. 110 §五 反例⑤：同域两 owner 争用不互相覆盖 ===');
  {
    /* 恢复途中另一个标签刚开了新导入：owner/startedAt 变了 → 本次恢复不得替它清标记。 */
    HELPER.store['jv_import_rollback'] = { at: 1, data: { car_list: [{ carNum: 'MINE' }] } };
    HELPER.store['jv_import_journal'] = { phase: 'writing', keys: ['car_list'], owner: 'INST-A@1', startedAt: Date.now() - 1000 };
    HELPER.store['car_list'] = [{ carNum: 'PARTIAL' }];
    const origGet = HELPER.sm.forage.getItem;
    let reads = 0;
    HELPER.sm.forage.getItem = function (k) {
      if (k === 'jv_import_journal') {
        reads++;
        /* 第 1 次（入口）返回自己的；第 2 次（收尾前复核）模拟已被 INST-B 接手。 */
        if (reads >= 2) return Promise.resolve({ phase: 'preparing', keys: [], owner: 'INST-B@999', startedAt: Date.now() });
      }
      return origGet.call(this, k);
    };
    const okSwap = await HELPER.recover();
    if (!okSwap || JSON.stringify(HELPER.store['car_list']) !== '[{"carNum":"MINE"}]') console.log('DEBUG_SWAP', okSwap, JSON.stringify(HELPER.store), JSON.stringify(HELPER.warn));
    HELPER.sm.forage.getItem = origGet;
    ck(okSwap === true, '发现被接手时如实返回（数据已恢复）', String(okSwap));
    const j2 = HELPER.store['jv_import_journal'];
    ck(j2 !== undefined, '★ 不替别的 owner 清标记（标记原样留在库里）');
    ck(!!j2 && String(j2.owner) === 'INST-A@1', '不覆盖对方记录：标记内容未被本标签改写', JSON.stringify(j2 && j2.owner));
    ck(JSON.stringify(HELPER.store['car_list']) === '[{"carNum":"MINE"}]', '数据仍已恢复（不因他人接手而放弃恢复）');
    delete HELPER.store['jv_import_journal']; delete HELPER.store['jv_import_rollback'];
  }

  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
