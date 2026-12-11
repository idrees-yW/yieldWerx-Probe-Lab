# SBL/SYL regression — coverage matrix

Source: the 52 Published AIO cases under "Module-Level End-to-End Testcases /
Web Application / yW Web | SBL/SYL" (33) and its "CRs / YWPD-9522" sub-folder
(19). They map to the 28 consolidated scenarios `TC-SBLSYL-REG-001..028`.
Each source key appears once in the table below. It also appears in the
`@covers:` tag of every scenario listed against it.

**25 of the 52 source cases have a title only in AIO:** YWPD-TC-8706, 8707,
8717 and 8720–8741 have no steps, description or precondition. For these
cases the scenario steps come from the title. Their extra detail is marked
`TODO(spec)`, and the scenario is tagged `@confirm`.

Disposition: **kept** = the scenario carries the case's checks; **merged** =
the case follows the same flow as another case and becomes the same scenario
or one of its Examples rows; **split** = the case's checks are spread across
several scenarios; **title-only** = the steps were derived from the AIO title;
**deferred** = `@manual @automation-deferred`.

## 1. Source case → consolidated scenario

| Source key | Title (short) | Folder | New case(s) | Disposition / reason |
|---|---|---|---|---|
| YWPD-TC-473 | "Screen" added to Monitor By for Final Test | CRs / YWPD-9522 | 001 | merged with 474, 476: same Parameter-tab flow for an FT Facility |
| YWPD-TC-474 | Monitor By / Template Screen Type auto-fill | CRs / YWPD-9522 | 001 | kept: "Screen" + "FT First Pass" auto-filled. The title says Work Center and the steps say Facility, so 001 selects both |
| YWPD-TC-475 | WS: Monitor By Wafer/Lot, 7 Template Wafer Types | CRs / YWPD-9522 | 002 | kept |
| YWPD-TC-476 | FT: Monitor By Screen/Lot, 5 Template Screen Types | CRs / YWPD-9522 | 001 | merged into 001: exact option lists. Recon 2026-11-26: the build labels are "FT Merge (FT First Pass + Retest)", "QA First Pass", "QA Merge (QA First Pass + Retest)" (AIO wording outdated) |
| YWPD-TC-477 | FT rules in "Work Center" column of SBL/SYL Template | CRs / YWPD-9522 | 016 | kept; the FT rule is row 5 of 009 |
| YWPD-TC-478 | "Level of Monitoring" after "Rule Name" | CRs / YWPD-9522 | 026 | merged with 479: same table |
| YWPD-TC-479 | Level of Monitoring = Wafer / Screen / Lot from Monitor By | CRs / YWPD-9522 | 026 | kept: Examples rows Wafer, Lot, Screen |
| YWPD-TC-480 | "Include in Yield" tick box for all Template Screen Types | CRs / YWPD-9522 | 003 | kept: one Examples row per Template Screen Type. Recon: "Include in Yield" is below "Apply Rule on Device level"; there is no "MES Integration" (open question 16) |
| YWPD-TC-481 | Chart Settings interface updated | CRs / YWPD-9522 | 019 | merged: the same Edit Settings flow as 482–491 |
| YWPD-TC-482 | "Chart Title" grayed out | CRs / YWPD-9522 | 019 | merged |
| YWPD-TC-483 | "Max Point to Draw" editable, default 25 | CRs / YWPD-9522 | 019 | merged; the saved effect is also checked in 021 (2550) |
| YWPD-TC-484 | "Group By" grayed, Wafer / Lot / Screen per rule | CRs / YWPD-9522 | 019 | merged: Examples rows Wafer, Lot, Screen |
| YWPD-TC-485 | "Bin Type" grayed, H or S | CRs / YWPD-9522 | 019 | merged. Only H is covered, because the 1350 rules are Hard Bin; S is open question 10 |
| YWPD-TC-486 | "Bin Number" grayed, the rule's bins | CRs / YWPD-9522 | 019 | merged |
| YWPD-TC-487 | "Generate alerts on historical chart data" editable | CRs / YWPD-9522 | 019 | merged |
| YWPD-TC-488 | "MES Integration" grayed, the rule's value (FT) | CRs / YWPD-9522 | 020 | kept separately because it applies to FT only. Recon: the Parameter tab has no "MES Integration" control (open question 16) |
| YWPD-TC-489 | "Include in Yield" grayed, the rule's value | CRs / YWPD-9522 | 019 | merged |
| YWPD-TC-490 | "Template Wafer Types" grayed (WS) | CRs / YWPD-9522 | 019 | merged: WS Examples rows |
| YWPD-TC-491 | "Template Screen Types" grayed (FT) | CRs / YWPD-9522 | 019 | merged: FT Examples row |
| YWPD-TC-1350 | Create rule, Execute, Template, View Chart (data set Rule 1–4) | yW Web \| SBL/SYL | 009, 010 | split: create/save (009) and Execute/Template/View Chart (010). The 4 data-set rules become Examples rows. WEB SMALL DATASET is replaced by CUSTOMER X, and the reference PNGs need a new baseline (open question 6) |
| YWPD-TC-2547 | Edit rule, confirmation, OK | yW Web \| SBL/SYL | 012 | kept |
| YWPD-TC-2549 | Delete rule, "Success! Rule has been Deleted" | yW Web \| SBL/SYL | 028 | kept: teardown |
| YWPD-TC-2550 | Edit chart settings (General / SBL Alarm Settings), Save changes | yW Web \| SBL/SYL | 021 | kept |
| YWPD-TC-2552 | Refresh Chart from the Setting menu | yW Web \| SBL/SYL | 022 | kept; adds a point-value check |
| YWPD-TC-2555 | Chart filters: Passing / SBL1 / SBL2 Failing Points, dates, Sort Option, Show Inactive Wafers, Reset Filter | yW Web \| SBL/SYL | 023 | kept: Examples row per point class |
| YWPD-TC-2558 | Lot Hold / Release on the SBL/SYL Dashboard | yW Web \| SBL/SYL | 027 | kept. The data set's Test Program "PREBAKE_A_4670" is replaced by "PREBAKE" (open question 12) |
| YWPD-TC-3656 | SBL/SYL Template filters, Search, Reset | yW Web \| SBL/SYL | 015 | kept |
| YWPD-TC-8706 | FT chart opens in new window from View Chart | yW Web \| SBL/SYL | 017 | title-only; merged with 8733 |
| YWPD-TC-8707 | "Update Settings" below "View Chart" in Actions | yW Web \| SBL/SYL | 018 | title-only; kept |
| YWPD-TC-8717 | Rule created and saved | yW Web \| SBL/SYL | 009 | title-only; merged: the 1350 flow carries it |
| YWPD-TC-8720 | Realtime charts update on real-time upload | yW Web \| SBL/SYL | 025 | title-only; kept: `@realtime-upload` (SPC part is open question 11) |
| YWPD-TC-8721 | SBL Rule settings interface updated | yW Web \| SBL/SYL | 019 | title-only; **mapping unsure**: placed with the chart settings interface (481). It could instead mean the rule's SBL tab (open question 9) |
| YWPD-TC-8722 | "Use Robust Statistics Calculation" on SBL and SYL tabs | yW Web \| SBL/SYL | 004 | title-only; merged with 8725 |
| YWPD-TC-8723 | Robust tick box enables robust (formula) calculation | yW Web \| SBL/SYL | 008 | title-only; merged with 8726. Needs the formula (open question 1) |
| YWPD-TC-8724 | Fields grayed when Monitor SBL / Monitor SYL unchecked | yW Web \| SBL/SYL | 005 | title-only; kept: Examples SBL, SYL |
| YWPD-TC-8725 | Mean/SD labels become Median/IQR labels | yW Web \| SBL/SYL | 004 | title-only; merged |
| YWPD-TC-8726 | Wafer Bins Details after Calculate differ robust vs standard | yW Web \| SBL/SYL | 008 | title-only; kept: both sets are compared with an oracle and with each other |
| YWPD-TC-8727 | SBL1/SBL2 shown in green (robust, Median/IQR radio) | yW Web \| SBL/SYL | 007 | title-only; merged with 8728 (Examples row SBL) |
| YWPD-TC-8728 | SYL1/SYL2 shown in green (robust, Median/IQR radio) | yW Web \| SBL/SYL | 007 | title-only; merged (Examples row SYL) |
| YWPD-TC-8729 | Sigma values user-defined, 2 decimals, ± | yW Web \| SBL/SYL | 006 | title-only; kept. Behaviour for invalid input is open question 4 |
| YWPD-TC-8730 | SBL unchecked → SBL_CalculationMethod NULL | yW Web \| SBL/SYL | 011 | title-only; merged with 8731 (Examples row) |
| YWPD-TC-8731 | SYL unchecked → SYL_CalculationMethod NULL | yW Web \| SBL/SYL | 011 | title-only; merged (Examples row) |
| YWPD-TC-8732 | Template filter for a device, no exception | yW Web \| SBL/SYL | 015 | title-only; merged into the 3656 flow |
| YWPD-TC-8733 | View Chart for a new FT rule | yW Web \| SBL/SYL | 017 | title-only; kept |
| YWPD-TC-8734 | New rule saved | yW Web \| SBL/SYL | 009 | title-only; merged: near-duplicate of 8717 |
| YWPD-TC-8735 | Line graph plots robust data | yW Web \| SBL/SYL | 024 | title-only; merged with 8736–8738: same chart, same robust rule |
| YWPD-TC-8736 | Y-axis Median instead of Mean | yW Web \| SBL/SYL | 024 | title-only; merged |
| YWPD-TC-8737 | Header shows Average Median | yW Web \| SBL/SYL | 024 | title-only; merged |
| YWPD-TC-8738 | Failure occurrence from robust calculation | yW Web \| SBL/SYL | 024 | title-only; merged |
| YWPD-TC-8739 | Rule Version prompt | yW Web \| SBL/SYL | 012 | title-only; merged: read as 2547's confirmation dialog (open question 7) |
| YWPD-TC-8740 | Cancel flow | yW Web \| SBL/SYL | 014 | title-only; **deferred**: which Cancel is meant is unknown |
| YWPD-TC-8741 | Version / Modified By / Modified Date columns | yW Web \| SBL/SYL | 013 | title-only; kept |

**Totals:** 52 source cases map to 28 scenarios. 12 of the scenarios are
Scenario Outlines, with 41 Examples rows in all. 0 cases are unmapped and 0
are dropped. 1 scenario is `@manual @automation-deferred` (014). 1 scenario
is `@realtime-upload` (025). 0 scenarios are `@desktop-followup`, because no
source case checks a desktop report.

Obsolete data replaced:

- "WEB SMALL DATASET" (1350) → CUSTOMER X / WAFER SORT / 4670 / PREBAKE.
- Test Program "PREBAKE_A_4670" (2558) → PREBAKE.
- Final Test data → FINAL TEST / FINAL TEST / MP6908GJ / MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS (recon 2026-11-26). CUSTOMER X holds no Final Test data.

## 2. SBL/SYL function → covering scenario

| Area | Function | Scenario(s) |
|---|---|---|
| Rule form | Monitor By / Template Screen Type auto-fill and options (FT) | 001 |
| Rule form | Monitor By / Template Wafer Type options (WS) | 002 |
| Rule form | Include in Yield per Template Screen Type | 003 |
| Rule form | Use Robust Statistics Calculation; Mean/SD → Median/IQR labels | 004 |
| Rule form | Monitor SBL / Monitor SYL unchecked → tab grayed out | 005 |
| Rule form | Sigma user-defined values | 006 |
| Rule form | SBL1/SBL2, SYL1/SYL2 shown in green from Median/IQR | 007 |
| Rule form | Calculate → Wafer Bins Details, standard vs robust (oracle) | 008 |
| Rules | Create/save (Monitor By Wafer/Lot/Screen, Device Level, MES Integration) | 009 |
| Rules | Execute → "Success! SBL/SYL Rule has been Processed.", charts in Template, View Chart | 010 |
| Rules | SBL_CalculationMethod / SYL_CalculationMethod NULL when unmonitored | 011 |
| Rules | Edit + version prompt; Version / Modified By / Modified Date | 012, 013 |
| Rules | Cancel flow | 014 (deferred) |
| Rules | Delete | 028 |
| Template | Devices + date filter, Search, Reset, no exception | 015 |
| Template | Work Center column for FT rules | 016 |
| Template | View Chart (new window, FT); Update Settings link | 017, 018 |
| Charts | Chart Settings interface: grayed fields + editable fields | 019, 020 |
| Charts | Edit Settings → Save changes | 021 |
| Charts | Refresh Chart | 022 |
| Charts | Passing / SBL1 / SBL2 Failing Points, date range, Sort Option, Show Inactive Wafers, Reset Filter | 023 |
| Charts | Robust statistics: line graph, Median Y-axis, Average Median header, failures | 024 |
| Real-time | Charts update on real-time upload | 025 |
| Dashboard | Level of Monitoring column | 026 |
| Dashboard | Lot Hold / Release (Lot Hold Disposition) | 027 |
| Rules | Copy a rule | **not designed**: no source case |
| Dashboard | Alerts / alarms firing on SBL1/SBL2 violation (e-mail, hold) | **not designed**: no source case beyond the "Generate alerts on historical chart data" checkbox; open question 13 |
