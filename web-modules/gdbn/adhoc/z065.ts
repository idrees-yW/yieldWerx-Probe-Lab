import { query, num } from '@core/db';
const z = query(`select w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Program_Name='PREBAKE' and l.Lot_ID='73631' and w.Wafer_ID='52' and w.Probing_Sequence=-4 and w.IsActive=1`);
const g = query(`select w.Wafer_Sequence s from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Program_Name='PREBAKE' and l.Lot_ID='73631' and w.Wafer_ID='52' and w.Probing_Sequence=-3 and w.IsActive=1`);
const src = query(`select top 1 Wafer_Sequence s from GDBN_Dashboard where New_Wafer_Sequence=${num(z[0]?.s)} order by ID desc`);
console.log(JSON.stringify({ z, g, zBuiltFrom: src }));
