import { query } from '@core/db';
console.log(JSON.stringify(query(`select Id, Facility, RequestStatus from SpcTemplate`)));
