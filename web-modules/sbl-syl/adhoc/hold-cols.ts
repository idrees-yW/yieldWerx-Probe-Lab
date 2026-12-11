import { query } from '@core/db';
console.log(JSON.stringify(query(`select COLUMN_NAME c, DATA_TYPE t from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='SBYL_Rules_HoldData' order by ORDINAL_POSITION`).map(r=>`${r.c}:${r.t}`)));
