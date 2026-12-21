(function(){
  const out = {};
  out.href=location.href;
  const sels=['#jv-newsite-setting-btn','#jv-newsite-entry-box','#setting-btn','#mini-setting-btn'];
  out.entries={};
  sels.forEach(s=>{const n=document.querySelector(s); out.entries[s]={found:!!n, visible: n? (n.getBoundingClientRect().width>0 && n.getBoundingClientRect().height>0):false, html: n? n.outerHTML.slice(0,150):null};});
  // 本次新 UI 选择器在整页的存在性（不打开弹窗，纯 DOM 查询）
  out.newUI={}; ['enable115PersistCache','jv115PersistClearBtn','jvSettingScroll'].forEach(id=>{const n=document.getElementById(id); out.newUI[id]={found:!!n, inDOM: n? document.body.contains(n):false};});
  return out;
})()