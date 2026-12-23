import { EXAM } from '../content/exam';
import { REGISTRY } from '../content/registry';
import type { AppState, LogEntry } from '../store/state';
import { examDayOf } from './day';
import { itemStatus, readiness } from './readiness';
import { SKILLS, type SkillId, skill } from './skills';

const TOP = 5;

/** Cuenta repetidos y devuelve los primeros, de más a menos. */
function top(keys: string[]): [string, number][] {
  const count = new Map<string, number>();
  for (const k of keys) count.set(k, (count.get(k) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, TOP);
}
const dateOf = (iso: string) => iso.split('-').reverse().join('/');
const list = (lines: string[], none: string) => (lines.length ? lines.map((l) => `- ${l}`).join('\n') : none);

/** El texto para pegar en una conversación con Claude. No lleva nombre ni otros datos personales. */
export function buildReport(state: AppState, logs: LogEntry[], today: number): string {
  const { streak } = state;
  const examDay = examDayOf(state.examDate, today);
  const exam = !state.examDate ? 'sin fecha' : examDay === null ? `${dateOf(state.examDate)}, ya pasó` : `${dateOf(state.examDate)}, faltan ${examDay - today} días`;
  const skills = SKILLS.map(({ id, name }) => {
    const mine = logs.filter((l) => l.skill === id);
    const clean = mine.filter((l) => l.outcome === 'limpio').length;
    return `${id} ${name}: ${state.skills[id].status}${mine.length ? ` (${mine.length} hechos, ${Math.round((100 * clean) / mine.length)}% sin ayuda)` : ''}`;
  });
  const mistakes = top(logs.filter((l) => l.mistakeId).map((l) => `${l.skill}/${l.mistakeId}`)).map(([key, n]) => {
    const [id, mistake] = key.split('/') as [SkillId, string];
    return `${REGISTRY[id]?.mistakeNames[mistake] ?? mistake} (${skill(id).name}): ${n}`;
  });
  const stuck = top(logs.filter((l) => l.helped).map((l) => l.skill)).map(([id, n]) => `${skill(id as SkillId).name}: ${n}`);
  const { ready, total } = readiness(state.skills, logs);
  const readyIds = EXAM.items.filter((i) => itemStatus(i, state.skills, logs) === 'lista').map((i) => i.id);
  return [
    'Este es mi avance en Raíz, la app con la que practico para Elementos de Álgebra y Geometría. Decime en qué conviene que me enfoque y explicame de otra forma lo que más me cuesta.',
    `Parcial: ${exam}.\nPracticado: ${streak.totalDays} días en total, récord de ${streak.best} seguidos, ${logs.length} ejercicios.`,
    `Ítems del parcial listos: ${ready} de ${total}${readyIds.length ? ` (${readyIds.join(', ')})` : ''}.`,
    `Temas:\n${list(skills, '')}`,
    `Errores que más repito:\n${list(mistakes, 'Ninguno todavía.')}`,
    `Donde más toqué «No entiendo»:\n${list(stuck, 'En ningún lado todavía.')}`,
  ].join('\n\n');
}
