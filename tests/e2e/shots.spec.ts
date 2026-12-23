import { test } from '@playwright/test';
import { REGISTRY } from '../../src/content/registry';
import { start } from '../../src/engine/attempt';
import { answerDiagnostic, placement, startDiagnostic } from '../../src/engine/diagnostic';
import { answerMock, loadResults, nextMock, startMock } from '../../src/engine/simulacro';
import { dayOf } from '../../src/engine/day';
import { withLearned } from '../helpers';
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
test('capturas del medidor y el simulacro', async ({ page }) => {
  const today = dayOf(new Date());
  const skills = { ...withLearned(9, 'firme', today + 5) };
  const base = { onboarded: true, session: null, attempt: null, diagnostic: null };
  const snap = async (n: string) => { await page.waitForTimeout(300); await page.screenshot({ path: `${dir}/${n}.png` }); };
  await seed(page, { ...base, skills });
  await snap('p-1hoy');
  await page.getByRole('button', { name: 'Parcial', exact: true }).tap();
  await snap('p-2parcial');
  const m = startMock(makeRng(4), Date.now() - 754_000, 'corto', skills);
  await seed(page, { ...base, skills, simulacro: m });
  await snap('p-3papel');
  await seed(page, { ...base, skills, simulacro: loadResults(m, Date.now()) });
  await snap('p-4cargar');
  const d = answerMock(loadResults(m, Date.now()), false);
  await seed(page, { ...base, skills, simulacro: d });
  await snap('p-5comparar');
  await page.locator('.cuerpo').evaluate((e) => e.scrollTo(0, 9999));
  await snap('p-6lista');
  await seed(page, { ...base, skills, pending: [{ skill: m.items[0].exercise.skill, variant: 'parcial', difficulty: 3, after: 0 }], simulacro: nextMock(answerMock(nextMock(d), true)) });
  await snap('p-7fin');
});
test('capturas de la primera vez y los perfiles', async ({ page }) => {
  const today = dayOf(new Date());
  const snap = async (n: string) => { await page.waitForTimeout(300); await page.screenshot({ path: `${dir}/${n}.png` }); };
  for (const [i, setup] of (['hola', 'fecha', 'mini', 'practica'] as const).entries()) { await seed(page, { onboarded: false, setup }); await snap(`y-${i + 1}${setup}`); }
  await seed(page, { onboarded: false, setup: 'momento', anchor: 'Después de cenar', time: '21:30' });
  await snap('y-5momento');
  const base = { onboarded: true, session: null, attempt: null, skills: withLearned(5, 'firme', today + 5), points: 730, owned: ['color-lila', 'icono-pino'], examDate: '2027-03-15',
    streak: { current: 6, best: 9, totalDays: 21, lastDay: today - 1, shields: 1, toShield: 6 }, anchor: 'Después de cenar', time: '21:30', lastBackupDay: today - 20 };
  await seed(page, base);
  await snap('y-6hoy');
  await snap('y-7camino');
  await page.getByRole('button', { name: 'Yo', exact: true }).tap();
  await snap('y-8yo');
  await page.locator('.cuerpo').evaluate((e) => e.scrollTo(0, 780));
  await snap('y-9yo');
  await page.locator('.cuerpo').evaluate((e) => e.scrollTo(0, 9999));
  await snap('y-9z');
});
test('capturas de las ayudas', async ({ page }) => {
  const snap = async (n: string) => { await page.waitForTimeout(450); await page.screenshot({ path: `${dir}/${n}.png` }); };
  const at = async (ex: ReturnType<typeof start>['ex'], visible = 0) => {
    const session = { ...newSession('uno', 0), current: { type: 'ejercicio', slot: 'nuevo', stage: 5, exercise: ex } as const };
    await seed(page, { onboarded: true, session, attempt: start(ex, visible) });
    await page.getByTestId('salir').waitFor();
  };
  const make = (id: 'B2' | 'B4' | 'B6' | 'B7' | 'B11' | 'B14', variant: string, seedN: number, d: 1 | 2 | 3) => REGISTRY[id]!.generators.find((g) => g.variant === variant)!.make(seedN, d);
  const poly = REGISTRY.B6!.generators.find((g) => g.make(1, 1).fields[0].answer.kind === 'poly')!;
  await at(poly.make(1, 1)); await snap('ay-1-polinomio');
  await at(make('B7', 'trinomio', 1, 1), 1); await snap('ay-2-factorear');
  await at(make('B11', 'parcial', 3, 3)); await snap('ay-3-letras');
  await at(make('B4', 'extraer', 5, 1));
  await page.getByRole('button', { name: 'No entiendo', exact: true }).tap(); await snap('ay-4-ayuda');
  await page.getByRole('button', { name: 'Ver los pasos' }).tap(); await snap('ay-5-pasos');
  await page.getByRole('button', { name: 'No entiendo', exact: true }).tap(); await snap('ay-6-paso-ayuda');
  await page.getByRole('button', { name: 'Mostrame' }).tap(); await snap('ay-7-paso-mostrado');
  await seed(page, { onboarded: true, diagnostic: startDiagnostic(makeRng(3)) });
  await page.getByTestId('salir').tap(); await snap('ay-8-hoy');
});
for (const dark of [false, true]) for (const pc of [false, true]) test(`capturas del diseño ${pc ? 'pc' : 'cel'} ${dark ? 'noche' : 'dia'}`, async ({ browser }) => {
  const page = await browser.newPage({ viewport: pc ? { width: 1366, height: 768 } : { width: 412, height: 915 }, deviceScaleFactor: pc ? 1 : 2, hasTouch: !pc, isMobile: !pc, baseURL: 'http://localhost:5199' });
  const name = `d-${pc ? 'pc' : 'cel'}-${dark ? 'noche' : 'dia'}`;
  const snap = async (n: string, wait = 450) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${dir}/${name}-${n}.png` }); };
  const settings = { dark, sound: false, vibration: true, color: null, icon: null };
  const today = dayOf(new Date());
  const base = { onboarded: true, settings, session: null, attempt: null, points: 260, streak: { current: 3, best: 3, lastDay: today - 1, shields: 1, totalDays: 3 } };
  await seed(page, { ...base, skills: withLearned(5, 'firme', today + 5) } as never);
  await snap('1-hoy');
  const at = async (id: 'B2' | 'B8' | 'B4', stage: number) => {
    const ex = REGISTRY[id]!.generators[1].make(3, 1);
    const session = { ...newSession('uno', 0), current: { type: 'ejercicio', slot: 'nuevo', stage, exercise: ex } as const };
    await seed(page, { ...base, skills: withLearned(5, 'firme', today + 5), session, attempt: start(ex) } as never);
    return ex;
  };
  await at('B8', 5); await snap('2-ejercicio');
  await page.getByRole('button', { name: 'No entiendo', exact: true }).click(); await snap('3-ayuda');
  const ex = await at('B4', 5);
  if (pc) { for (const [i, f] of ex.fields.entries()) { void f; await page.getByTestId(`casillero-${i}-${f.answer.kind === 'surd' ? 'coef' : 'v'}`).click(); } }
  if (!pc) { await fill(page, ex.fields); await page.getByRole('button', { name: 'OK', exact: true }).click(); await snap('4-bien', 330); }
  await seed(page, { ...base, skills: withLearned(5, 'firme', today + 5) } as never);
  await page.getByRole('button', { name: 'Parcial', exact: true }).click(); await snap('5-parcial');
  await page.getByRole('button', { name: 'Yo', exact: true }).click(); await snap('6-yo');
  await page.close();
});
test('capturas pc primera vez', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, baseURL: 'http://localhost:5199' });
  const snap = async (n: string) => { await page.waitForTimeout(450); await page.screenshot({ path: `${dir}/p-${n}.png` }); };
  await page.goto('/?seed=7'); await page.getByRole('heading', { name: 'Vamos de a poco' }).waitFor(); await snap('1');
  await page.getByRole('button', { name: 'Empezar', exact: true }).click(); await page.getByRole('button', { name: 'Todavía no sé' }).click();
  await page.getByRole('button', { name: 'Hacer el mini parcial' }).click(); await snap('2');
  await page.close();
});
for (const [name, pc, dark] of [['cel-dia', false, false], ['cel-noche', false, true], ['pc-dia', true, false]] as const) {
  const open = async (browser: import('@playwright/test').Browser) => {
    const page = await browser.newPage({ viewport: pc ? { width: 1366, height: 768 } : { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: !pc, isMobile: !pc, baseURL: 'http://localhost:5199' });
    const snap = async (n: string) => { await page.waitForTimeout(350); await page.screenshot({ path: `${dir}/x-${name}-${n}.png` }); };
    const today = dayOf(new Date());
    const base = { onboarded: true, settings: { dark, sound: false, vibration: true, color: null, icon: null }, session: null, attempt: null, diagnostic: null, simulacro: null, points: 900, streak: { current: 3, best: 9, lastDay: today - 1, shields: 1, totalDays: 23, toShield: 3 }, skills: withLearned(17, 'firme', today + 5) };
    return { page, snap, base, today };
  };
  test(`capturas de complejos ${name}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, snap, base } = await open(browser);
    await seed(page, base as never); await snap('01-hoy');
    await page.getByTestId('tema-C8').scrollIntoViewIfNeeded(); await snap('03-camino');
    const ses = newSession('completa', Date.now());
    for (const [id, card] of [['C1', 0], ['C4', 0], ['C9', 0], ['C9', 1], ['C6', 0]] as const) {
      await seed(page, { ...base, session: { ...ses, current: { type: 'tarjetas', skill: id } } } as never);
      for (let i = 0; i < card; i++) await page.getByTestId('seguir').click();
      await snap(`1-${id}-tarjeta${card + 1}`);
    }
    for (const [id, variant, d] of [['C2', 'producto', 2], ['C3', 'cociente', 3], ['C4', 'ubicar', 1], ['C9', 'dibujo', 2], ['C9', 'pertenece', 2], ['C9', 'pertenece', 3], ['C5', 'notables', 2], ['C6', 'a-exponencial', 3], ['C7', 'vf-producto', 3], ['C8', 'primera', 2], ['C10', 'igualar', 2]] as const) {
      const exercise = REGISTRY[id]!.generators.find((g) => g.variant === variant)!.make(8, d);
      await seed(page, { ...base, attempt: start(exercise), session: { ...ses, current: { type: 'ejercicio', slot: 'mezcla', stage: 5, exercise } } } as never);
      await snap(`2-${id}-${variant}-${d}`);
    }
    await page.close();
  });
  test(`capturas del parcial entero ${name}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, snap, base, today } = await open(browser);
    await seed(page, { ...base, skills: withLearned(14, 'firme', today + 5) } as never); await snap('30-nota');
    await page.getByRole('button', { name: 'Parcial', exact: true }).click(); await snap('31-parcial');
    const m = startMock(makeRng(4), Date.now() - 754_000, 'completo', base.skills);
    await seed(page, { ...base, simulacro: m } as never); await snap('32-papel');
    await page.locator('.cuerpo').evaluate((e) => e.scrollTo(0, 9999)); await snap('33-papel');
    let c = loadResults(m, Date.now());
    for (let i = 0; i < 4; i++) c = nextMock(answerMock(c, true));
    await seed(page, { ...base, simulacro: c } as never); await snap('34-2b');
    await fill2(page, c.items[4].exercise.fields.length); await snap('35-2b');
    c = answerMock(c, false);
    await seed(page, { ...base, simulacro: c } as never); await snap('36-2b');
    for (let i = 0; i < 4 && c.phase !== 'fin'; i++) { c = nextMock(c); if (c.phase === 'cargar') c = answerMock(c, i > 1); }
    await seed(page, { ...base, simulacro: c } as never); await snap('37-fin');
    let d = startDiagnostic(makeRng(4), Object.keys(base.skills).filter((id) => id.startsWith('B')) as never);
    d = answerDiagnostic(d, true, makeRng(1));
    await seed(page, { ...base, diagnostic: d } as never); await snap('38-mini');
    while (!d.done) d = answerDiagnostic(d, false, makeRng(1));
    await seed(page, { ...base, skills: { ...withLearned(14, 'firme', today + 5), C1: placement(d, 100).C1, C2: placement(d, 100).C2, C3: placement(d, 100).C3 }, diagnostic: d } as never); await snap('39-mapa');
    await page.close();
  });
}
const fill2 = async (page: import('@playwright/test').Page, n: number) => { await page.getByTestId('opcion-0-bien').click(); if (n > 1) await page.getByTestId('opcion-1-no').click(); };
