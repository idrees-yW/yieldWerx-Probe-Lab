---
name: gdbn-regression
description: Run the yieldWerx Web GDBN / GDBN-Z regression on its own (historical data + real-time upload) in the visible browser, check every G/Z/MG/MZ wafer against the MPS SFM formula sheet and the die table, verify the database and the desktop reports (1 and 2 wafers selected), watch the GDBN service log, clean up the owner's way, and report. Use when the QA owner asks to test, re-test or regress GDBN / GDBN-Z alone; for PAT + GDBN together use combined-regression.
---

# GDBN / GDBN-Z regression

## Why
GDBN decides which good dies are scrapped. A wrong neighbourhood calculation silently changes yield, so it is a
**blocker**. The expected values come from the QA owner's MPS sheet, never from the app.

## What
- Suite `web-modules/gdbn` (playwright-bdd, headed).
- Cases: `docs/qa/gdbn-automation-suite/` (AIO folder #1367).
- Formula: `docs/qa/gdbn-automation-suite/mps-algorithm-sheet.md` (SFM = Σ weight × binary / Σ weight over the present neighbours; weights 1-2-1 / 2-4-2 / 1-2-1; missing edge positions excluded) and `sfm-algorithm.md`.
- Phases and the wafer rule: `web-modules/gdbn/README.md`.

## When
- The QA owner asks for a GDBN-only regression.
- In a cycle plan, run it after PAT and before combined.

## Where
- Web app: http://localhost:9090. DB: from the suite's `.env.qa`; never print it.
- Upload Service process "REG-RT Customer X" for real-time.
- Desktop app (same build as the web app under test; written on 4.2.27.22023), open on the suite DB.
- Logs: `C:\YieldWerxLogs\yw_gdbn_service.log` and `yw_web.log`.

## How
1. Preflight, as in pat-regression:
   - keep-awake is running;
   - the Upload Service is RUNNING;
   - the desktop window is found;
   - only the source wafers exist;
   - the log offsets are recorded.
2. Historical: from `web-modules/gdbn`, run `npm run gdbn:regression`. Phases run in order: configuration → manual MG/MZ → automation G/Z (one automation per device/TP) → consumers → late producers → teardown. The global setup fingerprints the source wafers, and the teardown fails the run if any of them changed.
3. Real-time: the `@realtime-upload` cases.
   - On the basis of historical data (owner 2026-12-01): automate with "Yes" (TC-033), then upload (TC-064, re-probe TC-065); historical and uploaded wafers must both have G/Z. TC-042 alone tests the "No" option.
   - Multi-probe rule: G/Z built on the FINAL probe (the merged "M" wafer, -1, for a multi-probed wafer; MG/MZ are Manual GDBN).
   - Re-upload under a new wafer id (same facility, work center, device, TP and lot).
   - G/Z wafers must appear by themselves.
   - Check that SourceWaferSequence of the generated wafer is filled in.
4. MPS sheet check:
   - for a sample of the dies a G/MG wafer failed, and edge dies in particular, recompute SFM from the source die table with the sheet's weights and compare with the threshold;
   - record which edge-die behaviour the app shows. In the sheet's Condition B note, MPS expects a pass where the yW algorithm fails;
   - re-check each logged GDBN bug against the sheet: still genuine, explained by the edge-die rule, or fixed.
5. DB: WAFER (Probing_Sequence -3/-4/-6/-7), BIN_SUMMARY, the die table, GDBN_Dashboard (GdbnYield/GdbnzYield). Use the queries in `docs/qa/combined-regression/db-verification-queries.md`.
6. Desktop: the agreed reports with 1 wafer, then with 2 wafers (source + generated).
7. Cleanup, logs and report: as in pat-regression. Delete wafers only after every dependent case has run; delete real-time uploads in their own pass; delete only `GDBN-REG-*` items.

## Gotchas
- Manual GDBN "Save All to YieldWerx" and "Apply Other Lots/Wafers" appear only when MORE than 1 wafer is selected (YWPD-TC-539, owner 2026-11).
- Manual GDBN does not offer an automated policy. Un-automate first (TC-041).
- The teardown fails if a real-time automation was not un-automated. Check the Automate Business Rules list before teardown.
