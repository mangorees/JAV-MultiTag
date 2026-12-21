const fs=require('fs'); const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MEASURE=fs.readFileSync('JAV-MultiTag-V2/test/artifacts/v371/_t55_measure_expr.js','utf8');
const guard=setTimeout(()=>{console.error('SELF_TIMEOUT');process.exit(2);}, 90000);
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Page.enable'); await send('Runtime.enable');
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result.result?r.result.result.value:null;};
await send('Emulation.setDeviceMetricsOverride',{width:614,height:640,deviceScaleFactor:1,mobile:false}); await sleep(500);
let iw=await ev('innerWidth'); console.log('width',iw);
if(iw!==767) throw new Error('unexpected width '+iw);
let isopen=await ev("!!document.querySelector('.jv-setting-root')"); if(isopen){ await ev("(function(){var r=document.querySelector('.jv-setting-root'); var L=r.closest('.layui-layer'); var c=L&&L.querySelector('.layui-layer-close'); if(c){c.click();} })()"); await sleep(700); console.log('afterclose',await ev("!!document.querySelector('.jv-setting-root')")); }
await ev("document.querySelector('#setting-btn').click()");
for(let i=0;i<20;i++){ await sleep(300); if(await ev("!!document.querySelector('.jv-setting-root')")) break; }
await sleep(400);
await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]'); if(e) e.click();})()"); await sleep(500);
const m=JSON.parse(await ev(MEASURE)); m.emulatedW=614; m.cssW=767; m.cssH=await ev('innerHeight');
const all=JSON.parse(fs.readFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json','utf8')); all['767']=m; fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json',JSON.stringify(all,null,1));
console.log('TIER 767 layer',JSON.stringify(m.layer),'scroll',JSON.stringify(m.scroll),'fit',m.fit,'new1',JSON.stringify(m.new1),'new2',JSON.stringify(m.new2),'addedH',m.addedH,'ratio',m.ratio,'after',JSON.stringify(m.after),'before',JSON.stringify(m.before),'overflowEls',m.overflowEls,'docOverflow',m.docOverflow);
const clip={x:Math.max(0,m.layer.x),y:Math.max(0,m.layer.y),width:Math.min(m.layer.w, iw), height:Math.min(m.layer.h, 800), scale:1};
const shot=await Promise.race([send('Page.captureScreenshot',{format:'png',fromSurface:true,clip:clip}), sleep(45000).then(()=>null)]);
if(shot&&shot.result&&shot.result.data){ const f='JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_task_768.png'; fs.writeFileSync(f, Buffer.from(shot.result.data,'base64')); console.log('SHOT',f,Buffer.from(shot.result.data,'base64').length); } else console.log('SHOT timeout');
await send('Emulation.clearDeviceMetricsOverride'); await sleep(200);
clearTimeout(guard); ws.close(); process.exit(0);
})().catch(e=>{console.error('ERR '+e.stack.slice(0,500));process.exit(1);});
