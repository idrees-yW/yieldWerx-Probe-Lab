import { test } from '@playwright/test';
import { dbTarget, query } from '@core/db';
import { ruleCount } from '@core/sblSylData';
test('db probe', async () => {
  console.log('TARGET', JSON.stringify(dbTarget()), JSON.stringify(query(`select db_name() d, (select count(*) from SBYL_Rules) all_rules, (select count(*) from SBYL_Rules where Rule_Name like 'SBLSYL-REG-%') suite`)), 'ruleCount()', ruleCount());
});
