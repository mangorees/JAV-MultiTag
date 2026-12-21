const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true}); return r.result&&r.result.result?r.result.result.value:JSON.stringify(r).slice(0,200);};
for (const w of [1024, 819, 768, 614, 1280, 1600]) {
 const rr=await send('Emulation.setDeviceMetricsOverride',{width:w,height:800,deviceScaleFactor:1,mobile:false});
 await sleep(500);
 console.log('set',w,JSON.stringify(rr).slice(0,200),await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,sw:screen.width,vv:visualViewport.scale})'));
}
await send('Emulation.clearDeviceMetricsOverride'); await sleep(300);
console.log('cleared', await ev('JSON.stringify({iw:innerWidth,ih:innerHeight})'));
ws.close();
})().catch(e=>{console.error(e.stack);process.exit(1);});
