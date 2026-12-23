import { expect, test } from 'vitest';
import { makeRng } from '../../src/engine/rng';

test('la misma semilla da lo mismo y otra semilla da otra cosa', () => {
  const tira = (s: number) => { const r = makeRng(s); return Array.from({ length: 20 }, () => r.int(0, 1000)); };
  expect(tira(7)).toEqual(tira(7));
  expect(tira(7)).not.toEqual(tira(8));
  expect(makeRng(7).shuffle([1, 2, 3, 4, 5])).toEqual(makeRng(7).shuffle([1, 2, 3, 4, 5]));
});
test('int incluye los dos extremos y nunca se sale', () => {
  const r = makeRng(1);
  const vistos = new Set(Array.from({ length: 500 }, () => r.int(-2, 2)));
  expect([...vistos].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
});
test('mezclar no pierde ni cambia el original', () => {
  const xs = [1, 2, 3, 4];
  expect(makeRng(3).shuffle(xs).sort()).toEqual([1, 2, 3, 4]);
  expect(xs).toEqual([1, 2, 3, 4]);
});
test('chance respeta la probabilidad', () => {
  const r = makeRng(5);
  const n = Array.from({ length: 4000 }, () => r.chance(0.25)).filter(Boolean).length;
  expect(n / 4000).toBeGreaterThan(0.22);
  expect(n / 4000).toBeLessThan(0.28);
});
