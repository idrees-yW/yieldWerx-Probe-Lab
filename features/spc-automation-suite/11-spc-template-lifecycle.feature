@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation
Feature: SPC template lifecycle — actions per status, Reject, re-creation
  States: Ready For Approval → (first View Chart) → Live; Ready For Approval →
  (Reject) → Rejected; Live → (Edit Settings saved) → Chart Updated (PAUSED,
  known behaviour). QA owner 2026-12-03: Reject and Deactivate act at once with
  no confirmation (intended); opening a rejected template's chart URL is not a
  bug (YWPD-38505 closed). Coverage inventory C1–C12.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SPC" > "SPC Template"

  @TC-SPC-REG-054 @testtype:e2e @depends-on:TC-SPC-REG-001
  Scenario: TC-SPC-REG-054 - Verify that a "Ready For Approval" template offers exactly "Reject | View Chart"
  The objective of this test case is to confirm the actions of a template that has never been viewed.

    Given a template has RequestStatus "Ready For Approval" in dbo.SpcTemplate
    Then its "Actions" column shows exactly "Reject" and "View Chart"

  @TC-SPC-REG-055 @testtype:e2e @depends-on:TC-SPC-REG-054
  Scenario: TC-SPC-REG-055 - Verify that after the first "View Chart" the template is Live and "Reject" is no longer offered
  The objective of this test case is to confirm the actions of a Live template (QA owner 2026-12-03).

    When the user clicks "View Chart" for the template and returns to the templates tab
    And the user reloads the templates grid
    Then dbo.SpcTemplate.RequestStatus is "Live"
    And its "Actions" column shows "View Chart" and TODO(recon): "Update Settings", and no "Reject"

  @TC-SPC-REG-056 @testtype:e2e @depends-on:TC-SPC-REG-055
  Scenario: TC-SPC-REG-056 - Verify that a second "View Chart" changes nothing
  The objective of this test case is to confirm that viewing a Live chart again keeps it Live and adds no template, limit or point.

    Given the rows of the template in SpcTemplate, SpcTemplateControlLimit and SpcTemplateResult are counted
    When the user clicks "View Chart" for the template again
    Then RequestStatus is still "Live" and the three counts are unchanged

  @TC-SPC-REG-057 @testtype:e2e
  Scenario: TC-SPC-REG-057 - Verify that "Reject" acts at once and stores RequestStatus "Rejected"
  The objective of this test case is to confirm Reject with no confirmation (intended, QA owner 2026-12-03) and its stored status.

    Given a "Ready For Approval" template created by the suite
    When the user clicks "Reject" for it
    Then no confirmation is asked and the template leaves the grid
    And dbo.SpcTemplate.RequestStatus of the template is "Rejected"

  @TC-SPC-REG-058 @testtype:e2e @depends-on:TC-SPC-REG-057
  Scenario: TC-SPC-REG-058 - Verify that a rejected template is shown nowhere in the web
  The objective of this test case is to confirm that the rejected template is absent from every SPC screen (QA owner 2026-12-03).

    Then the rejected template is not listed in the templates grid with any filter
    And it has no chart in "Realtime SPC"
    And it is not on the "SPC Dashboard"
    And it is not offered in the Failure Summary or MR2 reports

  @TC-SPC-REG-059 @testtype:e2e @desktop @depends-on:TC-SPC-REG-057
  Scenario: TC-SPC-REG-059 - Verify that after Reject a template with the same selection can be created and goes through the lifecycle again
  The objective of this test case is to confirm that a rejected template does not block a new one (QA owner 2026-12-03).

    When the user creates a template with the same selection on the desktop
    Then it is created without "SPC Template already Exists!" or TODO(recon) that message
    And its first "View Chart" makes it Live with the points of the oracle

  @TC-SPC-REG-060 @testtype:e2e @depends-on:TC-SPC-REG-003
  Scenario: TC-SPC-REG-060 - Verify that rejecting one of two templates of the same device leaves the other unchanged
  The objective of this test case is to confirm that Reject acts on one template only.

    Given two "Ready For Approval" Parametric Trend templates of device "4670"
    When the user rejects one of them
    Then the other keeps its RequestStatus, its row values and its place in the grid
