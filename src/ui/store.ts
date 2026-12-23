import { useEffect, useState } from 'preact/hooks';
import { dayOf } from '../engine/day';
import { makeRng } from '../engine/rng';
import { commit, load } from '../store/db';
import { initialState } from '../store/state';
import { type Action, type Env, type Model, open, reduce } from './reducer';

const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('seed') : null;
const rng = makeRng(forced ? Number(forced) : Math.floor(Math.random() * 2 ** 31));
export const env = (): Env => ({ today: dayOf(new Date()), now: Date.now(), rng });

let model: Model | null = null;
let failed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// Los guardados van en fila para que nunca quede uno viejo encima de uno nuevo.
let queue: Promise<void> = Promise.resolve();
function save(entry?: Parameters<typeof commit>[1]) {
  const { app } = model!;
  queue = queue.then(() => commit(app, entry)).then(
    () => { if (failed) { failed = false; notify(); } },
    () => { failed = true; notify(); },
  );
}

export async function boot(): Promise<void> {
  try {
    model = open(await load(), env());
    save();
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    failed = true;
    model = open(initialState(), env());
  }
  notify();
}

/** El único lugar donde cambia el estado y se guarda. */
export function dispatch(action: Action): void {
  if (!model) return;
  const before = model.app;
  const { model: after, entry } = reduce(model, action, env());
  model = after;
  if (after.app !== before || entry) save(entry);
  notify();
}

export function useModel(): { model: Model | null; failed: boolean } {
  const [, refresh] = useState(0);
  useEffect(() => {
    const f = () => refresh((n) => n + 1);
    listeners.add(f);
    f();
    return () => { listeners.delete(f); };
  }, []);
  return { model, failed };
}
