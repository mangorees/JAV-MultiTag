# capture_window.ps1 —— 真机 UI 取证用「窗口截图」助手（UI 评估师 t34 预备）
#
# 用途：对既有窗口句柄做 DPI 感知截图，替代已失效的 cua screenshot（WINDOW_CHANGED）。
# 用法：
#   & .\capture_window.ps1 -Hwnd 199860 -Out "$env:TEMP\jv.png"              # 整窗（后台 PrintWindow，不抢焦点）
#   & .\capture_window.ps1 -Hwnd 199860 -Out "$env:TEMP\jv.png" -Crop '840,740,1100,600'
#   & .\capture_window.ps1 -Hwnd 199860 -Out "$env:TEMP\jv.png" -Screen        # 屏幕抓取（需窗口可见/前台）
#
# 口径：
#  - 脚本内先 SetProcessDpiAwarenessContext(-4)，故 GetWindowRect 返回**物理像素**（如 2586x1546 = 192% 缩放下的 2560x1520 逻辑 + 边框）。
#  - Crop 参数 = 物理像素坐标，原点是 DPI 感知后的窗口左上角（实测 L/T=-13,-13，含边框偏移）；
#    若要按 cua AX 树的设备像素坐标裁剪，需加回 (13,13) 偏移。
#  - 默认 PrintWindow(hwnd, hdc, 2)＝后台抓取，不激活窗口、不抢焦点（实测 Chrome/360 均可出图）；
#    -Screen 走 CopyFromScreen，需窗口未被遮挡且可见。
#  - 退出码：成功 0 并打印 MODE/SRC/OUT/PATH/BYTES；句柄失效时抛错并 exit 1。
#  - 硬超时 $TimeoutSec（默认 60s）后 exit 2。
#
# 已知限制（本轮实测）：
#  - 该 Chrome（portable 148.0.7778.168）目录内无 inspector*.dll → DevTools 前端被裁掉，F12 无窗口生成；
#    无 --remote-debugging-port → 无 CDP 端口；注册表亦无 DevToolsAvailability 策略。
#    ⇒ 真机精确 CSS 几何（getBoundingClientRect / computed style）目前无 JS 执行通道，见 309 号与组长派单口径。
#
# 纪律：只读抓屏，不写站点、不改用户数据；输出默认落 TEMP，取证后再裁剪归档到 test/artifacts/v370/。
param(
  [int]$Hwnd = 199860,
  [string]$Out = "$env:TEMP\jv_win.png",
  [string]$Crop = "",
  [switch]$Screen,
  [int]$TimeoutSec = 60
)

$ErrorActionPreference = "Stop"
$sw = [System.Diagnostics.Stopwatch]::StartNew()

Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class JvCap {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
}
"@
$null = [JvCap]::SetProcessDpiAwarenessContext([IntPtr](-4))

$h = [IntPtr]$Hwnd
$r = New-Object JvCap+RECT
if (-not [JvCap]::GetWindowRect($h, [ref]$r)) { throw "GetWindowRect failed: $Hwnd" }
$sw2 = $r.R - $r.L
$sh2 = $r.B - $r.T
if ($sw2 -le 0 -or $sh2 -le 0) { throw "bad rect $sw2 x $sh2" }

$bmp = New-Object System.Drawing.Bitmap($sw2, $sh2)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Black)
if ($Screen) {
  $g.CopyFromScreen($r.L, $r.T, 0, 0, (New-Object System.Drawing.Size($sw2, $sh2)))
  $mode = "CopyFromScreen"
} else {
  $hdc = $g.GetHdc()
  $ok = [JvCap]::PrintWindow($h, $hdc, 2)
  $g.ReleaseHdc($hdc)
  $mode = "PrintWindow(ok=$ok)"
}
$g.Dispose()

if ($Crop -ne "") {
  $p = $Crop.Split(",")
  $cx = [int]$p[0]; $cy = [int]$p[1]; $cw = [int]$p[2]; $ch = [int]$p[3]
  if ($cx + $cw -gt $sw2) { $cw = $sw2 - $cx }
  if ($cy + $ch -gt $sh2) { $ch = $sh2 - $cy }
  if ($cw -le 0 -or $ch -le 0) { throw "bad crop $cw x $ch" }
  $dst = New-Object System.Drawing.Bitmap($cw, $ch)
  $g2 = [System.Drawing.Graphics]::FromImage($dst)
  $g2.DrawImage($bmp, (New-Object System.Drawing.Rectangle(0,0,$cw,$ch)), (New-Object System.Drawing.Rectangle($cx,$cy,$cw,$ch)), [System.Drawing.GraphicsUnit]::Pixel)
  $g2.Dispose(); $bmp.Dispose(); $bmp = $dst
}

$dir = Split-Path -Parent $Out
if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$bw = $bmp.Width; $bh = $bmp.Height
$bmp.Dispose()
if ($sw.Elapsed.TotalSeconds -gt $TimeoutSec) { Write-Output "TIMEOUT after $($sw.Elapsed.TotalSeconds)s"; exit 2 }
Write-Output ("MODE=$mode SRC=${sw2}x${sh2} OUT=${bw}x${bh} WINL=$($r.L) WINT=$($r.T) PATH=$Out BYTES=" + (Get-Item $Out).Length)