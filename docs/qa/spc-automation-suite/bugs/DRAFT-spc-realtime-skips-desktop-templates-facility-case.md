# SPC: a template requested from the desktop gets no real-time points. The SPC service filters templates by facility case-sensitively ("Customer X" ≠ "CUSTOMER X")

- **Status:** FILED as YWPD-38351 (2026-11-28)
- **Build:** 4.2.27.22023 (web localhost:9090, SPC API27 :13020, desktop 4.2.27.22023). **Database:** yW_idrees_19_license2
- **Found during:** SPC regression (weekend plan), 2026-11-28. Reproduced twice: template 127 at 04:34, and templates of the run at 06:02–06:03.
- **Proposed severity:** high. SPC real-time monitoring silently stops for every template requested from the desktop. No new point is plotted, no Rule9 "Yield drops from" failure is raised, and no alert e-mail is sent. Historical processing works, so the chart looks healthy.

## Steps to reproduce
1. Desktop: Yield Trend > Yield By Wafer/Screen, Facility "Customer X" (the facility list shows this spelling), Test Program PREBAKE, lots 73631 and 73632. Execute, then Time Period OK.
2. Click "Create/Request SPC Template". In SPC Settings set Historical Data Time Frame to Years / 5, then Save Changes, then OK.
3. Web: SPC Template, then View Chart. The chart shows 20 wafers. Keep Realtime SPC open.
4. Upload new wafers of the same facility, work center, device, test program and lot through the Upload Service (process "REG-RT Customer X"). The lots are stored with Facility_ID "CUSTOMER X".

## Expected
Each uploaded wafer is added to the open SPC chart (Wafer Count 20 → 23) and to SpcTemplateResult, and is checked against Rule9.

## Actual
- The chart stays at Wafer Count 20.
- No SpcTemplateResult row is written for the uploaded wafers (6646–6648, then 6649–6651).
- yw_SPC_service.log for each upload:

```
Total templates found: 2
Total templates after filtering against facility CUSTOMER X and workcenter WAFER SORT: 0
```

- The templates are stored with `SpcTemplate.Facility = 'Customer X'` (the desktop list's spelling), while the wafers' `LOT.Facility_ID = 'CUSTOMER X'`.
- The SBL/SYL templates of the same lot (Facility stored in upper case) are checked and updated by the same upload: "Checking wafer 6646 for Template 128…139".

## Evidence
- `evidence/2026-11-28-spc-realtime-chart-not-updated.png`: Realtime SPC after the 3 uploads, Wafer Count 20.
- `evidence/2026-11-28-spc-realtime-facility-filter-log.txt`: SPC service log excerpt.
- Automated case TC-SPC-REG-019 (`web-modules/spc`, run 2026-11-28-00-47, realtime stage): "Wafer Count expected 23, received 20".

## DB queries
```sql
select Id, Type, Facility, WorkCenter, Devices, RequestStatus from SpcTemplate where SBLSYLRuleId is null;
select distinct Facility_ID from LOT where upper(Facility_ID) = 'CUSTOMER X';
select r.WaferSequence from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id = r.SpcTemplateControlLimitId
 where c.SpcTemplateId = <id> and r.WaferSequence in (<uploaded sequences>);   -- returns nothing
```

## RCA status
Not started. Inferred from the log: the facility comparison in the real-time template filter is case-sensitive, and/or the desktop stores the facility in display case.
