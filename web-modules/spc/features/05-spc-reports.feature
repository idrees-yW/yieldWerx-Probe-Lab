@module:spc @suite:spc-regression
Feature: SPC MR2 and Failure Summary reports — search and Export to Excel
  Closed Loop Monitoring > SPC > MR2 opens "Realtime SPC MR2 Report" (filters
  Devices, Test Parameters, Limit Types, Chart Types, Bin Types, From Date,
  To Date); Failure Summary opens "Realtime SPC Failures Summary Report"
  (Devices, Test Parameters, From Date, To Date). Both have "Search", "Reset"
  and, after a search, "Export to Excel" (recon 2026-11-27).

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-SPC-REG-013 @YWPD-TC-12139 @testtype:e2e @covers:YWPD-TC-2531,YWPD-TC-4492 @depends-on:TC-SPC-REG-002 @confirm
  Scenario: TC-SPC-REG-013 - Verify that the MR2 report lists the lot yields, LCL, Min and Max of the Yield By Lot template, and "Export to Excel" exports the same values with Mean, Stdev, Cpl and Cpk
  The objective of this test case is to confirm that MR2 shows, for Chart Type "Yield By Lot", each lot's yield as stored in dbo.SpcTemplateResult, the template's LCL from dbo.SpcTemplateControlLimit and the Min / Max of the lot yields, and that the exported Excel file holds the same values plus Mean, Stdev, Cpl and Cpk computed from those lot yields (YWPD-TC-4492).
  Amended 2026-12-08 (recon on 4.2.27.22023): for a yield chart MR2 lists "Lot Stats" (one yield per lot), "Control Limits" (UCL / LCL) and a "Summary"; there is no per-point moving range, which belongs to Parametric Trend charts.

    When the user opens "Closed Loop Monitoring" > "SPC" > "MR2"
    And the user selects Device "4670", Chart Type "Yield By Lot", Bin Type "Hard Bins" and a date range covering the templates' data and clicks "Search"
    Then "Lot Stats" lists every lot of "SPC-REG-CX-YBL" with the yield stored in dbo.SpcTemplateResult, the LCL equals the template's LCL in dbo.SpcTemplateControlLimit, and "Min" / "Max" equal the lowest and highest lot yield
    When the user clicks "Export to Excel"
    Then an Excel file is downloaded whose Lot Stats, LCL, Min and Max equal the report, and whose Mean, Stdev, Cpl and Cpk equal the values computed from the lot yields and the LCL

  @TC-SPC-REG-014 @YWPD-TC-12140 @testtype:e2e @known-defect:YWPD-38843 @covers:YWPD-TC-1038 @depends-on:TC-SPC-REG-005 @confirm
  Scenario: TC-SPC-REG-014 - Verify that the Failures Summary report lists the SPC failures of the device and "Export to Excel" exports the same rows
  The objective of this test case is to confirm that the Failures Summary lists each failed point stored for the selected device and dates (dbo.SpcTemplateResult, IsFailed) exactly once, and that the export holds the same rows.

    When the user opens "Closed Loop Monitoring" > "SPC" > "Failure Summary"
    And the user selects Device "4670" and a date range covering the templates' data and clicks "Search"
    Then the report lists each failed point of the device's active SPC templates once, with the Lot-ID, Wafer-ID, SPC Lower Limit and Yield stored in dbo.SpcTemplateResult, and "Failure" "Yes"
    When the user clicks "Export to Excel"
    Then an Excel file is downloaded whose rows equal the rows shown in the web report
