/**
 * YWPD-37203: automatic AMG generation on 22024. Creates AMG-37203-auto-*, ticks its automation checkbox, answers the
 * historical-data prompt as AUTO_HIST says (default Yes), waits for map files in the output folder, then un-automates
 * and deletes the policy ("Delete" removes its files only after they were copied as evidence).
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { OUT, OUTPUT_DIR, createPolicy, deletePolicy, logOffset, logSince, maWafers, policyId, record, say } from './ywpd-37203-lib';

test('automatic AMG', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  const name = `AMG-37203-auto-${new Date().toISOString().replace(/\D/g, '').slice(4, 14)}`;
  const off = logOffset();
  const before = new Set(fs.existsSync(OUTPUT_DIR) ? fs.readdirSync(OUTPUT_DIR) : []);
  await createPolicy(page, { name, format: 'SINF (3 Digit) - No Space After Colon', fileNameText: 'R37203AUTO_@LotID_' });
  const dialogs: string[] = [];
  try {
    const row = page.locator('#AssemblyMapsGrid tr.jqgrow', { hasText: name }).first();
    await row.waitFor();
    const cells = await row.locator('td').evaluateAll((tds) => tds.map((t) => `${t.getAttribute('aria-describedby')}=${t.innerHTML.slice(0, 160)}`));
    say(cells.filter((c) => /cb|IsActive|Automat|IsCheck/i.test(c)).join('\n'));
    await row.locator('td[aria-describedby="AssemblyMapsGrid_cb"] input[type=checkbox]').click();
    await page.waitForTimeout(3000);
    const visibleModal = page.locator('.ui-dialog').filter({ visible: true }).last();
    const text = (await visibleModal.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    dialogs.push(text.slice(0, 400));
    say(`after ticking: ${text.slice(0, 400)}`);
    await page.screenshot({ path: path.join(OUT, 'auto-after-tick.png') });
    const answer = process.env.AUTO_HIST ?? 'Yes';
    const btn = visibleModal.getByRole('button', { name: answer, exact: true }).or(visibleModal.getByText(answer, { exact: true }));
    if (await btn.count()) { await btn.first().click(); say(`answered ${answer}`); }
    await page.waitForTimeout(3000);
    dialogs.push(((await page.locator('.ui-dialog, .modal').filter({ visible: true }).last().innerText().catch(() => '')) ?? '').replace(/\s+/g, ' ').slice(0, 300));
    await page.screenshot({ path: path.join(OUT, 'auto-after-answer.png') });
    const fresh = (): string[] => (fs.existsSync(OUTPUT_DIR) ? fs.readdirSync(OUTPUT_DIR).filter((f) => !before.has(f) && f.includes('R37203AUTO')) : []);
    await expect.poll(() => fresh().length, { timeout: 10 * 60_000, intervals: [10_000], message: 'automatic map files written' }).toBeGreaterThan(0).catch(() => undefined);
    await page.waitForTimeout(60_000); // let the rest of the historical wafers finish
    const files = fresh();
    const ev = path.join(OUT, 'auto-files');
    fs.mkdirSync(ev, { recursive: true });
    for (const f of files) fs.copyFileSync(path.join(OUTPUT_DIR, f), path.join(ev, f));
    const first = files[0] ? fs.readFileSync(path.join(OUTPUT_DIR, files[0]), 'utf8').split(/\r?\n/).slice(0, 3) : [];
    const log = logSince(off);
    const amgSvc = fs.existsSync('C:/YieldWerxLogs/yw_amg_service.log') ? fs.readFileSync('C:/YieldWerxLogs/yw_amg_service.log', 'utf8').split(/\r?\n/).filter((l) => /Could not load|Exception|ERROR/.test(l) && l.startsWith(new Date().toISOString().slice(0, 10))).slice(-10) : [];
    const res = { key: 'auto', policy: name, policyId: policyId(name), dialogs, filesWritten: files.length, sampleFiles: files.slice(0, 5), firstFileHead: first, maWafers: maWafers(name).length, webLoadErrors: log.loadErrors, webErrors: log.errors.slice(0, 10), amgServiceErrorsToday: amgSvc };
    record(res);
    say(JSON.stringify(res, null, 1));
    // un-automate before delete
    const row2 = page.locator('#AssemblyMapsGrid tr.jqgrow', { hasText: name }).first();
    await page.goto('/AssemblyMap/index');
    await row2.waitFor();
    const cb = row2.locator('td[aria-describedby="AssemblyMapsGrid_cb"] input[type=checkbox]');
    if (await cb.isChecked()) {
      await cb.click();
      await page.waitForTimeout(2000);
      const m = page.locator('.ui-dialog').filter({ visible: true }).last();
      say(`un-automate dialog: ${(await m.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)}`);
      const yes = m.getByRole('button', { name: /Yes|OK|Continue/ });
      if (await yes.count()) await yes.first().click();
      await page.waitForTimeout(3000);
    }
  } finally {
    await deletePolicy(page, name).catch((e) => say(`delete ${name} failed: ${String(e).slice(0, 200)}`));
  }
});
