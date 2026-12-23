import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { rat } from '../math/rational';
import { T, exercise, field, mix, num, par, plus, polyTex } from './build';
import { area } from './figures';
import type { Difficulty, Exercise, Field, Generator, SkillContent } from './types';
import { samePoly } from './verify';

export const poly = (...coefs: number[]): Answer => ({ kind: 'poly', coefs: coefs.map((c) => rat(c)) });
const TERMS = [[''], ['x', ''], ['x^2', 'x', '']];
/** Casilleros para un polinomio, con lo que acompaña a cada uno. */
export const polyField = (label: string, ...coefs: number[]): Field => ({ label, answer: poly(...coefs), terms: TERMS[coefs.length - 1] });
/** Un término con x que sigue a otro: «+ 3x», «- x». */
export const plusX = (n: number, letter = 'x') => `${n < 0 ? '-' : '+'} ${Math.abs(n) === 1 ? '' : Math.abs(n)}${letter}`;
const x = (n: number, letter = 'x') => polyTex([n, 0]).replace('x', letter);

/** Términos sueltos: [coeficiente, grado]. */
function juntar(terms: [number, number][], d: Difficulty, seed: number): Exercise {
  const deg = Math.max(...terms.map((t) => t[1]));
  const letter = (g: number) => (g === 0 ? '' : g === 1 ? 'x' : 'x^2');
  const of = (g: number) => terms.filter((t) => t[1] === g).map((t) => t[0]);
  const sum = (ns: number[]) => ns.reduce((p, q) => p + q, 0);
  const coefs = Array.from({ length: deg + 1 }, (_, i) => sum(of(deg - i)));
  const expr = terms.map(([c, g], i) => (g === 0 ? (i ? plus(c) : `${c}`) : i ? plusX(c, letter(g)) : x(c, letter(g)))).join(' ');
  const chain = (ns: number[]) => ns.map((n, i) => (i ? plus(n) : `${n}`)).join(' ');
  const all = sum(terms.map((t) => t[0]));
  const steps = coefs.map((c, i) => {
    const g = deg - i;
    const name = g === 0 ? 'los números solos' : T`los que tienen $${letter(g)}$`;
    return {
      shown: T`Juntamos ${name}: $${chain(of(g))} = ${c}$`,
      simpler: g === 0 ? 'Los números sin letra se suman entre ellos, con el signo que tienen adelante.' : T`Pensá en $${letter(g)}$ como una fruta. Contá solo cuántas hay, con su signo.`,
      uses: 'B1' as const,
      ask: { prompt: T`¿Cuánto da $${chain(of(g))}$?`, field: field('', num(c)) },
    };
  });
  return exercise('B5', 'juntar', d, seed, {
    prompt: T`Juntá lo que se pueda: $${expr}$`,
    hint: T`Solo se juntan los que tienen la misma letra con el mismo exponente. Los números sueltos van aparte.`,
    fields: [polyField('', ...coefs)],
    steps,
    mistakes: [
      { id: 'mezcla', given: [poly(...coefs.map((_, i) => (i === deg - 1 ? all : 0)))], message: T`Juntaste todo en una sola bolsa. $3x$ y $2$ no son lo mismo: 3 manzanas y 2 pesos no son 5 manzanas.` },
      { id: 'signo-termino', given: [poly(...coefs.map((c, i) => (i === deg ? sum(of(0).map(Math.abs)) : c)))], message: 'Las letras están bien. En los números sueltos, el signo de adelante viaja con cada uno.' },
      { id: 'signo-termino', given: [poly(...coefs.map((c, i) => (i === deg - 1 ? sum(of(1).map(Math.abs)) : c)))], message: T`Mirá los signos de los que tienen $x$: el signo de adelante viaja con cada uno.` },
    ],
  });
}

/** a(kx + b) */
export function distribuir(a: number, k: number, b: number, d: Difficulty, seed: number): Exercise {
  const inside = polyTex([k, b]);
  const expr = `${a === -1 ? '-' : a}(${inside})`;
  return exercise('B5', 'distribuir', d, seed, {
    prompt: T`Sacá el paréntesis: $${expr}$`,
    hint: T`El de afuera multiplica a cada uno de los de adentro, no solo al primero.`,
    fields: [polyField('', a * k, a * b)],
    steps: [
      {
        shown: T`Multiplicamos el primero: $${a} \cdot ${k === 1 ? 'x' : par(k) === `${k}` ? x(k) : `(${x(k)})`} = ${x(a * k)}$`,
        simpler: T`El paréntesis es un paquete. El $${a}$ multiplica todo lo que hay adentro, empezando por la $x$.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuántas $x$ quedan?`, field: field('', num(a * k)) },
      },
      {
        shown: T`Y también el segundo: $${a} \cdot ${par(b)} = ${a * b}$`,
        simpler: T`Si comprás ${Math.abs(a)} combos iguales, te llevás ${Math.abs(a)} de cada cosa, no solo de la primera.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${a} \cdot ${par(b)}$?`, field: field('', num(a * b)) },
      },
      { shown: T`Queda $${expr} = ${polyTex([a * k, a * b])}$`, simpler: 'Escribimos los dos resultados, cada uno con su signo.' },
    ],
    mistakes: [
      { id: 'solo-primero', given: [poly(a * k, b)], message: T`Al segundo no le llegó el $${a}$. El de afuera multiplica a todos los de adentro.` },
      { id: 'signo-distribuir', given: [poly(a * k, -a * b)], message: T`Los números están bien. Revisá el signo de $${a} \cdot ${par(b)}$.` },
      { id: 'mezcla', given: [poly(a * k + a * b, 0)], message: T`Distribuiste bien, pero juntaste la $x$ con el número suelto, y no se pueden sumar.` },
    ],
  });
}

/** px - c(kx + b), o a(x + e) - c(kx + b) si viene `a`. */
function restar(first: { p: number } | { a: number; e: number }, c: number, k: number, b: number, d: Difficulty, seed: number): Exercise {
  const [p, q] = 'p' in first ? [first.p, 0] : [first.a, first.a * first.e];
  const left = 'p' in first ? x(first.p) : `${first.a}(${polyTex([1, first.e])})`;
  const inner = polyTex([k, b]);
  const expr = `${left} - ${c === 1 ? '' : c}(${inner})`;
  const open = `${polyTex([p, q])} ${plusX(-c * k)} ${plus(-c * b)}`;
  const res: [number, number] = [p - c * k, q - c * b];
  const tail = `- ${c === 1 ? '' : c}(${inner})`;
  return exercise('B5', 'restar-parentesis', d, seed, {
    prompt: T`Sacá los paréntesis y juntá: $${expr}$`,
    hint: 'El menos de adelante le cambia el signo a todo lo que está adentro del paréntesis.',
    fields: [polyField('', ...res)],
    steps: [
      ...('p' in first ? [] : [{
        shown: T`Primero el de la izquierda: $${left} = ${polyTex([p, q])}$`,
        simpler: T`El ${first.a} multiplica a la $x$ y también al número.`,
        uses: 'B1' as const,
        ask: { prompt: T`¿Cuánto da $${first.a} \cdot ${par(first.e)}$?`, field: field('', num(q)) },
      }]),
      {
        shown: T`El menos les toca a los dos: $${tail} = ${polyTex([-c * k, -c * b])}$`,
        simpler: T`Es multiplicar cada uno por $-${c}$. ${b < 0 ? 'Restar algo negativo termina sumando.' : 'Los dos pasan a restar.'}`,
        uses: 'B1' as const,
        ask: { prompt: T`¿Cuánto da $-${c} \cdot ${par(b)}$?`, field: field('', num(-c * b)) },
      },
      {
        shown: T`Juntamos: $${open} = ${polyTex(res)}$`,
        simpler: T`Las $x$ con las $x$, y los números sueltos entre ellos.`,
        uses: 'B1' as const,
        ask: { prompt: T`¿Cuántas $x$ quedan?`, field: field('', num(res[0])) },
      },
    ],
    mistakes: [
      { id: 'signo-parentesis', given: [poly(res[0], q + c * b)], message: 'El menos le cambió el signo al primero, pero al segundo no. Le toca a todo el paréntesis.' },
      c !== 1 && { id: 'solo-primero', given: [poly(res[0], q - b)], message: T`El ${c} multiplicó solo al primero. También le toca al segundo.` },
      { id: 'signo-parentesis', given: [poly(p + c * k, q + c * b)], message: 'Sacaste el paréntesis como si adelante hubiera un más. El menos les cambia el signo a todos.' },
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'juntar', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B5', 'juntar', d));
      const s = (hi: number) => r.pick([-1, 1]) * r.int(1, hi);
      for (;;) {
        const terms: [number, number][] = d === 1 ? [[r.int(2, 9), 1], [r.int(1, 9), 0], [r.int(1, 9), 1], [s(9), 0]]
          : d === 2 ? [[s(9), 1], [s(12), 0], [s(9), 1], [s(12), 0], [s(6), 1]]
            : [[s(6), 2], [s(9), 1], [s(12), 0], [s(6), 2], [s(9), 1], [s(12), 0]];
        const sums = [0, 1, 2].slice(0, d === 3 ? 3 : 2).map((g) => terms.filter((t) => t[1] === g).reduce((p, t) => p + t[0], 0));
        if (sums.every((n) => n !== 0)) return juntar(d === 1 ? terms : [terms[0], ...r.shuffle(terms.slice(1))], d, seed);
      }
    },
  },
  {
    variant: 'distribuir', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B5', 'distribuir', d));
      if (d === 1) return distribuir(r.int(2, 6), 1, r.int(1, 9), d, seed);
      if (d === 2) return distribuir(r.int(2, 7), r.int(2, 5), r.pick([-1, 1]) * r.int(1, 9), d, seed);
      return distribuir(-r.int(2, 8), r.pick([-1, 1]) * r.int(2, 6), r.pick([-1, 1]) * r.int(2, 9), d, seed);
    },
  },
  {
    variant: 'restar-parentesis', verify: samePoly,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B5', 'restar', d));
      for (;;) {
        const b = r.pick([-1, -1, 1]) * r.int(1, 9);
        const k = r.int(1, 4);
        const c = d === 1 ? 1 : r.int(2, 5);
        const first = d === 3 ? { a: r.int(2, 6), e: r.pick([-1, 1]) * r.int(1, 7) } : { p: r.int(2, 12) };
        const [p, q] = 'p' in first ? [first.p!, 0] : [first.a!, first.a! * first.e!];
        if (p - c * k !== 0 && q - c * b !== 0) return restar(first as { p: number }, c, k, b, d, seed);
      }
    },
  },
];

export const B5: SkillContent = {
  id: 'B5',
  cards: [
    { body: T`**Solo se junta lo que es igual.** 3 manzanas y 2 manzanas son 5 manzanas: $3x + 2x = 5x$. Pero $3x + 2$ no se puede juntar: son manzanas y pesos.` },
    { body: T`**El de afuera multiplica a todos.** El área entera es la suma de los dos pedazos: $4(x + 3) = 4x + 12$.`, figure: area([['x', 5], ['3', 3]], [['4', 1]], [['4x', '12']]) },
    { body: T`**Un menos adelante cambia todos los signos de adentro.** $5x - (2x - 3) = 5x - 2x + 3 = 3x + 3$. Fijate que el $-3$ pasó a $+3$.` },
  ],
  worked: [distribuir(3, 2, -5, 2, 0), restar({ p: 7 }, 2, 1, -4, 2, 0)],
  generators,
  mistakeNames: {
    'mezcla': 'Juntar letras con números sueltos',
    'signo-termino': 'Perder el signo de un término',
    'solo-primero': 'Distribuir solo al primero',
    'signo-distribuir': 'Equivocar un signo al distribuir',
    'signo-parentesis': 'No cambiar todos los signos con un menos adelante',
  },
};
