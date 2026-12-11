---
name: spc-regression
description: Run the yieldWerx SPC regression (historical data + real-time upload). Creates SPC templates from the desktop Yield reports ("Create/Request SPC Template"), checks the web Realtime SPC Templates, charts, dashboard and calculations against an independent die-table oracle in the visible browser, cleans up only the suite's templates and test wafers, and reports. Use when the QA owner asks to test, re-test or regress SPC (Closed Loop Monitoring > SPC).
---

# SPC regression

## Why
SPC yield points and the Rule9 limit decide which wafers raise alarms. A plausible but wrong yield or failure count is
a **blocker**. Every value is therefore checked against Passed / Total Units computed from the die table.

## What
- Suite `web-modules/spc` (playwright-bdd, headed).
- Cases: `docs/qa/spc-automation-suite/` (TC-SPC-REG-001..020; AIO folder #1374 "SPC Automation Regression Suite").
- Oracle: `web-modules/spc/src/core/spcOracle.ts`.
- Desktop driver: `web-modules/spc/src/core/spcDesktop.ts`.
- Recon notes: `.probe/artifacts/spc-automation-suite/10-spec/knowledge-notes.md`.

## When
- The QA owner asks for an SPC regression.
- Run it on its own: it uses both the desktop app and the browser, so never alongside another suite.

## Where
- Web: http://localhost:9090. DB: from the suite's `.env.qa`; never print it.
- Desktop app (same build as the web app under test; written on 4.2.27.22023) open on the suite DB (`E2E_DB_NAME`), with no report and no **Delete Data** dialog open. A leftover Delete Data dialog is modal and swallows every mouse click.
- Upload Service process "REG-RT Customer X" for the real-time stage.
- Logs: `C:\YieldWerxLogs\yw_SPC_service.log` and `yw_web.log`.

## How
1. Preflight:
   - keep-awake is running;
   - the Upload Service is RUNNING;
   - the desktop shows only the main window. Check with `shared/desktop/uia-rect.ps1 -name "Delete Data"`, which must print NONE.
2. From `web-modules/spc`, run `node scripts/run-regression.mjs`. Stages:
   - **historical:** the desktop creates the templates (Yield By Wafer/Screen and Yield By Lot; CUSTOMER X / PREBAKE, both lots; time frame Years / 30 so that no historical data is missed (owner 2026-12-08); owner e-mail in both e-mail fields). Then the web checks run.
   - **realtime:** keep the charts open and upload 3 wafers through the Upload Service. The charts must grow by themselves.
   - **cleanup:** delete only the suite's SpcTemplate rows. The ids are recorded at creation in `reports/spc-templates.json`.
   - **wafers:** delete the uploaded wafers (DB mark + desktop Delete Data; retried once).
3. Oracle rules (verified on template 127, 2026-11-28):
   - Total Units = dies with IsIncludeInYield = 1;
   - Passed Units = PF_Flag 'P';
   - Yield = Passed / Total;
   - a lot point = summed Passed / summed Total;
   - one wafer per (lot, Wafer_ID): the merged copy (-1) when it exists;
   - filter by device: 4671 holds a parallel copy of the same lots;
   - Rule9 "Yield drops from 98.5%": LCL = 98.5, and every point below it is a failure occurrence.
4. Report:
   - per TC: pass, fail or known defect;
   - oracle mismatches;
   - the SPC table snapshot in `reports/tables.log`;
   - log findings (the SMTP authentication failure is an environment issue, not a product defect).

## Gotchas (observed 2026-11-28)
- Keystrokes do not reach the modal "SPC Settings" window. Fields are set through `shared/desktop/win32-set.ps1` (WM_SETTEXT, CB_SETCURSEL + CBN_SELCHANGE).
- A Chart Title set that way is not saved: templates keep "SPC Template <date>". Identify templates by Id, never by name.
- The "Time Period" dialog, the success message and the Delete Data completion message do not appear in the main-window screenshot. Find them with `uia-rect.ps1`, and capture them with `dlg-shot.ps1`.
- A new template is "Ready For Approval" and offers "Reject | View Chart". The first View Chart makes it "Live".
- The template grid shows 10 rows per page. The page object switches to 100.
- Automated 2026-12-08: Parametric Trend templates (TC-003 Wafer + Lot via `runParametricTrend`, 004, 018), Edit Settings (008), Test Chart (011), MR2 / Failure Summary + exports (013/014, `src/core/xlsx.ts`). Still `@pending-automation`: desktop Yield By Lot parity (017; the report draws its values on a canvas). TC-020 (alert e-mail) is manual because SMTP is broken on this environment.
