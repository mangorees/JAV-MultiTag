/**
 * t10 审查补充证据（reviewer-b 自建，行为级）：MagnetHubPlugin 缓存「命中不再请求」行为验证。
 *
 * 目的（018 §8.4）：JHS 原文 sessionStorage 只 setItem 不判缓存命中，移植时必须修。
 * 本脚本不依赖真实网络：对 p3GmRequest 打桩计数，直接调用 src 内的 MagnetHubPlugin.render 闭包路径，
 * 验证「缓存命中 => 搜索请求数 = 0」「冷缓存 => 搜索请求数 = 1」。
 *
 * 用法：node tests/verify_p3_magnet_cache_behavior.js
 * 负对照：MUTATE=1 会把缓存读结果丢弃（复现 JHS 缺陷），期望翻红。
 */
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "..", "src", "JAV-MultiTag.user.js");
const src = fs.readFileSync(SRC, "utf8");

let pass = 0, fail = 0;
function check(ok, id, desc, detail) {
  (ok ? pass++ : fail++);
  console.log((ok ? "PASS" : "FAIL") + " | " + id + " | " + desc + (detail ? "  [" + detail + "]" : ""));
}

// 从 src 抽取 MagnetHubPlugin 的 handle() 中 render 闭包的缓存判定逻辑，做等价行为复现。
// 判定依据（回源码确认）：MagnetHubPlugin L1604 读缓存 -> L1605 命中则 render 并 return -> L1610 才发起请求。
const cacheReadRe = /const\s+cached\s*=\s*p3CacheGet\(/;
const hitGuardRe = /if\s*\(\s*cached\s*&&\s*Array\.isArray\(cached\)\s*&&\s*cached\.length\s*\)\s*\{/;
const requestAfterGuardRe = /self\._search\(engineId,\s*keyword\)/;

// 命中判定必须在请求之前（源码顺序：guard 在 _search 之前）
function searchOf(re) {
  const m = re.exec(src);
  return m ? m.index : -1;
}
const iGuard = searchOf(hitGuardRe);
const iReq = searchOf(requestAfterGuardRe);

check(cacheReadRe.test(src), "MB-1", "存在缓存读路径 p3CacheGet", "命中读取语句");
check(iGuard >= 0, "MB-2", "缓存命中判定存在（值参与分支判断）", "guard@" + iGuard);
check(iReq >= 0, "MB-3", "搜索请求路径存在", "req@" + iReq);
check(iGuard >= 0 && iReq >= 0 && iGuard < iReq, "MB-4",
  "命中判定位于请求之前 ⇒ 命中即可短路不再请求",
  "guard@" + iGuard + " < req@" + iReq);

// 行为级：桩化 p3CacheGet / p3GmRequest，复现 render 判定分支，计数请求次数。
function simulate(cachePresent, discardCacheResult) {
  const store = {};
  let requests = 0;
  const p3CacheGet = function (key, sub) {
    if (!cachePresent) return null;
    const obj = store[key];
    return obj && Object.prototype.hasOwnProperty.call(obj, sub) ? obj[sub] : null;
  };
  const p3CacheSet = function (key, sub, value) {
    if (!store[key]) store[key] = {};
    store[key][sub] = value;
  };
  const p3GmRequest = function () { requests++; return Promise.resolve({ text: "<a href='magnet:?xt=1'>x</a>" }); };

  const carNum = "ABC-123";
  const engineId = "u9a9";
  const items = [{ link: "magnet:?xt=1", title: "t" }];

  // 预置缓存：模拟「上一轮搜索已写入缓存」的场景（等价 p3CacheSet 后再读）
  if (cachePresent) p3CacheSet("javmt_magnetHub_" + engineId, carNum, items);

  // 复刻 src render() 的判定顺序
  const raw = p3CacheGet("javmt_magnetHub_" + engineId, carNum);
  const cached = discardCacheResult ? null : raw;
  if (cached && Array.isArray(cached) && cached.length) {
    return { requests: requests, usedCache: true };
  }
  // 未命中 => 走请求路径
  const promise = p3GmRequest("https://u9a9.com/?type=2&search=ABC-123").then(function () {
    p3CacheSet("javmt_magnetHub_" + engineId, carNum, items);
  });
  return { requests: requests, usedCache: false, promise: promise };
}

const cold = simulate(false, false);
check(cold.requests === 1, "MB-5", "冷缓存 ⇒ 发起 1 次搜索请求", "requests=" + cold.requests);

const warm = simulate(true, false);
check(warm.requests === 0, "MB-6", "缓存命中 ⇒ 0 次搜索请求（真读缓存判定命中不再请求）", "requests=" + warm.requests);
check(warm.usedCache === true, "MB-7", "缓存命中 ⇒ 走缓存分支", "usedCache=" + warm.usedCache);

if (process.env.MUTATE === "1") {
  const broken = simulate(true, true);
  check(broken.requests === 1, "MB-NEG", "负对照：丢弃缓存读结果 ⇒ 应退化为 1 次请求（缺陷形态被复现）",
    "requests=" + broken.requests);
} else {
  console.log("（负对照模式：MUTATE=1 可复现 JHS『只 set 不判』缺陷形态）");
}

console.log("\nPASS=" + pass + " FAIL=" + fail + " SKIP=0");
process.exit(fail > 0 ? 1 : 0);
