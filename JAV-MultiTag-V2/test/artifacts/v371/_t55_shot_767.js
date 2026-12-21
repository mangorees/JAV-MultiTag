const fs=require('fs');const PORT=9411;let id=0,p=new Map(),ws;function send(m,pa){return new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id);}};
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true});return r.result.result?r.result.result.value:null;};
await send('Emulation.setDeviceMetricsOverride',{width:614,height:640,deviceScaleFactor:1,mobile:false});await sleep(500);
console.log('iw',await ev('innerWidth'),'ih',await ev('innerHeight'));
await ev("document.querySelector('#setting-btn').click()");await sleep(1500);
console.log('roots',await ev("document.querySelectorAll('.jv-setting-root').length"));
await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]');if(e)e.click();})()");await sleep(1000);
console.log('active',await ev("(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent"));
const out=await Promise.race([send('Page.captureScreenshot',{format:'png',fromSurface:true}),sleep(25000).then(()=>null)]);
if(out&&out.result&&out.result.data){fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_task_767_correct.png',Buffer.from(out.result.data,'base64'));console.log('SHOT ok',out.result.data.length);}else console.log('SHOT timeout');
await ev("(function(){[].slice.call(document.querySelectorAll('.layui-layer-close')).forEach(function(c){c.click();});})()");await sleep(400);
await send('Emulation.clearDeviceMetricsOverride');await sleep(500);
const w=(await send('Browser.getWindowForTarget',{targetId:t.id})).result.windowId; await send('Browser.setWindowBounds',{windowId:w,bounds:{windowState:'maximized'}}); await sleep(800);
console.log('restored',await ev('JSON.stringify({iw:innerWidth,ih:innerHeight,root:!!document.querySelector(".jv-setting-root")})'));
ws.close();process.exit(0);})();