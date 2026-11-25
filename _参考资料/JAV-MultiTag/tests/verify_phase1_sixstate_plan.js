#!/usr/bin/env node
/**
 * verify_phase1_sixstate_plan.js —— T23 六态标注 **计划门**（设计一致性自检，只读，不联网、不改 src/state）
 *
 * 用途：在 t11 还没写码时，先验证「施工顺序表 033」与「设计表 025」以及三处权威口径
 *      （001 方案 §4 L104 / 023 表 L125 / 整体解决方案 L101）**同源、无漂移、无空洞**。
 *      这是**计划门**，不能替代 t11 写码后的实现门（见 033 §10 的 verify_phase1_sixstate_*.js）。
 *
 * 运行：
 *   node tests/verify_phase1_sixstate_plan.js
 * 返回码：0 = 全部断言通过；1 = 有断言失败（逐条列出）。
 *
 * 依赖：仅 node 内置 fs/path（零第三方依赖，可重跑）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const NOTES = path.join(ROOT, "notes", "V0.01");
const F_001 = path.join(NOTES, "001-V0.01版本-实施方-最终方案.md");
const F_023 = path.join(NOTES, "023-V0.01版本-实施方-设计表-T20prep存储层与分片冲突合并.md");
const F_025 = path.join(NOTES, "025-V0.01版本-实施方-设计表-T23prep六态标注与UI信息架构.md");
const F_033 = path.join(NOTES, "033-V0.01版本-实施方-施工顺序表-T23六态标注按Z区分组与批次.md");
const F_SOL = path.join(ROOT, "..", "_参考资料", "JAV-JHS", "notes", "整体解决方案.md");

let pass = 0;
const failures = [];
function check(name, cond, detail) {
    if (cond) {
        pass++;
        console.log("  [PASS] " + name);
    } else {
        failures.push({ name: name, detail: detail });
        console.log("  [FAIL] " + name + (detail ? " -> " + detail : ""));
    }
}

function read(p) {
    if (!fs.existsSync(p)) {
        failures.push({ name: "读取 " + path.basename(p), detail: "文件不存在" });
        console.log("  [FAIL] 读取 " + path.basename(p) + " -> 文件不存在");
        return "";
    }
    return fs.readFileSync(p, "utf8");
}

/** 取 [fromHeading, toHeading) 之间的正文（不含 toHeading）。 */
function section(text, fromHeading, toHeading) {
    const i = text.indexOf(fromHeading);
    if (i < 0) return "";
    const j = toHeading ? text.indexOf(toHeading, i + fromHeading.length) : -1;
    return j < 0 ? text.slice(i) : text.slice(i, j);
}

/** 从一段文本里抽 "#N" 与 "#N–#M" 展开成编号数组（去重、升序）。 */
function extractChangeNumbers(text) {
    const set = new Set();
    const rangeRe = /#(\d+)\s*[–\-—]\s*#?(\d+)/g;
    let m;
    while ((m = rangeRe.exec(text)) !== null) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a <= b) {
            for (let i = a; i <= b; i++) set.add(i);
        }
    }
    const singleRe = /#(\d+)/g;
    while ((m = singleRe.exec(text)) !== null) set.add(Number(m[1]));
    return Array.from(set).sort(function (x, y) { return x - y; });
}

/** 抽表首列 "# | " 形式的编号行（025 §2.2 / 033 §3 的 40 行锚点表）。 */
function extractTableRowNumbers(text) {
    const out = [];
    const re = /^\|\s*(\d+)\s*\|/gm;
    let m;
    while ((m = re.exec(text)) !== null) out.push(Number(m[1]));
    return out;
}

// ---------------------------------------------------------------------------
const t001 = read(F_001);
const t023 = read(F_023);
const t025 = read(F_025);
const t033 = read(F_033);
const tSol = read(F_SOL);

console.log("== T23 六态标注 计划门（033 设计一致性） ==");

// --- A. 025 表② 40 条锚点 -----------------------------------------------
const s025Table2 = section(t025, "### 2.2 清单（40 条）", "### 2.3");
const anchors025 = extractTableRowNumbers(s025Table2);
check("A1 025 表② 有 40 行锚点", anchors025.length === 40, "实得 " + anchors025.length);
check("A2 025 表② 编号连续 1..40", anchors025.join(",") === Array.from({ length: 40 }, function (_, i) { return i + 1; }).join(","), anchors025.join(","));

// --- B. 033 §3 40 处改动 → Z 区映射 --------------------------------------
const s033Map = section(t033, "## 3. 表：40 处改动", "## 4. 批次划分");
const mapRows = extractTableRowNumbers(s033Map);
check("B1 033 §3 有 40 行改动映射", mapRows.length === 40, "实得 " + mapRows.length);
check("B2 033 §3 编号连续 1..40", mapRows.join(",") === Array.from({ length: 40 }, function (_, i) { return i + 1; }).join(","), mapRows.join(","));

// --- C. 批次 B0–B6 覆盖 40 条，无空洞无重复遗漏 --------------------------
const s033Batch = section(t033, "## 4. 批次划分", "## 5. 必须同批提交");
const batchCovered = new Set(extractChangeNumbers(s033Batch));
const missingInBatch = [];
for (let i = 1; i <= 40; i++) if (!batchCovered.has(i)) missingInBatch.push(i);
check("C1 §4 批次表覆盖全部 40 条改动", missingInBatch.length === 0, "未覆盖: " + missingInBatch.join(","));
for (const b of ["B0", "B1", "B2", "B3", "B4", "B5", "B6"]) {
    check("C2 批次表含 " + b, s033Batch.indexOf("**" + b + "**") >= 0);
}
check("C3 硬顺序声明 B0→B1→B2→B3→B4→B5→B6", /B0 → B1 → B2 → B3 → B4 → B5 → B6/.test(s033Batch));
check("C4 声明「批次不是发布单位，B1–B6 同一发布窗口」", /不是发布单位/.test(s033Batch) && /同一轮发布窗口/.test(s033Batch));

// --- D. 同批防线 S1–S9 覆盖 40 条 -----------------------------------------
const s033Same = section(t033, "## 5. 必须同批提交", "## 6. 跨成员依赖");
const sameCovered = new Set(extractChangeNumbers(s033Same));
const missingInSame = [];
for (let i = 1; i <= 40; i++) if (!sameCovered.has(i)) missingInSame.push(i);
check("D1 §5 同批分组覆盖全部 40 条", missingInSame.length === 0, "未覆盖: " + missingInSame.join(","));
for (let s = 1; s <= 9; s++) {
    check("D2 §5 含 S" + s, s033Same.indexOf("**S" + s + "**") >= 0);
}

// --- E. 三处权威口径同序（001 L104 / 023 L125 / 整体解决方案 L101） ---------
function orderFromChain(line) {
    const keys = [];
    const re = /\b(filter|noRes|hasDown|hasWatch|favorite|waitDown)\b/g;
    let m;
    while ((m = re.exec(line)) !== null) {
        if (keys.indexOf(m[1]) < 0) keys.push(m[1]);
    }
    return keys;
}
const line001 = (t001.split(/\r?\n/).find(function (l) { return l.indexOf("状态优先级（冲突合并/角标）") >= 0; }) || "");
const lineSol = (tSol.split(/\r?\n/).find(function (l) { return l.indexOf("状态迁移优先级") >= 0; }) || "");
const line023 = (t023.split(/\r?\n/).find(function (l) { return /RANK\s*=\s*\{/.test(l); }) || "");
const order001 = orderFromChain(line001);
const orderSol = orderFromChain(lineSol);
const order023 = orderFromChain(line023);
const EXPECT = ["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown"];
check("E1 001 §4 抽到状态优先级链", order001.length === 6, order001.join(">"));
check("E2 001 §4 链序 === filter>noRes>hasDown>hasWatch>favorite>waitDown", order001.join(",") === EXPECT.join(","), order001.join(","));
check("E3 整体解决方案 L101 链序同 001", orderSol.join(",") === EXPECT.join(","), orderSol.join(","));
check("E4 023 表 L125 RANK 键序同 001", order023.join(",") === EXPECT.join(","), order023.join(","));
check("E5 023 表 STATUS_RANK 为 1 基（filter:6 … waitDown:1）", /filter:\s*6/.test(line023) && /waitDown:\s*1/.test(line023), line023.trim());
check("E6 整体解决方案为 0 基（filter(5) … waitDown(0)）——锁序不锁基", /filter\(5\)/.test(lineSol) && /waitDown\(0\)/.test(lineSol), lineSol.trim());

// --- F. 025 §1.3.2 判定顺序 11 级，状态链段与 001 同序 ----------------------
const s025Order = section(t025, "#### 1.3.2 判定顺序", "#### 1.3.3");
const chain025 = orderFromChain(s025Order.split(/\r?\n/).filter(function (l) { return /^\|\s*\d+\s*\|/.test(l); }).slice(0, 6).join(" "));
check("F1 025 §1.3.2 前 6 级状态链同 001 序", chain025.join(",") === EXPECT.join(","), chain025.join(","));
check("F2 025 §1.3.2 判定表共 11 级", extractTableRowNumbers(s025Order).length === 11, "实得 " + extractTableRowNumbers(s025Order).length);
check("F3 025 §1.3.2 含规则角标第 7 级 ⛔ 规则屏蔽", /⛔/.test(s025Order) && /规则屏蔽/.test(s025Order));

// --- G. 裁定色值逐字命中（不允许近似） -------------------------------------
check("G1 两新态色 ⏳ #e8ab39 在 025 与 033 均逐字出现",
    /#e8ab39/.test(t025) && /#e8ab39/.test(t033));
check("G2 两新态色 🔎 #7f7f7f 在 025 与 033 均逐字出现",
    /#7f7f7f/.test(t025) && /#7f7f7f/.test(t033));
check("G3 规则角标 ⛔ #8e44ad 在 025 与 033 均逐字出现",
    /#8e44ad/.test(t025) && /#8e44ad/.test(t033));
check("G4 三处仍标「新增，无先例」", /新增，无先例/.test(t025) && /新增，无先例/.test(t033));
check("G5 025 保留 ⏳/🔎 图标", /⏳/.test(t025) && /🔎/.test(t025));

// --- H. 设置中心口径：4 页签 / 149 项（C5/C6 回写后） ----------------------
function countSettingsRows(text) {
    const heads = ["### 4.3", "### 4.4", "### 4.5", "### 4.6"];
    const counts = [];
    for (let i = 0; i < heads.length; i++) {
        const to = i + 1 < heads.length ? heads[i + 1] : "### 4.7";
        counts.push(extractTableRowNumbers(section(text, heads[i], to)).length);
    }
    return counts;
}
const setCounts = countSettingsRows(t025);
check("H1 025 §4.3–§4.6 设置项计数 = 47/59/8/35", setCounts.join("/") === "47/59/8/35", setCounts.join("/"));
const setTotal = setCounts.reduce(function (a, b) { return a + b; }, 0);
check("H2 设置项合计 = 149", setTotal === 149, "实得 " + setTotal);
check("H3 033 写明 149 项口径（与 025 一致）", /149/.test(t033));
check("H4 033 明示 126 为裁定前旧口径", /126/.test(t033));

// --- I. 033 必备结构：裁定 / 门 / 接口约束 / 实机项 ------------------------
const s033C = section(t033, "## 1. captain 裁定固化", "## 2. Z 区全景");
for (let c = 1; c <= 8; c++) {
    check("I1 §1 含裁定 C" + c, s033C.indexOf("| C" + c + " |") >= 0);
}
const s033G = section(t033, "## 7. 验证门清单", "## 8. 未裁定遗留小项");
for (let g = 1; g <= 12; g++) {
    check("I2 §7 含门 G" + g, s033G.indexOf("| G" + g + " |") >= 0);
}
const s033I = section(t033, "## 11. 与其它区的接口约束", "## 12. 未做项与实机项");
for (let i = 1; i <= 10; i++) {
    check("I3 §11 含接口约束 I" + i, s033I.indexOf("| I" + i + " |") >= 0);
}
check("I4 §11 含「Z10 不得写 car_list.status」硬条款", /不得写\s*`?car_list\.status/.test(s033I));
check("I5 §11 含「Z10 不得做隐藏/排序」硬条款", /不得做隐藏\/排序/.test(s033I));
check("I6 §11 引 034 §5.1 六条边界", /034/.test(s033I) && /§5\.1|5\.1/.test(s033I));
const s033R = section(t033, "## 12. 未做项与实机项", "### 12.3");
for (let r = 1; r <= 8; r++) {
    check("I7 §12 含实机项 R" + r, s033R.indexOf("| R" + r + " |") >= 0);
}
check("I8 §12 实机项含 .tool-box 真实节点占用", /tool-box/.test(s033R));
check("I9 §12 实机项含图标字体渲染", /图标/.test(s033R));
check("I10 §12 实机项含 MutationObserver 真实时序", /MutationObserver/.test(s033R));

// --- J. 033 §10 离线验收判据：每条都有命令 + 判定 -------------------------
const s033A = section(t033, "## 10. 每批的可独立验收判据", "## 11. 与其它区的接口约束");
const cmdRows = s033A.split(/\r?\n/).filter(function (l) { return /^\|\s*\*\*B\d/.test(l) || /^\|\s*\|?\s*B\d-\d/.test(l); });
check("J1 §10 验收判据表有 ≥30 行", cmdRows.length >= 30, "实得 " + cmdRows.length);
check("J2 §10 每行都带 node 命令", cmdRows.every(function (l) { return /node\s+tests\//.test(l); }), "有行缺命令");
check("J3 §10 每行都有 exit 0 判定", cmdRows.every(function (l) { return /exit 0/.test(l); }), "有行缺判定");
check("J4 §10 覆盖 B0–B6 七批", ["B0", "B1", "B2", "B3", "B4", "B5", "B6"].every(function (b) {
    return cmdRows.some(function (l) { return l.indexOf("**" + b + "**") >= 0 || l.indexOf("| " + b + "-") >= 0; });
}));
check("J5 §10 明示实机项不入本节", /实机/.test(s033A));

// --- K. 只读纪律：本文不得改 src/state ------------------------------------
check("K1 033 明示未改 src", /`JAV-MultiTag\/src\/JAV-MultiTag\.user\.js`\s*\|\s*\*\*未改\*\*/.test(t033));
check("K2 033 明示未改 state", /`JAV-MultiTag\/state\/`\s*\|\s*\*\*未改\*\*/.test(t033));

// ---------------------------------------------------------------------------
console.log("");
console.log("通过 " + pass + " 项，失败 " + failures.length + " 项。");
if (failures.length) {
    console.log("");
    console.log("失败明细：");
    failures.forEach(function (f) { console.log("  - " + f.name + (f.detail ? " -> " + f.detail : "")); });
    process.exit(1);
}
console.log("计划门全绿（注意：这是设计一致性门，不能替代 t11 的实现门）。");
process.exit(0);
