class SubTitleCatPlugin extends BasePlugin {
    getName() {
        return "SubTitleCatPlugin";
    }
    handle() {
        $(".t-banner-inner").hide();
        $("#navbar").hide();
        let keyword = (new URLSearchParams(window.location.search).get("search") || "").toLowerCase(), findList = $(".sub-table tr td a").toArray(), visibleCount = 0;
        /* F-11：本地过滤不能只用裸 includes。服务端按 search 参数做模糊匹配，会带回同类别的别的片
           （实测搜 300MIUM-689 返回 120 行，里面是 300MIUM-223 / MIUM-571 等）。这里把关键词展开成
           归一 key + 各书写变体，命中任意一个才算；同时保留原始 includes 以兼容非番号类关键词。 */
        let _keys = [], _vars = [];
        try {
            const _k = (typeof jvCarCodeKey === "function") ? jvCarCodeKey(keyword) : "";
            if (_k) _keys.push(String(_k).toLowerCase());
            const _v = (typeof jvCarCodeVariants === "function") ? jvCarCodeVariants(keyword) : [];
            _vars = (_v || []).map((x => String(x == null ? "" : x).toLowerCase())).filter((x => !!x));
        } catch (e) { jvWarn("S5 catch@handle:L18", e); _keys = []; _vars = []; }
        findList.forEach((el => {
            let item = $(el);
            const _txt = item.text().toLowerCase();
            let _hit = _txt.includes(keyword);
            if (!_hit && _vars.length) _hit = _vars.some((v => _txt.includes(v)));
            if (!_hit && _keys.length) {
                try {
                    const _tk = (typeof jvCarCodeKey === "function") ? String(jvCarCodeKey(_txt) || "").toLowerCase() : "";
                    if (_tk && _keys.indexOf(_tk) >= 0) _hit = true;
                } catch (e) { jvWarn("S5 catch@handle:L28", e); _hit = false; }
            }
            _hit ? visibleCount++ : item.parent().parent().hide();
        }));
        0 === visibleCount && show.error("该番号无字幕!");
        const $secTitle = $(".sec-title"), newHTML = $secTitle.html().replace(/^\d+/, visibleCount);
        $secTitle.html(newHTML);
    }
}