Feature: GDBN Filters — create, edit, delete
  Consolidated regression for "GDBN / GDBN-Z > GDBN Filters". The suite owns
  only filters named "GDBN-REG-*". Two of them are consumed later by rules:
  "GDBN-REG-Filter-Gross" and "GDBN-REG-Filter-Repeater" (by
  "GDBN-REG-Rule-Repeater" and "GDBN-REG-Rule-GrossRepeater" in
  04-gdbn-rule-creation). They are deliberately NOT deleted here; the delete
  of an associated filter is exercised in 16-gdbn-teardown, after the rules
  that use them exist.

  "GDBN-REG-Filter-Temp" is a throwaway filter used only by this file's edit
  and delete scenarios, so it can be removed while no rule references it.

  The environment's own filters (ID 1 "Gross(3x3)", ID 2 Repeater) are never
  edited or deleted by this suite.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-003 @YWPD-TC-11082 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-416 @functional-on:4.2.27.22022 @independent
  Scenario Outline: TC-GDBN-REG-003 - Verify that a <type> GDBN Filter "<name>" is created with a <rows> x <cols> matrix
    A new filter is drawn as a <rows> x <cols> matrix with every cell set to
    1. It must appear in the GDBN Filters grid and in GDBN_Filters with
    IsActive = 1, the chosen filter type, and the drawn dimensions, under its
    stored name "<stored>".
    On 4.2.27.22021 the app stores and lists a filter as its entered name plus
    the matrix size, e.g. "GDBN-REG-Filter-Gross(3 * 3)" (QA owner, 2026-11-16).

    When the user opens "GDBN Filters" under the "GDBN / GDBN-Z" menu
    And the user clicks "New GDBN Filter"
    And the user enters filter name "<name>" and selects filter type "<type>"
    And the user enters <rows> rows and <cols> columns and clicks "Draw"
    And the user sets every cell of the filter matrix to "1"
    And the user clicks "Save" on the Create GDBN Filters window
    Then the filter "<stored>" appears in the GDBN Filters list with type "<type>"
    And GDBN_Filters has exactly one row named "<stored>" with IsActive = 1, type "<type>", <rows> rows and <cols> columns

    Examples:
      | name                     | type     | rows | cols | stored                          |
      | GDBN-REG-Filter-Gross    | Gross    | 3    | 3    | GDBN-REG-Filter-Gross(3 * 3)    |
      | GDBN-REG-Filter-Repeater | Repeater | 3    | 3    | GDBN-REG-Filter-Repeater(3 * 3) |
      | GDBN-REG-Filter-Temp     | Gross    | 3    | 3    | GDBN-REG-Filter-Temp(3 * 3)     |

  @TC-GDBN-REG-004 @YWPD-TC-11083 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-429 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-003
  Scenario: TC-GDBN-REG-004 - Verify that editing a GDBN Filter's type and matrix is saved in place
    Editing changes the existing row (no second row is created): type moves
    from Gross to Repeater and the centre cell of the matrix changes from 1
    to 0.

    When the user opens "GDBN Filters" under the "GDBN / GDBN-Z" menu
    And the user clicks "Edit" for the filter "GDBN-REG-Filter-Temp(3 * 3)"
    And the user changes the filter type to "Repeater"
    And the user changes the centre cell of the filter matrix to "0"
    And the user clicks "Update"
    Then the filter "GDBN-REG-Filter-Temp(3 * 3)" appears in the GDBN Filters list with type "Repeater"
    And GDBN_Filters has exactly one active row named "GDBN-REG-Filter-Temp(3 * 3)"
    And that row has type "Repeater" and a centre matrix value of 0

  @TC-GDBN-REG-005 @YWPD-TC-11084 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-433 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-003
  Scenario: TC-GDBN-REG-005 - Verify that deleting a GDBN Filter used by no rule removes it and sets IsActive = 0
    The associated-filter refusal is covered by TC-GDBN-REG-061.

    When the user opens "GDBN Filters" under the "GDBN / GDBN-Z" menu
    And the user clicks "Delete" for the filter "GDBN-REG-Filter-Temp(3 * 3)" and confirms
    Then the filter "GDBN-REG-Filter-Temp(3 * 3)" no longer appears in the GDBN Filters list
    And the GDBN_Filters row named "GDBN-REG-Filter-Temp(3 * 3)" has IsActive = 0
