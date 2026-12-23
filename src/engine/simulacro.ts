import { type ItemId, READY_ITEMS } from '../content/exam';
import type { Exercise } from '../content/types';
import type { Rng } from './rng';

export type Check = 'justifique' | 'pasos' | 'signos';
export interface MockItem { id: ItemId; exercise: Exercise; ok: boolean | null; checks: Check[] }
export interface Mock {
  items: MockItem[];
  /** Primero se resuelve en papel; después, ítem por ítem, se carga el resultado y se compara. */
  phase: 'papel' | 'cargar' | 'comparar' | 'fin';
  at: number;
  /** Tiempo ya acumulado, y desde cuándo corre el reloj (null si está en pausa). */
  spent: number;
  since: number | null;
}

const SHORT = 2;
/** Dos ítems, unos 20 minutos. */
export const SHORT_MS = 20 * 60_000;

export function startMock(rng: Rng, now: number): Mock {
  const chosen = rng.shuffle(READY_ITEMS).slice(0, SHORT);
  const items = READY_ITEMS.filter((i) => chosen.includes(i))
    .map((i): MockItem => ({ id: i.id, exercise: i.generator.make(rng.int(1, 2 ** 31 - 1), 3), ok: null, checks: [] }));
  return { items, phase: 'papel', at: 0, spent: 0, since: now };
}

export const elapsed = (m: Mock, now: number): number => m.spent + (m.since === null ? 0 : Math.max(0, now - m.since));
export const toggleClock = (m: Mock, now: number): Mock => ({ ...m, spent: elapsed(m, now), since: m.since === null ? now : null });
export const loadResults = (m: Mock, now: number): Mock => (m.phase === 'papel' ? { ...m, phase: 'cargar', spent: elapsed(m, now), since: null } : m);

const change = (m: Mock, f: (i: MockItem) => MockItem): MockItem[] => m.items.map((x, i) => (i === m.at ? f(x) : x));

export const answerMock = (m: Mock, ok: boolean): Mock =>
  m.phase === 'cargar' ? { ...m, phase: 'comparar', items: change(m, (i) => ({ ...i, ok })) } : m;

export const toggleCheck = (m: Mock, c: Check): Mock =>
  ({ ...m, items: change(m, (i) => ({ ...i, checks: i.checks.includes(c) ? i.checks.filter((x) => x !== c) : [...i.checks, c] })) });

export function nextMock(m: Mock): Mock {
  if (m.phase !== 'comparar') return m;
  return m.at + 1 < m.items.length ? { ...m, at: m.at + 1, phase: 'cargar' } : { ...m, phase: 'fin' };
}

export const score = (m: Mock) => ({ right: m.items.filter((i) => i.ok).length, total: m.items.length });
