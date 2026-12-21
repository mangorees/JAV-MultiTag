const fs=require('fs'); const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
await send('Emulation.clearDeviceMetricsOverride'); await new Promise(r=>setTimeout(r,500));
const r=await send('Runtime.evaluate',{expression:"JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,root:!!document.querySelector('.jv-setting-root'),active:(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent,st:(document.querySelector('#jvSettingScroll')||{}).scrollTop})",returnByValue:true});
console.log(r.result.result.value);
const r2=await send('Runtime.evaluate',{expression:"document.body.scrollHeight+' '+document.documentElement.scrollHeight",returnByValue:true}); console.log('body', r2.result.result.value);
ws.close();
})().catch(e=>{console.error(e.stack);process.exit(1);});
