/* 第二梯队批次D纯函数单元测试：从 src 抽取「DB 迁移」区块，mock 全局后断言。
   覆盖：空库/有数据/幂等三分支判定、值计数、逐表搬迁不覆盖、幂等标记、先搬后验计数、异常静默。 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');

const s = t.indexOf('// ===== V2-DB-MIGRATE-START =====');
const e = t.indexOf('// ===== V2-DB-MIGRATE-END =====');
if (s < 0 || e < 0 || e <= s) {
  console.error('BLOCK_NOT_FOUND s=' + s + ' e=' + e);
  process.exit(2);
}

// ---- mock 环境 ----
function makeForage(initial) {
  const store = Object.assign({}, initial || {});
  return {
    _store: store,
    getItem: (k) => Promise.resolve(k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = v; return Promise.resolve(v); }
  };
}
let localStorageStore = {};
let clogLines = [];
const mockLocalStorage = {
  getItem: (k) => (k in localStorageStore ? localStorageStore[k] : null),
  setItem: (k, v) => { localStorageStore[k] = String(v); },
  removeItem: (k) => { delete localStorageStore[k]; }
};
const mockClog = {
  log: (...a) => clogLines.push('log:' + a.join(' ')),
  warn: (...a) => clogLines.push('warn:' + a.join(' '))
};
let mockStorage = { forage: makeForage(), legacyForage: makeForage() };

let api;
try {
  const block = t.slice(s, e);
  /* R-20（真机修正）：src 已把裸 clog 调用换成 jvWarn/jvInfo（A 组轻量站没有 window.clog）。
     这里把两者桥接到 mockClog，保持「迁移日志含 完成/复核」这两条断言的原始意图不变。 */
  const jvWarn = (...a) => mockClog.warn(...a);
  const jvInfo = (...a) => mockClog.log(...a);
  api = new Function('window', 'storageManager', 'localStorage', 'clog', 'jvWarn', 'jvInfo',
    block + '\nreturn { JV_DB_KEYS, JV_DB_MIGRATED_FLAG, jvDbValueCount, jvDbSnapshotHasAny, jvDbShouldMigrate, jvMigrateDb };'
  )({ localStorage: mockLocalStorage }, mockStorage, mockLocalStorage, mockClog, jvWarn, jvInfo);
} catch (err) { console.error('EVAL_FAIL: ' + err.message); process.exit(2); }

let pass = 0, fail = 0;
function eq(label, got, want) {
  if (got === want) { console.log('  PASS  ' + label + ' => ' + JSON.stringify(got)); pass++; }
  else { console.log('  FAIL  ' + label + ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); fail++; }
}

async function main() {
  // 1) 9 表清单完整
  eq('9表清单长度', api.JV_DB_KEYS.length, 9);
  eq('含 car_list', api.JV_DB_KEYS.indexOf('car_list') >= 0, true);
  eq('含 highlighted_tags', api.JV_DB_KEYS.indexOf('highlighted_tags') >= 0, true);
  eq('幂等键名', api.JV_DB_MIGRATED_FLAG, 'jv_db_migrated_v1');

  // 2) 值计数
  eq('count null', api.jvDbValueCount(null), 0);
  eq('count undefined', api.jvDbValueCount(undefined), 0);
  eq('count 空数组', api.jvDbValueCount([]), 0);
  eq('count 有元素数组', api.jvDbValueCount([1, 2, 3]), 3);
  eq('count 空对象', api.jvDbValueCount({}), 0);
  eq('count 有键对象', api.jvDbValueCount({ a: 1, b: 2 }), 2);
  eq('count 非空字符串', api.jvDbValueCount('abc'), 1);
  eq('count 空字符串', api.jvDbValueCount(''), 0);

  // 3) 快照有任意数据
  eq('空快照无数据', api.jvDbSnapshotHasAny({}), false);
  eq('全null快照无数据', api.jvDbSnapshotHasAny({ car_list: null, setting: null }), false);
  eq('一表非空即有数据', api.jvDbSnapshotHasAny({ car_list: [1] }), true);
  eq('对象表非空', api.jvDbSnapshotHasAny({ setting: { a: 1 } }), true);

  // 4) 三分支判定（核心）
  eq('分支1 已标记→不搬', api.jvDbShouldMigrate({ car_list: null }, { car_list: [1] }, true), false);
  eq('分支2 新库有数据→不覆盖', api.jvDbShouldMigrate({ car_list: [9] }, { car_list: [1] }, false), false);
  eq('分支3 新空+旧有数据→搬', api.jvDbShouldMigrate({ car_list: null }, { car_list: [1] }, false), true);
  eq('分支3 新空+旧空→不搬', api.jvDbShouldMigrate({}, {}, false), false);
  eq('分支3 新空+旧有setting对象→搬', api.jvDbShouldMigrate({}, { setting: { x: 1 } }, false), true);

  // 5) 编排：真正迁移（新库空 + 旧库有数据）
  localStorageStore = {}; clogLines = [];
  mockStorage.forage = makeForage();
  mockStorage.legacyForage = makeForage({
    car_list: [{ carNum: 'ABP-340' }, { carNum: 'YMDS-305' }],
    filter_keyword_title: ['abc'],
    setting: { embyEnable: 'yes' }
  });
  await api.jvMigrateDb();
  eq('迁移后新库 car_list 条数', mockStorage.forage._store.car_list.length, 2);
  eq('迁移后新库 filter_keyword_title', mockStorage.forage._store.filter_keyword_title.length, 1);
  eq('迁移后新库 setting', mockStorage.forage._store.setting.embyEnable, 'yes');
  eq('迁移后写幂等标记', localStorageStore[api.JV_DB_MIGRATED_FLAG], '1');
  eq('迁移日志含 完成', clogLines.some(l => l.indexOf('完成') >= 0), true);
  eq('迁移日志含 复核', clogLines.some(l => l.indexOf('复核=') >= 0), true);

  // 6) 幂等：第二次调用不再搬（标记存在）
  mockStorage.forage._store.car_list = []; // 人为清空新库
  await api.jvMigrateDb();
  eq('幂等后新库未被重写', mockStorage.forage._store.car_list.length, 0);

  // 7) 不覆盖：无标记 + 新库已有数据 → 跳过
  localStorageStore = {}; clogLines = [];
  mockStorage.forage = makeForage({ car_list: [{ carNum: 'NEW' }] });
  mockStorage.legacyForage = makeForage({ car_list: [{ carNum: 'OLD' }] });
  await api.jvMigrateDb();
  eq('不覆盖：新库保持原值', mockStorage.forage._store.car_list[0].carNum, 'NEW');
  eq('不覆盖：未写标记', localStorageStore[api.JV_DB_MIGRATED_FLAG], undefined);

  // 8) 异常静默：旧库 getItem 抛错不阻断
  localStorageStore = {}; clogLines = [];
  mockStorage.forage = makeForage();
  mockStorage.legacyForage = {
    getItem: () => Promise.reject(new Error('boom')),
    setItem: () => Promise.resolve()
  };
  let threw = false;
  try { await api.jvMigrateDb(); } catch (x) { threw = true; }
  eq('异常不抛出', threw, false);

  // 9) 108 R2 同族行为：新库读失败 ≠ 新库是空的（不得拿旧库覆盖）
  localStorageStore = {}; clogLines = [];
  {
    const oldData = { car_list: [{ carNum: 'LEGACY' }] };
    const newStore = {};
    mockStorage.forage = {
      _store: newStore,
      getItem: (k) => (k === 'car_list' ? Promise.reject(new Error('IDB_TRANSIENT')) : Promise.resolve(k in newStore ? newStore[k] : null)),
      setItem: (k, v) => { newStore[k] = v; return Promise.resolve(v); }
    };
    mockStorage.legacyForage = makeForage(oldData);
    await api.jvMigrateDb();
    eq('新库读失败时完全不写新库', newStore.car_list, undefined);
    eq('新库读失败时也不写幂等标记', localStorageStore[api.JV_DB_MIGRATED_FLAG], undefined);
    eq('新库读失败有放弃日志', clogLines.some(l => l.indexOf('已放弃本轮迁移') >= 0), true);
  }

  // 10) 108 R2 同族行为：旧库读失败且其余为空 → 无法确认旧库有数据，同样不迁
  localStorageStore = {}; clogLines = [];
  {
    const newStore = {};
    mockStorage.forage = makeForage(newStore);
    mockStorage.legacyForage = {
      getItem: () => Promise.reject(new Error('LEGACY_BOOM')),
      setItem: () => Promise.resolve()
    };
    await api.jvMigrateDb();
    eq('旧库读失败且为空时不迁移', newStore.car_list, undefined);
    eq('旧库读失败也不写标记', localStorageStore[api.JV_DB_MIGRATED_FLAG], undefined);
  }

  // 11) 对照：旧库读失败但另有可用数据 → 仍允许迁移（不误伤）
  localStorageStore = {}; clogLines = [];
  {
    const newStore = {};
    let calls = 0;
    mockStorage.forage = makeForage(newStore);
    mockStorage.legacyForage = {
      getItem: (k) => {
        calls++;
        if (k === 'setting') return Promise.reject(new Error('LEGACY_PARTIAL_BOOM'));
        return Promise.resolve(k === 'car_list' ? [{ carNum: 'LEGACY-OK' }] : null);
      },
      setItem: () => Promise.resolve()
    };
    await api.jvMigrateDb();
    /* makeForage 内部是浅拷贝，写入落在 _store 上 */
    eq('旧库部分读失败但仍有数据 → 仍迁移', Array.isArray(mockStorage.forage._store.car_list) && mockStorage.forage._store.car_list.length, 1);
  }

  console.log('\n=== RESULT === pass=' + pass + ' fail=' + fail);
  process.exit(fail > 0 ? 1 : 0);
}
main();
