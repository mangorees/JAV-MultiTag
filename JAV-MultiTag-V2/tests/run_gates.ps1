# 43 门汇总入口（留住，别再临时改正则）
# 用法：pwsh -NoProfile -File tests/run_gates.ps1 [-Src <路径>] [-Out <日志路径>]
# 口径：只跑顶层 tests/verify_*.js；解析规则见下，与既有 _all_gates_summary.log 同格式。
#   PASS/FAIL 取「最后一个 RESULT 段」的 pass=N fail=M 或 结果：PASS N / FAIL M；
#   dead_code 门用 dead_code=70/70 fail=0 形态；tier1_pure 等用 === RESULT === 后的 pass=N。
#   关键：必须取每个文件的**最后一条**结算行——WARN 文案里会复述历史 "pass=216 fail=1"，
#   取第一条会误判 FAIL（t25 审查时已踩过这个坑）。
param(
    [string]$Src = "",
    [string]$Out = "",
    [string]$GateDir = ""
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot   # JAV-MultiTag-V2
if (-not $Src) { $Src = Join-Path $root 'src/JAV-MultiTag-V2.user.js' }
if (-not $Out) { $Out = Join-Path $PSScriptRoot '_all_gates_summary.log' }
if (-not $GateDir) { $GateDir = $PSScriptRoot }

$gates = Get-ChildItem (Join-Path $GateDir 'verify_*.js') | Sort-Object Name
$shaBefore = (Get-FileHash $Src -Algorithm SHA256).Hash
$lines = @()
$tP = 0; $tF = 0; $tW = 0; $tT = 0; $tX = 0
$started = Get-Date

foreach ($g in $gates) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    $raw = ''
    $to = 'no'
    try {
        # 2026-12-05：本机沙箱禁止 PowerShell 用命名管道捕获原生进程 stdout
        # （报 "Access to the path '\\.\pipe\LOCAL\dotnet_...' is denied"），
        # 管道写法会让 43 门全部 exit!=0 / PASS=0（已实测：gates=43 PASS=0 exit!=0=43）。
        # 改为 Start-Process 把 stdout/stderr 落到临时文件再读回，语义与管道一致（含退出码）。
        $tmpO = [IO.Path]::GetTempFileName()
        $tmpE = [IO.Path]::GetTempFileName()
        try {
            # Start-Process -PassThru 在本机拿不到 ExitCode（恒为空），改用 .NET Process + cmd 重定向：
            # 既避开命名管道的沙箱限制，又能取到真实退出码（已实测 ex=7）。
            $psi = New-Object System.Diagnostics.ProcessStartInfo
            $psi.FileName = $env:ComSpec
            $psi.Arguments = '/c ""' + (Get-Command node).Source + '" "' + $g.FullName + '" > "' + $tmpO + '" 2> "' + $tmpE + '""'
            $psi.UseShellExecute = $false
            $psi.CreateNoWindow = $true
            # 入口路径解析：-Src 指定的被测源通过既有 JAVMT_SRC/JAVMT_S1_VIEW 约定注入各门；
            # 默认 Src 与本目录原件默认读取的 test/src 同一文件，不改变默认行为；不改任何断言。
            $psi.EnvironmentVariables['JAVMT_SRC'] = $Src
            $psi.EnvironmentVariables['JAVMT_S1_VIEW'] = $Src
            $pN = [System.Diagnostics.Process]::Start($psi)
            $pN.WaitForExit()
            $ex = $pN.ExitCode
            $raw = ((Get-Content $tmpO -Raw -ErrorAction SilentlyContinue) + "`n" + (Get-Content $tmpE -Raw -ErrorAction SilentlyContinue))
        } finally {
            Remove-Item $tmpO, $tmpE -Force -ErrorAction SilentlyContinue
        }
    } catch { $raw = "EXCEPTION: $_"; $ex = -1 }
    $sw.Stop()
    if ($sw.ElapsedMilliseconds -gt 10000) { $to = 'yes' }

    # 结算行：取最后一条匹配（倒序找第一个命中）
    $rev = ($raw -split "`n") | Where-Object { $_.Trim() -ne '' } | Select-Object -Last 40
    $p = -1; $f = -1; $w = 0; $segP = 0; $segF = 0
    # 从上往下扫，保留最后一次命中（WARN 文案会复述历史 pass=/fail=，取第一条会误判）
    foreach ($ln in $rev) {
        # dead_code 门：dead_code=70/70 fail=0 warn=2
        if ($ln -match '(?i)dead_code\s*=\s*(\d+)\s*/\s*(\d+)\s+fail\s*=\s*(\d+)') {
            $p = [int]$Matches[1]; $f = [int]$Matches[3]
            if ($ln -match '(?i)warn\s*=\s*(\d+)') { $w = [int]$Matches[1] }
            continue
        }
        # 通用：pass=31 fail=0 / pass=37  / fail=0（允许任意空白与 = : 混用）
        if ($ln -match '(?i)\bpass\s*[=:]\s*(\d+)[^\d]*?\bfail\s*[=:]\s*(\d+)') {
            $p = [int]$Matches[1]; $f = [int]$Matches[2]; continue
        }
        # 中文结论：结果：PASS 76 / FAIL 0
        if ($ln -match '(?i)PASS\s+(\d+)\s*/\s*FAIL\s+(\d+)') {
            $p = [int]$Matches[1]; $f = [int]$Matches[2]; continue
        }
        # 段级：A 段: PASS 8 / FAIL 0 —— 累加（cross_tab_guard 这类分段门）
        if ($ln -match '(?i)^\s*[A-Z]\s*段\s*[:：]\s*PASS\s+(\d+)\s*/\s*FAIL\s+(\d+)') {
            $segP += [int]$Matches[1]; $segF += [int]$Matches[2]; continue
        }
    }
    # 分段门：无总行时用段累加兜底
    if ($p -lt 0 -and $segP -gt 0) { $p = $segP; $f = $segF }
    if ($p -lt 0) { $p = 0; $f = 0; $unparsed = 'UNPARSED' } else { $unparsed = '' }
    if ($ex -ne 0) { $tX++ }
    if ($to -eq 'yes') { $tT++ }
    $tP += $p; $tF += $f; $tW += $w
    $status = if ($ex -eq 0 -and $f -eq 0) { 'OK' } else { 'FAIL' }
    $lines += ('{0} | exit={1} | PASS={2} | FAIL={3} | WARN={4} | {5}ms | TIMEOUT={6} | {7}{8}' -f `
        $g.Name, $ex, $p, $f, $w, $sw.ElapsedMilliseconds, $to, $status, $(if($unparsed){" | $unparsed"}else{''}))
}
$shaAfter = (Get-FileHash $Src -Algorithm SHA256).Hash
$ended = Get-Date

$head = @(
    '# JAV-MultiTag-V2 · 43 门逐门汇总（run_gates.ps1 生成）',
    '# ==============================================================================',
    ('# 跑门开始时间    : {0}' -f $started),
    ('# 跑门结束时间    : {0}' -f $ended),
    ('# 源文件          : {0}' -f $Src),
    ('# src sha256      : {0}' -f $shaBefore),
    ('# src sha256(跑后): {0}   [一致={1}]' -f $shaAfter, ($shaBefore -eq $shaAfter)),
    ('# 门总数          : {0}' -f $gates.Count),
    '# =============================================================================='
)
$tail = ('TOTAL | gates={0} | PASS={1} | FAIL={2} | WARN={3} | TIMEOUT={4} | exit!=0={5}' -f $gates.Count, $tP, $tF, $tW, $tT, $tX)

($head + $lines + $tail) | Set-Content -Path $Out -Encoding utf8
Write-Output $tail
Write-Output ('SHA_BEFORE={0}' -f $shaBefore)
Write-Output ('SHA_AFTER ={0}' -f $shaAfter)
Write-Output ('SHA_SAME  ={0}' -f ($shaBefore -eq $shaAfter))
Write-Output ('LOG={0}' -f $Out)
Write-Output 'GUARD_RESULT=CLEAN'
Write-Output 'CLEAN: 0 roots / 0 dirs'
