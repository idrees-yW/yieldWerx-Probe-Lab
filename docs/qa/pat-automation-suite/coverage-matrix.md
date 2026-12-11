# PAT regression — coverage matrix

Source: the 70 Published AIO cases under "Module-Level End-to-End Testcases /
Web Application / yW Web | PAT" and its CR and ticket sub-folders (user scope
of 2026-11-13), mapped to the 52 consolidated scenarios
`TC-PAT-REG-001..052`. Build 4.2.27.22021. Every in-scope key appears once in
the table below, and in the `@covers:` tag of each scenario listed against it.

Disposition: **kept** = the scenario carries the case's checks; **merged** = an
identical or near-identical case folded into another; **partial** = the web/DB
part is automated, the rest is a desktop follow-up; **follow-up** = desktop-only,
represented by a web/DB precondition scenario; **new** = scenario added for the
case on 2026-11-13.

## 1. Source case → consolidated scenario

| Source key | Title (short) | Folder | New case(s) | Disposition / reason |
|---|---|---|---|---|
| YWPD-TC-339 | Static PAT rule, Test Program level | yW Web \| PAT | 001 | kept — Examples row TP, both facilities |
| YWPD-TC-351 | Static PAT rule, Device level | yW Web \| PAT | 001 | merged into 001 — same flow, only "Apply PAT Rule to Device level" differs (Examples row) |
| YWPD-TC-363 | Dynamic PAT rule, Test Program level | yW Web \| PAT | 002 | kept |
| YWPD-TC-375 | Dynamic PAT rule, Device level | yW Web \| PAT | 002 | merged into 002 — Examples row |
| YWPD-TC-387 | Copy Static PAT rule | yW Web \| PAT | 008, 004 | kept; Validate PAT Limits Against options also asserted in 004 |
| YWPD-TC-388 | Copy Dynamic PAT rule | yW Web \| PAT | 009 | kept |
| YWPD-TC-389 | Edit Static PAT rule | yW Web \| PAT | 010, 029 | kept; 029 checks Manual PAT applies the edited limits |
| YWPD-TC-390 | Edit Dynamic PAT rule | yW Web \| PAT | 011 | kept |
| YWPD-TC-391 | Delete PAT rule | yW Web \| PAT | 052 | kept — teardown |
| YWPD-TC-392 | PAT policy, Test Program level | yW Web \| PAT | 018 | kept — static and dynamic, both facilities |
| YWPD-TC-393 | PAT policy, Device level | yW Web \| PAT | 019 | kept |
| YWPD-TC-394 | Copy PAT policy | yW Web \| PAT | 021 | kept |
| YWPD-TC-395 | Edit PAT policy | yW Web \| PAT | 022 | kept |
| YWPD-TC-396 | Delete PAT policy | yW Web \| PAT | 051 | kept — teardown |
| YWPD-TC-397 | Manual PAT end to end | yW Web \| PAT | 025, 026, 027, 028, 029 | split by function (header/buttons, yield+save MP, chart tools/export, downgrade, edited-rule limits); desktop Bin Wafer Map step is a follow-up note |
| YWPD-TC-398 | Automate Business Rules (Cancel/No/Yes) | yW Web \| PAT | 031, 032, 033, 034, 040, 043 | kept — create, Cancel, Yes, grid (known defect), No (historical), No (new data, realtime) |
| YWPD-TC-399 | Un-automate | yW Web \| PAT | 041 | kept |
| YWPD-TC-400 | Delete Automate Business Rule | yW Web \| PAT | 050 | kept — teardown |
| YWPD-TC-862 | Copy PAT Radial Zone | yW Web \| PAT | 013 | kept |
| YWPD-TC-1126 | Create PAT Radial Zone | yW Web \| PAT | 012 | kept |
| YWPD-TC-1127 | Edit PAT Radial Zone | yW Web \| PAT | 014 | kept |
| YWPD-TC-1128 | Delete PAT Radial Zone | yW Web \| PAT | 017 | kept |
| YWPD-TC-1130 | Clear filter PAT Radial Zones | yW Web \| PAT | 015 | kept |
| YWPD-TC-2651 | Delete multiple PAT rules | CRs / YWPD-9490 | 048 | kept — includes the in-use rule refusal |
| YWPD-TC-2652 | Delete multiple PAT policies | CRs / YWPD-9490 | 049 | kept — includes the attached-to-automation refusal |
| YWPD-TC-2828 | "Value of K" column position | YWPD-11523 / QA | 006 | merged with 2829 — same grid check |
| YWPD-TC-2829 | K values shown per rule | YWPD-11523 / QA | 006 | kept |
| YWPD-TC-3004 | (1) Automate / un-automate a policy | YWPD-11949 | 031, 032, 033, 040, 041, 043 | merged into the 398 chain — identical steps plus un-automate |
| YWPD-TC-3005 | (2) Two policies, same queue entry | YWPD-11949 | 036 | kept — expected outcome is an open question (see README) |
| YWPD-TC-3006 | (6) Re-probe while processed | YWPD-11949 | 045 | kept — realtime-upload |
| YWPD-TC-3007 | (7) Hard delete while enqueued | YWPD-11949 | 046 | kept — realtime-upload; delete is a desktop action |
| YWPD-TC-3008 | (8) Upload same TP while PAT in progress | YWPD-11949 | 044 | kept — realtime-upload, Examples row 1 |
| YWPD-TC-3009 | (9) Same, file adds parameters | YWPD-11949 | 044 | merged into 044 — Examples row 2 |
| YWPD-TC-3978 | Zone CSV path in PAT_PolicyWithAPLimits, CSV holds zone info | YWPD-13628- Zonal PAT / QA | 038 | new — merged with 4005 (same zone → 3 rules → policy → automate flow); adds the OutputFileCSVPath, CSV header and per-zone row checks |
| YWPD-TC-4005 | Automate a zonal policy → P wafers | YWPD-13628- Zonal PAT / QA | 038 | new — no existing scenario used a radial zone in a rule or automation (04 zone scenarios are self-contained; 033 is whole-wafer); P wafers checked against a per-zone oracle |
| YWPD-TC-4007 | P wafer without Hard/Soft Bin Name in the rules | YWPD-13628- Zonal PAT / QA | 039 | new — rules saved with empty bin names, then the 038 automation flow; reuses 038's zone and per-zone oracle |
| YWPD-TC-4130 | Static TP rule (duplicate) | YWPD-11523 / QA | 001 | merged — word-for-word duplicate of 339 |
| YWPD-TC-4131 | Dynamic TP rule (duplicate) | YWPD-11523 / QA | 002 | merged — word-for-word duplicate of 363 |
| YWPD-TC-4265 | "Generate Assembly Map" hidden | yW Web \| PAT | 025 | kept — supersedes 397's "disabled" wording |
| YWPD-TC-4893 | PAT + GDBN/Z under large realtime load | yW Web \| PAT | 047 | kept — realtime-upload, cross-module; desktop upload process |
| YWPD-TC-5045 | LS_Leakage_ABS_20V, 42 rules, Device dynamic P | yW Web \| PAT | 023, 037 | merged — dataset-specific (parameter and die coordinates do not exist in CUSTOMER X); its function — a valid parameter's die results stay correct in a multi-rule policy — is asserted by 037 against the T1 oracle; desktop Data Extraction is a follow-up |
| YWPD-TC-5053 | Same, 3 rules incl. 1 NULL | yW Web \| PAT | 007, 023, 037 | merged — as 5045, with one NULL-parameter rule (PAT-REG-CX-NULL-POL-FAILDIE) |
| YWPD-TC-5054 | Same, 42 rules incl. 2 consecutive NULL | yW Web \| PAT | 007, 023, 037 | merged — as 5045; the two consecutive NULL rules are kept in PAT-REG-CX-NULL-POL-PASSDIE |
| YWPD-TC-5728 | "Missing PAT Parameter(s) Information(0)" label | YWPD-17461 / QA | 025 | kept |
| YWPD-TC-6164 | Param. Histogram, Group by None, single wafer | YWPD-17769 / QA | 042 | follow-up — desktop Parametric Histogram report; 042 checks the stored PAT limits it reads |
| YWPD-TC-6165 | Group by None, multi-site, multi-wafer error | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6166 | Group by Site | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6167 | Group by Wafer/Site | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6168 | Unsupported Group by blocked | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6169 | Group by Lot, multi-site off | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6170 | Wafer without PAT limits error | YWPD-17769 / QA | 042 | follow-up — 042 asserts source wafers carry no PAT limits |
| YWPD-TC-6171 | Mixed PAT/non-PAT wafers → Error Tab | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6172 | Auto Report = Manual Report | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6173 | PAT limit line colours | YWPD-17769 / QA | 042 | follow-up — desktop only |
| YWPD-TC-6998 | Manual PAT yield, Static TP | YWPD-21852 / QA | 026 | merged — Examples row |
| YWPD-TC-6999 | Manual PAT yield, Static Device | YWPD-21852 / QA | 026 | merged — Examples row |
| YWPD-TC-7000 | Manual PAT yield, Dynamic Device | YWPD-21852 / QA | 026 | merged — Examples row |
| YWPD-TC-7001 | Manual PAT yield, Dynamic TP | YWPD-21852 / QA | 026 | merged — Examples row (case text selects the Device policy; treated as TP per its title) |
| YWPD-TC-7023 | Dashboard yield, Dynamic TP | YWPD-21852 / QA | 033, 035 | merged — Examples row |
| YWPD-TC-7025 | Dashboard yield, Dynamic Device | YWPD-21852 / QA | 033, 035 | merged — Examples row |
| YWPD-TC-7026 | Dashboard yield, Static TP | YWPD-21852 / QA | 033, 035 | merged — Examples row |
| YWPD-TC-7027 | Dashboard yield, Static Device | YWPD-21852 / QA | 033, 035 | merged — Examples row |
| YWPD-TC-8784 | Dynamic rule required-field messages | yW Web \| PAT | 003 | kept |
| YWPD-TC-8785 | Blank policy name blocked | yW Web \| PAT | 020 | kept |
| YWPD-TC-8786 | Blank zone name message | yW Web \| PAT | 016 | kept |
| YWPD-TC-8787 | Manual PAT without Facility banner | yW Web \| PAT | 024 | kept |
| YWPD-TC-8788 | Automation without Policy toast | yW Web \| PAT | 030 | kept |
| YWPD-TC-8789 | Validate PAT Limits Against gating | yW Web \| PAT | 004 | kept |
| YWPD-TC-8790 | Owner Name/E-mail gating | yW Web \| PAT | 005 | kept |
| YWPD-TC-8792 | PAT Dashboard grids and columns | yW Web \| PAT | 035 | kept |

**Totals:** 70 source cases → 52 scenarios (12 of them Scenario Outlines, 44
Examples rows). 0 unmapped. Out of scope for web automation, kept as follow-up
only: the 10 YWPD-17769 Parametric Histogram cases (6164–6173). Their
stored-limit precondition is checked by 042. Obsolete data replaced: "WEB SMALL
DATASET"/"SDS 1 WAFER NEW" → CUSTOMER X / CUSTOMER X NDM; LS_Leakage_ABS_20V
and die coordinates (33,5)/(30,48) → T1 oracle.

### Excluded by user scope 2026-11-13

None of these keys appears in any `@covers:` tag.

| Group | Keys | Count |
|---|---|---|
| Published cases directly in "YWPD-13628- Zonal PAT" (its QA sub-folder stays in scope) | YWPD-TC-3972, 3973, 3974, 3975, 3976, 3980 | 6 |
| Product Team folder (`Product Team / yW_Web \| PAT` and YWPD-17694 NULL handling) | YWPD-TC-3077, 5042, 9448, 9449, 9450, 9451, 9452, 9453, 9454 | 9 |
| Deprecated cases in `yW Web \| PAT` | YWPD-TC-340–350, 352–362, 364–374, 376–386, 8791 | 45 |

Scenarios removed with the 9 Product Team keys (numbers as they were before the
renumbering): 003 (Dynamic Limits distribution/clustering/fence fields, 3077),
008 and 009 (NULL control, NULL Bin validation, 9448/9453), 033–035 (Manual PAT
NULL behaviour, 9451/9452/9453/9454 — the whole former
`07-pat-null-handling-manual.feature`) and 044 (automated Fail the Wafer, 9450).

## 2. PAT function → covering scenario

| Area | Function | Scenario(s) |
|---|---|---|
| Rules | New Static PAT, Test Program level | 001 |
| Rules | New Static PAT, Device level ("Apply PAT Rule to Device level") | 001 |
| Rules | New Dynamic PAT, Test Program / Device level | 002 |
| Rules | Parameter tab cascade (Facility → Work Center/Device/Test Program auto-fill) | 001, 002 |
| Rules | Bin Type Hard Bin / Soft Bin | 001, 002, 008 |
| Rules | Validate PAT Limits Against: gating, Raw Data Spec Limit, Raw Data Control Limit, Custom Limit (Lo/Hi Custom) | 004, 008, 009 |
| Rules | Calculate Seed (lot selection, Calculate), seed = median ± K·IQR/1.35 | 001, 008, 010 |
| Rules | K entered before Calculate Seed (user-confirmed behaviour) | 001, 008, 010 |
| Rules | Re-Calculate Static Limits After: After Every Lots / After Every Days | 001, 008 |
| Rules | PAT Limit to Apply: Both / Lower / Upper | 001, 008, 009, 010 |
| Rules | PAT Bin Details: lower/upper hard and soft bin number/name, Bin Flag Pass/Fail | 001, 002, 009, 010, 011 |
| Rules | PAT Bin Details saved with Hard/Soft Bin Name empty | 039 |
| Rules | PAT Distribution: Unknown, Gaussian, Lognormal | 002, 009, 011 |
| Rules | Email Notification: Owner of PAT rule gating, Name, E-mail | 005, 001, 011 |
| Rules | Required-field validation (10 messages) | 003 |
| Rules | Value of K column position and values | 006 |
| Rules | Copy Static / Copy Dynamic | 008, 009 |
| Rules | Edit Static / Edit Dynamic | 010, 011 |
| Rules | Edited static limits applied by Manual PAT | 029 |
| Rules | Rules on NULL-reading parameters (Pass the Die / Fail the Die with a NULL Bin, as fixtures only) | 007 |
| Rules | Delete single, delete multiple, in-use refusal | 052, 048 |
| Radial Zones | Create (Wafer Size, # of Zones, UOM, Apply, Distance from Center) | 012, 038 |
| Radial Zones | Copy, Edit (Update), Clear Filter, blank name, Delete (soft) | 013, 014, 015, 016, 017, 052 |
| Zonal PAT | Rules using a PAT Radial Zone, policy, automation with Yes → P wafers equal to the per-zone oracle | 038, 039 |
| Zonal PAT | PAT_PolicyWithAPLimits.OutputFileCSVPath and the zone CSV contents | 038 |
| Policies | New Policy, Test Program level, static and dynamic | 018 |
| Policies | New Policy, Device level, static and dynamic | 019 |
| Policies | PAT Rules table filtered by selection; Enable Multi Site DPAT Functionality | 018, 021, 022 |
| Policies | On Policy Execution option | 018, 021 |
| Policies | Blank name blocked | 020 |
| Policies | Copy, Edit | 021, 022 |
| Policies | Multi-rule policies with NULL-parameter rules (one NULL rule, two consecutive) | 023 |
| Policies | Delete single, delete multiple, attached-to-automation refusal | 051, 049 |
| Manual PAT | Facility required banner | 024 |
| Manual PAT | Auto-cascade, RUN PAT, header (LOTS/Wafers Selected, Device, Test Program, Policy) | 025, 026 |
| Manual PAT | Missing PAT Parameter(s) Information label; GENERATE ASSEMBLY MAP hidden; PRINT MAP TO EXPORT disabled | 025 |
| Manual PAT | Total Dies = IncludeInYield=1 count; yield on Wafer Map/Histogram/Trend/Summary = oracle | 026 |
| Manual PAT | Merged (M) source wafer (lot 73632 wafer 5) | 026 |
| Manual PAT | SAVE TO YIELDWERX → MP wafer, Probing_Sequence −5, WAFER/BIN_SUMMARY/die rows | 026, 028 |
| Manual PAT | Enable/disable rule + EXECUTE, edit rule from Actions, Multi Site toggle | 027 |
| Manual PAT | Legend, Zoom, Reset Zoom, tooltip, chart context menu, Die Loss / BY Wafer / BY Lot charts, Export PNG | 027 |
| Manual PAT | Down Grade / Scrape Die (custom hard/soft bin) | 028 |
| Automation | Create Automate Business Policy Rule (Data Set Size, Facility, Test Program, Policy, email addresses) | 031, 038 |
| Automation | Missing Policy toast | 030 |
| Automation | Confirmation Required: Cancel | 032 |
| Automation | Yes — historical processing → P wafers (−2), per level, oracle-checked | 033, 038, 039 |
| Automation | No — new data only (historical untouched / new upload processed) | 040, 043 |
| Automation | Lot/Wafer Processed grid counts (known defect) | 034 |
| Automation | Two policies at once | 036 |
| Automation | Multi-rule policy with NULL-parameter rules: valid-parameter die results unchanged | 037 |
| Automation | Un-automate (Yes/No) | 041 |
| Automation | Delete automation (soft) | 050 |
| Automation | Edit an automation entry | **not designed** — no source case; open question |
| Dashboard | Policies not Created/Automated, Policies Executed, Wafer Processed List grids and columns | 035 |
| Dashboard | Bin Yield = source yield, PAT Yield = DPAT_Yield = P yield, Yield Loss/gain, Wafer Status WAFER_CREATED, Show Inactive Wafers | 033, 035 |
| Realtime | Upload during PAT (same / added parameters), re-probe, enqueued delete, large load with GDBN/Z | 044, 045, 046, 047 |
| Desktop | Bin Wafer Map, Data Extraction, Parametric Histogram (PAT limits) | follow-up notes in 033, 037, 042 |
