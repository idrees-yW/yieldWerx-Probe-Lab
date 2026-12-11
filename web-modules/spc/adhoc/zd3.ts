import { query } from '@core/db';
console.log(JSON.stringify(query(`select Automated_Policy_ID p, RecordType, Status, IsActive, count(*) n, min(Date_Modified) first, max(Date_Modified) last from GDBN_Dashboard where RecordType='GDBNZ' group by Automated_Policy_ID, RecordType, Status, IsActive order by 1`)));
const t = query(`select TABLE_NAME t from INFORMATION_SCHEMA.TABLES where TABLE_NAME like '%Automat%'`).map(r=>r.t); console.log(t);
