# Read-only query against the yieldWerx QA database (Windows authentication, no stored password).
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File ywdb-query.ps1 "select ..."
# Refuses anything but a single SELECT, and rolls back regardless, so nothing can be changed.
param(
  [Parameter(Mandatory = $true)][string]$sql,
  [string]$server = '192.168.0.4\ywsrv2022',
  [string]$database = 'yW_idrees_srv22'
)
$ErrorActionPreference = 'Stop'
$clean = ($sql -replace '--[^\r\n]*', '' -replace '/\*[\s\S]*?\*/', '').Trim().TrimEnd(';')
if ($clean -notmatch '^(?is)\s*(select|with)\b') { throw 'Refused: only SELECT queries are allowed.' }
# Keyword and statement checks run on the query with its string literals blanked, so a quoted
# value such as 'PAT-REG-CX-DELETE-SPARE' is not mistaken for a DELETE statement.
$code = $clean -replace "'(?:[^']|'')*'", "''"
if ($code -match '(?i)\b(insert|update|delete|merge|drop|alter|create|truncate|exec|execute|grant|revoke|deny|backup|restore|shutdown|dbcc|into)\b') { throw 'Refused: the query contains a write or admin keyword.' }
if ($code -match ';') { throw 'Refused: only one statement is allowed.' }

$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$database;Integrated Security=SSPI;ApplicationIntent=ReadOnly;Connect Timeout=15"
$cn.Open()
try {
  $tx = $cn.BeginTransaction()
  $cmd = $cn.CreateCommand(); $cmd.Transaction = $tx; $cmd.CommandText = $clean; $cmd.CommandTimeout = 120
  $t = New-Object System.Data.DataTable
  (New-Object System.Data.SqlClient.SqlDataAdapter $cmd).Fill($t) | Out-Null
  $tx.Rollback()
  # Fast JSON (same values as ConvertTo-Json: DBNull -> null, dates as \/Date(ms)\/), always an array
  Add-Type -AssemblyName System.Web.Extensions
  $cols = @($t.Columns | ForEach-Object { $_.ColumnName })
  $list = New-Object 'System.Collections.Generic.List[object]' ($t.Rows.Count)
  foreach ($r in $t.Rows) {
    $d = New-Object 'System.Collections.Generic.Dictionary[string,object]'
    for ($i = 0; $i -lt $cols.Count; $i++) { $v = $r[$i]; if ($v -is [System.DBNull]) { $v = $null }; $d[$cols[$i]] = $v }
    $list.Add($d)
  }
  $js = New-Object System.Web.Script.Serialization.JavaScriptSerializer
  $js.MaxJsonLength = [int]::MaxValue
  if ($list.Count) { $js.Serialize($list) }
} finally { $cn.Close() }
