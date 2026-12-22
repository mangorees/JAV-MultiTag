/* G批次针对性验证：#3 localCodeEnable+localCodeList 本地番号清单查重 / #4 forceShowLocalBtn 本地L标记强制显示。
   静态源码断言：UI 控件存在 + load/save 接线 + 同步索引构建 + L 标记消费点 + 正规化复用 + 门抽取边界未破坏。 */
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

console.log('=== G批次 #3/#4 UI 控件 ===');
['localCodeEnable','forceShowLocalBtn','localCodeList'].forEach(id => {
  ok('G-UI 控件 id=' + id, new RegExp('id="' + id + '"').test(t));
});
ok('G-UI localCodeList 用 textarea（清单录入框）', /<textarea id="localCodeList"/.test(t));
ok('G-UI localCodeEnable 为 checkbox', /type="checkbox" id="localCodeEnable"/.test(t));
ok('G-UI forceShowLocalBtn 为 checkbox', /type="checkbox" id="forceShowLocalBtn"/.test(t));

console.log('=== G批次 #3/#4 loadForm 回填 / saveForm 写入 ===');
ok('G-load 回填 localCodeEnable', /\$\("#localCodeEnable"\)\.prop\("checked", settingObj\.localCodeEnable/.test(t));
ok('G-load 回填 forceShowLocalBtn', /\$\("#forceShowLocalBtn"\)\.prop\("checked", settingObj\.forceShowLocalBtn/.test(t));
ok('G-load 回填 localCodeList（数组换行 join）', /\$\("#localCodeList"\)\.val\(Array\.isArray\(settingObj\.localCodeList\)/.test(t));
ok('G-save 写入 localCodeEnable', /settingObj\.localCodeEnable = \$\("#localCodeEnable"\)\.is\(":checked"\)/.test(t));
ok('G-save 写入 forceShowLocalBtn', /settingObj\.forceShowLocalBtn = \$\("#forceShowLocalBtn"\)\.is\(":checked"\)/.test(t));
ok('G-save 写入 localCodeList（切分+去空）', /settingObj\.localCodeList = \(\$\("#localCodeList"\)\.val\(\) \|\| ""\)\.split\(\/\[,;\\s\]\\s\*\//.test(t));

console.log('=== G批次 #3 同步索引构建（解耦，位于 jvCreateLink 之后）===');
ok('G-index __jvLocalCodeSet/__jvLocalCodeCfg 定义', /let __jvLocalCodeSet = null/.test(t) && /let __jvLocalCodeCfg = null/.test(t));
ok('G-index 定义 jvBuildLocalCodeIndex()', /function jvBuildLocalCodeIndex\(\)/.test(t));
ok('G-index 从 __jvLinkSettingCache 读配置', /__jvLinkSettingCache && "object" == typeof __jvLinkSettingCache/.test(t));
ok('G-index 清单分隔 /[,;\\s]\\s*/ 与 Jellyfin 一致', /rawList\.split\(\/\[,;\\s\]\\s\*\//.test(t));
ok('G-index 支持数组或字符串清单', /Array\.isArray\(rawList\) \? rawList : \(typeof rawList === "string"/.test(t));
ok('G-index 复用 jvCarCodeKey 正规化', /const key = \(typeof jvCarCodeKey === "function"\) \? jvCarCodeKey\(c\)/.test(t));
ok('G-index 用 Set 去重', /const set = new Set\(\)/.test(t) && /set\.add\(key\)/.test(t));
ok('G-index truthy 接受 YES/true/"true"', /v === YES \|\| v === true \|\| v === "true"/.test(t));

console.log('=== G批次 #3/#4 命中判定 forceShowLocalBtn 映射 ===');
ok('G-hit 定义 jvLocalCodeHit(code,status)', /function jvLocalCodeHit\(code, status\)/.test(t));
ok('G-hit 未构建时懒加载重试', /if \(__jvLocalCodeSet === null\) jvBuildLocalCodeIndex\(\)/.test(t));
ok('G-hit 未开启 localCodeEnable 直接 false', /!__jvLocalCodeCfg\.enable\) return false/.test(t));
ok('G-hit 命中正规化 key', /__jvLocalCodeSet\.has\(key\)/.test(t));
ok('G-hit 六态已有时仅在 force 开启显示（忠实 Jellyfin 原意）', /return status \? !!__jvLocalCodeCfg\.force : true/.test(t));
ok('G-hit 异常安全回落 false', /catch \(e\) \{ (?:jvWarn\([^)]*\); )?return false; \}/.test(t));

console.log('=== G批次 L 标记消费点（第七通道，不改六态）===');
ok('G-L jvCreateLink 计算 localHit', /const localHit = \(typeof jvLocalCodeHit === "function"\) \? jvLocalCodeHit\(code, status\) : false/.test(t));
ok('G-L 命中时用 existColor 着色', /const color = localHit \? \(cfg\.existColor \|\| cfg\.color\)/.test(t));
ok('G-L 命中时追加 span.jv-local-icon', /s4\.className = "jv-local-icon"/.test(t));
ok('G-L L 图标文案为 L', /s4\.textContent = "L"/.test(t));
ok('G-L L 图标用 Jellyfin 蓝 #243fbf', /background:#243fbf/.test(t));
ok('G-L 依赖 existColor 消费点（批次F 预留现被使用）', /cfg\.existColor \|\| cfg\.color/.test(t));

console.log('=== G批次 触发链（保存/启动后重建索引）===');
ok('G-chain 两处 jvLoadLinkSetting().then 均触发索引构建', countOf(t, 'jvBuildLocalCodeIndex(); try { jvRescan()') >= 2, 'found=' + countOf(t, 'jvBuildLocalCodeIndex(); try { jvRescan()'));

console.log('=== G批次 门抽取边界未破坏 ===');
ok('G-guard tierc_pure 抽取起点仍在 jvCreateLink 之前', t.indexOf('let __jvLinkSettingCache = null;') < t.indexOf('function jvCreateLink(code, status)'));
ok('G-guard 新增函数位于 jvCreateLink 之后', t.indexOf('function jvLocalCodeHit(code, status)') > t.indexOf('function jvCreateLink(code, status)'));
ok('G-guard tier1_pure 抽取起点 JV_CODE_PATTERNS 未被本地清单逻辑前移插入', t.indexOf('function jvBuildLocalCodeIndex()') < t.indexOf('const JV_CODE_PATTERNS'));
ok('G-guard 六态机制未改（JV_STATE_ICONS 仍是 6 项 key）', /JV_STATE_ICONS = Object\.freeze\(\{ filter:.*waitDown:/.test(t));

console.log('=== RESULT === pass=' + pass + ' fail=' + fail);
process.exit(fail ? 1 : 0);
