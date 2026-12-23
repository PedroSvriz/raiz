import { test } from '@playwright/test';
import { REGISTRY } from '../../src/content/registry';
import { start } from '../../src/engine/attempt';
import { answerDiagnostic, placement, startDiagnostic } from '../../src/engine/diagnostic';
import { makeRng } from '../../src/engine/rng';
import { newSession } from '../../src/engine/session';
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
test('capturas del contenido', async ({ page }) => {
  test.setTimeout(120_000);
  const base = newSession('completa', Date.now());
  const snap = async (n: string) => { await page.waitForTimeout(350); await page.screenshot({ path: `${dir}/${n}.png` }); };
  for (const [id, cards] of [['B5', [1]], ['B6', [0]], ['B12', [0]], ['B13', [0, 1]], ['B14', [1, 2]], ['B10', [2]]] as const) {
    for (const card of cards) {
      await seed(page, { onboarded: true, attempt: null, session: { ...base, current: { type: 'tarjetas', skill: id } } });
      for (let i = 0; i < card; i++) await page.getByTestId('seguir').tap();
      await snap(`c-${id}-tarjeta${card + 1}`);
    }
  }
  for (const [id, variant, d] of [['B13', 'ubicar', 2], ['B12', 'recta', 3], ['B14', 'notables', 1], ['B9', 'valor-prohibido', 3], ['B11', 'parcial', 3], ['B10', 'parcial', 3], ['B14', 'cuadrante', 2], ['B7', 'factor-comun', 3]] as const) {
    const exercise = REGISTRY[id]!.generators.find((g) => g.variant === variant)!.make(8, d);
    await seed(page, { onboarded: true, attempt: start(exercise), session: { ...base, current: { type: 'ejercicio', slot: 'mezcla', stage: 5, exercise } } });
    await fill(page, exercise.fields);
    await snap(`e-${id}-${variant}`);
  }
});
test('capturas del mini parcial', async ({ page }) => {
  const rng = makeRng(5);
  let d = startDiagnostic(rng);
  const base = { onboarded: true, session: null, attempt: null };
  await seed(page, { ...base, diagnostic: d });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dir}/d-1.png` });
  for (const ok of [true, false, true, true, false, false]) d = answerDiagnostic(d, ok, rng);
  await seed(page, { ...base, diagnostic: d });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${dir}/d-2.png` });
  while (!d.done) d = answerDiagnostic(d, false, rng);
  await seed(page, { ...base, diagnostic: d, skills: placement(d, 100) });
  await page.screenshot({ path: `${dir}/d-3.png` });
  await page.getByTestId('mapa').evaluate((e) => e.scrollTo(0, 9999));
  await page.screenshot({ path: `${dir}/d-4.png` });
});
