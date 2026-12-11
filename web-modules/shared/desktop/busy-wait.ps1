# Wait until the yieldWerx UI thread has finished a report Execute: poll the main window with WM_NULL through
# SendMessageTimeout (no input is sent; a busy UI thread simply does not answer within the timeout) and, while the app
# shows the wait cursor or an owned progress window, keep waiting. Returns after -idleChecks consecutive idle answers.
#   -minMs: never return earlier (the Execute click may not have started the work yet); -maxMs: give up (prints 'timeout').
#   -doneName: also require an element of that name to exist (e.g. 'Close Report', which a report view shows only once
#             Execute has produced it; 2026-11-25 trace: Data Extraction's UI thread never blocks, so idleness alone
#             proves nothing). A main window kept disabled for -modalChecks polls (an app message box) also ends the wait.
param([int]$minMs = 3000, [int]$maxMs = 900000, [int]$idleChecks = 4, [int]$intervalMs = 1000, [string]$doneName = '', [int]$modalChecks = 10, [switch]$trace)
. "$PSScriptRoot\uia-lib.ps1"
if (-not ('YwBusy' -as [type])) { Add-Type 'using System; using System.Runtime.InteropServices; public static class YwBusy { [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r); [StructLayout(LayoutKind.Sequential)] public struct CI { public int cb; public int flags; public IntPtr h; public int x; public int y; } [DllImport("user32.dll")] public static extern bool GetCursorInfo(ref CI c); [DllImport("user32.dll")] public static extern IntPtr LoadCursor(IntPtr i, int id); [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h); }' }
$h = [IntPtr](Get-YwWindow).Current.NativeWindowHandle
$wait = [YwBusy]::LoadCursor([IntPtr]::Zero, 32514); $appStart = [YwBusy]::LoadCursor([IntPtr]::Zero, 32650)
$sw = [Diagnostics.Stopwatch]::StartNew(); $idle = 0; $busySeen = $false; $disabledRun = 0
$dc = if ($doneName) { New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $doneName) } else { $null }
while ($sw.ElapsedMilliseconds -lt $maxMs) {
  $r = [IntPtr]::Zero
  $ok = [YwBusy]::SendMessageTimeout($h, 0, [IntPtr]::Zero, [IntPtr]::Zero, 2, 500, [ref]$r) -ne [IntPtr]::Zero  # SMTO_ABORTIFHUNG
  $ci = New-Object YwBusy+CI; $ci.cb = [Runtime.InteropServices.Marshal]::SizeOf($ci); [void][YwBusy]::GetCursorInfo([ref]$ci)
  $cursorBusy = $ci.h -eq $wait -or $ci.h -eq $appStart
  $enabled = [YwBusy]::IsWindowEnabled($h)
  if ($enabled) { $disabledRun = 0 } else { $disabledRun++ }
  if ($disabledRun -ge $modalChecks -and $sw.ElapsedMilliseconds -ge $minMs) { "modal after $($sw.ElapsedMilliseconds) ms (main window disabled: a dialog is open)"; exit 0 }
  $found = $true
  if ($dc -and $ok -and $enabled) { $found = $null -ne (Get-YwWindow).FindFirst($TS::Descendants, $dc) }
  $busy = (-not $ok) -or $cursorBusy -or (-not $enabled) -or (-not $found)
  if ($busy) { $busySeen = $true; $idle = 0 } else { $idle++ }
  if ($trace) { "{0,7} responsive={1} waitCursor={2} enabled={3} done={4}" -f $sw.ElapsedMilliseconds, $ok, $cursorBusy, $enabled, $found }
  if ($idle -ge $idleChecks -and $sw.ElapsedMilliseconds -ge $minMs) { "idle after $($sw.ElapsedMilliseconds) ms (busy seen: $busySeen)"; exit 0 }
  Start-Sleep -Milliseconds $intervalMs
}
"timeout after $($sw.ElapsedMilliseconds) ms"
