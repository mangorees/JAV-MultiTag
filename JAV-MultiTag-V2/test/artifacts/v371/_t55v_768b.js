// t55v_768b.js — 取 C-U4 精确 768 CSS 档：真实窗口尺寸二分（innerWidth≈(W-16)/0.8，故 W≈630），只读。
const fs = require("fs");
const PORT = 9411; const DIR = "JAV-MultiTag-V2/test/artifacts/v371/";
const MEASURE = fs.readFileSync(DIR + "_t55v_measure_expr.js", "utf8");
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabId = null;
async function ev(e) { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result && r.result.exceptionDetails) throw new Error("EVAL_ERR " + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : null; }
async function shot(file, ms) { const o = await Promise.race([send("Page.captureScreenshot", { format: "png", fromSurface: true }), sleep(ms).then(() => null)]); if (o && o.result && o.result.data) { fs.writeFileSync(file, Buffer.from(o.result.data, "base64")); console.log("SHOT " + file + " bytes=" + o.result.data.length); return true; } console.log("SHOT_TIMEOUT " + file); return false; }
async function closeDlg() { await ev("(function(){var c=document.querySelectorAll(\u0027.layui-layer-close\u0027);for(var i=0;i<c.length;i++)c[i].click();})()"); await sleep(500); }
const HARD = setTimeout(() => { console.log("HARD_TIMEOUT"); process.exit(2); }, 420000);
(async () => {
  const l = await (await fetch("http://127.0.0.1:" + PORT + "/json/list")).json();
  const t = l.find(x => x.type === "page" && x.url.includes("javdb.com"));
  if (!t) throw new Error("no javdb tab");
  tabId = t.id;
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send("Runtime.enable");
  const wid = (await send("Browser.getWindowForTarget", { targetId: tabId })).result.windowId;
  await send("Browser.setWindowBounds", { windowId: wid, bounds: { windowState: "normal" } });
  await sleep(1200);
  const log = []; let found = null;
  for (let W = 600; W <= 660; W += 2) {
    await send("Browser.setWindowBounds", { windowId: wid, bounds: { left: 0, top: 0, width: W, height: 900, windowState: "normal" } });
    await sleep(700);
    const iw = await ev("innerWidth");
    log.push(W + "->" + iw);
    if (iw === 768) { found = W; break; }
  }
  console.log("LOG " + log.join(" "));
  console.log("FOUND " + found);
  if (found) {
    await send("Browser.setWindowBounds", { windowId: wid, bounds: { left: 0, top: 0, width: found, height: 900, windowState: "normal" } });
    await sleep(1200);
    console.log("STATE " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})"));
    await closeDlg();
    await ev("document.querySelector(\u0027#setting-btn\u0027).click()");
    await sleep(2000);
    console.log("ROOTS " + await ev("document.querySelectorAll(\u0027.jv-setting-root\u0027).length"));
    await ev("(function(){var e=document.querySelector(\u0027.jv-setting-root .side-menu-item[data-panel=task-panel]\u0027); if(e) e.click();})()");
    await sleep(1200);
    const m = await ev(MEASURE);
    fs.writeFileSync(DIR + "t55v_measure_768.json", m);
    console.log("MEASURE_768 " + m);
    await shot(DIR + "t55v_task_768.png", 45000);
    await ev("(function(){var a=document.querySelector(\u0027#enable115PersistCache\u0027),b=document.querySelector(\u0027#jv115PersistClearBtn\u0027);var i1=a.closest(\u0027.setting-item\u0027),i2=b.closest(\u0027.setting-item\u0027);window.__t55d1=i1.style.display;window.__t55d2=i2.style.display;i1.style.display=\u0027none\u0027;i2.style.display=\u0027none\u0027;document.querySelector(\u0027#jvSettingScroll\u0027).scrollTop=0;})()");
    await sleep(800);
    await shot(DIR + "t55v_task_768_before.png", 45000);
    await ev("(function(){var a=document.querySelector(\u0027#enable115PersistCache\u0027),b=document.querySelector(\u0027#jv115PersistClearBtn\u0027);a.closest(\u0027.setting-item\u0027).style.display=window.__t55d1||\u0027\u0027;b.closest(\u0027.setting-item\u0027).style.display=window.__t55d2||\u0027\u0027;})()");
    await sleep(300);
    await closeDlg();
  }
  await send("Browser.setWindowBounds", { windowId: wid, bounds: { windowState: "maximized" } });
  await sleep(1400);
  console.log("FINAL_BOUNDS " + JSON.stringify((await send("Browser.getWindowBounds", { windowId: wid })).result.bounds));
  console.log("FINAL " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,roots:document.querySelectorAll(\u0027.jv-setting-root\u0027).length,layers:document.querySelectorAll(\u0027.layui-layer\u0027).length})"));
  clearTimeout(HARD); ws.close(); process.exit(0);
})().catch(e => { console.log("FATAL " + (e.stack || e).slice(0, 400)); process.exit(1); });