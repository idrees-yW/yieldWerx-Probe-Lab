# DRAFT — Manual PAT Histogram/Trend: POST PAT BIN DISTRIBUTION reports Pass 341 (46.02%) where the wafer has 683 (92.17%)

- **Status:** filed by the QA owner as Jira **YWPD-27058** (Highest), 2026-11-18: "The yield in Histogram and Trend tab is not same as it is in Wafer Map tab and Summary tab".
- **Module / screen:** yW Web PAT › Manual PAT › result page, Histogram and Trend tabs
- **Build:** 4.2.27.22022 (footer)
- **Related case:** TC-PAT-REG-026 (@YWPD-TC-11053), tagged `@known-defect:YWPD-27058`
- **Proposed severity:** blocker class. A displayed pass count and percentage disagree with the wafer's real counts.
- **RCA status:** symptom located (see "DB facts").
- **Correction (QA owner 2026-11-18):** the Histogram and Trend charts appear only after the user ticks a parameter in PAT LIMITS. That is expected behaviour, not part of this defect. The earlier "no Yield shown" note was our missing tick and has been removed.
- **Previous release:** no screenshots from an earlier release exist. TC-026 had not run before 2026-11-17.

## Steps to reproduce
1. Manual PAT: Facility `CUSTOMER X`, Test Program `PREBAKE`, Lot `73631`, Wafer `7`, Policy `PAT-REG-CX-POL-STATIC-TP`. Click **RUN PAT**, then **EXECUTE**.
2. Open **Wafer Map** and **Summary**.
3. Open **Histogram**, tick test `800` in PAT LIMITS, and read POST PAT BIN DISTRIBUTION.
4. Open **Trend**, tick test `800`, and read POST PAT BIN DISTRIBUTION.

## Expected
The same as Wafer Map and Summary:
- Pass 683 (92.17%)
- Pre PAT Fails 45 (6.07%)
- PAT Fails 2 (0.27%)

## Actual
- **Wafer Map:** POST PAT WAFER "Yield: 92.17% Pass Count: 683". Bin distribution 92.17% 683 / 6.07% 45 / 0.27% 2.
- **Summary:** Total 741 / 683 / 92.17.
- **Histogram and Trend (test 800 ticked):** POST PAT BIN DISTRIBUTION **Pass 341 (46.02%)**, 6.07% 45, 0.27% 2.

## DB facts (prebake_001, Wafer_Sequence 1082)
- 741 dies are included in yield; 685 have PF_Flag 'P'.
- Only **343** pass dies have a value for test 800.1 (column T1).
- 343 = 341 + 2: the "Pass" bar counts only pass dies measured for the ticked test.
- The bar still divides by all 741 dies, so 342 good dies are missing (46.02 + 6.07 + 0.27 = 52.36%).

## Evidence (`../evidence/`)
- `2026-11-18-tc026-wafermap.png`
- `2026-11-18-tc026-summary.png`
- `2026-11-18-tc026-histogram-after-tick.png` (captured while still rendering; the values are in the log)
- `2026-11-18-tc026-trend-after-tick.png` (shows "46.02% 341")
- `2026-11-18-diag.log` (section diag-026)
