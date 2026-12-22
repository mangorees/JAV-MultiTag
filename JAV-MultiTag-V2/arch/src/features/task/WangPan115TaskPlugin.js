class WangPan115TaskPlugin extends BasePlugin {
    getName() {
        return "WangPan115TaskPlugin";
    }
    async handle() {
        $(".buttons button[data-clipboard-text*='magnet:']").each(((i, el) => {
            $(el).parent().append($("<button>").text("115离线下载").addClass("button is-info is-small").click((async event => {
                event.stopPropagation();
                event.preventDefault();
                let loadObj = loading();
                try {
                    await this.handleAddTask($(el).attr("data-clipboard-text"));
                } catch (e) {
                    show.error("发生错误:" + e);
                    console.error(e);
                } finally {
                    loadObj.close();
                }
            })));
        }));
        isJavBus && isDetailPage && utils.loopDetector((() => $("#magnet-table td a").length > 0), (() => {
            this.bus115Down();
        }));
    }
    async bus115Down() {
        $("#magnet-table tr").each(((i, row) => {
            const magnetLink = $(row).find("td:nth-child(1) a").attr("href");
            if (magnetLink && magnetLink.includes("magnet:")) {
                const actionCell = $("<td>").addClass("action-cell");
                $("<button>").text("115离线下载").addClass("button is-info is-small").click((async event => {
                    event.stopPropagation();
                    event.preventDefault();
                    let loadObj = loading();
                    try {
                        await this.handleAddTask(magnetLink);
                    } catch (e) {
                        show.error("发生错误:" + e);
                        console.error(e);
                    } finally {
                        loadObj.close();
                    }
                })).appendTo(actionCell);
                $(row).append(actionCell);
            }
        }));
        $("#magnet-table tbody").length > 0 && $("#magnet-table tbody tr").append($("<td>").text("操作"));
    }
    async getSavePathId(nyName) {
        /* V3.7.0-test.11 批7 A-14：配了离线目录 ID（纯数字 cid）就优先用它，不再按目录名搜索/创建。 */
        let idRaw = "";
        try { idRaw = String((await storageManager.getSetting("savePath115Id", "")) || "").trim(); } catch (e) { jvWarn("S5 catch@getName:L51", e); }
        if (/^[0-9]+$/.test(idRaw)) return idRaw;
        let dirName = await storageManager.getSetting("savePath115", "");
        dirName = (dirName == null ? "" : String(dirName)).trim();
        if (!dirName) return "";
        nyName && (dirName = dirName.replaceAll("{ny}", nyName));
        dirName = dirName.replaceAll("{date}", utils.formatDate(new Date));
        const existId = await (async () => {
            try {
                const res = await searchFiles(dirName);
                const arr = res && Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : []);
                for (let i = 0; i < arr.length; i++) {
                    const it = arr[i];
                    if (!it || it.n !== dirName) continue;
                    const id = it.cid || it.fid || it.file_id;
                    if (id) return String(id);
                }
            } catch (e) {
                console.warn("115 目录查询失败: ", e);
            }
            return "";
        })();
        if (existId) return existId;
        try {
            const created = await (async (cname, pid = 0) => {
                const data = {
                    pid: pid,
                    cname: cname
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/files/add", data);
            })(dirName);
            const newId = created && (created.cid || created.file_id);
            return newId ? String(newId) : "";
        } catch (e) {
            console.warn("115 目录创建失败: ", e);
            return "";
        }
    }
    async handleAddTask(magnetLink, savePath) {
        const singInfo = await (async () => {
            const res = await gmHttp.get("https://115.com/?ct=offline&ac=space&_=" + (new Date).getTime());
            return "object" == typeof res ? res : null;
        })();
        if (!singInfo) {
            show.error("未登录115网盘", {
                close: !0,
                duration: -1,
                callback: async () => {
                    window.open("https://115.com");
                }
            });
            return;
        }
        const wpPathId = (savePath != null && String(savePath).trim() !== "") ? String(savePath).trim() : await this.getSavePathId();
        const sign = singInfo.sign, time = singInfo.time, userId = await this.getUserId(), result = await (async (magnet, uid, sign, time, wp_path_id = "") => {
            const data = {
                url: encodeURIComponent(magnet),
                wp_path_id: wp_path_id,
                uid: uid,
                sign: sign,
                time: time
            };
            return await gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=add_task_url", data);
        })(magnetLink, userId, sign, time, wpPathId);
        let infoHash = result.info_hash, fileId = await this.getFileId(userId, sign, time, infoHash), openUrl = "https://115.com/?tab=offline&mode=wangpan";
        fileId && (openUrl = `https://115.com/?cid=${fileId}&offset=0&mode=wangpan`);
        let title = "添加成功, 是否前往查看?";
        !1 === result.state && (title = result.error_msg + " 是否前往查看?");
        utils.q(null, title, (async () => {
            let fileId2 = await this.getFileId(userId, sign, time, infoHash);
            fileId2 && (openUrl = `https://115.com/?cid=${fileId2}&offset=0&mode=wangpan`);
            window.open(openUrl);
        }));
    }
    async getUserId() {
        let downPathList = await getDownPathList();
        if (downPathList && downPathList.length > 0) return downPathList[0].id;
        {
            show.info("没有默认离线目录, 正在创建中...");
            const dirId = (await (async (dirName, pid = 0) => {
                const data = {
                    pid: pid,
                    cname: dirName
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/files/add", data);
            })("云下载")).file_id;
            await (async dirId => {
                const data = {
                    file_id: dirId
                };
                return await gmHttp.postFileFormData("https://webapi.115.com/offine/downpath", data);
            })(dirId);
            show.info("创建完成, 开始执行离线下载");
            downPathList = await getDownPathList();
            if (downPathList && downPathList.length > 0) return downPathList[0].id;
            throw new Error("获取115用户Id失败");
        }
    }
    async getFileId(userId, sign, time, infoHash) {
        const taskList = await (async (uid, sign, time) => {
            const data = {
                page: 1,
                uid: uid,
                sign: sign,
                time: time
            };
            return (await gmHttp.postForm("https://115.com/web/lixian/?ct=lixian&ac=task_lists", data)).tasks;
        })(userId, sign, time);
        let fileId = null;
        for (let i = 0; i < taskList.length; i++) {
            let task = taskList[i];
            if (task.info_hash === infoHash) {
                fileId = task.file_id;
                break;
            }
        }
        return fileId;
    }
}