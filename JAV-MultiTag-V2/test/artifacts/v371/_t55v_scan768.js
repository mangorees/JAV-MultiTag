// t55v_scan768.js — 只读扫描：找出能精确得到 innerWidth=768 的 CDP override width（含小数）。
// 不导航、不 fetch、不写站点；结束 clearDeviceMetricsOverride 并打印恢复后状态。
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
  const hits = [];
  for (let w = 613.6; w <= 615.6; w = Math.round((w + 0.05) * 100) / 100) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 640, deviceScaleFactor: 1, mobile: false });
    await sleep(220);
    const iw = await ev('innerWidth');
    if (iw === 768) hits.push(w);
  }
  console.log('EXACT768_WIDTHS=' + JSON.stringify(hits));
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);
  console.log('AFTER_CLEAR ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
  ws.close(); process.exit(0);
})().catch(e => { console.error('ERR ' + (e.stack || e).slice(0, 500)); process.exit(1); });