const fs = require('fs');
const PORT = 9411;
let id = 0, pending = new Map(), ws = null;
function send(method, params) { return new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: params || {} })); }); }
async function connect(sub) {
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const t = l.find(x => x.type === 'page' && x.url.includes(sub));
  if (!t) throw new Error('no tab ' + sub);
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await send('Runtime.enable'); await send('Page.enable');
  return t;
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
  if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result && r.result.result ? r.result.result.value : null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MEASURE = `(function(){
  function rc(e){ if(!e) return null; var r=e.getBoundingClientRect(); return {x:Math.round(r.x*10)/10,y:Math.round(r.y*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10,b:Math.round(r.bottom*10)/10}; }
  var scroll=document.querySelector('#jvSettingScroll'), root=document.querySelector('.jv-setting-root'), side=document.querySelector('.jv-setting-side'), main=document.querySelector('.jv-setting-main'), layer=root?root.closest('.layui-layer'):null;
  var tp=document.querySelector('#task-panel');
  var i1=document.querySelector('#enable115PersistCache'), i2=document.querySelector('#jv115PersistClearBtn');
  var it1=i1?i1.closest('.setting-item'):null, it2=i2?i2.closest('.setting-item'):null;
  var scrollR=scroll?scroll.getBoundingClientRect():null;
  function counts(){ if(!tp||!scrollR) return null; var items=[].slice.call(tp.querySelectorAll('.setting-item')).filter(function(e){return e.offsetParent!==null}); var below=0, partial=0; items.forEach(function(e){var r=e.getBoundingClientRect(); if(r.top>=scrollR.bottom) below++; else if(r.bottom>scrollR.bottom) partial++;}); return {items:items.length, below:below, partial:partial}; }
  scroll.scrollTop=0; void scroll.offsetHeight; var after=counts();
  var sd1=it1?it1.style.display:null, sd2=it2?it2.style.display:null; if(it1) it1.style.display='none'; if(it2) it2.style.display='none'; void scroll.offsetHeight; var before=counts(); if(it1) it1.style.display=sd1; if(it2) it2.style.display=sd2; void scroll.offsetHeight;
  var overflow=0, overSamples=[]; [].forEach.call(root.querySelectorAll('*'), function(e){ if(e.scrollWidth>e.clientWidth+1 && getComputedStyle(e).display!=='inline'){ overflow++; if(overSamples.length<8) overSamples.push((e.id?'#'+e.id:'')+'.'+(e.className||'').toString().slice(0,50)+' sw='+e.scrollWidth+' cw='+e.clientWidth); } });
  return JSON.stringify({vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio, layer:rc(layer), root:rc(root), side:{w:side?Math.round(side.getBoundingClientRect().width):0,h:side?Math.round(side.getBoundingClientRect().height):0}, main:rc(main), scroll:{clientWidth:scroll.clientWidth,scrollWidth:scroll.scrollWidth,clientHeight:scroll.clientHeight,scrollHeight:scroll.scrollHeight,overflowX:getComputedStyle(scroll).overflowX,overflowY:getComputedStyle(scroll).overflowY}, fit:scroll.scrollWidth<=scroll.clientWidth, new1:rc(it1), new2:rc(it2), addedHeight:(it1?it1.getBoundingClientRect().height:0)+(it2?it2.getBoundingClientRect().height:0), avail:scroll.clientHeight, ratio:Math.round((((it1?it1.getBoundingClientRect().height:0)+(it2?it2.getBoundingClientRect().height:0))/scroll.clientHeight)*1000)/10, after:after, before:before, overflowEls:overflow, overSamples:overSamples, docOverflow:document.documentElement.scrollWidth>innerWidth, activeTab:(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent, groupTitle:(document.querySelector('#task-panel .jv-group-title:nth-of-type(1)')||{}).textContent});
})()`;
async function run(){
  await connect('javdb.com');
  const has = await ev("!!document.querySelector('.jv-setting-root')");
  if (!has) { await ev("document.querySelector('#setting-btn').click()"); await sleep(2500); }
  await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]'); if(e) e.click();})()");
  await sleep(800);
  const out = {};
  for (const [w,h] of [[1280,800],[1024,800],[768,800]]) {
    await send('Emulation.setDeviceMetricsOverride', {width:w,height:h,deviceScaleFactor:1,mobile:false});
    await sleep(600);
    let m = JSON.parse(await ev(MEASURE));
    out[w] = m;
    await ev("(function(){var e=document.querySelector('#enable115PersistCache'); if(e){ e.scrollIntoView({block:'center'}); } })()");
    await sleep(300);
    const ps = await send('Page.captureScreenshot', {format:'png', fromSurface:true});
    const f = 'JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_task_' + w + '.png';
    fs.writeFileSync(f, Buffer.from(ps.result.data, 'base64'));
    out[w].shot = f;
    out[w].scrollTopAfterIntoView = await ev("document.querySelector('#jvSettingScroll').scrollTop");
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(300);
  fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json', JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  ws.close();
}
run().catch(e => { console.error('ERR ' + e.stack.slice(0, 600)); process.exit(1); });
