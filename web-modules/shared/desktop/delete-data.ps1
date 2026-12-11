# Admin Utilities > Delete Data for every wafer whose Wafer_ID is 'delete', in ONE process, with no fixed waits
# (QA owner 2026-12-01: "go smooth each step without waiting unnecessary"). Each step clicks the real element (found by
# UI Automation, screen coordinates) and moves on the moment the next element exists (polled every 100 ms).
# Only the yieldWerx 22023 window on yW_idrees_19_license2 is driven; any other foreground window aborts the run.
# Prints one line per step with the elapsed ms. Exit 0 = the completion message appeared and the dialog was closed.
param([int]$timeoutS = 120, [switch]$prepareOnly)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class YwDd {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(30); mouse_event(2,0,0,0,UIntPtr.Zero); mouse_event(4,0,0,0,UIntPtr.Zero); }
}
"@
$AE = [System.Windows.Automation.AutomationElement]; $TS = [System.Windows.Automation.TreeScope]
$CT = [System.Windows.Automation.ControlType]
$sw = [Diagnostics.Stopwatch]::StartNew()
function Say($m) { '{0,6} ms  {1}' -f $sw.ElapsedMilliseconds, $m }

$p = Get-Process | Where-Object { $_.MainWindowTitle -match '^yieldWerx Ver 4.2.27.2202[34] .*yW_idrees_19_license2$' } | Select-Object -First 1
if (-not $p) { throw 'ABORT: no yieldWerx 4.2.27.22023/22024 window on yW_idrees_19_license2' }
$pidYw = $p.Id; $hMain = $p.MainWindowHandle
$pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $pidYw)

function Ensure-Front {
  $fpid = 0; [void][YwDd]::GetWindowThreadProcessId([YwDd]::GetForegroundWindow(), [ref]$fpid)
  if ($fpid -eq $pidYw) { return }
  # Windows lets a background process take the foreground only right after a key event: a bare Alt tap (no other key)
  # satisfies that rule. Up to 5 tries; if yieldWerx still is not in front, abort - nothing is clicked elsewhere.
  for ($try = 1; $try -le 5; $try++) {
    if ([YwDd]::IsIconic($hMain)) { [void][YwDd]::ShowWindow($hMain, 9) }
    [YwDd]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [YwDd]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
    [void][YwDd]::SetForegroundWindow($hMain); Start-Sleep -Milliseconds 200
    $fpid = 0; [void][YwDd]::GetWindowThreadProcessId([YwDd]::GetForegroundWindow(), [ref]$fpid)
    if ($fpid -eq $pidYw) { return }
  }
  throw "ABORT: foreground window is not yieldWerx (pid $fpid)"
}
# first element of the yieldWerx process (any top-level window, or within the window named $within) matching name/type
function Find($name, $type = $null, $within = $null) {
  foreach ($t in $AE::RootElement.FindAll($TS::Children, $pc)) {
    $scope = $t
    if ($within) { if ($t.Current.Name -ne $within) { $scope = $t.FindFirst($TS::Descendants, (New-Object System.Windows.Automation.AndCondition((New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $within)), (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, $CT::Window))))) }; if (-not $scope) { continue } }
    $conds = @()
    if ($name) { $conds += New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name) }
    if ($type) { $conds += New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, $type) }
    $c = if ($conds.Count -gt 1) { New-Object System.Windows.Automation.AndCondition($conds) } else { $conds[0] }
    foreach ($e in $scope.FindAll($TS::Descendants, $c)) { if ($e.Current.BoundingRectangle.Width -gt 0 -and -not $e.Current.IsOffscreen) { return $e } }
  }
  return $null
}
function WaitFor($name, $type = $null, $within = $null, $ms = 30000) {
  $end = $sw.ElapsedMilliseconds + $ms
  while ($sw.ElapsedMilliseconds -lt $end) { $e = Find $name $type $within; if ($e) { return $e }; Start-Sleep -Milliseconds 100 }
  throw "timed out waiting for '$name' ($ms ms)"
}
function ClickEl($e, [int]$dx = 0) {
  Ensure-Front
  $r = $e.Current.BoundingRectangle
  $x = if ($dx -ne 0) { [int]($r.X + $dx) } else { [int]($r.X + $r.Width / 2) }
  [YwDd]::Click($x, [int]($r.Y + $r.Height / 2))
}
function Keys($k) { Ensure-Front; [System.Windows.Forms.SendKeys]::SendWait($k) }

Ensure-Front
[void][YwDd]::ShowWindow($hMain, 3)
# an open MDI child (report window) would sit under the dialog; Ctrl+F4 closes only the active child
if (-not (Find 'Delete Data' $null $null)) {
  Keys '{ESC}^{F4}^{F4}^{F4}'
  # the menu bar items are not exposed to UI Automation until the menu has been opened once (2026-12-01): click
  # "Admin Utilities" at its calibrated place (window-image 91,43), then take "Delete Data" from the drop-down by name
  $mr = $AE::FromHandle($hMain).Current.BoundingRectangle
  Ensure-Front; [YwDd]::Click([int]($mr.X + 91), [int]($mr.Y + 43))
  $item = $null; $end = $sw.ElapsedMilliseconds + 300
  while (-not $item -and $sw.ElapsedMilliseconds -lt $end) { $item = Find 'Delete Data' $CT::MenuItem; if (-not $item) { Start-Sleep -Milliseconds 50 } }
  if ($item) { ClickEl $item } else { Ensure-Front; [YwDd]::Click([int]($mr.X + 113), [int]($mr.Y + 65)) }
}
$dlg = WaitFor 'Delete Data' $CT::Window
Say 'Delete Data open'
# This dialog exposes every control as a "Pane" (2026-12-01 UIA dump): buttons are found by name, the two inputs as the
# element to the right of their labels, and the result tree (its nodes are not exposed) by a fixed offset.
function RightOf($label) {
  $l = (WaitFor $label $null 'Delete Data').Current.BoundingRectangle
  $best = $null
  foreach ($e in $dlg.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
    $r = $e.Current.BoundingRectangle
    if ($r.X -gt $l.X + 10 -and [math]::Abs(($r.Y + $r.Height / 2) - ($l.Y + $l.Height / 2)) -lt 8 -and $r.Width -gt 40) { if (-not $best -or $r.X -lt $best.Current.BoundingRectangle.X) { $best = $e } }
  }
  if (-not $best) { throw "no input right of '$label'" }
  return $best
}
ClickEl (RightOf 'Search For:'); Keys '{END}{BS 30}delete'
ClickEl (RightOf 'Search By:'); Keys '{ESC}W'          # the keyboard path verified on 2026-11-30: Esc closes the list, W = Wafer
Say 'Search For "delete", Search By "Wafer"'
if ($prepareOnly) { Say 'prepared (dialog left open)'; exit 0 }
ClickEl (WaitFor 'Search' $null 'Delete Data')
# tree = the large unnamed pane below the buttons; the root "Test Programs" label sits 72,10 px inside it
$tree = $null
foreach ($e in $dlg.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)) { $r = $e.Current.BoundingRectangle; if ($r.Height -gt 150 -and $r.Width -gt 300 -and -not $e.Current.Name) { $tree = $e } }
if (-not $tree) { foreach ($e in $dlg.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) { $r = $e.Current.BoundingRectangle; if ($r.Height -gt 150 -and $r.Width -gt 300 -and -not $e.Current.Name) { $tree = $e; break } } }
if (-not $tree) { throw 'result tree not found' }
$tr = $tree.Current.BoundingRectangle
$delBtn = WaitFor 'Delete' $null 'Delete Data'
# results are not exposed: tick the root and press Delete until the confirmation appears (no fixed wait for the search)
$yes = $null; $end = $sw.ElapsedMilliseconds + 60000
while (-not $yes -and $sw.ElapsedMilliseconds -lt $end) {
  Ensure-Front; [YwDd]::Click([int]($tr.X + 72), [int]($tr.Y + 10)); Keys '{HOME} '
  ClickEl $delBtn
  $t2 = $sw.ElapsedMilliseconds + 1500
  while (-not $yes -and $sw.ElapsedMilliseconds -lt $t2) { $yes = Find 'Yes' $null $null; if (-not $yes) { $m = Find 'OK' $null $null; if ($m) { ClickEl $m; break }; Start-Sleep -Milliseconds 50 } }
  if (-not $yes) { Keys '{HOME} ' ; Start-Sleep -Milliseconds 200 }  # un-tick a possible half-ticked state before retrying
}
if (-not $yes) { throw 'no delete confirmation within 60 s (search returned nothing?)' }
Say 'search results ticked'
ClickEl $yes
Say 'Delete confirmed (Yes)'
$end = $sw.ElapsedMilliseconds + 3000
while ((Find 'Yes' $null $null) -and $sw.ElapsedMilliseconds -lt $end) { Start-Sleep -Milliseconds 50 }  # first prompt gone
# the completion message appears when the deletion is done
$ok = $null; $end = $sw.ElapsedMilliseconds + $timeoutS * 1000
while (-not $ok -and $sw.ElapsedMilliseconds -lt $end) {
  $ok = Find 'OK' $null $null
  if (-not $ok) {
    # a second prompt ("Delete Associated Wafers?") could take source wafers with it: answer No and stop (QA owner rule)
    $n = Find 'No' $null $null
    if ($n) { ClickEl $n; throw 'STOPPED: a further confirmation (e.g. "Delete Associated Wafers?") appeared - answered No; run uploads in their own pass' }
    Start-Sleep -Milliseconds 100
  }
}
if (-not $ok) { throw "no completion message after $timeoutS s" }
Say 'deletion finished'
ClickEl $ok
$ok2 = $null; $end = $sw.ElapsedMilliseconds + 1500
while (-not $ok2 -and $sw.ElapsedMilliseconds -lt $end) { $ok2 = Find 'OK' $null $null; if (-not $ok2) { Start-Sleep -Milliseconds 100 } }
if ($ok2) { ClickEl $ok2 }
ClickEl (WaitFor 'Close' $null 'Delete Data' 5000)
Say 'dialog closed'
