import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Wafer_Sequence s, w.Wafer_ID, w.Probing_Sequence ps from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Lot_ID in ('73631','73632') and TRY_CAST(w.Wafer_ID as int) between 51 and 99`)));
