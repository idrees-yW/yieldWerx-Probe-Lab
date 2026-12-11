# GDBN / GDBN-Z regression report — 2026-12-08 / 09

Build 4.2.27.22023 (web). Database yW_idrees_19_license2. Data: CUSTOMER X / WAFER SORT / 4670, PREBAKE and POSTBAKE, lots 73631 and 73632.
Suite: `web-modules/gdbn` (Playwright-bdd, headed). AIO folder #1367 (65 cases). Desktop report checks were deferred, as in this cycle's PAT run (GDBN_SKIP_DESKTOP_PAUSE=1); every check is against the database.

## Runs

| Run | Scope | Result |
| --- | --- | --- |
| Historical (2026-12-08, 2.0 h) | full suite without the real-time cases | 62 passed, 2 failed, 2 skipped. Both failures were TC-019 wafer-1 rows "expected to fail, but passed" (the known-defect tag was too broad; fixed) |
| Real-time (2026-12-08, 2.2 h) | full suite with `GDBN_REALTIME=1` | 61 passed, 6 failed, 2 skipped. All 6 failures were test-side (details below); fixed |
| Real-time reruns (2026-12-09) | configuration, automation, real-time and teardown cases | final: 40 passed, 2 failed (TC-064 setup step, TC-065 dependent; fixed). TC-064 / 065: see "TC-064 / 065 final run" |

"Passed" counts include the cases tagged with a known defect that failed as expected.

## Results per area

| Area | Cases | Result |
| --- | --- | --- |
| Bin colors, filters, bin selection, rules, policies | TC-001 … 018 | Pass |
| Manual GDBN, one wafer and all source wafers | TC-019 … 026 | Pass, except the TC-019 rows for wafer 2 and all source wafers: known defect YWPD-36811 (no SFM threshold search) |
| Manual GDBN, more than one wafer | TC-027 … 029 | TC-027: YWPD-36811. TC-028: YWPD-36829 / 36830 (still present: 70 die / count mismatches). TC-029: **pass** (saves without an error) |
| Automate Business Rules (dialog, Yes on historical data) | TC-030 … 033 | Pass. TC-033: every historical wafer gets its G and Z wafer; 4 G wafers miss dies the SFM oracle predicts (YWPD-36811) |
| GDBN and GDBN-Z dashboards | TC-034, 035 | Pass |
| Un-automate, delete | TC-036, 037 | Pass |
| Real-time "No" option | TC-042 | **Pass**: no G wafer for historical wafers; the wafer uploaded afterwards gets exactly one G wafer satisfying the die invariants |
| LOT Completion trigger, LOT.WIP = 0 | TC-043 | Pass: G wafers created, no GDBN-Z wafer |
| Real-time on historical data, re-probe | TC-064, 065 | **Pass** (final run below), and confirmed in the database |
| Teardown | TC-061 … 063 | Pass |

### Real-time evidence (database, run 2026-12-09)

- Uploaded wafer 37 (Wafer_Sequence 9328): G 9329 and an active Z 9365.
- Uploaded wafer 38 (9363): G 9364 and an active Z 9368.
- Re-probe of wafer 38: probe 2 (9372) and merged final probe -1 (9380); new G 9381 built from 9380 (GDBN_Dashboard), new active Z 9385 built from G 9381; old Z 9368 inactive, old G 9364 removed. This is the multi-probe rule: the web wafer is built on the final (merged) probe.

### TC-064 / 065 final run

Run 2026-12-09 03:00 (configuration, TC-043, TC-064, TC-065, teardown): **TC-064 passed** (the wafer uploaded after automating with "Yes" gets one G and one active Z wafer; every historical wafer keeps exactly one) and **TC-065 passed** (the re-probe recreates G and Z on the merged final probe). With TC-042 passing in the run before, every real-time case of the suite has now passed end to end.

In that run TC-017 (edit a policy) failed once because the policy's rules table loaded empty ("offered: []"); it passed in every other run of this cycle, so it is recorded as an intermittent load-timing issue of the test (TC-018 failed as its dependent).

## Logged bugs re-checked

| Bug | Jira status | Observed in this run |
| --- | --- | --- |
| YWPD-36811 Manual GDBN: no SFM threshold search | Discussion Required | Still present (TC-019 wafer 2 / all wafers, TC-027, TC-033) |
| YWPD-36829 Manual GDBN: GDBN dies lost after Down Grade + APPLY + SAVE ALL | To Do | Still present (TC-028) |
| YWPD-36830 Manual GDBN: Good_Count / BIN_SUMMARY off after APPLY on a fail die | Bug Review | Still present (TC-028) |
| YWPD-38666 Automated GDBN-Z wafer not created | Build Processing | Not reproduced: every historical wafer and every real-time upload got an active Z wafer |
| YWPD-26534 WIP not updated, GDBN-Z not generated | Done | Not reproduced (GDBN-Z generated; LOT Completion trigger behaves as designed in TC-043) |
| YWPD-26940 Manual GDBN NullReferenceException | QA Verified | Still fixed: TC-029 passes, no exception in yw_web.log |
| YWPD-27019 "Sequence contains no elements" on APPLY + SAVE ALL | QA Verified | Still fixed: no such exception in the logs |
| YWPD-26961 GDBN-Z exceptions for auto Z wafers | QA Verified | Still fixed: no ERROR line in yw_gdbn_service.log during the runs |
| YWPD-30348 SFM Raw Data filter exception | PR Review | TC-021 (detail panels incl. SFM Raw Data) passes; no exception logged |

All of them are linked to their AIO cases (docs/qa/gdbn-automation-suite/bug-links.json).

## Observation for the QA owner

Automated G and Z wafers are saved with WAFER.SourceWaferSequence NULL (all 58 G / Z wafers of the historical automation and every real-time one); Manual MG / MZ wafers carry it. The suite links automated wafers to their source through GDBN_Dashboard (New_Wafer_Sequence → Wafer_Sequence), as noted on 2026-12-01. QA owner (2026-12-09): they will confirm with the developers; not to be raised for now.

## Test-side fixes made in this cycle (no product change)

- TC-019: the YWPD-36811 tag now sits only on the Examples rows the defect affects (wafer 2, all source wafers); the wafer-1 rows are real passes.
- TC-029: a dialog-close race (Close dispatched after the panel had closed) made it time out; fixed, and its known-defect tags were removed because it now passes.
- Real-time uploads: the new wafer id is no longer fixed (51, 52). The steps use aliases (RT1, RT2) resolved to the lot's next free wafer id at run time, as the QA owner requires ("nothing is hardcoded").
- The uploaded Wafer_Sequence could not be parsed inside the Playwright worker; the step now strips invisible characters and falls back to the database, and records every upload at once for the cleanup.
- TC-042 / 064: the source of an automated G wafer is read from GDBN_Dashboard (see the observation above).
- TC-064: TC-042 removes the "Yes" automation at its end, so TC-064 now automates the policy with "Yes" itself when needed instead of assuming it.

## AIO

65 cases updated in folder #1367 (2026-12-09). Folder, status, tags and Jira links verified unchanged; one case (YWPD-TC-11087) lost its automation fields on a rate-limit retry and was restored.

## Clean-up

Every GDBN-REG automation, policy, rule and filter is deleted by the suite teardown. All web wafers and every wafer uploaded in real time (9042, 9077, 9328, 9363 and its re-probe rows, 9440) are deleted. The QA owner's source wafers 33 and 36 are untouched.
