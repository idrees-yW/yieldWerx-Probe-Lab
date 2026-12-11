import { query } from '@core/db';
console.log(JSON.stringify(query(`select top 5 Id, Name, Type, RequestStatus, IsActive, SBLSYLRuleId from SpcTemplate where SBLSYLRuleId is null order by Id desc`)));
