import { expect, test } from 'vitest';
import { raiz } from '../../src/content/c01';
import { cuadrado, producto } from '../../src/content/c02';
import { cociente, conjugado, porI } from '../../src/content/c03';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.C1!);
contract(REGISTRY.C2!);
contract(REGISTRY.C3!);

const cx = (re: number, im: number) => ({ kind: 'cx', re: rat(re), im: rat(im) });
test('resultados hechos a mano', () => {
  expect(raiz(16, 1, 0).fields[0].answer).toMatchObject({ kind: 'rat', value: rat(4) });
  expect(raiz(12, 2, 0).fields[0].answer).toEqual({ kind: 'surd', coef: rat(2), rad: 3 });
  expect(producto([2, 3], [4, -1], 2, 0).fields[0].answer).toEqual(cx(11, 10));
  expect(cuadrado([3, -2], 2, 0).fields[0].answer).toEqual(cx(5, -12));
  expect(conjugado([-3, 2], false, 1, 0).fields[0].answer).toEqual(cx(-3, -2));
  expect(cociente([5, 0], [2, -1], 3, 0).fields[0].answer).toEqual(cx(2, 1));
  expect(porI([4, 6], 2, 2, 0).fields[0].answer).toEqual(cx(3, -2));
});
test('tomar i² como 1 se reconoce como ese error', () => {
  expect(producto([2, 3], [4, -1], 2, 0).mistakes.find((m) => m.id === 'i-cuadrado')!.given[0]).toEqual(cx(5, 10));
});
