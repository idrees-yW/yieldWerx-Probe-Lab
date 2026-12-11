> **Correction 2026-11-24 (later the same day):** the premise was a TEST error, not app behaviour. Rule Details shows every value in read-only text boxes (evidence: web-modules/gdbn/reports/evidence/rule-details-gross-0.35-1795503717144.png shows Rule Name, Type 2, Repeat Filter Id 46, Match Ratio Target 0.7, Initial SFM Gross Filtering Threshold 0.35). The step read the panel innerText, which excludes input values. Fixed via ManualGdbnPage.panelFieldValues().

> **Closed 2026-11-24 — not a defect.** QA owner: "Rule Details shows the field names without values — It is correct, leave it." TC-GDBN-REG-021 amended to check only that the panel opens and lists its fields.

# DRAFT — Manual GDBN / GDBN-Z: the "RULE DETAILS" panel lists the rule's field names but no values

> Draft only — not filed in Jira. Drafting approved by the QA owner on 2026-11-17.
> Found by TC-GDBN-REG-025 (YWPD-TC-11104) and TC-GDBN-REG-021 (YWPD-TC-11100).
> **Needs live re-capture:** the evidence below is the panel's text as read by the automation,
> plus one failure screenshot taken after the panel had been closed. A screenshot with the panel
> open, and a manual confirmation, are still needed before filing.

| Field | Value |
| --- | --- |
| Build | yieldWerx Web 4.2.27.22022 (also seen on 4.2.27.22021) |
| Environment | `http://localhost:9090`, DB `192.168.0.4\ywsrv2019` / `yW_idrees_19_license2`, Chromium (Playwright 1.61.1), headed, maximized |
| Module / screen | GDBN / GDBN-Z > Manual GDBN / GDBN-Z > result page (`/GDBN/ManualGDBNView`) > GDBN Rule Details > RULE DETAILS |
| Data | CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lot 73631, wafer 1; GDBN-REG-Policy-TP (rule GDBN-REG-Rule-TP: Gross, Gross(3 * 3), thresholds 0.3 / 0.7, GDBN-Z 0.5) and GDBN-REG-Policy-Edited (rule GDBN-REG-Rule-Repeater) |
| Severity (proposed) | **medium**: the user cannot see which rule values the displayed result was calculated with. No wrong business data is written; the values are shown elsewhere (the Rules list, ALL WAFERS, SFM Summary). |
| Frequency | 3 of 3 captures where the panel text was read (see below) |
| RCA status | not investigated |

## Steps to reproduce

1. Log in to yieldWerx Web.
2. GDBN / GDBN-Z > Manual GDBN / GDBN-Z.
3. Select Facility CUSTOMER X, Work Center WAFER SORT, Device 4670, Test Program PREBAKE, Lot 73631, Wafer 1 and a Test Program level policy (e.g. GDBN-REG-Policy-TP).
4. Click "Calculate Manual GDBN / GDBN-Z" and wait for the result page.
5. Under "GDBN Rule Details" click "RULE DETAILS" and wait 30 seconds.

## Expected

The panel's "Fields | Details" table shows each rule field with its value. For example, Rule Name GDBN-REG-Rule-TP; Initial SFM Gross Filtering Threshold 0.3; Initial SFM Repeat Filtering Threshold 0.7; Pass Bins and Fail Bins as stored in GDBN_Rules.

## Actual

The panel lists only the field names ("Rule Name, Type, Gross Filter Id, Repeat Filter Id, Minimum Die(s) for SFM Gross Filtering, …, Initial SFM Gross Filtering Threshold, Initial SFM Repeat Filtering Threshold, Repeater Field Size (n*n) [Rows] / [Columns], Pass Bins, Fail Bins"). The "Details" column is empty and no value appeared within 30 seconds.

## Evidence

- `evidence/rule-details-2026-11-17-error-context.md`: TC-025 failure on 4.2.27.22022 (2026-11-17, run live-1117c). The read panel text is "× Rule Details Fields Details Rule Name Type Gross Filter Id … Pass Bins Fail Bins", and the expected 0.35 was not found after a 30 s poll.
- `evidence/rule-details-2026-11-17.png`: page at the failure (the panel had already been closed; **re-capture needed**).
- The same field-names-only text was read on 2026-11-13 (recon, 4.2.27.22021, rule GDBN-REG-CX-G-DEVICE) and on 2026-11-17 run live-1117a (TC-021 attachment "panel: Rule Details").

## Reproduction count

| Date | Build | Source | Result |
| --- | --- | --- | --- |
| 2026-11-13 | 4.2.27.22021 | recon r4 | names only, no values |
| 2026-11-17 | 4.2.27.22022 | live-1117a (TC-021) | names only, no values |
| 2026-11-17 | 4.2.27.22022 | live-1117c (TC-025, 30 s poll) | names only, no values |

## Notes

- The other panels on the same page (ALL WAFERS, SFM Summary, Filter Iteration Info) show the thresholds (0.3 / 0.7) correctly.
- To exclude an automation artefact (for example values rendered outside the text the automation reads), confirm manually and take a screenshot with the panel open.
