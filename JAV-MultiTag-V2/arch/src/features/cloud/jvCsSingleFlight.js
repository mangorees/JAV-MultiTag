async function jvCsSingleFlight(fn) {
    if (typeof navigator === "undefined" || !navigator.locks || !navigator.locks.request) return jvCsLeaseRun(fn);
    return navigator.locks.request("jvAutoBackup", { ifAvailable: true }, async (lock) => {
        if (!lock) return { ran: false, reason: "同 origin 锁被占" };
/* === V3.7.0 批9 9-B-4：云端副本编排（同步轮）===
   状态落点（266 号 0-8）：replicaId 落本 origin localStorage；影子落本 origin IndexedDB（jv_cs_shadow_v1，
   43,914 条的版本元可达数 MB，localStorage 5MB 配额装不下）；二者都带 jv_cs_ 前缀，故随 9-C-1 出库排除。 */
const JV_CS_REPLICA_ID_KEY = "jv_cs_replica_id_v1";
const JV_CS_FAIL_KEY = "jv_cs_fail_v1";
const JV_CS_PULL_MAX = 8;            /* 每轮最多拉取的其他副本份数，超出只取 seq 最大的 8 份 */
const JV_CS_KEEP_SELF = 5;           /* 本机只保留最近 5 份 */
const JV_CS_PRUNE_MAX = 2;           /* 每轮最多 2 次 DELETE */
const JV_CS_BACKOFF_MIN = [1, 2, 4, 8, 30];
function jvCsLocalGet(key, def) { try { const v = window.localStorage.getItem(key); return v === null ? def : v; } catch (e) { jvWarn("S5 catch@jvCsLocalGet:L16184", e); return def; } }
function jvCsLocalSet(key, val) { try { window.localStorage.setItem(key, String(val)); return true; } catch (e) { jvWarn("S5 catch@jvCsLocalSet:L16185", e); return false; } }
function jvCsSelfReplicaId() {
    let id = jvCsLocalGet(JV_CS_REPLICA_ID_KEY, "");
    if (!id) { id = "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); jvCsLocalSet(JV_CS_REPLICA_ID_KEY, id); }
    return id;
}
async function jvCsShadowRead() {
    try { const o = await storageManager.forage.getItem(JV_CS_SHADOW_KEY); return (o && typeof o === "object" && o.v === 1) ? o : null; } catch (e) { jvWarn("S5 catch@jvCsShadowRead:L16192", e); return null; }
}
async function jvCsShadowWrite(sh) { try { await storageManager.forage.setItem(JV_CS_SHADOW_KEY, sh); return true; } catch (e) { jvWarn("S5 catch@jvCsShadowWrite:L16194", e); return false; } }
/* 失败退避：连败次数落 localStorage，下次可跑时刻 = 现在 + 1/2/4/8/30 分钟。 */
function jvCsFailRecord() { const n = (Number(jvCsLocalGet(JV_CS_FAIL_KEY, "0")) || 0) + 1; jvCsLocalSet(JV_CS_FAIL_KEY, String(n)); return n; }
function jvCsFailClear() { jvCsLocalSet(JV_CS_FAIL_KEY, "0"); }
function jvCsBackoffMin(n) { return JV_CS_BACKOFF_MIN[Math.min(Math.max(Number(n) || 1, 1), JV_CS_BACKOFF_MIN.length) - 1]; }
/* 本机字段图：以上次影子为基点，当前值变了才把 c 加 1；本地已删的番号落墓碑（远端旧值不得复活它）。 */
function jvCsLocalFieldMap(carList, shadow, selfId) {
    const base = (shadow && shadow.car && typeof shadow.car === "object") ? shadow.car : {}, out = {}, seen = {};
    (Array.isArray(carList) ? carList : []).forEach((it) => {
        if (!it || typeof it !== "object") return;
        const cn = String(it.carNum == null ? "" : it.carNum);
        if (!cn) return;
        seen[cn] = 1;
        out[cn] = {};
        JV_CS_FIELDS.forEach((f) => {
            const prev = (base[cn] && jvCsIsVer(base[cn][f])) ? jvCsVerNorm(base[cn][f]) : null;
            const v = (it[f] == null) ? "" : it[f];
            const changed = !prev || jvCsSerOf(prev.v) !== jvCsSerOf(v);
            out[cn][f] = { c: (prev ? Number(prev.c) || 0 : 0) + (changed ? 1 : 0), id: selfId, v: v, del: false };
        });
    });
    Object.keys(base).forEach((cn) => {
        if (seen[cn]) return;
        const e = base[cn] || {};
        out[cn] = {};
        JV_CS_FIELDS.forEach((f) => { if (jvCsIsVer(e[f])) { const p = jvCsVerNorm(e[f]); out[cn][f] = { c: (Number(p.c) || 0) + 1, id: selfId, v: p.v, del: true }; } });
    });
    return out;
}
/* 远端字段图：云端载荷是纯值，版本取整份封套的 (counter, replicaId)。 */
function jvCsRemoteFieldMap(payload, meta) {
    const car = (payload && payload.car && typeof payload.car === "object") ? payload.car : {}, out = {};
    const c = Number(meta && meta.counter) || 0, id = String((meta && meta.id) || "");
    Object.keys(car).forEach((cn) => {
        const e = car[cn] || {};
        out[cn] = {};
        JV_CS_FIELDS.forEach((f) => { out[cn][f] = { c: c, id: id, v: (e[f] == null) ? "" : e[f], del: false }; });
    });
    return out;
}
/* 本机集合成员：新增/复活才把 c 加 1，本地删掉的 key 落墓碑。 */
function jvCsLocalMembers(raw, shadowArr, selfId) {
    const base = {};
    (Array.isArray(shadowArr) ? shadowArr : []).forEach((m) => { const n = jvCsMemberNorm(m); if (n) base[n.key] = n; });
    const out = [], seen = {};
    jvCsPayloadMembers(raw).forEach((n) => {
        seen[n.key] = 1;
        const p = base[n.key], changed = !p || p.del === true;
        out.push({ key: n.key, c: (p ? Number(p.c) || 0 : 0) + (changed ? 1 : 0), id: selfId, del: false });
    });
    Object.keys(base).forEach((k) => { if (seen[k] || base[k].del === true) return; out.push({ key: k, c: (Number(base[k].c) || 0) + 1, id: selfId, del: true }); });
    return out;
}
/* 本机四组集合的原始值（读 forage，不经会触发副作用的公共口）。 */
async function jvCsLocalRawSets() {
    const sm = storageManager, g = async (k) => { try { return (await sm.forage.getItem(k)) || []; } catch (e) { jvWarn("S5 catch@jvCsLocalRawSets:L16249", e); return []; } };
    return { favAct: await g(sm.favorite_actresses_key), kwTitle: await g(sm.filter_keyword_title_key), kwReview: await g(sm.filter_keyword_review_key), tags: await g(sm.highlighted_tags_key) };
}
/* 成员数组 → 写回库里的原始形态：把成员还原成 key 串（影子/云端载荷只存 {key,c,id,del}）。 */
function jvCsMembersToRaw(arr) {
    return (Array.isArray(arr) ? arr : []).filter((m) => m && m.del !== true).map((m) => m.key);
}
/* 把合并结果变成 jvCsWriteScopeNoSync 认的 payload：records 只给 car_list，四集合各给一个键。 */
function jvCsMergedToPayload(mergedFields, mergedSets, selfPayload) {
    const carList = Object.keys(mergedFields).map((cn) => {
        const e = mergedFields[cn] || {};
        return { carNum: cn, status: e.status && e.status.del !== true ? e.status.v : "", rating: e.rating && e.rating.del !== true ? e.rating.v : "", remark: e.remark && e.remark.del !== true ? e.remark.v : "" };
    });
    return {
        car_list: carList,
        favorite_actresses: jvCsMembersToRaw(mergedSets.favAct),
        filter_keyword_title: jvCsMembersToRaw(mergedSets.kwTitle),
        filter_keyword_review: jvCsMembersToRaw(mergedSets.kwReview),
        highlighted_tags: jvCsMembersToRaw(mergedSets.tags)
    };
}
/* === V3.7.0 批9 9-B-4：同步轮（编排层）===
   八步固定序：单飞包裹 → 列目录 → 拉取他人最新（≤8 份）→ 封套校验（非法归 skipped 不写本地）→
   合并 → 写回（基线复核不一致则放弃本轮不写）→ 上传自己的（csPut 后必须 csGet 回读比对）→ 清理（≤2 DELETE，只删自己）。
   任一步失败即停手并退避，绝不半写；整轮对 JV_SYNC_DELTA_KEY 零写入。 */
async function jvCsSyncRound(api, opts) {
    const o = (opts && typeof opts === "object") ? opts : {};
    const selfId = String(o.selfId || jvCsSelfReplicaId());
    const folder = String(o.folder || JV_CS_SYNC_FOLDER);
    const res = await jvCsSingleFlight(async () => jvCsRoundBody(api, { selfId: selfId, folder: folder, dryRun: o.dryRun === true }));
    if (!res || res.ran !== true) return { ran: false, reason: (res && res.reason) || "lease", requests: 0 };
    return res.value;
}
async function jvCsRoundBody(api, o) {
    const t0 = Date.now(), req = { list: 0, get: 0, put: 0, del: 0 };
    if (!api || typeof api.csList !== "function" || typeof api.csGet !== "function" || typeof api.csPut !== "function") return { ran: true, ok: false, reason: "api 未就绪", requests: req };
    /* 步骤 2：列目录（1 次 PROPFIND）。失败即停，不进后续任何请求。 */
    let dir;
    try { dir = await api.csList(o.folder); req.list++; } catch (e) { jvWarn("S5 catch@jvCsRoundBody:L16287", e); return { ran: true, ok: false, reason: "列目录失败", requests: req, backoffMin: jvCsBackoffMin(jvCsFailRecord()) }; }
    const files = (Array.isArray(dir) ? dir : []).filter((f) => JV_CS_REPLICA_FILE_RE.test(String((f && f.name) || "")));
    /* 步骤 3：按副本分组，seq 最大的那份优先；他人副本最多取 8 份（超出只留 seq 最大的 8 个）。 */
    const byId = {}, selfFiles = [];
    files.forEach((f) => {
        const m = /^replica-([A-Za-z0-9._-]+)-(\d+)\.json$/.exec(String(f.name)), id = m[1], seq = Number(m[2]);
        if (id === o.selfId) { selfFiles.push({ name: String(f.name), seq: seq }); return; }
        const cur = byId[id];
        if (!cur || cur.seq < seq) byId[id] = { name: String(f.name), seq: seq, id: id };
    });
    const others = Object.keys(byId).map((k) => byId[k]).sort((a, b) => (b.seq - a.seq) || (a.id < b.id ? -1 : 1)).slice(0, JV_CS_PULL_MAX);
    const plan = { selfId: o.selfId, folder: o.folder, others: others, selfFiles: selfFiles };
    if (o.dryRun === true) return { ran: true, ok: true, dryRun: true, requests: req, plan: plan, ms: Date.now() - t0 };
    /* 步骤 4-5：拉取 + 校验 + 合并（非法封套归 skipped，不写本地）。 */
    const mg = await jvCsRoundMerge(api, o, plan, req);
    /* 步骤 6：写回前基线复核 —— 重读 car_list，与合并时的基点长度不一致说明本轮期间库被别处改过，放弃本轮不写。 */
    const now = await storageManager.getCarListRO();
    if ((Array.isArray(now) ? now.length : 0) !== mg.carListLen) return { ran: true, ok: false, reason: "基线变化，放弃本轮", requests: req, skipped: mg.skipped, ms: Date.now() - t0 };
    const changed = mg.remotes.length > 0;
    let wrote = false;
    if (changed) {
        /* 三次写回各走一次 noSync 写回器（car_list 只写 1 次 ⇒ PING ≤ 1；全程对 JV_SYNC_DELTA_KEY 零写入）。
           rules 范围只带云端两个关键词键，不夹带 code_filter_rule_list（不上云）。 */
        await jvCsWriteScopeNoSync("records", { car_list: mg.payload.car_list });
        await jvCsWriteScopeNoSync("actors", { favorite_actresses: mg.payload.favorite_actresses, highlighted_tags: mg.payload.highlighted_tags });
        await jvCsWriteScopeNoSync("rules", { filter_keyword_title: mg.payload.filter_keyword_title, filter_keyword_review: mg.payload.filter_keyword_review });
        wrote = true;
    }
    /* 步骤 7：上传自己的（csPut 后必须 csGet 回读比对）；失败即停手、不写影子。 */
    const push = await jvCsRoundPush(api, o, plan, req, { payload: jvCloudPayloadFrom(mg.payload.car_list, mg.mergedSets), counter: (mg.shadow && Number(mg.shadow.counter)) || 0 });
    if (!push.ok) return { ran: true, ok: false, reason: push.reason, backoffMin: push.backoffMin, requests: req, skipped: mg.skipped, wrote: wrote, ms: Date.now() - t0 };
    const nextShadow = Object.assign({ v: 1, car: mg.mergedFields, favAct: mg.mergedSets.favAct, kwTitle: mg.mergedSets.kwTitle, kwReview: mg.mergedSets.kwReview, tags: mg.mergedSets.tags }, { counter: push.counter, replicaId: o.selfId, seq: push.seq });
    await jvCsShadowWrite(nextShadow);
    /* 步骤 8：清理自己的旧文件（≤2 DELETE，绝不删他人）。 */
    const prune = await jvCsRoundPrune(api, o, plan, req);
    return { ran: true, ok: true, wrote: wrote, skipped: mg.skipped, pulled: mg.remotes.length, pushed: push.name, seq: push.seq, counter: push.counter, deleted: prune.deleted, requests: req, ms: Date.now() - t0 };
}
/* 步骤 4-6：逐份 csGet → 封套校验（非法归 skipped、不写本地）→ 合并 → 写回（基线复核）。 */
async function jvCsRoundMerge(api, o, plan, req) {
    const skipped = [], remotes = [];
    for (let i = 0; i < plan.others.length; i++) {
        const it = plan.others[i];
        let env = null;
        try { const txt = await api.csGet(o.folder, it.name); req.get++; env = txt ? JSON.parse(txt) : null; } catch (e) { jvWarn("S5 catch@for:L16330", e); env = null; }
        const v = env ? await jvCsEnvelopeVerify(env) : { ok: false, reason: "取回失败或非 JSON" };
        if (!v || v.ok !== true) { skipped.push({ name: it.name, reason: (v && v.reason) || "非法封套" }); continue; }   /* 非法封套：不写本地 */
        remotes.push({ id: String(env.replicaId), counter: Number(env.counter) || 0, seq: Number(env.seq) || 0, payload: v.payload });
    }
    const shadow = await jvCsShadowRead(), selfId = o.selfId;
    const carList = await storageManager.getCarListRO();
    const localFields = jvCsLocalFieldMap(carList, shadow, selfId);
    let mergedFields = localFields;
    remotes.forEach((r) => { mergedFields = jvCsMergeFields(mergedFields, jvCsRemoteFieldMap(r.payload, { counter: r.counter, id: r.id })); });
    const raw = await jvCsLocalRawSets(), mergedSets = {};
    ["favAct", "kwTitle", "kwReview", "tags"].forEach((k) => {
        let arr = jvCsLocalMembers(raw[k], shadow && shadow[k], selfId);
        remotes.forEach((r) => { arr = jvCsMergeSets(arr, Array.isArray(r.payload && r.payload[k]) ? r.payload[k] : []); });
        mergedSets[k] = arr;
    });
    const payload = jvCsMergedToPayload(mergedFields, mergedSets);
    return { skipped: skipped, remotes: remotes, mergedFields: mergedFields, mergedSets: mergedSets, payload: payload, shadow: shadow, carListLen: (Array.isArray(carList) ? carList.length : 0) };
}
/* 步骤 7：上传自己的 replica-<selfId>-<seq>.json。csPut 后必须 csGet 回读，比对 md5 与长度一致才推进 seq 与影子；
   任一不一致即停手、退避、不写本地。 */
async function jvCsRoundPush(api, o, plan, req, toPush) {
    const selfId = o.selfId, baseSeq = plan.selfFiles.reduce((m, f) => Math.max(m, f.seq), 0);
    const seq = baseSeq + 1, counter = (Number(toPush.counter) || 0) + 1, name = "replica-" + selfId + "-" + seq + ".json";
    const env = await jvCsEnvelopeBuild(toPush.payload, { replicaId: selfId, seq: seq, counter: counter, savedAt: Date.now() });
    try { await api.csPut(o.folder, name, JSON.stringify(env)); req.put++; } catch (e) { jvWarn("S5 catch@jvCsRoundPush:L16355", e); return { ok: false, reason: "上传失败", backoffMin: jvCsBackoffMin(jvCsFailRecord()) }; }
    let back = null;
    try { back = await api.csGet(o.folder, name); req.get++; } catch (e2) { jvWarn("S5 catch@jvCsRoundPush:L16357", e2); return { ok: false, reason: "回读失败", backoffMin: jvCsBackoffMin(jvCsFailRecord()) }; }
    let backEnv = null;
    try { backEnv = back ? JSON.parse(back) : null; } catch (e3) { jvWarn("S5 catch@jvCsRoundPush:L16359", e3); backEnv = null; }
    const sameMd5 = !!backEnv && String(backEnv.md5 || "").toLowerCase() === String(env.md5).toLowerCase();
    const sameLen = !!backEnv && String(backEnv.b64 || "").length === String(env.b64).length;
    if (!sameMd5 || !sameLen) return { ok: false, reason: "回读比对不符", backoffMin: jvCsBackoffMin(jvCsFailRecord()) };
    jvCsFailClear();
    return { ok: true, name: name, seq: seq, counter: counter, env: env };
}
/* 步骤 8：只删自己的旧文件（seq 低于最近 5 份下限者），每轮 ≤2 次 DELETE；任何情况下不碰他人文件。 */
async function jvCsRoundPrune(api, o, plan, req) {
    const mine = (plan.selfFiles || []).slice().sort((a, b) => b.seq - a.seq);
    if (mine.length <= JV_CS_KEEP_SELF) return { deleted: [], kept: mine.length };
    const floor = mine[JV_CS_KEEP_SELF - 1].seq, victims = mine.filter((f) => f.seq < floor).slice(0, JV_CS_PRUNE_MAX), deleted = [];
    for (let i = 0; i < victims.length; i++) {
        const n = victims[i].name;
        if (n.indexOf("replica-" + o.selfId + "-") !== 0) continue;      /* 双保险：名字必须以自己的 replicaId 开头 */
        try { await api.csDelete(o.folder, n); req.del++; deleted.push(n); } catch (e) { jvWarn("S5 catch@for:L16374", e); break; }
    }
    return { deleted: deleted, kept: mine.length - deleted.length };
}
/* === V3.7.0 批9 9-B-5：设置区接线（开关 + 立即同步按钮 + 状态文本）===
   默认关；自动同步最短 5 分钟（JV_CS_AUTO_MIN_MS）；按钮 busy 即 disabled，链结束后 3 秒冷却。 */
const JV_CS_LAST_KEY = "jv_cs_last_v1";
const JV_CS_AUTO_MIN_MS = 300000;
const JV_CS_COOLDOWN_MS = 3000;
function jvCloudSyncStatusText(t) { try { $("#jvCloudSyncStatus").text(String(t == null ? "" : t)); } catch (e) { jvWarn("S5 catch@jvCloudSyncStatusText:L16383", e); } }
function jvCloudSyncState() { return { busy: !!jvU3_CloudSyncBusy, last: Number(jvCsLocalGet("jv_cs_last_run", "0")) || 0 }; }
function jvCsSyncApi() {
    const s = (typeof storageManager !== "undefined" && storageManager && typeof storageManager.getSetting === "function") ? storageManager.getSetting() : {};
    const url = String((s && s.webDavUrl) || ""), u = String((s && s.webDavUsername) || ""), p = String((s && s.webDavPassword) || "");
    return (url && u && p) ? new WebDavApi(url, u, p) : null;
}
/* 自动同步轮询：默认关；开启后按 max(5 分钟, 设定间隔) 跑，本轮未执行/失败即顺延，不叠加并发。 */
function jvCloudSyncAutoSet(on) {
    if (jvU3_CloudSyncTimer) { try { clearInterval(jvU3_CloudSyncTimer); } catch (e) { jvWarn("S5 catch@jvCloudSyncAutoSet:L16392", e); } jvU3_CloudSyncTimer = null; }
    if (!on) return false;
    const s = (typeof storageManager !== "undefined" && storageManager && typeof storageManager.getSetting === "function") ? storageManager.getSetting() : {};
    const iv = Math.max(JV_CS_AUTO_MIN_MS, (Number(s && s.cloudSyncInterval) || 5) * 60000);
    jvU3_CloudSyncTimer = setInterval((() => { try { if (!jvU3_CloudSyncBusy) jvCsSyncNow({ auto: true }); } catch (e) { jvWarn("S5 catch@jvCloudSyncAutoSet:L16396", e); } }), iv);
    return true;
}
/* 立即同步入口：api 未配好/正在跑/冷却中一律直接返回，不发任何请求。 */
async function jvCsSyncNow(opts) {
    const st = jvCloudSyncState();
    if (st.busy) return { ran: false, reason: "busy" };
    if (Date.now() - st.last < JV_CS_COOLDOWN_MS) return { ran: false, reason: "cooldown" };
    const api = jvCsSyncApi();
    if (!api) { jvCloudSyncStatusText("未配置 WebDAV 地址/账号/密码"); return { ran: false, reason: "no-webdav" }; }
    jvU3_CloudSyncBusy = true;
    try { jvCloudSyncStatusText("同步中…"); } catch (e) { jvWarn("S5 catch@jvCsSyncNow:L16407", e); }
    let r;
    try { r = await jvCsSyncRound(api, opts || {}); } catch (e) { jvWarn("S5 catch@jvCsSyncNow:L16409", e); r = { ran: true, ok: false, reason: (e && e.message) || "异常" }; }
    try { jvU3_CloudSyncBusy = false; jvCsLocalSet("jv_cs_last_run", String(Date.now())); } catch (e) { jvWarn("S5 catch@jvCsSyncNow:L16410", e); }
    const txt = (r && r.ran !== true) ? ("本轮未执行：" + (r.reason || "lease")) : (r.ok === true ? ("同步完成 seq=" + r.seq + " counter=" + r.counter + " 拉取=" + r.pulled + " 删除=" + (r.deleted || []).length) : ("同步失败：" + (r.reason || "") + (r.backoffMin ? "（退避 " + r.backoffMin + " 分钟）" : "")));
    try { jvCsLocalSet(JV_CS_LAST_KEY, txt); } catch (e) { jvWarn("S5 catch@jvCsSyncNow:L16412", e); }
    jvCloudSyncStatusText(txt);
    return r;
}
        return jvCsLeaseRun(fn);
    });
}
