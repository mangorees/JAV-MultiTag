// t55v_768.js — 取 C-U4 缺失的精确 768 CSS 档：CDP override 在 80% 缩放下量化不到 768（614.4→767、615→769），
// 改用真实窗口尺寸（Brower.setWindowBounds）二分搜索使 innerWidth 恰为 768；只读、不导航、不写站点；末了恢复 maximized。
const fs = require('fs');
const PORT = 9411; const DIR = 'JAV-MultiTag-V2/test/artifacts/v371/';
const MEASURE = fs.readFileSync(DIR + '_t55v_measure_expr.js', 'utf8');
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabId = null;
async function ev(e) { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result && r.result.exceptionDetails) throw new Error('EVAL_ERR ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : null; }
async function shot(file, ms) { const o = await Promise.race([send('Page.captureScreenshot', { format: 'png', fromSurface: true }), sleep(ms).then(() => null)]); if (o && o.result && o.result.data) { fs.writeFileSync(file, Buffer.from(o.result.data, 'base64')); console.log('SHOT ' + file + ' bytes=' + o.result.data.length); return true; } console.log('SHOT_TIMEOUT ' + file); return false; }
async function closeDlg() { await ev("(function(){var c=document.querySelectorAll('.layui-layer-close');for(var i=0;i<c.length;i++)c[i].click();})()"); await sleep(500); }
const HARD = setTimeout(() => { console.log('HARD_TIMEOUT'); process.exit(2); }, 300000);
(async () => {
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const t = l.find(x => x.type === 'page' && x.url.includes('javdb.com'));
  if (!t) throw new Error('no javdb tab');
  tabId = t.id;
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send('Runtime.enable');
  const w = await send('Browser.getWindowForTarget', { targetId: tabId });
  const wid = w.result.windowId;
  const orig = (await send('Browser.getWindowBounds', { windowId: wid })).result.bounds;
  console.log('ORIG_BOUNDS ' + JSON.stringify(orig));
  const H = 900;
  let found = null, tried = [];
  for (let width = 700; width <= 820; width += 1) {
    await send('Browser.setWindowBounds', { windowId: wid, bounds: { left: 0, top: 0, width: width, height: H, windowState: 'normal' } });
    await sleep(120);
    const iw = await ev('innerWidth');
    tried.push(width + '->' + iw);
    if (iw === 768) { found = width; break; }
  }
  console.log('TRIED ' + tried.join(' '));
  console.log('FOUND_WIDTH ' + found);
  if (found) {
    await send('Browser.setWindowBounds', { windowId: wid, bounds: { left: 0, top: 0, width: found, height: H, windowState: 'normal' } });
    await sleep(700);
    console.log('IW_AT_TARGET ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
    await closeDlg();
    await ev("document.querySelector('#setting-btn').click()");
    await sleep(1800);
    console.log('ROOTS ' + await ev('document.querySelectorAll(\'.jv-setting-root\').length'));
    await ev("(function(){var e=document.querySelector('.jv-setting-root .side-menu-item[data-panel=task-panel]'); if(e) e.click();})()");
    await sleep(900);
    const m = await ev(MEASURE);
    fs.writeFileSync(DIR + 't55v_measure_768.json', m);
    console.log('MEASURE_768 ' + m);
    await shot(DIR + 't55v_task_768.png', 45000);
    await ev("(function(){var a=document.querySelector('#enable115PersistCache'),b=document.querySelector('#jv115PersistClearBtn');var i1=a.closest('.setting-item'),i2=b.closest('.setting-item');window.__t55d1=i1.style.display;window.__t55d2=i2.style.display;i1.style.display='none';i2.style.display='none';document.querySelector('#jvSettingScroll').scrollTop=0;})()");
    await sleep(700);
    await shot(DIR + 't55v_task_768_before.png', 45000);
    await ev("(function(){var a=document.querySelector('#enable115PersistCache'),b=document.querySelector('#jv115PersistClearBtn');a.closest('.setting-item').style.display=window.__t55d1||'';b.closest('.setting-item').style.display=window.__t55d2||'';})()");
    await sleep(300);
    await closeDlg();
  }
  await send('Browser.setWindowBounds', { windowId: wid, bounds: { windowState: 'maximized' } });
  await sleep(1200);
  console.log('FINAL_BOUNDS ' + JSON.stringify((await send('Browser.getWindowBounds', { windowId: wid })).result.bounds));
  console.log('FINAL ' + await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\'.jv-setting-root\').length,layers:document.querySelectorAll(\'.layui-layer\').length})'));
  clearTimeout(HARD); ws.close(); process.exit(0);
})().catch(e => { console.log('FATAL ' + (e.stack || e).slice(0, 400)); process.exit(1); });