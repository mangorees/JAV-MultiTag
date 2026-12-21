/* t4 · 294 静态 #1/#5 checker（只读，不依赖浏览器/读图）
   #1 对比色：8 处 #05b010 是否清零、#15803D 是否覆盖 8 处、existColor 默认 #2A7B5FFF 是否不变
   #5 新增 CSS 选择器种类数＝0：比对两个 <style> 块内 jv-svg/jv-svg-115/.jv-state-icon 规则选择器集合
   用法：node check_294_static.js [path/to/user.js]；默认读 test/src/JAV-MultiTag-V2.user.js
   输出：JSON 数字 + SHA256，供 C-4 改前/改后对比；门数字只作前置，不作验收（C-4）。 */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..", "..", "..");
const SRC = process.argv[2] || path.join(ROOT, "test", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const sha = crypto.createHash("sha256").update(src).digest("hex").toUpperCase();
const count = (s, re) => (s.match(re) || []).length;

// 354 §2.7① 基线 8 处锚点（函数名/标识，不依赖固定行号——t2 落码后行号会漂移）
const OLD_COLOR = "#05b010";
const NEW_COLOR = "#15803D";
const EXIST_DEFAULT = "#2A7B5FFF";
const oldColorCount = count(src, /#05b010/gi);
const newColorCount = count(src, /#15803D/gi);
const existDefaultCount = count(src, /#2A7B5FFF/gi);

// 提取两个 <style> 块（基线 <style> 块在 :2997-:3037 / :3061-:3088 一带）
const styleBlocks = [];
const reStyle = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
let m;
while ((m = reStyle.exec(src)) !== null) styleBlocks.push(m[1]);
const cssAll = styleBlocks.join("\n");
// 关注的选择器集合（基线断言：jv-svg/jv-svg-115 规则 0 处；.jv-state-icon 有 2 组既有规则）
const selJvSvgCount = count(cssAll, /\.jv-svg(?:-115)?\b/g);
const selStateIconCount = count(cssAll, /\.jv-state-icon\b/g);
const cssInlineStyleAttr = count(src, /setAttribute\(\s*["']style["']/g) + count(src, /\.style\.cssText/g);

// jvWarn 覆盖：本批 diff 内新增/改动的 catch 应带 jvWarn
const jvWarnCalls = count(src, /\bjvWarn\s*\(/g);
const consoleErrorCalls = count(src, /console\.error\s*\(/g);
const emptyCatch = count(src, /catch\s*\([^)]*\)\s*\{\s*\}/g);

const out = {
  file: path.relative(ROOT, SRC).replace(/\\/g, "/"),
  sha256: sha,
  bytes: src.length,
  color: {
    oldColor_count: oldColorCount,            // 期望改后 = 0（基线 8）
    newColor_count: newColorCount,            // 期望改后 >= 8
    existDefault_2A7B5FFF_count: existDefaultCount, // 期望不变（基线 >=1）
    verdict: oldColorCount === 0 && newColorCount >= 8 ? "PASS" : "FAIL_OR_MOVING_TARGET"
  },
  cssSelector: {
    styleBlockCount: styleBlocks.length,
    jvSvgSelector_mentions: selJvSvgCount,    // 期望 0（DOM 选择器用 querySelector 不算 CSS 规则）
    stateIconSelector_mentions: selStateIconCount, // 基线 2 组既有规则，改后不应新增
    inlineStyleWrites: cssInlineStyleAttr,
    note: "新增 CSS 选择器种类数须由改前/改后 diff 静态计数确认；本脚本给 mentions 供比对，不等于最终判据"
  },
  errorHandling: {
    jvWarn_calls: jvWarnCalls,
    consoleError_calls: consoleErrorCalls,
    emptyCatch_literal: emptyCatch,
    note: "基线全文件 597 处空 catch 非本批范围；本批只核 diff 内新增/改动的 catch"
  },
  discipline: "数字只作 C-4 前置证据；门绿不等于验收；未经真机/目视不得写通过"
};
console.log(JSON.stringify(out, null, 2));
