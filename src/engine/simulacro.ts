import { EXAM, type ExamItem, type ItemId } from '../content/exam';
import type { Exercise } from '../content/types';
import { type Skills, isLearned } from './mastery';
import type { Rng } from './rng';
import { type SkillId, needsAll } from './skills';

export type Check = 'justifique' | 'pasos' | 'signos';
export interface MockItem { id: ItemId; exercise: Exercise; ok: boolean | null; checks: Check[] }
/** El corto, 2 ítems en 20 minutos. El completo, los 8 en 2 horas, como el parcial. */
export type MockKind = 'corto' | 'completo';
export interface Mock {
  /** En los guardados por la primera versión no está: eran todos cortos. */
  kind?: MockKind;
  items: MockItem[];
  /** Primero se resuelve en papel; después, ítem por ítem, se carga el resultado y se compara. */
  phase: 'papel' | 'cargar' | 'comparar' | 'fin';
  at: number;
  /** Tiempo ya acumulado, y desde cuándo corre el reloj (null si está en pausa). */
  spent: number;
  since: number | null;
}

const SHORT = 2;
export const LIMIT_MS: Record<MockKind, number> = { corto: 20 * 60_000, completo: 120 * 60_000 };
export const limitOf = (m: Mock): number => LIMIT_MS[m.kind ?? 'corto'];

/** Cuántos temas faltan aprender para poder encarar un ítem, contando lo previo. */
const distance = (i: ExamItem, skills: Skills): number =>
  [...new Set((i.skills as SkillId[]).flatMap((id) => [id, ...needsAll(id)]))].filter((id) => !isLearned(skills[id])).length;

export function startMock(rng: Rng, now: number, kind: MockKind, skills: Skills): Mock {
  // El corto usa lo que ya se vio: dos ítems de un tema desconocido no dicen nada.
  const near = rng.shuffle(EXAM.items).sort((a, b) => distance(a, skills) - distance(b, skills));
  const chosen = kind === 'completo' ? EXAM.items : near.slice(0, SHORT);
  const items = EXAM.items.filter((i) => chosen.includes(i))
    .map((i): MockItem => ({ id: i.id, exercise: i.generator.make(rng.int(1, 2 ** 31 - 1), 3), ok: null, checks: [] }));
  return { kind, items, phase: 'papel', at: 0, spent: 0, since: now };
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
