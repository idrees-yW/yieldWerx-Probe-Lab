import { query } from '@core/db';
console.log(JSON.stringify(query(`select Id, Type, TestPrograms, RequestStatus from SpcTemplate order by Id`)));
