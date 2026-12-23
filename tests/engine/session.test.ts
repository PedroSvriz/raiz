import { describe, expect, test } from 'vitest';
import { EXAM, itemOf } from '../../src/content/exam';
import { REGISTRY } from '../../src/content/registry';
import type { Outcome } from '../../src/engine/attempt';
import { type SkillState, type Skills, applyLesson, applyRead, applyReview, initialSkills, isLearned } from '../../src/engine/mastery';
import { makeRng } from '../../src/engine/rng';
import { type Activity, type Context, type Session, SHORT_PATH, acceptOffer, finish, newSession, next } from '../../src/engine/session';
import { SKILLS, type SkillId, needsAll, skill } from '../../src/engine/skills';
import { fakeRegistry, learned, withLearned } from '../helpers';

const MIN = 60_000;
type Exercise = Extract<Activity, { type: 'ejercicio' }>;

/** Recorre una sesión completa como lo haría la app. */
function play(skills: Skills, o: Partial<Context> & { comeback?: boolean; outcome?: (n: number, a: Exercise) => Outcome; minutes?: number; mode?: 'completa' | 'uno'; accept?: boolean } = {}) {
  const today = o.today ?? 100;
  let s: Session = newSession(o.mode ?? 'completa', 0, o.comeback);
  let now = 0;
  const seen: Activity[] = [];
  const ctx = () => ({ today, now, examDay: null, rng, registry: fakeRegistry, ...o, skills });
  const rng = o.rng ?? makeRng(1);
  for (let guard = 0; guard < 60; guard++) {
    s = next(s, ctx());
    const a = s.current!;
    seen.push(a);
    if (a.type === 'fin') return { seen, skills, session: s, ex: seen.filter((x): x is Exercise => x.type === 'ejercicio') };
    if (a.type === 'tarjetas' || a.type === 'resuelto') skills = { ...skills, [a.skill]: applyRead(skills[a.skill]) };
    if (a.type === 'ofrecer-previa' && o.accept) s = acceptOffer(s);
    if (a.type === 'ejercicio') {
      const out = o.outcome?.(seen.filter((x) => x.type === 'ejercicio').length, a) ?? 'limpio';
      const id = a.exercise.skill;
      const apply = isLearned(skills[id]) ? applyReview : applyLesson;
      skills = { ...skills, [id]: apply(skills[id], out, today, o.examDay ?? null, id) };
      s = finish(s, out);
      now += (o.minutes ?? 0.5) * MIN;
    }
  }
  throw new Error('la sesión no termina');
}
const slots = (ex: Exercise[]) => ex.map((e) => e.slot);
const count = (ex: Exercise[], slot: string) => slots(ex).filter((x) => x === slot).length;

describe('una sesión común', () => {
  const { ex } = play(withLearned(5, 'firme', 99));
  test('entrada, nuevo, mezcla y cierre, en ese orden', () => {
    expect(count(ex, 'entrada')).toBe(2);
    expect(count(ex, 'nuevo')).toBeGreaterThanOrEqual(3);
    expect(count(ex, 'nuevo')).toBeLessThanOrEqual(4);
    expect(count(ex, 'mezcla')).toBe(3);
    expect(count(ex, 'cierre')).toBe(1);
    expect(ex.length).toBeGreaterThanOrEqual(8);
    expect(ex.length).toBeLessThanOrEqual(10);
    expect(slots(ex)).toEqual([...slots(ex)].sort((a, b) => ['entrada', 'nuevo', 'mezcla', 'cierre'].indexOf(a) - ['entrada', 'nuevo', 'mezcla', 'cierre'].indexOf(b)));
  });
  test('lo nuevo es una sola habilidad, y empieza por las tarjetas', () => {
    const { seen, ex } = play(withLearned(5, 'firme', 99));
    expect(new Set(ex.filter((e) => e.slot === 'nuevo').map((e) => e.exercise.skill))).toEqual(new Set(['B6']));
    expect(seen.filter((a) => a.type === 'tarjetas' || a.type === 'resuelto')).toEqual([{ type: 'tarjetas', skill: 'B6' }, { type: 'resuelto', skill: 'B6', example: 0 }]);
  });
  test('la mezcla no repite tema si hay de dónde elegir', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const mezcla = play(withLearned(5, 'firme', 99), { rng: makeRng(seed) }).ex.filter((e) => e.slot === 'mezcla').map((e) => e.exercise.skill);
      expect(new Set(mezcla).size).toBe(mezcla.length);
    }
  });
  test('dificultad según el momento', () => {
    const { ex } = play(withLearned(5, 'dominada', 99));
    for (const e of ex) {
      if (e.slot === 'entrada' || e.slot === 'cierre') expect(e.exercise.difficulty).toBe(1);
      if (e.slot === 'mezcla') expect(e.exercise.difficulty).toBe(3);
      if (e.slot === 'nuevo') expect(e.exercise.difficulty).toBe(e.stage === 3 ? 1 : 2);
    }
  });
});

test('sin nada aprendido todo es nuevo y cierra con uno fácil', () => {
  const { ex, skills } = play(initialSkills());
  expect(ex.length).toBeGreaterThanOrEqual(7);
  expect(ex.length).toBeLessThanOrEqual(10);
  expect(new Set(ex.map((e) => e.exercise.skill))).toEqual(new Set(['B1']));
  expect(ex.at(-1)).toMatchObject({ slot: 'cierre', exercise: { difficulty: 1 } });
  expect(skills.B1.status).toBe('aprendida');
});
test('la primera sesión termina aunque cueste todo', () => {
  const { ex } = play(initialSkills(), { outcome: () => 'pasos' });
  expect(ex.length).toBeLessThanOrEqual(14);
});
test('con todo aprendido no falta práctica', () => {
  const { ex } = play(withLearned(SKILLS.length, 'firme', 99));
  expect(ex.length).toBeGreaterThanOrEqual(8);
  expect(count(ex, 'nuevo')).toBe(0);
});
test('a los 10 minutos salta al cierre y termina', () => {
  const { ex } = play(withLearned(5, 'firme', 99), { minutes: 4 });
  expect(slots(ex)).toEqual(['entrada', 'entrada', 'nuevo', 'cierre']);
});
test('entran como máximo 5 repasos atrasados', () => {
  const all = withLearned(12, 'aprendida', 80);
  const { ex } = play(all, { today: 100 });
  const atrasados = ex.filter((e) => e.slot === 'entrada' || e.slot === 'mezcla').map((e) => e.exercise.skill);
  expect(new Set(atrasados).size).toBeLessThanOrEqual(5);
});

describe('cuando cuesta', () => {
  test('lo que se resolvió por pasos vuelve en un gemelo, 2 a 4 ejercicios después', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { ex } = play(withLearned(5, 'firme', 99), { rng: makeRng(seed), outcome: (n) => (n === 2 ? 'pasos' : 'limpio') });
      const i = ex.findIndex((e) => e.slot === 'gemelo');
      expect(i - 1).toBeGreaterThanOrEqual(2);
      expect(i - 1).toBeLessThanOrEqual(4);
      expect(ex[i].exercise).toMatchObject({ skill: ex[1].exercise.skill, variant: ex[1].exercise.variant, difficulty: ex[1].exercise.difficulty });
      expect(ex[i].exercise.seed).not.toBe(ex[1].exercise.seed);
    }
  });
  test('dos seguidos por pasos traen algo que ya sale', () => {
    const all = { ...withLearned(5, 'firme', 99), B2: learned('dominada', 130) };
    const { seen, ex } = play(all, { outcome: (n) => (n === 3 || n === 4 ? 'pasos' : 'limpio') });
    expect(ex[4]).toMatchObject({ slot: 'rescate', exercise: { skill: 'B2', difficulty: 1 } });
    expect(seen.filter((a) => a.type === 'ofrecer-previa')).toEqual([]);
  });
  test('sin nada aprendido, en vez de otro ejercicio muestra uno resuelto', () => {
    const { seen } = play(initialSkills(), { outcome: (n) => (n <= 2 ? 'pasos' : 'limpio') });
    const segundo = seen.findIndex((a, i) => a.type === 'ejercicio' && seen.slice(0, i + 1).filter((x) => x.type === 'ejercicio').length === 2);
    expect(seen[segundo + 1]).toEqual({ type: 'resuelto', skill: 'B1', example: 1 });
  });
  test('si falta afianzar algo previo, ofrece repasarlo; aceptar muestra esa tarjeta y un ejercicio fácil', () => {
    const all = { ...withLearned(5, 'firme', 130), B5: learned('aprendida', 130) };
    const outcome = (n: number): Outcome => (n <= 2 ? 'pasos' : 'limpio');
    const no = play(all, { outcome });
    const i = no.seen.findIndex((a) => a.type === 'ofrecer-previa');
    expect(no.seen[i]).toEqual({ type: 'ofrecer-previa', skill: 'B5' });
    expect(no.seen[i + 1]).toMatchObject({ type: 'ejercicio', slot: 'rescate' });
    const si = play(all, { outcome, accept: true });
    const j = si.seen.findIndex((a) => a.type === 'ofrecer-previa');
    expect(si.seen[j + 1]).toEqual({ type: 'tarjetas', skill: 'B5' });
    expect(si.seen[j + 2]).toMatchObject({ type: 'ejercicio', slot: 'rescate', exercise: { skill: 'B5', difficulty: 1 } });
  });
});

describe('solo un ejercicio', () => {
  test('da el repaso más urgente', () => {
    const { ex } = play({ ...withLearned(3, 'firme', 99), B2: learned('firme', 90) }, { mode: 'uno' });
    expect(ex.map((e) => e.exercise.skill)).toEqual(['B2']);
  });
  test('sin repasos sigue la lección donde estaba', () => {
    const enCurso: SkillState = { ...initialSkills().B1, status: 'aprendiendo', stage: 4 };
    const { ex, seen } = play({ ...initialSkills(), B1: enCurso }, { mode: 'uno' });
    expect(seen).toHaveLength(2);
    expect(ex[0]).toMatchObject({ slot: 'nuevo', stage: 4 });
  });
});

test('al volver después de perder la racha todo es fácil y no se abre nada nuevo', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { ex, seen } = play(withLearned(5, 'dominada', 99), { comeback: true, rng: makeRng(seed) });
    expect(ex.every((e) => e.exercise.difficulty === 1)).toBe(true);
    expect(seen.some((a) => a.type === 'tarjetas')).toBe(false);
    expect(ex.length).toBeGreaterThanOrEqual(5);
  }
});
test('si vuelve sin haber aprendido nada, igual hay algo para hacer', () => {
  expect(play(initialSkills(), { comeback: true }).ex.length).toBeGreaterThanOrEqual(5);
});

describe('orden de lo nuevo', () => {
  const primera = (skills: Skills, examDay: number | null) => (play(skills, { examDay }).seen.find((a) => a.type === 'tarjetas') as { skill: SkillId }).skill;
  test('con poco tiempo va por el camino corto', () => {
    expect(primera(withLearned(6, 'firme', 99), 130)).toBe('B10');
    expect(primera(withLearned(6, 'firme', 99), 160)).toBe('B7');
    expect(primera(withLearned(6, 'firme', 99), null)).toBe('B7');
  });
  test('el camino corto tiene todas y respeta lo previo; lo que no entra en el parcial, al final', () => {
    expect([...SHORT_PATH].sort()).toEqual(SKILLS.map((s) => s.id).sort());
    SHORT_PATH.forEach((id, i) => skill(id).needs.forEach((n) => expect(SHORT_PATH.indexOf(n)).toBeLessThan(i)));
    const wanted = new Set(EXAM.items.flatMap((i) => (i.skills as SkillId[]).flatMap((id) => [id, ...needsAll(id)])));
    const extra = SHORT_PATH.filter((id) => !wanted.has(id));
    expect(SHORT_PATH.slice(-extra.length)).toEqual(extra);
  });
  test('lo que quedó a medias va antes que abrir otra', () => {
    const all = { ...withLearned(5, 'firme', 99), B8: { ...initialSkills().B8, status: 'repasar' as const, stage: 3 as const } };
    const nuevo = play(all).ex.find((e) => e.slot === 'nuevo')!;
    expect(nuevo).toMatchObject({ stage: 3, exercise: { skill: 'B8' } });
  });
});

test('un cuarto de la mezcla cambia de formato, y al final de la lección manda escribir', () => {
  const mezcla: Exercise[] = [];
  const etapa5: Exercise[] = [];
  for (let seed = 1; seed <= 150; seed++) {
    mezcla.push(...play(withLearned(5, 'firme', 99), { rng: makeRng(seed) }).ex.filter((e) => e.slot === 'mezcla'));
    const all = { ...initialSkills(), B1: { ...initialSkills().B1, status: 'aprendiendo' as const, stage: 5 as const } };
    etapa5.push(...play(all, { rng: makeRng(seed) }).ex.filter((e) => e.stage === 5));
  }
  const otro = mezcla.filter((e) => e.exercise.mode === 'ordenar' || e.exercise.mode === 'elegir').length / mezcla.length;
  expect(otro).toBeGreaterThan(0.17);
  expect(otro).toBeLessThan(0.33);
  expect(etapa5.filter((e) => ['escribir', 'papel'].includes(e.exercise.mode)).length / etapa5.length).toBeGreaterThanOrEqual(0.5);
});

test('se puede guardar y recuperar en cualquier momento', () => {
  const ctx: Context = { skills: withLearned(5, 'firme', 99), today: 100, now: 0, examDay: null, rng: makeRng(1), registry: fakeRegistry };
  const s = next(newSession('completa', 0), ctx);
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
});

describe('ejercicios con la forma del parcial', () => {
  const forms = (skills: Skills, seed: number, o = {}) => play(skills, { rng: makeRng(seed), registry: REGISTRY, ...o }).ex.filter((e) => itemOf(e.exercise));
  test('aparecen en la mezcla, uno por sesión, cuando las habilidades del ítem están aprendidas', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const found = forms(withLearned(24, 'firme', 110), seed);
      expect(found.map((e) => e.slot)).toEqual(['mezcla']);
      seen.add(itemOf(found[0].exercise)!);
    }
    expect([...seen].sort()).toEqual(EXAM.items.map((i) => i.id));
    for (let seed = 1; seed <= 30; seed++) for (const e of forms(withLearned(14, 'firme', 110), seed)) expect(itemOf(e.exercise)).toMatch(/^1/);
  });
  test('no aparecen si falta aprender algo, ni al volver después de un corte', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect(forms(withLearned(8, 'firme', 110), seed)).toEqual([]);
      expect(forms(withLearned(14, 'firme', 110), seed, { comeback: true })).toEqual([]);
    }
  });
});

test('la primera práctica dura 3 minutos y termina con uno fácil', () => {
  const run = (minutes: number) => play(initialSkills(), { minutes, mode: 'primera' as 'completa' });
  const { ex, session } = run(1);
  expect(session.current).toEqual({ type: 'fin' });
  expect(ex.length).toBeLessThanOrEqual(5);
  expect(ex.at(-1)!.slot).toBe('cierre');
});

test.each(['primera', 'completa'] as const)('leer despacio no se come la práctica: la sesión %s nunca termina sin un ejercicio', (mode) => {
  let skills = initialSkills();
  let s = newSession(mode, 0);
  const types: string[] = [];
  for (let i = 0; i < 10 && s.current?.type !== 'fin'; i++) {
    s = next(s, { skills, today: 100, now: 30 * MIN, examDay: null, rng: makeRng(1), registry: fakeRegistry });
    const c = s.current!;
    types.push(c.type);
    if (c.type === 'tarjetas' || c.type === 'resuelto') skills = { ...skills, [c.skill]: applyRead(skills[c.skill]) };
    if (c.type === 'ejercicio') s = finish(s, 'limpio');
  }
  expect(types).toEqual(['tarjetas', 'resuelto', 'ejercicio', 'fin']);
});
