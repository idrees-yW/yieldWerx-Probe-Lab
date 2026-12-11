@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation
Feature: Edit Settings of a Live chart — stored values, recalculation, invalid input, cancel, log
  TC-008 checks that each editable field saves. This feature covers the rest
  of the dialog (coverage inventory D1, D3–D6). Known: saving logs a server
  error (YWPD-38506) and the template becomes "Chart Updated" / PAUSED (QA
  owner: known behaviour), so these cases use their own template, never the
  real-time one.

  Background:
    Given the user is logged in to yieldWerx Web
    And a Live suite template used only by this feature is open in "Realtime SPC"

  @TC-SPC-REG-061 @testtype:e2e
  Scenario: TC-SPC-REG-061 - Verify that "Edit Settings" opens with the values stored for the template
  The objective of this test case is to confirm that every field of the dialog shows the value of dbo.SpcTemplate.

    When the user opens the "Setting" menu and clicks "Edit Settings"
    Then each field shows the value stored in dbo.SpcTemplate for the template

  @TC-SPC-REG-062 @testtype:e2e @known-defect:YWPD-38506
  Scenario: TC-SPC-REG-062 - Verify that changing "Yield drops from" recomputes the LCL and the failure occurrences
  The objective of this test case is to confirm that a new Rule9 value redraws the chart with the new limit and the failures the oracle counts for it.

    When the user changes "Yield drops from" to a value between the lowest and highest point and saves
    Then the chart's LCL equals the new value
    And "Failure Occurrences" equals the points below the new value by the oracle

  @TC-SPC-REG-063 @testtype:e2e
  Scenario Outline: TC-SPC-REG-063 - Verify that "Edit Settings" refuses "<field>" = "<value>"
  The objective of this test case is to confirm the negative inputs of the web dialog.

    When the user enters "<value>" in "<field>" and clicks "Save changes"
    Then the value is refused with a message (TODO(recon): text) and dbo.SpcTemplate is unchanged

    Examples:
      | field                       | value          |
      | Yield drops from            | -1             |
      | Yield drops from            | 101            |
      | Max Points To Draw          | 0              |
      | Max Points To Draw          | abc            |
      | Alert Recipient Email ID's  | not-an-address |

  @TC-SPC-REG-064 @testtype:e2e
  Scenario: TC-SPC-REG-064 - Verify that closing "Edit Settings" without saving changes nothing
  The objective of this test case is to confirm Cancel / close of the web dialog.

    When the user changes "Max Points To Draw" and closes the dialog without saving
    Then dbo.SpcTemplate and "Last Updated On" are unchanged and the template stays Live

  @TC-SPC-REG-065 @testtype:e2e @known-defect:YWPD-38506
  Scenario: TC-SPC-REG-065 - Verify that a saved settings change is recorded in SpcTemplate_Log
  The objective of this test case is to confirm the audit trail of a settings change.

    When the user changes "Max Points To Draw" and saves
    Then dbo.SpcTemplate_Log has a new row for the template with the change (TODO(recon): columns)
