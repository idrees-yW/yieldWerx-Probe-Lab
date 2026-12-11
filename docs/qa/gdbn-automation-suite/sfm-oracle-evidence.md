# SFM oracle: open points settled by observation, and app comparison

Oracle: `web-modules/gdbn/src/core/sfmOracle.ts` (pure implementation of `sfm-algorithm.md`) and
`src/core/gdbnPrediction.ts` (reads the rule and filters from the DB and predicts the GDBN dies
of a source wafer). Unit tests: `web-modules/gdbn/tests/oracle/sfmOracle.test.ts`
(`npm run test:oracle`), and on 2026-11-17 they gave **25 tests: 21 pass, 0 fail, 4 todo**.
The 4 todo are the PDF end-to-end worked results, which need the PDF example wafer map
(not on disk; requested from the coordinator).

The defaults below were fixed before comparing with the app. No parameter was fitted to the app's output.

## App reference

The reference is wafer 1074 (CUSTOMER X / 4670 / PREBAKE lot 73631 wafer 1), captured from Manual GDBN
"Filter Iteration Info" (recon r4, 2026-11-13, build 4.2.27.22021). The rule was Gross only, with
environment filter ID 1 `1,2,1~0,2,4~3,7,1`, initial Gross threshold 0.3, "System" selection and
Bin(s) to Pass: All Pass Bins. No generated GDBN wafer was left in the DB on 2026-11-17 (wafers
cleared), so this is the only app reference available offline.

| Threshold | App G / G1 / Not G | Oracle G / G1 / Not G | App MR | Oracle MR |
| --- | --- | --- | --- | --- |
| 0.3 | 4 / 0 / 726 | 4 / 0 / 726 | 1 | 1 |
| 0.3476191 | 8 / 1 / 721 | 8 / 1 / 721 | 0.8888889 | 0.8888889 |
| 0.3952381 | 9 / 2 / 719 | 9 / 2 / 719 | 0.8181818 | 0.8181818 |
| 0.4428571 | 10 / 4 / 716 | 10 / 4 / 716 | 0.7142857 | 0.7142857 |
| 0.4904762 | 11 / 6 / 713 | 11 / 6 / 713 | 0.6470588 | 0.6470588 |

The selected threshold is 0.3 for both the app and the oracle (Max MR). The oracle's G dies at
0.3 are (23,11), (24,11), (17,21) and (17,22). The metric formulas also reproduce the app's row
exactly: MR, GDBN % = 0.125, Loss = 0.001349528 and GDBN Yield = 0.9163293. This is a unit test.

Die-level: the app's "SFM Raw Data Detail" first page labels 15 dies "G". The oracle classifies all
**15 / 15** as G at iterations 14–15 (threshold ≥ 0.919), but only 2 / 15 at the selected 0.3. The raw-data
page therefore appears to show the classification of the last iteration, not the selected one.
**This needs confirmation (possible app finding).** The full per-die list of the selected iteration
is not available offline. A die-level comparison of re-binned dies happens automatically on every
G / MG wafer of the wafer-creating run (`gdbnPrediction`, wired into `verifyGeneratedWafer` and the
automation oracle). Any mismatch is a blocker.

## Open points

| Open point | Settled? | Evidence |
| --- | --- | --- |
| Threshold step | Gross, observed: **1 / Σ(filter weights)**. On wafer 1074 the step is 0.0476190 = 1/21, and Σ of `1,2,1~0,2,4~3,7,1` = 21. The PDF steps (0.03125 / 0.015625) fit their own example. The repeater step is **not observed** (no Repeater rule captured); the same rule is assumed and flagged. | app iteration labels above; PDF table |
| Iteration count | Observed: every threshold **below 1** (0.3 + k/21, k = 0..14 → 15 iterations), matching the app's "SFM Wafer Map (First 15 iterations)". | SFM Wafer Map panel (run 2026-11-17) |
| Paired vs grid | **Paired**: the PDF's four worked pairs all sit on one iteration index (4, 5, 7, 8) of 0.2 + i·0.03125 / 0.0625 + i·0.015625. On a Gross-only rule the app keeps Repeat at its initial value (0.7), so this run carries no app evidence on the point. | `sfmOracle.test.ts` "threshold plan" |
| Tie-breaks | Max MR: highest threshold with the maximum MR (PDF; the app chose 0.3 where only iteration 1 had MR 1, so it is consistent but untested on a tie). Targets: the lowest threshold wins a tie (default, **not observed**). | — |
| Kernel orientation | Kernel rows = Y (the matrix as drawn). Transposed gives 6/0, 7/0, 9/0, 12/3, 12/4, which **disagrees** with the app. | `tests/oracle/compare-1074.ts` |
| Untested dies | **Absent** from the binary map. As 0 the result is 5/0, 9/1, … (**disagrees**), and the app's class counts cover the 730 tested dies only. | same |
| Minimum Die counting | The centre is counted and only present dies count (default 4); consistent with the app on 1074, but no die on 1074 sits exactly at the limit, so it is **not discriminated**. | — |
| GDBN-Z stack membership | **Not settled**: which wafers are stacked (the whole lot, or those processed so far under "Minimum Wafer to Run GDBN-Z"). Z / MZ which-die is therefore not yet asserted; Z counts, bins, yields and BIN_SUMMARY are. | needs a Z capture in the wafer run |

## PDF example wafer (2026-11-17)

The example wafer is transcribed in `sfm-pdf-example-wafer.md` and loaded by `web-modules/gdbn/tests/oracle/pdfExample.ts`. All checks are in `sfmOracle.test.ts`, run with `npm run test:oracle`: 31 pass, 0 fail, 0 todo.

| Check | Result |
| --- | --- |
| Transcription | 192 dies, 101 pass → yield 0.526 (the PDF's yield). |
| Gross 3×3 SFM map, page 8, against the transcription | **192/192 cells match** to the printed precision. The oracle was not changed for this check. |
| Repeater 3×3 SFM map, 2×2 field, page 12 | **192/192 cells match** with neighbours at ±2 die strides. With stride 1, 174 cells differ, so the map does discriminate. |
| Repeater field origin | **Not identifiable, and not needed.** The stride definition (same in-field position in the neighbouring fields) has no origin parameter, so all four 2×2 origins give the identical map. No origin-dependent reading is needed to reproduce page 12. |
| Selections, pages 18–21, with the PDF's steps (gross 0.2 + k/32, repeater 0.0625 + k/64, paired) | **All four reproduced exactly**: Max MR → 0.325 / 0.125; MR 0.98 → 0.35625 / 0.140625 (MR 0.967); GDBN % 0.1 → 0.45 / 0.1875 (pct 0.0897, MR 0.928); Loss 0.025 → 0.41875 / 0.171875 (MR 0.951). GDBN yield and loss also match. The result is the same with 16 iterations or with every gross threshold below 1 (26). |
| Overlap counting (newly settled) | In the section-5 formulas, a die flagged by **both** filters (GR) is also counted in G and in R. This "inclusive" reading is the only one that reproduces the PDF's MR values (0.967, 0.928, 0.951) and the GDBN % of 0.0897 (7 / 78). With each die counted once ("exclusive"), MR comes out 0.961, 0.904 and 0.934, and the GDBN % target selects 0.41875 instead of 0.45. This is now the oracle default (`overlapCounting`), with "exclusive" kept as information. G1R is 0 throughout the PDF example, so the G1R half of the rule is **not confirmed**. Gross-only rules (the 1074 comparison) are unaffected; that comparison still matches 5/5. |
| PDF vs build step | **The four PDF selections come out only with the PDF's own steps (1/32, 1/64).** With the build-observed step 1/Σw (1/16 for the 3×3 default, assumed for the repeater too), Max MR selects 0.325 / **0.1875** and the GDBN % target selects **0.5125** / 0.375, so the PDF pairs are not reached. Each source is recorded as it is: the PDF steps are 1/(2Σw) gross and 1/(4Σw) repeater; the build showed 1/Σw (gross, wafer 1074). The live comparison and `gdbnPrediction` keep the build-observed step. |
