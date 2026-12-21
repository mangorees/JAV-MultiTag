"use strict";
const vm = require("vm");
const E = require("../../tests/_javdb_v2_real_env.js");
(async () => {
    const env = E.makeEnv();
    E.clearNets();
    E.setNetResponder((req) => E.okJson(200, { success: true, data: { ok: 1 } }));
    try { const r = await env.__gmHttp.gmRequest("GET", "https://jdforrepam.com/api/v1/x", null, {}, {}, void 0, { retry: 0 }); console.log("gmRequest ok", JSON.stringify(r)); }
    catch (e) { console.log("gmRequest threw", e && e.message, e && e.jvKind, typeof e); }
    console.log("nets=", E.nets.length, E.nets.map(n => n.method + " " + n.url).join(" | "));
    console.log("typeof jvJdAppSend=", typeof env.jvJdAppSend);
    const req = env.jvJdAppBuildRequest("/v2/devices", {}, "POST", true);
    console.log("build=", req.url.href, JSON.stringify(req.body));
    const cred = { id: env.jvJdAppProfile.appId, secret: env.jvJdAppProfile.appSecret };
    try { const h = await env.jvJdAppHeaders(cred, "POST", req.url, req.body, true); console.log("headers ok", Object.keys(h).join(",")); } catch (e) { console.log("headers threw", e.message); }
    E.clearNets();
    try { const sent = await env.jvJdAppSend("POST", "/v2/devices", {}, cred, true); console.log("send ok", JSON.stringify(sent.cls)); } catch (e) { console.log("send threw", e.message, e.jvKind, "nets=", E.nets.length); }
    console.log("raw gmRequest source tail:", E.srcPieces.gmreqSrc.slice(-400).replace(/\n/g, " "));
})();
