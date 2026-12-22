/* F批次针对性验证：#1 重排序6参数暴露 / #5 磁力链接独立配色 / #7 发行日期缓存开关 / #2 Jellyfin设置界面核实。
   静态源码断言（UI 方法无法脱离 DOM 单测，故验证控件存在性 + load/save 接线 + 消费点 + 默认值不回归）。 */
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, '..', 'src', 'JAV-MultiTag-V2.user.js'));
const t = fs.readFileSync(src, 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS ' + name + (detail ? ' :: ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? ' :: ' + detail : '')); }
}
function countOf(str, sub) { return str.split(sub).length - 1; }

console.log('=== F批次 #1 重排序6参数 ===');
// UI 控件
['resortMaxPages','resortDisplayCount','resortStartPage','resortBatchSize','resortPeoplePattern','resortPageParam'].forEach(id => {
  ok('F-1 UI 控件 id=' + id, new RegExp('id="' + id + '"').test(t));
});
// 配置读取（jvResortConfig 内）
ok('F-1 配置读取 resortStartPage/resortBatchSize', /s\.resortStartPage/.test(t) && /s\.resortBatchSize/.test(t));
ok('F-1 配置读取 resortPeoplePattern/resortPageParam', /s\.resortPeoplePattern/.test(t) && /s\.resortPageParam/.test(t));
// 运行期人数正则 + 非法回落
ok('F-1 运行期人数正则 __jvResortPeopleRe 定义并回退默认',
   /let __jvResortPeopleRe = JV_RESORT_PEOPLE_RE/.test(t) && /__jvResortPeopleRe = JV_RESORT_PEOPLE_RE/.test(t));
// jvResortPageUrl 第3参 pageParam 且缺省回落 page（兼容 tier1_pure 门）
ok('F-1 jvResortPageUrl 第3参 pageParam 缺省回落', /jvResortPageUrl\(baseUrl, page, pageParam\)/.test(t) && /typeof pageParam === "string" && pageParam\) \? pageParam : "page"/.test(t));
// 抓取循环用 startPage/batchSize/pageParam
ok('F-1 抓取循环用 cfg.startPage/cfg.batchSize', /p = cfg\.startPage; p <= cfg\.maxPages; p \+= cfg\.batchSize/.test(t));
ok('F-1 请求用 cfg.pageParam', /jvResortPageUrl\(base, pg, cfg\.pageParam\)/.test(t));
// load/save 接线（各至少一次）
['resortMaxPages','resortDisplayCount','resortStartPage','resortBatchSize','resortPeoplePattern','resortPageParam'].forEach(id => {
  ok('F-1 load/save 接线 ' + id,
     new RegExp('\\$\\("#' + id + '"\\)\\.val\\(settingObj\\.' + id).test(t) &&
     new RegExp('settingObj\\.' + id + ' = \\$\\("#' + id + '"\\)\\.val').test(t));
});
// 默认值不回归
ok('F-1 默认值 9/100/2/3 保持原硬编码行为',
   /settingObj\.resortMaxPages \|\| 9/.test(t) && /settingObj\.resortDisplayCount \|\| 100/.test(t) &&
   /settingObj\.resortStartPage \|\| 2/.test(t) && /settingObj\.resortBatchSize \|\| 3/.test(t));

console.log('=== F批次 #5 磁力链接独立配色 ===');
ok('F-5 jvMagnetColor 同步读色函数定义', /function jvMagnetColor\(\)\s*\{/.test(t));
ok('F-5 默认色 #0369a1 + 非法回落（6位hex校验）',
   t.includes('/^#[0-9a-fA-F]{6}$/.test(c)') && t.includes('? c : "#0369a1"'));
ok('F-5 读 jvMagnetColor 设置项同源缓存', /sv\.jvMagnetColor/.test(t) && /__jvLinkSettingCache/.test(t));
ok('F-5 UI 控件 id=jvMagnetColor (type=color)', /type="color" id="jvMagnetColor"/.test(t));
ok('F-5 load 回填 jvMagnetColor', /\$\("#jvMagnetColor"\)\.val\(/.test(t));
ok('F-5 save 写入 jvMagnetColor', /settingObj\.jvMagnetColor = \$\("#jvMagnetColor"\)\.val/.test(t));
// 消费点：评论磁力 / ed2k / MagnetHub 共 ≥4 处 jvMagnetColor() 调用（含定义内引用）；Fc2Plugin.handleMagnets 已于 2.9.15 删除（127 N-1），其磁力 a 套色模板随之消失
const magCalls = countOf(t, 'jvMagnetColor()');
ok('F-5 磁力渲染消费点 ≥4 处', magCalls >= 4, 'calls=' + magCalls);
ok('F-5 handleMagnets 磁力 a 套色模板已随死码删除（127 N-1）', !/href="magnet:\?xt=urn:btih:\$\{magnet\.hash\}"/.test(t));
ok('F-5 评论磁力/ed2k 消费点套色', /color:\$\{jvMagnetColor\(\)\}/.test(t));
ok('F-5 MagnetHub 磁力标题套色', /href="\$\{result\.magnet\}" style="color:\$\{jvMagnetColor\(\)\}/.test(t));

console.log('=== F批次 #7 发行日期缓存开关 ===');
ok('F-7 UI 控件 id=enableReleaseCache', /id="enableReleaseCache"/.test(t));
ok('F-7 load 回填 enableReleaseCache（默认启用：仅 NO 关闭）', /\$\("#enableReleaseCache"\)\.prop\("checked", settingObj\.enableReleaseCache !== NO\)/.test(t));
ok('F-7 save 写入 enableReleaseCache', /settingObj\.enableReleaseCache = \$\("#enableReleaseCache"\)\.is\(":checked"\) \? YES : NO/.test(t));
// jvQueryReleaseDate 内读开关，typeof guard + 空配置回落启用（保护 tierc_pure 缓存门）
ok('F-7 jvQueryReleaseDate 读 enableReleaseCache 且带 typeof guard', /typeof __jvLinkSettingCache !== "undefined"/.test(t) && /sv\.enableReleaseCache === "no"/.test(t));
ok('F-7 默认回落启用（cacheOn = true）', /let cacheOn = true/.test(t));
ok('F-7 读缓存受 cacheOn 限制', /if \(cacheOn && cache\[code\] && cache\[code\]\.date\) return cache\[code\]/.test(t));
ok('F-7 写缓存受 cacheOn 限制', /if \(cacheOn\) \{ cache\[code\] = result; jvWriteReleaseCache\(cache\); \}/.test(t));

console.log('=== F批次 #2 Jellyfin设置界面核实（EMBY7项已齐，triggerOnload/isEmby 无对应逻辑不新增）===');
['embyEnable','embyServerUrl','embyApiKey','embyApiPath','enableEmbyHighlight','emphasisOutlineStyle','reverseEmphasis'].forEach(id => {
  ok('F-2 EMBY 控件存在 id=' + id, new RegExp('id="' + id + '"').test(t));
});
ok('F-2 triggerOnload/isEmby 全文件无残留（V2 单EMBY源方案，不存在该逻辑）',
   !/triggerOnload/.test(t) && !/isEmby/.test(t));
ok('F-2 enableClog 已有 UI（debug 最接近现成开关）', /id="enableClog"/.test(t));

console.log('=== RESULT === pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
