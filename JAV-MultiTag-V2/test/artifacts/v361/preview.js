(() => {
  const SID = 'jv-preview-style';
  const EID = 'jv-newsite-entry-box';
  const getStyle = () => {
    let s = document.getElementById(SID);
    if (!s) { s = document.createElement('style'); s.id = SID; document.head.appendChild(s); }
    return s;
  };
  const cards = () => [...document.querySelectorAll('a.videoBox')];

  const stash = el => { if (el.__jvHome === undefined) el.__jvHome = { p: el.parentNode, n: el.nextSibling, s: el.getAttribute('style') }; };
  const moveTo = (el, parent) => { stash(el); if (el.parentNode !== parent) parent.appendChild(el); };

  const reset = () => {
    getStyle().textContent = '';
    cards().forEach(card => {
      card.querySelectorAll('.jv-newsite-toolbox, .status-tag, .videoBox-time').forEach(el => {
        if (el.__jvHome) {
          const h = el.__jvHome;
          if (h.n && h.n.parentNode === h.p) h.p.insertBefore(el, h.n); else h.p.appendChild(el);
          if (h.s === null) el.removeAttribute('style'); else el.setAttribute('style', h.s);
          el.__jvHome = undefined;
        }
      });
      const act = card.querySelector('.videoBox-action');
      if (act) act.removeAttribute('style');
      const wrap = card.querySelector('.videoBox_wrap');
      if (wrap) wrap.removeAttribute('style');
    });
    const box = document.getElementById(EID);
    if (box) {
      if (box.__jvHome) {
        const h = box.__jvHome;
        if (h.n && h.n.parentNode === h.p) h.p.insertBefore(box, h.n); else h.p.appendChild(box);
        box.__jvHome = undefined;
      }
      box.removeAttribute('style');
      const panel = box.querySelector('.simple-setting');
      if (panel) panel.removeAttribute('style');
    }
    const hc = document.querySelector('.header-container');
    if (hc) hc.removeAttribute('style');
    const pb = document.querySelector('.path_bar');
    if (pb) pb.removeAttribute('style');
    const header = document.getElementById('header');
    if (header) header.removeAttribute('style');
    return 'reset';
  };

  const apply = (k) => {
    reset();
    const st = getStyle();

    if (k === 'A') {
      cards().forEach(card => {
        const wrap = card.querySelector('.videoBox_wrap');
        const tb = card.querySelector('.jv-newsite-toolbox');
        const badge = card.querySelector('.status-tag');
        if (!wrap) return;
        wrap.style.position = 'relative';
        if (tb) moveTo(tb, wrap);
        if (badge) moveTo(badge, wrap);
      });
      st.textContent = `
        a.videoBox .videoBox_wrap{position:relative!important;overflow:hidden!important;}
        a.videoBox .videoBox_wrap .jv-newsite-toolbox{position:absolute!important;left:4px!important;bottom:4px!important;right:auto!important;top:auto!important;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;justify-content:flex-start!important;width:auto!important;max-width:calc(100% - 96px)!important;background:rgba(0,0,0,.62)!important;padding:2px 6px!important;border-radius:10px!important;z-index:6!important;gap:2px!important;}
        a.videoBox .videoBox_wrap .jv-newsite-toolbox svg,a.videoBox .videoBox_wrap .jv-newsite-toolbox i{color:#fff!important;fill:#fff!important;}
        a.videoBox .videoBox_wrap .status-tag{position:absolute!important;left:4px!important;top:4px!important;z-index:6!important;margin:0!important;font-size:10px!important;line-height:16px!important;padding:1px 6px!important;white-space:nowrap!important;box-shadow:0 1px 4px rgba(0,0,0,.5)!important;}
      `;
    } else if (k === 'B') {
      st.textContent = `
        a.videoBox .videoBox-action{position:relative!important;display:flex!important;align-items:center!important;justify-content:flex-start!important;height:auto!important;min-height:26px!important;overflow:visible!important;gap:2px!important;}
        a.videoBox .videoBox-action .status-tag{position:absolute!important;left:104px!important;top:4px!important;margin:0!important;font-size:10px!important;line-height:16px!important;padding:1px 6px!important;white-space:nowrap!important;z-index:3!important;}
        a.videoBox .videoBox-action .jv-newsite-toolbox{position:absolute!important;right:0!important;top:0!important;left:auto!important;width:auto!important;display:flex!important;gap:2px!important;z-index:3!important;}
        a.videoBox .videoBox-action .jv-newsite-toolbox svg,a.videoBox .videoBox-action .jv-newsite-toolbox i{width:22px!important;height:22px!important;}
      `;
    } else if (k === 'C') {
      st.textContent = `
        a.videoBox .videoBox-action{position:relative!important;display:block!important;height:auto!important;min-height:20px!important;overflow:visible!important;}
        a.videoBox .videoBox-action .status-tag{position:absolute!important;right:0!important;top:0!important;margin:0!important;font-size:10px!important;line-height:16px!important;padding:1px 6px!important;white-space:nowrap!important;}
        a.videoBox .videoBox-action .jv-newsite-toolbox{position:absolute!important;right:0!important;top:18px!important;left:auto!important;width:auto!important;display:flex!important;justify-content:flex-end!important;padding-bottom:2px!important;}
      `;
    } else if (k === 'Q1') {
      const box = document.getElementById(EID);
      if (box) {
        box.style.position = 'absolute';
        box.style.right = '8px';
        box.style.top = '50%';
        box.style.transform = 'translateY(-50%)';
        box.style.height = '28px';
        box.style.zIndex = '999';
        const panel = box.querySelector('.simple-setting');
        if (panel) { panel.style.top = '34px'; panel.style.right = '0'; panel.style.maxWidth = 'calc(100vw - 24px)'; }
      }
      st.textContent = `.path_bar{position:relative!important;overflow:visible!important;}`;
    } else if (k === 'Q2') {
      const box = document.getElementById(EID);
      const hc = document.querySelector('.header-container');
      if (box && hc) {
        hc.style.position = 'relative';
        moveTo(box, hc);
        box.style.position = 'absolute';
        box.style.right = '0';
        box.style.top = '50%';
        box.style.transform = 'translateY(-50%)';
        box.style.height = '28px';
        box.style.zIndex = '999';
        const panel = box.querySelector('.simple-setting');
        if (panel) { panel.style.top = '34px'; panel.style.right = '0'; panel.style.maxWidth = 'calc(100vw - 24px)'; }
      }
      st.textContent = `.header-container{position:relative!important;overflow:visible!important;}`;
    } else if (k === 'Q3') {
      const box = document.getElementById(EID);
      if (box) {
        box.style.position = 'fixed';
        box.style.right = '10px';
        box.style.bottom = '10px';
        box.style.top = 'auto';
        box.style.transform = 'none';
        box.style.height = '28px';
        box.style.zIndex = '99998';
        box.style.background = 'rgba(0,0,0,.62)';
        box.style.borderRadius = '10px';
        box.style.padding = '2px 4px';
        const panel = box.querySelector('.simple-setting');
        if (panel) { panel.style.top = 'auto'; panel.style.bottom = '36px'; panel.style.right = '0'; panel.style.maxWidth = 'calc(100vw - 24px)'; }
      }
    }
    return 'applied ' + k + ' cards=' + cards().length;
  };

  window.__jvp = { apply, reset };
  return 'ready';
})()
