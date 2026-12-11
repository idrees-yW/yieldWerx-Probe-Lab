import { query } from '@core/db';
console.log(JSON.stringify({
 rules: query(`select top 0 * from GDBN_Rules`),
 pols: query(`select ID, PolicyName, IsActive from GDBN_Policies where PolicyName like 'GDBN-REG-%'`),
 autoG: query(`select a.ID, a.PolicyID, a.Status, a.IsActive from GDBN_AutomateBusinessRules a where a.IsActive=1`),
 autoP: query(`select a.ID, a.PolicyID, a.Status from PAT_AutomateBusinessRules a where a.IsActive=1`),
 web: query(`select l.Facility_ID f, w.Probing_Sequence ps, count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where w.Probing_Sequence<=-2 group by l.Facility_ID, w.Probing_Sequence`),
}, null, 1));
