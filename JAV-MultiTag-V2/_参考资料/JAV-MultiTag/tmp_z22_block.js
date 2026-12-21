    // ---- 设置层视觉层（照抄基线 JAV-JHS 设置弹窗）----------------------------------
    // 依据：_参考资料/JAV-JHS/src/JAV-JHS.user.js L6899（左栏 140px 菜单 + 右栏 flex 内容列）、
    //       L7187-7191（底部固定操作条 + 「保存设置」按钮）、L6846（.side-menu-item / .content-panel CSS）。
    // 基线用 @require layui-layer 做弹层；本项目红线「禁新增 @require」，
    // 故**自建等价轻量弹层**（遮罩 + 居中面板 + 标题栏 + ESC 关闭），
    // 但类名、布局、配色、交互一律照抄基线，不另起一套设计语言（用户 P05 的明确要求）。

    /** 遮罩层 DOM id（与面板成对出现，关闭时一并摘除）。 */
    const SETTINGS_SHADE_ID = "javmt-settings-shade";
    /** 样式表 DOM id（只注入一次）。 */
    const SETTINGS_STYLE_ID = "javmt-settings-style";
    /** 提示条 DOM id。 */
    const SETTINGS_TOAST_ID = "javmt-toast";

    /**
     * 注入设置层样式（照抄基线的类名与取值）。
     * @param {object} doc
     * @returns {object|null} style 节点
     */
    function ensureSettingsStyle(doc) {
        if (!doc || typeof doc.createElement !== "function") return null;
        try {
            if (typeof doc.getElementById === "function") {
                const old = doc.getElementById(SETTINGS_STYLE_ID);
                if (old) return old;
            }
            const style = doc.createElement("style");
            style.id = SETTINGS_STYLE_ID;
            style.textContent = [
                // 弹层骨架（基线 layui-layer 的等价物）
                ".javmt-layer-shade{position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,.3);z-index:19999990;}",
                ".javmt-layer{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:19999991;background:#fff;border-radius:6px;box-shadow:0 4px 24px rgba(0,0,0,.25);display:flex;flex-direction:column;overflow:hidden;font-size:13px;color:#333;}",
                ".javmt-layer-title{height:42px;line-height:42px;padding:0 15px;background:#f8f8f8;border-bottom:1px solid #eee;font-size:15px;font-weight:bold;flex-shrink:0;display:flex;justify-content:space-between;align-items:center;}",
                ".javmt-layer-close{cursor:pointer;font-size:20px;line-height:1;color:#999;padding:0 4px;background:none;border:none;}",
                ".javmt-layer-close:hover{color:#333;}",
                ".javmt-layer-content{flex:1;overflow:hidden;position:relative;}",
                // 左栏菜单与内容面板：**照抄基线 L6846**
                ".side-menu-item{padding:12px 12px;cursor:pointer;color:#333;border-left:3px solid transparent;transition:all .2s;display:flex;gap:5px;user-select:none;}",
                ".side-menu-item:hover{background-color:#e9e9e9;}",
                ".side-menu-item.active{background-color:#e0e0e0;border-left:3px solid #5d87c2;font-weight:bold;}",
                ".content-panel{display:none;margin-top:20px;padding:0 10px 10px 0;height:100%;overflow-x:hidden;overflow-y:auto;}",
                ".content-panel.active{display:block;}",
                // 设置项行（基线的 .setting-item 等价物）
                ".javmt-setting-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 4px;border-bottom:1px dashed #f0f0f0;}",
                ".javmt-setting-label{color:#333;flex:0 0 auto;max-width:52%;}",
                ".javmt-setting-ctrl{flex:1 1 auto;display:flex;justify-content:flex-end;align-items:center;gap:6px;}",
                ".javmt-setting-ctrl input[type=text],.javmt-setting-ctrl input[type=number],.javmt-setting-ctrl input[type=password]{width:200px;max-width:100%;padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-setting-ctrl textarea{width:240px;max-width:100%;padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-setting-ctrl select{padding:3px 6px;border:1px solid #ccc;border-radius:3px;font-size:13px;}",
                ".javmt-group-title{margin:14px 0 6px;font-weight:bold;color:#5d87c2;border-bottom:1px solid #eee;padding-bottom:4px;}",
                ".javmt-sub-title{margin:12px 0 4px;font-weight:bold;color:#888;font-size:12px;}",
                // 底部操作条：**照抄基线 L7187**
                ".javmt-footer{flex-shrink:0;padding:12px 20px;border-top:1px solid #eee;background:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px;}",
                ".javmt-btn{height:30px;padding:0 14px;border:1px solid #d9d9d9;background:#fff;border-radius:3px;cursor:pointer;font-size:13px;color:#333;}",
                ".javmt-btn:hover{border-color:#5d87c2;color:#5d87c2;}",
                ".javmt-btn-primary{background:#5d87c2;border-color:#5d87c2;color:#fff;}",
                ".javmt-btn-primary:hover{background:#4d77b2;color:#fff;border-color:#4d77b2;}",
                ".javmt-dirty{color:#e6a23c;font-size:12px;margin-left:8px;}",
                ".javmt-hint{color:#999;font-size:12px;margin-top:4px;}",
                ".javmt-toast{position:fixed;top:24px;left:50%;transform:translateX(-50%);z-index:19999999;padding:8px 18px;border-radius:4px;font-size:13px;color:#fff;background:#67c23a;box-shadow:0 2px 12px rgba(0,0,0,.2);}",
                ".javmt-toast.err{background:#f56c6c;}"
            ].join("\n");
            (doc.head || doc.documentElement).appendChild(style);
            return style;
        } catch (e) {
            logError("注入设置层样式失败", e);
            return null;
        }
    }

    /**
     * 轻提示（保存成功/失败必须有可见反馈 —— P02 的直接修复）。
     * @param {object} doc
     * @param {string} text
     * @param {boolean} [isError]
     * @returns {object|null}
     */
    function showJavmtToast(doc, text, isError) {
        try {
            if (!doc || !doc.body || typeof doc.createElement !== "function") return null;
            if (typeof doc.getElementById === "function") {
                const old = doc.getElementById(SETTINGS_TOAST_ID);
                if (old && old.parentNode) old.parentNode.removeChild(old);
            }
            const node = doc.createElement("div");
            node.id = SETTINGS_TOAST_ID;
            node.className = "javmt-toast" + (isError ? " err" : "");
            node.textContent = String(text == null ? "" : text);
            doc.body.appendChild(node);
            setTimeout(function () {
                try { if (node.parentNode) node.parentNode.removeChild(node); } catch (e) { /* 忽略 */ }
            }, 1800);
            return node;
        } catch (e) {
            return null;
        }
    }

    // ---- 备份 / 恢复（P06：基线 openSettingDialog 的「数据备份」面板等价物）----------
    // 基线实现：L7225-L7236（importBtn/exportBtn/cleanJhsDataBtn/webdavBackupBtn/webdavBackupListBtn）、
    //           L7407 backupDataByWebDav、L7435 backupListBtnByWebDav、L6696 class WebDavApi。

    /** 导出负载（只导业务数据，凭据按 001:L160 白名单排除）。 */
    function buildDataExportPayload() {
        return {
            app: "JAV-MultiTag",
            version: VERSION,
            exportedAt: new Date().toISOString(),
            settings: readStoredSettings(),
            carStatus: readJsonStore(STATUS_STORAGE_KEY)
        };
    }

    /**
     * 触发浏览器下载（Blob + a[download]；不依赖 GM_download，@grant 未申请）。
     * @param {object} doc
     * @param {string} filename
     * @param {string} text
     * @returns {boolean}
     */
    function downloadJsonFile(doc, filename, text) {
        try {
            if (!doc || !doc.body) return false;
            const blob = new Blob([text], { type: "application/json;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = doc.createElement("a");
            a.href = url;
            a.download = filename;
            a.style.display = "none";
            doc.body.appendChild(a);
            a.click();
            setTimeout(function () {
                try { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); } catch (e) { /* 忽略 */ }
            }, 1000);
            return true;
        } catch (e) {
            logError("导出下载失败", e);
            return false;
        }
    }

    /** 时间戳文件名（基线 utils.getNowStr("_","_") 等价物）。 */
    function exportTimestampName() {
        const d = new Date();
        const pad = function (n) { return n < 10 ? "0" + n : String(n); };
        return d.getFullYear() + "_" + pad(d.getMonth() + 1) + "_" + pad(d.getDate()) +
            "_" + pad(d.getHours()) + "_" + pad(d.getMinutes()) + "_" + pad(d.getSeconds());
    }

    /**
     * 导出全部数据（设置 + 标注状态）到本地 JSON 文件。
     * @param {object} doc
     * @returns {{ok: boolean, filename: string, bytes: number}}
     */
    function exportAllData(doc) {
        const payload = buildDataExportPayload();
        const text = JSON.stringify(payload, null, 2);
        const filename = "JAV-MultiTag_" + exportTimestampName() + ".json";
        const ok = downloadJsonFile(doc, filename, text);
        logInfo("导出数据：" + filename + "（" + text.length + " B）");
        return { ok: ok, filename: filename, bytes: text.length };
    }

    /**
     * 导入数据（只覆盖本脚本自有键：settings / carStatus；不动凭据与无效字段）。
     * @param {string} text
     * @returns {{ok: boolean, reason: string, settings: number, carStatus: number}}
     */
    function importAllData(text) {
        let obj = null;
        try {
            obj = JSON.parse(String(text || ""));
        } catch (e) {
            return { ok: false, reason: "JSON 解析失败", settings: 0, carStatus: 0 };
        }
        if (!obj || typeof obj !== "object") return { ok: false, reason: "内容不是对象", settings: 0, carStatus: 0 };
        const incomingSettings = obj.settings && typeof obj.settings === "object" ? obj.settings : {};
        const incomingStatus = obj.carStatus && typeof obj.carStatus === "object" ? obj.carStatus : {};
        // 凭据键不进设置覆盖（001:L160：WebDAV 明文凭据永不随导出/导入流动）
        const mergedSettings = importDataSafe(readStoredSettings(), incomingSettings, null, CREDENTIAL_FIELDS).data;
        const mergedStatus = Object.assign({}, readJsonStore(STATUS_STORAGE_KEY), incomingStatus);
        const okSettings = writeStoredSettings(mergedSettings);
        const okStatus = writeJsonStore(STATUS_STORAGE_KEY, mergedStatus);
        notifySettingsPreview(Object.keys(incomingSettings));
        return {
            ok: !!(okSettings || okStatus),
            reason: "",
            settings: Object.keys(incomingSettings).length,
            carStatus: Object.keys(incomingStatus).length
        };
    }

    /**
     * 清空本脚本自有数据（只清 settings / carStatus，不动旧库本体）。
     * @returns {{ok: boolean}}
     */
    function clearAllOwnedData() {
        const ok1 = writeStoredSettings({});
        const ok2 = writeJsonStore(STATUS_STORAGE_KEY, {});
        return { ok: !!(ok1 || ok2) };
    }

    /**
     * WebDAV 请求（基线 class WebDavApi L6696 的等价实现：PROPFIND 列目录 / PUT 上传，Basic 认证）。
     * @param {string} url 目录 URL（末尾不带斜杠亦可）
     * @param {string} user
     * @param {string} pass
     * @param {string} method
     * @param {string} targetUrl
     * @param {string} [body]
     * @returns {Promise<{ok: boolean, status: number, text: string}>}
     */
    async function webdavRequest(url, user, pass, method, targetUrl, body) {
        const headers = { Authorization: "Basic " + btoa(user + ":" + pass) };
        if (method === "PROPFIND") {
            headers.Depth = "1";
            headers["Content-Type"] = "application/xml;charset=utf-8";
        } else if (method === "PUT") {
            headers["Content-Type"] = "application/json;charset=utf-8";
        } else if (method === "MKCOL") {
            // 无 body
        }
        const res = await fetch(targetUrl || url, {
            method: method,
            headers: headers,
            body: body == null ? undefined : body,
            credentials: "omit"
        });
        const text = await res.text().catch(function () { return ""; });
        return { ok: res.ok || res.status === 207 || res.status === 201 || res.status === 204, status: res.status, text: text };
    }

    /** 规范化 WebDAV 目录 URL（补末尾斜杠）。 */
    function normalizeWebdavDir(url) {
        const s = String(url || "").trim();
        if (!s) return "";
        return s.charAt(s.length - 1) === "/" ? s : s + "/";
    }

    /**
     * 备份到 WebDAV（基线 backupDataByWebDav L7407 的等价实现；三项凭据缺一即报错）。
     * @returns {Promise<{ok: boolean, reason: string, filename: string}>}
     */
    async function backupDataToWebdav() {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir) return { ok: false, reason: "请填写 webDav 服务地址并保存后，再试此功能", filename: "" };
        if (!st.webDavUsername) return { ok: false, reason: "请填写 webDav 用户名并保存后，再试此功能", filename: "" };
        if (!st.webDavPassword) return { ok: false, reason: "请填写 webDav 密码并保存后，再试此功能", filename: "" };
        const filename = exportTimestampName() + ".json";
        const payload = JSON.stringify(buildDataExportPayload(), null, 2);
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "PUT", dir + filename, payload);
            if (!res.ok) return { ok: false, reason: "WebDAV 上传失败（HTTP " + res.status + "）", filename: filename };
            return { ok: true, reason: "", filename: filename };
        } catch (e) {
            return { ok: false, reason: "WebDAV 请求异常：" + (e && e.message ? e.message : e), filename: filename };
        }
    }

    /**
     * 列出 WebDAV 上的备份文件（基线 backupListBtnByWebDav L7435 的等价实现）。
     * @returns {Promise<{ok: boolean, reason: string, files: Array<string>}>}
     */
    async function listWebdavBackups() {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir) return { ok: false, reason: "请填写 webDav 服务地址并保存后，再试此功能", files: [] };
        if (!st.webDavUsername) return { ok: false, reason: "请填写 webDav 用户名并保存后，再试此功能", files: [] };
        if (!st.webDavPassword) return { ok: false, reason: "请填写 webDav 密码并保存后，再试此功能", files: [] };
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "PROPFIND", dir);
            if (!res.ok) return { ok: false, reason: "WebDAV 列目录失败（HTTP " + res.status + "）", files: [] };
            const files = [];
            const re = /<[^>]*href[^>]*>([^<]+)<\/[^>]*href>/gi;
            let m;
            while ((m = re.exec(res.text)) !== null) {
                const href = decodeURIComponent(String(m[1] || "").trim());
                if (!href || href.charAt(href.length - 1) === "/") continue;
                if (!/\.json$/i.test(href)) continue;
                const name = href.split("/").pop();
                if (name && files.indexOf(name) === -1) files.push(name);
            }
            files.sort().reverse();
            return { ok: true, reason: "", files: files };
        } catch (e) {
            return { ok: false, reason: "WebDAV 请求异常：" + (e && e.message ? e.message : e), files: [] };
        }
    }

    /**
     * 从 WebDAV 下载并导入某个备份。
     * @param {string} filename
     * @returns {Promise<{ok: boolean, reason: string}>}
     */
    async function restoreFromWebdav(filename) {
        const st = readStoredSettings();
        const dir = normalizeWebdavDir(st.webDavUrl);
        if (!dir || !filename) return { ok: false, reason: "缺少 WebDAV 地址或文件名" };
        try {
            const res = await webdavRequest(dir, st.webDavUsername, st.webDavPassword, "GET", dir + filename);
            if (!res.ok) return { ok: false, reason: "下载失败（HTTP " + res.status + "）" };
            const r = importAllData(res.text);
            return { ok: r.ok, reason: r.ok ? "" : r.reason };
        } catch (e) {
            return { ok: false, reason: "请求异常：" + (e && e.message ? e.message : e) };
        }
    }

    /**
     * 「数据备份」面板（照抄基线 backup-panel 的能力集：导出 / 导入 / WebDAV 备份 / WebDAV 列表 / 清空）。
     * @param {object} doc
     * @returns {object} 面板容器节点
     */
    function buildSettingsBackupPanel(doc) {
        const wrap = doc.createElement("div");

        const mk = function (text, cls, onClick) {
            const b = doc.createElement("button");
            b.type = "button";
            b.className = "javmt-btn" + (cls ? " " + cls : "");
            b.textContent = text;
            b.style.marginRight = "8px";
            if (typeof onClick === "function") b.addEventListener("click", onClick);
            return b;
        };

        const group1 = doc.createElement("div");
        group1.className = "javmt-group-title";
        group1.textContent = "本地备份";
        wrap.appendChild(group1);

        const localRow = doc.createElement("div");
        localRow.style.display = "flex";
        localRow.style.flexWrap = "wrap";
        localRow.style.gap = "8px";
        localRow.style.padding = "6px 4px";
        localRow.appendChild(mk("导出数据", "javmt-btn-primary", function () {
            const r = exportAllData(doc);
            showJavmtToast(doc, r.ok ? ("已导出 " + r.filename) : "导出失败", !r.ok);
        }));

        const fileInput = doc.createElement("input");
        fileInput.type = "file";
        fileInput.accept = ".json,application/json";
        fileInput.style.display = "none";
        fileInput.addEventListener("change", function () {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function () {
                const r = importAllData(String(reader.result || ""));
                showJavmtToast(doc, r.ok ? ("已导入 " + r.settings + " 项设置、" + r.carStatus + " 条记录") : ("导入失败：" + r.reason), !r.ok);
                if (r.ok) setTimeout(function () { window.location.reload(); }, 900);
            };
            reader.onerror = function () { showJavmtToast(doc, "文件读取失败", true); };
            reader.readAsText(file);
        });
        wrap.appendChild(fileInput);
        localRow.appendChild(mk("导入数据", "", function () { fileInput.click(); }));
        wrap.appendChild(localRow);

        const hint1 = doc.createElement("div");
        hint1.className = "javmt-hint";
        hint1.textContent = "导出内容只含「设置 + 标注状态」，WebDAV 密码等凭据不会写出（001:L160）。导入为合并覆盖，不会清空其它数据。";
        wrap.appendChild(hint1);

        const group2 = doc.createElement("div");
        group2.className = "javmt-group-title";
        group2.textContent = "WebDAV 云备份";
        wrap.appendChild(group2);

        const cloudRow = doc.createElement("div");
        cloudRow.style.display = "flex";
        cloudRow.style.flexWrap = "wrap";
        cloudRow.style.gap = "8px";
        cloudRow.style.padding = "6px 4px";
        cloudRow.appendChild(mk("备份数据到 WebDAV", "", async function () {
            showJavmtToast(doc, "正在上传…");
            const r = await backupDataToWebdav();
            showJavmtToast(doc, r.ok ? ("已上传 " + r.filename) : r.reason, !r.ok);
        }));

        const listBox = doc.createElement("div");
        listBox.style.marginTop = "6px";
        listBox.style.padding = "0 4px";
        cloudRow.appendChild(mk("查看 WebDAV 备份", "", async function () {
            showJavmtToast(doc, "正在读取目录…");
            const r = await listWebdavBackups();
            listBox.innerHTML = "";
            if (!r.ok) {
                showJavmtToast(doc, r.reason, true);
                return;
            }
            if (!r.files.length) {
                listBox.textContent = "（云端暂无备份文件）";
                return;
            }
            const tip = doc.createElement("div");
            tip.className = "javmt-hint";
            tip.textContent = "点击文件名即可下载并导入（覆盖合并）：";
            listBox.appendChild(tip);
            r.files.forEach(function (name) {
                const line = doc.createElement("div");
                line.style.display = "flex";
                line.style.alignItems = "center";
                line.style.gap = "8px";
                line.style.padding = "4px 0";
                const a = doc.createElement("a");
                a.href = "javascript:void(0)";
                a.textContent = name;
                a.style.color = "#5d87c2";
                a.addEventListener("click", async function () {
                    if (!window.confirm("确定导入云备份 " + name + " 吗？将覆盖同名设置项。")) return;
                    const rr = await restoreFromWebdav(name);
                    showJavmtToast(doc, rr.ok ? "云备份已导入" : ("导入失败：" + rr.reason), !rr.ok);
                    if (rr.ok) setTimeout(function () { window.location.reload(); }, 900);
                });
                line.appendChild(a);
                listBox.appendChild(line);
            });
        }));
        wrap.appendChild(cloudRow);
        wrap.appendChild(listBox);

        const group3 = doc.createElement("div");
        group3.className = "javmt-group-title";
        group3.textContent = "危险操作";
        wrap.appendChild(group3);
        const dangerRow = doc.createElement("div");
        dangerRow.style.padding = "6px 4px";
        dangerRow.appendChild(mk("清空全部数据", "", function () {
            if (!window.confirm("确定清空 JAV-MultiTag 的全部设置与标注记录吗？\n此操作不可逆，请先导出备份。")) return;
            const r = clearAllOwnedData();
            showJavmtToast(doc, r.ok ? "已清空，即将刷新页面…" : "清空失败", !r.ok);
            if (r.ok) setTimeout(function () { window.location.reload(); }, 900);
        }));
        wrap.appendChild(dangerRow);

        return wrap;
    }

    /**
     * 渲染设置中心（照抄基线 JAV-JHS 布局：左栏菜单 + 右栏内容列 + 底部操作条）。
     * @param {object} doc document 对象
     * @param {object} model buildSettingsModel 的结果
     * @param {string} tabId 当前侧栏项 id
     * @returns {object} 弹层面板节点（不含遮罩）
     */
    function renderSettingsCenter(doc, model, tabId) {
        const layer = doc.createElement("div");
        layer.id = SETTINGS_PANEL_ID;
        layer.className = "javmt-layer";
        layer.style.width = "min(920px, 92vw)";
        layer.style.height = "min(80vh, 760px)";

        // 未保存改动暂存区（P02：改了但没点「保存设置」→ 不落库，并给出「未保存」提示）
        layer.__javmtPending = {};
        layer.__javmtActiveTab = tabId || (model.tabs[0] && model.tabs[0].id) || "";

        // 标题栏
        const title = doc.createElement("div");
        title.className = "javmt-layer-title";
        const titleText = doc.createElement("span");
        titleText.textContent = "设置";
        title.appendChild(titleText);
        const closeBtn = doc.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "javmt-layer-close";
        closeBtn.title = "关闭";
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", function () { closeSettingsCenter(doc); });
        title.appendChild(closeBtn);
        layer.appendChild(title);

        // 主体：左栏菜单 + 右栏内容
        const content = doc.createElement("div");
        content.className = "javmt-layer-content";
        const rowFlex = doc.createElement("div");
        rowFlex.style.display = "flex";
        rowFlex.style.height = "100%";

        // 左栏（140px，底色 #f5f5f5，右边框 #ddd —— 照抄基线）
        const side = doc.createElement("div");
        side.style.width = "140px";
        side.style.flexShrink = "0";
        side.style.padding = "15px 0";
        side.style.background = "#f5f5f5";
        side.style.borderRight = "1px solid #ddd";
        side.style.overflowY = "auto";

        // 右栏
        const right = doc.createElement("div");
        right.style.flex = "1";
        right.style.display = "flex";
        right.style.flexDirection = "column";
        right.style.height = "100%";
        right.style.minWidth = "0";

        const panelHost = doc.createElement("div");
        panelHost.style.flex = "1";
        panelHost.style.margin = "0 10px";
        panelHost.style.paddingBottom = "20px";
        panelHost.style.overflow = "hidden";

        // 侧栏项：4 个设置页签 + 1 个数据备份面板（基线 backup-panel 的等价物）
        const menuItems = model.tabs.map(function (tab) {
            return { id: tab.id, icon: SETTINGS_TAB_ICONS[tab.id] || "•", label: tab.label };
        });
        menuItems.push({ id: "backup", icon: "💾", label: "数据备份" });

        const tabButtons = [];
        menuItems.forEach(function (item) {
            const node = doc.createElement("div");
            node.className = "side-menu-item" + (item.id === layer.__javmtActiveTab ? " active" : "");
            node.setAttribute("data-panel", item.id);
            const icon = doc.createElement("span");
            icon.textContent = item.icon;
            node.appendChild(icon);
            const lab = doc.createElement("span");
            lab.textContent = item.label;
            node.appendChild(lab);
            node.addEventListener("click", function () {
                layer.__javmtActiveTab = item.id;
                tabButtons.forEach(function (b) { b.classList.remove("active"); });
                node.classList.add("active");
                Array.prototype.forEach.call(panelHost.children, function (p) { p.classList.remove("active"); });
                const target = doc.getElementById("javmt-panel-" + item.id);
                if (target) target.classList.add("active");
            });
            tabButtons.push(node);
            side.appendChild(node);
        });

        // 各内容面板
        const buildPanel = function (id) {
            const p = doc.createElement("div");
            p.id = "javmt-panel-" + id;
            p.className = "content-panel" + (id === layer.__javmtActiveTab ? " active" : "");
            return p;
        };

        model.tabs.forEach(function (tab) {
            const panel = buildPanel(tab.id);
            tab.rows.forEach(function (rowDef) {
                if (rowDef.control === "分组标题") {
                    const t = doc.createElement("div");
                    t.className = "javmt-group-title";
                    t.textContent = rowDef.label;
                    panel.appendChild(t);
                    return;
                }
                if (rowDef.control === "子页签标题") {
                    const t = doc.createElement("div");
                    t.className = "javmt-sub-title";
                    t.textContent = rowDef.label;
                    panel.appendChild(t);
                    return;
                }
                if (rowDef.control === "按钮") {
                    const wrap = doc.createElement("div");
                    wrap.style.padding = "6px 4px";
                    const b = doc.createElement("button");
                    b.type = "button";
                    b.className = "javmt-btn";
                    if (rowDef.action === "restore-tab") {
                        b.textContent = rowDef.label;
                        b.addEventListener("click", function () {
                            restoreTabDefaults(tab.id);
                            showJavmtToast(doc, "已恢复「" + tab.label + "」页签默认值");
                            setTimeout(function () { closeSettingsCenter(doc); openSettingsCenter({ tabId: tab.id }); }, 300);
                        });
                    } else {
                        // 未接线的动作按钮：置灰并写明原因，不假装可用。
                        b.textContent = rowDef.label;
                        b.disabled = true;
                        b.title = "行为未接线（见 054 §9 未做项）";
                    }
                    wrap.appendChild(b);
                    panel.appendChild(wrap);
                    return;
                }
                panel.appendChild(buildSettingsControl(doc, rowDef, function (r, value, isDirtyOnly) {
                    const key = r.key;
                    if (!key) return;
                    layer.__javmtPending[key] = value;
                    const dirty = doc.getElementById("javmt-dirty-flag");
                    if (dirty && !isDirtyOnly) dirty.textContent = "有未保存的修改";
                }));
            });
            panelHost.appendChild(panel);
        });

        // 数据备份面板
        const backupPanel = buildPanel("backup");
        backupPanel.appendChild(buildSettingsBackupPanel(doc));
        panelHost.appendChild(backupPanel);

        if (!doc.getElementById("javmt-panel-" + layer.__javmtActiveTab)) {
            const first = panelHost.children[0];
            if (first) first.classList.add("active");
        }

        right.appendChild(panelHost);

        // 底部操作条（照抄基线 L7187-7191：左侧说明 + 右侧按钮组）
        const footer = doc.createElement("div");
        footer.className = "javmt-footer";
        const left = doc.createElement("div");
        left.textContent = "JAV-MultiTag v" + VERSION;
        const dirtyFlag = doc.createElement("span");
        dirtyFlag.id = "javmt-dirty-flag";
        dirtyFlag.className = "javmt-dirty";
        left.appendChild(dirtyFlag);
        footer.appendChild(left);

        const btnGroup = doc.createElement("div");
        btnGroup.style.display = "flex";
        btnGroup.style.gap = "8px";

        const saveBtn = doc.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "javmt-btn javmt-btn-primary";
        saveBtn.id = "javmt-save-btn";
        saveBtn.textContent = "保存设置";
        saveBtn.addEventListener("click", function () { saveSettingsFromForm(doc, layer); });
        btnGroup.appendChild(saveBtn);

        const restoreBtn = doc.createElement("button");
        restoreBtn.type = "button";
        restoreBtn.className = "javmt-btn";
        restoreBtn.textContent = "恢复本页签默认";
        restoreBtn.addEventListener("click", function () {
            const tab = layer.__javmtActiveTab;
            if (tab === "backup") { showJavmtToast(doc, "「数据备份」没有可恢复的默认项", true); return; }
            restoreTabDefaults(tab);
            showJavmtToast(doc, "已恢复默认值");
            setTimeout(function () { closeSettingsCenter(doc); openSettingsCenter({ tabId: tab }); }, 300);
        });
        btnGroup.appendChild(restoreBtn);

        const closeBtn2 = doc.createElement("button");
        closeBtn2.type = "button";
        closeBtn2.className = "javmt-btn";
        closeBtn2.textContent = "关闭";
        closeBtn2.addEventListener("click", function () { closeSettingsCenter(doc); });
        btnGroup.appendChild(closeBtn2);

        footer.appendChild(btnGroup);
        right.appendChild(footer);

        rowFlex.appendChild(side);
        rowFlex.appendChild(right);
        content.appendChild(rowFlex);
        layer.appendChild(content);

        return layer;
    }

    /** 侧栏图标（照抄基线的 emoji 前缀风格）。 */
    const SETTINGS_TAB_ICONS = Object.freeze({
        annotation: "📝",
        site: "🌐",
        sort: "🔀",
        duplicate: "🔍"
    });

    /**
     * 保存表单：把暂存区一次性落库，并读回校验后给出可见反馈（P02 核心）。
     * @param {object} doc
     * @param {object} layer 弹层面板节点
     * @returns {{ok: boolean, count: number, failed: Array<string>}}
     */
    function saveSettingsFromForm(doc, layer) {
        const pending = (layer && layer.__javmtPending) || {};
        const keys = Object.keys(pending);
        if (!keys.length) {
            showJavmtToast(doc, "没有需要保存的修改");
            return { ok: true, count: 0, failed: [] };
        }
        const stored = readStoredSettings();
        keys.forEach(function (k) { stored[k] = pending[k]; });
        const persisted = writeStoredSettings(stored);
        // 读回校验：确认真的写进去了（不是「以为保存了」）
        const back = readStoredSettings();
        const failed = keys.filter(function (k) { return String(back[k]) !== String(pending[k]); });
        notifySettingsPreview(keys);
        if (persisted && !failed.length) {
            layer.__javmtPending = {};
            const flag = doc.getElementById && doc.getElementById("javmt-dirty-flag");
            if (flag) flag.textContent = "";
            showJavmtToast(doc, "已保存 " + keys.length + " 项设置");
            logInfo("设置已保存 " + keys.length + " 项：" + keys.join(","));
            return { ok: true, count: keys.length, failed: [] };
        }
        showJavmtToast(doc, "保存失败" + (failed.length ? "（" + failed.length + " 项未写入）" : "：本地存储不可用"), true);
        logError("设置保存失败：" + JSON.stringify({ persisted: persisted, failed: failed }));
        return { ok: false, count: keys.length - failed.length, failed: failed };
    }

    /**
     * 打开设置中心（自建轻量弹层：遮罩 + 居中面板 + ESC 关闭 + 点遮罩关闭）。
     * @param {object} [options] {tabId}
     * @returns {{ok: boolean, reason: string, tab: string}}
     */
    function openSettingsCenter(options) {
        const opt = options && typeof options === "object" ? options : {};
        try {
            if (typeof document === "undefined" || !document) return { ok: false, reason: "no-document", tab: "" };
            if (typeof document.createElement !== "function") return { ok: false, reason: "no-dom-api", tab: "" };
            if (!document.body) return { ok: false, reason: "no-body", tab: "" };
            const model = buildSettingsModel();
            const tabId = opt.tabId || model.tabs[0].id;
            ensureSettingsStyle(document);
            closeSettingsCenter(document);

            const shade = document.createElement("div");
            shade.id = SETTINGS_SHADE_ID;
            shade.className = "javmt-layer-shade";
            shade.addEventListener("click", function () { closeSettingsCenter(document); });
            document.body.appendChild(shade);

            const panel = renderSettingsCenter(document, model, tabId);
            document.body.appendChild(panel);

            // ESC 关闭（基线 utils.setupEscClose 的等价物）
            if (!document.__javmtEscBound) {
                document.__javmtEscBound = true;
                document.addEventListener("keydown", function (e) {
                    if (e && e.key === "Escape" && document.getElementById(SETTINGS_PANEL_ID)) {
                        closeSettingsCenter(document);
                    }
                });
            }
            return { ok: true, reason: "", tab: tabId };
        } catch (e) {
            logError("打开设置中心失败", e);
            return { ok: false, reason: "error", tab: "" };
        }
    }

    /**
     * 关闭设置中心（面板 + 遮罩一起摘；只摘自己的节点）。
     * @param {object} doc document 对象
     * @returns {boolean}
     */
    function closeSettingsCenter(doc) {
        try {
            if (!doc || typeof doc.getElementById !== "function") return false;
            let removed = false;
            [SETTINGS_PANEL_ID, SETTINGS_SHADE_ID].forEach(function (id) {
                const node = doc.getElementById(id);
                if (!node) return;
                // P03 修复：真实 DOM 元素没有 `.parent`（只有 `.parentNode`），
                // 原写法条件恒为假 → removeChild 从不执行，却仍 return true（假成功）。
                const parent = node.parentNode || (node.parent && typeof node.parent.removeChild === "function" ? node.parent : null);
                if (parent && typeof parent.removeChild === "function") {
                    parent.removeChild(node);
                    removed = true;
                }
            });
            return removed;
        } catch (e) {
            logError("关闭设置中心失败", e);
            return false;
        }
    }

    /**
     * 挂载设置中心入口（P01 修复：不再与「鉴定记录」抢右下角同一位置）。
     * 基线把「设置」挂在站点导航栏；站点选择器属各适配器声明，本区不写死，
     * 故改为固定右下角「叠放」：鉴定记录在 bottom:16px，「设置」抬到它上方。
     * @returns {object|null} 入口节点；环境不支持时返回 null
     */
    function mountSettingsEntry() {
        try {
            if (typeof document === "undefined" || !document) return null;
            if (typeof document.createElement !== "function") return null;
            if (!document.body) return null;
            if (typeof document.getElementById === "function" && document.getElementById(SETTINGS_ENTRY_ID)) return null;
            ensureSettingsStyle(document);
            const button = document.createElement("button");
            button.id = SETTINGS_ENTRY_ID;
            button.type = "button";
            button.textContent = "设置";
            button.title = "JAV-MultiTag 设置中心";
            button.className = "javmt-btn javmt-btn-primary";
            button.style.position = "fixed";
            // P01：right/bottom 与 zIndex 都与「鉴定记录」（right:16 / bottom:16 / zIndex:0）错开，
            // 不再重叠压字；桌面端在右下方上下排列（设置在上、记录在下）。
            button.style.right = "16px";
            button.style.bottom = "58px";
            button.style.zIndex = "2147482000";
            button.style.opacity = "0.92";
            button.style.boxShadow = "0 2px 8px rgba(0,0,0,.2)";
            button.style.color = "#fff";
            button.style.fontSize = "13px";
            button.style.padding = "0 14px";
            button.style.height = "30px";
            button.addEventListener("click", function () { openSettingsCenter({}); });
            document.body.appendChild(button);
            return button;
        } catch (e) {
            logError("设置中心入口挂载失败", e);
            return null;
        }
    }
