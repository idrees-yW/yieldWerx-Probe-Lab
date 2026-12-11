# Desktop-verification expectations for SOURCE wafers only, derived independently from the die table
# (<program>_001), never from WAFER / BIN_SUMMARY (those are what the desktop shows). Read-only.
#   powershell -File source-expected.ps1 -facility "CUSTOMER X" -device 4670 -program PREBAKE -lot 73631 -wafers 1,2 -out expected.json
# Unit format: desktop-verify.mjs header. Semantics as pat/desktop-verification/expected.spec.ts summarise():
# total = dies in yield, tested = records with a bin, pass = good dies in yield, bins = records per bin.
param(
  [Parameter(Mandatory)][string]$facility,
  [Parameter(Mandatory)][string]$device,
  [Parameter(Mandatory)][string]$program,
  [Parameter(Mandatory)][string]$lot,
  [Parameter(Mandatory)][string]$wafers,
  [Parameter(Mandatory)][string]$out,
  [string]$server = $env:E2E_DB_SERVER,
  [string]$database = $env:E2E_DB_NAME,
  # Default: every active source row the desktop wafer list shows (probe 1, 2, ... and merged "M" of a re-probed
  # wafer, each with its own die rows). -finalOnly: just the final wafer per Wafer_ID (merged preferred).
  [switch]$finalOnly
)
if (-not $server) { $server = '192.168.0.4\ywsrv2019' }
if (-not $database) { $database = 'yW_idrees_19_license2' }
if ($program -notmatch '^[A-Za-z0-9_]+$') { throw "bad program '$program'" }
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$database;Integrated Security=True;ApplicationIntent=ReadOnly"
$cn.Open()
function Q($sql, $params) {
  $c = $cn.CreateCommand(); $c.CommandText = $sql
  foreach ($k in $params.Keys) { [void]$c.Parameters.AddWithValue($k, $params[$k]) }
  $t = New-Object System.Data.DataTable; $t.Load($c.ExecuteReader()); return ,$t
}
$units = @()
foreach ($wid in ($wafers -split ',')) {
  $wid = $wid.Trim()
  # final source wafer of this Wafer_ID: active, probe (>=1) or merged (-1); merged preferred, else highest probe
  $top = if ($finalOnly) { 'top 1' } else { '' }
  $w = Q @"
select $top w.Wafer_Sequence seq, w.Probing_Sequence ps, cast(w.IncludeInYield as int) iy from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence
 where l.Facility_ID = @f and l.Part_Type = @d and l.Program_Name = @p and l.Lot_ID = @l and w.Wafer_ID = @w and w.IsActive = 1
   and (w.Probing_Sequence >= 1 or w.Probing_Sequence = -1)
 order by case when w.Probing_Sequence = -1 then 0 else 1 end, w.Probing_Sequence desc
"@ @{ '@f' = $facility; '@d' = $device; '@p' = $program; '@l' = $lot; '@w' = $wid }
  if ($w.Rows.Count -lt 1) { throw "no source wafer for $lot / $wid" }
  foreach ($wr in $w.Rows) {
  $seq = [int]$wr.seq
  $psLabel = if ([int]$wr.ps -eq -1) { 'M' } else { [string]$wr.ps }
  $d = Q "select X, Y, PF_Flag pf, HBin_Number hb, SBin_Number sb, cast(IsIncludeInYield as int) iy, Site_Number site from $($program.ToLower())_001 where Wafer_Sequence = @s" @{ '@s' = $seq }
  $dies = @(); $hb = @{}; $sb = @{}; $total = 0; $pass = 0; $tested = 0; $passRec = 0; $fail = 0
  $passH = @{}; $failH = @{}; $passS = @{}; $failS = @{}
  foreach ($r in $d.Rows) {
    $pf = ([string]$r.pf).Trim().ToUpper(); $pf = if ($pf.StartsWith('P')) { 'P' } elseif ($pf.StartsWith('F')) { 'F' } else { '-' }
    $h = if ($r.hb -is [DBNull]) { $null } else { [int]$r.hb }
    $s = if ($r.sb -is [DBNull]) { $null } else { [int]$r.sb }
    $iy = [int]$r.iy; $site = if ($r.site -is [DBNull]) { $null } else { [int]$r.site }
    $dies += ,@([int]$r.X, [int]$r.Y, $h, $s, $pf, $iy, $site)
    if ($iy -eq 1) { $total++; if ($pf -eq 'P') { $pass++ } }
    if ($null -ne $h) { $tested++; $hb["$h"] = 1 + [int]$hb["$h"]; if ($pf -eq 'P') { $passH["$h"] = 1 } else { $failH["$h"] = 1 } }
    if ($null -ne $s) { $sb["$s"] = 1 + [int]$sb["$s"]; if ($pf -eq 'P') { $passS["$s"] = 1 } else { $failS["$s"] = 1 } }
    if ($pf -eq 'P') { $passRec++ } elseif ($pf -eq 'F') { $fail++ }
  }
  $units += [pscustomobject]@{
    waferSeq = $seq; facility = $facility; testProgram = $program; lot = $lot; waferId = $wid
    probeCount = $psLabel; source = $true; includeInYield = ([int]$wr.iy -eq 1)
    expected = [pscustomobject]@{
      total = $total; tested = $tested; pass = $pass; passRecords = $passRec; fail = $fail
      yield = $(if ($total) { 100.0 * $pass / $total } else { 0 })
      hardBins = $hb; softBins = $sb
      passBins = [pscustomobject]@{ hardBins = @($passH.Keys | Where-Object { -not $failH[$_] } | ForEach-Object { [int]$_ }); softBins = @($passS.Keys | Where-Object { -not $failS[$_] } | ForEach-Object { [int]$_ }) }
      dies = $dies
    }
  }
  }
}
$json = [pscustomobject]@{ phase = "source-$lot"; module = 'SOURCE'; at = (Get-Date).ToString('o'); wafers = @(); sources = $units } | ConvertTo-Json -Depth 8 -Compress
[System.IO.File]::WriteAllText($out, $json, (New-Object System.Text.UTF8Encoding $false))
"expected: $($units.Count) source wafer(s) -> $out"
