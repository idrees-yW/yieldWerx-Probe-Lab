# SBL/SYL Automation Regression Suite — ledger

| Field | Value |
| --- | --- |
| Module | yW Web SBL/SYL (Statistical Bin Limits / Statistical Yield Limits; SBYL in code), web application |
| Source cases | 52 Published cases under Module-Level End-to-End Testcases / Web Application / yW Web \| SBL/SYL (33) and its CRs / YWPD-9522 sub-folder (19). 25 of them (YWPD-TC-8706, 8707, 8717, 8720–8741) have a title only in AIO |
| Consolidated scenarios | 31 (TC-SBLSYL-REG-001 to 031); 30 to automate (1 of them `@realtime-upload`), 1 kept as `@manual @automation-deferred` |
| Target AIO folder | Module-Level End-to-End Testcases / Web Application / yW Web \| SBL/SYL / SBL/SYL Automation Regression Suite (sub-folder like PAT / GDBN) |
| AIO cases | YWPD-TC-12032 – YWPD-TC-12062 (31 created, folder #1373 "yW Web \| SBL/SYL / SBL/SYL Automation Regression Suite", created in the AIO UI by the QA owner), status Published; pushed 2026-11-27 via /yw:sync-cases. Scenarios carry @release:4.2.27.22023. 2026-11-27: tag "Release 4.2.27.22023" added; automation fields set via scripts/aio-set-automation.ts: 14 Automated (all examples passed in the suite: TC-001-004, 006-009, 011, 016-018, 026, 029; owner + "Automated" tags; local @automated @automated-by:Muhammad-Idrees added), 16 In Progress (not yet green), 1 Manual (TC-014). |
| Executable suite | `web-modules/sbl-syl` (playwright-bdd, headed; created 2026-11-26) |
| Environment | yieldWerx web, CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632; Final Test FINAL TEST / FINAL TEST / MP6908GJ / MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS; build 4.2.27.22023 (read-only recon 2026-11-26) |
| Status | **Design Gate approved 2026-11-27 (QA owner); 31 cases in AIO (YWPD-TC-12032–12062)** (19 scenarios carry `@confirm` / `TODO(spec)`; see README open questions) |

## Gate approvals

| Gate | Scope | Approved by | Role | Timestamp | Note |
| --- | --- | --- | --- | --- | --- |
| Design Gate | feature | Muhammad Idrees | QA owner | 2026-11-27 | In-session instruction, verbatim: "change the cases to match the app / and make sure you have tested all the functionality and updated the test cases if test cases needed / then publish test cases under yW Web \| SBL/SYL in sub-folder like PAT and GDBN". Approved with gaps visible: TC-014 stays @manual @automation-deferred; TC-012/013/005 and the robust-limit drafts are known app findings; TC-020 (MES Integration) and TC-027 (Hold/Release) not yet automated green. |

## Case amendments

| Date | Trigger (source) | TCs touched | Classes | Invalidates | Record |
| --- | --- | --- | --- | --- | --- |
| 2026-11-26 | Initial draft from the 52 AIO source cases | whole set | scope | nothing synced yet | coverage-matrix.md |
| 2026-11-26 | Read-only recon on 4.2.27.22023 (web-modules/gdbn/reports/adhoc-output/recon-sbl-syl/) | 001–010, 013, 014, 015–020, 024–028 | text-only, expected-value, tag-only | nothing synced yet | README.md "Recon 2026-11-26" |
| 2026-11-26 | Headed testing + oracle on 4.2.27.22023 (owner flow, real-time, formulas) | 009, 010, 019, 021, 022, 025; new 029, 030, 031 | expected-value, structural, text-only, scope | nothing synced yet; Design Gate pending | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-26-1.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-26-1.md) |
| 2026-11-27 | QA owner: device-level rule grid shows Test Program "ALL" (intended) | 009 | expected-value | -DEV run evidence of 2026-11-27 | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-1.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-1.md) |
| 2026-11-27 | QA owner: "change the cases to match the app" | 004, 006, 007 | expected-value, structural | nothing synced before | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-2.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-2.md) |
| 2026-11-27 | QA owner decisions on In Progress cases; Hold Release video | 005, 012, 013 (retired), 020 (skipped), 024, 027, 030 | expected-value, structural, scope, tag-only | AIO re-sync of the touched cases | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-3.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-3.md) |
| 2026-11-27 | QA owner "change the cases to match the app": Chart Settings has no "Include in Yield" | 019 | structural | AIO re-sync of YWPD-TC-12050 | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-4.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-4.md) |
| 2026-11-27 | Run 4 findings + "change the cases to match the app" | 012, 018, 028 (known defect YWPD-7683) | expected-value, structural, tag-only | AIO re-sync of YWPD-TC-12043, 12049, 12062 | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-5.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-27-5.md) |
| 2026-11-28 | Run 5: YWPD-38344 re-confirmed on a second data set | 010 (ROBUST row) | tag-only | AIO re-sync of YWPD-TC-12041 | [.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-28-1.md](../../../.probe/artifacts/sbl-syl-automation-suite/20-cases/amendments/2026-11-28-1.md) |
