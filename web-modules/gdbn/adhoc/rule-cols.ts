import { query } from '../src/core/db';
const r = query(`select top 4 * from GDBN_Rules order by 1 desc`);
for (const x of r) console.log(JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== null && /name|thresh|filter|repeat|gross|field|min|type|iter|optim|ratio|bin/i.test(k)))));
