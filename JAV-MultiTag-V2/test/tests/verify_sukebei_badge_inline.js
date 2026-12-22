/* 静态门：sukebei 绿徽标「📥 已下载」必须紧跟番号，不能绝对定位飘到整格右边缘。
 * 用户 m00003 截图：4 行番号后面，绿色徽标孤零零贴在整行最右侧，跟标题隔了 600px。
 * 根因：filterMovieList 里 tagHtml 对所有站点都硬写 position:absolute + tagPositionCss(right:0/top:5px)，
 *       而 sukebei 的 tagSel 是 td:nth-child(2) 整格（真机实测宽 821px），绝对定位必然甩到整格右缘。
 * 另外 sukebei 标题是一长串 nowrap 文本（实测 794px，超出 td 可见宽度并被 overflow:hidden 裁掉），
 * 所以「插在 <a> 之后」也不够，必须把文本节点从番号末尾切开、把徽标插进切口里。
 */
const fs = require("fs");
const path = require("path");
const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(name, cond) {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name); }
}

/* ---- 1. 徽标样式：新站点走静态行内 ---- */
ok("存在 newSiteTagCss 变量", /const newSiteTagCss = /.test(t));
ok("newSiteTagCss 是 position:static", /newSiteTagCss[\s\S]{0,400}?position:static/.test(t));
ok("newSiteTagCss 带 margin-left: 8px（与番号留 8px 间距）", /newSiteTagCss[\s\S]{0,400}?margin-left: 8px/.test(t));
ok("newSiteTagCss 不再含 absolute", (function () {
    const m = t.match(/const newSiteTagCss = "([^"]*)"/);
    if (!m) return false;
    const m2 = t.match(/const newSiteTagCss = "([^"]*)"\s*\+\s*"([^"]*)"/);
    const css = (m[1] || "") + (m2 ? m2[2] : "");
    return !/absolute/.test(css);
})());

/* ---- 2. tagHtml 三分支：isNewSite 独占静态版 ---- */
ok("tagHtml 先判 isNewSite", /const tagHtml = isNewSite \?/.test(t));
ok("isNewSite 分支用 newSiteTagCss", /const tagHtml = isNewSite \?[\s\S]{0,300}?style="\$\{newSiteTagCss\}"/.test(t));
ok("isJavDb 分支仍保留 absolute（javdb 回归保护）", /\(\(isJavDb\) \? `<span class="tag is-success status-tag"[\s\S]{0,260}?position:absolute/.test(t));
ok("javbus 分支仍是 <a class=\"a-primary status-tag\">", /`<a class="a-primary status-tag"/.test(t));

/* ---- 3. 未按 EE 时也要防跳转：data-jv-tag-inline 直接写进标签 ---- */
ok("新站点徽标自带 data-jv-tag-inline=1", /isNewSite \? `<span class="tag is-success status-tag" data-jv-tag-inline="1"/.test(t));
ok("存在点击拦截 .status-tag[data-jv-tag-inline]", /closest\("\.status-tag\[data-jv-tag-inline\]"\)/.test(t));

/* ---- 4. 切口插入：把文本节点从番号末尾切开 ---- */
ok("切口插入用 splitText 切文本节点", /var tail = tn\.splitText\(mm\.index \+ mm\[0\]\.length\)/.test(t));
ok("切口插入把徽标放在 tail 之前", /tail\.parentNode\.insertBefore\(node, tail\)/.test(t));
ok("切口定位复用 jvTitleCodeRe(carNum2)", /re2 = jvTitleCodeRe\(carNum2\)/.test(t));
ok("切口失败仍回落到 <a> 之后", /anchor\.parentNode\.insertBefore\(node, anchor\.nextSibling\)/.test(t));
ok("找不到 <a> 时回落整格", /\$h\.append\(node\)/.test(t));

/* ---- 5. EE 之后（jvInjectCard）仍然把同一个徽标挪到番号右侧 ---- */
ok("jvInjectCard 里仍会设置 data-jv-tag-inline", /tagEl\.setAttribute\("data-jv-tag-inline", "1"\)/.test(t));
ok("jvInjectCard 里仍把徽标插到 titleA.nextSibling", /titleA\.parentNode\.insertBefore\(tagEl, titleA\.nextSibling\)/.test(t));

/* ---- 6. 顺序保证：先插入站点 <a> 的切口，EE 之后才注入番号链接 ---- */
/* 运行时顺序：filterMovieList 页面加载即跑（此时还没有番号链接），jvInjectCard 只在按 EE 后跑。
   源码里 jvInjectCard 定义在前、filterMovieList 在后，所以不能比文件位置，
   改为验证「搬移的前提是 titleA 存在」——titleA 只有注入成功才有，天然保证顺序。 */
const idxFilter = t.indexOf("newSiteTagCss");
const idxInject = t.indexOf('tagEl.setAttribute("data-jv-tag-inline", "1")');
ok("两处插入点都存在", idxFilter > 0 && idxInject > 0);
ok("jvInjectCard 的搬移以 titleA 存在为前提（保证发生在 EE 之后）",
    /if \(tagEl && titleA && titleA\.parentNode\)/.test(t));
ok("注释说明了「未按 EE 时以标题 <a> 为锚」", /此时番号链接还没注入|番号链接还没注入|要按 EE/.test(t));

console.log(`\n结果：PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
