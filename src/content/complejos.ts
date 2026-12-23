/** Piezas que comparten los temas de números complejos. */
import type { Answer } from '../math/answer';
import { type Rat, rat } from '../math/rational';
import { type Cx, evalCx, formulas, nearCx } from '../math/texeval';
import { splitSquare } from './b04';
import { refOf } from './b14';
import { T, num } from './build';
import { cxTex, piTex, surdTex } from './show';
import type { Exercise, Mistake } from './types';
import { val } from './verify';

const toRat = (x: Rat | number) => (typeof x === 'number' ? rat(x) : x);
export const cx = (re: Rat | number, im: Rat | number): Answer => ({ kind: 'cx', re: toRat(re), im: toRat(im) });
export const zTex = (re: Rat | number, im: Rat | number): string => cxTex(toRat(re), toRat(im));
/** El mismo número con la parte imaginaria adelante: 2i + 3. */
export const swapTex = (re: number, im: number): string => (re === 0 || im === 0 ? zTex(re, im) : `${zTex(0, im)} ${re < 0 ? '-' : '+'} ${Math.abs(re)}`);
/** Un término con i que sigue a otro: «- 2i». */
export const plusI = (n: number, letter = 'i'): string => `${n < 0 ? '-' : '+'} ${Math.abs(n) === 1 ? '' : Math.abs(n)}${letter}`;
export const AXES: [string, string] = ['Re', 'Im'];

/** Un argumento, en veces π. Vale cualquiera que sea el mismo ángulo. */
export const arg = (value: Rat): Answer => ({ kind: 'pi', value, mod2: true });
/** El mismo ángulo, entre 0 y 2π. */
export const turn = (r: Rat): Rat => rat(((r.n % (2 * r.d)) + 2 * r.d) % (2 * r.d), r.d);

/** Un entero con raíz: [2, 3] es 2√3, y [5, 1] es 5. */
export type Surd = readonly [coef: number, rad: number];
export const sTex = ([c, r]: Surd): string => surdTex(rat(c), c === 0 ? 1 : r);
export const sVal = ([c, r]: Surd): number => c * Math.sqrt(r);
export const sSquare = ([c, r]: Surd): number => c * c * r;
export const rootOf = (n: number): Surd => splitSquare(n);
/** Listo para elevar: entre paréntesis si es negativo o tiene raíz. */
export const sPar = (s: Surd): string => (s[0] < 0 || s[1] > 1 ? T`\left(${sTex(s)}\right)` : sTex(s));

/** a + bi, con raíces. */
export function surdZ(re: Surd, im: Surd): string {
  if (im[0] === 0) return sTex(re);
  const abs = Math.abs(im[0]);
  const part = im[1] === 1 ? `${abs === 1 ? '' : abs}i` : T`${sTex([abs, im[1]])}\,i`;
  if (re[0] === 0) return `${im[0] < 0 ? '-' : ''}${part}`;
  return `${sTex(re)} ${im[0] < 0 ? '-' : '+'} ${part}`;
}

/** Un entero si da justo; si no, con raíz. */
export const size = (s: Surd): Answer => (s[1] === 1 ? num(s[0]) : { kind: 'surd', coef: rat(s[0]), rad: s[1] });
/** Un valor equivocado para el mismo tipo de casillero que el correcto; null si ahí no se puede escribir. */
export function sizeLike(right: Surd, s: Surd): Answer | null {
  if (right[1] === 1) return s[1] === 1 || s[0] === 0 ? num(s[0]) : null;
  return { kind: 'surd', coef: rat(s[0]), rad: s[1] };
}
/** Un error típico, si se puede escribir. */
export const wrong = (id: string, given: (Answer | null)[], message: string): Mistake | null =>
  (given.every((g) => g !== null) ? { id, given: given as Answer[], message } : null);

export interface Polar { re: Surd; im: Surd; mod: Surd; deg: number }
/** El número de ángulo `deg` que se escribe con raíces simples. `k` lo agranda. */
export function notable(deg: number, k: number): Polar {
  const [c, s, mod] = ({
    0: [[k, 1], [0, 1], [k, 1]], 30: [[k, 3], [k, 1], [2 * k, 1]], 45: [[k, 1], [k, 1], [k, 2]], 60: [[k, 1], [k, 3], [2 * k, 1]], 90: [[0, 1], [k, 1], [k, 1]],
  } as Record<number, [Surd, Surd, Surd]>)[refOf(deg)];
  const [left, down] = [deg > 90 && deg < 270, deg > 180];
  const flip = ([n, r]: Surd, on: boolean): Surd => [on && n !== 0 ? -n : n, r];
  return { re: flip(c, left), im: flip(s, down), mod, deg };
}
export const value = (z: Polar): Cx => [sVal(z.re), sVal(z.im)];
export const zOf = (z: Polar): string => surdZ(z.re, z.im);
export const angleOf = (z: Polar): Rat => rat(z.deg, 180);

const oneLess = (t: string) => (t === '1' ? '' : t);
/** 2e^{π/3 i} */
export const expTex = (mod: Surd, a: Rat): string => (a.n === 0 ? sTex(mod) : T`${oneLess(sTex(mod))}e^{${piTex(a)}${a.d === 1 ? ' ' : ''}i}`);
/** 2(cos π/3 + i sen π/3) */
export const trigTex = (mod: Surd, a: Rat): string => T`${oneLess(sTex(mod))}\left(\cos ${piTex(a)} + i \operatorname{sen} ${piTex(a)}\right)`;
/** El valor de un número dado por módulo y argumento. */
export const polar = (mod: number, a: Rat): Cx => [mod * Math.cos(val(a) * Math.PI), mod * Math.sin(val(a) * Math.PI)];

/** Lo que vale una respuesta de módulo. */
export const sizeVal = (a: Answer): number => (a.kind === 'rat' ? val(a.value) : a.kind === 'surd' ? val(a.coef) * Math.sqrt(a.rad) : NaN);
export const argVal = (a: Answer): Rat => (a.kind === 'pi' ? a.value : rat(0));
export const cxVal = (a: Answer): Cx => (a.kind === 'cx' ? [val(a.re), val(a.im)] : [NaN, NaN]);
/** La cuenta número `n` del enunciado da el complejo contestado. */
export const sameCx = (ex: Exercise, n = 0): boolean => nearCx(evalCx(formulas(ex.prompt)[n].split('=').at(-1)!), cxVal(ex.fields[0].answer));
/** Lo que vale una letra según el enunciado: «z = 3 + 2i». */
export function given(ex: Exercise, letter: string): Cx {
  const f = formulas(ex.prompt).find((x) => x.startsWith(`${letter} = `))!;
  return evalCx(f.slice(letter.length + 3));
}
