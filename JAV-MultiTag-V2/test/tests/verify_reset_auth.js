/* R-44 静态门：跨源授权自检 / 重置（用户 m03134「做重置授权」）
   跑法：node tests\verify_reset_auth.js
   只读源码文本 + new Function 真跑纯函数，不改文件、不联网。 */
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(process.env.JAVMT_SRC || process.env.JAVMT_S1_VIEW || path.join(__dirname, "..", "src", "JAV-MultiTag-V2.user.js"));
const t = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function ok(name, cond, extra) {
    if (cond) { pass++; }
    else { fail++; console.log("FAIL " + name + (extra ? " :: " + extra : "")); }
}
function has(s) { return t.indexOf(s) >= 0; }
function count(s) { return t.split(s).length - 1; }

/* ---------- 1. 面板按钮 ---------- */
ok("面板有 resetXhrAuthBtn 按钮", has('<a id="resetXhrAuthBtn" class="menu-btn"'));
ok("按钮文案是「重置跨源授权」", has('<span>重置跨源授权</span>'));
ok("按钮在本地数据管理组内（markDupHasDownBtn 之后、同一组）", (function () {
        var a = t.indexOf('id="markDupHasDownBtn"'), b = t.indexOf('id="resetXhrAuthBtn"');
        if (a < 0 || b < 0 || b <= a) return false;
        var seg = t.slice(a, b);
        if (seg.length > 900) return false;
        /* F-8 之后中间多了 #fullSyncEmbyBtn，所以只要求同组且顺序在后 */
        return !/<div class="menu-group"/.test(seg);
    })());
ok("按钮只出现一次（面板模板）", count('id="resetXhrAuthBtn"') === 1, "count=" + count('id="resetXhrAuthBtn"'));

/* ---------- 2. 事件绑定 ---------- */
ok("bindClick 绑定了 #resetXhrAuthBtn", has('$("#resetXhrAuthBtn").on("click"'));
ok("绑定里调用 jvResetXhrAuth()", /\$\("#resetXhrAuthBtn"\)\.on\("click"[\s\S]{0,900}await jvResetXhrAuth\(\)/.test(t));
ok("绑定走 utils.q 二次确认（不可逆操作规范）", /\$\("#resetXhrAuthBtn"\)\.on\("click"[\s\S]{0,300}utils\.q\(/.test(t));
ok("绑定有 try/catch 兜底", /\$\("#resetXhrAuthBtn"\)\.on\("click"[\s\S]{0,1200}catch \(e\)/.test(t));

/* ---------- 3. 函数实现 ---------- */
ok("定义 async function jvResetXhrAuth()", has("async function jvResetXhrAuth()"));
ok("重置 jvU3_EmbyItemMap", /async function jvResetXhrAuth\(\)[\s\S]{0,400}jvU3_EmbyItemMap = new Map\(\)/.test(t));
ok("摘掉页面上已有的 svg.jv-svg", /async function jvResetXhrAuth\(\)[\s\S]{0,1400}querySelectorAll\("svg\.jv-svg"\)/.test(t));
ok("摘掉时同步 removeAttribute(\"data-jv-emby\")", /async function jvResetXhrAuth\(\)[\s\S]{0,1200}removeAttribute\("data-jv-emby"\)/.test(t));
ok("读设置（getSetting）", /async function jvResetXhrAuth\(\)[\s\S]{0,900}storageManager\.getSetting\(\)/.test(t));
ok("走 jvEmbyCfg 取端点", /async function jvResetXhrAuth\(\)[\s\S]{0,1400}jvEmbyCfg\(/.test(t));
ok("用 jvEmbyQuery 拼查询", /async function jvResetXhrAuth\(\)[\s\S]{0,2600}jvEmbyQuery\(/.test(t));
ok("原生 fetch 通道自检", /async function jvResetXhrAuth\(\)[\s\S]{0,3400}await fetch\(full/.test(t));
ok("GM 代理通道自检（jvPorts.gmHttp().get）", /async function jvResetXhrAuth\(\)[\s\S]{0,4400}jvPorts\.gmHttp\(\)\.get\(/.test(t));
ok("两条通道都记录耗时", /Date\.now\(\)/.test(t.slice(t.indexOf("async function jvResetXhrAuth()"), t.indexOf("async function jvResetXhrAuth()") + 2600)));
ok("给出 TM「XHR 安全」清理指引", /XHR 安全/.test(t.slice(t.indexOf("async function jvResetXhrAuth()"), t.indexOf("async function jvResetXhrAuth()") + 3500)));
ok("结果复制到剪贴板（GM_setClipboard）", /async function jvResetXhrAuth\(\)[\s\S]{0,3700}GM_setClipboard\(text\)/.test(t));
ok("结果同时打到控制台", /async function jvResetXhrAuth\(\)[\s\S]{0,3800}console\.info\(/.test(t));
ok("弹窗展示结果（utils.alert 或 show.ok 兜底）", /async function jvResetXhrAuth\(\)[\s\S]{0,4000}utils\.alert\(/.test(t));

/* ---------- 4. 安全边界：不得改数据 ---------- */
const fnBody = t.slice(t.indexOf("async function jvResetXhrAuth()"), t.indexOf("/* DISP-01：给链接打上 EMBY 命中标记"));
ok("不调用 saveCarList（不改番号数据）", fnBody.indexOf("saveCarList") < 0);
ok("不调用 importData（不清库）", fnBody.indexOf("importData") < 0);
ok("不调用 saveSetting（不改设置）", fnBody.indexOf("saveSetting") < 0);
ok("不 reload 页面", fnBody.indexOf("location.reload") < 0);

/* ---------- 5. 版本号 ---------- */
const vm = /\/\/ @version\s+(\S+)/.exec(t);
ok("版本号是 x.y.z 形状（F 系列继续递增，只锁形状不锁值）", !!vm && /^\d+\.\d+\.\d+(-test\.\d+)?$/.test(vm[1]), vm && vm[1]);

/* ---------- 5b. 自检判据：只认「JSON 可解析」，不把命中 0 当失败 ---------- */
const probeBlock = fnBody.slice(fnBody.indexOf("var probe"), fnBody.indexOf("var text = lines.join"));
ok("探测词优先取页面真实番号", /querySelector\("\.jv-title-link\[data-jv-code\], \.jv-link\[data-jv-code\]"\)/.test(probeBlock));
ok("无页面番号时回落固定词", /if \(!probe\) probe = "HAWA-390";/.test(probeBlock));
ok("原生 fetch 判据是 resp.ok + json()", /var j1 = await r1\.json\(\)/.test(probeBlock));
ok("GM 判据是拿到对象（不再以命中数当成败）", /line GM 通|"GM 代理：通 "/.test(probeBlock) || probeBlock.indexOf("GM 代理：通 ") >= 0);
ok("明确写出「命中 0 与授权无关」", probeBlock.indexOf("与授权无关") >= 0);

/* ---------- 6. 语法可解析 ---------- */
try {
    new Function(t.replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==/, ""));
    ok("整份脚本可被 new Function 解析", true);
} catch (e) {
    ok("整份脚本可被 new Function 解析", false, e.message);
}

console.log("结果：PASS " + pass + " / FAIL " + fail);
process.exit(fail ? 1 : 0);
