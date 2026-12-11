Feature: GDBN / GDBN-Z Policies — create, edit, version prompt
  Consolidated regression for "GDBN / GDBN-Z > GDBN / GDBN-Z Policies". Each
  policy references a rule created in 04-gdbn-rule-creation (Rules ->
  Policy is a real dependency, not a naming coincidence). Policies are
  deleted only in 16-gdbn-teardown, before their rules.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-015 @YWPD-TC-11094 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-451,YWPD-TC-8768 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-009 @depends-on:TC-GDBN-REG-012
  Scenario Outline: TC-GDBN-REG-015 - Verify that the Test Program level policy "<policy>" is saved with rule "<rule>"
    Type "Test Program", Device 4670, Test Program PREBAKE, Bin Type Hard
    Bin. The stored GDBN_Policies row must reference the selected rule.
    Build 4.2.27.22021 has no Version / Modified By / Modified Date columns and
    no version prompt (YWPD-TC-8766 to 8768); that behaviour will be automated
    on the build where it is tested.

    When the user opens "GDBN / GDBN-Z Policies" under the "GDBN / GDBN-Z" menu
    And the user clicks "New Policy"
    And the user enters policy name "<policy>"
    And the user selects Type "Test Program", Device "4670", Test Program "PREBAKE" and Bin Type "Hard Bin"
    And the user selects the rule "<rule>" in the rules table
    And the user clicks "Save" on the Create Policy window
    Then the policy "<policy>" appears in the Policies list
    And GDBN_Policies has exactly one active row named "<policy>" referencing the GDBN_Rules row named "<rule>" with Test Program "PREBAKE"

    Examples:
      | policy                     | rule                     |
      | GDBN-REG-Policy-TP         | GDBN-REG-Rule-TP         |
      | GDBN-REG-Policy-SkipDetect | GDBN-REG-Rule-SkipDetect |

  @TC-GDBN-REG-016 @YWPD-TC-11095 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-449 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-010
  Scenario: TC-GDBN-REG-016 - Verify that a Device level policy is saved with the Device level rule
    Type "Device", Device 4670, Bin Type Hard Bin, rule "GDBN-REG-Rule-DL".
    The rules table offered for a Device level policy must list the device
    level rule; the stored row carries no Test Program.

    When the user opens "GDBN / GDBN-Z Policies" under the "GDBN / GDBN-Z" menu
    And the user clicks "New Policy"
    And the user enters policy name "GDBN-REG-Policy-DL"
    And the user selects Type "Device", Device "4670" and Bin Type "Hard Bin"
    Then the rules table lists the rule "GDBN-REG-Rule-DL"
    When the user selects the rule "GDBN-REG-Rule-DL" in the rules table
    And the user clicks "Save" on the Create Policy window
    Then the policy "GDBN-REG-Policy-DL" appears in the Policies list
    And GDBN_Policies has exactly one active row named "GDBN-REG-Policy-DL" of type Device referencing the GDBN_Rules row named "GDBN-REG-Rule-DL"

  @TC-GDBN-REG-017 @YWPD-TC-11096 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-452,YWPD-TC-8766 @confirm @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-011
  Scenario: TC-GDBN-REG-017 - Verify that editing a policy's name and rule saves the change in place
    A dedicated policy is created on "GDBN-REG-Rule-GrossRepeater", then
    edited: renamed to "GDBN-REG-Policy-Edited" and switched to
    "GDBN-REG-Rule-Repeater". On 4.2.27.22021 Save stores the edit directly;
    the old name no longer has an active row.
    Build 4.2.27.22021 has no Version / Modified By / Modified Date columns and
    no version prompt (YWPD-TC-8766 to 8768); that behaviour will be automated
    on the build where it is tested.

    Given the Test Program level policy "GDBN-REG-Policy-Edit" exists on rule "GDBN-REG-Rule-GrossRepeater"
    When the user clicks "Edit" for the policy "GDBN-REG-Policy-Edit"
    And the user changes the policy name to "GDBN-REG-Policy-Edited"
    And the user selects the rule "GDBN-REG-Rule-Repeater" in the rules table
    And the user clicks "Save" on the Create Policy window
    Then the policy "GDBN-REG-Policy-Edited" appears in the Policies list
    And the policy "GDBN-REG-Policy-Edit" no longer appears in the Policies list
    And GDBN_Policies has exactly one active row named "GDBN-REG-Policy-Edited" referencing the GDBN_Rules row named "GDBN-REG-Rule-Repeater"

  @TC-GDBN-REG-018 @YWPD-TC-11097 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8767 @confirm @depends-on:TC-GDBN-REG-017
  Scenario: TC-GDBN-REG-018 - Verify that cancelling the policy edit window leaves the policy unchanged
    The GDBN_Policies row for "GDBN-REG-Policy-Edited" is read first.
    Renaming it in the edit window and choosing Cancel there must leave that
    row identical (name, rule).
    Build 4.2.27.22021 has no Version / Modified By / Modified Date columns and
    no version prompt (YWPD-TC-8766 to 8768); that behaviour will be automated
    on the build where it is tested.

    Given the GDBN_Policies row named "GDBN-REG-Policy-Edited" is read from the database as the baseline
    When the user clicks "Edit" for the policy "GDBN-REG-Policy-Edited"
    And the user changes the policy name to "GDBN-REG-Policy-Cancelled"
    And the user clicks "Cancel" on the Create Policy window
    Then the policy "GDBN-REG-Policy-Edited" appears in the Policies list
    And GDBN_Policies has no active row named "GDBN-REG-Policy-Cancelled"
    And the GDBN_Policies row named "GDBN-REG-Policy-Edited" equals its baseline
