import { expect, test } from '@playwright/test';
import { dayOf } from '../../src/engine/day';
import { withLearned } from '../helpers';
import { fill, saved, seed } from './util';

const tab = (name: string) => ({ name, exact: true });

test('dos copias abiertas: la vieja no borra lo que se practicó en la otra', async ({ page, context }) => {
  await seed(page, { onboarded: true, skills: withLearned(3, 'firme', dayOf(new Date())) });
  const old = await context.newPage();
  await old.goto('/?seed=7');
  await old.getByRole('button', tab('Yo')).tap();

  await page.getByRole('button', { name: /Solo 1 ejercicio/ }).tap();
  await expect.poll(async () => (await saved(page)).attempt?.phase).toBe('intento');
  await fill(page, (await saved(page)).attempt!.ex.fields);
  await page.getByRole('button', tab('OK')).tap();
  await expect.poll(async () => (await saved(page)).points).toBeGreaterThan(0);
  const { points } = await saved(page);
  await page.getByTestId('salir').tap();
  await expect.poll(async () => (await saved(page)).attempt).toBe(null);

  await old.getByRole('switch', { name: 'Sonido' }).tap();
  await expect(old.getByText(`· ${points} puntos`)).toBeVisible();
  expect(await saved(page)).toMatchObject({ points, streak: { current: 1 } });
  await old.getByRole('switch', { name: 'Sonido' }).tap();
  await expect.poll(async () => (await saved(page)).settings.sound).toBe(true);
  expect((await saved(page)).points).toBe(points);
});

const rich = { onboarded: true, points: 4200, streak: { current: 30, best: 30, totalDays: 40, lastDay: null, shields: 0, toShield: 7 } };

test('si lo que estaba a medio hacer no se puede abrir, se descarta solo eso', async ({ page }) => {
  // El primero falla al abrir; el segundo, recién al dibujarlo.
  for (const attempt of [{ phase: 'segundo' }, { phase: 'intento', stepIndex: 0, helped: false, ex: { key: 'x', skill: 'B1', fields: [] } }]) {
    await seed(page, { ...rich, attempt, session: null } as never);
    await expect(page.getByTestId('racha')).toBeVisible();
    await page.getByRole('button', tab('Yo')).tap();
    await expect(page.getByText('· 4200 puntos')).toBeVisible();
    await expect.poll(async () => (await saved(page)).attempt).toBe(null);
    expect((await saved(page)).points).toBe(4200);
  }
});

test('si nada se puede abrir, no arranca de cero: avisa, deja guardar una copia y no toca nada', async ({ page }) => {
  await seed(page, rich);
  await page.evaluate(() => new Promise<void>((ok) => {
    const open = indexedDB.open('raiz');
    open.onsuccess = () => {
      const tx = open.result.transaction('state', 'readwrite');
      const get = tx.objectStore('state').get('app');
      get.onsuccess = () => tx.objectStore('state').put({ ...get.result, skills: { B1: null } }, 'app');
      tx.oncomplete = () => { open.result.close(); ok(); };
    };
  }));
  await page.reload();
  await expect(page.getByText('Tu progreso sigue guardado')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar', exact: true })).toHaveCount(0);
  const file = page.waitForEvent('download');
  await page.getByRole('button', tab('Guardar una copia')).tap();
  expect((await file).suggestedFilename()).toMatch(/^raiz-copia-/);
  await page.getByRole('button', tab('Volver a intentar')).tap();
  await expect(page.getByText('Tu progreso sigue guardado')).toBeVisible();
  expect((await saved(page)).points).toBe(4200);
});
