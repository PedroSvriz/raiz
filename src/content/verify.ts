import type { Answer } from '../math/answer';
import { type Rat } from '../math/rational';
import { type Vars, evalTex, formulas, near } from '../math/texeval';
import type { Exercise } from './types';

/**
 * Comprobaciones por un camino distinto al del generador:
 * leen la cuenta tal como se muestra y prueban la respuesta con decimales.
 */
export const val = (r: Rat) => r.n / r.d;
const first = (ex: Exercise) => formulas(ex.prompt)[0];

/** La cuenta del enunciado da la respuesta (número o raíz). */
export function sameValue(ex: Exercise): boolean {
  const a = ex.fields[0].answer;
  const v = evalTex(first(ex));
  if (a.kind === 'rat') return near(v, val(a.value));
  return a.kind === 'surd' && near(v, val(a.coef) * Math.sqrt(a.rad)) && squareFree(a.rad);
}
export const squareFree = (n: number): boolean => {
  for (let k = 2; k * k <= n; k++) if (n % (k * k) === 0) return false;
  return true;
};

export const polyAt = (coefs: Rat[], x: number) => coefs.reduce((acc, c) => acc * x + val(c), 0);
const POINTS = [-2, -0.5, 1.5, 3, 7];

/** La expresión del enunciado vale lo mismo que el polinomio, en varios puntos. */
export function samePoly(ex: Exercise): boolean {
  const a = ex.fields[0].answer;
  return a.kind === 'poly' && POINTS.every((x) => near(evalTex(first(ex), { x }), polyAt(a.coefs, x)));
}

export const monoAt = (a: Extract<Answer, { kind: 'mono' }>, v: Record<string, number>) =>
  Object.entries(a.exps).reduce((acc, [l, e]) => acc * v[l] ** e, val(a.coef));

/** La expresión con letras vale lo mismo que el monomio, para varios valores. */
export function sameMono(ex: Exercise): boolean {
  const a = ex.fields[0].answer;
  return a.kind === 'mono' && [{ a: 2, b: 3, x: 1.5, y: 2.5 }, { a: 1.3, b: 0.7, x: 0.6, y: 1.9 }].every((v) => near(evalTex(first(ex), v), monoAt(a, v)));
}

const gap = (equation: string, v: Vars) => {
  const [l, r] = equation.split('=');
  return evalTex(l, v) - evalTex(r, v);
};
const isZero = (n: number) => Math.abs(n) < 1e-7;

/** La solución cumple la ecuación, y otros valores no. */
export function solvesLinear(ex: Exercise, at: Vars = {}, letter = 'x'): boolean {
  const a = ex.fields[0].answer;
  if (a.kind !== 'rat') return false;
  const x = val(a.value);
  return isZero(gap(first(ex), { ...at, [letter]: x })) && [x + 1, x - 2.5].every((o) => !isZero(gap(first(ex), { ...at, [letter]: o })));
}

/** Soluciones reales de una cuadrática, con los coeficientes deducidos de tres puntos. */
export function realRoots(equation: string): number[] {
  const f = (x: number) => gap(equation, { x });
  const c = f(0);
  const a = (f(1) + f(-1)) / 2 - c;
  const b = (f(1) - f(-1)) / 2;
  if (isZero(a)) throw new Error('no es cuadrática');
  const d = b * b - 4 * a * c;
  if (isZero(d)) return [-b / (2 * a)];
  return d < 0 ? [] : [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)];
}
export function solvesQuadratic(ex: Exercise): boolean {
  const a = ex.fields[0].answer;
  if (a.kind !== 'ratSet') return false;
  const sort = (xs: number[]) => [...xs].sort((p, q) => p - q);
  const [mine, real] = [sort(a.values.map(val)), sort(realRoots(first(ex)))];
  return mine.length === real.length && mine.every((x, i) => Math.abs(x - real[i]) < 1e-7);
}
