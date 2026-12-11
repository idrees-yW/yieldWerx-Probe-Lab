# OCR a PNG with the built-in Windows.Media.Ocr engine (no external install). Offline, read-only: it reads an image
# file and never touches a window. Output: JSON {lines:[{text, words:[{text,x,y,w,h}]}]} in source-image pixels.
#   -image <png> -out <json>  [-crop x,y,w,h]  [-scale 2]   (upscaling small grid text improves digit accuracy)
param([Parameter(Mandatory)][string]$image, [string]$crop = '', [double]$scale = 2, [Parameter(Mandatory)][string]$out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing, System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(-1) | Out-Null; $task.Result }

$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path $image))
$cx = 0; $cy = 0; $cw = $src.Width; $ch = $src.Height
if ($crop) { $cx, $cy, $cw, $ch = $crop -split ',' | ForEach-Object { [int]$_ } }
$w = [int]($cw * $scale); $h = [int]($ch * $scale)
$bmp = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), (New-Object System.Drawing.Rectangle $cx, $cy, $cw, $ch), [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose(); $src.Dispose()
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Bmp); $bmp.Dispose()
$ras = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
$wr = New-Object Windows.Storage.Streams.DataWriter $ras
$wr.WriteBytes($ms.ToArray())
$null = Await ($wr.StoreAsync()) ([UInt32])
$ras.Seek(0)
$dec = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($ras)) ([Windows.Graphics.Imaging.BitmapDecoder])
$sb = Await ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language 'en-US'))
$res = Await ($eng.RecognizeAsync($sb)) ([Windows.Media.Ocr.OcrResult])
$lines = foreach ($l in $res.Lines) {
  [pscustomobject]@{
    text  = $l.Text
    words = @(foreach ($wd in $l.Words) { $r = $wd.BoundingRect; [pscustomobject]@{ text = $wd.Text; x = [int]($cx + $r.X / $scale); y = [int]($cy + $r.Y / $scale); w = [int]($r.Width / $scale); h = [int]($r.Height / $scale) } })
  }
}
# Grid column starts: every report grid draws a filter funnel at the left edge of each column, in the row just under
# the captions. Scan that band of the ORIGINAL image for dark-pixel runs; each run start is a column start. This is
# what splits adjacent captions reliably (OCR alone merges "Total Unique Die" with "Total Die(s) Test").
$funnels = @()
$hw = $null; foreach ($l in $lines) { foreach ($wd in $l.words) { if ($wd.text -match '^(Lot|Count|Facility)$') { $hw = $wd; break } }; if ($hw) { break } }
if ($hw) {
  $img = [System.Drawing.Bitmap]::FromFile((Resolve-Path $image))
  $y0 = [Math]::Min($img.Height - 1, $hw.y + 17); $y1 = [Math]::Min($img.Height - 1, $hw.y + 30)
  $dark = New-Object bool[] $img.Width
  for ($x = 0; $x -lt $img.Width; $x++) { for ($y = $y0; $y -le $y1; $y++) { $p = $img.GetPixel($x, $y); if (($p.R + $p.G + $p.B) / 3 -lt 150) { $dark[$x] = $true; break } } }
  $img.Dispose()
  $x = 0
  while ($x -lt $dark.Length) {
    if ($dark[$x]) { $s = $x; while ($x -lt $dark.Length -and $dark[$x]) { $x++ }; if (($x - $s) -ge 4 -and ($x - $s) -le 16) { $funnels += $s } } else { $x++ }
  }
  $funnelBand = "$y0-$y1"
}
$json = [pscustomobject]@{ image = $image; funnels = @($funnels); funnelBand = $funnelBand; lines = @($lines) } | ConvertTo-Json -Depth 6 -Compress
[System.IO.File]::WriteAllText($out, $json, (New-Object System.Text.UTF8Encoding $false))
"ocr: $(@($lines).Count) lines, $(@($funnels).Count) columns -> $out"
