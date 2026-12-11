# Lot-completion helper (QA owner 2026-12-08): "lot completed" is LOT.WIP = 1. Features that act on lot completion
# (SPC "Alert on Lot Completion", and the same option in other modules) are tested by setting WIP from 0 to 1 and back.
#   -mode get : print the lot's WIP (read-only)
#   -mode set : set WIP to -value (0 or 1) on exactly one lot; only CUSTOMER X lots 73631 / 73632 are accepted,
#               and the update must touch exactly one row or it is rolled back. Prints before -> after.
# Only the WIP column of dbo.LOT is ever written. Server and database come from E2E_DB_SERVER / E2E_DB_NAME.
param([ValidateSet('get', 'set')][string]$mode = 'get', [int]$lotSequence, [ValidateSet(0, 1)][int]$value = 0)
$server = $env:E2E_DB_SERVER; $db = $env:E2E_DB_NAME
if (-not $server -or -not $db) { throw 'E2E_DB_SERVER and E2E_DB_NAME must be set' }
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$db;Integrated Security=SSPI;Connect Timeout=15"
$cn.Open()
try {
  $q = $cn.CreateCommand()
  $q.CommandText = "select Lot_ID, Facility_ID, Program_Name, Part_Type, WIP from LOT where Lot_Sequence = @s"
  [void]$q.Parameters.AddWithValue('@s', $lotSequence)
  $r = $q.ExecuteReader()
  if (-not $r.Read()) { $r.Close(); throw "no LOT row with Lot_Sequence $lotSequence" }
  $lot = $r['Lot_ID']; $fac = $r['Facility_ID']; $before = $r['WIP']; $desc = "$fac / $lot / $($r['Program_Name']) / $($r['Part_Type'])"
  $r.Close()
  if ($mode -eq 'get') { "lot $lotSequence ($desc): WIP=$before"; return }
  if ($fac -ne 'CUSTOMER X' -or @('73631', '73632') -notcontains $lot) { throw "refused: lot $lotSequence ($desc) is not a suite lot" }
  $t = $cn.BeginTransaction()
  $u = $cn.CreateCommand(); $u.Transaction = $t
  $u.CommandText = "update LOT set WIP = @v where Lot_Sequence = @s"
  [void]$u.Parameters.AddWithValue('@v', $value); [void]$u.Parameters.AddWithValue('@s', $lotSequence)
  $n = $u.ExecuteNonQuery()
  if ($n -ne 1) { $t.Rollback(); throw "refused: $n rows would change (expected 1); rolled back" }
  $t.Commit()
  "lot $lotSequence ($desc): WIP $before -> $value"
} finally { $cn.Close() }
