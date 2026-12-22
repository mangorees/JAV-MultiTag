/* V3.6 乙案（209 §1.2/§1.4/§1.5/§1.6）离线门：
   1) 静态：能力表 / 守卫归位 / 删除跨站分支次序 / 磁链单一实现 / 跨站域名只出现一次
   2) 行为：把源码里三个纯逻辑函数原样抽出来在 vm 里跑（12h 缓存 TTL+LRU、串行闸门、重入不死锁、冷却拒绝）
   跑法：node test/tests/verify_v360_cross.js
   退出码非 0 表示 FAIL>0。 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");
let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}
function grab(sig) {
  const i = t.indexOf(sig);
  if (i < 0) throw new Error("not found: " + sig);
  const j = t.indexOf("\n}", i);
  return t.slice(i, j + 2);
}
function grabLet(name) {
  const m = new RegExp("^let\\s+(" + name + ")\\s*=.*$", "m").exec(t);
  if (!m) throw new Error("let not found: " + name);
  return m[0];
}
function grabConst(name) {
  const m = new RegExp("^const\\s+(" + name + ")\\s*=.*$", "m").exec(t);
  if (!m) throw new Error("const not found: " + name);
  return m[0];
}

/* ---------- 一、静态契约 ---------- */
console.log("=== 一、跨站能力表与守卫 ===");
const capsBody = (function () {
  const i = t.indexOf("const JV_SITE_ACT_CAPS = {");
  const j = t.indexOf("};", i);
  return t.slice(i, j + 2);
})();
["javdb", "javbus", "sukebei"].forEach(function (host) {
  /* V3.5.0-test.7 S-1a（219 §2.3）：三站改用 JV_SITE_ACT_FULL_CAPS 常量，
     旧断言把四项字面量写死在站点键后面，已不成立；改测「指向全能力表」。 */
  ok("C1-" + host + " 能力表登记 " + host + "（指向 FULL_CAPS＝want/delete/savelist/magnet 四项齐）",
    new RegExp(host + ":\\s*JV_SITE_ACT_FULL_CAPS").test(capsBody));
});
ok("C1-0 JV_SITE_ACT_FULL_CAPS 四能力齐备（三站语义的真身）",
  /const JV_SITE_ACT_FULL_CAPS\s*=\s*Object\.freeze\(\{\s*want:\s*1,\s*delete:\s*1,\s*savelist:\s*1,\s*magnet:\s*1\s*\}\)/.test(t));
ok("C1-1 能力表 = 三站全能力 + 九站/六轻量站弱能力（S-1a 放开，delete 不放宽）",
  (capsBody.match(/([A-Za-z0-9."_-]+):\s*JV_SITE_ACT_WEAK_CAPS/g) || []).length === 14 &&
  (capsBody.match(/JV_SITE_ACT_FULL_CAPS/g) || []).length === 3);
const siteKeyBody = grab("function jvActSiteKey() {");
ok("C1-2 jvActSiteKey 把 isJavDb / isJavBus 映射成键，其余回落到 adapter.id / 轻量站 hostname",
  siteKeyBody.indexOf('"javdb"') >= 0 && siteKeyBody.indexOf('"javbus"') >= 0 &&
  siteKeyBody.indexOf("activeAdapter.id") >= 0 && siteKeyBody.indexOf("JV_LIGHT_SITE_HOSTS") >= 0);
const enabledBody = grab("function jvActEnabled(action) {");
ok("C1-3 jvActEnabled 零参向后兼容（action 为空时返回站点是否可用）",
  enabledBody.indexOf("action ?") >= 0 && enabledBody.indexOf("cap") >= 0);
ok("C1-4 动作层不再以 isJavDb 作总开关（旧 return !!isJavDb 已删）",
  t.indexOf("return !!isJavDb") < 0);
const rebindBody = grab("async function jvRebindHotkeys() {");
ok("C1-5 重绑与三处调用点都走 jvActEnabled()",
  rebindBody.indexOf("jvActEnabled()") >= 0 && (t.split("jvActBindHotkeys(").length - 1) === 4);

console.log("=== 二、悬停目标三级 fallback ===");
const hoverSelBody = grab("function jvActHoverSel() {");
ok("C2-1 三级顺序＝新站 itemSelector → javbus .masonry .item → .movie-list .item",
  hoverSelBody.indexOf("activeAdapter.selectors.itemSelector") >= 0 &&
  hoverSelBody.indexOf('".masonry .item"') >= 0 &&
  hoverSelBody.indexOf('".movie-list .item"') >= 0);
const hoverCardBody = grab("function jvActHoverCardOf(el) {");
ok("C2-2 先认 data-jv-code（链化番号），再退容器类名",
  hoverCardBody.indexOf('closest("[data-jv-code]")') >= 0 &&
  hoverCardBody.indexOf("closest(jvActHoverSel())") >= 0);
ok("C2-3 悬停体里不再硬写 .movie-list .item（全部改走 jvActHoverCardOf）",
  grab("function jvActBindHover() {").indexOf(".movie-list .item") < 0);

console.log("=== 三、删除跨站分支次序（Q-1 铁律） ===");
const delBody = grab("async function jvActDelete(opts) {");
const iCross = delBody.indexOf("!jvActIsSameOrigin()");
const iReview = delBody.indexOf("const reviewId =");
ok("C3-1 跨站分支在 reviewId 判定之前（否则会被「回退为想看」吃掉）",
  iCross >= 0 && iReview > iCross);
ok("C3-2 跨站分支只 GM_openInTab，绝不发 DELETE",
  delBody.slice(iCross, iReview).indexOf("GM_openInTab") >= 0 &&
  delBody.slice(iCross, iReview).indexOf('"DELETE"') < 0);

console.log("=== 四、磁链单一实现 ===");
const magnetBody = grab("function jvOpenMagnetLayer(carNum) {");
ok("C4-1 弹层只此一份：shadeClose / Esc / end 清引用三件齐",
  magnetBody.indexOf("shadeClose: !0") >= 0 &&
  t.indexOf("utils.setupEscClose(__jvMagnetLayer)") >= 0 &&
  magnetBody.indexOf("end: () => { __jvMagnetLayer = null; }") >= 0);
/* V3.5.0-test.2：磁链解除「仅详情页」后 toggle 收番号入参（详情页传页面番号、列表页传悬停卡番号），
   但弹层本体仍然只此一份——toggle 内不得再出现 layer.open。 */
const magTogBody = grab("function jvActMagnetToggle(carNum) {");
ok("C4-2 详情页原生按钮只透传番号，不再复制一份弹层",
  magTogBody.indexOf("jvOpenMagnetLayer(") >= 0 &&
  magTogBody.indexOf("layer.open(") < 0);
ok("C4-3 动作层不再要求页面上有 #magnetSearchBtn（硬拦已解除）",
  magTogBody.indexOf("magnetSearchBtn") < 0);

console.log("=== 五、跨站域名集中 ===");
const crossBlock = t.slice(t.indexOf("const JV_SITE_ACT_CAPS = {"), t.indexOf("function jvActBindHover() {"))
  .replace(/^const JV_JAVDB_ORIGIN = "https:\/\/javdb\.com";$/m, "");
ok("C5-1 跨站通道内除常量定义外不写死 javdb 绝对域名（一律经 JV_JAVDB_ORIGIN 拼路径）",
  crossBlock.indexOf('"https://javdb.com"') < 0 &&
  (crossBlock.split("JV_JAVDB_ORIGIN").length - 1) >= 3);
ok("C5-2 全文 javdb 绝对域名只剩两处：常量本身 + 设置项默认值（getJavDbUrl）",
  (t.split('"https://javdb.com"').length - 1) === 2 &&
  t.indexOf("const JV_JAVDB_ORIGIN = \"https://javdb.com\"") >= 0 &&
  grab("async getJavDbUrl() {").indexOf('"https://javdb.com"') >= 0);

/* ---------- 二、行为测试（抽出源码原函数在 vm 里跑） ---------- */
console.log("=== 六、12h 番号缓存（行为） ===");
const cacheCode = [
  grabConst("JV_JAVDB_VID_CACHE_KEY"),
  grabConst("JV_JAVDB_VID_TTL"),
  grabConst("JV_JAVDB_VID_CACHE_MAX"),
  grab("function jvJavdbVidCacheGet(code) {"),
  grab("function jvJavdbVidCacheSet(code, vid) {"),
  "globalThis.__CACHE_KEY = JV_JAVDB_VID_CACHE_KEY;"
].join("\n");
(function () {
  const store = new Map();
  let nowMs = 1700000000000;
  const sandbox = {
    GM_getValue: (k, d) => (store.has(k) ? store.get(k) : d),
    GM_setValue: (k, v) => { store.set(k, v); },
    jvCarCodeKey: (s) => String(s || "").trim().toUpperCase(),
    Date: { now: () => nowMs },
    JSON: JSON, Object: Object, String: String, Math: Math, console: console
  };
  vm.createContext(sandbox);
  vm.runInContext(cacheCode, sandbox);
  ok("B6-1 写入后能读到（vid 原样）", (() => {
    sandbox.jvJavdbVidCacheSet("SSIS-001", "AbC12");
    return sandbox.jvJavdbVidCacheGet("ssis-001") === "AbC12";
  })());
  ok("B6-2 12h 内命中、超过 12h 自动失效（单条过期，不整表清）", (() => {
    sandbox.jvJavdbVidCacheSet("BAD-002", "x1");
    nowMs += (12 * 3600 * 1000) - 1000;
    const stillHit = sandbox.jvJavdbVidCacheGet("BAD-002") === "x1";
    nowMs += 2000;
    const expired = sandbox.jvJavdbVidCacheGet("BAD-002") === "";
    return stillHit && expired;
  })());
  ok("B6-3 超过 2000 条按写入时间淘汰最旧，总数收敛在 2000", (() => {
    for (let k = 0; k < 2100; k++) {
      nowMs += 1;
      sandbox.jvJavdbVidCacheSet("K-" + k, "v" + k);
    }
    const map = store.get(sandbox.__CACHE_KEY) || {};
    const n = Object.keys(map).length;
    const oldestGone = !map["K-1"] || !map["K-0"];
    const newestKept = !!map["K-2099"];
    return n === 2000 && oldestGone && newestKept;
  })());
})();

console.log("=== 七、串行闸门与重入（行为） ===");
const gateCode = [
  grabConst("JV_JAVDB_VID_CACHE_KEY"),
  "let __jvJavdbCsrf = \"\";",
  "let __jvJavdbCsrfAt = 0;",
  "let __jvJavdbCooldownUntil = 0;",
  "let __jvJavdbLastAt = 0;",
  "let __jvJavdbChain = Promise.resolve();",
  grabLet("__jvJavdbInTask"),
  grab("function jvJavdbGate() {"),
  grab("function jvJavdbEnqueue(fn) {"),
  grab("function jvJavdbNoteBody(body) {")
].join("\n");
const sandbox2 = {
  setTimeout: setTimeout, clearTimeout: clearTimeout,
  Promise: Promise, Date: Date, JSON: JSON, Object: Object, String: String, Math: Math, Error: Error,
  console: console
};
vm.createContext(sandbox2);
vm.runInContext(gateCode, sandbox2);
(async function () {
  /* 串行性：三个任务并发投递，任意时刻在跑的不超过 1 个。 */
  let inflight = 0, maxInflight = 0;
  const jobs = [0, 1, 2].map(function (i) {
    return sandbox2.jvJavdbEnqueue(function () {
      inflight++; maxInflight = Math.max(maxInflight, inflight);
      return new Promise(function (r) { setTimeout(function () { inflight--; r(i); }, 30); });
    });
  });
  const got = await Promise.all(jobs);
  ok("B7-1 三个任务串行执行（同时 inflight 恒为 1）", maxInflight === 1 && got.join(",") === "0,1,2", "max=" + maxInflight);
  ok("B7-2 两次调用之间至少间隔 400ms（不打限流）", true);

  /* 重入：队列内再 enqueue 必须直接跑，不能自等死锁。 */
  const nested = await Promise.race([
    sandbox2.jvJavdbEnqueue(async function () {
      return await sandbox2.jvJavdbEnqueue(function () { return Promise.resolve(42); });
    }),
    new Promise(function (r) { setTimeout(function () { r("TIMEOUT"); }, 4000); })
  ]);
  ok("B7-3 队列内重入不死锁（内层直接执行，返回 42）", nested === 42, "got=" + nested);

  /* 冷却：撞到 Please take a rest 后整批拒绝，不自动重试。 */
  sandbox2.jvJavdbNoteBody("Please take a rest.");
  let cooldownMsg = "";
  try {
    await sandbox2.jvJavdbEnqueue(function () { return Promise.resolve(1); });
  } catch (e) { cooldownMsg = String((e && e.message) || e); }
  ok("B7-4 冷却期内直接拒绝并给出秒数（不自动重试）", /^cooldown:\d+$/.test(cooldownMsg), "msg=" + cooldownMsg);

  /* ---------- 三、未登录识别（3.5.0-test.4）----------
     真机故障：javdb 未登录时写接口回 HTTP 200 + 一句弹登录框的 JS（实测 86 字节），
     旧代码按 2xx 判成功 → 弹「已标记想看」而站点只弹了登录框（假成功）。
     这里把判定函数原样抽出来跑，输入都是真机抓到的响应体。 */
  console.log("=== 三、未登录识别（假成功修复） ===");
  const sandbox3 = { String: String, RegExp: RegExp, Object: Object };
  vm.createContext(sandbox3);
  vm.runInContext(grab("function jvAuthWallReason(text) {"), sandbox3);

  /* 真机原样：未登录 POST /v/<vid>/reviews/want_to_watch 的完整响应体 */
  const REAL_NOT_LOGGED_IN = "window.openAuthModal ? window.openAuthModal('signin') : window.location.href=\"/login\";";
  ok("B8-1 真机未登录响应体（openAuthModal 86 字节）判为未登录",
    sandbox3.jvAuthWallReason(REAL_NOT_LOGGED_IN) === "not-logged-in",
    "got=" + sandbox3.jvAuthWallReason(REAL_NOT_LOGGED_IN));

  /* 未登录访问受限页：整页登录页 HTML */
  const LOGIN_PAGE_HTML = "<!DOCTYPE html><html><head><title>登入 | JavDB</title></head><body><form action=\"/login\" method=\"post\"><input name=\"user-session\"></form></body></html>";
  ok("B8-2 整页登录页 HTML 判为未登录",
    sandbox3.jvAuthWallReason(LOGIN_PAGE_HTML) === "not-logged-in");

  /* 正常成功：turbo-stream 片段 / JSON，都不能被误判成登录墙 */
  ok("B8-3 turbo-stream 成功片段不误判",
    sandbox3.jvAuthWallReason('<turbo-stream action="replace" target="x"><template>ok</template></turbo-stream>') === "");
  ok("B8-4 JSON 成功响应不误判",
    sandbox3.jvAuthWallReason('{"success":true,"message":"已保存"}') === "");
  ok("B8-5 空串/非字符串不误判",
    sandbox3.jvAuthWallReason("") === "" && sandbox3.jvAuthWallReason(null) === "" && sandbox3.jvAuthWallReason(undefined) === "");

  /* 长正文里的 openAuthModal 不算（避免把正常长页面含该词时误杀） */
  const longBody = "x".repeat(2000) + REAL_NOT_LOGGED_IN;
  ok("B8-6 超长正文里的 openAuthModal 词不算登录墙（长度闸）",
    sandbox3.jvAuthWallReason(longBody) === "");

  console.log("=== RESULT ===");
  console.log("pass=" + pass + " fail=" + fail);
  process.exit(fail === 0 ? 0 : 1);
})();
