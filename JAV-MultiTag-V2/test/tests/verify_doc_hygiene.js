#!/usr/bin/env node
/**
 * verify_doc_hygiene.js —— V2.9.13（121 审查 M8）文档控制字符卫生门
 *
 * 背景：2.9.12 收尾时用 pwsh 双引号串写 Markdown，`v` 被当成转义符（`\\v` → VT 0x0B）、
 *       `t` 被当成 TAB（`\\t` → 0x09），于是 README.md:20 的 `verify_*.js` 变成 `\\u000berify_*.js`，
 *       技术债:151 的 `this` 变成 TAB+`his`。肉眼看是「少了个字母」，实际是控制字符进了文档。
 *
 * 验什么：
 *   D-1  扫描范围（README.md / CHANGELOG.md / docs/*.md / notes/文档索引.md / tests/README.md）
 *        内不得出现 [\x00-\x08\x0B\x0C\x0E-\x1F\x7F]（TAB 不计入：历史表格行与代码缩进允许 TAB）。
 *   D-2  README.md 不得出现 `\u000berify`（VT 吞 v 的具体形态）与 TAB+`his.`（TAB 吞 t 的具体形态）。
 *   D-3  自证：同一检测函数对注入 VT 的坏样本必须报红、对干净样本必须报绿（检测器本身有效）。
 *
 * 不验什么：Markdown 渲染、链接有效性、文字内容正确性。
 *
 * 运行：node tests/verify_doc_hygiene.js   （exit 0 = 全绿）
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
/* 文档根解析（2026-12-07，用户 m01953「也同步消除噪音」）：
   主 tests/ 下 ROOT 就是项目根；test/tests/ 下 ROOT 是 test/（只放源码副本、没有文档），
   文档仍在项目根，故向下找不到自身文档时回落上一级，避免「未找到 README.md」的假红。
   优先级：JAVMT_DOC_DIR → ROOT（自身）→ ROOT 上一级（test 线）。 */
function pickDocRoot() {
  const cands = [process.env.JAVMT_DOC_DIR, ROOT, path.join(ROOT, "..")].filter(Boolean);
  for (const c of cands) {
    if (fs.existsSync(path.join(c, "README.md")) || fs.existsSync(path.join(c, "docs"))) return c;
  }
  return ROOT;
}
const DOC_ROOT = pickDocRoot();
const SRC_FILES = [
  path.join(DOC_ROOT, "README.md"),
  path.join(DOC_ROOT, "CHANGELOG.md"),
  path.join(DOC_ROOT, "tests", "README.md"),
  path.join(DOC_ROOT, "notes", "文档索引.md"),
].concat(
  fs.existsSync(path.join(DOC_ROOT, "docs"))
    ? fs.readdirSync(path.join(DOC_ROOT, "docs")).filter(f => /\.md$/i.test(f)).map(f => path.join(DOC_ROOT, "docs", f))
    : []
);

const CTRL_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

/** 返回 { bad: [{line, col, code, hex}], vtVerify: n, tabHis: n } */
function scanDoc(text) {
  const out = { bad: [], vtVerify: 0, tabHis: 0 };
  let line = 1, col = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    col++;
    if (ch === "\n") { line++; col = 0; continue; }
    const code = text.charCodeAt(i);
    if (CTRL_RE.test(ch)) out.bad.push({ line, col, code, hex: "0x" + code.toString(16) });
  }
  out.vtVerify = (text.match(/\x0Bverify/g) || []).length;
  out.tabHis = (text.match(/\this\./g) || []).length;
  return out;
}

let pass = 0, fail = 0;
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + (why ? "  | " + why : "")); } else { fail++; console.log("FAIL " + id + (why ? "  | " + why : "")); } }

/* ---------- D-1：控制字符 ---------- */
console.log("=== D-1 文档控制字符扫描（" + SRC_FILES.length + " 个文件）===");
for (const f of SRC_FILES) {
  if (!fs.existsSync(f)) { ck(false, "D-1 文件存在 " + path.relative(ROOT, f), "MISSING"); continue; }
  const r = scanDoc(fs.readFileSync(f, "utf8"));
  const rel = path.relative(DOC_ROOT, f);
  ck(r.bad.length === 0, "D-1 " + rel + " 无控制字符", r.bad.length ? r.bad.slice(0, 5).map(b => b.line + ":" + b.col + " " + b.hex).join(" ") : "clean");
}

/* ---------- D-2：README 具体形态 ---------- */
console.log("\n=== D-2 README.md 具体坏形态 ===");
{
  const readme = SRC_FILES.find(f => path.basename(f) === "README.md");
  if (readme) {
    const r = scanDoc(fs.readFileSync(readme, "utf8"));
    ck(r.vtVerify === 0, "D-2 README.md 无「VT+erify」（VT 吞 v）", "count=" + r.vtVerify);
    ck(r.tabHis === 0, "D-2 README.md 无「TAB+his.」（TAB 吞 t）", "count=" + r.tabHis);
  } else {
    ck(false, "D-2 README.md 在扫描范围内", "未找到 README.md");
  }
}

/* ---------- D-3：检测器自证 ---------- */
console.log("\n=== D-3 检测器自证 ===");
{
  const bad = scanDoc("- \x0Bverify_*.js 为验证门\n- U-2 全局 \this.X( 调用\n");
  /* TAB (0x09) 按 D-1 口径不算坏，所以 bad 只计 VT 一条；TAB+his 形态由 tabHis 单独计数 */
  ck(bad.bad.length === 1 && bad.bad[0].code === 11 && bad.vtVerify === 1 && bad.tabHis === 1, "D-3 坏样本（VT 吞 v + TAB 吞 t）必须报红", JSON.stringify(bad.bad) + " vtVerify=" + bad.vtVerify + " tabHis=" + bad.tabHis);
  const good = scanDoc("- verify_*.js 为验证门\n- U-2 全局 this.X( 调用\n");
  ck(good.bad.length === 0 && good.vtVerify === 0 && good.tabHis === 0, "D-3 干净样本必须报绿", "clean");
  const crlf = scanDoc("line1\r\nline2\n\ttab-indented\n");
  ck(crlf.bad.length === 0, "D-3 CRLF 与 TAB 缩进不算坏（历史表格/代码块允许）", "clean");
}

console.log("\n结果：PASS " + pass + " / FAIL " + fail);
process.exit(fail > 0 ? 1 : 0);
