import { describe, expect, test } from 'vitest';
import { type Mock, answerMock, elapsed, limitOf, loadResults, nextMock, score, startMock, toggleCheck, toggleClock } from '../../src/engine/simulacro';
import { initialSkills } from '../../src/engine/mastery';
import { makeRng } from '../../src/engine/rng';
import { withLearned } from '../helpers';

const MIN = 60_000;
const all = withLearned(24, 'firme', 110);
const begin = (seed = 1): Mock => startMock(makeRng(seed), 0, 'corto', all);

test('el corto trae 2 ítems distintos, en el orden del parcial', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 80; seed++) {
    const ids = begin(seed).items.map((i) => i.id);
    expect(ids).toHaveLength(2);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(2);
    ids.forEach((i) => seen.add(i));
  }
  expect([...seen].sort()).toEqual(['1a', '1b', '1c', '2a', '2b', '3a', '3b', '3c']);
});
test('el corto elige primero lo que ya se aprendió; si no alcanza, lo que está más cerca', () => {
  for (let seed = 1; seed < 40; seed++) {
    const ids = (skills: typeof all) => startMock(makeRng(seed), 0, 'corto', skills).items.map((i) => i.id);
    for (const id of ids(withLearned(14, 'firme', 110))) expect(id).toMatch(/^1/);
    for (const id of ids(initialSkills())) expect(id).toMatch(/^1/);
    expect(ids(withLearned(11, 'firme', 110)).every((id) => id.startsWith('1'))).toBe(true);
  }
});
test('el completo trae los 8, en orden, y corre contra 2 horas', () => {
  const m = startMock(makeRng(3), 0, 'completo', initialSkills());
  expect(m.items.map((i) => i.id)).toEqual(['1a', '1b', '1c', '2a', '2b', '3a', '3b', '3c']);
  expect(m.items.every((i) => i.exercise.difficulty === 3)).toBe(true);
  expect(limitOf(m)).toBe(120 * MIN);
  expect(limitOf(begin())).toBe(20 * MIN);
});
test('uno guardado por la versión anterior sigue siendo corto', () => {
  const { kind: _, ...old } = begin();
  expect(limitOf(old)).toBe(20 * MIN);
});

describe('reloj', () => {
  test('corre, se pausa y sigue desde donde estaba', () => {
    const m = begin();
    expect(elapsed(m, 5 * MIN)).toBe(5 * MIN);
    const paused = toggleClock(m, 5 * MIN);
    expect(elapsed(paused, 60 * MIN)).toBe(5 * MIN);
    expect(elapsed(toggleClock(paused, 60 * MIN), 62 * MIN)).toBe(7 * MIN);
  });
  test('se detiene al pasar a cargar los resultados', () => {
    const m = loadResults(begin(), 12 * MIN);
    expect(m.phase).toBe('cargar');
    expect(elapsed(m, 90 * MIN)).toBe(12 * MIN);
  });
});

test('cargar, comparar y marcar la lista, ítem por ítem, hasta el final', () => {
  let m = loadResults(begin(), 0);
  m = answerMock(m, true);
  expect(m).toMatchObject({ phase: 'comparar', at: 0 });
  m = toggleCheck(toggleCheck(toggleCheck(m, 'signos'), 'pasos'), 'signos');
  expect(m.items[0].checks).toEqual(['pasos']);
  m = nextMock(m);
  expect(m).toMatchObject({ phase: 'cargar', at: 1 });
  m = nextMock(answerMock(m, false));
  expect(m.phase).toBe('fin');
  expect(score(m)).toEqual({ right: 1, total: 2 });
});
