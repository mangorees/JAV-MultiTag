// t55v_dsf.js — 只读：验证用 deviceScaleFactor 补偿页面 80% 缩放，能否精确取到 CSS 768/1024/1280 档。
// 不导航、不 fetch、不写站点；结束 clearDeviceMetricsOverride。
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
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : null; };
  for (const [w, dsf] of [[768, 1.25], [1024, 1.25], [1280, 1.25], [768, 1.2], [768, 1.3], [768, 1]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 640, deviceScaleFactor: dsf, mobile: false });
    await sleep(500);
    console.log('W=' + w + ' dsf=' + dsf + ' -> ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);
  console.log('AFTER_CLEAR ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
  ws.close(); process.exit(0);
})().catch(e => { console.error('ERR ' + (e.stack || e).slice(0, 400)); process.exit(1); });