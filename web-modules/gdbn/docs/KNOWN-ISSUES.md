# Known issues — GDBN / GDBN-Z regression (build 4.2.27.22021)

## Convention for known application defects

A scenario tagged `@known-defect:<JIRA-KEY>` keeps its **full, correct
assertions**. `steps/fixtures.ts` has a `Before` hook that, for any such tag,
calls `testInfo.fail(true, '<KEY> — see docs/KNOWN-ISSUES.md')`:

- while the defect exists, the scenario fails as asserted and Playwright
  reports it as an **expected failure** (the run stays green);
- the day the defect is fixed, the scenario passes and Playwright reports
  **"expected to fail, but passed"** (the run goes red) — the signal to remove
  the tag and close the entry below.

The assertion is never weakened, skipped or rewritten to match the defect.

## Open

### YWPD-26940 — Down Grade / Scrap Die, then APPLY OTHER LOTS/WAFERS, then SAVE ALL TO YIELDWERX raises an "object reference" exception

- **Scenario:** TC-GDBN-REG-029 (`features/07-manual-gdbn-multi-wafer.feature`).
- **Expected (asserted):** success message, no error; the two downgraded dies
  are bin 111 on the new MG (-6) wafer of lot 73631 wafer 1; lot 73632 wafer 1
  gets exactly one MG wafer.
- **Observed on 4.2.27.22021 (recon mg-02 `dgapply`):** Save All shows an
  "object reference" error; only one MG wafer was written.
- **Status:** expected failure until YWPD-26940 is fixed. Not executed live in
  this delivery (it saves wafers — see README "Wafer safety").

### Resolved: TC-021 "Legend" pop-up was the suite's own click (2026-11-17)

The run-3 trace shows the "Legend" row of the panel table clicking `#1_legend` (52.70 s), which opens the Legend modal (× only); the step never closed it, and the next step's RULE DETAILS click (53.15 s) hit its backdrop. The step now verifies and closes the Legend modal; the tag and the draft bug were removed (LEDGER 2026-11-17). Live re-run pending.

### Drafts (not filed)

- `docs/qa/gdbn-automation-suite/bugs/DRAFT-rule-details-empty-values.md`: RULE DETAILS shows field names without values (TC-025, TC-021).
- `docs/qa/gdbn-automation-suite/bugs/DRAFT-edit-policy-intermittent-loading.md`: Edit Policy window intermittently stays loading (TC-017, TC-018).

## Case amendments (QA owner's answers, 2026-11-16 and 2026-11-17)

See `docs/qa/gdbn-automation-suite/LEDGER.md` "Case amendments". In short:
the cases describe and assert what the build does (Bin Selection with
"Specific Bin/s", no versioning, no IsActive on GDBN_BinColors); filters are
asserted by their stored suffixed name; the source pass bin is hard bin 0,
selected through "All Pass Bins" (Specific Bin/s refuses 0); TC-013 verifies
the 3-digit bin fields; TC-024 verifies that Manual GDBN does not offer the
FINAL TEST facility; 042 / 043 remove their own automation (one automation
per device / test program). `@functional-on:<build>` names the build label
read live when the scenario passed (`reports/build.txt`, written by
globalSetup).

## Still failing (evidence, needs a decision)

| Scenario | Observed |
| --- | --- |
| TC-022 | No control named "Export" (left failing on purpose, owner's decision). |
| TC-025 | RULE DETAILS shows field names without values; draft DRAFT-rule-details-empty-values.md |
| TC-017 / 018 | Edit Policy window intermittently stays loading (3 of 7 attempts); draft DRAFT-edit-policy-intermittent-loading.md |

## Interpretation applied in the step bindings

- **Rule dialog filter dropdowns** truncate option labels ("GDBN-REG-Filte..."), so filters are selected by option value (GDBN_Filters.ID).
- **Dialog content is aria-hidden.** Every dialog body carries `aria-hidden="true"`, so role queries cannot see it; dialog locators use ids, names and text instead.
- **Confirmation popup** lays its buttons out "Cancel, No, Yes"; the cases say it "offers" them, so the set is compared, not the order.

## Environment history

- 2026-11-16: the non-suite automation "DPAT_Test Program" (ID 18), which blocked TC-032, was deleted by the user.
- 2026-11-17: the application build label changed from 4.2.27.22021 to 4.2.27.22022.
