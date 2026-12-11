# PAT automated regression suite — design

The design (cases only, not yet scripted) for the consolidated regression of the
yieldWerx Web **PAT** module on build **4.2.27.22021**. The app runs at
`http://localhost:9090`. Menus: Quality & PAT > PAT > PAT Dashboard, PAT Radial
Zones, PAT Rules, PAT Policies, Manual PAT, Automate Business Rules.

- **Source:** 70 Published AIO cases under "Module-Level End-to-End Testcases / Web Application / yW Web | PAT" and its CR and ticket sub-folders (user scope of 2026-11-13).
  - Excluded by that scope: the 6 cases directly in "YWPD-13628- Zonal PAT" (3972–3976, 3980), the 9 Product Team cases (3077, 5042, 9448–9454) and the 45 Deprecated cases. See `coverage-matrix.md`.
- **Consolidated:** 52 scenarios, `TC-PAT-REG-001` to `TC-PAT-REG-052`, in 9 feature files. 12 of them are Scenario Outlines, with 44 Examples rows in all.
- **Coverage:** every source key maps to at least one scenario, with no gaps. See `coverage-matrix.md`.
- **Data:** CUSTOMER X and CUSTOMER X NDM / WAFER SORT / 4670 / PREBAKE (and POSTBAKE through the Device-level rules), lots 73631 and 73632.
  - Parameter `800.1 Contact_Test tdat_clk 49` (T1).
  - Suite fixtures are prefixed `PAT-REG-`.

## Lifecycle order

`globalSetup` deletes any PAT-REG-* items left by an earlier run. Then:

| # | Feature | Stage |
|---|---|---|
| 01 | `01-pat-rule-creation.feature` | Create the Static/Dynamic × TP/Device rules for both facilities, plus form validation |
| 02 | `02-pat-null-handling-rules.feature` | Fixture rules on NULL-reading parameters for the multi-rule policies (5053, 5054) |
| 03 | `03-pat-rule-copy-edit.feature` | Copy and edit, on copies only |
| 04 | `04-pat-radial-zones.feature` | Radial zones, self-contained (create … delete) |
| 05 | `05-pat-policy-creation.feature` | TP and Device policies, static and dynamic, copy, edit, multi-rule NULL-parameter policies |
| 06 | `06-pat-manual-pat.feature` | Manual PAT: run, yield oracle, chart tools, downgrade, save MP (−5) |
| 07 | `07-pat-automate-business-rules.feature` | Create, then Cancel / Yes (auto P, −2) / No, dashboard, two policies, multi-rule NULL-parameter policy, Zonal PAT (zone → rules → policy → automation, zone CSV), un-automate |
| 08 | `08-pat-realtime-upload.feature` | Separate later run: new data while automation is on |
| 09 | `09-pat-teardown.feature` | Multi-delete guards, then delete automations → policies → rules → the Zonal PAT zone |

**Verification is DB-backed.** The suite checks these tables:

- WAFER: Probing_Sequence, Good_Count, Total_Unique_Dies, Yield
- BIN_SUMMARY
- PAT_RulesDetails / PAT_RulesWithLimits
- PAT_Policies
- PAT_Radial_Zones
- PAT_AutomateBusinessRules: IsActive, Status
- PAT_Dashboard: PAT_Wafer_Sequence, Bin_Yield, DPAT_Yield, Status
- PAT_PolicyWithAPLimits: OutputFileCSVPath (Zonal PAT), and the zone CSV file it names
- the die tables `prebake_001` / `postbake_001`

Each expected value comes from an independent oracle, never from the app:

- **Limits:** median ± K·IQR/1.35 over the PF_Flag='P' T1 dies, with quartiles at position (n+1)p.
- **Yield:** good / Total_Unique_Dies, counting dies with IncludeInYield = 1.
- **Zonal PAT (038, 039):** the same limits, computed per radial zone over the dies whose distance from the wafer center falls in that zone of PAT_Radial_Zones.
- **Non-trivial check:** the oracle must flag at least one PAT fail, or the scenario stops.

## Tag legend

| Tag | Meaning |
|---|---|
| `@TC-PAT-REG-NNN` | Consolidated case ID |
| `@covers:YWPD-TC-…` | The source AIO keys this scenario carries |
| `@testtype:e2e` | Browser and database end-to-end |
| `@automated` / `@automated-by:Muhammad-Idrees` / `@release:4.2.27.22021` | Automation provenance |
| `@realtime-upload` | Needs new data loaded while automation is on. Run it separately, after the historical run. |
| `@desktop-followup` | The source case also checks a desktop report. The web and DB part is automated here; the desktop check is a follow-up note and is not excluded from the run. |
| `@known-defect` | Fails on a logged defect (the automation grid shows "Lot Processed 0 / Wafer Processed 0"). Expected red until it is fixed. |
| `*-TBD` tokens | Values recon must fill before scripting (NULL-reading parameters, Zonal PAT parameters, Data Set Size) |

## Open questions (resolve before scripting)

1. **NULL-reading parameters (007, 023, 037).** The multi-rule NULL policies need
   two CUSTOMER X PREBAKE parameters that read NULL on some dies
   (NULL-PARAM-A-TBD, NULL-PARAM-B-TBD). None has been confirmed. Without them,
   these scenarios need a seeded dataset.
2. **Two policies on the same queue entry (036, YWPD-TC-3005).** The source case expects P wafers for both policies. Live testing showed only one auto P wafer per source wafer per dataset. Which outcome is correct?
3. **Clearing auto P wafers between automation runs (033, 036, 037, 038, 039, 040).** The web has no delete function for them. The user's earlier approach was desktop Delete Data. Confirm that this is the approved reset step, or whether one level per run is acceptable instead.
4. **Edited static rule (029).** On 2026-11-05 Manual PAT showed the new seed but applied the old PAT_RulesWithLimits row. That defect is not in the known-logged list.
   - If it is still open, 029 will fail.
   - If it has been logged, add `@known-defect`.
5. **Label wording to confirm in recon:**
   - Status values of PAT_AutomateBusinessRules (automated or not)
   - Data Set Size options
   - On Policy Execution options
   - the 2651/2652 confirm button (OK or Yes)
   - whether an un-automated automation entry still blocks policy deletion (049)
6. **Wording conflicts in the source cases:**
   - YWPD-TC-397 says "GENERATE ASSEMBLY MAP" is disabled, but 4265 says it is hidden. The design follows 4265.
   - 397's "Calculate Manual PAT" is now "RUN PAT".
   - YWPD-TC-7001's title says Test Program level, but its step picks the Device policy. The design follows the title.
7. **Expected P-wafer counts for a Device-level static policy (40).** These are inferred from the live Device-dynamic run, not observed directly.
8. **Editing an automation entry** is a PAT function with no source case, so it is not designed. Should it be added?
9. **Zonal PAT rules (038, 039; YWPD-TC-3978, 4005, 4007).** The source cases only say "create 3 PAT rules with the previously created zone". Recon must confirm:
   - the Create PAT Rule control that attaches a PAT Radial Zone, and whether a rule takes the whole zone set or a single zone;
   - the two further PREBAKE parameters on one scale on every wafer (ZONAL-PARAM-B-TBD, ZONAL-PARAM-C-TBD), or whether three rules on T1 are acceptable;
   - whether Wafer Size "200" mm matches the CUSTOMER X wafers.
10. **Per-zone oracle inputs (038, 039).** The oracle needs each die's distance from the wafer center: which tables hold the die size and wafer center for CUSTOMER X, and whether a die exactly on a zone boundary belongs to the inner or outer zone.
11. **Bin when a die fails more than one rule (038, 039).** The design asserts only that bins 71–76 together equal the oracle PAT fail count. Which rule's bin wins when one die fails several rules?
12. **Zone CSV (038, YWPD-TC-3978).** The CSV column names and layout, and whether the OutputFileCSVPath location is readable from the test host.
13. **Empty bin names (039, YWPD-TC-4007).** If Create PAT Rule refuses to save without a Hard/Soft Bin Name, that is a finding against 4007, not a reason to fill the names in.

Desktop report verification (Bin Wafer Map, Data Extraction, Parametric Histogram)
is out of scope for this web suite. The known desktop bug "Specified cast is not
valid" (Wafer/Lot Summary) is not touched.
