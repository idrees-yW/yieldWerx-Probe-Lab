@module:pat @suite:pat-regression
Feature: PAT teardown — multi-delete guards, then delete automations, policies and rules
  Runs last and returns the environment to the clean slate the next run
  expects. Order matters: the multi-delete guards need a rule still used by
  a policy (PAT-REG-CX-STATIC-TP-COPY in PAT-REG-CX-POL-STATIC-COPY) and a policy
  still attached to an Automate Business Policy Rule
  (PAT-REG-CX-POL-STATIC-TP), so they run before those links are removed.
  Every delete is a soft delete (IsActive = 0). Only PAT-REG-* items are
  touched (the Zonal PAT zone PAT-REG-ZONE-Z is deleted here again once
  TC-PAT-REG-038 is automated); the environment's other rules, policies and automations are never
  deleted. Auto/MP wafers are not deleted from the web (no web function);
  see README.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-PAT-REG-048 @YWPD-TC-11075 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-2651 @depends-on:TC-PAT-REG-002 @depends-on:TC-PAT-REG-008 @depends-on:TC-PAT-REG-009 @depends-on:TC-PAT-REG-053
  Scenario: TC-PAT-REG-048 - Verify that multi-deleting PAT rules deletes the unused ones and refuses the one used by a policy
  The objective of this test case is to confirm the prompt, the deleted / not-deleted information pop-up, and that only unused rules become inactive.

    Given the rule "PAT-REG-CX-DYNAMIC-TP" has been copied and saved unchanged as "PAT-REG-CX-DELETE-SPARE", which no policy uses
    When the user opens "Quality & PAT" > "PAT" > "PAT Rules"
    And the user checks "PAT-REG-CX-DYNAMIC-TP-COPY", "PAT-REG-CX-DELETE-SPARE" and "PAT-REG-CX-STATIC-TP-COPY" and clicks "Delete" above the grid
    Then the prompt "Are you sure to remove these rules" is displayed
    When the user confirms
    Then the information pop-up lists "PAT-REG-CX-DYNAMIC-TP-COPY" and "PAT-REG-CX-DELETE-SPARE" as deleted and "PAT-REG-CX-STATIC-TP-COPY" as not deleted because it is used in a policy
    And PAT_RulesDetails stores IsActive = 0 for "PAT-REG-CX-DYNAMIC-TP-COPY" and "PAT-REG-CX-DELETE-SPARE" and IsActive = 1 for "PAT-REG-CX-STATIC-TP-COPY"

  @TC-PAT-REG-049 @YWPD-TC-11076 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-2652 @depends-on:TC-PAT-REG-018 @depends-on:TC-PAT-REG-021 @depends-on:TC-PAT-REG-031
  Scenario: TC-PAT-REG-049 - Verify that multi-deleting PAT policies deletes the free ones and refuses the one attached to an automation
  The objective of this test case is to confirm the prompt, the deleted / not-deleted information pop-up, and that only free policies become inactive.

    When the user opens "Quality & PAT" > "PAT" > "PAT Policies"
    And the user checks "PAT-REG-CX-POL-COPY" and "PAT-REG-CX-POL-STATIC-TP" and clicks "Delete" above the grid
    Then the prompt "Are you sure to remove these policies" is displayed
    When the user confirms
    Then the information pop-up lists "PAT-REG-CX-POL-COPY" as deleted and "PAT-REG-CX-POL-STATIC-TP" as not deleted because it is attached to an automated policy
    And PAT_Policies stores IsActive = 0 for "PAT-REG-CX-POL-COPY" and IsActive = 1 for "PAT-REG-CX-POL-STATIC-TP"

  @TC-PAT-REG-050 @YWPD-TC-11077 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-400 @depends-on:TC-PAT-REG-031
  Scenario: TC-PAT-REG-050 - Verify that deleting the suite's Automate Business Policy Rules removes them and sets IsActive to 0
  The objective of this test case is to confirm the Yes/No confirmation and the soft delete of every PAT-REG automation entry.

    When the user opens "Quality & PAT" > "PAT" > "Automate Business Rules"
    And for each PAT-REG-* entry the user clicks "Delete" at the end of its row
    Then the "Confirmation Required" pop-up offers "Yes" and "No"
    When the user clicks "Yes"
    Then the entry no longer appears in the Automate Business Rules grid
    And PAT_AutomateBusinessRules stores IsActive = 0 for every PAT-REG-* entry

  @TC-PAT-REG-051 @YWPD-TC-11078 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-396 @depends-on:TC-PAT-REG-050
  Scenario: TC-PAT-REG-051 - Verify that deleting a PAT policy removes it from the grid and sets IsActive to 0
  The objective of this test case is to confirm the single-row Delete for every remaining suite policy.

    When the user opens "Quality & PAT" > "PAT" > "PAT Policies"
    And for each remaining PAT-REG-* policy the user clicks "Delete" at the end of its row and confirms
    Then the Policies grid refreshes without that policy
    And PAT_Policies stores IsActive = 0 for every PAT-REG-* policy

  @TC-PAT-REG-052 @YWPD-TC-11079 @testtype:e2e @automated @release:4.2.27.22021 @automated-by:Muhammad-Idrees @covers:YWPD-TC-391 @depends-on:TC-PAT-REG-051
  Scenario: TC-PAT-REG-052 - Verify that deleting a PAT rule removes it from the grid and sets IsActive to 0
  The objective of this test case is to confirm the single-row Delete for every remaining suite rule, now that no policy uses them. (The Zonal PAT fixture zone PAT-REG-ZONE-Z is created only by TC-PAT-REG-038, which is @automation-deferred; its deletion steps return when TC-038 is automated — QA owner 2026-11-18.)

    When the user opens "Quality & PAT" > "PAT" > "PAT Rules"
    And for each remaining PAT-REG-* rule the user clicks "Delete" at the end of its row and confirms
    Then the PAT Rules grid refreshes without that rule
    And PAT_RulesDetails stores IsActive = 0 for every PAT-REG-* rule
