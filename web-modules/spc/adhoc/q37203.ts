import { query } from '../src/core/db';
const rows = query(`select w.Wafer_Sequence seq, w.Lot_Sequence lot, left(w.Policy_Name,22) pol, x.k, x.id from WAFER w cross apply (select count(distinct s.Wafer_ID) k, string_agg(s.Wafer_ID, '|') id from WAFER s where s.Lot_Sequence = w.Lot_Sequence and s.Probing_Sequence in (1,-1) and s.Wafer_Start_Time = w.Wafer_Start_Time and isnull(s.Wafer_Finish_Time,0) = isnull(w.Wafer_Finish_Time,0) and s.Wafer_ID <> 'delete' and s.Part_Count = w.Part_Count) x where w.Wafer_ID = 'delete' and w.Probing_Sequence = -6 order by w.Wafer_Sequence`) as {seq:number;lot:number;pol:string;k:number;id:string}[];
let cur=''; let line='';
for (const r of rows) { const key = r.pol+'@'+r.lot; if (key!==cur){ if(line) console.log(line); cur=key; line=key+': '; } line += `${r.seq}=${r.k>1?'['+r.id+']':r.id} `; }
console.log(line);
