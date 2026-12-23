import { expect, test } from '@playwright/test';
import { start } from '../../src/engine/attempt';
import { newSession } from '../../src/engine/session';
import { REGISTRY } from '../../src/content/registry';
import type { Exercise } from '../../src/content/types';
import { fill, saved, seed } from './util';

const ok = { name: 'OK', exact: true };

test('ubicar un punto tocando el plano: se puede corregir antes del OK, y con teclas también', async ({ page }) => {
  const exercise = REGISTRY.B13!.generators.find((g) => g.variant === 'ubicar')!.make(5, 2);
  const now = Date.now();
  const session = { ...newSession('completa', now), current: { type: 'ejercicio', slot: 'nuevo', stage: 5, exercise } as const };
  await seed(page, { onboarded: true, session, attempt: start(exercise) });
  await expect(page.getByRole('button', ok)).toBeDisabled();
  const plane = page.getByTestId('plano-0');
  await plane.tap({ position: { x: 20, y: 20 } });
  await expect(page.getByRole('button', ok)).toBeEnabled();
  await expect(plane).toHaveAttribute('aria-label', /x −6, y 6/);
  await plane.press('ArrowRight');
  await expect(plane).toHaveAttribute('aria-label', /x −5, y 6/);
  await fill(page, exercise.fields);
  await page.getByRole('button', ok).tap();
  await expect(page.getByTestId('resultado')).toBeVisible();
  await expect.poll(async () => (await saved(page)).attempt!.outcome).toBe('limpio');
});

const during = (exercise: Exercise) => ({
  onboarded: true, attempt: start(exercise),
  session: { ...newSession('completa', Date.now()), current: { type: 'ejercicio', slot: 'nuevo', stage: 5, exercise } as const },
});
const make = (id: 'B6' | 'B10' | 'B11' | 'B12', variant: string, seed: number) => REGISTRY[id]!.generators.find((g) => g.variant === variant)!.make(seed, 3);

test('las opciones con dibujo se ven a lo ancho, y el resultado muestra el dibujo', async ({ page }) => {
  const exercise = make('B12', 'recta', 8);
  await seed(page, during(exercise));
  const option = page.getByTestId('opcion-0-bien');
  expect((await option.locator('svg').boundingBox())!.width).toBeGreaterThan(280);
  await option.tap();
  await page.getByRole('button', ok).tap();
  await expect(page.getByTestId('resultado').locator('svg')).toBeVisible();
});

test('las fórmulas largas no se salen de la pantalla', async ({ page }) => {
  // 412 y no innerWidth: si algo se sale, el celular agranda la página y no se notaría.
  const over = async () => {
    await page.locator('.katex-base').first().waitFor();
    return page.evaluate(() => [...document.querySelectorAll('.tex .katex-base')].filter((e) => e.getBoundingClientRect().right > 412 - 12).map((e) => e.textContent));
  };
  const base = newSession('completa', Date.now());
  await seed(page, { onboarded: true, attempt: null, session: { ...base, current: { type: 'tarjetas', skill: 'B6' } } });
  expect(await over(), 'tarjeta de B6').toEqual([]);
  for (const exercise of [make('B10', 'parcial', 8), make('B11', 'parcial', 15), make('B6', 'coeficiente', 3)]) {
    await seed(page, during(exercise));
    expect(await over(), `${exercise.key} entero`).toEqual([]);
    await seed(page, { ...during(exercise), attempt: { ...start(exercise), phase: 'pasos', stepIndex: exercise.steps.length - 1 } });
    await expect(page.getByTestId('paso-actual')).toBeVisible();
    expect(await over(), `${exercise.key} en pasos`).toEqual([]);
  }
});

test('en letras y dominio se ven todas las opciones sin deslizar', async ({ page }) => {
  await seed(page, during(make('B11', 'parcial', 8)));
  await expect(page.getByTestId('opcion-1-libre')).toBeInViewport({ ratio: 1 });
  const box = await page.locator('.campos').evaluate((e) => e.scrollHeight - e.clientHeight);
  expect(box).toBeLessThanOrEqual(1);
});
