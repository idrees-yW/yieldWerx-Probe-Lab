@module:pat @suite:pat-regression @realtime-upload
Feature: PAT automation on newly uploaded data (real-time upload)
  Every scenario here needs new wafer data loaded while an automation is on
  (desktop upload process / real-time loader), so the whole feature is tagged
  "realtime-upload" and runs as a separate, later step — never in the
  historical-data regression run. Upload files are chosen at that stage; the
  oracle is the same as 06/07, computed from the newly loaded die rows.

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
  The objective of this test case is to confirm that a file uploaded while automation is still working through historical wafers is picked up too, including a file that adds parameters the earlier data lacks.

    Given "PAT-REG-CX-POL-DYNAMIC-TP" is automated with "Yes" and is still processing lots 73631 and 73632
    When a CUSTOMER X / 4670 / PREBAKE file <file> is uploaded into lot 73631 under a new wafer id
    And the PAT service has finished processing
    Then every final source wafer of lots 73631 and 73632, including the uploaded wafer, has exactly one P wafer
    And the uploaded wafer's P wafer Good_Count equals the per-wafer dynamic oracle for T1
    And the PAT service log for the run contains no error entry

    Examples:
      | variant                | file                                                          |
      | same parameters        | with the same parameters as lots 73631/73632                  |
      | additional parameters  | that adds parameters not present in lots 73631/73632          |

  @TC-PAT-REG-045 @YWPD-TC-11072 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @covers:YWPD-TC-3006 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-045 - Verify that adding a re-probe to a wafer the service is processing logs an error and does not stop automation
  The objective of this test case is to confirm the service logs the conflict for that wafer and keeps processing the others.

    Given "PAT-REG-CX-POL-DYNAMIC-TP" is automated with "Yes" and the service is processing a wafer X
    When a re-probe of wafer X is uploaded
    Then the PAT service log records an error for wafer X
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-DYNAMIC-TP" keeps an automated Status
    And every other final source wafer still gets one P wafer

  @TC-PAT-REG-046 @YWPD-TC-11073 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @desktop-followup @covers:YWPD-TC-3007 @depends-on:TC-PAT-REG-018
  Scenario: TC-PAT-REG-046 - Verify that hard-deleting enqueued wafers logs errors and creates no P wafer for them
  The objective of this test case is to confirm that wafers deleted while queued are reported in the log and skipped. The hard delete is done with the desktop Delete Data function.

    Given "PAT-REG-CX-POL-DYNAMIC-TP" is automated with "Yes" and wafers of a new upload are enqueued
    When those enqueued wafers are hard-deleted
    Then the PAT service log records an error for each deleted wafer
    And no P wafer exists for any deleted wafer
    And PAT_AutomateBusinessRules for "PAT-REG-CX-POL-DYNAMIC-TP" keeps an automated Status

  @TC-PAT-REG-047 @YWPD-TC-11074 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @realtime-upload @desktop-followup @covers:YWPD-TC-4893 @depends-on:TC-PAT-REG-019 @cross-module:GDBN
  Scenario: TC-PAT-REG-047 - Verify that PAT and GDBN/GDBN-Z automations both generate wafers during a large real-time load without exceptions
  The objective of this test case is to confirm that with a PAT and a GDBN/GDBN-Z automation on the same facility, a large real-time upload yields P, G and Z wafers and no exception in web, PAT or GDBN logs.

    Given "PAT-REG-CX-POL-DYNAMIC-DEV" is automated with "Yes"
    And a suite GDBN/GDBN-Z policy for the same facility is automated with "Yes"
    When a large data set for CUSTOMER X / 4670 is loaded through the real-time upload process
    And both services have finished processing
    Then every final source wafer of the load has one P wafer (-2), one G wafer (-3) and one Z wafer (-4)
    And PAT_Dashboard and GDBN_Dashboard hold one "WAFER_CREATED" row per generated wafer
    And the web, PAT and GDBN log files written during the load contain no exception
