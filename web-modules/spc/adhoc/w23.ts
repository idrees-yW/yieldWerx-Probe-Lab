import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Wafer_Sequence s, w.Wafer_ID, w.Probing_Sequence ps, w.IsActive, l.Lot_ID from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Part_Type='4670' and l.Program_Name='PREBAKE' and upper(l.Facility_ID)='CUSTOMER X' and w.Wafer_Sequence > 6000`)));
