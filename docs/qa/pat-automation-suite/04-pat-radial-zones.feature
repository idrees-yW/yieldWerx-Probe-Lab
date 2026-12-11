@module:pat @suite:pat-regression
Feature: PAT Radial Zones — create, copy, edit, filter, validate, delete
  Quality & PAT > PAT > PAT Radial Zones. Radial zones are independent of the
  rule/policy chain, so this feature creates and deletes its own fixtures
  (PAT-REG-ZONE-*) inside the feature. Distances are stored in
  PAT_Radial_Zones; deletion is a soft delete (IsActive = 0).

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Quality & PAT" > "PAT" > "PAT Radial Zones"

  @TC-PAT-REG-012 @YWPD-TC-11039 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-1126 @independent
  Scenario: TC-PAT-REG-012 - Verify that a PAT Radial Zone is created with one distance per zone
  The objective of this test case is to confirm that "Apply" creates as many zone rows as "# of Zones" and that Save stores the zone and its distances.

    When the user clicks "New PAT Radial Zone"
    And the user enters Zone Name "PAT-REG-ZONE-A", selects Wafer Size "200" and UOM "mm" and enters "# of Zones" "3"
    And the user clicks "Apply"
    Then exactly 3 zone rows are shown
    When the user enters "Distance from Center" "30", "60" and "90" for zones 1 to 3
    And the user clicks "Save"
    Then the information pop-up shows "PAT Radial Zone Saved." and the user clicks "OK"
    And "PAT-REG-ZONE-A" appears in the PAT Radial Zones table with Wafer Size "200", UOM "mm" and # of Zones "3"
    And PAT_Radial_Zones holds an active row for "PAT-REG-ZONE-A" with 3 zones at distances 30, 60 and 90

  @TC-PAT-REG-013 @YWPD-TC-11040 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-862 @depends-on:TC-PAT-REG-012
  Scenario: TC-PAT-REG-013 - Verify that copying a PAT Radial Zone saves a new zone and leaves the original unchanged
  The objective of this test case is to confirm that "Copy" opens Copy PAT Radial Zone pre-filled and saves an independent zone.

    When the user selects "PAT-REG-ZONE-A" and clicks "Copy"
    Then the Copy PAT Radial Zone window opens with Wafer Size "200", UOM "mm" and # of Zones "3"
    When the user changes Zone Name to "PAT-REG-ZONE-B" and "# of Zones" to "4" and clicks "Apply"
    Then exactly 4 zone rows are shown
    When the user enters "Distance from Center" "25", "50", "75" and "100" and clicks "Save"
    Then the information pop-up shows "PAT Radial Zone Copied." and the user clicks "OK"
    And "PAT-REG-ZONE-B" appears in the PAT Radial Zones table with # of Zones "4"
    And PAT_Radial_Zones still holds "PAT-REG-ZONE-A" with 3 zones at distances 30, 60 and 90

  @TC-PAT-REG-014 @YWPD-TC-11041 @known-defect:YWPD-27033 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-1127 @depends-on:TC-PAT-REG-013
  Scenario: TC-PAT-REG-014 - Verify that editing a PAT Radial Zone updates its size, zone count and distances
  The objective of this test case is to confirm that "Edit" then "Update" stores the changed values for the same zone.

    When the user selects "PAT-REG-ZONE-B" and clicks "Edit"
    And the user changes Wafer Size to "300" and "# of Zones" to "2" and clicks "Apply"
    Then exactly 2 zone rows are shown
    When the user enters "Distance from Center" "70" and "140" and clicks "Update"
    Then the information pop-up shows "PAT Radial Zone Saved." and the user clicks "OK"
    And "PAT-REG-ZONE-B" shows Wafer Size "300" and # of Zones "2" in the PAT Radial Zones table
    And PAT_Radial_Zones holds "PAT-REG-ZONE-B" with 2 zones at distances 70 and 140

  @TC-PAT-REG-015 @YWPD-TC-11042 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-1130 @depends-on:TC-PAT-REG-012
  Scenario: TC-PAT-REG-015 - Verify that "Clear Filter" empties every PAT Radial Zones filter and restores the full list
  The objective of this test case is to confirm that each grid filter narrows the list and "Clear Filter" empties all five filters.

    Given the number of rows in the PAT Radial Zones table is recorded
    When the user enters "PAT-REG-ZONE-A" in the "Name" filter, today's date in "Last Updated", "200" in "Wafer Size", "m" in "UOM" and "3" in "# of Zones"
    Then only "PAT-REG-ZONE-A" is listed
    When the user clicks "Clear Filter"
    Then the Name, Last Updated, Wafer Size, UOM and # of Zones filters are empty
    And the table shows the recorded number of rows

  @TC-PAT-REG-016 @YWPD-TC-11043 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-8786 @independent
  Scenario: TC-PAT-REG-016 - Verify that saving a PAT Radial Zone without a Zone Name is refused
  The objective of this test case is to confirm the required Zone Name message and that nothing is stored.

    Given the count of PAT_Radial_Zones rows is recorded
    When the user clicks "New PAT Radial Zone", leaves Zone Name blank and clicks "Save"
    Then the message "Zone Name is required." is displayed
    And the count of PAT_Radial_Zones rows is unchanged

  @TC-PAT-REG-017 @YWPD-TC-11044 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-1128 @depends-on:TC-PAT-REG-012 @depends-on:TC-PAT-REG-013
  Scenario: TC-PAT-REG-017 - Verify that deleting the suite's PAT Radial Zones removes them from the table and sets IsActive to 0
  The objective of this test case is to confirm the delete confirmation, the deleted-zone message and the soft delete.

    When the user checks "PAT-REG-ZONE-A" and "PAT-REG-ZONE-B" and clicks "Delete"
    Then the Confirmation Required pop-up asks "Are you sure to delete this PAT Radial Zones?"
    When the user clicks "Yes"
    Then the information pop-up lists "PAT-REG-ZONE-A" and "PAT-REG-ZONE-B" after "Deleted PAT Radial Zone(s):" and the user clicks "OK"
    And neither zone appears in the PAT Radial Zones table
    And PAT_Radial_Zones stores IsActive = 0 for "PAT-REG-ZONE-A" and "PAT-REG-ZONE-B"
