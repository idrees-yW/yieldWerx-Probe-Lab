/** Recon of a freshly requested SPC template (Id from web-modules/spc/reports/spc-templates.json): its row and Actions
 *  in "Realtime SPC Templates", then "View Chart" (chart header, settings menu, filter panel). Screenshots + DOM notes. */
import fs from 'node:fs';
import { test } from '@playwright/test';
import { query } from '../src/core/db';

const OUT = 'reports/spc-recon';

test('spc template recon', async ({ page, context }) => {
  test.setTimeout(900_000);
  const ids = (JSON.parse(fs.readFileSync('../spc/reports/spc-templates.json', 'utf8')) as { id: number }[]).map((t) => t.id);
  console.log('DB', JSON.stringify(query(`select * from SpcTemplate where Id in (${ids.join(',')})`)));
  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => undefined);
  // Devices filter (hidden multi-select, as on the SBL/SYL Template page) + wide date range
  await page.evaluate(() => {
    const s = document.querySelector('#SelectedDevices') as HTMLSelectElement | null;
    if (s) {
      for (const o of [...s.options]) o.selected = o.text.trim() === '4670';
      s.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await page.getByRole('button', { name: 'Search' }).or(page.locator('input[value="Search"]')).first().click();
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${OUT}/10-templates-after-request.png`, fullPage: true });
  const rows = await page.locator('tr.jqgrow').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('td')].map((c) => (c.textContent ?? '').trim()).join(' | ')));
  console.log('ROWS', rows.length, JSON.stringify(rows.slice(0, 5)));
  const row = page.locator('tr.jqgrow').first();
  const actions = await row.locator('a').evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href'), onclick: a.getAttribute('onclick') })));
  console.log('ACTIONS', JSON.stringify(actions));
  {
    const p = page;
    await p.goto(`/Spc/Index?rs=local&p2=${ids[0]}&RequestType=ViewChart&isSpc=True`);
    await p.locator('#btn-refresh-charts').waitFor({ state: 'visible', timeout: 180_000 }).catch(() => undefined);
    await p.waitForTimeout(20_000);
    await p.screenshot({ path: `${OUT}/11-spc-chart.png`, fullPage: true });
    console.log('URL', p.url());
    console.log('HEADER', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 1800));
    const ctrls = await p.locator('[id]').evaluateAll((es) => es.map((e) => e.id).filter((i) => /_\d+$/.test(i)).slice(0, 80));
    console.log('IDS', JSON.stringify(ctrls));
    const pts = await p.evaluate(() => {
      type HC = { charts: ({ series: { name: string; points: { y: number | null; category?: unknown }[] }[] } | undefined)[] };
      const c = ((window as unknown as { Highcharts?: HC }).Highcharts?.charts ?? []).filter(Boolean).at(-1);
      return c?.series.map((s) => ({ name: s.name, ys: s.points.map((q) => q.y) }));
    });
    console.log('SERIES', JSON.stringify(pts));
  }
  console.log('DB AFTER', JSON.stringify(query(`select Id, RequestStatus from SpcTemplate where Id in (${ids.join(',')})`)));
  console.log('RESULTS', JSON.stringify(query(`select count(*) n from SpcTemplateResult where SpcTemplateId in (${ids.join(',')})`)));
});
