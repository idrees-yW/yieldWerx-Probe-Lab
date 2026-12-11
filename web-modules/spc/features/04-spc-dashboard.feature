@module:spc @suite:spc-regression
Feature: SPC Dashboard — favourite charts
  "Add to Favourite" on a Realtime SPC chart puts it on "SPC Dashboard";
  "Remove From Favorite" on the dashboard takes it off.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-SPC-REG-012 @YWPD-TC-12138 @testtype:e2e @covers:YWPD-TC-2528,YWPD-TC-2533 @depends-on:TC-SPC-REG-005
  Scenario: TC-SPC-REG-012 - Verify that a chart added to favourites is shown on the "SPC Dashboard" and is removed by "Remove From Favorite"
  The objective of this test case is to confirm the favourite round trip, with the dashboard chart showing the same points as the Realtime SPC chart.

    When the user opens "Closed Loop Monitoring" > "SPC" > "Realtime SPC"
    And the user opens the "Setting" icon of "SPC-REG-CX-YBW" and clicks "Add to Favourite"
    And the user opens "Closed Loop Monitoring" > "SPC" > "SPC Dashboard"
    Then the "SPC Dashboard" shows the chart of "SPC-REG-CX-YBW" with the same points as on "Realtime SPC"
    When the user opens the "Setting" icon of that chart and clicks "Remove From Favorite"
    Then the chart is no longer shown on the "SPC Dashboard"
