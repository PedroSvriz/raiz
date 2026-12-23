import type { Rich } from '../content/types';
import { type Feedback, dontUnderstand, start, submit } from '../engine/attempt';
import { examDayOf } from '../engine/day';
import { answerDiagnostic, bestOf, placement, startDiagnostic } from '../engine/diagnostic';
import { applyLesson, applyRead, applyReview, isLearned } from '../engine/mastery';
import { SURPRISES, isComeback, levelOf, points, practice, surprise } from '../engine/rewards';
import type { Rng } from '../engine/rng';
import { type Session, type Slot, acceptOffer, finish, newSession, next } from '../engine/session';
import type { SkillId } from '../engine/skills';
import { type Answer, check } from '../math/answer';
import type { AppState, LogEntry } from '../store/state';

export interface Env { today: number; now: number; rng: Rng }

export interface Gained { slot: Slot | null; points: number; level: string | null; learned: SkillId | null }

/** Lo que se ve pero no hace falta guardar. */
export interface View {
  practicing: boolean;
  /** Está abierto el mini parcial. */
  testing: boolean;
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
  | { type: 'diagnostico-empezar' }
  /** null es «Todavía no lo sé». */
  | { type: 'diagnostico-responder'; given: Answer[] | null }
  | { type: 'diagnostico-listo' };

const RESUME_MARGIN_MS = 6 * 60_000;
const quiet: View = { practicing: false, testing: false, feedback: null, help: null, gained: null, surprise: null };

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
  if (app.diagnostic) return { app, view: { ...quiet, testing: true } };
  if (!app.session?.current && !app.attempt) return { app: { ...app, session: null }, view: quiet };
  if (app.session?.current?.type === 'fin') return { app: { ...app, session: null, attempt: null }, view: quiet };
  return { app: resume(app, env), view: { ...quiet, practicing: true, feedback: lastFeedback(app) } };
}

/** Pasa a la actividad que sigue. */
function advance(m: Model, session: Session, env: Env): Model {
  const { app } = m;
  const s = next(session, { skills: app.skills, today: env.today, now: env.now, examDay: examDayOf(app.examDate, env.today), rng: env.rng });
  const c = s.current!;
  let attempt = null;
  if (c.type === 'ejercicio') {
    const n = c.exercise.steps.length;
    attempt = start(c.exercise, c.stage === 3 ? n - 1 : c.stage === 4 ? Math.min(1, n - 1) : 0);
  }
  const prize = c.type === 'fin' && s.mode === 'completa' ? surprise(env.rng, app.owned) : null;
  return {
    app: { ...app, session: s, attempt, owned: prize ? [...app.owned, prize] : app.owned },
    view: { ...quiet, practicing: true, surprise: prize },
  };
}

/** Un ejercicio terminado: estado, puntos, racha y registro cambian juntos. */
function settle(m: Model, env: Env): { model: Model; entry: LogEntry } {
  const { app } = m;
  const a = app.attempt!;
  const outcome = a.outcome!;
  const id = a.ex.skill;
  const before = app.skills[id];
  const slot = app.session?.current?.type === 'ejercicio' ? app.session.current.slot : null;
  const wasLearned = isLearned(before);
  const onTime = wasLearned && before.due !== null && before.due <= env.today && env.today <= before.due + 2;
  const after = (wasLearned ? applyReview : applyLesson)(before, outcome, env.today, examDayOf(app.examDate, env.today), id);
  const won = points(outcome, { onTime, twin: slot === 'gemelo' });
  const [was, is] = [levelOf(app.points), levelOf(app.points + won)];
  return {
    model: {
      app: {
        ...app,
        skills: { ...app.skills, [id]: after },
        points: app.points + won,
        streak: practice(app.streak, env.today),
        session: app.session && finish(app.session, outcome),
      },
      view: { ...m.view, help: null, gained: { slot, points: won, level: is.level > was.level ? is.name : null, learned: !wasLearned && isLearned(after) ? id : null } },
    },
    entry: {
      day: env.today, skill: id, variant: a.ex.variant, outcome, helped: a.helped,
      ...(a.mistakeId ? { mistakeId: a.mistakeId } : {}),
    },
  };
}

export function reduce(m: Model, action: Action, env: Env): { model: Model; entry?: LogEntry } {
  const { app, view } = m;
  switch (action.type) {
    case 'empezar':
      return { model: advance({ app: { ...app, attempt: null }, view }, newSession(action.mode, env.now, isComeback(app.streak, env.today)), env) };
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
      const { next: attempt, text } = dontUnderstand(app.attempt);
      return { model: { app: { ...app, attempt }, view: { ...view, help: text } } };
    }
    case 'seguir':
      return { model: app.session && app.attempt?.phase === 'listo' ? advance(m, app.session, env) : m };
    case 'repasar-previa':
      return { model: app.session ? advance(m, acceptOffer(app.session), env) : m };
    case 'salir': {
      const over = !app.session || app.session.current?.type === 'fin' || (app.session.mode === 'uno' && app.attempt?.phase === 'listo');
      return { model: { app: over ? { ...app, session: null, attempt: null } : app, view: quiet } };
    }
    case 'diagnostico-empezar':
      return { model: { app: { ...app, session: null, attempt: null, diagnostic: app.diagnostic ?? startDiagnostic(env.rng) }, view: { ...quiet, testing: true } } };
    case 'diagnostico-responder': {
      const d = app.diagnostic;
      if (!d?.current) return { model: m };
      // Una fracción sin simplificar vale: se preguntaba otra cosa. Una raíz sin simplificar no: se preguntaba eso.
      const ok = action.given !== null && d.current.fields.every((f, i) => {
        const v = check(f.answer, action.given![i]);
        return v === 'bien' || (v === 'falta-simplificar' && f.answer.kind === 'rat');
      });
      const diagnostic = answerDiagnostic(d, ok, env.rng);
      const skills = diagnostic.done ? bestOf(app.skills, placement(diagnostic, env.today)) : app.skills;
      return { model: { app: { ...app, diagnostic, skills }, view } };
    }
    case 'diagnostico-listo':
      return { model: { app: { ...app, diagnostic: null }, view: quiet } };
    case 'usar': {
      const s = SURPRISES.find((x) => x.id === action.id);
      if (!s || !app.owned.includes(s.id)) return { model: m };
      const key = s.kind === 'color' ? 'color' : 'icon';
      const value = app.settings[key] === s.id ? null : s.id;
      return { model: { app: { ...app, settings: { ...app.settings, [key]: value } }, view } };
    }
  }
}
