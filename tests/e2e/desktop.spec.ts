import { expect, test } from '@playwright/test';
import { withLearned } from '../helpers';
import { dayOf } from '../../src/engine/day';
import { saved, seed } from './util';

test.use({ viewport: { width: 1366, height: 768 }, isMobile: false, deviceScaleFactor: 1 });
const ready = { onboarded: true, session: null, attempt: null, skills: withLearned(4, 'firme', dayOf(new Date()) + 5) };
const ok = { name: 'OK', exact: true };

test('en la compu el camino queda a la izquierda, también mientras se practica', async ({ page }) => {
  await seed(page, ready);
  const side = page.getByRole('complementary', { name: 'Tu camino' });
  await expect(side.getByTestId('tema-B5')).toBeInViewport();
  const [left, main] = [(await side.boundingBox())!, (await page.getByRole('main').boundingBox())!];
  expect(left.x + left.width).toBeLessThanOrEqual(main.x + 1);
  expect(left.width + main.width).toBeGreaterThan(1300);
  await page.getByRole('button', { name: /Empezar/ }).click();
  for (let i = 0; i < 12 && !(await page.getByRole('button', ok).count()); i++) { await page.getByTestId('seguir').click(); await page.waitForTimeout(30); }
  await expect(side).toBeVisible();
  await expect(page.getByRole('button', ok)).toBeInViewport();
  await expect(page.locator('.consigna')).toBeInViewport();
});

test('en la compu se contesta con el teclado y Enter', async ({ page }) => {
  await seed(page, { onboarded: true });
  await page.getByRole('button', { name: /Empezar/ }).click();
  for (let i = 0; i < 12 && !(await page.getByRole('button', ok).count()); i++) { await page.getByTestId('seguir').click(); await page.waitForTimeout(30); }
  await page.keyboard.type('987');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mensaje')).toBeVisible();
  await expect.poll(async () => (await saved(page)).attempt!.phase).toBe('segundo');
});

test('en el mini parcial no se ve el camino, para no espiar las tarjetas', async ({ page }) => {
  await seed(page, ready);
  await page.getByRole('button', { name: 'Yo', exact: true }).click();
  await page.getByRole('button', { name: 'Repetir el mini parcial' }).click();
  await expect(page.getByRole('button', { name: 'Todavía no lo sé' })).toBeVisible();
  await expect(page.getByRole('complementary')).toHaveCount(0);
});
