import { describe, expect, test } from 'vitest';
import { distancia } from '../../src/content/b13';
import { cuadrante, radianes } from '../../src/content/b14';
import { REGISTRY } from '../../src/content/registry';
import { check } from '../../src/math/answer';
import { rat } from '../../src/math/rational';
import { snap } from '../../src/ui/Plane';
import { contract } from './contract';

contract(REGISTRY.B13!);
contract(REGISTRY.B14!);

const surd = (coef: number, rad: number) => ({ kind: 'surd', coef: rat(coef), rad });

describe('distancias', () => {
  test('de (1, 2) a (4, 6) hay 5, y sumar los lados da 7', () => {
    const ex = distancia([1, 2], [4, 6], 'entre-puntos', 1, 0);
    expect(ex.fields[0].answer).toMatchObject({ kind: 'rat', value: rat(5) });
    expect(ex.mistakes.find((m) => m.id === 'suma-lados')!.given[0]).toMatchObject({ value: rat(7) });
    expect(ex.mistakes.find((m) => m.id === 'sin-raiz')!.given[0]).toMatchObject({ value: rat(25) });
  });
  test('de (−1, 3) al origen hay √10, y de (2, −4) hay 2√5', () => {
    expect(distancia([-1, 3], [0, 0], 'al-origen', 2, 0).fields[0].answer).toEqual(surd(1, 10));
    expect(distancia([2, -4], [0, 0], 'al-origen', 3, 0).fields[0].answer).toEqual(surd(2, 5));
  });
});

describe('ángulos', () => {
  test('60° es π/3, y con el factor al revés da 3π', () => {
    const ex = radianes(60, 'a-radianes', 1, 0);
    expect(ex.fields[0].answer).toMatchObject({ kind: 'pi', value: rat(1, 3) });
    expect(ex.mistakes.find((m) => m.id === 'invierte-factor')!.given[0]).toMatchObject({ value: rat(3) });
  });
  test('coseno 1/2 y seno −√3/2 es 5π/3, y también vale −π/3', () => {
    const ex = cuadrante(300, 'los-dos', 2, 0);
    expect(ex.prompt).toContain(String.raw`\cos \alpha = \frac{1}{2}`);
    expect(ex.prompt).toContain(String.raw`\operatorname{sen} \alpha = -\frac{\sqrt{3}}{2}`);
    const a = ex.fields[0].answer;
    expect(a).toMatchObject({ kind: 'pi', value: rat(5, 3) });
    expect(check(a, { kind: 'pi', value: rat(-1, 3) })).toBe('bien');
    expect(check(a, { kind: 'pi', value: rat(1, 3) })).toBe('mal');
  });
});

describe('tocar el plano', () => {
  const box = { left: 10, top: 20, width: 338, height: 338 };
  test('el centro es el origen, y la y crece para arriba', () => {
    expect(snap(10 + 169, 20 + 169, box)).toEqual({ x: 0, y: 0 });
    expect(snap(10 + 169 + 26 * 3, 20 + 169 + 26 * 2, box)).toEqual({ x: 3, y: -2 });
  });
  test('ajusta al entero más cercano y no se sale de −6 a 6', () => {
    expect(snap(10 + 169 - 26 * 2 + 11, 20 + 169 - 26 * 4 - 11, box)).toEqual({ x: -2, y: 4 });
    expect(snap(0, 2000, box)).toEqual({ x: -6, y: -6 });
  });
  test('da lo mismo si el dibujo se ve más chico', () => {
    expect(snap(10 + (169 + 26 * 5) / 2, 20 + (169 - 26) / 2, { ...box, width: 169, height: 169 })).toEqual({ x: 5, y: 1 });
  });
});
