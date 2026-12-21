const fs=require('fs'); const PORT=9411; let id=0,pending=new Map(),ws=null;
function send(m,p){return new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MEASURE=`(function(){
 function rc(e){if(!e)return null;var r=e.getBoundingClientRect();return{x:Math.round(r.x*10)/10,y:Math.round(r.y*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10,b:Math.round(r.bottom*10)/10,t:Math.round(r.top*10)/10};}
 var scroll=document.querySelector('#jvSettingScroll'),root=document.querySelector('.jv-setting-root'),main=document.querySelector('.jv-setting-main'),side=document.querySelector('.jv-setting-side'),layer=root?root.closest('.layui-layer'):null;
 var i1=document.querySelector('#enable115PersistCache'),i2=document.querySelector('#jv115PersistClearBtn');
 var it1=i1?i1.closest('.setting-item'):null,it2=i2?i2.closest('.setting-item'):null;
 var sr=scroll.getBoundingClientRect();
 var tp=document.querySelector('#task-panel'); var its=[].slice.call(tp.querySelectorAll('.setting-item')).filter(function(e){return e.offsetParent!==null;});
 function cn(){var b=0,pa=0;its.forEach(function(e){var r=e.getBoundingClientRect();if(r.top>=sr.bottom)b++;else if(r.bottom>sr.bottom)pa++;});return{items:its.length,below:b,partial:pa};}
 scroll.scrollTop=0; void scroll.offsetHeight; var after=cn();
 var d1=it1.style.display,d2=it2.style.display; it1.style.display='none'; it2.style.display='none'; void scroll.offsetHeight; var before=cn(); it1.style.display=d1; it2.style.display=d2; void scroll.offsetHeight;
 var over=0,overS=[]; [].forEach.call(root.querySelectorAll('*'),function(e){if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'){over++;if(overS.length<10)overS.push((e.id?'#'+e.id:'.')+(''+(e.className||'')).slice(0,40)+' sw='+e.scrollWidth+' cw='+e.clientWidth);}});
 return JSON.stringify({vw:innerWidth,vh:innerHeight,dpr:Math.round(devicePixelRatio*100)/100,layer:rc(layer),root:rc(root),side:rc(side),main:rc(main),scroll:{cw:scroll.clientWidth,sw:scroll.scrollWidth,ch:scroll.clientHeight,sh:scroll.scrollHeight,ox:getComputedStyle(scroll).overflowX,oy:getComputedStyle(scroll).overflowY},fit:scroll.scrollWidth<=scroll.clientWidth,new1:rc(it1),new2:rc(it2),addedH:Math.round((it1.getBoundingClientRect().height+it2.getBoundingClientRect().height)*10)/10,avail:scroll.clientHeight,ratio:Math.round((it1.getBoundingClientRect().height+it2.getBoundingClientRect().height)/scroll.clientHeight*1000)/10,after:after,before:before,overflowEls:over,overS:overS,docOverflow:document.documentElement.scrollWidth>innerWidth,tab:(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent,bodyOverflowX:getComputedStyle(document.body).overflowX,applied:scroll.scrollTop});
})()`;
(async()=>{
const l=await (await fetch('http://127.0.0.1:'+PORT+'/json/list')).json(); const t=l.find(x=>x.type==='page'&&x.url.includes('javdb.com'));
ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id);}};
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false}); await sleep(700);
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result.result?r.result.result.value:null;};
console.log('hasroot',await ev("!!document.querySelector('.jv-setting-root')"),'active',await ev("(document.querySelector('.jv-setting-root .side-menu-item.active')||{}).textContent"));
const out={};
for(const [w,h] of [[1024,800],[819.2,800],[614.4,800]]){
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false}); await sleep(500);
 const cssw=await ev('innerWidth'); out[cssw]=JSON.parse(await ev(MEASURE)); out[cssw].emulated=w;
 fs.writeFileSync('JAV-MultiTag-V2/test/artifacts/v371/t55_cu4_measure.json',JSON.stringify(out,null,1));
 console.log('OK emu',w,'cssw',cssw,JSON.stringify(out[cssw]).slice(0,900));
}
await send('Emulation.setDeviceMetricsOverride',{width:1600,height:800,deviceScaleFactor:1,mobile:false});
ws.close();
})().catch(e=>{console.error('ERR '+e.stack.slice(0,500));process.exit(1);});
