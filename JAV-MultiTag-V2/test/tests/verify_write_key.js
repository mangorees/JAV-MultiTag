globalThis.jvWarn = globalThis.jvWarn || function(){}; // t1 原件对齐：new Function 切片内 catch 调用 jvWarn，独立求值需空桩
/* F-6 专用门：写库路径按归一 key 命中 + 存量重复合并迁移。
   规则来源：063 §二（用户 m06008「一次性做完」；状态优先级
     filter > hasWatch > hasDown > favorite > waitDown > noRes > 空，
     由 062 §4.4.1 / m04546 / m04666 定稿）。
   背景实测：存量库 43144 条里已有 43 组 / 86 条重复
     （`T38-057` vs `T-38057` 14 组、`021525-001` vs `021525_001` 8 组、
      `FC2-5008370` vs `fc2-ppv-5008370` 约 21 组），
     根因是 `_handleSingleCar` 只做 `String(carNum).toLowerCase()` 字面比较。 */
const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 1. 静态：四个写库入口都改了 ---------- */
console.log("=== 静态接线 ===");
ok("归一 key 索引工具已定义", t.indexOf("const JV_CARLIST_KEY_INDEX =") >= 0);
ok("jvCarListKeyOf 已定义", /function jvCarListKeyOf\(carNum\) \{/.test(t));
ok("jvCarListKeyIndex 已定义", /function jvCarListKeyIndex\(carList\) \{/.test(t));
ok("jvCarListKeyIndexAdd 已定义", /function jvCarListKeyIndexAdd\(carList, key, item\) \{/.test(t));
ok("jvCarListFindByKey 已定义", /function jvCarListFindByKey\(carList, carNum\) \{/.test(t));

ok("_handleSingleCar 用 jvCarListFindByKey 命中", /let carData = jvCarListFindByKey\(carList, carNum2\);/.test(t));
ok("_handleSingleCar 不再用 toLowerCase 字面 find",
  !/carList\.find\(\(item => String\(item\.carNum\)\.toLowerCase\(\) === carNum2\)\)/.test(t));
ok("_handleSingleCar 增量维护索引", /jvCarListKeyIndexAdd\(carList, carKey2, carData\);/.test(t));
ok("_handleSingleCar 先算 carKey2", /const carKey2 = jvCarListKeyOf\(carNum2\);/.test(t));

ok("getCar 走归一 key", /return jvCarListFindByKey\(await this\.getCarList\(\), carNum2\);/.test(t));
// 141 T-3：getCarFast 是 getCar 的唯一替代路径（src:10353 / :12206 两处调用），此前 43 门对它零断言。
ok("getCarFast 快路径存在（getCar 的唯一替代实现）", /async getCarFast\(carNum2\) \{/.test(t) && /storageManager\.getCarFast\(/.test(t), "actual: getCarFast 定义或调用缺失");
ok("updateCarInfo 走归一 key", /let carData = jvCarListFindByKey\(carList, carNum2\);/.test(t));
ok("removeCar 按归一 key 过滤", /const updatedList = carList\.filter\(\(car => jvCarListKeyOf\(car\.carNum\) !== _rmKey\)\);/.test(t));
ok("batchRemoveCars 字面或归一 key 命中都删",
  /!carNumsSet\.has\(car\.carNum\) && !carKeysSet\.has\(jvCarListKeyOf\(car\.carNum\)\)/.test(t));

/* ---------- 2. 静态：迁移 ---------- */
console.log("=== 静态：存量合并迁移 ===");
ok("迁移标记常量存在", t.indexOf('const JV_CAR_KEY_MERGE_FLAG = "jv_car_key_merge_r1";') >= 0);
// V2.9.2 B4 修订（Q-3）：定稿改以同步块 JV_STATUS_RANK 为准 —— filter > noRes > hasDown >
// hasWatch > favorite > waitDown > 空。此处两处断言随之改序：字面量数组必须与 rank 表降序一致。
ok("状态优先级顺序符合定稿（B4：以 JV_STATUS_RANK 为准）",
  t.indexOf('const JV_STATUS_MERGE_ORDER = ["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown", ""];') >= 0);
ok("jvStatusMergeRank 已定义", /function jvStatusMergeRank\(st\) \{/.test(t));
ok("jvMergeDuplicateCarCodes 已定义", /function jvMergeDuplicateCarCodes\(carList\) \{/.test(t));
ok("jvMigrateDuplicateCarCodes 已定义", /async function jvMigrateDuplicateCarCodes\(\) \{/.test(t));
ok("迁移挂到 jvLoadLinkSetting 里", /jvMigrateDuplicateCarCodes\(\);/.test(t));
ok("迁移先于设置读取（marker 前）",
  t.indexOf("await jvMigrateDuplicateCarCodes()") > 0 &&
  t.indexOf("await jvMigrateDuplicateCarCodes()") < t.indexOf("__jvLinkSettingCache = await storageManager.getSetting()"));
ok("迁移幂等（localStorage 标记）", /localStorage\.setItem\(JV_CAR_KEY_MERGE_FLAG, "1"\)/.test(t));
ok("迁移写回后清缓存", /storageManager\.cacheCarList = null;/.test(t));

/* ---------- 3. 行为：切真实实现 ---------- */
const keyStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const keyEnd = t.indexOf("function jvCoverFallbackUrl(");
ok("能切出 key/variants 区块", keyStart >= 0 && keyEnd > keyStart);
const keyBlock = t.slice(keyStart, keyEnd);

const idxStart = t.indexOf("const JV_CARLIST_KEY_INDEX =");
const idxEnd = t.indexOf("let StorageManager = class");
ok("能切出索引工具区块", idxStart >= 0 && idxEnd > idxStart);
const idxBlock = t.slice(idxStart, idxEnd);

const mgStart = t.indexOf("const JV_CAR_KEY_MERGE_FLAG =");
const mgEnd = t.indexOf("async function jvMigrateDuplicateCarCodes()");
ok("能切出合并区块", mgStart >= 0 && mgEnd > mgStart);
const mgBlock = t.slice(mgStart, mgEnd);

// V2.9.2 B4：合并区块里的 jvStatusMergeOrderFromRank() 以同步块 JV_STATUS_RANK 为权威，
// 沙箱里先把源码中的 RANK 表解析出来注入，才能真跑「字面量数组 == RANK 降序」这条对照。
const rankLine = /const JV_STATUS_RANK = Object\.freeze\(\{([^}]*)\}\)/.exec(t);
let rankMap = null;
if (rankLine) {
  rankMap = {};
  rankLine[1].split(",").forEach(function (seg) {
    const m = /^\s*([^:]+?)\s*:\s*(\d+)\s*$/.exec(seg);
    if (m) rankMap[m[1].replace(/^["']|["']$/g, "")] = Number(m[2]);
  });
}
const api = new Function("var JV_STATUS_RANK = " + JSON.stringify(rankMap || {}) + ";\n" +
  keyBlock + "\n" + idxBlock + "\n" + mgBlock +
  "\nreturn { jvCarCodeKey, jvCarListKeyOf, jvCarListFindByKey, jvCarListKeyIndex, jvCarListKeyIndexAdd," +
  " jvMergeDuplicateCarCodes, jvStatusMergeRank, jvStatusMergeOrderFromRank, JV_STATUS_MERGE_ORDER };")();

console.log("=== 行为：同一条片的不同写法必须命中同一条 ===");
function emptyList() { return []; }
function add(list, carNum, status, extra) {
  const rec = Object.assign({ carNum: carNum, status: status, createDate: "2026-01-01 00:00:00", url: "u" }, extra || {});
  list.push(rec);
  return rec;
}
const L1 = emptyList();
add(L1, "mium-1410", "favorite");
eq("裸形态插入后能找到完整形态（前缀）", !!api.jvCarListFindByKey(L1, "300MIUM-1410"), true);
eq("裸形态插入后能找到裸形态", !!api.jvCarListFindByKey(L1, "MIUM-1410"), true);
eq("大小写不敏感", !!api.jvCarListFindByKey(L1, "MIUM-1410".toLowerCase()), true);

const L2 = emptyList();
add(L2, "t38-057", "hasDown");
eq("T-38057 命中 T38-057", !!api.jvCarListFindByKey(L2, "T-38057"), true);

const L3 = emptyList();
add(L3, "fc2-5008370", "favorite");
eq("fc2-ppv-5008370 命中 fc2-5008370", !!api.jvCarListFindByKey(L3, "fc2-ppv-5008370"), true);
eq("FC2PPV-5008370 也命中", !!api.jvCarListFindByKey(L3, "FC2PPV-5008370"), true);

const L4 = emptyList();
add(L4, "021525-001", "hasDown");
eq("下划线变体 021525_001 命中 021525-001", !!api.jvCarListFindByKey(L4, "021525_001"), true);

const L5 = emptyList();
eq("空库查不到", api.jvCarListFindByKey(L5, "VENX-387"), null);
eq("非数组入参不崩", api.jvCarListFindByKey(null, "VENX-387"), null);
eq("空番号不崩", api.jvCarListFindByKey(L5, ""), null);
eq("库里没有就返回 null", api.jvCarListFindByKey(L1, "VENX-999"), null);

console.log("=== 行为：索引增量维护 ===");
const L6 = emptyList();
api.jvCarListKeyIndex(L6);                       // 建索引
const added = add(L6, "venx-387", "filter");
api.jvCarListKeyIndexAdd(L6, api.jvCarListKeyOf("venx-387"), added);
eq("新增记录能被后续查到", api.jvCarListFindByKey(L6, "VENX-387"), added);
eq("索引长度随数组同步", L6.length, 1);

console.log("=== 行为：合并迁移 ===");
const dup = [
  { carNum: "mium-1410", status: "favorite", createDate: "2026-02-01 00:00:00", updateDate: "2026-03-01 00:00:00", url: "u1" },
  { carNum: "300MIUM-1410", status: "filter", createDate: "2026-01-01 00:00:00", updateDate: "2026-02-01 00:00:00", url: "" },
  { carNum: "VENX-387", status: "hasDown", createDate: "2026-01-05 00:00:00", url: "u3" }
];
const mr = api.jvMergeDuplicateCarCodes(dup);
eq("合并组数", mr.mergedGroups, 1);
eq("移除条数", mr.removed, 1);
eq("合并后条数", mr.list.length, 2);
const merged = mr.list.filter((x) => api.jvCarCodeKey(x.carNum) === api.jvCarCodeKey("300MIUM-1410"))[0];
eq("主记录取 createDate 最早（保留 300MIUM-1410 写法）", merged.carNum, "300MIUM-1410");
eq("状态取最高优先级 filter", merged.status, "filter");
eq("url 从被合并记录补入", merged.url, "u1");
eq("updateDate 取最大", merged.updateDate, "2026-03-01 00:00:00");
eq("未重复的记录原样保留", mr.list.filter((x) => x.carNum === "VENX-387").length, 1);

eq("空库合并", api.jvMergeDuplicateCarCodes([]).mergedGroups, 0);
eq("非数组合并不崩", api.jvMergeDuplicateCarCodes(null).mergedGroups, 0);
eq("无重复时一条不少", api.jvMergeDuplicateCarCodes([{ carNum: "A-1" }, { carNum: "B-2" }]).list.length, 2);

/* 状态优先级排序验证 */
console.log("=== 行为：状态优先级 ===");
// V2.9.2 B4 修订（Q-3）：新序 filter > noRes > hasDown > hasWatch > favorite > waitDown > 空。
// 断言从「拿旧序比大小」改成「六态两两冲突按新序判」，并新增「本表与 JV_STATUS_RANK 降序一致」
// 与「各状态两两冲突都有确定结论」两条，防止两边再次各说各话。
const order = ["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown", ""];
ok("filter 优先级最高", api.jvStatusMergeRank("filter") === 0);
ok("noRes 高于 hasDown", api.jvStatusMergeRank("noRes") < api.jvStatusMergeRank("hasDown"));
ok("hasDown 高于 hasWatch", api.jvStatusMergeRank("hasDown") < api.jvStatusMergeRank("hasWatch"));
ok("hasWatch 高于 favorite", api.jvStatusMergeRank("hasWatch") < api.jvStatusMergeRank("favorite"));
ok("favorite 高于 waitDown", api.jvStatusMergeRank("favorite") < api.jvStatusMergeRank("waitDown"));
ok("waitDown 高于空状态", api.jvStatusMergeRank("waitDown") < api.jvStatusMergeRank(""));
ok("未知状态排最后", api.jvStatusMergeRank("weird") >= order.length);
// 六态两两冲突：rank 必须给出唯一严格大小关系（无并列、无环）
const six = ["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown"];
let pairOk = true, pairBad = "";
for (let i = 0; i < six.length; i++) for (let j = i + 1; j < six.length; j++) {
  const a = api.jvStatusMergeRank(six[i]), b = api.jvStatusMergeRank(six[j]);
  if (!(a < b)) { pairOk = false; pairBad = six[i] + "(" + a + ") vs " + six[j] + "(" + b + ")"; }
}
ok("六态两两冲突各有唯一结论（新序严格递减）", pairOk, pairBad);
// 与同步块 JV_STATUS_RANK 降序一致（Q-3「让 JV_STATUS_MERGE_ORDER 由 JV_STATUS_RANK 按降序生成」）
ok("同步块 JV_STATUS_RANK 可解析", !!rankMap && Object.keys(rankMap).length === 7);
if (rankMap) {
  const byRank = Object.keys(rankMap).sort(function (a, b) { return (rankMap[b] || 0) - (rankMap[a] || 0); });
  ok("JV_STATUS_MERGE_ORDER 与 JV_STATUS_RANK 降序逐位一致", JSON.stringify(byRank) === JSON.stringify(order),
    JSON.stringify(byRank));
  ok("生成式对照函数与字面量数组一致",
    typeof api.jvStatusMergeOrderFromRank === "function" &&
    JSON.stringify(api.jvStatusMergeOrderFromRank()) === JSON.stringify(order));
}

console.log("=== 整份脚本可解析 ===");
let parseOk = true;
try { new Function(t); } catch (e) { parseOk = false; console.log("  parse err " + e.message); }
ok("源码可被 new Function 解析", parseOk);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
