import { toFindError, toOrder } from '../content/formats';
import { EXAM, type ExamItem, mainSkill } from '../content/exam';
import { REGISTRY } from '../content/registry';
import type { Difficulty, Exercise, SkillContent } from '../content/types';
import type { Outcome } from './attempt';
import { type Skills, dueSkills, isFirm, isLearned, isOpen } from './mastery';
import type { Rng } from './rng';
import { SKILLS, type SkillId, skill } from './skills';

export type Slot = 'entrada' | 'nuevo' | 'mezcla' | 'cierre' | 'gemelo' | 'rescate';

export type Activity =
  | { type: 'tarjetas'; skill: SkillId }
  | { type: 'resuelto'; skill: SkillId; example: 0 | 1 }
  | { type: 'ejercicio'; slot: Slot; stage: 3 | 4 | 5; exercise: Exercise }
  | { type: 'ofrecer-previa'; skill: SkillId }
  | { type: 'fin' };

export interface Done { skill: SkillId; slot: Slot; outcome: Outcome }
export interface Twin { skill: SkillId; variant: string; difficulty: Difficulty; after: number }

export interface Session {
  /** `primera` es la práctica corta de la primera vez. */
  mode: 'completa' | 'uno' | 'primera';
  startedAt: number;
  /** Primera sesión después de perder la racha: toda fácil. */
  comeback: boolean;
  done: Done[];
  twins: Twin[];
  current: Activity | null;
  /** Repasos elegidos al empezar, como mucho 5. */
  queue: SkillId[] | null;
  /** La única habilidad nueva de esta sesión. */
  lesson: SkillId | null;
  /** Cuántos ejercicios iban cuando se hizo el último rescate. */
  rescuedAt: number;
  offered: SkillId[];
  /** Habilidad previa que se aceptó repasar: primero su tarjeta y después un ejercicio. */
  detour: { skill: SkillId; read: boolean } | null;
}

export interface Context {
  skills: Skills;
  today: number;
  now: number;
  examDay: number | null;
  rng: Rng;
  registry?: Partial<Record<SkillId, SkillContent>>;
}

const LIMIT_MS = { completa: 10 * 60_000, primera: 3 * 60_000 };
const SHORT_TIME_DAYS = 42;
const MAX_DUE = 5;
const LESSON = 4;
const MIX = 3;
const BEFORE_CLOSING = 9;
/** Si cuesta, los ejercicios que vuelven alargan la sesión, pero nunca más que esto. */
const MAX_BEFORE_CLOSING = 12;

/** Lo que más rápido habilita ítems del parcial. */
export const SHORT_PATH: SkillId[] = [
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B10', 'B8', 'B9', 'B11', 'B13', 'B14',
  'C1', 'C4', 'C5', 'C6', 'C2', 'C7', 'B12', 'C9', 'C8', 'B7', 'C3', 'C10',
];

export const newSession = (mode: Session['mode'], now: number, comeback = false, twins: Twin[] = []): Session => ({
  mode, startedAt: now, comeback, done: [], twins, current: null, queue: null, lesson: null, rescuedAt: 0, offered: [], detour: null,
});

/** La habilidad nueva que toca: la que quedó empezada o, si no, la primera que ya se puede abrir. */
export function upcomingLesson(skills: Skills, today: number, examDay: number | null, comeback: boolean, registry: Context['registry'] = REGISTRY): SkillId | null {
  const hurry = examDay !== null && examDay - today < SHORT_TIME_DAYS;
  const all = (hurry ? SHORT_PATH : SKILLS.map((x) => x.id)).filter((id) => registry[id] !== undefined);
  const open = all.filter((id) => !isLearned(skills[id]) && isOpen(id, skills));
  const started = open.find((id) => skills[id].status !== 'nueva');
  if (started) return started;
  // Al volver después de un corte no se abre nada nuevo, salvo que no haya otra cosa para hacer.
  return comeback && all.some((id) => isLearned(skills[id])) ? null : open[0] ?? null;
}

const RANK = { dominada: 3, firme: 2, aprendida: 1, aprendiendo: 0, repasar: 0, nueva: 0 } as const;

export function next(s: Session, ctx: Context): Session {
  const { skills, rng } = ctx;
  const registry = ctx.registry ?? REGISTRY;
  const has = (id: SkillId) => registry[id] !== undefined;
  const learnedIds = SKILLS.map((x) => x.id).filter((id) => has(id) && isLearned(skills[id]));
  const slotCount = (slot: Slot) => s.done.filter((d) => d.slot === slot).length;

  const queue = s.queue ?? dueSkills(skills, ctx.today, ctx.examDay).filter(has).slice(0, MAX_DUE);
  const lesson = s.lesson ?? upcomingLesson(skills, ctx.today, ctx.examDay, s.comeback, registry);
  const base: Session = { ...s, queue, lesson };
  const go = (current: Activity, extra: Partial<Session> = {}): Session => ({ ...base, ...extra, current });

  function make(id: SkillId, slot: Slot, stage: 3 | 4 | 5, wanted: Difficulty, variant?: string): Activity {
    const difficulty: Difficulty = s.comeback ? 1 : wanted;
    const { generators } = registry[id]!;
    const all = variant ? generators.filter((g) => g.variant === variant) : generators;
    const writing = all.filter((g) => ['escribir', 'papel'].includes(g.make(1, 1).mode));
    const pool = stage === 5 && writing.length && !rng.chance(0.25) ? writing : all;
    let exercise = rng.pick(pool).make(rng.int(1, 1_000_000_000), difficulty);
    if (slot === 'mezcla' && rng.chance(0.25)) {
      const forms = rng.shuffle([toOrder, toFindError]);
      exercise = forms[0](exercise, rng) ?? forms[1](exercise, rng) ?? exercise;
    }
    return { type: 'ejercicio', slot, stage, exercise };
  }

  const examForm = (i: ExamItem): Activity =>
    ({ type: 'ejercicio', slot: 'mezcla', stage: 5, exercise: i.generator.make(rng.int(1, 1_000_000_000), 3) });

  const review = (id: SkillId, slot: Slot): Activity =>
    make(id, slot, 5, slot === 'entrada' || slot === 'cierre' || slot === 'rescate' ? 1 : skills[id].status === 'dominada' ? 3 : 2);

  function lessonStep(id: SkillId, slot: Slot = 'nuevo'): Activity {
    const { stage } = skills[id];
    if (stage === 1) return { type: 'tarjetas', skill: id };
    if (stage === 2) return { type: 'resuelto', skill: id, example: 0 };
    return make(id, slot, stage, slot === 'cierre' || stage === 3 ? 1 : 2);
  }

  /** La más afianzada; a igualdad, la que hace más que no se ve. */
  const strongest = (avoid?: SkillId): SkillId | undefined =>
    learnedIds.filter((id) => id !== avoid)
      .sort((a, b) => RANK[skills[b].status] - RANK[skills[a].status] || (skills[a].lastSeen ?? 0) - (skills[b].lastSeen ?? 0))[0];

  if (s.mode === 'uno') {
    if (s.done.length > 0) return go({ type: 'fin' });
    if (queue.length) return go(review(queue[0], 'entrada'));
    if (lesson) return go(lessonStep(lesson));
    const any = strongest();
    return go(any ? review(any, 'cierre') : { type: 'fin' });
  }

  if (slotCount('cierre') > 0) return go({ type: 'fin' });

  if (s.detour) {
    if (!s.detour.read) return go({ type: 'tarjetas', skill: s.detour.skill }, { detour: { ...s.detour, read: true } });
    return go(review(s.detour.skill, 'rescate'), { detour: null, rescuedAt: s.done.length });
  }

  const [penultimate, last] = s.done.slice(-2);
  if (last?.outcome === 'pasos' && penultimate?.outcome === 'pasos' && s.rescuedAt < s.done.length) {
    const weak = skill(last.skill).needs.find((id) => has(id) && !isFirm(skills[id]) && !s.offered.includes(id));
    if (weak) return go({ type: 'ofrecer-previa', skill: weak }, { offered: [...s.offered, weak] });
    const id = strongest(last.skill);
    return go(id ? review(id, 'rescate') : { type: 'resuelto', skill: last.skill, example: 1 }, { rescuedAt: s.done.length });
  }

  const twin = (t: Twin) => go(make(t.skill, 'gemelo', 5, t.difficulty, t.variant), { twins: s.twins.filter((x) => x !== t) });
  const closing = (): Session => {
    const id = strongest(last?.skill) ?? strongest();
    if (id) return go(review(id, 'cierre'));
    // Si el tiempo se fue leyendo, igual falta hacer uno.
    if (lesson && (skills[lesson].stage >= 3 || s.done.length === 0)) return go(lessonStep(lesson, 'cierre'));
    return go({ type: 'fin' });
  };

  if (ctx.now - s.startedAt >= LIMIT_MS[s.mode] || s.done.length >= MAX_BEFORE_CLOSING) return closing();

  const ready = s.twins.find((t) => s.done.length >= t.after);
  if (ready) return twin(ready);

  const planned = slotCount('entrada') + slotCount('nuevo') + slotCount('mezcla');
  if (slotCount('entrada') < Math.min(2, queue.length)) return go(review(queue[slotCount('entrada')], 'entrada'));

  const onlyLesson = slotCount('entrada') === 0 && !learnedIds.some((id) => id !== lesson);
  if (lesson && !isLearned(skills[lesson]) && slotCount('nuevo') < (onlyLesson ? BEFORE_CLOSING - 1 : LESSON)) return go(lessonStep(lesson));

  const mixTarget = onlyLesson ? 0 : lesson ? MIX : BEFORE_CLOSING - slotCount('entrada');
  if (slotCount('mezcla') < mixTarget && planned < BEFORE_CLOSING && learnedIds.length) {
    const used = s.done.filter((d) => d.slot === 'mezcla').map((d) => d.skill);
    const fresh = learnedIds.filter((id) => !used.includes(id));
    // Si quedaron repasos pendientes afuera de los elegidos, la mezcla no los suma: nunca más de 5 por sesión.
    const overdue = dueSkills(skills, ctx.today, ctx.examDay);
    // El segundo de la mezcla tiene la forma del parcial, si ya se aprendió todo lo que pide algún ítem.
    const items = EXAM.items.filter((i) => (i.skills as SkillId[]).every((id) => isLearned(skills[id]))
      && !used.includes(mainSkill(i)) && (queue.includes(mainSkill(i)) || !overdue.includes(mainSkill(i))));
    if (used.length === 1 && !s.comeback && items.length) return go(examForm(rng.pick(items)));
    const allowed = (fresh.length ? fresh : learnedIds).filter((id) => queue.includes(id) || !overdue.includes(id));
    const pending = allowed.filter((id) => queue.includes(id) && overdue.includes(id));
    const pool = pending.length ? pending : allowed.length ? allowed : queue.length ? queue : learnedIds;
    return go(review(rng.pick(pool), 'mezcla'));
  }

  if (s.twins.length) return twin(s.twins[0]);
  return closing();
}

/** Aceptar el repaso de algo previo que se ofreció. */
export const acceptOffer = (s: Session): Session =>
  s.current?.type === 'ofrecer-previa' ? { ...s, detour: { skill: s.current.skill, read: false }, current: null } : s;

/** Anota cómo salió el ejercicio actual. */
export function finish(s: Session, outcome: Outcome): Session {
  if (s.current?.type !== 'ejercicio') return s;
  const { exercise: ex, slot } = s.current;
  const done = [...s.done, { skill: ex.skill, slot, outcome }];
  const again = outcome === 'pasos' && slot !== 'gemelo' && slot !== 'cierre' && s.mode !== 'uno';
  return {
    ...s, done, current: null,
    twins: again ? [...s.twins, { skill: ex.skill, variant: ex.variant, difficulty: ex.difficulty, after: done.length + 2 }] : s.twins,
  };
}
