import { expect, test } from 'vitest';
import { distribuir } from '../../src/content/b05';
import { binomio } from '../../src/content/b06';
import { parcial } from '../../src/content/b11';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.B5!);
contract(REGISTRY.B6!);
contract(REGISTRY.B7!);
contract(REGISTRY.B11!);

const poly = (...c: number[]) => ({ kind: 'poly', coefs: c.map((n) => rat(n)) });

test('4(x + 3) = 4x + 12, y 4x + 3 es distribuir solo al primero', () => {
  const ex = distribuir(4, 1, 3, 1, 0);
  expect(ex.fields[0].answer).toEqual(poly(4, 12));
  expect(ex.mistakes.find((m) => m.id === 'solo-primero')!.given[0]).toEqual(poly(4, 3));
});
test('(x + 4)² = x² + 8x + 16, con sus errores', () => {
  const ex = binomio(1, 4, 'binomio', 1, 0);
  expect(ex.fields[0].answer).toEqual(poly(1, 8, 16));
  expect(ex.mistakes.find((m) => m.id === 'sin-medio')!.given[0]).toEqual(poly(1, 0, 16));
  expect(ex.mistakes.find((m) => m.id === 'medio-sin-doble')!.given[0]).toEqual(poly(1, 4, 16));
});
test('la forma del parcial: a⁻²·(2a²b)³ / (a⁻¹b²)³ = 8a⁷b⁻³, con las dos letras distintas de cero', () => {
  const ex = parcial({ out: ['a', -2], k: 2, m: 2, n: 1, p: 3, r: -1, s: 2, t: 3 }, 3, 0);
  expect(ex.fields[0].answer).toEqual({ kind: 'mono', coef: rat(8), exps: { a: 7, b: -3 } });
  expect(ex.fields[1].answer).toEqual({ kind: 'choice', id: 'ambas' });
});
