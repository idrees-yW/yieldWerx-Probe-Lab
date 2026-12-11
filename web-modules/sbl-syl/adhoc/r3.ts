import { query } from '@core/db';
console.log(JSON.stringify(query(`select Rule_Name, count(*) n, max(cast(IsActive as int)) act from SBYL_Rules group by Rule_Name order by 2 desc`)));
