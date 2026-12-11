# DRAFT — Manual PAT shows the edited static rule's new K-2 seed limits but judges the dies with the old K-4 limits

- **Status:** filed by the QA owner as Jira **YWPD-27067** (Urgent), 2026-11-18: "Manual PAT | PAT is not failing correct dies that should be failed according to the Static rule". TC-PAT-REG-029 tagged `@known-defect:YWPD-27067`; its hard die and yield assertions are kept.
- **Module / screen:** yW Web PAT › Manual PAT (after editing a static PAT rule in PAT Rules)
- **Build:** 4.2.27.22022 (footer), 2026-11-18
- **Related case:** TC-PAT-REG-029 (@YWPD-TC-11056), which exists to guard this exact regression: "Live testing on 2026-11-05 saw the old PAT_RulesWithLimits row applied".
- **Proposed severity:** **blocker**. Wrong pass/fail decisions and a wrong yield are shown and would be saved.
- **Frequency:** 1 / 1 (first live run of TC-029 since its dependencies became runnable).
- **RCA status:** symptom located (see "DB facts"); root cause not started.

## Steps to reproduce
1. Copy static rule `PAT-REG-CX-STATIC-TP` to `PAT-REG-CX-STATIC-TP-COPY` with K `4`, Calculate Seed on lot 73631, Lower PAT Limit (TC-PAT-REG-008).
2. Edit `PAT-REG-CX-STATIC-TP-COPY`: K `2`, Calculate Seed on lots 73631 and 73632, PAT Limit to Apply "Both (Lower & Upper) PAT Limits", and the upper bins. Save (TC-PAT-REG-010).
3. Create a Static Rule, Soft Bin policy `PAT-REG-CX-POL-STATIC-COPY` holding that rule (TC-PAT-REG-053).
4. Run Manual PAT: Facility `CUSTOMER X`, `PREBAKE`, lot `73631`, wafer `6`, that policy. Click **RUN PAT**, then **EXECUTE**.

## Expected
- The PAT Seed Limit Low/High shown are the K-2 limits 0.6543175185 / 0.6578404815.
- The dies are judged against those limits: **24** PAT fails.

## Actual
- **Limits:** the rule row shows the K-2 limits 0.654317518 / 0.657840481 (the limits step passes).
- **PAT fails:** only **1** (POST PAT BIN DISTRIBUTION "0.13% 1").
- **Yield:** POST PAT WAFER yield 94.06% (697), where the K-2 decision gives 674 / 90.96%.

## DB facts
- **PAT_RulesWithLimits for RuleId 77 (`PAT-REG-CX-STATIC-TP-COPY`)** holds two rows:
  - row 235: 0.652556037 / 0.659601963 (the K-4 limits from the copy)
  - row 236: 0.654317519 / 0.657840481 (the K-2 limits from the edit)
- **PAT_RulesDetails 77:** K 2, Static_PAT_Lo/Hi 0.6543175185 / 0.6578404815, LimitToApplyId 79 (Both).
- **Pass dies of wafer 1081 (lot 73631, wafer 6) with a value for test 800.1:** 352.
  - Outside the K-2 limits: **24**.
  - Outside the K-4 limits: **1**.
- The app's count matches the **old K-4 row**. The limits it displays are the new ones.

## Evidence (`../evidence/`)
- `2026-11-18-tc029-k2-limits-shown-1-fail.png` shows the K-2 seed limits in the rule row and "PAT Fails 0.13% 1".
- `2026-11-18-tc029-error-context.md` contains the assertion "PAT Fail Count vs oracle — Expected: 24, Received: 1".
- Scenario run: `web-modules/pat/test-results/triage-manual/features-06-pat-manual-pat-ec7e5-eed-limits-not-the-old-ones-chromium/` (trace.zip, video).
