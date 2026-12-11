---
name: combined-regression
description: Run the combined PAT + GDBN / GDBN-Z end-to-end regression (historical + real-time upload, cross-module cases, DB verification, desktop reports with 1 and 2 wafers, one final cleanup) with web-modules/combined/run-combined.mjs, then report. Use when the QA owner asks for a combined or full PAT and GDBN regression. Run pat-regression and gdbn-regression first when a cycle plan asks for each module separately.
---

# Combined PAT + GDBN regression

## Why
- GDBN reads PAT's P wafers ("Run on Post PAT"), and Manual PAT reads GDBN sources.
- Only a combined run exercises those links.
- Wafers are never deleted before every dependent check has run.

## What
- `web-modules/combined/run-combined.mjs`, stages: preflight → pat-historical → gdbn → pat-realtime → verify-db → verify-desktop → cleanup.
- Each stage's exit code is in `web-modules/combined/reports/<stamp>/summary.json`.
- A failing stage does not stop later stages. Cleanup always runs last.

## When
- The QA owner asks for a combined or full PAT and GDBN regression.
- In a cycle plan, after the separate PAT and GDBN regressions (see the pat-regression and gdbn-regression skills).

## How
1. Preflight:
   - only the 40 first-pass source wafers exist;
   - no leftover real-time uploads exist. Delete them in their own pass first;
   - keep-awake is running, the Upload Service is RUNNING, and the desktop window is found;
   - the log offsets are recorded.
2. Run `node web-modules/combined/run-combined.mjs`. Use `--from <stage>` or `--only <stage,...>` to resume.
3. pat-realtime is refused while GDBN wafers exist: the clear-wafers guard blocks it.
   - Either run PAT real-time on its own (pat-regression);
   - or order the stages so that it runs before gdbn.
   - Record which one you did.
4. verify-desktop needs a fresh `expected.json`. Regenerate it before the stage; a stale file must not be used.
5. Afterwards:
   - check that the baseline is restored (40/40 first-pass wafers);
   - check every module log for new ERROR or Exception lines;
   - file real issues with evidence;
   - report per stage.

## Gotchas
- Cleanup runs from cwd `web-modules/gdbn`, because it needs that suite's env.
- Real-time uploads are deleted in a separate pass, using `reports/realtime-uploads.json`.
