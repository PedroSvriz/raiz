import type { Outcome } from './attempt';
import { SKILLS, type SkillId, skill } from './skills';

export type Status = 'nueva' | 'repasar' | 'aprendiendo' | 'aprendida' | 'firme' | 'dominada';

export interface SkillState {
  status: Status;
  /** 1 tarjetas, 2 ejemplo resuelto, 3 falta el último paso, 4 solo el primer paso, 5 sin nada. */
  stage: 1 | 2 | 3 | 4 | 5;
  streak: number;
  interval: 0 | 1 | 2 | 3 | 4;
  due: number | null;
  learnedOn: number | null;
  lastSeen: number | null;
}
export type Skills = Record<SkillId, SkillState>;

export const INTERVALS = [1, 3, 7, 14, 30] as const;
/** Tramo final antes del parcial en el que se repasa todo. */
const LAST_DAYS = 10;

export const newSkill = (): SkillState => ({ status: 'nueva', stage: 1, streak: 0, interval: 0, due: null, learnedOn: null, lastSeen: null });
export const initialSkills = (): Skills => Object.fromEntries(SKILLS.map((s) => [s.id, newSkill()])) as Skills;

export const isLearned = (s: SkillState) => s.status === 'aprendida' || s.status === 'firme' || s.status === 'dominada';
export const isFirm = (s: SkillState) => s.status === 'firme' || s.status === 'dominada';
export const isOpen = (id: SkillId, all: Skills) => skill(id).needs.every((n) => isLearned(all[n]));

function nextDue(interval: SkillState['interval'], today: number, examDay: number | null, id: SkillId): number | null {
  const due = today + INTERVALS[interval];
  if (examDay === null || due < examDay) return due;
  // Se pasaría del parcial: se reparte en el tramo final, siempre en el mismo día para cada habilidad.
  const from = Math.max(examDay - LAST_DAYS, today + 1);
  const days = examDay - from;
  return days <= 0 ? null : from + (SKILLS.findIndex((s) => s.id === id) % days);
}

export function applyRead(s: SkillState): SkillState {
  return s.stage < 3 ? { ...s, status: 'aprendiendo', stage: (s.stage + 1) as SkillState['stage'] } : s;
}

export function applyLesson(s: SkillState, o: Outcome, today: number, examDay: number | null, id: SkillId): SkillState {
  const seen: SkillState = { ...s, status: 'aprendiendo', lastSeen: today };
  if (s.stage < 5) {
    const streak = o === 'limpio' ? s.streak + 1 : 0;
    return streak >= 2 ? { ...seen, stage: (s.stage + 1) as SkillState['stage'], streak: 0 } : { ...seen, streak };
  }
  const streak = s.streak + (o === 'limpio' ? 1 : 0);
  if (streak < 3) return { ...seen, streak };
  return { ...seen, status: 'aprendida', streak: 0, interval: 0, learnedOn: today, due: nextDue(0, today, examDay, id) };
}

export function applyReview(s: SkillState, o: Outcome, today: number, examDay: number | null, id: SkillId): SkillState {
  const seen: SkillState = { ...s, lastSeen: today };
  if (o === 'pasos') return { ...seen, status: 'aprendida', interval: 0, due: nextDue(0, today, examDay, id) };
  const wasDue = s.due === null || s.due <= today;
  if (o === 'pista') return wasDue ? { ...seen, due: nextDue(s.interval, today, examDay, id) } : seen;
  if (today === s.learnedOn) return seen;
  if (!wasDue) return { ...seen, status: s.status === 'dominada' ? 'dominada' : 'firme' };
  const interval = Math.min(s.interval + 1, INTERVALS.length - 1) as SkillState['interval'];
  return {
    ...seen,
    status: s.status === 'dominada' || INTERVALS[s.interval] >= 7 ? 'dominada' : 'firme',
    interval,
    due: nextDue(interval, today, examDay, id),
  };
}

/** Lo que toca repasar hoy, de lo más atrasado a lo más nuevo. */
export function dueSkills(all: Skills, today: number, examDay: number | null): SkillId[] {
  const lastStretch = examDay === null ? null : examDay - LAST_DAYS;
  return SKILLS.map((s) => s.id)
    .filter((id) => {
      const s = all[id];
      if (!isLearned(s)) return false;
      if (s.due !== null && s.due <= today) return true;
      if (lastStretch === null) return s.due === null;
      return today >= lastStretch && (s.lastSeen ?? 0) < lastStretch;
    })
    .sort((a, b) => (all[a].due ?? 0) - (all[b].due ?? 0));
}
