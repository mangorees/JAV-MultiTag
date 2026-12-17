'use strict';
// t32 C-U7 真函数沙箱（0 浏览器）：只读 test/src(test.17)，抽真函数跑数字；不写死行号。
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const SRC = path.join(ROOT, 'test', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
const out = [];
function log(x) { out.push(x); console.log(x); }
function constDecl(name) { const i = s.indexOf('const ' + name + ' ='); if (i < 0) return ''; let d = 0, q = '', j = i + ('const ' + name + ' =').length, esc = false; for (; j < s.length; j++) { const c = s[j], n = s[j + 1]; if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = ''; continue; } if (c === '"' || c === "'" || c === '`') { q = c; continue; } if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; } if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2); if (j < 0) break; j++; continue; } if (c === '{' || c === '[' || c === '(') d++; else if (c === '}' || c === ']' || c === ')') d--; else if (c === ';' && d <= 0) break; } return j < s.length ? s.slice(i, j + 1) : ''; }
function fnSrc(name) { const i = s.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, k = s.indexOf('{', i), j = k; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } } return s.slice(i, j + 1); }
log('=== t32 C-U7 真函数沙箱 | SRC=' + path.relative(process.cwd(), SRC) + ' ===');
log('时间戳: ' + new Date().toISOString());
const sha = require('crypto').createHash('sha256').update(s).digest('hex').toUpperCase();
log('SRC_SHA256=' + sha);
log('行数=' + s.split(/\r?\n/).length);
const decls = [constDecl('JV_ALL_PLUGIN_NAMES'), constDecl('JV_PLUGIN_CN'), constDecl('JV_PLUGIN_PINYIN')].join('\n');
const fns = ['jvPluginDisabledSet','jvPluginToggleEdit','jvPluginToggleOn','jvPluginCnOf','jvPluginPinyinOf','jvPluginTogglesRender'].map(fnSrc).join('\n');
log('decls_len=' + decls.length + ' fns_len=' + fns.length + ' has_render=' + /function jvPluginTogglesRender/.test(fns));
const BOX = { w: 0, html: '' };
const SB = new Function('$', 'jvWarn', 'window', 'BOX',
  'var $box = { length:1, 0:{getBoundingClientRect:function(){return {width: BOX.w};}}, innerWidth:function(){return BOX.w;}, html:function(h){BOX.html=h;} };' +
  'function $(sel){ if(sel==="#jvPluginToggles") return $box; return {length:0}; }' +
  decls + '\n' + fns + '\n' +
  'return { NAMES: JV_ALL_PLUGIN_NAMES, render: jvPluginTogglesRender };'
)(function(){return {length:0};}, function(){}, undefined, BOX);
log('NAMES.length=' + SB.NAMES.length);
log('=== jvPluginTogglesRender 真跑（各容器实宽）===');
for (const W of [704, 696.8, 517.6, 400, 162, 161, 160, 0]) {
  BOX.w = W; BOX.html = '';
  let ret; try { ret = SB.render(undefined); } catch(e) { ret = 'THROW:' + e.message; }
  const h = BOX.html;
  const grids = (h.match(/class="jv-plugin-toggle-grid"/g) || []).length;
  const checkboxes = (h.match(/type="checkbox" class="jv-plugin-toggle"/g) || []).length;
  const checked = (h.match(/ checked>/g) || []).length;
  const groupTitles = (h.match(/jv-plugin-toggle-group-title/g) || []).length;
  const dataCols = (h.match(/data-cols="[^"]*"/g) || []);
  const inlineCols = (h.match(/grid-template-columns:repeat\(\d+,minmax\(0,1fr\)\)/g) || []);
  const expect = W > 0 ? Math.max(1, Math.min(36, Math.floor((W + 12) / 162))) : 0;
  log('  W=' + W + ' RENDER_RETURN=' + ret + ' grid块数=' + grids + ' checkbox数=' + checkboxes + ' checked数=' + checked + ' 桶标题数=' + groupTitles + ' data-cols=' + JSON.stringify(dataCols) + ' inline列=' + JSON.stringify(inlineCols) + ' expectCols=' + expect);
}
log('=== DONE ===');
fs.writeFileSync(path.join(__dirname, '_t32_cu7_sandbox.log'), out.join('\n') + '\n', 'utf8');
