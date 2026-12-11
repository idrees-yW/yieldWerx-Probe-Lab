import { tableSnapshot } from '@core/suite-reset';
import { query } from '@core/db';
console.log(JSON.stringify(tableSnapshot()));
console.log('all-rows', JSON.stringify(Object.fromEntries(['SBYL_Rules','SpcTemplate','SBYL_Rules_HoldData','SBYLRuleWithLimit','SpcTemplate_Log','SpcTemplateControlLimit','SpcTemplateResult','SpcTemplateResultSummary'].map(t=>[t, query(`select count(*) n from ${t}`)[0]?.n]))));
