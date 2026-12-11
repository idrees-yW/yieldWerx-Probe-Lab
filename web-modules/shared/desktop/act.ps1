# Drive the yieldWerx 22023 window (yW_idrees_19_license2 only) with a list of steps, then capture it.
# Coordinates are in screenshot (window-image) pixels. Steps, separated by ';':
#   click:x,y  dbl:x,y  ctrl:x,y  shift:x,y  keys:<SendKeys text>  wait:ms
# -fast (SPC driver, QA owner 2026-12-08 'much less time'): no settle pause when yieldWerx is already in front, shorter
# built-in pauses after a click (150 ms) and keys (150 ms) - the caller's own wait: steps decide; -out '' skips the capture.
param([string]$steps = '', [string]$out = 'act.png', [switch]$fast)
. "$PSScriptRoot\uia-lib.ps1"
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class YwIn {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  public static void Click(int x, int y) { SetCursorPos(x, y); System.Threading.Thread.Sleep(80); mouse_event(2,0,0,0,UIntPtr.Zero); mouse_event(4,0,0,0,UIntPtr.Zero); }
}
"@
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class YwWin2 { [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out int pid); }
"@
$w = Get-YwWindow
$h = [IntPtr]$w.Current.NativeWindowHandle
# keep the window maximized: every coordinate below is calibrated on the maximized layout (2026-11-28: a restored
# 1382x736 window made the Delete Data clicks miss and two wafer clears failed)
[YwWin]::ShowWindow($h, 3) | Out-Null
$fgPid0 = 0; [void][YwWin2]::GetWindowThreadProcessId([YwIn]::GetForegroundWindow(), [ref]$fgPid0)
if (-not ($fast -and $fgPid0 -eq $w.Current.ProcessId)) { [YwWin]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 300 }
for ($try = 0; $try -lt 3; $try++) {
  # Windows may refuse the focus switch; minimise and re-maximise our own window (no input to other apps)
  $fpid0 = 0; [void][YwWin2]::GetWindowThreadProcessId([YwIn]::GetForegroundWindow(), [ref]$fpid0)
  if ($fpid0 -eq $w.Current.ProcessId) { break }
  [YwWin]::ShowWindow($h, 6) | Out-Null; Start-Sleep -Milliseconds 400
  [YwWin]::ShowWindow($h, 3) | Out-Null; [YwWin]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 800
}
$r = $w.Current.BoundingRectangle
$ox = [int]$r.X; $oy = [int]$r.Y
foreach ($s in ($steps -split ';' | Where-Object { $_ })) {
  # never send input to another application: the 22023 window (or its own dialog/popup) must be in front
  if ($s -match '^(click|pclick|rclick|menuitem|dbl|ctrl|shift|keys|name|childof):') { $fg = [YwIn]::GetForegroundWindow(); $fpid = 0; [void][YwWin2]::GetWindowThreadProcessId($fg, [ref]$fpid); if ($fpid -ne $w.Current.ProcessId) { [YwWin]::ShowWindow($h, 6) | Out-Null; Start-Sleep -Milliseconds 400; [YwWin]::ShowWindow($h, 3) | Out-Null; [YwWin]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 900; $fg = [YwIn]::GetForegroundWindow(); $fpid = 0; [void][YwWin2]::GetWindowThreadProcessId($fg, [ref]$fpid) }; if ($fpid -ne $w.Current.ProcessId) { throw "ABORT: foreground window is not yieldWerx (pid $fpid); step '$s' not sent" } }
  $kind, $arg = $s -split ':', 2
  if ($kind -eq 'calib') {
    # selection-panel offset: Execute sits at 1882,477 when docked, shifted when shown as a flyout
    $ex = (Get-YwWindow).FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, 'Find Data')))
    if (-not $ex) { [YwIn]::Click($ox + 102, $oy + 128); Start-Sleep -Milliseconds 1800; $ex = (Get-YwWindow).FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, 'Find Data'))) }
    if (-not $ex) { throw 'ABORT: selection panel not visible' }
    $eb = $ex.Current.BoundingRectangle
    $pdx = [int]($eb.X + $eb.Width / 2 - $ox) - 75; $pdy = [int]($eb.Y + $eb.Height / 2 - $oy) - 421
    "calib: panel offset $pdx,$pdy"; continue
  }
  if ($kind -eq 'names') { foreach ($e in (Get-YwWindow).FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) { if ($e.Current.Name -match '^(Wafer|Lot) \(T') { 'at: ' + $e.Current.Name } }; continue }
  if ($kind -eq 'in') {
    # in:<group name prefix>|<child name> — click a named control inside the group whose name starts with the prefix
    $gp, $cn = $arg -split '\|', 2
    $soft = $gp.StartsWith('?'); if ($soft) { $gp = $gp.Substring(1) }
    # polls up to 20 s for the group (it appears once the previous selection has loaded), so callers need no fixed wait
    $g = $null; $t0 = Get-Date
    while (-not $g -and ((Get-Date) - $t0).TotalSeconds -lt $(if ($soft) { 3 } else { 20 })) {
      foreach ($e in (Get-YwWindow).FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) { if ($e.Current.Name.StartsWith($gp) -and $e.FindFirst($TS::Children, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $cn)))) { $g = $e; break } }
      if (-not $g) { Start-Sleep -Milliseconds 250 }
    }
    if (-not $g -and $soft) { "skip: no group '$gp'"; continue }
    if (-not $g) { throw "ABORT: no group '$gp'" }
    $c = $g.FindFirst($TS::Children, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $cn)))
    if (-not $c -and $soft) { "skip: no '$cn' in '$gp'"; continue }
    if (-not $c) { throw "ABORT: no '$cn' in '$gp'" }
    $fg = [YwIn]::GetForegroundWindow(); $fpid = 0; [void][YwWin2]::GetWindowThreadProcessId($fg, [ref]$fpid); if ($fpid -ne $w.Current.ProcessId) { throw 'ABORT: foreground window is not yieldWerx' }
    $b = $c.Current.BoundingRectangle; [YwIn]::Click([int]($b.X + $b.Width / 2), [int]($b.Y + $b.Height / 2)); Start-Sleep -Milliseconds 800; continue
  }
  if ($kind -eq 'pclick') { $kind = 'click'; $px, $py = $arg -split ','; $arg = "$([int]$px + $pdx),$([int]$py + $pdy)" }
  if ($kind -in 'click','dbl','ctrl','shift') {
    $x, $y = $arg -split ','; $sx = $ox + [int]$x; $sy = $oy + [int]$y
    if ((Get-YwWindow).Current.NativeWindowHandle -ne $h) { throw 'window changed' }
    $mod = @{ ctrl = 0x11; shift = 0x10 }[$kind]
    if ($mod) { [YwIn]::keybd_event([byte]$mod, 0, 0, [UIntPtr]::Zero) }
    [YwIn]::Click($sx, $sy)
    if ($kind -eq 'dbl') { Start-Sleep -Milliseconds 60; [YwIn]::Click($sx, $sy) }
    if ($mod) { [YwIn]::keybd_event([byte]$mod, 0, 2, [UIntPtr]::Zero) }
    Start-Sleep -Milliseconds $(if ($fast) { 150 } else { 500 })
  } elseif ($kind -eq 'keys') { [System.Windows.Forms.SendKeys]::SendWait($arg); Start-Sleep -Milliseconds $(if ($fast) { 150 } else { 400 }) }
  elseif ($kind -eq 'wait') { Start-Sleep -Milliseconds ([int]$arg) }
  elseif ($kind -eq 'waitfor') {
    # waitfor:<Name>[|timeoutMs] — continue as soon as an element with that name exists in the main window (default 30 s)
    $nm, $to = $arg -split '\|', 2; if (-not $to) { $to = 30000 }
    $t0 = Get-Date; $hit = $null
    while (-not $hit -and ((Get-Date) - $t0).TotalMilliseconds -lt [int]$to) {
      $hit = (Get-YwWindow).FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $nm)))
      if (-not $hit) { Start-Sleep -Milliseconds 200 }
    }
    if (-not $hit) { throw "ABORT: '$nm' did not appear within $to ms" }
    "waitfor: '$nm' after $([int]((Get-Date) - $t0).TotalMilliseconds) ms"
  }
  elseif ($kind -in 'name','childof') {
    # name:<Name> clicks the element with that name; childof:<Name> clicks the first child of that group (a combo)
    $e = (Get-YwWindow).FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $arg)))
    if (-not $e) { throw "no element named '$arg'" }
    if ($kind -eq 'childof') { $e = [System.Windows.Automation.TreeWalker]::ControlViewWalker.GetFirstChild($e) }
    $b = $e.Current.BoundingRectangle
    [YwIn]::Click([int]($b.X + $b.Width / 2), [int]($b.Y + $b.Height / 2)); Start-Sleep -Milliseconds 500
  }
  elseif ($kind -eq 'hover') {
    # hover:x,y,file — move the pointer, wait for the tooltip, save a full-screen strip around it
    $x, $y, $f = $arg -split ','
    [YwIn]::SetCursorPos($ox + [int]$x, $oy + [int]$y) | Out-Null; Start-Sleep -Milliseconds 1600
    $bmp = New-Object System.Drawing.Bitmap 420, 70
    $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen(($ox + [int]$x - 60), ($oy + [int]$y + 5), 0, 0, $bmp.Size)
    $bmp.Save((Join-Path $PSScriptRoot "$f.png"), [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
    [YwIn]::SetCursorPos($ox + [int]$x, $oy + 600) | Out-Null; Start-Sleep -Milliseconds 400
  }
  elseif ($kind -eq 'rclick') {
    # rclick:x,y — right-click at window coordinates (opens a grid's context menu: Copy / Copy with headers / columns)
    $x, $y = $arg -split ','
    $fg = [YwIn]::GetForegroundWindow(); $fpid = 0; [void][YwWin2]::GetWindowThreadProcessId($fg, [ref]$fpid); if ($fpid -ne $w.Current.ProcessId) { throw 'ABORT: foreground window is not yieldWerx' }
    [YwIn]::SetCursorPos($ox + [int]$x, $oy + [int]$y) | Out-Null; Start-Sleep -Milliseconds 120
    [YwIn]::mouse_event(8, 0, 0, 0, [UIntPtr]::Zero); [YwIn]::mouse_event(16, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 900
  }
  elseif ($kind -eq 'menuitem') {
    # menuitem:<name> — click the item of an open popup menu (a top-level window of the yieldWerx process) by name
    $pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, $w.Current.ProcessId)
    $nc = New-Object System.Windows.Automation.AndCondition((New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::MenuItem)), (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $arg)))
    $hit = $null
    foreach ($tw in $AE::RootElement.FindAll($TS::Children, $pc)) { $hit = $tw.FindFirst($TS::Descendants, $nc); if ($hit) { break } }
    if (-not $hit) { throw "no element named '$arg' (menu item)" }
    $b = $hit.Current.BoundingRectangle
    [YwIn]::Click([int]($b.X + $b.Width / 2), [int]($b.Y + $b.Height / 2)); Start-Sleep -Milliseconds 800
  }
  elseif ($kind -eq 'menus') {
    # list open menu items (popup menus are top-level windows of the same process)
    $pc = New-Object System.Windows.Automation.PropertyCondition($AE::ProcessIdProperty, (Get-YwWindow).Current.ProcessId)
    $mi = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::MenuItem)
    foreach ($tw in $AE::RootElement.FindAll($TS::Children, $pc)) {
      if ($tw.Current.Name -like '*yW_idrees_19_license2*') { continue }
      foreach ($m in $tw.FindAll($TS::Descendants, $mi)) { $b = $m.Current.BoundingRectangle; "menu: '$($m.Current.Name)' at $([int]($b.X + $b.Width/2 - $ox)),$([int]($b.Y + $b.Height/2 - $oy))" }
    }
  }
  elseif ($kind -eq 'at') {
    $x, $y = $arg -split ','
    $e = $AE::FromPoint((New-Object System.Windows.Point(($ox + [int]$x), ($oy + [int]$y))))
    "at ${x},${y}: '$($e.Current.Name)' (parent '$([System.Windows.Automation.TreeWalker]::ControlViewWalker.GetParent($e).Current.Name)')"
  }
  elseif ($kind -eq 'opts') {
    # print each Report Options group with the combo value it currently shows
    $ro = (Get-YwWindow).FindFirst($TS::Descendants, (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, 'Report Options')))
    $vals = foreach ($g in $ro.FindAll($TS::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
      $kid = [System.Windows.Automation.TreeWalker]::ControlViewWalker.GetFirstChild($g)
      if ($kid -and $g.Current.Name) { "$($g.Current.Name)=$($kid.Current.Name)" }
    }
    "opts: $($vals -join ' | ')"
  }
}
# capture the yieldWerx foreground window (a report may open as a separate top-level window)
$fg = Get-YwWindow
if ($out) { Save-WinShot $fg (Join-Path $PSScriptRoot $out) }
"title: $($fg.Current.Name)"
