Feature: GDBN / GDBN-Z Bin Colors
  Consolidated regression for "GDBN / GDBN-Z > GDBN / GDBN-Z Bin Colors" on
  build 4.2.27.22021 (http://localhost:9090). Bin colors are global settings,
  not suite fixtures, so the update scenario restores the original color it
  changed before it ends; nothing here is left modified for the next run.

  Expected values come from the GDBN_BinColors table, read before the action,
  never from the screen under test.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-001 @YWPD-TC-11080 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-579 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-001 - Verify that saving the default GDBN / GDBN-Z Bin Colors stores one row per listed bin color
    The Bin Colors window lists every GDBN / GDBN-Z color with its name and
    description. Saving without changes must persist exactly the rows shown:
    the number of GDBN_BinColors rows equals the number of rows in the
    window, and each name carries the color the window shows for it.
    On build 4.2.27.22021 GDBN_BinColors has only ID, Name and Color (no
    IsActive); the IsActive check will be automated on the build where that column exists.

    When the user opens "GDBN / GDBN-Z Bin Colors" under the "GDBN / GDBN-Z" menu
    Then the Bin Colors window lists each color with a name and a description
    When the user clicks "Save" on the Bin Colors window
    Then a success message is shown
    And the count of GDBN_BinColors rows equals the number of rows in the Bin Colors window
    And every GDBN_BinColors row stores the same color code the Bin Colors window shows for that name

  @TC-GDBN-REG-002 @YWPD-TC-11081 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-581 @functional-on:4.2.27.22022 @independent
  Scenario: TC-GDBN-REG-002 - Verify that updating one GDBN / GDBN-Z Bin Color is saved and only that color changes
    The first listed color is changed to "#FF00FF" and saved. Only that row's
    color changes in GDBN_BinColors; every other row keeps the value read
    before the change. The original color is then restored and saved.

    Given the GDBN_BinColors color codes are read from the database as the baseline
    When the user opens "GDBN / GDBN-Z Bin Colors" under the "GDBN / GDBN-Z" menu
    And the user changes the color of the first listed bin color to "#FF00FF"
    Then the color swatch of the first listed bin color shows "#FF00FF"
    When the user clicks "Save" on the Bin Colors window
    Then a success message is shown
    And GDBN_BinColors stores "#FF00FF" for the first listed bin color name
    And every other GDBN_BinColors row still stores its baseline color code
    When the user restores the first listed bin color to its baseline color code and clicks "Save"
    Then every GDBN_BinColors row stores its baseline color code
