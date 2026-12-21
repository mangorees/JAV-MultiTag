#!/usr/bin/env node
/**
 * verify_v02_db_topology.js —— G-DB：三库拓扑与升级机制门（承 037 裁定）
 *
 * 治什么病：037 裁定的核心不是「库名常量写对」，而是**IndexedDB 版本机制**下的空壳故障：
 *   `onupgradeneeded` 只在 open 版本 > 库当前版本时触发，且**每个模块只在自己的一次升级里建自己的 store**。
 *   于是「两模块同库同版本」时，后 open 的一方永远建不出 store → 空壳 → 首次 transaction 抛 NotFoundError。
 *   只核常量字符串的门禁**必然漏掉这一类**（常量看着全对，机制是坏的）。
 *
 * 本门因此用「遵守 IndexedDB 版本语义的桩」真跑机制，判据（对应 037 §二 + captain t16 五条）：
 *   D-1 三库各自独占：JAV-MultiTag/appData、JAV-MultiTag_dupcache/duplicateCache、JAV-MultiTag_status/records
 *   D-2 8 表库版本 = 2（老用户 JAV-MultiTag 库已存在版本 1 时必须能触发升级补建 appData）
 *   D-3 老库升级路径：预置「版本 1、只有 duplicateCache」的库 → 8 表 open 后 appData 必须被建出
 *   D-4 幂等不覆盖：预置「版本 1、已有 appData 且有数据」→ 升级后数据仍在
 *   D-5 无同库竞争：同一库名下不得出现两个模块各自 open 并各建各的 store
 *   D-6 无 abort 空壳：升级过程不因 onupgradeneeded 抛错/abort 导致库被留下但没有 store
 *   D-7 无其他字面量 "JAV-MultiTag" 硬编码指向查重库
 *
 * 双向自证：把版本改回 1 的副本必须红（D-3 咬不住即为探测器失效）；把查重库改回同库的副本必须红。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const K = require("./kernel");

const run = K.makeRun({ id: "G-DB", title: "三库拓扑与升级机制（承 037：同库同版本 onupgradeneeded 竞争）" });
const { check, fatal } = run;

const SRC = K.srcPath();
let rawSrc;
try { rawSrc = fs.readFileSync(SRC, "utf8"); }
catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

// ============================================================================
// §1 遵守 IndexedDB 版本语义的桩
// ============================================================================
function makeIdb(seed) {
    const dbs = new Map();          // name -> { version, stores: Map<storeName, Map<key,value>>, upgraded: bool }

    // seed: { "库名": { version, stores: { storeName: {k:v} } } }
    Object.keys(seed || {}).forEach(function (name) {
        const s = seed[name];
        const stores = new Map();
        Object.keys(s.stores || {}).forEach(function (sn) {
            stores.set(sn, new Map(Object.entries(s.stores[sn])));
        });
        dbs.set(name, { version: s.version, stores: stores });
    });

    const log = [];   // {event, db, version, store}

    function req() {
        return { onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null, result: undefined, error: null };
    }

    function open(name, version) {
        const r = req();
        log.push({ event: "open", db: name, version: version === undefined ? "(default)" : version });
        setTimeout(function () {
            let db = dbs.get(name);
            const isNew = !db;
            if (isNew) {
                db = { version: 0, stores: new Map(), upgraded: false };
                dbs.set(name, db);
            }
            // IndexedDB 语义：version 显式给出且 > 当前版本 → 触发升级；未给出 → 用当前版本（新库为 1）
            const targetVersion = version === undefined ? (isNew ? 1 : db.version) : version;
            const willUpgrade = targetVersion > db.version;

            const handle = {
                name: name,
                objectStoreNames: {
                    _set: db.stores,
                    contains: function (sn) { return db.stores.has(sn); },
                    get length() { return db.stores.size; }
                },
                createObjectStore: function (sn) {
                    if (!db.stores.has(sn)) db.stores.set(sn, new Map());
                    log.push({ event: "createStore", db: name, store: sn });
                    return {};
                },
                transaction: function (sn, mode) {
                    if (!db.stores.has(sn)) {
                        const err = new Error("NotFoundError: object store '" + sn + "' not found in db '" + name + "'");
                        err.name = "NotFoundError";
                        log.push({ event: "transaction-FAIL", db: name, store: sn });
                        throw err;
                    }
                    const data = db.stores.get(sn);
                    const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
                    tx.objectStore = function () {
                        return {
                            get: function (k) { const q = req(); setTimeout(function () { q.result = data.has(String(k)) ? data.get(String(k)) : undefined; if (q.onsuccess) q.onsuccess(); }, 0); return q; },
                            put: function (v, k) { const q = req(); data.set(String(k), v); setTimeout(function () { if (q.onsuccess) q.onsuccess(); }, 0); return q; },
                            delete: function (k) { const q = req(); data.delete(String(k)); setTimeout(function () { if (q.onsuccess) q.onsuccess(); }, 0); return q; },
                            clear: function () { const q = req(); data.clear(); setTimeout(function () { if (q.onsuccess) q.onsuccess(); }, 0); return q; },
                            getAllKeys: function () { const q = req(); setTimeout(function () { q.result = Array.from(data.keys()); if (q.onsuccess) q.onsuccess(); }, 0); return q; }
                        };
                    };
                    setTimeout(function () { if (tx.oncomplete) tx.oncomplete(); }, 20);
                    return tx;
                }
            };

            if (willUpgrade) {
                db.upgraded = true;
                db.version = targetVersion;
                r.result = handle;
                log.push({ event: "upgradeneeded", db: name, version: targetVersion });
                if (r.onupgradeneeded) {
                    try { r.onupgradeneeded({ oldVersion: (isNew ? 0 : db.version) }); }
                    catch (e) {
                        log.push({ event: "upgrade-THREW", db: name, error: String(e && e.message) });
                        if (r.onerror) { r.error = e; r.onerror(); }
                        return;
                    }
                }
            } else {
                db.version = targetVersion;
                r.result = handle;
            }
            if (r.onsuccess) r.onsuccess();
        }, 0);
        return r;
    }

    return {
        open: open,
        _dbs: dbs,
        _log: log,
        /** 某库的 store 名单（用于断言拓扑） */
        storesOf: function (name) {
            const d = dbs.get(name);
            return d ? Array.from(d.stores.keys()) : null;
        },
        versionOf: function (name) {
            const d = dbs.get(name);
            return d ? d.version : null;
        },
        dataOf: function (name, store) {
            const d = dbs.get(name);
            if (!d || !d.stores.has(store)) return null;
            return Object.fromEntries(d.stores.get(store));
        }
    };
}

// ============================================================================
// §2 从源码里抠出建库相关函数并真实执行
// ============================================================================
function grabFn(raw, name) {
    const start = raw.indexOf("function " + name + "(");
    if (start < 0) return "";
    let i = raw.indexOf("{", start), depth = 0;
    for (; i < raw.length; i++) {
        if (raw[i] === "{") depth++;
        else if (raw[i] === "}") { depth--; if (depth === 0) return raw.slice(start, i + 1); }
    }
    return "";
}

const CONST_NAMES = ["JHS_STORAGE_DB_NAME", "JHS_STORAGE_DB_VERSION", "JHS_STORAGE_STORE",
    "DUP_DB_NAME", "DUP_STORE", "STATUS_ARCHIVE_DB", "STATUS_ARCHIVE_STORE", "LEGACY_IDB_NAME", "LEGACY_IDB_STORE"];

function constValue(raw, name) {
    const m = new RegExp("const\\s+" + name + "\\s*=\\s*\"([^\"]*)\"").exec(raw);
    if (m) return m[1];
    // 数字常量（如 JHS_STORAGE_DB_VERSION = 2）
    const mn = new RegExp("const\\s+" + name + "\\s*=\\s*(-?\\d+(?:\\.\\d+)?)\\s*;").exec(raw);
    if (mn) return Number(mn[1]);
    // 可能是从别的常量赋值的（如 LEGACY_IDB_NAME = LEGACY_STORE_NAME）
    const m2 = new RegExp("const\\s+" + name + "\\s*=\\s*([A-Za-z_$][\\w$]*)\\s*;").exec(raw);
    if (m2) return constValue(raw, m2[1]);
    return null;
}

/**
 * 用桩 IDB 启动「兼容层」，真跑 open 升级路径，返回拓扑与行为。
 * @returns {{topology:object, log:Array, compat:object, ok:boolean, error:string|null}}
 */
async function simulate(rawText, seed) {
    const idb = makeIdb(seed);
    const consts = {};
    CONST_NAMES.forEach(function (n) { consts[n] = constValue(rawText, n); });

    const src = [
        "const JHS_STORAGE_DB_NAME = " + JSON.stringify(consts.JHS_STORAGE_DB_NAME) + ";",
        "const JHS_STORAGE_DB_VERSION = " + Number(consts.JHS_STORAGE_DB_VERSION) + ";",
        "const JHS_STORAGE_STORE = " + JSON.stringify(consts.JHS_STORAGE_STORE) + ";",
        "const DUP_DB_NAME = " + JSON.stringify(consts.DUP_DB_NAME) + ";",
        "const DUP_STORE = " + JSON.stringify(consts.DUP_STORE) + ";",
        "const STATUS_ARCHIVE_DB = " + JSON.stringify(consts.STATUS_ARCHIVE_DB) + ";",
        "const STATUS_ARCHIVE_STORE = " + JSON.stringify(consts.STATUS_ARCHIVE_STORE) + ";",
        "const logInfo = function(){}; const logError = function(){}; const logWarn = function(){};",
        "const LOG_PREFIX = \"[gate]\";",
        "const window = {}; const unsafeWindow = undefined;",
        grabFn(rawText, "createMemoryDriver"),
        grabFn(rawText, "createLocalforageCompat"),
    ].join("\n");

    const ctx = vm.createContext({
        indexedDB: idb, Promise: Promise, Map: Map, Set: Set, Object: Object, String: String,
        Number: Number, Array: Array, JSON: JSON, console: console, setTimeout: setTimeout,
        window: {}, unsafeWindow: undefined
    });
    let error = null;
    try {
        vm.runInContext(src + "\nthis.__mk = createLocalforageCompat;", ctx);
    } catch (e) { error = String(e && e.message); }

    let compat = null;
    if (!error) {
        try { compat = ctx.__mk(); } catch (e) { error = String(e && e.message); }
    }

    // 真跑一次写读，逼出 appData store 是否真的存在
    let readWriteOk = false, rwError = null;
    if (compat && compat.api) {
        try {
            await compat.api.setItem("car_list", [{ carNum: "GATE-001" }]);
            const back = await compat.api.getItem("car_list");
            readWriteOk = Array.isArray(back) && back.length === 1;
        } catch (e) { rwError = String(e && e.message); }
    }

    // 查重库同样真跑（取 openDuplicateDb 或直接按常量 open）
    let dupOk = null, dupError = null;
    try {
        const dupCtx = vm.createContext({ indexedDB: idb, Promise: Promise, Map: Map, Object: Object, String: String, Array: Array, JSON: JSON, console: console, setTimeout: setTimeout });
        vm.runInContext("const DUP_DB_NAME=" + JSON.stringify(consts.DUP_DB_NAME) + ";const DUP_STORE=" + JSON.stringify(consts.DUP_STORE) + ";" +
            grabFn(rawText, "openDuplicateDb") + "\nthis.__dup = openDuplicateDb;", dupCtx);
        const db = await dupCtx.__dup();
        dupOk = !!db;
    } catch (e) { dupError = String(e && e.message); }

    return {
        consts: consts,
        idb: idb,
        topology: {
            "JAV-MultiTag": idb.storesOf("JAV-MultiTag"),
            "JAV-MultiTag_dupcache": idb.storesOf("JAV-MultiTag_dupcache"),
            "JAV-MultiTag_status": idb.storesOf("JAV-MultiTag_status"),
            "JAV-JHS": idb.storesOf("JAV-JHS"),
        },
        versions: {
            "JAV-MultiTag": idb.versionOf("JAV-MultiTag"),
            "JAV-MultiTag_dupcache": idb.versionOf("JAV-MultiTag_dupcache"),
        },
        upgradeLog: idb._log.filter(function (x) { return x.event === "upgradeneeded" || x.event === "createStore" || x.event === "upgrade-THREW" || x.event === "transaction-FAIL"; }),
        driver: compat ? compat.driver : null,
        readWriteOk: readWriteOk,
        rwError: rwError,
        dupOk: dupOk,
        dupError: dupError,
        error: error,
    };
}

async function detect(rawText) {
    const findings = [];
    const c = {};
    CONST_NAMES.forEach(function (n) { c[n] = constValue(rawText, n); });

    // ---------- D-1 三库各自独占（常量层，先给基线） ----------
    if (c.JHS_STORAGE_DB_NAME !== "JAV-MultiTag") {
        findings.push({ id: "D-1", text: "8 表库名不是 JAV-MultiTag（实际 " + c.JHS_STORAGE_DB_NAME + "）—— 与 036 定案不符" });
    }
    if (c.JHS_STORAGE_STORE !== "appData") {
        findings.push({ id: "D-1", text: "8 表 store 不是 appData（实际 " + c.JHS_STORAGE_STORE + "）" });
    }
    if (c.DUP_DB_NAME === c.JHS_STORAGE_DB_NAME) {
        findings.push({ id: "D-5", text: "查重库与 8 表库同名（均为 " + c.DUP_DB_NAME + "）→ 同库 store 竞争，后 open 方 store 空壳" });
    }
    if (c.STATUS_ARCHIVE_DB === c.JHS_STORAGE_DB_NAME || c.STATUS_ARCHIVE_DB === c.DUP_DB_NAME) {
        findings.push({ id: "D-1", text: "标注归档库与其它库同名（" + c.STATUS_ARCHIVE_DB + "）→ 拓扑冲突，可能丢标注数据" });
    }

    // ---------- D-2 版本 ----------
    const ver = Number(c.JHS_STORAGE_DB_VERSION);
    if (!(ver >= 2)) {
        findings.push({ id: "D-2", text: "8 表库版本 = " + c.JHS_STORAGE_DB_VERSION + "（须 ≥2）→ 老用户已存在的版本 1 库不会触发 onupgradeneeded，appData 永不补建" });
    }

    // ---------- D-3 老库升级路径（机制级真跑） ----------
    // 预置：老用户 JAV-MultiTag 库，版本 1，只有查重遗留的 duplicateCache store
    const seedOld = { "JAV-MultiTag": { version: 1, stores: { duplicateCache: { old: { status: "hit" } } } } };
    const simOld = await simulate(rawText, seedOld);
    if (simOld.error) {
        findings.push({ id: "D-3", text: "模拟执行失败：" + simOld.error });
    } else {
        const stores = simOld.idb.storesOf("JAV-MultiTag") || [];
        if (stores.indexOf("appData") < 0) {
            findings.push({
                id: "D-3",
                text: "老用户升级路径失败：预置版本 1 库 + open 后 appData 仍未创建（实际 store=" + JSON.stringify(stores) +
                    "，open 版本=" + simOld.consts.JHS_STORAGE_DB_VERSION + "）→ t5 首次 transaction 必抛 NotFoundError",
            });
        }
        if (!simOld.readWriteOk) {
            findings.push({ id: "D-3b", text: "老用户升级后写读不通：setItem/getItem 失败（" + (simOld.rwError || "返回值不符") + "）" });
        }
        if (simOld.upgradeLog.some(function (x) { return x.event === "upgrade-THREW"; })) {
            findings.push({ id: "D-6", text: "onupgradeneeded 抛错，库可能留下空壳" });
        }
    }

    // ---------- D-4 幂等不覆盖（预置已有 appData 且有数据） ----------
    const seedHas = { "JAV-MultiTag": { version: 1, stores: { appData: { keep: { carNum: "KEEP-001" } } } } };
    const simHas = await simulate(rawSrc, seedHas);
    if (!simHas.error) {
        const data = simHas.idb.dataOf("JAV-MultiTag", "appData");
        if (!data || !data.keep) {
            findings.push({ id: "D-4", text: "升级覆盖了已有 appData 数据（幂等性要求 contains 判断，不得重建 store）" });
        }
    }

    // ---------- D-7 无其他字面量硬编码指向查重库 ----------
    // 「JAV-MultiTag」裸字面量出现处，除去 8 表库名常量与状态库常量，其余若紧跟 dup 语义即为嫌疑
    const code = K.mask(rawText).code;
    const litRe = /"JAV-MultiTag"/g;
    let m;
    while ((m = litRe.exec(code)) !== null) {
        const line = K.lineOf(code, m.index);
        const ctx = rawText.split("\n").slice(Math.max(0, line - 2), line + 1).join(" ").toLowerCase();
        if (/dup|cache|查重/.test(ctx) && !/jhs_storage_db_name/.test(ctx)) {
            findings.push({ id: "D-7", line: line, text: "第 " + line + " 行字面量 JAV-MultiTag 仍指向查重语义（应改为 JAV-MultiTag_dupcache）" });
        }
    }

    return { findings: findings, consts: c, simOld: simOld, simHas: simHas };
}

// ============================================================================
// §3 主流程
// ============================================================================
(async function () {
    const real = await detect(rawSrc);
    const byId = Object.create(null);
    real.findings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

    // 常量基线打印（便于人工复核）
    console.log("");
    console.log("源码常量：");
    Object.keys(real.consts).forEach(function (k) {
        console.log("  " + k.padEnd(24) + "= " + JSON.stringify(real.consts[k]));
    });
    if (real.simOld && !real.simOld.error) {
        console.log("  老用户模拟（预置 v1 + duplicateCache）→ store = " + JSON.stringify(real.simOld.idb.storesOf("JAV-MultiTag")) + " / 版本 " + real.simOld.versions["JAV-MultiTag"]);
        console.log("  升级事件：" + JSON.stringify(real.simOld.upgradeLog));
    }

    const d1 = (byId["D-1"] || []);
    const d2 = (byId["D-2"] || []);
    const d3 = (byId["D-3"] || []).concat(byId["D-3b"] || []);
    const d4 = (byId["D-4"] || []);
    const d5 = (byId["D-5"] || []);
    const d6 = (byId["D-6"] || []);
    const d7 = (byId["D-7"] || []);

    check("D-1 三库各自独占", "JAV-MultiTag/appData · _dupcache/duplicateCache · _status/records",
        d1.length === 0, d1.length ? d1.map(function (f) { return f.text; }).join(" ; ")
            : "库名与 store 拓扑独立");

    check("D-2 8 表库版本 ≥ 2（老库可升级）", "JHS_STORAGE_DB_VERSION ≥ 2", d2.length === 0,
        d2.length ? d2[0].text : "版本 = " + real.consts.JHS_STORAGE_DB_VERSION);

    check("D-3 老用户库升级后补建 appData（机制级真跑）", "预置 v1 库 → open → appData 存在且可写读",
        d3.length === 0, d3.length ? d3.map(function (f) { return f.text; }).join(" ; ")
            : "预置 v1 库经 open 后 appData 已建出，写读往返成功");

    check("D-4 升级幂等不覆盖已有数据", "已有 appData 数据保留", d4.length === 0,
        d4.length ? d4[0].text : "contains 幂等判断生效，数据未被覆盖");

    check("D-5 无同库 store 竞争", "查重库 ≠ 8 表库", d5.length === 0,
        d5.length ? d5[0].text : "查重库 " + real.consts.DUP_DB_NAME + " 独立");

    check("D-6 无 abort 空壳", "onupgradeneeded 无抛错", d6.length === 0,
        d6.length ? d6[0].text : "升级过程无异常");

    check("D-7 无其他字面量指向查重库", "JAV-MultiTag 裸字面量无查重语义", d7.length === 0,
        d7.length ? d7.map(function (f) { return f.text; }).join(" ; ") : "无残留硬编码");

    // ---------------- 双向自证 ----------------
    // 红向①：版本退回 1 → D-3 必须红
    const v1 = rawSrc.replace(/(const\s+JHS_STORAGE_DB_VERSION\s*=\s*)2(\s*;)/, "$11$2");
    if (v1 !== rawSrc) {
        const f1 = (await detect(v1)).findings.filter(function (f) { return f.id === "D-3" || f.id === "D-3b"; });
        if (!f1.length) fatal("探测器单向失效：版本退回 1 后 D-3 仍绿", "说明桩未真正实现版本语义，D-3 恒绿无意义");
        check("D-3 探测器双向自证（红向）", "版本退回 1 必红", true, "defect D-3 findings=" + f1.length);
    } else {
        fatal("自证夹具构造失败", "找不到 JHS_STORAGE_DB_VERSION = 2 可改");
    }

    // 红向②：查重库改回同库 → D-5 必须红
    const sameName = rawSrc.replace(/(const\s+DUP_DB_NAME\s*=\s*)"[^"]*"/, "$1\"JAV-MultiTag\"");
    if (sameName !== rawSrc) {
        const f2 = (await detect(sameName)).findings.filter(function (f) { return f.id === "D-5"; });
        check("D-5 探测器双向自证（红向）", "查重库改回同库必红", f2.length > 0,
            f2.length ? "defect D-5 findings=" + f2.length : "未报红（探测器失效）");
    }

    // 绿向：真实源码若已全绿即成立；否则由上述红向 + 修复方向说明
    const stillRed = real.findings.length;
    if (!stillRed) {
        check("D-1..D-7 绿向自证", "真实源码满足全部拓扑与升级判据", true, "无红项即绿向成立");
    } else {
        run.skip("D-1..D-7 绿向自证", "真实源码存在 " + stillRed + " 条红项，待 repair 后转绿");
    }

    run.finish();
})().catch(function (e) {
    console.log("[FATAL] 门禁自身异常：" + (e && e.stack || e));
    process.exit(2);
});
