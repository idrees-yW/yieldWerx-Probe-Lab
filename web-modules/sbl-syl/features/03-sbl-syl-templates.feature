@module:sbl-syl @suite:sbl-syl-regression
Feature: SBL/SYL Template — filters, Work Center column, View Chart and Update Settings
  Closed Loop Monitoring > SBL/SYL > SBL/SYL Template opens the "Realtime
  SBL/SYL Templates" window. Every scenario reads the rules executed in
  TC-SBLSYL-REG-010.

  Recon 2026-11-26 (build 4.2.27.22023): the filters are "Devices:*"
  (required), "From Date:" and "To Date:" with the buttons "Reset" and
  "Search" (YWPD-TC-3656 calls them Start / End date in "Show Points Between
  Selected Time"). The "SBL/SYL Templates" table columns are Name, Facility,
  Work Center, Device, Test Program, Monitoring Wafer | Screen OR Lot,
  SBL / SYL Rule Type, Pre PAT, PAT Wafers, GDBN Wafers, GDBNZ Wafers, Yield
  Calculation On, Created On, Last Updated On, Actions.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template"
    And the "Realtime SBL/SYL Templates" window is opened

  # Known defect YWPD-38358 (2026-11-29): "To Date" = today hides the templates created today.
  @TC-SBLSYL-REG-015 @YWPD-TC-12046 @known-defect:YWPD-38358 @testtype:e2e @covers:YWPD-TC-3656,YWPD-TC-8732 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-015 - Verify that the Devices and date filters list the selected device's templates without an exception, and Reset clears them
  The objective of this test case is to confirm that Search returns exactly the templates of the selected device in the date range, that no exception occurs in the web app (YWPD-TC-8732, title only), and that Reset removes every filter value.

    When the user clicks the "Devices:" field and selects "4670"
    And the user sets "From Date:" to a date in "2000" and "To Date:" to today
    And the user clicks "Search"
    Then the templates listed in the "SBL/SYL Templates" table are exactly the executed rules for Device "4670" in dbo.SBYL_Rules, including "SBLSYL-REG-CX-WAFER" and "SBLSYL-REG-CX-LOT"
    And no template of another device is listed
    And no error message is shown and the web app log written during the search contains no exception
    When the user types "4670" into the "Devices:" field instead of selecting it and clicks "Search"
    Then the same templates are listed
    When the user clicks "Reset"
    Then the "Devices:", "From Date:" and "To Date:" fields are empty

  @TC-SBLSYL-REG-016 @YWPD-TC-12047 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-477 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-016 - Verify that the SBL/SYL rules created for Final Test show their Work Center in the SBL/SYL Templates table
  The objective of this test case is to confirm that every newly created Final Test rule is listed with its Final Test Work Center in the "Work Center" column.

    When the user selects Devices "MP6908GJ" and clicks "Search"
    Then the "SBL/SYL Templates" table lists "SBLSYL-REG-FT-SCREEN"
    And its "Work Center" column shows "FINAL TEST", the Work Center stored for the rule in dbo.SBYL_Rules
    And its "Monitoring Wafer | Screen OR Lot" column shows "Screen"

  @TC-SBLSYL-REG-017 @YWPD-TC-12048 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8706,YWPD-TC-8733 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-017 - Verify that "View Chart" for a newly created Final Test rule opens its SBL/SYL chart in a new window
  The objective of this test case is to confirm that the Final Test rule's chart opens in a new window and plots per Screen. Sources 8706 and 8733 have a title only.

    When the user selects Devices "MP6908GJ" and clicks "Search"
    And the user clicks "View Chart" in the "Actions" column of "SBLSYL-REG-FT-SCREEN"
    Then a new window opens showing the "Realtime SBL/SYL Charts" of "SBLSYL-REG-FT-SCREEN"
    And the chart's points are grouped by Screen
    And the original window still shows the "Realtime SBL/SYL Templates" window

  @TC-SBLSYL-REG-018 @YWPD-TC-12049 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8707 @depends-on:TC-SBLSYL-REG-010 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-018 - Verify that "Update Settings" is available below "View Chart" in the Actions column
  The objective of this test case is to confirm that every executed rule's "Actions" cell offers "Update Settings" below "View Chart". Source YWPD-TC-8707 has a title only. TODO(spec): what "Update Settings" opens; until answered only its presence and position are asserted. Observed 2026-11-27 (case matched to the app at the QA owner's instruction): a template appears with "Reject | View Chart" until its chart is viewed once, then with "View Chart | Update Settings".

    When the user selects Devices "4670" and "MP6908GJ" and clicks "Search"
    Then for every listed template whose chart has been viewed (RequestStatus "Live"), including those of "SBLSYL-REG-CX-WAFER" and "SBLSYL-REG-FT-SCREEN", the "Actions" column shows "View Chart" and, below it, "Update Settings"
    And every listed template whose chart has not been viewed yet shows "Reject" and "View Chart" instead
    And "Update Settings" is enabled
