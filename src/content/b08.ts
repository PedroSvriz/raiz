import { makeRng } from '../engine/rng';
import { type Rat, rat, toTex } from '../math/rational';
import { T, exercise, field, mix, num, par, polyTex } from './build';
import type { Difficulty, Exercise, Generator, Mistake, SkillContent, Step } from './types';
import { solvesLinear, val } from './verify';

const line = (a: number, b: number) => polyTex([a, b]);
/** Solución de ax + b = cx + d, o null si no tiene una sola. */
export const solve = (a: number, b: number, c: number, d: number): Rat | null => (a === c ? null : rat(d - b, a - c));
const mistake = (id: string, x: Rat | null, message: string): Mistake | null => x && { id, given: [num(x)], message };

const PASA = 'Al pasar un número al otro lado se hace la cuenta contraria: si suma, pasa restando, y si resta, pasa sumando.';
const DIVIDE = T`El número que está pegado a la $x$ está multiplicando. Para sacarlo hay que dividir, no restar.`;

/** De ax + b = cx + d hasta x, con los pasos que hagan falta. */
export function linearSteps(a: number, b: number, c: number, d: number, uses: Step['uses'] = 'B1'): Step[] {
  const steps: Step[] = [];
  const [k, v] = [a - c, d - b];
  const x = rat(v, k);
  if (c !== 0) steps.push({
    shown: T`Las $x$ de un solo lado. ${c > 0 ? T`Restamos $${line(c, 0)}$` : T`Sumamos $${line(-c, 0)}$`} en los dos: $${line(k, b)} = ${d}$`,
    simpler: 'La ecuación es una balanza: si sacás lo mismo de los dos platos, sigue equilibrada.',
    uses: 'B5',
    ask: { prompt: T`¿Cuántas $x$ quedan? $${a} - ${par(c)}$`, field: field('', num(k)) },
  });
  if (b !== 0) steps.push({
    shown: T`${b > 0 ? `Restamos ${b}` : `Sumamos ${-b}`} en los dos lados: $${line(k, 0)} = ${v}$`,
    simpler: T`Queremos dejar sola a la $x$. ${b > 0 ? `Para que se vaya un ${b} que suma, lo restamos.` : `Para que se vaya un ${-b} que resta, lo sumamos.`}`,
    uses,
    ask: { prompt: T`¿Cuánto da $${d} ${b > 0 ? '-' : '+'} ${Math.abs(b)}$?`, field: field('', num(v)) },
  });
  if (k !== 1) steps.push({
    shown: T`Dividimos los dos lados por $${k}$: $x = ${toTex(x)}$`,
    simpler: T`$${line(k, 0)}$ es $${k}$ multiplicado por $x$. Lo contrario de multiplicar es dividir.`,
    uses: 'B2',
    ask: { prompt: T`¿Cuánto da $${v} \div ${par(k)}$?`, field: field('', num(x)) },
  });
  if (steps.length < 2) steps.push({ shown: T`Probamos: con $x = ${toTex(x)}$ los dos lados dan $${toTex(rat(a * x.n + b * x.d, x.d))}$. Está bien.`, simpler: T`Poné el resultado en lugar de la $x$ y fijate que los dos lados den lo mismo.` });
  return steps;
}

function simple(a: number, b: number, c: number, d: Difficulty, seed: number): Exercise {
  const x = solve(a, b, 0, c)!;
  return exercise('B8', 'simple', d, seed, {
    prompt: T`Resolvé: $${line(a, b)} = ${c}$`,
    hint: T`Primero sacá el número que está suelto del lado de la $x$. Después el que la multiplica.`,
    fields: [field(T`$x$ vale`, num(x))],
    at: [{ x: val(x) }],
    steps: linearSteps(a, b, 0, c),
    mistakes: [
      mistake('pasa-sin-cambiar', rat(c + b, a), PASA),
      mistake('divide-restando', rat(c - b - a), DIVIDE),
      mistake('division-al-reves', c === b ? null : rat(a, c - b), T`Dividiste al revés: va el de la derecha dividido por el que acompaña a la $x$.`),
      mistake('signo-final', rat(-x.n, x.d), 'El número está bien. Revisá el signo en la última división.'),
    ],
  });
}

function dosLados(a: number, b: number, c: number, e: number, d: Difficulty, seed: number): Exercise {
  const x = solve(a, b, c, e)!;
  return exercise('B8', 'dos-lados', d, seed, {
    prompt: T`Resolvé: $${line(a, b)} = ${line(c, e)}$`,
    hint: T`Juntá las $x$ de un lado y los números sueltos del otro.`,
    fields: [field(T`$x$ vale`, num(x))],
    at: [{ x: val(x) }],
    steps: linearSteps(a, b, c, e),
    mistakes: [
      mistake('pasa-sin-cambiar', solve(a, b, -c, e), T`El término con $x$ cambió de lado sin cambiar de signo. ${PASA}`),
      mistake('pasa-sin-cambiar', solve(a, -b, c, e), PASA),
      mistake('divide-restando', rat(e - b - (a - c)), DIVIDE),
    ],
  });
}

/** a(x + b) - m(x + n) = cx + e */
function conParentesis(p: { a: number; b: number; m: number; n: number; c: number; e: number }, d: Difficulty, seed: number): Exercise {
  const { a, b, m, n, c, e } = p;
  const [A, B] = [a - m, a * b - m * n];
  const x = solve(A, B, c, e)!;
  const second = m === 0 ? '' : ` - ${m === 1 ? '' : m}(${line(1, n)})`;
  const left = `${a}(${line(1, b)})${second}`;
  return exercise('B8', 'con-parentesis', d, seed, {
    prompt: T`Resolvé: $${left} = ${line(c, e)}$`,
    hint: m === 0 ? 'Primero sacá el paréntesis: el de afuera multiplica a los dos de adentro.' : 'Primero sacá los paréntesis, con cuidado: el menos le cambia el signo a todo lo de adentro.',
    fields: [field(T`$x$ vale`, num(x))],
    at: [{ x: val(x) }],
    steps: [
      {
        shown: T`Sacamos ${m === 0 ? 'el paréntesis' : 'los paréntesis y juntamos'}: $${line(A, B)} = ${line(c, e)}$`,
        simpler: m === 0 ? T`$${a} \cdot x$ y también $${a} \cdot ${par(b)}$. El de afuera multiplica a los dos.` : T`$${a}(${line(1, b)}) = ${line(a, a * b)}$ y $-${m === 1 ? '' : m}(${line(1, n)}) = ${line(-m, -m * n)}$. Después juntamos.`,
        uses: 'B5',
        ask: { prompt: m === 0 ? T`¿Cuánto da $${a} \cdot ${par(b)}$?` : T`Los números sueltos: ¿cuánto da $${a * b} - ${par(m * n)}$?`, field: field('', num(B)) },
      },
      ...linearSteps(A, B, c, e),
    ],
    mistakes: [
      mistake('solo-primero', solve(A, b - n * (m === 0 ? 0 : m), c, e), T`Al distribuir, el ${a} multiplicó solo a la $x$. También multiplica al $${b}$.`),
      m !== 0 && mistake('signo-parentesis', solve(A, a * b + m * n, c, e), 'El menos de adelante le cambia el signo a todo el paréntesis, también al segundo.'),
      mistake('pasa-sin-cambiar', solve(A, -B, c, e), PASA),
      mistake('divide-restando', rat(e - B - (A - c)), DIVIDE),
    ],
  });
}

const small = (x: Rat | null, whole: boolean): x is Rat => x !== null && Math.abs(x.n) <= 24 && (whole ? x.d === 1 : x.d <= 9);

const generators: Generator[] = [
  {
    variant: 'simple', verify: (ex) => solvesLinear(ex),
    make(seed, d) {
      const r = makeRng(mix(seed, 'B8', 'simple', d));
      for (;;) {
        const a = d === 1 ? r.int(2, 9) : r.pick([-1, 1]) * r.int(2, 9);
        const b = (d === 1 ? 1 : r.pick([-1, 1])) * r.int(1, 15);
        const c = d === 3 ? r.int(-20, 20) : a * r.int(d === 1 ? 1 : -9, 9) + b;
        const x = solve(a, b, 0, c);
        if (c !== b && small(x, d !== 3) && (d !== 3 || x.d > 1)) return simple(a, b, c, d, seed);
      }
    },
  },
  {
    variant: 'dos-lados', verify: (ex) => solvesLinear(ex),
    make(seed, d) {
      const r = makeRng(mix(seed, 'B8', 'dos-lados', d));
      for (;;) {
        const s = () => (d === 1 ? 1 : r.pick([-1, 1]));
        const [a, c] = [s() * r.int(2, 9), s() * r.int(1, 7)];
        const [b, e] = [s() * r.int(1, 12), s() * r.int(1, 24)];
        const x = solve(a, b, c, e);
        if ((d !== 1 || a > c) && b !== e && small(x, d !== 3)) return dosLados(a, b, c, e, d, seed);
      }
    },
  },
  {
    variant: 'con-parentesis', verify: (ex) => solvesLinear(ex),
    make(seed, d) {
      const r = makeRng(mix(seed, 'B8', 'parentesis', d));
      for (;;) {
        const s = () => r.pick([-1, 1]);
        const p = { a: r.int(2, 6), b: s() * r.int(1, 8), m: d === 3 ? r.int(1, 4) : 0, n: d === 3 ? s() * r.int(1, 6) : 0, c: d === 2 ? s() * r.int(1, 5) : 0, e: s() * r.int(1, 30) };
        const [A, B] = [p.a - p.m, p.a * p.b - p.m * p.n];
        const x = solve(A, B, p.c, p.e);
        if (A !== 0 && B !== 0 && B !== p.e && small(x, d === 1)) return conParentesis(p, d, seed);
      }
    },
  },
];

export const B8: SkillContent = {
  id: 'B8',
  cards: [
    { body: T`**Una ecuación es una balanza.** Lo que hacés de un lado lo hacés del otro, y sigue equilibrada. La meta es dejar sola a la $x$.` },
    { body: T`**Se desarma al revés.** En $3x + 5 = 17$, la $x$ se multiplicó por 3 y después se sumó 5. Primero restás 5: $3x = 12$. Después dividís por 3: $x = 4$.`, at: [{ x: 4 }] },
    { body: T`**Siempre podés controlar.** Poné tu resultado en la ecuación: $3 \cdot 4 + 5 = 17$. Si los dos lados dan igual, está bien. En el parcial esto te salva.` },
  ],
  worked: [simple(4, -3, 21, 1, 0), dosLados(5, 2, 2, 17, 2, 0)],
  generators,
  mistakeNames: {
    'pasa-sin-cambiar': 'Pasar de lado sin hacer la cuenta contraria',
    'divide-restando': 'Restar el número que multiplica a la x',
    'division-al-reves': 'Hacer la división al revés',
    'signo-final': 'Equivocar el signo en la última división',
    'solo-primero': 'Distribuir solo al primero',
    'signo-parentesis': 'No cambiar todos los signos con un menos adelante',
  },
};
