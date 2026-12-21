#!/usr/bin/env node
/**
 * v02gates/kernel.js —— V0.02 行为/证据导向门禁内核
 *
 * 为什么要有它（V0.01 教训，见 notes/V0.02/022）：
 *   V0.01 的 47 个 verify_* 里，34 个 .js 全部 exit 0，13 个 .py 一条断言都没有；
 *   而用户实机仍是「查重 0 命中 / 排序没按钮 / WebDAV 连不上」。根因不是「没门」，
 *   是门只验**源码形态**与**沙箱自证**，从不验「承诺与消费是否对上」。
 *
 * 本内核只提供三样东西，不预设立场：
 *   1) 词法遮罩：把注释与字符串内容抹成空格（长度/行号不变），
 *      让「键名出现在注释里」不再被当成消费者。V0.01 的 A6 红线正好相反（注释也红），
 *      那是把噪声当信号；这里把它当**非证据**。
 *   2) 结构发现：从源码里发现「设置行」「函数定义」「调用点」「头部指令」，
 *      发现不到就 FATAL（exit 2），**绝不静默当作通过** ——
 *      依据 verify_zone_regex_policy.js 的 Z4-3 教训：探测器漏采样和「没违规」长得一模一样。
 *   3) 双向自证：每个门的探测器必须同时跑「注入缺陷的副本」与「修好缺陷的副本」：
 *      前者必红、后者必绿；只有单向（只会绿或只会红）即**探测器失效**，本门 exit 2。
 *      这一条是本内核存在的理由：门禁全绿却基本不可用，等价于门只会绿。
 *
 * 用法（由各 gate 文件 require）：
 *   const K = require("./kernel");
 *   const finish = K.makeRun({ id: "G-SET", title: "..." });
 *   ... K.check(...) ...
 *   finish();
 *
 * 环境变量：JAVMT_SRC / JAV_MULTITAG_SRC 指向被检源码（默认 src/JAV-MultiTag.user.js）。
 * 退出码：0 = 无 FAIL；1 = 至少一条 FAIL；2 = 前置/探测器失效（未产出可信结论）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");

function srcPath() {
    const p = process.env.JAVMT_SRC || process.env.JAV_MULTITAG_SRC || "";
    return p ? path.resolve(p) : path.join(ROOT, "src", "JAV-MultiTag.user.js");
}

// ============================================================================
// §1 注释遮罩：注释 → 空格（保留换行与所有偏移），字符串内容原样保留
// ============================================================================
/**
 * 只遮注释、保留字符串字面量。理由：
 *   - 「键名写在注释里」是本项目最典型的假证据（V0.01 有大量 `// ... embyEnable ...` 式注释），
 *     必须从代码面里排除；
 *   - 字符串字面量本身不会被 `consumersOf` 当成消费（它只认 `.key` / `["key"]`），
 *     而设置行定义 `k: "key"` 又必须被 findSettingsRows 看见，故不能抹。
 * @param {string} raw 源码原文
 * @returns {{raw:string, code:string}} code 与 raw 等长，注释字符为空格
 */
function mask(raw) {
    const n = raw.length;
    const out = raw.split("");
    const blank = function (from, to) {
        const a = Math.max(0, from);
        const b = Math.min(n, to);
        for (let k = a; k < b; k++) {
            if (out[k] !== "\n" && out[k] !== "\r") out[k] = " ";
        }
    };
    let i = 0;
    while (i < n) {
        const c = raw[i];
        if (c === "/" && raw[i + 1] === "/") {
            const s = i;
            while (i < n && raw[i] !== "\n") i++;
            blank(s, i);
            continue;
        }
        if (c === "/" && raw[i + 1] === "*") {
            const s = i;
            i += 2;
            while (i < n && !(raw[i] === "*" && raw[i + 1] === "/")) i++;
            i = Math.min(n, i + 2);
            blank(s, i);
            continue;
        }
        if (c === '"' || c === "'" || c === "`") {
            const q = c;
            i += 1;
            while (i < n) {
                if (raw[i] === "\\") { i += 2; continue; }
                if (raw[i] === q) { i += 1; break; }
                if (q !== "`" && raw[i] === "\n") break;   // 未闭合的普通字符串，防御性退出
                i += 1;
            }
            continue;
        }
        i += 1;
    }
    return { raw: raw, code: out.join("") };
}

function lineOf(text, offset) {
    let line = 1;
    const lim = Math.min(offset, text.length);
    for (let i = 0; i < lim; i++) if (text[i] === "\n") line++;
    return line;
}

// ============================================================================
// §2 头部指令解析（只在 ==UserScript== 头块内取）
// ============================================================================
function parseHeader(raw) {
    const endIdx = raw.indexOf("==/UserScript==");
    const head = endIdx > 0 ? raw.slice(0, endIdx) : "";
    const grab = function (name) {
        const re = new RegExp("^//\\s*@" + name + "\\s+(.+)$", "gm");
        const out = [];
        let m;
        while ((m = re.exec(head)) !== null) out.push(m[1].trim());
        return out;
    };
    return {
        present: !!head,
        grant: grab("grant"),
        match: grab("match"),
        connect: grab("connect"),
        require: grab("require"),
        include: grab("include"),
        exclude: grab("exclude"),
        version: (grab("version")[0] || ""),
    };
}

// ============================================================================
// §3 结构发现
// ============================================================================
const LABEL_PROPS = ["l", "label", "title", "text", "name", "desc"];
const KEY_PROPS = ["k", "key", "id", "field", "prop", "settingKey"];

/** 找 key 所在的最小外层对象字面量的起止偏移（括号平衡）。 */
function enclosingObject(code, at) {
    let depth = 0;
    let start = -1;
    for (let k = at - 1; k >= 0; k--) {
        const ch = code[k];
        if (ch === "}") depth++;
        else if (ch === "{") {
            if (depth === 0) { start = k; break; }
            depth--;
        }
    }
    if (start < 0) return null;
    depth = 0;
    let end = -1;
    for (let k = start; k < code.length; k++) {
        const ch = code[k];
        if (ch === "{") depth++;
        else if (ch === "}") {
            depth--;
            if (depth === 0) { end = k; break; }
        }
    }
    return end < 0 ? null : { start: start, end: end };
}

/**
 * 发现「设置行」：一个对象字面量里同时出现 label 类属性与 key 类属性（只看 code，注释不算）。
 * @returns {Array<{key:string, line:number, offset:number, shape:string}>}
 */
function findSettingsRows(src) {
    const code = src.code;
    const rows = [];
    const seen = Object.create(null);
    const keyRe = new RegExp("\\b(" + KEY_PROPS.join("|") + ")\\s*:\\s*\"([A-Za-z_$][\\w$]*)\"", "g");
    let m;
    while ((m = keyRe.exec(code)) !== null) {
        const key = m[2];
        if (seen[key]) continue;
        const obj = enclosingObject(code, m.index);
        if (!obj) continue;
        const body = code.slice(obj.start, obj.end + 1);
        const labelRe = new RegExp("\\b(" + LABEL_PROPS.join("|") + ")\\s*:\\s*\"");
        if (!labelRe.test(body)) continue;
        // 形态 = 第一个属性名；控件类型 = `c: "开关"` 之类
        const firstProp = body.slice(1).match(/^\s*([A-Za-z_$][\w$]*)\s*:/);
        const ctrlM = body.match(/\bc\s*:\s*"([^"]*)"/);
        seen[key] = true;
        rows.push({
            key: key,
            line: lineOf(code, m.index),
            offset: m.index,
            shape: firstProp ? firstProp[1] : "",
            control: ctrlM ? ctrlM[1] : "",
            label: (body.match(/\bl\s*:\s*"([^"]*)"/) || [])[1] || "",
        });
    }
    return rows;
}

/**
 * 某键名的消费点（.key / ["key"] / ['key']），排除定义行自身。
 * @returns {Array<{line:number, snippet:string}>}
 */
function consumersOf(src, key, definitionLine) {
    const code = src.code;
    const esc = key.replace(/\$/g, "\\$");
    const hits = [];
    const seen = Object.create(null);
    const patterns = [
        new RegExp("\\." + esc + "(?![\\w$])", "g"),
        new RegExp("\\[\\s*\"" + esc + "\"\\s*\\]", "g"),
        new RegExp("\\[\\s*'" + esc + "'\\s*\\]", "g"),
    ];
    patterns.forEach(function (re) {
        let m;
        while ((m = re.exec(code)) !== null) {
            const line = lineOf(code, m.index);
            if (definitionLine && line === definitionLine) continue;
            const key2 = line + ":" + m.index;
            if (seen[key2]) continue;
            seen[key2] = true;
            hits.push({
                line: line,
                snippet: code.slice(Math.max(0, m.index - 45), m.index + 45).replace(/\s+/g, " ").trim(),
            });
        }
    });
    return hits;
}

/** 函数声明 / 函数表达式 / 箭头函数赋值。 */
function findFunctions(src) {
    const code = src.code;
    const out = [];
    const seen = Object.create(null);
    const res = [
        /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g,
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\b/g,
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g,
    ];
    res.forEach(function (re) {
        let m;
        while ((m = re.exec(code)) !== null) {
            const id = m[1] + "@" + m.index;
            if (seen[id]) continue;
            seen[id] = true;
            out.push({ name: m[1], line: lineOf(code, m.index), offset: m.index });
        }
    });
    return out.sort(function (a, b) { return a.offset - b.offset; });
}

/** 调用点：name( 出现，排除其定义处与 .name( 方法调用。 */
function callSites(src, name) {
    const code = src.code;
    const esc = name.replace(/\$/g, "\\$");
    const re = new RegExp("(?<![\\w$.])" + esc + "\\s*\\(", "g");
    const hits = [];
    let m;
    while ((m = re.exec(code)) !== null) {
        const before = code.slice(Math.max(0, m.index - 40), m.index);
        if (/(?:function|const|let|var)\s+$/.test(before)) continue;
        if (/\.\s*$/.test(before)) continue;
        hits.push({ line: lineOf(code, m.index) });
    }
    return hits;
}

/** 取 [startLine, endLine] 的源码行（1 基，含两端）。 */
function sliceLines(raw, startLine, endLine) {
    const lines = raw.split("\n");
    return lines.slice(Math.max(0, startLine - 1), Math.min(lines.length, endLine)).join("\n");
}

/**
 * 取某函数定义的**函数体**（花括号平衡），而不是「到下一个函数定义为止」。
 * 后者会被嵌套的 function 声明截断 —— 这是本项目踩过的坑：
 * 适配器对象里 `pageFlags: { detail: function () {...} }` 会让「到下一个 function」只截到 detail，
 * 从而把「有 pageFlags」误判成「无 pageFlags」。
 */
function functionBody(src, fn) {
    const code = src.code;
    // 从签名处向后找第一个 `{`
    let i = fn.offset;
    while (i < code.length && code[i] !== "{") i++;
    if (i >= code.length) return "";
    let depth = 0;
    const start = i;
    for (; i < code.length; i++) {
        if (code[i] === "{") depth++;
        else if (code[i] === "}") {
            depth--;
            if (depth === 0) return code.slice(start, i + 1);
        }
    }
    return code.slice(start);
}

// ============================================================================
// §4 断言框架
// ============================================================================
function makeRun(opts) {
    const o = opts || {};
    let pass = 0, fail = 0, skip = 0;
    const failures = [];

    console.log("");
    console.log("=".repeat(78));
    console.log((o.id ? o.id + " · " : "") + (o.title || ""));
    console.log("被检源码：" + srcPath());
    console.log("=".repeat(78));

    function check(id, name, ok, detail) {
        // 防御：形参错位会让 boolean 落到 name 上、字符串落到 ok 上，从而「永远绿」。
        // 这正是 V0.01 那类「门只会绿」的低级形态，必须在内核层堵死。
        if (typeof ok !== "boolean") {
            fatal("断言调用形态错误（ok 不是布尔值）",
                "id=" + id + " name=" + JSON.stringify(name) + " typeof(ok)=" + typeof ok);
        }
        if (typeof id !== "string" || typeof name !== "string") {
            fatal("断言调用形态错误（id/name 必须是字符串）",
                "id=" + JSON.stringify(id) + " name=" + JSON.stringify(name));
        }
        if (ok) {
            pass++;
            console.log("[PASS] " + id + " " + name + (detail ? " | " + detail : ""));
        } else {
            fail++;
            failures.push({ id: id, name: name, detail: detail || "" });
            console.log("[FAIL] " + id + " " + name + (detail ? " | " + detail : ""));
        }
        return ok;
    }
    function skipped(id, name, reason) {
        skip++;
        console.log("[SKIP] " + id + " " + name + " | 原因=" + reason);
    }
    function fatal(title, detail) {
        console.log("");
        console.log("[FATAL] " + title + (detail ? " | " + detail : ""));
        console.log("");
        console.log("退出码 2：前置不成立 / 探测器失效，本门未产出可信结论（**不等于通过**）。");
        process.exit(2);
    }

    function finish() {
        console.log("");
        console.log("-".repeat(78));
        console.log((o.id || "") + " 结果：PASS " + pass + " / FAIL " + fail + " / SKIP " + skip);
        if (fail) {
            console.log("失败明细：");
            failures.forEach(function (f) {
                console.log("  - [" + f.id + "] " + f.name + (f.detail ? " :: " + f.detail : ""));
            });
        }
        console.log("-".repeat(78));
        process.exit(fail ? 1 : 0);
    }

    return { check: check, skip: skipped, fatal: fatal, finish: finish, counts: function () { return { pass: pass, fail: fail, skip: skip }; } };
}

// ============================================================================
// §5 双向自证
// ============================================================================
/**
 * @param {{name:string, detector:function({raw:string,code:string}):Array, defect:object, repaired:object, expectDefectFindings?:boolean}} spec
 * detector 返回 findings 数组（空 = 未报红）
 */
function proveDetector(check, fatal, spec) {
    const onDefect = spec.detector(spec.defect) || [];
    const onFixed = spec.detector(spec.repaired) || [];
    const wantRed = spec.expectDefectFindings !== false;
    const redOk = wantRed ? onDefect.length > 0 : onDefect.length === 0;
    const greenOk = onFixed.length === 0;
    if (!redOk) {
        fatal("探测器单向失效：注入缺陷的副本不报红", spec.name + " · defect findings=" + onDefect.length);
    }
    if (!greenOk) {
        fatal("探测器单向失效：修好的副本仍报红", spec.name + " · repaired findings=" + JSON.stringify(onFixed.slice(0, 3)));
    }
    check(spec.name + " 探测器双向自证", "注入缺陷必红 / 修好副本必绿", true,
        "defect=" + onDefect.length + " red / repaired=" + onFixed.length + " red");
}

module.exports = {
    ROOT: ROOT,
    srcPath: srcPath,
    mask: mask,
    parseHeader: parseHeader,
    findSettingsRows: findSettingsRows,
    consumersOf: consumersOf,
    findFunctions: findFunctions,
    callSites: callSites,
    lineOf: lineOf,
    sliceLines: sliceLines,
    functionBody: functionBody,
    makeRun: makeRun,
    proveDetector: proveDetector,
};
