// 跨站同步 + 连击 综合验证：符号计数 + D3 配对 + 合并逻辑单测
const fs = require("fs");
const path = require("path");
const P = path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const s = fs.readFileSync(P, "utf8");
let pass = 0, fail = 0;
function ck(cond, label, detail) {
  if (cond) { pass++; console.log("  PASS " + label + (detail ? " | " + detail : "")); }
  else { fail++; console.log("  FAIL " + label + (detail ? " | " + detail : "")); }
}
function count(re) { return (s.match(re) || []).length; }

console.log("=== 1. 符号计数 ===");
ck(count(/\/\/ @grant        GM_setValue/g) === 1, "grant GM_setValue", "×" + count(/\/\/ @grant        GM_setValue/g));
ck(count(/\/\/ @grant        GM_getValue/g) === 1, "grant GM_getValue", "×" + count(/\/\/ @grant        GM_getValue/g));
ck(count(/\/\/ @grant        GM_addValueChangeListener/g) === 1, "grant GM_addValueChangeListener", "×" + count(/\/\/ @grant        GM_addValueChangeListener/g));
ck(count(/function jvMergeStatus/g) === 1, "jvMergeStatus 定义", "×" + count(/function jvMergeStatus/g));
ck(count(/function jvCarListToMap/g) === 1, "jvCarListToMap 定义", "×" + count(/function jvCarListToMap/g));
ck(count(/function jvMapToDelta/g) === 1, "jvMapToDelta 定义", "×" + count(/function jvMapToDelta/g));
ck(count(/function jvApplyDeltaToList/g) === 1, "jvApplyDeltaToList 定义", "×" + count(/function jvApplyDeltaToList/g));
ck(count(/function jvSyncOnWrite/g) === 1, "jvSyncOnWrite 定义");
ck(count(/async function jvSyncOnRemote/g) === 1, "jvSyncOnRemote 定义");
ck(count(/async function jvSyncStartup/g) === 1, "jvSyncStartup 定义");
ck(count(/GM_setValue\(JV_SYNC_DELTA_KEY/g) === 1, "写端 GM_setValue 调用", "×" + count(/GM_setValue\(JV_SYNC_DELTA_KEY/g));
ck(count(/GM_addValueChangeListener\(JV_SYNC_DELTA_KEY/g) === 1, "监听端注册", "×" + count(/GM_addValueChangeListener\(JV_SYNC_DELTA_KEY/g));
ck(count(/class JvKeysEvent/g) === 1, "JvKeysEvent 类定义");
ck(count(/const jvComboBus = new JvKeysEvent/g) === 1, "jvComboBus 单例");
ck(count(/async function jvComboStart/g) === 1, "jvComboStart 定义");
ck(count(/jv-combo-input/g) >= 5, "连击录入 input", "×" + count(/jv-combo-input/g));
ck(count(/data-combo-key=/g) >= 5, "data-combo-key", "×" + count(/data-combo-key=/g));
ck(count(/jvSyncStartup\(\);/g) === 1, "同步启动挂载", "×" + count(/jvSyncStartup\(\);/g));
ck(count(/jvComboStart\(\);/g) === 1, "连击启动挂载", "×" + count(/jvComboStart\(\);/g));
ck(count(/双击重扫已收编进可自定义连击引擎/g) === 1, "proto 双击收编注释");

console.log("=== 2. D3 定义-消费配对 ===");
// 同步引擎：setItem_fn 包装 -> jvSyncOnWrite -> GM_setValue
const wrapIdx = s.indexOf("if(key === this.car_list_key) jvSyncOnWrite(data);");
ck(wrapIdx > 0, "setItem_fn 包装调用 jvSyncOnWrite");
const origIdx = s.indexOf("const __jvOrigSetItemFn = setItem_fn;");
ck(origIdx > 0 && origIdx < wrapIdx, "原 setItem_fn 被正确保存再包装");
// 监听 -> 合并 -> 落库
ck(s.includes("jvSyncOnRemote(newV)"), "GM 监听回调调用 jvSyncOnRemote");
ck(s.includes("await storageManager.forage.setItem(storageManager.car_list_key, r.list)"), "合并结果落库 car_list");
ck(s.includes("window.clean_cacheCarList && window.clean_cacheCarList()"), "合并后清缓存");
ck(s.includes("window.refresh && window.refresh()"), "合并后刷新重绘");
// 连击：录入 -> 保存 -> 启动 -> bus
ck(s.includes('document.querySelectorAll(".jv-combo-input[data-combo-key]")'), "保存读取连击输入");
ck(s.includes("jvComboBus.on(seq, acts[def.act])"), "启动绑定连击动作");
ck(s.includes("jvComboBus.start()"), "连击 bus 启动");
ck(s.includes("jvComboBus.clear()"), "连击 bus 重建前清空");
// 5 动作
["rescan","copyCode","openSite","copyMagnet","copyEd2k"].forEach(function(a){
  ck(s.includes(a + ": function"), "连击动作 " + a);
});

console.log("=== 3. 合并逻辑单测（抽纯函数执行）===");
// 抽取纯函数区块
const start = s.indexOf("const JV_SYNC_DELTA_KEY");
const end = s.indexOf("window.__jvSyncMirror =");
const block = s.slice(start, end);
let fn;
try {
  fn = new Function("return (function(){" + block + "\nreturn {jvSyncRank:jvSyncRank,jvMergeStatus:jvMergeStatus,jvCarListToMap:jvCarListToMap,jvMapToDelta:jvMapToDelta,jvApplyDeltaToList:jvApplyDeltaToList,JV_STATUS_RANK:JV_STATUS_RANK};})()")();
  console.log("  PASS 纯函数区块可独立执行"); pass++;
} catch (e) {
  console.log("  FAIL 纯函数区块执行: " + e.message); fail++;
}
if (fn) {
  // rank
  ck(fn.jvSyncRank("filter") === 6 && fn.jvSyncRank("waitDown") === 1 && fn.jvSyncRank("") === 0, "STATUS_RANK 优先级", "filter=6 waitDown=1 empty=0");
  // merge: 近窗用 rank
  const nearRank = fn.jvMergeStatus({s:"hasDown",t:1000},{s:"filter",t:2000});
  ck(nearRank.s === "filter", "近窗(1s)高rank胜出", "hasDown vs filter -> " + nearRank.s);
  const nearLow = fn.jvMergeStatus({s:"filter",t:2000},{s:"waitDown",t:1000});
  ck(nearLow.s === "filter", "近窗低rank不覆盖", "filter vs waitDown -> " + nearLow.s);
  // merge: 远窗 LWW
  const farLww = fn.jvMergeStatus({s:"filter",t:1000},{s:"waitDown",t:100000});
  ck(farLww.s === "waitDown", "远窗(99s)时间戳新胜出", "-> " + farLww.s);
  // carList -> map
  const list = [{carNum:"ABC-123",status:"hasDown"},{carNum:"FC2-PPV-5010278",status:""},{carNum:"",status:"favorite"}];
  const map = fn.jvCarListToMap(list, null);
  ck(!!map["abc-123"] && !map[""], "carListToMap 归一小写且跳过空番号", Object.keys(map).join(","));
  ck(map["fc2-ppv-5010278"].s === "", "map 保留空 status");
  // delta: 只报变化
  const prev = {"abc-123":{s:"hasDown",t:500}};
  const cur = fn.jvCarListToMap([{carNum:"ABC-123",status:"hasWatch"},{carNum:"NEW-1",status:"favorite"}], prev);
  const delta = fn.jvMapToDelta(cur, prev);
  ck(!!delta["abc-123"] && !!delta["new-1"], "delta 含变更+新增", Object.keys(delta).join(","));
  // apply delta: 合并到列表
  const localList = [{carNum:"ABC-123",status:"hasDown"},{carNum:"NEW-1",status:""}];
  const applied = fn.jvApplyDeltaToList(localList, delta, prev);
  const abc = applied.list.find(function(x){return x.carNum==="ABC-123";});
  ck(abc.status === "hasWatch", "apply delta 改状态", "ABC-123 -> " + abc.status);
  const nw = applied.list.find(function(x){return x.carNum==="NEW-1";});
  ck(nw.status === "favorite", "apply delta 新增态写入", "NEW-1 -> " + nw.status);
}

console.log("=== 4. 广播 500ms 防抖时序单测（批次A §3）===");
// 抽取防抖相关源码，注入可控的 setTimeout/clearTimeout 时钟执行
const dbStart = s.indexOf("let __jvSyncWriting = false;");
const dbEnd = s.indexOf("async function jvSyncOnRemote");
const dbBlock = s.slice(dbStart, dbEnd);
let dbHarness;
try {
  dbHarness = new Function("clearTimeout", "setTimeout", "jvCarListToMap", "jvMapToDelta",
    "var jvInstanceId='I1', JV_SYNC_DELTA_KEY='jv_sync_delta';" +
    "var __gmCalls=[], GM_setValue=function(k,v){__gmCalls.push({k:k,v:v});};" +
    "var window={__jvSyncMirror:{}};" +
    dbBlock +
    "\nreturn {jvSyncOnWrite:jvSyncOnWrite, jvSyncFlushWrite:jvSyncFlushWrite," +
    " getMirror:function(){return window.__jvSyncMirror;}, setMirror:function(m){window.__jvSyncMirror=m;}," +
    " getCalls:function(){return __gmCalls;}," +
    " isWriting:function(){return __jvSyncWriting;}, setWriting:function(v){__jvSyncWriting=v;}," +
    " DEBOUNCE_MS:JV_SYNC_DEBOUNCE_MS};"
  );
  console.log("  PASS 防抖区块可独立执行"); pass++;
} catch (e) {
  console.log("  FAIL 防抖区块执行: " + e.message); fail++;
}
if (dbHarness) {
  // 可控时钟：记录 timer 回调，不真实等待
  let pendingCb = null, cleared = 0;
  const fakeSetTimeout = function(cb, ms){ pendingCb = cb; return 1; };
  const fakeClearTimeout = function(){ cleared++; pendingCb = null; };
  const mkMap = function(list, prev){
    const m = {};
    list.forEach(function(x){ if(x.carNum) m[x.carNum.toLowerCase()] = {s:x.status||'', t:(prev&&prev[x.carNum.toLowerCase()]&&prev[x.carNum.toLowerCase()].t)||Date.now()}; });
    return m;
  };
  const mkDelta = function(cur, prev){ const d = {}; Object.keys(cur).forEach(function(k){ if(!prev[k] || prev[k].s !== cur[k].s) d[k] = cur[k]; }); return d; };
  const H = dbHarness(fakeClearTimeout, fakeSetTimeout, mkMap, mkDelta, true);
  ck(H.DEBOUNCE_MS === 500, "防抖阈值 500ms", "ms=" + H.DEBOUNCE_MS);
  // seed 不写：mirror 为空时首次写入只建立基线
  H.setMirror({});
  H.jvSyncOnWrite([{carNum:"AAA-1",status:"favorite"}]);
  ck(pendingCb && cleared === 0, "首次写入启动 timer");
  pendingCb(); pendingCb = null;
  ck(H.getCalls().length === 0, "seed 不广播（GM_setValue 0 次）", "calls=" + H.getCalls().length);
  ck(!!H.getMirror()["aaa-1"], "seed 建立 mirror 基线");
  // 多次写入合并一次：连续 3 次 jvSyncOnWrite，仅最后一次 timer 生效
  H.getCalls().length = 0;
  H.jvSyncOnWrite([{carNum:"AAA-1",status:"hasDown"}]);
  H.jvSyncOnWrite([{carNum:"AAA-1",status:"hasDown"},{carNum:"BBB-2",status:"favorite"}]);
  H.jvSyncOnWrite([{carNum:"AAA-1",status:"hasWatch"},{carNum:"BBB-2",status:"favorite"}]);
  ck(cleared >= 2, "连续写入 clearTimeout 去重", "cleared=" + cleared);
  pendingCb(); pendingCb = null;
  ck(H.getCalls().length === 1, "多次写入合并为一次 GM_setValue", "calls=" + H.getCalls().length);
  const d = H.getCalls()[0].v.changes;
  ck(d["aaa-1"].s === "hasWatch" && !!d["bbb-2"], "广播 delta 取最后一次状态", "aaa=" + d["aaa-1"].s + " bbb=" + !!d["bbb-2"]);
  // 防回环：__jvSyncWriting=true 时不排队不广播
  H.getCalls().length = 0; pendingCb = null;
  H.setWriting(true);
  H.jvSyncOnWrite([{carNum:"CCC-3",status:"filter"}]);
  ck(pendingCb === null, "防回环：writing 时不启动 timer");
  if(pendingCb) pendingCb();
  ck(H.getCalls().length === 0, "防回环：writing 时不广播", "calls=" + H.getCalls().length);
  H.setWriting(false);
}

console.log("=== 5. R-21 设置跨站镜像（真机 A 组 origin 隔离）===");
// 背景：forage 是 localforage INDEXEDDB，按 origin 隔离；A 组 8 个轻量站是全新 origin，
// getSetting() 恒为空 → embyEnable/serverUrl/apiKey 全空 → EMBY 绿菱形永不出现。
// 契约：① 有独立 GM 键与读写封装；② getSetting 仅在本域为空时拉镜像；③ saveSetting 落库后镜像回 GM；
// ④ jvSyncStartup 一次性播种；⑤ 都不能在缺 GM API 时抛错。
ck(count(/const JV_SYNC_SETTING_KEY = "jv_sync_setting";/g) === 1, "R-21 镜像键名唯一", "×" + count(/const JV_SYNC_SETTING_KEY = "jv_sync_setting";/g));
ck(count(/function jvReadMirrorSetting/g) === 1, "R-21 读封装定义");
ck(count(/function jvWriteMirrorSetting/g) === 1, "R-21 写封装定义");
ck(/typeof GM_getValue !== "function"/.test(s), "R-21 读封装对缺 GM_getValue 有保护");
ck(/typeof GM_setValue !== "function"/.test(s), "R-21 写封装对缺 GM_setValue 有保护");
ck(/GM_getValue\(JV_SYNC_SETTING_KEY, null\)/.test(s), "R-21 读用 GM_getValue(键, null)");
ck(/GM_setValue\(JV_SYNC_SETTING_KEY, \{ __jv_ts: Date\.now\(\), data: settingObj \}\)/.test(s), "R-34 写用 GM_setValue(键, {__jv_ts, data})（带时间戳，最新写入方胜出）");
// 拉取兜底：必须"仅在本域为空"才生效，且有非空镜像才覆盖
const gsStart = s.indexOf("async getSetting(attribute = null, defaultVal) {");
const gsEnd = s.indexOf("async saveSetting(settingObj) {");
const gsBody = s.slice(gsStart, gsEnd);
ck(gsStart > 0 && gsEnd > gsStart, "R-21 getSetting 定位");
ck(/if \(mirrorObj && \(mirrorObj\.ts > localTs \|\| !Object\.keys\(localObj\)\.length\)\)/.test(gsBody), "R-34 镜像比本域新（或本域为空）才采纳");
ck(/const mirrorObj = jvReadMirrorSetting\(\)/.test(gsBody), "R-21 getSetting 调用读封装");
ck(/await this\.forage\.setItem\(this\.setting_key, localObj\)/.test(gsBody), "R-21 拉到镜像后写回本地库（下次免再拉）");
// 保存镜像
const ssStart = s.indexOf("async saveSetting(settingObj) {");
const ssEnd = s.indexOf("async saveSettingItem(key, value) {");
const ssBody = s.slice(ssStart, ssEnd);
ck(ssStart > 0 && ssEnd > ssStart, "R-21 saveSetting 定位");
ck(/await __privateMethod\(this, _StorageManager_instances, setItem_fn\)\.call\(this, this\.setting_key, settingObj\)/.test(ssBody), "R-21 先落本地库");
ck(/jvWriteMirrorSetting\(settingObj\)/.test(ssBody), "R-21 落库后镜像回 GM");
ck(ssBody.indexOf("setItem_fn").valueOf() < ssBody.indexOf("jvWriteMirrorSetting").valueOf(), "R-21 顺序：先本地成功再镜像");
ck(/show\.error\("设置对象为空"\)/.test(ssBody), "R-21 空对象仍报错（语义未变）");
// 启动播种
const suStart = s.indexOf("async function jvSyncStartup(){");
const suEnd = s.indexOf("const __jvOrigSetItemFn = setItem_fn;");
const suBody = s.slice(suStart, suEnd);
ck(suStart > 0 && suEnd > suStart, "R-21 jvSyncStartup 定位");
ck(/if\(!jvReadMirrorSetting\(\) && typeof GM_setValue === 'function'\)/.test(suBody), "R-21 播种条件：GM 无镜像且有 GM_setValue");
ck(/jvWriteMirrorSetting\(localSetting\)/.test(suBody), "R-21 用本域设置播种");
ck(suBody.indexOf("jvWriteMirrorSetting").valueOf() < suBody.indexOf("await storageManager.getCarList()").valueOf(), "R-21 播种早于 car_list 同步（先有设置才能解析态）");
// 不破坏既有 car_list 增量协议
ck(/GM_setValue\(JV_SYNC_DELTA_KEY/g.test(s) && count(/GM_setValue\(JV_SYNC_DELTA_KEY/g) === 1, "R-21 car_list delta 写端仍唯一", "×" + count(/GM_setValue\(JV_SYNC_DELTA_KEY/g));
ck(/const JV_SYNC_SETTING_TS_KEY = "setting_ts";/.test(s), "R-34 本域镜像时间戳键已定义");
ck(/if \(v\.__jv_ts !== undefined\)/.test(s), "R-34 读封装识别新格式（含 __jv_ts）");
ck(/return \{ data: v, ts: 0 \}/.test(s), "R-34 读封装兼容旧格式（纯对象按 ts=0）");
ck(/const ts = Date\.now\(\);/.test(ssBody), "R-34 saveSetting 生成时间戳");
ck(/await this\.forage\.setItem\(JV_SYNC_SETTING_TS_KEY, ts\)/.test(ssBody), "R-34 saveSetting 写回本域时间戳");

console.log("=== RESULT ===\npass=" + pass + " fail=" + fail);
process.exit(fail ? 1 : 0);
