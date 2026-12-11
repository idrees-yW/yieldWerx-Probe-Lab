import { query } from '@core/db';
console.log(JSON.stringify(query(`select count(*) n, min(ID) mn, max(ID) mx from SBYL_Rules`)));
console.log(JSON.stringify(query(`select top 30 ID, Rule_Name, cast(IsActive as int) a, Status from SBYL_Rules order by ID desc`)));
console.log(JSON.stringify(query(`select count(*) n from SpcTemplate`)));
