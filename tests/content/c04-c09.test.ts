import { expect, test } from 'vitest';
import { modulo } from '../../src/content/c04';
import { circulo, parcial } from '../../src/content/c09';
import { REGISTRY } from '../../src/content/registry';
import { makeRng } from '../../src/engine/rng';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.C4!);
contract(REGISTRY.C9!);

test('resultados hechos a mano', () => {
  expect(modulo([3, 1], [-4, 1], 2, 0).fields[0].answer).toMatchObject({ kind: 'rat', value: rat(5) });
  expect(modulo([2, 1], [4, 1], 3, 0).fields[0].answer).toEqual({ kind: 'surd', coef: rat(2), rad: 5 });
  expect(modulo([-1, 3], [1, 1], 3, 0).fields[0].answer).toMatchObject({ kind: 'rat', value: rat(2) });
  expect(circulo([2, -3], 4, '<', 'suelto', 2, 0).prompt).toContain('|z - 2 + 3i| < 4');
  expect(circulo([2, -3], 4, '<', 'suelto', 2, 0).fields[0].answer).toEqual({ kind: 'cx', re: rat(2), im: rat(-3) });
});
test('con una sola condición, el módulo no adelanta si está en la región: eso se decide al final', () => {
  const g = REGISTRY.C9!.generators.find((x) => x.variant === 'pertenece')!;
  for (let seed = 1; seed <= 200; seed++) {
    const { steps } = g.make(seed, 1);
    expect(steps).toHaveLength(2);
    expect(steps[0].shown).not.toMatch(/cumple/);
    expect(steps[1].shown).toMatch(/cumple/);
  }
});
test('un número justo en el borde: solo entra con «o igual»', () => {
  const ask = (op: '<' | '<=') => parcial([3, -2], [{ kind: 'disco', op: '<', x: 0, y: 0, r: 4 }, { kind: 'im', op, v: -2 }], 3, 0, makeRng(1)).fields[1].answer;
  expect(ask('<')).toEqual({ kind: 'choice', id: 'no' });
  expect(ask('<=')).toEqual({ kind: 'choice', id: 'si' });
});
