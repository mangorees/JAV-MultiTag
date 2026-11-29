/* gen092.js —— 批次1 五类等价变换变体生成器（notes/V0.01/092 §6 复现脚本）
   用法（在项目根目录 JAV-MultiTag-V2/ 下）：node tests/_092_variants/gen092.js
   读取 src/JAV-MultiTag-V2.user.js，写 tests/_092_variants/*.user.js
   自检：打印每个变体的 字节 / 行 / sha256，与 notes/V0.01/092 §2 总表逐项对照。 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..");
const SRC = path.join(ROOT, "src", "JAV-MultiTag-V2.user.js");
const OUT = path.join(ROOT, "tests", "_092_variants");
fs.mkdirSync(OUT, { recursive: true });
const base = fs.readFileSync(SRC, "utf8");
const sha = b => crypto.createHash("sha256").update(b).digest("hex").toUpperCase();
const V = [
  { id: "V1_rename", cat: "改名", pairs: [[
    "        const interval = document.hidden ? 30000 : JV_FULL_SCAN_MIN_MS;\n        if (now - jvLastFullScanAt < interval) nodes",
    "        const jvScanIntervalMs = document.hidden ? 30000 : JV_FULL_SCAN_MIN_MS;\n        if (now - jvLastFullScanAt < jvScanIntervalMs) nodes"]] },
  { id: "V2_extract", cat: "抽函数", pairs: [[
    "    const newVideoPlugin = window.pluginManager.getBean(\"NewVideoPlugin\");\n    if (newVideoPlugin) {\n        newVideoPlugin.showNewVideoCount().then();\n        newVideoPlugin.loadData();\n    }\n}\n",
    "    jvRemoteRefreshNewVideoBadge();\n}\nfunction jvRemoteRefreshNewVideoBadge() {\n    const newVideoPlugin = window.pluginManager.getBean(\"NewVideoPlugin\");\n    if (newVideoPlugin) {\n        newVideoPlugin.showNewVideoCount().then();\n        newVideoPlugin.loadData();\n    }\n}\n"]] },
  { id: "V3_reverse", cat: "反向式", pairs: [[
    "    if (!listPagePlugin) return;\n    await listPagePlugin.doFilter();\n    const historyPlugin = window.pluginManager.getBean(\"HistoryPlugin\");\n    historyPlugin.tableObj && historyPlugin.tableObj.setData();\n    const newVideoPlugin = window.pluginManager.getBean(\"NewVideoPlugin\");\n    if (newVideoPlugin) {\n        newVideoPlugin.showNewVideoCount().then();\n        newVideoPlugin.loadData();\n    }\n}",
    "    if (listPagePlugin) {\n        await listPagePlugin.doFilter();\n        const historyPlugin = window.pluginManager.getBean(\"HistoryPlugin\");\n        historyPlugin.tableObj && historyPlugin.tableObj.setData();\n        const newVideoPlugin = window.pluginManager.getBean(\"NewVideoPlugin\");\n        if (newVideoPlugin) {\n            newVideoPlugin.showNewVideoCount().then();\n            newVideoPlugin.loadData();\n        }\n    }\n}"]] },
  { id: "V4_split", cat: "合写空判", pairs: [[
    "  const ch = __jvPendingRemoteDelta;\n  if (!ch || !Object.keys(ch).length) return;",
    "  const ch = __jvPendingRemoteDelta;\n  if (!ch) return;\n  if (!Object.keys(ch).length) return;"]] },
  { id: "V5_named", cat: "裸数字", pairs: [[
    "/* 项③ 接收端 300ms 合并窗口句柄（在 §5 使用，声明必须落在模块顶层，故与本块同处）。 */\nlet _refreshPending = null;",
    "const JV_REFRESH_MERGE_MS = 300;\n/* 项③ 接收端 300ms 合并窗口句柄（在 §5 使用，声明必须落在模块顶层，故与本块同处）。 */\nlet _refreshPending = null;"], [
    "        _refreshPending = setTimeout(jvRemoteRefreshFlush, 300);",
    "        _refreshPending = setTimeout(jvRemoteRefreshFlush, JV_REFRESH_MERGE_MS);"]] },
];
const BB = Buffer.from(base, "utf8");
console.log("基底 bytes=" + BB.length + " lines=" + (base.match(/\n/g) || []).length + " sha=" + sha(BB));
for (const v of V) {
  let t = base;
  for (const [o, n] of v.pairs) {
    const c = t.split(o).length - 1;
    if (c !== 1) throw new Error(v.id + " 命中数=" + c + " ≠ 1，拒绝生成");
    t = t.replace(o, n);
  }
  const f = path.join(OUT, v.id + ".user.js");
  fs.writeFileSync(f, t);
  const b = fs.readFileSync(f);
  console.log(v.id.padEnd(12) + v.cat.padEnd(6) + String(b.length).padStart(9) + "B" +
    String((t.match(/\n/g) || []).length).padStart(7) + "L  " + sha(b));
}