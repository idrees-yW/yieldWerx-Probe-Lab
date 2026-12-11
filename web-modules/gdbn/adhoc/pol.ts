import { query } from '../src/core/db';
const a = query(`select top 5 * from GDBN_AutomateBusinessRules order by 1 desc`);
console.log(JSON.stringify(a.map(x => Object.fromEntries(Object.entries(x).filter(([k,v]) => v!==null && /id|polic|name|active|automat/i.test(k))))).slice(0,1200));
const pr = query(`select p.*, r.Rule_Name from GDBN_PolicyWithRules p join GDBN_Rules r on r.ID = p.${'RuleID'} `);
console.log(JSON.stringify(pr.slice(-8)).slice(0,1500));
