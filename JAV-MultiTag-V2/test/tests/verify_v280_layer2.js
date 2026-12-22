/* V2.8.0 层2 专用门（097 §1.3 + 095 行 117-136）：六态挂载四改 2-A / 2-B / 2-C / 2-D。
   用法：node tests\verify_v280_layer2.js
   口径：① 2-B 无状态必须不显示 ⚪（决策 D-1），且 jvMountStateIcon 的空属性短路仍在；
        ② 2-A 轻量站只读快照：一次建 Set、整页复用、按 JV_STATUS_MERGE_ORDER 查表、清场与启动挂点齐全；
        ③ 2-C adapter 自报 codeAnchor + jvInjectCard 扩链 + 兜底落点优先 codeAnchor；
        ④ 2-D L 标记刷新覆盖 .jv-title-link；
        ⑤ 负向：不得改 jvWrapSupCode 的沙箱安全形态、不得给 adapter 增删站点。 */
const fs = require("fs");
const path = require("path");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(label, cond, extra) {
  if (cond) { pass++; console.log("  PASS  " + label); }
  else { fail++; console.log("  FAIL  " + label + (extra ? " :: " + extra : "")); }
}
function sliceBetween(a, b) {
  const i = t.indexOf(a);
  if (i < 0) throw new Error("anchor not found: " + a);
  const j = t.indexOf(b, i + a.length);
  if (j < 0) throw new Error("end anchor not found: " + b);
  return t.slice(i, j);
}
function grab(sig) {
  const i = t.indexOf(sig);
  if (i < 0) throw new Error("not found: " + sig);
  const j = t.indexOf("\n}", i);
  return t.slice(i, j + 2);
}
function countOf(s) { return t.split(s).length - 1; }
/* 3.2.5-test.6 / P-2②（门口径同步变更，理由见 notes/V3.0.0/194-*）：
   六态建集原来内联在 jvBuildStatusSnapshot 体内，A2-3/A2-4 直接把「快照函数体」当切片。
   改为「启动链与首轮 doFilter 共用同一份建集实现」后，建集下沉到 jvCarNumSetsBuild，
   快照只负责调用与发布。若仍只切「jvBuildStatusSnapshot → jvStatusSnapshotGet」，
   断言检查的就不再是「建表口径」，而是「建集被放在哪个函数里」——那是实现位置，不是本条门的语义。
   故把 A2-3/A2-4 的切片扩大到「共用建集 + 快照」整块：断言仍要求六个 Status_* 常量与
   sets[statusKey].add(jvCarCodeKey(item.carNum)); 逐字存在于该块内，一字未放松。 */
function snapshotRegion() {
  return sliceBetween("function jvCarNumSetsBuild(list) {", "function jvStatusSnapshotGet(code) {");
}

/* ============ 一、2-B：无状态不显示 ⚪ ============ */
console.log("=== 一、2-B 无状态不挂白圈 ===");
ok("B2-1 jvStateIcon 无状态返回空串（不再是 ⚪）",
  /function jvStateIcon\(status\) \{ return JV_STATE_ICONS\[status\] \|\| ""; \}/.test(t));
ok("B2-2 源码里已无「返回白圈」的老实现",
  t.indexOf('return JV_STATE_ICONS[status] || "⚪";') < 0);
ok("B2-3 jvMountStateIcon 空属性短路仍在（属性为空一个 DOM 都不建）",
  /const icon = anchor\.getAttribute\("data-jv-state-icon"\) \|\| "";/.test(t) &&
  t.indexOf("if (!icon) return null;") >= 0);
ok("B2-4 六态键仍是 6 个（机制未被改成别的枚举）",
  /const JV_STATE_ICONS = Object\.freeze\(\{ filter: "🚫", noRes: "🔎", hasDown: "📥️", hasWatch: "🎬", favorite: "⭐", waitDown: "⏳" \}\);/.test(t));
ok("B2-5 ⚪ 仍在剥字符清单里（历史脏串仍需剥掉）",
  /JV_STATE_ICON_CHARS = Object\.freeze\(\[[^\]]*"⚪"/.test(t));
ok("B2-6 jvForceDownloadedIcon 拿到状态后会补挂牌子（首次到达不漏挂）",
  sliceBetween("function jvForceDownloadedIcon(anchor) {", "function jvTitleCodeRe(").indexOf("jvMountStateIcon(anchor)") >= 0);

/* 动态：把 jvStateIcon 抽出来求值 */
let stateIcon = null;
try {
  const icoBlock = t.slice(t.indexOf("const JV_STATE_ICONS = Object.freeze("), t.indexOf("/* V2.5.1（用户 m01846"));
  stateIcon = new Function(icoBlock + "\nreturn jvStateIcon;")();
} catch (e) { ok("B2-7 抽块求值成功", false, e.message); }
if (stateIcon) {
  ok("B2-7 有状态仍返回对应图标", stateIcon("hasDown") === "📥️" && stateIcon("filter") === "🚫");
  ok("B2-8 无状态返回空串", stateIcon("") === "" && stateIcon("nope") === "" && stateIcon(undefined) === "");
}

/* ============ 二、2-A：轻量站只读状态快照 ============ */
console.log("=== 二、2-A 只读状态快照 ===");
ok("A2-1 三个函数已定义",
  t.indexOf("function jvBuildStatusSnapshot()") >= 0 &&
  t.indexOf("function jvStatusSnapshotGet(code)") >= 0 &&
  t.indexOf("function jvRefreshGlobalStatus()") >= 0);
ok("A2-2 快照只读，不走深拷贝 getCarList",
  t.indexOf("storageManager.getCarListRO()") >= 0 &&
  sliceBetween("function jvBuildStatusSnapshot()", "function jvStatusSnapshotGet(code)").indexOf("getCarList()") < 0);
ok("A2-3 建表用 Status_* 常量而非字面量字符串",
  ["Status_FILTER", "Status_NO_RES", "Status_FAVORITE", "Status_HAS_DOWN", "Status_HAS_WATCH", "Status_WAIT_DOWN"]
    .every(function (k) { return snapshotRegion().indexOf("sets[" + k + "] = new Set();") >= 0; }));
ok("A2-4 Set 键与 doFilter 同口径（jvCarCodeKey）",
  snapshotRegion().indexOf("sets[statusKey].add(jvCarCodeKey(item.carNum));") >= 0);
ok("A2-5 一次构建整页复用（单飞守卫 + 库代次守卫）",
  /* 批A/A1（2026-12-10）口径变更：快照不再「建过就一直用」，改为按库代次失效重建。
     原来的字面量 /if \(__jvStatusSnapshot \|\| __jvStatusSnapshotBuilding\) return;/
     锁的是旧实现形态；现在要求两条守卫同时存在——
     ① 构建中守卫（单飞，语义不变）：if (__jvStatusSnapshotBuilding) return;
     ② 代次守卫（新鲜判定）：快照存在 **且** __jvStatusSnapshotRev === __jvListRev 才早退。 */
  /if \(__jvStatusSnapshotBuilding\) return;/.test(t) &&
  /if \(__jvStatusSnapshot && __jvStatusSnapshotRev === __jvListRev\) return;/.test(t));
ok("A2-6 查询按 JV_STATUS_MERGE_ORDER 走，不硬写顺序",
  sliceBetween("function jvStatusSnapshotGet(code) {", "function jvRefreshGlobalStatus()").indexOf("JV_STATUS_MERGE_ORDER.length") >= 0);
ok("A2-7 快照在 jvRestoreLinks 里同批清空",
  sliceBetween("function jvRestoreLinks", "return n;\n}").indexOf("__jvStatusSnapshot = null;") >= 0);
/* 启动块里有两次 jvLoadLinkSetting().then（:14476 是刷新入口，:18371 才是开机第一轮），
   故只能在后半段（pluginManager.processCss 之后）里比先后，用 indexOf 全局会误判。 */
const bootAt = t.indexOf("pluginManager.processCss().then();");
const boot = t.slice(bootAt);
ok("A2-8 启动挂点在第一轮 jvRescan 之前",
  bootAt > 0 &&
  boot.indexOf("try { jvBuildStatusSnapshot(); } catch (e) {") > 0 &&
  boot.indexOf("try { jvBuildStatusSnapshot(); } catch (e) {") <
    boot.indexOf("jvLoadLinkSetting().then(() => { if (typeof jvBuildLocalCodeIndex"));
ok("A2-9 两处挂载点都先查 map 再查快照",
  (countOf("(typeof jvStatusSnapshotGet === \"function\" ? jvStatusSnapshotGet(codeStr) : \"\")") === 2));
ok("A2-10 沙箱敏感的 jvWrapSupCode 未引用新符号",
  sliceBetween("function jvWrapSupCode(root, code) {", "function jvTitleLinkInject(").indexOf("jvStatusSnapshotGet") < 0);

/* 动态：jvStatusSnapshotGet 的优先级与查表 */
try {
  const body = grab("function jvStatusSnapshotGet(code) {");
  const order = JSON.parse("[" + /const JV_STATUS_MERGE_ORDER = \[([^\]]*)\];/.exec(t)[1].replace(/'/g, '"') + "]");
  function fakeKey(c) { return String(c == null ? "" : c).trim().toUpperCase(); }
  const sets = {};
  ["filter", "hasWatch", "hasDown", "favorite", "waitDown", "noRes"].forEach(function (k) { sets[k] = new Set(); });
  sets.waitDown.add(fakeKey("AAA-111"));
  sets.hasDown.add(fakeKey("AAA-111"));   // 同一番号多状态：必须取顺序更靠前的 hasDown
  sets.filter.add(fakeKey("BBB-222"));
  const get = new Function("__jvStatusSnapshot", "window", "JV_STATUS_MERGE_ORDER", "jvCarCodeKey",
    body + "\nreturn jvStatusSnapshotGet;")(sets, { __jvStatusSnapshot: sets }, order, fakeKey);
  ok("A2-11 命中返回状态键", get("aaa-111") === "hasDown", "got " + get("aaa-111"));
  ok("A2-12 多状态按合并序取先者", get("AAA-111") === "hasDown");
  ok("A2-13 未命中返回空串", get("CCC-333") === "");
  ok("A2-14 空快照安全返回空串", new Function("__jvStatusSnapshot", "window", "JV_STATUS_MERGE_ORDER", "jvCarCodeKey",
    body + "\nreturn jvStatusSnapshotGet;")(null, {}, order, fakeKey)("AAA-111") === "");
} catch (e) { ok("A2-15 动态求值成功", false, e.message); }

/* ============ 三、2-C：番号落点扩链 ============ */
console.log("=== 三、2-C 番号落点扩链 ===");
["fc2dbNet|.p-3", "javranking|.video-card__code", "fd2ppv|.artist-card .inner h3, .work-card .inner h3", "onejav|h5.title"]
  .forEach(function (pair) {
    const parts = pair.split("|");
    const i = t.indexOf("id: '" + parts[0] + "'");
    const j = t.indexOf("extraPlugins: [", i);
    const seg = t.slice(i, j);
    ok("C2-" + parts[0] + " 声明 codeAnchor", seg.indexOf("codeAnchor: '" + parts[1] + "'") >= 0, seg.slice(0, 80));
  });
/* V3.5.0 批C：fc2cmadb 升为第 9 个 adapter，故 codeAnchor 声明数 4→5、id 数 8→9。
   原契约「没有第五个 codeAnchor」的意图是「2-C 扩链只覆盖已获批的那几个站」，
   新编号同样只允许已获批站点，adapter 数量变化本身不构成回退。 */
ok("C2-5 已获批 adapter 的 codeAnchor 声明为 5 个（V3.5.0 批C 增 fc2cmadb）",
  countOf("codeAnchor: '") === 5);
ok("C2-6 SITE_ADAPTERS 的 id 是 9 个（V3.5.0 批C 增 fc2cmadb）",
  (t.match(/\{ id: '[A-Za-z0-9]+', test: function/g) || []).length === 9,
  String((t.match(/\{ id: '[A-Za-z0-9]+', test: function/g) || []).length));
const inj = sliceBetween("function jvInjectCard(", "function jvDetailLinkEnsure(");
ok("C2-7 jvInjectCard 先算 codeHost", /const codeHost = \(isNewSite && activeAdapter && activeAdapter\.codeAnchor && el\.querySelector\) \? el\.querySelector\(activeAdapter\.codeAnchor\) : null;/.test(inj));
ok("C2-8 查找链为 .video-title → .photo-info → codeHost → host",
  inj.indexOf('el.querySelector(".video-title") || el.querySelector(".photo-info") || codeHost || host') >= 0);
ok("C2-9 兜底落点优先 codeAnchor", inj.indexOf("const fallbackHost = codeHost || host;") >= 0 &&
  inj.indexOf("fallbackHost.appendChild(link)") >= 0);
ok("C2-10 兜底仍出可点番号（胶囊关也守约束 A）",
  inj.indexOf('jvCreateLink(code, status || "", _hostInSiteA)') >= 0);
ok("C2-11 胶囊默认值行未动（B1-3 门字面）",
  inj.indexOf("const wantCapsule = jvCfgTruthy(jvLinkCfg().capsule) || !!force;") >= 0);
ok("C2-12 站点自己的 <a> 内仍只出 span（不产 a 套 a）",
  inj.indexOf("const _hostInSiteA = !!(_hostSiteA && !_hostSiteA.getAttribute(\"data-jv-code\"));") >= 0);
ok("C2-13 新增代码里没有 closest(\".item\")（W-29 反向门）",
  ind_proxy(inj));

function ind_proxy(s) {
  return s.split('closest(".item")').length <= 2;
}

/* ============ 四、2-D：L 标记刷新覆盖标题链接 ============ */
console.log("=== 四、2-D L 标记刷新 ===");
const ref = grab("function jvRefreshLocalIcons() {");
ok("D2-1 选择器同时含 .jv-link 与 .jv-title-link",
  ref.indexOf('document.querySelectorAll(".jv-link[data-jv-code], .jv-title-link[data-jv-code]")') >= 0);
ok("D2-2 先删旧 L 再重建（幂等，不会重复追加）",
  ref.indexOf('a.querySelector("span.jv-local-icon")') >= 0 && ref.indexOf("a.appendChild(s4)") >= 0);

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
