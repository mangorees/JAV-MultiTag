// V3.7.0 批6 门：A-08 115 两阶段匹配 + A-11 隐私遮罩最小版 + G-01 115 域请求闸
// 手段：源码结构断言 + 把纯函数用 new Function 拆出来真跑数值断言；searchFiles 两阶段循环用假 searchFiles 注入，验请求次数/停止条件。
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
function grab(start, endPat) {
  const re = (endPat instanceof RegExp) ? endPat : new RegExp(endPat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const i = s.indexOf(start);
  if (i < 0) return '';
  const rest = s.slice(i + start.length);
  const m = re.exec(rest);
  return m ? start + rest.slice(0, m.index) : '';
}
function fnSrc(name) {
  const i = s.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i, j + 1);
}
function report() {
  ck(pass > 0 && fail === 0, '本门无 FAIL', 'pass=' + pass + ' fail=' + fail);
  console.log('TOTAL pass=' + pass + ' fail=' + fail);
  process.exitCode = fail ? 1 : 0;
}

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 或 3.7.0-test.N');
ck(/return "3\.7\.[01](-test\.\d+)?"/.test(s), '内部版本返回 3.7.0 或 test.N');
ck(!/@version\s+3\.7\.0-test\.(?:[0-9]|1[0-4])\b/.test(s.slice(0, 800)) && !/return "3\.7\.0-test\.(?:[0-9]|1[0-4])"/.test(s), '无残留 test.0–test.14 旧版本串（两处版本位；历史注释不算）');

console.log('=== 2. G-01 115 域请求闸（结构）===');
const gate = fnSrc('jv115HostGate');
ck(gate.length > 0 && /JV_115_HOST_INTERVAL_MS/.test(gate) && /lastAt/.test(gate), 'jv115HostGate 存在且用间隔常量');
ck(/const JV_115_HOST_INTERVAL_MS = 1200/.test(s), '115 间隔 1200ms');
const searchFnSrc = grab('}, searchFiles = async', 'class WangPan115TaskPlugin');
ck(/jv115HostGate\(\(\) => gmHttp\.gmRequest\("GET", url, null, \{\}, \{\}, void 0, \{ retry: 0 \}\)\)/.test(searchFnSrc), 'searchFiles 走闸门且 retry:0');
ck(/search_value=\$\{encodeURIComponent\(search_value\)\}/.test(searchFnSrc), 'searchFiles URL 保留原搜索参数');

console.log('=== 3. A-08 两阶段匹配（结构 + 纯函数）===');
ck(/JV_M115_STAGE2_MAX = 2/.test(s) && /JV_M115_TOTAL_MAX = 1 \+ JV_M115_STAGE2_MAX/.test(s), '上限常量 1+2');
const helpers = [fnSrc('jv115CompactCode'), fnSrc('jv115NormName'), fnSrc('jv115Stage2Keys'), fnSrc('jv115NameMatches'), fnSrc('jv115MapFiles')].join('\n');
const hmod = new Function('utils', 'JV_M115_STAGE2_MAX', helpers + '\nreturn {compact:jv115CompactCode, norm:jv115NormName, keys:jv115Stage2Keys, match:jv115NameMatches, map:jv115MapFiles};')({
  formatDate: (d) => 'D' + (d.getTime() / 1000)
}, 2);
ck(hmod.compact('FC2-PPV-1234567') === 'fc21234567', 'compact: FC2-PPV-1234567 → fc21234567', hmod.compact('FC2-PPV-1234567'));
ck(hmod.compact('ABP-123') === 'abp123', 'compact: ABP-123 → abp123');
ck(hmod.norm('ABP-123.mp4') === 'abp 123', 'norm 去扩展名', hmod.norm('ABP-123.mp4'));
const k1 = hmod.keys('ABP-123');
ck(k1.length <= 2 && k1.includes('abp123') && k1.includes('123'), 'stage2 keys: 紧凑番号与尾号数字', JSON.stringify(k1));
ck(hmod.keys('ABW001').length === 0, '已是紧凑串不再做第二阶段（0 个二阶段键）', JSON.stringify(hmod.keys('ABW001')));
ck(hmod.match('ABP-123', 'abp 123 4k.mp4') === true, '匹配：空格/下划线分隔');
ck(hmod.match('ABP-123', 'ABP-123-C.mp4') === true, '匹配：原名含番号');
ck(hmod.match('ABP-123', 'XYZ-123.mp4') === false, '不匹配：不同前缀（尾号数字不单独放行）');
ck(hmod.match('ABP-123', 'ABP-1234.mp4') === false, '尾号不同不误配（ABP-1234 不匹配 ABP-123）');
ck(hmod.match('ABP-123', 'ABP-00123.mp4') === true, '补零尾号可匹配');
ck(hmod.match('ABP-123', '【中文字幕】abp_123_1080p.mp4') === true, '去扩展名归一后匹配（中文前缀+下划线）');
ck(hmod.match('FC2-PPV-1234567', 'fc2ppv 1234567 高清.mp4') === true, 'FC2 匹配');
ck(hmod.match('ABP-123', '') === false, '空名不匹配');
const mapped = hmod.map([{ fid: 1, pc: 'p1', n: 'abp 123.mp4', te: 5, s: 100 }, { fid: 1, pc: 'p2', n: 'cover.jpg', te: 5, s: 10 }, { fid: 0, pc: 'p3', n: 'abp-123.mp4', te: 5, s: 10 }]);
ck(mapped.length === 1 && mapped[0].name === 'abp 123.mp4', 'map 只留视频且要有 folderId', JSON.stringify(mapped.map((x) => x.name)));
const sfn = grab('    async searchFiles(carNum2) {', '    showMatchError(');
ck(/tryQuery\(queries\[0\]\)/.test(sfn) && /i < queries\.length && !hit/.test(sfn), '命中后不再查第二阶段');
ck(/throw e;/.test(sfn) && /"stop"/.test(sfn), '请求报错即停并记 stop');
ck(/\.slice\(0, JV_M115_TOTAL_MAX\)/.test(sfn), '总查询数被 JV_M115_TOTAL_MAX 截断');
const searchInner = sfn.slice(sfn.indexOf('{') + 1, sfn.lastIndexOf('}'));
const mockState = { calls: [], mode: 'miss' };
function fakeSearch(kw) {
  mockState.calls.push(kw);
  if (mockState.mode === 'hit') return Promise.resolve({ data: [{ fid: 1, pc: 'p1', n: 'abp 123.mp4', te: 1, s: 1 }] });
  if (mockState.mode === 'err') return Promise.resolve({ error: '请登录' });
  if (mockState.mode === 'hit2') return Promise.resolve({ data: mockState.calls.length >= 2 ? [{ fid: 1, pc: 'p1', n: 'abp123.mp4', te: 1, s: 1 }] : [] });
  return Promise.resolve({ data: [] });
}
function runSearch(code, mode) {
  mockState.mode = mode; mockState.calls = [];
  const f = new Function('carNum2', 'searchFiles', 'jv115Stage2Keys', 'jv115MapFiles', 'jv115NameMatches', 'jv115MatchNote', 'JV_M115_TOTAL_MAX',
    'return (async function() {\n' + searchInner + '\n})();');
  return Promise.resolve(f(code, fakeSearch, hmod.keys, hmod.map, hmod.match, () => {}, 3));
}
runSearch('ABP-123', 'miss').then((out1) => {
  ck(mockState.calls.length === 3, '全 miss 时查 1+2=3 次', JSON.stringify(mockState.calls));
  ck(Array.isArray(out1) && out1.length === 0, '全 miss 返回空数组');
  return runSearch('ABP-123', 'hit2');
}).then((out2) => {
  ck(mockState.calls.length === 2, '第二阶段命中即止（2 次请求）', JSON.stringify(mockState.calls));
  ck(out2.length === 1, '命中返回 1 条');
  return runSearch('ABP-123', 'err').then(() => 'no-throw', (e) => 'threw:' + e.message);
}).then((r3) => {
  ck(String(r3).startsWith('threw:') && mockState.calls.length === 1, '返回 error 立即停止（只 1 次）', String(r3));
  return runSearch('ABP-123', 'hit');
}).then((out4) => {
  ck(mockState.calls.length === 1 && out4.length === 1, '第一阶段命中只查 1 次', JSON.stringify(mockState.calls));
  return runSearch('', 'miss');
}).then((out5) => {
  ck(mockState.calls.length === 0 && out5.length === 0, '空番号不发请求');
  console.log('=== 4. A-11 隐私遮罩 ===');
  ck(/const JV_PRIVACY_MASK_CSS = \[/.test(s), '隐私 CSS 常量存在');
  ck(/html\.jv-privacy-mask/.test(s) && /filter:blur\(12px\)/.test(s), 'CSS 含 html.jv-privacy-mask 模糊规则');
  ck(/function jvPrivacyMaskApply\(on\)/.test(s), 'jvPrivacyMaskApply 存在');
  ck(/async function jvPrivacyMaskBoot\(\)/.test(s), 'jvPrivacyMaskBoot 存在');
  ck(/id="enablePrivacyMask" class="mini-switch"/.test(s), '设置面板有隐私遮罩开关');
  ck(/\$\("#enablePrivacyMask"\)\.prop\("checked", jvCfgTruthy\(settingObj\.enablePrivacyMask\)\)/.test(s), '开关回填');
  ck(/\$\("#enablePrivacyMask"\)\.on\("change"/.test(s) && /jvPrivacyMaskApply\(jvCfgTruthy\(on\)\)/.test(s), 'change 即时生效');
  ck(/settingObj\.enablePrivacyMask = \$\("#enablePrivacyMask"\)\.is\(":checked"\) \? YES : NO/.test(s), 'saveForm 收口');
  ck(/try \{ jvPrivacyMaskBoot\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/.test(s), '启动时调用 jvPrivacyMaskBoot');
  ck(/jvCfgTruthy\(sv\.enablePrivacyMask\)/.test(s), '默认关：未设置不开启');
}).catch((e) => { ck(false, '异步断言异常', String(e && e.stack || e)); }).then(report);
