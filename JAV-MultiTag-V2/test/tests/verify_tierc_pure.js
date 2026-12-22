globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* 批次C纯函数单元测试：从 src 抽取「番号跳转配置」与「发行日期」两个独立区块，mock 全局后断言。 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');

// 区块一：jvLinkCfg / jvLoadLinkSetting / jvApplyColor（到 jvCreateLink 之前，含 JV_STATE_ICONS/jvStateIcon）
const s1 = t.indexOf('let __jvLinkSettingCache = null;');
const e1 = t.indexOf('function jvCreateLink(code, status)');
// 区块二：发行日期核心（START → END）
const s2 = t.indexOf('// ===== V2-RELEASE-DATE-START =====');
const e2 = t.indexOf('// ===== V2-RELEASE-DATE-END =====');
if (s1 < 0 || e1 < 0 || e1 <= s1 || s2 < 0 || e2 < 0 || e2 <= s2) {
  console.error('BLOCK_NOT_FOUND s1=' + s1 + ' e1=' + e1 + ' s2=' + s2 + ' e2=' + e2);
  process.exit(2);
}

// ---- mock 环境 ----
let mockSetting = {};
let lastGetUrl = '';
let gmResponses = {}; // code -> html
let localStorageStore = {};
const mockWindow = {
  jvLinkCfgOverride: undefined,
  gmHttp: { get: (url) => { lastGetUrl = url; const c = decodeURIComponent(url.split('q=')[1] || ''); return Promise.resolve(gmResponses[c] || ''); } },
  __jvCarCode: { variants: (c) => [c] },
  localStorage: {
    getItem: (k) => (k in localStorageStore ? localStorageStore[k] : null),
    setItem: (k, v) => { localStorageStore[k] = v; }
  }
};
const mockStorage = { getSetting: () => Promise.resolve(mockSetting) };

let api;
try {
  const block = t.slice(s1, e1) + '\n' + t.slice(s2, e2);
  const jvPorts = { gmHttp: () => mockWindow.gmHttp };
  api = new Function('window', 'storageManager', 'encodeURIComponent', 'decodeURIComponent', 'jvPorts',
    block + '\nreturn { jvLinkCfg, jvLoadLinkSetting, jvApplyColor, jvParseReleaseDate, jvNormalizeDate, jvReadReleaseCache, jvWriteReleaseCache, jvQueryReleaseDate, JV_RELEASE_DATE_CACHE_KEY };'
  )(mockWindow, mockStorage, encodeURIComponent, decodeURIComponent, jvPorts);
} catch (e) { console.error('EVAL_FAIL: ' + e.message); process.exit(2); }

let pass = 0, fail = 0;
function eq(label, got, want) {
  if (got === want) { console.log('  PASS  ' + label + ' => ' + JSON.stringify(got)); pass++; }
  else { console.log('  FAIL  ' + label + ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); fail++; }
}

async function main() {
  console.log('=== jvLinkCfg 优先级（override > setting > 默认）===');
  mockWindow.jvLinkCfgOverride = undefined;
  mockSetting = {};
  await api.jvLoadLinkSetting();
  eq('默认主站', api.jvLinkCfg().openSite, 'https://www.javbus.com/${code}');
  eq('默认次站', api.jvLinkCfg().secondarySite, 'https://javdb.com/search?q=${code}');
  eq('默认主色', api.jvLinkCfg().color, '#236ED0FF');

  mockSetting = { jvLinkOpenSite: 'https://setting.example/${code}', jvLinkColor: '#123456' };
  await api.jvLoadLinkSetting();
  eq('setting 覆盖主站', api.jvLinkCfg().openSite, 'https://setting.example/${code}');
  eq('setting 覆盖颜色', api.jvLinkCfg().color, '#123456');

  mockWindow.jvLinkCfgOverride = { openSite: 'https://override.example/${code}' };
  await api.jvLoadLinkSetting();
  eq('override 高于 setting', api.jvLinkCfg().openSite, 'https://override.example/${code}');
  eq('无 override 项仍用 setting', api.jvLinkCfg().color, '#123456');

  mockWindow.jvLinkCfgOverride = { openSite: '' };
  eq('override 空串视为无效回落 setting', api.jvLinkCfg().openSite, 'https://setting.example/${code}');
  mockWindow.jvLinkCfgOverride = undefined;

  console.log('=== jvApplyColor ===');
  /* R-22（m04557）：胶囊去装饰后，jvApplyColor 只写文字色。
     以前还会写 borderColor 与 1F 透明度的 background，把番号画成一块高亮方块，
     与站内正文割裂；现在对齐 JEL——番号只是正文里的一段彩色文字。 */
  const a = { style: {} };
  api.jvApplyColor(a, '#236ED0FF');
  eq('文字色', a.style.color, '#236ED0FF');
  eq('R-22 不再写边框色（胶囊已无边框）', a.style.borderColor, undefined);
  eq('R-22 不再写 1F 透明度背景', a.style.background, undefined);

  console.log('=== jvParseReleaseDate 双正则 ===');
  eq('优先 /works/date/', api.jvParseReleaseDate('<a href="/works/date/2024-05-17">x</a>'), '2024-05-17');
  eq('回落 YYYY/MM/DD', api.jvParseReleaseDate('发行 2024/05/18 制作'), '2024-05-18');
  eq('两者皆有时优先前者', api.jvParseReleaseDate('2024/01/01 /works/date/2024-02-02'), '2024-02-02');
  eq('无日期返回空', api.jvParseReleaseDate('<div>no date</div>'), '');
  eq('非字符串返回空', api.jvParseReleaseDate(null), '');
  eq('归一化斜杠', api.jvNormalizeDate('2024/05/18'), '2024-05-18');

  console.log('=== 发行日期缓存 + 查询 ===');
  localStorageStore = {};
  eq('空缓存', JSON.stringify(api.jvReadReleaseCache()), '{}');
  api.jvWriteReleaseCache({ 'ABC-1': { date: '2024-01-01' } });
  eq('缓存写入', api.jvReadReleaseCache()['ABC-1'].date, '2024-01-01');
  // 命中缓存不触发网络
  lastGetUrl = '';
  const cached = await api.jvQueryReleaseDate('ABC-1');
  eq('缓存命中', cached.date, '2024-01-01');
  eq('缓存命中不请求网络', lastGetUrl, '');
  // 网络命中
  localStorageStore = {};
  mockWindow.__jvCarCode.variants = (c) => [c];
  gmResponses['ABP-340'] = '<a href="/works/date/2024-06-15">x</a>';
  lastGetUrl = '';
  const netHit = await api.jvQueryReleaseDate('ABP-340');
  eq('网络命中日期', netHit.date, '2024-06-15');
  eq('网络命中来源', netHit.source, 'AVBase');
  eq('请求 URL', lastGetUrl, 'https://www.avbase.net/works?q=ABP-340');
  eq('网络命中写缓存', api.jvReadReleaseCache()['ABP-340'].date, '2024-06-15');
  // 查不到返回 null 不写缓存
  gmResponses['NOPE-1'] = '<div>nothing</div>';
  const miss = await api.jvQueryReleaseDate('NOPE-1');
  eq('查不到返回 null', miss, null);
  eq('查不到不写缓存', api.jvReadReleaseCache()['NOPE-1'], undefined);

  console.log('=== RESULT ===');
  console.log('pass=' + pass + ' fail=' + fail);
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => { console.error('RUNTIME_FAIL: ' + e.message); process.exit(2); });
