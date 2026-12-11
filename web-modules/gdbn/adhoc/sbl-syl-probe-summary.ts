import { query } from '@core/db';
for (const t of ['SpcTemplateResultSummary','SpcTemplateResult','SpcTemplate_Log','SBYL_Rules_HoldData','SBYLRuleWithLimit','SpcTemplateControlLimit'])
  console.log(t, JSON.stringify(query(`select top 2 * from ${t} order by 1 desc`)).slice(0, 900));
