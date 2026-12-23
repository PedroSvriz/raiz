import { describe, expect, test } from 'vitest';
import { type DiagnosticState, answerDiagnostic, bestOf, placement, progress, startDiagnostic } from '../../src/engine/diagnostic';
import { initialSkills } from '../../src/engine/mastery';
import { makeRng } from '../../src/engine/rng';
import { SKILLS, type SkillId, needsAll } from '../../src/engine/skills';
import { learned, withLearned } from '../helpers';

type Reply = boolean | ((block: string, which: 'primera' | 'segunda') => boolean);
function take(reply: Reply, seed = 1, known?: SkillId[]) {
  const rng = makeRng(seed);
  let s: DiagnosticState = startDiagnostic(rng, known);
  const asked: string[] = [];
  for (let i = 0; i < 40 && !s.done; i++) {
    asked.push(`${s.current!.skill}/${s.current!.variant}/${s.current!.difficulty}`);
    s = answerDiagnostic(s, typeof reply === 'boolean' ? reply : reply(BLOCK(s), s.which), rng);
  }
  return { s, asked, skills: placement(s, 100) };
}
const BLOCK = (s: DiagnosticState) => ['numeros', 'potencias', 'expresiones', 'ecuaciones', 'plano', 'complejos', 'giros', 'cierre'][s.block];
const fails = (...misses: string[]): Reply => (block, which) => !misses.includes(`${block}/${which}`);
const statusOf = (skills: ReturnType<typeof placement>, ...ids: SkillId[]) => ids.map((id) => skills[id].status);

test('todo bien: 15 preguntas y todo sabido, con repaso mañana', () => {
  const { s, asked, skills } = take(true);
  expect(asked).toHaveLength(15);
  expect(asked.slice(0, 14)).toEqual([
    'B2/suma/2', 'B2/producto/3', 'B3/potencia-de-potencia/2', 'B4/extraer/2', 'B6/binomio/2', 'B7/trinomio/2',
    'B9/una-fraccion/2', 'B10/formula/2', 'B13/al-origen/2', 'B14/notables/2',
    'C2/producto/2', 'C9/pertenece/2', 'C6/a-exponencial/2', 'C8/primera/2',
  ]);
  expect(s.current).toBeNull();
  for (const { id } of SKILLS) expect(skills[id]).toMatchObject({ status: 'aprendida', stage: 5, interval: 0, due: 101 });
});

test('todo mal: 3 preguntas, la última de sumas y restas, y todo nuevo', () => {
  const { asked, skills } = take(false);
  expect(asked).toEqual(['B2/suma/2', 'B1/orden/1', 'B1/signos/1']);
  expect(skills).toEqual(initialSkills());
});

test.each([
  ['bien, bien', fails(), ['aprendida', 'aprendida']],
  ['bien, mal', fails('numeros/segunda'), ['aprendida', 'aprendida']],
  ['mal, bien', fails('numeros/primera'), ['aprendida', 'nueva']],
  ['mal, mal', fails('numeros/primera', 'numeros/segunda'), ['nueva', 'nueva']],
] as const)('números: %s', (_, reply, expected) => {
  expect(statusOf(take(reply).skills, 'B1', 'B2')).toEqual(expected);
});

test('potencias mal y después bien: B3 a repasar, desde el paso 3, y B4 nueva', () => {
  const { skills } = take(fails('potencias/primera'));
  expect(skills.B3).toMatchObject({ status: 'repasar', stage: 3 });
  expect(skills.B4.status).toBe('nueva');
});

test('la segunda más difícil mal deja el resto del bloque para repasar', () => {
  expect(statusOf(take(fails('expresiones/segunda')).skills, 'B5', 'B6', 'B7', 'B11')).toEqual(['aprendida', 'aprendida', 'repasar', 'repasar']);
});

test('potencias falladas y expresiones perfectas: B11 queda nueva', () => {
  expect(statusOf(take(fails('potencias/primera', 'potencias/segunda')).skills, 'B5', 'B7', 'B11')).toEqual(['aprendida', 'aprendida', 'nueva']);
});

test('no pregunta un bloque que quedaría nuevo sin importar cómo le vaya', () => {
  // Sin fracciones, lo único que puede salir sabido es expresiones.
  const { asked } = take(fails('numeros/primera'));
  expect(asked.map((a) => a.split('/')[0])).toEqual(['B2', 'B1', 'B6', 'B7', expect.any(String)]);
  // Expresiones mal: ecuaciones no se pregunta. Potencias bien: plano sí.
  expect(take(fails('expresiones/primera', 'expresiones/segunda')).asked.some((a) => a.startsWith('B9'))).toBe(false);
  expect(take(fails('expresiones/primera', 'expresiones/segunda')).asked.some((a) => a.startsWith('B13'))).toBe(true);
});

describe('números complejos', () => {
  test('sin potencias y raíces no se preguntan', () => {
    const { asked, skills } = take(fails('potencias/primera', 'potencias/segunda'));
    expect(asked.slice(0, -1).some((a) => a.startsWith('C'))).toBe(false);
    expect(skills.C1.status).toBe('nueva');
  });
  test('sin el plano se preguntan las cuentas, pero no los que giran', () => {
    const { asked, skills } = take(fails('plano/primera', 'plano/segunda'));
    expect(asked).toContain('C2/producto/2');
    expect(asked.some((a) => a.startsWith('C6'))).toBe(false);
    expect(statusOf(skills, 'C1', 'C2', 'C4', 'C6')).toEqual(['aprendida', 'aprendida', 'nueva', 'nueva']);
  });
  test('la región mal: las cuentas quedan sabidas y el resto para repasar', () => {
    expect(statusOf(take(fails('complejos/segunda')).skills, 'C1', 'C2', 'C3', 'C4', 'C9')).toEqual(['aprendida', 'aprendida', 'repasar', 'repasar', 'repasar']);
  });
  test('todo mal en complejos deja la base como estaba', () => {
    const { skills } = take(fails('complejos/primera', 'complejos/segunda'));
    expect(skills.B14.status).toBe('aprendida');
    expect(statusOf(skills, 'C1', 'C2', 'C5', 'C10')).toEqual(['nueva', 'nueva', 'nueva', 'nueva']);
  });
});

describe('solo complejos, para quien ya viene con la base', () => {
  const base = SKILLS.slice(0, 14).map((s) => s.id);
  test('como mucho 5 preguntas, y todas de complejos', () => {
    const { asked, skills } = take(true, 1, base);
    expect(asked).toHaveLength(5);
    expect(asked.every((a) => a.startsWith('C'))).toBe(true);
    for (const { id } of SKILLS.slice(14)) expect(skills[id].status).toBe('aprendida');
  });
  test('todo mal: 3 preguntas y arranca por el principio de los complejos', () => {
    const { asked, skills } = take(false, 1, base);
    expect(asked).toEqual(['C2/producto/2', 'C1/partes/1', 'B1/signos/1']);
    expect(skills).toEqual(initialSkills());
  });
  test('no da por sabido lo que se apoya en algo de la base que falta', () => {
    expect(statusOf(take(true, 1, base.filter((id) => id !== 'B12')).skills, 'C4', 'C9')).toEqual(['aprendida', 'nueva']);
  });
  test('no toca lo que ya estaba', () => {
    const before = withLearned(14, 'firme', 110);
    const after = bestOf(before, take(true, 1, base).skills);
    for (const id of base) expect(after[id]).toEqual(before[id]);
    expect(after.C1.status).toBe('aprendida');
  });
});

test('el avance arranca en 0 y crece hasta el final, también en el corto', () => {
  for (const known of [undefined, SKILLS.slice(0, 14).map((s) => s.id)]) {
    const rng = makeRng(3);
    let s = startDiagnostic(rng, known);
    const seen = [progress(s)];
    while (!s.done) { s = answerDiagnostic(s, true, rng); seen.push(progress(s)); }
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(1);
    seen.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(seen[i]));
  }
});

test('la despedida guardada por la versión anterior sigue siendo la última', () => {
  const rng = makeRng(2);
  const old = take(fails('ecuaciones/primera'));
  const answers = old.s.answers.filter((a) => !['complejos', 'giros', 'cierre'].includes(a.block));
  const saved: DiagnosticState = { block: 5, which: 'primera', answers, current: startDiagnostic(rng).current, done: false };
  const s = answerDiagnostic(saved, true, rng);
  expect(s).toMatchObject({ done: true, current: null });
  expect(placement(s, 100).C1.status).toBe('nueva');
});

describe('con cualquier combinación de respuestas', () => {
  const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
  test('nunca pasa de 15 preguntas y ninguna sabida se apoya en algo nuevo', () => {
    for (const seed of seeds) {
      const r = makeRng(seed);
      const { asked, skills } = take(() => r.chance(0.6), seed);
      expect(asked.length).toBeLessThanOrEqual(15);
      for (const { id } of SKILLS) if (skills[id].status !== 'nueva') for (const n of needsAll(id)) expect(skills[n].status, `${seed}: ${id} se apoya en ${n}`).not.toBe('nueva');
    }
  });
  test('la última es de algo que ya salió bien', () => {
    for (const seed of seeds) {
      const r = makeRng(seed);
      const right: string[] = [];
      let last = '';
      const rng = makeRng(seed);
      let s = startDiagnostic(rng);
      while (!s.done) {
        const ex = s.current!;
        last = `${ex.skill}/${ex.variant}`;
        const ok = r.chance(0.5);
        const closing = BLOCK(s) === 'cierre';
        if (closing) expect(right.length ? right : ['B1/signos']).toContain(last);
        if (ok && !closing) right.push(last);
        s = answerDiagnostic(s, ok, rng);
      }
    }
  });
});

test('la pregunta del final no cambia el resultado', () => {
  expect(take(fails('cierre/primera')).skills).toEqual(take(true).skills);
});

test('repetirlo nunca borra lo que ya se practicó', () => {
  const current = { ...initialSkills(), B1: learned('dominada', 130), B2: learned('firme', 110) };
  const again = bestOf(current, take(false).skills);
  expect(again.B1).toEqual(current.B1);
  expect(again.B2).toEqual(current.B2);
  expect(bestOf(initialSkills(), take(true).skills).B14.status).toBe('aprendida');
});
