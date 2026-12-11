import { query } from '@core/db';
const p = (s: string) => console.log(JSON.stringify(query(s)));
p(`select Type, count(*) n, sum(case when SBLSYLRuleId is null then 1 else 0 end) spc from SpcTemplate group by Type`);
p(`select top 15 Id, Name, Type, Facility, Device, TestProgram, IsActive, CreatedDate from SpcTemplate where SBLSYLRuleId is null order by Id desc`);
p(`select COLUMN_NAME c from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME='SpcTemplate' order by ORDINAL_POSITION`);
