import { query } from '@core/db';
console.log(JSON.stringify(query(`select w.Wafer_Sequence, w.Wafer_ID from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where l.Lot_ID in ('73631','73632') and l.Facility_ID='CUSTOMER X' and try_cast(w.Wafer_ID as int) > 25 and w.Probing_Sequence >= -1`)));
