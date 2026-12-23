import { type Rat, eq, rat, toTex } from '../math/rational';
import { T, polyTex } from './build';
import type { Field, Rich } from './types';

export const opTex = { '<': '<', '<=': T`\le`, '>': '>', '>=': T`\ge` } as const;

/** Un factor multiplicado por una fracción: 5π/3, √2/2, -π. */
export function timesTex(coef: Rat, factor: string): string {
  if (coef.n === 0) return '0';
  const abs = Math.abs(coef.n);
  const top = `${abs === 1 ? '' : abs}${factor}`;
  return `${coef.n < 0 ? '-' : ''}${coef.d === 1 ? top : T`\frac{${top}}{${coef.d}}`}`;
}
export const surdTex = (coef: Rat, rad: number): string => (rad === 1 || rad === 0 ? toTex(rad ? coef : rat(0)) : timesTex(coef, T`\sqrt{${rad}}`));
export const piTex = (v: Rat): string => timesTex(v, T`\pi`);

export function monoTex(coef: Rat, exps: Record<string, number>): string {
  const letters = Object.entries(exps).filter(([, e]) => e !== 0).map(([l, e]) => (e === 1 ? l : `${l}^{${e}}`)).join('');
  if (!letters || coef.n === 0) return toTex(coef);
  if (eq(coef, rat(1))) return letters;
  return eq(coef, rat(-1)) ? `-${letters}` : `${toTex(coef)}${letters}`;
}

/** a + bi, sin ceros ni unos de más. */
export function cxTex(re: Rat, im: Rat): string {
  if (im.n === 0) return toTex(re);
  const size = rat(Math.abs(im.n), im.d);
  const part = `${eq(size, rat(1)) ? '' : toTex(size)}i`;
  if (re.n === 0) return `${im.n < 0 ? '-' : ''}${part}`;
  return `${toTex(re)} ${im.n < 0 ? '-' : '+'} ${part}`;
}

/** La respuesta de un casillero, lista para mostrar. */
export function showAnswer(f: Field): Rich {
  const a = f.answer;
  switch (a.kind) {
    case 'rat': return `$${toTex(a.value)}$`;
    case 'ratSet': return a.values.map((v) => `$${toTex(v)}$`).join(' y ');
    case 'surd': return `$${surdTex(a.coef, a.rad)}$`;
    case 'pi': return `$${piTex(a.value)}$`;
    case 'cx': return `$${cxTex(a.re, a.im)}$`;
    case 'poly': return `$${polyTex(a.coefs)}$`;
    case 'mono': return `$${monoTex(a.coef, a.exps)}$`;
    case 'ineq': return `$x ${opTex[a.op]} ${toTex(a.value)}$`;
    case 'point': return `$(${a.x}, ${a.y})$`;
    case 'choice': return f.options?.find((o) => o.id === a.id)?.text ?? '';
    case 'order': return a.ids.map((id) => f.options?.find((o) => o.id === id)?.text ?? '').join(' ');
  }
}
