# t6 真机逐站一次取证计划（动手前一次性排完，217 §5.3）

- 操作员：M2-验证115与UI（唯一浏览器操作员）
- 授权：user m00633 授权真机实测，14:00 截止；captain t6 派单
- 被验对象：用户已装插件 3.7.1-test.5（test/src sha 63A4CA2B…888B58）
- 通道：bsk doctor `ok extension connected 1 browser(s) connected`；实例 `33f1b3f4` chrome 148.0.0.0 / ext 0.7.1；复用组长 session `pryi`（仅 about:blank/newtab 两标签），**不起第二个浏览器/新实例**
- 视口：先 `bsk emulate` 设定 1280 档，再 `navigate`；每次 `evaluate` 前断言 `innerWidth/innerHeight` 等于目标档位，不等则本轮纵向结论作废
- 取证纪律（C-6 / 217 §5.3）：只读；`getBoundingClientRect()` 实测几何，不用 CSS 推断；不 `fetch`、不 `GM_xmlhttpRequest`、不导航新页面、不并发、不重放失败请求；每站一次，失败即停上报；不改站点；看设置弹窗只读开→关还原；不实际点击跳转写库

## 逐站一次清单（按序，每站一次取完）

| # | 站点 | 页面/URL | 每站取什么（一次取完） | 复用标签 | 失败即停条件 |
|---|---|---|---|---|---|
| ① | javdb.com | 详情页 `https://javdb.com/v/0exkpb`（旧记录，需确认有效） | 已装脚本版本全局/设置弹窗；评论/相关清单区实际渲染（列表/条数/空态/「评论暂不可用」）；`performance.getEntriesByType('resource')` 只读请求 URL；console 缓冲 jvWarn；App v2 请求/成功/回退；115 命中（__jv115ItemMap 非空、svg.jv-svg-115 数、getBoundingClientRect 宽高/相邻间距、computed color、title）；C-U1 截图 | session `pryi` 单标签 | 非预期响应（登录弹层/限流页/404）即停，记「不可判」 |
| ② | javdb.com | 列表页 `https://javdb.com/` | 115 图标/颜色/点击行为（只读不跳转）、几何实测、C-U1 截图 | 同标签二次导航（列表页与详情页为不同目的，各一次） | 同上 |
| ③ | javbus.com | 详情页 `https://www.javbus.com/`（若能拿到具体番号详情页则用之，否则记不可判） | 评论/相关清单区渲染、C-U5 四列、C-U1 截图 | 同标签一次导航 | 同上 |
| ④ | 其余 C-U5 站 | SITE_ADAPTERS 9 站 + 6 轻量站 | 若直接可达，按 290 C-U5 四列每站一次只读核；不可达/难达标记「不可判/未取」，不换参数重试 | 同标签逐站一次 | 任一站失败即停该站、不重试 |

## 收尾

- `bsk close --session pryi`（若用组长 session）并记 `bsk browsers` 输出；浏览器保持打开（组长 session 不删）。
- 窗口视口/截图原始输出落 `JAV-MultiTag-V2/test/artifacts/v371/realrun_1220/`。
- 报告 `M2_realdevice_report.md` 逐项给实测数字/矩形/请求证据与「通过/不通过/不可判」；C-U1 目视结论由 M5 出，M2 只采集几何数字。
## 12:32 执行补记
- ① javdb 详情一次取完：innerWidth/innerHeight 实测 1600×1125，dpr 1.6（emulate 1280×900 报 applied 但 inner 未变；open --width/height 同）。证据 javdb_detail_all.json / javdb_settings_full.json / javdb_console.json / javdb_network.json / cu1_javdb_detail_actual1600x1125_after.png（PNG 1280×900）。
- ② 下一站 javbus 详情：同标签 navigate 一次；若出现登录/限流/404 即停上报。
- 不换实例、不重载 javdb 配图。

## 12:33 用户令（最大化窗口）现状核查
- `bsk window --help` 只有 resize（Agent Window outer W/H，非被驱动 Chrome 系统窗口），无 maximize/restore。
- `bsk browser --help` 仅 Firefox enhance/status/restore-normal；`bsk session --help` 仅 start/stop/list/request。
- 结论：bsk CLI v0.7.0 无「把被驱动 Chrome 系统窗口最大化」入口；eu 令 2) 所列 bsk 系统窗口入口不存在。
- 已停止 emulate/视口模拟；不再重放。被驱动页 javbus 实测 inner 1422×1000（非最大化，已截图但待裁定）。

## 12:35 用户最大化令执行记录（关键）
- 已 `bsk emulate --session pryi --off --observation <id>` 清除全部 CDP 视口模拟（cleared=true，证据 emulate_off_result.json）。此前 javbus inner 1422×1000 dpr0.9 是模拟残留；javdb 1600×1125 dpr1.6 亦为模拟/非真实窗口。全部非最大化旧数据标「模拟视口，待重取」。
- 清除后真实：inner 723×703、dpr1.8、outer 1280×760、screen 1280×800，工作区 1280×760（System.Windows.Forms.Screen 实测主屏 bounds 1280×800/working 1280×760）。
- 用户令要求「最大化窗口下取证」。主屏 1280×800，最大化可达的 outer 即 1280×760（工作区），将请组长裁定用 `bsk window resize --session pryi --width 1280 --height 760` 置为屏幕工作区最大（等价于系统最大化），之后以真实 inner 取证。
