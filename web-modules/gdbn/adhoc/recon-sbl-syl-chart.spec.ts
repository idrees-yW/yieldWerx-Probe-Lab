/** Read-only recon of the Realtime SBL/SYL chart window and the SBL/SYL Template grid actions (headed). */
import { test } from '@playwright/test';
import fs from 'node:fs';
import { query } from '@core/db';
const OUT = 'reports/sbl-syl-recon/chart-recon';
const controls = (sel = 'body') => `(() => { const vis = (e) => e.getBoundingClientRect().width > 0;
  return [...document.querySelector('${sel}').querySelectorAll('a,button,input,select,label,[role=menuitem],.dropdown-menu li')].filter(vis)
   .map((e) => [e.tagName, e.id, e.getAttribute('type'), (e.textContent||e.value||e.title||'').trim().replace(/\s+/g,' ').slice(0,50)].join('|')).slice(0,250); })()`;
test('chart window + template actions recon', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const id = query(`select top 1 t.Id from SpcTemplate t join SBYL_Rules r on r.ID=t.SBLSYLRuleId where r.Rule_Name='SBLSYL-REG-CX-RULE' order by t.Id`)[0]!.Id;
  await page.goto(`/Spc/Index?rs=local&p2=${String(id)}&RequestType=ViewChart&isSpc=False`);
  await page.waitForTimeout(15000);
  const r: Record<string, unknown> = { chart: await page.evaluate(controls()) };
  await page.screenshot({ path: `${OUT}/01-chart.png`, fullPage: true });
  const gear = page.locator('[title*="etting" i], .fa-cog, .fa-gear, .glyphicon-cog').filter({ visible: true }).first();
  r.gearCount = await gear.count();
  if (r.gearCount) { await gear.click(); await page.waitForTimeout(1500); r.menu = await page.locator('.dropdown-menu').filter({ visible: true }).allInnerTexts(); await page.screenshot({ path: `${OUT}/02-gear.png`, fullPage: true }); }
  const edit = page.getByText(/Edit(ing)? Settings/i).filter({ visible: true }).first();
  if (await edit.count()) { await edit.click(); await page.waitForTimeout(4000); r.settings = await page.evaluate(controls('.modal.in, .modal[style*="block"], body')); await page.screenshot({ path: `${OUT}/03-settings.png`, fullPage: true }); }
  fs.writeFileSync(`${OUT}/controls.json`, JSON.stringify(r, null, 1));
  await page.goto('/Spc/SBLSYLTemplateReport'); await page.waitForTimeout(5000);
  r.templateHeaders = await page.locator('.ui-jqgrid-htable th').allInnerTexts();
  r.templateActions = await page.locator('tr.jqgrow').first().locator('a,button,input[type=submit],input[type=button]').evaluateAll((es) => es.map((e) => (e.textContent || (e as HTMLInputElement).value || e.getAttribute('title') || '').trim()));
  await page.goto('/SBYL/index'); await page.waitForTimeout(5000);
  r.ruleHeaders = await page.locator('.ui-jqgrid-htable th').allInnerTexts();
  r.ruleActions = await page.locator('tr.jqgrow').first().locator('a,button,input,i,span[title]').evaluateAll((es) => es.map((e) => [e.tagName, (e.textContent || (e as HTMLInputElement).value || e.getAttribute('title') || e.className).trim().slice(0, 40)].join(':')));
  fs.writeFileSync(`${OUT}/controls.json`, JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r).slice(0, 7000));
});
