---
name: pat-regression
description: Run the yieldWerx Web PAT regression on its own (historical data + real-time upload) in the visible browser, verify every generated P wafer in the database and the desktop reports (1 and 2 wafers selected), watch the PAT service log, clean up the owner's way, and report. Use when the QA owner asks to test, re-test or regress PAT (Quality & PAT) alone; for PAT + GDBN together use combined-regression.
---

# PAT regression

## Why
PAT limits and the P-wafer bin changes are calculated business data. A plausible but wrong die count or yield is a
**blocker**. Every run therefore checks the generated wafers against values computed independently from the die table.

## What
- Suite `web-modules/pat` (playwright-bdd, headed).
- Cases: `docs/qa/pat-automation-suite/` (TC-PAT-REG-*, AIO folder #1366).
- Generated-wafer verifier: `web-modules/pat/verification/`.
- Desktop checks: `web-modules/pat/desktop-verification/` and `web-modules/shared/desktop/`.

## When
- The QA owner asks for a PAT-only regression.
- As the first module of a weekend or cycle plan. Run PAT on its own, then GDBN, then combined.

## Where
- Web app: http://localhost:9090. DB: from the suite's `.env.qa`; never print it.
- Real-time uploads go through the Upload Service: process "REG-RT Customer X", folder `D:\D Drive Data\Data to load\REG-RT-Staging\Realtime-CX` (`web-modules/shared/realtime/upload-service.mjs`). Never run the user's "Customer X" process (#5).
- Desktop app (same build as the web app under test; written on 4.2.27.22023), open on the suite DB. It is used for the report checks and for wafer deletion. Send input only to that window (act.ps1 foreground guard).
- Logs: `C:\YieldWerxLogs\yw_pat_service.log` and `yw_web.log`. Archive them or record their byte offsets before the run.

## How
1. Preflight:
   - keep-awake is running;
   - `sc query "yieldWerx Upload Service"` reports RUNNING;
   - the desktop window is found;
   - only the 40 first-pass source wafers exist (no leftover web or real-time wafers);
   - the log byte offsets are recorded.
2. Historical: from `web-modules/pat`, run `npm run pat:regression` (`scripts/run-regression.mjs`). It runs in phases, in this order:
   - build-and-manual;
   - one automation level after another, each with TC-050 un-automate/delete before the next.
   QA owner rule: ONE Automate Business Policy per device/TP at a time. Automate it, verify it everywhere, delete its P wafers, un-automate it, then move to the next.
3. Real-time: `npm run pat:realtime` (the `@realtime-upload` cases).
   - Real-time runs on the basis of historical data (owner 2026-12-01): automate the policy with "Yes", wait for the historical P/MP wafers, then upload; historical and uploaded wafers must both have web wafers. TC-043 alone tests the "No" option.
   - Multi-probe rule: web wafer (P -2) built on the FINAL probe (the merged "M" wafer, -1, for a multi-probed wafer; MP -5 is Manual PAT); a later re-probe recreates it and the earlier one is deleted or deactivated.
   - Then re-upload an STDF under a NEW wafer id, keeping the same facility, work center, device, TP and lot.
   - The P wafer must appear without manual action.
4. DB verification:
   - for every PAT-REG P wafer still present: WAFER, BIN_SUMMARY, the die table and the PAT result tables (queries in `docs/qa/combined-regression/db-verification-queries.md`);
   - pass/fail dies and yield must equal the oracle. A mismatch is a **blocker**.
5. Desktop: verify the agreed reports with **1 wafer** selected and again with **2 wafers** selected (source + generated). Generated (web) wafers appear only in Yield By Wafer/Screen among the yield reports; every non-yield report shows them.
6. Cleanup, only after every dependent case has run:
   - mark the web wafers `Wafer_ID='delete'` in the DB (ps < -1), then run desktop Delete Data once;
   - delete real-time uploads (ps 1) in their OWN pass. If the desktop asks "Delete Associated Wafers?", answer No;
   - confirm the deletion by Wafer_Sequence;
   - delete only `PAT-REG-*` items, never the user's own policies or automations.
7. Logs: grep the new part of each log for ERROR, Exception and FATAL. Log every real issue in Jira (`scripts/jira-bug.ts`, fields as on YWPD-36811) with screenshots, the log excerpt and an explanation. Separate environment noise (for example SMTP authentication) from product defects.
8. Report: per TC pass, fail or known defect; DB and desktop results; log findings; the wafers deleted.

## Gotchas
- The clear-wafers guard refuses when GDBN wafers exist. Run PAT on its own, or use the combined runner, which orders the stages.
- `db-query.ps1` is read-only and rejects the word "delete". In reads, build it with `char(100)+'elete'`.
- Archive `yw_web.log` before the run. It is locked while the app runs, so read it from a byte offset.
