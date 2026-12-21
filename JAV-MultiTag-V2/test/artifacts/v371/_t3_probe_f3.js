/* _t3_probe_f3.js — 一次性探针：真实 jvJdAppClassify 对 gmRequest 2xx 解析体（无 status 包装）的判定 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..", "..", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
function body(name) {
    const i = src.indexOf("function " + name + "(");
    let j = src.indexOf("{", i), d = 0, k = j;
    for (; k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}") { d--; if (d === 0) { k++; break; } } }
    return src.slice(i, k);
}
const sb = { isFinite, JSON, Object, Array, String, Number };
vm.createContext(sb);
vm.runInContext(body("jvJdAppClassify") + "\nglobalThis.C = jvJdAppClassify;", sb);
const envelope = { success: true, data: { device_id: "dev-reg-001", device_secret: "reg-secret-001" } };
const r1 = sb.C(Object.assign({ status: 200 }, envelope), { method: "POST", registration: true });
const r2 = sb.C({ status: 200, data: envelope }, { method: "POST", registration: true });
const r3 = sb.C({ status: 200, responseText: JSON.stringify(envelope) }, { method: "POST", registration: true });
console.log("[F3] classify({status:200, ...envelope}) =>", JSON.stringify(r1));
console.log("[F3] classify({status:200, data:envelope}) =>", JSON.stringify(r2));
console.log("[F3] classify({status:200, responseText:JSON.envelope}) =>", JSON.stringify(r3));
