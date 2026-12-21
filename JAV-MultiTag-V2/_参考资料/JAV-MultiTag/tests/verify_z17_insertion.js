#!/usr/bin/env node
/**
 * verify_z17_insertion.js —— Z17「预演落地台」：把 046 的四站 defineAdapter 块
 * 真正插进一份 src **副本**，然后证明 Phase 2 门禁由 5 红转 0 红、其余门零回归。
 *
 * 为什么要有这个脚本（而不是继续用 046 §6 的 `new Function` 自检）：
 *   046 §6 证明的是「声明对象能被 defineAdapter 构造出来」；
 *   它没有证明「这四个块能嵌进**当前这份** src 并让门禁转绿」——
 *   区插入位置、区号是否被占、bootstrap 装配顺序、以及别的门里
 *   「Phase 0 恰好两站」的硬编码断言，都只有在真实文件上插一次才会暴露。
 *   本脚本就是那次「先替 t16 摔一遍」。
 *
 * 红线（本脚本绝不越过）：
 *   真实 `src/JAV-MultiTag.user.js` **一个字节都不写**。所有改动作都发生在
 *   `os.tmpdir()` 下的副本里；脚本结束时删除临时目录。真实 src 只在开头读一次。
 *
 * 零第三方依赖：只用 node 内置 `fs` / `path` / `os` / `child_process.spawnSync`。
 *
 * 用法：
 *   node tests/verify_z17_insertion.js            # 全量（约 15~25 个 node 子进程）
 *   node tests/verify_z17_insertion.js --keep      # 保留临时目录，便于人工复核
 *   node tests/verify_z17_insertion.js --quiet     # 只打印汇总与失败明细
 *   环境变量：
 *     JAVMT_046=<abs>     指定 046 文档（默认 notes/V0.01/046-…）
 *     JAVMT_SRC_SRC=<abs> 指定真实 src 路径（默认 src/JAV-MultiTag.user.js）
 *
 * 返回码：0 = 全部断言通过；1 = 有 FAIL；2 = 前置失败（块抽取锚点失效 / 副本语法不过）
 *
 * 能力边界（t98/110 明写）：
 *   本门只覆盖「四站块能否从 046 现抽并一次落地」「已落地/未落地两态下相关门是否全绿」，
 *   以及「四站声明缺失/部分注册能被语义版门禁抓住」（不变式负对照）。
 *   **不覆盖实机注入与真实浏览器行为**——那是 t16/t30 真机回归的事。
 *
 * 断言分组（编号与 066 报告 §3 表一一对应；X4/X6/X7 的过期期望已改不变式，见 110）：
 *   X1  046 块抽取：4 块、id 集合、函数名集合、行数（两模式都跑，与落地态无关的能力自证）
 *   X2  插入几何：Z17 标记就位、恒在 Z13 之前、Z13 仍是最后一段、块序保持（仅未落地）
 *   X3  语法：两个副本都过 node --check（不过则后续全是假证据，直接 exit 2）（仅未落地）
 *   X4  Phase 2 门转绿：blocks-only 副本 + JAVMT_T30_READY=1 → FAIL=0，G5-1..5 全 PASS（仅未落地）
 *   X5  零回归：其余门在 blocks-only 副本上全 exit 0（仅未落地）
 *   X6  注册不破坏 phase2 + 不变式：部分注册时 t88 语义版四站在册报 FAIL（两模式共用）
 *   X7  三态边界：全删四站注册 → WARN 不算 FAIL；只删两站 → FAIL（两模式共用）
 *   X8  清理：临时目录已删除（--keep 时跳过）
 *       —— 原 X8-4「真 src 内不含四站 id」已删：其守的「本门没偷偷写回真 src」
 *          已由 X8-1/2/3（字节/mtime/全文三不变）完整覆盖，且判据与 t16 合法落地态冲突。
 *
 * 两种模式：isZ17Landed() 判四工厂函数是否齐全（**不含 [Z17] 区标记**——它是被测对象，
 *   进判据会让「删区标记」坏态被本门自插一份掩盖 = 放水）。已落地→runLandedMode 直接
 *   复核真 src；未落地→原插入预演。两模式都 exit 0。
 */

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

// ==========================================================================
// 0. 路径与环境
// ==========================================================================

const ROOT = path.join(__dirname, "..");
const REPO = path.join(ROOT, "..");

const SRC_REAL = process.env.JAVMT_SRC_SRC
    ? path.resolve(process.env.JAVMT_SRC_SRC)
    : path.join(ROOT, "src", "JAV-MultiTag.user.js");

const DOC_046 = process.env.JAVMT_046
    ? path.resolve(process.env.JAVMT_046)
    : path.join(ROOT, "notes", "V0.01", "046-V0.01版本-实施方-T30prep3四站适配器Z17可粘贴代码块.md");

// 046 里四个块应得的适配器 id（顺序 = 文档顺序 = 期望插入顺序）
const EXPECT_IDS = ["onejav", "avbase", "fc2db", "fc2cmadb"];
const EXPECT_FNS = ["createOnejavAdapter", "createAvbaseAdapter", "createFc2dbAdapter", "createFc2cmadbAdapter"];

const ARGV = process.argv.slice(2);
const KEEP = ARGV.indexOf("--keep") !== -1;
const QUIET = ARGV.indexOf("--quiet") !== -1;

// 已知的「Phase 0 恰好两站」断言：接入第三站起必然变红，属**断言口径**而非源码缺陷。
// X6 用它做精确匹配（必须是这 4 条、不多不少），X7 用它做软放开。
const TWO_SITE_ASSERTS = ["两站适配器均已注册", "注册顺序 = javdb, javbus", "P4-1", "P4-2"];

// ==========================================================================
// 1. 断言累加器（失败必须打印「期望 X，实际 Y」）
// ==========================================================================

let pass = 0;
let skipCount = 0;
const failures = [];
const skips = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (Array.isArray(v)) return JSON.stringify(v);
    if (typeof v === "object") {
        try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
}

function section(title) {
    if (!QUIET) console.log("\n" + title);
}

function say(line) {
    if (!QUIET) console.log(line);
}

function check(id, name, cond, detail) {
    if (cond) {
        pass++;
        say("  [PASS] " + id + " " + name);
    } else {
        failures.push({ id: id, name: name, detail: detail });
        console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : ""));
    }
    return !!cond;
}

function eq(id, name, actual, expected) {
    return check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}

function skip(id, name, reason) {
    skipCount++;
    skips.push({ id: id, name: name, reason: reason });
    say("  [SKIP] " + id + " " + name + "  -> " + reason);
}

/** 前置失败：直接终结，避免后续拿残缺副本产出「假绿」。 */
function fatal(title, detail) {
    console.log("\n[FATAL] " + title);
    if (detail) console.log("        " + detail);
    console.log("\n返回码 2：前置失败，后续断言不执行（不做「用坏样本证明门绿」的事）。");
    process.exit(2);
}

// ==========================================================================
// 2. 从 046 按标记抽取四个块（禁止硬编码复制，否则脚本与文档必然漂移）
// ==========================================================================

/**
 * 抽取 ```js 围栏块。锚点 = 行首 ```js 开栏 + 行首 ``` 闭栏。
 * @param {string} text
 * @returns {Array<{openLine:number, closeLine:number, lines:Array<string>, text:string}>}
 */
function extractFencedJsBlocks(text) {
    const lines = text.split(/\r?\n/);
    const blocks = [];
    let open = -1;
    let buf = null;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (open < 0) {
            if (/^```js\s*$/.test(line)) {
                open = i;              // 0-based 开栏行
                buf = [];
            }
            continue;
        }
        if (/^```\s*$/.test(line)) {
            blocks.push({
                openLine: open + 1,           // 报错用 1-based
                closeLine: i + 1,
                lines: buf.slice(),
                text: buf.join("\n")
            });
            open = -1;
            buf = null;
            continue;
        }
        buf.push(line);
    }
    if (open >= 0) {
        fatal("046 块抽取锚点失效：存在未闭合的 ```js 围栏",
            "开栏行 " + (open + 1) + " 之后找不到行首 ``` 闭栏。请检查 046 是否被改动。");
    }
    return blocks;
}

function parseAdapterMeta(blockText) {
    const idMatch = blockText.match(/id\s*:\s*["']([A-Za-z0-9_]+)["']/);
    const fnMatch = blockText.match(/function\s+(create[A-Za-z0-9_]*Adapter)\s*\(/);
    return {
        id: idMatch ? idMatch[1] : null,
        fn: fnMatch ? fnMatch[1] : null
    };
}

// ==========================================================================
// 3. src 区标记与插入位置
// ==========================================================================

const ZONE_RE = /^[ \t]*\/\/ ==== \[(Z\d+)\]/;

function scanZones(text) {
    const lines = text.split(/\r?\n/);
    const zones = [];
    lines.forEach(function (line, idx) {
        const m = line.match(ZONE_RE);
        if (m) zones.push({ id: m[1], index: idx, lineNo: idx + 1 });
    });
    return zones;
}

/**
 * 计算插入行的 0-based 下标：`[Z13]` 区标记之前，且回退跨过它上方的分隔线，
 * 使 Z17 自带的分隔线紧贴 Z13 的分隔线（不产生双空分隔）。
 * 依据 019 §2.1：Z14 及以后一律插在 `[Z13]` 标记之前，Z13 恒为最后一段。
 */
function computeInsertIndex(lines, zones) {
    const z13 = zones.filter(function (z) { return z.id === "Z13"; })[0];
    if (!z13) fatal("真实 src 里找不到 [Z13] 区标记", "已扫到区：" + fmt(zones.map(function (z) { return z.id; })));
    let ins = z13.index;
    while (ins > 0 && /^[ \t]*\/\/ =+\s*$/.test(lines[ins - 1])) ins--;
    return { index: ins, z13: z13 };
}

function buildRegion(blocks) {
    const header = [
        "    // ==========================================================================",
        "    // ==== [Z17] 新增站点适配器区 —— 归属：framework-eng + 各站接入者（Phase 2）",
        "    // 说明：每站一个 createXxxAdapter()，只做声明式契约定义，不含取数实现。",
        "    //       位置规则见 019 §2.1：Z14 及以后一律插在 [Z13] 之前，Z13 恒为最后一段。",
        "    //       本区由 046 的四块组成（t16 落地时按 066 §4 清单插入）。",
        "    // ==========================================================================",
        ""
    ];
    const body = [];
    blocks.forEach(function (b) {
        b.lines.forEach(function (l) { body.push(l); });
        body.push("");
    });
    return header.concat(body).join("\n");
}

// ==========================================================================
// 4. 造副本
// ==========================================================================

/**
 * @param {string} dir           目标目录
 * @param {string} srcText       已插入 Z17 的源码全文
 * @param {boolean} register     true = 额外在 bootstrap 里注册四站（模拟 t16 完整接入）
 */
function writeVariant(dir, srcText, register) {
    fs.mkdirSync(path.join(dir, "src"), { recursive: true });
    let text = srcText;
    if (register) {
        const anchor = "        registerSiteAdapter(createJavbusAdapter());";
        if (text.indexOf(anchor) < 0) {
            fatal("bootstrap 装配锚点失效：找不到 " + fmt(anchor),
                "t16 若已改写 Z13 的注册调用，请同步更新本脚本的装配锚点。");
        }
        const add = anchor + "\n" +
            "        registerSiteAdapter(createOnejavAdapter());\n" +
            "        registerSiteAdapter(createAvbaseAdapter());\n" +
            "        registerSiteAdapter(createFc2dbAdapter());\n" +
            "        registerSiteAdapter(createFc2cmadbAdapter());";
        text = text.replace(anchor, add);
    }
    const file = path.join(dir, "src", "JAV-MultiTag.user.js");
    fs.writeFileSync(file, text, "utf8");
    return file;
}

/** 沙箱镜像：给只认 `__dirname/../src` 的门（framework / storage）用。 */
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

// ==========================================================================
// 5. 子进程跑门
// ==========================================================================

/**
 * @param {string} script  要跑的脚本绝对路径
 * @param {object} env     追加的环境变量
 * @param {string} cwd
 * @returns {{code:number, out:string}}
 */
function runNode(script, env, cwd) {
    const e = Object.assign({}, process.env);
    // 清掉外部可能带的 gate / 重定向，保证每次跑的是本脚本显式给的
    ["JAV_MULTITAG_SRC", "JAVMT_SRC", "JAVMT_046", "JAVMT_SRC_SRC",
        "JAVMT_T30_READY", "JAVMT_T20_READY", "JAVMT_T23_READY"].forEach(function (k) {
            delete e[k];
        });
    Object.assign(e, env || {});
    const r = spawnSync(process.execPath, [script], {
        cwd: cwd || REPO,
        env: e,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024
    });
    const out = String(r.stdout || "") + String(r.stderr || "");
    return { code: r.status === null ? 124 : r.status, out: out };
}

/** 从门输出里抠出失败项 id（形如 ` 1. [X-1] 名称 -> 明细` 或 ` - P4-1 名称 -> 明细`）。 */
function parseFailureIds(out) {
    const ids = [];
    const lines = out.split(/\r?\n/);
    lines.forEach(function (line) {
        const m1 = line.match(/^\s*\d+\.\s*\[([^\]]+)\]/);          // 1. [G5-1] …
        if (m1) { ids.push(m1[1].trim()); return; }
        const m2 = line.match(/^\s*[-*]\s*([A-Za-z][A-Za-z0-9-]*)\s+/); // - P4-1 …
        if (m2) { ids.push(m2[1].trim()); return; }
        const m3 = line.match(/^\s*\d+\.\s*(.+?)\s+->/);              // 1. 两站适配器均已注册  ->
        if (m3) { ids.push(m3[1].trim()); return; }
    });
    return ids;
}

function lastSummary(out) {
    // 各门汇总行格式不一：统一只挑「带计数的汇总行」，避免抓到 "== 结果 ==" 这种标题行
    const lines = out.split(/\r?\n/).filter(function (l) {
        if (!/通过：|断言总数=|结果：|PASS：/.test(l)) return false;
        return /\d/.test(l);
    });
    return lines.length ? lines[lines.length - 1].trim() : "<无汇总行>";
}

// ==========================================================================
// 5b. t98/110：已落地判定 + 不变式负对照构造
// ==========================================================================

/** 统一汇总出口：两种模式共用，保证「通过/失败/跳过」计数与退出码口径一致。 */
function finish(modeLabel) {
    console.log("\n== 结果（" + (modeLabel || "全量") + "） ==");
    console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skipCount + " 项");
    console.log("真实 src：" + SRC_REAL + "（未改动）");
    console.log("046：" + DOC_046);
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
    console.log("\n全部断言通过（" + modeLabel + "）。");
    process.exit(0);
}

/**
 * isZ17Landed —— 判据只取「定义性符号」：四个适配器工厂函数名。
 *
 * 故意不含 [Z17] 区标记：区标记正是本门要抓的回归对象之一（丢了区标记 = 坏态、
 * 出现两份区标记 = 坏态）。若判据包含它，删掉区标记后本门会翻回「插入模式」、
 * 靠自己插一份把门弄绿——等于把防线放水。同 t90 修 z15 时 captain 立的规矩：
 * 判据不能包含被测对象本身。
 */
function isZ17Landed(srcText) {
    return EXPECT_FNS.every(function (fn) {
        return new RegExp("function\\s+" + fn + "\\s*\\(").test(srcText);
    });
}

/**
 * 删掉四个适配器定义块（含 `id: "xxx"` 声明）——X4 不变式的变异体。
 * 边界用「缩进」判定：函数声明固定 4 空格缩进，其闭合 `}` 也是恰好 4 空格；
 * 内部块 ≥8 空格。这样删的是完整顶层函数声明，输出必然语法合法（不用花括号
 * 计数——注释/字符串/正则里的花括号会污染计数，导致删出半截函数）。
 */
function deleteAdapterBodies(text) {
    const lines = text.split(/\r?\n/);
    const out = [];
    let i = 0;
    let removed = 0;
    while (i < lines.length) {
        const m = lines[i].match(/^(\s*)function\s+(create(?:Onejav|Avbase|Fc2db|Fc2cmadb)Adapter)\s*\(/);
        if (m) {
            const indent = m[1];
            const closeRe = new RegExp("^" + indent + "\\}\\s*$");
            let j = i + 1;
            while (j < lines.length && !closeRe.test(lines[j])) j++;
            i = j + 1; // 跳过闭合行；若找不到则 j=lines.length，i 越界自然结束
            removed++;
            continue;
        }
        out.push(lines[i]);
        i++;
    }
    return { text: out.join("\n"), removed: removed };
}

/** 只保留 keep 列表里的 Phase 2 站点注册行（其余四站注册行删掉）——X6/X7 变异体。 */
function pruneRegistrations(text, keep) {
    const lines = text.split(/\r?\n/);
    const out = [];
    let removed = 0;
    const ids = ["Onejav", "Avbase", "Fc2db", "Fc2cmadb"];
    lines.forEach(function (line) {
        const m = line.match(/^\s*registerSiteAdapter\(create(Onejav|Avbase|Fc2db|Fc2cmadb)Adapter\(\)\);/);
        if (m) {
            const id = m[1].charAt(0).toLowerCase() + m[1].slice(1);
            if (keep.indexOf(id) === -1) { removed++; return; }
        }
        out.push(line);
    });
    return { text: out.join("\n"), removed: removed };
}

/**
 * 门输出里的失败行：只取正文中带 `[FAIL]` 的行，**不取末尾「失败明细」的编号重复行**
 * （那条是同一条失败的二次打印，计入会翻倍——G5 5 条会被数成 8 条）。
 */
function gateFailLines(out) {
    return out.split(/\r?\n/).filter(function (l) {
        return /\[FAIL\]/.test(l) && !/^\s*\d+\.\s*\[/.test(l);
    }).map(function (l) { return l.trim(); });
}

/** 判定一条红证据是不是「断言变红」而非「解析崩溃」：必须同时有计数汇总行。 */
function hasSummary(out) {
    return /通过：\d+\s*项；失败：\d+\s*项/.test(out) || /PASS：\d+\s+FAIL：\d+/.test(out)
        || /断言总数=\d+\s+PASS=\d+\s+FAIL=\d+/.test(out);
}

function writeTextFile(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, "utf8");
    return file;
}

/**
 * 不变式组（两种模式共用）：
 *   X4 —— 删掉四个适配器定义后 phase2 门必须红出 G5-1..G5-5（exit 1）。
 *         这守的是「四站声明缺失必须被抓住」，不再依赖真 src 处于未落地态。
 *   X6 —— 只留两站注册（部分注册）后 P4-2b / Phase 2 四站在册必须是 t88 语义版 FAIL。
 *   X7 —— 三态边界：全删四站注册 → WARN 不算 FAIL；只删两站 → FAIL（不是 WARN、不是 PASS）。
 */
function runInvariantGroup(baseText, tmp, prefix) {
    section(prefix + " 不变式负对照（删适配器 / 部分注册；证明断言非摆设）");
    const p2Gate = path.join(__dirname, "verify_phase2_adapters.js");
    const pgGate = path.join(__dirname, "verify_phase0_plugin_gates.js");
    const fwName = "verify_phase0_framework.js";

    // ---- X4：删四个定义块 → phase2 G5 全红 -------------------------------
    const del = deleteAdapterBodies(baseText);
    eq(prefix + "X4-a", "变异落地：删掉 4 个适配器定义块", del.removed, 4);
    const delFile = writeTextFile(path.join(tmp, "inv-del4", "src", "JAV-MultiTag.user.js"), del.text);
    const delChk = spawnSync(process.execPath, ["--check", delFile], { encoding: "utf8" });
    eq(prefix + "X4-b", "删块副本 node --check exit 0（非语法崩溃）", delChk.status, 0);
    const p2Del = runNode(p2Gate, { JAVMT_T30_READY: "1", JAV_MULTITAG_SRC: delFile });
    const p2DelFails = gateFailLines(p2Del.out).filter(function (l) { return /G5-\d/.test(l); });
    check(prefix + "X4-1", "删四块副本 phase2 红条目数 = 5", p2DelFails.length === 5,
        "实际 " + p2DelFails.length + " 条：" + fmt(p2DelFails.map(function (l) { return (l.match(/G5-\d/) || [""])[0]; })));
    check(prefix + "X4-2", "红条目 id 含 G5-1..G5-5",
        ["G5-1", "G5-2", "G5-3", "G5-4", "G5-5"].every(function (id) {
            return new RegExp("\\[FAIL\\]\\s*" + id + "\\b").test(p2Del.out);
        }), "汇总：" + lastSummary(p2Del.out));
    eq(prefix + "X4-3", "删四块副本 phase2 exit 1", p2Del.code, 1);
    check(prefix + "X4-c", "X4 红是断言变红（有计数汇总行，非崩溃）", hasSummary(p2Del.out),
        "汇总：" + lastSummary(p2Del.out));

    // ---- X6/X7：部分注册（只留 javdb+javbus+两站）与全删 -----------------
    const two = pruneRegistrations(baseText, ["onejav", "avbase"]); // 只留两站 Phase2 → 缺 fc2db/fc2cmadb
    eq(prefix + "X6-a", "变异落地：部分注册删掉 2 条 Phase2 注册行", two.removed, 2);
    const twoFile = writeTextFile(path.join(tmp, "inv-two", "src", "JAV-MultiTag.user.js"), two.text);
    const twoChk = spawnSync(process.execPath, ["--check", twoFile], { encoding: "utf8" });
    eq(prefix + "X6-b", "部分注册副本 node --check exit 0", twoChk.status, 0);

    const pgTwo = runNode(pgGate, { JAVMT_SRC: twoFile });
    const pgTwoFail = gateFailLines(pgTwo.out).filter(function (l) { return /P4-2b/.test(l); });
    eq(prefix + "X6-2", "plugin_gates 部分注册 → P4-2b 恰好 1 条 FAIL", pgTwoFail.length, 1);
    check(prefix + "X6-3", "P4-2b FAIL 文案为 t88 语义版（缺站名，非旧 P4-1/P4-2）",
        pgTwo.out.indexOf("已注册部分 Phase 2 站点但缺") >= 0, "实际红：" + fmt(pgTwoFail));
    check(prefix + "X6-d", "X6 红是断言变红（有计数汇总行）", hasSummary(pgTwo.out), lastSummary(pgTwo.out));

    const sbTwo = mirrorSandbox(path.join(tmp, "inv-two"), twoFile, [fwName]);
    const fwTwo = runNode(path.join(sbTwo, "JAV-MultiTag", "tests", fwName), {}, sbTwo);
    const fwTwoFail = gateFailLines(fwTwo.out).filter(function (l) { return /Phase 2 四站在册/.test(l); });
    eq(prefix + "X6-4", "framework 部分注册 → 四站在册 FAIL 至少 1 条", fwTwoFail.length >= 1, true);
    check(prefix + "X6-5", "framework FAIL 文案为 t88 语义版（缺站名）",
        fwTwo.out.indexOf("Phase 2 四站在册") >= 0 && fwTwo.out.indexOf("缺 fc2db") >= 0,
        "实际红：" + fmt(fwTwoFail));
    const regAllRed = pgTwoFail.concat(fwTwoFail);
    check(prefix + "X6-6", "部分注册红集 = plugin_gates P4-2b + framework 四站在册（各 1 条正文 FAIL）",
        pgTwoFail.length === 1 && fwTwoFail.length >= 1 && regAllRed.every(function (l) {
            return /P4-2b/.test(l) || /Phase 2 四站在册/.test(l);
        }), "实际：" + fmt(regAllRed));

    // X7：三态边界
    check(prefix + "X7-1", "部分注册 P4-2b 报 FAIL（不是 WARN、不是 PASS）",
        /\[FAIL\] P4-2b/.test(pgTwo.out), lastSummary(pgTwo.out));
    eq(prefix + "X7-3", "部分注册副本 plugin_gates exit 1", pgTwo.code, 1);
    eq(prefix + "X7-4", "部分注册副本 framework exit 1", fwTwo.code, 1);

    const none = pruneRegistrations(baseText, []); // 四站全删 → WARN 分支
    eq(prefix + "X7-a", "变异落地：全删 4 条 Phase2 注册行", none.removed, 4);
    const noneFile = writeTextFile(path.join(tmp, "inv-none", "src", "JAV-MultiTag.user.js"), none.text);
    const noneChk = spawnSync(process.execPath, ["--check", noneFile], { encoding: "utf8" });
    eq(prefix + "X7-b", "全删副本 node --check exit 0", noneChk.status, 0);
    const pgNone = runNode(pgGate, { JAVMT_SRC: noneFile });
    check(prefix + "X7-2", "四站全未注册 → P4-2b 报 WARN 且无 FAIL（t88 三态边界）",
        /\[WARN\] P4-2b/.test(pgNone.out) && !/\[FAIL\] P4-2b/.test(pgNone.out),
        "WARN=" + /\[WARN\] P4-2b/.test(pgNone.out) + " FAIL=" + /\[FAIL\] P4-2b/.test(pgNone.out));
    eq(prefix + "X7-c", "WARN 分支不使 plugin_gates 变红（exit 0）", pgNone.code, 0);
}

/** 已落地分支：不插任何东西，直接对真实 src 跑全套门；X1 自证 + 不变式照跑。 */
function runLandedMode(srcText, blocks) {
    console.log("\n== 已落地分支：真 src 含四个适配器定义，跳过插入，直接复核 ==");
    ["X2-1", "X2-2", "X2-3", "X2-4", "X2-5", "X2-6", "X2-7", "X2-8",
        "X3-1", "X3-2", "X4-4", "X4-5", "X4-6", "X4-7", "X4-8",
        "X6-1", "X7-3", "X7-4"].forEach(function (id) {
            skip(id, "插入态专用断言", "isZ17Landed()=true：四站已在真 src，不再造插入副本");
        });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z17landed_"));
    say("  临时目录：" + tmp);

    const realChk = spawnSync(process.execPath, ["--check", SRC_REAL], { encoding: "utf8" });
    eq("L-0", "真实 src node --check exit 0", realChk.status, 0);

    const gates = [
        { id: "L-1", name: "verify_phase0_timing.js", script: "verify_phase0_timing.js", env: { JAV_MULTITAG_SRC: SRC_REAL } },
        { id: "L-2", name: "verify_phase0_plugin_gates.js", script: "verify_phase0_plugin_gates.js", env: { JAVMT_SRC: SRC_REAL } },
        { id: "L-3", name: "verify_phase2_adapters.js (ARMED)", script: "verify_phase2_adapters.js", env: { JAVMT_T30_READY: "1", JAV_MULTITAG_SRC: SRC_REAL } },
        { id: "L-4", name: "verify_api_surface.js", script: "verify_api_surface.js", env: { JAVMT_SRC: SRC_REAL } },
        { id: "L-5", name: "verify_cold_start.js", script: "verify_cold_start.js", env: { JAVMT_SRC: SRC_REAL } },
        { id: "L-6", name: "verify_phase1_sixstate_order.js (ARMED)", script: "verify_phase1_sixstate_order.js", env: { JAVMT_SRC: SRC_REAL, JAVMT_T23_READY: "1" } },
        { id: "L-7", name: "verify_phase1_sixstate_styles.js (ARMED)", script: "verify_phase1_sixstate_styles.js", env: { JAVMT_SRC: SRC_REAL, JAVMT_T23_READY: "1" } }
    ];
    gates.forEach(function (g) {
        const r = runNode(path.join(__dirname, g.script), g.env);
        eq(g.id, g.name + " exit 0 → " + lastSummary(r.out), r.code, 0);
    });
    const sb = mirrorSandbox(tmp, SRC_REAL, ["verify_phase0_framework.js"]);
    const fw = runNode(path.join(sb, "JAV-MultiTag", "tests", "verify_phase0_framework.js"), {}, sb);
    eq("L-8", "verify_phase0_framework.js（沙箱镜像）exit 0 → " + lastSummary(fw.out), fw.code, 0);

    runInvariantGroup(srcText, tmp, "L-");

    // 红线：跑前跑后真 src 全文不变
    const now = fs.readFileSync(SRC_REAL, "utf8");
    eq("L-X1", "跑门后真实 src 全文未变", now === srcText, true);
    try {
        fs.rmSync(tmp, { recursive: true, force: true });
        check("L-X2", "临时目录已删除", !fs.existsSync(tmp), tmp);
    } catch (e) {
        check("L-X2", "临时目录已删除", false, String(e && e.message));
    }
    finish("已落地");
}

// ==========================================================================
// 6. 主流程
// ==========================================================================

function main() {
    console.log("== Z17 预演落地台（四站代码块 → src 副本 → 门禁转绿）==");
    console.log("真实 src：" + SRC_REAL);
    console.log("046 文档：" + DOC_046);

    // ---- 前置：读真实 src 与 046（只读）----------------------------------
    if (!fs.existsSync(SRC_REAL)) fatal("真实 src 不存在", SRC_REAL);
    if (!fs.existsSync(DOC_046)) fatal("046 文档不存在", DOC_046);

    const srcText = fs.readFileSync(SRC_REAL, "utf8");
    const srcStatBefore = fs.statSync(SRC_REAL);
    const docText = fs.readFileSync(DOC_046, "utf8");

    // ---- X1 块抽取 -------------------------------------------------------
    section("X1 046 块抽取（锚点 = 行首 ```js 围栏，禁硬编码复制）");
    const allBlocks = extractFencedJsBlocks(docText);
    const blocks = allBlocks.filter(function (b) {
        const meta = parseAdapterMeta(b.text);
        return EXPECT_IDS.indexOf(meta.id) !== -1;
    });
    eq("X1-1", "046 内可抽取的 ```js 围栏块总数 >= 4", allBlocks.length >= 4, true);
    eq("X1-2", "含适配器声明 id 的块数 = 4", blocks.length, 4);

    const metas = blocks.map(function (b) { return parseAdapterMeta(b.text); });
    eq("X1-3", "四块 id 顺序 = " + fmt(EXPECT_IDS),
        JSON.stringify(metas.map(function (m) { return m.id; })), JSON.stringify(EXPECT_IDS));
    eq("X1-4", "四块函数名顺序 = " + fmt(EXPECT_FNS),
        JSON.stringify(metas.map(function (m) { return m.fn; })), JSON.stringify(EXPECT_FNS));

    let blockLines = 0;
    blocks.forEach(function (b) { blockLines += b.lines.length; });
    check("X1-5", "四块合计行数 > 300（046 记录的 387 行量级）", blockLines > 300,
        "实际 " + blockLines + " 行；逐块 " + fmt(blocks.map(function (b) { return b.lines.length; })));
    eq("X1-6", "每块都能读出 id 与函数名（无 null）",
        metas.every(function (m) { return !!m.id && !!m.fn; }), true);

    if (blocks.length !== 4) {
        fatal("抽取到的适配器块数不是 4", "实际 " + blocks.length + " 块，id = " + fmt(metas.map(function (m) { return m.id; })));
    }

    // ---- t98/110 已落地判定 ----------------------------------------------
    // 判据只取四个工厂函数名，绝不含 [Z17] 区标记（被测对象本身不能进判据）。
    const landed = isZ17Landed(srcText);
    say("  落地态判定：" + (landed
        ? "已落地（四个工厂函数齐全 → 跳过插入，直接复核全门）"
        : "未落地（走原插入预演分支）"));
    if (landed) {
        runLandedMode(srcText, blocks);
        return; // runLandedMode 内 finish() 已 process.exit，此处仅为显式收口
    }

    // ---- X2 插入几何 -----------------------------------------------------
    section("X2 插入几何（019 §2.1：Z17 插在 [Z13] 之前，Z13 恒为最后一段）");
    const srcLines = srcText.split(/\r?\n/);
    const zonesBefore = scanZones(srcText);
    const ins = computeInsertIndex(srcLines, zonesBefore);

    say("  真实 src：" + srcLines.length + " 行；区标记 " + zonesBefore.length + " 个，末位 = " +
        (zonesBefore.length ? zonesBefore[zonesBefore.length - 1].id : "<无>"));
    say("  插入点：第 " + (ins.index + 1) + " 行之前（该行 = " + fmt(srcLines[ins.index].trim()) + "）");

    const region = buildRegion(blocks);
    const patched = srcLines.slice(0, ins.index).join("\n") + "\n" + region + "\n" + srcLines.slice(ins.index).join("\n");
    const patchedLines = patched.split(/\r?\n/);
    const zonesAfter = scanZones(patched);

    eq("X2-1", "真实 src 末位区标记 = Z13（前提核实）",
        zonesBefore.length ? zonesBefore[zonesBefore.length - 1].id : "<无>", "Z13");
    check("X2-2", "插入后出现 [Z17] 区标记",
        zonesAfter.some(function (z) { return z.id === "Z17"; }), "实际区序列：" + fmt(zonesAfter.map(function (z) { return z.id; })));

    const z17 = zonesAfter.filter(function (z) { return z.id === "Z17"; })[0];
    const z13After = zonesAfter.filter(function (z) { return z.id === "Z13"; })[0];
    check("X2-3", "Z17 位于 Z13 之前（0-based " + (z17 ? z17.index : "?") + " < " + (z13After ? z13After.index : "?") + "）",
        !!z17 && !!z13After && z17.index < z13After.index, "Z17=" + (z17 && z17.lineNo) + " / Z13=" + (z13After && z13After.lineNo));

    eq("X2-4", "插入后 Z13 仍是最后一段区标记",
        zonesAfter.length ? zonesAfter[zonesAfter.length - 1].id : "<无>", "Z13");
    check("X2-5", "插入后 Z13 之后无任何区标记",
        !!z13After && zonesAfter.every(function (z) { return z.index <= z13After.index; }),
        "Z13 之后的区：" + fmt(zonesAfter.filter(function (z) { return z13After && z.index > z13After.index; }).map(function (z) { return z.id; })));
    eq("X2-6", "插入后区数 = 原区数 + 1", zonesAfter.length, zonesBefore.length + 1);

    // 四块在副本里的相对顺序必须与文档一致（按行号比，不按字符下标——区表是行号）
    const lineOfFn = EXPECT_FNS.map(function (fn) {
        for (let i = 0; i < patchedLines.length; i++) {
            if (patchedLines[i].indexOf("function " + fn) >= 0) return i;
        }
        return -1;
    });
    check("X2-7", "四块在副本中按文档顺序排列（" + fmt(EXPECT_FNS) + "）",
        lineOfFn.every(function (p, i) { return p >= 0 && (i === 0 || p > lineOfFn[i - 1]); }), fmt(lineOfFn));
    check("X2-8", "四块全部落在 Z17 区内（行号位于 Z17 标记之后、Z13 标记之前）",
        !!z17 && !!z13After && lineOfFn.every(function (p) {
            return p > z17.index && p < z13After.index;
        }), "块行号 " + fmt(lineOfFn) + " / Z17=" + (z17 && z17.lineNo) + " / Z13=" + (z13After && z13After.lineNo));

    // ---- 造两个副本 ------------------------------------------------------
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "javmt_z17_"));
    say("  临时目录：" + tmp);

    const srcPatchedFile = writeVariant(tmp, patched, false);
    const srcRegisteredFile = writeVariant(path.join(tmp, "registered"), patched, true);

    // ---- X3 语法 ---------------------------------------------------------
    section("X3 副本语法（node --check；不过则后续全是假证据）");
    const chkA = spawnSync(process.execPath, ["--check", srcPatchedFile], { encoding: "utf8" });
    const chkB = spawnSync(process.execPath, ["--check", srcRegisteredFile], { encoding: "utf8" });
    eq("X3-1", "blocks-only 副本 node --check exit 0", chkA.status, 0);
    eq("X3-2", "registered 副本 node --check exit 0", chkB.status, 0);
    if (chkA.status !== 0 || chkB.status !== 0) {
        console.log("\nnode --check stderr（blocks-only）：\n" + String(chkA.stderr || ""));
        console.log("\nnode --check stderr（registered）：\n" + String(chkB.stderr || ""));
        fatal("副本语法不过，后面的门禁结果不可作为证据", "见上面的语法错误。");
    }

    // ---- X4 Phase 2 门转绿 ----------------------------------------------
    section("X4 Phase 2 门禁转绿（blocks-only 副本 + JAVMT_T30_READY=1）");
    const p2Gate = path.join(__dirname, "verify_phase2_adapters.js");

    // t98/110：X4-1/2/3 原判「真实 src 未落地 → phase2 基线红 G5-1..5」已过期
    //（t16 已合法注册四站）。新判据改由 runInvariantGroup() 的 X4-1/2/3 承担：
    // 在沙箱副本里删掉四个适配器定义块，再断言 phase2 红出 G5-1..5 —— 守住了
    // 「四站声明缺失必须被抓住」这条能力，且不再依赖真 src 处于未落地态。

    // 插入四块后的副本
    const patchedGated = runNode(p2Gate, { JAVMT_T30_READY: "1", JAV_MULTITAG_SRC: srcPatchedFile });
    const patchedIds = parseFailureIds(patchedGated.out);
    say("  blocks-only 副本汇总：" + lastSummary(patchedGated.out));
    eq("X4-4", "blocks-only 副本 + gate：退出码 0", patchedGated.code, 0);
    eq("X4-5", "blocks-only 副本 + gate：失败条目数 = 0", patchedIds.length, 0);
    check("X4-6", "G5-1..G5-5 在副本输出里全部 [PASS]",
        ["G5-1", "G5-2", "G5-3", "G5-4", "G5-5"].every(function (id) {
            return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(patchedGated.out);
        }), "缺：" + fmt(["G5-1", "G5-2", "G5-3", "G5-4", "G5-5"].filter(function (id) {
            return !new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(patchedGated.out);
        })));
    check("X4-7", "G4-5 / G4-6 / G4-7 也由 SKIP 转 PASS（Z17 区内无 Vue 模式、含 data-page 与 X-Inertia）",
        ["G4-5-1", "G4-5-2", "G4-5-3", "G4-5-4", "G4-6", "G4-7"].every(function (id) {
            return new RegExp("\\[PASS\\]\\s*" + id + "\\b").test(patchedGated.out);
        }), "见副本输出 G4 组");
    check("X4-8", "副本输出里 SKIP 数为 0（gate 全武装后不应再有 SKIP）",
        /跳过：0 项/.test(patchedGated.out), lastSummary(patchedGated.out));

    // ---- X5 零回归 -------------------------------------------------------
    section("X5 零回归：其余门在 blocks-only 副本上全 exit 0");
    // env 可重定向的 5 个门原地跑；只认固定路径的 framework / storage 用沙箱镜像跑。
    const envGates = [
        { id: "X5-1", name: "verify_phase0_plugin_gates.js", script: "verify_phase0_plugin_gates.js", env: { JAVMT_SRC: srcPatchedFile } },
        { id: "X5-2", name: "verify_phase0_timing.js", script: "verify_phase0_timing.js", env: { JAV_MULTITAG_SRC: srcPatchedFile } },
        { id: "X5-3", name: "verify_phase1_sixstate_order.js (T23 gate)", script: "verify_phase1_sixstate_order.js", env: { JAVMT_SRC: srcPatchedFile, JAVMT_T23_READY: "1" } },
        { id: "X5-4", name: "verify_phase1_sixstate_styles.js (T23 gate)", script: "verify_phase1_sixstate_styles.js", env: { JAVMT_SRC: srcPatchedFile, JAVMT_T23_READY: "1" } }
    ];
    envGates.forEach(function (g) {
        const r = runNode(path.join(__dirname, g.script), g.env);
        eq(g.id, g.name + " exit 0  → " + lastSummary(r.out), r.code, 0);
        if (r.code !== 0) console.log("      失败明细：\n" + r.out.split(/\r?\n/).filter(function (l) { return /\[FAIL\]|^\s*[-*\d]/.test(l); }).slice(-8).join("\n"));
    });

    const sbDir = mirrorSandbox(tmp, srcPatchedFile,
        ["verify_phase0_framework.js", "verify_storage_migration.js"]);
    const sbTests = path.join(sbDir, "JAV-MultiTag", "tests");

    const fwPatched = runNode(path.join(sbTests, "verify_phase0_framework.js"), {}, sbDir);
    eq("X5-5", "verify_phase0_framework.js（沙箱镜像）exit 0  → " + lastSummary(fwPatched.out), fwPatched.code, 0);

    const stPatched = runNode(path.join(sbTests, "verify_storage_migration.js"), { JAVMT_T20_READY: "1" }, sbDir);
    eq("X5-6", "verify_storage_migration.js（沙箱镜像，T20 gate）exit 0  → " + lastSummary(stPatched.out), stPatched.code, 0);

    // 本组跑完立刻复核一次红线（不等 X8）
    eq("X5-7", "本组 6 个门跑完后，真实 src 全文仍未变", fs.readFileSync(SRC_REAL, "utf8") === srcText, true);

    // ---- X6 注册不破坏 phase2（保留）+ 不变式负对照 -----------------------
    section("X6 注册不破坏 phase2 + 不变式（删定义 / 部分注册；两种模式共用）");
    const regGated = runNode(p2Gate, { JAVMT_T30_READY: "1", JAV_MULTITAG_SRC: srcRegisteredFile });
    eq("X6-1", "registered 副本 + Phase2 gate 仍 exit 0（G5 与注册无关）", regGated.code, 0);

    // t98/110：原 X6-2..6 / X7-1..4 依赖「Phase 0 恰好两站 / P4-1 / P4-2」旧文案，
    // 已被 t88（编号069）语义版四站在册断言推翻，锚点串也已不存在。改由
    // runInvariantGroup() 在沙箱副本内造「删四定义 / 只留两站 / 全删四站」三种变异，
    // 断言语义版 FAIL 与三态边界——守住「四站缺失/部分注册必须被抓住」的能力，
    // 且不再依赖真 src 处于未落地态。baseText 用 registered 变体（同时含四定义与四注册）。
    const registeredText = fs.readFileSync(srcRegisteredFile, "utf8");
    runInvariantGroup(registeredText, tmp, "U-");

    // ---- X8 清理与红线复核 ----------------------------------------------
    section("X8 红线复核与清理");
    const srcStatAfter = fs.statSync(SRC_REAL);
    eq("X8-1", "真实 src 字节数未变", srcStatAfter.size, srcStatBefore.size);
    eq("X8-2", "真实 src mtime 未变（未被写过）",
        srcStatAfter.mtimeMs, srcStatBefore.mtimeMs);
    const srcNow = fs.readFileSync(SRC_REAL, "utf8");
    eq("X8-3", "真实 src 全文未变", srcNow === srcText, true);
    // t98/110：X8-4「真实 src 内仍不含四站 id」已删除。它想守的「本门没偷偷往真 src
    // 写块」已被 X8-1（字节不变）/X8-2（mtime 不变）/X8-3（全文不变）三条完整覆盖；
    // 而它的判据与「t16 已合法落地四站」这个终态永久冲突——留着必然假红。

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
    finish("未落地");
}

main();
