import { expect, test } from 'vitest';
import { argumento } from '../../src/content/c05';
import { aBinomica, aExponencial } from '../../src/content/c06';
import { notable } from '../../src/content/complejos';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.C5!);
contract(REGISTRY.C6!);

const pi = (n: number, d: number) => ({ kind: 'pi', value: rat(n, d), mod2: true });
test('resultados hechos a mano', () => {
  const z = argumento(notable(240, 1), 'notables', true, 3, 0);
  expect(z.prompt).toContain(String.raw`-1 - \sqrt{3}\,i`);
  expect(z.fields.map((f) => f.answer)).toEqual([{ kind: 'rat', value: rat(2) }, pi(4, 3)]);
  const w = aExponencial(notable(135, 2), 2, 0);
  expect(w.prompt).toContain('-2 + 2i');
  expect(w.fields.map((f) => f.answer)).toEqual([{ kind: 'surd', coef: rat(2), rad: 2 }, pi(3, 4)]);
  expect(aBinomica(notable(330, 2), false, 2, 0).fields.map((f) => f.answer)).toEqual([{ kind: 'surd', coef: rat(2), rad: 3 }, { kind: 'rat', value: rat(-2) }]);
});
test('olvidarse de llevar el ángulo a su cuadrante se reconoce', () => {
  expect(aExponencial(notable(300, 2), 3, 0).mistakes.find((m) => m.id === 'sin-mover')!.given[1]).toEqual(pi(1, 3));
});
