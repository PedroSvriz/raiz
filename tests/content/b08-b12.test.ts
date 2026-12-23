import { describe, expect, test } from 'vitest';
import { parametro } from '../../src/content/b09';
import { parcial } from '../../src/content/b10';
import { REGISTRY } from '../../src/content/registry';
import { rat } from '../../src/math/rational';
import { contract } from './contract';

contract(REGISTRY.B8!);
contract(REGISTRY.B9!);
contract(REGISTRY.B10!);
contract(REGISTRY.B12!);

test('la forma 1a: (3x + k)/(x + 5) + 1/2 = 4 con x = 1 da k = 18', () => {
  const ex = parametro({ a: 3, c: 5, p: rat(1, 2), r: 4, x: 1 }, 3, 0);
  expect(ex.fields[0].answer).toMatchObject({ value: rat(18) });
});
test('la forma 1b: (x + 1)² + 2(x + 7) = 2x(x + 1) da 5 y −3', () => {
  const ex = parcial({ p: 1, q: 2, r: 7, s: 2, t: 1 }, [5, -3], 3, 0);
  expect(ex.prompt).toContain('(x + 1)^2 + 2(x + 7) = 2x(x + 1)');
  expect(ex.fields[0].answer).toEqual({ kind: 'ratSet', values: [rat(5), rat(-3)] });
});

describe('ecuaciones cuadráticas difíciles', () => {
  const g = REGISTRY.B10!.generators.find((x) => x.variant === 'formula')!;
  const all = Array.from({ length: 2000 }, (_, i) => g.make(i + 1, 3));
  test('cerca de 1 de cada 5 no tiene solución real, y preguntar cuántas hay no delata la respuesta', () => {
    const count = all.filter((e) => e.fields[0].answer.kind === 'choice');
    const none = count.filter((e) => e.fields[0].answer.kind === 'choice' && e.fields[0].answer.id === '0');
    expect(none.length / all.length).toBeGreaterThan(0.15);
    expect(none.length / all.length).toBeLessThan(0.25);
    expect(none.length / count.length).toBeLessThan(0.7);
  });
});

describe('desigualdades', () => {
  const gens = REGISTRY.B12!.generators;
  const each = (variant: string, f: (e: ReturnType<(typeof gens)[number]['make']>) => void) => {
    const g = gens.find((x) => x.variant === variant)!;
    for (const d of [1, 2, 3] as const) for (let s = 1; s <= 300; s++) f(g.make(s, d));
  };
  test('en «simple» el signo nunca se da vuelta, y en «divide-negativo» siempre', () => {
    const op = (e: { prompt: string }) => /<|>|\\le|\\ge/.exec(e.prompt)![0];
    const flips: Record<string, string> = { '<': '>', '>': '<', '\\le': '\\ge', '\\ge': '\\le' };
    const tex: Record<string, string> = { '<': '<', '>': '>', '<=': '\\le', '>=': '\\ge' };
    each('simple', (e) => { const a = e.fields[0].answer; if (a.kind !== 'ineq' || tex[a.op] !== op(e)) throw new Error(e.prompt); });
    each('divide-negativo', (e) => { const a = e.fields[0].answer; if (a.kind !== 'ineq' || tex[a.op] !== flips[op(e)]) throw new Error(e.prompt); });
  });
  test('en «recta» cada opción tiene su dibujo, y no hay dos iguales', () => {
    each('recta', (e) => {
      const figs = e.fields[0].options!.map((o) => o.figure);
      if (figs.some((f) => !f) || new Set(figs).size !== figs.length) throw new Error(e.key);
    });
  });
});
