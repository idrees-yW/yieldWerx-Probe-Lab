import { query } from '@core/db';
for (const t of ['PAT_Dashboard','GDBN_Dashboard']) console.log(t, query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='${t}'`).map(r=>r.c).join(','));
console.log('WAFER', query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='WAFER' and (COLUMN_NAME like '%Source%' or COLUMN_NAME like '%Policy%' or COLUMN_NAME like '%Active%')`).map(r=>r.c).join(','));
console.log(JSON.stringify(query(`select l.Program_Name tp, l.Lot_ID lot, w.Probing_Sequence ps, count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Facility_ID='CUSTOMER X' and l.Part_Type='4670' and l.Lot_ID in ('73631','73632') group by l.Program_Name,l.Lot_ID,w.Probing_Sequence`)));
