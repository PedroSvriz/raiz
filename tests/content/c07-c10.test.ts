import { expect, test } from 'vitest';
import { binNum, cuentas, expNum, potencia, vfPotencia, vfProducto } from '../../src/content/c07';
import { primera, siguiente, verificar } from '../../src/content/c08';
import { cuadratica, sinX, sistema } from '../../src/content/c10';
import { notable } from '../../src/content/complejos';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.C7!);
contract(REGISTRY.C8!);
contract(REGISTRY.C10!);

const pi = (n: number, d = 1) => ({ kind: 'pi', value: rat(n, d), mod2: true });
const n = (v: number) => ({ kind: 'rat', value: rat(v) });
const cx = (re: number, im: number) => ({ kind: 'cx', re: rat(re), im: rat(im) });
const answers = (ex: { fields: { answer: unknown }[] }) => ex.fields.map((f) => f.answer);

test('productos y potencias hechos a mano', () => {
  expect(answers(cuentas(2, rat(1, 3), 4, rat(1, 4), 'por', 1, 0))).toEqual([n(8), pi(7, 12)]);
  expect(answers(cuentas(6, rat(1, 4), 2, rat(1, 3), 'dividido', 3, 0))).toEqual([n(3), pi(23, 12)]);
  expect(answers(potencia(binNum(notable(135, 1)), 6, 3, 0))).toEqual([n(8), pi(1, 2)]);
  expect(answers(potencia(expNum([2, 1], rat(1, 6)), 5, 1, 0))).toEqual([n(32), pi(5, 6)]);
});
test('verdadero o falso: pide la cuenta y compara', () => {
  const z = binNum(notable(315, 2));
  const w = binNum(notable(180, 3));
  expect(answers(vfProducto(z, w, rat(3, 4), 3, 0))).toEqual([pi(3, 4), { kind: 'choice', id: 'si' }]);
  expect(answers(vfProducto(z, w, rat(7, 4), 3, 0))).toEqual([pi(3, 4), { kind: 'choice', id: 'no' }]);
  expect(answers(vfPotencia(binNum(notable(270, 3)), 3, { mod: [9, 1], a: rat(1, 2) }, 2, 0))).toEqual([n(27), pi(1, 2), { kind: 'choice', id: 'no' }]);
  expect(answers(verificar(2, rat(1, 4), 4, [-16, 0], 3, 0))).toEqual([cx(-16, 0), { kind: 'choice', id: 'si' }]);
  expect(answers(verificar(2, rat(1, 4), 4, [16, 0], 3, 0))).toEqual([cx(-16, 0), { kind: 'choice', id: 'no' }]);
});
test('raíces y ecuaciones hechas a mano', () => {
  expect(answers(primera(binNum(notable(180, 64)), 4, 3, 3, 0))).toEqual([n(4), pi(1, 3)]);
  expect(answers(siguiente(2, rat(1, 4), 3, 1, 1, 0))).toEqual([n(2), pi(11, 12)]);
  expect(answers(sinX(2, 3, 0, 2, 0))).toEqual([cx(0, 3)]);
  expect(sinX(1, 6, 4, 3, 0).steps[1].shown).toContain('$x - 4 = \\pm 6i$');
  expect(cuadratica(1, rat(2), rat(3), 1, 0).prompt).toContain('x^2 - 4x + 13 = 0'.replace('^2', '^{2}'));
  expect(sistema(1, 2, -1, 3, 1, 3, 0).prompt).toContain('x(1 + i) + y(2 - i) = 5 + 2i');
});
