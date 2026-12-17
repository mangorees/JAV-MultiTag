// t59 插件开关按中文拼音排序：node 沙箱抽真函数自测（0 浏览器）。只读 test/src 源码，不改产品文件。
// 用法：node JAV-MultiTag-V2/test/artifacts/v370/_t59_pinyin_sandbox.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const s = fs.readFileSync(path.join(ROOT, 'test', 'src', 'JAV-MultiTag-V2.user.js'), 'utf8');
let pass = 0, fail = 0;
function ck(cond, name, detail) { if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); } else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); } }
function slice(from, to) { const i = s.indexOf(from); if (i < 0) return ''; const j = s.indexOf(to, i + 1); return j > i ? s.slice(i, j) : ''; }
function constDecl(name) { const i = s.indexOf('const ' + name + ' ='); if (i < 0) return ''; let d = 0, q = '', j = i + ('const ' + name + ' =').length, esc = false; for (; j < s.length; j++) { const c = s[j], n = s[j + 1]; if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = ''; continue; } if (c === '"' || c === "'" || c === '`') { q = c; continue; } if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; } if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2); if (j < 0) break; j++; continue; } if (c === '{' || c === '[' || c === '(') d++; else if (c === '}' || c === ']' || c === ')') d--; else if (c === ';' && d <= 0) break; } return j < s.length ? s.slice(i, j + 1) : ''; }
function fnSrc(name) { const i = s.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, k = s.indexOf('{', i), j = k; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } } return s.slice(i, j + 1); }

const namesDecl = constDecl('JV_ALL_PLUGIN_NAMES');
const cnDecl = constDecl('JV_PLUGIN_CN');
const pyDecl = constDecl('JV_PLUGIN_PINYIN');
ck(namesDecl.length > 100 && cnDecl.length > 100 && pyDecl.length > 100, '三个顶层 const 均可抽取', 'names=' + namesDecl.length + ' cn=' + cnDecl.length + ' py=' + pyDecl.length);

let boxHtml = '';
const $stub = function (sel) { if (sel === '#jvPluginToggles') return { length: 1, html: function (h) { boxHtml = h; } }; return { length: 0 }; };
const sandbox = new Function('$', 'jvWarn', namesDecl + '\n' + cnDecl + '\n' + pyDecl + '\n' + fnSrc('jvPluginDisabledSet') + '\n' + fnSrc('jvPluginToggleEdit') + '\n' + fnSrc('jvPluginToggleOn') + '\n' + fnSrc('jvPluginCnOf') + '\n' + fnSrc('jvPluginPinyinOf') + '\n' + fnSrc('jvPluginTogglesRender') + '\nreturn { JV_ALL_PLUGIN_NAMES: JV_ALL_PLUGIN_NAMES, JV_PLUGIN_CN: JV_PLUGIN_CN, JV_PLUGIN_PINYIN: JV_PLUGIN_PINYIN, jvPluginTogglesRender: jvPluginTogglesRender, jvPluginCnOf: jvPluginCnOf, jvPluginPinyinOf: jvPluginPinyinOf, jvPluginToggleEdit: jvPluginToggleEdit, jvPluginToggleOn: jvPluginToggleOn, jvPluginDisabledSet: jvPluginDisabledSet };')($stub, function () {});
const NAMES = sandbox.JV_ALL_PLUGIN_NAMES, CN = sandbox.JV_PLUGIN_CN, PY = sandbox.JV_PLUGIN_PINYIN;
ck(Array.isArray(NAMES) && NAMES.length === 36, 'JV_ALL_PLUGIN_NAMES 仍为 36 项数组', 'len=' + NAMES.length);

console.log('=== 1. 映射表覆盖与合法性（36 项、无缺项、无重复、无拼音冲突） ===');
const pyKeys = Object.keys(PY), cnKeys = Object.keys(CN);
ck(pyKeys.length === 36, 'JV_PLUGIN_PINYIN 键数 = 36', 'keys=' + pyKeys.length);
const missPy = NAMES.filter(function (n) { return typeof PY[n] !== 'string' || !PY[n]; });
const extraPy = pyKeys.filter(function (k) { return NAMES.indexOf(k) < 0; });
ck(missPy.length === 0 && extraPy.length === 0, '映射与 36 项一一对应（无缺项、无多余键）', 'missing=' + JSON.stringify(missPy) + ' extra=' + JSON.stringify(extraPy));
ck(pyKeys.every(function (k) { return /^[a-z0-9]+$/.test(PY[k]); }), '全部拼音值均为纯小写字母/数字串（无声调、无空格标点）');
const pyVals = NAMES.map(function (n) { return PY[n]; });
ck(new Set(pyVals).size === 36, '36 个拼音排序键互不相同（无并列，顺序唯一确定）', 'unique=' + new Set(pyVals).size);
ck(cnKeys.length === 36 && NAMES.every(function (n) { return typeof CN[n] === 'string' && CN[n].length > 0; }), 'JV_PLUGIN_CN 36 项中文名齐备（一字未动）');
// 结构旁证（不是语言学正确性证明；拼音表是人工核对的显式映射）：可见名以拉丁/数字开头的，拼音串也以同一小写拉丁/数字串开头；
// 其余部分长度在「汉字数」到「汉字数×6」之间（每个汉字拼音 1–6 个字母，如 a/ai/shuang）。
const hanCount = function (t) { return (t.match(/[\u4e00-\u9fff]/g) || []).length; };
const leadLatin = function (t) { const m = t.match(/^[A-Za-z0-9]+/); return m ? m[0].toLowerCase() : ''; };
const structBad = NAMES.filter(function (n) { const cn = CN[n], py = PY[n], lead = leadLatin(cn), han = hanCount(cn); if (lead && py.indexOf(lead) !== 0) return true; const rest = py.slice(lead.length); return !(rest.length >= han && rest.length <= han * 6); });
ck(structBad.length === 0, '结构旁证：拉丁/数字前缀原样保留小写、其后纯拼音长度 ∈ [汉字数, 汉字数×6]（36/36）', structBad.length ? JSON.stringify(structBad.map(function (n) { return n + ':' + CN[n] + ':' + PY[n]; })) : 'all 36 ok');
// 人工逐项核对过的抽样锚点（防止映射串行/错位）
const SPOT = { ActressInfoPlugin: 'yanyuanxinxi', TranslatePlugin: 'biaotifanyi', MagnetHubPlugin: 'cilianjiejuhe', HighlightMagnetPlugin: 'cililianjiegaoliang', FavoriteActressesPlugin: 'shoucangyanyuan', BlacklistPlugin: 'heimingdan', TaskPlugin: 'renwuduilie115lixianxiazai', Fc2Plugin: 'fc2fanhaoshibie', SubTitleCatPlugin: 'subtitlecatzimu', NavBarPlugin: 'dingbudaohanglan', ScreenShotPlugin: 'changsuoluetu', WantAndWatchedVideosPlugin: 'xiangkanyikanqingdandaoru' };
const spotBad = Object.keys(SPOT).filter(function (k) { return PY[k] !== SPOT[k]; });
ck(spotBad.length === 0, '抽样锚点 12 项拼音逐字核对一致', spotBad.length ? JSON.stringify(spotBad.map(function (k) { return k + ':' + PY[k] + '≠' + SPOT[k]; })) : '12/12');

console.log('=== 2. 渲染：返回 36 / checkbox 36 / data-plugin 36 且 UNIQUE 36 ===');
boxHtml = '';
const RENDER_RETURN = sandbox.jvPluginTogglesRender('TranslatePlugin, UnknownX');
ck(RENDER_RETURN === 36, 'RENDER_RETURN = 36', 'return=' + RENDER_RETURN);
const CHECKBOX_COUNT = (boxHtml.match(/type="checkbox"/g) || []).length;
const dataPlugins = [...boxHtml.matchAll(/data-plugin="([^"]+)"/g)].map(function (m) { return m[1]; });
const DATA_PLUGIN_COUNT = dataPlugins.length, UNIQUE = new Set(dataPlugins).size;
ck(CHECKBOX_COUNT === 36, 'CHECKBOX_COUNT = 36', 'checkbox=' + CHECKBOX_COUNT);
ck(DATA_PLUGIN_COUNT === 36 && UNIQUE === 36, 'DATA_PLUGIN_COUNT = 36 且 UNIQUE = 36', 'count=' + DATA_PLUGIN_COUNT + ' unique=' + UNIQUE);
const setA = Array.from(new Set(dataPlugins)).sort(), setB = NAMES.slice().sort();
ck(setA.length === setB.length && setA.every(function (x, i) { return x === setB[i]; }), 'data-plugin 集合与 JV_ALL_PLUGIN_NAMES 双向相等', 'onlyRender=' + JSON.stringify(setA.filter(function (x) { return setB.indexOf(x) < 0; })) + ' onlyNames=' + JSON.stringify(setB.filter(function (x) { return setA.indexOf(x) < 0; })));

console.log('=== 3. 红线：注册名 / title / 中文可见名 / 勾选态 / 未知项 ===');
const labels = [...boxHtml.matchAll(/<label class="jv-plugin-toggle-label" title="([^"]+)"><input type="checkbox" class="jv-plugin-toggle" data-plugin="([^"]+)"( checked)?><span class="jv-plugin-cn">([^<]+)<\/span><\/label>/g)].map(function (m) { return { title: m[1], plugin: m[2], checked: !!m[3], cn: m[4] }; });
ck(labels.length === 36, '36 个 label 结构完整（title + data-plugin + 勾选态 + 中文 span）', 'labels=' + labels.length);
ck(labels.every(function (l) { return l.title === l.plugin; }), 'title 仍为英文注册名且与 data-plugin 一致');
ck(labels.every(function (l) { return l.cn === CN[l.plugin]; }), '可见文本仍是 JV_PLUGIN_CN 的中文名');
ck(labels.filter(function (l) { return l.plugin === 'TranslatePlugin'; }).length === 1 && labels.filter(function (l) { return l.plugin === 'TranslatePlugin'; })[0].checked === false, 'disabledPlugins 里的 TranslatePlugin 未勾选');
ck(labels.filter(function (l) { return l.checked; }).length === 35, '其余 35 项勾选', 'checked=' + labels.filter(function (l) { return l.checked; }).length);
const rawAfter = sandbox.jvPluginToggleEdit('TranslatePlugin, UnknownX', 'ScreenShotPlugin', true);
ck(rawAfter === 'TranslatePlugin, UnknownX, ScreenShotPlugin', 'jvPluginToggleEdit 未动：只追加刚点项、保留未知项 UnknownX', rawAfter);
const rawAfter2 = sandbox.jvPluginToggleEdit(rawAfter, 'TranslatePlugin', false);
ck(rawAfter2 === 'UnknownX, ScreenShotPlugin', '取消 TranslatePlugin 只移除该名，未知项 UnknownX 仍在', rawAfter2);
ck(sandbox.jvPluginToggleOn('TranslatePlugin', 'TranslatePlugin') === false && sandbox.jvPluginToggleOn('', 'TranslatePlugin') === true, 'jvPluginToggleOn 未动');
// 禁用态全空时 36 项全勾选
boxHtml = ''; sandbox.jvPluginTogglesRender('');
ck((boxHtml.match(/ checked>/g) || []).length === 36, '未配置 disabledPlugins 时 36 项全勾选');

console.log('=== 4. 渲染顺序按中文拼音有序（分组 + 组内） ===');
boxHtml = ''; sandbox.jvPluginTogglesRender('');
const groups = [...boxHtml.matchAll(/<div class="jv-plugin-toggle-group-title">([^<]+)<\/div>((?:<label[\s\S]*?<\/label>)*)/g)].map(function (m) { return { title: m[1], plugins: [...m[2].matchAll(/data-plugin="([^"]+)"/g)].map(function (x) { return x[1]; }) }; });
console.log('  分组标题序列：' + groups.map(function (g) { return g.title + '(' + g.plugins.length + ')'; }).join(' '));
const flat = [];
groups.forEach(function (g) { g.plugins.forEach(function (n) { flat.push({ group: g.title, plugin: n, cn: CN[n], py: PY[n] }); }); });
const expectedFlat = NAMES.slice().sort(function (a, b) { return PY[a] < PY[b] ? -1 : (PY[a] > PY[b] ? 1 : (a < b ? -1 : 1)); });
ck(flat.length === 36 && flat.every(function (x, i) { return x.plugin === expectedFlat[i]; }), '渲染顺序 == 按拼音升序的确定性顺序（与 JV_ALL_PLUGIN_NAMES 原英文序不同）');
ck(flat.map(function (x) { return x.plugin; }).join(',') !== NAMES.join(','), '渲染顺序已不再等于英文注册名字母序（确实重排）');
let sortedOk = true; for (let i = 1; i < flat.length; i++) { if (!(flat[i - 1].py <= flat[i].py)) sortedOk = false; }
ck(sortedOk, '整串拼音单调不降（组间按桶序、组内按拼音升序）');
const bucketOrder = ['0–9', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'W', 'X', 'Y', 'Z'];
const gTitles = groups.map(function (g) { return g.title; });
ck(gTitles.every(function (t, i) { return bucketOrder.indexOf(t) > (i ? bucketOrder.indexOf(gTitles[i - 1]) : -1); }), '分组标题按字母段升序且无空段（空桶不渲染）');
ck(groups.every(function (g) { return g.plugins.every(function (n) { const c = PY[n].charAt(0); return g.title === (/[0-9]/.test(c) ? '0–9' : c.toUpperCase()); }); }), '每项所在组标题 == 其拼音首字符对应字母段');
ck(flat.every(function (x) { return !x.py || x.group === x.py.charAt(0).toUpperCase() || (x.group === '0–9' && /[0-9]/.test(x.py.charAt(0))); }), '无「其他」桶项（映射覆盖 36/36）');
console.log('  前 10 项（渲染顺序）：');
flat.slice(0, 10).forEach(function (x, i) { console.log('   ' + String(i + 1).padStart(2, ' ') + '. [' + x.group + '] ' + x.cn + '  ←  ' + x.plugin + '  | 拼音=' + x.py + ' 首字母=' + (/[0-9]/.test(x.py.charAt(0)) ? x.py.charAt(0) + '(数字)' : x.py.charAt(0).toUpperCase())); });
console.log('  末 3 项：' + flat.slice(-3).map(function (x) { return '[' + x.group + '] ' + x.cn + '(' + x.py + ')'; }).join('  '));
// 用户报修点：英文序 vs 拼音序 对照（前 5 个英文桶项在拼音序中的位置）
console.log('  对照：英文注册名原序前 5 = ' + NAMES.slice(0, 5).map(function (n) { return CN[n]; }).join('、'));
console.log('  对照：拼音序前 5 = ' + flat.slice(0, 5).map(function (x) { return x.cn; }).join('、'));
// 设计口径：可见名以数字开头的（115 …）归最前 0–9 桶（按数字串排：115lixian… < 115shipin…）；其余按拼音首字母 A–Z。
ck(flat[0].plugin === 'WangPan115TaskPlugin' && flat[0].group === '0–9' && flat[1].plugin === 'WangPan115MatchPlugin' && flat[2].plugin === 'TranslatePlugin', '首三项 = [0–9]115 离线下载任务、[0–9]115 视频匹配、[B]标题翻译（拼音序）', flat.slice(0, 3).map(function (x) { return '[' + x.group + ']' + x.cn; }).join(' / '));
const sc = flat.filter(function (x) { return x.group === 'S'; }).map(function (x) { return x.cn; });
ck(sc.indexOf('收藏演员') >= 0, '收藏演员（shoucangyanyuan）落在 S 段', 'S 段=' + sc.join('、'));

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exitCode = fail ? 1 : 0;
