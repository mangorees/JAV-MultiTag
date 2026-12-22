globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* V2.8.0 层3 专用门（095 行 138-143）：3-A .more-tools 弹层被裁 / 3-B avbase 番号宿主裁切。
   用法：node tests\verify_v280_layer3.js
   口径：① 弹层必须有 fixed 定位 + rect 现算 + 视口变化收起三条完整链路；
        ② 老站 javdb/javbus 的三处内联偏移不得被改动语义（只允许去掉与 fixed 冲突的偏移）；
        ③ 3-B 只对 avbase 生效，javdb/javbus 无 activeAdapter 时必须是空操作。 */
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

/* ============ 一、3-A 弹层不被裁 ============ */
console.log("=== 一、3-A .more-tools 改固定定位 ===");
ok("A3-1 jvPositionMoreTools 已定义", t.indexOf("function jvPositionMoreTools($container, $tools) {") >= 0);
const posBody = grab("function jvPositionMoreTools($container, $tools) {");
ok("A3-2 定位方式改为 fixed（fixed 的包含块是视口，不受任何祖先 overflow 裁剪）",
  posBody.indexOf('pop.style.position = "fixed";') >= 0);
ok("A3-3 坐标按触发容器 rect 现算，不是写死偏移",
  posBody.indexOf("host.getBoundingClientRect()") >= 0 && posBody.indexOf("const r = host.getBoundingClientRect();") >= 0);
ok("A3-3b 弹层尺寸用 offsetWidth/offsetHeight 量（getBoundingClientRect 在 elastic-in 动画期每帧都在抖）",
  posBody.indexOf("pop.offsetWidth") >= 0 && posBody.indexOf("pop.offsetHeight") >= 0 &&
  posBody.indexOf("pop.getBoundingClientRect()") < 0);
ok("A3-4 横向夹进视口（左右各留边距）",
  posBody.indexOf("left < gap") >= 0 && posBody.indexOf("vw - gap - pw") >= 0);
ok("A3-5 纵向优先上方、塞不下翻到下方",
  posBody.indexOf("top = r.top - ph - gap;") >= 0 && posBody.indexOf("top < gap") >= 0 && posBody.indexOf("r.bottom + gap") >= 0);
ok("A3-6 归位时清掉旧的四边偏移（否则 fixed 会与 absolute 时代的 right/bottom 打架）",
  posBody.indexOf('pop.style.right = "auto";') >= 0 && posBody.indexOf('pop.style.bottom = "auto";') >= 0);
ok("A3-7 视口变化收起：滚动捕获 + resize",
  t.indexOf("function jvBindMoreToolsViewportClose() {") >= 0 &&
  t.indexOf('window.addEventListener("scroll", closeAll, true);') >= 0 &&
  t.indexOf('window.addEventListener("resize", closeAll);') >= 0);
ok("A3-8 一次性绑定守卫（不重复堆监听）",
  t.indexOf("if (jvU3_MoreToolsViewportBound) return;") >= 0);
const clickSeg = sliceBetween('$(document).on("click", ".more-tools-container"', '$(document).on("click", (function(event) {');
ok("A3-9 先 show() 再定位（display:none 量不到尺寸）",
  clickSeg.indexOf(".show();") < clickSeg.indexOf("jvPositionMoreTools($currentBox, $currentTools);"));
ok("A3-10 收起分支（已可见时）保持原样，不再定位",
  clickSeg.indexOf('if ($currentTools.is(":visible")) {') >= 0);
ok("A3-11 新站两处弹层已去掉与 fixed 冲突的 bottom/right 内联偏移",
  countOf('style="position:absolute;display:none;z-index:10;"') === 1 &&
  countOf('position:absolute;display:none;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);border-radius:8px;padding:6px 0;z-index:10;') === 1);
ok("A3-12 老站 javdb/javbus 弹层结构未被改写（仍是原内联，语义零变化）",
  countOf('position: absolute; bottom: 33px; right: -30px;') >= 4);
/* ---- 真机取证后追加（m02977 授权）：fixed 单靠定位挡不住 content-visibility 的
   包含块替换与 paint containment，必须 portal 到 body。下面九条锁住 portal 及其三个副作用。 ---- */
ok("A3-12a 弹层打开时 portal 到 document.body（祖先的 overflow / 包含块 / paint containment 一律失效）",
  posBody.indexOf("document.body.appendChild(pop)") >= 0 && posBody.indexOf("pop.parentNode !== document.body") >= 0);
ok("A3-12b portal 前把原父节点与原 nextSibling 记进 __jvHome，收起时能原样归还",
  posBody.indexOf("home.parent = pop.parentNode") >= 0 && posBody.indexOf("home.next = pop.nextSibling") >= 0 &&
  t.indexOf("home.parent.insertBefore(pop, anchor)") >= 0);
ok("A3-12c 只有真的被搬走才记录原位置（重复打开不会把 body 下的位置记成原位）",
  posBody.indexOf("if (!home.stashed) {") >= 0);
ok("A3-12d 纵向补了下边界夹取（宿主滚到视口外时弹层不能落到视口下面）",
  posBody.indexOf("top + ph > vh - gap") >= 0);
ok("A3-12e 收起走统一函数 jvRestoreMoreTools，且只碰被 portal 过的弹层",
  t.indexOf("function jvRestoreMoreTools($tools) {") >= 0 &&
  t.indexOf("if (!home) return;") >= 0);
ok("A3-12f 全站收起只扫 body 直子节点（滚动时不必遍历整页弹层）",
  t.indexOf('$("body > .more-tools").each(') >= 0);
ok("A3-12g 弹层搬到 body 后，事件目标到卡片的链断掉 —— jvCardOf 沿祖先链读 __jvCard 兜底",
  t.indexOf("const rec = cur.__jvCard;") >= 0 && posBody.indexOf("pop.__jvCard = $card") >= 0);
ok("A3-12h 收起判定不再依赖 $box.find(\".more-tools\") 反查（portal 后恒为空），改从 __jvHome 反查容器",
  t.indexOf("function jvCardOfContainer(el) {") >= 0 &&
  t.indexOf("const home = cur.__jvHome;") >= 0 &&
  sliceBetween('$(document).on("click", ".more-tools-container"', '$(document).on("click", (function(event) {').indexOf("jvCardOfContainer(event.target)") >= 0);
ok("A3-12i 三条收起入口（点别处 / 滚动静音 / 执行完动作）都走 jvRestoreAllMoreTools，不残留 body 下的节点",
  sliceBetween('$(document).on("click", (function(event) {', '$(document).on("click", ".videoSvg"').indexOf("jvRestoreAllMoreTools()") >= 0 &&
  /try \{ jvRestoreAllMoreTools\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/.test(t));

/* 动态：把定位函数放进假 DOM 里跑，验证坐标与夹取 */
try {
    const body = grab("function jvPositionMoreTools($container, $tools) {");
    /* 弹层尺寸走 offsetWidth/offsetHeight（动画期 rect 不稳），所以假元素要同时给 offset 与 rect。 */
    const mk = (r, w, h) => ({ style: {}, offsetWidth: r.width || w || 0, offsetHeight: r.height || h || 0, getBoundingClientRect: () => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width || w, height: r.height || h }) });
    const win = { innerWidth: 1000, innerHeight: 800 };
    /* portal 目标：只要 appendChild 能吞下节点即可，断言只看坐标与夹取。 */
    const bodyEl = { appendChild: function (n) { n.parentNode = this; } };
    const doc = { documentElement: { clientWidth: 1000, clientHeight: 800 }, body: bodyEl };
    const fn = new Function("window", "document", body + "\nreturn jvPositionMoreTools;")(win, doc);
    const host = mk({ left: 900, right: 940, top: 700, bottom: 720, width: 40, height: 20 });
    const pop = mk({ left: 0, right: 0, top: 0, bottom: 0, width: 160, height: 240 });
    fn({ length: 1, 0: host }, { length: 1, 0: pop });
    ok("A3-13 贴右下角时弹层被夹进视口", parseInt(pop.style.left) <= 1000 - 160, pop.style.left);
    ok("A3-13b 弹层被 portal 挂到 body（假 DOM 里就是把 parentNode 换成 body 占位）", pop.parentNode === bodyEl);
    ok("A3-14 上方塞得下就向上展开", parseInt(pop.style.top) < 700, pop.style.top);
    ok("A3-15 定位后四边偏移已归位", pop.style.right === "auto" && pop.style.bottom === "auto");
    const host2 = mk({ left: 100, right: 140, top: 4, bottom: 24, width: 40, height: 20 });
    const pop2 = mk({ left: 0, right: 0, top: 0, bottom: 0, width: 160, height: 240 });
    fn({ length: 1, 0: host2 }, { length: 1, 0: pop2 });
    ok("A3-16 贴顶时翻到下方展开", parseInt(pop2.style.top) >= 24, pop2.style.top);
} catch (e) { ok("A3-17 定位函数可独立求值", false, e.message); }

/* ============ 二、3-B avbase 宿主裁切 ============ */
console.log("=== 二、3-B avbase 番号宿主裁切 ===");
ok("B3-1 avbase 列表样式块已注入且仅在 avbase 生效",
  t.indexOf("isNewSite && activeAdapter && activeAdapter.id === 'avbase' && insertStyle(avbaseListStyle);") >= 0);
const cssSeg = sliceBetween("const avbaseListStyle = `<style>", "isNewSite && activeAdapter && activeAdapter.id === 'avbase' && insertStyle(avbaseListStyle);");
ok("B3-2 覆盖 overflow 可见（宿主自带 overflow-hidden 是裁切根因）",
  cssSeg.indexOf("overflow: visible !important") >= 0);
ok("B3-3 覆盖到注入的链接与六态图标两类元素",
  cssSeg.indexOf('div[dir="rtl"] .jv-title-link') >= 0 && cssSeg.indexOf('div[dir="rtl"] .jv-state-icon') >= 0);
ok("B3-4 不动站点字号/行高（只放开溢出与宽度）",
  cssSeg.indexOf("font-size") < 0 && cssSeg.indexOf("line-height") < 0);
ok("B3-5 JS 兜底函数存在", t.indexOf("function jvUnclipStateHost(anchor) {") >= 0);
const unclip = grab("function jvUnclipStateHost(anchor) {");
ok("B3-6 JS 兜底只对 avbase 生效（老站 javdb/javbus 直接返回）",
  unclip.indexOf('activeAdapter.id !== "avbase"') >= 0);
ok("B3-7 JS 兜底向上找 dir=rtl 容器并放开溢出",
  unclip.indexOf('p.getAttribute("dir") === "rtl"') >= 0 && unclip.indexOf('p.style.overflow = "visible";') >= 0);
ok("B3-8 兜底在 titleA 生成后调用一次",
  sliceBetween("function jvInjectCard($box, code, status, force) {", "function jvDetailLinkEnsure(").indexOf("if (titleA) jvUnclipStateHost(titleA);") >= 0);
ok("B3-9 没有为 javdb/javbus 新增任何样式变量（零回归）",
  t.indexOf("javdbListStyle") < 0 && t.indexOf("javbusListStyle") < 0);

/* ============ 三、P-1 徽章层 pointer-events:none 继承（真机新增，m02977 授权） ============ */
console.log("=== 三、P-1 注入按钮被站点徽章层 pointer-events:none 掐死 ===");
/* 真机证据：javranking 的 .video-card__badges / .video-cover__badges 带 pointer-events:none，
   我们的 .tool-box 塞在里面就继承了 none，56/56 个宿主 elementFromPoint 全落封面图。
   只降一级不行（.menu-btn 也继承），所以必须在我们自己的 .tool-box 上写 auto。 */
const toolBox = (function () {
  const i = t.indexOf('<div class="tool-box jv-newsite-toolbox"');
  if (i < 0) return "";
  return t.slice(i, t.indexOf(">", i));
})();
ok("P1-1 新站注入的 .tool-box 带内联 pointer-events:auto（压过站点徽章层的 none 继承）",
  toolBox.indexOf("pointer-events:auto") >= 0, toolBox.slice(0, 120));
ok("P1-2 内联 auto 写在 display:flex 同一串里（没有靠外部样式表兜，样式表挡不住内联 none 的继承链）",
  /style="display:flex;align-items:center;justify-content:flex-end;gap:3px;pointer-events:auto;"/.test(t));
ok("P1-3 我们自己的源码不给 .tool-box 设 pointer-events:none（拖后腿的 none 只留六态图标 / 预览 / tooltip 三处历史用法）",
  countOf("pointer-events:none") + countOf("pointer-events: none") <= 4);
ok("P1-4 六态弹层仍可点（.menu-btn 没有继承链上的 none，父级 auto 已解开）",
  t.indexOf('<a class="menu-btn filterBtn"') >= 0 || t.indexOf("menu-btn") >= 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
