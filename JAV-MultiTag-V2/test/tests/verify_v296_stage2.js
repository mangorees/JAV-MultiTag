globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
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
// U-3：原 window.__jvSyncMirror 迁入脚本顶层 let；沙箱从产物抽取真实声明段，不硬写真值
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

  console.log('=== 1B. 117 审查 G5：队外不再二次写 journal、清理失败不再静默、脱敏不再被 setting 门控 ===');
  {
    /* G5-a：2.9.10 曾在队外又 setItem 一次 phase:"written" + digest: __dg || undefined——
       会把队列内刚写入的有效 digest 覆盖成 undefined，触发 jvImportVerifyWritten 的降级路径。 */
    const impCodeG5 = impBody.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    ck(count(/phase: "written"/g) === 2, 'phase:"written" 全文只剩两处（清空路径 + 队列内各一；队外第二写已删）', '×' + count(/phase: "written"/g));
    ck(impCodeG5.indexOf('finishedAt') < 0, 'importDataSafe 可执行代码里不再出现 finishedAt（无读取方的字段已随死写入删除）');
    ck(impCodeG5.indexOf('digest: __dg') < 0, '队外不再重算 digest 覆盖队列内结果');
    /* G5-b：三处清理调用的返回值必须被接住（原写法裸 await 丢弃布尔）。 */
    ck(/const cleanupOk = await jvImportCleanupMarks\("", \{ owner: journalOwner, startedAt: startedAt \}\);/.test(impCodeG5), '成功收尾路径把清理返回值存入变量');
    /* 2.9.12（119 N18）：cleanup 返回 {journalCleaned, snapshotCleaned}，
       断言同步改为属性访问形态。 */
    ck(/if \(!cleanupOk\.journalCleaned\) jvWarn\(/.test(impCodeG5), '成功路径清理失败时发可见告警（journalCleaned）');
    ck(/const rollbackCleanupOk = await jvImportCleanupMarks\("", \{ owner: journalOwner, startedAt: startedAt \}\);/.test(impCodeG5), '导入回滚路径同样接住清理返回值');
    ck(/if \(!rollbackCleanupOk\.journalCleaned\) jvWarn\(/.test(impCodeG5), '回滚路径清理失败时发可见告警（journalCleaned）');
    const clearBody = slice('if (!__isClearAll) return await this.importDataSafe(jsonData);', 'async exportData(opts) {');
    ck(clearBody.length > 0 && /const clearCleanupOk = await jvImportCleanupMarks\("", \{ owner: journalOwner, startedAt: startedAt \}\);/.test(clearBody), '清空回滚路径同样接住清理返回值');
    ck(/if \(!clearCleanupOk\.journalCleaned\) jvWarn\(/.test(clearBody), '清空回滚路径清理失败时发可见告警（journalCleaned）');
  }
  {
    /* G5-c：2.9.10 把全部脱敏包在 if (dataMap[this.setting_key] …) 里——库里没有 setting 键时
       整段跳过，备份原样带凭据出库。现在只有「写回脱敏后的 setting」留在 if 内。 */
    const expBodyG5 = slice('async exportDataSafe() {', 'const JV_SANITIZE_MAX_DEPTH');
    ck(expBodyG5.length > 0, '能切出 exportDataSafe 函数体');
    const expCodeG5 = expBodyG5.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const iIf = expCodeG5.indexOf('if (dataMap[this.setting_key]');
    const iClose = expCodeG5.indexOf('}', expCodeG5.indexOf('jvSanitizeCredentials(dataMap[this.setting_key]', iIf));
    ck(iIf >= 0 && iClose > iIf, 'setting 写回仍在 if 门控内');
    ck(expCodeG5.slice(iIf, iClose + 1).indexOf('getSafeDataKeys') < 0, '「写回 setting」的 if 块内不再裹着全键脱敏');
    ck(/const __safeKeys = this\.getSafeDataKeys\(\);/.test(expCodeG5) && expCodeG5.indexOf('const __safeKeys') > iClose, '全键脱敏循环已在 if 块之外（无条件执行）');
    ck(/Object\.keys\(dataMap\)\.forEach\(function \(__k2\)/.test(expCodeG5) && expCodeG5.indexOf('Object.keys(dataMap).forEach') > iClose, '白名单外键脱敏同样在 if 块之外');
    ck(/stats\.removed > 0 && jvInfo\(/.test(expCodeG5) && expCodeG5.indexOf('stats.removed > 0') > iClose, '剥离计数日志也在 if 块之外');
  }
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
    'var GM_setValue=function(){}; var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta";' +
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
      'var __n=0; ' + u3Decls + '\njvU3_SyncMirror={};\nvar GM_setValue=function(){__n++;};' +
      'var jvInstanceId="TEST"; var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta";' +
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
  {
    /* 117 G5-c 行为级断言：库无 setting 键时脱敏仍生效（2.9.10 的 if 门控会让凭据原样出库）。
       切片含方法自身的闭合 }（到 return dataMap; 后的第一个 } 为止），切片自平衡。 */
    const expStart = s.indexOf('async exportDataSafe() {');
    const expRet = s.indexOf('return dataMap;', expStart);
    const expEnd = expRet >= 0 ? s.indexOf('}', expRet) : -1;
    ck(expStart >= 0 && expEnd > expRet, '能定位 exportDataSafe 完整方法体（含闭合括号）');
    const expFn = new Function('jvSanitizeCredentials', 'jvInfo',
      s.slice(expStart, expEnd + 1).replace('async exportDataSafe() {', 'var exportDataSafe = async function () {') +
      '\nreturn exportDataSafe;')(SAN.run, function () {});
    const fakeSm = {
      setting_key: 'setting',
      getSafeDataKeys: function () { return ["car_list", "setting", "favorite_actresses"]; },
      getCredentialKeys: function () { return ["apiKey", "token"]; },
      exportData: async function () { return { favorite_actresses: [{ apiKey: 'LEAK-A' }], leftover: { nested: { token: 'LEAK-B' } } }; }
    };
    const outNoSetting = await expFn.call(fakeSm);
    const jsonOut = JSON.stringify(outNoSetting);
    ck(jsonOut.indexOf('LEAK-A') < 0, '★ 库无 setting 键：favorite_actresses 里的 apiKey 仍被剥离（G5-c 核心反例）', jsonOut.slice(0, 120));
    ck(jsonOut.indexOf('LEAK-B') < 0, '★ 库无 setting 键：白名单外键里的嵌套 token 仍被剥离', jsonOut.slice(0, 120));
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

  /* ================================================================
      === 19. 119 N1/N12 + 121 M1/M6/M7/M12：importData([]) 清空路径的独立行为用例 ===
      背景：清空路径的快照/journal 写在同一个 appData 库，forage.clear() 会把它们一并
      摧毁；写 journal 失败时旧文案承诺「下次启动会自动恢复」，但恢复入口枚举不到任何
      journal，整库永久丢失（119 P0）。修复后兜底依赖清空前读入内存的 rollbackData。
      2.9.13（121 M7）：沙箱 snapshotForImport 改为**真实语义**（整库克隆、不过滤任何键）——
      旧假实现偷偷过滤 jv_import_* 前缀，把 M1（兜底回写复活旧 journal/快照）整个掩盖。
      M1-a/b/c/d：埋裸键 journal+rollback（ANCIENT），clear 后写 journal 失败 → 兜底回写
      **不得**把标记键写回；紧接着的 jvImportRecoverIfNeeded 不得用 ANCIENT 覆盖 PRECIOUS。
      M6（方案②）：N11 的 lease 备份/写回已删，19c 改为行为断言「正常清空后 lease 不存在」。
      M12：importDataSafe 回滚失败的三种文案按 eRollback.code 分支。
      ================================================================ */
  console.log('=== 19. 119 N1/N12 + 121 M1/M6/M7/M12：清空路径 ===');
  {
    const impSlice = slice('async importData(jsonData) {', '/* 108 §二 R2');
    ck(impSlice.length > 0 && impSlice.indexOf('const __isClearAll') >= 0, '能切出 importData 函数体', 'len=' + impSlice.length);

    /* 依赖注入沙箱。jvImportWithExclusiveLock 直接透传任务（跳过真锁）；
       jvImportExclusiveGuard 返回最小 guard；jvSerialWrite 透传；jvSetItemCore 走 __store。
       snapshotForImport 走**真实语义**（121 M7）：整库克隆，不过滤 jv_import_*。 */
    const sandbox = new Function('return (async function(){' +
      'var __store={}, __warn=[], __clearCalls=0, __writeJournalFail=false, __journalSetCount=0;' +
      'var GM_getValue=function(){ return null; };' +
      'var GM_setValue=function(){}; var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta";' +
      'var jvSyncCollectChanges=function(list,prev){ return {changes:{},mirror:prev||{}}; };' +
      'var jvInstanceId="INST-A";' +
      'var jvWarn=function(){ __warn.push([].slice.call(arguments)); };' +
      'var jvSerialWrite=function(task){ return Promise.resolve().then(task); };' +
      'var jvSetItemCore=function(k,v){ __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); };' +
      'var jvImportWithExclusiveLock=function(task){ return Promise.resolve().then(task); };' +
      'var jvImportExclusiveGuard=async function(){ return { owner:"INST-A@1", at: Date.now() }; };' +
      'var jvImportCheckBaseline=async function(){};' +
      'var jvImportStillOwner=async function(){ return true; };' +
      'var window={};' +
      'var fakeForage={' +
      ' getItem:function(k){ return Promise.resolve(__store[k]===undefined?null:JSON.parse(JSON.stringify(__store[k]))); },' +
      ' setItem:function(k,v){ if (k.indexOf("jv_import_journal")>=0) { __journalSetCount++; if (__writeJournalFail && __journalSetCount>=3) { return Promise.reject(new Error("INJECTED_JOURNAL_WRITE_FAIL")); } } __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); },' +
      ' removeItem:function(k){ delete __store[k]; return Promise.resolve(); },' +
      ' keys:function(){ return Promise.resolve(Object.keys(__store)); },' +
      ' iterate:function(cb){ Object.keys(__store).forEach(function(k){ cb(__store[k], k); }); return Promise.resolve(); },' +
      ' clear:function(){ __clearCalls++; Object.keys(__store).forEach(function(k){delete __store[k];}); return Promise.resolve(); } };' +
      'var storageManager={ forage:fakeForage, car_list_key:"car_list", setting_key:"setting",' +
      '  cacheCarList:null, cacheSettingObj:null, _settingVer:null,' +
      '  snapshotForImport: async function(){ var out={}; Object.keys(__store).forEach(function(k){ out[k]=JSON.parse(JSON.stringify(__store[k]===undefined?null:__store[k])); }); return out; } };' +
      slice('const JV_IMPORT_JOURNAL_KEY = "jv_import_journal";', 'const MIGRATION_MIN_VERSION = "1.0.0";') +
      impSlice.replace('async importData(jsonData) {', 'var importData = async function (jsonData) {') +
      '\nreturn { importData: importData, sm: storageManager, store:__store, warn:__warn, clearCount:function(){return __clearCalls;},' +
      ' setJournalFail:function(v){ __writeJournalFail=v; }, journalSets:function(){return __journalSetCount;},' +
      ' resetJournalSets:function(){ __journalSetCount=0; },' +
      ' recover: jvImportRecoverIfNeeded, isMarkKey: jvImportIsMarkKey };})()');
    const SB = await sandbox();
    const importDataBound = SB.importData.bind(SB.sm);

    /* 19-a 正常清空：原数据进快照 → clear → journal/快照清掉 → 返回 cleared:true */
    SB.store['car_list'] = [{ carNum: 'CLEAN-1' }];
    SB.store['setting'] = { theme: 'dark' };
    const rA = await importDataBound([]);
    ck(rA && rA.cleared === true, '19a 清空成功返回 cleared:true', JSON.stringify(rA));
    ck(SB.clearCount() === 1, '19a forage.clear() 恰好被调用一次', '×' + SB.clearCount());
    ck(SB.store['car_list'] === undefined && SB.store['setting'] === undefined, '19a 业务数据已被清空');
    ck(SB.store['jv_import_journal'] === undefined && SB.store['jv_import_rollback'] === undefined, '19a 成功路径 journal 与快照都被清理');
    ck((SB.store['jv_import_lease'] === undefined), '19a 成功路径 lease 也被清掉（空库状态，下次导入重新抢锁）');

    /* 19-b（N1 反例 + 121 M1）clear 之后写 journal 失败：旧实现整库永久丢失 + 假文案；
       新实现用内存 rollbackData 逐键回写。
       121 M1 的坏样例（审查方实测复现）：库里**历史遗留**裸键 jv_import_journal（clearing）
       与 jv_import_rollback（ANCIENT 数据）。旧修复的兜底把 rollbackData（含这两键）整包写回
       → 下次启动 jvImportRecoverIfNeeded 读到 clearing journal → 用 ANCIENT 覆盖刚救回的 PRECIOUS。
       注入点：第 3 次 setItem(journal)（prepared(1) → clearing(2) → written(3)）抛错。 */
    SB.store['car_list'] = [{ carNum: 'PRECIOUS-1' }, { carNum: 'PRECIOUS-2' }];
    SB.store['setting'] = { theme: 'keep' };
    SB.store['jv_import_journal'] = { phase: 'clearing', keys: [], owner: 'INST-Z@9', startedAt: 1000, clearAll: true };
    SB.store['jv_import_rollback'] = { at: 1000, data: { car_list: [{ carNum: 'ANCIENT-1' }], setting: { theme: 'ancient' } } };
    SB.resetJournalSets();
    SB.setJournalFail(true);
    let rB = null, threwB = '';
    try { rB = await importDataBound([]); } catch (e) { threwB = String(e && e.message); }
    SB.setJournalFail(false);
    ck(rB === null && /恢复原有数据/.test(threwB), '19b 写 journal 失败时抛出且文案如实（已恢复原有数据）', threwB.slice(0, 80));
    ck(JSON.stringify(SB.store['car_list']) === JSON.stringify([{ carNum: 'PRECIOUS-1' }, { carNum: 'PRECIOUS-2' }]), '19b ★ N1 核心：内存兜底回写把原数据完整救回（旧实现永久丢失）', JSON.stringify(SB.store['car_list']));
    ck(SB.store['setting'] && SB.store['setting'].theme === 'keep', '19b setting 同样被兜底回写');
    /* 121 M1-a：兜底回写不得把标记键写回 */
    ck(SB.store['jv_import_journal'] === undefined, '19b/M1-a ★ 兜底回写后库中无 clearing journal（旧修复会把裸键 jv_import_journal 复活）', JSON.stringify(SB.store['jv_import_journal']));
    ck(SB.store['jv_import_rollback'] === undefined, '19b/M1-a ★ 兜底回写后库中无旧 rollback 快照（旧修复会把 ANCIENT 快照复活）', JSON.stringify(SB.store['jv_import_rollback']));
    /* 121 M1-b：紧接的启动恢复不得用旧快照覆盖 PRECIOUS */
    const okRec = await SB.recover();
    ck(JSON.stringify(SB.store['car_list']) === JSON.stringify([{ carNum: 'PRECIOUS-1' }, { carNum: 'PRECIOUS-2' }]), '19b/M1-b ★ 启动恢复后 car_list 仍是 PRECIOUS（旧修复：被 ANCIENT 覆盖）', JSON.stringify(SB.store['car_list']));
    ck(SB.store['setting'] && SB.store['setting'].theme === 'keep', '19b/M1-b setting 也未被覆盖');
    ck(okRec !== false || SB.store['car_list'] !== undefined, '19b/M1-b recover 返回不破坏数据（返回值=' + okRec + '）');
    /* 121 M1-c：带后缀的历史遗留标记（新格式 key）同样不复活 */
    SB.store['car_list'] = [{ carNum: 'PRECIOUS-3' }];
    SB.store['jv_import_journal__OLD%401__1000'] = { phase: 'clearing', keys: [], owner: 'OLD@1', startedAt: 1000, clearAll: true };
    SB.store['jv_import_rollback__OLD%401__1000'] = { at: 1000, data: { car_list: [{ carNum: 'ANCIENT-3' }] } };
    SB.resetJournalSets();
    SB.setJournalFail(true);
    let threwC = '';
    try { await importDataBound([]); } catch (e) { threwC = String(e && e.message); }
    SB.setJournalFail(false);
    ck(/恢复原有数据/.test(threwC), '19b/M1-c 带后缀标记场景同样走兜底回滚', threwC.slice(0, 60));
    ck(SB.store['jv_import_journal__OLD%401__1000'] === undefined && SB.store['jv_import_rollback__OLD%401__1000'] === undefined, '19b/M1-c ★ 带后缀的历史标记键没有被兜底复活', JSON.stringify(Object.keys(SB.store).filter(function(k){return k.indexOf('jv_import_')===0;})));
    ck(await SB.recover() !== undefined && JSON.stringify(SB.store['car_list']) === JSON.stringify([{ carNum: 'PRECIOUS-3' }]), '19b/M1-c 启动恢复后仍是 PRECIOUS-3');
    /* 121 M1-d 通用不变量：任何 importData([]) 结束后，store 中除 phase==="restored" 的 journal 外无标记键残留
       （restored journal 是幂等收尾的合法中间态，由下次启动 recover 清掉） */
    const markKeysLeft = Object.keys(SB.store).filter(function (k) { return SB.isMarkKey(k); });
    const badMarks = markKeysLeft.filter(function (k) { const v = SB.store[k]; return !(k.indexOf('jv_import_journal') === 0 && v && v.phase === 'restored'); });
    ck(badMarks.length === 0, '19b/M1-d 不变量：清空结束后无非法标记残留（restored journal 除外）', JSON.stringify(markKeysLeft));
    ck(/恢复/.test(threwB) || /恢复/.test(threwC), '19b/M1 兜底文案提到恢复（与行为一致）');

    /* 19-c（121 M6 方案②）：N11 的 lease 备份/写回已删除——改为行为断言：
       正常清空结束后 lease 不存在（清空与锁释放同 owner 无 locks 时 lease 被 removeItem）。
       旧静态断言 /__leaseBackup/ 与 /setItem\(JV_IMPORT_LEASE_KEY, __leaseBackup\)/ 已删。 */
    SB.store['car_list'] = [{ carNum: 'X' }];
    SB.store['jv_import_lease'] = { owner: 'INST-A@1', at: Date.now() };
    const rC = await importDataBound([]);
    ck(rC && rC.cleared === true, '19c 带 lease 的清空成功');
    ck(SB.store['jv_import_lease'] === undefined, '19c ★ 行为：清空结束后 lease 不存在（方案②：无 locks 环境清空互斥窗口=一次 clear 耗时，已接受）', JSON.stringify(SB.store['jv_import_lease']));
    ck(!/__leaseBackup/.test(impSlice), '19c 源码：N11 的 __leaseBackup 已删（M6 方案②）');
    ck(impSlice.indexOf('getItem(JV_IMPORT_LEASE_KEY)') < 0, '19c 源码：清空路径不再读取 lease 备份');

    /* 19-d 快照兜底的来源声明：rollbackData 在入队前读出（清空失败时它就是唯一救命稻草） */
    const impCodeClear = impSlice.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    ck(impCodeClear.indexOf('snapshotForImport()') < impCodeClear.indexOf('forage.clear()'), '19d 快照读取先于 clear（内存兜底数据在 clear 前就拿到手）');
    /* 121 M1②③ 静态：快照入队前剔除标记键；jvImportRestoreRollback 写回循环同样过滤 */
    ck(/Object\.keys\(rollbackData\)\.forEach\(function \(k\) \{\s*if \(jvImportIsMarkKey\(String\(k\)\)\) delete rollbackData\[k\];\s*\}\)/.test(impCodeClear), '19d/M1② 静态：snapshotForImport 之后、入队之前剔除 rollbackData 中的标记键');
    const restoreSlice = slice('async function jvImportRestoreRollback(sm, mark) {', 'async function jvImportCleanupMarks');
    ck(restoreSlice.length > 0 && /if \(jvImportIsMarkKey\(String\(keys\[i\]\)\)\) continue;/.test(restoreSlice), '19d/M1③ 静态：jvImportRestoreRollback 写回循环过滤标记键（防旧版残留快照）', 'len=' + restoreSlice.length);
    /* 121 M1① 静态：兜底循环过滤标记键 */
    ck(/for \(let __i = 0; __i < __keys\.length; __i\+\+\) \{\s*if \(jvImportIsMarkKey\(String\(__keys\[__i\]\)\)\) continue;/.test(impCodeClear), '19d/M1① 静态：内存兜底循环首行过滤标记键');

    /* 19-e N18 断言：清理返回值拆分后，journalCleaned 决定「下次启动」文案 */
    ck(/clearedOk\.journalCleaned/.test(impCodeClear), '19e 成功收尾读取 journalCleaned（而非整对象真值）');
    ck(/clearCleanupOk\.journalCleaned/.test(impCodeClear), '19e 回滚收尾同样读取 journalCleaned');

    /* 19-f（121 M12）importDataSafe 回滚失败文案按 eRollback.code 分支。
       切 importDataSafe 函数体进沙箱，注入 jvImportRestoreRollback 三种失败形态。 */
    const safeSlice = slice('async importDataSafe(jsonData) {', 'async exportDataSafe() {');
    ck(safeSlice.length > 0 && safeSlice.indexOf('rollbackFailCode') >= 0, '19f 能切出 importDataSafe 且含 rollbackFailCode（M12 已落地）', 'len=' + safeSlice.length);
    {
      /* jvSetItemCore 对 car_list 抛错 → 导入体失败 → 回滚 → restore 抛三种错 */
      const mkFailCore = function () {
        return 'async function(k,v){ if (k==="car_list") { return Promise.reject(new Error("INJECTED_IMPORT_WRITE_FAIL")); } __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); }';
      };
      const runCase2 = async function (restoreImpl) {
        const sbx = await new Function('return (async function(){' +
          'var __store={}, __warn=[];' +
          'var GM_getValue=function(){ return null; }; var GM_setValue=function(){};' +
          'var JV_SYNC_PROTO_V2=2; var JV_SYNC_DELTA_KEY="delta";' +
          'var jvSyncCollectChanges=function(){ return {changes:{},mirror:{}}; };' +
          'var jvInstanceId="INST-A";' +
          'var jvWarn=function(){}; var jvInfo=function(){};' +
          'var jvSerialWrite=function(task){ return Promise.resolve().then(task); };' +
          'var jvSetItemCore=' + mkFailCore() + ';' +
          'var clog={ log:function(){}, warn:function(){}, error:function(){} };' +
          'var MIGRATION_MIN_VERSION_OK=function(){ return true; };' +
          'var getSetting=function(){ return {}; }; var jvWriteMirrorSetting=function(){};' +
          'var jvImportJournalOwner=function(){ return "INST-A"; };' +
          'var jvImportMarkName=function(m,kind){ return kind==="journal" ? "jv_import_journal__INST-A__1" : "jv_import_rollback__INST-A__1"; };' +
          'var jvImportSchemaErrors=function(){ return []; };' +
          'var jvImportDigestOfKeys=async function(){ return "digest"; };' +
          'var jvImportCleanupMarks=async function(){ return { journalCleaned:true, snapshotCleaned:true }; };' +
          'var jvImportNotifyAfterSuccess=function(){};' +
          'var jvImportReleaseGuard=async function(){};' +
          'var jvImportWithExclusiveLock=function(task){ return Promise.resolve().then(task); };' +
          'var jvImportExclusiveGuard=async function(){ return { owner:"INST-A@1", at: Date.now() }; };' +
          'var jvImportCheckBaseline=async function(){};' +
          'var jvImportStillOwner=async function(){ return true; };' +
          'var jvImportRestoreRollback=' + restoreImpl + ';' +
          'var window={};' +
          'var fakeForage={' +
          ' getItem:function(k){ return Promise.resolve(__store[k]===undefined?null:JSON.parse(JSON.stringify(__store[k]))); },' +
          ' setItem:function(k,v){ __store[k]=JSON.parse(JSON.stringify(v)); return Promise.resolve(v); },' +
          ' removeItem:function(k){ delete __store[k]; return Promise.resolve(); },' +
          ' keys:function(){ return Promise.resolve(Object.keys(__store)); },' +
          ' iterate:function(cb){ Object.keys(__store).forEach(function(k){ cb(__store[k], k); }); return Promise.resolve(); },' +
          ' clear:function(){ Object.keys(__store).forEach(function(k){delete __store[k];}); return Promise.resolve(); } };' +
          'var storageManager={ forage:fakeForage, car_list_key:"car_list", setting_key:"setting", cacheCarList:null, cacheSettingObj:null, _settingVer:null,' +
          '  getSafeDataKeys:function(){ return ["car_list","setting"]; }, getCredentialKeys:function(){ return []; },' +
          '  snapshotForImport: async function(){ var out={}; Object.keys(__store).forEach(function(k){ out[k]=JSON.parse(JSON.stringify(__store[k]===undefined?null:__store[k])); }); return out; }, exportData: async function(){ return {}; } };' +
          slice('const JV_IMPORT_JOURNAL_KEY = "jv_import_journal";', 'const MIGRATION_MIN_VERSION = "1.0.0";') +
          safeSlice.replace('async importDataSafe(jsonData) {', 'var importDataSafe = async function (jsonData) {') +
          '\nreturn { importDataSafe: importDataSafe, sm: storageManager, store:__store, warn:__warn };})()')();
        sbx.store['car_list'] = [{ carNum: 'ORIG' }];
        let threw = '';
        try { await sbx.importDataSafe.bind(sbx.sm)({ car_list: [{ carNum: 'NEW' }] }); } catch (e) { threw = String(e && e.message); }
        return { threw: threw, store: sbx.store, sbx: sbx };
      };
      /* ① 无 code：快照读不到 → 「原数据可能已丢失」 */
      const c1 = await runCase2('async function(){ throw new Error("snapshot unreadable"); }');
      ck(/原数据可能已丢失|原数据已丢失/.test(c1.threw) && !/下次启动会自动恢复/.test(c1.threw) && !/已未能/.test(c1.threw), '19f/M12-① 无 code：文案如实「原数据已丢失/可能已丢失」，不承诺自动恢复，无「已未能」语病', c1.threw.slice(0, 100));
      /* ② KEYS_UNREADABLE：快照已写回但键集未收敛 → 承诺重试 */
      const c2 = await runCase2('async function(){ var e = new Error("k"); e.code = "JV_RESTORE_KEYS_UNREADABLE"; throw e; }');
      ck(/写回快照，但无法确认键集收敛；下次启动会重试/.test(c2.threw), '19f/M12-② KEYS_UNREADABLE：文案承诺重试', c2.threw.slice(0, 100));
      /* ③ PRUNE_FAILED：快照写回但多余键未删净 → 承诺重试 */
      const c3 = await runCase2('async function(){ var e = new Error("p"); e.code = "JV_RESTORE_PRUNE_FAILED"; throw e; }');
      ck(/写回快照，但多余键未删净；下次启动会重试/.test(c3.threw), '19f/M12-③ PRUNE_FAILED：文案承诺重试', c3.threw.slice(0, 100));
      /* 静态：旧文案「记录待恢复快照，下次启动会自动恢复」已删 */
      ck(safeSlice.indexOf('记录待恢复快照，下次启动会自动恢复') < 0, '19f/M12 静态：旧假文案已删');
    }
  }

  /* === 20. 121 M5：孤儿回滚快照回收（jvImportRecoverIfNeeded 末尾）===
     旧判据「marks.journal 含对应键」对裸快照恒为真（jvImportMarkKeys 预置裸键
     jv_import_journal 进 journal 列表）→ 裸 jv_import_rollback 永久跳过；
     at 缺失恒跳过；循环无 __readError 防护。
     新判据：逐个读库确认 journal 真实存在；at 缺失直接回收；有 at 的按 7 天阈值。
     用 HELPER（已含 recover + 常量区）直接行为级复测四场景 + keys() 抛错。 */
  console.log('=== 20. 121 M5：孤儿回滚快照回收 ===');
  {
    const DAY = 24 * 60 * 60 * 1000;
    /* 场景 1：裸 jv_import_rollback（无 journal、无后缀）、at=30 天前 → 回收 */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.store['jv_import_rollback'] = { at: Date.now() - 30 * DAY, data: { car_list: [] } };
    await HELPER.recover();
    ck(HELPER.store['jv_import_rollback'] === undefined, '20-1 裸 jv_import_rollback（30 天前、无 journal 指向）被回收', JSON.stringify(Object.keys(HELPER.store)));
    /* 场景 2：带后缀 jv_import_rollback__X__T（无对应 journal）、at=30 天前 → 回收 */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.store['jv_import_rollback__X__1000'] = { at: Date.now() - 30 * DAY, data: { car_list: [] } };
    await HELPER.recover();
    ck(HELPER.store['jv_import_rollback__X__1000'] === undefined, '20-2 带后缀孤儿快照被回收');
    /* 场景 3：at 缺失（旧写法恒跳过）→ 直接回收 */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.store['jv_import_rollback'] = { data: { car_list: [] } };
    await HELPER.recover();
    ck(HELPER.store['jv_import_rollback'] === undefined, '20-3 无时间戳的孤儿快照被回收（旧实现永久跳过）');
    /* 场景 4：新鲜（1h 前）快照 → 保留（可能是别的标签正在导入） */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.store['jv_import_rollback'] = { at: Date.now() - 1 * 60 * 60 * 1000, data: { car_list: [] } };
    await HELPER.recover();
    ck(HELPER.store['jv_import_rollback'] !== undefined, '20-4 1 小时前的新鲜快照被保留');
    /* 场景 5：有对应 journal 真实存在 → 不回收（journal 指向它） */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.store['jv_import_rollback'] = { at: Date.now() - 30 * DAY, data: { car_list: [] } };
    HELPER.store['jv_import_journal'] = { phase: 'restored', keys: [], owner: 'INST-A@1', startedAt: Date.now() - 30 * DAY };
    await HELPER.recover();
    /* 123 O-4：旧断言用 `||`——只清掉一键也算过（restored 幂等收尾应把 rollback 与 journal **两键**都清掉）。改 `&&`。 */
    ck(HELPER.store['jv_import_rollback'] === undefined && HELPER.store['jv_import_journal'] === undefined, '20-5 有 journal 指向的快照由 journal 分支处理（restored → 幂等收尾清掉两键）', JSON.stringify(Object.keys(HELPER.store)));
    /* 场景 6：keys() 抛错 → recover 返回 false 且不 TypeError */
    Object.keys(HELPER.store).forEach(function (k) { delete HELPER.store[k]; });
    HELPER.fail.keysFail = true;
    let okK = null, threwK = '';
    try { okK = await HELPER.recover(); } catch (e) { threwK = String(e && e.message); }
    HELPER.fail.keysFail = false;
    ck(threwK === '' && okK === false, '20-6 keys() 抛错：返回 false 不抛 TypeError', 'ok=' + okK + ' threw=' + threwK.slice(0, 40));
  }

  /* === 21. 121 M13 / M14：G1 守卫命名空间 + jvSetItemCore 写库先于清缓存 === */
  console.log('=== 21. 121 M13 / M14 ===');
  {
    /* M13 静态：G1 守卫绑定前先 off 同命名空间（守卫标志永不复位时的重绑保护） */
    const g1 = slice('function jvEnsureNewSiteEntries() {', 'function jvBindLightSiteHotKey() {');
    ck(g1.length > 0 && /\$\(document\)\.off\("click\.jvNewsiteImgSearch"\)/.test(g1) && /\.on\("click\.jvNewsiteImgSearch"/.test(g1) &&
      g1.indexOf('.off("click.jvNewsiteImgSearch")') < g1.indexOf('.on("click.jvNewsiteImgSearch"'), '21-M13 G1 守卫：绑定前先 off 同命名空间（防重复绑定）', 'len=' + g1.length);
    /* M14 静态：await setItem 在 clean_cache* 之前 */
    const core = slice('async function jvSetItemCore(key, data, opts) {', '/* V2.9.4 返工（审查方阻断3）');
    const pWrite = core.indexOf('await __self.forage.setItem(key, data);');
    const pClean = core.search(/window\.clean_cache/);
    ck(pWrite > 0 && pClean > pWrite, '21-M14 jvSetItemCore：await setItem 在 clean_cache* 之前（写失败不清缓存）', 'write@' + pWrite + ' clean@' + pClean);
    /* M14 行为：用真实 jvSetItemCore 切片（window 桩记录 clean_cache 调用），forage.setItem 拒绝 → 缓存未被清 */
    const jvSetItemCoreSandbox = new Function('window', 'jvBumpListRev', 'jvPingCacheInvalidate', 'storageManager',
      core.replace('async function jvSetItemCore(key, data, opts) {', 'return async function jvSetItemCore(key, data, opts) {') + '\n;');
    const mkSM = function (failWrite) {
      return {
        car_list_key: 'car_list', setting_key: 'setting', favorite_actresses_key: 'fav', blacklist_car_list_key: 'bl',
        cacheCarList: [{ carNum: 'CACHED' }], cacheSettingObj: { a: 1 }, _settingVer: null,
        forage: { setItem: function () { return failWrite ? Promise.reject(new Error('INJECTED_WRITE_FAIL')) : Promise.resolve(); } }
      };
    };
    const mkWindow = function (sm) {
      const w = { cleanCalls: [] };
      w.clean_cacheCarList = function () { w.cleanCalls.push('car'); sm.cacheCarList = null; };
      w.clean_cacheSettingObj = function () { w.cleanCalls.push('setting'); sm.cacheSettingObj = null; };
      w.clean_cacheFavoriteActressList = function () { w.cleanCalls.push('fav'); };
      w.clean_cacheBlacklistCarList = function () { w.cleanCalls.push('bl'); };
      return w;
    };
    const noOp = function () {};
    let m14Threw = '';
    const smFail = mkSM(true), wFail = mkWindow(smFail);
    try { await jvSetItemCoreSandbox(wFail, noOp, noOp, smFail).call(smFail, 'car_list', [{ carNum: 'NEW' }], { noSync: true }); } catch (e) { m14Threw = String(e && e.message); }
    ck(m14Threw === 'INJECTED_WRITE_FAIL' && wFail.cleanCalls.length === 0 && smFail.cacheCarList && smFail.cacheCarList[0].carNum === 'CACHED',
      '21-M14 行为：写库失败 → 缓存未被清、clean_cache 一次未调（旧实现先清缓存再抛错）', 'threw=' + m14Threw + ' clean=' + JSON.stringify(wFail.cleanCalls) + ' cache=' + JSON.stringify(smFail.cacheCarList));
    const smOk = mkSM(false), wOk = mkWindow(smOk);
    let m14OkThrew = '';
    try { await jvSetItemCoreSandbox(wOk, noOp, noOp, smOk).call(smOk, 'car_list', [{ carNum: 'NEW' }], { noSync: true }); } catch (e) { m14OkThrew = String(e && e.message); }
    ck(m14OkThrew === '' && wOk.cleanCalls.join(',') === 'car' && smOk.cacheCarList[0].carNum === 'NEW',
      '21-M14 行为：写库成功 → clean_cache 调用一次且缓存回填为新值', 'threw=' + m14OkThrew + ' clean=' + JSON.stringify(wOk.cleanCalls) + ' cache=' + JSON.stringify(smOk.cacheCarList));
  }

  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);

})();
