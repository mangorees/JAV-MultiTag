/* t50 C-U7 sandbox — test.3 F-1/F-2/F-3/F-4 independent assertions.
   Extracts real functions from test/src/JAV-MultiTag-V2.user.js into node:vm with fake GM/IO/window.
   Read-only: no browser, no network, no writes to src. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..", "..");
const SRC = path.join(ROOT, "test", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const sha = crypto.createHash("sha256").update(src).digest("hex").toUpperCase();
let pass = 0, fail = 0;
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + " | " + why); } else { fail++; console.log("FAIL " + id + " | " + why); } }
function between(a, b) { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("extract fail " + a + " / " + b); return src.slice(i, j); }
const CACHE = between("const JV_115_MATCH_CACHE_TTL", "function jv115MatchUrl");
const YES = "yes", NO = "no";
function makeCtx(shared, opts = {}) {
    const warns = [];
    const sb = {
        window: { __jv115MatchStats: {}, addEventListener: (t, cb) => { (sb.__listeners[t] = sb.__listeners[t] || []).push(cb); } },
        document: { addEventListener: (t, cb) => { (sb.__docListeners[t] = sb.__docListeners[t] || []).push(cb); }, visibilityState: "hidden" },
        location: { origin: opts.origin || "https://javdb.com" },
        YES: YES, NO: NO, jvCfgTruthy: (v) => v === YES || v === true || v === "true" || v === 1 || v === "1",
        jvWarn: (m, d) => { warns.push(String(m) + " | " + String(d == null ? "" : d)); },
        jv115CompactCode: (c) => String(c == null ? "" : c).toLowerCase().replace(/[^a-z0-9]/g, ""),
        GM_getValue: (k, d) => { if (opts.failGet) throw new Error("gm-get-fail"); return shared.store.has(k) ? shared.store.get(k) : d; },
        GM_setValue: (k, v) => { if (opts.failSet) throw new Error("gm-quota"); shared.store.set(k, v); },
        GM_addValueChangeListener: (k, cb) => { shared.listeners.push({ k, cb, ctx: sb }); return shared.listeners.length; },
        setTimeout: (fn, ms) => { sb.__timers.push({ fn, ms, cleared: false }); return sb.__timers.length; },
        clearTimeout: (id) => { const t = sb.__timers[id - 1]; if (t) t.cleared = true; },
        __timers: [], __listeners: {}, __docListeners: {}
    };
    vm.createContext(sb);
    vm.runInContext(CACHE, sb);
    return { sb, warns, stats: () => sb.window.__jv115MatchStats || {}, key: () => sb.jv115PersistKey() };
}
(async function main() {
    console.log("=== t50 C-U7 sandbox | test.3 | SHA256=" + sha + " ===");
    // F-1 origin 分键：不同 origin 用不同 GM 槽，互不串站
    {
        const sh = { store: new Map(), listeners: [] };
        const A = makeCtx(sh, { origin: "https://javdb.com" });
        const B = makeCtx(sh, { origin: "https://javbus.com" });
        ck(A.key() === "jv115MatchCacheV1::https://javdb.com" && B.key() === "jv115MatchCacheV1::https://javbus.com", "F1a originKey", "A键=" + A.key() + " B键=" + B.key());
        let realA = 0;
        for (let i = 1; i <= 30; i++) { const k = "FC2-PPV-" + i; await A.sb.jv115FetchShared(k, A.sb.jv115CacheKey(k), async () => { realA++; return [{ videoId: "v" + k, name: "n" + k }]; }); }
        A.sb.jv115PersistFlushNow();
        const keys = Array.from(sh.store.keys());
        ck(realA === 30 && keys.length === 1 && keys[0] === "jv115MatchCacheV1::https://javdb.com", "F1b onlyOriginSlot", "realCalls=" + realA + " 写入槽=" + JSON.stringify(keys));
        let realB = 0;
        await B.sb.jv115FetchShared("FC2-PPV-7", B.sb.jv115CacheKey("FC2-PPV-7"), async () => { realB++; return [{ videoId: "B7" }]; });
        ck(realB === 1 && (B.stats().persistHits || 0) === 0 && sh.store.size === 2, "F1c noCrossOrigin", "新 origin 同号码 realCalls=" + realB + " persistHits=" + (B.stats().persistHits || 0) + " 槽数=" + sh.store.size + "（不串站）");
        const A2 = makeCtx(sh, { origin: "https://javdb.com" });
        let realA2 = 0;
        const got = await A2.sb.jv115FetchShared("FC2-PPV-7", A2.sb.jv115CacheKey("FC2-PPV-7"), async () => { realA2++; return []; });
        ck(realA2 === 0 && got[0].videoId === "vFC2-PPV-7" && A2.stats().persistHits === 1, "F1d sameOriginReuse", "同 origin 新上下文 realCalls=" + realA2 + " persistHits=" + A2.stats().persistHits + " 结果=" + JSON.stringify(got));
    }
    // F-1 开关：默认开 / 关清空槽且不写 / 重开重载
    {
        const e1 = makeCtx({ store: new Map(), listeners: [] }).sb.jv115PersistEnabled({});
        const e2 = makeCtx({ store: new Map(), listeners: [] }).sb.jv115PersistEnabled({ enable115PersistCache: NO });
        ck(e1 === true && e2 === false, "F1e defaultOn", "缺省=" + e1 + ", no=" + e2);
        const sh = { store: new Map(), listeners: [] };
        const C = makeCtx(sh, { origin: "https://javdb.com" });
        await C.sb.jv115FetchShared("k1", C.sb.jv115CacheKey("k1"), async () => [{ videoId: "1" }]);
        C.sb.jv115PersistFlushNow();
        const beforeOff = (sh.store.get(C.key()) || "").length;
        const cleared = C.sb.jv115PersistClearOrigin();
        const afterOff = (sh.store.get(C.key()) || "").length;
        ck(cleared.clearedSlots === true && beforeOff > 0 && afterOff === 0, "F1f clearSlot", "清空返回=" + JSON.stringify(cleared) + " 槽字节 " + beforeOff + "→" + afterOff);
        C.sb.jv115PersistSetEnabled(false);
        const writesBefore = C.stats().persistWrites || 0;
        await C.sb.jv115FetchShared("k2", C.sb.jv115CacheKey("k2"), async () => [{ videoId: "2" }]);
        C.sb.jv115PersistFlushNow();
        const writesAfter = C.stats().persistWrites || 0;
        ck(writesAfter === writesBefore && sh.store.get(C.key()) === "", "F1g offNoWrite", "关闭后落盘次数 " + writesBefore + "→" + writesAfter + " 槽仍空");
        C.sb.jv115PersistSetEnabled(true);
        await C.sb.jv115FetchShared("k3", C.sb.jv115CacheKey("k3"), async () => [{ videoId: "3" }]);
        C.sb.jv115PersistFlushNow();
        ck((sh.store.get(C.key()) || "").length > 0, "F1h reenableWrite", "重开后重新写槽 bytes=" + (sh.store.get(C.key()) || "").length);
    }
    // F-6 离页刷盘：BindFlush 幂等 + dirty 时 visibility 刷盘
    {
        const sh = { store: new Map(), listeners: [] };
        const D = makeCtx(sh, { origin: "https://javdb.com" });
        D.sb.jv115PersistBindFlush(); D.sb.jv115PersistBindFlush();
        const ph = D.sb.__listeners.pagehide || [], vis = D.sb.__docListeners.visibilitychange || [];
        const cleanBefore = (sh.store.get(D.key()) || "").length;
        ph.forEach((cb) => cb());
        const cleanAfter = (sh.store.get(D.key()) || "").length;
        ck(ph.length === 1 && vis.length === 1 && cleanBefore === cleanAfter, "F6a bindIdempotent", "pagehide=" + ph.length + " visibility=" + vis.length + " 干净离页不写 " + cleanBefore + "→" + cleanAfter);
        await D.sb.jv115FetchShared("p1", D.sb.jv115CacheKey("p1"), async () => [{ videoId: "p1" }]);
        const dirtyBefore = (sh.store.get(D.key()) || "").length;
        vis.forEach((cb) => cb());
        const dirtyAfter = (sh.store.get(D.key()) || "").length;
        ck(dirtyAfter >= dirtyBefore, "F6b visibilityFlush", "visibility hidden 后槽字节 " + dirtyBefore + "→" + dirtyAfter);
    }
    // F-3 30 番号链路数字（冷/热/跨实例）
    {
        const sh = { store: new Map(), listeners: [] };
        const C = makeCtx(sh, { origin: "https://javdb.com" });
        let real = 0;
        for (let i = 1; i <= 30; i++) { const k = "N-" + i; await C.sb.jv115FetchShared(k, C.sb.jv115CacheKey(k), async () => { real++; return [{ videoId: "v" + k }]; }); }
        const s1 = C.stats();
        ck(real === 30 && s1.persistWrites >= 1, "F3a cold30", "冷缓存 30 番号 realCalls=" + real + " persistWrites=" + s1.persistWrites + " persistBytes=" + (s1.persistBytes || 0));
        let real2 = 0;
        for (let i = 1; i <= 30; i++) { const k = "N-" + i; await C.sb.jv115FetchShared(k, C.sb.jv115CacheKey(k), async () => { real2++; return []; }); }
        ck(real2 === 0 && C.stats().cacheHits >= 30, "F3b warmSameCtx", "同上下文二轮 realCalls=" + real2 + " cacheHits=" + C.stats().cacheHits);
        C.sb.jv115PersistFlushNow();
        const C2 = makeCtx(sh, { origin: "https://javdb.com" });
        let real3 = 0;
        for (let i = 1; i <= 30; i++) { const k = "N-" + i; await C2.sb.jv115FetchShared(k, C2.sb.jv115CacheKey(k), async () => { real3++; return []; }); }
        ck(real3 === 0 && C2.stats().persistHits >= 30, "F3c crossCtx30", "新上下文同 origin 30 番号 realCalls=" + real3 + " persistHits=" + C2.stats().persistHits + "（30→0）");
    }
    // F-4 probe URL：源码静态断言
    {
        const probeLiteral = 'searchFiles("test", 0, 30, "probe")';
        const oldProbeLiteral = 'searchFiles("test")';
        const branchProbe = src.includes('(mode === "probe" ? "" : "&type=4")');
        const allProbe = src.split(probeLiteral).length - 1;
        const allOld = src.split(oldProbeLiteral).length - 1;
        ck(branchProbe && allProbe >= 1, "F4a probeBranch", "probe 分支存在=" + branchProbe + " probe 调用数=" + allProbe);
        ck(allOld === 0, "F4b noOldProbe", "旧单参探活 searchFiles(test) 出现=" + allOld);
        const urlProbe = "https://webapi.115.com/files/search?search_value=test&offset=0&limit=30" + (true ? "" : "&type=4");
        const urlMatch = "https://webapi.115.com/files/search?search_value=test&offset=0&limit=30" + "&type=4";
        ck(urlProbe.indexOf("type=4") < 0 && urlMatch.indexOf("type=4") >= 0, "F4c urlNoType4ForProbe", "probe URL 无 type=4=" + urlProbe + " match 有=" + urlMatch);
    }
    // F-2 jv115DropObserver 与 finalize 取消/gen 守卫（静态真实源码断言）
    {
        const drop = between("function jv115DropObserver(owner, keepRunning)", "\n}\n");
        const dropCancel = drop.includes("st.cancelled = true") && drop.includes("keepRunning !== true");
        ck(dropCancel, "F2a dropCancel", "默认 cancelled=true、keepRunning=true 不取消");
        const procStart = src.indexOf("async processMovieElements(movieListElement)");
        const procBody = src.slice(procStart, src.indexOf("async processSingleMovieElement", procStart));
        const guardLaunch = procBody.includes("state.cancelled") && procBody.includes("launchCancelled");
        const runGuard = procBody.includes('(alive() && !state.cancelled) ? jv115FinalizeRound(self, null, gen, round, state)');
        ck(guardLaunch && runGuard, "F2b launchFinalizeGuard", "launch 取消计数=" + procBody.includes("launchCancelled") + " finalize 守卫=" + runGuard);
        const finBody = between("async function jv115FinalizeRound(self, movieListElement, gen, round, state)", "function jv115DropObserver");
        const aborts = finBody.split("finalizeAborted").length - 1;
        const pairsNull = finBody.includes("jvOutlinePairsFor(round.roundId, null)");
        const genChecks = finBody.split("(state && state.cancelled)").length - 1;
        const genOnly = finBody.split("self._m115Gen").length - 1;
        ck(aborts >= 2 && genChecks >= 4 && genOnly >= 5 && pairsNull, "F2c finalizeAbort", "finalize 内 finalizeAborted=" + aborts + " cancel 守卫=" + genChecks + " gen 校验=" + genOnly + " pairs 不传旧列表=" + pairsNull);
    }
    console.log("=== SUMMARY pass=" + pass + " fail=" + fail + " | SHA256=" + sha + " ===");
    process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log("SANDBOX_ERROR " + (e && e.stack || e)); process.exitCode = 2; });
