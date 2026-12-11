import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Wafer_Sequence s, w.Wafer_ID id, w.Probing_Sequence ps, cast(w.IsActive as int) a, l.Program_Name tp from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Lot_ID in ('73631','73632') and try_cast(w.Wafer_ID as int) between 51 and 99`)));
