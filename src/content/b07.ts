import { makeRng } from '../engine/rng';
import type { Answer } from '../math/answer';
import { evalTex, formulas, near } from '../math/texeval';
import { rat } from '../math/rational';
import { T, exercise, field, mix, num, par, plus, polyTex } from './build';
import { poly, polyField } from './b05';
import { area } from './figures';
import { monoTex } from './show';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';
import { monoAt, polyAt, val } from './verify';

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const set = (...ns: number[]): Answer => ({ kind: 'ratSet', values: ns.map((n) => rat(n)) });
const POINTS = [-2, 0.5, 3, 4.5];

/** g·x^m·(inside) */
function factorComun(g: number, m: number, inside: number[], d: Difficulty, seed: number): Exercise {
  const full = [...inside.map((c) => c * g), ...Array<number>(m).fill(0)];
  const expr = polyTex(full);
  const out = monoTex(rat(g), { x: m });
  const terms = inside.map((c) => c * g).filter((c) => c !== 0).map(Math.abs);
  const half = [2, 3, 5, 7].find((p) => g % p === 0 && g / p > 1);
  const outer = (coef: number): Answer => (m === 0 ? num(coef) : { kind: 'mono', coef: rat(coef), exps: { x: m } });
  return exercise('B7', 'factor-comun', d, seed, {
    prompt: T`Sacá afuera todo lo que tengan en común: $${expr}$`,
    hint: `Buscá el número más grande que divide justo a todos${m ? ', y fijate si todos tienen x' : ''}.`,
    fields: [field('Afuera', outer(g)), polyField('Adentro', ...inside)],
    steps: [
      {
        shown: T`El número más grande que divide a ${terms.slice(0, -1).join(', ')} y ${terms.at(-1)} es ${g}.`,
        simpler: 'Probá con 2, 3, 5 y 7. Si todos se dividen justo, seguí probando con lo que quedó.',
        uses: 'B2',
        ask: { prompt: T`¿Cuál es el número más grande que divide a ${terms.slice(0, -1).join(', ')} y ${terms.at(-1)}?`, field: field('', num(g)) },
      },
      ...(m === 0 ? [] : [{
        shown: T`Todos tienen $x$ y el que menos tiene es $${m === 1 ? 'x' : 'x^2'}$. Sale $${out}$.`,
        simpler: T`Se puede sacar solo lo que está en todos. Manda el que tiene menos $x$.`,
        uses: 'B3' as const,
      }]),
      {
        shown: T`Dividimos cada término por $${out}$: $${expr} = ${out}(${polyTex(inside)})$`,
        simpler: 'Es distribuir al revés. Para controlar, multiplicá y fijate que vuelva a dar lo mismo.',
        uses: 'B5',
        ask: { prompt: T`¿Cuánto da $${inside[0] * g} \div ${g}$?`, field: field('', num(inside[0])) },
      },
    ],
    mistakes: [
      { id: 'no-divide', given: [outer(g), poly(...inside.map((c, i) => (i === 0 ? c : c * g)))], message: 'Dividiste solo el primero. Todos los términos se dividen por lo que sacaste.' },
      half !== undefined && { id: 'saca-poco', given: [outer(g / half), poly(...inside.map((c) => c * half))], message: T`Lo que hiciste es correcto, pero adentro todavía queda un ${half} en común. Sacalo también.` },
    ],
  });
}

/** g(k²x² - a²) = g(kx + a)(kx - a) */
function difCuadrados(g: number, k: number, a: number, d: Difficulty, seed: number): Exercise {
  const inner = polyTex([k * k, 0, -a * a]);
  const kx = k === 1 ? 'x' : `${k}x`;
  const expr = g === 1 ? inner : polyTex([g * k * k, 0, -g * a * a]);
  const head = g === 1 ? '' : `${g}`;
  return exercise('B7', 'dif-cuadrados', d, seed, {
    prompt: T`¿Qué dos números van en los casilleros? $${expr} = ${head}(${kx} + \square)(${kx} + \square)$`,
    hint: 'Es un cuadrado menos otro cuadrado. Buscá la raíz del segundo: va una vez con más y otra con menos.',
    fields: [{ ...field('', set(a, -a)), both: true }],
    steps: [
      ...(g === 1 ? [] : [{
        shown: T`Primero el factor común: $${expr} = ${g}(${inner})$`,
        simpler: T`Los dos números se dividen justo por ${g}.`,
        uses: 'B5' as const,
        ask: { prompt: T`¿Cuánto da $${g * a * a} \div ${g}$?`, field: field('', num(a * a)) },
      }]),
      {
        shown: T`Son dos cuadrados restando: $${inner} = ${k === 1 ? 'x^2' : `(${kx})^2`} - ${a}^2$`,
        simpler: T`¿Qué número por sí mismo da ${a * a}? Ese es el que buscamos.`,
        uses: 'B4',
        ask: { prompt: T`¿Qué número positivo por sí mismo da ${a * a}?`, field: field('', num(a)) },
      },
      {
        shown: T`Suma por resta: $${inner} = (${polyTex([k, a])})(${polyTex([k, -a])})$`,
        simpler: 'Uno con más y otro con menos, así los del medio se cancelan al multiplicar.',
        uses: 'B6',
        ask: { prompt: T`Si uno es ${a}, ¿cuál es el otro?`, field: field('', num(-a)) },
      },
    ],
    mistakes: [
      { id: 'cuadrado-falso', given: [set(-a, -a)], message: T`Con los dos iguales al multiplicar aparece un término con $x$ en el medio. Uno va con más y otro con menos.` },
      { id: 'sin-raiz', given: [set(a * a, -a * a)], message: T`Falta la raíz: el número que por sí mismo da ${a * a}.` },
    ],
  });
}

/** x² + (p+q)x + pq = (x + p)(x + q) */
function trinomio(p: number, q: number, d: Difficulty, seed: number): Exercise {
  const [b, c] = [p + q, p * q];
  const expr = polyTex([1, b, c]);
  const other = Array.from({ length: Math.abs(c) }, (_, i) => i + 1).filter((n) => c % n === 0).flatMap((n) => [[n, c / n], [-n, -c / n]])
    .find(([u, v]) => u + v !== b && u + v !== -b);
  return exercise('B7', 'trinomio', d, seed, {
    prompt: T`¿Qué dos números van en los casilleros? $${expr} = (x + \square)(x + \square)$`,
    hint: T`Buscá dos números que multiplicados den $${c}$ y sumados den $${b}$.`,
    fields: [{ ...field('', set(p, q)), both: true }],
    reveals: 1,
    steps: [
      {
        shown: T`Tienen que multiplicar $${c}$ y sumar $${b}$.`,
        simpler: T`Al multiplicar los paréntesis, los números sueltos se multiplican y los que acompañan a la $x$ se suman.`,
        uses: 'B5',
        ask: { prompt: T`¿Cuánto tienen que sumar?`, field: field('', num(b)) },
      },
      {
        shown: T`Son $${p}$ y $${q}$: $${par(p)} \cdot ${par(q)} = ${c}$ y $${p} ${plus(q)} = ${b}$`,
        simpler: T`Escribí los pares que multiplican ${Math.abs(c)} y probá cuál suma lo que hace falta. ${c > 0 ? 'Tienen el mismo signo.' : 'Tienen signos distintos.'}`,
        uses: 'B1',
        ask: { prompt: T`Uno es $${p}$. ¿Cuál es el otro?`, field: field('', num(q)) },
      },
      { shown: T`Queda $${expr} = (x ${plus(p)})(x ${plus(q)})$`, simpler: 'Para controlar, distribuí y fijate que vuelva a dar lo mismo.', uses: 'B5' },
    ],
    mistakes: [
      b !== 0 && { id: 'signos', given: [set(-p, -q)], message: T`Los números están bien, los signos al revés. Probá: ¿sumados dan $${b}$?` },
      { id: 'suma-por-producto', given: [set(b, c)], message: T`Pusiste los números que ya estaban. Buscá otros dos que multiplicados den $${c}$ y sumados den $${b}$.` },
      other !== undefined && { id: 'solo-producto', given: [set(...other)], message: T`Multiplicados dan $${c}$, bien. Pero sumados tienen que dar $${b}$: probá con otro par.` },
    ],
  });
}

const verifyPair = (ex: Exercise) => {
  const a = ex.fields[0].answer;
  if (a.kind !== 'ratSet' || a.values.length !== 2) return false;
  const [left, right] = formulas(ex.prompt)[0].split('=');
  const [p, q] = a.values.map((v) => `(${val(v)})`);
  const filled = right.replace(T`\square`, p).replace(T`\square`, q);
  return POINTS.every((x) => near(evalTex(left, { x }), evalTex(filled, { x })));
};

const generators: Generator[] = [
  {
    variant: 'factor-comun',
    verify: (ex) => {
      const [out, inside] = ex.fields.map((f) => f.answer);
      if (inside.kind !== 'poly') return false;
      const nums = inside.coefs.map(val).filter((c) => c !== 0);
      const nothingLeft = nums.reduce(gcd) === 1 && inside.coefs.at(-1)!.n !== 0;
      const outside = (x: number) => (out.kind === 'rat' ? val(out.value) : out.kind === 'mono' ? monoAt(out, { x }) : NaN);
      return nothingLeft && POINTS.every((x) => near(evalTex(formulas(ex.prompt)[0], { x }), outside(x) * polyAt(inside.coefs, x)));
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B7', 'factor-comun', d));
      for (;;) {
        const s = (hi: number) => r.pick([-1, 1]) * r.int(1, hi);
        const inside = d === 3 ? [r.int(1, 5), s(6), s(7)] : [r.int(1, 7), s(9)];
        if (inside.map(Math.abs).reduce(gcd) === 1) return factorComun(r.int(2, d === 1 ? 9 : 8), d === 1 ? 0 : d === 2 ? 1 : r.int(1, 2), inside, d, seed);
      }
    },
  },
  {
    variant: 'dif-cuadrados', verify: verifyPair,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B7', 'dif', d));
      if (d === 1) return difCuadrados(1, 1, r.int(2, 12), d, seed);
      if (d === 2) for (;;) { const [k, a] = [r.int(2, 6), r.int(2, 9)]; if (gcd(k, a) === 1) return difCuadrados(1, k, a, d, seed); }
      return difCuadrados(r.int(2, 5), 1, r.int(2, 6), d, seed);
    },
  },
  {
    variant: 'trinomio', verify: verifyPair,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B7', 'trinomio', d));
      for (;;) {
        const [u, v] = [r.int(1, d === 3 ? 11 : 8), r.int(1, d === 3 ? 11 : 8)];
        const [p, q] = d === 1 ? [u, v] : d === 2 ? [u, -v] : r.pick([[-u, -v], [u, -v]]);
        if (u !== v && Math.abs(p * q) > 2) return trinomio(p, q, d, seed);
      }
    },
  },
];

export const B7: SkillContent = {
  id: 'B7',
  cards: [
    { body: T`**Factorear es distribuir al revés:** pasar de una suma a una multiplicación. $6x + 15 = 3(2x + 5)$. Sirve porque si un producto da cero, alguno de los dos es cero.`, figure: area([['2x', 5], ['5', 4]], [['3', 1]], [['6x', '15']]) },
    { body: T`**Cuadrado menos cuadrado:** se abre en suma por resta. $x^2 - 9 = (x + 3)(x - 3)$. Si es una suma de cuadrados, no se puede con números reales.` },
    { body: T`**Con tres términos:** buscá dos números. En $x^2 + 5x + 6$ tienen que multiplicar 6 y sumar 5. Son 2 y 3: $x^2 + 5x + 6 = (x + 2)(x + 3)$.` },
  ],
  worked: [factorComun(4, 1, [3, -2], 2, 0), trinomio(6, -2, 2, 0)],
  generators,
  mistakeNames: {
    'no-divide': 'Dividir solo el primer término',
    'saca-poco': 'Dejar algo en común adentro',
    'cuadrado-falso': 'Usar dos restas en una diferencia de cuadrados',
    'sin-raiz': 'No hacer la raíz del número',
    'signos': 'Poner los números con el signo cambiado',
    'suma-por-producto': 'Copiar los números del enunciado',
    'solo-producto': 'Mirar el producto y no la suma',
  },
};
