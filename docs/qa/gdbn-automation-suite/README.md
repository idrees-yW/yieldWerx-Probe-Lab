# GDBN / GDBN-Z automated regression — consolidated case design

Design only (not yet run, not pushed to AIO). Target: the real yieldWerx Web
**GDBN / GDBN-Z** module, build **4.2.27.22021**, at `http://localhost:9090`.
It will be scripted in `web-modules/gdbn/` in the same full-cycle style as
`web-modules/swm/`.

## Counts

| | Count |
| --- | --- |
| Source: Published, non-UAT AIO cases (GDBN folder + sub-folders) | **82** |
| — of which added in AIO after the first design (CR YWPD-22649: 10583, 10639–10650) | 13 |
| Source cases mapped to a consolidated case | 77 |
| Source cases out of scope (performance without a budget: 6371, 6665, 6666, 6667, 10650) | 5 |
| Consolidated scenarios (`TC-GDBN-REG-001` … `063`) | **63** |
| — of which new, no source case (013, GDBN-Z bin missing from the Default Bin Map) | 1 |
| — of which Scenario Outlines | 20 (44 example rows) |
| — tagged `@realtime-upload` (later step, not in the first cycle) | 18 |
| — tagged `@mes-integration` (needs the MES / HTKS feed, Q12) | 16 |
| — tagged `@desktop-followup` | 9 |
| — tagged `@known-defect:YWPD-26940` | 1 |
| — tagged `@confirm` (one value needs a human answer, see below) | 28 |

Every source key → case mapping, and every GDBN function → case, is in
[coverage-matrix.md](coverage-matrix.md). All 16 files parse with
`@cucumber/gherkin`.

## Test data and fixtures

- Facility **CUSTOMER X**, Work Center **WAFER SORT**, Device **4670**, Test
  Programs **PREBAKE** / **POSTBAKE**, lots **73631** and **73632** (10 wafers
  each). The source cases' "WEB SMALL DATASET" / "SDS 1 WAFER NEW" do not exist
  on this build and are not used.
- The YWPD-22649 cases (file 15) use the source cases' fictional MES data —
  MPS LOTs "LOT-100" / "LOT-200", Split LOTs "SPLIT-A" / "SPLIT-B", device
  "DEVICE-X", MES wafer IDs "TC3EK54.8nn" and STDF wafer IDs "E0EK54-nn-G4" —
  as Examples placeholders only. Real values come from recon of the MES feed.
- Every suite-owned record is named `GDBN-REG-*`: filters
  `GDBN-REG-Filter-{Gross,Repeater,Temp}`, rules
  `GDBN-REG-Rule-{TP,DL,Repeater,GrossRepeater,SkipDetect,LotComp}`, policies
  `GDBN-REG-Policy-{TP,DL,SkipDetect,Edit→Edited,LotComp}`, upload lot
  `GDBN-REG-LOT-{run}`. Nothing else in the shared environment is touched.
- Proven rule values: filter "Gross(3x3)" (ID 1), Bin(s) to Pass: All Pass Bins (source pass bin = hard bin 0; amended 2026-11-17), thresholds
  0.3 / 0.7, GDBN bin 111 Fail, GDBN-Z enabled 0.5 after 1 wafer, GDBN-Z bin
  111 Fail. The GDBN-Z bin lookup is asynchronous; scripts wait for it before
  Save.

## Lifecycle order (one run)

| Step | File | Cases |
| --- | --- | --- |
| 0 | globalSetup — delete this suite's `GDBN-REG-*` leftovers (un-automate → delete automate rules → policies → rules → filters) | — |
| 1 | `01-gdbn-bin-colors.feature` | 001–002 |
| 2 | `02-gdbn-filters.feature` | 003–005 |
| 3 | `03-gdbn-rule-bin-selection.feature` (YWPD-21271 input validation) | 006–008 |
| 4 | `04-gdbn-rule-creation.feature` (TP, Device, filter options, Skip/Detect, bad Z bin, edit + version) | 009–014 |
| 5 | `05-gdbn-policy.feature` (TP, Device, edit + version, cancel) | 015–018 |
| 6 | `06-manual-gdbn-single-wafer.feature` (MG -6, MZ -7, panels, export, downgrade, Final Test, edit rule, Skip/Detect output) | 019–026 |
| 7 | `07-manual-gdbn-multi-wafer.feature` (Save All, Apply Other, YWPD-26940) | 027–029 |
| 8 | `08-automate-business-rule-dialog.feature` | 030–031 |
| 9 | `09-automate-gdbn.feature` (Cancel, Yes → G -3 / Z -4) | 032–033 |
| 10 | `10-gdbn-dashboards.feature` | 034–035 |
| 11 | `11-automate-unautomate-delete.feature` | 036–037 |
| 12 | `13-automate-post-pat.feature` (IsPatRequired, P -2 source) | 038 |
| 13 | `12-pat-from-gdbn-source.feature` (YWPW-24066) | 039–041 |
| 14 | `14-realtime-upload-and-lot-completion.feature` (No option, Lot Completion, WIP, leftover, MES) | 042–048 |
| 15 | `15-mps-htks-split-lot-gdbnz.feature` (YWPD-22649: MESLOTINFO per Split LOT, parent WIP, device name, MES/STDF wafer matching, Split LOT GDBN-Z, MES WIP and GDBN-Z Left-Over) | 049–060 |
| 16 | `16-gdbn-teardown.feature` (filter-in-use refusal, delete policies, rules, filters) | 061–063 |
| 17 | globalTeardown — same safety net as step 0 | — |

The first automated cycle is steps 0–13 and 16–17, plus TC-GDBN-REG-043
(no upload needed). The `@realtime-upload` cases in steps 14 and 15 come
later; the `@mes-integration` ones among them only once an MES / HTKS feed
is confirmed (Q12).

## Independent oracle

No expected value comes from the screen under test. Each saved wafer (MG -6,
MZ -7, G -3, Z -4) is checked against the database: Total_Unique_Dies equals
the source; the only die change allowed is pass → bin 111; Good_Count, Yield
(= Good_Count / Total_Unique_Dies × 100) and BIN_SUMMARY are recomputed from
the die rows (`prebake_001` / `postbake_001`); GDBN_Dashboard Bin_Yield equals
the source wafer's Yield and GdbnYield / GdbnzYield equal the new wafer's
Yield. Superseded Z wafers with IsActive = 0 are expected (user-confirmed).

## Tag legend

| Tag | Meaning |
| --- | --- |
| `@TC-GDBN-REG-NNN` | Consolidated case id (scenario title starts with the same id) |
| `@testtype:e2e` | Browser end-to-end through the real app, with DB verification |
| `@automated` | Designed for automation in `web-modules/gdbn` |
| `@release:4.2.27.22021` | Build the design was checked against |
| `@automated-by:Muhammad-Idrees` | Automation owner |
| `@covers:YWPD-TC-…` | Published AIO source case(s) this scenario replaces (comma-separated) |
| `@new-case` | No source case; regression found live |
| `@realtime-upload` | Needs new data uploaded or a service/MES event; later step |
| `@mes-integration` | Needs the MES / HTKS feed (MES returning lot / Split LOT data); no mock is designed; always paired with `@confirm` until Q12 is answered |
| `@desktop-followup` | Part of the source case checks the desktop app or yieldWerx.exe.config; that part is not automated in this web suite |
| `@known-defect:YWPD-26940` | Asserts the requirement; expected to fail until the defect is fixed |
| `@confirm` | A label, message or behaviour came from a source case that has no live check or an empty body; needs a human answer before scripting |

## Open questions

- **Q1 — Save All on one wafer (539 vs user rule).** YWPD-TC-539 ends "Verify that 'Save All to Yieldwerx' Button is removed from the ManualGDBNView page". The user-confirmed rule is that it appears only when more than one wafer is selected. The design follows the user (019 not shown, 027 shown). 539's text should be amended in AIO.
- **Q2 — Probing sequences.** Source cases and live facts agree on MG -6, MZ -7, G -3, Z -4 and P -2. No conflict, recorded for traceability.
- **Q3 — Version prompt (8764–8768).** AIO bodies are empty. Assumed: Save after edit shows a prompt; accept → Version + 1 and Modified By / Modified Date updated; Cancel → nothing stored. The prompt text and whether a rule used by a policy behaves differently need confirming.
- **Q4 — PAT on GDBN source (8760–8763).** AIO bodies are empty. Assumed: PAT population = pass dies of the G / Z source; PAT never changes a bin-111 die; regenerating the MG wafer regenerates PAT and makes the old PAT wafer inactive. Which Manual PAT probing sequence and which PAT-REG policy to use need confirming.
- **Q5 — Bins to Skip / Detect (YWPD-21271).** The exact semantics of Skip vs Detect, whether ranges expand into individual tags, and the names of the "predefined bin sources" (assumed "All Fail Bins" / "All Pass Bins") are not in the source text; 6613 / 6606, which the cases build on, are not Published GDBN cases.
- **Q6 — Performance cases (6371, 6665–6667, 10650).** No numeric budget; 10650 says only "within the agreed threshold" and "no unacceptable system slowdown" at 50 wafer IDs per Split LOT, and lists the threshold as a precondition without stating it ("significantly", "acceptable limits", "not degrade"). Out of scope until a budget and baseline build are given; then they belong in the k6 / timing layer, not e2e.
- **Q7 — IncludeInYield (7417).** The case says Total IncludeInYield = Probe + Not Probe + Exclude From Assembly dies, which reads as if non-probed dies count toward yield. Needs confirming, and it needs a CUSTOMER X device map that has all three die types.
- **Q8 — Final Test (8625).** Does CUSTOMER X have a "Final Test" work center with a lot? If not, 024 needs other data.
- **Q9 — Device level policy automation.** Not in any source case. Automating a Device level policy on 4670 while the TP policy is automated would process the same wafers twice, so it is left out pending a decision on expected behaviour.
- **Q10 — Lot Completion with LOT.WIP = 0 (6367 vs 6369).** 043 asserts no Z wafers while WIP = 0; 6369's leftover service also only acts on WIP = 1 lots, so they agree, but the expected GDBN_Dashboard status for the waiting Z rows (observed live as "GDBN_Wafer_Found") should be confirmed before it is asserted.
- **Q11 — Thresholds in source cases.** 434 / 436 say "Enter value (0.3)" / "(0.7)" without naming the fields; mapped to Initial SFM Gross / Repeater Filtering Threshold as used live today.
- **Q12 — MES / HTKS feed in the test environment.** Is an MES service that returns MPS LOT / Split LOT data (the HTKS MES API) available to the test environment, and can the environment run in application mode "HTKS"? Every `@mes-integration` scenario (044, 045, 047, 048 and 049–060) depends on it. If not, they stay design-only; no mock is planned. Also: where is the application mode set (yieldWerx.exe.config or the database)?
- **Q13 — Parent LOT WIP status (YWPD-22649).** The cases say the WIP status of the MPS LOT is "COMPLETED" / "NOT COMPLETED". The design reads it as LOT.WIP = 1 / 0, the column 043–046 already use. Confirm the column and values.
- **Q14 — "Split LOT ID Completion" trigger (10645).** 10641–10643 name the GDBN-Z trigger "LOT Completion"; 10645 says "Split LOT ID Completion". Is that a separate trigger option on the rule, or the HTKS behaviour of "LOT Completion"? 056 reuses GDBN-REG-Rule-LotComp until answered.
- **Q15 — MES-to-STDF wafer matching and the GDBN-Z log (10640).** The matching rule is string logic with no stored result; 052 observes it through the Split LOT wafer group in the GDBN-Z log. It is a good candidate for developer unit-level tests. Confirm the observation point, and the GDBN-Z log file location and entry format, which 049–060 all read.
- **Q16 — Probe data after completion (6369 vs 10648).** 046 (YWPD-19418) uploads one more wafer to a completed lot and expects the leftover process to create its Z wafer; 10648 says probe data loaded after a Split LOT's completion time makes the GDBN-Z Left-Over skip that Split LOT. The design assumes 10648 applies only to HTKS Split LOTs and 046 to standard lots; confirm.
