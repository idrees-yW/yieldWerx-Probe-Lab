param([string]$item)
. "D:\OneDrive - yieldWerx\yieldWerx-probe-lab\web-modules\shared\desktop\uia-lib.ps1"
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class CB2 { [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
 [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, string l);
 [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr h); [DllImport("user32.dll")] public static extern int GetDlgCtrlID(IntPtr h); }
"@
$w = Get-YwWindow
$d = $w.FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, 'Upload Data File(s)')))
if (-not $d) { throw 'Upload dialog not open' }
$cb = $null; foreach ($e in $d.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)) { if ($e.Current.ClassName -like '*COMBOBOX*') { $cb = $e } }
$h = [IntPtr]$cb.Current.NativeWindowHandle
$idx = [int][CB2]::SendMessage($h, 0x158, [IntPtr](-1), $item)   # CB_FINDSTRINGEXACT
if ($idx -lt 0) { throw "item '$item' not found" }
[void][CB2]::SendMessage($h, 0x14E, [IntPtr]$idx, [IntPtr]::Zero)  # CB_SETCURSEL
$id = [CB2]::GetDlgCtrlID($h); $wp = [IntPtr](($id -band 0xFFFF) -bor (1 -shl 16))   # CBN_SELCHANGE
[void][CB2]::SendMessage([CB2]::GetParent($h), 0x111, $wp, $h)    # WM_COMMAND
Start-Sleep -Milliseconds 600
"selected $idx -> " + $cb.Current.Name
