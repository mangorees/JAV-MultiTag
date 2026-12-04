/**
 * verify_dead_code.js —— 2.9.15（127 N-4）死码门：本版删除的符号/选择器不得回流
 *
 * 背景：2.9.14（125）删除了 18 个零调用符号，2.9.15（127 返修）又删除了级联死码
 *       （Fc2Plugin.loadData 块、javDbApi.getMovieDetail/getMagnets/searchMovie、
 *       HitShowPlugin.getStarRating/appendScoreHtml、jhs_score_info 设置控件、4 条孤儿 CSS）。
 *       verify_no_dead_wiring.js 是「正向白名单计数门」（断言该在的在），方向相反，
 *       拦不住「不该在的还在」。本门补上这一半：断言不该在的不在。
 *
 * 验什么：下列符号在整个 src 中出现次数为 0（按整词匹配，避免 loadScore 误中 loadScoreXxx）。
 * 不验什么：不断言活符号的存在（那是 verify_no_dead_wiring.js 的职责）。
 *
 * 维护规则（硬约定）：DEAD 列表只减不增——
 *   - 新删除的符号：先在本文件追加一条，再跑一遍本门确认由绿转红再转绿。
 *   - 不得因为「临时需要」把符号加回 src；确需恢复功能，须先在 notes/ 落盘说明并从本表移除。
 *
 * 运行：node tests/verify_dead_code.js   （exit 0 = 通过；JAVMT_SRC=<副本路径> 可做负对照）
 */
"use strict";
const fs = require("fs"), path = require("path");
const SRC = process.env.JAVMT_SRC ? path.resolve(process.env.JAVMT_SRC) : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");

// 2.9.14（125）删除的 18 个符号
const DEAD_2_9_14 = [
    "openFc2Dialog", "downloadFileInChunks", "parseBTSOW", "loadScore", "addCookie", "getMovie",
    "getCurrentStarUrl", "parseUrlId", "jvActDetailReviewRoot", "jvSyncMergeChangeMap", "updatePageUrl_old",
    "__jvSettingVerProbe", "JV_SYNC_TOMBSTONE_EDGE", "jvEmbyHit", "simpleId", "reBuildSignature",
    "jvImportMarkNameForKey", "batchRemoveBlacklistCars"
];
// 2.9.15（127）删除的级联死码
// 注：handleLongImg 不在此表——Fc2By123AvPlugin.handleLongImg 是活方法（loadData 调用），
//     2.9.15 删的是 Fc2Plugin 块里的同名方法，同名不同类，整词计数无法区分，故不列入。
const DEAD_2_9_15 = [
    "handleMovieDetail", "handleMagnets",                         // Fc2Plugin.loadData 块
    "getStarRating", "appendScoreHtml",                          // HitShowPlugin 评分孤儿
    "jhs_score_info",                                            // 设置面板死控件
    "searchMovie", "getMovieDetail", "getMagnets"                // javDbApi 死接口
];
// 2.9.15（127）删除的孤儿 CSS 选择器（按子串匹配，出现即视为回流）
const DEAD_CSS_2_9_15 = [".fancybox-container", ".movie-poster-container", ".movie-trailer", ".movie-error"];

let pass = 0, fail = 0;
const word = s => new RegExp("(?<![A-Za-z0-9_$])" + s + "(?![A-Za-z0-9_$])");
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + " | " + why); } else { fail++; console.log("FAIL " + id + " | " + why); } }

ck(/@version 2\.9\.15/.test(src), "D-0", "@version 已升至 2.9.15");

for (const s of DEAD_2_9_14) {
    const n = (src.match(word(s), "g") || []).length;
    ck(n === 0, "D1-" + s, "2.9.14 已删符号出现次数=" + n + "（期望 0）");
}
for (const s of DEAD_2_9_15) {
    const n = (src.match(word(s), "g") || []).length;
    ck(n === 0, "D2-" + s, "2.9.15 已删符号出现次数=" + n + "（期望 0）");
}
for (const sel of DEAD_CSS_2_9_15) {
    // 排除 HTML 注释与 JS 注释内的命中：只统计 <style> 块与 CSS 文本中的命中
    const inCss = [...src.matchAll(/<style>([\s\S]*?)<\/style>/g)].some(m => m[1].includes(sel));
    ck(!inCss, "D3-" + sel.slice(1), "孤儿 CSS 选择器 " + sel + " 在 <style> 块中出现=" + inCss + "（期望 false）");
}
// 负对照自检：白名单机制本身有效（活符号 searchMovieId 应能被匹配到，证明正则未失效）
ck(word("searchMovieId").test(src), "D-0r", "负对照：活符号 searchMovieId 可被匹配（正则有效）");
// 同名活方法保护：Fc2By123AvPlugin.handleLongImg 是活方法，不得因 Fc2Plugin 同名死块被误删
ck(word("handleLongImg").test(src), "D-0h", "活方法 Fc2By123AvPlugin.handleLongImg 仍在 src（防误删）");

console.log("dead_code=" + pass + "/" + (pass + fail) + " fail=" + fail);
if (fail) process.exit(1);
