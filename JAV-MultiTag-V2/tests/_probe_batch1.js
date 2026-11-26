/* 批 1 语义探针（非 12 静态门成员，文件名不以 verify_ 开头）
   目的：把 058 #1 条款 2/5/6/7 与 059 批 1 的可执行语义抽出来跑一遍：
   - jvLinkCfg().capsule 默认 false、capsuleEnabled=yes 时为真
   - jvMarkEmbyHitsAsHasDown 只写命中项、actionType 恒 hasDown、url 非空兜底
   - jvRestoreLinks 把 jv-title-link 换回纯文本、把胶囊摘掉、清 .jv-state-icon
   - jvMountStateIcon 幂等且贴在锚点之后；jvForceDownloadedIcon 改成 📥️
   本机无 jsdom，故内置一个仅覆盖本探针所需 API 的迷你 DOM。 */
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? ' :: ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}

const src = path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js');
const t = fs.readFileSync(src, 'utf8');
const YES = 'yes', NO = 'no';

function sliceBetween(a, b) {
  const i = t.indexOf(a), j = t.indexOf(b, i + 1);
  if (i < 0 || j < 0) throw new Error('slice not found: ' + a + ' .. ' + b);
  return t.slice(i, j);
}

/* ================= 迷你 DOM ================= */
class MNode {
  constructor(tag, owner) {
    this.nodeType = tag === '#text' ? 3 : 1;
    this.tagName = tag === '#text' ? undefined : tag.toUpperCase();
    this.ownerDocument = owner;
    this.childNodes = [];
    this.parentNode = null;
    this._attrs = {};
    this._text = '';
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
    if (n.parentNode) n.parentNode.removeChild(n);
    this.childNodes[i] = n; n.parentNode = this; old.parentNode = null;
    return old;
  }
  normalize() {
    const out = [];
    const walk = (node) => {
      node.childNodes.slice().forEach(c => {
        if (c.nodeType === 3) {
          if (c._text === '') { node.removeChild(c); return; }
          const prev = out[out.length - 1];
          if (prev && prev.nodeType === 3 && prev.parentNode === node) { prev._text += c._text; node.removeChild(c); return; }
          out.push(c);
        } else walk(c);
      });
    };
    walk(this);
  }
  /* 只支持本探针用到的几种选择器：tag / .cls / tag.cls / 任意组合 + [attr] / [attr="v"] */
  _matches(sel) {
    sel = sel.trim();
    const m = sel.match(/^([a-zA-Z0-9_.-]*)((?:\[[^\]]*\])*)$/);
    if (!m) return false;
    const compound = m[1], attrs = m[2] || '';
    if (compound) {
      const parts = compound.split('.');
      const tag = parts.shift();
      if (tag && this.tagName !== tag.toUpperCase()) return false;
      for (const c of parts) if (c && !this.classList.contains(c)) return false;
    }
    const re = /\[([a-zA-Z-]+)(?:="([^"]*)")?\]/g;
    let a;
    while ((a = re.exec(attrs)) !== null) {
      if (!this.hasAttribute(a[1])) return false;
      if (a[2] !== undefined && this.getAttribute(a[1]) !== a[2]) return false;
    }
    return !!(compound || attrs);
  }
  querySelectorAll(selector) {
    const sels = selector.split(',').map(s => s.trim()).filter(Boolean);
    const res = [];
    const walk = (n) => n.childNodes.forEach(c => {
      if (c.nodeType === 1) { if (sels.some(s => c._matches(s))) res.push(c); walk(c); }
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
  querySelectorAll(s) { return this.documentElement.querySelectorAll(s); }
  querySelector(s) { return this.documentElement.querySelector(s); }
}

/* ---------- 1. jvLinkCfg().capsule 默认值 ---------- */
console.log('=== 1. jvLinkCfg().capsule 默认与覆盖 ===');
const linkBlock = sliceBetween('let __jvLinkSettingCache = null;', 'function jvCreateLink(code, status)');
const mkCfg = new Function('window', 'storageManager', 'encodeURIComponent', 'decodeURIComponent', 'YES', 'NO', linkBlock +
  '\nreturn { jvLinkCfg };');
const mk = (ov) => mkCfg({ jvLinkCfgOverride: ov }, { getSetting: async () => ({}) }, encodeURIComponent, decodeURIComponent, YES, NO);
ok('capsule 默认 false', mk({}).jvLinkCfg({}).capsule === false, 'got=' + JSON.stringify(mk({}).jvLinkCfg({}).capsule));
ok('capsuleEnabled=yes 时为真', mk({ capsuleEnabled: YES }).jvLinkCfg({}).capsule === YES);
ok('capsuleEnabled=no 时为假', mk({ capsuleEnabled: NO }).jvLinkCfg({}).capsule === NO);
ok('linkifyText 默认 true 且未被破坏', mk({}).jvLinkCfg({}).linkifyText === true);

/* ---------- 2. 六态联动② 记录构造 ---------- */
console.log('=== 2. 六态联动② 写入记录构造 ===');
const markBlock = sliceBetween('async function jvMarkEmbyHitsAsHasDown', '// ===== V2-RELEASE-DATE-START =====');
let saved = null;
const mockSM = { saveCarList: async (recs) => { saved = recs; } };
const mockWindow = { location: { origin: 'https://sukebei.nyaa.si' }, __jvStatusMap: new Map() };
const mark = new Function('window', 'storageManager', 'clog', 'encodeURIComponent', markBlock + '\nreturn jvMarkEmbyHitsAsHasDown;')(
  mockWindow, mockSM, { warn: () => {}, log: () => {} }, encodeURIComponent);

(async () => {
  const n1 = await mark(['ABP-340', 'SSIS-001'], [null, { url: 'http://emby/web/index.html#!/item?id=9' }], (c, it) => (it && it.url) || '');
  ok('只写命中项（1 条）', n1 === 1 && saved && saved.length === 1, 'n=' + n1);
  ok('actionType 恒 hasDown', saved && saved[0].actionType === 'hasDown', JSON.stringify(saved && saved[0]));
  ok('carNum 正确', saved && saved[0].carNum === 'SSIS-001');
  ok('优先用 item.url', saved && saved[0].url === 'http://emby/web/index.html#!/item?id=9');
  ok('写后同步内存映射', mockWindow.__jvStatusMap.get('SSIS-001') === 'hasDown');

  saved = null;
  const n2 = await mark(['MIDE-123'], [{ url: '' }], () => '');
  ok('url 缺省有兜底（非空）', n2 === 1 && saved && /^https:\/\/sukebei\.nyaa\.si\/search\?q=MIDE-123$/.test(saved[0].url), saved && saved[0].url);

  saved = null;
  const n3 = await mark([], [], null);
  ok('空输入不写库', n3 === 0 && saved === null);

  saved = null;
  const n4 = await mark(['X-1'], [null], null);
  ok('全未命中不写库', n4 === 0 && saved === null);

  /* ---------- 3. DOM 级 ---------- */
  console.log('=== 3. DOM 级还原与六态挂载 ===');
  const doc = new MDocument();
  const iconsBlock = t.slice(t.indexOf('const JV_STATE_ICONS'), t.indexOf('function jvApplyColor'));
  const mountBlock = t.slice(t.indexOf('function jvMountStateIcon(anchor)'), t.indexOf('function jvTitleCodeRe(code)'));
  const restoreBlock = t.slice(t.indexOf('function jvRestoreLinks()'), t.indexOf('function jvCreateLink(code, status)'));
  const api = new Function('window', 'document',
    iconsBlock + 'function jvStateIcon_(){}\n' + mountBlock + restoreBlock +
    '\nreturn { jvRestoreLinks, jvMountStateIcon, jvForceDownloadedIcon };')(
    { __jvStatusMap: new Map(), __jvTitleLinks: new Map(), __jvEmbyItemMap: new Map() }, doc);

  const h1 = doc.createElement('h1'); h1.className = 'video-title';
  doc.body.appendChild(h1);
  const a1 = doc.createElement('a');
  a1.className = 'jv-title-link';
  a1.setAttribute('data-jv-code', 'ABP-340');
  a1.setAttribute('data-jv-status', 'favorite');
  a1.setAttribute('data-jv-state-icon', '⭐');
  a1.textContent = 'ABP-340';
  a1.appendChild(doc.createTextNode('ABP-340'));
  h1.appendChild(a1);
  h1.appendChild(doc.createTextNode(' 标题'));

  api.jvMountStateIcon(a1);
  /* R-22（m04557）：六态牌子从「链接的兄弟节点」改为「链接的最后一个子节点」——
     兄弟节点在长标题（多行链接）里会被排到整段文字末尾，用户看不到；子节点永远紧贴番号。 */
  ok('R-22 六态牌子挂在链接内部', !!a1.querySelector('.jv-state-icon') && a1.querySelector('.jv-state-icon').textContent === '⭐',
    'inside=' + (a1.querySelector('.jv-state-icon') && a1.querySelector('.jv-state-icon').textContent));
  api.jvMountStateIcon(a1);
  ok('jvMountStateIcon 幂等', doc.querySelectorAll('.jv-state-icon').length === 1);
  api.jvForceDownloadedIcon(a1);
  const sp = doc.querySelector('.jv-state-icon');
  ok('联动② 六态改成 📥️', sp.textContent === '📥️' && a1.getAttribute('data-jv-status') === 'hasDown' && sp.getAttribute('data-jv-status') === 'hasDown');

  const capHost = doc.createElement('div'); capHost.className = 'photo-info';
  doc.body.appendChild(capHost);
  const cap = doc.createElement('a');
  cap.className = 'jv-link';
  cap.setAttribute('data-jv-code', 'SSIS-001');
  cap.setAttribute('data-jv-state-icon', '📥️');
  cap.textContent = '🔗SSIS-001';
  capHost.appendChild(cap);
  api.jvMountStateIcon(cap);
  ok('胶囊也能挂六态', capHost.querySelectorAll('.jv-state-icon').length === 1);

  const hostCard = doc.createElement('div');
  hostCard.setAttribute('data-jv-injected', '1');
  doc.body.appendChild(hostCard);

  const n = api.jvRestoreLinks();
  ok('jvRestoreLinks 处理了 2 个链接', n === 2, 'n=' + n);
  ok('标题链接还原为纯文本', doc.querySelector('a.jv-title-link') === null);
  ok('还原后文字仍是番号', h1.textContent.indexOf('ABP-340') !== -1, JSON.stringify(h1.textContent));
  ok('胶囊被整体摘除（不留孤立番号）', doc.querySelector('a.jv-link') === null && capHost.textContent.indexOf('SSIS-001') === -1, JSON.stringify(capHost.textContent));
  ok('还原后无六态牌子残留', doc.querySelectorAll('.jv-state-icon').length === 0);
  ok('注入标记已清除', doc.querySelectorAll('[data-jv-injected]').length === 0);
  ok('幂等：再跑一次返回 0', api.jvRestoreLinks() === 0);

  console.log('\n=== RESULT === pass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
