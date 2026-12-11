@module:spc @suite:spc-regression
Feature: SPC alert e-mail content
  Needs the alert mailbox. On yW_idrees_19_license2 the SMTP login is failing
  (web log 2026-11-27: "535 5.7.139 Authentication unsuccessful" for every SBL/SYL
  alert), so no alert e-mail can be received until the environment's SMTP
  credentials are fixed.

  @TC-SPC-REG-020 @YWPD-TC-12146 @testtype:e2e @manual @automation-deferred @covers:YWPD-TC-8773 @depends-on:TC-SPC-REG-001
  Scenario: TC-SPC-REG-020 - Verify that the SPC alert e-mail of a "Yield By Wafer/Screen" template shows the real UCL value, not zero
  The objective of this test case is to confirm that the alert e-mail details carry the chart's UCL.

    Given the SPC template "SPC-REG-CX-YBW" was created with "Generate SPC alerts on historical chart data" checked and the owner's address as recipient
    When the owner opens the SPC alert e-mail received for "SPC-REG-CX-YBW"
    Then the UCL in the e-mail details equals the UCL drawn on the chart and is not zero
