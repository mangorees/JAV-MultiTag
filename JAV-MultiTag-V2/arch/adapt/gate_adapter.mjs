// S1-4 门适配层：把 65 个未改门放入 test/_arch_tmp/s1/mirror/tests/，仅把 SRC 常量的
//   path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js")  →  path.resolve(process.env.JAVMT_S1_VIEW || 原路径)
// 断言一字不改。运行：node arch/adapt/gate_adapter.mjs --stage s1 --view arch/out/s1/gate-view/JAV-MultiTag-V2.user.js --out arch/out/s1/gates
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; args[k] = v; } }
const stage = String(args.stage || 's1');
const view = path.resolve(ROOT, String(args.view || 'arch/out/s1/gate-view/JAV-MultiTag-V2.user.js'));
const outDir = path.resolve(ROOT, String(args.out || 'arch/out/s1/gates'));
const srcDir = path.join(ROOT, 'test', 'tests');
const mirrorDir = path.join(ROOT, 'test', '_arch_tmp', stage, 'mirror', 'tests');
const files = fs.readdirSync(srcDir).filter((f) => /^verify_.*\.js$/.test(f)).sort();
if (!fs.existsSync(view)) { console.error('FAIL view missing: ' + view); process.exit(2); }
// 视图在镜像目录内保留 `test/src` 路径语义段（376 §2.5/§7.2 推荐）：verify_v350t8_entry.js:83 与 verify_v350t9_perf.js:258 的路径字面量断言要求 SRC 路径含 test\src。
const semanticView = path.join(ROOT, 'test', '_arch_tmp', stage, 'test', 'src', 'JAV-MultiTag-V2.user.js');
if (path.resolve(semanticView) !== path.resolve(view)) {
    fs.mkdirSync(path.dirname(semanticView), { recursive: true });
    fs.copyFileSync(view, semanticView);
}
const viewForGates = semanticView;

// 1) 建镜像（只在 test/_arch_tmp/s1/mirror/tests；不动原件）
fs.mkdirSync(mirrorDir, { recursive: true });
const RE = /path\.join\(__dirname,\s*(['"])\.\.['"]\s*,\s*(['"])src['"]\s*,\s*(['"])JAV-MultiTag-V2\.user\.js['"]\s*\)/g;
const mirrorLog = [];
let patched = 0;
for (const f of files) {
    const t = fs.readFileSync(path.join(srcDir, f), 'utf8');
    let n = 0;
    const t2 = t.replace(RE, (m) => { n++; return 'path.resolve(process.env.JAVMT_S1_VIEW || ' + m + ')'; });
    if (n > 0) patched++;
    mirrorLog.push({ file: f, patchedCalls: n, sha256Rewritten: n ? 'yes' : 'verbatim copy', readsSrc: /JAV-MultiTag-V2\.user\.js/.test(t) });
    fs.writeFileSync(path.join(mirrorDir, f), t2, 'utf8');
}
// 相对 require 的夹具/环境文件原样复制
const copied = [];
for (const f of ['_javdb_v2_real_env.js', '_fixture_cross_tab_guard.js']) { const p = path.join(srcDir, f); if (fs.existsSync(p)) { fs.copyFileSync(p, path.join(mirrorDir, f)); copied.push(f); } }
// _javdb_v2_real_env.js 按 ROOT=join(__dirname,..,..) 读 ROOT/test/tests/_vendor/jquery.min.js；镜像目录层级不同，原样复制该只读夹具到其期望位置。
{
    const vendorDst = path.join(ROOT, 'test', '_arch_tmp', stage, 'test', 'tests', '_vendor');
    fs.mkdirSync(vendorDst, { recursive: true });
    for (const f of ['jquery.min.js']) { const p = path.join(srcDir, '_vendor', f); if (fs.existsSync(p)) { fs.copyFileSync(p, path.join(vendorDst, f)); copied.push('_vendor/' + f); } }
}

// S3 门字面量变更（仅镜像内）；原件 test/tests 不动；变更登记 arch/out/<stage>/gates/gate_changes.json
const s3Patches = stage === 's3' ? [
 { file: 'verify_panel_template.js', from: "length === 7, 'R-35 侧栏 7 项'", to: "length === 15, 'R-35 侧栏 15 项（S3 U2/U5 裁定 7→15）'", why: '362 §3/376 S3：菜单 7→15 为用户 U2 裁定；侧栏计数断言随裁定更新' },
 { file: 'verify_panel_template.js', from: "length === 7, 'R-35 面板 7 个'", to: "length === 15, 'R-35 面板 15 个（S3 U2/U5 裁定 7→15）'", why: '同上：.content-panel 7→15' },
 { file: 'verify_batch1to4.js', from: '["backup-panel", "base-panel", "filter-panel", "task-panel", "domain-panel", "hotkey-panel", "cache-panel"]', to: '["base-panel", "state-panel", "match-panel", "filter-panel", "translate-panel", "site-panel", "list-panel", "detail-panel", "appearance-panel", "task-panel", "hotkey-panel", "net-panel", "cache-panel", "backup-panel", "plugin-panel"]', why: '362 §3/§3.1 + U5：15 个 data-panel 目标集合；domain-panel 更名 site-panel' },
] : [];
const s3Applied = [];
for (const p of s3Patches) {
 const fp = path.join(mirrorDir, p.file);
 let tx = fs.readFileSync(fp, 'utf8');
 const before = tx;
 const parts = tx.split(p.from);
 if (parts.length === 1) {
  // t14（阶段6 门修复）：原件已按 S3 U2/U5 裁定永久更新为 15 项断言，S3 镜像锚点不再存在；
  // 不再抛错也不再重复改写，仅登记「已并入原件」以便 s3 阶段可重跑（不改断言口径）。
  s3Applied.push({ file: p.file, line: 1, kind: 'already-in-original', from: p.from, to: p.to, why: p.why + '；t14：原件已更新，无需镜像补丁' });
  continue;
 }
 if (parts.length !== 2) throw new Error('S3 patch anchor count != 1 in ' + p.file + ' :: ' + p.from);
 tx = parts.join(p.to);
 fs.writeFileSync(fp, tx, 'utf8');
 const line0 = before.slice(0, before.indexOf(p.from)).split('\n').length;
 s3Applied.push({ file: p.file, line: line0, from: p.from, to: p.to, why: p.why });
}
if (stage === 's3') { fs.writeFileSync(path.join(outDir, 'gate_changes.json'), JSON.stringify({ stage, note: 'only mirror copies under test/_arch_tmp/s3/mirror/tests patched; originals untouched', applied: s3Applied }, null, 1)); if (fs.existsSync(path.join(outDir, 'gates_run.log'))) fs.rmSync(path.join(outDir, 'gates_run.log')); }

// S5 门适配（仅镜像内；原件 test/tests 不动）：S5 catch 收敛在 catch 内前插 jvWarn(...)，不改断言口径；
// 仅补镜像作用域（globalThis.jvWarn 空桩，供 new Function 独立求值的门）与放宽对 catch 字面量/字符滑窗的断言（可选 jvWarn 片段）。
const s5Global = ['verify_fullsync.js', 'verify_overwrite_guard.js', 'verify_search_terms.js', 'verify_tier1_pure.js', 'verify_tierc_pure.js', 'verify_v292_sync_protocol.js', 'verify_v294_rework.js', 'verify_v37_batch5.js', 'verify_write_key.js', 'verify_v280_layer4.js', 'verify_v280_layer3.js', 'verify_v296_stage2.js'];
const s5Patches = [
 { file: 'verify_b_actor_defer.js', from: '/try \\{ _jvSelf\\.doFilter\\((?:true)?\\); \\} catch \\(e\\) \\{\\}/.test(t)', to: '/try \\{ _jvSelf\\.doFilter\\((?:true)?\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/.test(t)', why: 'S5 在空 catch 内补 jvWarn 留痕：catch(e) 后允许可选 jvWarn 片段；断言「唤醒走 doFilter 复用单飞闸」口径不变' },
 { file: 'verify_emby_merge.js', from: 't.indexOf("try { await jvEmbyMarkVisibleLinks(); } catch (e) {}") < t.indexOf("try { await jvOutlineVisibleLinks(); } catch (e) {}")', to: 't.indexOf("await jvEmbyMarkVisibleLinks();") < t.indexOf("await jvOutlineVisibleLinks();") && /try \\{ await jvEmbyMarkVisibleLinks\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/.test(t) && /try \\{ await jvOutlineVisibleLinks\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/.test(t)', why: 'S5 jvWarn 插入后原 catch 字面量消失；改为两处 try/catch 均在且先后顺序不变（语义等价）' },
 { file: 'verify_emby_merge.js', from: 'const rescanI = t.indexOf("try { if (jvRenderGateOpen() && typeof jvEmbyVisibleRefresh === \\"function\\") setTimeout(jvEmbyVisibleRefresh, 60); } catch (e) {}");', to: 'const rmRescan = t.match(/try \\{ if \\(jvRenderGateOpen\\(\\) && typeof jvEmbyVisibleRefresh === "function"\\) setTimeout\\(jvEmbyVisibleRefresh, 60\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/); const rescanI = rmRescan ? rmRescan.index : -1;', why: '同一 catch 字面量放宽：定位点仍取该 try/catch 起点，后续 schedBlock 断言不变' },
 { file: 'verify_tierg_ui.js', from: '/catch \\(e\\) \\{ return false; \\}/.test(t)', to: '/catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?return false; \\}/.test(t)', why: 'G-hit 异常回落 false：catch 内允许前置 jvWarn 留痕，原 return false 仍在' },
 { file: 'verify_tierh_ui.js', from: '/try \\{ await jvMigrateOpenLinkInSameTab\\(\\); \\} catch \\(e\\) \\{\\}[\\s\\S]{0,400}__jvLinkSettingCache = await storageManager\\.getSetting\\(\\);/.test(t)', to: '/try \\{ await jvMigrateOpenLinkInSameTab\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}[\\s\\S]{0,400}__jvLinkSettingCache = await storageManager\\.getSetting\\(\\);/.test(t)', why: 'R-38 迁移先于读设置：仅放宽 catch 内可选 jvWarn，400 字符窗不变' },
 { file: 'verify_tierh_ui.js', from: '/try \\{ await jvMigrateFc2Site\\(\\); \\} catch \\(e\\) \\{}[\\s\\S]{0,400}__jvLinkSettingCache = await storageManager\\.getSetting\\(\\);/.test(t)', to: '/try \\{ await jvMigrateFc2Site\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}[\\s\\S]{0,400}__jvLinkSettingCache = await storageManager\\.getSetting\\(\\);/.test(t)', why: 'I-4 FC2 迁移与 R-38 同处先于读设置：仅放宽 catch 内可选 jvWarn，400 字符窗不变' },
 { file: 'verify_tierh_ui.js', from: '/catch \\(e\\) \\{ return \\/\\^fc2\\[-_\\]\\?ppv\\|\\^fc2-\\/i\\.test\\(String\\(code\\)\\); \\}/.test(t)', to: '/catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?return \\/\\^fc2\\[-_\\]\\?ppv\\|\\^fc2-\\/i\\.test\\(String\\(code\\)\\); \\}/.test(t)', why: 'H-fc2 非法正则回落默认：catch 内允许前置 jvWarn，回落正则不变' },
 { file: 'verify_v280_layer3.js', from: 't.indexOf("try { jvRestoreAllMoreTools(); } catch (e) {}") >= 0);', to: '/try \\{ jvRestoreAllMoreTools\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/.test(t));', why: 'A3-12i 收起入口：原 catch 字面量放宽为可选 jvWarn，调用仍须在 try 内' },
 { file: 'verify_v291_emby_detect.js', from: 'probe.indexOf("catch (e) { return !1; }") >= 0);', to: '/catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?return !1; \\}/.test(probe));', why: 'C3-3 异常吞掉返回 false：探针片段内 catch 允许前置 jvWarn，return !1 仍在' },
 { file: 'verify_v291_emby_detect.js', from: 't.indexOf("setTimeout(function () { try { jvEmbyAutoDetect(!1); } catch (e) {} }") >= 0);', to: '/setTimeout\\(function \\(\\) \\{ try \\{ jvEmbyAutoDetect\\(!1\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\} \\}/.test(t));', why: 'C7-1 启动尾 setTimeout 包 try/catch：catch 允许可选 jvWarn' },
 { file: 'verify_v291_emby_detect.js', from: 't.indexOf("setTimeout(function () { try { jvEmbyAutoDetect(!1); } catch (e) {} }, 1500)") >= 0);', to: '/setTimeout\\(function \\(\\) \\{ try \\{ jvEmbyAutoDetect\\(!1\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\} \\}, 1500\\)/.test(t));', why: 'C7-3 启动探测 1500ms 挂尾：catch 允许可选 jvWarn，延时 1500 不变' },
 { file: 'verify_v37_batch6.js', from: '/try \\{ jvPrivacyMaskBoot\\(\\); \\} catch \\(e\\) \\{\\}/.test(s)', to: '/try \\{ jvPrivacyMaskBoot\\(\\); \\} catch \\(e\\) \\{ (?:jvWarn\\([^)]*\\); )?\\}/.test(s)', why: '启动时调用 jvPrivacyMaskBoot：原 catch 字面量放宽为可选 jvWarn，调用于 try 内不变' },
 { file: 'verify_batch1to4.js', from: '/try\\s*\\{\\s*jvRenderArmed = false;\\s*\\}\\s*catch\\(e\\)\\s*\\{\\}/.test(T)', to: '/try\\s*\\{\\s*jvRenderArmed = false;\\s*\\}\\s*catch\\(e\\)\\s*\\{\\s*(?:jvWarn\\([^)]*\\);\\s*)?\\}/.test(T)', why: 'B1-12 ss 收回渲染门禁：原 catch(e){} 放宽为允许 jvWarn，jvRenderArmed=false 仍在 try 内' },
 { file: 'verify_reset_auth.js', from: '[\\s\\S]{0,1200}jvEmbyCfg\\(', to: '[\\s\\S]{0,1400}jvEmbyCfg\\(', why: 'jvResetXhrAuth 内 S5 前插 9 处 jvWarn：jvEmbyCfg( 实测偏移 1042→1318 字符（起点 async function 起算），滑窗 1200→1400（+200，余量 158→82）' },
 { file: 'verify_reset_auth.js', from: 't.indexOf("async function jvResetXhrAuth()") + 3200)));', to: 't.indexOf("async function jvResetXhrAuth()") + 3500)));', why: 'XHR 安全 清理指引：实测偏移 3084→3406 字符，滑窗 3200→3500（+300）' },
 { file: 'verify_reset_auth.js', from: '[\\s\\S]{0,3400}GM_setClipboard\\(text\\)', to: '[\\s\\S]{0,3700}GM_setClipboard\\(text\\)', why: 'GM_setClipboard(text) 复制结果：实测偏移 3248→3570 字符，滑窗 3400→3700（+300）' },
 { file: 'verify_reset_auth.js', from: '[\\s\\S]{0,3600}console\\.info\\(', to: '[\\s\\S]{0,3800}console\\.info\\(', why: 'console.info( 控制台输出：实测偏移 3296→3664 字符，滑窗 3600→3800（+200）' },
];
const s5Applied = [];
const s5On = stage === 's5' || stage === 's6gmhttp'; // S6 阶段源码已含 S5 catch 收敛，s6 镜像同样需要 S5 适配（原 s5 行为不变：stage==='s5' 照旧）
if (s5On) {
    for (const f of s5Global) {
        const fp = path.join(mirrorDir, f);
        const tx = fs.readFileSync(fp, 'utf8');
        if (!tx.startsWith('globalThis.jvWarn')) fs.writeFileSync(fp, 'globalThis.jvWarn = globalThis.jvWarn || function(){};\n' + tx, 'utf8');
        s5Applied.push({ file: f, line: 1, kind: 'stub-scope', from: '(镜像顶部无 jvWarn 全局桩)', to: 'globalThis.jvWarn = globalThis.jvWarn || function(){};', why: '该门用 new Function 抽源码片段独立求值，作用域无 jvWarn，S5 后 catch 内 jvWarn(...) 报 ReferenceError；只在镜像顶部补空桩，不改任何断言与 arch/src 顶层 jvWarn 声明' });
    }
    for (const p of s5Patches) {
        const fp = path.join(mirrorDir, p.file);
        const before = fs.readFileSync(fp, 'utf8');
        const parts = before.split(p.from);
        if (parts.length !== 2) throw new Error('S5 patch anchor count != 1 in ' + p.file + ' :: ' + p.from);
        const line0 = before.slice(0, before.indexOf(p.from)).split('\n').length;
        fs.writeFileSync(fp, parts.join(p.to), 'utf8');
        s5Applied.push({ file: p.file, line: line0, kind: 'literal-or-window-relax', from: p.from, to: p.to, why: p.why });
    }
    fs.writeFileSync(path.join(outDir, 'gate_changes.json'), JSON.stringify({ stage, note: 'only mirror copies under test/_arch_tmp/<stage>/mirror/tests patched; originals under test/tests untouched; assertions relaxed only for S5 jvWarn insertion inside catch', applied: s5Applied }, null, 1));
    if (fs.existsSync(path.join(outDir, 'gates_run.log'))) fs.rmSync(path.join(outDir, 'gates_run.log'));
}

// S6 端口适配（仅镜像内；原件 test/tests 不动）：S6 把 5 处内部 `window.gmHttp.get(` 改为 `jvPorts.gmHttp().get(`。
// 新 Function 切片沙箱里没有 jvPorts：镜像内只在求值前一行注入 `const jvPorts = { gmHttp: () => window.gmHttp };`（桥到各门既有 mockWindow.gmHttp 桩），
// 另把三处静态字面断言里的 `window\.gmHttp\.get` 放宽为 `(?:window\.gmHttp|jvPorts\.gmHttp\(\))\.get`。语义断言不变，假阴/假阳均不放行。
const s6SandboxFiles = ['verify_emby_cache.js', 'verify_emby_dup.js', 'verify_emby_merge.js', 'verify_tierc_pure.js'];
// 每门一处：把 new Function 的形参列表追加 'jvPorts'，并在对应调用实参表末尾追加桥对象；不改任何断言、不改切片内容、不改 mock 行为。
const s6SandboxPatches = [
    { file: 'verify_emby_cache.js', pairs: [
        ['api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams",', 'api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams", "jvPorts",'],
        [')(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams);', ')(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams, jvPortsBridge(mockWindow));']
    ] },
    { file: 'verify_emby_dup.js', pairs: [
        ["api = new Function('window', 'clog', 'encodeURIComponent', 'jvWarn', 'jvInfo', 'fetch', 'URLSearchParams',", "api = new Function('window', 'clog', 'encodeURIComponent', 'jvWarn', 'jvInfo', 'fetch', 'URLSearchParams', 'jvPorts',"],
        [')(mockWindow, mockClog, encodeURIComponent, jvWarn, jvInfo, mockFetch, URLSearchParams);', ')(mockWindow, mockClog, encodeURIComponent, jvWarn, jvInfo, mockFetch, URLSearchParams, jvPortsBridge(mockWindow));']
    ] },
    { file: 'verify_emby_merge.js', pairs: [
        ['const api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams",', 'const api = new Function("window", "clog", "encodeURIComponent", "jvWarn", "jvInfo", "fetch", "URLSearchParams", "jvPorts",'],
        [')(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams);', ')(mockWindow, { warn: kw, log: kw }, encodeURIComponent, kw, kw, mockFetch, URLSearchParams, jvPortsBridge(mockWindow));']
    ] },
    { file: 'verify_tierc_pure.js', pairs: [
        ["api = new Function('window', 'storageManager', 'encodeURIComponent', 'decodeURIComponent',", "api = new Function('window', 'storageManager', 'encodeURIComponent', 'decodeURIComponent', 'jvPorts',"],
        [')(mockWindow, mockStorage, encodeURIComponent, decodeURIComponent);', ')(mockWindow, mockStorage, encodeURIComponent, decodeURIComponent, jvPortsBridge(mockWindow));']
    ] }
];
const s6BridgeDecl = "\nconst jvPortsBridge = (w) => ({ gmHttp: () => w.gmHttp }); // S6 镜像端口桥：端口读取落到本门既有 mockWindow.gmHttp 桩\n";
const s6Patches = [
    { file: 'verify_emby_cache.js', from: '/const resp2 = await window\\.gmHttp\\.get[\\s\\S]{0,160}?jvEmbyCacheSet\\(term, cfg, headers, resp2\\);/', to: '/const resp2 = await (?:window\\.gmHttp|jvPorts\\.gmHttp\\(\\))\\.get[\\s\\S]{0,160}?jvEmbyCacheSet\\(term, cfg, headers, resp2\\);/', why: 'GM 回落后写缓存：只把被调用者字面放宽为 window.gmHttp 或 jvPorts.gmHttp()，缓存参数与 160 字符窗不变' },
    { file: 'verify_fullsync.js', from: '/window\\.gmHttp\\.get\\(String\\(cfg\\.root\\)/', to: '/(?:window\\.gmHttp|jvPorts\\.gmHttp\\(\\))\\.get\\(String\\(cfg\\.root\\)/', why: 'GM 通道兜底：只放宽被调用者字面，参数 String(cfg.root) 不变' },
    { file: 'verify_reset_auth.js', from: '/async function jvResetXhrAuth\\(\\)[\\s\\S]{0,4400}window\\.gmHttp\\.get\\(/', to: '/async function jvResetXhrAuth\\(\\)[\\s\\S]{0,4400}jvPorts\\.gmHttp\\(\\)\\.get\\(/', why: 'GM 代理通道自检：5 处调用点改为端口读取（实测偏移 2841 < 4400，窗口不用改），断言改为要求端口形态' },
    { file: 'verify_dead_code.js', from: 'const re = /const\\s+fc2av\\s*=\\s*this\\.getBean\\("Fc2By123AvPlugin"\\);\\s*fc2av\\s*\\?\\s*fc2av\\.open123AvFc2Dialog/g;', to: 'const re = /const\\s+fc2av\\s*=\\s*(?:this\\.getBean|jvPorts\\.pluginManager\\(\\)\\.getBean)\\("Fc2By123AvPlugin"\\);\\s*fc2av\\s*\\?\\s*fc2av\\.open123AvFc2Dialog/g;', why: 'S4 U-1 端口化：Fc2By123AvPlugin 的两处取 bean 由 this.getBean 改为端口读取 jvPorts.pluginManager().getBean，判空语义（fc2av ? fc2av.open123AvFc2Dialog : jvWarn）逐字保留；断言只放宽「取 bean 的写法」，判空形态与计数期望 2/2 不变；D-0g2（无未判空直链）不放宽' }
];
const s6Applied = [];
if (stage === 's6gmhttp') {
    for (const p of s6SandboxPatches) {
        const fp = path.join(mirrorDir, p.file);
        let tx = fs.readFileSync(fp, 'utf8');
        for (const [from, to] of p.pairs) {
            const parts = tx.split(from);
            if (parts.length !== 2) throw new Error('S6 sandbox anchor count != 1 in ' + p.file + ' :: ' + from);
            tx = parts.join(to);
        }
        fs.writeFileSync(fp, s6BridgeDecl + tx, 'utf8');
        s6Applied.push({ file: p.file, line: 1, kind: 'sandbox-scope-bridge', from: '(new Function 切片形参无 jvPorts)', to: '形参追加 jvPorts + 实参追加 jvPortsBridge(mockWindow)', why: 'S6 端口化后切片内读取 jvPorts.gmHttp().get：把端口作为 new Function 形参传入并桥到本门既有 window.gmHttp 桩；切片内容、mock 行为、断言均不改' });
    }
    for (const p of s6Patches) {
        const fp = path.join(mirrorDir, p.file);
        const before = fs.readFileSync(fp, 'utf8');
        const parts = before.split(p.from);
        if (parts.length !== 2) throw new Error('S6 patch anchor count != 1 in ' + p.file + ' :: ' + p.from);
        const line0 = before.slice(0, before.indexOf(p.from)).split('\n').length;
        fs.writeFileSync(fp, parts.join(p.to), 'utf8');
        s6Applied.push({ file: p.file, line: line0, kind: 'literal-callsite-relax', from: p.from, to: p.to, why: p.why });
    }
    fs.writeFileSync(path.join(outDir, 'gate_changes.json'), JSON.stringify({ stage, note: 'only mirror copies under test/_arch_tmp/s6gmhttp/mirror/tests patched; originals under test/tests untouched; s5 patches (jvWarn in catch) re-applied because S5 code is in the S6 baseline, plus 7 S6 port patches', applied: s5Applied.concat(s6Applied), s5Applied, s6Applied }, null, 1));
    if (fs.existsSync(path.join(outDir, 'gates_run.log'))) fs.rmSync(path.join(outDir, 'gates_run.log'));
}


// 2) 逐门运行（与 run_gates.ps1 相同的结算行解析口径：取最后 40 个非空行内最后一组 pass=/fail=）
function parseResult(raw) {
    const rev = raw.split(/\r?\n/).filter((l) => l.trim() !== '').slice(-40);
    let p = -1, f = -1, w = 0, segP = 0, segF = 0;
    for (const ln of rev) {
        let m;
        if ((m = /dead_code\s*=\s*(\d+)\s*\/\s*(\d+)\s+fail\s*=\s*(\d+)/i.exec(ln))) { p = +m[1]; f = +m[3]; const wm = /warn\s*=\s*(\d+)/i.exec(ln); if (wm) w = +wm[1]; continue; }
        if ((m = /\bpass\s*[=:]\s*(\d+)[^\d]*?\bfail\s*[=:]\s*(\d+)/i.exec(ln))) { p = +m[1]; f = +m[2]; continue; }
        if ((m = /PASS\s+(\d+)\s*\/\s*FAIL\s+(\d+)/i.exec(ln))) { p = +m[1]; f = +m[2]; continue; }
        if ((m = /^\s*[A-Z]\s*段\s*[:：]\s*PASS\s+(\d+)\s*\/\s*FAIL\s+(\d+)/i.exec(ln))) { segP += +m[1]; segF += +m[2]; continue; }
    }
    if (p < 0 && segP > 0) { p = segP; f = segF; }
    return p < 0 ? { parsed: false, pass: 0, fail: 0 } : { parsed: true, pass: p, fail: f };
}
const rows = [];
const started = new Date();
for (const f of files) {
    const t0 = Date.now();
    // 只注入路径/文档根环境变量：JAVMT_SRC 是原门既有约定（相对路径 helper 如 _javdb_v2_real_env.js 用它定位被测源）；
    // JAVMT_DOC_DIR 是 verify_doc_hygiene.js 原有约定（它读文档目录而非 SRC，镜像目录无文档故指向项目根）。
    const r = spawnSync(process.execPath, [path.join(mirrorDir, f)], { cwd: ROOT, env: Object.assign({}, process.env, { JAVMT_S1_VIEW: viewForGates, JAVMT_SRC: viewForGates, JAVMT_DOC_DIR: ROOT }), encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
    const ms = Date.now() - t0;
    const raw = String(r.stdout || '') + '\n' + String(r.stderr || '') + (r.error ? '\nSPAWN_ERROR ' + String(r.error) : '');
    const pr = parseResult(raw);
    const row = { file: f, exit: r.status === null ? -1 : r.status, signal: r.signal || null, timedOut: !!(r.error && /ETIMEDOUT|timed? ?out/i.test(String(r.error))), ms, pass: pr.pass, fail: pr.fail, parsed: pr.parsed, skippedMirror: mirrorLog.find((x) => x.file === f).patchedCalls === 0, tail: raw.split(/\r?\n/).filter((l) => l.trim() !== '').slice(-6).join(' | ').slice(0, 700) };
    rows.push(row);
    fs.appendFileSync(path.join(outDir, 'gates_run.log'), row.file + ' | exit=' + row.exit + ' | PASS=' + row.pass + ' | FAIL=' + row.fail + ' | ' + ms + 'ms | ' + ((row.exit === 0 && row.fail === 0) ? 'OK' : 'FAIL') + '\n');
    console.log(row.file, 'exit=' + row.exit, 'PASS=' + row.pass, 'FAIL=' + row.fail, ms + 'ms');
}
const total = { gates: rows.length, PASS: rows.reduce((a, r) => a + r.pass, 0), FAIL: rows.reduce((a, r) => a + r.fail, 0), exitNonZero: rows.filter((r) => r.exit !== 0).length, startedAt: started.toISOString(), endedAt: new Date().toISOString() };
const out = { stage, view: path.relative(ROOT, view), viewUsedByGates: path.relative(ROOT, viewForGates), semanticTestSrcSegment: /\btest\\src\\|test\/src\//.test(viewForGates), mirrorDir: path.relative(ROOT, mirrorDir), mirrorPatchedGates: patched, mirrorCopiedSupport: copied, mirrorLog, total, rows };
fs.writeFileSync(path.join(outDir, 'after.json'), JSON.stringify(out, null, 1));
console.log('TOTAL', JSON.stringify(total));
