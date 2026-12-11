import { query } from '@core/db';
const marked = `(select Wafer_Sequence from WAFER where Wafer_ID = char(100)+'elete')`;
console.log('children of marked, not marked', JSON.stringify(query(`select Wafer_Sequence s, Wafer_ID, Probing_Sequence ps, SourceWaferSequence src, FirstProbed_Wafer_Sequence fp from WAFER where (SourceWaferSequence in ${marked} or FirstProbed_Wafer_Sequence in ${marked} or TRY_CAST(LinkedWaferID as int) in ${marked}) and Wafer_ID <> char(100)+'elete'`)));
console.log('marked rows', JSON.stringify(query(`select Wafer_Sequence s, Probing_Sequence ps, SourceWaferSequence src, FirstProbed_Wafer_Sequence fp from WAFER where Wafer_ID = char(100)+'elete' order by 1`)));
