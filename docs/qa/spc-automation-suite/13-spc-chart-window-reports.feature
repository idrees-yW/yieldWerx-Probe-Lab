@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation
Feature: Realtime SPC chart window, Dashboard, Failure Summary and MR2 — the parts not covered by TC-007 to 014
  Coverage inventory E1–E9, F1–F3, plus "Deactivate Chart" of the Setting menu
  (acts at once, no confirmation: intended, QA owner 2026-12-03). Every value is
  compared with the die-table oracle or the database.

  Background:
    Given the user is logged in to yieldWerx Web
    And the SPC templates "SPC-REG-CX-YBW" and "SPC-REG-CX-YBL" have been viewed once

  @TC-SPC-REG-066 @testtype:e2e @depends-on:TC-SPC-REG-015
  Scenario: TC-SPC-REG-066 - Verify that every field of the chart header equals the oracle
  The objective of this test case is to confirm the header fields not checked by TC-015/016: Lot Count, Dies Count (passed and failed), calculation method, rule, Failure Occurrences and the limits.

    When the user opens the chart of "SPC-REG-CX-YBW" and clicks "Refresh Charts"
    Then "Lot Count", "Dies Count" passed and failed, and "Failure Occurrences" equal the die-table oracle
    And the rule text and the LCL equal the template's Rule9 setting

  @TC-SPC-REG-067 @testtype:e2e @depends-on:TC-SPC-REG-015
  Scenario: TC-SPC-REG-067 - Verify that the "Data Summary" equals the oracle
  The objective of this test case is to confirm each value of the chart's Data Summary (TODO(recon): its fields) against the stored points and the die table.

    When the user opens the "Data Summary" of the chart of "SPC-REG-CX-YBW"
    Then each value equals the oracle

  @TC-SPC-REG-068 @testtype:e2e
  Scenario Outline: TC-SPC-REG-068 - Verify the chart filter with "<range>"
  The objective of this test case is to confirm the edges of Filter Options (TC-009 covers the normal ranges).

    When the user sets the filter date range "<range>" and clicks "Refresh Chart"
    Then the result is "<result>"
    And "Reset Filter" brings back every point

    Examples:
      | range                           | result                                       |
      | a range with no points          | an empty chart without an error              |
      | start date after end date       | TODO(recon): a message, or an empty chart    |

  @TC-SPC-REG-069 @testtype:e2e
  Scenario: TC-SPC-REG-069 - Verify that the tooltip of a point shows its wafer, lot and yield from the database
  The objective of this test case is to confirm the point tooltip.

    When the user hovers over a point of the chart of "SPC-REG-CX-YBW"
    Then the tooltip shows the lot, the wafer and the yield of that point equal to SpcTemplateResult and the oracle

  @TC-SPC-REG-070 @testtype:e2e
  Scenario: TC-SPC-REG-070 - Verify that several charts open in tabs, and that closing and reopening one keeps the others
  The objective of this test case is to confirm the tabbed chart window.

    When the user opens the charts of "SPC-REG-CX-YBW" and "SPC-REG-CX-YBL" in tabs
    And the user closes the "SPC-REG-CX-YBW" tab and opens it again
    Then both charts show their stored points and the other tab is unchanged

  @TC-SPC-REG-071 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-071 - Verify the chart of a template with no historical wafer
  The objective of this test case is to confirm an empty chart (template from TC-043).

    When the user opens "View Chart" for a template whose time frame contains no wafer
    Then the chart shows no point, "Wafer Count" 0 and no error

  @TC-SPC-REG-072 @testtype:e2e
  Scenario: TC-SPC-REG-072 - Verify that "Deactivate Chart" deactivates the chart at once and it gets no more points
  The objective of this test case is to confirm the Setting menu's "Deactivate Chart" (no confirmation, intended).

    Given a Live suite template used only by this case
    When the user opens the "Setting" menu and clicks "Deactivate Chart"
    Then no confirmation is asked and the chart leaves "Realtime SPC"
    And dbo.SpcTemplate stores it as inactive (TODO(recon): column and value)

  @TC-SPC-REG-073 @testtype:e2e
  Scenario: TC-SPC-REG-073 - Verify the "SPC Dashboard" with no favourite and with several favourites
  The objective of this test case is to confirm the dashboard edges (TC-012 covers one favourite).

    Given no chart is a favourite
    When the user opens the "SPC Dashboard"
    Then no chart is shown and no error
    When the user adds both suite charts to favourites and opens the "SPC Dashboard"
    Then both charts are shown with their stored points
    And removing them leaves the dashboard empty

  @TC-SPC-REG-074 @testtype:e2e @known-defect:YWPD-38843
  Scenario Outline: TC-SPC-REG-074 - Verify the Failure Summary filter "<filter>"
  The objective of this test case is to confirm each filter of the Failure Summary report, the empty result and Reset.

    When the user opens the Failure Summary, sets "<filter>" and clicks "Search"
    Then the rows equal the failed points of the matching templates in the database
    And "Reset" clears the filters

    Examples:
      | filter                                    |
      | Device 4670, every template               |
      | Device 4670, one template                 |
      | a date range with no failure              |

  @TC-SPC-REG-075 @testtype:e2e
  Scenario Outline: TC-SPC-REG-075 - Verify the MR2 report with "<selection>"
  The objective of this test case is to confirm each Chart Type, Limit Type and Bin Type of the MR2 report and the empty result (TC-013 covers Yield By Lot).

    When the user opens MR2, selects "<selection>" and clicks "Search"
    Then the result is "<result>"

    Examples:
      | selection                            | result                                                 |
      | Chart Type Yield By Wafer            | one row per wafer equal to the oracle, with LCL, Min, Max |
      | each Limit Type                      | TODO(recon): the limits shown                          |
      | each Bin Type                        | TODO(recon)                                            |
      | a date range with no data            | a "no data" result; known defect YWPD-38841 (keeps loading) |
