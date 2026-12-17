// V3.7.0 批8 门：A-09 多连接 + 入库筛选（结构断言 + 纯函数独立执行）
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

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0 或 3.7.0-test.N');
ck(/return "3\.7\.[01](-test\.\d+)?"/.test(s), '内部版本返回 3.7.0 或 test.N');

console.log('=== 2. 多连接模型（纯函数）===');
const helper = fnSrc('jvEmbyNormUrl') + '\n' + fnSrc('jvEmbyConnList') + '\n' + fnSrc('jvEmbyConnRoots') + '\n' + fnSrc('jvEmbyCfg');
let M = null;
try { M = new Function(helper + '\nreturn { list: jvEmbyConnList, roots: jvEmbyConnRoots, cfg: jvEmbyCfg };')(); } catch (e) { console.log('  loadErr ' + e.message); }
ck(!!M, '多连接函数块可独立执行');
if (M) {
  ck(M.list({}).length === 1 && M.list({}).length === 1, '未配置多连接 → 回退单连接一条');
  const one = M.list({})[0];
  ck(one.root === 'http://127.0.0.1:8096' && one.seg === '/emby/Items' && one.apiKey === '', '回退默认值不变');
  ck(M.cfg({ serverUrl: 'http://x:1', apiKey: 'K' }).root === 'http://x:1' && M.cfg({ serverUrl: 'http://x:1', apiKey: 'K' }).apiKey === 'K', '旧三键行为不变');
  ck(M.cfg({ embyApiPath: '/Items' }).seg === '/Items', '旧 embyApiPath 生效');
  const mc = { mediaConnections: [
    { name: '家', root: 'http://192.168.1.10:8096', apiKey: 'A', apiPath: '/emby/Items', enabled: true },
    { name: '公司', root: 'http://10.0.0.2:8096', apiKey: 'B', apiPath: '/Items', enabled: true },
    { name: '关', root: 'http://bad:8096', enabled: false }
  ] };
  const L = M.list(mc);
  ck(L.length === 2, '两条启用连接，禁用连接被跳过', 'len=' + L.length);
  ck(L[0].root === 'http://192.168.1.10:8096' && L[1].root === 'http://10.0.0.2:8096', '按顺序保留各连接地址');
  ck(L[0].apiKey === 'A' && L[1].apiKey === 'B', '各连接独立密钥');
  ck(L[1].seg === '/Items' && L[0].seg === '/emby/Items', '各连接独立 API 路径');
  ck(M.cfg(mc).root === 'http://192.168.1.10:8096', 'jvEmbyCfg 仍返回首连接三键形状');
  ck(M.roots(mc) === 'http://192.168.1.10:8096,http://10.0.0.2:8096', 'roots 串包含全部连接');
  ck(M.list({ mediaConnections: [{ name: 'x', root: '', enabled: true }] })[0].root === 'http://127.0.0.1:8096', '空地址连接被跳过并回退默认');
  ck(M.list({ mediaConnections: [] }).length === 1, '空数组回退单连接');
}

console.log('=== 3. 消费点：多连接逐个尝试 ===');
ck(/jvEmbyConnList\(settings\)/.test(s) && s.split('jvEmbyConnList(').length - 1 >= 3, 'jvEmbyConnList 被多消费点使用');
ck(/if \(jvEmbyHitFor\(c, resp\)\) return true;/.test(s), 'jvCheckEmby 命中即返回、未命中继续下一连接');
ck(/if \(!it\) continue;/.test(s), 'jvCheckEmbyItemRaw 未命中继续下一连接');
ck(/connName: cfg\.name/.test(s), '命中明细带连接名');
ck(/keyCfg = \{ root: cfg\.root \+ "\|" \+ jvEmbyConnRoots\(settings\) \}/.test(s), '单飞 key 含全部连接根');
ck(/for \(let ci = 0; ci < conns\.length; ci\+\+\)/.test(s), '全库同步逐连接合并');
ck(/if \(!merged\.has\(k\)\) merged\.set\(k, v\)/.test(s), '全库合并按归一 key 去重');

console.log('=== 4. 设置面板：多连接 + 入库筛选 ===');
ck(s.indexOf('id="embyConnections"') >= 0, '面板有 #embyConnections');
ck(s.indexOf('id="embyLibFilter"') >= 0, '面板有 #embyLibFilter');
ck(s.indexOf('<option value="in">仅显示已入库</option>') >= 0 && s.indexOf('<option value="out">仅显示未入库</option>') >= 0, '入库筛选两选项');
ck(/\$\("#embyConnections"\)\.val\(lines\.join\("\\n"\)\)/.test(s), 'loadForm 回填多连接文本');
ck(/settingObj\.mediaConnections = out/.test(s) && /delete settingObj\.mediaConnections/.test(s), 'saveForm 解析多连接、留空删除回退旧行为');
ck(/settingObj\.embyLibFilter = /.test(s), 'saveForm 收口 embyLibFilter');
ck(/out\.length >= 8/.test(s), '多连接上限 8 条');
ck(/if \(so\.enableEmbyHighlight !== YES && !so\.embyLibFilter\) return;/.test(s), '仅开入库筛选也能触发查重批处理');

console.log('=== 5. 入库筛选纯函数 ===');
const lf = fnSrc('jvEmbyApplyLibFilter');
let F = null;
try { F = new Function('window', lf + '\nreturn jvEmbyApplyLibFilter;')({ __jvCarCode: { key: (x) => String(x).toLowerCase() } }); } catch (e) { console.log('  loadErr ' + e.message); }
ck(!!F, 'jvEmbyApplyLibFilter 可独立执行');
function el() {
  const at = {}, st = { display: '' };
  return { style: st, getAttribute: k => (k in at ? at[k] : null), setAttribute: (k, v) => { at[k] = String(v); }, removeAttribute: k => { delete at[k]; }, _st: st };
}
if (F) {
  const hitSet = new Set(['abp-123']);
  const ps = [{ el: el(), code: 'ABP-123' }, { el: el(), code: 'XYZ-456' }];
  let r = F(ps, hitSet, 'in');
  ck(r.hidden === 1 && ps[1].el.style.display === 'none' && ps[0].el.style.display !== 'none', '仅显示已入库：未命中卡片被隐藏');
  r = F(ps, hitSet, 'out');
  ck(ps[0].el.style.display === 'none' && ps[1].el.style.display !== 'none', '仅显示未入库：命中卡片被隐藏、另一张恢复');
  r = F(ps, hitSet, '');
  ck(ps[0].el.style.display === '' && !ps[0].el.getAttribute('data-jv-emby-hidden'), '取消筛选：恢复全部隐藏卡片');
  ck(ps[1].el.style.display === '', '未隐藏卡片保持显示');
  r = F(ps, null, 'in');
  ck(r.hidden === 0, '无命中集不隐藏任何卡片');
  ck(F([], hitSet, 'in').hidden === 0, '空数组安全');
}

function report() {
  ck(pass > 0 && fail === 0, '本门无 FAIL', 'pass=' + pass + ' fail=' + fail);
  console.log('TOTAL pass=' + pass + ' fail=' + fail);
  process.exitCode = fail ? 1 : 0;
}
report();
