"use strict";
/* t44 审查方独立沙箱（只读、零产品代码改动）：从 test/src 抽真函数进 new Function 实跑，
   不采信实施方自报。产物仅为本地 node 进程，无浏览器/无站点/无外部实例。 */
const fs = require("fs");
const SRC = "JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js";
const s = fs.readFileSync(SRC, "utf8");
const lines = s.split("\n");

/* 顶层函数按「行首 function name(」到「恰好为 } 的行」截取，避免字符串/正则内花括号干扰 */
function extractFn(name) {
  const i = lines.findIndex(l => l.indexOf("function " + name + "(") === 0);
  if (i < 0) throw new Error("FN_NOT_FOUND " + name);
  let j = i;
  while (j < lines.length && lines[j] !== "}") j++;
  if (j >= lines.length) throw new Error("FN_NO_CLOSE " + name);
  return lines.slice(i, j + 1).join("\n");
}
function decl(re) { const m = s.match(re); if (!m) throw new Error("DECL_NOT_FOUND " + re); return m[0]; }

const declNames = decl(/const JV_ALL_PLUGIN_NAMES = \[[^\]]*\];/);
const declCn = decl(/const JV_PLUGIN_CN = \{[\s\S]*?\n\};/);
const srcCnOf = extractFn("jvPluginCnOf");
const srcGrid = extractFn("jvPluginGridCols");
const srcDis = extractFn("jvPluginDisabledSet");
const srcRender = extractFn("jvPluginTogglesRender");

/* 只提供真实依赖的最小替身：$ 仅被 $("#jvPluginToggles") 调用一次；jvWarn 记录调用 */
const warnCalls = [];
let htmlCalls = 0, lastHtml = "", failHtml = false;
const $ = function () {
  return {
    length: 1,
    0: { getBoundingClientRect: () => ({ width: 600 }) },
    width: () => 600,
    html: (h) => { htmlCalls++; lastHtml = String(h); if (failHtml) throw new Error("injected html failure"); }
  };
};
const jvWarn = function () { warnCalls.push(Array.prototype.slice.call(arguments)); };

const body = [declNames, declCn, srcCnOf, srcGrid, srcDis, srcRender, "return jvPluginTogglesRender;"].join("\n");
const render = new Function("$", "jvWarn", body)($, jvWarn);
const NAMES = new Function("return (" + declNames.replace(/^const JV_ALL_PLUGIN_NAMES = /, "").replace(/;$/, "") + ")")();

/* ---- 正常路径 ---- */
const ret = render("");
const dpAll = [...lastHtml.matchAll(/data-plugin="([^"]+)"/g)].map(m => m[1]);
const dpSet = Array.from(new Set(dpAll));
const onlyInHtml = dpSet.filter(x => !NAMES.includes(x));
const onlyInNames = NAMES.filter(x => !dpSet.includes(x));
const out = {
  RENDER_RETURN: ret,
  HTML_CALLS: htmlCalls,
  CHECKBOX_COUNT: (lastHtml.match(/class="jv-plugin-toggle"/g) || []).length,
  DATA_PLUGIN_COUNT: dpAll.length,
  DATA_PLUGIN_UNIQUE: dpSet.length,
  GROUP_COUNT: (lastHtml.match(/class="jv-plugin-toggle-group"/g) || []).length,
  JVWARN_CALLS: warnCalls.length,
  BIDIRECTIONAL_EQUAL: onlyInHtml.length === 0 && onlyInNames.length === 0 && dpSet.length === NAMES.length,
  ONLY_IN_HTML: onlyInHtml, ONLY_IN_NAMES: onlyInNames,
  EXPECTED_NAMES: NAMES.length
};

/* ---- 异常路径：注入 $box.html 抛错，验证 catch 的 jvWarn 与返回值 ---- */
failHtml = true; htmlCalls = 0; lastHtml = ""; warnCalls.length = 0;
const fret = render("");
out.FAILPATH_RETURN = fret;
out.FAILPATH_WARN = warnCalls.length;
out.FAILPATH_WARN_ARGS = warnCalls.length ? String(warnCalls[0][0]) : "";

/* ---- 自检断言 ---- */
const ck = [];
const A = (name, cond) => ck.push({ name, pass: !!cond });
A("RENDER_RETURN=36", out.RENDER_RETURN === 36);
A("HTML_CALLS=1", out.HTML_CALLS === 1);
A("CHECKBOX_COUNT=36", out.CHECKBOX_COUNT === 36);
A("DATA_PLUGIN_COUNT=36", out.DATA_PLUGIN_COUNT === 36);
A("DATA_PLUGIN_UNIQUE=36", out.DATA_PLUGIN_UNIQUE === 36);
A("GROUP_COUNT=4", out.GROUP_COUNT === 4);
A("BIDIRECTIONAL_EQUAL", out.BIDIRECTIONAL_EQUAL);
A("JVWARN_CALLS=0(正常路径)", out.JVWARN_CALLS === 0);
A("FAILPATH_RETURN=0", out.FAILPATH_RETURN === 0);
A("FAILPATH_WARN=1", out.FAILPATH_WARN === 1);
A("FAILPATH_WARN_TAG", out.FAILPATH_WARN_ARGS === "插件开关渲染失败");
console.log(JSON.stringify(out, null, 2));
console.log("=== RESULT === pass=" + ck.filter(x => x.pass).length + " fail=" + ck.filter(x => !x.pass).length);
ck.filter(x => !x.pass).forEach(x => console.log("FAILED: " + x.name));
