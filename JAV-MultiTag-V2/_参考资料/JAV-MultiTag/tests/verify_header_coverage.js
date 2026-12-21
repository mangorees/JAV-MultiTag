#!/usr/bin/env node
/**
 * verify_header_coverage.js —— 头部覆盖门：`@match`/`@include` 必须覆盖每个已注册适配器的域名
 *
 * ⚠️ 能力边界（先读这段，再看断言）
 *   验的是：**静态文本层面**，每个已注册适配器所认的域名，能否被至少一条 `@match`/`@include`
 *           命中，且不被任何 `@exclude` 排除。
 *   不验的是：
 *     · 真实 Tampermonkey 的注入行为（TM 的 @match 语义由浏览器实现，本门只是同构近似：
 *       把 `*` 当 `.*`、整串锚定；TM 对 `@match` 的 scheme/host 有额外限制，本门不模拟）
 *     · 适配器 `match()` 运行期返回值的正确性（那是 verify_phase2_adapters.js 的 G5 组）
 *     · 站点可访问性、DOM 选择器命中（t27/t39 的门管）
 *     · 头部 `@exclude` 的**业务**正确性（比如「forum 该不该排」），本门只验它没意外排除已注册站
 *   为什么必须有这道门：103 报告 R1 blocker —— 四站适配器写好了、注册了、门禁 81/0/0 全绿，
 *   但六条 @match 全只覆盖 javdb+javbus 家族，真 TM 下**永不注入**。没有任何一道现有门验这件事。
 *
 * 断言组：
 *   H-0 结构前提：头部条目数与预期一致、已注册适配器数 ≥2
 *   H-1 表与源码一致：脚本内 ADAPTERS 每条登记的 evidence 字面量必须真的出现在该适配器工厂的
 *       match() 实现块里（防「表写的是甲、源码认的是乙」）
 *   H-2 注册↔表双向：每个 registerSiteAdapter(...) 的 id 都在表里，且表里每条都确实被注册
 *   H-3 逐站覆盖（核心）：每个适配器的代表 URL 必须被 ≥1 条 @match/@include 命中
 *   H-4 逐站未被排除：同一 URL 不得被任何 @exclude 命中
 *   H-5 反向自证：故意构造一条不存在的域名，确认 H-3 的判据会判红（防「恒绿」）
 *
 * 运行：node tests/verify_header_coverage.js
 *   返回码 0 = 全 PASS；1 = 至少一条 FAIL。
 * 环境变量：JAVMT_SRC=<绝对路径> 指向被检 src 副本（负对照用）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const SRC = process.env.JAVMT_SRC
    ? path.resolve(process.env.JAVMT_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

// ---- 断言累加器 -------------------------------------------------------------
let pass = 0, fail = 0;
function ok(n, d) { pass++; console.log("  [PASS] " + n + (d ? "  | " + d : "")); }
function bad(n, a, e, r) { fail++; console.log("  [FAIL] " + n + " | 实际=" + JSON.stringify(a) + " | 期望=" + JSON.stringify(e) + " | " + r); }
function check(n, cond, a, e, r, d) { if (cond) ok(n, d); else bad(n, a, e, r); }
function section(t) { console.log("\n== " + t + " =="); }

// ---- 1. 解析头部 ------------------------------------------------------------
function headerEntries(kind) {
    const re = new RegExp("^//\\s*@" + kind + "\\s+(\\S+)\\s*$", "gm");
    const out = [];
    let m;
    while ((m = re.exec(SRC_TEXT)) !== null) out.push(m[1]);
    return out;
}
const MATCHES = headerEntries("match");
const INCLUDES = headerEntries("include");
const EXCLUDES = headerEntries("exclude");
const GRANTS = headerEntries("grant");
const INCLUSION = MATCHES.concat(INCLUDES);

/** TM match/include 模式 → 正则（`*` 当 `.*`，整串锚定；本门只用它做静态近似） */
function patternToRegExp(pat) {
    const body = pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    return new RegExp("^" + body + "$");
}
function hits(patterns, url) {
    return patterns.filter((p) => patternToRegExp(p).test(url));
}

// ---- 2. 适配器表（硬编码 + 出处，不从源码反推；靠 H-1/H-2 与源码对账）-------
// evidence：该适配器 match() 里决定「认得这个站」的那个字面量。H-1 会核它真在该工厂里。
const ADAPTERS = [
    { id: "javdb", factory: "createJavdbAdapter", url: "https://javdb.com/v/abc123", evidence: '"javdb"', why: "src match: indexOf(\"javdb\") !== -1" },
    { id: "javbus", factory: "createJavbusAdapter", url: "https://www.javbus.com/ABCD-123", evidence: '"javbus"', why: "src match: indexOf(\"javbus\")" },
    { id: "onejav", factory: "createOnejavAdapter", url: "https://onejav.com/actress/1", evidence: '"onejav"', why: "src match: indexOf(\"onejav\")" },
    { id: "avbase", factory: "createAvbaseAdapter", url: "https://www.avbase.net/actresses/xyz", evidence: '"avbase"', why: "src match: indexOf(\"avbase\")" },
    { id: "fc2db", factory: "createFc2dbAdapter", url: "https://fc2db.com/product/1", evidence: "fc2db\\.com", why: "src match: /^https?:\\/\\/(?:www\\.)?fc2db\\.com(?:\\/|$)/" },
    { id: "fc2cmadb", factory: "createFc2cmadbAdapter", url: "https://fc2cmadb.com/items/1", evidence: '"fc2cmadb.com"', why: "src match: indexOf(\"fc2cmadb.com\")" },
    // P4 扩展五站（t11 / 013 / 018 §3）。evidence 与 url 均取本仓 src match 字面量与真实可达页面形态。
    { id: "javday", factory: "createJavdayAdapter", url: "https://javday.app/videos/URE143/", evidence: '"javday"', why: "src match: indexOf(\"javday\")" },
    { id: "jav321", factory: "createJav321Adapter", url: "https://www.jav321.com/video/ajvr00334", evidence: '"jav321"', why: "src match: indexOf(\"jav321\")" },
    { id: "javranking", factory: "createJavrankingAdapter", url: "https://javranking.cc/zh-hans/videos/7523/", evidence: '"javranking"', why: "src match: indexOf(\"javranking\")" },
    { id: "fd2ppv", factory: "createFd2ppvAdapter", url: "https://fd2ppv.cc/articles/12345", evidence: '"fd2ppv"', why: "src match: indexOf(\"fd2ppv\")" },
    { id: "fc2dbNet", factory: "createFc2dbNetAdapter", url: "https://fc2db.net/work/12345", evidence: '"fc2db.net"', why: "src match: indexOf(\"fc2db.net\")" }
];

/** 取某工厂函数体（到下一个顶层 `function ` 或文件尾） */
function factoryBody(name) {
    const start = SRC_TEXT.indexOf("function " + name + "(");
    if (start < 0) return null;
    const rest = SRC_TEXT.slice(start + 1);
    const nextFn = rest.search(/\n\s{6}function [A-Za-z_$]/);
    return nextFn < 0 ? SRC_TEXT.slice(start) : SRC_TEXT.slice(start, start + 1 + nextFn);
}

section("0 结构前提");
check("H-0a 头部 @match 条数 ≥2", MATCHES.length >= 2, MATCHES.length, ">=2", "头部缺失则本门无意义");
check("H-0b 头部 @match+@include 并集 ≥2", INCLUSION.length >= 2, INCLUSION.length, ">=2", "同上");
check("H-0c @exclude 条数 ≥0 且可解析", Array.isArray(EXCLUDES), EXCLUDES.length, "array", "解析失败视为门坏");
console.log("    @match  = " + JSON.stringify(MATCHES));
console.log("    @include= " + JSON.stringify(INCLUDES));
console.log("    @exclude= " + JSON.stringify(EXCLUDES));
console.log("    @grant  = " + JSON.stringify(GRANTS));

// 已注册适配器（按注册顺序）
const REG_RE = /registerSiteAdapter\(\s*(\w+)\s*\(\s*\)\s*\)/g;
const registered = [];
let rm;
while ((rm = REG_RE.exec(SRC_TEXT)) !== null) registered.push(rm[1]);

section("1 表 ↔ 源码一致（evidence 必须真在该工厂里）");
for (const a of ADAPTERS) {
    const body = factoryBody(a.factory);
    if (!body) { bad("H-1." + a.id, "工厂函数未找到（" + a.factory + "）", "存在", "表登记的工厂名必须能在 src 找到"); continue; }
    // match() 块：从 "match: function" 起 800 字符内
    const mi = body.indexOf("match: function");
    const matchBlock = mi < 0 ? "" : body.slice(mi, mi + 800);
    const evOk = matchBlock.indexOf(a.evidence) !== -1;
    check("H-1." + a.id, evOk, evOk ? a.evidence : "match() 块内未出现 " + a.evidence,
        a.evidence, "表说它认这个站，源码 match() 里必须真有这个判据（否则表是编的）", a.why);
}

section("2 注册 ↔ 表 双向对账");
check("H-2a 已注册适配器数 ≥2", registered.length >= 2, registered, ">=2", "注册表为空则无从检查");
const regIds = registered.map((f) => f.replace(/^create/, "").replace(/Adapter$/, "").toLowerCase());
for (const a of ADAPTERS) {
    const expectedFactory = a.factory;
    const hit = registered.indexOf(expectedFactory) !== -1;
    check("H-2b." + a.id, hit, hit ? expectedFactory : "未注册（注册表=" + JSON.stringify(registered) + "）",
        expectedFactory, "表里的适配器必须在 bootstrap 里真的 registerSiteAdapter");
}
const tableFactories = ADAPTERS.map((a) => a.factory);
const unlisted = registered.filter((f) => tableFactories.indexOf(f) === -1);
check("H-2c 注册表无未登记适配器", unlisted.length === 0, unlisted, [],
    "新增适配器必须同步登记本表（否则新站是否被头部覆盖没人验）");

section("3 逐站覆盖（核心断言）");
for (const a of ADAPTERS) {
    const hit = hits(INCLUSION, a.url);
    check("H-3." + a.id, hit.length > 0,
        hit.length > 0 ? hit[0] : "无任何 @match/@include 命中 " + a.url,
        "≥1 条命中", "103 R1 blocker：适配器写了但脚本不会在该站注入 —— 真 TM 下整站失效", "样本 " + a.url);
}

section("4 逐站未被 @exclude 意外排除");
for (const a of ADAPTERS) {
    const ex = hits(EXCLUDES, a.url);
    check("H-4." + a.id, ex.length === 0,
        ex.length === 0 ? "未被排除" : ex,
        [], "@exclude 把这些站排掉了 → 同样永不注入");
}

section("5 反向自证（判据不是恒绿）");
const GHOST = "https://this-domain-does-not-exist-105.example/";
check("H-5a 幽灵域名不被任何 @match/@include 命中", hits(INCLUSION, GHOST).length === 0,
    hits(INCLUSION, GHOST), [], "若幽灵域名也被命中，说明 patternToRegExp 写宽了、H-3 恒真");
check("H-5b 代表性 URL 确实被命中（对照 H-5a）", hits(INCLUSION, ADAPTERS[0].url).length > 0,
    hits(INCLUSION, ADAPTERS[0].url), "≥1 条", "同一函数对真站点必须命中，否则门是坏的");

// ---- 汇总 -------------------------------------------------------------------
console.log("\n结果：PASS " + pass + " / FAIL " + fail);
if (fail > 0) {
    console.log("失败清单（每条都是「某站适配器在真 TM 下不会注入」）：");
    console.log("  → 修法：在头部补 `// @match https://<该站域名>/*`，或扩已有 @include；");
    console.log("  → 禁止的修法：删掉该站 registerSiteAdapter(...) 或改本门的 ADAPTERS 表来让它绿。");
}
process.exit(fail > 0 ? 1 : 0);
