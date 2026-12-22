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
/* V2.9.0 P2 专用门（098 §五 / §9 铁律）：详情页三个站点动作 + 磁链弹层三条关闭路径。 */
console.log("=== 一、动作层按站点能力表生效（V3.5.0 起三站） ===");
ok("D1-1 jvActEnabled 以 JV_SITE_ACT_CAPS 为唯一开关（零参向后兼容）",
  grab("function jvActEnabled(action) {").indexOf("JV_SITE_ACT_CAPS[jvActSiteKey()]") >= 0 &&
  t.indexOf("const JV_SITE_ACT_CAPS = {") >= 0);
/* 三个调用点：详情页 handle、列表页 handle、jvRebindHotkeys 重绑（函数定义本身不算）。 */
ok("D1-2 三个调用点都在（详情页 / 列表页 / 重绑），且每一处都带 jvActEnabled() 守卫",
  countOf("jvActBindHotkeys(") === 4 &&
  grab("async function jvRebindHotkeys() {").indexOf("jvActEnabled()") >= 0 &&
  sliceBetween("        if (typeof jvActBindHotkeys === \"function\" && jvActEnabled()) {", "}).then();").length > 0);
console.log("=== 二、想看（详情页走原生表单） ===");
const wantBody = grab("async function jvActWantWatch(opts) {");
ok("D2-1 详情页点站点原生 form.button_to 提交按钮",
  wantBody.indexOf('form.button_to[action*="/reviews/want_to_watch"] button[type="submit"]') >= 0);
ok("D2-2 已标记时不静默取消，只提示按删除键",
  wantBody.indexOf("这部已经标记过「想看」，要取消请按删除键") >= 0);
ok("D2-3 列表页走页内 fetch，带 CSRF 与 same-origin（不引入新出口 IP）",
  t.indexOf('"/v/" + encodeURIComponent(vid) + "/reviews/want_to_watch", "POST"') >= 0 &&
  sliceBetween("async function jvActFetch(", "return { ok: resp.ok").indexOf('credentials: "same-origin"') >= 0);
console.log("=== 三、删除（Q-1：保留站点原生 confirm） ===");
const delBody = grab("async function jvActDelete(opts) {");
ok("D3-1 详情页只 el.click()，走站点 Rails UJS 与原生「確定要刪除嗎?」",
  delBody.indexOf("$del[0].click()") >= 0);
ok("D3-2 绝不摘 data-confirm（Q-1 明令）",
  delBody.indexOf('removeAttribute("data-confirm")') < 0 &&
  t.indexOf('removeAttribute("data-confirm")') < 0);
ok("D3-3 不自建 confirm 去替代站点确认（详情页分支内无 window.confirm）",
  delBody.slice(0, delBody.indexOf("/* 列表页")).indexOf("window.confirm") < 0);
ok("D3-4 列表页拿不到 reviewId 时先问用户，不静默删",
  delBody.indexOf('window.confirm("列表页拿不到这部影片的标记 id。') >= 0);
console.log("=== 四、存入清单（Q-2：只打开，不代勾） ===");
const saveDetail = grab("function jvActOpenSaveListDetail() {");
ok("D4-1 详情页直接点站点原生 #save-list-button",
  saveDetail.indexOf('document.getElementById("save-list-button")') >= 0 && saveDetail.indexOf("btn.click()") >= 0);
/* Q-2：只打开弹层，勾选必须由用户自己在弹层里点。源码里只允许对站点原生按钮 click，
   绝不能出现对清单 checkbox 的编程点击。 */
ok("D4-2 绝不在打开后自动勾选（无对 checkbox 的编程点击）",
  t.indexOf("checkbox.click(") < 0 && t.indexOf("input[type=\"checkbox\"].click(") < 0 &&
  t.indexOf("checked = true") < 0);
const saveList = grab("async function jvActOpenSaveListList(videoId) {");
ok("D4-3 列表页自建浮层，清单内容取自站点 /users/simple_lists",
  saveList.indexOf("/users/simple_lists?vid=") >= 0);
ok("D4-4 勾选只在用户 change 时发 POST，失败回滚 checkbox",
  saveList.indexOf('on("change.jvSaveList"') >= 0 &&
  saveList.indexOf("/users/save_video_to_list") >= 0 &&
  saveList.indexOf("el.checked = !checked;") >= 0);
console.log("=== 五、磁链弹层三种关闭（R-4；V3.5.0 起实现搬到 jvOpenMagnetLayer） ===");
const magnetBody = grab("function jvOpenMagnetLayer(carNum) {");
ok("D5-1 磁链弹层补 shadeClose（点遮罩关）",
  magnetBody.indexOf("shadeClose: !0") >= 0);
ok("D5-2 磁链弹层补 Esc 关（进 setupEscClose 栈）",
  t.indexOf("utils.setupEscClose(__jvMagnetLayer)") >= 0);
ok("D5-3 弹层 end 回调清引用（用户点 X 关也不会留脏 index）",
  magnetBody.indexOf("end: () => { __jvMagnetLayer = null; }") >= 0);
ok("D5-4 再按一次同一快捷键关闭（jvActMagnetToggle 先关旧 layer）",
  grab("function jvActMagnetToggle(carNum) {").indexOf('if (__jvMagnetLayer !== null)') >= 0);
ok("D5-5 磁力弹窗 layer.open 带 shadeClose（FC2 独立弹窗已于 2.9.14 死码清理删除，改验详情页那份）",
  sliceBetween('__jvMagnetLayer = layer.open({', 'utils.setupEscClose(__jvMagnetLayer)').indexOf("shadeClose: !0") >= 0);
ok("D5-6 详情页原生按钮回调只透传番号，弹层逻辑单一实现在 jvOpenMagnetLayer（不复制两份）",
  sliceBetween('$("#magnetSearchBtn").on("click"', "const highlightMagnetPlugin").indexOf("jvOpenMagnetLayer(pageInfo.carNum)") >= 0);
console.log("=== 六、快捷键回调路由 ===");
const runBody = grab("async function jvActRun(action) {");
ok("D6-1 唯一分派器按 want / delete / savelist / magnet 路由",
  runBody.indexOf('action === "want"') >= 0 && runBody.indexOf('action === "delete"') >= 0 &&
  runBody.indexOf('action === "savelist"') >= 0 && runBody.indexOf('action === "magnet"') >= 0);
/* V3.5.0 改口径（209 §1.2(e)）：磁链不再限定详情页，列表页用悬停卡番号开同一弹层；
   原「列表页给明确提示」的硬拦已解除，改验「列表页磁链不发搜索请求、无目标时明确报错」。 */
ok("D6-2 磁链列表页可用：硬拦已解除，无悬停目标时明确报错不空转",
  runBody.indexOf("磁链搜索只在详情页可用") < 0 &&
  runBody.indexOf("没有可操作的目标影片（鼠标先悬浮到封面上）") >= 0 &&
  runBody.indexOf("return jvActMagnetToggle(tm.carNum);") >= 0);
ok("D6-3 列表页没悬停目标时不发请求，直接报错返回",
  runBody.indexOf("没有可操作的目标影片（鼠标先悬浮到封面上）") >= 0);
ok("D6-4 悬停记录用 document 级委托，不给每张卡挂 listener",
  grab("function jvActBindHover() {").indexOf('document.addEventListener("mouseover"') >= 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
