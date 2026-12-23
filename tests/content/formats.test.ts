import { describe, expect, test } from 'vitest';
import { suma } from '../../src/content/b02';
import { toFindError, toOrder } from '../../src/content/formats';
import { REGISTRY } from '../../src/content/registry';
import { showAnswer } from '../../src/content/show';
import { makeRng } from '../../src/engine/rng';
import { rat } from '../../src/math/rational';
import { assertExercise } from './contract';

const ex = suma(2, 3, 1, 5, 1, 2, 0);

describe('ordenar los pasos', () => {
  test('la respuesta es el orden original y el enunciado sale mezclado', () => {
    const o = toOrder(ex, makeRng(4))!;
    const f = o.fields[0];
    if (f.answer.kind !== 'order') throw new Error('no es de ordenar');
    const text = (id: string) => f.options!.find((x) => x.id === id)!.text;
    expect(f.answer.ids.map(text)).toEqual(ex.steps.map((s) => s.shown));
    expect(f.options!.map((x) => x.text)).not.toEqual(ex.steps.map((s) => s.shown));
    expect(f.options!.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(o).toMatchObject({ mode: 'ordenar', skill: 'B2', variant: 'suma' });
  });
  test('con menos de 3 pasos no tiene sentido', () => {
    expect(toOrder({ ...ex, steps: ex.steps.slice(0, 2) }, makeRng(1))).toBeNull();
  });
  test('con más de 6 tampoco: son demasiados para ordenar en el celular', () => {
    const many = (n: number) => ({ ...ex, steps: Array.from({ length: n }, (_, i) => ({ shown: `Paso ${i}`, simpler: 's' })) });
    expect(toOrder(many(6), makeRng(1))).not.toBeNull();
    expect(toOrder(many(7), makeRng(1))).toBeNull();
  });
});

describe('encontrar el error', () => {
  test('muestra el resultado equivocado y hay una sola opción correcta', () => {
    const f = toFindError({ ...ex, mistakes: ex.mistakes.slice(0, 1) }, makeRng(1))!;
    expect(f.prompt).toContain('\\frac{3}{8}');
    expect(f.fields[0].answer).toEqual({ kind: 'choice', id: 'suma-directa' });
    expect(f.fields[0].options).toHaveLength(3);
    expect(f.mode).toBe('elegir');
  });
  test('sin errores típicos no se puede armar', () => {
    expect(toFindError({ ...ex, mistakes: [] }, makeRng(1))).toBeNull();
  });
});

test('lo que se contesta con un dibujo no se convierte: sin el dibujo no se entiende', () => {
  for (const [id, variant] of [['B12', 'recta'], ['B13', 'ubicar']] as const) {
    const g = REGISTRY[id]!.generators.find((x) => x.variant === variant)!;
    for (const d of [1, 2, 3] as const) for (let s = 1; s <= 20; s++) {
      expect(toOrder(g.make(s, d), makeRng(s))).toBeNull();
      expect(toFindError(g.make(s, d), makeRng(s))).toBeNull();
    }
  }
});

test('los dos formatos cumplen el contrato con todo el contenido', () => {
  let made = 0;
  for (const c of Object.values(REGISTRY)) for (const g of c.generators) for (const d of [1, 2, 3] as const) for (let seed = 1; seed <= 150; seed++) {
    const base = g.make(seed, d);
    for (const e of [toOrder(base, makeRng(seed)), toFindError(base, makeRng(seed))]) if (e) { assertExercise(e, 400, c.mistakeNames); made++; }
  }
  expect(made).toBeGreaterThan(500);
}, 60_000);

test('escribir una respuesta como fórmula', () => {
  const show = (answer: Parameters<typeof showAnswer>[0]['answer'], rest = {}) => showAnswer({ label: '', answer, ...rest });
  expect(show({ kind: 'rat', value: rat(-3, 4) })).toBe('$-\\frac{3}{4}$');
  expect(show({ kind: 'ratSet', values: [rat(1), rat(-4)] })).toBe('$1$ y $-4$');
  expect(show({ kind: 'surd', coef: rat(2), rad: 3 })).toBe('$2\\sqrt{3}$');
  expect(show({ kind: 'surd', coef: rat(1, 2), rad: 2 })).toBe('$\\frac{\\sqrt{2}}{2}$');
  expect(show({ kind: 'surd', coef: rat(-1), rad: 1 })).toBe('$-1$');
  expect(show({ kind: 'pi', value: rat(5, 3) })).toBe('$\\frac{5\\pi}{3}$');
  expect(show({ kind: 'pi', value: rat(-1) })).toBe('$-\\pi$');
  expect(show({ kind: 'cx', re: rat(3), im: rat(-2) })).toBe('$3 - 2i$');
  expect(show({ kind: 'cx', re: rat(0), im: rat(-1) })).toBe('$-i$');
  expect(show({ kind: 'cx', re: rat(1, 2), im: rat(3, 2) })).toBe('$\\frac{1}{2} + \\frac{3}{2}i$');
  expect(show({ kind: 'cx', re: rat(5), im: rat(0) })).toBe('$5$');
  expect(show({ kind: 'poly', coefs: [rat(1), rat(-6), rat(9)] })).toBe('$x^{2} - 6x + 9$');
  expect(show({ kind: 'mono', coef: rat(81), exps: { a: 12, b: 1, c: 0 } })).toBe('$81a^{12}b$');
  expect(show({ kind: 'mono', coef: rat(0), exps: { a: 3 } })).toBe('$0$');
  expect(show({ kind: 'ineq', op: '<=', value: rat(2) })).toBe('$x \\le 2$');
  expect(show({ kind: 'point', x: 2, y: -1 })).toBe('$(2, -1)$');
  expect(show({ kind: 'choice', id: 'b' }, { options: [{ id: 'b', text: 'Sí' }] })).toBe('Sí');
});
