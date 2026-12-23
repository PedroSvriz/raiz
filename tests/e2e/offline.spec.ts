import { exec } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { type Page, expect, test } from '@playwright/test';
import { fill, finishSession, saved, seed } from './util';

// Contra la versión compilada y en una subcarpeta, como queda publicada.
test.describe.configure({ mode: 'serial' });
const BASE = '/raiz/';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const dir = (version: string) => join('node_modules', '.raiz-e2e', version);
let server: Server;
let origin = '';
let root = '';
let up = true;

test.beforeAll(async () => {
  test.setTimeout(90_000);
  // De a una: Vite no deja compilar dos veces a la vez el mismo proyecto.
  for (const v of ['uno', 'dos']) await promisify(exec)(`npx vite build --outDir "${dir(v)}" --emptyOutDir`, { env: { ...process.env, RAIZ_BASE: BASE, RAIZ_VERSION: v } });
  server = createServer((req, res) => {
    if (!up) { req.socket.destroy(); return; }
    const path = new URL(req.url!, 'http://x').pathname;
    const file = join(root, path === BASE ? 'index.html' : path.slice(BASE.length));
    if (!path.startsWith(BASE) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    createReadStream(file).pipe(res);
  });
  return new Promise<void>((ok) => { server.listen(0, () => { origin = `http://localhost:${(server.address() as AddressInfo).port}`; ok(); }); });
});
test.afterAll(() => { server?.close(); });
test.beforeEach(() => { root = dir('uno'); up = true; });

const url = () => `${origin}${BASE}`;
const installed = (page: Page) => page.evaluate(async () => { await navigator.serviceWorker.ready; while (!(await caches.keys()).length) await new Promise((r) => setTimeout(r, 50)); });
const version = async (page: Page) => { await page.getByRole('button', { name: 'Yo', exact: true }).tap(); return page.getByTestId('version').innerText(); };

test('sin internet: abre, se hace una sesión entera y se ven las fórmulas', async ({ page, context }) => {
  const outside: string[] = [];
  const broken: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(origin) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('requestfailed', (r) => broken.push(r.url()));
  await seed(page, { onboarded: true }, url());
  await installed(page);
  up = false;
  await context.setOffline(true);
  await page.goto(url());
  await expect(page.getByTestId('racha')).toBeVisible();
  await page.getByRole('button', { name: /Empezar/ }).tap();
  await page.getByTestId('seguir').tap();
  await expect(page.locator('.katex').first()).toBeVisible();
  expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px KaTeX_Main') && [...document.fonts].some((f) => f.family.includes('KaTeX') && f.status === 'loaded'); })).toBe(true);
  await finishSession(page);
  await expect(page.getByText('Listo por hoy')).toBeVisible();
  expect(outside).toEqual([]);
  expect(broken.filter((u) => !u.endsWith('sw.js'))).toEqual([]);
});

test('se puede instalar: nombre, íconos y pantalla completa', async ({ page, request }) => {
  await page.goto(url());
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const m = await (await request.get(new URL(href!, url()).href)).json();
  expect(m).toMatchObject({ name: 'Raíz', lang: 'es-AR', display: 'standalone', start_url: BASE, scope: BASE });
  expect(m.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? 'any'}`).sort()).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  for (const i of m.icons) expect((await request.get(new URL(i.src, url()).href)).status()).toBe(200);
});

test('una versión nueva no interrumpe un ejercicio, y al reabrir entra sola sin perder nada', async ({ page }) => {
  await seed(page, { onboarded: true, points: 260 }, url());
  await installed(page);
  // Desde la segunda vez que se abre, la página ya depende de la versión instalada.
  await page.reload();
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  expect(await version(page)).toContain('uno');
  await page.getByRole('button', { name: 'Hoy', exact: true }).tap();
  await page.getByRole('button', { name: /Empezar/ }).tap();
  for (let i = 0; i < 12 && (await saved(page)).session!.current!.type !== 'ejercicio'; i++) { await page.getByTestId('seguir').tap(); await page.waitForTimeout(30); }

  root = dir('dos');
  await page.evaluate(async () => {
    const r = (await navigator.serviceWorker.getRegistration())!;
    await r.update();
    for (let i = 0; i < 100 && !r.waiting; i++) await new Promise((ok) => setTimeout(ok, 50));
    if (!r.waiting) throw new Error(`sin versión en espera: ${r.installing?.state} ${r.active?.state}`);
  });
  await page.evaluate(() => { (window as unknown as { same: boolean }).same = true; });
  const { attempt } = await saved(page);
  await fill(page, attempt!.ex.fields);
  await page.getByRole('button', { name: 'OK', exact: true }).tap();
  await expect(page.getByTestId('resultado')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  await page.getByTestId('salir').tap();
  const { points } = await saved(page);

  await page.reload();
  // Entra sola antes de que se toque nada.
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting === null).catch(() => false)).toBe(true);
  await expect(page.getByTestId('resultado')).toBeVisible();
  await page.getByTestId('salir').tap();
  expect(await version(page)).toContain('dos');
  expect((await saved(page)).points).toBe(points);
  expect(points).toBeGreaterThan(260);
});

test('una versión nueva también entra cuando la app queda de fondo, pero no con algo a medio hacer', async ({ page }) => {
  await seed(page, { onboarded: true }, url());
  await installed(page);
  await page.reload();
  await page.getByRole('button', { name: /Empezar/ }).tap();
  root = dir('dos');
  await page.evaluate(async () => {
    const r = (await navigator.serviceWorker.getRegistration())!;
    await r.update();
    for (let i = 0; i < 100 && !r.waiting; i++) await new Promise((ok) => setTimeout(ok, 50));
  });
  const waiting = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting !== null).catch(() => null);
  const hide = (hidden: boolean) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  await hide(true);
  await page.waitForTimeout(1500);
  expect(await waiting()).toBe(true);
  await hide(false);
  await page.getByTestId('salir').tap();
  await hide(true);
  await expect.poll(waiting).toBe(false);
});
