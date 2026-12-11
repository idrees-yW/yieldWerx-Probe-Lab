# Web-wafer helper for the PAT / GDBN / SWM regression suites (database side).
#   -mode count : print "<webWafers> <foreignDeleteMarks>" (read-only)
#   -mode mark  : set Wafer_ID='delete' on every web wafer, committing only when the row count equals -expect
# Web wafers are the ones the web modules generate: Probing_Sequence -2 (P), -3 (G), -4 (Z), -5 (MP), -6 (MG),
# -7 (MZ), -8, -10, -12, -13. Source wafers (>= -1) are never touched.
# -uploads <seq,seq,...>: also include these test-uploaded real-time wafers (source wafers re-uploaded under a new
#   wafer id 51-99 in CUSTOMER X lots 73631/73632; QA owner real-time rule 2026-11-24; or AUTO_WAFER_* = a re-dropped
#   file name the Upload Service loaded under an auto id, 2026-12-01). Anything else is never touched.
# Server and database come from E2E_DB_SERVER / E2E_DB_NAME (Windows authentication).
param([ValidateSet('count', 'mark', 'activity')][string]$mode = 'count', [int]$expect = -1, [string]$uploads = '', [switch]$uploadsOnly)
$server = $env:E2E_DB_SERVER; $db = $env:E2E_DB_NAME
if (-not $server -or -not $db) { throw 'E2E_DB_SERVER and E2E_DB_NAME must be set' }
$web = 'Probing_Sequence in (-2, -3, -4, -5, -6, -7, -8, -10, -12, -13)'
if ($uploads) {
  if ($uploads -notmatch '^\d+(,\d+)*$') { throw '-uploads must be a comma list of Wafer_Sequence numbers' }
  # a wafer id outside 51-99 ("--new-wafer auto" = next free id, QA owner 2026-12-04) qualifies only when a file
  # dropped by shared/realtime/upload-service.mjs (name ends _<wafer>_..._<8-char base36 time>.std) carries that wafer id
  # an upload already marked Wafer_ID='delete' still counts as present: the 2026-11-26 desktop step failed after the
  # mark and the count fell to 0 ("none left") while the 3 wafers stayed active and polluted the PAT seed data
  $up = "((Wafer_Sequence in ($uploads) and Probing_Sequence >= -1 and (TRY_CAST(Wafer_ID as int) between 51 and 99 or Wafer_ID like 'SPC%' or Wafer_ID like 'AUTO[_]WAFER[_]%' or Wafer_ID = 'delete' or exists (select 1 from FilesHistory fh where fh.FileName like '%[_]' + WAFER.Wafer_ID + '[_]%[_][0-9a-z][0-9a-z][0-9a-z][0-9a-z][0-9a-z][0-9a-z][0-9a-z][0-9a-z].std')) and Lot_Sequence in (select Lot_Sequence from LOT where Facility_ID = 'CUSTOMER X' and Lot_ID in ('73631', '73632'))))"
  $web = if ($uploadsOnly) { $up } else { "($web or $up)" }
}
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$db;Integrated Security=SSPI;Connect Timeout=15"
$cn.Open()
try {
  $q = $cn.CreateCommand()
  if ($mode -eq 'count') {
    $q.CommandText = "select (select count(*) from WAFER where $web), (select count(*) from WAFER where Wafer_ID = 'delete' and not ($web))"
    $r = $q.ExecuteReader(); [void]$r.Read(); "$($r.GetInt32(0)) $($r.GetInt32(1))"; $r.Close()
    return
  }
  if ($mode -eq 'activity') {
    # read-only snapshot of in-flight work: web wafer count, newest WAFER row, unprocessed PAT/GDBN dashboard jobs of the
    # last 30 minutes (ERROR rows excluded: they never complete). Deleting is only safe when this stays unchanged.
    $q.CommandText = "select (select count(*) from WAFER where Probing_Sequence <= -2), (select isnull(max(Wafer_Sequence),0) from WAFER), " +
      "(select count(*) from PAT_Dashboard where isnull(IsProcessed,0) = 0 and isnull(Status,'') <> 'ERROR' and Date_Modified > dateadd(minute,-30,getdate())), " +
      "(select count(*) from GDBN_Dashboard where isnull(IsProcessed,0) = 0 and isnull(Status,'') <> 'ERROR' and Date_Modified > dateadd(minute,-30,getdate()))"
    $r = $q.ExecuteReader(); [void]$r.Read(); "$($r.GetInt32(0)) $($r.GetInt32(1)) $($r.GetInt32(2)) $($r.GetInt32(3))"; $r.Close()
    return
  }
  if ($expect -lt 0) { throw 'mark needs -expect <count>' }
  $tx = $cn.BeginTransaction(); $q.Transaction = $tx
  $q.CommandText = "update WAFER set Wafer_ID = 'delete' where $web"
  $n = $q.ExecuteNonQuery()
  if ($n -eq $expect) { $tx.Commit(); "committed $n" } else { $tx.Rollback(); throw "ROLLED BACK: $n rows, expected $expect" }
} finally { $cn.Close() }
