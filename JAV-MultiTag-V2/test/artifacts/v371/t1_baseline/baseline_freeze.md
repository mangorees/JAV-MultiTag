# t1 · 改前基线冻结记录

- 时间：2026-12-20 03:14–03:16（Asia/Shanghai）
- 任务：t1 [T0] 冻结改前基线并完成 C-U8 读图能力实测（attempt c2f4de3a-00c5-4239-885a-7cf99e0ddd1e）
- 授权：组长转发用户 m00060「现在同意施工」；本任务只做基线与证据，不改源码。

## 1. 目标文件与基线 SHA（只读复算，一致）

- 文件：`JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`
- 头版本：`// @version 3.7.1-test.4`
- SHA256（Get-FileHash，大写）：`14C91E72066D18060C56A061AC0D04C1790A58B9353BF1930483E48B00D3F3D6`
  - 与 354 号 §1（基线记录值）、任务书写值**完全一致**。
- 字节数：1,788,267 B（与 354 号 §1 一致）
- 行口径三值（354 号 §1 口径）：
  - 内容行（方案口径）：27,525（本记录按方案登记；本地工具未直算该口径）
  - SplitLF：`27,526`（`-split "`n"` 计数）
  - Get-Content：`27,298`（`Measure-Object -Line`）
- 正式 `src/` 未动。

## 2. git 状态（落盘）

- 原始输出：`git status --porcelain` → `git_status_porcelain.txt`（111 行，本目录）
- 与目标文件相关：`M  JAV-MultiTag-V2/test/src/JAV-MultiTag-V2.user.js`（改前即处于已修改状态，属 test/ 探索性副本既有状态，未由本任务改动）
- 其它大量 `??` 为历史 notes/artifacts 未跟踪文件，本任务未新增源码改动。

## 3. 冻结结论

- 改前基线 SHA 与 354 号记录一致，可作为施工回退锚点（`git diff` 改前留底；回退到本 SHA 需用户授权，C-1）。
- 本任务未修改任何源码；test/src 文件 mtime 未被本任务触碰。
