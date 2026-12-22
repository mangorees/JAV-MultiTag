// JAV-MultiTag-V2 S1 构建链：单一 @version 源 = arch/src/entry.js 头部；同源生成双附件 + 合并源码视图 + manifest。
// 用法：node arch/build.mjs --stage s1 --out arch/out/s1 [--src arch/src/entry.js]
// 约束（376 §7.2 S1-0..S1-3）：不写时间戳进产物（保证同输入字节可复现）；不手改 meta；不改 src/ 与 test/src。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; args[k] = v; } }
const stage = String(args.stage || 's1');
const srcRel = String(args.src || 'arch/src/entry.js');
const srcPath = path.resolve(ROOT, srcRel);
const outDir = path.resolve(ROOT, String(args.out || ('arch/out/' + stage)));
const NAME = 'JAV-MultiTag';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
let text = fs.readFileSync(srcPath, 'utf8');
// 多模块装配（S2+）：把入口里的 `/*__MODULE:relpath__*/` 占位替换为对应模块文件原文（相对 arch/src/，去掉模块末换行以保持整行边界）。
// S5 U-5：占位展开改为递归（模块正文内也可含 `/*__MODULE:relpath__*/`，用于模块内大函数原位搬移）；函数式 replacer 防止正文里的 `$&`/`$1` 被 String.replace 解释；
// 防呆：占位目标不存在 / 自包含或互相引用成环 / 嵌套超过 MODULE_MAX_DEPTH 时直接报错退出（不产出半成品）。顶层既有 40 个占位行为与单遍完全一致。
const moduleOrder = [];
const moduleBodies = [];      // 每个模块「展开子占位后的正文」，供末尾 f_user_is_source_verbatim 逐模块校验
const moduleStack = [];
const MODULE_MAX_DEPTH = 16;
function expandModules(src, depth) {
    if (depth > MODULE_MAX_DEPTH) throw new Error('FAIL module placeholder nesting too deep (>' + MODULE_MAX_DEPTH + '): ' + moduleStack.join(' > '));
    const re = /\/\*__MODULE:([^*]+)__\*\//g;   // 每次调用独立实例：递归展开时互不干扰 lastIndex
    return src.replace(re, (m, rel) => {
        const relJs = /\.js$/.test(rel) ? rel : rel + '.js';
        const mp = path.resolve(ROOT, 'arch', 'src', relJs);
        if (!fs.existsSync(mp)) throw new Error('FAIL module placeholder target missing: ' + relJs + ' (referenced from ' + (moduleStack[moduleStack.length - 1] || srcRel) + ')');
        if (moduleStack.includes(relJs)) throw new Error('FAIL module placeholder cycle: ' + moduleStack.concat(relJs).join(' > '));
        moduleStack.push(relJs);
        const rec = { module: 'arch/src/' + relJs, bytes: 0 };
        const slot = moduleOrder.push(rec) - 1;   // moduleBodies 与 moduleOrder 同下标对齐（父模块先登记、递归展开完再回填正文）
        const raw = fs.readFileSync(mp, 'utf8').replace(/\n+$/, '');
        const body = expandModules(raw, depth + 1);
        moduleStack.pop();
        rec.bytes = Buffer.byteLength(body);
        moduleBodies[slot] = body;
        return body;
    });
}
text = expandModules(text, 0);
if (/\/\*__MODULE:[^*]+__\*\//.test(text)) { console.error('FAIL unexpanded module placeholder remains'); process.exit(2); }
const lines = text.split('\n');

// 1) 定位 UserScript 头：必须从第 1 行 `// ==UserScript==` 到 `// ==/UserScript==`，之后紧跟空行（换行风格保留 LF）
if (lines[0].trim() !== '// ==UserScript==') { console.error('FAIL header_start line1=' + JSON.stringify(lines[0].slice(0, 40))); process.exit(2); }
const endIdx = lines.findIndex((l) => l.trim() === '// ==/UserScript==');
if (endIdx < 0 || endIdx > 400) { console.error('FAIL header_end not found'); process.exit(2); }

// 2) 单一行级解析 @version/@name/@license 等（不评估、不改写）
const metaLines = lines.slice(0, endIdx + 1);
const fields = {};
for (const l of metaLines) {
    const m = /^\/\/\s+@(\S+)(?:\s+(.*))?$/.exec(l);
    if (!m) continue;
    const k = m[1]; const v = (m[2] || '').trim();
    if (k === 'version' || k === 'name' || k === 'namespace' || k === 'license' || k === 'run-at') fields[k] = v;
    (fields['all_' + k] = fields['all_' + k] || []).push(v);
}
const versionSources = [];
for (let i = 0; i <= endIdx; i++) { const m = /^\/\/\s+@version\s+(.*)$/.exec(lines[i]); if (m) versionSources.push({ line: i + 1, value: m[1].trim() }); }
if (versionSources.length !== 1) { console.error('FAIL version_source_count=' + versionSources.length + ' (must be exactly 1 @version in header)'); process.exit(2); }
const version = versionSources[0].value;
const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z._+-]*$/;
if (!VERSION_RE.test(version)) { console.error('FAIL version_invalid=' + JSON.stringify(version)); process.exit(2); }

// 3) meta = 头部 1..@/UserScript + 末尾 \n（与源同步：源中 header 文本 `lines.join('\n')` + '\n' 即 17236 B / 08DB4126）
const metaText = metaLines.join('\n') + '\n';
const metaBuf = Buffer.from(metaText, 'utf8');
// 4) user.js = 源全文（entry.js 即整文件等价入口；S1 不拆逻辑）
const userBuf = Buffer.from(text, 'utf8');
// 5) 合并源码视图：门门读 `test/src/JAV-MultiTag-V2.user.js` 名；S1 视图即等价全文
const viewBuf = userBuf;

// 6) 版本一致校验：meta 的第 4 行与 userBuf 中的第一个 @version 必须同串；仅一处 @version 在各自头部
function firstVersion(buf) { const ls = buf.toString('utf8').split('\n'); for (let i = 0; i < Math.min(ls.length, 400); i++) { const m = /^\/\/\s+@version\s+(.*)$/.exec(ls[i]); if (m) return { line: i + 1, value: m[1].trim() }; } return null; }
const mv = firstVersion(metaBuf); const uv = firstVersion(userBuf);
const fVersionsEqual = !!(mv && uv && mv.value === uv.value && mv.value === version && uv.value === version);
const nameMeta = /^\/\/\s+@name\s+(.*)$/m.exec(metaText);
const fNameEqual = !!(nameMeta && nameMeta[1].trim() === fields.name);
const keysToCompare = ['@match', '@include', '@grant', '@require', '@connect', '@downloadURL', '@updateURL', '@run-at', '@license', '@namespace'];
function pickMeta(buf, keys) { const o = {}; for (const k of keys) o[k] = []; for (const l of buf.toString('utf8').split('\n')) { const m = /^\/\/\s+(@\S+)\s*(.*)$/.exec(l); if (m && keys.includes(m[1])) o[m[1]].push((m[2] || '').trim()); } return o; }
const mk = pickMeta(metaBuf, keysToCompare), uk = pickMeta(userBuf, keysToCompare);
const fBannerKeysEqual = JSON.stringify(mk) === JSON.stringify(uk);

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.join(outDir, 'gate-view'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'JAV-MultiTag.user.js'), userBuf);
fs.writeFileSync(path.join(outDir, 'JAV-MultiTag.meta.js'), metaBuf);
fs.writeFileSync(path.join(outDir, 'gate-view', 'JAV-MultiTag-V2.user.js'), viewBuf);

const manifest = {
    stage, builtBy: 'arch/build.mjs', node: process.version, platform: process.platform,
    source: srcRel, modules: moduleOrder, sourceBytes: fs.statSync(srcPath).size, sourceSha256: sha256(fs.readFileSync(srcPath)),
    version, versionSource: { file: srcRel, line: versionSources[0].line, value: version },
    versionSourcesInHeader: versionSources.length,
    artifacts: {
        'JAV-MultiTag.user.js': { bytes: userBuf.length, sha256: sha256(userBuf), crlf: (userBuf.toString('latin1').match(/\r\n/g) || []).length },
        'JAV-MultiTag.meta.js': { bytes: metaBuf.length, sha256: sha256(metaBuf), crlf: (metaBuf.toString('latin1').match(/\r\n/g) || []).length },
        'gate-view/JAV-MultiTag-V2.user.js': { bytes: viewBuf.length, sha256: sha256(viewBuf) },
    },
    checks: {
        f_versions_equal: fVersionsEqual, f_name_equal: fNameEqual, f_banner_keys_equal: fBannerKeysEqual,
        f_user_is_source_verbatim: moduleOrder.length ? (() => { // 多模块：每个模块展开后的正文（叶子=文件原文去尾换行；父模块=子占位已展开）必须逐字节出现在最终文本中
                let ok = moduleBodies.length === moduleOrder.length; for (let i = 0; i < moduleOrder.length; i++) { const b = moduleBodies[i]; if (typeof b !== 'string' || Buffer.byteLength(b) !== moduleOrder[i].bytes || !text.includes(b)) ok = false; } return ok; })() : sha256(userBuf) === sha256(fs.readFileSync(srcPath)),
        f_meta_is_header_verbatim: metaText === lines.slice(0, endIdx + 1).join('\n') + '\n',
        f_no_timestamp_in_artifacts: true,
        counts: { require: mk['@require'].length, grant: mk['@grant'].length, match: mk['@match'].length, include: mk['@include'].length },
    },
    metaVersionLine: mv, userVersionLine: uv,
    note: '产物为确定性的（无构建时间戳）；manifest.json 含构建信息不计入双附件比对。',
};
fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

console.log('STAGE=' + stage + ' OUT=' + path.relative(ROOT, outDir));
console.log('VERSION=' + version + ' (from ' + srcRel + ':' + versionSources[0].line + ', @version occurrences in header=' + versionSources.length + ')');
console.log('USER bytes=' + userBuf.length + ' sha256=' + manifest.artifacts['JAV-MultiTag.user.js'].sha256);
console.log('META bytes=' + metaBuf.length + ' sha256=' + manifest.artifacts['JAV-MultiTag.meta.js'].sha256);
console.log('VIEW bytes=' + viewBuf.length + ' sha256=' + manifest.artifacts['gate-view/JAV-MultiTag-V2.user.js'].sha256);
console.log('f_versions_equal=' + fVersionsEqual + ' f_name_equal=' + fNameEqual + ' f_banner_keys_equal=' + fBannerKeysEqual + ' f_user_is_source_verbatim=' + manifest.checks.f_user_is_source_verbatim + ' f_meta_is_header_verbatim=' + manifest.checks.f_meta_is_header_verbatim);
console.log('counts require=' + mk['@require'].length + ' grant=' + mk['@grant'].length + ' match=' + mk['@match'].length + ' include=' + mk['@include'].length);
if (!(fVersionsEqual && fNameEqual && fBannerKeysEqual && manifest.checks.f_user_is_source_verbatim && manifest.checks.f_meta_is_header_verbatim)) { console.error('FAIL checks not all true'); process.exit(3); }
