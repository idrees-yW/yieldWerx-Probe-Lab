# Manual GDBN threshold search vs GDBN_Explained.pdf: calculation evidence (4.2.27.22023, 2026-11-24)

**Setup**
- Rule GDBN-REG-Rule-TP: Gross only, filter ID 1 (3x3 kernel 1,2,1~0,2,4~3,7,1; sum of weights 21), Bin(s) to Pass = All Pass Bins.
- Initial SFM Gross Filtering Threshold 0.3; Match Ratio Optimization Selection = Max Matching Ratio.
- Source data: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632 (identical data per wafer number).

**Method (GDBN_Explained.pdf)**
- SFM = sum(w * a) / sum(w) over the dies present in the window; Minimum Die 4.
- A die is flagged when SFM < threshold. G = flagged original fail; G1 = flagged original pass.
- MR = G / (G + G1). Max MR = the highest threshold that gives the best MR.
- Thresholds tried from 0.3 upward, step 1/21 (the build's step) and 1/32 (the PDF example's step).

**Single wafer: lot 73631 wafer 2 (source 1075 → MG 4954)**

| Threshold | MR | G1 (GDBN) dies |
| --- | --- | --- |
| 0.3000 (initial) | 0.500 | 30,21 |
| 0.3476 (Max MR) | 0.714 | 4,14 and 30,21 |

- App result: only 30,21 re-binned to 111/112. Die 4,14 (SFM 0.3333) stays a pass die.
- MG Good_Count is 681; the expected value is 680.

**All 20 wafers selected (Save All), by reading of the PDF**

| Reading | Threshold | Wafers matching the app |
| --- | --- | --- |
| per wafer, step 1/21 | 0.3 or 0.3476 | 16 / 20 |
| per wafer, step 1/32 | 0.3 to 0.456 | 14 / 20 |
| pooled 20 wafers, step 1/21 | 0.3476 (MR 0.823 vs 0.767 at 0.3) | 12 / 20 |
| pooled 20 wafers, step 1/32 | 0.3313 (MR 0.790 vs 0.767) | 18 / 20 |
| **initial 0.3, no search** | 0.3 | **20 / 20** |

Wafers that differ from the PDF result:
- wafer 2 of both lots: die 4,14 not re-binned (MG 4841 / 4851, 4954 single).
- wafer 4 of both lots: die 31,21 not re-binned (MG 4843 / 4853).

Reproduced with the Test Program policy and the Device policy, and with Save All on all 10 wafers of lot 73631 (TC-GDBN-REG-019 and TC-GDBN-REG-027).

**Oracle check:** the oracle reproduces the PDF's own example wafer: 192/192 SFM cells and all 4 worked selections.
