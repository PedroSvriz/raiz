import { makeRng } from '../engine/rng';
import { type Rat, neg, rat, toTex } from '../math/rational';
import { type Cx, evalCx, formulas, near } from '../math/texeval';
import { T, exercise, field, frac, mix, num, par, plus, polyTex } from './build';
import { cx, cxVal, plusI, sizeVal, wrong, zTex } from './complejos';
import type { Difficulty, Exercise, Generator, SkillContent, Step } from './types';
import { val } from './verify';

const ONE = 'Hay dos soluciones: escribí la que tiene la parte imaginaria positiva.';
const both = (re: Rat, im: Rat): Record<string, Cx>[] => [{ x: [val(re), val(im)] }, { x: [val(re), -val(im)] }];
const label = 'Solución';

/** c(x - p)² + b = 0, con b/c = k². Sin p, falta el término con x. */
export function sinX(c: number, k: number, p: number, d: Difficulty, seed: number): Exercise {
  const K = k * k;
  const b = c * K;
  const base = p === 0 ? 'x' : `(x ${plus(-p)})`;
  const lead = c === 1 ? '' : c;
  const shown = T`${lead}${base}^2 + ${b} = 0`;
  const [re, im] = [rat(p), rat(k)];
  const root = zTex(0, k);
  return exercise('C10', 'sin-x', d, seed, {
    prompt: T`Resolvé $${shown}$. ${ONE}`,
    hint: T`Dejá solo el cuadrado. Va a quedar igual a un negativo, y la raíz de un negativo lleva $i$.`,
    fields: [field(label, cx(re, im))],
    at: both(re, im),
    steps: [
      { shown: T`Dejamos solo el cuadrado: $${base}^2 = ${-K}$`, simpler: c === 1 ? T`El ${b} está sumando: pasa restando.` : T`El ${b} pasa restando y el ${c} pasa dividiendo: $${-b} \div ${c} = ${-K}$.`, uses: 'B10', ask: { prompt: T`¿A cuánto queda igual $${base}^2$?`, field: field('', num(-K)) } },
      { shown: T`La raíz de $-${K}$ es $${root}$, y sirven las dos: $${p === 0 ? 'x' : `x ${plus(-p)}`} = \pm ${root}$`, simpler: T`$\sqrt{${K}} = ${k}$ y la raíz de $-1$ es $i$. Con el menos adelante, al cuadrado da lo mismo.`, uses: 'C1', ask: { prompt: T`¿Qué número acompaña a la $i$ en $\sqrt{-${K}}$?`, field: field('', num(k)) } },
      ...(p === 0 ? [] : [{ shown: T`El ${Math.abs(p)} pasa ${p > 0 ? 'sumando' : 'restando'}: las soluciones son $${zTex(p, k)}$ y $${zTex(p, -k)}$.`, simpler: T`Es la parte real de las dos. La $i$ no se junta con él.`, uses: 'B8' as const, ask: { prompt: '¿Cuál tiene la parte imaginaria positiva?', field: field('', cx(re, im)) } }]),
    ],
    mistakes: [
      wrong('sin-i', [cx(p + k, 0)], T`Al cuadrado eso da positivo. La raíz de $-${K}$ no es ${k}: es $${root}$.`),
      wrong('sin-raiz', [cx(re, K)], T`Falta la raíz: al dejar solo el cuadrado queda $-${K}$, y su raíz es $${root}$.`),
      c > 1 && wrong('olvida-coef', [cx(re, b)], T`Falta pasar dividiendo el ${c}, y después hacer la raíz.`),
      p !== 0 && wrong('signo-p', [cx(-p, k)], T`La parte con $i$ está bien. En la real, el ${Math.abs(p)} pasa al otro lado con el signo contrario.`),
      p !== 0 && wrong('sin-p', [cx(0, k)], T`Esa es la raíz. Falta pasar el ${Math.abs(p)} al otro lado.`),
    ],
  });
}

/** a(x - re)² + a·im² = 0, ya desarrollada. */
export function cuadratica(a: number, re: Rat, im: Rat, d: Difficulty, seed: number): Exercise {
  const B = Math.round(-2 * a * val(re));
  const C = Math.round(a * (val(re) ** 2 + val(im) ** 2));
  const disc = B * B - 4 * a * C;
  const k = Math.round(Math.sqrt(-disc));
  const eqn = `${polyTex([a, B, C])} = 0`;
  return exercise('C10', 'cuadratica', d, seed, {
    prompt: T`Resolvé $${eqn}$. ${ONE}`,
    hint: T`Va la fórmula de siempre. Adentro de la raíz te va a dar negativo: ahí aparece la $i$.`,
    fields: [field(label, cx(re, im))],
    at: both(re, im),
    steps: [
      { shown: T`Lo de adentro de la raíz: $${par(B)}^2 - 4 \cdot ${a} \cdot ${C} = ${disc}$`, simpler: T`Es $b^2 - 4ac$: $${B * B} - ${4 * a * C} = ${disc}$.`, uses: 'B10', ask: { prompt: T`¿Cuánto da $${par(B)}^2 - 4 \cdot ${a} \cdot ${C}$?`, field: field('', num(disc)) } },
      { shown: T`La raíz de un negativo lleva $i$: $\sqrt{${disc}} = ${zTex(0, k)}$`, simpler: T`$\sqrt{${-disc}} = ${k}$, y la raíz de $-1$ es $i$.`, uses: 'C1', ask: { prompt: T`¿Qué número acompaña a la $i$ en $\sqrt{${disc}}$?`, field: field('', num(k)) } },
      { shown: T`La fórmula: $x = \frac{${-B} \pm ${zTex(0, k)}}{${2 * a}}$. El ${2 * a} divide a las dos partes.`, simpler: T`$${frac(-B, 2 * a)} = ${toTex(re)}$ y $${frac(k, 2 * a)} = ${toTex(im)}$.`, uses: 'B10', ask: { prompt: T`¿Cuál tiene la parte imaginaria positiva?`, field: field('', cx(re, im)) } },
    ],
    mistakes: [
      wrong('signo-b', [cx(neg(re), im)], T`La parte con $i$ está bien. La fórmula empieza con $-b$, y acá $b$ es $${B}$.`),
      wrong('sin-dividir', [cx(re, k)], T`La parte real está bien. El ${2 * a} de abajo también divide a la que tiene la $i$.`),
      wrong('sin-dividir', [cx(-B, k)], T`Falta dividir las dos partes por ${2 * a}.`),
      wrong('sin-i', [cx(rat(-B + k, 2 * a), 0)], T`Adentro de la raíz daba negativo: es $${disc}$. Su raíz lleva $i$ y no se junta con el otro número.`),
      a > 1 && wrong('divide-por-2', [cx(rat(-B, 2), rat(k, 2))], T`Abajo va $2a$, y acá $a$ es ${a}: se divide por ${2 * a}.`),
    ],
  });
}

const eqStep = (left: string, right: number, which: string, answer: number, letter: string): Step => ({
  shown: T`${which}: $${left} = ${right}$. Da $${letter} = ${answer}$`, simpler: T`Es una ecuación común, con una sola letra. Lo que suma pasa restando.`, uses: 'B8',
  ask: { prompt: T`Si $${left} = ${right}$, ¿cuánto vale $${letter}$?`, field: field(T`$${letter}$`, num(answer)) },
});

/** (px + a) + (qy + b)i = c + ei */
function igualar(p: number, a: number, q: number, b: number, x: number, y: number, d: Difficulty, seed: number): Exercise {
  const [c, e] = [p * x + a, q * y + b];
  const term = (k: number, l: string, n: number) => `${k === 1 ? '' : k}${l} ${plus(n)}`;
  const [left, right] = [term(p, 'x', a), term(q, 'y', b)];
  return exercise('C10', 'igualar', d, seed, {
    prompt: T`¿Qué números reales $x$ e $y$ cumplen $(${left}) + (${right})i = ${zTex(c, e)}$?`,
    hint: T`Dos complejos son iguales si tienen la misma parte real y la misma imaginaria. Salen dos ecuaciones.`,
    fields: [field('$x$', num(x)), field('$y$', num(y))],
    at: [{ x, y }],
    steps: [
      eqStep(left, c, T`Las partes reales son iguales`, x, 'x'),
      eqStep(right, e, T`Las partes imaginarias también`, y, 'y'),
    ],
    mistakes: [
      wrong('cruza-partes', [num(rat(e - a, p)), num(rat(c - b, q))], T`Cruzaste las partes. Lo que no tiene $i$ se iguala con $${c}$, y lo que tiene $i$ con $${e}$.`),
      wrong('signo-pasaje', [num(rat(c + a, p)), num(rat(e + b, q))], 'Al pasar un número al otro lado se hace la cuenta contraria: si suma, pasa restando.'),
      p > 1 && wrong('sin-dividir', [num(p * x), num(q * y)], T`Falta el último paso: el número que multiplica a la letra pasa dividiendo.`),
    ],
  });
}

/** x(1 + bi) + y(m + ni) = c + ei: cada letra aparece en las dos partes. */
export function sistema(b: number, m: number, n: number, x: number, y: number, d: Difficulty, seed: number): Exercise {
  const [c, e] = [x + m * y, b * x + n * y];
  const det = n - b * m;
  const two = (p: number, q: number) => `${p === 1 ? '' : p === -1 ? '-' : p}x ${plusI(q, 'y')}`;
  const isolated = `${c === 0 ? '' : c} ${plusI(-m, 'y')}`.trim().replace(/^\+ /, '').replace(/^- /, '-');
  return exercise('C10', 'igualar', d, seed, {
    prompt: T`¿Qué números reales $x$ e $y$ cumplen $x(${zTex(1, b)}) + y(${zTex(m, n)}) = ${zTex(c, e)}$?`,
    hint: T`Abrí los paréntesis y separá: lo que no tiene $i$ de un lado, lo que tiene $i$ del otro. Son dos ecuaciones.`,
    fields: [field('$x$', num(x)), field('$y$', num(y))],
    at: [{ x, y }],
    steps: [
      { shown: T`Lo que no tiene $i$: $${two(1, m)} = ${c}$. Lo que tiene $i$: $${two(b, n)} = ${e}$`, simpler: T`Cada letra multiplica a las dos partes de su paréntesis. Después se comparan las reales con las reales y las imaginarias con las imaginarias.`, uses: 'C2', ask: { prompt: T`¿A cuánto es igual lo que tiene $i$?`, field: field('', num(e)) } },
      { shown: T`De la primera, $x = ${isolated}$. La ponemos en la segunda y sale $y = ${y}$`, simpler: T`Queda una ecuación solo con $y$: $${det === 1 ? '' : det === -1 ? '-' : det}y = ${e - b * c}$`, uses: 'B8', ask: { prompt: T`¿Cuánto vale $y$?`, field: field('$y$', num(y)) } },
      { shown: T`Con ese valor, $x = ${c} ${plus(-m * y)} = ${x}$`, simpler: T`Se reemplaza la $y$ por $${y}$ en la primera ecuación.`, uses: 'B8', ask: { prompt: T`¿Cuánto vale $x$?`, field: field('$x$', num(x)) } },
    ],
    mistakes: [
      wrong('cruza-partes', [num(rat(e * n - m * c, det)), num(rat(c - b * e, det))], T`Cruzaste las partes. Lo que no tiene $i$ se iguala con $${c}$, y lo que tiene $i$ con $${e}$.`),
      wrong('cruza-letras', [num(y), num(x)], T`Los números están bien, pero cambiados de letra.`),
    ],
  });
}

const solves = (ex: Exercise) => {
  const left = formulas(ex.prompt)[0].split(' = ')[0];
  const x = cxVal(ex.fields[0].answer);
  const v = evalCx(left, { x });
  return Math.hypot(...v) < 1e-7 && x[1] > 0;
};

const generators: Generator[] = [
  {
    variant: 'sin-x', verify: solves,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C10', 'sin-x', d));
      if (d === 1) return sinX(1, r.int(1, 12), 0, d, seed);
      if (d === 2) for (;;) { const [c, k] = [r.int(2, 6), r.int(1, 6)]; if (c * k * k <= 150) return sinX(c, k, 0, d, seed); }
      return sinX(1, r.int(1, 9), r.pick([-1, 1]) * r.int(1, 9), d, seed);
    },
  },
  {
    variant: 'cuadratica', verify: solves,
    make(seed, d) {
      const r = makeRng(mix(seed, 'C10', 'cuadratica', d));
      const s = () => r.pick([-1, 1]);
      if (d === 1) return cuadratica(1, rat(s() * r.int(1, 5)), rat(r.int(1, 5)), d, seed);
      if (d === 2) return cuadratica(r.int(2, 3), rat(s() * r.int(1, 4)), rat(r.int(1, 4)), d, seed);
      const odd = () => 2 * r.int(0, 3) + 1;
      return cuadratica(2, rat(s() * odd(), 2), rat(odd(), 2), d, seed);
    },
  },
  {
    variant: 'igualar',
    verify: (ex) => {
      const [left, right] = formulas(ex.prompt).at(-1)!.split(' = ');
      const [x, y] = ex.fields.map((f) => sizeVal(f.answer));
      const [a, b] = [evalCx(left, { x, y }), evalCx(right)];
      return near(a[0], b[0]) && near(a[1], b[1]);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'C10', 'igualar', d));
      const n = (m = 9) => r.pick([-1, 1]) * r.int(1, m);
      // Si y repite un número del primer paso, los dos resultados ya estarían a la vista.
      if (d < 3) for (;;) {
        const [x, y] = d === 1 ? [n(), n()] : [n(5), n(5)];
        const k = () => (d === 1 ? 1 : r.int(2, 5));
        const [p, a] = [k(), n()];
        if (x !== y && p * x + a !== y) return igualar(p, a, k(), n(), x, y, d, seed);
      }
      for (;;) {
        const [b, m, k, x, y] = [n(3), n(3), n(3), n(5), n(5)];
        if (Math.abs(k - b * m) >= 1 && Math.abs(k - b * m) <= 6 && x !== y && x + m * y !== 0 && b * x + k * y !== 0) return sistema(b, m, k, x, y, d, seed);
      }
    },
  },
];

export const C10: SkillContent = {
  id: 'C10',
  cards: [
    { body: T`**Con complejos, toda cuadrática tiene solución.** En $x^2 = -9$ sirven $3i$ y $-3i$: los dos al cuadrado dan $-9$.`, at: [{ x: [0, 3] }, { x: [0, -3] }] },
    { body: T`**La fórmula es la misma.** Si adentro de la raíz da negativo, sale con $i$. Las dos soluciones tienen la misma parte real y la otra con el signo cambiado.` },
    { body: T`**Dos complejos son iguales si coinciden las dos partes.** De $x + yi = 2 + 5i$ salen dos ecuaciones: $x = 2$ e $y = 5$.`, at: [{ x: 2, y: 5 }] },
  ],
  worked: [sinX(1, 4, 3, 3, 0), cuadratica(1, rat(2), rat(3), 1, 0)],
  generators,
  mistakeNames: {
    'sin-i': 'Olvidarse de la i en la raíz de un negativo',
    'sin-raiz': 'No hacer la raíz al final',
    'olvida-coef': 'No dividir antes de hacer la raíz',
    'signo-p': 'Pasar un número al otro lado sin cambiarle el signo',
    'sin-p': 'Olvidarse de la parte real',
    'signo-b': 'Olvidarse del menos b de la fórmula',
    'sin-dividir': 'No dividir todo al final',
    'divide-por-2': 'Dividir por 2 en vez de 2a',
    'cruza-partes': 'Igualar una parte real con una imaginaria',
    'signo-pasaje': 'Pasar un número al otro lado sin cambiar la cuenta',
    'cruza-letras': 'Cambiar de lugar las dos letras',
  },
};
