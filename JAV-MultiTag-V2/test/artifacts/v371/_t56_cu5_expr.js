(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = { href: location.href, title: document.title, innerWidth, innerHeight, devicePixelRatio };
  // 站点适配器识别（只读 page 状态）
  out.adapter = (typeof SITE_ADAPTERS !== 'undefined' && Array.isArray(SITE_ADAPTERS))
    ? (SITE_ADAPTERS.find(a => { try { return a.test(location.href); } catch(e){ return false; } }) || {}).id || null
    : 'n/a(userscript scope)';
  // 登录弹层/遮罩候选（290/214 定义的集合）
  const OVERLAY_SEL = ".modal,.modal-card,.modal-background,.layui-layer,.layui-layer-shade,.overlay-contentscale,.swal2-container,[class*='modal'],[role='dialog']";
  out.overlaysPresent = [];
  try { document.querySelectorAll(OVERLAY_SEL).forEach(e => { const r=e.getBoundingClientRect(); out.overlaysPresent.push({tag:e.tagName,cls:(e.className&&e.className.toString().slice(0,60))||'',z:getComputedStyle(e).zIndex,w:Math.round(r.width),h:Math.round(r.height)}); }); } catch(e){ out.overlayErr=String(e).slice(0,120); }
  // 打开我脚本自己的设置弹窗（只 display，不写站点数据、不点保存/开关）
  try {
    const btn = document.querySelector('#setting-btn');
    out.settingBtnFound = !!btn;
    if (btn) btn.click();
    await sleep(900);
    const tp = document.querySelector('.side-menu-item[data-panel=task-panel]');
    if (tp) { tp.click(); await sleep(700); }
  } catch(e){ out.openErr=String(e).slice(0,160); }
  const roots = document.querySelectorAll('.jv-setting-root');
  out.settingRootCount = roots.length;
  const root = roots[roots.length-1] || null;
  if (root) {
    const rs = getComputedStyle(root);
    out.rootStyle = { display: rs.display, flexDirection: rs.flexDirection, position: rs.position, zIndex: rs.zIndex };
    const rr = root.getBoundingClientRect();
    out.rootRect = { x:Math.round(rr.x), y:Math.round(rr.y), w:Math.round(rr.width), h:Math.round(rr.height) };
    // 注入位置是否落在站点登录弹层/遮罩内：检查祖先链是否命中 OVERLAY_SEL
    let el = root, inOverlay = false, chain=[];
    while (el && el !== document.documentElement) {
      const cls = (el.className && el.className.toString()) || '';
      chain.push(el.tagName + (cls?'.'+cls.split(/\s+/).slice(0,3).join('.'):''));
      try { if (el.matches && el.matches(OVERLAY_SEL)) inOverlay = true; } catch(e){}
      el = el.parentElement;
    }
    out.rootInOverlay = inOverlay;
    out.rootAncestorChain = chain.slice(0,8);
    // 新选择器命中
    const ids = ['enable115PersistCache','jv115PersistClearBtn','jvSettingScroll'];
    out.newSelectors = {};
    ids.forEach(id => {
      const n = root.querySelector('#'+id);
      if (!n) { out.newSelectors[id] = {found:false}; return; }
      const s = getComputedStyle(n);
      const r = n.getBoundingClientRect();
      out.newSelectors[id] = { found:true, tag:n.tagName, cls:n.className||'', display:s.display, visibility:s.visibility,
        w:+r.width.toFixed(1), h:+r.height.toFixed(1), zIndex:s.zIndex,
        enabled: ('disabled' in n)? !n.disabled : null };
    });
    // mini-switch 触控/尺寸核对
    const sw = root.querySelector('#enable115PersistCache');
    if (sw) { const s=getComputedStyle(sw); out.miniSwitch={w:s.width,h:s.height,minHeight:s.minHeight,appearance:s.appearance}; }
    // 站点 CSS 覆盖扫描：同源样式表可扫 cssRules，跨源跳过
    const targets = ['enable115PersistCache','jv115PersistClearBtn'];
    out.siteCssHits = []; out.cssRulesScanned=0; out.cssCrossOriginSkipped=0;
    try {
      for (const sheet of document.styleSheets) {
        let rules; try { rules = sheet.cssRules; } catch(e){ out.cssCrossOriginSkipped++; continue; }
        if (!rules) continue;
        for (const rule of rules) {
          out.cssRulesScanned++;
          const sel = rule.selectorText || '';
          if (targets.some(t => sel.indexOf('#'+t)>=0 || sel.indexOf(t)>=0)) {
            out.siteCssHits.push({ href:(sheet.href||'inline').slice(0,80), sel:sel.slice(0,120),
              important: (rule.style && rule.style.getPropertyPriority && (
                rule.style.getPropertyPriority('width')==='important'||rule.style.getPropertyPriority('height')==='important'||rule.style.getPropertyPriority('display')==='important'))||false });
          }
        }
      }
    } catch(e){ out.cssScanErr=String(e).slice(0,120); }
  }
  // 关闭我脚本自己的弹窗，还原现场
  try { document.querySelectorAll('.layui-layer-close').forEach(e=>e.click()); } catch(e){}
  await sleep(300);
  out.restoredRootCount = document.querySelectorAll('.jv-setting-root').length;
  return out;
})()