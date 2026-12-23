import { test } from '@playwright/test';
import { fill, saved, seed, type } from './util';
const dir = process.env.SHOTS!;
// No comprueba nada: saca fotos para mirarlas. SHOTS=carpeta npx playwright test shots
test.skip(!dir);
test('capturas', async ({ page }) => {
  await seed(page, { onboarded: true });
  const snap = async (n: string) => { await page.waitForTimeout(450); await page.screenshot({ path: `${dir}/${n}.png` }); };
  const ok = page.getByRole('button', { name: 'OK', exact: true });
  await snap('1-hoy');
  await page.getByRole('button', { name: /Empezar/ }).tap();
  await snap('2-tarjeta');
  for (let i = 0; i < 5; i++) await page.getByTestId('seguir').tap();
  await snap('3-ejemplo');
  for (let i = 0; i < 6 && !(await ok.count()); i++) { await page.getByTestId('seguir').tap(); await page.waitForTimeout(60); }
  await snap('4-ejercicio');
  const ex = (await saved(page)).attempt!.ex;
  const m = ex.mistakes[0].given[0];
  await type(page, m.kind === 'rat' ? String(m.value.n) : '9');
  await ok.tap();
  await snap('5-error');
  await type(page, '1'); await ok.tap();
  await snap('6-pasos');
  await fill(page, [ (await saved(page)).attempt!.ex.steps.at(-1)!.ask!.field ]);
  await ok.tap();
  await snap('7-listo');
});
