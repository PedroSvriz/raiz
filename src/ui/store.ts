import { useEffect, useState } from 'preact/hooks';
import { dayOf } from '../engine/day';
import { makeRng } from '../engine/rng';
import { Stale, allLogs, commit, load, outdated } from '../store/db';
import { type AppState, type LogEntry, initialState, settled } from '../store/state';
import { type Action, type Env, type Model, open, reduce } from './reducer';

const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('seed') : null;
const rng = makeRng(forced ? Number(forced) : Math.floor(Math.random() * 2 ** 31));
export const env = (): Env => ({ today: dayOf(new Date()), now: Date.now(), rng });

let model: Model | null = null;
let log: LogEntry[] = [];
let failed = false;
/** No se pudo leer lo guardado, o se leyó pero no se puede mostrar. En los dos casos no se escribe nada encima. */
export type Trouble = 'leer' | 'abrir' | null;
let trouble: Trouble = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// Los guardados van en fila para que nunca quede uno viejo encima de uno nuevo.
let queue: Promise<void> = Promise.resolve();
/** Cambia cada vez que se vuelve a leer: lo que partió de una lectura anterior ya no se guarda. */
let epoch = 0;
function save(entry?: LogEntry) {
  const { app } = model!;
  const mine = epoch;
  queue = queue.then(async () => {
    if (mine !== epoch) return;
    try {
      await commit(app, entry);
      if (failed) { failed = false; notify(); }
    } catch (e) {
      if (e instanceof Stale) await read();
      else { failed = true; notify(); }
    }
  });
}

/** Qué se está viendo; null mientras arranca. */
export const screen = () => model?.view.screen ?? null;

/** Espera a que termine de guardarse lo último. */
export const saving = () => queue;

function show(app: AppState | null, problem: Trouble = null) {
  epoch++;
  model = app && open(app, env());
  trouble = problem;
}

async function read(): Promise<void> {
  try {
    const [saved, entries] = await Promise.all([load(), allLogs()]);
    log = entries;
    // Abrir no guarda nada: así una segunda copia no deja vieja a la primera con solo mirarla.
    try { show(saved); } catch { try { show(settled(saved)); save(); } catch { show(null, 'abrir'); } }
  } catch {
    show(null, 'leer');
  }
  notify();
}

export function boot(): Promise<void> {
  queue = queue.then(read);
  void navigator.storage?.persist?.().catch(() => false);
  return queue;
}

/** Al volver a esta copia: si otra guardó después, se toma lo de la otra. */
export async function catchUp(): Promise<void> {
  await queue;
  if (await outdated().catch(() => false)) await boot();
}

/** Algo no se pudo mostrar: se descarta lo que estaba a medio hacer y, si no era eso, se avisa. */
export function rescue(error: unknown): void {
  console.error(error);
  const { app } = model ?? {};
  const unfinished = app && (app.session || app.attempt || app.diagnostic || app.simulacro);
  if (unfinished) { show(settled(app)); save(); } else show(null, 'abrir');
  notify();
}

/** Sin poder leer lo guardado, se puede practicar igual. Si después anda, manda lo guardado. */
export function goOn(): void {
  show(initialState());
  failed = true;
  notify();
}

/** El único lugar donde cambia el estado y se guarda. */
export function dispatch(action: Action): void {
  if (!model) return;
  const before = model.app;
  let done: ReturnType<typeof reduce>;
  try { done = reduce(model, action, env()); } catch (e) { rescue(e); return; }
  const { model: after, entry } = done;
  model = after;
  if (entry) log = [...log, entry];
  if (after.app !== before || entry) save(entry);
  notify();
}

export function useModel(): { model: Model | null; log: LogEntry[]; failed: boolean; trouble: Trouble } {
  const [, refresh] = useState(0);
  useEffect(() => {
    const f = () => refresh((n) => n + 1);
    listeners.add(f);
    f();
    return () => { listeners.delete(f); };
  }, []);
  return { model, log, failed, trouble };
}
