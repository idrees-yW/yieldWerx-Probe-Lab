/** YWPD-37203: state of the Manual PAT result-page controls on 22024 (no click that writes anything). */
import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { ManualPatPage } from '../src/pages/ManualPatPage';
import { ManualPatResultPage } from '../src/pages/ManualPatResultPage';
const OUT = path.resolve(__dirname, '..', '..', 'spc', 'reports', 'ywpd-37203', 'pat');
test('Manual PAT control state', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const m = new ManualPatPage(page);
  await m.goto();
  await m.selectFacility('CUSTOMER X NDM');
  await m.selectTestProgram('PREBAKE');
  await m.selectLot('73631');
  await m.selectOnlyWafer('2');
  await m.selectPolicy('PAT-REG-CXNDM-POL-STATIC-TP');
  await m.runPat();
  const r = new ManualPatResultPage(page);
  await r.execute();
  await r.waitForWaferMapYields();
  const state = await page.evaluate(() => [...document.querySelectorAll('button, input[type=button], a.btn')].filter((e) => (e as HTMLElement).offsetParent !== null || /export|print|assembly/i.test(e.id + (e.textContent ?? ''))).map((e) => ({ id: e.id, text: ((e.textContent ?? '') + ((e as HTMLInputElement).value ?? '')).trim().slice(0, 40), shown: (e as HTMLElement).offsetParent !== null, disabled: (e as HTMLButtonElement).disabled === true || e.classList.contains('disabled') || e.getAttribute('disabled') !== null })).filter((x) => x.text || x.id));
  fs.writeFileSync(path.join(OUT, 'controls.json'), JSON.stringify(state, null, 1));
  console.log(JSON.stringify(state.filter((s) => /export|print|assembly|zoom|save|down/i.test(s.id + s.text))));
});
