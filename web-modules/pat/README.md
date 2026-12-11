# yW Web | PAT regression automation

Playwright + `playwright-bdd` automation for the real yieldWerx Web **PAT**
module (Quality & PAT > PAT), build **4.2.27.22021**. The scenarios are the
Design-Gate-approved cases in `docs/qa/pat-automation-suite/` (52 scenarios,
`TC-PAT-REG-001..052`), copied verbatim into `features/`. Step definitions are
bound to the case text; nothing in the Gherkin was reworded.

This is an independent project (own `package.json`, config, `src/`, `steps/`),
built on the same pattern as `web-modules/swm`. PROBE governance (ledger,
gates) stays in `docs/qa/pat-automation-suite/`.

## The one command

```bash
cd web-modules/pat
npm run pat:regression
```

Headed and maximized, one worker, features in file order. A run is a complete
cycle:

1. **globalSetup** logs in once (session saved to `.auth/qa.json`, reused by
   every scenario), deletes every active `PAT-REG-*` automation entry
   (un-automating first), policy, rule and radial zone left by an earlier run,
   then clears generated web wafers through `../shared/clear-web-wafers.mjs`.
2. **01 → 09** rebuild and exercise the module in lifecycle order (rules →
   copy/edit → zones → policies → Manual PAT → automation → teardown).
3. **globalTeardown** deletes whatever `PAT-REG-*` item 09 did not, then
   clears generated wafers again.

Only items named `PAT-REG-*` are ever created, edited or deleted
(`src/core/suite.ts`, enforced by `assertSuiteName` in every mutating page
action). Every other rule, policy, zone and automation is left alone.

Other scripts:

| Script | What it runs |
|---|---|
| `npm run pat:regression` | every automated scenario except `@realtime-upload` (wafer-creating) |
| `npm run pat:safe` | only the scenarios that create **no** wafers, with `SKIP_WAFER_CLEAR=1` and `PAT_NO_WAFER_WRITES=1` (see below); extra args go to Playwright, e.g. `npm run pat:safe -- --grep @TC-PAT-REG-012` |
| `npm run pat:realtime` | the `@realtime-upload` feature (needs the upload hooks below) |
| `npm run typecheck` / `npm run lint` / `npm run bddgen` | static checks and generation |
| `npm run open:lastreport` | the HTML report of the last run |

## Prerequisites

- The web app at `http://localhost:9090` (build 4.2.27.22021) and its database
  `192.168.0.4\ywsrv2019 / yW_idrees_19_license2`, reachable with Windows
  authentication from this machine (DB access is read-only:
  `scripts/db-query.ps1` refuses anything but one SELECT and rolls back).
- Data: CUSTOMER X / CUSTOMER X NDM, WAFER SORT, 4670, PREBAKE lots 73631
  and 73632 (POSTBAKE through Device-level rules).
- `npx playwright install chromium` once (browser binary).
- `.env` and `.env.qa` in this folder (gitignored, never commit them):

  ```
  # .env
  E2E_ENV=qa
  # .env.qa
  E2E_BASE_URL=http://localhost:9090
  E2E_QA_USERNAME=<user>
  E2E_QA_PASSWORD=<password>
  E2E_DB_SERVER=192.168.0.4\ywsrv2019
  E2E_DB_NAME=yW_idrees_19_license2
  ```

- **For wafer-creating runs:** the yieldWerx **desktop app 4.2.27.22021 open,
  maximised and unlocked** on the suite database. The web app cannot delete
  wafers, so `../shared/clear-web-wafers.mjs` drives desktop Delete Data
  between automation levels (TC-PAT-REG-033 rows, 036, 040) and in global
  setup/teardown. `SKIP_WAFER_CLEAR=1` skips it (a scenario that then finds P
  wafers still present fails its precondition instead of producing wrong
  counts).

## Wafer safety switches

| Variable | Effect |
|---|---|
| `SKIP_WAFER_CLEAR=1` | never call the desktop wafer-clearing script |
| `PAT_NO_WAFER_WRITES=1` | every wafer-creating step throws before acting: SAVE TO YIELDWERX, Down Grade / Scrap Die, "Yes"/"No" on the automate pop-up, realtime uploads |
| `PAT_SKIP_RESET=1` | global setup/teardown log in but leave PAT-REG-* items in place (debugging a single feature) |

Cancel on the automate pop-up, un-automate ("Yes" on the *un-automate*
pop-up), and deleting an automation entry never create wafers. The reset and
TC-050 un-automate only after checking that the pop-up is the un-automate one
(an automate pop-up is cancelled and reported).

## What it covers

| Feature | Scenarios | Notes |
|---|---|---|
| 01 rule creation | 001 (4 rows), 002 (4 rows), 003, 004, 005, 006 | seed oracle = median ± K·IQR/1.35, (n+1)p quartiles, over PF_Flag='P' T1 readings |
| 02 NULL-parameter rules | 007 | `@automation-deferred`, never generated |
| 03 copy / edit | 008, 009, 010, 011 | edits made on copies only |
| 04 radial zones | 012–017 | self-contained create → delete |
| 05 policies | 018 (4), 019 (4), 020, 021, 022 | 023 deferred |
| 06 Manual PAT | 024, 025, 026 (6), 027, 028, 029 | 026/028 save MP wafers |
| 07 automation | 030, 031 (4), 032, 033 (4), 034, 035 (4), 036, 040, 041, 042 | 037/038/039 deferred; 033/036/040 create P wafers |
| 08 real-time upload | 043, 044 (2), 045, 046, 047 | `@realtime-upload`, separate run |
| 09 teardown | 048, 049, 050, 051, 052 | multi-delete guards, then delete everything |

`@automation-deferred` scenarios (007, 023, 037, 038, 039) stay in the files and
are filtered out in `playwright.config.ts` (`tags: 'not @automation-deferred'`).

## Independent oracle

`src/core/oracle.ts` computes every expected business value from raw rows
(`prebake_001` / `postbake_001`, `WAFER`, `TEST_PARAM_MAP`, `PAT_RulesDetails`):

- **Seed limits:** median ± K·(Q3−Q1)/1.35 over the pass readings of the
  selected lots, quartiles at (n+1)p, over every die record of the lots — source
  wafers and generated wafers (P −2, G −3, Z −4, MP −5 …) alike. The QA owner
  confirmed on 2026-11-17 that including generated records is intended; it
  reproduces the app's seed exactly (0.6535033 / 0.6587167 with P/G/Z wafers
  present on 2026-11-16; 0.6534368 / 0.6587212 with none).
- **Dynamic limits:** the same over the wafer's own pass readings
  (unique X/Y, IncludeInYield = 1).
- **PAT fail / yield:** pass dies outside the limits on the side(s) "PAT Limit
  to Apply" names; Good = pass − PAT fails; Yield = Good / Total_Unique_Dies.
- The parameter's column on each wafer comes from `TEST_PARAM_MAP`, so
  Device-level rules are evaluated on POSTBAKE wafers with POSTBAKE's column.
- Names of lookup ids (distribution, flags, limit side, wafer size, UOM) come
  from the `Lookups` table, not the UI.

## Locators

The app has no `data-testid`; every control has a stable `id`, so
`testIdAttribute: 'id'` makes `getByTestId()` the locator vocabulary. Steps use
getByTestId/getByRole/getByText only (eslint-enforced). Page objects scope
jqGrid rows (`tr.jqgrow`), cells (`aria-describedby="<grid>_<column>"`), the
`.modal1` spinner, growl toasts (`.bootstrap-growl`) and Highcharts elements,
which have no semantic hook — each exception is documented where it is used.

## Real-time upload hooks (08, `@realtime-upload`)

Uploading data, re-probing and hard-deleting happen outside the web app, so
the steps call configured commands; an unset hook fails the step with an
explicit message:

| Variable | Called as | Must |
|---|---|---|
| `PAT_UPLOAD_CMD` | `<cmd> new-lot` / `same-parameters` / `additional-parameters` / `reprobe <lot> <wafer>` / `large` | load the data and print the affected Lot_ID on its last stdout line |
| `PAT_HARD_DELETE_CMD` | `<cmd> <lot>` | hard-delete that lot's wafers (desktop Delete Data) |
| `PAT_SERVICE_LOG_DIR`, `GDBN_SERVICE_LOG_DIR`, `WEB_LOG_DIR` | — | folders holding the service / web logs |
| `PAT_047_GDBN_POLICY` | — | the GDBN suite's `GDBN-REG-*` policy automated in TC-047 |
| `PAT_SERVICE_POLL_SECONDS` (60), `PAT_SERVICE_TIMEOUT_MINUTES` (45) | — | the service polling interval and the processing wait |

## Layout

```
features/        the 9 approved feature files (verbatim copies)
steps/           step definitions (common, rules, zones, policies, manual-pat,
                 automate, realtime) + support / verify-generated helpers
src/core/        config, db (read-only SQL), oracle, suite boundary, waits,
                 environment hooks, fixtures, global setup / teardown / reset
src/pages/       PatRules, PatPolicies, PatRadialZones, ManualPat,
                 ManualPatResult, AutomateBusinessRules, PatDashboard, Login
src/components/  JqGrid, PatRuleDialog, PolicyDialog, AppDialogs, SideMenu
scripts/         db-query.ps1, ensure-deps.mjs, run-safe.mjs
```

## Status 2026-11-17 (after the QA owner's decisions of 2026-11-16)

- `npm run pat:regression` runs `scripts/run-regression.mjs`: ordered phases; each automation
  level's P wafers are cleared only after TC-034 / 035 / 042 have used them, and only through
  `scripts/clear-pat-wafers.mjs` (PAT-REG wafers only; refuses while any other web wafer exists).
- TC-025 newer-build items (GENERATE ASSEMBLY MAP hidden, LOTS / Wafers / PAT Policy header,
  "Missing PAT Parameter(s) Information", PRINT MAP TO EXPORT) are annotations, not failures.
- TC-026's three lot 73631 wafer 3 rows moved to wafer 7 (case amendment, see the ledger).
- Static seeds include generated wafers (P/G/Z) present on the lots; the oracle uses source
  wafers only, so seeds match only when no generated wafer sits on lots 73631/73632.
- Only one Automate Business Policy Rule per device / test program can exist ("Error! Policy
  of selected device/test program is already saved"); a non-suite automation on CUSTOMER X /
  4670 / PREBAKE blocks TC-031 onwards.

## Known build-vs-case differences (2026-11-13, build 4.2.27.22021)

These are reported findings, not worked around; the affected assertions fail
(or fail softly while the scenario continues building fixtures):

- Selecting a Facility in Create PAT Rule auto-selects Test Program
  **POSTBAKE** (the first option), not PREBAKE (001/002 "populated
  automatically"). The step records the auto-selected values, then selects
  PREBAKE to reach the case's parameter.
- **TC-001 cannot save as written:** "Re-Calculate Static Limits After" →
  "After Every Lots" accepts only values greater than 7 (the app clears "5"
  with "( Value must be greater than 7 )", then Save shows "Re-Calculation
  Static Limit Mode is Required.").
- **TC-002 cannot save as written:** with PAT Distribution "Unknown" the app
  requires Lower and Upper Fence values ("Lower Fence value is Required",
  "Upper Fence value is Required"), but the case leaves them at their empty
  defaults.
  Because 001/002 build every base rule, 006, 008–011, 018–022, 025, 027, 029,
  031–036, 040–042 and 048–052 lose their fixtures until the cases are amended
  (Case Forge) — the suite does not substitute other values.
- **Suspected defect (TC-014):** editing a radial zone from 4 zones to 2
  with distances 70 and 140 stores `ZoneNumber 4 = 70, ZoneNumber 1 = 140`
  in PAT_Radial_Zones_Distance (zone numbers wrong, distances swapped).
- Radial zone wording/vocabulary: Copy confirms "PAT Radial Zone Copied." (013
  expects "Saved."); multi-delete asks "Are you sure to delete this PAT Radial
  Zones?" (017 expects "...Zone?"); the UOM column shows "millimeter", so the
  015 filter value "mm" lists nothing.
- The Policy dialog's Facility list offers only facilities that have active
  PAT rules of the chosen level (it is empty when no rule exists).
- The PAT Rules grid has **no "Value of K" column** (006; K checks in 001, 002,
  008–011).
- Manual PAT shows **GENERATE ASSEMBLY MAP** (disabled) on the result page; it
  has no LOTS Selected / Wafers Selected / PAT Policy Name header, no "Missing
  PAT Parameter(s) Information" label and no PRINT MAP TO EXPORT button (025).
- Manual PAT's Histogram and Trend tabs show no Yield (026); the legend shows
  bin numbers without names (027).
- Create Automate Business Policy Rule has no **Data Set Size** control
  (031 `DEFAULT-TBD` is treated as "left at default" and annotated).
- With a Facility selected, the automation dialog pre-selects the first
  policy, so Save without choosing a policy creates an entry (030 is run with
  nothing selected at all).
