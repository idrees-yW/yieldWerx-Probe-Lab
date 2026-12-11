# DRAFT — SPC: after "Save changes" in the web chart Settings (OK on "regenerate chart"), the template stays "Chart Updated" (PAUSED) and the SPC service no longer adds real-time points to it

- **Status:** NOT TO BE FILED: a **known issue** (QA owner 2026-12-03: "its basically known issue, it appears due to making changes through edit settings"). Kept as the reference for the cases and the automation.
- **Build:** 4.2.27.22023 (web http://localhost:9090, IIS site "SPC API27"). **Database:** yW_idrees_19_license2.
- **Data:** Customer X / WAFER SORT / 4670 / PREBAKE, lots 73631 / 73632. Real-time uploads go through the Upload Service process "REG-RT Customer X".
- **Template:** 219 (Yield By Wafer/Screen, Rule9 98.5%), created from the desktop and Live after "View Chart". It was deleted afterwards as suite test data; the steps below recreate the situation.
- **Proposed severity (if a bug):** high. SPC monitoring of the template stops without any message after an ordinary settings change. New wafers are neither plotted nor checked against the rule, so no alarm can be raised.

## Open question for the product
Is "Chart Updated" meant to be a waiting state, for example until someone approves the change or until a regeneration job finishes? If so, what returns the template to Live? Viewing the chart again and recycling the SPC API app pool did not.

## Steps to reproduce
1. Desktop: create a Yield By Wafer/Screen SPC template for Customer X / PREBAKE (Years / 5).
2. Web: SPC Template > "View Chart". RequestStatus becomes **Live**, and the grid shows "View Chart | Update Settings".
3. Upload one wafer to lot 73631 through the Upload Service. **Control:** the Live template gains the point; the SPC service log shows "Checking wafer <seq> for Template <id>" and "Real time processing started for template id # <id>".
4. On the chart: gear > Edit Settings (or "Update Settings" in the grid). Change Max Points To Draw (for example 25 → 1400) or the Rule9 value. Click **Save changes**, then **OK** on "Click [OK] to regenerate chart or [Cancel] to apply this setting to new uploaded data." The message "Success! Chart settings have been saved successfully." appears.
5. Check the template: `select RequestStatus from SpcTemplate where Id = <id>` returns **"Chart Updated"**. The chart header shows a green **PAUSED** label. The gear menu no longer offers "Add to Favourite"; it did while Live.
6. Upload another wafer to lot 73631 (Upload Service). Wait 10 minutes; refresh the chart (Refresh Charts).
7. Optional: open "View Chart" again from the grid; recycle the "PAT API27" app pool (it hosts SPC API27); upload once more.

## Expected
After the settings are saved (and the chart is regenerated with OK), the template continues to be monitored: it returns to Live, or stays in a state the SPC service still processes. Each new wafer adds a point and is checked against the rule. If a waiting state is intended, the screen says what is pending and how to resume.

## Actual (2026-12-03)
- 219 was Live and had 20 historical points.
- At 13:41 its settings were saved through the web Settings dialog with OK on "regenerate" (Max Points To Draw 1400 / 1 / 25, Rule9 95 / 98.5, recipient). RequestStatus became **"Chart Updated"** and stayed so (UpdatedOn unchanged; ModifiedOn 13:41).
- 4 wafers were uploaded to lot 73631 afterwards: 7518 (13:59), 7519 (14:01), 7520 (14:40, after the app pool recycle) and 7523 (14:47). **219 got none of them**: still 20 points in SpcTemplateResult, and the chart still showed Wafer Count 20 after Refresh Charts.
- For wafer 7523, template 221 (Live, Yield By Lot, same device) was processed while 219 was not considered at all. SPC service log:
  ```
  14:47:57 Checking wafer 7523 for Template 221
  14:48:02 SPC : Real time processing started for template id # 221
  14:48:03 SPC status of incoming point for template SPC Template 12/3/2026 1:35:52 PM is FAIL
  14:48:27 Updating template status to TEMPLATE_PROCESSED
  ```
  There is no "Checking wafer 7523 for Template 219".
- "View Chart" on 219 again, and the app pool recycle, left the status at "Chart Updated".

## Evidence
- `evidence/2026-12-03-chart-updated/yw_SPC_service-excerpt.log`: the SPC service lines for the four uploads; only template 221 appears.
- `evidence/2026-12-03-chart-updated/219-chart-after-refresh.png`: 219 after Refresh Charts, still 20 wafers.
- Chart header HTML captured during recon: `<label class="label label-green">PAUSED</label>`, and the gear menu without "Add to Favourite".
- Recon record: `.probe/artifacts/spc-automation-suite/10-spec/recon-2026-12-03.md` (Lifecycle table, "Chart Updated" row).

## Not yet checked (worth doing before deciding)
- Whether **Cancel** on the regenerate question ("apply this setting to new uploaded data") also leaves the template in "Chart Updated". The 2026-12-03 recon only used OK.
- Whether any later action (a desktop action, the template grid, a time delay, the SPC calculation job) moves "Chart Updated" back to Live.

## RCA status

**2026-12-04: likely cause filed as YWPD-38506.** Every web settings save with OK on "regenerate" fails on the server (yw_web.log): DeleteTemplateData is refused because the AFTER DELETE triggers call msdb sp_send_dbmail, then NullReferenceException and AutoMapperMappingException. The template is left "Chart Updated", which the SPC service skips. A Max-Points-only save (no "regenerate" question) stays Live.
Not started. Observed: the SPC service considers only Live templates for a new wafer (Ready For Approval and Rejected templates are also skipped, which is expected). Inferred: "Chart Updated" is not treated as an active state by the real-time worker, and nothing moves it back to Live after the regeneration.
