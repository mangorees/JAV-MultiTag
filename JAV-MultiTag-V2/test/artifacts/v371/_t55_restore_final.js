const PORT=9411;let id=0,p=new Map(),ws;function send(m,pa){return new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa||{}}));});}
(async()=>{const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id);}};
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true});return r.result.result?r.result.result.value:null;};
await ev("(function(){[].slice.call(document.querySelectorAll('.layui-layer-close')).forEach(function(c){c.click();});})()");
await send('Emulation.clearDeviceMetricsOverride'); await new Promise(r=>setTimeout(r,600));
const w=(await send('Browser.getWindowForTarget',{targetId:t.id})).result.windowId;
await send('Browser.setWindowBounds',{windowId:w,bounds:{windowState:'maximized'}}); await new Promise(r=>setTimeout(r,1000));
console.log(JSON.stringify((await send('Browser.getWindowBounds',{windowId:w})).result));
console.log(await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,root:!!document.querySelector(".jv-setting-root")})'));
ws.close();})();