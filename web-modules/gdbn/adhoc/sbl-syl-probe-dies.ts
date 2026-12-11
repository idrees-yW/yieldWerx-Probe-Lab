import { query } from '@core/db';
for (const s of [1074, 1080, 1084, 1085]) {
  console.log(s, JSON.stringify(query(`select Total_Unique_Dies tu, Total_Unique_Dies_WithoutFilter tuw, Good_Count g, Part_Count pc, cast(Yield as float) y, Defined_Die_Count ddc, Total_Dies_In_File tf from WAFER where Wafer_Sequence=${s}`)));
  console.log('  by iy/pf/hb', JSON.stringify(query(`select cast(IsIncludeInYield as int) iy, PF_Flag pf, HBin_Number hb, SBin_Number sb, count(*) n from prebake_001 where Wafer_Sequence=${s} group by IsIncludeInYield, PF_Flag, HBin_Number, SBin_Number order by 1,2,3`)));
}
console.log(JSON.stringify(query(`select top 1 * from prebake_001 where Wafer_Sequence=1074`).map(r => Object.keys(r).filter(k => !/^T\d+$/.test(k)))));
