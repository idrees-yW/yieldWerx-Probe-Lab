# Read-only: capture the topmost yieldWerx dialog (not the main window) to a PNG and list its controls.
param([string]$out = 'dlg.png', [string]$title = '')
. "$PSScriptRoot\uia-lib.ps1"
Add-Type -AssemblyName System.Drawing
$main = Get-YwWindow
$pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $main.Current.ProcessId)
$dlg = $null
foreach ($tw in $AE::RootElement.FindAll($TS::Children, $pc)) { if ($tw.Current.Name -notlike '*yW_idrees_19_license2*' -and ($title -eq '' -or $tw.Current.Name -eq $title)) { $dlg = $tw; break } }
if (-not $dlg) { foreach ($c in $main.FindAll($TS::Children, (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Window)))) { if ($title -eq '' -or $c.Current.Name -eq $title) { $dlg = $c; break } } }
if (-not $dlg -and $title) {
  $wc = New-Object System.Windows.Automation.AndCondition((New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Window)), (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $title)))
  foreach ($tw in $AE::RootElement.FindAll($TS::Children, $pc)) { $dlg = $tw.FindFirst($TS::Descendants, $wc); if ($dlg) { break } }
}
if (-not $dlg) { 'no dialog'; exit 1 }
$r = $dlg.Current.BoundingRectangle
"dialog '$($dlg.Current.Name)' at $([int]$r.X),$([int]$r.Y) size $([int]$r.Width)x$([int]$r.Height)"
$bmp = New-Object System.Drawing.Bitmap ([int]$r.Width), ([int]$r.Height)
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $bmp.Size); $bmp.Save((Join-Path $PSScriptRoot $out)); $g.Dispose(); $bmp.Dispose()
$mr = $main.Current.BoundingRectangle
foreach ($e in $dlg.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  $b = $e.Current.BoundingRectangle; if ($b.Width -le 0) { continue }
  "{0,-14} '{1}' win {2},{3}" -f $e.Current.ControlType.ProgrammaticName.Replace('ControlType.', ''), $e.Current.Name, [int]($b.X + $b.Width / 2 - $mr.X), [int]($b.Y + $b.Height / 2 - $mr.Y)
}
