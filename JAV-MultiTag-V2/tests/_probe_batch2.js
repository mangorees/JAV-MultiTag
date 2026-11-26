/* 批次 2 探针（非静态门，_ 前缀不被 verify_ 收集）：
   覆盖 058 #5「全键可自定义 / 键位不敲死」与 #4「设置项↔功能分类清晰度 + 悬停预览补齐」的
   可执行语义。静态门只查字面存在性，这里跑真实逻辑。
   运行：node tests/_probe_batch2.js */
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const t = fs.readFileSync(SRC, 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail !== undefined ? ' :: ' + JSON.stringify(detail) : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail !== undefined ? ' :: ' + JSON.stringify(detail) : '')); }
}
function slice(fromMark, toMark) {
  const i = t.indexOf(fromMark), j = t.indexOf(toMark, i + fromMark.length);
  if (i < 0 || j < 0 || j <= i) throw new Error('切片失败: ' + fromMark + ' / ' + toMark);
  return t.slice(i, j);
}

/* ---------- 1) 单键引擎：抽出 _HotkeyManager 的两个静态方法并真实执行 ---------- */
console.log('=== 1) 单键引擎 isHotkeyFormat / judgeHotkey ===');
const mgrSrc = slice('const _HotkeyManager = class _HotkeyManager {', 'let HotkeyManager = _HotkeyManager;');
// 连同类体后的 __publicField(...) 静态字段一起抽出，并自备 __publicField（源码里是 helper）
const Mgr2 = new Function('navigator',
  'function __publicField(obj, key, val) { obj[key] = val; return obj; }\n' +
  mgrSrc + '\nreturn _HotkeyManager;');
const nav = { platform: 'Win32' };
const HM = Mgr2(nav);
ok('类可实例化静态调用', typeof HM.registerHotkey === 'function' && typeof HM.isHotkeyFormat === 'function');

// isHotkeyFormat：修饰键集合已补 meta/cmd
ok('F-a 单字符合法', HM.isHotkeyFormat('a') === true);
ok('F-b Ctrl+单字符合法', HM.isHotkeyFormat('Ctrl+A') === true);
ok('F-c Ctrl+Shift+单字符合法', HM.isHotkeyFormat('Ctrl+Shift+A') === true);
ok('F-d Alt+单字符合法', HM.isHotkeyFormat('Alt+1') === true);
ok('F-e Cmd+单字符合法（批 2 新增）', HM.isHotkeyFormat('Cmd+A') === true, HM.isHotkeyFormat('Cmd+A'));
ok('F-f Meta+单字符合法（批 2 新增）', HM.isHotkeyFormat('Meta+A') === true);
ok('F-g 多字符非修饰键非法', HM.isHotkeyFormat('ab') === false);
// 引擎层按「长度 1」放行任意单字符（含中文）；中文由设置表单的 input 校验拦掉
ok('F-h 单字符中文引擎层放行（表单层拦截）', HM.isHotkeyFormat('啊') === true);
ok('F-h2 设置表单仍拦中文与输入法半成品',
  /\/\[\\u4e00-\\u9fa5\]\/\.test\(value\)/.test(t) && /\^Shift\[a-zA-Z0-9\]\+\$/.test(t));
ok('F-i 空串非法', HM.isHotkeyFormat('') === false);
ok('F-j 未知修饰键非法', HM.isHotkeyFormat('Hyper+A') === false);

// judgeHotkey：Win 下 ctrl 与 meta 独立匹配
const ev = (o) => Object.assign({ ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, key: '' }, o);
ok('J-a Ctrl+A 命中', HM.judgeHotkey('Ctrl+A', ev({ ctrlKey: true, key: 'a' })) === true);
ok('J-b 无修饰按 A 不命中 Ctrl+A', HM.judgeHotkey('Ctrl+A', ev({ key: 'a' })) === false);
ok('J-c 单键 a 命中', HM.judgeHotkey('a', ev({ key: 'a' })) === true);
ok('J-d 单键 a 遇 Ctrl 不命中', HM.judgeHotkey('a', ev({ ctrlKey: true, key: 'a' })) === false);
ok('J-e Cmd+A 在 Win 上匹配 metaKey', HM.judgeHotkey('Cmd+A', ev({ metaKey: true, key: 'a' })) === true);
ok('J-f Cmd+A 不匹配 ctrlKey', HM.judgeHotkey('Cmd+A', ev({ ctrlKey: true, key: 'a' })) === false);
ok('J-g Ctrl+Shift+A 命中', HM.judgeHotkey('Ctrl+Shift+A', ev({ ctrlKey: true, shiftKey: true, key: 'a' })) === true);
ok('J-h Ctrl+Shift+A 缺 Shift 不命中', HM.judgeHotkey('Ctrl+Shift+A', ev({ ctrlKey: true, key: 'a' })) === false);
ok('J-i Alt+1 命中', HM.judgeHotkey('Alt+1', ev({ altKey: true, key: '1' })) === true);
// Mac 侧：ctrl 与 cmd 都映射到 Command（沿用旧行为）
const navMac = { platform: 'MacIntel' };
const HMMac = Mgr2(navMac);
ok('J-j Mac 下 Ctrl+A 由 metaKey 触发（旧行为保持）', HMMac.judgeHotkey('Ctrl+A', ev({ metaKey: true, key: 'a' })) === true, HMMac.isMac);
ok('J-k Mac 下 Cmd+A 亦由 metaKey 触发', HMMac.judgeHotkey('Cmd+A', ev({ metaKey: true, key: 'a' })) === true);
ok('J-l Mac 下 Cmd+A 不被 ctrlKey 触发', HMMac.judgeHotkey('Cmd+A', ev({ ctrlKey: true, key: 'a' })) === false);

// registerHotkey：非法值不再 throw（旧行为 throw → 启动中断）
let threw = false, ret;
try { ret = HM.registerHotkey('ab', function () {}); } catch (e) { threw = true; }
ok('R-a 非法键位不再抛异常', threw === false);
ok('R-b 非法键位返回 null', ret === null, ret);
let threw2 = false, ret2;
try { ret2 = HM.registerHotkey(['Ctrl+A', 'ab', 'b'], function () {}); } catch (e) { threw2 = true; }
ok('R-c 数组中个别非法项不中断', threw2 === false);
ok('R-d 数组仅登记合法项（2 个）', Array.isArray(ret2) && ret2.length === 2, ret2 && ret2.length);

/* ---------- 2) 单键默认值：仅「从未保存」才回落 ---------- */
console.log('=== 2) jvApplyHotkeyDefaults 键位不敲死 ===');
const defSrc = slice('const JV_SINGLE_HOTKEY_DEFAULTS', 'let detailPageCss$1');
const applyDefaults = new Function(defSrc + '\nreturn jvApplyHotkeyDefaults;')();
ok('D-a 空对象回落出厂 a/s/z', (function () {
  const r = applyDefaults({});
  return r.filterHotKey === 'a' && r.favoriteHotKey === 's' && r.speedVideoHotKey === 'z';
})());
ok('D-b 用户值优先保留', (function () {
  const r = applyDefaults({ filterHotKey: 'q', favoriteHotKey: 'w', speedVideoHotKey: 'e' });
  return r.filterHotKey === 'q' && r.favoriteHotKey === 'w' && r.speedVideoHotKey === 'e';
})());
ok('D-c 显式空串视为关闭，不被默认顶回（批 2 关键）', (function () {
  const r = applyDefaults({ filterHotKey: '', favoriteHotKey: '', speedVideoHotKey: '' });
  return r.filterHotKey === '' && r.favoriteHotKey === '' && r.speedVideoHotKey === '';
})());
// 该函数就地改传入对象（返回同一引用）；安全性依赖调用方传的是 getSetting() 的副本，不是缓存本体。
ok('D-d 全部调用点都传 getSetting() 副本（就地改也安全）',
  (t.match(/jvApplyHotkeyDefaults\(await storageManager\.getSetting\(\)\)/g) || []).length >= 4,
  (t.match(/jvApplyHotkeyDefaults\(await storageManager\.getSetting\(\)\)/g) || []).length);
// 除函数定义自身外，4 个调用点全部传 getSetting() 副本；没有调用点直接传缓存本体。
const callSites = (t.match(/jvApplyHotkeyDefaults\((?!settingObj\) \{)/g) || []).length;
ok('D-e 非定义处调用点共 4 处且都传副本', callSites === 4, callSites);

/* ---------- 3) 设置面板 #4：分类清晰度 ---------- */
console.log('=== 3) 设置面板分类清晰度 ===');
const PANELS = ['backup-panel', 'base-panel', 'filter-panel', 'task-panel', 'domain-panel', 'hotkey-panel', 'cache-panel'];
const pos = {};
PANELS.forEach(function (p) { pos[p] = t.indexOf('id="' + p + '"'); });
ok('P-a 七页签齐全', PANELS.every(function (p) { return pos[p] > 0; }));
ok('P-b DOM 顺序与侧栏一致（backup→base→filter→task→domain→hotkey→cache）',
  pos['backup-panel'] < pos['base-panel'] && pos['base-panel'] < pos['filter-panel'] &&
  pos['filter-panel'] < pos['task-panel'] && pos['task-panel'] < pos['domain-panel'] &&
  pos['domain-panel'] < pos['hotkey-panel'] && pos['hotkey-panel'] < pos['cache-panel']);
// 每个面板内至少一个分组标题
let groupTitles = 0;
PANELS.forEach(function (p, i) {
  const s = pos[p];
  const e = (i + 1 < PANELS.length) ? pos[PANELS[i + 1]] : t.length;
  const seg = t.slice(s, e);
  const n = (seg.match(/class="jv-group-title"/g) || []).length;
  groupTitles += n;
  ok('P-c ' + p + ' 至少 1 个分组标题', n >= 1, n);
});
ok('P-d 分组标题总数 ≥ 20（原 10 处）', groupTitles >= 20, groupTitles);
ok('P-e 搜索框仍在', /id="jvSettingSearch"/.test(t) && /id="jvSettingSearchHint"/.test(t));
ok('P-f 搜索会同时扫分组标题（改分类后仍可搜到）',
  /\$p\.find\("\.jv-group-title"\)\.each/.test(t));
ok('P-g 快捷键页有说明「都可自定义 / 出厂默认建议」',
  /都可自定义/.test(t) && /出厂默认/.test(t));
ok('P-h 快捷键页明示单键与连击的生效时机差异', /连击键保存后立即生效/.test(t) && /单键[\s\S]{0,30}刷新页面生效/.test(t));

/* ---------- 4) 悬停预览补齐（新站） ---------- */
console.log('=== 4) 新站悬停预览 ===');
const entrySrc = slice('function jvEnsureNewSiteEntries()', 'insertStyle(');
ok('N-a 新站入口内含 .simple-setting 容器', /<div class="simple-setting"><\/div>/.test(entrySrc));
ok('N-b 新站入口设 position:relative（绝对定位预览的锚）', /position:relative/.test(entrySrc));
ok('N-c 新站入口有 mouseenter 委托', /mouseenter", "#jv-newsite-entry-box"/.test(t));
ok('N-d 新站入口有 mouseleave 清理', /mouseleave", "#jv-newsite-entry-box"/.test(t));
ok('N-e 预览复用同一份 simpleSetting()', /jv-newsite-entry-box \.simple-setting"\)\.html\(await this\.simpleSetting\(\)\)/.test(t));
ok('N-f 新站预览有独立 CSS（不依赖老站 .setting-box 类）', /#jv-newsite-entry-box \.simple-setting \{/.test(t));
ok('N-g 点击仍进完整设置弹窗（预览只是一部分）',
  /\$\(document\)\.on\("click", "#jv-newsite-setting-btn"/.test(t) && /this\.openSettingDialog\(\)/.test(t));
ok('N-h 老站悬停预览未被破坏', /\$\(document\)|\.main-nav, \.container-fluid"\)\.on\("mouseenter", "\.setting-box"/.test(t) && /"\.mini-setting-box"/.test(t));

/* ---------- 5) 连击键：清空即关闭，不再被默认顶回 ---------- */
console.log('=== 5) 连击键默认值语义 ===');
const startSrc = slice('async function jvComboStart()', '// 批次S P1');
ok('C-a 连击键用 jvComboPick 三态取值', /const jvComboPick = function\(key, dflt\)/.test(startSrc));
ok('C-b jvComboPick 只在 undefined/null 时回落默认',
  /v === undefined \|\| v === null/.test(startSrc));
ok('C-c 回填与绑定都走 jvComboPick', (startSrc.match(/jvComboPick\(def\.k, def\.d\)/g) || []).length >= 2);
ok('C-d loadForm 回填同样三态（清空不被顶回）',
  /const v = settingObj\[def\.k\]; comboEl\.value = \(v === undefined \|\| v === null\)/.test(t));

/* ---------- 6) 连击键纳入查重 ---------- */
console.log('=== 6) 单键/连击统一查重 ===');
const dupSrc = slice('isDuplicateHotkey(hotkey, currentInputId) {', 'async initSimpleSettingForm()');
ok('U-a 仍先查单键输入框', /\$\("#hotkey-panel \[id\]"\)\.each/.test(dupSrc));
ok('U-b 再查连击输入框（批 2 新增）', /\.jv-combo-input\[data-combo-key\]/.test(dupSrc));
ok('U-c 跳过自身', /getAttribute\("data-combo-key"\) === currentInputId/.test(dupSrc));

console.log('=== RESULT === pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
