@module:spc @suite:spc-regression
Feature: Realtime SPC Charts — Refresh, Settings, Edit Settings, filters, header, Test Chart
  Closed Loop Monitoring > SPC > Realtime SPC opens "Realtime SPC Charts" with
  every viewed (Live) SPC template. Each chart has a "Setting" icon (Refresh
  Chart, Edit Settings, Add to Favourite, Deactivate), an "Options" button
  (Test Chart) and filter options (Passing / Failing Points, Start and End
  Date, Sort Option, Show Inactive Wafers, Refresh Chart, Reset Filter).

  Background:
    Given the user is logged in to yieldWerx Web
    And the SPC templates "SPC-REG-CX-YBW" and "SPC-REG-CX-YBL" have been viewed once
    And the user opens "Closed Loop Monitoring" > "SPC" > "Realtime SPC"
    And the "Realtime SPC Charts" window is opened

  @TC-SPC-REG-007 @YWPD-TC-12133 @testtype:e2e @covers:YWPD-TC-1094 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-007 - Verify that "Refresh Charts" and the "Setting" menu's "Refresh Chart" redraw the charts with the stored points
  The objective of this test case is to confirm that both refresh actions redraw the charts with the same points as dbo.SpcTemplateResult holds for each template.

    When the user clicks "Refresh Charts"
    Then every chart is redrawn and shows one point per stored dbo.SpcTemplateResult row of its template, up to "Max Point to Draw"
    When the user opens the "Setting" icon of "SPC-REG-CX-YBW" and clicks "Refresh Chart"
    Then the selected chart is redrawn with the same points

  @TC-SPC-REG-008 @YWPD-TC-12134 @testtype:e2e @covers:YWPD-TC-2529 @depends-on:TC-SPC-REG-005 @confirm
  Scenario: TC-SPC-REG-008 - Verify that "Edit Settings" saves every field that is not grayed out
  The objective of this test case is to confirm that the editable settings of a chart are saved (dbo.SpcTemplate) and that the grayed-out ones cannot be changed.

    When the user opens the "Setting" icon of "SPC-REG-CX-YBW" and clicks "Edit Settings"
    Then the settings window opens with the template's stored values
    When the user changes "Max Point to Draw" to "5" and changes every other field that is not grayed out
    And the user clicks "Save changes"
    Then the updated values are stored for "SPC-REG-CX-YBW" in dbo.SpcTemplate
    And the chart draws at most 5 points
    And the grayed-out fields keep their stored values

  @TC-SPC-REG-009 @YWPD-TC-12135 @testtype:e2e @covers:YWPD-TC-2532 @depends-on:TC-SPC-REG-005
  Scenario Outline: TC-SPC-REG-009 - Verify that the chart filter "<points>" with a date range, Sort Option and Show Inactive Wafers updates the chart, and Reset Filter reverts it
  The objective of this test case is to confirm that the filter options redraw the chart with exactly the stored points that match them, and that "Reset Filter" restores the recorded chart.
  Lots 73631 and 73632 were tested on the same days (14-16 Feb 2022), so a date range cannot isolate one lot: the range covers the template's wafers (case matched to the data 2026-11-28).

    When the user records the points of the chart "SPC-REG-CX-YBW"
    And the user selects "<points>", enters a Start and End Date that cover the template's wafers, selects the "Default" Sort Option, checks "Show Inactive Wafers" and clicks "Refresh Chart"
    Then the chart shows exactly the <points> of the template's wafers in that date range (computed from the die table)
    When the user clicks "Reset Filter"
    Then the chart equals the recorded points

    Examples:
      | points         |
      | Passing Points |
      | Failing Points |

  @TC-SPC-REG-010 @YWPD-TC-12136 @testtype:e2e @covers:YWPD-TC-4607 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-010 - Verify that "Wafer Count" and "Average Yield" are centred in the chart header after "Refresh Charts"
  The objective of this test case is to confirm the header layout of YWPD-TC-4607 and that its values equal the template's stored data.

    When the user clicks "Refresh Charts"
    Then in the header of every chart "Wafer Count" and "Average Yield" are horizontally centred in the header section
    And "Wafer Count" equals the wafers of the template in dbo.SpcTemplateResult and "Average Yield" their average yield

  @TC-SPC-REG-011 @YWPD-TC-12137 @testtype:e2e @covers:YWPD-TC-4212 @depends-on:TC-SPC-REG-005 @confirm
  Scenario: TC-SPC-REG-011 - Verify that "Options" > "Test Chart" > "Plot on Chart" stores and plots a test point that the SPC service processes
  The objective of this test case is to confirm the "Test Chart" option: the point entered in the dialog is stored as a simulated point (dbo.SpcTemplateResult.IsSimulated), drawn on the chart and processed by the SPC service (C:YieldWerxLogsyw_SPC_service.log).
  Amended 2026-12-08 (run on 4.2.27.22023): the service no longer writes a "Ping:Ping" line; it logs the point as real-time processing of the template (open question to the QA owner whether "Ping:Ping" is still expected).

    When the user clicks the "Options" button of "SPC-REG-CX-YBW" and clicks "Test Chart"
    And the user clicks "Plot on Chart"
    Then dbo.SpcTemplateResult stores one new simulated point of "SPC-REG-CX-YBW" with the Lot ID, Wafer ID and Point Value of the dialog, and the chart shows it
    And yw_SPC_service.log records the real-time processing of "SPC-REG-CX-YBW" for that point after the test started
