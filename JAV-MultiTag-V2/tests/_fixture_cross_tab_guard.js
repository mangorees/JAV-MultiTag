/* tests/_fixture_cross_tab_guard.js —— verify_cross_tab_guard.js 的「反误红 + 负向自证」夹具
 *
 * 用途（非静态门、不进 CI 口径，与 _probe_/_patch_ 同族）：
 *   在内存里按 notes/V0.01/079 §3.1 六项合成**三种语义等价、字形不同**的参考实现：
 *     A 早退式   ：if (document.hidden) { 暂存; return; } + 独立补跑函数 + 内联 setTimeout
 *     B 分支式   ：if (document.hidden) { 暂存 } else { 重活 } + 切入点 A/B 混用 + 独立 flush + Promise 链
 *     C 反向式   ：if (!document.hidden) { 重活 } else { 暂存 } + handler 先调 stage、后 doFilter
 *   门对三者都必须全绿 —— 否则门锁的是「字形」而不是「语义」，会逼 implementer 照抄形状。
 *   ⚠ 夹具只存在于内存，**从不写 src/**，不是施工产物，也不是实现建议。
 *
 * 用法：node tests/verify_cross_tab_guard.js --fixture   （三种写法全绿 + 变异全红）
 *       node tests/_fixture_cross_tab_guard.js           （自检夹具可生成、可编译）
 */
"use strict";
const fs = require("fs");
const path = require("path");
const SRC = path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");

function must(t, anchor, label) {
  if (t.indexOf(anchor) < 0) throw new Error("ANCHOR_MISSING: " + label + " :: " + anchor.slice(0, 70));
  return anchor;
}
function repl(t, anchor, next) { must(t, anchor, "repl"); return t.replace(anchor, next); }

var OLD_RX =
  '    if ("refresh" === dataType) {\n' +
  '        const listPagePlugin = window.pluginManager.getBean("ListPagePlugin");\n' +
  '        await listPagePlugin.doFilter();\n' +
  '        const historyPlugin = window.pluginManager.getBean("HistoryPlugin");\n' +
  '        historyPlugin.tableObj && historyPlugin.tableObj.setData();\n' +
  '        const newVideoPlugin = window.pluginManager.getBean("NewVideoPlugin");\n' +
  '        if (newVideoPlugin) {\n' +
  '            newVideoPlugin.showNewVideoCount().then();\n' +
  '            newVideoPlugin.loadData();\n' +
  '        }\n' +
  '    } else';

var HEAVY =
  '            const listPagePlugin = window.pluginManager.getBean("ListPagePlugin");\n' +
  '            if (!listPagePlugin) return;\n' +
  '            await listPagePlugin.doFilter();\n' +
  '            const historyPlugin = window.pluginManager.getBean("HistoryPlugin");\n' +
  '            historyPlugin.tableObj && historyPlugin.tableObj.setData();\n' +
  '            const newVideoPlugin = window.pluginManager.getBean("NewVideoPlugin");\n' +
  '            if (newVideoPlugin) {\n' +
  '                newVideoPlugin.showNewVideoCount().then();\n' +
  '                newVideoPlugin.loadData();\n' +
  '            }\n';

/* ---------- 三种写法共用的模块级声明 ---------- */
var DECLS =
  'let __jvPendingRemoteDelta = null;\n' +
  'let __jvSyncDirtyWhileHidden = false;\n' +
  'let __jvRefreshWhileHidden = false;\n' +
  'let _refreshPending = null;\n';

var APPLY_FN =
  'async function jvSyncApplyPending(){\n' +
  '  if (document.hidden) return;\n' +
  '  const ch = __jvPendingRemoteDelta;\n' +
  '  if (!ch) return;\n' +
  '  __jvPendingRemoteDelta = null; __jvSyncDirtyWhileHidden = false;\n' +
  '  const cur = await storageManager.getCarList();\n' +
  '  const mirror = window.__jvSyncMirror||{};\n' +
  '  const r = jvApplyDeltaToList(cur, ch, mirror);\n' +
  '  if (r.changed) {\n' +
  '    await storageManager.forage.setItem(storageManager.car_list_key, r.list);\n' +
  '    Object.keys(ch).forEach(function(c){ mirror[c] = ch[c]; });\n' +
  '    window.__jvSyncMirror = mirror;\n' +
  '    window.clean_cacheCarList && window.clean_cacheCarList();\n' +
  '    window.refresh && window.refresh();\n' +
  '  }\n' +
  '}\n';

function patch(src, variant) {
  var t = src;

  /* ---- 项①：隐藏期只暂存 ---- */
  if (variant === "C") {
    t = repl(t, '  const changes = delta.changes||{}; if(!Object.keys(changes).length) return;',
      '  const changes = delta.changes||{}; if(!Object.keys(changes).length) return;\n' +
      '  if (!document.hidden) {\n' +
      '    /* 可见：正常合并写库（原逻辑，见函数体后半） */\n' +
      '  } else {\n' +
      '    __jvPendingRemoteDelta = Object.assign(__jvPendingRemoteDelta || {}, changes);\n' +
      '    __jvSyncDirtyWhileHidden = true;\n' +
      '    return;\n' +
      '  }');
  } else if (variant === "B") {
    t = repl(t, '  try{\n    const cur = await storageManager.getCarList();',
      '  try{\n' +
      '    if (document.hidden) {\n' +
      '      __jvPendingRemoteDelta = Object.assign(__jvPendingRemoteDelta || {}, changes);\n' +
      '      __jvSyncDirtyWhileHidden = true;\n' +
      '      return;\n' +
      '    } else {\n' +
      '    const cur = await storageManager.getCarList();');
    t = repl(t, "  }catch(e){ jvSyncWarn('\u8de8\u7ad9\u540c\u6b65\u5408\u5e76\u5931\u8d25', e); }",
      '    }\n' +
      "  }catch(e){ jvSyncWarn('\u8de8\u7ad9\u540c\u6b65\u5408\u5e76\u5931\u8d25', e); }");
  } else {
    t = repl(t, '  const changes = delta.changes||{}; if(!Object.keys(changes).length) return;',
      '  const changes = delta.changes||{}; if(!Object.keys(changes).length) return;\n' +
      '  if (document.hidden) {\n' +
      '    __jvPendingRemoteDelta = Object.assign(__jvPendingRemoteDelta || {}, changes);\n' +
      '    __jvSyncDirtyWhileHidden = true;\n' +
      '    return;\n' +
      '  }');
  }

  /* ---- 模块级声明 + 补跑 + visibilitychange 接线 ---- */
  var boot = DECLS + APPLY_FN;
  if (variant === "B") {
    boot +=
      'document.addEventListener("visibilitychange", function(){\n' +
      '  if (document.hidden) return;\n' +
      '  Promise.resolve().then(function(){ return jvSyncApplyPending(); }).then(function(){\n' +
      '    if (window.__jvRefreshWhileHidden) { window.__jvRefreshWhileHidden = false; return jvApplyRefreshFlush(); }\n' +
      '  }).catch(function(){});\n' +
      '});\n';
  } else if (variant === "C") {
    boot +=
      'function jvOnVisible(){\n' +
      '  if (document.hidden) return;\n' +
      '  jvSyncApplyPending();\n' +
      '  if (window.__jvRefreshWhileHidden) {\n' +
      '    window.__jvRefreshWhileHidden = false;\n' +
      '    const lp = window.pluginManager && window.pluginManager.getBean("ListPagePlugin");\n' +
      '    if (lp && lp.doFilter) lp.doFilter();\n' +
      '  }\n' +
      '}\n' +
      'document.addEventListener("visibilitychange", jvOnVisible);\n';
  } else {
    boot +=
      'document.addEventListener("visibilitychange", function(){\n' +
      '  if (document.hidden) return;\n' +
      '  try{ jvSyncApplyPending(); }catch(e){}\n' +
      '  try{\n' +
      '    if (window.__jvRefreshWhileHidden) {\n' +
      '      window.__jvRefreshWhileHidden = false;\n' +
      '      const lp = window.pluginManager && window.pluginManager.getBean("ListPagePlugin");\n' +
      '      if (lp && lp.doFilter) lp.doFilter();\n' +
      '    }\n' +
      '  }catch(e){}\n' +
      '});\n';
  }
  t = repl(t, 'async function jvSyncStartup(){', boot + 'async function jvSyncStartup(){');

  /* ---- 项②③④：接收端 ---- */
  must(t, OLD_RX, "receiver-refresh-branch");
  var newRx;
  if (variant === "B") {
    newRx =
      '    if ("refresh" === dataType) {\n' +
      '        if (document.hidden) { window.__jvRefreshWhileHidden = true; storageManager.cacheCarList && (storageManager.cacheCarList = null); return; }\n' +
      '        if (_refreshPending) clearTimeout(_refreshPending);\n' +
      '        _refreshPending = setTimeout(jvApplyRefreshFlush, 300);\n' +
      '    } else';
    t = repl(t, 'const senderChannel = new BroadcastChannel("jhs-channel");',
      'async function jvApplyRefreshFlush(){\n' +
      '    _refreshPending = null;\n' +
      '    const listPagePlugin = window.pluginManager.getBean("ListPagePlugin");\n' +
      '    if (!listPagePlugin) return;\n' +
      '    await listPagePlugin.doFilter();\n' +
      '    const historyPlugin = window.pluginManager.getBean("HistoryPlugin");\n' +
      '    historyPlugin.tableObj && historyPlugin.tableObj.setData();\n' +
      '    const newVideoPlugin = window.pluginManager.getBean("NewVideoPlugin");\n' +
      '    if (newVideoPlugin) {\n' +
      '        newVideoPlugin.showNewVideoCount().then();\n' +
      '        newVideoPlugin.loadData();\n' +
      '    }\n' +
      '}\n' +
      'const senderChannel = new BroadcastChannel("jhs-channel");');
  } else if (variant === "C") {
    newRx =
      '    if ("refresh" === dataType) {\n' +
      '        if (!document.hidden) {\n' +
      '            if (_refreshPending) clearTimeout(_refreshPending);\n' +
      '            _refreshPending = setTimeout(async function(){\n' +
      '                _refreshPending = null;\n' +
      HEAVY +
      '            }, 300);\n' +
      '        } else {\n' +
      '            window.__jvRefreshWhileHidden = true;\n' +
      '            storageManager.cacheCarList && (storageManager.cacheCarList = null);\n' +
      '        }\n' +
      '    } else';
  } else {
    newRx =
      '    if ("refresh" === dataType) {\n' +
      '        if (document.hidden) { window.__jvRefreshWhileHidden = true; storageManager.cacheCarList && (storageManager.cacheCarList = null); return; }\n' +
      '        if (_refreshPending) clearTimeout(_refreshPending);\n' +
      '        _refreshPending = setTimeout(async function(){\n' +
      '            _refreshPending = null;\n' +
      HEAVY +
      '        }, 300);\n' +
      '    } else';
  }
  t = repl(t, OLD_RX, newRx);

  /* ---- 项⑤：jvCheckEmbyItem 入口短路 ---- */
  if (variant === "C") {
    t = repl(t, 'async function jvCheckEmbyItem(code, settings) {\n    const c = String(code == null ? "" : code).trim();',
      'async function jvCheckEmbyItem(code, settings) {\n    if (!document.hidden) {} else { return; }\n    const c = String(code == null ? "" : code).trim();');
  } else {
    t = repl(t, 'async function jvCheckEmbyItem(code, settings) {\n    const c = String(code == null ? "" : code).trim();',
      'async function jvCheckEmbyItem(code, settings) {\n    if (document.hidden) return undefined;\n    const c = String(code == null ? "" : code).trim();');
  }

  /* ---- 项⑥：全量兜底扫描降频 ---- */
  var iv = '        if (now - jvLastFullScanAt < JV_FULL_SCAN_MIN_MS) nodes = jvCollectScanRoots(roots, sel);';
  if (variant === "C") {
    t = repl(t, iv,
      '        const interval = JV_FULL_SCAN_MIN_MS;\n' +
      '        if (now - jvLastFullScanAt < interval) nodes = jvCollectScanRoots(roots, sel);\n' +
      '        if (document.hidden && now - jvLastFullScanAt < 30000) nodes = jvCollectScanRoots(roots, sel);');
  } else {
    t = repl(t, iv,
      '        const interval = document.hidden ? 30000 : JV_FULL_SCAN_MIN_MS;\n' +
      '        if (now - jvLastFullScanAt < interval) nodes = jvCollectScanRoots(roots, sel);');
  }

  return t;
}

var DESCR = {
  A: "\u65e9\u9000\u5f0f\uff1aif(hidden){暂存;return} + 独立补跑函数 + 内联 setTimeout",
  B: "\u5206\u652f\u5f0f\uff1aif(hidden){暂存}else{重活} + 独立 flush 函数 + Promise 链 + 具名 handler",
  C: "\u53cd\u5411\u5f0f\uff1aif(!hidden){重活}else{暂存} + handler 先调 stage 后 doFilter + 三元改写"
};

function build(variant) {
  var src = fs.readFileSync(SRC, "utf8");
  return patch(src, variant || "A");
}
function describe(variant) { return DESCR[variant] || ""; }

module.exports = { build: build, describe: describe, patch: patch, variants: ["A", "B", "C"] };

if (require.main === module) {
  var origin = fs.readFileSync(SRC, "utf8");
  var bad = 0;
  ["A", "B", "C"].forEach(function (v) {
    try {
      var f = build(v);
      var delta = f.split("\n").length - origin.split("\n").length;
      new Function(f);
      console.log("夹具 " + v + " 生成 OK：" + origin.split("\n").length + " 行 → " + f.split("\n").length + " 行（+" + delta + "），整体可编译");
    } catch (e) {
      bad++;
      console.log("夹具 " + v + " 失败：" + e.message);
    }
  });
  process.exitCode = bad ? 1 : 0;
}
