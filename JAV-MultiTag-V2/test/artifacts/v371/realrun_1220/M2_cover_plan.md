# M2 剩余站点逐站一次取证计划（12:43 拟，13:45 前落地）

- 纪律：217 §5.3（先读已核）+ AGENTS §9 C-6；只读、单站单次导航、失败即停、复用 session pryi 的 agent tab（tab_id 1483835041）、不裸 fetch、不 emulate/resize、浏览器保持最大化且结束不 close。
- 视口：每次 evaluate 前断言 innerWidth/innerHeight/dpr，真实窗口 OS 最大化已核（showCmd=3）；CDP inner 如实落盘，不用 1600/1422 冒充视口档位。
- 已取站点不再导航：javdb 详情、javbus 详情（均一次）；javbus 当前页后续只读滚动/整页截图已完成，不再回访。
- 剩余 16 host（每站一次、无重试）：sukebei、fc2dbNet（fc2db.net）、javday（javday.tv）、jav321、javranking、fd2ppv、avbase、onejav、fc2cmadb、javlibrary.com、jinjier.art、manko.fun、sehuatang.net、u3c3.com、u9a9.com，及主域 115 轻量核对所需站点（若与清单重复不重复计）。
- 每站单页只取四列：① 新选择器命中 y/n（svg.jv-svg-115 / [data-jv-115] / __jv115ItemMap / .jv-state-icon / svg.jv-svg / [data-jv-emby] / __jvEmbyItemMap）；② 站点 CSS 覆盖（命中元素 computed color/display/position/z-index 与 !important 冲突）；③ 注入位置 rect（命中图标/容器的 getBoundingClientRect）；④ 结论（污染/无污染/不可判）。
- 场景标注：所取页面按实际页面类型标列表/详情/造链；一页一图，不重复同页；跨站不强行凑三场景。
- 收尾：不执行 bsk close（组长 12:32 令 5：浏览器保持打开且最大化）；在报告记录 bsk browsers 当前实例与 session 状态，不制造关闭凭据。
- 失败处理：任一站点非预期响应（captcha/login-wall/404/限流/异常）立即停止剩余站点，已得数据落盘并上报 captain，不重试、不换参数。
