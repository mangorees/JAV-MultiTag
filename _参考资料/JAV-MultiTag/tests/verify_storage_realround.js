#!/usr/bin/env node
/**
 * verify_storage_realround.js —— 存储层「真实往返」证据门（t76 / 编号 091）
 *
 * 定位：verify_storage_migration.js（22 PASS，但全部 stub）的补充证据。
 *       本脚本把 6 条从 stub 断言升级为「异步存储兼容层上的真实写入→读回」往返。
 *
 * 零 gate、常态跑；零第三方依赖；只读磁盘 src，绝不写 src/state。
 *
 * ── 关键诚实声明（必须随报告一起读）────────────────────────────────
 * 1. 磁盘 src 当前 VERSION="0.1.0" < MIGRATION_MIN_VERSION="1.0.0"，版本护栏恒命中：
 *    runOnce / migrateOrigin 在真实态一律返回 version-guard 零写（G1 组证明这一点）。
 *    为验证「护栏解锁后的真实写入编排」，本脚本在 **vm 内存**里加载一份
 *    VERSION 提升到 "1.0.0" 的副本（ARM_TEXT），磁盘 src 一字不改。
 * 2. node 没有 IndexedDB。本脚本用「最小异步 KV 兼容层」：get/put 全部走
 *    setTimeout(...,0)，首次读异步到达；writer 返回的 Promise 由用例显式 await。
 *    这验证了分片键派生、异步 await 编排、幂等打标、冲突合并、导出净化的**逻辑**，
 *    但证明不了「真实浏览器 IndexedDB 的事务原子性 / 游标行为 / 配额异常完全相同」。
 *    详见报告 091「未验证清单」。
 *
 * 六条真实往返（对应派单 1-6）：
 *   R1 64 分片写入/读回全等（覆盖 javmt_sync_shard_00..3f）
 *   R2 per-origin 隔离（两 origin 各自打标，flag 键互不可见；业务分片键为 global 设计）
 *   R3 异步读空红线 A（空 / 超时 / 抛错三种零写零打标 + 保留重试）
 *   R4 迁移幂等（migrateOrigin 三次第 2/3 零写；runOnce flag 存在零写）
 *   R5 冲突合并真实数据（mergeStatus R1-R4 + reduceStatus hit>miss>pending>failed）
 *   R6 exportDataSafe 凭据零外泄（8 类凭据哨兵串零出现）
 *
 * 负对照三组（M1/M2/M3）：每组在内存副本上变异 → node --check + grep 变异落地 →
 *   断言对应探针必红。变异只落在 %TEMP% 临时文件，不碰磁盘 src。
 *
 * 返回码：0 = 六组全绿且三组负对照均按预期翻红；1 = 任一不符。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const os = require("os");
const { execFileSync } = require("child_process");

const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

// 内存解锁副本：只在字符串里改 VERSION，磁盘不动。必须命中且只命中一次。
const VERSION_NEEDLE = 'const VERSION = "0.1.0"';
const VERSION_ARMED = 'const VERSION = "1.0.0"';
const versionHits = SRC_TEXT.split(VERSION_NEEDLE).length - 1;
if (versionHits !== 1) {
    console.error("FATAL: 期望源码里 VERSION 字面量恰好 1 处，实际 " + versionHits + " 处；拒绝继续（防止误改无关版本串）");
    process.exit(2);
}
const ARM_TEXT = SRC_TEXT.replace(VERSION_NEEDLE, VERSION_ARMED);

// ── 断言累加器 ──────────────────────────────────────────────────────
let pass = 0, fail = 0;
const failures = [];
function ok(name, detail) { pass++; console.log("  [PASS] " + name + (detail ? "  — " + detail : "")); }
function bad(name, actual, expected, redline) {
    fail++;
    const m = "  [FAIL] " + name + " | 实际值=" + JSON.stringify(actual)
        + " | 期望值=" + JSON.stringify(expected) + " | 违反红线=" + redline;
    console.log(m); failures.push(m);
}
function check(name, cond, actual, expected, redline, detail) {
    if (cond) ok(name, detail); else bad(name, actual, expected, redline);
}

// ── 沙箱加载（镜像 verify_storage_migration.js，不改源码） ──────────
function loadApi(text, href) {
    const win = { location: { href: href, origin: new URL(href).origin } };
    const sandbox = {
        window: win, unsafeWindow: win,
        document: { querySelector: function () { return null; }, querySelectorAll: function () { return []; } },
        console: { log: function () {}, info: function () {}, warn: function () {}, error: function () {} },
        URL: URL, setTimeout: setTimeout, clearTimeout: clearTimeout
    };
    win.window = win; sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    new vm.Script(text, { filename: "JAV-MultiTag.user.js(memory)" }).runInContext(sandbox);
    return win.JAV_MULTITAG;
}

// ── 最小异步 KV 兼容层（模拟 IndexedDB 的异步 get/put） ─────────────
function makeAsyncStore() {
    const data = Object.create(null);
    const log = { reads: 0, writes: 0 };
    return {
        data: data, log: log,
        put: function (k, v) {
            return new Promise(function (res) {
                setTimeout(function () { data[k] = v; log.writes++; res(v); }, 0);
            });
        },
        get: function (k) {
            return new Promise(function (res) {
                setTimeout(function () { log.reads++; res(Object.prototype.hasOwnProperty.call(data, k) ? data[k] : undefined); }, 0);
            });
        },
        keys: function () { return Object.keys(data); }
    };
}
/** migrateOrigin 的 writer：把异步 put 收集起来，调用方 await 后再读回。 */
function makeAsyncWriter(store) {
    const pending = [];
    return {
        writer: function (k, v) { const p = store.put(k, v); pending.push(p); return p; },
        flush: async function () { await Promise.all(pending.splice(0)); }
    };
}

// ══════════════════════════════════════════════════════════════════════
//  探针（正负对照共用同一套，保证「变异确实让同一断言翻红」）
//  每个探针返回 {ok, actual, expected, redline, detail}
// ══════════════════════════════════════════════════════════════════════

/** R1：64 分片写入/读回全等 */
async function probeShardRound(api) {
    try {
        const store = makeAsyncStore();
        const aw = makeAsyncWriter(store);
        const PREFIX = "javmt_sync_shard_";
        const byIdx = Object.create(null);
        // 暴力找 key 使 shardKeyFor 覆盖全部 64 个下标
        for (let i = 0; i < 200000 && Object.keys(byIdx).length < 64; i++) {
            const k = "row_" + i;
            const sk = api.migration.shardKeyFor(k);
            const idx = sk.slice(PREFIX.length);
            if (!(idx in byIdx)) byIdx[idx] = { key: k, shard: sk, value: { n: i, label: "row-" + i, tag: "T" + i } };
        }
        const idxs = Object.keys(byIdx).sort();
        const expectedIdxs = Array.from({ length: 64 }, function (_, i) { return (i < 16 ? "0" : "") + i.toString(16); }).sort();
        const coverageOk = JSON.stringify(idxs) === JSON.stringify(expectedIdxs);
        // 写入 64 片（异步），显式 await 落地
        for (const idx of idxs) { const e = byIdx[idx]; aw.writer(e.shard, e.value); }
        await aw.flush();
        // 逐片异步读回并逐字段比对
        const readback = Object.create(null);
        let allEqual = true;
        const diffs = [];
        for (const idx of idxs) {
            const e = byIdx[idx];
            const got = await store.get(e.shard);
            readback[e.shard] = got;
            if (JSON.stringify(got) !== JSON.stringify(e.value)) { allEqual = false; diffs.push({ shard: e.shard, got: got, want: e.value }); }
        }
        const okAll = coverageOk && allEqual && store.log.writes === 64;
        return {
            ok: okAll,
            actual: { coverage: idxs.length, coverageOk: coverageOk, equal: allEqual, writes: store.log.writes, diffs: diffs.slice(0, 3) },
            expected: { coverage: 64, coverageOk: true, equal: true, writes: 64, diffs: [] },
            redline: "R1：64 分片键必须覆盖 00..3f 且写入读回逐字段全等",
            detail: "异步 KV 写入 " + store.log.writes + " 次 / 读回 " + store.log.reads + " 次"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R1：探针不得抛错" };
    }
}

/** R2：per-origin 隔离（同一 store 内两 origin 各自打标） */
async function probeOriginIsolation(api) {
    try {
        const store = makeAsyncStore();
        const aw = makeAsyncWriter(store);
        const originDb = "https://javdb.com", originBus = "https://www.javbus.com";
        const fkDb = api.migration.flagKey(originDb), fkBus = api.migration.flagKey(originBus);
        const readerDb = async function () { return { car_list: [{ carNum: "JAVDB-001", updateDate: "2026-01-01" }] }; };
        const readerBus = async function () { return { car_list: [{ carNum: "JAVBUS-002", updateDate: "2026-01-02" }] }; };
        const rDb = await api.migration.migrateOrigin(originDb, readerDb, { newStore: store.data, writer: aw.writer });
        await aw.flush();
        const rBus = await api.migration.migrateOrigin(originBus, readerBus, { newStore: store.data, writer: aw.writer });
        await aw.flush();
        const keys = store.keys();
        const cond = rDb.executed === true && rBus.executed === true
            && fkDb !== fkBus && keys.includes(fkDb) && keys.includes(fkBus)
            && store.data[fkDb] === true && store.data[fkBus] === true
            && api.migration.flagKey(originDb).includes("javdb.com")
            && api.migration.flagKey(originBus).includes("javbus.com");
        // 删 javdb flag 不影响 javbus flag（独立键）
        delete store.data[fkDb];
        const independent = store.data[fkBus] === true && !(fkDb in store.data);
        return {
            ok: cond && independent,
            actual: { fkDb: fkDb, fkBus: fkBus, bothFlags: keys.filter(function (k) { return k.indexOf("migrated_from_jhs__") === 0; }), independent: independent },
            expected: { twoDistinctFlags: true, independent: true },
            redline: "R2：per-origin flag 必须各自独立、互不可见；业务分片键为 global 设计（不含 origin）",
            detail: "两 flag 共存且删一不影响另一；业务分片键跨站共享属 052 §2 既定设计"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R2：探针不得抛错" };
    }
}

/** R3：异步读空红线 A（空 / 超时 / 抛错三种零写零打标 + 保留重试） */
async function probeAsyncEmpty(api) {
    try {
        const scenarios = [
            { name: "空 null", reader: async function () { return null; } },
            { name: "超时 reject", reader: function () { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error("IDB open timeout")); }, 0); }); } },
            { name: "同步抛错", reader: function () { throw new Error("IDB broken"); } }
        ];
        const details = [];
        let allSafe = true;
        for (const s of scenarios) {
            const store = makeAsyncStore();
            const aw = makeAsyncWriter(store);
            let threw = false, res = null;
            try { res = await api.migration.migrateOrigin("https://javdb.com", s.reader, { newStore: store.data, writer: aw.writer }); }
            catch (e) { threw = true; }
            await aw.flush();
            const keys = store.keys();
            const flag = api.migration.flagKey("https://javdb.com");
            const safe = !threw && res && res.executed === false && store.log.writes === 0 && keys.length === 0 && !(flag in store.data);
            if (!safe) allSafe = false;
            details.push({ name: s.name, threw: threw, reason: res && res.reason, writes: store.log.writes, keys: keys.length });
        }
        // 保留重试：换正常 reader 应成功（前三种失败没有锁死 flag）
        const store = makeAsyncStore();
        const aw = makeAsyncWriter(store);
        const retry = await api.migration.migrateOrigin("https://javdb.com", async function () { return { car_list: [{ carNum: "RETRY-1" }] }; }, { newStore: store.data, writer: aw.writer });
        await aw.flush();
        const retryOk = retry.executed === true;
        return {
            ok: allSafe && retryOk,
            actual: { scenarios: details, retryExecuted: retry.executed },
            expected: { allZeroWriteNoFlag: true, retryExecuted: true },
            redline: "R3（041 红线A）：IndexedDB 读空/超时/抛错必须零写、不打标、保留重试，不得覆盖用户数据",
            detail: "三种异步失败均零写 + 后续正常 reader 可重试成功"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R3：探针不得抛错（抛错本身即读空保护缺失）" };
    }
}

/** R4：迁移幂等（migrateOrigin 三次 + runOnce flag 检查） */
async function probeIdempotent(api) {
    try {
        const store = makeAsyncStore();
        const aw = makeAsyncWriter(store);
        const origin = "https://javdb.com";
        const reader = async function () { return { car_list: [{ carNum: "ABC-1", updateDate: "2026-01-01" }], filter_keyword_title: ["k"] }; };
        const opts = { newStore: store.data, writer: aw.writer };
        const r1 = await api.migration.migrateOrigin(origin, reader, opts); await aw.flush();
        const w1 = store.log.writes;
        const r2 = await api.migration.migrateOrigin(origin, reader, opts); await aw.flush();
        const r3 = await api.migration.migrateOrigin(origin, reader, opts); await aw.flush();
        const ro = api.migration.runOnce(origin, store.data);
        const wEnd = store.log.writes;
        const okAll = r1.executed === true && r2.executed === false && r2.reason === "already-migrated"
            && r3.executed === false && r3.reason === "already-migrated"
            && ro.executed === false && ro.reason === "already-migrated" && wEnd === w1;
        return {
            ok: okAll,
            actual: { first: r1.executed, second: r2.reason, third: r3.reason, runOnce: ro.reason, writesFirst: w1, writesEnd: wEnd },
            expected: { first: true, second: "already-migrated", third: "already-migrated", runOnce: "already-migrated", writesUnchanged: true },
            redline: "R4：flag 已存在即零写；runOnce 与 migrateOrigin 都必须幂等",
            detail: "首次写 " + w1 + " 次，三次后仍 " + wEnd + " 次"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R4：探针不得抛错" };
    }
}

/** R5：冲突合并真实数据（mergeStatus R1-R4 + reduceStatus 四态） */
function probeMerge(api) {
    try {
        const m = api.migration.mergeStatus;
        const samples = [
            { rule: "R1 同刻→优先级", a: { carNum: "FILTER", status: "filter", ts: 1000 }, b: { carNum: "WAIT", status: "waitDown", ts: 1000 }, want: "FILTER" },
            { rule: "R2 近窗(500ms)→优先级", a: { carNum: "WATCH", status: "hasWatch", ts: 1000 }, b: { carNum: "DOWN", status: "hasDown", ts: 1500 }, want: "DOWN" },
            { rule: "R3 远窗(199000ms)→LWW", a: { carNum: "FAV", status: "favorite", ts: 1000 }, b: { carNum: "WAIT", status: "waitDown", ts: 200000 }, want: "WAIT" }
        ];
        const mergeOk = samples.every(function (s) { return m(s.a, s.b).carNum === s.want; });
        const gotMerge = samples.map(function (s) { return { rule: s.rule, got: m(s.a, s.b).carNum, want: s.want }; });
        const p = m.shouldPropagateDelete;
        const del = {
            r4propagate: p({ deleted: true, deletedAt: 2000 }, { statusTs: 1950 }) === true,
            r4old: p({ deleted: true, deletedAt: 1000 }, { statusTs: 2000 }) === false,
            r4over: p({ deleted: true, deletedAt: 200000 }, { statusTs: 100000 }) === false
        };
        const delOk = del.r4propagate && del.r4old && del.r4over;
        // 查重四态归并（hit>miss>pending>failed；miss 语义=全 miss）
        const rs = api.duplicate.reduceStatus;
        const dup = {
            hit: rs([{ ok: true, hit: true }, { ok: false, err: { kind: "network" } }]) === "hit",
            miss: rs([{ ok: true, hit: false }, { ok: true, hit: false }]) === "miss",
            pending: rs([{ ok: false, err: { kind: "timeout" } }, { ok: true, hit: false }]) === "pending",
            failed: rs([{ ok: false, err: { kind: "network" } }, { ok: true, hit: false }]) === "failed",
            hitBeatsPending: rs([{ ok: false, err: { kind: "timeout" } }, { ok: true, hit: true }]) === "hit"
        };
        const dupOk = Object.keys(dup).every(function (k) { return dup[k]; });
        const okAll = mergeOk && delOk && dupOk;
        return {
            ok: okAll,
            actual: { merge: gotMerge, del: del, dup: dup },
            expected: { mergeAll: true, delAll: true, dupAll: true },
            redline: "R5：mergeStatus R1-R4 + reduceStatus hit>miss>pending>failed 必须与源码/023 一致",
            detail: "六态 3 样本 + 删除 3 样本 + 查重 5 样本"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R5：探针不得抛错" };
    }
}

/** R6：exportDataSafe 凭据零外泄（8 类哨兵串零出现） */
function probeExport(api) {
    try {
        const SECRETS = ["jhs_appAuthorization", "jhs_jdsignature", "refresh_token",
            "webDavUrl", "webDavUsername", "webDavPassword", "apiKey", "webdav_credential"];
        const marks = Object.create(null);
        SECRETS.forEach(function (s) { marks[s] = "__SENTINEL_" + s + "_A7F3__"; });
        const source = {
            car_list: [{ carNum: "ABC-1" }], filter_keyword_title: ["k"],
            jhs_appAuthorization: marks.jhs_appAuthorization, jhs_jdsignature: marks.jhs_jdsignature,
            refresh_token: marks.refresh_token, webDavUrl: marks.webDavUrl, webDavUsername: marks.webDavUsername,
            webDavPassword: marks.webDavPassword, apiKey: marks.apiKey, webdav_credential: marks.webdav_credential,
            setting: { theme: "dark", refresh_token: marks.refresh_token, webDavPassword: marks.webDavPassword, apiKey: marks.apiKey }
        };
        const res = api.migration.exportDataSafe(source);
        const json = JSON.stringify(res.data);
        const leaked = SECRETS.filter(function (s) { return json.indexOf(marks[s]) !== -1; });
        const hasBiz = json.indexOf("ABC-1") !== -1;
        const okAll = leaked.length === 0 && hasBiz && res.credentialKey === "webdav_credential";
        return {
            ok: okAll,
            actual: { leaked: leaked, hasBusinessData: hasBiz, credentialKey: res.credentialKey, excluded: res.excluded },
            expected: { leaked: [], hasBusinessData: true, credentialKey: "webdav_credential" },
            redline: "R6：8 类凭据（含 setting 内 3 项 + WebDAV 明文密码）一个字节都不得进导出",
            detail: "导出长度 " + json.length + " B，排除项 " + (res.excluded || []).length + " 个"
        };
    } catch (e) {
        return { ok: false, actual: { threw: String(e && e.message || e) }, expected: { threw: null }, redline: "R6：探针不得抛错" };
    }
}

// ══════════════════════════════════════════════════════════════════════
//  负对照：三组内存变异（M1 读空保护 / M2 分片 8 进制 / M3 凭据剔除）
// ══════════════════════════════════════════════════════════════════════
const MUT_DIR = path.join(os.tmpdir(), "javmt_realround_mutants");
const MUTANTS = [
    {
        id: "M1", target: "R3",
        from: 'if (isThenable(legacy) || !legacy || typeof legacy !== "object") {',
        to: 'if (false) { // MUT: 删读空保护',
        probe: probeAsyncEmpty,
        reason: "删掉读空保护后，null 场景会走进 forEach 抛错 / 写入，R3 必红"
    },
    {
        id: "M2", target: "R1",
        from: 'idx.toString(16);',
        to: 'idx.toString(8); // MUT: 8 进制',
        probe: probeShardRound,
        reason: "分片键从 00..3f 变 8 进制，键格式/覆盖校验失败，R1 必红"
    },
    {
        id: "M3", target: "R6",
        from: 'delete v[ck];',
        to: 'void 0; // MUT: 不删 setting 内凭据',
        probe: probeExport,
        reason: "setting 内凭据不再剔除，哨兵串外泄，R6 必红"
    }
];

async function runNegativeControls(armedApi) {
    try { fs.mkdirSync(MUT_DIR, { recursive: true }); } catch (e) {}
    console.log("\n== 负对照三组（内存变异 → node --check → grep 落地 → 必红）==");
    const pending = [];
    for (const mu of MUTANTS) {
        const hits = ARM_TEXT.split(mu.from).length - 1;
        if (hits !== 1) {
            bad("MUT " + mu.id + " 变异锚点唯一", { hits: hits, anchor: mu.from }, { hits: 1 }, "负对照：变异锚点必须恰好命中 1 处");
            continue;
        }
        const mutated = ARM_TEXT.replace(mu.from, mu.to);
        const f = path.join(MUT_DIR, "mutant_" + mu.id + ".js");
        fs.writeFileSync(f, mutated, "utf8");
        // 三件套①：node --check
        let synOk = false, synErr = "";
        try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); synOk = true; }
        catch (e) { synErr = String(e && e.message || e); }
        check("MUT " + mu.id + " node --check exit0", synOk, synErr || "exit0", "exit0", "负对照：变异体必须是合法 JS");
        // 三件套②：grep 变异真落地（新串存在且旧串消失）
        const landed = mutated.indexOf(mu.to) !== -1 && mutated.indexOf(mu.from) === -1;
        check("MUT " + mu.id + " grep 变异真落地", landed,
            { hasNew: mutated.indexOf(mu.to) !== -1, hasOld: mutated.indexOf(mu.from) !== -1 },
            { hasNew: true, hasOld: false }, "负对照：变异必须真正替换源码行为");
        // 三件套③：用变异体加载 api，探针必红
        let mutApi = null;
        try { mutApi = loadApi(mutated, "https://javdb.com/"); } catch (e) { mutApi = null; }
        if (!mutApi) {
            bad("MUT " + mu.id + " 变异体可加载", { loaded: false }, { loaded: true }, "负对照：变异体须可加载才能验证翻红");
            continue;
        }
        pending.push(
            Promise.resolve(mu.probe(mutApi)).then(function (r) {
                check("MUT " + mu.id + " → " + mu.target + " 必红", r.ok === false,
                    { probeOk: r.ok, actual: r.actual }, { probeOk: false },
                    "负对照：" + mu.reason);
            }).catch(function (e) {
                // 变异体探针抛错本身也算「必红」达成（例如 R3 删保护后会读到 null 并抛）
                ok("MUT " + mu.id + " → " + mu.target + " 必红（探针抛错即翻红）", String(e && e.message || e));
            })
        );
        console.log("    · 变异文件：" + f);
        console.log("    · 说明：" + mu.reason);
    }
    await Promise.all(pending);
}

// ══════════════════════════════════════════════════════════════════════
//  主流程
// ══════════════════════════════════════════════════════════════════════
(async function main() {
    console.log("============================================================");
    console.log("verify_storage_realround.js — 存储层真实往返证据门（t76 / 091）");
    console.log("src=" + SRC);
    console.log("MODE: real(护栏态) + armed(内存 VERSION=1.0.0 解锁写入编排；磁盘未改)");
    console.log("STORE: node 异步 KV 兼容层（setTimeout 0），非真实浏览器 IndexedDB");
    console.log("============================================================");

    // G1：真实 src 的护栏态（证明 armed 的正当性）
    console.log("\n== G1 真实 src 护栏态 ==");
    const realApi = loadApi(SRC_TEXT, "https://javdb.com/");
    check("G1a 真实 src migration.enabled()===false", realApi.migration.enabled() === false,
        realApi.migration.enabled(), false, "G1：真实态版本护栏必须生效");
    const realRun = realApi.migration.runOnce("https://javdb.com", {});
    check("G1b 真实 src runOnce 返回 version-guard 零写", realRun.executed === false && realRun.reason === "version-guard",
        realRun, { executed: false, reason: "version-guard" }, "G1：Phase0/1 收口期迁移入口不得执行");
    const realMig = await realApi.migration.migrateOrigin("https://javdb.com", async function () { return { car_list: [{}] }; }, {});
    check("G1c 真实 src migrateOrigin 返回 version-guard 零写", realMig.executed === false && realMig.reason === "version-guard",
        realMig, { executed: false, reason: "version-guard" }, "G1：真实态不得绕过护栏写库");

    // armed api
    const api = loadApi(ARM_TEXT, "https://javdb.com/");

    const groups = [
        ["R1 64 分片写入/读回全等", probeShardRound(api)],
        ["R2 per-origin 隔离", probeOriginIsolation(api)],
        ["R3 异步读空红线 A", probeAsyncEmpty(api)],
        ["R4 迁移幂等", probeIdempotent(api)],
        ["R5 冲突合并真实数据", Promise.resolve(probeMerge(api))],
        ["R6 exportDataSafe 凭据零外泄", Promise.resolve(probeExport(api))]
    ];
    for (const g of groups) {
        console.log("\n== " + g[0] + " ==");
        const r = await g[1];
        check(g[0], r.ok, r.actual, r.expected, r.redline, r.detail);
    }

    // 负对照（内部 await 所有变异探针，含异步 setTimeout KV 往返）
    await runNegativeControls(api);

    console.log("\n============================================================");
    console.log("断言总数=" + (pass + fail) + "  PASS=" + pass + "  FAIL=" + fail);
    if (failures.length) { console.log("失败明细："); failures.forEach(function (f) { console.log("  " + f); }); }
    console.log("结果：" + (fail === 0 ? "通过（六条真实往返全绿 + 三组负对照按预期翻红）" : "失败（有 FAIL）"));
    console.log("提示：本门不覆盖真实浏览器 IndexedDB 事务原子性 / 多标签并发 / 隐私模式降级 / WebDAV 网络往返");
    console.log("============================================================");
    process.exit(fail === 0 ? 0 : 1);
})().catch(function (e) {
    console.error("FATAL: " + (e && e.stack || e));
    process.exit(2);
});
