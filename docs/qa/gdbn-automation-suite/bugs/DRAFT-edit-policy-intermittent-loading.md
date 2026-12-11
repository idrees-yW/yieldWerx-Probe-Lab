# DRAFT — GDBN / GDBN-Z Policies: the Edit Policy window intermittently stays loading (rules table empty, loading overlay not cleared)

> Draft only — not filed in Jira. Drafting approved by the QA owner on 2026-11-17.
> Found by TC-GDBN-REG-017 (YWPD-TC-11096) and TC-GDBN-REG-018 (YWPD-TC-11097).
> **Needs live re-capture:** the evidence is from automated runs only; the TC-017 occurrence was not
> retained (its artifacts were overwritten), and a manual reproduction is needed before filing.

| Field | Value |
| --- | --- |
| Build | yieldWerx Web 4.2.27.22022 (one occurrence also on 4.2.27.22021) |
| Environment | `http://localhost:9090`, DB `192.168.0.4\ywsrv2019` / `yW_idrees_19_license2`, Chromium (Playwright 1.61.1), headed, maximized |
| Module / screen | GDBN / GDBN-Z > GDBN / GDBN-Z Policies (`/Policies/IndexG`) > Edit (pencil) on a Test Program level policy > "Create Policy" window |
| Data | GDBN-REG-Policy-Edit (rule GDBN-REG-Rule-GrossRepeater) and GDBN-REG-Policy-Edited (rule GDBN-REG-Rule-Repeater), CUSTOMER X / 4670 / PREBAKE |
| Severity (proposed) | **medium**: the policy cannot be edited or cancelled while it happens; no data is changed. Intermittent. |
| Frequency | 3 of 7 automated attempts across TC-017 / TC-018 (see below) |
| RCA status | not investigated |

## Steps to reproduce

1. Log in to yieldWerx Web; GDBN / GDBN-Z > GDBN / GDBN-Z Policies.
2. Click Edit (pencil) on a Test Program level policy, e.g. GDBN-REG-Policy-Edited.
3. Observe the window while it loads; then change the Policy Name and click "Cancel" (TC-018), or select another rule in the rules table and click "Save" (TC-017).

## Expected

Within a few seconds the window finishes loading: the page loading overlay disappears and the rules table lists the rules available for the device / test program. Cancel and Save are clickable.

## Actual (intermittent)

- **TC-018:** the page loading overlay (`<div class="modal1">`) stayed over the window for more than 2 minutes, so "Cancel" could not be clicked. The automation waited 60 s for the overlay, then 60 s on the click (Playwright: `<div class="modal1">…</div> intercepts pointer events`).
- **TC-017:** the rules table of the edit window was still empty after 30 s ("offered: []"); in the other runs it listed GDBN-REG-Rule-Repeater normally.

## Evidence

- `evidence/edit-policy-2026-11-17-error-context.md`: TC-018 failure on 4.2.27.22022 (2026-11-17, run live-22022) with the intercepting overlay in the call log.
- `evidence/edit-policy-2026-11-17.png`: page at the failure.
- TC-017 occurrence: run live-1117b log line "Rule "GDBN-REG-Rule-Repeater" is not offered in the policy's rules table; offered: []" (artifacts not retained; **re-capture needed**).

## Reproduction count

| Date | Build | Run | TC | Result |
| --- | --- | --- | --- | --- |
| 2026-11-16 | 4.2.27.22021 | live-amended | 018 | overlay intercepted Cancel |
| 2026-11-17 | 4.2.27.22022 | live-1117a | 017, 018 | both passed |
| 2026-11-17 | 4.2.27.22022 | live-1117b | 017 | rules table empty after 30 s |
| 2026-11-17 | 4.2.27.22022 | live-1117c | 017 | passed |
| 2026-11-17 | 4.2.27.22022 | live-22022 | 017 / 018 | 017 passed; 018 overlay stayed > 2 min |

(7 attempts: 3 failed, 4 passed.)
