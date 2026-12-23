import type { Exercise, Field, Rich } from '../content/types';
import { type Answer, check } from '../math/answer';

export type Outcome = 'limpio' | 'pista' | 'pasos';

export interface Attempt {
  ex: Exercise;
  phase: 'intento' | 'segundo' | 'pasos' | 'listo';
  /** El paso en curso, o el primero que no está a la vista. */
  stepIndex: number;
  /** Se tocó «No entiendo». */
  helped: boolean;
  /** El último error típico reconocido. */
  mistakeId?: string;
  outcome?: Outcome;
}

export type Feedback =
  | { type: 'bien' }
  | { type: 'falta-simplificar' }
  | { type: 'error'; message: Rich }
  | { type: 'paso-bien' }
  | { type: 'paso-resuelto'; shown: Rich };

/** `visible`: cuántos pasos ya están resueltos a la vista (etapas 3 y 4 de la lección). */
export const start = (ex: Exercise, visible = 0): Attempt => ({ ex, phase: 'intento', stepIndex: visible, helped: false });

function grade(fields: Field[], given: Answer[]) {
  const verdicts = fields.map((f, i) => (given[i] ? check(f.answer, given[i]) : 'mal'));
  if (verdicts.includes('mal')) return 'mal';
  return verdicts.includes('falta-simplificar') ? 'falta-simplificar' : 'bien';
}

function submitStep(a: Attempt, given: Answer[]): { next: Attempt; feedback: Feedback } {
  const step = a.ex.steps[a.stepIndex];
  const ok = !step.ask || grade([step.ask.field], given) !== 'mal';
  const last = a.stepIndex === a.ex.steps.length - 1;
  return {
    next: last ? { ...a, phase: 'listo', outcome: 'pasos' } : { ...a, stepIndex: a.stepIndex + 1 },
    feedback: ok ? { type: 'paso-bien' } : { type: 'paso-resuelto', shown: step.shown },
  };
}

export function submit(a: Attempt, given: Answer[]): { next: Attempt; feedback: Feedback } {
  if (a.phase === 'listo') return { next: a, feedback: { type: 'bien' } };
  if (a.phase === 'pasos') return submitStep(a, given);

  const verdict = grade(a.ex.fields, given);
  if (verdict === 'falta-simplificar') return { next: a, feedback: { type: 'falta-simplificar' } };
  if (verdict === 'bien') {
    const outcome: Outcome = a.phase === 'intento' && !a.helped ? 'limpio' : 'pista';
    return { next: { ...a, phase: 'listo', outcome }, feedback: { type: 'bien' } };
  }
  const known = a.ex.mistakes.find((m) => grade(m.given.map((answer) => ({ label: '', answer })), given) !== 'mal');
  const next: Attempt = { ...a, phase: a.phase === 'intento' ? 'segundo' : 'pasos', ...(known ? { mistakeId: known.id } : {}) };
  return { next, feedback: { type: 'error', message: known?.message ?? a.ex.hint } };
}

export function dontUnderstand(a: Attempt): { next: Attempt; text: Rich } {
  const step = a.ex.steps[a.stepIndex];
  return { next: { ...a, helped: true }, text: step.simpler };
}
