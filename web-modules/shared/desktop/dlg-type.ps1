# Real keyboard typing into a yieldWerx 22023 dialog control (QA recon 2026-12-03: does "SPC Settings" save a typed
# Chart Title?). Brings the dialog named -title (a top-level window of the yieldWerx process) to the foreground, clicks
# the point (-dx,-dy) relative to it, selects all and types -text with SendKeys. Aborts if the foreground window is not
# that dialog, or if the clicked control is not an EDIT, so no keystroke can reach another window.
param([Parameter(Mandatory)][string]$title, [int]$dx, [int]$dy, [string]$text = '', [switch]$wmchar)
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public struct RC { public int L, T, R, B; } public struct PT2 { public int X; public int Y; }
public static class T {
  public delegate bool CB(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(PT2 p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  public static List<IntPtr> Tops(int pid) { var r = new List<IntPtr>(); EnumWindows((h, l) => { int p; GetWindowThreadProcessId(h, out p); if (p == pid) r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static string Text(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
}
"@
$p = Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1
if (-not $p) { throw 'ABORT: yieldWerx 22023 window not found' }
$w = [T]::Tops($p.Id) | Where-Object { [T]::Text($_) -eq $title } | Select-Object -First 1
if (-not $w) { throw "ABORT: no '$title' window" }
[void][T]::SetForegroundWindow($w); Start-Sleep -Milliseconds 300
if ([T]::GetForegroundWindow() -ne $w) { throw "ABORT: '$title' is not the foreground window" }
$r = New-Object RC; [void][T]::GetWindowRect($w, [ref]$r)
$pt = New-Object PT2; $pt.X = $r.L + $dx; $pt.Y = $r.T + $dy
$h = [T]::WindowFromPoint($pt); $cls = [T]::Cls($h)
if ($cls -notmatch 'EDIT') { throw "ABORT: control at the point is [$cls], not a text box" }
[void][T]::SetCursorPos($pt.X, $pt.Y); [T]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [T]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 200
if ([T]::GetForegroundWindow() -ne $w) { throw "ABORT: focus left '$title' after the click" }
if ($wmchar) {
  # key presses delivered to the box itself: select all (EM_SETSEL) then one WM_CHAR per character, so the box's own
  # KeyPress / TextChanged handling runs exactly as for typing
  [void][T]::SendMessage($h, 0x00B1, [IntPtr]0, [IntPtr](-1))
  [void][T]::SendMessage($h, 0x0102, [IntPtr]8, [IntPtr]::Zero)
  foreach ($ch in $text.ToCharArray()) { [void][T]::SendMessage($h, 0x0102, [IntPtr][int]$ch, [IntPtr]::Zero) }
  Start-Sleep -Milliseconds 200; "wm_char into [$cls]; box now: $([T]::Text($h))"; exit 0
}
[System.Windows.Forms.SendKeys]::SendWait('^a{BS}')
if ($text) { [System.Windows.Forms.SendKeys]::SendWait(($text -replace '([+^%~(){}\[\]])', '{$1}')) }
Start-Sleep -Milliseconds 200
"typed into [$cls]; box now: $([T]::Text($h))"
