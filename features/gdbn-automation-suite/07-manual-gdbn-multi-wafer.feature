Feature: Manual GDBN / GDBN-Z — more than one wafer
  Consolidated regression for the Manual GDBN / GDBN-Z functions that exist
  only when MORE THAN ONE wafer is selected: "SAVE ALL TO YIELDWERX" and
  "APPLY OTHER LOTS/WAFERS" (user-confirmed rule; with one wafer they are
  not displayed — asserted by the one-wafer rows of TC-GDBN-REG-019 in 06).
  (YWPD-TC-539's last step says "Save All to Yieldwerx" is removed from the
  page; that holds only for the one-wafer case — open question Q1.)

  The selection is "all source wafers" (QA owner, 2026-11-24): every active
  source wafer of the lot, read from the database at run time (today 10 per
  lot), never hard-coded. APPLY OTHER LOTS/WAFERS starts from all source
  wafers of lot 73631 and applies to all source wafers of lot 73632.

  Every saved wafer is checked with the same independent die invariants as
  06-manual-gdbn-single-wafer (Probing_Sequence -6, only pass -> 111 die
  changes, Good_Count / Yield / BIN_SUMMARY recomputed from die rows).

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-027 @YWPD-TC-11106 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539 @known-defect:YWPD-36811 @depends-on:TC-GDBN-REG-015
  Scenario: TC-GDBN-REG-027 - Verify that with all source wafers of one lot selected SAVE ALL TO YIELDWERX saves one MG wafer per selected wafer
    Every source wafer of lot 73631. Both multi-wafer buttons are displayed.
    Save All creates exactly one new WAFER row with Probing_Sequence -6 per
    selected wafer, each satisfying the die invariants against its own
    source wafer.

    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", all source wafers of lot "73631" and Policy "GDBN-REG-Policy-TP"
    And the user clicks "Calculate Manual GDBN / GDBN-Z"
    Then the Manual GDBN / GDBN-Z header shows the selected lot and wafer counts, Device Name "4670", Test Program Name "PREBAKE" and the policy "GDBN-REG-Policy-TP"
    And the "SAVE ALL TO YIELDWERX" button is displayed
    And the "APPLY OTHER LOTS/WAFERS" button is displayed
    When the user clicks "SAVE ALL TO YIELDWERX"
    Then a success message is shown
    And exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
    And every saved wafer satisfies the GDBN die invariants against its own source wafer

  @TC-GDBN-REG-028 @YWPD-TC-11107 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539 @depends-on:TC-GDBN-REG-015 @known-defect:YWPD-36829 @known-defect:YWPD-36830
  Scenario: TC-GDBN-REG-028 - Verify that APPLY OTHER LOTS/WAFERS applies the Down Grade to every other selected wafer and Save All saves it
    APPLY OTHER LOTS/WAFERS opens no selection window: it applies the Down
    Grade / Scrap Die selection to the other selected lots and wafers in the
    backend and shows "Down Grading applied to all other lots and wafers"
    (QA owner, 2026-11-24). With all source wafers selected, two pass dies
    of lot 73631 wafer 1 are downgraded and applied; after Save All, on every
    saved MG wafer each of those die positions that is a pass die on that
    wafer's own source is GDBN bin 111 / 112 (at least one other wafer must
    have such a position, or the check could not fail), and every MG wafer
    satisfies the die invariants with those positions allowed.

    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", all source wafers and Policy "GDBN-REG-Policy-TP"
    And the user clicks "Calculate Manual GDBN / GDBN-Z"
    And the user downgrades two pass dies of lot "73631" wafer "1" with "Down Grade / Scrap Die"
    And the user clicks "APPLY OTHER LOTS/WAFERS"
    Then APPLY OTHER LOTS/WAFERS reports "Down Grading applied to all other lots and wafers"
    When the user clicks "SAVE ALL TO YIELDWERX"
    Then a success message is shown
    And exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
    And on every saved wafer each downgraded die position that is a pass die on its own source wafer is bin 111 / 112
    And every saved wafer satisfies the GDBN die invariants against its own source wafer, allowing the downgraded dies

  @TC-GDBN-REG-029 @YWPD-TC-11108 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539 @depends-on:TC-GDBN-REG-015
  Scenario: TC-GDBN-REG-029 - Verify that Down Grade / Scrap Die followed by APPLY OTHER LOTS/WAFERS and SAVE ALL TO YIELDWERX saves without an error
    Asserts the requirement; on 4.2.27.22021 Save All raises an
    "object reference" exception (YWPD-26940), so this is expected to fail
    until that defect is fixed. Expected: no error, the two downgraded dies
    are bin 111 on the saved MG wafer of lot 73631 wafer 1, and every selected
    source wafer gets an MG wafer (APPLY OTHER LOTS/WAFERS acts in the backend
    on the selected wafers; QA owner, 2026-11-24).

    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", all source wafers and Policy "GDBN-REG-Policy-TP"
    And the user clicks "Calculate Manual GDBN / GDBN-Z"
    And the user downgrades two pass dies of lot "73631" wafer "1" with "Down Grade / Scrap Die"
    And the user clicks "APPLY OTHER LOTS/WAFERS"
    And the user clicks "SAVE ALL TO YIELDWERX"
    Then a success message is shown and no error message is shown
    And both downgraded dies are bin 111 on the new Probing_Sequence -6 wafer of lot "73631" wafer "1"
    And exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
