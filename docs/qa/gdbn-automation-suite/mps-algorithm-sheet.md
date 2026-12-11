# MPS GDBN / GDBN-Z algorithm sheet (QA owner, 2026-11-27)

Source: "GDBN-GDBNZ MPS_ALGORITHMS1.csv", provided by the QA owner on 2026-11-27 for the GDBN regression. Use it with
[sfm-algorithm.md](sfm-algorithm.md) to re-check whether the logged GDBN issues are genuine.

## Terms used in the sheet
- **Filter = Weight**, **Threshold = Limit**.
- Neighbourhood of the die under test **X**: the 3 × 3 block. **A** = edge neighbours (weight 2), **B** = corner
  neighbours (weight 1), and X itself has weight 4:

  ```
  B A B      1 2 1
  A X A  ->  2 4 2
  B A B      1 2 1
  ```
- **Binary**: 1 = good die, 0 = bad die. **M** = missing position (off the wafer, or no die).
- **Product Sum** = Σ weight × binary over the present positions.
- **Weight Sum** = Σ weight over the **present** positions only. Missing (M) positions are left out of both sums.
- **SFM** = Product Sum / Weight Sum. With the threshold at 0.75, a die whose SFM is below the threshold fails.

## Worked examples in the sheet

| Case | Binary (rows) | Product / Weight | SFM | At threshold 0.75 |
|---|---|---|---|---|
| Condition A, full neighbourhood | 1 0 1 / 1 1 0 / 1 1 1 | 12 / 16 | 0.75 | not below the threshold |
| Condition A, edge die, 3 missing (bottom row M) | 1 0 1 / 1 1 0 / M M M | 8 / 12 | 0.67 | **fails** ("Condition A will be met") |
| Edge die, 3 missing, right column variant | 1 0 1 / 1 1 1 / M M M | 10 / 12 | 0.83 | passes |
| Condition B, full neighbourhood | 0 0 0 / 1 1 1 / 1 1 1 | 12 / 16 | 0.75 | not below the threshold |
| Condition B, edge die, 3 missing | 0 0 0 / 1 1 1 / M M M | 8 / 12 | 0.67 | **fails**. Sheet note: "for this case, based on the condition of MPS should be passing but when undergone yW algorithm will fail" |
| Condition B, edge die, 3 missing, right variant | 1 0 0 / 1 1 1 / M M M | 9 / 12 | 0.75 | not below the threshold |
| Edge die, 5 missing (corner) | 1 0 M / 0 1 M / M M M | 5 / 9 | 0.55 | fails |
| Edge die, 5 missing (bottom + sides) | 0 0 0 / M 1 M / M M M | 4 / 8 | 0.50 | fails |

## What to check in the GDBN regression
1. For full neighbourhoods, the application's GDBN result equals SFM = Σ(w·b) / Σw with the 1-2-1 / 2-4-2 / 1-2-1 weights.
2. For **edge dies**, the weight sum must exclude the missing positions. The sheet's Condition B note says MPS expects a
   pass where the yieldWerx algorithm fails. Record which behaviour the application shows, and whether the logged GDBN
   issues are explained by this edge-die difference rather than by a defect.

## Result: GDBN regression of 2026-11-29 (40 automation G wafers, CUSTOMER X PREBAKE, 4.2.27.22023)
Script: `web-modules/gdbn/adhoc/mps-sheet-check.ts`. Output: `web-modules/gdbn/reports/mps-sheet-check-2026-11-29.txt`.

| Measure | Value |
|---|---|
| G wafers checked | 40 |
| GDBN dies (source pass dies turned to GDBN fail) | 16 |
| … edge dies (3×3 window with missing positions) | 12 |
| … edge dies that would **pass** if the missing positions counted as good (MPS reading) | **8** |
| Wafers whose flags fit one gross 3×3 threshold | 34 / 40 |

1. **Edge-die difference (sheet's Condition B): confirmed live.** The application computes SFM with missing positions excluded from both sums, the formula in sfm-algorithm.md. It therefore flags edge dies that the MPS reading would pass. Examples:
   - lot 73631 wafer 10, die 7,10: yW 0.467 / MPS 0.500;
   - wafer 4, die 43,10: yW 0.700 / MPS 0.813;
   - wafer 8, die 17,21: yW 0.571 / MPS 0.625.

   Whether this is a defect depends on which method is the requirement. The application consistently follows the documented yW algorithm.
2. **Resolved: the rule's kernel is not the standard one.** Rule GDBN-REG-Rule-TP (id 142) is gross-only and uses filter id 1, "Gross(3 * 3)". In this database that filter stores `1,2,1~0,2,4~3,7,1`, not the standard `1,2,1~2,4,2~1,2,1` of the MPS sheet and the GDBN PDF. Re-run with the stored kernel (`MPS_KERNEL=app`, `reports/mps-sheet-check-2026-11-29-appkernel.txt`):
   - **40 / 40 wafers fit one threshold**, so the application applies its configured filter consistently with the missing-excluded formula;
   - 6 of the 12 flagged edge dies would pass under the MPS "missing counts as good" reading.

   **Action for the QA owner:** confirm whether filter 1 should hold the standard 1-2-1 / 2-4-2 / 1-2-1 weights. A modified default filter changes every GDBN result that uses it, and the MPS comparison assumes the standard kernel.
3. **TC-GDBN-REG-019 (Manual GDBN), tagged `@known-defect:YWPD-36811`, passed in this run** ("expected to fail, but passed"), while YWPD-36811 is still To Do in Jira. Re-check whether the Manual GDBN threshold search now runs on 22023.
