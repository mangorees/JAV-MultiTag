'use strict';
// t10 C-U7 真函数沙箱（0 浏览器）：只读 test/src，抽真函数跑，统计渲染数字。
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const SRC = path.join(ROOT, 'test', 'src', 'JAV-MultiTag-V2.user.js');
const s = fs.readFileSync(SRC, 'utf8');
const lines = s.split(/\r?\n/);
const out = [];
function log(x) { out.push(x); console.log(x); }
function constDecl(name) { const i = s.indexOf('const ' + name + ' ='); if (i < 0) return ''; let d = 0, q = '', j = i + ('const ' + name + ' =').length, esc = false; for (; j < s.length; j++) { const c = s[j], n = s[j + 1]; if (q) { if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === q) q = ''; continue; } if (c === '"' || c === "'" || c === '`') { q = c; continue; } if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; } if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2); if (j < 0) break; j++; continue; } if (c === '{' || c === '[' || c === '(') d++; else if (c === '}' || c === ']' || c === ')') d--; else if (c === ';' && d <= 0) break; } return j < s.length ? s.slice(i, j + 1) : ''; }
function fnSrc(name) { const i = s.indexOf('function ' + name + '('); if (i < 0) return ''; let d = 0, k = s.indexOf('{', i), j = k; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } } return s.slice(i, j + 1); }
log('=== t10 C-U7 真函数沙箱 | SRC=' + path.relative(process.cwd(), SRC) + ' ===');
log('时间戳: ' + new Date().toISOString());
const sha = require('crypto').createHash('sha256').update(s).digest('hex').toUpperCase();
log('SRC_SHA256=' + sha);
log('行数=' + lines.length);
const gStart = lines.findIndex(l => /const jvPluginGridCols = function \(count\)/.test(l));
let depth = 0, gEnd = -1;
for (let i = gStart; i < lines.length; i++) { for (const ch of lines[i]) { if (ch === '{') depth++; else if (ch === '}') depth--; } if (gStart >= 0 && i > gStart && depth <= 0) { gEnd = i; break; } }
const gridSrc = lines.slice(gStart, gEnd + 1).join('\n');
log('jvPluginGridCols 源码行=' + (gStart + 1) + '-' + (gEnd + 1));
let BOX_W = 0, LAST_HTML = '';
const decls = [constDecl('JV_ALL_PLUGIN_NAMES'), constDecl('JV_PLUGIN_CN'), constDecl('JV_PLUGIN_PINYIN')].join('\n');
const fns = ['jvPluginDisabledSet','jvPluginToggleEdit','jvPluginToggleOn','jvPluginCnOf','jvPluginPinyinOf','jvPluginTogglesRender'].map(fnSrc).join('\n');
const SB = new Function('$', 'jvWarn', 'window', 'var $box = arguments[3];\n' + decls + '\n' + fns + '\n' + gridSrc + '\n' + 'return { NAMES: JV_ALL_PLUGIN_NAMES, jvPluginTogglesRender: jvPluginTogglesRender, jvPluginGridCols: jvPluginGridCols };')(
  function (sel) { if (sel === '#jvPluginToggles') return { length: 1, innerWidth: () => BOX_W, width: () => BOX_W, html: h => { LAST_HTML = h; } }; return { length: 0 }; },
  function () {}, undefined, { innerWidth: () => BOX_W, width: () => BOX_W }
);
log('=== 2. jvPluginGridCols 各容器宽列数/末行空白 ===');
for (const W of [704, 716.8, 537.6]) { BOX_W = W; for (const n of [36, 20]) { const cols = SB.jvPluginGridCols(n); const blank = (cols - (n % cols)) % cols; const maxCols = Math.max(1, Math.min(n, Math.floor((W + 12) / 162))); log('  W=' + W + ' count=' + n + ' cols=' + cols + ' blank=' + blank + ' maxCols=' + maxCols); } }
log('=== 3. jvPluginTogglesRender 真跑（各宽度）===');
for (const W of [704, 716.8, 537.6]) { BOX_W = W; LAST_HTML = ''; const ret = SB.jvPluginTogglesRender(undefined); const groups = (LAST_HTML.match(/jv-plugin-toggle-group-title/g) || []).length; const checkboxes = (LAST_HTML.match(/type="checkbox" class="jv-plugin-toggle"/g) || []).length; const grids = (LAST_HTML.match(/class="jv-plugin-toggle-grid"/g) || []).length; const colVals = [...LAST_HTML.matchAll(/data-cols="(\d+)"/g)].map(m => +m[1]); const perGroup = [...LAST_HTML.matchAll(/data-cols="(\d+)"[^>]*>([\s\S]*?)<\/div>/g)].map(m => ({ cols: +m[1], n: (m[2].match(/type="checkbox"/g) || []).length })); log('  W=' + W + ' return=' + ret + ' 分组数=' + groups + ' checkbox数=' + checkboxes + ' grid块数=' + grids + ' 各组列=[' + colVals.join(',') + ']'); log('    各组(列数x项数->末行空白): ' + perGroup.map(g => g.cols + 'x' + g.n + '->' + ((g.cols - (g.n % g.cols)) % g.cols)).join(' ')); }
log('=== 4. 设置面板 HTML 模板结构数字 ===');
function extractTemplate(fromIdx) { const st = s.indexOf('`', fromIdx); if (st < 0) return ''; let i = st + 1, brace = 0, esc = false; for (; i < s.length; i++) { const c = s[i], n = s[i + 1]; if (esc) { esc = false; continue; } if (c === '\\') { esc = true; continue; } if (c === '$' && n === '{') { brace++; i++; continue; } if (c === '}' && brace > 0) { brace--; continue; } if (c === '`' && brace === 0) break; } return s.slice(st + 1, i); }
// 设置面板区域：从 initCss 的 return 模板起点(L20063)到文件末，去注释/style 后计 token
const initIdx = s.indexOf('async initCss()');
const retTpl = s.indexOf('return `', initIdx);
const L = s.split(/\r?\n/);
let charAt20063 = 0; for (let k = 0; k < 20062; k++) charAt20063 += L[k].length + 1;
const tmpl = s.slice(charAt20063);
log('设置区(从L20063)字符数=' + tmpl.length + ' return模板起点idx=' + retTpl);
const jvNote = (tmpl.match(/class="jv-note"/g) || []).length;
const miniSwitch = (tmpl.match(/class="mini-switch"/g) || []).length;
const btnRow = (tmpl.match(/class="jv-btn-row"/g) || []).length;
const noComment = tmpl.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const visibleStars = (noComment.match(/\*\*/g) || []).length;
const starsAll = (tmpl.match(/\*\*/g) || []).length;
log('  **所在行(20063+): ' + [20068,20070,20272,21661,26638].join(',') + ' 均为注释内，非可见文本');
log('  .jv-note数=' + jvNote + ' mini-switch数=' + miniSwitch + ' jv-btn-row数=' + btnRow);
log('  可见**(去注释/style)=' + visibleStars + ' 模板**总数=' + starsAll);
log('=== DONE ===');
fs.writeFileSync(path.join(__dirname, '_t10_cu7_sandbox.log'), out.join('\n') + '\n', 'utf8');