import { query } from '@core/db';
console.log(JSON.stringify(query(`select RecordType, IsActive, Status, count(*) n, count(distinct Wafer_Sequence) srcs, count(distinct New_Wafer_Sequence) news, min(ID) minid, max(ID) maxid from GDBN_Dashboard group by RecordType, IsActive, Status`)));
console.log(JSON.stringify(query(`select top 12 ID, RecordType, Wafer_ID, Lot_ID, Wafer_Sequence, New_Wafer_Sequence, IsActive, Date_Modified from GDBN_Dashboard where RecordType='GDBNZ' order by ID desc`)));
