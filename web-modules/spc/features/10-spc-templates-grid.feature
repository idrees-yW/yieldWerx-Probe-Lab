@module:spc @suite:spc-regression @coverage-wave:2 @pending-automation
Feature: Realtime SPC Templates grid — mandatory filter, devices, dates, column filters, sort, paging, columns, counts
  Covers the parts of the "Realtime SPC Templates" window that TC-004 to 006
  do not (coverage inventory B2–B12). YWPD-38352 (Search answers 404) is
  detected once and the grid is used as the page shows it.

  Background:
    Given the user is logged in to yieldWerx Web
    And the user opens "Closed Loop Monitoring" > "SPC" > "SPC Template"
    And the "Realtime SPC Templates" window is opened

  @TC-SPC-REG-045 @testtype:e2e
  Scenario: TC-SPC-REG-045 - Verify that "Search" with no device selected shows a validation message
  The objective of this test case is to confirm that "Devices" is mandatory.

    When the user leaves "Devices" empty and clicks "Search"
    Then a message asks for a device (TODO(recon): text) and the grid is not reloaded

  @TC-SPC-REG-046 @testtype:e2e @known-defect:YWPD-38352
  Scenario Outline: TC-SPC-REG-046 - Verify that "Search" for "<devices>" lists exactly the active templates of those devices
  The objective of this test case is to confirm the Devices filter with one device, several devices and a device without templates.

    When the user selects Devices "<devices>" and clicks "Search"
    Then the templates listed are exactly the active templates of "<devices>" in dbo.SpcTemplate
    And when there are none, the grid shows its "no records" text

    Examples:
      | devices                       |
      | 4670                          |
      | 4670, 4671                    |
      | a device without any template |

  @TC-SPC-REG-047 @testtype:e2e @known-defect:YWPD-38352
  Scenario Outline: TC-SPC-REG-047 - Verify the "From Date" / "To Date" filter "<range>"
  The objective of this test case is to confirm the date filter inside, outside and at the edges of the templates' creation dates, and with From after To. YWPD-38358 is the same "To Date" defect seen in SBL/SYL; it is checked here too.

    When the user selects Devices "4670", sets the date range "<range>" and clicks "Search"
    Then the result is "<result>"

    Examples:
      | range                                         | result                                            |
      | from before to after the creation dates       | every active template of 4670                     |
      | both dates after the latest creation date     | no template                                        |
      | From = To = the creation day of a template    | that template is listed                            |
      | From after To                                 | TODO(recon): a validation message                 |

  @TC-SPC-REG-048 @testtype:e2e
  Scenario Outline: TC-SPC-REG-048 - Verify that the "<column>" column filter lists only the matching rows
  The objective of this test case is to confirm the filter box of each filterable column with full, partial and non-matching text.

    Given the grid lists the active templates of device "4670"
    When the user types "<text>" in the "<column>" filter box
    Then only the rows whose "<column>" contains "<text>" are listed, or none

    Examples:
      | column       | text                |
      | Name         | part of one name    |
      | Test Program | PREBAKE             |
      | Group By     | Lot                 |
      | Name         | no-such-template    |

  @TC-SPC-REG-049 @testtype:e2e
  Scenario Outline: TC-SPC-REG-049 - Verify that sorting by "<column>" orders the rows ascending and then descending
  The objective of this test case is to confirm column sorting.

    Given the grid lists the active templates of device "4670"
    When the user clicks the "<column>" header once and then again
    Then the rows are in ascending and then descending order of "<column>"

    Examples:
      | column          |
      | Name            |
      | Created On      |
      | Last Updated On |
      | Failed          |

  @TC-SPC-REG-050 @testtype:e2e
  Scenario: TC-SPC-REG-050 - Verify paging: page sizes, next, previous, first, last and the page box
  The objective of this test case is to confirm the pager with more templates than one page (the suite's templates plus the Parametric Trend templates exceed 10).

    Given the grid lists more than 10 templates
    When the user selects each page size 10, 25, 50 and 100
    Then each page shows at most that many rows and the total equals the active templates in dbo.SpcTemplate
    When the user uses next, previous, first and last
    Then the rows change by one page each time
    When the user types 0, a page past the end and "abc" in the page box
    Then the grid stays on a valid page without an error

  @TC-SPC-REG-051 @testtype:e2e
  Scenario: TC-SPC-REG-051 - Verify that the columns chooser hides and shows a column
  The objective of this test case is to confirm the columns menu of the grid.

    When the user hides the "Rule Type" column with the columns chooser
    Then the "Rule Type" column is not shown
    When the user shows it again
    Then the "Rule Type" column is shown in its place

  @TC-SPC-REG-052 @testtype:e2e @depends-on:TC-SPC-REG-015
  Scenario: TC-SPC-REG-052 - Verify that "Partial Fail" and "Failed" of each template equal its failing points
  The objective of this test case is to confirm the counts of the grid against the failure occurrences computed by the die-table oracle (Rule9).

    Given the grid lists the suite's Live templates
    Then for each template "Failed" equals the points below the Rule9 limit by the oracle
    And "Partial Fail" equals TODO(recon): its meaning, checked against the stored points

  @TC-SPC-REG-053 @testtype:e2e @depends-on:TC-SPC-REG-008
  Scenario: TC-SPC-REG-053 - Verify that "Last Updated On" changes after "Edit Settings" is saved
  The objective of this test case is to confirm the column against dbo.SpcTemplate after a settings change.

    Given the "Last Updated On" of a template is recorded
    When the template's settings are saved through "Edit Settings"
    Then "Last Updated On" shows the time of the save, equal to dbo.SpcTemplate
