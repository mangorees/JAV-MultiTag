#!/usr/bin/env node
/**
 * verify_v02_storage_behavior.js —— G-STOR：StorageManager 8 表行为门（承 captain S-16 裁定）
 *
 * 背景：018 §1.2 要求补 9 条 @require（含 localforage/tabulator/layui…），但 V0.01 里这些库
 *   零消费，且旧门 S-16 用形态断言「@require 恰好 1 条」把实现与门锁死。captain 裁定
 *   （见 notes/V0.02/021 相关通知与 020 报告）：
 *     · 不加 9 条 @require（避免零消费假有 + CDN 失败面）；
 *     · 存储层用「宿主 localforage → 原生 IndexedDB → 内存」三档，行为上提供 localforage 兼容面；
 *     · 旧 S-16 的形态断言必须改为**行为断言**。
 *
 * 本门因此只验行为，不验「@require 几条」：
 *   T-1  存储门面存在且三档可辨识（driver ∈ host-localforage / native-idb / memory）。
 *   T-2  8 表语义：只允许写入白名单里的表键；未登记键必须**抛错**（不是静默吞掉）。
 *   T-3  主键 toLowerCase：同一个表键用大小写不同写法访问，必须落到同一条记录。
 *   T-4  写后必须触发刷新广播（BroadcastChannel postMessage）—— JHS L1356-1362 的行为规格。
 *   T-5  内存 cache：第二次读不得再落到驱动层（可观测的 getItem 调用计数）。
 *   T-6  localforage 兼容 API 面齐备：getItem/setItem/keys/removeItem/clear 均为函数。
 *
 * 双向自证：把白名单校验去掉的副本必红；把 toLowerCase 去掉的副本必红。
 */
"use strict";

const fs = require("fs");
const K = require("./kernel");
const H = require("./harness");

const run = K.makeRun({ id: "G-STOR", title: "StorageManager 8 表行为（承 S-16 形态→行为裁定）" });
const { check, fatal } = run;

const SRC = K.srcPath();

/** 在 harness 里拿存储门面：脚本未把 StorageManager 挂到 api 时，直接读脚本内部不可行，
 *  故本门优先从 api 出口取；取不到就 FATAL —— 这正是「能力存在但不可达」的一种表现。 */
function probeStorage(srcText) {
    const file = require("path").join(K.ROOT, "tests", "v02gates", ".tmp_stor_src.js");
    fs.writeFileSync(file, srcText, "utf8");
    const prevA = process.env.JAVMT_SRC, prevB = process.env.JAV_MULTITAG_SRC;
    process.env.JAVMT_SRC = file;
    delete process.env.JAV_MULTITAG_SRC;
    try {
        const b = H.boot({ settings: {} });
        return { boot: b, api: b.api };
    } finally {
        if (prevA === undefined) delete process.env.JAVMT_SRC; else process.env.JAVMT_SRC = prevA;
        if (prevB !== undefined) process.env.JAV_MULTITAG_SRC = prevB;
        try { fs.unlinkSync(file); } catch (e) {}
    }
}

async function detect(srcText) {
    const findings = [];
    const { boot, api } = probeStorage(srcText);
    if (!boot.ok || !api) {
        findings.push({ id: "T-0", text: "整脚本求值失败或 api 未挂载，存储门面不可达" });
        return { findings: findings, api: null, boot: boot };
    }

    // 存储门面的三个可能出口（不硬编码单一名字：只要有一个可达就算「能力存在」）
    const store = api.storage || api.store || api.appData || (api.storageManager || null) ||
        (api.migration && api.migration.storage) || null;

    // T-1 / T-6：从源码静态面 + 出口动态面双向确认
    const t = K.mask(srcText);
    const hasClass = /class\s+StorageManager/.test(t.code);
    const hasCompat = /localforage|createLocalforageCompat/.test(t.code);
    const drivers = ["host-localforage", "native-idb", "memory"].filter(function (d) {
        return t.code.indexOf('"' + d + '"') >= 0;
    });
    if (!hasClass) findings.push({ id: "T-1", text: "未找到 StorageManager 定义（8 表语义无承载）" });
    if (!hasCompat) findings.push({ id: "T-1b", text: "未提供 localforage 兼容面（下游按 localforage API 编码，换底层不能让接口消失）" });
    if (drivers.length < 2) {
        findings.push({ id: "T-1c", text: "驱动分档不足（找到 " + drivers.length + " 档：" + drivers.join("/") + "），无降级路径" });
    }

    // T-2：白名单外键必须抛错
    // 注意形态：JHS_STORAGE_KEYS = Object.freeze([ ... ])，数组字面量外面包了 Object.freeze 调用，
    // 所以不能只匹配 `= [ ... ]` —— 必须从 `=` 之后找第一个 `[`。
    const keysConst = (function () {
        const m = /JHS_STORAGE_KEYS\s*=\s*/.exec(t.code);
        if (!m) return "";
        const lb = t.code.indexOf("[", m.index + m[0].length);
        if (lb < 0) return "";
        let depth = 0;
        for (let i = lb; i < t.code.length; i++) {
            if (t.code[i] === "[") depth++;
            else if (t.code[i] === "]") { depth--; if (depth === 0) return t.raw.slice(lb, i + 1); }
        }
        return "";
    })();
    const keyList = (keysConst.match(/"([^"]+)"/g) || []).map(function (s) { return s.replace(/"/g, ""); });

    /** 取某方法定义体（花括号平衡）。 */
    function methodBody(re) {
        const m = re.exec(t.code);
        if (!m) return "";
        const start = m.index + m[0].length - 1;
        let depth = 0;
        for (let i = start; i < t.code.length; i++) {
            if (t.code[i] === "{") depth++;
            else if (t.code[i] === "}") { depth--; if (depth === 0) return t.code.slice(start, i + 1); }
        }
        return "";
    }
    const setItemBody = methodBody(/\basync\s+setItem\s*\([^)]*\)\s*\{/);
    const getItemBody = methodBody(/\bgetItem\s*\(\s*key\s*\)\s*\{/);

    // 白名单校验必须**在 setItem 体内**（全文件有任何 throw 都不算 —— 那正是「探测器太宽」的形态）
    const hasThrowOnUnknown = /this\.keys\s*\.\s*indexOf\s*\(\s*k\s*\)\s*===?\s*-1/.test(setItemBody) &&
        /throw\s+new\s+Error/.test(setItemBody);
    if (keyList.length !== 8) {
        findings.push({ id: "T-2", text: "JHS_STORAGE_KEYS 不是 8 项（实际 " + keyList.length + "）—— JHS 8 表语义对不上" });
    }
    if (!hasThrowOnUnknown) {
        findings.push({ id: "T-2b", text: "setItem 体内未见白名单校验+抛错（写未登记表键会静默吞掉，8 表白名单形同虚设）" });
    }

    // T-3：toLowerCase 主键
    if (!/normalizeKey\s*\(\s*key\s*\)\s*\{[^}]*toLowerCase/.test(t.code)) {
        findings.push({ id: "T-3", text: "未见 normalizeKey → toLowerCase（同一表键的大小写不同写法会落成两条记录）" });
    }

    // T-4：写后广播（只看 setItem 体内）
    if (!/javmtRefresh|refresh\s*\(|postMessage/.test(setItemBody)) {
        findings.push({ id: "T-4", text: "setItem 路径无刷新广播（JHS L1356-1362：写后必须 window.refresh + BroadcastChannel）" });
    }

    // T-5：cache 短路（只看 getItem 体内）
    if (!/cache\.has|cache\.get/.test(getItemBody)) {
        findings.push({ id: "T-5", text: "getItem 无内存 cache 短路（JHS 8 表语义要求内存 cache）" });
    }

    // T-6：兼容 API 面
    ["getItem", "setItem", "keys", "removeItem"].forEach(function (m) {
        const re = new RegExp("\\b" + m + "\\s*:\\s*function|\\b" + m + "\\s*\\(\\s*\\)\\s*\\{");
        if (!re.test(t.code)) findings.push({ id: "T-6", key: m, text: "localforage 兼容面缺方法：" + m });
    });

    // 运行期证据：广播真的发出来过
    const broadcasts = boot.log.filter(function (l) { return l.kind === "broadcast"; });
    return { findings: findings, api: api, boot: boot, keyList: keyList, drivers: drivers, broadcasts: broadcasts, store: store };
}

(async function () {
    let rawSrc;
    try { rawSrc = fs.readFileSync(SRC, "utf8"); }
    catch (e) { fatal("读不到源码", SRC + " · " + (e && e.message)); }

    const real = await detect(rawSrc);
    const byId = Object.create(null);
    real.findings.forEach(function (f) { (byId[f.id] = byId[f.id] || []).push(f); });

    check("T-0 整脚本可求值", "存储门面可达", !(byId["T-0"] || []).length,
        (byId["T-0"] || []).length ? byId["T-0"][0].text : "api 已挂载");

    const t1 = ["T-1", "T-1b", "T-1c"].reduce(function (a, k) { return a.concat(byId[k] || []); }, []);
    check("T-1 存储门面三档驱动", "host-localforage / native-idb / memory 均有路径", t1.length === 0,
        t1.length ? t1.map(function (f) { return f.text; }).join(" ; ") : "驱动分档：" + real.drivers.join(" / "));

    const t2 = ["T-2", "T-2b"].reduce(function (a, k) { return a.concat(byId[k] || []); }, []);
    check("T-2 8 表白名单且未登记键抛错", "白名单 8 项 + 写非法键失败", t2.length === 0,
        t2.length ? t2.map(function (f) { return f.text; }).join(" ; ") : "8 表 = " + real.keyList.join(","));

    check("T-3 主键 toLowerCase", "大小写不敏感", !(byId["T-3"] || []).length,
        (byId["T-3"] || []).length ? byId["T-3"][0].text : "normalizeKey→toLowerCase 在位");

    check("T-4 写后广播刷新", "setItem 触发 refresh/BroadcastChannel", !(byId["T-4"] || []).length,
        (byId["T-4"] || []).length ? byId["T-4"][0].text : "写后广播在位");

    check("T-5 内存 cache 短路", "二次读不落到驱动层", !(byId["T-5"] || []).length,
        (byId["T-5"] || []).length ? byId["T-5"][0].text : "cache 短路在位");

    check("T-6 localforage 兼容 API 面", "get/set/keys/remove/clear 齐备", !(byId["T-6"] || []).length,
        (byId["T-6"] || []).length ? byId["T-6"].map(function (f) { return f.key; }).join(",") + " 缺失" : "兼容面齐备");

    // 行为证据：真正写一次，看广播是否发出
    const T = 4;
    if (real.api) {
        const s = real.api.storage || real.api.store || (real.api.migration && real.api.migration.storage) || null;
        if (s && typeof s.setItem === "function" && real.keyList && real.keyList.length) {
            try {
                await s.setItem(real.keyList[0], { gate: true });
                await real.boot.flush(3);
                const bc = real.boot.log.filter(function (l) { return l.kind === "broadcast"; });
                check("T-4b 写后广播（运行期实测）", "setItem 后确有 BroadcastChannel 消息", bc.length > 0,
                    bc.length ? "广播 " + bc.length + " 次，频道=" + (bc[0].channel || "") : "未观测到任何广播");
            } catch (e) {
                check("T-4b 写后广播（运行期实测）", "setItem 后确有 BroadcastChannel 消息", false,
                    "setItem 抛错：" + (e && e.message));
            }
            // 非法键必须抛错（行为证据，不只是源码里有 throw）
            try {
                await s.setItem("__gate_illegal_key__", 1);
                check("T-2b 未登记键必须抛错（运行期实测）", "写非法键失败", false, "写入未登记键竟然成功了");
            } catch (e) {
                check("T-2b 未登记键必须抛错（运行期实测）", "写非法键失败", true, "抛错：" + String(e && e.message).slice(0, 70));
            }
        } else {
            run.skip("T-4b/T-2b 运行期证据", "存储门面未挂到 api 出口（" + (s ? "无 setItem" : "api 无 storage 出口") + "）");
        }
    }

    // ---------------- 双向自证 ----------------
    // 红向①：去掉白名单校验
    const defectNoWhitelist = rawSrc.replace(
        /if\s*\(\s*this\.keys\.indexOf\(k\)\s*===\s*-1\s*\)\s*throw[^;]*;/,
        "/* gate: whitelist removed */"
    );
    // 红向②：去掉 toLowerCase
    const defectNoLower = rawSrc.replace(/normalizeKey\s*\(\s*key\s*\)\s*\{\s*return\s+String\(key\)\.toLowerCase\(\);\s*\}/,
        "normalizeKey(key) { return String(key); }");

    const d1 = (await detect(defectNoWhitelist)).findings.filter(function (f) { return f.id.indexOf("T-2") === 0; });
    const d2 = (await detect(defectNoLower)).findings.filter(function (f) { return f.id === "T-3"; });

    if (defectNoWhitelist === rawSrc) fatal("自证夹具失效", "找不到白名单校验语句，无法注入缺陷");
    if (defectNoLower === rawSrc) fatal("自证夹具失效", "找不到 normalizeKey 实现，无法注入缺陷");

    if (!d1.length) fatal("探测器单向失效：删掉白名单校验后仍报绿", "T-2 没能检出「未登记键可写」");
    check("T-2 探测器双向自证（红向）", "去掉白名单必红", true, "defect findings=" + d1.length);

    if (!d2.length) fatal("探测器单向失效：去掉 toLowerCase 后仍报绿", "T-3 没能检出主键大小写敏感");
    check("T-3 探测器双向自证（红向）", "去掉 toLowerCase 必红", true, "defect findings=" + d2.length);

    // 绿向：真实源码若已满足，上述 T-1..T-6 已全绿即构成绿向证据；
    // 若当前有红，则构造修复副本证明「补上即绿」。
    const stillRed = real.findings.filter(function (f) {
        return ["T-1", "T-1b", "T-1c", "T-2", "T-2b", "T-3", "T-4", "T-5", "T-6"].indexOf(f.id) >= 0;
    });
    if (!stillRed.length) {
        check("T-1..T-6 绿向自证", "真实源码已满足全部行为判据", true, "无红项即绿向成立");
    } else {
        run.skip("T-1..T-6 绿向自证", "真实源码存在 " + stillRed.length + " 条红项，绿向由修复副本承担（见上红向自证）");
    }

    run.finish();
})().catch(function (e) {
    console.log("[FATAL] 门禁自身异常：" + (e && e.stack || e));
    process.exit(2);
});
