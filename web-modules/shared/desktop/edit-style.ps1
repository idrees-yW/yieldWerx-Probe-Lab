# READ-ONLY: style flags of every EDIT in a yieldWerx dialog (ES_READONLY = 0x800), to tell a read-only box from an editable one.
param([Parameter(Mandatory)][string]$title)
Add-Type @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class S {
  public delegate bool CB(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CB cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, CB cb, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  public static List<IntPtr> Tops(int pid) { var r = new List<IntPtr>(); EnumWindows((h, l) => { int p; GetWindowThreadProcessId(h, out p); if (p == pid) r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static List<IntPtr> Kids(IntPtr w) { var r = new List<IntPtr>(); EnumChildWindows(w, (h, l) => { r.Add(h); return true; }, IntPtr.Zero); return r; }
  public static string Text(IntPtr h) { var s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  public static string Cls(IntPtr h) { var s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
}
"@
$p = Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1
$w = [S]::Tops($p.Id) | Where-Object { [S]::Text($_) -eq $title } | Select-Object -First 1
if (-not $w) { 'NONE'; exit 0 }
foreach ($h in [S]::Kids($w)) { if ([S]::Cls($h) -match '\.EDIT\.') { $st = [S]::GetWindowLong($h, -16); '{0} readonly={1} visible={2} "{3}"' -f ('0x{0:X8}' -f $st), (($st -band 0x800) -ne 0), [S]::IsWindowVisible($h), [S]::Text($h) } }
