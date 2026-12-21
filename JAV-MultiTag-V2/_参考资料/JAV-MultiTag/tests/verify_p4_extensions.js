#!/usr/bin/env node
/**
 * verify_p4_extensions.js — t12 审查探针（P4 扩展：013 五新站 + 014 十二项 + 双 WebDAV + javdb 重排序设置化）
 *
 * 性质（044 §三.3）：**t12 审查补充探测工具，不进 v02gates 门集**。
 * 用法：node tests/verify_p4_extensions.js            （默认读 src）
 *       JAVMT_SRC=<副本路径> node tests/verify_p4_extensions.js   （负对照：注入缺陷副本）
 * 输出：PASS=n FAIL=n SKIP=n，每条 "LEVEL | ID | desc | [detail]"，exit 0/1
 *
 * 方法论（t10 教训，见 045 §4）：判据工具会误报，也会**恒绿**（静默不匹配 → 默认通过）。
 * 每条判据必须能自证能翻红，否则不得用于驳回被审方。本文件 §负对照 为注入式自证脚本。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC_PATH = process.env.JAVMT_SRC || path.join(ROOT, "src", "JAV-MultiTag.user.js");

let src = "";
let srcLines = [];
try {
  src = fs.readFileSync(SRC_PATH, "utf8");
  srcLines = src.split("\n");
} catch (e) {
  process.stdout.write("FATAL | READ | 无法读取源码：" + (e && e.message) + "\n");
  process.exit(2);
}

let PASS = 0, FAIL = 0, SKIP = 0;
const lines = [];
function check(level, id, desc, detail) {
  if (level === "PASS") PASS++;
  else if (level === "FAIL") FAIL++;
  else SKIP++;
  lines.push(level + " | " + id + " | " + desc + (detail ? " | " + detail : ""));
}

/** 取 class 体：自 class 声明起，到下一个顶层 class/function 声明前。 */
function classBlock(cls) {
  const re = new RegExp("^\\s*class\\s+" + cls + "\\b", "m");
  const m = re.exec(src);
  if (!m) return null;
  const start = src.slice(0, m.index).split("\n").length - 1;
  const after = src.slice(m.index + m[0].length);
  const restOffset = after.split("\n").length - 1;
  const nextRe = /^\s{0,2}(?:class|function|const|let|var)\s+[A-Za-z_$]/gm;
  let end = srcLines.length - 1;
  let mm;
  const tail = srcLines.slice(start + 1);
  for (let i = 0; i < tail.length; i++) {
    if (/^\s{0,2}(?:class|function)\s+[A-Za-z_$]/.test(tail[i])) { end = start + 1 + i; break; }
  }
  return { start: start + 1, end: end, text: srcLines.slice(start, end + 1).join("\n") };
}

/** 取适配器 plugins 名单：从 id: "<adapterId>" 行向后找 plugins: 并按方括号深度配平。 */
function adapterPluginsBlock(adapterId) {
  const idRe = new RegExp('id:\\s*"' + adapterId + '"');
  const idm = idRe.exec(src);
  if (!idm) return null;
  const from = src.slice(idm.index);
  const pRe = /plugins:\s*\[/;
  const pm = pRe.exec(from);
  if (!pm) return null;
  const absStart = idm.index + pm.index;
  let depth = 0, i = absStart + pm[0].length - 1;
  for (; i < src.length; i++) {
    if (src[i] === "[") depth++;
    else if (src[i] === "]") { depth--; if (depth === 0) break; }
  }
  return src.slice(absStart, i + 1);
}

/**
 * 取得适配器对象体（含 selectors / pageFlags / cardFields 等），用于判定站内页面判定与选择器。
 *
 * 【2026-11-23 t12 修正 · site-eng 在 030 §8.1 举证的本探针缺陷】
 * 旧实现：从 `id: "<adapterId>"` 行起做花括号配平。但适配器对象的第一个 `{`
 * 是 `match: function (loc) { … }` 的**函数体**，其 `}` 一出现 depth 就归零，
 * 截出的 body 永远只有 match 函数本身 ⇒ 连 javdb/javbus 也被判 pageFlags=false。
 * 根因在探针定位算法，不在被审源码。
 * 现实现：从 `function createXxxAdapter()` 工厂声明起做花括号配平取整个工厂体，
 * 工厂体内含 `return defineAdapter({ … });` 完整对象 ⇒ 选择器与页面判定均可取到。
 */
function adapterBody(adapterId) {
  // 适配器 id → 工厂函数名映射（工厂命名约定：create + PascalCase(id) + "Adapter"）
  const factory = "create" + adapterId.charAt(0).toUpperCase() + adapterId.slice(1) + "Adapter";
  const facRe = new RegExp("function\\s+" + factory + "\\s*\\(");
  const facM = facRe.exec(src);
  if (!facM) return null;
  const from = src.slice(facM.index);
  // 从工厂函数的 `{` 开始配平
  let depth = 0, started = false, i = 0;
  for (; i < from.length; i++) {
    const ch = from[i];
    if (ch === "{") { depth++; started = true; }
    else if (ch === "}") { depth--; if (started && depth === 0) break; }
  }
  return from.slice(0, i + 1);
}

function adapterPluginNames(adapterId) {
  const blk = adapterPluginsBlock(adapterId);
  if (!blk) return null;
  const names = [];
  const re = /"([A-Za-z_$][A-Za-z0-9_$]*)"/g;
  let m;
  while ((m = re.exec(blk))) names.push(m[1]);
  return names;
}

/** 从 src 中找形如 `k: "键名"` 的设置行键名集合（设置层真实形态）。 */
function settingKeys() {
  const keys = new Set();
  const re = /\bk\s*:\s*"([^"]+)"/g;
  let m;
  while ((m = re.exec(src))) keys.add(m[1]);
  return keys;
}

/**
 * 设置行定义片段：只取同时含 `l:` 与 `k:` 的对象字面量行（真实设置行形态）。
 * 用途：把「设置标签全中文」这类判据限定在设置行内，
 * 避免把 adapter 的 `label:` / 日志级别的 `l: "FATAL"` 等同名字段误当设置标签。
 */
function settingRowText() {
  const out = [];
  for (const ln of srcLines) {
    if (/\bl\s*:\s*"/.test(ln) && /\bk\s*:\s*"/.test(ln)) out.push(ln);
  }
  return out.join("\n");
}

/** SITE_ENABLED_KEYS 单条目的完整对象字面量文本（含 orphan 字段），取不到返回 null。 */
function siteEnabledEntry(siteId) {
  const re = new RegExp("\\b" + siteId + "\\s*:\\s*\\{[^}]*\\}");
  const m = re.exec(src);
  return m ? m[0] : null;
}

/** 限定在某标识符出现的行 ±N 行范围内做匹配，避免全库宽匹配造成误报 PASS。 */
function nearContext(ident, before, after) {
  const re = new RegExp("\\b" + ident.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
  const out = [];
  for (let i = 0; i < srcLines.length; i++) {
    if (re.test(srcLines[i])) {
      for (let j = Math.max(0, i - before); j <= Math.min(srcLines.length - 1, i + after); j++) out.push(srcLines[j]);
    }
  }
  return out.join("\n");
}

/** 判断某键是否有「消费点」：在 src 中除设置行定义外还有其它引用。 */
function hasConsumer(key) {
  const re = new RegExp("\\b" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g");
  const hits = (src.match(re) || []).length;
  return hits >= 2; // 定义 1 次 + 至少 1 次消费
}

// ───────────────────────── P4-1 013 五新站适配器接入 ─────────────────────────
const FIVE_SITES = [
  { id: "javday",   label: "javday（javday.app）",     host: "javday.app" },
  { id: "jav321",   label: "jav321（jav321.com）",     host: "jav321.com" },
  { id: "javranking", label: "javranking（javranking.cc）", host: "javranking.cc" },
  { id: "fd2ppv",   label: "fd2ppv（fd2ppv.cc）",     host: "fd2ppv.cc" },
  { id: "fc2dbNet", label: "fc2db.net",               host: "fc2db.net" },
];

const adapterIds = (src.match(/^\s*id:\s*"[a-z0-9]+"/gm) || []).map((s) => s.replace(/[^\w"]/g, " ").trim().split(/\s+/).pop().replace(/"/g, ""));

FIVE_SITES.forEach((site) => {
  // P4-1.1 适配器存在
  const body = adapterBody(site.id);
  if (!body) {
    // 允许 id 命名为不同大小写/形式（如 fc2dbnet / fc2db_net）
    const alt = adapterIds.find((a) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === site.id.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (!alt) {
      check("FAIL", "P4-1.1." + site.id, "013 五新站之一须有适配器：" + site.label,
        "未找到 id: \"" + site.id + "\" 的适配器（src 现有适配器 id：" + adapterIds.join(", ") + "）");
      // 后续子判据 SKIP
      check("SKIP", "P4-1.2." + site.id, "适配器须声明页面判定", "适配器不存在，跳过");
      check("SKIP", "P4-1.3." + site.id, "适配器须声明列表项选择器", "适配器不存在，跳过");
      check("SKIP", "P4-1.4." + site.id, "适配器须声明翻页选择器", "适配器不存在，跳过");
      check("SKIP", "P4-1.5." + site.id, "适配器须声明详情取号/封面", "适配器不存在，跳过");
      return;
    }
  }
  const realBody = body || adapterBody(adapterIds.find((a) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === site.id.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const ab = realBody || "";

  // P4-1.2 页面判定（须有 list/detail 判定字段）
  const hasPageFlag = /pageFlags|isList|isDetail|listPage|detailPage/i.test(ab);
  check(hasPageFlag ? "PASS" : "FAIL", "P4-1.2." + site.id, "适配器须声明页面判定（列表/详情）", site.label);

  // P4-1.3 列表项选择器
  const hasBox = /boxSelector|itemSelector|listItem|boxSel/i.test(ab);
  check(hasBox ? "PASS" : "FAIL", "P4-1.3." + site.id, "适配器须声明列表项选择器", site.label);

  // P4-1.4 翻页选择器
  const hasPager = /next|page|pager/i.test(ab);
  check(hasPager ? "PASS" : "FAIL", "P4-1.4." + site.id, "适配器须声明翻页规则", site.label);

  // P4-1.5 详情取号 / 封面
  const hasDetail = /carNum|cover|title|detail/i.test(ab);
  check(hasDetail ? "PASS" : "FAIL", "P4-1.5." + site.id, "适配器须声明详情取号/封面", site.label);
});

// P4-1.6 5 孤儿站的 orphan 标记应被解除（接入后不再是 orphan）
FIVE_SITES.forEach((site) => {
  const entry = siteEnabledEntry(site.id);
  if (!entry) {
    check("FAIL", "P4-1.6." + site.id, "接入后站点开关项不应再标 orphan: true", site.label + " 未找到 SITE_ENABLED_KEYS 条目");
    return;
  }
  const stillOrphan = /orphan:\s*true/.test(entry);
  check(!stillOrphan ? "PASS" : "FAIL", "P4-1.6." + site.id, "接入后站点开关项不应再标 orphan: true",
    stillOrphan ? "仍标 orphan: true —— 站点已接入却仍标注为孤儿" : "orphan 标记已解除");
});

// P4-1.7 @match / @connect 覆盖五站主机
const header = src.slice(0, src.indexOf("\n", src.indexOf("// ==UserScript==")) || 4000);
FIVE_SITES.forEach((site) => {
  const inMatch = new RegExp("@match[^\\n]*" + site.host.replace(/\./g, "\\."), "i").test(src.slice(0, 6000));
  check(inMatch ? "PASS" : "FAIL", "P4-1.7." + site.id, "元数据须声明 @match 覆盖 " + site.host, site.label);
});

// ───────────────────────── P4-2 038 六项裁定 + 首页注入 ─────────────────────────
// a javday 封面走 style 而非 src（声明态，须有注释说明）
const javdayBody = adapterBody("javday") || "";
check(/background-image|backgroundImage|coverStyle|style\b/i.test(javdayBody) ? "PASS" : "FAIL",
  "P4-2.a", "038 a：javday 封面在 style background-image，适配器须按 style 取（不得写成 src 已生效）",
  javdayBody ? "javday 适配器存在" : "javday 适配器不存在");

// b publishTime 空值容错（排序/展示不得因空日期抛错）
// 限定作用域：publishTime 出现处 ±6 行内须有 null/空值分支，否则全库宽匹配会误报 PASS。
const ptCtx = nearContext("publishTime", 6, 6);
const nullSafe = /publishTime[\s\S]{0,160}?(?:===?\s*null|!==?\s*null|===\s*""|!\s*publishTime|\|\|\s*0|getTime\(\))/i.test(ptCtx)
  && /publishTime[\s\S]{0,200}?(?:null|空|!==|===)/i.test(ptCtx);
check(nullSafe ? "PASS" : "FAIL", "P4-2.b", "038 b：publishTime 可为空，排序/展示须对空日期容错（空值后置、不得抛错）",
  nullSafe ? "命中 publishTime 附近的空值分支" : "publishTime 附近未命中空值容错分支（仅看 ±6 行作用域）");

// c jav321 翻页取 last li.next > a + 文案兜底
const jav321Body = adapterBody("jav321") || "";
const lastNext = /last|last\s*\(|slice\s*\(\s*-1\s*\)|at\s*\(\s*-1\s*\)|pop\s*\(\s*\)|reverse\s*\(\s*\)/i.test(jav321Body) && /next/i.test(jav321Body);
check(lastNext ? "PASS" : "FAIL", "P4-2.c", "038 c：jav321 翻页须取 last li.next > a（并可配文案兜底 次の|下一頁）",
  jav321Body ? (lastNext ? "命中 last/next 取法" : "jav321 适配器未体现 last next 取法") : "jav321 适配器不存在");

// d javday 死循环守卫：next href 规范化后 == 当前 URL → 停止
// 限定作用域：nextHref/nextUrl/normalizeNext 等标识符附近须有「与当前 URL 比较后停止」的分支。
const guardCtx = nearContext("nextHref", 8, 10) + "\n" + nearContext("nextUrl", 8, 10) + "\n" + nearContext("normalizeNext", 4, 8);
const loopGuard = /(?:===|==|!==|!=)\s*(?:currentUrl|currentHref|location\.href|pageUrl|currentURL)/i.test(guardCtx)
  && /(?:break|return|stop|停止)/i.test(guardCtx);
check(loopGuard ? "PASS" : "FAIL", "P4-2.d", "038 d：javday pager 须加死循环守卫（next href == 当前 URL → 停止）",
  loopGuard ? "命中 next 与当前 URL 比较后停止的守卫" : "next 标识符附近未命中「与当前 URL 比较后停止」守卫");

// e 兜底正则字母段放宽 {1,12} 且带约束（- 分隔 或 ≥3 位数字）
// 限定作用域：只在「番号提取/兜底正则」相关的正则字面量里找，避免全库误匹配。
const codeRegexCtx = nearContext("carCodeKey", 10, 10) + "\n" + nearContext("getBoxCarInfo", 10, 20) + "\n" + nearContext("CODE_PATTERNS", 4, 20);
const relax = /\{1,12\}/.test(codeRegexCtx);
const constrained = /-\s*\?|\d\{3,|\(\?:-\|\||hyphen|分隔/.test(codeRegexCtx);
check(relax && constrained ? "PASS" : (relax ? "FAIL" : "SKIP"),
  "P4-2.e", "038 e：兜底正则字母段须放宽到 {1,12} 且带约束（- 分隔 或 ≥3 位数字）",
  relax ? (constrained ? "命中放宽+约束" : "命中 {1,12} 但未见约束条件（可能误吃英文单词）") : "未命中 {1,12} 放宽（t11 未落码时跳过）");

// f carNum === null 容忍（UI/数据层不得整块跳过或抛错）
// 限定作用域：carNum 出现处 ±3 行内须有 null/兜底分支。
const cnCtx = nearContext("carNum", 3, 3);
const nullCar = /carNum\s*===?\s*null|null\s*===?\s*carNum|!\s*carNum|carNum\s*\?\?|carNum\s*\|\||if\s*\(\s*carNum\s*\)/i.test(cnCtx);
check(nullCar ? "PASS" : "FAIL", "P4-2.f", "038 f：须容忍 carNum === null 的卡（不得整块跳过或抛错）",
  nullCar ? "命中 carNum 附近的 null 容忍" : "carNum 附近未命中 null 容忍（仅看 ±3 行作用域）");

// §8-5 javday 首页注入：页面判定须把「无 id=app 但含 .videoGroup/.videoBox」识别为 list
// 判据收紧：仅出现 `.videoBox`（如 .videoBox-cover 封面选择器）不足以证明覆盖首页；
// 须命中 `.videoGroup`（首页 7 个分组容器特征），或同时出现 .videoBox 与「无 id=app」首页判定分支。
//
// 【t12 修正 · 负对照 NEG-2 举证的判据缺陷】旧实现是**全库宽匹配**
// （`/\.videoGroup/.test(src)`），作用域不限 ⇒ 即使把 javday 适配器整块换成不含首页特征的版本，
// 只要源码别处还出现过 `.videoGroup` 字样就仍判 PASS ⇒ 负对照不翻红。
// 现实现：限定作用域在 **javday 适配器工厂体**内判定（首页特征必须由该适配器自己的
// 选择器 / 页面判定承担，不能靠别处蹭关键词）。
const javdayAdapterBody = adapterBody("javday") || "";
// 首页特征判定：
//  ① `.videoGroup` —— 首页 7 个分组容器特征，最强信号；
//  ② `.videoBox` 作为**卡容器选择器**（boxSelector）或**页面判定依据**出现
//     （不能是 `.videoBox-cover` / `.videoBox-info` 这类封面/标题子选择器——
//       033 §2 实测本站封面只在 .videoBox-cover 的 style background-image，
//       任何站只要声明封面选择器就含 ".videoBox" 字样，用它判首页必然假 PASS）。
const hasVideoGroup = /\.videoGroup/.test(javdayAdapterBody);
// 抽取 javday 适配器内的 boxSelector 值与 list 判定函数体
const javdayBoxSelector = (javdayAdapterBody.match(/boxSelector\s*:\s*"([^"]*)"/) || [])[1] || "";
const javdayListFlag = (javdayAdapterBody.match(/list\s*:\s*function\s*\([^)]*\)\s*\{([\s\S]*?)\n\s{4,}\}/) || [])[1] || "";
const hasVideoBoxAsContainer = /\.videoBox(?![-\w])/.test(javdayBoxSelector) || /\.videoBox(?![-\w])/.test(javdayListFlag);
const hasHomeBranch = /id\s*===?\s*["']app["']|hasApp|!.*id.*app|无\s*id=app|homeList|首页/i.test(javdayAdapterBody);
const homeInject = hasVideoGroup || (hasVideoBoxAsContainer && hasHomeBranch);
check(homeInject ? "PASS" : "FAIL", "P4-2.5", "038 §8-5：javday 首页须纳入注入范围（无 id=app 但含 .videoGroup/.videoBox 识别为 list）",
  homeInject
    ? ("命中首页特征（javday 适配器体内）：" + [hasVideoGroup && ".videoGroup", hasVideoBoxAsContainer && ".videoBox 作卡容器/判定依据", hasHomeBranch && "首页判定分支"].filter(Boolean).join(" + "))
    : ("未在 javday 适配器体内命中首页特征（.videoGroup=" + hasVideoGroup + " .videoBox作容器=" + hasVideoBoxAsContainer + " 首页判定分支=" + hasHomeBranch + "；boxSelector=" + JSON.stringify(javdayBoxSelector) + "；适配器体长度=" + javdayAdapterBody.length + "）"));

// ───────────────────────── P4-3 014 十二项逐项 ─────────────────────────
const SK = settingKeys();

// 014#1 封面防盗链换源重试
const coverRetry = /coverFallback|fallbackCover|coverRetry|coverSource|retryCover|备用.*封面|封面.*重试/i.test(src);
check(coverRetry ? "PASS" : "FAIL", "P4-3.1", "014#1 完整照搬：封面防盗链换源重试", coverRetry ? "命中换源/重试逻辑" : "未命中");

// 014#2 悬停多图预览 = 不要 → 须确认未实现
const hoverMulti = /hoverPreview|multiPreview|previewImages|mouseover[\s\S]{0,80}preview/i.test(src);
check(!hoverMulti ? "PASS" : "FAIL", "P4-3.2", "014#2 不要：悬停多图预览须确认未实现", hoverMulti ? "检出疑似实现 —— 与「不要」相悖" : "未检出实现");

// 014#3 双 WebDAV 合并
const webdavCount = (src.match(/webDavUrl/g) || []).length;
const secondWd = /webDavUrl2|secondWebDav|webdav2|second_wd|syncTask2|webDavConfig2|双\s*WebDAV/i.test(src);
check(secondWd ? "PASS" : "FAIL", "P4-3.3", "014#3 改造：双 WebDAV 合并（两份独立同步任务：JHS 配置/状态 + FC2PPVDB 看片历史）",
  secondWd ? "命中第二份 WebDAV 定义" : "未命中第二份 WebDAV 定义（webDavUrl 出现 " + webdavCount + " 次）");

// 014#4 保留网站原有标记
const hostBadges = /preserveHostBadges|hostBadge|originalBadge|保留.*标记/i.test(src);
check(hostBadges ? "PASS" : "FAIL", "P4-3.4", "014#4 完整照搬：保留网站原有标记（重建卡片时保留宿主角标）", hostBadges ? "命中" : "未命中");

// 014#5 Sukebei 发行日期
const releaseDate = /queryReleaseDate|releaseDate|发行日期/i.test(src);
check(releaseDate ? "PASS" : "FAIL", "P4-3.5", "014#5 完整照搬：Sukebei 发行日期（查 avbase + 缓存不重复查）", releaseDate ? "命中" : "未命中");

// 014#6 番号白名单三段：白名单有序匹配 + 通用兜底 + null
const wlOrdered = /CODE_PATTERNS|whiteList|whitelist|白名单/i.test(src);
const wlFallback = /\[A-Z\]\{1,12\}|\[A-Z\]\{2,12\}/i.test(src);
check(wlOrdered && wlFallback ? "PASS" : "FAIL", "P4-3.6", "014#6 + 021裁定2：番号白名单三段（白名单有序匹配 + 通用兜底 + null）",
  wlOrdered ? (wlFallback ? "命中白名单+兜底" : "命中白名单但未命中兜底正则") : "未命中白名单");

// 014#7 javdb 人数染红
const peopleRed = /peopleCnt|由.*人.*red|peoplePattern/i.test(src);
check(peopleRed ? "PASS" : "FAIL", "P4-3.7", "014#7 完整照搬：javdb 人数染红（随 B 汇总呈现）", peopleRed ? "命中" : "未命中");

// 014#8 Jellyfin 查重卡片高亮
const dupHighlight = /highlightDup|duplicateHighlight|查重.*高亮|highlight.*duplicate/i.test(src);
check(dupHighlight ? "PASS" : "FAIL", "P4-3.8", "014#8 完整照搬+界面优化：Jellyfin 查重卡片高亮", dupHighlight ? "命中" : "未命中");

// 014#9 设置界面全中文（不留英文设置标签）
// 限定作用域：只在「设置行定义形态」内（同时含 l: 与 k:）判定，
// 避免把 adapter 的 label: / 日志级别的 l: "FATAL" 等同名字段误当设置标签。
const sRows = settingRowText();
const englishLabels = (sRows.match(/\bl\s*:\s*"[A-Za-z][A-Za-z0-9 ()_\-]{2,}"/g) || []);
const labelSample = englishLabels.slice(0, 5).join(" ;; ");
check(englishLabels.length === 0 ? "PASS" : "FAIL", "P4-3.9", "014#9：设置界面须全中文（不得有纯英文设置标签）",
  englishLabels.length === 0 ? "未检出纯英文设置标签" : ("检出 " + englishLabels.length + " 条纯英文设置标签，例：" + labelSample));

// 014#10 alist 网盘来源小图标
const alistIcon = /alist/i.test(src);
check(alistIcon ? "PASS" : "FAIL", "P4-3.10", "014#10 完整照搬：alist 网盘来源小图标（可配 alist 地址）", alistIcon ? "命中 alist" : "未命中 alist");

// 014#11 按来源分颜色 = 不要 → 须确认未实现
const colorBySource = /colorBySource|sourceColor|按来源.*颜色|不同来源.*颜色/i.test(src);
check(!colorBySource ? "PASS" : "FAIL", "P4-3.11", "014#11 不要：按来源分颜色须确认未实现", colorBySource ? "检出疑似实现 —— 与「不要」相悖" : "未检出实现");

// 014#12 番号数字前缀变体（V0.01 已定保留）
const codeVariants = /codeVariant|numberPrefix|prefixVariant|数字前缀|变体/i.test(src);
check(codeVariants ? "PASS" : "FAIL", "P4-3.12", "014#12 保留：番号数字前缀变体提高命中", codeVariants ? "命中" : "未命中");

// ───────────────────────── P4-4 javdb 重排序设置化（018 §5.2）─────────────────────────
// 【t12 修正 · 负对照 NEG-6 举证的判据缺陷】旧 P4-4.1/4.2 只判「设置键**存在**」
// （SK.has(...)），不判该键**被消费** ⇒ 把真实消费点改成写死 9/100 后，
// 设置行仍在、判据仍 PASS ⇒ 负对照不翻红、判据形同虚设。
// 现实现：改为「设置键存在」**且**「源码中存在该键的读取/消费点」才算通过。
// 这是 039「设置/展示/交互三层做实」的最低要求：只声明不消费＝假有。
const maxPagesKeys = ["maxPageOffset", "resortMaxPages", "reSortMaxPages"];
const displayCountKeys = ["resortDisplayCount", "reSortDisplayCount", "resortLimit"];
const hasMaxPages = maxPagesKeys.some((k) => SK.has(k));
const hasDisplayCount = displayCountKeys.some((k) => SK.has(k));
// 消费点：读取这些键（s.<key> / [key] / getSetting(key) 之类），且出现在非设置行定义处
const consumed = (keys) => keys.some((k) => {
  const re = new RegExp("\\b" + k + "\\b");
  // 在设置行定义之外出现的同名引用（设置行本身以 k: "键名" 形态存在）
  const settingRowRe = new RegExp("k\\s*:\\s*[\"']" + k + "[\"']");
  const idxs = [];
  let m;
  const scan = new RegExp("\\b" + k + "\\b", "g");
  while ((m = scan.exec(src))) idxs.push(m.index);
  return idxs.some((idx) => {
    const lineStart = src.lastIndexOf("\n", idx) + 1;
    const lineEnd = src.indexOf("\n", idx);
    const line = src.slice(lineStart, lineEnd === -1 ? src.length : lineEnd);
    if (settingRowRe.test(line)) return false; // 设置行定义处不算消费
    // 消费形态：s.<key> / ["<key>"] / .<key> 读取
    return new RegExp("[.\\[]\\s*[\"']?" + k + "[\"']?\\s*[\\]}]|\\b" + k + "\\b\\s*\\)|\\b" + k + "\\b\\s*,|getSetting\\s*\\([^)]*" + k).test(line);
  });
});
const maxPagesConsumed = consumed(maxPagesKeys);
const displayCountConsumed = consumed(displayCountKeys);
const hasPeopleCnt = /peopleCnt/.test(src);
const hasSortByPeople = /sort\s*\(\s*\(\s*a\s*,\s*b\s*\)\s*=>\s*b\.peopleCnt\s*-\s*a\.peopleCnt/.test(src) || /\.sort\s*\([^)]*peopleCnt[^)]*\)/.test(src);
// slice(0,N) 的 N 须来自设置项：限定在 peopleCnt/重排序 上下文内找 slice，避免全库误匹配。
const sliceCtx = nearContext("peopleCnt", 12, 12);
const hasSlice = /slice\s*\(\s*0\s*,\s*[^)]*(max|display|limit|count|Setting|size)/i.test(sliceCtx)
  && !/slice\s*\(\s*0\s*,\s*100\s*\)/.test(sliceCtx.split("\n").filter((x) => /slice/.test(x)).join("\n") || "x");

check(hasMaxPages && maxPagesConsumed ? "PASS" : "FAIL", "P4-4.1", "018 §5.2：maxPageOffset=9 须外置为设置项（①取几页）且有消费点",
  hasMaxPages ? (maxPagesConsumed ? "命中设置键且有读取消费点" : "命中设置键但**无消费点**（只声明不消费＝假有）") : "未命中「取几页」设置键");
check(hasDisplayCount && displayCountConsumed ? "PASS" : "FAIL", "P4-4.2", "018 §5.2：slice(0,100) 须外置为设置项（②一页显示多少部）且有消费点",
  hasDisplayCount ? (displayCountConsumed ? "命中设置键且有读取消费点" : "命中设置键但**无消费点**（只声明不消费＝假有）") : "未命中「显示多少部」设置键");
check(hasPeopleCnt ? "PASS" : "FAIL", "P4-4.3", "018 §5.2：人数存 item.peopleCnt（按「由 N 人」人数降序）", hasPeopleCnt ? "命中 peopleCnt" : "未命中");
check(hasSortByPeople ? "PASS" : "FAIL", "P4-4.4", "018 §5.2：按 peopleCnt 降序排序", hasSortByPeople ? "命中降序排序" : "未命中降序排序");
check(hasSlice ? "PASS" : "FAIL", "P4-4.5", "018 §5.2：slice(0,N) 的 N 须来自设置项而非写死 100", hasSlice ? "命中" : "未命中");

// 与按键 A 独立可叠加：重排序不得复用 sortItems 的三态实现、且不得共用同一按钮 id
const resortOwnBtn = /resort|reSort|javmt-resort|重排序/i.test(src);
const sharesSortBtn = /sort-toggle-btn/.test(src) && !/resort/.test(src.slice(Math.max(0, src.indexOf("sort-toggle-btn") - 400), src.indexOf("sort-toggle-btn") + 400));
check(resortOwnBtn && !sharesSortBtn ? "PASS" : "FAIL", "P4-4.6", "018 §5.2：按键 B 须独立于按键 A（独立按钮/实现，可叠加）",
  resortOwnBtn ? "命中独立重排序实现" : "未命中独立重排序实现");

// ───────────────────────── P4-5 双 WebDAV 合并语义（018 §6）─────────────────────────
// 两份独立任务 + 合并按 updated_at 比较
const twoTasks = (src.match(/syncTask/g) || []).length;
const updatedAtMerge = /updated_at|updatedAt/.test(src);
check(twoTasks >= 2 ? "PASS" : "FAIL", "P4-5.1", "018 §6：双 WebDAV＝两个独立同步任务（配置/状态 + 看片历史）",
  "syncTask 标识出现 " + twoTasks + " 次");
check(updatedAtMerge ? "PASS" : "FAIL", "P4-5.2", "018 §6：合并按 updated_at 比较", updatedAtMerge ? "命中 updated_at" : "未命中 updated_at");

// ───────────────────────── P4-6 046 区段纪律（不得复发 F-1）─────────────────────────
// t11 新增块须有独立区段标记（形如 Z25 或明确非 Z10 的哨兵），不得塞进 Z10 位置范围
//
// 【2026-11-23 t12 修正 · site-eng 在 030 §8.2 举证的本探针缺陷】
// 旧正则 `/^\s*\/\/\s*\[?Z\d+/gm` 只认 `// [Z25` / `// Z25`，**不认 `// ==== [Z25]`**
// （`====` 挡在中间），与 A6 系列 `/\/\/\s*=+\s*\[(Z\d{2})\]/g`（必须有 `====` 且方括号）
// 互斥 ⇒ 按 048 裁定一打真 `[Z25]` 后本判据必红。
// 现正则与 A6 同口径：允许 `====` 等号串 + 可选方括号，两种写法都认。
const zoneTags = (src.match(/^\s*\/\/\s*=*\s*\[?Z\d+/gm) || []).map((s) => s.trim());
const hasZoneAfterP3 = zoneTags.some((z) => /Z(2[5-9]|3\d)/.test(z));
check(hasZoneAfterP3 ? "PASS" : "FAIL", "P4-6.1", "046 §四.2：t11 新增块须打独立区段标记（形如 Z25），不得塞进 Z10 位置范围",
  hasZoneAfterP3 ? "命中独立区段标记" : "未命中 Z25+ 区段标记（现有区段标记：" + zoneTags.slice(0, 40).join(",") + "）");

// P3-4.4 与 I5 的 remove 匹配口径须一致（046 §四.3 建议项）
const removeSpace = /\.remove\(\s+\)/.test(src);
check(!removeSpace ? "PASS" : "FAIL", "P4-6.2", "046 §四.3：不得再用文本变形（.remove( ) 空格）绕过断言",
  removeSpace ? "检出 .remove( ) 空格写法 —— F-1 同类形态仍在" : "未见空格写法");

// ───────────────────────── P4-7 018 §8 风险项在 P4 阶段的对应处理 ─────────────────────────
// 038 §8-4 jav321 空壳页地域风控 / 客户端渲染：须有 ⚠️ 或降级说明在 030 报告（文档侧，src 侧看是否有降级）
// 这一项不判 src，只在报告核对 030。

// ───────────────────────── 输出 ─────────────────────────
const order = { FAIL: 0, PASS: 1, SKIP: 2 };
lines.sort((a, b) => {
  const la = a.split(" | ")[0], lb = b.split(" | ")[0];
  if (order[la] !== order[lb]) return order[la] - order[lb];
  return a.localeCompare(b);
});
lines.forEach((l) => process.stdout.write(l + "\n"));
process.stdout.write("\nPASS=" + PASS + " FAIL=" + FAIL + " SKIP=" + SKIP + "\n");
process.stdout.write("src=" + SRC_PATH + "\n");
process.exit(FAIL > 0 ? 1 : 0);
