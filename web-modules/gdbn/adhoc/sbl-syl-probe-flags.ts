import { query } from '@core/db';
console.log(JSON.stringify(query(`select ALARM_TYPE t, SBL_SYL_FLAG f, count(*) n, min(ACTUAL_YIELD) mn, max(ACTUAL_YIELD) mx from V_BI_SBLSYL group by ALARM_TYPE, SBL_SYL_FLAG order by 1,2`)));
console.log(JSON.stringify(query(`select ALARM_TYPE t, ALARM_INFO r, ACTUAL_YIELD y, SBL_SYL_FLAG f, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2 from V_BI_SBLSYL where SBL_SYL_FLAG<>0`)));
console.log(JSON.stringify(query(`select top 5 * from SpcTemplateResult where ChartId in (8,9) and isnull(cast(IsViolated as int),0)=1`).slice(0,3)));
