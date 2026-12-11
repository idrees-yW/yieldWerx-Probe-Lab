import { query } from '@core/db';
for (const s of [1074, 1096]) {
  console.log(s, JSON.stringify(query(`select (select l.Part_Type from WAFER w join LOT l on l.Lot_Sequence=w.Lot_Sequence where w.Wafer_Sequence=${s}) dev,
    count(*) rows_, count(distinct cast(X as varchar)+','+cast(Y as varchar)) uxy,
    sum(case when IsIncludeInYield=1 then 1 else 0 end) iy, sum(case when HBin_Number=0 then 1 else 0 end) hb0,
    sum(case when PF_Flag in ('P','1') then 1 else 0 end) pf, sum(case when HBin_Number is null then 1 else 0 end) nullbin
    from PREBAKE_001 where Wafer_Sequence=${s}`)));
  console.log(JSON.stringify(query(`select distinct PF_Flag from PREBAKE_001 where Wafer_Sequence=${s}`)));
}
console.log(JSON.stringify(query(`select top 3 r.WaferSequence, r.WaferId, r.LotId, r.TotalUnits, r.GoodUnits, r.Yield, r.IsFailed, r.Probing_Sequence from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=127 order by r.Id`)));
