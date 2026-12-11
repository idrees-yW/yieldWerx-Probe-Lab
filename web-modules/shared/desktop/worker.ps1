# One long-lived PowerShell for the desktop driver (QA owner 2026-12-08: template creation must take far less time).
# Starting a new powershell.exe for every click, lookup and field cost 1-2 s each (about 30 per template). This worker
# runs the same scripts of this folder in one session instead:
#   <dir>\<n>.cmd   one command line, e.g. & '.\uia-rect.ps1' -name 'Execute'   (written by the driver)
#   <dir>\<n>.out   its text output (stdout + errors), written first
#   <dir>\<n>.done  written last: "ok" or "error"
# It only runs commands that call a script of this folder, and stops when <dir>\quit exists or its parent is gone.
param([string]$dir, [int]$parentPid = 0)
Set-Location $PSScriptRoot
$ErrorActionPreference = 'Continue'
while ($true) {
  if (Test-Path (Join-Path $dir 'quit')) { break }
  if ($parentPid -and -not (Get-Process -Id $parentPid -ErrorAction SilentlyContinue)) { break }
  $cmds = Get-ChildItem -Path $dir -Filter '*.cmd' -ErrorAction SilentlyContinue | Sort-Object { [int]$_.BaseName }
  if (-not $cmds) { Start-Sleep -Milliseconds 15; continue }
  foreach ($c in $cmds) {
    $line = Get-Content -Raw -LiteralPath $c.FullName
    Remove-Item -LiteralPath $c.FullName -Force
    $status = 'ok'
    if ($line -notmatch "^& '\.\\[A-Za-z0-9_-]+\.ps1'") {
      $text = "refused: not a script of this folder: $line"; $status = 'error'
    } else {
      try {
        # same outcome as a separate powershell.exe -File: a throw or a non-zero exit is an error
        $global:LASTEXITCODE = 0
        $text = (Invoke-Expression $line 2>&1 | Out-String)
        if ($global:LASTEXITCODE -ne 0) { $status = 'error' }
      } catch {
        $text = ($_ | Out-String); $status = 'error'
      }
    }
    Set-Content -LiteralPath (Join-Path $dir "$($c.BaseName).out") -Value $text -Encoding UTF8
    Set-Content -LiteralPath (Join-Path $dir "$($c.BaseName).done") -Value $status -Encoding ASCII
  }
}
