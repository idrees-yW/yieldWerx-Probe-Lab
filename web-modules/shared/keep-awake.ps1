# Keeps the system and display awake (prevents idle sleep / idle lock) until this process is stopped.
Add-Type -Namespace W -Name P -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
$pidFile = Join-Path $PSScriptRoot 'keep-awake.pid'; Set-Content $pidFile $PID
# ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
while ($true) { [void][W.P]::SetThreadExecutionState([uint32]'0x80000003'); Start-Sleep -Seconds 50 }
