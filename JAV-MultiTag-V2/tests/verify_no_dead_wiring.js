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

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail > 0 ? 1 : 0);
