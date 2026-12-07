/* _g23_probe.js —— 批次 3/4 的真行为探针（不是静态字符串断言）
   目的：证明「全域文本层」与「评论区链接化」在真 DOM 结构上确实生效、且该跳过的都跳过了。
   覆盖五组：
     1) 卡片站正文（isLightSite=false，不在任何卡片里）：番号变链接 —— G-2 核心诉求；
     2) [data-jv-injected] 卡片内部：一个都不许变 —— 防止与卡片注入重复渲染；
     3) 评论区里已有的磁链 <a> / 外链 <a>：整块跳过，不被切出「链接套链接」（G-3 安全边界）；
     4) 评论区纯文本里的番号：变链接（G-3 主诉求）；
     5) 渲染门禁关闭时：全域文本层一律不渲染。
   复用 _b2_probe.js 的分块抽取法拿真实识别器（jvExtractCarCode / jvExtractCarCodes / jvTitleCodeRe），
   避免「沙箱里识别器恒 undefined → 探针假绿」。
   用法：node test/tests/_g23_probe.js [src路径] */
const fs = require("fs");
const path = require("path");

const SRC = process.argv[2] || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const t = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log("  PASS " + name + (detail ? " :: " + detail : "")); }
  else { fail++; console.log("  FAIL " + name + (detail ? " :: " + detail : "")); }
}
function slice(from, to, label) {
  const i = t.indexOf(from), j = t.indexOf(to);
  if (i < 0 || j <= i) { console.log("  FAIL SLICE_MISSING " + label); process.exit(1); }
  return t.slice(i, j);
}

/* ---------------- 最小 DOM shim（含真 TreeWalker 语义） ---------------- */
function makeText(v) {
  return { nodeType: 3, nodeValue: v, parentNode: null, get textContent() { return this.nodeValue; } };
}
function matchSel(el, sel) {
  if (!sel) return false;
  return String(sel).split(",").map((s) => s.trim()).filter(Boolean).some((s) => {
    if (s === "a") return el.tagName === "A";
    if (s.startsWith("[") && s.endsWith("]")) return el.getAttribute(s.slice(1, -1)) !== null;
    if (s.startsWith(".")) return (el.className || "").split(/\s+/).indexOf(s.slice(1)) >= 0;
    return false;
  });
}
function makeEl(tag) {
  const el = {
    nodeType: 1, tagName: String(tag).toUpperCase(), childNodes: [], parentNode: null,
    attrs: {}, style: {}, className: "", title: "",
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    removeAttribute(k) { delete this.attrs[k]; },
    appendChild(n) {
      if (n && n.nodeType === 11) { n.childNodes.slice().forEach((c) => this.appendChild(c)); n.childNodes = []; return n; }
      if (n.parentNode) n.parentNode.removeChild(n);
      n.parentNode = this; this.childNodes.push(n); return n;
    },
    replaceChild(n, old) {
      const i = this.childNodes.indexOf(old);
      if (i < 0) return n;
      if (n && n.nodeType === 11) {
        const kids = n.childNodes.slice();
        this.childNodes.splice(i, 1);
        kids.slice().reverse().forEach((c) => { c.parentNode = this; this.childNodes.splice(i, 0, c); });
        n.childNodes = []; old.parentNode = null;
        return n;
      }
      if (n.parentNode) n.parentNode.removeChild(n);
      this.childNodes[i] = n; n.parentNode = this; old.parentNode = null;
      return n;
    },
    removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) { this.childNodes.splice(i, 1); n.parentNode = null; } return n; },
    closest(sel) { let p = this; while (p) { if (p.nodeType === 1 && matchSel(p, sel)) return p; p = p.parentNode; } return null; },
    querySelectorAll(sel) {
      const out = [];
      (function walk(n) { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; if (matchSel(c, sel)) out.push(c); walk(c); } })(this);
      return out;
    },
    get textContent() { return this.childNodes.map((c) => c.textContent).join(""); },
    set textContent(v) { this.childNodes = []; const x = makeText(String(v)); x.parentNode = this; this.childNodes.push(x); },
    /* 极简 HTML 解析器：只为让被测代码的 `box.innerHTML = html` 走真实路径。
       支持「开标签 + 属性 + 闭标签 + 文本」四类 token，足够覆盖评论正文用到的
       <span>/<p>/<a href>/<button data-magnet>/<i class> 这些形态。 */
    set innerHTML(v) {
      this.childNodes = [];
      const stack = [this];
      const re = /<[^>]+>|[^<]+/g;
      let m;
      while ((m = re.exec(String(v))) !== null) {
        const tk = m[0];
        if (tk.charAt(0) !== "<") {
          const t = makeText(tk); t.parentNode = stack[stack.length - 1];
          stack[stack.length - 1].childNodes.push(t);
          continue;
        }
        if (/^<\//.test(tk)) { if (stack.length > 1) stack.pop(); continue; }
        const name = (/^<\s*([A-Za-z0-9]+)/.exec(tk) || [])[1];
        if (!name) continue;
        const e = makeEl(name);
        const attrRe = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*"([^"]*)"/g;
        let a;
        while ((a = attrRe.exec(tk)) !== null) e.setAttribute(a[1], a[2]);
        const clsRe = /class\s*=\s*"([^"]*)"/.exec(tk);
        if (clsRe) e.className = clsRe[1];
        e.parentNode = stack[stack.length - 1];
        stack[stack.length - 1].childNodes.push(e);
        if (!/\/>$/.test(tk)) stack.push(e);
      }
    },
    get innerHTML() { return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : nodeHtml(c))).join(""); }
  };
  return el;
}
function nodeHtml(n) {
  if (n.nodeType === 3) return n.nodeValue;
  const attrs = Object.keys(n.attrs).map((k) => k + '="' + n.attrs[k] + '"').join(" ");
  const cls = n.className ? 'class="' + n.className + '"' : "";
  const head = [n.tagName.toLowerCase(), cls, attrs].filter(Boolean).join(" ");
  return "<" + head + ">" + n.childNodes.map(nodeHtml).join("") + "</" + n.tagName.toLowerCase() + ">";
}
function makeTreeWalker(root, filter) {
  const flat = [];
  (function walk(n) { for (const c of n.childNodes) { flat.push(c); if (c.nodeType === 1) walk(c); } })(root);
  let i = 0;
  return {
    nextNode() {
      while (i < flat.length) {
        const n = flat[i++];
        if (n.nodeType !== 3) continue;
        const r = filter && filter.acceptNode ? filter.acceptNode(n) : 1;
        if (r === 1) return n;
        if (r === 3) return null;
      }
      return null;
    }
  };
}
global.document = {
  createElement: makeEl,
  createTextNode: makeText,
  createDocumentFragment: () => { const f = makeEl("#fragment"); f.nodeType = 11; return f; },
  createTreeWalker: (root, what, filter) => makeTreeWalker(root, filter)
};
global.NodeFilter = { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
global.window = { __jvEmbyItemMap: new Map(), __jvStatusMap: new Map() };

/* ---------------- 分块抽取 + 沙箱求值 ---------------- */
const blkSeg = slice("const JV_CODE_SEG", "const SITE_ADAPTERS", "seg");
const blkPat = slice("const JV_CODE_PATTERNS", "unsafeWindow.gmHttp = window.gmHttp = new class {", "pat");
const blkTitle = slice("function jvTitleCodeRe(code, sup) {", "/* ===== V2.8.0 层2 2-A", "titleRe");
const blkLink = slice("function jvLinkifyLightTextNode(node, code) {", "function jvBuildLocalCodeIndex() {", "linkify");

const ls = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
let api;
try {
  api = new Function("window", "document", "localStorage", "storageManager", "GM_xmlhttpRequest", "location", "setTimeout", "NodeFilter",
    blkSeg + "\n" + blkTitle + "\n" + blkPat + "\n" + blkLink +
    "\nconst isLightSite = false;" +                       /* 关键：模拟卡片站 */
    "\nfunction jvRenderGateOpen() { return __gateOpen; }" +
    "\nlet __gateOpen = true;" +
    "\nfunction jvLinkCfg() { return { titleCodeLink: true, color: '#236ED0FF', existColor: '#2A7B5FFF' }; }" +
    "\nfunction jvStateIcon() { return ''; }" +
    "\nfunction jvMountStateIcon() {}" +
    "\nfunction jvTitleLinkRemember() {}" +
    "\nfunction jvEmbyMark() {}" +
    "\nfunction jvForceDownloadedIcon() {}" +
    "\nfunction jvStatusSnapshotGet() { return ''; }" +
    "\nreturn { jvLinkifyAnyPage, jvLinkifyLightPage, jvLinkifyHtmlString, jvExtractCarCode, jvExtractCarCodes, jvTitleCodeRe, setGate: (v) => { __gateOpen = v; } };"
  )({ __jvEmbyItemMap: new Map(), __jvStatusMap: new Map() }, global.document, ls,
    { getSetting: () => Promise.resolve({}) }, () => {}, { href: "https://javbus.com/x" }, setTimeout, global.NodeFilter);
} catch (e) { console.log("  FAIL EVAL_FAIL " + e.message); process.exit(1); }

function el(tag, attrs, text) {
  const e = makeEl(tag);
  if (attrs) Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k]));
  if (text != null) e.appendChild(makeText(text));
  return e;
}
function codesIn(root) {
  const out = [];
  (function walk(x) { for (const c of x.childNodes) { if (c.nodeType === 1) { if (c.getAttribute("data-jv-code")) out.push(c.getAttribute("data-jv-code")); walk(c); } } })(root);
  return out;
}

console.log("=== 1) 卡片站正文（isLightSite=false）里的番号必须变链接 ===");
{
  const page = el("DIV");
  page.appendChild(el("DIV", null, "本片改编自 ABP-340 的续作，导演注释提及 SSIS-001。"));
  const n = api.jvLinkifyAnyPage([page]);
  ok("正文渲染出新链接数量 = 2", n === 2, "count=" + n);
  ok("链接番号正确", codesIn(page).join(",") === "ABP-340,SSIS-001", codesIn(page).join(","));
  ok("原文字保留（前后缀未被吞）", page.textContent.indexOf("本片改编自") === 0, JSON.stringify(page.textContent.slice(0, 8)));
}

console.log("\n=== 2) [data-jv-injected] 卡片内部一个都不许变（防重复渲染）===");
{
  const page = el("DIV");
  const card = el("DIV", { "data-jv-injected": "1" });
  card.appendChild(el("SPAN", null, "ABP-340 标题"));
  page.appendChild(card);
  const n = api.jvLinkifyAnyPage([page]);
  ok("卡片内渲染数 = 0", n === 0, "count=" + n);
  ok("卡片内文本原样", card.textContent === "ABP-340 标题", JSON.stringify(card.textContent));
}

console.log("\n=== 3) 评论区已有 <a>（磁链/外链）整块跳过 ===");
{
  const page = el("DIV");
  const p = el("P", { class: "review-content" });
  const magnet = el("A", { href: "magnet:?xt=urn:btih:abcdef0123456789" }, "magnet:?xt=urn:btih:abcdef0123456789");
  p.appendChild(magnet);
  page.appendChild(p);
  const anchors = p.querySelectorAll("a");
  for (let i = 0; i < anchors.length; i++) anchors[i].setAttribute("data-jv-skip-linkify", "1");
  const n = api.jvLinkifyAnyPage([page]);
  for (let i = 0; i < anchors.length; i++) anchors[i].removeAttribute("data-jv-skip-linkify");
  ok("磁链内渲染数 = 0（未切出链接套链接）", n === 0, "count=" + n);
  ok("磁链文本原样", magnet.textContent.indexOf("magnet:?xt") === 0, JSON.stringify(magnet.textContent.slice(0, 10)));
}

console.log("\n=== 4) 评论区纯文本番号变链接 ===");
{
  const page = el("DIV");
  const p = el("P", { class: "review-content" });
  p.appendChild(el("SPAN", null, "这部 ABP-340 值得一看"));
  page.appendChild(p);
  const n = api.jvLinkifyAnyPage([page]);
  ok("评论正文渲染数 = 1", n === 1, "count=" + n);
  ok("评论正文里的番号已链接", codesIn(page).join(",") === "ABP-340", codesIn(page).join(","));
}

console.log("\n=== 5) 渲染门禁关闭 → 全域文本层不渲染 ===");
{
  const page = el("DIV");
  page.appendChild(el("SPAN", null, "ABP-340"));
  api.setGate(false);
  const n = api.jvLinkifyAnyPage([page]);
  ok("门禁关 → 渲染数 0", n === 0, "count=" + n);
  api.setGate(true);
}

console.log("\n=== 6) jvLinkifyHtmlString：磁链保留、纯文本番号变链接、临时标记不残留 ===");
{
  const html = '<span>推荐 ABP-340</span> <a href="magnet:?xt=urn:btih:deadbeef">magnet:?xt=urn:btih:deadbeef</a>';
  const out = api.jvLinkifyHtmlString(html);
  ok("输出里出现 ABP-340 的链接标记", out.indexOf("data-jv-code=\"ABP-340\"") !== -1, JSON.stringify(out.slice(0, 90)));
  ok("磁链 href 原样保留", out.indexOf('href="magnet:?xt=urn:btih:deadbeef"') !== -1);
  ok("临时标记 data-jv-skip-linkify 不残留", out.indexOf("data-jv-skip-linkify") === -1);
}

console.log("\n结果：PASS " + pass + " / FAIL " + fail);
process.exit(fail === 0 ? 0 : 1);
