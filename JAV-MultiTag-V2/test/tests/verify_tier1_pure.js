globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* 第一梯队纯函数单元测试：从 src 抽取纯函数区块，mock 全局后断言关键样本 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');
// F-4：番号提取依赖新增的 JV_CODE_SEG / *_RE / NOISE_RE / jvCodeSegAccept，它们定义在 siteExtractCode 之前（不在 JV_CODE_PATTERNS 区块），必须一并抽取。
const f4Start = t.indexOf('const JV_CODE_SEG');
const f4End = t.indexOf('function siteExtractCode');
const start = t.indexOf('const JV_CODE_PATTERNS');
const end = t.indexOf('unsafeWindow.gmHttp = window.gmHttp = new class {');
if (f4Start < 0 || f4End <= f4Start || start < 0 || end < 0 || end <= start) { console.error('BLOCK_NOT_FOUND'); process.exit(2); }
let block = t.slice(f4Start, f4End) + '\n' + t.slice(start, end);

const mockWindow = {};
const mockStorage = { getSetting: () => Promise.resolve({}) };
const mockGm = () => {};
const mockLocation = { href: 'https://javdb.com/' };

let api;
try {
    api = new Function('window', 'unsafeWindow', 'storageManager', 'GM_xmlhttpRequest', 'location', 'setTimeout',
        block + '\nreturn { jvExtractCarCode, jvCarCodeKey, jvCarCodeVariants, jvNormEnabled, jvToHalfWidthCode, jvCoverFallbackUrl, jvCoverFallbackChain, jvResortPageUrl, JV_CODE_PREFIX_MAP };'
    )(mockWindow, mockWindow, mockStorage, mockGm, mockLocation, setTimeout);
} catch (e) { console.error('EVAL_FAIL: ' + e.message); process.exit(2); }

let pass = 0, fail = 0;
function eq(label, got, want) {
    if (got === want) { console.log('  PASS  ' + label + ' => ' + JSON.stringify(got)); pass++; }
    else { console.log('  FAIL  ' + label + ' got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); fail++; }
}

console.log('=== 番号识别层 ===');
eq('URE-143', api.jvExtractCarCode('URE-143'), 'URE-143');
eq('[FC2-PPV-5010278]标题', api.jvExtractCarCode('[FC2-PPV-5010278] 作品詳細'), 'FC2-PPV-5010278');
eq('PRED-906', api.jvExtractCarCode('PRED-906 一些标题'), 'PRED-906');
eq('v008 单字母前缀', api.jvExtractCarCode('v008'), 'V-008');
eq('Tiny_kuzu_1214 不误匹配', api.jvExtractCarCode('Tiny_kuzu_1214'), null);

console.log('=== 归一/检索层 ===');
eq('123ABC-456 剥前导数字', api.jvCarCodeKey('123ABC-456'), 'ABC456');
eq('FC2族归一', api.jvCarCodeKey('FC2-PPV-5010278'), 'fc2-5010278');
eq('欧美点数跳过大写', api.jvCarCodeKey('ABCD.22.05.14'), 'ABCD.22.05.14');
eq('全角折叠', api.jvToHalfWidthCode('ＡＢＣ'), 'ABC');
eq('58表末条映射', api.JV_CODE_PREFIX_MAP['SHH'], '116SHH');

console.log('=== 封面换源清洗 ===');
eq('清洗 url(&quot;...&quot;);)', api.jvCoverFallbackUrl('url(&quot;https://x.com/c.jpg&quot;););'), 'https://x.com/c.jpg');
eq('链 ${code} 替换', api.jvCoverFallbackChain({ coverFallbackChain: 'https://x.com/${code}.jpg' }, 'ABC-123').join(','), 'https://x.com/ABC-123.jpg');

console.log('=== 排序B键 URL ===');
eq('无page参数拼?', api.jvResortPageUrl('https://javdb.com/v?q=abc', 3), 'https://javdb.com/v?q=abc&page=3');
eq('有page参数replace', api.jvResortPageUrl('https://javdb.com/v?page=1', 5), 'https://javdb.com/v?page=5');

console.log('=== 全局联动暴露 ===');
eq('__JV_MT__.carCode 暴露', typeof mockWindow.__JV_MT__.carCode.key, 'function');

console.log('=== RESULT ===');
console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail === 0 ? 0 : 1);
