import { query } from '@core/db';
console.log(JSON.stringify(query(`select ID, Wafer_ID, Wafer_Sequence, Status, PAT_Wafer_Sequence, IsProcessed, cast(IsActive as int) a, left(ErrorMessage,200) err, Date_Modified from PAT_Dashboard where Wafer_Sequence in (7257,7268,7276) order by ID`)));
console.log(JSON.stringify(query(`select count(*) n from WAFER where Wafer_Sequence in (7257,7268,7276)`)));
console.log(JSON.stringify(query(`select Status, count(*) n from PAT_Dashboard where ID > (select max(ID)-80 from PAT_Dashboard) group by Status`)));
