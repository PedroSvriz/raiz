import { describe, expect, test } from 'vitest';
import { type Mock, answerMock, elapsed, loadResults, nextMock, score, startMock, toggleCheck, toggleClock } from '../../src/engine/simulacro';
import { makeRng } from '../../src/engine/rng';

const MIN = 60_000;
const begin = (seed = 1): Mock => startMock(makeRng(seed), 0);

test('el corto trae 2 ítems distintos de los que ya hay, en el orden del parcial', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 40; seed++) {
    const ids = begin(seed).items.map((i) => i.id);
    expect(ids).toHaveLength(2);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(2);
    ids.forEach((i) => seen.add(i));
  }
  expect([...seen].sort()).toEqual(['1a', '1b', '1c']);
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
