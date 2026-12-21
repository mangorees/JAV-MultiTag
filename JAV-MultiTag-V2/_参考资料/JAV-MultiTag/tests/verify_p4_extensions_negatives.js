#!/usr/bin/env node
/**
 * verify_p4_extensions_negatives.js — t12 探针的负对照自证脚本
 *
 * 目的（t10 教训，见 045 §4）：判据工具会误报，也会**恒绿**。
 * 本脚本对 tests/verify_p4_extensions.js 的每条关键判据做「注入缺陷 ⇒ 判据必须翻红」验证，
 * 以及「注入正确实现 ⇒ 判据必须转绿」验证。
 * 若任一条不成立，该判据不得用于驳回被审方（需先修判据）。
 *
 * 用法：node tests/verify_p4_extensions_negatives.js
 * 依赖：环境变量 JAVMT_SRC 可指定待变异副本（默认 src 原件只读）
 */
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src", "JAV-MultiTag.user.js");
const PROBE = path.join(__dirname, "verify_p4_extensions.js");

const baseSrc = fs.readFileSync(SRC, "utf8");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "p4neg-"));

function runProbe(srcText, tag) {
  const f = path.join(tmpDir, tag + ".js");
  fs.writeFileSync(f, srcText, "utf8");
  let out = "";
  try {
    out = execFileSync(process.execPath, [PROBE], {
      env: Object.assign({}, process.env, { JAVMT_SRC: f }),
      encoding: "utf8",
    });
  } catch (e) {
    out = (e.stdout || "") + (e.stderr || "");
  }
  const res = {};
  out.split(/\r?\n/).forEach((ln) => {
    const m = /^(PASS|FAIL|SKIP) \| ([^|]+) \|/.exec(ln);
    if (m) res[m[2].trim()] = m[1];
  });
  const cm = /PASS=(\d+) FAIL=(\d+) SKIP=(\d+)/.exec(out);
  const counts = cm ? { p: +cm[1], f: +cm[2], s: +cm[3] } : null;
  return { res: res, counts: counts, out: out };
}

let ok = 0, bad = 0;
function expect(label, condition, detail) {
  if (condition) { ok++; process.stdout.write("OK   | " + label + (detail ? " | " + detail : "") + "\n"); }
  else { bad++; process.stdout.write("BAD  | " + label + (detail ? " | " + detail : "") + "\n"); }
}

/** 在 src 中插入一段代码（插到第一处 `anchor` 之前，或追加到末尾）。 */
function inject(code, anchor) {
  if (anchor) {
    const i = baseSrc.indexOf(anchor);
    if (i < 0) return baseSrc + "\n" + code + "\n";
    return baseSrc.slice(0, i) + code + "\n" + baseSrc.slice(i);
  }
  return baseSrc + "\n" + code + "\n";
}

/**
 * 【t12 修正 · 负对照必须真的移除/替换被测结构】
 * 旧 NEG-1/NEG-2/NEG-6 只是「追加一段假代码」或「直接用未变动的 baseSrc」，
 * 而探针取到的是**未被移除的真结构** ⇒ 注入点与被测源演进脱节、判据不翻红
 * （site-eng 在 030 §8.3 举证 NEG-OK 7 / NEG-BAD 3）。
 * 现提供真正���「挖洞」工具：从 baseSrc 中把目标工厂函数整块删掉 / 替换掉，
 * 使判据面对的确实是「缺陷形态」。
 */
/** 删除 baseSrc 中某个 `function createXxxAdapter() { … }` 工厂定义（按花括号配平）。 */
function removeFactory(srcText, factoryName) {
  const re = new RegExp("function\\s+" + factoryName + "\\s*\\(");
  const m = re.exec(srcText);
  if (!m) return { text: srcText, removed: false };
  const from = srcText.slice(m.index);
  let depth = 0, started = false, i = 0;
  for (; i < from.length; i++) {
    const ch = from[i];
    if (ch === "{") { depth++; started = true; }
    else if (ch === "}") { depth--; if (started && depth === 0) break; }
  }
  return { text: srcText.slice(0, m.index) + srcText.slice(m.index + i + 1), removed: true };
}

/** 把某个工厂函数定义整块替换为指定文本。 */
function replaceFactory(srcText, factoryName, replacement) {
  const re = new RegExp("function\\s+" + factoryName + "\\s*\\(");
  const m = re.exec(srcText);
  if (!m) return { text: srcText, replaced: false };
  const from = srcText.slice(m.index);
  let depth = 0, started = false, i = 0;
  for (; i < from.length; i++) {
    const ch = from[i];
    if (ch === "{") { depth++; started = true; }
    else if (ch === "}") { depth--; if (started && depth === 0) break; }
  }
  return { text: srcText.slice(0, m.index) + replacement + srcText.slice(m.index + i + 1), replaced: true };
}

// ── NEG-1：五站适配器缺失 ⇒ P4-1.1.* 必须 FAIL ──────────────────────────
// 【t12 修正】旧版直接用未变动的 baseSrc（根本没注入缺陷）⇒ 判据不翻红。
// 现版：把五个工厂定义**整块删除**，探针面对的确实是「适配器不存在」。
{
  let mutated = baseSrc;
  const targets = ["createJavdayAdapter", "createJav321Adapter", "createJavrankingAdapter", "createFd2ppvAdapter", "createFc2dbNetAdapter"];
  let removedAll = true;
  for (const t of targets) {
    const r = removeFactory(mutated, t);
    if (!r.removed) removedAll = false;
    mutated = r.text;
  }
  const r = runProbe(mutated, "neg1_no_adapter");
  const anyFail = Object.keys(r.res).some((k) => k.startsWith("P4-1.1.") && r.res[k] === "FAIL");
  expect("NEG-1 五站适配器整块删除 ⇒ P4-1.1.* 翻红", anyFail && removedAll,
    "removed=" + removedAll + " P4-1.1.*=" + Object.keys(r.res).filter((k) => k.startsWith("P4-1.1.")).map((k) => k + ":" + r.res[k]).join(","));
}

// ── NEG-2：把 javday 适配器替换为「像样但缺首页特征」的最小实现 ⇒ P4-2.5 仍须 FAIL ──
// 【t12 修正】旧版追加一个假工厂，真工厂仍在源里、探针取到的还是真体 ⇒ 不翻红。
// 现版：**替换掉**真工厂，使探针面对的确实是「无 .videoGroup/.videoBox 首页特征」形态。
{
  const fake = [
    'function createJavdayAdapter() {',
    '  return defineAdapter({',
    '    id: "javday",',
    '    label: "JavDay",',
    '    match: function (loc) { return String(loc.href || "").indexOf("javday") !== -1; },',
    '    selectors: {',
    '      boxSelector: ".video-wrapper",',
    '      itemSelector: ".col-style",',
    '      coverImgSelector: ".videoBox-cover",',
    '      nextPageSelector: "a.layui-laypage-next"',
    '    },',
    '    pageFlags: {',
    '      detail: function () { return domHas("h1.video-title"); },',
    '      list: function () { return domHas("#app"); },',
    '      fc2: function () { return false; }',
    '    },',
    '    cardFields: { imgSelector: ".videoBox-cover", titleSelector: ".videoBox-info span.title" },',
    '    plugins: []',
    '  });',
    '}',
  ].join("\n");
  const rep = replaceFactory(baseSrc, "createJavdayAdapter", fake + "\n");
  const r = runProbe(rep.text, "neg2_javday_minimal");
  expect("NEG-2 javday 适配器替换为无首页特征版 ⇒ P4-2.5 翻红",
    rep.replaced && r.res["P4-2.5"] === "FAIL", "replaced=" + rep.replaced + " P4-2.5=" + r.res["P4-2.5"] + " P4-1.1.javday=" + r.res["P4-1.1.javday"]);
}

// ── NEG-3：注入「按来源分颜色」实现 ⇒ P4-3.11 必须 FAIL（014#11 是「不要」）────
{
  const r = runProbe(inject('function colorBySource(source) { return source === "alist" ? "#f00" : "#00f"; }'), "neg3_source_color");
  expect("NEG-3 注入按来源分颜色 ⇒ P4-3.11 翻红", r.res["P4-3.11"] === "FAIL", "P4-3.11=" + r.res["P4-3.11"]);
}

// ── NEG-4：注入悬停多图预览实现 ⇒ P4-3.2 必须 FAIL（014#2 是「不要」）────────
{
  const r = runProbe(inject('function hoverPreview(el) { el.addEventListener("mouseover", function () { showPreviewImages(el); }); }'), "neg4_hover_preview");
  expect("NEG-4 注入悬停多图预览 ⇒ P4-3.2 翻红", r.res["P4-3.2"] === "FAIL", "P4-3.2=" + r.res["P4-3.2"]);
}

// ── NEG-5：注入纯英文设置标签 ⇒ P4-3.9 必须 FAIL ────────────────────────
{
  const fake = '{ l: "Enable Auto Page", k: "fakeAutoPageKey", c: "开关", d: "yes" },';
  const r = runProbe(inject(fake), "neg5_english_label");
  expect("NEG-5 注入纯英文设置标签 ⇒ P4-3.9 翻红", r.res["P4-3.9"] === "FAIL", "P4-3.9=" + r.res["P4-3.9"]);
}

// ── NEG-6：把 maxPageOffset 写死回 9、slice 写死 100 ⇒ P4-4.1/4.2/4.5 必须 FAIL ──
// 【t12 修正】旧版追加一段与被测源无关的 `fakeResort` 函数，而真实消费点
// `readResortConfig()` 仍在读设置项 ⇒ 判据不翻红（注入点与被测源演进脱节）。
// 现版：**替换真实消费点**，把 `parseInt(s.resortMaxPages, 10)` / `parseInt(s.resortDisplayCount, 10)`
// 改成写死 9 / 100，使判据面对的确实是「设置项被绕过」形态。
{
  const mutated = baseSrc
    .replace(/const pages = parseInt\(s\.resortMaxPages, 10\);/, "const pages = 9;")
    .replace(/const display = parseInt\(s\.resortDisplayCount, 10\);/, "const display = 100;");
  const changed = mutated !== baseSrc;
  const r = runProbe(mutated, "neg6_hardcoded");
  expect("NEG-6 真实消费点改为写死 9/100 ⇒ P4-4.1 或 P4-4.2 翻红",
    changed && (r.res["P4-4.1"] === "FAIL" || r.res["P4-4.2"] === "FAIL"),
    "changed=" + changed + " P4-4.1=" + r.res["P4-4.1"] + " P4-4.2=" + r.res["P4-4.2"] + " P4-4.5=" + r.res["P4-4.5"]);
}

// ── NEG-7：注入 .remove( ) 空格写法 ⇒ P4-6.2 必须 FAIL（046 F-1 复发检测）────
{
  const r = runProbe(inject('function fakeRemove() { $("#sort-toggle-btn").remove( ); }'), "neg7_remove_space");
  expect("NEG-7 注入 .remove( ) 空格 ⇒ P4-6.2 翻红", r.res["P4-6.2"] === "FAIL", "P4-6.2=" + r.res["P4-6.2"]);
}

// ── NEG-8：把 orphan: true 改回 false（假装已接入）⇒ P4-1.6 必须 FAIL ──────
{
  // 反向：当前 src 里 orphan 仍为 true ⇒ P4-1.6 本就 FAIL。
  // 验证「注入 orphan:false 会让它转绿」，证明该判据确实读到了 orphan 字段而非恒红。
  const mutated = baseSrc.replace(/javday: \{ key: "javday\.app__enabled", orphan: true \}/,
    'javday: { key: "javday.app__enabled", orphan: false }');
  const r = runProbe(mutated, "neg8_orphan_false");
  expect("NEG-8 把 javday orphan 改 false ⇒ P4-1.6.javday 转绿（证明判据真读 orphan 字段）",
    r.res["P4-1.6.javday"] === "PASS", "P4-1.6.javday=" + r.res["P4-1.6.javday"]);
}

// ── NEG-9：注入「无 null 容忍的 carNum 处理」⇒ P4-2.f 必须 FAIL ─────────
{
  // 反向验证：当前 src 在 carNum 附近已有 null 容忍 ⇒ P4-2.f PASS。
  // 注入一个把 carNum 直接当字符串用的片段不足以翻红（判据看的是「附近有 null 分支」），
  // 故此处验证正向：注入明确的 `if (carNum === null) { continue; }`（整块跳过形态）时判据仍 PASS，
  // 说明判据只认「有 null 分支」不判语义强弱 —— 这属判据弱，须在报告中标注为「形式判定，语义另核」。
  const r = runProbe(inject('function fakeSkip(card) { if (card.carNum === null) { continue; } }'), "neg9_null_branch");
  expect("NEG-9 注入 carNum===null 分支 ⇒ P4-2.f 保持 PASS（形式判定，语义另核）",
    r.res["P4-2.f"] === "PASS", "P4-2.f=" + r.res["P4-2.f"]);
}

// ── NEG-10：探针自身须能真红（整体注入「什么都不是」时 FAIL 数须 > 0）──────
{
  const r = runProbe(baseSrc, "neg10_baseline");
  expect("NEG-10 基线：t11 未落码 ⇒ FAIL 数 > 0（门不是恒绿门）",
    r.counts && r.counts.f > 0, "PASS=" + (r.counts && r.counts.p) + " FAIL=" + (r.counts && r.counts.f) + " SKIP=" + (r.counts && r.counts.s));
}

process.stdout.write("\nNEG-OK=" + ok + " NEG-BAD=" + bad + "\n");
try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
process.exit(bad > 0 ? 1 : 0);
