(function(){
var sb=document.querySelector('.setting-box'); var ms=document.querySelector('.mini-setting-box');
function brief(el){return el?el.outerHTML.replace(/\s+/g,' ').slice(0,700):null}
var btns=[].slice.call(document.querySelectorAll('#settingSiteBtn, .jv-inject-btns, .jv-newsite-entry-btn')).slice(0,6).map(function(e){return {tag:e.tagName,id:e.id,cls:e.className.slice(0,60),txt:(e.textContent||'').trim().slice(0,30),rect:(function(r){return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})(e.getBoundingClientRect()),vis:getComputedStyle(e).display}});
return JSON.stringify({sb:brief(sb),ms:brief(ms),btns:btns});})()
