/* 第二梯队 §4/§6/§7 纯函数单元测试：从 src 抽取 EMBY 查重区块，mock 全局后断言。
    mock：window.gmHttp.get（可控响应）、window.__JV_MT__.carCode.key（U-3 统一命名空间）、window.location、clog。 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');
// U-3：原 window.__jv* 状态迁入脚本顶层 let；沙箱从产物抽取真实声明段，不硬写真值
const u3Decls = (t.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join('\n');
const start = t.indexOf('// ===== V2-EMBY-DUP-START =====');
const end = t.indexOf('// ===== V2-EMBY-DUP-END =====');
if (start < 0 || end < 0 || end <= start) { console.error('BLOCK_NOT_FOUND'); process.exit(2); }
const block = t.slice(start, end);

/* F-5：jvEmbySearchTerms 依赖源码里定义在 EMBY 区块之前的 JV_CODE_PREFIX_MAP（裸形态 → 补全前缀）。
   该定义不在 V2-EMBY-DUP 区块内，测试里必须把同一段真实源码拼进来，否则 ReferenceError 会被
   jvEmbySearchTerms 内部的 try/catch 吞掉，表现为「补全候选永远缺失」的假绿。 */
const pfxStart = t.indexOf('const JV_CODE_PREFIX_ROWS');
const pfxEnd = t.indexOf('function jvNormEnabled()');
if (pfxStart < 0 || pfxEnd < 0 || pfxEnd <= pfxStart) { console.error('PREFIX_BLOCK_NOT_FOUND'); process.exit(2); }
const prefixBlock = t.slice(pfxStart, pfxEnd);

let lastHeaders = null, getImpl = null, getCalls = 0;
const mockWindow = {
    gmHttp: { get: (url, params, headers) => { lastHeaders = headers; getCalls++; return getImpl(url, params, headers); } },
    /* V2.5.4：这里原来是「去非字母数字并大写」的简化桩，跟真实 jvCarCodeKeyRaw（:3166）差一条
       关键规则——真实实现会剥掉字母段前的数字前缀，于是 300MIUM-689 与 MIUM-689 落同一个 key。
       判定层改成按 key 比对后，桩必须复现这条规则，否则「裸形态 vs 完整前缀」永远比不中，
       测试会以假成真地报失败（本段新增断言的意义也就在这里）。 */
    __JV_MT__: { carCode: {
        key: (x) => {
            let s = String(x == null ? '' : x).toUpperCase().replace(/([0-9A-Z])[_-](?=[0-9A-Z])/g, '$1-');
            s = s.replace(/^\d*(?=[A-Z])/, '');
            return s.replace(/[^A-Z0-9]/g, '');
        }
    } },
    location: { origin: 'https://sukebei.nyaa.si', protocol: 'https:' }
};
const mockClog = { warn: () => {}, log: () => {} };

/* R-42：jvEmbyGet 先走页面原生 fetch（EMBY 回 `Access-Control-Allow-Origin: *`，不需要 TM 授权），
   失败才回落 GM_xmlhttpRequest。这里用一个可控 fetch 桩来断言两条路径。 */
let fetchImpl = null, fetchedUrls = [];
function mockFetch(url, opts) {
    fetchedUrls.push(url);
    if (!fetchImpl) return Promise.reject(new Error('no fetch in test'));
    return fetchImpl(url, opts);
}

let api;
try {
    /* R-20（真机修正）：src 已把裸 clog 调用换成 jvWarn/jvInfo（A 组轻量站没有 window.clog）。
       这里把两者桥接到 mockClog，断言语义不变。 */
    const jvWarn = (...a) => mockClog.warn(...a);
    const jvInfo = (...a) => mockClog.log(...a);
    const jvPorts = { gmHttp: () => mockWindow.gmHttp };
    api = new Function('window', 'clog', 'encodeURIComponent', 'jvWarn', 'jvInfo', 'fetch', 'URLSearchParams', 'jvPorts',
        u3Decls + '\n' + prefixBlock + '\n' + block + '\nreturn { jvEmbyCfg, jvEmbyQuery, jvEmbySearchTerm, jvEmbySearchTerms, jvEmbyHitFor, jvEmbyPickItem, jvEmbyCodeKey, jvEmbyNameKey, jvEmbyFetchUsable, jvEmbyIsLocalHost, jvEmbyGetTerm, jvEmbyGet, jvCheckEmby, jvEmbyCacheClear, jvEmbyCacheStore, jvMapLimit, jvOutlineCard, jvClearOutline, jvApplyHighlight, jvBuildHasDownRecords };'
    )(mockWindow, mockClog, encodeURIComponent, jvWarn, jvInfo, mockFetch, URLSearchParams, jvPorts);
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
    /* V2.5.4：2 → 10。判定层改成「条目里确有本片」后，2 条窗口会把真命中截断在外面。 */
    eq('query.limit', q.limit, 10);
    eq('query.includeItemTypes', q.includeItemTypes, 'Movie');
    eq('query.recursive', q.recursive, 'true');
    /* R-41：EMBY 库里 FC2 条目名是「FC2-5008653」，没有 PPV 段，查询前必须归一。 */
    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== R-41 FC2 查询词归一 ===');
    eq('searchTerm FC2-PPV-5008653', api.jvEmbySearchTerm('FC2-PPV-5008653'), 'fc2-5008653');
    eq('searchTerm FC2PPV-5008653', api.jvEmbySearchTerm('FC2PPV-5008653'), 'fc2-5008653');
    eq('searchTerm fc2_ppv_5008750', api.jvEmbySearchTerm('fc2_ppv_5008750'), 'fc2-5008750');
    eq('searchTerm FC2-5007844 已归一', api.jvEmbySearchTerm('FC2-5007844'), 'fc2-5007844');
    eq('searchTerm 同 query 口径', api.jvEmbyQuery('FC2PPV-5007652').searchTerm, 'fc2-5007652');
    eq('非 FC2 原样', api.jvEmbySearchTerm('HAWA-390'), 'HAWA-390');
    eq('非 FC2 原样2', api.jvEmbySearchTerm('DLDSS-575'), 'DLDSS-575');
    eq('空码空串', api.jvEmbySearchTerm(''), '');
    eq('null 空串', api.jvEmbySearchTerm(null), '');
    eq('命中 Items>0', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: 'x' }] }), true);
    eq('空 Items', api.jvEmbyHitFor('MIUM-689', { Items: [] }), false);
    eq('无 Items 字段', api.jvEmbyHitFor('MIUM-689', {}), false);

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== §4 jvCheckEmby（网络/头注入/静默跳过）===');
    getImpl = () => Promise.resolve({ Items: [{ Name: 'ABP-340' }] });
    api.jvEmbyCacheClear();
    eq('命中 true', await api.jvCheckEmby('ABP-340', {}), true);
    eq('无 apiKey 头为空对象', JSON.stringify(lastHeaders), '{}');
    getImpl = () => Promise.resolve({ Items: [] });
    api.jvEmbyCacheClear();
    eq('未命中 false', await api.jvCheckEmby('ABP-340', {}), false);
    api.jvEmbyCacheClear();
    eq('空码 null', await api.jvCheckEmby('', {}), null);
    getImpl = () => Promise.reject(new Error('ECONNREFUSED'));
    api.jvEmbyCacheClear();
    eq('连不上 null', await api.jvCheckEmby('ABP-340', {}), null);
    getImpl = (url, params, headers) => { lastHeaders = headers; return Promise.resolve({ Items: [] }); };
    api.jvEmbyCacheClear();
    await api.jvCheckEmby('ABP-340', { apiKey: 'SECRET' });
    eq('apiKey 头注入', JSON.stringify(lastHeaders), '{"X-Emby-Token":"SECRET"}');

    /* R-42：EMBY 的 CORS 是 `*`，页面原生 fetch 就能直取；不能因为 TM 的跨源授权弹窗被拒就整页没菱形。 */
    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== R-42 fetch 优先 / GM 回落 ===');
    mockWindow.location.protocol = 'http:';   // http 页面不涉及混合内容，fetch 通道应被使用
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: 'ABP-340' }] }) });
    getCalls = 0;
    api.jvEmbyCacheClear();
    eq('fetch 命中 true', await api.jvCheckEmby('ABP-340', {}), true);
    eq('fetch 成功不再调 GM', getCalls, 0);
    fetchedUrls = [];
    api.jvEmbyCacheClear();
    await api.jvCheckEmby('FC2PPV-5008653', {});
    eq('fetch URL 用归一查询词', /searchTerm=fc2-5008653/.test(decodeURIComponent(fetchedUrls[0] || '')) || /searchTerm=fc2-5008653/.test(fetchedUrls[0] || ''), true);
    fetchImpl = () => Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) });
    getCalls = 0; getImpl = () => Promise.resolve({ Items: [{ Name: 'x' }] });
    api.jvEmbyCacheClear();
    eq('fetch 非 2xx 回落 GM', await api.jvCheckEmby('ABP-340', {}), true);
    eq('回落确实调了 GM', getCalls > 0, true);
    fetchImpl = () => Promise.reject(new Error('CORS'));
    getCalls = 0; getImpl = () => Promise.resolve({ Items: [] });
    api.jvEmbyCacheClear();
    eq('fetch 抛错回落 GM', await api.jvCheckEmby('ABP-340', {}), false);
    eq('抛错也调了 GM', getCalls > 0, true);
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.reject(new Error('bad json')) });
    getImpl = () => Promise.resolve({ Items: [{ Name: 'y' }] });
    api.jvEmbyCacheClear();
    eq('json 坏了回落 GM', await api.jvCheckEmby('ABP-340', {}), true);

    /* F-1（062 §5.1）：原 R-42b 断言「https 页面 + http 目标 => 不走 fetch」本身是错的。
       实测 tests/_mixed_probe.js：https 的 sukebei 页 fetch http://192.168.5.41:8096 → 6ms/200/cors，
       Chrome 对私有地址有混合内容豁免。旧判据把 75 条全挤进 GM 通道（~1000ms/条、并发 2 → 37.5s）。 */
    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== F-1 混合内容判据：私有地址豁免 ===');
    eq('isLocalHost 127.0.0.1', api.jvEmbyIsLocalHost('127.0.0.1'), true);
    eq('isLocalHost localhost', api.jvEmbyIsLocalHost('localhost'), true);
    eq('isLocalHost 192.168.5.41', api.jvEmbyIsLocalHost('192.168.5.41'), true);
    eq('isLocalHost 10.0.0.9', api.jvEmbyIsLocalHost('10.0.0.9'), true);
    eq('isLocalHost 172.16.0.1', api.jvEmbyIsLocalHost('172.16.0.1'), true);
    eq('isLocalHost 172.31.255.254', api.jvEmbyIsLocalHost('172.31.255.254'), true);
    eq('isLocalHost 172.15.0.1 不是私有段', api.jvEmbyIsLocalHost('172.15.0.1'), false);
    eq('isLocalHost 172.32.0.1 不是私有段', api.jvEmbyIsLocalHost('172.32.0.1'), false);
    eq('isLocalHost 8.8.8.8 公网', api.jvEmbyIsLocalHost('8.8.8.8'), false);
    eq('isLocalHost empty', api.jvEmbyIsLocalHost(''), false);

    mockWindow.location.protocol = 'https:';
    eq('https 页面 + 私有 http 目标 => 走 fetch（F-1 核心）', api.jvEmbyFetchUsable('http://192.168.5.41:8096/emby/Items'), true);
    eq('https 页面 + 127.0.0.1 => 走 fetch', api.jvEmbyFetchUsable('http://127.0.0.1:8096/emby/Items'), true);
    eq('https 页面 + https 目标 => 走 fetch', api.jvEmbyFetchUsable('https://emby.local/emby/Items'), true);
    eq('https 页面 + 公网 http 目标 => 不走 fetch', api.jvEmbyFetchUsable('http://example.com/emby/Items'), false);
    eq('https 页面 + 公网 http 域名 => 不走 fetch', api.jvEmbyFetchUsable('http://emby.example.com/emby/Items'), false);
    mockWindow.location.protocol = 'http:';
    eq('http 页面 + 公网 http 目标 => 走 fetch', api.jvEmbyFetchUsable('http://example.com/emby/Items'), true);

    /* 私有地址在 https 页面应真的走 fetch，不再回落 GM */
    mockWindow.location.protocol = 'https:';
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: 'z' }] }) });
    fetchedUrls = []; getCalls = 0; getImpl = () => Promise.resolve({ Items: [] });
    api.jvEmbyCacheClear();
    eq('https 页 + 私有地址走 fetch 并命中', await api.jvCheckEmby('ABP-340', {}), true);
    eq('https 页 + 私有地址确实调了 fetch', fetchedUrls.length, 1);
    eq('https 页 + 私有地址不再调 GM', getCalls, 0);

    /* 公网 http 目标在 https 页面仍必须跳过 fetch */
    getImpl = () => Promise.resolve({ Items: [{ Name: 'z' }] });
    fetchImpl = () => { throw new Error('fetch 不该被调用'); };
    fetchedUrls = []; getCalls = 0;
    api.jvEmbyCacheClear();
    eq('https 页 + 公网 http => 直连 GM 命中', await api.jvCheckEmby('ABP-340', { serverUrl: 'http://example.com' }), true);
    eq('https 页 + 公网 http => 没有调 fetch', fetchedUrls.length, 0);
    eq('https 页 + 公网 http => 调了 GM', getCalls > 0, true);
    fetchImpl = null;

    /* F-5（062 §5.2）：库里同一条片子可能只以「裸形态」或只以「完整前缀形态」之一存在，
       只发一个 searchTerm 时口径相反的必然漏检。候选列表首个保持原书写形态（不改旧行为），
       其后依次补去前缀 / 补全前缀；命中即停，全部未命中才返回最后一次响应。 */
    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== F-5 前缀形态多路回退 ===');
    eq('候选 FC2 首位 fc2-数字', JSON.stringify(api.jvEmbySearchTerms('FC2PPV-5008653')), '["fc2-5008653","5008653"]');
    eq('候选完整前缀 → 裸形态', JSON.stringify(api.jvEmbySearchTerms('300MIUM-1410')), '["300MIUM-1410","MIUM-1410"]');
    eq('候选裸形态 → 补全前缀', JSON.stringify(api.jvEmbySearchTerms('MIUM-689')), '["MIUM-689","300MIUM-689"]');
    eq('候选 116SHN 去前缀', JSON.stringify(api.jvEmbySearchTerms('116SHN-789')), '["116SHN-789","SHN-789"]');
    eq('候选 SHN 补全', JSON.stringify(api.jvEmbySearchTerms('SHN-078')), '["SHN-078","116SHN-078"]');
    eq('候选 T38 首位保持原形态', JSON.stringify(api.jvEmbySearchTerms('T38-076')), '["T38-076"]');
    eq('候选无前缀表项只 1 条', JSON.stringify(api.jvEmbySearchTerms('VENX-387')), '["VENX-387"]');
    eq('候选空码为空数组', JSON.stringify(api.jvEmbySearchTerms('')), '[]');
    eq('候选 null 为空数组', JSON.stringify(api.jvEmbySearchTerms(null)), '[]');
    /* 多路回退的行为：第一条就命中时只发 1 次请求 */
    mockWindow.location.protocol = 'http:';
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: 'hit' }] }) });
    fetchedUrls = []; getCalls = 0;
    api.jvEmbyCacheClear();
    eq('首位命中 => true', await api.jvCheckEmby('MIUM-689', {}), true);
    eq('首位命中只发 1 次', fetchedUrls.length, 1);
    /* 首条不命中、第二条命中：应发 2 次且返回 true */
    let n = 0;
    fetchImpl = () => { n++; return Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: n >= 2 ? [{ Name: 'hit2' }] : [] }) }); };
    fetchedUrls = []; getCalls = 0; n = 0;
    api.jvEmbyCacheClear();
    eq('第二条命中 => true', await api.jvCheckEmby('MIUM-689', {}), true);
    eq('第二条命中发了 2 次', fetchedUrls.length, 2);
    eq('第二条用的是补全前缀', /searchTerm=300MIUM-689/.test(decodeURIComponent(fetchedUrls[1] || '')), true);
    /* 两条都不命中 => false，且不该抛 */
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [] }) });
    fetchedUrls = [];
    api.jvEmbyCacheClear();
    eq('两条都不中 => false', await api.jvCheckEmby('MIUM-689', {}), false);
    eq('两条都不中发 2 次', fetchedUrls.length, 2);
    /* 单候选码仍只发 1 次（零回归） */
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [] }) });
    fetchedUrls = [];
    api.jvEmbyCacheClear();
    eq('单候选不命中 => false', await api.jvCheckEmby('VENX-387', {}), false);
    eq('单候选只发 1 次', fetchedUrls.length, 1);
    /* 首条抛错、第二条命中：仍应 true（不能因为第一条错就整体 null） */
    n = 0;
    fetchImpl = () => { n++; if (n === 1) throw new Error('boom'); return Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: 'x' }] }) }); };
    getImpl = () => Promise.reject(new Error('gm down'));
    fetchedUrls = []; getCalls = 0; n = 0;
    api.jvEmbyCacheClear();
    eq('首条抛错第二条命中 => true', await api.jvCheckEmby('MIUM-689', {}), true);
    /* 全通道都失败 => null（jvCheckEmby 的不可用语义不变） */
    fetchImpl = () => { throw new Error('boom'); };
    getImpl = () => Promise.reject(new Error('gm down'));
    api.jvEmbyCacheClear();
    eq('全失败 => null', await api.jvCheckEmby('MIUM-689', {}), null);
    fetchImpl = null;

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== jvMapLimit（限流+保序）===');
    let active = 0, maxActive = 0;
    const mapped = await api.jvMapLimit([1, 2, 3, 4, 5], 2, async (x) => {
        active++; maxActive = Math.max(maxActive, active);
        await new Promise(r => setTimeout(r, 5));
        active--; return x * 2;
    });
    eq('结果保序', JSON.stringify(mapped), '[2,4,6,8,10]');
    eq('并发上限=2', maxActive <= 2, true);

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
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

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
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

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== §6 批量记录构造 ===');
    const recs = api.jvBuildHasDownRecords(['ABP-340', 'YMDS-305', 'ED-1'], [true, false, true], (c) => 'https://x/v/' + c);
    eq('只收命中2条', recs.length, 2);
    eq('第1条 carNum', recs[0].carNum, 'ABP-340');
    eq('第1条 actionType', recs[0].actionType, 'hasDown');
    eq('第1条 url', recs[0].url, 'https://x/v/ABP-340');
    const recs2 = api.jvBuildHasDownRecords(['ABP-340'], [true], null);
    eq('url 兜底', recs2[0].url, 'https://sukebei.nyaa.si/search?q=ABP-340');
    eq('null 结果不构造', api.jvBuildHasDownRecords(['ABP-340'], [null], null).length, 0);

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== V2.5.4 归一判定层（jvEmbyHitFor / jvEmbyPickItem）===');
    /* 这一段是本次缺陷修复的核心：旧判定 = Items.length>0（模糊匹配即算命中），
       新判定 = 条目名拉回本地跑 extract→key 精确比对。
        真实运行时 window.__JV_MT__.carCode 由产物导出 key/variants/extract 三个函数；
       沙箱里只有 key（上文 mock），所以先断言「无 extract 时保守放行」= 旧语义，
       再注入一个模拟 jvExtractCarCode 的 extract 验证精确判定。 */
    eq('无 extract 时按旧语义放行', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: 'hit' }] }), true);
    eq('无 extract 时空 Items 仍 false', api.jvEmbyHitFor('MIUM-689', { Items: [] }), false);
    eq('无 extract 时无 Items 仍 false', api.jvEmbyHitFor('MIUM-689', {}), false);

    /* 模拟真实 jvExtractCarCode：从任意文本里抽出「[数字前缀]字母段-数字」或 FC2 形态 */
    mockWindow.__JV_MT__.carCode.extract = (raw) => {
        const t = String(raw == null ? '' : raw);
        const fc = /FC2[\s\-_]*(?:PPV)?[\s\-_]*(\d{6,8})/i.exec(t);
        if (fc) return 'FC2-PPV-' + fc[1];
        const m = /(\d{0,4})([A-Za-z]{2,12})[\-_ ]?(\d{2,7})(?![0-9])/.exec(t);
        if (!m) return null;
        return (m[1] || '') + m[2].toUpperCase() + '-' + m[3];
    };
    /* 核心一：漏检 —— EMBY 里存的是完整前缀形态，站点给的是裸形态（062 §2.6 实测的主流情形） */
    eq('裸形态查完整前缀命中', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: '300MIUM-689 某标题' }] }), true);
    eq('完整前缀查裸形态命中', api.jvEmbyHitFor('300MIUM-1410', { Items: [{ Name: '[HD]MIUM-1410 某标题' }] }), true);
    eq('带标题噪声也命中', api.jvEmbyHitFor('SHN-078', { Items: [{ Name: '116SHN-078 (2023) [1080p]' }] }), true);
    /* 核心二：误报 —— searchTerm 模糊匹配会返回不相干条目，旧判定在这里点亮了假菱形 */
    eq('模糊返回不相干条目 => 不算命中', api.jvEmbyHitFor('MIUM-1', { Items: [{ Name: 'MIUM-1400' }] }), false);
    eq('部分数字不算命中', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: 'MIUM-6894' }] }), false);
    eq('字母段不同不算命中', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: 'ABP-689' }] }), false);
    /* 核心三：命中条目要挑对，不能盲取 Items[0]（旧 D2 会让链接指向别人的条目） */
    const mixedResp = { Items: [{ Name: 'MIUM-1400' }, { Name: '300MIUM-689' }, { Name: 'ABP-001' }] };
    eq('多条目里挑出本片', api.jvEmbyPickItem('MIUM-689', mixedResp).Name, '300MIUM-689');
    eq('多条目命中判定', api.jvEmbyHitFor('MIUM-689', mixedResp), true);
    eq('全不相干则 null', api.jvEmbyPickItem('MIUM-689', { Items: [{ Name: 'MIUM-1400' }] }), null);
    eq('提不出番号的条目保守放行', api.jvEmbyHitFor('MIUM-689', { Items: [{ Name: '' }] }), true);
    /* 端到端：走完整 jvCheckEmby，验证模糊返回不再算命中 */
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: 'MIUM-1400' }] }) });
    fetchedUrls = [];
    api.jvEmbyCacheClear();
    eq('端到端：模糊返回 => false', await api.jvCheckEmby('MIUM-689', {}), false);
    eq('端到端：两条候选都试完', fetchedUrls.length, 2);
    fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: '300MIUM-689' }] }) });
    fetchedUrls = [];
    api.jvEmbyCacheClear();
    eq('端到端：归一命中 => true', await api.jvCheckEmby('MIUM-689', {}), true);
    eq('端到端：归一命中只发 1 条', fetchedUrls.length, 1);
    delete mockWindow.__JV_MT__.carCode.extract;
    fetchImpl = null;

    try { api.jvEmbyCacheClear(); } catch (e) {}   /* F-2：段间清缓存，保证每段都发真请求 */
    console.log('=== RESULT ===');
    console.log('pass=' + pass + ' fail=' + fail);
    process.exit(fail === 0 ? 0 : 1);
})().catch(e => { console.error('ASYNC_FAIL: ' + (e && e.stack || e)); process.exit(2); });
