import { query } from '@core/db';
console.log(JSON.stringify(query(`select Wafer_Sequence, Wafer_ID, Probing_Sequence from WAFER where Wafer_Sequence in (6637,6638,6639)`)));
console.log(JSON.stringify(query(`select Probing_Sequence ps, count(*) n from WAFER group by Probing_Sequence`)));
