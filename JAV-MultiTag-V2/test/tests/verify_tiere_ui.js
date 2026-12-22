/* E批次针对性验证：#10 补 noResHotKey/waitDownHotKey 控件、#9 动态键位对照表、#12 默认热键值核对。
   静态源码断言（UI 方法无法脱离 DOM 单测，故验证结构存在性 + 动态读取特性）。 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? ' :: ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}
function countOf(str, sub) { return str.split(sub).length - 1; }

console.log('=== E批次 #10 两控件 ===');
ok('E-10a noResHotKey 控件存在', /id="noResHotKey"/.test(t));
ok('E-10b waitDownHotKey 控件存在', /id="waitDownHotKey"/.test(t));
ok('E-10c 两控件标签齐全', /暂无资源[^<]*/.test(t) && /待下载[^<]*/.test(t));
// 两个新控件为纯 input[id]，会被 loadForm 通用回填/保存/去重全线自动接住（无需额外 wiring）
ok('E-10d 新控件无 data-default-hotkey（保持与 hasDown/hasWatch 一致）',
   !/id="noResHotKey"[^>]*data-default-hotkey/.test(t) && !/id="waitDownHotKey"[^>]*data-default-hotkey/.test(t));

console.log('=== E批次 #9 动态键位对照表 ===');
ok('E-9a 对照表容器存在（class 非 id，避免被通用回填误收）',
   /class="jv-hotkey-map-box"/.test(t) && !/id="jv-hotkey-map-box"/.test(t));
ok('E-9b renderHotkeyMap 方法定义存在', /renderHotkeyMap\(\)\s*\{/.test(t));
// 抽取方法体（renderHotkeyMap 紧邻 handleHotkeyInput）
const s = t.indexOf('renderHotkeyMap() {');
const e = t.indexOf('handleHotkeyInput(event, $input) {');
const body = (s >= 0 && e > s) ? t.slice(s, e) : '';
ok('E-9c 方法体从 DOM 动态读单键键位', /input\[id\$="HotKey"\]/.test(body) && /\.val\(\)/.test(body));
ok('E-9d 方法体从 DOM 动态读连击键位（class 选择器纳入）', /input\.jv-combo-input/.test(body));
ok('E-9e 方法体从 DOM 动态读功能标签', /setting-label/.test(body) && /\.text\(\)/.test(body));
// 防返工：方法体不得写死任何具体键位→功能映射（如把 ee/ss 硬编码进表）
ok('E-9f 无写死的键位→功能映射（动态性保证）',
   !/["']ee["']\s*[:=]/.test(body) && !/comboOpenSiteHotKey\s*[:=]\s*["']ee/.test(body) && !/data-default-combo="ee"/.test(body));
const calls = countOf(t, 'this.renderHotkeyMap()');
ok('E-9g loadForm 与 saveForm 均调用刷新（≥2 处）', calls >= 2, 'calls=' + calls);
ok('E-9h 保存后即时刷新（saveSetting 后紧跟调用）',
   /saveSetting\(settingObj\);\s*\n\s*this\.renderHotkeyMap\(\)/.test(t));

console.log('=== E批次 #12 默认热键值核对 ===');
ok('E-12a filterHotKey 默认 a', /id="filterHotKey"[^>]*data-default-hotkey="a"/.test(t));
ok('E-12b favoriteHotKey 默认 s', /id="favoriteHotKey"[^>]*data-default-hotkey="s"/.test(t));
ok('E-12c speedVideoHotKey 默认 z', /id="speedVideoHotKey"[^>]*data-default-hotkey="z"/.test(t));
// hasDown/hasWatch/noRes/waitDown 源码无默认值 —— 文档曾写"已观看 k"属陈旧，本批已修文档
[ 'hasDownHotKey', 'hasWatchHotKey', 'noResHotKey', 'waitDownHotKey' ].forEach(id => {
  /* S-01 后 noResHotKey / waitDownHotKey 追加了 data-tip，标签不再紧跟 > 闭合；语义仍是「无 data-default-hotkey」。 */
  const re = new RegExp('id="' + id + '" placeholder="录入快捷键"(?:\\s[^>]*)?>');
  ok('E-12d ' + id + ' 无默认值（可带 data-tip，但无 data-default-hotkey）', re.test(t) && !new RegExp('id="' + id + '"[^>]*data-default-hotkey').test(t));
});

console.log('=== RESULT === pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
