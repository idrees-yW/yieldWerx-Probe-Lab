Feature: PAT on GDBN / GDBN-Z source wafers (YWPW-24066)
  Consolidated regression for the four Published YWPW-24066 cases filed under
  GDBN. Their AIO bodies are empty (titles only), so these scenarios are
  designed from the titles and need the human confirmation tracked as open
  question Q4; they carry @confirm.

  Source wafers: the G (-3) and active Z (-4) wafers created by 09 for lot
  73631 wafer 1. PAT settings come from the PAT regression's own fixture
  "PAT-REG-*" Manual PAT policy (test T211 on CUSTOMER X / 4670 / PREBAKE);
  this file creates no PAT rule or policy of its own.

  Independent oracle: the PAT population for a wafer is the set of dies
  with PF_Flag = 'P' on the SOURCE wafer, counted from prebake_001. On a G
  source, every bin-111 die is a fail die, so the population must equal the
  G wafer's Good_Count, never the original wafer's Good_Count.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-039 @YWPD-TC-11118 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8760 @confirm @cross-module @depends-on:TC-GDBN-REG-033 @cross-module:PAT
  Scenario: TC-GDBN-REG-039 - Verify that GDBN fail dies (bin 111) are excluded from the PAT calculation population
    Given the G wafer of lot "73631" wafer "2" created by policy "GDBN-REG-Policy-TP" from the original wafer is selected as the PAT source
    And its Good_Count and the original wafer's Good_Count are read and differ
    When the user calculates Manual PAT on that G wafer with the PAT regression's Manual PAT policy
    Then the PAT population count shown equals the G wafer's Good_Count
    And no die that is bin 111 on the G wafer is counted in the PAT population

  @TC-GDBN-REG-040 @YWPD-TC-11119 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8762,YWPD-TC-8763 @confirm @cross-module @depends-on:TC-GDBN-REG-033 @cross-module:PAT
  Scenario Outline: TC-GDBN-REG-040 - Verify that Manual PAT generates defects from a <source> source wafer
    The new PAT wafer may only change dies that are pass dies on the <source>
    wafer, and every GDBN (111) or GDBN-Z (113) bin die of the <source> wafer keeps its bin.

    Given the <source> wafer of lot "73631" wafer "2" created by policy "GDBN-REG-Policy-TP" from the original wafer is selected as the PAT source
    When the user calculates Manual PAT on that wafer with the PAT regression's Manual PAT policy and saves it
    Then a new WAFER row with the Manual PAT probing sequence exists for lot "73631" wafer "2"
    And every die changed by PAT was a pass die on the <source> wafer
    And every GDBN or GDBN-Z bin die of the <source> wafer keeps its bin

    Examples:
      | source |
      | GDBN   |
      | GDBN-Z |

  @TC-GDBN-REG-041 @YWPD-TC-11120 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8761 @confirm @cross-module @depends-on:TC-GDBN-REG-019 @cross-module:PAT
  Scenario: TC-GDBN-REG-041 - Verify that PAT output is regenerated when its source GDBN wafer is regenerated
    A Manual PAT wafer built on the MG wafer of lot 73631 wafer 1 exists.
    Recalculating and saving Manual GDBN for that wafer creates a newer MG
    wafer; the PAT output must be regenerated from the newer MG wafer (its
    source reference changes) and the previous PAT output becomes inactive.

    Given a Manual PAT wafer built on the latest MG wafer of lot "73631" wafer "1" exists
    When the user saves Manual GDBN again for lot "73631" wafer "1" with policy "GDBN-REG-Policy-TP"
    Then a PAT wafer whose source is the new MG wafer exists for lot "73631" wafer "1"
    And the PAT wafer built on the previous MG wafer has IsActive = 0
