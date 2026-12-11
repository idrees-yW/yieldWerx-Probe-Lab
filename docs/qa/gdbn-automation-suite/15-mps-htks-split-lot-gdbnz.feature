Feature: MPS-HTKS Split LOT mapping and GDBN-Z Split LOT completion processing (YWPD-22649)
  Consolidated regression for CR YWPD-22649. In application mode "HTKS" an
  MPS (parent) LOT is split by MES into Split LOTs. The HTKS MES API calling
  process writes one MESLOTINFO row per Split LOT (completed flag, and the
  comma-separated wafer IDs of a completed Split LOT) and sets the parent
  LOT's WIP status. GDBN-Z on the "LOT Completion" trigger is then generated
  per completed Split LOT wafer group, and the MES WIP Left-Over and GDBN-Z
  Left-Over processes catch up whatever was missed.

  Every scenario here needs the MES / HTKS feed: an MES service that returns
  MPS LOT and Split LOT data, and an environment running in application mode
  "HTKS". Each is tagged @mes-integration and @confirm until it is confirmed
  that such a feed is available in the test environment (README Q12); no MES
  mock is designed. They also carry @realtime-upload because they need new
  wafer loads or service runs, and they run after 14 and before the teardown.

  Test data: "LOT-100", "LOT-200", "SPLIT-A", "SPLIT-B", "DEVICE-X" and the
  wafer IDs "TC3EK54.8nn" (MES) / "E0EK54-nn-G4" (STDF) are the source
  cases' fictional values, kept as Examples placeholders. The real MPS LOT,
  Split LOT, device and wafer IDs come from recon of the MES feed.

  Independent oracle (database and log only, never the screen under test):
    MESLOTINFO — row count per Split LOT, completed flag, wafer ID string.
    LOT.WIP    — parent LOT WIP status; "NOT COMPLETED" read as 0 and
                 "COMPLETED" as 1 (mapping to confirm, README Q13).
    WAFER      — Probing_Sequence -3 (G) and -4 (Z) rows; the GDBN die
                 invariants of 09 hold for every Z wafer against its G wafer.
    GDBN_Dashboard — RecordType "GDBNZ" rows for the policy.
    GDBN-Z log — the standard GDBN-Z log file, one entry per evaluated
                 Split LOT.
  A Split LOT's expected wafer group is derived from its MESLOTINFO wafer ID
  string and the matching rule stated in YWPD-TC-10640 (the last two digits
  after the "." of the MES ID equal the second "-" segment of the STDF ID;
  the first match in MES order wins), never from the application's output.

  Fixtures: rule "GDBN-REG-Rule-LotComp" and policy "GDBN-REG-Policy-LotComp"
  from 14 (GDBN-Z trigger "LOT Completion"); whether YWPD-TC-10645's
  "Split LOT ID Completion" trigger is a separate option is README Q14.

  Background:
    Given the user is logged in to yieldWerx Web

  @TC-GDBN-REG-049 @YWPD-TC-11128 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10583,YWPD-TC-10639 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-049 - Verify that the HTKS MES API calling process writes one MESLOTINFO row per Split LOT and marks the parent LOT completed only when every Split LOT is completed
    Needs the MES / HTKS feed. The first MES response lists "<split_a>"
    twice; a running Split LOT is still stored but gets no completed-only
    wafer ID update. Reprocessing the same completed response adds no row.

    Given the application mode is "HTKS"
    And MES returns MPS LOT "<mps_lot>" with Split LOT "<split_a>" completed with wafers "<wafers_a>" and Split LOT "<split_b>" running with wafers "<wafers_b>"
    And the MES response lists Split LOT "<split_a>" twice
    When the HTKS MES API calling process runs for "<mps_lot>"
    Then MESLOTINFO has exactly one row for each of "<split_a>" and "<split_b>" under "<mps_lot>"
    And the "<split_a>" row is marked completed and its wafer IDs equal "<wafers_a>"
    And the "<split_b>" row is not marked completed and has no completed wafer ID list
    And the WIP status of "<mps_lot>" is "NOT COMPLETED"
    And the "<split_a>" row is read as the baseline
    When MES reports "<split_b>" completed with wafers "<wafers_b>" and the HTKS MES API calling process runs again for "<mps_lot>"
    Then the existing "<split_b>" row is marked completed and its wafer IDs equal "<wafers_b>"
    And the "<split_a>" row equals the baseline
    And the WIP status of "<mps_lot>" is "COMPLETED"
    When the same completed MES response is processed again
    Then MESLOTINFO still has exactly one row for each of "<split_a>" and "<split_b>" under "<mps_lot>"

    Examples:
      | mps_lot | split_a | wafers_a                | split_b | wafers_b                |
      | LOT-100 | SPLIT-A | TC3EK54.805,TC3EK54.806 | SPLIT-B | TC3EK54.807,TC3EK54.808 |

  @TC-GDBN-REG-050 @YWPD-TC-11129 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10639,YWPD-TC-10644 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-050 - Verify that device name retrieval returns the single valid device name of an MPS LOT when <case>
    Needs the MES / HTKS feed. The expected name is the one distinct non-null
    device name across the MPS LOT's Split LOT rows. Where the retrieved name
    is observable (LOT row or GDBN-Z log) is confirmed at recon.

    Given the application mode is "HTKS"
    And the MESLOTINFO rows of Split LOTs "SPLIT-A" and "SPLIT-B" under "<mps_lot>" have device names "<device_a>" and "<device_b>"
    When the device name retrieval logic runs for "<mps_lot>"
    Then exactly one device name "<expected>" is returned for "<mps_lot>"
    And the GDBN-Z log file has no exception entry for "<mps_lot>"

    Examples:
      | case                           | mps_lot | device_a | device_b | expected |
      | both Split LOTs share one name | LOT-100 | DEVICE-X | DEVICE-X | DEVICE-X |
      | one Split LOT has a null name  | LOT-100 | (null)   | DEVICE-X | DEVICE-X |

  @TC-GDBN-REG-051 @YWPD-TC-11130 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10639 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-051 - Verify that the HTKS MES API calling process writes no Split LOT row and exits gracefully when <condition>
    Needs the MES / HTKS feed. The inaccessible-table row is a controlled
    negative test; the row count is re-read after access is restored.

    Given the application mode is "HTKS"
    And the number of MESLOTINFO rows under "<mps_lot>" is read as the baseline
    And the condition "<condition>" is in place for MPS LOT "<mps_lot>"
    When the HTKS MES API calling process runs for "<mps_lot>"
    Then the number of MESLOTINFO rows under "<mps_lot>" equals the baseline
    And the process log has an entry for "<mps_lot>" stating "<log>"
    And no unhandled exception or error popup is shown to the user

    Examples:
      | condition                              | mps_lot | log                                  |
      | MES returns no Split LOT IDs           | LOT-100 | no Split LOT IDs returned by MES     |
      | MESLOTINFO is temporarily inaccessible | LOT-100 | MESLOTINFO database operation failed |

  @TC-GDBN-REG-052 @YWPD-TC-11131 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10640 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-052 - Verify that STDF wafer "<stdf_id>" resolves to MES wafer "<expected>" from MES wafer IDs "<mes_ids>"
    Needs the MES / HTKS feed. The expected value is worked out by hand from
    the matching rule in this file's description; "none" means no match and
    no unhandled exception. The rule's result is observed through the
    Split LOT wafer group in the GDBN-Z log (confirm at recon); it is also a
    candidate for developer unit-level coverage (README Q15).

    Given the application mode is "HTKS"
    And completed Split LOT "SPLIT-A" of "LOT-100" has MES wafer IDs "<mes_ids>" in MESLOTINFO
    And a wafer with STDF wafer ID "<stdf_id>" is loaded
    When the MES-to-STDF wafer matching rule runs for that wafer
    Then the STDF wafer resolves to MES wafer "<expected>"
    And the GDBN-Z log file has no unhandled exception entry for "SPLIT-A"

    Examples:
      | mes_ids                 | stdf_id      | expected    |
      | TC3EK54.807             | E0EK54-07-G4 | TC3EK54.807 |
      | TC3EK54.807,TC3EK54.809 | E0EK54-08-G4 | none        |
      | TC3EK54.807,TC3EK54.907 | E0EK54-07-G4 | TC3EK54.807 |
      | TC3EK54807              | E0EK54-07-G4 | none        |
      | TC3EK54.807             | E0EK5407G4   | none        |

  @TC-GDBN-REG-053 @YWPD-TC-11132 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10641,YWPD-TC-10643 @realtime-upload @mes-integration @confirm @depends-on:TC-GDBN-REG-043
  Scenario Outline: TC-GDBN-REG-053 - Verify that GDBN-Z is generated for the completed Split LOT wafer group only and never for a running Split LOT
    Needs the MES / HTKS feed. The HTKS Split LOT path is used; the Z output
    covers exactly the "<split_a>" wafers, derived from MESLOTINFO.

    Given the application mode is "HTKS"
    And policy "GDBN-REG-Policy-LotComp" with GDBN-Z trigger "LOT Completion" is automated
    And "<mps_lot>" has completed Split LOT "<split_a>" with wafers "<wafers_a>" and running Split LOT "<split_b>" with wafers "<wafers_b>" in MESLOTINFO
    And every wafer of "<split_a>" has an active Probing_Sequence -3 wafer
    When a new wafer belonging to "<split_a>" is loaded
    Then the GDBN-Z log file shows the Split LOT processing path was used for "<split_a>"
    And each wafer of "<split_a>" gets exactly one active Probing_Sequence -4 wafer
    And every such Z wafer satisfies the GDBN die invariants against its G wafer
    And no Probing_Sequence -4 wafer is created for any wafer of "<split_b>"
    And every GDBN_Dashboard row with RecordType "GDBNZ" and Status "GDBNZ_WAFER_CREATED" created by this run for policy "GDBN-REG-Policy-LotComp" belongs to a wafer of "<split_a>"

    Examples:
      | mps_lot | split_a | wafers_a                | split_b | wafers_b                |
      | LOT-100 | SPLIT-A | TC3EK54.805,TC3EK54.806 | SPLIT-B | TC3EK54.807,TC3EK54.808 |

  @TC-GDBN-REG-054 @YWPD-TC-11133 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10642 @realtime-upload @mes-integration @confirm @depends-on:TC-GDBN-REG-043
  Scenario Outline: TC-GDBN-REG-054 - Verify that GDBN-Z is skipped for a completed Split LOT when <condition>
    Needs the MES / HTKS feed. "<g_wafers>" are the STDF wafers that have an
    active G wafer; the missing or unmatched wafer is worked out from
    "<wafer_ids>" by the matching rule.

    Given the application mode is "HTKS"
    And policy "GDBN-REG-Policy-LotComp" with GDBN-Z trigger "LOT Completion" is automated
    And completed Split LOT "SPLIT-A" of "<mps_lot>" has MES wafer IDs "<wafer_ids>" in MESLOTINFO
    And active Probing_Sequence -3 wafers exist only for STDF wafers "<g_wafers>"
    When a wafer load event initiates GDBN-Z processing for "SPLIT-A"
    Then no Probing_Sequence -4 wafer is created for any wafer of "SPLIT-A"
    And the GDBN-Z log file has an entry naming "<mps_lot>" and "SPLIT-A" that states "<log>"
    And no popup is shown to the user

    Examples:
      | condition                                       | mps_lot | wafer_ids                                                   | g_wafers                                            | log                                                  |
      | one of its five GDBN wafers is missing          | LOT-100 | TC3EK54.801,TC3EK54.802,TC3EK54.803,TC3EK54.804,TC3EK54.805 | E0EK54-01-G4,E0EK54-02-G4,E0EK54-03-G4,E0EK54-04-G4 | 5 expected wafers, 1 missing GDBN wafer: TC3EK54.805 |
      | its wafer ID field is empty                     | LOT-100 |                                                             | E0EK54-01-G4                                        | no wafer IDs are available for processing            |
      | a required MES wafer has no matching STDF wafer | LOT-100 | TC3EK54.801,TC3EK54.802                                     | E0EK54-01-G4,E0EK54-09-G4                           | required wafer TC3EK54.802 is not resolved           |

  @TC-GDBN-REG-055 @YWPD-TC-11134 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10644 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-055 - Verify that the MES WIP Left-Over Process synchronises several incomplete MPS LOTs independently
    Needs the MES / HTKS feed. Each MPS LOT has its own "SPLIT-A" and
    "SPLIT-B"; nothing of one MPS LOT is written to the other.

    Given the application mode is "HTKS"
    And "<lot_1>" and "<lot_2>" each have WIP status "NOT COMPLETED" and only a running "SPLIT-A" row in MESLOTINFO
    And MES returns for "<lot_1>" "SPLIT-A" completed with wafers "<lot_1_a>" and "SPLIT-B" running with wafers "<lot_1_b>"
    And MES returns for "<lot_2>" "SPLIT-A" completed with wafers "<lot_2_a>" and "SPLIT-B" running with wafers "<lot_2_b>"
    When the MES WIP Left-Over Process runs
    Then MESLOTINFO has exactly one row for each of "SPLIT-A" and "SPLIT-B" under each of "<lot_1>" and "<lot_2>"
    And the "SPLIT-A" row of "<lot_1>" is marked completed with wafer IDs "<lot_1_a>"
    And the "SPLIT-A" row of "<lot_2>" is marked completed with wafer IDs "<lot_2_a>"
    And neither "SPLIT-B" row is marked completed or has a completed wafer ID list
    And the WIP status of "<lot_1>" and of "<lot_2>" is "NOT COMPLETED"
    And device name retrieval returns exactly one device name for each of "<lot_1>" and "<lot_2>"
    When MES reports "SPLIT-B" completed for both MPS LOTs and the MES WIP Left-Over Process runs again
    Then the "SPLIT-B" row of "<lot_1>" has wafer IDs "<lot_1_b>" and the "SPLIT-B" row of "<lot_2>" has wafer IDs "<lot_2_b>"
    And the WIP status of "<lot_1>" and of "<lot_2>" is "COMPLETED"
    And no MESLOTINFO row under "<lot_1>" contains a wafer ID of "<lot_2>", and none under "<lot_2>" contains a wafer ID of "<lot_1>"

    Examples:
      | lot_1   | lot_1_a                 | lot_1_b                 | lot_2   | lot_2_a                 | lot_2_b                 |
      | LOT-100 | TC3EK54.805,TC3EK54.806 | TC3EK54.807,TC3EK54.808 | LOT-200 | TC3EK55.801,TC3EK55.802 | TC3EK55.803,TC3EK55.804 |

  @TC-GDBN-REG-056 @YWPD-TC-11135 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10645 @realtime-upload @mes-integration @confirm @depends-on:TC-GDBN-REG-043
  Scenario Outline: TC-GDBN-REG-056 - Verify that the GDBN-Z Left-Over Process generates missed GDBN-Z output when Checks A, B and C all pass
    Needs the MES / HTKS feed. Check A = every required G wafer exists (by
    MES-to-STDF matching), Check B = Z output not already fully generated,
    Check C = no probe data loaded after the Split LOT completion time.

    Given the application mode is "HTKS"
    And policy "GDBN-REG-Policy-LotComp" with the Split LOT completion trigger is automated
    And Split LOT "<split>" of "<mps_lot>" is completed in MESLOTINFO with wafers "<wafer_ids>" and a recorded completion time
    And every wafer of "<split>" has an active Probing_Sequence -3 wafer
    And fewer wafers of "<split>" have an active Probing_Sequence -4 wafer than "<split>" has wafers
    And no probe data for "<split>" was loaded after its completion time
    When the GDBN-Z Left-Over Process runs
    Then each wafer of "<split>" has exactly one active Probing_Sequence -4 wafer
    And every such Z wafer satisfies the GDBN die invariants against its G wafer
    And no Probing_Sequence -4 wafer is created by this run for a wafer outside "<split>"
    And the GDBN-Z log file entry for "<split>" records Check A passed, then Check B passed, then Check C passed, in that order, and the generation outcome

    Examples:
      | mps_lot | split   | wafer_ids                           |
      | LOT-100 | SPLIT-A | TC3EK54.805,TC3EK54.806,TC3EK54.807 |

  @TC-GDBN-REG-057 @YWPD-TC-11136 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10646,YWPD-TC-10649 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-057 - Verify that the GDBN-Z Left-Over Process skips a Split LOT with missing GDBN wafers and still processes the next eligible Split LOT
    Needs the MES / HTKS feed. The missing wafers are worked out from
    "<a_ids>" minus the wafers with an active G wafer.

    Given the application mode is "HTKS"
    And completed Split LOTs "SPLIT-A" and "SPLIT-B" of "<mps_lot>" are eligible for Left-Over evaluation
    And "SPLIT-A" has MES wafer IDs "<a_ids>" but active Probing_Sequence -3 wafers only for "<a_present>"
    And "SPLIT-B" with wafers "<b_ids>" satisfies Checks A, B and C
    When the GDBN-Z Left-Over Process runs
    Then no Probing_Sequence -4 wafer is created for any wafer of "SPLIT-A"
    And the GDBN-Z log file entry for "SPLIT-A" names "<mps_lot>" and reports Check A failed with <expected> expected wafers and <missing> missing wafers "<missing_ids>"
    And the GDBN-Z log file has no Check B or Check C entry for "SPLIT-A"
    And each wafer of "SPLIT-B" has exactly one active Probing_Sequence -4 wafer
    And no wafer of "SPLIT-A" is in the "SPLIT-B" GDBN-Z output

    Examples:
      | mps_lot | a_ids                                                       | a_present                           | b_ids                   | expected | missing | missing_ids             |
      | LOT-100 | TC3EK54.801,TC3EK54.802,TC3EK54.803,TC3EK54.804,TC3EK54.805 | TC3EK54.801,TC3EK54.802,TC3EK54.803 | TC3EK54.807,TC3EK54.808 | 5        | 2       | TC3EK54.804,TC3EK54.805 |

  @TC-GDBN-REG-058 @YWPD-TC-11137 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10647 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-058 - Verify that the GDBN-Z Left-Over Process never generates GDBN-Z again for an already fully processed Split LOT
    Needs the MES / HTKS feed. The baseline counts every Probing_Sequence -4
    WAFER row of the Split LOT, active and inactive, so a regeneration that
    supersedes the old rows is also caught.

    Given the application mode is "HTKS"
    And Split LOT "<split>" of "<mps_lot>" is completed with <count> wafers and every wafer has an active Probing_Sequence -3 and -4 wafer
    And the number of Probing_Sequence -4 WAFER rows for "<split>" is read as the baseline
    When the GDBN-Z Left-Over Process runs
    Then the number of Probing_Sequence -4 WAFER rows for "<split>" equals the baseline
    And the GDBN-Z log file entry for "<split>" names "<mps_lot>", "<split>" and <count> wafers, records Check A passed and Check B found GDBN-Z already fully generated, and states that no further action is required
    And the GDBN-Z log file has no Check C entry for "<split>"
    When the GDBN-Z Left-Over Process runs again with unchanged data
    Then the number of Probing_Sequence -4 WAFER rows for "<split>" still equals the baseline

    Examples:
      | mps_lot | split   | count |
      | LOT-100 | SPLIT-A | 2     |

  @TC-GDBN-REG-059 @YWPD-TC-11138 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10648 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-059 - Verify that the GDBN-Z Left-Over Process rejects a Split LOT whose probe data arrived after its completion time
    Needs the MES / HTKS feed. Check C compares the probe data load time of
    each wafer with the MESLOTINFO completion time.

    Given the application mode is "HTKS"
    And Split LOT "<split>" of "<mps_lot>" has a recorded completion time in MESLOTINFO
    And every wafer of "<split>" has an active Probing_Sequence -3 wafer but its GDBN-Z output is not fully generated
    And new probe data for wafer "<late_wafer>" is loaded after that completion time
    And another completed Split LOT "<other_split>" satisfies Checks A, B and C
    And the number of Probing_Sequence -4 WAFER rows for "<split>" is read as the baseline
    When the GDBN-Z Left-Over Process runs
    Then the number of Probing_Sequence -4 WAFER rows for "<split>" equals the baseline
    And the GDBN-Z log file entry for "<split>" names "<mps_lot>", records Check A and Check B passed and Check C detected 1 affected wafer "<late_wafer>", and states that the condition requires review and resolution
    And each wafer of "<other_split>" has exactly one active Probing_Sequence -4 wafer

    Examples:
      | mps_lot | split   | late_wafer  | other_split |
      | LOT-100 | SPLIT-A | TC3EK54.807 | SPLIT-B     |

  @TC-GDBN-REG-060 @YWPD-TC-11139 @testtype:e2e @manual @automation-deferred @release:4.2.27.22021 @covers:YWPD-TC-10649 @realtime-upload @mes-integration @confirm @independent
  Scenario Outline: TC-GDBN-REG-060 - Verify that an exception on one Split LOT is logged without stopping the GDBN-Z Left-Over Process and that no ineligible Split LOT triggers GDBN-Z
    Needs the MES / HTKS feed. How the controlled exception is induced for
    "SPLIT-A" is decided at recon. The missing-wafer half of YWPD-TC-10649
    is TC-GDBN-REG-057.

    Given the application mode is "HTKS"
    And completed Split LOTs "SPLIT-A" and "SPLIT-B" of "<mps_lot>" are reset for Left-Over evaluation
    And "SPLIT-A" is configured to cause a controlled processing exception
    And "SPLIT-B" satisfies Checks A, B and C and is not fully processed
    When the GDBN-Z Left-Over Process runs
    Then the GDBN-Z log file has an exception entry for "SPLIT-A" and the process continues
    And each wafer of "SPLIT-B" has exactly one active Probing_Sequence -4 wafer
    And the standard GDBN-Z log file has an outcome entry for each of "SPLIT-A" and "SPLIT-B"
    Given both Split LOTs are already fully processed or not completed
    And the number of Probing_Sequence -4 WAFER rows for "SPLIT-A" and "SPLIT-B" is read as the baseline
    When the GDBN-Z Left-Over Process runs again
    Then the number of Probing_Sequence -4 WAFER rows for "SPLIT-A" and "SPLIT-B" equals the baseline
    And the GDBN-Z log file states that no eligible Split LOT was found

    Examples:
      | mps_lot |
      | LOT-100 |
