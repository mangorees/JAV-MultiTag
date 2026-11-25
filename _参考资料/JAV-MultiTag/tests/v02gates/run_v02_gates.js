#!/usr/bin/env node
/**
 * run_v02_gates.js —— V0.02 行为门禁总跑器
 *
 * 为什么不复用 `Get-ChildItem tests/verify_*.js | % { node $_ }`：
 *   V0.01 的跑法只看退出码，于是「exit 0 但一条断言都没跑」和「真的全过」
 *   长得一模一样（13 个 .py 脚本就是零断言的典型）。本跑器额外做三件事：
 *     ① 把每门的 PASS/FAIL/SKIP 计数解析出来，FATAL(exit 2) 单独计为「探测器失效」，
 *        绝不与「通过」混同；
 *     ② 汇总「全绿但零断言」的疑似假门（PASS=0 且 FAIL=0）；
 *     ③ 非 0 退出即整体红，并打印定位命令。
 *
 * 用法：
 *   node tests/v02gates/run_v02_gates.js              # 跑本目录全部门 + 旧门（了解现状）
 *   node tests/v02gates/run_v02_gates.js --v02-only   # 只跑 V0.02 行为门
 *   node tests/v02gates/run_v02_gates.js --legacy     # 只跑 V0.01 遗留门（基线对照）
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const HERE = __dirname;
const ROOT = path.resolve(HERE, "..", "..");
const ONLY_V02 = process.argv.indexOf("--v02-only") >= 0;
const ONLY_LEGACY = process.argv.indexOf("--legacy") >= 0;

function listGates() {
    const v02 = fs.readdirSync(HERE)
        .filter(function (f) { return /^verify_.*\.js$/.test(f); })
        .map(function (f) { return { kind: "v02", file: path.join(HERE, f), name: "v02gates/" + f }; });
    const legacyDir = path.join(ROOT, "tests");
    let legacy = [];
    try {
        legacy = fs.readdirSync(legacyDir)
            .filter(function (f) { return /^verify_.*\.js$/.test(f); })
            .map(function (f) { return { kind: "legacy", file: path.join(legacyDir, f), name: "tests/" + f }; });
    } catch (e) { /* 无遗留门 */ }
    let out = [];
    if (!ONLY_LEGACY) out = out.concat(v02);
    if (!ONLY_V02) out = out.concat(legacy);
    return out;
}

/** 从输出里解析 PASS/FAIL/SKIP。兼容本项目出现过的三种格式。 */
function parseCounts(text) {
    const res = { pass: null, fail: null, skip: null };
    const patterns = [
        /PASS\s*[:：]\s*(\d+)[^\n]*?FAIL\s*[:：]\s*(\d+)[^\n]*?(?:SKIP\s*[:：]\s*(\d+))?/,
        /通过\s*(\d+)\s*[/／项][^\n]*?失败\s*(\d+)[^\n]*?(?:跳过\s*(\d+))?/,
        /通过[：:]\s*(\d+)\s*项；失败[：:]\s*(\d+)\s*项/,
    ];
    for (let i = 0; i < patterns.length; i++) {
        const m = patterns[i].exec(text);
        if (m) {
            res.pass = parseInt(m[1], 10);
            res.fail = parseInt(m[2], 10);
            res.skip = m[3] ? parseInt(m[3], 10) : 0;
            return res;
        }
    }
    // 兜底：数 [PASS]/[FAIL]/[SKIP] 行
    const p = (text.match(/^\[PASS\]/gm) || []).length;
    const f = (text.match(/^\[FAIL\]/gm) || []).length;
    const s = (text.match(/^\[SKIP\]/gm) || []).length;
    if (p || f || s) { res.pass = p; res.fail = f; res.skip = s; }
    return res;
}

const gates = listGates();
const rows = [];
let hardFail = 0, detectorFail = 0, suspect = 0;

gates.forEach(function (g) {
    let out = "", code = 0;
    try {
        out = execFileSync(process.execPath, [g.file], { cwd: ROOT, encoding: "utf8", timeout: 180000, stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
        code = e.status == null ? 1 : e.status;
        out = String(e.stdout || "") + String(e.stderr || "");
    }
    const c = parseCounts(out);
    const fatalHit = /\[FATAL\]/.test(out);
    let verdict;
    if (code === 2 || (code !== 0 && fatalHit)) { verdict = "DETECTOR-FAIL"; detectorFail++; }
    else if (code !== 0) { verdict = "FAIL"; hardFail++; }
    else if ((c.pass === 0 || c.pass === null) && (c.fail === 0 || c.fail === null)) { verdict = "EMPTY"; suspect++; }
    else { verdict = "PASS"; }
    rows.push({ name: g.name, kind: g.kind, code: code, verdict: verdict, pass: c.pass, fail: c.fail, skip: c.skip, file: g.file });
});

console.log("");
console.log("=".repeat(96));
console.log("V0.02 门禁总表");
console.log("=".repeat(96));
console.log(
    "状态".padEnd(15) + "退出".padEnd(6) + "PASS".padStart(6) + "FAIL".padStart(6) + "SKIP".padStart(6) + "  门"
);
console.log("-".repeat(96));
rows.forEach(function (r) {
    console.log(
        r.verdict.padEnd(15) + String(r.code).padEnd(6) +
        String(r.pass == null ? "-" : r.pass).padStart(6) +
        String(r.fail == null ? "-" : r.fail).padStart(6) +
        String(r.skip == null ? "-" : r.skip).padStart(6) +
        "  " + r.name
    );
});
console.log("-".repeat(96));

const v02 = rows.filter(function (r) { return r.kind === "v02"; });
const legacy = rows.filter(function (r) { return r.kind === "legacy"; });
function summarize(label, list) {
    const p = list.filter(function (r) { return r.verdict === "PASS"; }).length;
    const f = list.filter(function (r) { return r.verdict === "FAIL"; }).length;
    const d = list.filter(function (r) { return r.verdict === "DETECTOR-FAIL"; }).length;
    const e = list.filter(function (r) { return r.verdict === "EMPTY"; }).length;
    console.log(label + "：共 " + list.length + " 门 ｜ PASS " + p + " ｜ FAIL " + f + " ｜ 探测器失效 " + d + " ｜ 零断言可疑 " + e);
}
if (v02.length) summarize("V0.02 行为门", v02);
if (legacy.length) summarize("V0.01 遗留门", legacy);

console.log("");
console.log("口径提醒：");
console.log("  · EMPTY（零断言）与 DETECTOR-FAIL（探测器失效）**都不等于通过**。");
console.log("  · 遗留门的 exit 0 只说明其形态断言成立，不构成本版可用性证据（见 notes/V0.02/022）。");
console.log("");

const bad = rows.filter(function (r) { return r.verdict === "FAIL" || r.verdict === "DETECTOR-FAIL" || r.verdict === "EMPTY"; });
if (bad.length) {
    console.log("红/可疑门定位命令：");
    bad.forEach(function (r) { console.log("  node \"" + r.file + "\""); });
    console.log("");
    process.exit(1);
}
process.exit(0);
