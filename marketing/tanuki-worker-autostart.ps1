# Tự bật worker video Tanuki (kèm watchdog --supervise) mỗi lần Long đăng nhập Windows.
# CHƯA ĐƯỢC CÀI SẴN — chỉ chạy khi Long đồng ý (thay đổi Task Scheduler trên máy Long).
#
#   Cài:  powershell -ExecutionPolicy Bypass -File marketing\tanuki-worker-autostart.ps1
#   Gỡ:   powershell -ExecutionPolicy Bypass -File marketing\tanuki-worker-autostart.ps1 -Remove
#   Xem:  Get-ScheduledTask -TaskName "BDS Tanuki worker" | Get-ScheduledTaskInfo
#
# Watchdog (--supervise) tự chạy lại worker khi worker thoát / treo (file ~/.bds-tools/tanuki-worker.alive
# quá 5 phút không cập nhật); Task Scheduler bật lại chính watchdog nếu nó dừng (tối đa 999 lần, cách 1 phút).
# Nhật ký: %USERPROFILE%\.bds-tools\tanuki-worker.log
param([switch]$Remove)

$TaskName = "BDS Tanuki worker"
if ($Remove) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  Write-Output "Đã gỡ tác vụ '$TaskName'."
  return
}

$Root = Split-Path -Parent $PSScriptRoot
$Worker = Join-Path $Root "marketing\tanuki_worker.py"
$Python = (Get-Command python -ErrorAction Stop).Source
# pythonw = chạy nền không mở cửa sổ (cùng thư mục với python.exe)
$PythonW = Join-Path (Split-Path $Python) "pythonw.exe"
if (-not (Test-Path $PythonW)) { $PythonW = $Python }

$Action = New-ScheduledTaskAction -Execute $PythonW -Argument "`"$Worker`" --supervise" -WorkingDirectory $Root
$Trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings `
  -Description "BDS Tools: worker dựng video Tanuki (ext_jobs tanuki-render) + watchdog tự chạy lại khi sập / treo" -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName
Write-Output "Đã cài và bật '$TaskName' ($PythonW `"$Worker`" --supervise). Nhật ký: $env:USERPROFILE\.bds-tools\tanuki-worker.log"
