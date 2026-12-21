#!/usr/bin/env node
/**
 * verify_v02_settings_wiring.js —— G-SET：设置项「声明 ↔ 消费」对账门
 *
 * 治什么病（V0.01 实证，见 notes/V0.02/022 与 README §0「未交付/未生效项」）：
 *   设置面板渲染出了开关，用户勾上，但**没有任何代码读那个键** —— 界面承诺、行为不发生。
 *   V0.01 的 34 道门没有一道查这件事，于是「门禁全绿、用户勾了没用」共存了整整一版；
 *   实机表现就是：勾「启用 Emby 查重」→ 查重仍 0 命中。
 *
 * 判据（全部只看代码面；注释里写的键名不算证据，见 kernel §1 遮罩）：
 *   S-1  每个设置行（同时有 label 与 key 的对象）的键，必须至少有一个消费点
 *        （`.key` / `["key"]`），且不得只在设置行自身那一行出现。
 *   S-1b 允许「已声明但暂未交付」：源码里必须存在一份显式承认清单
 *        `SETTINGS_UNWIRED_ACK = [{ key, reason }]`，进清单的键免 S-1；
 *        但清单本身受三条约束，防止它变成「把假有洗白」的垃圾桶：
 *          · 每条必须有非空 reason（写清为什么现在不接、由哪一阶段交）；
 *          · **过期条目判红**：键若已长出消费点，却仍留在清单里 → FAIL（清单腐化）；
 *          · 清单里的键必须仍是一条真实设置行（防笔误/防虚构）。
 *   S-2  键名错位：若「消费点读 A」而「设置行声明 B」，A 无任何设置行声明、
 *        B 零消费，且两者词根相同 → 判为同一开关的两套键名，用户勾选对读侧无效。
 *   S-3  读侧假设了不存在的写入方：键名像数据表（rule/list），有读无写。
 *
 * 双向自证：注入缺陷的副本必须报红，修好的副本必须报绿；任一方向不成立即 exit 2。
 */
"use strict";

const fs = require("fs");
const K = require("./kernel");

const run = K.makeRun({ id: "G-SET", title: "设置项 声明↔消费 对账（检出界面承诺零消费 / 键名错位）" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }
let src = K.mask(rawSrc);

const ACK_NAME = "SETTINGS_UNWIRED_ACK";

/** 解析源码里的承认清单。解析不到 = 空清单（不是错误）。 */
function parseAck(t) {
    const idx = t.code.indexOf(ACK_NAME);
    if (idx < 0) return { present: false, items: [] };
    // 取 = [ ... ] 之间的内容
    const after = t.code.indexOf("=", idx);
    const lb = t.code.indexOf("[", after);
    if (after < 0 || lb < 0) return { present: true, items: [], malformed: true };
    let depth = 0, rb = -1;
    for (let i = lb; i < t.code.length; i++) {
        if (t.code[i] === "[") depth++;
        else if (t.code[i] === "]") { depth--; if (depth === 0) { rb = i; break; } }
    }
    if (rb < 0) return { present: true, items: [], malformed: true };
    const body = t.raw.slice(lb, rb + 1);
    const items = [];
    const re = /\{[^{}]*\}/g;
    let m;
    while ((m = re.exec(body)) !== null) {
        const obj = m[0];
        const key = (obj.match(/\bkey\s*:\s*["']([^"']+)["']/) || [])[1] || "";
        const reason = (obj.match(/\breason\s*:\s*["']([^"']*)["']/) || [])[1] || "";
        const target = (obj.match(/\btarget\s*:\s*["']([^"']*)["']/) || [])[1] || "";
        items.push({ key: key, reason: reason, target: target });
    }
    return { present: true, items: items };
}

/** 探测器。返回 { rows, findings, ack, stats } 或 null（采样失败）。 */
function detect(t) {
    const rows = K.findSettingsRows(t);
    if (!rows.length) return null;
    const findings = [];
    const ack = parseAck(t);
    const ackKeys = Object.create(null);
    ack.items.forEach(function (a) { if (a.key) ackKeys[a.key] = a; });

    const rowKeys = Object.create(null);
    rows.forEach(function (r) { rowKeys[r.key] = r; });

    const consumersByKey = Object.create(null);
    const zero = [];
    rows.forEach(function (r) {
        const c = K.consumersOf(t, r.key, r.line);
        consumersByKey[r.key] = c;
        if (c.length === 0) zero.push(r);
    });

    // S-1：零消费且未在承认清单里
    zero.forEach(function (r) {
        if (ackKeys[r.key]) return;
        findings.push({
            id: "S-1", key: r.key, line: r.line,
            text: "设置行零消费点（界面承诺、无人读取）",
        });
    });

    // S-1b：承认清单自身的三条约束
    ack.items.forEach(function (a) {
        if (!a.key) { findings.push({ id: "S-1b", key: "", line: 0, text: "承认清单条目缺 key" }); return; }
        if (!String(a.reason || "").trim()) {
            findings.push({ id: "S-1b", key: a.key, line: 0, text: "承认清单条目 reason 为空（必须写清为何不接、由哪阶段交）" });
        }
        if (!rowKeys[a.key]) {
            findings.push({ id: "S-1b", key: a.key, line: 0, text: "承认清单里的键不是真实设置行（笔误或虚构）" });
        }
        if (consumersByKey[a.key] && consumersByKey[a.key].length > 0) {
            findings.push({
                id: "S-1b", key: a.key, line: 0,
                text: "过期承认条目：该键已有消费点（行 " + consumersByKey[a.key][0].line + "），清单未清理 → 清单正在腐化",
            });
        }
    });

    // S-2：键名错位
    function stem(k) {
        return String(k).toLowerCase()
            .replace(/^(enable|is|show|use|auto)/, "")
            .replace(/(enable|enabled|flag|switch|hotkey|hotkeys)$/, "");
    }
    const zeroByStem = Object.create(null);
    zero.forEach(function (r) { if (!ackKeys[r.key]) zeroByStem[stem(r.key)] = r; });

    const undeclared = Object.create(null);
    const re = /\b(?:settings?|st|s|c\.settings|ctx\.settings)\s*\.\s*([A-Za-z_$][\w$]*)/g;
    let m;
    while ((m = re.exec(t.code)) !== null) {
        const key = m[1];
        if (rowKeys[key]) continue;
        if (["length", "constructor", "hasOwnProperty"].indexOf(key) >= 0) continue;
        undeclared[key] = (undeclared[key] || 0) + 1;
    }
    Object.keys(undeclared).forEach(function (k) {
        const twin = zeroByStem[stem(k)];
        if (!twin) return;
        findings.push({
            id: "S-2", key: k, line: 0,
            text: "键名错位：消费点读 `" + k + "`（" + undeclared[k] + " 处），设置行声明的却是 `" +
                twin.key + "`（行 " + twin.line + "，零消费）—— 词根同为 `" + stem(k) + "`，用户勾选对读侧无效",
        });
    });

    // S-3：有读无写 —— 只针对**数据表键**，不针对设置行。
    // 判据修正记录（本门自身踩过的坑）：初版用「键名含 rule/list」筛，结果把
    // `showCodeRuleItem`（开关）、`enableCheckBlacklist`（"Blacklist" 里含 "list" 子串）
    // 全误判成数据表 —— 子串匹配不是语义判据。
    // 正确口径：数据表键必须是**代码里按表键读取的字面量**（readJsonStore/readJsonArrayStore/
    // getItem 的第一个参数），且该字面量在源码中无对应写入点。
    const tableReads = [];
    const readRe = /\b(?:readJsonStore|readJsonArrayStore|readOwnedStore)\s*\(\s*["']([A-Za-z0-9_]+)["']/g;
    let rdm;
    while ((rdm = readRe.exec(t.code)) !== null) {
        tableReads.push({ key: rdm[1], line: K.lineOf(t.code, rdm.index) });
    }
    // 也收 localStorage.getItem("x") 形态的数据表读取
    const lsReadRe = /(?:localStorage|sessionStorage)\s*\.\s*getItem\s*\(\s*["']([A-Za-z0-9_]+)["']/g;
    while ((rdm = lsReadRe.exec(t.code)) !== null) {
        tableReads.push({ key: rdm[1], line: K.lineOf(t.code, rdm.index) });
    }
    const seenTable = Object.create(null);
    tableReads.forEach(function (tr) {
        if (seenTable[tr.key]) return;
        seenTable[tr.key] = 1;
        const esc = tr.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const writeRes = [
            new RegExp("(?:setItem|writeJsonStore|writeJsonArrayStore|writeOwnedStore)\\s*\\(\\s*[\"']" + esc + "[\"']"),
            new RegExp("[\"']" + esc + "[\"']\\s*\\]\\s*="),
        ];
        const wrote = writeRes.some(function (re2) { return re2.test(t.code); });
        if (wrote) return;
        // 若是设置快照自身的键（javmt_setting 这类），写法走 writeStoredSettings 整体覆盖，属正常
        if (/setting/i.test(tr.key) && /writeStoredSettings|SETTINGS_STORAGE_KEY/.test(t.code)) return;
        // 「可选覆盖」不算缺陷：读取点所在函数在键缺失时返回**常量默认值**（如 enableCarNumNormalize
        // 默认开、读不到就 return true）。这类键允许只有读、没有写 —— 它是给用户的手动覆盖口，
        // 没有写入方属于设计而非缺陷。区分方法：取该读取行的**外层函数体**，看是否存在
        // 「无该键时返回字面量」的回退路径。
        const enclosing = K.findFunctions(t)
            .filter(function (f) { return f.line <= tr.line; })
            .sort(function (a, b) { return b.line - a.line; })[0];
        const body = enclosing ? K.functionBody(t, enclosing) : "";
        const hasLiteralFallback = /return\s+(?:true|false|\[\]|\{\}|""|0)\s*;/.test(body);
        if (hasLiteralFallback) return;
        findings.push({
            id: "S-3", key: tr.key, line: tr.line,
            text: "数据表有读无写：全脚本无该表的写入点，且读取侧无常量兜底（真机上恒为空 → 依赖它的功能永不命中）",
        });
    });

    return { rows: rows, findings: findings, ack: ack, zero: zero, consumersByKey: consumersByKey, undeclared: undeclared };
}

// ---------------------------------------------------------------------------
// 前置
// ---------------------------------------------------------------------------
const probe = detect(src);
if (!probe) fatal("探测器失效：一个设置行都没发现", "设置表结构可能已重写；先修 findSettingsRows，再谈门禁结论");

check("S-0 探测器采样", "设置行发现数 > 0", probe.rows.length > 0,
    "设置行 " + probe.rows.length + " 条；承认清单 " + (probe.ack.present ? probe.ack.items.length + " 条" : "未声明"));

const byId = Object.create(null);
probe.findings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

const s1 = (byId["S-1"] || []).concat(byId["S-1b"] || []);
const s2 = byId["S-2"] || [];
const s3 = byId["S-3"] || [];

check("S-1 设置行必须有消费点或进承认清单", "零消费且未承认 = 0", s1.length === 0,
    s1.length
        ? s1.length + " 条：" + s1.slice(0, 10).map(function (f) {
            return (f.key || "<no-key>") + (f.line ? "@" + f.line : "");
        }).join(", ") + (s1.length > 10 ? " …" : "")
        : "全部设置键都有消费点，或已在 " + ACK_NAME + " 中显式承认");

check("S-2 不得出现同义双写键名错位", "声明键 ≡ 消费键", s2.length === 0,
    s2.length ? s2.map(function (f) { return f.text; }).join(" ; ") : "声明的键与消费的键一致");

check("S-3 读侧不得假设不存在的写入方", "依赖写入方的键都有写点", s3.length === 0,
    s3.length ? s3.map(function (f) { return f.key + "@" + f.line; }).join(", ") : "无此类键");

// 账目打印：承认清单 = 机器可读的「未交付项」，供 README §0 对账
if (probe.ack.present && probe.ack.items.length) {
    console.log("");
    console.log("承认清单（未接线但已声明，须与 README §0「未交付/未生效项」一致）：");
    probe.ack.items.forEach(function (a) {
        console.log("  · " + a.key + (a.target ? " [" + a.target + "]" : "") + " :: " + (a.reason || "<空>"));
    });
}

// ---------------------------------------------------------------------------
// 双向自证
// ---------------------------------------------------------------------------
function mutate(fn) {
    const lines = rawSrc.split("\n");
    const out = fn(lines.slice());
    if (!out) return null;
    const text = out.join("\n");
    return { raw: text, code: K.mask(text).code };
}

// defect：把一处真实消费点改名 → 制造「键名错位」与「零消费」双缺陷
function makeDefect() {
    return mutate(function (lines) {
        const t = K.mask(rawSrc);
        const rows = K.findSettingsRows(t);
        const cand = rows.filter(function (r) {
            const c = K.consumersOf(t, r.key, r.line);
            return c.length === 1 && r.key !== ACK_NAME;
        })[0];
        if (!cand) return null;
        const c = K.consumersOf(t, cand.key, cand.line)[0];
        lines[c.line - 1] = lines[c.line - 1].replace(cand.key, "gateRenamedTwin");
        return lines;
    });
}

// repaired：把所有零消费键补一行人读消费点
function makeRepaired() {
    return mutate(function (lines) {
        const t = K.mask(rawSrc);
        const rows = K.findSettingsRows(t);
        const ack = parseAck(t);
        const ackKeys = Object.create(null);
        ack.items.forEach(function (a) { ackKeys[a.key] = 1; });
        const zero = rows.filter(function (r) { return K.consumersOf(t, r.key, r.line).length === 0 && !ackKeys[r.key]; });
        if (!zero.length) return null;
        const stub = "\n    function __gateWiredConsumer(settings) {\n" +
            zero.map(function (r) { return "        if (settings." + r.key + ") { return 1; }"; }).join("\n") +
            "\n    }\n";
        const anchor = lines.findIndex(function (l) { return l.indexOf('"use strict"') >= 0; });
        if (anchor < 0) return null;
        return lines.slice(0, anchor + 1).concat(stub.split("\n"), lines.slice(anchor + 1));
    });
}

const defect = makeDefect();
const repaired = makeRepaired();
if (!defect) fatal("自证夹具构造失败", "找不到恰好一个消费点的设置键，无法注入键名错位缺陷");
if (!repaired) fatal("自证夹具构造失败", "真实源码已无零消费键 —— 若确已修好，请把本门的 repaired 夹具改为合成样本");

K.proveDetector(check, fatal, {
    name: "S-1/S-2 零消费与键名错位",
    detector: function (copy) {
        const r = detect(copy);
        if (!r) return [];
        // 自证只针对 S-1/S-1b/S-2：S-3 是另一族判据（数据表写入方），
        // 修复夹具不会去补写入点，把它算进来会让绿向永远不成立 —— 这不是探测器失效，
        // 是自证范围没划清。分开自证，各自独立。
        return r.findings.filter(function (f) { return f.id === "S-1" || f.id === "S-1b" || f.id === "S-2"; });
    },
    defect: defect,
    repaired: repaired,
});

// S-3 单独自证：构造一份「表读得到、写点被删」的副本，必须报红
const s3Defect = (function () {
    const t = K.mask(rawSrc);
    const readRe = /\b(?:readJsonStore|readJsonArrayStore|readOwnedStore)\s*\(\s*["']([A-Za-z0-9_]+)["']/g;
    let m, first = null;
    while ((m = readRe.exec(t.code)) !== null) { first = m[1]; break; }
    if (!first) return null;
    const esc = first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cleaned = rawSrc
        .replace(new RegExp("(?:setItem|writeJsonStore|writeJsonArrayStore|writeOwnedStore)\\s*\\(\\s*[\"']" + esc + "[\"']", "g"), "__gateRemovedWrite(0, \"" + first + "\"")
        .replace(new RegExp("[\"']" + esc + "[\"']\\s*\\]\\s*=", "g"), "__gateRemovedWrite2 =");
    if (cleaned === rawSrc) return null;
    return { raw: cleaned, code: K.mask(cleaned).code };
})();
if (s3Defect) {
    const f = detect(s3Defect).findings.filter(function (x) { return x.id === "S-3"; });
    check("S-3 探测器双向自证", "删掉数据表写入点必红", f.length > 0,
        f.length ? "defect S-3 findings=" + f.length + "，首条=" + f[0].key : "未报红（探测器失效）");
} else {
    run.skip("S-3 探测器双向自证", "源码里没有可定位的表写入点，无法构造夹具");
}

run.finish();
