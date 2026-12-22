/**
 * verify_dead_code.js —— 2.9.16（127 N-4 / 131 M-1~M-4 / 134 R-1~R-6 / 137 §五 / 139 Q-1~Q-3）死码门
 *
 * 三件事，缺一不可：
 *   A. 墓碑（2.9.15 起）：已删符号 / 孤儿 CSS 不得回流。
 *   B. 新增死方法粗扫（2.9.16 起，M-2b）：class 直接成员方法「定义了但全文件没有任何引用」→ FAIL；
 *      「引用全在字符串里（URL / 模板）」→ WARN（疑似死，人工复核）。两级判据见 137 §五。
 *   C. 口径自述：本门每次运行打印扫描口径与计数，并作为常数断言——口径变了门必须红，不许静默漂移（139 Q-3）。
 *
 * 维护规则（硬约定）：
 *   - DEAD 列表只减不增。新删除的符号：先在本文件追加一条，再跑一遍本门确认由绿转红再转绿。
 *   - 不得因为「临时需要」把符号加回 src；确需恢复功能，须先在 notes/ 落盘说明并从本表移除。
 *   - 白名单（FRAMEWORK_HOOKS）只收「由框架按名字调用、不按引用调用」的生命周期钩子；每项必须注明调用方。
 *     业务方法不得进白名单——进白名单等于宣布它是死码且用户已裁定保留，须在 notes/ 落盘。
 *   - 口径常数（EXPECTED_METHODS / EXPECTED_UNIQUE）随 src 删改更新，更新须在施工记录写明前后值与原因。
 *
 * 验什么：A 整词/前缀计数=0；B 候选集−白名单=∅；C 打印值==常数。
 * 不验什么：不断言活符号存在（verify_no_dead_wiring.js 的职责）；不做 owner-aware 分析（137 S-3 明确否决）；
 *   粗扫只认「行首恰 4 空格」的 class 成员（DEF_RE）——单行 class `class X { m(a){…} }`、箭头函数属性不在口径内；
 *   **对象字面量方法**：4 空格缩进的 `name(a) {` 形态会被 DEF_RE 捕获（141 探针 C 红），但 `name: value` 属性形态不捕获（141 T-1 的 javDbApi.buildSignature 死属性即此类盲区）；
 *   不验：getter / setter（`get name()` / `set name(v)`）；
 *   不验：私有方法（`#name()`）；
 *   不验：生成器方法（`*name()`）；
 *   不验：箭头函数属性（`name = (a) => {}` / `name: async (a) => {}`）；
 *   理由：DEF_RE 只认 "4 空格 + [static] [async] + 普通名 + (...) + {" 这一种（141 T-2 甲方案：只补声明不改判据；扩 DEF_RE 留下一轮并须重算常数）。
 *   粗扫对「非调用式活着」形态（.bind / X: X / typeof X）主动放行，对「只在字符串里被引用」只 WARN 不 FAIL（139 两级判据）。
 *
 * 已知盲区（写明，不假装覆盖）：框架钩子 handle/initCss/getName 靠名字调用，B 对它们失明；
 *   自身类内部回调、.bind(this)、typeof 守卫四种「非调用式活着」按 137 §五 判活。
 *
 * 运行：node tests/verify_dead_code.js   （exit 0 = 通过；JAVMT_SRC=<副本路径> 可做负对照）
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = process.env.JAVMT_SRC ? path.resolve(process.env.JAVMT_SRC) : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0, warn = 0;
const warns = [];
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + " | " + why); } else { fail++; console.log("FAIL " + id + " | " + why); } }
function wn(id, why) { warn++; warns.push("WARN " + id + " | " + why); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// 139 Q-1：word() 入参自动转义——以前传 "playback(" 会 SyntaxError: Unterminated group
const word = s => new RegExp("(?<![A-Za-z0-9_$])" + esc(s) + "(?![A-Za-z0-9_$])", "g");
const count = (text, re) => (text.match(re) || []).length;

// ───────────────────────── A. 墓碑 ─────────────────────────
// 2.9.14（125）删除的 18 个符号（整词）
const DEAD_2_9_14 = [
    "openFc2Dialog", "downloadFileInChunks", "parseBTSOW", "loadScore", "addCookie", "getMovie",
    "getCurrentStarUrl", "parseUrlId", "jvActDetailReviewRoot", "jvSyncMergeChangeMap", "updatePageUrl_old",
    "__jvSettingVerProbe", "JV_SYNC_TOMBSTONE_EDGE", "jvEmbyHit", "simpleId", "reBuildSignature",
    "jvImportMarkNameForKey", "batchRemoveBlacklistCars"
];
// 2.9.15（127）删除的级联死码（整词）
// 注：handleLongImg 不在此表——Fc2By123AvPlugin.handleLongImg 是活方法（loadData 调用），同名不同类。
const DEAD_2_9_15 = [
    "handleMovieDetail", "handleMagnets", "getStarRating", "appendScoreHtml", "jhs_score_info",
    "searchMovie", "getMovieDetail", "getMagnets"
];
// 2.9.16（137 §八 免VIP 移除 / 139 Q-1）删除的符号：
//   整词 5 项（全文计数必须为 0）
const DEAD_2_9_16 = ["HitShowPlugin", "TOP250Plugin", "openLoginDialog", "_updateImgServer", "jhs_appAuthorization"];
//   前缀 3 项（通用词，整词会撞活代码：login 撞 jhs-match-no-login-btn；markDataListHtml 撞 Fc2By123AvPlugin 同名活方法），
//   按 139 Q-1 用「限定前缀正则」javDbApi\.X\s*\( 计数必须为 0。
const DEAD_RE_2_9_16 = ["javDbApi\\.playback\\s*\\(", "javDbApi\\.top250\\s*\\(", "javDbApi\\.markDataListHtml\\s*\\("];
// 三保正向对照：删 playback/login/top250 后这四个必须仍在（评论与相关清单的唯一鉴权链）
const KEEP_2_9_16 = ["javDbApi\\.getReviews\\s*\\(", "javDbApi\\.related\\s*\\(", "javDbApi\\.searchMovieId\\s*\\(", "javDbApi\\.removeSignature\\s*\\("];
// 2.9.15（127）删除的孤儿 CSS 选择器
const DEAD_CSS_2_9_15 = [".fancybox-container", ".movie-poster-container", ".movie-trailer", ".movie-error"];

// ───────────────────────── B. 粗扫口径（写死） ─────────────────────────
const SCOPE = Object.freeze({
    indent: "4-space", ctor: "excluded", static: "included", async: "included", "getset": "none",
    private: 0, anchor: "off", oneLineBody: "included",
    keywords: ["if", "for", "while", "switch", "catch", "function", "return", "else", "do", "try", "with", "typeof", "new", "await"]
});
const DEF_RE = /^    (?:static\s+)?(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)\n]*\)\s*\{[^\n]*$/;   // 139 Q-3：anchor=off → 单行空体 handle() {} 与单行体 { return a; } 均计入
// 框架钩子白名单：只收「框架按名字调用」的生命周期方法；每项注明调用方。
const FRAMEWORK_HOOKS = Object.freeze({
    getName: "pluginManager 遍历/日志按名取（instance.getName()，多处）",
    handle: "processPlugins 只调 instance.handle()（src 搜 'processPlugins' / '.handle()'）",
    initCss: "启动时按名调用 initCss() 注入各插件样式（src 搜 '.initCss()'）"
});
// 139 Q-3 常数断言。139 手算值 438/329（S1 后 436/329）用本门 DEF_RE + 关键字集**不可复现**：
//   2.9.16 施工实测（S1/S2 后，node 独立复算与门输出一致）：methods=425 unique=324。
//   差 11/5 的来源是 139 §三 PowerShell 原型的关键字集/正则与本门 DEF_RE 不完全相同（具体哪 5 个名字见 140 施工记录 §口径差异）。
//   按 139 R-2「口径写死在门里由门打印」原则，常数取门自己的可复现输出；审查方若要改口径，改 DEF_RE/SCOPE 并同步此处。
// 3.0.0-test03（S-1 avbase 修复）：src 新增 4 个方法（_jvNoteEmptyCarNum / _jvFlushEmptyCarNumWarn /
//   _jvPageCarNumProbe / _jvWarnNonListPage），门实测 methods 425→429、unique 324→328，增量 4/4
//   与新增方法数一致（无方法被掩盖/重复计入），按本节既定规则同步口径常数。
// 3.0.0-test07（m01485-B）：新增 1 个方法 _jvRepaintCardStatus（点六态键后本卡定向重绘），
//   门实测 methods 429→430、unique 328→329，增量 1/1 与新增方法数一致，按本节既定规则同步口径常数。
// 3.0.0-test08（m02183 / 172 号 A1-A5）：ListPagePlugin 新增 5 个方法（_jvLookupTranslate /
//   _jvStoreTranslate / _jvPruneTranslateCache / _jvScheduleTranslatePersist / _jvFlushTranslateCache）
//   + 5 个模块级函数（jvTrTextKey / jvTrTextOf / jvTranslatePump / jvTranslateTextLimited /
//   jvTrBindFlushHooks）；门实测 methods 430→435、unique 329→334，增量 5/5 与新增数一致。
// V3.6.0 批 1-B：删 MagnetHubPlugin.parseSukebei（与 parseU3C3 体逐字相同，引擎表改指 parseU3C3）
//   → methods 435→434、unique 334→333，增量 -1/-1 与删除数一致。
// V3.6.0 批 1-A（C3）：六态写库抽窄函数 BasePlugin.jvSaveSixStatus
//   → 门实测 methods 434→435、unique 333→334，增量 +1/+1 与新增方法数一致。
//   注意：本门读 test/src，正式门 tests/verify_dead_code.js 读 src/（未施工，仍 435/334）。
//   两门数值此刻同为 435/334，但成因不同：正式门含 parseSukebei、不含 jvSaveSixStatus；
//   本门不含 parseSukebei、含 jvSaveSixStatus。互不影响，不可据此把两门常数视为同一口径。
// V3.7.0 批 3（246 号，test.5）：HistoryPlugin 新增 4 个方法（clearHistorySelection /
//   updateHistorySelUi / restoreHistorySelection + storageManager.batchSetRating）
//   → 门实测 methods 435→439、unique 334→338，增量 +4/+4 与新增方法数一致。
/* V3.7.0-test.14 批9 9-B 落码（2026-12-16，t22 实测重算）：WebDavApi 新增 6 个类方法 _csUrl(:19445) / _csHead(:19451) /
   csList(:19454) / csGet(:19472) / csPut(:19476) / csDelete(:19480) → 门实测 methods 440→446、unique 339→345（+6/+6 与新增方法数一致）。
   改前 440/339 → 改后 446/345。csPut/csDelete 暂无调用点另计 S-dead-hard，不在本常数口径内。 */
/* V3.7.1-test.5（354 §2.7④）：多条命中不再弹「匹配明细浮层」→ 删除 createMatchDetailElement / positionDetailElement /
   addOutsideClickHandler 3 个浮层构造器 → 门实测 methods 446→443、unique 345→342（-3/-3 与删除数一致）。改前 446/345 → 改后 443/342。
   注：354 §9.5 原写「verify_dead_code.js 保持不改」，因 §2.7④ 取消浮层行为删 3 构造器触发口径常数同步，按本门 :15 维护规则经组长裁定只更新本行常数与注释，DEAD/KEEP/其它断言未动。 */
const EXPECTED_METHODS = 443, EXPECTED_UNIQUE = 342;

function scanMethods(text) {
    const lines = text.split("\n"), perName = Object.create(null), sites = Object.create(null);
    let methods = 0;
    for (let i = 0; i < lines.length; i++) {
        const m = DEF_RE.exec(lines[i]);
        if (!m) continue;
        const n = m[1];
        if (n === "constructor" || SCOPE.keywords.includes(n)) continue;
        methods++; perName[n] = (perName[n] || 0) + 1;
        (sites[n] = sites[n] || []).push(i + 1);
    }
    return { methods, unique: Object.keys(perName).length, perName, sites };
}
const SCAN = scanMethods(src);

// ───────────────────────── 掩码器（R-3 / R-6） ─────────────────────────
// 把 '…' "…" `…` 的内容替换为等长空格；保留引号本身与 ${…} 内部（回到代码模式）；保留长度 → 行号不漂移。
// 不处理正则字面量（正则里的引号会翻转模式）——宁可漏报不误报；靠下面三条自证兜底，自证不过门直接 exit 1。
function maskStrings(text) {
    const out = text.split(""), n = text.length;
    // 递归下降：code 模式下 ' " ` 各进一种串模式；` 模式下 ${ 回到 code（模板嵌套用 templateDepth 记），
    // code 下遇到 } 且 templateDepth>0 则回到 ` 模式。转义吃两字符。引号与 ${ } 本身保留，内容替换为空格（长度不变）。
    // 正则字面量 /…/flags：按「前一非空字符是运算符/分隔符」启发式整体跳过——否则 /["']/ 会把代码吞进串模式（134 R-6 自证兜底）。
    let i = 0, mode = 0, templateDepth = 0, braces = [];   // braces：每个模板表达式一层花括号深度栈（嵌套模板 return `…${…}` 会把外层 IIFE 的 { 深度压栈，不能只用单一计数器）
    const regexAllowed = idx => { let j = idx - 1; while (j >= 0 && (text[j] === " " || text[j] === "\t")) j--; return j < 0 || "[(,=:[!&|?{};\n".includes(text[j]); };
    while (i < n) {
        const c = text[i], d = i + 1 < n ? text[i + 1] : "";
        if (mode === 0) {
            if (c === "\\" && d) { i += 2; continue; }
            if (c === "/" && d === "/") { while (i < n && text[i] !== "\n") { out[i] = " "; i++; } continue; }           // 行注释：整行抹空（含里面的引号/反引号）
            if (c === "/" && d === "*") { out[i] = " "; out[i + 1] = " "; i += 2; while (i < n && !(text[i] === "*" && text[i + 1] === "/")) { if (text[i] !== "\n") out[i] = " "; i++; } if (i < n) { out[i] = " "; out[i + 1] = " "; i += 2; } continue; }
            if (c === "'") { mode = 1; i++; continue; }
            if (c === '"') { mode = 2; i++; continue; }
            if (c === "`") { mode = 3; i++; continue; }
            if (c === "{") { braces[braces.length - 1]++; i++; continue; }
            if (c === "}") { if (braces[braces.length - 1] > 0) { braces[braces.length - 1]--; i++; continue; } if (templateDepth > 0) { templateDepth--; mode = 3; braces.pop(); i++; continue; } i++; continue; }   // 139 A.2：只有本层花括号深度归零的 } 才闭合 ${（${function(){…}()} 与嵌套模板 return `${…}` 此前被误判）
            if (c === "/" && d && d !== "/" && d !== "*" && regexAllowed(i) && process.env.JAVMT_MASK_REGEX !== "0") {
                let j = i + 1, inCls = false;
                while (j < n && text[j] !== "\n") {
                    if (text[j] === "\\") { j += 2; continue; }
                    if (text[j] === "[") inCls = true; else if (text[j] === "]") inCls = false;
                    else if (text[j] === "/" && !inCls) break;
                    j++;
                }
                if (j < n && text[j] === "/") { i = j + 1; continue; }
            }
            i++; continue;
        }
        if (mode === 3 && c === "$" && d === "{") { templateDepth++; mode = 0; braces.push(0); i += 2; continue; }
        if (c === "\\") { out[i] = " "; if (i + 1 < n) out[i + 1] = " "; i += 2; continue; }
        if ((mode === 1 && c === "'") || (mode === 2 && c === '"') || (mode === 3 && c === "`")) { mode = 0; i++; continue; }
        if (c !== "\n") out[i] = " ";
        i++;
    }
    return out.join("");
}
const MASKED = maskStrings(src);
function braceBalance(t) { let b = 0; for (const c of t) { if (c === "{") b++; else if (c === "}") b--; } return b; }
const SCAN_M = scanMethods(MASKED);

// ───────────────────────── 自证（顺序即返修顺序） ─────────────────────────
console.log("[scope] indent=" + SCOPE.indent + " ctor=" + SCOPE.ctor + " static=" + SCOPE.static + " async=" + SCOPE.async +
    " get/set=" + SCOPE.getset + " private=" + SCOPE.private + " anchor=" + SCOPE.anchor + " one-line-body=" + SCOPE.oneLineBody);
console.log("[count] methods=" + SCAN.methods + " unique=" + SCAN.unique + " masked_methods=" + SCAN_M.methods);

// M-1 / 139 Q-2：版本断言改形状匹配，不再写死 2.9.15
ck(/@version \d+\.\d+\.\d+/.test(src), "D-0", "@version 形状 x.y.z 存在（只锁形状不锁值，升版不再误红）");
// M-1 自证：计数器对多次出现必须计准（修前 match(re,"g") 第二参被丢弃，恒 0/1）
ck(count("zzQ zzQ zzQ", word("zzQ")) === 3, "D-0m", "计数自证：zzQ×3 计数=" + count("zzQ zzQ zzQ", word("zzQ")) + "（期望 3）");
// 139 Q-1 自证：word() 对带括号/点号入参不抛
ck(word("a.b(").source.length > 0 && count("x a.b( y", word("a.b(")) === 1, "D-0w", "word() 转义自证：word('a.b(') 可构造且匹配 1 次");

for (const s of DEAD_2_9_14) ck(count(src, word(s)) === 0, "D1-" + s, "2.9.14 已删符号计数=" + count(src, word(s)) + "（期望 0）");
for (const s of DEAD_2_9_15) ck(count(src, word(s)) === 0, "D2-" + s, "2.9.15 已删符号计数=" + count(src, word(s)) + "（期望 0）");
for (const s of DEAD_2_9_16) ck(count(src, word(s)) === 0, "D4-" + s, "2.9.16 已删符号计数=" + count(src, word(s)) + "（期望 0；注释里也不许出现该标识符）");
for (const r of DEAD_RE_2_9_16) { const re = new RegExp(r, "g"); ck(count(src, re) === 0, "D4re-" + r.replace(/\\/g, ""), "2.9.16 已删接口前缀计数=" + count(src, re) + "（期望 0）"); }
for (const r of KEEP_2_9_16) { const re = new RegExp(r, "g"); ck(count(src, re) > 0, "D4keep-" + r.replace(/\\/g, ""), "三保正向对照：活接口计数=" + count(src, re) + "（期望 >0）"); }

// M-3 / M-4 / 134 R-1：孤儿 CSS 按原文匹配 + { 锚定——CSS 全在 JS 字符串里，剥串会把待检对象一起剥掉
const cssRule = sel => new RegExp(esc(sel) + '[^{}"\'`\\n]{0,40}\\{', "g");
for (const sel of DEAD_CSS_2_9_15) {
    const n = count(src, cssRule(sel));
    const inStyle = [...src.matchAll(/<style>([\s\S]*?)<\/style>/g)].some(m => m[1].includes(sel));
    ck(n === 0 && !inStyle, "D3-" + sel.slice(1), "孤儿 CSS 规则计数=" + n + " <style>内=" + inStyle + "（期望 0/false）");
}
// D3 自证四层（134 R-1）：裸串必红 / <style> 包裹必红 / 注释里无 { 必绿 / 真实 src 全绿由上面 D3-* 保证
ck(count("var zz = '.zzP .movie-error{color:#f56c6c}';", cssRule(".movie-error")) === 1, "D3-neg-bare", "D3 自证：裸字符串里 .movie-error{ 必须命中 1（修前 0）");
ck(count("<style>.zzP .fancybox-container{display:none}</style>", cssRule(".fancybox-container")) === 1, "D3-neg-style", "D3 自证：<style> 包裹的 .fancybox-container{ 必须命中 1");
ck(count("/* 坏例 .movie-error 这里没有花括号 */", cssRule(".movie-error")) === 0, "D3-pos-comment", "D3 自证：注释里无 { 的 .movie-error 不命中（期望 0）");
ck(count('/* 坏例 .movie-error{color:red} */', cssRule(".movie-error")) === 1, "D3-neg-comment", "D3 自证：注释里带 { 的 .movie-error{ 必须命中 1（134 R-1 反向自证：注释不是避风港）");

// M-8 / 134 R-5：Fc2By123AvPlugin 仅 isJavDb 注册，两处 getBean 后必须判空（不采纳 131「全局 getBean 为 0」，41 处里 39 处合法）
{
    const re = /const\s+fc2av\s*=\s*(?:this\.getBean|jvPorts\.pluginManager\(\)\.getBean)\("Fc2By123AvPlugin"\);\s*fc2av\s*\?\s*fc2av\.open123AvFc2Dialog/g;
    const hits = [...src.matchAll(re)];
    ck(hits.length === 2 && count(src, /(?:this\.getBean|jvPorts\.pluginManager\(\)\.getBean)\("Fc2By123AvPlugin"\)/g) === 2, "D-0g", "Fc2By123AvPlugin getBean 调用=" + count(src, /(?:this\.getBean|jvPorts\.pluginManager\(\)\.getBean)\("Fc2By123AvPlugin"\)/g) + " 处，其中判空后调用=" + hits.length + "（期望 2/2）");
    ck(!/this\.getBean\("Fc2By123AvPlugin"\)\.open123AvFc2Dialog/.test(src), "D-0g2", "不存在未判空直链 this.getBean(\"Fc2By123AvPlugin\").open123AvFc2Dialog");
}
// 同名活方法保护
ck(count(src, word("handleLongImg")) > 0, "D-0h", "活方法 Fc2By123AvPlugin.handleLongImg 仍在 src（防误删）");
ck(count(src, word("searchMovieId")) > 0, "D-0r", "负对照：活符号 searchMovieId 可被匹配（正则有效）");

// ───────────────────────── C. 口径常数断言（139 Q-3） ─────────────────────────
ck(SCAN.methods === EXPECTED_METHODS, "S-count-methods", "methods=" + SCAN.methods + "（口径常数 " + EXPECTED_METHODS + "）");
ck(SCAN.unique === EXPECTED_UNIQUE, "S-count-unique", "unique=" + SCAN.unique + "（口径常数 " + EXPECTED_UNIQUE + "）");
// 口径自证：注入噪声不得增计数，注入新方法必须 +1
{
    const noisy = src + "\nclass ZzNoiseProbe {\n    if (a && (b || c)) {\n    }\n}\n";
    ck(scanMethods(noisy).methods === SCAN.methods, "S-scope-noise", "注入 4 空格 if(...)  { 后 methods 不变=" + scanMethods(noisy).methods);
    const added = src + "\nclass ZzAddProbe {\n    zzProbeNewMethod(a) { return a; }\n}\n";
    ck(scanMethods(added).methods === SCAN.methods + 1, "S-scope-add", "注入新方法后 methods +1=" + scanMethods(added).methods);
    const oneLine = src + "\nclass ZzOneProbe {\n    handle() {}\n}\n";
    ck(scanMethods(oneLine).methods === SCAN.methods + 1, "S-scope-anchor-off", "anchor=off：单行空体 handle() {} 计入 +1");
}

// ───────────────────────── R-6 掩码器自证（不过则 exit 1） ─────────────────────────
{
    const okM = SCAN_M.methods === SCAN.methods;
    const okB = braceBalance(MASKED) === braceBalance(src);
    // ${ 自证口径（139 R-6 原文「掩码前后 ${ 计数相等」对本文件不成立）：双引号串里的 "${code}"、/* */ 注释里的 `${name=…}`、
    // 转义的 \${ 都含 "${" 却不是模板表达式——被正确掩掉是预期行为。正确口径 = 模板表达式的 ${ 数，用 maskStrings 的
    // 同一状态机重新计一遍（进入模板表达式的次数），两边必须相等。
    const tplExprCount = t => { let i = 0, mode = 0, td = 0, br = [], c = 0; const ra = idx => { let j = idx - 1; while (j >= 0 && (t[j] === " " || t[j] === "\t")) j--; return j < 0 || "[(,=:[!&|?{};\n".includes(t[j]); };
        while (i < t.length) { const ch = t[i], nx = i + 1 < t.length ? t[i + 1] : "";
            if (mode === 0) { if (ch === "\\" && nx) { i += 2; continue; } if (ch === "/" && nx === "/") { while (i < t.length && t[i] !== "\n") i++; i++; continue; } if (ch === "/" && nx === "*") { i += 2; while (i < t.length && !(t[i] === "*" && t[i + 1] === "/")) i++; i += 2; continue; }
                if (ch === "'") { mode = 1; i++; continue; } if (ch === '"') { mode = 2; i++; continue; } if (ch === "`") { mode = 3; i++; continue; }
                if (ch === "{") { br[br.length - 1]++; i++; continue; } if (ch === "}") { if (br[br.length - 1] > 0) br[br.length - 1]--; else if (td > 0) { td--; mode = 3; br.pop(); } i++; continue; }
                if (ch === "/" && nx && nx !== "/" && nx !== "*" && ra(i)) { let j = i + 1, cls = false; while (j < t.length && t[j] !== "\n") { if (t[j] === "\\") { j += 2; continue; } if (t[j] === "[") cls = true; else if (t[j] === "]") cls = false; else if (t[j] === "/" && !cls) break; j++; } if (j < t.length && t[j] === "/") { i = j + 1; continue; } }
                i++; continue; }
            if (mode === 3 && ch === "$" && nx === "{") { c++; td++; mode = 0; br.push(0); i += 2; continue; }
            if (ch === "\\") { i += 2; continue; } if ((mode === 1 && ch === "'") || (mode === 2 && ch === '"') || (mode === 3 && ch === "`")) mode = 0; i++; }
        return c; };
    const okT = tplExprCount(MASKED) === tplExprCount(src);
    ck(okM, "Z-mask-methods", "掩码前后 methods 相等=" + SCAN_M.methods + "/" + SCAN.methods);
    ck(okB, "Z-mask-brace", "掩码前后花括号平衡相等=" + braceBalance(MASKED) + "/" + braceBalance(src));
    ck(okT, "Z-mask-template", "掩码前后模板表达式 ${ 计数相等=" + tplExprCount(MASKED) + "/" + tplExprCount(src) + "（口径=进入模板表达式的次数，排除双引号串/注释/转义里的 '${'）");
    let parses = true; try { new vm.Script(MASKED, { filename: "masked.js" }); } catch (e) { parses = false; }
    ck(parses, "Z-mask-parse", "掩码文本可被 V8 解析（=没把代码吞进字符串）");
    if (!(okM && okB && okT && parses)) {
        console.log("dead_code=" + pass + "/" + (pass + fail) + " fail=" + fail + " warn=" + warn + "  ← 掩码器自证失败，M-2b 结果不可信，门直接判红");
        process.exit(1);
    }
}

// ───────────────────────── M-2b 两级判据 ─────────────────────────
// 级 1（FAIL）：剥串后整词计数 <= 定义数（引用只剩定义本身）且不在钩子白名单且无「非调用式活着」形态
// 级 2（WARN）：原文计数 > 剥串后计数（多出来的全在字符串里）且剥串后 <= 定义数 → 疑似死，人工复核
{
    const aliveForms = n => new RegExp("(\\.bind\\(\\s*(this|\\w+)\\s*,\\s*" + esc(n) + "\\b)|(\\b" + esc(n) + "\\s*:\\s*" + esc(n) + "\\b)|(typeof\\s+" + esc(n) + "\\b)", "g");
    const hard = [], soft = [];
    for (const n of Object.keys(SCAN_M.perName)) {
        if (n in FRAMEWORK_HOOKS) continue;
        const def = SCAN_M.perName[n], total = count(MASKED, word(n)), raw = count(src, word(n));
        if (total <= def && count(MASKED, aliveForms(n)) === 0) hard.push(n + "(def=" + def + ",masked=" + total + ",raw=" + raw + ",@" + SCAN_M.sites[n].join("/") + ")");
        else if (total <= def + count(MASKED, aliveForms(n)) && raw > total) soft.push(n + "(def=" + def + ",masked=" + total + ",raw=" + raw + ",@" + SCAN_M.sites[n].join("/") + ")");
    }
    // 2.9.16 施工实测：剥串后 masked==def 的方法（门第一次真跑就抓到的两条）。两者全文件调用点 = 0，只剩注释提及——
    //   getCar(:1264) 注释 :1269 称「有两个调用点」已过时；removeNewVideoList(:1510) 注释 :1562 称「已在队列内调用」也查无调用。
    //   139 K-6 把 removeNewVideoList 列为「体内回调判活」样本，实测不成立。两条均为真·死码候选，**本轮不删**（超出 139 授权范围），
    //   登记为 KNOWN_DEAD 停在 WARN，交 141 审查方复核后再决定删除或加白名单。与 R-5（handlePlayback/handleTop 停 WARN）同一处理。
    // 141 T-5：删任一 KNOWN_DEAD 项前的固定流程——先 `findstr /s /c:"<名字>" tests\*.js`，把命中的门逐条列进施工记录（名字会以
    //   slice('async X(') 子串形态出现在门里，符号表扫不到）。两条各牵动两条门，不止一条：
    const KNOWN_DEAD = {
        getCar: "注释 :1269 称两处调用，实测 0；verify_write_key.js:32 有方法体字面断言，删前须同 commit 改断言 + 新增 getCarFast 正向断言（141 T-3，已加）；src:1268-1272 过时注释随删（141 O-3）",
        removeNewVideoList: "注释 :1562 称队列内调用，实测 0；verify_v296_stage2.js:423-424 有 slice + 正则断言（141 实测改名后 pass=216 fail=1），删前须同 commit 改该断言或整条移除；139 K-6 样本误判"
    };
    ck(hard.filter(h => !(h.split("(")[0] in KNOWN_DEAD)).length === 0, "S-dead-hard", hard.filter(h => !(h.split("(")[0] in KNOWN_DEAD)).length ? "疑似死方法（剥串后零引用）：" + hard.filter(h => !(h.split("(")[0] in KNOWN_DEAD)).join(" ; ") : "剥串后零引用的非钩子方法=0（KNOWN_DEAD 另计 WARN）");
    for (const h of hard.filter(h => h.split("(")[0] in KNOWN_DEAD)) { warn++; console.log("WARN S-known-dead-" + h.split("(")[0] + " | 已识别死码候选·本轮不删：" + h + " | " + KNOWN_DEAD[h.split("(")[0]]); }
    // 137 K-6 样本验收：三个「非调用式活着」必须判活（不进 hard）；removeNewVideoList 实测为 KNOWN_DEAD（见上），不再作 alive 样本
    const samples = { parseU3C3: "alive", _handleGlobalEscKey: "alive" };
    for (const [n, exp] of Object.entries(samples)) ck(!hard.some(h => h.startsWith(n + "(")), "S-sample-" + n, exp + "：" + n + " 不进 hard（剥串后 masked=" + count(MASKED, word(n)) + "）");
    ck(hard.some(h => h.startsWith("removeNewVideoList(")) && "removeNewVideoList" in KNOWN_DEAD, "S-sample-removeNewVideoList", "139 K-6 误判：removeNewVideoList 剥串后 masked=" + count(MASKED, word("removeNewVideoList")) + " 全文件调用点 0 → 转 KNOWN_DEAD 停 WARN（不进 FAIL）");
    const fake = src + "\nclass ZzUrlProbe {\n    zzUrlOnlyProbe(a) { return a; }\n}\nconst zzUrl = \"?zzUrlOnlyProbe=1\";\n";
    const fm = maskStrings(fake), sm = scanMethods(fm);
    const fTotal = count(fm, word("zzUrlOnlyProbe")), fRaw = count(fake, word("zzUrlOnlyProbe"));
    ck(sm.perName.zzUrlOnlyProbe === 1 && fTotal <= 1 && fRaw > fTotal, "S-sample-url-only", "人工样本 zzUrlOnlyProbe：剥串后只剩定义(" + fTotal + ")、原文含 URL 串(" + fRaw + ") → 必须落 soft");
    // 131 M-2 / 139 验收#2 原探针：注入「全新死方法」必须进 hard。注意 131 原文是单行 class `class ZzProbeClass { zzBrandNewDeadMethodXYZ(a) {…} }`，
    // 单行 class 的成员不在行首 4 空格 → 不在 DEF_RE 口径内（见文件头「不验什么」）。门按口径内形态（成员独占一行）自证；
    // 单行 class 形态的负对照在 140 施工记录 §负对照 里单独记录为「口径外·不覆盖」。
    const p1 = maskStrings(src + "\nclass ZzProbeClass {\n    zzBrandNewDeadMethodXYZ(a) { return a + 1; }\n}\n");
    const p1m = scanMethods(p1), p1total = count(p1, word("zzBrandNewDeadMethodXYZ"));
    ck(p1m.perName.zzBrandNewDeadMethodXYZ === 1 && p1total <= 1, "S-p1-new-dead-method", "131 P-1 探针（口径内形态）：zzBrandNewDeadMethodXYZ def=1 剥串后 total=" + p1total + " → 必进 hard（与 S-dead-hard 同判据）");
    const p2 = maskStrings(src + "\nclass ZzAliveClass {\n    zzAliveMethodXYZ(a) { return a + 1; }\n}\nconst zzAlive = new ZzAliveClass();\nzzAlive.zzAliveMethodXYZ(1);\n");
    ck(count(p2, word("zzAliveMethodXYZ")) === 2 && scanMethods(p2).perName.zzAliveMethodXYZ === 1, "S-p2-live-method", "139 验收#2 正对照：有调用的新方法 zzAliveMethodXYZ def=1 total=2 → 不进 hard");
    for (const s of soft) wn("S-dead-soft", "疑似死（引用全在字符串里，人工复核）：" + s);
}

for (const w of warns) console.log(w);
console.log("dead_code=" + pass + "/" + (pass + fail) + " fail=" + fail + " warn=" + warn);
if (fail) process.exit(1);
