const fs=require('fs'); const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const guard=setTimeout(()=>{console.error('SELF_TIMEOUT');process.exit(2);}, 150000);
const PROBE=`(function(){var it=document.querySelector('#enable115PersistCache').closest('.setting-item');var cs=getComputedStyle(it);var sc=document.querySelector('#jvSettingScroll');var all=[].slice.call(document.querySelectorAll('.jv-setting-root *'));var over=all.filter(function(e){return e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline';});var ex=over.filter(function(e){return e.contains(document.querySelector('#enable115PersistCache'))||e.contains(document.querySelector('#jv115PersistClearBtn'));});return JSON.stringify({flexDir:cs.flexDirection,align:cs.alignItems,overflowers:over.length,overflowersInNew:ex.map(function(e){return (e.id?'#'+e.id:'.'+(e.className||'').toString().split(' ')[0])+' sw='+e.scrollWidth+' cw='+e.clientWidth;}),scrollOX:getComputedStyle(sc).overflowX,scrollSW:sc.scrollWidth,scrollCW:sc.clientWidth,docSW:document.documentElement.scrollWidth,iw:innerWidth,itemW:Math.round(it.getBoundingClientRect().width),settingItemFits:it.scrollWidth<=it.clientWidth+1});})()`;
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Page.enable'); await send('Runtime.enable');
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result.result?r.result.result.value:null;};
await ev("(function(){var r=document.querySelector('.jv-setting-root'); if(r){var L=r.closest('.layui-layer'); var c=L&&L.querySelector('.layui-layer-close'); if(c)c.click();}})()"); await sleep(600);
for(const [ew,cssW] of [[1024,1280],[819,1024]]){
 await send('Emulation.setDeviceMetricsOverride',{width:ew,height:640,deviceScaleFactor:1,mobile:false}); await sleep(500);
 if(await ev('innerWidth')!==cssW) throw new Error('width '+await ev('innerWidth')+' != '+cssW);
 await ev("document.querySelector('#setting-btn').click()"); for(let i=0;i<20;i++){await sleep(300); if(await ev("!!document.querySelector('.jv-setting-root')")) break;} await sleep(400);
 await ev("(function(){var e=document.querySelector('.side-menu-item[data-panel=task-panel]'); if(e)e.click();})()"); await sleep(500);
 console.log('PROBE',cssW,await ev(PROBE));
 const box=JSON.parse(await ev("JSON.stringify((function(){var r=document.querySelector('.jv-setting-root').closest('.layui-layer').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};})())"));
 const shot=await Promise.race([send('Page.captureScreenshot',{format:'png',fromSurface:true,clip:{x:box.x,y:box.y,width:box.w,height:box.h,scale:1}}), sleep(40000).then(()=>null)]);
 if(shot&&shot.result&&shot.result.data){ const f='JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_task_correct_'+cssW+'.png'; fs.writeFileSync(f,Buffer.from(shot.result.data,'base64')); console.log('SHOT',f,Buffer.from(shot.result.data,'base64').length); } else console.log('SHOT timeout '+cssW);
 await ev("(function(){var r=document.querySelector('.jv-setting-root'); if(r){var L=r.closest('.layui-layer'); var c=L&&L.querySelector('.layui-layer-close'); if(c)c.click();}})()"); await sleep(500);
}
await send('Emulation.clearDeviceMetricsOverride'); await sleep(300);
console.log('cleared iw',await ev('innerWidth'));
clearTimeout(guard); ws.close(); process.exit(0);
})().catch(e=>{console.error('ERR '+e.stack.slice(0,400));process.exit(1);});
