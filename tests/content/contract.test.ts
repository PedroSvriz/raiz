import { expect, test } from 'vitest';
import { suma } from '../../src/content/b02';
import { B2 } from '../../src/content/b02';
import { rat } from '../../src/math/rational';
import { assertExercise, assertText } from './contract';

// El contrato es la red de seguridad de todo el contenido: tiene que atrapar errores de verdad.
const ex = suma(2, 3, 1, 5, 1, 2, 0);
const names = B2.mistakeNames;

test('atrapa cuentas falsas, también en los pasos y en los mensajes', () => {
  expect(() => assertText('x', 'Da $\\frac{1}{2} + \\frac{1}{3} = \\frac{2}{5}$')).toThrow('es falso');
  const steps = [{ ...ex.steps[0], shown: 'Mal: $2 + 2 = 5$' }, ...ex.steps.slice(1)];
  expect(() => assertExercise({ ...ex, steps }, 200, names)).toThrow('es falso');
});
test('atrapa un error típico que en realidad está bien', () => {
  const mistakes = [{ ...ex.mistakes[0], given: [{ kind: 'rat' as const, value: rat(26, 30) }] }];
  expect(() => assertExercise({ ...ex, mistakes }, 200, names)).toThrow('coincide con lo correcto');
});
test('atrapa textos largos y escritura rara', () => {
  expect(() => assertText('x', Array(41).fill('hola').join(' '))).toThrow('41 palabras');
  expect(() => assertText('x', '$1 - -5$')).toThrow();
  expect(() => assertText('x', '$1x + 2$')).toThrow('escritura rara');
  expect(() => assertText('x', '$x + 0$')).toThrow('escritura rara');
});
test('verify atrapa un resultado equivocado', () => {
  const g = B2.generators.find((x) => x.variant === 'suma')!;
  expect(g.verify(ex)).toBe(true);
  expect(g.verify({ ...ex, fields: [{ label: '', answer: { kind: 'rat', value: rat(3, 8) } }] })).toBe(false);
});
