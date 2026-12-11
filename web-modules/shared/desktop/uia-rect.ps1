# Read-only: print "x,y,w,h|mainX,mainY" (screen pixels) of the first element named -name inside the yieldWerx 22023
# window tree (main window, its MDI children and its dialogs, also separate top-level dialogs of the same process).
# -within <name> restricts the search to the element (window) with that name. Prints NONE when not found.
param([string]$name, [string]$within = '', [string]$type = '')
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$AE = [System.Windows.Automation.AutomationElement]; $TS = [System.Windows.Automation.TreeScope]
$p = Get-Process | Where-Object { $_.MainWindowTitle -like 'yieldWerx Ver 4.2.27.2202[34]*yW_idrees_19_license2*' } | Select-Object -First 1
if (-not $p) { 'NONE (no yieldWerx window)'; exit 0 }
$pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $p.Id)
$tops = $AE::RootElement.FindAll($TS::Children, $pc)
$main = $null; foreach ($t in $tops) { if ($t.Current.Name -like '*yW_idrees_19_license2*') { $main = $t } }
$mr = $main.Current.BoundingRectangle
$cond = New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name)
foreach ($t in $tops) {
  $scope = $t
  if ($within) {
    $scope = $t.FindFirst($TS::Subtree, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $within)))
    if (-not $scope) { continue }
  }
  foreach ($e in $scope.FindAll($TS::Descendants, $cond)) {
    if ($type -and $e.Current.ControlType.ProgrammaticName -notlike "*$type*") { continue }
    $r = $e.Current.BoundingRectangle
    if ($r.Width -le 0) { continue }
    '{0},{1},{2},{3}|{4},{5}' -f [int]$r.X, [int]$r.Y, [int]$r.Width, [int]$r.Height, [int]$mr.X, [int]$mr.Y
    exit 0
  }
}
'NONE'
