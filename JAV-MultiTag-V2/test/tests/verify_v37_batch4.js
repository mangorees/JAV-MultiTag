// V3.7.0 批4 门：G-03 一键体检快照 + G-05 详情页标签标题六态前缀
//
// 为什么有这道门：
//   1) 体检快照必须真的挂到日志面板按钮与 window，且四元头 / p50·p95 / 单飞计数齐全；
//   2) 标题前缀默认关、只在详情页生效、只改 document.title（零网络），关掉能还原原标题；
//   3) 设置项必须 UI / 回填 / change 落盘 / saveForm 收口，缺一环勾选就丢。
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

console.log('=== 1. 版本 ===');
ck(/@version\s+3\.7\.[01](?:-test\.\d+)?/.test(s.slice(0, 800)), '头部版本 3.7.0-test.N');
ck(/return "3\.7\.[01](?:-test\.\d+)?"/.test(s), '内部版本返回 test.N');

console.log('=== 2. G-03：体检快照 ===');
const pctSrc = slice('function jvDiagPct(sorted, q)', 'function jvDiagSnapshotText');
ck(pctSrc.length > 0, 'jvDiagPct 定义存在');
let pct = null;
try { pct = new Function(pctSrc + '\nreturn jvDiagPct;')(); } catch (e) { console.log('  loadErr=' + e.message); }
ck(!!pct, 'jvDiagPct 可独立执行');
if (pct) {
  ck(pct([1, 2, 3, 4, 5], 0.5) === 3, 'p50：5 个样本中位=3', String(pct([1, 2, 3, 4, 5], 0.5)));
  ck(pct([1, 2, 3, 4, 5], 0.95) === 5, 'p95：5 个样本=5', String(pct([1, 2, 3, 4, 5], 0.95)));
  ck(pct([7], 0.5) === 7 && pct([], 0.5) === 0, '单样本=自身，空集=0');
  ck(pct([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.95) === 10, 'p95：10 个样本=10');
}
const snap = slice('function jvDiagSnapshotText()', 'function jvDiagDownload()');
ck(/版本: /.test(snap) && /开发模式: /.test(snap) && /跨标签: /.test(snap) && /记录数: /.test(snap), '快照含四元头（版本/开发模式/跨标签/记录数）');
ck(/p50 \/ p95/.test(snap), '快照标题含 p50 / p95');
ck(/singleFlightSkip/.test(snap) && /单飞命中率/.test(snap), '快照含单飞计数与命中率');
ck(/jvDiagPct\(a, 0\.5\)/.test(snap) && /jvDiagPct\(a, 0\.95\)/.test(snap), '按分组算 p50/p95');
ck(/function jvDiagDownload\(\)/.test(s) && /\.txt/.test(slice('function jvDiagDownload()', 'function jvProfDevSet')), 'jvDiagDownload 导出 .txt');
ck(/window\.__jvDiagSnapshot = jvDiagSnapshotText/.test(s) && /window\.__jvDiagDownload = jvDiagDownload/.test(s), 'window 暴露 __jvDiagSnapshot/__jvDiagDownload');
ck(/diagBtn\.id = "jvDiagSnapBtn"/.test(s) && /diagBtn\.textContent = "体检快照"/.test(s), '日志面板有「体检快照」按钮');
ck(/jvProfInc\("doFilter\.singleFlightSkip", 1\)/.test(s), '单飞跳过分支递增 singleFlightSkip');
ck(/singleFlightSkip: 0/.test(s), 'prof 池初始化含 singleFlightSkip');

console.log('=== 3. G-05：详情页标题六态前缀 ===');
ck(/function jvTitleStateApply\(code, explicitStatus\)/.test(s), 'jvTitleStateApply 定义存在');
const title = slice('function jvTitleStateApply(code, explicitStatus)', 'window.__jvTitleStateApply = jvTitleStateApply');
ck(/window\.isDetailPage/.test(title) && /if \(!window\.isDetailPage\) return ""/.test(title), '仅详情页生效');
ck(/jvCfgTruthy\(sv\.showTitleStatePrefix\)/.test(title), '开关默认关：由 showTitleStatePrefix 决定');
ck(/document\.title = prefix \+ window\.__jvTitleStateBase/.test(title), '开启时设置标题前缀');
ck(/document\.title = window\.__jvTitleStateBase/.test(title), '关闭时还原原标题');
ck(/JV_STATE_ICONS\[st\]/.test(title) && /JV_STATE_LABELS\[st\]/.test(title), '前缀含六态图标+标签');
ck(!/GM_xmlhttpRequest|fetch\(|gmHttp/.test(title), '只改标题，零网络请求');
ck(/id="showTitleStatePrefix"/.test(s), '设置面板有 #showTitleStatePrefix 复选框');
ck(/\$\("#showTitleStatePrefix"\)\.prop\("checked", jvCfgTruthy\(settingObj\.showTitleStatePrefix\)\)/.test(s), '设置回填读 showTitleStatePrefix');
ck(/\$\("#showTitleStatePrefix"\)\.on\("change"/.test(s) && /saveSettingItem\("showTitleStatePrefix"/.test(s), 'change 落盘 showTitleStatePrefix');
ck(/settingObj\.showTitleStatePrefix = \$\("#showTitleStatePrefix"\)\.is\(":checked"\) \? YES : NO/.test(s), 'saveForm 收口 showTitleStatePrefix');
ck(/jvTitleStateApply\(window\.__jvDetailCarNum \|\| ""\)/.test(s), 'refresh 后按详情页番号补刷标题');
ck(/jvTitleStateApply\(carNum2, car && car\.status/.test(s), 'showStatus 拿到状态后刷新标题');

console.log('\n=== RESULT ===\npass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
