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
function grab(sig) {
  const i = t.indexOf(sig);
  if (i < 0) throw new Error("not found: " + sig);
  const j = t.indexOf("\n}", i);
  return t.slice(i, j + 2);
}
function countOf(s) { return t.split(s).length - 1; }
/* V2.9.0 P3 专用门（098 §三 / §四）：sukebei 六键平行 + 行内图标脱流。 */
console.log("=== 一、R-2 三键不再钻进表格 ===");
ok("K1-1 sukebei adapter 声明 listBtnsInline 开关",
  sliceBetween("id: 'sukebei'", "listBtnsInline: !0").length > 0 &&
  sliceBetween("id: 'sukebei'", "listBtnsInline: !0").indexOf("boxSelector: '.torrent-list tbody'") >= 0);
ok("K1-2 只有 sukebei 声明该开关（其余站点布局零影响）",
  countOf("listBtnsInline: !0") === 1);
const slotBody = grab("function jvMergedBarSlot(slotId) {");
ok("K1-3 合并条挂在 .torrent-list 表格之前，不再碰 tbody",
  slotBody.indexOf("$tbl.before(") >= 0 && slotBody.indexOf(".torrent-list") >= 0);
ok("K1-4 条的三个槽位齐全（入口 / 分隔线 / 列表三键）",
  slotBody.indexOf('id="jv-sukebei-entry-slot"') >= 0 &&
  slotBody.indexOf('class="jv-sukebei-split"') >= 0 &&
  slotBody.indexOf('id="jv-sukebei-list-slot"') >= 0);
ok("K1-5 列表三键改投第二槽，其余站点仍走 boxSelector.before()",
  t.indexOf("const _inlineSlot = (activeAdapter.listBtnsInline ? jvMergedBarSlot(\"jv-sukebei-list-slot\") : $());") >= 0 &&
  t.indexOf("const $listAnchor = _inlineSlot.length ? _inlineSlot : $(activeAdapter.selectors.boxSelector).first();") >= 0);
ok("K1-6 入口三键也改投第一槽，且等待条件同步换成槽位存在",
  t.indexOf('var $slot = jvMergedBarSlot("jv-sukebei-entry-slot");') >= 0 &&
  t.indexOf('if (activeAdapter && activeAdapter.listBtnsInline && isNewSite) return jvMergedBarSlot("jv-sukebei-entry-slot").length > 0;') >= 0);
ok("K1-7 槽内三键不收 margin-left:auto（否则被推到条最右、与列表三键分离）",
  t.indexOf("#jv-sukebei-merged-bar #jv-newsite-entry-box { margin-left: 0 !important; }") >= 0);
ok("K1-8 槽内列表三键的外边距归零（原来 margin:8px 0 会撑出两行）",
  t.indexOf('margin:0;') >= 0 && countOf('margin:8px 0;') === 1);
console.log("=== 二、R-2 搜索框复位（撤掉撑高导航的 padding） ===");
const sukStyle = sliceBetween("const sukebeiStyle", "insertStyle(sukebeiStyle)");
ok("K2-1 入口盒不再用 padding 撑高导航",
  sukStyle.indexOf("padding-top: 0 !important") >= 0 && sukStyle.indexOf("padding-bottom: 0 !important") >= 0 &&
  t.indexOf("#jv-newsite-entry-box{padding-top:11px !important") < 0);
ok("K2-2 改用 margin 居中，28px 按钮仍能在导航行里垂直居中",
  sukStyle.indexOf("margin-top: 11px !important") >= 0 && sukStyle.indexOf("margin-bottom: 11px !important") >= 0 &&
  sukStyle.indexOf("align-self: center !important") >= 0);
ok("K2-3 合并条自带间距，六键一行 flex 不换行优先",
  sukStyle.indexOf("#jv-sukebei-merged-bar{display:flex;align-items:center;gap:8px;") >= 0);
console.log("=== 三、R-3 行内两个图标脱离文档流 ===");
ok("K3-1 .jv-newsite-toolbox 在 sukebei 的 td 里改 absolute（不再撑高行）",
  sukStyle.indexOf("position:absolute !important") >= 0 && sukStyle.indexOf("right:0 !important") >= 0 &&
  sukStyle.indexOf("top:2px !important") >= 0);
ok("K3-2 定位上下文已就位：td:nth-child(2) 带 position:relative",
  sukStyle.indexOf(".torrent-list tbody tr td:nth-child(2){position: relative !important;}") >= 0);
ok("K3-3 图标颜色改深色（浅蓝压日文标题看不清）",
  sukStyle.indexOf("handleSvg svg path{fill:#1b7f4d !important;}") >= 0 &&
  sukStyle.indexOf("copySvg svg path{fill:#1f63a8 !important;}") >= 0);
ok("K3-4 半透明废掉，改不透明 + 白描边提升可读性",
  sukStyle.indexOf(".more-tools-container{opacity:1 !important;}") >= 0 &&
  sukStyle.indexOf("drop-shadow(0 0 2px #fff)") >= 0);
ok("K3-5 标题链接留出图标宽度，避免末尾文字被图标压住",
  sukStyle.indexOf('a[href^="/view/"]{padding-right:60px;box-sizing:border-box;}') >= 0);
console.log("=== 四、旧实现已彻底移除 ===");
ok("K4-1 旧写法（把 #jv-newsite-list-btns 塞进 tbody 前）只在非 inline 站点保留",
  t.indexOf("const $listAnchor = _inlineSlot.length ? _inlineSlot : $(activeAdapter.selectors.boxSelector).first();") >= 0);
ok("K4-2 没有为 sukebei 写死像素坐标",
  sukStyle.indexOf("left: calc(") < 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
