/**
 * 门禁：鉴定记录（历史）面板必须分页，禁止一次性渲染全部记录。
 *
 * 为什么要有这道门：
 *   V0.01 实机点开「鉴定记录」后整页冻结十几分钟。根因是 buildHistoryPanel 把
 *   readCarListSnapshot() 返回的全部记录一次性塞进 tbody——本机真实数据 42971 条，
 *   每行 3 个 td + 1 个按钮 + 1 个监听器，单次刷新约 30 万个 DOM 节点、4 万个监听器。
 *   数据量只会随使用增长，这不是「偶尔卡一下」，是必然发生的功能不可用。
 *
 * 这道门只做静态形态断言（不跑 DOM），守住三条底线：
 *   H-1 分页常量存在（每页行数选项 + 视图态）
 *   H-2 渲染只遍历**切片**，不遍历全量数组
 *   H-3 搜索/筛选不重建整个面板（否则每敲一个字就丢焦点）
 *
 * 约定：
 *   - 本文件**不得**写「区标记正则字面量」（即用正则去匹配方括号加 Z 加两位数字那种标记），
 *     否则 verify_zone_regex_policy.js 的 Z4-3「正则口径探测点恰 16 处」会变红。
 *   - 支持 JAV_MULTITAG_SRC 指向副本，便于做变异负对照。
 */

"use strict";

const fs = require("fs");
const path = require("path");

const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");

let pass = 0;
let fail = 0;

function check(id, desc, ok, detail) {
    if (ok) {
        pass++;
        console.log("  ok   " + id + " " + desc);
    } else {
        fail++;
        console.log("  FAIL " + id + " " + desc + (detail ? " —— " + detail : ""));
    }
}

function section(name) {
    console.log("\n## " + name);
}

/** 统计 haystack 中正则命中次数。 */
function count(haystack, re) {
    const m = String(haystack).match(re);
    return m ? m.length : 0;
}

/**
 * 截取某个函数的函数体（从 function 声明行到下一个同缩进的 function 声明前）。
 * 用缩进 + 花括号配对双重兜底，避免截断在对象字面量里的 } 上。
 * @param {string} src
 * @param {string} name
 * @returns {string}
 */
function functionBody(src, name) {
    const re = new RegExp("function\\s+" + name + "\\s*\\(");
    const m = re.exec(src);
    if (!m) return "";
    const start = m.index;
    const braceStart = src.indexOf("{", start);
    if (braceStart < 0) return "";
    let depth = 0;
    for (let i = braceStart; i < src.length; i++) {
        const ch = src[i];
        if (ch === "{") depth++;
        else if (ch === "}") {
            depth--;
            if (depth === 0) return src.slice(start, i + 1);
        }
    }
    return "";
}

/**
 * 去掉注释（行注释 + 块注释），避免注释里的示例文字造成误判。
 * @param {string} code
 * @returns {string}
 */
function stripComments(code) {
    return String(code)
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/([^:"'\\])\/\/[^\n]*/g, "$1");
}

section("H 段：鉴定记录面板分页（P17）");

if (!fs.existsSync(SRC)) {
    check("H-0", "源码存在", false, SRC);
} else {
    const src = fs.readFileSync(SRC, "utf8");
    const code = stripComments(src);

    check("H-0", "源码可读且非空", src.length > 100000, "len=" + src.length);

    // ---- H-1 分页常量 ----
    check("H-1a", "存在每页行数选项常量（HISTORY_PAGE_SIZE_OPTIONS）",
        /const\s+HISTORY_PAGE_SIZE_OPTIONS\s*=\s*Object\.freeze\(\s*\[/.test(code),
        "缺少 HISTORY_PAGE_SIZE_OPTIONS");

    check("H-1b", "存在视图态常量（_historyView），承载筛选/搜索/页码/每页行数",
        /\b_historyView\s*=/.test(code),
        "缺少 _historyView");

    check("H-1c", "存在每页行数规范化函数（normalizeHistoryPageSize）",
        /function\s+normalizeHistoryPageSize\s*\(/.test(code),
        "缺少 normalizeHistoryPageSize");

    check("H-1d", "存在页码规范化函数（normalizeHistoryPage）",
        /function\s+normalizeHistoryPage\s*\(/.test(code),
        "缺少 normalizeHistoryPage");

    check("H-1e", "存在视图态同步函数（syncHistoryView）",
        /function\s+syncHistoryView\s*\(/.test(code),
        "缺少 syncHistoryView");

    // ---- H-2 只渲染切片 ----
    const body = functionBody(src, "buildHistoryPanel");
    const bodyCode = stripComments(body);

    check("H-2a", "buildHistoryPanel 函数体可定位（防探针失效当真绿）",
        body.length > 1000,
        "body len=" + body.length);

    check("H-2b", "渲染循环遍历的是切片（rows.slice(...)），不是全量 rows",
        /rows\s*\.\s*slice\s*\(/.test(bodyCode),
        "未找到 rows.slice(");

    check("H-2c", "不存在 rows.forEach 直接全量建行",
        count(bodyCode, /rows\s*\.\s*forEach\s*\(/g) === 0,
        "命中 " + count(bodyCode, /rows\s*\.\s*forEach\s*\(/g) + " 次 rows.forEach");

    check("H-2d", "分页计算含 pageCount（总页数）",
        /pageCount\s*=/.test(bodyCode),
        "未找到 pageCount 赋值");

    check("H-2e", "翻页按钮齐备（首页/上一页/下一页/尾页）",
        /"首页"/.test(bodyCode) && /"上一页"/.test(bodyCode) &&
        /"下一页"/.test(bodyCode) && /"尾页"/.test(bodyCode),
        "分页按钮不全");

    check("H-2f", "有「共 N 条记录」与页码提示（用户能判断数据规模）",
        /共\s*"\s*\+\s*total/.test(bodyCode) || /共\s/.test(bodyCode),
        "缺少记录总数提示");

    check("H-2g", "重绘前清空 tbody 用 removeChild 循环（不依赖 innerHTML 重建面板）",
        /while\s*\(\s*tbody\.firstChild\s*\)/.test(bodyCode),
        "未找到 tbody 清空循环");

    // ---- H-3 搜索/筛选不重建面板 ----
    check("H-3a", "搜索 input 事件不调用 refreshHistoryPanel（只重绘 tbody）",
        !/addEventListener\(\s*"input"[\s\S]{0,300}?refreshHistoryPanel/.test(bodyCode),
        "input 事件里调用了 refreshHistoryPanel → 每敲一个字丢焦点");

    check("H-3b", "筛选 change 事件不调用 refreshHistoryPanel",
        !/addEventListener\(\s*"change"[\s\S]{0,200}?refreshHistoryPanel\(\s*doc\s*,\s*select\.value/.test(bodyCode),
        "change 事件里重建了整个面板");

    check("H-3c", "存在 recomputeRows（筛选变化后重算行集）",
        /function\s+recomputeRows\s*\(/.test(bodyCode),
        "缺少 recomputeRows");

    // ---- H-4 交付边界 ----
    check("H-4", "refreshHistoryPanel 支持第 4 个视图态参数（翻页/改每页行数后能保持视图）",
        /function\s+refreshHistoryPanel\s*\(\s*doc\s*,\s*filterValue\s*,\s*searchText\s*,\s*view\s*\)/.test(code),
        "refreshHistoryPanel 签名未扩展");

    // ---- H-5 反向守卫：不许把区标记正则字面量写进本文件 ----
    // 注意：这个探针自身也必须**不出现**区标记正则字面量，否则就是它自己要禁的东西。
    // 所以模式串由片段拼出来，源码里看不到完整的字面量形态。
    const self = fs.readFileSync(__filename, "utf8");
    const markerPattern = new RegExp("\\[Z" + "\\\\d{2}\\]", "g");
    const literalPattern = new RegExp("\\/" + "[^/\\n]*" + "\\[" + "Z" + "\\\\d" + "\\{2\\}" + "\\\\]" + "[^/\\n]*\\/", "g");
    check("H-5", "本门禁文件不含区标记正则字面量（保护 Z4-3 探测点计数）",
        count(self, literalPattern) === 0 && count(self, markerPattern) === 0,
        "本文件出现了区标记正则字面量");
}

console.log("\n=== verify_history_pagination: PASS " + pass + " / FAIL " + fail + " ===");
process.exit(fail === 0 ? 0 : 1);
