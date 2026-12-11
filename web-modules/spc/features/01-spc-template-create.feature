@module:spc @suite:spc-regression
Feature: SPC Template creation from the desktop Yield and Parametric Trend reports
  An SPC template is requested from a yieldWerx desktop report ("Yield By
  Wafer/Screen", "Yield By Lot" or "Parametric Trend Report") with the
  "Create/Request SPC Template" button. The "SPC Settings" window has the tabs
  "General Settings", "SPC Alarm Settings" and "SPC Rules"; "Save Changes"
  creates the template, which then appears in the web "Realtime SPC Templates"
  window and in dbo.SpcTemplate.

  Data: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632 (the
  same historical data as the PAT, GDBN and SBL/SYL suites). E-mail fields use
  the current system user's address, read at run time.

  Recon 2026-11-28 (desktop + web, 4.2.27.22023): the "SPC Settings" window has
  the tabs General Settings (Chart Title, Group By, Limit On, Monitoring On,
  BinType, Bin, Alerts & Alarms On, Test Programs to Exclude, Historical Data
  Time Setting, check boxes), SPC Alarm Settings (Sending Alert Email Address,
  Alert Recipient Email ID's, Send Email Alerts Real Time / Send Emails As Part
  Of Collective Dashboard) and SPC Rules (Yield templates: "Rule9: Yield drops
  from 98.5 %" and "Yield Calculation On", default "All Passed Bins"). A new
  template is stored with RequestStatus "Ready For Approval"; the CUSTOMER X
  data is from February 2022, so the time frame must reach back to it.

  Background:
    Given the user has opened the yieldWerx desktop application on the suite database

  @TC-SPC-REG-001 @YWPD-TC-12127 @testtype:e2e @desktop @covers:YWPD-TC-958,YWPD-TC-2523,YWPD-TC-8773 @independent @confirm
  Scenario: TC-SPC-REG-001 - Verify that "Create/Request SPC Template" from "Yield By Wafer/Screen" creates an SPC template with the entered settings
  The objective of this test case is to confirm that the SPC template requested from the "Yield By Wafer/Screen" report is created with the success message, is listed in the web "Realtime SPC Templates" window and is stored in dbo.SpcTemplate with the settings entered on the three tabs.
  YWPD-TC-8773 (UCL in the alert e-mail) needs a mailbox; its e-mail part stays manual (TC-SPC-REG-020).

    When the user opens "Yield Trend" > "Yield By Wafer/Screen" and selects Facility "CUSTOMER X", Test Program "PREBAKE" and both lots
    And the user selects "All" in "Filter by Prod/Eng. Lots", "None" in "Period" and "Hard Bin" in "Bin Type" and clicks "Execute"
    And the user clicks "OK" in the "Time Period" dialog
    And the user clicks "Create/Request SPC Template"
    Then the "SPC Settings" window shows Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    When on the "General Settings" tab the user enters Chart Title "SPC-REG-CX-YBW", sets "Historical Data Time Frame" to Time Period "Years" with Interval "30" and checks "Generate SPC alerts on historical chart data"
    And the user clicks "Info" next to "Wafer Count"
    Then the "Historical Data Info" window shows "Data Minimum Time", "Data Maximum Time" and a "Wafer Count" equal to the wafers of the selection in dbo.WAFER
    And the "Wafer Count" of the "Historical Data Time Setting" equals that count
    When the user closes the "Historical Data Info" window
    And on the "SPC Alarm Settings" tab the user enters the current user's e-mail in "Sending Alert Email Address" and "Alert Recipient Email ID's" and selects "Send Email Alerts Real Time"
    And on the "SPC Rules" tab the user keeps "Rule9: Yield drops from" "98.5" % and "Yield Calculation On" "All Passed Bins"
    And the user clicks "Save Changes"
    Then the message "SPC Template has been created successfully!" is displayed
    When the user clicks "OK"
    Then the web "Realtime SPC Templates" window opens in the browser and lists "SPC-REG-CX-YBW"
    And dbo.SpcTemplate holds one row for "SPC-REG-CX-YBW" with Type "Yield Trend By Wafer", Group By "Wafer", SpcRuleValues "98.5", Yield Calculation On "AllPassedBins", the e-mail addresses and AlertOnHistoricalData entered, and RequestStatus "Ready For Approval"

  @TC-SPC-REG-002 @YWPD-TC-12128 @testtype:e2e @desktop @covers:YWPD-TC-2514,YWPD-TC-8774 @independent @confirm
  Scenario: TC-SPC-REG-002 - Verify that "Create/Request SPC Template" from "Yield By Lot" creates an SPC template grouped by lot
  The objective of this test case is to confirm the same creation flow from the "Yield By Lot" report, with "Yield drops from" and "Yield Calculation On" set on the "SPC Rules" tab.

    When the user opens "Yield Trend" > "Yield By Lot" and selects Facility "CUSTOMER X", Test Program "PREBAKE" and both lots
    And the user selects "All" in "Filter by Prod/Eng. Lots", "None" in "Period" and "Hard Bin" in "Bin Type" and clicks "Execute"
    And the user clicks "OK" in the "Time Period" dialog
    And the user clicks "Create/Request SPC Template"
    And on the "General Settings" tab the user enters Chart Title "SPC-REG-CX-YBL" and sets "Historical Data Time Frame" to Time Period "Years" with Interval "30"
    And on the "SPC Alarm Settings" tab the user enters the current user's e-mail in "Alert Recipient Email ID's"
    And on the "SPC Rules" tab the user keeps the default "Yield drops from" and selects the first option of "Yield Calculation On"
    And the user clicks "Save Changes" and then "OK"
    Then the web "Realtime SPC Templates" window lists "SPC-REG-CX-YBL" with Group By "Lot"
    And dbo.SpcTemplate stores the "Yield drops from" and "Yield Calculation On" values entered

  @TC-SPC-REG-003 @YWPD-TC-12129 @testtype:e2e @desktop @covers:YWPD-TC-1342,YWPD-TC-8775,YWPD-TC-4212 @independent @confirm
  Scenario Outline: TC-SPC-REG-003 - Verify that "Select All" in the "Parametric Trend Report" grouped by "<group by>" requests one SPC template per displayed parameter
  The objective of this test case is to confirm that "Select All" followed by "Create/Request SPC Template" creates a template for every parameter displayed, each listed in "Realtime SPC Templates" and in dbo.SpcTemplate.
  Amended 2026-12-08: QA owner - templates are also created from the Parametric Trend report with Group By Wafer and Group By Lot and Plot By other than None. Recon on 4.2.27.22023 answered the open question: one template is created per displayed parameter (dbo.SpcTemplate.TestNumber / TestName).

    When the user opens the "Parametric Trend Report", selects Facility "CUSTOMER X", Test Program "PREBAKE", both lots and two test parameters, sets Group By "<group by>" and Plot By "Mean" and clicks "Execute"
    And the user checks "Select All", clicks "Create/Request SPC Template", sets "Historical Data Time Frame" to Time Period "Years" with Interval "30", checks "Generate SPC alerts on historical chart data", keeps the default SPC rules and clicks "Save Changes" and then "OK"
    Then dbo.SpcTemplate holds one new "Parametric Trend" template per displayed parameter, grouped by "<group by>" and monitoring "Mean", each with its test parameter
    And the web "Realtime SPC Templates" window lists every template of Group By "<group by>"

    Examples:
      | group by |
      | Wafer    |
      | Lot      |
