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
$entry = Join-Path $root 'daily.cjs'
$source = Join-Path $PSScriptRoot 'daily.cjs'
if ($entry -ne $source) { Copy-Item -LiteralPath $source -Destination $entry -Force }
Push-Location $root
try {
  if (!(Test-Path -LiteralPath 'package.json')) {
    '{"name":"tramev-daily","private":true}' | Set-Content -LiteralPath 'package.json' -Encoding Ascii
  }
  & $npm install --ignore-scripts --no-audit --no-fund --save-exact playwright-core@1.56.1
  if ($LASTEXITCODE) { throw 'npm install failed' }
  & $node $entry --test
  if ($LASTEXITCODE) { throw "Check $root\data before scheduling. No task registered by this run." }
  $action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $entry + '"') -WorkingDirectory $root
  $trigger = New-ScheduledTaskTrigger -Daily -At $time
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 3)
  $principal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  $task = 'NNMP-TramEV-Daily'
  Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Local charging map snapshot, no publishing' -Force | Out-Null
  if ($RunNow) { Start-ScheduledTask -TaskName $task }
  Get-ScheduledTaskInfo -TaskName $task
  Write-Output "Results: $root\data"
} finally { Pop-Location }
