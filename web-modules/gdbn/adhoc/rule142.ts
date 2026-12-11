import { query } from '../src/core/db';
const x = query(`select * from GDBN_Rules where ID = 142`)[0]!;
console.log(JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== null && /name|thresh|filter|repeat|gross|field|min|type|iter|optim|ratio|target|pass|fail/i.test(k)))));
const f = query(`select * from GDBN_Filters where ID in (${Number(x.Gross_Filter_ID ?? 0)}, ${Number(x.Repeat_Filter_ID ?? 0)})`);
console.log(JSON.stringify(f));
const d = query(`select * from GDBN_RulesDetails where RuleID = 142`); console.log(JSON.stringify(d).slice(0,800));
