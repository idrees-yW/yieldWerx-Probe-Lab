import { query } from '@core/db';
console.log(JSON.stringify(query(`select top 1 * from LOT where Program_Name='PREBAKE'`)));
console.log(JSON.stringify(query(`select top 1 * from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Program_Name='PREBAKE'`).map(r=>Object.keys(r))));
console.log(JSON.stringify(query(`select ID, Rule_Name, PassBinNumbers, FailBinNumbers, CalculateSBLMeanLastNoOfDataValues, BinType, MonitorBy from SBYL_Rules`)));
console.log(JSON.stringify(query(`select top 3 * from V_BI_SBLSYL where ALARM_INFO='SBLSYL-REG-CX-RULE'`)));
