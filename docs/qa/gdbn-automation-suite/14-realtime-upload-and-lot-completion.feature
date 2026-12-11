Feature: Real-time upload, GDBN-Z Lot Completion trigger and MES / WIP integration (YWPD-19418)
  Consolidated regression for behaviour that needs NEW data to arrive or the
  desktop / service configuration to change: automation's "No" option,
  the GDBN-Z "LOT Completion" trigger driven by LOT.WIP, the WIP and
  leftover services, and MES lot data (MESLOTINFO). This is the later step
  of the suite: every scenario except TC-GDBN-REG-043 carries the
  realtime-upload tag, and the ones whose setup or check lives in the desktop
  application or yieldWerx.exe.config are also @desktop-followup. They are
  kept here so the design is complete; they are not part of the first
  automated cycle.

  TC-GDBN-REG-044, 045, 047 and 048 need the MES feed (MES reporting lot
  data into MESLOTINFO). They carry @mes-integration and @confirm until it
  is confirmed that an MES / HTKS feed is available in the test environment
  (README Q12). No MES mock is designed. The MPS-HTKS Split LOT behaviour of
  YWPD-22649 is in 15-mps-htks-split-lot-gdbnz.

  TC-GDBN-REG-043 needs no upload: it runs on the existing CUSTOMER X
  POSTBAKE wafers, whose lots have LOT.WIP = 0, and proves the negative.

  Fixtures: rule "GDBN-REG-Rule-LotComp" (as GDBN-REG-Rule-TP but Test
  Program POSTBAKE and GDBN-Z trigger "LOT Completion"), policy
  "GDBN-REG-Policy-LotComp". Uploads re-upload an existing CUSTOMER X wafer
  under the lot's next free wafer id (named RT1, RT2 ... in the steps and resolved at run time; nothing is hardcoded) in the same facility, work center, device,
  test program and lot (QA owner, 2026-11-24); the uploaded wafers are
  deleted by the final cleanup. The deferred scenarios below still name the
  earlier "GDBN-REG-LOT-{run}" design and are amended when automated.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-042 @YWPD-TC-11121 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-555 @realtime-upload @depends-on:TC-GDBN-REG-015 @depends-on:TC-GDBN-REG-037
  Scenario: TC-GDBN-REG-042 - Verify that automating with No skips historical wafers and processes only a wafer uploaded afterwards
    After "No", no G wafer is created for the 20 historical wafers; after
    lot 73631 wafer 1 is re-uploaded under the lot's next free wafer id (RT1) (same
    facility, work center, device, test program and lot; QA owner,
    2026-11-24), exactly one G (-3) wafer is created for it, satisfying the
    die invariants against the uploaded wafer.
    Only one automation per device / test program may be active at a time
    (QA owner, 2026-11-17): this scenario removes its own automation at the end.

    Given the Automate Business Policy Rule for "GDBN-REG-Policy-TP" exists unautomated
    When the user ticks its checkbox and clicks "No" on the "Confirmation Required" popup
    Then a success message confirms the policy has been automated
    And no new Probing_Sequence -3 wafer is created for lots "73631, 73632" after the automation timestamp within the polling window
    When one CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafer of lot "73631" is uploaded again under the new wafer id "RT1"
    Then exactly one active Probing_Sequence -3 wafer is created for lot "73631" wafer "RT1"
    And it satisfies the GDBN die invariants against the uploaded wafer
    When the user un-automates and deletes the Automate Business Policy Rule for "GDBN-REG-Policy-TP"
    Then no active GDBN_AutomateBusinessRules row exists for policy "GDBN-REG-Policy-TP"

  @TC-GDBN-REG-043 @YWPD-TC-11122 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-6367 @independent
  Scenario: TC-GDBN-REG-043 - Verify that with the LOT Completion trigger and LOT.WIP = 0 G wafers are created but no GDBN-Z wafer
    Only one automation per device / test program may be active at a time
    (QA owner, 2026-11-17): this scenario removes its own automation at the end.

    Given LOT.WIP is 0 for CUSTOMER X lots "73631, 73632"
    And the rule "GDBN-REG-Rule-LotComp" with GDBN-Z trigger "LOT Completion" and policy "GDBN-REG-Policy-LotComp" exist for Test Program "POSTBAKE"
    When the user automates "GDBN-REG-Policy-LotComp" for Facility "CUSTOMER X", Work Center "WAFER SORT", Device "4670", Test Program "POSTBAKE" with "Yes"
    Then each of the 20 POSTBAKE source wafers of lots "73631, 73632" gets exactly one active Probing_Sequence -3 wafer
    And no Probing_Sequence -4 wafer is created for the POSTBAKE wafers of lots "73631, 73632" within the polling window
    And no GDBN_Dashboard row with RecordType "GDBNZ" and Status "GDBNZ_WAFER_CREATED" exists for policy "GDBN-REG-Policy-LotComp"
    When the user un-automates and deletes the Automate Business Policy Rule for "GDBN-REG-Policy-LotComp"
    Then no active GDBN_AutomateBusinessRules row exists for policy "GDBN-REG-Policy-LotComp"

  @TC-GDBN-REG-064 @YWPD-TC-12148 @testtype:e2e @automated @release:4.2.27.22023 @automated-by:Muhammad-Idrees @covers:YWPD-TC-555 @realtime-upload @depends-on:TC-GDBN-REG-033
  Scenario: TC-GDBN-REG-064 - Verify that a wafer uploaded in real time after automating with Yes on historical data gets one G and one active Z wafer while the historical wafers keep theirs
    Real-time GDBN / GDBN-Z on the basis of historical data (QA owner,
    2026-12-01): "GDBN-REG-Policy-TP" is automated with "Yes" (TC-GDBN-REG-033),
    so every historical source wafer of lots 73631 and 73632 already has its
    G and active Z wafer. Lot 73631 wafer 1 is then re-uploaded under the lot's next free wafer id (RT2) (same facility, work center, device, test program and lot).
    Web wafers must exist for the historical wafers AND the uploaded wafer.
    Multi-probe rule (QA owner, 2026-12-01): a web wafer is built on the
    final probe — the merged wafer "M" (Probing_Sequence -1) of a
    multi-probed wafer, probe 1 otherwise; it is a G (-3) / Z (-4) wafer
    either way.

    Given the Automate Business Policy Rule for "GDBN-REG-Policy-TP" is automated with "Yes" and every source wafer of lots "73631, 73632" has a G and an active Z wafer
    When one CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafer of lot "73631" is uploaded again under the new wafer id "RT2"
    Then exactly one active Probing_Sequence -3 wafer is created for lot "73631" wafer "RT2"
    And it satisfies the GDBN die invariants against the uploaded wafer
    And exactly one active Probing_Sequence -4 wafer is created for lot "73631" wafer "RT2"
    And every historical source wafer of lots "73631, 73632" still has exactly one active GDBN and GDBN-Z wafer on its final probe

  @TC-GDBN-REG-065 @YWPD-TC-12149 @testtype:e2e @automated @release:4.2.27.22023 @automated-by:Muhammad-Idrees @realtime-upload @depends-on:TC-GDBN-REG-064
  Scenario: TC-GDBN-REG-065 - Verify that a re-probe of a real-time uploaded wafer recreates its GDBN and GDBN-Z wafers on the final (merged) probe
    Multi-probe rule in real time (QA owner, 2026-12-01): the first probe
    uploaded gets a web wafer; when the final probe arrives, the web wafer is
    recreated on the final probe (the merged wafer "M", -1) and the earlier
    one is deleted or deactivated. Wafer 52 of lot 73631 (TC-GDBN-REG-064) has a G wafer from
    its first probe; its re-probe is uploaded under the same wafer id.

    Given the real-time uploaded wafer "RT2" of lot "73631" has an active Probing_Sequence -3 wafer
    When a re-probe of lot "73631" wafer "RT2" is uploaded
    Then exactly one active Probing_Sequence -3 wafer exists for lot "73631" wafer "RT2", built from its merged final probe
    And the Probing_Sequence -3 wafer created from its first probe is no longer active
    And exactly one active Probing_Sequence -4 wafer exists for lot "73631" wafer "RT2", built from its recreated Probing_Sequence -3 wafer
    And GDBN_AutomateBusinessRules still has an active row for policy "GDBN-REG-Policy-TP"
    # Only one automation per device / test program may be active (QA owner, 2026-11-17): the last real-time case removes
    # the automation it used, as TC-GDBN-REG-042 does, so the teardown can delete the policy (run 2026-12-09).
    When the user un-automates and deletes the Automate Business Policy Rule for "GDBN-REG-Policy-TP"
    Then no active GDBN_AutomateBusinessRules row exists for policy "GDBN-REG-Policy-TP"

  @TC-GDBN-REG-044 @YWPD-TC-11123 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-6366,YWPD-TC-6361,YWPD-TC-6364,YWPD-TC-10643 @realtime-upload @desktop-followup @mes-integration @confirm @depends-on:TC-GDBN-REG-043
  Scenario: TC-GDBN-REG-044 - Verify that the LOT Completion trigger creates GDBN-Z wafers only after MES marks the lot complete and LOT.WIP becomes 1
    WIP service enabled (WIPInterval > 0 and RunWIPService = True). When MES
    reports the lot complete, MESLOTINFO.IsCompleted = 1, the WIP service
    sets LOT.WIP = 1, and only then are Z (-4) wafers created — after, never
    before, every G (-3) wafer of the lot. Needs the MES feed. Run with the
    application mode not "HTKS", it is also the YWPD-22649 regression check
    (YWPD-TC-10643) that the standard LOT Completion logic is unchanged and
    the HTKS Split LOT path is not used.

    Given the application mode is not "HTKS"
    And the WIP service is enabled with WIPInterval greater than 0 and RunWIPService = True
    And policy "GDBN-REG-Policy-LotComp" is automated and lot "GDBN-REG-LOT-{run}" has G wafers but LOT.WIP = 0
    When MES reports lot "GDBN-REG-LOT-{run}" as completed
    Then MESLOTINFO.IsCompleted = 1 for lot "GDBN-REG-LOT-{run}"
    And LOT.WIP becomes 1 for lot "GDBN-REG-LOT-{run}" within one WIPInterval
    And each G wafer of lot "GDBN-REG-LOT-{run}" gets exactly one active Probing_Sequence -4 wafer
    And every Z wafer's creation time is later than the latest G wafer's creation time for that lot
    And the GDBN-Z log file has no Split LOT processing entry for lot "GDBN-REG-LOT-{run}"

  @TC-GDBN-REG-045 @YWPD-TC-11124 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-6365 @realtime-upload @desktop-followup @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-045 - Verify that the WIP process does not run when WIPInterval is <interval> and RunWIPService is <service>
    Needs the MES feed to report the lot completed.

    Given yieldWerx.exe.config has WIPInterval "<interval>" and RunWIPService "<service>"
    And MES reports lot "GDBN-REG-LOT-{run}" as completed
    When one WIPInterval of the enabled configuration has elapsed
    Then LOT.WIP stays 0 for lot "GDBN-REG-LOT-{run}"
    And no Probing_Sequence -4 wafer is created for lot "GDBN-REG-LOT-{run}"

    Examples:
      | interval | service |
      | 0        | True    |
      | 1        | False   |
      | 0        | False   |

  @TC-GDBN-REG-046 @YWPD-TC-11125 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-6369 @realtime-upload @desktop-followup @independent
  Scenario: TC-GDBN-REG-046 - Verify that the GDBN-Z leftover process completes Z wafers for completed lots whose Z wafers are missing or partial
    RunLeftoverService = True, LeftoverIntervalMinutes = 15,
    LeftoverLookbackDays = 90. A completed lot (LOT.WIP = 1) with fewer Z
    than G wafers is completed by the leftover scan, so Z count = G count.

    Given the leftover service is enabled with LeftoverIntervalMinutes 15 and LeftoverLookbackDays 90
    And lot "GDBN-REG-LOT-{run}" has LOT.WIP = 1 and fewer active Probing_Sequence -4 wafers than Probing_Sequence -3 wafers
    When one more wafer is uploaded to lot "GDBN-REG-LOT-{run}" and one leftover interval elapses
    Then the uploaded wafer gets one active Probing_Sequence -3 wafer
    And the number of active Probing_Sequence -4 wafers of lot "GDBN-REG-LOT-{run}" equals its number of active Probing_Sequence -3 wafers

  @TC-GDBN-REG-047 @YWPD-TC-11126 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-6352,YWPD-TC-6353,YWPD-TC-6354,YWPD-TC-6363,YWPD-TC-6370 @realtime-upload @desktop-followup @mes-integration @confirm @independent
  Scenario: TC-GDBN-REG-047 - Verify that MES lot data is inserted once per lot and refreshed on every upload without overwriting other columns
    MESIntegration = True. The first upload of a new lot inserts one
    MESLOTINFO row; a second upload of the same lot inserts none and changes
    only IsCompleted, LotCompletedOn and UpdatedDate — every other column
    equals the value read after the first upload. Needs the MES feed.

    Given yieldWerx.exe.config has MESIntegration "True"
    And MESLOTINFO has no row for lot "GDBN-REG-LOT-{run}"
    When a wafer of lot "GDBN-REG-LOT-{run}" is uploaded
    Then MESLOTINFO has exactly one row for lot "GDBN-REG-LOT-{run}"
    And that row is read as the baseline
    When MES changes the lot's completion state and another wafer of lot "GDBN-REG-LOT-{run}" is uploaded
    Then MESLOTINFO still has exactly one row for lot "GDBN-REG-LOT-{run}"
    And IsCompleted, LotCompletedOn and UpdatedDate reflect the latest MES data
    And every other MESLOTINFO column equals the baseline

  @TC-GDBN-REG-048 @YWPD-TC-11127 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-6362 @realtime-upload @desktop-followup @mes-integration @confirm @independent
  Scenario: TC-GDBN-REG-048 - Verify that a file still uploads when the client MES is down and the lot already has MESLOTINFO data
    Needs the MES feed to seed the MESLOTINFO row before it is taken down.

    Given MESLOTINFO has a row for lot "GDBN-REG-LOT-{run}"
    And the client MES is unreachable
    When another wafer of lot "GDBN-REG-LOT-{run}" is uploaded
    Then the upload completes and a new WAFER row exists for that wafer
    And the MESLOTINFO row for lot "GDBN-REG-LOT-{run}" is unchanged
