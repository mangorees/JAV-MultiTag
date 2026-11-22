#!/usr/bin/env node
/*
 * verify_phase1_sixstate_settings.js —— T23 B4 第 1 轮「Z22 设置中心」实现门（t69）
 *
 * 依据：notes/V0.01/033 §3 #36/#37/#38、§4 B4、§7 G5/G7、§10 B4-1..B4-5、§11 C5/U1/S7/S8/D10/I4/I5/I11；
 *       notes/V0.01/025 §4.1（页签树）/§4.2（控件类型词表）/§4.3-§4.6（149 项四表）/§4.7（通用能力）/§5.1（D10）。
 *
 * 门型：常驻结构断言（S 段）+ gate 武装后的行为断言（B 段）。
 *   - S 段：随时跑，只读源码；基线（Z22 未落地）必须**红得对**（红在「Z22 缺失」而不是红在别的）。
 *   - B 段：JAVMT_T23_SETTINGS_READY=1 时，用 vm 在沙箱里**求值真实源码的 Z19+Z20+Z22 段**，
 *     跑「写入→读回闭环 / 即时预览回调 / 逐页签恢复默认 / 状态写入口闭环」四条行为判定；
 *     另用**整份 src 的沙箱副本 + 注入只读探针**，验证「bootstrap 之后状态写入口确实已注册（非 null）」。
 *
 * 只读边界：本门**不改 src/、不改 state/**；负对照在 %TEMP% 的副本上做。
 * env：JAVMT_SRC=<abs> 指定被测 src；JAVMT_T23_SETTINGS_READY=1 打开 B 段。
 */

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");
const READY = process.env.JAVMT_T23_SETTINGS_READY === "1";

// ---------------------------------------------------------------------------
// 0. 累加器
// ---------------------------------------------------------------------------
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
    else { failures.push({ id: id, name: name, detail: detail }); console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : "")); }
}
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}
function skip(id, name, reason) {
    skips.push({ id: id, name: name, reason: reason });
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}

// ---------------------------------------------------------------------------
// 1. 区段切分 + 计数工具
// ---------------------------------------------------------------------------
// 086/F2：必须识别 `[Z04 追加]` 这类追加段标记，否则追加段会被并进上一个区的切片。
const ZONE_RE = /\/\/\s*=+\s*\[(Z\d{2})(?:\s+追加)?\]/g;
function zones() {
    const out = [];
    let m;
    ZONE_RE.lastIndex = 0;
    while ((m = ZONE_RE.exec(SRC_TEXT))) out.push({ id: m[1], index: m.index });
    return out;
}
function zoneRegion(id) {
    const zs = zones();
    const at = zs.findIndex(function (z) { return z.id === id; });
    if (at < 0) return null;
    const start = zs[at].index;
    const end = at + 1 < zs.length ? zs[at + 1].index : SRC_TEXT.length;
    return { id: id, text: SRC_TEXT.slice(start, end), start: start, end: end };
}
function count(text, re) {
    const r = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags);
    let n = 0, m;
    while ((m = r.exec(text)) !== null) { n++; if (m.index === r.lastIndex) r.lastIndex++; }
    return n;
}
/**
 * 去掉注释（块注释 + 行注释），用于「只查代码不查注释」的判定。
 * 注意：**必须保持行数不变** —— 注释内容用空格替换而不是删除，否则行号会整体前移，
 * 导致「行号 → 区号」映射错位（曾把 Z13 的装配点误判成 Z24）。
 */
function stripComments(text) {
    const src = String(text == null ? "" : text);
    const out = src.replace(/\/\*[\s\S]*?\*\//g, function (m) {
        return m.replace(/[^\n]/g, " ");
    });
    return out.split(/\r?\n/).map(function (line) {
        const at = line.indexOf("//");
        return at >= 0 ? line.slice(0, at) : line;
    }).join("\n");
}
/**
 * 行号 → 区号（1-based 行号）。
 *
 * 口径（t74 的 verify_zone_regex_policy.js Z2-3 / Z4-1 判定）：
 *   这里**必须不收口**「追加」段 —— 收口后 `[Z04 追加]` 会被当成独立区，
 *   于是 Z04 在 map 里出现两次（L296 与追加段处），追加段覆盖的那几十行会被
 *   判成 Z04 而不是它们真正所属的区。任何将来落进该区间的调用点都会被判错区
 *   （结构不安全，「恰好没踩」不等于安全）。
 *   同文件的 ZONE_RE（整段求值用）**要收口**，两者归属不同类，不可互相照搬。
 */
const ZONE_LINE_RE = /\/\/\s*=+\s*\[(Z\d{2})\]/g;
const zoneLineMap = [];
(function buildZoneLineMap() {
    let m;
    ZONE_LINE_RE.lastIndex = 0;
    while ((m = ZONE_LINE_RE.exec(SRC_TEXT))) {
        zoneLineMap.push({ id: m[1], line: SRC_TEXT.slice(0, m.index).split("\n").length });
    }
})();
function zoneOfLine(line) {
    let cur = "?";
    for (let i = 0; i < zoneLineMap.length; i++) {
        if (zoneLineMap[i].line <= line) cur = zoneLineMap[i].id; else break;
    }
    return cur;
}

// 站点选择器字面量（必须双引号写法；注释里的反引号写法不算命中）。
const SITE_SELECTOR_LITERALS = /"\.tags"|"\.item-tag"|"\.photo-info"|"\.masonry"|"\.movie-list"|"\.tabs"|"#mag-submit-show"/g;
// 标注动作热键的 6 个绑定键名 —— 裁定 S7：Z22 内不得出现这些字面量，一律由 Z19 STATUS_HOTKEY_KEYS 派生。
const ACTION_HOTKEY_KEYS = ["filterHotKey", "favoriteHotKey", "hasDownHotKey", "hasWatchHotKey", "waitDownHotKey", "noResourceHotKey"];
// D10 的 11 个逐站启用键（025 §5.1 扩充登记）。
const SITE_ENABLED_KEYS = [
    "javdb.com__enabled", "www.javbus.com__enabled", "onejav.com__enabled", "avbase.net__enabled",
    "fc2cmadb.com__enabled", "fc2db.com__enabled", "javday.app__enabled", "jav321.com__enabled",
    "javranking.cc__enabled", "fd2ppv.cc__enabled", "fc2db.net__enabled"
];
// 三处描述性占位 → 本实现具体键名（裁定②）。
const PLACEHOLDER_KEYS = ["showSortToggleBtn", "jhs_sortMethod", "enableMediaTool"];
// §4.2 控件类型词表 + 分组/子页签/只读三类结构行。
// 注：025 §4.3-§4.6 的四张表里，文本类控件带了细分后缀（URL / 密码型 / 序列），
// 取色器那一行是「取色器 + 文本输入（并存）」。这些是 §4.2 七类词表的**细分标注**，
// 判定时按「基础类型」归一（URL/密码型/序列 → 文本输入；并存 → 取色器 与 文本输入 都算通过）。
const CONTROL_TYPES = [
    "开关", "下拉", "数字输入", "文本输入", "文本域", "取色器", "按钮",
    "分组标题", "子页签标题", "只读文本"
];
/** 把 025 表里的细分控件类型归一到 §4.2 基础词表。 */
function baseControlType(raw) {
    const t = String(raw || "");
    if (t.indexOf("取色器") === 0) return "取色器";
    if (t.indexOf("文本输入") === 0) return "文本输入";
    return t;
}

// ---------------------------------------------------------------------------
// 2. S 段：常驻源码结构断言
// ---------------------------------------------------------------------------
section("S 常驻源码结构断言（随时跑；区序 / 红线 / 149 计数 / 页签 / 键位 / 接线点）");

const Z19 = zoneRegion("Z19");
const Z20 = zoneRegion("Z20");
const Z21 = zoneRegion("Z21");
const Z22 = zoneRegion("Z22");
const Z24 = zoneRegion("Z24");
const Z13 = zoneRegion("Z13");
const Z22_CODE = stripComments(Z22 ? Z22.text : "");

check("S-1", "Z22 设置中心区存在且归属 ui-eng",
    !!Z22 && /====\s*\[Z22\][^\n]*ui-eng/.test(Z22.text.split("\n").slice(0, 6).join("\n")),
    Z22 ? "Z22 区头未标注 ui-eng" : "未找到 Z22 区段");

const orderIds = zones().map(function (z) { return z.id; });
function idxOf(id) { return orderIds.indexOf(id); }
check("S-2", "区序正确：Z19 < Z20 < Z21 < Z22 < Z24 < Z13（Z13 恒最后）",
    idxOf("Z19") >= 0 && idxOf("Z20") > idxOf("Z19") && idxOf("Z21") > idxOf("Z20")
    && idxOf("Z22") > idxOf("Z21") && idxOf("Z24") > idxOf("Z22") && idxOf("Z13") > idxOf("Z24")
    && orderIds[orderIds.length - 1] === "Z13",
    "实际区序：" + orderIds.join(" > "));

// ---- 页签：4 个，不新开第 5 个（裁定 C5） ----
function tabLabels() {
    if (!Z22) return [];
    const m = /const\s+SETTINGS_TABS\s*=\s*Object\.freeze\(\[([\s\S]*?)\n\s*\]\);/.exec(Z22.text);
    if (!m) return [];
    const out = [];
    const re = /label:\s*"([^"]+)"/g;
    let mm;
    while ((mm = re.exec(m[1])) !== null) out.push(mm[1]);
    return out;
}
const labels = tabLabels();
eq("S-3", "设置中心页签数 = 4（裁定 C5：不新开第 5 页签）", labels.length, 4);
eq("S-3b", "4 个页签标签 = 标注 / 站点 / 排序 / 番号查重", labels.join("|"), "标注|站点|排序|番号查重");
check("S-3c", "页签声明里不含第 5 个旧面板入口（数据备份/清理缓存/定时任务/屏蔽配置/快捷键配置）",
    !/label:\s*"(数据备份|清理缓存|定时任务|屏蔽配置|快捷键配置)"/.test(Z22 ? Z22.text : ""),
    "旧面板必须按 C5 并入 4 个页签的子分组，不得单开页签");

// ---- 149 计数：四张表分别 47 / 59 / 8 / 35 ----
function rowCount(arrayName) {
    if (!Z22) return 0;
    const re = new RegExp("const\\s+" + arrayName + "\\s*=\\s*\\[([\\s\\S]*?)\\n\\s*\\];");
    const m = re.exec(Z22.text);
    if (!m) return 0;
    return count(m[1], /\{ l:/g);
}
const nAnnotation = rowCount("SETTINGS_ROWS_ANNOTATION");
const nSite = rowCount("SETTINGS_ROWS_SITE");
const nSort = rowCount("SETTINGS_ROWS_SORT");
const nDuplicate = rowCount("SETTINGS_ROWS_DUPLICATE");
eq("S-4", "「标注」页签设置行数 = 47", nAnnotation, 47);
eq("S-4b", "「站点」页签设置行数 = 59", nSite, 59);
eq("S-4c", "「排序」页签设置行数 = 8", nSort, 8);
eq("S-4d", "「番号查重」页签设置行数 = 35", nDuplicate, 35);
eq("S-4e", "设置项总数 = 149（裁定 U1：标注 47 + 站点 59 + 排序 8 + 查重 35）",
    nAnnotation + nSite + nSort + nDuplicate, 149);

// ---- D10：11 个逐站启用键，默认 yes ----
const enabledRows = SITE_ENABLED_KEYS.map(function (k) {
    const re = new RegExp("\\{ l: \"[^\"]+\", k: \"" + k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\", c: \"开关\", d: \"yes\" \\}");
    return { key: k, found: Z22_CODE.indexOf(re.source.slice(1, -1)) >= 0 || new RegExp(re.source).test(Z22_CODE) };
});
const missingEnabled = enabledRows.filter(function (r) { return !r.found; }).map(function (r) { return r.key; });
eq("S-5", "D10：11 个 <origin>__enabled 逐站启用键全部存在且默认 yes", missingEnabled.length, 0);

// ---- 两新开关 ----
check("S-6", "两新开关存在：显示待下载条目（showWaitDownItem）/ 显示暂无资源条目（showNoResourceItem）",
    /k:\s*"showWaitDownItem"/.test(Z22_CODE) && /k:\s*"showNoResourceItem"/.test(Z22_CODE),
    "两新开关缺失");

// ---- S7：6 个标注动作热键行由 Z19 派生，Z22 内 0 次键名字面量 ----
const actionHotkeyRows = count(Z22_CODE, /hk:\s*"(filter|favorite|hasDown|hasWatch|waitDown|noRes)"\s*,\s*hkSrc:\s*"action"/g);
eq("S-7", "S7：标注动作热键行 = 6（由 Z19 STATUS_HOTKEY_KEYS 派生）", actionHotkeyRows, 6);
const hotkeyLiteralHits = ACTION_HOTKEY_KEYS.filter(function (k) {
    return new RegExp("\\b" + k + "\\b").test(Z22_CODE);
});
eq("S-7b", "S7：Z22 内 0 次出现 6 个标注动作热键键名字面量（只查代码、不查注释）", hotkeyLiteralHits.length, 0);
check("S-7c", "S7：Z22 消费 Z19 的 STATUS_HOTKEY_KEYS（派生入口存在）",
    /STATUS_HOTKEY_KEYS\[/.test(Z22_CODE), "未从 Z19 派生热键键名");

// ---- I4 / I5 / W2 / 站点字面量 ----
eq("S-8", "I4：Z22 段内 0 次直接写 car_list.status", count(Z22_CODE, /car_list\.status\s*=/g), 0);
eq("S-8b", "I4：Z22 段内 0 次写库调用（saveCar/updateCarInfo/removeCar）",
    count(Z22_CODE, /(saveCar|updateCarInfo|removeCar)\s*\(/g), 0);
eq("S-9", "I5：Z22 段内 0 次 .hide()/.remove()/.css('display')/.sort(",
    count(Z22_CODE, /\.hide\(\)|\.remove\(\)|\.css\('display'|\.sort\(/g), 0);
eq("S-10", "W2/I11：buildStatusTagHtml 全工程定义数 = 1", count(SRC_TEXT, /function\s+buildStatusTagHtml\s*\(/g), 1);
eq("S-10b", "W2/I11：唯一一定义在 Z19 内", Z19 ? count(Z19.text, /function\s+buildStatusTagHtml\s*\(/g) : 0, 1);
eq("S-10c", "W2/I11：Z22 内无第二份定义", Z22_CODE ? count(Z22_CODE, /function\s+buildStatusTagHtml\s*\(/g) : 0, 0);
eq("S-11", "站点选择器字面量不进 Z22（挂载点只由 Z19 常量表/适配器声明）",
    count(Z22_CODE, SITE_SELECTOR_LITERALS), 0);

// ---- 「恢复本页签默认」：每页签 1 个，且文案与作用范围一致 ----
const restoreCount = count(Z22_CODE, /l:\s*"恢复本页签默认"/g);
eq("S-12", "「恢复本页签默认」按钮 = 4（每页签 1 个，裁定①）", restoreCount, 4);
check("S-12b", "「恢复本页签默认」绑定 restore-tab 动作（作用范围 = 该页签全部项）",
    count(Z22_CODE, /a:\s*"restore-tab"/g) === 4, "restore-tab 动作数 != 4");
check("S-12c", "恢复默认按钮文案不是「恢复本组默认」（裁定①：文案必须与作用范围一致）",
    !/恢复本组默认/.test(Z22_CODE), "Z22 内仍出现「恢复本组默认」");

// ---- 追加 1：registerStatusWriter 的生产调用点 ----
const srcCode = stripComments(SRC_TEXT);
eq("S-13", "追加1：registerStatusWriter( 全文计数 = 2（定义 1 + 调用 1）",
    count(srcCode, /registerStatusWriter\s*\(/g), 2);
// T95 步骤⑤：T32 Z16 起生产调用点是「包装 writer」——createStatusWriter() 结果先存
// _baseStatusWriter，再 registerStatusWriter(function(payload){ const result=_baseStatusWriter(payload);
// …; return result; })，不再是单行字面。检测口径相应放宽为「定位非定义调用点 + 验真实 writer」，
// 但仍须能区分真包装与空壳（S-13d），不是把断言删掉换取绿灯。
const srcLines = srcCode.split("\n");
const writerCallLines = [];
srcLines.forEach(function (line, i) {
    if (/registerStatusWriter\s*\(/.test(line) && !/function\s+registerStatusWriter\s*\(/.test(line)) writerCallLines.push(i + 1);
});
eq("S-13b", "追加1：生产调用点恰好 1 处", writerCallLines.length, 1);
if (writerCallLines.length === 1) {
    eq("S-13c", "追加1：调用点在 Z13（bootstrap 装配点）", zoneOfLine(writerCallLines[0]), "Z13");
    // S-13d：真包装 vs 空壳。窗口内必须同时出现 createStatusWriter() 构造，且
    // 要么字面直挂，要么包装函数里调用了 writer 并把 result 回传。
    const wStart = Math.max(0, writerCallLines[0] - 5);
    const wEnd = Math.min(srcLines.length, writerCallLines[0] + 8);
    const win = srcLines.slice(wStart, wEnd).join("\n");
    const hasBaseWriter = /createStatusWriter\s*\(\s*\)/.test(win);
    const usesLiteral = /registerStatusWriter\s*\(\s*createStatusWriter\s*\(\s*\)\s*\)/.test(win);
    const invokesBase = /\bresult\s*=\s*[A-Za-z_$][\w$]*\s*\([^)]*\)/.test(win);
    const returnsResult = /\breturn\s+result\b/.test(win);
    check("S-13d", "追加1：生产调用点用真实 writer（字面直挂或包装调用且回传 result，非空壳）",
        hasBaseWriter && (usesLiteral || (invokesBase && returnsResult)),
        "调用点窗口未同时含 createStatusWriter() 与结果调用/返回（空壳包装）");
}

// ---- 追加 2：L2415 那类自引用初始化已消失 ----
check("S-14", "追加2：0 处 `= opt.settings && … ? settings : {}` 自引用初始化（TDZ）",
    !/=\s*opt\.settings\s*&&\s*typeof\s+opt\.settings\s*===\s*"object"\s*\?\s*settings\s*:/.test(srcCode),
    "仍有自引用初始化残留");

// ---- 键名风格与三处占位 ----
const placeholderMissing = PLACEHOLDER_KEYS.filter(function (k) { return Z22_CODE.indexOf(k) < 0; });
eq("S-15", "裁定②：三处描述性占位已落具体键名（showSortToggleBtn / jhs_sortMethod / enableMediaTool）",
    placeholderMissing.length, 0);

// ---- 不新增 @require；不出现 GM_ 字面量（storage A6 红线） ----
eq("S-16", "未新增 @require（001 §8：只允许 jquery 3.7.1）",
    count(SRC_TEXT, /@require\s+https?:\/\//g), 1);
eq("S-16b", "源码 0 处 GM_* 字面量调用（storage A6 红线）",
    count(srcCode, /\bGM_(?:set|get|list|remove)Value\b/g), 0);

// ---- 控件类型词表 ----
const badControl = [];
["SETTINGS_ROWS_ANNOTATION", "SETTINGS_ROWS_SITE", "SETTINGS_ROWS_SORT", "SETTINGS_ROWS_DUPLICATE"].forEach(function (name) {
    if (!Z22) return;
    const re = new RegExp("const\\s+" + name + "\\s*=\\s*\\[([\\s\\S]*?)\\n\\s*\\];");
    const m = re.exec(Z22.text);
    if (!m) return;
    // 只取行内的 `c: "…"` 字段（不能匹配 `hk:` / `hkSrc:` / `d:` 等别的键）。
    const cre = /[{,]\s*c:\s*"([^"]+)"/g;
    let mm;
    while ((mm = cre.exec(m[1])) !== null) {
        if (CONTROL_TYPES.indexOf(baseControlType(mm[1])) < 0) badControl.push(name + ":" + mm[1]);
    }
});
eq("S-17", "全部设置行的控件类型都在 §4.2 词表内（开关/下拉/数字输入/文本输入/文本域/取色器/按钮 + 3 类结构行）",
    badControl.length, 0);

// ---- 绑定键唯一（同一页签内不重复） ----
const dupKeys = [];
["SETTINGS_ROWS_ANNOTATION", "SETTINGS_ROWS_SITE", "SETTINGS_ROWS_SORT", "SETTINGS_ROWS_DUPLICATE"].forEach(function (name) {
    if (!Z22) return;
    const re = new RegExp("const\\s+" + name + "\\s*=\\s*\\[([\\s\\S]*?)\\n\\s*\\];");
    const m = re.exec(Z22.text);
    if (!m) return;
    const seen = Object.create(null);
    const kre = /[{,]\s*k:\s*"([^"]+)"/g;
    let mm;
    while ((mm = kre.exec(m[1])) !== null) {
        if (seen[mm[1]]) dupKeys.push(name + ":" + mm[1]);
        seen[mm[1]] = true;
    }
});
eq("S-18", "同一页签内绑定键无重复", dupKeys.length, 0);

// ---------------------------------------------------------------------------
// 2b. S 段追加：T23 B4 第 2 轮 —— Z23 历史面板（S9 防线）+ N12 热键注册接线
// ---------------------------------------------------------------------------
const Z23 = zoneRegion("Z23");
const Z23_CODE = stripComments(Z23 ? Z23.text : "");

check("S-19", "Z23 历史与鉴定记录区存在且归属 ui-eng",
    !!Z23 && /====\s*\[Z23\][^\n]*ui-eng/.test(Z23.text.split("\n").slice(0, 8).join("\n")),
    Z23 ? "Z23 区头未标注 ui-eng" : "未找到 Z23 区段");
check("S-20", "区序正确：Z19 < Z20 < Z21 < Z22 < Z23 < Z24 < Z13（Z13 恒最后）",
    idxOf("Z23") > idxOf("Z22") && idxOf("Z24") > idxOf("Z23") && idxOf("Z13") > idxOf("Z24")
    && orderIds[orderIds.length - 1] === "Z13",
    "实际区序：" + orderIds.join(" > "));

// S9 防线：四处「按 status 分派」全部落齐，漏一处 = 历史与列表页不一致
const S9_PARTS = [
    { fn: "buildHistoryFilterOptions", what: "筛选项 7 个（所有 + 六态）" },
    { fn: "buildHistoryStatusCell", what: "状态列 6 态" },
    { fn: "buildHistoryStatusOptions", what: "编辑下拉 6 态" },
    { fn: "buildHistoryBatchActions", what: "批量按钮 6 态" }
];
S9_PARTS.forEach(function (p, i) {
    check("S-21" + "abcd".charAt(i), "S9：Z23 内 " + p.fn + " 存在（" + p.what + " 按 status 分派）",
        Z23_CODE.indexOf("function " + p.fn + "(") >= 0, "缺少 " + p.fn);
});
check("S-22", "S9：Z23 的六态顺序派生自 Z19（STATUS_PRIORITY_ORDER），不手写第二份六态表",
    /STATUS_PRIORITY_ORDER\s*\.\s*slice\(\)/.test(Z23_CODE) && !/\[\s*"filter"\s*,\s*"noRes"/.test(Z23_CODE),
    "Z23 未从 Z19 派生六态顺序，或手写了第二份六态表");
eq("S-23", "I4：Z23 段内 0 次直接写 car_list.status", count(Z23_CODE, /car_list\.status\s*=/g), 0);
eq("S-24", "I4：Z23 段内 0 次写库调用（saveCar/updateCarInfo/removeCar）",
    count(Z23_CODE, /(saveCar|updateCarInfo|removeCar)\s*\(/g), 0);
eq("S-25", "I5：Z23 段内 0 次 .hide()/.remove()/.css('display')/.sort(",
    count(Z23_CODE, /\.hide\(\)|\.remove\(\)|\.css\('display'|\.sort\(/g), 0);
eq("S-26", "站点选择器字面量不进 Z23（挂载点只由 Z19 常量表/适配器声明）",
    count(Z23_CODE, SITE_SELECTOR_LITERALS), 0);
eq("S-27", "W2/I11：Z23 内无第二份 buildStatusTagHtml 定义",
    count(Z23_CODE, /function\s+buildStatusTagHtml\s*\(/g), 0);
check("S-28", "Z23 的状态写入走 Z21 的 applyStatusAction（不直接写库，I4）",
    count(Z23_CODE, /applyStatusAction\s*\(/g) >= 1, "Z23 内未调用 applyStatusAction");

// ---------------------------------------------------------------------------
// 2b. B5/B6 段：规则角标层（D3 映射表 + D4 站点差异表）+ 门禁回归层（Z12/Z13）
//     依据：captain m02948/m02952 裁定 C（C-1..C-4）；D3 映射表归 Z19、
//     `"" → null`（未命中不兜底）、`IS_SINGLE_CAR_FILTER → rule`、
//     两张新表挂进 Z19_SIX_STATE_API（9 → 11）；C-3 口径 (c) 只接「番号规则」一条。
// ---------------------------------------------------------------------------

// ---- D3：BLOCK_REASON_TO_FLAGS 映射表在 Z19 内，且四个输入键齐全 ----
const Z19_CODE = stripComments(Z19 ? Z19.text : "");
const Z20_CODE = stripComments(Z20 ? Z20.text : "");
const BLOCK_REASON_KEYS = ["IS_SINGLE_CAR_FILTER", "IS_RULE_FILTERED", "IS_KEYWORD_FILTER", "IS_ACTOR_FILTER"];
check("S-35", "D3：Z19 内存在 BLOCK_REASON_TO_FLAGS 映射表",
    /const\s+BLOCK_REASON_TO_FLAGS\s*=\s*Object\.freeze\(/.test(Z19_CODE),
    "Z19 内未找到 BLOCK_REASON_TO_FLAGS");
eq("S-35b", "D3：映射表登记了 Z14 产出的全部四个枚举值",
    BLOCK_REASON_KEYS.filter(function (k) {
        return !new RegExp(k + "\\s*:").test(Z19_CODE);
    }).length, 0);
check("S-35c", "D3：映射表把未命中（空串）映射为 null（裁定：\"\" 不兜底成 rule）",
    /""\s*:\s*null/.test(Z19_CODE), "空串未映射为 null");
check("S-35d", "D3：IS_ACTOR_FILTER 映射为 null（无性别 → 不渲染，不猜性别）",
    /IS_ACTOR_FILTER\s*:\s*null/.test(Z19_CODE), "IS_ACTOR_FILTER 未映射为 null");
check("S-35e", "D3：IS_SINGLE_CAR_FILTER 与 IS_RULE_FILTERED 都映射到 rule 角标",
    /IS_SINGLE_CAR_FILTER\s*:\s*"rule"/.test(Z19_CODE)
    && /IS_RULE_FILTERED\s*:\s*"rule"/.test(Z19_CODE), "两个枚举未都映射到 rule");
check("S-35f", "D3：映射表上方写明跨区耦合（Z14 新增 reason 值需同步登记）",
    /Z14/.test(Z19 ? Z19.text : "") && /登记/.test(Z19 ? Z19.text : ""),
    "映射表缺少跨区耦合声明");

// ---- D4：STATUS_TAG_SITE_QUIRK 站点差异表 ----
check("S-36", "D4：Z19 内存在 STATUS_TAG_SITE_QUIRK 站点差异表",
    /const\s+STATUS_TAG_SITE_QUIRK\s*=\s*Object\.freeze\(/.test(Z19_CODE),
    "Z19 内未找到 STATUS_TAG_SITE_QUIRK");
check("S-36b", "D4：buildStatusTagHtml 已改为查表（不再硬写 o.site === \"javbus\"）",
    !/o\.site\s*===\s*"javbus"/.test(Z19_CODE), "buildStatusTagHtml 仍硬写站点比较");
check("S-36c", "D4：buildStatusTagHtml 仍消费 STATUS_TAG_SITE_QUIRK",
    /STATUS_TAG_SITE_QUIRK/.test(Z19_CODE), "未消费 STATUS_TAG_SITE_QUIRK");

// ---- 裁定③：两张新表挂进 Z19_SIX_STATE_API（9 → 11）----
eq("S-37", "裁定③：Z19_SIX_STATE_API 导出键数 = 11（9 + BLOCK_REASON_TO_FLAGS + STATUS_TAG_SITE_QUIRK）",
    (function () {
        const m = /Z19_SIX_STATE_API\s*=\s*Object\.freeze\(\{([\s\S]*?)\n\s*\}\);/.exec(Z19_CODE);
        return m ? count(m[1], /^\s*[A-Za-z_$][\w$]*\s*:/gm) : 0;
    })(), 11);
check("S-37b", "裁定③：Z19_SIX_STATE_API 里挂了 BLOCK_REASON_TO_FLAGS",
    /BLOCK_REASON_TO_FLAGS\s*:\s*BLOCK_REASON_TO_FLAGS/.test(Z19_CODE), "未挂 BLOCK_REASON_TO_FLAGS");
check("S-37c", "裁定③：Z19_SIX_STATE_API 里挂了 STATUS_TAG_SITE_QUIRK",
    /STATUS_TAG_SITE_QUIRK\s*:\s*STATUS_TAG_SITE_QUIRK/.test(Z19_CODE), "未挂 STATUS_TAG_SITE_QUIRK");

// ---- C-3 口径 (c)：规则角标接「番号规则」一条（readCodeRules 自带回落，不需 ctx 生产者）----
check("S-38", "C-3：Z20 消费 Z19 的规则角标查表（flags 不再恒空）",
    /resolveBlockReasonFlag|resolveStatusTagStyle\(\s*status\s*,\s*flags/.test(Z20_CODE),
    "Z20 未消费 Z19 的规则角标查表");
check("S-38b", "C-3：Z20 走 Z14 的号码规则判定（isCodeRuleBlocked / readCodeRules 口径）",
    /isCodeRuleBlocked|readCodeRules/.test(Z20_CODE), "Z20 未接番号规则判定");
check("S-38c", "C-3：Z20 未引入屏蔽词 / 演员黑名单数据源（缺数据源，本轮恒 false）",
    !/filter_keyword_title|filter_keyword_review|blacklist_car_list/.test(Z20_CODE),
    "Z20 不得在本轮引入屏蔽词/黑名单读取");
check("S-38d", "C-3：Z20 的 resolveStatusTagStyle 真传了 flags（规则角标可命中第 7 级）",
    !/resolveStatusTagStyle\(\s*status\s*,\s*\{\s*\}\s*\)/.test(Z20_CODE),
    "resolveStatusTagStyle 仍传空 flags");

// ---- B6-1：Z12 selfCheck 增六态一致性快照 ----
const Z12 = zoneRegion("Z12");
check("S-39", "B6：Z12 的 selfCheck() 增六态一致性快照字段",
    !!Z12 && /sixState|six_state|sixStateSnapshot/i.test(Z12.text), "Z12 内未见六态快照字段");
check("S-39b", "B6：Z12 内不新增第二份六态样式表（只引用 Z19）",
    !/const\s+SIX_STATE_TAG_STYLES\s*=/.test(Z12 ? Z12.text : ""), "Z12 内出现了第二份六态样式表");

// ---- B6-2：Z13 装配顺序可断言 ----
const Z13_CODE = stripComments(Z13 ? Z13.text : "");
const BOOT_ORDER = ["registerStatusActionDispatcher", "registerStatusWriter", "mountSettingsEntry", "mountHistoryEntry", "mountListPageUi"];
const bootPos = BOOT_ORDER.map(function (fn) { return Z13_CODE.indexOf(fn + "("); });
check("S-40", "B6：Z13 内 5 个装配步骤齐备",
    bootPos.every(function (p) { return p >= 0; }), "缺装配步骤：" + BOOT_ORDER.join(","));
check("S-40b", "B6：Z13 装配顺序 = 派发器 → 写入口 → 设置入口 → 历史入口 → 列表页主链",
    bootPos.every(function (p, i) { return i === 0 || p > bootPos[i - 1]; }),
    "实际顺序位置：" + bootPos.join(" < "));

// ---- B6-3：083 白名单 4 条已接线项已移除 ----
eq("S-41", "B6：083 白名单里已无 runListPageMainChain/shouldSkipToolBoxInsert/bindListPageContextMenu/dispatchStatusAction",
    ["runListPageMainChain", "shouldSkipToolBoxInsert", "bindListPageContextMenu", "dispatchStatusAction"]
        .filter(function (fn) {
            const w = fs.readFileSync(path.join(__dirname, "verify_no_dead_wiring.js"), "utf8");
            return new RegExp('name:\\s*"' + fn + '"').test(w);
        }).length, 0);

// N12：热键注册接线（registerStatusHotkeys / resolveStatusHotkeyTrigger 须在 Z13 有真实调用点）
eq("S-29", "N12：registerStatusHotkeys( 全文计数 = 2（定义 1 + Z13 调用 1）",
    count(srcCode, /registerStatusHotkeys\s*\(/g), 2);
eq("S-30", "N12：resolveStatusHotkeyTrigger( 全文计数 = 2（定义 1 + Z13 调用 1）",
    count(srcCode, /resolveStatusHotkeyTrigger\s*\(/g), 2);
["registerStatusHotkeys", "resolveStatusHotkeyTrigger"].forEach(function (fn, i) {
    const callLines = [];
    srcCode.split("\n").forEach(function (line, idx) {
        if (new RegExp(fn + "\\s*\\(").test(line) && !new RegExp("function\\s+" + fn + "\\s*\\(").test(line)) {
            callLines.push(idx + 1);
        }
    });
    eq("S-3" + (1 + i), "N12：" + fn + " 的调用点恰好 1 处", callLines.length, 1);
    if (callLines.length === 1) {
        eq("S-3" + (3 + i), "N12：" + fn + " 的调用点在 Z13（bootstrap 装配点）", zoneOfLine(callLines[0]), "Z13");
    }
});

// ---------------------------------------------------------------------------
// 3. B 段：gate 武装后的行为断言
// ---------------------------------------------------------------------------
section("B 行为断言（gate=" + (READY ? "ON" : "OFF") + "；沙箱求值真实源码的 Z19+Z20+Z22 段）");

if (!READY) {
    skip("B-GATE", "B 段（设置中心行为断言）", "JAVMT_T23_SETTINGS_READY 未设为 1（Z22 尚未落地时按设计跳过）");
} else {
    check("B-GATE", "Z22 区段存在（否则不进入 B 段）", !!Z22, "未找到 Z22 区段");

    // ---- 沙箱：求值 Z19 + Z20 + Z22 三段真实源码 ----
    // 注意两点（都是门侧细节，不是源码缺陷）：
    //  1) Z20 区里**自带** registerSettingProvider / registerCarListProvider / runListPageMainChain 的真定义，
    //     会把沙箱里预置的同名桩**遮蔽**掉 → 所以「是否已注册」不能靠桩的副作用判定，
    //     改为在同一个 vm context 里再跑一段探针，读 Z20 的**词法绑定** _settingProvider / _carListProvider。
    //  2) const / let 顶层声明不会成为 sandbox 的属性 → 同理，STATUS_HOTKEY_KEYS 也要用探针读。
    const captured = { settingProvider: null, carListProvider: null, previews: [] };
    function evalZones(extra) {
        let parts = ["Z19", "Z20", "Z21", "Z22", "Z23"].map(function (id) {
            const r = zoneRegion(id);
            return r ? r.text : "";
        }).join("\n");
        const store = Object.create(null);
        const localStorageStub = {
            getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
            setItem: function (k, v) { store[k] = String(v); },
            removeItem: function (k) { delete store[k]; },
            clear: function () { Object.keys(store).forEach(function (k) { delete store[k]; }); }
        };
        const sandbox = {
            console: console,
            JSON: JSON,
            Date: Date,
            Math: Math,
            Object: Object,
            Array: Array,
            String: String,
            Number: Number,
            Boolean: Boolean,
            Error: Error,
            Set: Set,
            Map: Map,
            Promise: Promise,
            parseInt: parseInt,
            parseFloat: parseFloat,
            isNaN: isNaN,
            isFinite: isFinite,
            localStorage: localStorageStub,
            // Z11 / Z22 协作面的最小桩（真实实现不在本次求值的区段里；缺了会 ReferenceError）。
            resolveGmApi: function () { return function () {}; },
            shardKeyFor: function (k) { return "javmt_sync_shard_" + String(k); },
            STATUS_RANK: { filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1 },
            readFromAsyncStore: function () { return undefined; },
            getActiveSiteAdapter: function () {
                return { id: "javdb", mounts: { toolBox: "T", statusTagChain: ["A", "B"] } };
            },
            getBoxCarInfo: function () { return null; },
            // Z04 的 jQuery 探测/取句柄（Z23 的热键目标解析用到；真实实现不在本次求值的区段里）。
            hasJQuery: function () { return false; },
            jq: function () { return null; },
            logInfo: function () {},
            logError: function () {},
            runListPageMainChain: function () { return { ok: true, reason: "stub" }; }
        };
        // B5 段需要 Z14 的屏蔽判定三件套（isCodeRuleBlocked / resolveBlockReason / carCodeKey）。
        // 本门求值的区段不含 Z14（Z14 归 rule-eng），故从真实 src 里取 Z14 段一并求值 ——
        // 这是「按真实源码求值」而非造桩，读到的就是 rule-eng t84 落的实现。
        const z14Region = zoneRegion("Z14");
        if (z14Region) parts = parts + "\n" + z14Region.text;
        Object.keys(extra || {}).forEach(function (k) { sandbox[k] = extra[k]; });
        sandbox.globalThis = sandbox;
        vm.createContext(sandbox);
        vm.runInContext(parts, sandbox, { filename: "Z19+Z20+Z22" });
        return sandbox;
    }
    /** 在同一个 vm context 里读词法绑定（const / let 顶层声明不是 sandbox 属性）。 */
    function lex(sandbox, expr) {
        return vm.runInContext(expr, sandbox);
    }

    let sb = null;
    try {
        sb = evalZones({});
        check("B-LOAD", "Z19+Z20+Z22 段在沙箱里求值成功", true, "");
    } catch (e) {
        check("B-LOAD", "Z19+Z20+Z22 段在沙箱里求值成功", false, String(e && e.message || e));
    }

    if (sb) {
        // ---- B-1 模型：4 页签 / 149 项 / 行数分布 ----
        const model = sb.buildSettingsModel();
        eq("B-1", "模型页签数 = 4", model.tabs.length, 4);
        const counts = model.tabs.map(function (t) { return t.rows.length; });
        eq("B-1b", "模型行数分布 = 47/59/8/35", counts.join("/"), "47/59/8/35");
        eq("B-1c", "模型设置项总数 = 149", model.tabs.reduce(function (n, t) { return n + t.rows.length; }, 0), 149);

        // ---- B-2 D10：11 个逐站启用键默认 yes ----
        const siteTab = model.tabs.filter(function (t) { return t.id === "site"; })[0];
        const enabledRowsModel = SITE_ENABLED_KEYS.map(function (k) {
            const row = siteTab.rows.filter(function (r) { return r.key === k; })[0];
            return row ? { key: k, ok: row.default === "yes" && row.value === "yes" } : { key: k, ok: false };
        });
        const badEnabled = enabledRowsModel.filter(function (r) { return !r.ok; }).map(function (r) { return r.key; });
        eq("B-2", "B-2：D10 的 11 个逐站启用键默认 yes", badEnabled.length, 0);

        // ---- B-3 六个动作热键行的键名与 Z19 同源 ----
        const annTab = model.tabs.filter(function (t) { return t.id === "annotation"; })[0];
        const actionRows = annTab.rows.filter(function (r) {
            return ACTION_HOTKEY_KEYS.indexOf(r.key) >= 0;
        });
        eq("B-3", "B-3：6 个动作热键行的绑定键 === Z19 STATUS_HOTKEY_KEYS", actionRows.length, 6);
        const z19Keys = lex(sb, "STATUS_HOTKEY_KEYS") || {};
        const keyMismatch = actionRows.filter(function (r) {
            for (const k in z19Keys) { if (z19Keys[k] === r.key) return false; }
            return true;
        });
        eq("B-3b", "B-3：每个动作热键行都能在 Z19 表里找到对应项", keyMismatch.length, 0);

        // ---- B-4 写入→读回闭环 ----
        const saved = sb.saveSettingValue("showWaitDownItem", "no");
        check("B-4", "B-4：写入设置项返回 ok", saved && saved.ok === true, JSON.stringify(saved));
        eq("B-4b", "B-4：写入后可读回同一值", sb.readStoredSettings().showWaitDownItem, "no");
        // Z20 的 registerSettingProvider 是真定义（会遮蔽沙箱桩）→ 直接读它的词法绑定 _settingProvider。
        const settingProviderFn = lex(sb, "typeof _settingProvider === 'function' ? _settingProvider : null");
        check("B-4c", "B-4：Z20 的 setting 读取入口已由 Z22 注册（读端同批，裁定 S8）",
            typeof settingProviderFn === "function", "registerSettingProvider 未被调用");
        if (typeof settingProviderFn === "function") {
            eq("B-4d", "B-4：注册进 Z20 的读取入口返回刚写入的值",
                settingProviderFn().showWaitDownItem, "no");
        }

        // ---- B-5 即时预览回调生效 ----
        let previewCalls = 0;
        let previewKeys = [];
        sb.registerSettingsPreview(function (keys) { previewCalls++; previewKeys = keys || []; });
        sb.saveSettingValue("movieShowType", "visibility");
        check("B-5", "B-5：改设置触发即时预览回调（001 §11 #36）", previewCalls >= 1, "回调次数 " + previewCalls);
        check("B-5b", "B-5：预览回调收到变更键", previewKeys.indexOf("movieShowType") >= 0, JSON.stringify(previewKeys));

        // ---- B-6 「恢复本页签默认」作用范围 === 文案 ----
        sb.saveSettingValue("showWaitDownItem", "no");   // 标注页签
        sb.saveSettingValue("httpTimeout", "9999");       // 站点页签
        sb.saveSettingValue("aggregateTopN", "7");        // 排序页签
        const restored = sb.restoreTabDefaults("site");
        check("B-6", "B-6：恢复站点页签默认返回 ok", restored && restored.ok === true, JSON.stringify(restored));
        const after = sb.readStoredSettings();
        eq("B-6b", "B-6：站点页签的项回到默认值", after.httpTimeout, "5000");
        eq("B-6c", "B-6：其它页签的项不受影响（标注页签）", after.showWaitDownItem, "no");
        eq("B-6d", "B-6：其它页签的项不受影响（排序页签）", after.aggregateTopN, "7");
        check("B-6e", "B-6：恢复默认只影响该页签（changed 键全在站点页签内）",
            restored.changed.every(function (k) { return SITE_ENABLED_KEYS.indexOf(k) >= 0 || k === "httpTimeout" || k === "httpRetryCount" || k === "enableClog" || k === "clogMsgCount" || k === "checkConcurrencyCount" || k === "checkRequestSleep" || k === "enableCheckBlacklist" || k === "checkBlacklist_intervalTime" || k === "checkBlacklist_ruleTime" || k === "enableCheckFavoriteActress" || k === "checkFavoriteActress_IntervalTime" || k === "enableCheckNewVideo" || k === "checkNewVideo_intervalTime" || k === "checkNewVideo_ruleTime" || k === "javDbUrl" || k === "javBusUrl" || k === "missAvUrl" || k === "jableUrl" || k === "avgleUrl" || k === "javTrailersUrl" || k === "av123Url" || k === "supJavUrl" || k === "enableLoadActressInfo" || k === "enableLoadOtherSite" || k === "enableLoadScreenShot" || k === "enableLoadPreviewVideo" || k === "enable115Match" || k === "enableVerticalModel" || k === "webDavUrl" || k === "webDavUsername" || k === "webDavPassword"; }),
            JSON.stringify(restored.changed));

        // ---- B-7 状态写入口闭环（car_list 读取入口 + writer 落库） ----
        const writer = sb.createStatusWriter();
        const wr = writer({ carNum: "ABC-123", url: "https://x/y", names: "n", actionType: "favorite", publishTime: 1 });
        check("B-7", "B-7：状态写入口写入成功", wr && wr.ok === true, JSON.stringify(wr));
        const recs = sb.readStoredCarRecords();
        const rec = recs.filter(function (r) { return r.carNum === "ABC-123"; })[0];
        check("B-7b", "B-7：写入后可读回同一条状态记录", !!rec, JSON.stringify(recs));
        if (rec) eq("B-7c", "B-7：读回记录的 status 正确", rec.status, "favorite");
        const carListProviderFn = lex(sb, "typeof _carListProvider === 'function' ? _carListProvider : null");
        check("B-7d", "B-7：Z20 的 car_list 读取入口已由 Z22 注册",
            typeof carListProviderFn === "function", "registerCarListProvider 未被调用");
        if (typeof carListProviderFn === "function") {
            eq("B-7e", "B-7：注册进 Z20 的 car_list 读取入口能读回刚写入的记录",
                (carListProviderFn() || []).filter(function (r) { return r.carNum === "ABC-123"; }).length, 1);
        }

        // ---- B-8 bootstrap 之后状态写入口确实已注册（非 null） ----
        // 做法：整份 src 的**沙箱副本** + 注入只读探针（不改真实 src）。
        const probeNeedle = "\n})();";
        const lastAt = SRC_TEXT.lastIndexOf(probeNeedle);
        const probeSrc = lastAt >= 0
            ? SRC_TEXT.slice(0, lastAt) + "\n    globalThis.__JAVMT_PROBE__ = { statusWriter: resolveStatusWriteEntry() };\n" + SRC_TEXT.slice(lastAt)
            : null;
        check("B-8a", "B-8：能在整份 src 的末尾注入只读探针", !!probeSrc, "未找到文件尾 `})();`");
        if (probeSrc) {
            const win = { location: { href: "https://javdb.com/actors/xyz", origin: "https://javdb.com" } };
            const sandbox = {
                window: win, unsafeWindow: win, console: console, URL: URL,
                document: {
                    querySelector: function () { return null; },
                    querySelectorAll: function () { return []; }
                }
            };
            win.window = win;
            sandbox.globalThis = sandbox;
            vm.createContext(sandbox);
            let probeErr = null;
            try { vm.runInContext(probeSrc, sandbox, { filename: "JAV-MultiTag.user.js(probe)" }); }
            catch (e) { probeErr = String(e && e.message || e); }
            check("B-8b", "B-8：整份 src 在沙箱里执行完成", !probeErr, probeErr || "");
            if (!probeErr) {
                const probe = sandbox.__JAVMT_PROBE__;
                check("B-8c", "B-8：bootstrap 之后状态写入口已注册（非 null）",
                    !!probe && probe.statusWriter !== null && probe.statusWriter !== undefined,
                    JSON.stringify(probe));
                check("B-8d", "B-8：注册进来的写入口是函数（可落库）",
                    !!probe && typeof probe.statusWriter === "function",
                    probe ? typeof probe.statusWriter : "无探针");
            }
        }

        // ---- B-10 ~ B-14：Z23 的 S9 四处「按 status 分派」行为判定（六态全量出现） ----
        const sixStates = ["filter", "noRes", "hasDown", "hasWatch", "favorite", "waitDown"];
        const histOpts = sb.buildHistoryFilterOptions({ all: 3 });
        eq("B-10", "B-10：筛选项 = 7 个（所有 + 六态）", histOpts.length, 7);
        eq("B-10b", "B-10：筛选项的值域 = all + 六态",
            histOpts.map(function (o) { return o.value; }).join("|"),
            "all|" + sixStates.join("|"));
        const optTexts = histOpts.map(function (o) { return o.label; }).join(" ");
        check("B-10c", "B-10：筛选项文案含「⏳ 待下载」与「🔎 暂无资源」（两新态全量出现）",
            optTexts.indexOf("⏳ 待下载") >= 0 && optTexts.indexOf("🔎 暂无资源") >= 0, optTexts);

        const cell = sb.buildHistoryStatusCell({ status: "waitDown" });
        eq("B-11", "B-11：状态列对 waitDown 返回「⏳ 待下载」", cell.text, "⏳ 待下载");
        eq("B-11b", "B-11：状态列对 waitDown 返回 Z19 的色值 #e8ab39", cell.color, "#e8ab39");
        eq("B-11c", "B-11：状态列对 noRes 返回「🔎 暂无资源」",
            sb.buildHistoryStatusCell({ status: "noRes" }).text, "🔎 暂无资源");
        eq("B-11d", "B-11：状态列对 filter 返回「🚫 屏蔽」",
            sb.buildHistoryStatusCell({ status: "filter" }).text, "🚫 屏蔽");

        const editOpts = sb.buildHistoryStatusOptions();
        eq("B-12", "B-12：编辑下拉 = 6 态", editOpts.length, 6);
        eq("B-12b", "B-12：编辑下拉的值域 = 六态",
            editOpts.map(function (o) { return o.value; }).join("|"), sixStates.join("|"));

        const batchActs = sb.buildHistoryBatchActions();
        eq("B-13", "B-13：批量按钮 = 6 态", batchActs.length, 6);
        eq("B-13b", "B-13：批量按钮的值域 = 六态",
            batchActs.map(function (a) { return a.status; }).join("|"), sixStates.join("|"));
        check("B-13c", "B-13：批量按钮 class 沿基线 multiple-history-<status>Btn 命名法",
            batchActs.every(function (a) { return a.class === "multiple-history-" + a.status + "Btn"; }),
            JSON.stringify(batchActs.map(function (a) { return a.class; })));

        const histRecs = sixStates.map(function (st, i) { return { carNum: "CN-" + i, status: st, names: "n" }; });
        const histCounts = sb.countHistoryByStatus(histRecs);
        eq("B-14", "B-14：六态计数各 1、总数 6",
            sixStates.map(function (st) { return histCounts[st]; }).join("/") + "|" + histCounts.all,
            "1/1/1/1/1/1|6");
        eq("B-14b", "B-14：按 waitDown 过滤得到 1 条",
            sb.filterHistoryRecords(histRecs, "waitDown", "").length, 1);
        eq("B-14c", "B-14：按番号关键词过滤命中 1 条",
            sb.filterHistoryRecords(histRecs, "all", "CN-3").length, 1);
        eq("B-14d", "B-14：筛选不改变记录顺序（不排序）",
            sb.filterHistoryRecords(histRecs, "all", "").map(function (r) { return r.carNum; }).join(","),
            "CN-0,CN-1,CN-2,CN-3,CN-4,CN-5");

        // ---- B-15 ~ B-19：B5 规则角标层（D3 映射表 + D4 站点差异表 + 第 7 级真渲染）----
        // 关键：captain m02953 要求 —— 单番号屏蔽在角标链上不得静默丢弃，
        //   且规则角标在含 javmt_code_filter_rule_list 命中项时**必须真渲染**（非「定义齐全但永不渲染」）。
        const map = lex(sb, "BLOCK_REASON_TO_FLAGS");
        check("B-15", "B-15：BLOCK_REASON_TO_FLAGS 已挂进 api 出口（裁定③）",
            !!map && typeof map === "object", "BLOCK_REASON_TO_FLAGS 未导出");
        check("B-15b", "B-15：映射表含 IS_SINGLE_CAR_FILTER 键（单番号屏蔽不得静默丢弃）",
            !!map && Object.prototype.hasOwnProperty.call(map, "IS_SINGLE_CAR_FILTER"), "缺 IS_SINGLE_CAR_FILTER");
        eq("B-15c", "B-15：IS_SINGLE_CAR_FILTER → rule（与番号规则同槽，不扩第 8 种角标）",
            map ? map.IS_SINGLE_CAR_FILTER : "<无>", "rule");
        eq("B-15d", "B-15：IS_RULE_FILTERED → rule", map ? map.IS_RULE_FILTERED : "<无>", "rule");
        eq("B-15e", "B-15：IS_ACTOR_FILTER → null（无性别，不渲染，不猜性别）",
            map ? map.IS_ACTOR_FILTER : "<无>", null);
        eq("B-15f", "B-15：空串（未命中）→ null（不兜底成 rule，避免假阳性）",
            map ? map[""] : "<无>", null);
        eq("B-15g", "B-15：查表函数对未登记 reason 返回 null（不做兜底猜测）",
            sb.resolveBlockReasonFlag("IS_NOT_EXISTENT"), null);
        eq("B-15h", "B-15：查表函数对空串返回 null", sb.resolveBlockReasonFlag(""), null);

        // Z14 的 resolveBlockReason 契约（rule-eng t84 已落）：single 有独立枚举
        check("B-16", "B-16：Z14 resolveBlockReason 已产出独立的 IS_SINGLE_CAR_FILTER",
            /IS_SINGLE_CAR_FILTER/.test(SRC_TEXT), "src 内未找到 IS_SINGLE_CAR_FILTER");
        check("B-16b", "B-16：Z14 未命中仍返回空串（与 single 可区分，裁定①的前提）",
            /if\s*\(!result\s*\|\|\s*!result\.blocked\s*\|\|\s*!result\.reason\)\s*return\s*"";/.test(SRC_TEXT),
            "Z14 未命中返回值口径已变");
        check("B-16c", "B-16：Z14 resolveBlockReason 对 single 产出独立枚举、对未命中产出空串（真实行为）",
            lex(sb, "resolveBlockReason({blocked:true, reason:{type:'single', rule:'ABC-123'}})") === "IS_SINGLE_CAR_FILTER"
            && lex(sb, "resolveBlockReason({blocked:false, reason:{type:'rule', rule:'ABC'}})") === "",
            "Z14 resolveBlockReason 行为与裁定不符");

        // 第 7 级真渲染：构造命中 prefix 的沙箱 → flags.rule 为真 → level 7 命中且 html 非空
        const ruleSb = evalZones({});
        ruleSb.localStorage.setItem("javmt_code_filter_rule_list", JSON.stringify([{ prefix: "ABC" }]));
        const ruleFlags = ruleSb.computeCardFlags("ABC-123", {});
        check("B-17", "B-17：命中 javmt_code_filter_rule_list 的番号 → flags.rule 为真",
            ruleFlags && ruleFlags.rule === true, JSON.stringify(ruleFlags));
        const ruleStyle = ruleSb.resolveStatusTagStyle(ruleFlags && ruleFlags.status ? ruleFlags.status : "", ruleFlags);
        eq("B-18", "B-18：规则角标命中判定链第 7 级", ruleStyle ? ruleStyle.level : -1, 7);
        eq("B-18b", "B-18：规则角标 key = rule", ruleStyle ? ruleStyle.key : "<无>", "rule");
        eq("B-18c", "B-18：规则角标文案 = ⛔ 规则屏蔽（captain 裁定 C4 定案）",
            ruleStyle ? ruleStyle.text : "<无>", "⛔ 规则屏蔽");
        eq("B-18d", "B-18：规则角标色值 = #8e44ad（新增，无先例）",
            ruleStyle ? ruleStyle.color : "<无>", "#8e44ad");
        const ruleHtml = ruleSb.buildStatusTagHtml(ruleStyle, { site: "javdb", tagPositionCss: "right: 0; top:5px;", filterReason: "ABC" });
        check("B-18e", "B-18：规则角标 HTML 非空（真渲染，不是「定义齐全但永不渲染」）",
            typeof ruleHtml === "string" && ruleHtml.length > 0 && ruleHtml.indexOf("⛔ 规则屏蔽") >= 0,
            String(ruleHtml).slice(0, 120));
        // 未命中番号：不得出现规则角标（假阳性防护）
        const missFlags = ruleSb.computeCardFlags("ZZZ-999", {});
        check("B-19", "B-19：未命中任何规则的番号 → flags.rule 为假（不假阳性显示规则屏蔽）",
            missFlags && missFlags.rule === false, JSON.stringify(missFlags));
        const missStyle = ruleSb.resolveStatusTagStyle("", missFlags);
        check("B-19b", "B-19：未命中时角标落在待鉴定（不渲染），不是规则屏蔽",
            missStyle && missStyle.key === "waitCheck" && !missStyle.render,
            JSON.stringify({ key: missStyle && missStyle.key, render: missStyle && missStyle.render }));

        // D4：站点差异表查表后两站模板仍与基线一致（javdb=span / javbus=a>span）
        const quirk = lex(sb, "STATUS_TAG_SITE_QUIRK");
        check("B-19c", "D4：STATUS_TAG_SITE_QUIRK 已挂进 api 出口（裁定③）",
            !!quirk && typeof quirk === "object", "STATUS_TAG_SITE_QUIRK 未导出");
        check("B-19d", "D4：javdb 模板仍是 span.tag.is-success.status-tag",
            /<span class="tag is-success status-tag"/.test(String(ruleHtml)), String(ruleHtml).slice(0, 120));
        const busHtml = ruleSb.buildStatusTagHtml(ruleStyle, { site: "javbus", tagPositionCss: "", filterReason: "ABC" });
        check("B-19e", "D4：javbus 模板仍是 a.a-primary.status-tag > span.tag",
            /<a class="a-primary status-tag"/.test(String(busHtml)) && /<span class="tag" style="color:#fff !important;">/.test(String(busHtml)),
            String(busHtml).slice(0, 160));
        check("B-19f", "D4：未知站点走默认（javdb）模板，不抛错",
            /<span class="tag is-success status-tag"/.test(String(ruleSb.buildStatusTagHtml(ruleStyle, { site: "zzz" }))),
            "未知站点未回落默认模板");
    }

    // ---- B-9 负对照：把「恢复本页签默认」的作用范围改成跨页签，本门必须变红 ----
    try {
        const mutated = SRC_TEXT.replace(
            /function restoreTabDefaults\(tabId\) \{[\s\S]*?\n    \}/,
            "function restoreTabDefaults(tabId) {\n        const stored = readStoredSettings();\n        SETTINGS_TABS.forEach(function (t) { t.rows.forEach(function (row) { const key = settingsRowKey(row); if (key) stored[key] = settingsRowDefault(row); }); });\n        const persisted = writeStoredSettings(stored);\n        notifySettingsPreview([]);\n        return { ok: true, tab: tabId, changed: [], persisted: persisted };\n    }"
        );
        if (mutated === SRC_TEXT) {
            skip("B-9", "负对照（恢复默认跨页签）", "未能在副本里定位 restoreTabDefaults，无法做变异");
        } else {
            const tmp = path.join(os.tmpdir(), "javmt_settings_mutant.js");
            fs.writeFileSync(tmp, mutated, "utf8");
            const out = require("child_process").spawnSync(process.execPath, [__filename], {
                env: Object.assign({}, process.env, { JAVMT_SRC: tmp, JAVMT_T23_SETTINGS_READY: "1" }),
                encoding: "utf8"
            });
            fs.unlinkSync(tmp);
            const text = String(out.stdout || "") + String(out.stderr || "");
            check("B-9", "负对照：恢复默认跨页签后 B-6 必须变红（作用范围 === 文案）",
                /\[FAIL\] B-6c/.test(text) || /\[FAIL\] B-6d/.test(text),
                "变异后未捕获到预期 FAIL（B-6c/B-6d）");
        }
    } catch (e) {
        skip("B-9", "负对照（恢复默认跨页签）", "执行异常：" + String(e && e.message || e));
    }
}

// ---------------------------------------------------------------------------
// 4. 汇总
// ---------------------------------------------------------------------------
console.log("\n== 汇总 ==");
console.log("PASS " + pass + " / FAIL " + failures.length + " / SKIP " + skips.length);
if (failures.length) {
    console.log("\n失败明细：");
    failures.forEach(function (f) { console.log("  [" + f.id + "] " + f.name + (f.detail ? " -> " + f.detail : "")); });
}
console.log("src: " + SRC);
process.exit(failures.length ? 1 : 0);
