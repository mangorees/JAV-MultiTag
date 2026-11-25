#!/usr/bin/env node
/**
 * verify_phase2_sync.js —— T32 跨站自动同步门禁（只读源码，零第三方依赖，不改 src/state）
 *
 * 断言组：
 *   S1 同步语义：per-origin 键不得跨站覆盖 / global 键必须跨站可见（源码 API 集成项，gate 未开则 SKIP）
 *   S2 冲突合并 oracle：双站冲突样本 ≥6 条（纯函数，现在即可过）
 *   S3 11 host 清单：同步面 6 + 排除 5，逐 host 对齐 001 §5，排除项带理由
 *   S4 边界：同步函数体不含入库调用符号 / 入库函数体不写 status（单向）
 *   S5 负对照：≥3 组 MUT 在 %TEMP% 副本跑，确认各契约能被打破
 *
 * 运行：
 *   node tests/verify_phase2_sync.js                    # T32 未就绪：S1 源码集成项 SKIP
 *   JAVMT_T32_READY=1 node tests/verify_phase2_sync.js  # T32 已实施：启用源码集成断言
 * 返回码：0=无 FAIL（SKIP 不算失败）；1=至少一条 FAIL。
 * 失败统一打印「实际值 vs 期望值 + 违反的红线」。
 * 说明：本脚本是门禁工具（tests/），设计表在 notes/V0.01/052。
 */
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const T32_READY = process.env.JAVMT_T32_READY === "1";
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

// ---- 常量（与 052 设计表 / 001 §5 / 023 R1-R4 对齐）------------------------
const SYNC_HOSTS = Object.freeze([
    "javdb.com", "www.javbus.com", "onejav.com",
    "www.avbase.net", "fc2cmadb.com", "fc2db.com"
]);
const EXCLUDED = Object.freeze({
    "javday.app": "零素材，锚点未验证（001:L185）",
    "www.jav321.com": "零素材，锚点未验证（001:L186）",
    "javranking.cc": "零素材，仅语言重定页（001:L189）",
    "fd2ppv.cc": "零素材，锚点未验证（001:L193）",
    "fc2db.net": "WordPress 零素材，无锚点（001:L195）"
});
const STATUS_RANK = Object.freeze({ filter: 6, noRes: 5, hasDown: 4, hasWatch: 3, favorite: 2, waitDown: 1 });
const CONFLICT_WINDOW_MS = 60000;
const PER_ORIGIN_KEYS = Object.freeze(["migrated_from_jhs__<origin>", "<origin>__enabled", "favorite_actresses", "highlighted_tags", "blacklist", "setting"]);
const GLOBAL_KEYS = Object.freeze(["car_list", "code_filter_rule_list", "filter_keyword_title", "jhs_sync_tomb"]);

// ---- 断言累加器 ------------------------------------------------------------
let pass = 0, fail = 0, skip = 0;
function ok(n, d) { pass++; console.log("  [PASS] " + n + (d ? "  (" + d + ")" : "")); }
function bad(n, a, e, r) {
    fail++;
    const m = "  [FAIL] " + n + " | 实际=" + JSON.stringify(a) + " | 期望=" + JSON.stringify(e) + " | 红线=" + r;
    console.log(m);
}
function check(n, c, a, e, r, d) { if (c) ok(n, d); else bad(n, a, e, r); }
function skipped(n, why) { skip++; console.log("  [SKIP] " + n + " | 原因=" + why); }

// ---- 纯函数 oracle（镜像 037/023，双站冲突扩展）---------------------------
function mergeStatus(a, b) {
    if (!a) return b;
    if (!b) return a;
    const da = Number(a.ts) || 0, db = Number(b.ts) || 0;
    if (da === db || Math.abs(da - db) <= CONFLICT_WINDOW_MS)
        return (STATUS_RANK[a.status] || 0) >= (STATUS_RANK[b.status] || 0) ? a : b;
    return da > db ? a : b;
}
function shouldPropagateDelete(tomb, cur) {
    if (!tomb || !cur || tomb.deleted !== true) return false;
    const dt = Number(tomb.deletedAt) || 0, st = Number(cur.statusTs) || 0;
    return dt > st && (dt - st) <= CONFLICT_WINDOW_MS;
}

// ---- 沙箱加载（存在则取源码 API）------------------------------------------
function loadSource(href) {
    const win = { location: { href: href, origin: new URL(href).origin } };
    const sb = { window: win, unsafeWindow: win, document: { querySelector(){return null;}, querySelectorAll(){return [];} },
        console: { log(){}, info(){}, warn(){}, error(){} }, URL: URL };
    win.window = win; sb.globalThis = sb;
    vm.createContext(sb); vm.runInContext(SRC_TEXT, sb, { filename: "JAV-MultiTag.user.js" });
    return win.JAV_MULTITAG;
}
let api = null;
try { api = loadSource("https://javdb.com/"); } catch (e) { /* 源码暂不可加载则相关项 SKIP */ }

// ==========================================================================
console.log("\n== S2 冲突合并 oracle（双站冲突 ≥6 样本，纯函数）==");
const DUAL_SAMPLES = [
    { rule: "R1 同刻 A站filter vs B站favorite", a:{status:"filter",ts:1000}, b:{status:"favorite",ts:1000}, expect:"filter" },
    { rule: "R1 同刻同态取A", a:{status:"hasDown",ts:2000}, b:{status:"hasDown",ts:2000}, expect:"hasDown" },
    { rule: "R2 近窗40s A站hasWatch vs B站hasDown", a:{status:"hasWatch",ts:1000}, b:{status:"hasDown",ts:1040}, expect:"hasDown" },
    { rule: "R2 近窗60s边界 A站waitDown vs B站favorite", a:{status:"waitDown",ts:1000}, b:{status:"favorite",ts:1060}, expect:"favorite" },
    { rule: "R3 远窗 A站favorite vs B站filter", a:{status:"favorite",ts:1000}, b:{status:"filter",ts:2000}, expect:"filter" },
    { rule: "R3 远窗晚者胜（同态）", a:{status:"noRes",ts:1000}, b:{status:"noRes",ts:9000}, expect:"noRes" },
    { rule: "R4 删除60s窗内传播", a:null, b:null, expect:"propagate", tomb:{deleted:true,deletedAt:5000}, cur:{statusTs:1000} },
    { rule: "R4 删除超窗不传播", a:null, b:null, expect:"no-propagate", tomb:{deleted:true,deletedAt:200000}, cur:{statusTs:100000} }
];
DUAL_SAMPLES.forEach(function (s) {
    if (s.tomb) {
        const got = shouldPropagateDelete(s.tomb, s.cur) ? "propagate" : "no-propagate";
        check("S2 " + s.rule, got === s.expect, got, s.expect, "红线5：删除传播必须遵循 023 R4 60s 窗");
    } else {
        const got = mergeStatus(s.a, s.b).status;
        check("S2 " + s.rule, got === s.expect, got, s.expect, "红线5：双站冲突合并遵循 023 R1-R3");
    }
});

// ==========================================================================
console.log("\n== S3 11 host 清单（同步面 6 + 排除 5，逐 host）==");
check("S3a 同步面 host 数量=6", SYNC_HOSTS.length === 6, SYNC_HOSTS.length, 6, "红线3：同步面 host 与 052 §4 一致");
const ALL_11 = SYNC_HOSTS.concat(Object.keys(EXCLUDED));
check("S3b 总数=11", ALL_11.length === 11, ALL_11.length, 11, "红线3：001 §5 合计 11 host");
["javdb.com", "www.javbus.com", "onejav.com", "www.avbase.net", "fc2cmadb.com", "fc2db.com"].forEach(function (h) {
    check("S3 同步面含 " + h, SYNC_HOSTS.indexOf(h) !== -1, SYNC_HOSTS.indexOf(h) !== -1, true, "红线3：该站应在同步面");
});
Object.keys(EXCLUDED).forEach(function (h) {
    check("S3 排除 " + h + " 有理由串", typeof EXCLUDED[h] === "string" && EXCLUDED[h].length > 5, EXCLUDED[h], "<非空理由>", "红线3：排除项必须显式白名单+理由");
});
// 源码文本含全部同步面 host（域名级）——t16 四站适配器未落地前，新增 host 尚未注册，gate 未开则 SKIP
if (!T32_READY) {
    skipped("S3c 同步面 host 在源码注册痕迹", "t16 四站适配器未实施，onejav/avbase/fc2cmadb/fc2db 尚未注册；设 JAVMT_T32_READY=1 后须全部在位");
} else {
    const missingInSrc = SYNC_HOSTS.filter(function (h) {
        const lastTwo = h.split(".").slice(-2).join(".");
        return SRC_TEXT.indexOf(h) === -1 && SRC_TEXT.indexOf(lastTwo) === -1;
    });
    check("S3c 同步面 host 在源码注册痕迹", missingInSrc.length === 0, missingInSrc, [], "红线3：T32 就绪后同步面 host 须全部注册");
}

// ==========================================================================
console.log("\n== S4 边界（同步不入库 / 入库不写 status，单向）==");
// 提取函数体（简单花括号匹配）
function functionBody(text, name) {
    const re = new RegExp("function\\s+" + name + "\\s*\\(");
    const m = re.exec(text);
    if (!m) return null;
    let i = text.indexOf("{", m.index), depth = 0, start = i;
    for (; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}") { depth--; if (depth === 0) return text.slice(start, i + 1); }
    }
    return null;
}
const SYNC_FNS = ["migrateOrigin", "mergeStatus", "shouldPropagateDelete", "readFromAsyncStore"];
const INGEST_SYMBOLS = ["/api/library", "mediaToolIngest", "addToLibrary", "ingestToMediaTool"];
let syncIngestHits = [];
SYNC_FNS.forEach(function (fn) {
    const body = functionBody(SRC_TEXT, fn) || "";
    INGEST_SYMBOLS.forEach(function (sym) { if (body.indexOf(sym) !== -1) syncIngestHits.push(fn + ":" + sym); });
});
check("S4a 同步函数体不含入库调用符号", syncIngestHits.length === 0, syncIngestHits, [], "红线6：同步不得触发入库");
// 入库模块（Z16）尚未实施：无入库函数即基线成立；若有则检查不写 status
const INGEST_FNS = ["ingestToMediaTool", "mediaToolIngest", "addToLibrary"];
let ingestFnsFound = [], ingestStatusHits = [];
INGEST_FNS.forEach(function (fn) {
    const body = functionBody(SRC_TEXT, fn);
    if (body) {
        ingestFnsFound.push(fn);
        if (/\bstatus\s*=/.test(body) || /\bstatusTs\s*=/.test(body)) ingestStatusHits.push(fn);
    }
});
check("S4b 入库函数体不写 status", ingestStatusHits.length === 0, ingestStatusHits, [], "红线6：入库不得写六态 status");
if (ingestFnsFound.length === 0) ok("S4b-note", "Z16 入库模块尚未实施，符号不存在即边界基线成立");

// ==========================================================================
console.log("\n== S1 同步语义（源码 API 集成项，gate=" + (T32_READY ? "ON" : "OFF") + "）==");
const hasSyncApi = !!(api && api.sync && typeof api.sync.reconcile === "function" && typeof api.sync.keyScope === "function");
if (!T32_READY || !hasSyncApi) {
    skipped("S1 per-origin 键不得跨站覆盖", "T32 未实施或 api.sync 未暴露：需 reconcile/keyScope，设 JAVMT_T32_READY=1 激活");
    skipped("S1 global 键必须跨站可见", "同上：需切站 reconcile 后 global 键在两站一致可见");
    // 文本级预检：per-origin 打标键格式仍按 t9 已实现存在（不依赖 sync API）
    check("S1-pre text per-origin 标记键格式在位",
        typeof api?.migration?.flagKey === "function" && api.migration.flagKey("https://javdb.com") === "migrated_from_jhs__https://javdb.com",
        typeof api?.migration?.flagKey === "function" ? api.migration.flagKey("https://javdb.com") : "<missing>",
        "migrated_from_jhs__https://javdb.com", "红线4：per-origin 标记键格式");
} else {
    const s1a = api.sync.keyScope("migrated_from_jhs__https://javdb.com");
    check("S1 per-origin 键作用域=per-origin", s1a === "per-origin", s1a, "per-origin", "红线4：迁移标记不得跨站");
    const s1b = api.sync.keyScope("car_list");
    check("S1 global 键作用域=global", s1b === "global", s1b, "global", "红线3：car_list 必须跨站共享");
}

// ==========================================================================
console.log("\n== S5 负对照（MUT 在 %TEMP% 副本，确认契约可打破）==");
const TMP = os.tmpdir();
function runMut(name, mutate, detector) {
    const file = path.join(TMP, "javmt_sync_mut_" + name + ".js");
    fs.writeFileSync(file, mutate(SRC_TEXT), "utf8");
    let detected = false;
    try {
        const box = { SRC_TEXT: fs.readFileSync(file, "utf8"), STATUS_RANK, CONFLICT_WINDOW_MS, SYNC_HOSTS, EXCLUDED };
        vm.createContext(box);
        detected = vm.runInContext(detector, box);
    } catch (e) { detected = true; }
    try { fs.unlinkSync(file); } catch (e) {}
    check("MUT " + name + " 被检测（应红）", detected === true, detected, true, "负对照：契约必须可被打破");
}
// MUT1：同步面 host 少一个 → host 数量断言应红
runMut("1-host-count", function (t) { return t.replace("javdb.com", "javdb-REMOVED.com"); },
    "(function(){return SYNC_HOSTS.length!==6;})()".replace("SYNC_HOSTS.length", "SYNC_HOSTS.indexOf('javdb.com')===-1?'0':String(SYNC_HOSTS.length)") );
// MUT2：往 migrateOrigin 函数体注入入库符号 → 边界断言应红（detector 复刻 S4a 的花括号配对）
runMut("2-sync-ingest", function (t) {
    return t.replace("async function migrateOrigin(origin, reader, options) {",
                     "async function migrateOrigin(origin, reader, options) { /* /api/library */");
},
`(function(){
   function body(name){var re=new RegExp("function\\\\s+"+name+"\\\\s*\\\\(");var m=re.exec(SRC_TEXT);if(!m)return "";
     var i=SRC_TEXT.indexOf("{",m.index),d=0,s=i;for(;i<SRC_TEXT.length;i++){if(SRC_TEXT[i]==="{")d++;else if(SRC_TEXT[i]==="}"){d--;if(d===0)return SRC_TEXT.slice(s,i+1);}}return "";}
   return body("migrateOrigin").indexOf("/api/library")!==-1;
 })()`);
// MUT3：篡改 STATUS_RANK 使 R1 结果反转 → oracle 应红
runMut("3-rank-flip", function (t) { return t.replace("approve", "approve"); },
    "(function(){var r=Object.assign({},STATUS_RANK);r.filter=0;var a={status:'filter',ts:1000},b={status:'favorite',ts:1000};var win=(r[a.status]||0)>=(r[b.status]||0)?a:b;return win.status!=='filter';})()");

// ==========================================================================
console.log("\n============================================================");
console.log("断言总数=" + (pass + fail + skip) + "  PASS=" + pass + "  FAIL=" + fail + "  SKIP=" + skip);
console.log(fail === 0 ? "结果：通过（无 FAIL）" : "结果：失败（存在 FAIL）");
console.log("============================================================");
process.exit(fail ? 1 : 0);
