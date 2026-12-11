@module:sbl-syl @suite:sbl-syl-regression
Feature: Create SBL/SYL Rule form — Parameter, SBL and SYL tab behaviour
  Closed Loop Monitoring > SBL/SYL > SBL/SYL Rules > tile "New SBL/SYL Rule"
  opens the "Create SBL/SYL Rule" window with the tabs General (Name,
  Description), Parameter, SBL and SYL, and the buttons Save and Cancel.
  These scenarios check the form itself: what "Monitor By :", "Template Wafer
  Type:" / "Template Screen Type:" and "Include in Yield" offer for Wafer Sort
  and Final Test data, and how the SBL and SYL tabs behave ("Monitor SBL" /
  "Monitor SYL", "Use Robust Statistics Calculation", the sigma values,
  "Calculate"). Only TC-SBLSYL-REG-008 saves a rule (SBLSYL-REG-CX-ROBUST,
  executed in 02); the others close the window with "Cancel".

  Wafer Sort data: CUSTOMER X / WAFER SORT / 4670 / PREBAKE, lots 73631 and
  73632. Final Test data (recon 2026-11-26, build 4.2.27.22023): FINAL TEST /
  FINAL TEST / MP6908GJ / MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS.

  Menu path (recon 2026-11-26, resolved): side menu "Closed Loop Monitoring" >
  "SBL/SYL" > "SBL/SYL Rules". SBL/SYL is its own entry, not under "SPC" as the
  YWPD-9522 case text says.

  Labels observed on 4.2.27.22023 that differ from the source cases:
  - Template Screen Type options are "FT First Pass", "FT Merge (FT First Pass
    + Retest)", "QA First Pass", "QA Merge (QA First Pass + Retest)",
    "Partial" (AIO: "FT Merge (FT+ Retest)", "QA", "QA Merge (QA+ Retest)").
  - The Parameter tab shows no "MES Integration" checkbox; "Include in Yield"
    sits below "Apply Rule on Device level" (Final Test only).
  - Bins are chosen by ticking rows of the "Bins : T/S" grid (Bin#, Name, P/F,
    Category, Count, %); "Bin Category:" is five checkboxes PrePAT, PAT, GDBN,
    GDBNZ, MVPAT, all ticked by default.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SBL/SYL" > "SBL/SYL Rules"
    And the "SBL/SYL Rules" window is opened

  @TC-SBLSYL-REG-001 @YWPD-TC-12032 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-473,YWPD-TC-474,YWPD-TC-476 @independent @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-001 - Verify that selecting a Final Test Facility sets "Monitor By" to "Screen" and "Template Screen Type" to "FT First Pass" and offers only the Final Test options
  The objective of this test case is to confirm that, for Final Test data, the "Parameter" tab fills "Monitor By :" with "Screen" and "Template Screen Type:" with "FT First Pass" automatically, and that the two drop downs list exactly the Final Test values.
  YWPD-TC-474's title says the auto update follows the Work Center; its steps select the Facility. On 4.2.27.22023 the FINAL TEST Facility offers the single Work Center "FINAL TEST", so both are selected (resolved by recon 2026-11-26).

    When the user clicks "New SBL/SYL Rule"
    And the user clicks the "Parameter" tab in the "Create SBL/SYL Rule" window
    And the user selects Facility "FINAL TEST", Work Center "FINAL TEST", Device "MP6908GJ" and Test Program "MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS"
    Then "Monitor By :" shows "Screen" without any further selection
    And "Template Screen Type:" shows "FT First Pass" without any further selection
    And the "Monitor By :" drop down lists exactly "Screen" and "Lot"
    And the "Template Screen Type:" drop down lists exactly "FT First Pass", "FT Merge (FT First Pass + Retest)", "QA First Pass", "QA Merge (QA First Pass + Retest)" and "Partial"
    And no "Template Wafer Type:" drop down is shown
    When the user selects each "Template Screen Type:" option in turn
    Then each option is accepted as the selected value
    When the user clicks "Cancel"
    Then the count of dbo.SBYL_Rules rows is unchanged

  @TC-SBLSYL-REG-002 @YWPD-TC-12033 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-475 @independent @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-002 - Verify that selecting a Wafer Sort Facility offers "Wafer" and "Lot" in "Monitor By" and the seven Template Wafer Types
  The objective of this test case is to confirm that, for WS / Wafer Sort / CP data, "Monitor By :" offers Wafer and Lot and "Template Wafer Type:" offers exactly the seven wafer types, each selectable. Observed on 4.2.27.22023 (recon 2026-11-26).

    When the user clicks "New SBL/SYL Rule"
    And the user clicks the "Parameter" tab in the "Create SBL/SYL Rule" window
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    Then "Monitor By :" shows "Wafer" and "Template Wafer Type:" shows "Pre PAT Final Probe (Probe Pass 1 or M)"
    And the "Monitor By :" drop down lists exactly "Wafer" and "Lot"
    And the "Template Wafer Type:" drop down lists exactly "Pre PAT Final Probe (Probe Pass 1 or M)", "Combine", "PAT", "GDBN", "GDBNZ", "MVPAT" and "AMG"
    And no "Template Screen Type:" drop down is shown
    When the user selects each "Monitor By :" option and each "Template Wafer Type:" option in turn
    Then each option is accepted as the selected value
    When the user clicks "Cancel"
    Then the count of dbo.SBYL_Rules rows is unchanged

  @TC-SBLSYL-REG-003 @YWPD-TC-12034 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-480 @independent @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-003 - Verify that the "Include in Yield" tick box is available and can be toggled for Template Screen Type "<screenType>"
  The objective of this test case is to confirm that the "Include in Yield" tick box is available for every Template Screen Type of Final Test data.
  YWPD-TC-480 places it "below MES Integration"; 4.2.27.22023 shows no "MES Integration" checkbox and shows "Include in Yield" (ticked by default) below "Apply Rule on Device level". TODO(spec): was "MES Integration" removed from the Parameter tab (open question 16)?

    When the user clicks "New SBL/SYL Rule"
    And the user clicks the "Parameter" tab in the "Create SBL/SYL Rule" window
    And the user selects Facility "FINAL TEST", Work Center "FINAL TEST", Device "MP6908GJ" and Test Program "MP6908GJ-R12-ACCO-QUAD-PKC-FT.PGS"
    And the user selects Template Screen Type "<screenType>"
    Then the "Include in Yield" tick box is shown below "Apply Rule on Device level", is enabled and is ticked
    When the user unticks and then ticks "Include in Yield"
    Then the tick box state follows each click
    And the user clicks "Cancel"

    Examples:
      | screenType                        |
      | FT First Pass                     |
      | FT Merge (FT First Pass + Retest) |
      | QA First Pass                     |
      | QA Merge (QA First Pass + Retest) |
      | Partial                           |

  @TC-SBLSYL-REG-004 @YWPD-TC-12035 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8722,YWPD-TC-8725 @independent @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-004 - Verify that "Use Robust Statistics Calculation" on the <tab> tab switches the initial value fields from Mean / Standard Deviation to Median / Interquartile Range
  The objective of this test case is to confirm that the "Use Robust Statistics Calculation" tick box is available under "<details>" and that ticking it relabels the initial value fields, and unticking it restores them.
  Sources 8722 and 8725 have a title only. Labels observed on 4.2.27.22023 (2026-11-26/27): the SYL fields read "Limit", not "Value", in both modes ("Initial SYL Mean (%) Limit", "Initial SYL Median (%) Limit"). QA owner 2026-11-27: cases follow the application.

    When the user clicks "New SBL/SYL Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE" on the "Parameter" tab
    And the user clicks the "<tab>" tab
    Then "<monitor>" is checked
    And the "Use Robust Statistics Calculation" tick box is shown under "<details>" and is unchecked
    And the fields "<meanLabel>" and "And Standard Deviation (%) Value" are shown
    When the user checks "Use Robust Statistics Calculation"
    Then the field "<meanLabel>" is no longer shown
    And the field "<medianLabel>" is shown
    When the user unchecks "Use Robust Statistics Calculation"
    Then the fields "<meanLabel>" and "And Standard Deviation (%) Value" are shown again
    And the user clicks "Cancel"

    Examples:
      | tab | monitor     | details      | meanLabel                  | medianLabel                                                    |
      | SBL | Monitor SBL | SBL Details: | Initial SBL Mean (%) Value | Initial SBL Median (%) Value And Interquartile Range (%) Value |
      | SYL | Monitor SYL | SYL Details: | Initial SYL Mean (%) Limit | Initial SYL Median (%) Limit And Interquartile Range (%) Value |

  @TC-SBLSYL-REG-005 @YWPD-TC-12036 @testtype:e2e @covers:YWPD-TC-8724 @independent @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-005 - Verify that the fields and buttons of the <tab> tab are grayed out and cannot be toggled while "<monitor>" is unchecked
  The objective of this test case is to confirm that unchecking "<monitor>" (checked by default) disables every field and button on the <tab> tab, and checking it again enables them.
  Source YWPD-TC-8724 has a title only; the field list is the one observed on 4.2.27.22023 (recon 2026-11-26, resolved).
  QA owner 2026-11-27: "Calculate" stays enabled while the tab is unchecked on 4.2.27.22023; that is logged as a suggestion (grey it out too) and is not asserted here.

    When the user clicks "New SBL/SYL Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE" on the "Parameter" tab
    And the user clicks the "<tab>" tab
    And the user unchecks "<monitor>"
    Then these controls on the "<tab>" tab are grayed out: <controls>
    When the user clicks "Use Robust Statistics Calculation" and "<sigma2>"
    Then none of them changes state and no calculated value is shown
    When the user checks "<monitor>"
    Then the same controls are enabled
    And the user clicks "Cancel"

    Examples:
      | tab | monitor     | sigma2                  | controls                                                                                                                                                                                                                                                                                                                         |
      | SBL | Monitor SBL | Sigma Value For SBL2 :  | "Monitor All Bins Collectively", "Monitor All Bins Separately", "Use Robust Statistics Calculation", "Calculate SBL (%) On Last … Wafer(s)", "Initial SBL Mean (%) Value", "And Standard Deviation (%) Value", "Sigma Value For SBL1 :", "Emails For SBL1 :", "Sigma Value For SBL2 :", "Emails For SBL2 :", "Re-Calculate SBL After:" ("After Every … Wafer(s)", "After Every … Days.", "None") |
      | SYL | Monitor SYL | Sigma Value For SYL2 :  | "Use Robust Statistics Calculation", "Initial SYL Mean (%) Limit", "And Standard Deviation (%) Value", "Sigma Value For SYL1 :", "Emails For SYL1 :", "Sigma Value For SYL2 :", "Emails For SYL2 :", "Re-Calculate SYL After:" ("After Every … Wafer(s)", "After Every … Days.", "None")                                                                     |

  @TC-SBLSYL-REG-006 @YWPD-TC-12037 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8729 @independent @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-006 - Verify that "<field>" accepts the user-defined value "<value>"
  The objective of this test case is to confirm that the sigma values on the SBL and SYL tabs are user-defined text fields taking numbers with up to 2 decimal places, positive or negative, instead of fixed drop-down values.
  Recon 2026-11-26 (resolved): the four sigma controls are text fields "Sigma Value For SBL1 :" (default 3), "Sigma Value For SBL2 :" (default 4, behind a checkbox), "Sigma Value For SYL1 :" (default -3) and "Sigma Value For SYL2 :" (default -4). Observed 2026-11-27: the SYL sigma fields keep the value negative, so a positive SYL value is shown with a minus sign (1.75 is shown as -1.75); QA owner 2026-11-27: cases follow the application.

    When the user clicks "New SBL/SYL Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE" on the "Parameter" tab
    And the user clicks the "<tab>" tab
    Then "<field>" is a text field showing "<default>"
    When the user replaces "<field>" with "<value>"
    Then "<field>" shows "<shown>"
    And the user clicks "Cancel"

    Examples:
      | tab | field                  | default | value | shown |
      | SBL | Sigma Value For SBL1 : | 3       | 2.5   | 2.5   |
      | SBL | Sigma Value For SBL1 : | 3       | -1.25 | -1.25 |
      | SBL | Sigma Value For SBL2 : | 4       | 3.75  | 3.75  |
      | SYL | Sigma Value For SYL1 : | -3      | 1.75  | -1.75 |
      | SYL | Sigma Value For SYL1 : | -3      | -2.05 | -2.05 |
      | SYL | Sigma Value For SYL2 : | -4      | -3.5  | -3.5  |

  @TC-SBLSYL-REG-007 @YWPD-TC-12038 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8727,YWPD-TC-8728 @independent @confirm @release:4.2.27.22023
  Scenario Outline: TC-SBLSYL-REG-007 - Verify that <limit1> and <limit2> are shown in green on the right side for a given Median and Interquartile Range on the <tab> tab
  The objective of this test case is to confirm that, with "Use Robust Statistics Calculation" checked and the radio button "<radio>" selected, entering the two values shows <limit1> and <limit2> in green, equal to the values computed independently from those inputs.
  Sources 8727 and 8728 have a title only. Application formula (shown by Calculate, 2026-11-26): <limit> = Median + sigma × Interquartile Range ÷ 1.35. Observed 2026-11-27: the SBL tab selects the initial values with the radio "<radio>"; the SYL tab has no radio (its initial fields are always used); the green values appear after "Calculate". QA owner 2026-11-27: cases follow the application.

    When the user clicks "New SBL/SYL Rule"
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE" on the "Parameter" tab
    And the user clicks the "<tab>" tab
    And the user checks "Use Robust Statistics Calculation"
    And the user selects the initial value option "<radio>"
    And the user enters Median (%) "<median>" and Interquartile Range (%) "<iqr>" and clicks "Calculate"
    Then "<limit1>" and "<limit2>" are shown in green on the right side
    And the shown "<limit1>" and "<limit2>" equal the values the owner-supplied robust formula gives for Median "<median>", Interquartile Range "<iqr>", "<sigma1>" and "<sigma2>"
    And the user clicks "Cancel"

    Examples:
      | tab | radio                                                          | median | iqr | limit1 | limit2 | sigma1                     | sigma2                     |
      | SBL | Initial SBL Median (%) Value                                   | 5      | 2   | SBL1   | SBL2   | Sigma Value For SBL1 : 3   | Sigma Value For SBL2 : 4   |
      | SYL | none (the SYL tab has no radio)                                | 90     | 4   | SYL1   | SYL2   | Sigma Value For SYL1 : -3  | Sigma Value For SYL2 : -4  |

  @TC-SBLSYL-REG-008 @YWPD-TC-12039 @testtype:e2e @automated @automated-by:Muhammad-Idrees @covers:YWPD-TC-8723,YWPD-TC-8726 @independent @confirm @release:4.2.27.22023
  Scenario: TC-SBLSYL-REG-008 - Verify that "Calculate" with "Use Robust Statistics Calculation" shows the robust values, which differ from the standard values, and the robust rule is saved
  The objective of this test case is to confirm that the robust option really changes the calculation: the "Wafer Bins Details" values after "Calculate" equal an independent robust calculation (median / interquartile range) when checked, an independent standard calculation (mean / standard deviation) when unchecked, and the two sets differ. The rule is then saved as SBLSYL-REG-CX-ROBUST for TC-SBLSYL-REG-024.
  Sources 8723 and 8726 have a title only. TODO(spec): the robust formula; the bin-percentage denominator; the "Wafer Bins Details" table and its columns (not visible before "Calculate" on 4.2.27.22023). The wafers used are those of "Calculate SBL (%) On Last 3 Wafer(s)", the default observed in recon. The oracle reads the die table, never the app. On CUSTOMER X PREBAKE, Bin# 0 is the pass bin (P) and Bin# 1 a fail bin (F).

    Given the Hard Bin 0 and 1 percentages of the last 3 wafers of CUSTOMER X / 4670 / PREBAKE are computed from the die table
    When the user clicks "New SBL/SYL Rule"
    And the user enters Name "SBLSYL-REG-CX-ROBUST" on the "General" tab
    And on the "Parameter" tab the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    And the user ticks Bin# "0" and "1" in the "Bins : T/S" grid, selects Bin Type "Hard Bin" and leaves every "Bin Category:" checkbox ticked
    And the user selects Monitor By "Wafer", Yield Calculation On "Custom" and Template Wafer Type "Pre PAT Final Probe (Probe Pass 1 or M)"
    And the user clicks the "SBL" tab, leaves "Use Robust Statistics Calculation" unchecked and clicks "Calculate"
    Then the calculated SBL values equal the standard mean / standard deviation of the computed percentages
    And the user records the calculated SBL values
    When the user checks "Use Robust Statistics Calculation" and clicks "Calculate"
    Then the calculated SBL values equal the median / interquartile range of the computed percentages under the owner-supplied robust formula
    And at least one calculated value differs from the recorded standard values
    When the user clicks the "SYL" tab, checks "Use Robust Statistics Calculation" and clicks "Calculate"
    Then the calculated SYL values equal the robust oracle for the per-wafer yield
    When the user clicks "Save"
    Then the rule "SBLSYL-REG-CX-ROBUST" is displayed in the "SBL/SYL Rules" grid
    And dbo.SBYL_Rules holds one row for "SBLSYL-REG-CX-ROBUST" whose SBL_CalculationMethod and SYL_CalculationMethod are both the robust method value
