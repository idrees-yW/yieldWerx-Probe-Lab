import { query } from '@core/db';
console.log(JSON.stringify(query(`select count(*) n from WAFER where Wafer_Sequence in (6300,6301,6302)`)));
