import { query } from '@core/db';
const cols = query(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='SpcTemplate' and (COLUMN_NAME like '%Status%' or COLUMN_NAME like '%Approv%' or COLUMN_NAME like '%Reject%' or COLUMN_NAME like '%View%' or COLUMN_NAME like '%Request%' or COLUMN_NAME like '%Active%')`).map((r) => r.c);
console.log(cols);
console.log(JSON.stringify(query(`select Id, Type, ${cols.join(',')} from SpcTemplate where Id in (99,100)`)));
