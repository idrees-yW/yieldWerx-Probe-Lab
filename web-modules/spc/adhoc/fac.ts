import { query } from '@core/db';
console.log(JSON.stringify(query(`select Id, Type, Facility, WorkCenter, Devices, IsActive, RequestStatus, SBLSYLRuleId from SpcTemplate where isnull(IsActive,1)=1 order by Id`)));
console.log(JSON.stringify(query(`select distinct l.Facility_ID f from LOT l where upper(l.Facility_ID)='CUSTOMER X'`)));
console.log(JSON.stringify(query(`select Facility_ID, Facility_Name from FACILITY where upper(Facility_ID) like 'CUSTOMER X%'`).slice(0,5)));
