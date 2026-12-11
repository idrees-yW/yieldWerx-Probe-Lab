import { query } from '@core/db';
console.log(JSON.stringify(query(`select l.Lot_ID, w.Probing_Sequence ps, count(*) n from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Program_Name='PREBAKE' and l.Lot_ID in ('73631','73632') group by l.Lot_ID, w.Probing_Sequence order by 1,2`)));
console.log('marked', JSON.stringify(query(`select count(*) n from WAFER where Wafer_ID=char(100)+'elete'`)));
