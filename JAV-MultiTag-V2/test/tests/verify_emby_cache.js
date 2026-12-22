/* F-2 专用门（062 §5.3）：进程内 EMBY 响应缓存。
   静态部分：断言缓存 API 存在、jvEmbyGetTerm 先读缓存后发请求、只缓存有效响应、
             TTL 存在、「重置跨源授权」会清空缓存、版本号形状。
   行为部分：用可控 fetch/GM 桩证明「同一查询词只发一次」「写回后能命中」「TTL 过后失效」
             「抛错不缓存」「不同 token / 不同端点不串味」。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); }
}
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w);
}

/* ---------- 静态断言 ---------- */
ok("缓存常量 JV_EMBY_CACHE_TTL 存在", /const JV_EMBY_CACHE_TTL = \d+ \* 60 \* 1000;/.test(t));
ok("缓存挂在顶层 let jvU3_EmbyCache（jvEmbyCacheStore 惰性 new Map）", /if \(!jvU3_EmbyCache\) jvU3_EmbyCache = new Map\(\)/.test(t));
ok("jvEmbyCacheStore 存在", /function jvEmbyCacheStore\(\)/.test(t));
ok("jvEmbyCacheGet 存在", /function jvEmbyCacheGet\(/.test(t));
ok("jvEmbyCacheSet 存在", /function jvEmbyCacheSet\(/.test(t));
ok("jvEmbyCacheClear 存在", /function jvEmbyCacheClear\(\)/.test(t));
ok("缓存 key 含端点与 token（不串味）",
  t.indexOf('return root + "|" + seg + "|" + key + "|" + String(term == null ? "" : term);') >= 0);
ok("只缓存对象响应（失败不钉死）", /if \(!resp \|\| typeof resp !== "object"\) return;/.test(t));
ok("TTL 过期会 delete", /Date\.now\(\) - hit\.at > JV_EMBY_CACHE_TTL/.test(t));
ok("jvEmbyGetTerm 先读缓存", /const cached = jvEmbyCacheGet\(term, cfg, headers\);/.test(t));
ok("jvEmbyGetTerm 命中直接 return", /if \(cached !== undefined\) return cached;/.test(t));
ok("fetch 成功后写缓存", /const j = await resp\.json\(\);[\s\S]{0,120}?jvEmbyCacheSet\(term, cfg, headers, j\);/.test(t));
ok("GM 回落后写缓存", /const resp2 = await (?:window\.gmHttp|jvPorts\.gmHttp\(\))\.get[\s\S]{0,160}?jvEmbyCacheSet\(term, cfg, headers, resp2\);/.test(t));
ok("重置跨源授权清缓存", /jvEmbyCacheClear/.test(t.slice(t.indexOf("async function jvResetXhrAuth"), t.indexOf("async function jvResetXhrAuth") + 900)));
ok("版本号形状 x.y.z 或 x.y.z-test.N（只锁形状不锁值）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

/* ---------- 行为断言：抽真实源码跑 ---------- */
const s = t.indexOf("// ===== V2-EMBY-DUP-START =====");
const e = t.indexOf("// ===== V2-EMBY-DUP-END =====");
if (s < 0 || e < 0) { console.error("BLOCK_NOT_FOUND"); process.exit(2); }
const pfxStart = t.indexOf("const JV_CODE_PREFIX_ROWS");
const pfxEnd = t.indexOf("function jvNormEnabled()");
/* U-3 契约对齐：原 window.__jv* 状态迁入产物顶层 let。沙箱切片必须原样带上产物真实声明，
   否则 jvEmbyCacheStore() 里的 jvU3_EmbyCache 未定义 → catch 返回 null，下方缓存行为断言全部失真。
   这里只补变量名声明；Map 仍由真函数 jvEmbyCacheStore() 惰性 new Map()，不注入任何伪造值。 */
const u3Decls = (t.match(/^let jvU3_[A-Za-z0-9_]+;$/gm) || []).join("\n");
if (!u3Decls) { console.error("BLOCK_NOT_FOUND"); process.exit(2); }
const code = u3Decls + "\n" + t.slice(pfxStart, pfxEnd) + "\n" + t.slice(s, e);

let getCalls = 0, getImpl = null, fetchCalls = 0, fetchImpl = null;
const mockWindow = {
  location: { origin: "https://sukebei.nyaa.si", protocol: "http:" },
  gmHttp: { get: (u, prm, h) => { getCalls++; return getImpl(u, prm, h); } }
};
function mockFetch(url, opts) { fetchCalls++; return fetchImpl(url, opts); }
const kw = () => {};

let api;
try {
  const jvPorts = { gmHttp: () => mockWindow.gmHttp };
  api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams", "jvPorts",
    code + "\nreturn { jvEmbyCacheGet, jvEmbyCacheSet, jvEmbyCacheClear, jvEmbyCacheStore, jvEmbyGetTerm, jvEmbyGet, jvCheckEmby, jvEmbyCfg };"
  )(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams, jvPorts);
} catch (err) { console.error("EVAL_FAIL: " + err.message); process.exit(2); }

const CFG = { root: "http://192.168.5.41:8096", seg: "/emby/Items", apiKey: "K" };
const HDR = { "X-Emby-Token": "K" };

(async () => {
  console.log("=== F-2 缓存行为 ===");
  /* 同一查询词第二次必须走缓存，不再发请求 */
  fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: "MIUM-689" }] }) });
  fetchCalls = 0; getCalls = 0;
  await api.jvEmbyGetTerm("MIUM-689", CFG, HDR);
  eq("首查发 1 次 fetch", fetchCalls, 1);
  await api.jvEmbyGetTerm("MIUM-689", CFG, HDR);
  eq("二查命中缓存不再 fetch", fetchCalls, 1);

  /* cacheGet 直接能读到 */
  eq("缓存可读", !!(api.jvEmbyCacheGet("MIUM-689", CFG, HDR) || {}).Items, true);

  /* 不同 token 不串味 */
  fetchCalls = 0;
  await api.jvEmbyGetTerm("MIUM-689", CFG, { "X-Emby-Token": "OTHER" });
  eq("不同 token 需重新查", fetchCalls, 1);

  /* 不同端点不串味 */
  fetchCalls = 0;
  await api.jvEmbyGetTerm("MIUM-689", { root: "http://10.0.0.2:8096", seg: "/emby/Items", apiKey: "K" }, HDR);
  eq("不同端点需重新查", fetchCalls, 1);

  /* 清空后要重新查 */
  api.jvEmbyCacheClear();
  fetchCalls = 0;
  await api.jvEmbyGetTerm("MIUM-689", CFG, HDR);
  eq("清空后重新查", fetchCalls, 1);

  /* 抛错不缓存：第一次 fetch 抛错 + GM 抛错 → 第二次仍会再尝试 */
  fetchImpl = () => { throw new Error("boom"); };
  getImpl = () => Promise.reject(new Error("gm down"));
  fetchCalls = 0; getCalls = 0;
  let threw = false;
  try { await api.jvEmbyGetTerm("X-1", CFG, HDR); } catch (err) { threw = true; }
  eq("全失败抛错", threw, true);
  eq("失败没写缓存", api.jvEmbyCacheGet("X-1", CFG, HDR), undefined);
  fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [{ Name: "ok" }] }) });
  fetchCalls = 0;
  const r2 = await api.jvEmbyGetTerm("X-1", CFG, HDR);
  eq("失败后重试能成功", !!(r2 || {}).Items, true);
  eq("失败后重试确实发了请求", fetchCalls, 1);

  /* GM 回落也要写缓存 */
  mockWindow.location.protocol = "https:";   // 目标 http 公网 → 不走 fetch
  api.jvEmbyCacheClear();
  getImpl = () => Promise.resolve({ Items: [{ Name: "gm" }] });
  fetchImpl = () => { throw new Error("fetch 不该被调用"); };
  getCalls = 0;
  const cfgPub = { root: "http://example.com", seg: "/emby/Items", apiKey: "K" };
  await api.jvEmbyGetTerm("GM-1", cfgPub, HDR);
  eq("GM 回落调了 1 次", getCalls, 1);
  getCalls = 0;
  await api.jvEmbyGetTerm("GM-1", cfgPub, HDR);
  eq("GM 结果下次走缓存", getCalls, 0);
  mockWindow.location.protocol = "http:";

  /* 端到端：jvCheckEmby 同一番号两次只发一批请求 */
  api.jvEmbyCacheClear();
  fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ Items: [] }) });
  fetchCalls = 0;
  eq("第一次未命中", await api.jvCheckEmby("MIUM-689", { serverUrl: CFG.root, apiKey: "K" }), false);
  const after1 = fetchCalls;
  eq("多路回退发了 2 条", after1, 2);
  eq("第二次未命中", await api.jvCheckEmby("MIUM-689", { serverUrl: CFG.root, apiKey: "K" }), false);
  eq("第二次全部命中缓存", fetchCalls, after1);

  /* TTL：手工塞一条过期记录，应被视为未命中 */
  api.jvEmbyCacheClear();
  const m = api.jvEmbyCacheStore();
  m.set("http://192.168.5.41:8096|/emby/Items|K|TTL-1", { at: Date.now() - 11 * 60 * 1000, resp: { Items: [{ Name: "stale" }] } });
  eq("过期条目视为未命中", api.jvEmbyCacheGet("TTL-1", CFG, HDR), undefined);
  eq("过期条目被删除", m.has("http://192.168.5.41:8096|/emby/Items|K|TTL-1"), false);

  console.log("=== RESULT ===");
  console.log("pass=" + pass + " fail=" + fail);
  process.exit(fail === 0 ? 0 : 1);
})().catch(err => { console.error("ASYNC_FAIL: " + (err && err.stack || err)); process.exit(2); });
