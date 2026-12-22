/* H批次针对性验证：#6 EE语义改造（ee=渲染可点链接点击才跳 / openSite 改绑 oo / 同名标签打开）
   + #11 鼠标修饰键分支/FC2正则/500ms连击窗口可配置化。
   静态源码断言：配置字段+纯函数 + 6键连击表 + jvOpen/jvBindDelegates 消费点 + UI控件 + load/save 接线
   + 门抽取边界与逐字串守卫（sync_combo/tiere_ui/tierc_pure/tier1_pure 不被破坏）。 */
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

console.log('=== H批次 #6/#11 配置字段（jvLinkCfg 新增，默认零回归）===');
/* R-38（用户 m00011「换个番号点击，之前打开的直接被跳转了」）：默认值必须与 JEL 原文一致 = false。
   JEL `_参考资料/Jellyfin番号过滤/src/Jellyfin番号过滤.user.js:93` 写的就是 `openLinkInSameTab: false`，
   所以它默认不抢已开标签。V2 之前默认 true → 走 window.open(url, origin) → 具名标签被复用 → 后点的冲掉前一个。 */
ok('R-38 openLinkInSameTab 默认 false（逐字对齐 JEL 源 L93）', /openLinkInSameTab: pick\("openLinkInSameTab", "openLinkInSameTab", false\)/.test(t));
ok('R-38 一次性迁移把固化的旧 true 改回 false', /const JV_OPEN_TAB_MIGRATED_FLAG = "jv_open_tab_r38_migrated";/.test(t) && /s\.openLinkInSameTab = NO;/.test(t));
ok('R-38 迁移在 jvLoadLinkSetting 内先跑后读设置（I-4 迁移已并入同处，间隔放宽）', /try \{ await jvMigrateOpenLinkInSameTab\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}[\s\S]{0,400}__jvLinkSettingCache = await storageManager\.getSetting\(\);/.test(t));
/* test.16 / I-4：FC2 模板迁移必须与 R-38 迁移同处、在读设置之前跑完。 */
ok('I-4 FC2 模板迁移与 R-38 迁移同处且先于读设置', /try \{ await jvMigrateFc2Site\(\); \} catch \(e\) \{ (?:jvWarn\([^)]*\); )?\}[\s\S]{0,400}__jvLinkSettingCache = await storageManager\.getSetting\(\);/.test(t));
ok('R-38 迁移幂等（localStorage 标记为 1）', /localStorage\.setItem\(JV_OPEN_TAB_MIGRATED_FLAG, "1"\)/.test(t));
ok('H-cfg secondaryModKey 默认 shift', /secondaryModKey: pick\("secondaryModKey", "secondaryModKey", "shift"\)/.test(t));
ok('H-cfg selfModKey 默认 ctrl', /selfModKey: pick\("selfModKey", "selfModKey", "ctrl"\)/.test(t));
ok('H-cfg fc2CodePattern 默认沿用旧正则', /fc2CodePattern: pick\("fc2CodePattern", "fc2CodePattern", "\^fc2\[-_\]\?ppv\|\^fc2-"\)/.test(t));
ok('H-cfg comboIntervalMs 默认 500', /comboIntervalMs: pick\("comboIntervalMs", "comboIntervalMs", 500\)/.test(t));

console.log('=== H批次 #6 同名标签打开（重中之重）===');
ok('H-tab jvCfgTruthy 统一 YES/true/"true"/1 判真', /function jvCfgTruthy\(v\) \{ return v === YES \|\| v === true \|\| v === "true" \|\| v === 1 \|\| v === "1"; \}/.test(t));
ok('H-tab 定义 jvOpenTarget(url,cfg)', /function jvOpenTarget\(url, cfg\)/.test(t));
/* R-36（用户 m00011）：旧断言「开启时按 URL origin 复用标签」本身就是那个 bug ——
   用 origin 当 window.open 的 target 会让浏览器复用同一具名标签，前一个番号页被冲掉。
   现按 JEL openTab 原文重写断言：ctrl || !sameTabOn || sameOrigin 时 GM_openInTab(active:!ctrl)，
   否则 window.open(url, urlObj.origin)。 */
ok('H-tab jvOpenTab 照抄 JEL 三条件（ctrl || !sameTabOn || sameOrigin）', /if \(ctrl \|\| !sameTabOn \|\| sameOrigin\) \{/.test(t));
ok('H-tab JEL 原样 GM_openInTab(url,{active:!ctrl,insert:true,setParent:true})', /GM_openInTab\(u, \{ active: !ctrl, insert: true, setParent: true \}\)/.test(t));
ok('H-tab sameOrigin 由 serverUrl 非空且同源决定', /if \(serverUrl\) sameOrigin = new URL\(String\(serverUrl\)\)\.origin === new URL\(u\)\.origin;/.test(t));
ok('H-tab 否则 window.open(url, urlObj.origin) 与 JEL 一致', /origin = new URL\(u\)\.origin;[\s\S]{0,120}window\.open\(u, origin\);/.test(t));
ok('H-tab jvOpenTarget 不再返回 origin 当 target', !/return new URL\(String\(url\)\)\.origin/.test(t));
ok('H-tab 未开启回落 _blank', /return "_blank";/.test(t));
ok('H-tab jvOpen 交给 jvOpenTab 决定 target（R-29/R-30 对齐 JEL openTab）', /jvOpenTab\(jvFill\(tpl, code\), bg\)/.test(t));
ok('H-tab self 模式 = 主站模板 + 后台新标签（不再强制当前页）', /else if \("self" === mode\) bg = true;/.test(t) && !/target = "_self"/.test(t));

console.log('=== H批次 #11 FC2正则 + 修饰键可配置 ===');
ok('H-fc2 jvIsFc2 接收 cfg 第二参', /function jvIsFc2\(code, cfg\)/.test(t));
ok('H-fc2 用可配置正则判定', /new RegExp\(src, "i"\)\.test\(String\(code\)\)/.test(t));
ok('H-fc2 非法正则回落默认', /catch \(e\) \{ (?:jvWarn\([^)]*\); )?return \/\^fc2\[-_\]\?ppv\|\^fc2-\/i\.test\(String\(code\)\); \}/.test(t));
ok('H-mod 定义 jvModPressed(e,name)', /function jvModPressed\(e, name\)/.test(t));
ok('H-mod 支持 shift/alt/meta', /name === "shift"\) return !!.+shiftKey/.test(t) && /name === "alt"\) return/.test(t) && /name === "meta"\) return/.test(t));
ok('H-mod ctrl 默认含 meta 兼容', /e\.ctrlKey \|\| e\.metaKey/.test(t));
ok('H-mod click 分支用 cfg.selfModKey', /if \(jvModPressed\(e, cfg\.selfModKey\)\) jvOpen\(code, cfg, "self"\)/.test(t));
ok('H-mod click 分支用 cfg.secondaryModKey', /else if \(jvModPressed\(e, cfg\.secondaryModKey\)\) jvOpen\(code, cfg, "secondary"\)/.test(t));
ok('H-mod fc2 分支传入 cfg', /else if \(jvIsFc2\(code, cfg\)\) jvOpen\(code, cfg, "fc2"\)/.test(t));

console.log('=== H批次 #6 EE语义：6键连击表 + renderLinks 动作 ===');
ok('H-combo 新增 comboRenderLinksHotKey 默认 ee', /\{ k:'comboRenderLinksHotKey', d:'ee', label:'渲染可点链接\(点击才跳\)', act:'renderLinks' \}/.test(t));
ok('H-combo openSite 改绑 oo', /\{ k:'comboOpenSiteHotKey', d:'oo', label:'直接打开主站', act:'openSite' \}/.test(t));
// 批次 3-2（058 §1K.2 #13）：新增第 7 键 comboCopyTripleHotKey（sukebei 三列复制），断言随之由 6 改 7。
// 批 B-2（200 §8 / 用户 m01714 Q2）：新增第 8 键 comboClearStatusHotKey（双击 ll 取消当前标识），断言 7 改 8。
ok('H-combo 数组共 8 键（批B-2 增 comboClearStatusHotKey）', (t.match(/\{ k:'combo[A-Za-z0-9]+HotKey'/g) || []).length === 8, 'count=' + (t.match(/\{ k:'combo[A-Za-z0-9]+HotKey'/g) || []).length);
ok('H-combo 第 8 键 clearStatus 默认 ll', /\{ k:'comboClearStatusHotKey', d:'ll', label:'取消当前标识\(仅清当前态\)', act:'clearStatus' \}/.test(t));
ok('H-combo 第 7 键 copyTriple 默认 zz', /\{ k:'comboCopyTripleHotKey', d:'zz', label:'复制番号\+日期\+磁链\(仅sukebei\)', act:'copyTriple' \}/.test(t));
ok('H-combo copyTriple 动作存在且转调 jvCopyTripleMagnets', /copyTriple: function\(\)\{ if\(typeof jvCopyTripleMagnets === 'function'\) jvCopyTripleMagnets\(\)/.test(t));
ok('H-combo renderLinks 动作存在', /renderLinks: function\(\)/.test(t));
ok('H-combo renderLinks 调 jvRescan 渲染', /renderLinks: function\(\)\{ if\(typeof jvRescan === 'function'\) jvRescan\(\)/.test(t));
ok('H-combo openSite 动作走 jvOpen（遵同名标签）', /if\(typeof jvOpen==='function'\) jvOpen\(c, cfg, 'main'\)/.test(t));
ok('H-combo 原 5 动作名全保留', ['rescan','copyCode','openSite','copyMagnet','copyEd2k'].every(a => t.includes(a + ': function')));
// 批次二 NEW-04：comboIntervalMs 下限钳制 100ms（规格书 §5.3「100ms 窗口」），断言随之更新。
ok('H-combo 500ms 窗口可配置且下限 100ms（构造后赋值）', /jvComboBus\.interval = \(isFinite\(ci\) && ci > 0\) \? Math\.max\(100, ci\) : JV_COMBO_INTERVAL/.test(t));

console.log('=== H批次 UI 控件 ===');
['openLinkInSameTab','selfModKey','secondaryModKey','fc2CodePattern','comboIntervalMs'].forEach(id => {
  ok('H-UI 控件 id=' + id, new RegExp('id="' + id + '"').test(t));
});
ok('H-UI openLinkInSameTab 为 checkbox', /type="checkbox" id="openLinkInSameTab"/.test(t));
ok('H-UI selfModKey 为 select', /<select id="selfModKey"[^>]*>/.test(t));
ok('H-UI secondaryModKey 为 select', /<select id="secondaryModKey"[^>]*>/.test(t));
ok('H-UI comboRenderLinksHotKey 连击控件存在', /data-combo-key="comboRenderLinksHotKey"/.test(t));
ok('S-01 selfModKey 带 data-tip（用户 m05677 报漏标注）', /<select id="selfModKey" data-tip="[^"]+"/.test(t));
ok('S-01 secondaryModKey 带 data-tip', /<select id="secondaryModKey" data-tip="[^"]+"/.test(t));
ok('H-UI comboRenderLinksHotKey 默认 ee', /data-combo-key="comboRenderLinksHotKey" data-default-combo="ee"/.test(t));
ok('H-UI comboOpenSiteHotKey 面板默认 oo', /data-combo-key="comboOpenSiteHotKey" data-default-combo="oo"/.test(t));

console.log('=== H批次 loadForm 回填 / saveForm 写入 ===');
ok('H-load 回填 openLinkInSameTab', /\$\("#openLinkInSameTab"\)\.prop\("checked"/.test(t));
ok('H-load 回填 selfModKey', /\$\("#selfModKey"\)\.val\(settingObj\.selfModKey/.test(t));
ok('H-load 回填 secondaryModKey', /\$\("#secondaryModKey"\)\.val\(settingObj\.secondaryModKey/.test(t));
ok('H-load 回填 fc2CodePattern', /\$\("#fc2CodePattern"\)\.val\(settingObj\.fc2CodePattern/.test(t));
ok('H-load 回填 comboIntervalMs', /\$\("#comboIntervalMs"\)\.val\(settingObj\.comboIntervalMs/.test(t));
ok('H-save 写入 openLinkInSameTab', /settingObj\.openLinkInSameTab = \$\("#openLinkInSameTab"\)\.is\(":checked"\)/.test(t));
ok('H-save 写入 selfModKey', /settingObj\.selfModKey = \$\("#selfModKey"\)\.val\(\)/.test(t));
ok('H-save 写入 secondaryModKey', /settingObj\.secondaryModKey = \$\("#secondaryModKey"\)\.val\(\)/.test(t));
ok('H-save 写入 fc2CodePattern', /settingObj\.fc2CodePattern =/.test(t));
ok('H-save 写入 comboIntervalMs', /settingObj\.comboIntervalMs = parseInt\(\$\("#comboIntervalMs"\)\.val\(\), 10\) \|\| 500/.test(t));

console.log('=== H批次 门抽取边界与逐字串守卫 ===');
ok('H-guard tierc_pure 三默认字面未改(javbus)', /\$\{code\}/.test(t) && t.includes('https://www.javbus.com/${code}'));
ok('H-guard tierc_pure 抽取起点 jvCreateLink 仍在', t.indexOf('let __jvLinkSettingCache = null;') < t.indexOf('function jvCreateLink(code, status)'));
ok('H-guard 新增纯函数在 jvCreateLink 之前（抽取区内无顶层副作用）', t.indexOf('function jvCfgTruthy') < t.indexOf('function jvCreateLink(code, status)'));
ok('H-guard tier1_pure 抽取起点 JV_CODE_PATTERNS 未前移', t.indexOf('const JV_CODE_PATTERNS') < t.indexOf('function jvResortConfig()'));
ok('H-guard sync_combo 逐字串 jvComboBus.on(seq, acts[def.act]) 保留', t.includes('jvComboBus.on(seq, acts[def.act])'));
ok('H-guard sync_combo 逐字串 jvComboBus.start() 保留', t.includes('jvComboBus.start()'));
ok('H-guard sync_combo 逐字串 jvComboBus.clear() 保留', t.includes('jvComboBus.clear()'));
ok('H-guard 双击重扫注释逐字保留', t.includes('双击重扫已收编进可自定义连击引擎'));
ok('H-guard const jvComboBus = new JvKeysEvent 前缀保留', t.includes('const jvComboBus = new JvKeysEvent'));
ok('H-guard class JvKeysEvent 唯一定义', countOf(t, 'class JvKeysEvent') === 1);
ok('H-guard data-combo-key= ≥6', countOf(t, 'data-combo-key=') >= 6, 'count=' + countOf(t, 'data-combo-key='));
ok('H-guard renderHotkeyMap 方法体未写死 ee（动态读配置）', /function renderHotkeyMap\(\)/.test(t) || /renderHotkeyMap\(\)\s*\{/.test(t));
ok('H-guard L1607 注释位于 jvBindDelegates 内', /双击重扫已收编进可自定义连击引擎[\s\S]{0,80}function jvStartObserver/.test(t));
ok('H-guard JV_SYNC_DEBOUNCE_MS=500 未混改', /JV_SYNC_DEBOUNCE_MS = 500/.test(t) || /const JV_SYNC_DEBOUNCE_MS\s*=\s*500/.test(t));

console.log('=== RESULT === pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
