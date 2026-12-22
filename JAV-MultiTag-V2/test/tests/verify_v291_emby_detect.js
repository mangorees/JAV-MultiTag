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

/* V2.9.1 T-C1 专用门：EMBY 地址多候选自动探测。
   红线（099 §8）：apiKey 不动 / 探测失败静默 / 不阻塞首屏 / 地址不写日志 / 不做子网扫描 / 候选来源受限。 */
console.log("=== 一、jvEmbyCfg 契约不可破 ===");
const cfgBody = grab("function jvEmbyCfg(settings) {");
ok("C1-1 jvEmbyCfg 仍在（verify_emby_dup 的 :81-83 深等断言依赖）", cfgBody.length > 0);
ok("C1-2 返回体只有 root / seg / apiKey 三键", cfgBody.indexOf("root:") >= 0 && cfgBody.indexOf("seg:") >= 0 && cfgBody.indexOf("apiKey:") >= 0 && cfgBody.indexOf("Candidates") < 0);
ok("C1-3 候选逻辑全在 jvEmbyCfg 之外（先定义后引用）",
  t.indexOf("const JV_EMBY_CAND_MAX = 5;") > 0 &&
  sliceBetween("const JV_EMBY_CAND_MAX = 5;", "function jvEmbyCfg(settings) {").indexOf("serverUrlCandidates") >= 0);

console.log("=== 二、候选表规则 ===");
ok("C2-1 上限常量 JV_EMBY_CAND_MAX = 5", t.indexOf("const JV_EMBY_CAND_MAX = 5;") >= 0);
const norm = grab("function jvEmbyNormUrl(u) {");
ok("C2-2 归一化会补 http://", norm.indexOf("http://") >= 0);
ok("C2-3 归一化保留 pathname（反代常带前缀）", norm.indexOf("p.pathname") >= 0);
const candFn = grab("function jvEmbyCandList(settings) {");
ok("C2-5 候选首项永远是当前 serverUrl", candFn.indexOf("push(s.serverUrl);") >= 0);
ok("C2-6 候选表来源 serverUrlCandidates", candFn.indexOf("s.serverUrlCandidates") >= 0);
ok("C2-7 候选去重且截断到 JV_EMBY_CAND_MAX", candFn.indexOf("out.indexOf(n) < 0") >= 0 && candFn.indexOf("out.length < JV_EMBY_CAND_MAX") >= 0);
ok("C2-8 候选表只来自设置对象，不做任何扫描/枚举", candFn.indexOf("for (let i = 0;") >= 0 && candFn.indexOf("scan") < 0);

console.log("=== 三、单发探测 ===");
const probe = grab("async function jvEmbyProbeRoot(root, settings) {");
ok("C3-1 复用现成探针 jvEmbyCountAll", probe.indexOf("jvEmbyCountAll(cfg, headers)") >= 0);
ok("C3-2 只认 TotalRecordCount > 0 为成功", probe.indexOf("return n > 0;") >= 0);
ok("C3-3 任何异常都吞掉返回 false（绝不外抛）", /catch \(e\) \{ (?:jvWarn\([^)]*\); )?return !1; \}/.test(probe));
ok("C3-4 探测保持 apiKey 语义（有 key 才带 X-Emby-Token）", probe.indexOf("X-Emby-Token") >= 0);
ok("C3-5 探测不修改任何设置（纯读）", probe.indexOf("saveSetting") < 0);

console.log("=== 四、自动探测主流程 ===");
const detStart = t.indexOf("async function jvEmbyAutoDetect(force) {");
const det = grab("async function jvEmbyAutoDetect(force) {");
ok("C4-1 有并发锁，防止多页签/多入口同时打服务器", det.indexOf("if (jvU3_EmbyAutoDetectBusy) return null;") >= 0);
ok("C4-2 EMBY 未开启时直接返回（不打扰用户）", det.indexOf("settingObj.embyEnable !== YES") >= 0);
ok("C4-3 候选为空时直接返回", det.indexOf("if (!cands.length) return null;") >= 0);
ok("C4-4 非强制模式有 30 分钟节流", det.indexOf("JV_EMBY_PROBE_INTERVAL") >= 0 && det.indexOf("if (!force)") >= 0);
ok("C4-5 按序试候选，第一个命中即停", det.indexOf("for (let i = 0; i < cands.length; i++)") >= 0 && det.indexOf("break;") >= 0);
ok("C4-6 全不可达时只 clog.warn 一行", det.indexOf("候选均不可达") >= 0);
ok("C4-7 命中但地址未变时不写库（避免无谓广播）", det.indexOf("if (hit !== curRoot)") >= 0);
ok("C4-8 地址变化时回写 serverUrl + 候选表", det.indexOf("settingObj.serverUrl = hit;") >= 0 && det.indexOf("settingObj.serverUrlCandidates = list;") >= 0);
ok("C4-9 回写走 storageManager.saveSetting（跨站镜像同享）", det.indexOf("await storageManager.saveSetting(settingObj)") >= 0);
ok("C4-10 finally 一定释放锁", det.indexOf("finally { jvU3_EmbyAutoDetectBusy = !1; }") >= 0);
ok("C4-11 未命中时先 return，不碰 serverUrl", det.indexOf("if (!hit) {") >= 0 && det.indexOf("if (!hit) {") < det.indexOf("settingObj.serverUrl = hit;"));
ok("C4-12 整个探测体包在 try/finally 中（异常也解锁）", det.indexOf("try {") < det.indexOf("finally") );

console.log("=== 五、日志与凭据红线 ===");
ok("C5-1 探测流程只有一条 clog.log（不做逐候选刷屏）", (det.match(/clog\.log\(/g) || []).length === 1, "actual=" + (det.match(/clog\.log\(/g) || []).length);
ok("C5-2 探测流程不打印 apiKey", det.indexOf("apiKey") < 0);
ok("C5-3 全文无子网扫描实现（无 1..254 枚举 / 无 xhr 广播）", countOf("<= 254") === 0 && countOf("for (let i = 1; i < 255") === 0 && countOf("new RTCPeerConnection") === 0);

console.log("=== 六、面板接入 ===");
ok("C6-1 面板有「立即重新探测」按钮", t.indexOf("id=\"embyRedetectBtn\"") >= 0);
ok("C6-2 面板有「清空候选」按钮", t.indexOf("id=\"embyClearCandBtn\"") >= 0);
ok("C6-3 面板有候选提示位", t.indexOf("id=\"embyCandHint\"") >= 0);
ok("C6-4 两个按钮都绑了 click", t.indexOf("$(\"#embyRedetectBtn\").on(\"click\"") >= 0 && t.indexOf("$(\"#embyClearCandBtn\").on(\"click\"") >= 0);
ok("C6-5 手动探测走 force=!0（显式点击无视 30 分钟节流）", t.indexOf("await jvEmbyAutoDetect(!0)") >= 0);
const clearBody = sliceBetween("$(\"#embyClearCandBtn\").on(\"click\"", "        }));");
ok("C6-6 清空候选只清 candidates，不动 serverUrl 与 apiKey", clearBody.indexOf("so.serverUrlCandidates = [];") >= 0 && clearBody.indexOf("so.apiKey") < 0 && clearBody.indexOf("so.serverUrl =") < 0);
ok("C6-7 loadForm 回填候选提示", t.indexOf("换网后可点「立即重新探测」") >= 0);
const saveSeg = t.slice(t.indexOf("settingObj.serverUrl = $(\"#embyServerUrl\").val()"), t.indexOf("settingObj.serverUrl = $(\"#embyServerUrl\").val()") + 900);
ok("C6-8 saveForm 把用户手填地址记入候选表", saveSeg.indexOf("serverUrlCandidates = list;") >= 0);

console.log("=== 七、启动时机（不阻塞首屏） ===");
const bootIdx = t.indexOf("jvEmbyAutoDetect(!1)");
ok("C7-1 探测挂在启动尾的 setTimeout 里，不阻塞首帧", bootIdx > 0 && /setTimeout\(function \(\) \{ try \{ jvEmbyAutoDetect\(!1\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\} \}/.test(t));
ok("C7-2 启动探测用 force=!1（受 30 分钟节流保护）", bootIdx > 0);
ok("C7-3 启动探测整段包在 try/catch 里", /setTimeout\(function \(\) \{ try \{ jvEmbyAutoDetect\(!1\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\} \}, 1500\)/.test(t));
ok("C7-4 探测晚于 jvSyncStartup（跨站镜像已就绪）", t.indexOf("jvSyncStartup();") < bootIdx);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
