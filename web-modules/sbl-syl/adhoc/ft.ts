import { query } from '@core/db';
const lots = query(`select top 3 l.Lot_Sequence ls, l.Lot_ID, l.Program_Name, l.Facility_ID from LOT l where l.Facility_ID = 'FINAL TEST'`);
console.log(JSON.stringify(lots));
const w = query(`select top 3 w.Wafer_Sequence s, w.Wafer_ID, w.Probing_Sequence ps, w.Total_Unique_Dies tu, w.Part_Count pc, w.Good_Count g from WAFER w join LOT l on l.Lot_Sequence = w.Lot_Sequence where l.Facility_ID = 'FINAL TEST'`);
console.log(JSON.stringify(w));
const s = Number(w[0]!.s);
console.log(JSON.stringify(query(`select count(*) n, count(distinct cast(X as varchar)+','+cast(Y as varchar)) xy, count(distinct Unit_Number) units, count(distinct Die_Sequence) ds, sum(case when X is null then 1 else 0 end) nullx, sum(case when IsIncludeInYield=1 then 1 else 0 end) iy from MP6908GJ_R12_ACCO_QUAD_PKC_FT_PGS_001 where Wafer_Sequence = ${s}`)));
console.log(JSON.stringify(query(`select HBin_Number hb, count(*) n from MP6908GJ_R12_ACCO_QUAD_PKC_FT_PGS_001 where Wafer_Sequence = ${s} and IsIncludeInYield = 1 group by HBin_Number`)));
