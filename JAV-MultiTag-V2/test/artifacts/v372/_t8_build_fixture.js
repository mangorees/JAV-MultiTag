// t8 离线仿真夹具构建：从 test/src 只读提取悬停链源码与 CSS，生成仿真页（不回写原件）
const fs = require('fs');
const path = require('path');
const SRC = 'JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js';
const OUT = path.join(__dirname, '_t8_hover_fixture.html');
const lines = fs.readFileSync(SRC, 'utf8').split(/\r?\n/);

// 1) 悬停定位函数原文（:3579–3639，verbatim）
const place = lines.slice(3578, 3639).join('\n');
if (!/function jvPlaceSimpleSetting/.test(place) || !/function jvResetSimpleSetting/.test(place)) throw new Error('extract miss');

// 2) 新站 CSS：从 :2989–3045 原文中 brace-match 提取三条 #jv-newsite-entry-box 规则（避开外层 JS 代码）
const newCssRaw = lines.slice(2988, 3045).join('\n');
function extractRules(text, selectors) {
    const out = [];
    selectors.forEach((sel) => {
        const i = text.indexOf(sel);
        if (i < 0) return;
        let depth = 0, start = -1;
        for (let j = i; j < text.length; j++) {
            if (text[j] === '{') { if (start < 0) start = j; depth++; }
            else if (text[j] === '}') { depth--; if (depth === 0) { out.push(text.slice(i, j + 1)); break; } }
        }
    });
    return out;
}
const newCss = extractRules(newCssRaw, [
    '#jv-newsite-entry-box .simple-setting {',
    '#jv-newsite-entry-box .simple-setting.jv-ss-fixed {',
    'header #jv-newsite-entry-box .simple-setting {'
]).join('\n');
if (newCss.split('{').length < 4) throw new Error('new css rule miss: ' + newCss.slice(0, 80));

// 3) 老站 CSS：从 :21379 单行里 brace-match 提取 .simple-setting / .mini-simple-setting 规则
const oldLine = lines[21378];
const oldRules = [];
['simple-setting', 'mini-simple-setting'].forEach((cls) => {
    const re = new RegExp('\\.' + cls + '\\s*\\{', 'g');
    let m;
    while ((m = re.exec(oldLine))) {
        let depth = 0, start = -1;
        for (let i = m.index; i < oldLine.length; i++) {
            if (oldLine[i] === '{') { if (start < 0) start = i; depth++; }
            else if (oldLine[i] === '}') { depth--; if (depth === 0) { oldRules.push(oldLine.slice(m.index, i + 1)); break; } }
        }
    }
});
if (!oldRules.length) throw new Error('old css rule miss');

// 4) 14 项迁控件（id 清单来自 362 §4.2，行号已静态核对 1 次/个）
const ids14 = ['dialogOpenDetail', 'needClosePage', 'autoPage', 'autoPageMaxPages', 'showTitleStatePrefix',
    'enablePrivacyMask', 'hoverBigImg', 'enableLoadActressInfo', 'enableLoadOtherSite', 'enableLoadScreenShot',
    'enableLoadPreviewVideo', 'enableVerticalModel', 'containerColumns', 'containerWidth'];
const labels = ['详情页打开方式', '详情页自动关闭', '自动翻页', '最大翻页数', '标题前缀状态',
    '隐私遮盖', '悬停大图', '加载女优信息', '加载其他站点', '加载截图', '加载预览视频', '竖版海报', '容器列数', '容器宽度'];

const oldCssFixed = oldRules.join('\n')
    .replace(/\$\{isJavDb \? "35px" : "25px"\}/g, '35px')
    .replace(/\$\{isJavDb \? "-300%" : "0"\}/g, '-300%');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body { margin: 0; font-family: "Segoe UI", Tahoma, sans-serif; background: #f0f2f5; }
  .page-content { padding: 40px; color: #555; }
  #jv-newsite-entry-box { position: absolute; width: 160px; height: 28px; background: #2c3e50; color: #fff;
     display: flex; align-items: center; justify-content: center; font-size: 12px; border-radius: 4px; z-index: 5; }
  ${newCss}
</style>
<style id="old-css">${oldCssFixed}</style>
</head><body>
<div class="page-content">仿真页：悬停三缺陷离线复现（夹具由 t8 从 test/src 只读提取生成）</div>
<script src="/tests/_vendor/jquery.min.js"></script>
<script>
window.__IDS = ${JSON.stringify(ids14)};
window.__LABELS = ${JSON.stringify(labels)};
/* ==== verbatim jvPlaceSimpleSetting / jvResetSimpleSetting (test/src :3579–3639) ==== */
${place}
/* ==== 仿真辅助（不回写原件） ==== */
window.__buildPanel = function (innerMaxHeight, className) {
    var entry = document.getElementById("jv-newsite-entry-box");
    var panel = document.createElement("div");
    panel.className = className || "simple-setting";
    panel.style.display = "none";
    var inner = document.createElement("div");
    inner.className = "jhs-scrollbar";
    inner.setAttribute("data-sim-inner", "1");
    inner.setAttribute("style", "margin-top:20px;max-height:" + (innerMaxHeight === null ? "none" : innerMaxHeight) + "; overflow-y:auto;");
    window.__IDS.forEach(function (id, i) {
        var item = document.createElement("div");
        item.className = "setting-item";
        item.innerHTML = '<label class="setting-label">' + window.__LABELS[i] + '</label><div class="form-content"><input id="' + id + '" type="checkbox"></div>';
        inner.appendChild(item);
    });
    panel.appendChild(inner);
    entry.appendChild(panel);
    return panel;
};
window.__measure = function (panel) {
    var vw = window.innerWidth, vh = window.innerHeight, m = 8;
    var rect = panel ? panel.getBoundingClientRect() : null;
    var scrolls = [];
    [panel, panel ? panel.querySelector(".jhs-scrollbar") : null].forEach(function (el) {
        if (!el) return;
        scrolls.push({ cls: el.className.split(' ')[0], scrollH: el.scrollHeight, clientH: el.clientHeight,
            overflowY: getComputedStyle(el).overflowY, hasScroll: el.scrollHeight > el.clientHeight + 2 });
    });
    return {
        viewport: [vw, vh],
        panelRect: rect ? [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)] : null,
        panelComputed: panel ? { position: getComputedStyle(panel).position, maxHeight: getComputedStyle(panel).maxHeight, overflowY: getComputedStyle(panel).overflowY } : null,
        scrollSources: scrolls,
        fitsViewport: rect ? (rect.left >= m - 0.5 && rect.top >= m - 0.5 && rect.right <= vw - m + 0.5 && rect.bottom <= vh - m + 0.5) : null,
        rightMargin: rect ? Math.round(vw - rect.right) : null,
        leftMargin: rect ? Math.round(rect.left) : null
    };
};
window.__run = function (mode) {
    var entry = document.getElementById("jv-newsite-entry-box");
    var pos = new URLSearchParams(location.search).get("entry") || "right";
    var vw = window.innerWidth;
    entry.style.left = pos === "left" ? "0px" : pos === "mid" ? Math.round((vw - 160) / 2) + "px" : (vw - 160) + "px";
    entry.style.top = "120px";
    if (mode === "old") {
        /* 老站：CSS 静态定位（javdb 口径 top:35px right:-300%），不走 jvPlaceSimpleSetting */
        var p = window.__buildPanel("90vh", "mini-simple-setting");
        p.style.display = "";
        p.style.top = "35px"; p.style.right = "-300%"; p.style.position = "absolute";
        document.body.appendChild(p);
        return window.__measure(p);
    }
    var innerMH = (mode === "A") ? null : "90vh";   /* 候选 A：内层去 max-height */
    var panel = window.__buildPanel(innerMH);
    panel.style.display = "";
    if (mode === "A") { jvPlaceSimpleSettingA({ 0: panel }); }
    else if (mode === "B") { jvPlaceSimpleSetting({ 0: panel }); document.body.appendChild(panel); }
    else { jvPlaceSimpleSetting({ 0: panel }); }
    return window.__measure(panel);
};
/* 候选 A：退化分支补左夹取 + 统一高度口径（模拟 364 修法方向，仅内存改写源码字符串） */
window.jvPlaceSimpleSettingA = (function () {
    var src = ${JSON.stringify(place)};
    src = src.replace('el.style.maxHeight = Math.max(120, Math.min(vh - a.bottom - m * 2, 560)) + "px";',
        'el.style.maxHeight = Math.max(120, Math.min(vh - m * 2, 560)) + "px"; el.style.left = Math.max(m, vw - m - el.getBoundingClientRect().width) + "px";');
    return eval("(function(){" + src + "; return jvPlaceSimpleSetting;})()");
})();
</script>
</body></html>`;
fs.writeFileSync(OUT, html, 'utf8');
console.log('fixture written: ' + OUT);
console.log('old-site rules extracted (' + oldRules.length + '): ' + JSON.stringify(oldRules));
