Feature: GDBN Dashboard and GDBN-Z Dashboard
  Consolidated regression for "GDBN Dashboard" and "GDBN-Z Dashboard". Runs
  after 09 so the automated "GDBN-REG-Policy-TP" has one G and one active Z per source wafer
  wafers. Every count and yield is compared to GDBN_Dashboard / WAFER rows
  queried for the policy, never to another part of the same screen.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-034 @YWPD-TC-11113 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-601 @depends-on:TC-GDBN-REG-033
  Scenario: TC-GDBN-REG-034 - Verify that the GDBN Dashboard shows the executed policy and its processed wafers with database yields
    Policies Executed: GDBN-REG-Policy-TP with Device 4670, Test Program
    PREBAKE, Lot Count 2, Wafer Count = the number of source wafers; it is not in "Policies not
    Created/Automated". Wafer Processed List filtered to the policy: one row
    per GDBN_Dashboard row with RecordType "GDBN" (one per source wafer), Bin Yield = Bin_Yield
    and GDBN Yield = GdbnYield, Yield Loss/Gain = GDBN Yield - Bin Yield.

    When the user opens "GDBN Dashboard" under the "GDBN / GDBN-Z" menu
    Then the dashboard shows the tables "Policies not Created/Automated", "Policies Executed" and "Wafer Processed List"
    And "Policies not Created/Automated" shows the columns "Policy Name", "Device", "Test Program", "Lot Count", "Wafer Count" and a total that equals its row count
    And "Policies Executed" contains "GDBN-REG-Policy-TP" with Device "4670", Test Program "PREBAKE", Lot Count "2" and Wafer Count equal to the number of source wafers
    And "Policies not Created/Automated" does not contain "GDBN-REG-Policy-TP"
    And "Wafer Processed List" shows the columns "Policy Name", "Device", "Test Program", "Lot ID", "Wafer ID", "Bin Yield", "PAT Yield", "GDBN Yield", "Yield Loss/Gain", "Wafer Status", "Description" and "Wafer Active Status"
    When the user filters "Wafer Processed List" to policy "GDBN-REG-Policy-TP"
    Then it lists a row for every source wafer, one per GDBN_Dashboard row with RecordType "GDBN" for that policy
    And each row's Bin Yield equals Bin_Yield and GDBN Yield equals GdbnYield of its GDBN_Dashboard row
    And each row's Yield Loss/Gain equals its GDBN Yield minus its Bin Yield
    When the user changes the page size of "Wafer Processed List" to the largest option
    Then the number of rows shown equals the smaller of that page size and the table total

  @TC-GDBN-REG-035 @YWPD-TC-11114 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-606 @depends-on:TC-GDBN-REG-033
  Scenario: TC-GDBN-REG-035 - Verify that the GDBN-Z Dashboard shows an active Z wafer for every source wafer and adds the superseded ones with Show Inactive Wafers
    With "Show Inactive Wafers" off the policy's list has one row per active
    Probing_Sequence -4 wafer (one per source wafer); with it on, one row per GDBN_Dashboard
    row with RecordType "GDBNZ" for the policy (one per source wafer plus the superseded Z
    wafers, which show Wafer Active Status inactive). GDBNZ Yield equals
    GdbnzYield.

    When the user opens "GDBN-Z Dashboard" under the "GDBN / GDBN-Z" menu
    Then "Policies Executed" contains "GDBN-REG-Policy-TP" with Device "4670", Test Program "PREBAKE", Lot Count "2" and Wafer Count equal to the number of source wafers
    And "Wafer Processed List" shows the column "GDBNZ Yield" in addition to the GDBN Dashboard columns
    When the user filters "Wafer Processed List" to policy "GDBN-REG-Policy-TP" with "Show Inactive Wafers" unchecked
    Then it lists a row for every source wafer, one per active Probing_Sequence -4 wafer of lots "73631, 73632"
    And each row's GDBNZ Yield equals GdbnzYield of its GDBN_Dashboard row
    When the user checks "Show Inactive Wafers"
    Then it lists one row per GDBN_Dashboard row with RecordType "GDBNZ" for policy "GDBN-REG-Policy-TP"
    And exactly the rows whose WAFER IsActive = 0 show an inactive Wafer Active Status
