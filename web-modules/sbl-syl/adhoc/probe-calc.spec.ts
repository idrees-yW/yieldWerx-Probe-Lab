/** Recon (no save): what the SBL "Calculate" request returns, classic and robust. */
import { test } from '@playwright/test';
import { SblSylRulesPage } from '../src/pages/SblSylPages';

test('calculate network', async ({ page }) => {
  test.setTimeout(300_000);
  const calls: string[] = [];
  page.on('response', async (r) => {
    if (!['xhr', 'fetch'].includes(r.request().resourceType())) return;
    if (!/calc|mean|sbl|syl|bin/i.test(r.url())) return;
    const body = await r.text().catch(() => '');
    calls.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} | ${body.replace(/\s+/g, ' ').slice(0, 300)}`);
  });
  const p = new SblSylRulesPage(page);
  await p.openNew();
  await p.parameters({ facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE' });
  console.log('BINS', JSON.stringify(await p.tickBins(['0', '1', '2'])));
  await p.tab('SBL').click();
  for (const robust of [false, true]) {
    await p.dialog().locator('#IsSblRobustStatisticsCalculation').setChecked(robust);
    const t0 = Date.now();
    const r = await p.calculate();
    console.log(`CALC robust=${robust} ${Date.now() - t0}ms details=${r.details.length}`, JSON.stringify(r.details.slice(0, 2)).slice(0, 300));
  }
  console.log('NET\n' + calls.join('\n'));
  await page.screenshot({ path: 'reports/probe-calc.png' });
  await p.cancel();
});
