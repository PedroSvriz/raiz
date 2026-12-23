import type { Exercise, Field, Rich } from '../content/types';
import { type Answer, check } from '../math/answer';
import { eq } from '../math/rational';

export type Outcome = 'limpio' | 'pista' | 'pasos';

export interface Attempt {
  ex: Exercise;
  phase: 'intento' | 'segundo' | 'pasos' | 'listo';
  /** El paso en curso, o el primero que no está a la vista. */
  stepIndex: number;
  /** Se tocó «No entiendo». */
  helped: boolean;
  /** Ya se explicó este punto: si vuelve a pedir ayuda, va un escalón más. */
  asked?: boolean;
  /** Lo último que se respondió mal. */
  last?: Answer[];
  /** El último error típico reconocido. */
  mistakeId?: string;
  outcome?: Outcome;
}

export type Feedback =
  | { type: 'bien'; note?: Rich }
  | { type: 'falta-simplificar'; message: Rich }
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

const SIMPLIFY = {
  surd: 'Está bien, pero todavía hay un cuadrado adentro de la raíz. Fijate si lo de adentro se puede dividir justo por 4, 9, 16 o 25, y sacalo.',
  other: 'Está bien, pero todavía se puede simplificar. Probá dividir arriba y abajo por el mismo número.',
};

/** Un ángulo con vueltas de más o de menos es el mismo, pero en pantalla se ve distinto. */
const otherTurn = (f: Field, g: Answer) => f.answer.kind === 'pi' && g.kind === 'pi' && !eq(f.answer.value, g.value);

function submitStep(a: Attempt, given: Answer[]): { next: Attempt; feedback: Feedback } {
  const step = a.ex.steps[a.stepIndex];
  const ok = !step.ask || grade([step.ask.field], given) !== 'mal';
  const last = a.stepIndex === a.ex.steps.length - 1;
  return {
    next: last ? { ...a, phase: 'listo', outcome: 'pasos' } : { ...a, stepIndex: a.stepIndex + 1, asked: false },
    feedback: ok ? { type: 'paso-bien' } : { type: 'paso-resuelto', shown: step.shown },
  };
}

export function submit(a: Attempt, given: Answer[]): { next: Attempt; feedback: Feedback } {
  if (a.phase === 'listo') return { next: a, feedback: { type: 'bien' } };
  if (a.phase === 'pasos') return submitStep(a, given);

  const verdict = grade(a.ex.fields, given);
  if (verdict === 'falta-simplificar') {
    const pending = a.ex.fields.find((f, i) => check(f.answer, given[i]) === verdict)!;
    return { next: a, feedback: { type: verdict, message: pending.answer.kind === 'surd' ? SIMPLIFY.surd : SIMPLIFY.other } };
  }
  if (verdict === 'bien') {
    const outcome: Outcome = a.phase === 'intento' && !a.helped ? 'limpio' : 'pista';
    const note = a.ex.fields.some((f, i) => otherTurn(f, given[i])) ? { note: String.raw`Es el mismo ángulo. La app lo escribe entre $0$ y $2\pi$: por eso se ve distinto.` } : {};
    return { next: { ...a, phase: 'listo', outcome }, feedback: { type: 'bien', ...note } };
  }
  const known = a.ex.mistakes.find((m) => grade(m.given.map((answer) => ({ label: '', answer })), given) !== 'mal');
  const feedback: Feedback = { type: 'error', message: known?.message ?? a.ex.hint };
  // La misma respuesta otra vez suele ser un doble toque: no gasta la segunda oportunidad.
  if (a.phase === 'segundo' && JSON.stringify(a.last) === JSON.stringify(given)) return { next: a, feedback };
  const mistake = known ? { mistakeId: known.id } : {};
  return { next: a.phase === 'intento' ? { ...a, phase: 'segundo', last: given, ...mistake } : { ...a, phase: 'pasos', asked: false, ...mistake }, feedback };
}

/** Primero explica. Si no alcanzó, lo parte en pasos; y si es un paso lo que no se entiende, lo muestra resuelto y sigue. */
export function dontUnderstand(a: Attempt): { next: Attempt; text: Rich | null; feedback?: Feedback } {
  if (!a.asked) return { next: { ...a, helped: true, asked: true }, text: a.ex.steps[a.stepIndex].simpler };
  if (a.phase !== 'pasos') return { next: { ...a, phase: 'pasos', asked: false }, text: null };
  return { ...submitStep(a, []), text: null };
}
