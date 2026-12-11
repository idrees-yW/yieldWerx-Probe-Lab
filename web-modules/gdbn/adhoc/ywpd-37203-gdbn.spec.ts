/**
 * YWPD-37203 on 4.2.27.22024 (QA owner 2026-12-09): Manual GDBN "PRINT MAP TO EXPORT", "PRINT/ EXPORT ALL" and "Export".
 * Uses the GDBN suite's policy GDBN-REG-Policy-TP (created just before by TC-GDBN-REG-003/009/015 with
 * GDBN_KEEP_FIXTURES=1, deleted afterwards by the suite teardown). Nothing is saved (no SAVE TO YIELDWERX).
 * The two print buttons were intentionally disabled on 22023 (QA owner 2026-11-24); their state is recorded and they
 * are clicked only when enabled.
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Download } from '@playwright/test';
import { ManualGdbnPage } from '../src/pages/ManualGdbnPage';

const OUT = path.resolve(__dirname, '..', '..', 'spc', 'reports', 'ywpd-37203', 'gdbn');
const LOG = 'C:/YieldWerxLogs/yw_web.log';
const POLICY = process.env.GDBN_POLICY ?? 'GDBN-REG-Policy-TP';

test('YWPD-37203 Manual GDBN exports', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  fs.mkdirSync(OUT, { recursive: true });
  const off = fs.statSync(LOG).size;
  const m = new ManualGdbnPage(page);
  // the policy grid is filled by two racing requests (GetPolicies?Type=3 answers empty, GetGDBNPolicies answers the
  // policy); when the empty one lands last the grid stays empty, so the selection is repeated (up to 3 times)
  for (let attempt = 1; ; attempt++) {
    await page.goto(m.path);
    await m.selectHeader('CUSTOMER X', 'WAFER SORT', '4670', 'PREBAKE');
    await m.selectLots(['73631']);
    await m.selectWafers(['1', '2']); // more than one wafer: PRINT/ EXPORT ALL is offered only then
    await page.waitForTimeout(8000);
    if ((await m.offeredPolicies()).some((p) => p.includes(POLICY)) || attempt === 3) break;
    console.log(`policy grid empty, attempt ${attempt}`);
  }
  await m.selectPolicy(POLICY);
  await m.calculate();
  await page.screenshot({ path: path.join(OUT, 'result.png') });
  const saved: string[] = [];
  const keep = async (d: Download, tag: string): Promise<void> => {
    const f = path.join(OUT, `${tag}__${d.suggestedFilename()}`);
    await d.saveAs(f);
    saved.push(`${tag}: ${d.suggestedFilename()} (${fs.statSync(f).size} bytes)`);
  };
  const state: Record<string, string> = {};
  for (const [tag, loc] of [
    ['PRINT MAP TO EXPORT', page.getByTestId('gdbn-export')],
    ['PRINT/ EXPORT ALL', page.getByTestId('print-map-all')],
    ['Export', page.getByRole('button', { name: 'Export', exact: true }).filter({ visible: true })],
  ] as const) {
    const n = await loc.count();
    const visible = n ? await loc.first().isVisible() : false;
    const enabled = n ? await loc.first().isEnabled() : false;
    state[tag] = !n ? 'not on the page' : !visible ? 'hidden' : enabled ? 'enabled' : 'disabled';
    if (n && visible && enabled) {
      const got: Download[] = [];
      const on = (d: Download): void => void got.push(d);
      page.on('download', on);
      await loc.first().click();
      await expect.poll(() => got.length, { timeout: 120_000, message: `${tag} download` }).toBeGreaterThan(0).catch(() => undefined);
      await page.waitForTimeout(8000);
      page.off('download', on);
      for (const d of got) await keep(d, tag.replace(/[^A-Za-z]+/g, '-'));
      state[tag] += got.length ? `, ${got.length} file(s) downloaded` : ', NOTHING downloaded';
      await page.screenshot({ path: path.join(OUT, `after-${tag.replace(/[^A-Za-z]+/g, '-')}.png`) });
    }
  }
  const lines = fs.readFileSync(LOG).subarray(off).toString('utf8').split(/\r?\n/);
  const res = {
    policy: POLICY, wafers: 'CUSTOMER X 73631 wafers 1 and 2', buttons: state, downloads: saved,
    loadErrors: lines.filter((l) => /Could not load file or assembly/i.test(l)).map((l) => l.slice(0, 300)),
    errors: lines.filter((l) => /\b(ERROR|FATAL)\b|Exception/.test(l)).map((l) => l.slice(0, 300)).slice(0, 20),
  };
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
  expect.soft(res.loadErrors).toEqual([]);
});
