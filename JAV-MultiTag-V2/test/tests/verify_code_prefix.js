/* F-4 专用门：番号提取层必须认得「数字前缀」形态（116SHN-789 / 300MIUM-1410 / T38-076 / 91CM-248），
   且不得把画质标签（H265 / X265 / 4K-2160 / 1280-720）误当番号。
   用法：node tests\verify_code_prefix.js */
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

/* ---------- 静态断言：源码结构 ---------- */
console.log("=== 静态：F-4 常量与函数存在 ===");
ok("JV_CODE_SEG 定义存在（字母段允许 1~4 位数字前缀）",
  t.indexOf('const JV_CODE_SEG = "((?:\\\\d{1,4})?(?=[A-Za-z])[A-Za-z0-9]{1,12})";') >= 0);
ok("JV_CODE_PREFIX_RE 由 JV_CODE_SEG 拼装",
  t.indexOf("const JV_CODE_PREFIX_RE = new RegExp(") >= 0 && t.indexOf("+ JV_CODE_SEG +") >= 0);
ok("JV_CODE_LOOSE_RE 由 JV_CODE_SEG 拼装（分隔符可选，救 v008 这种单字母裸码）",
  t.indexOf('const JV_CODE_LOOSE_RE = new RegExp("(?:^|[^A-Za-z0-9])" + JV_CODE_SEG + "[^A-Za-z0-9_]{0,1}(\\\\d{3,7})(?![A-Za-z0-9])");') >= 0);
ok("JV_CODE_NOISE_RE 覆盖 H26x / X26x / \\d{1,4}K / 分辨率", /const JV_CODE_NOISE_RE = \/\^\(\?:\\d\{1,4\}\[KPp\]\|\[HhXx\]26\[45\]\|\\d\{3,4\}X\\d\{3,4\}\)\$\/;/.test(t));
ok("jvCodeSegAccept 存在", /function jvCodeSegAccept\(letters, num\) \{/.test(t));
ok("jvCodeSegAccept 拼回字母+数字再判黑名单", /JV_CODE_NOISE_RE\.test\(L \+ N\)/.test(t));
ok("jvCodeSegAccept 拒绝纯数字段", /if \(\/\^\\d\+\$\/\.test\(L\)\) return "";/.test(t));
ok("siteExtractCode 走 JV_CODE_PREFIX_RE", /m = JV_CODE_PREFIX_RE\.exec\(t\);/.test(t));
ok("siteExtractCode 走 JV_CODE_LOOSE_RE", /m = JV_CODE_LOOSE_RE\.exec\(t\);/.test(t));
ok("siteExtractCode 不再用旧的写死字母段", !/m = \/\(\?:\^\|\[\^A-Za-z0-9\]\)\(\?\[A-Za-z\]\{1,12\}\)/.test(t));
ok("兜底正则复用 JV_CODE_PREFIX_RE", /const JV_CODE_FALLBACK_RE = JV_CODE_PREFIX_RE;/.test(t));
ok("宽松兜底复用 JV_CODE_LOOSE_RE", /const JV_CODE_FALLBACK_LOOSE_RE = JV_CODE_LOOSE_RE;/.test(t));
ok("jvExtractCarCode 兜底过 jvCodeSegAccept", /const acc = jvCodeSegAccept\(loose\[1\], loose\[2\]\);/.test(t));
ok("括号内容保留判据放宽（含数字前缀）", /\[A-Za-z\]\{1,12\}\\s\*-\?\\s\*\\d\{2,7\}/.test(t));

/* ---------- 动态断言：真跑函数 ---------- */
console.log("=== 动态：抽取函数跑样本 ===");
const a0 = t.indexOf("const JV_CODE_SEG");
const a1 = t.indexOf("const SITE_ADAPTERS");
const b0 = t.indexOf("const JV_CODE_PATTERNS");
const b1 = t.indexOf("unsafeWindow.gmHttp = window.gmHttp = new class {");
if (a0 < 0 || a1 <= a0 || b0 < 0 || b1 <= b0) { console.log("  FAIL  抽取区块未找到"); process.exit(1); }
const block = t.slice(a0, a1) + "\n" + t.slice(b0, b1);
const ls = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
let api;
try {
  api = new Function("window", "localStorage", "storageManager", "GM_xmlhttpRequest", "location", "setTimeout",
    block + "\nreturn { jvExtractCarCode, siteExtractCode, jvCarCodeKey };"
  )({}, ls, { getSetting: () => Promise.resolve({}) }, () => {}, { href: "https://sukebei.nyaa.si/" }, setTimeout);
} catch (e) { console.log("  FAIL  EVAL_FAIL " + e.message); process.exit(1); }

const norm = (x) => String(x || "").replace(/-/g, "").toUpperCase();
const DIGIT_PREFIX = [
  ["[HD 720p] 300MIUM-1410 素人妻", "300MIUM-1410"],
  ["[Reducing Mosaic] 300MIUM-1411 x", "300MIUM-1411"],
  ["300MIUM-1439 人妻", "300MIUM-1439"],
  ["[MP4/720p] 116SHN-789 密室", "116SHN-789"],
  ["259LUXU-1841 美少女", "259LUXU-1841"],
  ["229SCUTE-1414 素人", "229SCUTE-1414"],
  ["345SIMM-879 人妻", "345SIMM-879"],
  ["277DCV-197 痴女", "277DCV-197"],
  ["459TEN-034 温泉", "459TEN-034"],
  ["200GANA-1234 ナンパ", "200GANA-1234"],
  ["[H265 1080p] 413INSTV-456 素人", "413INSTV-456"],
  ["91CM-248 タイトル", "91CM-248"],
  ["[MP4/720p] T38-076 今日 (T-38076)", "T38-076"],
];
for (const [s, want] of DIGIT_PREFIX) {
  const a = api.siteExtractCode(s), b = api.jvExtractCarCode(s);
  ok("siteExtractCode 认数字前缀 " + want, norm(a) === norm(want), "got=" + JSON.stringify(a));
  ok("jvExtractCarCode 认数字前缀 " + want, norm(b) === norm(want), "got=" + JSON.stringify(b));
}

const NORMAL = [
  ["[MP4/720p] VENX-387 トラベラーズ・ハイ", "VENX-387"],
  ["[MP4/720p] HAWA-390 素人妻", "HAWA-390"],
  ["[Reducing Mosaic] SW-1076 タイトル", "SW-1076"],
  ["[MP4/720p] MILK-313 タイトル", "MILK-313"],
  ["[MP4/720p] NPJS-299 タイトル", "NPJS-299"],
  ["[4K] ABP-340 タイトル", "ABP-340"],
  ["[MP4/720p] FC2PPV-5008653 嫐", "FC2-PPV-5008653"],
  ["[MP4/720p] FC2-PPV-5008750 タイトル", "FC2-PPV-5008750"],
];
for (const [s, want] of NORMAL) {
  const a = api.siteExtractCode(s), b = api.jvExtractCarCode(s);
  ok("普通番号零回归 site " + want, norm(a) === norm(want), "got=" + JSON.stringify(a));
  ok("普通番号零回归 ext " + want, norm(b) === norm(want), "got=" + JSON.stringify(b));
}

const NOISE = ["2026-11-27 更新", "[1080p] タイトルだけ", "Vol.2 - 3 枚組", "4K-2160", "1280-720", "x265-10bit", "[X265 10bit] タイトルだけ"];
for (const s of NOISE) {
  const a = api.siteExtractCode(s), b = api.jvExtractCarCode(s);
  ok("画质/日期噪声不误判 site :: " + s.slice(0, 24), !a, "got=" + JSON.stringify(a));
  ok("画质/日期噪声不误判 ext :: " + s.slice(0, 24), !b, "got=" + JSON.stringify(b));
}
ok("H265 标签不再被拆成 H-265", !/^H-265$/i.test(api.siteExtractCode("[H265 1080p] 413INSTV-456 素人") || ""));

/* ---------- 归一一致性 ---------- */
console.log("=== 归一：数字前缀与裸形态同 key ===");
const SAME_KEY = [["300MIUM-1410", "MIUM-1410"], ["116SHN-789", "SHN-789"], ["T38-076", "T-38076"], ["FC2PPV-5008653", "FC2-5008653"]];
for (const [x, y] of SAME_KEY) {
  ok("同 key :: " + x + " == " + y, api.jvCarCodeKey(x) === api.jvCarCodeKey(y),
    "k1=" + api.jvCarCodeKey(x) + " k2=" + api.jvCarCodeKey(y));
}

/* ---------- 版本号 ---------- */
console.log("=== 版本号 ===");
const ver = (t.match(/\/\/ @version\s+(\S+)/) || [])[1] || "";
ok("@version 是 x.y.z 或 x.y.z-test.N（只锁形状不锁值）", /^\d+\.\d+\.\d+(-test\.\d+)?$/.test(ver), "ver=" + ver);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
