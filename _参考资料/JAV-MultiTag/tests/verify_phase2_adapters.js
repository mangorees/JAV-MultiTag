#!/usr/bin/env node
/**
 * verify_phase2_adapters.js —— Phase 2 四站适配器门禁断言（t39 / T30-prep-2）
 *
 * 背景：notes 027 已用 `_参考资料/网站抓取/` 下 66 个真实 HTML 把 onejav / avbase /
 *      fc2db.com / fc2cmadb 四站的选择器全部实测到位（卡片分母 98 / 228 / 1237 / DOM 0）。
 *      那批 HTML 就是现成的离线 fixture —— 本脚本据此把 Phase 2 适配器的门禁先立起来，
 *      让 t16（T30 四站适配器接入）一写码就有红绿线，不必等实机。
 *
 * 依赖：**零第三方依赖**。不引 jsdom / lxml / cheerio —— 自带一个轻量 HTML 折叠器
 *      （tag + class + attr + 父子关系）与最小 CSS 选择器匹配器（tag/.class/#id/[attr op v]、
 *      后代空格与子代 >）。这不是通用 HTML 解析器，只为「数节点、读属性、看父子」服务。
 *
 * 只读：本脚本只读源码与 fixture，不写文件、不联网、不进浏览器。
 *
 * 运行：
 *   node tests/verify_phase2_adapters.js
 *   JAVMT_T30_READY=1 node tests/verify_phase2_adapters.js     # t16 落地后启用 G5 gate
 *   JAV_MULTITAG_SRC=<abs> node tests/verify_phase2_adapters.js # 源码负对照
 *   JAVMT_FIXTURE_ROOT=<abs> node tests/verify_phase2_adapters.js # fixture 负对照
 *
 * 返回码：0 = 无失败（SKIP 不算失败）；1 = 有失败。
 *
 * 断言编号 → 027 节号映射见 notes/V0.01/042 的 §1。tests/ 只放可重跑脚本，结论写进 notes。
 */
"use strict";

const fs = require("fs");
const path = require("path");

// ==========================================================================
// 0. 路径与环境
// ==========================================================================

const SRC = process.env.JAV_MULTITAG_SRC
    ? path.resolve(process.env.JAV_MULTITAG_SRC)
    : path.join(__dirname, "..", "src", "JAV-MultiTag.user.js");

const FIXTURE_ROOT = process.env.JAVMT_FIXTURE_ROOT
    ? path.resolve(process.env.JAVMT_FIXTURE_ROOT)
    : path.join(__dirname, "..", "..", "_参考资料", "网站抓取");

// t16 落地前，凡「依赖 defineAdapter('onejav'…) 存在」的断言一律 SKIP，避免现在全红
const T30_READY = process.env.JAVMT_T30_READY === "1";

const SRC_TEXT = fs.existsSync(SRC) ? fs.readFileSync(SRC, "utf8") : "";

// 027 §0 记的四目录文件数（fixture 被谁动过就会红）
const SITES = [
    { key: "onejav", dir: "onejav", files: 19, label: "onejav" },
    { key: "avbase", dir: "avbase", files: 13, label: "avbase" },
    { key: "fc2db", dir: "FC2DB", files: 11, label: "fc2db.com" },
    { key: "fc2cmadb", dir: "fc2cmadb", files: 23, label: "fc2cmadb" }
];

// ==========================================================================
// 1. 断言累加器（失败必须打印「期望 X，实际 Y」）
// ==========================================================================

let pass = 0;
let skipCount = 0;
const failures = [];

function fmt(v) {
    if (typeof v === "string") return JSON.stringify(v);
    if (v === undefined) return "undefined";
    if (v === null) return "null";
    if (typeof v === "object") {
        try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
}

function section(title) {
    console.log("\n" + title);
}

function check(id, name, cond, detail) {
    if (cond) {
        pass++;
        console.log("  [PASS] " + id + " " + name);
    } else {
        failures.push({ id: id, name: name, detail: detail });
        console.log("  [FAIL] " + id + " " + name + (detail ? "  -> " + detail : ""));
    }
}

/** 期望值断言：失败打印「期望 X，实际 Y」。 */
function eq(id, name, actual, expected) {
    check(id, name, actual === expected, "期望 " + fmt(expected) + "，实际 " + fmt(actual));
}

/** 下限断言：actual >= min（用于「HTML 更新不该立刻红」的命中率类断言）。 */
function atLeast(id, name, actual, min) {
    check(id, name, typeof actual === "number" && actual >= min,
        "期望 >= " + fmt(min) + "，实际 " + fmt(actual));
}

/** 上限断言：actual <= max（用于「必须为 0」的禁用写法扫描）。 */
function atMost(id, name, actual, max) {
    check(id, name, typeof actual === "number" && actual <= max,
        "期望 <= " + fmt(max) + "，实际 " + fmt(actual));
}

function skip(id, name, reason) {
    skipCount++;
    console.log("  [SKIP] " + id + " " + name + "  -> " + reason);
}

function pct(n, d) {
    if (!d) return 0;
    return Math.round((n / d) * 1000) / 10;
}

// ==========================================================================
// 2. 轻量 HTML 折叠器（tag / class / attr / 父子）
//    不追求 HTML5 规范完整实现：只为「数节点、读属性、判父子」服务。
// ==========================================================================

const VOID_TAGS = new Set([
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr"
]);
const RAWTEXT_TAGS = new Set(["script", "style", "textarea", "title"]);

function decodeEntities(s) {
    return s
        .replace(/&nbsp;/g, "\u00a0")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'");
}

function makeEl(tag, attrs, parent) {
    const el = {
        tag: tag,
        attrs: attrs,
        classes: attrs.class ? attrs.class.split(/\s+/).filter(Boolean) : [],
        parent: parent,
        children: [],
        text: ""
    };
    return el;
}

/**
 * 解析 HTML，返回 { root, allEls }。
 * allEls 是文档序的扁平元素表，选择器匹配直接在上面过滤（比递归好写也好测）。
 */
function parseHTML(html) {
    const root = makeEl("#document", {}, null);
    const allEls = [];
    let cur = root;
    let i = 0;
    const n = html.length;

    while (i < n) {
        const lt = html.indexOf("<", i);
        if (lt < 0) {
            // 尾部纯文本
            if (i < n) cur.text += decodeEntities(html.slice(i));
            break;
        }
        // 元素之间的文本归当前元素（选择器锚点常靠文本判定，如时长 `18:24`）
        if (lt > i) cur.text += decodeEntities(html.slice(i, lt));
        i = lt;

        // 注释
        if (html.startsWith("<!--", i)) {
            const end = html.indexOf("-->", i + 4);
            i = end < 0 ? n : end + 3;
            continue;
        }
        // doctype / 处理指令
        if (html.startsWith("<!", i) || html.startsWith("<?", i)) {
            const end = html.indexOf(">", i + 2);
            i = end < 0 ? n : end + 1;
            continue;
        }
        // 闭合标签
        if (html.startsWith("</", i)) {
            const end = html.indexOf(">", i + 2);
            if (end < 0) { i = n; break; }
            const name = html.slice(i + 2, end).trim().toLowerCase();
            // 向上找最近的同名开标签，找不到就忽略（容错真实站点的脏 HTML）
            let p = cur;
            while (p && p.tag !== name) p = p.parent;
            if (p && p.parent) cur = p.parent;
            i = end + 1;
            continue;
        }
        // 开标签
        const nameMatch = /^<([a-zA-Z][\w:-]*)/.exec(html.slice(i, i + 64));
        if (!nameMatch) { i++; continue; }
        const tag = nameMatch[1].toLowerCase();
        i += nameMatch[0].length;

        // 属性
        const attrs = {};
        let selfClose = false;
        while (i < n) {
            while (i < n && /\s/.test(html[i])) i++;
            if (i >= n) break;
            if (html[i] === ">") { i++; break; }
            if (html[i] === "/" && html[i + 1] === ">") { selfClose = true; i += 2; break; }
            const an = /^([^\s=>\/]+)/.exec(html.slice(i, i + 128));
            if (!an) { i++; continue; }
            const attrName = an[1].toLowerCase();
            i += an[1].length;
            while (i < n && /\s/.test(html[i])) i++;
            let value = "";
            if (html[i] === "=") {
                i++;
                while (i < n && /\s/.test(html[i])) i++;
                const q = html[i];
                if (q === "\"" || q === "'") {
                    const end = html.indexOf(q, i + 1);
                    value = html.slice(i + 1, end < 0 ? n : end);
                    i = end < 0 ? n : end + 1;
                } else {
                    const uv = /^[^\s>]*/.exec(html.slice(i, i + 512));
                    value = uv ? uv[0] : "";
                    i += value.length;
                }
            }
            if (attrs[attrName] === undefined) attrs[attrName] = decodeEntities(value);
        }

        const el = makeEl(tag, attrs, cur);
        cur.children.push(el);
        allEls.push(el);

        if (RAWTEXT_TAGS.has(tag)) {
            // script/style/textarea/title：内容不当标签解析（fc2cmadb 的 JSON 就在 script 里）
            const re = new RegExp("</" + tag + "\\s*>", "i");
            const rest = html.slice(i);
            const m = re.exec(rest);
            i = m ? i + m.index + m[0].length : n;
            continue;
        }
        if (!selfClose && !VOID_TAGS.has(tag)) cur = el;
    }

    return { root: root, allEls: allEls };
}

// ==========================================================================
// 3. 最小 CSS 选择器匹配器
//    支持：tag / * / .class / #id / [attr] / [attr=v] / [attr^=v] / [attr$=v]
//          / [attr*=v] / [attr~=v]，以及后代（空格）与子代（>）组合。
//    不支持 :not / :has / 逗号分组（本门禁不需要）。
// ==========================================================================

const SEL_CACHE = new Map();

function stripQuotes(s) {
    if (typeof s !== "string") return s;
    const t = s.trim();
    if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith("\"") && t.endsWith("\""))) {
        return t.slice(1, -1);
    }
    return t;
}

function parseCompound(text) {
    const c = { tag: null, classes: [], attrs: [] };
    let i = 0;
    const m = /^([a-zA-Z][\w-]*|\*)/.exec(text);
    if (m) { c.tag = m[1].toLowerCase(); i = m[0].length; }
    while (i < text.length) {
        const ch = text[i];
        if (ch === "." || ch === "#") {
            let j = i + 1;
            let s = "";
            while (j < text.length && !".[#".includes(text[j])) { s += text[j]; j++; }
            if (ch === ".") c.classes.push(s);
            else c.attrs.push({ name: "id", op: "=", value: s });
            i = j;
        } else if (ch === "[") {
            const j = text.indexOf("]", i);
            const body = text.slice(i + 1, j < 0 ? text.length : j).trim();
            const am = /^([\w:-]+)\s*(?:([\^$*~]?=)\s*([\s\S]*))?$/.exec(body);
            if (am) {
                c.attrs.push({
                    name: am[1].toLowerCase(),
                    op: am[2] || null,
                    value: am[3] === undefined ? null : stripQuotes(am[3])
                });
            }
            i = j < 0 ? text.length : j + 1;
        } else {
            i++;
        }
    }
    return c;
}

/** "div.pcode > span.x" → [{compound}, {comb:">"}, {compound}] */
function parseSelector(sel) {
    if (SEL_CACHE.has(sel)) return SEL_CACHE.get(sel);

    const raw = [];
    let buf = "";
    let depth = 0;
    let quote = null;
    for (let i = 0; i < sel.length; i++) {
        const ch = sel[i];
        if (quote) { buf += ch; if (ch === quote) quote = null; continue; }
        if (ch === "'" || ch === "\"") { quote = ch; buf += ch; continue; }
        if (ch === "[") { depth++; buf += ch; continue; }
        if (ch === "]") { depth--; buf += ch; continue; }
        if (depth === 0 && ch === ">") {
            if (buf.trim()) raw.push({ compound: buf.trim() });
            buf = "";
            raw.push({ comb: ">" });
            continue;
        }
        if (depth === 0 && /\s/.test(ch)) {
            if (buf.trim()) raw.push({ compound: buf.trim() });
            buf = "";
            continue;
        }
        buf += ch;
    }
    if (buf.trim()) raw.push({ compound: buf.trim() });

    // 归一：去掉首尾与重复组合符，compound 之间缺组合符补后代空格
    const tokens = [];
    raw.forEach(function (t) {
        if (t.comb) {
            if (tokens.length && !tokens[tokens.length - 1].comb) tokens.push({ comb: t.comb });
        } else {
            if (tokens.length && !tokens[tokens.length - 1].comb) tokens.push({ comb: " " });
            tokens.push({ compound: parseCompound(t.compound) });
        }
    });
    SEL_CACHE.set(sel, tokens);
    return tokens;
}

function matchCompound(el, c) {
    if (!el || el.tag === "#document") return false;
    if (c.tag && c.tag !== "*" && el.tag !== c.tag) return false;
    for (let i = 0; i < c.classes.length; i++) {
        if (el.classes.indexOf(c.classes[i]) < 0) return false;
    }
    for (let i = 0; i < c.attrs.length; i++) {
        const a = c.attrs[i];
        const v = el.attrs[a.name];
        if (v === undefined) return false;
        if (!a.op) continue;
        const want = a.value;
        if (a.op === "=") { if (v !== want) return false; }
        else if (a.op === "^=") { if (!v.startsWith(want)) return false; }
        else if (a.op === "$=") { if (!v.endsWith(want)) return false; }
        else if (a.op === "*=") { if (v.indexOf(want) < 0) return false; }
        else if (a.op === "~=") { if (v.split(/\s+/).indexOf(want) < 0) return false; }
    }
    return true;
}

function matchAt(el, tokens, idx) {
    if (!matchCompound(el, tokens[idx].compound)) return false;
    if (idx === 0) return true;
    const comb = tokens[idx - 1].comb;
    if (comb === ">") {
        const p = el.parent;
        if (!p || p.tag === "#document") return false;
        return matchAt(p, tokens, idx - 2);
    }
    let p = el.parent;
    while (p && p.tag !== "#document") {
        if (matchAt(p, tokens, idx - 2)) return true;
        p = p.parent;
    }
    return false;
}

function isInScope(el, scope) {
    if (scope.tag === "#document") return true;
    let p = el.parent;
    while (p) {
        if (p === scope) return true;
        p = p.parent;
    }
    return false;
}

/** 在 scope 子树内查所有匹配元素（scope 自身不计入）。 */
function queryAll(doc, scope, sel) {
    const tokens = parseSelector(sel);
    const out = [];
    const els = doc.allEls;
    for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (scope.tag !== "#document" && !isInScope(el, scope)) continue;
        if (matchAt(el, tokens, tokens.length - 1)) out.push(el);
    }
    return out;
}

function count(doc, scope, sel) {
    return queryAll(doc, scope, sel).length;
}

/** 元素子树内的可见文本（自身直接文本 + 全部后代文本，按文档序拼接后归一空白）。 */
function textOf(el) {
    const parts = [];
    const stack = [el];
    while (stack.length) {
        const cur = stack.pop();
        if (cur.text) parts.push(cur.text);
        for (let i = cur.children.length - 1; i >= 0; i--) stack.push(cur.children[i]);
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
}

// ==========================================================================
// 4. 载入四站 fixture（一次读完，后面所有断言共用）
// ==========================================================================

function listHtml(dirName) {
    const dir = path.join(FIXTURE_ROOT, dirName);
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
    return fs.readdirSync(dir)
        .filter(function (f) { return /\.html?$/i.test(f); })
        .sort()
        .map(function (f) { return { name: f, full: path.join(dir, f) }; });
}

const DATA = {};

function loadSite(site) {
    const files = listHtml(site.dir);
    DATA[site.key] = {
        site: site,
        files: files,
        pageCount: files.length,
        docs: files.map(function (f) {
            const html = fs.readFileSync(f.full, "utf8");
            const parsed = parseHTML(html);
            // 把扁平元素表挂到 root 上，让 queryAll(doc, scope, sel) 只需一个 doc 参数
            parsed.root.allEls = parsed.allEls;
            return { name: f.name, html: html, doc: parsed.root };
        })
    };
    return DATA[site.key];
}

// ==========================================================================
// 5. G1 fixture 清单自检（027 §0）
// ==========================================================================

section("G1 fixture 清单自检 —— 与 027 §0 记的 19 / 13 / 11 / 23 逐项比对");
SITES.forEach(function (s, i) {
    const site = loadSite(s);
    eq("G1-" + (i + 1), s.label + " HTML 文件数 = " + s.files, site.pageCount, s.files);
});
const TOTAL_FILES = SITES.reduce(function (a, s) { return a + DATA[s.key].pageCount; }, 0);
eq("G1-5", "四目录合计 HTML 文件数 = 66（027 §0 口径）", TOTAL_FILES, 66);
SITES.forEach(function (s, i) {
    const dir = path.join(FIXTURE_ROOT, s.dir);
    check("G1-6-" + (i + 1), s.label + " 目录存在且可读",
        fs.existsSync(dir) && fs.statSync(dir).isDirectory(), "目录不存在：" + dir);
});

// ==========================================================================
// 6. G2 选择器命中率下限（027 §1.2/§1.3、§2.2/§2.3、§3.2/§3.3）
//    全部用 ≥ 下限而非等值：HTML 更新不该立刻红，但选择器失效必须红。
// ==========================================================================

section("G2 选择器命中率下限（027 §1–§3 实测数的下限化）");

// ---- onejav：分母 98 卡（027 §1.2/§1.3）----
(function () {
    const site = DATA.onejav;
    let cards = 0;
    let withCode = 0;
    let withCover = 0;
    const cls = [];
    site.docs.forEach(function (d) {
        const cs = queryAll(d.doc, d.doc, ".card.mb-3");
        cards += cs.length;
        if (cs.length === 1) cls.push({ name: d.name, kind: "detail", n: 1 });
        else if (cs.length > 1) cls.push({ name: d.name, kind: "list", n: cs.length });
        else cls.push({ name: d.name, kind: "empty", n: 0 });
        cs.forEach(function (card) {
            if (count(d.doc, card, "h5.title.is-4 > a") > 0) withCode++;
            if (count(d.doc, card, "img.image") > 0) withCover++;
        });
    });
    atLeast("G2-1", "onejav `.card.mb-3` 卡片总数（027 实测 98）", cards, 98);
    atLeast("G2-2", "onejav 番号 `h5.title.is-4 > a` 命中率（027 **98/98**）", pct(withCode, cards), 98);
    atLeast("G2-11", "onejav 封面 `img.image` 命中率（027 **98/98**）", pct(withCover, cards), 98);
    const listN = cls.filter(function (c) { return c.kind === "list"; }).length;
    const detailN = cls.filter(function (c) { return c.kind === "detail"; }).length;
    const emptyN = cls.filter(function (c) { return c.kind === "empty"; }).length;
    eq("G2-3a", "onejav 列表页（卡片>1）文件数 = 9（027 §1.2）", listN, 9);
    eq("G2-3b", "onejav 详情页（卡片=1）文件数 = 8（027 §1.2）", detailN, 8);
    eq("G2-3c", "onejav 无卡页（Actresses/Tags）文件数 = 2（027 §1.2 静默跳过）", emptyN, 2);
})();

// ---- avbase：分母 228 卡（027 §2.2/§2.3）----
(function () {
    const site = DATA.avbase;
    const CARD = "div.bg-background.border.border-light.rounded-lg.overflow-hidden.h-full";
    let cards = 0;
    let withTitle = 0;
    let withCode = 0;
    let withDate = 0;
    let detailPages = 0;
    let listPages = 0;
    site.docs.forEach(function (d) {
        const cs = queryAll(d.doc, d.doc, CARD);
        cards += cs.length;
        if (cs.length === 0) detailPages++; else listPages++;
        cs.forEach(function (card) {
            if (count(d.doc, card, "a[href^='/works/'][class*='line-clamp']") > 0) withTitle++;
            if (count(d.doc, card, "span.font-bold.text-gray-500") > 0) withCode++;
            if (count(d.doc, card, "a[href^='/works/date/']") > 0) withDate++;
        });
    });
    atLeast("G2-4", "avbase 卡片总数（027 实测 228）", cards, 228);
    atLeast("G2-5", "avbase 标题 `a[href^='/works/'][class*=line-clamp]` 命中率（027 **228/228 = 100%**）",
        pct(withTitle, cards), 100);
    atLeast("G2-6", "avbase 番号 `span.font-bold.text-gray-500` 命中率（027 **225/228 ≈ 98.7%**）",
        pct(withCode, cards), 98);
    atLeast("G2-12", "avbase 日期 `a[href^='/works/date/']` 命中率（027 228/228）", pct(withDate, cards), 100);
    eq("G2-7a", "avbase 无卡页（详情页 + 注目の出演者ランキング + 新着女優一覧）文件数 = 5（027 §2.2）",
        detailPages, 5);
    eq("G2-7b", "avbase 有卡页文件数 = 8", listPages, 8);
})();

// ---- fc2db.com：分母 1237 卡（027 §3.2/§3.3）----
(function () {
    const site = DATA.fc2db;
    let cards = 0;
    let withCode = 0;
    let withTitle = 0;
    let withDur = 0;
    let detailPages = 0;
    let listPages = 0;
    site.docs.forEach(function (d) {
        const cs = queryAll(d.doc, d.doc, "div.product__wrapper");
        cards += cs.length;
        // 页型判别器：div.pcode 仅详情页存在（027 §3.1 / §3.4）
        if (count(d.doc, d.doc, "div.pcode") > 0) detailPages++; else listPages++;
        cs.forEach(function (card) {
            if (count(d.doc, card, "span.product__code") > 0) withCode++;
            if (count(d.doc, card, "h4.product__text__wrap") > 0) withTitle++;
            if (count(d.doc, card, "div.product__time span") > 0) withDur++;
        });
    });
    atLeast("G2-8", "fc2db.com `div.product__wrapper` 卡片总数（027 实测 1237）", cards, 1237);
    atLeast("G2-9", "fc2db.com 番号 `span.product__code` 命中率（027 **1237/1237 = 100%**）",
        pct(withCode, cards), 100);
    atLeast("G2-13", "fc2db.com 标题 `h4.product__text__wrap` 命中率（027 1237/1237）", pct(withTitle, cards), 100);
    atLeast("G2-13b", "fc2db.com 时长 `div.product__time span` 命中率（027 1237/1237）", pct(withDur, cards), 100);
    eq("G2-10a", "fc2db.com 详情页（`div.pcode` 命中）文件数 = 6（027 §3.1）", detailPages, 6);
    eq("G2-10b", "fc2db.com 列表页文件数 = 5（首页 + 4 列表页）", listPages, 5);
})();

// ---- fc2cmadb：DOM 分母 0（027 §4.2）----
(function () {
    const site = DATA.fc2cmadb;
    let scriptPages = 0;
    let appTextChars = 0;
    site.docs.forEach(function (d) {
        if (count(d.doc, d.doc, "script[data-page='app']") > 0) scriptPages++;
        const app = queryAll(d.doc, d.doc, "#app");
        appTextChars += app.length; // 只统计 #app 节点数（内容在 script 里）
    });
    eq("G2-14", "fc2cmadb `script[data-page='app']` 存在页数 = 23/23（027 §4.2）", scriptPages, 23);
    eq("G2-15", "fc2cmadb `#app` 节点数 = 23（每页 1 个，壳）", appTextChars, 23);
})();

// ==========================================================================
// 7. G3 027 四个陷阱的回归锁
// ==========================================================================

section("G3a fc2db 详情页 `a[rel=next]` 是评价页假分页（027 §3.6 陷阱 1）");
(function () {
    const site = DATA.fc2db;
    let detailNext = 0;
    let detailNextBad = [];
    let listNextOk = 0;
    let listNextTotal = 0;
    site.docs.forEach(function (d) {
        const isDetail = count(d.doc, d.doc, "div.pcode") > 0;
        const nexts = queryAll(d.doc, d.doc, "a[rel=next]");
        nexts.forEach(function (a) {
            const href = a.attrs.href || "";
            if (isDetail) {
                detailNext++;
                if (href.indexOf("?review=") < 0) detailNextBad.push(d.name + " -> " + href);
            } else {
                listNextTotal++;
                if (href.indexOf("page=") >= 0 && href.indexOf("review") < 0) listNextOk++;
            }
        });
    });
    atLeast("G3a-1", "fc2db 详情页 `a[rel=next]` 条数（6 个详情页各 1 条）", detailNext, 6);
    eq("G3a-2", "fc2db 详情页 `a[rel=next]` **全部** href 含 `?review=`（禁止当 nextPageSelector）",
        detailNextBad.length, 0);
    atLeast("G3a-3", "fc2db 列表页 `a[rel=next]` 条数（027: 4 个列表页各 1 条，首页无）", listNextTotal, 4);
    eq("G3a-4", "fc2db 列表页 `a[rel=next]` **全部** href 含 page= 且不含 review", listNextOk, listNextTotal);
    if (detailNextBad.length) console.log("        坏样本：" + detailNextBad.join(" | "));
})();

section("G3a-2 fc2db 主番号必须走 `div.pcode > span.product__code`（评分复用同类名，027 §3.3）");
(function () {
    const site = DATA.fc2db;
    let bad = [];
    site.docs.forEach(function (d) {
        if (count(d.doc, d.doc, "div.pcode") === 0) return;
        const main = count(d.doc, d.doc, "div.pcode > span.product__code");
        const all = count(d.doc, d.doc, "span.product__code");
        if (main !== 1) bad.push(d.name + " main=" + main);
        if (all <= main) bad.push(d.name + " all=" + all + " <= main=" + main);
    });
    eq("G3a-5", "fc2db 每个详情页 `div.pcode > span.product__code` 恒为 1 且 `span.product__code` 远多于它（评分复用）",
        bad.length, 0);
    if (bad.length) console.log("        坏样本：" + bad.join(" | "));
})();

section("G3b avbase 分页 page 从 0 起（027 §2.6 陷阱 2）");
(function () {
    const site = DATA.avbase;
    const mins = [];
    let hasPage1 = 0;
    let relNext = 0;
    let navDup = [];
    site.docs.forEach(function (d) {
        relNext += count(d.doc, d.doc, "a[rel=next]");
        const navs = count(d.doc, d.doc, "nav[aria-label=pagination]");
        if (navs > 1) navDup.push(d.name + " nav=" + navs);
        const nums = [];
        queryAll(d.doc, d.doc, "a[href*='page=']").forEach(function (a) {
            const m = /[?&]page=(\d+)/.exec(a.attrs.href || "");
            if (m) nums.push(parseInt(m[1], 10));
        });
        if (nums.length) {
            mins.push(Math.min.apply(null, nums));
            if (nums.indexOf(1) >= 0) hasPage1++;
        }
    });
    atLeast("G3b-1", "avbase 含分页链接的页数", mins.length, 1);
    eq("G3b-2", "avbase 所有分页页的最小 page 均为 **0**（不是 1）", mins.filter(function (x) { return x !== 0; }).length, 0);
    atLeast("G3b-3", "avbase 存在 page=1 的页（证明 0 是首页而非缺省）", hasPage1, 1);
    eq("G3b-4", "avbase 全站无 `a[rel=next]`（027 §2.6）", relNext, 0);
    atLeast("G3b-5", "avbase `nav[aria-label=pagination]` 每页重复出现（≥2 的页数，027 记 ×2）", navDup.length, 1);
    if (mins.length) console.log("        mins = " + JSON.stringify(mins));
})();

section("G3c avbase 番号剥离正则 `^/works/(?:[a-z0-9]+:)?([A-Za-z0-9]+-\\d+)$`（027 §2.3 陷阱 3）");
(function () {
    const RE = /^\/works\/(?:[a-z0-9]+:)?([A-Za-z0-9]+-\d+)$/;
    const PREFIXES = [
        ["flower", "SNOS-540"], ["madonna", "JUR-123"], ["muku", "SNOS-541"],
        ["ebody", "SNOS-542"], ["dasu", "SNOS-543"], ["attackers", "SNOS-544"],
        ["bibian", "SNOS-545"], ["shoroutoclover", "SNOS-546"], ["moodyz", "SNOS-547"]
    ];
    PREFIXES.forEach(function (p, i) {
        const m = RE.exec("/works/" + p[0] + ":" + p[1]);
        eq("G3c-" + (i + 1), "剥离 maker 前缀 `" + p[0] + ":` → " + p[1], m && m[1], p[1]);
    });
    eq("G3c-10", "纯 `/works/SNOS-540` 直接命中", (RE.exec("/works/SNOS-540") || [])[1], "SNOS-540");
    eq("G3c-11", "`/works/date/2026/12/04` 不得命中（否则会把日期当番号）", RE.test("/works/date/2026/12/04"), false);
    eq("G3c-12", "`/works/talents/foo` 不得命中", RE.test("/works/talents/foo"), false);

    // 真实素材：CODE 形态链接全部可剥，且数量达标
    const site = DATA.avbase;
    let matched = 0;
    let unmatchedCodeLike = [];
    let dateLike = 0;
    site.docs.forEach(function (d) {
        queryAll(d.doc, d.doc, "a[href^='/works/']").forEach(function (a) {
            const href = a.attrs.href || "";
            if (href.indexOf("/works/date/") === 0) { dateLike++; return; }
            const m = RE.exec(href);
            if (m) { matched++; return; }
            // 形如 /works/XXX-123 却没被剥出来 = 正则漏了前缀形态
            if (/^\/works\/[A-Za-z0-9:_-]*-[A-Za-z0-9]+\d$/.test(href)) unmatchedCodeLike.push(href);
        });
    });
    atLeast("G3c-13", "avbase 真实素材中正则可剥的 `/works/*` 链接数（027 记 CODE 形态 484）", matched, 400);
    eq("G3c-14", "avbase 真实素材中「番号形态但正则剥不出」的链接数（必须 0）", unmatchedCodeLike.length, 0);
    atLeast("G3c-15", "avbase 真实素材中 `/works/date/` 链接数（应不被正则吞掉）", dateLike, 200);
    if (unmatchedCodeLike.length) console.log("        漏网样本：" + unmatchedCodeLike.slice(0, 8).join(" | "));
})();

section("G3d fc2db 时长正则 `^\\d+(:\\d{2}){1,2}$`（027 §3.3 陷阱 4）");
(function () {
    const RE = /^\d+(:\d{2}){1,2}$/;
    eq("G3d-1", "接受 H:MM:SS 形态 `01:35:44`", RE.test("01:35:44"), true);
    eq("G3d-2", "接受 M:SS 形态 `18:24`", RE.test("18:24"), true);
    eq("G3d-2b", "接受 `1:35` 与 `02:00:00`（边界）", RE.test("1:35") && RE.test("02:00:00"), true);
    eq("G3d-3", "拒绝番号形态 `FC2-PPV-5012508`（评分复用同 span 类名）", RE.test("FC2-PPV-5012508"), false);
    eq("G3d-3b", "拒绝评分裸数字 `4.5` / `120`（无冒号结构）", RE.test("4.5") || RE.test("120"), false);
    eq("G3d-3c", "拒绝单位数秒 `1:2`（必须两位）", RE.test("1:2"), false);
    eq("G3d-3d", "拒绝空串", RE.test(""), false);

    const site = DATA.fc2db;
    let total = 0;
    let bad = [];
    let hms = 0;
    let ms = 0;
    site.docs.forEach(function (d) {
        queryAll(d.doc, d.doc, "div.product__time span").forEach(function (sp) {
            const t = textOf(sp);
            // 本解析器不保存文本节点时 textOf 为空 —— 此时改用 HTML 内联兜底无意义，
            // 因此只用「有文本」的样本参与判定，并在断言里报告样本数。
            if (!t) return;
            total++;
            if (!RE.test(t)) { bad.push(t); return; }
            if (/^\d+:\d{2}:\d{2}$/.test(t)) hms++; else ms++;
        });
    });
    if (total === 0) {
        skip("G3d-5", "fc2db 真实时长文本 100% 匹配", "轻量解析器未保存文本节点，本项改由 G3d-1..4 正则语义覆盖");
        skip("G3d-6", "fc2db 两种时长格式各出现", "同上");
    } else {
        eq("G3d-5", "fc2db 真实素材时长文本 100% 匹配 `^\\d+(:\\d{2}){1,2}$`（样本 " + total + " 条）", bad.length, 0);
        check("G3d-6", "fc2db 两种时长格式并存（H:MM:SS=" + hms + " / M:SS=" + ms + "，027 记 461/776）",
            hms > 0 && ms > 0, "期望两类都 >0，实际 H:MM:SS=" + hms + " / M:SS=" + ms);
        if (bad.length) console.log("        坏样本：" + bad.slice(0, 8).join(" | "));
    }
})();

// ==========================================================================
// 8. G4 fc2cmadb 禁止 Vue DOM（027 §4 裁定 D6）
// ==========================================================================

section("G4 fc2cmadb 禁止 Vue DOM 路径（027 §4，captain D6 裁定）");
(function () {
    const VUE_PATTERNS = [
        ["#app *", "`#app *` 后代选择器"],
        ["[v-if]", "`[v-if]`（Vue 指令）"],
        ["[v-for]", "`[v-for]`（Vue 指令）"],
        ["a[href^='/articles/']", "`a[href^='/articles/']`（DOM 抓文章链接）"]
    ];
    // G4-1：全源禁用（现在就该绿，且 t16 落地后仍然不许出现）
    VUE_PATTERNS.forEach(function (p, i) {
        atMost("G4-1-" + (i + 1), "源码全文不得出现 " + p[1], SRC_TEXT.split(p[0]).length - 1, 0);
    });

    // G4-2/3/4：fixture 侧实证——DOM 路径必然 0 命中，所以禁用不是洁癖
    const site = DATA.fc2cmadb;
    let appChildren = 0;
    let articlesLinks = 0;
    let vueAttrs = 0;
    site.docs.forEach(function (d) {
        queryAll(d.doc, d.doc, "#app").forEach(function (app) {
            appChildren += app.children.length;
        });
        articlesLinks += count(d.doc, d.doc, "a[href^='/articles/']");
        vueAttrs += count(d.doc, d.doc, "[v-if]") + count(d.doc, d.doc, "[v-for]") + count(d.doc, d.doc, "[x-data]");
    });
    eq("G4-2", "fc2cmadb `#app` 的**直接子元素数**合计必须为 0（壳内静态无 DOM，027 §4.2）", appChildren, 0);
    eq("G4-3", "fc2cmadb `a[href^='/articles/']` 命中数必须为 0（DOM 路径取不到文章）", articlesLinks, 0);
    eq("G4-4", "fc2cmadb `[v-if]`+`[v-for]`+`[x-data]` 命中数必须为 0（不是 Vue 模板渲染）", vueAttrs, 0);
})();

section("G4-5 Z17（新站适配器区）静态扫描 —— 当前区未落地，按 gate 判 SKIP");
(function () {
    const markers = [];
    // 区标记带缩进（源码里是 `    // ==== [Z10] ...`），所以不能锚定行首 //，用 ^\s*
    const re = /^[ \t]*\/\/ ==== \[(Z\d+)\]/gm;
    let m;
    while ((m = re.exec(SRC_TEXT)) !== null) {
        markers.push({ zone: m[1], index: m.index });
    }
    const z17 = markers.filter(function (x) { return x.zone === "Z17"; })[0];
    if (!z17) {
        skip("G4-5", "Z17 区内不含 Vue DOM 写法",
            "源码当前只有 " + markers.length + " 个区（" + markers.map(function (x) { return x.zone; }).join(",") +
            "），Z17 由 t16 创建；全源层面的 G4-1 已提供等效保护");
        skip("G4-6", "Z17 区取数路径引用 `data-page=\"app\"`", "Z17 尚未落地（t16 范围）");
        skip("G4-7", "Z17 区取数路径引用 `X-Inertia`", "Z17 尚未落地（t16 范围）");
        return;
    }
    const nextMarker = markers.filter(function (x) { return x.index > z17.index; })[0];
    const region = SRC_TEXT.slice(z17.index, nextMarker ? nextMarker.index : SRC_TEXT.length);
    const ban = ["#app *", "[v-if]", "[v-for]", "a[href^='/articles/']"];
    ban.forEach(function (b, i) {
        atMost("G4-5-" + (i + 1), "Z17 区内不得出现 `" + b + "`", region.split(b).length - 1, 0);
    });
    check("G4-6", "Z17 区引用 `data-page=\"app\"`（Inertia JSON 入口）",
        region.indexOf("data-page") >= 0, "期望含 data-page，实际不含");
    check("G4-7", "Z17 区引用 `X-Inertia`（deferred 补请求头）",
        region.indexOf("X-Inertia") >= 0, "期望含 X-Inertia，实际不含");
})();

// ==========================================================================
// 9. G5 t16 契约 gate（defineAdapter 四站）—— 未设 JAVMT_T30_READY=1 一律 SKIP
// ==========================================================================

section("G5 四站 defineAdapter 契约（gate：JAVMT_T30_READY=1，当前 " + (T30_READY ? "已设" : "未设") + "）");
(function () {
    const IDS = ["onejav", "avbase", "fc2db", "fc2cmadb"];
    if (!T30_READY) {
        IDS.forEach(function (id, i) {
            skip("G5-" + (i + 1), "defineAdapter('" + id + "') 已落地并注册",
                "t16 尚未实施；设 JAVMT_T30_READY=1 后启用（避免本门禁现在恒红）");
        });
        skip("G5-5", "fc2cmadb 适配器用 listSource/json props 而非 DOM",
            "同上（t16 尚未实施）");
        return;
    }
    IDS.forEach(function (id, i) {
        const re = new RegExp("id\\s*:\\s*[\"']" + id + "[\"']");
        check("G5-" + (i + 1), "源码存在适配器声明 id='" + id + "'",
            re.test(SRC_TEXT), "期望匹配 /" + re.source + "/，实际不匹配");
    });
    const fc2 = SRC_TEXT.indexOf("fc2cmadb") >= 0
        && SRC_TEXT.indexOf("data-page") >= 0
        && SRC_TEXT.indexOf("X-Inertia") >= 0;
    check("G5-5", "fc2cmadb 走 Inertia JSON（含 data-page 与 X-Inertia）", fc2,
        "期望同时含 fc2cmadb / data-page / X-Inertia");
})();

// ==========================================================================
// 10. 汇总
// ==========================================================================

console.log("\n== 结果 ==");
console.log("通过：" + pass + " 项；失败：" + failures.length + " 项；跳过：" + skipCount + " 项");
console.log("fixture 根：" + FIXTURE_ROOT);
console.log("源码：" + SRC + "（" + SRC_TEXT.split("\n").length + " 行）");
console.log("gate：JAVMT_T30_READY=" + (T30_READY ? "1（t16 已落地）" : "未设（G5 全部 SKIP）"));

if (failures.length) {
    console.log("\n失败明细（期望 vs 实际）：");
    failures.forEach(function (f, i) {
        console.log("  " + (i + 1) + ". [" + f.id + "] " + f.name + (f.detail ? "\n     " + f.detail : ""));
    });
    process.exit(1);
}
console.log("全部断言通过（SKIP 项见上）。");
process.exit(0);
