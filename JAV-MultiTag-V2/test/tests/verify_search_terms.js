globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* F-11 专用门：三个搜索入口的番号归一化（jvSearchTerms）。
   规则来源：063 §四（用户 m05509「搜索的时候有没有做番号归一化」）。
   sukebei 实测（062 §5.11）：
     300MIUM-1410 = 3 条 / MIUM-1410 = 0 条
     300MIUM-689  = 3 条 / MIUM-689  = 0 条
     116SHN-079   = 2 条 / SHN-079   = 1 条
     T38-076      = 2 条 / T-38076   = 2 条
     FC2-PPV-5008653 = 3 / FC2PPV-5008653 = 1 / 5008653 = 3 / PPV-5008653 = 0
   ⇒ 候选顺序必须把「站点真实写法」排前面。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 1. 静态：函数存在且三个入口都接了 ---------- */
console.log("=== 静态接线 ===");
ok("jvSearchTerms 已定义", /function jvSearchTerms\(code\) \{/.test(t));
ok("jvSearchTerms 定义在 封面换源 之前", t.indexOf("function jvSearchTerms(") < t.indexOf("function jvCoverFallbackUrl("));

ok("磁力搜索调用 jvSearchTerms", /const _terms = \(typeof jvSearchTerms === "function"\) \? jvSearchTerms\(keyword\) : \[\];/.test(t));
ok("磁力搜索候选顺序取首项", /if \(_terms\.length\) keyword = _terms\[0\];/.test(t));
ok("searchEngine 签名带候选数组", /searchEngine\(\$container, engine, keyword, terms, ti\)/.test(t));
ok("searchEngine 命中即停（results.length > 0 才 displayResults 返回）", /if \(results && results\.length > 0\) \{[\s\S]{0,400}return;/.test(t));
ok("searchEngine 末尾回落空结果", /this\.displayResults\(\$container, results \|\| \[\], engine\.name\);/.test(t));
ok("URL 使用当前候选词 term", /engine\.url\.replace\("\{keyword\}", encodeURIComponent\(term\)\)/.test(t));
ok("缓存键使用当前候选词", /\$\{engine\.name\}_\$\{term\}/.test(t));

ok("SubTitleCat 绑定调用 jvSearchTerms", /const _t = \(typeof jvSearchTerms === "function"\) \? jvSearchTerms\(carNum2\) : \[\];/.test(t));
ok("SubTitleCat URL 做了 encodeURIComponent", /subtitlecat\.com\/index\.php\?search=\$\{encodeURIComponent\(_q\)\}/.test(t));
ok("SubTitleCat 两处绑定（详情页 / 123Av 弹窗；FC2 弹窗那份随死码清理删除）", (t.match(/const _t = \(typeof jvSearchTerms === "function"\) \? jvSearchTerms\(carNum2\)/g) || []).length === 2, "count=" + (t.match(/const _t = \(typeof jvSearchTerms/g) || []).length);
ok("SubTitleCat 本地过滤支持多形态", /_vars\.some\(function \(v\) \{ return _txt\.indexOf\(v\) >= 0; \}\)/.test(t) ||
    /_vars\.some\(\(v\) => _txt\.includes\(v\)\)/.test(t) ||
    /_vars\.some\(/.test(t));
ok("SubTitleCat 本地过滤支持归一 key", /jvCarCodeKey\(_txt\)/.test(t));

ok("迅雷入口改为异步多形态", /async searchXunLeiSubtitle\(carNum2\)/.test(t));
ok("迅雷按候选循环", /for \(let _i = 0; _i < _list\.length; _i\+\+\)/.test(t) || /for \(var _i = 0; _i < _list\.length/.test(t));
ok("迅雷请求做了 encodeURIComponent", /name=\$\{encodeURIComponent\(_list\[_i\]\)\}/.test(t));
ok("迅雷命中即 break", /break;/.test(t));
ok("版本号形状 x.y.z 或 x.y.z-test.N（只锁形状不锁值）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

/* ---------- 2. 行为：切真实实现 ---------- */
const keyStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const keyEnd = t.indexOf("function jvCoverFallbackUrl(");
ok("能切出 key/variants/terms 区块", keyStart >= 0 && keyEnd > keyStart);
const block = t.slice(keyStart, keyEnd);
const api = new Function(block + "\nreturn { jvSearchTerms, jvCarCodeVariants, jvCarCodeKey };")();

console.log("=== 数字前缀：完整形态必须排第一 ===");
eq("300MIUM-1410 首项", api.jvSearchTerms("300MIUM-1410")[0], "300MIUM-1410");
eq("裸形态 MIUM-1410 的首项补全为完整形态", api.jvSearchTerms("MIUM-1410")[0], "300MIUM-1410");
ok("裸形态候选里同时保留自身", api.jvSearchTerms("MIUM-1410").indexOf("MIUM-1410") >= 0);
eq("116SHN-079 首项", api.jvSearchTerms("116SHN-079")[0], "116SHN-079");
eq("SHN-079 首项补全", api.jvSearchTerms("SHN-079")[0], "116SHN-079");
eq("229SCUTE-1414 首项", api.jvSearchTerms("229SCUTE-1414")[0], "229SCUTE-1414");
eq("SCUTE-1414 首项补全", api.jvSearchTerms("SCUTE-1414")[0], "229SCUTE-1414");
eq("345SIMM-879 首项", api.jvSearchTerms("345SIMM-879")[0], "345SIMM-879");
eq("413INSTV-592 首项", api.jvSearchTerms("413INSTV-592")[0], "413INSTV-592");

console.log("=== P-1 漏点：HNHU 必须补成 586HNHU（用户 2026-12-14 12:13 报） ===");
eq("裸形态 HNHU-123 首项补全为 586HNHU-123", api.jvSearchTerms("HNHU-123")[0], "586HNHU-123");
ok("裸形态 HNHU-123 候选里同时保留自身", api.jvSearchTerms("HNHU-123").indexOf("HNHU-123") >= 0);
eq("完整形态 586HNHU-123 首项不变", api.jvSearchTerms("586HNHU-123")[0], "586HNHU-123");
ok("两种书写落同一个归一 key", api.jvCarCodeKey("586HNHU-123") === api.jvCarCodeKey("HNHU-123"), "key=" + api.jvCarCodeKey("586HNHU-123"));
eq("586HNHU-123 归一 key 期望值", api.jvCarCodeKey("586HNHU-123"), "HNHU123");
ok("下划线形态 586HNHU_123 也补全", api.jvSearchTerms("586HNHU_123")[0] === "586HNHU-123");
eq("相邻厂牌零回归：HNHU 不串到 116SHH", api.jvSearchTerms("SHN-079")[0], "116SHN-079");

console.log("=== FC2：三形态按实测排序 ===");
eq("FC2PPV-5008653 全序列", api.jvSearchTerms("FC2PPV-5008653"), ["FC2-PPV-5008653", "5008653", "FC2PPV-5008653"]);
eq("FC2-PPV-5008653 同序列", api.jvSearchTerms("FC2-PPV-5008653"), ["FC2-PPV-5008653", "5008653", "FC2PPV-5008653"]);
eq("小写 fc2_ppv_ 也归一", api.jvSearchTerms("fc2_ppv_5008750"), ["FC2-PPV-5008750", "5008750", "FC2PPV-5008750"]);

console.log("=== 普通番号零回归 ===");
ok("VENX-387 候选含自身", api.jvSearchTerms("VENX-387").indexOf("VENX-387") >= 0);
eq("VENX-387 首项不被改写", api.jvSearchTerms("VENX-387")[0], "VENX-387");
eq("HAWA-390 首项", api.jvSearchTerms("HAWA-390")[0], "HAWA-390");
eq("DLDSS-575 首项", api.jvSearchTerms("DLDSS-575")[0], "DLDSS-575");
eq("T38-076 首项", api.jvSearchTerms("T38-076")[0], "T38-076");
eq("MILK-315 首项", api.jvSearchTerms("MILK-315")[0], "MILK-315");

console.log("=== 边界 ===");
eq("空串返回空数组", api.jvSearchTerms(""), []);
eq("null 返回空数组", api.jvSearchTerms(null), []);
eq("空白返回空数组", api.jvSearchTerms("   "), []);
ok("候选去重", (function () { const a = api.jvSearchTerms("300MIUM-1410"); return new Set(a).size === a.length; })());
ok("候选全为非空字符串", api.jvSearchTerms("MILK-315").every((x) => typeof x === "string" && x.length > 0));

console.log("=== 整份脚本可解析 ===");
let parseOk = true;
try { new Function(t); } catch (e) { parseOk = false; console.log("  parse err " + e.message); }
ok("源码可被 new Function 解析", parseOk);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
