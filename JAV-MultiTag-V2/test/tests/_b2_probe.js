/* 批次 2（G-5 多番号）探针。
   目的：在一个文本节点里出现 2 个以上番号时，确认 jvFindCodeSpans / jvExtractCarCodes
   能全部识别、位置正确、分隔符不被吃掉，且「单番号输入」的行为与改动前完全一致。

   为什么必须单独抽 jvTitleCodeRe：本探针复用的两个源码区块
   （JV_CODE_SEG→SITE_ADAPTERS、JV_CODE_PATTERNS→gmHttp）都不含 jvTitleCodeRe（它在 4781，
   夹在两块之间），而 jvFindCodeSpans 靠它定位每个命中的位置。所以这里额外切一段，
   否则沙箱里 jvTitleCodeRe 恒 undefined，多番号路径根本不会执行 —— 探针会「假绿」。

   用法：node test/tests/_b2_probe.js [src路径] [--quiet] */
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const quiet = args.indexOf("--quiet") >= 0;
const srcPath = args.filter(a => a !== "--quiet")[0] ||
  path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const t = fs.readFileSync(srcPath, "utf8");

function slice(from, to, label) {
  const i = t.indexOf(from), j = t.indexOf(to);
  if (i < 0 || j <= i) { console.log("  FAIL  SLICE_MISSING " + label); process.exit(1); }
  return t.slice(i, j);
}
const blkSeg = slice("const JV_CODE_SEG", "const SITE_ADAPTERS", "seg");
const blkPat = slice("const JV_CODE_PATTERNS", "unsafeWindow.gmHttp = window.gmHttp = new class {", "pat");
const blkTitle = slice("function jvTitleCodeRe(code, sup) {", "/* ===== V2.8.0 层2 2-A", "titleRe");
/* 显示层扩展函数（B 方案）夹在同一区间内，随块一起进沙箱即可。 */

const ls = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
let api;
try {
  api = new Function("window", "localStorage", "storageManager", "GM_xmlhttpRequest", "location", "setTimeout",
    blkSeg + "\n" + blkTitle + "\n" + blkPat +
    "\nreturn { jvExtractCarCode, jvExtractCarCodes, jvFindCodeSpans, jvTitleCodeRe, jvFc2ExpandMatch, jvDigitCodeAccept, jvCarCodeKey };"
  )({}, ls, { getSetting: () => Promise.resolve({}) }, () => {}, { href: "https://sukebei.nyaa.si/" }, setTimeout);
} catch (e) { console.log("  FAIL  EVAL_FAIL " + e.message); process.exit(1); }

let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; if (!quiet) console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}

/* ---------- 1. 多番号：必须全认出 ---------- */
const MULTI = [
  ["ABP-123、ABP-124、ABP-125", ["ABP-123", "ABP-124", "ABP-125"], "中文顿号分隔"],
  ["SSIS-001 SSIS-002", ["SSIS-001", "SSIS-002"], "空格分隔"],
  ["[ABP-123] [ABP-124]", ["ABP-123", "ABP-124"], "方括号各自包裹"],
  ["ABP-123, ABP-124", ["ABP-123", "ABP-124"], "英文逗号"],
  ["ABP-123/ABP-124", ["ABP-123", "ABP-124"], "斜杠"],
  ["ABP-123\nABP-124", ["ABP-123", "ABP-124"], "换行"],
  ["FC2-PPV-5010278 和 FC2-PPV-5009653", ["FC2-PPV-5010278", "FC2-PPV-5009653"], "FC2 多段横杠"],
  ["300MIUM-1410 300MIUM-1411", ["300MIUM-1410", "300MIUM-1411"], "数字前缀"],
  ["ABP-123、SSIS-456、FC2-PPV-5010278", ["ABP-123", "SSIS-456", "FC2-PPV-5010278"], "混合形态三家"]
];
console.log("=== 1. 多番号全识别 ===");
for (const [input, want, why] of MULTI) {
  const got = api.jvExtractCarCodes(input);
  ok(why + " | " + JSON.stringify(input), JSON.stringify(got) === JSON.stringify(want),
    "got=" + JSON.stringify(got) + " want=" + JSON.stringify(want));
}

/* ---------- 2. 位置正确（能切 fragment、不吃分隔符）---------- */
console.log("=== 2. 位置与原文覆盖 ===");
for (const [input, want, why] of MULTI) {
  const spans = api.jvFindCodeSpans(input);
  ok(why + " spans 数与码数一致", spans.length === want.length, "spans=" + spans.length + " want=" + want.length);
  let recon = "", cursor = 0;
  for (const sp of spans) {
    recon += input.slice(cursor, sp.index) + sp.raw;
    cursor = sp.index + sp.raw.length;
  }
  recon += input.slice(cursor);
  ok(why + " 切分后拼回原文逐字相等", recon === input, "recon=" + JSON.stringify(recon));
  const codesMatch = spans.every((sp, i) => sp.code === want[i]);
  ok(why + " 每个 span 的 code 对位", codesMatch, "codes=" + JSON.stringify(spans.map(s => s.code)));
}

/* ---------- 3. 单番号：行为必须与改动前一致 ---------- */
console.log("=== 3. 单番号零回归 ===");
const SINGLE = [
  ["ABP-123 一些标题", ["ABP-123"]],
  ["[FC2-PPV-5010278] 作品詳細", ["FC2-PPV-5010278"]],
  ["PRED-906", ["PRED-906"]],
  ["v008", ["V-008"]],
  ["Tiny_kuzu_1214", []],
  ["Hello world 没有番号", []],
  ["20210710-001", ["20210710-001"]],
  ["1pondo.22.01.01", ["1PONDO.22.01.01"]],
  ["https://javdb.com/v/AbCdE", []]
];
for (const [input, want] of SINGLE) {
  const got = api.jvExtractCarCodes(input);
  ok("单条 " + JSON.stringify(input), JSON.stringify(got) === JSON.stringify(want),
    "got=" + JSON.stringify(got) + " want=" + JSON.stringify(want));
}

/* ---------- 4. 首条语义：单番号必须等价，多番号必须按位置序（而非优先级序） ---------- */
console.log("=== 4. 首条语义等价性 ===");
/* 口径说明：基准不是裸 jvExtractCarCode，而是 jvLinkifyLightRoot 真实用的那条链
   （20210710-001 / 1pondo.22.01.01 这类 1-A 纯数字番号本来就只能由 jvDigitCodeAccept 认，
   拿裸函数当基准会把「既有设计」误判成「多番号引入的回归」）。 */
const chainCode = (s) => {
  let c = null;
  try { c = api.jvExtractCarCode(s) || null; } catch (e) {}
  if (!c) { try { c = api.jvDigitCodeAccept(s) || null; } catch (e2) {} }
  return c;
};
const norm = x => String(x == null ? "" : x).replace(/-/g, "").toUpperCase();
for (const [input] of SINGLE) {
  const first = chainCode(input);
  const list = api.jvExtractCarCodes(input);
  const listFirst = list.length ? list[0] : null;
  ok("单番号首条一致 " + JSON.stringify(input).slice(0, 40), norm(first) === norm(listFirst) || (!first && !listFirst),
    "chain=" + JSON.stringify(first) + " multi[0]=" + JSON.stringify(listFirst));
}
/* 多番号节点上「首条」与 jvExtractCarCode 刻意不同：后者按模式优先级（fc2 排第一）返回，
   前者必须按原文位置返回 —— jvLinkifyLightTextNodeMulti 是靠 index 单调递增来切 fragment 的，
   若把 FC2 那个（index 靠后）排在前头，光标会回退、前面的番号整段被跳过（静默丢链）。
   这里断言「位置单调不减」，即切分器能安全消费。 */
console.log("=== 4b. 多番号位置单调（切分器前提） ===");
for (const [input, want, why] of MULTI) {
  const spans = api.jvFindCodeSpans(input);
  let mono = true;
  for (let i = 1; i < spans.length; i++) if (spans[i].index < spans[i - 1].index) mono = false;
  ok(why + " 位置单调不减", mono, "indices=" + JSON.stringify(spans.map(s => s.index)));
  ok(why + " 首条是原文最左番号", spans.length > 0 && spans[0].index === Math.min(...want.map(w => input.indexOf(w))),
    "firstIndex=" + (spans[0] ? spans[0].index : "-") + " minWantIndex=" + Math.min(...want.map(w => input.indexOf(w))));
}
/* 混合形态：FC2 优先级更高，但位置更靠后 —— 这正是「按位置序」与「按优先级序」的分水岭。 */
{
  const input = "ABP-123、SSIS-456、FC2-PPV-5010278";
  const chain = chainCode(input);
  const list = api.jvExtractCarCodes(input);
  ok("混合形态：优先级函数认 FC2（既有行为不变）", chain === "FC2-PPV-5010278", "chain=" + JSON.stringify(chain));
  ok("混合形态：多番号按位置序（ABP 在前）", list[0] === "ABP-123", "multi[0]=" + JSON.stringify(list[0]));
  ok("混合形态：FC2 仍被包含（不丢链）", list.indexOf("FC2-PPV-5010278") >= 0, "list=" + JSON.stringify(list));
}

/* ---------- 5. 噪声不被多番号路径放大 ---------- */
console.log("=== 5. 噪声不被放大 ===");
const NOISE_MULTI = [
  "USB 3.0 HDMI 2.1 支持 4K-2160 输出",
  "GTX-1080 和 RTX-3080 都支持 PCIE4 接口",
  "B450 主板 + I7-9700 + DDR4-3200 内存",
  "H265 X265 编码，1280X720 分辨率"
];
for (const input of NOISE_MULTI) {
  const got = api.jvExtractCarCodes(input);
  ok("噪声「" + input.slice(0, 30) + "」不出码", got.length === 0, "got=" + JSON.stringify(got));
}

/* ---------- 6. 长文本护栏 ---------- */
console.log("=== 6. 护栏 ===");
ok("超 300 字符节点不进多番号路径", api.jvFindCodeSpans("ABP-123 ".repeat(60)).length === 0);
ok("空串返回空数组", api.jvExtractCarCodes("").length === 0);
ok("null 返回空数组", api.jvExtractCarCodes(null).length === 0);

/* ---------- 7. B 方案：FC2 链接范围必须含前缀 ---------- */
/* 背景：jvTitleCodeRe 的 1-C 尾巴通道给 FC2 系生成「只认裸数字」的正则（fc2db 正文只有数字），
   于是 FC2-PPV-5010278 渲染成 FC2-PPV-<链接>5010278。jvFc2ExpandMatch 在显示层把起点左移，
   让链接包住 FC2-PPV- 前缀；识别口径（code）不变。 */
console.log("=== 7. FC2 前缀并入链接（B 方案） ===");
const expand = (text, code) => {
  const re = api.jvTitleCodeRe(code);
  if (!re) return null;
  const m = re.exec(text);
  if (!m) return null;
  const e = api.jvFc2ExpandMatch(text, m, code);
  return { raw: String(e[0]), index: e.index };
};
/* 7a 三个前缀形态都必须扩到 token 开头 */
const EXPAND = [
  ["FC2-PPV-5010278", "FC2-PPV-5010278", "连写带 PPV"],
  ["[FC2-PPV-5010278] 作品詳細", "FC2-PPV-5010278", "方括号里"],
  ["FC2-PPV-5010278 和 FC2-PPV-5009653", "FC2-PPV-5010278", "多番号首条"],
  ["ABP-123、SSIS-456、FC2-PPV-5010278", "FC2-PPV-5010278", "混合形态第三家"],
  ["FC2PPV5010278", "FC2PPV5010278", "无分隔连写"],
  ["FC2-5010278", "FC2-5010278", "裸 FC2 前缀"],
  ["番号 FC2 PPV 5010278 分隔", "FC2 PPV 5010278", "空格分隔前缀"]
];
for (const [input, want, why] of EXPAND) {
  const r = expand(input, "FC2-PPV-5010278");
  ok(why + " 链接含前缀 " + JSON.stringify(input).slice(0, 42),
    !!r && r.raw === want && r.index === input.indexOf(want),
    "got=" + JSON.stringify(r) + " want=" + JSON.stringify(want));
}
/* 7b 三道保险：该不扩的绝不能扩 */
console.log("=== 7b. 扩展的三道保险 ===");
{
  /* 保险①：非 FC2 番号一个字节不动 */
  const g = expand("ABP-123", "ABP-123");
  ok("非 FC2 不扩", g && g.raw === "ABP-123" && g.index === 0, JSON.stringify(g));
}
{
  /* 保险②：正文里只有裸数字（fc2db 形态）时，没有前缀可扩，raw 仍是数字 */
  const g = expand("5010278", "FC2-PPV-5010278");
  ok("裸数字无前缀可扩 → 仍是数字", g && g.raw === "5010278", JSON.stringify(g));
}
{
  /* 保险③：前缀左边紧贴字母数字 → 不扩（避免把 XXFC2-PPV 截一半） */
  const g = expand("XXFC2-PPV-5010278", "FC2-PPV-5010278");
  ok("前缀左侧粘连字母 → 不扩", g && g.raw === "5010278", JSON.stringify(g));
}
{
  /* 保险②续：数字对不上当前 code 时不得乱扩到别的 FC2 号 */
  const g = expand("FC2-PPV-5010278 与 FC2-PPV-5009653", "FC2-PPV-5009653");
  ok("扩到的是自己那个号", g && g.raw === "FC2-PPV-5009653", JSON.stringify(g));
}
{
  /* 回退安全：拿不到正则 / 空文本时不抛 */
  ok("空文本不抛", api.jvFc2ExpandMatch("", null, "FC2-PPV-5010278") === null);
  ok("无匹配不抛（原样返回 null）", (() => { try { const re = api.jvTitleCodeRe("FC2-PPV-5010278"); return api.jvFc2ExpandMatch("没有番号", re.exec("没有番号"), "FC2-PPV-5010278") === null; } catch (e) { return false; } })());
}

console.log("\n结果：PASS " + pass + " / FAIL " + fail);
process.exit(fail === 0 ? 0 : 1);
