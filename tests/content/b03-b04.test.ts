import { expect, test } from 'vitest';
import { exponente } from '../../src/content/b03';
import { extraer } from '../../src/content/b04';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.B3!);
contract(REGISTRY.B4!);

test('2⁻³ = 1/8, y −8 se reconoce como «el menos pasa adelante»', () => {
  const ex = exponente(rat(2), -3, 1, 0);
  expect(ex.fields[0].answer).toMatchObject({ value: rat(1, 8) });
  expect(ex.mistakes.find((m) => m.id === 'neg-da-neg')!.given[0]).toMatchObject({ value: rat(-8) });
});
test('√12 = 2√3, y 4√3 se reconoce como sacar sin hacer la raíz', () => {
  const ex = extraer(1, 2, 3, 1, 0);
  expect(ex.fields[0].answer).toMatchObject({ coef: rat(2), rad: 3 });
  expect(ex.mistakes.find((m) => m.id === 'saca-sin-raiz')!.given[0]).toMatchObject({ coef: rat(4), rad: 3 });
});
