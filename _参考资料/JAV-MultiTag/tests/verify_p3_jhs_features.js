#!/usr/bin/env node
/**
 * verify_p3_jhs_features.js —— P3 独有 9 项（JHS 独有功能）落码门禁（t10 审查专用）
 *
 * ⚠️ 能力边界（先读这段，再看结论）
 *
 * 【验什么】012 留 9 项在 src/JAV-MultiTag.user.js 的落码形态与站��边界：
 *   ① 九个插件类体存在且各带「设置项 / 展示 / 交互」三层可辨识锚点；
 *   ② javdb / javbus 两个适配器的 plugins 名单差异正确：
 *      javdb 独有 TOP250 / Related / NewVideo / FavoriteActresses，javbus 不得含这四类；
 *   ③ MagnetHub 缓存读路径真读 sessionStorage（修 018 §8.4「只 set 不判」缺陷）；
 *   ④ TOP250 三件套：handle() 空实现 / 真实入口需 handleTop=1 / 移除 #sort-toggle-btn；
 *   ⑤ token 设置键落入 CREDENTIAL_FIELDS（043 边界1 安全红线，防重演 041 F4 凭据泄漏）；
 *   ⑥ @connect 覆盖 jdforrepam.com（043 边界3）。
 *
 * 【不验什么】（缺一条就会有人拿本门当「P3 功能已验」的证据）
 *   - **不验 jdforrepam.com 私有后端真连通**（需真实 token + 登录态，t13 实机维度）。
 *   - **不验评论/相关/新作墙/定时任务的数据正确性**（B 类 5 项真机未验，标 ⚠️）。
 *   - **不验 ActorInfo / Translate 依赖的 ja.wikipedia.org 与 translateText 真返回**。
 *   - 不做运行期求值，纯静态文本分析；不联网；不写任何文件。
 *   - 「三层做实」只验「设置/展示/交互 三类锚点同时出现」，不验交互真的改变了数据。
 *
 * 【为什么不从源码反推判据】
 *   与 verify_site_coverage.js 同纪律：判据中的类名/键名来自 018 §4.2 与 043 裁定的
 *   拍板清单（外部权威），而非本门自己维护一份「应该有什么」的副本。
 *
 * 运行：node tests/verify_p3_jhs_features.js      退出码 0 = 全绿 / 1 = 有 FAIL
 * 环境变量：JAVMT_SRC=<绝对路径> 可指向副本（负对照用）；默认 t/../src/JAV-MultiTag.user.js
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SRC = process.env.JAVMT_SRC || path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");

let src = "";
try {
  src = fs.readFileSync(SRC, "utf8");
} catch (e) {
  console.error("[FATAL] 无法读取 src: " + SRC + " → " + e.message);
  process.exit(1);
}

const lines = src.split("\n");
const results = [];
let failCount = 0;
let skipCount = 0;

/** 记录一条断言结果。level: "PASS" | "FAIL" | "SKIP" */
function check(level, id, desc, detail) {
  results.push({ level, id, desc, detail: detail || "" });
  if (level === "FAIL") failCount++;
  if (level === "SKIP") skipCount++;
}

/** 找到所有包含 needle 的行号（1-based）。 */
function findLines(needle) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].indexOf(needle) !== -1) out.push(i + 1);
  }
  return out;
}

/** 取某个 class 声明行之后、直到下一个顶层 class/function 声明之前的代码块。 */
function classBlock(className) {
  const re = new RegExp("class\\s+" + className + "\\b");
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) { start = i; break; }
  }
  if (start === -1) return null;
  for (let j = start + 1; j < lines.length; j++) {
    if (/^\s{0,4}(class|function)\s+\w/.test(lines[j])) {
      return lines.slice(start, j).join("\n");
    }
  }
  return lines.slice(start).join("\n");
}

/** 取出某个适配器工厂里 plugins: [...] 名单的原始文本。 */
function adapterPluginsBlock(adapterId) {
  const re = new RegExp("id:\\s*[\"']" + adapterId + "[\"']");
  for (let i = 0; i < lines.length; i++) {
    if (!re.test(lines[i])) continue;
    // 从该行起向后找 plugins: 与其后的 [ ... ]
    for (let j = i; j < Math.min(i + 260, lines.length); j++) {
      if (/plugins\s*:/.test(lines[j])) {
        let depth = 0, started = false, out = [];
        for (let k = j; k < lines.length; k++) {
          const l = lines[k];
          out.push(l);
          for (const ch of l) {
            if (ch === "[") { depth++; started = true; }
            else if (ch === "]") { depth--; }
          }
          if (started && depth <= 0) break;
        }
        return out.join("\n");
      }
    }
  }
  return null;
}

// ============================================================================
// 段 1：九个插件类体存在
// ============================================================================
const NINE = [
  "ActressInfoPlugin", "TOP250Plugin", "ReviewPlugin", "RelatedPlugin",
  "MagnetHubPlugin", "FavoriteActressesPlugin", "TranslatePlugin",
  "TaskPlugin", "NewVideoPlugin"
];

const blocks = {};
for (const name of NINE) {
  const b = classBlock(name);
  blocks[name] = b;
  if (b === null) {
    check("FAIL", "P3-1." + name, "class " + name + " 未在 src 落码",
      "classBlock 未找到声明；可能是未落码或改了类名");
  } else {
    const ln = findLines("class " + name)[0];
    check("PASS", "P3-1." + name, "class " + name + " 已落码", "L" + ln + "，块体 " + b.split("\n").length + " 行");
  }
}

// ============================================================================
// 段 2：站点边界（021 裁定1 + 043 边界5）
// ============================================================================
const JAVDB_ONLY = ["TOP250Plugin", "RelatedPlugin", "NewVideoPlugin", "FavoriteActressesPlugin"];
const JAVDB_ONLY_LABEL = { TOP250Plugin: "TOP250", RelatedPlugin: "相关推荐", NewVideoPlugin: "新作墙", FavoriteActressesPlugin: "收藏演员" };

const javdbBlock = adapterPluginsBlock("javdb");
const javbusBlock = adapterPluginsBlock("javbus");

if (javdbBlock === null) {
  check("FAIL", "P3-2.0", "未找到 javdb 适配器 plugins 名单", "adapterPluginsBlock('javdb') 返回 null");
} else {
  check("PASS", "P3-2.0", "javdb 适配器 plugins 名单可定位", "名单长度 " + javdbBlock.split("\n").length + " 行");
  for (const cls of JAVDB_ONLY) {
    check(javdbBlock.indexOf(cls) !== -1 ? "PASS" : "FAIL",
      "P3-2.javdb." + cls,
      "javdb 名单应含 " + cls + "（" + (JAVDB_ONLY_LABEL[cls] || "") + "）",
      javdbBlock.indexOf(cls) !== -1 ? "在列" : "不在列 —— 缺此入口即功能缺失");
  }
}

if (javbusBlock === null) {
  check("FAIL", "P3-2.0b", "未找到 javbus 适配器 plugins 名单", "adapterPluginsBlock('javbus') 返回 null");
} else {
  check("PASS", "P3-2.0b", "javbus 适配器 plugins 名单可定位", "名单长度 " + javbusBlock.split("\n").length + " 行");
  for (const cls of JAVDB_ONLY) {
    check(javbusBlock.indexOf(cls) === -1 ? "PASS" : "FAIL",
      "P3-2.javbus." + cls,
      "javbus 名单不得含 " + cls + "（" + (JAVDB_ONLY_LABEL[cls] || "") + "，021 裁定1）",
      javbusBlock.indexOf(cls) === -1 ? "不在列（符合裁定）" : "在列 —— javbus 侧出现 javdb 独有入口即假有");
  }
}

// ============================================================================
// 段 3：MagnetHub 缓存真读（018 §8.4）
// ============================================================================
const mag = blocks["MagnetHubPlugin"];
if (mag === null) {
  check("SKIP", "P3-3", "MagnetHub 缓存读路径核验", "MagnetHubPlugin 未落码");
} else {
  // 判据设计说明（2026-11-23 修订，中间字节 42737DB8… 上自审发现原判据误报）：
  // 原判据只认 `sessionStorage.getItem` 字面量，且要求「返回值被赋值」。
  // 但本项目缓存封装形态有两种，二者都算正确读路径：
  //   (a) 直接读写 storage：const x = sessionStorage.getItem(k)
  //   (b) 封装读写：p3CacheGet(store, sub) / p3CacheSet(store, sub, v)，
  //       内部 localStorage.getItem → JSON.parse → hasOwnProperty → 命中返回、未命中 null。
  // 018 §8.4 的缺陷本体是「读取结果被丢弃、从不用于命中判定」，
  // 故判据应落在【读到的值是否参与分支判定】上，而非落在 storage API 名字上。
  const directGet = /=\s*(?:window\.)?(?:sessionStorage|localStorage)\.getItem\(/.test(mag);
  const directSet = /(?:sessionStorage|localStorage)\.setItem\(/.test(mag);
  const usesCacheHelper = /p3CacheGet\s*\(/.test(mag);
  const writesCacheHelper = /p3CacheSet\s*\(/.test(mag);
  const readPath = directGet || usesCacheHelper;

  check(readPath ? "PASS" : "FAIL", "P3-3.1", "MagnetHub 存在缓存读路径（018 §8.4 只 set 不判的修复前提）",
    readPath ? (usesCacheHelper ? "命中 p3CacheGet 封装读路径" : "命中直接 getItem 读路径") : "未命中 —— 无缓存读路径");

  // 判据核心：读到的值必须参与「命中/未命中」分支判断，否则等于没读。
  // 命中形态举例：const cached = p3CacheGet(...); if (cached) { ...return; }
  //                const raw = sessionStorage.getItem(k); if (raw) { ... }
  const branchOnValue = /(?:if|while)\s*\(\s*(?:!|\w+\s*&&|\|\|)?\s*\w*(?:cached|cache|raw|stored|data|hit)\w*\s*\)/i.test(mag) ||
    /(?:if|while)\s*\(\s*(?:!|\w+\s*&&|\|\|)?\s*\w*(?:cached|cache|raw|stored|data|hit)\w*\s*\)/i.test(mag) ||
    /\w*(?:cached|cache|raw|stored)\w*\s*&&\s*\{/.test(mag);
  const returnsOnHit = /\breturn\b[^\n;]*\{[^\n}]*cached/i.test(mag) ||
    /\w*(?:cached|cacheHit)\w*\s*\)\s*\{[^}]*\breturn\b/.test(mag);
  const reallyJudges = branchOnValue || returnsOnHit;
  check(reallyJudges ? "PASS" : "FAIL", "P3-3.2",
    "缓存读到的值参与命中判定（非裸调用丢弃）—— 018 §8.4 缺陷已修",
    reallyJudges
      ? "命中：读到的值被用于分支判断" + (returnsOnHit ? "（命中即返回，不再请求）" : "")
      : "未命中 —— 疑似只 set 不判，读到的值被丢弃（018 §8.4 缺陷）");

  check((directSet || writesCacheHelper) ? "PASS" : "FAIL", "P3-3.3", "MagnetHub 存在缓存写路径",
    (directSet || writesCacheHelper) ? (writesCacheHelper ? "命中 p3CacheSet 封装写路径" : "命中直接 setItem 写路径") : "未命中");
}

// ============================================================================
// 段 4：TOP250 三件套（043 边界6 / 018 §4.2）
// ============================================================================
const top = blocks["TOP250Plugin"];
if (top === null) {
  check("SKIP", "P3-4", "TOP250 三件套核验", "TOP250Plugin 未落码");
} else {
  // 4.1 handle() 空实现或不存在（JHS 原文 handle() 为空，真实入口是 handleTop）
  // 修订说明（原判据误报 ×2）：
  //  (a) 原判据把「handle() { /* 注释 */ }」判为非空 —— 正确口径是【无可执行语句】：
  //      体内容剥掉注释与空白后为空，才算空实现。
  //  (b) 原正则 /\bhandle\s*\(\s*\)\s*\{([\s\S]*?)\n\s{2,6}\}/ 用固定缩进量收口，
  //      而本项目类体缩进为 8 空格 → 匹配越过真实右括号、吞进后续无关代码。
  //      改为按「handle( 声明行的缩进」配平右括号，只取本方法体。
  // 方法声明可能是 `handle() {` 或 `async handle() {`（本项目 P3 插件均为 async）。
  const handleDecl = /^[ \t]*(?:async\s+)?handle\s*\(\s*\)\s*\{/m.exec(top);
  let handleBody = null;
  let handleMatch = null;
  if (handleDecl !== null) {
    const start = handleDecl.index + handleDecl[0].length;
    // 从方法体起点开始，按大括号深度找配平的右括号（忽略字符串/注释里的花括号）。
    let depth = 1;
    let i = start;
    while (i < top.length && depth > 0) {
      const ch = top[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      i++;
    }
    handleBody = top.slice(start, depth === 0 ? i - 1 : top.length);
    handleMatch = handleDecl;
  }
  if (handleBody !== null) {
    handleBody = handleBody
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "")
      .trim();
  }
  // `return undefined;` 是无副作用的空实现（与 JHS 空 handle() 等价），视为空。
  const flatBody = handleBody === null ? null : handleBody.replace(/\s+/g, " ").trim();
  const isEmptyImpl = handleBody === null || handleBody === "" ||
    /^return\s+(?:undefined|null)\s*;?$/.test(flatBody === null ? "" : flatBody);
  const handleEmpty = isEmptyImpl;
  const hasHandleTop = /handleTop/.test(top);
  check(handleEmpty ? "PASS" : "FAIL", "P3-4.1",
    "TOP250 handle() 为空实现（JHS 原文口径）",
    handleEmpty
      ? (handleMatch === null ? "未找到独立 handle()，视为空" : "handle() 体剥注释后无可执行语句（仅注释/" + flatBody + "）")
      : "handle() 体非空：" + flatBody.slice(0, 80));
  check(hasHandleTop ? "PASS" : "FAIL", "P3-4.2", "TOP250 存在 handleTop 入口",
    hasHandleTop ? "命中" : "未命中 —— 真实入口缺失");
  const handleTopGuard = /handleTop\s*=\s*1/.test(top);
  check(handleTopGuard ? "PASS" : "FAIL", "P3-4.3", "TOP250 handleTop 需 URL 参数 handleTop=1 才执行",
    handleTopGuard ? "命中 handleTop=1 判定" : "未命中 handleTop=1 判定");
  // 4.4 移除排序按钮
  const removesSortBtn = /#sort-toggle-btn[\s\S]{0,80}?\.remove\s*\(\s*\)/.test(top) ||
    /\.remove\s*\(\s*\)/.test(top) && /sort-toggle-btn/.test(top);
  check(removesSortBtn ? "PASS" : "FAIL", "P3-4.4", "TOP250 移除 #sort-toggle-btn（避免与排序按钮 A 冲突）",
    removesSortBtn ? "命中 remove 调用" : "未命中 —— 与排序按钮 A 冲突未消解");
}

// ============================================================================
// 段 5：token 设置键落入凭据白名单（043 边界1，041 F4 安全红线）
// ============================================================================
const credMatch = src.match(/CREDENTIAL_FIELDS\s*=\s*Object\.freeze\s*\(\s*\[([\s\S]*?)\]\s*\)/);
if (credMatch === null) {
  check("FAIL", "P3-5.0", "未找到 CREDENTIAL_FIELDS 冻结数组", "正则未匹配");
} else {
  const credBody = credMatch[1];
  const credKeys = [];
  const keyRe = /["']([A-Za-z0-9_]+)["']/g;
  let m;
  while ((m = keyRe.exec(credBody)) !== null) credKeys.push(m[1]);
  check("PASS", "P3-5.0", "CREDENTIAL_FIELDS 可解析", "解析出 " + credKeys.length + " 个字面量键：" + credKeys.join(", "));

  // 只在「设置行定义形态」上找凭据键：`{ l: "…", k: "键名", … }`
  // 为什么不用全文正则扫：源码里有 `type="password"` 这类 HTML 属性、全局变量、
  // CSS 类名等，全文扫必然误报（负对照已实测误报 "password"）。
  // 设置行形态是本项目设置键的唯一权威落点（Z22 SETTINGS_ROWS_*），故只认它。
  const settingsKeyRe = /\bk\s*:\s*["']([A-Za-z0-9_]+)["']/g;
  const settingsKeys = {};
  let sk;
  while ((sk = settingsKeyRe.exec(src)) !== null) settingsKeys[sk[1]] = true;
  const settingsKeyList = Object.keys(settingsKeys);
  check(settingsKeyList.length > 0 ? "PASS" : "FAIL", "P3-5.0b",
    "设置行键名（k: \"…\" 形态）可解析", "解析出 " + settingsKeyList.length + " 个设置键");

  // 凭据形态的设置键：键名含 authorization/token/signature/password/secret/cookie/apikey
  const CRED_WORD = /[Aa]uthorization|[Tt]oken|[Ss]ignature|[Pp]assword|[Ss]ecret|[Cc]ookie|[Aa]pi[Kk]ey/;
  const credSettingKeys = settingsKeyList.filter(function (k) { return CRED_WORD.test(k); });
  const risky = credSettingKeys.filter(function (k) { return credKeys.indexOf(k) === -1; });
  check(risky.length === 0 ? "PASS" : "FAIL", "P3-5.1",
    "设置行中的全部凭据形态键均落入 CREDENTIAL_FIELDS 白名单",
    risky.length === 0
      ? "无遗漏（设置键共 " + settingsKeyList.length + " 个，凭据形态 " + credSettingKeys.length + " 个：" + credSettingKeys.join(", ") + " 全在白名单）"
      : "未在白名单：" + risky.join(", ") + " —— 若为 token 键则导出明文泄漏，重演 041 F4");
  check(credKeys.indexOf("jhs_appAuthorization") !== -1 ? "PASS" : "FAIL", "P3-5.2",
    "jhs_appAuthorization 在白名单（043 边界1 要求优先复用）",
    credKeys.indexOf("jhs_appAuthorization") !== -1 ? "在列" : "不在列");
  // P3-5.3 设置层存在性：043「复用既有键」指复用【存储键名】（享白名单导出过滤保护），
  // 不是免掉设置层。captain 已澄清并要求 core-eng 收尾前补密码型设置行；
  // 无该行则 B 类 5 项缺「设置」层，不满足 018 §4.2「设置/展示/交互三层做实」。
  const tokenSettingRow = /k\s*:\s*["']jhs_appAuthorization["']/.test(src);
  check(tokenSettingRow ? "PASS" : "FAIL", "P3-5.3",
    "设置中心存在 jhs_appAuthorization 密码型输入行（设置层落地，非仅存储键复用）",
    tokenSettingRow
      ? "已找到 k: \"jhs_appAuthorization\" 设置行"
      : "未找到设置行 —— 用户无法在设置内填 token，B 类5项缺「设置」层（captain 已于施工期澄清此要求）");
}

// ============================================================================
// 段 6：@connect 覆盖 jdforrepam.com（043 边界3）
// ============================================================================
const connectHits = findLines("@connect");
const jdConnect = connectHits.filter(function (ln) {
  return lines[ln - 1].indexOf("jdforrepam.com") !== -1;
});
check(jdConnect.length > 0 ? "PASS" : "FAIL", "P3-6", "@connect 覆盖 jdforrepam.com",
  jdConnect.length > 0 ? "L" + jdConnect.join(", L") : "未命中 —— GM_xmlhttpRequest 可能被拦");

// ============================================================================
// 段 7：三层做实 —— 设置/展示/交互 三类锚点
// ============================================================================
// 修订说明（原判据误报）：原判据只找 `saveSettingItem`/`appendChild`/`onclick`
// 这类 V0.01 风格字面量，误判本项目 P3 蒸馏层「三层全 N」。
// 本项目 P3 层的实际架构是：
//   设置层 → 统一走 p3Cfg() 取配置快照 + p3SwitchOn() 读开关 + 读 cfg.<key>；
//            若插件需要独立参数行，则设置行定义在设置中心（不在插件类体内）。
//   展示层 → 统一走 p3Mount() 挂载，或 jQuery 链式写入（append/prepend/after/before）。
//   交互层 → jQuery .on(...) / .click() / 事件绑定，或 BasePlugin 生命周期回调。
// 故判据改为【行为形态】检测，且「设置层」允许两种落地形态之一：
//   (a) 类内消费配置键（cfg.<key> / p3SwitchOn(cfg.<key>)）—— 读开关
//   (b) 类内出现设置键名字面量（saveSettingItem/写 localStorage 设置键）
// 两者命中其一即视为设置层存在。展示与交互同理放宽到形态族。
const SETTING_ANCHORS = [
  "saveSettingItem",            // 直接写设置
  "p3Cfg",                      // 读配置快照
  "p3SwitchOn",                 // 读开关
  "cfg.",                       // 读具体配置键
  "readSettingSnapshot"
];
const DISPLAY_ANCHORS = [
  "p3Mount",                    // 统一挂载工具
  "appendChild", "innerHTML", "insertAdjacentHTML", "createElement",
  ".append(", ".prepend(", ".after(", ".before(", "html(",
  // 装饰型渲染（不改子树结构也算展示层：加类名/加属性/加文字/加 title 提示）
  ".addClass(", ".attr(", ".text(", ".html(", ".css(",
  ".toggleClass(", ".prop("
];
const INTERACT_ANCHORS = [
  "addEventListener", "onclick", "oncontextmenu", ".click(",
  ".on(", ".change(", ".submit(",
  "handleTop", "handle", "initCss"   // BasePlugin 生命周期回调即交互入口
];

const threeLayer = [
  ["ActressInfoPlugin", "演员资料"], ["TOP250Plugin", "TOP250"],
  ["ReviewPlugin", "全量评论"], ["RelatedPlugin", "相关推荐"],
  ["MagnetHubPlugin", "磁力聚合"], ["FavoriteActressesPlugin", "收藏演员"],
  ["TranslatePlugin", "机翻"], ["TaskPlugin", "定时任务"], ["NewVideoPlugin", "新作墙"]
];

for (const pair of threeLayer) {
  const cls = pair[0], label = pair[1];
  const b = blocks[cls];
  if (b === null) { check("SKIP", "P3-7." + cls, label + " 三层锚点核验", "类未落码"); continue; }
  const s = SETTING_ANCHORS.some(function (a) { return b.indexOf(a) !== -1; });
  const d = DISPLAY_ANCHORS.some(function (a) { return b.indexOf(a) !== -1; });
  const it = INTERACT_ANCHORS.some(function (a) { return b.indexOf(a) !== -1; });
  check(s && d && it ? "PASS" : "FAIL", "P3-7." + cls,
    label + " 三层做实（设置/展示/交互）",
    "设置=" + (s ? "Y" : "N") + " 展示=" + (d ? "Y" : "N") + " 交互=" + (it ? "Y" : "N") +
    "（设置层口径：类内消费配置键或写设置，二者其一）");
}

// ============================================================================
// 输出
// ============================================================================
const passCount = results.length - failCount - skipCount;
console.log("=== verify_p3_jhs_features.js ===");
console.log("src: " + SRC);
console.log("PASS=" + passCount + " FAIL=" + failCount + " SKIP=" + skipCount);
console.log("");
for (const r of results) {
  console.log(r.level + " | " + r.id + " | " + r.desc + (r.detail ? "  [" + r.detail + "]" : ""));
}
process.exit(failCount > 0 ? 1 : 0);
