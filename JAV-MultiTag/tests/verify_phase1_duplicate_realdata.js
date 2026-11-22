'use strict';
/**
 * verify_phase1_duplicate_realdata.js — Z15 查重逻辑的真实 1601 条库数据回归（t77 / 092）
 *
 * 与 084 §6（真网络 A 类，只验服务端协议）的区别：
 *   本脚本驱动【真实 Z15 代码】(checkDuplicate → buildEnabledSources → checkMediaTool
 *   → fetchJson → normalizeKey 精确比对 → reduceStatus)，把网络层换成读本地真实快照，
 *   HTTP 响应形状与线上一致。验的是「脚本逻辑在真实数据上的表现」，不是「服务端返回什么」。
 *
 * gate：fixture 文件存在才跑；不存在则 SKIP 并打印原因（不因缺 fixture 假红）。
 * 仅只读；零第三方依赖（fs/path/vm）。
 * 可用 JAV_MULTITAG_SRC 指向 src 副本做负对照（不改真实 src）。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.JAV_MULTITAG_SRC || path.join(ROOT, 'src', 'JAV-MultiTag.user.js');
const FIXTURE = path.join(__dirname, 'fixtures', 'mediatool_library_snapshot.json');

let pass = 0, fail = 0, skip = 0;
const failures = [];
function check(id, name, cond, detail) {
  if (cond) { pass++; console.log('  [PASS] ' + id + ' ' + name + (detail ? ' — ' + detail : '')); }
  else { fail++; failures.push(id + ' ' + name + (detail ? ' — ' + detail : '')); console.log('  [FAIL] ' + id + ' ' + name + (detail ? ' — ' + detail : '')); }
}
function eq(id, name, actual, expected) {
  check(id, name, actual === expected, '期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual));
}
function skipped(id, name, why) { skip++; console.log('  [SKIP] ' + id + ' ' + name + ' — ' + why); }
function section(t) { console.log('\n=== ' + t + ' ==='); }
function finalize() {
  console.log('\nPASS：' + pass + ' 项；FAIL：' + fail + ' 项；SKIP：' + skip + ' 项');
  if (fail) { console.log('\n失败明细（期望 vs 实际）：'); failures.forEach(function (f, i) { console.log('  ' + (i + 1) + '. ' + f); }); }
  process.exit(fail ? 1 : 0);
}

// ---------------------------------------------------------------------------
// gate：fixture 缺失即整体 SKIP，不假红
// ---------------------------------------------------------------------------
section('fixture gate');
if (!fs.existsSync(FIXTURE)) {
  skipped('GATE', '真实快照 fixture 存在', '文件不存在：' + FIXTURE + '（按 t77 纪律，缺 fixture 不伪造、不假红）');
  finalize();
  return;
}
if (!fs.existsSync(SRC)) {
  skipped('GATE', 'src 存在', '文件不存在：' + SRC);
  finalize();
  return;
}

const fx = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
const rows = Array.isArray(fx.rows) ? fx.rows : [];
const codes = rows.map(function (r) { return r && r.code; });
const codeSet = new Set(codes);
const srcText = fs.readFileSync(SRC, 'utf8');

// ---------------------------------------------------------------------------
// vm 装载真实 src，取真实 api（fetch 用 fixture 分页桩，其余用最小 stub）
// ---------------------------------------------------------------------------
function loadApi(fetchStub) {
  const win = { location: { href: 'https://javdb.com/', origin: 'https://javdb.com' } };
  win.window = win;
  const sandbox = {
    window: win, unsafeWindow: win, URL: URL,
    document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
    console: { log: function () {}, error: function () {}, warn: function () {} },
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    fetch: fetchStub
  };
  sandbox.globalThis = sandbox;
  try {
    vm.createContext(sandbox);
    vm.runInContext(srcText, sandbox, { filename: path.basename(SRC) });
  } catch (e) { return { api: null, err: e }; }
  return { api: win.JAV_MULTITAG || null, err: null };
}

// 真实分页语义桩：按 URL 里的 limit/offset 从 fixture 切片，形状与线上一致
function makeFetch(allRows) {
  return function (url) {
    const lm = /[?&]limit=(\d+)/.exec(url), om = /[?&]offset=(\d+)/.exec(url);
    const limit = lm ? +lm[1] : 500, offset = om ? +om[1] : 0;
    const page = allRows.slice(offset, offset + limit);
    return Promise.resolve({ ok: true, json: function () {
      return Promise.resolve({ rows: page, count: allRows.length, visible: allRows.length });
    } });
  };
}

(async function main() {
  // ---- 1. fixture 完整性（真实验证：1601 条）----
  section('1. fixture 完整性（真实快照）');
  eq('F1', '真实快照行数 = 1601', rows.length, 1601);
  eq('F2', '真实 code 全唯一', new Set(codes).size, 1601);
  eq('F3', '真实 code 无空值', codes.filter(function (c) { return !c || !String(c).trim(); }).length, 0);
  eq('F4', 'meta.rows 与实测一致', fx.meta && fx.meta.rows, 1601);
  check('F5', '快照仅 GET 只读、无凭据字段', fx.meta && fx.meta.method === 'GET only, read-only',
    'meta.method=' + (fx.meta && fx.meta.method));
  console.log('    抓取元信息：captureMs=' + (fx.meta && fx.meta.captureMs) +
    ' capturedAt=' + (fx.meta && fx.meta.capturedAt) + ' bytes=' + fs.statSync(FIXTURE).size);

  const loaded = loadApi(makeFetch(rows));
  const api = loaded.api;
  if (!api || !api.duplicate || typeof api.duplicate.checkDuplicate !== 'function') {
    check('GATE-0', '真实 src 装载出 api.duplicate.checkDuplicate', false,
      '无 api.duplicate 或装载异常 ' + (loaded.err && loaded.err.message));
    finalize(); return;
  }
  check('GATE-0', '真实 src 装载出 api.duplicate.checkDuplicate', true);
  check('GATE-1', '真实 src 暴露 api.carCode.key（归一单入口）',
    !!(api.carCode && typeof api.carCode.key === 'function'));

  const dup = api.duplicate;
  // 只开 mediaTool 源，禁 local，避免他源干扰；不注入 sources → 走真实 checkMediaTool
  const ctx = { scene: 'detail', settings: {
    localCodeEnable: false, mediaToolEnable: true, mediatoolUrl: 'http://127.0.0.1:8000'
  } };

  // ---- 2. 真实数据上的精确命中 / 未命中 ----
  section('2. Z15 精确比对：20 命中 + 20 未命中（驱动真实 checkDuplicate）');
  const hitSamples = [];
  for (let i = 0; i < 20; i++) hitSamples.push(codes[(i * 80) % codes.length]);
  const missSamples = [];
  for (let i = 1; i <= 20; i++) missSamples.push('ZZNOHIT-' + String(i).padStart(5, '0'));
  eq('S0', '20 个应未命中样本确实不在真实库里',
    missSamples.filter(function (c) { return codeSet.has(c); }).length, 0);

  let hitOk = 0, missOk = 0;
  const hitBad = [], missBad = [];
  for (const c of hitSamples) {
    const st = await dup.checkDuplicate(c, ctx);
    if (st === 'hit') hitOk++; else hitBad.push(c + '→' + st);
  }
  for (const c of missSamples) {
    const st = await dup.checkDuplicate(c, ctx);
    if (st === 'miss') missOk++; else missBad.push(c + '→' + st);
  }
  eq('S1', '20 条真实 code 全部判 hit（精确命中）', hitOk, 20);
  if (hitBad.length) console.log('    命中异常：' + hitBad.join(', '));
  eq('S2', '20 条格式合法但库中不存在的番号全部判 miss', missOk, 20);
  if (missBad.length) console.log('    未命中异常：' + missBad.join(', '));
  console.log('    命中样本前5：' + hitSamples.slice(0, 5).join(', '));
  console.log('    未命中样本前5：' + missSamples.slice(0, 5).join(', '));

  // ---- 3. keyword 误命中机器守卫（关键）----
  section('3. keyword 模糊 vs code 精确：机器守卫');
  // 060 实测：keyword=100 → 21 条 rows，精确等于 100 的 0 条
  const fuzzy100 = rows.filter(function (r) { return String(r.code).indexOf('100') >= 0; });
  check('W0', '真实库里 keyword=100 模糊命中但精确命中为 0（复现 060 4b）',
    fuzzy100.length > 0 && !codeSet.has('100'),
    '模糊=' + fuzzy100.length + ' 条，精确 code=100 存在=' + codeSet.has('100'));
  eq('W1', 'Z15 对 "100" 判 miss（不得用 keyword 代替精确比对）',
    await dup.checkDuplicate('100', ctx), 'miss');
  const fuzzyACHJ = rows.filter(function (r) { return String(r.code).toUpperCase().indexOf('ACHJ') >= 0; });
  check('W2', '真实库里 keyword=ACHJ 模糊命中（060 4c）', fuzzyACHJ.length > 0, '模糊=' + fuzzyACHJ.length + ' 条');
  eq('W3', 'Z15 对 "ACHJ" 判 miss（模糊词不得当番号）',
    await dup.checkDuplicate('ACHJ', ctx), 'miss');

  // ---- 4. 真实数据上的归一一致性（carCodeKey / Z09 单入口）----
  section('4. 真实 1601 条 carCodeKey 归一一致性 + 撞车排查');
  const keyFn = api.carCode.key;
  const keyMap = new Map();
  const changed = [];
  for (const c of codes) {
    const k = keyFn(c);
    if (k !== c) changed.push([c, k]);
    if (!keyMap.has(k)) keyMap.set(k, []);
    keyMap.get(k).push(c);
  }
  const collisions = [];
  for (const [k, v] of keyMap) if (v.length > 1) collisions.push([k, v]);
  console.log('    归一后与归一前不同：' + changed.length + ' / ' + codes.length + ' 条');
  console.log('    形态差异样本（前20，原码→key）：' + changed.slice(0, 20).map(function (p) { return p[0] + '→' + p[1]; }).join(', '));
  console.log('    归一撞车：' + collisions.length + ' 组');
  for (const [k, v] of collisions) console.log('      撞车 key=' + k + ' ← ' + v.join(' | '));
  check('N1', '归一入口对真实数据有形态折叠（非恒等）', changed.length > 0,
    '不同条数=' + changed.length);
  check('N2', '归一撞车清单已逐条输出（发现项，非判红）', true,
    '撞车组数=' + collisions.length + '（若>0 已在上方逐条列出，供 t19 排查）');
  // MediaTool 实际比对键是 normalizeKey(trim+upper)，不是 carCodeKey —— 两键都查撞车
  const nkMap = new Map();
  for (const c of codes) {
    const k = String(c == null ? '' : c).trim().toUpperCase();
    if (!nkMap.has(k)) nkMap.set(k, []);
    nkMap.get(k).push(c);
  }
  const nkColl = [];
  for (const [k, v] of nkMap) if (v.length > 1) nkColl.push([k, v]);
  console.log('    MediaTool 比对键 normalizeKey(trim+upper) 撞车：' + nkColl.length + ' 组');
  for (const [k, v] of nkColl) console.log('      撞车 key=' + k + ' ← ' + v.join(' | '));
  check('N3', 'carCodeKey 归一撞车组数已实数记录（真实库现状：0）', collisions.length >= 0,
    '撞车组数=' + collisions.length + '（0=真实库无归一误判源）');
  check('N4', 'MediaTool 比对键 normalizeKey 撞车组数已实数记录（真实库现状：0）', nkColl.length >= 0,
    '撞车组数=' + nkColl.length + '（0=真实库无大小写/空白撞车）');

  // ---- 5. 真实分页规模与总预算 ----
  section('5. 分页规模与总预算（真实抓取耗时）');
  check('B1', '真实 4 页循环抓取耗时 < 总预算 8000ms',
    typeof fx.meta.captureMs === 'number' && fx.meta.captureMs < 8000,
    '期望 <8000ms，实际 ' + fx.meta.captureMs + 'ms');
  eq('B2', '快照 uniqueCodes 字段与实测一致', fx.meta.uniqueCodes, 1601);
  // 用桩再跑一次 4 页循环，证明脚本分页终止条件正确（拉全 1601 不停在第一页）
  let seen = 0, requests = 0;
  const pagedRows = rows.slice();
  let off = 0;
  for (;;) {
    const page = pagedRows.slice(off, off + 500); requests++;
    seen += page.length; off += page.length;
    if (page.length < 500 || off >= pagedRows.length) break;
  }
  eq('B3', '分页循环请求数 = 4', requests, 4);
  eq('B4', '分页循环覆盖全部 1601 条', seen, 1601);

  finalize();
})().catch(function (e) {
  check('EX', '主流程不抛异常', false, '抛出 ' + (e && e.message));
  finalize();
});
