/*__MODULE:ui/styles/jv-actress-info-style.js__*/
class ActressInfoPlugin extends BasePlugin {

    constructor() {
        super(...arguments);
        __publicField(this, "apiUrl", "https://ja.wikipedia.org/wiki/");
    }
    getName() {
        return "ActressInfoPlugin";
    }
    async handle() {
        "yes" === await storageManager.getSetting("enableLoadActressInfo", "yes") && this.loadActressInfo();
    }
    loadActressInfo() {
        this.handleDetailPage().then();
        this.handleStarPage().then();
    }
    async initCss() {
        return "\n            " + jvActressInfoStyle + "\n        ";
    }
    async handleDetailPage() {
        if ($(".actress-info").length > 0) return;
        let nameList = $(".actor-female").map(((i, el) => $(el).text().trim())).get();
        nameList.length || (nameList = $('span[onmouseover*="star_"] a').map(((i, el) => $(el).text().trim())).get());
        if (!nameList.length) return;
        const cacheKey = "jhs_actress_info", cacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {};
        let result = null, infoHtml = "";
        for (let i = 0; i < nameList.length; i++) {
            let name2 = nameList[i];
            result = cacheData[name2];
            if (!result) try {
                result = await this.searchInfo(name2);
                result && (cacheData[name2] = result);
            } catch (e) {
                console.error("该名称查询失败,尝试其它名称");
            }
            let contentHtml = "";
            contentHtml = result ? `
                    <div class="panel-block actress-info">
                        <strong style="margin-right: 5px;"><span style="user-select: all">${name2}</span>: </strong>
                        <a href="${result.url}" style="margin-left: 5px" target="_blank">
                            <span class="info-tag">${result.birthday} ${result.age}</span>
                            <span class="info-tag">${result.height} ${result.weight}</span>
                            <span class="info-tag">${result.threeSizeText} ${result.braSize}</span>
                        </a>
                    </div>
                ` : `<div class="panel-block actress-info"><strong style="margin-right: 5px;"><span style="user-select: all">${name2}</span>: </strong><a href="${this.apiUrl + name2}" target="_blank">暂无此演员信息</a></div> `;
            infoHtml += contentHtml;
        }
        isJavDb ? $('strong:contains("演員")').parent().after(infoHtml) : $('span[onmouseover*="star_"]:first').parent().after(infoHtml);
        localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    }
    async handleStarPage() {
        if ($(".actress-info").length > 0) return;
        /* U-7 #7：演员名收集迁入 entry.js 公共层 jvCollectStarPageActorNames（与 FavoriteActressesPlugin 同一份）。 */
        const nameList = jvCollectStarPageActorNames();
        if (!nameList.length) return;
        const cacheKey = "jhs_actress_info", cacheData = localStorage.getItem(cacheKey) ? JSON.parse(localStorage.getItem(cacheKey)) : {};
        let result = null;
        for (let i = 0; i < nameList.length; i++) {
            let name2 = nameList[i];
            result = cacheData[name2];
            if (result) break;
            try {
                result = await this.searchInfo(name2);
            } catch (e) {
                console.error("该名称查询失败,尝试其它名称");
            }
            if (result) break;
        }
        result && nameList.forEach((name2 => {
            cacheData[name2] = result;
        }));
        let contentHtml = '<div class="actress-info" style="font-size: 17px; font-weight: normal; margin-top: 5px;">无此相关演员信息</div>';
        result && (contentHtml = `
                <a class="actress-info" href="${result.url}" target="_blank">
                    <div style="font-size: 17px; font-weight: normal; margin-top: 5px;">
                        <div style="display: flex; margin-bottom: 10px;">
                            <span style="width: 300px;">出生日期: ${result.birthday}</span>
                            <span style="width: 200px;">年龄: ${result.age}</span>
                            <span style="width: 200px;">身高: ${result.height}</span>
                        </div>
                        <div style="display: flex; margin-bottom: 10px;">
                            <span style="width: 300px;">体重: ${result.weight}</span>
                            <span style="width: 200px;">三围: ${result.threeSizeText}</span>
                            <span style="width: 200px;">罩杯: ${result.braSize}</span>
                        </div>
                    </div>
                </a>
            `);
        $actor.parent().append(contentHtml);
        localStorage.setItem(cacheKey, JSON.stringify(cacheData));
    }
    async searchInfo(name2) {
        "三上悠亞" === name2 && (name2 = "三上悠亜");
        let url = this.apiUrl + name2;
        const html = await gmHttp.get(url), parser = new DOMParser, $dom = $(parser.parseFromString(html, "text/html"));
        let birthday = $dom.find('a[title="誕生日"]').parent().parent().find("td").text().trim(), age = $dom.find("th:contains('現年齢')").parent().find("td").text().trim() ? parseInt($dom.find("th:contains('現年齢')").parent().find("td").text().trim()) + "岁" : "", height = $dom.find('tr:has(a[title="身長"]) td').text().trim().split(" ")[0] + "cm", weight = $dom.find('tr:has(a[title="体重"]) td').text().trim().split("/")[1].trim();
        "― kg" === weight && (weight = "");
        return {
            birthday: birthday,
            age: age,
            height: height,
            weight: weight,
            threeSizeText: $dom.find('a[title="スリーサイズ"]').closest("tr").find("td").text().replace("cm", "").trim(),
            braSize: $dom.find('th:contains("ブラサイズ")').next("td").contents().first().text().trim(),
            url: url
        };
    }
}
