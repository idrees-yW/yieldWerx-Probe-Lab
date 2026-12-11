# Down Grade + APPLY OTHER LOTS/WAFERS + SAVE ALL TO YIELDWERX: per-wafer evidence (4.2.27.22023, 2026-11-24)

**Flow:**
1. Manual GDBN / GDBN-Z: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, all 20 wafers of lots 73631 and 73632, policy GDBN-REG-Policy-TP.
   - Rule GDBN-REG-Rule-TP: Gross, filter ID 1, initial threshold 0.3, Max Matching Ratio.
2. Calculate.
3. Down Grade / Scrap Die on lot 73631 wafer 1: pass dies 26,0 and 27,0.
4. APPLY OTHER LOTS/WAFERS ("Down Grading applied to all other lots and wafers").
5. SAVE ALL TO YIELDWERX.

The baseline is a plain SAVE ALL of the same sources, without Down Grade or APPLY. Lots 73631 and 73632 hold identical data, so the MG numbers are given as 73631 / 73632.

| Wafer | MG after APPLY | 26,0 / 27,0 | GDBN dies in baseline | GDBN dies after APPLY | Good_Count vs die-table pass | BIN_SUMMARY h vs die table |
|---|---|---|---|---|---|---|
| 1 | 5398 / 5408 | P→111 / P→111 | none | none | 678 = 678 | ok |
| 2 | 5399 / 5409 | P→111 / P→111 | 30,21 | **missing** | 680 = 680 | ok |
| 3 | 5400 / 5410 | P→111 / P→111 | 14,1 | **missing** | 676 = 676 | ok |
| 4 | 5401 / 5411 | F(bin 1)→111 / P→111 | 43,10 | **missing** | **677 vs 678** | **bin 0 −1, bin 1 +1** |
| 5 | 5402 / 5412 | F(bin 1)→111 / P→111 | none | none | **671 vs 672** | **bin 0 −1, bin 1 +1** |
| 6 | 5403 / 5413 | F(bin 4)→111 / P→111 | none | none | **696 vs 697** | **bin 0 −1, bin 4 +1** |
| 7 | 5404 / 5414 | P→111 / P→111 | 17,21 and 30,21 | **missing** | 683 = 683 | ok |
| 8 | 5405 / 5415 | P→111 / P→111 | 17,21 | **missing** | 676 = 676 | ok |
| 9 | 5406 / 5416 | F(bin 99)→111 / P→111 | 17,21 | **missing** | **678 vs 679** | **bin 0 −1, bin 99 +1** |
| 10 | 5407 / 5417 | P→111 / P→111 | none | none | 671 = 671 | ok |

**Baseline MG wafers:**
- lot 73631: 5388–5397 (TC-GDBN-REG-027)
- lot 73632: 5357–5366 (TC-GDBN-REG-019)

**Re-binning a fail die at an applied position to 111 is correct behaviour** (QA owner, 2026-11-24). The defects are:
- the lost GDBN dies,
- Good_Count / BIN_SUMMARY counting that fail die as a lost pass die.
