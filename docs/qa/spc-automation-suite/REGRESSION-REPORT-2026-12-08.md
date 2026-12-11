# SPC regression report — 2026-12-08

Build 4.2.27.22023 (web and desktop). Database yW_idrees_19_license2. Data: CUSTOMER X / WAFER SORT / 4670, PREBAKE and POSTBAKE, lots 73631 and 73632.
Suite: `web-modules/spc` (Playwright-bdd, headed). AIO folder #1374 "SPC Automation Regression Suite" (YWPD-TC-12127 … 12146).

## Summary

| | Cases |
| --- | --- |
| Pass | 15 |
| Fail, edge case only, logged (YWPD-38827) | 1 (TC-019) |
| Fail on a logged defect | 2 (TC-004 → YWPD-38352, TC-014 → YWPD-38843) |
| Executed by hand, not automated yet | 1 (TC-017) |
| Manual, not run (SMTP is broken on this environment) | 1 (TC-020) |

Every expected value is computed from the database (die table, SPC tables), never from the page under test.

## Results per case

| Case | What it checks | Result |
| --- | --- | --- |
| TC-001 | Desktop Yield By Wafer/Screen → Create/Request SPC Template | Pass |
| TC-002 | Desktop Yield By Lot → template grouped by lot | Pass |
| TC-003 (Wafer, Lot) | Desktop Parametric Trend, Group By Wafer and Group By Lot, Plot By Mean, Select All → one template per parameter | Pass (newly automated) |
| TC-004 | Template filters (Devices, Test Parameters, dates) | Fail: Search answers 404, YWPD-38352 (known) |
| TC-005 | View Chart opens the chart; status becomes Live | Pass |
| TC-006 | Reject a template that was never viewed | Pass |
| TC-007 | Refresh Charts / Refresh Chart redraw the stored points | Pass |
| TC-008 | Edit Settings saves every editable field; read-only fields unchanged; chart draws at most Max Points | Pass (newly automated). Server error on every save is YWPD-38506 (still present) |
| TC-009 (Passing, Failing) | Chart filter options and Reset Filter | Pass |
| TC-010 | Wafer Count / Average Yield centred and correct | Pass |
| TC-011 | Options > Test Chart > Plot on Chart stores and plots a simulated point that the SPC service processes | Pass (newly automated; no "Ping:Ping" line is logged on this build: suggestion YWPD-38847 filed at the QA owner's request) |
| TC-012 | Favourite chart on the SPC Dashboard and Remove From Favorite | Pass |
| TC-013 | MR2 (Yield By Lot): lot yields, LCL, Min/Max; Excel export with Mean, Stdev, Cpl, Cpk | Pass (newly automated) |
| TC-014 | Failure Summary lists each failed point once; export equals the page | Fail: every point is listed twice, YWPD-38843 (logged by the QA owner) |
| TC-015 | Wafer yield = Passed ÷ Total (IncludeInYield dies) | Pass |
| TC-016 | Lot yield = summed Passed ÷ summed Total | Pass |
| TC-017 | Desktop Yield By Lot report = SPC lot point = die table | By hand: the desktop equals the die table (73631 91.863, 73632 91.849). The SPC lot point of 73631 was 91.893 because real-time wafers never reached it (YWPD-38827). Automation pending: the report draws its values on a canvas |
| TC-018 | Parametric Trend control limits: CTL = mean of the starting points' die values, UCL/LCL = CTL ± 3 SD | Pass (newly automated) |
| TC-019 | Open charts gain one point per wafer uploaded in real time | Partially failed: works with one Live template; with two or more Live templates the SPC service drops every new wafer (YWPD-38827, logged by the QA owner) |
| TC-020 | Alert e-mail shows the real UCL | Manual, not run (SMTP broken) |

## Logged bugs re-checked in this run

| Bug | Status in Jira | Observed today |
| --- | --- | --- |
| YWPD-38827 Real-time points dropped with two or more Live templates | Bug Review | Reproduced (TC-019, TC-017, lot-completion test) |
| YWPD-38843 Failure Summary lists every failed point twice | Bug Review | Reproduced on the page and in the export (52 rows for 26 failures) |
| YWPD-38841 MR2 stays loading when the search finds nothing | Bug Review | Reproduced (JS error "Cannot read properties of undefined (reading 'trim')") |
| YWPD-38506 Edit Settings save: server error (msdb sp_send_dbmail permission denied, NullReferenceException) | Bug Review | Still present on every save |
| YWPD-38352 Template Search answers 404 | Open | Still present |
| YWPD-35508 MR2 Mean / Stdev shown divided by 1000 | Ready for QA | Fixed: page and export show the same values (Mean 91.871, Stdev 0.022) |

All bugs are linked to their AIO cases (docs/qa/spc-automation-suite/bug-links.json).

## Draft for decision

- `bugs/DRAFT-spc-failure-summary-lot-yield.md`: Failure Summary "LOT Yield" (93.292 % / 93.31 %) is not the SPC lot yield (91.893 / 91.849). The view prints a value computed in the compiled service; no database code computes it.

## Answers recorded today

- "Alert on Lot Completion" = AlertOnWIP 0 on both the desktop and the web (AlertOnWIP means "alert per wafer while the lot is in WIP"). Not a bug; TC-008 now checks this mapping.
- The lot-completion effect (LOT.WIP 0 → 1) could not be observed: with three Live templates every upload was dropped by YWPD-38827. It can be completed when only one template is Live.

## Changes made in this cycle

- Newly automated: TC-003 (both groupings), 004, 008, 011, 013, 014, 018. Only TC-017 remains pending.
- Cases amended and pushed to AIO (20 updated in folder #1374; folder, status, tags and Jira links kept).
- Desktop template creation: 15 s per template, 43 s including the report selection (was 1.8–2.5 min). One long-lived PowerShell runs all desktop actions instead of a new process per click.
- Time frame Years / 30; no wafer count is fixed anywhere.

## Clean-up

All suite templates and the test wafers uploaded today are deleted. The QA owner's wafers 33 and 36 and templates 271 / 272 are untouched. LOT.WIP of lot 73631 POSTBAKE is back to 0.
