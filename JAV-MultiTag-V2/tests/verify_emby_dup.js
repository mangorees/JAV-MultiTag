/* 第二梯队 §4/§6/§7 纯函数单元测试：从 src 抽取 EMBY 查重区块，mock 全局后断言。
   mock：window.gmHttp.get（可控响应）、window.__jvCarCode.key、window.location、clog。 */
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const t = fs.readFileSync(src, 'utf8');
const start = t.indexOf('// ===== V2-EMBY-DUP-START =====');
const end = t.indexOf('// ===== V2-EMBY-DUP-END =====');
if (start < 0 || end < 0 || end <= start) { console.error('BLOCK_NOT_FOUND'); process.exit(2); }
const block = t.slice(start, end);

let lastHeaders = null, getImpl = null;
const mockWindow = {
    gmHttp: { get: (url, params, headers) => { lastHeaders = headers; return getImpl(url, params, headers); } },
    __jvCarCode: { key: (x) => String(x == null ? '' : x).toUpperCase().replace(/[^A-Z0-9]/g, '') },
    location: { origin: 'https://sukebei.nyaa.si' }
};
const mockClog = { warn: () => {}, log: () => {} };

let api;
try {
    /* R-20（真机修正）：src 已把裸 clog 调用换成 jvWarn/jvInfo（A 组轻量站没有 window.clog）。
       这里把两者桥接到 mockClog，断言语义不变。 */
    const jvWarn = (...a) => mockClog.warn(...a);
    const jvInfo = (...a) => mockClog.log(...a);
    api = new Function('window', 'clog', 'encodeURIComponent', 'jvWarn', 'jvInfo',
        block + '\nreturn { jvEmbyCfg, jvEmbyQuery, jvEmbyHit, jvCheckEmby, jvMapLimit, jvOutlineCard, jvClearOutline, jvApplyHighlight, jvBuildHasDownRecords };'
    )(mockWindow, mockClog, encodeURIComponent, jvWarn, jvInfo);
} catch (e) { console.error('EVAL_FAIL: ' + e.message); process.exit(2); }

function makeEl() {
    const attrs = {}, sty = {};
    return {
        getAttribute: (k) => (k in attrs ? attrs[k] : null),
        setAttribute: (k, v) => { attrs[k] = String(v); },
        removeAttribute: (k) => { delete attrs[k]; },
        style: {
            getPropertyValue: (k) => (k in sty ? sty[k] : ''),
            setProperty: (k, v, p) => { sty[k] = v; sty['__p_' + k] = p || ''; },
            removeProperty: (k) => { delete sty[k]; delete sty['__p_' + k]; },
            getPropertyPriority: (k) => (sty['__p_' + k] || '')
        }
    };
}

let pass = 0, fail = 0;
function eq(label, got, want) {
    if (got === want) { console.log('  PASS  ' + label + ' => ' + JSON.stringify(got)); pass++; }
    else { console.log('  FAIL  ' + label + ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); fail++; }
}

(async function main() {
    console.log('=== §4 配置/查询/命中 ===');
    eq('默认 cfg', JSON.stringify(api.jvEmbyCfg({})), JSON.stringify({ root: 'http://127.0.0.1:8096', seg: '/emby/Items', apiKey: '' }));
    eq('seg=/Items', api.jvEmbyCfg({ embyApiPath: '/Items' }).seg, '/Items');
    eq('自定义 root/apiKey', JSON.stringify(api.jvEmbyCfg({ serverUrl: 'http://x:1', apiKey: 'K' })), JSON.stringify({ root: 'http://x:1', seg: '/emby/Items', apiKey: 'K' }));
    const q = api.jvEmbyQuery('ABP-340');
    eq('query.searchTerm', q.searchTerm, 'ABP-340');
    eq('query.limit', q.limit, 2);
    eq('query.includeItemTypes', q.includeItemTypes, 'Movie');
    eq('query.recursive', q.recursive, 'true');
    eq('命中 Items>0', api.jvEmbyHit({ Items: [{ Name: 'x' }] }), true);
    eq('空 Items', api.jvEmbyHit({ Items: [] }), false);
    eq('无 Items 字段', api.jvEmbyHit({}), false);

    console.log('=== §4 jvCheckEmby（网络/头注入/静默跳过）===');
    getImpl = () => Promise.resolve({ Items: [{ Name: 'ABP-340' }] });
    eq('命中 true', await api.jvCheckEmby('ABP-340', {}), true);
    eq('无 apiKey 头为空对象', JSON.stringify(lastHeaders), '{}');
    getImpl = () => Promise.resolve({ Items: [] });
    eq('未命中 false', await api.jvCheckEmby('ABP-340', {}), false);
    eq('空码 null', await api.jvCheckEmby('', {}), null);
    getImpl = () => Promise.reject(new Error('ECONNREFUSED'));
    eq('连不上 null', await api.jvCheckEmby('ABP-340', {}), null);
    getImpl = (url, params, headers) => { lastHeaders = headers; return Promise.resolve({ Items: [] }); };
    await api.jvCheckEmby('ABP-340', { apiKey: 'SECRET' });
    eq('apiKey 头注入', JSON.stringify(lastHeaders), '{"X-Emby-Token":"SECRET"}');

    console.log('=== jvMapLimit（限流+保序）===');
    let active = 0, maxActive = 0;
    const mapped = await api.jvMapLimit([1, 2, 3, 4, 5], 2, async (x) => {
        active++; maxActive = Math.max(maxActive, active);
        await new Promise(r => setTimeout(r, 5));
        active--; return x * 2;
    });
    eq('结果保序', JSON.stringify(mapped), '[2,4,6,8,10]');
    eq('并发上限=2', maxActive <= 2, true);

    console.log('=== §7 高亮三件套 ===');
    const el = makeEl();
    eq('描边', api.jvOutlineCard(el, '2px solid red'), true);
    eq('important', el.style.getPropertyPriority('outline'), 'important');
    eq('备份为空串', el.style.getPropertyValue('outline') === '2px solid red', true);
    eq('幂等', api.jvOutlineCard(el, '3px solid blue'), true);
    eq('幂等不改值', el.style.getPropertyValue('outline'), '2px solid red');
    eq('还原', api.jvClearOutline(el), true);
    eq('还原后 outline 空', el.style.getPropertyValue('outline'), '');
    eq('标记清除', el.getAttribute('data-jv-outline'), null);
    eq('未标记 clear false', api.jvClearOutline(makeEl()), false);
    // 有原 outline 的还原
    const el2 = makeEl(); el2.style.setProperty('outline', '1px dashed black', '');
    api.jvOutlineCard(el2, '2px solid red'); api.jvClearOutline(el2);
    eq('还原原 outline', el2.style.getPropertyValue('outline'), '1px dashed black');

    console.log('=== §7 jvApplyHighlight（默认命中/reverse/跳过）===');
    const mk = (code) => ({ code, el: makeEl() });
    let pairs = [mk('ABP-340'), mk('YMDS-305')];
    const hit = new Set(['ABP340']); // key() 去非字母数字并大写
    let r = api.jvApplyHighlight(pairs, hit, '2px solid red', false, true, false);
    eq('默认高亮命中数', r.outlined, 1);
    eq('命中卡描边', pairs[0].el.getAttribute('data-jv-outline'), '1');
    eq('未命中卡不描边', pairs[1].el.getAttribute('data-jv-outline'), null);
    pairs = [mk('ABP-340'), mk('YMDS-305')];
    r = api.jvApplyHighlight(pairs, hit, '2px solid red', true, true, false);
    eq('reverse 高亮未命中数', r.outlined, 1);
    eq('reverse 未命中卡描边', pairs[1].el.getAttribute('data-jv-outline'), '1');
    pairs = [mk('ABP-340')];
    r = api.jvApplyHighlight(pairs, hit, '2px solid red', false, false, false);
    eq('enabled=false 整轮跳过', r.outlined + r.cleared, 0);
    r = api.jvApplyHighlight(pairs, null, '2px solid red', false, true, false);
    eq('hitSet=null 整轮跳过', r.outlined + r.cleared, 0);
    r = api.jvApplyHighlight(pairs, hit, '2px solid red', false, true, true);
    eq('EMBY 不可用整轮跳过', r.outlined + r.cleared, 0);

    console.log('=== §6 批量记录构造 ===');
    const recs = api.jvBuildHasDownRecords(['ABP-340', 'YMDS-305', 'ED-1'], [true, false, true], (c) => 'https://x/v/' + c);
    eq('只收命中2条', recs.length, 2);
    eq('第1条 carNum', recs[0].carNum, 'ABP-340');
    eq('第1条 actionType', recs[0].actionType, 'hasDown');
    eq('第1条 url', recs[0].url, 'https://x/v/ABP-340');
    const recs2 = api.jvBuildHasDownRecords(['ABP-340'], [true], null);
    eq('url 兜底', recs2[0].url, 'https://sukebei.nyaa.si/search?q=ABP-340');
    eq('null 结果不构造', api.jvBuildHasDownRecords(['ABP-340'], [null], null).length, 0);

    console.log('=== RESULT ===');
    console.log('pass=' + pass + ' fail=' + fail);
    process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error('ASYNC_FAIL: ' + (e && e.stack || e)); process.exit(2); });
