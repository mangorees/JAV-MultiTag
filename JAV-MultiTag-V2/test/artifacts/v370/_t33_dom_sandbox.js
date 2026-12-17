// t33 运行时包组逻辑最小 DOM 沙箱复现（0 浏览器；jsdom + 仓库自带 _vendor/jquery.min.js）
// 用法：NODE_PATH=<含 jsdom 的 node_modules> node _t33_dom_sandbox.js
// 只读取 test/src 的模板与函数源码，不改任何文件；验证三件事：幂等性 / 搜索与切页签后重开状态 / 两组移动后 id 与事件仍在原元素。
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');            // JAV-MultiTag-V2
const SRC = path.join(ROOT, 'test', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
function ck(cond, name, detail) { if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); } else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); } }
function fnSrc(name) { const i = s.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, k = s.indexOf('{', i), j = k; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } } return s.slice(i, j + 1); }

// 1) 取 settingHtml 模板字面量（与 verify_panel_template.js 同一截法），用同名 stub 求值
const start = s.indexOf('let settingHtml = `');
let end = -1;
for (let i = start + 20; i < s.length - 1; i++) { if (s[i] === '`' && /^\s*;/.test(s.slice(i + 1, i + 40))) { end = i; break; } }
const literal = s.slice(start + 'let settingHtml = '.length, end + 1);
const stubs = { defaultActivePanel: 'backup-panel', isJavDb: true, isNewSite: false, isJavBus: false, coverButtonPlugin: { screenSvg: '', videoSvg: '', handleSvg: '', siteSvg: '', copySvg: '' }, videoQualityHtml: '', buttonsHTML: '', jvScriptVersion: function () { return '3.7.0-test.14'; } };
const html = new Function(...Object.keys(stubs), 'return ' + literal + ';')(...Object.values(stubs));
ck(typeof html === 'string' && html.length > 10000, 'settingHtml 模板可求值', 'len=' + html.length);

// 2) jsdom 载入模板 + 仓库自带 jQuery
const jq = fs.readFileSync(path.join(ROOT, 'test', 'tests', '_vendor', 'jquery.min.js'), 'utf8');
const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.eval(jq);
w.document.getElementById('host').innerHTML = html;
const $ = w.jQuery;
ck(typeof $ === 'function' && $('#backup-panel').length === 1, 'jsdom + jQuery 就绪，backup-panel 已挂载', 'jQuery=' + ($.fn && $.fn.jquery));

// 3) 把待测函数注入 jsdom window 作用域（只注入函数本身，不改源码）
w.eval(fnSrc('jvSettingsEnhance') + '\n' + fnSrc('jvSettingsSearchReset') + '\n' + fnSrc('jvSettingsSearchApply') + '\nwindow.__enh = jvSettingsEnhance; window.__reset = jvSettingsSearchReset; window.__apply = jvSettingsSearchApply;');
const $host = $('#host');
// 增强前基线：模板实际含多少 setting-item（当前 test/src 含批9/批10 新增项，282 号写的 124 是旧数）
const itemsBefore = $host.find('.setting-item').length;
const idsBefore = $host.find('.setting-item [id]').map(function () { return this.id; }).get().sort().join(',');

console.log('=== 1. 首次包组 ===');
const g1 = w.__enh($host);
const nSec = $host.find('section.jv-group').length, nDet = $host.find('details.jv-group').length, nTitle = $host.find('.jv-group-title').length;
ck(g1 > 0 && nSec + nDet === g1, '包组数 = 返回组数', 'groups=' + g1 + ' section=' + nSec + ' details=' + nDet);
// 29 = 15 个 section 头 + 11 个 details summary + cache-panel 自己的 1 个（未增强）+ 嵌在 setting-item 行内的 2 个（原样保留，非顶层子节点）
// 说明：源文本里 `class="jv-group-title"` 共 29 处。其中 hotkey-panel 的「站点动作」「连击键」两个标题在模板里本来就嵌在
// 「番号六态标注」下方的边框 div 内（非 content-panel 的顶层子节点，原布局如此），所以它们不被单独包组、原样留在该组卡片里；
// 顶层实际成组 26 = 15 section + 11 details，另有 cache-panel 1 个未增强。29 = 26 + cache 1 + 嵌套原样 2。
const nestedKept = $host.find('.content-panel .jv-group-title').filter(function () { return !$(this).parent().is('section.jv-group') && !$(this).parent().is('details.jv-group') && !$(this).closest('#cache-panel').length; });
const nestedTexts = nestedKept.map(function () { return $(this).text(); }).get().join(' | ');
const cacheTitles = $host.find('#cache-panel .jv-group-title').length;
ck(nTitle === 29 && nSec + nDet === g1 && nestedKept.length + cacheTitles + nSec + nDet === nTitle, '29 个 .jv-group-title 全部保留（26 成组 + cache 1 + 嵌套原样 2）', 'titles=' + nTitle + ' section=' + nSec + ' details=' + nDet + ' nested=' + nestedKept.length + ' cache=' + cacheTitles);
// 说明：jQuery .closest 只沿祖先找，不检查自身；这两个标题自身是 jv-group-title、父级是边框 div、再往上是「番号六态标注」section.jv-group。
const nestedParents = nestedKept.map(function () { return $(this).parents('section.jv-group').length; }).get();
ck(nestedKept.length === 2 && /站点动作/.test(nestedTexts) && /连击键/.test(nestedTexts) && nestedParents.length === 2 && nestedParents[0] === 1 && nestedParents[1] === 1, '嵌套的「站点动作」「连击键」标题原样留在所属 section.jv-group 卡片内（不丢失、不被拆散）', nestedTexts.slice(0, 40));
const detTitles = $host.find('details.jv-group > summary.jv-group-title').map(function () { return $(this).text().replace(/\s*[（(].*$/, '').trim(); }).get();
console.log('  details 折叠组(' + detTitles.length + ')：' + detTitles.join(' / '));
const secTitles = $host.find('section.jv-group > .jv-group-title').map(function () { return $(this).text().replace(/\s*[（(].*$/, '').trim(); }).get();
console.log('  section 常显组(' + secTitles.length + ')：' + secTitles.join(' / '));
ck($host.find('.content-panel.jv-panel-grid').length === 6, '6 个非 cache 面板加上 jv-panel-grid（cache-panel 不动）', 'grid=' + $host.find('.content-panel.jv-panel-grid').length);
ck($host.find('.content-panel#cache-panel.jv-panel-grid').length === 0, 'cache-panel 未被增强');
ck($host.find('.jv-group').filter(function () { return $(this).find('.jv-group').length > 0; }).length === 0, '首次包组后无嵌套 jv-group');
ck($host.find('.jv-quick-bar').length === 6, '6 个面板各有 1 条快捷跳转条', 'bars=' + $host.find('.jv-quick-bar').length);
const itemIds1 = $host.find('.setting-item [id]').map(function () { return this.id; }).get().sort().join(',');
ck($host.find('.setting-item').length === itemsBefore && itemsBefore > 100, '.setting-item 一个不少（增强前后相等）', 'before=' + itemsBefore + ' after=' + $host.find('.setting-item').length);
ck($host.find('.setting-item [id]').map(function () { return this.id; }).get().sort().join(',') === idsBefore, '全部控件 id 一个不少不重', 'ids=' + $host.find('.setting-item [id]').length);
ck($host.find('details.jv-group[open]').length === 0, '全部 details 默认收起');

console.log('=== 2. 幂等性：同一面板连续再调用两次 ===');
const g2 = w.__enh($host), g3 = w.__enh($host);
ck(g2 === 0 && g3 === 0, '二次/三次调用返回 0（已增强跳过）', 'g2=' + g2 + ' g3=' + g3);
ck($host.find('.jv-group').length === g1, 'jv-group 总数不变', 'after=' + $host.find('.jv-group').length + ' / first=' + g1);
ck($host.find('.jv-group .jv-group').length === 0, '无嵌套两层 section/details.jv-group');
ck($host.find('.jv-quick-bar').length === 6, '快捷条不重复插入（仍 6 条）', 'bars=' + $host.find('.jv-quick-bar').length);
ck($host.find('.content-panel.jv-panel-grid').length === 6, 'jv-panel-grid 不重复/不丢');
const itemIds2 = $host.find('.setting-item [id]').map(function () { return this.id; }).get().sort().join(',');
ck(itemIds1 === itemIds2, '二次调用后控件 id 集合不变');

console.log('=== 3. 两组 DOM 移动：id 与绑定事件仍在原元素上 ===');
const embyGroup = $host.find('#base-panel section.jv-group').filter(function () { return /EMBY/.test($(this).children('.jv-group-title').text()); }).first();
const hlGroup = $host.find('#base-panel section.jv-group').filter(function () { return /已鉴定标签/.test($(this).children('.jv-group-title').text()); }).first();
ck(embyGroup.length === 1 && embyGroup.find('#jvLinkEmbyColor').length === 1, '#jvLinkEmbyColor 已在 base 页 EMBY 查重组内', 'group=' + embyGroup.children('.jv-group-title').text().slice(0, 20));
ck(embyGroup.find('#jvLinkEmbyColor').is('input[type="color"]'), '#jvLinkEmbyColor 仍是原 input[type=color] 元素');
ck($host.find('#domain-panel #jvLinkEmbyColor').length === 0, 'domain-panel 不再保留重复的 #jvLinkEmbyColor');
ck(hlGroup.length === 1 && hlGroup.find('#highlightedTagLabel').length === 1 && hlGroup.find('#highlightedTagNumber').length === 1 && hlGroup.find('#highlightedTagColor').length === 1, '高亮标签三项（label/number/color）整项并入「已鉴定标签与鉴定操作」组');
ck($host.find('#highlightedTagLabel').length === 1 && $host.find('#highlightedTagNumber').length === 1 && $host.find('#highlightedTagColor').length === 1, '三 id 全页各恰 1 个（不丢不重）');
// 绑定事件：在移动前后绑定的处理函数必须仍在原元素上，且 click/change 能触发
let embyClicks = 0, hlChanges = 0;
$('#jvLinkEmbyColor').on('click', function () { embyClicks++; });
$('#highlightedTagColor').on('change', function () { hlChanges++; });
const g4 = w.__enh($host);
$('#jvLinkEmbyColor')[0].dispatchEvent(new w.Event('click', { bubbles: true }));
$('#highlightedTagColor')[0].dispatchEvent(new w.Event('change', { bubbles: true }));
ck(g4 === 0 && embyClicks === 1 && hlChanges === 1, '再次调用后事件仍在原元素并触发', 'embyClicks=' + embyClicks + ' hlChanges=' + hlChanges);
// 原 form/保存链路依赖的 id 仍可被 $("#id") 取到
ck($('#jvLinkEmbyColor').length === 1 && $('#highlightedTagLabel').length === 1 && $('#highlightedTagColor').length === 1, '$("#id") 取到移动后的原元素（回填/保存链路不依赖父容器）');

console.log('=== 4. 搜索命中 / 清空 / 切页签后的状态 ===');
const $search = $('<input id="tSearch">');
// 真实搜索入口 bindClick 里 q 已先 .toLowerCase() 再传入；这里按同一口径传小写
const totalHit = w.__apply('emby');
ck(totalHit > 0, '搜索 "EMBY" 有命中', 'total=' + totalHit);
const embyShown = embyGroup.css('display') !== 'none';
ck(embyShown, '命中项所在的折叠/卡片组保持可见');
const visibleItems = $host.find('.content-panel .setting-item').filter(function () { return $(this).css('display') !== 'none' && $(this).closest('.jv-group').css('display') !== 'none'; });
ck(visibleItems.length > 0 && visibleItems.toArray().every(function (el) { return $(el).text().toLowerCase().indexOf('emby') >= 0; }), '可见的 setting-item 全部含关键词', 'visible=' + visibleItems.length);
ck($host.find('.jv-quick-bar').filter(function () { return $(this).css('display') !== 'none'; }).length === 0, '搜索时快捷条隐藏');
ck($host.find('.jv-group').filter(function () { return $(this).css('display') !== 'none' && $(this).find('.setting-item').filter(function () { return $(this).css('display') !== 'none'; }).length > 0; }).toArray().every(function (g) { return $(g).is('section') ? true : $(g).prop('open') === true; }), '有命中项的 details 组自动展开（open=true）');
// 清空搜索：恢复分组显示、折叠组回到默认收起、快捷条恢复
w.__reset();
ck($host.find('.setting-item').filter(function () { return $(this).css('display') === 'none'; }).length === 0, '清空后所有 setting-item 恢复显示');
ck($host.find('.jv-group').filter(function () { return $(this).css('display') === 'none'; }).length === 0, '清空后所有组卡片恢复显示');
ck($host.find('details.jv-group[open]').length === 0, '清空后 details 回到默认收起（无残留展开）');
ck($host.find('.jv-quick-bar').filter(function () { return $(this).css('display') === 'none'; }).length === 0, '清空后快捷条恢复显示');
ck($host.find('.jv-group').length === g1 && $host.find('.jv-group .jv-group').length === 0, '搜索/清空不改组结构（仍 ' + g1 + ' 组，无嵌套）');
// 再搜一个不存在的词：全部隐藏且无残留 open
const none = w.__apply('zzz_no_such_keyword_zzz');
ck(none === 0 && $host.find('.content-panel').filter(function () { return $(this).css('display') !== 'none'; }).length === 0, '无命中时 total=0 且所有面板隐藏', 'total=' + none);
w.__reset();
ck($host.find('.jv-group').filter(function () { return $(this).css('display') === 'none'; }).length === 0 && $host.find('.setting-item').filter(function () { return $(this).css('display') === 'none'; }).length === 0, '再次清空后全部恢复');

console.log('=== 5. 模拟「关闭重开面板」：重新插入同一模板并再增强 ===');
$('#host').html(html);
const g5 = w.__enh($host);
ck(g5 === g1, '重开后面板再次正确包组（组数同首开）', 'g5=' + g5 + ' g1=' + g1);
ck($host.find('.jv-group .jv-group').length === 0 && $host.find('details.jv-group[open]').length === 0 && $host.find('.jv-quick-bar').length === 6, '重开后无嵌套、details 全收起、快捷条 6 条');
const embyAfter = $host.find('#base-panel section.jv-group').filter(function () { return /EMBY/.test($(this).children('.jv-group-title').text()); }).first();
ck(embyAfter.find('#jvLinkEmbyColor').length === 1 && $host.find('#highlightedTagLabel').length === 1, '重开后两组移动仍生效且唯一');
// 重复增强同一重开实例（模拟 success 回调被调两次）
const g6 = w.__enh($host);
ck(g6 === 0 && $host.find('.jv-group').length === g1 && $host.find('.jv-group .jv-group').length === 0, '重开实例再调一次仍幂等');

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exitCode = fail ? 1 : 0;
