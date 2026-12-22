const fs = require("fs");
const path = require("path");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");
let pass = 0, fail = 0;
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
/* V2.9.0 P1 专用门（098 §三 R-1）：设置面板文案与实际语义必须对齐。 */
console.log("=== 一、R-1 反向文案已纠正 ===");
ok("S1-1 组标题写明「勾选 = 显示」的口径，不再只写「显示已鉴定内容」",
  t.indexOf("已鉴定内容显示（勾选 = 显示该类卡片，取消 = 命中即隐藏）:") >= 0);
ok("S1-2 三个动词式 label 已全部改成「显示被屏蔽的…」",
  t.indexOf("显示被屏蔽的单番号") >= 0 && t.indexOf("显示被屏蔽的演员") >= 0 &&
  t.indexOf("显示被屏蔽的关键词") >= 0);
/* 只查设置面板那一段：日志统计表里的「屏蔽单番号」列名是数值口径（已屏蔽的条数），
   与开关语义无关，不该被这条断言误伤。 */
const settingPanel = sliceBetween("已鉴定内容显示（勾选 = 显示该类卡片，取消 = 命中即隐藏）:", "<span style=\"display:inline-block; width: 100px; font-size:13px; font-weight:bold; text-align: left\">收藏");
ok("S1-3 设置面板内旧的反向文案一条不剩（打开开关反而隐藏，是用户报的直觉不对称）",
  settingPanel.indexOf(">屏蔽单番号<") < 0 && settingPanel.indexOf(">屏蔽演员<") < 0 &&
  settingPanel.indexOf(">屏蔽关键词<") < 0);
ok("S1-4 只改文案，判定逻辑一字未动（showXxxItem === NO 仍然是「命中即隐藏」）",
  t.indexOf("settings.showFilterItem === NO && isFiltered") >= 0 &&
  t.indexOf("settings.showFilterActorItem === NO && isFilterActor") >= 0 &&
  t.indexOf("settings.showFilterKeywordItem === NO && isFilterKeyword") >= 0);
ok("S1-5 存储键名未改（老用户的已存设置不会错位）",
  t.indexOf('id="showFilterItem"') >= 0 && t.indexOf('id="showFilterActorItem"') >= 0 &&
  t.indexOf('id="showFilterKeywordItem"') >= 0);
console.log("=== 二、快捷键生效说明已改为「立即生效」 ===");
ok("S2-1 删除「单键保存后需刷新页面生效」的旧说明",
  t.indexOf("单键（下方各输入框）保存后需刷新页面生效") < 0);
ok("S2-2 改为「保存后立即生效（无需刷新页面）」，与 jvRebindHotkeys 的能力一致",
  t.indexOf("保存后立即生效（无需刷新页面）") >= 0);
ok("S2-3 保存链路确实调用了 jvRebindHotkeys 并提示已生效",
  t.indexOf("jvRebindHotkeys().then(") >= 0 && t.indexOf("快捷键已生效（无需刷新页面）") >= 0);
console.log("=== 三、四个站点动作输入框 ===");
["jvdbWantHotKey", "jvdbDeleteHotKey", "jvdbSaveListHotKey", "jvdbMagnetHotKey"].forEach(function (id, i) {
  ok("S3-" + (i + 1) + " 输入框 #" + id + " 已在快捷键面板内",
    t.indexOf('id="' + id + '"') >= 0);
});
ok("S3-5 四个输入框都不带 data-default-hotkey（出厂留空，不抢占 a / s / z）",
  ["jvdbWantHotKey", "jvdbDeleteHotKey", "jvdbSaveListHotKey", "jvdbMagnetHotKey"].every(function (id) {
    const i = t.indexOf('id="' + id + '"');
    const seg = t.slice(i, i + 400);
    return seg.indexOf("data-default-hotkey") < 0;
  }));
ok("S3-6 新组标题说明「详情页 / 列表页共用同一组键」",
  t.indexOf("详情页 / 列表页共用同一组键") >= 0);
ok("S3-7 面板通用遍历自动覆盖新键（回填与保存都扫 #hotkey-panel [id]）",
  countOf('$("#hotkey-panel [id]")') >= 2);
ok("S3-8 磁链按钮的 data-tip 已写明三种关闭方式（遮罩 / Esc / 再按一次）",
  sliceBetween('id="jvdbMagnetHotKey"', "</div>").indexOf("再按一次") >= 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
