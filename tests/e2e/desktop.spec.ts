import { expect, test } from '@playwright/test';
import { withLearned } from '../helpers';
import { REGISTRY } from '../../src/content/registry';
import { start } from '../../src/engine/attempt';
import { dayOf } from '../../src/engine/day';
import { newSession } from '../../src/engine/session';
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

test('en la compu los dibujos entran enteros, con su texto y las cuatro opciones a la vista', async ({ page }) => {
  const session = newSession('completa', Date.now());
  await seed(page, { ...ready, session: { ...session, current: { type: 'tarjetas', skill: 'C9' } } });
  await expect(page.locator('.figura svg')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('es la distancia al centro.')).toBeInViewport({ ratio: 1 });
  const exercise = REGISTRY.C9!.generators.find((g) => g.variant === 'pertenece')!.make(8, 3);
  await seed(page, { ...ready, attempt: start(exercise), session: { ...session, current: { type: 'ejercicio', slot: 'mezcla', stage: 5, exercise } } });
  await expect(page.locator('.opcion .figura svg')).toHaveCount(4);
  for (const svg of await page.locator('.opcion .figura svg').all()) await expect(svg).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.opcion', { hasText: /^Sí$/ })).toBeInViewport({ ratio: 1 });
});

test('en el mini parcial no se ve el camino, para no espiar las tarjetas', async ({ page }) => {
  await seed(page, ready);
  await page.getByRole('button', { name: 'Yo', exact: true }).click();
  await page.getByRole('button', { name: 'Repetir el mini parcial' }).click();
  await expect(page.getByRole('button', { name: 'Todavía no lo sé' })).toBeVisible();
  await expect(page.getByRole('complementary')).toHaveCount(0);
});
