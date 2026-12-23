import { describe, expect, test } from 'vitest';
import { add, cmp, div, eq, mul, neg, pow, rat, sub, toTex } from '../../src/math/rational';

describe('fracciones exactas', () => {
  test('se guardan reducidas y con denominador positivo', () => {
    expect(rat(2, -4)).toEqual({ n: -1, d: 2 });
    expect(rat(0, -7)).toEqual({ n: 0, d: 1 });
  });
  test('suma, resta, producto y cociente', () => {
    expect(add(rat(2, 3), rat(1, 5))).toEqual(rat(13, 15));
    expect(sub(rat(1, 2), rat(3, 4))).toEqual(rat(-1, 4));
    expect(mul(rat(2, 3), rat(9, 4))).toEqual(rat(3, 2));
    expect(div(rat(2, 3), rat(-4, 9))).toEqual(rat(-3, 2));
    expect(neg(rat(1, 3))).toEqual(rat(-1, 3));
  });
  test('potencias con exponente negativo y cero', () => {
    expect(pow(rat(2, 3), -2)).toEqual(rat(9, 4));
    expect(pow(rat(-5), 0)).toEqual(rat(1));
    expect(pow(rat(-2), 3)).toEqual(rat(-8));
  });
  test('comparación', () => {
    expect(eq(rat(2, 4), rat(1, 2))).toBe(true);
    expect(cmp(rat(1, 3), rat(1, 2))).toBe(-1);
    expect(cmp(rat(-1, 3), rat(-1, 2))).toBe(1);
  });
  test('no divide por cero', () => {
    expect(() => rat(1, 0)).toThrow(RangeError);
    expect(() => div(rat(1), rat(0))).toThrow(RangeError);
    expect(() => pow(rat(0), -1)).toThrow(RangeError);
  });
  test('avisa si se sale de los enteros seguros en vez de redondear', () => {
    expect(() => mul(rat(2 ** 40), rat(2 ** 40))).toThrow(RangeError);
  });
  test('escritura en fórmula', () => {
    expect(toTex(rat(-3, 4))).toBe('-\\frac{3}{4}');
    expect(toTex(rat(6, 3))).toBe('2');
  });
});
