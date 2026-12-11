import { query } from '@core/db';
const r = query(`select * from SBYL_Rules where Rule_Name='SBLSYL-REG-CX-ROBUST'`)[0]!;
console.log(JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k]) => /robust|NoOf|Days|Data|Initial|Execute/i.test(k)))));
