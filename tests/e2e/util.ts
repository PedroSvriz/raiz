import type { Page } from '@playwright/test';
import type { Field } from '../../src/content/types';
import type { AppState } from '../../src/store/state';

/** Lee lo guardado en el celular. */
export const saved = (page: Page) => page.evaluate(() => new Promise<AppState>((ok, no) => {
  const open = indexedDB.open('raiz');
  open.onerror = () => no(open.error);
  open.onsuccess = () => {
    const get = open.result.transaction('state').objectStore('state').get('app');
    get.onsuccess = () => { open.result.close(); ok(get.result); };
    get.onerror = () => no(get.error);
  };
}));

/** Arranca la app con un estado ya guardado. */
export async function seed(page: Page, change: Partial<AppState>, url = '/?seed=7') {
  await page.goto(url);
  await page.getByTestId('app-lista').waitFor({ state: 'attached' });
  await page.evaluate((c) => new Promise<void>((ok, no) => {
    const open = indexedDB.open('raiz');
    open.onsuccess = () => {
      const tx = open.result.transaction('state', 'readwrite');
      const s = tx.objectStore('state');
      const get = s.get('app');
      get.onsuccess = () => s.put({ ...get.result, ...c }, 'app');
      tx.oncomplete = () => { open.result.close(); ok(); };
      tx.onerror = () => no(tx.error);
    };
  }), change);
  await page.goto(url);
  await page.getByTestId('app-lista').waitFor({ state: 'attached' });
}

export async function type(page: Page, text: string) {
  for (const ch of text) await page.getByRole('button', { name: { '-': 'menos', '/': 'fracción' }[ch] ?? ch, exact: true }).tap();
}

const show = (r: { n: number; d: number }) => (r.d === 1 ? `${r.n}` : `${r.n}/${r.d}`);

/** Carga la respuesta correcta tocando la pantalla. */
export async function fill(page: Page, fields: Field[]) {
  for (const [i, f] of fields.entries()) {
    const box = (k: string) => page.getByTestId(`casillero-${i}-${k}`);
    const put = async (k: string, v: string) => { await box(k).tap(); await type(page, v); };
    const a = f.answer;
    if (a.kind === 'rat' || a.kind === 'pi') await put('v', show(a.value));
    else if (a.kind === 'ratSet') for (const [j, v] of a.values.entries()) await put(`v${j}`, show(v));
    else if (a.kind === 'cx') { await put('re', show(a.re)); await put('im', show(a.im)); }
    else if (a.kind === 'surd') { await put('coef', show(a.coef)); await put('rad', `${a.rad}`); }
    else if (a.kind === 'poly') for (const [j, c] of a.coefs.entries()) await put(`c${j}`, show(c));
    else if (a.kind === 'mono') { await put('coef', show(a.coef)); for (const [l, e] of Object.entries(a.exps)) await put(l, `${e}`); }
    else if (a.kind === 'ineq') { await page.getByTestId(`signo-${i}-${a.op}`).tap(); await put('v', show(a.value)); }
    else if (a.kind === 'point') {
      const plane = page.getByTestId(`plano-${i}`);
      const { width, height } = (await plane.boundingBox())!;
      await plane.tap({ position: { x: ((a.x + 6.5) / 13) * width, y: ((6.5 - a.y) / 13) * height } });
    }
    else if (a.kind === 'choice') await page.getByTestId(`opcion-${i}-${a.id}`).tap();
    else for (const id of a.ids) await page.getByTestId(`opcion-${i}-${id}`).tap();
  }
}

/** Resuelve bien lo que haya en pantalla hasta que termine la sesión. */
export async function finishSession(page: Page) {
  for (let i = 0; i < 80; i++) {
    const s = await saved(page);
    const c = s.session?.current;
    if (!c || c.type === 'fin') return;
    if (c.type === 'ejercicio' && s.attempt!.phase !== 'listo') { await fill(page, s.attempt!.ex.fields); await page.getByRole('button', { name: 'OK', exact: true }).tap(); }
    await page.getByTestId('seguir').tap();
    await page.waitForTimeout(30);
  }
}
