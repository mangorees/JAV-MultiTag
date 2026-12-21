// t55 真机只读 CDP 探针：复用已打开的 Chrome 9411 标签页，不导航、不 fetch、不写站点。
// 用法: node _t55_cdp.js list | eval <urlSubstr> <exprFile> | shot <urlSubstr> <out.png> [w h] | vp <urlSubstr> <w> <h> <exprFile>
const fs = require('fs');
const PORT = 9411;
const mode = process.argv[2] || 'list';
async function list() { const r = await fetch('http://127.0.0.1:' + PORT + '/json/list'); return await r.json(); }
let id = 0, pending = new Map(); let ws = null;
function send(method, params) { return new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); }); }
async function connect(sub) {
  const l = await list();
  const t = l.find(x => x.type === 'page' && x.url.includes(sub));
  if (!t) throw new Error('no tab matching ' + sub);
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws error')); });
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await send('Runtime.enable');
  return t;
}
async function evalFile(file) {
  const expr = fs.readFileSync(file, 'utf8');
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
  if (r.result && r.result.exceptionDetails) { const ex = r.result.exceptionDetails; return { __err: String(((ex.exception || {}).description) || ex.text).slice(0, 600) }; }
  const a = r.result && r.result.result; return a ? a.value : undefined;
}
(async () => {
  if (mode === 'list') { console.log(JSON.stringify((await list()).filter(x => x.type === 'page').map(x => ({ id: x.id.slice(0,8), title: x.title, url: x.url })), null, 1)); return; }
  const sub = process.argv[3];
  const t = await connect(sub);
  console.log('TAB ' + t.url);
  if (mode === 'eval') { const v = await evalFile(process.argv[4]); console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 1)); }
  else if (mode === 'vp') {
    const w = Number(process.argv[4]), h = Number(process.argv[5]);
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await new Promise(r => setTimeout(r, 800));
    const v = await evalFile(process.argv[6]); console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 1));
    await send('Emulation.clearDeviceMetricsOverride');
  }
  else if (mode === 'shot') {
    if (process.argv[5] && process.argv[5] !== '-') { await send('Emulation.setDeviceMetricsOverride', { width: Number(process.argv[5]), height: Number(process.argv[6]), deviceScaleFactor: 1, mobile: false }); await new Promise(r => setTimeout(r, 600)); }
    const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    if (!r.result || !r.result.data) throw new Error('no screenshot ' + JSON.stringify(r).slice(0,300));
    fs.writeFileSync(process.argv[4], Buffer.from(r.result.data, 'base64'));
    console.log('SHOT ' + process.argv[4] + ' ' + Buffer.from(r.result.data, 'base64').length + ' bytes');
    await send('Emulation.clearDeviceMetricsOverride');
  }
  ws.close();
})().catch(e => { console.error('ERR ' + e.stack.slice(0, 800)); process.exit(1); });
