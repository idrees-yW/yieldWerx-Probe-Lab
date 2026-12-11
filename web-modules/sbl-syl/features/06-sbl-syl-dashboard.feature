@module:sbl-syl @suite:sbl-syl-regression
Feature: SBL/SYL Dashboard — Level of Monitoring column and Lot Hold / Release
  Closed Loop Monitoring > SBL/SYL > SBL/SYL Dashboard. Reads the rules
  executed in TC-SBLSYL-REG-010.

  Recon 2026-11-26 (build 4.2.27.22023): the filters are "Devices:*"
  (required), "From Date:" and "To Date:" with "Reset" and "Search". The
  "SBL/SYL Status by Device" table columns are Device, Rule Name, Level of
  Monitoring, Date Modified, Templates, Bin Monitoring Type, Facility, Work
  Center, No. of Lots, No. of Wafers/Screens, Total Failed Lots, Total Failed
  Wafers/Screens, so "Level of Monitoring" follows "Rule Name" (YWPD-TC-478
  position confirmed with an empty table).

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Dashboard"
    And the "SBL/SYL Dashboard" window is opened

  @TC-SBLSYL-REG-026 @YWPD-TC-12060 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-478,YWPD-TC-479 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-026 - Verify that "Level of Monitoring" follows "Rule Name" in the SBL/SYL Status by Device table and shows <level> for the rule <rule>
  The objective of this test case is to confirm the column's position and that it shows the Wafer, Screen or Lot value set in "Monitor By" when the rule was created.

    When the user selects Devices "<device>" and clicks "Search"
    Then the "SBL/SYL Status by Device" table shows the column "Level of Monitoring" immediately after "Rule Name"
    And the row of the rule "<rule>" shows "Level of Monitoring" "<level>", the Monitor By stored for it in dbo.SBYL_Rules

    Examples:
      | rule                 | device        | level  |
      | SBLSYL-REG-CX-WAFER  | 4670          | Wafer  |
      | SBLSYL-REG-CX-LOT    | 4670          | Lot    |
      | SBLSYL-REG-FT-SCREEN | MP6908GJ      | Screen |

  @TC-SBLSYL-REG-027 @YWPD-TC-12061 @testtype:e2e @covers:YWPD-TC-2558 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-027 - Verify that a lot can be put on Hold and then Released from the Wafer Processed List Per Device
  The objective of this test case is to confirm that Hold and Release, each with a comment in its disposition dialog, change the "Lot Status" of the selected lot and store the disposition.
  Steps follow the QA owner's video "Hold Release.mp4" (2026-11-27): after "Search" the rule row is clicked; its chart and, below it, the "Wafer Processed List Per Device" table (Lot ID, Test Program, …, Process Step, Lot Status) are shown; the "Lot Disposition Button" section holds "Release" and "Hold". "Hold" opens "Lot Hold Disposition" and "Release" opens "Lot Release Disposition", each with "User Name", a comment box (max 500 characters), "Confirm" and "Cancel".

    When the user selects Devices "4670", a From Date before the wafers' test date and clicks "Search"
    And the user clicks the row of the rule "SBLSYL-REG-CX-WAFER" in the "SBL/SYL Status by Device" table
    Then the "Wafer Processed List Per Device" table lists lot "73631" with Lot Status "Release"
    When the user checks the row of lot "73631" and clicks "Hold"
    Then the "Lot Hold Disposition" dialog is displayed with the logged-in user name
    When the user enters the comment "SBLSYL-REG hold" and clicks "Confirm"
    Then the "Lot Status" of lot "73631" shows "Hold"
    And dbo.SBYL_Rules_HoldData stores the Hold of lot "73631" with the comment "SBLSYL-REG hold"
    When the user checks the row of lot "73631" and clicks "Release"
    Then the "Lot Release Disposition" dialog is displayed with the logged-in user name
    When the user enters the comment "SBLSYL-REG release" and clicks "Confirm"
    Then the "Lot Status" of lot "73631" shows "Release"
    And dbo.SBYL_Rules_HoldData stores the Release of lot "73631" with the comment "SBLSYL-REG release"
