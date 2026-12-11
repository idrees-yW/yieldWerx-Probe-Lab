import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Probing_Sequence ps, l.Lot_ID, count(*) n, min(w.Wafer_Sequence) mn, max(w.Wafer_Sequence) mx, sum(case when isnull(w.IsActive,1)=1 then 1 else 0 end) active from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where w.Probing_Sequence < -1 group by w.Probing_Sequence, l.Lot_ID order by 1,2`)));
