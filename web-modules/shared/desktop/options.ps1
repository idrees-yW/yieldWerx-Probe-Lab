# Discover the option space of the report that is open in yieldWerx: every Report Options group with its current
# value and the full item list of its combo box, read through UI Automation (ExpandCollapse + list items; no mouse or
# keyboard input). Output: JSON to -out. Used by desktop-verify.mjs --discover.
param([Parameter(Mandatory)][string]$out)
. "$PSScriptRoot\uia-lib.ps1"
$w = Get-YwWindow
$ro = $w.FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, 'Report Options')))
if (-not $ro) { throw 'ABORT: no Report Options pane on the open report' }
$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$pidCond = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $w.Current.ProcessId)
$listItem = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::ListItem)
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class YwCb {
  [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, StringBuilder l);
}
"@
# WinForms combo boxes expose no ExpandCollapse pattern here ("Pane"): read their items with CB_GETCOUNT / CB_GETLBTEXT.
function Get-ComboItems($el) {
  if ($el.Current.ClassName -notlike '*COMBOBOX*') { return $null }
  $h = [IntPtr]$el.Current.NativeWindowHandle
  $n = [int][YwCb]::SendMessage($h, 0x146, [IntPtr]::Zero, [IntPtr]::Zero)
  if ($n -lt 0) { return $null }
  $r = @(); for ($i = 0; $i -lt $n; $i++) { $sb = New-Object System.Text.StringBuilder 512; [void][YwCb]::SendMessage($h, 0x148, [IntPtr]$i, $sb); $r += $sb.ToString() }
  return ,$r
}
$groups = @()
foreach ($g in $ro.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  $name = $g.Current.Name
  if (-not $name) { continue }
  $kid = $walker.GetFirstChild($g)
  if (-not $kid) { continue }
  $items = @()
  $ec = $null
  $cbItems = Get-ComboItems $kid
  if ($cbItems) { $items = @($cbItems) }
  elseif ($kid.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$ec)) {
    try {
      $ec.Expand(); Start-Sleep -Milliseconds 500
      $seen = @{}
      foreach ($li in $kid.FindAll($TS::Descendants, $listItem)) { if (-not $seen[$li.Current.Name]) { $seen[$li.Current.Name] = 1; $items += $li.Current.Name } }
      if (-not $items.Count) {
        # the drop-down list is often a separate top-level popup of the same process
        foreach ($tw in $AE::RootElement.FindAll($TS::Children, $pidCond)) {
          if ($tw.Current.NativeWindowHandle -eq $w.Current.NativeWindowHandle) { continue }
          foreach ($li in $tw.FindAll($TS::Descendants, $listItem)) { if (-not $seen[$li.Current.Name]) { $seen[$li.Current.Name] = 1; $items += $li.Current.Name } }
        }
      }
    } finally { $ec.Collapse(); Start-Sleep -Milliseconds 300 }
  }
  $groups += [pscustomobject]@{ group = $name; current = $kid.Current.Name; controlType = ($kid.Current.ControlType.ProgrammaticName -replace 'ControlType\.', ''); items = @($items) }
}
$json = [pscustomobject]@{ window = $w.Current.Name; at = (Get-Date).ToString('o'); groups = @($groups) } | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($out, $json, (New-Object System.Text.UTF8Encoding $false))
"options: $(@($groups).Count) groups -> $out"
