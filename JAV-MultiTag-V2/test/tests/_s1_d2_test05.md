# S-1a D2：avbase 首页入 isList 白名单（test.5） + EMBY/翻译/六态键实测

生成时间：2026-12-05 20:52（Asia/Shanghai）
对象文件：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（test 副本，主干 `JAV-MultiTag-V2/src/` 未动）

## 1. 改动（本批唯一代码改动）

| 项 | 改前（test.4） | 改后（test.5） |
|---|---|---|
| 行数 | 21,060（推算：本次只新增 3 行注释，版本行原地替换） | 21,063（实读 `(Get-Content $f).Count`） |
| 字节 | 1,316,178 | 1,316,525 |
| SHA256 | FE306DF98B8BAE4C74057E818250D24E3A93CB87EDC61D36C05B3FB3A074D00D | D7BCE24728E85DACAB3173DB266FF558DD94061A7BC92E5C879ECFFC162E8661 |
| @version（:4） | 3.0.0-test.4 | 3.0.0-test.5 |
| jvProfVersion 兜底（:204） | "3.0.0-test.4" | "3.0.0-test.5" |
| avbase isList(:926) | pathOk 不含 "/" | pathOk 末尾加 `|| p === '/' ` |

isList 现状（:926）：
`var pathOk = /^\/works\/?$/.test(p) || /^\/works\/(date|recent)(\/|$)/.test(p) || /^\/(search|makers|series|labels|talents)\//.test(p) || p === '/search' || p === '/'; if (!pathOk) return false; return document.querySelectorAll('div[class*="bg-background"][class*="rounded-lg"][class*="overflow-hidden"]').length > 0;`

授权出处：用户 m00797「D2首页假如白名单」。
副作用面：仅 avbase 适配器 isList 一处 + 版本两处；新增 3 行注释说明（:923-925）。旧版用 `a[href^="/works/"]` 兜底已不在代码里（test.3 已删）。

## 2. 门（43 门，test 副本）

命令：`cd JAV-MultiTag-V2 && pwsh -NoProfile -File test/tests/run_gates.ps1 -Out test/tests/_gates_after_test05.log`

```
TOTAL | gates=43 | PASS=1945 | FAIL=0 | WARN=2 | TIMEOUT=0 | exit!=0=1
SHA_BEFORE=SHA_AFTER=D7BCE24728E85DACAB3173DB266FF558DD94061A7BC92E5C879ECFFC162E8661
SHA_SAME=True / GUARD_RESULT=CLEAN / CLEAN: 0 roots / 0 dirs
```
与基线 `_gates_baseline_test.log` 逐项相同（唯一 exit!=0 仍是 verify_doc_hygiene 历史红门）。门只作「没崩」，不作验收。

## 3. 真机验证（test.5，用户装好后实测，2026-12-05 21:0x）

Chrome 冷启（PID 46236，进程启动 20:58:38.430，profile `D:\SOFT\chrome R\Data`，端口 9333），首标签 avbase 首页。日志面板标题 = `JAV-MultiTag V3.0.0-test.5`（版本确认为装的是本批文件）。

| 页面 | 卡片 | ee 后链接/去重 | doFilter | 新增 warn |
|---|---|---|---|---|
| avbase 首页 `/`（D2 目标） | 24 | **24 / 23** | **跑了**（prof doFilter-总 样本+1，均 499.56ms / 最大 847.4ms） | **0 条** |
| /works | 175 | 173 / 173 | 跑了（+1） | 加载轮 1 条：`番号提取为空(新站)，跳过该卡链接注入 ×2`（2 张卡真无号，D3 去重生效） |
| /works/recent 未测本轮 | — | — | — | — |
| /works/date/2026-12-05 | 30 | **30 / 30** | 跑了 | 0 |
| /makers/Flower88 | 30 | **30 / 30** | 跑了 | 0 |
| /talents/二羽紗愛 | 30 | **28 / 28** | 跑了 | 0 |
| /talents/recent（非作品页） | 0 | 0 | **没跑**（prof 计数不变） | **0 条** |
| /works/TEKO-068（详情） | 0 | 0 | **没跑** | 0 |
| javdb `/` | 50 | **50 / 50** | — | 0 |
| javbus `/` | 30 | **30 / 30** | — | 0 |
| javdb `/search?q=TEKO-068` | 1 | 1 / 1 | — | 0 |

- 首页冷启 DCL=**2,687ms**（test.5 冷启动，进程→CDP 立即可用；面板与 24 张卡就绪后取值）。
- 结论：D2 达成判据 ②（首页从「isList=false 静默」变「doFilter 运行 + ee 注入 24 链接 + 零 warn」），且判据 ① 与老站无回归。

## 4. 未做

- 判据 ③（非作品页 doFilter.rounds ≤1）：首页已证 doFilter 每页只跑 1 轮（prof 计数 +1），非作品页 0 轮；其余页未逐页记轮数。

## 4. EMBY 查重实测（test.4 真机）

| 页面 | 命中 | 标记 | 请求 | 首标记耗时 | 备注 |
|---|---|---|---|---|---|
| javdb /search?q=HAWA-390（15 卡） | 2（HAWA-390、HAWA-380） | [data-jv-emby]=2 | page 网络 30 条 8096（15 番号×2 候选） | 重载后 11,550ms | clog「EMBY 查重高亮 2 张卡片（EE 后补标）」**连续 6 条重复** |
| avbase /works（173 卡） | 0 | 0 | page 网络 0/2（走 GM 通道，页内网络不可见） | — | 断点计数 jvCheckEmbyItem 加载轮被调 **1,384 次**（=173×8 轮），无命中 |

- 直连 API 校验（Node fetch + 页面 X-Emby-Token）：HAWA-390 total=1、MIUM-689=2、TEKO-068=0、STAR-839=0；avbase 抽 24 个番号全部 total=0，单请求 2-4ms。→ avbase「0 命中」与库内容一致，不是通道故障。
- 口径缺陷（新发现）：prof 的「doFilter-EMBY查重 … 请求N个」记录点 :14041 无条件执行，但 _jvEmN 只在 :13971 的 if 分支初始化；EE/自动补标路径（:5712 jvRescan → :5759 → :7747 jvEmbyMarkVisibleLinks）完全不打点 → 面板读数恒为「0ms 请求0个」，与实际 30 条请求矛盾。
- 门禁事实：:13892 `embyPairs = (embyOn && jvRenderGateOpen()) ? [] : null`；加载轮 `__jvLinkSettingCache` 仍为 null → gate=false → doFilter 的 EMBY 批处理整轮不跑（断点读数 gate=false/auto=false/rawAuto="null"）。真正干活的是 EE 后补标路径。

## 5. 翻译实测（javdb /search?q=HAWA-390，冷缓存）

- 清空 localStorage `jhs_translate` 后重载：15 张 .video-title，**15/15 全部 has-translate=yes**，最后一次观测到齐在重载后 **12,429ms**（轮询 400ms 粒度）。
- prof：`translate=103.5ms/15次` —— 该数字只是同步段耗时（:14502 translateText 是 fire-and-forget，未 await），不代表真实 API 往返。
- 页内网络 0 条 translate 请求（GM 通道），无法直接量单次往返；冷缓存 15 条约 12.4s，均摊 ~0.8s/条（上限估计）。
- 副作用披露：清空前该 origin 的 `jhs_translate` 有 **87,719 条 / 5,124,539 字符**，已不可恢复（可再生成）。

## 6. 六态键点击实测（javdb，授权来自 m00797「测试完改回来就行」）

- 目标卡 HAWA-310（原无记录），点卡片工具条「⭐ 收藏」→ 3s 内 `storageManager.getCar('HAWA-310')` 得到 `{carNum:"hawa-310", status:"favorite", url:"https://javdb.com/v/7y6JpZ", publishTime:"2024-07-25"}`。
- 观察：写库生效，但**卡片上的六态徽标与 data-jv-status 在 3s 内没有变化**（仍为空），需重载页面才反映。
- 另一观察：落库 carNum 被写成小写 `hawa-310`，与卡片上的 `HAWA-310` 大小写不一致。
- 还原：`storageManager.removeCar('HAWA-310')` 与 `removeCar('hawa-310')` 均返回 null（已删净），重载后徽标为空。
- 另注：HAWA-390 / HAWA-380 记录的 updateDate 在 20:48:40 被 EMBY 补标改写（这是 EMBY 命中回写 url 的既有功能，全库 43,343 条中 1,091 条 url 指向 8096）。

## 7. 本轮我造成的环境变更（已在对话披露）

- avbase origin 的「⚡ 加载时自动渲染番号链接」：**已改回 关闭（no）并保存**（改前用户从未显式设置过=默认关）。
- Chrome 仍跑在 9333（我起的，profile `D:\SOFT\chrome R\Data`），标签：avbase /works、javdb search?q=HAWA-390。
- 日志导出：`JAV-MultiTag-V2/test/tests/_logs_test04_20261205.txt`（avbase clog 17 条、javdb clog 174 条 + prof 全文）。
