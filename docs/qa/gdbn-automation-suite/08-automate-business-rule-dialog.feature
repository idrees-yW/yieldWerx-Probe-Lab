Feature: Automate Business Rules — Create Automate Business Policy Rule dialog
  Consolidated regression for the dialog opened by "Create Automate Business
  Policy Rule" on Automate Business Rules (/AutomateBusinessRules/GDBNAutomate).
  These scenarios read the dialog and test its validation; none of them
  saves a valid rule (that is 09).

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Automate Business Rules" under the "GDBN / GDBN-Z" menu
    And the user clicks "Create Automate Business Policy Rule"

  @TC-GDBN-REG-030 @YWPD-TC-11109 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8622,YWPD-TC-8769,YWPD-TC-8623,YWPD-TC-8624 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-030 - Verify that the dialog shows the Policy Selection and E-mail Notifications tabs with their fields, defaults and limit note
    Policy Selection: five selection columns, then the "Run on Post PAT
    Wafers" checkbox below them and before Save / Cancel, unchecked by
    default. E-mail Notifications: Error Email Addresses pre-filled with
    "alert@yieldwerx.com", Success Email Addresses empty, both carrying the
    500-character comma-separated note (text quoted verbatim, including the
    app's spelling "Seperated").

    Then the "Policy Selection" tab shows the selection columns "Facility", "Work Center", "Device", "Test Program" and "Policies"
    And the "Run on Post PAT Wafers" checkbox is displayed below the selection columns and before the "Save" and "Cancel" buttons
    And the "Run on Post PAT Wafers" checkbox is unchecked
    When the user opens the "E-mail Notifications" tab
    Then the "Error Email Addresses" field contains "alert@yieldwerx.com"
    And the "Success Email Addresses" field is empty
    And the "Error Email Addresses" and "Success Email Addresses" fields each show the note "Please Enter Multiple Email Address with "," Seperated. Max 500 characters."

  @TC-GDBN-REG-031 @YWPD-TC-11110 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8770 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-031 - Verify that Save with no Policy Selection made shows a validation message and saves nothing
    The GDBN_AutomateBusinessRules row count is read before and after; it
    must not change.

    Given the count of GDBN_AutomateBusinessRules rows is read as the baseline
    When the user leaves Facility, Work Center, Device, Test Program and Policies unselected
    And the user clicks "Save" on the Create Automate Business Policy Rule window
    Then a validation message is shown
    And the Create Automate Business Policy Rule window stays open
    And the count of GDBN_AutomateBusinessRules rows equals the baseline
