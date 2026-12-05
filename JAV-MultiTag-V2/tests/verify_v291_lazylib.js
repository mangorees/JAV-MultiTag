const fs = require("fs");
const path = require("path");
const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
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

/* V2.9.2 T-A1 回滚门：2.9.1 的 @require 懒加载在 TM 默认沙箱下架构上不可能成功
   （USER_SCRIPT world 与页面 MAIN world 不共享 expando；eval 被 world CSP 拦），
   本门把「四条库必须在 @require」钉死，防止再有人用运行期注入替代。 */
console.log("=== 一、四条库必须回到 @require ===");
const requires = t.slice(0, t.indexOf("// ==/UserScript==")).split("\n").filter(function (l) { return l.indexOf("// @require") === 0; });
ok("L1-1 @require 共 8 条（4 必留 + 4 恢复）", requires.length === 8, "actual=" + requires.length);
ok("L1-2 greasyfork GM_xhr 补丁仍在", requires.some(function (l) { return l.indexOf("update.greasyfork.org") >= 0; }));
ok("L1-3 jquery 仍在（$ 全文件在用）", requires.some(function (l) { return l.indexOf("jquery@3.7.1") >= 0; }));
ok("L1-4 layui-layer 仍在（顶格 layer.close 包装同步依赖）", requires.some(function (l) { return l.indexOf("layui-layer@1.0.9") >= 0; }));
ok("L1-5 localforage 仍在（StorageManager 构造函数同步 createInstance）", requires.some(function (l) { return l.indexOf("localforage@1.10.0") >= 0; }));
ok("L1-6 tabulator 已恢复 @require", requires.some(function (l) { return l.indexOf("tabulator-tables@6.3.1") >= 0; }));
ok("L1-7 blueimp-md5 已恢复 @require", requires.some(function (l) { return l.indexOf("blueimp-md5@2.19.0") >= 0; }));
ok("L1-8 toastify-js 已恢复 @require", requires.some(function (l) { return l.indexOf("toastify-js@1.12.0") >= 0; }));
ok("L1-9 viewerjs 已恢复 @require", requires.some(function (l) { return l.indexOf("viewerjs@1.11.1") >= 0; }));

console.log("=== 二、禁止任何运行期注入通道 ===");
ok("L2-1 不再有 <script> 注入通道 jvLazyLibViaScript", t.indexOf("jvLazyLibViaScript") < 0);
ok("L2-2 不再有 eval 回落通道 jvLazyLibViaEval", t.indexOf("jvLazyLibViaEval") < 0);
ok("L2-3 不再有 GM 取源码通道 jvLazyLibFetchText", t.indexOf("jvLazyLibFetchText") < 0);
ok("L2-4 不再有幂等状态表 __jvLazyLibState", t.indexOf("__jvLazyLibState") < 0);
ok("L2-5 全文件不再出现 eval 字符串执行", countOf("(0, eval)") === 0, "actual=" + countOf("(0, eval)"));
ok("L2-6 不再往 head 插 data-jv-lazy 标签", t.indexOf("data-jv-lazy") < 0);

console.log("=== 三、就绪探测保留（供四个调用点优雅降级） ===");
ok("L3-1 存在 JV_LAZY_LIBS 表", t.indexOf("const JV_LAZY_LIBS = {") >= 0);
const libs = sliceBetween("const JV_LAZY_LIBS = {", "};");
["md5", "toastify", "viewer", "tabulator"].forEach(function (n) {
  ok("L3-2 表中登记了 " + n, libs.indexOf(n + ":") >= 0);
});
ok("L3-3 表里只有 globalName / label，不再登记任何 url", libs.indexOf("cdn.jsdelivr.net") < 0 && libs.indexOf("url:") < 0);
ok("L3-4 有就绪判定 jvLazyLibReady", t.indexOf("function jvLazyLibReady(name)") >= 0);
const mainFn = grab("function jvLazyLib(name) {");
ok("L3-5 jvLazyLib 只做就绪查询，没有注入分支", mainFn.indexOf("jvLazyLibReady(name)") >= 0 && mainFn.indexOf("createElement") < 0);
ok("L3-6 jvLazyLib 恒返回 Promise<boolean>（调用点 await 语义不变）", mainFn.indexOf("Promise.resolve(") >= 0);

console.log("=== 四、启动自检（把静默失败变成可见） ===");
ok("L4-1 存在 jvRequireSelfCheck", t.indexOf("function jvRequireSelfCheck()") >= 0);
const selfCheck = grab("function jvRequireSelfCheck() {");
ok("L4-2 自检遍历全部四个库", selfCheck.indexOf("JV_LAZY_LIBS") >= 0 && selfCheck.indexOf("jvLazyLibReady(name)") >= 0);
ok("L4-3 缺库时写 clog warn（有 clog 时进日志面板）", selfCheck.indexOf("jvWarn(") >= 0);
ok("L4-4 无 clog 时回落 console.warn，不抛异常", selfCheck.indexOf("console.warn") >= 0);
ok("L4-5 自检函数体内不抛异常", selfCheck.indexOf("throw") < 0);
ok("L4-6 启动尾调用了一次 jvRequireSelfCheck", countOf("jvRequireSelfCheck();") >= 1, "actual=" + countOf("jvRequireSelfCheck();"));

console.log("=== 五、四个调用点的守卫仍在且有降级 ===");
ok("L5-1 md5 守卫在 buildSignature 内（2.9.16 起 md5 仅服务评论 getReviews 与相关清单 related 两条鉴权链）", grab("async function buildSignature() {").indexOf("jvLazyLib(\"md5\")") >= 0);
ok("L5-2 md5 缺失时抛明确错误（不静默返回坏签名）", grab("async function buildSignature() {").indexOf("throw new Error(\"md5") >= 0);
ok("L5-3 2 个调用点本来就是 await buildSignature()（原 8 处：2.9.15 删 getMovieDetail/getMagnets 共 3 处，见 notes/V2.9.2/127 N-3；2.9.16 免VIP 移除随 HitShowPlugin/TOP250Plugin 删 playback/login/top250 共 3 处，见 notes/V2.9.2/137 §八；getReviews/related 两处保留——评论与相关清单的唯一鉴权）", countOf("await buildSignature()") === 2, "actual=" + countOf("await buildSignature()"));
ok("L5-4 新 Tabulator 共 4 处", countOf("new Tabulator(") === 4, "actual=" + countOf("new Tabulator("));
ok("L5-5 四处都有 tabulator 守卫", countOf("await jvLazyLib(\"tabulator\")") === 4, "actual=" + countOf("await jvLazyLib(\"tabulator\")"));
ok("L5-6 四处都有降级文案", countOf("表格组件未就绪") >= 4, "actual=" + countOf("表格组件未就绪"));
ok("L5-7 viewer 守卫仍在", t.indexOf("await jvLazyLib(\"viewer\")") >= 0);
ok("L5-8 viewer 缺失时清临时容器 + 给提示", t.indexOf("大图组件未就绪") >= 0);
ok("L5-9 Toastify 调用点已改回同步（不再 .then 异步加载）", t.indexOf("jvLazyLib(\"toastify\").then") < 0);
ok("L5-10 Toastify 未就绪时留 console.warn 兜底", t.indexOf("Toastify 未就绪，本条提示被跳过") >= 0);
ok("L5-11 showMessage 仍是非 async（两处调用方立刻 .closeShow）",
  sliceBetween("    const showMessage = (msg, type, gravityOrOptions, positionOrOptions, options) => {", "        return toast;").indexOf("const showMessage = async") < 0);

console.log("=== 六、文案与版本 ===");
ok("L6-1 旧的误导文案「网络不通或被站点 CSP 拦截」已全部清除", countOf("网络不通或被站点 CSP 拦截") === 0, "actual=" + countOf("网络不通或被站点 CSP 拦截"));
ok("L6-2 新文案指明是 @require 未加载并给出处置", t.indexOf("请在 Tampermonkey 中重新安装本脚本") >= 0 || t.indexOf("可在 Tampermonkey 中重新安装本脚本") >= 0);
// V2.9.3 修订：本门原来写死 "// @version 2.9.2"。2.9.3 只是把回滚成果继续带着往前走，不改变本门
// 要守的东西（@require 回滚必须还在），所以改成「2.9.2 或更高」的形状断言，避免每次升版都要动它。
// V3.0.0 修订：只放宽「大版本号」这一维（3.x 起亦放行），2.x 的原有下界（≥2.9.2）原样保留，
// 不放宽其他判据——回退到 1.x 或更低的 2.x 仍然会红。
ok("L6-3 头部 @version 为 x.y.z 形状且不低于 2.9.2（3.x 起大版本亦放行）", /\/\/ @version\s+(?:(?:[3-9]|\d{2,})\.\d+\.\d+|2\.(?:9\.(?:[2-9]|\d{2,})|[1-9]\d\.\d+))/.test(t));
ok("L6-4 回滚理由已写进源码注释（防再次踩坑）", t.indexOf("USER_SCRIPT 隔离 world") >= 0 && t.indexOf("external_update_interval") >= 0);
ok("L6-5 未引入 use strict", countOf("\"use strict\"") === 0);
ok("L6-6 CSS 仍是运行期 importResource（与 JS 加载方式无关）", t.indexOf("toastify-js@1.12.0/src/toastify.min.css") >= 0 && t.indexOf("tabulator_semanticui.min.css") >= 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
