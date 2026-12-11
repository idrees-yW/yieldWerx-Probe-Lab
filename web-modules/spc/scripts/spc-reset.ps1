# SPC suite reset - the ONLY write this suite performs on the database (Windows authentication, no stored password).
# Deletes ONLY the SpcTemplate rows this suite created, by Id, as recorded in reports/spc-templates.json at creation
# time (the desktop does not keep the suite's Chart Title, so templates cannot be found by name). Only Yield templates
# without an SBL/SYL rule (SBLSYLRuleId is null) are accepted; every other row is refused. As for SBL/SYL (QA owner rule
# 2026-11-26), the other SPC tables are left as they are.
param(
  [Parameter(Mandatory = $true)][string]$server,
  [Parameter(Mandatory = $true)][string]$database,
  [Parameter(Mandatory = $true)][string]$ids
)
$ErrorActionPreference = 'Stop'
$list = @($ids -split ',' | Where-Object { $_ -match '^\d+$' } | ForEach-Object { [int]$_ })
if (-not $list.Count) { '{"SpcTemplate":0}'; exit 0 }
$in = ($list -join ',')
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$database;Integrated Security=SSPI;Connect Timeout=15"
$cn.Open()
try {
  $tx = $cn.BeginTransaction()
  $q = $cn.CreateCommand(); $q.Transaction = $tx; $q.CommandTimeout = 120
  $q.CommandText = "delete from SpcTemplate where Id in ($in) and SBLSYLRuleId is null"
  $t = $q.ExecuteNonQuery()
  $tx.Commit()
  @{ SpcTemplate = $t; ids = $in } | ConvertTo-Json -Compress
} finally { $cn.Close() }
