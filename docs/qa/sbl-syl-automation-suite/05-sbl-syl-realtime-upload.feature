@module:sbl-syl @suite:sbl-syl-regression @realtime-upload
Feature: SBL/SYL charts on newly uploaded data (real-time upload)
  Needs new wafer data loaded after the rule is executed, so it runs as a
  separate, later step, never in the historical-data run.

  QA owner flow (2026-11-26), which differs from the PAT and GDBN modules:
  create the rule, execute it, open its chart on the historical data and
  KEEP THE CHART OPEN, then upload new data into the same facility. The open
  chart picks up the new points by itself. There is no separate SBL/SYL API;
  the SPC API processes the uploads.

  Real-time data is an existing wafer re-uploaded under a new wafer id into
  the same facility, work center, device, test program and lot (QA owner
  rule, 2026-11-24). It is loaded by the yieldWerx Upload Service: the file
  is dropped into the folder its upload process listens on. A desktop
  "Upload" icon upload does not reach the SPC API.

  Recon and test 2026-11-26 (4.2.27.22023): wafers 81, 82 and 83 (copies of
  wafers 1, 2 and 3 of lot 73631) added one point per wafer to the SBL chart
  and to the SYL chart. The open charts went from 20 to 23 wafers without a
  reload, and the new points' values and alarms matched the oracle.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-SBLSYL-REG-025 @YWPD-TC-12059 @testtype:e2e @realtime-upload @covers:YWPD-TC-8720 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-025 - Verify that the open SBL and SYL charts of an executed rule gain one point per wafer uploaded in real time, with values and alarms from the die table
  The objective of this test case is to confirm that, without executing the rule again or reloading the page, new CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafers uploaded through the Upload Service appear as new points on the already open SBL and SYL charts of the executed rule. Each new point's value, limits and alarm must equal the values computed independently from the die table.
  Source YWPD-TC-8720 also names SPC charts. The QA owner said the real-time flow of SBL/SYL and SPC both differ from the other modules; SPC charts are not part of this SBL/SYL suite. TODO(spec): confirm SPC real-time is covered by a separate SPC suite.

    Given the rule "SBLSYL-REG-CX-WAFER" has been executed
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template" and clicks "View Chart" for the SBL template of "SBLSYL-REG-CX-WAFER"
    And the user opens "View Chart" for the SYL template of "SBLSYL-REG-CX-WAFER" in a second tab
    And the "Wafer Count" of both charts is recorded and both charts stay open
    When CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafers "1", "2" and "3" of lot "73631" are uploaded again by the Upload Service under the new wafer ids "auto", "auto" and "auto"
    And the SPC API has stored one SBL point and one SYL point for each uploaded wafer
    Then without a reload, the "Wafer Count" of both open charts has grown by 3
    And each new SBL point equals that wafer's percentage of fail bins "1" and "2" among all its unique dies, computed from the die table
    And each new SYL point equals that wafer's percentage of pass bin "0" among all its unique dies, computed from the die table
    And each new point carries the SBL1/SBL2 (SYL1/SYL2) limits of the current sample, and is marked failing exactly when it is beyond them
    And the "SBL1 Failure Occurrences" and "SYL2 Failure Occurrences" shown after "Refresh Charts" equal the failing points counted by the oracle
    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "Realtime SBL/SYL"
    Then the chart of "SBLSYL-REG-CX-WAFER" shows the same "Wafer Count"
    When the user opens the "SBL/SYL Dashboard", selects Devices "4670", a From Date before the wafers' test date and clicks "Search"
    Then the "SBL/SYL Status by Device" row of "SBLSYL-REG-CX-WAFER" counts 3 more wafers in "No. of Wafers/Screens" than before the upload
