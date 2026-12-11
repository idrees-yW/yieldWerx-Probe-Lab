# Set a yieldWerx (22023, yW_idrees_19_license2) dialog control at screen point x,y without the keyboard:
#   -text <s>   : WM_SETTEXT on an EDIT (WinForms raises TextChanged)
#   -index <n>  : CB_SETCURSEL on a COMBOBOX + CBN_SELCHANGE to its parent (WinForms raises SelectedIndexChanged)
#   -items      : list a COMBOBOX's items
# Refuses any window that does not belong to the yieldWerx 22023 process.
param([int]$x, [int]$y, [string]$text, [int]$index = -1, [switch]$items, [string]$top = 'SPC Settings')
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public struct PT { public int X; public int Y; }
public static class W {
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(PT p);
  [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, string l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
}
"@
$p = Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1
if (-not $p) { throw 'yieldWerx 22023 window not found' }
$pt = New-Object PT; $pt.X = $x; $pt.Y = $y
$h = [W]::WindowFromPoint($pt)
$wpid = 0; [void][W]::GetWindowThreadProcessId($h, [ref]$wpid)
if ($wpid -ne $p.Id) { throw "ABORT: control at $x,$y is not yieldWerx (pid $wpid)" }
$cls = New-Object System.Text.StringBuilder 256; [void][W]::GetClassName($h, $cls, 256)
# a click point inside a combo's edit part returns the inner EDIT: use its COMBOBOX parent
if ($cls.ToString() -like '*EDIT*' -and ($index -ge 0 -or $items)) { $h = [W]::GetParent($h); $cls.Clear() | Out-Null; [void][W]::GetClassName($h, $cls, 256) }
# Guard (2026-12-03): a point that misses its control (tab not yet switched) once hit the "SPC Settings" form itself
# and WM_SETTEXT renamed the dialog. Write ONLY into an EDIT / COMBOBOX whose top-level window is titled -top.
if ($PSBoundParameters.ContainsKey('text') -or $index -ge 0) {
  if ($cls.ToString() -notmatch 'EDIT|COMBOBOX') { throw "ABORT: control at $x,$y is [$cls], not a text box or combo box - nothing written" }
  $root = [W]::GetAncestor($h, 2); $tsb = New-Object System.Text.StringBuilder 256; [void][W]::SendMessage($root, 0x000D, [IntPtr]256, $tsb)
  if ($tsb.ToString() -ne $top) { throw "ABORT: control at $x,$y belongs to window '$tsb', not '$top' - nothing written" }
}
if ($PSBoundParameters.ContainsKey('text')) {
  [void][W]::SendMessage($h, 0x000C, [IntPtr]::Zero, $text)
}
if ($items -or $index -ge 0) {
  $n = [int][W]::SendMessage($h, 0x0146, [IntPtr]::Zero, [IntPtr]::Zero)   # CB_GETCOUNT
  if ($items) { for ($i = 0; $i -lt $n; $i++) { $sb = New-Object System.Text.StringBuilder 256; [void][W]::SendMessage($h, 0x0148, [IntPtr]$i, $sb); "$i : $sb" } }
  if ($index -ge 0) {
    [void][W]::SendMessage($h, 0x014E, [IntPtr]$index, [IntPtr]::Zero)      # CB_SETCURSEL
    $id = [W]::GetDlgCtrlID($h)
    $wparam = [IntPtr](($id -band 0xFFFF) -bor (1 -shl 16))                 # CBN_SELCHANGE
    [void][W]::SendMessage([W]::GetParent($h), 0x0111, $wparam, $h)         # WM_COMMAND
  }
}
$sb = New-Object System.Text.StringBuilder 256; [void][W]::SendMessage($h, 0x000D, [IntPtr]256, $sb)
"[$cls] now: $sb"
