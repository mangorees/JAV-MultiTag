#!/usr/bin/env node
/**
 * verify_z15_insertion.js —— Z15「落地预演台」：把 050 的查重代码块真正插进一份
 * src **副本**，证明 Phase1 查重门 / 屏蔽边界门由红转绿、其余门零回归，并把
 * api_surface 的预期红定位成「reviewer2 需提升声明」而不是本块缺陷。
 *
 * 为什么要有这个脚本（而不是继续用 050 §2 的 `new Function` stub harness）：
 *   050 §2 证明的是「函数声明能跑通」；没有证明「它能嵌进当前这份 src」——
 *   [Z13] 前插入锚点、api 字面量装配点、门禁区段扫描以及 api 出口清单的
 *   planned 状态，只有真的插一次才会暴露。本脚本替 t13 先摔一遍。
 *
 * 红线（本脚本绝不越过）：
 *   真实 `src/JAV-MultiTag.user.js` **一个字节都不写**。所有改动都在
 *   `os.tmpdir()` 的副本里；脚本结束删除临时目录（--keep 保留）。
 *
 * 零第三方依赖：只用 node 内置 fs / os / path / child_process.spawnSync。
 *
 * 用法：
 *   node tests/verify_z15_insertion.js             # 全量
 *   node tests/verify_z15_insertion.js --keep      # 保留临时目录
 *   node tests/verify_z15_insertion.js --quiet     # 只打印汇总与失败
 *   env:
 *     JAVMT_050=<abs>      050 文档（默认 notes/V0.01/050-…）
 *     JAVMT_SRC_SRC=<abs>  真实 src（默认 src/JAV-MultiTag.user.js）
 *     JAVMT_DUP_GATE=<abs> 负对照专用：替换查重门脚本路径（默认 tests/verify_phase1_duplicate.js）
 *     JAVMT_API_GATE=<abs> 负对照专用：替换出口门脚本路径（默认 tests/verify_api_surface.js）
 *   （后两个仅用于 079 变异体验证「断言不是摆设」，正常全量跑不设。）
 *
 * 返回码：0 = 全部断言通过；1 = 有 FAIL；2 = 前置失败（锚点失效 / 副本语法不过）
 *
 * 断言分组（编号与 071 报告 §3 表一一对应）：
 *   X1  050 块现抽：两个 ```js 围栏、主体块含 [Z15]、装配块含 api.duplicate
 *   X2  插入几何：Z15 在 Z13 之前、Z13 恒末位、无双分隔线、装配插 migration/selfCheck 间
 *   X3  语法：副本 node --check（不过则后续全是假证据 → exit 2）
 *   X4  查重门转绿：T25 gate 下 050 相关断言全绿；残留 FAIL 只允许 071 §8 记录过的
 *       已知项（t58 已全修，当前应为 []）——判据是「无未知新红」，不钉具体条数（079）
 *   X5  屏蔽边界门转绿：T22 gate 下 0 FAIL / 0 SKIP（B4-3 被 B4-1 取代，见报告 §6）
 *   X6  零回归：framework / timing / plugin_gates / storage / sixstate×2 与基线等价
 *   X7  api_surface 预期红：红项 ⊆ 基线红 ∪ duplicate 相关红（无无关新红），
 *       duplicate 红文案语义须为「仍未兑现」，并给出精确子键清单（079）
 *   X8  红线复核与清理：真实 src 未变、临时目录已删
 */

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

// ==========================================================================
// 0. 路径、环境、累加器
// ==========================================================================

const ROOT = path.join(__dirname, "..");
const REPO = path.join(ROOT, "..");

const SRC_REAL = process.env.JAVMT_SRC_SRC
    ? path.resolve(process.env.JAVMT_SRC_SRC)
    : path.join(ROOT, "src", "JAV-MultiTag.user.js");

const DOC_050 = process.env.JAVMT_050
    ? path.resolve(process.env.JAVMT_050)
    : path.join(ROOT, "notes", "V0.01", "050-V0.01版本-实施方-T25prep4查重Z15可粘贴代码块.md");

// 079 负对照专用：允许外部把「门脚本路径」指向 %TEMP% 里的变异副本，用来证明
// X4/X7 的判据不是摆设。正常全量跑两个 env 都不设 → 走 tests/ 下的真门。
const DUP_GATE = process.env.JAVMT_DUP_GATE
    ? path.resolve(process.env.JAVMT_DUP_GATE)
    : path.join(__dirname, "verify_phase1_duplicate.js");
const API_GATE = process.env.JAVMT_API_GATE
    ? path.resolve(process.env.JAVMT_API_GATE)
    : path.join(__dirname, "verify_api_surface.js");

const ARGV = process.argv.slice(2);
const KEEP = ARGV.indexOf("--keep") !== -1;
const QUIET = ARGV.indexOf("--quiet") !== -1;

// api 字面量装配锚点（050 §3）：migration 之后、selfCheck 之前。
const API_ANCHOR = "            selfCheck: selfCheck,";

const EXPECT_TOP_KEYS = ["checkDuplicate", "reduceStatus", "getDuplicateStatus",
    "applyDuplicateCheck", "onDuplicateResult", "constants"];
const EXPECT_CONST_KEYS = ["status", "maxConcurrency", "timeoutMs", "totalBudgetMs", "ttlMs"];

let pass = 0;
let skipCount = 0;
const failures = [];
const skips = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (Array.isArray(v)) return JSON.stringify(v);
    if (typeof v === "object") { try { return JSON.stringify(v); } catch (e) { return String(v); } }
    return String(v);
}
function section(t) { if (!QUIET) console.log("\n" + t); }
function say(l) { if (!QUIET) console.log(l); }
function check(id, name, cond, detail) {
    if (cond) { pass++; say("  [PASS] " + id + " " + name); }
    else { failures.push({ id: id, name: name, detail: detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
    return !!cond;
}
function eq(id, name, actual, expected) {
    return check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}
function skip(id, name, reason) { skipCount++; skips.push({ id: id, name: name, reason: reason }); say("  [SKIP] " + id + " " + name + "  -> " + reason); }
function fatal(title, detail) {
    console.log("\n[FATAL] " + title);
    if (detail) console.log("        " + detail);
    console.log("\n返回码 2：前置失败，后续断言不执行（不做「用坏样本证明门绿」的事）。");
    process.exit(2);
}

// ==========================================================================
// 1. 从 050 现抽 ```js 围栏（禁硬编码复制）
// ==========================================================================

function extractFencedJsBlocks(text) {
    const lines = text.split(/\r?\n/);
    const blocks = [];
    let open = -1, buf = null;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (open < 0) {
            if (/^```js\s*$/.test(line)) { open = i; buf = []; }
            continue;
        }
        if (/^```\s*$/.test(line)) {
            blocks.push({ openLine: open + 1, closeLine: i + 1, lines: buf.slice(), text: buf.join("\n") });
            open = -1; buf = null; continue;
        }
        buf.push(line);
    }
    if (open >= 0) fatal("050 块抽取锚点失效：存在未闭合的 ```js 围栏", "开栏行 " + (open + 1) + " 之后找不到行首 ``` 闭栏。请检查 050 是否被改动。");
    return blocks;
}

function parseAssemblyKeys(text) {
    const top = [], cons = [];
    text.split(/\r?\n/).forEach(function (line) {
        let m = line.match(/^\s{16}([A-Za-z]\w*)\s*:/);
        if (m) { top.push(m[1]); return; }
        m = line.match(/^\s{20}([A-Za-z]\w*)\s*:/);
        if (m) cons.push(m[1]);
    });
    return { top: top, cons: cons };
}

// ==========================================================================
// 2. src 区标记与插入位置（唯一锚点 = 字面 [Z13]，禁行号硬定位）
// ==========================================================================

const ZONE_RE = /^[ \t]*\/\/ ==== \[(Z\d+)\]/;
const SEP_RE = /^[ \t]*\/\/ =+\s*$/;

function scanZones(text) {
    const lines = text.split(/\r?\n/);
    const zones = [];
    lines.forEach(function (line, idx) {
        const m = line.match(ZONE_RE);
        if (m) zones.push({ id: m[1], index: idx, lineNo: idx + 1 });
    });
    return zones;
}

function computeInsertIndex(lines, zones) {
    const z13 = zones.filter(function (z) { return z.id === "Z13"; })[0];
    if (!z13) fatal("真实 src 里找不到 [Z13] 区标记", "已扫到区：" + fmt(zones.map(function (z) { return z.id; })));
    // 回退跨过 [Z13] 上方的分隔线，避免造出「双分隔线」。
    let ins = z13.index;
    while (ins > 0 && SEP_RE.test(lines[ins - 1])) ins--;
    return { index: ins, z13: z13 };
}

function separatorsBefore(lines, zoneIndex) {
    let n = 0, i = zoneIndex - 1;
    while (i >= 0 && SEP_RE.test(lines[i])) { n++; i--; }
    return n;
}

// ==========================================================================
// 3. 造副本、镜像沙箱、跑门、解析门输出
// ==========================================================================

function writeVariant(dir, text) {
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    const file = path.join(dir, "src", "JAV-MultiTag.user.js");
    fs.writeFileSync(file, text, "utf8");
    return file;
}

function mirrorSandbox(dir, srcFile, gateScripts) {
    const sb = path.join(dir, "sandbox");
    fs.mkdirSync(path.join(sb, "JAV-MultiTag", "src"), { recursive: true });
    fs.mkdirSync(path.join(sb, "JAV-MultiTag", "tests"), { recursive: true });
    fs.copyFileSync(srcFile, path.join(sb, "JAV-MultiTag", "src", "JAV-MultiTag.user.js"));
    gateScripts.forEach(function (name) {
        fs.copyFileSync(path.join(__dirname, name), path.join(sb, "JAV-MultiTag", "tests", name));
    });
    return sb;
}

const CLEAR_ENV = ["JAV_MULTITAG_SRC", "JAVMT_SRC", "JAVMT_050", "JAVMT_SRC_SRC",
    "JAVMT_T20_READY", "JAVMT_T22_READY", "JAVMT_T23_READY", "JAVMT_T24_READY",
    "JAVMT_T25_READY", "JAVMT_T30_READY", "JAVMT_T32_READY", "JAVMT_SELFTEST",
    "JAVMT_API_SURFACE_STRICT", "JAVMT_API_ALLOW_EXTRA"];

function runNode(script, env, cwd) {
    const e = Object.assign({}, process.env);
    CLEAR_ENV.forEach(function (k) { delete e[k]; });
    Object.assign(e, env || {});
    const r = spawnSync(process.execPath, [script], {
        cwd: cwd || REPO, env: e, encoding: "utf8", maxBuffer: 32 * 1024 * 1024
    });
    const out = String(r.stdout || "") + String(r.stderr || "");
    return { code: r.status === null ? 124 : r.status, out: out };
}

/** 只从「失败清单/失败明细」段抓取失败 id，绝不把「跳过明细」算进来。 */
function parseFailIds(out) {
    const ids = [];
    const lines = out.split(/\r?\n/);
    let inFail = false;
    lines.forEach(function (line) {
        if (/失败清单|失败明细/.test(line)) { inFail = true; return; }
        if (/跳过明细|跳过清单|汇总|==\s*结果/.test(line)) { inFail = false; return; }
        if (!inFail) return;
        let m = line.match(/^\s*[-*]\s*\[([^\]]+)\]/);       // "  - [B1-MISS] …"
        if (m) { ids.push(m[1].trim()); return; }
        m = line.match(/^\s*\d+\.\s*\[([^\]]+)\]/);          // "1. [GATE-0] …"
        if (m) ids.push(m[1].trim());
    });
    return ids;
}

/** 兼容各门三种汇总格式：PASS：N / 通过：N 项 / 无汇总行（storage）。 */
function counts(out) {
    const num = function (label) {
        const patterns = [
            new RegExp(label + "\\s*[：:]\\s*(\\d+)", "g"),
            new RegExp(label + "\\s*(\\d+)\\s*项", "g")
        ];
        for (let i = 0; i < patterns.length; i++) {
            const all = out.match(patterns[i]) || [];
            if (all.length) {
                const m = all[all.length - 1].match(/(\d+)/);
                return m ? parseInt(m[1], 10) : null;
            }
        }
        return null;
    };
    return {
        pass: num("PASS") !== null ? num("PASS") : num("通过"),
        fail: num("FAIL") !== null ? num("FAIL") : num("失败"),
        skip: num("SKIP") !== null ? num("SKIP") : num("跳过")
    };
}

/** 统计正则命中次数（全局、非破坏），用于「锚点唯一」类断言。 */
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m;
    while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}

function lastSummary(out) {
    const lines = out.split(/\r?\n/).filter(function (l) {
        if (!/通过：|PASS[：:]|结果：/.test(l)) return false;
        return /\d/.test(l);
    });
    return lines.length ? lines[lines.length - 1].trim() : "<无汇总行>";
}

// ==========================================================================
// 3.5 t90 幂等化：落地判定 + 已落地复核分支
// ==========================================================================

/**
 * t90 幂等化：判「真实 src 是否已落地 Z15」。
 * 判据钉在【不变式 = Z15 的三个 defining 符号同时存在】上：
 *   - const DUP_STATUS = ...      四态常量（Z15 招牌）
 *   - function checkDuplicate(   编排入口函数
 *   - const DUP_API = ...        对外导出常量（050 §3 / t13 装配）
 * 三者同在 === Z15 代码本体已在；任一缺失 === 未落地，走原插入预演。
 *
 * 为什么这个判据不随无关改动失效（也不可被回归「骗」到插入模式）：
 *   1. 不钉行号：区前插入/删除别的代码会漂移行号，符号存在与否不变。
 *   2. 不钉区号数量 / 断言条数：别的成员加 Z20/Z21/Z22 或加断言都不影响这三符号。
 *   3. 故意【不】把 [Z15] 区标记注释放进判据：删/复制该标记正是本门要抓的回归；
 *      若放进判据，删了标记就会被判成「未落地」→ 走插入路径重新补一份 → 回归被掩盖。
 *   4. 故意【不】把 api.duplicate 挂载放进判据：漏挂正是本门要抓的回归；若放进判据，
 *      漏挂同样翻到插入路径被重新补上。判据只认「代码本体在不在」，集成点的正确性
 *      交给 X2/X4/X7 断言去抓 —— 这样回归一定表现为红，而不是被模式切换悄悄修好。
 */
function isZ15Landed(srcText) {
    return /\bconst\s+DUP_STATUS\s*=/.test(srcText) &&
        /function\s+checkDuplicate\s*\(/.test(srcText) &&
        /\bconst\s+DUP_API\s*=/.test(srcText);
}

/** 已落地模式：不插副本，直接对真实 src 跑本门全部断言（X1–X8 语义平移，不减项）。 */
function runLandedMode(srcText, srcStat) {
    section("t90 已落地模式：Z15 已在真实 src，直接对真实 src 跑全部断言（不插副本）");
    say("  判据：const DUP_STATUS + function checkDuplicate + const DUP_API 同时在真实 src 命中");
    const landedTmp = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z15landed_"));

    // X1 —— 050 现抽（文档未变，与插入模式同 7 条）
    section("X1 050 块现抽（已落地模式仍核对 050 锚点未漂）");
    const blocks = extractFencedJsBlocks(docTextGlobal());
    check("X1-1", "050 内可抽取的 ```js 围栏块数 >= 2", blocks.length >= 2, "实际 " + blocks.length + " 个");
    if (blocks.length < 2) fatal("050 围栏块不足 2 个", "实际 " + blocks.length + " 个");
    const z15Block = blocks[0], apiBlock = blocks[1];
    check("X1-2", "首个围栏含 [Z15] 区标记与 DUP_STATUS 定义",
        /====\s*\[Z15\]/.test(z15Block.text) && /\bDUP_STATUS\s*=/.test(z15Block.text), "L" + z15Block.openLine);
    check("X1-3", "主体块行数 > 180", z15Block.lines.length > 180, "实际 " + z15Block.lines.length);
    check("X1-4", "次围栏含 api.duplicate 装配",
        /^\s{12}duplicate\s*:/m.test(apiBlock.text) && /checkDuplicate\s*:/.test(apiBlock.text), "L" + apiBlock.openLine);
    const keys = parseAssemblyKeys(apiBlock.text);
    eq("X1-5", "装配块顶层子键清单 = " + fmt(EXPECT_TOP_KEYS), JSON.stringify(keys.top), JSON.stringify(EXPECT_TOP_KEYS));
    eq("X1-6", "装配块 constants 子键清单 = " + fmt(EXPECT_CONST_KEYS), JSON.stringify(keys.cons), JSON.stringify(EXPECT_CONST_KEYS));
    const chkBlock = spawnSync(process.execPath, ["--check", "-"], { input: z15Block.text, encoding: "utf8" });
    eq("X1-7", "主体块单独 node --check exit 0", chkBlock.status, 0);

    // X2 —— 区几何 / 唯一性不变式（针对真实 src）
    section("X2 区几何与唯一性（真实 src；X2-2 已由『尚无 Z15』改为『恰好一份且唯一』）");
    const lines = srcText.split(/\r?\n/);
    const zones = scanZones(srcText);
    const z15s = zones.filter(function (z) { return z.id === "Z15"; });
    const z13 = zones.filter(function (z) { return z.id === "Z13"; })[0];
    eq("X2-1", "真实 src 末位区标记 = Z13", zones.length ? zones[zones.length - 1].id : "<无>", "Z13");
    // t90 核心：原 X2-2 是「真实 src 尚无 [Z15]（预演台不重复插）」，Z15 落地后恒红。
    // 改成不变式「Z15 恰好一份、区标记唯一」：删标记(MUT1)→0 红；复制标记(MUT2)→2 红。
    eq("X2-2", "真实 src 中 [Z15] 区标记恰好一份（唯一，不重不漏）", z15s.length, 1);
    check("X2-3", "Z15 三个 defining 符号齐全（落地本体）", isZ15Landed(srcText), fmt(zones.map(function (z) { return z.id; })));
    check("X2-4", "Z15 位于 Z13 之前", z15s.length === 1 && !!z13 && z15s[0].index < z13.index,
        "Z15=" + (z15s[0] && z15s[0].lineNo) + " / Z13=" + (z13 && z13.lineNo));
    eq("X2-5", "Z13 仍是最后一段区标记", zones.length ? zones[zones.length - 1].id : "<无>", "Z13");
    eq("X2-6", "DUP_STATUS 声明恰好一次（无重复插入残留）", count(srcText, /\bconst\s+DUP_STATUS\s*=/g), 1);
    eq("X2-7", "Z13 前恰好 1 条分隔线", z13 ? separatorsBefore(lines, z13.index) : -1, 1);
    eq("X2-8", "api 锚点 \"selfCheck: selfCheck,\" 唯一", count(srcText, /^[ \t]{12}selfCheck:\s*selfCheck,\s*$/gm), 1);
    eq("X2-9", "api 内 duplicate 挂载恰好一次", count(srcText, /^[ \t]{12}duplicate:\s*/gm), 1);
    check("X2-10", "duplicate 挂载为常量引用（C4 不变式，非内联字面量）",
        /^[ \t]{12}duplicate:\s*DUP_API\s*,/m.test(srcText),
        "实际挂载行：" + fmt((lines.find(function (l) { return /^[ \t]{12}duplicate:/.test(l); }) || "").trim()));
    check("X2-11", "DUP_API 定义在 duplicate 挂载之前（装配顺序）",
        srcText.indexOf("const DUP_API") > 0 && srcText.indexOf("const DUP_API") < srcText.search(/^[ \t]{12}duplicate:/m), "顺序正确");
    check("X2-12", "真实 src 含 DUP_STATUS / DUP_MAX_CONCURRENCY / DUP_API",
        /\bDUP_STATUS\s*=/.test(srcText) && /\bDUP_MAX_CONCURRENCY\s*=/.test(srcText) && /\bDUP_API\s*=/.test(srcText), "本体齐全");

    // X3 —— 真实 src 语法门
    section("X3 真实 src 语法（node --check；不过则后续全是假证据）");
    const chk = spawnSync(process.execPath, ["--check", SRC_REAL], { encoding: "utf8" });
    eq("X3-1", "真实 src node --check exit 0", chk.status, 0);
    if (chk.status !== 0) fatal("真实 src 语法不过，后面门禁结果不可作为证据", String(chk.stderr || ""));

    // X4 —— 查重门 ARMED 全绿（已落地应由红转绿）
    section("X4 查重门（JAVMT_T25_READY=1，真实 src）");
    const dupGate = DUP_GATE;
    const dup = runNode(dupGate, { JAVMT_T25_READY: "1", JAV_MULTITAG_SRC: SRC_REAL });
    const dc = counts(dup.out), dupIds = parseFailIds(dup.out);
    say("  真实 src + T25 gate：" + lastSummary(dup.out) + "  失败 id：" + fmt(dupIds));
    eq("X4-1", "查重门 exit 0（Z15 已落地应全绿）", dup.code, 0);
    eq("X4-2", "查重门 FAIL = 0", dc.fail, 0);
    eq("X4-3", "查重门 SKIP = 0", dc.skip, 0);
    check("X4-4", "静态 T3-A7/T4-A8/T4-B1/T5-2 全 PASS",
        ["T3-A7", "T4-A8", "T4-B1", "T5-2"].every(function (id) { return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(dup.out); }), "静态段");
    check("X4-5", "GATE-0 + A3 六样本全 PASS",
        ["GATE-0", "A3-1a", "A3-1b", "A3-2a", "A3-2b", "A3-3a", "A3-3b",
            "A3-4a", "A3-4b", "A3-5a", "A3-5b", "A3-6a", "A3-6b"].every(function (id) {
                return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(dup.out);
            }), "行为段");
    check("X4-6", "无未知 harness FAIL（不变式：失败清单应为空）", dupIds.length === 0, fmt(dupIds));
    check("X4-7", "A1 短路与 C1 并发在 A3 独立 PASS",
        /\[PASS\] A3-1b/.test(dup.out) && /\[PASS\] A3-6b/.test(dup.out), "A3 归并覆盖");

    // X5 —— 屏蔽边界门 ARMED 全绿
    section("X5 屏蔽边界门（JAVMT_T22_READY=1，真实 src）");
    const blockGate = path.join(__dirname, "verify_phase1_block.js");
    const block = runNode(blockGate, { JAVMT_T22_READY: "1", JAV_MULTITAG_SRC: SRC_REAL });
    const bc = counts(block.out);
    say("  真实 src + T22 gate：" + lastSummary(block.out));
    eq("X5-1", "屏蔽门 exit 0", block.code, 0);
    eq("X5-2", "屏蔽门 FAIL = 0", bc.fail, 0);
    eq("X5-3", "屏蔽门 SKIP = 0", bc.skip, 0);
    check("X5-4", "B4-1（Z14→Z15 单向依赖）PASS", /\[PASS\]\s*B4-1\b/.test(block.out), "B4 段");
    check("X5-5", "B4-3（待 Z15）不再 SKIP（已落地被 B4-1 取代）", !/\[SKIP\] B4-3/.test(block.out), "见报告 §2");

    // X6 —— 零回归（env 门 + sandbox 门）
    section("X6 零回归（其余门对真实 src 全绿）");
    const envGates = [
        { id: "T", name: "verify_phase0_timing.js", script: "verify_phase0_timing.js", env: { JAV_MULTITAG_SRC: null } },
        { id: "P", name: "verify_phase0_plugin_gates.js", script: "verify_phase0_plugin_gates.js", env: { JAVMT_SRC: null } },
        { id: "O", name: "verify_phase1_sixstate_order.js", script: "verify_phase1_sixstate_order.js", env: { JAVMT_SRC: null, JAVMT_T23_READY: "1" } },
        { id: "S", name: "verify_phase1_sixstate_styles.js", script: "verify_phase1_sixstate_styles.js", env: { JAVMT_SRC: null, JAVMT_T23_READY: "1" } }
    ];
    envGates.forEach(function (g) {
        const key = Object.keys(g.env)[0];
        const e = Object.assign({}, g.env); e[key] = SRC_REAL;
        const r = runNode(path.join(__dirname, g.script), e);
        say("  " + g.name + " exit " + r.code + " :: " + lastSummary(r.out));
        check("X6-" + g.id + "1", g.name + " exit 0", r.code === 0, lastSummary(r.out));
        check("X6-" + g.id + "2", g.name + " FAIL = 0", counts(r.out).fail === 0, "FAIL=" + counts(r.out).fail);
    });
    const sb = mirrorSandbox(landedTmp, SRC_REAL, ["verify_phase0_framework.js", "verify_storage_migration.js"]);
    const sbTests = path.join(sb, "JAV-MultiTag", "tests");
    const fw = runNode(path.join(sbTests, "verify_phase0_framework.js"), {}, path.join(sb, "JAV-MultiTag"));
    say("  framework exit " + fw.code + " :: " + lastSummary(fw.out));
    eq("X6-F1", "framework exit 0", fw.code, 0);
    check("X6-F2", "framework PASS >= 91（断言数增长不算回归）", counts(fw.out).pass >= 91, "PASS=" + counts(fw.out).pass);
    eq("X6-F3", "framework FAIL = 0", counts(fw.out).fail, 0);
    const st = runNode(path.join(sbTests, "verify_storage_migration.js"), { JAVMT_T20_READY: "1" }, path.join(sb, "JAV-MultiTag"));
    say("  storage exit " + st.code);
    check("X6-G1", "storage 副本无 FAIL（无汇总行时以 exit 0 判）",
        counts(st.out).fail === 0 || (counts(st.out).fail === null && st.code === 0), "FAIL=" + counts(st.out).fail + " exit=" + st.code);

    // X7 —— api_surface：duplicate 已兑现，剩余红如实报告为旁枝（不甩给本门）
    section("X7 api_surface（真实 src；duplicate 已兑现，旁枝红如实报告）");
    const apiGate = API_GATE;
    const api = runNode(apiGate, { JAVMT_SRC: SRC_REAL });
    const apiIds = parseFailIds(api.out);
    const allFailLines = api.out.split(/\r?\n/).filter(function (l) { return /\[FAIL\]/.test(l); });
    const allWarnLines = api.out.split(/\r?\n/).filter(function (l) { return /\[WARN\]/.test(l); });
    const z15Fail = allFailLines.filter(function (l) { return /api\.duplicate|DUP_API|DUP_STATUS|checkDuplicate/.test(l); });
    const z15Warn = allWarnLines.filter(function (l) { return /api\.duplicate|DUP_API|DUP_STATUS|checkDuplicate/.test(l); });
    say("  api_surface：" + lastSummary(api.out) + "（exit " + api.code + "）红：" + fmt(apiIds));
    say("  旁枝红（非 Z15，交 captain）：" + fmt(apiIds));
    check("X7-1", "无 api.duplicate 相关 FAIL/WARN（已兑现，不该再红/警告）",
        z15Fail.length === 0 && z15Warn.length === 0,
        "Z15 FAIL=" + fmt(z15Fail) + " WARN=" + fmt(z15Warn));
    check("X7-2", "api_surface 的全部 FAIL 行均不涉及 Z15 符号（旁枝不甩锅）",
        z15Fail.length === 0, "全部 FAIL 行：" + fmt(allFailLines));
    check("X7-3", "duplicate 挂载为常量引用（C4；MUT3 移除挂载必红此项）",
        /^[ \t]{12}duplicate:\s*DUP_API\s*,/m.test(srcText), "见 X2-10");
    eq("X7-4", "050 装配顶层子键 = 6", keys.top.length, 6);
    eq("X7-5", "050 装配 constants 子键 = 5", keys.cons.length, 5);

    // X8 —— 红线复核与清理
    section("X8 红线复核与清理");
    const srcStatAfter = fs.statSync(SRC_REAL);
    const srcNow = fs.readFileSync(SRC_REAL, "utf8");
    eq("X8-1", "真实 src 字节数未变", srcStatAfter.size, srcStatBeforeSizeGlobal());
    eq("X8-2", "真实 src 全文未变（权威检查）", srcNow === srcText, true);
    eq("X8-3", "真实 src mtime 未变", srcStatAfter.mtimeMs, srcStatBeforeMtimeGlobal());
    check("X8-4", "Z15 三符号前后各恰好一份（未偷偷改回）",
        count(srcNow, /\bconst\s+DUP_STATUS\s*=/g) === 1 &&
        count(srcNow, /function\s+checkDuplicate\s*\(/g) === 1 &&
        count(srcNow, /\bconst\s+DUP_API\s*=/g) === 1, "三符号计数");
    try {
        fs.rmSync(landedTmp, { recursive: true, force: true });
        check("X8-5", "临时 sandbox 镜像已删除", !fs.existsSync(landedTmp), landedTmp);
    } catch (e) {
        check("X8-5", "临时 sandbox 镜像已删除", false, String(e && e.message));
    }

    console.log("\n== 结果（t90 已落地复核分支）==");
    console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skipCount + " 项；警告：0 项");
    console.log("真实 src：" + SRC_REAL + "（未改动）");
    if (failures.length) {
        console.log("\n失败明细（期望 vs 实际）：");
        failures.forEach(function (f, i) { console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : "")); });
        process.exit(1);
    }
    say("\n全部断言通过（X1–X8）。api_surface 残余红属旁枝（如 api.sync），非 Z15，已如实报告未改门。");
    process.exit(0);
}

// 供已落地分支读取的文档/基线值（在主流程赋值，避免重复读盘语义漂移）
let _docTextGlobal = null, _srcSizeGlobal = null, _srcMtimeGlobal = null;
function docTextGlobal() { return _docTextGlobal; }
function srcStatBeforeSizeGlobal() { return _srcSizeGlobal; }
function srcStatBeforeMtimeGlobal() { return _srcMtimeGlobal; }

// ==========================================================================
// 4. 主流程
// ==========================================================================

function main() {
    console.log("== Z15 落地预演台（050 代码块 → src 副本 → 查重门转绿）==");
    console.log("真实 src：" + SRC_REAL);
    console.log("050 文档：" + DOC_050);

    if (!fs.existsSync(SRC_REAL)) fatal("真实 src 不存在", SRC_REAL);
    if (!fs.existsSync(DOC_050)) fatal("050 文档不存在", DOC_050);

    const srcText = fs.readFileSync(SRC_REAL, "utf8");
    const srcStatBefore = fs.statSync(SRC_REAL);
    const docText = fs.readFileSync(DOC_050, "utf8");

    // t90 幂等化前置：落地判定。Z15 本体三符号已在真实 src → 不再重复插，
    // 改走「已落地复核分支」（直接对真实 src 跑 X1–X8 全部断言）。
    _docTextGlobal = docText;
    _srcSizeGlobal = srcStatBefore.size;
    _srcMtimeGlobal = srcStatBefore.mtimeMs;
    if (isZ15Landed(srcText)) {
        console.log("已落地检测（const DUP_STATUS + function checkDuplicate + const DUP_API）：已落地 → 复核分支");
        runLandedMode(srcText, srcStatBefore);
        return; // runLandedMode 内部 process.exit()
    }
    console.log("已落地检测：未落地 → 走原插入预演（往副本插 Z15）");

    // ---- X1 现抽两个围栏 --------------------------------------------------
    section("X1 050 块现抽（锚点 = 行首 ```js 围栏，禁硬编码）");
    const blocks = extractFencedJsBlocks(docText);
    check("X1-1", "050 内可抽取的 ```js 围栏块数 >= 2", blocks.length >= 2, "实际 " + blocks.length + " 个");
    if (blocks.length < 2) fatal("050 围栏块不足 2 个", "实际 " + blocks.length + " 个；050 §1 主体块 / §3 装配块锚点可能已变。");

    const z15Block = blocks[0];
    const apiBlock = blocks[1];
    check("X1-2", "首个围栏含 [Z15] 区标记与 DUP_STATUS 定义",
        /====\s*\[Z15\]/.test(z15Block.text) && /\bDUP_STATUS\s*=/.test(z15Block.text),
        "围栏开 L" + z15Block.openLine + " / 行数 " + z15Block.lines.length);
    check("X1-3", "主体块行数 > 180（050 记录的 197 行量级）", z15Block.lines.length > 180,
        "实际 " + z15Block.lines.length + " 行");
    check("X1-4", "次围栏含 api.duplicate 装配（duplicate: + checkDuplicate:）",
        /^\s{12}duplicate\s*:/m.test(apiBlock.text) && /checkDuplicate\s*:/.test(apiBlock.text),
        "围栏开 L" + apiBlock.openLine + " / 行数 " + apiBlock.lines.length);
    const keys = parseAssemblyKeys(apiBlock.text);
    eq("X1-5", "装配块顶层子键清单 = " + fmt(EXPECT_TOP_KEYS), JSON.stringify(keys.top), JSON.stringify(EXPECT_TOP_KEYS));
    eq("X1-6", "装配块 constants 子键清单 = " + fmt(EXPECT_CONST_KEYS), JSON.stringify(keys.cons), JSON.stringify(EXPECT_CONST_KEYS));
    const chkBlock = spawnSync(process.execPath, ["--check", "-"], { input: z15Block.text, encoding: "utf8" });
    eq("X1-7", "主体块单独 node --check exit 0", chkBlock.status, 0);

    // ---- X2 插入几何 -----------------------------------------------------
    section("X2 插入几何（Z15 插 [Z13] 之前；api 装配插 migration/selfCheck 之间）");
    const srcLines = srcText.split(/\r?\n/);
    const zonesBefore = scanZones(srcText);
    eq("X2-1", "真实 src 末位区标记 = Z13（前提核实）",
        zonesBefore.length ? zonesBefore[zonesBefore.length - 1].id : "<无>", "Z13");
    check("X2-2", "真实 src 尚无 [Z15]（预演台不重复插）",
        !zonesBefore.some(function (z) { return z.id === "Z15"; }), fmt(zonesBefore.map(function (z) { return z.id; })));

    const ins = computeInsertIndex(srcLines, zonesBefore);
    say("  插入点：第 " + (ins.index + 1) + " 行之前（该行 = " + fmt(srcLines[ins.index].trim()) + "）");
    const region = z15Block.text + "\n";
    let patched = srcLines.slice(0, ins.index).join("\n") + "\n" + region + "\n" + srcLines.slice(ins.index).join("\n");

    const zonesMid = scanZones(patched);
    const midLines = patched.split(/\r?\n/);
    const z15z = zonesMid.filter(function (z) { return z.id === "Z15"; })[0];
    const z13Mid = zonesMid.filter(function (z) { return z.id === "Z13"; })[0];
    check("X2-3", "插入后出现 [Z15] 区标记", !!z15z, fmt(zonesMid.map(function (z) { return z.id; })));
    check("X2-4", "Z15 位于 Z13 之前", !!z15z && !!z13Mid && z15z.index < z13Mid.index,
        "Z15=" + (z15z && z15z.lineNo) + " / Z13=" + (z13Mid && z13Mid.lineNo));
    eq("X2-5", "插入后 Z13 仍是最后一段区标记",
        zonesMid.length ? zonesMid[zonesMid.length - 1].id : "<无>", "Z13");
    eq("X2-6", "插入后区数 = 原区数 + 1", zonesMid.length, zonesBefore.length + 1);
    eq("X2-7", "[Z13] 标记前恰好 1 条分隔线（回退正确、无双分隔线）",
        separatorsBefore(midLines, z13Mid.index), 1);
    eq("X2-8", "真实 src 的 [Z13] 前分隔线数也是 1（基线对照）",
        separatorsBefore(srcLines, ins.z13.index), 1);

    eq("X2-9", "api 锚点 \"selfCheck: selfCheck,\" 唯一", count(srcText, /^[ \t]{12}selfCheck:\s*selfCheck,\s*$/gm), 1);
    patched = patched.replace(API_ANCHOR, apiBlock.text + "\n" + API_ANCHOR);
    eq("X2-10", "装配后 duplicate 键唯一（api 字面量内）", count(patched, /^\s{12}duplicate:\s*\{\s*$/gm), 1);
    check("X2-11", "装配块落在 Z15 段之后（Z13 bootstrap api 内）",
        patched.indexOf("duplicate: {") > patched.indexOf("// ==== [Z15]"), "顺序正确");
    check("X2-12", "副本全文含 DUP_STATUS / DUP_MAX_CONCURRENCY / api.duplicate 装配",
        /\bDUP_STATUS\s*=/.test(patched) && /\bDUP_MAX_CONCURRENCY\s*=/.test(patched) && /duplicate:\s*\{/.test(patched),
        "任一缺失则后续门证据无效");

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z15_"));
    say("  临时目录：" + tmp);
    const patchedFile = writeVariant(tmp, patched);

    // ---- X3 语法 ---------------------------------------------------------
    section("X3 副本语法（node --check；不过则后续全是假证据）");
    const chk = spawnSync(process.execPath, ["--check", patchedFile], { encoding: "utf8" });
    eq("X3-1", "副本 node --check exit 0", chk.status, 0);
    if (chk.status !== 0) fatal("副本语法不过，后面门禁结果不可作为证据", String(chk.stderr || ""));

    // ---- X4 查重门转绿 ---------------------------------------------------
    section("X4 查重门转绿（JAVMT_T25_READY=1 verify_phase1_duplicate.js）");
    const dupGate = DUP_GATE; // 079：负对照可指向 %TEMP% 变异门；正常跑 = tests/ 真门
    const dupBase = runNode(dupGate, { JAVMT_T25_READY: "1", JAV_MULTITAG_SRC: SRC_REAL });
    const dupBaseIds = parseFailIds(dupBase.out);
    eq("X4-1", "真实 src + T25 gate 基线红 id = [GATE-0]", JSON.stringify(dupBaseIds), JSON.stringify(["GATE-0"]));
    eq("X4-2", "真实 src + T25 gate exit 1（门确实在红）", dupBase.code, 1);

    const dupPatched = runNode(dupGate, { JAVMT_T25_READY: "1", JAV_MULTITAG_SRC: patchedFile });
    const dc = counts(dupPatched.out);
    const dupPatchedIds = parseFailIds(dupPatched.out);
    say("  副本汇总：" + lastSummary(dupPatched.out) + "  失败 id：" + fmt(dupPatchedIds));
    eq("X4-3", "副本 + T25 gate SKIP = 0", dc.skip, 0);
    check("X4-4", "Z15 区段静态四断言全 PASS（T3-A7/T4-A8/T4-B1/T5-2）",
        ["T3-A7", "T4-A8", "T4-B1", "T5-2"].every(function (id) {
            return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(dupPatched.out);
        }), "副本输出 T3/T4/T5 段");
    check("X4-5", "行为契约 GATE-0 / A3 六样本全 PASS",
        ["GATE-0", "A3-1a", "A3-1b", "A3-2a", "A3-2b", "A3-3a", "A3-3b",
            "A3-4a", "A3-4b", "A3-5a", "A3-5b", "A3-6a", "A3-6b"].every(function (id) {
                return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(dupPatched.out);
            }), "副本输出行为段");
    // 079 期望值演进（原 X4-6）：
    //   原期望 = 「残留 FAIL 恰为 [T5-3, A1-EX, C1-EX] 三条」。
    //   过期原因 = 这三条都是 verify_phase1_duplicate.js 自身的 harness 缺陷，
    //              jellyfin-eng 在 t58 已逐一修好（z14.index→.start；sandbox 注入宿主 timer）。
    //              t58 后副本这条门已 0 FAIL，硬编码「恰为三条」反而恒红。
    //   新判据 = 不变式「副本里若出现 FAIL，必须是 071 §8 记录过的已知项；
    //             不得有未知新红」。KNOWN 是白名单上限而非精确配额：当前三条已修，
    //             实际应为 []；将来若有人确认某条真实代码缺陷，先在 071 §8 登记再纳入白名单。
    //   为什么更稳 = 门自身会被别人修、会被改；钉「无未知新红」而不是钉条数，
    //             修门与改代码都能让断言继续表达「050 块没引入新红」这一真意图。
    const KNOWN_DUP_FAILS = ["T5-3", "A1-EX", "C1-EX"]; // 071 §8 已记录的已知 harness 缺陷
    const unknownDupFails = dupPatchedIds.filter(function (id) { return KNOWN_DUP_FAILS.indexOf(id) === -1; });
    check("X4-6", "副本无「未知」harness FAIL（残留均须在 071 §8 已登记）",
        unknownDupFails.length === 0,
        "实际 FAIL " + fmt(dupPatchedIds) + "；其中未登记项 " + fmt(unknownDupFails));
    check("X4-7", "A1 短路与 C1 并发的四态归并逻辑已在 A3 独立 PASS",
        /\[PASS\] A3-1b/.test(dupPatched.out) && /\[PASS\] A3-6b/.test(dupPatched.out),
        "A1-EX/C1-EX 曾在 071 §6/§8 记为 gate 包装层 setTimeout 缺失（t58 已修）");

    // ---- X5 屏蔽边界门转绿 -----------------------------------------------
    section("X5 屏蔽边界门转绿（JAVMT_T22_READY=1 verify_phase1_block.js）");
    const blockGate = path.join(__dirname, "verify_phase1_block.js");
    const blockBase = runNode(blockGate, { JAVMT_T22_READY: "1", JAV_MULTITAG_SRC: SRC_REAL });
    const bcBase = counts(blockBase.out);
    say("  真实 src 基线汇总：" + lastSummary(blockBase.out));
    check("X5-1", "真实 src 基线含 B4-3 SKIP（Z15 未实现）", /\[SKIP\] B4-3/.test(blockBase.out),
        "SKIP=" + bcBase.skip);
    const blockPatched = runNode(blockGate, { JAVMT_T22_READY: "1", JAV_MULTITAG_SRC: patchedFile });
    const bc = counts(blockPatched.out);
    say("  副本汇总：" + lastSummary(blockPatched.out));
    eq("X5-2", "副本 + T22 gate exit 0", blockPatched.code, 0);
    eq("X5-3", "副本 + T22 gate FAIL = 0", bc.fail, 0);
    eq("X5-4", "副本 + T22 gate SKIP = 0", bc.skip, 0);
    check("X5-5", "B4-1（Z14→Z15 单向依赖）在副本里 PASS",
        /\[PASS\]\s*B4-1\b/.test(blockPatched.out), "副本输出 B4 段");
    check("X5-6", "B4-3 不再输出（被 B4-1 取代，非「SKIP 改 PASS」字面）",
        !/\[SKIP\] B4-3/.test(blockPatched.out), "见报告 §6：源码分支是 if(z15){B4-1}else{B4-2+B4-3}");

    // ---- X6 零回归 -------------------------------------------------------
    section("X6 零回归：其余门在副本上与真实 src 基线等价");
    const envGates = [
        { id: "T", name: "verify_phase0_timing.js", script: "verify_phase0_timing.js", env: { JAV_MULTITAG_SRC: null } },
        { id: "P", name: "verify_phase0_plugin_gates.js", script: "verify_phase0_plugin_gates.js", env: { JAVMT_SRC: null } },
        { id: "O", name: "verify_phase1_sixstate_order.js (T23)", script: "verify_phase1_sixstate_order.js", env: { JAVMT_SRC: null, JAVMT_T23_READY: "1" } },
        { id: "S", name: "verify_phase1_sixstate_styles.js (T23)", script: "verify_phase1_sixstate_styles.js", env: { JAVMT_SRC: null, JAVMT_T23_READY: "1" } }
    ];
    envGates.forEach(function (g) {
        const key = Object.keys(g.env)[0];
        const eBase = Object.assign({}, g.env); eBase[key] = SRC_REAL;
        const ePat = Object.assign({}, g.env); ePat[key] = patchedFile;
        const b = runNode(path.join(__dirname, g.script), eBase);
        const p = runNode(path.join(__dirname, g.script), ePat);
        const cb = counts(b.out), cp = counts(p.out);
        say("  " + g.name + "  基线：" + lastSummary(b.out) + "（exit " + b.code + "） | 副本：" + lastSummary(p.out) + "（exit " + p.code + "）");
        check("X6-" + g.id + "1", g.name + " 副本 exit ≤ 基线（不劣化）", p.code <= b.code,
            "基线 exit " + b.code + " / 副本 exit " + p.code);
        check("X6-" + g.id + "2", g.name + " 副本 FAIL ≤ 基线 FAIL", cp.fail !== null && cb.fail !== null && cp.fail <= cb.fail,
            "基线 FAIL " + cb.fail + " / 副本 FAIL " + cp.fail);
    });

    const sbBase = mirrorSandbox(path.join(tmp, "base"), SRC_REAL,
        ["verify_phase0_framework.js", "verify_storage_migration.js"]);
    const sbPat = mirrorSandbox(path.join(tmp, "patched"), patchedFile,
        ["verify_phase0_framework.js", "verify_storage_migration.js"]);
    const sbBaseTests = path.join(sbBase, "JAV-MultiTag", "tests");
    const sbPatTests = path.join(sbPat, "JAV-MultiTag", "tests");
    const fwB = runNode(path.join(sbBaseTests, "verify_phase0_framework.js"), {}, sbBase);
    const fwP = runNode(path.join(sbPatTests, "verify_phase0_framework.js"), {}, sbPat);
    say("  framework  基线：" + lastSummary(fwB.out) + " | 副本：" + lastSummary(fwP.out));
    eq("X6-F1", "framework 副本 exit 0", fwP.code, 0);
    // t90：原「PASS 数 = 91」是过时期望（framework 后被并行队友增到 92），钉条数必红。
    // 改为不变式「PASS >= 91 且 FAIL=0」：断言数只增不减不算回归，漏跑才算。
    check("X6-F2", "framework 副本 PASS >= 91（断言增长不算回归）", counts(fwP.out).pass >= 91,
        "PASS=" + counts(fwP.out).pass);
    check("X6-F3", "framework 副本 exit ≤ 基线", fwP.code <= fwB.code,
        "基线 exit " + fwB.code + " / 副本 exit " + fwP.code);

    const stB = runNode(path.join(sbBaseTests, "verify_storage_migration.js"), { JAVMT_T20_READY: "1" }, sbBase);
    const stP = runNode(path.join(sbPatTests, "verify_storage_migration.js"), { JAVMT_T20_READY: "1" }, sbPat);
    say("  storage  基线 exit " + stB.code + " | 副本 exit " + stP.code);
    check("X6-G1", "storage 副本无 FAIL（无汇总行时以 exit 0 判）",
        counts(stP.out).fail === 0 || (counts(stP.out).fail === null && stP.code === 0),
        "FAIL=" + counts(stP.out).fail + " exit=" + stP.code);
    check("X6-G2", "storage 副本 exit ≤ 基线", stP.code <= stB.code,
        "基线 exit " + stB.code + " / 副本 exit " + stP.code);

    // ---- X7 api_surface 预期红 ------------------------------------------
    section("X7 api_surface 预期红（api.duplicate 尚未兑现；本脚本不改声明门）");
    const apiGate = API_GATE; // 079：负对照可指向 %TEMP% 变异门；正常跑 = tests/ 真门
    const apiBase = runNode(apiGate, { JAVMT_SRC: SRC_REAL });
    const apiPat = runNode(apiGate, { JAVMT_SRC: patchedFile });
    const ab = counts(apiBase.out), ap = counts(apiPat.out);
    const apiBaseIds = parseFailIds(apiBase.out);
    const apiPatIds = parseFailIds(apiPat.out);
    const apiDelta = apiPatIds.filter(function (id) { return apiBaseIds.indexOf(id) === -1; });
    say("  基线：" + lastSummary(apiBase.out) + "（exit " + apiBase.code + "）红：" + fmt(apiBaseIds));
    say("  副本：" + lastSummary(apiPat.out) + "（exit " + apiPat.code + "）红：" + fmt(apiPatIds));
    say("  增量：" + fmt(apiDelta));

    // 079 期望值演进（原 X7-1/X7-2/X7-3），三条都从「钉字面/钉条数」改为「钉不变式」：
    //   原 X7-1 = 基线红不含 B1-PLANNED；原 X7-2 = 副本增量恰为 [B1-PLANNED]；
    //   原 X7-3 = 副本红文案含「仍标记 planned」字面。
    //   过期原因 = reviewer2 在 t59 按 captain 指令把 api.duplicate 由 planned 提升为正式声明
    //             （mustConstRef）。于是基线红从「无 B1-MISS」变成「有 B1-MISS 无实现」，
    //             副本增量从 B1-PLANNED 改成 C4（挂载值是内联对象而非常量引用），
    //             红文案也从「planned」改成「声明有、实现无」/「挂载值不是常量引用」。
    //   新判据（X7-2）= 副本红 ⊆ 基线红 ∪ duplicate 相关预期红，且「非 duplicate 相关
    //             的旁枝红」集合为空。允许集合内容随 api_surface 声明状态漂移；
    //             禁止出现与 Z15 无关的新红。duplicate 相关红用语义白名单判定：
    //             任何红项，只要该条红文案涉及 api.duplicate，就视为 Z15 引发的预期红。
    //   新判据（X7-3）= 副本输出里至少有一条失败文案「语义指向 api.duplicate 未兑现」：
    //             既接受 t59 前的「仍标记为 planned」，也接受 t59 后的
    //             「声明有、实现无」/「挂载值不是常量引用（内联字面量）」。
    //             判语义不判字面，声明状态演进后断言不失效。
    //   为什么更稳 = 声明状态是别人会改的「具体值」；「无无关新红 + duplicate 仍未兑现」
    //             才是预演台真正要表达的不变式。若给副本注入一条与 Z15 无关的新红，
    //             X7-2 的旁枝集合必非空 → 判红，证明断言不是摆设（见 071 §10 负对照）。
    const DUP_RELATED_IDS = ["B1-PLANNED", "B1-MISS", "B1-GROUP", "B2", "C4", "C3", "C2"];
    const failLines = apiPat.out.split(/\r?\n/).filter(function (l) { return /\[FAIL\]/.test(l); });
    const dupFailLines = failLines.filter(function (l) { return /api\.duplicate/.test(l); });
    const sideBranchReds = apiDelta.filter(function (id) {
        if (DUP_RELATED_IDS.indexOf(id) !== -1) return false;
        // 兜底：即使 id 不在白名单，只要该 id 的某条红文案涉及 api.duplicate，仍算相关。
        return !failLines.some(function (l) { return l.indexOf("[" + id + "]") !== -1 && /api\.duplicate/.test(l); });
    });
    check("X7-1", "基线红仅来自既有声明缺口（不含 B1-PLANNED 落地增量）",
        apiBaseIds.indexOf("B1-PLANNED") === -1, "基线红 " + fmt(apiBaseIds));
    check("X7-2", "副本红 ⊆ 基线红 ∪ duplicate 相关红（无无关旁枝）",
        sideBranchReds.length === 0,
        "基线 " + fmt(apiBaseIds) + "；副本 " + fmt(apiPatIds) + "；增量 " + fmt(apiDelta)
        + "；旁枝红 " + fmt(sideBranchReds));
    const dupNotLanded = /声明有、实现无[：:]?\s*api\.duplicate/.test(apiPat.out)
        || /api\.duplicate[^\n]*仍标记为 planned/.test(apiPat.out)
        || /planned[^\n]*api\.duplicate/.test(apiPat.out)
        || /api\.duplicate[^\n]*挂载值不是常量引用/.test(apiPat.out)
        || (dupFailLines.length > 0 && /未兑现|未挂载|planned|实现无|内联字面量|不是常量引用/.test(dupFailLines.join("\n")));
    check("X7-3", "副本红文案语义指向 api.duplicate 仍未兑现（字面随声明状态演进）",
        dupNotLanded, "副本失败行：" + fmt(failLines));
    eq("X7-4", "050 装配顶层子键 = 6（reviewer2 声明须按此写）", keys.top.length, 6);
    eq("X7-5", "050 装配 constants 子键 = 5", keys.cons.length, 5);
    say("  需补声明：api.duplicate{ " + keys.top.join(", ") + " }，constants{ " + keys.cons.join(", ") + " }");

    // ---- X8 红线复核与清理 ----------------------------------------------
    section("X8 红线复核与清理");
    const srcStatAfter = fs.statSync(SRC_REAL);
    const srcNow = fs.readFileSync(SRC_REAL, "utf8");
    eq("X8-1", "真实 src 字节数未变", srcStatAfter.size, srcStatBefore.size);
    eq("X8-2", "真实 src 全文未变（权威检查）", srcNow === srcText, true);
    eq("X8-3", "真实 src mtime 未变（未被本脚本写过）", srcStatAfter.mtimeMs, srcStatBefore.mtimeMs);
    check("X8-4", "真实 src 内仍不含 [Z15] / DUP_STATUS（没偷偷写回）",
        !/====\s*\[Z15\]/.test(srcNow) && !/\bDUP_STATUS\s*=/.test(srcNow), "命中则红线破");
    if (KEEP) {
        skip("X8-5", "临时目录已删除", "--keep：保留在 " + tmp);
        console.log("  已保留临时目录（--keep）：" + tmp);
    } else {
        try {
            fs.rmSync(tmp, { recursive: true, force: true });
            check("X8-5", "临时目录已删除", !fs.existsSync(tmp), tmp);
        } catch (e) {
            check("X8-5", "临时目录已删除", false, String(e && e.message));
        }
    }

    // ---- 汇总 ------------------------------------------------------------
    console.log("\n== 结果 ==");
    console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skipCount + " 项");
    console.log("真实 src：" + SRC_REAL + "（未改动）");
    console.log("050：" + DOC_050);
    if (skips.length) {
        console.log("\n跳过明细：");
        skips.forEach(function (s) { console.log("  - [" + s.id + "] " + s.name + "  -> " + s.reason); });
    }
    if (failures.length) {
        console.log("\n失败明细（期望 vs 实际）：");
        failures.forEach(function (f, i) {
            console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : ""));
        });
        process.exit(1);
    }
    console.log("\n全部断言通过（X1–X8）。api_surface 的 duplicate 红属预期（t13 落地前未兑现）；"
        + "reviewer2 已在 t59 提升声明，落地后应随 mustConstRef 一起转绿。");
    process.exit(0);
}

main();
