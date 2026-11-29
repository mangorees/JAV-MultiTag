#!/usr/bin/env node
/* tests/_bench_batch0.js —— 批次0 基线采集驱动器（CDP 侧）
   ---------------------------------------------------------------------------
   铁律：
   1) 不改 src 一个字节。全部数据来自运行时包装（tests/_bench_page.html）+ CDP Network 事件。
   2) 不伪造：任一包装面失败、任一采样缺失，都写进 meta.gaps / meta.wrapFailures，
      宁可少一段也不填假数。
   3) 凭据不入盘：EMBY apiKey 只从环境变量 EMBY_API_KEY 读，写进 JSON 的只有 embyKeyPresent 布尔。
   4) 同一把尺子：改前改后都用本文件跑同一条命令，输出 schema 相同，可直接 diff。
   ---------------------------------------------------------------------------
   用法：
     node tests/_bench_batch0.js                     # 默认 port 9334 / reps 3 / 50 卡
     node tests/_bench_batch0.js --reps 3 --n 50 --codes SSIS-121,SSIS-042
     node tests/_bench_batch0.js --out tests/_baseline_before.json
   ---------------------------------------------------------------------------
   输出：{meta:{version,sha256,ts,reps,...}, stages:{key:{median,min,max,samples[]}}, rounds:[...], derived:{...}}
   */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cdp = require("./_bench_cdp.js");

const ROOT = path.resolve(__dirname, "..");

function arg(name, dflt) {
  const i = process.argv.indexOf("--" + name);
  if (i === -1) return dflt;
  const v = process.argv[i + 1];
  return (v === undefined || v.startsWith("--")) ? true : v;
}
/* --src <path>（默认仓内 src/JAV-MultiTag-V2.user.js）：被测脚本文件。
   改前基线一律传 tests\_src_v254_frozen.js（git HEAD 冻结副本，逐字节等同 V2.5.4）。
   为什么要有它：implementer 一旦动 src，「改前」就再也采不到；有了 --src 改前数据任何时候可复采。
   注意：文件必须落在仓库根之下（要经 8791 静态服务被浏览器 fetch），否则直接报错退出。 */
const SRC_ARG = String(arg("src", "" ) === true ? "" : arg("src", ""));
const SRC = SRC_ARG
  ? (path.isAbsolute(SRC_ARG) ? SRC_ARG : path.join(ROOT, SRC_ARG))
  : path.join(ROOT, "src", "JAV-MultiTag-V2.user.js");
const SRC_REL = path.relative(ROOT, SRC).split(path.sep).join("/");
if (SRC_REL.startsWith("..")) { console.error("BENCH FAIL: --src must live under repo root: " + SRC); process.exit(1); }
const SRC_URL = "/" + SRC_REL;
const PORT = parseInt(arg("port", "9334"), 10);
const REPS = parseInt(arg("reps", "3"), 10);
const N = parseInt(arg("n", "50"), 10);
const SITE = arg("site", "javbus");
const QUIET = parseInt(arg("quiet", "1200"), 10);
/* --fresh 1（默认）：每 rep 前清掉本页 origin 的 IndexedDB/localStorage。
   原因【实测】：不清的话上一轮把 50 个番号标成 hasDown 写进库，下一轮 doFilter 直接跳过 EMBY，
   ⑥ 从 50 掉到 0、⑤ 从 135ms 掉到 15ms —— 那不是「优化」，是测量污染。基线必须每轮同一初始态。 */
const FRESH = String(arg("fresh", "1")) !== "0";
/* --mtabs N（默认 6）：跨标签级联段。单标签只能看到「1 次触发→2 次广播」，看不到 N 标签放大；
   真机痛点是 6 标签时一次标注引发 6 份 doFilter + 6 份整库写盘。 */
const MTABS = parseInt(arg("mtabs", "6"), 10);
/* 冷/温两态必须分开跑、分开记（组长 m01436 §1）：
   冷态 = 每 rep 前复位回「新开页」⇒ 测 ⑥ EMBY 请求量上限（N 标签 × 每标签 50）；
   温态 = 不复位、缓存已满 ⇒ 测 ⑦ 写盘放大器（请求≈0 但每轮仍整库写回）。
   只报冷态=夸大，只报温态=看不到请求放大。 */
const MTAB_COLD_REPS = parseInt(arg("mtcold", String(arg("mtreps", "3"))), 10);
const MTAB_WARM_REPS = parseInt(arg("mtwarm", String(arg("mtreps", "3"))), 10);
const MTAB_REPS = Math.max(MTAB_COLD_REPS, MTAB_WARM_REPS);
const OUT = arg("out", "tests/_baseline_before.json");
const CODES = String(arg("codes", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const APIKEY = process.env.EMBY_API_KEY || "";
const BASE = arg("base", "http://127.0.0.1:8791");
/* --gmLatency ms（默认 0）：S2 场景 —— 给 EMBY 那一路注入固定延迟，模拟真实 GM 通道 ~1000ms 成本
   （src:4038 注释「每请求固定 ~1000ms、与响应体大小无关」）。
   S1(gmLatency=0)=本机真实通道，测正确性与请求数；S2(gmLatency=1000)=用户感知首轮卡顿。
   两组数据分开出文件、分开列，绝不混算中位数。改前改后必须同值。 */
const GMLAT = Math.max(0, parseInt(arg("gmLatency", "0"), 10) || 0);
const PAGE_URL = BASE + "/tests/_bench_page.html?site=" + encodeURIComponent(SITE) + "&n=" + N +
  (CODES.length ? "&codes=" + encodeURIComponent(CODES.join(",")) : "") +
  (GMLAT ? "&gmLatency=" + GMLAT : "") +
  "&src=" + encodeURIComponent(SRC_URL);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 硬超时自杀（AGENTS.md §8.5）：默认 900s；跑完 clearTimeout。
   目的不是"跑完"，而是保证任何卡死路径都退出进程，让外层 try/finally 的 chrome 清理一定被执行。
   超时打印 BENCH_FAIL=watchdog 并 exit 1（外层据此判该段数据无效）。 */
const WATCHDOG_MS = Math.max(60, parseInt(arg("watchdog", "900"), 10) || 900) * 1000;
const watchdog = setTimeout(() => {
  console.error("BENCH_FAIL=watchdog timeout " + (WATCHDOG_MS / 1000) + "s — 数据作废，请检查是否有页面挂死");
  process.exit(1);
}, WATCHDOG_MS);
watchdog.unref && watchdog.unref();

function sha256File(p) {
  return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex").toUpperCase();
}
function median(a) {
  const s = a.slice().sort((x, y) => x - y);
  if (!s.length) return null;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : +(((s[m - 1] + s[m]) / 2).toFixed(3));
}
function num(v) { return typeof v === "number" && isFinite(v) ? +v.toFixed(3) : null; }

/* ---------------- CDP 网络事件 → 每轮请求统计 ---------------- */
function netSlice(events, from) {
  const reqs = new Map();          // requestId -> {method,url,type}
  const out = { total: 0, emby_get: 0, emby_options: 0, emby_other: 0, other: 0, statuses: {}, byType: {}, urls: [] };
  for (let i = from; i < events.length; i++) {
    const e = events[i];
    if (!e || !e.method) continue;
    const p = e.params || {};
    if (e.method === "Network.requestWillBeSent") {
      reqs.set(p.requestId, { method: p.request.method, url: p.request.url, type: p.type });
      out.total++;
      const u = String(p.request.url);
      const isEmby = u.indexOf("/emby/Items") !== -1 || u.indexOf("/Items?") !== -1;
      if (isEmby) {
        if (p.request.method === "OPTIONS") out.emby_options++;
        else if (p.request.method === "GET") { out.emby_get++; if (out.urls.length < 6) out.urls.push(u.slice(0, 160)); }
        else out.emby_other++;
      } else out.other++;
      const t = p.type || "Other";
      out.byType[t] = (out.byType[t] || 0) + 1;
    } else if (e.method === "Network.responseReceived") {
      const r = reqs.get(p.requestId);
      if (r) {
        const u = String(r.url);
        const isEmby = u.indexOf("/emby/Items") !== -1 || u.indexOf("/Items?") !== -1;
        if (isEmby) { const s = String(p.response.status); out.statuses[s] = (out.statuses[s] || 0) + 1; }
      }
    }
  }
  return out;
}

/* ---------------- 页面就绪与单轮 ---------------- */
async function waitReady(sess, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const r = await sess.eval("(function(){var b=window.__bench;if(!b)return {ready:false,no:1};return {ready:!!b.ready,scriptLoaded:!!b.scriptLoaded,errors:(b.errors||[]).slice(0,4)};})()");
    if (r && r.ready) return r;
    await sleep(150);
  }
  throw new Error("harness not ready in " + timeoutMs + "ms");
}

async function runRound(sess, kind, quiet, extra) {
  const netFrom = sess.events.length;
  const opts = Object.assign({ kind: kind, quietMs: quiet }, extra || {});
  const r = await sess.eval("window.__bench.runRound(" + JSON.stringify(opts) + ")", 60000);
  const net = netSlice(sess.events, netFrom);
  return { round: r, net: net };
}

/* ---------------- 采集协议（真机等价；见 notes/V0.01/082 §3） ----------------
   每 rep：清库 → 载入(boot: autoRenderLinks=yes / EMBY=no) → 断言 boot(cache=0, links=N)
          → 内存开 EMBY（不重载） → 轮A 首轮 dobatch（⑥ 爆发在轮内）
          → 轮B 二次进入 dobatch（判据 GET=0） → 轮C refresh 广播轮（③④⑧） → 轮D hotkey（①连击）
   为什么这样：若把 autoRenderLinks 与 EMBY 一起落库再重载，渲染门在启动期 jvRescan 就开着，
   EMBY 50 条请求全发生在被测轮之前 → ⑥ 恒 0【实测，见 082 §3.2】。 */
async function bootAndArm(sess, rep) {
  if (FRESH) await sess.send("Storage.clearDataForOrigin", { origin: BASE, storageTypes: "indexeddb,localstorage" }).catch(() => {});
  await sess.send("Page.navigate", { url: PAGE_URL }).catch(async () => { await sess.eval("location.href=" + JSON.stringify(PAGE_URL)); });
  await sleep(300);
  await waitReady(sess, 30000);
  await sess.eval("window.__bench.setSetting(" + JSON.stringify({ embyEnable: "no", enableEmbyHighlight: "no", autoRenderLinks: "yes" }) + ")", 30000);
  await sess.send("Page.navigate", { url: PAGE_URL }).catch(() => {});
  await sleep(300);
  await waitReady(sess, 30000);
  /* 先验后测：boot 断言 + 源码指纹 */
  const st = await sess.eval("(function(){var c=window.__jvEmbyCache,b=window.__bench;" +
    "return {cache:(c&&c.size)||0,links:document.querySelectorAll('[data-jv-code]').length," +
    "hash:(b&&b.userJsHash)||null,bytes:(b&&b.userJsBytes)||null,stat:(b&&b.stat)||null};})()");
  /* 观察器自检：先证明尺子活着，再谈「没有长任务」 */
  st.selfTest = await sess.eval("window.__bench.selfTest(300)", 30000).catch(() => null);
  const setup = { embyEnable: "yes", enableEmbyHighlight: "yes" };
  if (APIKEY) setup.apiKey = APIKEY;
  await sess.eval("window.__bench.setSetting(" + JSON.stringify(setup) + ")", 30000);
  return st;
}

/* ---------------- 跨标签级联（⑧ 的真机口径） ----------------
   做法：同源开 N 个靶页标签，全部就绪后复位计数器 → 只在「当前可见标签」里 refresh 一次
        → 等静置 → 逐标签收 counts。不需要任何额外打点：包装是页面级的，每个标签自带。 */
/* ---------------- 跨标签级联（⑧ 的真机口径，冷/温两态） ----------------
   做法：同源开 N 个靶页标签，全部就绪 → 冷态 rep（每 rep 每个标签 resetState 回「新开页」）→
        温态 rep（不复位，缓存/hasDown 已满，看「请求已 0 但写盘没停」的放大器）。
   冷态回答「⑥ 请求量上限 = N 标签 × 每标签 50」；温态回答「⑦ 写盘放大器」。两组分开记，绝不混算。 */
async function multiTabCascade(nTabs, coldReps, warmReps) {
  /* 本段独立开一批标签、每个标签各自一个 CDP 会话（各标签的 requestId 是独立编号空间，
     绝不能从一个会话数全局 EMBY 请求）。段前先关掉旧的靶页，避免旧标签留在同一 origin 里干扰级联。 */
  await closeAllBenchTabs();
  const tabs = [];
  const out = [];
  const stage = { boots: [], notes: [] };
  for (let i = 0; i < nTabs; i++) {
    const t = await cdp.newTab(PORT, PAGE_URL);
    const s = await cdp.Session.open(t.webSocketDebuggerUrl);
    await s.send("Network.enable").catch(() => {});
    await s.send("Page.enable").catch(() => {});
    s.target = t;
    tabs.push(s);
    await waitReady(s, 30000).catch(() => {});
    await sleep(400);
  }
  /* ---- 进段前把 EMBY 重新打开（组长 m01246 结论三） ----
     上一段 F_control 把 embyEnable:'no' 写进了 localStorage；若直接开测，6 个标签全在 EMBY 关闭下被触发，
     「每个隐藏标签各自 50 次 EMBY + 各自整库写盘」这个最贵的放大器就完全测不到（⑥⑧ 全 0）。
     两步装填（与单标签 bootAndArm 同协议）：
       ① 清库 → 载入 → setSetting{autoRenderLinks:yes, embyEnable:no} → 重载
          （渲染门在启动期就开着，但 EMBY 关着 ⇒ 启动期不发请求）
       ② 重载后只在内存里 setSetting{embyEnable:yes, enableEmbyHighlight:yes, apiKey}
          ⇒ 被测轮内才会首次发 EMBY（⑥ 有数）。
     不能把 embyEnable:yes 一起写进库再重载：那样启动期 jvRescan 就把 50 条请求跑完了，⑥ 恒 0。 */
  if (FRESH) {
    for (const s of tabs) await s.send("Storage.clearDataForOrigin", { origin: BASE, storageTypes: "indexeddb,localstorage" }).catch(() => {});
  }
  for (const s of tabs) {
    await s.send("Page.navigate", { url: PAGE_URL }).catch(() => {});
    await sleep(250);
    await waitReady(s, 30000).catch(() => {});
    await s.eval("window.__bench.setSetting(" + JSON.stringify({ autoRenderLinks: "yes", embyEnable: "no", enableEmbyHighlight: "no" }) + ")", 30000).catch(() => {});
    await s.send("Page.navigate", { url: PAGE_URL }).catch(() => {});
    await sleep(250);
    await waitReady(s, 30000).catch(() => {});
    const setup = { embyEnable: "yes", enableEmbyHighlight: "yes" };
    if (APIKEY) setup.apiKey = APIKEY;
    await s.eval("window.__bench.setSetting(" + JSON.stringify(setup) + ")", 30000).catch(() => {});
    await s.eval("window.__bench.reset()", 10000).catch(() => {});
  }
  /* 设备自检：EMBY 必须真的在跑（渲染门开 + 设置里 embyEnable=yes），否则本段数字没有意义，直接报出来 */
  for (let i = 0; i < tabs.length; i++) {
    const st = await tabs[i].eval("(function(){var b=window.__bench;return {hidden:document.hidden," +
      "isListPage:!!(b.stat&&b.stat.isListPage),links:document.querySelectorAll('[data-jv-code]').length," +
      "cacheSize:(window.__jvEmbyCache&&window.__jvEmbyCache.size)||0};})()", 15000).catch(() => null);
    stage.boots.push(Object.assign({ idx: i }, st || {}));
  }

  /* 每 rep 的统一网络窗口基线：所有标签取同一时刻的事件游标（紧接触发之前调用） */
  function coldTrigFroms() { return tabs.map((s) => (s.events ? s.events.length : 0)); }
  async function visIndex() {
    for (let i = 0; i < tabs.length; i++) {
      const h = await tabs[i].eval("document.hidden", 8000).catch(() => true);
      if (h === false) return i;
    }
    return -1;
  }
  async function snapTabs(visIdx, trigFroms) {
    const per = [];
    for (let i = 0; i < tabs.length; i++) {
      const s = tabs[i];
      const snap = await s.eval("(function(){var b=window.__bench;var sm=b.samples||{};" +
        "return {hidden:document.hidden,visibility:document.visibilityState,counts:b.counts," +
        "df:(sm.doFilter_ms||[]).map(function(x){return +x.toFixed(1)})," +
        "idb:(sm.idb_set_ms||[]).map(function(x){return +x.toFixed(1)})," +
        "wake:(sm.bc_wake_ms||[]).map(function(x){return +x.toFixed(1)})," +
        "save:(sm.save_ms||[]).map(function(x){return +x.toFixed(1)})," +
        "cacheSize:(window.__jvEmbyCache&&window.__jvEmbyCache.size)||0};})()", 20000).catch(() => null);
      const r = snap || { hidden: null, counts: {} };
      r.idx = i;
      r.isTrigger = i === visIdx;
      /* 逐标签网络：一律从「本 rep 触发点」起算。早期实现只对触发标签切窗、隐藏标签从 0 起算，
         导致 boot 期 + 已作废 rep 的历史请求全被累加（实测 6 标签出现 750/1050 而非 300，见 083 §噪声与口径）。 */
      r.net = netSlice(s.events, (trigFroms && trigFroms[i]) || 0);
      per.push(r);
    }
    return per;
  }
  /* 冷态：每 rep 在测量窗口之外把每个标签复位回「新开页」，并自证 + 3 秒静默自检。
     复位四条硬约束（组长 m01436）：①冷/温分列 ②三断言进 rows ③复位代码固定（本函数调 B.resetState）
     ④复位后 3s 内 emby_get=0 且 doFilter=0，否则该 rep 作废。 */
  async function coldRep(rep) {
    const resets = [];
    for (const s of tabs) {
      const rr = await s.eval("window.__bench.resetState()", 30000).catch((e) => ({ ok: false, err: String(e && e.message || e) }));
      resets.push(rr || { ok: false, err: "no result" });
      /* 复位本身必须在不触发 doFilter/EMBY 的窗口里完成：清完计数器再观察 3 秒 */
      await s.eval("window.__bench.reset()", 10000).catch(() => {});
    }
    const quietFrom = tabs.map((s) => (s.events ? s.events.length : 0));
    await sleep(3000);
    const quiet = tabs.map((s, i) => {
      const n = netSlice(s.events, quietFrom[i]);
      return { idx: i, emby_get: n.emby_get, emby_options: n.emby_options };
    });
    const qDf = [];
    for (const s of tabs) {
      const c = await s.eval("(function(){var b=window.__bench;return (b.counts&&b.counts.doFilter_enter)||0;})()", 8000).catch(() => null);
      qDf.push(typeof c === "number" ? c : null);
    }
    const resetOk = resets.every((x) => x && x.ok === true);
    const quietOk = quiet.every((q) => q.emby_get === 0 && q.emby_options === 0) && qDf.every((n) => n === 0);
    const visIdx0 = await visIndex();
    if (!resetOk || !quietOk) {
      stage.notes.push("cold rep" + rep + " 作废: resetOk=" + resetOk + " quietOk=" + quietOk);
      return { rep: rep, phase: "cold", valid: false, resets: resets, quiet: quiet, quietDofilter: qDf, visIdx: visIdx0, tabs: [] };
    }
    const visIdx = visIdx0 < 0 ? 0 : visIdx0;
    /* 所有标签同时切窗（同一毫秒级基线）：一次触发的级联会被每个标签各自的窗口完整捕获 */
    const trigFroms = coldTrigFroms();
    const trigRound = await tabs[visIdx].eval("window.__bench.runRound({kind:'refresh',quietMs:2500})", 90000).catch((e) => ({ err: String(e && e.message || e) }));
    await sleep(3500);
    const per = await snapTabs(visIdx, trigFroms);
    for (const t of per) t.triggerRound = t.isTrigger ? { actionMs: (trigRound && trigRound.actionMs) || null, err: (trigRound && trigRound.err) || null } : null;
    return { rep: rep, phase: "cold", valid: true, resets: resets, quiet: quiet, quietDofilter: qDf,
      visIdx: visIdx, triggerActionMs: (trigRound && trigRound.actionMs) || null, tabs: per, boots: stage.boots, notes: stage.notes };
  }
  /* 温态：不复位。缓存与 hasDown 已经是满的（冷态留下的），此时 EMBY 请求应≈0，
     但每轮 doFilter 仍会整库写回 —— 这正是「请求停了、写盘没停」的放大器本体，批 4 C3 打的就是它。 */
  async function warmRep(rep) {
    for (const s of tabs) { await s.eval("window.__bench.reset()", 10000).catch(() => {}); }
    await sleep(300);
    const visIdx0 = await visIndex();
    const visIdx = visIdx0 < 0 ? 0 : visIdx0;
    if (visIdx0 < 0) stage.notes.push("warm rep" + rep + ": 无可见标签，用 0 号代替");
    const trigFroms = coldTrigFroms();
    const trigRound = await tabs[visIdx].eval("window.__bench.runRound({kind:'refresh',quietMs:2500})", 90000).catch((e) => ({ err: String(e && e.message || e) }));
    await sleep(3500);
    const per = await snapTabs(visIdx, trigFroms);
    for (const t of per) t.triggerRound = t.isTrigger ? { actionMs: (trigRound && trigRound.actionMs) || null, err: (trigRound && trigRound.err) || null } : null;
    return { rep: rep, phase: "warm", valid: true, resets: [], quiet: [], quietDofilter: [],
      visIdx: visIdx, triggerActionMs: (trigRound && trigRound.actionMs) || null, tabs: per, boots: stage.boots, notes: stage.notes };
  }
  for (let rep = 1; rep <= coldReps; rep++) out.push(await coldRep(rep));
  for (let rep = 1; rep <= warmReps; rep++) out.push(await warmRep(rep));
  for (const s of tabs) { try { s.close(); } catch (e) {} }
  await closeAllBenchTabs();
  return out;
}
async function closeAllBenchTabs() {
  try {
    const pages = await cdp.listPages(PORT);
    for (const p of pages) {
      if (String(p.url || "").indexOf("_bench_page.html") !== -1) { try { await cdp.closeTab(PORT, p.id); } catch (e) {} }
    }
  } catch (e) {}
}

/* ---------------- 主流程 ---------------- */
(async function main() {
  const pages = await cdp.listPages(PORT);
  let pg = pages.find(function (p) { return String(p.url).indexOf("_bench_page.html") !== -1; });
  if (!pg) await cdp.newTab(PORT, PAGE_URL);
  const sess = await cdp.openPage(PORT, "_bench_page.html", 20000);
  await sess.send("Network.enable").catch(() => {});
  await sess.send("Page.enable").catch(() => {});

  const fileHash = sha256File(SRC);
  const boots = [];
  const rounds = [];
  const repsNote = [];

  const controls = [];
  for (let rep = 1; rep <= REPS; rep++) {
    const b = await bootAndArm(sess, rep);
    const bootOk = b.cache === 0 && b.links > 0;
    const hashOk = !b.hash || String(b.hash).toUpperCase() === fileHash;
    controls.push({ rep: rep });
    boots.push({ rep: rep, cache: b.cache, links: b.links, hash: b.hash, bytes: b.bytes, bootOk: bootOk, hashOk: hashOk,
      stat: b.stat, selfTest: b.selfTest || null });
    repsNote.push("rep" + rep + " boot=" + JSON.stringify({ cache: b.cache, links: b.links, bootOk: bootOk, hashOk: hashOk }));

    const plan = [["A_first", "dobatch", 2500], ["B_second", "dobatch", 1200], ["C_refresh", "refresh", 1800], ["D_hotkey", "hotkey", 600], ["E_idle", "idle", 800], ["F_control", "dobatch", 1200]];
    for (const [phase, kind, quiet] of plan) {
      /* F_control：把 EMBY 关掉再跑一次同样的 dobatch，用「开-关」分离 EMBY 等待与本地计算。
         必须放在本轮最后：若放在最前面，它会吃掉「首轮整库写盘」这个一次性事件，
         ② ⑦ 两段就全空了（实测：提前跑 → idb_set_ms/save_ms 缺失、gaps 报 2 项）。 */
      if (phase === "F_control") {
        await sess.eval("window.__bench.setSetting(" + JSON.stringify({ embyEnable: "no", enableEmbyHighlight: "no" }) + ")", 30000).catch(() => {});
        await sleep(250);
      }
      const R = await runRound(sess, kind, quiet);
      R.round.rep = rep; R.round.phase = phase; R.round.valid = bootOk && hashOk;
      rounds.push(R);
      if (!bootOk || !hashOk) break;   // 该 rep 作废：不做后续轮
    }
  }

  /* 单标签段的最终报告必须在 mtabs 之前取：多标签段结束时会关掉所有靶页标签 */
  const meta0 = await sess.eval("window.__bench.report()");

  /* ---- 跨标签级联（⑧ 真机口径：N 标签时的放大倍数） ---- */
  let mtabRuns = [];
  if (MTABS > 1) {
    try { mtabRuns = await multiTabCascade(MTABS, MTAB_COLD_REPS, MTAB_WARM_REPS); }
    catch (e) { repsNote.push("mtabsFatal=" + (e && e.message ? e.message : e)); }
  }
  sess.close();

  /* ---------------- 收敛成 stages ---------------- */
  const S = {};
  const add = (k, v) => { if (typeof v === "number" && isFinite(v)) (S[k] = S[k] || []).push(+v.toFixed(3)); };
  const addArr = (k, arr) => { (arr || []).forEach((v) => add(k, v)); };

  for (const R of rounds) {
    const r = R.round || {};
    if (r.valid === false) continue;
    const ph = r.phase, sm = r.samples || {}, c = r.counts || {};
    addArr("idb_set_ms", sm.idb_set_ms);
    addArr("bc_post_ms", sm.bc_post_ms);
    addArr("bc_wake_ms", sm.bc_wake_ms);
    addArr("emby_ms", sm.emby_ms);
    addArr("save_ms", sm.save_ms);
    addArr("dofilter_ms", sm.doFilter_ms);
    addArr("filterMovieList_ms", sm.filterMovieList_ms);
    if (ph === "A_first") {
      addArr("dofilter_first_ms", sm.doFilter_ms);
      addArr("save_first_ms", sm.save_ms);
      addArr("idb_first_ms", sm.idb_set_ms);
      add("emby_get_count", R.net.emby_get);
      add("emby_options_count", R.net.emby_options);
      add("emby_http_total", R.net.emby_get + R.net.emby_options);
      add("trigger_action_ms", r.actionMs);
    } else if (ph === "B_second") {
      addArr("dofilter_second_ms", sm.doFilter_ms);
      add("emby_get_count_second_entry", R.net.emby_get);
      add("emby_options_count_second_entry", R.net.emby_options);
    } else if (ph === "C_refresh") {
      addArr("refresh_sync_ms", sm.refresh_sync_ms);
      addArr("dofilter_refresh_ms", sm.doFilter_ms);
      add("cascade_dofilter_per_trigger", c.doFilter_enter || 0);
      add("cascade_bc_post_per_trigger", c.bc_post || 0);
      add("cascade_bc_recv_per_trigger", c.bc_recv || 0);
      add("cascade_idb_set_per_trigger", c.idb_set_calls || 0);
      add("cascade_save_per_trigger", c.save_saveCarList || 0);
      add("cascade_idb_items_per_trigger", c.idb_set_items || 0);
    } else if (ph === "E_idle") {
      add("idle_mutations_3s", r.mutations || 0);
      add("idle_dofilter_per_3s", c.doFilter_enter || 0);
      add("idle_bc_post_per_3s", c.bc_post || 0);
    } else if (ph === "F_control") {
      addArr("dofilter_off_control_ms", sm.doFilter_ms);
      add("control_action_ms", r.actionMs);
      add("control_emby_get_count", R.net.emby_get);
    } else if (ph === "D_hotkey") {
      add("hotkey_action_ms", r.actionMs);
      add("cascade_bc_post_hotkey", c.bc_post || 0);
      add("cascade_dofilter_hotkey", c.doFilter_enter || 0);
      /* 热键轮三件观测量（组长 m01436）：按键前/后 .jv-link 数 + dispatch→DOM 首变墙钟。
         df=[] 的事实仍保留（cascade_dofilter_hotkey 记 0）：它说明「热键不走 doFilter」。 */
      const hk = r.hotkey || {};
      add("hotkey_links_before", hk.linksBefore);
      add("hotkey_links_after", hk.linksAfter);
      add("hotkey_links_delta", hk.linksDelta);
      add("hotkey_first_mutation_ms", hk.firstMutationMs);
      add("hotkey_dispatch_ms", hk.dispatchMs);
      add("hotkey_dom_churn", hk.churn);
    }
    add("longtask_count", (r.longtasks || []).length);
    const lt = (r.longtasks || []).map((x) => x.d);
    add("longtask_max_ms", lt.length ? Math.max.apply(null, lt) : 0);
    /* 按相位拆：不同轮的负载不同，混在一起的中位数没有意义（082 §4.3） */
    add("lt_" + ph + "_count", lt.length);
    add("lt_" + ph + "_max_ms", lt.length ? Math.max.apply(null, lt) : 0);
    /* 主线程阻塞的第二口径（setInterval 迟到量 - 20ms 周期）。它与 longtask 互补：
       longtask 只记单 task>50ms，对「一串 <50ms 小任务连片」不敏感；setInterval 迟到量对两类都敏感。
       注意：页面隐藏时 Chrome 把定时器节流到 ~1s，迟到量失真 ⇒ 只有 blocking.dataValid=true 才进统计。 */
    const blk = r.blocking || {};
    const blkValid = blk.dataValid !== false;
    add("blocking_data_valid", blkValid ? 1 : 0);
    if (blkValid) add("blocking_max_ms", typeof blk.max === "number" ? blk.max : 0);
  }

  /* 跨标签级联：每 rep 一行，**逐标签明细全部保留**（不许只留 total —— 组长 m01246 结论三：
     只需 total 时看不出「每个隐藏标签各自 50 次 EMBY 各自整库写盘」这个放大器本体）。 */
  const mtabRows = [];
  for (const run of mtabRuns) {
    const tabsArr = (run.tabs || []).filter(Boolean);
    if (!tabsArr.length) continue;
    const sumC = (f) => tabsArr.reduce((a, t) => a + ((t.counts && t.counts[f]) || 0), 0);
    const sumN = (f) => tabsArr.reduce((a, t) => a + ((t.net && t.net[f]) || 0), 0);
    const hidden = tabsArr.filter((t) => t.hidden);
    const perTab = tabsArr.map((t) => ({
      idx: t.idx, hidden: !!t.hidden, visibility: t.visibility || null, isTrigger: !!t.isTrigger,
      doFilter_enter: (t.counts && t.counts.doFilter_enter) || 0,
      idb_set_calls: (t.counts && t.counts.idb_set_calls) || 0,
      idb_set_items: (t.counts && t.counts.idb_set_items) || 0,
      save_saveCarList: (t.counts && t.counts.save_saveCarList) || 0,
      bc_post: (t.counts && t.counts.bc_post) || 0,
      bc_recv: (t.counts && t.counts.bc_recv) || 0,
      fetch_calls: (t.counts && t.counts.fetch_calls) || 0,
      emby_fetch: (t.counts && t.counts.emby_fetch) || 0,
      emby_get: (t.net && t.net.emby_get) || 0,
      emby_options: (t.net && t.net.emby_options) || 0,
      emby_cache_size: t.cacheSize || 0,
      df: t.df || [], wake: t.wake || [], idb: t.idb || []
    }));
    const resets = run.resets || [];
    const row = {
      rep: run.rep, phase: run.phase || "warm", valid: run.valid !== false, tabs: tabsArr.length, hiddenTabs: hidden.length, visIdx: run.visIdx,
      /* 复位自证（组长 m01436 §2）：每标签一行的三断言 + 复位后 3s 静默自检结果，必须随行落盘。 */
      resetOk: resets.length ? resets.every((x) => x && x.ok === true) : null,
      resets: resets.map((x) => ({ ok: !!(x && x.ok), assert: (x && x.assert) || null, t: (x && x.t) || null, err: (x && x.err) || null })),
      quietSelfCheck: (run.quiet || []).map((q) => q),
      quietDofilter: run.quietDofilter || [],
      triggerActionMs: run.triggerActionMs === undefined ? null : run.triggerActionMs,
      doFilter_total: sumC("doFilter_enter"), idb_set_total: sumC("idb_set_calls"), idb_items_total: sumC("idb_set_items"),
      save_total: sumC("save_saveCarList"),
      bc_post_total: sumC("bc_post"), bc_recv_total: sumC("bc_recv"),
      emby_get_total: sumN("emby_get"), emby_options_total: sumN("emby_options"),
      emby_get_hidden_total: hidden.reduce((a, t) => a + ((t.net && t.net.emby_get) || 0), 0),
      hidden_dofilter_total: hidden.reduce((a, t) => a + ((t.counts && t.counts.doFilter_enter) || 0), 0),
      hidden_idb_items_total: hidden.reduce((a, t) => a + ((t.counts && t.counts.idb_set_items) || 0), 0),
      doFilter_visible: (tabsArr.find((t) => t.isTrigger) || {}).counts ? (((tabsArr.find((t) => t.isTrigger) || {}).counts || {}).doFilter_enter || 0) : 0,
      boots: run.boots || [], notes: run.notes || [], perTab: perTab
    };
    mtabRows.push(row);
    if (!row.valid) continue;      /* 复位失败/静默自检不过的 rep 已作废，不进中位数（组长 m01436 §2） */
    const PH = row.phase;          /* cold / warm：两组分开记，绝不混算（组长 m01436 §1） */
    add("mtabs_" + PH + "_tabs", row.tabs);
    add("mtabs_" + PH + "_dofilter_total_per_trigger", row.doFilter_total);
    add("mtabs_" + PH + "_hidden_dofilter_per_trigger", row.hidden_dofilter_total);
    add("mtabs_" + PH + "_emby_get_total_per_trigger", row.emby_get_total);
    add("mtabs_" + PH + "_emby_options_total_per_trigger", row.emby_options_total);
    add("mtabs_" + PH + "_emby_get_hidden_total", row.emby_get_hidden_total);
    add("mtabs_" + PH + "_idb_set_total_per_trigger", row.idb_set_total);
    add("mtabs_" + PH + "_idb_items_total_per_trigger", row.idb_items_total);
    add("mtabs_" + PH + "_hidden_idb_items_per_trigger", row.hidden_idb_items_total);
    add("mtabs_" + PH + "_save_total_per_trigger", row.save_total);
    add("mtabs_" + PH + "_bc_post_total_per_trigger", row.bc_post_total);
    add("mtabs_" + PH + "_bc_recv_total_per_trigger", row.bc_recv_total);
    add("mtabs_" + PH + "_amplification", row.doFilter_total);
    /* 兼容旧键：把冷态也放一份到不带相位的老键上（087 对照表按老键取值时不会缺） */
    add("mtabs_tabs", row.tabs);
    add("mtabs_dofilter_total_per_trigger", row.doFilter_total);
    add("mtabs_hidden_dofilter_per_trigger", row.hidden_dofilter_total);
    add("mtabs_idb_set_total_per_trigger", row.idb_set_total);
    add("mtabs_idb_items_total_per_trigger", row.idb_items_total);
    add("mtabs_hidden_idb_items_per_trigger", row.hidden_idb_items_total);
    add("mtabs_bc_post_total_per_trigger", row.bc_post_total);
    add("mtabs_bc_recv_total_per_trigger", row.bc_recv_total);
    add("mtabs_emby_get_total_per_trigger", row.emby_get_total);
    add("mtabs_emby_options_total_per_trigger", row.emby_options_total);
    add("mtabs_emby_get_hidden_total", row.emby_get_hidden_total);
    add("mtabs_amplification", row.doFilter_total);
  }

  /* 仪器移除法（instrument removal）：同一次刷新里再跑一轮「EMBY 关」的 dobatch，
     用「开 - 关」把 doFilter 墙钟里属于 EMBY 网络等待的部分与纯本地计算部分分开。
     没有这一轮，193ms 会被误读成「脚本计算慢」，实际大头是 50 条回环请求的等待。 */
  /* 对照组（EMBY 关）的 doFilter 墙钟由 F_control 轮提供 */

  const offAll = S["dofilter_off_control_ms"] || [];
  const onFirst = S["dofilter_first_ms"] || [];
  if (offAll.length && onFirst.length) {
    const offMed = median(offAll), onMed = median(onFirst);
    add("emby_wait_apportioned_ms", Math.max(0, onMed - offMed));
    add("dofilter_compute_only_ms", offMed);
    add("emby_share_pct", onMed > 0 ? +((100 * (onMed - offMed)) / onMed).toFixed(1) : 0);
  }

  const stages = {};
  for (const k of Object.keys(S).sort()) {
    const a = S[k];
    stages[k] = { median: median(a), min: a.length ? Math.min.apply(null, a) : null, max: a.length ? Math.max.apply(null, a) : null, n: a.length, samples: a };
  }

  /* 缺口清单：七段 + 先验后测任一不满足都要显式报出（判定「未完成」的依据，不靠人肉看） */
  const REQUIRED = [
    ["0_preverify_hash", ["__hash"]],
    ["1_trigger", ["trigger_action_ms"]],
    ["2_write_idb", ["idb_set_ms"]],
    ["3_broadcast", ["bc_post_ms"]],
    ["4_wake", ["bc_wake_ms"]],
    ["5_dofilter", ["dofilter_first_ms"]],
    ["6_emby", ["emby_get_count", "emby_options_count"]],
    ["7_writeback", ["save_ms"]],
    ["8_cascade", ["cascade_dofilter_per_trigger"]],
    ["5b_dofilter_control", ["dofilter_off_control_ms"]],
    ["8b_cascade_mtabs", ["mtabs_dofilter_total_per_trigger"]],
    /* ⑧ 的放大器本体：N 标签时每个隐藏标签各自打 EMBY、各自整库写盘。
       这两个键必须非空；若为 0，说明段内 EMBY 没跑起来，按组长口径先回报、不下结论。 */
    ["8c_cascade_mtabs_emby", ["mtabs_cold_emby_get_total_per_trigger"]],
    ["8d_cascade_mtabs_write", ["mtabs_cold_idb_items_total_per_trigger"]],
    ["8e_cascade_mtabs_warm_write", ["mtabs_warm_idb_items_total_per_trigger"]]
  ];
  const gaps = [];
  const hashMatch = boots.length > 0 && boots.every((x) => x.hashOk);
  const bootAllOk = boots.length > 0 && boots.every((x) => x.bootOk);
  if (!hashMatch) gaps.push({ stage: "0_preverify_hash", missing: ["runtime sha256 与 src 文件不一致或探不到"], boots: boots.map((x) => ({ rep: x.rep, hash: x.hash, hashOk: x.hashOk })) });
  if (!bootAllOk) gaps.push({ stage: "0_preverify_boot", missing: ["boot 断言失败(cache!=0 或 links=0)"], boots: boots.map((x) => ({ rep: x.rep, cache: x.cache, links: x.links })) });
  for (const [name, keys] of REQUIRED) {
    if (name === "0_preverify_hash") continue;
    const missing = keys.filter((k) => !stages[k] || !stages[k].n);
    if (missing.length) gaps.push({ stage: name, missing: missing });
  }

  const out = {
    meta: {
      version: mkVersion(),
      srcPath: SRC_REL,
      srcUrl: SRC_URL,
      srcBytes: (function () { try { return fs.statSync(SRC).size; } catch (e) { return null; } })(),
      srcSha256: fileHash,
      sha256: fileHash,
      runtimeSha256: (boots[0] && boots[0].hash) || null,
      hashMatch: hashMatch,
      ts: new Date().toISOString(),
      reps: REPS,
      page: PAGE_URL,
      port: PORT,
      site: SITE,
      cards: N,
      codes: CODES,
      fresh: FRESH,
      embyKeyPresent: !!APIKEY,
      gmLatency: GMLAT,
      scenario: GMLAT ? ("S2(EMBY 注入 " + GMLAT + "ms 固定延迟)") : "S1(本机真实通道)",
      protocol: "boot(render=yes,emby=no)->assert(cache0,links>0)->emby hot-on->A first / B second / C refresh / D hotkey",
      userJsBytes: meta0 && meta0.userJsBytes,
      bootMs: meta0 && meta0.bootMs,
      stat: meta0 && meta0.stat,
      boots: boots,
      wrapFailures: (meta0 && meta0.wraps && meta0.wraps.bad) || [],
      wrapOk: (meta0 && meta0.wraps && meta0.wraps.ok) || [],
      harnessErrors: (meta0 && meta0.errors) || [],
      selfTests: boots.map((x) => ({ rep: x.rep, selfTest: x.selfTest })),
      controls: controls,
      gaps: gaps,
      complete: gaps.length === 0
    },
    stages: stages,
    mtabs: { n: MTABS, coldReps: MTAB_COLD_REPS, warmReps: MTAB_WARM_REPS, rows: mtabRows },
    rounds: rounds.map((R) => ({
      rep: R.round.rep, phase: R.round.phase, valid: R.round.valid, ok: R.round.ok, err: R.round.err,
      wallMs: R.round.wallMs, actionMs: R.round.actionMs, quietMs: R.round.quietMs, mutations: R.round.mutations,
      hotkey: R.round.hotkey || null,
      /* 可见性与触发来源必须落进 JSON：组长 m01948 指出「字段占位」≠「值真的为 null」。
         vis 取自本轮结束那一刻 document.hidden（blocking.pageHidden）；taskSource 来自页面 runRound。 */
      vis: R.round.blocking ? (R.round.blocking.pageHidden ? "hidden" : "visible") : null,
      taskSource: R.round.taskSource || null,
      counts: R.round.counts, net: R.net, samples: R.round.samples,
      longtasks: R.round.longtasks, blocking: R.round.blocking, errors: R.round.errors
    }))
  };

  const outPath = path.isAbsolute(OUT) ? OUT : path.join(ROOT, OUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), "utf8");

  const line = Object.keys(stages).map((k) => k + "=" + stages[k].median + "(n" + stages[k].n + ")").join(" ");
  console.log(JSON.stringify({ out: path.relative(ROOT, outPath), complete: out.meta.complete, gaps: gaps, sha256: out.meta.sha256, hashMatch: hashMatch, repsNote: repsNote, summary: line }, null, 1));
})().then(() => { clearTimeout(watchdog); })
  .catch((e) => { clearTimeout(watchdog); console.error("BENCH FAIL: " + (e && e.stack ? e.stack : e)); process.exit(1); });

function mkVersion() {
  try {
    const head = fs.readFileSync(SRC, "utf8").slice(0, 4000);
    const m = head.match(/@version\s+([^\s]+)/);
    return m ? m[1] : null;
  } catch (e) { return null; }
}
