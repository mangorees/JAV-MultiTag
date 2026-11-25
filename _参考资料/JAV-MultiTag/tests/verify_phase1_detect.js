#!/usr/bin/env node
/**
 * verify_phase1_detect.js —— T24（十一根因修复）门禁断言脚本（t36 备工具）
 *
 * 用途：在 t12 写码前后跑红绿。只读 src/JAV-MultiTag.user.js，vm 沙箱 + 最小 DOM stub，
 *      零第三方依赖、不联网、不写源码、不进浏览器。
 *
 * 断言分组：
 *   J 组（基线，恒跑）：JhsError 定义/引用次数/throw 点/运行时可抛可识别（028 J + 032 §3）。
 *   C3 组（未来契约，gate）：waitAllFinished 在 task 抛错时返回 ok=false + failures + successCount。
 *   K  组（未来契约，gate）：result.ok=false 时 lastCheckTime 不被写入。
 *   E  组（未来契约，gate）：string/空 delta 不得算成 NaN，不得抛裸 TypeError。
 *   HI 组（未来契约，gate）：progressBuffer 结构 + errorRing 5s 窗口去重。
 *
 * gate：C3/K/E/HI 属 T24 新增，Phase0 源码必然未实现。
 *   未设 JAVMT_T24_READY=1 → 整组 SKIP 并打印原因（退出码仍可为 0）。
 *   设 JAVMT_T24_READY=1  → 不满足即 FAIL（t12 完成后应全绿）。
 *   这些组从源码暴露的 `globalThis.__JAVMT_T24__` 合约对象取实现；未暴露→FAIL（gate 开时）。
 *
 * 负对照（自检模式）：JAVMT_SELFTEST=1 node tests/verify_phase1_detect.js
 *   在 %TEMP% 造「源码 + 参考 T24 合约」绿样本，再造 3 个 MUT（删 JhsError 定义 /
 *   waitAllFinished 改回永远 resolve / 去重窗置 0），逐个以子进程实跑并报告失败条数。
 *
 * 运行：node tests/verify_phase1_detect.js
 *   JAV_MULTITAG_SRC=<abs>  指向源码副本（负对照）
 *   JAVMT_T24_READY=1       开启未来契约组
 *   JAVMT_SELFTEST=1        跑内置负对照
 * 退出码：0=无失败（SKIP 不计失败）；1=有失败。逐条打印「期望 X，实际 Y」。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const cp = require("child_process");

const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");
const READY = process.env.JAVMT_T24_READY === "1";

let pass = 0;
const failures = [];
const skips = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return String(v); } }
    return String(v);
}
function section(t) { console.log("\n" + t); }
function check(id, name, cond, detail) {
    if (cond) { pass++; console.log("  [PASS] " + id + " " + name); }
    else { failures.push({ id, name, detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}
function skip(id, name, reason) {
    skips.push({ id, name, reason });
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}
function gateGroup(id, name) {
    if (!READY) { skip(id, name, "未来契约属 T24 新增，未设 JAVMT_T24_READY=1（Phase0 源码尚未实现，设 gate 后判 FAIL）"); return false; }
    return true;
}

// ---- 最小 DOM stub + vm 装配（风格对齐 verify_phase0_timing.js）----
function makeDocument() {
    return { querySelector: () => null, querySelectorAll: () => [] };
}
function loadSource() {
    const win = { location: { href: "https://javdb.com/actors/x", origin: "https://javdb.com" } };
    win.window = win;
    const logs = [];
    const sandbox = {
        window: win, unsafeWindow: win, document: makeDocument(), URL: URL,
        localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
        console: {
            log: function () {}, error: function () { logs.push("[error] " + [].slice.call(arguments).join(" ")); },
            warn: function () {}
        }
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(SRC_TEXT, sandbox, { filename: "JAV-MultiTag.user.js" });
    return { win, sandbox, api: win.JAV_MULTITAG, logs };
}
/** 空卡片：所有 find 均落空 → getBoxCarInfo 的 carNum 为空 → 应抛 JhsError。 */
function emptyBox() {
    const emptyJQ = {
        length: 0,
        attr: () => undefined,
        text: () => "",
        map: () => ({ get: () => [] }),
        find: () => emptyJQ
    };
    return { length: 1, find: () => emptyJQ, get: () => ({ tag: "box" }) };
}

// ==========================================================================
// 组 J —— JhsError 定义/引用/throw/运行时可识别（来源：028 J；032 §3.2/§6）
// ==========================================================================
section("J 组：JhsError 定义与可抛可识别（基线恒跑，028 J / 032 §3）");
(function () {
    const defCount = (SRC_TEXT.match(/\bfunction\s+JhsError\s*\(|\bclass\s+JhsError\b/g) || []).length;
    const refCount = (SRC_TEXT.match(/\bJhsError\b/g) || []).length;
    check("J-1", "源码存在 JhsError 定义（function/class，Z04 区）", defCount >= 1,
        "期望 ≥1 处定义，实际 " + defCount + " 处");
    check("J-2", "JhsError 出现 ≥2 次（定义 + 使用），非「全文仅 1 次未定义引用」", refCount >= 2,
        "期望 ≥2 次出现，实际 " + refCount + " 次");
    check("J-3", "存在 throw new JhsError(...) 抛出点", /\bthrow\s+new\s+JhsError\s*\(/.test(SRC_TEXT),
        "期望存在 throw new JhsError(，实际未命中");

    let err = null, threw = false;
    try { loadSource().api.car.box(emptyBox()); } catch (e) { threw = true; err = e; }
    check("J-4", "空卡片触发 getBoxCarInfo 时确实抛错", threw, "期望抛错，实际未抛");
    // vm 沙箱内创建的 Error 属跨 realm，宿主 `instanceof Error` 为 false；改用 Error-like 形状判定（跨 realm 稳健）。
    const errorLike = !!(threw && err && typeof err.message === "string" && typeof err.stack === "string");
    check("J-5", "抛出对象为 Error-like（有 message/stack，工厂/类两种实现均可）", errorLike,
        "期望 Error-like(message+stack)，实际 " + fmt(threw && { name: err && err.name, message: err && err.message, hasStack: !!(err && err.stack) }));
    eq("J-6", "错误 name = JhsError（可被 instanceof/name 识别捕获）", threw && err && err.name, "JhsError");
    check("J-7", "不是 ReferenceError（基线 J 根因：JhsError 未定义）",
        !(threw && err && err.name === "ReferenceError"),
        "实际 " + fmt(threw && err && err.name) + " → JhsError 仍未被定义");
})();

// ---- 合约对象：源码需暴露 globalThis.__JAVMT_T24__（t12 交付约定，见报告 §1/§6）----
const contract = (function () {
    try { return loadSource().sandbox.__JAVMT_T24__ || null; } catch (e) { return null; }
})();

// ==========================================================================
// 组 C3 —— waitAllFinished 冒泡失败（032 §3.6 / §6 第 1、2 条；gate）
// ==========================================================================
section("C3 组：waitAllFinished 异常冒泡（032 §3.6 / §6#1；gate）");
(async function () {
    if (!gateGroup("C3-0", "三件套冒泡组")) return;
    if (!contract || typeof contract.AsyncQueue !== "function") {
        check("C3-0b", "合约暴露 AsyncQueue", false, "期望源码暴露 __JAVMT_T24__.AsyncQueue，实际未定位");
        return;
    }
    const q = new contract.AsyncQueue();
    q.addTask(function () { throw new Error("boom"); });
    q.addTask(function () { return 1; });
    const r = await q.waitAllFinished();
    eq("C3-1", "有 task 抛错时 ok===false", r && r.ok, false);
    check("C3-2", "failures 含该错误（message 含 boom）",
        !!(r && Array.isArray(r.failures) && r.failures.length === 1 && /boom/.test(r.failures[0].message)),
        "期望 failures=[{message:'…boom…'}]，实际 " + fmt(r && r.failures));
    eq("C3-3", "successCount：抛错后第 2 个成功任务仍执行", r && r.successCount, 1);
    const addSrc = String(contract.AsyncQueue.prototype.addTask);
    check("C3-4", "addTask 内无「只日志吞错」的 .catch 终止尾",
        !/\.catch\s*\(/.test(addSrc), "期望 addTask 源码 0 处 .catch(，实际命中：" + fmt(addSrc.slice(0, 120)));
})().catch(function (e) {
    check("C3-ERR", "C3 组执行不抛异常", false, "抛出 " + fmt(e && e.message));
});

// ==========================================================================
// 组 K —— lastCheckTime 条件写（032 §3.5 / §6#11；gate）
// ==========================================================================
section("K 组：failures>0 时不写 lastCheckTime（032 §3.5 / §6#11；gate）");
(function () {
    if (!gateGroup("K-0", "lastCheckTime 条件写组")) return;
    if (!contract || typeof contract.maybeWriteLastCheckTime !== "function") {
        check("K-0b", "合约暴露 maybeWriteLastCheckTime", false, "期望源码暴露该合约函数，实际未定位");
        return;
    }
    const writes = [];
    const storage = { setItem: function (k, v) { writes.push([k, v]); } };
    contract.maybeWriteLastCheckTime({ ok: false, failures: [{ level: "FATAL" }] }, storage, "lastKey");
    eq("K-1", "result.ok=false 时不写 lastCheckTime（写入次数 0）", writes.length, 0);
    contract.maybeWriteLastCheckTime({ ok: true, failures: [] }, storage, "lastKey");
    eq("K-2", "result.ok=true 时写入 1 次", writes.length, 1);
})();

// ==========================================================================
// 组 E —— NaN / 裸 TypeError（028 E；gate）
// ==========================================================================
section("E 组：string/空 delta 不得算成 NaN 或裸 TypeError（028 E；gate）");
(function () {
    if (!gateGroup("E-0", "E NaN 组")) return;
    if (!contract || typeof contract.isUnnecessaryCheck !== "function") {
        check("E-0b", "合约暴露 isUnnecessaryCheck", false, "期望源码暴露该合约函数，实际未定位");
        return;
    }
    let r1 = "<未执行>", t1 = null;
    try { r1 = contract.isUnnecessaryCheck("2024-01-01T00:00:00Z", "24"); } catch (e) { t1 = e; }
    check("E-1", "string 间隔输入不抛裸 TypeError", !(t1 && t1.name === "TypeError"),
        "期望无 TypeError，实际 " + fmt(t1 && t1.name));
    check("E-2", "string 间隔结果非 NaN（布尔或有限数）", t1 === null && !Number.isNaN(r1) && typeof r1 !== "number" || (typeof r1 === "number" && Number.isFinite(r1)),
        "期望非 NaN，实际 " + fmt(r1));
    let t2 = null;
    try { contract.isUnnecessaryCheck("", ""); } catch (e) { t2 = e; }
    check("E-3", "空值输入抛显式 Error 而非裸 TypeError",
        !!t2 && t2.name === "Error" && /invalid/.test(String(t2.message)),
        "期望显式 Error(invalid…)，实际 " + fmt(t2 && (t2.name + ":" + t2.message)));
    let t3 = null, r3 = "<未执行>";
    try { r3 = contract.getHourDifference(new Date("not-a-date"), new Date()); } catch (e) { t3 = e; }
    check("E-4", "非法日期不返回 NaN（有限数或显式 Error）",
        (t3 && t3.name === "Error") || Number.isFinite(r3),
        "期望显式 Error 或有限数，实际 " + fmt(t3 ? (t3.name + ":" + t3.message) : r3));
})();

// ==========================================================================
// 组 HI —— 进度缓冲 + errorRing 去重（032 §3.3/§3.4 / §6#5,#8,#9；gate）
// ==========================================================================
section("HI 组：progressBuffer 与 5s 去重 errorRing（032 §3.3/§3.4；gate）");
(function () {
    if (!gateGroup("HI-0", "H/I 内存缓冲组")) return;
    if (!contract || !Array.isArray(contract.progressBuffer) || !Array.isArray(contract.errorRing)
        || typeof contract.pushTaskError !== "function") {
        check("HI-0b", "合约暴露 progressBuffer/errorRing/pushTaskError", false, "期望源码暴露缓冲合约，实际未定位");
        return;
    }
    check("HI-1", "存在 progressBuffer 类结构（数组）", true, "");
    const winMs = contract.TOAST_WINDOW_MS;
    eq("HI-2", "去重窗口常量 = 5000ms", winMs, 5000);
    contract.errorRing.length = 0;
    const e = { task: "newVideo", actor: "A", reason: "parse-fail" };
    const a = contract.pushTaskError(e);
    const b = contract.pushTaskError(e);
    eq("HI-3", "5s 窗口内同键首次 deduped=false", a && a.deduped, false);
    eq("HI-4", "5s 窗口内同键第二次 deduped=true", b && b.deduped, true);
    eq("HI-5", "重复错误只记 1 条（errorRing.length=1）", contract.errorRing.length, 1);
    eq("HI-6", "重复条目 count 累加为 2", contract.errorRing[0] && contract.errorRing[0].count, 2);
    if (typeof contract.pushProgress === "function") {
        contract.progressBuffer.length = 0;
        contract.pushProgress({ task: "blacklist", stage: "start" });
        eq("HI-7", "pushProgress 写入内存缓冲（不依赖 DOM）", contract.progressBuffer.length, 1);
    }
})();

// ==========================================================================
// 内置负对照（JAVMT_SELFTEST=1）：在 %TEMP% 造绿样本 + 3 MUT，子进程实跑
// ==========================================================================
const REFERENCE_CONTRACT = [
    "(function(){",
    "  const TOAST_WINDOW_MS = 5000;",
    "  class AsyncQueue {",
    "    constructor(){ this.queue = Promise.resolve(); this.failures = []; this.successCount = 0; }",
    "    addTask(fun){ this.queue = this.queue.then(async () => { try { await fun(); this.successCount++; }",
    "      catch(e){ this.failures.push({ message: String((e&&e.message)||e), level: 'FATAL' }); } }); }",
    "    async waitAllFinished(){ await this.queue; return { ok: !this.failures.some(f=>f.level==='FATAL'), failures: this.failures.slice(), successCount: this.successCount }; }",
    "  }",
    "  function maybeWriteLastCheckTime(result, storage, key){ if (result.ok) { storage.setItem(key,'now'); return true; } return false; }",
    "  function getHourDifference(d1, d2){ const a=d1.getTime(), b=d2.getTime(); if(!Number.isFinite(a)||!Number.isFinite(b)) throw new Error('invalid date'); return Math.floor(Math.abs(b-a)/36e5); }",
    "  function isUnnecessaryCheck(s, iv){ const h=getHourDifference(new Date(s), new Date()); const n=parseInt(iv,10); if(!Number.isFinite(n)) throw new Error('invalid interval'); return h<n; }",
    "  const progressBuffer=[], errorRing=[], dedupMap=new Map();",
    "  function pushTaskError(entry){ const key=entry.task+'|'+entry.actor+'|'+entry.reason; const now=Date.now(); const prev=dedupMap.get(key);",
    "    if(prev && (now-prev)<TOAST_WINDOW_MS){ const hit=errorRing.filter(x=>x.key===key)[0]; if(hit) hit.count++; return {deduped:true}; }",
    "    dedupMap.set(key,now); errorRing.push(Object.assign({key:key,count:1},entry)); if(errorRing.length>100) errorRing.shift(); return {deduped:false}; }",
    "  function pushProgress(e){ progressBuffer.push(e); if(progressBuffer.length>100) progressBuffer.shift(); }",
    "  globalThis.__JAVMT_T24__ = { AsyncQueue, TOAST_WINDOW_MS, maybeWriteLastCheckTime, isUnnecessaryCheck, getHourDifference, progressBuffer, errorRing, pushTaskError, pushProgress };",
    "})();"
].join("\n");

function runSelftest() {
    console.log("\n== JAVMT_SELFTEST：%TEMP% 副本负对照 ==");
    const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "javmt_t24_"));
    const green = SRC_TEXT + "\n" + REFERENCE_CONTRACT + "\n";
    const inject = (label, transform) => {
        const text = transform(green);
        const p = path.join(dir, label + ".js");
        fs.writeFileSync(p, text);
        return p;
    };
    const cases = [
        ["GREEN", (s) => s],
        ["MUT1_删JhsError定义", (s) => s.replace(/\bfunction\s+JhsError\s*\([^)]*\)\s*\{[\s\S]*?\n    \}/, "")],
        ["MUT2_wait永远resolve", (s) => s.replace(/async waitAllFinished\(\)\{[^}]*\}[^}]*\}/, "async waitAllFinished(){ return this.queue; }")],
        ["MUT3_去重窗置0", (s) => s.replace("const TOAST_WINDOW_MS = 5000;", "const TOAST_WINDOW_MS = 0;")]
    ];
    const rows = [];
    cases.forEach(function (c) {
        const p = inject(c[0], c[1]);
        const env = Object.assign({}, process.env, { JAV_MULTITAG_SRC: p, JAVMT_T24_READY: "1" });
        delete env.JAVMT_SELFTEST;
        // spawnSync 不因子进程非零退出而抛异常（MUT 必然红），捕获 stdout 即可。
        const r = cp.spawnSync(process.execPath, [__filename], { env: env, encoding: "utf8" });
        const out = r.stdout || "";
        const m = out.match(/失败：(\d+)\s*项/);
        const failed = m ? Number(m[1]) : -1;
        const failIds = (out.match(/\[FAIL\] (\S+)/g) || []).map(function (x) { return x.replace("[FAIL] ", ""); });
        rows.push({ mut: c[0], failed: failed, ids: failIds });
        console.log("  " + c[0] + " → 失败 " + failed + " 项" + (failIds.length ? " [" + failIds.join(",") + "]" : ""));
    });
    const greenRow = rows[0];
    const mutRows = rows.slice(1);
    const allMutRed = mutRows.every(function (r) { return r.failed > 0; });
    if (greenRow.failed !== 0) console.log("  [WARN] GREEN 样本未全绿（失败 " + greenRow.failed + " 项），自检基线异常");
    console.log("  结论：GREEN 失败 " + greenRow.failed + " 项；3 个 MUT " + (allMutRed ? "全部变红（断言有效）" : "存在未变红（断言失效！）"));
    fs.rmSync(dir, { recursive: true, force: true });
    process.exit(greenRow.failed === 0 && allMutRed ? 0 : 1);
}

// 自检模式：跳过常规汇总（子进程仍需常规汇总，故仅顶层触发）
if (process.env.JAVMT_SELFTEST === "1") {
    // 让事件循环里的 C3 async 组先跑完再自检：用 setTimeout 兜底一轮
    setTimeout(runSelftest, 0);
} else {
    // 注意：C3 为 async，需等其完成后再汇总；用 setTimeout 让微任务队列清空。
    setTimeout(function () {
        console.log("\n== 结果 ==");
        console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skips.length + " 项");
        if (failures.length) {
            console.log("\n失败明细（期望 vs 实际）：");
            failures.forEach(function (f, i) {
                console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : ""));
            });
            process.exit(1);
        }
        if (skips.length) {
            console.log("\n跳过明细（设 JAVMT_T24_READY=1 后开启）：");
            skips.forEach(function (s) { console.log("  [" + s.id + "] " + s.name + " —— " + s.reason); });
        }
        process.exit(0);
    }, 0);
}
