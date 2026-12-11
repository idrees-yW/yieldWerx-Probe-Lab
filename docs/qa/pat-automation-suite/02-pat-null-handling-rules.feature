@module:pat @suite:pat-regression
Feature: PAT rules on NULL-reading parameters — multi-rule policy fixtures
  Builds the rules for the multi-rule policies of YWPD-TC-5053 (one NULL
  parameter among valid ones) and YWPD-TC-5054 (two consecutive NULL
  parameters): one valid-reading rule plus rules on PREBAKE parameters that
  read NULL on some dies. The automated run in 07 then shows that the
  valid parameter's die results stay equal to the oracle when NULL-reading
  rules sit in the same policy.

  On this build every rule carries "If NULL value is found", whose default
  "Fail the Wafer" stops the wafer and generates no P wafer. The NULL rules
  here are therefore saved with "Pass the Die" or "Fail the Die" and a
  "For NULL Bin", so the automated run produces P wafers. The NULL handling
  options themselves are not under test in this suite.

  OPEN DATA QUESTION: the fixtures need CUSTOMER X PREBAKE parameters that
  have NULL readings on some dies (NULL-PARAM-A-TBD, NULL-PARAM-B-TBD). None
  has been confirmed on this build; recon must name them before scripting.
  "800.1 Contact_Test tdat_clk 49" (T1) is the valid-reading parameter.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "PAT Rules"

  @TC-PAT-REG-007 @YWPD-TC-11034 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-5053,YWPD-TC-5054 @independent
  Scenario Outline: TC-PAT-REG-007 - Verify that the NULL fixture rule <rule> is created with "<nullOption>"
  The objective of this test case is to create the rules the multi-rule NULL policies use, each stored with the chosen NULL option and NULL Bin.

    When the user creates a <ruleType> PAT rule "<rule>" at Test Program level on Facility "CUSTOMER X" Parameter "<parameter>" with K "3" and PAT bins 61 and 62
    And the user selects "<nullOption>" in "If NULL value is found" with NULL Bin "<nullBin>"
    And the user clicks "Save"
    Then the rule "<rule>" appears in the PAT Rules grid
    And PAT_RulesDetails stores NULL handling "<nullOption>" and NULL Bin "<nullBin>" for "<rule>"

    Examples:
      | rule                        | ruleType | parameter                      | nullOption     | nullBin               |
      | PAT-REG-CX-VALID-T1         | Dynamic  | 800.1 Contact_Test tdat_clk 49 | Fail the Wafer | none                  |
      | PAT-REG-CX-NULL-A-PASSDIE   | Dynamic  | NULL-PARAM-A-TBD               | Pass the Die   | 63 PAT_NULL Pass      |
      | PAT-REG-CX-NULL-B-PASSDIE   | Dynamic  | NULL-PARAM-B-TBD               | Pass the Die   | 63 PAT_NULL Pass      |
      | PAT-REG-CX-NULL-A-FAILDIE   | Dynamic  | NULL-PARAM-A-TBD               | Fail the Die   | 64 PAT_NULL_FAIL Fail |
