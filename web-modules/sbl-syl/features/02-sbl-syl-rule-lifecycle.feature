@module:sbl-syl @suite:sbl-syl-regression
Feature: SBL/SYL Rule lifecycle — create, save, execute, edit (version prompt), cancel
  Closed Loop Monitoring > SBL/SYL > SBL/SYL Rules. The rules created here
  are named SBLSYL-REG-<data>-<monitor>[-DEV] and are used by the template,
  chart and dashboard features (03, 04, 06); they are deleted only in 07.

  The rule options come from the YWPD-TC-1350 data set (Rule 1-4): Bin# "0,1"
  (the QA owner's video of 2026-11-26 ticks bins 0, 1 and 2; the suite follows the video),
  Bin Type "Hard Bin", Bin Category "By Default", Yield Calculation On
  "Custom", Template Wafer Types "Pre PAT Final Probe (Probe Pass 1 or M)",
  Monitor SBL and Monitor SYL checked. Its "Data Set Size" WEB SMALL DATASET is
  replaced by CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632
  (10 wafers each). A Final Test row (FINAL TEST / FINAL TEST / MP6908GJ /
  MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS) is added for YWPD-TC-477/8706/8733.

  Recon 2026-11-26 (build 4.2.27.22023):
  - Bin# is chosen by ticking rows of the "Bins : T/S" grid. "Bin Category: By
    Default" means the five "Bin Category:" checkboxes (PrePAT, PAT, GDBN,
    GDBNZ, MVPAT) are left ticked, as they are by default.
  - The data set's "MES Integration" has no control on the Parameter tab, so
    rows 2 and 4 differ from 1 and 3 only by "Apply Rule on Device level".
    TODO(spec): open question 16.
  - The "SBL/SYL Rules" grid columns are Action, Rule Name, Facility, Work
    Center, Device, Test Program, Fail Bin Numbers, Pass Bin Numbers, Yield
    Calculation On, SBL1 Sigma Value, SYL1 Sigma Value, Status, Message,
    Execute, Delete.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Rules"
    And the "SBL/SYL Rules" window is opened

  @TC-SBLSYL-REG-009 @YWPD-TC-12040 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-1350,YWPD-TC-8717,YWPD-TC-8734 @independent @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-009 - Verify that an SBL/SYL Rule monitored by <monitorBy> with "Apply Rule on Device level" <deviceLevel> is created and saved
  The objective of this test case is to confirm that "New SBL/SYL Rule" saves a rule with the options entered on the General, Parameter, SBL and SYL tabs, and that the saved rule appears in the "SBL/SYL Rules" grid and in dbo.SBYL_Rules with those options.
  QA owner 2026-11-27: for a device-level rule ("Apply Rule on Device level" checked) the grid shows Test Program "ALL" by design; the stored rule keeps its own test program.
  8717 and 8734 have a title only ("rule is creating and saving successfully" / "newly created rule ... is saved successfully"); 1350 carries their check. The 1350 "MES Integration" value (checked in Rules 2 and 4) cannot be set on 4.2.27.22023: TODO(spec), open question 16.

    Given the count of dbo.SBYL_Rules rows is recorded
    When the user clicks "New SBL/SYL Rule"
    Then the "Create SBL/SYL Rule" window is displayed
    When the user enters Name "<rule>" on the "General" tab
    And the user clicks the "Parameter" tab
    And the user selects Facility "<facility>", Work Center "<workCenter>", Device "<device>" and Test Program "<testProgram>"
    And the user ticks Bin# <bins> in the "Bins : T/S" grid, selects Bin Type "Hard Bin" and leaves every "Bin Category:" checkbox ticked
    And the user selects Monitor By "<monitorBy>", Yield Calculation On "Custom" and <templateField> "<templateValue>"
    And the user sets "Apply Rule on Device level" to <deviceLevel>
    And on the "SBL" tab "Monitor SBL" is checked and on the "SYL" tab "Monitor SYL" is checked
    And the user clicks "Save"
    Then the rule "<rule>" is displayed in the "SBL/SYL Rules" grid with Facility "<facility>", Work Center "<workCenter>", Device "<device>", Test Program "<gridTestProgram>", Yield Calculation On "Custom", "SBL1 Sigma Value" "3" and "SYL1 Sigma Value" "-3"
    And the grid's "Fail Bin Numbers" and "Pass Bin Numbers" together hold exactly the ticked bins <bins>, split by their P/F flag
    And the count of dbo.SBYL_Rules rows has grown by 1
    And dbo.SBYL_Rules holds the row for "<rule>" with Monitor By "<monitorBy>", <templateField> "<templateValue>", the ticked bins, Hard Bin and Apply Rule on Device level <deviceLevel>

    Examples:
      | rule                    | facility   | workCenter | device   | testProgram                       | bins          | monitorBy | templateField         | templateValue                           | deviceLevel | gridTestProgram                   |
      | SBLSYL-REG-CX-WAFER     | CUSTOMER X | WAFER SORT | 4670     | PREBAKE                           | "0", "1", "2" | Wafer     | Template Wafer Type:  | Pre PAT Final Probe (Probe Pass 1 or M) | unchecked   | PREBAKE                           |
      | SBLSYL-REG-CX-WAFER-DEV | CUSTOMER X | WAFER SORT | 4670     | PREBAKE                           | "0", "1", "2" | Wafer     | Template Wafer Type:  | Pre PAT Final Probe (Probe Pass 1 or M) | checked     | ALL                               |
      | SBLSYL-REG-CX-LOT       | CUSTOMER X | WAFER SORT | 4670     | PREBAKE                           | "0", "1", "2" | Lot       | Template Wafer Type:  | Pre PAT Final Probe (Probe Pass 1 or M) | unchecked   | PREBAKE                           |
      | SBLSYL-REG-CX-LOT-DEV   | CUSTOMER X | WAFER SORT | 4670     | PREBAKE                           | "0", "1", "2" | Lot       | Template Wafer Type:  | Pre PAT Final Probe (Probe Pass 1 or M) | checked     | ALL                               |
      | SBLSYL-REG-FT-SCREEN    | FINAL TEST | FINAL TEST | MP6908GJ | MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS | "1" and "4"   | Screen    | Template Screen Type: | FT First Pass                           | unchecked   | MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS |

  @TC-SBLSYL-REG-010 @YWPD-TC-12041 @testtype:e2e @covers:YWPD-TC-1350 @depends-on:TC-SBLSYL-REG-009 @depends-on:TC-SBLSYL-REG-008 @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-010 - Verify that executing the rule <rule> processes it and creates its SBL and SYL charts in the SBL/SYL Templates window
  The objective of this test case is to confirm the Execute success message, that the executed rule's charts are listed in "Realtime SBL/SYL Templates", and that "View Chart" opens the "Realtime SBL/SYL Charts" window in another tab with the chart's points equal to the per-<monitorBy> bin percentages computed from the die table.
  YWPD-TC-1350 compares each chart with a reference image (e.g. SD_W_C_UnC_UnC_D_HB_D_C_C_SBL.png) made from WEB SMALL DATASET. Those images do not exist for CUSTOMER X. QA owner decision 2026-11-26 ("use formulas from application"): the chart is checked against values computed from the die table with the application's formulas (TC-SBLSYL-REG-029..031), not against an image.
  Observed 4.2.27.22023: Execute shows "Processed" in the Status column. The chart points (V_BI_SBLSYL rows) are written when the template's "View Chart" is opened the first time, which is why the QA owner's flow opens View Chart before Realtime SBL/SYL.

    When the user clicks the "Execute" button in the "Execute" column of the rule "<rule>"
    Then the message "Success! SBL/SYL Rule has been Processed." appears in the "SBL/SYL Rules" window
    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template"
    Then the "Realtime SBL/SYL Templates" window is displayed
    When the user selects Devices "<device>" and clicks "Search"
    Then the "SBL/SYL Templates" table lists a template for the rule "<rule>"
    When the user clicks the "View Chart" hyperlink in the "Actions" column of the rule "<rule>"
    Then the "Realtime SBL/SYL Charts" window opens in another tab with the SBL chart and the SYL chart of "<rule>"
    And the number of plotted points equals the number of <monitorBy> groups in the rule's data, up to "Max Point to Draw"
    And each SBL point equals that <monitorBy>'s percentage of the rule's bins computed from the die table
    And each SYL point equals that <monitorBy>'s yield computed from the die table
    And the SBL and SYL limits and failure occurrences equal the oracle values (TC-SBLSYL-REG-030, TC-SBLSYL-REG-031)

    Examples:
      | rule                    | device   | monitorBy |
      | SBLSYL-REG-CX-WAFER     | 4670     | Wafer     |
      | SBLSYL-REG-CX-WAFER-DEV | 4670     | Wafer     |
      | SBLSYL-REG-CX-LOT       | 4670     | Lot       |
      | SBLSYL-REG-CX-LOT-DEV   | 4670     | Lot       |
      | SBLSYL-REG-FT-SCREEN    | MP6908GJ | Screen    |

    # Known defects (re-confirmed 2026-11-28, run 5): the robust rule's first-sample SBL limits are the classic values
    # (YWPD-38344), and its rolling SYL limits use the raw IQR (YWPD-38345).
    @known-defect:YWPD-38344
    Examples: robust rule
      | rule                    | device   | monitorBy |
      | SBLSYL-REG-CX-ROBUST    | 4670     | Wafer     |

  @TC-SBLSYL-REG-011 @YWPD-TC-12042 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8730,YWPD-TC-8731 @independent @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-011 - Verify that saving a rule with "<unchecked>" unchecked stores NULL in <column> of dbo.SBYL_Rules
  The objective of this test case is to confirm that a rule saved without SBL (or SYL) monitoring stores no calculation method for it, while the monitored side stores one.
  Sources 8730 and 8731 have a title only; the rule options follow TC-SBLSYL-REG-009 row 1.

    When the user creates the rule "<rule>" with the options of "SBLSYL-REG-CX-WAFER" but with "<unchecked>" unchecked and "<checked>" checked
    And the user clicks "Save"
    Then the rule "<rule>" is displayed in the "SBL/SYL Rules" grid
    And dbo.SBYL_Rules for "<rule>" stores NULL in <column>
    And dbo.SBYL_Rules for "<rule>" stores a non-NULL value in <otherColumn>

    Examples:
      | rule                 | unchecked   | checked     | column                | otherColumn           |
      | SBLSYL-REG-CX-NO-SBL | Monitor SBL | Monitor SYL | SBL_CalculationMethod | SYL_CalculationMethod |
      | SBLSYL-REG-CX-NO-SYL | Monitor SYL | Monitor SBL | SYL_CalculationMethod | SBL_CalculationMethod |

  @TC-SBLSYL-REG-012 @YWPD-TC-12043 @testtype:e2e @covers:YWPD-TC-2547,YWPD-TC-8739 @depends-on:TC-SBLSYL-REG-011 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-012 - Verify that editing an SBL/SYL Rule opens it with the saved data and saves the updated fields in place
  The objective of this test case is to confirm that "Edit" in the "Action" column opens the rule window (titled "Create SBL/SYL Rule", as designed) with the saved data, and that Save stores the change in the same rule.
  QA owner 2026-11-27: the window title "Create SBL/SYL Rule" is intended, and this module has no rule versioning, so the version prompt of YWPD-TC-8739 is discarded.

    Given the dbo.SBYL_Rules row(s) for "SBLSYL-REG-CX-NO-SYL" are recorded
    When the user clicks "Edit" in the "Action" column of the rule "SBLSYL-REG-CX-NO-SYL"
    Then the "Create SBL/SYL Rule" window opens with the saved data: Monitor By "Wafer", Bin# "0", "1" and "2" ticked, Bin Type "Hard Bin", "Monitor SBL" checked and "Monitor SYL" unchecked
    When the user unticks Bin# "0" and clicks "Save"
    Then the rule "SBLSYL-REG-CX-NO-SYL" is displayed once in the "SBL/SYL Rules" grid
    And its "Fail Bin Numbers" shows "1,2" and its "Pass Bin Numbers" is empty
    And dbo.SBYL_Rules for "SBLSYL-REG-CX-NO-SYL" stores only bins 1 and 2 and every other recorded field unchanged

  # Retired 2026-11-27 (QA owner): Version / Modified By / Modified Date are not implemented in this module.
  @TC-SBLSYL-REG-013 @YWPD-TC-12044 @retired @testtype:e2e @covers:YWPD-TC-8741 @depends-on:TC-SBLSYL-REG-012 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-013 - Verify that the SBL/SYL Rules grid shows the columns Version, Modified By and Modified Date with the edited rule's values
  The objective of this test case is to confirm that the three columns exist and show, for the rule edited in TC-SBLSYL-REG-012, the stored version, the logged-in user and the edit date.
  Source YWPD-TC-8741 has a title only. Recon 2026-11-26: the default grid columns on 4.2.27.22023 do not include Version, Modified By or Modified Date. TODO(spec): are they hidden behind the grid's "Columns" chooser, shown elsewhere, or missing (a finding against 8741)? The first step below covers the chooser case.

    When the user opens the "Columns" chooser of the "SBL/SYL Rules" grid and shows "Version", "Modified By" and "Modified Date" if they are listed
    Then the "SBL/SYL Rules" grid shows the columns "Version", "Modified By" and "Modified Date"
    And for the rule "SBLSYL-REG-CX-NO-SYL" "Version" equals its Version in dbo.SBYL_Rules
    And "Modified By" shows the logged-in user name
    And "Modified Date" shows the date of the TC-SBLSYL-REG-012 edit
    And for the never-edited rule "SBLSYL-REG-CX-NO-SBL" "Version" shows the first version

  @TC-SBLSYL-REG-014 @YWPD-TC-12045 @testtype:e2e @manual @automation-deferred @covers:YWPD-TC-8740 @depends-on:TC-SBLSYL-REG-011 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-014 - Verify that cancelling an SBL/SYL Rule edit saves nothing
  The objective of this test case is to confirm that Cancel leaves the rule, its version and dbo.SBYL_Rules unchanged.
  Deferred: YWPD-TC-8740 ("Web | Verify SBL/SYL Cancel Flow") has a title only. Recon 2026-11-26 found a "Cancel" button on the "Create SBL/SYL Rule" window; whether 8740 means that one or a Cancel in the version prompt is still TODO(spec).

    Given the dbo.SBYL_Rules row(s) for "SBLSYL-REG-CX-NO-SBL" are recorded
    When the user clicks "Edit" in the "Action" column of the rule "SBLSYL-REG-CX-NO-SBL"
    And the user unticks Bin# "0" and clicks "Save"
    And the user clicks "Cancel" in the confirmation dialog
    Then the "SBL/SYL Rules" grid shows "SBLSYL-REG-CX-NO-SBL" unchanged
    And the dbo.SBYL_Rules row(s) for "SBLSYL-REG-CX-NO-SBL" equal the recorded rows
