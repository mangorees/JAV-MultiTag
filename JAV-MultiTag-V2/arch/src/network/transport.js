/* ==== arch/src/network/transport.js —— S2 网络内核：gmHttp 传输类（get/post/postForm/postFileFormData/gmRequest 等）原样抽出；装配后与基线逐字节一致 ==== */
unsafeWindow.gmHttp = window.gmHttp = new class {
    async get(url, params = {}, headers = {}, noRedirect) {
        return this.gmRequest("GET", url, null, params, headers, noRedirect);
    }
    post(url, data = {}, headers = {}) {
        headers = {
            "Content-Type": "application/json",
            ...headers
        };
        let jsonData = JSON.stringify(data);
        return this.gmRequest("POST", url, jsonData, null, headers);
    }
    postForm(url, data = {}, headers = {}, opts = null) {
        headers || (headers = {});
        headers["Content-Type"] || (headers["Content-Type"] = "application/x-www-form-urlencoded");
        let body = "";
        /* V3.5.0-test.7（219 §2.3 S-1e）：两侧都做 encodeURIComponent。
           旧实现直拼 `${key}=${value}`，video_id / list_id 里出现 & = + 等字符会把表单切碎。 */
        data && Object.keys(data).length > 0 && (body = Object.entries(data).map((([key, value]) => encodeURIComponent(key) + "=" + encodeURIComponent(value))).join("&"));
        return this.gmRequest("POST", url, body, null, headers, void 0, opts);
    }
    postFileFormData(url, data = {}, headers = {}) {
        headers || (headers = {});
        const boundary = `----WebKitFormBoundary${Math.random().toString(36).substring(2)}`;
        headers["Content-Type"] = `multipart/form-data; boundary=${boundary}`;
        let body = "";
        data && Object.keys(data).length > 0 && (body = Object.entries(data).map((([key, value]) => `--${boundary}\r
Content-Disposition: form-data; name="${key}"\r
\r
${value}\r
`)).join(""));
        body += `--${boundary}--`;
        return this.gmRequest("POST", url, body, null, headers);
    }
    async gmRequest(method, url, data = {}, params = {}, headers = {}, noRedirect = !1, opts = null) {
        if (params && Object.keys(params).length) {
            const queryString = new URLSearchParams(params).toString();
            url += (url.includes("?") ? "&" : "?") + queryString;
        }
        /* V3.5.0-test.7（219 §2.3 S-1d / Q-4）：允许调用方指定重试次数。
           默认仍取设置里的 httpRetryCount；跨站写操作显式传 0 —— 一次点击只发一次，
           {V3.5.0-test.3 前} 的「一次点击 = 1×(1+retry) 次真实请求」不再适用于写动作。 */
        const httpTimeout = await storageManager.getSetting("httpTimeout", 5e3);
        /* V3.7.1-test.5（354 §9 / M5 探针）：utils.retry 的 tryCount 是「总尝试次数」（for runCount < tryCount），
           不是重试次数；opts.retry=0 若直接传入会循环 0 次、请求一次都不发。这里把传入值夹到至少 1 次尝试：
           opts.retry=0 → 恰好 1 次真实请求 / 0 次重试；retry=3 → Math.max(1,3)=3 与既有行为一致。 */
        const _retryRaw = (opts && typeof opts.retry === "number") ? opts.retry
            : await storageManager.getSetting("httpRetryCount", 3);
        const httpRetryCount = Math.max(1, (typeof _retryRaw === "number" && isFinite(_retryRaw)) ? _retryRaw : 1);
        data || (data = void 0);
        return await utils.retry((() => new Promise(((resolve, reject) => {
            GM_xmlhttpRequest({
                method: method,
                url: url,
                headers: headers,
                timeout: httpTimeout,
                data: data,
                onload: response => {
                    try {
                        noRedirect && response.finalUrl !== url && reject("请求被重定向了,URL是:" + response.finalUrl);
                        if (response.status >= 200 && response.status < 300) if (response.responseText) try {
                            resolve(JSON.parse(response.responseText));
                        } catch (e) { jvWarn("S5 catch@postFileFormData:L64", e);
                            resolve(response.responseText);
                        } else resolve(response.responseText || response); else {
                            clog.error("请求失败,状态码:", response.status, url);
                            /* S-1d：状态码挂到 error 上，供 jvActFetchCross 透传（旧实现在此丢掉状态码，
                               调用方只能拿到一句文本，最终渲染成「HTTP 0」）。 */
                            if (response.responseText) try {
                                const errorData = JSON.parse(response.responseText);
                                if (errorData && typeof errorData === "object" && errorData.status === undefined) errorData.status = response.status;
                                reject(errorData);
                            } catch {
                                const er = new Error(response.responseText || `请求发生错误 ${response.status}`);
                                er.status = response.status;
                                reject(er);
                            } else {
                                const er2 = new Error(`请求发生错误 ${response.status}`);
                                er2.status = response.status;
                                reject(er2);
                            }
                        }
                    } catch (e) {
                        reject(e);
                    }
                },
                onerror: error => {
                    clog.error("网络错误:", url);
                    const er = new Error((error && error.error) || "网络错误");
                    er.status = 0;
                    er.network = true;
                    reject(er);
                },
                ontimeout: () => {
                    const er = new Error("请求超时: " + url);
                    er.status = 0;
                    er.timeout = true;
                    reject(er);
                }
            });
        }))), httpRetryCount);
    }
};
