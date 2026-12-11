@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation @realtime-upload
Feature: SPC real time — which templates get a point, failing wafers, re-probe, Yield By Lot and Parametric templates
  Coverage inventory G2–G6, H2, plus the Yield By Lot and Parametric Trend
  real-time paths. Owner's flow: template created on the desktop, View Chart
  (Live), wafer uploaded through the Upload Service, SPC log watched, chart
  refreshed. YWPD-38827: with two or more Live templates the point is dropped,
  so each case keeps only ONE Live template (QA owner's 271/272 must be paused
  or rejected by the owner first). Wafer ids are the lot's next free id.

  Background:
    Given the user is logged in to yieldWerx Web
    And exactly one SPC template is Live

  @TC-SPC-REG-076 @testtype:e2e
  Scenario: TC-SPC-REG-076 - Verify that a "Ready For Approval" template gets no real-time point
  The objective of this test case is to confirm that only Live templates are processed (QA owner 2026-12-03).

    Given a second matching template is "Ready For Approval"
    When a wafer is uploaded through the Upload Service
    Then the Live template gets one point and the "Ready For Approval" template gets none

  @TC-SPC-REG-077 @testtype:e2e
  Scenario: TC-SPC-REG-077 - Verify that a rejected template gets no real-time point and no alert
  The objective of this test case is to confirm that Reject stops processing.

    Given a matching template is "Rejected"
    When a wafer below the Rule9 limit is uploaded
    Then the rejected template gets no point and no alert

  @TC-SPC-REG-078 @testtype:e2e
  Scenario Outline: TC-SPC-REG-078 - Verify that a wafer of "<other>" adds no point to the template
  The objective of this test case is to confirm that the metadata must match (Facility, Work Center, Device, Test Program).

    When a wafer of "<other>" is uploaded
    Then the Live template's points are unchanged

    Examples:
      | other                               |
      | a test program excluded by the template |
      | another device                      |

  @TC-SPC-REG-079 @testtype:e2e
  Scenario: TC-SPC-REG-079 - Verify that a wafer below the Rule9 limit adds a failing point, raises "Failed" and records the alert
  The objective of this test case is to confirm the failure path in real time.

    When a wafer whose die-table yield is below the Rule9 limit is uploaded
    Then the new point is marked failing, "Failure Occurrences" and the grid's "Failed" grow by one
    And the failure is listed in the Failure Summary
    And the SPC log shows the point "is FAIL" and the alert is recorded (the e-mail itself is TC-020, manual)

  @TC-SPC-REG-080 @testtype:e2e
  Scenario: TC-SPC-REG-080 - Verify that a re-probe of an uploaded wafer replaces its point instead of adding one
  The objective of this test case is to confirm the multi-probe rule: the final (merged) probe wins.

    Given a wafer was uploaded and has its point
    When the same wafer is uploaded again as a re-probe
    Then the chart has one point for the wafer, with the yield of the merged final probe from the die table

  @TC-SPC-REG-081 @testtype:e2e @depends-on:TC-SPC-REG-002
  Scenario: TC-SPC-REG-081 - Verify that a wafer uploaded to a lot updates the lot's point of a Yield By Lot template
  The objective of this test case is to confirm the lot path: the existing lot point is recomputed, no new point is added.

    Given the Yield By Lot template is the only Live template
    When a wafer of lot "73631" is uploaded
    Then the lot point equals the summed Passed / Total Units of the lot including the new wafer, and the number of points is unchanged

  @TC-SPC-REG-082 @testtype:e2e @depends-on:TC-SPC-REG-003
  Scenario: TC-SPC-REG-082 - Verify that an uploaded wafer adds a point to a Parametric Trend template
  The objective of this test case is to confirm real time for a Parametric template.

    Given one Parametric Trend template grouped by Wafer is the only Live template
    When a wafer is uploaded
    Then one point is added, equal to the mean of the wafer's die values of that parameter, judged against the stored UCL/LCL

  @TC-SPC-REG-083 @testtype:e2e
  Scenario: TC-SPC-REG-083 - Verify that no alert is recorded when every uploaded point passes
  The objective of this test case is to confirm that a passing wafer raises nothing.

    When a wafer whose yield is above the Rule9 limit is uploaded
    Then the point is passing, "Failure Occurrences" is unchanged and no alert is recorded
