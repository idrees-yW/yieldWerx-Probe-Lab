# SPC Template: Search posts to the misspelled /GenerateSPCTempateGridReport (404) and the page-wide loading cover never clears, so View Chart and Reject cannot be clicked

- **Status:** FILED as YWPD-38352 (2026-11-28)
- **Build:** 4.2.27.22023 (web localhost:9090). **Database:** yW_idrees_19_license2
- **Found during:** SPC regression, 2026-11-28 (SPC run 6, every Search; reproduced alone with adhoc/evidence-template-search-404.spec.ts)
- **Proposed severity:** high. After a Search that lists a template, the whole "Realtime SPC Templates" page stays under a half-transparent cover (#dim-cover, opacity 0.5, z-index 2147483647) with a spinner. The template's "View Chart", "Reject" and "Update Settings" actions cannot be clicked until the page is reloaded.

## Steps to reproduce
1. Have at least one SPC template for device 4670 (for example one requested from desktop Yield By Wafer/Screen).
2. Web: Closed Loop Monitoring > SPC > SPC Template. Devices "4670". Click **Search**.
3. Wait 60 s, then try to click "View Chart" or "Reject" in the Actions column.

## Expected
The grid loads, the loading cover disappears, and the row actions can be clicked.

## Actual
- Network: `POST /SPC/GenerateSPCReportData?...` answers 200, then **`POST http://localhost:9090/GenerateSPCTempateGridReport` answers 404**. Note the "Tempate" spelling and the missing "/SPC" prefix.
- #dim-cover stays visible: 60 s, 180 s, and up to 9 minutes in the suite.
- A click on "View Chart" is refused: `<div id="dim-cover"></div> intercepts pointer events`.
- With no template listed, the 404 call is not made and the cover clears.

## Evidence
- `evidence/2026-11-28-template-search-404-1-opened.png`
- `evidence/2026-11-28-template-search-404-2-60s-after-search.png`: one template row, page greyed, spinner shown.
- SPC run 6 log (`web-modules/spc/reports/regression/2026-11-28-03-15/historical.log`): 5 × `[http 404] POST /GenerateSPCTempateGridReport`, each followed by `#dim-cover still shown after 180 s {"display":"block","opacity":"0.5","z":"2147483647"}`.

## RCA status
Not started. Inferred: the grid-report URL in the SPC Template page script is misspelled and/or missing its controller prefix (compare `/SPC/GenerateSPCReportData`).
