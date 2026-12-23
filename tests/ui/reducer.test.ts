import { describe, expect, test } from 'vitest';
import { num } from '../../src/content/build';
import { REGISTRY } from '../../src/content/registry';
import { start } from '../../src/engine/attempt';
import { newSession } from '../../src/engine/session';
import { type Answer, parse } from '../../src/math/answer';
import { rat } from '../../src/math/rational';
import { makeRng } from '../../src/engine/rng';
import type { LogEntry } from '../../src/store/state';
import { initialState } from '../../src/store/state';
import { type Action, type Env, type Model, open, reduce } from '../../src/ui/reducer';
import { withLearned } from '../helpers';

const env = (o: Partial<Env> = {}): Env => ({ today: 100, now: 0, rng: makeRng(3), ...o });
function run(m: Model, actions: Action[], e = env()): { m: Model; log: LogEntry[] } {
  const log: LogEntry[] = [];
  for (const a of actions) { const r = reduce(m, a, e); m = r.model; if (r.entry) log.push(r.entry); }
  return { m, log };
}
const right = (m: Model): Answer[] => m.app.attempt!.ex.fields.map((f) => f.answer);
const wrong: Answer[] = [num(987)];
const nuevo = () => open({ ...initialState(), onboarded: true }, env());
const alEjercicio = () => run(nuevo(), [{ type: 'empezar', mode: 'completa' }, { type: 'leido' }, { type: 'leido' }]).m;

test('empezar lleva a las tarjetas, al ejemplo y al ejercicio', () => {
  let m = run(nuevo(), [{ type: 'empezar', mode: 'completa' }]).m;
  expect(m.app.session!.current).toEqual({ type: 'tarjetas', skill: 'B1' });
  expect(m.view.screen).toBe('practica');
  m = run(m, [{ type: 'leido' }]).m;
  expect(m.app.session!.current).toMatchObject({ type: 'resuelto' });
  m = run(m, [{ type: 'leido' }]).m;
  expect(m.app.session!.current).toMatchObject({ type: 'ejercicio', slot: 'nuevo', stage: 3 });
  expect(m.app.attempt!.phase).toBe('intento');
});

describe('responder', () => {
  test('bien: suma puntos, racha y registro una sola vez, aunque se vuelva a abrir la app', () => {
    const m = alEjercicio();
    const { m: done, log } = run(m, [{ type: 'responder', given: right(m) }]);
    expect(done.app).toMatchObject({ points: 10, streak: { current: 1, lastDay: 100 } });
    expect(log).toEqual([{ day: 100, skill: 'B1', variant: m.app.attempt!.ex.variant, outcome: 'limpio', helped: false }]);
    expect(done.view.gained).toMatchObject({ points: 10 });
    const again = run(open(done.app, env()), [{ type: 'responder', given: right(m) }, { type: 'seguir' }]);
    expect(again.m.app.points).toBe(10);
    expect(again.log).toEqual([]);
    expect(again.m.app.attempt!.phase).toBe('intento');
  });
  test('mal: guarda el mensaje para mostrarlo también al volver', () => {
    const { m, log } = run(alEjercicio(), [{ type: 'responder', given: wrong }]);
    expect(m.app.attempt!.phase).toBe('segundo');
    expect(log).toEqual([]);
    expect(m.app.points).toBe(0);
    expect(m.view.feedback).toMatchObject({ type: 'error' });
    expect(open(m.app, env()).view.feedback).toEqual(m.view.feedback);
  });
  test('los pasos empiezan por el primero que no estaba a la vista', () => {
    const m = alEjercicio();
    const n = m.app.attempt!.ex.steps.length;
    const { m: after } = run(m, [{ type: 'responder', given: wrong }, { type: 'responder', given: [num(986)] }]);
    expect(after.app.attempt).toMatchObject({ phase: 'pasos', stepIndex: n - 1 });
  });
  test('no entiendo muestra la explicación simple y queda en el registro', () => {
    const m = alEjercicio();
    const r = run(m, [{ type: 'no-entiendo' }]);
    expect(r.m.view.help).toBe(m.app.attempt!.ex.steps.at(-1)!.simpler);
    const fin = run(r.m, [{ type: 'responder', given: right(m) }]);
    expect(fin.log[0]).toMatchObject({ outcome: 'pista', helped: true });
    expect(fin.m.app.points).toBe(6);
    expect(fin.m.view.help).toBeNull();
  });
});

test('un repaso a tiempo suma 5, uno muy atrasado no', () => {
  const first = (due: number) => {
    const m = run(open({ ...initialState(), skills: withLearned(5, 'firme', due) }, env()), [{ type: 'empezar', mode: 'uno' }]).m;
    return run(m, [{ type: 'responder', given: right(m) }]).m.app.points;
  };
  expect(first(100)).toBe(15);
  expect(first(98)).toBe(15);
  expect(first(97)).toBe(10);
});

/** Hace la sesión entera respondiendo bien. */
function whole(m: Model, e = env()): Model {
  m = run(m, [{ type: 'empezar', mode: 'completa' }], e).m;
  for (let i = 0; i < 80 && m.app.session!.current!.type !== 'fin'; i++) {
    const c = m.app.session!.current!;
    if (c.type === 'ejercicio') m = run(m, [{ type: 'responder', given: right(m) }, { type: 'seguir' }], e).m;
    else m = run(m, [{ type: 'leido' }], e).m;
  }
  return m;
}

test('terminar la sesión y salir vuelve a Hoy', () => {
  const m = whole(nuevo());
  expect(m.app.session!.current).toEqual({ type: 'fin' });
  expect(m.app.skills.B1.status).toBe('aprendida');
  const out = run(m, [{ type: 'salir' }]).m;
  expect(out.view.screen).toBe('inicio');
  expect(out.app).toMatchObject({ session: null, attempt: null });
});

test('las sorpresas ganadas se guardan y se pueden usar', () => {
  let got: Model | undefined;
  for (let seed = 1; seed < 40 && !got; seed++) { const m = whole(nuevo(), env({ rng: makeRng(seed) })); if (m.view.surprise) got = m; }
  const id = got!.view.surprise!;
  expect(got!.app.owned).toEqual([id]);
  const usado = run(got!, [{ type: 'usar', id }]).m.app.settings;
  expect([usado.color, usado.icon]).toContain(id);
  expect(run(got!, [{ type: 'usar', id: 'color-que-no-tengo' }]).m.app.settings).toEqual(got!.app.settings);
});

describe('salir y volver', () => {
  test('al reabrir a mitad de un ejercicio sigue el mismo, aunque hayan pasado horas', () => {
    const m = alEjercicio();
    const later = open(m.app, env({ now: 5 * 3_600_000 }));
    expect(later.view.screen).toBe('practica');
    expect(later.app.attempt!.ex.key).toBe(m.app.attempt!.ex.key);
    const r = run(later, [{ type: 'responder', given: right(m) }, { type: 'seguir' }], env({ now: 5 * 3_600_000 }));
    expect(r.m.app.session!.current).toMatchObject({ type: 'ejercicio', slot: 'nuevo' });
  });
  test('una sesión ya terminada no se reabre', () => {
    const m = open(whole(nuevo()).app, env());
    expect(m.view.screen).toBe('inicio');
    expect(m.app.session).toBeNull();
  });
  test('salir a mitad deja la sesión para seguirla', () => {
    const m = alEjercicio();
    const out = run(m, [{ type: 'salir' }]).m;
    expect(out.view.screen).toBe('inicio');
    const back = run(out, [{ type: 'seguir-sesion' }]).m;
    expect(back.view.screen).toBe('practica');
    expect(back.app.attempt).toEqual(m.app.attempt);
  });
});

test('al volver después de perder la racha, toda la sesión sigue siendo fácil', () => {
  const app = { ...initialState(), skills: withLearned(5, 'dominada', 99), streak: { current: 9, best: 9, totalDays: 9, lastDay: 80, shields: 1, toShield: 2 } };
  let m = run(open(app, env()), [{ type: 'empezar', mode: 'completa' }]).m;
  for (let i = 0; i < 6; i++) {
    expect(m.app.attempt!.ex.difficulty).toBe(1);
    m = run(m, [{ type: 'responder', given: right(m) }, { type: 'seguir' }]).m;
  }
});

test('con «No entiendo» solo también se llega al final, y queda anotado una vez', () => {
  let m = alEjercicio();
  const log: LogEntry[] = [];
  for (let i = 0; i < 20 && m.app.attempt!.phase !== 'listo'; i++) { const r = run(m, [{ type: 'no-entiendo' }]); m = r.m; log.push(...r.log); }
  expect(m.app.attempt).toMatchObject({ phase: 'listo', outcome: 'pasos' });
  expect(log).toMatchObject([{ outcome: 'pasos', helped: true }]);
  expect(m.view.gained).not.toBeNull();
});

describe('mini parcial', () => {
  const answer = (m: Model): Answer[] => m.app.diagnostic!.current!.fields.map((f) => f.answer);
  const through = (m: Model, reply: (m: Model) => Answer[] | null) => {
    for (let i = 0; i < 20 && !m.app.diagnostic!.done; i++) m = run(m, [{ type: 'diagnostico-responder', given: reply(m) }]).m;
    return m;
  };
  const until = (m: Model, stop: (m: Model) => boolean) => { while (!stop(m)) m = run(m, [{ type: 'diagnostico-responder', given: answer(m) }]).m; return m; };
  const begin = () => run(nuevo(), [{ type: 'diagnostico-empezar' }]).m;

  test('todo bien deja todo sabido; no suma puntos, racha ni registro', () => {
    const m = through(begin(), answer);
    expect(Object.values(m.app.skills).every((s) => s.status === 'aprendida')).toBe(true);
    expect(m.app).toMatchObject({ points: 0, streak: { current: 0 } });
    expect(m.view.screen).toBe('diagnostico');
    const out = run(m, [{ type: 'diagnostico-listo' }]).m;
    expect(out.app.diagnostic).toBeNull();
    expect(out.view.screen).toBe('inicio');
  });
  test('el corto pregunta solo complejos y no toca la base', () => {
    const base = withLearned(14, 'firme', 110);
    const start = run(open({ ...initialState(), onboarded: true, skills: base }, env()), [{ type: 'diagnostico-empezar', short: true }]).m;
    expect(start.app.diagnostic!.current!.skill).toBe('C2');
    const m = through(start, answer);
    expect(m.app.skills.B1).toEqual(base.B1);
    expect(m.app.skills.C8.status).toBe('aprendida');
  });
  test('«todavía no lo sé» avanza sin decir nada', () => {
    const m = begin();
    const after = run(m, [{ type: 'diagnostico-responder', given: null }]).m;
    expect(after.app.diagnostic!.current!.key).not.toBe(m.app.diagnostic!.current!.key);
    expect(after.view.feedback).toBeNull();
  });
  test('una fracción bien pero sin simplificar cuenta como bien', () => {
    const m = begin();
    const [right] = answer(m);
    if (right.kind !== 'rat') throw new Error('se esperaba una fracción');
    const loose = parse('rat', { v: `${right.value.n * 2}/${right.value.d * 2}` });
    expect(run(m, [{ type: 'diagnostico-responder', given: [(loose as { value: Answer }).value] }]).m.app.diagnostic!.answers).toEqual([{ block: 'numeros', which: 'primera', ok: true }]);
  });
  test('una raíz copiada sin sacar nada afuera no cuenta: eso era lo que se preguntaba', () => {
    const m = until(begin(), (x) => x.app.diagnostic!.current!.skill === 'B4');
    const [right] = answer(m);
    if (right.kind !== 'surd') throw new Error('se esperaba una raíz');
    const copied: Answer = { kind: 'surd', coef: rat(1), rad: right.coef.n ** 2 * right.rad };
    expect(run(m, [{ type: 'diagnostico-responder', given: [copied] }]).m.app.diagnostic!.answers.at(-1)).toEqual({ block: 'potencias', which: 'segunda', ok: false });
  });
  test('salir lo guarda, y al reabrir la app retoma la misma pregunta', () => {
    const m = run(begin(), [{ type: 'diagnostico-responder', given: null }, { type: 'salir' }]).m;
    expect(m.view.screen).toBe('inicio');
    const back = open(m.app, env());
    expect(back.view.screen).toBe('diagnostico');
    expect(back.app.diagnostic!.current).toEqual(m.app.diagnostic!.current);
    expect(run(m, [{ type: 'diagnostico-empezar' }]).m.app.diagnostic).toEqual(m.app.diagnostic);
  });
});

describe('dejar el mini parcial', () => {
  test('desde Hoy: se puede dejar y practicar', () => {
    const m = run(nuevo(), [{ type: 'diagnostico-empezar' }, { type: 'salir' }, { type: 'diagnostico-dejar' }]).m;
    expect(m.app.diagnostic).toBeNull();
    expect(m.view.screen).toBe('inicio');
    expect(m.app.onboarded).toBe(true);
  });
  test('la primera vez: elegir arrancar desde el principio lo descarta, y no vuelve a aparecer', () => {
    const start = open({ ...initialState(), setup: 'mini' }, env());
    const m = run(start, [{ type: 'diagnostico-empezar' }, { type: 'salir' }, { type: 'diagnostico-dejar' }, { type: 'empezar', mode: 'primera' }]).m;
    expect(m.app.setup).toBe('practica');
    expect(open(m.app, env()).view.screen).toBe('practica');
  });
  test('repetirlo no borra la sesión que estaba a medias', () => {
    const half = alEjercicio();
    const m = run(half, [{ type: 'salir' }, { type: 'diagnostico-empezar' }, { type: 'diagnostico-dejar' }, { type: 'seguir-sesion' }]).m;
    expect(m.view.screen).toBe('practica');
    expect(m.app.attempt!.ex.key).toBe(half.app.attempt!.ex.key);
  });
});

describe('simulacro', () => {
  const skills = withLearned(24, 'firme', 110);
  const begin = (kind: 'corto' | 'completo' = 'corto') => run(open({ ...initialState(), onboarded: true, skills }, env()), [{ type: 'simulacro-empezar', kind }, { type: 'simulacro-cargar' }]).m;
  const good = (m: Model): Answer[] => { const s = m.app.simulacro!; return s.items[s.at].exercise.fields.map((f) => f.answer); };

  test('lo que sale bien queda en el registro con su ítem, y suma', () => {
    const { m, log } = run(begin(), [{ type: 'simulacro-responder', given: good(begin()) }]);
    const { id, exercise } = m.app.simulacro!.items[0];
    expect(log).toEqual([{ day: 100, skill: exercise.skill, variant: exercise.variant, outcome: 'limpio', helped: false, examItem: id }]);
    expect(m.app.points).toBeGreaterThan(0);
    expect(m.app.streak.current).toBe(1);
  });
  test('lo que falló vuelve en la sesión siguiente, una sola vez', () => {
    let { m, log } = run(begin(), [{ type: 'simulacro-responder', given: null }]);
    expect(log[0]).toMatchObject({ outcome: 'pasos' });
    const failed = m.app.simulacro!.items[0].exercise;
    expect(m.app.skills[failed.skill]).toMatchObject({ status: 'aprendida', due: 101 });
    m = run(m, [{ type: 'simulacro-seguir' }, { type: 'simulacro-responder', given: null }, { type: 'simulacro-seguir' }, { type: 'simulacro-cerrar' }]).m;
    expect(m.app.simulacro).toBeNull();
    m = run(m, [{ type: 'empezar', mode: 'completa' }]).m;
    expect(m.app.session!.twins.length + 1).toBe(2);
    expect(m.app.session!.current).toMatchObject({ type: 'ejercicio', slot: 'gemelo', exercise: { skill: failed.skill, variant: failed.variant } });
    expect(m.app.pending).toEqual([]);
  });
  test('si fallan muchos del completo, vuelven de a 3 por sesión', () => {
    let m = begin('completo');
    expect(m.app.simulacro!.items).toHaveLength(8);
    while (m.app.simulacro!.phase !== 'fin') m = run(m, [{ type: 'simulacro-responder', given: null }, { type: 'simulacro-seguir' }]).m;
    m = run(m, [{ type: 'simulacro-cerrar' }]).m;
    // Al fallar el 3a su tema vuelve a repaso, pero sigue aprendido: los 8 quedan pendientes.
    expect(m.app.pending).toHaveLength(8);
    const failed = m.app.pending.map((t) => t.variant);
    m = run(m, [{ type: 'empezar', mode: 'completa' }]).m;
    expect(m.app.session!.current).toMatchObject({ slot: 'gemelo', exercise: { variant: failed[0] } });
    expect(m.app.session!.twins.map((t) => [t.variant, t.after])).toEqual([[failed[1], 3], [failed[2], 6]]);
    expect(m.app.pending.map((t) => t.variant)).toEqual(failed.slice(3));
  });
  test('si el tema todavía no se vio, no cae en la sesión: primero hay que aprenderlo', () => {
    let m = run(open({ ...initialState(), onboarded: true }, env()), [{ type: 'simulacro-empezar', kind: 'corto' }, { type: 'simulacro-cargar' }]).m;
    m = run(m, [{ type: 'simulacro-responder', given: null }]).m;
    expect(m.app.pending).toEqual([]);
    expect(m.app.skills).toEqual(initialState().skills);
  });
  test('salir lo guarda y al reabrir sigue donde estaba', () => {
    const m = run(begin(), [{ type: 'salir' }]).m;
    expect(m.view.screen).toBe('inicio');
    expect(open(m.app, env()).view.screen).toBe('simulacro');
    expect(run(m, [{ type: 'simulacro-empezar', kind: 'completo' }]).m.app.simulacro).toEqual(m.app.simulacro);
    expect(run(m, [{ type: 'simulacro-cerrar' }]).m.app.simulacro).toBeNull();
  });
});

test('un ejercicio entero con la forma del parcial queda anotado con su ítem; en partes, no', () => {
  const ex = REGISTRY.B11!.generators.find((g) => g.variant === 'parcial')!.make(4, 3);
  const at = (stage: 4 | 5) => ({ ...initialState(), onboarded: true, skills: withLearned(14, 'firme', 110), attempt: start(ex, stage === 5 ? 0 : 1), session: { ...newSession('completa', 0), current: { type: 'ejercicio' as const, slot: 'mezcla' as const, stage, exercise: ex } } });
  const entry = (stage: 4 | 5) => run(open(at(stage), env()), Array.from({ length: 12 }, (): Action => ({ type: 'responder', given: ex.fields.map((f) => f.answer) }))).log[0];
  expect(entry(5)).toMatchObject({ examItem: '1c', outcome: 'limpio' });
  expect(entry(4)?.examItem).toBeUndefined();
});

describe('la primera vez', () => {
  const first = () => open(initialState(), env());
  const to = (setup: 'practica') => open({ ...initialState(), setup }, env());

  test('del mini parcial se pasa a la práctica, y al terminarla, a elegir el momento', () => {
    let m = run(first(), [{ type: 'ajustar', change: { examDate: '2027-03-15', setup: 'mini' } }, { type: 'diagnostico-empezar' }]).m;
    while (!m.app.diagnostic!.done) m = run(m, [{ type: 'diagnostico-responder', given: null }]).m;
    m = run(m, [{ type: 'diagnostico-listo' }]).m;
    expect(m.app).toMatchObject({ examDate: '2027-03-15', setup: 'practica', onboarded: false });
    m = run(m, [{ type: 'empezar', mode: 'primera' }, { type: 'leido' }, { type: 'leido' }]).m;
    // Pasan 3 minutos: termina el ejercicio, hace uno fácil y cierra.
    for (let i = 0; i < 2; i++) m = run(m, [{ type: 'responder', given: right(m) }, { type: 'seguir' }], env({ now: 3 * 60_000 })).m;
    expect(m.app.session!.current).toEqual({ type: 'fin' });
    m = run(m, [{ type: 'salir' }]).m;
    expect(m.app.setup).toBe('momento');
    m = run(m, [{ type: 'ajustar', change: { anchor: 'Después de cenar', time: '21:30', onboarded: true } }]).m;
    expect(m.app).toMatchObject({ onboarded: true, anchor: 'Después de cenar', time: '21:30' });
    expect(m.view.screen).toBe('inicio');
  });
  test('salir a mitad de la primera práctica no la da por terminada', () => {
    const m = run(to('practica'), [{ type: 'empezar', mode: 'primera' }, { type: 'salir' }]).m;
    expect(m.app.setup).toBe('practica');
    expect(m.app.session).not.toBeNull();
  });
  test('después de la primera vez, el mini parcial y la práctica no la vuelven a abrir', () => {
    const m = run(nuevo(), [{ type: 'diagnostico-empezar' }, { type: 'diagnostico-listo' }]).m;
    expect(m.app.onboarded).toBe(true);
    expect(m.app.setup).toBe(initialState().setup);
  });
});
