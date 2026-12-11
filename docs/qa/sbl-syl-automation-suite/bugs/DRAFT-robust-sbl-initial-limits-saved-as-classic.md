# DRAFT — SBL/SYL robust rule: the SBL limits used for the first 6 wafers are the classic Mean + σ·Stdev values, not the robust values the Calculate dialog showed

- **Status:** FILED as YWPD-38344 (2026-11-27), reproduced again on 2026-11-27 with screenshots (evidence/2026-11-27-robust-sbl-calculate-popup.png, 2026-11-27-robust-sbl-chart.png).
- **Module / screen:** Web › SBL/SYL Rules › New SBL/SYL Rule › SBL tab ("Use Robust Statistics Calculation", Calculate) → SBL template chart
- **Build:** 4.2.27.22023. **Database:** yW_idrees_19_license2
- **Found during:** SBL/SYL regression, oracle check of `SBLSYL-REG-CX-ROBUST`, 2026-11-26
- **Proposed severity:** blocker (wrong business data, per the project rule). The first sample of wafers is judged against limits the user did not choose: 6.148/6.858 instead of 7.870/8.986, so they are tighter and raise more SBL alarms.
- **Frequency:** 6 / 6 initial SBL points of the robust rule.
- **RCA status:** not started.

## Steps to reproduce
1. New SBL/SYL Rule. CUSTOMER X / WAFER SORT / 4670 / PREBAKE, bins 0 (P), 1 and 2 (F), Monitor By Wafer, last 3 wafers for the mean.
2. SBL tab: tick **Use Robust Statistics Calculation**, Sigma SBL1 3, SBL2 4. Click **Calculate**.
   The Wafer Bins Details shows Median 4.521, IQR 1.507, **SBL1 Value 7.87, SBL2 Value 8.986** (= 4.521 + k × 1.507/1.35).
3. Save, then EXECUTE. Open the SBL template's View Chart, or query V_BI_SBLSYL.

## Expected
The first 6 points (before the first recalculation) are judged against SBL1 7.870 / SBL2 8.986, the robust values the dialog displayed for this robust rule.

## Actual
The first 6 points carry **SBL1 6.148 / SBL2 6.858**. These equal the classic values of the same data (Mean 4.018 + 3 × Stdev 0.71), the numbers the dialog shows when robust is **not** ticked.
The SYL side of the same rule does use its robust initial values (93.50 / 93.00), so only the SBL side is affected.

## Evidence
- `web-modules/gdbn/reports/sbl-syl-recon/flow-sblsyl-reg-cx-robust/03-sbl.png` (dialog with 7.87 / 8.986) and `log.json`
- Oracle `web-modules/gdbn/adhoc/sbl-syl-oracle.ts SBLSYL-REG-CX-ROBUST`: `FAIL SBL By Wafer point 1 … stored 6.148/6.858 | oracle 7.869/8.985`

## DB queries
```sql
select Rule_Name, IsSblRobustStatisticsCalculation, SBLSignamValue, SBL2SignamValue, CalculateSBLMeanLastNoOfDataValues
  from SBYL_Rules where Rule_Name = 'SBLSYL-REG-CX-ROBUST';
select top 6 DataOrder, LOT_ID, WAFER_ID, ACTUAL_YIELD, YW_SBL1_LIMIT_VALUE, YW_SBL2_LIMIT_VALUE
  from V_BI_SBLSYL where ALARM_INFO = 'SBLSYL-REG-CX-ROBUST' and ALARM_TYPE = 'SBL By Wafer' order by DataOrder;
```
