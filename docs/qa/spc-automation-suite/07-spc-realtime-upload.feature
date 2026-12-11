@module:spc @suite:spc-regression
Feature: SPC charts on newly uploaded data (real-time upload)
  QA owner flow (as for SBL/SYL, 2026-11-27): create the template, view its
  chart on the historical data and keep it open, then upload new data in the
  same facility through the Upload Service (process "REG-RT Customer X",
  folder Realtime-CX), as done for PAT, GDBN and SBL/SYL. The open charts must
  gain the new points without a reload.

  Background:
    Given the user is logged in to yieldWerx Web

  # Known defect YWPD-38827 (logged by the QA owner 2026-12-08): with two Live templates (Yield By Wafer + Yield By Lot) the SPC service filters both out ("after filtering ...: 0") and no point is added. One Live template works (verified 2026-12-08, template 250 took wafer 34). Edge case: TC-019 is not blocked.
  @TC-SPC-REG-019 @YWPD-TC-12145 @testtype:e2e @realtime-upload @known-defect:YWPD-38827 @covers:YWPD-TC-8772 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-019 - Verify that the open SPC charts gain one point per wafer uploaded in real time, with values from the die table
  The objective of this test case is to confirm the real-time update of the "Realtime SPC Charts" window for newly uploaded wafers.

    Given the charts of "SPC-REG-CX-YBW" and "SPC-REG-CX-YBL" are open in "Realtime SPC" and their "Wafer Count" is recorded
    When 3 wafers of lot 73631 are uploaded in real time under new wafer ids through the Upload Service
    Then without a reload, the "Wafer Count" of the "SPC-REG-CX-YBW" chart has grown by 3
    And each new point equals Passed Units / Total Units of its uploaded wafer computed from the die table
    And dbo.SpcTemplateResult holds one new row per uploaded wafer
