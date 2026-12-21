// t55v_calib.js — 只读校准：探明 CDP override width → innerWidth 映射（含能否取到精确 768 档）与当前现场状态。
// 不导航、不 fetch、不写站点；结束时 clearDeviceMetricsOverride。
const PORT = 9411; let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const t = l.find(x => x.type === 'page' && x.url.includes('javdb.com'));
  if (!t) throw new Error('no javdb tab');
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send('Runtime.enable');
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.result && r.result.exceptionDetails) throw new Error('EVAL_ERR ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : null; };
  const state = await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\'.jv-setting-root\').length,layers:document.querySelectorAll(\'.layui-layer\').length,zoom:(window.devicePixelRatio||0),ua: navigator.userAgent.slice(0,60)})');
  console.log('STATE ' + state);
  for (const w of [1024, 819, 615, 614, 614.4, 616]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 640, deviceScaleFactor: 1, mobile: false });
    await sleep(500);
    const s = await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,docW:document.documentElement.scrollWidth})');
    console.log('OVERRIDE ' + w + ' -> ' + s);
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);
  console.log('AFTER_CLEAR ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
  ws.close(); process.exit(0);
})().catch(e => { console.error('ERR ' + (e.stack || e).slice(0, 500)); process.exit(1); });