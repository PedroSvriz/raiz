import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { type Rat, rat } from '../math/rational';
import { T, exercise, field, mix, num } from './build';
import { square } from './figures';
import { surdTex } from './show';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';
import { sameValue } from './verify';

const FREE = [2, 3, 5, 6, 7, 10];
const surd = (coef: Rat | number, rad: number): Answer => ({ kind: 'surd', coef: typeof coef === 'number' ? rat(coef) : coef, rad });
const sq = (n: number | string) => T`\sqrt{${n}}`;

/** Mayor cuadrado que divide a n: n = k²·m */
export function splitSquare(n: number): [k: number, m: number] {
  for (let k = Math.floor(Math.sqrt(n)); k > 1; k--) if (n % (k * k) === 0) return [k, n / (k * k)];
  return [1, n];
}

function valorEntero(k: number, d: Difficulty, seed: number): Exercise {
  const n = k * k;
  return exercise('B4', 'valor', d, seed, {
    prompt: T`¿Cuánto da $${sq(n)}$?`,
    hint: 'Buscá un número que multiplicado por sí mismo dé el de adentro.',
    fields: [field('Resultado', num(k))],
    steps: [
      {
        shown: T`Buscamos un número que multiplicado por sí mismo dé ${n}.`,
        simpler: T`Es el lado de un cuadrado hecho con ${n} cuadraditos.`,
        uses: 'B3',
        ask: { prompt: T`Probá con $${k} \cdot ${k}$. ¿Cuánto da?`, field: field('', num(n)) },
      },
      { shown: T`Como $${k} \cdot ${k} = ${n}$, entonces $${sq(n)} = ${k}$`, simpler: 'La raíz deshace el cuadrado.', ask: { prompt: T`Entonces, ¿cuánto da $${sq(n)}$?`, field: field('', num(k)) } },
    ],
    mistakes: [
      { id: 'mitad', given: [num(rat(n, 2))], message: T`Eso es la mitad. La raíz pregunta otra cosa: qué número por sí mismo da ${n}.` },
      { id: 'eleva', given: [num(n * n)], message: 'Elevaste al cuadrado. La raíz va para el otro lado: deshace el cuadrado.' },
    ],
  });
}

function valorFraccion(a: number, b: number, d: Difficulty, seed: number): Exercise {
  const f = T`\frac{${a * a}}{${b * b}}`;
  return exercise('B4', 'valor', d, seed, {
    prompt: T`¿Cuánto da $${sq(f)}$?`,
    hint: 'La raíz de una fracción se hace por separado: arriba y abajo.',
    fields: [field('Resultado', num(rat(a, b)))],
    steps: [
      { shown: T`Raíz arriba y raíz abajo: $${sq(f)} = \frac{${sq(a * a)}}{${sq(b * b)}}$`, simpler: 'En multiplicaciones y divisiones, la raíz se puede repartir. En sumas, no.', ask: { prompt: T`¿Cuánto da $${sq(a * a)}$?`, field: field('', num(a)) } },
      { shown: T`$${sq(a * a)} = ${a}$ y $${sq(b * b)} = ${b}$. Queda $\frac{${a}}{${b}}$`, simpler: 'Cada una por separado: qué número por sí mismo da ese.', uses: 'B2', ask: { prompt: T`¿Y $${sq(b * b)}$?`, field: field('', num(b)) } },
    ],
    mistakes: [
      { id: 'mitad', given: [num(rat(a * a, 2 * b * b))], message: 'La raíz no es la mitad. Buscá qué número por sí mismo da el de arriba, y lo mismo abajo.' },
      { id: 'raiz-parcial', given: [num(rat(a, b * b))], message: 'Hiciste la raíz solo arriba. Falta hacerla también abajo.' },
    ],
  });
}

/** √(a² ± b²) con resultado entero: la raíz no se reparte en una suma. */
function valorSuma(x: number, y: number, sign: 1 | -1, k: number, d: Difficulty, seed: number): Exercise {
  const [p, q] = [x * x, y * y];
  const total = p + sign * q;
  const op = sign === 1 ? '+' : '-';
  return exercise('B4', 'valor', d, seed, {
    prompt: T`¿Cuánto da $${sq(`${p} ${op} ${q}`)}$?`,
    hint: 'La raíz abraza todo lo de adentro: primero hacé la cuenta y recién después la raíz.',
    fields: [field('Resultado', num(k))],
    steps: [
      { shown: T`Primero lo de adentro: $${p} ${op} ${q} = ${total}$`, simpler: 'La raya de la raíz funciona como un paréntesis.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${p} ${op} ${q}$?`, field: field('', num(total)) } },
      { shown: T`Ahora la raíz: $${sq(total)} = ${k}$`, simpler: T`¿Qué número por sí mismo da ${total}?`, ask: { prompt: T`¿Cuánto da $${sq(total)}$?`, field: field('', num(k)) } },
    ],
    mistakes: [
      { id: 'reparte-suma', given: [num(x + sign * y)], message: T`Repartiste la raíz en una ${sign === 1 ? 'suma' : 'resta'}. Eso solo vale multiplicando o dividiendo: primero hacé la cuenta de adentro.` },
      { id: 'mitad', given: [num(rat(total, 2))], message: 'La cuenta de adentro está bien. La raíz no es la mitad: buscá qué número por sí mismo da ese.' },
    ],
  });
}

/** c·√(k²·m) = c·k·√m */
export function extraer(c: number, k: number, m: number, d: Difficulty, seed: number): Exercise {
  // Llega al menos hasta el que sirve, y no termina siempre justo en ese.
  const squares = Array.from({ length: Math.max(5, k) }, (_, i) => (i + 2) ** 2);
  const n = k * k * m;
  const expr = `${c === 1 ? '' : c}${sq(n)}`;
  return exercise('B4', 'extraer', d, seed, {
    prompt: T`Sacá afuera todo lo que se pueda: $${expr}$`,
    hint: 'Buscá un cuadrado (4, 9, 16, 25, 36…) que divida justo al número de adentro.',
    fields: [field('', surd(c * k, m))],
    steps: [
      {
        shown: T`El cuadrado más grande que divide a ${n} es ${k * k}: $${n} = ${k * k} \cdot ${m}$`,
        simpler: T`Probá dividir ${n} por ${squares.slice(0, -1).join(', ')} y ${squares.at(-1)}. Quedate con el más grande que dé justo.`,
        uses: 'B3',
        ask: { prompt: T`Completá: $${n} = ${k * k} \cdot \square$`, field: field('', num(m)) },
      },
      {
        shown: T`Ese cuadrado sale con su raíz: $${sq(n)} = ${sq(k * k)} \cdot ${sq(m)} = ${k}${sq(m)}$`,
        simpler: T`Al salir, el ${k * k} pasa por la raíz y se convierte en ${k}.`,
        ask: { prompt: T`¿Cuánto da $${sq(k * k)}$?`, field: field('', num(k)) },
      },
      ...(c === 1 ? [] : [{
        shown: T`Se multiplica con lo que ya estaba afuera: $${c} \cdot ${k}${sq(m)} = ${c * k}${sq(m)}$`,
        simpler: T`Son ${c} veces $${k}${sq(m)}$.`,
        ask: { prompt: T`¿Cuánto da $${c} \cdot ${k}$?`, field: field('', num(c * k)) },
      }]),
    ],
    mistakes: [
      { id: 'saca-sin-raiz', given: [surd(c * k * k, m)], message: T`Encontraste bien el ${k * k}, pero al salir pasa por la raíz: sale como ${k}.` },
      { id: 'al-reves', given: [surd(c * m, k)], message: 'Quedaron cambiados: afuera va la raíz del cuadrado, y adentro lo que no tiene raíz justa.' },
      c !== 1 && { id: 'suma-afuera', given: [surd(c + k, m)], message: T`El ${c} y el ${k} se multiplican, no se suman.` },
    ],
  });
}

/** a√m ± b√m, con las raíces quizás sin simplificar todavía. */
function sumar(a: number, b: number, m: number, hidden: boolean, d: Difficulty, seed: number): Exercise {
  const op = b < 0 ? '-' : '+';
  const [x, y] = [a, Math.abs(b)];
  const left = hidden ? sq(x * x * m) : surdTex(rat(x), m);
  const right = surdTex(rat(y), m);
  const expr = `${left} ${op} ${right}`;
  return exercise('B4', 'operar', d, seed, {
    prompt: T`Escribilo con una sola raíz: $${expr}$`,
    hint: hidden ? 'Primero simplificá la raíz más grande. Después van a quedar iguales y se pueden juntar.' : T`Pensá que $${sq(m)}$ es una fruta: ¿cuántas hay en total?`,
    fields: [field('', surd(a + b, m))],
    steps: [
      hidden ? {
        shown: T`Simplificamos: $${sq(x * x * m)} = ${x}${sq(m)}$`,
        simpler: T`${x * x} es un cuadrado y divide a ${x * x * m}: $${x * x * m} = ${x * x} \cdot ${m}$. Sale como ${x}.`,
        uses: 'B3',
        ask: { prompt: T`Completá: $${sq(x * x * m)} = \square ${sq(m)}$`, field: field('', num(x)) },
      } : {
        shown: T`Las dos tienen $${sq(m)}$, así que se pueden juntar.`,
        simpler: T`Es como sumar manzanas con manzanas: la raíz es la fruta.`,
        ask: { prompt: T`¿Cuántas $${sq(m)}$ hay en $${left}$?`, field: field('', num(x)) },
      },
      {
        shown: T`Contamos cuántas quedan: $${surdTex(rat(x), m)} ${op} ${right} = ${surdTex(rat(a + b), m)}$`,
        simpler: 'Solo cambia cuántas hay. Lo de adentro de la raíz queda igual.',
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${x} ${op} ${y}$?`, field: field('', num(a + b)) },
      },
    ],
    mistakes: [
      { id: 'suma-adentro', given: [surd(a + b, 2 * m)], message: 'Lo de adentro no se suma: es la fruta, no la cantidad. Solo se cuentan las de afuera.' },
      hidden && { id: 'saca-sin-raiz', given: [surd(x * x + b, m)], message: T`Al salir, el ${x * x} pasa por la raíz: sale como ${x}.` },
      !hidden && { id: 'suma-afuera', given: [surd(b < 0 ? x + y : x - y, m)], message: 'La idea está bien. Revisá si había que sumar o restar.' },
    ],
  });
}

/** √a·√b */
function multiplicar(a: number, b: number, d: Difficulty, seed: number): Exercise {
  const n = a * b;
  const [k, m] = splitSquare(n);
  const simple = k === 1 ? sq(n) : surdTex(rat(k), m);
  return exercise('B4', 'operar', d, seed, {
    ...(k === 1 ? { reveals: 0 } : {}),
    prompt: T`Escribilo con una sola raíz, lo más simple posible: $${sq(a)} \cdot ${sq(b)}$`,
    hint: 'Al multiplicar raíces, lo de adentro se multiplica. Después fijate si se puede sacar algo.',
    fields: [field('', surd(k, m))],
    steps: [
      { shown: T`Todo adentro de una sola raíz: $${sq(a)} \cdot ${sq(b)} = ${sq(n)}$`, simpler: 'Multiplicando sí se pueden juntar las raíces. Sumando, no.', uses: 'B1', ask: { prompt: T`¿Cuánto da $${a} \cdot ${b}$?`, field: field('', num(n)) } },
      k === 1 ? { shown: T`Ningún cuadrado divide a ${n}, así que queda $${sq(n)}$`, simpler: T`Probá dividir ${n} por 4, 9 y 25: ninguno da justo.` }
        : { shown: T`Sacamos afuera lo que se puede: $${sq(n)} = ${simple}$`, simpler: T`$${n} = ${k * k} \cdot ${m}$, y el ${k * k} sale como ${k}.`, ask: { prompt: T`Completá: $${n} = ${k * k} \cdot \square$`, field: field('', num(m)) } },
    ],
    mistakes: [
      { id: 'suma-adentro', given: [surd(1, a + b)], message: 'Sumaste lo de adentro. Las raíces se están multiplicando, así que adentro también se multiplica.' },
      k > 1 && { id: 'saca-sin-raiz', given: [surd(k * k, m)], message: T`Al salir, el ${k * k} pasa por la raíz: sale como ${k}.` },
    ],
  });
}

const TRIPLES: [number, number, number][] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15]];

const generators: Generator[] = [
  {
    variant: 'valor', verify: sameValue,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B4', 'valor', d));
      if (d === 1) return valorEntero(r.int(3, 15), d, seed);
      if (d === 2) for (;;) { const f = rat(r.int(1, 11), r.int(2, 12)); if (f.d > 1 && f.n < f.d) return valorFraccion(f.n, f.d, d, seed); }
      const [a, b, c] = r.pick(TRIPLES);
      const [x, y] = r.shuffle([a, b]);
      return r.chance(0.5) ? valorSuma(x, y, 1, c, d, seed) : valorSuma(c, x, -1, y, d, seed);
    },
  },
  {
    variant: 'extraer', verify: sameValue,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B4', 'extraer', d));
      for (;;) {
        const [k, m] = [r.int(2, d === 1 ? 5 : 10), r.pick(d === 1 ? [2, 3, 5, 7] : FREE)];
        if (k * k * m <= (d === 1 ? 100 : 400) && k !== m) return extraer(d === 3 ? r.int(2, 6) : 1, k, m, d, seed);
      }
    },
  },
  {
    variant: 'operar', verify: sameValue,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B4', 'operar', d));
      const m = r.pick(FREE);
      if (d === 1) { const a = r.int(4, 9); return sumar(a, r.chance(0.5) ? r.int(2, 9) : -r.int(2, a - 2), m, false, d, seed); }
      if (d === 2) for (;;) { const [a, b] = [r.int(2, 15), r.int(2, 15)]; if (a !== b && splitSquare(a)[0] === 1 && splitSquare(b)[0] === 1) return multiplicar(a, b, d, seed); }
      const a = r.int(3, 6);
      return sumar(a, r.chance(0.5) ? r.int(2, 8) : -r.int(1, a - 2), m, true, d, seed);
    },
  },
];

export const B4: SkillContent = {
  id: 'B4',
  cards: [
    { body: T`**La raíz deshace el cuadrado.** Si un cuadrado tiene 25 cuadraditos, su lado mide 5: $\sqrt{25} = 5$, porque $5 \cdot 5 = 25$. No es la mitad.`, figure: square(25) },
    { body: T`**Si no da justo, sacá lo que puedas.** En 12 entra un cuadrado, el 4: $\sqrt{12} = \sqrt{4 \cdot 3} = 2\sqrt{3}$. El 4 sale como 2 y el 3 se queda.` },
    { body: T`**Multiplicando se reparte, sumando no.** $\sqrt{4 \cdot 9} = 2 \cdot 3 = 6$, pero $\sqrt{9 + 16} = \sqrt{25} = 5$, que no es $3 + 4$. Se juntan solo raíces iguales: $2\sqrt{3} + 5\sqrt{3} = 7\sqrt{3}$.` },
  ],
  worked: [extraer(1, 3, 5, 1, 0), sumar(4, 3, 2, true, 3, 0)],
  generators,
  mistakeNames: {
    'mitad': 'Creer que la raíz es la mitad',
    'eleva': 'Elevar al cuadrado en vez de hacer la raíz',
    'raiz-parcial': 'Hacer la raíz solo arriba',
    'reparte-suma': 'Repartir la raíz en una suma o resta',
    'saca-sin-raiz': 'Sacar el cuadrado sin hacerle la raíz',
    'al-reves': 'Cambiar lo de afuera con lo de adentro',
    'suma-afuera': 'Hacer la cuenta equivocada con los números de afuera',
    'suma-adentro': 'Sumar lo de adentro de las raíces',
  },
};
