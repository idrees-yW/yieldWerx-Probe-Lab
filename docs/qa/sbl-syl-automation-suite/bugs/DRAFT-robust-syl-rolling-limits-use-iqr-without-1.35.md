# DRAFT — SBL/SYL robust rule: SYL limits recalculated after every 6 wafers use the IQR as sigma (not IQR ÷ 1.35), so the SYL1/SYL2 limits are 35% wider than the rule's own method

- **Status:** FILED as YWPD-38345 (2026-11-27), reproduced again on 2026-11-27 with screenshots (evidence/2026-11-27-robust-syl-chart.png).
- **Module / screen:** Web › Closed Loop Monitoring › SBL/SYL › SBL/SYL Rules ("Use Robust Statistics Calculation" on the SYL tab) → Realtime SBL/SYL chart
- **Build:** 4.2.27.22023 (web localhost:9090, SPC API27 :13020). **Database:** yW_idrees_19_license2
- **Found during:** SBL/SYL regression, independent-oracle check of the robust rule `SBLSYL-REG-CX-ROBUST`, 2026-11-26
- **Proposed severity:** blocker (wrong business data, per the project rule). The limits look plausible but are too wide, so wafers that breach the robust SYL1/SYL2 limits are not flagged and no alarm e-mail is sent.
- **Frequency:** 17 / 17 recalculated SYL points. Every recalculation block is affected.
- **RCA status:** not started (behaviour inferred from stored values; no code read).

## Steps to reproduce
1. SBL/SYL Rules › New SBL/SYL Rule. Parameter: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, bins 0 (pass) and 1, 2 (fail), Monitor By Wafer.
2. SYL tab: tick **Use Robust Statistics Calculation**. Keep Initial SYL Median 95, Interquartile Range 0.675, Sigma SYL1 −3, SYL2 −4, and Re-Calculate SYL After Every **6** wafers.
3. Click **Calculate**. It shows `SYL1 :93.50, SYL2 :93.00`, which is 95 − 3 × 0.675/1.35, so the dialog divides the IQR by 1.35. Save, then EXECUTE.
4. Open the SYL template's View Chart and read the SYL1/SYL2 limits after each block of 6 points (or query V_BI_SBLSYL, see below).

## Expected
Each recalculated limit = median(previous 6 yields) − |σ| × IQR(previous 6) **/ 1.35**. This is the same method the Calculate dialog uses, and the same one the robust **SBL** recalculation uses, which divides by 1.35 and matches.

## Actual
The recalculated SYL limits use the IQR itself as sigma:

| Block (points) | Previous 6 yields (%) | Median | IQR | Stored SYL1 / SYL2 | With IQR ÷ 1.35 (expected) | With raw IQR (matches stored) |
|---|---|---|---|---|---|---|
| 7–12 | 91.768 ×3, 92.038 ×3 | 91.903 | 0.270 | **91.093 / 90.823** | 91.303 / 91.103 | 91.093 / 90.823 |
| 13–18 | 91.498 ×3, 91.633 ×2, 90.823 | 91.498* | — | **90.586 / 90.282** | 90.823 / 90.598 | 90.586 / 90.282 |
| 19–23 | 90.823, 94.197 ×2, 92.443 ×2, 91.498 | 92.443 | 2.868 | **83.839 / 80.971** | 86.070 / 83.946 | 83.839 / 80.971 |

\*Quartiles at position (n+1)p, the method that reproduces the dialog's IQR (1.507 for SBL).

For comparison, the robust SBL template of the same rule recalculates with IQR ÷ 1.35. Its blocks 7–12 and 13–18 match the oracle to ±0.004.

## Impact
The SYL1 band is 35% wider than intended (1/1.35). In block 19–23 the SYL1 limit is 83.839 instead of 86.070, so a wafer at 85% yield passes instead of being flagged for engineering disposition.

## Evidence
- `web-modules/gdbn/reports/sbl-syl-recon/flow-sblsyl-reg-cx-robust/`: rule creation, Calculate dialog and charts (screenshots, log.json)
- Oracle: `web-modules/gdbn/adhoc/sbl-syl-oracle.ts SBLSYL-REG-CX-ROBUST` (output: 17 SYL `FAIL … point` lines)

## DB queries
```sql
-- rule settings
select Rule_Name, IsSylRobustStatisticsCalculation, InitialSYLMedianValue, InitialSYLIQRValue, SYLSignamValue, SYL2SignamValue, SYLNoOfData
  from SBYL_Rules where Rule_Name = 'SBLSYL-REG-CX-ROBUST';
-- stored per-point limits in chart order
select DataOrder, LOT_ID, WAFER_ID, ACTUAL_YIELD, YW_SYL1_LIMIT_VALUE, YW_SYL2_LIMIT_VALUE, SBL_SYL_FLAG
  from V_BI_SBLSYL where ALARM_INFO = 'SBLSYL-REG-CX-ROBUST' and ALARM_TYPE = 'SYL By Wafer' order by DataOrder;
```
