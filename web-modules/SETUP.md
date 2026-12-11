# Running the yieldWerx web-module regressions on your own PC

These are automated regressions for **PAT**, **GDBN / GDBN-Z**, **SPC** and **SBL/SYL**, plus a combined PAT + GDBN run. Each is started from Claude Code with one skill:

| Skill | Suite folder | Runs |
|---|---|---|
| `/pat-regression` | `web-modules/pat` | PAT historical + real-time |
| `/gdbn-regression` | `web-modules/gdbn` | GDBN / GDBN-Z historical + real-time, MPS sheet check |
| `/spc-regression` | `web-modules/spc` | SPC templates (desktop) + web charts + real-time |
| `/sbl-syl-regression` | `web-modules/sbl-syl` | SBL/SYL rules, charts, real-time |
| `/combined-regression` | `web-modules/combined` | PAT + GDBN end to end |

The skills are in `.claude/skills/<name>/SKILL.md`. Each one says what it runs, in what order, and what it checks. Read the skill once before your first run.

## 1. One-time setup

1. **Get the code.**

   ```bash
   git clone https://github.com/idrees-yW/yieldWerx-Probe-Lab.git
   cd yieldWerx-Probe-Lab
   git checkout regression-suites
   ```

2. **Node 22.18 or newer.** Dependencies install themselves on the first `npm run …`. Then run, once:

   ```bash
   npx playwright install chromium
   ```

3. **Credentials, per suite.** Do this in each of `web-modules/pat`, `gdbn`, `spc` and `sbl-syl`:
   - copy `.env.example` to **`.env.qa`** and fill in your own web login and the database server / name;
   - create **`.env`** containing the single line `E2E_ENV=qa`.

   Both files are gitignored. Never commit them.

4. **Database access.** Your Windows account needs read access to the suite database on the SQL Server in `E2E_DB_SERVER`. All DB queries are read-only and use Windows authentication.

## 2. What must exist before a run

| Needed | Used by | Notes |
|---|---|---|
| yieldWerx **web app** reachable at `E2E_BASE_URL` (default `http://localhost:9090`) | all | Build the suites were written on: 4.2.27.22021 – 22023 |
| yieldWerx **desktop app**, same build, **open, maximised and unlocked** on the suite DB, on the **main screen** | all (wafer deletion), SPC (template creation), desktop report checks | Drives the UI by screen coordinates; see section 3 |
| **Upload Service** running, with process **"REG-RT Customer X"** listening on a folder | real-time stages | The skills name the folder as `D:\D Drive Data\Data to load\REG-RT-Staging\Realtime-CX`; use your own and point the process at it |
| **SPC API** IIS site (`:13020`) up | SBL/SYL, SPC | `curl http://localhost:13020/` must answer |
| Test data loaded: **CUSTOMER X / WAFER SORT / 4670**, PREBAKE + POSTBAKE, lots **73631** and **73632** | all | Source STDFs for real-time uploads are read from `D:\D Drive Data\Data to load\SWM Test Data\Prebake 73631` (and `Postbake 73631`, `Prebake 73632`, `Postbake 73632`) (`shared/realtime/upload.mjs`, `upload-service.mjs`, `--src-dir` overrides) |
| Service logs in `C:\YieldWerxLogs` | log checks | Override with `PAT_SERVICE_LOG_DIR`, `GDBN_SERVICE_LOG_DIR`, `WEB_LOG_DIR` |

Before every run, start the keep-awake helper so the PC does not lock mid-run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File web-modules\shared\keep-awake.ps1
```

`web-modules\shared\desktop\meeting-guard.ps1` is optional. It pauses a running regression while a Teams meeting window is on the main screen.

## 3. Desktop app calibration (check this first)

The desktop helpers click at coordinates stored in `web-modules/shared/desktop/desktop-calibration.json`. They were measured on a **1920×1152 main screen** with the app maximised, build 4.2.27.22023.

On a different resolution, scaling or build, re-check them before a wafer-deleting run:
- the Delete Data menu;
- the facility row (CUSTOMER X is row 2 while "<Generic Wafer Probe Facility>" exists);
- the dialog buttons.

The `$comment` entries in the file say what each coordinate is.

## 4. First run on a new build (e.g. 4.2.27.22024)

The suites were written and last run green on 4.2.27.22021 – 22023. On a newer build, start small and widen.

1. Static checks in each suite: `npm run typecheck` and `npm run bddgen`. These must pass before anything else.
2. A wafer-free PAT run: `cd web-modules/pat && npm run pat:safe`. It needs no desktop app and creates no wafers. A failure here is a locator or UI change, or a real product change, not an environment problem.
3. Check the desktop calibration (section 3) with the app open. Only then start a full skill run.
4. Treat a new failure as a finding first:
   - compare the screen with the step;
   - if the product changed on purpose, update the page object or the expected value;
   - if not, it is a bug.
   Known product defects carry `@known-defect` in the feature files.

## 5. Running

In Claude Code, from the repo root, type the skill, e.g. `/pat-regression`. The skill does the preflight, runs `npm run pat:regression` (or the suite's runner), checks the DB and the logs, cleans up only the suite's own items, and writes a report.

You can also run a suite directly, for example `cd web-modules/pat && npm run pat:regression`. The suite README lists the switches; `SKIP_WAFER_CLEAR=1` / `PAT_NO_WAFER_WRITES=1` give a run that creates no wafers.

## 6. Safety rules the suites follow

- They create and delete only their own items: policies, rules and templates named `PAT-REG-*`, `GDBN-REG-*`, `SBLSYL-REG-*`, and SPC template ids recorded at creation.
- Wafers are deleted only after every dependent case has run, through desktop Delete Data.
- Owner Name / Owner E-mail fields use **your** Windows user, or `OWNER_NAME` / `OWNER_EMAIL`. Nothing is hard-coded.
- A shared database may hold other people's wafers and policies. Never widen a cleanup beyond the suite prefix.
