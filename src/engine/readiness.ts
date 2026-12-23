import { EXAM, type ExamItem } from '../content/exam';
import type { LogEntry } from '../store/state';
import { type Skills, isFirm } from './mastery';
import type { SkillId } from './skills';

export type ItemStatus = 'lista' | 'cerca' | 'lejos' | 'repasar' | 'proxima-entrega';
const DAYS = 2;

/** Las habilidades del ítem que todavía no están firmes. */
export const missing = (item: ExamItem, skills: Skills): SkillId[] => (item.skills as SkillId[]).filter((id) => !isFirm(skills[id]));

export function itemStatus(item: ExamItem, skills: Skills, logs: LogEntry[]): ItemStatus {
  if (!item.generator) return 'proxima-entrega';
  const days = new Set(logs.filter((l) => l.examItem === item.id && l.outcome === 'limpio' && !l.helped).map((l) => l.day));
  const left = missing(item, skills).length;
  if (days.size >= DAYS) return left === 0 ? 'lista' : 'repasar';
  return left * 2 <= item.skills.length ? 'cerca' : 'lejos';
}

export function readiness(skills: Skills, logs: LogEntry[]): { ready: number; total: 8; needed: 4 } {
  return { ready: EXAM.items.filter((i) => itemStatus(i, skills, logs) === 'lista').length, total: 8, needed: EXAM.needed };
}
