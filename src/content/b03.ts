import { makeRng } from '../engine/rng';
import { evalTex, formulas, near } from '../math/texeval';
import { type Rat, neg, pow, rat, toTex } from '../math/rational';
import { T, choose, exercise, field, mix, num, par } from './build';
import { ladder } from './figures';
import { monoTex } from './show';
import type { Difficulty, Exercise, Generator, SkillContent } from './types';
import { sameMono, sameValue } from './verify';

/** Producto y cociente: `ups` se multiplican y `down`, si hay, divide. */
function mismaBase(base: number, ups: number[], down: number | null, d: Difficulty, seed: number): Exercise {
  const p = (e: number) => T`${base}^{${e}}`;
  const sum = ups.reduce((x, y) => x + y, 0);
  const total = sum - (down ?? 0);
  const top = ups.map(p).join(T` \cdot `);
  const expr = down === null ? top : T`\frac{${top}}{${p(down)}}`;
  const added = ups.map((e, i) => (i ? par(e) : e)).join(' + ');
  const steps = [];
  if (ups.length > 1) steps.push({
    shown: T`Al multiplicar, los exponentes se suman: $${added} = ${sum}$`,
    simpler: T`$${base}^{2} \cdot ${base}^{3}$ son 2 veces ${base} y después 3 veces más: en total 5 veces. Por eso se suman.`,
    uses: 'B1' as const,
    ask: { prompt: T`¿Cuánto da $${added}$?`, field: field('', num(sum)) },
  });
  if (down !== null) steps.push({
    shown: T`Al dividir, se resta el de abajo: $${sum} - ${par(down)} = ${total}$`,
    simpler: T`Cada ${base} de abajo tacha uno de arriba. Por eso se restan.`,
    uses: 'B1' as const,
    ask: { prompt: T`¿Cuánto da $${sum} - ${par(down)}$?`, field: field('', num(total)) },
  });
  steps.push({ shown: T`La base no cambia: $${expr} = ${p(total)}$`, simpler: T`Seguís multiplicando por ${base}. Lo único que cambia es cuántas veces.` });
  return exercise('B3', 'misma-base', d, seed, {
    prompt: T`Escribilo como una sola potencia de ${base}: $${expr}$`,
    hint: 'La base queda igual. Al multiplicar se suman los exponentes, al dividir se restan.',
    fields: [field(T`Exponente de ${base}`, num(total))],
    steps,
    reveals: steps.length - 2,
    mistakes: [
      ups.length > 1 && { id: 'multiplica-exp', given: [num(ups.reduce((x, y) => x * y, 1) - (down ?? 0))], message: T`Multiplicaste los exponentes. Contá cuántas veces aparece el ${base} en total: se suman.` },
      down !== null && { id: 'suma-al-dividir', given: [num(sum + down)], message: 'Al dividir se resta el exponente de abajo, no se suma. Los de abajo tachan a los de arriba.' },
      down !== null && down !== 0 && sum % down === 0 && { id: 'divide-exp', given: [num(sum / down)], message: 'Dividiste los exponentes. Al dividir potencias, los exponentes se restan.' },
    ],
  });
}

/** Exponente cero o negativo. */
export function exponente(base: Rat, e: number, d: Difficulty, seed: number): Exercise {
  const b = base.d === 1 ? par(base.n) : T`\left(${toTex(base)}\right)`;
  const expr = `${b}^{${e}}`;
  const value = pow(base, e);
  const hint = 'Pensá en la escalera: cada vez que el exponente baja uno, se divide por la base.';
  if (e === 0) return exercise('B3', 'exponente', d, seed, {
    prompt: T`¿Cuánto da $${expr}$?`, hint, fields: [field('Resultado', num(1))],
    steps: [
      {
        shown: 'El exponente es 0: nos paramos en el escalón donde todas las potencias valen lo mismo.',
        simpler: T`$2^3 = 8$, $2^2 = 4$, después $2$, y dividiendo una vez más por 2 llegás a $2^0 = 1$.`,
        ask: { prompt: T`Si dividís un número por sí mismo, como $5 \div 5$, ¿cuánto da?`, field: field('', num(1)) },
      },
      { shown: T`Todo número distinto de cero elevado a 0 da 1: $${expr} = 1$`, simpler: T`Es como $\frac{5^3}{5^3}$: arriba y abajo son iguales, así que da 1. Y restando exponentes queda $5^0$.` },
    ],
    mistakes: [
      { id: 'cero-da-cero', given: [num(0)], message: T`Elevar a 0 no da 0. Bajá la escalera: $2^2 = 4$, después $2$, después $1$. En el escalón 0 siempre hay un 1.` },
      { id: 'cero-da-base', given: [num(base)], message: 'Ese es el resultado de elevar a 1. Con exponente 0 bajás un escalón más y queda 1.' },
    ],
  });
  const n = -e;
  const flipped = pow(base, -1);
  const f = flipped.d === 1 ? par(flipped.n) : T`\left(${toTex(flipped)}\right)`;
  const inverse = base.d === 1 && base.n > 0 ? T`\frac{1}{${base.n}^{${n}}}` : n === 1 ? f : `${f}^{${n}}`;
  const plain = base.d === 1 && base.n > 0;
  return exercise('B3', 'exponente', d, seed, {
    prompt: T`¿Cuánto da $${expr}$?`, hint, fields: [field('Resultado', num(value))],
    ...(n === 1 ? { reveals: 0 } : {}),
    steps: [
      {
        shown: T`El menos del exponente da vuelta la base: $${expr} = ${n === 1 && plain ? T`\frac{1}{${base.n}}` : inverse}$`,
        simpler: T`En la escalera del 2, después del $1$ viene $\frac{1}{2}$ y después $\frac{1}{4}$. Bajar del 0 es dividir, no es hacerse negativo.`,
        uses: 'B2',
        ask: { prompt: T`¿Qué hace el menos del exponente?`, field: choose('', 'vuelta', { vuelta: 'Da vuelta la base', signo: 'Hace negativo el resultado' }) },
      },
      {
        shown: T`Hacemos la cuenta: $${expr} = ${toTex(value)}$`,
        simpler: T`El exponente ${n} dice cuántas veces multiplicar${plain ? ` el ${base.n} de abajo` : ''}. Arriba y abajo por separado.`,
        uses: 'B1',
        ask: { prompt: T`¿Cuánto da $${expr}$?`, field: field('', num(value)) },
      },
    ],
    mistakes: [
      { id: 'neg-da-neg', given: [num(neg(pow(base, n)))], message: 'El menos del exponente no cambia el signo del resultado: avisa que hay que dar vuelta la base.' },
      { id: 'ignora-menos', given: [num(pow(base, n))], message: 'Hiciste la potencia como si el exponente fuera positivo. Falta dar vuelta la base.' },
      { id: 'multiplica-base', given: [num(rat(base.n * e, base.d))], message: 'Multiplicaste la base por el exponente. El exponente dice cuántas veces se repite la multiplicación.' },
    ],
  });
}

/** (k · aᵐ · bⁿ)ᵖ */
function potenciaDePotencia(k: number, m: number, n: number | null, p: number, d: Difficulty, seed: number): Exercise {
  const exps: Record<string, number> = n === null ? { a: m } : { a: m, b: n };
  const up = Object.fromEntries(Object.entries(exps).map(([l, e]) => [l, e * p]));
  const inside = monoTex(rat(k), exps);
  const coef = pow(rat(k), p);
  const answer = { kind: 'mono' as const, coef, exps: up };
  const only = k === 1;
  const expr = `(${inside})^{${p}}`;
  const plus = (extra: number) => Object.fromEntries(Object.entries(exps).map(([l, e]) => [l, e + extra]));
  const list = Object.entries(exps).map(([l, e]) => T`$${l}$: $${e} \cdot ${par(p)} = ${e * p}$`).join(', ');
  return exercise('B3', 'potencia-de-potencia', d, seed, {
    prompt: T`Sacá el paréntesis: $${expr}$`,
    hint: 'El exponente de afuera les toca a todos los de adentro. Potencia de potencia: los exponentes se multiplican.',
    fields: [field('', answer)],
    steps: [
      ...(only ? [] : [{
        shown: T`El número también se eleva: $${par(k)}^{${p}} = ${toTex(coef)}$`,
        simpler: T`El exponente de afuera repite todo el paréntesis, y el ${k} está adentro. Se repite con todo lo demás.`,
        uses: 'B1' as const,
        ask: { prompt: T`¿Cuánto da $${par(k)}^{${p}}$?`, field: field('', num(coef)) },
      }]),
      {
        shown: `Los exponentes se multiplican. ${list}`,
        simpler: T`$(a^2)^3$ es $a^2 \cdot a^2 \cdot a^2$. Son 3 grupos de 2: en total $a^6$.`,
        uses: 'B1' as const,
        ask: { prompt: T`¿Cuánto da $${m} \cdot ${par(p)}$?`, field: field('', num(m * p)) },
      },
      { shown: T`Queda $${expr} = ${monoTex(coef, up)}$`, simpler: 'Juntamos el número con cada letra y su exponente nuevo.' },
    ],
    mistakes: [
      { id: 'suma-exp', given: [{ ...answer, exps: plus(p) }], message: T`Sumaste los exponentes. Acá hay grupos repetidos: $(a^2)^3$ son 3 grupos de 2, así que se multiplican.` },
      !only && { id: 'coef-sin-elevar', given: [{ ...answer, coef: rat(k) }], message: T`Las letras están bien, pero el ${k} también está adentro del paréntesis: le toca el exponente.` },
      !only && { id: 'coef-por-exp', given: [{ ...answer, coef: rat(k * p) }], message: T`Multiplicaste $${par(k)} \cdot ${par(p)}$. Elevar es repetir la multiplicación: $${par(k)}^{${p}}$.` },
    ],
  });
}

const generators: Generator[] = [
  {
    variant: 'misma-base',
    verify: (ex) => {
      const a = ex.fields[0].answer;
      const base = Number(/potencia de (\d+)/.exec(ex.prompt)![1]);
      return a.kind === 'rat' && near(evalTex(formulas(ex.prompt)[0]), base ** a.value.n);
    },
    make(seed, d) {
      const r = makeRng(mix(seed, 'B3', 'misma-base', d));
      const base = r.pick([2, 3, 5, 7]);
      if (d === 1) {
        const [m, n] = [r.int(2, 7), r.int(2, 6)];
        return r.chance(0.6) ? mismaBase(base, [m, n], null, d, seed) : mismaBase(base, [m + n], n, d, seed);
      }
      const nz = (lo: number, hi: number) => r.int(lo, hi) || 2;
      for (;;) {
        const ups = d === 2 ? [nz(2, 8), -r.int(2, 5)] : [nz(-5, 6), nz(-4, 5)];
        const down = d === 2 ? null : -r.int(2, 5);
        if (ups.every((e) => e !== 1) && down !== 1) {
          if (d === 2 && r.chance(0.5)) return mismaBase(base, [ups[0]], ups[1], d, seed);
          const total = ups[0] + ups[1] - (down ?? 0);
          if (total !== 1) return mismaBase(base, r.shuffle(ups), down, d, seed);
        }
      }
    },
  },
  {
    variant: 'exponente', verify: sameValue,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B3', 'exponente', d));
      if (r.chance(0.2)) return exponente(d === 3 ? rat(r.int(2, 5), 7) : rat(d === 2 ? -r.int(2, 12) : r.int(2, 12)), 0, d, seed);
      if (d === 1) { const e = r.int(1, 3); return exponente(rat(r.int(2, e === 3 ? 5 : 9)), -e, d, seed); }
      if (d === 2) { const e = r.int(2, 3); return exponente(rat(-r.int(2, e === 3 ? 5 : 9)), -e, d, seed); }
      for (;;) {
        const e = r.int(1, 3);
        const f = rat(r.pick([1, 1, -1]) * r.int(1, 5), r.int(2, 5));
        if (f.d !== 1 && Math.abs(f.n) !== f.d) return exponente(f, -e, d, seed);
      }
    },
  },
  {
    variant: 'potencia-de-potencia', verify: sameMono,
    make(seed, d) {
      const r = makeRng(mix(seed, 'B3', 'potencia', d));
      if (d === 1) return potenciaDePotencia(1, r.int(2, 6), null, r.int(2, 5), d, seed);
      if (d === 2) { const p = r.int(2, 4); return potenciaDePotencia(r.int(2, p === 4 ? 4 : 5), r.int(2, 5), null, p, d, seed); }
      const p = r.int(2, 4);
      const k = r.pick([-1, 1]) * r.int(2, p === 4 ? 4 : 5);
      return potenciaDePotencia(k, r.pick([-4, -3, -2, 2, 3]), r.pick([-3, -2, 2, 3, 4]), p, d, seed);
    },
  },
];

export const B3: SkillContent = {
  id: 'B3',
  cards: [
    { body: T`**El exponente dice cuántas veces se repite.** $2^4 = 2 \cdot 2 \cdot 2 \cdot 2 = 16$. Si multiplicás misma base, juntás las repeticiones: $2^3 \cdot 2^4 = 2^7$. Si dividís, tachás: $\frac{2^7}{2^4} = 2^3$.` },
    { body: T`**Bajar un escalón es dividir por la base.** Por eso $2^0 = 1$ y $2^{-2} = \frac{1}{4}$. El menos del exponente nunca hace negativo el resultado.`, figure: ladder(2) },
    { body: T`**Potencia de potencia: se multiplican.** $(a^2)^3$ son 3 grupos de 2: $a^6$. Si adentro hay varias cosas, el exponente le toca a cada una: $(2a^3)^2 = 4a^6$.` },
  ],
  worked: [exponente(rat(5), -2, 1, 0), potenciaDePotencia(2, 3, -2, 4, 3, 0)],
  generators,
  mistakeNames: {
    'multiplica-exp': 'Multiplicar los exponentes cuando se suman',
    'suma-al-dividir': 'Sumar los exponentes al dividir',
    'divide-exp': 'Dividir los exponentes en vez de restarlos',
    'neg-da-neg': 'Creer que el exponente negativo da un número negativo',
    'ignora-menos': 'No dar vuelta la base con exponente negativo',
    'cero-da-cero': 'Creer que elevar a cero da cero',
    'cero-da-base': 'Creer que elevar a cero deja la base',
    'multiplica-base': 'Multiplicar la base por el exponente',
    'suma-exp': 'Sumar los exponentes en una potencia de potencia',
    'coef-sin-elevar': 'Olvidarse de elevar el número',
    'coef-por-exp': 'Multiplicar el número por el exponente',
  },
};
