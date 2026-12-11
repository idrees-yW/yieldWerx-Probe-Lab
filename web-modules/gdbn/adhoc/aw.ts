import { query } from '@core/db';
console.log(JSON.stringify(query(`select (select x.* from WAFER x where x.Wafer_Sequence=6998 for json path, without_array_wrapper) j`)));
console.log(JSON.stringify(query(`select count(*) n from prebake_001 where Wafer_Sequence=6998`)));
