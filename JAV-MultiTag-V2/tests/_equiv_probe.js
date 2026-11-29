/* tests/_equiv_probe.js —— 等价性探针（**不是门**，不参与交付判定）
 *
 * 用途：检验 verify_cross_tab_guard.js 是否**锁了字形**（把语义等价、写法不同的实现判红）。
 * 不进入「25 道门」计数；前缀 _* 表示探针/一次性工具（同 _bench_batch0.js / _fixture_cross_tab_guard.js）。
 *
 * 用法：
 *   node tests/_equiv_probe.js                        # 对仓内 src 跑
 *   node tests/_equiv_probe.js --src=<path>           # 对指定实现跑（推荐：对交付产物跑）
 *
 * 设计要点（都是踩过的坑）：
 *   1. 每个变体先过 new Function() 语法自校验 —— 不通过则 SKIP 并打印原因，
 *      **绝不进「门判红」统计**。变体红了只有两种解释：门锁字形 / 变体写坏；
 *      必须先用语法校验排除后者，再上报前者。
 *   2. 末尾打印总数对账（变体总数 / 生效 / 跳过 / PASS / FAIL），防「分母缩水」式假绿。
 *   3. 变体分「强 / 弱」两类：改名/重写类证明力强，区间内调参类证明力弱，分开列不混算。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const GATE = path.join(__dirname, "verify_cross_tab_guard.js");
const gate = require(GATE);

function pickSrc() {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].indexOf("--src=") === 0) {
      const v = argv[i].slice(6);
      return path.isAbsolute(v) ? v : path.resolve(process.cwd(), v);
    }
  }
  return path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
}

const SRC = pickSrc();
const RAW = fs.readFileSync(SRC, "utf8");

/* 定位「接收端 refresh 分支」整块，供结构改写类变体使用 */
function receiverBlock(t) {
  const mark = 'if ("refresh" === dataType) {';
  const i = t.indexOf(mark);
  if (i < 0) return null;
  const j = t.indexOf('    } else "clean_cacheBlacklistCarList"', i);
  if (j < 0) return null;
  return { start: i + mark.length, end: j, text: t.slice(i + mark.length, j) };
}

/* 变体定义：{ id, tier: "strong"|"weak", label, apply(t) => string }
 *   strong = 改名 / 结构重写（真考验，字形锁最容易藏这里）
 *   weak   = 区间内调参（设计预期内，证明力弱） */
function variants(t) {
  const out = [];
  const add = (id, tier, label, apply) => out.push({ id, tier, label, apply });
  const rb = receiverBlock(t);
  const mkRx = (nb) => (rb ? t.slice(0, rb.start) + nb + t.slice(rb.end) : t);

  /* ---------- 强变体：结构重写 / 改名 ---------- */
  add("S1", "strong", "项① 合写空判拆成两条 if", (x) =>
    x.replace("  if (!ch || !Object.keys(ch).length) return;",
              "  if (!ch) return;\n  if (!Object.keys(ch).length) return;"));
  add("S2", "strong", "项② 接收端早退式 → if/else 分支式", () => mkRx(
    "\n        if (document.hidden) {\n" +
    "            window.__jvRefreshWhileHidden = true;\n" +
    "            storageManager.cacheCarList && (storageManager.cacheCarList = null);\n" +
    "        } else {\n" +
    "            if (_refreshPending) clearTimeout(_refreshPending);\n" +
    "            _refreshPending = setTimeout(jvRemoteRefreshFlush, 300);\n" +
    "        }\n"));
  add("S3", "strong", "项② 接收端 → 反向式 if(!hidden){重活} else {标记}", () => mkRx(
    "\n        if (!document.hidden) {\n" +
    "            if (_refreshPending) clearTimeout(_refreshPending);\n" +
    "            _refreshPending = setTimeout(jvRemoteRefreshFlush, 300);\n" +
    "        } else {\n" +
    "            window.__jvRefreshWhileHidden = true;\n" +
    "            storageManager.cacheCarList && (storageManager.cacheCarList = null);\n" +
    "        }\n"));
  add("S4", "strong", "项③ 裸 300 → 具名常量 JV_REFRESH_MERGE_MS", (x) =>
    x.replace("_refreshPending = setTimeout(jvRemoteRefreshFlush, 300);",
              "_refreshPending = setTimeout(jvRemoteRefreshFlush, JV_REFRESH_MERGE_MS);")
     .replace("const senderChannel = new BroadcastChannel",
              "const JV_REFRESH_MERGE_MS = 300;\nconst senderChannel = new BroadcastChannel"));
  add("S5", "strong", "项④ 判空改块式 { return; }", (x) =>
    x.split("if (!listPagePlugin) return;").join("if (!listPagePlugin) { return; }"));
  add("S6", "strong", "项⑤ return undefined → 裸 return", (x) =>
    x.replace(/if\s*\(document\.hidden\)\s*return undefined;/, "if (document.hidden) return;"));
  add("S7", "strong", "项⑥ 三元 → if 分支式", (x) =>
    x.replace("        const interval = document.hidden ? 30000 : JV_FULL_SCAN_MIN_MS;",
              "        let interval = JV_FULL_SCAN_MIN_MS;\n        if (document.hidden) interval = 30000;"));
  add("S8", "strong", "项① 暂存变量改名 __jvStagedDelta", (x) => x.split("__jvPendingRemoteDelta").join("__jvStagedDelta"));
  add("S9", "strong", "项② 加含 doFilter 的注释", (x) =>
    x.replace('    if ("refresh" === dataType) {', '    if ("refresh" === dataType) {\n        /* 下面稍后会调 doFilter */'));
  add("S10", "strong", "项① 广播换等价写法 typeof 判断", (x) =>
    x.replace("window.refresh && window.refresh();", "if (typeof window.refresh === 'function') window.refresh();"));
  add("S11", "strong", "补跑函数改名 jvApplyStagedChanges", (x) => x.split("jvSyncApplyPending").join("jvApplyStagedChanges"));
  add("S12", "strong", "处理器内 if 改三元", (x) =>
    x.replace("if (__jvSyncDirtyWhileHidden || __jvPendingRemoteDelta) jvSyncApplyPending();",
              "__jvSyncDirtyWhileHidden || __jvPendingRemoteDelta ? jvSyncApplyPending() : 0;"));
  add("S13", "strong", "flush 函数改名 jvApplyFlush", (x) => x.split("jvRemoteRefreshFlush").join("jvApplyFlush"));
  add("S14", "strong", "处理函数改名 jvOnHiddenChange", (x) => x.split("jvOnVisibilityChange").join("jvOnHiddenChange"));
  add("S15", "strong", "项② 标记改名 __jvPendingRefresh", (x) => x.split("__jvRefreshWhileHidden").join("__jvPendingRefresh"));
  add("S16", "strong", "项③ 句柄改名 _refreshTimer", (x) => x.split("_refreshPending").join("_refreshTimer"));
  add("S17", "strong", "项① 脏标记改名 __jvStashDirty", (x) => x.split("__jvSyncDirtyWhileHidden").join("__jvStashDirty"));

  /* ---------- 弱变体：区间内等价调参（设计预期内） ---------- */
  add("W1", "weak", "项③ 窗口 300 → 500", (x) =>
    x.replace("_refreshPending = setTimeout(jvRemoteRefreshFlush, 300);", "_refreshPending = setTimeout(jvRemoteRefreshFlush, 500);"));
  add("W2", "weak", "项③ 窗口 300 → 250", (x) =>
    x.replace("_refreshPending = setTimeout(jvRemoteRefreshFlush, 300);", "_refreshPending = setTimeout(jvRemoteRefreshFlush, 250);"));
  add("W3", "weak", "项⑥ 隐藏间隔 30000 → 10000", (x) =>
    x.replace("const interval = document.hidden ? 30000 : JV_FULL_SCAN_MIN_MS;",
              "const interval = document.hidden ? 10000 : JV_FULL_SCAN_MIN_MS;"));
  return out;
}

function main() {
  console.log("=== tests/_equiv_probe.js —— 等价性探针（不是门，不参与交付判定） ===");
  console.log("src: " + SRC);
  const base = gate.runSuite(RAW);
  console.log("基线：pass=" + base.pass + " fail=" + base.fail + (base.fail === 0 ? "（全绿，可做等价对照）" : "（非全绿：等价对照结论仅供参考）"));
  console.log("");
  const list = variants(RAW);
  let effective = 0, skipped = 0, pass = 0, fail = 0;
  const rows = [];
  list.forEach((v) => {
    let mut = null;
    try { mut = v.apply(RAW); } catch (e) { mut = null; }
    if (!mut || mut === RAW) { rows.push([v.tier, v.id, v.label, "SKIP", "锚点不匹配/变体未生效"]); skipped++; return; }
    /* 语法自校验：不通过则 SKIP，不进「门判红」统计 —— 固化「先排除装置坏了」的教训 */
    try { new Function(mut); } catch (e) {
      rows.push([v.tier, v.id, v.label, "SKIP", "变体语法非法（非门的问题）：" + String(e.message).slice(0, 50)]);
      skipped++; return;
    }
    effective++;
    const r = gate.runSuite(mut);
    if (r.fail === 0) { rows.push([v.tier, v.id, v.label, "PASS 69-0", ""]); pass++; }
    else {
      const names = r.results.filter((x) => !x.ok).map((x) => x.name.slice(0, 22)).join(",");
      rows.push([v.tier, v.id, v.label, "FAIL " + r.fail, names]);
      fail++;
    }
  });
  const printTier = (tier, title) => {
    const sub = rows.filter((r) => r[0] === tier);
    if (!sub.length) return;
    console.log("--- " + title + "（" + sub.length + " 个）---");
    sub.forEach((r) => console.log("  " + (r[3].indexOf("PASS") === 0 ? "PASS " : r[3] === "SKIP" ? "SKIP " : "FAIL ") + r[1] + "  " + r[2] + (r[4] ? "  | " + r[4] : "")));
  };
  printTier("strong", "强变体：改名 / 结构重写（真考验，字形锁最容易藏这里）");
  printTier("weak", "弱变体：区间内等价调参（设计预期内，证明力弱）");
  console.log("");
  console.log("=== RESULT ===");
  console.log("变体总数=" + list.length + "  生效=" + effective + "  跳过=" + skipped + "  PASS=" + pass + "  FAIL=" + fail);
  if (skipped > 0) console.log("⚠️  跳过 " + skipped + " 个（变体未生效或语法非法）—— 这些**没有**参与门判定，别把它们算进 PASS。");
  if (fail > 0) console.log("⚠️  有 " + fail + " 个等价变体被判红 —— 门可能锁了字形，须逐条排查（先确认变体本身没写坏）。");
  process.exit(fail ? 1 : 0);
}

if (require.main === module) main();
module.exports = { variants };