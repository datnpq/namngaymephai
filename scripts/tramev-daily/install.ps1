param(
  [string]$At = '05:30',
  [switch]$RunNow
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'TramEVDaily'
$node = (Get-Command node.exe).Source
$npm = (Get-Command npm.cmd).Source
if ([int](& $node -p 'process.versions.node.split(".")[0]') -lt 22) { throw 'Node 22+ required' }
$time = [datetime]::ParseExact($At,'HH:mm',[cultureinfo]::InvariantCulture)
New-Item -ItemType Directory -Path $root -Force | Out-Null
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$entry = Join-Path $root 'scripts\tramev-daily\daily.cjs'
Write-Output ("Host: {0} / {1} / {2}" -f $env:COMPUTERNAME,(Get-CimInstance Win32_ComputerSystem).Model,(Get-TimeZone).Id)
if ((Get-TimeZone).BaseUtcOffset.TotalHours -ne 7) { throw 'Set the Windows time zone to UTC+07 for the Vietnam schedule.' }
$task = 'NNMP-TramEV-Daily'
if ((Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue).State -eq 'Running') { throw 'A scan is already running' }
foreach ($test in @('test.cjs','integration.test.mjs')) {
  & $node (Join-Path $PSScriptRoot $test)
  if ($LASTEXITCODE) { throw "Failed: $test" }
}
foreach ($relative in @('scripts\tramev-daily\daily.cjs','scripts\lib\normalize.mjs','scripts\providers\tramev.mjs','public\data\stations.json')) {
  $dest = Join-Path $root $relative
  New-Item -ItemType Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
  Copy-Item -LiteralPath (Join-Path $repo $relative) -Destination $dest -Force
}
Push-Location $root
try {
  if (!(Test-Path -LiteralPath 'package.json')) {
    '{"name":"tramev-daily","private":true}' | Set-Content -LiteralPath 'package.json' -Encoding Ascii
  }
  & $npm install --ignore-scripts --no-audit --no-fund --save-exact playwright-core@1.56.1
  if ($LASTEXITCODE) { throw 'npm install failed' }
  & $node $entry --test
  if ($LASTEXITCODE) { throw "Check $root\data before scheduling. No task registered by this run." }
  if ($RunNow) {
    & $node $entry
    if ($LASTEXITCODE) { throw "Full scan failed. Inspect $root\data. No new schedule registered." }
    Get-Item -LiteralPath (Join-Path $root 'data\stations.json') | Select-Object FullName,Length,LastWriteTime
  }
  $action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $entry + '"') -WorkingDirectory $root
  $trigger = New-ScheduledTaskTrigger -Daily -At $time
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 3)
  $principal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Local charging map snapshot, no publishing' -Force | Out-Null
  Get-ScheduledTaskInfo -TaskName $task
  Write-Output "Results: $root\data"
} finally { Pop-Location }
