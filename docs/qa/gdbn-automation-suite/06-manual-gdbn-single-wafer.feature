Feature: Manual GDBN / GDBN-Z — one wafer and all source wafers
  Consolidated regression for "GDBN / GDBN-Z > Manual GDBN / GDBN-Z" on
  CUSTOMER X / WAFER SORT / 4670 / PREBAKE. Every function runs twice
  (QA owner, 2026-11-24):
    - one wafer:          lot 73631, wafer 1
    - all source wafers:  every active source wafer of every lot the
                          selection criteria offer for PREBAKE, read from the
                          database at run time (today lots 73631 and 73632,
                          10 wafers each = 20), never hard-coded.
  With one wafer selected "SAVE ALL TO YIELDWERX" and "APPLY OTHER
  LOTS/WAFERS" must NOT appear and the wafer is saved with "SAVE TO
  YIELDWERX"; with more than one wafer both appear and the wafers are saved
  with "SAVE ALL TO YIELDWERX" (user-confirmed rule). "Minimum Wafer to Run
  GDBN-Z" applies only to automated policies; it has no effect on Manual
  GDBN / GDBN-Z (QA owner, 2026-11-24).

  Independent oracle used by every "satisfies the GDBN die invariants" step
  (computed from the database, never from the screen), per saved wafer
  against its own source wafer:
    1. the new WAFER row has the stated Probing_Sequence (-6 MG, -7 MZ)
    2. Total_Unique_Dies equals the source wafer's Total_Unique_Dies
    3. per die (X,Y) in prebake_001: the bin is unchanged, OR the source die
       was a pass die and the new die is the rule's GDBN bin (111; GDBN-Z
       113 for MZ) — no other change exists
    4. Good_Count = source Good_Count - number of dies changed
    5. Yield = Good_Count / Total_Unique_Dies x 100, to the stored precision
    6. BIN_SUMMARY for the new wafer: the GDBN bin count = source count +
       changed dies, and the counts sum to Total_Unique_Dies
  For MZ the "source" is the MG wafer of the same source wafer it was built from.

  Results checked against the desktop Bin Wafer Map report (YWPD-TC-539
  steps 10-17) are out of scope for this web suite: @desktop-followup.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-019 @YWPD-TC-11098 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539,YWPD-TC-8626,YWPD-TC-7417 @desktop-followup @depends-on:TC-GDBN-REG-015 @depends-on:TC-GDBN-REG-016
  Scenario Outline: TC-GDBN-REG-019 - Verify that Manual GDBN on <wafers> with the <level> policy saves one MG wafer per selected wafer with Probing_Sequence -6 and correct yield
    Calculate, check the header and the multi-wafer button rule, then save.
    Every MG wafer must satisfy every die invariant against its own source
    wafer. YWPD-TC-7417: the Yield on the Stats panel must equal Pass Dies /
    Total IncludeInYield Dies x 100 for the wafer the page displays, where
    Total IncludeInYield is counted from the device map (Probe Dies + Not
    Probe Dies + Exclude From Assembly Dies, per the source case — see open
    question Q7). WAFER SORT is not "Final Test", so no work-center message
    appears (YWPD-TC-8626).

    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", <wafers> and Policy "<policy>"
    And the user clicks "Calculate Manual GDBN / GDBN-Z"
    Then no work-center restriction message is shown
    And the Manual GDBN / GDBN-Z header shows the selected lot and wafer counts, Device Name "4670", Test Program Name "PREBAKE" and the policy "<policy>"
    And the "SFM Wafer", "Binary Wafer" and "Bin Wafer" charts are displayed
    And the "SAVE ALL TO YIELDWERX" button is <multi-wafer buttons>
    And the "APPLY OTHER LOTS/WAFERS" button is <multi-wafer buttons>
    And the Stats yield equals pass dies divided by the IncludeInYield die count from the device map, times 100
    When the user clicks "<save>"
    Then a success message is shown
    And exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
    And every saved wafer satisfies the GDBN die invariants against its own source wafer

    # Run 2026-12-08 (as on 2026-11-24): the wafer "1" rows pass - YWPD-36811 (no SFM threshold search) does not change
    # wafer 1's result - so the known-defect tag sits only on the rows the defect affects.
    Examples: unaffected by YWPD-36811
      | level        | policy             | wafers                | multi-wafer buttons | save                  |
      | Test Program | GDBN-REG-Policy-TP | lot "73631" wafer "1" | not displayed       | SAVE TO YIELDWERX     |
      | Device       | GDBN-REG-Policy-DL | lot "73631" wafer "1" | not displayed       | SAVE TO YIELDWERX     |

    @known-defect:YWPD-36811
    Examples: affected by YWPD-36811
      | level        | policy             | wafers                | multi-wafer buttons | save                  |
      | Test Program | GDBN-REG-Policy-TP | lot "73631" wafer "2" | not displayed       | SAVE TO YIELDWERX     |
      | Test Program | GDBN-REG-Policy-TP | all source wafers     | displayed           | SAVE ALL TO YIELDWERX |
      | Device       | GDBN-REG-Policy-DL | all source wafers     | displayed           | SAVE ALL TO YIELDWERX |

  @TC-GDBN-REG-020 @YWPD-TC-11099 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539 @desktop-followup @depends-on:TC-GDBN-REG-019
  Scenario Outline: TC-GDBN-REG-020 - Verify that saving from All GDBN-Z Wafers on <wafers> creates one MZ wafer per selected wafer with Probing_Sequence -7
    The All GDBN-Z Wafers window must list every selected wafer. Its "SAVE
    TO YIELDWERX" creates one MZ wafer per selected wafer, each checked
    against the MG wafer of the same source wafer (saved by
    TC-GDBN-REG-019).

    Given a Manual GDBN / GDBN-Z result is open for <wafers> with policy "GDBN-REG-Policy-TP"
    When the user clicks "GDBN-Z" under "GDBN Rule Details"
    Then the GDBN-Z wafer window shows its header and a die tooltip on hover
    When the user clicks "ALL GDBN-Z WAFERS"
    Then the All GDBN-Z Wafers window lists every selected wafer
    When the user clicks "SAVE TO YIELDWERX" in the All GDBN-Z Wafers window
    Then a success message is shown
    And exactly one new WAFER row with Probing_Sequence -7 and IsActive = 1 exists for every selected wafer
    And every saved MZ wafer satisfies the GDBN die invariants against the latest MG wafer of its source wafer

    Examples:
      | wafers                |
      | lot "73631" wafer "1" |
      | all source wafers     |

  @TC-GDBN-REG-021 @YWPD-TC-11100 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539,YWPD-TC-4880 @depends-on:TC-GDBN-REG-015
  Scenario Outline: TC-GDBN-REG-021 - Verify that every Manual GDBN / GDBN-Z detail panel opens on <wafers> and Rule Details shows the rule's stored values
    Each panel under "GDBN Rule Details" and "GDBN-Z" must open with
    content. "Rule Details" shows every field of the policy's rule in
    read-only boxes; each must equal the active GDBN_Rules row (restored
    2026-11-24 once the test could read the boxes). Zoom on the Die Loss chart must narrow its visible axis
    range (YWPD-TC-4880).

    Given a Manual GDBN / GDBN-Z result is open for <wafers> with policy "GDBN-REG-Policy-TP"
    Then each of these panels opens with content when clicked:
      | panel                  |
      | SFM Raw Data Details   |
      | All Wafers             |
      | SFM Wafer Map          |
      | Rule Details           |
      | SFM Summary            |
      | Filter Iteration Info  |
      | Stats                  |
      | Legend                 |
    And "Rule Details" shows the stored GDBN_Rules values of rule "GDBN-REG-Rule-TP"
    And the GDBN / GDBN-Z Rules list in the left column contains "GDBN-REG-Rule-TP" with an "Edit" action
    And the GDBN / GDBN-Z Bin Colors list in the left column has one entry per active GDBN_BinColors row
    And the right column shows "Die Loss", "BY Wafer, Pass and Fail Count (Fail By Failure Type)" and "BY Lot, Pass and Fail Count (Fail By Failure Type)"
    When the user clicks "GDBN-Z" and then "All SFM Wafers"
    Then the All SFM Wafers window shows its header, a die tooltip on hover and a Legend
    When the user closes the All SFM Wafers and GDBN-Z windows
    And the user zooms in on the "Die Loss" chart
    Then the visible axis range of the "Die Loss" chart is narrower than before the zoom

    Examples:
      | wafers                |
      | lot "73631" wafer "1" |
      | all source wafers     |

  @TC-GDBN-REG-022 @YWPD-TC-11101 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539 @not-implemented @skip @depends-on:TC-GDBN-REG-015
  Scenario Outline: TC-GDBN-REG-022 - Verify that Export, PRINT MAP TO EXPORT and GENERATE ASSEMBLY MAP produce their outputs on <wafers>
    "Export" downloads one PNG per chart displayed; "PRINT MAP TO EXPORT"
    downloads a non-empty file; "GENERATE ASSEMBLY MAP" reports success.
    NOT IMPLEMENTED on 4.2.27.22023: "PRINT MAP TO EXPORT", "GENERATE ASSEMBLY
    MAP" and "PRINT/ EXPORT ALL" are intentionally disabled (QA owner,
    2026-11-24). Skipped, not failed, until the controls are enabled.

    Given a Manual GDBN / GDBN-Z result is open for <wafers> with policy "GDBN-REG-Policy-TP"
    When the user clicks "Export"
    Then the download contains one PNG file per chart displayed on the Manual GDBN / GDBN-Z window
    When the user clicks "PRINT MAP TO EXPORT"
    Then a non-empty file is downloaded
    When the user clicks "GENERATE ASSEMBLY MAP"
    Then a success message is shown

    Examples:
      | wafers                |
      | lot "73631" wafer "1" |
      | all source wafers     |

  @TC-GDBN-REG-023 @YWPD-TC-11102 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-539,YWPD-TC-4880 @depends-on:TC-GDBN-REG-019
  Scenario Outline: TC-GDBN-REG-023 - Verify that Down Grade / Scrap Die on <wafers> downgrades exactly the selected pass dies
    Two pass dies of the first selected wafer (lot 73631 wafer 1), read from
    the MG wafer TC-GDBN-REG-019 saved for it, are selected. GDBN Failed Bin Number / GDBN Soft
    Failed Bin Number are read-only in the Down Grade / Scrap Die window. After downgrade
    and save, the new MG wafer of lot 73631 wafer 1 has those two dies at
    bin 111 in addition to the calculated ones, so its Good_Count is 2 lower
    than the MG wafer TC-GDBN-REG-019 saved (same wafer and policy), and
    every saved MG wafer satisfies the die invariants.

    Given a Manual GDBN / GDBN-Z result is open for <wafers> with policy "GDBN-REG-Policy-TP"
    And two dies that are pass dies after calculation are chosen from the database
    When the user clicks "Down Grade / Scrap Die"
    Then the "GDBN Failed Bin Number" and "GDBN Soft Failed Bin Number" fields cannot be edited
    When the user selects the two chosen dies and clicks "Down Grade / Scrap Die"
    Then a success message is shown and the Manual GDBN / GDBN-Z main window is displayed
    When the user clicks "<save>"
    Then exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
    And both chosen dies are bin 111 on the new wafer
    And the new wafer's Good_Count is exactly 2 lower than the MG wafer saved by TC-GDBN-REG-019 for policy "GDBN-REG-Policy-TP"

    Examples:
      | wafers                | save                  |
      | lot "73631" wafer "1" | SAVE TO YIELDWERX     |
      | all source wafers     | SAVE ALL TO YIELDWERX |

  @TC-GDBN-REG-024 @YWPD-TC-11103 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8625 @confirm @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-024 - Verify that Manual GDBN / GDBN-Z does not offer the Final Test facility
    Final Test data exists on 4.2.27.22021 (facility "FINAL TEST", work
    center "FINAL TEST", device MP6908GJ, lots S766473_8_2410300453_FT / _FT1 /
    _FT2 / _RT1). Manual GDBN / GDBN-Z blocks Final Test by not offering that
    facility at all (QA owner, 2026-11-17: intended behaviour); it offers the
    wafer-sort facility CUSTOMER X. The page also shows the note "Manual GDBN /
    GDBN-Z calculation cannot be performed on 'Final Test' work center."
    No wafer can be selected here (the facility is not offered), so this case
    has no one-wafer / all-wafers variant.

    Given Final Test lots exist for Facility "FINAL TEST" Work Center "FINAL TEST"
    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    Then the Facility list offers "CUSTOMER X" and does not offer "FINAL TEST"
    And the page shows the note "Note: Manual GDBN / GDBN-Z calculation cannot be performed on 'Final Test' work center."

  @TC-GDBN-REG-025 @YWPD-TC-11104 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-547 @depends-on:TC-GDBN-REG-017 @depends-on:TC-GDBN-REG-011
  Scenario Outline: TC-GDBN-REG-025 - Verify that editing the rule from the Manual GDBN / GDBN-Z window on <wafers> saves it and refreshes the result
    Uses policy "GDBN-REG-Policy-Edited" (rule "GDBN-REG-Rule-Repeater").
    Changing the Gross threshold from the window's own Edit action must save
    the rule (GDBN_Rules updated) and the refreshed "Rule Details" must show
    the new value, without leaving the Manual GDBN / GDBN-Z window. The
    one-wafer row sets 0.35 and the all-wafers row 0.4, so each row changes
    the stored value.

    Given a Manual GDBN / GDBN-Z result is open for <wafers> with policy "GDBN-REG-Policy-Edited"
    When the user clicks "Edit" for "GDBN-REG-Rule-Repeater" in the left column GDBN / GDBN-Z Rules list
    And the user changes "Initial SFM Gross Filtering Threshold" to "<gross>"
    And the GDBN-Z bin lookup has completed
    And the user clicks "Save" on the Create GDBN / GDBN-Z Rule window and accepts any version prompt
    Then the Manual GDBN / GDBN-Z window is refreshed with regenerated charts
    And "Rule Details" shows Initial SFM Gross Filtering Threshold "<gross>"
    And the GDBN / GDBN-Z Rules page Edit window for rule "GDBN-REG-Rule-Repeater" shows Initial SFM Gross Filtering Threshold "<gross>"
    And the active GDBN_Rules row named "GDBN-REG-Rule-Repeater" stores Gross threshold <gross>

    Examples:
      | wafers                | gross |
      | lot "73631" wafer "1" | 0.35  |
      | all source wafers     | 0.4   |

  @TC-GDBN-REG-026 @YWPD-TC-11105 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6664 @depends-on:TC-GDBN-REG-015 @depends-on:TC-GDBN-REG-012
  Scenario Outline: TC-GDBN-REG-026 - Verify that a rule with Specific Bin/s is honoured by every GDBN wafer saved from <wafers>
    Rule "GDBN-REG-Rule-SkipDetect" uses Bin Selection "Bin(s) to Pass" with
    "Specific Bin/s (optional) :" = "2, 4 to 6" (TC-GDBN-REG-012); bin 8 is
    not in it. "Bin(s) to Pass: 2, 4 to 6" makes bins 2, 4, 5 and 6 good dies
    for GDBN, so a die of those bins in a bad neighbourhood is re-binned to
    111 although it was a fail die (QA owner, 2026-11-24). Independent check
    on every saved MG wafer: no die whose source bin is 8 changed; every
    changed die was a pass die or a die of bins 2, 4 to 6 and is now bin
    111 / 112; the re-binned dies are exactly the SFM oracle's; and the
    general die invariants hold (Good_Count drops only for re-binned pass dies).
    Build 4.2.27.22021 has no "Bins to Skip" / "Bins to Detect" (YWPD-21271);
    that behaviour will be automated on the build where YWPD-21271 has been tested.

    When the user opens "Manual GDBN / GDBN-Z" under the "GDBN / GDBN-Z" menu
    And the user selects Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "PREBAKE", <wafers> and Policy "GDBN-REG-Policy-SkipDetect"
    And the user clicks "Calculate Manual GDBN / GDBN-Z"
    And the user clicks "<save>"
    Then exactly one new WAFER row with Probing_Sequence -6 and IsActive = 1 exists for every selected wafer
    And every saved wafer satisfies the GDBN die invariants against its own source wafer
    And no die whose source bin is 8 has a different bin on any saved wafer

    Examples:
      | wafers                | save                  |
      | lot "73631" wafer "1" | SAVE TO YIELDWERX     |
      | all source wafers     | SAVE ALL TO YIELDWERX |
