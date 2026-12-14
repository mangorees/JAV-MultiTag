#!/usr/bin/env node
/**
 * verify_g123.js —— 批次 3/4 新增链路的静态结构门（G-1 全域子域 / G-2 全域文本层 / G-3 评论区链接化 / P1-6 列数 12）
 *
 * 背景：用户 m04390 下达三条硬口径（不得发版、不限容器、所有站点全域番号链接化、列数上限 12），
 *       m04303 追加「批次 3、4 一起做完」。本门把这几条口径固化成结构契约，
 *       防止后续改动把它们静默改回「只覆盖轻量站 / 只覆盖三类容器 / 列数上限 8」。
 *
 * 验什么：只做源码结构断言（字面存在/不存在/顺序/计数）。运行期语义由探针与真机另验。
 * 不验：DOM 运行期行为、真机注入（未真机验的项在报告里明写「未验」）。
 *
 * 运行：node tests/verify_g123.js
 *   JAVMT_SRC 可指向被测副本（负对照）。exit 0 = 无 FAIL；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const SRC = process.env.JAVMT_SRC
  ? path.resolve(process.env.JAVMT_SRC)
  : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const T = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
const count = (s) => (T.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
function ok(id, cond, why) {
  if (cond) { pass++; console.log(`  [PASS] ${id} | ${why}`); }
  else { fail++; console.log(`  [FAIL] ${id} | ${why}`); }
}
function absent(id, sym, why) {
  const c = count(sym);
  ok(id + ` ${sym} ×${c} (需=0)`, c === 0, why);
}
function sliceBetween(a, b) {
  const i = T.indexOf(a);
  if (i < 0) throw new Error("slice start not found: " + a);
  const j = T.indexOf(b, i + a.length);
  if (j < 0) throw new Error("slice end not found: " + b);
  return T.slice(i, j);
}

const HEADER = T.slice(0, T.indexOf("// ==/UserScript=="));

console.log("== G-1：所有站点所有子域都在注入范围（用户 m04390）==");
const light = ["javdb.com", "javday.app", "jav321.com", "javranking.cc", "fd2ppv.cc", "fc2db.net",
  "sukebei.nyaa.si", "avbase.net", "javlibrary.com", "jinjier.art", "fc2cmadb.com", "manko.fun",
  "sehuatang.net", "u3c3.com", "u9a9.com", "onejav.com"];
light.forEach((d, i) => {
  ok(`G1-1.${i + 1} @include 通配子域 ${d}`,
    HEADER.indexOf("// @include      https://*" + d + "/*") !== -1,
    "只钉裸域+www 会漏掉 m./bbs./cn 等子域 —— 用户要求「所有站点域名下的所有子域名包含在内」");
});
absent("G1-2 全站化后不得再留 forum/actresses @exclude", "// @exclude", 
  "用户 m04390：论坛与女优列表页同样要跑番号链接化；残留 @exclude 即等于把这些页静默排除");
ok("G1-3 原 javbus 通配 @include 保留", HEADER.indexOf("// @include      https://*javbus*/*") !== -1,
  "javsee / seejav / javbus 三个轮换域名的通配不能借「补子域」之名删掉");

console.log("\n== G-2：文本层不限容器、全域生效（用户 m04390）==");
ok("G2-1 jvLinkifyAnyPage 存在", /function jvLinkifyAnyPage\(roots(?:, force)?\) \{/.test(T),
  "卡片站点也要走文本层；没有这个不依赖 isLightSite 的入口就做不到全域");
/* 224 批 A-4③：两个入口都多了可选 force 形参（用于「强制全走」的显式刷新路径），
   锚点因此改成按函数名切片，不再写死形参串。 */
function sliceFn(sig) {
  const i = T.indexOf(sig);
  if (i < 0) throw new Error("anchor not found: " + sig);
  const nameMatch = /function (\w+)\s*\(/.exec(sig);
  const next = T.indexOf("\nfunction ", i + sig.length);
  return T.slice(i, next < 0 ? undefined : next);
}
const anyBody = sliceFn("function jvLinkifyAnyPage(roots");
ok("G2-2 jvLinkifyAnyPage 不判 isLightSite", anyBody.indexOf("isLightSite") === -1,
  "一旦在这里加 isLightSite 判定，就退回「只有轻量站生效」的老形态");
ok("G2-3 jvLinkifyAnyPage 仍受渲染门禁约束", /if \(!jvRenderGateOpen\(\)\) return 0;/.test(anyBody),
  "全域化不等于绕过渲染门禁：门禁关着时一律不渲染");
ok("G2-4 jvLinkifyLightPage 委托给 jvLinkifyAnyPage", /return jvLinkifyAnyPage\(roots, force\);/.test(
  sliceFn("function jvLinkifyLightPage(roots")),
  "轻量站与卡片站共用同一支实现，避免两条链路各写一套装饰规则");
const resc = sliceBetween("function jvRescan(force, roots) {", "function jvBindDelegates() {");
ok("G2-5 jvRescan 卡片循环后调用 jvLinkifyAnyPage", /jvLinkifyAnyPage\(roots, force\)/.test(resc),
  "评论区/论坛帖/简介/侧栏不在卡片选择器内，必须在卡片循环之后补一遍文本层");
ok("G2-6 卡片内部按 [data-jv-injected] 整块跳过", /closest\("\[data-jv-injected\]"\)/.test(T),
  "不跳过会让同一段标题被卡片注入与文本层各渲染一次（重复染色 + 双份图标）");
ok("G2-7 轻量站早退仍在选择器遍历之前", 
  T.indexOf("if (isLightSite) {") !== -1 &&
  T.indexOf("if (isLightSite) {") < T.indexOf("const sel = isNewSite ? activeAdapter.selectors.itemSelector"),
  "早退顺序不许动（B3-6 已守，这里交叉复核）");

console.log("\n== G-3：评论区显示层链接化（用户 m04390）==");
ok("G3-1 jvLinkifyHtmlString 存在", /function jvLinkifyHtmlString\(html\) \{/.test(T),
  "评论区是一段 HTML 字符串，必须先落 DOM 再走文本层");
ok("G3-2 displayReviews 输出前经过 jvLinkifyHtmlString",
  /jvLinkifyHtmlString\(content\)/.test(T), "评论正文里的番号必须变链接，而不是只染磁链与外链");
ok("G3-3 评论仍保留 .review-content 容器",
  /class="review-content"/.test(T), "rightClickFilter 依赖该选择器，改名即静默失效");
ok("G3-4 115 离线按钮与磁链逻辑未被改写", /class="button is-info down-115"/.test(T) && /data-magnet=/.test(T),
  "只追加番号链接化，不动既有的磁链/115 链路");

console.log("\n== P1-6：列数上限 12、不写死宽屏列数（用户 m04390）==");
ok("P16-1 JV_AVB_MAX_COLS = 12", /JV_AVB_MAX_COLS = 12/.test(T), "用户：列数上限最高 12");
/* 只断言「规则本身没了」，不断言字面 null：代码里保留了解释删除理由的中文注释，
   注释中会出现 @media(min-width:2400px) 字样，用整条规则做靶才不会误伤注释。 */
absent("P16-2 删掉写死 8 列的媒体查询", "grid-template-columns:repeat(8,1fr) !important;}}",
  "写死规则会无视滑块设置，在宽屏强制覆盖用户选择");
absent("P16-3 删掉写死 10 列的媒体查询", "grid-template-columns:repeat(10,1fr) !important;}}", "同上：列数一律由用户滑块决定");
ok("P16-4 滑块上限 12", /id="containerColumns" min="2" max="12"/.test(T), "设置面板滑块须能拖到 12");

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail === 0 ? 0 : 1);
