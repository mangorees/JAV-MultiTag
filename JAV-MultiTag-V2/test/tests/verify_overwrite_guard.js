globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* F-10 专用门：按钮 1 覆盖保护。
   规则来源：062 §4.4.1（用户 m04546 / m04666 定稿）
     覆盖 favorite / waitDown / noRes / 空
     保留 filter / hasWatch
*/
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 静态 ---------- */
ok("保护常量存在", t.indexOf('const JV_OVERWRITE_PROTECTED = Object.freeze(["filter", "hasWatch"]);') >= 0);
ok("保护函数存在", /function jvFilterOverwritable\(codes, carList\)/.test(t));
ok("保护在 jvBuildHasDownRecords 之前", t.indexOf("function jvFilterOverwritable(") < t.indexOf("function jvBuildHasDownRecords("));
ok("markDupHasDown 调用了保护", /const guard = jvFilterOverwritable\(codes, await storageManager\.getCarList\(\)\);/.test(t));
ok("查重改用 queryCodes", t.indexOf("jvMapLimit(queryCodes, limit,") >= 0);
ok("建记录用 queryCodes", t.indexOf("jvBuildHasDownRecords(queryCodes, results,") >= 0);
ok("全受保护时提前返回", /全部处于受保护状态（屏蔽\/看过），未改动任何数据/.test(t));
ok("成功提示带跳过数", /跳过 \$\{skippedCodes\.length\} 个受保护番号/.test(t));
ok("版本号 x.y.z 或更高形状（含 -test.N，只锁形状不锁值）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

/* ---------- 行为：从源码切出真实实现 ---------- */
const STATUS = [
  'const Status_FILTER = "filter";',
  'const Status_FAVORITE = "favorite";',
  'const Status_HAS_DOWN = "hasDown";',
  'const Status_HAS_WATCH = "hasWatch";',
  'const Status_NO_RES = "noRes";',
  'const Status_WAIT_DOWN = "waitDown";'
].join("\n");
const keyStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const keyEnd = t.indexOf("/* 封面换源");
const keyBlock = t.slice(keyStart, keyEnd);
const ovStart = t.indexOf("const JV_OVERWRITE_PROTECTED");
const ovEnd = t.indexOf("function jvBuildHasDownRecords(");
const ovBlock = t.slice(ovStart, ovEnd);

const api = new Function(STATUS + "\n" + keyBlock + "\n" + ovBlock +
  "\nreturn { jvFilterOverwritable, JV_OVERWRITE_PROTECTED, jvCarCodeKey };")();

console.log("=== 保护清单 ===");
eq("受保护只有 filter/hasWatch", api.JV_OVERWRITE_PROTECTED, ["filter", "hasWatch"]);

const lib = [
  { carNum: "HAWA-390", status: "favorite" },
  { carNum: "DLDSS-575", status: "hasDown" },
  { carNum: "VENX-387", status: "filter" },
  { carNum: "MILK-315", status: "hasWatch" },
  { carNum: "SYKH-201", status: "waitDown" },
  { carNum: "T38-076", status: "noRes" },
  { carNum: "300MIUM-1410", status: "" }
];

console.log("=== 分类正确性 ===");
const r1 = api.jvFilterOverwritable(["HAWA-390", "DLDSS-575", "VENX-387", "MILK-315", "SYKH-201", "T38-076", "300MIUM-1410"], lib);
eq("favorite 可覆盖", r1.codes.indexOf("HAWA-390") >= 0, true);
eq("waitDown 可覆盖", r1.codes.indexOf("SYKH-201") >= 0, true);
eq("noRes 可覆盖", r1.codes.indexOf("T38-076") >= 0, true);
eq("空状态可覆盖", r1.codes.indexOf("300MIUM-1410") >= 0, true);
eq("filter 被保留", r1.codes.indexOf("VENX-387") < 0, true);
eq("hasWatch 被保留", r1.codes.indexOf("MILK-315") < 0, true);
eq("skipped 两条", r1.skipped.length, 2);
eq("skipped 含 filter", r1.skipped.filter((x) => x.status === "filter").length, 1);
eq("skipped 含 hasWatch", r1.skipped.filter((x) => x.status === "hasWatch").length, 1);

console.log("=== 归一后匹配（前缀形态不串味） ===");
const r2 = api.jvFilterOverwritable(["300MIUM-1410", "MIUM-1410", "116SHN-789"], [{ carNum: "MIUM-1410", status: "filter" }, { carNum: "SHN-789", status: "hasWatch" }]);
eq("完整前缀命中 filter", r2.codes.indexOf("300MIUM-1410") < 0, true);
eq("裸形态同 key 也命中 filter", r2.codes.indexOf("MIUM-1410") < 0, true);
eq("SHN hasWatch 命中", r2.codes.indexOf("116SHN-789") < 0, true);
/* 300MIUM-1410 与 MIUM-1410 归一后同 key，只算 1 条；116SHN-789 单独 1 条 → 共 2 条。 */
eq("同 key 不同写法只算一条 skipped", r2.skipped.length, 2);

console.log("=== 边界 ===");
eq("库内没有的番号放行", api.jvFilterOverwritable(["NOTINLIB-001"], lib).codes, ["NOTINLIB-001"]);
eq("空入参", api.jvFilterOverwritable([], lib), { codes: [], skipped: [] });
eq("carList 非数组不崩", api.jvFilterOverwritable(["A-1"], null).codes, ["A-1"]);
eq("carList 非数组第二例", api.jvFilterOverwritable(["A-1"], "oops").codes, ["A-1"]);
eq("入参重复去重", api.jvFilterOverwritable(["HAWA-390", "HAWA-390"], lib).codes, ["HAWA-390"]);
eq("空码忽略", api.jvFilterOverwritable(["", null, "  "], lib).codes, []);
eq("同一 key 多条取受保护者", api.jvFilterOverwritable(["MIUM-1410"], [{ carNum: "MIUM-1410", status: "favorite" }, { carNum: "300MIUM-1410", status: "filter" }]).skipped.length, 1);
eq("顺序保持", api.jvFilterOverwritable(["B-2", "A-1", "C-3"], []).codes, ["B-2", "A-1", "C-3"]);

console.log("=== 整份脚本可解析 ===");
let parseOk = true;
try { new Function(t); } catch (e) { parseOk = false; console.log("  parse err " + e.message); }
ok("源码可被 new Function 解析", parseOk);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
