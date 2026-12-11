import { test } from '@playwright/test';
test('dashboard grid by date range', async ({ page }) => {
  await page.goto('/Dashboard/IndexSbyl?isSpc=False');
  for (const [f, t] of [['11/6/2026', '11/27/2026'], ['1/1/2020', '11/27/2026'], ['1/1/2022', '12/31/2022'], ['11/26/2026', '11/27/2026']]) {
    const r = await page.request.post(`/SBYL/GetDashboardSBYLgrid?SelectedDevices=&FromDate=${encodeURIComponent(f + ' 12:00:00 AM')}&ToDate=${encodeURIComponent(t + ' 12:00:00 AM')}`, { form: { _search: 'false', rows: '100', page: '1', sidx: '', sord: 'asc' } });
    const j = (await r.json()) as { rows: { Rule_Name: string; Lots: string; Wafers: string; FailLots: string; FailWafers: string }[] };
    console.log(`${f} - ${t}: ${JSON.stringify(j.rows.map((x) => [x.Rule_Name, x.Lots, x.Wafers, x.FailLots, x.FailWafers]))}`);
  }
});
