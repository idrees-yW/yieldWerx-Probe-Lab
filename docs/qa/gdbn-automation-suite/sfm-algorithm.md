# GDBN / SFM calculation — oracle reference

Source: "GDBN_Explained.pdf" (yieldWerx, 2015), supplied by the QA owner (Muhammad Idrees) on
2026-11-17 as the authority for the GDBN which-die oracle. This file restates it for the oracle;
where the PDF is silent the gap is listed at the end and must be settled from observation, not guessed.

## 1. Binary map
- **Yield Bin selection** ("Bin(s) to Pass" / All Pass Bins): die in a pass (yield) bin → 1, every other die → 0.
- **Specific Fail Bin selection**: die in the selected fail bin(s) → 0, every other die (including other fail bins) → 1.
- "Original failed die" = binary 0; "original passed die" = binary 1.

## 2. SFM value (Gross)
For each die, centre the filter on it:
`SFM = Σ(w_i · a_i) / Σ(w_i)`, both sums only over window positions where a die exists
(off-wafer / empty positions are excluded from BOTH sums, e.g. 6/13 at the edge).
Default filters: 3×3 `[1 2 1; 2 4 2; 1 2 1]`; 5×5 `[1 2 3 2 1; 2 3 4 3 2; 3 4 5 4 3; 2 3 4 3 2; 1 2 3 2 1]`.
User filters come from GDBN Filters (stored "a,b,c~d,e,f~..." rows).
**Minimum Die for SFM Gross Filtering** = minimum dies present in the window for an SFM value to be computed (default 4).

## 3. SFM value (Repeater)
Same formula, but the neighbours are the dies at the **same position in the neighbouring reticle / probe fields**:
with Repeater Field Size r×c, the neighbour offsets are multiples of (c in X, r in Y) — e.g. 2×2 field → neighbours at ±2.
Minimum Die for SFM Repeater Filtering applies the same way.

## 4. Threshold → classification
A die is flagged when `SFM < threshold`.
- Gross: flagged & original fail → **G**; flagged & original pass → **G1**.
- Repeater: flagged & original fail → **R**; flagged & original pass → **R1**.
- Merged: G+R → **GR**; G1+R → **G1R**. Not flagged → keeps 0 / 1.
GDBN (good die in bad neighbourhood) = G1, R1, G1R — these pass dies are re-binned to the GDBN fail bin.

## 5. Threshold search (iterations)
Thresholds start at the rule's Initial SFM Gross / Repeater Filtering Threshold (defaults 0.2 / 0.0625)
and increase per iteration (the app shows "SFM Wafer Map (First N iterations)" with each threshold).
PDF examples fit gross step 0.03125 and repeater step 0.015625 — **confirm the step from the app's
SFM Wafer Map labels**; do not assume.

For each candidate:
- captured = G + R + GR; mistaken = G1 + R1 + G1R
- Match Ratio MR = captured / (captured + mistaken)
- GDBN_percent = (G1 + R1) / (G + R)
- GDBN_Loss = (G1 + R1) / dies per wafer
- GDBN_Yield = Yield − GDBN_Loss

Match Ratio Optimization Selection picks the threshold:
1. **Max Matching Ratio** — highest threshold with the maximum MR (MR = 1 if reachable).
2. **Match Ratio Target** (default 0.95) — min |MR − target|.
3. **GDBN Percent Target** (default 0.05) — min |GDBN_percent − target|.
4. **GDBN Loss Target** (default 0.025) — min |GDBN_Loss − target|.

Worked PDF results to unit-test the oracle against (same example wafer):
| Method | Gross thr | Repeat thr | MR | Yield | GDBN Yield | GDBN Loss |
| --- | --- | --- | --- | --- | --- | --- |
| Max MR | 0.325 | 0.125 | 1 | 0.526 | 0.526 | 0 |
| MR target 0.98 | 0.35625 | 0.140625 | 0.967 | 0.526 | 0.516 | 0.010 |
| GDBN % target 0.1 | 0.45 | 0.1875 | 0.928 (pct 0.0897) | 0.526 | 0.490 | 0.036 |
| Loss target 0.025 | 0.41875 | 0.171875 | 0.951 | 0.526 | 0.505 | 0.021 |

## 6. GDBN-Z
Stack the selected lot's wafers per X/Y; Z yield at a position = pass dies / dies at that position.
If Z yield < the rule's minimum (GDBNZ threshold), the **good** dies at that position on every wafer are rejected (inked).

## Open points (settle by observation, record the evidence)
- Threshold step sizes and the iteration count; whether gross and repeater iterate together (paired) or as a grid.
- Tie-breaks when several thresholds give the same delta (PDF: "highest threshold" only for Max MR).
- Whether Minimum Die counts the centre die and counts present dies or present non-zero weights.
