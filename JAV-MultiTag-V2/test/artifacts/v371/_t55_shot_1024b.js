const fs=require('fs');const PORT=9411;let id=0,p=new Map(),ws;function send(m,pa){return new Promise(r=>{const i=++id;p.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:pa||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p.has(m.id)){p.get(m.id)(m);p.delete(m.id);}};
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true});return r.result.result?r.result.result.value:null;};
// close any open dialog
await ev("(function(){var r=document.querySelector('.jv-setting-root'); if(r){var L=r.closest('.layui-layer'); var c=L&&L.closest('.layui-layer-wrap'); var b=document.querySelector('.layui-layer-close'); if(b){b.click();} else {var x=L&&L.querySelector('.layui-layer-close'); if(x)x.click();}}})()");await sleep(600);
console.log('afterclose root',await ev("!!document.querySelector('.jv-setting-root')"));
await send('Emulation.setDeviceMetricsOverride',{width:819,height:640,deviceScaleFactor:1,mobile:false});await sleep(500);
console.log('iw',await ev('innerWidth'));
await ev("document.querySelector('#setting-btn').click()");await sleep(1500);
console.log('root',await ev("!!document.querySelector('.jv-setting-root')"));
await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]');if(e)e.click();})()");await sleep(900);
console.log('active',await ev("(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent"), 'items',await ev("document.querySelectorAll('#jvSettingScroll .setting-item').length"));
const out=await Promise.race([send('Page.captureScreenshot',{format:'png',fromSurface:true}),sleep(25000).then(()=>null)]);
if(out&&out.result&&out.result.data){fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_task_1024_correct.png',Buffer.from(out.result.data,'base64'));console.log('SHOT ok',out.result.data.length);}else console.log('SHOT timeout');
ws.close();process.exit(0);})();