# SBL/SYL automated regression suite — design (draft)

This is the draft design for the consolidated regression of the yieldWerx
Web **SBL/SYL** module (Statistical Bin Limits / Statistical Yield Limits,
called SBYL in the code and database). It covers cases only; nothing is
scripted yet. The draft waits for the Design Gate. A read-only recon on build
4.2.27.22023 (2026-11-26) has already corrected labels and data; see
"Recon 2026-11-26" below.

- **Menus:** the side menu "Closed Loop Monitoring" > "SBL/SYL" holds "SBL/SYL
  Dashboard", "Realtime SBL/SYL", "SBL/SYL Rules" and "SBL/SYL Template".
  SBL/SYL is a separate entry next to "SPC", not under it (resolved by recon).
- **Source:** 52 Published AIO cases:
  - 33 in "Module-Level End-to-End Testcases / Web Application / yW Web | SBL/SYL";
  - 19 in its "CRs / YWPD-9522" sub-folder.

  The input files are `.probe/artifacts/sbl-syl-automation-suite/10-spec/aio/`
  `details.json` and `scope.json`.
- **Title-only cases:** 25 sources (YWPD-TC-8706, 8707, 8717 and 8720–8741)
  have a title only. AIO holds no steps, description or precondition for them.
  - Their scenarios are derived from the title.
  - Every gap is marked `TODO(spec)` and the scenario is tagged `@confirm`.
- **Consolidated:** 28 scenarios, `TC-SBLSYL-REG-001` to `TC-SBLSYL-REG-028`,
  in 7 feature files (12 Scenario Outlines, 41 Examples rows). See `coverage-matrix.md` for the mapping. Every source key
  is mapped once and appears in `@covers:`.
- **Data:**
  - **Wafer Sort:** CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and
    73632 (10 wafers each).
  - **Final Test:** FINAL TEST / FINAL TEST / MP6908GJ /
    MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS (found by recon). Nine cases need Final
    Test data (473, 474, 476, 477, 480, 488, 491, 8706, 8733).
  - Suite rules are prefixed `SBLSYL-REG-`.
  - The rule options come from the YWPD-TC-1350 data set: Bin# "0,1", Hard
    Bin, By Default, Yield Calculation On "Custom", and Pre PAT Final Probe
    (Probe Pass 1 or M).
    - Bins are ticked in the "Bins : T/S" grid. On CUSTOMER X PREBAKE, bin 0 is
      the pass bin and bin 1 a fail bin.
    - "By Default" means the five "Bin Category:" checkboxes stay ticked.
    - The Final Test rule ticks bins 1 (pass) and 4 (the largest fail bin),
      because FT has no bin 0. This is a design choice the owner should
      confirm (open question 19).

## Areas and run order

| # | Feature | Scenarios | Stage |
|---|---|---|---|
| 01 | `01-sbl-syl-rule-form.feature` | 001–008 | Create SBL/SYL Rule form: Monitor By, Template types, Include in Yield, Monitor SBL/SYL, robust statistics, sigma, Calculate. 008 saves the robust rule |
| 02 | `02-sbl-syl-rule-lifecycle.feature` | 009–014 | Create/save the 1350 rules plus an FT rule, Execute, NULL calculation methods, edit with the version prompt, version columns, cancel |
| 03 | `03-sbl-syl-templates.feature` | 015–018 | SBL/SYL Template: filters, Work Center column, View Chart (FT), Update Settings |
| 04 | `04-sbl-syl-charts.feature` | 019–024 | Realtime SBL/SYL Charts: Chart Settings fields, Edit Settings, Refresh Chart, point filters, robust-statistics chart |
| 05 | `05-sbl-syl-realtime-upload.feature` | 025 | Separate later run: wafer re-uploaded under a new id appears on the charts |
| 06 | `06-sbl-syl-dashboard.feature` | 026–027 | Level of Monitoring column, Lot Hold / Release |
| 07 | `07-sbl-syl-teardown.feature` | 028 | Delete every SBLSYL-REG-* rule |

These are the dependency chains:

- 009 → 010 → every scenario in 03, 04, 05 and 06.
- 008 → 010 (robust row) and 024.
- 011 → 012 → 013.
- 011 → 014.
- Everything → 028.

Scenarios 001–007 are `@independent` and save nothing.

## Counts

| Label | Scenarios |
|---|---|
| To automate (incl. the realtime one) | 27 |
| `@manual @automation-deferred` | 1 (014: Cancel flow undefined) |
| `@realtime-upload` | 1 (025) |
| `@desktop-followup` | 0 (no source case checks a desktop report) |
| `@confirm` (carries a `TODO(spec)`) | 19 (was 23 before recon) |

## Verification and oracles

The checks are backed by the database:

- `dbo.SBYL_Rules`: the rule options, SBL_CalculationMethod,
  SYL_CalculationMethod and Version. These names come from YWPD-TC-8730/8731.
- The die tables of lots 73631 and 73632.
- A hold table for 027. The knowledgebase names it `SBYL_Rules_HoldData`, but
  that still needs confirmation (TODO(spec)).

Expected values are computed independently, never read back from the app:

- **SBL point:** the wafer's (or lot's, or screen's) percentage of the rule's
  ticked bins (Hard Bin 0 and 1 on CUSTOMER X), from the die table.
- **SYL point:** the yield of the same group, from the die table.
- **Standard calculation (008):** the mean and standard deviation of those
  percentages.
- **Robust calculation (007, 008, 024):** the median and interquartile range.
  The formula that turns them into SBL1/SBL2 and SYL1/SYL2 is **not stated in
  any source case or in the knowledgebase**. It must come from the owner
  (open question 1). Until then those equality steps stay pending.
- **Point classes (023):** each wafer's percentage compared with the SBL1 and
  SBL2 limits stored for the rule.

## Tag legend

The tags follow the PAT suite and `docs/qa/test-case-labels.md`.

| Tag | Meaning |
|---|---|
| `@TC-SBLSYL-REG-NNN` | Consolidated case ID. |
| `@covers:YWPD-TC-…` | The source AIO keys this scenario carries. |
| `@testtype:e2e` | Browser and database end-to-end. |
| `@independent` / `@depends-on:TC-…` | The scenario's dependency. |
| `@realtime-upload` | Needs a wafer re-uploaded under a new wafer id after the rules are executed. Run separately. |
| `@manual @automation-deferred` | Not automated for now. The reason is in the description. |
| `@confirm` | A `TODO(spec)` owner decision is still pending in the scenario. |
| `*-TBD` tokens | Values that recon or the owner must supply before scripting. |

The automation provenance tags are added after a green run, as in PAT:
`@automated`, `@automated-by:…`, `@release:…`, and the AIO key.

## Open questions (resolve before scripting)

Items 2, 3 and 5, and the first part of item 4, were resolved by the recon of
2026-11-26. They are kept here with their answers so the numbering stays
stable. Items 16–19 are new from that recon.

1. **Robust formula (007, 008, 024; YWPD-TC-8723, 8726–8728, 8735–8738).**
   - Which formula turns Median (%), Interquartile Range (%) and the sigma
     values into SBL1/SBL2 and SYL1/SYL2?
   - What is the standard formula (Mean, Standard Deviation, sigma)?
   - What is the bin-percentage denominator (all dies, IncludeInYield = 1, or
     Total_Unique_Dies)?
   - Which lots or wafers does "Calculate" use?
   - What are the "Wafer Bins Details" column names?
2. **Menu path. Resolved:** "Closed Loop Monitoring > SBL/SYL". SBL/SYL is
   not under SPC.
3. **Final Test data. Resolved:** FINAL TEST / FINAL TEST / MP6908GJ /
   MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS. The FINAL TEST Facility has a single
   Work Center, so the 474 Facility-or-Work-Center question no longer changes
   the steps.
4. **Sigma input (006, 8729).**
   - Control names. **Resolved:** text fields "Sigma Value For SBL1 :" (3),
     "Sigma Value For SBL2 :" (4, behind a checkbox), "Sigma Value For SYL1 :"
     (-3) and "Sigma Value For SYL2 :" (-4).
   - **Still open:** what happens with 3 decimals or a non-number: refused,
     rounded or truncated?
5. **Monitor SBL/SYL off (005, 8724). Resolved:** the field list is now in
   005, taken from the observed tabs.
6. **Reference chart images (010, 1350).** The SD_*.png images were made from
   WEB SMALL DATASET. Should a new baseline be reviewed and pinned for
   CUSTOMER X, or do the oracle point values replace the image check?
7. **Version prompt (012, 013; 8739, 8741).**
   - What is the prompt wording?
   - Does OK raise Version on the same row or add a new row?
   - What are the column order and the date format?
8. **Cancel flow (014, 8740).** Does it mean Cancel in the version prompt or
   in the Create SBL/SYL Rule window? The scenario stays deferred until this
   is answered.
9. **YWPD-TC-8721 mapping.** Does "SBL Rule settings interface" mean the
   Chart Settings (mapped to 019) or the rule's SBL tab?
10. **Bin Type "S" (019, 485).** All source rules are Hard Bin. Should a Soft
    Bin rule be added so that "S" is shown, too?
11. **Real-time upload (025, 8720).** The title also names SPC charts. Are
    they in scope (cross-module)? And what is the SBL/SYL processing time for
    an upload?
12. **Lot Hold (027, 2558).**
    - Test Program: "PREBAKE_A_4670" (data set) or "PREBAKE"?
    - Section label: "Wafer Processes List Per Device" or "Wafer Processed
      List Per Device"?
    - Which hold table and which status values?
13. **Not designed (no source case):** rule Copy, and alerts or alarms
    actually firing on a limit violation. Should they be added?
14. **Settings wording (019–022).** Is it "Settings" > "Edit Settings" or
    "Setting" > "Editing Settings"? Which fields does "SBL Alarm Settings"
    edit? Where are the chart settings stored? And what does "Update
    Settings" (018) open?
15. **Delete (028, 2549).** Does Delete ask for a confirmation? Is it a soft
    delete (IsActive = 0) or does it remove the row?
16. **MES Integration (003, 009, 020; 480, 488, 1350). New.** The Parameter
    tab on 4.2.27.22023 has no "MES Integration" checkbox for Wafer Sort or
    Final Test data.
    - Was it removed?
    - If so, are 1350's "MES Integration: Check" rows and 488's grayed
      checkbox obsolete, or is this a finding?
17. **Version / Modified By / Modified Date columns (013, 8741). New.** They
    are not among the default "SBL/SYL Rules" grid columns. Are they behind
    the "Columns" chooser, shown elsewhere, or missing (a finding)?
18. **Lot Hold filters (027, 2558). New.** The dashboard filters are only
    "Devices:*", "From Date:" and "To Date:". Where are Lot ID and Test
    Program chosen?
19. **Final Test bins (009, 019). New.** The FT rule ticks bins 1 and 4 (FT
    has no bin 0). Is that acceptable?

## Recon 2026-11-26

A read-only recon ran on build 4.2.27.22023, with no rule created. The
evidence is in
`web-modules/gdbn/reports/adhoc-output/recon-sbl-syl/`, which has a JSON and
a PNG file for each page and tab. Step text uses the visible labels from the
PNGs; field ids are kept as notes only.

### What changed in the cases

- **Menu path (all features).** Resolved: "Closed Loop Monitoring" >
  "SBL/SYL" > {"SBL/SYL Dashboard", "Realtime SBL/SYL", "SBL/SYL Rules",
  "SBL/SYL Template"}. SBL/SYL is not under "SPC".
- **Final Test data (001, 003, 009, 010, 016, 017, 019, 020, 026).** Every
  `FT-*-TBD` token is replaced by FINAL TEST / FINAL TEST / MP6908GJ /
  MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS. That data has 5 bins: bin 1 is P and
  bins 4–7 are F.
- **Label change, Template Screen Type (001, 003).** The build shows these
  labels:
  - "FT First Pass"
  - "FT Merge (FT First Pass + Retest)"
  - "QA First Pass"
  - "QA Merge (QA First Pass + Retest)"
  - "Partial"

  The AIO wording "FT Merge (FT+ Retest)", "QA" and "QA Merge (QA+ Retest)"
  (473, 474, 476, 480) is outdated. The cases use the build labels.
- **Rule window.** The tile is "New SBL/SYL Rule". The window title is
  "Create SBL/SYL Rule", with the tabs General (Name, Description), Parameter,
  SBL and SYL, and the buttons Save and Cancel. Form scenarios now close the
  window with "Cancel".
- **Parameter tab (001–003, 008, 009).**
  - Facility / Work Center / Device / Test Program lists.
  - The "Bins : T/S" grid (Bin#, Name, P/F, Category, Count, %) with "Add New
    Bin". Bins are ticked rather than typed.
  - "Bin Type:" Hard Bin / Soft Bin.
  - "Bin Category:" checkboxes PrePAT, PAT, GDBN, GDBNZ, MVPAT, all ticked.
  - "Monitor By :", "Yield Calculation On :" (Custom, Bin 1, All Passed Bins,
    Bin Definition Map) and "Template Wafer Type:" / "Template Screen Type:".
  - "Apply Rule on Device level".
  - "Include in Yield", Final Test only and ticked by default. It sits below
    "Apply Rule on Device level"; **there is no "MES Integration"** (open
    question 16).
- **SBL tab (004–008).**
  - "Monitor SBL" (checked).
  - "Monitor Bins:" with "Monitor All Bins Collectively" / "Monitor All Bins
    Separately".
  - "SBL Details:":
    - "Use Robust Statistics Calculation"
    - "Calculate SBL (%) On Last [3] Wafer(s)"
    - "Initial SBL Mean (%) Value … And Standard Deviation (%) Value"
    - "Sigma Value For SBL1 :" 3, "Emails For SBL1 :"
    - a checkbox "Sigma Value For SBL2 :" 4, "Emails For SBL2 :"
    - "Calculate"
  - "Re-Calculate SBL After:" with "After Every [6] Wafer(s)", "After Every …
    Days." and "None".
- **SYL tab (004–007).**
  - "Monitor SYL", then "SYL Details:":
    - "Use Robust Statistics Calculation"
    - "Initial SYL Mean (%) **Limit** [95] And Standard Deviation (%) Value
      [0.5]" (no radio)
    - "Sigma Value For SYL1 :" -3, "Emails For SYL1 :"
    - checkbox "Sigma Value For SYL2 :" -4, "Emails For SYL2 :"
    - "Calculate"
  - "Re-Calculate SYL After:" with the same three options.
  - 004 now uses the observed SYL Mean label.
- **Grid columns.**
  - **SBL/SYL Rules (009, 012, 013):** Action, Rule Name, Facility, Work
    Center, Device, Test Program, Fail Bin Numbers, Pass Bin Numbers, Yield
    Calculation On, SBL1 Sigma Value, SYL1 Sigma Value, Status, Message,
    Execute, Delete. 009 and 012 now check them. Version, Modified By and
    Modified Date are absent (open question 17).
  - **SBL/SYL Templates (015–018):** filters "Devices:*", "From Date:" and
    "To Date:", plus "Reset" and "Search". Columns include Work Center and
    "Monitoring Wafer | Screen OR Lot". Template, chart and dashboard steps now
    search by Devices first.
  - **SBL/SYL Status by Device (026):** "Level of Monitoring" follows "Rule
    Name". The column position is confirmed.

**@confirm removed** (no `TODO(spec)` left): 001, 005, 016, 017, 026.
**@confirm added:** 009 (MES Integration). The total is now 19.

**Not reached by recon** (no rule exists yet), so the source wording stays:
the "Realtime SBL/SYL Charts" window and its settings (019–024), the Execute
message, the version prompt, the Median/IQR labels after ticking "Use Robust
Statistics Calculation", and the Lot Hold dialog.

**Remaining open questions:** 1, 4 (invalid input), 6–19 above. The ones
that block expected values are 1 (robust/standard formula), 6 (chart
baselines) and 16 (MES Integration).
