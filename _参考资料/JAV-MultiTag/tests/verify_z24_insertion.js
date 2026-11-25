#!/usr/bin/env node
/**
 * verify_z24_insertion.js —— Z24 落地预演台（t55 / 报告 070）
 *
 * 目的：不碰真实 src，把 049（Block1 Z04 三件套 / Block2 Z14 合约）与 063（Block A
 * 正式版 AsyncQueue）的代码块**现抽**出来，插进 src 副本的推荐落点，证明
 * verify_phase1_detect.js 在 JAVMT_T24_READY=1 下由 4 FAIL 转 0 FAIL/0 SKIP，
 * 并跑齐其余门确认零回归。api_surface 一项（G-7）自 080 起改为「插入前后逐项一致」
 * 的不变式断言，不再钉具体 FAIL 数——原期望 /FAIL：2/ 已随并行施工过期，原因与
 * 新判据见 070 §7 与脚本内 G-7 注释。
 *
 * t68 幂等化：t12 落地后真实 src 已含 Z04 追加段，本预演台若再插一次，会因重复
 *   声明 `TOAST_WINDOW_MS` 而 exit 2 —— 这是「落地前工具」被当成常驻门跑出来的假红。
 *   故加「已落地检测」前置：reportTaskError + globalThis.__JAVMT_T24__ 两个标志符号
 *   同时在真实 src 出现即视为已落地，不插副本、转对真实 src 跑武装 detect 门、
 *   SKIP 掉全部插入类断言并 exit 0。判据钉「符号不变式」，不钉行号/区号数（070 §8）。
 *
 * 落点推荐（详见 070 §2，captain 裁定）：
 *   方案③「并入 Z04」——Block1 插在 [Z04] 末尾（domHas 之后、Z05 之前）；
 *   合约段（取自 049 Block2，去掉示意 AsyncQueue 类）与 063 Block A 正式 AsyncQueue
 *   合并为一段，插在 [Z13] 之前的独立 `// ==== [Z04 追加] 门禁合约（不新区号）====`
 *   注释块。不新建 [Z24]（033 规划给 ui-eng + 042 白名单上限），不碰既有 [Z14]。
 *
 * 红线：真实 src 只读；不改任何别人的 tests 脚本；临时目录结束即清理。
 * 退出码：0=全部断言满足；1=有断言失败；2=前置失败（锚点失效，不做假证据）。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const cp = require("child_process");

const REPO = path.resolve(__dirname, "..");
const SRC_REAL = path.join(REPO, "src", "JAV-MultiTag.user.js");
const DOC_049 = path.join(REPO, "notes", "V0.01", "049-V0.01版本-实施方-T24prep4错误上报三件套与Z14可粘贴代码块.md");
const DOC_063 = path.join(REPO, "notes", "V0.01", "063-V0.01版本-实施方-T24prep5流水线移植与AsyncQueue可粘贴代码块.md");

let pass = 0;
const failures = [];
function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    try { return JSON.stringify(v); } catch (e) { return String(v); }
}
function section(t) { console.log("\n" + t); }
function check(id, name, cond, detail) {
    if (cond) { pass++; console.log("  [PASS] " + id + " " + name); }
    else { failures.push({ id, name, detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}
function fatal(title, detail) {
    console.log("\n[FATAL] " + title);
    if (detail) console.log("        " + detail);
    console.log("返回码 2：前置失败，后续断言不执行（不用坏样本制造假绿）。");
    process.exit(2);
}

// ---- 从 md 现抽 ```js 围栏（不硬编码，锚点失效 exit 2）----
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
            open = -1; buf = null;
            continue;
        }
        buf.push(line);
    }
    if (open >= 0) fatal("围栏锚点失效：存在未闭合的 ```js", "开栏行 " + (open + 1) + " 之后无行首 ``` 闭栏");
    return blocks;
}

const ZONE_RE = /^[ \t]*\/\/ ==== \[(Z\d+)\]/;
function scanZones(text) {
    const zones = [];
    text.split(/\r?\n/).forEach(function (line, idx) {
        const m = line.match(ZONE_RE);
        if (m) zones.push({ id: m[1], index: idx, lineNo: idx + 1 });
    });
    return zones;
}

/**
 * 049 Block2 的合约段：去掉示意 AsyncQueue 类（整个 class 块），保留
 * maybeWriteLastCheckTime/getHourDifference/isUnnecessaryCheck/globalThis 导出区，
 * 并将 063 Block A 正式 AsyncQueue 放在合约段开头（只留一份类定义）。
 */
function stripDemoAsyncQueue(lines) {
    const out = [];
    let depth = 0, skipping = false;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!skipping && /^\s*class\s+AsyncQueue\s*\{/.test(line)) { skipping = true; depth = 0; }
        if (skipping) {
            for (let k = 0; k < line.length; k++) { if (line[k] === "{") depth++; else if (line[k] === "}") depth--; }
            if (depth === 0 && /}/.test(line)) skipping = false; // 类结束
            continue;
        }
        out.push(line);
    }
    if (skipping) fatal("049 Block2 示意 AsyncQueue 剥离失败", "大括号未闭合，049 可能被改动");
    return out;
}

/**
 * 去掉代码块自带的 `// ==== [Z14] ...` 区标记行，改成不带方括号的溯源注释。
 * 为什么：本预演把代码并入 Z04（方案③），不能产生新的 Z14 区标记；否则
 *        verify_phase0_timing.js A6-2「区号唯一无重复」检测出 3 个 Z14（原有 rule-eng
 *        Z14 + 049 Block2 + 063 Block A）判红。这恰是 Z14 撞区的真实后果。
 */
function sanitizeZoneMarkers(lines, origin) {
    return lines.map(function (line) {
        if (ZONE_RE.test(line)) {
            return "    // （源自 " + origin + " 的代码片段，已并入 Z04；原区标记去掉以免重复区号）";
        }
        return line;
    });
}

function buildContractRegion(b49, b63a) {
    const head = [
        "    // ==========================================================================",
        "    // ==== [Z04 追加] T24 门禁合约（不新区号，避免 Z14 撞区 / Z24 撞名）====",
        "    // 说明：合约与 AsyncQueue 属通用工具与门禁导出，并入 Z04；不新建 [Z24]，",
        "    //       不碰 rule-eng 的 [Z14]；Z13 仍恒最后（070 §2 裁定建议，待 captain 定）。",
        "    // ==========================================================================",
        ""
    ];
    const demoStripped = stripDemoAsyncQueue(b49.lines);
    const clean63 = sanitizeZoneMarkers(b63a.lines, "063 Block A");
    const clean49 = sanitizeZoneMarkers(demoStripped, "049 Block2");
    return head.concat(clean63, [""], clean49, [""]).join("\n");
}

/** 在 [Z13] 标记前插入合约段；此前移过上方分隔线，避免双分隔。 */
function insertBeforeZ13(srcText, region) {
    const lines = srcText.split(/\r?\n/);
    const zones = scanZones(srcText);
    const z13 = zones.filter(function (z) { return z.id === "Z13"; })[0];
    if (!z13) fatal("src 找不到 [Z13] 区标记", "已扫到：" + zones.map(function (z) { return z.id; }).join(","));
    let ins = z13.index;
    while (ins > 0 && /^[ \t]*\/\/ =+\s*$/.test(lines[ins - 1])) ins--;
    lines.splice(ins, 0, region);
    return lines.join("\n");
}

/** Block1 插在 [Z04] 末尾（下一个区标记之前，回退跨过分隔线） */
function insertAtZ04End(srcText, block1) {
    const lines = srcText.split(/\r?\n/);
    const zones = scanZones(srcText);
    const z04 = zones.filter(function (z) { return z.id === "Z04"; })[0];
    const z05 = zones.filter(function (z) { return z.id === "Z05"; })[0];
    if (!z04 || !z05) fatal("src 找不到 [Z04]/[Z05] 区标记", "已扫到：" + zones.map(function (z) { return z.id; }).join(","));
    let ins = z05.index;
    while (ins > z04.index && /^[ \t]*\/\/ =+\s*$/.test(lines[ins - 1])) ins--;
    const region = block1.lines.concat([""]).join("\n");
    lines.splice(ins, 0, region);
    return lines.join("\n");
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

function runNode(script, env, cwd) {
    const e = Object.assign({}, process.env);
    ["JAV_MULTITAG_SRC", "JAVMT_SRC", "JAVMT_T24_READY", "JAVMT_T22_READY", "JAVMT_T23_READY",
        "JAVMT_T25_READY", "JAVMT_API_SURFACE_STRICT", "JAVMT_API_ALLOW_EXTRA"].forEach(function (k) { delete e[k]; });
    Object.assign(e, env || {});
    const r = cp.spawnSync(process.execPath, [script], { cwd: cwd || REPO, env: e, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
    return { code: r.status === null ? 124 : r.status, out: String(r.stdout || "") + String(r.stderr || "") };
}
/** 从 api_surface 输出抽「快照」：四个计数 + FAIL 条目文本集合，供 G-7 不变式比对。 */
function apiSurfaceSnapshot(out) {
    const m = out.match(/PASS：(\d+)\s*项；FAIL：(\d+)\s*项；SKIP：(\d+)\s*项；WARN：(\d+)\s*项/);
    if (!m) return null;
    // FAIL 条目文本集合：只取失败清单里以 "  - [" 开头的行，去首尾空白后排序，
    // 这样行号漂移/输出顺序变化不会误判，但「多一条/少一条/换一条」必定被抓到。
    const failItems = out.split(/\r?\n/)
        .filter(function (l) { return /^\s*-\s*\[/.test(l); })
        .map(function (l) { return l.trim(); })
        .sort();
    return {
        pass: Number(m[1]), fail: Number(m[2]), skip: Number(m[3]), warn: Number(m[4]),
        failItems: failItems
    };
}
function fmtSnapshot(s) {
    if (!s) return "<无汇总行>";
    return "PASS=" + s.pass + " FAIL=" + s.fail + " SKIP=" + s.skip + " WARN=" + s.warn +
        " failItems=[" + s.failItems.join(" || ") + "]";
}
function summary(out) {
    const lines = out.split(/\r?\n/).filter(function (l) { return /通过：|断言总数=|结果：|PASS：/.test(l) && /\d/.test(l); });
    return lines.length ? lines[lines.length - 1].trim() : "<无汇总行>";
}

/**
 * t68 幂等化：判「真实 src 是否已落地 Z24 追加段」。
 * 判据钉不变式（具体函数名 + 合约导出同时存在），不钉行号、不钉区标记数量：
 *   - reportTaskError：Z04 三件套的招牌函数（049 Block1）
 *   - globalThis.__JAVMT_T24__：门禁合约导出（049 Block2）
 * 两者同时出现 == Z04 追加段已在；任一缺失 == 未落地，走原插入预演。
 * 抽象成独立函数是为了负对照可注入（把本函数替换成恒 false 模拟未落地）。
 */
function isZ24Landed(srcText) {
    return /function\s+reportTaskError\b/.test(srcText) &&
        /globalThis\.__JAVMT_T24__\s*=/.test(srcText);
}

/** 已落地分支：不插副本，直接对真实 src 跑武装 detect 门 + 其余门复核，SKIP 插入类断言。 */
function runLandedMode(srcText) {
    section("t68 已落地分支：Z24 已落地，本预演台转为对真实 src 的复核");
    console.log("  判据：function reportTaskError + globalThis.__JAVMT_T24__ 同时在真实 src 命中");
    const skips = [
        "X-4 副本含 Block1 三件套与合约导出（已落地，无需造副本）",
        "X-5 副本 node --check（真实 src 语法门由 node --check 直接验）",
        "D-1/D-2 副本 detect 门（改对真实 src 复核）",
        "G-1..G-7 副本零回归（改对真实 src 复核）",
        "G-FW 副本 sandbox framework（改对真实 src 复核）",
        "A-1 api_surface 清单检查（已落地，属 t12 交付）",
        "X-8 真实 src 未变（已落地分支不再需要）"
    ];
    skips.forEach(function (s) { console.log("  [SKIP] " + s); });

    // 真实 src 语法门
    const chk = cp.spawnSync(process.execPath, ["--check", SRC_REAL], { encoding: "utf8" });
    check("L-0", "真实 src node --check exit 0", chk.status === 0, "exit=" + chk.status + " " + String(chk.stderr || "").slice(0, 200));

    // 武装 detect 门：真实 src 必须 0 FAIL / 0 SKIP（复核 t12 落地质量）
    section("detect 门（JAVMT_T24_READY=1，真实 src 复核）");
    const dReady = runNode(path.join(REPO, "tests", "verify_phase1_detect.js"), { JAV_MULTITAG_SRC: SRC_REAL, JAVMT_T24_READY: "1" });
    console.log("  exit=" + dReady.code + " :: " + summary(dReady.out));
    const failMatches = dReady.out.match(/失败：(\d+)\s*项/g) || [];
    const skipMatches = dReady.out.match(/跳过：(\d+)\s*项/g) || [];
    const lastFail = failMatches.length ? Number(failMatches[failMatches.length - 1].match(/(\d+)/)[1]) : -1;
    const lastSkip = skipMatches.length ? Number(skipMatches[skipMatches.length - 1].match(/(\d+)/)[1]) : -1;
    check("L-1", "detect READY=1 真实 src 0 FAIL", dReady.code === 0 && lastFail === 0, "exit=" + dReady.code + " 失败=" + lastFail);
    check("L-2", "detect READY=1 真实 src 0 SKIP", lastSkip === 0, "跳过=" + lastSkip);
    if (lastFail > 0) {
        (dReady.out.match(/  \d+\. \[([^\]]+)\]/g) || []).forEach(function (x) { console.log("    " + x); });
    }

    // 其余门对真实 src 零回归（武装态）
    section("其余门（真实 src 复核；env 覆盖或 sandbox 镜像）");
    const landedGates = [
        ["verify_phase0_timing.js", {}, "exit0"],
        ["verify_phase0_plugin_gates.js", {}, "exit0"],
        ["verify_phase1_block.js", { JAVMT_T22_READY: "1" }, "exit0"],
        ["verify_phase1_sixstate_order.js", { JAVMT_T23_READY: "1" }, "exit0"],
        ["verify_phase1_sixstate_styles.js", { JAVMT_T23_READY: "1" }, "exit0"],
        ["verify_storage_migration.js", { JAVMT_T20_READY: "1" }, "exit0"]
    ];
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z24landed_"));
    try {
        const sb = mirrorSandbox(dir, SRC_REAL, ["verify_phase0_framework.js"]);
        landedGates.forEach(function (g, i) {
            const r = runNode(path.join(REPO, "tests", g[0]), g[1], REPO);
            console.log("  " + g[0] + " exit=" + r.code + " :: " + summary(r.out));
            if (r.code !== 0) {
                r.out.split(/\r?\n/).filter(function (l) { return /\[FAIL\]|失败明细|^\s*\d+\.\s/.test(l); })
                    .slice(0, 12).forEach(function (l) { console.log("      " + l.trim()); });
            }
            check("L-" + (3 + i), g[0] + " exit 0", r.code === 0, summary(r.out));
        });
        const sbFramework = runNode(path.join(sb, "JAV-MultiTag", "tests", "verify_phase0_framework.js"), {}, path.join(sb, "JAV-MultiTag"));
        console.log("  verify_phase0_framework.js(sandbox) exit=" + sbFramework.code + " :: " + summary(sbFramework.out));
        check("L-9", "framework sandbox 镜像 exit 0", sbFramework.code === 0, summary(sbFramework.out));
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
        console.log("\n临时目录已清理：" + dir);
    }
    console.log("\n== 结果（已落地复核分支）==");
    console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skips.length + " 项（插入类断言）");
    if (failures.length) {
        failures.forEach(function (f, i) { console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? " -> " + f.detail : "")); });
        process.exit(1);
    }
    process.exit(0);
}

function main() {
    console.log("== Z24 落地预演台（049+063 代码块 → src 副本 → 门禁转绿）==");
    const baseline = {
        srcBytes: fs.statSync(SRC_REAL).size,
        srcMtimeMs: fs.statSync(SRC_REAL).mtimeMs,
        srcText: fs.readFileSync(SRC_REAL, "utf8")
    };
    console.log("真实 src：" + SRC_REAL + "（" + baseline.srcBytes + " B，只读）");
    console.log("049：" + DOC_049 + "\n063：" + DOC_063);

    // ---- t68 幂等化前置：已落地检测（判据钉不变式，不钉行号/区号数）----
    // 已落地时不能走插入路径：真实 src 已有 reportTaskError/TOAST_WINDOW_MS，再插
    // 一遍必然重复声明、副本 node --check 失败、exit 2 —— 常驻假红。转复核分支。
    const landed = isZ24Landed(baseline.srcText);
    console.log("已落地检测（reportTaskError + globalThis.__JAVMT_T24__）：" + (landed ? "已落地 → 转复核分支" : "未落地 → 走插入预演"));
    if (landed) runLandedMode(baseline.srcText);

    // ---- 前置：现抽代码块 ----
    if (!fs.existsSync(DOC_049) || !fs.existsSync(DOC_063)) fatal("049/063 文档缺失", "检查 notes/V0.01 下两份文档是否存在");
    const b49 = extractFencedJsBlocks(fs.readFileSync(DOC_049, "utf8"));
    const b63 = extractFencedJsBlocks(fs.readFileSync(DOC_063, "utf8"));
    check("X-1", "049 至少含 2 个 ```js 块（Block1/Block2）", b49.length >= 2, "实际 " + b49.length + " 块");
    check("X-2", "063 至少含 1 个 ```js 块（Block A）", b63.length >= 1, "实际 " + b63.length + " 块");
    if (b49.length < 2 || b63.length < 1) fatal("代码块抽取数量不足", "锚点漂移：049 应有 Block1/Block2，063 应有 Block A");
    const block1 = b49[0], block2 = b49[1], blockA = b63[0];
    if (!/reportTaskError/.test(block1.text)) fatal("049 Block1 锚点内容失效", "首块应含 reportTaskError，实际未命中");
    if (!/__JAVMT_T24__/.test(block2.text)) fatal("049 Block2 锚点内容失效", "第二块应含 __JAVMT_T24__，实际未命中");
    if (!/class AsyncQueue/.test(blockA.text)) fatal("063 Block A 锚点内容失效", "首块应含 class AsyncQueue，实际未命中");
    console.log("  [PASS] X-3 代码块锚点内容命中（reportTaskError / __JAVMT_T24__ / class AsyncQueue）");
    pass++;

    // ---- 造副本 ----
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z24_"));
    try {
        const srcDir = path.join(dir, "JAV-MultiTag", "src");
        fs.mkdirSync(srcDir, { recursive: true });
        let text = insertAtZ04End(baseline.srcText, block1);
        const contractRegion = buildContractRegion(block2, blockA);
        text = insertBeforeZ13(text, contractRegion);
        const variant = path.join(srcDir, "JAV-MultiTag.user.js");
        fs.writeFileSync(variant, text, "utf8");
        check("X-4", "副本含 Block1 三件套与合约导出", /reportTaskError/.test(text) && /__JAVMT_T24__/.test(text), "");

        // ---- node --check 必须先过 ----
        const chk = cp.spawnSync(process.execPath, ["--check", variant], { encoding: "utf8" });
        check("X-5", "副本 node --check exit 0", chk.status === 0, "exit=" + chk.status + " " + String(chk.stderr || "").slice(0, 200));
        if (chk.status !== 0) fatal("副本语法检查失败", "后面全是假证据，停止");

        // ---- detect 门：READY=1，0 FAIL / 0 SKIP ----
        section("detect 门（JAVMT_T24_READY=1，副本）");
        const detectEnv = { JAV_MULTITAG_SRC: variant, JAVMT_T24_READY: "1" };
        const dReady = runNode(path.join(REPO, "tests", "verify_phase1_detect.js"), detectEnv);
        console.log("  exit=" + dReady.code + " :: " + summary(dReady.out));
        const failMatches = dReady.out.match(/失败：(\d+)\s*项/g) || [];
        const skipMatches = dReady.out.match(/跳过：(\d+)\s*项/g) || [];
        const lastFail = failMatches.length ? Number(failMatches[failMatches.length - 1].match(/(\d+)/)[1]) : -1;
        const lastSkip = skipMatches.length ? Number(skipMatches[skipMatches.length - 1].match(/(\d+)/)[1]) : -1;
        check("D-1", "detect READY=1 副本 0 FAIL", dReady.code === 0 && lastFail === 0, "exit=" + dReady.code + " 失败=" + lastFail);
        check("D-2", "detect READY=1 副本 0 SKIP", lastSkip === 0, "跳过=" + lastSkip);
        if (lastFail > 0) {
            (dReady.out.match(/  \d+\. \[([^\]]+)\]/g) || []).forEach(function (x) { console.log("    " + x); });
        }

        // ---- 其余门：零回归 ----
        section("其余门（副本；env 覆盖或 sandbox 镜像）");
        const envGates = [
            ["verify_phase0_timing.js", { JAV_MULTITAG_SRC: variant }, "exit0"],
            ["verify_phase0_plugin_gates.js", { JAVMT_SRC: variant }, "exit0"],
            ["verify_phase1_block.js", { JAV_MULTITAG_SRC: variant }, "exit0"],
            ["verify_phase1_sixstate_order.js", { JAVMT_SRC: variant }, "exit0"],
            ["verify_phase1_sixstate_styles.js", { JAVMT_SRC: variant }, "exit0"],
            ["verify_storage_migration.js", {}, "exit0"]
        ];
        const mirrorScripts = ["verify_phase0_framework.js", "verify_storage_migration.js", "verify_api_surface.js"];
        const sb = mirrorSandbox(dir, variant, mirrorScripts);
        envGates.forEach(function (g, i) {
            const script = path.join(REPO, "tests", g[0]);
            const r = runNode(script, g[1], REPO);
            console.log("  " + g[0] + " exit=" + r.code + " :: " + summary(r.out));
            if (r.code !== 0) {
                r.out.split(/\r?\n/).filter(function (l) { return /\[FAIL\]|失败明细|^\s*\d+\.\s/.test(l); })
                    .slice(0, 12).forEach(function (l) { console.log("      " + l.trim()); });
            }
            check("G-" + (i + 1), g[0] + " exit 0", r.code === 0, summary(r.out));
        });

        // ---- G-7：api_surface「插入前后逐项一致」不变式（080）----
        // 原期望（t55 写成 /FAIL：2/，名「仍为 2 FAIL，无新增回归」）：当时 src 上
        //   api.sixState 声明有实现无（B1-MISS）+ C2 九符号不可达 = 2 FAIL，副本未挂
        //   api.errors，故维持 2 FAIL 视为零回归。
        // 过期原因（并行施工改了 src，与预演台无关）：
        //   ① ui-eng 按 065 D2 在 src 补了 sixState: Z19_SIX_STATE_API → 上述 2 FAIL 消失；
        //   ② reviewer2 t59 把 api.duplicate 从 planned 提升为正式声明 → 新增 1 条 B1-MISS。
        //   净结果 PASS 21 / FAIL 1 / SKIP 4，钉具体条数的 /FAIL：2/ 必然误报。
        // 新判据（不变式，更稳）：同一脚本同一次运行里，先对「未插入的基线 src」跑
        //   api_surface 取快照，再对「插入后的副本」跑一次，四计数全等且 FAIL 条目文本
        //   集合全等才算一致。无论团队把基线改成 0 FAIL 还是 3 FAIL，只要 Z24 块没
        //   引入新出口欠账，G-7 恒绿；一旦插入块多出 api.foo 之类未声明出口即红。
        //   这正是预演台该断言的东西——「插入前后行为无差异」，不是「未来某时刻的绝对条数」。
        //   该原则对 z15/z17 预演台同样适用（z15 已由 jellyfin-eng 按同原则修 t60）。
        section("api_surface G-7：插入前后不变式（080）");
        const apiScript = path.join(REPO, "tests", "verify_api_surface.js");
        const apiBaseRun = runNode(apiScript, { JAVMT_SRC: SRC_REAL });
        const apiVariantRun = runNode(apiScript, { JAVMT_SRC: variant });
        const snapBase = apiSurfaceSnapshot(apiBaseRun.out);
        const snapVariant = apiSurfaceSnapshot(apiVariantRun.out);
        console.log("  基线(真 src 未插入) exit=" + apiBaseRun.code + " :: " + fmtSnapshot(snapBase));
        console.log("  副本(插入 Z24)     exit=" + apiVariantRun.code + " :: " + fmtSnapshot(snapVariant));
        const sameCounts = snapBase && snapVariant &&
            snapBase.pass === snapVariant.pass && snapBase.fail === snapVariant.fail &&
            snapBase.skip === snapVariant.skip && snapBase.warn === snapVariant.warn;
        const sameFailSet = snapBase && snapVariant &&
            snapBase.failItems.join("\n") === snapVariant.failItems.join("\n");
        check("G-7", "api_surface 插入前后逐项一致（四计数全等 + FAIL 条目集合全等）",
            !!(sameCounts && sameFailSet),
            "基线=[" + fmtSnapshot(snapBase) + "] 副本=[" + fmtSnapshot(snapVariant) + "]");
        const sbFramework = runNode(path.join(sb, "JAV-MultiTag", "tests", "verify_phase0_framework.js"), {}, path.join(sb, "JAV-MultiTag"));
        console.log("  verify_phase0_framework.js(sandbox) exit=" + sbFramework.code + " :: " + summary(sbFramework.out));
        check("G-FW", "framework 91 断言 sandbox 镜像 exit 0", sbFramework.code === 0, summary(sbFramework.out));

        // ---- api.errors 若挂载，需要在 api_surface DECLARED 追加的声明 ----
        section("api_surface 声明清单检查（不改 reviewer2 的脚本）");
        const apiSrc = fs.readFileSync(path.join(REPO, "tests", "verify_api_surface.js"), "utf8");
        check("A-1", "api_surface 清单未声明 api.errors（本预演未挂 api.errors，故不需改脚本）",
            !/path:\s*["']api\.errors["']/.test(apiSrc), "若后续 t12 挂 api.errors 必须追加声明");

        // ---- X8 红线复核：真实 src 一字未改 ----
        section("红线复核");
        const after = fs.readFileSync(SRC_REAL, "utf8");
        check("X-8", "真实 src 字节数/mtime/全文未变",
            fs.statSync(SRC_REAL).size === baseline.srcBytes &&
            fs.statSync(SRC_REAL).mtimeMs === baseline.srcMtimeMs &&
            after === baseline.srcText, "size " + baseline.srcBytes + "→" + fs.statSync(SRC_REAL).size);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
        console.log("\n临时目录已清理：" + dir);
    }

    console.log("\n== 结果 ==");
    console.log("通过：" + pass + " 项；失败：" + failures.length + " 项");
    if (failures.length) {
        failures.forEach(function (f, i) { console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? " -> " + f.detail : "")); });
        process.exit(1);
    }
    process.exit(0);
}

main();
