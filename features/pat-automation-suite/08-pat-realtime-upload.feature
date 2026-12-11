@module:pat @suite:pat-regression @realtime-upload
Feature: PAT automation on newly uploaded data (real-time upload)
  Every scenario here needs new wafer data loaded while an automation is on
  (desktop upload process / real-time loader), so the whole feature is tagged
  "realtime-upload" and runs as a separate, later step — never in the
  historical-data regression run. Upload files are chosen at that stage; the
  oracle is the same as 06/07, computed from the newly loaded die rows.
  Real-time scenarios 044-047 run on the basis of historical data: the policy
  is automated with "Yes", so the historical wafers get their web wafers
  first, and then new data is uploaded into the same facility; web wafers
  must exist for the historical wafers AND for every real-time upload (QA
  owner, 2026-12-01). TC-043 stays the dedicated "No" option case.
  Multi-probe rule (QA owner, 2026-12-01, all web modules): the web wafer is
  built on the final probe — the merged wafer "M" (Probing_Sequence -1) for
  a multi-probed wafer, probe 1 otherwise; it is a normal P wafer (-2) either
  way. In real time the first probe uploaded gets a web wafer; when the
  final probe arrives the web wafer is recreated on it and the earlier one
  is deleted or deactivated.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "Automate Business Rules"

  @TC-PAT-REG-043 @YWPD-TC-11070 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @covers:YWPD-TC-398,YWPD-TC-3004 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-043 - Verify that a rule automated with "No" processes only wafers uploaded after it was automated
  The objective of this test case is to confirm the "new data only" half of the No option: historical wafers stay unprocessed and every newly uploaded PREBAKE wafer gets one P wafer equal to the oracle.
  Real-time data is an existing wafer re-uploaded under a new wafer id into the same facility, work center, device, test program and lot (QA owner, 2026-11-24).

    Given "PAT-REG-CX-POL-STATIC-TP" is automated with "No" and no P wafer exists for lots 73631 and 73632
    When CUSTOMER X / WAFER SORT / 4670 / PREBAKE wafer "1" of lot "73631" is uploaded again under the new wafer id "61"
    And the PAT service has finished processing the uploaded wafer
    Then exactly one new P wafer (Probing_Sequence -2) exists, for lot "73631" wafer "61"
    And its Good_Count and Yield equal the static-seed oracle for the uploaded wafer
    And no P wafer exists for any historical wafer of lots 73631 and 73632

  @TC-PAT-REG-044 @YWPD-TC-11071 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @covers:YWPD-TC-3008,YWPD-TC-3009 @depends-on:TC-PAT-REG-018
  Scenario Outline: TC-PAT-REG-044 - Verify that data uploaded for the same test program while PAT is in progress is also processed (<variant>)
  The objective of this test case is to confirm that a file uploaded while automation is still processing an earlier real-time upload is picked up too, including a file that adds parameters the earlier data lacks.

    Given "PAT-REG-CX-POL-DYNAMIC-TP" is automated with "Yes" and every historical PREBAKE wafer of lots 73631 and 73632 has its PAT wafer
    And a first real-time upload into lot 73631 is still being processed
    When a CUSTOMER X / 4670 / PREBAKE file <file> is uploaded into lot 73631 under a new wafer id
    And the PAT service has finished processing
    Then every wafer uploaded in real time, including the one uploaded during processing, has exactly one P wafer
    And every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT wafer on its final probe
    And the uploaded wafer's P wafer Good_Count equals the per-wafer dynamic oracle for T1
    And the PAT service log for the run contains no error entry

    Examples:
      | variant                | file                                                          |
      | same parameters        | with the same parameters as lots 73631/73632                  |
      | additional parameters  | that adds parameters not present in lots 73631/73632          |

  @TC-PAT-REG-045 @YWPD-TC-11072 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @covers:YWPD-TC-3006 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-045 - Verify that a re-probe of a real-time uploaded wafer recreates its PAT wafer on the final (merged) probe and does not stop automation
  The objective of this test case is to confirm the multi-probe rule in real time: wafer X first gets a P wafer from its first probe; when its re-probe is uploaded, the merged wafer (M, Probing_Sequence -1) becomes its final probe, the P wafer is recreated on it and the earlier P wafer is deleted or deactivated, while automation keeps running for every other wafer.

    Given "PAT-REG-CX-POL-DYNAMIC-TP" is automated with "Yes" and every historical PREBAKE wafer of lots 73631 and 73632 has its PAT wafer
    And a real-time uploaded wafer X of lot 73631 has its P wafer
    When a re-probe of wafer X is uploaded
    And the PAT service has finished processing the re-probe
    Then wafer X has exactly one active P wafer (Probing_Sequence -2), built from its merged final probe
    And the P wafer created from its first probe is no longer active
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-DYNAMIC-TP" keeps an automated Status
    And every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT wafer on its final probe

  @TC-PAT-REG-046 @YWPD-TC-11073 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @desktop-followup @covers:YWPD-TC-3007 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-046 - Verify that hard-deleting enqueued wafers creates no P wafer for them and does not stop automation
  The objective of this test case is to confirm that wafers deleted while queued are skipped (no P wafer) and automation keeps running; the service-log check is left out for now (QA owner, 2026-12-01: "No need logs for now for this deletion"). The hard delete is done with the desktop Delete Data function (DB mark Wafer_ID = 'delete', then Search and Delete). The service picks a lone upload within about a second, so the uploads are queued behind the historical wafers of a device-level "Yes" automation, and the Delete Data dialog is opened and filled before the upload so only Search, Delete and Yes remain (QA owner, 2026-12-01: automated, deletion time minimized).

    Given the desktop Delete Data dialog is open and prepared for a hard delete
    And "PAT-REG-CX-POL-DYNAMIC-DEV" is automated with "Yes" and the PAT service is processing the historical wafers of lots 73631 and 73632
    And wafers of a new real-time upload are enqueued behind the historical wafers
    When those enqueued wafers are hard-deleted
    Then no P wafer exists for any deleted wafer
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-DYNAMIC-DEV" keeps an automated Status
    And every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT wafer on its final probe

  @TC-PAT-REG-047 @YWPD-TC-11074 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @desktop-followup @covers:YWPD-TC-4893 @depends-on:TC-PAT-REG-019 @cross-module:GDBN
  Scenario: TC-PAT-REG-047 - Verify that PAT and GDBN/GDBN-Z automations both generate wafers during a large real-time load without exceptions
  The objective of this test case is to confirm that with a PAT and a GDBN/GDBN-Z automation on the same facility automated with "Yes" on historical data, a large real-time upload yields P, G and Z wafers for the new wafers while the historical wafers keep theirs and no exception in web, PAT or GDBN logs.

    Given "PAT-REG-CX-POL-DYNAMIC-DEV" is automated with "Yes"
    And a suite GDBN/GDBN-Z policy for the same facility is automated with "Yes"
    And every historical PREBAKE wafer of lots 73631 and 73632 has its PAT, GDBN and GDBN-Z wafers
    When a large data set for CUSTOMER X / 4670 is loaded through the real-time upload process
    And both services have finished processing
    Then every wafer of the real-time load has one P wafer (-2), one G wafer (-3) and one active Z wafer (-4)
    And every historical PREBAKE wafer of lots 73631 and 73632 still has exactly one active PAT, GDBN and GDBN-Z wafer on its final probe
    And PAT_Dashboard and GDBN_Dashboard hold one "WAFER_CREATED" row per generated wafer
    And the web, PAT and GDBN log files written during the load contain no exception
