import type { Outcome } from './attempt';
import type { Rng } from './rng';

export interface Streak {
  current: number;
  best: number;
  totalDays: number;
  lastDay: number | null;
  shields: number;
  /** Días que van sumando para el próximo protector. */
  toShield: number;
}

const MAX_SHIELDS = 2;
const DAYS_PER_SHIELD = 7;

export const initialStreak = (): Streak => ({ current: 0, best: 0, totalDays: 0, lastDay: null, shields: 1, toShield: 0 });

const missed = (s: Streak, today: number) => (s.lastDay === null ? 0 : Math.max(0, today - s.lastDay - 1));

/** La racha se cortó: ni con los protectores alcanza. */
export const isComeback = (s: Streak, today: number): boolean => missed(s, today) > s.shields;
export const shownStreak = (s: Streak, today: number): number => (isComeback(s, today) ? 0 : s.current);

export function practice(s: Streak, today: number): Streak {
  if (s.lastDay !== null && today <= s.lastDay) return s;
  const lost = isComeback(s, today);
  const current = lost ? 1 : s.current + 1;
  const toShield = lost ? 1 : s.toShield + 1;
  const earned = toShield === DAYS_PER_SHIELD;
  const left = lost ? s.shields : s.shields - missed(s, today);
  return {
    current,
    best: Math.max(s.best, current),
    totalDays: s.totalDays + 1,
    lastDay: today,
    shields: Math.min(MAX_SHIELDS, left + (earned ? 1 : 0)),
    toShield: earned ? 0 : toShield,
  };
}

const BASE = { limpio: 10, pista: 6, pasos: 3 } as const;
export const points = (o: Outcome, extra: { onTime: boolean; twin: boolean }): number =>
  BASE[o] + (extra.onTime ? 5 : 0) + (extra.twin && o !== 'pasos' ? 5 : 0);

const NAMES = ['Semilla', 'Brote', 'Raíz', 'Tallo', 'Rama', 'Copa', 'Árbol', 'Monte', 'Bosque', 'Selva'];

export function levelOf(points: number): { level: number; name: string; into: number; size: number } {
  let level = 1;
  let into = points;
  const size = () => Math.min(500, 50 + 50 * level);
  while (into >= size()) { into -= size(); level++; }
  const name = NAMES[Math.min(level, NAMES.length) - 1];
  return { level, name: level > NAMES.length ? `${name} ${level - NAMES.length + 1}` : name, into, size: size() };
}

export interface Surprise { id: string; name: string; kind: 'color' | 'icono'; value: string }

/** Solo cambian cómo se ve la app. */
export const SURPRISES: Surprise[] = [
  { id: 'color-coral', name: 'Color coral', kind: 'color', value: 'coral' },
  { id: 'color-cielo', name: 'Color cielo', kind: 'color', value: 'cielo' },
  { id: 'color-lila', name: 'Color lila', kind: 'color', value: 'lila' },
  { id: 'color-miel', name: 'Color miel', kind: 'color', value: 'miel' },
  { id: 'color-rosa', name: 'Color rosa', kind: 'color', value: 'rosa' },
  { id: 'icono-cactus', name: 'Cactus', kind: 'icono', value: '🌵' },
  { id: 'icono-girasol', name: 'Girasol', kind: 'icono', value: '🌻' },
  { id: 'icono-hongo', name: 'Hongo', kind: 'icono', value: '🍄' },
  { id: 'icono-pino', name: 'Pino', kind: 'icono', value: '🌲' },
  { id: 'icono-trebol', name: 'Trébol', kind: 'icono', value: '🍀' },
  { id: 'icono-palmera', name: 'Palmera', kind: 'icono', value: '🌴' },
];

/** Al terminar una sesión, 1 de cada 4 veces aparece algo que todavía no se tiene. */
export function surprise(rng: Rng, owned: string[]): string | null {
  const left = SURPRISES.filter((s) => !owned.includes(s.id));
  return rng.chance(0.25) && left.length ? rng.pick(left).id : null;
}
