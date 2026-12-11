# Read-only DB helper for real-time uploads (no write statement anywhere). Prints one line of JSON.
#   -action process -name "<upload process name>"
#       the process's metadata settings ("Pick Parameters From"): per field its source (Constant / File Contents / ...),
#       field name, constant expression and regex; plus its scan folder and execution mode. No credential column is read.
#   -action wafers -facility F -device D -tp P -lot L
#       every Wafer_ID already in that lot (to follow the lot's existing wafer id format)
#   -action seq -facility F -device D -tp P -lot L -wafer W
#       {"seq": <latest Wafer_Sequence> | null}
#   -action history -name <file name> -wafer <size in MB>
#       FilesHistory rows with the same size or the same file name (process-meta.mjs loadedBefore decides by content)
# Reads at READ UNCOMMITTED: a polling read must never become a deadlock victim of the loader (seen 2026-12-03).
param([string]$action, [string]$name, [string]$facility, [string]$device, [string]$tp, [string]$lot, [string]$wafer)
$ErrorActionPreference = 'Stop'
$server = if ($env:E2E_DB_SERVER) { $env:E2E_DB_SERVER } else { '192.168.0.4\ywsrv2019' }
$db = if ($env:E2E_DB_NAME) { $env:E2E_DB_NAME } else { 'yW_idrees_19_license2' }
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$db;Integrated Security=True"
$cn.Open()
$c = $cn.CreateCommand()
$c.CommandText = 'SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED'
[void]$c.ExecuteNonQuery()
$c = $cn.CreateCommand()
function Rows($cmd) {
  $r = $cmd.ExecuteReader(); $out = @()
  while ($r.Read()) { $o = [ordered]@{}; for ($i = 0; $i -lt $r.FieldCount; $i++) { $o[$r.GetName($i)] = if ($r.IsDBNull($i)) { $null } else { $r.GetValue($i) } }; $out += [pscustomobject]$o }
  $r.Close(); , $out
}
switch ($action) {
  'process' {
    $fields = 'Facility', 'TestFacility', 'WorkCenter', 'DeviceType', 'ProgramName', 'LotId', 'WaferID'
    $cols = @('ProcessName', 'ToBeUploadedFilesPath', 'ScheduleType', 'LoaderType', 'AlsoScanSubDirectories')
    foreach ($f in $fields) { $cols += $f, "${f}FieldName", "${f}Expression", "${f}RegExpression", "${f}SkipCharacters" }
    $cols += 'AutoGenerateWaferID', 'ApplyWaferIDCharacterSettings'
    $c.CommandText = "select $(($cols | ForEach-Object { "[$_]" }) -join ', ') from UploadProcess where ProcessName = @n"
    [void]$c.Parameters.AddWithValue('@n', $name)
    $rows = Rows $c
    if ($rows.Count -ne 1) { throw "upload process '$name': $($rows.Count) rows" }
    $rows[0] | ConvertTo-Json -Compress
  }
  'wafers' {
    $c.CommandText = 'select distinct w.Wafer_ID from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = @f and l.Part_Type = @d and l.Program_Name = @p and l.Lot_ID = @l'
    foreach ($p in @(@('@f', $facility), @('@d', $device), @('@p', $tp), @('@l', $lot))) { [void]$c.Parameters.AddWithValue($p[0], $p[1]) }
    $ids = @((Rows $c) | ForEach-Object { [string]$_.Wafer_ID })
    ConvertTo-Json -InputObject $ids -Compress
  }
  'seq' {
    $c.CommandText = 'select top 1 w.Wafer_Sequence from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = @f and l.Part_Type = @d and l.Program_Name = @p and l.Lot_ID = @l and w.Wafer_ID = @w order by w.Wafer_Sequence desc'
    foreach ($p in @(@('@f', $facility), @('@d', $device), @('@p', $tp), @('@l', $lot), @('@w', $wafer))) { [void]$c.Parameters.AddWithValue($p[0], $p[1]) }
    $s = $c.ExecuteScalar()
    '{"seq":' + $(if ($s) { $s } else { 'null' }) + '}'
  }
  'history' {
    # loaded-file history (FilesHistory) rows that may be this same file: the same size (FileSize is MB with 6
    # decimals, bytes / 1048576), or the same name (also with a suffix the upload script added before .std)
    $c.CommandText = "select FileID, FileName, FileSize, FileStatus, ProcessNumber, convert(varchar, UploadedDate, 120) UploadedDate, FileLocation, FileMovedToLocation from FilesHistory where abs(try_cast(FileSize as float) - @s) < 0.0000015 or FileName = @n or left(FileName, len(@b)) = @b"
    [void]$c.Parameters.AddWithValue('@s', [double]$wafer)
    [void]$c.Parameters.AddWithValue('@n', $name)
    [void]$c.Parameters.AddWithValue('@b', ($name -replace '\.std$', '') + '_')
    $rows = Rows $c
    ConvertTo-Json -InputObject @($rows) -Compress -Depth 3
  }
  default { throw "unknown -action '$action' (process | wafers | seq | history)" }
}
$cn.Close()
