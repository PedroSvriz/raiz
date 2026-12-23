import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { dayOf } from '../../src/engine/day';
import { initialState } from '../../src/store/state';
import { withLearned } from '../helpers';
import { finishSession, saved, seed } from './util';

const button = (page: import('@playwright/test').Page, name: string | RegExp) => page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const iso = (days: number) => { const d = new Date(Date.now() + days * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('primera vez: explicación, fecha, mini parcial, mapa, práctica y momento', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?seed=7');
  await expect(page.getByRole('navigation')).toBeHidden();
  await button(page, 'Empezar').tap();

  await page.getByLabel(/parcial/i).fill(iso(-3));
  await expect(page.getByText(/ya pasó/)).toBeVisible();
  await expect(button(page, 'Seguir')).toBeDisabled();
  await page.getByLabel(/parcial/i).fill(iso(60));
  await button(page, 'Seguir').tap();
  await expect.poll(async () => (await saved(page)).setup).toBe('mini');
  await page.reload();

  await button(page, 'Hacer el mini parcial').tap();
  for (let i = 0; i < 12 && !(await saved(page)).diagnostic!.done; i++) { await button(page, 'Todavía no lo sé').tap(); await page.waitForTimeout(60); }
  await expect(page.getByTestId('mapa')).toBeVisible();
  await page.getByTestId('seguir').tap();

  await button(page, /3 minutos/).tap();
  await page.getByTestId('seguir').tap();
  await page.clock.fastForward(4 * 60_000);
  await finishSession(page);
  await expect(page.getByText('Listo por hoy')).toBeVisible();
  await page.getByTestId('salir').tap();

  await button(page, 'Después de cenar').tap();
  await expect(page.getByRole('link', { name: /calendario/i })).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\/.*T213000/);
  await button(page, 'Listo').tap();
  await expect(page.getByTestId('racha')).toContainText('1 día');
  const s = await saved(page);
  expect(s).toMatchObject({ onboarded: true, anchor: 'Después de cenar', examDate: iso(60) });
});

test('se puede saltear la fecha y arrancar desde el principio', async ({ page }) => {
  await page.goto('/?seed=7');
  await button(page, 'Empezar').tap();
  await button(page, 'Todavía no sé').tap();
  await button(page, 'Prefiero arrancar desde el principio').tap();
  await button(page, 'Ahora no').tap();
  await button(page, 'Sin recordatorio').tap();
  await expect(page.getByTestId('racha')).toBeVisible();
  expect(await saved(page)).toMatchObject({ onboarded: true, examDate: null, anchor: null });
});

const day = dayOf(new Date());
const ready = { onboarded: true, session: null, attempt: null, skills: withLearned(4, 'firme', day + 5) };

test('camino: el estado de cada tema, y tocarlo abre sus tarjetas', async ({ page }) => {
  await seed(page, ready);
  await expect(page.getByTestId('tema-B4')).toContainText('Firme');
  await expect(page.getByTestId('tema-B5')).toContainText('Sigue');
  await expect(page.getByTestId('tema-B7')).toContainText('Cuadrado de un binomio');
  await page.getByTestId('tema-B4').tap();
  await expect(page.getByRole('dialog', { name: 'Raíces' })).toBeVisible();
});

test('al abrir, el camino muestra por dónde va aunque esté avanzado', async ({ page }) => {
  await seed(page, { ...ready, skills: withLearned(11, 'firme', day + 5) });
  await expect(page.locator('.tema-ahora')).toBeInViewport();
  await expect(page.getByRole('button', { name: /Empezar/ })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(412);
});

test('una fecha de parcial pasada se avisa en Hoy y se cambia en Yo', async ({ page }) => {
  await seed(page, { ...ready, examDate: iso(-2) });
  await button(page, /ya pasó/).tap();
  await page.getByLabel(/parcial/i).fill(iso(30));
  await button(page, 'Hoy').tap();
  await expect(page.getByText(/ya pasó/)).toBeHidden();
  await expect(page.getByText(/Faltan? \d+ días/)).toBeVisible();
});

test('yo: el informe se copia, y tema, sonido y vibración se guardan', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page, { ...ready, owned: ['color-lila', 'icono-pino'], points: 260 });
  await button(page, 'Yo').tap();
  await expect(page.getByText('Raíz', { exact: false }).first()).toBeVisible();
  await button(page, 'Copiar informe para Claude').tap();
  await expect(page.getByText('Copiado')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('B4 Raíces: firme');
  await page.getByRole('switch', { name: 'Modo oscuro' }).tap();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
  await page.getByRole('switch', { name: 'Sonido' }).tap();
  await page.getByRole('switch', { name: 'Vibración' }).tap();
  await button(page, /Color lila/).tap();
  await expect(page.locator('html')).toHaveAttribute('data-color', 'lila');
  await expect.poll(async () => (await saved(page)).settings).toEqual({ dark: true, sound: true, vibration: false, color: 'color-lila', icon: null });
});

test('yo: guardar una copia, borrar todo y recuperarla', async ({ page }) => {
  await seed(page, { ...ready, points: 260 });
  await button(page, 'Yo').tap();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Guardar una copia').tap()]);
  expect(file.suggestedFilename()).toMatch(/^raiz-copia-\d{4}-\d{2}-\d{2}\.json$/);
  const buffer = readFileSync((await file.path())!);
  await expect.poll(async () => (await saved(page)).lastBackupDay).toBe(day);

  await seed(page, { points: 0, onboarded: false, setup: 'hola' });
  await page.getByLabel(/copia/i).setInputFiles({ name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByText(/no es una copia/i)).toBeVisible();
  await page.getByLabel(/copia/i).setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer });
  await button(page, 'Reemplazar').tap();
  await expect(page.getByTestId('racha')).toBeVisible();
  expect((await saved(page)).points).toBe(260);
});

test('yo: repetir el mini parcial', async ({ page }) => {
  await seed(page, ready);
  await button(page, 'Yo').tap();
  await button(page, 'Repetir el mini parcial').tap();
  await expect(button(page, 'Todavía no lo sé')).toBeVisible();
});

test('sin copia en 14 días, Hoy lo recuerda', async ({ page }) => {
  await seed(page, { ...ready, lastBackupDay: day - 14 });
  await button(page, /guardar una copia/i).tap();
  await expect(button(page, 'Guardar una copia')).toBeVisible();
  await seed(page, { ...ready, lastBackupDay: day - 13 });
  await expect(button(page, /guardar una copia/i)).toBeHidden();
});

test('se ven la barra de nivel y el momento elegido', async ({ page }) => {
  await seed(page, { ...ready, points: 730, anchor: 'Después de cenar', time: '21:30' });
  await button(page, 'Yo').tap();
  expect((await page.locator('.cuerpo > .barra').boundingBox())!.height).toBeGreaterThan(5);
  const border = (name: string) => button(page, name).evaluate((e) => getComputedStyle(e).borderColor);
  expect(await border('Después de cenar')).not.toBe(await border('Antes de dormir'));
});

test('en Hoy se lee cuánto falta para el parcial, de día y de noche', async ({ page }) => {
  const { settings } = initialState();
  for (const dark of [false, true]) {
    await seed(page, { ...ready, settings: { ...settings, dark } });
    const [text, back] = await page.locator('.medidor-boton').evaluate((b) => [getComputedStyle(b.querySelector('strong')!).color, getComputedStyle(b).backgroundColor]);
    expect(text).not.toBe(back);
  }
});
