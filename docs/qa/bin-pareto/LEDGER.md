# Ledger — Bin Pareto (`bin-pareto`)

Spec source: docs/PRDs/bin-pareto/bin-pareto-requirements.md — `YWPS-PAR-PRD` v2.0 (Approved for build) · AIO set: TODO · Created: 2026-09-02

| Stage                | Skill                 | Status                                                                                                            | Artifact                                                                                   | Updated    |
| --------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------- |
| Spec Probe           | /probe-spec           | done · Run by: Claude — QA track                                                                                  | [spec-analysis.md](../../../.probe/artifacts/bin-pareto/10-spec/spec-analysis.md)          | 2026-09-02 |
| Implementation Probe | /probe-implementation | pending — optional                                                                                                | —                                                                                            | —          |
| Case Forge           | /forge-cases          | pending                                                                                                            | —                                                                                            | —          |
| DESIGN GATE          | /gate-design           | pending                                                                                                            | —                                                                                            | —          |
| Case Sync            | /sync-cases            | pending                                                                                                            | —                                                                                            | —          |
| UI Recon             | /ui-recon              | pending                                                                                                            | —                                                                                            | —          |
| Exploratory Run      | /log-exploratory       | pending                                                                                                            | —                                                                                            | —          |
| Script Forge         | /forge-scripts         | pending                                                                                                            | —                                                                                            | —          |
| Stability Run        | /green-run             | pending                                                                                                            | —                                                                                            | —          |
| MERGE GATE           | /gate-merge             | pending                                                                                                            | —                                                                                            | —          |
| TestOps Promotion    | /testops-promote       | pending                                                                                                            | —                                                                                            | —          |
| OPS GATE             | /gate-ops               | pending                                                                                                            | —                                                                                            | —          |

Statuses: pending · in-progress · done · blocked · n/a

## Spec Probe summary

- Requirement document: `docs/PRDs/bin-pareto/bin-pareto-requirements.md` — `YWPS-PAR-PRD` v2.0, Approved for build.
- Reference context consulted: N/A (the requirement document is self-contained; the knowledge integration is configured optional in `probe.config.yaml`).
- 10 testable categories (`CAT-01`–`CAT-10`), 52 acceptance criteria (`AC-01`–`AC-52`), 4 unclear passages (`AMB-01`–`AMB-04`), 11 open questions (`Q-01`–`Q-11`), 6 other-things-to-consider items (`DER-01`–`DER-06`), 9 out-of-scope items (`OOS-01`–`OOS-09`).
- Validator: `node <plugin>/skills/probe-spec/scripts/validate-spec-analysis.mjs .probe/artifacts/bin-pareto/10-spec/spec-analysis.md` — 0 errors, 10 warnings (all expected: personas and out-of-scope terms that no active AC needs, plus the endpoint path declared only in the Testable categories table).

## Spec reconciliations

| Date | Mode | Result | ACs affected | Downstream action | Report |
| ---- | ---- | ------ | ------------- | ------------------- | ------ |

## Gate approvals (human decisions)

Authority: `references/governance/human-gates.md`.

A gate is a record of a human decision. One row per decision, appended — never
edited, never recomputed. A superseding approval is a new row.

| Gate | Scope | Approved by | Role | Timestamp | Confirmed | Evidence |
| ---- | ----- | ----------- | ---- | --------- | --------- | -------- |
|      |       |             |      |           |           |          |

No gate has been approved.

## Case amendments

| Date | TCs | Type | What changed | What it invalidates | Report |
| ---- | --- | ---- | -------------- | ---------------------- | ------ |
