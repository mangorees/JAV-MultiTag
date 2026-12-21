/* t4 C-U7 115 线真函数沙箱：等价 DOM 节点数/调用次数 + 并集描边同轮一次幂等。
   只读 test/src 源码，用 node:vm 抽取真函数 + fake DOM/storage；不访问浏览器/网络，不改源码。
   判据：354 §4 第4条「115 换等价 DOM 节点数/调用次数；并集描边同轮一次幂等」。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "..", "..", "..");
const SRC = path.join(ROOT, "test", "src", "JAV-MultiTag-V2.user.js");
const src = fs.readFileSync(SRC, "utf8");
const sha = crypto.createHash("sha256").update(src).digest("hex").toUpperCase();
let pass = 0, fail = 0;
const results = {};
function ck(ok, id, why) { if (ok) { pass++; console.log("PASS " + id + " | " + why); } else { fail++; console.log("FAIL " + id + " | " + why); } }
function between(a, b) { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("extract fail " + a + " / " + b); return src.slice(i, j); }
function fnSrc(name) { let i = src.indexOf("function " + name + "("); if (i < 0) throw new Error("MISSING fn " + name); if (i >= 6 && src.slice(i - 6, i) === "async ") i -= 6; let k = src.indexOf("{", i), j = k, d = 0, q = "", esc = false; for (; j < src.length; j++) { const c = src[j], n = src[j + 1]; if (q) { if (esc) { esc = false; continue; } if (c === "\\") { esc = true; continue; } if (c === q) q = ""; continue; } if (c === '"' || c === "'" || c === "`") { q = c; continue; } if (c === "/" && n === "/") { j = src.indexOf("\n", j); if (j < 0) break; continue; } if (c === "/" && n === "*") { j = src.indexOf("*/", j + 2); if (j < 0) break; j++; continue; } if (c === "{") d++; else if (c === "}") { d--; if (d === 0) break; } } return src.slice(i, j + 1); }
const YES = "yes";

// ---- fake DOM 节点（等价 DOM，不依赖浏览器） ----
function makeEl(tag, attrs) {
    const el = { tagName: tag, _attrs: Object.assign({}, attrs || {}), children: [], _style: {}, parentNode: null, nodeType: 1,
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
        setAttribute(k, v) { this._attrs[k] = String(v); },
        removeAttribute(k) { delete this._attrs[k]; },
        classList: { _s: new Set((attrs && attrs.class ? attrs.class.split(/\s+/) : [])), contains(c) { return this._s.has(c); }, add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); } },
        querySelector(sel) { return this.children.find((c) => sel === "svg.jv-svg-115" ? c.tagName === "svg" && c.getAttribute("class") === "jv-svg-115" : sel === ".jv-state-icon" ? c.getAttribute("class") === "jv-state-icon" : false) || null; },
        querySelectorAll(sel) { return this.children.filter((c) => sel === "svg.jv-svg-115" ? c.tagName === "svg" && c.getAttribute("class") === "jv-svg-115" : false); },
        insertBefore(n, ref) { const i = this.children.indexOf(ref); if (i < 0) this.children.push(n); else this.children.splice(i, 0, n); n.parentNode = this; return n; },
        appendChild(n) { this.children.push(n); n.parentNode = this; return n; },
        removeChild(n) { const i = this.children.indexOf(n); if (i >= 0) this.children.splice(i, 1); n.parentNode = null; return n; },
        style: { getPropertyValue(p) { return el._style[p] || ""; }, setProperty(p, v, prio) { el._style[p] = v; el._style["!" + p] = prio || ""; }, removeProperty(p) { delete el._style[p]; delete el._style["!" + p]; } }
    };
    return el;
}
function makeCtx(opts) {
    opts = opts || {};
    const warns = [], calls = { jvApplyHighlight: 0, jvApplyColor: 0, createElementNS: 0 };
    const st = { round: opts.round == null ? 1 : opts.round, setting: opts.setting || { embyEnable: YES, enableEmbyHighlight: YES, emphasisOutlineStyle: "2px solid red", reverseEmphasis: "no" } };
    const sb = {
        window: { __jv115ItemMap: new Map(), __jvOutlineRound: st.round, __jv115MatchStats: {}, __jv115OutlineKeys: null, __jvEmbyOutlineState: null, __jvCarCode: null },
        YES, NO: "no",
        jvWarn: (m, d) => warns.push(String(m) + " | " + String(d == null ? "" : d)),
        jv115CompactCode: (c) => String(c == null ? "" : c).toLowerCase().replace(/^fc2[-_ ]?(?:ppv|pv)?/, "fc2").replace(/[^a-z0-9]+/g, ""),
        jv115CacheKey: (c) => String(c == null ? "" : c).toLowerCase().replace(/^fc2[-_ ]?(?:ppv|pv)?/, "fc2").replace(/[^a-z0-9]+/g, "") || String(c == null ? "" : c).trim().toLowerCase(),
        jv115StatBump: (name, n) => { const m = sb.window.__jv115MatchStats; m[name] = (m[name] || 0) + (n == null ? 1 : n); return m; },
        jvApplyColor: (a, color) => { calls.jvApplyColor++; a._color = color; },
        jvLinkCfg: () => ({ existColor: "#2A7B5FFF", embyColor: "#15803D" }),
        // 与源码 jv115ApplyUnionOutline 依赖的 helper 等价（仅本沙箱用，真函数体仍来自 test/src）
        jvOutlineCurrentRound: () => st.round,
        jvOutlineEnabled: (so) => so && so.embyEnable === YES && so.enableEmbyHighlight === YES,
        jvOutlineItemSelector: () => ".movie-box,.movie-item,.item",
        jvOutlinePublishedPairs: () => [],
        jvOutlinePairsFor: () => [],
        jv115OutlineInvalidate: () => { sb.window.__jv115OutlineKeys = null; },
        jvOutlineInvoke: (pairs, hitSet, style, reverse, enabled, embyUnavailable) => sb.jvApplyHighlight(pairs, hitSet, style, reverse, enabled, embyUnavailable),
        jvRenderGateOpen: () => true,
        storageManager: { getSetting: async () => opts.noSetting ? null : JSON.parse(JSON.stringify(st.setting)) },
        jvOutlineCard: (el, style) => { if (el.getAttribute("data-jv-outline") === "1") return true; el.setAttribute("data-jv-outline", "1"); el.setAttribute("data-jv-outline-backup", el.style.getPropertyValue("outline") || ""); el.style.setProperty("outline", style || "2px solid red", "important"); return true; },
        jvClearOutline: (el) => { if (el.getAttribute("data-jv-outline") !== "1") return false; el.style.removeProperty("outline"); el.removeAttribute("data-jv-outline"); return true; },
        jvApplyHighlight: (pairs, hitSet, style, reverse, enabled, embyUnavailable) => { calls.jvApplyHighlight++; if (!enabled || embyUnavailable || !hitSet) return { outlined: 0, cleared: 0 }; let outlined = 0, cleared = 0; for (const p of pairs) { if (!p || !p.el || !p.el.style || !p.code) continue; const key = (x) => String(x == null ? "" : x).toLowerCase(); const should = reverse ? !hitSet.has(key(p.code)) : hitSet.has(key(p.code)); if (should) { const had = p.el.getAttribute("data-jv-outline") === "1"; if (sb.jvOutlineCard(p.el, style) && !had) outlined++; } else if (sb.jvClearOutline(p.el)) cleared++; } return { outlined, cleared }; },
        document: { createElementNS: (ns, tag) => { calls.createElementNS++; return makeEl(tag); } },
        console
    };
    vm.createContext(sb);
    // 抽取真函数（按函数界，不写死行号）
    // 只抽取测试真正调用的函数；helpers 用 sb 上的等价实现补足（与源码同语义）。
    const fns = ["jv115Mark", "jv115RowIconHtml", "jv115ApplyUnionOutline", "jvOutlineStyleCanon", "jvOutlineStateSettled"].map(fnSrc).join("\n");
    vm.runInContext(fns + "\nthis.__api = {jv115Mark,jv115RowIconHtml,jv115ApplyUnionOutline,jvApplyHighlight,jvOutlineStateSettled};", sb);
    return { sb, warns, calls, api: sb.__api, st };
}

(async function main() {
    console.log("=== t4 C-U7 115 union sandbox | SHA256=" + sha + " ===");
    // A. 等价 DOM 节点数/调用次数：jv115Mark 注入 1 svg+1 path+1 title，二次调用幂等（不再建节点）
    {
        const c = makeCtx({});
        const anchor = makeEl("a", { "data-jv-code": "FC2-PPV-12345" });
        const matches = [{ videoId: "v1", name: "n1" }];
        const r1 = c.api.jv115Mark(anchor, matches, { existColor: "#2A7B5FFF", embyColor: "#15803D" });
        results.markFirst = { ret: r1, svgChildren: anchor.children.length, createCalls: c.calls.createElementNS, colorCalls: c.calls.jvApplyColor, mapSize: c.sb.window.__jv115ItemMap.size, dataAttr: anchor.getAttribute("data-jv-115"), color: anchor._color };
        ck(r1 === true && anchor.children.length === 1 && c.calls.createElementNS === 3 && c.calls.jvApplyColor === 1 && c.sb.window.__jv115ItemMap.size === 1 && anchor.getAttribute("data-jv-115") === "1" && anchor._color === "#15803D", "A1 markFirst", JSON.stringify(results.markFirst));
        const r2 = c.api.jv115Mark(anchor, matches, { existColor: "#2A7B5FFF", embyColor: "#15803D" });
        results.markSecond = { ret: r2, svgChildren: anchor.children.length, createCalls: c.calls.createElementNS, colorCalls: c.calls.jvApplyColor };
        ck(r2 === true && anchor.children.length === 1 && c.calls.createElementNS === 3 && c.calls.jvApplyColor === 2, "A2 markIdempotent", JSON.stringify(results.markSecond) + "（二次调用不新建 svg，仍按幂等改色）");
        // 命中区/间距内联样式断言（294 #2/#3 可算项，真机目视仍归组长）
        const svg = anchor.children[0], style = svg.getAttribute("style");
        ck(/padding:5px/.test(style) && /margin-left:4px/.test(style) && svg.getAttribute("title") !== null || svg.children.some((x) => x.tagName === "title"), "A3 hit24gap4", "style=" + style + " title节点=" + svg.children.some((x) => x.tagName === "title"));
        // 行图标 HTML 同一规格
        const html = c.api.jv115RowIconHtml();
        ck(/padding:5px/.test(html) && /margin-left:4px/.test(html) && /<title>已在 115 网盘匹配，点击播放<\/title>/.test(html) && /jv-svg-115/.test(html), "A4 rowIconHtml", "len=" + html.length + " 同规格=true");
    }
    // B. 并集描边同轮一次幂等：同一 round 连续两次调用，jvApplyHighlight 只真调 1 次
    {
        const c = makeCtx({ round: 7 });
        const pairs = [{ el: makeEl("div", {}), code: "A" }, { el: makeEl("div", {}), code: "B" }, { el: makeEl("div", {}), code: "C" }];
        const entries = [{ code: "A", matches: [{ videoId: "vA" }] }];
        c.sb.window.__jvEmbyOutlineState = { round: 7, hitSet: new Set(["b"]), deferred: false, unavailable: false };
        await c.api.jv115ApplyUnionOutline(pairs, entries, 7);
        const first = { highlightCalls: c.calls.jvApplyHighlight, outlined: pairs.filter((p) => p.el.getAttribute("data-jv-outline") === "1").length, union: Array.from(c.sb.window.__jv115OutlineKeys.keys).sort() };
        await c.api.jv115ApplyUnionOutline(pairs, entries, 7);
        const second = { highlightCalls: c.calls.jvApplyHighlight, outlined: pairs.filter((p) => p.el.getAttribute("data-jv-outline") === "1").length };
        results.unionSameRound = { first, second };
        ck(first.highlightCalls === 1 && first.outlined === 2 && JSON.stringify(first.union) === JSON.stringify(["a", "b"]), "B1 unionOnce", JSON.stringify(first) + "（并集=A∪B，描边2张）");
        ck(second.highlightCalls === 1 && second.outlined === 2, "B2 unionIdempotent", JSON.stringify(second) + "（同轮二次调用不再描边）");
        ck((c.sb.window.__jv115MatchStats.outlineSettledSkip || 0) >= 1, "B3 settledSkip", "outlineSettledSkip=" + c.sb.window.__jv115MatchStats.outlineSettledSkip);
    }
    // C. 过期轮次丢弃：round 不匹配时既不描边也不写并集键
    {
        const c = makeCtx({ round: 8 });
        c.sb.window.__jv115OutlineKeys = { round: 7, keys: new Set(["old"]) };
        const pairs = [{ el: makeEl("div", {}), code: "A" }];
        await c.api.jv115ApplyUnionOutline(pairs, [{ code: "A", matches: [{ videoId: "vA" }] }], 7);
        ck(c.calls.jvApplyHighlight === 0 && c.sb.window.__jv115OutlineKeys === null && (c.sb.window.__jv115MatchStats.outlineStaleRound || 0) === 1, "C1 staleRound", "highlightCalls=" + c.calls.jvApplyHighlight + " keys=" + c.sb.window.__jv115OutlineKeys + " stale=" + c.sb.window.__jv115MatchStats.outlineStaleRound);
    }
    // D. 描边开关关闭：不发布并集键、不描边
    {
        const c = makeCtx({ round: 7, setting: { embyEnable: "no", enableEmbyHighlight: YES, emphasisOutlineStyle: "2px solid red", reverseEmphasis: "no" } });
        const pairs = [{ el: makeEl("div", {}), code: "A" }];
        await c.api.jv115ApplyUnionOutline(pairs, [{ code: "A", matches: [{ videoId: "vA" }] }], 7);
        ck(c.calls.jvApplyHighlight === 0 && c.sb.window.__jv115OutlineKeys === null && (c.sb.window.__jv115MatchStats.outlineDisabled || 0) === 1, "D1 outlineDisabled", "highlightCalls=" + c.calls.jvApplyHighlight + " keys=" + c.sb.window.__jv115OutlineKeys);
    }
    console.log("=== SUMMARY pass=" + pass + " fail=" + fail + " | SHA256=" + sha + " ===");
    process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.log("SANDBOX_ERROR " + (e && e.stack || e)); process.exitCode = 2; });
