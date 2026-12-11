/** YWPD-37203: delete a leftover AMG-37203-* policy (POLICY env) with the grid's Delete. */
import { test } from '@playwright/test';
import { deletePolicy } from './ywpd-37203-lib';
test('delete leftover policy', async ({ page }) => { test.setTimeout(180_000); await deletePolicy(page, String(process.env.POLICY)); });
