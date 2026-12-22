globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* F-8 + F-9 专用门：全库同步 EMBY 入库状态。
   规则来源：063 §三（用户 m04444 拆两个按钮；m04546 / m04666 定稿覆盖规则）。
   实测底数（062 §4.4.4）：EMBY 105248 条 / 可解析番号 43510 / 本地库 43144 条
     / 会改 14262 条（favorite 14260 + waitDown 2）/ 保留 8 条（filter 6 + hasWatch 2）
     / 全库拉取 limit=20000 并发 3 ≈ 6.4 秒（vs 逐条 193.3 分钟）。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 1. 静态接线 ---------- */
console.log("=== 静态接线 ===");
ok("面板按钮存在", t.indexOf('<a id="fullSyncEmbyBtn" class="menu-btn"') >= 0);
ok("按钮文案是「全库同步 EMBY 入库状态」", t.indexOf("<span>全库同步 EMBY 入库状态</span>") >= 0);
ok("按钮只出现一次", (t.match(/id="fullSyncEmbyBtn"/g) || []).length === 1);
ok("按钮紧跟 markDupHasDownBtn（同一组）", (function () {
  const a = t.indexOf('id="markDupHasDownBtn"'), b = t.indexOf('id="fullSyncEmbyBtn"');
  if (a < 0 || b <= a) return false;
  return !/<div class="menu-group"/.test(t.slice(a, b));
})());
ok("按钮已绑定事件", t.indexOf('$("#fullSyncEmbyBtn").on("click", (() => jvFullSyncEmby()));') >= 0);

ok("分页常量 limit=20000", t.indexOf("const JV_FULLSYNC_PAGE_LIMIT = 20000;") >= 0);
ok("并发常量 = 3", t.indexOf("const JV_FULLSYNC_CONCURRENCY = 3;") >= 0);
ok("jvEmbyCountAll 已定义", /async function jvEmbyCountAll\(cfg, headers\) \{/.test(t));
ok("jvEmbyFetchPage 已定义", /async function jvEmbyFetchPage\(cfg, headers, startIndex, limit\) \{/.test(t));
ok("jvEmbyBuildFullIndex 已定义", /async function jvEmbyBuildFullIndex\(cfg, headers, onProgress\) \{/.test(t));
ok("jvBuildFullSyncPlan 已定义", /function jvBuildFullSyncPlan\(carList, embyMap\) \{/.test(t));
ok("jvFullSyncEmby 已定义", /async function jvFullSyncEmby\(\) \{/.test(t));
ok("jvApplyFullSyncPlan 已定义", /async function jvApplyFullSyncPlan\(plan, carList, stats\) \{/.test(t));

ok("全库路径不做逐条 searchTerm（无 jvCheckEmby 调用）", (function () {
  const a = t.indexOf("async function jvFullSyncEmby()");
  const b = t.indexOf("/* R-44");
  const seg = t.slice(a, b > a ? b : a + 12000);
  return seg.indexOf("jvCheckEmby(") < 0 && seg.indexOf("jvCheckEmbyItem(") < 0;
})());
ok("分页并发用 jvMapLimit", /jvMapLimit\(starts, JV_FULLSYNC_CONCURRENCY/.test(t));
ok("索引按 jvCarCodeKey 归一", /const k = String\(jvCarCodeKey\(code\) \|\| ""\)/.test(t) || /jvCarCodeKey\(code\)/.test(t));
ok("解析番号用 jvExtractCarCode", /jvExtractCarCode\(name\)/.test(t));
ok("支持原生 fetch 通道", /if \(jvEmbyFetchUsable\(url\)\) \{/.test(t));
ok("GM 通道兜底", /(?:window\.gmHttp|jvPorts\.gmHttp\(\))\.get\(String\(cfg\.root\)/.test(t));

console.log("=== F-9 覆盖规则接线 ===");
ok("受保护判断用 JV_OVERWRITE_PROTECTED", /JV_OVERWRITE_PROTECTED\.indexOf\(st\) >= 0/.test(t));
ok("已是 hasDown 的跳过", /if \(st === "hasDown"\) \{ stats\.alreadyDown\+\+; continue; \}/.test(t));
ok("预览列出将改条数", /将改为「已下载」：\$\{stats\.willChange\} 条/.test(t));
ok("预览列出受保护保留", /受保护保留：\$\{stats\.protectedSkip\} 条/.test(t));
ok("收藏覆盖有红字警告", /其中 \$\{favCount\} 条是「收藏」，改成已下载后不可自动恢复/.test(t));
ok("确认后才写库（utils.q 包裹）", /utils\.q\(null, msg, async function \(\) \{/.test(t));
ok("写库前存快照", /jv_fullsync_snapshot/.test(t) && /exportDataSafe\(\)/.test(t));
// V2.9.4 返工（审查方阻断3）：全库同步也走统一写口 jvReplaceCarListCore（内部经 jvSetItemCore，
// 带 revision bump / 缓存回填 / 跨 origin 失效），不再裸写 setItem。契约「整批一次写、不逐条 saveCarList」不变。
/* V2.9.5 返修：全库同步改为写「确认那一刻重新取回的现状表」，不再拿确认前的旧快照整表覆盖。
   契约「整批一次写库、不逐条 saveCarList」不变。 */
ok("整批一次写库（不逐条 saveCarList，写的是重新取回的现状表）",
  /await jvReplaceCarListCore\(baseList\);/.test(t) && /const fresh = await storageManager\.getCarList\(\);/.test(t));
ok("写库后清缓存", /storageManager\.cacheCarList = null;/.test(t));
ok("把 status 改成 hasDown", /it\.status = "hasDown";/.test(t));
ok("更新 updateDate", /it\.updateDate = nowStr;/.test(t));
ok("无改动时提前返回不写库", /无需改动（已是已下载/.test(t));
ok("EMBY 未启用时提示", /请先在设置里启用 EMBY 查重并保存/.test(t));
ok("全库拉空时提示且不写库", /EMBY 全库没有解析出任何番号/.test(t));

/* ---------- 2. 行为：计划生成 ---------- */
console.log("=== 行为：计划生成 ===");
const keyStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const keyEnd = t.indexOf("function jvCoverFallbackUrl(");
const keyBlock = t.slice(keyStart, keyEnd);
const ovStart = t.indexOf("const JV_OVERWRITE_PROTECTED");
const ovEnd = t.indexOf("function jvFilterOverwritable(");
const ovConst = t.slice(ovStart, ovEnd);
const planStart = t.indexOf("function jvBuildFullSyncPlan(carList, embyMap) {");
const planEnd = t.indexOf("async function jvFullSyncEmby() {");
ok("能切出计划函数", planStart >= 0 && planEnd > planStart);
const planBlock = t.slice(planStart, planEnd);
const api = new Function(keyBlock + "\n" + ovConst + "\n" + planBlock +
  "\nreturn { jvBuildFullSyncPlan, jvCarCodeKey };")();

const carList = [
  { carNum: "HAWA-390", status: "hasDown" },      // 已下载
  { carNum: "DLDSS-575", status: "favorite" },    // 覆盖
  { carNum: "SYKH-201", status: "waitDown" },     // 覆盖
  { carNum: "T38-076", status: "noRes" },         // 覆盖
  { carNum: "300MIUM-1410", status: "" },         // 覆盖（空）
  { carNum: "VENX-387", status: "filter" },       // 保留
  { carNum: "MILK-315", status: "hasWatch" },     // 保留
  { carNum: "NPJS-299", status: "favorite" }      // EMBY 没有 → 不动
];
const emby = new Map();
["HAWA-390", "DLDSS-575", "SYKH-201", "T38-076", "300MIUM-1410", "VENX-387", "MILK-315"].forEach(function (c) {
  emby.set(api.jvCarCodeKey(c), "id-" + c);
});
const built = api.jvBuildFullSyncPlan(carList, emby);
const plan = built.plan, stats = built.stats;

eq("扫描条数", stats.scanned, 8);
eq("已是已下载", stats.alreadyDown, 1);
eq("将改动 4 条", stats.willChange, 4);
eq("受保护保留 2 条", stats.protectedSkip, 2);
eq("EMBY 没有 1 条", stats.notInEmby, 1);
eq("计划长度", plan.length, 4);
eq("favorite 在计划内", plan.filter(function (p) { return p.item.carNum === "DLDSS-575"; }).length, 1);
eq("waitDown 在计划内", plan.filter(function (p) { return p.item.carNum === "SYKH-201"; }).length, 1);
eq("noRes 在计划内", plan.filter(function (p) { return p.item.carNum === "T38-076"; }).length, 1);
eq("空状态在计划内", plan.filter(function (p) { return p.item.carNum === "300MIUM-1410"; }).length, 1);
eq("filter 不在计划内", plan.filter(function (p) { return p.item.carNum === "VENX-387"; }).length, 0);
eq("hasWatch 不在计划内", plan.filter(function (p) { return p.item.carNum === "MILK-315"; }).length, 0);
eq("EMBY 没有的不在计划内", plan.filter(function (p) { return p.item.carNum === "NPJS-299"; }).length, 0);
eq("目标状态都是 hasDown", plan.every(function (p) { return p.to === "hasDown"; }), true);
eq("按状态统计 favorite=1", stats.byStatus.favorite, 1);
eq("按状态统计 waitDown=1", stats.byStatus.waitDown, 1);
eq("按状态统计 noRes=1", stats.byStatus.noRes, 1);
eq("按状态统计 空=(空)", stats.byStatus["(空)"], 1);

console.log("=== 行为：跨书写形态对账 ===");
const crossLib = [{ carNum: "MIUM-1410", status: "favorite" }];
const crossEmby = new Map([[api.jvCarCodeKey("300MIUM-1410"), "id-x"]]);
const cb = api.jvBuildFullSyncPlan(crossLib, crossEmby);
eq("裸形态对照完整形态 EMBY 能命中", cb.stats.willChange, 1);
eq("计划里保留原 carNum 不动", cb.plan[0].item.carNum, "MIUM-1410");
eq("计划里带 embyId", cb.plan[0].embyId, "id-x");

const crossLib2 = [{ carNum: "FC2-PPV-5008653", status: "favorite" }];
const crossEmby2 = new Map([[api.jvCarCodeKey("fc2-5008653"), "id-fc2"]]);
eq("FC2 三形态对账也能命中", api.jvBuildFullSyncPlan(crossLib2, crossEmby2).stats.willChange, 1);

console.log("=== 行为：边界 ===");
eq("空库", api.jvBuildFullSyncPlan([], emby).stats.willChange, 0);
eq("非数组不崩", api.jvBuildFullSyncPlan(null, emby).stats.willChange, 0);
eq("空 EMBY 索引不改动", api.jvBuildFullSyncPlan(carList, new Map()).stats.willChange, 0);
eq("全受保护时零改动", api.jvBuildFullSyncPlan(
  [{ carNum: "A-1", status: "filter" }, { carNum: "B-2", status: "hasWatch" }],
  new Map([[api.jvCarCodeKey("A-1"), "1"], [api.jvCarCodeKey("B-2"), "2"]])
).stats.willChange, 0);
eq("全已下载时零改动", api.jvBuildFullSyncPlan(
  [{ carNum: "A-1", status: "hasDown" }], new Map([[api.jvCarCodeKey("A-1"), "1"]])
).stats.willChange, 0);

console.log("=== 整份脚本可解析 ===");
let parseOk = true;
try { new Function(t); } catch (e) { parseOk = false; console.log("  parse err " + e.message); }
ok("源码可被 new Function 解析", parseOk);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
