import { query } from '@core/db';
console.log(JSON.stringify(query(`select (select count(*) from GDBN_Policies where IsActive=1 and PolicyName like 'GDBN-REG-%') pol, (select count(*) from GDBN_Rules where IsActive=1 and Rule_Name like 'GDBN-REG-%') rules`)));
