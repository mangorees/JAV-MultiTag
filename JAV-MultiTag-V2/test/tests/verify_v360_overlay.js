/* V3.6 批 D-1（用户 m30011「同意施工」）离线门：站点弹层让路 / 注入落点去重
   缺陷：`$(".main-tabs, .tabs")` 是多元素集合，jQuery .append() 会逐元素追加，
        javdb 登录弹层自己的「登入/註冊」标签条就是 .tabs → 按钮被塞进弹层；
        叠加 `.navbar{z-index:12345679}` → 导航连按钮压在弹层之上，表现为「按钮盖住登录框」。
   本门只做两件事：①静态契约（落点必须走 jvPageTabAnchor、弹层让路规则在册、幂等守卫在册）
        ②行为（把 jvInSiteOverlay / jvPageTabAnchor 原样抽进 vm，用假 DOM 验命中与退化）。
   跑法：node test/tests/verify_v360_overlay.js
   退出码非 0 表示 FAIL>0。 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");
let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}
function grab(sig) {
  const i = t.indexOf(sig);
  if (i < 0) throw new Error("not found: " + sig);
  const j = t.indexOf("\n}", i);
  return t.slice(i, j + 2);
}

console.log("=== D1-1 助手与选择器在册 ===");
const ovSel = /^const JV_SITE_OVERLAY_SEL\s*=.*$/m.exec(t);
ok("D1-1a JV_SITE_OVERLAY_SEL 已定义", !!ovSel);
const ovSelText = ovSel ? ovSel[0] : "";
["modal", "layui-layer", "overlay-contentscale", "role='dialog'", "dialog"].forEach(function (k) {
  ok("D1-1b 覆盖选择器含 " + k, ovSelText.indexOf(k) >= 0);
});
ok("D1-1c jvInSiteOverlay 带祖先深度上限（防异常 DOM 死循环）",
  grab("function jvInSiteOverlay(el) {").indexOf("i < 40") >= 0);
ok("D1-1d jvPageTabAnchor 在候选全部落于弹层时退化而不是返回空",
  grab("function jvPageTabAnchor(sel, last) {").indexOf("return $all.last()") >= 0);

console.log("=== D1-2 注入落点全部改道 ===");
ok("D1-2a 列表页落点走 jvPageTabAnchor（旧 $(\".main-tabs, .tabs\") 直取已删）",
  t.indexOf('jvPageTabAnchor(".main-tabs, .tabs", false)') >= 0 &&
  t.indexOf('let $el = $(".main-tabs, .tabs")') < 0);
ok("D1-2b 演员页落点走 jvPageTabAnchor（末个）",
  t.indexOf('jvPageTabAnchor(".toolbar, .section-addition", true)') >= 0);
ok("D1-2c fc2 高级搜索落点走 jvPageTabAnchor",
  t.indexOf('jvPageTabAnchor("h2.section-title", false)') >= 0);
ok("D1-2d 详情页 .tabs 走 jvPageTabAnchor（旧 $(\".tabs\").after 已删）",
  t.indexOf('jvPageTabAnchor(".tabs", false).after(buttonsHtml)') >= 0 &&
  t.indexOf('isJavDb && $(".tabs").after(buttonsHtml)') < 0);

console.log("=== D1-3 幂等与让路规则 ===");
ok("D1-3a 列表注入块打标 .jv-inject-btns（供去重定位）",
  (t.match(/class="jv-inject-btns"/g) || []).length === 2);
ok("D1-3b 插入前先摘旧块，避免局部刷新重复插",
  t.indexOf('$el.children(".jv-inject-btns").remove()') >= 0);
const navbarRule = /\.navbar\{z-index: 12345679 !important;padding: 0 0;\}/.test(t);
ok("D1-3c navbar 原位规则保留（未破坏既有视觉契约）", navbarRule);
const YIELD = ":is(.modal,[class*='modal'],[role='dialog'],dialog).is-active";
ok("D1-3d 弹层打开时 navbar/右上浮层/新站入口三处让路（:has，无轮询）",
  t.indexOf("body:has(" + YIELD + ") .navbar") >= 0 &&
  t.indexOf("body:has(" + YIELD + ") #top-right-box") >= 0 &&
  t.indexOf("body:has(" + YIELD + ") #jv-newsite-entry-box") >= 0);
ok("D1-3d2 判据不写死单一 class（覆盖 [class*=modal] / [role=dialog] / <dialog>）",
  YIELD.indexOf("[class*='modal']") >= 0 && YIELD.indexOf("[role='dialog']") >= 0 && YIELD.indexOf("dialog)") >= 0);
ok("D1-3d3 javbus 同口径让路（.top-bar + #top-right-box）",
  t.indexOf("body:has(" + YIELD + ") .top-bar") >= 0 &&
  t.indexOf("body:has(" + YIELD + ") #top-right-box") >= 0);
ok("D1-3e 让路规则只降 z-index，不动 display/visibility（弹层关闭后自动恢复）",
  (function () {
    const i = t.indexOf("body:has(" + YIELD + ")");
    const seg = t.slice(i, i + 400);
    return seg.indexOf("z-index:auto !important") >= 0 && seg.indexOf("display:none") < 0;
  })());

console.log("=== D1-4 行为（vm 抽源码原函数 + 假 DOM）===");
/* 最小 jQuery 替身：只要 length / each / add / last / first 五件，
   足以验「排除弹层后取首/末」这条语义。$ 按选择器字符串查一张固定夹具表。 */
function mk(arr) {
  const items = arr.filter(Boolean);
  const api = {
    length: items.length,
    each: function (fn) { items.forEach(function (el, i) { fn.call(el, i, el); }); return api; },
    add: function (el) { return mk(items.concat([el])); },
    last: function () { return mk([items[items.length - 1]]); },
    first: function () { return mk([items[0]]); },
    toArray: function () { return items.slice(); },
  };
  return api;
}
const FIXTURES = {};
const sandbox = {
  console: console,
  $: function (sel) { return mk(FIXTURES[sel] || []); },
};
vm.createContext(sandbox);
vm.runInContext(ovSelText, sandbox);
vm.runInContext(grab("function jvInSiteOverlay(el) {"), sandbox);
vm.runInContext(grab("function jvPageTabAnchor(sel, last) {"), sandbox);
const inOverlay = vm.runInContext("jvInSiteOverlay", sandbox);
const anchorOf = vm.runInContext("jvPageTabAnchor", sandbox);

function node(tag, cls, parent) {
  return {
    nodeType: 1, tag: tag, cls: cls || "", parentElement: parent || null,
    matches: function (sel) {
      /* 只模拟本门关心的命中：选择器提到 modal 且本节点 class 含 modal */
      return sel.indexOf("modal") >= 0 && this.cls.indexOf("modal") >= 0;
    },
  };
}
function firstOf($set) { let hit = null; $set.each(function () { if (!hit) hit = this; }); return hit; }

const body = node("body", "");
const realTabs = node("div", "tabs", body);
const overlayRoot = node("div", "modal is-active", body);
const fakeTabs = node("div", "tabs", overlayRoot);

ok("D1-4a 弹层内的 .tabs 被判为 overlay", inOverlay(fakeTabs) === true);
ok("D1-4b 页面正常 .tabs 不被误判", inOverlay(realTabs) === false);

const SEL = ".main-tabs, .tabs";
FIXTURES[SEL] = [fakeTabs, realTabs];
ok("D1-4c 首候选在弹层内时改取页面上那一个", firstOf(anchorOf(SEL, false)) === realTabs);
FIXTURES[SEL] = [fakeTabs];
ok("D1-4d 全部候选都在弹层内时退化为末个（按钮不会消失）", firstOf(anchorOf(SEL, false)) === fakeTabs);
FIXTURES[SEL] = [];
ok("D1-4e 零候选返回空集合（上游 $el.append 自然不执行，不抛错）", anchorOf(SEL, false).length === 0);
const otherTabs = node("div", "tabs", body);
FIXTURES[SEL] = [realTabs, otherTabs];
ok("D1-4f last=true 取末个（演员页 .section-addition 语义保持）", firstOf(anchorOf(SEL, true)) === otherTabs);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail > 0 ? 1 : 0);
