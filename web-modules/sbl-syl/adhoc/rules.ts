import { query } from '@core/db';
console.log(JSON.stringify(query(`select Rule_Name, Status, MonitorBy, PassBinNumbers, FailBinNumbers from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%'`)));
