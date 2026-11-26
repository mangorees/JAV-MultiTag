/* 批 3 语义探针（非 12 静态门成员，文件名不以 verify_ 开头）
   目的：把 058 §1J（#12 A 组轻量站）/ §1K（#13 三列复制）/ §1F（#8 两开关标清）与 059 批 3
   的可执行语义抽出来跑一遍：
   - A 组 15 条 @match 齐全；SITE_ADAPTERS 仍是 6 个（没被顺手扩成适配器）
   - isLightSite 对 8 个域及其子域为真；对 B 组/C 组/既有三站为假
   - jvLinkifyLightRoot 在文本节点上就地替换、六态牌子跟在番号后、幂等、跳过 script/超长文本
   - jvCopyTripleMagnets 三列格式（番号 \t 日期 \t 磁链）、日期读缓存、查不到写「未知」、
     勾选优先 / 无勾选回退全表 / 非 sukebei 早退
   - 第 7 个连击键 comboCopyTripleHotKey 默认 zz 且不与既有 6 键撞车；copyTriple 动作存在
   - #8 两个开关的 tip 已标清且 id / 默认值未动
   本机无 jsdom（require('jsdom') 抛 no jsdom），故内置一个仅覆盖本探针所需 API 的迷你 DOM。 */
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? ' :: ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}

const src = path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const t = fs.readFileSync(src, 'utf8');

function sliceBetween(a, b) {
  const i = t.indexOf(a), j = t.indexOf(b, i + b.length);
  if (i < 0 || j < 0) throw new Error('slice not found: ' + a + ' .. ' + b);
  return t.slice(i, j);
}

/* ================= 迷你 DOM ================= */
class MNode {
  constructor(tag, owner) {
    this.nodeType = tag === '#text' ? 3 : (tag === '#fragment' ? 11 : 1);
    this.tagName = this.nodeType === 1 ? tag.toUpperCase() : undefined;
    this.ownerDocument = owner;
    this.childNodes = [];
    this.parentNode = null;
    this._attrs = {};
    this._text = '';
    this.checked = false;
    this.title = '';
    this.style = {
      cssText: '',
      setProperty() {}, removeProperty() {},
      getPropertyValue() { return ''; }, getPropertyPriority() { return ''; }
    };
  }
  get classList() {
    const self = this;
    return {
      contains(c) { return String(self._attrs.class || '').split(/\s+/).indexOf(c) !== -1; },
      add(c) { const s = new Set(String(self._attrs.class || '').split(/\s+/).filter(Boolean)); s.add(c); self._attrs.class = Array.from(s).join(' '); },
      remove(c) { const s = new Set(String(self._attrs.class || '').split(/\s+/).filter(Boolean)); s.delete(c); self._attrs.class = Array.from(s).join(' '); }
    };
  }
  set className(v) { this._attrs.class = String(v); }
  get className() { return this._attrs.class || ''; }
  get nodeValue() { return this.nodeType === 3 ? this._text : null; }
  set nodeValue(v) { if (this.nodeType === 3) this._text = String(v); }
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return i < 0 ? null : (this.parentNode.childNodes[i + 1] || null);
  }
  get textContent() {
    if (this.nodeType === 3) return this._text;
    return this.childNodes.map(c => c.textContent).join('');
  }
  set textContent(v) {
    if (this.nodeType === 3) { this._text = String(v); return; }
    this.childNodes.forEach(c => { c.parentNode = null; });
    this.childNodes = [];
    if (v !== '') this.appendChild(this.ownerDocument.createTextNode(v));
  }
  setAttribute(k, v) { this._attrs[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
  removeAttribute(k) { delete this._attrs[k]; }
  hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
  appendChild(n) {
    if (n.nodeType === 11) { n.childNodes.slice().forEach(c => this.appendChild(c)); return n; }
    if (n.parentNode) n.parentNode.removeChild(n);
    n.parentNode = this; this.childNodes.push(n); return n;
  }
  insertBefore(n, ref) {
    if (n.parentNode) n.parentNode.removeChild(n);
    n.parentNode = this;
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
    return n;
  }
  removeChild(n) {
    const i = this.childNodes.indexOf(n);
    if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; }
    return n;
  }
  replaceChild(n, old) {
    const i = this.childNodes.indexOf(old);
    if (i < 0) return old;
    old.parentNode = null;
    if (n.nodeType === 11) {
      const kids = n.childNodes.slice();
      n.childNodes = [];
      kids.forEach(c => { c.parentNode = this; });
      this.childNodes.splice(i, 1, ...kids);
      return old;
    }
    if (n.parentNode) n.parentNode.removeChild(n);
    this.childNodes[i] = n; n.parentNode = this;
    return old;
  }
  normalize() {
    const walk = (node) => {
      let prev = null;
      node.childNodes.slice().forEach(c => {
        if (c.nodeType === 3) {
          if (c._text === '') { node.removeChild(c); return; }
          if (prev && prev.nodeType === 3) { prev._text += c._text; node.removeChild(c); return; }
          prev = c;
        } else { prev = null; walk(c); }
      });
    };
    walk(this);
  }
  closest(sel) {
    /* 迷你 DOM 限定：真实的 Element.closest 支持逗号选择器组（"a, b"），
       早先这里把整串丢给 _matches，逗号导致正则不匹配、永远返回 null。
       源码里 p.closest(".jv-link, .jv-title-link") 这类用法很常见，
       探针必须同等支持，否则幂等/去重类断言会假 FAIL。 */
    const groups = String(sel).split(',').map(s => s.trim()).filter(Boolean);
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (groups.some(g => cur._matches(g))) return cur;
      cur = cur.parentNode;
    }
    return null;
  }
  /* 支持：tag / .cls / tag.cls / #id / [attr] / [attr="v"] / [attr^="p"] / :nth-child(n) / :checked */
  _matches(sel) {
    sel = String(sel).trim();
    if (!sel) return false;
    const pseudo = [];
    sel = sel.replace(/:(nth-child\(\d+\)|checked|not\([^)]*\))/g, (m, g) => { pseudo.push(g); return ''; });
    const m = sel.match(/^([a-zA-Z0-9_.\-]*)((?:\[[^\]]*\])*)$/);
    if (!m) return false;
    const compound = m[1], attrs = m[2] || '';
    if (compound) {
      const parts = compound.split('.');
      const tagOrId = parts.shift();
      if (tagOrId) {
        if (tagOrId[0] === '#') {
          if (this.getAttribute('id') !== tagOrId.slice(1)) return false;
        } else if (this.tagName !== tagOrId.toUpperCase()) return false;
      }
      for (const c of parts) if (c && !this.classList.contains(c)) return false;
    }
    const re = /\[([a-zA-Z-]+)(?:(\^?=)"([^"]*)")?\]/g;
    let a;
    while ((a = re.exec(attrs)) !== null) {
      if (!this.hasAttribute(a[1])) return false;
      if (a[2] === '=' && this.getAttribute(a[1]) !== a[3]) return false;
      if (a[2] === '^=' && String(this.getAttribute(a[1])).indexOf(a[3]) !== 0) return false;
    }
    for (const p of pseudo) {
      if (p === 'checked') { if (!this.checked) return false; }
      else if (p.indexOf('nth-child(') === 0) {
        const n = parseInt(p.slice(10, -1), 10);
        const parent = this.parentNode;
        if (!parent) return false;
        const sibs = parent.childNodes.filter(x => x.nodeType === 1);
        if (sibs.indexOf(this) !== n - 1) return false;
      } else return false;
    }
    return !!(compound || attrs || pseudo.length);
  }
  querySelectorAll(selector) {
    const groups = String(selector).split(',').map(s => s.trim()).filter(Boolean);
    const chainOf = (g) => g.split(/\s+/).filter(Boolean);
    const matchChain = (node, parts) => {
      let i = parts.length - 1, cur = node;
      if (!cur || cur.nodeType !== 1 || !cur._matches(parts[i])) return false;
      i--; cur = cur.parentNode;
      while (i >= 0) {
        while (cur && !(cur.nodeType === 1 && cur._matches(parts[i]))) cur = cur.parentNode;
        if (!cur) return false;
        i--; cur = cur.parentNode;
      }
      return true;
    };
    const res = [];
    const walk = (n) => n.childNodes.forEach(c => {
      if (c.nodeType === 1) {
        if (groups.some(g => { const parts = chainOf(g); return matchChain(c, parts); })) res.push(c);
        walk(c);
      }
    });
    walk(this);
    return res;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
class MDocument {
  constructor() {
    this.documentElement = new MNode('html', this);
    this.body = new MNode('body', this);
    this.documentElement.appendChild(this.body);
  }
  createElement(tag) { return new MNode(tag, this); }
  createTextNode(txt) { const n = new MNode('#text', this); n._text = String(txt); return n; }
  createDocumentFragment() { return new MNode('#fragment', this); }
  createTreeWalker(root, whatToShow, filter) {
    const all = [];
    const walk = (n) => n.childNodes.forEach(c => {
      if (c.nodeType === 3) all.push(c); else if (c.nodeType === 1) walk(c);
    });
    walk(root);
    let idx = -1;
    const accept = (filter && filter.acceptNode) ? filter.acceptNode : () => 1;
    return {
      nextNode() {
        while (++idx < all.length) {
          const n = all[idx];
          if (accept(n) === 1) return n;
        }
        return null;
      }
    };
  }
  querySelectorAll(s) { return this.documentElement.querySelectorAll(s); }
  querySelector(s) { return this.documentElement.querySelector(s); }
}

/* ================= 1. 头部覆盖 ================= */
console.log('=== 1. A 组 @match 与 SITE_ADAPTERS 边界 ===');
const matches = (t.match(/^\/\/\s*@match\s+(\S+)\s*$/gm) || []).map(l => l.replace(/^\/\/\s*@match\s+/, '').trim());
ok('@match 总数 28（13 原有 + 15 A 组）', matches.length === 28, 'got=' + matches.length);
const A_HOSTS = ['javlibrary.com', 'jinjier.art', 'fc2cmadb.com', 'manko.fun', 'v.anxia.com', 'sehuatang.net', 'u3c3.com', 'u9a9.com'];
const missing = A_HOSTS.filter(h => !matches.some(m => m.indexOf(h) !== -1));
ok('A 组 8 个域全部进了 @match', missing.length === 0, 'missing=' + JSON.stringify(missing));
ok('废弃旧名 fc2ppvdb.com 未进 @match', !matches.some(m => m.indexOf('fc2ppvdb') !== -1));
ok('B 组 missav.com / avbase.net 未进 @match（本轮只登记）',
  !matches.some(m => m.indexOf('missav.com') !== -1) && !matches.some(m => m.indexOf('avbase.net') !== -1));
const adapterBlock = sliceBetween('const SITE_ADAPTERS = [', 'const activeAdapter =');
const adapterIds = adapterBlock.match(/\bid:\s*['"][^'"]+['"]/g) || [];
ok('SITE_ADAPTERS 仍是 6 个（A 组没有被顺手写成适配器）', adapterIds.length === 6, 'got=' + adapterIds.length);
ok('SITE_ADAPTERS 仍是原来那 6 个 id',
  JSON.stringify(adapterIds.map(s => s.replace(/^id:\s*['"]|['"]$/g, ''))) ===
  JSON.stringify(['fc2dbNet', 'javday', 'jav321', 'javranking', 'fd2ppv', 'sukebei']),
  JSON.stringify(adapterIds.map(s => s.replace(/^id:\s*['"]|['"]$/g, ''))));
ok('A 组域名没有出现在 SITE_ADAPTERS 里',
  A_HOSTS.every(h => adapterBlock.indexOf(h) === -1));

/* ================= 2. isLightSite 判定 ================= */
console.log('=== 2. isLightSite 判定 ===');
const lightBlock = sliceBetween('const JV_LIGHT_SITE_HOSTS = Object.freeze([', '// 批次二 HOTKEY-DEFAULT');
const mkLight = new Function('isNewSite', 'isJavDb', 'isJavBus', 'window', lightBlock + '\nreturn isLightSite;');
const at = (host, o) => mkLight(!!(o && o.newSite), !!(o && o.javdb), !!(o && o.javbus), { location: { hostname: host } });
['www.javlibrary.com', 'javlibrary.com', 'jinjier.art', 'fc2cmadb.com', 'www.fc2cmadb.com',
 'manko.fun', 'v.anxia.com', 'sehuatang.net', 'www.sehuatang.net', 'u3c3.com', 'u9a9.com']
  .forEach(h => ok('isLightSite(' + h + ') 为真', at(h) === true));
['missav.com', 'www.avbase.net', '115.com', 'javdb.com', 'www.javbus.com', 'sukebei.nyaa.si',
 'notjavlibrary.com', 'evil-jinjier.art.attacker.com']
  .forEach(h => ok('isLightSite(' + h + ') 为假', at(h) === false));
ok('已有站点即使域名叫得上也不算轻量站（isNewSite 优先）', at('javlibrary.com', { newSite: true }) === false);
ok('javdb 上不算轻量站', at('javlibrary.com', { javdb: true }) === false);

/* ================= 3. 文本层就地替换 ================= */
console.log('=== 3. jvLinkifyLightRoot / jvLinkifyLightTextNode ===');
const codeBlock = sliceBetween('const JV_CODE_PATTERNS', 'unsafeWindow.gmHttp = window.gmHttp = new class {');
const codeApi = new Function('window', 'unsafeWindow', 'storageManager', 'GM_xmlhttpRequest', 'location', 'setTimeout',
  codeBlock + '\nreturn { jvExtractCarCode };')({}, {}, { getSetting: () => Promise.resolve({}) }, () => {}, { href: 'https://x/' }, setTimeout);

const iconsBlock = sliceBetween('const JV_STATE_ICONS', 'function jvApplyColor');
const mountBlock = sliceBetween('function jvMountStateIcon(anchor)', 'function jvForceDownloadedIcon(anchor)');
const titleCodeReBlock = sliceBetween('function jvTitleCodeRe(code)', '/* 记住「番号 → 标题链接」');
const rememberBlock = sliceBetween('function jvTitleLinkRemember(code, a)', '/* 在 root 里找第一段含该番号的纯文本节点');
const lightFns = sliceBetween('function jvLinkifyLightTextNode(node, code)', 'let __jvLocalCodeSet = null;');

const doc = new MDocument();
const mockWin = { __jvStatusMap: new Map(), __jvTitleLinks: new Map(), __jvEmbyItemMap: new Map() };
const lightApi = new Function('window', 'document', 'NodeFilter', 'isLightSite', 'jvRenderGateOpen', 'jvLinkCfg', 'jvExtractCarCode',
  iconsBlock + mountBlock + titleCodeReBlock + rememberBlock + lightFns +
  '\nreturn { jvLinkifyLightRoot, jvLinkifyLightTextNode };')(
  mockWin, doc,
  { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3 },
  true,
  () => true,
  () => ({ color: '#236ED0FF', existColor: '#2A7B5FFF' }),
  codeApi.jvExtractCarCode
);

const d1 = doc.createElement('div');
d1.appendChild(doc.createTextNode('【高清】ABP-340 无码流出'));
doc.body.appendChild(d1);
const n1 = lightApi.jvLinkifyLightRoot(doc.body);
const la = doc.querySelector('.jv-light-link');
ok('正文番号被就地换成链接', n1 === 1 && !!la, 'n=' + n1);
ok('R-22 链接首个子节点就是番号本身', !!la && la.firstChild && la.firstChild.nodeValue === 'ABP-340', la && JSON.stringify(la.textContent));
ok('链接带 data-jv-light-link 哨兵', la && la.getAttribute('data-jv-light-link') === '1');
ok('链接 class 是 jv-title-link（与 #1 同一条点击/还原链路）', la && la.classList.contains('jv-title-link'));
const prevOf = (n) => {
  if (!n || !n.parentNode) return null;
  const i = n.parentNode.childNodes.indexOf(n);
  return i > 0 ? n.parentNode.childNodes[i - 1] : null;
};
ok('前缀文本保留', !!prevOf(la) && prevOf(la).textContent === '【高清】', prevOf(la) && JSON.stringify(prevOf(la).textContent));
ok('R-22 六态牌子在链接内部（紧贴番号，不甩到行尾）', !!la && !!la.querySelector('.jv-state-icon'));
ok('R-22 六态牌子文本正确', !!la && !!la.querySelector('.jv-state-icon') && la.querySelector('.jv-state-icon').textContent === '⚪',
  la && JSON.stringify(la.textContent));
ok('尾随正文没丢', d1.textContent.indexOf('无码流出') !== -1, JSON.stringify(d1.textContent));
ok('二次调用幂等（返回 0）', lightApi.jvLinkifyLightRoot(doc.body) === 0);
ok('已链接区域不再重复处理', doc.querySelectorAll('.jv-light-link').length === 1);

const d2 = doc.createElement('div');
const sc = doc.createElement('script');
sc.appendChild(doc.createTextNode('var x = "SSIS-001";'));
d2.appendChild(sc);
const longText = 'ABP-999 ' + new Array(320).join('x');
d2.appendChild(doc.createTextNode(longText));
doc.body.appendChild(d2);
ok('script 内文本不处理、超 300 字长文本不处理', lightApi.jvLinkifyLightRoot(doc.body) === 0);

const d3 = doc.createElement('div');
d3.appendChild(doc.createTextNode('随便一段没有任何番号的中文说明文字'));
doc.body.appendChild(d3);
ok('无番号文本不产生链接', lightApi.jvLinkifyLightRoot(doc.body) === 0);

const d4 = doc.createElement('div');
const inner = doc.createElement('div');
inner.setAttribute('data-jv-code', 'MIDE-123');
inner.appendChild(doc.createTextNode('MIDE-123'));
d4.appendChild(inner);
doc.body.appendChild(d4);
ok('普通容器内番号可被链接化', lightApi.jvLinkifyLightRoot(doc.body) >= 1);
ok('已存在于 a.jv-link 里的不重复包', (function () {
  const d5 = doc.createElement('div');
  const a5 = doc.createElement('a');
  a5.className = 'jv-link';
  a5.setAttribute('data-jv-code', 'PRED-906');
  a5.appendChild(doc.createTextNode('PRED-906'));
  d5.appendChild(a5);
  doc.body.appendChild(d5);
  const before = doc.querySelectorAll('.jv-light-link').length;
  lightApi.jvLinkifyLightRoot(doc.body);
  return doc.querySelectorAll('.jv-light-link').length === before;
})());

/* R-19（m03357）+ R-22（m04557）：
   ① 整段 <a> 文本就是番号（u3c3/主页式短标题）→ 就地升级该 <a>，保留原 href，不套娃；
   ② 番号只是长标题里的一段（磁链站常态）→ 在番号位置切出 <span>（不套 <a>），站点 <a> 与 href 原样保留。
   两条的共同硬约束：绝不出现 <a> 套 <a>，且番号自己成为那段彩色文字、六态牌子紧跟其后。 */
ok('R-22 整段就是番号时仍就地升级（保留原 href、不套娃）', (function () {
  const d6 = doc.createElement('div');
  const a6 = doc.createElement('a');
  a6.setAttribute('href', '/view?id=abc');
  a6.appendChild(doc.createTextNode('START-672'));
  d6.appendChild(a6);
  doc.body.appendChild(d6);
  lightApi.jvLinkifyLightRoot(doc.body);
  return a6.getAttribute('data-jv-code') === 'START-672' &&
    a6.getAttribute('data-jv-keep-href') === '1' &&
    a6.getAttribute('href') === '/view?id=abc' &&
    a6.querySelectorAll('a').length === 0 &&
    !!a6.querySelector('.jv-state-icon');
})());
ok('R-22 长标题里的番号切成 span（不套 <a>、站点 href 保留、牌子在 span 内）', (function () {
  const d7 = doc.createElement('div');
  const a7 = doc.createElement('a');
  a7.setAttribute('href', '/view?id=long');
  a7.appendChild(doc.createTextNode('IMG 番号 HEYZO-4014 彼女の妹と温泉旅'));
  d7.appendChild(a7);
  doc.body.appendChild(d7);
  lightApi.jvLinkifyLightRoot(doc.body);
  const sp = a7.querySelector('.jv-title-link[data-jv-ours-span="1"]');
  return !!sp &&
    sp.getAttribute('data-jv-code') === 'HEYZO-4014' &&
    (sp.firstChild && sp.firstChild.nodeValue === 'HEYZO-4014') &&
    !!sp.querySelector('.jv-state-icon') &&
    a7.getAttribute('href') === '/view?id=long' &&
    a7.getAttribute('data-jv-code') === null &&
    a7.querySelectorAll('a').length === 0 &&
    doc.querySelectorAll('a a').length === 0;
})());
ok('R-22 已处理的链接不会被第二次再处理（幂等）', (function () {
  const n0 = doc.querySelectorAll('[data-jv-keep-href], [data-jv-ours-span]').length;
  lightApi.jvLinkifyLightRoot(doc.body);
  return doc.querySelectorAll('[data-jv-keep-href], [data-jv-ours-span]').length === n0;
})());
ok('R-22 还原对 keep-href 只摘标记、不删节点', (function () {
  const a8 = doc.querySelector('[data-jv-keep-href]');
  if (!a8) return false;
  const restoreBlock = sliceBetween('function jvRestoreLinks() {', 'function jvCreateLink(code, status) {');
  const keepIdx = restoreBlock.indexOf('data-jv-keep-href');
  const removeIdx = restoreBlock.indexOf('parent.removeChild(link)');
  return keepIdx !== -1 && removeIdx !== -1 && keepIdx < removeIdx;
})());
ok('R-22 还原对 ours-span 换回文本节点（不删站点 <a>）', (function () {
  const restoreBlock = sliceBetween('function jvRestoreLinks() {', 'function jvCreateLink(code, status) {');
  const spanIdx = restoreBlock.indexOf('data-jv-ours-span');
  const keepIdx = restoreBlock.indexOf('data-jv-keep-href');
  return spanIdx !== -1 && spanIdx < keepIdx &&
    restoreBlock.indexOf('replaceChild(document.createTextNode(link.textContent', spanIdx) !== -1;
})());
ok('R-19 点击委托对 keep-href 无修饰键放行（站点自己的跳转生效）', (function () {
  const clickBlock = sliceBetween('document.addEventListener("click"', 'document.addEventListener("contextmenu"');
  /* R-26 后点击委托拆成两段：先 ours-span（必须接管跳转），再 keep-href（放行站点 href）。
     这里只看 keep-href 那一段内部，放行判断必须在它自己的 e.preventDefault() 之前。 */
  const keepIdx = clickBlock.indexOf('if (a.getAttribute("data-jv-keep-href"))');
  if (keepIdx === -1) return false;
  const branch = clickBlock.slice(keepIdx);
  const preventIdx = branch.indexOf('e.preventDefault()');
  return preventIdx !== -1 && preventIdx < 400 &&
    /!jvModPressed\(e,\s*cfgKeep\.selfModKey\)\s*&&\s*!jvModPressed\(e,\s*cfgKeep\.secondaryModKey\)\)\s*return;/.test(branch);
})());
ok('R-26 ours-span 点击必须接管跳转（不再放行站点 href）', (function () {
  const clickBlock = sliceBetween('document.addEventListener("click"', 'document.addEventListener("contextmenu"');
  const spanIdx = clickBlock.indexOf('data-jv-ours-span');
  if (spanIdx === -1) return false;
  const branch = clickBlock.slice(spanIdx, spanIdx + 900);
  // 该分支进入后必须先 preventDefault + stopPropagation，且期间没有任何 return 放行
  const head = branch.slice(0, branch.indexOf('jvMarkVisited'));
  return head.indexOf('e.preventDefault()') !== -1 && head.indexOf('e.stopPropagation()') !== -1 &&
    !/\)\s*return;/.test(head);
})());

/* ================= 4. 三列复制 ================= */
console.log('=== 4. jvCopyTripleMagnets 三列复制 ===');
const tripleBlock = sliceBetween('function jvCopyTripleMagnets()', 'function jvComboActions(){');
function buildSukebei(withCheck) {
  const d = new MDocument();
  const table = d.createElement('table');
  table.className = 'torrent-list';
  const tbody = d.createElement('tbody');
  table.appendChild(tbody);
  const rows = [
    { title: '[LTX无码破坏] ABP-340 标题一', mags: ['magnet:?xt=urn:btih:AAA1', 'magnet:?xt=urn:btih:AAA2'] },
    { title: 'SSIS-001 标题二', mags: ['magnet:?xt=urn:btih:BBB1'] },
    { title: '看不出来是什么的标题', mags: ['magnet:?xt=urn:btih:CCC1'] }
  ];
  rows.forEach((r, i) => {
    const tr = d.createElement('tr');
    const td1 = d.createElement('td');
    const cb = d.createElement('input');
    cb.setAttribute('type', 'checkbox');
    if (withCheck && i === 0) cb.checked = true;
    td1.appendChild(cb);
    const td2 = d.createElement('td');
    const a2 = d.createElement('a');
    a2.setAttribute('href', '/view/' + i);
    a2.appendChild(d.createTextNode(r.title));
    td2.appendChild(a2);
    const td3 = d.createElement('td');
    r.mags.forEach(href => {
      const ma = d.createElement('a');
      ma.setAttribute('href', href);
      td3.appendChild(ma);
    });
    tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
    tbody.appendChild(tr);
  });
  d.body.appendChild(table);
  return d;
}
function runTriple(docArg, host, opts) {
  const out = { info: [], ok: [], err: [], clip: null };
  const w = { location: { hostname: host }, __jvStatusMap: new Map() };
  const fn = new Function('window', 'document', 'activeAdapter', 'show', 'GM_setClipboard',
    'jvReadReleaseCache', 'jvExtractCarCode', 'navigator',
    tripleBlock + '\nreturn jvCopyTripleMagnets;')(
    w, docArg,
    (opts && opts.adapter) || null,
    { info: m => out.info.push(m), ok: m => out.ok.push(m), error: m => out.err.push(m) },
    s => { out.clip = s; },
    () => ({ 'ABP-340': { date: '2019-05-17' }, 'SSIS-001': { date: '2020-01-02' } }),
    codeApi.jvExtractCarCode,
    { clipboard: { writeText: () => {} } }
  );
  out.n = fn();
  return out;
}
const rAll = runTriple(buildSukebei(false), 'sukebei.nyaa.si');
const linesAll = (rAll.clip || '').split('\n');
ok('无勾选回退全表：3 行内 4 条磁链', rAll.n === 4 && linesAll.length === 4, 'n=' + rAll.n + ' lines=' + linesAll.length);
ok('三列用 TAB 分隔', linesAll[0] && linesAll[0].split('\t').length === 3, JSON.stringify(linesAll[0]));
ok('番号列取自标题（含方括号噪声也能剥）', linesAll[0] && linesAll[0].split('\t')[0] === 'ABP-340', JSON.stringify(linesAll[0]));
ok('日期列读 jv_release_date_cache', linesAll[0] && linesAll[0].split('\t')[1] === '2019-05-17', JSON.stringify(linesAll[0]));
ok('磁链列是原始 magnet', linesAll[0] && linesAll[0].split('\t')[2] === 'magnet:?xt=urn:btih:AAA1');
ok('一行多条磁链逐条展开', linesAll[1] && linesAll[1].split('\t')[2] === 'magnet:?xt=urn:btih:AAA2');
ok('第二行番号/日期正确', linesAll[2] && linesAll[2].split('\t')[0] === 'SSIS-001' && linesAll[2].split('\t')[1] === '2020-01-02', JSON.stringify(linesAll[2]));
ok('查不到日期的写「未知」', linesAll[3] && linesAll[3].split('\t')[1] === '未知', JSON.stringify(linesAll[3]));
ok('识别不出番号的写「未知」', linesAll[3] && linesAll[3].split('\t')[0] === '未知', JSON.stringify(linesAll[3]));
ok('成功提示带条数', rAll.ok.length === 1 && rAll.ok[0].indexOf('4 条') !== -1, JSON.stringify(rAll.ok));

const rChk = runTriple(buildSukebei(true), 'sukebei.nyaa.si');
ok('有勾选时只复制勾选行（2 条）', rChk.n === 2, 'n=' + rChk.n);
ok('勾选行内容正确', (rChk.clip || '').indexOf('ABP-340') === 0 && (rChk.clip || '').indexOf('SSIS-001') === -1);

const rNot = runTriple(buildSukebei(false), 'javdb.com');
ok('非 sukebei 早退返回 0', rNot.n === 0 && rNot.clip === null);
ok('非 sukebei 有提示', rNot.info.length === 1 && rNot.info[0].indexOf('Sukebei') !== -1, JSON.stringify(rNot.info));

const rEmpty = runTriple((function () {
  const d = new MDocument();
  const tb = d.createElement('table'); tb.className = 'torrent-list';
  const tb2 = d.createElement('tbody'); tb.appendChild(tb2); d.body.appendChild(tb);
  return d;
})(), 'sukebei.nyaa.si');
ok('全表无磁链提示「未找到磁链」', rEmpty.n === 0 && rEmpty.info.some(m => m.indexOf('未找到磁链') !== -1), JSON.stringify(rEmpty.info));

const rAdapter = runTriple(buildSukebei(true), 'idle.example', { adapter: { id: 'sukebei' } });
ok('activeAdapter.id==="sukebei" 时也算 sukebei', rAdapter.n === 2, 'n=' + rAdapter.n);

/* ================= 5. 第 7 个连击键 ================= */
console.log('=== 5. 第 7 个连击键与动作 ===');
const comboBlock = sliceBetween('const JV_COMBO_KEYS = [', 'const JV_COMBO_INTERVAL');
const comboKeys = comboBlock.match(/\{ k:'combo[A-Za-z0-9]+HotKey',\s*d:'([^']+)'/g) || [];
ok('JV_COMBO_KEYS 共 7 项', comboKeys.length === 7, 'got=' + comboKeys.length);
const defaults = comboKeys.map(s => (s.match(/d:'([^']+)'/) || [])[1]);
ok('7 个默认连击键互不重复', new Set(defaults).size === 7, JSON.stringify(defaults));
ok('第 7 键是 comboCopyTripleHotKey / zz / copyTriple',
  /\{ k:'comboCopyTripleHotKey', d:'zz', label:'[^']*', act:'copyTriple' \}/.test(t));
ok('zz 未与既有 ss/ww/ee/oo/aa/qq 撞车', defaults.indexOf('zz') === 6 && defaults.slice(0, 6).indexOf('zz') === -1);
const actionsBlock = sliceBetween('function jvComboActions(){', 'async function jvComboStart(){');
ok('jvComboActions 仍返回 7 个动作', (actionsBlock.match(/^[ \t]*[a-zA-Z0-9]+: function/mg) || []).length === 7,
  'got=' + (actionsBlock.match(/^[ \t]*[a-zA-Z0-9]+: function/mg) || []).length);
ok('copyTriple 动作转调 jvCopyTripleMagnets',
  /copyTriple: function\(\)\{ if\(typeof jvCopyTripleMagnets === 'function'\) jvCopyTripleMagnets\(\)/.test(actionsBlock));
ok('设置面板里有第 7 个连击输入框',
  /data-combo-key="comboCopyTripleHotKey" data-default-combo="zz"/.test(t));
ok('设置面板连击框总数 7', (t.match(/data-combo-key="combo[A-Za-z0-9]+HotKey"/g) || []).length === 7,
  'got=' + (t.match(/data-combo-key="combo[A-Za-z0-9]+HotKey"/g) || []).length);

/* ================= 6. #8 两开关标清 ================= */
console.log('=== 6. #8 两个发行日期开关标清 ===');
const qTip = (t.match(/id="enableReleaseDateQuery"[^>]*data-tip="([^"]*)"/) || [])[1] || '';
const cTip = (t.match(/id="enableReleaseCache"[^>]*data-tip="([^"]*)"/) || [])[1] || '';
ok('查询开关 tip 标了「查询总开关」', qTip.indexOf('查询总开关') !== -1, JSON.stringify(qTip.slice(0, 40)));
ok('缓存开关 tip 标了「缓存开关」', cTip.indexOf('缓存开关') !== -1, JSON.stringify(cTip.slice(0, 40)));
ok('缓存开关 tip 明确它不决定「要不要查」', cTip.indexOf('不影响') !== -1 && cTip.indexOf('要不要查') !== -1);
ok('查询开关 tip 讲清关掉就完全不出徽标', qTip.indexOf('徽标') !== -1 && qTip.indexOf('不') !== -1);
ok('两个开关 id 未改名', t.indexOf('id="enableReleaseDateQuery"') !== -1 && t.indexOf('id="enableReleaseCache"') !== -1);
ok('两个开关默认值未动（查询默认关、缓存默认开）',
  /id="enableReleaseDateQuery"/.test(t) && !/id="enableReleaseDateQuery"[^>]*checked/.test(t) &&
  /id="enableReleaseCache"/.test(t) && !/id="enableReleaseCache"[^>]*checked/.test(t));
ok('缓存键名未改', t.indexOf('"jv_release_date_cache"') !== -1);
ok('发行日期徽标样式类仍是 jv-release-date', t.indexOf('"jv-release-date"') !== -1);

/* ================= 7. 注入链路接入 A 组 ================= */
console.log('=== 7. 轻量站接入 jvRescan ===');
const rescanBlock = sliceBetween('function jvRescan(force)', 'function jvBindDelegates');
ok('jvRescan 有 isLightSite 早退分支', /if \(isLightSite\) \{/.test(rescanBlock));
ok('该分支调用 jvLinkifyLightPage', /jvLinkifyLightPage\(\)/.test(rescanBlock));
ok('该分支在卡片循环之前 return（不会空转 forEach）',
  rescanBlock.indexOf('isLightSite') < rescanBlock.indexOf('document.querySelectorAll(sel)'));
ok('jvLinkifyLightPage 受渲染门禁控制', /if \(!jvRenderGateOpen\(\)\) return 0;/.test(t));
ok('R-22 两个发行日期选择器已扩到本体链接（class 选择器，能选中 span）',
  (t.match(/el\.querySelector\("\.jv-link\[data-jv-code\], \.jv-title-link\[data-jv-code\]"\)/g) || []).length >= 2,
  'got=' + (t.match(/el\.querySelector\("\.jv-link\[data-jv-code\], \.jv-title-link\[data-jv-code\]"\)/g) || []).length);

console.log('=== RESULT ===');
console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail === 0 ? 0 : 1);
