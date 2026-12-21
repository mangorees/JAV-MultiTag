(function(){
  const out={href:location.href,title:document.title};
  const res=performance.getEntriesByType('resource')||[];
  out.resourceTotal=res.length;
  out.req115=res.filter(e=>/115\.com|webapi\.115|115cdn/i.test(e.name)).map(e=>({name:e.name.slice(0,120),initiator:e.initiatorType,dur:Math.round(e.duration)})).slice(0,20);
  out.jv115Cards=document.querySelectorAll('[data-jv-code*="115"],a[href*="115.com"]').length;
  out.jvOutlineCount=document.querySelectorAll('[class*="jv-outline"],[data-jv-outline]').length;
  out.type4InDOM=(document.documentElement.outerHTML.match(/type=4/g)||[]).length;
  return out;
})()