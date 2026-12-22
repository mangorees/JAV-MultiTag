/* V3.5.0-test.8 门：D-5（自证比对锚点容器）+ D-6（避让结果必须可判）
   依据：219 议案 §4 D-2/D-3/D-4 的后续两项，真机 T2（fc2db.net 778 档）与 T1/EOD 报告暴露。
   口径：只看 test/src 的静态文本契约 + 版本串，不锁历史版本号（218 §4.1）。 */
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

console.log("=== 〇、版本号两处同步 ===");
/* V3.5.0-test.9 起本门是历史门（218 §4.1：版本串由当期门负责）：
   改判「不早于 test.8 且两处一致」，避免每次顺延版本都回头改历史门。 */
function verNum(s) { const m = /(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?/.exec(s); return m ? [+m[1], +m[2], +m[3], +(m[4]||0)] : null; }
function verGte(a, b) {
  const x = verNum(a), y = verNum(b);
  if (!x || !y) return false;
  for (let i = 0; i < 4; i++) { if (x[i] > y[i]) return true; if (x[i] < y[i]) return false; }
  return true;
}
const verAt = (function () { const m = /\/\/ @version\s+(\S+)/.exec(t); return m ? m[1] : ""; })();
const verFallback = (function () { const m = /return "(\d+\.\d+\.\d+(?:-test\.\d+)?)";/.exec(t); return m ? m[1] : ""; })();
ok("V0-1 @version 不早于 3.5.0-test.8", verGte(verAt, "3.5.0-test.8"), "actual=" + verAt);
ok("V0-2 运行时版本回落串与 @version 一致", verFallback === verAt, "fallback=" + verFallback);

console.log("=== 一、D-5：自证必须比对锚点容器 ===");
const ovBlock = sliceBetween("function jvEntryBoxOverflows", "function jvAppendEntryFallback");
ok("D5-1 函数签名接受第二参数 anchorEl", /function jvEntryBoxOverflows\(el, anchorEl(?:, rectCache)?\)/.test(ovBlock));
ok("D5-2 保留 217/219 既有判据（尺寸 0 / 横向 / 纵向视口）",
  /r\.width <= 0 \|\| r\.height <= 0/.test(ovBlock) && /r\.right > vw \+ 1/.test(ovBlock) && /r\.bottom > \(vh \|\| 0\) \+ 1/.test(ovBlock));
ok("D5-3 新增「越出锚点容器上下沿」判据，且锚点不可测时跳过",
  /anchorEl\.getBoundingClientRect/.test(ovBlock) &&
  /r\.top < a\.top - s \|\| r\.bottom > a\.bottom \+ s/.test(ovBlock) &&
  /a\.width > 0 && a\.height > 0/.test(ovBlock));
ok("D5-4 三处调用点都传了锚点（navBar 自建条 + 插入后首测 + 窄变体复测）",
  (t.match(/jvEntryBoxOverflows\(boxEl, \$nav\[0\](?:, _rc)?\)/g) || []).length === 2 &&
  /jvEntryBoxOverflows\(barEl, barEl\.parentElement\)/.test(t));
ok("D5-5 未引入设备像素定位常量（C-B）",
  !/jvEntryBoxOverflows[\s\S]{0,1200}?(?:left|top|right|bottom)\s*:\s*-?\d+px/.test(ovBlock));

console.log("=== 二、D-6：避让结果必须可判 ===");
ok("D6-1 存在 JV_AVOID_STATE 状态量（mark/sel/hits）",
  /var JV_AVOID_STATE\s*=\s*\{\s*mark:/.test(t) && /sel:/.test(t) && /hits:/.test(t));
ok("D6-2 存在 jvMarkAvoid 写入 data-jv-avoid 与 data-jv-avoid-hits",
  /function jvMarkAvoid\(el, mark\)/.test(t) &&
  /setAttribute\("data-jv-avoid", m\)/.test(t) &&
  /setAttribute\("data-jv-avoid-hits"/.test(t) &&
  /removeAttribute\("data-jv-avoid-hits"\)/.test(t));
const avBlock = sliceBetween("function jvFallbackAvoidTop", "function jvClampFallbackBox");
ok("D6-3 avoidState 三态赋值齐全：hit / generic / none",
  /mark: "none"/.test(avBlock) && /avoidState\.mark = "hit"/.test(avBlock) && /avoidState\.mark = "generic"/.test(avBlock));
ok("D6-4 hits 与位置运算同口径（仅统计参与避让计算的目标）",
  /if \(r\.top > 120 \|\| r\.bottom > 260\) continue;[\s\S]{0,120}?avoidState\.hits\+\+/.test(avBlock));
ok("D6-5 结果回写到模块状态，供浮层读取",
  /JV_AVOID_STATE = avoidState;/.test(avBlock));
ok("D6-6 浮层夹取后打标记（jvClampFallbackBox 内调用 jvMarkAvoid(el)）",
  /jvClampFallbackBox[\s\S]{0,900}?jvMarkAvoid\(el\);/.test(t));
ok("D6-7 留在站点导航内时打 nav 标记（与浮层态可区分）",
  (t.match(/jvMarkAvoid\(boxEl, "nav"\)/g) || []).length === 2);
ok("D6-8 只标记不改位置：jvMarkAvoid 内无 style./left/top 写入",
  !/jvMarkAvoid[\s\S]{0,600}?\.style\./.test(sliceBetween("function jvMarkAvoid", "function jvClampFallbackBox")));
/* R-4a 回归（2026-12-13 真机：jav321 走 navBar 分支，三键插好却没打标记）：
   navBar 分支的成功 return 前也必须 jvMarkAvoid(...,"nav")，否则该分支永远无标记。 */
const mountBlock = sliceBetween("function jvMountEntryBox", "function jvPlaceSimpleSetting");
ok("D6-9 navBar 分支成功返回前也打 nav 标记（R-4a 回归）",
  /if \(barEl && !jvEntryBoxOverflows\(barEl, barEl\.parentElement\)\) \{ jvMarkAvoid\(barEl, "nav"\); return; \}/.test(mountBlock));

console.log("=== 三、契约不破（历史设计仍在） ===");
ok("C1 219 D-2 纵向判据仍在", /var vert = \(r\.bottom > \(vh \|\| 0\) \+ 1\)/.test(t));
ok("C2 219 D-3/D-4 通用兜底表仍在且被引用",
  /var JV_AVOID_GENERIC_SEL\s*=/.test(t) && (t.match(/JV_AVOID_GENERIC_SEL/g) || []).length >= 4);
ok("C3 217 N-2-c 窄变体档位仍在（jv-entry-narrow）", /boxEl\.classList\.add\("jv-entry-narrow"\)/.test(t));
/* 入口路径解析-白名单对齐（t1 裁定 A）：保留「不改 state/ 与正式 src/」契约文字与只读口径。
   合法只读源是固定规则白名单（不随环境变量任意扩张，否则恒真）：
   ① test/src；② 正式 JAV-MultiTag-V2/src；③ 本轮 arch/src 构建产物（须位于 arch/out 下，
   且文件名为正式安装产物名 JAV-MultiTag.user.js 或既有门镜像名 JAV-MultiTag-V2.user.js）。
   非白名单路径（含临时副本）必须判红，不伪造路径字符串。 */
function c4IsAllowlistedReadonlySource(p) {
  const abs = path.resolve(p);
  const bases = [
    path.resolve(__dirname, "..", "src"),
    path.resolve(__dirname, "..", "..", "src"),
  ];
  if (bases.some((b) => abs.startsWith(b + path.sep))) return true;
  const archOut = path.resolve(__dirname, "..", "..", "arch", "out");
  const base = path.basename(abs);
  return abs.startsWith(archOut + path.sep) &&
    (base === "JAV-MultiTag.user.js" || base === "JAV-MultiTag-V2.user.js");
}
ok("C4 未改动 state/ 与正式 src/（本门只读 test/src）", c4IsAllowlistedReadonlySource(SRC));

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
