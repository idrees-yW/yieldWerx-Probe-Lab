@module:pat @suite:pat-regression
Feature: PAT Rule copy and edit
  Copies are taken from the base rules (01) and every edit is made on a COPY,
  never on the base rules, so the policies built in 05 keep stable limits.
  The copies exercise the options the base rules leave at default: Validate
  PAT Limits Against "Custom Limit", Bin Type "Soft Bin", PAT Limit to Apply
  "Lower PAT Limit"/"Upper PAT Limit", "After Every Days", and a different
  PAT Distribution. The copies are deleted in 09-pat-teardown.

  Seed oracle as in 01: median +/- K x IQR/1.35 over PF_Flag='P' T1 dies of
  the selected lots; K is typed before "Calculate Seed".

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "PAT Rules"

  @TC-PAT-REG-008 @YWPD-TC-11035 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-387 @depends-on:TC-PAT-REG-001
  Scenario: TC-PAT-REG-008 - Verify that copying a Static PAT rule saves a new rule with the changed options and leaves the original unchanged
  The objective of this test case is to confirm that "Copy" opens Create PAT Rule pre-filled from the source rule and saves an independent new rule.

    Given the PAT_RulesDetails row for "PAT-REG-CX-STATIC-TP" is recorded
    When the user clicks "Copy" on the rule "PAT-REG-CX-STATIC-TP"
    Then the Create PAT Rule window opens pre-filled with Facility "CUSTOMER X", Parameter "800.1 Contact_Test tdat_clk 49" and Value of K "3"
    When the user changes Name to "PAT-REG-CX-STATIC-TP-COPY" and Description to "copy of static TP"
    And the user checks "Validate PAT Limits Against", selects "Custom Limit" and enters Lo Custom "-10" and Hi Custom "10"
    And the user selects Bin Type "Soft Bin"
    And on the "Static Limits" tab the user enters "Value of K" "4", clicks "Calculate Seed", selects lot "73631" and clicks "Calculate"
    Then "Low Seed Limit" and "High Seed Limit" equal the oracle seed for T1 over lot 73631 with K 4 within 1e-6
    When the user selects "After Every Days" with value "7" for "Re-Calculate Static Limits After"
    And the user selects "PAT Limit to Apply" "Lower PAT Limit"
    And on the "Email Notification" tab the user unchecks "Owner of PAT rule"
    And the user clicks "Save"
    Then the rule "PAT-REG-CX-STATIC-TP-COPY" appears in the PAT Rules grid with PAT Limit to Apply "Lower PAT Limit"
    And PAT_RulesDetails holds an active row for "PAT-REG-CX-STATIC-TP-COPY" with Custom Limit -10/10, Bin Type Soft, K 4 and the oracle seed for lot 73631
    And the PAT_RulesDetails row for "PAT-REG-CX-STATIC-TP" equals the recorded row

  @TC-PAT-REG-009 @YWPD-TC-11036 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-388 @depends-on:TC-PAT-REG-002
  Scenario: TC-PAT-REG-009 - Verify that copying a Dynamic PAT rule saves a new rule with a changed distribution and limit side
  The objective of this test case is to confirm that a Dynamic rule copy can change the level, PAT Distribution, K and PAT Limit to Apply and saves as an independent new rule.

    Given the PAT_RulesDetails row for "PAT-REG-CX-DYNAMIC-TP" is recorded
    When the user clicks "Copy" on the rule "PAT-REG-CX-DYNAMIC-TP"
    And the user changes Name to "PAT-REG-CX-DYNAMIC-TP-COPY"
    And the user checks "Apply PAT Rule to Device level"
    And the user checks "Validate PAT Limits Against", selects "Custom Limit" and enters Lo Custom "-10" and Hi Custom "10"
    And on the "Dynamic Limits" tab the user selects PAT Distribution "Default", enters "Value of K" "4" and selects "PAT Limit to Apply" "Upper PAT Limit"
    And the user changes For Upper PAT Limit Bin Flag to "Fail"
    And the user clicks "Save"
    Then the rule "PAT-REG-CX-DYNAMIC-TP-COPY" appears in the PAT Rules grid with PAT Limit to Apply "Upper PAT Limit"
    And PAT_RulesDetails holds an active row for "PAT-REG-CX-DYNAMIC-TP-COPY" with device-level flag checked, distribution Default, Custom Limit -10/10 validation and K 4
    And the PAT_RulesDetails row for "PAT-REG-CX-DYNAMIC-TP" equals the recorded row

  @TC-PAT-REG-010 @YWPD-TC-11037 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-389 @depends-on:TC-PAT-REG-008
  Scenario: TC-PAT-REG-010 - Verify that editing a Static PAT rule saves the new K and recalculated seed limits
  The objective of this test case is to confirm that "Edit" on a static rule saves the new name, K, seed limits and limit side, and that the grid and PAT_RulesDetails show the new values.

    When the user clicks "Edit" on the rule "PAT-REG-CX-STATIC-TP-COPY"
    And the user changes Description to "edited static copy"
    And on the "Static Limits" tab the user enters "Value of K" "2", clicks "Calculate Seed", selects lots "73631" and "73632" and clicks "Calculate"
    Then "Low Seed Limit" and "High Seed Limit" equal the oracle seed for T1 over lots 73631 and 73632 with K 2 within 1e-6
    When the user selects "PAT Limit to Apply" "Both (Lower & Upper) PAT Limits"
    And the user changes For Lower PAT Limit Bin Flag to "Fail"
    And in "PAT Bin Details" the user enters the required For Upper PAT Limit Hard Bin "62" "PAT_HIGH" Soft Bin "62" "PAT_HIGH" with Bin Flag "Fail"
    And the user clicks "Save"
    Then the rule "PAT-REG-CX-STATIC-TP-COPY" shows PAT Limit to Apply "Both (Lower & Upper) PAT Limits" in the PAT Rules grid
    And PAT_RulesDetails for "PAT-REG-CX-STATIC-TP-COPY" stores K 2, Description "edited static copy" and the K-2 oracle seed limits
    And the newest active PAT_RulesWithLimits row for "PAT-REG-CX-STATIC-TP-COPY" carries the K-2 oracle seed limits

  @TC-PAT-REG-011 @YWPD-TC-11038 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-390 @depends-on:TC-PAT-REG-009
  Scenario: TC-PAT-REG-011 - Verify that editing a Dynamic PAT rule saves the new distribution, K and bin flag
  The objective of this test case is to confirm that "Edit" on a dynamic rule saves the changed PAT Distribution, K, bin flag and owner settings.

    When the user clicks "Edit" on the rule "PAT-REG-CX-DYNAMIC-TP-COPY"
    And the user changes Description to "edited dynamic copy"
    And on the "Dynamic Limits" tab the user selects PAT Distribution "Default" and enters "Value of K" "6"
    And the user changes For Upper PAT Limit Bin Flag to "Fail"
    And on the "Email Notification" tab the user checks "Owner of PAT rule" and enters the current user's name in "Name" and e-mail in "E-mail"
    And the user clicks "Save"
    Then the rule "PAT-REG-CX-DYNAMIC-TP-COPY" appears in the PAT Rules grid
    And PAT_RulesDetails for "PAT-REG-CX-DYNAMIC-TP-COPY" stores distribution Default, K 6, Upper Bin Flag Fail and the current user's e-mail as owner
