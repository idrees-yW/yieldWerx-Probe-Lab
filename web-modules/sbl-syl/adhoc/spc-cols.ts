import { query } from '@core/db';
console.log(query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='PREBAKE_001'`).map((r) => r.c).join(','));
console.log(query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='SpcTemplateResult'`).map((r) => r.c).join(','));
console.log(query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='SpcTemplateControlLimit'`).map((r) => r.c).join(','));
console.log(JSON.stringify(query(`select l.Lot_ID, w.Wafer_ID, w.Wafer_Sequence s, w.Probing_Sequence ps, w.Good_Count g, w.Part_Count n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Program_Name='PREBAKE' and w.Wafer_ID in ('1','5') order by l.Lot_ID, w.Wafer_ID, w.Probing_Sequence`)));
