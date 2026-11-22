# ⚠️ javbus-real/ 目录说明 —— 本目录所有 HTML 均不可用作 fixture

> 登记人：rule-eng（t79，2026-11-22） ｜ 来源：t75 抓取任务

## 结论先行

**本目录下三个 HTML 全部是同一个 `driver-verify` 拦截页的三份副本，不是列表页 / 详情页，不可用作选择器 fixture，也不可作为任何「选择器命中/未命中」的证据。**

- `javbus-home.html`（约 21771 B）
- `javbus-home-post.html`（约 23198 B，POST 成年确认后）
- `javbus-home-jar.html`（约 23573 B，带 age=verified cookie jar 回访后）

## 为什么不可用

这三个 URL（`https://www.javbus.com/`、`/doc/driver-verify` POST、带 jar 回访）返回的都是同一张验证页：`<title>Age Verification JavBus</title>`，**全页无 `.masonry` / `.movie-box` / `.item` / `.photo-info` / `.item-tag` 等任何卡片结构**。

该拦截**不是年龄门/cookie 门**，而是 **8 道中国机动车驾驶证考试题的机器人验证**（路径 `/doc/driver-verify`，入参 `name="userAnswers[N]"`，提交按钮 `value="question"`）。带 `Cookie: age=verified; existmag=all` 直连仍返回同一张页（200 / 23642 B）——站点主动拒绝非人类访问，本项目不绕过（详见 `JAV-MultiTag/notes/V0.01/090-…md` §9.2）。

## 危险点（为什么必须标注）

自造/误留的假素材混进素材目录，**比没抓到更危险**：以后若有人拿本目录的 HTML 当 fixture，跑出来「`.masonry` 0 命中 / `.item` 0 命中」，会得出「选择器全错」的**假结论**，进而诱导错误的 src 改动。真实情况是选择器尚未在真机验证，而非选择器错误。

## 正确用法

- 需要 javbus 选择器证据时：**不得引用本目录**，应标注「未获取（驾考机器人验证拦截），待 Phase 2 可注入浏览器时补实机」。
- 本目录仅作为「javbus 拦截机制」的取证留档保留，供复现拦截现象与说明未获取原因。
- `_headers.txt` 为 Set-Cookie 响应头证据，同样不含页面内容。
