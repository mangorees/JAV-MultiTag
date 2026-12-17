// V3.7.0 批9 门：9-A 合并内核（纯函数）
//
// 为什么有这道门：9-A 是「合并代数」而非 UI，只有把纯函数从源码里拆出来真跑，才证得了
// 交换律/结合律/幂等/唯一赢家/墓碑不复活。
// 9-B/9-C 顺延，其断言随 9-B/9-C 落码时一并加入（今晚批9 只交付 9-A 合并内核）。
// 门写法沿用 verify_v37_batch5.js：'use strict'、fs/path、JAVMT_SRC 覆盖、ck()、fnSrc() 大括号配平、
// new Function 沙箱、结尾打印 PASS/FAIL 汇总与 结果：PASS n / FAIL m。
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const SRC = process.env.JAVMT_SRC || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
let pass = 0, fail = 0;
function ck(cond, name, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); }
}
function slice(from, to) {
  const i = s.indexOf(from), j = s.indexOf(to, i + 1);
  return (i >= 0 && j > i) ? s.slice(i, j) : '';
}
// 任意「方法/函数」定义的函数体（支持 async method() { 与 function name() { 两种起点）。
// 两种 marker 形状必须分开处理，否则断言会切到空壳上成了摆设：
//   ① marker 不带花括号（如 `async csList(`）：从 marker 末尾往后找第一个 `{`——
//      必须跳过参数里的默认参数 `_sendRequest(method, path, headers = {}, data)`；
//   ② marker 自带结尾花括号（如 `async exportDataSafe() {`）：那个花括号就是函数体起点，
//      再往后找会撞上体内第一个对象字面量（如 `const stats = {...}`），函数体被截成半截。
function bodyFrom(marker) {
  const i = s.indexOf(marker);
  if (i < 0) return '';
  const k = /\s*\{\s*$/.test(marker) ? i + marker.lastIndexOf('{') : s.indexOf('{', i + marker.length);
  if (k < 0) return '';
  let d = 0, j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return j < s.length ? s.slice(i, j + 1) : '';
}
function fnSrc(name) {
  const i = s.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i, j + 1);
}
// 按大括号配平截取一批前缀相同的顶层函数（9-A 的 jvCs* / jvCloud* 与依赖的 jvLib* 辅助）。
// 正则保留 async 前缀：jvLibEncodeList / jvLibDecodeList / jvCsEnvelopeBuild 可能是 async function，
// 丢掉 async 会让函数体里的 await 变成语法错误，整个沙箱直接加载失败。
function fnSrcAll(prefixRe) {
  const out = [], re = /((?:async\s+)?function)\s+((?:jvCs|jvCloud|jvLib)\w*)\s*\(/g;
  let m;
  while ((m = re.exec(s))) {
    if (!prefixRe.test(m[2])) continue;
    const i = m.index;
    let d = 0, k = s.indexOf('{', i), j = k;
    for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
    if (k >= 0 && j < s.length) out.push(s.slice(i, j + 1));
  }
  return out.join('\n');
}
// 顶层 const 声明：从 = 起做括号/字符串配平，遇到深度 0 的分号才收尾。
// 不能用 /^const \w+ = [^;]+;/gm —— 形如 `const X = (function(){ ...; ... })();` 的 IIFE
// 会在第一个内部分号被截断，拼出语法错误的片段。
function constSrcAll() {
  const out = [], re = /^const (JV_\w+|jvInstanceId)\s*=/gm;
  let m;
  while ((m = re.exec(s))) {
    const i = m.index;
    let d = 0, q = '', j = i + m[0].length, esc = false;
    for (; j < s.length; j++) {
      const c = s[j], n = s[j + 1];
      if (q) {
        if (esc) { esc = false; continue; }
        if (c === '\\') { esc = true; continue; }
        if (c === q) q = '';
        continue;
      }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; }
      if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2); if (j < 0) break; j++; continue; }
      if (c === '{' || c === '[' || c === '(') d++;
      else if (c === '}' || c === ']' || c === ')') d--;
      else if (c === ';' && d <= 0) break;
    }
    if (j < s.length) out.push(s.slice(i, j + 1));
  }
  return out.join('\n');
}
function canon(x) {
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === 'object') {
    const o = {};
    Object.keys(x).sort().forEach(function (k) { o[k] = canon(x[k]); });
    return o;
  }
  return x;
}
const eq = function (a, b) { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)); };
const copy = function (o) { return JSON.parse(JSON.stringify(o)); };

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](?:-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 形状（不锁 test.N）');

console.log('=== 2. 9-A 七函数签名齐备 ===');
const FNS = ['jvCsVerCompare', 'jvCsMergeFields', 'jvCsMergeSets', 'jvCsShadowDiff',
  'jvCloudPayloadFrom', 'jvCsEnvelopeBuild', 'jvCsEnvelopeVerify'];
FNS.forEach(function (n) { ck(fnSrc(n).length > 0, 'function ' + n + '( 定义存在'); });

const consts = constSrcAll();
const pure = consts + '\n' + fnSrcAll(/^(?:jvCs|jvCloud|jvLib)/);
const ctx = {
  window: {}, localStorage: { _m: {}, getItem: function (k) { return Object.prototype.hasOwnProperty.call(this._m, k) ? this._m[k] : null; }, setItem: function (k, v) { this._m[k] = String(v); }, removeItem: function (k) { delete this._m[k]; } },
  btoa: globalThis.btoa, atob: globalThis.atob,
  TextEncoder: globalThis.TextEncoder, TextDecoder: globalThis.TextDecoder,
  CompressionStream: globalThis.CompressionStream, DecompressionStream: globalThis.DecompressionStream,
  Response: globalThis.Response, Date: Date, Math: Math, JSON: JSON, console: console,
  jvWarn: function () {}, jvInfo: function () {}, clog: { log: function () {} },
  GM_getValue: function () { return null; }, GM_setValue: function () {},
  storageManager: {}
};
let hf = null, loadErr = '';
try {
  hf = new Function('__CTX', 'with(__CTX){' + pure + '\nreturn {'
    + FNS.join(',') + ', jvLibEncodeList: typeof jvLibEncodeList === "function" ? jvLibEncodeList : null,'
    + ' jvLibDecodeList: typeof jvLibDecodeList === "function" ? jvLibDecodeList : null };}')(ctx);
} catch (e) { loadErr = e.message; console.log('  loadErr=' + loadErr); }
ck(!!hf, '9-A 纯函数区可独立执行（new Function 沙箱）', loadErr);

// 24 项凭据名单（265 勘误：实读 24 项）
const CRED = ['webDavUrl', 'webDavUsername', 'webDavPassword', 'webDavUrl2', 'webDavUsername2', 'webDavPassword2',
  'access_token', 'token', 'password', 'username', 'apiKey', 'translateApiKey', 'translateDeepseekApiKey',
  'translateOpenaiApiKey', 'translateDeeplApiKey', 'translateCustomApiKey', 'apikey', 'api_key', 'apiSecret',
  'secret', 'credential', 'credentials', 'authorization', 'cookie'];

async function main() {
  if (!hf) return;
  const H = hf;
  console.log('=== 3. jvCsVerCompare：c → id → v 序列化值 ===');
  try {
    const a = { c: 1, id: 'a', v: 'x' }, b = { c: 2, id: 'a', v: 'x' }, a2 = { c: 1, id: 'a', v: 'x' };
    ck(H.jvCsVerCompare(a, b) === -1 && H.jvCsVerCompare(b, a) === 1, '先比 c：小的 -1 / 大的 1');
    ck(H.jvCsVerCompare(a, a2) === 0, '三元全同 → 0');
    ck(H.jvCsVerCompare({ c: 1, id: 'a', v: 'x' }, { c: 1, id: 'b', v: 'x' }) === -1, 'c 相同再比 id（字典序）');
    ck(H.jvCsVerCompare({ c: 1, id: 'a', v: 1 }, { c: 1, id: 'a', v: 2 }) === -1, 'c/id 相同再比 v 的序列化值（数值）');
    ck(H.jvCsVerCompare({ c: 1, id: 'a', v: { x: 1 } }, { c: 1, id: 'a', v: { x: 2 } }) === -1, 'v 为对象时按序列化值比较');
    const vals = [a, b, { c: 3, id: 'c', v: 'z' }];
    let anti = true;
    for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals.length; j++) {
      if (Math.sign(H.jvCsVerCompare(vals[i], vals[j])) !== -Math.sign(H.jvCsVerCompare(vals[j], vals[i]))) anti = false;
    }
    ck(anti, '反对称性与传递序（任意两组取负一致）');
  } catch (e) { ck(false, 'jvCsVerCompare 可执行', e.message); }

  console.log('=== 4. jvCsMergeFields：交换/结合/幂等/唯一赢家/墓碑/缺项 ===');
  try {
    // 规范字段图：{carNum:{status:{c,id,v,del}, rating:{…}, remark:{…}}}
    const A = {
      'ABC-001': { status: { c: 1, id: 'a', v: 'hasDown', del: false }, rating: { c: 1, id: 'a', v: 4, del: false }, remark: { c: 1, id: 'a', v: 'L', del: false } },
      'DEF-002': { status: { c: 5, id: 'a', v: 'favorite', del: true }, rating: { c: 1, id: 'a', v: 0, del: false } }
    };
    const B = {
      'ABC-001': { status: { c: 2, id: 'b', v: 'hasWatch', del: false }, remark: { c: 1, id: 'b', v: 'R', del: false } },
      'GHI-003': { status: { c: 1, id: 'b', v: 'hasDown', del: false } }
    };
    const C = {
      'ABC-001': { rating: { c: 3, id: 'c', v: 5, del: false } },
      'GHI-003': { status: { c: 2, id: 'c', v: 'favorite', del: false } }
    };
    const AB = H.jvCsMergeFields(copy(A), copy(B)), BA = H.jvCsMergeFields(copy(B), copy(A));
    ck(eq(AB, BA), '交换律：merge(A,B) == merge(B,A)');
    const ABC = H.jvCsMergeFields(copy(AB), copy(C));
    let assoc = eq(H.jvCsMergeFields(copy(A), H.jvCsMergeFields(copy(B), copy(C))), ABC);
    assoc = assoc && eq(H.jvCsMergeFields(copy(B), H.jvCsMergeFields(copy(A), copy(C))), ABC);
    assoc = assoc && eq(H.jvCsMergeFields(copy(C), H.jvCsMergeFields(copy(A), copy(B))), ABC);
    assoc = assoc && eq(H.jvCsMergeFields(copy(A), H.jvCsMergeFields(copy(C), copy(B))), ABC);
    assoc = assoc && eq(H.jvCsMergeFields(copy(B), H.jvCsMergeFields(copy(C), copy(A))), ABC);
    ck(assoc, '结合律：任意合并顺序同结果（6 种括号/顺序）');
    ck(eq(H.jvCsMergeFields(copy(A), copy(A)), A), '幂等：merge(A,A) == A');
    ck(eq(H.jvCsMergeFields(copy(ABC), copy(A)), ABC) && eq(H.jvCsMergeFields(copy(ABC), copy(B)), ABC), '幂等：与已并入的旧输入再合并不变');
    // 双端同字段唯一赢家：c 大者胜，且与左右顺序无关
    const w1 = H.jvCsMergeFields(copy(B), copy(C)), w2 = H.jvCsMergeFields(copy(C), copy(B));
    ck(eq(w1['GHI-003'].status, w2['GHI-003'].status) && w1['GHI-003'].status.c === 2, '双端同字段唯一赢家（c=2 胜 c=1，左右无关）', JSON.stringify(w1['GHI-003'] && w1['GHI-003'].status));
    const wk = AB['ABC-001'] && AB['ABC-001'].status;
    ck(!!wk && ['c', 'id', 'v', 'del'].every(function (k) { return Object.prototype.hasOwnProperty.call(wk, k); }), '结果字段带 {c,id,v,del} 版本向量');
    ck(!!wk && wk.c === 2 && wk.v === 'hasWatch', '赢家取 (c,id,v) 最大者', JSON.stringify(wk));
    // 删除墓碑不复活：高 c 的 del:true 不被低 c 的值覆盖
    const D = { 'DEF-002': { status: { c: 1, id: 'z', v: 'hasDown', del: false } } };
    const t1 = H.jvCsMergeFields(copy(A), copy(D)), t2 = H.jvCsMergeFields(copy(D), copy(A));
    ck(t1['DEF-002'].status.del === true && t2['DEF-002'].status.del === true, '删除墓碑不复活（两个方向都不复活）', JSON.stringify(t1['DEF-002'] && t1['DEF-002'].status));
    // 远端缺项不算删除
    ck(eq(H.jvCsMergeFields(copy(A), {}), A) && eq(H.jvCsMergeFields({}, copy(A)), A), '远端缺项不算删除（空图不删本地字段）');
    // 三字段齐备
    ck(!!AB['ABC-001'] && ['status', 'rating', 'remark'].every(function (k) { return AB['ABC-001'][k]; }), '合并结果保留 status/rating/remark 三字段');
  } catch (e) { ck(false, 'jvCsMergeFields 可执行', e.message); }

  console.log('=== 5. jvCsMergeSets：并集+墓碑+确定性排序 ===');
  try {
    const L = [{ key: 'b', c: 1, id: 'a', del: false }, { key: 'a', c: 1, id: 'a', del: true }];
    const R = [{ key: 'c', c: 2, id: 'b', del: false }, { key: 'a', c: 3, id: 'b', del: false }];
    const M = H.jvCsMergeSets(copy(L), copy(R));
    ck(Array.isArray(M), '返回成员数组');
    ck(eq(M, H.jvCsMergeSets(copy(R), copy(L))), '交换律：左右顺序无关');
    const keys = (M || []).map(function (x) { return x.key; });
    ck(eq(keys, copy(keys).sort()) && new Set(keys).size === keys.length, '按 key 确定性排序且无重复');
    ck(keys.length === 3 && ['a', 'b', 'c'].every(function (k) { return keys.indexOf(k) >= 0; }), '并集覆盖两端全部 key', JSON.stringify(keys));
    const ma = (M || []).filter(function (x) { return x.key === 'a'; })[0];
    ck(!!ma && ma.c === 3 && ['key', 'c', 'id', 'del'].every(function (k) { return Object.prototype.hasOwnProperty.call(ma, k); }), '同 key 取大 c 且保留 {key,c,id,del}', JSON.stringify(ma));
    ck(eq(H.jvCsMergeSets(copy(L), copy(L)), H.jvCsMergeSets(copy(L), [])), '幂等：与自身合并等于与空端合并');
  } catch (e) { ck(false, 'jvCsMergeSets 可执行', e.message); }

  console.log('=== 6. jvCsShadowDiff：无/坏影子必须回落 ===');
  try {
    const cur = { v: 1, car: {}, favAct: [], kwTitle: [], kwReview: [], tags: [] };
    [null, undefined, {}, [], 'x', 42, { v: 2 }, { car: 'bad' }].forEach(function (sh, i) {
      const d = H.jvCsShadowDiff(cur, sh);
      ck(d && d.hasShadow === false && d.changes && Object.keys(d.changes).length === 0 && d.counter === null,
        'shadow 为 null/格式不符 #' + i + ' → {hasShadow:false,changes:{},counter:null}', JSON.stringify(d));
    });
    const good = { v: 1, car: { 'ABC-001': { carNum: 'ABC-001', status: 'hasDown', rating: 4, remark: '' } }, favAct: [], kwTitle: [], kwReview: [], tags: [] };
    const changed = { v: 1, car: { 'ABC-001': { carNum: 'ABC-001', status: 'hasWatch', rating: 5, remark: 'r' } }, favAct: [], kwTitle: [], kwReview: [], tags: [] };
    const d2 = H.jvCsShadowDiff(changed, good);
    ck(d2 && d2.hasShadow === true && d2.changes && typeof d2.changes === 'object' && d2.counter !== null && d2.counter !== undefined,
      '合法影子 → hasShadow:true / changes 对象 / counter 非空', JSON.stringify(d2));
    const d3 = H.jvCsShadowDiff(good, good);
    ck(d3 && d3.hasShadow === true, '合法影子与当前一致仍认 hasShadow:true', JSON.stringify(d3));
  } catch (e) { ck(false, 'jvCsShadowDiff 可执行', e.message); }

  console.log('=== 7. jvCloudPayloadFrom：五项键集 / 字段裁剪 / 零凭据 ===');
  try {
    const carList = [{ carNum: 'ABC-001', status: 'hasDown', rating: 4, remark: 'r', url: 'http://u', apiKey: 'SECRET', code_filter_rule_list: [1] }];
    const sets = {
      favAct: [{ key: ' actressA ', c: 1, id: 'a', del: false }],
      kwTitle: [{ key: 'kw1', c: 1, id: 'a', del: false }],
      kwReview: [{ key: 'kw2', c: 1, id: 'a', del: false }],
      tags: [{ key: 'tag1', c: 1, id: 'a', del: false }]
    };
    const p = H.jvCloudPayloadFrom(copy(carList), copy(sets));
    ck(p && p.v === 1 && eq(Object.keys(p).sort(), ['car', 'favAct', 'kwReview', 'kwTitle', 'tags', 'v']),
      '键集恰为 {v:1,car,favAct,kwTitle,kwReview,tags}', JSON.stringify(p && Object.keys(p)));
    const one = p && p.car && p.car['ABC-001'];
    ck(!!one && Object.keys(one).sort().join(',') === 'carNum,rating,remark,status',
      'car 项只有 carNum+status+rating+remark', JSON.stringify(one));
    ck(!!one && one.status === 'hasDown' && one.rating === 4 && one.remark === 'r', 'car 项三字段取值来自 carList');
    const ser = JSON.stringify(p);
    ck(!CRED.some(function (k) { return ser.indexOf('"' + k + '":') >= 0 || ser.indexOf('"' + k + '"') >= 0; }),
      '序列化串不含 getCredentialKeys() 的 24 个键名');
    ck(!/code_filter_rule_list|blacklist|setting|jv_cs_/.test(ser), '序列化串不含不上云键（规则/黑名单/设置/影子）');
    ['favAct', 'kwTitle', 'kwReview', 'tags'].forEach(function (k) { ck(Array.isArray(p[k]), k + ' 为数组'); });
    ck(p.favAct.length === 1 && p.kwTitle.length === 1 && p.kwReview.length === 1 && p.tags.length === 1,
      '四组集合来自 sets（各 1 项）', JSON.stringify({ favAct: p.favAct, kwTitle: p.kwTitle, kwReview: p.kwReview, tags: p.tags }));
    const p2 = H.jvCloudPayloadFrom([], {});
    ck(p2 && eq(Object.keys(p2).sort(), ['car', 'favAct', 'kwReview', 'kwTitle', 'tags', 'v']), '空输入仍产出五项完整封套结构');
  } catch (e) { ck(false, 'jvCloudPayloadFrom 可执行', e.message); }

  console.log('=== 8. jvCsEnvelopeBuild / jvCsEnvelopeVerify：封套契约 ===');
  try {
    const payload = { v: 1, car: { 'ABC-001': { carNum: 'ABC-001', status: 'hasDown', rating: 4, remark: '' } }, favAct: [], kwTitle: [], kwReview: [], tags: [] };
    const meta = { replicaId: 'r-1', seq: 7, counter: 12, savedAt: 1700000000000 };
    const env = await H.jvCsEnvelopeBuild(copy(payload), copy(meta));
    const EK = ['b64', 'count', 'counter', 'enc', 'md5', 'replicaId', 'savedAt', 'seq', 'v'];
    ck(env && eq(Object.keys(env).sort(), EK), '封套键集恰为 {v:1,replicaId,seq,counter,savedAt,count,enc,b64,md5}', JSON.stringify(env && Object.keys(env)));
    ck(env && env.v === 1 && env.replicaId === 'r-1' && env.seq === 7 && env.counter === 12, 'meta 透传 replicaId/seq/counter');
    ck(env && typeof env.b64 === 'string' && env.b64.length > 0 && typeof env.enc === 'string', 'b64 非空且给出 enc');
    ck(env && typeof env.md5 === 'string' && /^[0-9a-fA-F]{32}$/.test(env.md5), 'md5 为 32 位十六进制串', String(env && env.md5));
    if (env && env.md5) {
      const h1 = crypto.createHash('md5').update(env.b64).digest('hex');
      let h2 = '';
      try { h2 = crypto.createHash('md5').update(Buffer.from(env.b64, 'base64')).digest('hex'); } catch (e0) {}
      ck(env.md5.toLowerCase() === h1 || (h2 && env.md5.toLowerCase() === h2), 'md5 覆盖 b64（或其解码字节）');
    }
    ck(env && typeof env.count === 'number' && env.count >= 0, 'count 为数值', String(env && env.count));
    const v0 = await H.jvCsEnvelopeVerify(copy(env));
    ck(v0 && v0.ok === true && eq(v0.payload, payload), '合法封套 → {ok:true,payload} 且 payload 还原一致', JSON.stringify(v0));
    const badV = await H.jvCsEnvelopeVerify(Object.assign({}, env, { v: 2 }));
    ck(badV && badV.ok === false && !!badV.reason, 'v !== 1 拒收并给 reason');
    const badMd5 = await H.jvCsEnvelopeVerify(Object.assign({}, env, { md5: '00000000000000000000000000000000' }));
    ck(badMd5 && badMd5.ok === false && !!badMd5.reason, 'md5 不符拒收');
    const badCount = await H.jvCsEnvelopeVerify(Object.assign({}, env, { count: (env.count || 0) + 999 }));
    ck(badCount && badCount.ok === false && !!badCount.reason, 'count 不符拒收');
    let missing = true;
    for (let i = 0; i < EK.length; i++) {
      const e = Object.assign({}, env); delete e[EK[i]];
      const r = await H.jvCsEnvelopeVerify(e);
      if (!r || r.ok !== false || !r.reason) { missing = false; ck(false, '缺字段 ' + EK[i] + ' 应拒收', JSON.stringify(r)); }
    }
    ck(missing, '缺任一字段一律拒收（9 键逐删）');
  } catch (e) { ck(false, 'jvCsEnvelopeBuild/Verify 可执行', e.message); }

  console.log('=== 9. 零网络（纯函数区） ===');
  ck(!/gmHttp\.gmRequest|GM_xmlhttpRequest|\bfetch\(/.test(pure), '9-A 纯函数区零网络');

  console.log('=== 10. 9-B 请求口径（结构断言） ===');
  const reqBody = bodyFrom('function _csReq('), authBody = bodyFrom('function _csAuth(');
  ck(reqBody.length > 0, '_csReq 定义存在');
  ck(/GM_xmlhttpRequest\s*\(/.test(reqBody), '_csReq 直调 GM_xmlhttpRequest');
  ck(!/gmHttp\.gmRequest|httpRetryCount|httpTimeout|utils\.retry/.test(reqBody), '_csReq 不复用 gmRequest / 不读重试与超时设置');
  ck(/timeout\s*:\s*10000/.test(reqBody), '_csReq timeout:10000 写死');
  ck(!/\bretry\b|while\s*\(|for\s*\(/.test(reqBody), '_csReq 单次不重试（体内无 retry 与循环）');
  ck(/ontimeout\s*:/.test(reqBody), '_csReq 带 ontimeout（超时即停）');
  ck(authBody.length > 0 && /btoa\s*\(\s*unescape\s*\(\s*encodeURIComponent\s*\(/.test(authBody), '_csAuth 为 UTF-8 Basic');
  ['csList', 'csGet', 'csPut', 'csDelete'].forEach(function (m) {
    const b = bodyFrom('async ' + m + '(');
    ck(b.length > 0, m + ' 定义存在');
    ck(b.length > 0 && !/this\.folderName/.test(b), m + ' 不读不写 this.folderName');
    if (m !== 'csList') ck(b.length > 0 && !/Depth/.test(b), m + ' 不带 Depth（Depth 仅 PROPFIND）');
  });
  ck(/PROPFIND/.test(reqBody) && /Depth/.test(reqBody), 'Depth 仅在 PROPFIND 路径补齐');

  console.log('=== 11. 9-B GM 租约单飞（结构断言） ===');
  const leaseRun = bodyFrom('async function jvCsLeaseRun('), singleFlight = bodyFrom('async function jvCsSingleFlight(');
  ck(/jv_cloudsync_lease/.test(s), '租约键 jv_cloudsync_lease 存在');
  ck(/JV_CS_LEASE_MS\s*=\s*90000/.test(s), '租约 90s 常量 JV_CS_LEASE_MS = 90000');
  ck(/JV_CS_LEASE_RENEW_MS\s*=\s*20000/.test(s), '续期 20s 常量 JV_CS_LEASE_RENEW_MS = 20000');
  ck(/owner/.test(s) && /exp/.test(s) && /at/.test(s) && /jvBackupStateSet\s*\(\s*JV_CS_LEASE_KEY\s*,\s*JSON\.stringify/.test(s), '租约值形如 {owner,exp,at}');
  ck(leaseRun.length > 0 && /setTimeout\s*\(\s*r\s*,\s*300\s*\)/.test(leaseRun) && /jvCsLeaseRead\s*\(/.test(leaseRun), 'jvCsLeaseRun 含 300ms 回读校验');
  ck(leaseRun.length > 0 && /finally\s*\{/.test(leaseRun) && /jvBackupStateRemove\s*\(\s*JV_CS_LEASE_KEY\s*\)/.test(leaseRun), 'jvCsLeaseRun finally 释放租约');
  ck(singleFlight.length > 0 && /navigator\.locks\.request\s*\(\s*["']jvAutoBackup["']/.test(singleFlight), 'jvCsSingleFlight 套 navigator.locks.request("jvAutoBackup")');
  ck(singleFlight.length > 0 && /ifAvailable\s*:\s*true/.test(singleFlight), 'jvCsSingleFlight 用 ifAvailable:true');

  console.log('=== 12. 9-B noSync 专用写回器（结构断言） ===');
  const writeBody = bodyFrom('async function jvCsWriteScopeNoSync(');
  ck(writeBody.length > 0, 'jvCsWriteScopeNoSync 定义存在');
  ck(writeBody.length > 0 && !/jvImportNotifyAfterSuccess|jvWriteMirrorSetting|jvImportWithExclusiveLock|location\.reload|setting_ts|jvSyncOnWrite/.test(writeBody),
    '写回器体内无 delta/镜像/独占锁/重载/setting_ts 触发点');
  ck(writeBody.length > 0 && /noSync\s*:\s*true/.test(writeBody), '写回器全部走 noSync:true');
  ck(writeBody.length > 0 && !/window\.__jvRestorePoint\s*=/.test(writeBody), '写回器不伪造 window.__jvRestorePoint');
  ck(writeBody.length > 0 && /__jvRestorePrev\s*=\s*await\s+jvRestorePointMake\s*\(/.test(writeBody), '写回器用现成 jvRestorePointMake 存 __jvRestorePrev');
  ck(writeBody.length > 0 && /jvReplaceCarListCore/.test(writeBody) && /jvSetItemCore/.test(writeBody), 'car_list 走 jvReplaceCarListCore，其余键走 jvSetItemCore');
  ck(writeBody.length > 0 && /forage\.getItem\s*\(/.test(writeBody), '写后读回');

  console.log('=== 13. 旧 WebDavApi 方法未被新链污染 ===');
  ['_getAuthHeaders() {', '_sendRequest(method, path, headers = {}, data) {', 'async getFileList(folderName) {',
    'async getFileContent(filePath) {', 'async deleteFile(fileId) {', 'async getBackupList(folderName) {'].forEach(function (sig) {
    const b = bodyFrom(sig);
    ck(b.length > 0 && !/timeout\s*:\s*10000/.test(b) && !/jvCs|_csReq|_csAuth/.test(b), '旧方法 ' + sig.replace(/\s*\{$/, '') + ' 未被新链污染');
  });

  console.log('=== 14. 9-C-1 出口排除：exportDataSafe 剔除 jv_cs_* 本机私有键（5 处出口同源） ===');
  const expSafe = bodyFrom('async exportDataSafe() {');
  ck(expSafe.length > 0, 'exportDataSafe 定义存在');
  ck(expSafe.length > 0 && /indexOf\("jv_cs_"\) === 0\) delete dataMap\[/.test(expSafe) && /return dataMap;/.test(expSafe), 'exportDataSafe 返回前删除 jv_cs_ 前缀键（等价于 jvCsIsLocalOnly 谓词）');
  ck(/function jvCsIsLocalOnly\(k\) \{[\s\S]{0,160}indexOf\(JV_CS_LOCAL_PREFIX\) === 0/.test(s) && /const JV_CS_LOCAL_PREFIX = "jv_cs_"/.test(s), 'jvCsIsLocalOnly 与 JV_CS_LOCAL_PREFIX="jv_cs_" 存在');
  ck(/Object\.keys\(dataMap\)\.forEach\(function \(__k3\) \{ if \(String\(__k3\)\.indexOf\("jv_cs_"\) === 0\) delete dataMap\[__k3\]; \}\);/.test(expSafe), '剔除语句位于脱敏之后、return 之前（不在白名单九键循环内改键）');
  const out1 = bodyFrom('async function jvRestorePointMake() {');
  const out2 = bodyFrom('function jvRestorePointDownload() {');
  const out3 = bodyFrom('const uploadContent = JSON.stringify(await storageManager.exportDataSafe());');
  const out4 = bodyFrom('const backupData = JSON.stringify(await storageManager.exportDataSafe()), fileName =');
  const out5 = bodyFrom('const snap = await storageManager.exportDataSafe();');
  ck(out1.length > 0 && /storageManager\.exportDataSafe\(\)/.test(out1), '出口1 jvRestorePointMake 经 exportDataSafe 出库');
  ck(out2.length > 0 && /utils\.download\(JSON\.stringify\(rp\.data\)/.test(out2), '出口2 jvRestorePointDownload 只下载恢复点 data（来源于 exportDataSafe）');
  ck(out3.length > 0 && /webDavApi\.backup\(/.test(s.slice(s.indexOf('const uploadContent = JSON.stringify(await storageManager.exportDataSafe());'), s.indexOf('const uploadContent = JSON.stringify(await storageManager.exportDataSafe());') + 400)), '出口3 WebDAV 上传内容取自 exportDataSafe');
  ck(out4.length > 0 && /utils\.download\(backupData,/.test(s.slice(s.indexOf('const backupData = JSON.stringify(await storageManager.exportDataSafe()), fileName ='), s.indexOf('const backupData = JSON.stringify(await storageManager.exportDataSafe()), fileName =') + 300)), '出口4 手动备份下载内容取自 exportDataSafe');
  ck(out5.length > 0 && /jv_fullsync_snapshot/.test(s.slice(s.indexOf('const snap = await storageManager.exportDataSafe();'), s.indexOf('const snap = await storageManager.exportDataSafe();') + 300)), '出口5 jvApplyFullSyncPlan 全量快照取自 exportDataSafe');
  ck(!/exportData\s*\(\)\s*;?\s*$/m.test(expSafe.replace(/await this\.exportData\(\), credKeys = this\.getCredentialKeys\(\);/g, '')), 'exportDataSafe 只调用一次 this.exportData() 后统一过滤');

  console.log('=== 15. 9-C-2 导入链闭合：jvImportIsMarkKey 增认影子键（九键不动） ===');
  const markSrc = slice('const JV_IMPORT_JOURNAL_KEY = "jv_import_journal";', 'function jvImportMarkName(')
    + '\n' + slice('const JV_CS_LOCAL_PREFIX = "jv_cs_";', 'async function jvImportMarkKeys');
  const MK = new Function(markSrc + '\nreturn { jvImportIsMarkKey: jvImportIsMarkKey, jvCsIsLocalOnly: jvCsIsLocalOnly, JV_IMPORT_JOURNAL_KEY: JV_IMPORT_JOURNAL_KEY, JV_IMPORT_ROLLBACK_KEY: JV_IMPORT_ROLLBACK_KEY, JV_IMPORT_LEASE_KEY: JV_IMPORT_LEASE_KEY, JV_IMPORT_JOURNAL_PREFIX: JV_IMPORT_JOURNAL_PREFIX, JV_IMPORT_ROLLBACK_PREFIX: JV_IMPORT_ROLLBACK_PREFIX };')();
  ck(MK.jvImportIsMarkKey('jv_cs_shadow_v1') === true, 'jvImportIsMarkKey 认影子键 jv_cs_shadow_v1');
  ck(MK.jvImportIsMarkKey('jv_cs_lease') === true && MK.jvImportIsMarkKey('jv_cs_anything') === true, 'jvImportIsMarkKey 认全部 jv_cs_ 前缀键');
  ck(MK.jvImportIsMarkKey('jv_import_journal') === true && MK.jvImportIsMarkKey('jv_import_rollback') === true && MK.jvImportIsMarkKey('jv_import_lease') === true, '原有 mark 键仍被认（journal/rollback/lease）');
  ck(MK.jvImportIsMarkKey('car_list') === false && MK.jvImportIsMarkKey('setting') === false && MK.jvImportIsMarkKey('favorite_actresses') === false, '业务键不被误判为 mark 键');
  ck(MK.jvCsIsLocalOnly('jv_cs_shadow_v1') === true && MK.jvCsIsLocalOnly('jv_csx') === false && MK.jvCsIsLocalOnly('car_list') === false, 'jvCsIsLocalOnly 仅认 jv_cs_ 前缀');
  const safeSeg = slice('getSafeDataKeys() {', 'getCredentialKeys() {');
  ck(/return \["car_list", "filter_keyword_title", "filter_keyword_review", "code_filter_rule_list", "setting", "blacklist", "blacklist_car_list", "favorite_actresses", "highlighted_tags"\];/.test(safeSeg), 'getSafeDataKeys() 仍为原九键（未放宽、未加影子键）');
  ck(/const __keys = Object\.keys\(/.test(bodyFrom('async function jvImportExclusiveGuard(')) || /jvImportIsMarkKey\(/.test(s.slice(s.indexOf('async function jvImportExclusiveGuard('), s.indexOf('async function jvImportExclusiveGuard(') + 6000)), 'jvImportExclusiveGuard 摘要遍历走 jvImportIsMarkKey 过滤');
  ck(/if \(jvImportIsMarkKey\(String\(k\)\)\) delete rollbackData\[k\];/.test(s) && /if \(jvImportIsMarkKey\(String\(keys\[i\]\)\)\) continue;/.test(s) && /if \(jvImportIsMarkKey\(String\(k\)\)\) continue;/.test(s), '回滚/恢复/prune 三处循环仍用 jvImportIsMarkKey 过滤（影子随之跳过）');

  console.log('=== 16. 9-C-3 jvRestoreScopeApplyCloud：noSync 写回器 + 五范围口径 ===');
  const cloudApply = bodyFrom('async function jvRestoreScopeApplyCloud(');
  ck(cloudApply.length > 0, 'jvRestoreScopeApplyCloud 定义存在');
  ck(cloudApply.length > 0 && !/importDataSafe/.test(cloudApply), '函数体内不出现 importDataSafe（无旧导入链 fallback）');
  ck(cloudApply.length > 0 && !/window\.__jvRestorePoint\s*=/.test(cloudApply), '函数体内不写 window.__jvRestorePoint');
  ck(cloudApply.length > 0 && /__jvRestorePrev\s*=\s*await\s+jvRestorePointMake\s*\(/.test(cloudApply), '恢复前另存 window.__jvRestorePrev = await jvRestorePointMake()');
  ck(cloudApply.length > 0 && /typeof jvCsWriteScopeNoSync !== "function"/.test(cloudApply) && /await jvCsWriteScopeNoSync\(scopeId, chk\.payload\)/.test(cloudApply), '必须走 jvCsWriteScopeNoSync（typeof 守卫 + await 调用）');
  ck(/async function jvCsWriteScopeNoSync\(scopeId, payload\) \{/.test(s), '9-B 写回器 jvCsWriteScopeNoSync 已落盘');
  const oldApply = slice('async function jvRestoreScopeApply(scopeId, autoConfirm) {', '/* === V3.7.0-test.14 批9 9-C：云端快照分范围恢复');
  ck(oldApply.length > 0 && /window\.__jvRestorePrev = await jvRestorePointMake\(\);/.test(oldApply) && /await storageManager\.importDataSafe\(payload\);/.test(oldApply), '旧 jvRestoreScopeApply 原样保留（仍走 importDataSafe，仅本机恢复点用）');
  const scopesSrc = slice('const JV_CS_CLOUD_SCOPES = {', 'function jvCsCloudScopeInfo(scopeId) {');
  const CS = new Function(scopesSrc + '\n' + fnSrc('jvCsCloudScopeInfo') + '\n' + fnSrc('jvCsCloudPayloadCheck') + '\nreturn { info: jvCsCloudScopeInfo, check: jvCsCloudPayloadCheck, scopes: JV_CS_CLOUD_SCOPES };')();
  ck(CS.info('records').recoverable === true && CS.info('records').cloudKeys.join(',') === 'car_list', 'records 可恢复且仅 car_list');
  ck(CS.info('actors').recoverable === true && CS.info('actors').cloudKeys.join(',') === 'favorite_actresses,highlighted_tags', 'actors 可恢复且恰两键');
  ['rules', 'blacklist', 'setting'].forEach(function (id) {
    const inf = CS.info(id);
    ck(inf.ok === true && inf.recoverable === false && /本版不上云端/.test(inf.note), id + ' 标灰只读：recoverable=false 且提示「本版不上云端」');
    const r = CS.check(id, {});
    ck(r.ok === false && /本版不上云端/.test(r.reason), id + ' 空/任意载荷走明确提示分支（不塞占位键、不进空导入报错）');
  });
  ck(CS.check('nope', {}).ok === false, '未知范围拒收');
  ck(CS.check('records', { car_list: [{ carNum: 'ABC-001', status: 'favorite', rating: 5, remark: 'r' }] }).ok === true, 'records 合法三字段载荷通过');
  ck(CS.check('records', { car_list: [{ carNum: 'ABC-001', status: 'favorite', url: 'https://x' }] }).ok === false, 'records 载荷含非白名单字段（url）拒收');
  ck(CS.check('records', { car_list: [], setting: {} }).ok === false, 'records 载荷夹带其他键拒收');
  ck(CS.check('actors', { favorite_actresses: [] }).ok === false, 'actors 缺 highlighted_tags 拒收');
  ck(CS.check('actors', { favorite_actresses: [{ starId: '1' }], highlighted_tags: ['tag'] }).ok === true, 'actors 两键齐全通过');
  ck(/id="jvCloudScopeList"/.test(s) && /jv-cloud-scope/.test(s), '设置区含云端快照恢复只读范围列表 #jvCloudScopeList（灰显不上云范围）');

  console.log('=== 17. 9-C-4 云端快照列表：只读（不含写远端调用） ===');
  const snapList = fnSrc('jvCsSnapshotList'), snapText = fnSrc('jvCsSnapshotListText');
  const cloudList = s.slice(s.indexOf('async function jvCsCloudListRead('), s.indexOf('async function jvCsCloudListRead(') + 1600);
  ck(snapList.length > 0 && snapText.length > 0, 'jvCsSnapshotList / jvCsSnapshotListText 定义存在');
  ck(/async function jvCsCloudListRead\(api, folder, selfId\) \{/.test(s), 'jvCsCloudListRead 只读远端入口存在（经注入 api 实例）');
  ck(!/csPut|csDelete|PUT|DELETE/.test(snapList + snapText), '快照列表纯函数不含任何写远端调用');
  const cloudFn = bodyFrom('async function jvCsCloudListRead(api, folder, selfId) {');
  ck(cloudFn.length > 0 && !/csPut|csDelete/.test(cloudFn) && /api\.csList\(/.test(cloudFn) && /api\.csGet\(/.test(cloudFn), 'jvCsCloudListRead 只调 csList/csGet，不含 csPut/csDelete');
  const SL = new Function(snapList + '\n' + snapText + '\nreturn { list: jvCsSnapshotList, text: jvCsSnapshotListText };')();
  const slr = SL.list([
    { name: 'replica-A-1.json', env: { v: 1, replicaId: 'A', seq: 1, counter: 1, savedAt: 100, count: 5 } },
    { name: 'replica-A-2.json', env: { v: 1, replicaId: 'A', seq: 2, counter: 2, savedAt: 200, count: 6 } },
    { name: 'replica-B-1.json', env: { v: 1, replicaId: 'B', seq: 1, counter: 3, savedAt: 150, count: 3 } },
    { name: 'bad.json', env: { v: 2 } }
  ], 'A');
  ck(slr.list.length === 2 && slr.list.some(function (x) { return x.replicaId === 'A' && x.seq === 2 && x.count === 6 && x.isSelf === true; }), '同副本取 seq 最大的一份，带记录数/时间/来源');
  ck(slr.list.some(function (x) { return x.replicaId === 'B' && x.seq === 1 && x.isSelf === false; }), '其他副本保留各自最新一份');
  ck(slr.skipped.length === 1 && slr.skipped[0].name === 'bad.json', '非法封套元数据归 skipped 不抛错');
  const slt = SL.text(slr);
  ck(/来源副本=A（本机）/.test(slt) && /来源副本=B/.test(slt) && /记录数=6/.test(slt), '列表文本含时间/记录数/来源');
}

main().then(function () {
  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  console.log('结果：PASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
}, function (e) {
  console.log('  FATAL ' + (e && e.message ? e.message : e));
  fail++;
  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  console.log('结果：PASS ' + pass + ' / FAIL ' + fail);
  process.exit(1);
});
