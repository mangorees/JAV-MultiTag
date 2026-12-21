// t55v_hover.js — 只读：捕获悬停浮层（simpleSetting mini panel）及其内部滚动读数；自然视口 1600×799。
// 只触发 mouseenter（不改站点数据、不保存设置），捕获后恢复隐藏。
const fs = require("fs");
const PORT = 9411; const DIR = "JAV-MultiTag-V2/test/artifacts/v371/";
let id = 0, pend = new Map(), ws = null;
function send(m, p) { return new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ev(e) { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result && r.result.exceptionDetails) throw new Error("EVAL_ERR " + JSON.stringify(r.result.exceptionDetails).slice(0, 200)); return r.result && r.result.result ? r.result.result.value : null; }
async function shot(file, ms) { const o = await Promise.race([send("Page.captureScreenshot", { format: "png", fromSurface: true }), sleep(ms).then(() => null)]); if (o && o.result && o.result.data) { fs.writeFileSync(file, Buffer.from(o.result.data, "base64")); console.log("SHOT " + file + " bytes=" + o.result.data.length); return true; } console.log("SHOT_TIMEOUT " + file); return false; }
const HARD = setTimeout(() => { console.log("HARD_TIMEOUT"); process.exit(2); }, 240000);
(async () => {
  const l = await (await fetch("http://127.0.0.1:" + PORT + "/json/list")).json();
  const t = l.find(x => x.type === "page" && x.url.includes("javdb.com"));
  if (!t) throw new Error("no javdb tab");
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await send("Runtime.enable");
  console.log("PRE " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,hoverNone:matchMedia(\u0027(hover: none)\u0027).matches,clickOnly:(typeof jvSimpleSettingClickOnly===\u0027function\u0027)?jvSimpleSettingClickOnly():null})"));
  console.log("BOXES " + await ev("JSON.stringify([].slice.call(document.querySelectorAll(\u0027.setting-box,.mini-setting-box\u0027)).map(function(e){var r=e.getBoundingClientRect();return {cls:e.className.slice(0,50),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),disp:getComputedStyle(e).display};}))"));
  await ev("(function(){var b=document.querySelector(\u0027#setting-btn\u0027);if(b)b.dispatchEvent(new MouseEvent(\u0027mouseenter\u0027,{bubbles:true}));})()");
  await sleep(2000);
  console.log("AFTER_ENTER " + await ev("JSON.stringify({ss:document.querySelectorAll(\u0027.simple-setting\u0027).length,mss:document.querySelectorAll(\u0027.mini-simple-setting\u0027).length})"));
  const m = await ev("(function(){var p=document.querySelector(\u0027.simple-setting\u0027)||document.querySelector(\u0027.mini-simple-setting\u0027);if(!p)return \u0027{}\u0027;var r=p.getBoundingClientRect();var inner=p.querySelector(\u0027.jhs-scrollbar\u0027);var ir=inner?inner.getBoundingClientRect():null;var cs=getComputedStyle(p);var ics=inner?getComputedStyle(inner):null;return JSON.stringify({vis:cs.display,op:cs.opacity,rect:{x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),b:+r.bottom.toFixed(1),r:+r.right.toFixed(1)},inViewport:r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,inner:inner?{cw:inner.clientWidth,sw:inner.scrollWidth,ch:inner.clientHeight,sh:inner.scrollHeight,oy:ics.overflowY,maxH:ics.maxHeight,rect:{w:+ir.width.toFixed(1),h:+ir.height.toFixed(1)}}:null,items:p.querySelectorAll(\u0027.setting-item\u0027).length,inputs:p.querySelectorAll(\u0027input,select\u0027).length});})()");
  console.log("HOVER_MEASURE " + m);
  fs.writeFileSync(DIR + "t55v_hover_measure.json", m);
  await shot(DIR + "t55b_hover_overlay_1600.png", 45000);
  await ev("(function(){var p=document.querySelector(\u0027.mini-simple-setting\u0027);if(p)p.scrollTop=0;})()");
  await ev("(function(){var p=document.querySelector(\u0027.simple-setting\u0027);if(p)p.scrollTop=0;})()");
  await sleep(300);
  await shot(DIR + "t55b_hover_overlay_top_1600.png", 45000);
  await ev("(function(){var c=document.querySelectorAll(\u0027.layui-layer-close\u0027);for(var i=0;i<c.length;i++)c[i].click();var s=document.querySelector(\u0027.simple-setting\u0027);if(s){s.innerHTML=\u0027\u0027;s.style.display=\u0027none\u0027;}var ms=document.querySelector(\u0027.mini-simple-setting\u0027);if(ms){ms.innerHTML=\u0027\u0027;ms.style.display=\u0027none\u0027;}})()");
  await sleep(500);
  console.log("FINAL " + await ev("JSON.stringify({iw:innerWidth,ih:innerHeight,roots:document.querySelectorAll(\u0027.jv-setting-root\u0027).length,layers:document.querySelectorAll(\u0027.layui-layer\u0027).length})"));
  clearTimeout(HARD); ws.close(); process.exit(0);
})().catch(e => { console.log("FATAL " + (e.stack || e).slice(0, 400)); process.exit(1); });