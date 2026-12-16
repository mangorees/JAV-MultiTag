// V3.7.0-test.13 F-2 回归门：设置弹窗「保存」与异步 loadForm 的竞态
// 根因：openSettingDialog 里 this.loadForm() 是异步的（getSetting / 站点 URL / 关键词都要 await），
//       旧代码不等待就绑定「保存设置」；弹窗一开就点保存，会把尚未回填的控件值（空串 / 未勾选 /
//       连击框空串）当成用户新值写回，已存设置被覆盖。
// 手段：静态断言 + 从源码抽出的 await 段真跑（pending promise 未决时 saveForm 必须停在 await）。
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

console.log('=== 1. 静态：openSettingDialog 存下 loadForm promise，再 bindClick ===');
const openIdx = s.indexOf('openSettingDialog');
ck(openIdx > 0, 'openSettingDialog 可定位');
const succStart = s.indexOf('success: (layero, index) => {', openIdx);
ck(succStart > 0, 'openSettingDialog success 回调可定位');
const bindIdx = s.indexOf('this.bindClick();', succStart);
ck(bindIdx > 0, 'bindClick 在 success 回调内');
const promAssign = s.indexOf('this._jvFormLoadPromise = this.loadForm()', succStart);
ck(promAssign > 0 && promAssign < bindIdx, '_jvFormLoadPromise = loadForm() 先于 bindClick', 'prom=' + promAssign + ' bind=' + bindIdx);
const promSeg = promAssign > 0 ? s.slice(promAssign, bindIdx) : '';
ck(/\.catch\(/.test(promSeg) && /\.then\(/.test(promSeg), 'loadForm promise 带 catch + then  swallows', '');
ck(/this\._jvFormLoaded = true/.test(promSeg), 'loadForm 完成后置 _jvFormLoaded = true');

console.log('=== 2. 静态：saveForm 先 await 回填 promise 再读 settingObj ===');
const saveStart = s.indexOf('async saveForm()');
ck(saveStart > 0, 'async saveForm 可定位');
const getSettingIdx = s.indexOf('let settingObj = await storageManager.getSetting()', saveStart);
ck(getSettingIdx > saveStart, 'saveForm 的 getSetting 读取点可定位');
const saveHead = saveStart > 0 && getSettingIdx > saveStart ? s.slice(saveStart, getSettingIdx) : '';
ck(/if \(this\._jvFormLoadPromise\)/.test(saveHead), 'saveForm 开头判 _jvFormLoadPromise');
ck(/await this\._jvFormLoadPromise/.test(saveHead), 'saveForm await 回填 promise');
ck(/this\._jvFormLoadPromise = null/.test(saveHead), 'await 后清掉 promise（后续保存不再等待）');
const saveRegion = s.slice(saveStart, getSettingIdx + 80);
ck(saveRegion.indexOf('await this._jvFormLoadPromise') > 0 && saveRegion.indexOf('await this._jvFormLoadPromise') < saveRegion.indexOf('let settingObj = await storageManager.getSetting()'), 'await 回填 早于 getSetting');
ck(/catch \(e\) \{ jvWarn\("等待设置回填失败", e\); \}/.test(saveHead), '回填失败有告警而非抛断保存');

console.log('=== 3. 静态：连击框回填置 data-jv-combo-ready，保存端只收就绪控件 ===');
const loadStart = s.indexOf('async loadForm(');
ck(loadStart > 0, 'async loadForm 可定位');
const readySet = s.indexOf('data-jv-combo-ready", "1"', loadStart);
ck(readySet > loadStart, '回填时置 data-jv-combo-ready=1');
const comboReadIdx = s.indexOf('document.querySelectorAll(".jv-combo-input[data-combo-key]")', saveStart);
ck(comboReadIdx > saveStart, '保存端仍用 .jv-combo-input[data-combo-key] 选择器（旧锁）');
const comboLoop = comboReadIdx > 0 ? s.slice(comboReadIdx, comboReadIdx + 600) : '';
ck(/if\(k && el\.getAttribute\("data-jv-combo-ready"\) === "1"\)/.test(comboLoop), '保存端仅对就绪连击框取值');
ck(readySet < comboReadIdx || readySet < saveStart, '就绪标记在 loadForm（保存前）产生');

console.log('=== 4. 运行：pending promise 未决时 saveForm 不得读到 settingObj ===');
// 独立模拟：与源码同形的 await 段（只取 saveForm 开头的 promise 等待块）
const waitM = /if \(this\._jvFormLoadPromise\) \{[\s\S]*?this\._jvFormLoadPromise = null;\s*\}/.exec(saveHead);
ck(!!waitM, '可抽出 await 段');
(async function () {
  const seq = [];
  const fake = { _jvFormLoadPromise: null };
  let resolveLoad = null;
  fake._jvFormLoadPromise = new Promise(function (r) { resolveLoad = r; });
  const warn = function () {};
  const fn = new Function('thisArg', 'jvWarn', 'with(thisArg){ return (async function(){ ' + (waitM ? waitM[0] : '') + ' }).call(thisArg); }');
  const p = (async function () {
    const w = fn(fake, warn);
    w.then(function () { seq.push('settingObj'); });
    await Promise.resolve();
  })();
  await Promise.resolve(); await Promise.resolve();
  ck(seq.length === 0, '回填未决时不会立刻走到 settingObj（旧代码此处已读空控件）');
  resolveLoad();
  await p;
  await new Promise(function (r) { setTimeout(r, 0); });
  ck(seq.length === 1 && seq[0] === 'settingObj', '回填 resolve 后才走到 settingObj');
  ck(fake._jvFormLoadPromise === null, '等待结束后 promise 已清空');
  // 未决 + reject 时不得抛断
  let failSeq = [];
  const fake2 = { _jvFormLoadPromise: Promise.reject(new Error('boom')) };
  try {
    await fn(fake2, warn);
    failSeq.push('ok');
  } catch (e) { failSeq.push('threw'); }
  ck(failSeq.length === 1 && failSeq[0] === 'ok', '回填失败被 catch 吞掉，不阻断保存');

  console.log('=== RESULT ===');
  console.log('TOTAL pass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
