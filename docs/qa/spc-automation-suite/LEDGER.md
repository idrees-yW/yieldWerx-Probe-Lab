# SPC Automation Regression Suite — ledger

| Field | Value |
| --- | --- |
| Module | yW Web SPC (Statistical Process Control), web application + desktop "Create/Request SPC Template" |
| Source cases | 22 Published, non-UAT cases: 18 in Module-Level End-to-End Testcases / Web Application / yW Web \| SPC, 4 in its YWPD-21853 / QA sub-folder. Excluded: 45 Deprecated, 54 Under Review, 2 Draft. The YWPD-22618 sub-folder is empty. Export: `.probe/artifacts/spc-automation-suite/10-spec/aio/spc-source.json` (digest `spc-source-digest.md`) |
| Consolidated scenarios | 20 (TC-SPC-REG-001 to 020): 19 to automate (1 `@realtime-upload`, 4 `@desktop`), 1 `@manual @automation-deferred` (e-mail, SMTP broken on this environment) |
| Target AIO folder | Module-Level End-to-End Testcases / Web Application / yW Web \| SPC / SPC Automation Regression Suite (#1374) |
| Environment | yieldWerx web localhost:9090 + desktop 4.2.27.22023 on yW_idrees_19_license2; CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632 |
| Status | **Draft, 2026-11-28.** Web recon done (read-only, `web-modules/sbl-syl/reports/spc-recon/`). Desktop recon is blocked: in the unattended session the desktop app ignored mouse clicks on the selection lists (keyboard works), so no SPC template could be created yet. Design Gate not yet requested. |

## Gate approvals

| Gate | Scope | Approved by | Role | Timestamp | Note |
| --- | --- | --- | --- | --- | --- |
| Design Gate | feature | Muhammad Idrees | QA owner | 2026-11-30 | Stated in session: "YWPD-38351 not reproduced means SPC working correctly except YWPD-38352. So, push test cases of SPC in regression suite". Known gap visible at approval: TC-SPC-REG-006 carries @known-defect:YWPD-38352. |

## Case amendments

| Date | Trigger (source) | TCs touched | Classes | Invalidates | Record |
| --- | --- | --- | --- | --- | --- |
| 2026-11-28 | Initial draft from the 22 AIO source cases + web recon | whole set | scope | nothing synced yet | coverage-matrix.md |
| 2026-11-30 | Case Sync (live): 20 created in AIO folder #1374, YWPD-TC-12127 ... YWPD-TC-12146; keys written back to the feature files | all 20 | sync | none | .probe/artifacts/spc-automation-suite/25-aio-sync/aio-sync.md |
| 2026-11-30 | YWPD-38351 not reproduced (live re-check: template 195 went 20 -> 23 points from CUSTOMER X uploads) | TC-SPC-REG-019 | text-only (tag removed) | nothing synced yet; script now expected to pass | this row |
| 2026-12-08 | QA owner: Historical Data Time Frame is Years / 30 (not 5); wafer counts are never fixed (PREBAKE 20 -> 21 after wafer 33) | TC-SPC-REG-001, 002, 003 | expected-value (Interval 5 -> 30; DB check now: every source wafer inside the time frame) | AIO re-sync of YWPD-TC-12127/12128/12129; earlier run evidence stale | this row |
| 2026-12-08 | Run 2026-12-08: TC-006 passed while tagged @known-defect:YWPD-38352. Search 404 is still present, but Reject no longer depends on Search (detected once, not clicked again; QA owner) | TC-SPC-REG-006 | text-only (tag removed) | AIO re-sync of YWPD-TC-12132 | this row |
| 2026-12-08 | QA owner: link every SPC bug (open and fixed) to its cases | TC-SPC-REG-001..020 | traceability (AIO Jira links) | none | bug-links.json |
| 2026-12-08 | QA owner: YWPD-38827 logged, TC-019 fails only on the two-template edge case | TC-019 | text-only (tag @known-defect:YWPD-38827) | AIO link added (YWPD-TC-12145) | this row |
| 2026-12-08 | Recon on 4.2.27.22023: MR2 for a yield chart has Lot Stats, Control Limits and Summary, no per-point moving range | TC-013 | structural + expected-value | AIO re-sync of YWPD-TC-12139 | this row |
| 2026-12-08 | Automated; expected result made exact ("each failed point once") | TC-014 | expected-value | AIO re-sync of YWPD-TC-12140 | this row |
| 2026-12-08 | Run: Test Chart stores a simulated point (IsSimulated) and the service logs real-time processing; no "Ping:Ping" line (open question to the owner) | TC-011 | structural + expected-value | AIO re-sync of YWPD-TC-12137 | this row |
| 2026-12-08 | QA owner: Parametric Trend Group By Wafer and Lot, Plot By not None; recon: one template per parameter | TC-003 (Scenario Outline Wafer / Lot) | structural + scope | AIO re-sync of YWPD-TC-12129 | this row |
| 2026-12-08 | Recon templates 260-263: CTL = mean of the starting points' die values, UCL/LCL = CTL ± 3 population SD | TC-018 | expected-value | AIO re-sync of YWPD-TC-12144 | this row |
| 2026-12-08 | Automated (Edit Settings, Test Parameters filter); TC-004 tagged @known-defect:YWPD-38352 (Search) | TC-008, TC-004 | text-only (tags) | none | this row |
| 2026-12-08 | QA owner: push the updated SPC cases to AIO | TC-SPC-REG-001..020 | sync | none | AIO re-sync (live): 20 updated in folder #1374 (folderTemplate pointed at 1374 for this push only, then restored; the plugin sync ignores folderMap). Folder, status, tags and Jira links verified unchanged; Outline data sets verified on 12129 / 12135 |

## Coverage of the source cases

| Source | Scenario(s) |
| --- | --- |
| YWPD-TC-958 | 001, 004 |
| YWPD-TC-1038 | 014 |
| YWPD-TC-1094 | 007 |
| YWPD-TC-1342 | 003, 004, 005, 018 |
| YWPD-TC-2514 | 002, 005 |
| YWPD-TC-2523 | 001, 005 |
| YWPD-TC-2528 | 012 |
| YWPD-TC-2529 | 008 |
| YWPD-TC-2531 | 013 |
| YWPD-TC-2532 | 009 |
| YWPD-TC-2533 | 012 |
| YWPD-TC-4212 | 003, 011 |
| YWPD-TC-4492 | 013 |
| YWPD-TC-4607 | 010 |
| YWPD-TC-7033 | 015 |
| YWPD-TC-7035 | 015 |
| YWPD-TC-7036 | 016 |
| YWPD-TC-7037 | 016 |
| YWPD-TC-8772 | 019 |
| YWPD-TC-8773 | 001, 020 |
| YWPD-TC-8774 | 002, 017 |
| YWPD-TC-8775 | 003 |

YWPD-TC-997 (Deprecated) is referenced by 006 only because the "Reject" action exists on 4.2.27.22023.

## Defects (2026-12-03 recon)
| Key | Summary | Severity / Priority | Status | Record |
| --- | --- | --- | --- | --- |
| YWPD-38485 | Calendar opens collapsed (10 px) on SPC Template, Failure Summary and the chart Filter Options; only MR2 works. The chart filter dates are read-only, so the time filter is unusable | 3 / High | filed 2026-12-03 (QA owner request, owner video) | bugs/jira-2026-12-03-calendar.json, bugs/evidence/2026-12-03-calendar/ |
| YWPD-38486 | Desktop SPC Settings accepts Rule9 -1 ("Yield drops from -1%"), so the template never alarms | 3 / High | filed 2026-12-03 (reproduced live for the owner) | bugs/jira-2026-12-03-rule9-negative.json |
| YWPD-38487 | Desktop SPC Settings: Rule9 "abc" or empty shows the raw "Input string was not in a correct format." | 1 / Low | filed 2026-12-03 (reproduced live for the owner) | bugs/jira-2026-12-03-rule9-raw-message.json |
| draft | Chart date filter: Wafer Count / Dies Count / Average Yield / Data Summary are not filtered ("Wafer Count: 24" with "18 Of 24") | proposed 2 / Medium | DRAFT, the owner reproduces and decides | bugs/DRAFT-spc-chart-date-filter-header-not-filtered.md |
| draft | Desktop SPC Settings accepts an invalid Alert Recipient e-mail ("not-an-email"); the web refuses it | proposed 2 / Medium | PARKED (owner 2026-12-03: "leave it"); not filed | bugs/DRAFT-spc-desktop-invalid-recipient-email.md |
| draft | After a web Settings save (OK = regenerate) the template stays "Chart Updated" / PAUSED and gets no real-time points | — | KNOWN ISSUE (owner 2026-12-03: caused by changes through Edit Settings); not filed | bugs/DRAFT-spc-chart-updated-stops-realtime.md |
| YWPD-38506 | Edit Settings "Save changes" + OK on "regenerate" fails on the server: DbUpdateException (msdb sp_send_dbmail permission denied, from the AFTER DELETE triggers on SpcTemplateResult/ControlLimit/ResultSummary), NullReferenceException in CalculateFailureCount, AutoMapperMappingException; no message, template stuck "Chart Updated" | 3 / High | FILED 2026-12-04 (reproduced live, template 221) | bugs/jira-2026-12-04-settings-save-exceptions.json |
| YWPD-38505 | Chart URL of a Rejected template: NullReferenceException in _ChartPanelPartial.cshtml:576, silent redirect to the grid | 1 / Low | CLOSED (Rejected) 2026-12-04: not a bug, per the QA owner | bugs/jira-2026-12-04-rejected-url-nullreference.json |
| YWPD-38552 | SPC service throws InvalidOperationException "Sequence contains no elements" (Enumerable.Average in TransformYieldTrendByWaferToTemplateSummary) for every PAT-generated P wafer (Probing_Sequence -2) matching a Live template; 63 occurrences 2026-12-07, template 227 unchanged; open product question whether SPC should consider generated wafers | 2 / Medium | FILED 2026-12-07 (log scan during PAT regression) | bugs/jira-2026-12-07-spc-generated-wafer-exception.json |
| — | Reject / Deactivate Chart act without confirmation | — | intended (owner 2026-12-03) | — |

## Coverage wave 2 (2026-12-09)

QA owner 2026-12-09: the 20 cases (001-020) did not cover the whole module. Every open item of coverage-inventory.md is now a written case: TC-SPC-REG-021 … 083 (63 cases) in features 09-14 (SPC Settings options, templates grid, lifecycle, Edit Settings, chart window and reports, real-time edges). All are tagged @pending-automation until each is recon'd live and automated; "TODO(recon)" expected values are observed in the app, never guessed. Not yet pushed to AIO (owner rule: test all, then push).
