Feature: Automate Business Rules — un-automate and delete
  Consolidated regression for un-automating and deleting the Automate
  Business Policy Rule created in 09. Wafers already produced are not
  touched by either action; that is asserted so un-automate cannot pass by
  wiping its own evidence.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-036 @YWPD-TC-11115 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-558 @depends-on:TC-GDBN-REG-033
  Scenario: TC-GDBN-REG-036 - Verify that un-automating with Yes unticks the rule and keeps the wafers already created
    Given the count of active Probing_Sequence -3 and -4 wafers of lots "73631, 73632" is read as the baseline
    When the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user unticks the checkbox for "GDBN-REG-Policy-TP"
    Then a "Confirmation Required" popup offers "Yes" and "No"
    When the user clicks "Yes" on the "Confirmation Required" popup
    Then a success message confirms the policy has been un-automated
    And the checkbox for "GDBN-REG-Policy-TP" is unticked after the window refreshes
    And GDBN_AutomateBusinessRules still has one row for policy "GDBN-REG-Policy-TP" with IsActive = 1
    And the count of active Probing_Sequence -3 and -4 wafers of lots "73631, 73632" equals the baseline

  @TC-GDBN-REG-037 @YWPD-TC-11116 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-563 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-036
  Scenario: TC-GDBN-REG-037 - Verify that deleting an Automate Business Policy Rule removes it from the list and sets IsActive = 0
    When the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user clicks "Delete" for "GDBN-REG-Policy-TP"
    Then a "Confirmation Required" popup offers "Yes" and "No"
    When the user clicks "Yes" on the "Confirmation Required" popup
    Then "GDBN-REG-Policy-TP" no longer appears in the Automate Business Rules list
    And the GDBN_AutomateBusinessRules row for policy "GDBN-REG-Policy-TP" has IsActive = 0
