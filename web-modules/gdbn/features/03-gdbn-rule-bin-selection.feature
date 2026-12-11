Feature: GDBN / GDBN-Z Rule — improved bin selection input (YWPD-21271)
  Consolidated regression for the "Bins to Skip" / "Bins to Detect" input on
  the GDBN and GDBN-Z tabs of "Create GDBN / GDBN-Z Rule" (YWPD-21271:
  "Improved Bin Selection: Bins to Skip, Bins to Detect and Enhanced
  Options"). The 16 source cases all start from the same 9 opening steps of
  YWPD-TC-6613 / YWPD-TC-6606 (neither is in the Published GDBN set); those
  steps are folded into "the user opens a new GDBN / GDBN-Z Rule on the GDBN
  tab" so each scenario here is self-contained.

  These scenarios never click Save on a valid rule; the one that does
  (TC-GDBN-REG-008) expects the save to be refused, and asserts no
  GDBN_Rules row was written. The saved-and-redisplayed path and the
  execution path live in 04 (TC-GDBN-REG-012) and 06 (TC-GDBN-REG-026).

  Labels and messages are quoted from the source cases; the exact control
  that hosts "predefined bin sources" is open question Q5 in README.md, so
  the scenarios that depend on it carry @confirm.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens a new GDBN / GDBN-Z Rule for Facility "CUSTOMER X" Work Center "WAFER SORT" Device "4670" Test Program "PREBAKE" Bin Type "Hard Bin"
    And the user is on the "GDBN" tab

  @TC-GDBN-REG-006 @YWPD-TC-11085 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6638,YWPD-TC-6639,YWPD-TC-6640,YWPD-TC-6642,YWPD-TC-6643 @confirm @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-006 - Verify that the Specific Bin/s input of Bin(s) to Pass is enabled by its checkbox, accepts a comma list with "to" ranges and combines with the predefined bin sources
    The GDBN tab offers "Bin Selection (Consider the following bins as):
    Bin(s) to Pass / Bin(s) to Fail", the predefined bin sources (All Pass
    Bins, All Fail Bins, All Probe 1|M Fail Bins, All PAT Fail Bins) and one
    "Specific Bin/s (optional) :" input. The input is read-only until its
    checkbox is ticked and carries the hint "Enter bin with comma separated
    like 1,2,3". " 2, 4 to 6 ,5 , 6 " is accepted without a message, and two
    predefined sources can be ticked together without clearing it.
    Build 4.2.27.22021 has no "Bins to Skip" / "Bins to Detect" (YWPD-21271);
    that behaviour will be automated on the build where YWPD-21271 has been tested.

    Then the "Specific Bin/s (optional) :" input of "Bin(s) to Pass" is read-only and shows the hint "Enter bin with comma separated like 1,2,3"
    When the user ticks "Specific Bin/s (optional) :"
    Then the "Specific Bin/s (optional) :" input of "Bin(s) to Pass" is editable
    When the user types " 2, 4 to 6 ,5 , 6 " into the Specific Bin(s) input of "Bin(s) to Pass"
    Then no validation error is shown
    When the user ticks the predefined bin sources "All Fail Bins" and "All Pass Bins" together
    Then both predefined bin sources "All Fail Bins" and "All Pass Bins" are ticked
    And the Specific Bin(s) input of "Bin(s) to Pass" still contains " 2, 4 to 6 ,5 , 6 "

  @TC-GDBN-REG-007 @YWPD-TC-11086 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6644,YWPD-TC-6653,YWPD-TC-6654,YWPD-TC-6655,YWPD-TC-6656 @functional-on:4.2.27.22022 @independent
  Scenario Outline: TC-GDBN-REG-007 - Verify that the invalid bin input "<input>" shows "<message>" and the rule cannot be saved
    Each row is one invalid class observed on 4.2.27.22021: non-integer,
    negative, malformed list, malformed range, descending range. The message
    is shown when the input loses focus. After it, Save must be refused, so
    GDBN_Rules gains no row named "GDBN-REG-Rule-Invalid".
    Build 4.2.27.22021 has no "Bins to Skip" / "Bins to Detect" (YWPD-21271);
    that behaviour will be automated on the build where YWPD-21271 has been tested.

    When the user enters rule name "GDBN-REG-Rule-Invalid" on the "General" tab
    And the user ticks "Specific Bin/s (optional) :"
    And the user types "<input>" into the Specific Bin(s) input of "Bin(s) to Pass"
    Then the validation message "<message>" is shown
    When the user clicks "Save" on the Create GDBN / GDBN-Z Rule window
    Then the rule is not saved and the Create GDBN / GDBN-Z Rule window stays open
    And GDBN_Rules has no row named "GDBN-REG-Rule-Invalid"

    Examples:
      | input     | message                                                  |
      | 3a        | Invalid format. Use commas for lists and 'to' for ranges. |
      | -5        | Bin values must be positive integers (1 or greater).     |
      | 2,,4      | Invalid format. Use commas for lists and 'to' for ranges. |
      | 4 to to 6 | Invalid format. Use commas for lists and 'to' for ranges. |
      | 9 to 3    | Invalid range. Use ascending ranges like 5 to 10.        |

  @TC-GDBN-REG-008 @YWPD-TC-11087 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6662 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-008 - Verify that "Bin(s) to Pass" and "Bin(s) to Fail" are mutually exclusive in Bin Selection
    Without Bins to Skip / Bins to Detect there is no overlap warning on this
    build. Bin Selection is a two-way choice: "Bin(s) to Pass" is selected by
    default and selecting "Bin(s) to Fail" deselects it.
    Build 4.2.27.22021 has no "Bins to Skip" / "Bins to Detect" (YWPD-21271);
    that behaviour will be automated on the build where YWPD-21271 has been tested.

    Then "Bin(s) to Pass" is selected and "Bin(s) to Fail" is not selected in Bin Selection
    When the user selects "Bin(s) to Fail" in Bin Selection
    Then "Bin(s) to Fail" is selected and "Bin(s) to Pass" is not selected in Bin Selection
