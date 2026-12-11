@module:spc @suite:spc-regression
Feature: SPC yield and unit calculations against the die table and the desktop reports
  Wrong business data is a blocker. Every value here is computed independently
  from the die table (dbo.<TestProgram>_001, IncludeInYield) and compared with
  the SPC chart, never derived from the application under test.

  Formula (YWPD-TC-7033 / 7036): Yield = Passed Units / Total Units.
  Total Units (YWPD-TC-7035 / 7037) = every die with IncludeInYield = Yes.
  Observed 2026-11-28 on template 127 (Yield By Wafer, CUSTOMER X / PREBAKE):
  wafer 1 = 680 / 741 = 91.768 (good / unique dies, as the desktop report);
  header Dies Count (P/F) 13,612/1,208, Total Units 14,820, Average Yield
  91.8489% = 13612 / 14820. Rule9 ("Yield drops from 98.5%") draws an LCL of
  98.5 and counts every wafer below it as a failure occurrence.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-SPC-REG-015 @YWPD-TC-12141 @testtype:e2e @covers:YWPD-TC-7033,YWPD-TC-7035 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-015 - Verify that each point of the "Yield By Wafer" SPC chart equals Passed Units / Total Units of that wafer, with Total Units counting only IncludeInYield dies
  The objective of this test case is to confirm the fixed yield formula and the Total Units count of the wafer-level SPC chart, wafer by wafer.

    Given for each wafer of the "SPC-REG-CX-YBW" selection the Passed Units and the Total Units (IncludeInYield = Yes) are computed from the die table
    When the user opens "View Chart" of "SPC-REG-CX-YBW"
    Then each plotted point equals Passed Units / Total Units of its wafer
    And the "Total Units" shown for each wafer equals the computed Total Units
    And the header "Dies Count (P/F)", "Wafer Count", "Average Yield" and the "Data Summary" equal the totals computed from the die table
    And "Failure Occurrences" equals the number of wafers whose computed yield is below the "Yield drops from" value 98.5, and the chart's LCL line is 98.5

  @TC-SPC-REG-016 @YWPD-TC-12142 @testtype:e2e @covers:YWPD-TC-7036,YWPD-TC-7037 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-016 - Verify that each point of the "Yield By Lot" SPC chart equals Passed Units / Total Units of that lot, with Total Units counting only IncludeInYield dies
  The objective of this test case is to confirm the same formula and count at lot level.

    Given for each lot of the "SPC-REG-CX-YBL" selection the Passed Units and the Total Units (IncludeInYield = Yes) are computed from the die table
    When the user opens "View Chart" of "SPC-REG-CX-YBL"
    Then each plotted point equals Passed Units / Total Units of its lot
    And the "Total Units" shown for each lot equals the computed Total Units

  @TC-SPC-REG-017 @YWPD-TC-12143 @pending-automation @testtype:e2e @desktop @covers:YWPD-TC-8774 @depends-on:TC-SPC-REG-016
  Scenario: TC-SPC-REG-017 - Verify that the SPC template yield of each lot equals the yield of the desktop "Yield By Lot" report
  The objective of this test case is to confirm parity between the SPC chart and the desktop report for the same selection.

    When the user runs the desktop "Yield By Lot" report for Facility "CUSTOMER X", Test Program "PREBAKE" and both lots
    Then the yield of each lot in the report equals that lot's point on the "SPC-REG-CX-YBL" chart
    And both equal the value computed from the die table

  @TC-SPC-REG-018 @YWPD-TC-12144 @testtype:e2e @covers:YWPD-TC-1342 @depends-on:TC-SPC-REG-003 @confirm
  Scenario: TC-SPC-REG-018 - Verify that the control limits of a Parametric Trend SPC chart equal the mean ± 3 standard deviations of the die values of its starting points
  The objective of this test case is to confirm the CTL / UCL / LCL of a parametric chart against the starting points stored in dbo.SpcTemplateResult and the limits in dbo.SpcTemplateControlLimit.
  Amended 2026-12-08 (recon on templates 260-263): "CTL Calculations" is Dynamic with 3 starting points; the CTL is the mean of every die value of those points and UCL / LCL = CTL ± 3 × their population standard deviation (Rule1 "3 standard deviations").

    When the user opens "View Chart" of the Parametric Trend template grouped by "Wafer"
    Then the CTL equals the mean of the die values of the starting points and the UCL / LCL equal CTL ± 3 standard deviations of those die values
    And the chart draws the CTL, UCL and LCL lines at the values stored in dbo.SpcTemplateControlLimit
