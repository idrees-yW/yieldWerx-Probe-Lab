---
name: sbl-syl-regression
description: Run the yieldWerx Web SBL/SYL regression (historical data + real-time upload) in the visible browser, verify every chart value against the independent oracle and the 8 SBL/SYL tables, clean up the owner's way, and report. Use when the QA owner asks to test, re-test or regress SBL/SYL (Closed Loop Monitoring > SBL/SYL), alone or with PAT/GDBN.
---

# SBL/SYL regression

## Why
SBL/SYL limits are calculated business data. A plausible but wrong limit is a blocker, so every run checks the
application's numbers against values computed independently from the die table.

## What
Suite `web-modules/sbl-syl` (playwright-bdd, headed). Cases: `docs/qa/sbl-syl-automation-suite/` (TC-SBLSYL-REG-001..031).
Oracle: `web-modules/sbl-syl/src/core/sblSylOracle.ts` (formulas documented at its top). Bug drafts: `docs/qa/sbl-syl-automation-suite/bugs/`.

## When
The QA owner asks for SBL/SYL testing or a regression cycle. Run it after PAT/GDBN when a combined cycle is requested: the PAT/GDBN real-time uploads land in the same lot, so run SBL/SYL on its own, not at the same time.

## Where
- Web app: http://localhost:9090 (build in `reports/build.txt` after a run). DB: the suite `.env.qa` (never print it).
- SPC API must be up: IIS site "SPC API27" (:13020). There is no separate SBL/SYL API.
- Upload Service running, process "REG-RT Customer X" listening on `D:\D Drive Data\Data to load\REG-RT-Staging\Realtime-CX`.
- Desktop app (same build as the web app under test; written on 4.2.27.22023) open on the suite DB (only for the final wafer deletion).

## How
1. Preflight:
   - `sc query "yieldWerx Upload Service"` reports RUNNING;
   - `curl -s -o NUL -w "%{http_code}" http://localhost:13020/` answers;
   - the keep-awake helper is running.
2. From `web-modules/sbl-syl`, run `npm run sblsyl:regression`. That calls `scripts/run-regression.mjs`, which runs these stages in order:
   - **historical:** features 01–04 and 06; the rules are kept.
   - **realtime:** feature 05. This is the owner's flow: execute the rule, open View Chart on the historical data and KEEP it open, then upload 3 wafers through the Upload Service. The open charts must refresh by themselves.
   - **teardown:** TC-028 (UI delete), then the suite reset.
   - **wafers:** delete the uploaded test wafers (DB mark + desktop Delete Data).
   Re-run a single stage with `--only <stage>`.
3. Cleanup rule (QA owner, 2026-11-26): delete ONLY from `SpcTemplate` and `SBYL_Rules`, and only `SBLSYL-REG-*` rows. Leave `SBYL_Rules_HoldData`, `SBYLRuleWithLimit`, `SpcTemplate_Log`, `SpcTemplateControlLimit`, `SpcTemplateResult` and `SpcTemplateResultSummary` as they are; their delete triggers call db-mail. The snapshot of all 8 tables per stage is in `web-modules/sbl-syl/reports/tables.log`.
4. Every e-mail field uses the current Windows user's name and address (`currentUser()` in the suite; override with `OWNER_NAME` / `OWNER_EMAIL`). Never hard-code an address.
5. Report:
   - per TC: pass, fail or expected failure (`@known-defect`), with the oracle mismatch lines;
   - the DB queries used (see the `## DB queries` blocks in the bug drafts and `docs/qa/combined-regression/db-verification-queries.md`);
   - the 8-table snapshot;
   - new findings as drafts in `bugs/`. Do not file in Jira unless the owner asks.

## Gotchas (observed 2026-11-26)
- The chart points (V_BI_SBLSYL) are written on the first "View Chart" of a template, not on Execute.
- The SBL/SYL Dashboard filters on the wafers' TEST date (2022 for the CUSTOMER X STDFs). Set From Date 01/01/2022, otherwise every count is 0.
- Devices is the hidden `#SelectedDevices` multi-select. From Date is a read-only datepicker, so set it with jQuery `datepicker('setDate')`.
- Calculate divides by TESTED dies and uses the population stdev. The stored per-point value divides by ALL unique dies, untested device-map dies included.
- A desktop Upload-icon upload does not reach the SPC API; only the Upload Service publishes the Load event.
