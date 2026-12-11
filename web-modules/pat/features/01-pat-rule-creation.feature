@module:pat @suite:pat-regression
Feature: PAT Rule creation — Static and Dynamic, Test Program and Device level
  Quality & PAT > PAT > PAT Rules. Builds the four rule shapes every later
  feature depends on (Static/Dynamic x Test Program/Device level) for both
  facilities, plus the Create PAT Rule form's own validation and gating.

  Data (live, build 4.2.27.22021): Facility "CUSTOMER X" and "CUSTOMER X NDM",
  Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", lots 73631
  and 73632. Parameter "800.1 Contact_Test tdat_clk 49" (die column T1 in
  prebake_001) is used because it is on one scale on every PREBAKE wafer; the
  scaled mA/ns parameters store wafer 1 about 1000x larger and would make the
  oracle meaningless. The older case data names ("WEB SMALL DATASET",
  "SDS 1 WAFER NEW") do not exist on this build.

  Every fixture is named PAT-REG-<FAC>-* (FAC = CX or CXNDM) so the suite's
  own globalSetup can delete only its own leftovers. These rules are NOT
  deleted here; 09-pat-teardown owns deletion.

  Independent oracle for seed limits: Robust Mean +/- K x Robust Sigma over the
  PF_Flag='P' dies of T1 in the selected lots, where Robust Mean = median and
  Robust Sigma = IQR / 1.35 with quartiles at position (n+1)p. K is typed
  BEFORE "Calculate Seed" (the seed is computed with the K in the box at that
  moment — user-confirmed correct behaviour).

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "PAT Rules"

  @TC-PAT-REG-001 @YWPD-TC-11028 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-339,YWPD-TC-351,YWPD-TC-4130 @independent
  Scenario Outline: TC-PAT-REG-001 - Verify that a Static PAT rule is created at <level> level for <facility> with seed limits equal to the robust oracle
  The objective of this test case is to confirm that "New Static PAT" saves a rule whose Low/High Seed Limit, computed by "Calculate Seed" over lots 73631 and 73632, equal median +/- K x IQR/1.35 of the pass dies, and that the rule appears in the PAT Rules grid and in PAT_RulesDetails.

    When the user clicks "New Static PAT"
    And on the "General" tab the user enters Name "<rule>" and Description "PAT regression static <level> rule"
    And on the "Parameter" tab the user selects Facility "<facility>", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    And the user selects Parameter "800.1 Contact_Test tdat_clk 49"
    When the user sets "Apply PAT Rule to Device level" to "<deviceLevel>"
    And the user leaves "Validate PAT Limits Against" unchecked
    And the user selects Bin Type "Hard Bin"
    And on the "Static Limits" tab the user enters "Value of K" "3"
    And the user clicks "Calculate Seed", selects lots "73631" and "73632" and clicks "Calculate"
    Then "Low Seed Limit" and "High Seed Limit" equal the oracle seed for T1 over lots 73631 and 73632 with K 3 within 1e-6
    When the user selects "After Every Lots" with value "8" for "Re-Calculate Static Limits After"
    And the user selects "PAT Limit to Apply" "Both (Lower & Upper) PAT Limits"
    And in "PAT Bin Details" the user enters For Lower PAT Limit Hard Bin "61" "PAT_LOW" Soft Bin "61" "PAT_LOW" and For Upper PAT Limit Hard Bin "62" "PAT_HIGH" Soft Bin "62" "PAT_HIGH" with Bin Flag "Fail"
    And on the "Email Notification" tab the user checks "Owner of PAT rule" and enters the current user's name in "Name" and e-mail in "E-mail"
    And the user clicks "Save"
    Then the rule "<rule>" appears in the PAT Rules grid
    And PAT_RulesDetails holds one active row (IsActive = 1) for "<rule>" with Facility "<facility>", Test Program "PREBAKE", device-level flag "<deviceLevel>", K 3 and the oracle Low/High Seed Limits

    Examples:
      | rule                   | level        | facility       | deviceLevel |
      | PAT-REG-CX-STATIC-TP   | Test Program | CUSTOMER X     | unchecked   |
      | PAT-REG-CX-STATIC-DEV  | Device       | CUSTOMER X     | checked     |
      | PAT-REG-CXNDM-STATIC-TP  | Test Program | CUSTOMER X NDM | unchecked   |
      | PAT-REG-CXNDM-STATIC-DEV | Device       | CUSTOMER X NDM | checked     |

  @TC-PAT-REG-002 @YWPD-TC-11029 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-363,YWPD-TC-375,YWPD-TC-4131 @independent
  Scenario Outline: TC-PAT-REG-002 - Verify that a Dynamic PAT rule is created at <level> level for <facility>
  The objective of this test case is to confirm that "New Dynamic PAT" saves a rule with its PAT Distribution, PAT Limit to Apply, K, bin details and owner, and that the rule appears in the PAT Rules grid and in PAT_RulesDetails. Dynamic limits are computed per wafer at run time, so no limit is stored here.

    When the user clicks "New Dynamic PAT"
    And on the "General" tab the user enters Name "<rule>" and Description "PAT regression dynamic <level> rule"
    And on the "Parameter" tab the user selects Facility "<facility>", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    And the user selects Parameter "800.1 Contact_Test tdat_clk 49"
    When the user sets "Apply PAT Rule to Device level" to "<deviceLevel>"
    And the user leaves "Validate PAT Limits Against" unchecked
    And the user selects Bin Type "Hard Bin"
    And on the "Dynamic Limits" tab the user selects PAT Distribution "Default"
    And the user leaves "Apply Clustering" unchecked and the Lower/Upper Fence and Lower/Upper Trim at their defaults
    And the user enters "Value of K" "3"
    And the user selects "PAT Limit to Apply" "Both (Lower & Upper) PAT Limits"
    And in "PAT Bin Details" the user enters For Lower PAT Limit Hard Bin "61" "PAT_LOW" Soft Bin "61" "PAT_LOW" and For Upper PAT Limit Hard Bin "62" "PAT_HIGH" Soft Bin "62" "PAT_HIGH" with Bin Flag "Fail"
    And on the "Email Notification" tab the user checks "Owner of PAT rule" and enters the current user's name in "Name" and e-mail in "E-mail"
    And the user clicks "Save"
    Then the rule "<rule>" appears in the PAT Rules grid
    And PAT_RulesDetails holds one active row (IsActive = 1) for "<rule>" with Facility "<facility>", Test Program "PREBAKE", device-level flag "<deviceLevel>" and K 3

    Examples:
      | rule                      | level        | facility       | deviceLevel |
      | PAT-REG-CX-DYNAMIC-TP     | Test Program | CUSTOMER X     | unchecked   |
      | PAT-REG-CX-DYNAMIC-DEV    | Device       | CUSTOMER X     | checked     |
      | PAT-REG-CXNDM-DYNAMIC-TP  | Test Program | CUSTOMER X NDM | unchecked   |
      | PAT-REG-CXNDM-DYNAMIC-DEV | Device       | CUSTOMER X NDM | checked     |

  @TC-PAT-REG-003 @YWPD-TC-11030 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8784 @independent
  Scenario: TC-PAT-REG-003 - Verify that saving an empty Dynamic PAT rule shows every required-field message and creates nothing
  The objective of this test case is to confirm that Save on an untouched "New Dynamic PAT" form lists all ten required-field messages and does not create a rule.

    Given the count of PAT_RulesDetails rows is recorded
    When the user clicks "New Dynamic PAT"
    And without entering any field on any tab the user clicks "Save"
    Then the messages "Name is Required", "Facility is Required", "Work Center is Required", "Device is Required", "Test Program is Required" and "Parameter is Required" are displayed
    And the messages "Please enter failed Lower PAT Hard Bin number.", "Please enter failed Lower PAT Soft Bin number.", "Please enter failed Upper PAT Hard Bin number." and "Please enter failed Upper PAT Soft Bin number." are displayed
    And the count of PAT_RulesDetails rows is unchanged

  @TC-PAT-REG-004 @YWPD-TC-11031 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8789,YWPD-TC-387 @independent
  Scenario: TC-PAT-REG-004 - Verify that the "Validate PAT Limits Against" dropdown is disabled until its checkbox is checked
  The objective of this test case is to confirm that the dropdown next to "Validate PAT Limits Against" cannot be used until the checkbox is checked, and then offers Raw Data Spec Limit, Raw Data Control Limit and Custom Limit, with Lo Custom and Hi Custom only for Custom Limit.

    When the user clicks "New Dynamic PAT" and opens the "Parameter" tab
    Then the "Validate PAT Limits Against" dropdown is disabled
    When the user checks "Validate PAT Limits Against"
    Then the dropdown is enabled and offers "Raw Data Spec Limit", "Raw Data Control Limit" and "Custom Limit"
    When the user selects "Custom Limit"
    Then the "Lo Custom" and "Hi Custom" fields are enabled

  @TC-PAT-REG-005 @YWPD-TC-11032 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8790 @independent
  Scenario: TC-PAT-REG-005 - Verify that the owner Name and E-mail fields are disabled until "Owner of PAT rule" is checked
  The objective of this test case is to confirm that the Email Notification tab's Name and E-mail fields cannot be edited until "Owner of PAT rule" is checked.

    When the user clicks "New Dynamic PAT" and opens the "Email Notification" tab
    Then the "Name" and "E-mail" fields are disabled
    When the user checks "Owner of PAT rule"
    Then the "Name" and "E-mail" fields are enabled and accept text

  # K column — YWPD-11523, test on 4.2.27.23 (QA owner 2026-11-18: deferred on 4.2.27.22022; reinstate on 4.2.27.23)
  @TC-PAT-REG-006 @YWPD-TC-11033 @testtype:e2e @automated @automation-deferred @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-2828,YWPD-TC-2829 @depends-on:TC-PAT-REG-001 @depends-on:TC-PAT-REG-002
  Scenario: TC-PAT-REG-006 - Verify that the PAT Rules grid shows "Value of K" between "PAT Limit to Apply" and "Last Edit Date/Time" with each rule's K
  The objective of this test case is to confirm the column position and that every suite rule shows the K stored in PAT_RulesDetails for it.

    Then the PAT Rules grid column immediately after "PAT Limit to Apply" is "Value of K" and the column immediately after it is "Last Edit Date/Time"
    And for every PAT-REG-* rule the "Value of K" cell equals the K stored for that rule in PAT_RulesDetails
    And the rules "PAT-REG-CX-STATIC-TP" and "PAT-REG-CX-DYNAMIC-TP" both show Value of K "3"
