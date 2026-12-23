import { expect, test } from '@playwright/test';
import { REGISTRY } from '../../src/content/registry';
import type { Exercise } from '../../src/content/types';
import { start } from '../../src/engine/attempt';
import { newSession } from '../../src/engine/session';
import { initialSkills } from '../../src/engine/mastery';
import { fill, finishSession, saved, seed, type } from './util';

const ok = { name: 'OK', exact: true };

test.beforeEach(async ({ page }) => { await seed(page, { onboarded: true }); });

async function toExercise(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /Empezar/ }).tap();
  for (let i = 0; i < 12 && !(await page.getByRole('button', ok).count()); i++) { await page.getByTestId('seguir').tap(); await page.waitForTimeout(30); }
  await expect(page.getByRole('button', ok)).toBeVisible();
}

test('de Hoy a la práctica: tarjetas, ejemplo y ejercicio', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Números con signo' })).toBeVisible();
  await page.getByRole('button', { name: /Empezar/ }).tap();
  await expect(page.getByText('ir a la derecha')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByTestId('seguir').tap();
  await expect(page.getByText('Ejemplo resuelto')).toBeVisible();
  await toExerciseFromHere(page);
});
async function toExerciseFromHere(page: import('@playwright/test').Page) {
  for (let i = 0; i < 8 && !(await page.getByRole('button', ok).count()); i++) { await page.getByTestId('seguir').tap(); await page.waitForTimeout(30); }
  await expect(page.getByRole('button', ok)).toBeVisible();
}

test('OK queda apagado con la respuesta a medio escribir, y el teclado del celular no se abre', async ({ page }) => {
  await toExercise(page);
  await expect(page.getByRole('button', ok)).toBeDisabled();
  for (const [text, enabled] of [['3', true], ['/', false], ['0', false]] as const) {
    await type(page, text);
    if (enabled) await expect(page.getByRole('button', ok)).toBeEnabled(); else await expect(page.getByRole('button', ok)).toBeDisabled();
  }
  await expect(page.getByText('no se puede dividir por cero')).toBeVisible();
  expect(await page.locator('input:not([type=file]), textarea').count()).toBe(0);
});

test('un error explica qué pasó; el segundo lo parte en pasos', async ({ page }) => {
  await toExercise(page);
  await type(page, '987');
  await page.getByRole('button', ok).tap();
  const ex = (await saved(page)).attempt!.ex;
  await expect(page.getByTestId('mensaje')).toBeVisible();
  await expect(page.getByTestId('mensaje')).not.toBeEmpty();
  await type(page, '1');
  await page.getByRole('button', ok).tap();
  await expect(page.getByTestId('paso-actual')).toBeVisible();
  await expect.poll(async () => (await saved(page)).attempt!.phase).toBe('pasos');
  expect(ex.steps.length).toBeGreaterThan(1);
});

test('«No entiendo» dos veces lleva a los pasos, y tocar OK dos veces no gasta las dos oportunidades', async ({ page }) => {
  await toExercise(page);
  await type(page, '987');
  await page.getByRole('button', ok).dblclick();
  await expect(page.getByTestId('mensaje')).toBeVisible();
  await expect.poll(async () => (await saved(page)).attempt!.phase).toBe('segundo');
  await page.getByRole('button', { name: 'No entiendo', exact: true }).tap();
  await page.getByRole('button', { name: 'Ver los pasos' }).tap();
  await expect(page.getByTestId('paso-actual')).toBeVisible();
  for (let i = 0; i < 8 && !(await page.getByTestId('resultado').count()); i++) {
    await page.getByRole('button', { name: /^(No entiendo|Mostrame)$/ }).tap();
    await page.waitForTimeout(30);
  }
  await expect(page.getByTestId('resultado')).toContainText('paso por paso');
});

test('los casilleros de un polinomio dicen qué poner si no hay número, y los dos de factorear son obligatorios', async ({ page }) => {
  const at = async (ex: Exercise) => {
    const session = { ...newSession('uno', 0), current: { type: 'ejercicio', slot: 'nuevo', stage: 5, exercise: ex } as const };
    await seed(page, { onboarded: true, session, attempt: start(ex) });
    await expect(page.getByRole('button', ok)).toBeVisible();
  };
  await at(REGISTRY.B6!.generators.find((g) => g.make(1, 1).fields[0].answer.kind === 'poly')!.make(1, 1));
  await expect(page.getByText('poné 0')).toBeVisible();
  await at(REGISTRY.B7!.generators.find((g) => g.variant === 'trinomio')!.make(1, 1));
  await type(page, '2');
  await expect(page.getByRole('button', ok)).toBeDisabled();
  await page.getByTestId('casillero-0-v1').tap();
  await type(page, '3');
  await expect(page.getByRole('button', ok)).toBeEnabled();
});

test('foco 3: recargar a mitad vuelve al mismo ejercicio y los puntos suben una sola vez', async ({ page }) => {
  await toExercise(page);
  await expect.poll(async () => (await saved(page)).attempt?.phase).toBe('intento');
  const before = (await saved(page)).attempt!.ex;
  await page.reload();
  await expect(page.getByRole('button', ok)).toBeVisible();
  expect((await saved(page)).attempt!.ex.key).toBe(before.key);
  await fill(page, before.fields);
  await page.getByRole('button', ok).tap();
  await expect(page.getByTestId('resultado')).toBeVisible();
  await expect.poll(async () => (await saved(page)).points).toBe(10);
  await page.reload();
  await expect(page.getByTestId('resultado')).toBeVisible();
  await page.getByTestId('seguir').tap();
  await expect(page.getByRole('button', ok)).toBeVisible();
  expect((await saved(page)).points).toBe(10);
});

test('la sesión termina con «Listo por hoy» y la racha en 1', async ({ page }) => {
  await toExercise(page);
  await finishSession(page);
  await expect(page.getByText('Listo por hoy')).toBeVisible();
  await page.getByTestId('salir').tap();
  await expect(page.getByTestId('racha')).toContainText('1');
  await expect(page.getByRole('button', { name: /Una más/ })).toBeVisible();
});

test('la marca de un paso abre la tarjeta de esa habilidad y al cerrarla se vuelve', async ({ page }) => {
  const learned = { status: 'aprendida', stage: 5, streak: 0, interval: 0, due: 99999, learnedOn: 1, lastSeen: 1 } as const;
  const skills = initialSkills();
  await seed(page, { onboarded: true, skills: { ...skills, B1: learned, B2: { ...skills.B2, status: 'aprendiendo', stage: 2 } } });
  await page.getByRole('button', { name: /Empezar/ }).tap();
  await expect(page.getByText('Ejemplo resuelto')).toBeVisible();
  for (let i = 0; i < 3 && !(await page.getByTestId('usa-B1').count()); i++) await page.getByTestId('seguir').tap();
  await page.getByTestId('usa-B1').first().tap();
  await expect(page.getByRole('dialog')).toContainText('ir a la derecha');
  await page.getByRole('button', { name: 'Volver' }).tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Ejemplo resuelto')).toBeVisible();
});
