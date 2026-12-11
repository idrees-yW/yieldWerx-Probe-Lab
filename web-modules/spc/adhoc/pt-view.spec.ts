// View Chart once for the Parametric Trend templates (makes them Live), then dump limits and points for TC-018 recon
import { test } from '@playwright/test';
import { query } from '../src/core/db';
import { SpcChartPage } from '../src/pages/SpcPages';
test('view parametric trend charts', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const chart = new SpcChartPage(page);
  const ids = query(`select Id from SpcTemplate where Type = 'Parametric Trend' and isnull(RequestStatus,'') <> 'Rejected' order by Id`).map((r) => Number(r.Id));
  for (const id of ids) {
    await chart.viewChart(id);
    const pts = await chart.plotted(id);
    const lim = Object.fromEntries(await Promise.all(['UCL', 'CTL', 'LCL'].map(async (n) => [n, [...new Set(await chart.limitSeries(id, n))]])));
    console.log(`#${id} status=${String(query(`select RequestStatus s from SpcTemplate where Id=${id}`)[0]?.s)} chart points=${pts.length} ${JSON.stringify(pts.map((p) => p.y))} lines=${JSON.stringify(lim)}`);
    console.log(`#${id} header ${(await chart.header(id)).text.slice(0, 400)}`);
    console.log(`#${id} limits ${JSON.stringify(query(`select Id, UCL, CTL, LCL, FixedStdev, IsFixedCTL, LimitUpdateReason from SpcTemplateControlLimit where SpcTemplateId=${id}`))}`);
    console.log(`#${id} results ${JSON.stringify(query(`select r.SpcTemplateControlLimitId cl, r.LotId, r.WaferId, r.Mean, r.Stdev, r.IsCalculatingCTL c, r.IsFailed f from SpcTemplateResult r join SpcTemplateControlLimit c on c.Id=r.SpcTemplateControlLimitId where c.SpcTemplateId=${id} order by r.Id`))}`);
  }
});
