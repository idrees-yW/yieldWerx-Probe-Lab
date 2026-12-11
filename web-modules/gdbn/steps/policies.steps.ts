/**
 * 05-gdbn-policy.feature and TC-GDBN-REG-062. Truth is GDBN_Policies
 * (Type 'T.P' / 'D') joined to GDBN_PolicyWithRules and GDBN_Rules.
 */

import { lit, num, query, type Row } from '@core/db';
import { DATA, isSuiteName } from '@core/gdbnFixtures';
import { Given, Then, When, expect } from './fixtures';

const guard = (name: string): void => expect(isSuiteName(name), `"${name}" is a suite (GDBN-REG-*) policy`).toBe(true);
const policyRows = (name: string, activeOnly = false): Row[] =>
  query(`select * from GDBN_Policies where PolicyName = ${lit(name)}${activeOnly ? ' and IsActive = 1' : ''} order by ID`);
const linkedRules = (policyId: number): string[] =>
  query(
    `select r.Rule_Name n from GDBN_PolicyWithRules pr join GDBN_Rules r on r.ID = pr.RuleID where pr.PolicyID = ${policyId} and (pr.IsActive = 1 or pr.IsActive is null) order by pr.ID`,
  ).map((r) => String(r.n));

When('the user enters policy name {string}', async ({ policyDialog }, name: string) => {
  guard(name);
  await policyDialog.setName(name);
});

When(
  'the user selects Type {string}, Device {string}, Test Program {string} and Bin Type {string}',
  async ({ policyDialog }, type: string, device: string, tp: string, binType: string) => {
    await policyDialog.setType(type as 'Test Program');
    await policyDialog.setDevice(device);
    await policyDialog.setTestProgram(tp);
    await policyDialog.setBinType(binType);
  },
);

When('the user selects Type {string}, Device {string} and Bin Type {string}', async ({ policyDialog }, type: string, device: string, binType: string) => {
  await policyDialog.setType(type as 'Device');
  await policyDialog.setDevice(device);
  await policyDialog.setBinType(binType);
});

Then('the rules table lists the rule {string}', async ({ policyDialog }, rule: string) => {
  await expect.poll(() => policyDialog.ruleNames(), { timeout: 30_000 }).toContain(rule);
});

When('the user selects the rule {string} in the rules table', async ({ policyDialog }, rule: string) => {
  await policyDialog.selectRule(rule);
});

When('the user clicks {string} on the Create Policy window', async ({ policyDialog }, button: string) => {
  if (button === 'Save') await policyDialog.save();
  else if (button === 'Cancel') {
    await policyDialog.cancel();
    await expect(policyDialog.root.getByTestId('PolicyName')).toBeHidden({ timeout: 30_000 });
  } else throw new Error(`No action bound to "${button}" on the Create Policy window`);
});

async function waitClosed(policyDialog: import('@components/index').PolicyDialog, notifications: import('@components/index').Notifications): Promise<void> {
  const closed = await policyDialog.root
    .getByTestId('PolicyName')
    .waitFor({ state: 'hidden', timeout: 60_000 })
    .then(() => true)
    .catch(() => false);
  if (!closed) throw new Error(`Create Policy stayed open after Save: ${[await policyDialog.errorText(), ...(await notifications.texts())].join(' | ')}`);
}

Then('the policy {string} appears in the Policies list', async ({ policiesPage, policyDialog, notifications }, name: string) => {
  await waitClosed(policyDialog, notifications);
  await expect.poll(async () => (await policiesPage.goto(), (await policiesPage.names()).includes(name)), { timeout: 60_000 }).toBe(true);
});

Then('the policy {string} appears in the Policies list with Version {string}', async ({ policiesPage }, name: string, version: string) => {
  await expect.poll(async () => (await policiesPage.goto(), (await policiesPage.names()).includes(name)), { timeout: 60_000 }).toBe(true);
  const v = await policiesPage.cellByHeader(name, 'Version');
  expect(v, `"Version" column for "${name}" (absent on this build's Policies grid)`).not.toBeNull();
  expect(v).toBe(version);
});

Then('the policy {string} no longer appears in the Policies list', async ({ policiesPage }, name: string) => {
  await expect.poll(async () => (await policiesPage.goto(), (await policiesPage.names()).includes(name)), { timeout: 60_000 }).toBe(false);
});

Then(
  'GDBN_Policies has exactly one active row named {string} referencing the GDBN_Rules row named {string} with Test Program {string}',
  async ({}, name: string, rule: string, tp: string) => {
    const rows = policyRows(name, true);
    expect(rows.length).toBe(1);
    const p = rows[0] as Row;
    expect(p.Type).toBe('T.P');
    expect(p.Device).toBe(DATA.device);
    expect(p.Test_Program).toBe(tp);
    expect(linkedRules(num(p.ID))).toEqual([rule]);
  },
);

Then(
  'GDBN_Policies has exactly one active row named {string} of type Device referencing the GDBN_Rules row named {string}',
  async ({}, name: string, rule: string) => {
    const rows = policyRows(name, true);
    expect(rows.length).toBe(1);
    const p = rows[0] as Row;
    expect(p.Type).toBe('D');
    expect(p.Test_Program ?? null).toBeNull();
    expect(linkedRules(num(p.ID))).toEqual([rule]);
  },
);

Then(
  'GDBN_Policies has exactly one active row named {string} referencing the GDBN_Rules row named {string}',
  async ({}, name: string, rule: string) => {
    await expect.poll(() => policyRows(name, true).length, { timeout: 30_000 }).toBe(1);
    expect(linkedRules(num((policyRows(name, true)[0] as Row).ID))).toEqual([rule]);
  },
);

Given(
  'the Test Program level policy {string} exists on rule {string}',
  async ({ policiesPage, policyDialog, notifications }, name: string, rule: string) => {
    guard(name);
    if (policyRows(name, true).length) return;
    await policiesPage.goto();
    await policiesPage.newPolicyButton.click();
    await policyDialog.waitOpen();
    await policyDialog.setName(name);
    await policyDialog.setType('Test Program');
    await policyDialog.setDevice(DATA.device);
    await policyDialog.setTestProgram(DATA.prebake);
    await policyDialog.setBinType('Hard Bin');
    await policyDialog.selectRule(rule);
    await policyDialog.save();
    await waitClosed(policyDialog, notifications);
    await expect.poll(() => policyRows(name, true).length, { timeout: 30_000 }).toBe(1);
  },
);

When('the user clicks {string} for the policy {string}', async ({ policiesPage, policyDialog }, button: string, name: string) => {
  guard(name);
  expect(button).toBe('Edit');
  await policiesPage.goto();
  await policiesPage.names();
  await policiesPage.clickEdit(name);
  await policyDialog.waitOpen();
});

When('the user changes the policy name to {string}', async ({ policyDialog }, name: string) => {
  guard(name);
  await policyDialog.setName(name);
});


Then('a version prompt is shown for the policy', async ({ notifications, dialogLog }) => {
  await expect
    .poll(async () => ((await notifications.versionPrompt.count()) ? 'modal' : '') + dialogLog.filter((m) => /version/i.test(m)).join('|'), {
      timeout: 20_000,
      message: 'a version prompt for the policy (YWPD-TC-8766)',
    })
    .not.toBe('');
});

Given('the GDBN_Policies row named {string} is read from the database as the baseline', async ({ scenarioState }, name: string) => {
  const rows = policyRows(name, true);
  expect(rows.length, `active GDBN_Policies row "${name}"`).toBe(1);
  const p = rows[0] as Row;
  scenarioState.set('policyBaseline', { row: p, rules: linkedRules(num(p.ID)) });
});

Then('GDBN_Policies has no active row named {string}', async ({}, name: string) => {
  expect(policyRows(name, true).length).toBe(0);
});

Then('the GDBN_Policies row named {string} equals its baseline', async ({ scenarioState }, name: string) => {
  const base = scenarioState.get('policyBaseline') as { row: Row; rules: string[] };
  const rows = policyRows(name, true);
  expect(rows.length).toBe(1);
  expect(rows[0]).toEqual(base.row);
  expect(linkedRules(num((rows[0] as Row).ID))).toEqual(base.rules);
});

When('the user clicks {string} for the policy {string} and confirms', async ({ policiesPage }, button: string, name: string) => {
  guard(name);
  expect(button).toBe('Delete');
  await policiesPage.goto();
  await policiesPage.names();
  await policiesPage.clickDelete(name);
  await policiesPage.confirmIfAsked();
});

Then('every GDBN_Policies row named {string} has IsActive = 0', async ({}, name: string) => {
  await expect.poll(() => policyRows(name, true).length, { timeout: 30_000 }).toBe(0);
  expect(policyRows(name).length, `GDBN_Policies rows named "${name}" exist (created earlier in the cycle)`).toBeGreaterThan(0);
});
