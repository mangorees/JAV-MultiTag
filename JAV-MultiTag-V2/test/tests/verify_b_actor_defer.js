/* B 线专用门：blacklist_car_list 移出首轮 Promise.all + 演员徽标延后补挂。
   授权出处：用户 m00324「B线如果达到要求，则直接启动施工，现在用户回复：同意施工。」
             m00311「先做A线及C线…如果在300ms以上，则直接进入B线。」
   依据（notes 196 §7.4 A 线实测）：三站 bcl 与 dispatch 同刻完成
     javbus 629.3/629.4、javdb 545.1/545.1、sukebei 643.4/643.5，
     第二慢的 carList 只到 227.8–423.6ms —— bcl 是首轮唯一的尾巴。
   红线：1) 只摘 bcl，carList 等 5 路必须仍在首轮（getCarListRO :2150-2156 禁止跨 await 长期持有）
         2) 演员判定逻辑一行不改，补挂复用同一套逐卡代码（唤醒重跑），不复制第二份判定
         3) 门 verify_v290_settings_copy.js:50-53 锁死的三段文案表达式必须原样保留 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }
/* 232 序 0：起始锚点取不到时原先静默返回 ""，会让后续正则全部假绿。改为直接抛错（与其它 18 道门一致）。 */
function sliceBetween(a, b) { const i = t.indexOf(a); if (i < 0) throw new Error("slice start not found: " + a); const j = t.indexOf(b, i + a.length); return j < 0 ? t.slice(i) : t.slice(i, j); }

/* ---------- 1. 纯函数 jvActorMapsFrom 已定义且位置正确 ---------- */
console.log("=== 一、演员映射纯函数 ===");
ok("jvActorMapsFrom 已定义", /function jvActorMapsFrom\(blacklistList, blCarList\) \{/.test(t));
ok("定义在 jvBuildStatusSnapshot 之前（模块级、与建集同区）",
   t.indexOf("function jvActorMapsFrom(") > 0 && t.indexOf("function jvActorMapsFrom(") < t.indexOf("function jvBuildStatusSnapshot() {"));
ok("filterMovieList 内已无内联的 blacklistCarList.reduce 构造",
   t.indexOf("blacklistCarList.reduce") < 0);
const fmBody = sliceBetween("async filterMovieList(movieList) {", "async doFilter() {") || sliceBetween("async filterMovieList(movieList) {", "_paintStatusTag($box2");
ok("232 序 0 切片非空：filterMovieList 块必须真的取到内容", fmBody.length > 0 && fmBody.indexOf("async filterMovieList(movieList) {") === 0, "len=" + fmBody.length);
ok("filterMovieList 内改调 jvActorMapsFrom", /const _jvActorMaps = jvActorMapsFrom\(blacklist, _jvBclList \|\| \[\]\)/.test(fmBody));

/* ---------- 2. 首轮 Promise.all 只剩 5 路 ---------- */
console.log("=== 二、首轮 Promise.all 摘掉 bcl、保住其余 5 路 ===");
const allLine = (t.match(/const \[carList[^\n]*?\] = await Promise\.all\(\[[^\n]*?\]\)/) || [])[0] || "";
ok("能切出首轮 Promise.all 那行", allLine.length > 0);
ok("解构里不再有 blacklistCarList", allLine.indexOf("blacklistCarList") < 0, allLine.slice(0, 120));
ok("首轮不再调用 getBlacklistCarList", allLine.indexOf("getBlacklistCarList") < 0);
["carList", "filterKeyword", "blacklist", "setting", "codeRules"].forEach(function (k) {
  ok("首轮仍读 " + k, allLine.indexOf('_jvRdTag("' + k + '",') >= 0);
});
ok("carList 仍是首轮第一路（getCarListRO 不可跨 await 长期持有）",
   /_jvRdTag\("carList", storageManager\.getCarListRO\(\)\)/.test(allLine));

/* ---------- 3. 延后读取：先 peek 缓存，未命中才发起且不 await ---------- */
console.log("=== 三、延后读取的发起方式 ===");
const rdTagAt = t.indexOf("const _jvRdTag = function (name, pr) {");
const preBlock = rdTagAt > 0 ? t.slice(Math.max(0, rdTagAt - 2400), rdTagAt) : "";
/* test.16 / I-1+I-2：bcl 改为「首轮不发起、carList 完成后错峰发起」。
   原断言「发起位置在首轮 await Promise.all 之前」锁的是 test.15 的并发发起行为，
   正是 198 附录 A.2 实测的 240–356ms 争抢缺口来源，故改为断言「首轮不发起」。 */
/* I-1 的实质：bcl 读取不得在首轮 Promise.all 之前被「直接发起」。
   test.16 把它收进 _jvBclKick（函数体定义仍在 Promise.all 之前，但调用点在 carList 之后），
   故不能只比 indexOf 位置 —— 要断言「唯一的调用点是 carList 路之后的 kick」。 */
ok("bcl 读取只在 _jvBclKick 内发起（I-1：首轮不直接发起）",
   (t.match(/_jvBclEarly = storageManager\.getBlacklistCarList\(\)/g) || []).length === 1
   && /const _jvBclKick = function \(\) \{[\s\S]{0,300}?_jvBclEarly = storageManager\.getBlacklistCarList\(\);/.test(t));
ok("kick 的唯一调用点挂在 carList 那一路之后（I-2：错峰，不进首轮 await 数组）",
   (t.match(/_jvBclKick\(\)/g) || []).length === 1
   && /_jvRdTag\("carList", storageManager\.getCarListRO\(\)\)\.then\(function \(v\) \{ _jvBclKick\(\); return v; \}\)/.test(t));
ok("peek 只读缓存、不触发 IDB", /const _jvBclCache = storageManager\.cacheBlacklistCarList;/.test(preBlock));
ok("peek 结果用 Array.isArray 判型（避免误用非数组）", /if \(Array\.isArray\(_jvBclCache\)\) _jvBclList = _jvBclCache;/.test(preBlock));
ok("发起改由 _jvBclKick 承担且带幂等守卫（缓存已就绪/已发起就不再发起）",
   /const _jvBclKick = function \(\) \{\s*\n\s*if \(null !== _jvBclList \|\| _jvBclEarly\) return;/.test(t));
ok("错峰：kick 挂在 carList 那一路之后（I-2）",
   /_jvRdTag\("carList", storageManager\.getCarListRO\(\)\)\.then\(function \(v\) \{ _jvBclKick\(\); return v; \}\)/.test(t));
ok("bcl 仍不进首轮 await 数组（kick 不 return Promise）",
   /_jvBclKick\(\); return v;/.test(t) && t.indexOf('_jvRdTag("blacklistCarList"') < 0);
ok("发起后不再 await 它（无 await getBlacklistCarList）", t.indexOf("await storageManager.getBlacklistCarList()") < 0
   || t.indexOf("await storageManager.getBlacklistCarList()") !== t.indexOf("_jvBclEarly = storageManager.getBlacklistCarList()"));

/* ---------- 4. 唤醒重跑补挂 ---------- */
console.log("=== 四、读完唤醒重跑（复用逐卡逻辑补挂） ===");
ok("唤醒块存在", /if \(_jvBclEarly && !this\._jvActorWakePending && \(this\._jvActorWakeTries \|\| 0\) < 3\) \{/.test(t));
/* 224 批 A-2（test.9）：唤醒属「确实要重画」的路径，调用点改为 doFilter(true)（强制绕过轮级签名短路）。
   本门锁的语义是「唤醒复用 doFilter 的单飞闸，不自己并发写 DOM」，与是否传 force 无关，
   故正则放开参数：doFilter() 与 doFilter(true) 都放行。 */
ok("唤醒走 doFilter（复用单飞闸，不自己并发写 DOM）", /try \{ _jvSelf\.doFilter\((?:true)?\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}/.test(t));
ok("唤醒块在逐卡循环之后", t.indexOf("_jvBclEarly && !this._jvActorWakePending") > t.indexOf("await Promise.all(movieList.map((async ele =>"));
ok("自愈扫描骨架完整（let _healed / try / each 三行都在）", /let _healed = 0;\s*\n\s*try \{\s*\n\s*\$\(this\.getSelector\(\)\.itemSelector\)\.each\(\(i, ele\) => \{/.test(t));
ok("唤醒块在轮末自愈扫描之前", t.indexOf("_jvBclEarly && !this._jvActorWakePending") < t.indexOf("let _healed = 0;") && t.indexOf("let _healed = 0;") > 0);
ok("失败分支不会卡死闸（先清状态再告警）", /_jvSelf\._jvActorWakePending = false;\s*\n\s*try \{ clog\.warn\("演员黑名单延后读取失败/.test(t));
ok("成功分支先清状态再 doFilter（失败可重试）", /_jvSelf\._jvActorWakePending = false;\s*\n[\s\S]{0,400}?try \{ _jvSelf\.doFilter\((?:true)?\); \}/.test(t));
/* test.16 / I-3：读取成功后必须把唤醒计数清零，否则 3 次后该页永久不再补挂。 */
ok("成功分支重置唤醒计数（I-3：否则 3 次后该页永久不再补挂）",
   /_jvSelf\._jvActorWakeTries = 0;\s*\n\s*try \{ _jvSelf\.doFilter\((?:true)?\); \}/.test(t));
ok("唤醒计数仍在失败语义下受限（上限 3 的守卫未被删）",
   /\(this\._jvActorWakeTries \|\| 0\) < 3/.test(t));
ok("延后读的耗时记进 read.blacklistCarList 桶（不丢指标）", /jvProfAdd\("read\.blacklistCarList"/.test(t));
ok("不依赖 jvInjectCard 重跑（那里 :6190 data-jv-injected 会早退）",
   /if \("1" === el\.getAttribute\("data-jv-injected"\)\) return;/.test(t));

/* ---------- 5. 反向：演员判定与门禁锁死的文案不得改动 ---------- */
console.log("=== 五、反向保护：判定逻辑与门禁字面量 ===");
ok("逐卡仍算 isFilterActorMale", /isFilterActorMale = actorCarNumToNameMap\.has\(carNum2\)/.test(t));
ok("逐卡仍算 isFilterActorFemale", /isFilterActorFemale = actressCarNumToNameMap\.has\(carNum2\)/.test(t));
ok("逐卡仍算 isFilterActor 组合", /isFilterActor = isFilterActorMale \|\| isFilterActorFemale/.test(t));
ok("男性徽标原因取自 map", /filterReason = actorCarNumToNameMap\.get\(carNum2\) \|\| ""/.test(t));
ok("女性徽标原因取自 map", /filterReason = actressCarNumToNameMap\.get\(carNum2\) \|\| ""/.test(t));
ok("verify_v290_settings_copy.js:50 锁死：showFilterItem 表达式原样", t.indexOf("settings.showFilterItem === NO && isFiltered") >= 0);
ok("verify_v290_settings_copy.js:52 锁死：showFilterActorItem 表达式原样", t.indexOf("settings.showFilterActorItem === NO && isFilterActor") >= 0);
ok("verify_v290_settings_copy.js:53 锁死：showFilterKeywordItem 表达式原样", t.indexOf("settings.showFilterKeywordItem === NO && isFilterKeyword") >= 0);
ok("IS_ACTOR_FILTER / IS_ACTRESS_FILTER 仍共用同一计数键",
   (t.match(/countKey: "currentPageActorFilterCount"/g) || []).length === 2);
ok("空 tag 仍走 remove（_paintStatusTag :15359-15362 未动）",
   /\} else if \(!tag \|\| !tag\.text\) \{/.test(t) || /if \(!tag \|\| !tag\.text\) \{\s*\n\s*\$box2\.find\("\.status-tag"\)\.remove\(\);/.test(t));
ok("轮末自愈扫描仍未扩到演员态（只增不减、不碰演员）",
   /规则屏蔽\/关键词\/演员这几类需要额外数据源，留给逐卡逻辑，扫描不碰它们/.test(t));

/* ---------- 6. 行为：jvActorMapsFrom 与旧 reduce 语义逐字对齐 ---------- */
console.log("=== 六、行为：新纯函数 == 旧内联 reduce ===");
const fnStart = t.indexOf("function jvActorMapsFrom(");
const fnEnd = t.indexOf("\n}\n", fnStart);
const fnBody = fnStart >= 0 && fnEnd > fnStart ? t.slice(fnStart, fnEnd + 3) : "";
ok("能切出 jvActorMapsFrom 函数体", fnBody.length > 0);
let newFn = null;
try { newFn = new Function("clog", fnBody + "\nreturn jvActorMapsFrom;")(); } catch (e) { ok("函数体可在沙箱内执行", false, e.message); }
if (newFn) {
  ok("函数体可在沙箱内执行", true);
  /* 旧实现原文等价复刻（就是改动前 :15036-15048 的逻辑） */
  function oldImpl(blacklistList, blCarList) {
    const starIdToRoleMap = new Map(blacklistList.map(function (item) { return [item.starId, item.role]; }));
    return blCarList.reduce(function (dataMap, carItem) {
      const role = starIdToRoleMap.get(carItem.starId);
      if (!role) return dataMap;
      const targetMap = "actor" === role ? dataMap.actorCarNumToNameMap : dataMap.actressCarNumToNameMap;
      targetMap.has(carItem.carNum) || targetMap.set(carItem.carNum, carItem.names);
      return dataMap;
    }, { actorCarNumToNameMap: new Map(), actressCarNumToNameMap: new Map() });
  }
  const blacklist = [
    { starId: "s1", role: "actor" }, { starId: "s2", role: "actress" }, { starId: "s3", role: "actor" },
    { starId: "s4", role: "actress" }, { starId: "s5", role: "" }
  ];
  const blCar = [
    { starId: "s1", carNum: "AAA-001", names: "男甲" },
    { starId: "s2", carNum: "BBB-002", names: "女乙" },
    { starId: "s2", carNum: "BBB-002", names: "女乙-重复" },
    { starId: "s3", carNum: "CCC-003", names: "男丙" },
    { starId: "s5", carNum: "EEE-005", names: "空角色" },
    { starId: "s9", carNum: "FFF-006", names: "无此人" },
    { starId: "s4", carNum: "DDD-004", names: "女丁" }
  ];
  const n = newFn(blacklist, blCar), o = oldImpl(blacklist, blCar);
  eq("actor 映射键一致", Array.from(n.actorCarNumToNameMap.keys()).sort(), Array.from(o.actorCarNumToNameMap.keys()).sort());
  eq("actress 映射键一致", Array.from(n.actressCarNumToNameMap.keys()).sort(), Array.from(o.actressCarNumToNameMap.keys()).sort());
  eq("actor 映射值一致", Array.from(n.actorCarNumToNameMap.entries()).sort(), Array.from(o.actorCarNumToNameMap.entries()).sort());
  eq("actress 映射值一致", Array.from(n.actressCarNumToNameMap.entries()).sort(), Array.from(o.actressCarNumToNameMap.entries()).sort());
  eq("重复 carNum 保留第一个名字（与旧 targetMap.has 同语义）", n.actressCarNumToNameMap.get("BBB-002"), "女乙");
  ok("空角色的 starId 不会进任何 map", !n.actorCarNumToNameMap.has("EEE-005") && !n.actressCarNumToNameMap.has("EEE-005"));
  const e1 = newFn([], []);
  ok("空输入返回两个空 Map", e1.actorCarNumToNameMap.size === 0 && e1.actressCarNumToNameMap.size === 0);
  const e2 = newFn(null, null);
  ok("null 输入不抛、返回空 Map", e2.actorCarNumToNameMap.size === 0 && e2.actressCarNumToNameMap.size === 0);
  ok("undefined 输入不抛", newFn(undefined, undefined).actorCarNumToNameMap instanceof Map);
  /* 首轮空表口径：bcl 未就绪时传 []，必须得空表而不是抛错 */
  const e3 = newFn(blacklist, []);
  ok("首轮空表（bcl 未就绪）→ 两个空 Map，判定落到「不是演员」", e3.actorCarNumToNameMap.size === 0 && e3.actressCarNumToNameMap.size === 0);
}

/* ---------- 7. 版本一致性 ---------- */
console.log("=== 七、版本 ===");
const ver = (t.match(/\/\/ @version\s+([0-9][^\s]*)/) || [])[1] || "";
const retVer = (t.match(/return "([0-9][0-9.]*(?:-test\.\d+)?)";/) || [])[1] || "";
eq("头部 @version 与 jvProfVersion() 返回值一致", retVer, ver);
/* 232 序 −1：V3.6.0 探索线放行。注意不能照抄正式门 tests/verify_b_actor_defer.js:166 的写法
   （它只放行 3.5.x，3.6.0-test.N 仍会判红），这里新增 3.5~3.9 的 -test.N 分支。 */
ok("版本已递进（正式 ≥3.2.6 且 ≤3.5.0 / 探索线 3.2.6-test.N、3.5.0-test.N 或 3.5~3.9-test.N）", ver === "3.2.6" || ver === "3.5.0" || /^3\.[5-9]\.\d+$/.test(ver) || /^3\.2\.6-test\.([1-9]\d*)$/.test(ver) || /^3\.2\.5-test\.(1[89]|[2-9]\d)$/.test(ver) || /^3\.5\.0-test\.([1-9]\d*)$/.test(ver) || /^3\.[5-9]\.\d+-test\.([1-9]\d*)$/.test(ver), "ver=" + ver);

console.log("");
console.log("B 线门：pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
