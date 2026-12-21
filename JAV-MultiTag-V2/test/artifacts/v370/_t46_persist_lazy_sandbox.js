/* t46 C-U7 沙箱：从现行 test/src/JAV-MultiTag-V2.user.js 抽取真实函数，在 node:vm 中验证
   #5 持久化缓存（跨上下文复用/TTL/容量/损坏/写入节流/失败留痕/跨标签合并）与 #4 视口懒匹配调度。
   不访问浏览器、网络；GM/IntersectionObserver 为假宿主。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..", "..");
const SRC = path.join(ROOT, "test", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const sha = crypto.createHash("sha256").update(src).digest("hex").toUpperCase();
let pass = 0, fail = 0;
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + " | " + why); } else { fail++; console.log("FAIL " + id + " | " + why); } }
function between(a, b) { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("extract fail " + a); return src.slice(i, j); }
const cacheBlock = between("const JV_115_MATCH_CACHE_TTL", "function jv115MatchUrl");
const KEY = "jv115MatchCacheV1";
function makeCtx(shared, opts = {}) {
    const warns = [];
    const sb = {
        window: {},
        jvWarn: (m, d) => { warns.push(String(m) + " | " + String(d == null ? "" : d)); },
        jv115CompactCode: (c) => String(c == null ? "" : c).toLowerCase().replace(/[^a-z0-9]/g, ""),
        GM_getValue: (k, d) => { if (opts.failGet) throw new Error("gm-get-fail"); return shared.store.has(k) ? shared.store.get(k) : d; },
        GM_setValue: (k, v) => { if (opts.failSet) throw new Error("gm-quota"); shared.store.set(k, v); },
        GM_addValueChangeListener: (k, cb) => { shared.listeners.push({ k, cb, ctx: sb }); return shared.listeners.length; },
        setTimeout: (fn, ms) => { sb.__timers.push({ fn, ms, cleared: false }); return sb.__timers.length; },
        clearTimeout: (id) => { const t = sb.__timers[id - 1]; if (t) t.cleared = true; },
        __timers: []
    };
    vm.createContext(sb);
    vm.runInContext(cacheBlock, sb);
    return { sb, warns, stats: () => sb.window.__jv115MatchStats || {} };
}
function payload(map) { return map.store.get(KEY); }
(async function main() {
    console.log("=== t46 C-U7 沙箱 | test.2 | SHA256=" + sha + " ===");
    // T1 写入节流 + 跨上下文复用
    {
        const sh = { store: new Map(), listeners: [] };
        const c1 = makeCtx(sh);
        let real = 0;
        const search = async (code) => { real++; return [{ videoId: "v" + code, name: "n-" + code }]; };
        for (let i = 1; i <= 30; i++) { const k = "FC2-PPV-" + i; await c1.sb.jv115FetchShared(k, c1.sb.jv115CacheKey(k), search); }
        const st1 = c1.stats();
        ck(real === 30, "T1a realCalls", "首轮 30 code realCalls=" + real);
        ck(st1.persistWrites === 1 && c1.sb.__timers.length >= 1, "T1b throttle", "同步落盘=" + st1.persistWrites + " 合并定时器=" + c1.sb.__timers.length + "（后续写入被节流）");
        const flushed = c1.sb.jv115PersistFlushNow();
        const p1 = payload(sh); let obj1 = null; try { obj1 = JSON.parse(p1); } catch (e) {}
        ck(flushed === true && obj1 && obj1.entries.length === 30, "T1c flush", "FlushNow=" + flushed + " 持久化条目=" + (obj1 ? obj1.entries.length : "bad") + " bytes=" + (p1 ? p1.length : 0) + " persistBytes=" + c1.stats().persistBytes);
        const c2 = makeCtx(sh);
        let real2 = 0;
        const got = await c2.sb.jv115FetchShared("FC2-PPV-7", c2.sb.jv115CacheKey("FC2-PPV-7"), async () => { real2++; return []; });
        const st2 = c2.stats();
        ck(real2 === 0 && Array.isArray(got) && got.length === 1 && st2.persistHits >= 1, "T1d crossCtx", "新上下文 realCalls=" + real2 + " 结果=" + JSON.stringify(got) + " persistLoaded=" + st2.persistLoaded + " persistHits=" + st2.persistHits);
    }
    // T2 持久化 TTL 过期 + 未来时间戳
    {
        const sh = { store: new Map(), listeners: [] };
        const now = Date.now();
        sh.store.set(KEY, JSON.stringify({ v: 1, at: now, entries: [["old", now - 61 * 60 * 1000, [{ videoId: "x" }]], ["future", now + 30 * 60 * 1000, [{ videoId: "y" }]], ["ok", now - 60 * 1000, [{ videoId: "z" }]]] }));
        const c = makeCtx(sh);
        const a = c.sb.jv115CacheGet("old"), b = c.sb.jv115CacheGet("future"), d = c.sb.jv115CacheGet("ok");
        ck(a === null && b === null && Array.isArray(d) && d.length === 1, "T2 persistTTL", "61min 过期=" + a + " 未来 30min=" + b + " 1min 内=" + JSON.stringify(d) + " persistDropped=" + c.stats().persistDropped + " persistLoaded=" + c.stats().persistLoaded);
        // 内存 TTL 10 分钟（非持久项）
        const cM = makeCtx({ store: new Map(), listeners: [] });
        cM.sb.jv115CachePut("mem1", [{ videoId: "m" }]);
        const m = vm.runInContext("__jv115MatchCache.get(\"mem1\")", cM.sb); m.at = Date.now() - 11 * 60 * 1000;
        const e = cM.sb.jv115CacheGet("mem1");
        ck(e === null && cM.stats().cacheExpired >= 1, "T2b memTTL", "内存项人为置 11min 前 → get=" + e + " cacheExpired=" + cM.stats().cacheExpired);
    }
    // T3 容量上限 1000（最旧淘汰）+ 定时节流后写全量
    {
        const sh = { store: new Map(), listeners: [] };
        const c = makeCtx(sh);
        for (let i = 0; i < 1001; i++) c.sb.jv115CachePut("k" + i, [{ videoId: "v", n: i }]);
        const size = vm.runInContext("__jv115MatchCache.size", c.sb);
        const oldest = c.sb.jv115CacheGet("k0"), newest = c.sb.jv115CacheGet("k1000");
        const st = c.stats();
        ck(size === 1000 && oldest === null && Array.isArray(newest) && st.cacheEvicted >= 1 && st.persistWrites === 1, "T3a capacity", "1001→size=" + size + " k0=" + oldest + " k1000=" + (newest ? "hit" : "miss") + " cacheEvicted=" + st.cacheEvicted + " 落盘次数(节流前)=" + st.persistWrites);
        const t = c.sb.__timers.find((x) => !x.cleared); if (t) t.fn();
        const p = payload(sh); let o = null; try { o = JSON.parse(p); } catch (e) {}
        ck(o && o.entries.length <= 1000 && c.stats().persistWrites === 2, "T3b persist cap", "定时落盘后 entries=" + (o ? o.entries.length : "bad") + " bytes=" + p.length + " persistWrites=" + c.stats().persistWrites);
    }
    // T4 损坏兜底：坏 JSON / 非 entries 结构 → 重置并留痕
    for (const [id, bad] of [["T4a badJson", "{oops"], ["T4b badShape", JSON.stringify({ v: 1, entries: "x" })]]) {
        const sh = { store: new Map(), listeners: [] }; sh.store.set(KEY, bad);
        const c = makeCtx(sh);
        const v = c.sb.jv115CacheGet("k");
        const st = c.stats();
        ck(v === null && st.persistCorrupt === 1 && sh.store.get(KEY) === "" && c.warns.some((w) => w.indexOf("115 持久化缓存损坏，已重置") >= 0), id, "get=" + v + " persistCorrupt=" + st.persistCorrupt + " GM 已重置为空串=" + (sh.store.get(KEY) === "") + " warn=" + c.warns.join(";"));
        const v2 = c.sb.jv115CachePut("k", [{ videoId: "1" }]);
        ck(sh.store.get(KEY) !== "" && c.stats().persistCorrupt === 1, id + "-recover", "损坏后下一次写回成功 bytes=" + (sh.store.get(KEY) || "").length + " persistCorrupt=" + c.stats().persistCorrupt);
    }
    // T5 写入失败：不抛出、留痕、dirty=true、内存仍可用、无新落盘
    {
        const sh = { store: new Map(), listeners: [] };
        const c = makeCtx(sh, { failSet: true });
        let threw = false;
        try { c.sb.jv115CachePut("a1", [{ videoId: "a" }]); } catch (e) { threw = true; }
        const st = c.stats(); const dirty = vm.runInContext("__jv115Persist.dirty", c.sb);
        const hit = c.sb.jv115CacheGet("a1");
        ck(!threw && st.persistWriteErrors >= 1 && dirty === true && Array.isArray(hit) && !sh.store.has(KEY) && c.warns.some((w) => w.indexOf("115 持久化缓存写入失败") >= 0), "T5 writeFail", "threw=" + threw + " persistWriteErrors=" + st.persistWriteErrors + " dirty=" + dirty + " 内存命中=" + (hit ? "yes" : "no") + " GM写入=" + sh.store.has(KEY) + " warn=" + c.warns.join(";"));
        // 读失败回落内存
        const cR = makeCtx({ store: new Map(), listeners: [] }, { failGet: true });
        let threwR = false; try { cR.sb.jv115CachePut("r1", [{ videoId: "r" }]); } catch (e) { threwR = true; }
        const hitR = cR.sb.jv115CacheGet("r1");
        ck(!threwR && Array.isArray(hitR) && cR.stats().persistReadErrors >= 1 && cR.warns.some((w) => w.indexOf("115 持久化缓存读取跳过") >= 0), "T5b readFail", "threw=" + threwR + " persistReadErrors=" + cR.stats().persistReadErrors + " 内存命中=" + (hitR ? "yes" : "no") + " warn=" + cR.warns.join(";"));
    }
    // T6 跨标签：A、B 各持上下文共享 GM；B 写后 A 通过监听合并；remote=false 忽略
    {
        const sh = { store: new Map(), listeners: [] };
        const cA = makeCtx(sh), cB = makeCtx(sh);
        cA.sb.jv115CachePut("ka", [{ videoId: "A" }]);
        cB.sb.jv115CachePut("kb", [{ videoId: "B" }]);
        const beforeA = cA.sb.jv115CacheGet("kb");
        const lA = sh.listeners.find((x) => x.ctx === cA.sb);
        if (lA) lA.cb(KEY, "", sh.store.get(KEY), false);
        const mergedFalse = cA.stats().persistRemoteMerged || 0;
        const afterFalse = cA.sb.jv115CacheGet("kb");
        if (lA) lA.cb(KEY, "", sh.store.get(KEY), true);
        const afterTrue = cA.sb.jv115CacheGet("kb");
        const m = cA.stats().persistRemoteMerged || 0;
        ck(beforeA === null && afterFalse === null && mergedFalse === 0 && Array.isArray(afterTrue) && afterTrue[0].videoId === "B" && m === 1 && cA.warns.some((w) => w.indexOf("115 持久化缓存跨标签并入") >= 0), "T6 crossTab", "A 初始 kb=" + beforeA + " remote=false merged=" + mergedFalse + " remote=true merged=" + m + " A 读 kb=" + JSON.stringify(afterTrue) + " 监听器注册=" + sh.listeners.length);
    }
    // ---------- #4 视口懒匹配 ----------
    const dropSrc = between("function jv115DropObserver(owner) {", "\n}\nfunction jv115FetchShared") + "\n}\n";
    const aProc = src.indexOf("    async processMovieElements(movieListElement) {");
    const bProc = src.indexOf("\n    }\n", aProc) + "\n    }\n".length;
    const procMethod = src.slice(aProc, bProc);
    function makeLazy(opts = {}) {
        const calls = [], resolves = [], finals = [], warns = [], ios = []; const stats = {};
        class FakeIO {
            constructor(cb, options) { this.cb = cb; this.options = options; this.observed = []; this.unobserved = []; this.disconnected = false; ios.push(this); }
            observe(el) { this.observed.push(el); }
            unobserve(el) { this.unobserved.push(el); this.observed = this.observed.filter((x) => x !== el); }
            disconnect() { this.disconnected = true; }
        }
        const marginPx = Number((src.match(/const JV_115_VIEWPORT_MARGIN_PX = (\d+);/) || [])[1]);
        const marginStr = JSON.parse((src.match(/const JV_115_VIEWPORT_MARGIN = ("[^"]+");/) || [])[1]);
        const sb = {
            window: { innerHeight: opts.vh == null ? 800 : opts.vh },
            JV_115_VIEWPORT_MARGIN_PX: marginPx,
            JV_115_VIEWPORT_MARGIN: marginStr,
            utils: { isHidden: () => false }, $: () => ({ find: () => [] }), isJavBus: false,
            IntersectionObserver: opts.noIO ? undefined : FakeIO,
            jvWarn: (m, d) => warns.push(String(m) + " | " + String(d == null ? "" : d)),
            jv115StatBump: (name, n) => { stats[name] = (stats[name] || 0) + (n == null ? 1 : n); },
            jv115FinalizeRound: (self, movieListElement, gen, round, state) => { finals.push({ gen, round, done: state.done, passes: state.passes, sameList: movieListElement === cards }); state.passes = (state.passes || 0) + 1; return Promise.resolve(); }
        };
        vm.createContext(sb);
        vm.runInContext(dropSrc + "\nthis.__drop = jv115DropObserver;\nconst __holder = {\n" + procMethod + "\n};\nthis.__proc = __holder.processMovieElements;", sb);
        const cards = [0, 1, 2, 3].map((i) => ({ id: ["a", "b", "c", "d"][i], getBoundingClientRect: () => ({ top: [0, 750, 1200, 1600][i], bottom: [100, 850, 1300, 1700][i] }) }));
        const obj = { _m115Gen: 1, _m115Round: { gen: 1, roundId: 7, hits: new Map(), vp: null }, _m115Observer: null };
        obj.processSingleMovieElement = (el) => { calls.push(el.id); if (opts.rejectId === el.id) return Promise.reject(new Error("boom")); return new Promise((res, rej) => resolves.push({ id: el.id, res, rej })); };
        return { sb, obj, cards, calls, resolves, finals, warns, ios, stats, proc: () => sb.__proc.call(obj, cards) };
    }
    const tick = async (n = 12) => { for (let i = 0; i < n; i++) await Promise.resolve(); };
    // L1 首屏立即 + 视口外延迟 → 滚动进入 → 分批收尾 → 全进入后断开
    {
        const L = makeLazy();
        await L.proc(); await tick();
        ck(L.calls.join(",") === "a,b" && L.ios.length === 1 && L.ios[0].options.rootMargin === "200px 0px" && L.ios[0].observed.map((x) => x.id).join(",") === "c,d" && L.stats.vpImmediate === 2 && L.stats.vpDeferred === 2, "L1a firstPaint", "立即发射=" + L.calls.join(",") + " IO.observe=" + (L.ios[0] ? L.ios[0].observed.map((x) => x.id).join(",") : "none") + " rootMargin=" + (L.ios[0] ? L.ios[0].options.rootMargin : "none") + " vpImmediate=" + L.stats.vpImmediate + " vpDeferred=" + L.stats.vpDeferred);
        L.resolves.find((r) => r.id === "a").res([{ videoId: "A" }]); await tick();
        ck(L.finals.length === 0, "L1b partial", "仅 a 返回时 pending=1 → finalizes=" + L.finals.length);
        L.resolves.find((r) => r.id === "b").res([{ videoId: "B" }]); await tick();
        ck(L.finals.length === 1 && L.finals[0].done === 2, "L1c firstFinalize", "a,b 都返回 → finalizes=" + L.finals.length + " done=" + (L.finals[0] && L.finals[0].done));
        L.ios[0].cb([{ target: L.cards[2], isIntersecting: true }, { target: L.cards[3], isIntersecting: false }]); await tick();
        ck(L.calls.join(",") === "a,b,c" && L.ios[0].observed.map((x) => x.id).join(",") === "d" && L.stats.vpTriggered === 1, "L1d triggerC", "进入 c 未进入 d → calls=" + L.calls.join(",") + " 剩余 observe=" + L.ios[0].observed.map((x) => x.id).join(",") + " vpTriggered=" + L.stats.vpTriggered);
        L.resolves.find((r) => r.id === "c").res([{ videoId: "C" }]); await tick();
        ck(L.finals.length === 2 && L.finals[1].done === 3 && !L.ios[0].disconnected, "L1e secondFinalize", "c 返回 → finalizes=" + L.finals.length + " done=" + L.finals[1].done + " 仍观察 d=" + !L.ios[0].disconnected);
        L.ios[0].cb([{ target: L.cards[3], isIntersecting: true }, { target: L.cards[0], isIntersecting: true }]); await tick();
        ck(L.calls.join(",") === "a,b,c,d" && L.ios[0].disconnected && L.obj._m115Observer === null && L.stats.vpTriggered === 2, "L1f allSeenDrop", "全部已启动 → calls=" + L.calls.join(",") + " disconnected=" + L.ios[0].disconnected + " _m115Observer=" + L.obj._m115Observer + " vpTriggered=" + L.stats.vpTriggered);
        L.resolves.find((r) => r.id === "d").res([{ videoId: "D" }]); await tick();
        ck(L.finals.length === 3 && L.finals[2].done === 4 && L.finals.every((f) => f.sameList) && L.finals.every((f) => f.gen === 1), "L1g thirdFinalize", "d 返回 → finalizes=" + L.finals.length + " done=" + L.finals[2].done + " 每次同一 movieListElement=" + L.finals.every((f) => f.sameList));
    }
    // L2 过期轮次：换代后旧观察断开，旧回调不再发射
    {
        const L = makeLazy();
        await L.proc(); await tick();
        const oldCb = L.ios[0].cb;
        L.resolves.find((r) => r.id === "a").res([]); L.resolves.find((r) => r.id === "b").res([]); await tick();
        L.obj._m115Gen = 2;
        oldCb([{ target: L.cards[2], isIntersecting: true }]); await tick();
        const afterCb = L.calls.length;
        L.sb.__drop(L.obj);
        const st = L.obj._m115Round.vp; // 注意：此处仍为旧 round（__drop 先于新轮赋值调用，与 matchMovieList 同序）
        oldCb([{ target: L.cards[3], isIntersecting: true }]); await tick();
        ck(afterCb === 2 && L.calls.length === 2 && L.ios[0].disconnected && st.io === null && L.finals.length === 1 && L.resolves.length === 2, "L2 staleRound", "换代为 2 后旧回调 calls=2→" + L.calls.length + " disconnected=" + L.ios[0].disconnected + " state.io=" + st.io + " finalizes=" + L.finals.length);
    }
    // L3 单卡异常不拖垮整批：errors 留痕 + 其余卡仍收尾
    {
        const L = makeLazy({ rejectId: "a" });
        await L.proc(); await tick();
        L.resolves.find((r) => r.id === "b").res([{ videoId: "B" }]); await tick();
        ck(L.stats.errors === 1 && L.warns.some((w) => w.indexOf("115 查重失败跳过") >= 0) && L.finals.length === 1 && L.finals[0].done === 2, "L3 cardError", "a reject → errors=" + L.stats.errors + " finalizes=" + L.finals.length + " done=" + (L.finals[0] && L.finals[0].done) + " warn=" + L.warns.join(";"));
    }
    // L4 空列表仍收尾一次；L5 无 IO 回落全查
    {
        const L = makeLazy(); L.cards.length = 0;
        const listArg = []; // 复用空数组
        await L.sb.__proc.call(L.obj, listArg); await tick();
        ck(L.finals.length === 1 && L.finals[0].done === 0, "L4 empty", "空列表 finalizes=" + L.finals.length + " done=" + (L.finals[0] && L.finals[0].done));
        const N = makeLazy({ noIO: true });
        await N.proc(); await tick();
        ck(N.calls.join(",") === "a,b,c,d" && N.stats.vpFallbackAll === 4 && N.ios.length === 0, "L5 noIO", "无 IO → calls=" + N.calls.join(",") + " vpFallbackAll=" + N.stats.vpFallbackAll);
        N.resolves.forEach((r) => r.res([{ videoId: r.id }])); await tick();
        ck(N.finals.length === 1 && N.finals[0].done === 4, "L5b noIO-finalize", "全查返回 → finalizes=" + N.finals.length + " done=" + (N.finals[0] && N.finals[0].done));
    }
    console.log("=== SUMMARY pass=" + pass + " fail=" + fail + " | SHA256=" + sha + " ===");
    process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log("SANDBOX_ERROR " + (e && e.stack || e)); process.exitCode = 2; });
