# Read-only: the Wafer_Sequence of an uploaded wafer (CUSTOMER X / 4670 / <tp> / <lot> / <wafer>), and the latest
# FilesHistory status for its staged file. Prints "SEQ=<n>" when found, "STATUS=<FileStatus>" otherwise.
param([string]$lot, [string]$tp, [string]$wafer)
$server = if ($env:E2E_DB_SERVER) { $env:E2E_DB_SERVER } else { '192.168.0.4\ywsrv2019' }
$db = if ($env:E2E_DB_NAME) { $env:E2E_DB_NAME } else { 'yW_idrees_19_license2' }
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$db;Integrated Security=True"
$cn.Open()
$c = $cn.CreateCommand()
$c.CommandText = "select top 1 w.Wafer_Sequence from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = 'CUSTOMER X' and l.Part_Type = '4670' and l.Program_Name = @tp and l.Lot_ID = @lot and w.Wafer_ID = @w order by w.Wafer_Sequence desc"
[void]$c.Parameters.AddWithValue('@tp', $tp); [void]$c.Parameters.AddWithValue('@lot', $lot); [void]$c.Parameters.AddWithValue('@w', $wafer)
$s = $c.ExecuteScalar()
if ($s) { "SEQ=$s" } else {
  $c2 = $cn.CreateCommand()
  $c2.CommandText = "select top 1 FileStatus from FilesHistory where FileName like @f order by FileID desc"
  [void]$c2.Parameters.AddWithValue('@f', "%_$($lot -replace '73632','73631')_$($wafer)_%")
  "STATUS=" + $c2.ExecuteScalar()
}
$cn.Close()
