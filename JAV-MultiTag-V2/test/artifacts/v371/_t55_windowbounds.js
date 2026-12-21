const PORT=9411;let id=0,p=new Map(),ws;function send(m,pa){return new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa||{}}));});}
(async()=>{const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id);}};
const w=await send('Browser.getWindowForTarget',{targetId:t.id});
await send('Browser.setWindowBounds',{windowId:w.result.windowId,bounds:{windowState:'normal'}});await new Promise(r=>setTimeout(r,800));
console.log(JSON.stringify((await send('Browser.getWindowBounds',{windowId:w.result.windowId})).result));
await send('Browser.setWindowBounds',{windowId:w.result.windowId,bounds:{windowState:'maximized'}});await new Promise(r=>setTimeout(r,1200));
console.log(JSON.stringify((await send('Browser.getWindowBounds',{windowId:w.result.windowId})).result));
const r=await send('Runtime.evaluate',{expression:'JSON.stringify({iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio})',returnByValue:true});console.log(r.result.result.value);
ws.close();})();
