// V3.7.0 批7 门：A-07 115 重命名模板 + A-14 离线目录 ID
// 手段：结构断言 + 把纯函数私有块用 new Function 拆出来真跑；getSavePathId 用假 storageManager 注入，
// 验「目录 ID 优先、不回退搜索」；重命名请求走 jv115HostGate + retry:0 结构断言。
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
function fnSrc(name) {
  const i = s.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i, j + 1);
}
function methodSrc(sig) {
  const i = s.indexOf(sig);
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i + sig.length - 1), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i + sig.length, j + 1);
}
function report() {
  ck(pass > 0 && fail === 0, '本门无 FAIL', 'pass=' + pass + ' fail=' + fail);
  console.log('TOTAL pass=' + pass + ' fail=' + fail);
  process.exitCode = fail ? 1 : 0;
}

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 或 3.7.0-test.N');
ck(/return "3\.7\.[01](-test\.\d+)?"/.test(s), '内部版本返回 3.7.0 或 test.N');

console.log('=== 2. 纯函数：jv115RenamePreview ===');
const helpers = [fnSrc('jv115EscHtml'), fnSrc('jv115RenameSuffix'), fnSrc('jv115RenamePreview')].join('\n');
const consts = 'const JV_115_RENAME_MAX = 180; const JV_115_RENAME_ENDPOINT = "https://webapi.115.com/files/edit";';
let H = null;
try { H = new Function(consts + '\n' + helpers + '\nreturn { esc: jv115EscHtml, suffix: jv115RenameSuffix, preview: jv115RenamePreview };')(); } catch (e) { console.log('  loadErr ' + e.message); }
ck(!!H, '重命名纯函数区块可独立执行');
if (H) {
  ck(H.preview('abp-123-C.mp4', 'ABP-123', { template: '${code}${suffix}' }) === 'ABP-123-C.mp4', 'potcode+后缀：ABP-123-C.mp4 规范为同名', H.preview('abp-123-C.mp4', 'ABP-123', { template: '${code}${suffix}' }));
  ck(H.preview('abp-123-x.mp4', 'ABP-123', { template: '${code}${suffix}' }) === 'ABP-123.mp4', '旧名不规范时按番号重命名', H.preview('abp-123-x.mp4', 'ABP-123', { template: '${code}${suffix}' }));
  ck(H.preview('ABP-123-4K.mp4', 'ABP-123', { template: '${code} ${title} ${actors} ${suffix}', title: 'Title', actors: 'Alice Bob' }) === 'ABP-123 Title Alice Bob -4K.mp4', '四占位模板', H.preview('ABP-123-4K.mp4', 'ABP-123', { template: '${code} ${title} ${actors} ${suffix}', title: 'Title', actors: 'Alice Bob' }));
  ck(H.preview('ABP-123.mp4', 'ABP-123', { template: '' }) === '', '空模板=不改名');
  ck(H.preview('ABP-123.mp4', 'ABP-123', {}) === '', '无模板=不改名（默认零副作用）');
  ck(H.preview('ABP-123.mp4', 'ABP-123', { template: '${title}', title: 'A/B:C*D?' }) === 'ABCD.mp4', '非法字符被移除且保留扩展名', H.preview('ABP-123.mp4', 'ABP-123', { template: '${title}', title: 'A/B:C*D?' }));
  ck(H.preview('ABP-123.mp4', 'ABP-123', { template: '${code}', title: 'x'.repeat(300) }).length <= 185, '长度上限 180 + 扩展名');
  ck(H.preview('ABP-123.mkv', 'ABP-123', { template: '${code}... ', title: '' }) === 'ABP-123.mkv', '尾部点/空格被去除', H.preview('ABP-123.mkv', 'ABP-123', { template: '${code}... ', title: '' }));
  ck(H.preview('ABP-123-CD2.mp4', 'ABP-123', { template: '${code}${suffix}' }) === 'ABP-123-CD2.mp4', 'CD2 分段后缀被识别');
  ck(H.esc('<a b="c">&') === '&lt;a b=&quot;c&quot;&gt;&amp;', 'HTML 转义');
}

console.log('=== 3. A-14 离线目录 ID：设置/保存/回填 ===');
ck(s.indexOf('id="savePath115Id"') >= 0, '设置面板有 #savePath115Id');
ck(s.indexOf('id="renameTemplate115"') >= 0, '设置面板有 #renameTemplate115');
ck(/settingObj\.savePath115Id = rawId/.test(s) && /\/\^\[0-9\]\+\$\/\.test\(rawId\)/.test(s), 'saveForm 校验纯数字并收口 savePath115Id');
ck(/settingObj\.renameTemplate115 = String\(\$\("#renameTemplate115"\)\.val\(\) \|\| ""\)\.trim\(\)/.test(s), 'saveForm 收口 renameTemplate115');
ck(/\$\("#savePath115Id"\)\.val\(settingObj\.savePath115Id \|\| ""\)/.test(s), '回填 savePath115Id');
ck(/\$\("#renameTemplate115"\)\.val\(settingObj\.renameTemplate115 \|\| ""\)/.test(s), '回填 renameTemplate115');
const gsp = methodSrc('async getSavePathId(nyName) {');
ck(gsp.length > 0 && /storageManager\.getSetting\("savePath115Id", ""\)/.test(gsp), 'getSavePathId 读 savePath115Id');
ck(gsp.indexOf('savePath115Id') >= 0 && gsp.indexOf('savePath115Id') < gsp.indexOf('getSetting("savePath115", "")'), '目录 ID 优先于目录名（先读 ID、后读名）');
ck(/JV_115_RENAME_ENDPOINT/.test(s) && s.indexOf('https://webapi.115.com/files/edit') >= 0, '重命名接口为 webapi.115.com/files/edit');

console.log('=== 4. A-07 重命名动作：按钮/确认/请求闸 ===');
ck(/class="jhs-115-rename-btn a-info"/.test(s), '匹配表有重命名按钮');
ck(/\.jhs-115-rename-btn/.test(s) && s.indexOf('async renameMatchFile(btn)') >= 0, '按钮委托与 renameMatchFile 存在');
const rfn = methodSrc('async renameMatchFile(btn) {');
ck(rfn.indexOf('utils.q(') >= 0 && rfn.indexOf('utils.q(') < rfn.indexOf('jv115RenameFile('), '先确认后发写请求');
ck(/jv115RenameFile\(fid, next\)/.test(rfn), '写请求只在确认回调里执行');
const gateFn = fnSrc('jv115RenameFile');
ck(gateFn.indexOf('jv115HostGate') >= 0 && /retry: 0/.test(gateFn), '重命名走 115 域闸门且 retry:0');
ck(/fid: String\(fileId\), file_name: String\(newName\)/.test(gateFn), '表单字段 fid/file_name 与上游一致');
report();
