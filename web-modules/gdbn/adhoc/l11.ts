import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Wafer_Sequence s, w.Wafer_ID id, w.Lot_Sequence ls, l.Work_Center wc, l.Facility_ID f from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Part_Type='4670' and l.Lot_ID='73631' and l.Program_Name='PREBAKE' and w.Probing_Sequence=1 order by w.Wafer_ID`)));
