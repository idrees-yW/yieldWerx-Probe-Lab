import { query } from '@core/db';
console.log(JSON.stringify(query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='GDBN_Dashboard'`).map(r=>r.c)));
