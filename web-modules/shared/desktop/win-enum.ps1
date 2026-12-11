# READ-ONLY inventory of a yieldWerx (22023, yW_idrees_19_license2) dialog: every child control with its class, text,
# enabled / visible state, screen rectangle, check state (buttons) and items (combo boxes). Sends no input.
# Usage: win-enum.ps1 -title "SPC Settings" [-visibleOnly]
param([Parameter(Mandatory)][string]$title, [switch]$visibleOnly)
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public struct RECT { public int L, T, R, B; }
public static class E {
  public delegate bool CB(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, CB cb, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
  public static List<IntPtr> Tops(int pid) { var r = new List<IntPtr>(); EnumWindows((h, l) => { int p; GetWindowThreadProcessId(h, out p); if (p == pid) r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static List<IntPtr> Kids(IntPtr w) { var r = new List<IntPtr>(); EnumChildWindows(w, (h, l) => { r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static string Text(IntPtr h) { var s = new StringBuilder(1024); GetWindowText(h, s, 1024); return s.ToString(); }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
}
"@
$p = Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1
if (-not $p) { throw 'yieldWerx 22023 window not found' }
$win = [E]::Tops($p.Id) | Where-Object { [E]::Text($_) -eq $title } | Select-Object -First 1
if (-not $win) { "NONE"; exit 0 }
$wr = New-Object RECT; [void][E]::GetWindowRect($win, [ref]$wr)
"WINDOW '$title' at $($wr.L),$($wr.T) size $($wr.R-$wr.L)x$($wr.B-$wr.T)"
foreach ($h in [E]::Kids($win)) {
  $vis = [E]::IsWindowVisible($h); if ($visibleOnly -and -not $vis) { continue }
  $r = New-Object RECT; [void][E]::GetWindowRect($h, [ref]$r)
  $cls = [E]::Cls($h); $txt = [E]::Text($h) -replace "`r?`n", ' / '
  $extra = ''
  if ($cls -match 'BUTTON') { $c = [int][E]::SendMessage($h, 0xF0, [IntPtr]::Zero, [IntPtr]::Zero); if ($c -eq 1) { $extra = ' [checked]' } elseif ($c -eq 2) { $extra = ' [indeterminate]' } }
  if ($cls -match 'COMBOBOX') {
    $n = [int][E]::SendMessage($h, 0x146, [IntPtr]::Zero, [IntPtr]::Zero); $sel = [int][E]::SendMessage($h, 0x147, [IntPtr]::Zero, [IntPtr]::Zero)
    $items = @(); for ($i = 0; $i -lt [Math]::Min($n, 40); $i++) { $sb = New-Object System.Text.StringBuilder 512; [void][E]::SendMessage($h, 0x148, [IntPtr]$i, $sb); $items += $sb.ToString() }
    $extra = " [sel $sel of ${n}: $($items -join ' | ')]"
  }
  '{0,-5} {1,-5} {2,5},{3,-5} {4,4}x{5,-4} {6,-45} "{7}"{8}' -f ($(if ($vis) {'vis'} else {'hid'})), ($(if ([E]::IsWindowEnabled($h)) {'en'} else {'DIS'})), ($r.L - $wr.L), ($r.T - $wr.T), ($r.R - $r.L), ($r.B - $r.T), ($cls -replace 'WindowsForms10\.', 'WF.' -replace '\.app\.0\.[0-9a-f_]+(_r\d+_ad1)?', ''), $txt, $extra
}
