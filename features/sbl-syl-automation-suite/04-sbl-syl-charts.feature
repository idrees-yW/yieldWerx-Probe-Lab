@module:sbl-syl @suite:sbl-syl-regression
Feature: Realtime SBL/SYL Charts — Chart Settings, Edit Settings, Refresh Chart, filters, robust statistics
  The "Realtime SBL/SYL Charts" window is reached either from SBL/SYL Template
  > "View Chart" (YWPD-9522 cases) or from the side menu item "Closed Loop
  Monitoring" > "SBL/SYL" > "Realtime SBL/SYL" (2550, 2552, 2555; menu path
  confirmed by recon 2026-11-26). Every scenario reads the rules executed in
  TC-SBLSYL-REG-010.

  Recon and test 2026-11-26 (4.2.27.22023) resolved the wording of the
  sources: each chart panel has a gear ("Settings") icon at its top right whose
  menu holds "Edit Settings" and "Refresh Chart". "Edit Settings" opens a
  settings dialog with the tabs "General Settings" and "SBL Alarm Settings" (SYL
  template: "SYL Alarm Settings") and the buttons "Save changes" and "Close".
  The same dialog opens from SBL/SYL Template > "Update Settings". The panel
  also has the "Refresh Charts" button above the charts and, per chart, "Filter
  Options" (Passing Points / SBL1 Failing Points / SBL2 Failing Points, Start
  Date, End Date, Sort Option Default / Start Date / End Date, Show Inactive
  Wafers, Refresh Chart, Reset Filter, Filter Statistics).
  General Settings fields: Chart Title, Group By, Bin Type, Bin Number, MES
  Integration and Template Wafer (Screen) Types are read-only; Max Point to
  Draw (default 25) and Generate alerts on historical chart data are editable.
  Alarm Settings: the SBL1/SYL1 and SBL2/SYL2 alarm e-mail fields.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-SBLSYL-REG-019 @YWPD-TC-12050 @testtype:e2e @covers:YWPD-TC-481,YWPD-TC-482,YWPD-TC-483,YWPD-TC-484,YWPD-TC-485,YWPD-TC-486,YWPD-TC-487,YWPD-TC-489,YWPD-TC-490,YWPD-TC-491,YWPD-TC-8721 @depends-on:TC-SBLSYL-REG-010 @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-019 - Verify that the SBL/SYL Chart Settings of the <data> rule <rule> show the rule's values in grayed-out fields and leave only the editable fields open
  The objective of this test case is to confirm the updated SBL/SYL Chart Settings interface: "Chart Title", "Group By", "Bin Type", "Bin Number" and "<templateField>" are grayed out and show what the rule was created with (read from dbo.SBYL_Rules), while "Max Point to Draw" (default 25) and "Generate alerts on historical chart data" are editable.
  YWPD-TC-8721 ("the SBL Rule settings interface is updated and functional") has a title only; it is mapped here as the same settings interface — TODO(spec), see open question 9.

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template"
    And the user selects Devices "<device>" and clicks "Search"
    And the user clicks "View Chart" in the "Actions" column of "<rule>"
    Then the "Realtime SBL/SYL Charts" window opens
    When the user clicks the "Settings" button in the top right corner and clicks "Edit Settings"
    Then the updated SBL/SYL Chart Settings interface appears
    And the field "Chart Title" is grayed out
    And the field "Max Point to Draw" is editable and shows "25"
    And the field "Group By" is grayed out and shows "<groupBy>"
    And the field "Bin Type" is grayed out and shows "H"
    And the field "Bin Number" is grayed out and shows the bins <bins> assigned at rule creation
    And the checkbox "Generate alerts on historical chart data" is editable
    And the drop down "<templateField>" is grayed out and shows "<templateValue>"
    When the user changes "Max Point to Draw" to "30" and toggles "Generate alerts on historical chart data"
    Then both fields accept the change
    And the user closes the settings without saving

    Examples:
      | data       | rule                 | device   | bins | groupBy | templateField         | templateValue                           |
      | Wafer Sort | SBLSYL-REG-CX-WAFER  | 4670     | 0,1  | Wafer   | Template Wafer Types  | Pre PAT Final Probe (Probe Pass 1 or M) |
      | Wafer Sort | SBLSYL-REG-CX-LOT    | 4670     | 0,1  | Lot     | Template Wafer Types  | Pre PAT Final Probe (Probe Pass 1 or M) |
      | Final Test | SBLSYL-REG-FT-SCREEN | MP6908GJ | 1,4  | Screen  | Template Screen Types | FT First Pass                           |

  # Skipped in release 4.2.27.22023 (QA owner 2026-11-27): the build has no "MES Integration" control.
  @TC-SBLSYL-REG-020 @YWPD-TC-12051 @skip-release:4.2.27.22023 @testtype:e2e @covers:YWPD-TC-488 @depends-on:TC-SBLSYL-REG-010 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-020 - Verify that for Final Test data the Chart Settings "MES Integration" checkbox is grayed out and shows the rule's value
  The objective of this test case is to confirm that "MES Integration" in the SBL/SYL Chart Settings of a Final Test rule cannot be changed and equals the value stored for the rule.
  Recon 2026-11-26: the Create SBL/SYL Rule Parameter tab on 4.2.27.22023 has no "MES Integration" control, so the rule's value cannot be chosen at creation. TODO(spec): open question 16.

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template"
    And the user selects Devices "MP6908GJ" and clicks "Search"
    And the user clicks "View Chart" in the "Actions" column of "SBLSYL-REG-FT-SCREEN"
    And the user clicks the "Settings" button in the top right corner and clicks "Edit Settings"
    Then the checkbox "MES Integration" is grayed out
    And its state equals the MES Integration value stored for "SBLSYL-REG-FT-SCREEN" in dbo.SBYL_Rules

  @TC-SBLSYL-REG-021 @YWPD-TC-12052 @testtype:e2e @covers:YWPD-TC-2550 @depends-on:TC-SBLSYL-REG-010 @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-021 - Verify that Edit Settings saves the changed editable fields of the General Settings and SBL Alarm Settings tabs
  The objective of this test case is to confirm that "Save changes" stores the edited values with a confirmation message, that the reopened settings show them, and that the chart draws at most the new "Max Point to Draw" points.
  The SBL Alarm Settings tab holds the SBL1 and SBL2 alarm e-mail fields (recon 2026-11-26); the settings are stored in dbo.SpcTemplate (MaxPointsToDraw, AlertOnHistoricalData, SBLOrSYL1AlarmEmailTo, SBLOrSYL2AlarmEmailTo).

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "Realtime SBL/SYL"
    Then the "Realtime SBL/SYL Charts" window is opened
    When the user selects the chart of "SBLSYL-REG-CX-WAFER"
    And the user clicks the "Settings" button in the top right corner and clicks "Edit Settings"
    Then the updated SBL/SYL Chart Settings interface appears
    When on the "General Settings" tab the user changes "Max Point to Draw" to "5" and checks "Generate alerts on historical chart data"
    And on the "SBL Alarm Settings" tab the user changes "SBL1 alarm e-mail" to the current user's e-mail twice, separated by ";"
    And the user clicks "Save changes"
    Then a confirmation message is displayed
    And the chart of "SBLSYL-REG-CX-WAFER" draws at most 5 points
    When the user reopens "Edit Settings"
    Then "Max Point to Draw" shows "5", "Generate alerts on historical chart data" is checked and the SBL Alarm Settings field shows the new value
    And dbo.SpcTemplate stores Max Point to Draw "5" for the SBL template of "SBLSYL-REG-CX-WAFER"
    And the user restores "Max Point to Draw" to "25" and the other fields to their recorded values and clicks "Save changes"

  @TC-SBLSYL-REG-022 @YWPD-TC-12053 @testtype:e2e @covers:YWPD-TC-2552 @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-022 - Verify that "Refresh Chart" from the Setting menu redraws the selected chart with the stored points
  The objective of this test case is to confirm that "Refresh Chart" reloads the selected chart and that its points afterwards still equal the stored per-wafer values.

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "Realtime SBL/SYL"
    Then the "Realtime SBL/SYL Charts" window is opened
    When the user selects the chart of "SBLSYL-REG-CX-WAFER"
    And the user clicks the "Settings" button in the top right corner and clicks "Refresh Chart"
    Then the selected chart is redrawn
    And each SBL point equals that wafer's Hard Bin 0 and 1 percentage computed from the die table

  @TC-SBLSYL-REG-023 @YWPD-TC-12054 @testtype:e2e @covers:YWPD-TC-2555 @depends-on:TC-SBLSYL-REG-010 @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-023 - Verify that the chart filter "<points>" with a date range, Sort Option and Show Inactive Wafers updates the chart, and Reset Filter reverts it
  The objective of this test case is to confirm that after "Refresh Chart" the chart shows exactly the points of the chosen class in the chosen time range, and that "Reset Filter" restores the chart as it was.
  The expected point set is computed independently: the wafers of the rule in the date range, classified by comparing each wafer's Hard Bin 0 and 1 percentage from the die table with the SBL1 and SBL2 limits stored for the rule. TODO(spec): the table/column holding SBL1/SBL2 per rule, and the Sort Option values.

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "Realtime SBL/SYL"
    Then the "Realtime SBL/SYL Charts" window is opened
    When the user selects the chart of "SBLSYL-REG-CX-WAFER" and records its points
    And the user selects the radio button "<points>" next to the chart
    And the user selects a Start date and End date in "Show Points Between Selected Time" that cover lot 73631 only
    And the user selects the first option of the "Sort Option" dropdown
    And the user checks "Show Inactive Wafers"
    And the user clicks "Refresh Chart"
    Then the chart shows exactly the <points> of lot 73631 in the oracle point set
    And the points are in the order of the selected Sort Option
    When the user clicks "Reset Filter"
    Then the chart equals the recorded points

    Examples:
      | points              |
      | Passing Points      |
      | SBL1 Failing Points |
      | SBL2 Failing Points |

  @TC-SBLSYL-REG-024 @YWPD-TC-12055 @known-defect:YWPD-38344 @testtype:e2e @covers:YWPD-TC-8735,YWPD-TC-8736,YWPD-TC-8737,YWPD-TC-8738 @depends-on:TC-SBLSYL-REG-010 @depends-on:TC-SBLSYL-REG-008 @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-024 - Verify that the <chart> chart of the robust rule plots with robust statistics: Median on the Y-axis, Average Median in the header and failures from the robust limits
  The objective of this test case is to confirm, for a rule saved with "Use Robust Statistics Calculation", that the line graph plots the robust data, the Y-axis shows Median instead of Mean, the header shows the Average Median, and the failure occurrences are the wafers beyond the robust <limits>.
  Sources 8735-8738 have a title only. TODO(spec): the robust formula (same as TC-SBLSYL-REG-007/008) and the exact Y-axis and header labels.

    When the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Template"
    And the user selects Devices "4670" and clicks "Search"
    And the user clicks "View Chart" in the "Actions" column of "SBLSYL-REG-CX-ROBUST"
    Then the <chart> chart's Y-axis label shows Median and not Mean
    And the <chart> chart header shows the Average Median, equal to the median of the per-wafer values computed from the die table
    And the <chart> line graph plots one point per wafer equal to that wafer's value computed from the die table, with the <limits> lines at the robust oracle values
    And the failure occurrences shown equal the wafers whose value is beyond the robust <limits> in the oracle

    Examples:
      | chart | limits      |
      | SBL   | SBL1 / SBL2 |
      | SYL   | SYL1 / SYL2 |

  # ---- Limit calculation, added 2026-11-26 from recon and testing on 4.2.27.22023.
  # QA owner decision 2026-11-26: "use formulas from application as you done for other modules". So the expected
  # values below are computed with the formulas the application shows in its own Calculate dialog, independently
  # of the values the application stores.

  @TC-SBLSYL-REG-029 @YWPD-TC-12056 @testtype:e2e @automated @automated-by:Muhammad-Idrees @depends-on:TC-SBLSYL-REG-009 @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-029 - Verify that "Calculate" on the <tab> tab shows <limit1> and <limit2> computed from the last N wafers with the <method> method
  The objective of this test case is to confirm that the "Wafer Bins Details" values of the Calculate dialog (Filtered Dies, Total Dies, Mean, Stdev, Median, IQR, <limit1> Value, <limit2> Value) equal the values computed from the die table of the last N wafers the application lists.
  Method observed on 4.2.27.22023 and pinned here. Percent of a wafer = fail-bin dies ÷ TESTED dies; untested device-map dies (NULL bin) are excluded. Mean = sum of fail-bin dies ÷ sum of tested dies. Stdev = population standard deviation of the per-wafer percentages. Median and IQR use quartiles at position (n+1)p. Classic: <limit1> = Mean + σ1 × Stdev. Robust: <limit1> = Median + σ1 × IQR ÷ 1.35. SYL: <limit1> = Initial SYL Mean (Median) − |σ1| × Initial Stdev (IQR ÷ 1.35).

    When the user opens a new SBL/SYL Rule with CUSTOMER X / WAFER SORT / 4670 / PREBAKE, pass bin "0" and fail bins "1" and "2"
    And on the <tab> tab the user sets "Use Robust Statistics Calculation" to <robust> and clicks "Calculate"
    Then the "Wafer Bins Details" dialog lists the last 3 wafers used, which dbo.SBYL_Rules stores in CalculateSBLMeanLastNoOfDataValues after Save
    And Filtered Dies, Total Dies, Mean, Stdev, Median and IQR equal the oracle values for those wafers
    And the green text shows <limit1> and <limit2> equal to the oracle's <method> values, to 3 decimals

    Examples:
      | tab | robust    | method  | limit1 | limit2 |
      | SBL | unchecked | classic | SBL1   | SBL2   |
      | SBL | checked   | robust  | SBL1   | SBL2   |
      | SYL | unchecked | classic | SYL1   | SYL2   |
      | SYL | checked   | robust  | SYL1   | SYL2   |

  @TC-SBLSYL-REG-030 @YWPD-TC-12057 @testtype:e2e @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-030 - Verify that the <chart> limits of the <method> rule are recalculated after every "Re-Calculate After" wafers from the previous sample
  The objective of this test case is to confirm that the first sample of points is judged against the limits shown by Calculate, and that every later sample of N points ("Re-Calculate SBL/SYL After: After Every N Wafer(s)", default 6, shown on the chart as "Data Summary of Sample (N Points)") is judged against limits computed from the previous N points.
  Method observed for the classic rule on 4.2.27.22023 (matched on every block): per-point percent over ALL unique dies (untested device-map dies included, as the stored actual value); centre = mean, spread = population stdev. The robust rule is expected to use median and IQR ÷ 1.35, the same method as its Calculate dialog. On 4.2.27.22023 the robust rule does not do so: see bugs/DRAFT-robust-sbl-initial-limits-saved-as-classic.md and bugs/DRAFT-robust-syl-rolling-limits-use-iqr-without-1.35.md.

    Given the rule "<rule>" has been executed
    When the per-point limits of its <chart> template are read in chart order
    Then the points before the first full sample carry the limits shown by "Calculate" for the rule
    And every later point carries limits equal to the <method> limits of the previous N points, within 0.004

    Examples: classic
      | rule                 | chart | method  |
      | SBLSYL-REG-CX-WAFER  | SBL   | classic |
      | SBLSYL-REG-CX-WAFER  | SYL   | classic |

    @known-defect:YWPD-38344
    Examples: robust SBL (first sample judged with classic limits)
      | rule                 | chart | method  |
      | SBLSYL-REG-CX-ROBUST | SBL   | robust  |

    @known-defect:YWPD-38345
    Examples: robust SYL (re-calculated limits use IQR without / 1.35)
      | rule                 | chart | method  |
      | SBLSYL-REG-CX-ROBUST | SYL   | robust  |

  @TC-SBLSYL-REG-031 @YWPD-TC-12058 @testtype:e2e @depends-on:TC-SBLSYL-REG-010 @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-031 - Verify that each <chart> point of "<rule>" has the die-table value, is flagged exactly when it breaches its limits, and the chart header and Failure Occurrences agree
  The objective of this test case is to confirm the per-point result of the executed rule. Each point's value equals the wafer's bin percentage over all its unique dies. It is flagged (SBL_SYL_FLAG = 1) exactly when it is above <limit1> (SBL) or below <limit1> (SYL). The chart header shows Lot Count, Wafer Count, Dies Count, Average Mean and Failure Occurrences that equal the oracle; each failing point is counted once, at its worst level.

    Given the rule "<rule>" has been executed
    When the user opens "View Chart" for its <chart> template
    Then every point's value equals the oracle value for its wafer, within 0.001
    And every point is flagged exactly when the oracle says it breaches <limit1> or <limit2>
    And the header "Lot Count", "Wafer Count", "Dies Count (<chart>/Other)" and "Average Mean" equal the oracle totals
    And "<limit1> Failure Occurrences" and "<limit2> Failure Occurrences" equal the oracle counts, each failing point counted at its worst level

    Examples:
      | rule                | chart | limit1 | limit2 |
      | SBLSYL-REG-CX-WAFER | SBL   | SBL1   | SBL2   |
      | SBLSYL-REG-CX-WAFER | SYL   | SYL1   | SYL2   |
      | SBLSYL-REG-CX-LOT   | SBL   | SBL1   | SBL2   |
      | SBLSYL-REG-CX-LOT   | SYL   | SYL1   | SYL2   |
