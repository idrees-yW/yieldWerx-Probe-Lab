Feature: GDBN suite teardown — delete policies, rules and filters
  Consolidated regression for deleting GDBN / GDBN-Z policies, rules and
  filters, run as the last file of the cycle so every dependent case has
  consumed the fixtures first. Order matters and is itself under test: an
  associated filter is refused while its rule exists (TC-GDBN-REG-061),
  then policies go before rules, then rules, then the filters.

  Only "GDBN-REG-*" items are touched. Any GDBN-REG Automate Business Rule
  still active (for example from 14 or 15) is un-automated and deleted first by
  the suite's own globalTeardown, the same safety net that runs before the
  cycle starts.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-061 @YWPD-TC-11140 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-433 @functional-on:4.2.27.22022 @depends-on:TC-GDBN-REG-003 @depends-on:TC-GDBN-REG-011
  Scenario: TC-GDBN-REG-061 - Verify that a GDBN Filter used by a rule cannot be deleted and names how many rules use it
    "GDBN-REG-Filter-Gross" is used by exactly one rule
    ("GDBN-REG-Rule-GrossRepeater"), counted independently from GDBN_Rules.

    Given the number of active GDBN_Rules rows that use "GDBN-REG-Filter-Gross(3 * 3)" is 1
    When the user opens "GDBN Filters" under the "GDBN / GDBN-Z" menu
    And the user clicks "Delete" for the filter "GDBN-REG-Filter-Gross(3 * 3)"
    Then the message "Filter is associated with '1' rule(s). Delete these rules first." is shown
    And the filter "GDBN-REG-Filter-Gross(3 * 3)" still appears in the GDBN Filters list
    And the GDBN_Filters row named "GDBN-REG-Filter-Gross(3 * 3)" has IsActive = 1

  @TC-GDBN-REG-062 @YWPD-TC-11141 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-453 @depends-on:TC-GDBN-REG-015 @depends-on:TC-GDBN-REG-016 @depends-on:TC-GDBN-REG-017 @depends-on:TC-GDBN-REG-037 @depends-on:TC-GDBN-REG-043
  Scenario Outline: TC-GDBN-REG-062 - Verify that deleting the policy "<policy>" removes it from the Policies list and sets IsActive = 0
    When the user opens "GDBN / GDBN-Z Policies" under the "GDBN / GDBN-Z" menu
    And the user clicks "Delete" for the policy "<policy>" and confirms
    Then the policy "<policy>" no longer appears in the Policies list
    And every GDBN_Policies row named "<policy>" has IsActive = 0

    Examples:
      | policy                     |
      | GDBN-REG-Policy-TP         |
      | GDBN-REG-Policy-DL         |
      | GDBN-REG-Policy-SkipDetect |
      | GDBN-REG-Policy-Edited     |
      | GDBN-REG-Policy-LotComp    |

  @TC-GDBN-REG-063 @YWPD-TC-11142 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-440,YWPD-TC-433 @functional-on:4.2.27.22021 @depends-on:TC-GDBN-REG-062 @depends-on:TC-GDBN-REG-003 @depends-on:TC-GDBN-REG-009 @depends-on:TC-GDBN-REG-010 @depends-on:TC-GDBN-REG-011 @depends-on:TC-GDBN-REG-012 @depends-on:TC-GDBN-REG-043
  Scenario: TC-GDBN-REG-063 - Verify that deleting every suite rule sets IsActive = 0 and then frees the suite filters for deletion
    After the rules are gone, the filter that was refused in TC-GDBN-REG-061
    deletes normally.

    When the user deletes each of these rules from the GDBN / GDBN-Z Rules list:
      | rule                        |
      | GDBN-REG-Rule-TP            |
      | GDBN-REG-Rule-DL            |
      | GDBN-REG-Rule-Repeater      |
      | GDBN-REG-Rule-GrossRepeater |
      | GDBN-REG-Rule-SkipDetect    |
      | GDBN-REG-Rule-LotComp       |
    Then none of those rules appears in the GDBN / GDBN-Z Rules list
    And every GDBN_Rules row with one of those names has IsActive = 0
    When the user deletes the filters "GDBN-REG-Filter-Gross(3 * 3)" and "GDBN-REG-Filter-Repeater(3 * 3)" from the GDBN Filters list
    Then neither filter appears in the GDBN Filters list
    And both GDBN_Filters rows have IsActive = 0
