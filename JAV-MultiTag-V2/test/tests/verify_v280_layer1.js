/* V2.8.0 层1 专用门（097 §1.3）：无码纯数字通道（1-A）＋ FC2 数字尾巴（1-C）＋ 轻量站文本闸放宽（1-B）。
   用法：node tests\verify_v280_layer1.js
   口径：① 静态锚点仍在；② 1-A 正例/反例；③ 1-C 尾巴正则；④ 1-B 闸语义；⑤ 字母通道零回归（1-A/1-C 不得抢走原结果）。 */
const fs = require("fs");
const path = require("path");
globalThis.jvWarn = globalThis.jvWarn || function(){}; // U-3 后抽取区块的 catch 调用 jvWarn，独立求值需空桩（t1 原件同款）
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

/* ============ 一、静态：层1 常量与函数存在，且不破坏既有锚点 ============ */
console.log("=== 一、静态：层1 落点 ===");
ok("A-1 JV_DIGIT_CODE_SRC 已定义", t.indexOf("const JV_DIGIT_CODE_SRC = ") >= 0);
ok("A-2 jvDigitCodeAccept 已定义", /function jvDigitCodeAccept\(rawText\) \{/.test(t));
ok("A-3 1-A 插在 siteExtractCode 之后、SITE_ADAPTERS 之前",
  t.indexOf("function siteExtractCode") < t.indexOf("function jvDigitCodeAccept") &&
  t.indexOf("function jvDigitCodeAccept") < t.indexOf("const SITE_ADAPTERS = ["));
ok("A-4 既有 JV_CODE_SEG 整行未改", t.indexOf('const JV_CODE_SEG = "((?:\\\\d{1,4})?(?=[A-Za-z])[A-Za-z0-9]{1,12})";') >= 0);
ok("A-5 1-C 数字尾巴分支存在", /const _tail = \/\^FC2\[\\s\\-_\]\*\(\?:PPV\)\?\[\\s\\-_\]\*\(\\d\{6,8\}\)\$\/i\.exec\(s\);/.test(t));
ok("A-6 1-C 位于 parts.length 早退之前",
  t.indexOf("const _tail =") > 0 && t.indexOf("const _tail =") < t.indexOf("if (parts.length < 2) return null;"));
ok("A-7 1-B 旧的一刀切字母闸已不存在", t.indexOf("if (!/[A-Za-z]/.test(v)) return NodeFilter.FILTER_REJECT;") < 0);
ok("A-8 1-B 新闸同时认字母与 1-A 通道", /if \(!\/\[A-Za-z\]\/\.test\(v\) && !\(typeof jvDigitCodeAccept === "function" && jvDigitCodeAccept\(v\)\)\) return NodeFilter\.FILTER_REJECT;/.test(t));
ok("A-9 jvLinkifyLightRoot 内已接 1-A 兜底取号", /code = \(typeof jvDigitCodeAccept === "function"\) \? \(jvDigitCodeAccept\(node\.nodeValue\) \|\| null\) : null;/.test(t));

/* ============ 二、动态：从源码抽区块跑纯函数 ============ */
console.log("=== 二、动态：抽区块求值 ===");
const a0 = t.indexOf("const JV_CODE_SEG");
const a1 = t.indexOf("const SITE_ADAPTERS");
const b0 = t.indexOf("const JV_CODE_PATTERNS");
const b1 = t.indexOf("unsafeWindow.gmHttp = window.gmHttp = new class {");
ok("B-1 区块锚点齐全", a0 >= 0 && a1 > a0 && b0 > 0 && b1 > b0);
const block = t.slice(a0, a1) + "\n" + t.slice(b0, b1);
let api = null;
try {
  api = new Function("window", "localStorage", "storageManager", "GM_xmlhttpRequest", "location", "setTimeout",
    block + "\nreturn { jvDigitCodeAccept, siteExtractCode, jvExtractCarCode, jvCarCodeKey };"
  )({}, { getItem: () => null, setItem: () => {}, removeItem: () => {} }, { getSetting: () => Promise.resolve({}) }, () => {}, { href: "https://sukebei.nyaa.si/" }, setTimeout);
} catch (e) {
  ok("B-2 沙箱求值成功", false, e.message);
}
/* jvTitleCodeRe 不在上面两个区块里（它定义在 :2709 附近），单独按函数体抽出求值，
   与 tests/verify_sukebei_sup_dom.js 的 grab 口径一致：从签名到下一个「行首 }}」。 */
function grab(sig) {
  const i = t.indexOf(sig);
  if (i < 0) throw new Error("not found: " + sig);
  const j = t.indexOf("\n}", i);
  return t.slice(i, j + 2);
}
let tcr = null;
try {
  tcr = new Function(grab("function jvTitleCodeRe(code, sup)") + "\nreturn jvTitleCodeRe;")();
} catch (e) {
  ok("B-3 jvTitleCodeRe 单独抽取成功", false, e.message);
}
if (api) {
  ok("B-2 沙箱求值成功", true);
  ok("B-3 jvTitleCodeRe 单独抽取成功", typeof tcr === "function");

  /* ---------- 1-A 正例 ---------- */
  const POS = [
    ["112826_01 無修正", "112826-01"],
    ["112826-01", "112826-01"],
    ["112826_001", "112826-001"],
    ["[HD] 112826_01 素人", "112826-01"],
    ["092423_001", "092423-001"],
    ["012524-001", "012524-001"],
    ["092423-01", "092423-01"],
    ["123123-001", "123123-001"],
    ["010119-001", "010119-001"],
    ["タイトル 123456-78 素人", "123456-78"],
    ["[MP4/ 1.3G] [中文字幕] 092423_001 素人", "092423-001"],
  ];
  console.log("=== 三、1-A 正例（无码纯数字形态必须认） ===");
  for (const [s, want] of POS) {
    const got = api.jvDigitCodeAccept(s);
    ok("C 认 " + JSON.stringify(s), got === want, "got=" + JSON.stringify(got) + " want=" + JSON.stringify(want));
  }

  /* ---------- 1-A 反例（负向自证：门的判据不是恒绿） ---------- */
  const NEG = [
    "2026-11-27 更新", "[1080p] タイトルだけ", "Vol.2 - 3 枚組", "4K-2160", "1280-720",
    "x265-10bit", "[X265 10bit] タイトルだけ", "1920-1080", "1234567", "2026-11",
    "20261127-01", "12-31-23-001", "12-31-23", "123123001", "2026-11-27", "1999-12-31",
    "2025-01-02 03:04", "2025-01-02", "01-02-2025", "2025_01_02", "3-2-1", "0-0-0",
    "090-1234-5678", "120-1234-5678", "price 1234-5678", "TEL 090-1234-5678",
    "1920X1080", "384-1080", "1234-56", "12345-67", "01-234-5678", "2160-1080",
    "Tiny_kuzu_1214", "SONE-654",
  ];
  console.log("=== 四、1-A 反例（日期/画质/电话/纯数字长串必须拒） ===");
  for (const s of NEG) {
    const got = api.jvDigitCodeAccept(s);
    ok("D 拒 " + JSON.stringify(s), got === "", "leak=" + JSON.stringify(got));
  }

  /* ---------- 1-C 数字尾巴 ---------- */
  console.log("=== 五、1-C FC2 裸数字尾巴 ===");
  const reTail = tcr("FC2-PPV-5010278");
  ok("E-1 尾巴正则可生成", !!reTail);
  ok("E-2 命中裸数字 5010278", !!reTail && reTail.test("5010278"));
  ok("E-3 命中带前缀原串", !!reTail && reTail.test("FC2-PPV-5010278"));
  ok("E-4 不命中别的数字 1234567", !!reTail && !reTail.test("1234567"));
  ok("E-5 不命中 50102780（右侧还挨着数字）", !!reTail && !reTail.test("50102780"));
  ok("E-6 不命中 15010278（左侧还挨着数字）", !!reTail && !reTail.test("15010278"));
  const reTail2 = tcr("FC2-2767346");
  ok("E-7 FC2-2767346 同构命中", !!reTail2 && reTail2.test("2767346"));
  ok("E-8 尾巴正则对普通番号不生效（仍走原有分段逻辑）",
    (() => { const r = tcr("SONE-654"); return !!r && r.test("SONE-654") && !r.test("999999"); })());

  /* ---------- 五之二、1-C 不得抢走既有形态：FC2 字母番号仍按字面匹配 ---------- */
  console.log("=== 五之二、1-C 边界 ===");
  ok("E-9 五段以下的 FC2 短码不被尾巴通道接管（5014 只有 4 位）",
    (() => { const r = tcr("FC2-5014"); return r === null || r.test("FC2-5014"); })());

  /* ---------- 零回归：字母通道结果不变 ---------- */
  console.log("=== 六、零回归：1-A/1-C 不改变既有识别结果 ===");
  const LEGACY = [
    ["URE-143", "URE-143"],
    ["[FC2-PPV-5010278] 作品詳細", "FC2-PPV-5010278"],
    ["PRED-906 一些标题", "PRED-906"],
    ["v008", "V-008"],
    ["[HD 720p] 300MIUM-1410 素人妻", "300MIUM-1410"],
    ["116SHN-789", "116SHN-789"],
    ["T38-076", "T38-076"],
    ["91CM-248", "91CM-248"],
  ];
  for (const [s, want] of LEGACY) {
    const a = api.jvExtractCarCode(s);
    const b = api.siteExtractCode(s);
    ok("F 回归 " + JSON.stringify(s), a === want && b === want, "jvExtract=" + JSON.stringify(a) + " site=" + JSON.stringify(b));
  }
  ok("F-9 Tiny_kuzu_1214 仍不误匹配", api.jvExtractCarCode("Tiny_kuzu_1214") === null);
  ok("F-10 H265 不被拆成 H-265", !/^H-265$/i.test(api.siteExtractCode("[H265 1080p] 413INSTV-456 素人") || ""));
  ok("F-11 字母通道不因 1-A 存在而接受纯数字串", api.siteExtractCode("5010278") === "");
}

/* ============ 七、1-B 闸语义（行为级：用真源码里的判据求值） ============
   关键口径：闸（jvLinkifyLightRoot 的 acceptNode）只决定「这个文本节点值不值得进抽取」，
   真正的噪声过滤在 jvExtractCarCode / jvDigitCodeAccept 里。所以这里必须按**两段式**断言：
   闸放行 + 抽取有结果 = 该节点会被链接化；闸放行 + 抽取为空 = 只是多跑一次抽取，不会误链。
   （若只断言闸本身，会把「画质标签有字母所以闸放行」误判成缺陷 —— 那是既有行为，不是 1-B 引入的。） */
console.log("=== 七、1-B 文本闸语义（两段式） ===");
const gateFn = new Function("v", "jvDigitCodeAccept",
  "return !/[A-Za-z]/.test(v) && !(typeof jvDigitCodeAccept === 'function' && jvDigitCodeAccept(v));"
);
function linkified(s) {
  if (gateFn(s, api.jvDigitCodeAccept)) return null;
  const c = api.jvExtractCarCode(s);
  if (c) return c;
  return api.jvDigitCodeAccept(s) || null;
}
if (api) {
  console.log("--- 七之一：闸放行且能取号（必须被链接化） ---");
  const SHOULD_LINK = [
    ["SONE-654 中文字幕", "SONE-654"],
    ["{112826_01 無修正}", "112826-01"],
    ["092423-001 素人 無修正", "092423-001"],
    ["MADV-646", "MADV-646"],
  ];
  for (const [s, want] of SHOULD_LINK) {
    const got = linkified(s);
    ok("G1 会链接化 " + JSON.stringify(s), got === want, "got=" + JSON.stringify(got));
  }
  console.log("--- 七之二：闸放行但抽取为空（不产生链接，允许） ---");
  const NO_LINK = ["[1080p] タイトルだけ", "Vol.2 - 3 枚組", "1920X1080", "x265-10bit"];
  for (const s of NO_LINK) {
    ok("G2 不链接化 " + JSON.stringify(s), linkified(s) === null, "leak=" + JSON.stringify(linkified(s)));
  }
  console.log("--- 七之三：闸直接拦下（连抽取都不跑） ---");
  const GATE_REJECT = ["2026-11-27 更新", "1234567", "1920-1080", "3-2-1"];
  for (const s of GATE_REJECT) {
    ok("G3 闸拦下 " + JSON.stringify(s), gateFn(s, api.jvDigitCodeAccept) === true);
  }
}

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
