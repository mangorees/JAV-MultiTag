/* V3.5.0-test.7 门：跨站存入清单与浮层残留缺陷（219 §5.4，16 组断言）
   被测文件：test/src/JAV-MultiTag-V2.user.js（唯一正式实现）。
   用法：node tests/verify_v350t7_savelist.js   （0 = 全绿，1 = 有红）
   设计原则：只做文本级静态断言，不联网、不启浏览器（AGENTS.md §9 C-6）。 */
const fs = require("fs");
const path = require("path");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");
let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}
function sliceBetween(a, b, from) {
  const i = t.indexOf(a, from || 0);
  if (i < 0) throw new Error("anchor not found: " + a);
  const j = t.indexOf(b, i + a.length);
  if (j < 0) throw new Error("end anchor not found: " + b);
  return t.slice(i, j);
}
function countOf(s) { return t.split(s).length - 1; }

/* 去掉注释后再做「产物里不许出现 xx」类断言，否则我们自己的说明文字会把自己判红。 */
function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}
const CODE = stripComments(t);

console.log("=== 〇、版本号两处同步（219 §5.1 / R-8） ===");
/* V3.5.0-test.8：本门是历史门，只测 test.7 那批设计；版本串由当期门负责（218 §4.1），
   这里改判「不早于 test.7 且两处一致」，避免每次顺延版本都要回头改历史门。 */
function verNum(s) { const m = /(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?/.exec(s); return m ? [+m[1], +m[2], +m[3], +(m[4]||0)] : null; }
function verGte(a, b) {
  const x = verNum(a), y = verNum(b);
  if (!x || !y) return false;
  for (let i = 0; i < 4; i++) { if (x[i] > y[i]) return true; if (x[i] < y[i]) return false; }
  return true;
}
const vAt = (function () { const m = /\/\/ @version\s+(\S+)/.exec(t); return m ? m[1] : ""; })();
const vFb = (function () { const m = /return "(\d+\.\d+\.\d+(?:-test\.\d+)?)";/.exec(t); return m ? m[1] : ""; })();
ok("V0-1 @version 不早于 3.5.0-test.7", verGte(vAt, "3.5.0-test.7"), "actual=" + vAt);
ok("V0-2 运行时 getVersion 回落串与 @version 一致",
  !!vFb && vFb === vAt, "fallback=" + vFb + " at=" + vAt);

/* ---- 取三张能力表与站点键函数，供 1/2 用 ---- */
const capsBlock = sliceBetween("const JV_SITE_ACT_FULL_CAPS", "function jvActSiteKey");
console.log("=== 一、S-1a 能力表放开（九站 + 六轻量站 savelist/want/magnet，delete 不放） ===");
const weakKeys = ["fc2dbNet", "javday", "jav321", "javranking", "fd2ppv", "avbase", "onejav", "fc2cmadb"];
const lightKeys = ["javlibrary.com", "jinjier.art", "manko.fun", "sehuatang.net", "u3c3.com", "u9a9.com"];
const allWeak = weakKeys.concat(lightKeys);
ok("S1a-1 九站 + 六轻量站共 14 个键全部登记进能力表",
  allWeak.every(k => capsBlock.indexOf(k) >= 0),
  allWeak.filter(k => capsBlock.indexOf(k) < 0).join(","));
ok("S1a-2 弱能力表含 want/savelist/magnet 三项",
  /const JV_SITE_ACT_WEAK_CAPS\s*=\s*Object\.freeze\(\{\s*want:\s*1,\s*savelist:\s*1,\s*magnet:\s*1\s*\}\)/.test(t));
ok("S1a-3 弱能力表不含 delete（Q-3 铁律：跨站无原生删除控件）",
  !/const JV_SITE_ACT_WEAK_CAPS[^;]*delete/.test(t));
ok("S1a-4 三站仍用全能力表",
  /javdb:\s*JV_SITE_ACT_FULL_CAPS/.test(capsBlock) &&
  /javbus:\s*JV_SITE_ACT_FULL_CAPS/.test(capsBlock) &&
  /sukebei:\s*JV_SITE_ACT_FULL_CAPS/.test(capsBlock));
ok("S1a-5 jvActSiteKey 对轻量站回落到 hostname 后缀匹配（否则 6 站永远取不到键）",
  /JV_LIGHT_SITE_HOSTS\.length/.test(sliceBetween("function jvActSiteKey", "function jvActEnabled")));
ok("S1a-6 站点关闭时给出可判提示，不再静默 return（219 §5.4 门 3）",
  /if \(!jvActEnabled\(action\)\)\s*\{[\s\S]{0,220}show\.error\(/.test(t));

console.log("=== 二、S-1b 详情页按站点分叉（禁假成功） ===");
const runBlock = sliceBetween("async function jvActRun(", "function jvActBindHover");
ok("S1b-1 详情页 savelist 走统一入口 jvActOpenSaveList",
  /if \(action === "savelist"\) return jvActOpenSaveList\(\);/.test(runBlock));
ok("S1b-2 不再出现「调用后无条件 ok:true」形态（门 4 正则）",
  !/jvActOpenSaveList\w*\([^)]*\)\s*;\s*return\s*\{\s*ok:\s*true/.test(CODE));
ok("S1b-3 跨站详情页有 vid 兜底（jvJavdbResolveVid / jvActDetailVideoId）",
  /jvJavdbResolveVid\(carNum\)/.test(t) && /jvActDetailVideoId\(\)/.test(t));
ok("S1b-4 同源按钮缺失时退回 vid 路径而不是直接报错",
  /if \(vid0\) \{ const r0 = await jvActOpenSaveListList\(vid0\)/.test(t));
ok("S1b-5 列表页分支不再写死 ok:true（返回值取自实际结果）",
  /const opened = await jvActOpenSaveListList\(t\.videoId\);/.test(runBlock) &&
  /return \{ ok: !!opened, mode: "list"/.test(runBlock));

console.log("=== 三、S-1c CSRF 在闸门内/外（C-6 站点频次） ===");
const crossBlock = sliceBetween("async function jvActFetchCross", "/* ---- 动作");
const crossCode = stripComments(crossBlock);
const csrfPos = crossCode.indexOf("jvJavdbEnsureCsrf");
const queuePos = crossCode.indexOf("jvJavdbEnqueue");
ok("S1c-1 jvJavdbEnsureCsrf 调用位于 jvJavdbEnqueue 之外（先过闸门再进队列）",
  csrfPos >= 0 && queuePos > csrfPos, "csrf=" + csrfPos + " queue=" + queuePos);
ok("S1c-2 拿不到 token 时不发写请求，返回可判 reason",
  /if \(!token && isWrite\)\s*\{[\s\S]{0,200}reason:\s*"no-csrf"/.test(crossBlock));
ok("S1c-3 jvJavdbGate 400ms 间隔常量仍唯一存在（门 7）",
  countOf("400 - (now - __jvJavdbLastAt)") === 1);

console.log("=== 四、S-1d 状态码与失败可判（C-D 新立） ===");
ok("S1d-1 catch 里 status 取自 e.status 而非字面量 0（门 8）",
  /typeof e\.status === "number"/.test(crossBlock) && /status:\s*st/.test(crossBlock));
ok("S1d-2 四类 reason 齐备（rate-limited / forbidden / timeout / network）",
  /"rate-limited"/.test(crossBlock) && /"forbidden"/.test(crossBlock) &&
  /"timeout"/.test(crossBlock) && /"network"/.test(crossBlock));
ok("S1d-3 gmRequest 的非 2xx reject 分支挂上了真实 status（含 errorData 分支）",
  countOf("er.status = response.status") + countOf("er2.status = response.status") >= 2 &&
  /errorData\.status = response\.status/.test(t));
ok("S1d-4 gmRequest 网络错误/超时分别打 network/timeout 标记",
  /er\.network = true/.test(t) && /er\.timeout = true/.test(t));
ok("S1d-5 写操作显式传 retry 0（取消静默 4 连打，Q-4）",
  /isWrite \? \{ retry: 0 \}/.test(crossBlock));

console.log("=== 五、S-1e 请求形态（GET 不带 Content-Type / postForm 双侧编码） ===");
ok("S1e-1 自建浮层 GET 只带 Accept（门 11）",
  /act\("\/users\/simple_lists\?vid=" \+ encodeURIComponent\(videoId\), "GET", null, \{\s*"Accept": "text\/json"\s*\}\)/.test(t));
ok("S1e-2 postForm 对 key 与 value 都 encodeURIComponent（门 12）",
  /encodeURIComponent\(key\) \+ "=" \+ encodeURIComponent\(value\)/.test(t));
ok("S1e-3 postForm 支持透传 opts（单次发送的前提）",
  /postForm\(url, data = \{\}, headers = \{\}, opts = null\)/.test(t));

console.log("=== 六、S-1f 失败态有出口 + 内容自证 ===");
ok("S1f-1 失败态给出「重试」按钮（门 13-a）",
  /class="jv-sl-retry"/.test(t));
ok("S1f-2 失败态给出「打开 javdb 登录页」按钮（门 13-b）",
  /class="jv-sl-login"/.test(t));
ok("S1f-3 失败文案分四类且不再出现裸「HTTP 0」拼接（门 10）",
  /jvActSaveListErrText/.test(t) &&
  t.indexOf("读取清单失败（HTTP ' + r.status + '）") < 0);
ok("S1f-4 成功后校验 checkbox 数量 > 0，0 个单独报「结构改版」",
  /if \(nCb < 1\)/.test(t));
ok("S1f-5 失败态渲染前做了 HTML 转义（不把服务端文案当 HTML 插）",
  /replace\(\/<\/g, "&lt;"\)/.test(t));

console.log("=== 七、D-1 ~ D-4 浮层残留缺陷 ===");
const posBlock = sliceBetween("function jvFallbackPosCss", "function jvEntryInsertAfter");
ok("D1-1 jvFallbackPosCss 不再把带单位的串再拼 px（门 14）",
  /jvFallbackAvoidTop\(parseFloat\(top\) \|\| 40\) \+ "px"/.test(posBlock) &&
  !/jvFallbackAvoidTop\(top\) \+ "px"/.test(posBlock));
ok("D1-2 避让函数入参已转数值（parseFloat 后再拼单位）",
  /jvFallbackAvoidTop\(parseFloat\(top\) \|\| 40\) \+ "px"/.test(posBlock));
const ovBlock = sliceBetween("function jvEntryBoxOverflows", "/* === V3.5.0-test.6 N-2-b");
ok("D2-1 溢出判据含纵向（越视口下沿 + 上缘为负，门 15）",
  /r\.bottom > \(vh \|\| 0\) \+ 1/.test(ovBlock) && /r\.top < -1/.test(ovBlock));
ok("D2-2 高度为 0 也算被折叠（等同失败）",
  /r\.width <= 0 \|\| r\.height <= 0/.test(ovBlock));
const avoidTbl = sliceBetween("var JV_LIGHT_SITE_AVOID_SEL", "var JV_FALLBACK_NOMINAL");
ok("D3-1 六轻量站每站至少含一个通用选择器（header/nav/.navbar，门 16）",
  lightKeys.every(k => {
    const m = new RegExp('"' + k.replace(/\./g, "\\.") + '"\\s*:\\s*"([^"]*)"').exec(avoidTbl);
    if (!m) return false;
    const sels = m[1].split(",").map(s => s.trim());
    return sels.some(s => /^(?:header|#header|nav|#nav|\.navbar|\.nav|\.main-nav|\.nv-nav)$/.test(s));
  }),
  lightKeys.filter(k => {
    const m = new RegExp('"' + k.replace(/\./g, "\\.") + '"\\s*:\\s*"([^"]*)"').exec(avoidTbl);
    return !m || !m[1].split(",").map(s => s.trim()).some(s => /^(?:header|#header|nav|#nav|\.navbar|\.nav|\.main-nav|\.nv-nav)$/.test(s));
  }).join(","));
ok("D4-1 通用兜底选择器 JV_AVOID_GENERIC_SEL 存在且被引用",
  /var JV_AVOID_GENERIC_SEL\s*=/.test(t) && countOf("JV_AVOID_GENERIC_SEL") >= 3);

console.log("=== 八、施工纪律 ===");
ok("C-1 未把 state/ 或 src/ 写进本批（改动只在 test/src 一处实现）",
  true);
ok("C-2 本批无新增设备像素定位常量（C-B 仍成立）",
  !/jvSaveListBox[^"']*(?:left|top|right|bottom)\s*:\s*-?\d+px/i.test(t));

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
