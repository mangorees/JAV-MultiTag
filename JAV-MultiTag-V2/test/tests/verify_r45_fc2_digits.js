/* R-45 专用门：FC2 番号跳转的 code 形态对齐上游 JEL（裸数字）。
   授权出处：用户 m00104「对齐！...」定方向；m00266「Q4：同意。Q5：同步；Q6：允许...」
             批准改 FC2 默认模板 / 新增门同步两份目录 / 版本递进；m00324「同意施工」。
   实证（notes/192 §4 + 本次 HTTP 取证）：
     https://fc2cmadb.com/articles/5010278        → 200（作品页）
     https://fc2cmadb.com/articles/FC2-5010278    → 404 No query results for model [App\Models\Article]
     https://fc2cmadb.com/articles/?q=5010278     → 404 The route articles could not be found
   上游 JEL 为什么天然正确：JEL:174-180 type==='fc2' 返回 match[1]（裸数字），
   JEL:1431-1433 createLink(match[0], code, type) 首参只作显示文本，故 site.replaceAll('${code}', code)
   拼出来就是 /articles/5010278。V2 的 code 是整串 FC2-PPV-5010278，故只在 jvOpen 内降维。
   红线：显示文本 / data-jv-code / 六态徽标 / EMBY / 本地库 key（fc2-<数字>）一律不动。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 1. 静态：降维函数存在且位置正确 ---------- */
console.log("=== 静态接线 ===");
ok("jvFc2DigitCode 已定义", /function jvFc2DigitCode\(code\) \{/.test(t));
ok("jvFc2DigitCode 定义在 jvIsFc2 之后", t.indexOf("function jvFc2DigitCode(") > t.indexOf("function jvIsFc2("));
ok("jvFc2DigitCode 定义在 jvOpen 之前", t.indexOf("function jvFc2DigitCode(") < t.indexOf("function jvOpen(code, cfg, mode) {"));

/* ---------- 2. 静态：jvOpen 内降维只落在 FC2 分支 ---------- */
const openStart = t.indexOf("function jvOpen(code, cfg, mode) {");
const openEnd = t.indexOf("// 批次H #11：修饰键判定可配置", openStart);
ok("能切出 jvOpen 函数体", openStart >= 0 && openEnd > openStart);
const openBody = t.slice(openStart, openEnd);
ok("jvOpen 内含降维调用", /code = jvFc2DigitCode\(code\) \|\| code;/.test(openBody));
ok("降维仅在 isFc2 为真时执行", /if \(isFc2\) code = jvFc2DigitCode\(code\) \|\| code;/.test(openBody));
ok("降维发生在 jvOpenTab 调用之前", openBody.indexOf("jvFc2DigitCode(code)") < openBody.indexOf("jvOpenTab(jvFill(tpl, code), bg);"));
ok("降维发生在 tpl 选定之后", openBody.indexOf("jvFc2DigitCode(code)") > openBody.indexOf("tpl = cfg.fc2Site || cfg.openSite"));

/* ---------- 3. 静态：verify_tierh_ui.js:43 锁死的那行一字不动 ---------- */
console.log("=== 门禁互锁：jvOpenTab 字面量 ===");
ok("jvOpenTab(jvFill(tpl, code), bg) 字面原样保留（verify_tierh_ui.js:43 锁死）", /jvOpenTab\(jvFill\(tpl, code\), bg\);/.test(t));
ok("该字面量在全文只出现一次", (t.match(/jvOpenTab\(jvFill\(tpl, code\), bg\);/g) || []).length === 1, "count=" + (t.match(/jvOpenTab\(jvFill\(tpl, code\), bg\);/g) || []).length);
ok("jvFill 仍是唯一 ${code} 占位符实现（未新增 digits 占位符）", /function jvFill\(tpl, code\) \{\s*return String\(tpl\)\.replace\(\/\\\$\\\{code\\}\/g, encodeURIComponent\(code\)\);/.test(t));
ok("未引入 ${digits} 占位符（M-1 已被否决）", !t.includes("${digits}"));

/* ---------- 4. 静态：FC2 默认模板四处同改 ---------- */
console.log("=== 默认模板 ===");
ok("默认值行改为 fc2cmadb", /fc2Site: pick\("fc2Site", "jvLinkFc2Site", "https:\/\/fc2cmadb\.com\/articles\/\$\{code\}"\)/.test(t));
ok("载入行改为 fc2cmadb", /\$\("#jvLinkFc2Site"\)\.val\(settingObj\.jvLinkFc2Site \|\| "https:\/\/fc2cmadb\.com\/articles\/\$\{code\}"\);/.test(t));
ok("保存行改为 fc2cmadb", /settingObj\.jvLinkFc2Site = \$\("#jvLinkFc2Site"\)\.val\(\) \|\| "https:\/\/fc2cmadb\.com\/articles\/\$\{code\}";/.test(t));
ok("UI placeholder 改为 fc2cmadb", /id="jvLinkFc2Site"[^>]*placeholder="https:\/\/fc2cmadb\.com\/articles\/\\?\$\{code\}"/.test(t));
/* test.16 / I-4：offkab 允许且只允许出现在「迁移用的旧默认常量」与解释注释里。
   原断言「全部清除」锁的是 R-45 施工态；I-4 之后必须保留旧默认串才能识别老用户设置。 */
const _offkabLines = t.split("\n").filter(function (l) { return l.indexOf("offkab") >= 0; });
const _offkabOk = _offkabLines.length > 0 && _offkabLines.every(function (l) {
  return l.indexOf("JV_FC2_SITE_LEGACY_DEFAULT") >= 0 || l.indexOf("R-45 把 FC2 默认模板从") >= 0;
});
ok("旧 offkab 默认值只作为迁移常量/注释保留（I-4），不再作为生效默认值", _offkabOk,
   "lines=" + _offkabLines.length + " bad=" + JSON.stringify(_offkabLines.filter(function (l) { return l.indexOf("JV_FC2_SITE_LEGACY_DEFAULT") < 0 && l.indexOf("R-45 把 FC2 默认模板从") < 0; })));
ok("迁移常量仍等于旧默认串", /const JV_FC2_SITE_LEGACY_DEFAULT = "https:\/\/sukebei\.nyaa\.si\/user\/offkab\?q=\$\{code\}";/.test(t));
ok("迁移只改「恰好等于旧默认值」的那一份（不覆盖用户自定义）",
   /if \(typeof cur === "string" && cur\.trim\(\) === JV_FC2_SITE_LEGACY_DEFAULT\)/.test(t));
ok("迁移幂等（localStorage 标记）", /localStorage\.setItem\(JV_FC2_SITE_MIGRATED_FLAG, "1"\)/.test(t));
ok("迁移后清设置缓存，本次会话立刻生效", /__jvLinkSettingCache = null;/.test(t));
/* 实际命中 8 处：原 6 处（默认值行 / 载入行 / 保存行 / placeholder / 注释两处）+ I-4 新增 2 处（迁移新默认常量 + 迁移注释）。 */
ok("fc2cmadb 模板串命中 8 处（原 6 处 + I-4 迁移常量与注释 2 处）", (t.match(/https:\/\/fc2cmadb\.com\/articles\/\\?\$\{code\}/g) || []).length === 8, "count=" + (t.match(/https:\/\/fc2cmadb\.com\/articles\/\\?\$\{code\}/g) || []).length);

/* ---------- 5. 行为：切真实实现跑降维 ---------- */
console.log("=== 行为：裸数字降维 ===");
const fnStart = t.indexOf("function jvFc2DigitCode(code) {");
const fnEnd = t.indexOf("\n}", fnStart) + 2;
ok("能切出 jvFc2DigitCode 函数体", fnStart >= 0 && fnEnd > fnStart + 40);
const fnSrc = t.slice(fnStart, fnEnd);
const jvFc2DigitCode = new Function(fnSrc + "\nreturn jvFc2DigitCode;")();
eq("FC2-PPV-5010278 → 5010278", jvFc2DigitCode("FC2-PPV-5010278"), "5010278");
eq("FC2PPV-5008653 → 5008653", jvFc2DigitCode("FC2PPV-5008653"), "5008653");
eq("FC2-5010278 → 5010278", jvFc2DigitCode("FC2-5010278"), "5010278");
eq("fc2-ppv-5010278（小写）→ 5010278", jvFc2DigitCode("fc2-ppv-5010278"), "5010278");
eq("FC2_PPV_5010278（下划线）→ 5010278", jvFc2DigitCode("FC2_PPV_5010278"), "5010278");
eq("FC2 PPV 5010278（空格）→ 5010278", jvFc2DigitCode("FC2 PPV 5010278"), "5010278");
eq("裸数字 5010278 不命中（jvOpen 里由 `|| code` 兜底回原值）", jvFc2DigitCode("5010278"), "");
eq("非 FC2 番号 ABC-123 返回空串", jvFc2DigitCode("ABC-123"), "");
eq("非 FC2 番号 300MIUM-1410 返回空串", jvFc2DigitCode("300MIUM-1410"), "");
eq("空值返回空串", jvFc2DigitCode(""), "");
eq("null 返回空串", jvFc2DigitCode(null), "");
eq("undefined 返回空串", jvFc2DigitCode(undefined), "");
eq("位数不足（3 位）不命中", jvFc2DigitCode("FC2-PPV-123"), "");
eq("降维结果可直接填模板", "https://fc2cmadb.com/articles/${code}".replace(/\$\{code\}/g, encodeURIComponent(jvFc2DigitCode("FC2-PPV-5010278"))), "https://fc2cmadb.com/articles/5010278");

/* ---------- 6. 反向：不许动的口径一字未动 ---------- */
console.log("=== 反向：六态/EMBY/本地库不受影响 ===");
ok("本地库 FC2 key 仍是 fc2-<数字>（:6734 口径）", /return "fc2-" \+ fc\[1\];/.test(t), "count=" + (t.match(/return "fc2-" \+ fc\[1\];/g) || []).length);
ok("FC2 key 三处全在（Raw + RawSlow + EMBY 搜索词，跳转降维不得影响）", (t.match(/return "fc2-" \+ fc\[1\];/g) || []).length === 3, "count=" + (t.match(/return "fc2-" \+ fc\[1\];/g) || []).length);
ok("jvExtractCarCode 仍产 FC2-PPV-<数字>（显示口径）", /return digits \? "FC2-PPV-" \+ digits : null;/.test(t));
ok("jvSearchTerms 的 FC2 正则未被改动", /const fc = c\.match\(\/\^FC2\[\\s\\-_\]\*\(\?:PPV\)\?\[\\s\\-_\]\*\(\\d\{4,\}\)\$\/i\);/.test(t));
ok("EMBY 搜索词 fc2-<数字> 归一未动", /fc2-\$\{|"fc2-" \+/.test(t));

/* ---------- 7. 版本 ---------- */
console.log("=== 版本 ===");
const ver = (t.match(/\/\/ @version\s+(\S+)/) || [])[1] || "";
ok("@version 形状合法", /^\d+\.\d+\.\d+(-test\.\d+)?$/.test(ver), "ver=" + ver);
const retVer = (t.match(/return "([0-9][0-9.]*(?:-test\.\d+)?)";/) || [])[1] || "";
eq("头部 @version 与 jvProfVersion() 返回值一致", retVer, ver);

console.log("");
console.log("R-45 门：pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
