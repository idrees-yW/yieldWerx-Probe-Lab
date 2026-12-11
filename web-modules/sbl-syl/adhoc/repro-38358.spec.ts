/**
 * YWPD-38358 re-check for the QA owner (2026-11-30): does To Date = today list the SBL/SYL templates created today?
 * Dates are picked in the calendar by clicking the day, as a user does (not set through the datepicker API).
 * Records the default dates, the request each Search sends, and the rows listed. Suite rule SBLSYL-REG-EVID-38358.
 */
import fs from 'node:fs';
import { test, type Page } from '@playwright/test';
import { SblSylRulesPage, SblSylTemplatePage } from '../src/pages/SblSylPages';
import { query } from '../src/core/db';

const NAME = 'SBLSYL-REG-EVID-38358';
const EV = '../../docs/qa/sbl-syl-automation-suite/bugs/evidence/2026-11-30-ywpd-38358';
const pad = (n: number): string => String(n).padStart(2, '0');
const mdy = (d: Date): string => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;

async function note(page: Page, html: string): Promise<void> {
  await page.evaluate((h) => {
    document.getElementById('qa-note')?.remove();
    const d = document.createElement('div');
    d.id = 'qa-note';
    d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;max-width:720px;background:#fff8e1;border:3px solid #d32f2f;border-radius:8px;padding:12px 14px;font:13px Segoe UI,Arial;color:#222;box-shadow:0 6px 24px rgba(0,0,0,.35)';
    d.innerHTML = `<div style="font-weight:700;color:#d32f2f;margin-bottom:6px">QA annotation - YWPD-38358</div>${h}`;
    document.body.appendChild(d);
  }, html);
}

/** type the date into the field and leave it with Tab, as a user does (this field takes typed input) */
async function pickDay(page: Page, id: 'FromDate' | 'ToDate', d: Date): Promise<string> {
  const f = page.locator(`#${id}`);
  await f.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type(mdy(d), { delay: 120 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(800);
  return f.inputValue();
}

test('YWPD-38358 re-check', async ({ page }) => {
  test.setTimeout(900_000);
  const log: string[] = [];
  const say = (s: string): void => { console.log(s); log.push(s); };
  const requests: string[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && /SBLSYL|Template/i.test(r.url()) && !/\.js/.test(r.url())) requests.push(`${r.url().replace(/^https?:\/\/[^/]+/, '')} ${(r.postData() ?? '').slice(0, 400)}`); });

  const r = new SblSylRulesPage(page);
  say(`STEP 1: create and Execute ${NAME} (Device 4670) today`);
  await r.openNew();
  await r.fillRule({ name: NAME, facility: 'CUSTOMER X', workCenter: 'WAFER SORT', device: '4670', testProgram: 'PREBAKE', bins: ['0', '1', '2'], email: 'muhammad.idrees@yieldwerx.com' });
  await r.save();
  say(`        ${await r.execute(NAME)}`);
  const mine = query(`select t.Id, t.Name, convert(varchar(19), t.CreatedOn, 120) CreatedOn from SpcTemplate t join SBYL_Rules x on x.ID = t.SBLSYLRuleId where x.Rule_Name = '${NAME}'`);
  say(`        templates created (DB): ${mine.map((m) => `${m.Id} "${m.Name}" CreatedOn ${m.CreatedOn}`).join(' ; ')}`);
  say(`        DB server time now: ${String(query(`select convert(varchar(19), getdate(), 120) t`)[0]!.t)} | browser date: ${mdy(new Date())}`);

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const tp = new SblSylTemplatePage(page);
  const results: { label: string; to: string; listed: string[] }[] = [];
  for (const [label, d] of [['today', today], ['tomorrow', tomorrow]] as const) {
    await tp.open();
    const defaults = { from: await page.locator('#FromDate').inputValue(), to: await page.locator('#ToDate').inputValue() };
    if (label === 'today') say(`        page defaults: From Date ${defaults.from}, To Date ${defaults.to}`);
    await tp.selectDevices(['4670']);
    const to = await pickDay(page, 'ToDate', d);
    say(`STEP ${label === 'today' ? 2 : 3}: SBL/SYL Template, Devices 4670, From Date ${defaults.from} (default), To Date typed: ${to} (${label}) > Search`);
    requests.length = 0;
    await tp.search();
    await page.waitForTimeout(3000);
    const listed = (await tp.rows().filter({ visible: true }).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => /Template/.test(t));
    const ours = listed.filter((t) => mine.some((m) => t.includes(String(m.Name).replace(/\s+/g, ' '))));
    say(`        rows listed: ${listed.length}; of them created today by this rule: ${ours.length}`);
    say(`        request sent: ${requests.filter((q) => /Date/i.test(q)).slice(-1)[0] ?? requests.slice(-1)[0] ?? '(none captured)'}`);
    results.push({ label, to, listed: ours });
    await note(page, label === 'today'
      ? `To Date = <b>${to}</b> (today, typed). Templates created today at ${String(mine[0]?.CreatedOn ?? '').slice(11)}: <b>${ours.length} of ${mine.length} listed</b>.`
      : `To Date = <b>${to}</b> (tomorrow). Templates created today: <b>${ours.length} of ${mine.length} listed</b>.`);
    await page.screenshot({ path: `${EV}-${label === 'today' ? '1-to-today' : '2-to-tomorrow'}.png` });
    await page.waitForTimeout(8000);
  }
  fs.writeFileSync(`${EV}-console.txt`, log.join('\n'));
  say(`RESULT: To Date today -> ${results[0]!.listed.length}/${mine.length} of today's templates; To Date tomorrow -> ${results[1]!.listed.length}/${mine.length}`);
});
