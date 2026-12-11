@module:pat @suite:pat-regression
Feature: Automate Business Rules — create, Cancel / Yes / No, auto P wafers, PAT Dashboard, un-automate
  Quality & PAT > PAT > Automate Business Rules. "Save" in Create Automate
  Business Policy Rule only creates the entry; ticking the row's checkbox
  opens "Confirmation Required" with Yes (automate and process historical
  wafers), No (automate, new data only) and Cancel (do not automate).
  Automation on historical data produces one auto P wafer per final source
  wafer, WAFER.Probing_Sequence = -2 (lot 73632 wafer 5 is the merged M
  wafer, which is the final source for that wafer).

  Verification is DB-backed, never the automation grid: the grid's "Lot
  Processed 0 / Wafer Processed 0" display is a logged defect, kept only as
  the @known-defect scenario below. Expected values come from the 06 oracle
  (static seed or per-wafer median +/- K x IQR/1.35 of PF_Flag='P' T1 dies).

  One automation per device/test program (QA owner 2026-11-17, intended): each
  policy is automated, verified, its auto P wafers deleted and its automation
  un-automated and deleted before the next one starts.

  Live constraint: the app produces only one auto P wafer per source wafer
  per dataset. The four automation levels therefore run ONE AT A TIME; between
  rows the previous level's auto P wafers are removed (desktop Delete Data —
  see README open questions) so each row starts with none.

  Expected P wafer counts (one per final source wafer):
    Test Program level, PREBAKE, lots 73631 + 73632 -> 20 P wafers
    Device level, Device 4670 (PREBAKE + POSTBAKE), lots 73631 + 73632 -> 40 P wafers

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "Automate Business Rules"

  @TC-PAT-REG-030 @YWPD-TC-11057 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8788 @independent
  Scenario: TC-PAT-REG-030 - Verify that saving an Automate Business Policy Rule without a Policy shows a toast error and creates nothing
  The objective of this test case is to confirm the "Error! Please select a policy" toast and that PAT_AutomateBusinessRules gains no row.

    Given the count of PAT_AutomateBusinessRules rows is recorded
    When the user clicks "Create Automate Business Policy Rule", selects no Policy and clicks "Save"
    Then the toast "Error! Please select a policy" is displayed
    And the count of PAT_AutomateBusinessRules rows is unchanged

  @TC-PAT-REG-031 @YWPD-TC-11058 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-398,YWPD-TC-3004 @depends-on:TC-PAT-REG-018 @depends-on:TC-PAT-REG-019
  Scenario Outline: TC-PAT-REG-031 - Verify that an Automate Business Policy Rule is created for <policy> and is not yet automated
  The objective of this test case is to confirm that Save creates an active, not-automated entry with the chosen selection and notification addresses.

    When the user clicks "Create Automate Business Policy Rule"
    And the user selects Data Set Size "<dataSetSize>", Facility "CUSTOMER X", Test Program "PREBAKE" and Policy "<policy>"
    And on the "Email Notification" tab the user enters the current user's e-mail in "Error Email Addresses (If an error occurs.)" and "Success Email Addresses (If PAT wafer generated successfully.)"
    And the user clicks "Save"
    Then "<policy>" appears in the Automate Business Rules grid with its checkbox unticked
    And PAT_AutomateBusinessRules holds one row for "<policy>" with IsActive = 1 and a not-automated Status
    And no WAFER row with Probing_Sequence -2 references "<policy>" in PAT_Dashboard

    Examples:
      | policy                     | dataSetSize |
      | PAT-REG-CX-POL-DYNAMIC-DEV | DEFAULT-TBD |
      | PAT-REG-CX-POL-DYNAMIC-TP  | DEFAULT-TBD |
      | PAT-REG-CX-POL-STATIC-TP   | DEFAULT-TBD |
      | PAT-REG-CX-POL-STATIC-DEV  | DEFAULT-TBD |

  @TC-PAT-REG-032 @YWPD-TC-11059 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-398,YWPD-TC-3004 @depends-on:TC-PAT-REG-031
  Scenario: TC-PAT-REG-032 - Verify that "Cancel" in Confirmation Required leaves the rule not automated
  The objective of this test case is to confirm that Cancel unticks the checkbox, keeps Status not-automated and produces no P wafer.

    Given the count of WAFER rows with Probing_Sequence -2 is recorded
    When the user ticks the checkbox of "PAT-REG-CX-POL-DYNAMIC-TP"
    Then the "Confirmation Required" pop-up offers "Yes", "No" and "Cancel"
    When the user clicks "Cancel"
    Then the checkbox of "PAT-REG-CX-POL-DYNAMIC-TP" is unticked
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-DYNAMIC-TP" keeps a not-automated Status
    And after one PAT service polling interval the count of WAFER rows with Probing_Sequence -2 is unchanged

  @TC-PAT-REG-033 @YWPD-TC-11060 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @desktop-followup @covers:YWPD-TC-398,YWPD-TC-3004,YWPD-TC-7023,YWPD-TC-7025,YWPD-TC-7026,YWPD-TC-7027 @depends-on:TC-PAT-REG-031
  Scenario Outline: TC-PAT-REG-033 - Verify that "Yes" automates <policy> and generates <pCount> auto P wafers whose counts and yields equal the oracle
  The objective of this test case is to confirm, for each rule type and level, that Yes automates the rule, processes historical wafers into P wafers (Probing_Sequence -2), and that WAFER, BIN_SUMMARY, the die table and PAT_Dashboard equal the independent oracle. Desktop follow-up (not automated here): Bin Wafer Map report for the P wafers and their legend.

    Given no active WAFER row with Probing_Sequence -2 exists for Facility "CUSTOMER X" Device "4670" lots 73631 and 73632
    And the oracle for "<policy>" is computed for every final source wafer of <scope>
    When the user ticks the checkbox of "<policy>" and clicks "Yes"
    Then a success message confirms the rule is automated and the grid refreshes with the checkbox ticked
    And PAT_AutomateBusinessRules for "<policy>" has IsActive = 1 and an automated Status
    When the PAT service has finished processing "<policy>"
    Then exactly <pCount> active WAFER rows with Probing_Sequence -2 exist for <scope>, one per final source wafer
    And each P wafer's Total_Unique_Dies equals its source wafer's Total_Unique_Dies
    And each P wafer's Good_Count and Yield equal the oracle for that source wafer
    And each P wafer's BIN_SUMMARY holds bin 61 = oracle lower fails, bin 62 = oracle upper fails and every other bin = source count minus the PAT fails taken from it
    And each P wafer's dies in <dieTables> carry bin 61/62 exactly where the oracle flags them and the source bin elsewhere
    And PAT_Dashboard holds one row per P wafer with PAT_Wafer_Sequence = the P wafer's Wafer_Sequence, Bin_Yield = the source wafer's Yield, DPAT_Yield = the P wafer's Yield and Status "WAFER_CREATED"
    When the user unticks the checkbox of "<policy>" and confirms "Yes"
    Then PAT_AutomateBusinessRules for "<policy>" has a not-automated Status before the next row starts

    Examples:
      | policy                     | pCount | scope                                     | dieTables                  |
      | PAT-REG-CX-POL-DYNAMIC-DEV | 40     | Device 4670 PREBAKE and POSTBAKE lots 73631, 73632 | prebake_001, postbake_001 |
      | PAT-REG-CX-POL-DYNAMIC-TP  | 20     | Test Program PREBAKE lots 73631, 73632    | prebake_001                |
      | PAT-REG-CX-POL-STATIC-TP   | 20     | Test Program PREBAKE lots 73631, 73632    | prebake_001                |
      | PAT-REG-CX-POL-STATIC-DEV  | 40     | Device 4670 PREBAKE and POSTBAKE lots 73631, 73632 | prebake_001, postbake_001 |

  @TC-PAT-REG-034 @YWPD-TC-11061 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-398 @depends-on:TC-PAT-REG-033
  Scenario: TC-PAT-REG-034 - Verify that the Automate Business Rules grid shows the processed lot and wafer counts
  The objective of this test case is to confirm the "Lot Processed" and "Wafer Processed" cells after historical processing ("Yes"). QA owner ruling 2026-12-07: both show 0 after historical processing; this is intended behaviour, not a defect.

    Given TC-PAT-REG-033 produced 40 P wafers in 4 lot/test-program groups for "PAT-REG-CX-POL-DYNAMIC-DEV"
    Then the "Lot Processed" cell of "PAT-REG-CX-POL-DYNAMIC-DEV" shows "0"
    And the "Wafer Processed" cell of "PAT-REG-CX-POL-DYNAMIC-DEV" shows "0"

  @TC-PAT-REG-035 @YWPD-TC-11062 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8792,YWPD-TC-7023,YWPD-TC-7025,YWPD-TC-7026,YWPD-TC-7027 @depends-on:TC-PAT-REG-033
  Scenario Outline: TC-PAT-REG-035 - Verify that the PAT Dashboard lists the <policy> wafers with Bin Yield, PAT Yield and Yield Loss/gain equal to the DB
  The objective of this test case is to confirm the three dashboard grids, their columns, and that each Wafer Processed List row shows the source yield, the P wafer yield and their difference.

    When the user opens "Quality & PAT" > "PAT" > "PAT Dashboard"
    Then the "Policies not Created/Automated" grid shows columns "Policy Name", "Device" and "Test Program"
    And the "Policies Executed" grid shows columns "Policy Name", "Device" and "Test Program" and lists "<policy>"
    And the "Wafer Processed List" grid shows columns "Policy Name", "Device", "Test Program", "Lot ID", "Wafer ID", "Bin Yield", "PAT Yield", "Yield Loss/gain", "Wafer Status" and "Description" with a "Show Inactive Wafers" checkbox
    When the user filters the "Wafer Processed List" by Policy Name "<policy>"
    Then it lists <pCount> rows
    And each row's "Bin Yield" equals PAT_Dashboard.Bin_Yield and the source wafer's WAFER.Yield to 2 decimals
    And each row's "PAT Yield" equals PAT_Dashboard.DPAT_Yield and the oracle yield to 2 decimals
    And each row's "Yield Loss/gain" equals "PAT Yield" minus "Bin Yield"
    And each row's "Wafer Status" is "WAFER_CREATED"
    When the user checks "Show Inactive Wafers"
    Then the row count for "<policy>" becomes <pCount> plus the number of inactive PAT_Dashboard rows for "<policy>"

    Examples:
      | policy                     | pCount |
      | PAT-REG-CX-POL-DYNAMIC-DEV | 40     |
      | PAT-REG-CX-POL-DYNAMIC-TP  | 20     |
      | PAT-REG-CX-POL-STATIC-TP   | 20     |
      | PAT-REG-CX-POL-STATIC-DEV  | 40     |

  @TC-PAT-REG-036 @YWPD-TC-11063 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-3005 @depends-on:TC-PAT-REG-031 @depends-on:TC-PAT-REG-021
  Scenario Outline: TC-PAT-REG-036 - Verify that two policies on the same source wafers, automated one after the other, are each processed without service errors (policy <policy> run on its own)
  The objective of this test case is to confirm that two policies covering the same queue entries each produce their P wafers and leave no error in the PAT service log. Only one Automate Business Policy Rule per device/test program can exist (QA owner 2026-11-17, intended), so the policies run one after the other, one Examples row per runner phase (QA owner 2026-11-18): automate the policy, run its checks, verify every DB table against the oracle, desktop-verify every relevant report, delete its auto P wafers (DB mark + Desktop Delete Data), un-automate and delete its automation (TC-PAT-REG-050 in the following runner phase), then the next row.

    Given no active WAFER row with Probing_Sequence -2 exists for Test Program "PREBAKE" lots 73631 and 73632
    And an Automate Business Policy Rule exists for "<policy>"
    When the user ticks the checkbox of "<policy>" and clicks "Yes"
    And the PAT service has finished processing "<policy>"
    Then PAT_Dashboard holds 20 rows with Status "WAFER_CREATED" for "<policy>"
    And each P wafer's Good_Count equals the oracle for "<policy>"
    And the PAT service log written during the run contains no error entry

    Examples:
      | policy                    |
      | PAT-REG-CX-POL-DYNAMIC-TP |
      | PAT-REG-CX-POL-COPY       |

  @TC-PAT-REG-037 @YWPD-TC-11064 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @desktop-followup @covers:YWPD-TC-5045,YWPD-TC-5053,YWPD-TC-5054 @depends-on:TC-PAT-REG-023
  Scenario Outline: TC-PAT-REG-037 - Verify that automated PAT on a multi-rule policy with <nullRules> keeps the valid-parameter die results equal to the oracle
  The objective of this test case is to confirm that a policy whose rules include NULL-parameter rules still produces P wafers and that the valid-parameter (T1) die decisions on those P wafers equal the oracle, so a NULL-reading rule elsewhere in the policy does not change another parameter's die results. Desktop follow-up (not automated here): Data Extraction report for the valid parameter on the P wafer.

    Given no active WAFER row with Probing_Sequence -2 exists for Test Program "PREBAKE" lots 73631 and 73632
    And an Automate Business Policy Rule for "<policy>" is created
    And the oracle gives, per final source wafer, the T1 PAT fails and the Nn dies that read NULL for the NULL parameters, counted from prebake_001
    When the user ticks the checkbox of "<policy>" and clicks "Yes"
    And the PAT service has finished processing "<policy>"
    Then a P wafer (Probing_Sequence -2) exists for every final PREBAKE source wafer of lots 73631 and 73632
    And on each P wafer every T1 PAT fail the oracle flags carries bin 61 or 62 in prebake_001, and no die the oracle rates T1-good carries bin 61 or 62
    And on each P wafer every NULL-reading die carries NULL Bin <nullBin> in prebake_001
    And each P wafer's Good_Count equals source Good_Count - T1 PAT fails <failDieTerm>
    And PAT_Dashboard.DPAT_Yield equals the P wafer's Yield
    When the user unticks the checkbox of "<policy>" and confirms "Yes"
    Then "<policy>" has a not-automated Status

    Examples:
      | nullRules                  | policy                      | nullBin | failDieTerm |
      | two consecutive NULL rules | PAT-REG-CX-NULL-POL-PASSDIE | 63      | (NULL kept) |
      | one NULL rule              | PAT-REG-CX-NULL-POL-FAILDIE | 64      | - Nn        |

  @TC-PAT-REG-038 @YWPD-TC-11065 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-3978,YWPD-TC-4005 @independent
  Scenario: TC-PAT-REG-038 - Verify that automating a zonal PAT policy generates P wafers equal to the per-zone oracle and stores a zone CSV path in PAT_PolicyWithAPLimits
  The objective of this test case is to confirm the Zonal PAT chain end to end: a PAT Radial Zone, three PAT rules that use it, a policy holding the three rules, and an Automate Business Policy Rule automated with "Yes". The P wafers must equal the per-zone oracle, and PAT_PolicyWithAPLimits.OutputFileCSVPath must name a CSV file that holds each zone's information.
  Independent per-zone oracle: each die's radial zone is the first zone of "PAT-REG-ZONE-Z" whose PAT_Radial_Zones distance is not less than the die's distance from the wafer center (from the die's X/Y, the die size and the wafer center; source columns confirmed in recon). Per rule and per zone, limits = median +/- K x IQR/1.35 over the zone's PF_Flag='P' readings of the rule's parameter (quartile position (n+1)p). A PAT fail is a PF_Flag='P' die outside its own zone's limits for at least one rule.

    Given no active WAFER row with Probing_Sequence -2 exists for Test Program "PREBAKE" lots 73631 and 73632
    When the user opens "Quality & PAT" > "PAT" > "PAT Radial Zones" and creates PAT Radial Zone "PAT-REG-ZONE-Z" with Wafer Size "200", UOM "mm", "# of Zones" "3" and "Distance from Center" "30", "60" and "90"
    Then PAT_Radial_Zones holds an active row for "PAT-REG-ZONE-Z" with 3 zones at distances 30, 60 and 90
    When the user opens "Quality & PAT" > "PAT" > "PAT Rules" and creates the Dynamic PAT rules "PAT-REG-CX-ZONAL-1", "PAT-REG-CX-ZONAL-2" and "PAT-REG-CX-ZONAL-3" at Test Program level on Facility "CUSTOMER X" with PAT Radial Zone "PAT-REG-ZONE-Z", K "3", on Parameters "800.1 Contact_Test tdat_clk 49", "ZONAL-PARAM-B-TBD" and "ZONAL-PARAM-C-TBD", with PAT bins 71/72, 73/74 and 75/76 named "PAT_Z_LOW"/"PAT_Z_HIGH" and Bin Flag "Fail"
    Then PAT_RulesDetails holds an active row for each of the three rules referencing the zone "PAT-REG-ZONE-Z"
    When the user opens "Quality & PAT" > "PAT" > "PAT Policies" and creates a Test Program level Dynamic policy "PAT-REG-CX-POL-ZONAL" on Facility "CUSTOMER X" Test Program "PREBAKE" with the rules "PAT-REG-CX-ZONAL-1, PAT-REG-CX-ZONAL-2, PAT-REG-CX-ZONAL-3"
    Then PAT_Policies holds an active row for "PAT-REG-CX-POL-ZONAL" with exactly those three rules
    And the per-zone oracle is computed for every final PREBAKE source wafer of lots 73631 and 73632
    And the oracle flags at least one PAT fail
    When the user opens "Quality & PAT" > "PAT" > "Automate Business Rules" and clicks "Create Automate Business Policy Rule"
    And the user selects Data Set Size "DEFAULT-TBD", Facility "CUSTOMER X", Test Program "PREBAKE" and Policy "PAT-REG-CX-POL-ZONAL" and clicks "Save"
    Then "PAT-REG-CX-POL-ZONAL" appears in the Automate Business Rules grid with its checkbox unticked
    And PAT_AutomateBusinessRules holds one row for "PAT-REG-CX-POL-ZONAL" with IsActive = 1 and a not-automated Status
    When the user ticks the checkbox of "PAT-REG-CX-POL-ZONAL" and clicks "Yes"
    Then a success message confirms the rule is automated and the grid refreshes with the checkbox ticked
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-ZONAL" has IsActive = 1 and an automated Status
    When the PAT service has finished processing "PAT-REG-CX-POL-ZONAL"
    Then exactly 20 active WAFER rows with Probing_Sequence -2 exist for Test Program PREBAKE lots 73631, 73632, one per final source wafer
    And each P wafer's Total_Unique_Dies equals its source wafer's Total_Unique_Dies
    And each P wafer's Good_Count and Yield equal the per-zone oracle for that source wafer
    And each P wafer's dies in prebake_001 carry a bin from 71 to 76 exactly where the per-zone oracle flags them and the source bin elsewhere
    And PAT_Dashboard holds one row per P wafer with Status "WAFER_CREATED" and DPAT_Yield = the P wafer's Yield
    And PAT_PolicyWithAPLimits holds a row for "PAT-REG-CX-POL-ZONAL" whose OutputFileCSVPath is not empty and names a CSV file that exists
    And that CSV file has a header row naming the zone columns
    And it holds a row for each of zones 1, 2 and 3 of each rule, with zone distances equal to PAT_Radial_Zones for "PAT-REG-ZONE-Z" and low and high limits equal to the per-zone oracle within 1e-4 relative
    When the user unticks the checkbox of "PAT-REG-CX-POL-ZONAL" and confirms "Yes"
    Then PAT_AutomateBusinessRules for "PAT-REG-CX-POL-ZONAL" has a not-automated Status

  @TC-PAT-REG-039 @YWPD-TC-11066 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-4007 @depends-on:TC-PAT-REG-038
  Scenario: TC-PAT-REG-039 - Verify that zonal PAT rules saved without a Hard Bin or Soft Bin Name still generate P wafers with the PAT bin numbers
  The objective of this test case is to confirm that a PAT rule saves with its Hard Bin and Soft Bin Name fields left empty, and that automating a policy of such rules generates P wafers whose PAT fails carry the rule's bin numbers. Uses the zone "PAT-REG-ZONE-Z" and the per-zone oracle of TC-PAT-REG-038.

    Given no active WAFER row with Probing_Sequence -2 exists for Test Program "PREBAKE" lots 73631 and 73632
    When the user opens "Quality & PAT" > "PAT" > "PAT Rules" and creates the Dynamic PAT rules "PAT-REG-CX-ZONAL-NONAME-1", "PAT-REG-CX-ZONAL-NONAME-2" and "PAT-REG-CX-ZONAL-NONAME-3" with the same settings as "PAT-REG-CX-ZONAL-1" to "PAT-REG-CX-ZONAL-3" but with every Hard Bin Name and Soft Bin Name in "PAT Bin Details" left empty
    Then each rule saves with no bin-name validation message and appears in the PAT Rules grid
    And PAT_RulesDetails stores empty Hard and Soft Bin Names and bin numbers 71/72, 73/74 and 75/76 for the three rules
    When the user opens "Quality & PAT" > "PAT" > "PAT Policies" and creates a Test Program level Dynamic policy "PAT-REG-CX-POL-ZONAL-NONAME" on Facility "CUSTOMER X" Test Program "PREBAKE" with the rules "PAT-REG-CX-ZONAL-NONAME-1, PAT-REG-CX-ZONAL-NONAME-2, PAT-REG-CX-ZONAL-NONAME-3"
    And the user opens "Quality & PAT" > "PAT" > "Automate Business Rules" and creates an Automate Business Policy Rule with Data Set Size "DEFAULT-TBD", Facility "CUSTOMER X", Test Program "PREBAKE" and Policy "PAT-REG-CX-POL-ZONAL-NONAME"
    Then PAT_AutomateBusinessRules holds one row for "PAT-REG-CX-POL-ZONAL-NONAME" with IsActive = 1 and a not-automated Status
    When the user ticks the checkbox of "PAT-REG-CX-POL-ZONAL-NONAME" and clicks "Yes"
    Then a success message confirms the rule is automated and the grid refreshes with the checkbox ticked
    When the PAT service has finished processing "PAT-REG-CX-POL-ZONAL-NONAME"
    Then exactly 20 active WAFER rows with Probing_Sequence -2 exist for Test Program PREBAKE lots 73631, 73632, one per final source wafer
    And each P wafer's Good_Count and Yield equal the per-zone oracle for that source wafer
    And each P wafer's BIN_SUMMARY holds bins 71 to 76 whose counts sum to the per-zone oracle PAT fail count, and every other bin = source count minus the PAT fails taken from it
    And PAT_Dashboard holds one row per P wafer with Status "WAFER_CREATED"
    When the user unticks the checkbox of "PAT-REG-CX-POL-ZONAL-NONAME" and confirms "Yes"
    Then PAT_AutomateBusinessRules for "PAT-REG-CX-POL-ZONAL-NONAME" has a not-automated Status

  @TC-PAT-REG-040 @YWPD-TC-11067 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-398,YWPD-TC-3004 @depends-on:TC-PAT-REG-031
  Scenario: TC-PAT-REG-040 - Verify that "No" automates the rule without processing historical wafers
  The objective of this test case is to confirm that No turns automation on but generates no P wafer from wafers already in the database. The new-data half is TC-PAT-REG-043 (@realtime-upload).

    Given no active WAFER row with Probing_Sequence -2 exists for Test Program "PREBAKE" lots 73631 and 73632
    When the user ticks the checkbox of "PAT-REG-CX-POL-STATIC-TP" and clicks "No"
    Then a success message confirms the rule is automated and the checkbox stays ticked
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-STATIC-TP" has IsActive = 1 and an automated Status
    And after two PAT service polling intervals no WAFER row with Probing_Sequence -2 exists for lots 73631 and 73632 and PAT_Dashboard has no row for "PAT-REG-CX-POL-STATIC-TP" newer than the click

  @TC-PAT-REG-041 @YWPD-TC-11068 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-399,YWPD-TC-3004 @depends-on:TC-PAT-REG-040
  Scenario: TC-PAT-REG-041 - Verify that unticking an automated rule asks for confirmation and un-automates it only on Yes
  The objective of this test case is to confirm the Yes/No pop-up on un-automate, that No leaves the rule automated and Yes un-automates it while keeping the entry.

    When the user unticks the checkbox of "PAT-REG-CX-POL-STATIC-TP"
    Then the "Confirmation Required" pop-up offers "Yes" and "No"
    When the user clicks "No"
    Then the checkbox stays ticked and PAT_AutomateBusinessRules for "PAT-REG-CX-POL-STATIC-TP" keeps an automated Status
    When the user unticks the checkbox again and clicks "Yes"
    Then the grid refreshes with the checkbox unticked
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-STATIC-TP" has IsActive = 1 and a not-automated Status

  @TC-PAT-REG-042 @YWPD-TC-11069 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @desktop-followup @covers:YWPD-TC-6164,YWPD-TC-6165,YWPD-TC-6166,YWPD-TC-6167,YWPD-TC-6168,YWPD-TC-6169,YWPD-TC-6170,YWPD-TC-6171,YWPD-TC-6172,YWPD-TC-6173 @depends-on:TC-PAT-REG-033
  Scenario: TC-PAT-REG-042 - Verify that the source wafers carry the stored PAT limits and the P wafers carry none, as the desktop Parametric Histogram expects
  The objective of this test case is to confirm the web-side precondition for the desktop Parametric Histogram PAT-limit cases: PAT limits are keyed to the source wafers (QA owner decision, amendment 2026-11-25-1): every source wafer of a P wafer from TC-PAT-REG-033 has a stored PAT limit row for T1 of the policy's rule (the automation reuses a row Manual PAT already stored for that wafer and rule, see YWPD-28472) equal to the oracle, and the P wafer itself has none. Desktop follow-up (not automated here): Group by None/Site/Wafer-Site/Lot with Multi-Site on/off, the "Selected wafer does not have PAT limits." error, the Error Tab for mixed wafers, Auto Report parity and limit-line colours (YWPD-TC-6164..6173).

    Given the P wafers of "PAT-REG-CX-POL-DYNAMIC-TP" from TC-PAT-REG-033
    Then each source wafer of those P wafers has a stored PAT limit row for the policy's rule for test 800.1 whose low and high limits equal the oracle per-wafer dynamic limits within 1e-4 relative
    And no P wafer has a stored PAT limit row
