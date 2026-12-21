// t55v_run.js — t55 独立复核：CDP 只读三档测量 + 同视口截图（改后 / 改前等效=临时隐藏两个新增项）。
// 不导航、不 fetch、不写站点、不改源码；结束清 Emulation override + 关弹窗 + 恢复窗口。
const fs = require('fs');
const PORT = 9411;
const DIR = 'JAV-MultiTag-V2/test/artifacts/v371/';
const MEASURE = fs.readFileSync(DIR + '_t55v_measure_expr.js', 'utf8');
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabId = null;
async function ev(e) {
  const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true });
  if (r.result && r.result.exceptionDetails) throw new Error('EVAL_ERR ' + JSON.stringify(r.result.exceptionDetails).slice(0, 240));
  return r.result && r.result.result ? r.result.result.value : null;
}
async function shot(file, timeoutMs) {
  const out = await Promise.race([send('Page.captureScreenshot', { format: 'png', fromSurface: true }), sleep(timeoutMs).then(() => null)]);
  if (out && out.result && out.result.data) { fs.writeFileSync(file, Buffer.from(out.result.data, 'base64')); console.log('SHOT ' + file + ' bytes=' + out.result.data.length); return true; }
  console.log('SHOT_TIMEOUT ' + file); return false;
}
async function closeDlg() { await ev("(function(){var c=document.querySelectorAll('.layui-layer-close');for(var i=0;i<c.length;i++)c[i].click();return c.length;})()"); await sleep(500); }
async function restore() {
  try { await closeDlg(); } catch (e) { console.log('restore close err ' + e.message); }
  try { await send('Emulation.clearDeviceMetricsOverride'); } catch (e) {}
  await sleep(600);
  try { const w = await send('Browser.getWindowForTarget', { targetId: tabId }); const wid = w.result.windowId;
        await send('Browser.setWindowBounds', { windowId: wid, bounds: { windowState: 'maximized' } }); await sleep(1200);
        console.log('BOUNDS ' + JSON.stringify((await send('Browser.getWindowBounds', { windowId: wid })).result.bounds));
        console.log('FINAL ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\'.jv-setting-root\').length,layers:document.querySelectorAll(\'.layui-layer\').length})'));
  } catch (e) { console.log('restore err ' + e.message); }
}
const HARD = setTimeout(() => { console.log('HARD_TIMEOUT'); process.exit(2); }, 480000);
(async () => {
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const t = l.find(x => x.type === 'page' && x.url.includes('javdb.com'));
  if (!t) throw new Error('no javdb tab');
  tabId = t.id;
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send('Runtime.enable');
  console.log('PRE ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\'.jv-setting-root\').length})'));
  const tiers = [[1024, 1280, '1280'], [819, 1024, '1024'], [614, 767, '767'], [615, 769, '769']];
  for (const [ew, cssW, tag] of tiers) {
    try {
      await send('Emulation.setDeviceMetricsOverride', { width: ew, height: 640, deviceScaleFactor: 1, mobile: false });
      await sleep(900);
      const iw = await ev('innerWidth');
      console.log('TIER ' + tag + ' override=' + ew + ' iw=' + iw);
      if (iw !== cssW) { console.log('SKIP ' + tag + ' iw mismatch expected ' + cssW); await send('Emulation.clearDeviceMetricsOverride'); await sleep(300); continue; }
      await closeDlg();
      await ev("document.querySelector('#setting-btn').click()");
      await sleep(1800);
      const roots = await ev('document.querySelectorAll(\'.jv-setting-root\').length');
      if (roots !== 1) { console.log('ROOTS_BAD ' + tag + '=' + roots); await closeDlg(); await send('Emulation.clearDeviceMetricsOverride'); await sleep(300); continue; }
      await ev("(function(){var e=document.querySelector('.jv-setting-root .side-menu-item[data-panel=task-panel]'); if(e) e.click();})()");
      await sleep(900);
      const m = await ev(MEASURE);
      fs.writeFileSync(DIR + 't55v_measure_' + tag + '.json', m);
      console.log('MEASURE ' + tag + ' ' + m);
      await shot(DIR + 't55v_task_' + tag + '.png', 45000);
      await ev("(function(){var a=document.querySelector('#enable115PersistCache'),b=document.querySelector('#jv115PersistClearBtn');var i1=a.closest('.setting-item'),i2=b.closest('.setting-item');window.__t55d1=i1.style.display;window.__t55d2=i2.style.display;i1.style.display='none';i2.style.display='none';var s=document.querySelector('#jvSettingScroll');s.scrollTop=0;})()");
      await sleep(700);
      await shot(DIR + 't55v_task_' + tag + '_before.png', 45000);
      await ev("(function(){var a=document.querySelector('#enable115PersistCache'),b=document.querySelector('#jv115PersistClearBtn');a.closest('.setting-item').style.display=window.__t55d1||'';b.closest('.setting-item').style.display=window.__t55d2||'';})()");
      await sleep(400);
      await closeDlg();
      await send('Emulation.clearDeviceMetricsOverride');
      await sleep(400);
    } catch (e) { console.log('TIER_ERR ' + tag + ' ' + e.message); try { await send('Emulation.clearDeviceMetricsOverride'); } catch (e2) {} }
  }
  await restore();
  clearTimeout(HARD);
  ws.close(); process.exit(0);
})().catch(async e => { console.log('FATAL ' + (e.stack || e).slice(0, 400)); try { await restore(); } catch (e2) {} process.exit(1); });