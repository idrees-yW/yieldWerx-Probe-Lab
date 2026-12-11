import { query } from '@core/db';
console.log(JSON.stringify(query(`select Wafer_Sequence s, Wafer_ID, Probing_Sequence ps, Policy_Name, SourceWaferSequence src, FirstProbed_Wafer_Sequence fp, IsActive from WAFER where SourceWaferSequence in (6515,6201) or FirstProbed_Wafer_Sequence in (6515,6201)`)));
console.log(JSON.stringify(query(`select min(Wafer_Sequence) mn, max(Wafer_Sequence) mx, count(*) n from WAFER where Probing_Sequence <= -2`)));
