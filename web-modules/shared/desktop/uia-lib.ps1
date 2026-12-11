# UI Automation helpers for the yieldWerx 22023 desktop app on yW_idrees_19_license2 (never the synaptics instance).
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
$AE = [System.Windows.Automation.AutomationElement]
$TS = [System.Windows.Automation.TreeScope]
function Get-YwWindow {
  # Retry: the window can be briefly missing from the UIA tree while a report or modal dialog opens or closes
  # (2026-11-25: one miss ended a long desktop verification run).
  for ($try = 0; $try -lt 6; $try++) {
    foreach ($w in $AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
      if ($w.Current.Name -like '*4.2.27.2202[34]*yW_idrees_19_license2*') { return $w }
    }
    Start-Sleep -Milliseconds 1000
  }
  throw 'yieldWerx 22023 window on yW_idrees_19_license2 not found'
}
function Save-Shot($el, $path) {
  $r = $el.Current.BoundingRectangle
  $bmp = New-Object System.Drawing.Bitmap ([int]$r.Width), ([int]$r.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen([int]$r.X, [int]$r.Y, 0, 0, $bmp.Size)
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
}
function Dump-Tree($el, $depth, $max, $lines) {
  if ($depth -gt $max) { return }
  $c = $el.Current
  $r = $c.BoundingRectangle
  $lines.Add(('  ' * $depth) + "$($c.ControlType.ProgrammaticName -replace 'ControlType\.','') id='$($c.AutomationId)' name='$($c.Name)' cls='$($c.ClassName)' [$([int]$r.X),$([int]$r.Y),$([int]$r.Width)x$([int]$r.Height)]$(if(-not $c.IsEnabled){' DISABLED'})")
  $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
  $ch = $walker.GetFirstChild($el)
  while ($ch -ne $null) { Dump-Tree $ch ($depth + 1) $max $lines; $ch = $walker.GetNextSibling($ch) }
}
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Drawing;
public static class YwWin {
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint f);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  public static Bitmap Snap(IntPtr h, int w, int ht) { var b = new Bitmap(w, ht); using (var g = Graphics.FromImage(b)) { var dc = g.GetHdc(); PrintWindow(h, dc, 2); g.ReleaseHdc(dc); } return b; }
}
"@ -ReferencedAssemblies System.Drawing
function Save-WinShot($el, $path) {
  $r = $el.Current.BoundingRectangle
  $b = [YwWin]::Snap([IntPtr]$el.Current.NativeWindowHandle, [int]$r.Width, [int]$r.Height)
  $b.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
}
function Dump-Raw($el, $depth, $max, $lines) {
  if ($depth -gt $max) { return }
  $c = $el.Current; $r = $c.BoundingRectangle
  $lines.Add(('  ' * $depth) + "$($c.ControlType.ProgrammaticName -replace 'ControlType\.','') id='$($c.AutomationId)' name='$($c.Name)' [$([int]$r.X),$([int]$r.Y),$([int]$r.Width)x$([int]$r.Height)]")
  $walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
  $ch = $walker.GetFirstChild($el)
  while ($ch -ne $null) { Dump-Raw $ch ($depth + 1) $max $lines; $ch = $walker.GetNextSibling($ch) }
}
