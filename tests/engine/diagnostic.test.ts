import { describe, expect, test } from 'vitest';
import { type DiagnosticState, answerDiagnostic, bestOf, placement, startDiagnostic } from '../../src/engine/diagnostic';
import { initialSkills } from '../../src/engine/mastery';
import { makeRng } from '../../src/engine/rng';
import { SKILLS, type SkillId, needsAll } from '../../src/engine/skills';
import { learned } from '../helpers';

type Reply = boolean | ((block: string, which: 'primera' | 'segunda') => boolean);
function take(reply: Reply, seed = 1) {
  const rng = makeRng(seed);
  let s: DiagnosticState = startDiagnostic(rng);
  const asked: string[] = [];
  for (let i = 0; i < 40 && !s.done; i++) {
    asked.push(`${s.current!.skill}/${s.current!.variant}/${s.current!.difficulty}`);
    s = answerDiagnostic(s, typeof reply === 'boolean' ? reply : reply(BLOCK(s), s.which), rng);
  }
  return { s, asked, skills: placement(s, 100) };
}
const BLOCK = (s: DiagnosticState) => ['numeros', 'potencias', 'expresiones', 'ecuaciones', 'plano', 'cierre'][s.block];
const fails = (...misses: string[]): Reply => (block, which) => !misses.includes(`${block}/${which}`);
const statusOf = (skills: ReturnType<typeof placement>, ...ids: SkillId[]) => ids.map((id) => skills[id].status);

test('todo bien: 11 preguntas y las 14 habilidades sabidas, con repaso mañana', () => {
  const { s, asked, skills } = take(true);
  expect(asked).toHaveLength(11);
  expect(asked.slice(0, 10)).toEqual([
    'B2/suma/2', 'B2/producto/3', 'B3/potencia-de-potencia/2', 'B4/extraer/2', 'B6/binomio/2', 'B7/trinomio/2',
    'B9/una-fraccion/2', 'B10/formula/2', 'B13/al-origen/2', 'B14/notables/2',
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

describe('con cualquier combinación de respuestas', () => {
  const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
  test('nunca pasa de 11 preguntas y ninguna sabida se apoya en algo nuevo', () => {
    for (const seed of seeds) {
      const r = makeRng(seed);
      const { asked, skills } = take(() => r.chance(0.6), seed);
      expect(asked.length).toBeLessThanOrEqual(11);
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
