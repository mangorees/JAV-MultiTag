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
/* 取某个 SITE_ADAPTERS 条目的整段（到下一条目 { id: ' 为止），用于逐站点核锚点。 */
function adapterBlock(id) {
  const key = "{ id: '" + id + "'";
  const i = t.indexOf(key);
  if (i < 0) throw new Error("adapter not found: " + id);
  let j = t.indexOf("  { id: '", i + key.length);
  /* 最后一个适配器（fc2cmadb）后面没有下一条目，用数组收尾定位。 */
  if (j < 0) j = t.indexOf("\n];", i);
  if (j < 0) throw new Error("adapter end not found: " + id);
  return t.slice(i, j);
}
/* 设备像素坐标常量检测（217 §0 C-B）：只禁定位类坐标，不禁 padding/gap 一类间距常量。 */
function hasDeviceCoord(css) {
  return /(?:^|[;{\s])(?:left|top|right|bottom)\s*:\s*-?\d+(?:\.\d+)?px/i.test(css);
}

/* 217 §5.4 门：V3.5.0-test.6 一次性 11 组断言（对应 14 项缺陷）。
   V3.5.0-test.7（219）起：版本号两处断言改为「不早于 test.6」，具体版本由当期门负责，
   否则每次顺延版本都要改历史门（218 §4.1 已定：历史门只测自己那批的设计，不锁全局版本串）。 */
console.log("=== 〇、版本号两处同步（217 §5.1） ===");
function verNum(s) { const m = /(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?/.exec(s); return m ? [+m[1], +m[2], +m[3], +(m[4]||0)] : null; }
function verGte(a, b) {
  const x = verNum(a), y = verNum(b);
  if (!x || !y) return false;
  for (let i = 0; i < 4; i++) { if (x[i] > y[i]) return true; if (x[i] < y[i]) return false; }
  return true;
}
const verAt = (function () { const m = /\/\/ @version\s+(\S+)/.exec(t); return m ? m[1] : ""; })();
const verFallback = (function () { const m = /return "(\d+\.\d+\.\d+(?:-test\.\d+)?)";/.exec(t); return m ? m[1] : ""; })();
ok("V0-1 @version 不早于 3.5.0-test.6（本门交付时的版本）",
  verGte(verAt, "3.5.0-test.6"), "actual=" + verAt);
ok("V0-2 运行时 getVersion 回落串与 @version 一致（防两处不一致）",
  verFallback && verFallback === verAt, "fallback=" + verFallback + " at=" + verAt);

console.log("=== 一、javday 列表页六态行内布局（J-1-B）+ 无设备像素常量（C-B） ===");
const jdStyle = sliceBetween("const javdayListStyle", "activeAdapter.id === 'javday'");
ok("J1-1 .videoBox-action 改 flex 且解掉 overflow:hidden（父级死高不再裁工具条）",
  jdStyle.indexOf("display: flex !important") >= 0 &&
  jdStyle.indexOf("overflow: visible !important") >= 0 &&
  jdStyle.indexOf("height: 20px !important") >= 0);
ok("J1-2 药丸与工具条 flex:0 0 auto 且药丸不再静态排进同一位置（治「与 views/likes 重叠」）",
  jdStyle.indexOf(".videoBox-action > .status-tag") >= 0 &&
  jdStyle.indexOf("position: static !important") >= 0 &&
  jdStyle.indexOf("flex: 0 0 auto !important") >= 0);
ok("J1-3 工具条图标压到 16px（24px 是塞不进 20px 行的直接原因）",
  jdStyle.indexOf("width: 16px !important") >= 0 && jdStyle.indexOf("height: 16px !important") >= 0);
ok("J1-4 该段不含任何 left/top 设备像素坐标常量（C-B）",
  !hasDeviceCoord(jdStyle), jdStyle.replace(/\s+/g, " ").slice(0, 160));
/* 2026-12-12 真机回归补：站点 .views/.likes 是 absolute（.likes{left:75px}），
   绝对定位子项不参与 flex，只改父级 flex 修不掉重叠 —— 必须把它们拉回文档流。 */
ok("J1-5 .views/.likes 被拉回文档流（absolute -> static + left/top auto），flex 才接管顺序",
  /\.videoBox-action > \.views,/.test(jdStyle) &&
  /\.videoBox-action > \.likes\s*\{[^}]*position: static !important/.test(jdStyle) &&
  /left: auto !important/.test(jdStyle));

console.log("=== 二、javday 入口三键换锚点（J-2-Q2） ===");
const jdAd = adapterBlock("javday");
ok("J2-1 javday 的 navSelector 不再是 .path_bar",
  jdAd.indexOf("navSelector: '.path_bar'") < 0 && jdAd.indexOf("navSelector: '.header-container'") >= 0);

console.log("=== 三、设置迷你面板双向夹取（A-1b / N-2-d） ===");
const ssRule = sliceBetween("V3.5.0-test.6 A-1b", "固定定位变体");
ok("A1-1 .simple-setting 同时具备 max-height 与 overflow-y（原来只有 min/max-width）",
  ssRule.indexOf("max-height:") >= 0 && ssRule.indexOf("overflow-y: auto") >= 0);
ok("A1-2 宽度用 min(..., calc(100vw - ...)) 自适应视口，不写死设备宽",
  ssRule.indexOf("calc(100vw - 16px)") >= 0);
ok("A1-3 存在 fixed 定位变体由 JS 逐次写入 left/top（N-2-d）",
  t.indexOf(".simple-setting.jv-ss-fixed") >= 0 && t.indexOf("function jvPlaceSimpleSetting") >= 0);

console.log("=== 四、详情页不注入封面工具条（J-3-a，用户 Q3 已裁） ===");
const cbHandle = sliceBetween("V3.5.0-test.6 J-3-a", "this.bindClick().then();");
ok("J3-1 CoverButtonPlugin.handle() 首行含 isDetailPage 守卫",
  cbHandle.indexOf("if (window.isDetailPage) return;") >= 0);
ok("J3-2 javday 的 isList 先看详情页主标记再按 .videoBox 计数（J-3-b）",
  (function () {
    const b = adapterBlock("javday");
    const i = b.indexOf("isList: function(h){");
    const j = b.indexOf("cardCarNum:", i);
    const s = b.slice(i, j);
    return s.indexOf("h1.video-title") >= 0 && s.indexOf("return false") >= 0 && s.indexOf(".videoBox") >= 0;
  })());

console.log("=== 五、fc2cmadb 卡片装不下（F-1a / F-1d） ===");
const fc2cStyle = sliceBetween("const fc2cmadbCardStyle", "activeAdapter.id === 'fc2cmadb'");
ok("F1-1 h2.card-title 可换行且可收缩（flex-wrap + min-width:0）",
  fc2cStyle.indexOf("flex-wrap: wrap !important") >= 0 && fc2cStyle.indexOf("min-width: 0 !important") >= 0);
ok("F1-2 注入物 flex:0 0 auto、标题 flex:1 1 auto（空间不足时先让标题拿到固有宽度）",
  fc2cStyle.indexOf("flex: 0 0 auto !important") >= 0 && fc2cStyle.indexOf("flex: 1 1 auto !important") >= 0);
ok("F1-3 卡片最小宽用 min(260px,100%) 表达，未写死 grid 列数",
  fc2cStyle.indexOf("min-width: min(260px, 100%) !important") >= 0 &&
  fc2cStyle.indexOf("grid-template-columns") < 0);
ok("F1-4 该段不含 left/top 设备像素坐标常量（C-B）",
  !hasDeviceCoord(fc2cStyle));

console.log("=== 六、六态工具条插入后自证（N-1-a） ===");
const addSvg = sliceBetween("async addSvgBtnNewSite()", "async addSvgBtn()");
ok("N1a-1 逐卡回读矩形：宽/高为 0 或越出卡片水平范围即判不通过",
  addSvg.indexOf("getBoundingClientRect") >= 0 && addSvg.indexOf("jvCardFitOk") >= 0 &&
  addSvg.indexOf("r.width > 0") >= 0);
ok("N1a-2 下沿超出卡片下沿即判被裁（javday 恒裁 4px 的直接判据）",
  addSvg.indexOf("r.bottom > c.bottom + 1") >= 0);
ok("N1a-3 不通过即逐卡撤销注入并计数上报，不再硬塞",
  /* 224 批 A-4①(b)：撤销动作挪到「测量后统一清理」一段，变量名由 boxEl 变为 _m.boxEl；
     语义不变（塞不下的仍然 removeChild + 计数上报）。此处同时接受两种写法。 */
  (addSvg.indexOf("removeChild(boxEl)") >= 0 || addSvg.indexOf("removeChild(_m.boxEl)") >= 0) &&
  addSvg.indexOf("jvCardSkipped") >= 0);

console.log("=== 七、fc2db 列表判据加正向条件（N-1-c） ===");
const fc2dbAd = adapterBlock("fc2dbNet");
ok("N1c-1 isList 追加 /work/<数字> 链接正向锚（下拉菜单 40 个 .bg-card 不再被当作品列表）",
  fc2dbAd.indexOf("a[href*='/work/']") >= 0 && fc2dbAd.indexOf(".grid.gap-4 .bg-card") >= 0);

console.log("=== 八、入口三键插入后复测（N-2-a） ===");
const mount = sliceBetween("function jvMountEntryBox", "function jvEnsureNewSiteEntries");
const entries = sliceBetween("function jvEnsureNewSiteEntries", "function jvLightSiteIsL2");
ok("N2a-1 插入后按 getBoundingClientRect 复测宽度与视口关系",
  mount.indexOf("getBoundingClientRect") >= 0 && mount.indexOf("jvEntryBoxOverflows") >= 0);
ok("N2a-2 复测不通过先试窄变体，再退兜底浮层（两段式降级）",
  mount.indexOf("jv-entry-narrow") >= 0 && mount.indexOf("jvDetachEntryBoxToFallback") >= 0);
ok("N2a-3 高度增幅上限为常量 JV_ENTRY_GROW_LIMIT（不是散落魔数）",
  t.indexOf("var JV_ENTRY_GROW_LIMIT = 8;") >= 0 && mount.indexOf("hAfter - hBefore") >= 0);
ok("N2a-4 入口主流程已统一走 jvMountEntryBox（不再各站各写一份 append）",
  entries.indexOf("jvMountEntryBox(") >= 0);

console.log("=== 九、七站导航锚点不再是已证问题值（N-2-b / 用户 Q5） ===");
const badAnchors = [
  ["javday", "navSelector: '.path_bar'"],
  ["fc2dbNet", "navSelector: '#desktop-nav-container'"],
  ["jav321", "navSelector: '.navbar-right'"],
  ["javranking", "navSelector: '.site-header__inner'"],
  ["fd2ppv", "navSelector: '#mainHeader .tools-top'"],
  ["onejav", "navSelector: 'nav.navbar.is-fixed .navbar-end'"],
  ["fc2cmadb", "navSelector: 'header nav, header'"]
];
badAnchors.forEach(function (pair) {
  ok("N2b-" + pair[0] + " 已脱离问题锚点 " + pair[1].replace("navSelector: ", ""),
    adapterBlock(pair[0]).indexOf(pair[1]) < 0);
});
ok("N2b-8 四个主行已满的站点改用 navBar 独立条（jav321/javranking/fd2ppv/onejav）",
  ["jav321", "javranking", "fd2ppv", "onejav"].every(function (id) {
    return adapterBlock(id).indexOf("navBar: 'display:flex;") >= 0;
  }));
ok("N2b-9 fc2cmadb 结构不可判 ⇒ 声明 navForceFallback，连插都不试",
  adapterBlock("fc2cmadb").indexOf("navForceFallback: true") >= 0);
ok("N2b-10 自建条样式含 max-width:100% 与 nowrap（不撑破站点导航、不横向出滚动条）",
  t.indexOf("#jv-newsite-entry-bar { box-sizing: border-box; max-width: 100%;") >= 0 &&
  t.indexOf("#jv-newsite-entry-bar #jv-newsite-entry-box { margin-left: 0; flex-wrap: nowrap;") >= 0);
ok("N2b-11 被否掉的 navSelfWrap 方案已彻底移除（无残留分支）",
  countOf("navSelfWrap") === 0 && countOf("jvEntryWrapClient") === 0 && countOf("jv-entry-selfwrap") === 0);

console.log("=== 十、轻量站导航锚点回到内层 ul.nav（N-2-b / Q5） ===");
const lightNav = sliceBetween("const JV_LIGHT_SITE_NAV_SEL", "function jvEntryNavSel");
ok("N2b-12 u3c3 / u9a9 均改用 #navbar > ul.nav（原裸 .navbar 会取到外层 nav）",
  countOf('"#navbar > ul.nav"') >= 2);
ok("N2b-13 该两站不再以 .navbar 裸选择器打头（javlibrary 保留待真机确认，不计入本断言）",
  lightNav.indexOf('"u3c3.com": "#navbar > ul.nav"') >= 0 &&
  lightNav.indexOf('"u9a9.com": "#navbar > ul.nav"') >= 0);

console.log("=== 十一、兜底浮层避让探测（N-1-d / Q5） ===");
const fbPos = sliceBetween("function jvFallbackPosCss", "function jvEntryInsertAfter");
ok("N1d-1 jvFallbackPosCss 已接入避让探测（未显式指定坐标时才探）",
  fbPos.indexOf("jvFallbackAvoidTop") >= 0 && fbPos.indexOf("!pos") >= 0);
ok("N1d-2 避让表按站点列出「不可遮挡目标」，逐个取矩形求交",
  t.indexOf("var JV_LIGHT_SITE_AVOID_SEL") >= 0 &&
  t.indexOf('"javlibrary.com"') >= 0 && t.indexOf(".languagemenu") >= 0 && t.indexOf("#topbanner1a") >= 0);
const avoid = sliceBetween("function jvFallbackAvoidTop", "function jvClampFallbackBox");
ok("N1d-3 相交判定用真实 rect 四边比较，且让到底后夹回视口内",
  avoid.indexOf("r.right <= box.left") >= 0 && avoid.indexOf("vh - nom.gap - nom.h") >= 0);
ok("N1d-4 插入后按实测宽度二次夹取（名义尺寸只做预判）",
  t.indexOf("function jvClampFallbackBox") >= 0 &&
  sliceBetween("function jvClampFallbackBox", "V3.5.0-test.6 N-2-a").indexOf("r.width") >= 0);

console.log("=== 十二、幂等与既有防线未被破坏（214 / V3.6 D-1） ===");
ok("I-1 .jv-inject-btns 幂等守卫仍在（先摘自己的，再插）",
  t.indexOf('$el.children(".jv-inject-btns").remove();') >= 0);
ok("I-2 站点弹层剔除逻辑仍在（JV_SITE_OVERLAY_SEL + jvPageTabAnchor）",
  t.indexOf("const JV_SITE_OVERLAY_SEL") >= 0 && t.indexOf("function jvPageTabAnchor") >= 0);
ok("I-3 入口盒存在性守卫仍在（重复调用不重复注入）",
  t.indexOf('if (document.getElementById("jv-newsite-entry-box")) return;') >= 0);
ok("I-4 新增样式全部走 insertStyle 单点注入，无第二条 <style> 直插路径",
  (function () {
    const seg = sliceBetween("const javdayListStyle", "function insertStyle(css)");
    return seg.indexOf("document.head") < 0 && seg.indexOf("insertAdjacentHTML") < 0;
  })());

console.log("=== 十三、施工纪律（C-A 不改卡片高度 / C-B 无设备像素常量） ===");
ok("C-1 fc2cmadb 段未给卡片/标题写死 height（C-A：只让行能换行，不改卡高）",
  !/(?:^|[;{\s])height\s*:\s*\d+px/i.test(fc2cStyle));
ok("C-2 javday 段保留站点原有 20px 行高（不靠加高行来塞工具条，C-A）",
  jdStyle.indexOf("height: 20px !important") >= 0);
ok("C-3 两段新增样式均通过 hasDeviceCoord 检测（C-B）",
  !hasDeviceCoord(jdStyle) && !hasDeviceCoord(fc2cStyle));

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
