# Text of any message box / dialog the yieldWerx process has open (other than the main window and popup menus).
#   default : read-only, no input. One line per dialog:  dialog: '<title>' :: <texts joined by ' | '>
#   -dismiss: also press the dialog's own OK button through UI Automation (Invoke pattern; no keystroke, no mouse, and
#             only inside the yieldWerx process). Used by desktop-verify.mjs after a report Execute raises a message box.
#   -waitMs N: poll up to N ms for a dialog to appear before reading (used after Data Extraction Export, whose
#             'exported ... Do you want to open it?' Yes/No prompt arrives after a variable delay).
#   A Yes/No prompt with no OK button is answered No (the choice that takes no action).
param([switch]$dismiss, [int]$waitMs = 0)
. "$PSScriptRoot\uia-lib.ps1"
$main = Get-YwWindow
$pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $main.Current.ProcessId)
$wc = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Window)
$bc = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)
$deadline = (Get-Date).AddMilliseconds($waitMs)
do {
$dialogs = @()
# Owned top-level windows (WinForms modal forms such as Data Extraction's "open it?" prompt) are exposed by UIA as
# children of their owner, under the same name as an MDI report child, so find them with Win32 EnumWindows instead.
if (-not ('YwTop' -as [type])) { Add-Type 'using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text; public static class YwTop { public delegate bool EP(IntPtr h, IntPtr l); [DllImport("user32.dll")] static extern bool EnumWindows(EP f, IntPtr l); [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n); public static List<long> Of(uint pid, long main) { var r = new List<long>(); EnumWindows((h, x) => { uint q; GetWindowThreadProcessId(h, out q); var c = new StringBuilder(64); GetClassName(h, c, 64); if (q == pid && h.ToInt64() != main && IsWindowVisible(h) && c.ToString() != "#32768") r.Add(h.ToInt64()); return true; }, IntPtr.Zero); return r; } }' }
foreach ($hh in [YwTop]::Of([uint32]$main.Current.ProcessId, [int64]$main.Current.NativeWindowHandle)) { try { $dialogs += $AE::FromHandle([IntPtr]$hh) } catch {} }
foreach ($w in $AE::RootElement.FindAll($TS::Children, $pc)) {
  if ($w.Current.ClassName -eq '#32768') { continue } # popup menus
  if ($w.Current.NativeWindowHandle -ne $main.Current.NativeWindowHandle -and -not ($dialogs | Where-Object { $_.Current.NativeWindowHandle -eq $w.Current.NativeWindowHandle })) { $dialogs += $w }
  # message boxes owned by the main window appear as its Window-type children (MDI report windows are not dialogs)
  foreach ($c in $w.FindAll($TS::Children, $wc)) { if ($c.Current.ClassName -eq '#32770' -or $c.Current.Name -like 'yieldWerx Ver*') { $dialogs += $c } }
}
if ($dialogs.Count -or (Get-Date) -ge $deadline) { break }
Start-Sleep -Milliseconds 1000
} while ($true)
foreach ($dlg in $dialogs) {
  $texts = foreach ($t in $dlg.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) { if ($t.Current.Name -and $t.Current.Name -notin @('OK', 'Yes', 'No', 'Cancel', 'Close')) { $t.Current.Name } }
  "dialog: '$($dlg.Current.Name)' :: $(@($texts) -join ' | ')"
  if ($dismiss) {
    # the app's message box OK is a WinForms BUTTON exposed as a pattern-less Pane: press it with BM_CLICK on its own handle
    $ok = $null
    foreach ($b in $dlg.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) { if ($b.Current.Name -in @('OK', 'No') -and ($b.Current.ClassName -like '*BUTTON*' -or $b.Current.ControlType -eq [System.Windows.Automation.ControlType]::Button)) { if (-not $ok -or $b.Current.Name -eq 'OK') { $ok = $b } } }
    if ($ok -and $ok.Current.NativeWindowHandle) {
      if (-not ('YwBm' -as [type])) { Add-Type 'using System; using System.Runtime.InteropServices; public static class YwBm { [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l); }' }
      $okName = $ok.Current.Name; [void][YwBm]::SendMessage([IntPtr]$ok.Current.NativeWindowHandle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep -Milliseconds 800; "dismissed: $okName"
    } else { 'dismiss: no OK/No button' }
  }
}
