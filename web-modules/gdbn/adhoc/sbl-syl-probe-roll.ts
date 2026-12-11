import { query } from '@core/db';
const fail=[1,2], pass=[0];
const w=(s:number)=>{const d=query(`select HBin_Number hb from prebake_001 where Wafer_Sequence=${s} and IsIncludeInYield=1`);const t=d.filter(x=>x.hb!==null).length;return{f:d.filter(x=>x.hb!==null&&fail.includes(Number(x.hb))).length,p:d.filter(x=>x.hb!==null&&pass.includes(Number(x.hb))).length,t,u:d.length};};
const sd=(xs:number[],pop:boolean)=>{const m=xs.reduce((a,b)=>a+b,0)/xs.length;return Math.sqrt(xs.reduce((a,b)=>a+(b-m)**2,0)/(xs.length-(pop?0:1)));};
const rows=query(`select ALARM_TYPE t, YW_WAFER_SEQ s, YW_SBL1_LIMIT_VALUE b1, YW_SYL1_LIMIT_VALUE y1, ACTUAL_YIELD y from V_BI_SBLSYL where ALARM_INFO='SBLSYL-REG-CX-RULE' order by ALARM_TYPE, DataOrder`);
for (const typ of ['SBL By Wafer','SYL By Wafer']) {
  const R=rows.filter(r=>r.t===typ).map(r=>({...r,...w(Number(r.s))}));
  const isS=typ.startsWith('SBL'); const k=isS?3:-3;
  for (const start of [6,12,18]) {
    const win=R.slice(start-6,start); const stored=isS?R[start]!.b1:R[start]!.y1;
    const out:Record<string,number>={};
    for (const den of ['t','u'] as const) for (const pop of [true,false]) {
      const pc=win.map(x=>100*(isS?x.f:x.p)/x[den]);
      const pooled=100*win.reduce((a,x)=>a+(isS?x.f:x.p),0)/win.reduce((a,x)=>a+x[den],0);
      const avg=pc.reduce((a,b)=>a+b,0)/pc.length;
      out[`${den}-${pop?'pop':'smp'}-pooled`]=+(pooled+k*sd(pc,pop)).toFixed(3);
      out[`${den}-${pop?'pop':'smp'}-avg`]=+(avg+k*sd(pc,pop)).toFixed(3);
      const act=win.map(x=>Number(x.y)); out[`actual-${pop?'pop':'smp'}`]=+(act.reduce((a,b)=>a+b,0)/6+k*sd(act,pop)).toFixed(3);
    }
    console.log(typ,'block@',start,'stored',stored,JSON.stringify(out));
  }
}
