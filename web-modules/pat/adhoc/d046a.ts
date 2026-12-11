import { query } from '@core/db';
console.log(JSON.stringify(query(`select ID, Wafer_ID, Wafer_Sequence, Status, PAT_Wafer_Sequence, cast(IsProcessed as int) p from PAT_Dashboard where Wafer_Sequence in (7211,7217,7223,7257,7268,7276) order by ID`)));
