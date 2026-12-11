# List the yieldWerx window's own dialogs (child windows and other top-level windows of its process), one line each:
#   dialog: '<name>'
# Read-only: no input is sent. desktop-verify.mjs uses it to answer a dialog it expects (e.g. Yield Trend's Time Period).
. "$PSScriptRoot\uia-lib.ps1"
$main = Get-YwWindow
$cond = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $main.Current.ProcessId)
foreach ($w in $AE::RootElement.FindAll($TS::Children, $cond)) {
  if ($w.Current.NativeWindowHandle -ne $main.Current.NativeWindowHandle) { "dialog: '$($w.Current.Name)'" }
  foreach ($c in $w.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
    if ($c.Current.ControlType.ProgrammaticName -eq 'ControlType.Window') { "dialog: '$($c.Current.Name)'" }
  }
}
