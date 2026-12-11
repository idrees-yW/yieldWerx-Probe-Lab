# GDBN / GDBN-Z regression — coverage matrix

Source: the 82 Published, non-UAT AIO cases under
`Module-Level End-to-End Testcases / Web Application / yW Web | GDBN/GDBNZ`
(including its sub-folders YWPD-19418, YWPD-21271, YWPD-21851 / QA and
YWPD-22649-MPS-HTKS-GDBNZ-Lot-Mapping).
Target: 63 consolidated scenarios `TC-GDBN-REG-001` … `TC-GDBN-REG-063`
in this folder — 62 of them carry source keys and one (TC-GDBN-REG-013) is a new negative case with no source.

Every source key below maps to at least one consolidated case or is listed as
out of scope with its reason. The `@covers:` tag on each scenario carries the
same mapping, so the two can be cross-checked mechanically.

## 1. Source key → consolidated case

| Source key | Title (short) | Consolidated case(s) | Disposition / reason |
| --- | --- | --- | --- |
| YWPD-TC-416 | Create GDBN Filter | 003 | Kept; outline creates Gross, Repeater and a throwaway filter |
| YWPD-TC-429 | Edit GDBN Filter | 004 | Kept; edits the throwaway filter only, never an environment filter |
| YWPD-TC-433 | Delete GDBN Filter (incl. "associated with rule" message) | 005, 061, 063 | Split: unassociated delete (005), associated refusal (061), delete after rules removed (063) |
| YWPD-TC-434 | Create Rule, Test Program level | 009, 011 | Kept; Gross in 009, the other filter options in 011; data moved to CUSTOMER X |
| YWPD-TC-436 | Create Rule, Device level | 010 | Kept |
| YWPD-TC-438 | Edit Rule | 011, 014 | Edit path in 014; its "Gross / Repeater / Gross+Repeater" options are created in 011 |
| YWPD-TC-440 | Delete Rule | 063 | Kept, in teardown after policies |
| YWPD-TC-449 | Create Policy, Device level | 016 (and 019 Device row) | Kept; the Device level policy is also executed by Manual GDBN |
| YWPD-TC-451 | Create Policy, Test Program level | 015 | Kept |
| YWPD-TC-452 | Edit Policy | 017 | Merged with the policy version prompt (8766) |
| YWPD-TC-453 | Delete Policy | 062 | Kept, in teardown |
| YWPD-TC-539 | Manual GDBN / GDBN-Z end to end | 019, 020, 021, 022, 023, 027, 028, 029 | Split by button / wafer-count; desktop Bin Wafer Map steps → `@desktop-followup` |
| YWPD-TC-547 | Edit Rule from Manual GDBN | 025 | Kept |
| YWPD-TC-555 | Automate Business Rules | 032, 033, 042 | Split: save + Cancel (032), Yes on history (033), No on new upload (042, `@realtime-upload`) |
| YWPD-TC-557 | Automate with Run on Post PAT Wafers | 038 | Merged with 8771 |
| YWPD-TC-558 | Un-automate | 036 | Kept |
| YWPD-TC-563 | Delete automated policy | 037 | Kept |
| YWPD-TC-579 | Save Bin Colors | 001 | Kept |
| YWPD-TC-581 | Update Bin Colors | 002 | Kept; restores the original color |
| YWPD-TC-601 | GDBN Dashboard | 034 | Kept; counts and yields checked against GDBN_Dashboard |
| YWPD-TC-606 | GDBN-Z Dashboard | 035 | Kept; Show Inactive checked against superseded Z wafers |
| YWPD-TC-4880 | Zoom in Manual GDBN chart | 021, 023 | Zoom in 021; its Down Grade precondition is 023 — merged, not a separate case |
| YWPD-TC-6352 | MESIntegration key = True | 047 | Merged as the precondition of the MES case; `@desktop-followup @mes-integration` |
| YWPD-TC-6353 | MESLOTINFO insert for a new lot | 047 | Merged |
| YWPD-TC-6354 | MESLOTINFO no new row, 3 columns updated | 047 | Merged |
| YWPD-TC-6361 | MESLOTINFO.IsCompleted → LOT.WIP | 044 | Merged into the Lot Completion positive path |
| YWPD-TC-6362 | Upload continues when MES is down | 048 | Kept; `@realtime-upload @desktop-followup @mes-integration` |
| YWPD-TC-6363 | MES data refreshed on every upload | 047 | Merged |
| YWPD-TC-6364 | WIP enabled when WIPInterval > 0 and RunWIPService = True | 044 | Merged as the precondition of the positive path |
| YWPD-TC-6365 | WIP not triggered when disabled | 045 | Kept as a 3-row outline; `@mes-integration` |
| YWPD-TC-6366 | GDBN-Z Lot Completion waits for LOT.WIP = 1 | 044 | Kept; `@realtime-upload @desktop-followup @mes-integration` |
| YWPD-TC-6367 | Lot Completion with LOT.WIP = 0 → no GDBN-Z | 043 | Kept; runs on existing POSTBAKE data, no upload needed |
| YWPD-TC-6369 | GDBN-Z leftover process | 046 | Kept; `@realtime-upload @desktop-followup` |
| YWPD-TC-6370 | MESLOTINFO does not overwrite other columns | 047 | Merged |
| YWPD-TC-6371 | MES refresh does not significantly increase upload time | — | **Out of scope**: performance assertion with no stated budget ("significantly"); route to a perf test once a budget is given (Q6) |
| YWPD-TC-6638 | Helper label shown | 006 | Merged into one input-behaviour case |
| YWPD-TC-6639 | Whitespace trimmed | 006 | Merged |
| YWPD-TC-6640 | Duplicate bins de-duplicated | 006 | Merged |
| YWPD-TC-6641 | Configured bins shown after save | 012 | Kept |
| YWPD-TC-6642 | Remove a bin tag with × | 006 | Merged |
| YWPD-TC-6643 | Multiple predefined bin sources | 006 | Merged |
| YWPD-TC-6644 | "Invalid bin entry" | 007 | Merged into the invalid-input outline |
| YWPD-TC-6653 | "Bin values must be positive integers" | 007 | Merged |
| YWPD-TC-6654 | "Invalid format" | 007 | Merged |
| YWPD-TC-6655 | "Invalid range" | 007 | Merged |
| YWPD-TC-6656 | Invalid input blocks save | 007 | Merged (every row asserts no save) |
| YWPD-TC-6662 | Skip / Detect overlap warning blocks save | 008 | Kept |
| YWPD-TC-6664 | Skip + Detect logic together | 026 | Kept; checked on the saved MG wafer |
| YWPD-TC-6665 | Bin resolution performance, large ranges | — | **Out of scope**: no threshold stated ("acceptable limits") (Q6) |
| YWPD-TC-6666 | Save performance with enhanced options | — | **Out of scope**: no threshold stated ("does not degrade") (Q6) |
| YWPD-TC-6667 | GDBN/Z execution time not impacted | — | **Out of scope**: needs a pre-enhancement baseline build; no threshold (Q6) |
| YWPD-TC-7417 | Yield = Pass / IncludeInYield × 100 | 019 | Merged into the one-wafer Manual GDBN case (Stats yield) |
| YWPD-TC-8622 | Dialog tabs and fields | 030 | Merged into one dialog case |
| YWPD-TC-8623 | Error Email default alert@yieldwerx.com | 030 | Merged |
| YWPD-TC-8624 | 500-character note | 030 | Merged |
| YWPD-TC-8625 | Manual GDBN blocked on Final Test | 024 | Kept; needs Final Test data (Q8) |
| YWPD-TC-8626 | Manual GDBN works when not Final Test | 019 | Merged — every 019 run is on WAFER SORT and asserts no restriction message |
| YWPD-TC-8760 | GDBN fail dies excluded from PAT population | 039 | Kept; AIO body empty, designed from title (Q4) |
| YWPD-TC-8761 | PAT regenerated when GDBN source regenerated | 041 | Kept; body empty (Q4) |
| YWPD-TC-8762 | Manual PAT defects from GDBN source | 040 | Merged into a 2-row outline with 8763 |
| YWPD-TC-8763 | Manual PAT defects from GDBN-Z source | 040 | Merged |
| YWPD-TC-8764 | Rule version prompt | 014 | Merged into Edit Rule; body empty (Q3) |
| YWPD-TC-8765 | GDBN/Z columns population | 009, 014 | Merged: populated at create (v1) and after edit (v2); body empty (Q3) |
| YWPD-TC-8766 | Policy version prompt | 017 | Merged into Edit Policy; body empty (Q3) |
| YWPD-TC-8767 | Policy cancel flow | 018 | Kept; body empty (Q3) |
| YWPD-TC-8768 | Version / Modified By / Modified Date columns | 009, 015 | Merged into rule and policy creation |
| YWPD-TC-8769 | Run on Post PAT Wafers checkbox shown | 030 | Merged into the dialog case |
| YWPD-TC-8770 | Required Policy Selection fields | 031 | Kept |
| YWPD-TC-8771 | Save with Run on Post PAT Wafers | 038 | Merged with 557 |
| YWPD-TC-10583 | Split LOT lifecycle, wafer IDs, parent LOT WIP status | 049 | New; `@mes-integration @confirm` (all of 049–060 carry these) |
| YWPD-TC-10639 | MES data integrity: duplicate, empty, unavailable responses | 049, 050, 051 | Split: duplicate Split LOT in one response (049), device name retrieval (050), empty response / MESLOTINFO inaccessible (051) |
| YWPD-TC-10640 | MES / STDF wafer identity matching, invalid formats | 052 | New; 5-row outline, expected values worked out from the stated rule (Q15) |
| YWPD-TC-10641 | GDBN-Z only for the completed eligible Split LOT group | 053 | New |
| YWPD-TC-10642 | Skip GDBN-Z when a GDBN wafer is missing or input invalid | 054 | New; 3-row outline (missing G wafer, empty wafer IDs, unmatched wafer) |
| YWPD-TC-10643 | Split LOT trigger restricted to HTKS LOT Completion; other triggers preserved | 053, 044, 033 | Merged: HTKS path used (053); non-HTKS standard LOT Completion unchanged (044, same behaviour as 6366); Minimum Wafer trigger unchanged (033, same behaviour as 555 "Yes") |
| YWPD-TC-10644 | MES WIP Left-Over for several incomplete MPS LOTs | 055, 050 | New (055); its "one device name per MPS LOT" also in 050 |
| YWPD-TC-10645 | GDBN-Z Left-Over generates missed output (Checks A → B → C) | 056 | New; distinct from 046 (6369, lot-level leftover) by the Split LOT grouping and the A/B/C checks; trigger name Q14 |
| YWPD-TC-10646 | Left-Over skips a Split LOT with missing GDBN wafers, continues | 057 | New; merged with the missing-wafer half of 10649 |
| YWPD-TC-10647 | No duplicate GDBN-Z for an already processed Split LOT | 058 | New |
| YWPD-TC-10648 | Reject GDBN-Z when probe data arrives after Split LOT completion | 059 | New; see Q16 against 046 |
| YWPD-TC-10649 | Mixed Left-Over outcomes and exception recovery | 057, 060 | Split: missing wafer + eligible Split LOT (057, same behaviour as 10646); controlled exception and "no eligible Split LOT" (060) |
| YWPD-TC-10650 | Processing performance at CR data volumes | — | **Out of scope**: no threshold stated ("within the agreed threshold", "no unacceptable system slowdown"; the threshold is a precondition that is not given); route to the k6 / timing layer as `@testtype:performance` once a threshold and baseline are given (Q6) |

Totals: 82 source keys → 77 mapped to 62 consolidated cases + 5 out of scope
(6371, 6665, 6666, 6667, 10650). One further case (013) is new and has no source.
The 13 YWPD-22649 keys: 12 land in the new cases 049–060 (10643 is also
merged into 044 and 033), and 10650 is out of scope.

## 2. GDBN function → consolidated case

| Function / control | Case(s) |
| --- | --- |
| Bin Colors — save default | 001 |
| Bin Colors — update one color, restore | 002 |
| GDBN Filter — create Gross / Repeater, matrix Draw | 003 |
| GDBN Filter — edit type and matrix | 004 |
| GDBN Filter — delete unassociated / refused when associated / delete after rules | 005 / 061 / 063 |
| Rule — Test Program level (device-level checkbox off) | 009 |
| Rule — Device level ("Apply GDBN Rule to Device Level" on the GDBN tab) | 010 |
| Rule — filter option Gross | 009 |
| Rule — filter option Repeater | 011 |
| Rule — filter option Gross+Repeater (both) | 011 |
| Rule — Select Bins Pass Bins | 009 |
| Rule — thresholds Initial SFM Gross 0.3 / Repeater 0.7 | 009 (edit to 0.6 / 0.35 in 014 / 025) |
| Rule — Match Ratio Optimization Selection | 014 |
| Rule — GDBN Bin Details HB/SB 111, Fail flag | 009 |
| Rule — GDBN-Z enable, threshold 0.5 | 009 (edit to 0.4 in 014) |
| Rule — GDBN-Z trigger "Minimum Wafer to Run GDBN-Z" (after N wafers) | 009 (N=1), 014 (N=2) |
| Rule — GDBN-Z trigger "LOT Completion" | 043, 044 |
| Rule — GDBNZ Bin Details must exist in Default Bin Map (bin 112 rejected) | 013 |
| Rule — async GDBN-Z bin lookup before Save | 009–014 ("bin lookup has completed" step) |
| Rule — Bins to Skip / Bins to Detect: helper label, trim, de-dup, tag ×, predefined sources | 006 |
| Rule — Bins to Skip / Detect: invalid entry, negative, format, range, save blocked | 007 |
| Rule — Bins to Skip / Detect overlap warning | 008 |
| Rule — Bins to Skip / Detect saved and redisplayed | 012 |
| Rule — Bins to Skip / Detect honoured in output | 026 |
| Rule — edit, version prompt, Version / Modified By / Modified Date | 014 (009 for v1 columns) |
| Rule — delete | 063 |
| Policy — Test Program level / Device level | 015 / 016 |
| Policy — edit, version prompt accept / cancel | 017 / 018 |
| Policy — Version / Modified By / Modified Date columns | 015, 017 |
| Policy — delete | 062 |
| Manual GDBN — 1 wafer, TP and Device level policy, SAVE TO YIELDWERX → MG (-6) | 019 |
| Manual GDBN — 1 wafer: SAVE ALL / APPLY OTHER LOTS/WAFERS NOT shown | 019 |
| Manual GDBN — header (LOTS / Wafers Selected, Device, Test Program, policy) | 019, 027 |
| Manual GDBN — yield = Pass / IncludeInYield × 100 | 019 |
| Manual GDBN-Z — GDBN-Z → ALL GDBN-Z WAFERS → save → MZ (-7) | 020 |
| Manual GDBN — SFM Raw Data Details, All Wafers, SFM Wafer Map, Rule Details, SFM Summary, Filter Iteration Info, Stats, Legend, All SFM Wafers, bin-color list | 021 |
| Manual GDBN — Zoom on Die Loss chart | 021 |
| Manual GDBN — Export (PNG), PRINT MAP TO EXPORT, GENERATE ASSEMBLY MAP | 022 |
| Manual GDBN — Down Grade / Scrap Die (1 wafer), HB/SB read-only | 023 |
| Manual GDBN — Final Test work center blocked | 024 |
| Manual GDBN — edit rule from the window, result refreshes | 025 |
| Manual GDBN — >1 wafer: SAVE ALL / APPLY OTHER LOTS/WAFERS shown, Save All | 027 |
| Manual GDBN — APPLY OTHER LOTS/WAFERS | 028 |
| Manual GDBN — Down Grade → Apply Other → Save All (YWPD-26940) | 029 |
| Automate dialog — tabs, fields, Run on Post PAT Wafers position, email defaults, 500-char note | 030 |
| Automate dialog — required fields | 031 |
| Automate — save, row checkbox, Confirmation Yes / No / Cancel | 032 (Cancel), 033 (Yes), 042 (No) |
| Automate — auto G (-3) and Z (-4), GDBN_Dashboard rows, superseded Z IsActive = 0 | 033 |
| Automate — Run on Post PAT Wafers (IsPatRequired = 1, P -2 source) | 038 |
| Automate — un-automate / delete | 036 / 037 |
| GDBN Dashboard — three tables, counts, yields, page size | 034 |
| GDBN-Z Dashboard — GDBNZ Yield, Show Inactive Wafers | 035 |
| PAT on GDBN / GDBN-Z source (YWPW-24066) | 039, 040, 041 |
| Lot mapping / MES (MESLOTINFO insert, refresh, no overwrite, MES down) | 047, 048 |
| WIP trigger (WIPInterval, RunWIPService, LOT.WIP) | 044, 045 |
| GDBN-Z leftover service | 046 |
| Automation on newly uploaded data ("No" option) | 042 |
| MPS-HTKS: HTKS MES API calling process → MESLOTINFO one row per Split LOT, completed flag, comma-separated wafer IDs, no duplicates | 049, 055 |
| MPS-HTKS: parent LOT WIP status COMPLETED / NOT COMPLETED | 049, 055 |
| MPS-HTKS: device name retrieval (shared name, null + valid name) | 050, 055 |
| MPS-HTKS: empty MES response / MESLOTINFO inaccessible | 051 |
| MPS-HTKS: MES-to-STDF wafer identity matching | 052 |
| MPS-HTKS: GDBN-Z for the completed Split LOT group only, HTKS path | 053 |
| MPS-HTKS: GDBN-Z skipped — missing G wafer, empty wafer IDs, unmatched wafer | 054 |
| MPS-HTKS: non-HTKS LOT Completion and Minimum Wafer trigger unchanged | 044, 033 |
| MPS-HTKS: MES WIP Left-Over, several MPS LOTs | 055 |
| MPS-HTKS: GDBN-Z Left-Over — generate (A→B→C), skip + continue, no duplicate, late probe data, exception, nothing eligible | 056, 057, 058, 059, 060 |
| MPS-HTKS: performance at CR volumes | **not covered** — out of scope, no threshold (README Q6) |
| Device level policy automation | **not covered** — see README Q9 |
| Desktop Bin Wafer Map report check of MG / MZ / G / Z | `@desktop-followup` on 019, 020, 033, 038 |
