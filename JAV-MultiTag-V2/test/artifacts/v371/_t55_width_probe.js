const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true}); return r.result.result?r.result.result.value:null;};
for (const w of [614.1,614.2,614.3,614.4,614.5,614.6,614.7,614.8]) {
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:640,deviceScaleFactor:1,mobile:false}); await sleep(300);
 const iw=await ev('innerWidth'); console.log(w,'->',iw);
 if(iw===768){ console.log('GOT 768 with',w); break; }
}
await send('Emulation.clearDeviceMetricsOverride'); ws.close();
})().catch(e=>{console.error(e.stack);process.exit(1);});
