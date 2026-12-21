// R-35 回归门：settingHtml 是模板字符串，任何在它内部出现的裸 ${...}
// 都会被当成插值求值。S-01 补 data-tip 时把提示文案里的 ${code} 写成了裸的，
// 运行时抛 ReferenceError: code is not defined，整个设置面板构造失败 → 面板打不开。
// 本门把 settingHtml 模板字面量抽出来，用真实作用域同名 stub 求值，
// 并断言：① 求值不抛错；② 三段跳转模板的 data-tip 里 ${code} 以字面形式保留。
const fs = require('fs');
const path = require('path');

const SRC = process.env.JAVMT_SRC || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const t = fs.readFileSync(SRC, 'utf8');

let pass = 0, fail = 0;
function ck(cond, name) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name); }
}

// 1) 抽出 settingHtml 模板字面量（以反引号起，以反引号+空白+分号止）
const start = t.indexOf('let settingHtml = `');
ck(start > -1, 'R-35 settingHtml 模板定义存在');
let end = -1;
for (let i = start + 20; i < t.length - 1; i++) {
  if (t[i] === '`') {
    if (/^\s*;/.test(t.slice(i + 1, i + 40))) { end = i; break; }
  }
}
ck(end > start, 'R-35 模板字面量可完整截取');
const literal = t.slice(start + 'let settingHtml = '.length, end + 1);

// 2) 模板内的插值变量必须都在真实作用域里（白名单）
//    做法：先剥掉字符串字面量（里面有 "active"/"block"/"none" 等），再抽标识符比对。
const SCOPE = new Set(['defaultActivePanel', 'isJavDb', 'isNewSite', 'isJavBus', 'coverButtonPlugin', 'videoQualityHtml', 'buttonsHTML', 'jvScriptVersion']);
const KEYWORDS = new Set(['true', 'false', 'null', 'undefined', 'typeof']);
const interps = [...new Set([...literal.matchAll(/(?<!\\)\$\{([^}]*)\}/g)].map(m => m[1]))];
const unknownIds = new Set();
for (const expr of interps) {
  const noStr = expr.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)*'/g, "''");
  // coverButtonPlugin.xxx 的成员名不算未知标识符
  const noMember = noStr.replace(/coverButtonPlugin\s*\.\s*[A-Za-z_$][A-Za-z0-9_$]*/g, 'coverButtonPlugin');
  for (const id of noMember.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || []) {
    if (!SCOPE.has(id) && !KEYWORDS.has(id)) unknownIds.add(id + '  (in: ' + expr.trim().slice(0, 46) + ')');
  }
}
ck(unknownIds.size === 0, 'R-35 settingHtml 内插值全部在已知作用域内（未知标识符=' + unknownIds.size + (unknownIds.size ? ' :: ' + [...unknownIds].slice(0, 3).join(' | ') : '') + '）');

// 3) 用真实作用域同名 stub 求值，必须不抛错
const stubs = { defaultActivePanel: 'base-panel', isJavDb: true, isNewSite: false, isJavBus: false, coverButtonPlugin: { screenSvg: '', videoSvg: '', handleSvg: '', siteSvg: '', copySvg: '' }, videoQualityHtml: '', buttonsHTML: '', jvScriptVersion: () => '0.0.0-test.0' };
let html = null, err = null;
try {
  html = new Function(...Object.keys(stubs), 'return ' + literal + ';')(...Object.values(stubs));
} catch (e) { err = e; }
ck(!err, 'R-35 settingHtml 模板求值不抛错' + (err ? ' :: ' + err.constructor.name + ': ' + err.message : ''));

// 4) 求值成功后结构必须完整
ck(!!html && (html.match(/class="side-menu-item/g) || []).length === 15, 'R-35 侧栏 15 项（S3 U2/U5 裁定 7→15）');
ck(!!html && (html.match(/class="content-panel"/g) || []).length === 15, 'R-35 面板 15 个（S3 U2/U5 裁定 7→15）');
ck(!!html && html.includes('id="saveBtn"'), 'R-35 保存按钮在');
ck(!!html && html.includes('id="jvSettingSearch"'), 'R-35 搜索框在');

// 5) 三段跳转模板 tip 的 ${code} 必须以字面保留（不能被插值吃掉）
for (const id of ['jvLinkOpenSite', 'jvLinkSecondarySite', 'jvLinkFc2Site']) {
  const mm = html ? html.match(new RegExp('id="' + id + '"[^>]*?data-tip="([^"]*)"')) : null;
  ck(!!mm && mm[1].includes('${code}'), 'R-35 ' + id + ' 的 tip 保留字面 ${code}');
}

// 6) 全模板内不允许出现「未转义的 ${code}」（S-01 那次事故的原形）
ck(!/(?<!\\)\$\{code\}/.test(literal), 'R-35 模板内无未转义的 ${code}');

console.log('---');
console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail === 0 ? 0 : 1);
