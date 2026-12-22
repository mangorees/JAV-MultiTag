globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* V2.8.0 层4 专用门（095 行 145-152）：4-A 面板主题隔离 / 4-B 三键样式隔离 / 4-C jav321 结构合法化 / 4-D 兜底悬浮可配置。
   用法：node tests\verify_v280_layer4.js
   口径：① 四条改法各自锚点在位；② 全部只在「新站/轻量站」生效，javdb/javbus 行为零变化；
        ③ 明确不许出现「给整面板所有 span/p/h* 统一上色」这类会毁掉彩色预览的一刀切。 */
const fs = require("fs");
const path = require("path");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}
function sliceBetween(a, b) {
  const i = t.indexOf(a);
  if (i < 0) throw new Error("anchor not found: " + a);
  const j = t.indexOf(b, i + a.length);
  if (j < 0) throw new Error("end anchor not found: " + b);
  return t.slice(i, j);
}
function countOf(s) { return t.split(s).length - 1; }

/* ============ 4-A 面板主题隔离 ============ */
console.log("=== 4-A 面板主题隔离 ===");
ok("A4-1 面板根容器挂上隔离类", t.indexOf('<div class="jv-setting-root" style="display: flex; height: 100%; min-width: 0;">') >= 0);
ok("A4-2 左栏与主区各自有类名（只靠行内样式没法覆盖站点主题）",
  t.indexOf('class="jv-setting-side"') >= 0 && t.indexOf('class="jv-setting-main"') >= 0);
const css4a = sliceBetween("/* === V2.8.0 层4 4-A", "</style>");
ok("A4-3 内容区钉死白底深字（javday 灰底 / javranking 淡字两颗病根）",
  css4a.indexOf(".jv-setting-root .content-panel{background:#fff !important;color:#333 !important;}") >= 0);
ok("A4-4 左栏同样钉死配色", css4a.indexOf(".jv-setting-root .jv-setting-side{background:#f5f5f5 !important;color:#333 !important;min-width:0;}") >= 0);
ok("A4-5 左栏条目不换行 + 省略号兜底",
  css4a.indexOf("white-space:nowrap;overflow:hidden;text-overflow:ellipsis;") >= 0);
ok("A4-6 根容器与主区有 min-width:0（防 flex 子项顶宽整体溢出）",
  css4a.indexOf(".jv-setting-root{min-width:0;}") >= 0 && css4a.indexOf(".jv-setting-root .jv-setting-main{min-width:0;}") >= 0);
ok("A4-7 未对 span/p/h* 一刀切上色（会毁掉六态色块与颜色示例）",
  /.jv-setting-root .content-panel (span|p|h1|h2|h3|h4|h5|h6)\{/.test(css4a) === false);
ok("A4-8 输入控件仍是白底深字（暗色站点下不出现黑底黑字）",
  css4a.indexOf('input[type="text"]') >= 0 && css4a.indexOf("background:#fff !important;color:#333 !important;") >= 0);
ok("A4-9 既有 UI-02 响应式规则逐条保留（未被覆盖删除）",
  t.indexOf(".content-panel .form-content.wide{width:100%;max-width:100%;min-width:0;}") >= 0 &&
  t.indexOf("@media (max-width:1100px){") >= 0);

/* ============ 4-B 入口三键样式隔离 ============ */
console.log("=== 4-B 入口三键样式隔离 ===");
ok("B4-1 三个伪类一起钉死（只在 :link 上改会被 :visited 顶掉）",
  t.indexOf("#jv-newsite-entry-box a.jv-newsite-entry-btn:link,") >= 0 &&
  t.indexOf("#jv-newsite-entry-box a.jv-newsite-entry-btn:visited,") >= 0 &&
  t.indexOf("#jv-newsite-entry-box a.jv-newsite-entry-btn:hover,") >= 0);
ok("B4-2 用 !important 压过站点全局 a 规则（jav321「设置」残留蓝字的根因）",
  t.indexOf("color: #fff !important; text-decoration: none !important;") >= 0);
ok("B4-3 补 align-self:center 修基线错位",
  t.indexOf("align-self: center; box-sizing: border-box;") >= 0);
ok("B4-4 只对入口盒内生效，不污染站点自己的 a",
  countOf("#jv-newsite-entry-box a.jv-newsite-entry-btn") === 5);
ok("B4-5 旧的基础类声明仍在（宽度/圆角/字号未被打断）",
  t.indexOf(".jv-newsite-entry-btn:hover { filter: brightness(0.92); }") >= 0);

/* ============ 4-C jav321 结构合法化 ============ */
console.log("=== 4-C jav321 结构合法化 ===");
/* V3.5.0-test.6 N-2-b（217 §4.3.1，用户 m03246/m03360 Q5 + m04714 裁定「改成测新设计」）：
   本节原断言「jav321 声明 navInsertAfter、插入走 $nav.after(boxHtml)」——那套方案已废弃：
   .navbar-right 本体是带 hidden-xs 的 .btn-group，把它当锚点后接兄弟节点，窄屏锚点消失时
   三键仍留在 DOM 里、且紧邻 navbar-form 会被挤。新设计改为 navBar 在 nav.navbar 之后
   另起一条独立窄条（常显、随文档流、不碰站点导航内部结构）。断言语义随之改为
   「jav321 采用新设计，且旧字段已彻底退场」——保的是同一件事：jav321 的插入方式不得破坏站点结构。 */
const j321 = sliceBetween("id: 'jav321'", "extraPlugins: ['OtherSitePlugin', 'MagnetHubPlugin'] },");
ok("C4-1 jav321 改走 navBar 独立窄条（不再拿 .navbar-right 当锚点）",
  j321.indexOf("navBar: 'display:flex;") >= 0 && j321.indexOf("navSelector: 'nav.navbar'") >= 0 &&
  j321.indexOf("navSelector: '.navbar-right'") < 0);
ok("C4-2 插入逻辑有 navBar 分支（在锚点之后另起独立条，而非塞进站点元素内部）",
  t.indexOf("var $bar = $('<div id=\"jv-newsite-entry-bar\"></div>');") >= 0 &&
  t.indexOf("if (ad && ad.navBar) {") >= 0);
ok("C4-3 navBar 分支在通用 insert 分派之前就已 return（不会二次插入），且插入后复测宽度",
  (function () {
    const mount = sliceBetween("function jvMountEntryBox", "function jvEnsureNewSiteEntries");
    const iBar = mount.indexOf("if (ad && ad.navBar) {");
    const iIns = mount.indexOf('if (mode === "after") $nav.after(html);');
    return iBar >= 0 && iIns > iBar &&
      /* V3.5.0-test.8 D-5（219 §4）：自证函数新增锚点容器参数，barEl 的复测改为
         jvEntryBoxOverflows(barEl, barEl.parentElement)。断言同步放宽为「bar 分支内插入后有复测」，
         不再锁死调用串的具体参数（历史门测设计，不锁版本/签名细节，218 §4.1）。 */
      mount.indexOf("jvEntryBoxOverflows(barEl") > iBar &&
      mount.indexOf("return;", mount.indexOf("jvDetachEntryBoxToFallback(barEl)")) > 0;
  })());
ok("C4-4 旧的 navInsertAfter 声明已彻底退场（七个新站无一使用，代码路径仅余兼容读取）",
  countOf("navInsertAfter: true,") === 0);
ok("C4-5 老站 javdb/javbus 走不到这条路（isNewSite 前置判定）",
  t.indexOf("return !!(isNewSite && activeAdapter && activeAdapter.navInsertAfter);") >= 0);

/* ============ 4-D 兜底悬浮可配置 ============ */
console.log("=== 4-D 兜底悬浮可配置 ===");
ok("D4-1 位置映射表存在且默认空", t.indexOf("var JV_LIGHT_SITE_FALLBACK_POS = Object.freeze({") >= 0);
ok("D4-2 z-index 从 12345678 降到站点弹层之下",
  t.indexOf("z-index:9990;") >= 0 && t.indexOf("z-index:12345678") < 0);
ok("D4-3 兜底容器改用 jvFallbackPosCss() 现算",
  t.indexOf("'<div id=\"jv-newsite-entry-fallback\" style=\"' + jvFallbackPosCss() + '\">'") >= 0);
ok("D4-4 默认位置不再贴着站点导航条（top 从 8px 让到 40px）",
  t.indexOf('var top = (pos && pos[0] !== "") ? pos[0] : "40px";') >= 0);
ok("D4-5 命中规则与轻量站映射表同口径（精确 or 后缀匹配）",
  t.indexOf('if (host === k || host.slice(-(k.length + 1)) === "." + k) { pos = JV_LIGHT_SITE_FALLBACK_POS[k]; break; }') >= 0);

/* 动态：位置表能被真实读出来 */
try {
    const i = t.indexOf("var JV_LIGHT_SITE_FALLBACK_POS = Object.freeze({");
    const j = t.indexOf("});", i);
    const fnSrc = t.slice(i, j + 3);
    const fallbackCss = sliceBetween("function jvFallbackPosCss() {", "/* 按钮组要不要 prepend");
    const win = { location: { hostname: "manko.fun" } };
    const api = new Function("location", fnSrc + "\n" + fallbackCss + "\nreturn { jvFallbackPosCss, JV_LIGHT_SITE_FALLBACK_POS };")(win.location);
    const css = api.jvFallbackPosCss();
    ok("D4-6 默认兜底位置可用", css.indexOf("position:fixed") >= 0 && css.indexOf("top:40px") >= 0 && css.indexOf("right:8px") >= 0, css);
    ok("D4-7 默认表为空（不为任何站写死坐标）", Object.keys(api.JV_LIGHT_SITE_FALLBACK_POS).length === 0);
} catch (e) { ok("D4-8 兜底定位可独立求值", false, e.message); }

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
