/* _t3_probe_retry0.js — 一次性探针：验证 gmRequest(opts.retry=0) 经真实 utils.retry 是否真的发请求 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..", "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const lines = src.split("\n");

function sliceLines(from, to) { return lines.slice(from - 1, to).join("\n"); }

// 抽取 Utils.retry 方法体（从 6788 class Utils 内），做成独立对象方法
function extractMethod(text, marker) {
    const i = text.indexOf(marker);
    if (i < 0) throw new Error("marker not found: " + marker);
    // 从 marker 起找方法体起始 '{'，配平花括号
    let j = text.indexOf("{", i + marker.length - 1);
    let depth = 0, k = j;
    for (; k < text.length; k++) {
        const ch = text[k];
        if (ch === "{") depth++;
        else if (ch === "}") { depth--; if (depth === 0) { k++; break; } }
    }
    return text.slice(i, k);
}

const retrySrc = extractMethod(src, "async retry(fun, tryCount = 3)");
const gmreqSrc = extractMethod(src, "async gmRequest(method, url, data = {}, params = {}, headers = {}, noRedirect = !1, opts = null)");

const calls = [];
const sb = {
    console,
    clog: { debug() {}, error() {}, info() {}, warn() {} },
    URLSearchParams, URL, setTimeout, clearTimeout, Promise, Error, JSON, Object, Array, String, Number, Math, Date,
    storageManager: { async getSetting(k, d) { return d; } },
    GM_xmlhttpRequest(opt) { calls.push(opt); setTimeout(() => opt.onload({ status: 200, responseText: '{"success":true,"data":{}}' }), 1); }
};
vm.createContext(sb);
vm.runInContext("const utils = { " + retrySrc + " }; const gmHttp = { " + gmreqSrc + " }; globalThis.__gmHttp = gmHttp;", sb);

(async () => {
    let r;
    try { r = await sb.__gmHttp.gmRequest("GET", "https://example.test/x", null, {}, { A: "1" }, void 0, { retry: 0 }); }
    catch (e) { r = "THREW: " + e; }
    console.log("[probe] retry=0 => GM_xmlhttpRequest calls=" + calls.length + " result=" + JSON.stringify(r));
    calls.length = 0;
    r = await sb.__gmHttp.gmRequest("GET", "https://example.test/x", null, {}, { A: "1" }, void 0, { retry: 3 });
    console.log("[probe] retry=3 => GM_xmlhttpRequest calls=" + calls.length + " result=" + JSON.stringify(r));
})();
