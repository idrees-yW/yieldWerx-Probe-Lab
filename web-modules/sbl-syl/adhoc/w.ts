import { query } from '@core/db';
console.log(JSON.stringify(query(`select Wafer_Sequence s, Wafer_ID, Probing_Sequence ps, IsActive, Wafer_Start_Time from WAFER where Wafer_Sequence between 6290 and 6310 order by 1`)));
