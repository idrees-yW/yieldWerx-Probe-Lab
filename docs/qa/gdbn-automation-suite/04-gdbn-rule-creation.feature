Feature: GDBN / GDBN-Z Rules — create, validate, edit
  Consolidated regression for "GDBN / GDBN-Z > GDBN / GDBN-Z Rules". Every
  rule is built on the CUSTOMER X data that exists on build 4.2.27.22021
  (the source cases' "WEB SMALL DATASET" / "SDS 1 WAFER NEW" do not exist).
  The rule values are the ones proven to work live:

    Filter            "Gross(3x3)" (environment filter ID 1)
    Select Bins       Bin(s) to Pass: All Pass Bins (the source pass bin is hard bin 0)
    Thresholds        Initial SFM Gross 0.3, Initial SFM Repeater 0.7
    GDBN Bin Details  Hard Bin 111, Soft Bin 112, Bin Flag "Fail"
    GDBN-Z            enabled, GDBN-Z Threshold 0.5, Minimum Wafer to Run GDBN-Z = the number of
                      source wafers in the smallest lot of the rule's scope (not a fixed number;
                      10 today: lots of 11 and 10). The app counts it per lot: with the scope total (20)
                      automation made 20 G and no Z wafers (2026-11-24)
    GDBNZ Bin Details Hard Bin 113, Soft Bin 114, Bin Flag "Fail"

  A GDBN-Z bin must exist in the Default Bin Map; the app looks the bin up
  asynchronously, so the step "the GDBN-Z bin lookup has completed" waits on
  that lookup before Save. GDBN and GDBN-Z use different bins (QA owner, 2026-11-24).

  Rules created here are consumed by 05 (policies) and later files and are
  deleted only in 16-gdbn-teardown, after their policies.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-009 @YWPD-TC-11088 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-434,YWPD-TC-8765,YWPD-TC-8768 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-009 - Verify that a Test Program level GDBN / GDBN-Z Rule is saved with every entered value
    "Apply GDBN Rule to Device Level" stays unchecked, so the rule is bound
    to Test Program PREBAKE. Every value entered must be stored exactly in
    GDBN_Rules. The pass bin of the source wafers (CUSTOMER X / 4670 / PREBAKE
    lots 73631, 73632) is hard bin 0: every PF_Flag 'P' die is bin 0 and bin 1
    is a fail bin (2026-11-17, prebake_001). "Specific Bin/s" refuses 0 ("Bin
    values must be positive integers (1 or greater)."), so bin 0 is selected
    through Bin Selection "Bin(s) to Pass" with the predefined source "All Pass
    Bins".
    Build 4.2.27.22021 has no Version / Modified By / Modified Date columns and
    no version prompt (YWPD-TC-8764 to 8768); that behaviour will be automated
    on the build where it is tested.

    When the user creates a GDBN / GDBN-Z Rule with:
      | field                               | value                 |
      | Name                                | GDBN-REG-Rule-TP      |
      | Facility                            | CUSTOMER X            |
      | Work Center                         | WAFER SORT            |
      | Device                              | 4670                  |
      | Test Program                        | PREBAKE               |
      | Bin Type                            | Hard Bin              |
      | Apply GDBN Rule to Device Level     | unchecked             |
      | Filter option                       | Gross                 |
      | Gross filter                        | Gross(3x3)            |
      | Select Bins                         | Bin(s) to Pass: All Pass Bins |
      | Initial SFM Gross Filtering Threshold    | 0.3              |
      | Initial SFM Repeater Filtering Threshold | 0.7              |
      | GDBN Bin Details                    | HB 111 / SB 112 / Fail |
      | Enable GDBN-Z                       | checked               |
      | GDBN-Z Threshold                    | 0.5                   |
      | GDBN-Z trigger                      | Minimum Wafer to Run GDBN-Z: source wafers |
      | GDBNZ Bin Details                   | HB 113 / SB 114 / Fail |
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule "GDBN-REG-Rule-TP" appears in the GDBN / GDBN-Z Rules list
    And GDBN_Rules has exactly one active row named "GDBN-REG-Rule-TP" storing every value in the table above with the device-level flag off

  @TC-GDBN-REG-010 @YWPD-TC-11089 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-436 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-010 - Verify that a Device level GDBN / GDBN-Z Rule is saved with the device-level flag on
    Same values as TC-GDBN-REG-009, but "Apply GDBN Rule to Device Level" on
    the GDBN tab is checked. The stored row must carry the device-level flag
    on and no Test Program binding.

    When the user creates a GDBN / GDBN-Z Rule like "GDBN-REG-Rule-TP" named "GDBN-REG-Rule-DL" with "Apply GDBN Rule to Device Level" checked
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule "GDBN-REG-Rule-DL" appears in the GDBN / GDBN-Z Rules list
    And GDBN_Rules has exactly one active row named "GDBN-REG-Rule-DL" with the device-level flag on and Device "4670"

  @TC-GDBN-REG-011 @YWPD-TC-11090 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-434,YWPD-TC-438 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-003
  Scenario Outline: TC-GDBN-REG-011 - Verify that a rule using the "<option>" filter option stores its filter selection
    The filter option is a three-way radio (Gross, Repeater, Gross+Repeater).
    TC-GDBN-REG-009 covers Gross; this covers the other two, using the
    suite's own filters, so the delete-associated-filter case in 15 has a
    real association to refuse.

    When the user creates a GDBN / GDBN-Z Rule like "GDBN-REG-Rule-TP" named "<name>" with filter option "<option>" using "<filters>"
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule "<name>" appears in the GDBN / GDBN-Z Rules list
    And GDBN_Rules has exactly one active row named "<name>" with filter option "<option>" referencing "<filters>"

    Examples:
      | name                        | option          | filters                                           |
      | GDBN-REG-Rule-Repeater      | Repeater        | GDBN-REG-Filter-Repeater(3 * 3)                               |
      | GDBN-REG-Rule-GrossRepeater | Gross+Repeater  | GDBN-REG-Filter-Gross(3 * 3), GDBN-REG-Filter-Repeater(3 * 3) |

  @TC-GDBN-REG-012 @YWPD-TC-11091 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6641 @confirm @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-012 - Verify that a rule saved with Specific Bin/s shows the same bin configuration when reopened
    The rule is saved with Bin Selection "Bin(s) to Pass" and "Specific Bin/s
    (optional) :" = "2, 4 to 6". On 4.2.27.22021 the text is stored as typed
    (GDBN_Rules.PassBins) and shown again unchanged when the rule is
    reopened. This rule is executed by TC-GDBN-REG-026.
    Build 4.2.27.22021 has no "Bins to Skip" / "Bins to Detect" (YWPD-21271);
    that behaviour will be automated on the build where YWPD-21271 has been tested.

    When the user creates a GDBN / GDBN-Z Rule like "GDBN-REG-Rule-TP" named "GDBN-REG-Rule-SkipDetect" with Select Bins "Pass Bins: 2, 4 to 6"
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule "GDBN-REG-Rule-SkipDetect" appears in the GDBN / GDBN-Z Rules list
    And GDBN_Rules has exactly one active row named "GDBN-REG-Rule-SkipDetect" with Pass Bins "2, 4 to 6"
    When the user clicks "Edit" for the rule "GDBN-REG-Rule-SkipDetect" and opens the "GDBN" tab
    Then "Specific Bin/s (optional) :" is ticked and its input shows "2, 4 to 6"
    When the user closes the rule window without saving
    Then GDBN_Rules has exactly one active row named "GDBN-REG-Rule-SkipDetect" with Pass Bins "2, 4 to 6"

  @TC-GDBN-REG-013 @YWPD-TC-11092 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @new-case @functional-on:4.2.27.22022 @independent
  Scenario Outline: TC-GDBN-REG-013 - Verify that the <section> "<field>" accepts at most 3 digits
    The Hard Bin Number and Soft Bin Number of the GDBN and GDBNZ Bin Details
    accept at most 3 digits: typing "3000" leaves "300" (QA owner, 2026-11-17:
    correct behaviour). Every bin 0 to 2047 is in the bin map (BinsColorMap),
    so a bin outside the map cannot be entered here; the earlier "bin not in
    the Default Bin Map" premise was replaced. Nothing is saved.

    Given the user opens a new GDBN / GDBN-Z Rule for Facility "CUSTOMER X" Work Center "WAFER SORT" Device "4670" Test Program "PREBAKE" Bin Type "Hard Bin"
    When the user types "3000" into the "<field>" field of "<section>"
    Then the "<field>" field of "<section>" shows "300"

    Examples:
      | section           | field           |
      | GDBN Bin Details  | Hard Bin Number |
      | GDBN Bin Details  | Soft Bin Number |
      | GDBNZ Bin Details | Hard Bin Number |
      | GDBNZ Bin Details | Soft Bin Number |

  @TC-GDBN-REG-014 @YWPD-TC-11093 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-438,YWPD-TC-8764,YWPD-TC-8765 @confirm @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-011
  Scenario: TC-GDBN-REG-014 - Verify that editing a GDBN / GDBN-Z Rule saves the edited values in place
    The edit changes the Repeater threshold 0.7 -> 0.6, the GDBN-Z
    threshold 0.5 -> 0.4 and Minimum Wafer to Run GDBN-Z (source-wafer count) -> 2, and the
    Match Ratio Optimization Selection to its second option ("User MR
    Target"), which makes "Match Ratio Target" required; it is set to 0.7.
    On 4.2.27.22021 Save stores the edit directly in the same GDBN_Rules row.
    The rule edited is "GDBN-REG-Rule-Repeater", so the TP rule used by
    Manual GDBN and automation keeps its proven values.
    Build 4.2.27.22021 has no Version / Modified By / Modified Date columns and
    no version prompt (YWPD-TC-8764 to 8768); that behaviour will be automated
    on the build where it is tested.

    When the user clicks "Edit" for the rule "GDBN-REG-Rule-Repeater"
    And the user changes the rule description to "edited by GDBN regression"
    And the user changes "Initial SFM Repeater Filtering Threshold" to "0.6"
    And the user selects the second option of "Match Ratio Optimization Selection"
    And the user changes "Match Ratio Target" to "0.7"
    And the user changes "GDBN-Z Threshold" to "0.4"
    And the user changes "Minimum Wafer to Run GDBN-Z" to "2"
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule "GDBN-REG-Rule-Repeater" appears in the GDBN / GDBN-Z Rules list
    And the active GDBN_Rules row named "GDBN-REG-Rule-Repeater" stores Match Ratio Optimization Selection "User MR Target" and Match Ratio Target 0.7
    And the active GDBN_Rules row named "GDBN-REG-Rule-Repeater" stores Repeater threshold 0.6, GDBN-Z threshold 0.4, minimum wafers 2 and description "edited by GDBN regression"
    And GDBN_Rules has exactly one active row named "GDBN-REG-Rule-Repeater"
