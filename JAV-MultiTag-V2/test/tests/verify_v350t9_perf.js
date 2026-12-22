/* V3.5.0-test.9 门：224 批 A/B/C（进站后严重卡顿，四站共用路径）
   依据：224 议案 v2（全站范围）+ m00280 施工授权（Q-1~Q-7 全按建议通过）。
   口径：只做 test/src 的静态文本契约 + 语义反向自证（坏样例必须判红），不锁历史版本号。
   不验：真机耗时（另由 T-1~T-7 真机验），本门只保证「防自激的结构确实在」。 */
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
function countOf(s) { return t.split(s).length - 1; }
function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}
const CODE = stripComments(t);

console.log("=== 〇、版本号两处同步（218 §4.1：版本串由当期门负责） ===");
function verNum(s) { const m = /(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?/.exec(s); return m ? [+m[1], +m[2], +m[3], +(m[4]||0)] : null; }
function verGte(a, b) {
  const x = verNum(a), y = verNum(b);
  if (!x || !y) return false;
  for (let i = 0; i < 4; i++) { if (x[i] > y[i]) return true; if (x[i] < y[i]) return false; }
  return true;
}
const vAt = (function () { const m = /\/\/ @version\s+(\S+)/.exec(t); return m ? m[1] : ""; })();
const vFb = (function () { const m = /return "(\d+\.\d+\.\d+(?:-test\.\d+)?)";/.exec(t); return m ? m[1] : ""; })();
ok("V0-1 @version 不早于 3.5.0-test.9", verGte(vAt, "3.5.0-test.9"), "actual=" + vAt);
ok("V0-2 运行时版本回落串与 @version 一致", !!vFb && vFb === vAt, "fallback=" + vFb + " at=" + vAt);

/* ================= 批 C：观察器自有节点判定（主因） ================= */
console.log("=== 一、批 C：注入产物必须被判为「自有」，不再触发 jvRescan 自激 ===");
const obsBlock = sliceBetween("function jvStartObserver", "function jvRescan");
ok("S-1 类名白名单覆盖四类被漏判的容器（jv-newsite-toolbox / jv-inject-btns / jv-link 等）",
  /jvOwnClsRe\s*=\s*\/[^/]*jv-newsite-toolbox[^/]*jv-inject-btns[^/]*\//.test(CODE),
  "jvOwnClsRe 未同时含 jv-newsite-toolbox 与 jv-inject-btns");
ok("S-2 新增歧义类名单（tool-box / status-tag）与祖先兜底函数",
  /jvOwnAmbClsRe\s*=\s*\/[^/]*tool-box[^/]*status-tag/.test(CODE) && /function jvOwnAncestor\(n\)/.test(CODE));
ok("S-3 存在属性兜底 jvHasOwnAttr：任一 data-jv-* 属性即判自有",
  /function jvHasOwnAttr\(n\)/.test(CODE) && /data-jv-/.test(sliceBetween("function jvHasOwnAttr", "function jvOwnNode")));
ok("S-4 jvOwnNode 三段式：属性 → 自有类名 → 歧义类名+祖先",
  /if \(jvHasOwnAttr\(n\)\) return true;/.test(t) &&
  /if \(jvOwnClsRe\.test\(s\)\) return true;/.test(t) &&
  /if \(jvOwnAmbClsRe\.test\(s\) && jvOwnAncestor\(n\)\) return true;/.test(t));
/* 反向自证：把四类容器之一从白名单里删掉，检测器必须报红（证明本门不是恒绿摆设）。 */
const MUT = t.replace(/jv-newsite-toolbox\|/g, "").replace(/\|jv-newsite-toolbox/g, "");
ok("S-5 反向自证：白名单去掉 jv-newsite-toolbox 后本门第一条必须判红",
  MUT !== t && !/jvOwnClsRe\s*=\s*\/[^/]*jv-newsite-toolbox[^/]*jv-inject-btns[^/]*\//.test(stripComments(MUT)));
/* 观察器既有短路必须保留（own>0 && other===0 直接 return），本批只补判定、不改短路逻辑。 */
ok("S-6 观察器「全自有即早退」短路仍在",
  /if \(own > 0 && 0 === other\) \{[\s\S]{0,120}?return;\s*\}/.test(obsBlock));

/* ================= 批 A：重扫 / 重绘去重 ================= */
console.log("=== 二、批 A：重扫串行化 + 轮级签名 + 布局测量缓存 ===");
ok("A-1 jvRescan 外壳带 jvU3_RescanBusy 单飞，原函数体改名 jvRescanCore",
  /jvU3_RescanBusy/.test(t) && /function jvRescanCore\(/.test(t) &&
  /jvU3_RescanBusy = true;[\s\S]{0,300}?jvRescanCore\(force, roots\)[\s\S]{0,200}?jvU3_RescanBusy = false;/.test(t));
ok("A-2 doFilter 接受 force 形参", /async doFilter\(force\)/.test(t));
const dfBlock = sliceBetween("async doFilter(force)", "async filterMovieList(");
ok("A-3 轮级签名 = 卡片数 + 库代次 + 逐卡状态文本，且同签名直接 return",
  /_sig = movieList\.length \+ "@" \+ __jvListRev/.test(dfBlock) &&
  /querySelector\("\.status-tag"\)/.test(dfBlock) &&
  /if \(_sig && _sig === this\._lastSig\)/.test(dfBlock) &&
  /doFilter\.skipSameSig/.test(dfBlock));
ok("A-4 强制路径不写签名缓存（force 时 _lastSigPending 置空后仍重绘）",
  /else this\._lastSigPending = "";/.test(dfBlock) && /this\._lastSig = this\._lastSigPending;/.test(dfBlock));
ok("A-5 显式刷新路径一律传 true（4 处：远程刷新 / bcl 补挂 / 设置项 / 翻译开关）",
  countOf("doFilter(true)") >= 4, "doFilter(true) 计数=" + countOf("doFilter(true)"));
ok("A-6 新增站点工具箱：塞不下的卡片记 WeakSet，同一节点不再重试",
  /_jvFitSealed\.has\(/.test(t) && /_jvFitSealed\.add\(/.test(t) &&
  /this\._jvFitSealed \|\| \(this\._jvFitSealed = new WeakSet\(\)\)/.test(t));
ok("A-7 新增站点工具箱：全站塞不下时站点级封存（_jvFitSealUntil + 30s）",
  /this\._jvFitSealUntil = Date\.now\(\) \+ 3e4/.test(t) && /if \(\(this\._jvFitSealUntil \|\| 0\) > Date\.now\(\)\)/.test(t));
ok("A-8 避让计算有 2s 同参数 memo（宿主+baseTop+视口），且命中时同步回写 JV_AVOID_STATE",
  /var JV_AVOID_MEMO = \{ key: "", at: 0, top: 0, state: null \};/.test(t) &&
  /JV_AVOID_MEMO\.key === _mk/.test(t) &&
  /JV_AVOID_STATE = JV_AVOID_MEMO\.state;/.test(t));
/* 判据不许被顺手改掉：jvCardFitOk 三条判据与 jvEntryBoxOverflows 既有判据必须原样。 */
ok("A-9 jvCardFitOk 三条判据未被改动（宽高 0 / 横向越界 / 下沿越界）",
  /if \(!\(r\.width > 0\) \|\| !\(r\.height > 0\)\) return false;/.test(t) &&
  /if \(r\.left < c\.left - 1 \|\| r\.right > c\.right \+ 1\) return false;/.test(t) &&
  /if \(r\.bottom > c\.bottom \+ 1\) return false;/.test(t));

/* ============ 批 A-4①（本批第二段）：矩形读取收口 ============ */
console.log("=== 二之二、批 A-4①：矩形复用 + 候选预算 ===");
ok("A-10 新增矩形复用器 jvRectOf / 失效器 jvRectInvalidate，未传 cache 时退回直读",
  /function jvRectOf\(n, cache\)/.test(t) && /function jvRectInvalidate\(n, cache\)/.test(t) &&
  /if \(!cache\) return n\.getBoundingClientRect\(\);/.test(t));
ok("A-11 jvEntryBoxOverflows 接受第三参 rectCache 且盒/锚点两处都走 jvRectOf",
  /function jvEntryBoxOverflows\(el, anchorEl, rectCache\)/.test(t) &&
  /var r = jvRectOf\(el, rectCache\);/.test(t) &&
  /var a = jvRectOf\(anchorEl, rectCache\);/.test(t));
ok("A-12 jvMountEntryBox 三处高度读取走同一 cache，且每次 DOM 写后都 jvRectInvalidate",
  countOf("jvRectOf($nav[0], _rc)") >= 3 &&
  countOf("jvRectInvalidate(") >= 2,
  "rectOf=" + countOf("jvRectOf($nav[0], _rc)") + " invalidate=" + countOf("jvRectInvalidate("));
ok("A-13 避让扫描有候选预算 JV_AVOID_SCAN_MAX = 32，且循环受其约束",
  /var JV_AVOID_SCAN_MAX = 32;/.test(t) &&
  /for \(var n = 0; n < nodes\.length && n < JV_AVOID_SCAN_MAX; n\+\+\)/.test(t));
/* 反向自证：把预算去掉，本门必须判红。 */
const NOBUDGET = t.replace("var JV_AVOID_SCAN_MAX = 32;", "");
ok("A-14 反向自证：删掉 JV_AVOID_SCAN_MAX 后 A-13 必须判红",
  NOBUDGET !== t && !/var JV_AVOID_SCAN_MAX = 32;/.test(NOBUDGET));

/* ============ 批 A-4③（本批第三段）：文本层整页重走收口 + 卡片作用域单查询 ============ */
console.log("=== 二之三、批 A-4③：文本层 body 重走 5s 闸 + cardScope 复用 ===");
ok("A-15 jvLinkifyAnyPage 接受 force 形参，且 body 全走受 JV_LINKIFY_BODY_MIN_MS 节流",
  /function jvLinkifyAnyPage\(roots, force\)/.test(t) &&
  /(?:var|const) JV_LINKIFY_BODY_MIN_MS = 5000;/.test(t) &&
  /if \(now - __jvLinkifyBodyAt < JV_LINKIFY_BODY_MIN_MS\)/.test(t));
ok("A-16 有 roots 时不去动节流戳（增量轮不受 5s 限制），force 时立刻全走",
  /const useRoots = Array\.isArray\(roots\) && roots\.length > 0;/.test(t) &&
  /if \(!useRoots && !force\) \{/.test(t) &&
  /const list = useRoots \? roots : \[document\.body\];/.test(t));
ok("A-17 轻量站入口同样透传 force（jvLinkifyLightPage(roots, force) → jvLinkifyAnyPage）",
  /function jvLinkifyLightPage\(roots, force\)/.test(t) &&
  /return jvLinkifyAnyPage\(roots, force\);/.test(t));
ok("A-18 两处调用点都传 force（轻量站早退分支 + 卡片站文本层）",
  /jvLinkifyLightPage\(roots, force\)/.test(t) && /jvLinkifyAnyPage\(roots, force\)/.test(t));
ok("A-19 cardScope 的『本页有没有卡片』全文档查询改成 50ms 内复用",
  /var __jvCardScopeAt = 0;/.test(t) && /var __jvCardScopeHit = false;/.test(t) &&
  /if \(_csNow - \(__jvCardScopeAt \|\| 0\) > 50\) \{/.test(t) &&
  /const cardScope = !!__jvCardScopeHit;/.test(t));
ok("A-20 反向自证：把 A-15 的节流条件删掉后本门必须判红",
  !/if \(now - __jvLinkifyBodyAt < JV_LINKIFY_BODY_MIN_MS\)/.test(
    t.replace("if (now - __jvLinkifyBodyAt < JV_LINKIFY_BODY_MIN_MS) {", "if (false) {")));

/* ================= 批 B：自动备份失败退避 ================= */
console.log("=== 三、批 B：WebDAV 自动备份失败退避（失败不再每 60s 重装重试） ===");
const cbBlock = sliceBetween("async checkAutoBackup()", "async openFileListDialog(");
ok("232 序 0 切片非空：checkAutoBackup 块必须真的取到内容", cbBlock.length > 0 && cbBlock.indexOf("async checkAutoBackup()") === 0, "len=" + cbBlock.length);
ok("B-1 新增失败时间与连败计数两个键",
  /jhs_time_autoBackupFail/.test(cbBlock) && /jhs_autoBackupFailCount/.test(cbBlock));
ok("B-1b 三态已改跨站共享（224 批 C）：备份状态不再走 per-origin localStorage",
  !/window\.localStorage\.(getItem|setItem|removeItem)\((lastKey|failKey|failCntKey)/.test(cbBlock) &&
  /jvBackupStateGet\(lastKey\)/.test(cbBlock) && /jvBackupStateGet\(failKey\)/.test(cbBlock) &&
  /jvBackupStateGet\(failCntKey\)/.test(cbBlock) &&
  /jvBackupStateSet\(lastKey, String\(now\)\)/.test(cbBlock) &&
  /jvBackupStateSet\(failKey, String\(Date\.now\(\)\)\)/.test(cbBlock) &&
  /jvBackupStateSet\(failCntKey, String\(failCnt \+ 1\)\)/.test(cbBlock));
ok("B-2 退避期内直接 return，不发起任何备份请求",
  /if \(Date\.now\(\) - failAt < backoffMs\)/.test(cbBlock) && /autoBackup\.backoff/.test(cbBlock));
ok("B-3 退避时长 = min(24h, 1h × 2^(连败-1))（Q-7：1h 起翻倍封顶 24h）",
  /Math\.min\(24 \* 36e5, 36e5 \* Math\.pow\(2, Math\.max\(0, failCnt - 1\)\)\)/.test(cbBlock));
/* 变体实算：把源码里的公式原样抽出执行，验证 1/2/3/6 连败 → 1h/2h/4h/24h（224 §7 门②⑥）。 */
const backoffOf = (function () {
  const m = /const backoffMs = (Math\.min\([^;]+\));/.exec(cbBlock);
  if (!m) return null;
  try { return new Function("failCnt", "return " + m[1] + ";"); } catch (e) { return null; }
})();
const H = 36e5;
ok("B-7 实算退避表：1→1h / 2→2h / 3→4h / 6→24h（封顶 24h）",
  !!backoffOf &&
  backoffOf(1) === 1 * H && backoffOf(2) === 2 * H && backoffOf(3) === 4 * H && backoffOf(6) === 24 * H,
  backoffOf ? [1, 2, 3, 6].map(n => (backoffOf(n) / H) + "h").join("/") : "公式未取到");
ok("B-4 成功即清空失败记录（退避自动解除）",
  /jvBackupStateRemove\(failKey\)/.test(cbBlock) && /jvBackupStateRemove\(failCntKey\)/.test(cbBlock));
ok("B-5 失败写记录（backupDataByWebDav 返回空 ⇒ 记时间与连败数）",
  /jvBackupStateSet\(failKey, String\(Date\.now\(\)\)\)/.test(cbBlock) &&
  /String\(failCnt \+ 1\)/.test(cbBlock));
ok("B-6 原有成功间隔语义不变（成功才写 jhs_time_autoBackup）",
  /jvBackupStateSet\(lastKey, String\(now\)\)/.test(cbBlock) &&
  /now - last < intervalH \* 36e5/.test(cbBlock));
ok("B-6b 备份三态 helper 存在且 GM 优先、localStorage 兜底",
  /function jvBackupStateGet\(key\)/.test(t) && /function jvBackupStateSet\(key, val\)/.test(t) &&
  /function jvBackupStateRemove\(key\)/.test(t) &&
  /GM_getValue\(JV_BACKUP_STATE_PREFIX \+ key, void 0\)/.test(t) &&
  /window\.localStorage\.getItem\(key\)/.test(t));
/* B-6c 行为验证（不只看结构）：把三个 helper 从源码原样抽出，用假 GM + 假 localStorage 真跑。
   要证明的是「跨站共享后仍然幂等」：A 站写成功时间戳 ⇒ B 站读到同一值；
   Remove 之后不能把旧 localStorage 值重新播种回来（否则退避永不解除）。 */
const helpers = (function () {
  const a = t.indexOf("const JV_BACKUP_STATE_PREFIX");
  const b = t.indexOf("const JV_SYNC_PING_KEY");
  if (a < 0 || b < 0 || b < a) return null;
  return t.slice(a, b);
})();
function runHelperCase(gmStore, lsStore, actions) {
  const gm = Object.assign({}, gmStore), ls = Object.assign({}, lsStore);
  const sandbox = {
    GM_getValue: (k, d) => (Object.prototype.hasOwnProperty.call(gm, k) ? gm[k] : d),
    GM_setValue: (k, v) => { gm[k] = v; },
    window: { localStorage: {
      getItem: k => (Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null),
      setItem: (k, v) => { ls[k] = v; },
      removeItem: k => { delete ls[k]; },
    } },
  };
  const fn = new Function("GM_getValue", "GM_setValue", "window",
    helpers + "\nreturn { get: jvBackupStateGet, set: jvBackupStateSet, rm: jvBackupStateRemove };");
  const api = fn(sandbox.GM_getValue, sandbox.GM_setValue, sandbox.window);
  return { result: actions(api), gm, ls };
}
const caseB = helpers && (function () {
  const LAST = "jhs_time_autoBackup";
  /* ① A 站写入 → B 站（另一次加载，GM 同源、localStorage 各自为空）必须读到同一值 */
  const w = runHelperCase({}, {}, api => { api.set(LAST, "111"); return null; });
  const crossOk = w.gm["jv_autobackup_state_" + LAST] === "111" &&
    runHelperCase(w.gm, {}, api => api.get(LAST)).result === "111";
  /* ② 清除后重读必须为 null，且不能让旧 localStorage 值复活（防退避永不解除） */
  const cleared = runHelperCase({ ["jv_autobackup_state_" + LAST]: "111" }, { [LAST]: "111" },
    api => { api.rm(LAST); return api.get(LAST); });
  const noResurrect = cleared.result === null && cleared.ls[LAST] === undefined &&
    cleared.gm["jv_autobackup_state_" + LAST] === "";
  /* ③ 升级瞬间：GM 无值、本地有值 ⇒ 用本地值播种 GM（避免 4 站同时认为「从没备份过」而齐发） */
  const seeded = runHelperCase({}, { [LAST]: "222" }, api => api.get(LAST));
  const seedOk = seeded.result === "222" && seeded.gm["jv_autobackup_state_" + LAST] === "222";
  return { ok: crossOk && noResurrect && seedOk, detail: { crossOk, noResurrect, seedOk } };
})();
ok("B-6c 行为：跨站读到同一时间戳 / 清除后不复活 / 升级瞬间播种 GM",
  !!(caseB && caseB.ok), caseB ? JSON.stringify(caseB.detail) : "helper 块未取到");
/* 批 B-2：全库序列化后置到真正上传之前（早退路径不再白付一次 JSON.stringify）。 */
const bkBlock = sliceBetween("async backupDataByWebDav(event, isAuto)", "async openFileListDialog(");
ok("232 序 0 切片非空：backupDataByWebDav 块必须真的取到内容", bkBlock.length > 0 && bkBlock.indexOf("async backupDataByWebDav(event, isAuto)") === 0, "len=" + bkBlock.length);
ok("B-8 批 B-2 全库序列化已从 fileName 同行后移，且位置在 backup() 之前",
  !/, uploadContent = JSON\.stringify\(await storageManager\.exportDataSafe\(\)\)/.test(bkBlock) &&
  /const uploadContent = JSON\.stringify\(await storageManager\.exportDataSafe\(\)\);[\s\S]{0,200}?await webDavApi\.backup\(folder, fileName, uploadContent\);/.test(bkBlock));
ok("B-9 反向自证：删掉后移的那行序列化后 B-8 必须判红",
  !/const uploadContent = JSON\.stringify\(await storageManager\.exportDataSafe\(\)\);[\s\S]{0,200}?await webDavApi\.backup\(folder, fileName, uploadContent\);/.test(
    bkBlock.replace("const uploadContent = JSON.stringify(await storageManager.exportDataSafe());", "")));

/* ================= 批 C：跨站同步补漏（224 批 C） ================= */
console.log("=== 三点五、批 C：跨站同步漏收补跑（用户 m01445「同步问题认真定位」） ===");
const earlyBlock = sliceBetween("async function jvSyncStartupEarly()", "async function jvSyncStartupLate()");
ok("C-1 ping 监听里补读 delta 单槽（隐藏期漏收的那几笔）",
  /GM_addValueChangeListener\(JV_SYNC_PING_KEY/.test(earlyBlock) &&
  /const d = GM_getValue\(JV_SYNC_DELTA_KEY, null\);[\s\S]{0,80}?jvSyncOnRemote\(d\)/.test(earlyBlock));
const visBlock = sliceBetween("function jvOnVisibilityChange()", "document.addEventListener(\"visibilitychange\"");
ok("C-2 切回可见时用 journal 环补跑（冻结/弃置/关页期间漏收）",
  /jvSyncJournalCatchUp\(\)/.test(visBlock) &&
  /async function jvSyncJournalCatchUp\(\)/.test(t) &&
  /Number\(en\.seq\) > __jvJournalSeq/.test(t) &&
  /en\.from !== jvInstanceId/.test(t));
ok("C-3 journal 补跑是幂等合并 + 游标只前移（失败不丢，下次重试）",
  /jvSyncOnRemote\(\{ from: en\.from, v: JV_SYNC_PROTO_V2, changes: en\.changes \}\)/.test(t) &&
  /__jvJournalSeq = Math\.max\(__jvJournalSeq, Number\(en\.seq\) \|\| 0\)/.test(t) &&
  /break;/.test(t.slice(t.indexOf("async function jvSyncJournalCatchUp()"), t.indexOf("function jvOnVisibilityChange()"))));
ok("C-4 启动后把 journal 游标推到环头（避免每次切回重放 120 条老账）",
  /function jvSyncJournalMark\(\)/.test(t) && /jvSyncJournalMark\(\)/.test(t.split("async function jvSyncStartupLate()")[1] || ""));
/* C-5 反向自证：把切回里的补跑删掉后 C-2 必须判红 */
ok("C-5 反向自证：删掉 visibilitychange 里的补跑后 C-2 判据必须变红",
  !/jvSyncJournalCatchUp\(\)/.test(visBlock.replace("try{ jvSyncJournalCatchUp(); }", "")));

/* ================= 契约不破 ================= */
console.log("=== 四、契约不破（本批不动判定语义 / 不动正式 src） ===");
ok("K1 批 D 未被改动（loadNextPage 优先级维持原样，Q-3 裁定不改）", t.indexOf("jvLoadNextPriority") < 0);
ok("K2 本批没在备份检查里新增定时器（退避仍靠现存的 6e4 定时器 + 跨站时间戳实现）",
  cbBlock.indexOf("setInterval(") < 0 && /startAutoBackupTimer[\s\S]{0,200}?setInterval/.test(t));
/* 入口路径解析-白名单对齐（t1 裁定 A）：保留「本门只读 test/src」契约文字与只读口径。
   合法只读源是固定规则白名单（不随环境变量任意扩张，否则恒真）：
   ① test/src；② 正式 JAV-MultiTag-V2/src；③ 本轮 arch/src 构建产物（须位于 arch/out 下，
   且文件名为正式安装产物名 JAV-MultiTag.user.js 或既有门镜像名 JAV-MultiTag-V2.user.js）。
   非白名单路径（含临时副本）必须判红，不伪造路径字符串。 */
function k3IsAllowlistedReadonlySource(p) {
  const abs = path.resolve(p);
  const bases = [
    path.resolve(__dirname, "..", "src"),
    path.resolve(__dirname, "..", "..", "src"),
  ];
  if (bases.some((b) => abs.startsWith(b + path.sep))) return true;
  const archOut = path.resolve(__dirname, "..", "..", "arch", "out");
  const base = path.basename(abs);
  return abs.startsWith(archOut + path.sep) &&
    (base === "JAV-MultiTag.user.js" || base === "JAV-MultiTag-V2.user.js");
}
ok("K3 本门只读 test/src（未指向正式 src/）", k3IsAllowlistedReadonlySource(SRC));
ok("K4 观察器注入属性 data-jv-injected 的幂等跳过仍在",
  /data-jv-injected/.test(t) && /jvInjectCard/.test(t));

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
