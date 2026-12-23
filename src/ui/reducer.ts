import { type ItemId, itemOf } from '../content/exam';
import type { Exercise, Field, Rich } from '../content/types';
import { type Feedback, type Outcome, dontUnderstand, start, submit } from '../engine/attempt';
import { examDayOf } from '../engine/day';
import { answerDiagnostic, bestOf, placement, startDiagnostic } from '../engine/diagnostic';
import { applyLesson, applyRead, applyReview, isLearned } from '../engine/mastery';
import { SURPRISES, isComeback, levelOf, points, practice, surprise } from '../engine/rewards';
import type { Rng } from '../engine/rng';
import { type Session, type Slot, acceptOffer, finish, newSession, next } from '../engine/session';
import { type Check, type MockKind, answerMock, loadResults, nextMock, startMock, toggleCheck, toggleClock } from '../engine/simulacro';
import { SKILLS, type SkillId } from '../engine/skills';
import { type Answer, check } from '../math/answer';
import type { AppState, LogEntry, Settings } from '../store/state';

export interface Env { today: number; now: number; rng: Rng }

export interface Gained { slot: Slot | null; points: number; level: string | null; learned: SkillId | null }

/** Lo que se ve pero no hace falta guardar. */
export interface View {
  screen: 'inicio' | 'practica' | 'diagnostico' | 'simulacro';
  feedback: Feedback | null;
  help: Rich | null;
  gained: Gained | null;
  surprise: string | null;
}
export interface Model { app: AppState; view: View }

export type Action =
  | { type: 'empezar'; mode: Session['mode'] }
  | { type: 'seguir-sesion' }
  | { type: 'leido' }
  | { type: 'responder'; given: Answer[] }
  | { type: 'no-entiendo' }
  | { type: 'seguir' }
  | { type: 'repasar-previa' }
  | { type: 'salir' }
  | { type: 'usar'; id: string }
  | { type: 'ajustar'; change: Partial<Pick<AppState, 'examDate' | 'anchor' | 'time' | 'setup' | 'onboarded' | 'lastBackupDay'>> & { settings?: Partial<Settings> } }
  /** Corto: solo complejos, dando por sabido lo que ya se aprendió. */
  | { type: 'diagnostico-empezar'; short?: boolean }
  /** null es «Todavía no lo sé». */
  | { type: 'diagnostico-responder'; given: Answer[] | null }
  | { type: 'diagnostico-listo' | 'diagnostico-dejar' }
  | { type: 'simulacro-empezar'; kind: MockKind }
  | { type: 'simulacro-pausar' | 'simulacro-cargar' | 'simulacro-seguir' | 'simulacro-cerrar' }
  /** null es «No me salió». */
  | { type: 'simulacro-responder'; given: Answer[] | null }
  | { type: 'simulacro-marcar'; check: Check };

const RESUME_MARGIN_MS = 6 * 60_000;
/** Cuántos de los que fallaron en el simulacro vuelven por sesión, uno cada tres ejercicios. */
const BACK = 3;
const quiet: View = { screen: 'inicio', feedback: null, help: null, gained: null, surprise: null };

/** Mensaje del último error, que se vuelve a armar al reabrir la app. */
function lastFeedback(app: AppState): Feedback | null {
  const a = app.attempt;
  if (a?.phase !== 'segundo') return null;
  return { type: 'error', message: a.ex.mistakes.find((m) => m.id === a.mistakeId)?.message ?? a.ex.hint };
}

/** El tiempo con la app cerrada no cuenta: al volver siempre quedan unos minutos. */
const resume = (app: AppState, env: Env): AppState =>
  app.session ? { ...app, session: { ...app.session, startedAt: Math.max(app.session.startedAt, env.now - RESUME_MARGIN_MS) } } : app;

export function open(app: AppState, env: Env): Model {
  if (app.diagnostic) return { app, view: { ...quiet, screen: 'diagnostico' } };
  if (app.simulacro) return { app, view: { ...quiet, screen: 'simulacro' } };
  if (!app.session?.current && !app.attempt) return { app: { ...app, session: null }, view: quiet };
  if (app.session?.current?.type === 'fin') return { app: { ...app, session: null, attempt: null }, view: quiet };
  return { app: resume(app, env), view: { ...quiet, screen: 'practica', feedback: lastFeedback(app) } };
}

/** Pasa a la actividad que sigue. */
function advance(m: Model, session: Session, env: Env): Model {
  const { app } = m;
  const s = next(session, { skills: app.skills, today: env.today, now: env.now, examDay: examDayOf(app.examDate, env.today), rng: env.rng });
  const c = s.current!;
  let attempt = null;
  if (c.type === 'ejercicio') {
    const hidden = c.exercise.reveals ?? c.exercise.steps.length - 1;
    attempt = start(c.exercise, c.stage === 3 ? hidden : c.stage === 4 ? Math.min(1, hidden) : 0);
  }
  const prize = c.type === 'fin' && s.mode === 'completa' ? surprise(env.rng, app.owned) : null;
  return {
    app: { ...app, session: s, attempt, owned: prize ? [...app.owned, prize] : app.owned },
    view: { ...quiet, screen: 'practica', surprise: prize },
  };
}

interface Result { ex: Exercise; outcome: Outcome; helped: boolean; slot: Slot | null; lesson: boolean; mistakeId?: string; examItem?: ItemId | null }

/** Un ejercicio terminado: estado, puntos, racha y registro cambian juntos. */
function record(app: AppState, r: Result, env: Env): { app: AppState; gained: Gained; entry: LogEntry } {
  const id = r.ex.skill;
  const before = app.skills[id];
  const wasLearned = isLearned(before);
  const onTime = wasLearned && before.due !== null && before.due <= env.today && env.today <= before.due + 2;
  const after = wasLearned ? applyReview(before, r.outcome, env.today, examDayOf(app.examDate, env.today), id)
    : r.lesson ? applyLesson(before, r.outcome, env.today, examDayOf(app.examDate, env.today), id) : before;
  const won = points(r.outcome, { onTime, twin: r.slot === 'gemelo' });
  const [was, is] = [levelOf(app.points), levelOf(app.points + won)];
  return {
    app: { ...app, skills: { ...app.skills, [id]: after }, points: app.points + won, streak: practice(app.streak, env.today) },
    gained: { slot: r.slot, points: won, level: is.level > was.level ? is.name : null, learned: !wasLearned && isLearned(after) ? id : null },
    entry: {
      day: env.today, skill: id, variant: r.ex.variant, outcome: r.outcome, helped: r.helped,
      ...(r.mistakeId ? { mistakeId: r.mistakeId } : {}), ...(r.examItem ? { examItem: r.examItem } : {}),
    },
  };
}

function settle({ app, view }: Model, env: Env): { model: Model; entry: LogEntry } {
  const a = app.attempt!;
  const c = app.session?.current?.type === 'ejercicio' ? app.session.current : null;
  const outcome = a.outcome!;
  // Con partes ya resueltas a la vista no es como en el parcial.
  const examItem = c && c.stage < 5 ? null : itemOf(a.ex);
  const done = record(app, { ex: a.ex, outcome, helped: a.helped, slot: c?.slot ?? null, lesson: true, mistakeId: a.mistakeId ?? undefined, examItem }, env);
  return {
    model: { app: { ...done.app, session: app.session && finish(app.session, outcome) }, view: { ...view, help: null, gained: done.gained } },
    entry: done.entry,
  };
}

/** En el mini parcial y en el simulacro. Una fracción sin simplificar vale; una raíz no, porque se preguntaba eso. */
const accepted = (fields: Field[], given: Answer[] | null) => given !== null && fields.every((f, i) => {
  const v = check(f.answer, given[i]);
  return v === 'bien' || (v === 'falta-simplificar' && f.answer.kind === 'rat');
});

export function reduce(m: Model, action: Action, env: Env): { model: Model; entry?: LogEntry } {
  const { app, view } = m;
  switch (action.type) {
    case 'empezar': {
      const whole = action.mode === 'completa';
      const back = whole ? app.pending.slice(0, BACK).map((t, i) => ({ ...t, after: i * 3 })) : [];
      const session = newSession(action.mode, env.now, isComeback(app.streak, env.today), back);
      return { model: advance({ app: { ...app, attempt: null, pending: app.pending.slice(back.length) }, view }, session, env) };
    }
    case 'seguir-sesion':
      return { model: open(app, env) };
    case 'leido': {
      const c = app.session?.current;
      if (!c || !app.session) return { model: m };
      // Leer hace avanzar la lección solo si estaba en esa parte: un repaso o un ejemplo de rescate no cambian nada.
      const wanted = c.type === 'tarjetas' ? 1 : c.type === 'resuelto' ? 2 : 0;
      const s = c.type === 'tarjetas' || c.type === 'resuelto' ? app.skills[c.skill] : null;
      const skills = s && !isLearned(s) && s.stage === wanted ? { ...app.skills, [(c as { skill: SkillId }).skill]: applyRead(s) } : app.skills;
      return { model: advance({ app: { ...app, skills }, view }, app.session, env) };
    }
    case 'responder': {
      if (!app.attempt || app.attempt.phase === 'listo') return { model: m };
      const { next: attempt, feedback } = submit(app.attempt, action.given);
      const model: Model = { app: { ...app, attempt }, view: { ...view, feedback, help: null } };
      return attempt.phase === 'listo' ? settle(model, env) : { model };
    }
    case 'no-entiendo': {
      if (!app.attempt || app.attempt.phase === 'listo') return { model: m };
      const { next: attempt, text, feedback } = dontUnderstand(app.attempt);
      const model: Model = { app: { ...app, attempt }, view: { ...view, help: text, feedback: feedback ?? view.feedback } };
      return attempt.phase === 'listo' ? settle(model, env) : { model };
    }
    case 'seguir':
      return { model: app.session && app.attempt?.phase === 'listo' ? advance(m, app.session, env) : m };
    case 'repasar-previa':
      return { model: app.session ? advance(m, acceptOffer(app.session), env) : m };
    case 'salir': {
      const over = !app.session || app.session.current?.type === 'fin' || (app.session.mode === 'uno' && app.attempt?.phase === 'listo');
      const first = over && !app.onboarded && app.session?.mode === 'primera';
      return { model: { app: over ? { ...app, session: null, attempt: null, ...(first ? { setup: 'momento' as const } : {}) } : app, view: quiet } };
    }
    case 'diagnostico-empezar': {
      const known = action.short ? SKILLS.map((s) => s.id).filter((id) => isLearned(app.skills[id])) : undefined;
      return { model: { app: { ...app, diagnostic: app.diagnostic ?? startDiagnostic(env.rng, known) }, view: { ...quiet, screen: 'diagnostico' } } };
    }
    case 'diagnostico-responder': {
      const d = app.diagnostic;
      if (!d?.current) return { model: m };
      const diagnostic = answerDiagnostic(d, accepted(d.current.fields, action.given), env.rng);
      const skills = diagnostic.done ? bestOf(app.skills, placement(diagnostic, env.today)) : app.skills;
      return { model: { app: { ...app, diagnostic, skills }, view } };
    }
    case 'diagnostico-listo':
    case 'diagnostico-dejar':
      return { model: { app: { ...app, diagnostic: null, ...(app.onboarded ? {} : { setup: 'practica' as const }) }, view: quiet } };
    case 'ajustar': {
      const { settings, ...rest } = action.change;
      return { model: { app: { ...app, ...rest, settings: { ...app.settings, ...settings } }, view } };
    }
    case 'simulacro-empezar':
      return { model: { app: { ...app, simulacro: app.simulacro ?? startMock(env.rng, env.now, action.kind, app.skills) }, view: { ...quiet, screen: 'simulacro' } } };
    case 'simulacro-responder': {
      const s = app.simulacro;
      if (s?.phase !== 'cargar') return { model: m };
      const { exercise: ex, id } = s.items[s.at];
      const ok = accepted(ex.fields, action.given);
      // Puede tocar algo que todavía no se vio: eso no cuenta como lección.
      const { app: after, entry } = record(app, { ex, outcome: ok ? 'limpio' : 'pasos', helped: false, slot: null, lesson: false, examItem: id }, env);
      const again = !ok && isLearned(app.skills[ex.skill]) ? [{ skill: ex.skill, variant: ex.variant, difficulty: ex.difficulty, after: 0 }] : [];
      return { model: { app: { ...after, simulacro: answerMock(s, ok), pending: [...app.pending, ...again] }, view }, entry };
    }
    case 'simulacro-pausar':
    case 'simulacro-cargar':
    case 'simulacro-seguir': {
      const s = app.simulacro;
      if (!s) return { model: m };
      const simulacro = action.type === 'simulacro-pausar' ? toggleClock(s, env.now) : action.type === 'simulacro-cargar' ? loadResults(s, env.now)
        : nextMock(s);
      return { model: { app: { ...app, simulacro }, view } };
    }
    case 'simulacro-marcar':
      return { model: app.simulacro ? { app: { ...app, simulacro: toggleCheck(app.simulacro, action.check) }, view } : m };
    case 'simulacro-cerrar':
      return { model: { app: { ...app, simulacro: null }, view: quiet } };
    case 'usar': {
      const s = SURPRISES.find((x) => x.id === action.id);
      if (!s || !app.owned.includes(s.id)) return { model: m };
      const key = s.kind === 'color' ? 'color' : 'icon';
      const value = app.settings[key] === s.id ? null : s.id;
      return { model: { app: { ...app, settings: { ...app.settings, [key]: value } }, view } };
    }
  }
}
