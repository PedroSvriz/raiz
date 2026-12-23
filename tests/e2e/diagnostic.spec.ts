import { expect, test } from '@playwright/test';
import { makeRng } from '../../src/engine/rng';
import { startDiagnostic } from '../../src/engine/diagnostic';
import { fill, saved, seed } from './util';

const fresh = () => ({ onboarded: true, session: null, attempt: null, diagnostic: startDiagnostic(makeRng(5)) });
const prompt = '.consigna';

test('«Todavía no lo sé» avanza, nunca dice que está mal y al recargar retoma la misma pregunta', async ({ page }) => {
  await seed(page, fresh());
  const shown = () => page.locator(prompt).innerText();
  const first = await shown();
  await page.getByRole('button', { name: 'Todavía no lo sé' }).tap();
  await expect.poll(shown).not.toBe(first);
  const second = await shown();
  await page.reload();
  await expect.poll(shown).toBe(second);
  for (let i = 0; i < 12 && !(await saved(page)).diagnostic!.done; i++) {
    expect((await page.locator('body').innerText()).toLowerCase()).not.toMatch(/incorrect|mal\b|error/);
    await page.getByRole('button', { name: 'Todavía no lo sé' }).tap();
    await page.waitForTimeout(80);
  }
  await expect(page.getByTestId('mapa')).toBeVisible();
  expect((await page.locator('body').innerText()).toLowerCase()).not.toMatch(/incorrect|nota|\d+ ?%/);
});

test('contestando bien llega al mapa, y de ahí a Hoy', async ({ page }) => {
  await seed(page, fresh());
  for (let i = 0; i < 12; i++) {
    const d = (await saved(page)).diagnostic!;
    if (d.done) break;
    await fill(page, d.current!.fields);
    await page.getByRole('button', { name: 'OK', exact: true }).tap();
    await page.waitForTimeout(80);
  }
  await expect(page.getByTestId('mapa')).toContainText('Radianes, seno y coseno');
  await page.getByTestId('seguir').tap();
  await expect(page.getByTestId('racha')).toBeVisible();
  expect((await saved(page)).diagnostic).toBeNull();
});

test('salir a la mitad también deja practicar sin terminarlo', async ({ page }) => {
  await seed(page, fresh());
  await page.getByTestId('salir').tap();
  await page.getByRole('button', { name: 'Dejarlo y practicar' }).tap();
  await expect(page.getByRole('button', { name: /Empezar/ })).toBeVisible();
  await expect.poll(async () => (await saved(page)).diagnostic).toBeNull();
});

test('salir a la mitad deja el botón para seguir desde Hoy', async ({ page }) => {
  await seed(page, fresh());
  await page.getByTestId('salir').tap();
  await page.getByRole('button', { name: 'Seguir con el mini parcial' }).tap();
  await expect(page.locator(prompt)).toBeVisible();
});
