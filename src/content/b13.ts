import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { rat } from '../math/rational';
import { T, choose, exercise, field, mix, num, par, plus } from './build';
import { splitSquare } from './b04';
import { plane, triangle } from './figures';
import { surdTex } from './show';
import type { Difficulty, Exercise, Field, Generator, SkillContent, Step } from './types';
import { squareFree, val } from './verify';

type P = [number, number];
const at = ([x, y]: P) => T`$(${x}, ${y})$`;
const point = ([x, y]: P): Answer => ({ kind: 'point', x, y });
const SIDES = { derecha: 'Derecha', izquierda: 'Izquierda' };
const across = (n: number) => (n < 0 ? 'izquierda' : 'derecha');
const upward = (n: number) => (n < 0 ? 'abajo' : 'arriba');

const signMistakes = ([x, y]: P) => [
  { id: 'invierte-xy', given: [point([y, x])], message: 'Los números están cambiados de lugar. El primero es para los costados y el segundo para arriba o abajo.' },
  { id: 'signo-coordenada', given: [point([-x, y])], message: 'El segundo número está bien. En el primero, positivo es a la derecha y negativo a la izquierda.' },
  { id: 'signo-coordenada', given: [point([x, -y])], message: 'El primer número está bien. En el segundo, positivo es para arriba y negativo para abajo.' },
];

function ubicar(p: P, d: Difficulty, seed: number): Exercise {
  const [x, y] = p;
  const go = (n: number, word: string) => (n === 0 ? 'no te movés' : `${Math.abs(n)} a la ${word}`);
  return exercise('B13', 'ubicar', d, seed, {
    prompt: T`Tocá en el plano el punto ${at(p)}.`,
    hint: 'Arrancá siempre en el centro. El primer número te lleva a los costados. El segundo, para arriba o para abajo.',
    fields: [field('', point(p))],
    mode: 'tocar',
    steps: [
      { shown: `El primer número es para los costados: ${go(x, across(x))}.`, simpler: 'Positivo es a la derecha, negativo a la izquierda. Si es cero, te quedás en la línea del medio.', uses: 'B1', ...(x === 0 ? {} : { ask: { prompt: T`En ${at(p)}, ¿para qué costado vas primero?`, field: choose('', across(x), SIDES) } }) },
      { shown: `El segundo es para arriba o abajo: ${y === 0 ? 'no te movés' : `${Math.abs(y)} para ${upward(y)}`}. Ahí va el punto.`, simpler: 'Positivo es para arriba, negativo para abajo. Contá los cuadraditos desde donde quedaste.', uses: 'B1', ask: { prompt: T`Tocá el punto ${at(p)}.`, field: field('', point(p)) } },
    ],
    mistakes: signMistakes(p),
  });
}

function mover(from: P, move: P, d: Difficulty, seed: number): Exercise {
  const [[x, y], [dx, dy]] = [from, move];
  const to: P = [x + dx, y + dy];
  return exercise('B13', 'ubicar', d, seed, {
    prompt: T`Estás en ${at(from)}. Andá ${Math.abs(dx)} a la ${across(dx)} y ${Math.abs(dy)} para ${upward(dy)}. Tocá dónde caés.`,
    hint: 'A la derecha suma en el primer número, a la izquierda resta. Para arriba suma en el segundo, para abajo resta.',
    fields: [field('', point(to))],
    mode: 'tocar',
    steps: [
      { shown: T`Los costados cambian el primer número: $${x} ${plus(dx)} = ${to[0]}$`, simpler: 'A la derecha se suma y a la izquierda se resta, como en la recta numérica.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${x} ${plus(dx)}$?`, field: field('', num(to[0])) } },
      { shown: T`Arriba y abajo cambian el segundo: $${y} ${plus(dy)} = ${to[1]}$`, simpler: 'Para arriba se suma y para abajo se resta.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${y} ${plus(dy)}$?`, field: field('', num(to[1])) } },
      { shown: T`Caés en ${at(to)}.`, simpler: 'Primero el de los costados, después el de arriba y abajo.', ask: { prompt: T`Tocá el punto ${at(to)}.`, field: field('', point(to)) } },
    ],
    mistakes: [
      { id: 'sentido', given: [point([x - dx, y + dy])], message: T`Para arriba o abajo, bien. En los costados fuiste para el otro lado.` },
      { id: 'sentido', given: [point([x + dx, y - dy])], message: T`En los costados, bien. Para arriba o abajo fuiste para el otro lado.` },
      { id: 'desde-el-centro', given: [point(move)], message: T`Te moviste desde el centro. Había que arrancar en ${at(from)}.` },
      signMistakes(to)[0],
    ].filter((m) => m.given.every((g) => g.kind === 'point' && Math.abs(g.x) <= 6 && Math.abs(g.y) <= 6)),
  });
}

/** Distancia entre dos puntos. Si el segundo es el centro, no hace falta restar. */
export function distancia(p: P, q: P, variant: 'al-origen' | 'entre-puntos', d: Difficulty, seed: number): Exercise {
  const origin = variant === 'al-origen';
  const [dx, dy] = origin ? p : [q[0] - p[0], q[1] - p[1]];
  const n = dx * dx + dy * dy;
  const [k, m] = splitSquare(n);
  const answer: Answer = m === 1 ? num(k) : { kind: 'surd', coef: rat(k), rad: m };
  const same = (v: number): Answer => (m === 1 ? num(v) : { kind: 'surd', coef: rat(v), rad: 1 });
  const root = (v: number): Answer => { const [a, b] = splitSquare(v); return m === 1 ? num(a) : { kind: 'surd', coef: rat(a), rad: b }; };
  const final: Field = field('Distancia', answer);
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
  const minusSquares = Math.abs(dx * dx - dy * dy);
  // Restar mal las coordenadas: sumarlas.
  const [sx, sy] = [p[0] + q[0], p[1] + q[1]];
  const added = sx * sx + sy * sy;
  const steps: Step[] = [
    origin
      ? { shown: T`Hay un triángulo rectángulo: un lado mide ${ax} y el otro ${ay}.`, simpler: T`Del centro a ${at(p)} vas ${ax} para un costado y ${ay} para arriba o abajo. Las medidas son siempre positivas.`, uses: 'B1', ask: { prompt: T`Del centro a ${at(p)}, ¿cuánto te movés para el costado?`, field: field('', num(ax)) } }
      : { shown: T`Restamos cada coordenada: $${q[0]} - ${par(p[0])} = ${dx}$ y $${q[1]} - ${par(p[1])} = ${dy}$`, simpler: 'La resta dice cuánto hay que moverse de un punto al otro, primero a los costados y después para arriba o abajo.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${q[1]} - ${par(p[1])}$?`, field: field('', num(dy)) } },
    { shown: T`Pitágoras: $d^2 = ${par(dx)}^2 + ${par(dy)}^2 = ${dx * dx} + ${dy * dy} = ${n}$`, simpler: 'En un triángulo rectángulo, el lado largo al cuadrado es la suma de los otros dos al cuadrado.', uses: 'B3', ask: { prompt: T`¿Cuánto da $${par(dx)}^2 + ${par(dy)}^2$?`, field: field('', num(n)) } },
    { shown: T`Falta la raíz: $d = \sqrt{${n}}${m === 1 || k > 1 ? T` = ${surdTex(rat(k), m)}` : ''}$`, simpler: k > 1 && m > 1 ? T`$${n} = ${k * k} \cdot ${m}$, y la raíz de ${k * k} es ${k}: sale afuera.` : m === 1 ? T`¿Qué número por sí mismo da ${n}? $${k} \cdot ${k} = ${n}$` : T`Tenemos $d^2$ y queremos $d$. Esta raíz no da justa y no se puede simplificar: queda así.`, uses: 'B4', ask: { prompt: T`Si $d^2 = ${n}$, ¿cuánto vale $d$?`, field: final } },
  ];
  return exercise('B13', variant, d, seed, {
    prompt: origin ? T`¿Qué distancia hay del centro $(0, 0)$ al punto ${at(p)}?` : T`¿Qué distancia hay entre ${at(p)} y ${at(q)}?`,
    hint: origin ? 'Dibujá el camino: primero al costado, después para arriba o abajo. La distancia es el lado largo de ese triángulo.' : 'Restá las coordenadas para saber los dos lados del triángulo. Después, Pitágoras.',
    fields: [final],
    at: [{ d: Math.sqrt(n) }],
    ...(d === 1 ? { figure: triangle(origin ? ax : '?', origin ? ay : '?', 'd') } : {}),
    steps,
    mistakes: [
      { id: 'suma-lados', given: [same(ax + ay)], message: T`Sumaste los lados: eso es ir por las cuadras. La distancia va derecho, en diagonal, y es más corta.` },
      { id: 'sin-raiz', given: [same(n)], message: T`Llegaste a $d^2 = ${n}$. Falta hacer la raíz.` },
      !origin && added > 0 && { id: 'suma-coordenadas', given: [root(added)], message: 'Parece que sumaste las coordenadas. Para saber cuánto hay de un punto al otro, se restan.' },
      (dx < 0 || dy < 0) && minusSquares > 0 && { id: 'cuadrado-negativo', given: [root(minusSquares)], message: 'Un número negativo al cuadrado da positivo. Los dos cuadrados se suman.' },
    ],
  });
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const pointsIn = (s: string): P[] => [...s.matchAll(/\((-?\d+), (-?\d+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const verifyDistance = (ex: Exercise) => {
  const [p, q] = pointsIn(ex.prompt);
  const a = ex.fields[0].answer;
  const v = a.kind === 'rat' ? val(a.value) : a.kind === 'surd' && squareFree(a.rad) ? val(a.coef) * Math.sqrt(a.rad) : NaN;
  return near(v, Math.hypot(p[0] - q[0], p[1] - q[1]));
};
const TRIPLES: P[] = [[3, 4], [4, 3], [6, 8], [8, 6], [5, 12], [12, 5], [9, 12], [8, 15], [15, 8], [12, 9]];
const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));

const generators: Generator[] = [
  {
    variant: 'ubicar',
    verify: (ex) => {
      const a = ex.fields[0].answer;
      const [p] = pointsIn(ex.prompt);
      if (a.kind !== 'point' || Math.abs(a.x) > 6 || Math.abs(a.y) > 6) return false;
      const side = /Andá (\d+) a la (\w+) y (\d+) para (\w+)/.exec(ex.prompt);
      if (!side) return a.x === p[0] && a.y === p[1];
      return a.x === p[0] + (side[2] === 'derecha' ? 1 : -1) * Number(side[1]) && a.y === p[1] + (side[4] === 'arriba' ? 1 : -1) * Number(side[3]);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B13', 'ubicar', d));
      const s = () => r.pick([-1, 1]);
      if (d === 3) for (;;) {
        if (r.chance(0.3)) { const n = s() * r.int(1, 6); return ubicar(r.chance(0.5) ? [0, n] : [n, 0], d, seed); }
        const [from, move]: [P, P] = [[r.int(-5, 5), r.int(-5, 5)], [s() * r.int(1, 7), s() * r.int(1, 7)]];
        const to = [from[0] + move[0], from[1] + move[1]];
        if (to.every((n) => Math.abs(n) <= 6) && to[0] !== to[1]) return mover(from, move, d, seed);
      }
      for (;;) {
        const p: P = d === 1 ? [r.int(1, 6), r.int(1, 6)] : [s() * r.int(1, 6), s() * r.int(1, 6)];
        if (p[0] !== p[1] && (d === 1 || p[0] < 0 || p[1] < 0)) return ubicar(p, d, seed);
      }
    },
  },
  {
    variant: 'al-origen', verify: verifyDistance,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B13', 'al-origen', d));
      const s = () => r.pick([-1, 1]);
      if (d === 1) return distancia(r.pick(TRIPLES), [0, 0], 'al-origen', d, seed);
      for (;;) {
        const p: P = [s() * r.int(1, 9), s() * r.int(1, 9)];
        const n = p[0] ** 2 + p[1] ** 2;
        if (!isSquare(n) && squareFree(n) === (d === 2)) return distancia(p, [0, 0], 'al-origen', d, seed);
      }
    },
  },
  {
    variant: 'entre-puntos', verify: verifyDistance,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B13', 'entre-puntos', d));
      const s = () => r.pick([-1, 1]);
      for (;;) {
        const [dx, dy] = d === 1 ? r.pick(TRIPLES.slice(0, 4)) : [s() * r.int(1, 8), s() * r.int(1, 8)];
        const p: P = d === 1 ? [r.int(1, 5), r.int(1, 5)] : [s() * r.int(1, 7), s() * r.int(1, 7)];
        const n = dx * dx + dy * dy;
        if (d === 1 || (!isSquare(n) && squareFree(n) === (d === 2))) return distancia(p, [p[0] + dx, p[1] + dy], 'entre-puntos', d, seed);
      }
    },
  },
];

export const B13: SkillContent = {
  id: 'B13',
  cards: [
    { body: T`**Un punto son dos números.** En $(4, -3)$, el primero te lleva 4 a la derecha y el segundo 3 para abajo. Siempre desde el centro.`, figure: plane([{ x: 4, y: -3, label: '(4, –3)' }], true) },
    { body: T`**La distancia va derecho.** Forma un triángulo rectángulo, y ahí vale Pitágoras: $d^2 = 3^2 + 4^2 = 25$. Entonces $d = 5$.`, figure: triangle(4, 3, '5'), at: [{ d: 5 }] },
    { body: T`**Entre dos puntos, primero restá.** De $(1, 2)$ a $(5, 5)$ hay $5 - 1 = 4$ para el costado y $5 - 2 = 3$ para arriba. Después, Pitágoras.` },
  ],
  worked: [distancia([6, -8], [0, 0], 'al-origen', 1, 0), distancia([1, -2], [5, 6], 'entre-puntos', 3, 0)],
  generators,
  mistakeNames: {
    'invierte-xy': 'Cambiar de lugar los dos números del punto',
    'signo-coordenada': 'Ir para el lado contrario por el signo',
    'sentido': 'Moverse para el otro lado',
    'desde-el-centro': 'Arrancar desde el centro y no desde el punto',
    'suma-lados': 'Sumar los lados en vez de usar Pitágoras',
    'sin-raiz': 'Olvidarse de la raíz al final',
    'suma-coordenadas': 'Sumar las coordenadas en vez de restarlas',
    'cuadrado-negativo': 'Creer que un negativo al cuadrado da negativo',
  },
};
