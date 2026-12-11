import { query } from '@core/db';
console.log(JSON.stringify(query(`select Id from SpcTemplate`)));
