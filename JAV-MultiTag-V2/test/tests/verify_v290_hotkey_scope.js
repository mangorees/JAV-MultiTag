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

/* V2.9.0 P0 专用门（098 §七 P0）：热键作用域记账 —— 修「改一次快捷键就多挂一整套监听」。 */
console.log("=== 一、P-0 详情页热键必须走作用域记账 ===");
const bindHotkeyBody = sliceBetween("    async bindHotkey() {", "window.isDetailPage && window.addEventListener(\"message\"");
ok("H1-1 bindHotkey 内不再直接调 HotkeyManager.registerHotkey（旧实现丢弃返回 id，从不进作用域表）",
  bindHotkeyBody.indexOf("HotkeyManager.registerHotkey(") < 0);
ok("H1-2 bindHotkey 内改用 jvHotkeyRegister(\"detail\", ...) 登记",
  bindHotkeyBody.indexOf('jvHotkeyRegister("detail", key,') >= 0);
ok("H1-3 记账层把 id push 进 __jvHotkeyScopes（可被 jvUnregisterScope 整体注销）",
  t.indexOf("__jvHotkeyScopes[scope].push(id);") >= 0);
ok("H1-4 jvUnregisterScope 对空作用域安全返回 0（旧行为就是注销空数组，不再被误认为已清干净）",
  grab("function jvUnregisterScope(scope) {").indexOf("if (!list || !list.length) return 0;") >= 0);
console.log("=== 二、重绑链路 ===");
const rebindBody = grab("async function jvRebindHotkeys() {");
ok("H2-1 先注销 list / detail / light 三域",
  rebindBody.indexOf('jvUnregisterScope("list")') >= 0 &&
  rebindBody.indexOf('jvUnregisterScope("detail")') >= 0 &&
  rebindBody.indexOf('jvUnregisterScope("light")') >= 0);
ok("H2-2 注销后依次重跑列表页与详情页绑定函数",
  rebindBody.indexOf("lpp.bindListPageHotKey()") >= 0 && rebindBody.indexOf("dpb.bindHotkey()") >= 0);
console.log("=== 三、站点动作四键的作用域（098 §5.3） ===");
const actBindBody = grab("async function jvActBindHotkeys(settingObj) {");
ok("H3-1 动作四键登记到独立作用域 \"jvact\"，不与六态键共用 \"detail\"",
  actBindBody.indexOf('jvHotkeyRegister("jvact",') >= 0 && actBindBody.indexOf('jvHotkeyRegister("detail"') < 0);
ok("H3-2 登记前先自注销：详情页 / 列表页 / 重绑三处都会调到这里，必须幂等",
  actBindBody.indexOf('jvUnregisterScope("jvact");') >= 0 &&
  actBindBody.indexOf('jvUnregisterScope("jvact");') < actBindBody.indexOf('jvHotkeyRegister("jvact",'));
ok("H3-3 四个键各登记一次（want / delete / savelist / magnet）",
  countOf('jvHotkeyRegister("jvact",') === 4);
ok("H3-4 四个键位都取自设置项，键为空时不登记",
  actBindBody.indexOf("s.jvdbWantHotKey") >= 0 && actBindBody.indexOf("s.jvdbDeleteHotKey") >= 0 &&
  actBindBody.indexOf("s.jvdbSaveListHotKey") >= 0 && actBindBody.indexOf("s.jvdbMagnetHotKey") >= 0 &&
  countOf("if (s.jvdb") === 4);
console.log("=== 四、三个调用点都在（少一处就有键位失效） ===");
ok("H4-1 详情页 DetailPageButtonPlugin.handle 调用 jvActBindHotkeys",
  t.indexOf("try { jvActBindHotkeys(settingObj); }") >= 0);
ok("H4-2 列表页 ListPagePlugin.handle 也调用（站点动作不该被「列表页启用快捷键」开关连坐）",
  sliceBetween("    async handle() {", "rememberTagExpand();").indexOf("jvActBindHotkeys(") >= 0);
ok("H4-3 jvRebindHotkeys 重绑时补登记（注销 detail 不会连带清 jvact，但保存后仍需按新键位重登）",
  rebindBody.indexOf("jvActBindHotkeys(") >= 0);
console.log("=== 五、新键默认值 === ");
ok("H5-1 四个新键不进 JV_SINGLE_HOTKEY_DEFAULTS（不抢占现役 a / s / z）",
  ["jvdbWantHotKey", "jvdbDeleteHotKey", "jvdbSaveListHotKey", "jvdbMagnetHotKey"].every(function (k) {
    return sliceBetween("const JV_SINGLE_HOTKEY_DEFAULTS", "};").indexOf(k) < 0;
  }));
ok("H5-2 四个新键不进 JV_IMAGE_HOTKEY_KEYS（那是封面六态键的白名单）",
  sliceBetween("const JV_IMAGE_HOTKEY_KEYS", "];").indexOf("jvdb") < 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
