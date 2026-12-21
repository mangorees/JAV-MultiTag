(function(){
 function rc(e){if(!e)return null;var r=e.getBoundingClientRect();return{x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),t:+r.top.toFixed(1),b:+r.bottom.toFixed(1)};}
 var root=document.querySelector('.jv-setting-root'), scroll=document.querySelector('#jvSettingScroll');
 var main=document.querySelector('.jv-setting-main'), side=document.querySelector('.jv-setting-side');
 var layer=root?root.closest('.layui-layer'):null;
 var i1=document.querySelector('#enable115PersistCache'), i2=document.querySelector('#jv115PersistClearBtn');
 var it1=i1?i1.closest('.setting-item'):null, it2=i2?i2.closest('.setting-item'):null;
 if(!root||!scroll||!it1||!it2) return JSON.stringify({err:'missing',hasRoot:!!root,hasScroll:!!scroll,hasNew1:!!it1,hasNew2:!!it2,roots:document.querySelectorAll('.jv-setting-root').length});
 var sr=scroll.getBoundingClientRect();
 var tp=document.querySelector('#task-panel');
 var items=[].slice.call(tp.querySelectorAll('.setting-item')).filter(function(e){return e.offsetParent!==null;});
 function label(e){var l=e.querySelector('.setting-label');var s=l?(l.textContent||''):(e.textContent||'');return s.replace(/\s+/g,' ').trim().slice(0,16);}
 function count(){var b=0,pa=0,bl=[];items.forEach(function(e){var r=e.getBoundingClientRect();if(r.top>=sr.bottom){b++;bl.push(label(e));}else if(r.bottom>sr.bottom)pa++;});return{items:items.length,below:b,partial:pa,belowLabels:bl.slice(0,16)};}
 scroll.scrollTop=0; void scroll.offsetHeight;
 var after=count();
 var d1=it1.style.display,d2=it2.style.display; it1.style.display='none'; it2.style.display='none'; void scroll.offsetHeight;
 var before=count(); it1.style.display=d1; it2.style.display=d2; void scroll.offsetHeight;
 var rows={}; items.forEach(function(e){var t=Math.round(e.getBoundingClientRect().top); rows[t]=(rows[t]||0)+1;});
 var maxRow=0,maxRowT=null; Object.keys(rows).forEach(function(k){if(rows[k]>maxRow){maxRow=rows[k];maxRowT=k;}});
 var sample=items[0], cs=sample?getComputedStyle(sample):null;
 var grid=document.querySelector('#jvPluginToggles .jv-plugin-toggle-grid');
 var over=0,overS=[]; [].forEach.call(root.querySelectorAll('*'),function(e){if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'){over++;if(overS.length<8)overS.push(((e.id?'#'+e.id:'')+'.'+String(e.className||'').split(' ').join('.')).slice(0,64)+' sw='+e.scrollWidth+' cw='+e.clientWidth);}});
 var fv=(root.textContent||'').match(/JAV-MultiTag V[0-9.]+-[a-z0-9.]+/);
 return JSON.stringify({vw:innerWidth,vh:innerHeight,dpr:+devicePixelRatio.toFixed(2),roots:document.querySelectorAll('.jv-setting-root').length,layers:document.querySelectorAll('.layui-layer').length,
  layer:rc(layer),root:rc(root),side:rc(side),main:rc(main),
  scroll:{cw:scroll.clientWidth,sw:scroll.scrollWidth,ch:scroll.clientHeight,sh:scroll.scrollHeight},
  fit:scroll.scrollWidth<=scroll.clientWidth, docOverflow:document.documentElement.scrollWidth>innerWidth,
  new1:rc(it1),new2:rc(it2), addedH:+(it1.getBoundingClientRect().height+it2.getBoundingClientRect().height).toFixed(1),
  avail:scroll.clientHeight, ratio:+((it1.getBoundingClientRect().height+it2.getBoundingClientRect().height)/scroll.clientHeight*100).toFixed(1),
  after:after, before:before, sideBySide:{maxItemsSameTop:maxRow,top:maxRowT?+maxRowT:null}, sampleFlexDir:cs?cs.flexDirection:null,
  grid:grid?{cols:getComputedStyle(grid).gridTemplateColumns,w:+grid.getBoundingClientRect().width.toFixed(1)}:null,
  overflowEls:over, overS:overS, footerVersion:fv?fv[0]:null,
  tab:(root.querySelector('.side-menu-item.active')||{}).textContent});
})()