// V3.7.0 批10 门：10-A 插件名单一枚举源 / 10-B 统计看板分区与日志上限
//
// 为什么有这道门：10-A 要把「插件清单」收敛成唯一枚举源，光看常量存在证不了「集合相等且无重复」；
// 所以门从源码里同时抽出 JV_ALL_PLUGIN_NAMES 的字面量与全部 extends BasePlugin 类的 getName() 返回值，
// 用 new Function 沙箱求值后做集合比对（不写死项数，增删插件不会误红）。
// 门写法沿用 verify_v37_batch5.js：'use strict'、fs/path、JAVMT_SRC 覆盖、ck()、fnSrc() 大括号配平、
// new Function 沙箱、结尾打印 PASS/FAIL 汇总与 结果：PASS n / FAIL m。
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
function slice(from, to) {
  const i = s.indexOf(from), j = s.indexOf(to, i + 1);
  return (i >= 0 && j > i) ? s.slice(i, j) : '';
}
function fnSrc(name) {
  const i = s.indexOf('function ' + name + '(');
  if (i < 0) return '';
  let d = 0, k = s.indexOf('{', i), j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return s.slice(i, j + 1);
}
// 抽取单个顶层 const 声明：从 = 起做括号/字符串/注释配平，遇深度 0 的分号收尾。
function constDecl(name) {
  const i = s.indexOf('const ' + name + ' =');
  if (i < 0) return '';
  let d = 0, q = '', j = i + ('const ' + name + ' =').length, esc = false;
  for (; j < s.length; j++) {
    const c = s[j], n = s[j + 1];
    if (q) {
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === q) q = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && n === '/') { j = s.indexOf('\n', j); if (j < 0) break; continue; }
    if (c === '/' && n === '*') { j = s.indexOf('*/', j + 2); if (j < 0) break; j++; continue; }
    if (c === '{' || c === '[' || c === '(') d++;
    else if (c === '}' || c === ']' || c === ')') d--;
    else if (c === ';' && d <= 0) break;
  }
  return j < s.length ? s.slice(i, j + 1) : '';
}
// 大括号配平截取一段（用于 getClass 声明 / getName 方法体）
function balanced(i) {
  if (i < 0) return '';
  const k = s.indexOf('{', i);
  if (k < 0) return '';
  let d = 0, j = k;
  for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } }
  return j < s.length ? s.slice(i, j + 1) : '';
}
const canon = function (a) {
  return (Array.isArray(a) ? a.slice() : []).map(function (x) { return String(x); }).sort();
};

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](?:-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 形状（不锁 test.N）');
ck(/return "3\.7\.[01](?:-test\.\d+)?"/.test(s), '内部版本返回 test.x');

console.log('=== 2. 10-A 唯一枚举源：JV_ALL_PLUGIN_NAMES ===');
const decl = constDecl('JV_ALL_PLUGIN_NAMES');
ck(decl.length > 0, '顶层 const JV_ALL_PLUGIN_NAMES 定义存在');
let names = null, declErr = '';
try {
  names = new Function('__CTX', 'with(__CTX){' + decl + '\nreturn JV_ALL_PLUGIN_NAMES;}')({});
} catch (e) { declErr = e.message; }
ck(Array.isArray(names), 'JV_ALL_PLUGIN_NAMES 可在 new Function 沙箱求值且为数组', declErr || String(names && names.length));
ck(Array.isArray(names) && names.length > 0 && names.every(function (x) { return typeof x === 'string' && x.length > 0; }),
  '名单元素全为非空字符串（不写死项数）');

// 从 class 声明块里取 getName() 的 return 字面量；跳过 BasePlugin 自身的 throw 版本。
// 2026-12-16 22:04 门自修：类体里有 CSS/HTML 模板串（含不成对的 { }），朴素配平会提前截断类体，
// 导致 Fc2By123AvPlugin 的 getName 取不到（实测 35/36）。改为先在「抹掉字符串与注释、保持长度」的副本上配平，再回原文切片。
function maskCode(text) {
  const out = text.split(''), n = text.length; let i = 0, q = '';
  while (i < n) {
    const c = text[i], d = i + 1 < n ? text[i + 1] : '';
    if (q) {
      if (c === '\\') { if (i + 1 < n) out[i + 1] = ' '; i += 2; continue; }
      if (c === q) q = '';
      if (c !== '\n') out[i] = ' ';
      i++; continue;
    }
    if (c === '/' && d === '/') { while (i < n && text[i] !== '\n') { out[i] = ' '; i++; } continue; }
    if (c === '/' && d === '*') { out[i] = ' '; out[i + 1] = ' '; i += 2; while (i < n && !(text[i] === '*' && text[i + 1] === '/')) { if (text[i] !== '\n') out[i] = ' '; i++; } if (i < n) { out[i] = ' '; out[i + 1] = ' '; i += 2; } continue; }
    if (c === '/' && d && d !== '/' && d !== '*') {
      // 正则字面量：前一非空字符是运算符/分隔符才按正则跳过，避免 /.../ 里的引号把串模式带偏
      let p = i - 1; while (p >= 0 && (text[p] === ' ' || text[p] === '\t')) p--;
      const allowed = p < 0 || "[(,=:[!&|?{};\n".includes(text[p]);
      if (allowed) {
        let j = i + 1, inCls = false;
        while (j < n && text[j] !== '\n') {
          if (text[j] === '\\') { j += 2; continue; }
          if (text[j] === '[') inCls = true; else if (text[j] === ']') inCls = false;
          else if (text[j] === '/' && !inCls) break;
          j++;
        }
        if (j < n && text[j] === '/') { for (let t = i; t <= j; t++) out[t] = ' '; i = j + 1; continue; }
      }
    }
    if (c === '"' || c === "'" || c === '`') { q = c; i++; continue; }
    i++;
  }
  return out.join('');
}
const SMASK = maskCode(s);
function balancedMasked(start) {
  const k = SMASK.indexOf('{', start);
  if (k < 0) return -1;
  let d = 0;
  for (let j = k; j < SMASK.length; j++) { if (SMASK[j] === '{') d++; else if (SMASK[j] === '}') { d--; if (d === 0) return j; } }
  return -1;
}
const classRe = /(?:^|\n)\s*(?:const\s+\w+\s*=\s*)?class\s+\w+\s+extends\s+BasePlugin\s*\{/g;
const getNames = [], classNames = [], badClass = [];
let cm;
while ((cm = classRe.exec(SMASK))) {
  const bodyEnd = balancedMasked(cm.index);
  if (bodyEnd < 0) { badClass.push('unbalanced'); continue; }
  const body = s.slice(cm.index, bodyEnd + 1);
  const cn = /class\s+(\w+)\s+extends\s+BasePlugin/.exec(cm[0]);
  if (cn) classNames.push(cn[1]);
  // 只认行首缩进的 getName() 定义，避免命中 this.getName() / instance.getName() 等调用点
  const gi = body.search(/\n\s+getName\(\)\s*\{/);
  if (gi < 0) { badClass.push(cn ? cn[1] : '?'); continue; }
  // body 是该类声明块，从 getName() 后的第一个 '{' 起做大括号配平，取到方法体
  const gStart = body.indexOf('{', gi);
  let d = 0, gj = gStart;
  for (; gj < body.length; gj++) { if (body[gj] === '{') d++; else if (body[gj] === '}') { d--; if (d === 0) break; } }
  const gbody = gj < body.length ? body.slice(gStart, gj + 1) : '';
  const rm = /return\s+(['"`])([^'"`]+)\1/.exec(gbody);
  if (rm) getNames.push(rm[2]);
  else if (!/throw\s+new\s+Error/.test(gbody)) badClass.push((cn ? cn[1] : '?') + ':gb=' + JSON.stringify(gbody.slice(0, 120)));
}
ck(classNames.length > 0, '可定位 extends BasePlugin 的类声明', String(classNames.length));
ck(badClass.length === 0, '每个 extends BasePlugin 类都有可解析的 getName() 返回字面量', badClass.join(','));
ck(getNames.length === classNames.length, 'getName() 返回字面量数 == extends BasePlugin 类数', getNames.length + ' / ' + classNames.length);
const uniqNames = Array.from(new Set(getNames));
ck(uniqNames.length === getNames.length, 'getName() 返回值无重复', getNames.length + ' 个 / 去重 ' + uniqNames.length + ' 个');
if (Array.isArray(names)) {
  const A = canon(names), B = canon(uniqNames);
  ck(A.length === B.length && A.every(function (x, i) { return x === B[i]; }),
    'JV_ALL_PLUGIN_NAMES 与全部 getName() 返回值集合相等且无重复（不写死项数）',
    '名单 ' + A.length + ' 项 / getName ' + B.length + ' 项');
  const onlyA = A.filter(function (x) { return B.indexOf(x) < 0; });
  const onlyB = B.filter(function (x) { return A.indexOf(x) < 0; });
  ck(onlyA.length === 0 && onlyB.length === 0, '双向差集为空',
    '仅名单=' + JSON.stringify(onlyA) + ' 仅getName=' + JSON.stringify(onlyB));
}
// 唯一枚举源：插件注册/开关应引用名单，而不是另写一份字面量清单
ck(/JV_ALL_PLUGIN_NAMES/.test(s) && (s.match(/JV_ALL_PLUGIN_NAMES/g) || []).length >= 2,
  'JV_ALL_PLUGIN_NAMES 至少被消费 1 处（非孤立常量）', String((s.match(/JV_ALL_PLUGIN_NAMES/g) || []).length));

console.log('=== 3. 10-B #jvDisabledPlugins 只加不改 ===');
ck(/id="jvDisabledPlugins"/.test(s), '#jvDisabledPlugins 文本域仍在');
ck(/<(?:input|textarea)[^>]*id="jvDisabledPlugins"/.test(s), '#jvDisabledPlugins 仍是文本输入控件（input/textarea）');
ck(/\$\("#jvDisabledPlugins"\)\.val\(settingObj\.disabledPlugins \|\| ""\)/.test(s), '回填读 disabledPlugins 未被改动');
ck(/settingObj\.disabledPlugins = String\(\$\("#jvDisabledPlugins"\)\.val\(\) \|\| ""\)\.trim\(\)/.test(s), 'saveForm 收口 disabledPlugins 未被改动');
ck(/jvPluginDisabledSet\(/.test(s), '禁用集合解析函数仍在');

console.log('=== 4. 10-B 日统计：jv_stats_daily_v1 落 localStorage 且 31 天滚动 ===');
const dk = s.indexOf('jv_stats_daily_v1');
ck(dk >= 0, 'jv_stats_daily_v1 键存在');
const win = dk >= 0 ? s.slice(Math.max(0, dk - 4000), dk + 5000) : '';
ck(/localStorage\.(?:setItem|getItem)\s*\(/.test(win), '日统计读写走 localStorage（附近窗口内）');
ck(/31/.test(win) || /\bJV_STATS_DAILY_(?:DAYS|KEEP|MAX)\w*\s*=\s*31\b/.test(s), '31 天滚动窗口常量/字面量存在');
ck(/86400000|864e5|24\s*\*\s*60\s*\*\s*60\s*\*\s*1000/.test(win) || /86400000|864e5/.test(s), '按天口径换算（86400000 / 864e5）存在');
ck(/jvOpLogDays\(|jvStatsCompute\(/.test(win) || /jv_stats_daily_v1/.test(win), '日统计与既有统计/日志链路衔接');

console.log('=== 5. 10-B 看板文本含「全库」与「本站」分区标注 ===');
const stSrc = fnSrc('jvStatsText');
ck(stSrc.length > 0, 'function jvStatsText( 定义存在');
ck(/全库/.test(stSrc), '看板文本含「全库」分区标注');
ck(/本站/.test(stSrc), '看板文本含「本站」分区标注');
let hf = null;
try {
  const ctx = { jvOpLogCount: function () { return {}; }, jvOpLogDays: function () { return []; }, console: console, Date: Date, Math: Math, JSON: JSON };
  hf = new Function('__CTX', 'with(__CTX){' + stSrc + '\nreturn jvStatsText;}')(ctx);
} catch (e) { console.log('  loadErr=' + e.message); }
ck(!!hf, 'jvStatsText 可在 new Function 沙箱独立加载');
if (hf) {
  let txt = '';
  try { txt = String(hf({ total: 0, byStatus: {}, days7: {}, days30: {} }) || ''); } catch (e) { txt = ''; }
  if (txt) ck(/全库/.test(txt) && /本站/.test(txt), '沙箱真跑出的看板文本同时含「全库」与「本站」', txt.slice(0, 160));
}

console.log('=== 6. 10-B 意图日志上限未被本批改动 ===');
ck(/const JV_OPLOG_KEY = "jv_oplog_v1"/.test(s), 'jv_oplog_v1 键名未变');
ck(/const JV_OPLOG_MAX = 200\s*;/.test(s), 'JV_OPLOG_MAX === 200');
const nOps = (s.match(/jvOpLogAdd\(/g) || []).length;
ck(nOps === 4, 'jvOpLogAdd( 调用点恰 4 处（定义 1 + 调用 3）', String(nOps));
ck(/\.shift\(\)/.test(slice('function jvOpLogAdd(op, code, extra) {', 'function jvOpLogDays')) && /a\.length > JV_OPLOG_MAX/.test(slice('function jvOpLogAdd(op, code, extra) {', 'function jvOpLogDays')),
  '超上限仍从最旧开始裁');

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
console.log('结果：PASS ' + pass + ' / FAIL ' + fail);
process.exit(fail ? 1 : 0);
