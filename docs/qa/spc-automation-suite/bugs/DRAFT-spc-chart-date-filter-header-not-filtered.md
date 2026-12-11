# DRAFT — SPC chart Filter Options "Show Points Between Selected Time": the chart and "Failure Occurrences" follow the date range, but "Wafer Count", "Dies Count", "Average Yield" and the Data Summary still show all wafers

- **Status:** draft, not filed. The QA owner reproduces it and decides (2026-12-03).
- **Build:** 4.2.27.22023 (web http://localhost:9090). **Database:** yW_idrees_19_license2.
- **Data:** Customer X / WAFER SORT / 4670 / PREBAKE, lots 73631 and 73632 (20 historical wafers plus 4 real-time uploads on 2026-12-03 = 24 points).
- **Template:** 224 (Yield By Wafer/Screen, Rule9 "Yield drops from 98.5%", Live).
- **Proposed severity:** medium. The header and the Data Summary state figures for a population different from the one plotted. The plotted points and the failure count are right, so no stored value is wrong.
- **Related:** YWPD-38485. The filter's date boxes are read-only and the calendar does not open, so a user cannot set these dates at all today. The dates were set through the page's own date picker API for this reproduction.

## Steps to reproduce
1. Closed Loop Monitoring > SPC > SPC Template. Click "View Chart" on a Live Yield By Wafer template of 4670 / PREBAKE (here 224); the chart opens in a new tab.
2. Note the header: Lot Count 2, **Wafer Count 24**, Dies Count (P/F) 16,324/1,460, Average Yield 91.7904%, Failure Occurrences 24 Of 24. Data Summary: No. of Wafers 24, Passed Units 16324, Failed Units 1460, Total Units 17784, Yield 91.79%.
3. Filter Options > "Show Points Between Selected Time": Start Date 02/14/2022, End Date 02/15/2022. Click **Refresh Chart**.

## Expected
Everything on the chart describes the same filtered population:
- 18 points;
- Wafer Count 18;
- Dies Count, Average Yield and the Data Summary computed from those 18 wafers;
- Failure Occurrences 18 Of 18. Alternatively, "Of 24" if the "Of" deliberately refers to all points — product to confirm.

## Actual (2026-12-03 15:13, reproduced in front of the QA owner)
| Item | Value shown | Matches |
|---|---|---|
| Points plotted | 18 (wafers 1–7 of both lots plus the 4 uploads, whose test times are those of the 2022 source wafers) | filtered population ✔ |
| Failure Occurrences | **18 Of 24** | filtered (18) |
| Wafer Count | **24** | all wafers ✘ |
| Dies Count (P/F) | 16,324 / 1,460 | all wafers ✘ |
| Average Yield | 91.7904% | all wafers ✘ |
| Data Summary (No. of Wafers, Passed / Failed / Total Units, Yield) | 24 / 16324 / 1460 / 17784 / 91.79% | all wafers ✘ |

The "Passing Points" filter, by contrast, does update Wafer Count (to 0 when every point fails). Only the date filter leaves it unchanged.

Independent check (database, by finish time):

```sql
select count(*) from SpcTemplateResult r
  join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId
 where c.SpcTemplateId = 224
   and r.FinishTime >= '2022-02-14' and r.FinishTime < '2022-02-16'
```

This returns 18, which matches the plotted points and the failure count.

## Evidence
- `evidence/2026-12-03-wafer-count/chart-filter-02-14-to-02-15-2022.png`: 18 points on the axis; header "Wafer Count: 24", "Failure Occurrences: 18 Of 24"; Data Summary 24 wafers.
- Recon record: `.probe/artifacts/spc-automation-suite/10-spec/recon-2026-12-03.md` (chart window, Filter Options). Template 219 showed the same: "Wafer Count: 20" with "Failure Occurrences: 14 Of 20".

## RCA status
Not started. Inferred: the date filter re-queries the plotted points and the failure count, but the header statistics and the Data Summary are rendered from the unfiltered template summary.

## If filed
Use the same Jira fields as YWPD-38485 (parent YWPD-26854, component SPC, Affected version Iteration 4.2.27.22023, Affects version 4.2.27.22, Client yieldWerx, Severity 2, Priority Medium).
