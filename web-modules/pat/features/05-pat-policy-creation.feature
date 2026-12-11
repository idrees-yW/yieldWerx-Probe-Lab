@module:pat @suite:pat-regression
Feature: PAT Policy creation, copy and edit — Test Program and Device level, static and dynamic
  Quality & PAT > PAT > PAT Policies. Each base policy wraps exactly one base
  rule from 01, so Manual PAT (06) and automation (07) can attribute every
  PAT fail to one rule and one oracle. Policies are named
  PAT-REG-<FAC>-POL-<TYPE>-<LEVEL>; they are NOT deleted here.

  Known live behaviour (user-confirmed correct): a Dynamic policy stores
  RuleTypeID 1 in PAT_Policies — do not assert a distinct dynamic RuleTypeID.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "PAT Policies"

  @TC-PAT-REG-018 @YWPD-TC-11045 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-392 @depends-on:TC-PAT-REG-001 @depends-on:TC-PAT-REG-002
  Scenario Outline: TC-PAT-REG-018 - Verify that a <ruleType> PAT Policy is created at Test Program level for <facility>
  The objective of this test case is to confirm that "New Policy" at Test Program level lists only the rules matching the selection and saves a policy holding the chosen rule.

    When the user clicks "New Policy"
    And the user enters Policy Name "<policy>"
    And the user selects type "Test Program", Facility "<facility>", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    And the user selects Bin Type "Hard Bin" and Rule Type "<ruleType>"
    And the user leaves "On Policy Execution" at its default option
    Then the "PAT Rules" table lists "<rule>" and lists no rule of another facility or rule type
    When the user enables the rule "<rule>"
    And the user leaves "Enable Multi Site DPAT Functionality" unchecked
    And the user clicks "Save"
    Then the policy "<policy>" appears in the Policies grid
    And PAT_Policies holds one active row for "<policy>" with Facility "<facility>", Test Program "PREBAKE", Multi Site off and exactly the rule "<rule>"

    Examples:
      | policy                         | ruleType | facility       | rule                     |
      | PAT-REG-CX-POL-STATIC-TP       | Static   | CUSTOMER X     | PAT-REG-CX-STATIC-TP     |
      | PAT-REG-CX-POL-DYNAMIC-TP      | Dynamic  | CUSTOMER X     | PAT-REG-CX-DYNAMIC-TP    |
      | PAT-REG-CXNDM-POL-STATIC-TP    | Static   | CUSTOMER X NDM | PAT-REG-CXNDM-STATIC-TP  |
      | PAT-REG-CXNDM-POL-DYNAMIC-TP   | Dynamic  | CUSTOMER X NDM | PAT-REG-CXNDM-DYNAMIC-TP |

  @TC-PAT-REG-019 @YWPD-TC-11046 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-393 @depends-on:TC-PAT-REG-001 @depends-on:TC-PAT-REG-002
  Scenario Outline: TC-PAT-REG-019 - Verify that a <ruleType> PAT Policy is created at Device level for <facility>
  The objective of this test case is to confirm that a Device level policy lists the device-level rules for Device 4670 and saves with the chosen rule.

    When the user clicks "New Policy"
    And the user enters Policy Name "<policy>"
    And the user selects type "Device", Facility "<facility>", Work Center "WAFER SORT" and Device "4670"
    And the user selects Bin Type "Hard Bin" and Rule Type "<ruleType>"
    Then the "PAT Rules" table lists "<rule>"
    When the user enables the rule "<rule>"
    And the user leaves "Enable Multi Site DPAT Functionality" unchecked
    And the user clicks "Save"
    Then the policy "<policy>" appears in the Policies grid
    And PAT_Policies holds one active row for "<policy>" at Device level for Device "4670" with exactly the rule "<rule>"

    Examples:
      | policy                         | ruleType | facility       | rule                      |
      | PAT-REG-CX-POL-STATIC-DEV      | Static   | CUSTOMER X     | PAT-REG-CX-STATIC-DEV     |
      | PAT-REG-CX-POL-DYNAMIC-DEV     | Dynamic  | CUSTOMER X     | PAT-REG-CX-DYNAMIC-DEV    |
      | PAT-REG-CXNDM-POL-STATIC-DEV   | Static   | CUSTOMER X NDM | PAT-REG-CXNDM-STATIC-DEV  |
      | PAT-REG-CXNDM-POL-DYNAMIC-DEV  | Dynamic  | CUSTOMER X NDM | PAT-REG-CXNDM-DYNAMIC-DEV |

  @TC-PAT-REG-020 @YWPD-TC-11047 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8785 @independent
  Scenario: TC-PAT-REG-020 - Verify that a PAT Policy with a blank Policy Name is not saved
  The objective of this test case is to confirm that Save with an empty Policy Name highlights the field and stores nothing.

    Given the count of PAT_Policies rows is recorded
    When the user clicks "New Policy", leaves Policy Name blank and clicks "Save"
    Then the Policy Name field is highlighted with a red border
    And the count of PAT_Policies rows is unchanged

  @TC-PAT-REG-021 @YWPD-TC-11048 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-394 @depends-on:TC-PAT-REG-018 @depends-on:TC-PAT-REG-002
  Scenario: TC-PAT-REG-021 - Verify that copying a PAT Policy saves a new policy with changed rules and Multi Site, leaving the original unchanged
  The objective of this test case is to confirm that "Copy" opens Create Policy pre-filled and saves an independent policy.

    Given the PAT_Policies row for "PAT-REG-CX-POL-STATIC-TP" is recorded
    When the user clicks "Copy" on the policy "PAT-REG-CX-POL-STATIC-TP"
    Then the Create Policy window opens with Facility "CUSTOMER X", Test Program "PREBAKE" and rule "PAT-REG-CX-STATIC-TP" enabled
    When the user changes Policy Name to "PAT-REG-CX-POL-COPY"
    And the user selects Bin Type "Hard Bin" and Rule Type "Dynamic"
    And the user enables the rule "PAT-REG-CX-DYNAMIC-TP"
    And the user selects a different "On Policy Execution" option
    And the user checks "Enable One-Time DPAT Limit Calculation" and "Enable Multi Site DPAT Functionality" and enters "Number of Dies to Recalculate Limits" "100"
    And the user clicks "Save"
    Then the policy "PAT-REG-CX-POL-COPY" appears in the Policies grid
    And PAT_Policies holds an active row for "PAT-REG-CX-POL-COPY" with One-Time DPAT on, 100 dies, Multi Site on and exactly the rule "PAT-REG-CX-DYNAMIC-TP"
    And the PAT_Policies row for "PAT-REG-CX-POL-STATIC-TP" equals the recorded row

  @TC-PAT-REG-022 @YWPD-TC-11049 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-395 @depends-on:TC-PAT-REG-021
  Scenario: TC-PAT-REG-022 - Verify that editing a PAT Policy stores the changed Multi Site setting in the same policy
  The objective of this test case is to confirm that "Edit" saves the changes into the same policy. The Dynamic Rule copy from TC-PAT-REG-021 holds the only Test Program level Hard Bin dynamic rule, so the edit changes the Multi Site setting and keeps that rule; TC-PAT-REG-036 then automates this policy with Multi Site off.

    When the user clicks "Edit" on the policy "PAT-REG-CX-POL-COPY"
    And the user unchecks "Enable Multi Site DPAT Functionality"
    And the user clicks "Save"
    Then the policy "PAT-REG-CX-POL-COPY" appears once in the Policies grid
    And PAT_Policies for "PAT-REG-CX-POL-COPY" holds Multi Site off, One-Time DPAT on and exactly the rule "PAT-REG-CX-DYNAMIC-TP"

  # Traceability: AIO id pending (new 2026-11-18; push with /sync-cases)
  @TC-PAT-REG-053 @YWPD-TC-12063 @testtype:e2e @automated @release:4.2.27.22022 @automated-by:Muhammad-Idrees @covers:YWPD-TC-392 @depends-on:TC-PAT-REG-008 @depends-on:TC-PAT-REG-010
  Scenario: TC-PAT-REG-053 - Verify that a Static PAT Policy on Soft Bin is created holding the edited static rule PAT-REG-CX-STATIC-TP-COPY
  The objective of this test case is to provide the policy that TC-PAT-REG-027 and TC-PAT-REG-029 run, now that PAT-REG-CX-POL-COPY is a Dynamic Rule policy: Create Policy lists only rules of the selected Bin Type, so a soft-bin static rule needs its own Static Rule, Soft Bin policy. It also keeps PAT-REG-CX-STATIC-TP-COPY in use for the TC-PAT-REG-048 delete guard.

    When the user clicks "New Policy"
    And the user enters Policy Name "PAT-REG-CX-POL-STATIC-COPY"
    And the user selects type "Test Program", Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    And the user selects Bin Type "Soft Bin" and Rule Type "Static"
    And the user leaves "On Policy Execution" at its default option
    Then the "PAT Rules" table lists "PAT-REG-CX-STATIC-TP-COPY" and lists no rule of another facility or rule type
    When the user enables the rule "PAT-REG-CX-STATIC-TP-COPY"
    And the user leaves "Enable Multi Site DPAT Functionality" unchecked
    And the user clicks "Save"
    Then the policy "PAT-REG-CX-POL-STATIC-COPY" appears in the Policies grid
    And PAT_Policies holds one active row for "PAT-REG-CX-POL-STATIC-COPY" with Facility "CUSTOMER X", Test Program "PREBAKE", Multi Site off and exactly the rule "PAT-REG-CX-STATIC-TP-COPY"

  @TC-PAT-REG-023 @YWPD-TC-11050 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-5045,YWPD-TC-5053,YWPD-TC-5054 @depends-on:TC-PAT-REG-007
  Scenario Outline: TC-PAT-REG-023 - Verify that the multi-rule NULL fixture policy <policy> is created with its rules in order
  The objective of this test case is to create the policies the multi-rule automation scenario runs: the valid-parameter rule plus one NULL-parameter rule (YWPD-TC-5053) or two consecutive NULL-parameter rules (YWPD-TC-5054's ordering). The valid-parameter rule in a multi-rule policy also carries YWPD-TC-5045.

    When the user creates a Test Program level <ruleType> policy "<policy>" on Facility "CUSTOMER X" Test Program "PREBAKE" with the rules "<rules>" in this order
    Then the policy "<policy>" appears in the Policies grid
    And PAT_Policies holds an active row for "<policy>" with exactly the rules "<rules>"

    Examples:
      | policy                         | ruleType | rules                                                                          |
      | PAT-REG-CX-NULL-POL-PASSDIE    | Dynamic  | PAT-REG-CX-VALID-T1, PAT-REG-CX-NULL-A-PASSDIE, PAT-REG-CX-NULL-B-PASSDIE      |
      | PAT-REG-CX-NULL-POL-FAILDIE    | Dynamic  | PAT-REG-CX-VALID-T1, PAT-REG-CX-NULL-A-FAILDIE                                 |
