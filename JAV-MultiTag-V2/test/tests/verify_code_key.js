/* F-7 专用门（062 §5.7）：归一 key 一致性 + 面板版本号动态读。
   覆盖：下划线分隔与连字符同 key、INST/INSTV 家族同 key、原有行为零回归、
        variants 补齐、面板与日志头不再硬写版本号。 */
const fs = require("fs");
const path = require("path");
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(src, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) { if (cond) pass++; else { fail++; console.log("  FAIL  " + name + (extra ? "  " + extra : "")); } }
function eq(name, got, want) { const g = JSON.stringify(got), w = JSON.stringify(want); ok(name, g === w, g === w ? "" : "got=" + g + " want=" + w); }

/* ---------- 静态 ---------- */
ok("jvScriptVersion 存在", /function jvScriptVersion\(\)/.test(t));
ok("读 GM_info.script.version", /GM_info\.script\.version/.test(t));
ok("面板 footer 动态版本", /<div>JAV-MultiTag V\$\{jvScriptVersion\(\)\}<\/div>/.test(t));
ok("日志头动态版本", /title\.textContent = "JAV-MultiTag V" \+ jvScriptVersion\(\);/.test(t));
ok("已无硬写 V2.0.1", t.indexOf('JAV-MultiTag V2.0.1') < 0);
ok("key 下划线收敛", /s\.replace\(\/\(\[0-9A-Z\]\)\[_-\]\(\?=\[0-9A-Z\]\)\/g, "\$1-"\)/.test(t));
ok("variants 下划线收敛", /\.toUpperCase\(\)\.replace\(\/\(\[0-9A-Z\]\)\[_-\]\(\?=\[0-9A-Z\]\)\/g, "\$1-"\)/.test(t));
ok("key 走前缀表补全字母段", /const full = JV_CODE_PREFIX_MAP && JV_CODE_PREFIX_MAP\[cd2\[1\]\];/.test(t));
ok("版本号形状 x.y.z 或 x.y.z-test.N（只锁形状不锁值，参照 verify_cross_tab_guard.js:881）", /\/\/ @version\s+\d+\.\d+\.\d+(-test\.\d+)?/.test(t));

/* ---------- 行为 ---------- */
const s = t.indexOf("const JV_CODE_PREFIX_ROWS");
const e = t.indexOf("/* 封面换源");
const code = t.slice(s, e);
const api = new Function("window", "localStorage", "GM_info", code +
  "\nreturn { jvCarCodeKey, jvCarCodeVariants, jvScriptVersion };")({}, { getItem: () => null }, { script: { version: "9.9.9-test.7" } });

console.log("=== F-7 下划线 / 连字符同 key ===");
eq("200GANA-1234 == 200GANA_1234", api.jvCarCodeKey("200GANA-1234"), api.jvCarCodeKey("200GANA_1234"));
eq("300MIUM-1410 == 300MIUM_1410", api.jvCarCodeKey("300MIUM-1410"), api.jvCarCodeKey("300MIUM_1410"));
eq("116SHN-789 == 116SHN_789", api.jvCarCodeKey("116SHN-789"), api.jvCarCodeKey("116SHN_789"));
eq("021525-001 == 021525_001", api.jvCarCodeKey("021525-001"), api.jvCarCodeKey("021525_001"));
eq("下划线形态 key 与裸形态一致", api.jvCarCodeKey("200GANA_1234"), api.jvCarCodeKey("GANA-1234"));

console.log("=== F-7 INST / INSTV 同 key ===");
eq("INST-456 == INSTV-456", api.jvCarCodeKey("INST-456"), api.jvCarCodeKey("INSTV-456"));
eq("INST-456 == 413INSTV-456", api.jvCarCodeKey("INST-456"), api.jvCarCodeKey("413INSTV-456"));
eq("INST-456 期望值 INSTV456", api.jvCarCodeKey("INST-456"), "INSTV456");

console.log("=== 零回归：原有一致项必须不变 ===");
eq("300MIUM-1410 == MIUM-1410", api.jvCarCodeKey("300MIUM-1410"), api.jvCarCodeKey("MIUM-1410"));
eq("116SHN-789 == SHN-789", api.jvCarCodeKey("116SHN-789"), api.jvCarCodeKey("SHN-789"));
eq("T38-076 == T-38076", api.jvCarCodeKey("T38-076"), api.jvCarCodeKey("T-38076"));
eq("FC2 四形态同 key", [api.jvCarCodeKey("FC2PPV-5008653"), api.jvCarCodeKey("FC2-PPV-5008653"), api.jvCarCodeKey("FC2-5008653"), api.jvCarCodeKey("fc2_ppv_5008653")].join(","), "fc2-5008653,fc2-5008653,fc2-5008653,fc2-5008653");
eq("VENX-387 key 不变", api.jvCarCodeKey("VENX-387"), "VENX387");
eq("ABP-340 key 不变", api.jvCarCodeKey("ABP-340"), "ABP340");
eq("ABP-340 不吞 ABP-3400", api.jvCarCodeKey("ABP-340") !== api.jvCarCodeKey("ABP-3400"), true);
eq("空串空 key", api.jvCarCodeKey(""), "");
eq("null 空 key", api.jvCarCodeKey(null), "");

console.log("=== F-7 variants 补齐 ===");
eq("200GANA_1234 补出连字符形态", api.jvCarCodeVariants("200GANA_1234").indexOf("200GANA-1234") >= 0, true);
eq("200GANA_1234 补出裸形态", api.jvCarCodeVariants("200GANA_1234").indexOf("GANA-1234") >= 0, true);
eq("300MIUM_1410 补出裸形态", api.jvCarCodeVariants("300MIUM_1410").indexOf("MIUM-1410") >= 0, true);
eq("variants 去重", new Set(api.jvCarCodeVariants("200GANA_1234")).size, api.jvCarCodeVariants("200GANA_1234").length);

console.log("=== F-7 版本号动态读 ===");
eq("jvScriptVersion 读 GM_info", api.jvScriptVersion(), "9.9.9-test.7");

console.log("=== RESULT ===");
console.log("pass=" + pass + " fail=" + fail);
process.exit(fail === 0 ? 0 : 1);
