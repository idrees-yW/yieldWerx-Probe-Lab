# Clipboard helper for desktop-verify.mjs (local only; sends no input to any window).
#   -mode mark : put a sentinel on the clipboard so a stale copy can never be mistaken for the grid
#   -mode read : write the clipboard text to -out (UTF-8) and print its line count
param([ValidateSet('mark', 'read')][string]$mode = 'read', [string]$out = '')
Add-Type -AssemblyName System.Windows.Forms
if ($mode -eq 'mark') { [System.Windows.Forms.Clipboard]::SetText('__desktop_verify_sentinel__'); 'clipboard: marked'; return }
$t = [System.Windows.Forms.Clipboard]::GetText()
if (-not $out) { throw '-out is required for read' }
[System.IO.File]::WriteAllText($out, $t, (New-Object System.Text.UTF8Encoding $false))
"clipboard: $(($t -split "`n").Count) lines"
