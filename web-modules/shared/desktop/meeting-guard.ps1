# Meeting guard (QA owner 2026-12-04): while a Teams meeting / call window is visible on the MAIN screen, every
# running regression is paused (its whole process tree - node, Playwright, the test browser, desktop helpers - is
# suspended), and resumed automatically when the meeting window is gone or leaves the main screen.
# The yieldWerx desktop app and the yieldWerx services are never suspended; nothing is clicked or typed.
#   -once          print the current meeting state and exit (no suspend)
#   -root <regex>  command line of a regression's root process (default: the suites' runners)
#   -poll <s>      check interval (default 10)
# Log: web-modules/shared/desktop/meeting-guard.log
param([switch]$once, [switch]$list,[string]$root = 'run-regression\.mjs|run-combined\.mjs|playwright(\.cmd)?"? test|bddgen && ', [int]$poll = 10)
$ErrorActionPreference = 'Stop'
$log = Join-Path $PSScriptRoot 'meeting-guard.log'
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public class MG {
  public delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr h);
  [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr h);
  [DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
  public static List<object[]> Windows() {
    var list = new List<object[]>();
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      uint pid; GetWindowThreadProcessId(h, out pid);
      RECT r; GetWindowRect(h, out r);
      list.Add(new object[] { pid, sb.ToString(), r.L, r.T, r.R, r.B });
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static void Suspend(uint pid, bool on) {
    IntPtr h = OpenProcess(0x0800, false, pid); // PROCESS_SUSPEND_RESUME
    if (h == IntPtr.Zero) return;
    if (on) NtSuspendProcess(h); else NtResumeProcess(h);
    CloseHandle(h);
  }
}
'@
function Note($m) { $l = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m"; Add-Content -Path $log -Value $l; Write-Output $l }

# Teams main-window views are not meetings; a meeting / call has its own window ("Meeting in ...", "Call with ...",
# or the meeting's name) - any other visible Teams window of real size on the main screen counts as a meeting
$views = '^(Chat|Activity|Calendar|Teams|Calls|OneDrive|Apps|Copilot|Communities|Files|Search|Microsoft Teams)( \||$)'
function Meeting {
  $teams = @(Get-Process -Name 'ms-teams', 'Teams' -ErrorAction SilentlyContinue | ForEach-Object { [uint32]$_.Id })
  $p = [Windows.Forms.Screen]::PrimaryScreen.Bounds
  foreach ($w in [MG]::Windows()) {
    $pid0, $title, $l, $t, $r, $b = $w
    if ($teams -notcontains $pid0 -or -not $title) { continue }
    if ($title -match $views) { continue }
    if (($r - $l) -lt 400 -or ($b - $t) -lt 300) { continue } # toasts / notifications
    $ix = [Math]::Max(0, [Math]::Min($r, $p.Right) - [Math]::Max($l, $p.Left)); $iy = [Math]::Max(0, [Math]::Min($b, $p.Bottom) - [Math]::Max($t, $p.Top))
    if ($ix * $iy -lt 0.25 * ($r - $l) * ($b - $t)) { continue } # mostly on another monitor
    return $title
  }
  return $null
}
# the regression process trees (root = a runner; every descendant: node workers, Chrome for Testing, helpers)
function Trees {
  $all = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId, Name, CommandLine)
  $roots = @($all | Where-Object { $_.CommandLine -and $_.CommandLine -match $root -and $_.CommandLine -notmatch 'meeting-guard' })
  $ids = New-Object 'System.Collections.Generic.HashSet[uint32]'
  $queue = New-Object System.Collections.Queue; $roots | ForEach-Object { $queue.Enqueue([uint32]$_.ProcessId) }
  while ($queue.Count) { $id = $queue.Dequeue(); if ($ids.Add($id)) { $all | Where-Object { $_.ParentProcessId -eq $id } | ForEach-Object { $queue.Enqueue([uint32]$_.ProcessId) } } }
  $keep = 'yieldWerx|w3wp|sqlservr|Code|claude'
  return @($all | Where-Object { $ids.Contains([uint32]$_.ProcessId) -and $_.Name -notmatch $keep })
}

if ($list) {
  $teams = @(Get-Process -Name 'ms-teams', 'Teams' -ErrorAction SilentlyContinue | ForEach-Object { [uint32]$_.Id })
  [MG]::Windows() | Where-Object { $teams -contains $_[0] -and $_[1] } | ForEach-Object { '{0} | L{1} T{2} R{3} B{4}' -f $_[1], $_[2], $_[3], $_[4], $_[5] }
  exit 0
}
if ($once) { $m = Meeting; if ($m) { "MEETING on the main screen: $m" } else { 'no meeting on the main screen' }; exit 0 }

Note "guard started (poll ${poll}s)"
$paused = @()
while ($true) {
  $m = Meeting
  if ($m -and -not $paused.Count) {
    $paused = Trees
    if ($paused.Count) {
      foreach ($p in $paused) { [MG]::Suspend([uint32]$p.ProcessId, $true) }
      Note "PAUSED $($paused.Count) regression processes - meeting on the main screen: $m"
    }
  } elseif (-not $m -and $paused.Count) {
    foreach ($p in $paused) { [MG]::Suspend([uint32]$p.ProcessId, $false) }
    Note "RESUMED $($paused.Count) processes - meeting window gone"
    $paused = @()
  }
  Start-Sleep -Seconds $poll
}
