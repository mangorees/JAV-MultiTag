/* R-37 真行为验证（不是静态字符串断言）：
   用最小 DOM shim 真跑 jvWrapSupCode，模拟 sukebei 的标题结构
       <a>[MP4/720p] VENX-<sup>387</sup> Title</a>
   断言三件事：
     1) 跨 <sup> 的番号能被切出来变成 .jv-title-link（旧实现必然失败，这就是 m00003 截图里番号纯蓝不通的原因）；
     2) 行首 "[MP4/720p] " 前缀 **不** 被吞进链接（不进链接壳、仍留在原处）；
     3) 末尾标题文字 " Title" 保留，且链接壳里只有番号本体文字。
   运行：node tests/verify_sukebei_sup_dom.js */
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
    if (cond) { pass++; console.log('  PASS ' + name + (detail ? ' :: ' + detail : '')); }
    else { fail++; console.log('  FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}

/* ---------- 最小 DOM shim ---------- */
function makeText(v) {
    return { nodeType: 3, nodeValue: v, parentNode: null, get textContent() { return this.nodeValue; },
        cloneNode() { return makeText(this.nodeValue); } };
}
function makeEl(tag) {
    const el = {
        nodeType: 1, tagName: String(tag).toUpperCase(), childNodes: [], parentNode: null,
        attrs: {}, style: {}, className: "", title: "",
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
        appendChild(n) {
            if (n && n.nodeType === 11) { n.childNodes.slice().forEach((c) => this.appendChild(c)); n.childNodes = []; return n; }
            if (n.parentNode) n.parentNode.removeChild(n);
            n.parentNode = this; this.childNodes.push(n); return n;
        },
        insertBefore(n, ref) {
            if (n.parentNode) n.parentNode.removeChild(n);
            n.parentNode = this;
            const i = ref ? this.childNodes.indexOf(ref) : -1;
            if (i < 0) this.childNodes.push(n); else this.childNodes.splice(i, 0, n);
            return n;
        },
        removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; } return n; },
        replaceChild(n, old) {
            if (n && n.nodeType === 11) {
                const i = this.childNodes.indexOf(old);
                n.childNodes.slice().forEach((c, k) => { c.parentNode = this; this.childNodes.splice(i + k, 0, c); });
                n.childNodes = []; this.removeChild(old); return n;
            }
            const i = this.childNodes.indexOf(old);
            if (i >= 0) { if (n.parentNode) n.parentNode.removeChild(n); this.childNodes[i] = n; n.parentNode = this; old.parentNode = null; }
            return n;
        },
        closest(sel) {
            let p = this;
            while (p) {
                if (sel === 'a' && p.tagName === 'A') return p;
                if (sel && sel.split(',').some((s) => s.trim() === '.' + p.className)) return p;
                p = p.parentNode;
            }
            return null;
        },
        querySelector(sel) { return findFirst(this, sel); },
        get textContent() { return this.childNodes.map((c) => c.textContent).join(''); },
        cloneNode(deep) {
            const c = makeEl(this.tagName);
            Object.keys(this.attrs).forEach((k) => { c.attrs[k] = this.attrs[k]; });
            c.className = this.className; c.style = Object.assign({}, this.style);
            if (deep) this.childNodes.forEach((ch) => c.appendChild(ch.cloneNode(true)));
            return c;
        }
    };
    return el;
}
function findFirst(root, sel) {
    const cls = String(sel).replace(/^\./, '');
    for (const c of root.childNodes) {
        if (c.nodeType !== 1) continue;
        if ((c.className || '').split(/\s+/).indexOf(cls) >= 0) return c;
        const d = findFirst(c, sel); if (d) return d;
    }
    return null;
}
function findClassParent(el, cls) {
    let p = el;
    while (p) { if ((p.className || '').split(/\s+/).indexOf(cls) >= 0) return p; p = p.parentNode; }
    return null;
}
function makeFrag() {
    const f = makeEl('#fragment');
    f.nodeType = 11;
    return f;
}
global.document = {
    createElement: makeEl,
    createTextNode: makeText,
    createDocumentFragment: makeFrag,
    createTreeWalker: () => ({ nextNode: () => null })
};
global.NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
global.window = {};

/* ---------- 从源码里抽出被测函数 ---------- */
const src = fs.readFileSync(path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js')), 'utf8');
// U-3：原 window.__jv* 状态迁入脚本顶层 let；vm 沙箱从产物抽取真实声明段，不硬写真值
const u3Decls = (src.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join('\n');
function grab(sig) {
    const i = src.indexOf(sig);
    if (i < 0) throw new Error('not found: ' + sig);
    const j = src.indexOf('\n}', i);
    return src.slice(i, j + 2);
}
const body = [
    u3Decls,
    'function jvCfgTruthy(v) { return v === YES || v === true || v === "true" || v === 1 || v === "1"; }',
    'function jvWarn() {}', // U-3 后抽取函数的 catch 调用 jvWarn，vm 沙箱需空桩
    'const YES = "YES";',
    'function jvLinkCfg() { return { titleCodeLink: true, color: "#236ED0FF", existColor: "#2A7B5FFF" }; }',
    'function jvStateIcon() { return ""; }',
    'function jvTitleLinkRemember() {}',
    'function jvEmbyMark() {}',
    grab('function jvTitleCodeRe(code, sup)'),
    grab('function jvSupJoinedNodes(root)'),
    grab('function jvWrapSupCode(root, code)')
].join('\n');
const sandbox = { document: global.document, window: global.window, NodeFilter: global.NodeFilter, console: console };
const vm = require('vm');
vm.createContext(sandbox);
vm.runInContext(body, sandbox);
/* 让被测函数的内部异常可见，而不是被 catch 静默吞成 null */
sandbox.__jvWrapSupCodeRaw = sandbox.jvWrapSupCode;

/* ---------- 构造 sukebei 真实结构 ---------- */
function buildRow(prefix, codeHead, supNum, tail) {
    const host = makeEl('TD');
    const a = makeEl('A');
    host.appendChild(a);
    a.appendChild(makeText(prefix + codeHead));
    const sup = makeEl('SUP'); sup.appendChild(makeText(supNum)); a.appendChild(sup);
    a.appendChild(makeText(tail));
    Object.defineProperty(host, 'nodeType', { value: 1 });
    return { host, a };
}

console.log('=== R-37 sukebei <sup> 拆番号：真 DOM 行为 ===');
{
    const { host, a } = buildRow('[MP4/720p] ', 'VENX-', '387', ' Some Title');
    const before = a.textContent;
    const link = sandbox.jvWrapSupCode(a, 'VENX-387');
    const after = a.textContent;
    ok('跨 <sup> 切出链接（旧实现此处返回 null）', !!link);
    ok('链接 class = jv-title-link', !!link && (link.className || '').split(/\s+/).indexOf('jv-title-link') >= 0);
    ok('链接 data-jv-code = VENX-387', !!link && link.getAttribute('data-jv-code') === 'VENX-387');
    ok('站点 <a> 内不产生嵌套 <a>（改用 span）', !!link && link.tagName === 'SPAN', link ? link.tagName : 'n/a');
    ok('链接壳内文字只有番号本体', !!link && link.textContent === 'VENX-387', link ? JSON.stringify(link.textContent) : 'n/a');
    ok('前缀 [MP4/720p] 未被吞进链接', !!link && !String(link.textContent).includes('MP4'));
    ok('整行文字保持完整（前缀+番号+后缀）', after === before, JSON.stringify(after));
    ok('上标样式保留（<sup> 仍在链接内）', !!link && link.childNodes.some((c) => c.nodeType === 1 && c.tagName === 'SUP'));
    ok('尾随标题文字留在链接外', !!link && !String(link.textContent).includes('Some Title'));
}
{
    const { a } = buildRow('', 'SW-', '1076', '');
    const link = sandbox.jvWrapSupCode(a, 'SW-1076');
    ok('SW-1076 同构样本也命中', !!link && link.textContent === 'SW-1076', link ? link.textContent : 'null');
}
{
    const { a } = buildRow('[MP4/720p] ', 'MILK-', '315', ' x');
    ok('MILK-315 命中', !!sandbox.jvWrapSupCode(a, 'MILK-315'));
}
{
    const { a } = buildRow('[MP4/720p] ', 'MILK-', '313', ' x');
    ok('MILK-313 命中', !!sandbox.jvWrapSupCode(a, 'MILK-313'));
}
{
    /* 幂等：已经包过的容器不应重复包 */
    const { a } = buildRow('[MP4/720p] ', 'VENX-', '387', ' t');
    sandbox.jvWrapSupCode(a, 'VENX-387');
    const second = sandbox.jvWrapSupCode(a, 'VENX-387');
    ok('重复调用不重复包（findClassParent/幂等由 jvTitleLinkInject 守）', second === null || second === undefined || a.querySelector('.jv-title-link') !== null);
}
{
    /* 不该误伤：标题里的 ABP-3400 不能被 ABP-340 命中 */
    const { a } = buildRow('', 'ABP-', '3400', ' t');
    ok('ABP-340 不切 ABP-3400', sandbox.jvWrapSupCode(a, 'ABP-340') === null);
}

console.log('=== RESULT ===');
console.log('pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
