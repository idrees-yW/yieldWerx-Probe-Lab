import { query } from '@core/db';
console.log(JSON.stringify(query(`select ALARM_TYPE t, LOT_ID, ACTUAL_YIELD y, SBL_SYL_FLAG f, YW_SBL1_LIMIT_VALUE b1, YW_SBL2_LIMIT_VALUE b2, YW_SYL1_LIMIT_VALUE y1, YW_SYL2_LIMIT_VALUE y2 from V_BI_SBLSYL where ALARM_INFO='SBLSYL-REG-CX-LOT' order by ALARM_TYPE, DataOrder`)));
console.log(JSON.stringify(query(`select CalculateSBLMeanLastNoOfDataValues lastN, InitialSYLMeanValue m, InitialSYLStdevValue s from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-LOT'`)));
