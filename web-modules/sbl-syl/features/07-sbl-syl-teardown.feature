@module:sbl-syl @suite:sbl-syl-regression
Feature: SBL/SYL teardown — delete the suite's rules
  Runs last and returns the environment to the clean slate the next run
  expects. Only SBLSYL-REG-* rules are deleted; the environment's other rules
  are never touched. The real-time wafer (lot 73631 wafer 61) is removed by
  the established web-wafer cleanup, not by this suite.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Rules"
    And the "SBL/SYL Rules" window is opened

  # Known defect YWPD-7683 (To Do): deleting a rule leaves its SBL/SYL templates active and listed (re-confirmed 2026-11-27 on 4.2.27.22023).
  @TC-SBLSYL-REG-028 @YWPD-TC-12062 @known-defect:YWPD-7683 @testtype:e2e @covers:YWPD-TC-2549 @depends-on:TC-SBLSYL-REG-013 @depends-on:TC-SBLSYL-REG-014 @depends-on:TC-SBLSYL-REG-025 @depends-on:TC-SBLSYL-REG-027 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-028 - Verify that deleting an SBL/SYL Rule removes it from the SBL/SYL Rules window with a success message
  The objective of this test case is to confirm the "Delete" button's success message and that the rule no longer appears, for every suite rule.
  TODO(spec): whether Delete asks for confirmation first, and whether dbo.SBYL_Rules keeps a soft-deleted row (IsActive = 0) or removes it.

    When for each SBLSYL-REG-* rule the user clicks the "Delete" button in the "Delete" column
    Then the message "Success! Rule has been Deleted" is displayed
    And the rule no longer appears in the "SBL/SYL Rules" window
    And dbo.SBYL_Rules holds no active row for any SBLSYL-REG-* rule
    And the "Realtime SBL/SYL Templates" window, searched for Devices "4670" and "MP6908GJ", lists no SBLSYL-REG-* template
