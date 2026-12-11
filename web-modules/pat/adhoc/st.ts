import { query } from '@core/db';
console.log(JSON.stringify(query(`select p.ID, p.PolicyName, a.ID abr, cast(a.IsActive as int) aa, a.Status from PAT_Policies p left join PAT_AutomateBusinessRules a on a.PolicyID=p.ID and a.IsActive=1 where p.IsActive=1 and p.PolicyName like 'PAT-REG-%'`)));
