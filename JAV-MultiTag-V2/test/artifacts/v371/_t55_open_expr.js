(async function(){
var b=document.querySelector('#setting-btn'); if(!b) return JSON.stringify({err:'no setting-btn'});
b.click(); await new Promise(r=>setTimeout(r,2500));
var root=document.querySelector('.jv-setting-root');
var layer=root?root.closest('.layui-layer'):null;
return JSON.stringify({root:!!root, layer:!!layer, layerCls: layer?layer.className:null, layerRect: layer?(function(r){return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})(layer.getBoundingClientRect()):null, scroll: document.querySelector('#jvSettingScroll')?document.querySelector('#jvSettingScroll').getBoundingClientRect().toJSON():null, activeTab: root? (root.querySelector('.side-menu-item.active')||{}).textContent:null, w:innerWidth,h:innerHeight});
})()
