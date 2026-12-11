# DRAFT — PAT automation computes dynamic limits with a different quartile method than Manual PAT (same rule, same wafer, different limits)

- **Status:** filed as Jira **YWPD-28472** (Highest), 2026-11-19. QA owner ruled the interpolated (n+1)·p method is correct; the automation nearest-rank method is the defect. The verifier reports matching rows as known defect YWPD-28472 (not blocking).
- **Module:** yW Web PAT, PAT service (Automate Business Rules) vs Manual PAT
- **Build:** 4.2.27.22023 (web and service); DB `yW_idrees_19_license2`
- **Found by:** generated-wafer verifier, phase `level-dynamic-dev` (TC-PAT-REG-033, policy PAT-REG-CX-POL-DYNAMIC-DEV), 2026-11-19
- **Frequency:** 8 / 8 stored limit rows of the automation (wafers 1076, 1084, 1088, 1093 and the matching POSTBAKE wafers 1142, 1150, 1154, 1159)

## What differs
The rule is PAT-REG-CX-DYNAMIC-DEV: K 3, Default distribution, both limits, device level. In both paths the limit is median ± K × IQR / 1.35 over the wafer's pass dies (the data set is the same, n = 334 on wafer 1076). Only the quartile/median definition differs:

| Path | Quartile method that reproduces it exactly | Wafer 1076 lo / hi |
|---|---|---|
| Manual PAT (TC-026, row 257 on wafer 1082 for the same rule kind, matched to 1e-9) | interpolated, position (n+1)·p | 0.6538683333 / 0.6583516667 |
| PAT automation (PAT_RulesWithLimits row 273) | **nearest rank, s[⌈n·p⌉]**, no interpolation | 0.6538855556 / 0.6583344444 |

- **Size of the difference:** the automation's limits are narrower by about 1.7e-5 on each side.
- **How the methods were compared:** I computed four standard definitions (n+1, n−1, nearest rank, n·p) on four data sets (pass dies with IsIncludeInYield, all pass rows, all values, all included dies).
  - Only "pass dies + nearest rank" reproduces the stored automation limits, on both wafers checked (1076 and 1084), exactly.
  - Only "pass dies + (n+1)·p" reproduces Manual PAT's limits.
- **Not fitted:** these are the standard textbook definitions, each tried in full.

## Effect on data
- **This run:** no die changed pass/fail because of the difference. The verifier's die-by-die comparison of all 40 P wafers found no mismatch, because no die value falls inside the 1.7e-5 bands.
- **In general:** the same wafer with the same rule can give different PAT fails in Manual PAT and in automation for a die near a limit. That is wrong-data risk.

## Evidence
- `web-modules/pat/reports/verification/level-dynamic-dev-verify.run1-original.json` and `level-dynamic-dev-verify.json`: stored vs oracle limits for the 8 rows.
- `web-modules/pat/reports/regression-full-resume.log`, lines 334–341.
- `web-modules/pat/reports/verification/build-and-manual-verify.json`: Manual PAT rows matching the (n+1)·p oracle exactly.

## Question for the owner
Which quartile method is specified for PAT dynamic limits?
- If the interpolated (n+1)·p method used by Manual PAT and the static seed is the specified one, the automation is wrong.
- If nearest rank is accepted for automation, the verifier's oracle needs a path-specific rule. That would be a documented owner decision, not a fit.

## Evidence added 2026-11-23 (`../evidence/`, captured read-only, no wafer saved)

**Automation side**
- `2026-11-23-ywpd-28472-automation-stored-vs-recomputed.png`
  - Shows the 8 automation rows: 273, 278, 265, 270, 297, 293, 284 and 289.
  - For each row it compares the stored limits with two recomputations over the same pass dies: interpolated (n+1)·p, and nearest rank.
  - Every row matches nearest rank and differs from interpolated.
  - The underlying data is in `2026-11-23-ywpd-28472-rows-before.json`.
- `2026-11-23-ywpd-28472-pat-dashboard.png`
  - The PAT Dashboard, with the PAT-REG-CX-POL-DYNAMIC-DEV automation's 40 WAFER_CREATED rows.

**Manual PAT, wafer 7 (Wafer_Sequence 1082): Manual PAT's own interpolated calculation**
- Files:
  - `2026-11-23-ywpd-28472-manual-pat-w7-rule-row.png`
  - `2026-11-23-ywpd-28472-manual-pat-w7-histogram-pat-limits.png`
  - `2026-11-23-ywpd-28472-manual-pat-w7-histogram-text.txt`
- Dynamic PAT limits shown: 0.653487333 / 0.658420667.
- These equal the row Manual PAT itself wrote (row 257) and the interpolated (n+1)·p oracle.

**Manual PAT, wafer 3 (Wafer_Sequence 1076)**
- Files:
  - `2026-11-23-ywpd-28472-manual-pat-rule-row.png`
  - `2026-11-23-ywpd-28472-manual-pat-histogram-pat-limits.png`
  - `2026-11-23-ywpd-28472-manual-pat-histogram-text.txt`
- Dynamic PAT limits shown: 0.653885556 / 0.658334444. These are the automation's stored nearest-rank values from row 273, not a fresh interpolated calculation.
- So once the automation has written a limit row for a rule and wafer, **Manual PAT reuses that row**.
- Manual PAT therefore inherits the automation's nearest-rank limits for that wafer. This widens the defect's reach.
- The row was unchanged by the Manual PAT run (`rows unchanged: true`).
