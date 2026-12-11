import { query } from '@core/db';
console.log(JSON.stringify(query(`select r.WaferSequence, r.WaferId, r.LotId, r.TotalUnits, r.GoodUnits, r.Yield, r.IsFailed, r.UpdatedOn from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=127 and r.WaferSequence in (6646,6647,6648)`)));
console.log(JSON.stringify(query(`select count(*) n from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=127`)));
