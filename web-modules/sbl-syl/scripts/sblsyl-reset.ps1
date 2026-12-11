# SBL/SYL suite reset - the ONLY write this suite performs on the database (Windows authentication, no stored password).
# QA owner rule (2026-11-26): delete only from SpcTemplate and SBYL_Rules, and only this suite's rules (SBLSYL-REG-*).
# The other SBL/SYL tables (SBYL_Rules_HoldData, SBYLRuleWithLimit, SpcTemplate_Log, SpcTemplateControlLimit,
# SpcTemplateResult, SpcTemplateResultSummary) are left as they are. The statements are fixed; no SQL is accepted.
param(
  [Parameter(Mandatory = $true)][string]$server,
  [Parameter(Mandatory = $true)][string]$database
)
$ErrorActionPreference = 'Stop'
$cn = New-Object System.Data.SqlClient.SqlConnection "Server=$server;Database=$database;Integrated Security=SSPI;Connect Timeout=15"
$cn.Open()
try {
  $tx = $cn.BeginTransaction()
  $q = $cn.CreateCommand(); $q.Transaction = $tx; $q.CommandTimeout = 120
  $q.CommandText = "delete from SpcTemplate where SBLSYLRuleId in (select ID from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%')"
  $t = $q.ExecuteNonQuery()
  $q.CommandText = "delete from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%'"
  $r = $q.ExecuteNonQuery()
  $tx.Commit()
  @{ SpcTemplate = $t; SBYL_Rules = $r } | ConvertTo-Json -Compress
} finally { $cn.Close() }
