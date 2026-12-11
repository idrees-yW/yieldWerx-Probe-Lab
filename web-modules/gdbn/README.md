# yW Web | GDBN / GDBN-Z automation

Playwright + `playwright-bdd` regression for the real yieldWerx Web **GDBN /
GDBN-Z** module (`http://localhost:9090`; the build under test is read live at setup into
`reports/build.txt` — currently 4.2.27.22023; nothing in the suite is pinned to a build). Approved cases:
`docs/qa/gdbn-automation-suite/` (63 scenarios, Design Gate approved
2026-11-13 by Muhammad Idrees — see its `LEDGER.md`). The feature files in
`features/` are verbatim copies of those approved files; step definitions are
bound to the case text, never the other way round.

This is an independent project (own `package.json`, config, `src/`, `steps/`),
built in the same shape as `web-modules/swm`.

## The one command

```bash
cd web-modules/gdbn
npm run gdbn:regression
```

Headed and maximized on purpose. Each run is a full cycle:

0. **Source baseline** (`globalSetup`, `src/core/sourceBaseline.ts`): every original wafer
   of the fixture lots (both test programs) is fingerprinted — WAFER row, die rows,
   BIN_SUMMARY — *before* the reset, into `reports/source-baseline.json`. It holds no
   rule / filter / policy rows, so the reset (which deactivates `GDBN-REG-*` records,
   classified by name prefix) cannot change it. `globalTeardown` diffs it *before* the
   final wafer clear and **fails the run** on any change (`reports/source-baseline-diff.json`).
1. **Delete** (`globalSetup`, `src/core/global-reset.ts`): un-automate and
   delete every Automate Business Rule on a `GDBN-REG-*` policy, then delete
   `GDBN-REG-*` policies, rules and filters (names read from the database by
   prefix, so leftovers of earlier exploratory work such as `GDBN-REG-CX-*` are
   removed too). Wafers are **not** cleared here (see "Wafer deletion rule").
2. **Rebuild and exercise**: features `01-` … `16-` run in file order with one
   worker, in the phases below.
3. **Delete** again (`globalTeardown`): suite items, then — last of all — the
   web wafers via `node ../shared/clear-web-wafers.mjs`.

### Run phases (producers first, consumers next, teardown and clear last)

| Phase | Files | Produces | Consumes |
| --- | --- | --- | --- |
| 1 Configuration | 01–05 | bin colours, filters, rules, policies | — |
| 2 Manual producers | 06, 07 | MG (-6), MZ (-7) wafers | source wafers |
| 3 Automation dialog | 08 | — | — |
| 4 Automation producer | 09 | G (-3), Z (-4) wafers (one automation: TP / PREBAKE) | source wafers |
| 5 Consumers | 10, 11, 12, 13 | 12: G from P (same TP policy, after 11 removed the first automation); 13: PAT wafers | 10: G / Z dashboards; 12: PAT P (-2) wafers from the PAT suite; 13 (039–041): G, Z and MG wafers |
| 6 Late producers | 14 (042, 043) | G for a new lot; POSTBAKE G | — (each removes its own automation) |
| 7 Teardown | 16, then globalTeardown | — | deletes policies, rules, filters; **then** clears wafers |

One automation per device / test program at a time (QA owner rule): 09 automates
TP / PREBAKE and 11 un-automates and deletes it before 12 automates the same
policy again; 12 deletes its own before 13 (041 needs the TP policy un-automated,
because Manual GDBN does not offer an automated policy); 042 and 043 each remove
their own automation at the end.

### Wafer deletion rule (standing, all modules)

Generated wafers at any level (G, Z, MG, MZ, P, …) are never deleted until every
test case that depends on them has run and finished. In this suite that means:
no wafer clear at setup (it would delete the PAT suite's P wafers that 038
consumes) and no clear between phases; the clear runs once, at the very end.
`GDBN_CLEAR_AT_SETUP=1` restores a clear at the start for an isolated run.

### Planned: cross-module order testing (not built yet)

Production may build modules in any order — e.g. PAT and GDBN / GDBN-Z
independently, then SWM from them, then AMG from that SWM. Cross-module chains
(PAT → GDBN, GDBN → PAT, PAT / GDBN → SWM → AMG, …) are planned to be tested in
several orders, each run deleting wafers only after the last consumer in its
chain has finished.

Nothing whose name does not start with `GDBN-REG-` is ever created, edited or
deleted (step-level guards assert the prefix before every write).

## Prerequisites

- `.env` (`E2E_ENV=qa`) and `.env.qa` in this folder (gitignored):
  `E2E_BASE_URL`, `E2E_QA_USERNAME`, `E2E_QA_PASSWORD`, `E2E_AUTH_MOCK=false`,
  `E2E_DB_SERVER`, `E2E_DB_NAME`. Credentials are read at runtime and never
  printed or logged.
- Windows authentication to the SQL Server in `E2E_DB_SERVER`; every DB read
  goes through `scripts/db-query.ps1` (single SELECT, read-only intent, rolled
  back).
- `npx playwright install chromium` once (npm dependencies install themselves
  through the `pre*` hooks).
- **Wafer clearing** uses the yieldWerx **desktop** application (Admin
  Utilities > Delete Data). It must be open, maximized and unlocked on the same
  database before the run, or set `SKIP_WAFER_CLEAR=1`.

## Ordering with the PAT regression

- TC-GDBN-REG-038 (Run on Post PAT Wafers) needs **active P (-2) wafers** for
  CUSTOMER X / 4670 / PREBAKE lots 73631 and 73632; TC-039 … 041 need the PAT
  regression's `PAT-REG-*` Manual PAT policy (override with
  `GDBN_PAT_POLICY=<name>`). Run the **PAT suite first**.
- The shared clear script deletes **every** web wafer (-2 … -13), including
  P wafers, so this suite only clears at the end (teardown). Without P wafers,
  TC-038 fails in its first Given step — it never passes vacuously.

## Environment variables

| Variable | Effect |
| --- | --- |
| `SKIP_WAFER_CLEAR=1` | setup / teardown do not call the shared wafer-clear script |
| `GDBN_CLEAR_AT_SETUP=1` | also clear web wafers at setup (default: only at the end, see the wafer deletion rule) |
| `GDBN_EVIDENCE=1` | keep trace / screenshot / video for every test (expected failures included) |
| `GDBN_NO_WAFER_WRITES=1` | every action that would create wafers (SAVE TO YIELDWERX, SAVE ALL, automation Yes / No, Manual PAT save) throws before clicking — for partial runs on a shared database |
| `GDBN_AUTOMATION_TIMEOUT_MIN` | bound for the background service to produce G / Z wafers (default 45) |
| `GDBN_NEGATIVE_WINDOW_MIN` | observation window for "no wafer is created" checks (default 5) |
| `GDBN_SKIP_DESKTOP_PAUSE=1` | record "desktop verification deferred by owner" in `reports/desktop-verification.txt` and continue (the runner has no desktop pause; DB verification stays blocking; wafer clearing via desktop Delete Data still runs) |
| `GDBN_KEEP_FIXTURES=1` | setup and teardown keep the `GDBN-REG-*` automation, policies and rules (for TC-PAT-REG-047 right after); the next GDBN run's setup removes them |
| `GDBN_PAT_POLICY` | Manual PAT policy for 13 (default: first active `PAT-REG-*` TP policy on 4670 / PREBAKE) |

Full regression, DB verification only (desktop verification deferred by the owner):

```bash
cd web-modules/gdbn
GDBN_SKIP_DESKTOP_PAUSE=1 npm run gdbn:regression
```

Leave `SKIP_WAFER_CLEAR` and `GDBN_NO_WAFER_WRITES` unset for this run: wafers must be
created, and the teardown clears them last (desktop app open on 4.2.27.22023).

Non-destructive partial run (what was executed live for this delivery):

```bash
SKIP_WAFER_CLEAR=1 GDBN_NO_WAFER_WRITES=1 npx playwright test --project=chromium --headed --grep "<TC ids>"
```

## Tags

- `not @automation-deferred` is applied in `playwright.config.ts`
  (`defineBddConfig({ tags })`): the 17 deferred scenarios (044 … 060) stay in
  the files and are never generated. 46 scenarios / 60 tests are generated.
- `@known-defect:<KEY>`: kept with correct assertions and marked
  expected-to-fail by the `Before` hook in `steps/fixtures.ts` — see
  `docs/KNOWN-ISSUES.md` (TC-029, YWPD-26940).
- Every other tag is the case's own and is preserved.

## Independent oracle

`src/core/oracle.ts` recomputes every business value from the database:
Total_Unique_Dies / Good_Count / Yield from the `<test program>_001` die rows,
the "only pass -> bin 111" die rule, BIN_SUMMARY (`h`, head 255) and
GDBN_Dashboard Bin_Yield / GdbnYield / GdbnzYield. Nothing expected is read
from the screen under test.

## Layout

| Path | Content |
| --- | --- |
| `features/` | 16 approved feature files (verbatim) |
| `steps/` | step definitions per area; `fixtures.ts` binds `Given/When/Then/expect` |
| `src/core/` | config, db (read-only), oracle, fixtures, global reset, wafer guard |
| `src/pages/` | Bin Colors, Filters, Rules, Policies, Manual GDBN, Automate Business Rules, Dashboards, Manual PAT |
| `src/components/` | rule / filter / policy / automate dialogs, jqGrid, confirmation popup, notifications |
| `docs/KNOWN-ISSUES.md` | known defects and case-vs-build mismatches |

## Other commands

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `eslint .` (no `any`, no raw CSS/XPath in steps, downward imports) |
| `npm run bddgen` | generate `.features-gen/` |
| `npm run gdbn:list` | list the generated tests |
| `npm run test:oracle` | unit tests of the SFM which-die oracle (no browser, no app) |
| `npm run open:lastreport` | open `reports/playwright-report` |

Results: `reports/playwright-report/`, `reports/junit.xml`,
`reports/results.json`, failure artifacts in `test-results/`.
