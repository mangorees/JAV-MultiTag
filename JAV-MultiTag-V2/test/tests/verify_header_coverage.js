#!/usr/bin/env node
/**
 * verify_header_coverage.js —— V2 头部覆盖门（从归档 verify_header_coverage.js 架构无关改造）
 *
 * 验什么：静态文本层面，脚本的 @match/@include 是否覆盖「应支持站点」的代表 URL，
 *         且不被 @exclude 排除。治「功能写了但真 TM 下永不注入」（旧 103 R1 blocker）。
 * 不验：真实 TM 注入行为、DOM 选择器命中、站点可达性（真机另验）。
 *
 * 两组站点：
 *   supported —— V2 当前已声明支持的站点，必须全绿，否则 FAIL。
 *   planned   —— 用户 m02009「全做」拍板、尚未适配的五新站；未命中记为 GAP（明示缺口，
 *                不计 FAIL）；施工补上 @match/@include 后会自动转 OK。
 *   这样门当下可用（已支持站点守得住），又如实钉死五站缺口，不放水也不误报通过。
 *
 * 反向自证 H-5：幽灵域名必须不被命中，防 patternToRegExp 写宽导致 H-3 恒绿。
 *
 * 运行：node tests/verify_header_coverage.js
 *   exit 0 = supported 全绿（GAP 允许存在）；exit 1 = 有 FAIL。
 * 环境变量 JAVMT_SRC 可指向被测副本（负对照）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const SRC = process.env.JAVMT_SRC
  ? path.resolve(process.env.JAVMT_SRC)
  : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const SRC_TEXT = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0, gap = 0;
function ok(n, d) { pass++; console.log("  [PASS] " + n + (d ? "  | " + d : "")); }
function bad(n, a, e, r) { fail++; console.log("  [FAIL] " + n + " | 实际=" + JSON.stringify(a) + " | 期望=" + JSON.stringify(e) + " | " + r); }
function gapOut(n, d) { gap++; console.log("  [GAP ] " + n + " | " + d); }
function check(n, cond, a, e, r, d) { if (cond) ok(n, d); else bad(n, a, e, r); }
function section(t) { console.log("\n== " + t + " =="); }

function headerEntries(kind) {
  const re = new RegExp("^//\\s*@" + kind + "\\s+(\\S+)\\s*$", "gm");
  const out = []; let m;
  while ((m = re.exec(SRC_TEXT)) !== null) out.push(m[1]);
  return out;
}
const MATCHES = headerEntries("match");
const INCLUDES = headerEntries("include");
const EXCLUDES = headerEntries("exclude");
const INCLUSION = MATCHES.concat(INCLUDES);

function patternToRegExp(pat) {
  const body = pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + body + "$");
}
function hits(patterns, url) { return patterns.filter((p) => patternToRegExp(p).test(url)); }

// V2 站点清单。supported=已声明支持（必绿）；planned=用户拍板五站（缺口明示）。
// 批次 3-1（058 §1J.2）：A 组 7 域已补 @match，转为 supported 由本门守住（B 组 missav.com 属后期全功能，不入本门）。
// V2.7.0：v.anxia.com 域名已废弃、用户 m01098 拍板站点整体删除，移出 supported 并转反向断言；
//         avbase.net 用户 m00930 拍板升为样板站，V2.7.0 已加 @match，转入 supported。
const SITES = [
  { id: "javdb",   group: "supported", url: "https://javdb.com/v/abc123" },
  { id: "javbus",  group: "supported", url: "https://www.javbus.com/ABCD-123" },
  { id: "sukebei", group: "supported", url: "https://sukebei.nyaa.si/view/1234567" },
  { id: "javlibrary", group: "supported", url: "https://www.javlibrary.com/cn/vl_newrelease.php?mode=1" },
  { id: "jinjier",    group: "supported", url: "https://jinjier.art/sql/abc" },
  { id: "fc2cmadb",   group: "supported", url: "https://fc2cmadb.com/work/1234567" },
  { id: "manko",      group: "supported", url: "https://manko.fun/v/abc123" },
  { id: "avbase",     group: "supported", url: "https://avbase.net/works/madonna:JUR-961" },
  { id: "onejav",     group: "supported", url: "https://onejav.com/torrent/start667" },
  { id: "sehuatang",  group: "supported", url: "https://sehuatang.net/forum-2-1.html" },
  { id: "u3c3",       group: "supported", url: "https://u3c3.com/?type=2&search=ABP-340" },
  { id: "u9a9",       group: "supported", url: "https://u9a9.com/?type=2&search=ABP-340" },
  { id: "javday",    group: "planned", url: "https://javday.app/videos/URE143/" },
  { id: "jav321",    group: "planned", url: "https://www.jav321.com/video/ajvr00334" },
  { id: "javranking",group: "planned", url: "https://javranking.cc/zh-hans/videos/7523/" },
  { id: "fd2ppv",    group: "planned", url: "https://fd2ppv.cc/articles/12345" },
  { id: "fc2dbNet",  group: "planned", url: "https://fc2db.net/work/12345" }
];

section("0 结构前提");
check("H-0a @match+@include 并集 ≥2", INCLUSION.length >= 2, INCLUSION.length, ">=2", "头部缺失则本门无意义");
check("H-0b @exclude 可解析", Array.isArray(EXCLUDES), EXCLUDES.length, "array", "解析失败视为门坏");
console.log("    @match   = " + JSON.stringify(MATCHES));
console.log("    @include = " + JSON.stringify(INCLUDES));
console.log("    @exclude = " + JSON.stringify(EXCLUDES));

section("1 supported 组逐站覆盖 + 未被排除（必须全绿）");
for (const s of SITES.filter((x) => x.group === "supported")) {
  const hit = hits(INCLUSION, s.url);
  check("H-3." + s.id, hit.length > 0, hit.length ? hit[0] : "无命中 " + s.url, ">=1 条", "已支持站点不被注入=整站失效", s.url);
  const ex = hits(EXCLUDES, s.url);
  check("H-4." + s.id, ex.length === 0, ex.length ? ex : "未被排除", [], "@exclude 意外排除=永不注入");
}

section("2 planned 组（用户拍板五站，未命中记 GAP 不计 FAIL）");
for (const s of SITES.filter((x) => x.group === "planned")) {
  const hit = hits(INCLUSION, s.url);
  if (hit.length > 0) ok("H-P." + s.id, "已覆盖：" + hit[0]);
  else gapOut("H-P." + s.id, "未覆盖 " + s.url + " → 施工补 @match/@include 后自动转 OK");
}

section("3 反向自证（判据不是恒绿）");
const GHOST = "https://this-domain-does-not-exist-105.example/";
check("H-5a 幽灵域名不被命中", hits(INCLUSION, GHOST).length === 0, hits(INCLUSION, GHOST), [], "若幽灵也命中说明 patternToRegExp 写宽、H-3 恒真");
check("H-5b 真站点被命中（对照 H-5a）", hits(INCLUSION, SITES[0].url).length > 0, hits(INCLUSION, SITES[0].url), ">=1 条", "同一函数对真站点必须命中，否则门是坏的");
/* V2.7.0：v.anxia.com 已按用户 m01098 决定整体删除，这里锁死「不许回魂」，
   否则日后误加回 @match 会重演「域名已废弃却仍声明支持」的错误。 */
const ANXIA = "https://v.anxia.com/v/abc123";
check("H-5c 废弃站 v.anxia 不被命中", hits(INCLUSION, ANXIA).length === 0, hits(INCLUSION, ANXIA), [],
  "用户 m01098 拍板删除该站，@match/@include 与轻量站清单都不许再出现");

console.log("\n结果：PASS " + pass + " / FAIL " + fail + " / GAP(待适配) " + gap);
if (gap > 0) console.log("GAP 站点尚未被 @match/@include 覆盖，真 TM 下不会注入——属已知未适配，不冒充通过。");
process.exit(fail > 0 ? 1 : 0);
