// V3.7.0 批2 门：A-03 多服务翻译回退 + G-01 翻译请求最小闸（仅翻译域）
//
// 为什么有这道门：
//   1) 多引擎回退必须「按顺序、每引擎最多一次请求、失败分类后冷却跳过」，不能变成重试放大器；
//   2) 缓存必须按引擎分键（不能拿 DeepSeek 的译文顶 Google 的键）；
//   3) 设置项/保存链路/凭据脱敏名单漏一环 → 引擎填了不生效或密钥明文外泄。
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

console.log('=== 1. 静态：版本 / 设置 UI / 保存链路 / 凭据脱敏 ===');
ck(/@version\s+3\.7\.[01](?:-test\.\d+)?/.test(s.slice(0, 800)), '头部版本为 3.7.0-test.N');
const ids = ['translateEngine', 'translateEngineFallback', 'translateApiKey', 'translateDeepseekApiKey', 'translateOpenaiApiKey', 'translateDeeplApiKey', 'translateCustomEndpoint', 'translateCustomModel', 'translateCustomApiKey'];
ids.forEach(function (id) {
  ck(s.indexOf('id="' + id + '"') >= 0, '设置面板有 #' + id + ' 控件');
});
ck(/\["translateApiKey", "translateDeepseekApiKey", "translateOpenaiApiKey", "translateDeeplApiKey"\]\.forEach\(function \(id\) \{[\s\S]{0,400}?\$\("#" \+ id\)\.val\(settingObj\[id\]/.test(s), '回填四把 key');
const credLine = s.split('\n').find(function (l) { return l.indexOf('return ["webDavUrl"') >= 0; }) || '';
ck(['translateApiKey', 'translateDeepseekApiKey', 'translateOpenaiApiKey', 'translateDeeplApiKey'].every(function (k) { return credLine.indexOf('"' + k + '"') >= 0; }), '凭据名单含四把翻译 key');
ck(/settingObj\.translateEngine = JV_TR_ENGINES\[_trEngine\]/.test(s), 'saveForm 收口 translateEngine');
ck(/settingObj\.translateEngineFallback = String\(/.test(s), 'saveForm 收口 translateEngineFallback');
ck(/storageManager\.saveSettingItem\("translateEngine", JV_TR_ENGINES\[v\]/.test(s), 'change 处理器落盘 translateEngine');
ck(/_jvStoreTranslate\(title, result\.text, result\.engine\)/.test(s), '列表页以 result.text/result.engine 写缓存');
ck(/return translateTextEx\(job\.title\)/.test(s), 'jvTranslatePump 调用 translateTextEx 保留 engine');
ck(/jvTrTextKey\(originalText, eid\)/.test(s) && /jvTrTextKey\(originalText, result\.engine\)/.test(s), '详情页读写按引擎分键');

console.log('=== 2. 缓存键按引擎隔离（沙箱执行 jvTrTextKey / jvLoadTranslateCache） ===');
const keyBlk = 'const JV_TR_PREFIX = "zh-CN:ja:"; const JV_TR_TTL_MS = 30 * 864e5; const JV_TR_MAX = 3000;' + s.slice(s.indexOf('function jvTrTextKey(title, engineId)'), s.indexOf('function jvTrTextOf(entry)'));
let K = null;
try {
  K = new Function('JV_TR_ENGINES', 'JV_TR_PREFIX_UNUSED', keyBlk + '\nreturn { key: jvTrTextKey };')({ google: {}, deepseek: {}, openai: {}, deepl: {} });
} catch (e) { console.log('  loadErr ' + e.message); }
ck(!!K, '缓存键区块可独立执行');
if (K) {
  const g = K.key('  abc   xyz ', 'google'), d = K.key('abc xyz', 'deepseek'), o = K.key('abc xyz', 'openai');
  ck(g === 'zh-CN:ja:abc xyz', 'Google 沿用旧键（向后兼容）', g);
  ck(d !== g, 'DeepSeek 键不等于 Google 键');
  ck(d !== o, 'DeepSeek 键不等于 OpenAI 键');
  ck(/^engine:deepseek:zh-CN:ja:abc xyz$/.test(d), 'DeepSeek 键带 engine 前缀', d);
  ck(K.key('abc xyz') === g, '无 engine 参数按 Google 旧键处理');
}
ck(/if \(!engineId \|\| engineId === "google"\) return base;/.test(s), '引擎分键实现存在');
const cacheLoadBlk = s.slice(s.indexOf('function jvLoadTranslateCache()'), s.indexOf('/* A4：在途去重'));
ck(/e: "google" \};[\s\S]{0,80}migrated\+\+/.test(cacheLoadBlk), '旧字符串条目迁移标记 e=google');
ck(/e: \(entry\.e && JV_TR_ENGINES\[entry\.e\]\) \? entry\.e : "google"/.test(cacheLoadBlk), '加载时保留合法 e，非法值回落 google');
ck(/const engineKeys = Object\.keys\(JV_TR_ENGINES\)/.test(s) && /const hitKey = i < 1 \+ engineKeys\.length \? k : textKey;/.test(s), '_jvLookupTranslate 命中引擎键时回写该键（不串键）');

console.log('=== 3. 回退链 / 失败分类 / 冷却 / 单次请求（沙箱行为测） ===');
const bStart = s.indexOf('function jvGmGetText(url, timeoutMs)');
const bEnd = s.indexOf('const TAG_STYLES');
const trBlk = s.slice(bStart, bEnd);
let clockNow = 1000000000000;
const env = { calls: [], settings: {}, reply: null, clockNow: 0 };
function clock() { return env.clockNow || clockNow; }
const fakeDate = { now: function () { return env.clockNow || clockNow; } };
function fakeSetTimeout(fn, ms) {
  // 虚拟时钟：真实等待改为立即（保持调用顺序），并把等待计入虚拟时间，便于测冷却。
  try { env.clockNow = (env.clockNow || clockNow) + Math.max(0, Number(ms) || 0); } catch (e) {}
  Promise.resolve().then(fn);
  return 0;
}
function fakeGm(opts) {
  env.calls.push({ url: opts.url, method: opts.method || 'GET', data: opts.data || '', headers: opts.headers || {} });
  const r = env.reply(env.calls.length, opts);
  Promise.resolve().then(function () {
    if (r && r.networkError) return opts.onerror && opts.onerror({ error: r.networkError });
    opts.onload && opts.onload({ status: r.status, responseText: r.body });
  });
}
const storageManager = { getSetting: async function (k, d) { return (k in env.settings) ? env.settings[k] : d; } };
let T = null;
try {
  T = new Function('GM_xmlhttpRequest', 'storageManager', 'setTimeout', 'Date', 'URLSearchParams', 'clog', 'console',
    trBlk + '\nreturn { tx: translateTextEx, order: jvTrGetOrder, kind: jvTrKindOf, classify: jvTrClassifyHttp, normalize: jvTrCustomEndpoint, cooldown: function(){return __jvTrEngineCooldown;}, reqs: function(){return __jvTrHostRequests;}, gate: jvTrHostGate };')(fakeGm, storageManager, fakeSetTimeout, fakeDate, URLSearchParams, { warn: function () {} }, console);
} catch (e) { console.log('  loadErr ' + e.message); }
ck(!!T, '翻译区块可独立执行（沙箱）');
const main = async function () {
  if (!T) return;
  const gBody = JSON.stringify([[[ '译文', '原文' ]]]);
  const okOpenai = JSON.stringify({ choices: [{ message: { content: 'openai译文' }, finish_reason: 'stop' }] });
  const okDeepseek = JSON.stringify({ choices: [{ message: { content: 'deepseek译文' }, finish_reason: 'stop' }] });
  const okDeepl = JSON.stringify({ translations: [{ text: 'deepl译文' }] });

  // 3.1 顺序回退：主 DeepSeek 401（AUTH_REQUIRED）→ 备选 OpenAI 成功；每引擎恰好 1 次请求。
  env.calls = []; env.clockNow = clockNow;
  env.settings = { translateEngine: 'deepseek', translateEngineFallback: 'openai,google', translateDeepseekApiKey: 'dk', translateOpenaiApiKey: 'ok' };
  env.reply = function (n) { return n === 1 ? { status: 401, body: 'unauthorized' } : { status: 200, body: okOpenai }; };
  const r1 = await T.tx('测试标题甲');
  ck(r1.text === 'openai译文' && r1.engine === 'openai', '主引擎失败后按备选顺序回退到 OpenAI');
  ck(env.calls.length === 2, '一次翻译失败回退：仅 2 次真实请求（每引擎 1 次，无重试）', 'calls=' + env.calls.length + ' hosts=' + env.calls.map(function (c) { return new URL(c.url).hostname; }).join(','));
  ck(env.calls[0] && /api\.deepseek\.com/.test(env.calls[0].url), '先打主引擎 DeepSeek');
  ck(env.calls[1] && /api\.openai\.com/.test(env.calls[1].url), '再打备选 OpenAI');
  ck(env.calls[0].headers && /^Bearer dk$/.test(env.calls[0].headers.Authorization || ''), 'DeepSeek 请求带对应 key');
  ck((T.cooldown().deepseek || 0) > (env.clockNow || clockNow), 'AUTH_REQUIRED 触发引擎冷却（600s）');
  ck(/\{\s*RATE_LIMITED: 45000,\s*AUTH_REQUIRED: 600000/.test(trBlk), '冷却表：限流 45s，鉴权 600s');

  // 3.2 冷却期内跳过：再翻一次，DeepSeek 不再被请求，只打 OpenAI。
  env.calls = [];
  env.reply = function (n) { return { status: 200, body: okOpenai }; };
  const r2 = await T.tx('测试标题乙');
  ck(r2.engine === 'openai' && env.calls.length === 1 && /api\.openai\.com/.test(env.calls[0].url), '冷却中的引擎被跳过（不再发请求）', JSON.stringify(r2) + ' calls=' + env.calls.length + ' ' + env.calls.map(function (c) { return new URL(c.url).hostname; }).join(','));

  // 3.3 缺 key 跳过：换主引擎 deepl 但无 key → 不请求，直接走有 key 的 openai。
  env.calls = []; env.settings = { translateEngine: 'deepl', translateEngineFallback: 'openai', translateOpenaiApiKey: 'ok' };
  const r3 = await T.tx('测试标题丙');
  ck(r3.engine === 'openai' && env.calls.length === 1, '缺 API Key 的引擎被跳过且不占请求');

  // 3.4 429 限流：只请求一次即停，二次调用在冷却期内直接拒绝（COOLDOWN）。
  env.calls = []; env.clockNow = 9999999999999; // 重置虚拟时钟，避开旧的 600s 冷却
  env.settings = { translateEngine: 'deepl', translateEngineFallback: '', translateDeeplApiKey: 'dk2' };
  env.reply = function () { return { status: 429, body: 'Too Many Requests' }; };
  let e1 = null;
  try { await T.tx('测试标题丁'); } catch (e) { e1 = e; }
  ck(!!e1 && /RATE_LIMITED/.test(e1.message), '429 归类 RATE_LIMITED 并抛错', e1 && e1.message);
  ck(env.calls.length === 1, '限流后不重试（1 次请求）', 'calls=' + env.calls.length);
  env.calls = [];
  let e2 = null;
  try { await T.tx('测试标题戊'); } catch (e) { e2 = e; }
  ck(!!e2 && /COOLDOWN/.test(e2.message) && env.calls.length === 0, '限流冷却期内不再发请求', e2 && e2.message);

  // 3.5 空结果：HTTP 200 但译文为空 → EMPTY_RESULT，换下一个引擎（不是网络错误）。
  env.calls = []; env.clockNow = 9999999999999 + 5000000;
  env.settings = { translateEngine: 'google', translateEngineFallback: 'deepl', translateDeeplApiKey: 'dk3' };
  env.reply = function (n, opts) { return n === 1 ? { status: 200, body: JSON.stringify([[['', '原文']]]) } : { status: 200, body: okDeepl }; };
  const r4 = await T.tx('测试标题己');
  ck(r4.engine === 'deepl' && env.calls.length === 2, 'Google 空结果 → 回退 DeepL');
  ck(T.classify(401, '') === 'AUTH_REQUIRED' && T.classify(429, '') === 'RATE_LIMITED' && T.classify(402, '') === 'QUOTA_EXCEEDED' && T.classify(500, '') === 'NETWORK_ERROR', 'HTTP 状态分类表正确');

  // 3.6 全失败：错误信息带每引擎失败种类，且请求总数 ≤ 引擎数。
  env.calls = []; env.clockNow = 9999999999999 + 20000000;
  env.settings = { translateEngine: 'deepseek', translateEngineFallback: 'openai', translateDeepseekApiKey: 'a', translateOpenaiApiKey: 'b' };
  env.reply = function () { return { status: 500, body: 'boom' }; };
  let e3 = null;
  try { await T.tx('测试标题庚'); } catch (e) { e3 = e; }
  ck(!!e3 && /NETWORK_ERROR/.test(e3.message) && env.calls.length === 2, '全失败抛可诊断错误，且每引擎只请求 1 次');

  // 3.7 字符串结果兼容：translateText 仍返回纯文本（老调用方）。
  ck(/const translateText = async \(text, sourceLang = "ja", targetLang = "zh-CN"\) => \(await translateTextEx\(text, sourceLang, targetLang\)\)\.text;/.test(s), 'translateText 兼容为返回纯文本');

  console.log('=== 4. 自定义端点（OpenAI 兼容中转站） ===');
  // 4.1 静态：下拉有 custom；三控件在回填/change/saveForm 收口；凭据名单含自定义 key。
  ck(/<option value="custom">/.test(s), '翻译引擎下拉含 custom 选项');
  ck(/\$\("#translateCustomEndpoint"\)\.val\(/.test(s) && /\$\("#translateCustomModel"\)\.val\(/.test(s) && /\$\("#translateCustomApiKey"\)\.val\(/.test(s), '自定义三字段回填');
  ck(/\["translateApiKey", "translateDeepseekApiKey", "translateOpenaiApiKey", "translateDeeplApiKey", "translateCustomEndpoint", "translateCustomModel", "translateCustomApiKey"\]\.forEach/.test(s), '自定义三字段 change 单键落盘');
  ck(/\["translateCustomEndpoint", "translateCustomModel", "translateCustomApiKey"\]\.forEach\(function \(id\) \{[\s\S]{0,120}?settingObj\[id\] = String/.test(s), '自定义三字段 saveForm 收口');
  ck(credLine.indexOf('"translateCustomApiKey"') >= 0, '凭据名单含 translateCustomApiKey');

  // 4.2 端点归一化：只接受 http(s)；base URL 自动补 /chat/completions；已带后缀不重复补。
  ck(T.normalize('https://relay.example.com/v1') === 'https://relay.example.com/v1/chat/completions', 'base URL 自动补 /chat/completions', T.normalize('https://relay.example.com/v1'));
  ck(T.normalize('https://relay.example.com/v1/chat/completions') === 'https://relay.example.com/v1/chat/completions', '完整 chat/completions 不重复补');
  ck(T.normalize('https://relay.example.com/v1/') === 'https://relay.example.com/v1/chat/completions', '尾部斜杠归一化');
  ck(T.normalize('javascript:alert(1)') === '' && T.normalize('file:///c:/x') === '' && T.normalize('') === '', '非 http(s)/空地址被拒绝');
  ck(T.normalize(' http://127.0.0.1:3000/v1 ') === 'http://127.0.0.1:3000/v1/chat/completions', '本地 http 中转可用');

  // 4.3 行为：自定义为主引擎，带自定义端点/模型/key；无 key 时不得发空的 Authorization。
  env.calls = []; env.clockNow = 9999999999999 + 40000000;
  env.settings = {
    translateEngine: 'custom', translateEngineFallback: 'google',
    translateCustomEndpoint: 'https://relay.example.com/v1', translateCustomModel: 'my-model', translateCustomApiKey: 'ck'
  };
  env.reply = function () { return { status: 200, body: okOpenai }; };
  const r5 = await T.tx('自定义端点甲');
  ck(r5.engine === 'custom' && r5.text === 'openai译文', '自定义引擎通过 OpenAI 兼容响应取译文');
  ck(env.calls.length === 1 && /^https:\/\/relay\.example\.com\/v1\/chat\/completions$/.test(env.calls[0].url), '请求打到自定义端点完整 URL', env.calls[0] && env.calls[0].url);
  let b5 = {}; try { b5 = JSON.parse(env.calls[0].data); } catch (e) {}
  ck(b5.model === 'my-model', '请求体使用 translateCustomModel', String(b5.model));
  ck(/^Bearer ck$/.test(env.calls[0].headers.Authorization || ''), '请求带自定义 key');

  env.calls = []; env.settings = {
    translateEngine: 'custom', translateEngineFallback: '',
    translateCustomEndpoint: 'https://relay.example.com/v1', translateCustomModel: '', translateCustomApiKey: ''
  };
  const r6 = await T.tx('自定义端点乙');
  ck(r6.engine === 'custom' && env.calls.length === 1, '无 key 的自定义端点也可调用');
  ck(env.calls[0] && !env.calls[0].headers.Authorization, '无 key 时不发空 Authorization 头');

  // 4.4 自定义端点未填/非法：不请求、直接报错（不能静默发到默认地址）。
  env.calls = []; env.settings = { translateEngine: 'custom', translateEngineFallback: '' };
  let e4 = null;
  try { await T.tx('自定义端点丙'); } catch (e) { e4 = e; }
  ck(!!e4 && /NO_ENDPOINT/.test(e4.message), '自定义端点为空直接报 NO_ENDPOINT', e4 && e4.message);
  ck(env.calls.length === 0, '自定义端点为空时不发任何请求');
  env.calls = []; env.settings = { translateEngine: 'custom', translateEngineFallback: '', translateCustomEndpoint: 'ftp://x/v1' };
  let e5 = null;
  try { await T.tx('自定义端点丁'); } catch (e) { e5 = e; }
  ck(!!e5 && /NO_ENDPOINT/.test(e5.message) && env.calls.length === 0, '非法协议端点被拒绝且不请求');

  // 4.5 回退：自定义 401 → 下一引擎（google）接住，各 1 次请求。
  env.calls = []; env.clockNow = 9999999999999 + 50000000;
  env.settings = {
    translateEngine: 'custom', translateEngineFallback: 'google',
    translateCustomEndpoint: 'https://relay.example.com/v1', translateCustomApiKey: 'ck'
  };
  env.reply = function (n) { return n === 1 ? { status: 401, body: 'bad key' } : { status: 200, body: gBody }; };
  const r7 = await T.tx('自定义端点戊');
  ck(r7.engine === 'google' && env.calls.length === 2, '自定义端点 401 → 回退 google（2 次请求）', env.calls.map(function (c) { return new URL(c.url).hostname; }).join(','));
  ck(T.cooldown().custom > (env.clockNow || clockNow), '自定义端点 AUTH_REQUIRED 后进入引擎冷却');
};
main().then(function () {
  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
}).catch(function (e) {
  console.log('  ERROR ' + (e && e.stack || e));
  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + (fail + 1));
  process.exit(1);
});
