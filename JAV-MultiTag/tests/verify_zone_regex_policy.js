/**
 * verify_zone_regex_policy.js —— 区标记正则口径分类表（089）的机器守卫
 *
 * ## 为什么要有这个脚本
 *
 * src 里除 19 个 `// ==== [Zxx] 名称 —— 归属：…` 正式区标记外，还有**两处追加段**：
 *   - src:L296  `// ==== [Z04 追加] T24 三件套：错误分级 + 内存缓冲 + 去重限流`
 *   - src:L2844 `// ==== [Z04 追加] T24 门禁合约（不新区号，避免 Z14 撞区 / Z24 撞名）`
 * 它们不占区号、不参与区标记计数，物理上分别落在 Z04 内部与 Z24 之后。
 *
 * 于是「区标记正则」在 tests/ 里出现了三种互不兼容的写法，且**三种都是对的**：
 *
 *   类别 A「行为断言需要整段求值」→ **必须**收口追加段
 *       正则含 `(?:\s+追加)?`。若不收口，zoneRegion("Z24") 会吞入 L2844 起的追加段
 *       （内含 TOAST_WINDOW_MS 的导出），但 L297 的定义在 Z04 真区内 → 沙箱求值抛
 *       `ReferenceError: TOAST_WINDOW_MS is not defined`，异常被吃成 1 条 FAIL 后整片
 *       B 段断言再也不执行（086 实测：entry 31→67、hotkey 16→48、toolbox 30→89，
 *       即 127 条行为断言从未跑过一次）。
 *
 *   类别 B「区归属判定」与「区号唯一性判定」→ **必须不收口**
 *       no_dead_wiring 用 zoneOfLine(line) 判「这行属于哪个区」；若收口，`[Z04 追加]`
 *       会被当成独立区，Z04 出现 3 次，归属判错（086 实测 zoneRegion("Z04") 5416→2111
 *       字符，TOAST_WINDOW_MS 定义被挤出）。与 A 类的需求**正好相反**。
 *       phase0_timing 的 A6-2 断言「区号唯一无重复」同理会因 Z04 重复而必红。
 *
 *   类别 C「只找插入点」→ 只认字面 `[Z13]`
 *       z15/z17/z24_insertion 用 `/^[ \t]*\/\/ ==== \[(Z\d+)\]/` 取标记后按
 *       `z.id === "Z13"` 过滤，本就不按区号递增查找，天然兼容追加段。
 *
 * 三者不能统一成一种写法。本脚本把「谁该用哪种」变成断言，谁改动口径就红。
 *
 * ## 用法
 *   node tests/verify_zone_regex_policy.js
 *   JAVMT_TESTS_DIR=<dir> node tests/verify_zone_regex_policy.js   # 指向 tests 副本（负对照用）
 *
 * 退出码：0 = 全部通过；1 = 有 FAIL。
 * 零第三方依赖，纯静态读文件，不执行任何被测脚本、不碰 src。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const TESTS_DIR = process.env.JAVMT_TESTS_DIR ? String(process.env.JAVMT_TESTS_DIR) : __dirname;
const SELF_BASENAME = "verify_zone_regex_policy.js";

// ---------------------------------------------------------------------------
//  断言累加器
// ---------------------------------------------------------------------------
let pass = 0;
let fail = 0;
let skip = 0;
const failures = [];
const skips = [];

function ok(name, detail) {
    pass++;
    console.log("  [PASS] " + name + (detail ? "  (" + detail + ")" : ""));
}
function bad(name, actual, expected, why) {
    fail++;
    const msg = "  [FAIL] " + name
        + " | 实际值=" + JSON.stringify(actual)
        + " | 期望值=" + JSON.stringify(expected)
        + " | 违反口径=" + why;
    console.log(msg);
    failures.push(msg);
}
function check(name, cond, actual, expected, why, detail) {
    if (cond) ok(name, detail);
    else bad(name, actual, expected, why);
}
function skipped(name, reason) {
    skip++;
    const line = "  [SKIP] " + name + " | 原因=" + reason;
    console.log(line);
    skips.push(line);
}
function section(title) {
    console.log("\n== " + title + " ==");
}

// ---------------------------------------------------------------------------
//  读文件 & 提取「区标记正则」原文
// ---------------------------------------------------------------------------
function readTestsFile(basename) {
    const p = path.join(TESTS_DIR, basename);
    if (!fs.existsSync(p)) return null;
    return fs.readFileSync(p, "utf8");
}

/**
 * 从源码里摘出某个正则字面量所在的那一行（用于断言它的写法）。
 * @param {string} text
 * @param {string} varName 变量名（ZONE_RE / markerRe / re）
 * @returns {string|null} 该行原文（已 trim）
 */
function findRegexLine(text, varName) {
    const re = new RegExp("^[ \\t]*const[ \\t]+" + varName + "[ \\t]*=", "m");
    const m = text.match(re);
    if (!m) return null;
    const start = m.index;
    const nl = text.indexOf("\n", start);
    return text.slice(start, nl === -1 ? text.length : nl).trim();
}

// ---------------------------------------------------------------------------
//  口径声明表（硬编码，带出处；不从文件反推——反推会让「改了也照样绿」）
//
//  【2026-11-22 修订（t74 attempt 4）】原表按「文件」分类，遇到 verify_phase1_sixstate_settings.js
//  就失效了：该文件里同时有 ZONE_RE（L63，用于 zoneRegion 整段求值 → 必须收口 = A 类）
//  与 ZONE_LINE_RE（L101，用于 zoneOfLine 判区归属 → 必须不收口 = B 类）。
//  按文件分类的话，同一个文件既在 A 又在 B，无论怎么登记都会有一条断言判错。
//  → 改为按「正则」分类：同一文件可以同时出现在 CLASS_A 与 CLASS_B，各按自己的 varName 核对。
//  这不是放宽标准，是修正「类别」的粒度：本来该分的就是每个正则的用途，不是文件的用途。
// ---------------------------------------------------------------------------
const CLASS_A = [
    {
        file: "verify_phase1_sixstate_entry.js",
        varName: "ZONE_RE",
        zones: ["Z19", "Z20", "Z21", "Z24"],
        why: "对 Z19+Z20+Z21+Z24 逐段 vm.runInContext 求值并跑行为断言；Z24 之后紧跟追加段"
    },
    {
        file: "verify_phase1_sixstate_hotkey.js",
        varName: "ZONE_RE",
        zones: ["Z19", "Z20", "Z24"],
        why: "对 Z19+Z20+Z24 逐段求值；同 entry 的吞段风险"
    },
    {
        file: "verify_phase1_sixstate_toolbox.js",
        varName: "ZONE_RE",
        zones: ["Z10", "Z19", "Z20", "Z21", "Z24", "Z13"],
        why: "对六段逐段求值；Z24 段同样跨到 [Z15] 才结束"
    },
    {
        file: "verify_phase1_sixstate_settings.js",
        varName: "ZONE_RE",
        zones: ["Z19", "Z20", "Z21", "Z22", "Z24", "Z13"],
        why: "对 Z19+Z20+Z22 整段 vm.runInContext 求值（L63 ZONE_RE → zoneRegion）；"
            + "同一文件另有 ZONE_LINE_RE（L101）用于 zoneOfLine，属 B 类、必须不收口 —— 见 CLASS_B"
    }
];

const CLASS_B = [
    {
        file: "verify_no_dead_wiring.js",
        varName: "ZONE_RE",
        why: "用 zoneOfLine(line) 判「某行属于哪个区」，收口会把 [Z04 追加] 当独立区、判错归属"
    },
    {
        file: "verify_phase0_timing.js",
        varName: "markerRe",
        why: "A6-2 断言「区号唯一无重复」；收口会让 Z04 出现 3 次、该断言必红"
    },
    {
        file: "verify_phase1_sixstate_settings.js",
        varName: "ZONE_LINE_RE",
        why: "L101 的 zoneLineMap 用 ZONE_LINE_RE 建行号→区号映射、供 zoneOfLine(line) 判归属"
            + "（S-13c 靠它断言 writer 调用点在 Z13）。收口后实测 92 行归属从 Z24 变成 Z04"
            + "（L3564–L3655）。当前 writer 调用行 L3955 在该区间之后所以「恰好没踩」，"
            + "但任何落进该区间的调用点都会被判错 —— 属结构不安全"
    }
];

const CLASS_C = [
    { file: "verify_z15_insertion.js", zone: "Z15" },
    { file: "verify_z17_insertion.js", zone: "Z17" },
    { file: "verify_z24_insertion.js", zone: "Z24" }
];

// 已知的其它取区脚本（它们用旧正则，但取到的区段**当前**不含追加段 —— 属「恰好没踩」，
// 见 089 §4；不在本守卫的判红范围内，但登记在册以免有人以为「全 tests 只有 3 处」）
const KNOWN_OLD_REGEX_SAFE_FOR_NOW = [
    "verify_phase1_block.js",
    "verify_phase1_duplicate.js",
    "verify_phase1_sixstate_order.js",
    "verify_phase1_sixstate_render.js",
    "verify_phase1_sixstate_styles.js",
    "verify_phase2_adapters.js"
];

// ---------------------------------------------------------------------------
//  Z1 类别 A：三个脚本的 ZONE_RE 必须收口追加段
// ---------------------------------------------------------------------------
section("Z1 类别 A（行为断言需要整段求值）→ ZONE_RE 必须含 (?:\\s+追加)?");

CLASS_A.forEach(function (spec, i) {
    const n = i + 1;
    const text = readTestsFile(spec.file);
    if (text === null) {
        bad("Z1-" + n, spec.file + " 不存在", "文件存在", "口径表登记的文件必须存在，否则判据失效");
        return;
    }
    const line = findRegexLine(text, spec.varName);
    if (line === null) {
        bad("Z1-" + n, "找不到 const " + spec.varName + " =", "存在 " + spec.varName + " 定义", "A 类脚本必须有可核对的区切片正则");
        return;
    }
    const hasAppend = line.indexOf("追加") >= 0;
    check("Z1-" + n + " " + spec.file,
        hasAppend,
        hasAppend ? "已收口追加段" : line,
        "ZONE_RE 含 (?:\\s+追加)?",
        "A 类收口缺失 → zoneRegion 吞入 [Z04 追加] 段 → 沙箱求值 ReferenceError → 整片断言不执行"
        + "（086 实测 " + spec.zones.join("/") + " 段）",
        "取区=" + spec.zones.join(","));

    // 机制判据：A 类必须真的在做「整段求值」，否则它不该在这个类别里
    const hasVm = text.indexOf("vm.runInContext") >= 0;
    check("Z1-" + n + "a " + spec.file + " 机制判据",
        hasVm,
        hasVm ? "含 vm.runInContext" : "不含 vm.runInContext",
        "含 vm.runInContext",
        "A 类的定义就是「对区段做整段求值」；没有 vm.runInContext 就不该按 A 类要求收口");
});

// ---------------------------------------------------------------------------
//  Z2 类别 B：两个脚本的区标记正则必须**不**收口
// ---------------------------------------------------------------------------
section("Z2 类别 B（区归属 / 区号唯一性判定）→ 区标记正则必须不含「追加」");

CLASS_B.forEach(function (spec, i) {
    const n = i + 1;
    const text = readTestsFile(spec.file);
    if (text === null) {
        bad("Z2-" + n, spec.file + " 不存在", "文件存在", "口径表登记的文件必须存在");
        return;
    }
    const line = findRegexLine(text, spec.varName);
    if (line === null) {
        bad("Z2-" + n, "找不到 const " + spec.varName + " =", "存在 " + spec.varName + " 定义", "B 类脚本必须有可核对的区标记正则");
        return;
    }
    const hasAppend = line.indexOf("追加") >= 0;
    check("Z2-" + n + " " + spec.file + " 的 " + spec.varName,
        !hasAppend,
        hasAppend ? line : "未收口（正确）",
        spec.varName + " 不含「追加」",
        "B 类收口会把 [Z04 追加] 当独立区 → Z04 重复 → " + spec.why);
});

// B 类机制判据：no_dead_wiring 必须仍在用 zoneOfLine；phase0_timing 必须仍有 A6-2 唯一性断言
// 注：编号用 Z2-5/Z2-6 而非 Z2-3（Z2-3 已被上面 CLASS_B 第 3 条 settings 的 ZONE_LINE_RE 占用）。
// 断言 ID 重复会让「报告里 Q 条对应哪个 ID」失去唯一性，排查时无法定位。
(function () {
    const ndw = readTestsFile("verify_no_dead_wiring.js");
    if (ndw === null) {
        bad("Z2-5", "verify_no_dead_wiring.js 不存在", "文件存在", "B 类机制判据");
    } else {
        const hasZoneOfLine = ndw.indexOf("function zoneOfLine") >= 0;
        check("Z2-5 verify_no_dead_wiring.js 机制判据",
            hasZoneOfLine,
            hasZoneOfLine ? "含 zoneOfLine" : "不含 zoneOfLine",
            "含 zoneOfLine",
            "B 类的定义就是「按行判区归属」；判据函数没了，不收口的理由也就不成立了");
    }
    const timing = readTestsFile("verify_phase0_timing.js");
    if (timing === null) {
        bad("Z2-6", "verify_phase0_timing.js 不存在", "文件存在", "B 类机制判据");
    } else {
        const hasUniq = timing.indexOf("new Set(zoneIds).size === zoneIds.length") >= 0;
        check("Z2-6 verify_phase0_timing.js A6-2 唯一性断言仍在",
            hasUniq,
            hasUniq ? "存在" : "已消失",
            "存在 new Set(zoneIds).size === zoneIds.length",
            "该断言是「区号唯一」的唯一守卫；它若被删，markerRe 不收口的理由也就没人核对了");
    }
})();

// ---------------------------------------------------------------------------
//  Z3 类别 C：三个插入预演台只认字面 [Z13]
// ---------------------------------------------------------------------------
section("Z3 类别 C（只找插入点）→ 只认字面 [Z13]，不按区号递增找");

CLASS_C.forEach(function (spec, i) {
    const n = i + 1;
    const text = readTestsFile(spec.file);
    if (text === null) {
        bad("Z3-" + n, spec.file + " 不存在", "文件存在", "口径表登记的文件必须存在");
        return;
    }
    const line = findRegexLine(text, "ZONE_RE");
    if (line === null) {
        bad("Z3-" + n, "找不到 const ZONE_RE =", "存在定义", "C 类脚本必须有可核对的区标记正则");
        return;
    }
    // C 类的写法特征：锚行首空白 + 字面 `====`（不用 `\s*=+\s*` 的宽松形式）
    const anchored = line.indexOf("^[ \\t]*") >= 0 || line.indexOf("^[ \\t]*\\/\\/ ====") >= 0 || line.indexOf("\\\\/\\\\/ ====") >= 0;
    check("Z3-" + n + " " + spec.file + " 只认行首字面标记",
        anchored,
        line,
        "含 ^[ \\t]* 且为字面 ====",
        "C 类只找插入点，用宽松的 \\s*=+\\s* 会把缩进/追加段一起卷进来，失去「只认字面 [Z13]」的性质");

    // 必须按 id 过滤出 Z13，而不是按「最后一段」「Z13 的序号」之类推算
    const byId = text.indexOf('z.id === "Z13"') >= 0;
    check("Z3-" + n + "a " + spec.file + " 按 id 定位 Z13",
        byId,
        byId ? '含 z.id === "Z13"' : "未按 id 过滤",
        '含 z.id === "Z13"',
        "019 §2.1：Z14 及以后一律插在 [Z13] 之前、Z13 恒最后。按区号递增或按下标推算"
        + "都会在插入新区后失效，只有按字面 id 过滤才稳定");
});

// ---------------------------------------------------------------------------
//  Z4 全局不外溢：除 A 类三个脚本外，任何脚本的区标记正则都不得收口
// ---------------------------------------------------------------------------
section("Z4 全局不失守：只有类别 A 三个脚本可以收口追加段");

(function () {
    // A 类的白名单必须精确到「哪个文件的哪个正则」——只按文件名放行的话，
    // verify_phase1_sixstate_settings.js 里那个必须不收口的 ZONE_LINE_RE
    // 会因为同文件有 A 类身份而被连带放行（这正是本文件修订前会漏掉的情形）。
    const A_ALLOW = {};
    CLASS_A.forEach(function (s) { A_ALLOW[s.file] = s.varName; });
    const offenders = [];
    const inventory = [];

    const files = fs.readdirSync(TESTS_DIR).filter(function (f) {
        return f.endsWith(".js") && f !== SELF_BASENAME;
    });

    files.forEach(function (f) {
        const text = readTestsFile(f);
        if (text === null) return;
        // 找出所有「区标记正则」字面量：捕获组 `(Z\d{2})` / `(Z\d+)`，其后到 `\]` 之间允许任意
        // 内容（A 类的 `(?:\s+追加)?` 就落在这段里 —— 早先版本把这段写死成紧邻 `\]`，
        // 导致 A 类三个脚本全被漏掉、清单只数到 11 处而不是 14 处。探针漏采样和「没违规」
        // 长得一模一样，所以这里必须宽松匹配、并在 Z4-3 用已知数量反向校验探测器本身。
        const re = /\/[^\n]*?\\\[\(Z\\d\{?\d?\}?\+?\)[^\n]*?\\\][^\n]*?\/[gim]*/g;
        let m;
        while ((m = re.exec(text)) !== null) {
            const lit = m[0];
            // 排除「不是提取区标记」的（例如 /^Z\d{2}$/ 这种校验用）
            if (lit.indexOf("==== ") >= 0 || lit.indexOf("=+") >= 0 || lit.indexOf("\\s*=+") >= 0) {
                const collects = lit.indexOf("追加") >= 0;
                // 这个字面量绑定在哪个 const 上？必须用当前匹配位置 m.index 往前看。
                // 【踩过的坑】早先版本用 text.indexOf(lit) 取「第一次出现」的位置，
                // 于是同一文件里两个**字面量相同**的正则（settings 的 ZONE_RE 与 ZONE_LINE_RE
                // 在修订前写法完全一样）都归到第一个变量名上，第二个被误判成 A 类而放行。
                const before = text.slice(Math.max(0, m.index - 200), m.index);
                const vm = before.match(/const\s+([A-Za-z_$][\w$]*)\s*=\s*$/);
                const varName = vm ? vm[1] : null;
                inventory.push({ file: f, varName: varName, line: text.slice(0, m.index).split("\n").length, lit: lit, collects: collects });
                if (collects && A_ALLOW[f] !== varName) {
                    offenders.push({ file: f, varName: varName, line: text.slice(0, m.index).split("\n").length, lit: lit });
                }
            }
        }
    });

    check("Z4-1 只有 CLASS_A 登记的那个正则可以收口追加段",
        offenders.length === 0,
        offenders.length ? offenders : "无",
        "offenders = []",
        "收口是 A 类的专用解药，照搬到 B 类会判错区归属、照搬到 C 类会失去字面锚点性质；"
        + "放行粒度必须是「文件 + 正则变量名」，只按文件名放行会让同文件的 B 类正则被连带放过");

    console.log("  [INFO] 区标记正则清单（本脚本自身除外）：共 " + inventory.length + " 处");
    inventory.forEach(function (x) {
        console.log("         " + x.file + "  " + (x.varName || "<未识别>") + "  "
            + (x.collects ? "[收口]" : "[不收口]") + "  " + x.lit);
    });
    check("Z4-2 区标记正则清单非空",
        inventory.length > 0,
        inventory.length,
        "> 0",
        "清单为空说明正则探测器自己坏了（探测失败必须报出来，不能静默当成「没违规」）");

    // 反向校验探测器本身：期望 16 处 =
    //   A 类 4（entry / hotkey / toolbox / settings 的 ZONE_RE）
    // + B 类 3（no_dead_wiring.ZONE_RE / phase0_timing.markerRe / settings.ZONE_LINE_RE）
    // + 旧口径未踩 5（block / duplicate / order / render / styles）
    // + phase2_adapters 1
    // + C 类 3（z15 / z17 / z24）
    // 若实际少于 16，多半是探测器把「收口写法」漏采样了 —— 那会让 Z4-1 永远绿。
    const EXPECTED_SITES = 16;
    check("Z4-3 探测器自身计数（防止漏采样导致 Z4-1 恒绿）",
        inventory.length === EXPECTED_SITES,
        inventory.length,
        EXPECTED_SITES,
        "探测器若把「含 (?:\\s+追加)? 的写法」漏掉，Z4-1 就会因看不到 offender 而恒绿；"
        + "数量对不上时必须重审探测器，而不是调整期望值");
    const collectedCount = inventory.filter(function (x) { return x.collects; }).length;
    check("Z4-4 收口处数 === CLASS_A 登记数",
        collectedCount === CLASS_A.length,
        collectedCount,
        CLASS_A.length,
        "这条与 Z4-1 互补：Z4-1 保证「收口的都在 A 类名单里」，本条保证「A 类名单里确实都收口了且被看见」");
})();

// ---------------------------------------------------------------------------
//  Z5 已知「恰好没踩」清单仍在册（防止有人误以为全 tests 只有 3 处需要关心）
// ---------------------------------------------------------------------------
section("Z5 已知「恰好没踩」清单在册（089 §4 的依据）");

(function () {
    const missing = [];
    KNOWN_OLD_REGEX_SAFE_FOR_NOW.forEach(function (f) {
        if (readTestsFile(f) === null) missing.push(f);
    });
    check("Z5-1 已知同类脚本均存在",
        missing.length === 0,
        missing.length ? missing : "全部存在",
        "无缺失",
        "这份清单的意义是「它们是同类风险面、只是当前取到的区段不含追加段」；"
        + "文件消失说明扫描面变了，须重审 089 §4");
    console.log("  [INFO] 当前取区不含追加段的旧口径脚本（" + (KNOWN_OLD_REGEX_SAFE_FOR_NOW.length - missing.length) + " 个）："
        + KNOWN_OLD_REGEX_SAFE_FOR_NOW.join(", "));
})();

// ---------------------------------------------------------------------------
//  汇总
// ---------------------------------------------------------------------------
console.log("\n结果：PASS " + pass + " / FAIL " + fail + " / SKIP " + skip);
if (fail > 0) {
    console.log("\n失败清单：");
    failures.forEach(function (f) { console.log(f); });
    process.exit(1);
}
process.exit(0);
