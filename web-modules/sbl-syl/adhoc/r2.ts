import { query } from '@core/db';
console.log(JSON.stringify(query(`select r.Rule_Name, r.Status, r.Message, r.CalculateSBLMeanLastNoOfDataValues lastN, r.InitialSBLMeanValue m, (select count(*) from SpcTemplate t where t.SBLSYLRuleId = r.ID) tpl from SBYL_Rules r where r.Rule_Name like 'SBLSYL-REG-%'`)));
