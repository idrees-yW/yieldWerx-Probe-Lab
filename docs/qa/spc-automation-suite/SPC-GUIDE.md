# SPC in yieldWerx — a working guide

For QA engineers, developers and module owners who need to test, explain or support SPC. Everything here was observed on build 4.2.27.22023 (database yW_idrees_19_license2) while running the SPC regression suite (`web-modules/spc`, cases TC-SPC-REG-001 … 020). Where behaviour is a known defect, the Jira key is given.

## 1. What SPC is, and why fabs use it

**Statistical Process Control (SPC)** watches a measured value over time and raises an alarm when the value behaves in a way that normal process noise cannot explain. In semiconductor test the watched values are usually:

- **yield** of each wafer or lot (passed dies ÷ tested dies), and
- **parametric results** (for example the mean current of a test across a wafer).

Each new wafer or lot becomes one point on a chart. Limits are drawn around the expected level. A point outside a limit, or a suspicious pattern of points (a run on one side, a trend), is a rule violation. It means something has changed in the process or on the tester. The engineer then holds the lot, checks the equipment, or tells the fab.

SPC matters because a yield drop found on the third wafer of a lot costs far less than one found after a whole week of production.

## 2. The pieces in yieldWerx

| Piece | Where | What it does |
| --- | --- | --- |
| SPC template | created on the **desktop** from a report | Says what to monitor (facility, work center, device, test program, report type, parameter), the history to start from, the rules and the alert e-mail |
| Realtime SPC Templates window | web: Closed Loop Monitoring > SPC > SPC Template | Lists templates; **View Chart** and **Reject** |
| Realtime SPC Charts | web: Closed Loop Monitoring > SPC > Realtime SPC | Live charts of every Live template |
| SPC Dashboard | web: Closed Loop Monitoring > SPC > SPC Dashboard | Charts marked as favourites |
| MR2, Failure Summary | web: Closed Loop Monitoring > SPC | Reports, with Export to Excel |
| SPC service | Windows service; log `C:\YieldWerxLogs\yw_SPC_service.log` | Adds a point for every new wafer to every matching Live template |
| Tables | SpcTemplate, SpcTemplateControlLimit, SpcTemplateResult, SpcTemplateResultSummary, SpcTemplate_Log | Template, limits, points, summary |

## 3. Creating a template (desktop)

1. Open a report:
   - **Reports > Yield Trend > Yield By Wafer/Screen**: one point per wafer.
   - **Reports > Yield Trend > Yield By Lot**: one point per lot.
   - **Reports > Parametric Reports > Parametric Trend**: one point per wafer or per lot for a test parameter. Group By must be Wafer or Lot, and Plot By anything other than None (Mean, Std. Dev., Cp, Cpk).
2. Select the facility, work center, device, test program, lots and wafers, then click **Execute**. The Yield reports ask for a Time Period; Parametric Trend needs one or more parameters selected.
3. Parametric Trend only: tick **Select All** (bottom left) to include every displayed parameter. **One template is created per parameter.**
4. Click **Create/Request SPC Template**. The **SPC Settings** dialog opens:
   - **General Settings**:
     - Chart Title.
     - Historical Data Time Frame (Time Period + Interval). Any value is valid; the suite uses Years / 30 so that no historical wafer is missed.
     - Check boxes: Generate SPC alerts on historical chart data, **Alert on Lot Completion**, Update MES on WIP, Process multiple test programs, Enable MES Integration.
     - Parametric Trend only: Group By, Limit On and Monitoring On.
   - **SPC Alarm Settings**: Sending Alert Email Address and Alert Recipient Email IDs. The suite always uses the current Windows user's address.
   - **SPC Rules**:
     - Yield templates: Rule9, "Yield drops from" (default 98.5 % for Yield By Wafer), and Yield Calculation On (All Passed Bins, Bin 1, ...).
     - Parametric templates: the Western Electric rules Rule1–Rule7. Rule1, the default, is "1 point more than 3 standard deviations from the centerline".
   - **CTL Calculations** (Parametric only): Dynamic, Number of starting points (default 3), Recalculate Control Limits After (default 100).
   - **Test Parameters** (Parametric only): the parameters the template will monitor.
5. Click **Save Changes**. The message "SPC Template has been created successfully!" appears; click OK.

**"SPC Template already Exists!"** appears when a template with the same selection exists. The QA owner's rule: delete the existing template rows from SpcTemplate, then create again.

"Alert on Lot Completion" is stored as the inverse of SpcTemplate.AlertOnWIP. When the box is ticked, AlertOnWIP = 0, and both the desktop and the web dialog use this mapping. Its effect appears when the lot completes, which is LOT.WIP going from 0 to 1.

## 4. Template lifecycle

| Status (SpcTemplate.RequestStatus) | Meaning | How it is reached |
| --- | --- | --- |
| Ready For Approval | Created, not yet viewed | Save Changes on the desktop |
| Live | Monitored: new wafers add points | first **View Chart** (briefly "Chart Created" in between) |
| Rejected | Removed from the active list | **Reject** in the templates grid (no confirmation, by design) |
| Chart Updated (chart shows PAUSED) | Settings were changed in the web | Edit Settings > Save changes. Known behaviour: the template gets no more real-time points |

## 5. How each value is calculated

**Yield templates** (checked against the die table, every run):

- Total Units = dies of the wafer with IsIncludeInYield = 1.
- Passed Units = those dies with PF_Flag 'P'.
- Wafer point = Passed ÷ Total × 100.
- Lot point = summed Passed ÷ summed Total of the lot's wafers.
- One wafer per (lot, Wafer_ID): the merged wafer (Probing_Sequence -1) when it exists, otherwise probe 1.
- Rule9 "Yield drops from X": the LCL line is X, and every point below X is a failure occurrence.

**Parametric Trend templates**:

- CTL = mean of every die value in the starting points (the first N points, stored with IsCalculatingCTL = 1).
- UCL / LCL = CTL ± 3 × the population standard deviation of those die values.
- Group By Lot: the lot point is the mean of the lot's die values (equal to the average of its wafer means).

**MR2 report** (Chart Type Yield By Lot):

- On the page: one yield per lot under "Lot Stats", the template's LCL, and Min / Max.
- In the export, additionally: Mean (plain average of the lot yields), Stdev (population), Cpl = (Mean − LCL) ÷ (3 × Stdev), and Cpk = Cpl when no UCL exists.

**Failure Summary** lists every failed point: lot, wafer, SPC Lower Limit, the yield value and "Failure YES".

## 6. Real time: how a new wafer reaches the chart

1. A data file is loaded by the **Upload Service** (Admin Utilities > Upload Service Manage). A desktop Upload-icon upload does not reach the SPC service.
2. The SPC service logs "Checking wafer <seq> for Template <id>", then "Real time processing started for template id # <id>", then "… has been saved successfully".
3. The open chart in the browser refreshes by itself; **Refresh Charts** forces it.

The template's metadata (facility, work center, device, test program, lot) must match the file. Only Live templates receive points.

**Known defect YWPD-38827:** with two or more Live templates, the service logs "Total templates found: N", then "after filtering against facility CUSTOMER X …: 0", and no template gets the point. The templates store the facility as "Customer X" while the wafers carry "CUSTOMER X". With a single Live template, real time works.

## 7. Web functions

- **Templates grid**:
  - filters: Devices, Test Parameters, From / To Date. **Search** answers 404, known defect YWPD-38352.
  - Reset.
  - 10 rows per page (100 available).
  - Actions: View Chart, Reject.
- **Charts**:
  - Refresh Charts.
  - the Setting icon: Refresh Chart, Edit Settings, Add to Favourite / Remove From Favorite, Deactivate Chart.
  - Filter Options: Passing / Failing Points, start and end date, Sort Option, Show Inactive Wafers, Refresh Chart, Reset Filter.
  - Options > **Test Chart** > Plot on Chart. This stores a simulated point (SpcTemplateResult.IsSimulated = 1) that the service processes like a real one.
  - header: Wafer Count, Average Yield, Dies Count, Failure Occurrences.
- **Edit Settings**:
  - Chart Title and Process Historical Data Date are greyed out.
  - Max Points To Draw limits the points drawn.
  - Saving logs a server error every time (sp_send_dbmail permission, known defect YWPD-38506), but the values are stored.

## 8. Known defects (status on 2026-12-09)

| Jira | Summary | Status in this run |
| --- | --- | --- |
| YWPD-38827 | Real-time points dropped with two or more Live templates | present |
| YWPD-38843 | Failure Summary lists every failed point twice (page and export) | present |
| YWPD-38841 | MR2 keeps loading when the search finds nothing | present |
| YWPD-38506 | Edit Settings save: server error (sp_send_dbmail permission, NullReferenceException) | present |
| YWPD-38352 | Template Search answers 404 | present |
| YWPD-35508 | MR2 Mean / Stdev shown divided by 1000 | fixed (the reporter re-tests it) |
| YWPD-38847 | Suggestion: log "Ping:Ping" again for Test Chart > Plot on Chart | open |
| draft | Failure Summary "LOT Yield" is not the SPC lot yield | for the owner's decision |

## 9. Testing tips

- Never hard-code counts or ids. Derive wafer counts from the database, and give real-time uploads the lot's next free wafer id.
- Before calling real time broken, watch the SPC log and refresh the chart. Check how many templates are Live (YWPD-38827).
- Reproduce a suspected defect live for the QA owner before filing it.
- Clean up only what the suite created: its SpcTemplate rows (by Id) and its uploaded wafers (database mark + desktop Delete Data).
