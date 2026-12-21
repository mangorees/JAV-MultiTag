# 上游参考项目归档

> 本目录归档「与本项目同类」的上游参考实现，供功能适配讨论与源码级复用时查证。
> 归档日期：2026-12-15；方式：`git clone --depth 1`（浅克隆，仅 HEAD，不含历史）。
> **许可证硬约束**：本项目 `JAV-MultiTag` 为 MIT。下表中 MIT 项目可源码级移植（保留版权头与 `LICENSE`）；无许可证项目**默认不可复制代码**；GPL/AGPL 项目**不得并入本项目**。

| 目录 | 仓库 | 版本 | 许可证 | HEAD | 定位 |
|---|---|---|---|---|---|
| `Teamper-JHS/` | https://github.com/Teamper/JHS | 7.0.0 | MIT | `bb8bb61` / 2026-12-08 | 上游主线，工程与功能双领先 |
| `fireinrain-JHS-enhance/` | https://github.com/fireinrain/JHS-enhance | 3.3.19 | MIT | `93805c4` / 2026-11-30 | 与本项目功能最接近的重构分支 |
| `zerobiubiu-monkey-jhs-disassemble/` | https://github.com/zerobiubiu/monkey-jhs-disassemble | 2.19.2 | MIT | `961615e` / 2026-12-14 | JavDB Power Tools，工程治理与跨站同步最强 |
| `dmdx-cc-javbuddy/` | https://github.com/dmdx-cc/javbuddy | 3.0.2（README） | **无 LICENSE** | `68dcd2e` / 2026-12-11 | JAV全能助手，闭源式扩展，仅产品参照 |
| `bolin-dev-jav-pack-script/` | https://github.com/bolin-dev/jav-pack-script | 0.0.2（各脚本） | GPL-3.0-only | `b546e18` / 2026-08-01 | 单功能小脚本合集，仅思路参照 |
| `JavdBviewed-JavdBviewed/` | https://github.com/JavdBviewed/JavdBviewed | 2.1.6 | AGPL-3.0-only | `f3f1333` / 2026-12-10 | 独立扩展（非 JHS 衍生），产品面最广 |

## 归档纪律

1. **不复制源码正文进文档**：各项目笔记只做事实摘录、路径定位与结论，不粘贴大段代码（`AGENTS.md` §6；GPL/AGPL 项目尤其禁止）。
2. **不修改上游仓库内容**：本目录是只读参考，`git` 状态保持 clone 后原样；不 `commit`、不改分支。
3. **引用须给路径**：讨论某功能时写清「`Teamper-JHS/src/features/...`」这类相对路径，便于复核。
4. **复用前先核许可证**：见上表；如需移植 MIT 代码，须在交付记录里写明来源仓库 + 文件路径 + 版权头保留方式。
5. **更新方式**：需要跟踪新版本时重新 `git clone --depth 1` 覆盖对应目录，并在对应 `_归档笔记.md` 记「同步日期 + HEAD」。

## 子笔记

- [Teamper-JHS 归档笔记](Teamper-JHS/_归档笔记.md)
- [fireinrain-JHS-enhance 归档笔记](fireinrain-JHS-enhance/_归档笔记.md)
- [zerobiubiu-monkey-jhs-disassemble 归档笔记](zerobiubiu-monkey-jhs-disassemble/_归档笔记.md)
- [dmdx-cc-javbuddy 归档笔记](dmdx-cc-javbuddy/_归档笔记.md)
- [bolin-dev-jav-pack-script 归档笔记](bolin-dev-jav-pack-script/_归档笔记.md)
- [JavdBviewed-JavdBviewed 归档笔记](JavdBviewed-JavdBviewed/_归档笔记.md)

## 与本项目的关系

- 上游对标结论与功能缺口台账：`JAV-MultiTag-V2/notes/V3.7.0/241-V3.7.0-组长-上游对标与功能缺口判断.md`
- 本项目正式版基线：`3.6.0`（`JAV-MultiTag-V2/src/JAV-MultiTag-V2.user.js`）
- 本项目测试线基线：`3.7.0-test.1`（`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`）

## 入库状态（已裁定：暂不跟踪）

本目录合计约 **94 MB**、含 6 个嵌套 `.git`（浅克隆）。当前在 `git status` 中为**未跟踪**（`??`），根 `.gitignore` 未覆盖（现有规则只忽略 `_参考资料/*凭据*`）。

**用户裁定（2026-12-15 m00487）**：「暂时不做跟踪，后续发布正式版的时候再单独交代进行跟踪。」

据此本批**不做任何 git 跟踪动作**：

- 不 `git add` 本目录；
- **不改根 `.gitignore`**（根级文件不属本脚本目录写入范围，且「暂不跟踪」不等于「加忽略规则」——保持现状即可）；
- 目录以未跟踪状态留在工作区，供后续小组讨论时直接查阅；
- 发布正式版时如需跟踪，由用户单独交代，届时按新指令处理（建议优先「去掉各仓库 `.git` 后入库」以控制体积与嵌套仓库风险）。

