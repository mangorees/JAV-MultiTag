"use strict";
/* t44 审查方独立沙箱（只读）：抽 :20368-20377 的 .jv-ss-toggle 真回调体进 new Function，
   验证 ①__self 指向插件实例而非 DOM ②currentTarget 缺失不抛错 ③data-jv-ss 能取到被点元素。 */
const fs = require("fs");
const L = fs.readFileSync("JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js", "utf8").split("\n");
const start = L.findIndex(l => /\$\(document\)\.on\("click", "\.jv-ss-toggle"/.test(l));
if (start < 0) throw new Error("BIND_NOT_FOUND");
let end = start;
while (end < L.length && !/^\s*\}\)\);\s*$/.test(L[end])) end++;
const head = L[start].slice(L[start].indexOf("(async function (event)"));
const tail = L.slice(start + 1, end).join("\n");
const expr = head + "\n" + tail + "\n})";

async function main() {
  const instance = {
    tag: "SettingPluginInstance",
    simpleSetting: async () => "<div>SS_HTML</div>",
    initSimpleSettingForm: () => ({ then: () => {} })
  };
  const boxes = {};
  const mkBox = (sel) => ({
    length: 1, _sel: String(sel), _visible: false, _html: "",
    is: () => false,
    html: function (h) { if (h !== undefined) this._html = String(h); return this; },
    show: function () { this._visible = true; boxes[this._sel] = this; return this; }
  });
  const $ = function (a) {
    if (a === undefined || a === null) return { attr: () => undefined };
    if (a && typeof a === "object" && a.nodeType) return { attr: (k) => a[k] };
    if (a === globalThis.__fakeDoc) return { on: () => {} };
    return mkBox(a);
  };
  globalThis.__fakeDoc = {};
  const jvResetSimpleSetting = () => {};
  const jvPlaceSimpleSetting = () => {};
  const jvClogCall = () => {};
  const cb = new Function("__self", "$", "jvResetSimpleSetting", "jvPlaceSimpleSetting", "jvClogCall",
    "return " + expr + ";")(instance, $, jvResetSimpleSetting, jvPlaceSimpleSetting, jvClogCall);

  const out = {};
  out.HANDLER_IS_FUNCTION = typeof cb === "function";
  out.HANDLER_IS_ASYNC = cb.constructor.name === "AsyncFunction";
  const el = { nodeType: 1, "data-jv-ss": "mini" };
  let err1 = null;
  try { await cb.call(el, { currentTarget: el }); } catch (e) { err1 = String(e); }
  out.CASE_WITH_CT_ERROR = err1;
  out.CASE_WITH_CT_MINI_HTML = (boxes[".mini-simple-setting"] || {})._html || "";
  out.CASE_WITH_CT_USED_INSTANCE = out.CASE_WITH_CT_MINI_HTML === "<div>SS_HTML</div>";
  let err2 = null;
  try { await cb.call(el, {}); } catch (e) { err2 = String(e); }
  out.CASE_NO_CT_ERROR = err2;
  out.CASE_NO_CT_FULL_HTML = (boxes[".simple-setting"] || {})._html || "";
  let err3 = null;
  try { await cb.call({ nodeType: 1 }, { currentTarget: { nodeType: 1 } }); } catch (e) { err3 = String(e); }
  out.CASE_DOM_THIS_ERROR = err3;
  out.TEXT_this_simpleSetting_IN_CB = (tail.match(/this\.simpleSetting\(\)/g) || []).length;
  out.TEXT_this_initSimpleSettingForm_IN_CB = (tail.match(/this\.initSimpleSettingForm\(\)/g) || []).length;
  out.TEXT___self_DOT_IN_CB = (tail.match(/__self\./g) || []).length;
  out.BIND_START_LINE = start + 1;
  out.BIND_END_LINE = end + 1;
  const ck = [];
  const A = (n, c) => ck.push({ n, p: !!c });
  A("HANDLER_IS_ASYNC_FUNCTION", out.HANDLER_IS_FUNCTION && out.HANDLER_IS_ASYNC);
  A("WITH_CT_NO_ERROR", out.CASE_WITH_CT_ERROR === null);
  A("WITH_CT_USES_INSTANCE_SS", out.CASE_WITH_CT_USED_INSTANCE);
  A("NO_CT_NO_ERROR", out.CASE_NO_CT_ERROR === null);
  A("NO_CT_FALLBACK_FULL", out.CASE_NO_CT_FULL_HTML === "<div>SS_HTML</div>");
  A("DOM_THIS_NO_ERROR", out.CASE_DOM_THIS_ERROR === null);
  A("CB_this_simpleSetting=0", out.TEXT_this_simpleSetting_IN_CB === 0);
  A("CB_this_initSimpleSettingForm=0", out.TEXT_this_initSimpleSettingForm_IN_CB === 0);
  A("CB___self_DOT=2", out.TEXT___self_DOT_IN_CB === 2);
  console.log(JSON.stringify(out, null, 2));
  console.log("=== RESULT === pass=" + ck.filter(x => x.p).length + " fail=" + ck.filter(x => !x.p).length);
  ck.filter(x => !x.p).forEach(x => console.log("FAILED: " + x.n));
}
main().catch(e => console.log("FATAL=" + e.stack));
