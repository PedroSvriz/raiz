/** Regiones del plano complejo: cómo se escriben, qué puntos tienen adentro y cómo se dibujan. */
import type { Op } from '../math/answer';
import { T } from './build';
import { zTex } from './complejos';
import { opTex } from './show';

export type Cond =
  /** Distancia a un centro. */
  | { kind: 'disco'; op: Op; x: number; y: number; r: number }
  | { kind: 're' | 'im'; op: Op; v: number };
type P = readonly [x: number, y: number];

/** |z - 1 + 3i|: lo que se resta es el centro. */
export function distTex(x: number, y: number): string {
  if (x === 0 && y === 0) return '|z|';
  const minus = zTex(-x, -y);
  return `|z ${minus.startsWith('-') ? `- ${minus.slice(1)}` : `+ ${minus}`}|`;
}
export const condTex = (c: Cond): string =>
  c.kind === 'disco' ? `${distTex(c.x, c.y)} ${opTex[c.op]} ${c.r}` : T`\operatorname{${c.kind === 're' ? 'Re' : 'Im'}}(z) ${opTex[c.op]} ${c.v}`;

const holdsOp = (a: number, op: Op, b: number) => {
  if (Math.abs(a - b) < 1e-9) return op === '<=' || op === '>=';
  return op === '<' || op === '<=' ? a < b : a > b;
};
export const inside = (conds: Cond[], [x, y]: P): boolean =>
  conds.every((c) => (c.kind === 'disco' ? holdsOp(Math.hypot(x - c.x, y - c.y), c.op, c.r) : holdsOp(c.kind === 're' ? x : y, c.op, c.v)));

export const closed = (op: Op) => op === '<=' || op === '>=';
export const less = (op: Op) => op === '<' || op === '<=';

const [SIZE, UNIT, EDGE] = [180, 16, 5];
const X = (x: number) => Math.round((SIZE / 2 + x * UNIT) * 10) / 10;
const Y = (y: number) => Math.round((SIZE / 2 - y * UNIT) * 10) / 10;

/** Deja del polígono lo que está del lado pedido de una línea. */
function clip(points: P[], c: Cond & { kind: 're' | 'im' }): P[] {
  const at = (p: P) => (c.kind === 're' ? p[0] : p[1]) - c.v;
  const keep = (p: P) => (less(c.op) ? at(p) <= 0 : at(p) >= 0);
  return points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    const t = at(p) / (at(p) - at(q));
    const cut: P[] = keep(p) === keep(q) ? [] : [[p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]];
    return keep(p) ? [p, ...cut] : cut;
  });
}
const ring = (c: Cond & { kind: 'disco' }): P[] =>
  Array.from({ length: 90 }, (_, i) => [c.x + c.r * Math.cos((i * Math.PI) / 45), c.y + c.r * Math.sin((i * Math.PI) / 45)]);
const path = (ps: P[]) => (ps.length ? `M ${ps.map(([x, y]) => `${X(x)} ${Y(y)}`).join(' L ')} Z` : '');

/** El plano de −5 a 5 con la región pintada. Borde lleno: incluido. Borde cortado: no. */
export function region(conds: Cond[]): string {
  const disks = conds.filter((c) => c.kind === 'disco');
  const lines = conds.filter((c) => c.kind !== 'disco');
  const cut = (ps: P[]) => lines.reduce(clip, ps);
  const outer = disks.find((c) => less(c.op));
  const hole = disks.find((c) => !less(c.op));
  const all: P[] = [[-EDGE, -EDGE], [EDGE, -EDGE], [EDGE, EDGE], [-EDGE, EDGE]];
  const zone = path(cut(outer ? ring(outer) : all)) + (hole ? ` ${path(cut(ring(hole)))}` : '');
  const border = (c: Cond) => `class="borde ${closed(c.op) ? '' : 'punteado'}"`;
  const borders = conds.map((c) => {
    if (c.kind === 'disco') return `<circle cx="${X(c.x)}" cy="${Y(c.y)}" r="${c.r * UNIT}" ${border(c)}/>`;
    return c.kind === 're' ? `<path d="M ${X(c.v)} ${Y(EDGE)} V ${Y(-EDGE)}" ${border(c)}/>` : `<path d="M ${X(-EDGE)} ${Y(c.v)} H ${X(EDGE)}" ${border(c)}/>`;
  }).join('');
  const label = (x: number, y: number, s: string, cls = 'marca') => `<text x="${x}" y="${y}" text-anchor="middle" class="${cls}">${s}</text>`;
  const marks = [-4, -2, 2, 4].map((n) => {
    const s = n < 0 ? `–${-n}` : String(n);
    return `<path d="M ${X(n)} ${Y(0) - 3} v 6 M ${X(0) - 3} ${Y(n)} h 6" class="ejes"/>${label(X(n), Y(0) + 16, s)}${label(X(0) - 12, Y(n) + 5, s)}`;
  }).join('');
  return `<svg viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="Plano con una región pintada" xmlns="http://www.w3.org/2000/svg">`
    + `<path class="zona" fill-rule="evenodd" d="${zone}"/><path d="M ${X(0)} 4 V ${SIZE - 4} M 4 ${Y(0)} H ${SIZE - 4}" class="ejes"/>${borders}${marks}</svg>`;
}
