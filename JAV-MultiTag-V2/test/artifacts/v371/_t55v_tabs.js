const fs = require("fs");
const PORT = 9411; const DIR = "JAV-MultiTag-V2/test/artifacts/v371/";
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabId = null;
async function ev(e) { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result && r.result.exceptionDetails) throw new Error("EVAL_ERR " + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : null; }
async function shot(file, ms) { const o = await Promise.race([send("Page.captureScreenshot", { format: "png", fromSurface: true }), sleep(ms).then(() => null)]); if (o && o.result && o.result.data) { fs.writeFileSync(file, Buffer.from(o.result.data, "base64")); console.log("SHOT " + file + " bytes=" + o.result.data.length); return true; } console.log("SHOT_TIMEOUT " + file); return false; }
async function closeDlg() { await ev("(function(){var c=document.querySelectorAll(\".layui-layer-close\");for(var i=0;i<c.length;i++)c[i].click();})()"); await sleep(500); }
const HARD = setTimeout(() => { console.log("HARD_TIMEOUT"); process.exit(2); }, 300000);
const PANELS = [["backup-panel","backup"],["base-panel","base"],["filter-panel","filter"],["hotkey-panel","hotkey"],["cache-panel","cache"]];
(async () => {
  const l = await (await fetch("http://127.0.0.1:" + PORT + "/json/list")).json();
  const t = l.find(x => x.type === "page" && x.url.includes("javdb.com"));
  if (!t) throw new Error("no javdb tab");
  tabId = t.id;
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send("Runtime.enable");
  console.log("PRE " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\".jv-setting-root\").length})"));
  await closeDlg();
  await ev("document.querySelector(\u0027#setting-btn\u0027).click()");
  await sleep(2000);
  console.log("ROOTS " + await ev("document.querySelectorAll(\u0027.jv-setting-root\u0027).length"));
  const out = {};
  for (const pair of PANELS) {
    const pid = pair[0], tag = pair[1];
    await ev("(function(){var e=document.querySelector(\u0027.jv-setting-root .side-menu-item[data-panel=" + pid + "]\u0027); if(e) e.click();})()");
    await sleep(1000);
    const m = await ev("(function(){var p=document.querySelector(\u0027#" + pid + "\u0027);if(!p)return \u0027{}\u0027;var s=document.querySelector(\u0027#jvSettingScroll\u0027);var items=[].slice.call(p.querySelectorAll(\u0027.setting-item\u0027)).filter(function(e){return e.offsetParent!==null;});var over=0;var root=document.querySelector(\u0027.jv-setting-root\u0027);[].forEach.call(root.querySelectorAll(\u0027*\u0027),function(e){if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!==\u0027inline\u0027)over++;});var g=p.querySelector(\u0027#jvPluginToggles .jv-plugin-toggle-grid\u0027);return JSON.stringify({panel:\u0027" + pid + "\u0027,items:items.length,scroll:{cw:s.clientWidth,sw:s.scrollWidth,ch:s.clientHeight,sh:s.scrollHeight},docOverflow:document.documentElement.scrollWidth>innerWidth,overflowEls:over,grid:g?{cols:getComputedStyle(g).gridTemplateColumns,w:+g.getBoundingClientRect().width.toFixed(1),labels:g.querySelectorAll('label\u0027).length}:null,active:(document.querySelector(\u0027.jv-setting-root .side-menu-item.active\u0027)||{}).textContent});})()");
    out[pid] = JSON.parse(m);
    console.log("TAB " + pid + " " + m);
    await shot(DIR + "t55b_" + tag + "_1600.png", 45000);
  }
  fs.writeFileSync(DIR + "t55v_tabs_measure.json", JSON.stringify(out, null, 1));
  await closeDlg();
  const wid = (await send("Browser.getWindowForTarget", { targetId: tabId })).result.windowId;
  await send("Browser.setWindowBounds", { windowId: wid, bounds: { windowState: "maximized" } });
  await sleep(1000);
  console.log("FINAL " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\u0027.jv-setting-root\u0027).length,layers:document.querySelectorAll(\u0027.layui-layer\u0027).length})"));
  clearTimeout(HARD); ws.close(); process.exit(0);
})().catch(e => { console.log("FATAL " + (e.stack || e).slice(0, 400)); process.exit(1); });