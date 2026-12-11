@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation
Feature: SPC Settings window — every option, with positive, negative and edge inputs
  The desktop "SPC Settings" window (opened by "Create/Request SPC Template")
  has the tabs "General Settings", "SPC Alarm Settings" and "SPC Rules". TC-001,
  002 and 003 cover the default creation path; this feature covers every other
  option of the three tabs and of the dialog buttons (coverage inventory A1–A5,
  QA owner 2026-12-03 and 2026-12-09: every function, positive, negative and
  edge cases).

  Data: CUSTOMER X / WAFER SORT / 4670 / PREBAKE (and POSTBAKE where a second
  test program is needed), lots 73631 and 73632. E-mail fields use the current
  system user's address, read at run time. Expected values marked
  "TODO(recon)" are observed in the application before the step is automated;
  they are never guessed.

  Background:
    Given the user has opened the yieldWerx desktop application on the suite database
    And the user has opened "Yield Trend" > "Yield By Wafer/Screen" for CUSTOMER X / PREBAKE, both lots, executed it and clicked "Create/Request SPC Template"

  @TC-SPC-REG-021 @testtype:e2e @desktop @covers:YWPD-TC-958
  Scenario: TC-SPC-REG-021 - Verify that a custom "Chart Title" is saved and shown as the template name in the web
  The objective of this test case is to confirm that the Chart Title typed on the General Settings tab is stored in dbo.SpcTemplate and shown in the Name column of the "Realtime SPC Templates" window. Recon 2026-11-28 saw the default "SPC Template <date>" kept when the title was set programmatically; this case types it.

    When the user types Chart Title "SPC-REG-TITLE" on the "General Settings" tab and clicks "Save Changes"
    Then the message "SPC Template has been created successfully!" is shown
    And dbo.SpcTemplate stores the name "SPC-REG-TITLE" for the new template
    And the "Realtime SPC Templates" window lists the template under the name "SPC-REG-TITLE"

  @TC-SPC-REG-022 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-022 - Verify that a Chart Title that is "<title kind>" is handled without an error
  The objective of this test case is to confirm the behaviour of the Chart Title field at its edges: empty, very long and with special characters.

    When the user enters a Chart Title that is "<title kind>" and clicks "Save Changes"
    Then the result is "<result>"
    And no exception is written to yw_web.log or the desktop log

    Examples:
      | title kind                          | result                                                |
      | empty                               | TODO(recon): default title kept, or a validation message |
      | 300 characters long                 | TODO(recon): truncated to the column length, or refused   |
      | with quotes, ampersand and slash    | saved and shown exactly as typed                      |

  @TC-SPC-REG-023 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-023 - Verify that the fields that do not apply to a Yield template are grayed out and cannot be changed
  The objective of this test case is to confirm that "Group By", "Limit On", "Monitoring On", "BinType", "Bin" and the multi-device options are disabled for a "Yield By Wafer/Screen" template of one device.

    Then on the "General Settings" tab "Group By", "Limit On", "Monitoring On", "BinType" and "Bin" are disabled
    And the options that need more than one device are disabled
    When the user tries to click and type into each disabled field
    Then its value does not change

  @TC-SPC-REG-024 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-024 - Verify that "Test Programs To Exclude" "<pattern>" leaves the wafers of the matching test programs out of the template
  The objective of this test case is to confirm that the exclusion pattern (single name, several names with "|", wildcard "*") removes the wafers of every matching test program from the historical chart.

    Given the selection contains the test programs "PREBAKE" and "POSTBAKE" and "Process multiple test programs" is checked
    When the user enters "<pattern>" in "Test Programs To Exclude(*abc|*ab*)" and clicks "Save Changes"
    And the user opens "View Chart" for the new template in the web
    Then the chart has one point per wafer of the test programs not matching "<pattern>", counted in dbo.WAFER
    And no point belongs to a wafer of a test program matching "<pattern>"

    Examples:
      | pattern           |
      | POSTBAKE          |
      | POSTBAKE\|XYZ     |
      | *POST*            |

  @TC-SPC-REG-025 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-025 - Verify that "Historical Data Time Frame" in "<unit>" recomputes "Start Date" and "Wafer Count"
  The objective of this test case is to confirm that each Time Period unit with an Interval moves "Start Date" back by that amount from today and that "Wafer Count" equals the wafers of the selection tested on or after that date in dbo.WAFER.

    When the user sets "Historical Data Time Frame" to Time Period "<unit>" with Interval "<interval>"
    Then "Start Date" is today minus <interval> <unit>
    And "Wafer Count" equals the wafers of the selection with a test date on or after "Start Date" in dbo.WAFER

    Examples:
      | unit   | interval |
      | Hours  | 24       |
      | Days   | 7        |
      | Weeks  | 2        |
      | Months | 6        |
      | Years  | 30       |

  @TC-SPC-REG-026 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-026 - Verify that an Interval of "<interval>" in "Historical Data Time Frame" is refused or handled without an error
  The objective of this test case is to confirm the negative and edge inputs of the Interval field.

    When the user enters "<interval>" as the Interval of "Historical Data Time Frame"
    Then the result is "<result>"
    And no exception is written to the desktop log

    Examples:
      | interval | result                                             |
      | 0        | TODO(recon)                                        |
      | -1       | TODO(recon): refused                               |
      | abc      | TODO(recon): not accepted by the field             |
      | 99999    | TODO(recon): Start Date at the earliest data or refused |

  @TC-SPC-REG-027 @testtype:e2e @desktop @covers:YWPD-TC-958
  Scenario: TC-SPC-REG-027 - Verify that "Info" shows "Data Minimum Time", "Data Maximum Time" and "Wafer Count" equal to the database for a narrow time frame
  The objective of this test case is to confirm the "Historical Data Info" window for a time frame that contains only part of the data (TC-001 checks it for the whole data).

    When the user sets "Start Date" to the test date of the first wafer of lot "73632" and clicks "Info"
    Then "Data Minimum Time" and "Data Maximum Time" equal the earliest and latest test times of the selection's wafers on or after that date in dbo.WAFER
    And "Wafer Count" equals the number of those wafers

  @TC-SPC-REG-028 @testtype:e2e @desktop @depends-on:TC-SPC-REG-015
  Scenario Outline: TC-SPC-REG-028 - Verify that "Generate SPC alerts on historical chart data" "<state>" decides whether the historical failures raise alerts
  The objective of this test case is to confirm that historical points below the Rule9 limit are recorded as alerts only when the box is checked.

    When the user sets "Generate SPC alerts on historical chart data" to "<state>", saves the template and opens its chart in the web
    Then the historical points below the Rule9 limit are counted as failures on the chart in both cases
    And the alerts stored for the template (SpcTemplateResult alert fields, SpcTemplate_Log) are "<alerts>"

    Examples:
      | state     | alerts                                   |
      | checked   | one per historical failing point         |
      | unchecked | none                                     |

  @TC-SPC-REG-029 @testtype:e2e @desktop @realtime-upload @lot-completion
  Scenario: TC-SPC-REG-029 - Verify that "Alert on Lot Completion" raises the alert only when the lot is completed (LOT.WIP 0 to 1)
  The objective of this test case is to confirm the lot-completion behaviour: the setting is stored (SpcTemplate.AlertOnWIP = 0 when checked, verified 2026-12-08), and its effect appears when the lot completes, which is LOT.WIP going from 0 to 1 (QA owner 2026-12-08). Needs only ONE Live template, because of YWPD-38827.

    Given "Alert on Lot Completion" is checked, the template is saved and is the only Live template, and LOT.WIP of lot "73631" is 0
    When a wafer of lot "73631" below the Rule9 limit is uploaded through the Upload Service
    Then the point is added and no lot-completion alert is raised
    When LOT.WIP of lot "73631" is set to 1 and another wafer of the lot is uploaded
    Then the lot-completion alert is raised for the template (TODO(recon): where it is stored and logged)
    And LOT.WIP of lot "73631" is restored to 0 at the end

  @TC-SPC-REG-030 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-030 - Verify that "Process multiple test programs" "<state>" decides whether the wafers of the device's other test programs are plotted
  The objective of this test case is to confirm that the template includes the POSTBAKE wafers of device 4670 only when the option is checked.

    When the user sets "Process multiple test programs" to "<state>", saves the template and opens its chart in the web
    Then the chart's "Wafer Count" equals the wafers of "<programs>" of device "4670" in dbo.WAFER

    Examples:
      | state     | programs           |
      | checked   | PREBAKE, POSTBAKE  |
      | unchecked | PREBAKE            |

  @TC-SPC-REG-031 @testtype:e2e @desktop @depends-on:PAT,GDBN
  Scenario Outline: TC-SPC-REG-031 - Verify that "<option>" plots only the "<kind>" web wafers
  The objective of this test case is to confirm the web-wafer filters of the General Settings tab. The P, G, Z and AMG wafers are generated by the PAT, GDBN and AMG suites on the same lots before this case runs.

    Given the lots have "<kind>" web wafers (Probing_Sequence "<probe>")
    When the user checks "<option>", saves the template and opens its chart in the web
    Then every point belongs to a "<kind>" web wafer, and their number equals the "<kind>" wafers in dbo.WAFER

    Examples:
      | option      | kind   | probe |
      | PAT Only    | PAT    | -2    |
      | GDBN Only   | GDBN   | -3    |
      | GDBN-Z Only | GDBN-Z | -4    |
      | AMG Only    | AMG    | TODO(recon) |

  @TC-SPC-REG-032 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-032 - Verify that "Update MES on WIP" and "Enable MES Integration" are saved, and that with no MES host the SPC service makes no MES call
  The objective of this test case is to confirm that both MES options are stored and that the SPC service logs "MESHost is empty. API calls will not be made." when no MES host is configured (observed 2026-12-08).

    When the user checks "Update MES on WIP" and "Enable MES Integration" and clicks "Save Changes"
    Then dbo.SpcTemplate stores both options as set
    When a point is processed for the template
    Then yw_SPC_service.log shows "MESHost is empty. API calls will not be made." and no exception

  @TC-SPC-REG-033 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-033 - Verify that "Sending Alert Email Address" keeps its default, and a custom value is saved
  The objective of this test case is to confirm the sender address on the SPC Alarm Settings tab (stored as AlarmEmailFrom).

    When the user opens the "SPC Alarm Settings" tab
    Then "Sending Alert Email Address" shows its default value (TODO(recon))
    When the user enters the current system user's address and clicks "Save Changes"
    Then dbo.SpcTemplate.AlarmEmailFrom equals that address

  @TC-SPC-REG-034 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-034 - Verify that "Alert Recipient Email ID's" with "<recipients>" is "<result>"
  The objective of this test case is to confirm the recipient list: one address, several comma-separated addresses, an invalid address and an empty field. Draft DRAFT-spc-desktop-invalid-recipient-email.md records the invalid-address behaviour seen earlier.

    When the user enters "<recipients>" in "Alert Recipient Email ID's" and clicks "Save Changes"
    Then the result is "<result>"

    Examples:
      | recipients                        | result                                          |
      | the current user's address        | saved                                           |
      | two addresses separated by a comma | saved with both addresses                      |
      | not-an-address                    | TODO(recon): refused with a message             |
      | empty                             | TODO(recon): saved without alerts, or refused   |

  @TC-SPC-REG-035 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-035 - Verify that the alert schedule "<schedule>" is saved
  The objective of this test case is to confirm "Send Email Alerts Real Time" and "Send Emails As Part Of Collective Dashboard" with each of its options, including invalid hours.

    When the user selects "<schedule>" on the "SPC Alarm Settings" tab and clicks "Save Changes"
    Then the result is "<result>"

    Examples:
      | schedule                                      | result                     |
      | Send Email Alerts Real Time                   | saved                      |
      | Collective Dashboard, Once A Day              | saved                      |
      | Collective Dashboard, Twice A Day             | saved                      |
      | Collective Dashboard, After 6 Hours           | saved with 6 hours         |
      | Collective Dashboard, After 0 Hours           | TODO(recon): refused       |
      | Collective Dashboard, After -1 Hours          | TODO(recon): refused       |
      | Collective Dashboard, After "abc" Hours       | TODO(recon): not accepted  |

  @TC-SPC-REG-036 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-036 - Verify that "Email Alert for New Devices" is saved
  The objective of this test case is to confirm that the check box is stored on the template.

    When the user checks "Email Alert for New Devices" and clicks "Save Changes"
    Then dbo.SpcTemplate stores the option as checked (TODO(recon): column)

  @TC-SPC-REG-037 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-037 - Verify that "Rule9: Yield drops from" "<value>" is "<result>"
  The objective of this test case is to confirm the Rule9 limit at its boundaries and with invalid input. Draft jira-2026-12-03-rule9-negative.json records the negative-value behaviour seen earlier.

    When the user enters "<value>" in "Yield drops from" on the "SPC Rules" tab and clicks "Save Changes"
    Then the result is "<result>"

    Examples:
      | value | result                                        |
      | 0     | saved; no point is a failure                  |
      | 100   | saved; every point below 100 % is a failure   |
      | 97.25 | saved with two decimals                       |
      | 100.5 | TODO(recon): refused                          |
      | -1    | TODO(recon): refused                          |
      | empty | TODO(recon): refused                          |
      | abc   | TODO(recon): not accepted                     |

  @TC-SPC-REG-038 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-038 - Verify that a point exactly at the "Yield drops from" limit is not a failure
  The objective of this test case is to confirm the boundary of Rule9: the limit is set to the exact yield of one wafer (from the die-table oracle), so that wafer sits on the line.

    When the user enters the exact yield of wafer "1" of lot "73631" (Passed / Total Units from the die table) in "Yield drops from" and saves the template
    And the user opens its chart in the web
    Then that wafer's point is TODO(recon): passing or failing, and "Failure Occurrences" counts only the points strictly below the limit

  @TC-SPC-REG-039 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-039 - Verify that "Yield Calculation On" "<option>" computes each point from the matching bins
  The objective of this test case is to confirm that each option of "Yield Calculation On" changes the numerator of the yield to the dies of that bin selection, computed from the die table.

    When the user selects "<option>" in "Yield Calculation On", saves the template and opens its chart in the web
    Then each point equals the dies of "<option>" / Total Units of that wafer, computed from the die table

    Examples:
      | option           |
      | All Passed Bins  |
      | Bin 1            |
      | TODO(recon): every other option listed |

  @TC-SPC-REG-040 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-040 - Verify that the Parametric Trend rule "<rule>" marks exactly the points that break it
  The objective of this test case is to confirm each Western Electric rule of a Parametric Trend template against the points computed from the die table (CTL and SD of the starting points, as in TC-018).

    When the user creates a Parametric Trend template grouped by Wafer with only "<rule>" selected and opens its chart in the web
    Then the failing points are exactly the points that break "<rule>" by the oracle

    Examples:
      | rule  |
      | Rule1 |
      | Rule2 |
      | Rule3 |
      | Rule4 |
      | Rule5 |
      | Rule6 |
      | Rule7 |

  @TC-SPC-REG-041 @testtype:e2e @desktop
  Scenario Outline: TC-SPC-REG-041 - Verify that "<close action>" closes the "SPC Settings" window without creating a template
  The objective of this test case is to confirm that leaving the dialog without "Save Changes" stores nothing.

    When the user changes the Chart Title and clicks "<close action>"
    Then the "SPC Settings" window is closed
    And no row is added to dbo.SpcTemplate

    Examples:
      | close action |
      | Cancel       |
      | the X button |

  @TC-SPC-REG-042 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-042 - Verify that "Save Changes" with an invalid field keeps the "SPC Settings" window open with a message
  The objective of this test case is to confirm that a validation error does not create a template.

    When the user enters an invalid "Yield drops from" value and clicks "Save Changes"
    Then a validation message is shown (TODO(recon): text)
    And the "SPC Settings" window stays open with the entered values
    And no row is added to dbo.SpcTemplate

  @TC-SPC-REG-043 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-043 - Verify "Create/Request SPC Template" when the time frame contains no wafer
  The objective of this test case is to confirm the behaviour for an empty historical time frame.

    When the user sets "Historical Data Time Frame" to Time Period "Hours" with Interval "1"
    Then "Wafer Count" is 0
    When the user clicks "Save Changes"
    Then the result is TODO(recon): a template with an empty chart, or a message
    And no exception is written to the desktop log or yw_web.log

  @TC-SPC-REG-044 @testtype:e2e @desktop
  Scenario: TC-SPC-REG-044 - Verify that a second template with the same selection shows "SPC Template already Exists!"
  The objective of this test case is to confirm the duplicate check (observed 2026-12-08; the QA owner's procedure is to delete the existing row first).

    Given a template with the same Facility, Work Center, Device, Test Program and report already exists
    When the user clicks "Save Changes"
    Then the message "SPC Template already Exists!" is shown
    And no row is added to dbo.SpcTemplate
