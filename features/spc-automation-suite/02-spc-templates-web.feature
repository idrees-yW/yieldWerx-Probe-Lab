@module:spc @suite:spc-regression
Feature: Realtime SPC Templates window — filters, list, View Chart, Reject
  Closed Loop Monitoring > SPC > SPC Template opens "Realtime SPC Templates".

  Recon 2026-11-27 (build 4.2.27.22023): the filters are "Devices", "Test
  Parameters", "From Date" and "To Date", with the buttons "Reset" and
  "Search". The table columns are Name, Facility, Work Center, Device, Test
  Program, Test Parameter, Rule Type, Monitoring On, Yield Calculation On,
  Group By, Created On, Last Updated On, Partial Fail, Failed, Actions. The
  table shows 10 rows per page by default (10 / 25 / 50 / 100).

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SPC" > "SPC Template"
    And the "Realtime SPC Templates" window is opened

  @TC-SPC-REG-004 @YWPD-TC-12130 @testtype:e2e @known-defect:YWPD-38352 @covers:YWPD-TC-958,YWPD-TC-1342 @depends-on:TC-SPC-REG-001 @depends-on:TC-SPC-REG-003
  Scenario: TC-SPC-REG-004 - Verify that the Devices, Test Parameters and date filters list exactly the matching SPC templates, and Reset clears them
  The objective of this test case is to confirm that Search returns exactly the templates of dbo.SpcTemplate that match the selected device, test parameter and date range, and that Reset clears every filter.

    When the user selects Devices "4670", leaves "Test Parameters" empty, sets "From Date" to a date before the templates were created and "To Date" to today and clicks "Search"
    Then the templates listed are exactly the active SPC templates of Device "4670" in dbo.SpcTemplate
    When the user also selects one "Test Parameters" value of the Parametric Trend templates and clicks "Search"
    Then only the templates of that test parameter are listed
    When the user clicks "Reset"
    Then the "Devices", "Test Parameters", "From Date" and "To Date" filters are cleared

  @TC-SPC-REG-005 @YWPD-TC-12131 @testtype:e2e @covers:YWPD-TC-1342,YWPD-TC-2514,YWPD-TC-2523 @depends-on:TC-SPC-REG-001 @depends-on:TC-SPC-REG-002
  Scenario: TC-SPC-REG-005 - Verify that "View Chart" opens the template's chart in a new tab of the "Realtime SPC Charts" window
  The objective of this test case is to confirm that the "View Chart" link in the "Actions" column opens another tab with the SPC chart of that template, and that the first View Chart turns RequestStatus from "Ready For Approval" into "Live" (observed 2026-11-28).

    When the user selects Devices "4670" and clicks "Search"
    And the user clicks "View Chart" in the "Actions" column of "SPC-REG-CX-YBW"
    Then another tab opens the "Realtime SPC Charts" window with the chart of "SPC-REG-CX-YBW"
    And dbo.SpcTemplate.RequestStatus of "SPC-REG-CX-YBW" is "Live"

  # YWPD-38352 (Search 404, still open 2026-12-08) does not block Reject: the suite detects it once and lists the templates without Search (QA owner 2026-12-08). Linked to this case in AIO.
  @TC-SPC-REG-006 @YWPD-TC-12132 @testtype:e2e @covers:YWPD-TC-997 @depends-on:TC-SPC-REG-003 @confirm
  Scenario: TC-SPC-REG-006 - Verify that "Reject" on a template whose chart has not been viewed removes it from the active templates
  The objective of this test case is to confirm the "Reject" action, offered next to "View Chart" for a template whose RequestStatus is "Ready For Approval" (observed 2026-11-28; it posts /Spc/RejectSpcTemplate).
  Source YWPD-TC-997 is Deprecated; its behaviour is kept because the action exists on 4.2.27.22023. TODO(spec): what Reject stores (RequestStatus value, IsActive).

    When the user selects Devices "4670" and clicks "Search"
    And the user clicks "Reject" in the "Actions" column of one Parametric Trend template that has not been viewed
    Then the template is no longer listed as active
    And dbo.SpcTemplate records the rejection for that template
