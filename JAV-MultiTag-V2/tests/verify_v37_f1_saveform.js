// V3.7.0-test.12 F-1 回归门：完整设置弹窗「保存设置」不得把只在精简面板出现的设置项清空
// 根因：saveForm 无条件读 #translateEngine / #translateEngineFallback / 四把翻译 key / 自定义端点三字段 /
//       #showTitleStatePrefix / #enablePrivacyMask，而这些控件只在 simpleSetting()（悬停预览）里渲染，
//       完整弹窗无此元素 → $("").val() 为空、is(":checked") 为 false → 已存设置被覆盖成默认值。
// 手段：静态断言 + 从源码抽出 saveForm 的收口块，用假 $ / 假 settingObj 真跑「控件缺失=保留」「控件存在=收口」。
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

console.log('=== 1. 静态：版本 / 收口块 / 控件存在守卫 ===');
ck(/@version\s+3\.7\.[01](-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 或 3.7.0-test.N');
ck(/return "3\.7\.[01](-test\.\d+)?"/.test(s), '内部版本返回 3.7.0 或 test.N');

const START = '/* 批2 A-03：保存按钮同样要收口';
const END = 'await storageManager.saveSetting(settingObj);';
const si = s.indexOf(START);
const ei = si >= 0 ? s.indexOf(END, si) : -1;
ck(si >= 0 && ei > si, 'saveForm 收口块可定位', 'start=' + si + ' end=' + ei);
const block = si >= 0 && ei > si ? s.slice(si, ei) : '';

const guarded = ['translateEngine', 'translateEngineFallback', 'translateApiKey', 'translateDeepseekApiKey', 'translateOpenaiApiKey', 'translateDeeplApiKey', 'translateCustomEndpoint', 'translateCustomModel', 'translateCustomApiKey', 'showTitleStatePrefix', 'enablePrivacyMask'];
guarded.forEach(function (id) {
  const re = new RegExp('\\$\\("#" \\+ id\\)\\.length|\\$\\("#' + id + '"\\)\\.length');
  if (id.indexOf('translateApiKey') === 0 && id !== 'translateApiKey') {
    // 四把 key 与自定义三字段共用循环变量写法：$( "#" + id ).length
    ck(/\$\(\s*"#" \+ id\s*\)\.length/.test(block), id + ' 有存在守卫（循环）', '');
  } else {
    ck(re.test(block), id + ' 有存在守卫', '');
  }
});
ck(block.indexOf('["translateApiKey", "translateDeepseekApiKey", "translateOpenaiApiKey", "translateDeeplApiKey"].forEach(function (id) {') >= 0 &&
  /\$\(\s*"#" \+ id\s*\)\.length\).*settingObj\[id\] = String\(/.test(block.replace(/\n/g, ' ')), '四把 key 仅存在时才赋值');
ck(block.indexOf('["translateCustomEndpoint", "translateCustomModel", "translateCustomApiKey"].forEach(function (id) {') >= 0, '自定义三字段循环仍在');
ck(/settingObj\.translateEngine = JV_TR_ENGINES\[_trEngine\] \? _trEngine : "google"/.test(block), 'translateEngine 收口语义未变');
ck(/settingObj\.showTitleStatePrefix = \$\("#showTitleStatePrefix"\)\.is\(":checked"\) \? YES : NO/.test(block), '标题前缀收口语义未变');
ck(/settingObj\.enablePrivacyMask = \$\("#enablePrivacyMask"\)\.is\(":checked"\) \? YES : NO/.test(block), '隐私遮罩收口语义未变');

console.log('=== 2. 运行：控件缺失（完整设置弹窗）→ 原值保留 ===');
const YES = 'true', NO = 'false';
const JV_TR_ENGINES = { google: 1, deepl: 1, custom: 1, deepseek: 1, openai: 1 };
function make$(map) {
  return function (sel) {
    const m = /^#(.+)$/.exec(String(sel));
    const id = m ? m[1] : null;
    const ctl = id ? map[id] : null;
    if (!ctl) return { length: 0, val: function () { return ''; }, is: function () { return false; } };
    return { length: 1, val: function () { return ctl.val; }, is: function () { return !!ctl.checked; } };
  };
}
function runSaveForm(settings, map) {
  const obj = JSON.parse(JSON.stringify(settings));
  const fn = new Function('settingObj', '$', 'JV_TR_ENGINES', 'YES', 'NO', block);
  fn(obj, make$(map), JV_TR_ENGINES, YES, NO);
  return obj;
}

const stored = {
  translateEngine: 'custom', translateEngineFallback: 'deepl',
  translateApiKey: 'K-google', translateDeepseekApiKey: 'K-ds', translateOpenaiApiKey: 'K-oa', translateDeeplApiKey: 'K-dl',
  translateCustomEndpoint: 'https://relay.example.com/v1', translateCustomModel: 'gpt-x', translateCustomApiKey: 'K-custom',
  showTitleStatePrefix: YES, enablePrivacyMask: YES,
  unrelated: 'keep-me'
};
const afterFull = runSaveForm(stored, {});
ck(afterFull.translateEngine === 'custom' && afterFull.translateEngineFallback === 'deepl', '完整弹窗保存后引擎/备选不被重置', afterFull.translateEngine + '/' + afterFull.translateEngineFallback);
ck(afterFull.translateApiKey === 'K-google' && afterFull.translateDeepseekApiKey === 'K-ds' && afterFull.translateOpenaiApiKey === 'K-oa' && afterFull.translateDeeplApiKey === 'K-dl', '四把翻译 key 不被清空');
ck(afterFull.translateCustomEndpoint === 'https://relay.example.com/v1' && afterFull.translateCustomModel === 'gpt-x' && afterFull.translateCustomApiKey === 'K-custom', '自定义端点三字段不被清空');
ck(afterFull.showTitleStatePrefix === YES && afterFull.enablePrivacyMask === YES, '标题前缀与隐私遮罩开关不被关掉', afterFull.showTitleStatePrefix + '/' + afterFull.enablePrivacyMask);
ck(afterFull.unrelated === 'keep-me', '无关设置键原样保留');
ck(!('translateEngine' in runSaveForm({}, {})), '没存过设置时不会凭空写入默认引擎（仍只在控件存在时收口）', JSON.stringify(runSaveForm({}, {}).translateEngine));

console.log('=== 3. 运行：控件存在（精简面板保存）→ 照常收口 ===');
const mapAll = {
  translateEngine: { val: 'deepl' }, translateEngineFallback: { val: 'google' },
  translateApiKey: { val: '  K2-google  ' }, translateDeepseekApiKey: { val: 'K2-ds' }, translateOpenaiApiKey: { val: '' }, translateDeeplApiKey: { val: 'K2-dl' },
  translateCustomEndpoint: { val: ' https://x/v1 ' }, translateCustomModel: { val: 'm2' }, translateCustomApiKey: { val: '' },
  showTitleStatePrefix: { checked: false }, enablePrivacyMask: { checked: false }
};
const afterSimple = runSaveForm(stored, mapAll);
ck(afterSimple.translateEngine === 'deepl' && afterSimple.translateEngineFallback === 'google', '控件存在时按新值收口');
ck(afterSimple.translateApiKey === 'K2-google' && afterSimple.translateOpenaiApiKey === '' && afterSimple.translateDeeplApiKey === 'K2-dl', 'key 存在时按输入框收口（含清空）');
ck(afterSimple.translateCustomEndpoint === 'https://x/v1' && afterSimple.translateCustomModel === 'm2', '自定义端点存在时收口');
ck(afterSimple.showTitleStatePrefix === NO && afterSimple.enablePrivacyMask === NO, '开关存在时按勾选收口');
const illegalEngine = runSaveForm(stored, { translateEngine: { val: 'bogus' } });
ck(illegalEngine.translateEngine === 'google', '非法引擎值仍回落 google（原语义）', illegalEngine.translateEngine);

console.log('=== 4. 运行：部分控件存在（混合 DOM）→ 只在存在的范围内收口 ===');
const afterMixed = runSaveForm(stored, { translateEngine: { val: 'deepseek' }, enablePrivacyMask: { checked: false } });
ck(afterMixed.translateEngine === 'deepseek' && afterMixed.showTitleStatePrefix === YES && afterMixed.enablePrivacyMask === NO, '混合：存在的收口、缺失的保留');
ck(afterMixed.translateApiKey === 'K-google' && afterMixed.translateApiKey !== '', '混合：缺失的 key 不被清空');
ck(afterMixed.translateEngineFallback === 'deepl', '混合：缺失的备选不被清空');

console.log('=== RESULT ===');
console.log('TOTAL pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
