import { query } from '@core/db';
console.log(JSON.stringify(query(`select Rule_Name, FailBinNumbers, PassBinNumbers, Status, IsActive from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%'`)));
console.log(JSON.stringify(query(`select count(*) n from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name like 'SBLSYL-REG-%'`)));
