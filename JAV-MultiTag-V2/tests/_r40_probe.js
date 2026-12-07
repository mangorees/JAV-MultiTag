/* R-40 探针：不改 src，只抽取 jvFill/jvIsFc2/jvOpen 三个纯函数，在 vm 里按用户真实设置跑一遍
   三种点击形态（无修饰键 / Ctrl / Shift）× 两类番号（普通 / FC2），输出实际会打开的 URL。
   用途：给「Ctrl+点击 FC2 从跳 javdb 变成跳 fc2cmadb」提供改前/改后实测对照。
   用法：node tests/_r40_probe.js [src 路径]  （默认 ../src/JAV-MultiTag-V2.user.js） */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const srcPath = process.argv[2] || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(srcPath, "utf8");

function slice(startMarker, endMarker) {
    const i = src.indexOf(startMarker);
    if (i < 0) throw new Error("marker not found: " + startMarker);
    const j = src.indexOf(endMarker, i);
    if (j < 0) throw new Error("end marker not found: " + endMarker);
    return src.slice(i, j);
}

const fnFill = slice("function jvFill(tpl, code) {", "\nfunction jvIsFc2");
const fnIsFc2 = slice("function jvIsFc2(code, cfg) {", "\n/* R-36");
const fnOpen = slice("function jvOpen(code, cfg, mode) {", "\n// 批次H #11");

/* 用户真实设置（IndexedDB 实解） */
const CFG = {
    openSite: "https://javdb.com/search?q=${code}",
    secondarySite: "https://www.javbus.com/${code}",
    fc2Site: "https://fc2cmadb.com/articles/?q=${code}",
    fc2CodePattern: "",
    openLinkInSameTab: false,
    selfModKey: "ctrl",
    secondaryModKey: "shift",
    serverUrl: "http://192.168.5.41:8096"
};

const ctx = {
    CFG: CFG,
    opened: [],
    jvLinkCfg: function () { return CFG; },
    jvCfgTruthy: function (v) { return !(v === false || v === "no" || v === 0); },
    GM_openInTab: function (u, opt) { ctx.opened.push({ url: u, bg: !!(opt && opt.active === false) }); },
    window: { open: function (u) { ctx.opened.push({ url: u, bg: false }); } },
    URL: URL,
    String: String,
    RegExp: RegExp,
    console: console
};
vm.createContext(ctx);
vm.runInContext(fnFill + "\n" + fnIsFc2 + "\n" + fnOpen, ctx);
/* 覆盖 jvOpenTab：只记录 (url, bg)，不真开标签 */
vm.runInContext("function jvOpenTab(url, ctrl){ opened.push({url:String(url), bg:!!ctrl}); }", ctx);

const cases = [
    { label: "无修饰键 普通番号", code: "SNOS-442", mode: "main" },
    { label: "无修饰键 FC2 番号", code: "FC2-5018327", mode: "fc2" },
    { label: "Ctrl+点击 普通番号", code: "SNOS-442", mode: "self" },
    { label: "Ctrl+点击 FC2 番号", code: "FC2-5018327", mode: "self" },
    { label: "Shift+点击 普通番号", code: "SNOS-442", mode: "secondary" },
    { label: "Shift+点击 FC2 番号", code: "FC2-5018327", mode: "secondary" },
    { label: "Ctrl+点击 FC2PPV 变体", code: "FC2PPV-5019077", mode: "self" },
    { label: "Ctrl+点击 裸数字(无FC2前缀)", code: "5018327", mode: "self" }
];

console.log("SRC = " + srcPath);
for (const c of cases) {
    ctx.opened.length = 0;
    vm.runInContext("jvOpen(" + JSON.stringify(c.code) + ", CFG, " + JSON.stringify(c.mode) + ");", ctx);
    const got = ctx.opened[0] || { url: "(none)", bg: false };
    console.log(c.label.padEnd(26) + " -> " + got.url + (got.bg ? "  [后台标签]" : ""));
}
console.log("=== DONE ===");
