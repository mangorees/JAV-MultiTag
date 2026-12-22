/* F-3 专用门（062 §5.4）：两条查重路径合并。
   静态：断言 in-flight 表存在、jvEmbyGetTerm 走 in-flight、jvRescan 只排一个调度点、
         jvEmbyVisibleRefresh 串行跑两条路径、重置授权会清 in-flight。
   行为：两次并发调用同一查询词只发 1 次请求；不同查询词各自发；
         一条路径先跑完后另一条直接吃缓存（0 次请求）。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) pass++;
  else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); }
}
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w);
}

/* ---------- 静态 ---------- */
ok("in-flight 表顶层 let jvU3_EmbyInflight（jvEmbyInflightStore 惰性 new Map）", /if \(!jvU3_EmbyInflight\) jvU3_EmbyInflight = new Map\(\)/.test(t));
ok("jvEmbyInflightStore 存在", /function jvEmbyInflightStore\(\)/.test(t));
ok("jvEmbyInflightClear 存在", /function jvEmbyInflightClear\(\)/.test(t));
ok("jvEmbyGetTerm 先查 in-flight", /if \(inflight && inflight\.has\(ikey\)\) return await inflight\.get\(ikey\);/.test(t));
ok("in-flight 完成后 delete（不泄漏）", /finally \{[\s\S]{0,120}?inflight\.delete\(ikey\)/.test(t));
ok("真正发请求的是 jvEmbyFetchTerm", /async function jvEmbyFetchTerm\(term, cfg, headers\) \{/.test(t));
ok("jvEmbyVisibleRefresh 存在", /async function jvEmbyVisibleRefresh\(\)/.test(t));
ok("刷新器先补绿菱形再补描边",
  t.indexOf("await jvEmbyMarkVisibleLinks();") < t.indexOf("await jvOutlineVisibleLinks();") && /try \{ await jvEmbyMarkVisibleLinks\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/.test(t) && /try \{ await jvOutlineVisibleLinks\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/.test(t));
ok("刷新器自己有 busy 锁", /if \(jvEmbyVisibleRefreshBusy\) return;/.test(t));

const rmRescan = t.match(/try \{ if \(jvRenderGateOpen\(\) && typeof jvEmbyVisibleRefresh === "function"\) setTimeout\(jvEmbyVisibleRefresh, 60\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/); const rescanI = rmRescan ? rmRescan.index : -1;
ok("jvRescan 排的是单一调度点", rescanI >= 0);
const schedBlock = t.slice(rescanI - 500, rescanI + 400);
ok("jvRescan 不再直接排 jvEmbyMarkVisibleLinks", schedBlock.indexOf("setTimeout(jvEmbyMarkVisibleLinks") < 0);
ok("jvRescan 不再直接排 jvOutlineVisibleLinks", schedBlock.indexOf("setTimeout(jvOutlineVisibleLinks") < 0);

const resetBlock = t.slice(t.indexOf("async function jvResetXhrAuth"), t.indexOf("async function jvResetXhrAuth") + 1200);
ok("重置授权清 in-flight", resetBlock.indexOf("jvEmbyInflightClear") >= 0);
ok("重置授权仍清响应缓存", resetBlock.indexOf("jvEmbyCacheClear") >= 0);
ok("版本号形状 x.y.z 或 x.y.z-test.N（只锁形状不锁值）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

/* ---------- 行为 ---------- */
const s = t.indexOf("// ===== V2-EMBY-DUP-START =====");
const e = t.indexOf("// ===== V2-EMBY-DUP-END =====");
const pfxStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const pfxEnd = t.indexOf("function jvNormEnabled()");
/* U-3 契约对齐：原 window.__jv* 状态迁入产物顶层 let。沙箱切片必须原样带上产物真实声明，
   否则 jvEmbyInflightStore() 里的 jvU3_EmbyInflight 未定义 → catch 返回 null，并发去重断言全部失真。
   这里只补变量名声明；Map 仍由真函数 jvEmbyInflightStore() 惰性 new Map()，不注入任何伪造值。 */
const u3Decls = (t.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join("\n");
if (!u3Decls) { console.error("BLOCK_NOT_FOUND"); process.exit(2); }
const code = u3Decls + "\n" + t.slice(pfxStart, pfxEnd) + "\n" + t.slice(s, e);

let fetchCalls = 0, fetchImpl = null, getCalls = 0, getImpl = null;
const mockWindow = {
  location: { origin: "https://sukebei.nyaa.si", protocol: "http:" },
  gmHttp: { get: () => { getCalls++; return getImpl ? getImpl() : Promise.resolve({ Items: [] }); } }
};
function mockFetch(url) { fetchCalls++; return fetchImpl(url); }
const kw = () => {};
const jvPorts = { gmHttp: () => mockWindow.gmHttp };
const api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams", "jvPorts",
  code + "\nreturn { jvEmbyGetTerm, jvEmbyInflightClear, jvEmbyInflightStore, jvEmbyCacheClear, jvEmbyCacheGet, jvEmbyCheckCache: null };"
)(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams, jvPorts);

const CFG = { root: "http://192.168.5.41:8096", seg: "/emby/Items", apiKey: "K" };
const HDR = { "X-Emby-Token": "K" };

(async () => {
  console.log("=== F-3 并发去重行为 ===");
  /* 并发两次同词 → 只发 1 次 */
  api.jvEmbyCacheClear(); api.jvEmbyInflightClear();
  let resolveIt;
  fetchCalls = 0;
  fetchImpl = () => new Promise((r) => { resolveIt = () => r({ ok: true, json: () => Promise.resolve({ Items: [{ Name: "X" }] }) }); });
  const p1 = api.jvEmbyGetTerm("CONC-1", CFG, HDR);
  const p2 = api.jvEmbyGetTerm("CONC-1", CFG, HDR);
  await new Promise((r) => setTimeout(r, 10));
  eq("并发两次只发 1 次请求", fetchCalls, 1);
  resolveIt();
  const [r1, r2] = await Promise.all([p1, p2]);
  eq("两个调用者都拿到同一结果", !!(r1 || {}).Items && !!(r2 || {}).Items, true);

  /* 完成后 in-flight 清空、缓存留住 */
eq("in-flight 已清理", (api.jvEmbyInflightStore() || new Map()).size, 0);
  fetchCalls = 0;
  await api.jvEmbyGetTerm("CONC-1", CFG, HDR);
  eq("完成后走缓存不再请求", fetchCalls, 0);

  /* 不同词各自发 */
  api.jvEmbyCacheClear(); api.jvEmbyInflightClear();
  fetchCalls = 0;
  fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [] }) });
  await Promise.all([api.jvEmbyGetTerm("A-1", CFG, HDR), api.jvEmbyGetTerm("A-2", CFG, HDR)]);
  eq("不同词各发 1 次", fetchCalls, 2);

  /* 第一个抛错的场景：不能把错误 Promise 永久留在表里 */
  api.jvEmbyCacheClear(); api.jvEmbyInflightClear();
  fetchCalls = 0;
  fetchImpl = () => Promise.reject(new Error("boom"));
  getImpl = () => Promise.reject(new Error("gm down"));
  let threw = false;
  try { await api.jvEmbyGetTerm("ERR-1", CFG, HDR); } catch (err) { threw = true; }
  eq("全失败抛错", threw, true);
eq("失败后 in-flight 不残留", (api.jvEmbyInflightStore() || new Map()).size, 0);
  fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: "ok" }] }) });
  fetchCalls = 0;
  const r3 = await api.jvEmbyGetTerm("ERR-1", CFG, HDR);
  eq("失败后重试可成功", !!(r3 || {}).Items, true);
  eq("重试确实发了请求", fetchCalls, 1);

  console.log("=== RESULT ===");
  console.log("pass=" + pass + " fail=" + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch((err) => { console.error("ASYNC_FAIL: " + (err && err.stack || err)); process.exit(2); });
