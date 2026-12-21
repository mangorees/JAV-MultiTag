# t1 · C-U8 / R-2 读图能力实测记录

- 时间：2026-12-20 03:14–03:16（Asia/Shanghai）
- 被测成员：M2-验证115与UI（本会话角色：验证工程师 115/UI 线）
- 判据（354 号 §6 R-2、R-9；290 C-U8）：组长施工前实测被派成员图像输入能力，**成功返回图像记录为准**，指派有图像能力成员执行 C-U1 目视并出具绑定截图路径+结论人的结论。R-9 列举 `getScreenshot` / `read_image` 两类成功返回图像记录。

## 实测过程与结果（如实登记，均为失败）

1. `read_image` 工具读取既有改前场景截图 `JAV-MultiTag-V2/test/artifacts/v361/realmachine/javday_list_1282.png`
   - 返回错误原文：`Error: cannot read "D:\Software development\Tampermonkey Userscript\JAV-MultiTag-V2\test\artifacts\v361\realmachine\javday_list_1282.png" as an image: model "hy4flash-free" does not declare image input; switch to an image-capable model to read images`
   - 结论：当前模型 `hy4flash-free` **未声明图像输入能力**，无法返回图像记录。
2. cua `getCapabilities()`（已加载 computer-use 技能后调用）：
   - `platform=windows`、`permissions.accessibility=true`、`screenRecording=true`、`sessionLocked=false`、`methods` 含 `screenshot`，但 `browser=false`。
   - 说明：cua 层具备截图 API，但“截图成功”仍需对返回图像做目视判读才等于 C-U8 通过。
3. cua `getApp` 以取得窗口做 `getScreenshot`：
   - `cua.getApp('C:\\Windows\\explorer.exe')` → `APP_APPROVAL_UNAVAILABLE: Application approval is unavailable in delegated tasks; use send_message to ask the root agent to approve Windows 资源管理器 for this session, then retry`
   - `cua.getApp('D:\\SOFT\\deepseek harness\\DeepSeek Harness.exe')` → 同类 `APP_APPROVAL_UNAVAILABLE: Application approval is unavailable in delegated tasks; use send_message to ask the root agent to approve DeepSeek Harness for this session, then retry`
   - `getState()` 可见 5 个运行中 app（360ChromeX / explorer / chrome / DeepSeek Harness / ApplicationFrameHost），但委托子任务不允许取得 app 授权 ⇒ 无法调用窗口级 `getScreenshot`。

## 判定（诚实）

- **C-U8 未通过**：本成员在当前模型与委托权限下，两类路径（read_image、cua getScreenshot）均无法取得“成功返回图像记录”。
- 依据 290 C-U8 / 354 R-2：**本成员不得担任 C-U1 目视结论人**；不得写出「目视已确认」或任何基于图像的改动结论。
- 建议（供组长裁定）：①改派具备图像输入能力的成员执行 C-U1 目视；或②由根代理为本会话批准一个 cua app 并切换到图像能力模型后重测；或③按 C-U2「截图通道不可用时只做撤销回退/最小必要整理，禁止盲改」处理 UI 改动。
- 本记录只陈述能力实测失败事实，不作任何截图内容的目视结论。
