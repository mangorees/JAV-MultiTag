const fs=require('fs'); const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MEASURE=fs.readFileSync('JAV-MultiTag-V2/test/artifacts/v371/_t55_measure_expr.js','utf8');
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result.result?r.result.result.value:null;};
async function closeDialog(){ await ev("(function(){var r=document.querySelector('.jv-setting-root'); if(!r) return 'none'; var L=r.closest('.layui-layer'); if(L){var c=L.querySelector('.layui-layer-close'); if(c){c.click(); return 'clicked';}} document.querySelectorAll('.layer-open-dialog').forEach(function(x){x.click()}); return 'noClose';})()"); await sleep(700); return await ev("!!document.querySelector('.jv-setting-root')"); }
async function openAndTask(){ await ev("document.querySelector('#setting-btn').click()"); let ok=false; for(let i=0;i<20;i++){ await sleep(300); if(await ev("!!document.querySelector('.jv-setting-root')")){ ok=true; break; } } if(!ok) throw new Error('dialog not open'); await sleep(400); await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]'); if(e) e.click();})()"); await sleep(500); return await ev("(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent"); }
const out={};
for(const [ew,cssW] of [[1024,1280],[819,1024]]){
 await send('Emulation.setDeviceMetricsOverride',{width:ew,height:640,deviceScaleFactor:1,mobile:false}); await sleep(400);
 const iw=await ev('innerWidth'); if(iw!==cssW) throw new Error('width mismatch '+iw+' != '+cssW);
 console.log('tier',cssW,'stillOpen', await closeDialog());
 const tab=await openAndTask(); console.log('opened',tab);
 const m=JSON.parse(await ev(MEASURE)); m.emulatedW=ew; m.cssW=cssW; m.cssH=await ev('innerHeight');
 out[cssW]=m;
 fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json',JSON.stringify(out,null,1));
 console.log('TIER',cssW,'layer',JSON.stringify(m.layer),'scroll',JSON.stringify(m.scroll),'fit',m.fit,'new1',JSON.stringify(m.new1),'new2',JSON.stringify(m.new2),'addedH',m.addedH,'ratio',m.ratio,'after',JSON.stringify(m.after),'before',JSON.stringify(m.before),'overflowEls',m.overflowEls,'docOverflow',m.docOverflow);
}
await send('Emulation.clearDeviceMetricsOverride'); await sleep(300);
console.log('cleared iw',await ev('innerWidth'),'stillOpen',await ev("!!document.querySelector('.jv-setting-root')"));
ws.close();
})().catch(e=>{console.error('ERR '+e.stack.slice(0,500));process.exit(1);});