import { query } from '@core/db';
console.log(JSON.stringify(query(`select o.name, o.type_desc from sys.sql_modules m join sys.objects o on o.object_id = m.object_id where m.definition like '%ssociat%' or (m.definition like '%FirstProbed_Wafer_Sequence%' and o.name like '%el%')`)));
console.log(JSON.stringify(query(`select Wafer_Sequence s, Wafer_ID, Probing_Sequence ps, FirstProbed_Wafer_Sequence fp, LinkedWaferID lk from WAFER w where Lot_Sequence = 45 and (TRY_CAST(Wafer_ID as int) in (1,2,3,81,82,83)) order by Wafer_ID, Wafer_Sequence`)));
