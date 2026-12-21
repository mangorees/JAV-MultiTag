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
const out={};
for(const [cssW,cssH] of [[1280,800],[1024,800],[768,800]]){
 const ew=cssW*0.8, eh=cssH*0.8;
 await send('Emulation.setDeviceMetricsOverride',{width:ew,height:eh,deviceScaleFactor:1,mobile:false}); await sleep(500);
 const st=JSON.parse(await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})'));
 const m=JSON.parse(await ev(MEASURE)); m.emulatedW=ew; m.cssW=st.iw; m.cssH=st.ih; m.dpr=st.dpr;
 out[cssW]=m;
 fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json',JSON.stringify(out,null,1));
 console.log('TIER',cssW,'iw',st.iw,st.ih,'layerW',m.layer.w,'layerH',m.layer.h,'scroll',JSON.stringify(m.scroll),'fit',m.fit,'new1',JSON.stringify(m.new1),'new2',JSON.stringify(m.new2),'addedH',m.addedH,'ratio',m.ratio,'after',JSON.stringify(m.after),'before',JSON.stringify(m.before),'overflowEls',m.overflowEls,'docOverflow',m.docOverflow);
}
await send('Emulation.clearDeviceMetricsOverride'); await sleep(300);
console.log('cleared iw',await ev('innerWidth'));
ws.close();
})().catch(e=>{console.error('ERR '+e.stack.slice(0,500));process.exit(1);});
