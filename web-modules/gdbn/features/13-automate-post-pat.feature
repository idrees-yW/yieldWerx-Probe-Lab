Feature: Automate Business Rules — Run on Post PAT Wafers
  Consolidated regression for the "Run on Post PAT Wafers" option
  (GDBN_AutomateBusinessRules.IsPatRequired = 1). With it on, GDBN takes the
  PAT output wafers (P, Probing_Sequence -2) as its source instead of the
  original wafers.

  Precondition: active P wafers exist for CUSTOMER X / 4670 / PREBAKE lots
  73631 and 73632 (produced by the PAT regression's automation). Their count
  N is read from the WAFER table at the start; the scenario expects exactly
  N G wafers from them. If N = 0 the scenario fails in its Given step,
  never passes vacuously.

  Runs after 11, so no other automation exists for the same selection. The
  rule it creates is un-automated and deleted at its own end.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-038 @YWPD-TC-11117 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-557,YWPD-TC-8771 @desktop-followup @cross-module @depends-on:TC-GDBN-REG-015 @depends-on:TC-GDBN-REG-037 @cross-module:PAT
  Scenario: TC-GDBN-REG-038 - Verify that a rule saved with Run on Post PAT Wafers stores IsPatRequired = 1 and builds G wafers from the P (-2) wafers
    Every G wafer created after the automation timestamp for this policy
    must have, on its GDBN_Dashboard row, a source wafer with
    Probing_Sequence -2; the die invariants hold against that P wafer, and
    Bin_Yield equals the P wafer's Yield. No G wafer from this run is built
    from an original wafer.

    Given the number N of active Probing_Sequence -2 wafers of lots "73631, 73632" for Test Program "PREBAKE" is read and is greater than 0
    And the automation timestamp is recorded
    When the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user clicks "Create Automate Business Policy Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE" and Policy "GDBN-REG-Policy-TP"
    And the user checks "Run on Post PAT Wafers"
    And the user clicks "Save" on the Create Automate Business Policy Rule window
    Then the Automate Business Policy Rule for "GDBN-REG-Policy-TP" appears in the Automate Business Rules list with its checkbox unticked
    And the active GDBN_AutomateBusinessRules row for policy "GDBN-REG-Policy-TP" has IsPatRequired = 1
    When the user ticks the checkbox for "GDBN-REG-Policy-TP"
    And the user clicks "Yes" on the "Confirmation Required" popup
    Then a success message confirms the policy has been automated
    When the automation for policy "GDBN-REG-Policy-TP" has produced N G wafers after the automation timestamp
    Then every GDBN_Dashboard row with RecordType "GDBN" for the policy after the automation timestamp has a source wafer with Probing_Sequence -2
    And each of those G wafers satisfies the GDBN die invariants against its P source wafer
    And each of those rows has Bin_Yield equal to its P source wafer's Yield and GdbnYield equal to its G wafer's Yield
    When the user un-automates and deletes the Automate Business Policy Rule for "GDBN-REG-Policy-TP"
    Then no active GDBN_AutomateBusinessRules row exists for policy "GDBN-REG-Policy-TP"
