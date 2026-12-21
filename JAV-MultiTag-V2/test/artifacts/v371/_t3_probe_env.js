/* _t3_probe_env.js — M5 临时探针：验证 _javdb_v2_real_env.js 宿主在真实函数上的行为（不是交付门，只是写门前的接口探路） */
"use strict";
const E = require("../../tests/_javdb_v2_real_env.js");
(async () => {
    const env = E.makeEnv();
    E.clearNets();
    const { id, secret } = { id: "dev-1", secret: "sec-1" };
    let mode = "register";
    E.setNetResponder((req) => {
        if (mode === "register") {
            if (req.url.endsWith("/api/v2/devices")) return E.okJson(200, { success: true, data: { device_id: id, device_secret: secret } });
            const u = new URL(req.url);
            if (u.pathname.includes("/reviews")) return E.okJson(200, { success: true, data: { reviews: [{ id: 1, username: "u", content: "c", score: 3 }], pagination: { has_next: false } } });
        }
        return E.okJson(200, { success: false, action: "DeviceExpired" });
    });
    console.log("typeof env.jvJdAppRegisterOnce=", typeof env.jvJdAppRegisterOnce, "ensure=", typeof env.jvJdAppEnsureDevice, "read=", typeof env.jvJdAppRead);
    const p = env.jvJdAppEnsureDevice();
    console.log("A register calls after 1=", E.nets.length, E.nets.map(n => n.method + " " + n.url));
    const d = await p;
    console.log("B device=", JSON.stringify(d), "gm=", JSON.stringify(env.__gm));
    const v = E.verifySignedRequest(E.nets[0], { id: env.jvJdAppProfile.appId, secret: env.jvJdAppProfile.appSecret }, "POST");
    console.log("C reg sig ok=", v.ok, "headers=", JSON.stringify(E.nets[0].headers));
    // 5 并发 + 清空 GM
    E.resetEnv(env); E.clearNets(); for (const k of Object.keys(env.__gm)) delete env.__gm[k];
    let regCount = 0;
    E.setNetResponder((req) => { regCount++; if (req.url.endsWith("/api/v2/devices")) return E.okJson(200, { success: true, data: { device_id: "dev-c", device_secret: "sec-c" } }); return E.okJson(200, { success: false }); });
    const rs = await Promise.all([1, 2, 3, 4, 5].map(() => env.jvJdAppEnsureDevice()));
    console.log("D concurrent reg posts=", regCount, "same=", rs.every(r => r.id === rs[0].id), "nets=", E.nets.length);
    // 失败→pending 清理
    E.resetEnv(env); E.clearNets(); for (const k of Object.keys(env.__gm)) delete env.__gm[k];
    E.setNetResponder(() => E.okJson(500, { success: false }));
    let e1 = null; try { await env.jvJdAppEnsureDevice(); } catch (e) { e1 = e; }
    let e2 = null; try { await env.jvJdAppEnsureDevice(); } catch (e) { e2 = e; }
    console.log("E fail1=", e1 && e1.jvKind, "msg=", e1 && e1.message.slice(0, 60), "fail2=", !!e2, "nets=", E.nets.length, "gmkeys=", Object.keys(env.__gm));
    // DeviceExpired → 重登记 → 重放
    for (const k of Object.keys(env.__gm)) delete env.__gm[k];
    env.__gm[env.__dbConsts.JV_JD_APP_DEVICE_KEY] = JSON.stringify({ id: "old-d", secret: "old-s" });
    E.resetEnv(env); E.clearNets(); E.setClockOffset(0);
    let phase = 0;
    E.setNetResponder((req) => {
        const u = new URL(req.url);
        if (u.pathname.includes("/reviews")) {
            phase++;
            if (phase === 1) return E.okJson(200, { success: false, action: "DeviceExpired" });
            return E.okJson(200, { success: true, data: { reviews: [], pagination: { has_next: false } } });
        }
        return E.okJson(200, { success: true, data: { device_id: "new-d", device_secret: "new-s" } });
    });
    const r = await env.javDbApi.getReviews("ABC-123", 1, 20);
    console.log("F nets=", E.nets.map(n => n.method + " " + n.url + " dev=" + (n.headers["X-JD-Device"] || n.headers["X-JD-Key"])), "len=", r.length, "hasNext=", r.hasNext);
    // 冷确域
    console.log("G health=", JSON.stringify(env.__health));
})().catch(e => { console.error("PROBE FATAL", e); process.exit(1); });
