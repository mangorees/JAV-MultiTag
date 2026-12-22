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
/* V2.9.0 P4 专用门（098 §五 列表页）：悬停取卡 + 同一套三键 + 自建清单浮层。 */
console.log("=== 一、列表页注册不被封面键开关连坐 ===");
const listHandle = sliceBetween("        this.bindClick().then();", "this.rememberTagExpand();");
ok("L1-1 列表页 handle 里单独登记站点动作三键",
  listHandle.indexOf("jvActBindHotkeys(") >= 0);
ok("L1-2 登记调用不在 bindListPageHotKey() 之后受 jvImageHotkeyOn 早退影响的分支里",
  listHandle.indexOf("jvActBindHotkeys(") > listHandle.indexOf("this.bindListPageHotKey()"));
ok("L1-3 V3.5.0 起三站注册，守卫改 jvActEnabled()（能力表按站点声明）",
  listHandle.indexOf("jvActEnabled()") >= 0);
console.log("=== 二、悬停取卡 ===");
const hoverBody = grab("function jvActBindHover() {");
ok("L2-1 document 级 capture 委托，不给每张卡挂 listener",
  hoverBody.indexOf('document.addEventListener("mouseover"') >= 0 &&
  hoverBody.indexOf("true);") >= 0);
ok("L2-2 卡片定位走 jvActHoverCardOf()（javdb/javbus/新站三套选择器统一入口）",
  hoverBody.indexOf("jvActHoverCardOf(el)") >= 0);
ok("L2-3 一次性绑定守卫，重复调用不叠监听",
  hoverBody.indexOf("if (jvU3_HoverBound) return;") >= 0);
ok("L2-4 悬停期只记引用，不 prefetch、不插 DOM（098 §5.5 性能红线）",
  hoverBody.indexOf("fetch(") < 0 && hoverBody.indexOf("append") < 0);
const tgtBody = grab("function jvActTargetFromHover() {");
ok("L2-5 从卡片内 /v/<videoId> 链接取目标，列表页结构已实读确认",
  tgtBody.indexOf('a[href*="/v/"]') >= 0 && tgtBody.indexOf("/\\/v\\/([A-Za-z0-9]+)/") >= 0);
ok("L2-6 顺带取 reviewId（列表页有已标记卡时可直接删）",
  tgtBody.indexOf("jvActReviewIdFromDom(card)") >= 0);
console.log("=== 三、三个动作在列表页都可执行 ===");
const runBody = grab("async function jvActRun(action) {");
ok("L3-1 列表页分支在详情页分支之后，按 window.isDetailPage 分流",
  runBody.indexOf("if (isDetail) {") >= 0 && runBody.indexOf("const t = await jvActTargetFromHover();") > runBody.indexOf("if (isDetail) {"));
ok("L3-2 想看 / 删除 / 存入清单三项都走 fromList: true 的列表页实现",
  runBody.indexOf('jvActWantWatch({ videoId: t.videoId, fromList: true })') >= 0 &&
  runBody.indexOf('jvActDelete({ videoId: t.videoId, reviewId: t.reviewId, fromList: true })') >= 0 &&
  runBody.indexOf("jvActOpenSaveListList(t.videoId)") >= 0);
/* V3.5.0 改口径：209 §1.2(e) 明确解除「磁链仅详情页」硬拦，列表页用悬停卡番号开同一弹层。 */
ok("L3-3 磁链在列表页可用：硬拦已解除，走悬停卡番号开弹层（209 §1.2(e)）",
  runBody.indexOf("磁链搜索只在详情页可用") < 0 &&
  runBody.indexOf('if (action === "magnet" && __jvMagnetLayer !== null) return jvActMagnetToggle();') >= 0 &&
  runBody.indexOf("return jvActMagnetToggle(tm.carNum);") >= 0);
ok("L3-4 列表页磁链不解析 vid、不发搜索请求（弹层只需要番号）",
  runBody.indexOf('const tm = await jvActTargetFromHover();') >= 0 &&
  runBody.indexOf("jvActMagnetToggle(tm.carNum)") > runBody.indexOf('if (action === "magnet") {\n        /* 列表页'));
ok("L3-5 详情页磁链仍从页面取号，二次按键关闭走同一状态位",
  runBody.indexOf("jvActMagnetToggle(jvActDetailCarNum())") >= 0);
console.log("=== 四、自建清单浮层的三条关闭路径（Q-2 补齐） ===");
const saveList = grab("async function jvActOpenSaveListList(videoId) {");
ok("L4-1 点遮罩关（shadeClose）",
  saveList.indexOf("shadeClose: !0") >= 0);
ok("L4-2 再次触发同一快捷键时先关旧浮层",
  saveList.indexOf("if (jvActCloseSaveList()) return true;") >= 0);
ok("L4-3 end 回调清引用",
  saveList.indexOf("end: () => { __jvSaveListLayer = null; }") >= 0);
ok("L4-4 清单内容只读站点返回值，不自造条目（跨站对象/页内 json 两种形态都按 .lists 取）",
  (saveList.indexOf("payload.lists") >= 0 || saveList.indexOf("r.json.lists") >= 0) && saveList.indexOf("innerHTML = html") >= 0);
console.log("=== 五、请求不走新出口 ===");
const fetchBody = grab("async function jvActFetch(url, method, body, extraHeaders) {");
ok("L5-1 页内 fetch + same-origin（沿用浏览器自己的出口 IP）",
  fetchBody.indexOf('credentials: "same-origin"') >= 0);
ok("L5-2 自动带 X-CSRF-Token（来自页面 meta）",
  fetchBody.indexOf('headers["X-CSRF-Token"] = token;') >= 0);
ok("L5-3 只用相对路径，没有写死域名",
  t.indexOf('"https://javdb.com/users/simple_lists') < 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
