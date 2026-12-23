import { describe, expect, test } from 'vitest';
import { evalTex, formulas, holds } from '../../src/math/texeval';

describe('evaluar una fórmula tal como se ve', () => {
  test.each([
    ['2 - (-3) \\cdot 4', 14], ['-3^2', -9], ['(-3)^2', 9], ['\\frac{2}{3} + \\frac{1}{5}', 13 / 15],
    ['\\frac{2}{3} \\div \\frac{5}{7}', 14 / 15], ['2^{-3}', 1 / 8], ['\\sqrt{12}', Math.sqrt(12)], ['2\\sqrt{3}', Math.sqrt(12)],
    ['\\left(2 + 3\\right) \\cdot 4', 20], ['12 \\div 3 \\cdot 2', 8], ['180^\\circ', Math.PI], ['\\frac{5\\pi}{3}', (5 * Math.PI) / 3],
    ['\\cos(\\pi)', -1], ['\\operatorname{sen}\\left(\\frac{\\pi}{2}\\right)', 1], ['10 - 2 - 3', 5],
  ])('%s', (tex, value) => expect(evalTex(tex)).toBeCloseTo(value, 10));
  test('seno y coseno sin paréntesis, en grados y con α', () => {
    expect(evalTex('\\operatorname{sen} 30^\\circ')).toBeCloseTo(0.5, 10);
    expect(evalTex('2 \\cdot \\cos 60^\\circ + 1')).toBeCloseTo(2, 10);
    expect(evalTex('\\cos \\frac{\\pi}{3}')).toBeCloseTo(0.5, 10);
    expect(evalTex('\\cos \\alpha', { alpha: Math.PI })).toBeCloseTo(-1, 10);
    expect(holds('\\cos \\alpha = -\\frac{1}{2}', [{ alpha: (2 * Math.PI) / 3 }])).toBe(true);
    expect(holds('\\cos \\alpha = \\frac{1}{2}', [{ alpha: (2 * Math.PI) / 3 }])).toBe(false);
  });
  test('letras', () => {
    expect(evalTex('3ab^2', { a: 2, b: 5 })).toBe(150);
    expect(evalTex('2x(x + 1)', { x: 3 })).toBe(24);
    expect(evalTex('-x^2 + 1', { x: 3 })).toBe(-8);
  });
  test('dividir por cero es un error, no un infinito que después se pierde', () => {
    expect(() => evalTex('\\frac{2}{a}', { a: 0 })).toThrow('cero');
    expect(() => evalTex('\\frac{2}{a^{-3}}', { a: 0 })).toThrow('cero');
    expect(() => evalTex('3 \\div a', { a: 0 })).toThrow('cero');
  });
  test('avisa si no entiende algo', () => {
    expect(() => evalTex('2 + ')).toThrow();
    expect(() => evalTex('3 - -5')).toThrow();
    expect(() => evalTex('3 \\cdot -5')).toThrow();
    expect(() => evalTex('\\foo{2}')).toThrow();
    expect(() => evalTex('x + 1')).toThrow();
  });
});

describe('comprobar que lo escrito es cierto', () => {
  test('igualdades con números, en cadena', () => {
    expect(holds('\\frac{1}{2} = \\frac{2}{4} = \\frac{3}{6}')).toBe(true);
    expect(holds('\\frac{1}{2} = \\frac{2}{4} = \\frac{3}{5}')).toBe(false);
  });
  test('identidades con letras y ecuaciones en su solución', () => {
    expect(holds('(x + 3)^2 = x^2 + 6x + 9')).toBe(true);
    expect(holds('(x + 3)^2 = x^2 + 9')).toBe(false);
    expect(holds('2x + 3 = 7')).toBe(false);
    expect(holds('2x + 3 = 7', [{ x: 2 }])).toBe(true);
    expect(holds('a^m \\cdot a^n = a^{m+n}')).toBe(true);
  });
  test('un distinto tiene que ser distinto', () => {
    expect(holds('\\frac{2}{3} + \\frac{1}{5} \\neq \\frac{3}{8}')).toBe(true);
    expect(holds('\\frac{1}{2} \\neq \\frac{2}{4}')).toBe(false);
  });
});

test('separa las fórmulas del texto', () => {
  expect(formulas('Sumá $2 + 3$ y **después** $x^2$.')).toEqual(['2 + 3', 'x^2']);
});

describe('con números complejos', () => {
  const z: [number, number] = [-Math.sqrt(3), 1];
  test.each([
    'i^2 = -1', 'i^{23} = -i', String.raw`\sqrt{-16} = 4i`, '(2 + 3i)(1 - i) = 5 + i',
    String.raw`\frac{5}{2 - i} = 2 + i`, String.raw`|3 - 4i| = 5`, String.raw`\overline{3 - 4i} = 3 + 4i`,
    String.raw`2e^{\frac{5\pi}{6}i} = -\sqrt{3} + i`, String.raw`e^{\pi i} = -1`,
    String.raw`2\left(\cos \frac{\pi}{3} + i \operatorname{sen} \frac{\pi}{3}\right) = 1 + \sqrt{3}\,i`,
    String.raw`\arg(-2i) = \frac{3\pi}{2}`, String.raw`\arg(5) = 0`, String.raw`\operatorname{Re}(2 - 7i) = 2`, String.raw`\operatorname{Im}(2 - 7i) = -7`,
    String.raw`\sqrt[3]{8} = 2`, String.raw`|2 - i| \cdot |i| = \sqrt{5}`,
  ])('es cierto: %s', (f) => expect(holds(f)).toBe(true));
  test.each(['i^2 = 1', String.raw`|3 - 4i| = 7`, String.raw`2e^{\frac{\pi}{6}i} = 1 + \sqrt{3}\,i`, String.raw`\arg(-1 - i) = \frac{\pi}{4}`, '(1 + i)^2 = 2'])(
    'es falso: %s', (f) => expect(holds(f)).toBe(false));
  test('las letras también pueden valer un complejo', () => {
    expect(holds(String.raw`|z| = 2`, [{ z }])).toBe(true);
    expect(holds(String.raw`\arg(z) = \frac{5\pi}{6}`, [{ z }])).toBe(true);
    expect(holds('x^2 = -4', [{ x: [0, 2] }, { x: [0, -2] }])).toBe(true);
  });
  test('un resultado que no es real no se puede leer como número', () => {
    expect(() => evalTex('2i')).toThrow('no es real');
    expect(evalTex('2i \\cdot i')).toBe(-2);
  });
});
