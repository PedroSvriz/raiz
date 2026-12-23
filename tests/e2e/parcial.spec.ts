import { expect, test } from '@playwright/test';
import { dayOf } from '../../src/engine/day';
import { withLearned } from '../helpers';
import { fill, saved, seed } from './util';

const ok = { name: 'OK', exact: true };
const today = () => dayOf(new Date());

test('el medidor dice cuántos de 8 y qué falta en cada ítem', async ({ page }) => {
  await seed(page, { onboarded: true, session: null, attempt: null, skills: withLearned(3, 'firme', today() + 5) });
  await expect(page.getByTestId('medidor')).toContainText('0 de 8');
  await page.getByRole('button', { name: 'Parcial', exact: true }).tap();
  await expect(page.getByTestId('item-1c')).toContainText('Simplificar con letras');
  await expect(page.getByTestId('item-2a')).toContainText('Falta');
  await expect(page.getByTestId('item-2a')).toContainText('Forma exponencial');
});

test('simulacro completo: los 8 ítems contra 2 horas, y se carga el resultado de cada uno', async ({ page }) => {
  await seed(page, { onboarded: true, session: null, attempt: null, simulacro: null, skills: withLearned(24, 'firme', today() + 5) });
  await page.getByRole('button', { name: 'Parcial', exact: true }).tap();
  await page.getByRole('button', { name: /simulacro completo/i }).tap();
  await expect(page.getByTestId('enunciado')).toHaveCount(8);
  await expect(page.locator('.reloj')).toContainText('de 2 h');
  await page.getByRole('button', { name: 'Terminé' }).tap();
  for (const item of (await saved(page)).simulacro!.items) {
    await expect(page.locator('.arriba')).toContainText(`Ítem ${item.id}`);
    await fill(page, item.exercise.fields);
    await page.getByRole('button', ok).tap();
    await expect(page.getByTestId('resolucion')).toContainText('¡Bien!');
    await expect(page.getByTestId('resolucion')).not.toContainText(/\?:|^\s*·/);
    if (item.id === '2b') await expect(page.locator('.figura + span')).toHaveText(/^¿Está/);
    await page.getByTestId('seguir').tap();
  }
  await expect(page.getByTestId('puntaje')).toContainText('8 de 8');
});

test('simulacro corto: reloj, resultados, comparación y lista; lo fallado vuelve en la sesión siguiente', async ({ page }) => {
  await seed(page, { onboarded: true, session: null, attempt: null, simulacro: null, skills: withLearned(14, 'firme', today() + 5) });
  await page.getByRole('button', { name: 'Parcial', exact: true }).tap();
  await page.getByRole('button', { name: /simulacro corto/i }).tap();
  await expect(page.getByTestId('enunciado')).toHaveCount(2);

  await expect(page.getByTestId('reloj')).toBeVisible();
  await page.getByRole('button', { name: 'Ocultar reloj' }).tap();
  await expect(page.getByTestId('reloj')).toBeHidden();
  await page.getByRole('button', { name: 'Mostrar reloj' }).tap();
  await page.getByRole('button', { name: 'Pausar' }).tap();
  const stopped = await page.getByTestId('reloj').innerText();
  await page.waitForTimeout(1300);
  expect(await page.getByTestId('reloj').innerText()).toBe(stopped);
  await page.getByRole('button', { name: 'Seguir', exact: true }).tap();
  await expect.poll(() => page.getByTestId('reloj').innerText()).not.toBe(stopped);

  await page.getByRole('button', { name: 'Terminé' }).tap();
  const items = (await saved(page)).simulacro!.items;
  await fill(page, items[0].exercise.fields);
  await page.getByRole('button', ok).tap();
  await expect(page.getByTestId('resolucion')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Justifiqué' }).tap();
  await expect.poll(async () => (await saved(page)).simulacro!.items[0].checks).toEqual(['justifique']);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Justifiqué' })).toBeChecked();
  await page.getByTestId('seguir').tap();

  await page.getByRole('button', { name: 'No me salió' }).tap();
  await expect(page.getByTestId('resolucion')).toBeVisible();
  await page.getByTestId('seguir').tap();
  await expect(page.getByTestId('puntaje')).toContainText('1 de 2');
  await page.getByTestId('seguir').tap();

  await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
  await page.getByRole('button', { name: /Empezar|Otra sesión/ }).first().tap();
  await expect.poll(async () => { const c = (await saved(page)).session?.current; return c?.type === 'ejercicio' && [c.exercise.skill, c.exercise.variant]; })
    .toEqual([items[1].exercise.skill, items[1].exercise.variant]);
});
