# t3 DB 协议/回退线 — 验证实测记录（替代 M5-验证DB协议（替补））

- 时间：2026-12-20 05:03–05:05（Asia/Shanghai）；施工轮（t2 未收口前预跑 + 收口复核）
- 被测源码：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（3.7.1-test.5）mtime 04:24:55，1,837,680 B，SHA-256 `63A4CA2B9522CBA56348CFAF4588C2BB805883ACB2C2186F5E181BD077888B58`
- 环境：Node v24.19.0；0 浏览器、0 外网、0 Tampermonkey；网络宿主为记录型假 `GM_xmlhttpRequest`；DOMParser 为仓库既有依赖 jsdom 的 `window.DOMParser`（WHATWG 解析器；无样式/布局，非浏览器原生环境，真机未验）

## 1. 最终实测（全部 exit=0）

| 脚本 | 命令 | 结果 | 证据 |
|---|---|---|---|
| verify_v291_lazylib.js（旧契约门，M3 已改，本轮未改） | `cd JAV-MultiTag-V2 && node test/tests/verify_v291_lazylib.js` | `pass=55 fail=0` | `test/artifacts/v371/_t3_final_verify_v291_lazylib.log` |
| verify_dead_code.js（本轮未改；其 diff 为组长裁定 §2.7④ 口径常数 446/345→443/342） | `node test/tests/verify_dead_code.js` | `dead_code=69/69 fail=0 warn=2`（2 条 WARN 为既有 KNOWN_DEAD getCar / removeNewVideoList） | `_t3_final_verify_dead_code.log` |
| verify_javdb_v2_protocol.js（G-1~G-5；本轮由自证桩改为对真实源码函数求值） | `node test/tests/verify_javdb_v2_protocol.js` | `pass=170 fail=0 warn=0` | `_t3_final_verify_javdb_v2_protocol.log` |
| `_t3_db_sandbox.js`（t3 真实函数沙箱，914 行） | `node test/artifacts/v371/_t3_db_sandbox.js` | `pass=201 fail=0` | `_t3_final_sandbox.log` |

改前基线（04:50，同一份 src）：lazylib 55/0；dead_code 69/69；protocol 111/0/0（其中 26+ 条为 `ok(...,true)`/自写桩空断言）；sandbox 201/0。

## 2. 本轮我改了什么（只改 test/，未动 test/src）

1. `test/tests/verify_javdb_v2_protocol.js`（M3 新建门）：只修测试不改被测源码。
   - G-4a-3 唯一 FAIL 根因：门内桩 `parseReviews` 原对 `dt` 内全部 `.score-stars` 计数，把样本 `:401` 隐藏第二组 `.score-stars.hidden` 的 1 颗算入（got=4）。按 354 §9.2.7/§9.5.4 改为 `.review-title` 作用域内计分（与源码 `jvJdWebParseReviews` 同口径），got=3。
   - 同口径复核样本/断言：author 取 title 剥离干扰节点后文本；time/likes 取 title 内；`.likes` button 内无数字→0；dt 级 decoy 9 不计。
   - G-1（签名）、G-2（设备生命周期）、G-3（分类/冷却/回退）、G-4（真实 parseReviews/parseRelateds + 真实 displayReviews/displayRelateds）、G-5（旧契约 + 真实分页/按钮）全部改为调用 `test/src` 真实函数求值，经共用宿主 `test/tests/_javdb_v2_real_env.js`；不再保留自写桩或 `ok(...,true)`（captain m00592 明令）。
2. `test/tests/_javdb_v2_real_env.js`（新增，M5 写的共用 vm 抽取宿主）：原样抽取 `test/src` 的 §9 协议块、网页闸门、`Utils.retry/formatDate`、`gmHttp.gmRequest`、`display*/fetchAndDisplay*`，不改写被测逻辑。修 makeUI 中 fetchAndDisplay* 方法字面量装配（`({" + src + "}).fetchAndDisplayReviews`）。
3. `test/artifacts/v371/_t3_db_sandbox.js`（t3 真实函数沙箱，914 行）：见下节。
4. 临时拼接脚本 `_t3_new_g3.txt/_t3_new_g4.txt/_t3_splice.js` 已删除，未留工作区。

## 3. 真实沙箱 `_t3_db_sandbox.js` 覆盖（201 断言全绿）

- A（19）签名：真实 `jvJdAppBuildRequest/Headers/Sign` → Node crypto 独立复算；登记 POST /api/v2/devices 无 query、body ""、空 body digest 固定值；业务 GET 8 公共 + page/limit 键严格升序，URL search 与签名逐字节一致；特殊字符（空格/&/中文）编码一次；登记头 X-JD-Key、业务头 X-JD-Device；`crypto.subtle` 缺失 → `crypto-unavailable` 不降级 MD5。
- B 设备：首次登记 1+业务 1；GM 键 `jv_javdb_app_device_v1` 持久化 {id,secret}；同标签并发 5 次只登记 1 次、共享设备、相邻请求 ≥400ms；已有存储不登记；登记失败不写存储、pending 清理下一次可重试；DeviceExpired 首登记+业务+重登记+重放=4；重放仍过期不再重试（+网页 1=5）；别标签换新不误删；非法 secret→malformed 不写存储。
- C/D/E 分类与路由：真实 `jvJdAppClassify` 九类与优先级；真实 `jvJdAppNoteFailure/NoteSuccess/CooldownUntil` 冷却 300000/30000/malformed×3 及清零；真实 `jvJdRead/jvJdWebGet` 回退：冷却期 App 0、同次调用网页恰 1、两侧合并原因、网页墙/401/429/500/网络/非 HTML 分类、真实 `gmHttp.gmRequest` 经真实 `Utils.retry` 的 retry:0 不放大（retry:3→3 次保持既有语义）。
- F 真实 `jvJdWebParseReviews/jvJdWebParseRelated`（jsdom DOMParser）：样本 2 条/评分 3（隐藏第二组不计）/点赞 5（decoy 9 不计）/br→\n/hasNext 不可枚举；空态、PARSE_ERROR、:scope 嵌套、去重/跨域/非法 id、title 属性兜底等 27 条。
- G App 解析映射（真实 `jvJdAppParseReviews/ParseRelated/More`）：字段重命名、null/非对象槽位跳过但计入分页（raw.length）、hasNext 优先级逐项、结构异常 malformed。
- H 真实显示（jsdom + 仓库 `_vendor/jquery.min.js`）：H-1~H-13，含 H-3b 实体标签只作文字、H-3c 外链/磁链/ed2k 高亮回归、H-4 score 夹 0..5、H-6b `created_at:null` 不抛且 `.time` 空串、H-6e App 正常路径、H-8 网页清单缺计数不渲染 undefined/null 行、H-10 App 清单计数行。
- I 静态锚点：@require 8 且 blueimp-md5 仍在；旧签名键仅清理入口；旧 buildSignature/jdSignature 已清除。

## 4. 本轮发现并已由 M1 修复复跑通过的 finding（供审查追溯）

| 编号 | 现象/根因 | 实测依据 | 状态 |
|---|---|---|---|
| F1（已发 captain m01115） | `gmHttp.gmRequest(..., {retry:0})` 经 `Utils.retry(tryCount=0)` 循环 0 次 → 不发请求 resolve undefined | 沙箱 E-12a；真实源码 `Utils.retry` | M1 修 `Math.max(1, retry)`；复跑 E-12a/12b/12c 绿 |
| F2（已发 M1） | App 2xx 响应缺 `status` → `jvJdAppClassify` 判 malformed（全 App 成功被当失败） | 真实 `gmRequest` 只 resolve JSON.parse 结果；沙箱全链首跑 | M1 在 `jvJdAppSend` 补 `{status:200,data:raw}`；B/E 全链复跑绿 |
| H-3（已发 M1 m01352、captain m01354） | `displayReviews` 正文未转义：网页回退 `Great &lt;b&gt;movie&lt;/b&gt;` 解析成裸 `<b>` 被当 HTML 入 innerHTML | 沙箱 H-3 首跑 bEls=1 | M1 分段转义 + 链接片段安全化；复跑 H-3/3b/3c/3d/3e 全绿，H-3b 断言改为真实 `bEls===0 && html.includes("&lt;b&gt;movie&lt;/b&gt;")` |
| 增强（已发 M1） | `displayReviews` 对 `created_at:null` 直接 `utils.formatDate(null)` 抛错 | 沙箱 H-6b 观察 | M1 try/catch → 空串；H-6b/6c/6d/6e 全绿 |

captain m01362 四点验收对应：① `<b>` 注入向量 `find("b")===0`（H-3b/H-3d）；② ed2k/magnet/http 高亮与 `<br>`→换行正常（H-3c/H-3e）；③ `created_at:null` 不抛（H-6b）；④ App 正常路径（H-6e、B-16b）——均实测通过。

## 5. 未验项（如实标注，不 skip 充通过）

- 真机 Tampermonkey 安装、真实 javdb.com / jdforrepam.com 网络请求与真实上游服务器对签名的接受、真实浏览器原生 DOMParser 与布局：**未验**，待用户通知（按规则不自行起浏览器/装插件）。
- jsdom DOMParser 与浏览器原生差异：无样式/布局、无真实网络；本沙箱只验证 DOM 解析结构与模板输出，不等价于真机验收。
- 门内 HTML 样本为上游同结构手工样本（非站点实时抓取）。

## 6. 复跑命令

```powershell
cd JAV-MultiTag-V2
node test/tests/verify_v291_lazylib.js
node test/tests/verify_dead_code.js
node test/tests/verify_javdb_v2_protocol.js
node test/artifacts/v371/_t3_db_sandbox.js
```
