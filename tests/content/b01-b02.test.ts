import { expect, test } from 'vitest';
import { suma } from '../../src/content/b02';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.B1!);
contract(REGISTRY.B2!);

test('2/3 + 1/5 = 13/15, y 3/8 se reconoce como sumar arriba y abajo', () => {
  const ex = suma(2, 3, 1, 5, 1, 2, 0);
  expect(ex.fields[0].answer).toMatchObject({ value: rat(13, 15) });
  expect(ex.mistakes.find((m) => m.id === 'suma-directa')!.given[0]).toMatchObject({ value: rat(3, 8) });
});
