Feature: Automate Business Rules — automate a GDBN / GDBN-Z policy on historical wafers
  Consolidated regression for creating and automating an Automate Business
  Policy Rule for "GDBN-REG-Policy-TP" (CUSTOMER X / WAFER SORT / 4670 /
  PREBAKE). Saving only creates the entry; ticking the row checkbox is what
  automates it, through a "Confirmation Required" popup:
    Yes    — automated, historical wafers are processed
    No     — automated, historical wafers are NOT processed (needs a new
             upload to observe; covered in 14 as @realtime-upload)
    Cancel — not automated

  Historical data: lots 73631 and 73632; every active source wafer of both lots (read from the database at run time; 21 on 2026-12-08, 11 + 10, since the owner added wafer 33 to lot 73631).

  Independent oracle (database only) for "the automation output for policy
  ... is complete and correct":
    G  — each source wafer has exactly one active WAFER row with
         Probing_Sequence -3; die invariants hold against the source wafer
         (only pass -> bin 111; Good_Count, Yield, BIN_SUMMARY recomputed).
         Its GDBN_Dashboard row: RecordType "GDBN", Status "WAFER_CREATED",
         New_Wafer_Sequence = the G wafer, Bin_Yield = source WAFER.Yield,
         GdbnYield = G WAFER.Yield.
    Z  — each source wafer has exactly one ACTIVE WAFER row with
         Probing_Sequence -4; die invariants hold against its G wafer. Z is
         recalculated for the stack as new G wafers arrive, so earlier Z rows
         for the same wafer exist with IsActive = 0 — user-confirmed CORRECT.
         Its GDBN_Dashboard row: RecordType "GDBNZ", Status "GDBNZ_WAFER_CREATED",
         Bin_Yield = source WAFER.Yield, GdbnzYield = active Z WAFER.Yield.
  Checking the G / Z wafers in the desktop Bin Wafer Map report is tagged
  as desktop-followup.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-032 @YWPD-TC-11111 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-555 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-015
  Scenario: TC-GDBN-REG-032 - Verify that an Automate Business Policy Rule is saved unautomated and Cancel on the confirmation leaves it unautomated
    Save writes a GDBN_AutomateBusinessRules row (IsActive = 1,
    IsPatRequired = 0) whose checkbox is unticked. Ticking it opens the
    three-option confirmation; Cancel leaves the checkbox unticked and no G
    wafer is created for the policy.

    When the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user clicks "Create Automate Business Policy Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE" and Policy "GDBN-REG-Policy-TP"
    And the "Run on Post PAT Wafers" checkbox is left unchecked
    And the user clicks "Save" on the Create Automate Business Policy Rule window
    Then the Automate Business Policy Rule for "GDBN-REG-Policy-TP" appears in the Automate Business Rules list with its checkbox unticked
    And GDBN_AutomateBusinessRules has exactly one row for policy "GDBN-REG-Policy-TP" with IsActive = 1 and IsPatRequired = 0
    When the user ticks the checkbox for "GDBN-REG-Policy-TP"
    Then a "Confirmation Required" popup offers "Yes", "No" and "Cancel" with their explanations of historical-wafer processing
    When the user clicks "Cancel"
    Then the checkbox for "GDBN-REG-Policy-TP" is unticked
    And no GDBN_Dashboard row exists for policy "GDBN-REG-Policy-TP"

  @TC-GDBN-REG-033 @YWPD-TC-11112 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-555,YWPD-TC-10643 @desktop-followup @depends-on:TC-GDBN-REG-032 @known-defect:YWPD-36811
  Scenario: TC-GDBN-REG-033 - Verify that automating with Yes processes every historical source wafer into G (-3) and Z (-4) wafers with correct yields
    Yes automates the rule and processes history. The run is polled (DB,
    bounded wait) until every source wafer has a G and an active Z wafer,
    then the full oracle in this file's description is applied. GDBN-REG-Rule-TP
    uses the "Minimum Wafer to Run GDBN-Z" trigger (= the source wafers of one lot, 10), so this is
    also the YWPD-22649 regression check (YWPD-TC-10643) that the minimum
    wafer trigger is unchanged by the HTKS Split LOT completion logic.

    When the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user ticks the checkbox for "GDBN-REG-Policy-TP"
    And the user clicks "Yes" on the "Confirmation Required" popup
    Then a success message confirms the policy has been automated
    And the checkbox for "GDBN-REG-Policy-TP" is ticked after the window refreshes
    When the automation for policy "GDBN-REG-Policy-TP" has produced a G and an active Z wafer for every source wafer of lots "73631, 73632"
    Then the automation output for policy "GDBN-REG-Policy-TP" is complete and correct for every source wafer
    And every superseded Probing_Sequence -4 wafer of lots "73631, 73632" has IsActive = 0
