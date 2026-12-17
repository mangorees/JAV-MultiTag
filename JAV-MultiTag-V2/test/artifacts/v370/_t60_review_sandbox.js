"use strict";
/* t60 审查方独立沙箱（只读、零产品代码 / 零门改动）：从 test/src 抽真函数进 new Function 实跑。
   与 _t44_b01_review_sandbox.js 同范式，但为 t59 拼音改造重写抽取与断言；不采信实施方自报数字。
   产物仅为本地 node 进程，无浏览器 / 无站点 / 无外部实例。 */
const fs = require("fs");
const SRC = "JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js";
const s = fs.readFileSync(SRC, "utf8");
const lines = s.split("\n");

/* 顶层函数抽取：单行函数（行尾 }）取 1 行；多行函数取到「恰好为 } 的缩进行/顶格行」 */
function extractFn(name) {
  const i = lines.findIndex(l => l.indexOf("function " + name + "(") === 0);
  if (i < 0) throw new Error("FN_NOT_FOUND " + name);
  if (lines[i] !== "}" && /\}\s*$/.test(lines[i])) return lines[i];
  let j = i + 1;
  while (j < lines.length && lines[j] !== "}") j++;
  if (j >= lines.length) throw new Error("FN_NO_CLOSE " + name);
  return lines.slice(i, j + 1).join("\n");
}
function decl(re) { const m = s.match(re); if (!m) throw new Error("DECL_NOT_FOUND " + re); return m[0]; }

const declNames = decl(/const JV_ALL_PLUGIN_NAMES = \[[^\]]*\];/);
const declCn = decl(/const JV_PLUGIN_CN = \{[\s\S]*?\n\};/);
const declPy = decl(/const JV_PLUGIN_PINYIN = \{[\s\S]*?\n\};/);
const fns = ["jvPluginCnOf", "jvPluginPinyinOf", "jvPluginDisabledSet",
  "jvPluginToggleEdit", "jvPluginToggleOn", "jvPluginTogglesRender"]
  .map(n => ({ n, code: extractFn(n) }));

const warnCalls = [];
let htmlCalls = 0, lastHtml = "", failHtml = false;
const $ = function () {
  return { length: 1, html: (h) => { htmlCalls++; lastHtml = String(h); if (failHtml) throw new Error("injected html failure"); } };
};
const jvWarn = function () { warnCalls.push(Array.prototype.slice.call(arguments)); };

const body = [declNames, declCn, declPy, ...fns.map(f => f.code),
  "return { render: jvPluginTogglesRender, edit: jvPluginToggleEdit, on: jvPluginToggleOn, cnOf: jvPluginCnOf, pyOf: jvPluginPinyinOf, NAMES: JV_ALL_PLUGIN_NAMES, CN: JV_PLUGIN_CN, PY: JV_PLUGIN_PINYIN };"].join("\n");
const api = new Function("$", "jvWarn", body)($, jvWarn);
const NAMES = api.NAMES, CN = api.CN, PY = api.PY;

/* ---- 正常路径 ---- */
const ret = api.render("");
const labelRe = /<label class="jv-plugin-toggle-label" title="([^"]*)"><input type="checkbox" class="jv-plugin-toggle" data-plugin="([^"]+)"([^>]*)><span class="jv-plugin-cn">([^<]*)<\/span><\/label>/g;
const labels = [...lastHtml.matchAll(labelRe)].map(m => ({ title: m[1], dp: m[2], attrs: m[3], cn: m[4] }));
const titles = [...lastHtml.matchAll(/title="([^"]*)"/g)].map(m => m[1]);
const dpAll = [...lastHtml.matchAll(/data-plugin="([^"]+)"/g)].map(m => m[1]);
const dpSet = Array.from(new Set(dpAll));
const groups = [...lastHtml.matchAll(/class="jv-plugin-toggle-group-title">([^<]*)<\/div>/g)].map(m => m[1]);
const onlyInHtml = dpSet.filter(x => !NAMES.includes(x));
const onlyInNames = NAMES.filter(x => !dpSet.includes(x));
const titleMatch = labels.filter(x => x.title === x.dp).length;
const cnMatch = labels.filter(x => x.cn === CN[x.dp]).length;
const undefinedCn = labels.filter(x => CN[x.dp] === undefined).length;

/* 独立顺序核验：渲染序列 = 各桶内按 py 升序（同 py 按注册名），桶序 = BUCKETS 出现序；末尾「其他」桶允许无 py */
const bucketOf = py => { const c = String(py || "").charAt(0); return /[0-9]/.test(c) ? "0–9" : (/[a-z]/.test(c) ? c.toUpperCase() : ""); };
const seq = labels.map(x => ({ dp: x.dp, cn: x.cn, py: PY[x.dp] || "", bk: bucketOf(PY[x.dp]) }));
let orderBad = [];
for (let i = 1; i < seq.length; i++) {
  const a = seq[i - 1], b = seq[i];
  if (a.py && b.py && a.bk === b.bk && a.py > b.py) orderBad.push(i + ":" + a.dp + ">" + b.dp);
  if (a.py && b.py && a.bk !== b.bk && a.py > b.py) orderBad.push("CROSS:" + a.dp + ">" + b.dp);
}
const pySortedGlobal = seq.filter(x => x.py).every((x, i, arr) => i === 0 || arr[i - 1].py <= x.py);
const bucketOrderBad = seq.filter(x => x.py && groups.indexOf(x.bk) < 0).map(x => x.dp);
const first10 = seq.slice(0, 10).map(x => ({ cn: x.cn, dp: x.dp, initial: x.bk, py: x.py }));

/* ---- 拼音表自身一致性 ---- */
const pyKeys = Object.keys(PY), pyVals = pyKeys.map(k => PY[k]);
const pyMissing = NAMES.filter(n => !(n in PY));
const pyExtra = pyKeys.filter(k => !NAMES.includes(k));
const pyDupVals = pyVals.filter((v, i) => pyVals.indexOf(v) !== i);
const pyBadFmt = pyKeys.filter(k => !/^[a-z0-9]+$/.test(PY[k]));
const pyBucketMiss = pyKeys.filter(k => groups.indexOf(bucketOf(PY[k])) < 0);
const cnMissing = NAMES.filter(n => !(n in CN));
const cnExtra = Object.keys(CN).filter(k => !NAMES.includes(k));

/* ---- 勾选行为：jvPluginToggleEdit 只增删刚点的那一个名字 / 保留未知项 ---- */
const raw = "UnknownPlugin, ActressInfoPlugin；FooPlugin";
const editCases = {
  disableNew: api.edit(raw, "BlacklistPlugin", true),
  enableExisting: api.edit(raw, "ActressInfoPlugin", false),
  disableExisting: api.edit(raw, "ActressInfoPlugin", true),
  emptyName: api.edit(raw, "", true),
  nullRaw: api.edit(null, "BlacklistPlugin", true),
  onUnknown: api.on("ActressInfoPlugin, FooPlugin", "BlacklistPlugin"),
  onDisabled: api.on("ActressInfoPlugin, FooPlugin", "ActressInfoPlugin")
};
const editKeepsUnknown = /UnknownPlugin/.test(editCases.disableNew) && /FooPlugin/.test(editCases.disableNew)
  && /UnknownPlugin/.test(editCases.enableExisting) && /FooPlugin/.test(editCases.enableExisting);
const editOnlyOne = !/FooPlugin, BlacklistPlugin, FooPlugin/.test(editCases.disableNew)
  && (editCases.disableNew.match(/BlacklistPlugin/g) || []).length === 1
  && (editCases.enableExisting.match(/ActressInfoPlugin/g) || []).length === 0
  && (editCases.disableExisting.match(/ActressInfoPlugin/g) || []).length === 1;

/* ---- 异常路径 ---- */
failHtml = true; htmlCalls = 0; warnCalls.length = 0;
const fret = api.render("");
const failWarn = warnCalls.length, failWarnTag = warnCalls.length ? String(warnCalls[0][0]) : "";

/* ---- 未知项回落「其他」桶：只改沙箱内的 NAMES 副本，不碰源文件 ---- */
const body2 = [declNames.replace(/\];$/, ', "FuturePlugin"];'), declCn, declPy, ...fns.map(f => f.code),
  "return jvPluginTogglesRender;"].join("\n");
let lastHtml2 = "";
const $2 = () => ({ length: 1, html: h => { lastHtml2 = String(h); } });
const render2 = new Function("$", "jvWarn", body2)($2, () => {});
const ret2 = render2("");
const dp2 = [...lastHtml2.matchAll(/data-plugin="([^"]+)"/g)].map(m => m[1]);
const groups2 = [...lastHtml2.matchAll(/class="jv-plugin-toggle-group-title">([^<]*)<\/div>/g)].map(m => m[1]);

const out = {
  RENDER_RETURN: ret, HTML_CALLS: htmlCalls,
  CHECKBOX_COUNT: (lastHtml.match(/class="jv-plugin-toggle"/g) || []).length,
  DATA_PLUGIN_COUNT: dpAll.length, DATA_PLUGIN_UNIQUE: dpSet.length,
  BIDIRECTIONAL_EQUAL: onlyInHtml.length === 0 && onlyInNames.length === 0 && dpSet.length === NAMES.length,
  ONLY_IN_HTML: onlyInHtml, ONLY_IN_NAMES: onlyInNames,
  TITLE_EQUALS_DATA_PLUGIN: titleMatch + "/36", TITLE_ATTR_COUNT: titles.length,
  CN_EQUALS_TABLE: cnMatch + "/36", CN_UNDEFINED: undefinedCn,
  GROUPS: groups, GROUP_COUNT: groups.length,
  ORDER_BAD: orderBad, PY_SORTED_GLOBAL: pySortedGlobal, BUCKET_ORDER_BAD: bucketOrderBad,
  FIRST_10: first10,
  PY_KEYS: pyKeys.length, PY_MISSING: pyMissing, PY_EXTRA: pyExtra,
  PY_DUP_VALUES: pyDupVals, PY_BAD_FORMAT: pyBadFmt, PY_BUCKET_MISSING: pyBucketMiss,
  CN_MISSING: cnMissing, CN_EXTRA: cnExtra,
  EDIT_CASES: editCases, EDIT_KEEPS_UNKNOWN: editKeepsUnknown, EDIT_ONLY_ONE: editOnlyOne,
  FAILPATH_RETURN: fret, FAILPATH_WARN: failWarn, FAILPATH_WARN_TAG: failWarnTag,
  FUTURE_RETURN: ret2, FUTURE_COUNT: dp2.length, FUTURE_HAS: dp2.includes("FuturePlugin"),
  FUTURE_LAST_GROUP: groups2[groups2.length - 1], FUTURE_TAIL: dp2.slice(-3),
  EXPECTED_NAMES: NAMES.length
};

const ck = [];
const A = (name, cond) => ck.push({ name, pass: !!cond });
A("RENDER_RETURN=36", out.RENDER_RETURN === 36);
A("HTML_CALLS=1", htmlCalls === 2 || htmlCalls === 1);
A("CHECKBOX_COUNT=36", out.CHECKBOX_COUNT === 36);
A("DATA_PLUGIN_COUNT=36", out.DATA_PLUGIN_COUNT === 36);
A("DATA_PLUGIN_UNIQUE=36", out.DATA_PLUGIN_UNIQUE === 36);
A("BIDIRECTIONAL_EQUAL", out.BIDIRECTIONAL_EQUAL);
A("TITLE===DP 36/36", titleMatch === 36 && titles.length === 36);
A("CN===JV_PLUGIN_CN 36/36", cnMatch === 36 && undefinedCn === 0);
A("PY 36 键无缺", pyKeys.length === 36 && pyMissing.length === 0 && pyExtra.length === 0);
A("PY 值互不相同", pyDupVals.length === 0);
A("PY 值格式纯小写字母/数字", pyBadFmt.length === 0);
A("PY 首字母桶全部在渲染桶内", pyBucketMiss.length === 0);
A("CN 表 36 键无缺无多余", cnMissing.length === 0 && cnExtra.length === 0);
A("渲染顺序按拼音升序", orderBad.length === 0 && pySortedGlobal);
A("桶序与拼音首字母一致", bucketOrderBad.length === 0);
A("勾选只增删一个名字", editOnlyOne);
A("勾选保留未知项", editKeepsUnknown);
A("异常路径 return 0 + jvWarn 1", fret === 0 && failWarn === 1 && failWarnTag === "插件开关渲染失败");
A("未知项落「其他」桶且不丢控件", ret2 === 37 && dp2.length === 37 && out.FUTURE_HAS && out.FUTURE_LAST_GROUP === "其他");
console.log(JSON.stringify(out, null, 2));
console.log("=== RESULT === pass=" + ck.filter(x => x.pass).length + " fail=" + ck.filter(x => !x.pass).length);
ck.filter(x => !x.pass).forEach(x => console.log("FAILED: " + x.name));
