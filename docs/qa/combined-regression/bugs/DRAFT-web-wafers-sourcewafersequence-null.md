# DRAFT — Web-generated wafers (P, MP, G, MG, Z) are saved with WAFER.SourceWaferSequence = NULL

- **Status:** draft, not filed. Needs product confirmation that the column is meant to be filled for web-generated wafers.
- **Modules:** yW Web PAT (automated + Manual PAT), GDBN / GDBN-Z (automated + Manual GDBN)
- **Build:** 4.2.27.22023, DB yW_idrees_19_license2 (CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632)
- **Proposed severity:** medium (data lineage). Raise it if any feature or report reads `WAFER.SourceWaferSequence` to find the source of a generated wafer.
- **RCA status:** not started. The link exists elsewhere: `PAT_Dashboard.Wafer_Sequence -> PAT_Wafer_Sequence` and `GDBN_Dashboard.Wafer_Sequence -> New_Wafer_Sequence`.

## Summary
Every web-generated wafer checked on 2026-12-01 has `WAFER.SourceWaferSequence` NULL (and `FirstProbed_Wafer_Sequence` NULL), for automated and manual saves alike. Other columns on the same rows are filled (for example `Policy_Name`). From the WAFER table alone, a generated wafer cannot be traced to the wafer it was built from.

## Steps to reproduce
1. Automated: automate a PAT policy (e.g. PAT-REG-CX-POL-DYNAMIC-TP) or a GDBN policy (e.g. GDBN-REG-Policy-TP) with "Yes" for CUSTOMER X / 4670 / PREBAKE. Wait for the P / G / Z wafers.
2. Manual: Manual PAT, policy PAT-REG-CX-POL-STATIC-TP, lot 73631 wafer 7, RUN PAT, Save (MP wafer). Manual GDBN, policy GDBN-REG-Policy-TP, lot 73631 wafer 1, Calculate, SAVE TO YIELDWERX (MG wafer).
3. Query: `select Wafer_Sequence, Probing_Sequence, Policy_Name, SourceWaferSequence, FirstProbed_Wafer_Sequence from WAFER where Probing_Sequence <= -2`

## Expected
`SourceWaferSequence` holds the Wafer_Sequence of the source wafer the generated wafer was built from: the final probe (merged "M" wafer -1 for a multi-probed wafer, else probe 1); for a Z wafer, its G wafer.

## Actual (2026-12-01)
| Generated wafer | Kind / how | Source (from the dashboard table) | SourceWaferSequence |
| --- | --- | --- | --- |
| 6903 | P, automated PAT, 73631/5 | 1080 (merged) | NULL |
| 6928, 6931 | P, automated PAT, upload 73631/65 and its re-probe | 6927, then 6930 (merged) | NULL |
| 6945 | G, automated GDBN, 73631/5 | 1080 (merged) | NULL |
| 6986 / 7014 | G, automated GDBN, upload 73631/52 and its re-probe | 6985, then 7013 (merged) | NULL |
| 7001 / 7025 | Z, automated GDBN-Z | G 6986 / G 7014 | NULL |
| all 22 G and 43 Z of lots 73631/73632 (12:25) | automated | — | NULL (22/22, 43/43) |
| 7416 | MP, Manual PAT, 73631/7, PAT-REG-CX-POL-STATIC-TP | 1082 | NULL |
| 7417 | MG, Manual GDBN, 73631/1, GDBN-REG-Policy-TP | 1074 | NULL |

## Where it was caught
TC-GDBN-REG-064 (YWPD-TC-12148), step "it satisfies the GDBN die invariants against the uploaded wafer" (shared with TC-GDBN-REG-042): expected `SourceWaferSequence` of G 6986 = 6985, received NULL. TC-GDBN-REG-041 also looks up a Manual PAT wafer by `SourceWaferSequence` of its MG source.
