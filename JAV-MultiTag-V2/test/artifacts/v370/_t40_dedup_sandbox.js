// t40 屏蔽词去重修复：最小 DOM 沙箱复现（0 浏览器；jsdom + 仓库自带 _vendor/jquery.min.js）
// 用法：NODE_PATH=%TEMP%\t33_dom\node_modules node JAV-MultiTag-V2/test/artifacts/v370/_t40_dedup_sandbox.js
// 只读取 test/src 源码片段，不改任何产品文件；真实运行源码里的关键词渲染块（loadForm 内）、关键词回写块（saveForm 内）、
// addLabelTag / addKeyword / jvDedupKeepOrder / jvCodeRuleKey / jvKeywordChipExists / saveFilterItem_fn / saveCodeFilterRules。
// 边界：不跑 loadForm/saveForm 整方法（它们还有数十个无关控件依赖），只原样抽取其中被本修复改动的三段代码在真 DOM + 真实存储桩上运行。
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');            // JAV-MultiTag-V2
const SRC = path.join(ROOT, 'test', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
const { JSDOM } = require('jsdom');
let pass = 0, fail = 0;
function ck(cond, name, detail) { if (cond) { pass++; console.log('  PASS ' + name + (detail ? '  | ' + detail : '')); } else { fail++; console.log('  FAIL ' + name + (detail ? '  | ' + detail : '')); } }
function slice(from, to) { const i = s.indexOf(from); if (i < 0) return ''; const j = s.indexOf(to, i + 1); return j > i ? s.slice(i, j) : ''; }
// 掩码：把字符串/模板文本/注释/正则字面量内容替换为等长空格（保留换行与 ${...} 内的真实代码花括号），用于可靠配平。
function maskJs(text) {
  const out = text.split(''), n = text.length; let i = 0, mode = 0, td = 0, br = [];
  const ra = idx => { let j = idx - 1; while (j >= 0 && (text[j] === ' ' || text[j] === '\t')) j--; return j < 0 || '[(,=:[!&|?{};\n'.includes(text[j]); };
  while (i < n) {
    const c = text[i], d = i + 1 < n ? text[i + 1] : '';
    if (mode === 0) {
      if (c === '/' && d === '/') { while (i < n && text[i] !== '\n') { out[i] = ' '; i++; } continue; }
      if (c === '/' && d === '*') { out[i] = ' '; out[i + 1] = ' '; i += 2; while (i < n && !(text[i] === '*' && text[i + 1] === '/')) { if (text[i] !== '\n') out[i] = ' '; i++; } if (i < n) { out[i] = ' '; out[i + 1] = ' '; i += 2; } continue; }
      if (c === "'" || c === '"' || c === '`') { mode = c === "'" ? 1 : (c === '"' ? 2 : 3); i++; continue; }
      if (c === '{') { if (br.length) br[br.length - 1]++; i++; continue; }
      if (c === '}') { if (br.length && br[br.length - 1] > 0) br[br.length - 1]--; else if (td > 0) { out[i] = ' '; td--; mode = 3; br.pop(); } i++; continue; }
      if (c === '/' && d && d !== '/' && d !== '*' && ra(i)) {
        let j = i + 1, cls = false;
        while (j < n && text[j] !== '\n') { if (text[j] === '\\') { j += 2; continue; } if (text[j] === '[') cls = true; else if (text[j] === ']') cls = false; else if (text[j] === '/' && !cls) break; j++; }
        if (j < n && text[j] === '/') { for (let t = i; t <= j; t++) out[t] = ' '; i = j + 1; continue; }
      }
      i++; continue;
    }
    if (mode === 3 && c === '$' && d === '{') { td++; mode = 0; br.push(0); out[i] = ' '; out[i + 1] = ' '; i += 2; continue; }
    if (c === '\\') { out[i] = ' '; if (i + 1 < n) out[i + 1] = ' '; i += 2; continue; }
    if ((mode === 1 && c === "'") || (mode === 2 && c === '"') || (mode === 3 && c === '`')) { mode = 0; i++; continue; }
    if (c !== '\n') out[i] = ' ';
    i++;
  }
  return out.join('');
}
const MASK = maskJs(s);
function balancedFrom(startIdx, openIdx) { let d = 0; for (let j = openIdx; j < MASK.length; j++) { if (MASK[j] === '{') d++; else if (MASK[j] === '}') { d--; if (d === 0) return j; } } return -1; }
function bodyFrom(marker) { const i = s.indexOf(marker); if (i < 0) return ''; const k = i + marker.length - 1; if (MASK[k] !== '{') return ''; const e = balancedFrom(i, k); return e > 0 ? s.slice(i, e + 1) : ''; }
function fnSrc(name) { const marker = 'function ' + name + '('; const i = s.indexOf(marker); if (i < 0) return ''; const k = MASK.indexOf('{', i + marker.length); if (k < 0) return ''; const e = balancedFrom(i, k); return e > 0 ? s.slice(i, e + 1) : ''; }

// ---- 1) 真实设置模板挂进 jsdom ----
const start = s.indexOf('let settingHtml = `');
let end = -1;
for (let i = start + 20; i < s.length - 1; i++) { if (s[i] === '`' && /^\s*;/.test(s.slice(i + 1, i + 40))) { end = i; break; } }
const literal = s.slice(start + 'let settingHtml = '.length, end + 1);
const stubs = { defaultActivePanel: 'filter-panel', isJavDb: true, isNewSite: false, isJavBus: false, coverButtonPlugin: { screenSvg: '', videoSvg: '', handleSvg: '', siteSvg: '', copySvg: '' }, videoQualityHtml: '', buttonsHTML: '', jvScriptVersion: function () { return '3.7.0-test.14'; } };
const html = new Function(...Object.keys(stubs), 'return ' + literal + ';')(...Object.values(stubs));
const dom = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
w.eval(fs.readFileSync(path.join(ROOT, 'test', 'tests', '_vendor', 'jquery.min.js'), 'utf8'));
w.document.getElementById('host').innerHTML = html;
const $ = w.jQuery;
ck(typeof $ === 'function' && $('#filter-panel').length === 1, 'jsdom + jQuery 就绪，filter-panel 已挂载', 'jQuery=' + $.fn.jquery);
const CONTAINERS = { review: '#reviewKeywordContainer', title: '#filterKeywordContainer', code: '#codeRuleContainer' };
ck(Object.values(CONTAINERS).every(function (c) { return $(c + ' .tag-box').length === 1; }), '三个关键词容器各有 .tag-box');

// ---- 2) 从源码原样抽取三段被改代码 + 辅助函数 ----
const helperSrc = fnSrc('jvDedupKeepOrder') + '\n' + fnSrc('jvCodeRuleKey') + '\n' + fnSrc('jvKeywordChipExists');
const methodAddLabel = bodyFrom('    addLabelTag(containerId, keyword) {');
const methodAddKeyword = bodyFrom('    addKeyword(event, containerId) {');
const renderBlock = slice('/* t40：读回数组先经 jvDedupKeepOrder', '[ "#reviewKeywordContainer", "#filterKeywordContainer", "#codeRuleContainer" ].forEach');
const saveBlock = slice('/* t40（286 根因）：可见 chip 全量回写前按首次出现去重', 'await storageManager.saveCodeFilterRules(codeRuleList);') + 'await storageManager.saveCodeFilterRules(codeRuleList);';
ck(helperSrc.length > 150 && methodAddLabel.length > 300 && methodAddKeyword.length > 100, '辅助函数与 addLabelTag/addKeyword 源码可抽取');
ck(renderBlock.length > 200 && saveBlock.length > 300, 'loadForm 关键词渲染块 / saveForm 关键词回写块源码可抽取', 'render=' + renderBlock.length + ' save=' + saveBlock.length);
ck(/seenReviewKw\.has\(keyword\)/.test(saveBlock) && /seenFilterKw\.has\(keyword\)/.test(saveBlock) && /seenCodeRule\.has\(rule\)/.test(saveBlock), '回写块三数组均带 Set 去重守卫（抽取到的源码块内）');

// ---- 3) 真实存储桩 + 源码原样 saveFilterItem_fn / saveCodeFilterRules ----
const store = { filter_keyword_review: [], filter_keyword_title: [], code_filter_rule_list: [] };
const forage = { getItem: async function (k) { return store[k] === undefined ? null : JSON.parse(JSON.stringify(store[k])); }, setItem: async function (k, v) { store[k] = JSON.parse(JSON.stringify(v)); } };
const shownErrors = [];
const show = { error: function (m) { shownErrors.push(String(m)); }, ok: function () {} };
const setItem_fn = async function (key, data) { await forage.setItem(key, data); return data; };
const _StorageManager_instances = { setItem_fn: setItem_fn };
function __privateMethod(self, inst, fn) { return fn.bind(self); }
const storageSrc = helperSrc + '\n' + slice('saveFilterItem_fn = async function(items, storageKey, itemName) {', '/* === R-21（真机发现）') + '\n' + bodyFrom('async saveCodeFilterRules(rules) {').replace('async saveCodeFilterRules(rules) {', 'async function saveCodeFilterRules(rules) {') + '\nreturn { saveFilterItem_fn: saveFilterItem_fn, saveCodeFilterRules: saveCodeFilterRules };';
const STORAGE = new Function('forage', 'show', 'setItem_fn', '_StorageManager_instances', '__privateMethod', storageSrc)(forage, show, setItem_fn, _StorageManager_instances, __privateMethod);
ck(typeof STORAGE.saveFilterItem_fn === 'function' && typeof STORAGE.saveCodeFilterRules === 'function', 'saveFilterItem_fn / saveCodeFilterRules 源码在沙箱中装配成功');
const storageManager = {
  saveReviewFilterKeyword: function (keywords) { return STORAGE.saveFilterItem_fn.call({ forage: forage, filter_keyword_review_key: 'filter_keyword_review' }, keywords, 'filter_keyword_review', '评论关键词'); },
  saveTitleFilterKeyword: async function (keywords) { if (!Array.isArray(keywords)) return null; return STORAGE.saveFilterItem_fn.call({ forage: forage, filter_keyword_title_key: 'filter_keyword_title' }, keywords, 'filter_keyword_title', '标题关键词'); },
  saveCodeFilterRules: function (rules) { return STORAGE.saveCodeFilterRules.call({ code_filter_rule_list_key: 'code_filter_rule_list' }, rules); }
};

// ---- 4) 装配插件对象：源码里的 addLabelTag/addKeyword + 两个块包装 ----
const pluginSrc = helperSrc + '\nreturn {\n' + methodAddLabel + ',\n' + methodAddKeyword + '\n};';
const PLUGIN = new Function('$', 'isJavDb', 'utils', pluginSrc)($, true, { q: function () {} });
// 修复点静态核对：三处回写循环各自带 Set 守卫（去重实现原文）
ck(/const seenReviewKw = new Set\(\), reviewKeywordList = \[\];/.test(s) && /if \(seenReviewKw\.has\(keyword\)\) return;/.test(s), 'saveForm 评论词回写：Set 守卫存在');
ck(/const seenFilterKw = new Set\(\), filterKeywordList = \[\];/.test(s) && /if \(seenFilterKw\.has\(keyword\)\) return;/.test(s), 'saveForm 标题词回写：Set 守卫存在');
ck(/const seenCodeRule = new Set\(\), codeRuleList = \[\];/.test(s) && /if \(!rule \|\| seenCodeRule\.has\(rule\)\) return;/.test(s), 'saveForm 番号规则回写：Set 守卫存在（空串仍跳过）');
// 把渲染块 / 回写块分别绑到各自正确的 this 上
const helperExports = new Function(helperSrc + '\nreturn { jvDedupKeepOrder: jvDedupKeepOrder, jvCodeRuleKey: jvCodeRuleKey };')();
const chipExistsForRun = new Function('$', helperSrc + '\nreturn jvKeywordChipExists;')($);
// 渲染块包装：真实调用 this.addLabelTag（源码）与 jvKeywordChipExists/jvDedupKeepOrder
const loadFn = new Function('$', 'jvDedupKeepOrder', 'jvKeywordChipExists', 'return async function (reviewKeywordList, filterKeywordList, codeRuleList) {\n' + renderBlock + '\nreturn { drawnReview: reviewKeywordList.length, drawnFilter: filterKeywordList.length, drawnCode: codeRuleList.length };\n};')($, helperExports.jvDedupKeepOrder, chipExistsForRun);
async function runLoad(reviewKeywordList, filterKeywordList, codeRuleList) { return loadFn.call(PLUGIN, reviewKeywordList, filterKeywordList, codeRuleList); }
const saveBlockFn = new Function('$', 'storageManager', 'return async function () {\n' + saveBlock + '\n};')($, storageManager);

// 直接从存储读三键 → 画（等价 loadForm 的关键词段）
async function openPanel() {
  const data = { review: await forage.getItem('filter_keyword_review') || [], title: await forage.getItem('filter_keyword_title') || [], code: await forage.getItem('code_filter_rule_list') || [] };
  await runLoad(data.review, data.title, data.code);
}
function chips(c) { return $(c + ' .keyword-label').toArray().map(function (el) { return $(el).text().replace('×', '').replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim(); }); }
function chipAttr(c) { return $(c + ' .keyword-label').toArray().map(function (el) { return $(el).attr('data-keyword'); }); }
function clearPanel() { Object.values(CONTAINERS).forEach(function (c) { $(c + ' .tag-box').empty(); }); }

(async function () {
  console.log('=== 1. 存储含重复 → 打开面板只画 1 份（按首次出现顺序） ===');
  store.filter_keyword_review = ['A', 'B', 'A', 'C', 'B', 'A'];
  store.filter_keyword_title = ['中文词', 'English word', '中文词', 'emoji🎬', 'English word'];
  // 番号规则：既有 loadForm 口径把对象规则显示为 rule.prefix || rule.code 文本；这里混合字符串与两种对象，且各含重复
  store.code_filter_rule_list = ['ABC-123', 'DEF-456', 'ABC-123', { prefix: 'GHI-' }, { code: 'JKL-' }, 'DEF-456', { prefix: 'GHI-' }];
  await openPanel();
  ck(JSON.stringify(chips(CONTAINERS.review)) === JSON.stringify(['A', 'B', 'C']), '评论词：6 项含重复 → 画 3 个 chip A,B,C', JSON.stringify(chips(CONTAINERS.review)));
  ck(JSON.stringify(chips(CONTAINERS.title)) === JSON.stringify(['中文词', 'English word', 'emoji🎬']), '标题词：不同词条（中文/空格/emoji）全部保留且顺序不变', JSON.stringify(chips(CONTAINERS.title)));
  ck(JSON.stringify(chips(CONTAINERS.code)) === JSON.stringify(['ABC-123', 'DEF-456', 'GHI-', 'JKL-']), '番号规则：7 项含重复（字符串与 {prefix}/{code} 对象）→ 画 4 个不同 chip，顺序按首次出现', JSON.stringify(chips(CONTAINERS.code)));

  console.log('=== 2. saveForm 一轮 → 落库按首次出现去重 ===');
  await saveBlockFn();
  ck(JSON.stringify(store.filter_keyword_review) === JSON.stringify(['A', 'B', 'C']), '落库 filter_keyword_review = ["A","B","C"]', JSON.stringify(store.filter_keyword_review));
  ck(JSON.stringify(store.filter_keyword_title) === JSON.stringify(['中文词', 'English word', 'emoji🎬']), '落库 filter_keyword_title 去重且不丢不同词条', JSON.stringify(store.filter_keyword_title));
  ck(JSON.stringify(store.code_filter_rule_list) === JSON.stringify(['ABC-123', 'DEF-456', 'GHI-', 'JKL-']), '落库 code_filter_rule_list 去重且不丢不同规则（既有口径：回写为 chip 文本，对象规则的 prefix/code 文本保留）', JSON.stringify(store.code_filter_rule_list));
  ck(Array.isArray(store.filter_keyword_review) && store.filter_keyword_review.every(function (x) { return typeof x === 'string'; }), '存储结构仍是字符串数组');

  console.log('=== 3. 连续 3 轮「重开面板 → 保存」不增值（防复发判据） ===');
  const snaps = [];
  for (let round = 1; round <= 3; round++) {
    clearPanel();                       // 模拟关闭面板（chip 清空）后重新打开
    await openPanel();
    const drawn = [chips(CONTAINERS.review).length, chips(CONTAINERS.title).length, chips(CONTAINERS.code).length];
    await saveBlockFn();
    snaps.push({ round: round, drawn: drawn.join('/'), review: store.filter_keyword_review.join(','), title: store.filter_keyword_title.join(','), code: store.code_filter_rule_list.join(',') });
  }
  snaps.forEach(function (x) { console.log('   round ' + x.round + ': drawn(review/title/code)=' + x.drawn + ' | stored review=[' + x.review + '] title=[' + x.title + '] code=[' + x.code + ']'); });
  ck(snaps.every(function (x) { return x.drawn === '3/3/4'; }), '3 轮重开每次都只画 3/3/4 个 chip（不增值）');
  ck(snaps.every(function (x) { return x.review === 'A,B,C' && x.title === '中文词,English word,emoji🎬' && x.code === 'ABC-123,DEF-456,GHI-,JKL-'; }), '3 轮保存后三键落库值完全不变（不增值、不丢词）');
  const snapData = function (x) { return JSON.stringify({ drawn: x.drawn, review: x.review, title: x.title, code: x.code }); };
  ck(snapData(snaps[0]) === snapData(snaps[2]) && snapData(snaps[0]) === snapData(snaps[1]), '第 1/2/3 轮快照（绘制数 + 三键落库值）逐字段相同');

  console.log('=== 4. 存储层写口：saveFilterItem_fn 数组分支与 saveCodeFilterRules 也去重 ===');
  const direct1 = await storageManager.saveReviewFilterKeyword(['k1', 'k2', 'k1', 'k3', 'k2', 'k1']);
  ck(JSON.stringify(direct1) === JSON.stringify(['k1', 'k2', 'k3']) && JSON.stringify(store.filter_keyword_review) === JSON.stringify(['k1', 'k2', 'k3']), 'saveReviewFilterKeyword(数组) → ["k1","k2","k3"]（首次出现保留）', JSON.stringify(direct1));
  const direct2 = await storageManager.saveTitleFilterKeyword(['t1', 't1', 't2']);
  ck(JSON.stringify(direct2) === JSON.stringify(['t1', 't2']), 'saveTitleFilterKeyword(数组) → ["t1","t2"]', JSON.stringify(direct2));
  const direct3 = await storageManager.saveCodeFilterRules(['R-1', 'R-2', 'R-1', { code: 'R-3' }, { code: 'R-3' }, 'R-2']);
  ck(JSON.stringify(direct3) === JSON.stringify(['R-1', 'R-2', { code: 'R-3' }]), 'saveCodeFilterRules(混合数组) → 首次出现去重、对象原样保留', JSON.stringify(direct3));
  const direct4 = await storageManager.saveReviewFilterKeyword(['x', 'y', 'x']);
  const direct5 = await storageManager.saveReviewFilterKeyword(['x', 'y', 'x']);
  ck(JSON.stringify(direct4) === JSON.stringify(['x', 'y']) && JSON.stringify(direct5) === JSON.stringify(['x', 'y']), '同一重复数组连存两次 → 均落库 2 份，不累加');

  console.log('=== 5. 单数追加分支保持原行为（includes 拦重 + 报错；新词正常追加） ===');
  store.filter_keyword_title = ['已有词'];
  shownErrors.length = 0;
  let threw = false;
  try { await storageManager.saveReviewFilterKeyword('NEW-WORD'); } catch (e) { threw = true; }
  // saveReviewFilterKeyword 是 saveFilterItem_fn 的单数分支：NEW-WORD 不在当前 review 列表中 → 追加成功
  ck(threw === false && store.filter_keyword_review.indexOf('NEW-WORD') >= 0, '单数新词正常追加到既有数组末尾', JSON.stringify(store.filter_keyword_review));
  let dupThrew = false;
  try { await storageManager.saveReviewFilterKeyword('NEW-WORD'); } catch (e) { dupThrew = true; }
  ck(dupThrew === true && shownErrors.some(function (m) { return m.indexOf('已存在') >= 0; }) && store.filter_keyword_review.filter(function (x) { return x === 'NEW-WORD'; }).length === 1, '单数重复词仍被 includes 拦下并报「已存在」，不重复写入', 'errors=' + JSON.stringify(shownErrors));

  console.log('=== 6. 渲染层：addLabelTag / addKeyword 内部拦重 ===');
  clearPanel();
  const r1 = PLUGIN.addLabelTag(CONTAINERS.review, '手动词');
  const r2 = PLUGIN.addLabelTag(CONTAINERS.review, '手动词');
  const r3 = PLUGIN.addLabelTag(CONTAINERS.review, '另一个词');
  ck(r1 === true && r2 === false && r3 === true, 'addLabelTag：首次 true、同文本第二次 false 被拦、不同词 true', [r1, r2, r3].join('/'));
  ck(JSON.stringify(chips(CONTAINERS.review)) === JSON.stringify(['手动词', '另一个词']), 'addLabelTag 后容器只有 2 个不同 chip', JSON.stringify(chips(CONTAINERS.review)));
  ck(chipAttr(CONTAINERS.review).join('|') === '手动词|另一个词', 'data-keyword 属性保留原文');
  // 手动输入：重复词不追加、输入框保留；新词追加、输入框清空
  // 用真实模板自带的 .keyword-input（addKeyword 读容器内第一个 .keyword-input）
  const $inp = $(CONTAINERS.review + ' .keyword-input');
  ck($inp.length === 1, '真实模板里评论区屏蔽词容器自带 1 个 .keyword-input');
  $inp.val('手动词');
  PLUGIN.addKeyword({}, CONTAINERS.review);
  ck(chips(CONTAINERS.review).length === 2 && $inp.val() === '手动词', 'addKeyword 输入已存在词：不追加 chip、输入框保留', 'chips=' + chips(CONTAINERS.review).length + ' val=' + $inp.val());
  $inp.val('第三词');
  PLUGIN.addKeyword({}, CONTAINERS.review);
  ck(chips(CONTAINERS.review).length === 3 && $inp.val() === '', 'addKeyword 输入新词：追加 chip 并清空输入框', JSON.stringify(chips(CONTAINERS.review)));

  console.log('=== 7. 用户真实数据形态：旧重复数组 + 用户新加一个不同词再保存 ===');
  clearPanel();
  store.filter_keyword_review = ['番号词', '演员名', '番号词', '番号词', '新词X'];
  await openPanel();
  ck(JSON.stringify(chips(CONTAINERS.review)) === JSON.stringify(['番号词', '演员名', '新词X']), '旧库 N 份重复 + 新词：画 3 个 chip', JSON.stringify(chips(CONTAINERS.review)));
  PLUGIN.addLabelTag(CONTAINERS.review, '用户新加的词');
  await saveBlockFn();
  ck(JSON.stringify(store.filter_keyword_review) === JSON.stringify(['番号词', '演员名', '新词X', '用户新加的词']), '保存后落库：旧重复消除、所有不同词（含新加）保留且顺序正确', JSON.stringify(store.filter_keyword_review));
  clearPanel(); await openPanel();
  ck(JSON.stringify(chips(CONTAINERS.review)) === JSON.stringify(['番号词', '演员名', '新词X', '用户新加的词']), '再开面板：4 个不同 chip 各 1 个');

  console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) { console.log('  FATAL ' + (e && e.stack || e)); process.exitCode = 1; });
