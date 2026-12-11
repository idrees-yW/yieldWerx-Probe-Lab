@module:pat @suite:pat-regression
Feature: Manual PAT — run, verify yield, interact, downgrade, save MP wafer
  Quality & PAT > PAT > Manual PAT. Selecting a Facility auto-selects Work
  Center, Device, Test Program, Lots and Wafers; "RUN PAT" opens the result
  page with the Wafer Map, Histogram, Trend and Summary tabs; "EXECUTE"
  applies the policy. "SAVE TO YIELDWERX" saves ONLY the wafer shown on the
  Wafer Map tab, as a new MP wafer (WAFER.Probing_Sequence = -5); every save
  adds another active MP wafer (user-confirmed intended behaviour).

  Independent yield oracle (computed from prebake_001 and the rule, never
  read back from the app):
    limits  = Static: the rule's saved Low/High Seed Limit.
              Dynamic: median +/- K x IQR/1.35 over the wafer's own
              PF_Flag='P' T1 readings (quartile position (n+1)p).
    PAT fail = a die that passed (PF_Flag='P') whose T1 lies outside the
              limits on the side(s) "PAT Limit to Apply" names; below -> bin
              61, above -> bin 62.
    Good_Count (MP) = source Good_Count - PAT fails.
    Yield = Good_Count / Total_Unique_Dies x 100, Total_Unique_Dies counting
              only dies with IncludeInYield = 1.
  The oracle must flag at least one PAT fail for the wafer under test, or the
  scenario stops as not-discriminating (a K-3 run that changes nothing proves
  nothing). Dynamic limits may differ from the app in the last digits on
  some wafers (quartile precision, seen on wafers 3, 6, 7, 9); the assertion
  is on die decisions and counts, limits within 1e-4 relative.

  Lot 73632 wafer 5 is a merged (M) wafer, so its row exercises PAT on a
  merged source.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "Manual PAT"

  @TC-PAT-REG-024 @YWPD-TC-11051 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8787 @independent
  Scenario: TC-PAT-REG-024 - Verify that RUN PAT without a Facility shows a validation banner and calculates nothing
  The objective of this test case is to confirm the "Please Select at least one Facility" banner and that no result page or wafer is produced.

    Given the count of WAFER rows with Probing_Sequence -5 is recorded
    When without selecting any field the user clicks "RUN PAT"
    Then the banner "Please Select at least one Facility" is displayed
    And the Wafer Map, Histogram, Trend and Summary tabs are not shown
    And the count of WAFER rows with Probing_Sequence -5 is unchanged

  @TC-PAT-REG-025 @YWPD-TC-11052 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-397,YWPD-TC-4265,YWPD-TC-5728 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-025 - Verify that the Manual PAT result page shows its header, labels and action buttons as designed
  The objective of this test case is to confirm the header information, the renamed "Missing PAT Parameter(s) Information" label, that "GENERATE ASSEMBLY MAP" is hidden and that "PRINT MAP TO EXPORT" is disabled.

    Then the "GENERATE ASSEMBLY MAP" button is not displayed on the Manual PAT page
    When the user selects Facility "CUSTOMER X"
    And the user selects Work Center "WAFER SORT", Device "4670" and Test Program "PREBAKE"
    When the user selects Lot "73631", Wafer "2" and Policy "PAT-REG-CX-POL-DYNAMIC-TP" and clicks "RUN PAT"
    Then the header shows LOTS Selected "1", Wafers Selected "1", Device Name "4670", Test Program Name "PREBAKE" and PAT Policy Name "PAT-REG-CX-POL-DYNAMIC-TP"
    And the label reads exactly "Missing PAT Parameter(s) Information(0)"
    And the "GENERATE ASSEMBLY MAP" button is not displayed
    And the "PRINT MAP TO EXPORT" button is disabled

  @TC-PAT-REG-026 @YWPD-TC-11053 @known-defect:YWPD-27058 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-397,YWPD-TC-6998,YWPD-TC-6999,YWPD-TC-7000,YWPD-TC-7001 @depends-on:TC-PAT-REG-018 @depends-on:TC-PAT-REG-019
  Scenario Outline: TC-PAT-REG-026 - Verify that Manual PAT with policy <policy> on lot <lot> wafer <wafer> shows the oracle yield on every tab and saves an MP wafer with oracle counts
  The objective of this test case is to confirm, for each rule type and level, that Total Dies and Yield on the Wafer Map, Histogram, Trend and Summary tabs equal the independent oracle, and that SAVE TO YIELDWERX stores an MP wafer whose WAFER, BIN_SUMMARY and die rows equal the same oracle.

    Given the oracle for policy "<policy>" on Facility "<facility>" lot "<lot>" wafer "<wafer>" is computed from <dieTable>
    And the oracle flags at least one PAT fail
    When the user selects Facility "<facility>", Lot "<lot>", Wafer "<wafer>" and Policy "<policy>" and clicks "RUN PAT"
    Then the Wafer Map, Histogram, Trend and Summary tabs are displayed
    When the user clicks "EXECUTE"
    Then "Total Dies" at the top left equals the oracle count of dies with IncludeInYield = 1
    And the Yield on the "Wafer Map" tab equals the oracle yield to 2 decimals
    When on the "Histogram" tab the user ticks test "800" in PAT LIMITS
    Then the POST PAT BIN DISTRIBUTION on the "Histogram" tab shows the oracle Good_Count as Pass and the oracle yield to 2 decimals
    When on the "Trend" tab the user ticks test "800" in PAT LIMITS
    Then the POST PAT BIN DISTRIBUTION on the "Trend" tab shows the oracle Good_Count as Pass and the oracle yield to 2 decimals
    And the Yield on the "Summary" tab equals the oracle yield to 2 decimals
    When the user opens the "Wafer Map" tab and clicks "SAVE TO YIELDWERX"
    Then a success message confirms the wafer was saved
    And exactly one new active WAFER row exists for lot "<lot>" wafer "<wafer>" with Probing_Sequence -5
    And that MP row's Total_Unique_Dies equals the source wafer's Total_Unique_Dies
    And that MP row's Good_Count equals the oracle Good_Count and its Yield equals the oracle yield
    And BIN_SUMMARY for the MP wafer holds bin 61 = oracle lower fails, bin 62 = oracle upper fails, and every other bin = source count minus the PAT fails taken from it
    And in <dieTable> every MP die the oracle flags carries bin 61 or 62 and every other die carries its source bin

    Examples:
      | policy                       | facility       | lot   | wafer | dieTable     |
      | PAT-REG-CX-POL-STATIC-TP     | CUSTOMER X     | 73631 | 7     | prebake_001  |
      | PAT-REG-CX-POL-STATIC-DEV    | CUSTOMER X     | 73632 | 5     | prebake_001  |
      | PAT-REG-CX-POL-DYNAMIC-TP    | CUSTOMER X     | 73632 | 5     | prebake_001  |
      | PAT-REG-CX-POL-DYNAMIC-DEV   | CUSTOMER X     | 73631 | 7     | prebake_001  |
      | PAT-REG-CXNDM-POL-STATIC-TP  | CUSTOMER X NDM | 73631 | 7     | prebake_001  |
      | PAT-REG-CXNDM-POL-DYNAMIC-DEV| CUSTOMER X NDM | 73632 | 5     | prebake_001  |

  @TC-PAT-REG-027 @YWPD-TC-11054 @known-defect:YWPD-27067 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-397 @depends-on:TC-PAT-REG-053 @depends-on:TC-PAT-REG-010
  Scenario: TC-PAT-REG-027 - Verify that the Manual PAT rule toggle, rule edit, chart tools and Export work on a run
  The objective of this test case is to confirm that disabling a rule and re-executing removes its PAT fails, and that the Legend, Zoom, Reset Zoom, tooltip, chart context menu, summary chart zoom and Export controls respond.

    Given Manual PAT has run policy "PAT-REG-CX-POL-STATIC-COPY" on Facility "CUSTOMER X" lot "73631" wafer "3" and "EXECUTE" was clicked
    Then the "PAT Rules Details" list shows "PAT-REG-CX-STATIC-TP-COPY"
    When the user disables "PAT-REG-CX-STATIC-TP-COPY" and clicks "EXECUTE"
    Then the chart is empty when no rule is enabled
    When the user enables "PAT-REG-CX-STATIC-TP-COPY" and clicks "EXECUTE"
    Then the generated wafer map's Yield equals the oracle yield for "PAT-REG-CX-STATIC-TP-COPY" on lot 73631 wafer 3
    When the user clicks "edit" in the Actions column of "PAT-REG-CX-STATIC-TP-COPY"
    Then the rule opens with Value of K "2"
    And the user closes it without saving
    When the user clicks "Legend" below the generated chart
    Then the legend lists bins 61 "PAT_LOW" and 62 "PAT_HIGH" with counts equal to the oracle lower and upper fails
    When the user clicks "Zoom" below the generated chart
    Then the chart opens in a new tab
    When the user hovers a die flagged by the oracle
    Then the tooltip shows that die's X, Y and bin 61 or 62
    When the user clicks Zoom below the POST PAT WAFER chart and opens its Chart context menu
    Then the menu lists its export options
    And the right column shows "Die Loss", "BY Wafer, Pass and Fail Count (Fail By Failure Type) Multiple Rules" and "BY Lot, Pass and Fail Count (Fail By Failure Type) Multiple Rules"
    And the "Die Loss" PAT fail count equals the oracle PAT fail count
    When the user clicks "Zoom" below each of those three charts
    Then each opens in the zoom window
    When the user clicks "Export"
    Then every chart on the page downloads as a PNG file

  @TC-PAT-REG-028 @YWPD-TC-11055 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-397 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-028 - Verify that "Down Grade / Scrape Die" rebins the chosen dies and the saved MP wafer carries them
  The objective of this test case is to confirm that a downgraded die is stored with the chosen Hard and Soft Bin and that Good_Count drops by exactly the number of good dies downgraded.

    Given Manual PAT has run policy "PAT-REG-CX-POL-DYNAMIC-TP" on Facility "CUSTOMER X" lot "73631" wafer "4" and "EXECUTE" was clicked
    And the oracle Good_Count for that run is recorded
    When the user clicks "Down Grade / Scrape Die"
    Then the wafer map window opens with a "Chart context menu"
    When the user selects 2 dies that the oracle rates good
    And the user sets Hard Bin Number "65" and Soft Bin Number "65" and clicks "Down Grade / Scrape Die"
    Then a success message is shown and the Manual PAT main window is displayed
    When the user opens the "Wafer Map" tab and clicks "SAVE TO YIELDWERX"
    Then the new MP WAFER row for lot "73631" wafer "4" has Probing_Sequence -5 and Good_Count = recorded oracle Good_Count - 2
    And BIN_SUMMARY for that MP wafer holds bin 65 = 2
    And the 2 selected dies carry Hard Bin 65 and Soft Bin 65 in prebake_001

  @TC-PAT-REG-029 @YWPD-TC-11056 @known-defect:YWPD-27067 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-389,YWPD-TC-397 @depends-on:TC-PAT-REG-053 @depends-on:TC-PAT-REG-010
  Scenario: TC-PAT-REG-029 - Verify that Manual PAT applies the edited static rule's new seed limits, not the old ones
  The objective of this test case is to confirm that after TC-PAT-REG-010 changed K from 4 to 2, Manual PAT judges the dies with the K-2 limits. Live testing on 2026-11-05 saw the old PAT_RulesWithLimits row applied; this scenario guards that.

    Given the oracle for rule "PAT-REG-CX-STATIC-TP-COPY" with its K-2 seed limits on lot "73631" wafer "6" is computed
    And the oracle with its former K-4 seed limits gives a different PAT fail count
    When the user runs Manual PAT with policy "PAT-REG-CX-POL-STATIC-COPY" on Facility "CUSTOMER X" lot "73631" wafer "6" and clicks "EXECUTE"
    Then the low and high limits shown for "PAT-REG-CX-STATIC-TP-COPY" equal the K-2 seed limits
    And the generated wafer's PAT fail count equals the K-2 oracle count
