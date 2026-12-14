(() => {
  const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  const S = (e, ks) => { if (!e) return null; const c = getComputedStyle(e); const o = {}; ks.forEach(k => o[k] = c[k]); return o; };
  const card = document.querySelector('a.videoBox');
  const act = card && card.querySelector('.videoBox-action');
  const wrap = card && card.querySelector('.videoBox_wrap');
  const tb = card && card.querySelector('.jv-newsite-toolbox');
  const badge = card && card.querySelector('.status-tag');
  const box = document.getElementById('jv-newsite-entry-box');
  const pb = document.querySelector('.path_bar');
  const hd = document.getElementById('header');
  return {
    url: location.href,
    vw: innerWidth, vh: innerHeight,
    flags: { isListPage: window.isListPage, isDetailPage: window.isDetailPage },
    card: { rect: R(card), ov: S(card, ['overflow', 'position']) },
    wrap: { rect: R(wrap), ov: S(wrap, ['overflow', 'position']) },
    act: { rect: R(act), ...S(act, ['position', 'display', 'height', 'overflow', 'flexWrap', 'padding']), kids: act ? [...act.children].map(k => ({ cls: String(k.className).slice(0, 34), rect: R(k), txt: (k.textContent || '').trim().slice(0, 8) })) : null },
    tb: { rect: R(tb), ...S(tb, ['position', 'display', 'flexWrap', 'width', 'gap', 'zIndex']) },
    tbKids: tb ? [...tb.children].map(k => ({ cls: String(k.className).slice(0, 30), rect: R(k) })) : null,
    badge: badge ? { rect: R(badge), ...S(badge, ['position', 'display', 'fontSize', 'whiteSpace', 'marginLeft']), txt: (badge.textContent || '').trim() } : null,
    entryBox: box ? { rect: R(box), parent: String(box.parentElement.tagName + '.' + String(box.parentElement.className).slice(0, 30)), ...S(box, ['position', 'display']) } : null,
    entryBtns: box ? [...box.querySelectorAll('.jv-newsite-entry-btn')].map(b => ({ txt: (b.textContent || '').trim(), rect: R(b) })) : null,
    pathBar: pb ? { rect: R(pb), ...S(pb, ['position', 'overflow', 'height', 'display']) } : null,
    header: hd ? { rect: R(hd), ...S(hd, ['position', 'overflow', 'height']) } : null,
    listBtns: (() => { const el = document.getElementById('jv-newsite-list-btns'); return el ? { rect: R(el), parent: String(el.parentElement.className).slice(0, 40) } : null; })(),
  };
})()
