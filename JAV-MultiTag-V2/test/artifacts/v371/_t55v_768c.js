// t55v_768c.js — 精确 768 CSS 档最后尝试：窗口宽度逐 1px 扫描 600-660 + 记录 innerWidth；只读。
const PORT = 9411;
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ev(e) { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : null; }
const HARD = setTimeout(() => { console.log("HARD_TIMEOUT"); process.exit(2); }, 240000);
(async () => {
  const l = await (await fetch("http://127.0.0.1:" + PORT + "/json/list")).json();
  const t = l.find(x => x.type === "page" && x.url.includes("javdb.com"));
  if (!t) throw new Error("no javdb tab");
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send("Runtime.enable");
  const wid = (await send("Browser.getWindowForTarget", { targetId: t.id })).result.windowId;
  await send("Browser.setWindowBounds", { windowId: wid, bounds: { windowState: "normal" } });
  await sleep(1200);
  const hits = [];
  for (let W = 596; W <= 664; W += 1) {
    await send("Browser.setWindowBounds", { windowId: wid, bounds: { left: 0, top: 0, width: W, height: 900, windowState: "normal" } });
    await sleep(420);
    const iw = await ev("innerWidth");
    if (iw === 768) hits.push(W);
  }
  console.log("HITS_768 " + JSON.stringify(hits));
  // 同时记录 767/768/769 断点等价性：matchMedia 边界
  await send("Browser.setWindowBounds", { windowId: wid, bounds: { windowState: "maximized" } });
  await sleep(1200);
  console.log("FINAL " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})"));
  clearTimeout(HARD); ws.close(); process.exit(0);
})().catch(e => { console.log("FATAL " + (e.stack || e).slice(0, 300)); process.exit(1); });