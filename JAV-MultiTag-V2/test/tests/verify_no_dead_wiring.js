#!/usr/bin/env node
/**
 * verify_no_dead_wiring.js —— V2 六态"定义即挂载"死链门（从归档同名门精简改造）
 *
 * 背景：旧项目头号反模式 = "有定义、门全绿、但对外不可达"（057 复盘 D3：详情页六态按钮
 *       只搬定义零调用）。本门盯住六态施工的每个关键符号：不仅要有定义，还必须真被消费
 *       （挂载/调用/接线）。孤立定义 = FAIL。
 *
 * 验什么：静态文本里每个六态符号的出现次数 ≥ 该符号语义要求的最小消费数。
 *   定义 1 处 + 消费 ≥1 处 = ≥2；事件/方法族要求更高。
 * 不验：运行期正确性、真机注入（真机另验）。零第三方依赖，纯 fs。
 *
 * 运行：node tests/verify_no_dead_wiring.js
 *   JAVMT_SRC 可指向被测副本（负对照）。exit 0 = 无 FAIL；1 = 有 FAIL。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const SRC = process.env.JAVMT_SRC
  ? path.resolve(process.env.JAVMT_SRC)
  : path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const T = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
const count = (s) => (T.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length;
function need(id, sym, min, why) {
  const c = count(sym);
  if (c >= min) { pass++; console.log(`  [PASS] ${id} ${sym} ×${c} (≥${min}) | ${why}`); }
  else { fail++; console.log(`  [FAIL] ${id} ${sym} ×${c} (需≥${min}) | ${why}`); }
}

console.log("== V2 六态定义-消费配对核查 ==");
// 状态枚举：定义1 + switch写入2 + 判定/reduce/角标等多处
need("W-1", "Status_NO_RES", 10, "noRes 状态枚举须有多处消费（写入/判定/reduce/角标）");
need("W-2", "Status_WAIT_DOWN", 10, "waitDown 状态枚举须有多处消费");
// 角标样式：TAG_STYLES 定义 + 角标链引用
need("W-3", "IS_NO_RES", 2, "IS_NO_RES 定义 + 角标优先级链引用（防只定义不挂）");
need("W-4", "IS_WAIT_DOWN", 2, "IS_WAIT_DOWN 定义 + 角标优先级链引用");
// 计数器：__publicField + 初始化 + 递增 + 统计表
need("W-5", "currentPageNoResourceCount", 4, "noRes 计数器 定义/初始化/递增/统计表四处");
need("W-6", "currentPageWaitDownCount", 4, "waitDown 计数器 定义/初始化/递增/统计表四处");
// 详情页 one 方法：定义 + 事件绑定 + showStatus 消费
need("W-7", "noResOne", 3, "noResOne 定义+事件+快捷键消费（D3 教训）");
need("W-8", "waitDownOne", 3, "waitDownOne 定义+事件+快捷键消费");
// 详情页按钮：HTML + 事件 + showStatus 映射
need("W-9", "noResBtn", 10, "noResBtn HTML/事件/showStatus 多处挂载");
need("W-10", "waitDownBtn2", 10, "waitDownBtn2 HTML/事件/showStatus 多处挂载（避开原 waitDownBtn）");
// 列表卡快捷按钮：javdb+javbus HTML + 事件委托 + 分派
need("W-11", "noResBtn", 10, "列表卡 noResBtn 双站 HTML + 事件委托 + 分派");
// 阶段1 P0 安全：定义 + 挂载调用
need("W-12", "importDataSafe", 3, "importDataSafe 定义+两处导入挂载");
need("W-13", "exportDataSafe", 3, "exportDataSafe 定义+两处导出挂载");
need("W-14", "GM_setClipboard", 2, "GM_setClipboard @grant + 复制番号使用");
// 反向自证：这两个旧符号不应出现在 V2（出现=误移植旧架构）
function absent(id, sym, why) {
  const c = count(sym);
  if (c === 0) { pass++; console.log(`  [PASS] ${id} ${sym} 不存在 (×0) | ${why}`); }
  else { fail++; console.log(`  [FAIL] ${id} ${sym} ×${c} (应为0) | ${why}`); }
}
console.log("\n== 反向自证（旧项目符号不该混入 JHS 基底） ==");
absent("W-15", "buildStatusButtonsHtml", "旧项目重架构符号不该进 V2");
absent("W-16", "mountDetailStatusButtons", "旧项目符号（D3 假挂载源头）不该进 V2");

console.log("\n== 新站符号可解析性（五站深度巡检两 bug 防复发） ==");
// Bug1: JhsError 类在 JHS 基底未定义——若有引用必须有定义，否则空番号兜底抛未捕获异常
const jhsErrUses = count("JhsError");
const jhsErrDefs = count("class JhsError") + count("function JhsError");
if (jhsErrUses === 0 || jhsErrDefs > 0) {
  pass++; console.log(`  [PASS] W-17 JhsError 引用×${jhsErrUses}/定义×${jhsErrDefs} | 无未定义类引用`);
} else {
  fail++; console.log(`  [FAIL] W-17 JhsError 引用×${jhsErrUses} 但无类定义×${jhsErrDefs} | 空番号兜底会抛未捕获 ReferenceError`);
}
// Bug2: getBean 可能返回 undefined（新站未注册插件），链式调用会崩——必须判空
absent("W-18", 'getBean("WangPan115MatchPlugin").matchMovieList', "新站未注册 115 插件，链式调用会崩，必须 getBean 判空");
need("W-19", "_wpMatch", 1, "doFilter 处 matchMovieList 先判空再调用");
need("W-20", "_wpMatch2", 1, "enable115Match change 处 matchMovieList 先判空再调用");

console.log("\n== V2.7.2 多站点接线核查（定义即消费，防「注册了但没接线」） ==");
// jvCardOf：定义 1 + 至少 8 处委托替换（ListPage×3 / 热键×1 / CoverButton×5）
need("W-21", "jvCardOf", 10, "jvCardOf 定义 + 委托调用点（新站卡片无 .item，必须走 adapter.itemSelector）");
// 新站封面按钮键：定义 + addSvgBtn 分流 + 谐注释
need("W-22", "addSvgBtnNewSite", 3, "addSvgBtnNewSite 定义 + addSvgBtn 分流 + 调用");
need("W-23", "jv-newsite-toolbox", 2, "新站 tool-box 样式类 定义 + 注入 + 幂等查询");
// adapter 新字段：必须有声明方，否则 addSvgBtnNewSite 会静默 return
need("W-24", "toolBoxAnchor", 4, "toolBoxAnchor 字段 消费×2 + avbase 声明 + onejav 声明");
need("W-25", "extraPlugins", 5, "extraPlugins 字段 注册循环消费 + 至少两站声明");
need("W-26", "JV_EXTRA_PLUGIN_CLASSES", 2, "白名单表 定义 + 消费（禁止裸 eval 按名注册）");
// 轻量站 clog 判空：jvClogCall 定义 + Setting/History 多出口
need("W-27", "jvClogCall", 10, "jvClogCall 定义 + SettingPlugin/HistoryPlugin/保存处等消费（R-20 教训）");
// 底线入口全站化：门禁必须同时含 isNewSite 与 isLightSite
const entryGate = /if \(!isNewSite && !isLightSite\) return;/.test(T);
if (entryGate) { pass++; console.log("  [PASS] W-28 jvEnsureNewSiteEntries 门禁已放开到轻量站"); }
else { fail++; console.log("  [FAIL] W-28 jvEnsureNewSiteEntries 门禁仍只认 isNewSite | 轻量站底线按钮会缺席"); }
// 反向自证：新站分支不得残留写死的 .item 就近查找（jvCardOf 内部兜底 + javdb 专属分支 属允许）
// 先把块注释整段剥掉再数，避免把说明文字当成代码（W-29 首轮就栽在这上面）。
const CODE_ONLY = T.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map(function (l) {
  return l.replace(/\/\/.*$/, "");
});
const hardItemLines = CODE_ONLY.filter(function (l) {
  return /closest\(["']\.item["']\)/.test(l);
});
// 允许 2 处：① jvCardOf 内部的 javdb 兜底；② replaceHdImg 的 isJavDb 专属分支（javdb 本就有 .item）
if (hardItemLines.length <= 2) { pass++; console.log(`  [PASS] W-29 委托链已无写死 closest(".item")（仅剩 ${hardItemLines.length} 处既定兜底）`); }
else { fail++; console.log(`  [FAIL] W-29 仍有 ×${hardItemLines.length} 处写死 closest(".item") | 新站卡片命中不了，按钮点了取不到番号`); }

console.log("\n== V2.7.3 多站点接线核查（T2/T3 增量） ==");
// hdCover：定义（adapter 声明）+ replaceHdImg 新站分支消费；未声明的站整段跳过
need("W-30", "hdCover", 2, "B4 封面换源：adapter 自报 hdCover + replaceHdImg 新站分支消费");
// otherSiteAnchor：adapter 声明 + OtherSitePlugin 三级回落消费（实测 T2 六站 movie-panel-info 命中 0）
need("W-31", "otherSiteAnchor", 7, "B11 第三方站源：6 个 T2 站声明 + OtherSitePlugin 回落取用");
need("W-32", "_resolveOtherSiteHost", 2, "B11 注入锚点三级回落函数 定义 + 调用");
// 轻量站 L2 六态热键：自建绑定（绝不能走 ListPagePlugin，轻量站 getSelector 必抛）
need("W-33", "jvBindLightSiteHotKey", 2, "T3-L2：轻量站六态热键绑定 定义 + 启动 IIFE 调用");
const l2Gate = /enableImageHotKey/.test(T) && /jvLightSiteIsL2/.test(T);
if (l2Gate) { pass++; console.log("  [PASS] W-34 轻量站热键沿用 enableImageHotKey 总开关"); }
else { fail++; console.log("  [FAIL] W-34 轻量站热键未接总开关 | 用户关掉热键后仍会被触发"); }
// A8 新站列表页按钮组 + A9 新站跳页控件
need("W-35", "jv-newsite-list-btns", 2, "A8：新站列表页按钮组 注入 + 幂等查询");
need("W-36", "jv-newsite-jump-page", 2, "A9：新站跳页控件 注入 + 幂等查询");
// Fc2Plugin 判空：新站未注册 Fc2Plugin 时不得裸调（openWaitCheck / openFavorite / ReviewPlugin 三处）
// 计数前剥掉块注释，否则 adapter/白名单里的说明文字会被误当成代码（同 W-29 教训）。
const CODE_NO_BC = T.replace(/\/\*[\s\S]*?\*\//g, "");
const bareFc2 = (CODE_NO_BC.match(/getBean\(["']Fc2Plugin["']\)\.openFc2Page/g) || []).length;
if (bareFc2 === 0) { pass++; console.log("  [PASS] W-37 getBean(\"Fc2Plugin\").openFc2Page 裸调 ×0 | 新站/javbus 未注册该 bean，裸调必 TypeError"); }
else { fail++; console.log(`  [FAIL] W-37 仍有 ×${bareFc2} 处 getBean("Fc2Plugin").openFc2Page 裸调 | 未注册 bean 的站点会 TypeError`); }
need("W-38", '_fc2', 4, "Fc2Plugin 先取再判空，无 bean 时退化 window.open");
/* V2.7.3 D7：NavBarPlugin 在 T2/T3 上不可用（强依赖 javdb 的 #navbar-menu-hero / #search-keyword），
   故 D7 取其唯一站点无关项——以图识图入口，挂进新站/轻量站的统一按钮盒。
   门禁锁三件事：①按钮 HTML 存在；②有 click 委托接线（ImageRecognitionPlugin 无 handle，必须外部调 open()）；
   ③委托是一次性绑定（防重复注册 listener 造成一次点击开多个弹层）。 */
need("W-39", "jv-newsite-imgsearch-btn", 2, "D7：识图入口 按钮 HTML + click 委托（两处即可：注入一次、委托一次）");
need("W-40", "jvU3_NewsiteImgSearchBound", 2, "D7：识图委托一次性绑定守卫（写 + 判）");
need("W-41", 'getBean("ImageRecognitionPlugin")', 1, "D7：识图入口必须真取到 bean 才能 open()");

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail > 0 ? 1 : 0);
