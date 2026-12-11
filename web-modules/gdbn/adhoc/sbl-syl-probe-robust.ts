import { query } from '@core/db';
console.log(JSON.stringify(query(`select Rule_Name, InitialSYLMeanValue m, InitialSYLStdevValue s, SYLSignamValue k1, SYL2SignamValue k2, CalculateSBLMeanLastNoOfDataValues lastN from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%'`)));
console.log(JSON.stringify(query(`select t.Id, t.Type, t.SBLOrSYL1Mean, t.SBLOrSYL1Sigma, t.SBLOrSYL2Mean, t.SBLOrSYL2Sigma from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name like 'SBLSYL-REG-%'`)));
console.log(JSON.stringify(query(`select ALARM_TYPE, min(YW_SBL1_LIMIT_VALUE) b1, min(YW_SYL1_LIMIT_VALUE) y1, min(YW_SYL2_LIMIT_VALUE) y2, sum(SBL_SYL_FLAG) flagged from V_BI_SBLSYL where ALARM_INFO='SBLSYL-REG-CX-ROBUST' group by ALARM_TYPE`)));
